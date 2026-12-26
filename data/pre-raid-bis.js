// Pre-raid best-in-slot lists, Phase 1 (round 211). User (round 210): "find the best phase 1 gear setup for every build …
// give me the top 3 for every slot for every build and i will pick. the reason is that i want to build a pre-raid bis list
// but it has to be realistic so sometimes difficult reputation grinds give you good items but i want to leave them out.
// it's gonna be a case by case basis". The user's picks from the picking page (https://claude.ai/artifact/7DkzkEpdnzt1gyKVho8rYB,
// saved 2026-11-14): gear search over every Phase 1 item not from a raid, top 3 (+ 5 more) per slot, then picked by hand;
// the neck (Orb of the Darkmoon) typed in by the user for every build.
// The gear builder offers each list under its saved gear sets ("Pre-raid BiS · build"): its items and its enchants
// (WL.preRaidBisEnchants, the off hand's too, 2026-12-10; was the list's weapon enchant only, your other enchants stayed, round 252).
// Format: build key → { gear slot key: item id (data/item-db.js) }.
// Round 251 (user: "change the bis weapon for every build to https://www.wowhead.com/forever/item=18534/rod-of-the-ogre-magi
// with 65 spellpower enchant. make that fix in the bis list and the sim. have the upgrade still be ironbark, remove the
// enchant remark on it. make the alternative the next best staff … basically we're dropping all 1 handers from the list.
// adjust the gear in the sim accordingly"); then, on the staff fights (every Phase 1 non-raid staff with +65 Spell Power):
// "ironbark should be the upgrade for every build. make the actual equipped item whatever the 2nd best after ironbark is. if
// it is headmasters then make that one equipped and put ogre magi as the alternative. if ogre magi is better than equip that
// and make whatever comes next the alternative". So every build wields a staff (no off hand) with +65 Spell Power (7662):
// Headmaster's Charge — Elemental Mage Staff for Incinerate DS, the clear 2nd there (+0.8 DPS over Headmaster's Charge,
// 8 seeds × 4,000, paired SE 0.13); was Witchblade / Blade of the New Moon + an off hand. Round 302 (user): Incinerate DS wields
// Headmaster's Charge too — its Use (+20 Intellect the whole fight, round 300) counts now, so it is the 2nd best staff there as well.
// 2026-12-15 (round 361): with round 358's Spell Pierce hit (binary spells +1/6% hit per point beyond the target's resistance)
// Elemental Mage Staff (8 Spell Pierce) is ahead of Headmaster's Charge again on Incinerate DS (round 302's staff list, 20,000 paired
// fights: Headmaster's Charge −1.84 ± 0.16 DPS; BiS page 2026-12-15: Elemental −1.27, Headmaster −5.02 against the list's Sageblade).
// The Realistic lists wield Sageblade + an off hand since 2026-12-10, so no list changes.
// Round 259 (user: the page's ▼ alternatives with a "+" DPS — "why isn't it listed as bis then?"): every pair of the blue rings
// (Songstone of Ironforge, Don Mauricio's Band of Domination, Maiden's Circle, Channeler's Ring) in every build, legs, waist and
// staffs, paired fights (30 × 1,000, the close ones 100 × 1,000, page defaults). Songstone of Ironforge was the weakest blue ring
// in four builds: Shadow Demo Don Mauricio's + Channeler's, Fire Demo and Incinerate Pandemic Maiden's Circle + Channeler's,
// Wrack DS Channeler's + Don Mauricio's; Incinerate DS keeps Songstone + Channeler's (every other pair loses 0.9 … 6.9 DPS) and
// wears Deathmist Leggings. Round 216's "put the songstone always in the top slot" placed the ring; where it is worn, it still is.
// Round 312 (user: "for the builds where band of wizardry is bis, use it as bis instead of an upgrade. it being hard to get isn't
// an excuse anymore and leggings of torment are equipped as well despite being the same boss"): Rune Band of Wizardry (Lord
// Valthalak) is the main top ring of four builds, next to Channeler's Ring (paired fights against the pair before: Shadow Demo
// +3.2 ± 0.4, Fire Demo +4.2, Incinerate Pandemic +3.5, Incinerate DS +4.2 DPS); Wrack DS keeps its rings (it isn't ahead there).
// No Realistic list wears Songstone of Ironforge any more.
// Round 321 (user: "sandworm skin gloves are in the game btw" → "go max power and yes rerun"): Sandworm Skin Gloves (20716,
// Phase 1 now) replace Hands of Power in the four lists that wore it (paired fights, 20 × 1,000: +0.75 … +1.32 DPS); Wrack DS
// keeps Felcloth Gloves (the Sandworm gloves −3.41 there).
window.WL = window.WL || {};
WL.PRE_RAID_BIS_PHASE = 1;
WL.PRE_RAID_BIS = {
  demo_pact_succ_sb: { // Demonology – Pact, Succubus out, Shadow Bolt
    head: 22267,        // Spellweaver's Turban
    neck: 22403,        // Nacreous Shell Necklace (round 216: all blue, was Orb of the Darkmoon)
    shoulder: 19050,    // Mantle of the Timbermaw
    back: 272411,       // Arcanoweave Cloak
    chest: 280057,      // Robes of Dark Summons (round 216: closest blue, was Robe of the Void)
    wrist: 13409,       // Tearfall Bracers of Shadow Wrath (round 220, user: "those bracers can roll up to 22. put them on the bis list"; +22 Shadow, +2.0 DPS over Sublime Wristguards)
    hands: 20716,       // Sandworm Skin Gloves (round 321, user: "sandworm skin gloves are in the game btw" → "yes rerun"; +0.75 ± 0.15 DPS over Hands of Power, 20 × 1,000 paired fights; was Hands of Power)
    waist: 11662,       // Ban'thok Sash
    legs: 22342,        // Leggings of Torment (round 240, user: "have torment be the default for shadow demo since it's an upgrade and skyshroud be the alternative"; was Skyshroud Leggings)
    feet: 11822,        // Omnicast Boots
    finger1: 22339,     // Rune Band of Wizardry (round 312 (user): Rune Band of Wizardry is the main ring now; +3.2 ± 0.4 DPS over Don Mauricio's Band of Domination, the round 259 pick)
    finger2: 272406,    // Channeler's Ring (round 216, user; was Blessed Band of Light)
    trinket1: 18467,    // Royal Seal of Eldre'Thalas
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 22383,    // Sageblade (2026-12-10, user: "30 sp can be enchanted on everyone it now becomes an option for pre raid bis" → "Best 1H setup": +24.2 ± 0.4 DPS over Headmaster's Charge with +65 Spell Power, 10 × 1,000 paired fights; was Headmaster's Charge, round 251: no one-handers)
    offHand: 19315,     // Therazane's Touch (round 342, Xn: item summons off by default: "calculate the dps without the pet"): +5.6 ± 0.2 DPS over Book of the Dead without its Skeleton
    ranged: 13938,      // Bonecreeper Stylus
  },
  demo_pact_fire: { // Demonology – Pact, Imp out, Fire
    head: 22267,        // Spellweaver's Turban
    neck: 22403,        // Nacreous Shell Necklace (round 216: all blue, was Orb of the Darkmoon)
    shoulder: 19050,    // Mantle of the Timbermaw
    back: 272411,       // Arcanoweave Cloak
    chest: 280057,      // Robes of Dark Summons (round 216: closest blue, was Robe of the Void)
    wrist: 18497,       // Sublime Wristguards
    hands: 20716,       // Sandworm Skin Gloves (round 321, user: "sandworm skin gloves are in the game btw" → "yes rerun"; +1.32 ± 0.08 DPS over Hands of Power, 20 × 1,000 paired fights; was Hands of Power, round 216: all blue, was Deathmist Wraps)
    waist: 11662,       // Ban'thok Sash
    legs: 13170,        // Skyshroud Leggings
    feet: 11822,        // Omnicast Boots
    finger1: 22339,     // Rune Band of Wizardry (round 312 (user): Rune Band of Wizardry is the main ring now; +4.2 DPS over Maiden's Circle, the round 259 pick)
    finger2: 272406,    // Channeler's Ring (round 216, user; was Blessed Band of Light)
    trinket1: 18467,    // Royal Seal of Eldre'Thalas
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 22383,    // Sageblade (2026-12-10, user: "30 sp can be enchanted on everyone it now becomes an option for pre raid bis" → "Best 1H setup": +4.8 ± 0.2 DPS over Headmaster's Charge with +65 Spell Power, 10 × 1,000 paired fights; was Headmaster's Charge, round 251: no one-handers)
    offHand: 19315,     // Therazane's Touch (2026-12-10, with Sageblade)
    ranged: 13938,      // Bonecreeper Stylus
  },
  destro_incin_succ: { // Destruction – Incinerate, Succubus out
    head: 22267,        // Spellweaver's Turban
    neck: 22403,        // Nacreous Shell Necklace (round 216: all blue, was Orb of the Darkmoon)
    shoulder: 19050,    // Mantle of the Timbermaw
    back: 272411,       // Arcanoweave Cloak
    chest: 280057,      // Robes of Dark Summons (round 216: closest blue, was Robe of the Void)
    wrist: 18497,       // Sublime Wristguards
    hands: 20716,       // Sandworm Skin Gloves (round 321, user: "sandworm skin gloves are in the game btw" → "yes rerun"; +0.91 ± 0.14 DPS over Hands of Power, 20 × 1,000 paired fights; was Hands of Power, round 216: all blue, was Deathmist Wraps)
    waist: 11662,       // Ban'thok Sash
    legs: 13170,        // Skyshroud Leggings
    feet: 11822,        // Omnicast Boots
    finger1: 22339,     // Rune Band of Wizardry (round 312 (user): Rune Band of Wizardry is the main ring now; +3.5 DPS over Maiden's Circle, the round 259 pick)
    finger2: 272406,    // Channeler's Ring (round 216, user; was Blessed Band of Light)
    trinket1: 18467,    // Royal Seal of Eldre'Thalas
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 22383,    // Sageblade (2026-12-10, user: "30 sp can be enchanted on everyone it now becomes an option for pre raid bis" → "Best 1H setup": +4.0 ± 0.3 DPS over Headmaster's Charge with +65 Spell Power, 10 × 1,000 paired fights; was Headmaster's Charge, round 251: no one-handers)
    offHand: 19315,     // Therazane's Touch (2026-12-10, with Sageblade)
    ranged: 13938,      // Bonecreeper Stylus
  },
  destro_incin_ds: { // Destruction – Incinerate, Succubus sacrificed
    head: 22267,        // Spellweaver's Turban
    neck: 22403,        // Nacreous Shell Necklace (round 216: all blue, was Orb of the Darkmoon)
    shoulder: 19050,    // Mantle of the Timbermaw
    back: 272411,       // Arcanoweave Cloak
    chest: 280057,      // Robes of Dark Summons (round 216: closest blue, was Robe of the Void)
    wrist: 18497,       // Sublime Wristguards
    hands: 20716,       // Sandworm Skin Gloves (round 321, user: "sandworm skin gloves are in the game btw" → "yes rerun"; +0.90 ± 0.11 DPS over Hands of Power, 20 × 1,000 paired fights; was Hands of Power, round 216: all blue, was Deathmist Wraps)
    waist: 11662,       // Ban'thok Sash
    legs: 13170,        // Skyshroud Leggings (round 263, user: "yes" to Skyshroud as the main again: with the 8/11/32 talents it ties Deathmist Leggings, +0.17 ± 0.12, 30 × 1,000, and is far easier to get; round 259 had Deathmist +0.31 ± 0.07 on the old talents)
    feet: 11822,        // Omnicast Boots
    finger1: 22339,     // Rune Band of Wizardry (round 312 (user): Rune Band of Wizardry is the main ring now; +4.2 DPS over Songstone of Ironforge, round 216's "put the songstone always in the top slot")
    finger2: 272406,    // Channeler's Ring (round 216, user; was Blessed Band of Light)
    trinket1: 18467,    // Royal Seal of Eldre'Thalas
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 22383,    // Sageblade (2026-12-10, user: "30 sp can be enchanted on everyone it now becomes an option for pre raid bis" → "Best 1H setup": +5.4 ± 0.3 DPS over Headmaster's Charge with +65 Spell Power, 10 × 1,000 paired fights; was Headmaster's Charge, round 251: no one-handers)
    offHand: 19315,     // Therazane's Touch (2026-12-10, with Sageblade)
    ranged: 13938,      // Bonecreeper Stylus
  },
  wrack_ds: { // Wrack DS – Affliction (Wrack), Imp sacrificed
    head: 22267,        // Spellweaver's Turban (round 211, user: "change wrack ds to turban as well"; was Bad Hat)
    neck: 22403,        // Nacreous Shell Necklace (round 216: all blue; user: "keep vectus as the upgrade and nacreous as main")
    shoulder: 19050,    // Mantle of the Timbermaw
    back: 272411,       // Arcanoweave Cloak
    chest: 14136,       // Robe of Winter Night (round 216: closest blue for Wrack DS, was Robe of the Void)
    wrist: 13409,       // Tearfall Bracers of Shadow Wrath (round 220, user: "those bracers can roll up to 22. put them on the bis list"; +22 Shadow, +0.8 DPS over Flameweave Cuffs of Shadow Wrath +21, round 217's pick)
    hands: 18407,       // Felcloth Gloves
    waist: 10255,       // Master's Belt of Shadow Wrath (round 218, user: "yes make the belt main for wrack, waistcord as alternative"; +30 Shadow, +6.5 DPS over Black Waistcord, 4 seeds x 4000)
    legs: 22342,        // Leggings of Torment (round 217, user: "swap wrack main to leggings of torment and the alternative to skyshroud"; +4.4 DPS, 4 seeds x 4000)
    feet: 10247,        // Master's Boots of Shadow Wrath (round 218, user: "use shadow wrath for wrack and have omnicast as the alternative"; +30 Shadow, +4.9 DPS over Omnicast Boots, 4 seeds x 4000)
    finger1: 272406,    // Channeler's Ring (round 259, every pair of the blue rings: Channeler's Ring + Don Mauricio's +0.80 ± 0.05 DPS over Songstone of Ironforge + Don Mauricio's, 100 × 1,000 paired fights; was Songstone of Ironforge)
    finger2: 22433,     // Don Mauricio's Band of Domination
    trinket1: 18467,    // Royal Seal of Eldre'Thalas
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 22383,    // Sageblade (2026-12-10, user: "30 sp can be enchanted on everyone it now becomes an option for pre raid bis" → "Best 1H setup": +7.5 ± 0.4 DPS over Headmaster's Charge with +65 Spell Power, 10 × 1,000 paired fights; was Headmaster's Charge, round 251: no one-handers)
    offHand: 19309,     // Tome of Shadow Force (round 342, Xn: item summons off by default: "calculate the dps without the pet"): +7.4 ± 0.1 DPS over Book of the Dead without its Skeleton
    ranged: 13396,      // Skul's Ghastly Touch
  },
};

// Round 213 (user: "have the gear builder also use the p1 enchants. head is 8sp, neck is 6sp, chest is 3 stats, wrist suggest
// something, i dont remember what's available. weapon revelation, gloves haste, pants 8sp, boots speed"): the enchants of every
// list (the same for each build). Enchant ids of data/item-db.js WL.ENCHANTS; the boots' run speed has no stat and no effect
// in the sim, so it is a named entry only. Wrist: +6 spell damage (8209) — my pick (the Phase 1 82xx set of the neck and
// Revelation; +7 Intellect is the classic alternative). Phases of all enchants: data/enchant-phases.js.
// Enchant Boots - Speed (enchant 8737, Enchanting 280): run speed +8% in Forever (Minor Speed, 911: +4%). No stat, so it is not in
// data/item-db.js; a named entry. Round 400 (2026-12-26): the boots of the Realistic and the Phase 1 lists.
WL.SPEED_BOOTS = { custom: { name: 'Speed', stats: {}, text: 'Movement speed +8% (no effect in the sim).' } };
WL.PRE_RAID_BIS_ENCHANTS = {
  head: 2544,         // Arcanum of Focus: +8 spell damage and healing
  neck: 8218,         // +6 Spell Power
  chest: 8492,        // Mystic Rugged Armor Kit: Spell Power +6 and Armor +40 (round 214, user; replaces the enchant)
  wrist: 7665,        // +16 Spell Power (round 214, user)
  hands: 931,         // Haste +1% (casting speed)
  legs: 2544,         // Arcanum of Focus: +8 spell damage and healing
  feet: WL.SPEED_BOOTS,   // Speed (round 400, user: "swap the boots enchant in the pre bis list from minor speed to speed")
  mainHand: 2504,     // Spell Power +30 (2026-12-10: Phase 1 since the raid release, every list wields Sageblade; was +65 Spell Power 7662 on a staff, round 251)
  offHand: 7661,      // +6 Intellect and +5 Spirit (2026-12-10, the off hand of every list)
};
// Round 214 (user: "use mystic rugged armor kits for the available slots … except boots. use 16 spell power on bracers" →
// "it replaces the enchant. calculate if it's better than the haste. for legs keep 8 spellpower. for boots keep speed"):
// chest kit and +16 bracers above for every build; gloves per build — kit (+6 Spell Power) or Haste +1%, whichever simmed
// higher on that build's list (page defaults, 4 seeds × 5000 fights, kit − haste: Shadow Demo −1.7, Fire Demo +6.2,
// Incinerate −0.7, Incinerate DS −4.2, Wrack DS +2.4).
WL.PRE_RAID_BIS_ENCHANTS_BY_BUILD = {
  // Shadow Demo: Spell Power +30 like the others since round 387 (+8.1 ± 0.1 DPS over Revelation, 10 × 1,000 paired fights: its Rank 2
  // Shadow Bolt never triggers Revelation); Revelation 8217 from 2026-12-10 to round 386.
  demo_pact_fire: { hands: 8492 },
  // Round 247 had Wrack DS's one-hander on Intellect +22 (2568); round 251: every build's staff wore +65 Spell Power; 2026-12-10: Sageblade with +30.
  wrack_ds: { hands: 8492 },
  demo_pact_succ_sb: { head: 2543, legs: 2543 },   // round 401
  destro_incin_succ: { head: 2543 },   // round 401
};
WL.preRaidBisEnchants = function (buildKey) {
  var r = {}, o = WL.PRE_RAID_BIS_ENCHANTS_BY_BUILD[buildKey] || {};
  Object.keys(WL.PRE_RAID_BIS_ENCHANTS).forEach(function (s) { r[s] = WL.PRE_RAID_BIS_ENCHANTS[s]; });
  Object.keys(o).forEach(function (s) { r[s] = o[s]; });
  return r;
};

// ---- Max Pre-BiS (round 248) ----
// Round 248 (user: "add a gear preset to realistic pre-bis and custom, called Max Pre-BiS. that gear set should have the best
// pieces equipped from the bis list with the best enchants etc. basically the maximum power available right now, regardless of
// reputation or money constraints"): per build the strongest Phase 1 list. Made by private/bis-page-style real fights (page
// defaults, each build's default race): the Realistic list with every ▲ upgrade of the pre-raid page, then slot by slot every
// Phase 1 piece not from a raid and wearable by the Horde (reputation, crafting, PvP rank, cost: all allowed; the items the user
// took out stay out — the Demonheart pieces too, user: "they will be part of the next bis list later"), item-set combinations
// and every Phase 1 enchant of the slot, repeated until no slot improves. Screened with 2 seeds × 1,000 fights, a change kept
// only when 4 seeds × 3,000 fights had it ahead by more than 0.5 DPS (and 1.5 standard errors). No gems in Phase 1.
// tools/gen-pre-bis.js → data/pre-bis-gear.js WL.MAX_BIS_GEAR; the quick setup's "Max Pre-BiS" (cfg.gearMode 'maxBis').
// Round 251 (user: "basically we're dropping all 1 handers from the list"): no one-hander here either — every build wields
// Ironbark Staff with +65 Spell Power (Ironbark vs Rod of the Ogre Magi in each Max list: +15.6 … +20.1 DPS, 4 seeds × 3,000).
// Round 258 (Zarla's Snack Pouch from a player's combat log: 4 Fireballs of 213–254, about 60% less damage): the trinkets rerun —
// every pool trinket in each trinket slot (4 × 1,000 fights), the best 5 at 30 × 1,000, the close ones at 100 × 1,000 (paired).
// Shadow Demo and Incinerate Pandemic drop the pouch (Eye of the Beast + Weakness Analyzer); the other three keep it.
// Round 296 (user: "check what the bis list actually lists as the best items and change the max bis to that. maybe something has
// changed since then but we havent changed it in the sim?"): the BiS page's best measured item of each slot against these lists,
// each difference measured inside the Max list (20–60 × 1,000 paired fights). Changed: Shadow Demo's hands, Incinerate Pandemic's
// legs, Wrack DS's hands, legs and first trinket (ties, together +0.1 ± 0.1 DPS: the page's highest measured item). Kept against the page: Incinerate Pandemic's Eye of the Beast (the page
// leads with Zarla's Snack Pouch, +0.5 in the Realistic list, −1.5 ± 0.1 here). The other slots are the page's best already.
WL.MAX_PRE_RAID_BIS = {
  demo_pact_succ_sb: { // Demonology – Pact, Succubus out, Shadow Bolt
    head: 22267,        // Spellweaver's Turban
    neck: 22403,        // Nacreous Shell Necklace
    shoulder: 19050,    // Mantle of the Timbermaw
    back: 272411,       // Arcanoweave Cloak
    chest: 14153,       // Robe of the Void (▲ upgrade of the pre-raid page)
    wrist: 19595,       // Dryad's Wrist Bindings (▲ upgrade of the pre-raid page)
    hands: 14146,       // Gloves of Spell Mastery (round 296: +3.5 ± 0.2 DPS over Deathmist Wraps, the ▲ upgrade of the pre-raid page since round 292; was Deathmist Wraps)
    waist: 18405,       // Belt of the Archmage (▲ upgrade of the pre-raid page)
    legs: 22342,        // Leggings of Torment
    feet: 10247,        // Master's Boots of Shadow Wrath (search: +2.6 DPS over Omnicast Boots)
    finger1: 22339,     // Rune Band of Wizardry (▲ upgrade of the pre-raid page)
    finger2: 272406,    // Channeler's Ring
    trinket1: 18467,    // Royal Seal of Eldre'Thalas (round 342, Xn: item summons off by default: "calculate the dps without the pet")
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 20220,    // Ironbark Staff (round 342, Xn: item summons off by default: "calculate the dps without the pet"): with Royal Seal, +5.5 ± 0.3 DPS over Sageblade + Book of the Dead without its Skeleton
    ranged: 13938,      // Bonecreeper Stylus
  },
  demo_pact_fire: { // Demonology – Pact, Imp out, Fire
    head: 22267,        // Spellweaver's Turban
    neck: 22403,        // Nacreous Shell Necklace
    shoulder: 19050,    // Mantle of the Timbermaw
    back: 272411,       // Arcanoweave Cloak
    chest: 14153,       // Robe of the Void (▲ upgrade of the pre-raid page)
    wrist: 19595,       // Dryad's Wrist Bindings (▲ upgrade of the pre-raid page)
    hands: 226911,      // Deathmist Wraps (▲ upgrade of the pre-raid page)
    waist: 18405,       // Belt of the Archmage (▲ upgrade of the pre-raid page)
    legs: 22747,        // Outrider's Silk Leggings (search: +0.8 DPS over Skyshroud Leggings)
    feet: 11822,        // Omnicast Boots
    finger1: 22339,     // Rune Band of Wizardry (▲ upgrade of the pre-raid page)
    finger2: 272406,    // Channeler's Ring
    trinket1: 18467,    // Royal Seal of Eldre'Thalas (round 342, Xn: item summons off by default: "calculate the dps without the pet"): +5.3 DPS over Zarla's Snack Pouch without its Whelp
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 272603,   // Premier High Warlord's War Staff (round 379, Xn: "yes to all three"): +6.2 ± 0.1 DPS over Ironbark Staff, 16 × 1,000 paired fights
    ranged: 13938,      // Bonecreeper Stylus
  },
  destro_incin_succ: { // Destruction – Incinerate, Succubus out
    head: 22267,        // Spellweaver's Turban
    neck: 22403,        // Nacreous Shell Necklace
    shoulder: 19050,    // Mantle of the Timbermaw
    back: 272411,       // Arcanoweave Cloak
    chest: 14153,       // Robe of the Void (▲ upgrade of the pre-raid page)
    wrist: 19595,       // Dryad's Wrist Bindings (▲ upgrade of the pre-raid page)
    hands: 14146,       // Gloves of Spell Mastery (search: +2.4 DPS over Deathmist Wraps)
    waist: 18405,       // Belt of the Archmage (▲ upgrade of the pre-raid page)
    legs: 22747,        // Outrider's Silk Leggings (round 296: +1.4 ± 0.1 DPS over Skyshroud Leggings, the ▲ upgrade of the pre-raid page; was Skyshroud Leggings)
    feet: 11822,        // Omnicast Boots
    finger1: 22339,     // Rune Band of Wizardry (▲ upgrade of the pre-raid page)
    finger2: 272406,    // Channeler's Ring
    trinket1: 13968,    // Eye of the Beast (search: +0.7 DPS over Weakness Analyzer)
    trinket2: 272438,   // Weakness Analyzer (round 258, Zarla's Snack Pouch from a combat log: +1.5 ± 0.1 DPS over the pouch, 100 × 1,000 paired fights; was the pouch + Eye of the Beast)
    mainHand: 272603,   // Premier High Warlord's War Staff (round 379, Xn: "yes to all three"): +11.8 ± 0.2 DPS over Ironbark Staff, 16 × 1,000 paired fights
    ranged: 13938,      // Bonecreeper Stylus
  },
  destro_incin_ds: { // Destruction – Incinerate, Succubus sacrificed
    head: 22267,        // Spellweaver's Turban
    neck: 22403,        // Nacreous Shell Necklace
    shoulder: 19050,    // Mantle of the Timbermaw
    back: 272411,       // Arcanoweave Cloak
    chest: 14153,       // Robe of the Void (▲ upgrade of the pre-raid page)
    wrist: 19595,       // Dryad's Wrist Bindings (▲ upgrade of the pre-raid page)
    hands: 226911,      // Deathmist Wraps (▲ upgrade of the pre-raid page)
    waist: 18405,       // Belt of the Archmage (▲ upgrade of the pre-raid page)
    legs: 22752,        // Sentinel's Silk Leggings (round 382: a Gnome's list; the Alliance's Outrider's Silk Leggings, same stats; ▲ upgrade of the pre-raid page)
    feet: 11822,        // Omnicast Boots
    finger1: 22339,     // Rune Band of Wizardry (▲ upgrade of the pre-raid page)
    finger2: 272406,    // Channeler's Ring
    trinket1: 18467,    // Royal Seal of Eldre'Thalas (round 342, Xn: item summons off by default: "calculate the dps without the pet"): +5.4 DPS over Zarla's Snack Pouch without its Whelp
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 272850,   // Premier Grand Marshal's Stave (round 382: the Alliance's Premier High Warlord's War Staff, same stats; round 379, Xn: "yes to all three"): +18.0 ± 0.2 DPS over Ironbark Staff, 16 × 1,000 paired fights
    ranged: 13938,      // Bonecreeper Stylus
  },
  wrack_ds: { // Wrack DS – Affliction (Wrack), Imp sacrificed
    head: 22267,        // Spellweaver's Turban
    neck: 18691,        // Dark Advisor's Pendant (▲ upgrade of the pre-raid page)
    shoulder: 19050,    // Mantle of the Timbermaw
    back: 272411,       // Arcanoweave Cloak
    chest: 14153,       // Robe of the Void (▲ upgrade of the pre-raid page)
    wrist: 19595,       // Dryad's Wrist Bindings (▲ upgrade of the pre-raid page)
    hands: 14146,       // Gloves of Spell Mastery (round 296: a tie with Felcloth Gloves, +0.1 ± 0.1 DPS here, the pre-raid page's highest measured hands; was Felcloth Gloves)
    waist: 18405,       // Belt of the Archmage (▲ upgrade of the pre-raid page)
    legs: 10252,        // Master's Leggings of Shadow Wrath (round 296: +0.3 ± 0.1 DPS over Leggings of Torment here, about the same on the pre-raid page; was Leggings of Torment)
    feet: 10247,        // Master's Boots of Shadow Wrath
    finger1: 272406,    // Channeler's Ring (search: +0.6 DPS over Songstone of Ironforge)
    finger2: 22433,     // Don Mauricio's Band of Domination
    trinket1: 18467,    // Royal Seal of Eldre'Thalas (round 296: the pre-raid page's best; a tie with Zarla's Snack Pouch, the Seal −0.1 ± 0.1 DPS, 60 × 1,000 paired fights; round 258: +0.15 ± 0.08; was the pouch)
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 20220,    // Ironbark Staff (▲ upgrade of the pre-raid page)
    ranged: 13396,      // Skul's Ghastly Touch
  },
};
// The enchants of each Max list (Phase 1, data/enchant-phases.js): the best of each slot in the same fights.
WL.MAX_PRE_RAID_BIS_ENCHANTS = {
  demo_pact_succ_sb: { head: 2544, neck: 8218, chest: 8492, wrist: 7665, hands: 931, legs: 2544, feet: 8492, mainHand: 7662 },   // round 342: Ironbark Staff +65 Spell Power (Book of the Dead without its Skeleton loses). Before: 2026-12-10: Revelation on Sageblade, +6 Intellect and +5 Spirit on Book of the Dead (round 251: +65 Spell Power on Ironbark Staff; before that Revelation + off hand +9 Intellect)
  demo_pact_fire: { head: 2544, neck: 8218, chest: 8492, wrist: 7665, hands: 8492, legs: 2544, feet: 8492, mainHand: 7662 },
  destro_incin_succ: { head: 2544, neck: 8218, chest: 8492, wrist: 7665, hands: 931, legs: 2544, feet: 8492, mainHand: 7662 },
  destro_incin_ds: { head: 2544, neck: 8218, chest: 8492, wrist: 7665, hands: 931, legs: 2544, feet: 8492, mainHand: 7662 },
  wrack_ds: { head: 2544, neck: 8218, chest: 8492, wrist: 7665, hands: 8492, legs: 2544, feet: 8492, mainHand: 7662 },
};
// ---- end Max Pre-BiS ----
// ---- Phase 1 BiS (round 334) ----
// Round 334 (user: "now have a p1 bis gear preset in the sim as well and make that the default"): per build its Phase 1 best-in-slot
// list, raid loot included (Barrow Deeps, Onyxia's Lair, Hyjal Summit): the BiS page's Phase 1 lists of 2026-12-11 (searched
// from the Max Pre-BiS lists with the Phase 1 raid items in the pool, then real fights, page defaults; items and enchants as
// the page shows them). tools/gen-pre-bis.js → data/pre-bis-gear.js WL.P1_BIS_GEAR; the quick setup's "Phase 1 BiS"
// (cfg.gearMode 'p1Bis', the page's default gear since round 334). Their effects reach the fight through the gear builder's
// items, as in the other lists: Demonheart Raiment 4 (+21 spell power, only with Boss type Demon) and 5 (Life Tap +20% mana),
// Prism of Duality's proc, Revelation, Book of the Dead.
// Round 337 (user: "try to run the bis setup again to see if there's any improvements in gear we can make"): the BiS page's
// deep rerun of 2026-12-11 — Shadow Demo finger2 Songstone of Ironforge; Fire Demo head Spellweaver's Turban, legs Demonheart
// Leggings, finger2 Channeler's Ring; both Incinerate lists legs Wildweave Pants, feet Demonheart Boots, Incinerate DS main hand
// Key to the Kingdom (+65 Spell Power, as before); Wrack DS as it was.
// 2026-12-14 raid item buff (Wowhead Forever news: over 350 Onyxia, Barrow Deeps and Hyjal Summit items buffed; item-db patched,
// tools/item-patch-2026-12-14.json): the BiS page's Phase 1 search rerun from these lists (p1-lists.json; the d ± se below are its
// log's real-fight steps) — the Soulrip Staff (two-hander) in every main hand; Shadow Demo now wears 2 Demonheart pieces (head,
// shoulder: no 4/5 set bonus), Haste +1% on its gloves and +65 Spell Power on the staff; Fire Demo and both Incinerate lists keep 5.
// 2026-12-15 BiS rerun (round 361: Spell Pierce hit, round 358; demons with the warlock's speed, round 359; the new Barrow Deeps
// loot, round 360): the BiS page's Phase 1 lists of 2026-12-15 (private/bis-page/data.json p1, p1-lists.json; enchants unchanged).
// Gloves of Distant Self (Barrow Deeps) in four lists, Royal Seal of Eldre'Thalas in four (Prism of Duality only in Fire Demo now).
//  Shadow Demo: head Demonheart Skullcap → Tempestwing Circlet, chest Robe of Withered Boughs → Demonheart Robes, hands Mirewoven
//   Mitts → Gloves of Distant Self (Haste +1% as before), rings Band of the Bound Wyrm + Songstone of Ironforge → Warden's Signet
//   of Brilliance + Band of the Bound Wyrm, trinket1 Prism of Duality → Royal Seal of Eldre'Thalas (2 Demonheart pieces as before:
//   shoulder, chest).
//  Fire Demo: hands Demonheart Gloves → Gloves of Distant Self (4 Demonheart pieces, was 5).
//  Incinerate Pandemic: head Demonheart Skullcap → Crown of the Hollow Queen (+4.8 ± 0.4 DPS over Tempestwing Circlet in the
//   search), chest Demonheart Robes → Robe of Withered Boughs, hands Demonheart Gloves → Gloves of Distant Self, finger2 Band of the
//   Bound Wyrm → Songstone of Ironforge, trinket1 Prism of Duality → Royal Seal of Eldre'Thalas, main hand Soulrip Staff → Key to
//   the Kingdom (+2.8 ± 0.2 in the search; 2 Demonheart pieces, was 5).
//  Incinerate DS: chest Demonheart Robes → Robe of Withered Boughs, legs Wildweave Pants → Demonheart Leggings, finger2 Band of the
//   Bound Wyrm → Songstone of Ironforge, trinket1 Prism of Duality → Royal Seal of Eldre'Thalas, main hand Soulrip Staff → Key to
//   the Kingdom (+6.0 ± 0.4 in the search; 5 Demonheart pieces as before: head, shoulder, hands, legs, feet).
//  Wrack DS: hands Demonheart Gloves → Gloves of Distant Self, the rings swap places (Warden's Signet of Brilliance in finger1;
//   1 Demonheart piece, was 2).
WL.P1_BIS = {
  demo_pact_succ_sb: { // Demonology – Pact, Succubus out, Shadow Bolt
    head: 280887,  // Demonheart Skullcap (Onyxia's Lair, token Corrupted Helm of the Harbinger (Onyxia)). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Tempestwing Circlet → Demonheart Skullcap
    neck: 278495,       // King's Covenant (raid, boss not yet known)
    shoulder: 278946,  // Deepburn Mantle (Barrow Deeps). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Demonheart Spaulders → Deepburn Mantle
    back: 278539,       // Astral Veil (Hyjal Summit)
    chest: 280883,      // Demonheart Robes (Hyjal Summit, token from The Wild King). 2026-12-15 BiS rerun: Robe of Withered Boughs (2026-12-14 raid item buff, +8.4 ± 0.7 DPS in that search over Demonheart Robes with the hands and legs) → Demonheart Robes
    wrist: 278210,      // Moonwake Bands (Hyjal Summit, Bandalar). 2026-12-14 raid item buff: Dryad's Wrist Bindings → Moonwake Bands (+9.9 ± 0.6 DPS in the search together with the Soulrip Staff, the Demonheart Raiment ×5 step, p1-lists.json log)
    hands: 278971,      // Gloves of Distant Self (Barrow Deeps, Del'lynar Songwood). 2026-12-15 BiS rerun: Mirewoven Mitts (2026-12-14 raid item buff; Demonheart Gloves before) → Gloves of Distant Self, Haste +1% as before
    waist: 18405,       // Belt of the Archmage
    legs: 279495,       // Leggings of Overwhelming Power (Barrow Deeps, Well of Sorrow). 2026-12-14 raid item buff: Demonheart Leggings → Leggings of Overwhelming Power (+8.4 ± 0.7 DPS in the search with the chest and hands, tier round 1, p1-lists.json log)
    feet: 278463,       // Shriekstep Slippers (Hyjal Summit, Kathris; Xn 2026-12-12)
    finger1: 278981, // Signet of Darkhallow (Barrow Deeps, Sonya Darkhallow). 2026-12-17 BiS rerun (round 364: the two rings change places again (the same pair)): Band of the Bound Wyrm → Signet of Darkhallow
    finger2: 278395, // Band of the Bound Wyrm (raid). 2026-12-17 BiS rerun (round 364: the two rings change places again (the same pair)): Signet of Darkhallow → Band of the Bound Wyrm
    trinket1: 278304, // Prism of Duality (Hyjal Summit, Anara Chillwind). 2026-12-17 BiS rerun (round 364: a full-power Phase 1 search (22 threads); Prism of Duality and Royal Seal of Eldre'Thalas are close for both Demonology builds): Royal Seal of Eldre'Thalas → Prism of Duality
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 278229,   // Soulrip Staff (Hyjal Summit, Kathris; two-hander, no off hand). 2026-12-14 raid item buff: Sageblade + Therazane's Touch → Soulrip Staff (+9.9 ± 0.6 DPS in the search together with the Moonwake Bands, the Demonheart Raiment ×5 step, p1-lists.json log)
    ranged: 278226,     // Wand of Forgotten Wails (Hyjal Summit)
  },
  demo_pact_fire: { // Demonology – Pact, Imp out, Fire
    head: 280887,  // Demonheart Skullcap (Onyxia's Lair, token Corrupted Helm of the Harbinger (Onyxia)). Round 365 (2026-12-17, Xn: "can you change fire demo to the 2p demonheart instead and list the slippers as an upgrade? people use that spec for dungeons too and we dont tend to do a lot of shadow dmg there"): Crown of the Hollow Queen → Demonheart Skullcap, the user's pick (BiS page notes.js P1.PICK; Demonheart Raiment 2: +1% hit)
    neck: 278495,       // King's Covenant (raid, boss not yet known)
    shoulder: 278946,  // Deepburn Mantle (Barrow Deeps). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Demonheart Spaulders → Deepburn Mantle
    back: 278270,  // Decayer's Drape (Hyjal Summit, Ancient of Decay). 2026-12-18 BiS rerun (round 368: Demonic Brand 2/3, Fel Domination; the item-level raises): Astral Veil → Decayer's Drape, +0.33 ± 0.09 DPS (40 × 1,000 paired fights); Astral Veil since round 362
    chest: 280883,  // Demonheart Robes. Round 398 (2026-12-25, Xn: the 4-piece Demonheart set as the default): Robe of Withered Boughs → Demonheart Robes; with the Leggings +0.1 ± 0.2 DPS on a boss of no kind and +17.6 against a Demon (set 4: +21 Spell Power vs Demons), 5 × 1,000 paired fights
    wrist: 279047,      // Black Court Bindings (Onyxia's Lair)
    hands: 278971,      // Gloves of Distant Self (Barrow Deeps, Del'lynar Songwood). 2026-12-15 BiS rerun: Demonheart Gloves → Gloves of Distant Self (Spell Power +6 and Armor +40 as before)
    waist: 18405,       // Belt of the Archmage
    legs: 280886,  // Demonheart Leggings. Round 398 (2026-12-25, Xn), as the chest: Wildweave Pants → Demonheart Leggings; the search around the 4 pieces changed no other slot or enchant
    feet: 280889,  // Demonheart Boots (Hyjal Summit, token Corrupted Boots of the Harbinger (Tracker Stillwind)). Round 365 (2026-12-17, Xn, as the head): Shriekstep Slippers → Demonheart Boots, the user's pick (the BiS page shows Shriekstep Slippers + Crown of the Hollow Queen as the feet ▲ for raid bosses)
    finger1: 278981,  // Signet of Darkhallow (Barrow Deeps, Sonya Darkhallow). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Band of the Bound Wyrm → Signet of Darkhallow
    finger2: 278395,  // Band of the Bound Wyrm (raid). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Channeler's Ring → Band of the Bound Wyrm
    trinket1: 278304, // Prism of Duality (Hyjal Summit, Anara Chillwind). Round 365 (2026-12-17): with the Demonheart pair the Phase 1 search takes it back, +3.33 ± 0.27 DPS over Royal Seal of Eldre'Thalas (10 × 1,000 paired fights, p1-search log); Royal Seal of Eldre'Thalas before (round 364)
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 278229,   // Soulrip Staff (Hyjal Summit, Kathris). 2026-12-14 raid item buff: Ironbark Staff → Soulrip Staff (+8.9 ± 0.2 DPS in the search with the Decayer's Drape, the weights' list, p1-lists.json log)
    ranged: 278226,     // Wand of Forgotten Wails (Hyjal Summit)
  },
  destro_incin_succ: { // Destruction – Incinerate, Succubus out
    head: 280887,  // Demonheart Skullcap (Onyxia's Lair, token Corrupted Helm of the Harbinger (Onyxia)). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Crown of the Hollow Queen → Demonheart Skullcap
    neck: 278495,       // King's Covenant (raid, boss not yet known)
    shoulder: 280882,   // Demonheart Spaulders (Hyjal Summit)
    back: 278270,       // Decayer's Drape (Hyjal Summit, Ancient of Decay). 2026-12-14 raid item buff: Astral Veil → Decayer's Drape (+1.8 ± 0.2 DPS in the search, p1-lists.json log)
    chest: 280883,  // Demonheart Robes (Hyjal Summit, token Corrupted Chestguard of the Harbinger (The Wild King)). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Robe of Withered Boughs → Demonheart Robes
    wrist: 279047,      // Black Court Bindings (Onyxia's Lair)
    hands: 278971,      // Gloves of Distant Self (Barrow Deeps, Del'lynar Songwood). 2026-12-15 BiS rerun: Demonheart Gloves → Gloves of Distant Self (Haste +1% as before)
    waist: 18405,       // Belt of the Archmage
    legs: 280886,  // Demonheart Leggings (Hyjal Summit). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Dreadspun Legwraps → Demonheart Leggings
    feet: 280889,       // Demonheart Boots (Hyjal Summit)
    finger1: 278981,  // Signet of Darkhallow (Barrow Deeps, Sonya Darkhallow). 2026-12-16 BiS rerun (round 363: the two rings change places (the same pair)): Warden's Signet of Brilliance → Signet of Darkhallow
    finger2: 275982,  // Warden's Signet of Brilliance (Barrow Deeps, Vendor: Nelanna Keeneye (The Watchers, Exalted)). 2026-12-16 BiS rerun (round 363: the two rings change places (the same pair)): Signet of Darkhallow → Warden's Signet of Brilliance
    trinket1: 18467,    // Royal Seal of Eldre'Thalas. 2026-12-15 BiS rerun: Prism of Duality → Royal Seal of Eldre'Thalas
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 278229,  // Soulrip Staff (Hyjal Summit, Kathris). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Key to the Kingdom → Soulrip Staff
    ranged: 278226,     // Wand of Forgotten Wails (Hyjal Summit)
  },
  destro_incin_ds: { // Destruction – Incinerate, Succubus sacrificed
    head: 280887,       // Demonheart Skullcap (Onyxia's Lair, helm token from Onyxia)
    neck: 278495,       // King's Covenant (raid, boss not yet known)
    shoulder: 280882,   // Demonheart Spaulders (Hyjal Summit)
    back: 278270,       // Decayer's Drape (Hyjal Summit, Ancient of Decay). 2026-12-14 raid item buff: Astral Veil → Decayer's Drape (+0.9 ± 0.1 DPS in the search, p1-lists.json log)
    chest: 280883,  // Demonheart Robes (Hyjal Summit, token Corrupted Chestguard of the Harbinger (The Wild King)). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Robe of Withered Boughs → Demonheart Robes
    wrist: 279047,      // Black Court Bindings (Onyxia's Lair)
    hands: 278971,  // Gloves of Distant Self (Barrow Deeps). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Demonheart Gloves → Gloves of Distant Self
    waist: 18405,       // Belt of the Archmage
    legs: 280886,       // Demonheart Leggings (Hyjal Summit). 2026-12-15 BiS rerun: Wildweave Pants → Demonheart Leggings
    feet: 280889,       // Demonheart Boots (Hyjal Summit)
    finger1: 278981,  // Signet of Darkhallow (Barrow Deeps, Sonya Darkhallow). 2026-12-16 BiS rerun (round 363: the two rings change places (the same pair)): Warden's Signet of Brilliance → Signet of Darkhallow
    finger2: 275982,  // Warden's Signet of Brilliance (Barrow Deeps, Vendor: Nelanna Keeneye (The Watchers, Exalted)). 2026-12-16 BiS rerun (round 363: the two rings change places (the same pair)): Signet of Darkhallow → Warden's Signet of Brilliance
    trinket1: 18467,    // Royal Seal of Eldre'Thalas. 2026-12-15 BiS rerun: Prism of Duality → Royal Seal of Eldre'Thalas
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 278671,  // Parallax (Barrow Deeps). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Key to the Kingdom → Parallax
    ranged: 278226,     // Wand of Forgotten Wails (Hyjal Summit)
  },
  wrack_ds: { // Wrack DS – Affliction (Wrack), Imp sacrificed
    head: 278280,       // Tempestwing Circlet (Hyjal Summit, Sylvestris Dusksong). 2026-12-14 raid item buff: Shawl of the Seventh Vision → Tempestwing Circlet (+14.5 ± 0.2 DPS in the search together with the finger2 and main hand below, the weights' list, p1-lists.json log)
    neck: 278495,       // King's Covenant (raid, boss not yet known)
    shoulder: 278946,  // Deepburn Mantle (Barrow Deeps). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Demonheart Spaulders → Deepburn Mantle
    back: 278539,       // Astral Veil (Hyjal Summit)
    chest: 14153,       // Robe of the Void
    wrist: 19595,       // Dryad's Wrist Bindings
    hands: 278971,      // Gloves of Distant Self (Barrow Deeps, Del'lynar Songwood). 2026-12-15 BiS rerun: Demonheart Gloves → Gloves of Distant Self (Spell Power +6 and Armor +40 as before)
    waist: 18405,       // Belt of the Archmage
    legs: 279495,       // Leggings of Overwhelming Power (Barrow Deeps, Well of Sorrow)
    feet: 278463,       // Shriekstep Slippers (Hyjal Summit, Kathris; Xn 2026-12-12)
    finger1: 278981,  // Signet of Darkhallow (Barrow Deeps, Sonya Darkhallow). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Warden's Signet of Brilliance → Signet of Darkhallow
    finger2: 275982,  // Warden's Signet of Brilliance (Barrow Deeps, Vendor: Nelanna Keeneye (The Watchers, Exalted)). 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items): Band of the Bound Wyrm → Warden's Signet of Brilliance
    trinket1: 18467,    // Royal Seal of Eldre'Thalas
    trinket2: 272438,   // Weakness Analyzer
    mainHand: 278229,   // Soulrip Staff (Hyjal Summit, Kathris). 2026-12-14 raid item buff: Ironbark Staff → Soulrip Staff (+14.5 ± 0.2 DPS in the search with the head and finger2, the weights' list, p1-lists.json log)
    ranged: 278226,     // Wand of Forgotten Wails (Hyjal Summit)
  },
};
// The enchants of each Phase 1 list (the BiS page's, 2026-12-11; unchanged by the round-337 rerun). 2026-12-14 raid item buff rerun:
// Shadow Demo hands Haste +1% on the Mirewoven Mitts (was Spell Power +6 and Armor +40 on Demonheart Gloves) and main hand
// +65 Spell Power on the Soulrip Staff (was Revelation on Sageblade, off hand +6 Intellect and +5 Spirit on Therazane's Touch); the others unchanged.
// 2026-12-16 BiS rerun (round 362): unchanged in every list (the new pieces take the enchants of the items before them).
// 2026-12-15 BiS rerun (round 361): unchanged in every list (the new gloves and Key to the Kingdom take the enchants of the items before them).
// Round 388 (2026-12-22, Xn): Arcanum of Rapidity (Haste +1%, casting speed since that day's hotfix) on the head of both Incinerate lists
// instead of Arcanum of Focus (Spell Power +8): +3.6 (DS) and +1.9 (Pandemic) DPS over 2 to 5 minute fights; not on the legs.
// Round 400 (2026-12-26, user: "in the p1 bis swap them from the armor kit to speed as well"): Speed on the boots of every list, for the run
// speed; the kit's Spell Power +6 is about 5 DPS more on a boss that stands still. The Max Pre-BiS lists keep the kit.
// Round 401 (2026-12-26, Xn: "Change all three"): your haste reaches your demon now, so Shadow Demo wears Haste +1% on head and legs
// (+2.5 DPS on average over 2 to 5 minute fights; pre-raid list too, +1.8) and Incinerate Pandemic's pre-raid list on the head (+1.5).
WL.P1_BIS_ENCHANTS = {
  demo_pact_succ_sb: { head: 2543, neck: 8218, chest: 8492, wrist: 7665, hands: 931, legs: 2543, feet: WL.SPEED_BOOTS, mainHand: 7662 },
  demo_pact_fire: { head: 2544, neck: 8218, chest: 8492, wrist: 7665, hands: 8492, legs: 2544, feet: WL.SPEED_BOOTS, mainHand: 7662 },
  destro_incin_succ: { head: 2543, neck: 8218, chest: 8492, wrist: 7665, hands: 931, legs: 2544, feet: WL.SPEED_BOOTS, mainHand: 7662 },
  destro_incin_ds: { head: 2543, neck: 8218, chest: 8492, wrist: 7665, hands: 931, legs: 2544, feet: WL.SPEED_BOOTS, mainHand: 7662 },
  wrack_ds: { head: 2544, neck: 8218, chest: 8492, wrist: 7665, hands: 8492, legs: 2544, feet: WL.SPEED_BOOTS, mainHand: 7662 },
};
// ---- end Phase 1 BiS ----
