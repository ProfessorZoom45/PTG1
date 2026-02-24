/**
 * PTG Card Game — Core Game Engine
 * ==================================
 * Manages the full game state for a 2-player hot-seat match including:
 *  - Phase management (Draw → Standby → Main1 → Battle → Main2 → End)
 *  - Life Point tracking
 *  - Field zones (Monster Zone x5, Spell/Trap Zone x5, Field Zone, GY, Banished)
 *  - Hand / Deck management
 *  - Chain resolution (delegates to ChainManager)
 *  - Match statistics (per-match end-screen data)
 *  - Turn counter and game history
 */

const { ChainManager, classifyFusionSummon, resolveSEGOC, SPEED, getSpeed } =
  (typeof require !== 'undefined') ? require('./chain-resolution.js') : window.PTGChain;

// ─────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────
const PHASES = ['Draw', 'Standby', 'Main1', 'Battle', 'Main2', 'End'];
const STARTING_LP      = 8000;
const STARTING_HAND    = 5;
const MAX_HAND_SIZE    = 10;
const MIN_DECK_SIZE    = 40;
const FIELD_ZONES      = 5;   // Monster zones + Spell/Trap zones each

// ─────────────────────────────────────────────────────────────
// STAT TRACKER
// ─────────────────────────────────────────────────────────────
class StatTracker {
  constructor(playerId) {
    this.playerId        = playerId;
    this.turnsPlayed     = 0;
    this.damageDealt     = 0;
    this.damageReceived  = 0;
    this.monstersPlayed  = 0;
    this.spellsPlayed    = 0;
    this.trapsPlayed     = 0;
    this.fusionSummons   = 0;
    this.monstersDestroyed = 0;
    this.cardsDrawn      = 0;
    this.chainsBuilt     = 0;
    this.longestChain    = 0;
    this.directAttacks   = 0;
    this.cardsDiscarded  = 0;
    this.startLP         = STARTING_LP;
    this.endLP           = STARTING_LP;
  }

  record(action, value = 1) {
    switch (action) {
      case 'turn':             this.turnsPlayed++;             break;
      case 'damage_dealt':     this.damageDealt += value;      break;
      case 'damage_received':  this.damageReceived += value;   break;
      case 'monster_played':   this.monstersPlayed++;          break;
      case 'spell_played':     this.spellsPlayed++;            break;
      case 'trap_played':      this.trapsPlayed++;             break;
      case 'fusion_summon':    this.fusionSummons++;           break;
      case 'monster_destroyed':this.monstersDestroyed++;       break;
      case 'card_drawn':       this.cardsDrawn += value;       break;
      case 'chain_built':
        this.chainsBuilt++;
        if (value > this.longestChain) this.longestChain = value;
        break;
      case 'direct_attack':    this.directAttacks++;           break;
      case 'card_discarded':   this.cardsDiscarded++;          break;
      default: break;
    }
  }

  getSummary() {
    return {
      player:           this.playerId,
      turns_played:     this.turnsPlayed,
      start_lp:         this.startLP,
      end_lp:           this.endLP,
      lp_lost:          this.startLP - this.endLP,
      damage_dealt:     this.damageDealt,
      damage_received:  this.damageReceived,
      monsters_played:  this.monstersPlayed,
      spells_played:    this.spellsPlayed,
      traps_played:     this.trapsPlayed,
      fusion_summons:   this.fusionSummons,
      monsters_destroyed: this.monstersDestroyed,
      cards_drawn:      this.cardsDrawn,
      chains_built:     this.chainsBuilt,
      longest_chain:    this.longestChain,
      direct_attacks:   this.directAttacks,
      cards_discarded:  this.cardsDiscarded,
    };
  }
}

// ─────────────────────────────────────────────────────────────
// PLAYER STATE
// ─────────────────────────────────────────────────────────────
class PlayerState {
  constructor(playerId, name, deck) {
    this.id          = playerId;
    this.name        = name;
    this.lp          = STARTING_LP;
    this.hand        = [];
    this.deck        = [...deck];
    this.graveyard   = [];
    this.banished    = [];
    this.field       = {
      monsterZones:   new Array(FIELD_ZONES).fill(null),
      spellTrapZones: new Array(FIELD_ZONES).fill(null),
      fieldZone:      null,
    };
    this.hasNormalSummoned = false;
    this.stats       = new StatTracker(playerId);
    this._shuffleDeck();
  }

  _shuffleDeck() {
    for (let i = this.deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
    }
  }

  drawCards(count = 1) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      if (this.deck.length === 0) {
        return { drawn, deckout: true };
      }
      const card = this.deck.pop();
      this.hand.push(card);
      drawn.push(card);
      this.stats.record('card_drawn');
    }
    return { drawn, deckout: false };
  }

  adjustLP(amount) {
    this.lp = Math.max(0, this.lp + amount);
    if (amount < 0) this.stats.record('damage_received', Math.abs(amount));
    return this.lp;
  }

  sendToGraveyard(card) {
    this.graveyard.push({ ...card, timestamp: Date.now() });
  }

  banish(card) {
    this.banished.push({ ...card, timestamp: Date.now() });
  }

  isDead() {
    return this.lp <= 0;
  }
}

// ─────────────────────────────────────────────────────────────
// GAME ENGINE
// ─────────────────────────────────────────────────────────────
class PTGGameEngine {
  constructor(config = {}) {
    this.config = {
      player1Name: config.player1Name || 'Player 1',
      player2Name: config.player2Name || 'Player 2',
      player1Deck: config.player1Deck || [],
      player2Deck: config.player2Deck || [],
      startingLP:  config.startingLP  || STARTING_LP,
      maxTurns:    config.maxTurns    || 0,   // 0 = unlimited
    };

    this.gameId      = `ptg-${Date.now()}`;
    this.turnNumber  = 0;
    this.turnPlayer  = 'player1';
    this.phase       = 'Init';
    this.winner      = null;
    this.gameOver    = false;
    this.startTime   = Date.now();
    this.endTime     = null;
    this.log         = [];     // Full action log

    this.players = {
      player1: new PlayerState('player1', this.config.player1Name, this.config.player1Deck),
      player2: new PlayerState('player2', this.config.player2Name, this.config.player2Deck),
    };

    this.chain = new ChainManager(this);
    this._setupChainListeners();
    this.listeners = {};
  }

  // ── EVENT SYSTEM ───────────────────────────────────────────
  on(event, callback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  }

  emit(event, data) {
    (this.listeners[event] || []).forEach(cb => cb(data));
    this._log('event', event, data);
  }

  _log(type, action, data = {}) {
    this.log.push({
      turn:      this.turnNumber,
      phase:     this.phase,
      type,
      action,
      data,
      timestamp: Date.now(),
    });
  }

  // ── SETUP ──────────────────────────────────────────────────
  start() {
    if (this.config.player1Deck.length < MIN_DECK_SIZE) {
      return { success: false, reason: `Player 1 deck must have at least ${MIN_DECK_SIZE} cards.` };
    }
    if (this.config.player2Deck.length < MIN_DECK_SIZE) {
      return { success: false, reason: `Player 2 deck must have at least ${MIN_DECK_SIZE} cards.` };
    }

    // Initial draw
    this.players.player1.drawCards(STARTING_HAND);
    this.players.player2.drawCards(STARTING_HAND);

    this.turnNumber = 1;
    this.turnPlayer = 'player1';
    this.phase      = 'Draw';

    this.emit('gameStarted', {
      gameId:     this.gameId,
      player1:    this.config.player1Name,
      player2:    this.config.player2Name,
      startingLP: STARTING_LP,
    });

    return { success: true, gameId: this.gameId };
  }

  // ── PHASE MANAGEMENT ───────────────────────────────────────
  advancePhase() {
    if (this.gameOver) return { success: false, reason: 'Game is over.' };

    const currentIdx = PHASES.indexOf(this.phase);
    if (currentIdx === -1) return { success: false, reason: `Unknown phase: ${this.phase}` };

    if (currentIdx === PHASES.length - 1) {
      // End Phase → switch turns
      return this._endTurn();
    }

    const nextPhase = PHASES[currentIdx + 1];
    this.phase = nextPhase;

    // Phase-specific logic
    if (nextPhase === 'Draw') this._executeDraw();
    if (nextPhase === 'End')  this._executeEndPhase();

    this.emit('phaseChanged', { phase: nextPhase, turnPlayer: this.turnPlayer, turn: this.turnNumber });
    return { success: true, phase: nextPhase };
  }

  _executeDraw() {
    const player = this.players[this.turnPlayer];
    const { drawn, deckout } = player.drawCards(1);
    if (deckout) {
      this._endGame(this._opponent(), 'deckout');
    }
    this.emit('cardDrawn', { player: this.turnPlayer, cards: drawn });
  }

  _executeEndPhase() {
    const player = this.players[this.turnPlayer];
    // Hand size limit
    while (player.hand.length > MAX_HAND_SIZE) {
      const discarded = player.hand.pop();
      player.sendToGraveyard(discarded);
      player.stats.record('card_discarded');
      this.emit('cardDiscarded', { player: this.turnPlayer, card: discarded, reason: 'hand_limit' });
    }
    // Reset normal summon flag
    player.hasNormalSummoned = false;
  }

  _endTurn() {
    const currentPlayer = this.players[this.turnPlayer];
    currentPlayer.stats.record('turn');

    this.turnPlayer = this._opponent();
    this.turnNumber++;
    this.phase      = 'Draw';

    if (this.config.maxTurns > 0 && this.turnNumber > this.config.maxTurns * 2) {
      // Determine winner by LP
      const p1 = this.players.player1;
      const p2 = this.players.player2;
      const winner = p1.lp >= p2.lp ? 'player1' : 'player2';
      this._endGame(winner, 'time_limit');
      return { success: true, phase: 'End', turnSwitch: true };
    }

    this._executeDraw();
    this.emit('turnChanged', { turnPlayer: this.turnPlayer, turnNumber: this.turnNumber });
    return { success: true, phase: 'Draw', turnSwitch: true };
  }

  _opponent() {
    return this.turnPlayer === 'player1' ? 'player2' : 'player1';
  }

  // ── CARD ACTIONS ───────────────────────────────────────────
  playCard(playerId, cardIndex, zone = null) {
    if (playerId !== this.turnPlayer) {
      return { success: false, reason: 'It is not your turn to play cards freely.' };
    }
    const player = this.players[playerId];
    const card = player.hand[cardIndex];
    if (!card) return { success: false, reason: 'Card not found in hand.' };

    if (card.type === 'Monster') {
      return this._normalSummon(playerId, cardIndex, zone);
    } else {
      return this._activateSpellTrap(playerId, cardIndex, zone);
    }
  }

  _normalSummon(playerId, cardIndex, zone) {
    const player = this.players[playerId];
    if (player.hasNormalSummoned) {
      return { success: false, reason: 'You have already Normal Summoned this turn.' };
    }
    const card = player.hand[cardIndex];
    if ((card.level || 4) > 4) {
      return { success: false, reason: `Level ${card.level} monster requires Tribute Summoning.` };
    }

    // Place in monster zone
    const emptyZone = player.field.monsterZones.findIndex(z => z === null);
    if (emptyZone === -1) return { success: false, reason: 'No empty Monster Zone available.' };

    const targetZone = zone !== null ? zone : emptyZone;
    player.field.monsterZones[targetZone] = { ...card, position: 'Attack' };
    player.hand.splice(cardIndex, 1);
    player.hasNormalSummoned = true;
    player.stats.record('monster_played');

    this.emit('monsterSummoned', { player: playerId, card, zone: targetZone, method: 'Normal' });
    return { success: true, card, zone: targetZone };
  }

  _activateSpellTrap(playerId, cardIndex, zone) {
    const player = this.players[playerId];
    const card = player.hand[cardIndex];

    if (card.type === 'Trap' && this.phase !== 'opponent_turn') {
      // Simplified: traps can only be SET this turn (not activated)
      return this._setCard(playerId, cardIndex, zone);
    }

    player.hand.splice(cardIndex, 1);
    player.stats.record(card.type === 'Spell' ? 'spell_played' : 'trap_played');

    this.emit('cardActivated', { player: playerId, card });

    // Open a chain for this activation
    const chainResult = this.chain.openChain({
      card,
      controller: playerId,
      effect: card.description,
    });

    return { success: true, card, chain: chainResult };
  }

  _setCard(playerId, cardIndex, zone) {
    const player = this.players[playerId];
    const card = player.hand[cardIndex];
    const emptyZone = player.field.spellTrapZones.findIndex(z => z === null);
    if (emptyZone === -1) return { success: false, reason: 'No empty Spell/Trap Zone.' };

    const targetZone = zone !== null ? zone : emptyZone;
    player.field.spellTrapZones[targetZone] = { ...card, faceDown: true };
    player.hand.splice(cardIndex, 1);

    this.emit('cardSet', { player: playerId, zone: targetZone });
    return { success: true, card: { name: 'Face-Down Card' }, zone: targetZone };
  }

  // ── BATTLE PHASE ───────────────────────────────────────────
  declareAttack(attackerPlayerId, attackerZone, targetZone = null) {
    if (this.phase !== 'Battle') {
      return { success: false, reason: 'Can only attack during the Battle Phase.' };
    }
    const attacker  = this.players[attackerPlayerId];
    const defender  = this.players[this._opponent()];
    const atkCard   = attacker.field.monsterZones[attackerZone];
    if (!atkCard) return { success: false, reason: 'No monster in that zone.' };
    if (atkCard.position === 'Defense') return { success: false, reason: 'Defense Position monsters cannot attack.' };
    if (atkCard.attacked) return { success: false, reason: 'This monster has already attacked.' };

    // Direct attack check
    const opponentHasMonsters = defender.field.monsterZones.some(z => z !== null);
    if (!opponentHasMonsters) {
      // Direct attack
      const dmg = atkCard.attack || 0;
      defender.adjustLP(-dmg);
      attacker.stats.record('damage_dealt', dmg);
      defender.stats.record('damage_received', dmg);
      attacker.stats.record('direct_attack');
      atkCard.attacked = true;

      this.emit('directAttack', { attacker: attackerPlayerId, card: atkCard, damage: dmg });
      this._checkWinCondition();
      return { success: true, type: 'direct', damage: dmg };
    }

    // Monster-vs-monster attack
    if (targetZone === null) return { success: false, reason: 'Specify a target monster zone.' };
    const defCard = defender.field.monsterZones[targetZone];
    if (!defCard) return { success: false, reason: 'No monster in the target zone.' };

    const result = this._resolveBattle(attackerPlayerId, atkCard, attackerZone,
                                       this._opponent(), defCard, targetZone);
    atkCard.attacked = true;
    this._checkWinCondition();
    return result;
  }

  _resolveBattle(atkPlayerId, atkCard, atkZone, defPlayerId, defCard, defZone) {
    const atkPlayer = this.players[atkPlayerId];
    const defPlayer = this.players[defPlayerId];
    const atkATK = atkCard.attack  || 0;
    const defATK = defCard.attack  || 0;
    const defDEF = defCard.defense || 0;

    let result = {};

    if (defCard.position === 'Defense') {
      if (atkATK > defDEF) {
        defPlayer.field.monsterZones[defZone] = null;
        defPlayer.sendToGraveyard(defCard);
        atkPlayer.stats.record('monsters_destroyed');
        result = { type: 'destroyed', victim: defPlayerId, card: defCard, damage: 0 };
      } else if (atkATK < defDEF) {
        result = { type: 'blocked', damage: 0 };
      } else {
        result = { type: 'tie', damage: 0 };
      }
    } else {
      // Both in Attack Position
      if (atkATK > defATK) {
        const dmg = atkATK - defATK;
        defPlayer.adjustLP(-dmg);
        defPlayer.field.monsterZones[defZone] = null;
        defPlayer.sendToGraveyard(defCard);
        atkPlayer.stats.record('damage_dealt', dmg);
        atkPlayer.stats.record('monsters_destroyed');
        result = { type: 'attacker_wins', damage: dmg };
      } else if (defATK > atkATK) {
        const dmg = defATK - atkATK;
        atkPlayer.adjustLP(-dmg);
        atkPlayer.field.monsterZones[atkZone] = null;
        atkPlayer.sendToGraveyard(atkCard);
        defPlayer.stats.record('damage_dealt', dmg);
        result = { type: 'defender_wins', damage: dmg };
      } else {
        // Both destroyed
        atkPlayer.field.monsterZones[atkZone] = null;
        defPlayer.field.monsterZones[defZone] = null;
        atkPlayer.sendToGraveyard(atkCard);
        defPlayer.sendToGraveyard(defCard);
        result = { type: 'mutual_destruction', damage: 0 };
      }
    }

    this.emit('battleResolved', { attacker: atkPlayerId, defender: defPlayerId, result });
    return { success: true, ...result };
  }

  // ── FUSION SUMMON ACTION ───────────────────────────────────
  fusionSummon(playerId, fusionCardData, materials, method, spellCard = null) {
    const validation = classifyFusionSummon(fusionCardData, materials, method, spellCard);
    if (!validation.valid) {
      return { success: false, reason: validation.reason };
    }

    const player = this.players[playerId];
    const emptyZone = player.field.monsterZones.findIndex(z => z === null);
    if (emptyZone === -1) return { success: false, reason: 'No empty Monster Zone for Fusion.' };

    // Remove materials from field/hand
    materials.forEach(mat => player.sendToGraveyard(mat));

    player.field.monsterZones[emptyZone] = { ...fusionCardData, position: 'Attack' };
    player.stats.record('fusion_summon');
    player.stats.record('monster_played');

    this.emit('fusionSummoned', {
      player: playerId,
      card: fusionCardData,
      type: validation.type,
      zone: emptyZone,
    });

    return { success: true, card: fusionCardData, zone: emptyZone, fusionType: validation.type };
  }

  // ── WIN CONDITION ──────────────────────────────────────────
  _checkWinCondition() {
    if (this.players.player1.isDead()) this._endGame('player2', 'lp_zero');
    if (this.players.player2.isDead()) this._endGame('player1', 'lp_zero');
  }

  _endGame(winnerId, reason) {
    if (this.gameOver) return;
    this.gameOver = true;
    this.winner   = winnerId;
    this.endTime  = Date.now();

    // Record final LP
    this.players.player1.stats.endLP = this.players.player1.lp;
    this.players.player2.stats.endLP = this.players.player2.lp;

    const stats = this.getMatchStats();
    this.emit('gameOver', { winner: winnerId, reason, stats });
  }

  // ── MATCH STATISTICS (End-Screen) ─────────────────────────
  getMatchStats() {
    const duration = (this.endTime || Date.now()) - this.startTime;
    const p1 = this.players.player1.stats.getSummary();
    const p2 = this.players.player2.stats.getSummary();

    return {
      game_id:       this.gameId,
      winner:        this.winner,
      winner_name:   this.winner ? this.players[this.winner].name : 'Draw',
      reason:        'see event log',
      duration_ms:   duration,
      duration_label: this._formatDuration(duration),
      total_turns:   this.turnNumber,
      chain_history: this.chain.getHistory(),
      player1_stats: p1,
      player2_stats: p2,
      mvp_stat: this._computeMVP(p1, p2),
    };
  }

  _computeMVP(p1, p2) {
    const scores = {
      [p1.player]: 0,
      [p2.player]: 0,
    };
    // Award points for various achievements
    if (p1.damage_dealt > p2.damage_dealt)      scores[p1.player] += 3;
    else if (p2.damage_dealt > p1.damage_dealt) scores[p2.player] += 3;

    if (p1.longest_chain > p2.longest_chain)      scores[p1.player] += 2;
    else if (p2.longest_chain > p1.longest_chain) scores[p2.player] += 2;

    if (p1.monsters_destroyed > p2.monsters_destroyed)      scores[p1.player] += 2;
    else if (p2.monsters_destroyed > p1.monsters_destroyed) scores[p2.player] += 2;

    if (p1.fusion_summons > p2.fusion_summons)      scores[p1.player] += 1;
    else if (p2.fusion_summons > p1.fusion_summons) scores[p2.player] += 1;

    const mvpId = Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
    return { player: mvpId, score: scores[mvpId] };
  }

  _formatDuration(ms) {
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    return `${m}m ${s % 60}s`;
  }

  // ── STATE QUERY ────────────────────────────────────────────
  getState() {
    return {
      game_id:      this.gameId,
      turn:         this.turnNumber,
      phase:        this.phase,
      turn_player:  this.turnPlayer,
      game_over:    this.gameOver,
      winner:       this.winner,
      player1: {
        name:  this.players.player1.name,
        lp:    this.players.player1.lp,
        hand:  this.players.player1.hand.length,
        deck:  this.players.player1.deck.length,
        field: this.players.player1.field,
      },
      player2: {
        name:  this.players.player2.name,
        lp:    this.players.player2.lp,
        hand:  this.players.player2.hand.length,
        deck:  this.players.player2.deck.length,
        field: this.players.player2.field,
      },
      chain: this.chain.getStatus(),
    };
  }

  _setupChainListeners() {
    this.chain.on('chainOpened',   d => this.emit('chainOpened',   d));
    this.chain.on('linkAdded',     d => this.emit('linkAdded',     d));
    this.chain.on('chainResolved', d => this.emit('chainResolved', d));
  }
}

// ─────────────────────────────────────────────────────────────
// EXPORTS
// ─────────────────────────────────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PTGGameEngine, StatTracker, PlayerState, PHASES, STARTING_LP };
}
if (typeof window !== 'undefined') {
  window.PTGGameEngine = PTGGameEngine;
}
