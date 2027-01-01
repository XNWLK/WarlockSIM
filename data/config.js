// Global simulation settings. Every value tagged [Axx] is documented in docs/02_ASSUMPTIONS.md.
// Change values here (or in the UI) — the engine reads everything from this object.
window.WL = window.WL || {};

WL.DEFAULT_CONFIG = {
  fight: {
    duration: 180,          // seconds (round 162, user: "i'm told fights will be longer than 2 minutes"; 180 until round 82, 120 in rounds 82–161)
    durationVarPct: 10,     // each fight lasts duration ± up to 10% (uniform, seeded) - removes exact-length artifacts [A56]
    durationVarMode: 'sec', // round 315: 'pct' = ± durationVarPct %, 'sec' = ± durationVarSec seconds (only one of them is used); round 316 (user): 'sec' by default
    durationVarSec: 5,      // round 315: ± seconds when durationVarMode is 'sec'; round 316 (user: "set the default fight length to +-5 seconds instead of +-10%"): 5 (was 15)
    iterations: 1000,       // fights per build/race (user: 1000)
    weightIterations: 1000, // fights per stat-weight run
    seed: 12345,            // RNG seed (same seed = reproducible results)
    executePct: 35,         // Decimation threshold [A23]; target HP falls linearly [A24]
    // Encounter options (W11, A60): all off by default = one stationary target, no reaction delay.
    latencyMs: 0,           // reaction delay after each of your casts / GCDs
    channelEndDelayMs: 150, // round 288 (user: "yes do it as one package."): reaction delay after a channel that runs to its natural end (never after a clip); Warcraft Logs, round 286: ~155 ms after a full Wrack [A36]
    clipReaction: true,     // round 291 (user: "yes add the clip reaction with a setting to turn it off?"): a channel cut short for a higher-priority spell is cut channelEndDelayMs (+ latency) after the tick, like a natural end; false = on the tick (before round 291) [A36]
    travelMs: 0,            // travel time of projectiles (Shadow Bolt, Soul Fire, Incinerate, Death Coil, Firebolt); 0 = right in front of the boss (user, round 39) [A65]
    // Round 331 (user: "grim reach and destructive reach aren't implemented"): your distance to the boss in yards. Every enemy
    // (the boss, the extra targets, a dying add) stands there; your demon goes to the boss. A spell is only cast when it reaches
    // that far (its range with Grim Reach / Destructive Reach; Hellfire and the Goblin Sapper Charge: their radius around you;
    // Rain of Fire, Dense Dynamite and Thorium Grenade: range to the aimed spot + radius). 0 = right at the boss: everything
    // reaches (the default; nothing changes). Not tied to travelMs. [A146]
    distance: 0,
    precast: '',            // round 127 (user): a spell with a cast bar that you start before the pull so that it completes as the fight timer starts ('' = none; one of WL.PRECAST_SPELLS) [A87]
    moveEvery: 0,           // every N s ...
    moveDuration: 0,        // ... you move for M s (only instants while moving). 0 = no movement
    hitEvery: 0,            // round 78 (user): you take a direct hit every N s (0 = never) → pushback on casts / channels [A76]
    lifeTapWhileMoving: false, // round 62 (user): Life Tap (instant) when nothing else can be cast because of movement [A71]
    targets: 1,             // 2-3 targets: Bane of Havoc (talent) on target 2 copies 15% of your damage to it
    multiDot: false,        // with 2-3 targets: keep your DoTs on the extra targets too (A61)
    // Round 330 (user: "implement the talents that haven't been implemented yet"): an add dies under your Drain Soul every
    // N s (0 = never). Only builds with Soul Harvesting do it: Drain Soul on the dying add (a global cooldown and its mana),
    // then Soul Harvest for 10 s (engine/sim.js). The adds are not the extra targets above. [A140]
    soulHarvestEvery: 0,
    // Healing you receive (round 119, user): healAmount health every healEvery seconds, first at healEvery. Your health pays
    // for Life Tap (424 + Spirit, round 368), Hellfire's damage to yourself, the Demonic Rune and the Goblin Sapper. 0 = nobody heals you. [A83]
    healAmount: 1000, healEvery: 10,
    // Round 318 (user: "do all 4"; public evidence notes (Forever, 2026-10-04 … 12-02): a leech heals its caster for the damage
    // it dealt × a factor the target sets — 1.0 on one level-60 creature, about 0.73 on a level 61, 0.82–0.92 on levels 57–59
    // of another, mostly 0.5 to 1.0; a level-63 boss is not measured and the notes give no formula): every leech — Drain Life,
    // Siphon Life, Death Coil, Touch of the Grave — heals damage × leechFactor. Default 1 (user, 2026-12-03: "set default leech
    // to 1"; the full heal, as in rounds 119–317); the setting lets you try the observed 0.5–1.0. [A83]
    leechFactor: 1,
    // Round 330 (user: "implement the talents that haven't been implemented yet" → "do all"): your own Demon Armor, kept up
    // all fight (Warlocks keep it up): its 15 health per 5 s (× 1.15 / 1.30 with Demonic Aegis) regenerate in combat like an
    // item's HP5; its armor and Shadow resistance do nothing here (the boss does not hit you). false = not up. WL.DEMON_ARMOR,
    // WL.demonArmorOf (data/trinkets.js). [A141]
    demonArmor: true,
    // Round 330 (user: "implement the talents that haven't been implemented yet" → "do all") [A139]: the Imp's Fire Shield on
    // the tank. fireShield on = the tank is in your group and wears your Imp's Fire Shield while the Imp is out (not after
    // Demonic Sacrifice or a swap away); every landed boss melee hit on the tank, one each tankHitEvery s (the first at a
    // random moment of the first interval), deals the shield's Fire damage to the boss as your demon's damage. Off by
    // default: the shield only goes on members of your group, a Warlock is rarely in the tank's group, and a Druid's Thorns
    // on the tank replaces it. 3 s = a 2.0 s boss swing with about a third of the swings dodged, parried or missed.
    fireShield: false, tankHitEvery: 3,
    // Round 330e (user: "i want all talents to be implemented") [A142]: your demon's health and its utility spells. All off by
    // default, so nothing changes unless you set them (engine/sim.js "demon health and demon abilities").
    petDmgTaken: 0,          // your demon takes this much damage a second (Physical; 0 = none). It can die.
    petResummon: true,       // a dead demon is summoned again (the summon of the mid-fight pet swap: 10 s cast, Fel Domination when ready)
    petTaunt: false,         // Voidwalker: Torment and Suffering on autocast (threat for the demon)
    petSacrificeBelow: 0,    // Voidwalker: Sacrifice when its health falls below this % (0 = never): a shield on you, the demon dies
    petTaintedBlood: false,  // Felhunter: keeps Tainted Blood up
    petSpellLock: false,     // Felhunter: Spell Lock on cooldown (nothing to interrupt on the boss: counted only)
    petDevourPerMin: 0,      // Felhunter: magic effects to devour a minute (0 = none on a boss); each one heals it
    petSoothingKiss: false,  // Succubus: Soothing Kiss on cooldown (lowers her threat; costs her mana)
    // Round 209 (user): what the boss is and where the fight is — only trinket effects depend on them (WL.BOSS_TYPES,
    // WL.ZONE_TYPES in data/trinkets.js; '' = not set). [A113]
    bossType: '', zone: '',
    timeOfDay: 'day',        // round 377 (user): 'day' (default) or 'night' (WL.TIMES_OF_DAY): some item effects count at night only [A155]
  },
  combat: {
    baseHitPct: 83,         // L63 boss: 17% miss [A01] (user-confirmed)
    maxHitPct: 100,         // round 48 (user): Forever removed the permanent 1% miss → 17% usable hit, 100% reachable (was 99 / 16%, Classic & SoD) [A01]
    baseCritPct: 1.7,       // [A03]
    critPerInt: 1 / 60,     // 60 Int = 1% crit (user-confirmed) [A03]
    ratingPerHitPct: 10,    // [A02]
    ratingPerCritPct: 14,   // [A04]
    ratingPerHastePct: 10,  // [A05]
    critMultiplier: 1.5,    // 150% unless a talent says otherwise (user-confirmed) [A06]
    // Revelation (weapon enchant) triggers on a direct hit that does not crit / a Hellfire or Rain of Fire tick with a hit
    // that does not crit (one roll per tick, round 250) at
    // revelationChancePct × max(0, 1 − revelationCritFactor × your crit) (WL.revelationChancePct, data/trinkets.js).
    // Round 243 (the user's choice: "Chance 11% × (1 − 2C)"): 11 = the enchant's "Value: 11" in the game files; factor 2 fits
    // players' in-game counts on Forever (207 procs in 2,300 non-crit casts at 3.5–13.5% crit; this gives 217). Rounds
    // 167–242: 10% × (1 − crit), a guess. The game's rule is a server-side script ("diminished as your critical strike
    // chance increases"). [A106]
    revelationChancePct: 11,
    revelationCritFactor: 2,
    // Round 241 (user: "implement everything"): Dismantle (weapon enchant) deals 60–90 Nature to Mechanical bosses at this % per
    // landed damaging cast. GUESS: its aura's value 10 (Wowhead lists 100% on one aura, 30% on another; a server script). [A129]
    dismantleChancePct: 10,
    // Round 318 (user: "do all 4"; public evidence notes (Forever, 2026-09-27 … 11-25): health regeneration in combat) [A83]: a
    // tick every tickS s from the pull (the game's 2.02 s timer, which runs on at full health) credits HP5 × tickS / 5
    // (0.404 × HP5) health; no base (Spirit) health regenerates in combat, except a Troll's: Regeneration keeps trollInCombat
    // of its own out-of-combat tick, which is trollRegen × spiritK × the class table rate (Warlock, level 60: perSpi50 a
    // point of Spirit up to 50, perSpiAbove beyond; the TBC Classic tables the notes read, × 1.517 in every class's logs).
    healthRegen: { tickS: 2.02, trollInCombat: 0.2, trollRegen: 1.2, spiritK: 1.517, perSpi50: 5 / 39, perSpiAbove: 1 / 22 },
    gcd: 1.5,
    minGcd: 1.0,            // [A08]
    manaPerInt: 15,         // [A10]
    bossArmor: 3731,        // typical L63 raid boss armor (Classic); pet melee reduction = armor / (armor + 400 + 85 × 60) [A54]
    // Mana regen per 2 s from Spirit (WL.spiritRegen2s, engine/stats.js) [A148]: Spirit × spiritRegenLowPerSpi up to
    // spiritRegenLowSpi Spirit, spiritRegenBase + spiritRegenPerSpi × Spirit above — Spirit / 4 a second up to 50 Spirit,
    // 6.25 + Spirit / 8 a second above (12.5 at 50 either way). Round 332b (public log studies (Forever): character sheets of
    // twelve characters, a Warlock with 211 Spirit at 163 mana per 5 s); rounds 1–331: 8 + Spirit / 4 per 2 s at any Spirit
    // (the Classic Warlock formula, A55). Used by Innervate and, since round 114, by the 5-second rule: Spirit regeneration
    // only runs while you have spent no mana for fsrSeconds (user, round 114; Life Tap does not restart the 5 s).
    // 0 = no Spirit regeneration in combat (rounds 1–113). [A82]
    spiritRegenBase: 12.5, spiritRegenPerSpi: 0.25, spiritRegenLowSpi: 50, spiritRegenLowPerSpi: 0.5, fsrSeconds: 5,
    // Resistance & Spell Pierce [A43][A44]
    targetResist: { shadow: 0, fire: 0 },   // boss resistance before reductions (rolled as partial resists since round 39)
    // Level-based resistance: +8 per level the boss is above you = +24 vs a level-63 boss. Round 118 (user): it exists in
    // Forever and Curse of the Elements can take it to 0 — so it counts as part of the resistance the curse reduces
    // (rounds 39–117: added after the curse as in Classic). Round 336 (user: "this needs to be off by default"): off by
    // default (rounds 118–335: on; rounds 39–117: off); the Fight setting turns it on. Old settings codes say on or off
    // themselves; share links from before round 336 that left it out (it was their default) open with it on
    // (engine/settings-code.js WL.shareSnapshot). [A43]
    levelResist: { on: false, perLevel: 8, levelDiff: 3 },
    coeResistReduction: 75,                  // Curse of the Elements R4 (cannot go below 0)
    // Round 210 (user: "play around with [a Spell Piercing calculator] to get the math on spell pierce"): 'fitted' = the share
    // R / (|R| + 8 × your level + 19) fitted to Forever combat logs, rolled in tenths, a DoT tick a tenth of it [A115]; round 406: resistance left (R > 0) = 0.75 × R / (5 × your level);
    // 'classic' = rounds 39–209 (the three values below). engine/resist.js. User (round 210): "keep the new model. have the
    // old model hidden. we dont need it but it also shouldnt be deleted forever" → no setting on the page; a settings code
    // (resModel) or this value can still choose it.
    resistModel: 'fitted',
    casterLevel: 60,
    pierceAvgPerPoint: 0.75 / (5 * 60),      // mean vulnerable damage per point of negative resistance (Classic resist formula mirrored)
    vulnerableStepPct: 10,                   // vulnerable damage comes in 10% steps (user)
    vulnerableSpread: 0.2,                   // triangular spread (±20%) of the step distribution around the mean
    // Pet melee attack table vs a level-63 boss from behind (round 42, user: glancing blows + crit suppression; the pet
    // inherits your hit and crit) [A46]. Classic values for weapon skill 300 vs defense 315: one roll in the order
    // miss → dodge → glancing → crit → hit. Miss 8% minus the pet's melee hit. Round 158 (user): pet melee hit = 8/17 of
    // your spell hit above the base (gear, Suppression, buffs; not capped) — before, all of it; round 159 (user): no hit
    // suppression any more, so 17% spell hit → 8% → no misses (rounds 42–158: the first 1% did not count) [A99]; dodge 6.5%; glancing 40% of swings at 65% damage (never crit);
    // crit = the demon's crit (round 244, petCrit below: live = its own 0.7% + your gear's crit; rounds 152–243 your spell crit,
    // user: nothing of the pet's own; rounds 75–151 own + your melee crit, rounds 32–74 own + your spell crit) − 4.8% (3% skill
    // gap + 1.8% vs a +3 boss). No parry / block from behind.
    petMelee: { missPct: 8, dodgePct: 6.5, hitFromSpell: 8 / 17, glancePct: 40, glanceDmgPct: 65, critSuppressionPct: 4.8 },
  },
  // Gear (user, 2026-09-23; round 13: SP 500). Percentages are character-sheet values BEFORE talents, racials and weapon oil. [A35][A42]
  // Int / Spi / Sta / MP5 = Classic pre-raid BiS gear (Wowhead Classic pre-raid BiS list, no-PvP set, items + enchants) [A58].
  gear: {
    name: '500 SP / 5% hit / 10% crit / Int 148 / Spi 54 / Sta 160 / MP5 0',
    sp: 500, shadowSp: 0, fireSp: 0,
    hitPct: 5,              // from gear
    critPct: 10,            // spell crit on the character sheet (user round 6: 10% = realistic starter gear)
    critIncludesAll: false, // user (round 4): critPct is the sheet BEFORE talents/racials/oil, so Malevolence, Ruthless / Savage and Firestone are valued
    hastePct: 0,
    pierce: 0,              // Spell Pierce (new stat) [A44]
    spellPen: 0,            // Spell Penetration (round 155, user): lowers the boss's resistance, not below 0 — unlike Spell Pierce [A96]
    // Round 37 (user): Int 148 / Spirit 54 (was 48 / 4 = Classic pre-raid BiS item sums, round 13).
    // Round 39 (user): Stamina 160 (was 92), MP5 0 (was 4).
    int: 148, spi: 54, sta: 160, mp5: 0,  // gear only (race base is added by the engine); Int drives mana, Spirit drives Life Tap [A58]
  },
  // Added on top of gear by the stat-weight runs (normally all 0).
  // Gear in Forever lists percentages (e.g. 1.2% hit), not ratings, so weights are measured per 1%.
  extra: { sp: 0, hitPct: 0, critPct: 0, hastePct: 0, int: 0, pierce: 0, spellPen: 0, spi: 0, mp5: 0 },   // spellPen / spi / mp5: round 157
  weightDeltas: { sp: 100, hitPct: 2, critPct: 2, hastePct: 2, int: 120, pierce: 20, spellPen: 20, spi: 40, mp5: 10, sta: 200 },   // weights = DPS per 1 SP, per 1% hit/crit/haste, per 1 Int, per 1 Spell Pierce
  // Raid buffs from other classes (values from the Forever tooltips in the archived Wowhead data). Round 60 (user): Arcane
  // Intellect, Mark of the Wild, Fortitude, Divine Spirit, Kings, Wisdom and Moonkin aura on by default; the rest off [A38].
  // Personal in Forever and therefore NOT available to us: Shadow Weaving, Improved Scorch, Winter's Chill,
  // Stormstrike, another Warlock's Improved Shadow Bolt (tooltips say "damage YOU deal" / "from YOUR attacks"). [A53]
  // Round 249 (the user's pick; public evidence notes, Forever, 2026-11-23: in-game checks of the character sheet and buff
  // tooltips): overwritesElixir = the stat whose elixir amount this buff replaces while it is up — Arcane Intellect the
  // elixirs' Intellect, Divine Spirit their Spirit, Power Word: Fortitude their Stamina (the elixir then adds nothing to
  // that stat; its other effects still count). Mark of the Wild and Blessing of Kings stack with the elixirs.
  // engine/stats.js conStat. Rounds 1–248: the buffs and the elixirs added up.
  buffs: {
    arcaneIntellect:  { on: true, id: 10157, name: 'Arcane Intellect / Brilliance', cls: 'Mage',    desc: '+31 Intellect (replaces the Intellect of elixirs)', int: 31, overwritesElixir: 'int' },
    markOfTheWild:    { on: true, id: 9885, name: 'Mark / Gift of the Wild',       cls: 'Druid',   desc: '+16 all attributes (stacks with elixirs)', int: 16, spi: 16, sta: 16 },
    fortitude:        { on: true, id: 10938, name: 'Power Word: Fortitude',         cls: 'Priest',  desc: '+70 Stamina (Touch of the Grave; replaces the Stamina of elixirs)', sta: 70, overwritesElixir: 'sta' },
    divineSpirit:     { on: true, id: 27841, name: 'Divine Spirit / Prayer of Spirit', cls: 'Priest', desc: '+40 Spirit (Life Tap; replaces the Spirit of elixirs)', spi: 40, overwritesElixir: 'spi' },
    blessingOfKings:  { on: true, id: 20217, name: 'Blessing of Kings',             cls: 'Paladin', desc: '+10% total stats', statPct: 10 },
    // Round 78 (user): pushback protection for the whole party; adds to Intensity / Fel Concentration, at most 100%.
    // Classic value (Concentration Aura, all ranks 35%), not checked in Forever [A76].
    concentrationAura: { on: false, id: 19746, name: 'Concentration Aura',          cls: 'Paladin', desc: '35% chance to ignore pushback from damage', pushbackResistPct: 35 },
    blessingOfWisdom: { on: true, id: 25290, name: 'Blessing of Wisdom',            cls: 'Paladin', desc: '40 mana every 5 s', mp5: 40, tick: true },
    manaSpring:       { on: false, id: 10497, name: 'Mana Spring Totem',             cls: 'Shaman',  desc: '10 mana every 2 s (25 MP5)', mp5: 25, tick: true },
    restorativeTotems:{ on: false, id: 16187, name: 'Restorative Totems (on Mana Spring)', cls: 'Shaman', desc: 'Mana Spring +25%', mp5: 6.25, tick: true, requires: 'manaSpring' },
    // Patch 2026-10-16 (user): Windfury Totem and Flametongue Totem only affect players now, so they no longer help your demon
    // — both removed (rounds 124–148 they did). Tranquil Air Totem removed too (every Paladin had Salvation then; Salvation itself is gone since 2026-11-03). [A93]
    // Round 152 (user): demons crit with your spell crit only, so Agility does nothing — Grace of Air Totem and Scroll of
    // Agility IV removed (rounds 75–151 they raised the melee crit the Succubus inherited). [A95]
    manaTide:         { on: false, id: 17359, name: 'Mana Tide Totem',               cls: 'Shaman',  desc: '290 mana every 3 s for 12 s, once, when you drop below 50% mana', tide: { amount: 290, every: 3, ticks: 4 } },
    // Round 244 (the user's pick "The small ones"; a public combat-log study, a druid's regen ledger: regen = 5 × (Spirit regen
    // + MP5) on 31 of 31 lines): 5 × (your Spirit regeneration + your MP5) while casting; the periodic energize ticks (tick:
    // true — Blessing of Wisdom, Mana Spring, Restorative Totems) are not scaled. Rounds 114–243: 5 × Spirit regeneration only.
    innervate:        { on: false, id: 29166, name: 'Innervate',                     cls: 'Druid',   desc: '5× mana regen (Spirit and MP5, not Blessing of Wisdom / Mana Spring ticks) while casting for 20 s, when you drop below 50% mana (once per Innervate)', innervate: { mult: 5, duration: 20 }, count: 1, maxCount: 5 },   // count: round 157
    moonkinAura:      { on: true, id: 24858, name: 'Moonkin / Feral aura',          cls: 'Druid',   desc: "+3% crit (raid), from either Druid; the two don't stack", critPct: 3 },   // round 377 (user): the two auras exclude each other and each gives 3% crit of every kind; was 'Moonkin Form aura', '+3% spell crit (raid)'
    // Round 157 (user: ideas from another sim): Atiesh, Greatstaff of the Guardian's party auras — one per holder in your
    // party (Classic values; Forever's not checked) [A97]; Blood Pact of another Warlock's Imp in your party (Rank 5, Classic).
    atieshWarlock:    { on: false, id: 28143, name: 'Atiesh aura (Warlock)',          cls: 'Warlock', desc: '+33 spell damage and healing (another Warlock in your party holds Atiesh)', sp: 33 },
    atieshMage:       { on: false, id: 28142, name: 'Atiesh aura (Mage)',             cls: 'Mage',    desc: '+2% spell crit (a Mage in your party holds Atiesh)', critPct: 2 },
    atieshDruid:      { on: false, id: 28145, name: 'Atiesh aura (Druid)',            cls: 'Druid',   desc: '11 mana every 5 s (a Druid in your party holds Atiesh)', mp5: 11 },
    // Round 166 (user): Dark Inspiration — a Shadow Priest's Mind Blast and full Mind Flays give the party +15% Spirit for 10 s
    // (Wowhead Forever 1326168: tooltip 15%, Effect Value 16 → 15, A39). Assumed up all fight; multiplies like Kings. [A104]
    darkInspiration:  { on: false, id: 1326168, name: 'Dark Inspiration',            cls: 'Priest',  desc: '+15% Spirit (a Shadow Priest in your party; assumed up the whole fight)', spiPct: 15 },
    bloodPact:        { on: false, id: 11767, name: 'Blood Pact (another Warlock)',   cls: 'Warlock', desc: '+42 Stamina (another Warlock\'s Imp in your party)', sta: 42 },
    // Round 350 (user, 2026-12-14: "the headmaster's charge 20 int party buff does not stack with another headmaster's charge
    // buff" → "sure, add it") [A136]: another party member uses Headmaster's Charge before the pull (spell 18264, "Gives 20
    // additional intellect to party members within 30 yards", 15 min): +20 Intellect, a buff like Arcane Intellect, whether
    // you wear the staff or not. samePrepull = the item (data/trinkets.js WL.ITEM_FX) whose own pre-pull Use is this same
    // buff: while this one is on, your own Use adds nothing (WL.prepullFx leaves it out; the staff counts its stats only).
    // notMax: not switched on by the "max" buffs (the quick setup's Max, the Full buffs preset) — user: leave the presets as they are.
    headmastersCharge:{ on: false, id: 18264, name: 'Headmaster\'s Charge (party member)', cls: 'Item', desc: '+20 Intellect (another party member uses Headmaster\'s Charge before the pull; your own Headmaster\'s Charge Use then adds nothing: it does not stack)', int: 20, samePrepull: 13937, notMax: true,
                       text: 'Use: Gives 20 additional intellect to party members within 30 yards. (10 Min Cooldown)' },   // the staff's in-game tooltip (data/item-tips.js); the buff lasts 15 min
    // Threat reduction (round 119, user). Classic value — the tooltip is not in the archived Forever data [A84]. Patch
    // Salvation: removed from the game in the patch of 2026-11-03 (was a −30% threat raid buff, off by default).
    powerInfusion:    { on: false, id: 10060, name: 'Power Infusion',                cls: 'Priest',  desc: '+20% spell damage for 15 s (3 min cooldown per Priest); cast on you when you pop your cooldowns', spellDmgPct: 20, duration: 15, cd: 180, count: 1, maxCount: 5 },   // count = Priests giving you theirs (round 157)
  },
  // Consumables (data/consumables.js, loaded before this file). Only the per-build weapon oil is on in the engine's own
  // default [A57]; the page starts with an ideal Phase 1 setup (WL.PAGE_CONSUMABLES_ON below, round 212).
  consumables: JSON.parse(JSON.stringify(WL.CONSUMABLES || {})),
  // Professions with a DPS effect in the sim (W14, A59). Only Engineering has one (explosives); researched on Wowhead
  // Forever 2026-09-24: Alchemy, Tailoring, Enchanting, Leatherworking, Blacksmithing, gathering skills have none for a caster.
  professions: { engineering: false },
  // Debuffs on the boss from other players. Armor only matters for Succubus melee. [A54] Round 60 (user): Curse of
  // Recklessness and Judgement of Wisdom on by default (with Sunder Armor and Faerie Fire); another Warlock's CoE stays off.
  // Round 68 (user): Faerie Fire and Curse of Recklessness do not stack in Forever (group 'minor', like Sunder / Expose =
  // 'major'); Curse of Recklessness off by default.
  debuffs: {
    sunderArmor:        { on: true, id: 11597,  name: 'Sunder Armor ×5',             cls: 'Warrior', desc: '−2250 armor (does not stack with Expose Armor)', armor: 2250, group: 'major' },
    exposeArmor:        { on: false, id: 11198, name: 'Expose Armor (5 points)',     cls: 'Rogue',   desc: '−2250 armor (does not stack with Sunder Armor)', armor: 2250, group: 'major' },
    faerieFire:         { on: true, id: 9907,  name: 'Faerie Fire',                 cls: 'Druid',   desc: '−505 armor (does not stack with Curse of Recklessness)', armor: 505, group: 'minor' },
    curseOfRecklessness:{ on: false, id: 11717, name: 'Curse of Recklessness',       cls: 'Warlock', desc: '−505 armor, from another Warlock (does not stack with Faerie Fire)', armor: 505, group: 'minor' },
    coeOther:           { on: false, id: 1311680, name: 'Curse of the Elements (another Warlock)', cls: 'Warlock', desc: 'Up all fight; you skip casting it', coe: true },
    // Judgement of Wisdom R3 (Paladin; Wowhead Forever 20355 / Seal of Wisdom 20357 tooltip, round 38): "attacks and
    // spells used against the judged enemy [have] a chance to restore 59 mana to the attacker" (Give Power 20353 = 60,
    // tooltip 59, A39). The chance is not in the data — 50% (Classic) is a GUESS [A64]. Kept up all fight by the
    // Paladin; procs on your landed spell casts (not DoT/channel ticks) and on your pet's landed attacks (mana to the pet).
    judgementOfWisdom:  { on: true, id: 20355, name: 'Judgement of Wisdom',         cls: 'Paladin', desc: '50% chance per landed spell or pet attack: +59 mana to the attacker', jow: { mana: 59, chancePct: 50 } },
  },
  options: {
    useCurseOfElements: true,  // [A34]
    includePetDamage: true,    // [A26]
    // Round 166 (user): cheat mode — spells that always hit / always crit, to try streaks of luck. { hit: { spellKey: true },
    // crit: { spellKey: true } }; keys are spell keys and 'pet:firebolt' / 'pet:lashOfPain' / 'pet:melee'. The dice are
    // still thrown; only their outcome is forced. (The fight then goes differently: crits change Improved Shadow Bolt, casts, mana …)
    cheat: { hit: {}, crit: {} },
    // Round 166 (user): when each trinket of the gear builder is used — 'cds' with your other cooldowns (Pop cooldowns /
    // custom timeline rows trinket1, trinket2), 'ready' whenever ready, 'execute' in the execute phase, 'never'. [A105]
    trinketUse: { trinket1: 'cds', trinket2: 'cds' },
    weightStats: ['sp', 'hitPct', 'critPct', 'hastePct', 'int', 'pierce'],   // round 157: which stat weights are computed (sp always)
    weightPrecision: 0,        // round 157: 0 = one run of "Fights per stat weight"; > 0 = batches of them until every weight is ± this much spell power (95%)
    showWithinPct: 0,          // display cut-off: only rows within this % of the best DPS; 0 = all (default since round 66, user; 10 in rounds 17–65).
                               // Display only (changing it never reruns); pinned builds (📌, per browser) stay shown whatever the cut-off.
    // When to pop the short cooldowns for the first time (round 87, user): the racial cooldown (Blood Fury, Berserking,
    // Eureka!), the Spellblasting potion and Power Infusion. 'pull' = right before the first damaging spell (the rule until
    // round 86) · 'doom' = when the first Bane of Doom explodes (right before the cast it falls into; at the pull if the
    // build never casts Doom or Doom cannot explode in this fight) · 'execute' = when the boss drops below executePct.
    // After the first use each one is used again whenever it is ready. [A77]
    // Round 248: under 'doom' a build that never casts Doom pops them right before its first filler cast (the opening DoTs
    // and curse up), not on the pull; Blood Fury and Power Infusion also wait for an Amplify Curse Bane of Agony until it
    // has activesAmpLeft s or less left (its strongest ticks). 0 = no wait for the Bane. See engine/sim.js ampHold.
    // Round 302: Eureka! under 'doom' (and unplaced under 'custom'): right before a filler, not at the Doom explosion. [A31]
    // Round 305 (user): under 'doom' (and unplaced under 'custom') a cooldown for which waiting would cost more than a quarter
    // of a use before the expected end of the fight (fight.duration) is used earlier: right before the first filler cast, the
    // opening DoTs up. See engine/sim.js waitLoses. [A77]
    activesPolicy: 'doom',
    activesAmpLeft: 17,
    // 'custom' (round 92, user): a cooldown timeline — per cooldown a list of times (s from the pull) at which you use it:
    // { racial: [..], pi: [..], <consumable key>: [..] } — e.g. majorSpellblasting, majorManaPotion, demonicRune,
    // goblinSapper, denseDynamite (round 93: one list per item, so each keeps its own times; the round 92 slot names
    // potion / rune / sapper / explosive are still read, see WL.activesTimelineOf). A cooldown is held until its next
    // placed time and used at the first chance from then on; after its last placed use it is automatic again. Cooldowns
    // with no placed use behave as usual (buffs: the 'doom' rule; mana items: when the mana is missing; explosives: on
    // cooldown). Only read when activesPolicy is 'custom'. [A77]
    activesTimeline: {},
    // Racial cooldown on the timeline (round 95, user): false = one list of times for every race (slot 'racial');
    // true = each race has its own list (slots 'racial_orc', 'racial_troll', 'racial_gnome').
    activesRacialSplit: false,
    // AQ20 book ranks (round 42, user): Shadow Bolt R10, Immolate R8, Corruption R7 instead of the trainer ranks
    // R9 / R7 / R6. Off by default (the books drop in Ruins of Ahn'Qiraj). See WL.BOOK_RANKS / SPELLVALUES.md.
    bookRanks: false,
    // End-of-fight DoT check (round 53, user; A69): a DoT recast that cannot run its full duration before the boss dies is
    // only cast if the damage it still adds (expected ticks + what it enables) beats the filler in the same time.
    // false = the old rule (recast while at least 2 ticks fit; Bane of Agony with 12 s left).
    dotEndCheck: true,
    // The best build of each tree (at least 25 points in it) is always shown, however far behind, and tagged
    // "best Affliction" / "best Demonology" / "best Destruction" (user: Affliction in round 28, the other two in round 29).
    alwaysShowBestTrees: [
      { tree: 'affliction', minPoints: 25 },
      { tree: 'demonology', minPoints: 25 },
      { tree: 'destruction', minPoints: 25 },
    ],
  },
  // Round 342 (user: "calculate the dps without the pet but add a note to it saying how much the pet would add … this would
  // make the book weaker than therazanes for example, which is more realistic"; picked "Off by default, can turn on"): the
  // on-use items that summon a creature (WL.TRINKET_FX / WL.ITEM_FX use.summon: Book of the Dead's and Ancient Cornerstone Grimoire's Summoned Skeleton, Zarla's
  // Snack Pouch's Black Dragon Whelp, Cannonball Runner's Scarlet Cannon) are only used when this is on; off, they bring
  // their stats. Settings codes and share links from before round 342 had them counted, so they open with it on
  // (engine/settings-code.js).
  itemSummons: false,
  // Demonic Brand (Wowhead 1293695, R3 tooltip): each pet attack on a branded target adds
  // ((60 − 26) × 1.5 + 14…17 + 0.078 × Shadow spell power) × (pet damage modifiers) Fire/Shadow damage. [A51]
  demonicBrand: { baseMin: 65, baseMax: 68, shadowSpCoef: 0.078, duration: 10 },
  // Demonic Sacrifice, the two sacrifices without a damage bonus (round 119, user: "make sure they work"; Forever tooltip:
  // Voidwalker restores 2% of your total mana every 4 s, Felhunter 3% of your total health every 4 s). Imp +15% Shadow and
  // Succubus +15% Fire are in engine/stats.js.
  demonicSacrifice: { every: 4, voidwalker: { manaPct: 2 }, felhunter: { healthPct: 3 } },
  // % of the Warlock's spell power that the pet gets as its OWN spell power; pet spells then apply their coefficient
  // (Firebolt 45 + 0.571 × pet SP). Round 31: **10**, measured in Forever by the user ("10 SP = 1 pet SP"; pet AP:
  // "6 SP = 1 pet AP", the Imp's tooltip says AP = 17% of the master's spell damage). History: 100 (rounds 2–15), 15
  // (rounds 16–30, Season of Discovery value for the hidden "Warlock Pet Scaling" 416189). Demonic Knowledge adds its bonus to
  // the pet's spell power directly (tooltip: "your spell damage and your Demon pet's spell damage"). [A26]
  petSpPct: 10,
  // Round 244 (the user's pick "The small ones"; a public combat-log study, a Sayaad at level 30): the "your spell power" the
  // demon takes its tenth (and its attack power) from is your SCHOOL total — generic spell power + the better of your Shadow
  // and Fire spell power (the Sayaad's 42 at the warlock's Shadow total 126 = 12.6 + 30 Demonic Knowledge; a demon has one
  // spell damage value for every school, so the Imp's Firebolt reads the same number). Rounds 31–243: generic only. [A26]
  petSchoolSp: true,
  // Demon crit (round 244, the user's pick: "Demon crit as live"; a public combat-log study): live, a demon has its own crit
  // (melee ~0.7% on Succubus logs; its own spell crit 0, as confirmed by the user 2026-10-08 [A26]) plus only your "+X%
  // critical strike" GEAR (stats.gearCritPct: the gear's crit, not your Intellect, buffs or consumables) — fromOwner false.
  // fromOwner true = the change announced on the community bug tracker and not live: your whole spell crit (rounds 152–243).
  // Melee keeps the attack table's −4.8% against a +3 boss (combat.petMelee). [A95]
  // Round 313 (patch 2026-12-01: "Fixed an issue where succubus and incubus were not getting the correct spell critical
  // strike chance"; the user: "demon now uses our crit"): fromOwner true is live now.
  petCrit: { fromOwner: true, ownMeleePct: 0.7, ownSpellPct: 0 },
  // Mid-fight pet swap (round 35, A63; Wowhead Forever spell pages, 2026-09-25): Summon Imp 688 = 80% of base mana,
  // Summon Succubus 712 = 100%, 10 s cast, 1.5 s GCD; Demonic Sacrifice 18788 and Fel Domination 18708 are instant and
  // off the GCD; Fel Domination: next summon −5.5 s cast (round 368, the game data (build 1.60.1.71542): effect −5500 ms; was 6 s), −50% mana, 5 min cooldown; Master Summoner: −2/−4 s, −20/−40%
  // mana. The two mana reductions are assumed to add up (−90% with 2/2 Master Summoner). Base mana = 1373 (A09).
  // round 368 (game data 1.60.1.71542, Xn: fix): Summon Felhunter 691 and Summon Voidwalker 697 = 100% of base mana (were 80).
  petSwap: { summonCast: 10, summonCostPctBase: { imp: 80, succubus: 100, felhunter: 100, voidwalker: 100 },   // round 368 (game data 1.60.1.71542, Xn: fix): felhunter / voidwalker 80 → 100
             felDom: { castRed: 5.5, costRedPct: 50, cd: 300 },   // round 368 (game data 1.60.1.71542, Xn: fix): castRed 6 → 5.5
             masterSummoner: { castRed: [2, 4], costRedPct: [20, 40] } },
  // Round 330e [A142]: a demon's maximum health at level 60 = (base + perOwnerSta × your Stamina) × (1 + Fel Vitality). Public
  // evidence notes (live realm, build 1.60.1.71139, 2026-11-29 … 12-01; maximum health against the owner's Stamina, exact fits):
  // Sayaad 2020 + 2.302 × Stamina, Imp 1040 + 2.300 × Stamina (read as without Fel Vitality — ASSUMED). The Voidwalker has 1.400
  // and the Sayaad 0.699 of a creature's health (level 30 sheets) → Voidwalker 2020 × 1.400 / 0.699 = 4046; the Felhunter was
  // never measured — ASSUMED the Sayaad's. Patch of 2026-12-08: base health and health scaling of every pet +25% (user) →
  // base × 1.25, 2.30 × 1.25 = 2.875 a point of Stamina.
  petHealth: { perOwnerSta: 2.875, base: { imp: 1300, succubus: 2525, voidwalker: 5057, felhunter: 2525 } },
  // Round 330e [A142]: the demons' utility spells at level 60 (Wowhead Forever spell pages and tooltips, 2026-12-09). cost = the
  // demon's mana, cd = seconds. Improved Voidwalker raises threat / heal / absorb, Improved Felhunter the Tainted Blood value and
  // the Devour Magic heal and cuts Spell Lock's cooldown, Improved Sayaad raises Soothing Kiss and the two durations.
  petAbilities: {
    torment:        { id: 11775, name: 'Torment',            pet: 'voidwalker', cost: 145, cd: 5,   threat: 600 },            // "Taunts the creature"; effect Threat 600
    suffering:      { id: 17752, name: 'Suffering',          pet: 'voidwalker', cost: 600, cd: 120, threat: 600, radius: 10 }, // Rank 4: taunts all enemies within 10 yd; Threat 600
    consumeShadows: { id: 17854, name: 'Consume Shadows',    pet: 'voidwalker', cost: 480, heal: 1943, duration: 10, outOfCombat: true },   // "Cannot be used while in combat"; round 368 (game data 1.60.1.71542, Xn: fix): 1969 → 1943 = 388.6 × 5 at level 60 (1969 was the level-62 value)
    // 2026-12-13 (user: "yes do those changes"): the December hotfixes (2026), "Healthstones, Mend Pet, Health Funnel, food,
    // absorbs and item heals +25%" → the Sacrifice shield × 1.25 (the exact product, not rounded). round 368 (game data 1.60.1.71542,
    // Xn: fix): the shield at level 60 is 1905 + 6.4 × (60 − 56) = 1930.6 (the 1943 tooltip value was the level-62 one) → 1930.6 × 1.25 = 2413.25.
    sacrifice:      { id: 19443, name: 'Sacrifice',          pet: 'voidwalker', absorb: 2413.25, duration: 30 },               // shield on you; "spellcasting will not be interrupted by damage" while it holds
    taintedBlood:   { id: 19660, name: 'Tainted Blood',      pet: 'felhunter',  cost: 170, duration: 60, apLoss: 40, stacks: 5, apDuration: 10 },
    devourMagic:    { id: 19736, name: 'Devour Magic',       pet: 'felhunter',  cost: 215, cd: 8, heal: 619 },                 // heals only "if an effect is devoured"
    spellLock:      { id: 19647, name: 'Spell Lock',         pet: 'felhunter',  cost: 200, cd: 30, silence: 3, lockout: 8 },   // Rank 2
    paranoia:       { id: 19480, name: 'Paranoia',           pet: 'felhunter',  passive: true, levels: 6 },                    // stealth detection only
    soothingKiss:   { id: 11785, name: 'Soothing Kiss',      pet: 'succubus',   cost: 100, cd: 4, threat: -167 },              // Rank 4; round 368 (game data 1.60.1.71542, Xn: fix): −165 → −167 (−165 − 1 a level from 58)
    seduction:      { id: 6358,  name: 'Seduction',          pet: 'succubus',   duration: 15, humanoidOnly: true },            // humanoids only, breaks on damage
    lesserInvisibility: { id: 7870, name: 'Lesser Invisibility', pet: 'succubus', duration: 300, outOfCombat: true },
  },
  // Pets are simulated as their own actors [A26]. Spells from Wowhead Forever; melee/mana are informed assumptions.
  pets: {
    // Mana regen (round 244, the user's pick "Imp regen from your Int"; a public combat-log study, level 30 pet panes and
    // tooltips: "Increased by 30% / 10% of Master's Intellect"): mp5PerOwnerInt × your Intellect as MP5, all the time (MP5,
    // no 5-second rule), nothing from the demon's own stats. Imp 30%, Voidwalker and Succubus 10%; the Felhunter's share
    // was not read, so it keeps manaRegen (per second). Rounds 1–243: 8 mana a second for every demon. Pools unchanged
    // (2000, the notes cannot split the warlock's share of a demon's maximum mana). [A45]
    imp: {
      name: 'Imp', mana: 2000, mp5PerOwnerInt: 0.30,                // [A45] mana pool / regen = 30% of your Int as MP5
      spell: { key: 'firebolt', name: 'Firebolt', id: 11763, school: 'fire', base: 45.2, lvl: { base: 44, per: 0.6, from: 58, to: 63 }, coef: 0.571, cast: 2.0, cost: 115, range: 30, projectile: true },   // 45.2 = 44 + 0.6 × (60 − 58), the per-level formula of the game data (build 1.60.1.71542)
      // Round 330 [A139]: Fire Shield (Rank 5, 11771; Wowhead Forever: "Damage shield" Value 13, Fire, 165 mana, 3 min, 1.5 s
      // GCD; Classic's rank 5 tooltip: 13 Fire damage). 13 Fire damage to the boss per landed melee hit on the tank,
      // × (1 + Improved Imp) × the demon's multipliers; no spell power, no crit, no hit roll; partial resists. Up from the
      // pull (cast before it); the Imp casts it again (165 of its mana, one 1.5 s GCD instead of a Firebolt) when it runs
      // out, and first thing after a swap to the Imp. Only used with fight.fireShield on.
      fireShield: { id: 11771, name: 'Fire Shield', school: 'fire', dmg: 13, cost: 165, duration: 180, gcd: 1.5 },
    },
    succubus: {
      name: 'Succubus', mana: 2000, mp5PerOwnerInt: 0.10,           // [A45] 10% of your Int as MP5 (round 244)
      spell: { key: 'lashOfPain', name: 'Lash of Pain', id: 11780, school: 'shadow', base: 50, coef: 0.429, cast: 0, cd: 12, cost: 160, range: 5 },   // Effect Value 51 − 1 (round 42)
      // [A46] Base: Season of Discovery values (L60 Succubus base stats, identical in Classic and Season of Discovery):
      // weapon 95–131 per 2.0 s = 56.5 DPS + own AP (Str 129 × 2 − 20 = 238) / 14 = 17.0 → 73.5 DPS.
      // Pet AP from you: round 31 = 1/6 of your spell power (user, measured in Forever: "6 SP = 1 pet AP"; rounds 17–30:
      // 56.5%, Season of Discovery). Melee crit (round 152, user): ONLY your spell crit, as for her spells [A95]. Before:
      // rounds 75–151 her own 7.52% (SoD base 3.27% + 85 Agi × 0.05) + your melee crit (2% + Agility / 20); rounds 32–74
      // own 7.52% + your spell crit; rounds 17–31 own 7.52% + a fixed 4.5%. (Round 16: 100 / 0.57 / 5%.) [A46]
      // Round 42: miss / dodge / glancing / crit come from combat.petMelee (was a flat 85.5% land, no glancing).
      melee: { baseDps: 73.5, swing: 2.0, apPerSp: 0.1667, apPerDps: 14,
               inheritSpellCrit: true,                   // round 152 (user): crit = your spell crit, nothing of her own [A95]   // crit ×2; armor from boss armor − debuffs
               range: 5 },                               // round 136 (user): her melee reaches 5 yards, the same as Lash of Pain. Data only: your demon goes to the boss, its range is never checked [A78][A146]
    },
    felhunter: { name: 'Felhunter', mana: 2000, manaRegen: 8, melee: { baseDps: 40, swing: 2.0, apPerSp: 0.1667, apPerDps: 14, inheritSpellCrit: true } },   // round 152: your spell crit [A95]; regen: its share of your Int was never read (round 244 keeps 8 a second) [A45]
    // Round 244 (the user's pick "The small ones"; a public combat-log study, one set of level 30 sheets: LOW confidence): the
    // Voidwalker's weapon is 0.494 × the creature auto-attack DPS (60.45 at 60) = 29.9 DPS (±26.4% a swing; the sim uses the
    // average) plus its own 186 attack power (3 × level + 6 at 60) / 14 = 13.3 → 43.2, and ALL its melee is halved (dmgPct
    // 50; the AP it gets from you too). Rounds 1–243: 30 DPS, not halved. No default build keeps it out. [A46]
    voidwalker:{ name: 'Voidwalker',mana: 2000, mp5PerOwnerInt: 0.10, melee: { baseDps: 43.2, dmgPct: 50, swing: 2.0, apPerSp: 0.1667, apPerDps: 14, inheritSpellCrit: true } },
  },
};

// Round 211 (user: "change the quick gear setups from default & hit capped to Pre-BiS and Custom"; the page starts on Pre-BiS):
// the page's gear mode. 'preBis' = every build fights in its own Pre-BiS gear (data/pre-bis-gear.js, engine/stats.js
// WL.cfgFor). WL.DEFAULT_CONFIG itself has no gear mode, so the engine's own default stays the gear above (the tests use it);
// the page, the shipped results and share links start from WL.pageDefaultConfig() (engine/settings-code.js).
// Round 334 (user: "now have a p1 bis gear preset in the sim as well and make that the default"): 'p1Bis' = every build in its
// own Phase 1 BiS list, raid loot included (data/pre-bis-gear.js WL.P1_BIS_GEAR); rounds 211–333: 'preBis' (Realistic Pre-BiS).
WL.PAGE_GEAR_MODE = 'p1Bis';

// Round 212 (user: "change the default buffs & consumables to everything you'd have in an ideal phase 1 scenario"; the
// user's answers: Mana Spring Totem on, Wizard Oil instead of Brilliant Wizard Oil — "brilliant wizard oil is phase 4, add
// the lower tank of wizard oil and enable it" —, Major Spellblasting Potion and the Forever elixirs on, Cerebral Cortex
// off, Curse of the Elements cast by you). The page's raid buffs and consumables; boss debuffs stay as in WL.DEFAULT_CONFIG
// (Sunder Armor, Faerie Fire, Judgement of Wisdom). Not Phase 1: Brilliant Wizard Oil (4), Spirit of Zanza (Zul'Gurub),
// Kreeg's Stout (Dire Maul), the Atiesh auras (Naxxramas). Food: Baked Salmon (+28; round 237, was Nightfin Soup +22). [A118]
WL.PAGE_BUFFS_ON = ['arcaneIntellect', 'markOfTheWild', 'fortitude', 'divineSpirit', 'blessingOfKings', 'concentrationAura', 'blessingOfWisdom',
  'manaSpring', 'restorativeTotems', 'moonkinAura'];
WL.PAGE_CONSUMABLES_ON = ['flaskSupremePower', 'greaterArcaneElixir', 'shadowPower', 'firePower', 'elixirMongoose', 'greaterMageblood',   // 2026-12-12: Mongoose (Xn: the crit elixir default; Owl / Sages add nothing more under Arcane Intellect / Divine Spirit)
  'bakedSalmon', 'buildOil', 'wizardOil', 'majorSpellblasting', 'demonicRune'];
// The page's default settings from a copy of WL.DEFAULT_CONFIG (changed in place and returned): its gear mode, raid buffs
// and consumables. Used by the page (WL.pageDefaultConfig), the Web Workers (pageGear jobs) and the tools that make the
// shipped results, so all of them start from the same settings.
WL.applyPageDefaults = function (c) {
  c.gearMode = WL.PAGE_GEAR_MODE;
  Object.keys(c.buffs || {}).forEach(function (k) { c.buffs[k].on = WL.PAGE_BUFFS_ON.indexOf(k) >= 0; });
  Object.keys(c.consumables || {}).forEach(function (k) { c.consumables[k].on = WL.PAGE_CONSUMABLES_ON.indexOf(k) >= 0; });
  return c;
};
