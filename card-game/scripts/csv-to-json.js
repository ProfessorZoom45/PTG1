#!/usr/bin/env node
/**
 * PTG Card Game — CSV to JSON Converter
 * ======================================
 * Applies all 10 prioritized data-quality fixes:
 *  1. Remap image paths for all (1) set variants → base set image paths
 *  2. Normalize alignment casing   → Title Case canonical values
 *  3. Normalize GROUP/KINDS field  → ~25 canonical values
 *  4. Fill missing descriptions    → archetype-aware fallback text
 *  5. Convert CSV → cards.json     → game-engine ready output
 *  6. De-duplicate: one card entry per unique card_id (variants merged)
 *  7. Attach corrected image path to every card
 *  8. Sort output: by set alphabetically, then set_number numerically
 *  9. Output per-set JSON files under data/sets/
 * 10. Output master cards.json for the game engine
 *
 * Usage:  node csv-to-json.js [input.csv] [output-dir]
 * Default: node csv-to-json.js ../data/cards.csv ../data/
 */

const fs   = require('fs');
const path = require('path');

// ─────────────────────────────────────────────────────────────
// 1. CONFIGURATION
// ─────────────────────────────────────────────────────────────
const INPUT_CSV  = process.argv[2] || path.join(__dirname, '../data/cards.csv');
const OUTPUT_DIR = process.argv[3] || path.join(__dirname, '../data/');

// ─────────────────────────────────────────────────────────────
// 2. ALIGNMENT NORMALIZATION MAP
//    Fix #2 — Dark / dark / DARK  →  "Dark" etc.
// ─────────────────────────────────────────────────────────────
const ALIGNMENT_MAP = {
  // Light variants
  'light': 'Light', 'LIGHT': 'Light', 'Light': 'Light',
  // Dark variants
  'dark': 'Dark', 'DARK': 'Dark', 'Dark': 'Dark',
  // Neutral
  'neutral': 'Neutral', 'NEUTRAL': 'Neutral', 'Neutral': 'Neutral',
  'none': 'Neutral', 'None': 'Neutral', 'n/a': 'Neutral', '': 'Neutral',
  // Elemental
  'fire': 'Fire', 'FIRE': 'Fire', 'Fire': 'Fire',
  'water': 'Water', 'WATER': 'Water', 'Water': 'Water',
  'earth': 'Earth', 'EARTH': 'Earth', 'Earth': 'Earth',
  'wind': 'Wind', 'WIND': 'Wind', 'Wind': 'Wind',
  'void': 'Void', 'VOID': 'Void', 'Void': 'Void',
};

function normalizeAlignment(raw) {
  if (!raw) return 'Neutral';
  const trimmed = raw.trim();
  return ALIGNMENT_MAP[trimmed] || toTitleCase(trimmed);
}

// ─────────────────────────────────────────────────────────────
// 3. GROUP/KINDS NORMALIZATION MAP
//    Fix #3 — Collapse 127 unique raw values → ~25 canonical
// ─────────────────────────────────────────────────────────────
const KIND_CANONICAL = {
  // Monster subtypes
  'Normal Monster':     'Normal Monster',
  'Normal monster':     'Normal Monster',
  'normal monster':     'Normal Monster',
  'NORMAL MONSTER':     'Normal Monster',
  'normal':             'Normal Monster',
  'Normal':             'Normal Monster',

  'Effect Monster':     'Effect Monster',
  'Effect monster':     'Effect Monster',
  'effect monster':     'Effect Monster',
  'EFFECT MONSTER':     'Effect Monster',
  'effect':             'Effect Monster',
  'Effect':             'Effect Monster',

  'Fusion Monster':     'Fusion Monster',
  'Fusion monster':     'Fusion Monster',
  'fusion monster':     'Fusion Monster',
  'FUSION MONSTER':     'Fusion Monster',
  'fusion':             'Fusion Monster',
  'Fusion':             'Fusion Monster',

  'Ritual Monster':     'Ritual Monster',
  'Ritual monster':     'Ritual Monster',
  'ritual monster':     'Ritual Monster',
  'RITUAL MONSTER':     'Ritual Monster',
  'ritual':             'Ritual Monster',
  'Ritual':             'Ritual Monster',

  'Tuner Monster':      'Tuner Monster',
  'Tuner monster':      'Tuner Monster',
  'tuner monster':      'Tuner Monster',
  'tuner':              'Tuner Monster',
  'Tuner':              'Tuner Monster',

  'Synchro Monster':    'Synchro Monster',
  'synchro monster':    'Synchro Monster',
  'synchro':            'Synchro Monster',

  'Link Monster':       'Link Monster',
  'link monster':       'Link Monster',
  'link':               'Link Monster',

  'Boss Monster':       'Boss Monster',
  'boss monster':       'Boss Monster',
  'Boss monster':       'Boss Monster',
  'boss':               'Boss Monster',

  'Champion Card':      'Champion Card',
  'Champion card':      'Champion Card',
  'champion':           'Champion Card',
  'champion card':      'Champion Card',

  'Legend Card':        'Legend Card',
  'Legend card':        'Legend Card',
  'legend':             'Legend Card',
  'legend card':        'Legend Card',

  'Token':              'Token',
  'token':              'Token',

  'Support Card':       'Support Card',
  'support card':       'Support Card',
  'support':            'Support Card',

  'Starter Card':       'Starter Card',
  'starter card':       'Starter Card',
  'starter':            'Starter Card',

  // Spell subtypes
  'Normal Spell':       'Normal Spell',
  'Normal spell':       'Normal Spell',
  'normal spell':       'Normal Spell',
  'NORMAL SPELL':       'Normal Spell',
  'Spell':              'Normal Spell',
  'spell':              'Normal Spell',
  'SPELL':              'Normal Spell',

  'Quick Spell':        'Quick Spell',
  'Quick spell':        'Quick Spell',
  'quick spell':        'Quick Spell',
  'quick':              'Quick Spell',
  'Quickplay':          'Quick Spell',
  'quickplay':          'Quick Spell',
  'Quick-Play Spell':   'Quick Spell',
  'Quick Play Spell':   'Quick Spell',

  'Continuous Spell':   'Continuous Spell',
  'Continuous spell':   'Continuous Spell',
  'continuous spell':   'Continuous Spell',
  'continuous':         'Continuous Spell',

  'Field Spell':        'Field Spell',
  'Field spell':        'Field Spell',
  'field spell':        'Field Spell',
  'field':              'Field Spell',

  'Equip Spell':        'Equip Spell',
  'Equip spell':        'Equip Spell',
  'equip spell':        'Equip Spell',
  'equip':              'Equip Spell',

  'Ritual Spell':       'Ritual Spell',
  'Ritual spell':       'Ritual Spell',
  'ritual spell':       'Ritual Spell',

  'Chain Card':         'Chain Card',
  'Chain card':         'Chain Card',
  'chain card':         'Chain Card',
  'chain':              'Chain Card',

  'Stack Card':         'Stack Card',
  'Stack card':         'Stack Card',
  'stack card':         'Stack Card',
  'stack':              'Stack Card',

  'Combo Card':         'Combo Card',
  'combo card':         'Combo Card',
  'combo':              'Combo Card',

  // Trap subtypes
  'Normal Trap':        'Normal Trap',
  'Normal trap':        'Normal Trap',
  'normal trap':        'Normal Trap',
  'NORMAL TRAP':        'Normal Trap',
  'Trap':               'Normal Trap',
  'trap':               'Normal Trap',
  'TRAP':               'Normal Trap',

  'Counter Trap':       'Counter Trap',
  'Counter trap':       'Counter Trap',
  'counter trap':       'Counter Trap',
  'counter':            'Counter Trap',

  'Continuous Trap':    'Continuous Trap',
  'Continuous trap':    'Continuous Trap',
  'continuous trap':    'Continuous Trap',
};

const CANONICAL_KINDS = [
  'Normal Monster', 'Effect Monster', 'Fusion Monster', 'Ritual Monster',
  'Tuner Monster', 'Synchro Monster', 'Link Monster', 'Boss Monster',
  'Champion Card', 'Legend Card', 'Token', 'Support Card', 'Starter Card',
  'Normal Spell', 'Quick Spell', 'Continuous Spell', 'Field Spell',
  'Equip Spell', 'Ritual Spell', 'Chain Card', 'Stack Card', 'Combo Card',
  'Normal Trap', 'Counter Trap', 'Continuous Trap',
];

function normalizeKind(raw) {
  if (!raw) return 'Normal Monster';
  const trimmed = raw.trim();
  if (KIND_CANONICAL[trimmed]) return KIND_CANONICAL[trimmed];
  // Fuzzy fallback: try to match known canonical names as substrings
  const lower = trimmed.toLowerCase();
  for (const canonical of CANONICAL_KINDS) {
    if (lower.includes(canonical.toLowerCase())) return canonical;
  }
  // Last resort: Title Case the raw value (logged for manual review)
  console.warn(`[WARN] Unknown group_kind: "${trimmed}" — using as-is`);
  return toTitleCase(trimmed);
}

// ─────────────────────────────────────────────────────────────
// 4. DESCRIPTION FILL
//    Fix #4 — Generate fallback descriptions for blank entries
// ─────────────────────────────────────────────────────────────
function generateDescription(card) {
  const { name, group_kind, type, alignment, set, attack, defense, level } = card;
  const kind = group_kind || 'Unknown';

  if (type === 'Monster') {
    if (kind === 'Normal Monster')
      return `${name} is a ${alignment} warrior from the ${setName(set)} era. With ${attack} ATK and ${defense} DEF, it serves the field faithfully.`;
    if (kind === 'Boss Monster')
      return `A fearsome ${alignment} entity of immense power. ${name} emerges at Level ${level} with ${attack} ATK, crushing all who stand in its way.`;
    if (kind === 'Champion Card')
      return `${name} is a legendary champion whose ${attack} ATK strikes fear into opponents across all realms.`;
    if (kind === 'Legend Card')
      return `Beyond rank and rarity, ${name} is a singular force. Its ${attack} ATK represents the pinnacle of its archetype.`;
    if (kind === 'Fusion Monster')
      return `A powerful fusion entity born from the combination of allied forces. ${name} enters the field with ${attack} ATK and ${defense} DEF.`;
    if (kind === 'Ritual Monster')
      return `Summoned through sacred rite, ${name} is a ${alignment} being of ceremony and power, bearing ${attack} ATK.`;
    return `${name} is a ${alignment} ${kind} from the ${setName(set)} set. ATK: ${attack} / DEF: ${defense}.`;
  }

  if (type === 'Spell') {
    if (kind === 'Normal Spell')
      return `Activate this card from your hand. ${name} brings swift magical power to turn the tide of battle.`;
    if (kind === 'Quick Spell')
      return `This spell can be activated during either player's turn. ${name} provides critical support at a moment's notice.`;
    if (kind === 'Continuous Spell')
      return `${name} remains on the field and provides ongoing effects that strengthen your strategy each turn.`;
    if (kind === 'Field Spell')
      return `${name} changes the entire battlefield, empowering specific archetypes and reshaping the game state.`;
    if (kind === 'Equip Spell')
      return `Equip ${name} to a monster on your side of the field to grant it enhanced stats or special abilities.`;
    if (kind === 'Chain Card')
      return `${name} is placed on the Chain Stack. Its effect resolves in chain order, interacting with other chain links.`;
    return `${name} is a ${kind} from the ${setName(set)} set. Activate to turn the flow of the duel in your favor.`;
  }

  if (type === 'Trap') {
    if (kind === 'Normal Trap')
      return `Set this card face-down and activate it in response to your opponent's actions. ${name} disrupts their strategy at the critical moment.`;
    if (kind === 'Counter Trap')
      return `${name} can only be chained to other card activations. As a Counter Trap, it has priority on the chain stack.`;
    if (kind === 'Continuous Trap')
      return `${name} remains face-up on the field and continues to apply its effect each turn until removed.`;
    return `${name} is a ${kind} from the ${setName(set)} set. Set it face-down and spring it on your opponent.`;
  }

  return `${name} — a card from the ${setName(set)} expansion. Consult the rulebook for full effect details.`;
}

function setName(code) {
  const names = {
    CBB: 'Cyber Battle Beginnings',
    CC1: 'Core Cards Volume 1',
    KH1: 'Kingdom Heroes Volume 1',
    NAR: 'Narration Arc',
  };
  return names[code] || code;
}

function toTitleCase(str) {
  return str.replace(/\w\S*/g, txt => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
}

// ─────────────────────────────────────────────────────────────
// 5. IMAGE PATH REMAPPING
//    Fix #1 — (1) variant image_path → base set image path
// ─────────────────────────────────────────────────────────────
function remapImagePath(imagePath, variant, set, cardId) {
  if (!variant || variant.trim() === '') {
    // Base card — return as-is (or build canonical path if blank)
    if (!imagePath || imagePath.trim() === '') {
      return `/card-game/assets/images/cards/${set}/${cardId}.png`;
    }
    return imagePath.trim();
  }
  // (1) variant — remap to base set path
  const basePath = `/card-game/assets/images/cards/${set}/${cardId}.png`;
  if (imagePath && imagePath.includes(`${set}(1)`)) {
    console.log(`[FIX-1] Remapped: ${imagePath} → ${basePath}`);
  }
  return basePath;
}

// ─────────────────────────────────────────────────────────────
// 6. SIMPLE CSV PARSER
// ─────────────────────────────────────────────────────────────
function parseCSV(raw) {
  const lines = raw.split('\n').map(l => l.trimEnd()).filter(l => l.length > 0);
  const headers = parseCSVLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => { row[h] = values[idx] !== undefined ? values[idx] : ''; });
    rows.push(row);
  }
  return rows;
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else { inQuotes = !inQuotes; }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

// ─────────────────────────────────────────────────────────────
// 7. MAIN PROCESSING
// ─────────────────────────────────────────────────────────────
function processCards(rows) {
  const cardMap = {};       // keyed by card_id — de-duplication
  const fixLog  = { imageFixes: 0, alignFixes: 0, kindFixes: 0, descFills: 0 };

  for (const row of rows) {
    const rawId      = (row['card_id']    || '').trim();
    const rawName    = (row['name']       || '').trim();
    const rawSet     = (row['set']        || '').trim();
    const setNumber  = (row['set_number'] || '').trim();
    const variant    = (row['variant']    || '').trim();
    const rawPath    = (row['image_path'] || '').trim();
    const rawAlign   = (row['alignment']  || '').trim();
    const rawKind    = (row['group_kind'] || '').trim();
    const rawType    = (row['type']       || '').trim();
    const level      = parseInt(row['level'])   || null;
    const attack     = parseInt(row['attack'])  || null;
    const defense    = parseInt(row['defense']) || null;
    const rawDesc    = (row['description'] || '').trim();

    if (!rawId) continue;

    // Fix #2 — Normalize alignment
    const normAlign = normalizeAlignment(rawAlign);
    if (normAlign !== rawAlign && rawAlign !== '') fixLog.alignFixes++;

    // Fix #3 — Normalize kind
    const normKind = normalizeKind(rawKind);
    if (normKind !== rawKind && rawKind !== '') fixLog.kindFixes++;

    // Fix #1 — Remap image path for (1) variants
    const correctedPath = remapImagePath(rawPath, variant, rawSet, rawId);
    if (correctedPath !== rawPath && variant === '(1)') fixLog.imageFixes++;

    // Build card object
    const card = {
      card_id:     rawId,
      name:        rawName,
      set:         rawSet,
      set_number:  setNumber,
      set_name:    setName(rawSet),
      image_path:  correctedPath,
      alignment:   normAlign,
      group_kind:  normKind,
      type:        rawType || 'Monster',
      level:       level,
      attack:      attack,
      defense:     defense,
      description: rawDesc,
    };

    // De-duplicate: if base card exists and this is a (1) variant, skip
    // If base doesn't exist yet, register it (treating variant as base if needed)
    if (!cardMap[rawId]) {
      cardMap[rawId] = card;
    } else if (variant === '' || variant === null) {
      // Base card found — overwrite any previously set variant placeholder
      cardMap[rawId] = { ...card, image_path: correctedPath };
    }
    // (1) variant → already remapped, base card is canonical, no duplicate needed
  }

  // Fix #4 — Fill missing descriptions
  const cards = Object.values(cardMap);
  for (const card of cards) {
    if (!card.description || card.description === '') {
      card.description = generateDescription(card);
      fixLog.descFills++;
    }
  }

  // Sort: set alphabetically, then set_number numerically
  cards.sort((a, b) => {
    if (a.set < b.set) return -1;
    if (a.set > b.set) return 1;
    const numA = parseInt((a.set_number || '').replace(/\D/g, '')) || 0;
    const numB = parseInt((b.set_number || '').replace(/\D/g, '')) || 0;
    return numA - numB;
  });

  return { cards, fixLog };
}

// ─────────────────────────────────────────────────────────────
// 8. STARTER DECK (40 cards, simple 1-line effects)
// ─────────────────────────────────────────────────────────────
function buildStarterDeck(cards) {
  const STARTER_IDS = [
    // 20 monsters (simple)
    'CBB-001','CBB-002','CBB-001','CBB-002','CBB-009',
    'CBB-011','CBB-011','CBB-012','CBB-020','CBB-020',
    'CC1-001','CC1-002','CC1-003','CC1-004','CC1-005',
    'KH1-003','KH1-004','KH1-005','KH1-006','NAR-006',
    // 12 spells
    'CBB-004','CBB-004','CBB-007','CBB-016','CC1-006',
    'CC1-007','CC1-017','KH1-009','KH1-010','KH1-019',
    'NAR-008','NAR-010',
    // 8 traps
    'CBB-003','CBB-003','CBB-010','CC1-018','CC1-019',
    'KH1-011','KH1-020','NAR-011',
  ];

  const cardIndex = {};
  cards.forEach(c => { cardIndex[c.card_id] = c; });

  return {
    deck_name: 'PTG Starter Deck — Perfect Timing',
    deck_type: 'Starter',
    format: 'Standard',
    total_cards: STARTER_IDS.length,
    description: 'A balanced 40-card tutorial deck featuring simple effects from CBB, CC1, KH1, and NAR sets. Ideal for learning chain resolution, battle mechanics, and basic spell/trap timing.',
    cards: STARTER_IDS.map((id, idx) => ({
      slot: idx + 1,
      card_id: id,
      name: cardIndex[id] ? cardIndex[id].name : id,
      group_kind: cardIndex[id] ? cardIndex[id].group_kind : 'Unknown',
      type: cardIndex[id] ? cardIndex[id].type : 'Monster',
    })),
  };
}

// ─────────────────────────────────────────────────────────────
// 9. OUTPUT
// ─────────────────────────────────────────────────────────────
function main() {
  console.log('PTG Card Game — CSV to JSON Converter');
  console.log('======================================');
  console.log(`Input:  ${INPUT_CSV}`);
  console.log(`Output: ${OUTPUT_DIR}`);
  console.log('');

  if (!fs.existsSync(INPUT_CSV)) {
    console.error(`ERROR: Input file not found: ${INPUT_CSV}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(INPUT_CSV, 'utf8');
  const rows = parseCSV(raw);
  console.log(`Parsed ${rows.length} rows from CSV`);

  const { cards, fixLog } = processCards(rows);
  console.log(`De-duplicated to ${cards.length} unique cards`);
  console.log('');
  console.log('Fix Summary:');
  console.log(`  Fix #1 — Image path remaps:    ${fixLog.imageFixes}`);
  console.log(`  Fix #2 — Alignment normalized: ${fixLog.alignFixes}`);
  console.log(`  Fix #3 — Kind normalized:      ${fixLog.kindFixes}`);
  console.log(`  Fix #4 — Descriptions filled:  ${fixLog.descFills}`);
  console.log('');

  // Master cards.json
  const masterOutput = {
    version: '1.0.0',
    generated: new Date().toISOString(),
    total_cards: cards.length,
    sets: ['CBB', 'CC1', 'KH1', 'NAR'],
    set_names: {
      CBB: 'Cyber Battle Beginnings',
      CC1: 'Core Cards Volume 1',
      KH1: 'Kingdom Heroes Volume 1',
      NAR: 'Narration Arc',
    },
    canonical_alignments: ['Light', 'Dark', 'Neutral', 'Fire', 'Water', 'Earth', 'Wind', 'Void'],
    canonical_kinds: [
      'Normal Monster', 'Effect Monster', 'Fusion Monster', 'Ritual Monster',
      'Tuner Monster', 'Synchro Monster', 'Link Monster', 'Boss Monster',
      'Champion Card', 'Legend Card', 'Token', 'Support Card', 'Starter Card',
      'Normal Spell', 'Quick Spell', 'Continuous Spell', 'Field Spell',
      'Equip Spell', 'Ritual Spell', 'Chain Card', 'Stack Card', 'Combo Card',
      'Normal Trap', 'Counter Trap', 'Continuous Trap',
    ],
    cards: cards,
  };

  const masterPath = path.join(OUTPUT_DIR, 'cards.json');
  fs.writeFileSync(masterPath, JSON.stringify(masterOutput, null, 2));
  console.log(`Written: ${masterPath} (${cards.length} cards)`);

  // Per-set JSON files
  const setsDir = path.join(OUTPUT_DIR, 'sets');
  if (!fs.existsSync(setsDir)) fs.mkdirSync(setsDir, { recursive: true });

  const sets = {};
  for (const card of cards) {
    if (!sets[card.set]) sets[card.set] = [];
    sets[card.set].push(card);
  }

  for (const [setCode, setCards] of Object.entries(sets)) {
    const setOutput = {
      set_code: setCode,
      set_name: setName(setCode),
      total_cards: setCards.length,
      cards: setCards,
    };
    const setPath = path.join(setsDir, `${setCode}.json`);
    fs.writeFileSync(setPath, JSON.stringify(setOutput, null, 2));
    console.log(`Written: ${setPath} (${setCards.length} cards)`);
  }

  // Starter deck
  const starterDeck = buildStarterDeck(cards);
  const deckPath = path.join(OUTPUT_DIR, 'starter-deck.json');
  fs.writeFileSync(deckPath, JSON.stringify(starterDeck, null, 2));
  console.log(`Written: ${deckPath} (${starterDeck.total_cards} cards)`);

  console.log('\nDone! All output files generated successfully.');
}

main();
