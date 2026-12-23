// WoW: Forever Warlock spells (level-60 ranks). Every number and its source is listed in SPELLVALUES.md.
// Round 42 (user): damage = the Wowhead Forever "Effect … Value" minus 1 (the in-game Shadow Bolt R9 hits for 237–265 =
// 251 average = Value 252 − 1; the tooltip text on the same page, 246–274, is wrong). The defaults are the highest
// TRAINER ranks; the AQ20 book ranks of Shadow Bolt / Immolate / Corruption are in WL.BOOK_RANKS and used only with
// options.bookRanks (Fight & pets → Options). Direct damage is simulated at its average (no min–max roll).
// Fields:
//   school   'shadow' | 'fire'
//   tree     spell family used by talents ("Destruction spells" = Ruin/Agonizing Flames/Cataclysm; "Affliction" = Soul Siphon counting)
//   kind     'direct' | 'dot' | 'channel' | 'hybrid' (direct part + dot) | 'utility'
//   base/coef            direct damage: base + coef * SP
//   tickBase/tickCoef    per-tick periodic damage: tickBase + tickCoef * SP
//   tickEvery/duration   seconds (ticks = duration / tickEvery)
//   cast     base cast time in seconds (0 = instant). Channels: cast = 0, duration = channel length
//   cost     mana; cd = cooldown seconds; shards = soul shard cost
//   range    yards to the target (0 = cast on yourself); Destructive Reach / Grim Reach raise it (spell table `range`). Round
//            331: with fight.distance set, a spell that does not reach that far is not cast (spell table `reach`, A146)
//   talent   talent key required to have the spell
//   rank     spell rank (shown in the tooltip)
//   aoe      area spell: every tick hits every target of the fight (fight.targets), each with its own hit / resist /
//            crit roll; radius = yards around the caster (range 0) or around the aimed spot. effectSpell = the triggered
//            spell that deals the damage (where the value and SP mod come from) (round 100, A79)
//   noAgonizingFlames  the talent's spell data does not list this spell (A79)
//   noImprovedDrains   a drain that Improved Drains does not raise (Wrack, Forever patch notes of 2026-11-03)
//   patch              changed by a Forever patch after the archived Wowhead data (the raw cross-check skips its numbers)
//   projectile  travels to the target: lands fight.travelMs after the cast (round 39, A65)
//   healthCost  health the spell costs you (Life Tap) · selfDamage  every tick also hits you for its base damage (Hellfire)
//   leech       share of the damage dealt that you get back as health · threatMult  threat per damage (default 1)   (round 119)
//   lvl         round 233 (user: "yes add the per-level bonus to the sim"): the per-level bonus of the Forever client data
//               (the game client's data tables, build 1.60.1.70959: SpellEffect.EffectRealPointsPerLevel + SpellLevels): { base, per, from, to } =
//               client base value, bonus per level, BaseLevel, MaxLevel. The number above is the value at level 60:
//               base + per × (min(60, to) − from) (WL.levelValue). Proof: Life Tap R1 = 20 + 1 × (16 − 6) = 30 at level 16,
//               the user's in-game test; Wrack = 25.2 + 1.75 × 20 = 60.2 (tooltip 60).
window.WL = window.WL || {};
WL.PLAYER_LEVEL = 60;
WL.levelValue = function (l) { return +(l.base + l.per * Math.max(0, Math.min(WL.PLAYER_LEVEL, l.to || WL.PLAYER_LEVEL) - l.from)).toFixed(4); };

WL.SPELLS = {
  shadowBolt:   { id: 11661,   name: 'Shadow Bolt',    school: 'shadow', tree: 'destruction', kind: 'direct', rank: 9,
                  base: 251, coef: 0.857, cast: 3.0, cost: 370, range: 30, projectile: true },
  immolate:     { id: 11668,   name: 'Immolate',       school: 'fire',   tree: 'destruction', kind: 'hybrid', rank: 7,
                  base: 146, coef: 0.20, tickBase: 52, tickCoef: 0.13, tickEvery: 3, duration: 15, cast: 2.0, cost: 370, range: 30 },
  incinerate:   { id: 1293813, name: 'Incinerate',     school: 'fire',   tree: 'destruction', kind: 'direct',
                  base: 217, coef: 0.714, cast: 2.5, cost: 325, range: 30, immolateBonusPct: 25, talent: 'incinerate', projectile: true },
  searingPain:  { id: 17923,   name: 'Searing Pain',   school: 'fire',   tree: 'destruction', kind: 'direct',
                  base: 116.4, coef: 0.429, cast: 1.5, cost: 168, range: 30, threatMult: 2, lvl: { base: 114, per: 1.2, from: 58, to: 64 } },   // "Causes a high amount of threat" = twice its damage (Classic) [A84]
  conflagrate:  { id: 18932,   name: 'Conflagrate',    school: 'fire',   tree: 'destruction', kind: 'direct',
                  base: 282, coef: 0.429, cast: 0, cost: 255, range: 30, cd: 10, talent: 'conflagrate' },
  shadowburn:   { id: 18871,   name: 'Shadowburn',     school: 'shadow', tree: 'destruction', kind: 'direct',
                  base: 273.2, coef: 0.429, cast: 0, cost: 365, range: 30, cd: 15, shards: 1, talent: 'shadowburn', lvl: { base: 266, per: 1.8, from: 56, to: 62 } },
  soulFire:     { id: 17924,   name: 'Soul Fire',      school: 'fire',   tree: 'destruction', kind: 'direct',
                  base: 438.6, coef: 1.0, cast: 6.0, cost: 335, range: 30, cd: 60, shards: 1, projectile: true, lvl: { base: 431, per: 1.9, from: 56, to: 62 } },
  // AoE channels (round 100, user; A79). Damage = the triggered spell's Effect Value − 1 per tick and target. Hellfire
  // also hits you with every tick (selfDamage, round 119: your health is simulated). Talents from the spell data: Cataclysm, Ruin, Intensity, Destructive Reach
  // (both); Agonizing Flames lists Rain of Fire but not Hellfire.
  hellfire:     { id: 11684,   name: 'Hellfire',       school: 'fire',   tree: 'destruction', kind: 'channel', aoe: true, rank: 3,
                  tickBase: 210.2, tickCoef: 0.022, tickEvery: 1, duration: 15, cast: 0, cost: 1300, range: 0, radius: 10,
                  effectSpell: 11682, noAgonizingFlames: true, selfDamage: true, castOnSelf: true, lvl: { base: 206, per: 0.7, from: 54, to: 64 } },   // selfDamage: every tick also hits you for its base damage (round 119), reduced by Molten Skin and Soul Link (round 132); castOnSelf (round 244): the cast targets you and rolls no procs [A131]
  rainOfFire:   { id: 11678,   name: 'Rain of Fire',   school: 'fire',   tree: 'destruction', kind: 'channel', aoe: true, rank: 4,
                  tickBase: 221.2, tickCoef: 0.083, tickEvery: 2, duration: 8, cast: 0, cost: 1185, range: 30, radius: 8,
                  effectSpell: 1282385, castNoTog: true, lvl: { base: 220, per: 0.6, from: 58, to: 63 } },   // castNoTog (round 244): its cast never procs Touch of the Grave [A131]
  corruption:   { id: 11672,   name: 'Corruption',     school: 'shadow', tree: 'affliction',  kind: 'dot', rank: 6,
                  tickBase: 57, tickCoef: 0.20, tickEvery: 3, duration: 18, cast: 2.0, cost: 290, range: 30 },
  baneOfAgony:  { id: 11713,   name: 'Bane of Agony',  school: 'shadow', tree: 'affliction',  kind: 'dot', bane: true,
                  tickBase: 46, tickCoef: 0.133, tickEvery: 2, duration: 24, cast: 0, cost: 215, range: 30,
                  ramp: [0.5, 0.5, 0.5, 0.5, 1, 1, 1, 1, 1.5, 1.5, 1.5, 1.5] },   // of tickBase only, not of the spell power part (round 391) [A15]
  baneOfDoom:   { id: 603,     name: 'Bane of Doom',   school: 'shadow', tree: 'affliction',  kind: 'dot', bane: true,
                  tickBase: 1742, tickCoef: 4.0, tickEvery: 60, duration: 60, cast: 0, cost: 300, range: 30, cd: 60 },
  // Bane of Havoc (talent 105876, spell 1225228): instant, on the 1.5 s GCD (engine/sim.js, since round 199), 5% of base mana, 5 min. 15% of the Warlock's
  // damage to other targets is also dealt to the Havoc target (Wowhead value 16 = tooltip 15, A39). Used only in
  // 2-target encounters (W11, A60).
  baneOfHavoc:  { id: 1225228, name: 'Bane of Havoc',  school: 'shadow', tree: 'affliction',  kind: 'utility',
                  cast: 0, cost: 69, range: 30, duration: 300, havocPct: 15, talent: 'baneOfHavoc' },
  siphonLife:   { id: 18881,   name: 'Siphon Life',    school: 'shadow', tree: 'affliction',  kind: 'dot',
                  tickBase: 41, tickCoef: 0.05, tickEvery: 3, duration: 30, cast: 0, cost: 365, range: 30, talent: 'siphonLife', leech: 1 },   // leech: share of the damage you get back as health (round 119)
  drainLife:    { id: 11700,   name: 'Drain Life',     school: 'shadow', tree: 'affliction',  kind: 'channel', drain: true,
                  tickBase: 51, tickCoef: 0.10, tickEvery: 1, duration: 5, cast: 0, cost: 300, range: 20, leech: 1 },
  drainSoul:    { id: 11675,   name: 'Drain Soul',     school: 'shadow', tree: 'affliction',  kind: 'channel', drain: true,
                  tickBase: 84, tickCoef: 0.10, tickEvery: 3, duration: 15, cast: 0, cost: 290, range: 30 },
  wrack:        { id: 1316697, name: 'Wrack',          school: 'shadow', tree: 'affliction',  kind: 'channel', drain: true,
                  tickBase: 60.2, tickCoef: 0.2002, tickEvery: 1, duration: 6, cast: 0, cost: 200, range: 30, talent: 'wrack', noImprovedDrains: true, patch: '2026-11-03', lvl: { base: 25.2, per: 1.75, from: 40, to: 60 },   // 2026-11-03 patch: 36 + 0.143 → 86 + 0.286 per s; Improved Drains no longer counts [A108]. Patch of 2026-11-10: 70% of that
                  dotSpeedPct: 100, dotSpeedSpells: ['corruption', 'baneOfAgony', 'siphonLife'] },   // official tooltip (Wowhead Forever 2026-11-11): 60 per 1 s tick, SP mod 0.2002 (round 199; 60.2 = 70% of 86 until then). Patch of 2026-11-10: while it channels these tick 100% faster, same duration (was: +10% damage to them and Bane of Doom) [A18]
  deathCoil:    { id: 17926,   name: 'Death Coil',     school: 'shadow', tree: 'affliction',  kind: 'direct',
                  base: 460, coef: 0.214, cast: 0, cost: 600, range: 30, cd: 120, projectile: true, leech: 1, lvl: { base: 454, per: 3, from: 58, to: 64 } },
  curseOfElements: { id: 1311680, name: 'Curse of the Elements', school: 'shadow', tree: 'affliction', kind: 'utility',
                  cast: 0, cost: 200, range: 30, duration: 300, dmgTakenPct: 10, curse: true },   // [A34]; curse (round 330): one curse of yours per target
  // Round 330 (user: "i want all talents to be implemented") [A144]: Curse of Exhaustion (talent, spell 18223; Wowhead Forever
  // 2026-12-09: instant, 30 yd, normal GCD, 12 s, Decrease Run Speed −30%, mana "8% of base mana" = 110 at level 60, the
  // same base as Bane of Havoc's 5% = 69). A curse: it replaces your Curse of the Elements on its target and the other way
  // round (one curse per Warlock per target; Banes are not curses). The slow does nothing in the sim (the boss does not move).
  curseOfExhaustion: { id: 18223, name: 'Curse of Exhaustion', school: 'shadow', tree: 'affliction', kind: 'utility',
                  cast: 0, cost: 110, range: 30, duration: 12, slowPct: 30, curse: true, talent: 'curseOfExhaustion' },
  lifeTap:      { id: 11689,   name: 'Life Tap',       school: 'shadow', tree: 'affliction',  kind: 'utility',
                  cast: 0, cost: 0, range: 0, manaBase: 424, healthCost: 424, lvl: { base: 420, per: 1, from: 56, to: 66 } },   // round 233: 424 at level 60 (client data); [A12] mana = (424 + Spirit) × (1 + ImpLT); round 368 (game data 1.60.1.71542, Xn: fix): health = 424 + Spirit (healthCost + Spirit, engine/sim.js; Improved Life Tap raises only the mana)
  // Round 330e (user: "i want all talents to be implemented") [A142]: Health Funnel Rank 7 (Wowhead Forever spell 11695 and its
  // tooltip, 2026-12-09: "Requires level 60"; channelled 10 sec; "Gives 191 health to the caster's pet every second for 10 sec as
  // long as the caster channels"; cost "79 Health, plus 61 per sec"; GCD 1.5 s; 20 yd; "Generates reduced threat"). heal: a heal,
  // never damage — engine/sim.js casts it in its own block (startFunnel), not through startCast. healthCost = paid when the channel
  // starts, healthPerTick = paid at every tick; threatPct = the share of normal healing threat it makes (ASSUMED 50%).
  // 2026-12-13 (user: "yes do those changes"): the December hotfixes (2026) made "Healthstones, Mend Pet, Health Funnel, food,
  // absorbs and item heals +25%". round 368 (game data 1.60.1.71542, Xn: fix): the game data (build 1.60.1.71542) holds
  // healTick 191.25 = 153 × 1.25, i.e. the +25% hotfix is already in it (the 191 tooltip of 2026-12-09 was after the hotfix, so
  // 191 × 1.25 = 238.75 counted the +25% twice). Improved Health Funnel's +20/40% still goes on top. Health cost per tick 61.2
  // (the game data's exact value; the tooltip rounds it to 61).
  healthFunnel: { id: 11695,   name: 'Health Funnel',  school: 'shadow', tree: 'demonology',  kind: 'channel', heal: true, rank: 7,
                  cast: 0, cost: 0, range: 20, tickEvery: 1, duration: 10, healTick: 191.25, healthCost: 79, healthPerTick: 61.2, threatPct: 50 },   // round 368 (game data 1.60.1.71542, Xn: fix): healTick 238.75 → 191.25, healthPerTick 61 → 61.2
};

// Round 383 (Xn: Rank 2 Shadow Bolt gets its full spell power): a Shadow Bolt that always casts the highest rank, next to the
// Shadow Bolt at the build's own rank (build.ranks.shadowBolt): a low-rank filler with the big bolt while there is mana for
// it (action shadowBoltMax, or a rule). The same spell in every other way (WL.isShadowBolt). It has no rank to pick.
WL.SPELLS.shadowBoltMax = Object.assign({}, WL.SPELLS.shadowBolt, { name: 'Shadow Bolt (highest rank)' });

// AQ20 book ranks (round 42, user): taught only by Grimoire items that drop in Ruins of Ahn'Qiraj (Wowhead Forever:
// "Used by Item"; Grimoire of Shadow Bolt X = item 21281). Off by default; options.bookRanks swaps these fields in.
WL.BOOK_RANKS = {
  shadowBolt: { id: 25307, rank: 10, base: 268, cost: 380, book: 21281 },
  immolate:   { id: 25309, rank: 8,  base: 158, tickBase: 55, cost: 380 },
  corruption: { id: 25311, rank: 7,  tickBase: 73, cost: 340 },
};

// Round 317 (user: "can we have a setting to pick the ranks for spells used in the APL", per build per spell, and Nightfall
// too): every rank of a spell, lowest first. A rank lists only the fields that differ per rank (id, rank, base, coef,
// tickBase, tickCoef, tickEvery, duration, cast, cost, cd, manaBase / healthCost, effectSpell, lvl); everything else comes
// from WL.SPELLS. Values at level 60 (base / tickBase / manaBase with the per-level bonus lvl, WL.levelValue).
// level = the level it is learned at (shown only); book = an AQ20 book rank (the Grimoire item, or true); effectSpell = the
// triggered damage spell of a Hellfire / Rain of Fire rank. Direct spells' durations (Shadowburn's 8 s, Death Coil's 3 s)
// are side effects and left out.
// A build picks them in build.ranks = { <spell key>: <rank number>, nightfall: <Shadow Bolt rank cast under Shadow Trance> };
// a spell it does not name casts "Highest": the highest trainer rank, or the AQ20 book rank with options.bookRanks.
// Source: Forever client data, build 1.60.1.71139 (the client's db2 tables, read 2026-12-03; private/research/spell-ranks.json
// and spell-ranks-1.60.1.71139.md), generated from that file. The top ranks equal WL.SPELLS / WL.BOOK_RANKS (tests/test-round317.js).
// Left out: spells with one rank (Wrack, Bane of Doom, Bane of Havoc) and Curse of the Elements (4 ranks, but its resistance
// cut is the setting combat.coeResistReduction, not read per rank). Any number of ranks per spell works; a spell with one
// rank (or none listed) has nothing to pick.
WL.SPELL_RANKS = {
  shadowBolt: [
    { rank: 1, id: 686, level: 1, base: 13.8, coef: 0.486, cast: 1.7, cost: 25, lvl: { base: 13, per: 0.2, from: 1, to: 5 } },
    { rank: 2, id: 695, level: 6, base: 24.5, coef: 0.629, cast: 2.2, cost: 40, lvl: { base: 23, per: 0.3, from: 6, to: 11 } },
    { rank: 3, id: 705, level: 12, base: 43, coef: 0.8, cast: 2.8, cost: 70, lvl: { base: 40, per: 0.6, from: 12, to: 17 } },
    { rank: 4, id: 1088, level: 20, base: 62, coef: 0.857, cast: 3, cost: 110, lvl: { base: 58, per: 0.8, from: 20, to: 25 } },
    { rank: 5, id: 1106, level: 28, base: 84, coef: 0.857, cast: 3, cost: 160, lvl: { base: 78, per: 1.2, from: 28, to: 33 } },
    { rank: 6, id: 7641, level: 36, base: 107, coef: 0.857, cast: 3, cost: 210, lvl: { base: 101, per: 1.2, from: 36, to: 41 } },
    { rank: 7, id: 11659, level: 44, base: 148, coef: 0.857, cast: 3, cost: 265, lvl: { base: 141, per: 1.4, from: 44, to: 49 } },
    { rank: 8, id: 11660, level: 52, base: 199, coef: 0.857, cast: 3, cost: 315, lvl: { base: 191, per: 1.6, from: 52, to: 57 } },
    { rank: 9, id: 11661, level: 60, base: 251, coef: 0.857, cast: 3, cost: 370, lvl: { base: 251, per: 1.8, from: 60, to: 65 } },
    { rank: 10, id: 25307, level: 60, base: 268, coef: 0.857, cast: 3, cost: 380, lvl: { base: 268, per: 1.9, from: 60, to: 65 }, book: 21281 },
  ],
  immolate: [
    { rank: 1, id: 348, level: 1, base: 10.8, coef: 0.2, tickBase: 3, tickCoef: 0.13, tickEvery: 3, duration: 15, cast: 2, cost: 25, lvl: { base: 8, per: 0.7, from: 1, to: 5 } },
    { rank: 2, id: 707, level: 10, base: 21, coef: 0.2, tickBase: 6, tickCoef: 0.13, tickEvery: 3, duration: 15, cast: 2, cost: 45, lvl: { base: 17, per: 0.8, from: 10, to: 15 } },
    { rank: 3, id: 1094, level: 20, base: 38, coef: 0.2, tickBase: 12, tickCoef: 0.13, tickEvery: 3, duration: 15, cast: 2, cost: 90, lvl: { base: 32, per: 1.2, from: 20, to: 25 } },
    { rank: 4, id: 2941, level: 30, base: 63.5, coef: 0.2, tickBase: 19, tickCoef: 0.13, tickEvery: 3, duration: 15, cast: 2, cost: 155, lvl: { base: 56, per: 1.5, from: 30, to: 35 } },
    { rank: 5, id: 11665, level: 40, base: 80, coef: 0.2, tickBase: 25, tickCoef: 0.13, tickEvery: 3, duration: 15, cast: 2, cost: 220, lvl: { base: 72, per: 1.6, from: 40, to: 45 } },
    { rank: 6, id: 11667, level: 50, base: 115.5, coef: 0.2, tickBase: 38, tickCoef: 0.13, tickEvery: 3, duration: 15, cast: 2, cost: 295, lvl: { base: 106, per: 1.9, from: 50, to: 55 } },
    { rank: 7, id: 11668, level: 60, base: 146, coef: 0.2, tickBase: 52, tickCoef: 0.13, tickEvery: 3, duration: 15, cast: 2, cost: 370, lvl: { base: 146, per: 2.3, from: 60, to: 65 } },
    { rank: 8, id: 25309, level: 60, base: 158, coef: 0.2, tickBase: 55, tickCoef: 0.13, tickEvery: 3, duration: 15, cast: 2, cost: 380, lvl: { base: 158, per: 2.3, from: 60, to: 65 }, book: true },
  ],
  corruption: [
    { rank: 1, id: 172, level: 4, tickBase: 10, tickCoef: 0.2, tickEvery: 3, duration: 12, cast: 2, cost: 35 },
    { rank: 2, id: 6222, level: 14, tickBase: 13, tickCoef: 0.2, tickEvery: 3, duration: 15, cast: 2, cost: 55 },
    { rank: 3, id: 6223, level: 24, tickBase: 22, tickCoef: 0.2, tickEvery: 3, duration: 18, cast: 2, cost: 100 },
    { rank: 4, id: 7648, level: 34, tickBase: 28, tickCoef: 0.2, tickEvery: 3, duration: 18, cast: 2, cost: 160 },
    { rank: 5, id: 11671, level: 44, tickBase: 40, tickCoef: 0.2, tickEvery: 3, duration: 18, cast: 2, cost: 225 },
    { rank: 6, id: 11672, level: 54, tickBase: 57, tickCoef: 0.2, tickEvery: 3, duration: 18, cast: 2, cost: 290 },
    { rank: 7, id: 25311, level: 60, tickBase: 73, tickCoef: 0.2, tickEvery: 3, duration: 18, cast: 2, cost: 340, book: true },
  ],
  baneOfAgony: [
    { rank: 1, id: 980, level: 8, tickBase: 6, tickCoef: 0.133, tickEvery: 2, duration: 24, cast: 0, cost: 25 },
    { rank: 2, id: 1014, level: 18, tickBase: 10, tickCoef: 0.133, tickEvery: 2, duration: 24, cast: 0, cost: 50 },
    { rank: 3, id: 6217, level: 28, tickBase: 14, tickCoef: 0.133, tickEvery: 2, duration: 24, cast: 0, cost: 90 },
    { rank: 4, id: 11711, level: 38, tickBase: 21, tickCoef: 0.133, tickEvery: 2, duration: 24, cast: 0, cost: 130 },
    { rank: 5, id: 11712, level: 48, tickBase: 33, tickCoef: 0.133, tickEvery: 2, duration: 24, cast: 0, cost: 170 },
    { rank: 6, id: 11713, level: 58, tickBase: 46, tickCoef: 0.133, tickEvery: 2, duration: 24, cast: 0, cost: 215 },
  ],
  searingPain: [
    { rank: 1, id: 5676, level: 18, base: 26.6, coef: 0.429, cast: 1.5, cost: 45, lvl: { base: 23, per: 0.6, from: 18, to: 24 } },
    { rank: 2, id: 17919, level: 26, base: 37.2, coef: 0.429, cast: 1.5, cost: 68, lvl: { base: 33, per: 0.7, from: 26, to: 32 } },
    { rank: 3, id: 17920, level: 34, base: 48.8, coef: 0.429, cast: 1.5, cost: 91, lvl: { base: 44, per: 0.8, from: 34, to: 40 } },
    { rank: 4, id: 17921, level: 42, base: 67.4, coef: 0.429, cast: 1.5, cost: 118, lvl: { base: 62, per: 0.9, from: 42, to: 48 } },
    { rank: 5, id: 17922, level: 50, base: 91, coef: 0.429, cast: 1.5, cost: 141, lvl: { base: 85, per: 1, from: 50, to: 56 } },
    { rank: 6, id: 17923, level: 58, base: 116.4, coef: 0.429, cast: 1.5, cost: 168, lvl: { base: 114, per: 1.2, from: 58, to: 64 } },
  ],
  shadowburn: [
    { rank: 1, id: 17877, level: 20, base: 69.6, coef: 0.429, cast: 0, cost: 105, cd: 15, lvl: { base: 66, per: 0.9, from: 20, to: 24 } },
    { rank: 2, id: 18867, level: 24, base: 86, coef: 0.429, cast: 0, cost: 130, cd: 15, lvl: { base: 80, per: 1, from: 24, to: 30 } },
    { rank: 3, id: 18868, level: 32, base: 125.8, coef: 0.429, cast: 0, cost: 190, cd: 15, lvl: { base: 118, per: 1.3, from: 32, to: 38 } },
    { rank: 4, id: 18869, level: 40, base: 155.8, coef: 0.429, cast: 0, cost: 245, cd: 15, lvl: { base: 148, per: 1.3, from: 40, to: 46 } },
    { rank: 5, id: 18870, level: 48, base: 212.6, coef: 0.429, cast: 0, cost: 305, cd: 15, lvl: { base: 203, per: 1.6, from: 48, to: 54 } },
    { rank: 6, id: 18871, level: 56, base: 273.2, coef: 0.429, cast: 0, cost: 365, cd: 15, lvl: { base: 266, per: 1.8, from: 56, to: 62 } },
  ],
  soulFire: [
    { rank: 1, id: 6353, level: 48, base: 387.2, coef: 1, cast: 6, cost: 305, cd: 60, lvl: { base: 377, per: 1.7, from: 48, to: 54 } },
    { rank: 2, id: 17924, level: 56, base: 438.6, coef: 1, cast: 6, cost: 335, cd: 60, lvl: { base: 431, per: 1.9, from: 56, to: 62 } },
  ],
  conflagrate: [
    { rank: 1, id: 1293817, level: 25, base: 99.5, coef: 0.429, cast: 0, cost: 100, cd: 10, lvl: { base: 95, per: 0.9, from: 25, to: 30 } },
    { rank: 2, id: 1293818, level: 32, base: 127.4, coef: 0.429, cast: 0, cost: 130, cd: 10, lvl: { base: 122, per: 0.9, from: 32, to: 38 } },
    { rank: 3, id: 17962, level: 40, base: 152, coef: 0.429, cast: 0, cost: 165, cd: 10, lvl: { base: 146, per: 1, from: 40, to: 46 } },
    { rank: 4, id: 18930, level: 48, base: 200.6, coef: 0.429, cast: 0, cost: 200, cd: 10, lvl: { base: 194, per: 1.1, from: 48, to: 54 } },
    { rank: 5, id: 18931, level: 54, base: 246.2, coef: 0.429, cast: 0, cost: 230, cd: 10, lvl: { base: 239, per: 1.2, from: 54, to: 60 } },
    { rank: 6, id: 18932, level: 60, base: 282, coef: 0.429, cast: 0, cost: 255, cd: 10, lvl: { base: 282, per: 1.3, from: 60, to: 66 } },
  ],
  deathCoil: [
    { rank: 1, id: 6789, level: 42, base: 285.2, coef: 0.214, cast: 0, cost: 435, cd: 120, lvl: { base: 272, per: 2.2, from: 42, to: 48 } },
    { rank: 2, id: 17925, level: 50, base: 374.6, coef: 0.214, cast: 0, cost: 525, cd: 120, lvl: { base: 359, per: 2.6, from: 50, to: 56 } },
    { rank: 3, id: 17926, level: 58, base: 460, coef: 0.214, cast: 0, cost: 600, cd: 120, lvl: { base: 454, per: 3, from: 58, to: 64 } },
  ],
  drainLife: [   // patch 2026-12-12 (Xn: official): base points of ranks 1–4 +20%, rank 5 +9%, rank 6 unchanged (was 10 / 14 / 22 / 28 / 39); the game data (build 1.60.1.71542) stores whole numbers: 12 / 17 / 26 / 34 / 43 / 51
    { rank: 1, id: 689, level: 14, tickBase: 12, tickCoef: 0.1, tickEvery: 1, duration: 5, cast: 0, cost: 55 },
    { rank: 2, id: 699, level: 22, tickBase: 17, tickCoef: 0.1, tickEvery: 1, duration: 5, cast: 0, cost: 85 },   // round 368 (game data 1.60.1.71542, Xn: fix): 16.8 → 17
    { rank: 3, id: 709, level: 30, tickBase: 26, tickCoef: 0.1, tickEvery: 1, duration: 5, cast: 0, cost: 135 },   // round 368 (game data 1.60.1.71542, Xn: fix): 26.4 → 26
    { rank: 4, id: 7651, level: 38, tickBase: 34, tickCoef: 0.1, tickEvery: 1, duration: 5, cast: 0, cost: 185 },   // round 368 (game data 1.60.1.71542, Xn: fix): 33.6 → 34
    { rank: 5, id: 11699, level: 46, tickBase: 43, tickCoef: 0.1, tickEvery: 1, duration: 5, cast: 0, cost: 240 },   // round 368 (game data 1.60.1.71542, Xn: fix): 42.51 → 43
    { rank: 6, id: 11700, level: 54, tickBase: 51, tickCoef: 0.1, tickEvery: 1, duration: 5, cast: 0, cost: 300 },
  ],
  drainSoul: [
    { rank: 1, id: 1120, level: 10, tickBase: 17, tickCoef: 0.1, tickEvery: 3, duration: 15, cast: 0, cost: 55 },
    { rank: 2, id: 8288, level: 24, tickBase: 34, tickCoef: 0.1, tickEvery: 3, duration: 15, cast: 0, cost: 125 },
    { rank: 3, id: 8289, level: 38, tickBase: 54, tickCoef: 0.1, tickEvery: 3, duration: 15, cast: 0, cost: 210 },
    { rank: 4, id: 11675, level: 52, tickBase: 84, tickCoef: 0.1, tickEvery: 3, duration: 15, cast: 0, cost: 290 },
  ],
  siphonLife: [
    { rank: 1, id: 18265, level: 30, tickBase: 11, tickCoef: 0.05, tickEvery: 3, duration: 30, cast: 0, cost: 150 },
    { rank: 2, id: 18879, level: 38, tickBase: 19, tickCoef: 0.05, tickEvery: 3, duration: 30, cast: 0, cost: 205 },
    { rank: 3, id: 18880, level: 48, tickBase: 29, tickCoef: 0.05, tickEvery: 3, duration: 30, cast: 0, cost: 285 },
    { rank: 4, id: 18881, level: 58, tickBase: 41, tickCoef: 0.05, tickEvery: 3, duration: 30, cast: 0, cost: 365 },
  ],
  hellfire: [
    { rank: 1, id: 1949, level: 30, tickBase: 86, tickCoef: 0.022, tickEvery: 1, duration: 15, cast: 0, cost: 645, effectSpell: 5857, lvl: { base: 82, per: 0.4, from: 30, to: 40 } },
    { rank: 2, id: 11683, level: 42, tickBase: 142, tickCoef: 0.022, tickEvery: 1, duration: 15, cast: 0, cost: 975, effectSpell: 11681, lvl: { base: 137, per: 0.5, from: 42, to: 52 } },
    { rank: 3, id: 11684, level: 54, tickBase: 210.2, tickCoef: 0.022, tickEvery: 1, duration: 15, cast: 0, cost: 1300, effectSpell: 11682, lvl: { base: 206, per: 0.7, from: 54, to: 64 } },
  ],
  rainOfFire: [
    { rank: 1, id: 5740, level: 20, tickBase: 41.5, tickCoef: 0.083, tickEvery: 2, duration: 8, cast: 0, cost: 295, effectSpell: 1282380, lvl: { base: 40, per: 0.3, from: 20, to: 25 } },
    { rank: 2, id: 6219, level: 34, tickBase: 93, tickCoef: 0.083, tickEvery: 2, duration: 8, cast: 0, cost: 605, effectSpell: 1282383, lvl: { base: 91, per: 0.4, from: 34, to: 39 } },
    { rank: 3, id: 11677, level: 46, tickBase: 151.5, tickCoef: 0.083, tickEvery: 2, duration: 8, cast: 0, cost: 885, effectSpell: 1282384, lvl: { base: 149, per: 0.5, from: 46, to: 51 } },
    { rank: 4, id: 11678, level: 58, tickBase: 221.2, tickCoef: 0.083, tickEvery: 2, duration: 8, cast: 0, cost: 1185, effectSpell: 1282385, lvl: { base: 220, per: 0.6, from: 58, to: 63 } },
  ],
  lifeTap: [   // round 368 (game data 1.60.1.71542, Xn: fix): every rank costs healthCost + Spirit health (engine/sim.js) and gives (manaBase + Spirit) × (1 + Improved Life Tap) mana
    { rank: 1, id: 1454, level: 6, cast: 0, cost: 0, manaBase: 30, healthCost: 30, lvl: { base: 20, per: 1, from: 6, to: 16 } },
    { rank: 2, id: 1455, level: 16, cast: 0, cost: 0, manaBase: 75, healthCost: 75, lvl: { base: 65, per: 1, from: 16, to: 26 } },
    { rank: 3, id: 1456, level: 26, cast: 0, cost: 0, manaBase: 140, healthCost: 140, lvl: { base: 130, per: 1, from: 26, to: 36 } },
    { rank: 4, id: 11687, level: 36, cast: 0, cost: 0, manaBase: 220, healthCost: 220, lvl: { base: 210, per: 1, from: 36, to: 46 } },
    { rank: 5, id: 11688, level: 46, cast: 0, cost: 0, manaBase: 310, healthCost: 310, lvl: { base: 300, per: 1, from: 46, to: 56 } },
    { rank: 6, id: 11689, level: 56, cast: 0, cost: 0, manaBase: 424, healthCost: 424, lvl: { base: 420, per: 1, from: 56, to: 66 } },
  ],
  incinerate: [
    { rank: 1, id: 412758, level: 40, base: 106.9, coef: 0.714, cast: 2.5, cost: 205, lvl: { base: 97, per: 1.1, from: 40, to: 49 } },
    { rank: 2, id: 1293812, level: 50, base: 156.7, coef: 0.714, cast: 2.5, cost: 265, lvl: { base: 145, per: 1.3, from: 50, to: 59 } },
    { rank: 3, id: 1293813, level: 60, base: 217, coef: 0.714, cast: 2.5, cost: 325, lvl: { base: 217, per: 1.4, from: 60, to: 69 } },
  ],
};
// The fields a rank may change.
WL.RANK_FIELDS = ['id', 'rank', 'base', 'coef', 'tickBase', 'tickCoef', 'tickEvery', 'duration', 'cast', 'cost', 'cd', 'manaBase', 'healthCost', 'effectSpell', 'lvl'];
// The ranks of a spell that can be picked (null: none, or only one).
WL.ranksOf = function (k) { var l = WL.SPELL_RANKS && WL.SPELL_RANKS[k]; return l && l.length > 1 ? l : null; };
// The rank entry of spell k with this rank number, or null.
WL.rankEntry = function (k, n) { var l = (WL.SPELL_RANKS && WL.SPELL_RANKS[k]) || []; for (var i = 0; i < l.length; i++) if (l[i].rank === n) return l[i]; return null; };
// The rank "Highest" stands for: the highest trainer rank (not a book), or with the book option the highest book rank.
WL.highestRank = function (k, cfg) {
  var l = (WL.SPELL_RANKS && WL.SPELL_RANKS[k]) || [], book = !!(cfg && cfg.options && cfg.options.bookRanks), best = null, bestBook = null;
  l.forEach(function (r) { if (r.book) { if (!bestBook || r.rank > bestBook.rank) bestBook = r; } else if (!best || r.rank > best.rank) best = r; });
  return (book && bestBook) || best || bestBook;
};
// WL.SPELLS[k] with rank r's fields (a new object). A field of the max rank that the rank does not give (the per-level
// value lvl) is dropped for another rank.
WL.spellAtRank = function (k, r) {
  var a = WL.SPELLS[k], o = {};
  Object.keys(a).forEach(function (f) { o[f] = a[f]; });
  if (r.id !== a.id) delete o.lvl;
  WL.RANK_FIELDS.forEach(function (f) { if (r[f] !== undefined) o[f] = r[f]; });
  if (r.book) o.book = r.book; else delete o.book;
  o.level = r.level;                                               // round 387: the rank's spell level (WL.spellLevelShare)
  return o;
};
// Round 387 (public evidence notes of live-realm combat logs) [A106]: a spell far under your level rolls some weapon enchants
// (Revelation, Insight) at a smaller share of their chance: clamp((spell level + 32 − your level) / 20, 0, 1) — all of it from
// spell level 48 up at level 60, none at 28 and below (0 procs in 13,123 rolls of spells of level 1 to 26). A rank's spell
// level is the level it is learned at. WL.SPELLS hold no level: every highest rank is of level 52 or more, so the whole chance.
WL.spellLevelShare = function (s) { return s && s.level != null ? Math.max(0, Math.min(1, (s.level + 32 - 60) / 20)) : 1; };
// The ranks of build b that change something under cfg: { key: rank entry } (a spell at its "Highest" rank is left out)
// and nf = the Nightfall rank entry when it is another rank than the Shadow Bolt the build casts otherwise. null = none.
WL.pickedRanks = function (cfg, b) {
  var R = b && b.ranks, out = null;
  if (!R || typeof R !== 'object') return null;
  Object.keys(R).forEach(function (k) {
    if (k === 'nightfall' || !WL.SPELLS[k] || !WL.ranksOf(k)) return;
    var r = WL.rankEntry(k, R[k]), hi = WL.highestRank(k, cfg);
    if (r && hi && r.id !== hi.id) (out = out || {})[k] = r;
  });
  var nf = R.nightfall != null ? WL.rankEntry('shadowBolt', R.nightfall) : null;
  if (WL.ranksOf('shadowBolt')) {
    var sbHi = WL.highestRank('shadowBolt', cfg), nfR = nf || sbHi, sbR = (out && out.shadowBolt) || sbHi;
    if (nfR && sbR && nfR.id !== sbR.id) (out = out || {}).nf = nfR;   // "Highest" Nightfall under a lower filler rank too (round 59's rule)
  }
  return out;
};
// The spell table a fight uses: WL.SPELLS, or WL.SPELLS with the book ranks merged in, and (round 317) the ranks build b
// picked (cached per set of ranks; never mutates WL.SPELLS). A spell cast at a rank other than "Highest" has rankPicked;
// with another Nightfall rank, shadowBolt.nf is the Shadow Bolt cast under Shadow Trance. Without b or b.ranks: as before.
WL.spellsFor = function (cfg, b) {
  var book = !!(cfg && cfg.options && cfg.options.bookRanks), base;
  if (!book) base = WL.SPELLS;
  else {
    if (!WL._bookSpells) {
      var s = {};
      Object.keys(WL.SPELLS).forEach(function (k) { s[k] = WL.SPELLS[k]; });
      Object.keys(WL.BOOK_RANKS).forEach(function (k) {
        var o = {}, a = WL.SPELLS[k], bk = WL.BOOK_RANKS[k];
        Object.keys(a).forEach(function (f) { o[f] = a[f]; });
        Object.keys(bk).forEach(function (f) { o[f] = bk[f]; });
        s[k] = o;
      });
      s.shadowBoltMax = Object.assign({}, s.shadowBolt, { name: WL.SPELLS.shadowBoltMax.name });   // round 383
      WL._bookSpells = s;
    }
    base = WL._bookSpells;
  }
  var P = b && b.ranks ? WL.pickedRanks(cfg, b) : null;
  if (!P) return base;
  var id = (book ? 'B' : 'T') + Object.keys(P).sort().map(function (k) { return k + ':' + P[k].id; }).join(',');
  var C = WL._rankSpells || (WL._rankSpells = {});
  if (C[id]) return C[id];
  var t = {};
  Object.keys(base).forEach(function (k) { t[k] = base[k]; });
  Object.keys(P).forEach(function (k) { if (k !== 'nf') { t[k] = WL.spellAtRank(k, P[k]); t[k].rankPicked = true; } });
  if (P.nf) {
    var sb = {}, nf = WL.spellAtRank('shadowBolt', P.nf), hi = WL.highestRank('shadowBolt', cfg);
    Object.keys(t.shadowBolt).forEach(function (f) { sb[f] = t.shadowBolt[f]; });
    if (!hi || nf.id !== hi.id) nf.rankPicked = true;
    sb.nf = nf; t.shadowBolt = sb;
  }
  return C[id] = t;
};
// "Rank N" of the spell a fight casts, when it is not the "Highest" one (log, timeline, tooltips): '' otherwise.
WL.rankTag = function (s) { return s && s.rankPicked && s.rank != null ? ' (Rank ' + s.rank + ')' : ''; };

// Any rank of Shadow Bolt (round 57): talents and effects that name Shadow Bolt apply to every rank.
WL.isShadowBolt = function (k) { return k === 'shadowBolt' || k === 'shadowBoltMax'; };   // shadowBoltMax: round 383. Else one key for every rank: since round 317 the rank is a build setting (build.ranks); Rank 2 is a normal rank again (user, 2026-12-03)

// Spells whose crit bonus is raised by Pandemic (talent text).
WL.PANDEMIC_SPELLS = ['corruption', 'baneOfAgony', 'baneOfDoom', 'drainSoul', 'drainLife', 'siphonLife', 'wrack'];
// Spells that proc Nightfall (talent text).
WL.NIGHTFALL_SPELLS = ['corruption', 'drainSoul', 'drainLife', 'wrack'];
// Affliction effects counted by Soul Siphon (other than the drain itself). [A19]
WL.SOUL_SIPHON_EFFECTS = ['corruption', 'baneOfAgony', 'siphonLife'];   // patch of 2026-11-10: no longer Bane of Doom or Curse of the Elements

// Weapon stones (Create Spellstone R3 / Create Firestone R4): a build's `oil` key (the name is from when they were
// taken to share the weapon-oil slot). Since round 86 they stack with a weapon oil from the consumables. [A33]
WL.OILS = {
  none:       { name: 'None' },
  spellstone: { name: 'Major Spellstone', id: 17728, hastePct: 2, schoolSp: { shadow: 21 } },
  firestone:  { name: 'Major Firestone',  id: 17953, critPct: 2,  schoolSp: { fire: 21 } },
};
