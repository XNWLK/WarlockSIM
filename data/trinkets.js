// Trinket effects (round 166, user: "implement trinkets … the functionality of all the trinkets that people can use in the
// gear planner … check they are equipped in the gear planner as well as add use conditions for it"). [A105]
// Round 209 (user: "do 1 to 20 and put them in the gear builder"): 20 more, plus the boss type and zone they depend on. [A113]
// Keyed by game item id; the values are the Forever tooltips (Wowhead Forever, research/raw/forever-items.json →
// items[].tt) and their spell data. Only effects that change a Warlock's damage or mana are here; a trinket's plain
// "Equip:" stats (spell power, hit, crit, MP5 …) are its item stats and count always.
// The fight engine uses the trinkets in the gear builder's two trinket slots (while the gear builder is on).
//   use: an effect you press — { kind, cd (s), duration (s), … } kinds:
//     'sp'      + sp spell power for duration (school: only that school's spells; pierce: also lowers the target's
//               resistances by that much, like Spell Penetration)
//     'spDecay' + sp spell power, minus `per` after each of your damaging casts
//     'spStack' + `per` spell power for each damaging cast since it was used (stacks up to `max`); ends after `casts` casts
//     'crit'    + pct spell crit (tree: only that talent tree's spells; endsOnCrit: ends after a direct crit; × vs / zones
//               since round 241; target: a debuff on your target — your own spells on it, not your demon, not extra targets)
//     'hit'     + pct spell hit (up to the hit cap)
//     'petDmg'  your demon deals pct % more
//     'spi'     + spi Spirit for duration (more mana from Life Tap)
//     'stats'   + stat to every attribute for duration (Intellect → crit, Spirit → Life Tap)
//     'mana'    + amount mana, used when that much is missing (int: also − that much Intellect for intDuration s)
//     'costRed' your spells cost `amount` less mana for duration
//     'dmg'     a hit of min…max (school) — no spell power, your spell hit and crit (×1.5), Curse of the Elements on
//               Shadow / Fire / Arcane / Frost; school 'physical' (round 241): the boss's armor after debuffs (as for
//               your demon's melee), no Curse of the Elements
//     'dmgOver' `shots` such hits, one every `every` s (a summoned helper; the first `every` s after the use, or `first` s
//               when given — round 258)
//     'dmgAfter' a hit of min…max after `casts` landed damaging casts
//     'melee'   (round 265) a summoned fighter that only melees for duration s: a swing every `every` s from `first` s
//               after the use, min…max (school 'physical': the boss's armor after debuffs, as for your demon's melee) on
//               its own one-roll attack table (missPct, dodgePct, glancePct at glanceDmgPct % damage, the rest hits; no
//               crit) — not your spell hit or crit, no spell power, no demon buffs, no Demonic Brand (Book of the Dead)
//     summon    (round 342) the creature the use calls up (Cannonball Runner, Zarla's Snack Pouch, Book of the Dead): such a
//               use only counts with cfg.itemSummons on (off by default; WL.itemSummonOff below)
//   proc: an effect that triggers by itself — { kind, chancePct, … }:
//     'spi' / 'sp'  + spi Spirit / + sp spell power for duration; chancePct per landed damaging cast (icd: not again for that long)
//     'dmg'     a hit of min…max (as 'dmg' above); per landed damaging cast, or onDamage: per damage event of yours (hits
//               and ticks) with an internal cooldown `icd`; selfPct: that share of the procs hits you instead
//     Round 318: ppm + minCast instead of chancePct = procs a minute on the landing's cast time (WL.procChancePct below);
//     onCurse: also on a landed curse (Curse of the Elements, Bane of Havoc's cast); perTarget: also on each extra target.
//     noRoll: { spell key: 1 } — landings of these spells never roll it (round 363: Prism of Duality, Bane of Doom).
//     oneBuff (round 332b): two worn copies roll on their own but share one buff — a proc of either renews it (Draconic
//     Infused Emblem, public log studies (Forever)); without it each copy keeps a buff of its own. Round 366: the Emblem is
//     Unique-Equipped now (its Wowhead Forever tooltip, 2026-12-18), so the gear builder warns and the searches never wear two;
//     the flag stays for a hand-made gear set that still does.
//   equip: always on while worn, when its condition holds — { sp, pierce (Spell Pierce, round 210), spellPen, mp5, petMp5 (pet: only that demon) }
//   stats: the trinket's own item stats, for the gear builder, where Wowhead's list counts a zone bonus always.
//   Conditions (round 209): vs { bossType: × } (fight.bossType, or the creature type it belongs to), zones { zone: × }
//   (fight.zone); on use / proc effects they multiply the amount, on equip effects the effect only counts there.
//   onlyVs (round 241, user: "implement everything"): a use / proc effect that counts only against one of its vs types
//   (Scented Runewood Brooch, Dismantle); anywhere else it does nothing (WL.fxOn false, WL.fxMult 0).
window.WL = window.WL || {};

// Boss types (round 209, user: "a boss type (dragonkin/human/etc) picker"): the creature types, then every kind of enemy
// that a trinket names. A kind counts as its creature type too (`is`). [A113]
WL.BOSS_TYPES = [
  { key: '', name: 'Not set' },
  { key: 'beast', name: 'Beast' }, { key: 'demon', name: 'Demon' }, { key: 'dragonkin', name: 'Dragonkin' },
  { key: 'elemental', name: 'Elemental' }, { key: 'giant', name: 'Giant' }, { key: 'humanoid', name: 'Humanoid' },
  { key: 'mechanical', name: 'Mechanical' }, { key: 'undead', name: 'Undead' },
  { key: 'dinosaur', name: 'Dinosaur', is: 'beast' }, { key: 'dwarf', name: 'Dwarf', is: 'humanoid' },
  { key: 'furbolg', name: 'Furbolg', is: 'humanoid' }, { key: 'gnome', name: 'Gnome', is: 'humanoid' },
  { key: 'murloc', name: 'Murloc', is: 'humanoid' }, { key: 'naga', name: 'Naga', is: 'humanoid' },
  { key: 'ogre', name: 'Ogre', is: 'humanoid' }, { key: 'orc', name: 'Orc', is: 'humanoid' },
  { key: 'plant', name: 'Plant' }, { key: 'qiraji', name: 'Qiraji' }, { key: 'satyr', name: 'Satyr', is: 'demon' },
  { key: 'silithid', name: 'Silithid' }, { key: 'swine', name: 'Swine' }, { key: 'troll', name: 'Troll', is: 'humanoid' },
  { key: 'worgen', name: 'Worgen', is: 'humanoid' },
  { key: 'elf', name: 'Elf', is: 'humanoid' },   // round 333: Prism of Duality ("Deals 3 times as much damage to Elves")
];
// Zones (round 209): every kind of area a trinket names ("This effect is doubled in … areas").
WL.ZONE_TYPES = [
  { key: '', name: 'Not set' },
  { key: 'forest', name: 'Forest / Grassland' }, { key: 'marsh', name: 'Marsh / Swamp' }, { key: 'mountain', name: 'Mountainous' },
  { key: 'snowy', name: 'Snowy' }, { key: 'volcanic', name: 'Volcanic' }, { key: 'desert', name: 'Desert' },
  { key: 'wasteland', name: 'Wasteland' }, { key: 'haunted', name: 'Haunted' }, { key: 'city', name: 'Stronghold / City' },
];
// Round 394 (user: "since we can have multiple biomes and multiple boss types, give me an option to select multiple of those"):
// fight.bossType and fight.zone hold any number of keys, comma-separated ('demon,undead'); one key or '' as before. [A113]
WL.kindList = function (v) { return (Array.isArray(v) ? v : String(v || '').split(',')).filter(function (k) { return !!k; }); };
// … the keys of a list (WL.BOSS_TYPES / WL.ZONE_TYPES) in that list's order, as it is stored; keys it does not have are left out
WL.kindValue = function (list, keys) { return list.filter(function (x) { return x.key && keys.indexOf(x.key) >= 0; }).map(function (x) { return x.key; }).join(','); };
WL.kindNames = function (list, v) { var l = WL.kindList(v); return list.filter(function (x) { return x.key && l.indexOf(x.key) >= 0; }).map(function (x) { return x.name; }); };
// Is the boss of this type (one of its own keys, or the creature type one belongs to)?
WL.bossIs = function (cfg, type) {
  return !!type && WL.kindList(cfg && cfg.fight && cfg.fight.bossType).some(function (k) {
    return k === type || WL.BOSS_TYPES.some(function (x) { return x.key === k && x.is === type; });
  });
};
// Is the fight in this kind of area?
WL.inZone = function (cfg, zone) { return !!zone && WL.kindList(cfg && cfg.fight && cfg.fight.zone).indexOf(zone) >= 0; };
// Does a use / proc effect count in this fight (round 241: onlyVs needs one of its vs types; anything else always)?
WL.fxOn = function (cfg, o) {
  return !(o && o.onlyVs && o.vs) || Object.keys(o.vs).some(function (k) { return WL.bossIs(cfg, k); });
};
// Round 377 (user: "implement time of day in the fight settings. let the default be day"): fight.timeOfDay; an equip effect with
// night: 1 counts only at night (Moonwoven Leggings). Anything but 'night' is day (old saves and codes have no such setting).
WL.TIMES_OF_DAY = [{ key: 'day', name: 'Day' }, { key: 'night', name: 'Night' }];
WL.isNight = function (cfg) { return !!(cfg && cfg.fight && cfg.fight.timeOfDay === 'night'); };
// The multiplier of an effect's vs / zones conditions in this fight (1 = none apply; 0 = an onlyVs effect that does not count).
WL.fxMult = function (cfg, o) {
  if (!WL.fxOn(cfg, o)) return 0;
  var m = 1, up = 1, down = 1;
  if (o && o.vs) Object.keys(o.vs).forEach(function (k) { if (WL.bossIs(cfg, k)) m = Math.max(m, o.vs[k]); });
  // several areas at once: an effect doubled in two of them is doubled once (as with vs), and one halved in a third is halved too
  if (o && o.zones) Object.keys(o.zones).forEach(function (k) { if (WL.inZone(cfg, k)) { up = Math.max(up, o.zones[k]); down = Math.min(down, o.zones[k]); } });
  return m * up * down;
};
// Does an equip effect's condition hold (no condition = always)?
WL.fxHolds = function (cfg, o) {
  if (o.vs && !Object.keys(o.vs).some(function (k) { return WL.bossIs(cfg, k); })) return false;
  if (o.zones && !Object.keys(o.zones).some(function (k) { return o.zones[k] && WL.inZone(cfg, k); })) return false;
  if (o.night && !WL.isNight(cfg)) return false;
  if (o.still && !(WL.stillShare(cfg, o.still) > 0)) return false;
  return true;
};
// Round 377: the share of the fight in which you have not moved for `secs` s (Legwraps of Gathering Flame). 1 without movement
// (the default); with it (fight.moveEvery / moveDuration) the time in each interval after the move and those seconds.
WL.stillShare = function (cfg, secs) {
  var f = (cfg && cfg.fight) || {}, ev = +f.moveEvery || 0, du = +f.moveDuration || 0;
  return ev > 0 && du > 0 ? Math.max(0, (ev - du - secs) / ev) : 1;
};

// aoe (round 390): its hit lands on every enemy of the fight, each with its own rolls ("all enemies in front of you", "in a 5 yard radius").
WL.TRINKET_FX = {
  18820:  { name: 'Talisman of Ephemeral Power',        use: { kind: 'sp', sp: 175, duration: 15, cd: 90 } },
  23046:  { name: 'The Restrained Essence of Sapphiron', use: { kind: 'sp', sp: 130, duration: 20, cd: 120 } },   // + 40 spell power always (item stats)
  21473:  { name: 'Eye of Moam',                        use: { kind: 'sp', sp: 50, pierce: 100, duration: 30, cd: 180 } },
  249469: { name: 'Frozen Heart of the Mountain',       use: { kind: 'sp', sp: 29, school: 'shadow', duration: 15, cd: 300, zones: { snowy: 2 } } },   // round 209: doubled in Snowy areas
  19950:  { name: 'Zandalarian Hero Charm',             use: { kind: 'spDecay', sp: 204, per: 17, duration: 20, cd: 120 } },
  22678:  { name: 'Talisman of Ascendance',             use: { kind: 'spStack', per: 40, max: 5, casts: 6, duration: 20, cd: 60 } },
  19957:  { name: "Hazza'rah's Charm of Destruction",   use: { kind: 'crit', pct: 10, tree: 'destruction', duration: 20, cd: 180 } },
  272438: { name: 'Weakness Analyzer',                  use: { kind: 'crit', pct: 5, endsOnCrit: true, duration: 20, cd: 360 } },   // + 18 spell power always (item stats; its tooltip: "up to 18"). Round 244: the tooltip says "(6 Min Cooldown)" — cd 90 kept, flagged to the user; round 245 (user: "6min cd is correct."): cd 360
  19337:  { name: 'The Black Book',                     use: { kind: 'petDmg', pct: 100, duration: 30, cd: 300 } },
  272439: { name: 'Serenity Field',                     use: { kind: 'spi', spi: 72, duration: 15, cd: 360 } },   // round 306 (user, 2026-11-30): 6 min, as its tooltip says; 90 s before
  23027:  { name: 'Warmth of Forgiveness',              use: { kind: 'mana', amount: 500, cd: 180 } },
  20525:  { name: 'Earthen Sigil',                      use: { kind: 'mana', amount: 400, cd: 180 } },   // "over 10 sec": counted at once
  21891:  { name: 'Shard of the Fallen Star',           use: { kind: 'dmg', aoe: true, min: 400, max: 442, school: 'fire', cd: 180 } },
  13171:  { name: "Smokey's Lighter",                   use: { kind: 'dmg', aoe: true, min: 210, max: 210, school: 'fire', cd: 90, vs: { plant: 2 } } },
  744:    { name: "Thunderbrew's Boot Flask",           use: { kind: 'dmg', aoe: true, min: 375, max: 375, school: 'fire', cd: 300, vs: { plant: 2 } } },   // 75 every 1 s for 5 s, counted as one hit
  10587:  { name: 'Goblin Bomb Dispenser',              use: { kind: 'dmg', min: 315, max: 385, school: 'fire', cd: 600 } },
  219345: { name: 'Infernal Lasso',                     use: { kind: 'dmg', min: 504, max: 504, school: 'fire', cd: 300 } },   // 504 over 12 s, counted as one hit
  274760: { name: 'Everlook Delivery Bot',              use: { kind: 'dmgAfter', min: 467, max: 467, school: 'fire', casts: 7, cd: 300, castsZones: { snowy: 0.5 } } },   // "after 6 to 8 spells": 7; halved in Snowy areas: 3 or 4
  19288:  { name: 'Darkmoon Card: Blue Dragon',         proc: { kind: 'spi', chancePct: 3, spi: 150, duration: 15 } },   // round 306 (user, 2026-11-30): 3%, as its tooltip says; 2% before
  // Round 209 (user picked 1–20 of the list):
  13968:  { name: 'Eye of the Beast',                   use: { kind: 'hit', pct: 7, duration: 20, cd: 300 } },   // + 1% spell crit always
  274615: { name: 'Heart of the Primeval',              use: { kind: 'sp', sp: 19, duration: 30, cd: 360 } },
  13382:  { name: 'Cannonball Runner',                  use: { kind: 'dmgOver', min: 85, max: 139, school: 'holy', shots: 10, every: 1, cd: 300, vs: { undead: 2 }, summon: 'Scarlet Cannon' } },   // a cannon for 10 s, Cannon Fire = 1 s cast [A113]
  10577:  { name: 'Goblin Mortar',                      use: { kind: 'dmg', aoe: true, min: 393, max: 531, school: 'fire', cd: 600 } },
  260802: { name: 'EZ-Thro Bronze Mortar',              use: { kind: 'dmg', aoe: true, min: 85, max: 115, school: 'fire', cd: 600 } },
  22268:  { name: 'Draconic Infused Emblem',            proc: { kind: 'sp', chancePct: 8, sp: 35, duration: 10, vs: { dragonkin: 2 }, onCurse: true, areaCastPerTarget: true, perTarget: true, oneBuff: true } },   // perTarget: round 314 (a public combat-log study: 7.99% on each landed harmful spell hit, 735,654 lone landings; every Warlock spell rolls once where it lands, by its hit or by its debuff, never on a tick) — a landing on an extra target rolls it too (rounds 209–313: your casts on the boss only)   // areaCastPerTarget: round 277 (user: "yes add both"; public evidence notes of live-realm combat logs, Forever, 2026-11-27): Rain of Fire's cast rolls it once per enemy in its area (1 − 0.92ⁿ a cast; 0 of 862 pulses); 7.84% over 1,480 wearers (Warlocks 7.55%), kept at 8%   // onCurse: Round 273 (user: "yes add curses"; a Warcraft Logs report, Forever, Stratholme, one Warlock wearer: Curse of the Elements procced it 8 ms after its cast): "on harmful spellcast" — your curse casts roll it too (Curse of the Elements, Bane of Havoc's cast)   // 8% per damaging cast, no internal cooldown (user, round 216: "draconic infused emblem is an 8% proc with no ICD. i just learned that"; was 100% + 75 s, rounds 209 / 211) [A113]
  // Bolt's Charged Eyeball: "to you or your current target" [A113]; round 229 (user, via a combat log of 210 procs, 2026-11-17):
  // 68% the target, 32% you; 3.0 s cooldown and ~14% per tick confirmed. Round 265 (user: "yes change it to 26"; public
  // evidence notes of live-realm combat logs, Forever 70862–71037, 2026-11-10 … 11-24): 1,797 of 6,831 shocks of 34 wearers
  // hit the wearer = 26.3% (95%: 25.3–27.4%), one shock per proc → 74% the target, 26% you.
  280032: { name: "Bolt's Charged Eyeball",             proc: { kind: 'dmg', onDamage: true, chancePct: 15, icd: 3, min: 60, max: 60, school: 'nature', selfPct: 26, vs: { dinosaur: 3 } } },
  273840: { name: 'Cursed Murloc Eye',                  proc: { kind: 'dmg', chancePct: 100, min: 2, max: 2, school: 'shadow', vs: { murloc: 4 } } },
  18371:  { name: 'Mindtap Talisman',                   use: { kind: 'mana', amount: 1250, int: 60, intDuration: 120, cd: 420 } },   // "over 10 sec": counted at once
  11832:  { name: 'Burst of Knowledge',                 use: { kind: 'costRed', amount: 150, duration: 10, cd: 360 } },
  11819:  { name: 'Second Wind',                        use: { kind: 'mana', amount: 630, cd: 900, zones: { mountain: 2 } } },   // 63 every 1 s for 10 s, counted at once
  270226: { name: 'Golden Banana',                      use: { kind: 'stats', stat: 16, duration: 15, cd: 300, zones: { forest: 2 }, durZones: { forest: 2 } } },
  // Round 241 (user: "implement everything"; Wowhead Forever spell data, 2026-11-22) [A129]:
  // Blackhand's Breadth: use 1318944, a Magic debuff on your target, "Mod Crit Chance From Caster %" 5 for 20 s, "doubled
  // against Orcs and Ogres", 5 min cooldown. From the caster: your spells only, not your demon. Its Equip (+1% melee and
  // ranged crit) does nothing for a Warlock; no item stats.
  13965:  { name: "Blackhand's Breadth",                use: { kind: 'crit', pct: 5, target: true, duration: 20, cd: 300, vs: { orc: 2, ogre: 2 } } },
  // Everlook Pathcarver: use 1295270 Prototype Pathcarver, School Damage (Physical) 607 split between up to 4 enemies within
  // 4 yd, range 8 yd; one boss takes all 607. Physical: the boss's armor after debuffs (as for your demon's melee), no Curse of
  // the Elements, no spell resistance. ×2 against Plants. Round 331 [A146]: `range` — not used when Your distance to the boss
  // (fight.distance) is over 8 yd. The other on-use damage items list no range: they are used at any distance.
  274759: { name: 'Everlook Pathcarver',                use: { kind: 'dmg', min: 607, max: 607, school: 'physical', cd: 300, range: 8, vs: { plant: 2 } } },
  // Zarla's Snack Pouch (+11 spell power, item stats): use 1315190 summons a Black Dragon Whelp (npc 274297) for 15 s, 15 min
  // cooldown. Its only ability: Fireball (npc spell 9053). Round 258 (user: "yes use the log, keep my hit and crit"; a
  // player's combat log, 2 uses, Stratholme, 2026-11-26): 3.0 s casts (2.8–3.04) with 0.1–1.0 s between them = one Fireball
  // about every 3.3 s, the first cast starting 0.2 s after the summon (2.3 s in the other use); the 5th cast starts at
  // ~14.3 s and is cut off by the 15 s → 4 Fireballs; 213–254 Fire before modifiers
  // (average ≈ 223), Curse of the Elements applies, no melee. The whelp's hit and crit stay modelled as yours (user), like
  // the Cannonball Runner's cannon. Before round 258: 5 Fireballs of 439 at 3, 6, 9, 12 and 15 s (Wowhead's spell value).
  // Since round 260 (user, after 2 more summons in a second log — first casts at 1.5 and 1.9 s: "keep the damage. change the timing to 1 second flat"): the first cast starts 1 s after the summon → landings at 4.0, 7.3, 10.6 and 13.9 s (round 258: 3.2 …).
  276744: { name: "Zarla's Snack Pouch",                use: { kind: 'dmgOver', min: 213, max: 254, school: 'fire', shots: 4, first: 4, every: 3.3, cd: 900, summon: 'Black Dragon Whelp' } },
  // Scented Runewood Brooch: equip 1318323 ("Aura proc chance 100%") → 1318324, 84–126 Nature, "Harmful spell casts and
  // attacks against Furbolg have a chance to deal …": per landed damaging cast, nothing unless the boss is a Furbolg. The
  // 100% is Wowhead's listed aura chance, the tooltip says "a chance". Rounds 306–317: a placeholder 20% per landed damaging
  // cast (user, 2026-11-30); rounds 241–305: 100%. No item stats.
  // Round 318 (user: "do all 4"; public evidence notes (Forever, 2026-11-12 … 12-02): 289 procs on 5,120 rolling hits of 45
  // wearers against Furbolg (Blackmaw) targets, 1.60 [1.35, 1.88] a minute, observed; spell landings priced on their cast time,
  // 1.5 s at least, fit better than on the weapon's speed): 1.6 a minute on the cast time of the cast that launched the
  // landing, at least 1.5 s — chance = 1.6 × max(1.5, cast) / 60 (a 3 s Shadow Bolt 8%, an instant or a DoT / curse cast
  // 4%; a drain / Wrack cast prices as an instant, Rain of Fire's cast on WL.AREA_CAST_S). A landing is a landed hit or a
  // debuff applied (curses too: onCurse — Curse of the Elements, Bane of Havoc's cast), once per enemy (perTarget); ticks
  // never. Still only against Furbolg.
  269741: { name: 'Scented Runewood Brooch',            proc: { kind: 'dmg', ppm: 1.6, minCast: 1.5, min: 84, max: 126, school: 'nature', vs: { furbolg: 1 }, onlyVs: true, onCurse: true, perTarget: true } },
  18354:  { name: "Pimgib's Collar",                    equip: { petMp5: 9, pet: 'imp' } },   // + 14 Fire spell power always
  23207:  { name: 'Mark of the Champion',               equip: { sp: 85, vs: { demon: 1, undead: 1 } } },
  19812:  { name: 'Rune of the Dawn',                   equip: { sp: 46, vs: { undead: 1 } } },
  18467:  { name: "Royal Seal of Eldre'Thalas",         equip: { sp: 18, vs: { demon: 1 } } },   // + 18 spell power always
  12930:  { name: 'Briarwood Reed',                     equip: { sp: 15, zones: { marsh: 1 } }, stats: { sp: 15 } },
  270225: { name: 'Jewel of the Guard Captain',         equip: { sp: 16, zones: { forest: 1 } }, stats: { sp: 8, critPct: 0.5 } },
  270276: { name: 'Cleansed Vilebranch Icon',           equip: { sp: 16, zones: { forest: 1 } }, stats: { sp: 8, critPct: 0.5 } },
  21565:  { name: 'Rune of Perfection',                 equip: { pierce: 7, zones: { forest: 1 } }, stats: { pierce: 3, sta: 8 } },   // round 210: "Your spells pierce 3 …", "additional 7 Spell Piercing"
  21566:  { name: 'Rune of Perfection',                 equip: { pierce: 4, zones: { forest: 1 } }, stats: { pierce: 2, sta: 4 } },
  271903: { name: 'Enriched Seal',                      equip: { mp5: 10, zones: { forest: 1 } }, stats: { mp5: 5, sta: 10 } },
  271905: { name: 'Enriched Seal',                      equip: { mp5: 6, zones: { forest: 1 } }, stats: { mp5: 3, sta: 7 } },
  272061: { name: 'Darkspear Voodoo Seal',              equip: { mp5: 10, zones: { forest: 1 } }, stats: { mp5: 5, sta: 10 } },
  272059: { name: 'Darkspear Voodoo Seal',              equip: { mp5: 6, zones: { forest: 1 } }, stats: { mp5: 3, sta: 7 } },
  // Round 333 (the raids' loot, Wowhead Forever 2026-12-10; user: "do the engine work") [A150]:
  // Old Gloomlurker Eye (Hyjal Summit): "Increases damage done to Elementals by magical spells and effects by up to 35"; its
  // Use (stealth detection) does nothing here, its Nature resistance neither.
  278419: { name: 'Old Gloomlurker Eye',                equip: { sp: 35, vs: { elemental: 1 } } },
  // Prism of Duality (Hyjal Summit, + 1.2% spell hit as item stats): "Chance on harmful spellcast to deal 123 to 185 Nature or
  // Arcane damage. Deals 3 times as much damage to Elves. (100ms cooldown)". Its rate runs on cast time, at least 1.5 s; rounds
  // 333-387: 2 a minute, a GUESS (the measured items of this kind run 1.8–2.0: Blade of Eternal Darkness, Kindling Stave, Lord
  // Sakrasis' Scepter). Once per enemy a spell lands on. Each proc is Nature or Arcane at random (half each): Curse of the
  // Elements only on the Arcane ones.
  // Round 363 (2026-12-16, a public combat-log study, EV-0297; Xn: "make it so curses dont roll it"): curses and Bane of Doom
  // never roll it (0 of 496 lone landings: Curse of the Elements 0 of 125, Curse of Recklessness 0 of 49, Bane of Doom 0 of 66 …);
  // dots that land with damage over time do (Corruption, Wrack, Bane of Agony, Siphon Life). Rounds 333–362: onCurse (curses
  // rolled it). The rate stayed the sim's 2 a minute (Xn, 2026-12-13).
  // Round 388 (Xn, 2026-12-22): 2.6 a minute, as the study now measures it (8,850 procs of 90 casters; Warlocks alone 2.75). [A154]
  // Round 406 (2027-01-01, the same study counted again without wand shots; Xn: "do all of them"): 2.65 (fit 2.663, 2.580-2.748; Warlocks alone 2.88).
  278304: { name: 'Prism of Duality',                   proc: { kind: 'dmg', rollsRev: true, ppm: 2.65, minCast: 1.5, icd: 0.1, min: 123, max: 185, school: ['nature', 'arcane'], vs: { elf: 3 }, perTarget: true, noRoll: { baneOfDoom: 1 } } },
  // Round 366 (2026-12-18, user: "wild god's blessing … and bark of the scale are missing in the trinkets. maybe more are missing?
  // check"; Wowhead Forever tooltips read again 2026-12-18):
  // Wild God's Blessing (Hyjal Summit, Valdrus Blackthorne): "Increases damage done to Beasts by magical spells and effects by up
  // to 53" → 53 spell power against Beasts; its Nature resistance does nothing here. No item stats (rounds 333–365: not in the
  // item list, it had no stat the sim used).
  291869: { name: "Wild God's Blessing",                equip: { sp: 53, vs: { beast: 1 } } },
  // Bark of the Scale (Hyjal Summit) and Shard of the Scale (Onyxia): each now "Increases damage done to Dragonkin by magical
  // spells and effects by up to 33" (Bark no longer restores 15 health per 5 sec: WL.ITEM_HP5 below; Shard keeps its 8 MP5,
  // item stats). Both worn: + Scale of the Gods (2), 53 more against Dragonkin (WL.SET_FX 241) → 33 + 33 + 53.
  278476: { name: 'Bark of the Scale',                  equip: { sp: 33, vs: { dragonkin: 1 } } },
  17064:  { name: 'Shard of the Scale',                 equip: { sp: 33, vs: { dragonkin: 1 } } },
  // Left Tusk of Umbrinoth (Barrow Deeps, + 1.1% spell hit as item stats; Unique-Equipped: Tusk of Umbrinoth (1)): "Harmful spell
  // casts against Demons have a chance to deal 368 to 416 Shadowflame damage. (100ms cooldown)" (spell 1309321, Fire + Shadow).
  // Nothing unless the boss is a Demon (onlyVs). Round 402 (2026-12-27; Xn: "yes"; one Warlock's Warcraft Logs report, 17 procs in two
  // fights against Demons) [A157]: 15 procs on 188 landed casts = 8.0% (4.9-12.7%), 3.2 a minute on 1.5 s (2.0-5.1) → Prism of
  // Duality's measured 2.6 a minute (rounds 366-401: 2, a guess), on the cast time of the cast that launched the landing, at least
  // 1.5 s. Curses roll it (onCurse: one proc 0.42 s after a Curse of the Elements), once per enemy a spell lands on (perTarget).
  // Shadowflame = Shadow and Fire at once (rounds 366-401: one of them at random): all 16 hits are 368-416 × 1.15 (Demonic
  // Sacrifice's bonus, sacBonus: an Imp's or a Succubus's, once) × 1.10 where Curse of the Elements was up, crits × 1.5; no Shadow
  // Mastery. A sacrificed Succubus (Fire) was not seen: taken as the Imp's (Shadow). The Right Tusk is its melee twin.
  // Round 406 (2027-01-01, a public combat-log study, EV-0348: 9 wearers, 216 procs; Xn: "do all of them"): 2.15 a minute (casters 1.79-2.46;
  // rounds 402-405: 2.6, as Prism of Duality). The rest as read in round 402: two Warlocks' hits 423-479 = × 1.15, curses roll it.
  278990: { name: 'Left Tusk of Umbrinoth',             proc: { kind: 'dmg', rollsRev: true, ppm: 2.15, minCast: 1.5, icd: 0.1, min: 368, max: 416, school: 'shadowflame', sacBonus: true, vs: { demon: 1 }, onlyVs: true, onCurse: true, perTarget: true } },
};
// Not here (no effect on a Warlock's damage in the sim): threat, defence, resistance, movement and utility trinkets, pets of
// their own (the Mechanical and Mithril dragonlings, Vanquished Tentacle; round 332: the Arcanite Dragonling is simulated, as
// an Engineering toggle in data/consumables.js, not as a gear-builder trinket [A147]), melee-range or cone effects (Goblin Dragon Gun, Chained Essence of
// Eranikus), random ones (Six Demon Bag, Gnomish Death Ray), drawbacks on you rather than the target (Scalding Flamehoof,
// round 241: use 1309551, +14% Fire damage taken and +14% movement speed on you for 20 s; its stats count).
// The worn trinkets' equip effects that hold in this fight: [{ name, sp, pierce, spellPen, mp5, petMp5, pet }].
// Round 333 [A150]: also other worn gear's equip effects (WL.ITEM_FX equip: Eventide Blade, Footwraps of the Fallen Watch,
// Gharalis' Nightmare) and the set bonuses' (WL.SET_FX equipAt: Demonheart Raiment 4, Scale of the Gods 2).
WL.trinketEquipFx = function (cfg) {
  var items = WL.equippedItemFx(cfg).filter(function (x) { return x.fx.equip && !x.fx.use; });   // an item with a use is already in equippedTrinkets
  return WL.equippedTrinkets(cfg).concat(items).map(function (x) { return { name: x.fx.name, equip: x.fx.equip }; }).concat(WL.setEquipFx(cfg))
    .filter(function (x) { return x.equip && WL.fxHolds(cfg, x.equip); })
    .map(function (x) { var e = x.equip; return { name: x.name, sp: (e.sp || 0) * (e.still ? WL.stillShare(cfg, e.still) : 1), critPct: e.critPct || 0, belowPct: e.belowPct || 0, pierce: e.pierce || 0, spellPen: e.spellPen || 0, mp5: e.mp5 || 0, petMp5: e.petMp5 || 0, pet: e.pet || null }; });
};

// Set bonuses with an effect in the fight (round 210, user: "start implementing the set bonuses for phase 1 items"). [A116]
// A set's plain stat bonuses (spell power, hit, crit, MP5, Intellect, Spirit, Spell Penetration …) are in data/item-db.js
// (WL.ITEM_SETS, from the pieces' tooltips) and count in the gear builder like item stats. Here: the bonuses the fight
// engine plays, keyed by item set id — pieces (item ids), at = { pieces worn: effect }. Effects (like a trinket's proc,
// on each landed damaging cast unless said otherwise):
//   'mana'      chancePct → + amount mana
//   'dmg'       chancePct → a hit of min…max (school), no spell power (Necropile Drain; the healing is not counted)
//   'castRegen' chancePct → for duration, pct % of your Spirit regeneration also while casting (inside the 5 s rule)
//   'lowMana'   below belowPct % mana: + amount mana (counted at once), cd seconds
// Round 244 (the user's pick "Set procs: Necropile, Deathmist" and "The small ones"; a public combat-log study, Warcraft Logs,
// Forever): ppm (instead of chancePct) = procs a minute on the cast time of the cast that launched the landing, at least
// minCast s: ppm × max(minCast, cast time) / 60; a drain / Wrack cast prices as an instant, an area channel's cast rolls
// aoeCastPct %. perTarget: it also rolls on each extra target a spell lands on (else only on the boss). A landing is a
// direct hit or a DoT / channel applied — never a tick, Bane of Havoc or Hellfire's cast (engine/sim.js procChancePct).
// Round 314 (a public combat-log study: Sudden Insight follows 6.99% of a Magister's wearer's Counterspells and none of the
// free casts; Vestments of the Devout's row 450576 restores mana on 4.91% of Renews, its row states 5%): onManaCast = it rolls
// chancePct on every cast of yours that costs mana — when the cast is made, whether it deals damage, lands or misses (curses,
// Life Tap's none: it costs no mana; Hellfire and summons too) — and never on a cast that costs nothing (rounds 210–313: 5% per
// landed damaging cast on the boss). A spell counts by its own cost, as a Faerie Fire in a form whose cost a form takes still
// rolls in that study.
// zones: × in that kind of area (fight.zone), as for trinkets. Not simulated: Violet Sorcerer's 5 (an Arcane elemental that
// only melees), Dreadmist's / Deathmist's heal (healing), anything defensive.
// Round 333 [A150]: equipAt = { pieces worn: { sp, vs } } — spell power that counts only against that kind of enemy (like a
// trinket's equip effect: WL.trinketEquipFx below adds it); tapAt = { pieces worn: pct } — Life Tap gives pct % more mana at
// the same health cost (WL.gearTapPct). Round 379: castAt = { pieces worn: { spell: s } } — that spell casts s seconds faster
// (WL.gearCastRed). None of these is a proc: WL.equippedSetFx leaves them out.
WL.SET_FX = {
  // Round 244: 13.9% (13.93% [12.97, 14.89] in 5,793 landings of five wearers, one a Warlock; rounds 210–243: 100%, Wowhead's
  // listed chance). By spell 11–19%, not following cast time. Rain of Fire damage, Bane of Havoc and ticks never roll it.
  122:  { name: 'Necropile Raiment', pieces: [14626, 14629, 14631, 14632, 14633],
          at: { 3: { kind: 'dmg', chancePct: 13.9, perTarget: true, min: 28, max: 28, school: 'shadow' } } },   // Necropile Drain 1299737 → 1299735
  181:  { name: "Magister's Regalia", pieces: [16682, 16683, 16684, 16685, 16686, 16687, 16688, 16689],
          at: { 5: { kind: 'mana', chancePct: 5, amount: 200, onManaCast: true } } },                       // 450527
  182:  { name: 'Vestments of the Devout', pieces: [16690, 16691, 16692, 16693, 16694, 16695, 16696, 16697],
          at: { 5: { kind: 'mana', chancePct: 5, amount: 200, onManaCast: true } } },                       // 450576
  2133: { name: "Rotmender's Raiment", pieces: [271207, 271214, 286978, 286979, 286980],
          at: { 4: { kind: 'lowMana', belowPct: 15, amount: 200, cd: 300, zones: { haunted: 2, wasteland: 2 } } } },   // 1321560
  // Round 244: 1.0 a minute on cast time, instants at 1.5 s, once per target (1.009 [0.968, 1.052] on 34,999 lone landings of
  // 214 wearers); channel ticks and Hellfire roll nothing; a Rain of Fire cast procs 8.6% (130 of 1,521). Rounds 210–243: 100%.
  2134: { name: "Violet Sorcerer's Vestments", pieces: [273044, 273051, 286987, 286988, 286989],
          at: { 4: { kind: 'castRegen', ppm: 1.0, minCast: 1.5, aoeCastPct: 8.6, perTarget: true, pct: 15, duration: 15, zones: { city: 2 } } } },   // Violet Meditation 1324318
  // Round 333 (the raids' loot, Wowhead Forever 2026-12-10; user: "do the engine work") [A150]. Demonheart Raiment (Hyjal
  // Summit, Warlock only): (2) 1% hit and (4) 14 spell power are item-set stats (data/item-db.js); (3) Banish's cast time does
  // nothing here. (4) "Increases damage done by your spells and effects by up to 21 when fighting Demons" → 21 spell power
  // against Demons. (5) "Your Life Tap generates 20% more Mana at no additional Health cost" → added to Improved Life Tap's
  // 10 / 20% (both raise the same mana; how the game combines them is not known — added, not multiplied, is an ASSUMPTION).
  // Round 338 (the user, in game 2026-12-11: "does a crafted Demonheart piece count toward the set?" → "yes it does"): the
  // crafted Leggings / Gloves / Spaulders / Boots (273940–273943, ilvl 60, Artisan's Tier) count like the raid piece of their
  // slot (rounds 241–337: toward nothing). Two pieces of one slot cannot both be worn; each distinct worn id counts once. The
  // crafted four come first: a script that wears every listed piece in its slot ends up with the raid pieces, as before.
  2100: { name: 'Demonheart Raiment', pieces: [273940, 273941, 273942, 273943, 280882, 280883, 280886, 280887, 280888, 280889], at: {},
          equipAt: { 4: { sp: 21, vs: { demon: 1 } } }, tapAt: { 5: 20 } },
  // Scale of the Gods (Onyxia's Lair: Bark of the Scale + Shard of the Scale): (2) "Increases damage done to Dragonkin by
  // magical spells and effects by up to 53" → 53 spell power against Dragonkin; its +10 all resistances does nothing here.
  241:  { name: 'Scale of the Gods', pieces: [278476, 17064], at: {}, equipAt: { 2: { sp: 53, vs: { dragonkin: 1 } } } },
  // Round 379 (Xn: "make those three changes") [A156]: the PvP sets' "Reduces the casting time of your Immolate spell by 0.2 sec" (spell
  // 23047): 4 pieces of the blue Premier sets, 3 of the epic ones. castAt = { pieces worn: { spell: seconds off its cast time } },
  // before haste and on top of Bane. Their spell power and Stamina are item-set stats (data/item-db.js).
  345: { name: "Champion's Threads", pieces: [272548, 272549, 272552, 272553, 272630, 272643], at: {}, castAt: { 4: { immolate: 0.2 } } },
  346: { name: "Lieutenant Commander's Threads", pieces: [272657, 272671, 272794, 272796, 272800, 272801], at: {}, castAt: { 4: { immolate: 0.2 } } },
  391: { name: "Warlord's Threads", pieces: [272554, 272556, 272558, 272559, 272560, 272561], at: {}, castAt: { 3: { immolate: 0.2 } } },
  392: { name: "Field Marshal's Threads", pieces: [272802, 272803, 272804, 272805, 272807, 272808], at: {}, castAt: { 3: { immolate: 0.2 } } },
  1734: { name: "Warlord's Threads", pieces: [231588, 231589, 231590, 231591, 231592, 231593], at: {}, castAt: { 3: { immolate: 0.2 } } },
  1746: { name: "Field Marshal's Threads", pieces: [231582, 231583, 231584, 231585, 231586, 231587], at: {}, castAt: { 3: { immolate: 0.2 } } },
  // Round 390: the original blue rank sets (Phase 9, not in the game) carry the same bonus.
  541: { name: "Champion's Dreadgear", pieces: [22855, 22865, 22881, 22884, 23255, 23256], at: {}, castAt: { 4: { immolate: 0.2 } } },
  547: { name: "Lieutenant Commander's Dreadgear", pieces: [23282, 23283, 23296, 23297, 23310, 23311], at: {}, castAt: { 4: { immolate: 0.2 } } },
  1760: { name: "Champion's Threads", pieces: [227090, 227092, 227094, 227097, 227098, 227099], at: {}, castAt: { 4: { immolate: 0.2 } } },
  1774: { name: "Lieutenant Commander's Threads", pieces: [227091, 227093, 227095, 227096, 227100, 227101], at: {}, castAt: { 4: { immolate: 0.2 } } },
};
// Round 244: the 5-piece's Arcane Elemental (1324322) only melees — a physical swing every 2.0 s for about 20 s, each hit about
// 0.62 × 2 s of the creature auto-attack DPS for your level before armor, no spell power — after a 0.95-a-minute roll on cast
// time and a 15 s cooldown. Not simulated.
// Round 244: a set proc's chance in % on a landing of spell s (WL.SPELLS entry; null = unknown) whose cast took castT s:
// chancePct, or ppm × max(minCast, castT) / 60 × 100; a single-target channel's cast (drains, Wrack) prices as an instant,
// an area channel's cast rolls aoeCastPct (Rain of Fire 8.6%; Hellfire's cast never gets here — it rolls nothing).
// Round 318: without aoeCastPct (Scented Runewood Brooch) an area channel's cast is priced on WL.AREA_CAST_S, as for ppmCast items.
WL.procChancePct = function (p, s, castT) {
  if (!p.ppm) return p.chancePct;
  if (s && s.kind === 'channel') return s.aoe ? (p.aoeCastPct != null ? p.aoeCastPct : p.ppm * WL.AREA_CAST_S / 60 * 100) : p.ppm * p.minCast / 60 * 100;
  return p.ppm * Math.max(p.minCast, castT || 0) / 60 * 100;
};
WL.SET_NOT_SIMULATED = { 2134: { 5: 'not simulated: an Arcane elemental that only melees (a swing every 2 s for about 20 s, about 75 a hit at 60 before armor)' } };
// Round 333: a school list = one of them at random each time (Prism of Duality: Nature or Arcane); its name for the page.
WL.pickSchool = function (s, r) { return Array.isArray(s) ? s[Math.min(s.length - 1, Math.floor(r * s.length))] : s; };
WL.schoolName = function (s) { var cap = function (x) { return x ? x.charAt(0).toUpperCase() + x.slice(1) : ''; }; return Array.isArray(s) ? s.map(cap).join(' or ') : cap(s); };
// The set effects of the gear builder's items that are on: [{ slot, id, fx: { name, proc } }] (shaped like trinkets).
WL.equippedSetFx = function (cfg) {
  var gb = cfg && cfg.gearBuilder; if (!gb || !gb.on || !gb.slots) return [];
  var worn = {}; Object.keys(gb.slots).forEach(function (k) { var e = gb.slots[k], id = e && (e.id != null ? e.id : e.custom && e.custom.id); if (id != null) worn[+id] = 1; });
  var out = [];
  Object.keys(WL.SET_FX).forEach(function (sid) {
    var s = WL.SET_FX[sid], n = s.pieces.filter(function (id) { return worn[id]; }).length;
    Object.keys(s.at).forEach(function (need) { if (n >= +need) out.push({ slot: 'set' + sid + '_' + need, id: 'set' + sid, fx: { name: s.name, proc: s.at[need] } }); });
  });
  return out;
};
// Round 333 [A150]: how many pieces of each set in WL.SET_FX the gear builder wears (on): { set id: n }.
WL.setPiecesWorn = function (cfg) {
  var gb = cfg && cfg.gearBuilder, out = {}; if (!gb || !gb.on || !gb.slots) return out;
  var worn = {}; Object.keys(gb.slots).forEach(function (k) { var e = gb.slots[k], id = e && (e.id != null ? e.id : e.custom && e.custom.id); if (id != null) worn[+id] = 1; });
  Object.keys(WL.SET_FX).forEach(function (sid) { out[sid] = WL.SET_FX[sid].pieces.filter(function (id) { return worn[id]; }).length; });
  return out;
};
// The set bonuses' spell power against a kind of enemy that you wear: [{ name, equip: { sp, vs } }].
WL.setEquipFx = function (cfg) {
  var n = WL.setPiecesWorn(cfg), out = [];
  Object.keys(n).forEach(function (sid) { var s = WL.SET_FX[sid]; Object.keys(s.equipAt || {}).forEach(function (need) { if (n[sid] >= +need) out.push({ name: s.name + ' (' + need + ')', equip: s.equipAt[need] }); }); });
  return out;
};
// Life Tap's extra mana in % from the sets you wear (Demonheart Raiment 5: 20).
// Round 390: what +20% mana from Life Tap (Demonheart Raiment 5) is roughly worth in spell power, per build (4,000 fights each, Phase 1 BiS:
// +16.7 / +13.6 / +7.3 / +1.6 / 0.0 DPS), for the estimates of a gear swap; another build: the middle. The fights always counted it.
// Round 406: measured again with the two Life Tap bonuses multiplied (+13.3 / +12.5 / +8.4 / +4.6 / +2.4 DPS).
WL.TAP_ABOUT = { about: 12, by: { destro_incin_ds: 18, destro_incin_succ: 18, demo_pact_fire: 12, wrack_ds: 6, demo_pact_succ_sb: 3 } };
WL.gearTapWorth = function (cfg, build) {
  var p = WL.gearTapPct(cfg), k = build && (build.gearOf || build.key), v = WL.TAP_ABOUT.by[k];
  return p ? p / 20 * (v != null ? v : WL.TAP_ABOUT.about) : 0;
};
// Life Tap's mana factor: Improved Life Tap × Demonheart Raiment (5). Round 406 (2027-01-01, a public combat-log study, EV-0349: 201 taps with
// both gave 1.44 × the health, none 1.40; Xn: "do all of them"): they multiply (rounds 333-405: added). [A150]
WL.tapMult = function (cfg, build) { return (1 + WL.talentValue(build, 'improvedLifeTap', 'manaPct') / 100) * (1 + WL.gearTapPct(cfg) / 100); };
WL.gearTapPct = function (cfg) {
  var n = WL.setPiecesWorn(cfg), pct = 0;
  Object.keys(n).forEach(function (sid) { var t = WL.SET_FX[sid].tapAt || {}; Object.keys(t).forEach(function (need) { if (n[sid] >= +need) pct += t[need]; }); });
  return pct;
};
// Round 379 [A156]: the seconds the sets you wear take off spell `key`'s cast time (the PvP sets: Immolate 0.2).
WL.gearCastRed = function (cfg, key) {
  var n = WL.setPiecesWorn(cfg), red = 0;
  Object.keys(n).forEach(function (sid) { var t = WL.SET_FX[sid].castAt || {}; Object.keys(t).forEach(function (need) { if (n[sid] >= +need) red += t[need][key] || 0; }); });
  return red;
};
// What the sim does with a set bonus (for the gear builder's list of sets).
WL.setBonusNote = function (sid, b) {
  var s = WL.SET_FX[sid], fx = s && s.at[b.n], ns = (WL.SET_NOT_SIMULATED[sid] || {})[b.n];
  if (ns) return ns;
  // Round 333 [A150]: a bonus against a kind of enemy, Life Tap's mana (the text tells which of a step's bonuses it is)
  var eq = s && s.equipAt && s.equipAt[b.n], tap = s && s.tapAt && s.tapAt[b.n];
  if (eq && /when fighting|done to/.test(b.text || '')) return 'in the fight, only with Boss type ' + Object.keys(eq.vs).map(function (k) { var x = WL.BOSS_TYPES.filter(function (y) { return y.key === k; })[0]; return x ? x.name : k; }).join(' / ') + ' (Fight & pets)';
  var cr = s && s.castAt && s.castAt[b.n];
  if (cr && /casting time/.test(b.text || '')) return 'in the fight: Immolate casts ' + cr.immolate + ' s faster (no real gain with Bane 5/5: its cast is as short as the global cooldown already)';
  if (tap && /Life Tap/.test(b.text || '')) return 'in the fight: Life Tap +' + tap + '% mana';
  if (fx) return 'in the fight' + (fx.chancePct === 100 ? ' (on every landed damaging cast)' : fx.ppm ? ' (' + fx.ppm + ' a minute on cast time)' : fx.onManaCast ? ' (' + fx.chancePct + '% per cast that costs mana)' : fx.chancePct ? ' (' + fx.chancePct + '% per landing)' : '');   // round 244; round 314: onManaCast
  if (b.stats) return '';
  return 'no effect in the sim';
};

// Weapon enchants with an effect of their own (round 166, user: "start implementing enchants as well (like revelation)"). [A106]
// Keyed by enchant id (WL.ENCHANTS); Wowhead Forever spell data, 2026-10-28. proc kinds:
//   'sp'     + sp spell power (and + mana) for duration — chancePct per landed damaging cast ('Aura proc chance')
//   'spiPct' Spirit × (1 + pct %) for duration — chancePct per landed damaging cast; cd (round 314, Insight): no roll for cd s
//            after a gain, and a cast on an extra target rolls too (one roll per cast)
//   'crit'   Revelation: + pct % crit for duration s. Round 243 (the user's choices): a direct hit that does not crit, or
//            a Hellfire / Rain of Fire tick with a landed hit that does not crit (one roll per tick since round 250),
//            triggers it at WL.revelationChancePct (below; 11% × (1 − 2 × crit), fitted to players' in-game counts:
//            combat.revelationChancePct, combat.revelationCritFactor); a direct spell takes it when cast and crits on
//            landing; round 250 (a live hotfix, the user): a channel tick that comes while it is up takes it — that one
//            tick crits (an area tick on every target) and it is spent (engine/sim.js; rules from a public log study of
//            Warcraft Logs reports, Forever 1.60.1.70862–70959, and the user's hotfix note of 2026-11-24).
//            Round 387 (public evidence notes of live-realm combat logs): × WL.spellLevelShare of the spell (Rank 2 Shadow Bolt
//            never triggers it), and an item's direct spell that does not crit rolls too when its spell level is near yours:
//            rollsRev on the items whose hit has spell level 55 or 60 in the game files (Prism of Duality, Left Tusk of
//            Umbrinoth, Blade of Eternal Darkness, Soulrip Staff; a Paladin item of that kind rolled 8.0% of 7,751). Not Kindling
//            Stave (spell level 1) nor the on-use trinkets (none, or a guess would be needed).
//   'dmg'    (round 241) a hit of min…max (school) like a trinket's: no spell power, your spell hit and crit (×1.5), Curse of
//            the Elements on its schools — per landed damaging cast of yours (not your demon's), at combat.dismantleChancePct
//            (a guess; chancePct when that is not set). vs / onlyVs as for trinkets.
WL.ENCHANT_FX = {
  // about: its rough worth in spell power for sorting the list (measured on Demo Pact Shadow Bolt Succubus, default settings).
  // by (round 390): the same, measured per build (8,000 fights each, about ±1.5; Orc, Phase 1 BiS): Revelation is worth almost nothing to
  // Wrack DS (few direct hits), Grand Arcanist less there than on the other builds. Another build: `about`.
  7942: { name: 'Grand Sorcerer', about: 44, by: { demo_pact_succ_sb: 45, demo_pact_fire: 61, destro_incin_succ: 56, destro_incin_ds: 55, wrack_ds: 35 }, proc: { kind: 'sp', chancePct: 7, sp: 70, mana: 400, duration: 20 } },          // 1231163 → 1231162 Righteous Blasting
  7941: { name: 'Grand Arcanist', about: 73, by: { demo_pact_succ_sb: 82, demo_pact_fire: 100, destro_incin_succ: 92, destro_incin_ds: 91, wrack_ds: 60 }, proc: { kind: 'sp', chancePct: 7, sp: 140, mana: 400, duration: 20 } },         // 1231152 → 1231138 Righteous Fire (two-handed)
  // Round 244 (the user's pick "The small ones"; a public combat-log study, Warcraft Logs, Forever — LOW to MEDIUM confidence,
  // the study itself does not adopt the number): about 5.4% per damage spell of the wearer (9.5% on heals) against the
  // row's 35% (rounds 167–243). about: rescaled by its uptime (1 − 0.946⁴ ≈ 20% against 1 − 0.65⁴ ≈ 82%).
  // Round 314 (a public combat-log study of Insight wearers, Forever 1.60.1.71091–71139): 35% per landing (Chain Heal 33.6%
  // [26.0, 42.1] of 128, Wrath 36.2% of 105, the four spells 34.0% of 394; the row's 35%) once its 45 s cooldown has run out
  // (the smallest gap between two gains is 45.0 s), one roll per cast however many targets it reaches (a cast on an extra
  // target is a cast of its own). The 5.4% of round 244 was the rate over every landing, cooldown included. Round 387: a low
  // rank rolls less or not at all (WL.spellLevelShare; 0 gains in 1,217 landings of spells 40 or more levels under). about:
  // still ≈ 20% uptime (10 s up, then 45 s cooldown and about 3 casts to the next gain).
  8216: { name: 'Insight',        about: 7,  by: { demo_pact_succ_sb: 0, demo_pact_fire: 3, destro_incin_succ: 5, destro_incin_ds: 5, wrack_ds: 1 },  proc: { kind: 'spiPct', chancePct: 35, lowRank: true, cd: 45, pct: 100, duration: 10 } },       // 1248758 → 1299796
  8217: { name: 'Revelation',     about: 24, by: { demo_pact_succ_sb: 22, demo_pact_fire: 19, destro_incin_succ: 20, destro_incin_ds: 24, wrack_ds: 2 }, proc: { kind: 'crit', pct: 100, duration: 15 } },                               // 1248806 → 1248808 (+100% crit, 15 s); about: round 387, below Spell Power +30 on all five builds (−0.8 to −8.4 DPS, Wrack DS −23.4; was 33)
  // Round 241 (user: "implement everything") [A129]: Enchant Weapon - Dismantle (item 273590, spell 435481), "all spells and
  // attacks to sometimes deal 60 to 90 additional damage to mechanical creatures". Aura 435467 (all magic schools, "Aura proc
  // chance 100%", value 10) → 439164 Dismantle, 60–90 Nature; a second aura 442206 says 30%. The real chance is a server
  // script: 10% (the aura's value) is a GUESS, combat.dismantleChancePct. about 0: it works only against Mechanical.
  7210: { name: 'Dismantle',      about: 0,  proc: { kind: 'dmg', chancePct: 10, min: 60, max: 90, school: 'nature', vs: { mechanical: 1 }, onlyVs: true } },   // 435467 → 439164
};
// Round 390: an enchant effect's rough worth in spell power for a build (a copy of a built-in build: its base build's).
WL.enchantAbout = function (id, build) {
  var fx = WL.ENCHANT_FX[id], by = fx && fx.by, k = build && (build.gearOf || build.key);
  return !fx ? 0 : by && k && by[k] != null ? by[k] : fx.about || 0;
};
// The weapon enchant of the gear builder with an effect here: [{ slot, id, fx }] (main hand; only while the builder is on).
WL.equippedEnchantFx = function (cfg) {
  var gb = cfg && cfg.gearBuilder; if (!gb || !gb.on || !gb.enchants) return [];
  return ['mainHand'].map(function (slot) {
    var e = gb.enchants[slot], id = e && e.id;
    return id != null && WL.ENCHANT_FX[id] && gb.slots && gb.slots[slot] ? { slot: slot, id: +id, fx: WL.ENCHANT_FX[id] } : null;
  }).filter(Boolean);
};
// Round 243 (the user's choice: "Chance 11% × (1 − 2C)") [A106]: Revelation's trigger chance in % for a non-periodic spell
// that does not crit, at your crit chance critPct (%): combat.revelationChancePct × max(0, 1 − revelationCritFactor ×
// crit). 0 from 50% crit on. A config without revelationCritFactor uses 1 (the rounds 167–242 formula). Round 387: × the
// share of the spell's level (WL.spellLevelShare, data/spells.js; applied in engine/sim.js revRoll): Rank 2 Shadow Bolt never.
WL.revelationChancePct = function (cb, critPct) {
  var f = cb && cb.revelationCritFactor != null ? cb.revelationCritFactor : 1;
  return ((cb && cb.revelationChancePct) || 0) * Math.max(0, 1 - f * (critPct || 0) / 100);
};

// Other gear with an effect in the fight (round 235, user: "implement blade of eternal darkness with its stats and its
// proc"). [A127] Keyed by item id; slot: the gear builder slot it must be worn in. Its stats are item stats (data/item-db.js).
// proc kinds:
//   'ppmCast' procsPerMin procs a minute, priced on the cast time of the cast that launched each landed harmful spell
//             (at least minCast s): chance = procsPerMin × max(minCast, cast time) / 60. It rolls on every landed spell
//             you cast at an enemy, whether it deals damage or not (curses, DoT and channel casts, Bane of Havoc), once per
//             target; never on DoT or channel ticks, Life Tap, your demon or (round 244) Hellfire's cast, which targets you
//             (a public combat-log study: 0 procs on its effect's 3,027 hits). icd: not again for that long. It deals
//             min…max (school), like a trinket's hit (no spell power, your spell hit and crit, Curse of the Elements),
//             and restores `mana` (if any) even when that hit is resisted. Round 265: × vs / zones as for trinkets;
//             areaCastPerTarget: an area channel's cast (Rain of Fire) also rolls on each extra target in its area (the
//             icd still allows one proc per cast). Round 314 (a public combat-log study: Moonshadow Stave on Hurricane, 2.7%
//             a roll = 1.6 a minute on 1 s; the Kindling Stave and Blade of Eternal Darkness notes take the same rule): an area
//             channel's cast landing on each enemy is priced on WL.AREA_CAST_S = 1 s, below minCast (rounds 235–313: 1.5 s).
// use (round 265): an on-use effect of a non-trinket slot (Book of the Dead, off hand) — the kinds and timing rules of a
// trinket's use (WL.equippedTrinkets lists it after the trinkets; options.trinketUse[slot], "Activate trinket").
// prepull (round 300): an on-use buff you put up before the pull that lasts the whole fight — { int, spi, sta }, counted once:
// engine/stats.js adds it with your buffs (Blessing of Kings multiplies it; it stacks with everything). No global cooldown, no
// cast in the fight, no setting, no shared cooldown. Not an item stat: the sheet (gear) values and the lists' sums leave it out.
//   chancePct (round 390) instead of procsPerMin: that chance in % on each such landing, whatever the cast time (Searing Dagger: 100).
//   ticks, every (round 390): a leech — min…max is one tick's damage, ticks of them every `every` s, no crit; a new proc on the same
//             target restarts it (the ticks left are lost). Its damage is booked when it procs, only the ticks before the fight's end.
WL.AREA_CAST_S = 1;   // round 314: the cast time an area channel's cast (Rain of Fire) is priced on, on each enemy (ppmCast items)
WL.ITEM_FX = {
  // Round 390 (user: "fix everything you find, even if the difference is small"): the low-level gear whose Wowhead Forever tooltip has an
  // effect that did nothing here. Rates of the two leeches: a public combat-log study (Forever, 2026-12): Spire of Hakkar 2 a minute on cast
  // time, at least 1.5 s (2,304 procs, 75 casters), Farraki Kris 1.8 (2,545 procs, 80 casters; round 406, 2027-01-01: counted again without wand
  // shots, 1.85 and 1.75 before; the Spire rolls nothing on a curse (0 of 423) or on Rain of Fire's cast, dmgOnly), rolled on each enemy a harmful spell of yours
  // lands on. Their ticks are ASSUMED never to crit, and the healing is not counted. Spire: "steal 112 life over 8 sec", 4 ticks of 28 ASSUMED. Zum'rah's Vexing Cane
  // (18082, a chance to summon a troll for 20 s) stays without its effect: neither its rate nor the troll's damage is known. [A127]
  10844:  { name: 'Spire of Hakkar', slot: 'mainHand', about: 4, proc: { kind: 'ppmCast', procsPerMin: 2, dmgOnly: true, minCast: 1.5, icd: 0.01, min: 28, max: 28, ticks: 4, every: 2, school: 'shadow' } },
  274647: { name: 'Farraki Kris', slot: 'mainHand', about: 2, proc: { kind: 'ppmCast', procsPerMin: 1.8, minCast: 1.5, icd: 0.1, min: 19, max: 19, ticks: 3, every: 2, school: 'shadow' } },
  273003: { name: 'Searing Dagger', slot: 'mainHand', about: 3, proc: { kind: 'ppmCast', chancePct: 100, minCast: 1.5, icd: 0.01, min: 7, max: 7, school: 'fire' } },   // "Harmful spell casts sear the target for 7 Fire damage"
  9492:   { name: 'Electromagnetic Gigaflux Reactivator', slot: 'head', about: 1, use: { kind: 'dmg', aoe: true, min: 189, max: 209, school: 'nature', cd: 300 } },   // the barrier does nothing here
  14134:  { name: 'Cloak of Fire', slot: 'back', about: 0, use: { kind: 'dmgOver', aoe: true, min: 25, max: 25, shots: 3, every: 5, school: 'fire', cd: 120, range: 10 } },   // "to all nearby enemies": within 10 yd (ASSUMED)
  9397:   { name: 'Energy Cloak', slot: 'back', about: 2, use: { kind: 'mana', amount: 320, cd: 600 } },                 // 300 to 340
  940:    { name: 'Robes of Insight', slot: 'chest', about: 6, use: { kind: 'costRed', amount: 200, duration: 12, cd: 600 } },
  284042: { name: "Eluvi'tor", slot: 'mainHand', about: 0, use: { kind: 'spi', spi: 25, duration: 20, cd: 180 } },       // its health regeneration does nothing here
  // "Chance on landing a damaging spell to deal 112 Shadow damage and restore 104 mana to you. (100ms cooldown)".
  // Measured in game: 1.8 a minute on cast time (1.65 to 1.96), at least 1.5 s: 4.5% on an instant or a 1.5 s cast,
  // 9% on a 3 s cast; harmful spells that deal no damage roll too (Corruption, Bane of Agony, Wrack and curse casts:
  // 34 procs in 963 landings, 3.5%); DoT ticks never.
  17780: { name: 'Blade of Eternal Darkness', slot: 'mainHand', about: 7,   // about: its rough worth in spell power for the list (round 235: 3.6 to 10.2 by build, 4 × 1000 fights)
           proc: { kind: 'ppmCast', rollsRev: true, procsPerMin: 1.8, minCast: 1.5, icd: 0.1, min: 112, max: 112, school: 'shadow', mana: 104, binary: 'engulfingShadows', areaCastPerTarget: true } },   // areaCastPerTarget: round 314 (a public combat-log study: "an area channel's cast landing on each enemy is priced on 1 s"; an area spell rolls once for each target) — Rain of Fire's cast rolls on each enemy in its area (rounds 235–313: the boss only)   // binary: round 277 (user: "yes add both"; public evidence notes of live-realm combat logs, Forever, 2026-11-27): Engulfing Shadows is fully resisted at the average share while the target has resistance left (41 of 99 casts, 39.8 expected), never partly, and takes no Spell Pierce bonus (0 of 484)
  // Round 265 (user: "do it anyway"; public evidence notes of live-realm combat logs, Forever 70888–71139, 2026-11-11 … 11-26,
  // 397 wearers) [A132]: Ignition, 60–81 Fire (×3 against Plants), rolled once per enemy a harmful spell of yours lands on,
  // 1.85 a minute on cast time, at least 1.5 s (fit 1.837, 1.810–1.865; Warlocks alone 1.800); 10 ms cooldown (one proc per
  // cast). Curses roll (Curse of the Elements 4.65%); DoT ticks, Hellfire Effect ticks, Rain of Fire pulses (only its cast,
  // on the enemies in its area), spells fired by procs and killing blows never. Two-handed (main hand); no mana.
  11750: { name: 'Kindling Stave', slot: 'mainHand', about: 3,   // about: its proc's rough worth in spell power for the list (round 265: +1.0 to +2.2 DPS = 1.2 to 3.0 spell power by build, 30 × 1,000 paired fights)
           proc: { kind: 'ppmCast', procsPerMin: 1.85, minCast: 1.5, icd: 0.01, min: 60, max: 81, school: 'fire', vs: { plant: 3 }, areaCastPerTarget: true } },
  // Round 318 (user: "do all 4"; public evidence notes (Forever, 2026-11-12 … 12-02): 40 procs on 702 lone cast-spell landings
  // of 2 wearers, 1.94 a minute on a Mage and 2.12 on a Warlock, the game files' 2 PPM): Lord Sakrasis' Scepter (off hand,
  // +6 Intellect, item stats before), "Smite your target with the power of the holy spring, inflicting 56 Holy damage", rolled
  // on each landed harmful spell of yours at 2 a minute on the cast time of the cast that launched it, at least 1.5 s (as
  // Kindling Stave: curses and DoT / channel casts roll, ticks never). The notes give its rate only: like the other item
  // hits it takes no spell power and rolls your spell hit and crit (×1.5); Holy — no Curse of the Elements, and the boss's
  // Shadow / Fire resistance does not touch it. No area-cast rule in the notes: Rain of Fire's cast rolls on the boss only.
  5028: { name: "Lord Sakrasis' Scepter", slot: 'offHand', about: 2,   // about: its proc's rough worth in spell power for the list (round 318: +0.3 to +3.9 DPS by build and race, about +1.9 on average = about 2.4 spell power, 30 × 1,000 paired fights)
          proc: { kind: 'ppmCast', procsPerMin: 2, minCast: 1.5, icd: 0, min: 56, max: 56, school: 'holy' } },
  // Round 265 (user: "do it too"; public evidence notes of live-realm combat logs, Forever 70938–71139, 2026-11-14 … 11-26:
  // 240 summons of 37 owners, 4,162 swings in 65 reports, plus 11 summons / 215 swings in combat logs) [A132]: use summons one
  // Summoned Skeleton for 60 s, 15 min cooldown (once a fight). A level-60 creature (its health and armor), no player buffs;
  // a swing every 2.0 s for 120.9 ± 14% before armor (104–137.8), never a crit on a target of level 60+; against a level-63
  // target 50.7% hit, 36.2% glancing, 8.0% miss, 5.1% dodge. Glancing at 65% damage, as for your demon's melee
  // (combat.petMelee.glanceDmgPct; the notes do not give it). It spawns beside you and walks in at about 7 yd/s: ASSUMED 3 s
  // to its first swing (about 20 yd) → 29 swings at 3, 5 … 59 s. Not your demon: no Demonic Brand charges, no Master
  // Demonologist / Soul Link / Unholy Power / pet buffs. Its damage is booked like Zarla's whelp's (a trinket row).
  13353: { name: 'Book of the Dead', slot: 'offHand', about: 16,   // about: its use's rough worth in spell power for the list (round 265: +12.1 to +12.5 DPS in a 3 min fight = 15 to 18 spell power by build, 30 × 1,000 paired fights); only with cfg.itemSummons on (round 342, WL.itemFxAbout)
           use: { kind: 'melee', min: 104, max: 137.8, school: 'physical', first: 3, every: 2, duration: 60, cd: 900, missPct: 8.0, dodgePct: 5.1, glancePct: 36.2, glanceDmgPct: 65, summon: 'Summoned Skeleton' } },
  // Round 342 (user: "also the ancient cornerstone grimoire skeleton and the book of the dead skeleton are the same"): Ancient
  // Cornerstone Grimoire (Onyxia's Lair, off hand; its stats are item stats), "Use: Summons a Skeleton that will protect you for
  // 1 min. (15 Min Cooldown)" — Book of the Dead's Summoned Skeleton: the same use (a copy of it), counted only with
  // cfg.itemSummons on (off by default), and the same rough worth for the list.
  17067: { name: 'Ancient Cornerstone Grimoire', slot: 'offHand', about: 16 },
  // Round 300 (user: "add the headmaster's on use effect to its value") [A136]: spell 18264, "Gives 20 additional intellect to
  // party members within 30 yards" (in-game tooltip), 15 min, 10 min cooldown. Used before the pull; it stacks with Arcane
  // Intellect, elixirs and everything else in game today (user). Two-handed (main hand). 2026-12-14 (user): "the headmaster's
  // charge 20 int party buff does not stack with another headmaster's charge buff" → "sure, add it" (round 350): Buffs →
  // Headmaster's Charge (party member) (data/config.js, off by default) is a party member's; while it is on, this Use adds
  // nothing (WL.prepullReplaced below) and the staff counts its stats only.
  13937: { name: "Headmaster's Charge", slot: 'mainHand', prepull: { int: 20, duration: 900, cd: 600 } },
  // Round 333 (the raids' loot, Wowhead Forever 2026-12-10; user: "do the engine work") [A150]. Soulrip Staff (Hyjal Summit,
  // two-handed): "Chance on harmful spell cast to deal 82 to 114 Shadow damage to the target and drain 98 Mana. Deals 3 times
  // as much damage to Undead. (1s cooldown)". No rate is known: 2 a minute on cast time, at least 1.5 s, is a GUESS, as for
  // Lord Sakrasis' Scepter (the game files' rate of that kind; Blade of Eternal Darkness and Kindling Stave measured 1.8–1.85).
  // The drained mana is not counted (it is taken from the target; whether it reaches you is not known). about: a guess.
  278229: { name: 'Soulrip Staff', slot: 'mainHand', about: 3,
            proc: { kind: 'ppmCast', rollsRev: true, procsPerMin: 2, minCast: 1.5, icd: 1, min: 82, max: 114, school: 'shadow', vs: { undead: 3 } } },
  // Spell power against one kind of enemy (equip, like a trinket's; only with that Boss type in Fight & pets):
  278221: { name: 'Eventide Blade', slot: 'mainHand', equip: { sp: 26, vs: { undead: 1 } } },               // Hyjal Summit, main hand (12 → 26: Wowhead Forever tooltip 2026-12-25)
  278254: { name: 'Footwraps of the Fallen Watch', slot: 'feet', equip: { sp: 19, vs: { undead: 1 } } },   // Hyjal Summit
  278976: { name: 'Footpads of Final Judgment', slot: 'feet', equip: { sp: 30, vs: { humanoid: 1 } } },   // Barrow Deeps (round 362, its tooltip: +30 damage done to Humanoids by magical spells and effects)
  278504: { name: "Gharalis' Nightmare", slot: 'neck', equip: { sp: 30, vs: { undead: 1 } } },           // Hyjal Summit; + 51 attack power against Undead and Charm resistance do nothing here (23 / 42 → 30 / 51: tooltip 2026-12-25)
  // Round 374 (a player: Footpads of Final Judgment's extra damage to Humanoids is missing from its tooltip; the user: "not all
  // items have their extra type dmg implemented"): every other item whose Wowhead Forever tooltip has "Equip: Increases damage
  // done to <type> by magical spells and effects by up to N" (data/item-tips.js, 2026-12-20). A two-hander counts in the main hand.
  13249:  { name: 'Argent Crusader', slot: 'mainHand', equip: { sp: 11, vs: { undead: 1 } } },
  18346:  { name: 'Threadbare Trousers', slot: 'legs', equip: { sp: 23, vs: { undead: 1 } } },
  2169:   { name: 'Buzzer Blade', slot: 'mainHand', equip: { sp: 9, vs: { elemental: 1 } } },
  23084:  { name: 'Gloves of Undead Cleansing', slot: 'hands', equip: { sp: 18, vs: { undead: 1 } } },
  // Round 377 (Xn: "check if other items have additional effects we are not using"; Wowhead Forever tooltips, 2026-12-21):
  // Darlissa's Embrace's Demon line; Legwraps of Gathering Flame's +15, doubled "when you have not moved for 5 sec"; Blackthorne
  // Boots' crit against targets below 25% health (your spells' and item hits'; not your demon's: its crit follows your character
  // sheet's) — about: its rough worth in spell power for the item lists; Fang of the Forlorn's and Black Horn Necklace's zone
  // parts, which their item stats counted everywhere until then (tools/gen-items.js STATS_FIX).
  278964: { name: "Darlissa's Embrace", slot: 'chest', equip: { sp: 35, vs: { demon: 1 } } },
  278970: { name: 'Legwraps of Gathering Flame', slot: 'legs', equip: { sp: 15, still: 5 } },
  278203: { name: 'Moonwoven Leggings', slot: 'legs', equip: { sp: 7, night: 1 } },   // "+7 … This effect is doubled at Night"
  278501: { name: 'Blackthorne Boots', slot: 'feet', about: 15, equip: { critPct: 6, belowPct: 25 } },
  278223: { name: 'Fang of the Forlorn', slot: 'mainHand', equip: { sp: 6, zones: { snowy: 1 } } },
  279863: { name: 'Black Horn Necklace', slot: 'neck', equip: { sp: 4, zones: { city: 1 } } },
  279892: { name: 'Wisdom of Ursol', slot: 'back', equip: { mp5: 4, zones: { forest: 1 } } },   // round 383: "Restores 4 Mana per 5 sec in Forest and Grassland areas"
  278395: { name: 'Band of the Bound Wyrm', slot: 'finger', equip: { sp: 28, vs: { demon: 1 } } },       // 12 → 28 (Wowhead Forever tooltip 2026-12-25)
  278454: { name: 'Astralthorn Dagger', slot: 'mainHand', equip: { sp: 28, vs: { elemental: 1 } } },     // 14 → 28 (tooltip 2026-12-25)
  278541: { name: 'Vest of Unshackled Beasts', slot: 'chest', equip: { sp: 21, vs: { humanoid: 1 } } },  // 11 → 21 (tooltip 2026-12-25)
  279833: { name: "Courier's Clasp", slot: 'neck', equip: { sp: 10, vs: { humanoid: 1 } } },
  279835: { name: "Vine Pruner's Cloak", slot: 'back', equip: { sp: 5, vs: { elemental: 1 } } },
  279880: { name: 'Ancient Voodoo Pouch', slot: 'offHand', equip: { sp: 12, vs: { undead: 1 } } },
  286552: { name: "Sandcaster's Mantle", slot: 'shoulder', equip: { sp: 14, vs: { elemental: 1 } } },
  287035: { name: "Demon Worshipper's Necklace", slot: 'neck', equip: { sp: 11, vs: { demon: 1 } } },
  287037: { name: "Shaper's Robe", slot: 'chest', equip: { sp: 26, vs: { beast: 1 } } },
  4771:   { name: 'Harvest Cloak', slot: 'back', equip: { sp: 4, vs: { beast: 1 } } },
  278659: { name: 'Webwoven Sash', slot: 'waist', equip: { sp: 28, vs: { beast: 1 } } },                 // Barrow Deeps; the game's item data of 2026-12-14 (+28 against Beasts), not on the saved Wowhead tooltip
  6695:   { name: 'Stygian Bone Amulet', slot: 'neck', equip: { sp: 12, vs: { undead: 1 } } },
};
// Round 300: the pre-pull buffs of the worn items: [{ name, int, spi, sta }] (only while the gear builder is on).
WL.ITEM_FX[17067].use = JSON.parse(JSON.stringify(WL.ITEM_FX[13353].use));   // round 342: the Grimoire's Skeleton = Book of the Dead's
// Round 350 (user: "the headmaster's charge 20 int party buff does not stack with another headmaster's charge buff") [A136]:
// a raid buff with samePrepull (data/config.js: Headmaster's Charge (party member)) is the same buff as that item's own Use;
// while it is on, the worn item's Use adds nothing (the staff counts its stats only). The one place that decides it: every
// count of the pre-pull Use (the engine, the gear builder's sheet / summary / values, compare, Best combination, What should
// I get next?) goes through WL.prepullFx / WL.gearPrepull / WL.itemValueStats with the settings' buffs.
// → { item id: the buff } of the active ones (cfg: settings with .buffs; none without).
WL.prepullReplaced = function (cfg) {
  var B = cfg && cfg.buffs, o = {}; if (!B) return o;
  (WL.activeBuffs ? WL.activeBuffs(cfg) : Object.keys(B).map(function (k) { return B[k]; }).filter(function (b) { return b.on; }))
    .forEach(function (b) { if (b.samePrepull != null) o[b.samePrepull] = b; });
  return o;
};
WL.prepullFx = function (cfg) {
  var rep = WL.prepullReplaced(cfg);
  return WL.equippedItemFx(cfg).filter(function (x) { return x.fx.prepull && !rep[x.id]; }).map(function (x) {
    var p = x.fx.prepull; return { name: x.fx.name, int: p.int || 0, spi: p.spi || 0, sta: p.sta || 0 };
  });
};
// Their sums for a gear-builder state (on or off), and an item's stats with its own pre-pull buff (entry: a slot's entry or an
// item id): what the gear builder's stat-weight values use. cfg (round 350): the settings whose buffs may replace the Use
// (Headmaster's Charge (party member)); without it the Use always counts.
WL.gearPrepull = function (gb, cfg) {
  var o = { int: 0, spi: 0, sta: 0 };
  WL.prepullFx({ gearBuilder: Object.assign({}, gb, { on: true }), buffs: cfg && cfg.buffs }).forEach(function (p) { o.int += p.int; o.spi += p.spi; o.sta += p.sta; });
  return o;
};
// Round 390: the Spell Pierce, Spell Penetration and MP5 that worn items give only in a kind of area (Rune of Perfection, Enriched Seal,
// Darkspear Voodoo Seal, Wisdom of Ursol), while this fight is in it. The fights always counted them; the estimates left them out.
WL.PLACE_STATS = ['pierce', 'spellPen', 'mp5'];
WL.fxPlaceStats = function (fx, cfg, o) {
  o = o || { pierce: 0, spellPen: 0, mp5: 0 };
  if (fx && fx.equip && cfg && WL.fxHolds(cfg, fx.equip)) WL.PLACE_STATS.forEach(function (k) { o[k] += +fx.equip[k] || 0; });
  return o;
};
WL.gearPlaceStats = function (gb, cfg) {
  var c = { gearBuilder: Object.assign({}, gb, { on: true }) }, o = { pierce: 0, spellPen: 0, mp5: 0 };
  WL.equippedTrinkets(c).concat(WL.equippedItemFx(c).filter(function (x) { return !x.fx.use; })).forEach(function (x) { WL.fxPlaceStats(x.fx, cfg, o); });
  return o;
};
WL.itemValueStats = function (entry, stats, cfg) {
  var id = entry && typeof entry === 'object' ? (entry.id != null ? entry.id : entry.custom && entry.custom.id) : entry;
  var pf = id != null && (WL.TRINKET_FX[id] || WL.ITEM_FX[id]), pl = pf && pf.equip ? WL.fxPlaceStats(pf, cfg) : null;   // round 390
  if (pl && (pl.pierce || pl.spellPen || pl.mp5)) { stats = Object.assign({}, stats); WL.PLACE_STATS.forEach(function (k) { if (pl[k]) stats[k] = (+stats[k] || 0) + pl[k]; }); }
  var p = id != null && WL.ITEM_FX[id] && WL.ITEM_FX[id].prepull; if (!p || WL.prepullReplaced(cfg)[+id]) return stats || {};
  var o = Object.assign({}, stats); ['int', 'spi', 'sta'].forEach(function (k) { if (p[k]) o[k] = (+o[k] || 0) + p[k]; });
  return o;
};
// The gear builder's items with an effect here: [{ slot, id, fx }] (only while the builder is on). Round 265: an off hand
// counts only while the main hand is not a two-hander.
WL.equippedItemFx = function (cfg) {
  var gb = cfg && cfg.gearBuilder; if (!gb || !gb.on || !gb.slots) return [];
  var ohBlocked = WL.gearOffHandBlocked ? WL.gearOffHandBlocked(gb) : false;
  var out = [];
  Object.keys(WL.ITEM_FX).forEach(function (id) {
    var fx = WL.ITEM_FX[id];
    if (fx.slot === 'offHand' && ohBlocked) return;
    // Round 374: a ring (slot 'finger') counts in either ring slot, and twice when both wear it (as in the game).
    (fx.slot === 'finger' ? ['finger1', 'finger2'] : [fx.slot]).forEach(function (s) {
      var e = gb.slots[s], wid = e && (e.id != null ? e.id : e.custom && e.custom.id);
      if (wid != null && +wid === +id) out.push({ slot: s, id: +id, fx: fx });
    });
  });
  return out;
};
// Round 318 (user: "do all 4"; public evidence notes (Forever, 2026-09-27 … 11-25): health regeneration's HP5 ticks in combat)
// [A83]: the items of the gear lists with "Equip: Restores +N health per 5 sec." (their Forever tooltips, data/item-tips.js,
// 2026-11-23) — the item list (data/item-db.js) carries no HP5 stat. Only worn items count (the gear builder on); an off hand
// only while the main hand is not a two-hander. Besides them only Demon Armor gives HP5 (round 330, WL.DEMON_ARMOR below);
// Troll's Blood potions are not in the sim.
WL.ITEM_HP5 = { 6461: 10, 6910: 5, 7684: 9, 10659: 6, 11922: 8, 13217: 6, 17743: 11, 18353: 18, 18602: 12, 273039: 5, 273053: 8,
  275740: 9, 279853: 22, 284162: 29, 284668: 5, 285348: 8, 287028: 14, 287038: 18 };   // round 333: + Bark of the Scale; round 366 (its Wowhead Forever tooltip, 2026-12-18): Bark no longer has it (+33 vs Dragonkin instead, WL.TRINKET_FX)
WL.gearHp5 = function (cfg) {
  var gb = cfg && cfg.gearBuilder; if (!gb || !gb.on || !gb.slots) return 0;
  var ohBlocked = WL.gearOffHandBlocked ? WL.gearOffHandBlocked(gb) : false, n = 0;
  Object.keys(gb.slots).forEach(function (k) {
    var e = gb.slots[k], id = e && (e.id != null ? e.id : e.custom && e.custom.id);
    if (id != null && WL.ITEM_HP5[id] && !(k === 'offHand' && ohBlocked)) n += WL.ITEM_HP5[id];
  });
  return n;
};
// ---------- Demon Armor (round 330) [A141] ----------
// Round 330 (user: "implement the talents that haven't been implemented yet" → "do all": Demonic Aegis). Your own Demon Armor,
// level-60 rank (Wowhead Forever spell 11735, 1,580 mana, 30 min): "Protects the caster, increasing armor by 570, Shadow
// resistance by 15 and increases health regeneration by 15 health per 5 sec." (ranks 706 / 1086 / 11733 / 11734 give
// 210 / 300 / 390 / 480 armor; Demon Skin, levels 1–10, is replaced by it). Kept up all fight (cast before the pull) while
// Fight & pets → "Demon Armor" (fight.demonArmor) is on. Demonic Aegis multiplies all three by 1.15 / 1.30. Only the health
// regeneration does something here: its HP5 ticks in combat like an item's (public evidence notes, Forever, 2026-11-19 …
// 11-25: level-60 Warlocks regenerate Demon Armor's 15 × 0.404 a tick; 18.5–19.5 HP5 with Demonic Aegis 2/2, the sim takes
// the talent's × 1.30 = 19.5). Armor and Shadow resistance are listed only: the boss does not hit you.
WL.DEMON_ARMOR = { id: 11735, name: 'Demon Armor', hp5: 15, armor: 570, shadowRes: 15, mana: 1580, durationS: 1800,
  text: 'Protects the caster, increasing armor by 570, Shadow resistance by 15 and increases health regeneration by 15 health per 5 sec. for 30 min.' };
// { mult, aegis (rank), hp5, armor, shadowRes } of your Demon Armor with this build's Demonic Aegis, or null when it is off.
WL.demonArmorOf = function (cfg, build) {
  if (cfg && cfg.fight && cfg.fight.demonArmor === false) return null;
  var D = WL.DEMON_ARMOR, rk = (build && build.talents && build.talents.demonicAegis) || 0;
  var mult = 1 + (rk && WL.talentValue ? WL.talentValue(build, 'demonicAegis', 'effectPct') : 0) / 100;
  return { mult: mult, aegis: rk, hp5: D.hp5 * mult, armor: D.armor * mult, shadowRes: D.shadowRes * mult };
};
// ---------- /Demon Armor ----------
// What an item's effect does, for the gear builder.
WL.itemFxText = function (fx, cfg) {   // cfg (round 342): for the note of a summon (Count item summons on or off)
  var p = fx.proc, u = fx.use, pp = fx.prepull, cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  if (pp) {
    // Round 350: with the same buff from a party member on (Buffs), the item's Use adds nothing.
    var ppId = Object.keys(WL.ITEM_FX).filter(function (id) { return WL.ITEM_FX[id] === fx; })[0], ppRep = ppId != null && WL.prepullReplaced(cfg)[+ppId];
    return 'Use: ' + [['int', 'Intellect'], ['spi', 'Spirit'], ['sta', 'Stamina']].filter(function (k) { return pp[k[0]]; }).map(function (k) { return '+' + pp[k[0]] + ' ' + k[1]; }).join(', ') +
      ' for ' + pp.duration / 60 + ' min (' + pp.cd / 60 + ' min cooldown): used before the pull, up the whole fight, stacks with your buffs and elixirs' +   // round 300
      (ppRep ? ' — but not with the same buff from ' + ppRep.name + ', which is on (Buffs): your own Use adds nothing' : '');
  }
  var vs = function (o) { return o.vs ? ', ×' + o.vs[Object.keys(o.vs)[0]] + ' against ' + Object.keys(o.vs).map(function (k) { var b = WL.BOSS_TYPES.filter(function (y) { return y.key === k; })[0]; return b ? b.name : k; }).join(' / ') : ''; };
  if (fx.equip && fx.equip.critPct) return 'Equip: +' + fx.equip.critPct + '% crit with your spells while the boss is below ' + fx.equip.belowPct + '% health';   // round 377
  if (fx.equip) { var q = fx.equip; return 'Equip: +' + (q.mp5 ? q.mp5 + ' mana per 5 s' : q.sp + ' spell power') + (q.still ? ' while you have not moved for ' + q.still + ' s (always, unless you set movement in Fight & pets)' : '') + (q.zones ? ' in ' + Object.keys(q.zones).map(function (k) { var z = WL.ZONE_TYPES.filter(function (y) { return y.key === k; })[0]; return z ? z.name : k; }).join(' / ') + ' areas (only with that Zone in Fight & pets)' : '') + (q.night ? ' at night (only with Time of day Night in Fight & pets)' : '') + (q.vs ? ' against ' + Object.keys(q.vs).map(function (k) { var b = WL.BOSS_TYPES.filter(function (y) { return y.key === k; })[0]; return b ? b.name : k; }).join(' / ') + ' (only with that Boss type in Fight & pets)' : ''); }   // round 333 [A150]
  if (u && u.kind === 'melee') return 'Use: a fighter for ' + u.duration + ' s (' + (u.cd >= 60 ? u.cd / 60 + ' min' : u.cd + ' s') + ' cooldown, once a fight): a swing every ' + u.every + ' s from ' + u.first +
    ' s after the use, ' + u.min + '–' + u.max + ' ' + cap(u.school) + ' damage less the boss\'s armor; its own attack table (' + u.missPct + '% miss, ' + u.dodgePct + '% dodge, ' + u.glancePct + '% glancing at ' +
    u.glanceDmgPct + '%, no crit) — not your demon (no Demonic Brand, no demon buffs)' + (u.summon ? '. ' + WL.itemSummonNote(fx, cfg) : '');   // round 342
  if (u) {                                                               // round 390: the other uses, as a trinket's
    var ucd = ' (' + (u.cd >= 60 ? u.cd / 60 + ' min' : u.cd + ' s') + ' cooldown)', hit = (u.min === u.max ? u.min : u.min + '–' + u.max) + ' ' + WL.schoolName(u.school) + ' damage';
    return 'Use: ' + (u.kind === 'mana' ? '+' + u.amount + ' mana, used when that much is missing' : u.kind === 'costRed' ? 'your spells cost ' + u.amount + ' less mana for ' + u.duration + ' s'
      : u.kind === 'spi' ? '+' + u.spi + ' Spirit for ' + u.duration + ' s' : u.kind === 'dmgOver' ? hit + ' every ' + u.every + ' s, ' + u.shots + ' times' : hit) +
      (u.range != null ? ', only within ' + u.range + ' yd of the boss (Distance, Fight & pets)' : '') + ucd;
  }
  return (p.chancePct ? p.chancePct + '% chance: ' : p.procsPerMin + ' a minute on your cast time (at least ' + p.minCast + ' s; Rain of Fire\'s cast on ' + WL.AREA_CAST_S + ' s): ') + (p.min === p.max ? p.min : p.min + '–' + p.max) + ' ' +
    WL.schoolName(p.school) + ' damage' + (p.ticks ? ' every ' + p.every + ' s for ' + p.ticks * p.every + ' s' : '') + (p.mana ? ' and ' + p.mana + ' mana' : '') + vs(p) + ', on any landed spell you cast at an enemy (not on DoT ticks)' +
    (p.areaCastPerTarget ? '; Rain of Fire\'s cast rolls on each enemy in its area, its pulses never; one proc per cast' : '');
};

// The trinkets in the gear builder's trinket slots that have an effect here: [{ slot, id, fx }]. Round 265: then the other
// worn items with an on-use effect (WL.ITEM_FX use: Book of the Dead), slot = their slot ('offHand').
WL.equippedTrinkets = function (cfg) {
  var gb = cfg && cfg.gearBuilder; if (!gb || !gb.on || !gb.slots) return [];
  return ['trinket1', 'trinket2'].map(function (slot) {
    var e = gb.slots[slot], id = e && (e.id != null ? e.id : e.custom && e.custom.id);
    return id != null && WL.TRINKET_FX[id] ? { slot: slot, id: +id, fx: WL.TRINKET_FX[id] } : null;
  }).filter(Boolean).concat(WL.equippedItemFx(cfg).filter(function (x) { return x.fx.use; }));
};
// Round 342 (user: "calculate the dps without the pet but add a note to it saying how much the pet would add"; picked "Off by
// default, can turn on"): an on-use that summons a creature (use.summon) is only used with cfg.itemSummons on. Off (the
// default; a config without the setting too): the item brings its stats and other effects, never its creature. cfg.itemSummons
// (data/config.js).
WL.itemSummonsOn = function (cfg) { return !!(cfg && cfg.itemSummons); };
WL.itemSummonOff = function (cfg, u) { return !!(u && u.summon) && !WL.itemSummonsOn(cfg); };
// The rough spell-power worth of a worn item's effect for the item lists (WL.ITEM_FX about): 0 for a summon that is off.
WL.itemFxAbout = function (fx, cfg) { return !fx ? 0 : WL.itemSummonOff(cfg, fx.use) ? 0 : fx.about || 0; };
// What the creature adds, measured (round 342: on against off, paired, 20 × 1,000 fights of 3 min, Orc; the Phase 1 BiS and
// Realistic / Max lists that wear Book of the Dead, the trinkets in place of the Phase 1 lists' second trinket; MECHANICS.md),
// for the items' notes, by item name: DPS in a fight in which it is used once.
WL.ITEM_SUMMON_DPS = { 'Book of the Dead': 12, 'Ancient Cornerstone Grimoire': 12, "Zarla's Snack Pouch": 6, 'Cannonball Runner': 7 };   // Skeleton +12.0 to +12.4 by list (Shadow Demo, Wrack DS); whelp +5.7 / +6.2 (Shadow / Fire Demo); cannon +6.6 (not against Undead)
WL.itemSummonNote = function (fx, cfg) {
  var u = fx && fx.use; if (!u || !u.summon) return '';
  var d = WL.ITEM_SUMMON_DPS[fx.name], add = d ? 'about +' + d + ' DPS in a 3 min fight' : '';
  return WL.itemSummonsOn(cfg) ? 'Its ' + u.summon + ' is counted (Count item summons is on, Fight & pets → Options)' + (add ? ': ' + add : '') + '.'
    : 'Its ' + u.summon + ' is not counted (Count item summons, Fight & pets → Options, is off by default: you often cannot use it)' +
      (add ? '; it would add ' + add : '') + '. Its stats count either way.';
};
// A rough spell-power worth of an effect (its spell power × the part of the time it is up), for sorting the item list.
// Round 209: with the fight's boss type and zone (cfg), an equip effect that holds counts in full, a proc of 100% too.
WL.trinketSpWorth = function (fx, cfg) {
  if (fx && fx.equip) return !WL.fxHolds(cfg, fx.equip) ? 0 : fx.equip.critPct ? fx.about || 0 : (fx.equip.sp || 0) * (fx.equip.still ? WL.stillShare(cfg, fx.equip.still) : 1);   // round 377: crit below a health share (about), standing still
  var p = fx && fx.proc; if (p && p.kind === 'sp') return p.sp * WL.fxMult(cfg, p) * (p.icd ? Math.min(1, p.duration / p.icd) : Math.min(1, p.chancePct / 100 * 4));   // about 4 casts per 10 s; with an internal cooldown: up duration / icd
  var u = fx && fx.use; if (!u || !u.cd) return 0;
  if (u.kind === 'sp') return u.sp * WL.fxMult(cfg, u) * u.duration / u.cd;
  if (u.kind === 'spDecay') return (u.sp - u.per * 4) * u.duration / u.cd;          // about 8 casts in 20 s
  if (u.kind === 'spStack') return u.per * 2.5 * 8 / u.cd;
  return 0;
};
