/**
 * PTG Card Game — Chain & Stack Resolution Engine
 * =================================================
 * Implements the full chain/stack resolution system including:
 *  - Chain Link building (LIFO order)
 *  - Fusion Summon classification and validation
 *  - Counter Trap priority
 *  - Speed classification (Speed 1 / Speed 2 / Speed 3)
 *  - Simultaneous Effect Go On Chain (SEGOC) rules
 *
 * TERMINOLOGY REFERENCE
 * ─────────────────────
 * Chain:        A sequence of card/effect activations that resolve in LIFO order
 *               (Last In, First Out). The last effect activated resolves first.
 * Stack:        The internal data structure holding the current chain links.
 * Chain Link:   One activation in the chain (CL1, CL2, CL3 ...).
 * LIFO:         Last In, First Out — chain resolves from the top down.
 * Speed:        Determines what can be chained to what.
 *               Speed 1 = Normal Spells, Continuous Spells, monster effects
 *               Speed 2 = Quick Spells, Normal Traps, Continuous Traps, most monster effects
 *               Speed 3 = Counter Traps only
 * Fusion Summon: A Special Summon requiring specific Fusion Materials + Polymerization/Fusion Spell
 *
 * FUSION SUMMON CLASSIFICATION
 * ────────────────────────────
 * Type A — Standard Fusion: Uses a Fusion Spell card + monsters from hand/field
 * Type B — Contact Fusion:  No Fusion Spell needed; specific monsters merge on the field
 * Type C — Ritual Fusion:   Uses a Ritual Spell + Fusion Monster card
 * Type D — Graveyard Fusion: Uses materials from the Graveyard (special rulings apply)
 *
 * Fusion Summons DO NOT start a chain on their own. They are Summon actions.
 * However, effects that RESPOND to a Fusion Summon (e.g. "When a Fusion Monster
 * is summoned: ...") DO go on the chain.
 */

// ─────────────────────────────────────────────────────────────
// SPEED CONSTANTS
// ─────────────────────────────────────────────────────────────
const SPEED = {
  SPEED_1: 1,   // Normal Spells, Field Spells, Equip Spells, Continuous Spells
  SPEED_2: 2,   // Quick Spells, Normal Traps, Continuous Traps, monster trigger effects
  SPEED_3: 3,   // Counter Traps ONLY
};

// Maps group_kind to chain speed
const KIND_SPEED_MAP = {
  'Normal Spell':       SPEED.SPEED_1,
  'Field Spell':        SPEED.SPEED_1,
  'Equip Spell':        SPEED.SPEED_1,
  'Continuous Spell':   SPEED.SPEED_1,
  'Ritual Spell':       SPEED.SPEED_1,
  'Chain Card':         SPEED.SPEED_2,   // Chain Cards are always Speed 2
  'Stack Card':         SPEED.SPEED_2,
  'Combo Card':         SPEED.SPEED_2,
  'Quick Spell':        SPEED.SPEED_2,
  'Normal Trap':        SPEED.SPEED_2,
  'Continuous Trap':    SPEED.SPEED_2,
  'Counter Trap':       SPEED.SPEED_3,
  'Normal Monster':     SPEED.SPEED_1,
  'Effect Monster':     SPEED.SPEED_1,
  'Boss Monster':       SPEED.SPEED_1,
  'Champion Card':      SPEED.SPEED_1,
  'Legend Card':        SPEED.SPEED_1,
  'Support Card':       SPEED.SPEED_1,
};

function getSpeed(groupKind) {
  return KIND_SPEED_MAP[groupKind] || SPEED.SPEED_1;
}

// ─────────────────────────────────────────────────────────────
// FUSION SUMMON CLASSIFIER
// ─────────────────────────────────────────────────────────────
const FUSION_TYPES = {
  STANDARD:  'Type-A Standard Fusion',
  CONTACT:   'Type-B Contact Fusion',
  RITUAL:    'Type-C Ritual Fusion',
  GRAVEYARD: 'Type-D Graveyard Fusion',
};

/**
 * Classifies a Fusion Summon attempt and validates material requirements.
 * @param {Object} fusionCard - The Fusion Monster card data
 * @param {Array}  materials  - Array of card objects being used as fusion materials
 * @param {string} method     - 'standard' | 'contact' | 'ritual' | 'graveyard'
 * @param {Object} spellCard  - The Fusion Spell card used (null for Contact Fusion)
 * @returns {Object} { valid: boolean, type: string, reason: string }
 */
function classifyFusionSummon(fusionCard, materials, method = 'standard', spellCard = null) {
  if (!fusionCard || fusionCard.group_kind !== 'Fusion Monster') {
    return { valid: false, type: null, reason: 'Target card is not a Fusion Monster.' };
  }

  const result = { valid: false, type: null, reason: '' };

  switch (method) {
    case 'standard':
      if (!spellCard) {
        result.reason = 'Standard Fusion requires a Fusion Spell card (e.g. Inferno Fusion, Code Rush Fusion).';
        break;
      }
      if (materials.length < 2) {
        result.reason = `Fusion Monster requires at least 2 materials. Provided: ${materials.length}.`;
        break;
      }
      result.valid = true;
      result.type  = FUSION_TYPES.STANDARD;
      result.reason = `Standard Fusion Summon using ${spellCard.name}. Materials: ${materials.map(m => m.name).join(' + ')}.`;
      break;

    case 'contact':
      if (materials.length < 2) {
        result.reason = 'Contact Fusion requires at least 2 monsters on the field (no Spell needed).';
        break;
      }
      result.valid = true;
      result.type  = FUSION_TYPES.CONTACT;
      result.reason = `Contact Fusion Summon. Materials sent from field: ${materials.map(m => m.name).join(' + ')}.`;
      break;

    case 'ritual':
      if (!spellCard || spellCard.group_kind !== 'Ritual Spell') {
        result.reason = 'Ritual Fusion requires a Ritual Spell card.';
        break;
      }
      result.valid = true;
      result.type  = FUSION_TYPES.RITUAL;
      result.reason = `Ritual Fusion using ${spellCard.name}. Materials: ${materials.map(m => m.name).join(' + ')}.`;
      break;

    case 'graveyard':
      if (materials.length < 1) {
        result.reason = 'Graveyard Fusion requires at least 1 material from the Graveyard.';
        break;
      }
      if (!spellCard) {
        result.reason = 'Graveyard Fusion still requires a Fusion Spell that specifies Graveyard usage.';
        break;
      }
      result.valid = true;
      result.type  = FUSION_TYPES.GRAVEYARD;
      result.reason = `Graveyard Fusion using ${spellCard.name}. GY Materials: ${materials.map(m => m.name).join(' + ')}.`;
      break;

    default:
      result.reason = `Unknown fusion method: "${method}". Valid: standard, contact, ritual, graveyard.`;
  }

  return result;
}

// ─────────────────────────────────────────────────────────────
// CHAIN MANAGER CLASS
// ─────────────────────────────────────────────────────────────
class ChainManager {
  constructor(gameState) {
    this.gameState  = gameState;
    this.stack      = [];           // Active chain links (LIFO stack)
    this.resolving  = false;
    this.history    = [];           // Completed chain records
    this.listeners  = {};           // Event listeners for UI
  }

  // ── EVENT SYSTEM ───────────────────────────────────────────
  on(event, callback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  }

  emit(event, data) {
    (this.listeners[event] || []).forEach(cb => cb(data));
  }

  // ── CHAIN BUILDING ─────────────────────────────────────────

  /**
   * Open a new chain with the first activation (Chain Link 1).
   * Only valid when no chain is currently resolving.
   */
  openChain(activation) {
    if (this.resolving) {
      return { success: false, reason: 'Cannot open a new chain while one is resolving.' };
    }
    if (this.stack.length > 0) {
      return { success: false, reason: 'Chain already open. Use addLink() to add to it.' };
    }

    const link = this._buildLink(activation, 1);
    if (!link.valid) return { success: false, reason: link.reason };

    this.stack.push(link);
    this.emit('chainOpened', { link, stack: [...this.stack] });
    this.emit('chainUpdated', { action: 'add', link, depth: this.stack.length });
    return { success: true, link, chainLink: 1 };
  }

  /**
   * Add a new activation to the current open chain (Chain Link 2, 3 ...).
   * Validates Speed compatibility (new link speed >= previous link speed).
   */
  addLink(activation) {
    if (this.resolving) {
      return { success: false, reason: 'Chain is currently resolving. Cannot add new links.' };
    }
    if (this.stack.length === 0) {
      return { success: false, reason: 'No open chain. Use openChain() first.' };
    }

    const newSpeed = getSpeed(activation.group_kind);
    const topSpeed = this.stack[this.stack.length - 1].speed;

    if (newSpeed < topSpeed) {
      return {
        success: false,
        reason: `Speed mismatch: cannot chain Speed ${newSpeed} to Speed ${topSpeed}. ` +
                `(Only Counter Traps [Speed 3] can chain to Counter Traps.)`,
      };
    }

    const chainLinkNum = this.stack.length + 1;
    const link = this._buildLink(activation, chainLinkNum);
    if (!link.valid) return { success: false, reason: link.reason };

    this.stack.push(link);
    this.emit('linkAdded', { link, depth: chainLinkNum });
    this.emit('chainUpdated', { action: 'add', link, depth: this.stack.length });
    return { success: true, link, chainLink: chainLinkNum };
  }

  /**
   * Close the chain and resolve all links in LIFO order.
   * Returns an array of resolution results from last to first.
   */
  async resolveChain() {
    if (this.stack.length === 0) {
      return { success: false, reason: 'No chain to resolve.' };
    }

    this.resolving = true;
    const chainSnapshot = [...this.stack];
    const results = [];

    this.emit('chainResolving', { chain: chainSnapshot, depth: chainSnapshot.length });

    // LIFO — resolve from the top (last added) to bottom (first added)
    while (this.stack.length > 0) {
      const link = this.stack.pop();
      const resolutionResult = await this._resolveLink(link);
      results.push(resolutionResult);

      this.emit('linkResolved', {
        link,
        result: resolutionResult,
        remaining: this.stack.length,
      });

      // Small delay between resolutions for UI animation
      await this._delay(300);
    }

    this.resolving = false;

    const record = {
      id: `chain-${Date.now()}`,
      timestamp: new Date().toISOString(),
      depth: chainSnapshot.length,
      links: chainSnapshot,
      results,
    };
    this.history.push(record);

    this.emit('chainResolved', { record, results });
    return { success: true, record, results };
  }

  // ── INTERNAL HELPERS ───────────────────────────────────────

  _buildLink(activation, chainLinkNum) {
    const { card, controller, effect, targetZone } = activation;

    if (!card) return { valid: false, reason: 'No card provided for chain link.' };

    const speed = getSpeed(card.group_kind);

    return {
      valid:        true,
      chain_link:   chainLinkNum,
      card_id:      card.card_id,
      card_name:    card.name,
      group_kind:   card.group_kind,
      controller:   controller || 'player1',
      effect:       effect || card.description || 'Activate card effect.',
      target_zone:  targetZone || null,
      speed:        speed,
      speed_label:  `Speed ${speed}`,
      timestamp:    Date.now(),
    };
  }

  async _resolveLink(link) {
    // In production this would call into the game state to apply the effect.
    // Here we return the resolution data for the game engine to consume.
    return {
      chain_link:  link.chain_link,
      card_id:     link.card_id,
      card_name:   link.card_name,
      resolved:    true,
      effect_text: link.effect,
      controller:  link.controller,
      timestamp:   Date.now(),
    };
  }

  _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ── STATUS QUERIES ─────────────────────────────────────────

  isOpen()       { return this.stack.length > 0 && !this.resolving; }
  isResolving()  { return this.resolving; }
  depth()        { return this.stack.length; }
  getStack()     { return [...this.stack]; }
  getHistory()   { return [...this.history]; }

  getStatus() {
    return {
      open:       this.isOpen(),
      resolving:  this.isResolving(),
      depth:      this.depth(),
      top_link:   this.stack.length > 0 ? this.stack[this.stack.length - 1] : null,
      stack:      this.getStack(),
    };
  }
}

// ─────────────────────────────────────────────────────────────
// SEGOC — Simultaneous Effect Go On Chain
// ─────────────────────────────────────────────────────────────
/**
 * When multiple effects trigger at the same time (e.g. both players'
 * effects trigger at the start of a phase), they all go on the same chain
 * in a specific order. This function orders them per SEGOC rules:
 *
 * Order of SEGOC chain building:
 *  1. Turn player's mandatory effects
 *  2. Non-turn player's mandatory effects
 *  3. Turn player's optional effects
 *  4. Non-turn player's optional effects
 *
 * @param {Array} triggers - Array of { card, controller, mandatory, effect }
 * @param {string} turnPlayer - 'player1' | 'player2'
 * @returns {Array} Ordered triggers ready to be added to a chain
 */
function resolveSEGOC(triggers, turnPlayer) {
  const nonTurnPlayer = turnPlayer === 'player1' ? 'player2' : 'player1';

  const buckets = {
    turnMandatory:    triggers.filter(t => t.controller === turnPlayer    && t.mandatory),
    nonTurnMandatory: triggers.filter(t => t.controller === nonTurnPlayer && t.mandatory),
    turnOptional:     triggers.filter(t => t.controller === turnPlayer    && !t.mandatory),
    nonTurnOptional:  triggers.filter(t => t.controller === nonTurnPlayer && !t.mandatory),
  };

  return [
    ...buckets.turnMandatory,
    ...buckets.nonTurnMandatory,
    ...buckets.turnOptional,
    ...buckets.nonTurnOptional,
  ];
}

// ─────────────────────────────────────────────────────────────
// EXPORTS
// ─────────────────────────────────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ChainManager,
    classifyFusionSummon,
    resolveSEGOC,
    SPEED,
    FUSION_TYPES,
    getSpeed,
  };
}
