// Builds data/item-db.js — the gear builder's item and enchant lists — from the Wowhead Forever data collected by
// tools/items-collect.js (saved as research/raw/forever-items.json by tools/items-receive.js).
//
// Items kept: what a Warlock can wear (cloth, cloaks, necks, rings, trinkets, held-in-off-hand items, daggers, one-handed
// swords, staves, wands; not off-hand weapons) and may wear: not items that name other classes only, not pieces of an item
// set for other classes (e.g. a Mage set), not the items in EXCLUDE. And at least one stat the sim uses for damage or
// mana: spell power (all, Shadow, Fire), hit, crit, haste, Spell Pierce, Spell Penetration, Intellect, Spirit, MP5.
// Round 210: Wowhead's splpen is Spell Pierce on Forever items (their tooltips: "Your spells pierce N Magical Resistance").
// Stamina alone is not enough. Ratings become % with the sim's own rates (data/config.js: 10 hit rating = 1%, 14 crit
// rating = 1%, 10 haste rating = 1%). "Use:" and "Chance on hit:" effects are not in the stats (not simulated yet).
// Enchants kept: all of them (Enchanting recipes and permanent item enhancements), each game enchant once with every slot
// it can go on; only enchants for slots a Warlock does not have (shields, scopes) are left out. Their stats come from
// the enchant's name as the game shows it (e.g. "Intellect +5"), or its text when the name has none; an enchant
// without a stat the sim uses is listed all the same.
// Icons: items and enchants name their icons; tools/gen-item-icons.ps1 puts them into one image (art/items/icons.jpg),
// in the order of WL.ITEM_ICONS.names below.
//
// Item changes Wowhead does not show yet (the 2026-12-14 raid item buff): tools/item-patch-*.json, merged on by tools/item-patches.js.
//
// Usage: node tools/gen-items.js [raw json]   — prints what is new, changed or gone since the last data/item-db.js.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const { load } = require('./load-wl.js');
const WL = load(ROOT, ['data/items.js', 'data/item-phases.js']);
const RAW = process.argv[2] || path.join(ROOT, 'research/raw/forever-items.json');
const OUT = path.join(ROOT, 'data/item-db.js');
const raw = JSON.parse(fs.readFileSync(RAW, 'utf8'));
const cb = WL.DEFAULT_CONFIG.combat;

const EXCLUDE = { 276765: 'Leafre\'s Ring of Precise Spell Power: 100 spell power at level 1, no source (user: remove it)' };
// Round 211 (user: "the vendor version of deathmist can be tossed. only keep the quest versions …") left out the set-1681
// pieces 226905–226912 and kept the Classic quest pieces (set 518). Round 245 turns that round (user, with the Wowhead Forever
// page of item set 1681 "Deathmist Raiment": "these are the ones that are available"): 226905–226912 are in, and the Classic
// Deathmist 22070–22077 (set 518) is out — not in the game.
[22070, 22071, 22072, 22073, 22074, 22075, 22076, 22077].forEach(id => { EXCLUDE[id] = 'Deathmist (Classic quest version, set 518): not in the game (round 245, user: set 1681 "these are the ones that are available")'; });
EXCLUDE[254013] = 'Earthen Silk Slippers: wrong stats on Wowhead (user, round 216: "scrap them completely")';
EXCLUDE[237820] = 'Outrider\'s Silk Leggings ilvl 78: no source or reputation on Wowhead; the in-game Warsong Exalted pants are 22747 (user, round 232: "change pants in the sim")';
// round 233 (item sync of 2026-11-18): new ids without any source on Wowhead
// Round 245: still out — set 1681's piece list names them, but they have no source and no tooltip on Wowhead, and their stats
// are the Classic quest pieces'; the user's set-1681 page lists 226905–226912 (in, above).
[226921, 226922, 226923, 226924, 226925, 226926, 226927, 226928].forEach(id => { EXCLUDE[id] = 'Deathmist (set 1681 piece list, new ids, no source): the Wowhead set page lists 226905–226912 (round 245)'; });
[288831, 288837, 288906, 288910, 288914, 288915, 288917, 288919, 288923, 288924].forEach(id => { EXCLUDE[id] = 'Molten Core names at item level 30, required level 1, no source: template data, not in the game'; });
EXCLUDE[237815] ='Sentinel\'s Silk Leggings ilvl 78: the Alliance twin of 237820, no reputation on Wowhead; the Silverwing Exalted pants are 22752 (round 232)';
EXCLUDE[18023] = 'Blood Ruby Pendant: Wowhead Forever says "This item is not available to players", no source (round 378, 2026-12-21)';
// Stats where Wowhead's item list disagrees with the item's own tooltip: the tooltip's numbers are used.
const STATS_FIX = { 254013: { s: { splpwr: 18, spldmg: 6, spi: 7 }, why: 'Earthen Silk Slippers: tooltip +24 damage / +18 healing; the list said 6 / 11 on 2026-11-13' },
  // Round 211 (user: "looks like bad hat lost the shadow dmg on it"): in the game it no longer has its +23 Shadow damage.
  // Round 377: Wowhead's list adds up both of the item's lines; the part that counts only in one kind of area is an effect
  // (data/trinkets.js WL.ITEM_FX): "+6 while in Snowy areas", "+4 … doubled in Strongholds and Cities".
  278223: { s: { spldmg: 61, splheal: 184, spi: 13, sta: 14 }, why: 'Fang of the Forlorn: its +6 only in Snowy areas is an item effect' },
  279863: { s: { splpwr: 4, splheal: 11, sta: 8, str: 5 }, why: 'Black Horn Necklace: its second +4 only in cities is an item effect' },
  260212: { s: { splpwr: 12, splheal: 25, int: 17, spi: 17 }, why: 'Bad Hat: no Shadow damage in the game any more (user); Wowhead still lists +23' },
  // Round 216 (user: "when i hover over channeler's it shows a different tooltip than when i click on it"): Wowhead changed it after
  // our list of 2026-11-14 — now +14 Intellect, 1% hit, +9 spell damage and healing, no Spirit (its page, read 2026-11-15).
  272406: { s: { int: 14, hitrtng: 10, splpwr: 9 }, why: "Channeler's Ring: changed on Wowhead after 2026-11-14 (+9 spell power, no Spirit)" },
  // Round 217 (user: "use 21 shadow wrath bracers as main for wrack"): a random-suffix item, kept as its "of Shadow Wrath" roll —
  // +21 Shadow damage (Wowhead Classic's random enchantments; Wowhead Forever lists none).
  11766: { s: { shasplpwr: 21 }, name: 'Flameweave Cuffs of Shadow Wrath', why: 'random suffix: the user picked the +21 Shadow Wrath roll' },
  // Round 238 (user, in-game screenshot: "add this to the bis list as an upgrade, not as a default"): Emperor's Seal kept as its
  // "of Magic" roll, +20 spell damage and healing (and +6 Arcane / Frost Resistance, not used).
  11934: { s: { splpwr: 20 }, name: "Emperor's Seal of Magic", why: 'random suffix: the of Magic roll (+20; user, in-game tooltip)' },
  13409: { s: { shasplpwr: 22 }, name: 'Tearfall Bracers of Shadow Wrath', why: 'random suffix: the +22 Shadow Wrath roll (round 220, user: "looks like those bracers can roll up to 22"; in-game tooltip)' },
  // Round 218 (user: "use shadow wrath for wrack and have omnicast as the alternative"): boots kept as their top "of Shadow Wrath"
  // roll, +30 Shadow damage (Wowhead Classic: +29 – 30, 8.3%; the user: "i think they go up to 30").
  10247: { s: { shasplpwr: 30 }, name: "Master's Boots of Shadow Wrath", why: 'random suffix: the user picked the Shadow Wrath roll (+30)' },
  // Round 218 (user: "yes make the belt main for wrack, waistcord as alternative"; asked which belt: "Master's Belt"): +30 Shadow.
  // Wowhead Classic lists no Shadow Wrath roll for it (only Fiery Wrath, +29 – 30); the user says Forever has one.
  10255: { s: { shasplpwr: 30 }, name: "Master's Belt of Shadow Wrath", why: 'random suffix: the user picked the Shadow Wrath roll (+30; Forever only)' },
  // Round 261 (user: "check if shadow wrath pants are an upgrade for wrack ds … shadow wrath pants go up to 40"): Master's Leggings
  // (ilvl 64, Requires Level 59, Binds when equipped, world drop), the highest-level Phase 1 non-raid cloth legs with a random
  // suffix (High Councillor's Pants / Eternal Sarong ilvl 63; all three give only the suffix's stat). Kept as its +40 Shadow Wrath
  // roll; Wowhead Classic lists Fiery Wrath +40 – 41 for it, no Shadow Wrath (like Master's Belt) — Forever has the roll (user).
  10252: { s: { shasplpwr: 40 }, name: "Master's Leggings of Shadow Wrath", why: 'random suffix: the Shadow Wrath roll, +40 (round 261, user: "shadow wrath pants go up to 40")' },
  // Round 309 (user: "yes add +30 shadow wrath gloves to the list"): Master's Gloves (ilvl 63, Requires Level 58, Binds when
  // equipped, world drop). +30 as the boots of the same item level; Wowhead lists no version with a suffix's stats.
  10251: { s: { shasplpwr: 30 }, name: "Master's Gloves of Shadow Wrath", why: 'random suffix: the Shadow Wrath roll, +30 (round 309, user: "yes add +30 shadow wrath gloves to the list")' },
  // Round 314 (a public evidence note of in-game tooltips: Searing Dagger shows 18 spell power in game, an implicit caster weapon
  // value without the flag, so Wowhead's list has only its +4 Spirit).
  273003: { s: { splpwr: 18, spi: 4 }, why: 'Searing Dagger: 18 implicit spell power in its in-game tooltip; the list has only +4 Spirit' },
  // Round 383 (the stats check at the end of this file): the list leaves out an item's negative stats. set: only these keys change.
  2621: { set: { sta: -5 }, why: 'Cowl of Necromancy: −5 Stamina' },
  2944: { set: { sta: -3 }, why: 'Cursed Eye of Paleth: −3 Stamina' },
  4462: { set: { sta: -6 }, why: 'Cloak of Rot: −6 Stamina' },
  4746: { set: { sta: -11 }, why: "Doomsayer's Robe: −11 Stamina" },
  5611: { set: { spi: -3 }, why: 'Tear of Grief: −3 Spirit' },
  6199: { set: { sta: -5 }, why: 'Black Widow Band: −5 Stamina' },
  6440: { set: { sta: -10 }, why: 'Brainlash: −10 Stamina' },
  18425: { set: { int: -20 }, why: "Kreeg's Mug: −20 Intellect" },
  284228: { set: { sta: -10 }, why: 'Vial of Vile Liquid: −10 Stamina' },
  284668: { set: { sta: -5 }, why: "Apothecary's Concoction: −5 Stamina" },
  287034: { set: { spi: -10 }, why: "Grove Subjugator's Blade: −10 Spirit" },
  279892: { set: { manargn: 0 }, why: 'Wisdom of Ursol: its 4 MP5 only in Forest and Grassland areas is an item effect (data/trinkets.js WL.ITEM_FX)' } };
// Round 217 (user: "swap wrack main to leggings of torment"): items missing from our Wowhead list (stats hidden when it was
// collected), as raw records from their Wowhead Forever page (read 2026-11-15).
const EXTRA = [
  { id: 22342, n: 'Leggings of Torment', l: 63, r: 58, q: 3, sl: 7, sub: 1, cls: 4, ic: 'inv_pants_09', set: 0, mx: 0, rc: 0, rr: 0, rf: 0,
    s: { shasplpwr: 34, int: 16, sta: 16 }, src: [2], sm: [{ n: 'Lord Valthalak', t: 1, z: 1583 }], cat: 'armor/cloth/slot:7' },
  // Round 254 (user: "magician's cord is now usable by warlocks as well"): Wowhead Forever still marks it Mage only (classes 128),
  // so tools/items-collect.js left it out of the list. Its Wowhead Forever page and tooltip (read 2026-11-25): Epic, item level 60,
  // Requires Level 60, Binds when picked up, 52 Armor, +12 Stamina, +24 Intellect, +19 spell damage and healing; sold by Pix
  // Xizzix (Undermine Trader, Stranglethorn Vale) for 100 Tarnished Undermine Real.
  { id: 272393, n: "Magician's Cord", l: 60, r: 60, q: 4, sl: 6, sub: 1, cls: 4, ic: 'inv_belt_43a', set: 0, mx: 0, rc: 128, rr: 0, rf: 0,
    s: { splpwr: 19, int: 24, sta: 12 }, src: [5], sm: [{ n: 'Pix Xizzix', t: 1, ti: 227853, z: 33 }], cat: 'armor/cloth/slot:6' },
  // Round 276 (user: "also add green lens of shadow wrath (+36) and green lens of fiery wrath (+36) to the gear builder. i dont think
  // it's gonna beat anything on the bis list but it's a good option for people to test"): Green Lens (10504, Engineering, item
  // level 49, Binds when equipped, 57 Armor, +10 Stamina, a random enchantment; Requires Engineering (245)) as two of its rolls —
  // two rolls of one item need two ids, so each gets its own: 10504 × 10000 + the roll's random-enchantment id (Wowhead Forever
  // tooltip, read 2026-11-28: rand 1861 = "of Shadow Wrath" +36 Shadow Spell Damage, rand 1899 = "of Fiery Wrath" +36 Fire Spell
  // Damage). Not real game item ids: nothing in the sim links an item id to Wowhead.
  { id: 105041861, n: 'Green Lens of Shadow Wrath', l: 49, r: 10, q: 3, sl: 1, sub: 1, cls: 4, ic: 'inv_helmet_44', set: 0, mx: 0, rc: 0, rr: 0, rf: 0,
    s: { shasplpwr: 36, sta: 10 }, src: [1], sm: [{ n: 'Green Lens', t: 6, c: 11, ti: 12622 }], cat: 'armor/cloth/slot:1' },
  { id: 105041899, n: 'Green Lens of Fiery Wrath', l: 49, r: 10, q: 3, sl: 1, sub: 1, cls: 4, ic: 'inv_helmet_44', set: 0, mx: 0, rc: 0, rr: 0, rf: 0,
    s: { firsplpwr: 36, sta: 10 }, src: [1], sm: [{ n: 'Green Lens', t: 6, c: 11, ti: 12622 }], cat: 'armor/cloth/slot:1' },
];
// Round 254: items Wowhead names for other classes only that a Warlock can wear in the game (the user) — kept despite the class
// mask (also kept by tools/items-collect.js from now on, CLASS_OK there).
const CLASS_OK = { 272393: "Magician's Cord: Mage only on Wowhead; usable by Warlocks in the game (user, 2026-11-25)" };
EXTRA.forEach(x => { if (!raw.items.some(y => y.id === x.id)) raw.items.push(x); });
// 2026-12-14 raid item buff (over 350 items of Onyxia's Lair, Barrow Deeps and Hyjal Summit): the game's new numbers, from
// Wowhead Forever's news post (tools/item-patch-2026-12-14.json), merged stat by stat onto the scanned stats and item level
// while Wowhead's item list still has the old ones (tools/item-patches.js; a scan that already has them changes nothing).
const ITEM_PATCH = require('./item-patches.js'), patchWarn = [];
const patched = raw.items.filter(x => ITEM_PATCH.applyItem(x, s => patchWarn.push(s))).length;
console.log('item patches (' + ITEM_PATCH.PATCHES.map(p => p.file).join(', ') + '): ' + Object.keys(ITEM_PATCH.BY_ID).length + ' items, ' +
  raw.items.filter(x => ITEM_PATCH.BY_ID[x.id]).length + ' of them in the scan, ' + patched + ' changed');
patchWarn.forEach(s => console.log('  patch warning: ' + s));
Object.keys(STATS_FIX).forEach(id => { if (ITEM_PATCH.BY_ID[id] && STATS_FIX[id].s) console.log('  patch warning: ' + id + ' has a STATS_FIX entry, which replaces the patched stats'); });
// Round 217: where an item comes from, where Wowhead's list names a vendor's NPC as a drop (Rugged Mantle of the Timbermaw: sold
// by Meilosh, the Timbermaw Hold quartermaster; Wowhead lists only a vendor source).
// Round 218: Master's Boots are a world drop (109 creatures on its Wowhead Forever page, 2026-11-15); the list names only
// Gahz'ranka (Zul'Gurub), which would mark it as a raid item.
const FROM_FIX = { 227808: 'Vendor: Meilosh', 10247: 'World drop', 10255: 'World drop', 10252: 'World drop', 10251: 'World drop', 13001: 'World drop' };   // Maiden's Circle (round 310, user: "maiden's circle is a world drop, not a specific one")   // Master's Belt: 112 creatures; Master's Leggings (round 261): no creature named on Wowhead, a random-suffix world drop like its set-mates; Master's Gloves (round 309): the list names only Aspect of Shadow
// Item scan 2026-12-10 (2nd): The Watchers' rings (the reputation at the Barrow Deeps entrance, quartermaster Nelanna Keeneye in
// Winterspring; Wowhead's reputation guide); Wowhead names no source for the Honored and higher ones.
[[275972, 'Honored'], [275973, 'Honored'], [275974, 'Honored'], [275975, 'Honored'], [275976, 'Revered'], [275977, 'Revered'], [275979, 'Revered'], [275980, 'Revered'],
 [275981, 'Exalted'], [275982, 'Exalted'], [275983, 'Exalted'], [275984, 'Exalted']].forEach(([id, st]) => { FROM_FIX[id] = 'Vendor: Nelanna Keeneye (The Watchers, ' + st + ')'; });
const WORLD_DROP = { 10247: 1, 10255: 1, 10252: 1, 10251: 1, 13001: 1 };
raw.items.forEach(x => { if (WORLD_DROP[x.id]) x.sm = []; });
const WARLOCK_BIT = 256;                                   // class mask bit of the Warlock (class 9)
const ALLIANCE = 1 | 4 | 8 | 64 | 1024, HORDE = 2 | 16 | 32 | 128 | 512;   // race mask bits
const SLOT = { 1: 'head', 2: 'neck', 3: 'shoulder', 4: 'shirt', 5: 'chest', 20: 'chest', 6: 'waist', 7: 'legs', 8: 'feet', 9: 'wrist', 10: 'hands',
  11: 'finger', 12: 'trinket', 16: 'back', 13: 'oneHand', 21: 'mainHand', 17: 'twoHand', 23: 'offHand', 15: 'ranged', 26: 'ranged', 19: 'tabard' };
const QUALITY = ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary', 'artifact', 'heirloom'];
const WEAPON = { 'weapons/daggers': 'dagger', 'weapons/staves': 'staff', 'weapons/one-handed-swords': 'sword', 'weapons/wands': 'wand' };
const TEST_NAME = { test: n => /\(TEST\)|^Test\b|\bTEST\b|Deprecated|\bDEP\b|\(old\)|^QA /i.test(n) || /\bOLD\b|zzOLD|^\[TMP\]/.test(n) };   // round 333: OLD only in capitals (Old Gloomlurker Eye, Grasp of the Old God were left out as test items)
const r2 = x => Math.round(x * 100) / 100;
const decode = t => String(t || '').replace(/ (?:Always up to date|A spell(?: from [^.]+)?)\.$/, '').replace(/&apos;|&#039;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function stats(s) {
  const o = {
    sp: (s.splpwr || 0) + (s.spldmg || 0),                 // "damage and healing" and "damage" spell power
    shadowSp: s.shasplpwr || 0, fireSp: s.firsplpwr || 0,
    hitPct: r2((s.hitrtng || 0) / cb.ratingPerHitPct),
    critPct: r2((s.critstrkrtng || 0) / cb.ratingPerCritPct + (s.splcritstrkpct || 0)),
    hastePct: r2((s.hastertng || 0) / cb.ratingPerHastePct),
    // Round 210 (user: "make sure spell pierce is properly marked … and not wrongfully marked as spell penetration"): Wowhead's
    // key splpen is listed as "Spell Penetration", but every such Forever item's own tooltip says "Your spells pierce N
    // Magical Resistance" = Spell Pierce (the wording decides, A96). An item whose tooltip says "Decreases the magical
    // resistances of your spell targets by N" is Spell Penetration (moved below, PEN_TIP).
    pierce: s.splpen || 0,
    int: s.int || 0, spi: s.spi || 0, sta: s.sta || 0, mp5: s.manargn || 0,
  };
  Object.keys(o).forEach(k => { if (!o[k]) delete o[k]; });
  return o;
}
// The items' Forever tooltips (round 210, research/raw/forever-tooltips.json), as plain text: they decide Pierce / Penetration.
const TIP = {}, TIPH = {};
try { const tt = JSON.parse(fs.readFileSync(path.join(ROOT, 'research/raw/forever-tooltips.json'), 'utf8')).tips || {}; Object.keys(tt).forEach(id => { TIP[id] = String(tt[id].h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); TIPH[id] = String(tt[id].h || ''); }); } catch (e) { /* no tooltips yet */ }
const PEN_TIP = /Equip: Decreases the magical resistances of your spell targets by \d+/;
const USEFUL = ['sp', 'shadowSp', 'fireSp', 'hitPct', 'critPct', 'hastePct', 'pierce', 'spellPen', 'int', 'spi', 'mp5'];
// Round 333: the pieces of a set with an effect in the fight (data/trinkets.js WL.SET_FX) stay without a stat of their own (Bark of the Scale)
const SET_PIECE = {}; Object.keys(WL.SET_FX || {}).forEach(s => WL.SET_FX[s].pieces.forEach(id => { SET_PIECE[id] = 1; }));
function from(x) {                                         // a short "where it comes from", when Wowhead knows it
  const m = (x.sm || [])[0], src = x.src || [];
  if (src.indexOf(1) >= 0) return 'Crafted';
  // round 256 (user: "make it say vendor: pix xizzix"): Wowhead's NPC source of a vendor item is the vendor, not a drop
  if (m && m.n && m.t === 1) return (src.indexOf(5) >= 0 && src.indexOf(2) < 0 ? 'Vendor: ' : 'Drop: ') + m.n;
  if (m && m.n && m.t === 5) return 'Quest: ' + m.n;
  if (m && m.n && m.t === 2 && RAID_CHEST[m.n]) return 'Drop: ' + CHEST_BOSS[m.n];   // round 395: the boss whose chest it is (rounds 364–394: the chest's name)
  if (src.indexOf(5) >= 0) return 'Vendor';
  if (src.indexOf(4) >= 0) return 'Quest';
  if (src.indexOf(2) >= 0) return 'Drop';
  return '';
}

// Round 157 (item filters): what kind of source, and which raid (from the drop's zone, or a quest's zone).
const RAIDS = { 2717: 'Molten Core', 2159: "Onyxia's Lair", 2677: 'Blackwing Lair', 1977: "Zul'Gurub", 3429: "Ruins of Ahn'Qiraj", 3428: "Temple of Ahn'Qiraj", 3456: 'Naxxramas',
  16597: 'Hyjal Summit', 16871: 'Barrow Deeps' };   // item scan 2026-12-10 (2nd): Wowhead now gives the new raids' drops these zone ids
const PVP_NAME = /\b(Marshal|Warlord|General|Legionnaire|Knight-Lieutenant|Knight-Captain|Blood Guard|Champion|Lieutenant Commander|Sergeant|Stone Guard|Premier)\b/;   // PvP gear by its rank names
function srcKind(x) {
  const src = x.src || [];
  if (PVP_NAME.test(x.n)) return 'pvp';
  if (src.indexOf(1) >= 0) return 'crafted';
  if (src.indexOf(4) >= 0) return 'quest';
  if (src.indexOf(5) >= 0) return 'vendor';
  if (src.indexOf(2) >= 0) return 'drop';
  return src.length ? 'other' : '';
}
// Round 210: the content phase (data/item-phases.js): the user's review, else the latest phase its sources point to.
const PR = WL.PHASE_RULES || { zones: {}, npcs: {} };
function phaseOf(id, x, kind) {
  const set = (WL.ITEM_PHASE_SET || {})[id];
  if (set) return { p: set, why: 'user' };
  let p = 1, why = '';
  (x.sm || []).forEach(m => {
    const zid = m.z || (m.t === 5 ? m.c : 0), z = PR.zones[zid]; if (z && z > p) { p = z; why = 'zone ' + zid; }   // c = a quest's zone (for a recipe it is the profession list)
    const n = m.n && PR.npcs[m.n]; if (n && n > p) { p = n; why = m.n; }
  });
  if (kind === 'pvp' && !/^Premier\b/.test(x.n) && PR.pvpRank > p) { p = PR.pvpRank; why = 'PvP rank'; }
  if (/Darkmoon/.test(x.n) && PR.darkmoon > p) { p = PR.darkmoon; why = 'Darkmoon Faire'; }
  return { p, why };
}
// Item scan of 2026-12-10 (the Forever raids opened: Barrow Deeps, Onyxia's Lair, Hyjal Summit): Wowhead names no source for
// the raid loot found so far, so the raid also comes from (1) the raid's own art in the icon name ("…_raidwarlockhyjalc60_…",
// "…_raidbarrowc60_…"), (2) the boss in the item's Forever tooltip ("Dropped by: Onyxia"), (3) Wowhead's raid loot guides
// (RAID_GUIDE, read 2026-12-10). Add the two new raids' zone ids to RAIDS once Wowhead shows their drops' zones.
const RAID_ART = [[/_raid\w*hyjal/i, 'Hyjal Summit'], [/_raid\w*barrow/i, 'Barrow Deeps']];
const RAID_BOSS = { 'Onyxia': "Onyxia's Lair",
  'Chillhowl': 'Barrow Deeps', 'Khalith the Dreadspinner': 'Barrow Deeps', 'Amethrax': 'Barrow Deeps', 'Ravus': 'Barrow Deeps', 'Darlissa': 'Barrow Deeps',
  'Elder Tangleclaw': 'Barrow Deeps', 'Well of Sorrow': 'Barrow Deeps', "Del'lynar Songwood": 'Barrow Deeps', 'Sonya Darkhallow': 'Barrow Deeps', 'Umbrinoth': 'Barrow Deeps',
  'Bandalar': 'Hyjal Summit', 'Time-Lost Battalion': 'Hyjal Summit', 'Old Gloomlurker': 'Hyjal Summit', 'Kathris the Haunted': 'Hyjal Summit',
  'Elder Minderel': 'Hyjal Summit', 'Council of Thorns': 'Hyjal Summit', 'The Wild King': 'Hyjal Summit', 'Ancient of Decay': 'Hyjal Summit',
  'Sylvestris Dusksong': 'Hyjal Summit', 'Gharalis the Abyssal': 'Hyjal Summit', 'Anara Chillwind': 'Hyjal Summit', 'Tracker Stillwind': 'Hyjal Summit',
  'Nythus the Dreambound': 'Hyjal Summit', 'Bandalar, Summit Guardian': 'Hyjal Summit', 'Kathris': 'Hyjal Summit', 'Vaelorian': 'Hyjal Summit',
  'Time-Lost Battalion Controller': 'Hyjal Summit',
  // item scan 2026-12-17: Wowhead's drop lists now name these two Hyjal Summit bosses (King's Covenant, Cloak of Wild Majesty, Bracers of the
  // Unmade King: Valdrus Blackthorne; Footwraps of Serenity: Lady Starsong), and Darlissa (Darlissa's Embrace) and Kathris (Shriekstep Slippers)
  'Valdrus Blackthorne': 'Hyjal Summit', 'Lady Starsong': 'Hyjal Summit' };
// Round 360 (item scan 2026-12-15): raid loot Wowhead lists from a chest (an object, no zone). The Dreambound Cache: Hyjal
// Summit's Nythus the Dreambound (by its name; Wowhead names no zone for it).
const RAID_CHEST = { 'Dreambound Cache': 'Hyjal Summit' };
// Round 395 (2026-12-24, Xn): the boss whose death leaves the chest (public evidence notes: Nythus leaves the Dreambound Cache, Sonya
// Darkhallow the Cache of the Warden).
const CHEST_BOSS = { 'Dreambound Cache': 'Nythus the Dreambound' };
const RAID_GUIDE = { 278299: 'Anara Chillwind', 278305: 'Anara Chillwind', 278514: 'Old Gloomlurker', 278419: 'Old Gloomlurker', 278240: 'Ancient of Decay',
  272403: 'Ancient of Decay', 278509: 'Bandalar', 278211: 'Bandalar',
  278504: 'Gharalis the Abyssal', 278476: 'Onyxia',
  278463: 'Kathris',
  278964: 'Darlissa', 278981: 'Sonya Darkhallow' };   // round 362 (2026-12-15, datamined, Wowhead names no source yet): named after the Barrow Deeps bosses Darlissa (Darlissa's Embrace) and Sonya Darkhallow (Signet of Darkhallow)   // 2026-12-12, Xn: "shriekstep slippers ... they're from kathris" (Wowhead had no source yet). Round 333: Gharalis' Nightmare (the boss of its name), Bark of the Scale (its set's other piece drops from Onyxia)
// Item scan 2026-12-10 (2nd): items that come from a raid by way of something it drops (Wowhead's loot guides and quest pages):
// the Onyxia head quests ("For All To See" / "Celebrating Good Times", Wowhead quests 7491 / 7496) and the tier tokens.
const RAID_LINKED = {
  18403: ["Onyxia's Lair", 'Quest: Head of Onyxia'], 18404: ["Onyxia's Lair", 'Quest: Head of Onyxia'], 18406: ["Onyxia's Lair", 'Quest: Head of Onyxia'],
  280882: ['Hyjal Summit', 'Token: Corrupted Pauldrons of the Harbinger (Kathris)'], 280889: ['Hyjal Summit', 'Token: Corrupted Boots of the Harbinger (Tracker Stillwind)'],
  // item scan 2026-12-12: the helm and chest tokens' tooltips now name their boss (Wowhead tooltips of 279033 / 279026)
  280887: ["Onyxia's Lair", 'Token: Corrupted Helm of the Harbinger (Onyxia)'], 280883: ['Hyjal Summit', 'Token: Corrupted Chestguard of the Harbinger (The Wild King)'] };
// Item scan 2026-12-23 (round 394, Xn: "check for confirmed loot locations for things we dont have"): Wowhead's tier token
// overview (its news of 2026-12-22) names the last two Warlock tokens' bosses, both in the Barrow Deeps (rounds 338–393 took
// these two for Hyjal Summit, from the icon's name), and Umbrinoth's drops, Pending until now.
RAID_LINKED[280888] = ['Barrow Deeps', 'Token: Corrupted Gloves of the Harbinger (Ravus and Darlissa)'];
RAID_LINKED[280886] = ['Barrow Deeps', 'Token: Corrupted Leggings of the Harbinger (Sonya Darkhallow)'];
for (const id of [278922, 278923, 278985]) RAID_LINKED[id] = ['Barrow Deeps', 'Drop: Umbrinoth'];   // Legion Commander Mantle, Grips of Tortured Worlds, Felbrand
RAID_LINKED[278917] = ['Barrow Deeps', 'Drop: Umbrinoth'];   // Drape of the Black March (its icon has Hyjal Summit's art, which rounds 367–393 went by)
// … and the last raid items without a boss, from the published loot tables of both raids (three of them agree on Hyjal Summit's)
Object.assign(FROM_FIX, { 278405: 'Drop: Nythus the Dreambound', 278475: 'Drop: Nythus the Dreambound', 278520: 'Drop: Time-Lost Battalion',
  279513: 'Drop: Hyjal Summit (trash)', 279511: 'Drop: Barrow Deeps (trash)', 279512: 'Drop: Barrow Deeps (trash)',
  280031: "Drop: Bolt (The Shaper's Terrace)", 279912: "Quest: Mapping the Way Forward / The Dark Crystal (The Shaper's Terrace)" });
// The Watchers' rings (275968–275984): the reputation of the Barrow Deeps (its trash drops the Unsullied Owl Statuette that raises it);
// round 226 (user): they come from the raid, so they carry its raid tag (out of the pre-raid lists, in the gear builder's raid filter).
for (let w = 275968; w <= 275984; w++) if (w !== 275978) RAID_LINKED[w] = ['Barrow Deeps', ''];
// Item scan 2026-12-15 (Xn: "some new stuff has been datamined from the last 3 bosses in barrows"): Wowhead names no source
// for these four yet.
for (const id of [278671, 278971, 278975, 279498]) RAID_LINKED[id] = ['Barrow Deeps', 'Drop: one of the last three bosses'];
// Round 362 (2026-12-16, Xn's screenshot of Deepburn Mantle): items Wowhead's list pages leave out (found by item number,
// 278000–280999, Wowhead tooltips); item level 72 like the four above.
for (const id of [278946, 278976, 278913]) RAID_LINKED[id] = ['Barrow Deeps', 'Drop: one of the last three bosses'];
// 2026-12-17, Xn: "signet is sonya, deepburn, umbrinoth are umbrinoth" (Wowhead names no source yet): Deepburn Mantle and Umbrinoth's Heart
// drop from Umbrinoth; Signet of Darkhallow from Sonya Darkhallow (as round 362 had it by its name).
for (const id of [278946, 278913]) RAID_LINKED[id] = ['Barrow Deeps', 'Drop: Umbrinoth'];
// Round 366 (2026-12-18): Left Tusk of Umbrinoth (278990), found by item number (Wowhead's list pages leave it out; its raw record
// is written from its Wowhead Forever tooltip): Umbrinoth's by its name, 2026-12-18, not confirmed (Wowhead names no source).
RAID_LINKED[278990] = ['Barrow Deeps', 'Drop: Umbrinoth'];
// Item scan 2026-12-17 (Xn: "check wowhead items as well"): three more that Wowhead's list pages leave out (found by item number,
// Wowhead tooltips): Circlet of Preserved Moments (278940), Legwraps of Gathering Flame (278970) and Felbrand (278985). No source
// on Wowhead yet, so their raid stays 'Pending' (round 333).
// Round 367 (2026-12-18, a hotfix build): four more found by item number, their raw records written from their Wowhead Forever
// tooltips: Legion Commander Mantle (278922), Grips of Tortured Worlds (278923, −15 Spirit), Defiance Waistcord (278986) and
// Drape of the Black March (278917). Wowhead names no source yet: the three without raid art stay 'Pending'; the Drape's
// Hyjal Summit icon art puts it in Hyjal Summit (RAID_ART), with no boss.
// Round 371 (2026-12-19, Xn: "pending ones count as phase 1. try to find out where they are from but if they're available in this
// phase but we dont know which boss then it's fine to include them"): Wowhead Forever's item pages (read 2026-12-19) now name a
// source for five of the eight: "Dropped by" Darlissa / Umbrinoth (npc zone 16871 = Barrow Deeps), "Contained in" two chests that
// hold other Barrow Deeps loot (Del'lynar's Effects: Parallax, Gloves of Distant Self, Inverted Stopwatch; Cache of the Warden:
// Signet of Darkhallow, Footpads of Final Judgment). Legion Commander Mantle, Grips of Tortured Worlds and Felbrand: still no source,
// so they stay 'Pending' (Phase 1 raid loot all the same).
RAID_LINKED[278556] = ['Barrow Deeps', 'Drop: Darlissa'];                // Sayaadstep Sandals
RAID_LINKED[278970] = ['Barrow Deeps', 'Drop: Umbrinoth'];               // Legwraps of Gathering Flame
RAID_LINKED[278986] = ['Barrow Deeps', 'Drop: Umbrinoth'];               // Defiance Waistcord
// Round 399 (2026-12-25, a reader's hint by way of Xn): the chest Del'lynar's Effects is Del'lynar Songwood's loot (named after the boss,
// as round 395 does with the other chests); public game data and the Wowhead pages read in round 371 agree.
for (const id of [278940, 278671, 278971, 278975]) RAID_LINKED[id] = ['Barrow Deeps', "Drop: Del'lynar Songwood"];   // Circlet of Preserved Moments, Parallax, Gloves of Distant Self, Inverted Stopwatch
RAID_LINKED[279498] = ['Barrow Deeps', 'Drop: Darlissa'];               // Locket of Forbidden Love
RAID_LINKED[278976] = ['Barrow Deeps', 'Drop: Sonya Darkhallow'];       // Footpads of Final Judgment (her chest, the Cache of the Warden)
RAID_LINKED[278980] = ['Barrow Deeps', 'Drop: Sonya Darkhallow'];        // Hunter's Trophy (her chest, the Cache of the Warden; round 395)
FROM_FIX[278254] = 'Drop: Time-Lost Battalion';   // item scan 2026-12-11: Footwraps of the Fallen Watch (Wowhead's Hyjal loot guide; Wowhead's own drop list names no boss)
FROM_FIX[278463] = 'Drop: Kathris';          // 2026-12-12, Xn: Shriekstep Slippers are from Kathris (see RAID_GUIDE)
FROM_FIX[278964] = 'Drop: Darlissa'; FROM_FIX[278981] = 'Drop: Sonya Darkhallow';   // round 362 (see RAID_GUIDE)
// Item scan 2026-12-12 (the BiS page showed a bare "Drop"): where Wowhead's "Dropped by" / "Contained in" tabs of the item pages
// put them. Many droppers at tiny rates = a world drop; one boss or one chest = that one.
Object.assign(FROM_FIX, {
  944: 'World drop', 1713: 'World drop', 1716: 'World drop', 3075: 'World drop', 11302: 'World drop', 13007: 'World drop', 14558: 'World drop',
  12103: 'Drop: Balnazzar (Stratholme)', 13369: 'Drop: Balnazzar (Stratholme)', 18720: 'Drop: Balnazzar (Stratholme)',
  18497: "Drop: Guard Slip'kik / Guard Mol'dar (Dire Maul)", 18534: 'Gordok Tribute (Dire Maul)',
  18681: 'Drop: Scholomance bosses (the Barovs, Instructor Malicia, The Ravenian …)', 18709: 'Arena Spoils (Gurubashi Arena)',
  280032: "Drop: Bolt (The Shaper's Terrace)", 287018: 'Drop: Alcaz Prison (trash)',
  2565: 'World drop', 2567: 'World drop', 2721: 'World drop',
  13965: "Quest: General Drakkisath's Demise / For The Horde! (Blackrock Spire)", 13968: "Quest: General Drakkisath's Demise / For The Horde! (Blackrock Spire)",
  19090: 'Vendor: Frostwolf Supply Officer (Alterac Valley)', 19309: 'Vendor: Stormpike / Frostwolf Supply Officer (Alterac Valley)',
  19311: 'Vendor: Stormpike / Frostwolf Supply Officer (Alterac Valley)', 19315: 'Vendor: Stormpike / Frostwolf Supply Officer (Alterac Valley)',
  19325: 'Vendor: Stormpike / Frostwolf Supply Officer (Alterac Valley)', 21563: 'Vendor: Stormpike / Frostwolf Supply Officer (Alterac Valley)',
  19595: 'Vendor: Silverwing / Warsong Supply Officer (Warsong Gulch)', 21565: 'Vendor: Silverwing / Warsong Supply Officer (Warsong Gulch)',
  22678: 'Quest: Epic Armaments of Battle (Argent Dawn)', 226909: 'Vendor: Deliana (Ironforge) / Mokvar (Orgrimmar)',
  226911: 'Vendor: Deliana (Ironforge) / Mokvar (Orgrimmar)', 19957: 'Made from a Punctured Voodoo Doll' });
// Item scan 2026-12-23 (round 394): the item pages' "Dropped by" / "Sold by" / "Quest" lists, for items that showed a bare
// "Drop", "Vendor", "Quest" or nothing. Many trash mobs at tiny rates in one or two dungeons = that dungeon's trash.
const SCHOLO = 'Drop: Scholomance bosses (the Barovs, Instructor Malicia, The Ravenian …)', TRIBUTE = 'Gordok Tribute (Dire Maul)';
Object.assign(FROM_FIX, {
  1443: 'World drop', 3475: 'World drop, also General Drakkisath (Upper Blackrock Spire)', 13958: "Quest: Warlord's Command / Maxwell's Mission (Blackrock Spire)",
  14626: SCHOLO, 14629: SCHOLO, 14631: SCHOLO, 14632: SCHOLO, 14633: SCHOLO,
  16684: 'Drop: Doctor Theolen Krastinov (Scholomance)', 16705: 'Drop: Lorekeeper Polkelt (Scholomance)',
  15801: 'Quest: Mission Accomplished!', 15824: 'Quest: Put Her Down / The Pack Mistress (Blackrock Spire)', 18369: 'Quest: Unfinished Gordok Business (Dire Maul)',
  16685: 'Drop: casters in Stratholme, Scholomance and Lower Blackrock Spire', 16696: 'Drop: casters in Blackrock Spire', 16702: 'Drop: casters in Stratholme and Scholomance',
  18450: "Drop: Guard Fengus / Slip'kik / Mol'dar (Dire Maul)", 18496: "Drop: Guard Slip'kik / Guard Mol'dar (Dire Maul)",
  18475: TRIBUTE, 18500: TRIBUTE, 18532: TRIBUTE, 18743: 'Drop: Stratholme (trash)', 22301: "Sothos and Jarien's Heirlooms (Stratholme)",
  12554: 'Drop: Princess Moira Bronzebeard (Blackrock Depths)', 12556: 'Drop: Princess Moira Bronzebeard (Blackrock Depths)', 13360: 'Drop: Grand Crusader Dathrohan (Stratholme)',
  10843: "Drop: Shade of Hakkar (Sunken Temple)", 10844: "Drop: Shade of Hakkar (Sunken Temple)",
  19085: 'Vendor: Jekyll Flandring (Alterac Valley)', 19096: 'Vendor: Jekyll Flandring (Alterac Valley)', 19101: 'Vendor: Jekyll Flandring (Alterac Valley)',
  19086: 'Vendor: Thanthaldis Snowgleam (Alterac Valley)', 19094: 'Vendor: Thanthaldis Snowgleam (Alterac Valley)', 19098: 'Vendor: Thanthaldis Snowgleam (Alterac Valley)', 19102: 'Vendor: Thanthaldis Snowgleam (Alterac Valley)',
  19312: 'Vendor: Thanthaldis Snowgleam / Jekyll Flandring (Alterac Valley)', 226906: 'Vendor: Mokvar (Orgrimmar)' });
const droppedBy = x => { const m = String(TIP[x.id] || '').match(/Dropped by:\s*([^<]+?)\s*(?:Drop Chance|$)/); return m ? m[1].trim() : ''; };
function raidOf(x) {
  const m = (x.sm || []).map(y => RAIDS[y.z] || RAIDS[y.c] || (y.t === 1 && RAID_BOSS[y.n]) || (y.t === 2 && RAID_CHEST[y.n]) || '').filter(Boolean)[0]; if (m) return m;   // round 360: + a raid chest   // a drop from a raid boss (Onyxia drops carry no zone)
  if ((x.src || []).length) return '';                       // a known source that is no raid (the crafted Demonheart pieces share the raid art)
  const a = RAID_ART.find(r => r[0].test(x.ic || '')); if (a) return a[1];
  const b = droppedBy(x) || RAID_GUIDE[x.id]; return (b && RAID_BOSS[b]) || '';
}

// Item sets for other classes: their pieces are out
const otherClassSet = {}, otherClassPiece = {};
(raw.sets || []).forEach(s => { if (s.rc && !(s.rc & WARLOCK_BIT)) { otherClassSet[s.id] = s.n; (s.p || []).forEach(id => { otherClassPiece[id] = s.n; }); } });

// Round 241 (item sync of 2026-11-22): an item counts toward a set only when the set's piece list names it. The crafted
// Demonheart Leggings / Gloves / Spaulders / Boots (273940–273943) carry set 2100 "Demonheart Raiment", but its tooltip lists
// six other ids (280882–280889, not on Wowhead yet): rounds 241–337 counted them toward nothing (round 338: they count,
// below). Set 345 "Champion's Threads" keeps its
// Robe and Gloves (272548, 272553) as before: Wowhead lists 4 pieces without them yet gives a (6) bonus, so they look like
// pieces in the game (not checked in game).
// Round 245 (user: "these are the ones that are available", the Wowhead Forever page of set 1681): that page lists
// 226905–226912 as Deathmist Raiment's pieces; our data's piece list (and the pieces' tooltips) name 226921–226928, ids
// without any source (left out, round 233) — so 226905–226912 count toward set 1681.
// Round 338 (the user, in game 2026-12-11: "does a crafted Demonheart piece count toward the set?" → "yes it does"): the crafted
// Demonheart Leggings / Gloves / Spaulders / Boots (273940–273943) count toward set 2100 Demonheart Raiment like the raid piece
// of their slot (rounds 241–337: toward nothing). The set's tooltip names its pieces by name, so "(n/6)" counts them too.
const SET_KEEP = { 345: [272548, 272553], 1681: [226905, 226906, 226907, 226908, 226909, 226910, 226911, 226912],
  2100: [273940, 273941, 273942, 273943] };
const setPieces = {}; (raw.sets || []).forEach(s => { if (s.p && s.p.length) setPieces[s.id] = s.p; });
const setHas = (sid, id) => !setPieces[sid] || setPieces[sid].indexOf(id) >= 0 || (SET_KEEP[sid] || []).indexOf(id) >= 0;
const unlinked = [];
// Round 241: a unique-equipped category ("Unique-Equipped: Artisan's Tier (1)": at most 1 item of that category worn, across
// all slots): from the trinket tooltip in the item data (x.tt), else from the item's Forever tooltip. Plain "Unique-Equipped"
// (no category) stays `unique` (from mx).
// Round 313 (patch 2026-12-01: "Don Julio's Band and Don Rodrigo's Band share a unique equip category"): until the item
// data names that category, it is set here.
const UNIQUE_FIX = { 19325: "Don's Band", 21563: "Don's Band" };
function uniqueCat(x) {
  const m = String(x.tt || '').match(/Unique-Equipped: ([^\n(<]+?) \((\d+)\)/) || String(TIPH[x.id] || '').match(/Unique-Equipped: ([^\n(<]+?) \((\d+)\)/);
  return m ? { cat: decode(m[1].trim()), max: +m[2] } : null;
}

// Round 210: every icon keeps its place in the icon sheet (the names of the current data/item-db.js come first, unused ones
// included); new icons go at the end. So art/items/icons.jpg only needs new squares when new icons come.
const icons = [], iconAt = {};
try {
  const box0 = { window: {} }; box0.WL = box0.window.WL = {};
  require('vm').runInNewContext(fs.readFileSync(OUT, 'utf8'), box0);
  ((box0.WL.ITEM_ICONS || {}).names || []).forEach(n => { if (iconAt[n] == null) { iconAt[n] = icons.length; icons.push(n); } });
} catch (e) { /* no list yet */ }
const iconOf = ic => { ic = ic || 'inv_misc_questionmark'; if (iconAt[ic] == null) { iconAt[ic] = icons.length; icons.push(ic); } return iconAt[ic]; };
// Round 216 (user: "arcane crystal pendant is a mage item"): an item whose every source is another class's quest (Wowhead's
// quest category: -161 Mage, -262 Priest, …) carries no class flag, but a Warlock cannot get it — left out.
const CLASS_QUEST = { '-81': 'Warrior', '-82': 'Shaman', '-141': 'Paladin', '-161': 'Mage', '-162': 'Rogue', '-261': 'Hunter', '-262': 'Priest', '-263': 'Druid' };
const otherClassQuest = x => x.sm && x.sm.length && x.sm.every(s => s.t === 5 && CLASS_QUEST[s.c]);
// Round 382: an item's side ('Alliance' / 'Horde' / '' both) from the item data: the race mask, the factions of the tooltip's
// "Requires <faction> - <standing>" lines (one line per side = both sides), the rank pair "Requires <Alliance rank> / <Horde rank>
// (Rank n)" with the rank in the item's name, and the quest it comes from. A faction in neither table counts as both sides and is printed.
const FACTION_SIDE = { 'Stormpike Guard': 'Alliance', 'Silverwing Sentinels': 'Alliance', 'The League of Arathor': 'Alliance', 'Theramore Expeditionary Force': 'Alliance',
  'Frostwolf Clan': 'Horde', 'Warsong Outriders': 'Horde', 'The Defilers': 'Horde', 'Darkspear Raiders': 'Horde' };
const FACTION_BOTH = ['Booty Bay', 'Everlook', 'Gadgetzan', 'Ratchet', 'Brood of Nozdormu', 'The Watchers'];
// The item data names no side for a quest. Faction pairs: Saving Sharpbeak (Alliance) / Job Opening: Guard Captain of Revantusk Village
// (Horde), trinkets of round 306; The Princess's Surprise (Alliance: Songstone of Ironforge) / The Princess Saved? (Horde: Eye of Orgrimmar).
const QUEST_SIDE = { 2994: 'Alliance', 7862: 'Horde', 4363: 'Alliance', 4004: 'Horde' };
const unplaced = {};
function sideOf(x) {
  if (x.rr && !(x.rr & HORDE)) return 'Alliance';
  if (x.rr && !(x.rr & ALLIANCE)) return 'Horde';
  const tip = TIP[x.id] || '', sides = {}; let m;
  const re = /Requires (?!Level )([A-Z][\w' ]*?) - (?:Neutral|Friendly|Honored|Revered|Exalted)\b/g;
  while ((m = re.exec(tip))) {
    if (!FACTION_SIDE[m[1]] && FACTION_BOTH.indexOf(m[1]) < 0) (unplaced[m[1]] = unplaced[m[1]] || []).push(x.id);
    sides[FACTION_SIDE[m[1]] || 'both'] = 1;
  }
  if ((m = /Requires (?!Level )([A-Z][\w ]*?) \/ ([A-Z][\w ]*?) \(Rank \d+\)/.exec(tip))) {
    if (x.n.indexOf(m[1] + "'s ") >= 0) sides.Alliance = 1; else if (x.n.indexOf(m[2] + "'s ") >= 0) sides.Horde = 1;
  }
  const quests = (x.sm || []).filter(s => s.t === 5), q = quests.length ? QUEST_SIDE[quests[0].ti] : '';
  if (q && quests.every(s => QUEST_SIDE[s.ti] === q)) sides[q] = 1;
  const k = Object.keys(sides);
  return k.length === 1 && k[0] !== 'both' ? k[0] : '';
}
const dropped = { otherClass: 0, otherClassSet: 0, otherClassQuest: 0, excluded: 0, test: 0, slot: 0, noStat: 0 }, items = {};
raw.items.slice().sort((a, b) => a.id - b.id).forEach(x => {
  if (EXCLUDE[x.id]) { dropped.excluded++; return; }
  if (x.rc && !(x.rc & WARLOCK_BIT) && !CLASS_OK[x.id]) { dropped.otherClass++; return; }   // round 254: CLASS_OK
  if (otherClassPiece[x.id] || otherClassSet[x.set]) { dropped.otherClassSet++; return; }
  if (otherClassQuest(x)) { dropped.otherClassQuest++; return; }
  if (TEST_NAME.test(x.n)) { dropped.test++; return; }
  const slot = SLOT[x.sl];
  if (!slot || !WL.GEAR_SLOTS.some(s => s.fits.indexOf(slot) >= 0)) { dropped.slot++; return; }
  const sfx = STATS_FIX[x.id] || {};
  let st = stats(Object.assign({}, sfx.s || x.s, sfx.set));   // set: round 383
  const tfx = WL.TRINKET_FX && WL.TRINKET_FX[x.id];
  if (st.pierce && TIP[x.id] && PEN_TIP.test(TIP[x.id]) && !/Your spells pierce/.test(TIP[x.id])) { st.spellPen = st.pierce; delete st.pierce; }   // round 210
  if (tfx && tfx.stats) st = Object.assign({}, tfx.stats);   // round 209: a trinket's own stats where Wowhead's list counts a zone bonus always
  if (!USEFUL.some(k => st[k]) && !(WL.TRINKET_FX && WL.TRINKET_FX[x.id]) && !(WL.ITEM_FX && WL.ITEM_FX[x.id]) && !SET_PIECE[x.id]) { dropped.noStat++; return; }   // round 333: other gear with an effect, a piece of a set with one   // round 166: a trinket with an effect in data/trinkets.js stays
  const it = { name: (STATS_FIX[x.id] && STATS_FIX[x.id].name) || x.n, slot, quality: QUALITY[x.q] || 'common', ilvl: x.l || 0, req: x.r || 0, stats: st, icon: iconOf(x.ic) };
  if (WEAPON[x.cat]) it.weapon = WEAPON[x.cat];
  if (x.set && setHas(x.set, x.id)) it.set = x.set; else if (x.set) unlinked.push(x.id + ' ' + x.n + ' (set ' + x.set + ')');   // round 241, item sync
  // Round 390: the item list's own flag (mx) is 0 for many "Unique-Equipped" items (Rune Band of Wizardry, Prism of Duality …): their tooltip says it.
  if (x.mx === 1 || /Unique-Equipped(?!:)/.test(TIP[x.id] || x.tt || '')) it.unique = true;
  const uc = uniqueCat(x); if (uc) { it.uniqueCat = uc.cat; it.uniqueMax = uc.max; }   // round 241, item sync
  if (UNIQUE_FIX[x.id] && !uc) { it.uniqueCat = UNIQUE_FIX[x.id]; it.uniqueMax = 1; }   // round 313
  const side = sideOf(x); if (side) it.side = side;            // round 382
  const db = !(x.src || []).length && droppedBy(x);           // item scan 2026-12-10: no source on Wowhead, a boss in the tooltip
  const f = FROM_FIX[x.id] || (RAID_LINKED[x.id] || [])[1] || from(x) || (db ? 'Drop: ' + db : ''); if (f) it.from = f;
  const sc = srcKind(x) || ((db || /^Drop: /.test(FROM_FIX[x.id] || '')) ? 'drop' : ''); if (sc) it.src = sc;
  // Round 333 (user: "have the raid tag be pending"): the raids' loot without a boss or art to tell its raid (an epic of the new
  // raids' item ids, 278000–279999, with no source on Wowhead) is raid loot all the same: raid 'Pending' until its raid is known.
  const rd = (RAID_LINKED[x.id] || [])[0] || raidOf(x) || (!sc && x.q === 4 && x.id >= 278000 && x.id < 280000 ? 'Pending' : ''); if (rd) it.raid = rd;
  if (it.from === 'Drop' && rd && rd !== 'Pending') it.from = 'Drop: ' + rd;   // item scan 2026-12-10 (2nd): the raid's zone, no boss named
  const ph = phaseOf(x.id, x, sc); if (ph.p !== 1) it.phase = ph.p;   // round 210
  items[x.id] = it;
});

// ---------- enchants ----------
// Which slots: from the recipe / item text ("Permanently enchant bracers …", "… to a leg or head slot item").
function enchSlots(text) {
  const t = text.toLowerCase().replace(/off-hand|off hand/g, 'offhand'), out = [];
  const add = k => { if (out.indexOf(k) < 0) out.push(k); };
  if (/bracer|wrist/.test(t)) add('wrist');
  if (/\bchest\b/.test(t)) add('chest');
  if (/\bboots\b|\bfeet\b|\bfoot\b/.test(t)) add('feet');
  if (/\bgloves\b|\bhands\b/.test(t)) add('hands');
  if (/\bcloak\b/.test(t)) add('back');
  if (/\bhead\b|\bhelm\b/.test(t)) add('head');
  if (/\blegs?\b|\bleggings\b|\bpants\b/.test(t)) add('legs');
  if (/\bshoulders?\b/.test(t)) add('shoulder');
  if (/\brings?\b|\bfinger\b/.test(t)) add('finger1'), add('finger2');
  if (/\boffhand\b/.test(t)) add('offHand');
  if (/\bnecklace\b|\bneck\b/.test(t)) add('neck');                 // Forever: necklace enchants
  if (/\bbelt\b|\bwaist\b/.test(t)) add('waist');                   // Forever: belt augments
  if (/weapon|\bstaff\b/.test(t) && !/ranged weapon|\bscope\b|\bbow\b|\bgun\b|\bcrossbow\b/.test(t)) add('mainHand');
  return out;
}
function twoHandOnly(text) { return /two-?handed|\b2h\b/i.test(text); }
// Stats: from the enchant's name ("Intellect +5", "+65 Spell Power", "Healing Spells +35/Damage Spells +12"); the text
// (e.g. "… and up to 19 points of damage to spells", "increase all stats by 4") when the name gives none.
function enchStats(name, text) {
  const o = {}, n = name, t = text;
  const num = (re, s) => { const m = s.match(re); return m ? +(m[1] || m[2]) : 0; };
  const set = (k, v) => { if (v) o[k] = (o[k] || 0) + v; };
  const fromName = () => {
    if (!/^(Frost|Arcane|Holy|Nature|Fire|Shadow)\b/i.test(n)) set('sp', num(/Spell Power \+(\d+)|\+(\d+) Spell Power/i, n) || num(/Healing and Spell Damage \+(\d+)|Spell Damage(?: and Healing)? \+(\d+)/i, n) || num(/\+(\d+) Spell Damage/i, n) ||
      num(/Damage Spells \+(\d+)/i, n));
    if (!/Frost|Arcane|Holy|Nature|Fire|Shadow/i.test(n)) { /* plain spell power handled above */ }
    set('shadowSp', num(/^Shadow (?:Spell )?Damage \+(\d+)/i, n));
    set('fireSp', num(/^Fire (?:Spell )?Damage \+(\d+)/i, n));
    set('int', num(/Intellect \+(\d+)|\+(\d+) Intellect/i, n));
    set('spi', num(/Spirit \+(\d+)|\+(\d+) Spirit/i, n));
    set('sta', num(/Stamina \+(\d+)|\+(\d+) Stamina/i, n));
    const all = num(/All Stats \+(\d+)|\+(\d+) All Stats/i, n); if (all) { set('int', all); set('spi', all); set('sta', all); }
    set('mp5', num(/Mana Regen \+?(\d+)|(\d+) mana (?:every|per) 5/i, n));
    set('hastePct', num(/Haste \+(\d+)%|\+(\d+)% Haste/i, n));
    set('hitPct', num(/Spell Hit \+(\d+)%|\+(\d+)% Spell Hit/i, n));   // an enchant's plain "Hit +1%" is melee / ranged hit
    // round 166: "Attack Power +26 and +1% Critical Strike" (Might of the Scourge) is melee crit, not spell crit
    if (!/Attack Power|Ranged|Melee/i.test(n) || /Spell Crit/i.test(n)) set('critPct', num(/Crit(?:ical Strike)?(?: Chance)? \+(\d+)%|\+(\d+)% (?:Spell )?Crit/i, n));
    set('hitPct', r2(num(/Hit Rating \+(\d+)|\+(\d+) Hit Rating/i, n) / cb.ratingPerHitPct));
    set('critPct', r2(num(/Critical Strike Rating \+(\d+)|\+(\d+) Critical Strike Rating/i, n) / cb.ratingPerCritPct));
    set('hastePct', r2(num(/Haste Rating \+(\d+)|\+(\d+) Haste Rating/i, n) / cb.ratingPerHastePct));
    set('spellPen', num(/Spell Penetration \+(\d+)|\+(\d+) Spell Penetration/i, n));
  };
  fromName();
  if (!Object.keys(o).length) {                            // the name says nothing usable: the text
    set('sp', num(/up to (\d+) points of damage to (?:damage )?spells/i, t) || num(/up to (\d+) (?:points of )?damage (?:to|of) spells|damage spells by up to (\d+)|damage done by spells by up to (\d+)/i, t) || num(/add up to (\d+) damage to spells/i, t));
    const all = num(/all stats by (\d+)/i, t); if (all) { set('int', all); set('spi', all); set('sta', all); }
  }
  Object.keys(o).forEach(k => { if (!o[k]) delete o[k]; });
  return o;
}
// Round 166 (user: "make sure there's nothing that isn't usable or useful for warlock. for example i see the zg enchant for
// mages in there or hunters"): the Zul'Gurub head / leg enchants come from one class's quest each — only the Warlock's
// (Hoodoo Hex) stays. Hand-kept: the enchant data names no class.
const ZG_CLASS_ENCHANT = { 'Presence of Might': 'Warrior', "Syncretist's Sigil": 'Paladin', "Falcon's Call": 'Hunter', "Vodouisant's Vigilant Embrace": 'Shaman',
  'Presence of Sight': 'Mage', 'Hoodoo Hex': 'Warlock', 'Prophetic Aura': 'Priest', "Animist's Caress": 'Druid', "Death's Embrace": 'Rogue' };
// Stats a Warlock enchant can give the sim (round 166: Stamina too — it feeds health, Life Tap and Touch of the Grave);
// an enchant with none of them (resistances, armor, movement, melee-only, healing-only …) is left out.
const ENCH_USEFUL = USEFUL.concat(['sta']);
// round 216 (user: "show the enchant as a clickable thing too so it goes to the wowhead link"): the Wowhead page of an
// enchant — the item that applies it when it is not an Enchanting recipe (kit, arcanum: item=…), else its spell (spell=…)
const whOf = e => { const ench = /^Enchant/.test(e.from || ''); return e.item && !ench ? 'item=' + e.item : e.spell ? 'spell=' + e.spell : e.item ? 'item=' + e.item : null; };   // kits / arcanums: their item
const enchants = {}, enchDropped = { noSlot: 0, otherClass: 0, noStat: 0 };
// Round 388: enchants the game changed after the scan. Arcanum of Rapidity: +1% attack speed until the hotfix of 2026-12-22, now
// +1% haste (melee, ranged and casting speed), named "Haste +1%". A newer scan that has the new name is left as it is.
const ENCH_PATCH = { 2543: { from: 'Attack Speed +1%', n: 'Haste +1%', desc: 'Permanently adds 1% haste (attack and casting speed) to a leg or head slot item. Does not stack with other enchantments for the selected equipment slot.' } };
(raw.enchants || []).forEach(e0 => {
  const ep = ENCH_PATCH[e0.id], e = ep && decode(e0.n) === ep.from ? Object.assign({}, e0, { n: ep.n, desc: ep.desc }) : e0;
  const text = decode(e.desc), slots = enchSlots(text);
  const name = /^\$/.test(e.n) ? decode(e.sn) : decode(e.n);       // an unfinished game text ("$@spelldesc…"): the item's name
  const src = /^Enchant /.test(e.from) ? 'Enchanting' : e.from;   // an enchanting scroll counts as Enchanting
  if (!slots.length) { enchDropped.noSlot++; return; }
  if (ZG_CLASS_ENCHANT[src] && ZG_CLASS_ENCHANT[src] !== 'Warlock') { enchDropped.otherClass++; return; }
  const cur = enchants[e.id];
  if (cur) {                                               // the same enchant from another recipe / item: more slots, more sources
    slots.forEach(s => { if (cur.slots.indexOf(s) < 0) cur.slots.push(s); });
    if (slots.indexOf('mainHand') >= 0) cur.mh.push(twoHandOnly(text));
    if (cur.from.indexOf(src) < 0) cur.from.push(src);
    if (!cur.wh) cur.wh = whOf(e);
    return;
  }
  const en = { name, slots, stats: enchStats(name, text), text, from: [src], icon: iconOf(e.ic), mh: slots.indexOf('mainHand') >= 0 ? [twoHandOnly(text)] : [] };
  const w = whOf(e); if (w) en.wh = w;
  enchants[e.id] = en;
});
Object.keys(enchants).forEach(id => { if (!ENCH_USEFUL.some(k => enchants[id].stats[k]) && !(WL.ENCHANT_FX && WL.ENCHANT_FX[id])) { delete enchants[id]; enchDropped.noStat++; } });   // round 166; round 167: an enchant with an effect in data/trinkets.js stays
Object.keys(enchants).forEach(id => { const e = enchants[id]; e.slots.sort((a, b) => WL.GEAR_SLOTS.findIndex(s => s.key === a) - WL.GEAR_SLOTS.findIndex(s => s.key === b)); e.from = e.from.join(', '); if (e.mh.length && e.mh.every(Boolean)) e.twoHand = true; delete e.mh; });   // twoHand: only on a two-handed weapon

// What changed since the last file
let old = {}, oldE = {};
try { const box = { window: {} }; box.WL = box.window.WL = {}; require('vm').runInNewContext(fs.readFileSync(OUT, 'utf8'), box); old = box.WL.ITEMS || {}; oldE = box.WL.ENCHANTS || {}; } catch (e) { old = {}; }
const diff = (now, before) => {
  const ids = Object.keys(now), oldIds = Object.keys(before), norm = o => JSON.stringify(Object.assign({}, o, { icon: 0 }));
  return { added: ids.filter(id => !before[id]), gone: oldIds.filter(id => !now[id]), changed: ids.filter(id => before[id] && norm(before[id]) !== norm(now[id])) };
};
const di = diff(items, old), de = diff(enchants, oldE);

// ---------- item sets (round 210, user: "start implementing the set bonuses for phase 1 items") ----------
// Every set with a piece in the list: its name, size, the pieces in the list and its bonuses from the pieces' tooltips
// ("(3) Set: …" with the bonus spell). A bonus's stats come from its text, in the item list's sense (Forever's plain "chance
// to hit / get a critical strike" is spell hit / crit, as on items); bonuses without a stat the sheet has (resistances,
// armor, speed, procs) carry only their text — the procs that matter are simulated from data/trinkets.js WL.SET_FX.
function setStats(text) {
  const o = {}, n = re => { const m = text.match(re); return m ? +m[1] : 0; };
  const put = (k, v) => { if (v) o[k] = (o[k] || 0) + v; };
  put('sp', n(/damage and healing done by magical spells and effects by up to (\d+)/i) || n(/damage done by spells and effects by up to (\d+)/i));
  put('hitPct', n(/Improves your chance to hit(?: with spells)? by ([\d.]+)%/i));
  put('critPct', n(/Improves your chance to get a critical strike(?: with spells)? by ([\d.]+)%/i));
  put('mp5', n(/Restores (\d+) mana per 5 sec/i));
  put('int', n(/^\+(\d+) Intellect\.?$/i)); put('spi', n(/^\+(\d+) Spirit\.?$/i)); put('sta', n(/^\+(\d+) Stamina\.?$/i));
  put('spellPen', n(/Decreases the magical resistances of your spell targets by (\d+)/i));
  put('pierce', n(/Your spells pierce (\d+) Magical Resistance/i));
  return o;
}
const setsById = {}; (raw.sets || []).forEach(s => { setsById[s.id] = s; });
const itemSets = {};
Object.keys(items).forEach(id => {
  const sid = items[id].set; if (!sid) return;
  const s = itemSets[sid] || (itemSets[sid] = { name: (setsById[sid] || {}).n || '', size: ((setsById[sid] || {}).p || []).length, items: [], bonuses: [] });
  s.items.push(+id);
  const h = TIPH[id] || '', re = /\((\d)\) Set ?:\s*(?:<a[^>]*spell=(\d+)[^>]*>)?([\s\S]*?)(?:<\/a>)?<\/span>/g, b = []; let m;
  while ((m = re.exec(h))) b.push({ n: +m[1], spell: +m[2] || 0, text: decode(m[3].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()) });
  if (b.length > s.bonuses.length) s.bonuses = b;
  const sz = h.match(/\(\d+\/(\d+)\)<\/span>/); if (sz) s.size = Math.max(+sz[1], b.reduce((a, x) => Math.max(a, x.n), 0));   // round 390: Champion's Threads says (0/4) above a 6-piece bonus
});
// Round 211 (user, with an in-game tooltip of Dreadmist Belt: "these are the dreadmist set bonuses. and deathmist is the
// other way around, so the 2 piece deathmist is the 6 piece dreadmist etc"): the game's bonuses win over Wowhead's. Dreadmist
// (3) is 12 spell power in the game (Wowhead: 18); Deathmist had Dreadmist's bonuses in reverse order: (n) = Dreadmist (8 − n)
// — the quest pieces (set 518; user: "only keep the quest versions and put the set bonus i gave you on those"), in place of
// Wowhead's (2) resistances, (4) fear, (6) 23 spell power, (8) 200 armor. The vendor pieces (1681) are left out (EXCLUDE).
// Round 244 replaced Deathmist's with the reissued row 1681's; round 245 moved them to set 1681's own pieces (below).
// Round 303 (user; an official armory sheet with 3 Dreadmist pieces: the items' text says 18, and the sheet's spell power, 310,
// is the items and enchants, 292, + 18): Dreadmist (3) is 18 spell power again, as on Wowhead; its other bonuses are the same.
// game: true → tools/gen-tooltips.js rewrites these sets' piece list and bonus lines in the item tooltips.
const SET_GAME = {
  183: [[2, 18679, '+8 All Resistances.'], [3, 9346, 'Increases damage and healing done by magical spells and effects by up to 18.'],   // round 303: 18 (below)
    [4, 27780, 'When struck in combat has a 2% chance of causing the attacker to flee in terror for 2 sec. Can only occur once every 60 sec.'],
    [5, 450585, 'Your spellcasts have a 5% chance to heal you for 270 to 330.'], [6, 18378, 'Restores 8 mana per 5 sec.']],
};
// Round 244 (the user's pick "Set procs: Necropile, Deathmist"; a public combat-log study, Forever): Deathmist wearers in the
// game fire set row 1681's bonuses: (2) +8 all resistances, (3) 8 MP5, (4) the heal proc, (5) the fear, (6) 23 spell power;
// round 244 put them on the Classic quest pieces (set 518). Rounds 211–243: Dreadmist's in reverse.
// Round 245 (user: "these are the ones that are available", the Wowhead Forever page of set 1681): the pieces are set 1681's
// own (226905–226912, above) and so are the bonuses — the same five as on that page. Our Wowhead tooltips of 226905–226912
// show the set as "(0/8)" with no bonus lines, so they are written here.
SET_GAME[1681] = [[2, 18679, '+8 All Resistances.'], [3, 18378, 'Restores 8 mana per 5 sec.'],
  [4, 450585, 'Your spellcasts have a 5% chance to heal you for 270 to 330.'],
  [5, 27780, 'When struck in combat has a 2% chance of causing the attacker to flee in terror for 2 sec. Can only occur once every 60 sec.'],
  [6, 14047, 'Increases damage and healing done by magical spells and effects by up to 23.']];
Object.keys(SET_GAME).forEach(sid => { if (itemSets[sid]) { itemSets[sid].bonuses = SET_GAME[sid].map(b => ({ n: b[0], spell: b[1], text: b[2] })); itemSets[sid].game = true; } });
Object.keys(itemSets).forEach(sid => itemSets[sid].bonuses.forEach(b => { const st = setStats(b.text); if (Object.keys(st).length) b.stats = st; }));
console.log('item sets: ' + Object.keys(itemSets).length + ', with bonuses ' + Object.keys(itemSets).filter(k => itemSets[k].bonuses.length).length);
if (unlinked.length) console.log('set links dropped (not in the set\'s piece list, round 241): ' + unlinked.join(', '));
console.log('one side only (round 382): ' + ['Alliance', 'Horde'].map(s => s + ' ' + Object.keys(items).filter(id => items[id].side === s).length).join(', ') +
  '; factions without a known side (left for both): ' + (Object.keys(unplaced).map(f => f + ' (' + unplaced[f].join(' ') + ')').join(', ') || 'none'));
const ucats = {}; Object.keys(items).forEach(id => { const c = items[id].uniqueCat; if (c) (ucats[c + ' (' + items[id].uniqueMax + ')'] = ucats[c + ' (' + items[id].uniqueMax + ')'] || []).push(id); });
if (Object.keys(ucats).length) console.log('unique-equipped categories: ' + Object.keys(ucats).map(c => c + ': ' + ucats[c].join(' ')).join('; '));

// Round 383: every item's stats against its tooltip as the page shows it (tools/tip-stats.js). A line here = Wowhead's list is
// wrong or leaves something out: add a STATS_FIX entry above (and an effect in data/trinkets.js for a part that counts only
// somewhere), or tools/tip-stats.js KNOWN if it is meant to differ.
const TIPSTATS = require('./tip-stats.js'), SHOWN = require('./gen-tooltips.js').shown, noTip = [], offTip = [];
Object.keys(items).forEach(id => {
  const h = SHOWN(id, TIPH[id]); if (!h) { noTip.push(id); return; }
  const d = TIPSTATS.tipDiff(id, items[id].stats, h); if (d.length) offTip.push(id + ' ' + items[id].name + ': ' + d.join(', '));
});
console.log('stats against the tooltips (round 383): ' + (Object.keys(items).length - noTip.length) + ' items compared, ' + offTip.length + ' differ' + (noTip.length ? '; without a tooltip: ' + noTip.join(' ') : ''));
offTip.forEach(s => console.log('  differs: ' + s));

const ids = Object.keys(items), eids = Object.keys(enchants);
const head = '// GENERATED by tools/gen-items.js from the Wowhead Forever data (collected ' + String(raw.collected || '').slice(0, 10) + ') — do not edit by hand.\n' +
  (ITEM_PATCH.PATCHES.length ? '// With the item changes Wowhead does not show yet: ' + ITEM_PATCH.PATCHES.map(p => 'tools/' + p.file).join(', ') + ' (tools/item-patches.js).\n' : '') +
  '// The gear builder\'s lists: the items a Warlock can wear with at least one stat the sim uses, and every enchant.\n' +
  '// Formats: see data/items.js. icon = position in WL.ITEM_ICONS.names (art/items/icons.jpg, 36 px squares, 24 per row).\n' +
  'window.WL = window.WL || {};\n';
const body = 'WL.ITEM_DB = ' + JSON.stringify({ collected: String(raw.collected || '').slice(0, 10), count: ids.length, enchants: eids.length }) + ';\n' +
  'WL.ITEM_ICONS = ' + JSON.stringify({ file: 'art/items/icons.jpg', size: 36, cols: 24, names: icons }) + ';\n' +
  'WL.ITEMS = {\n' + ids.map(id => '  ' + id + ': ' + JSON.stringify(items[id])).join(',\n') + '\n};\n' +
  'WL.ENCHANTS = {\n' + eids.map(id => '  ' + id + ': ' + JSON.stringify(enchants[id])).join(',\n') + '\n};\n' +
  'WL.ITEM_SETS = {\n' + Object.keys(itemSets).map(id => '  ' + id + ': ' + JSON.stringify(itemSets[id])).join(',\n') + '\n};\n';   // round 210
fs.writeFileSync(OUT, head + body);
console.log('data/item-db.js: ' + ids.length + ' items, ' + eids.length + ' enchants, ' + icons.length + ' icons, ' + (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB');
console.log('items left out: ' + JSON.stringify(dropped) + '; enchants left out: ' + JSON.stringify(enchDropped));
const bySlot = {}; ids.forEach(id => { bySlot[items[id].slot] = (bySlot[items[id].slot] || 0) + 1; }); console.log('items per slot: ' + JSON.stringify(bySlot));
const eSlot = {}; eids.forEach(id => enchants[id].slots.forEach(s => { eSlot[s] = (eSlot[s] || 0) + 1; })); console.log('enchants per slot: ' + JSON.stringify(eSlot));
const show = (label, d, now, before) => {
  console.log(label + ' since the last list: ' + d.added.length + ' new, ' + d.changed.length + ' changed, ' + d.gone.length + ' gone');
  if (d.added.length && d.added.length <= 40) console.log('  new: ' + d.added.map(id => now[id].name).join(', '));
  if (d.changed.length && d.changed.length <= 40) console.log('  changed: ' + d.changed.map(id => now[id].name).join(', '));
  if (d.gone.length && d.gone.length <= 40) console.log('  gone: ' + d.gone.map(id => before[id].name).join(', '));
};
show('items', di, items, old); show('enchants', de, enchants, oldE);
fs.writeFileSync(path.join(ROOT, 'research/raw/item-icons.txt'), icons.join('\n') + '\n');   // for tools/gen-item-icons.ps1
