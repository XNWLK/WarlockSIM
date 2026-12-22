// Talent builds to compare. Each must spend exactly 51 points (validated by tests/test-data.js).
//   short      nomenclature shown after the talent split: "<split> <short> (<race>)"
//   notes      shown in a build's details under "About this build": what the build is, in plain words. Round 112 (user):
//              no round numbers, assumption ids or file references in it — how each build was found is in
//              docs/03_BUILD_LOG.md and docs/04_EXPLORATION.md (and in the notes of versions/v103-before-round112).
//   pet        demon kept active during the fight (null = none)
//   sacrifice  demon sacrificed with Demonic Sacrifice before the pull ('imp' = +15% Shadow, 'succubus' = +15% Fire)
//   oil        weapon oil key from WL.OILS
//   rotation   ordered priority list; the engine casts the first action whose condition is met (engine/rotation.js).
//   params     numbers of priority actions that have their own (round 104): { actionKey: { paramKey: value } }
//   actWhen    extra conditions on priority actions (round 166); rules: APL lines of the build's own, 'rule:N' in the rotation
//              (round 157; the first built-in build with one: Wrack DS, round 301)
//
// Round 105 (user): every build got "Life Tap when mana is below _% and more than _ s remain" right above its filler, each
// with the best setting of the round-104 grid (04_EXPLORATION §41) — the user asked for all builds, also those under +0.5%.
// Round 109: grid redone with the cooldown rule of round 107 — the settings hold; only Demo Pact Fire Succubus moved.
// Round 110 (user): five builds taken off the sheet — Aff Pact Fire Imp, Demo Pact Fire Succubus, Aff Pact Drain Life
// Succubus, Aff Shadow Bolt Succubus and DS Ruin (classic). Eight builds remain. The five live on as test fixtures in
// tests/retired-builds.js (several tests use them); their history is in docs/03_BUILD_LOG.md.
// Round 122 (user): Demo Pact Shadow Bolt Imp taken off the sheet as well — seven builds remain; it joined the fixtures.
// Round 160 (user): Aff Pact Shadow Bolt Succubus taken off too (Demo Pact Shadow Bolt Succubus does the same job) — six builds
// remain; it joined the fixtures. "SM Ruin (classic)" is now "SM Ruin" (key unchanged).
// Round 166 (user: "delete destro incinerate imp because it performs worse than succubus"): five builds remain; it joined the fixtures.
// Round 186 (user): SM Ruin deleted; Wrack Succubus replaced by Wrack DS (the user's code, Imp sacrificed); Incinerate DS added
// (the user's code, Succubus sacrificed). Five builds; SM Ruin and Wrack Succubus joined the fixtures.
//
// Round 16 (2026-09-24): list re-derived after pet spell power 100% → 15% (A26/A49) and Succubus melee 40 → 100 DPS
// (A46). Full search + point-shift hill-climb + rotation search at the new defaults: docs/04_EXPLORATION.md section 8.
// Rule unchanged: keep every build within 20% of the best; adopt talent/rotation moves of at least +0.5%.
// Round 28 (user): the best build with at least 25 Affliction points is on the sheet and always shown, however far
// behind it is (aff_succ_sb until round 110, 04_EXPLORATION §16; SM Ruin since); round 29: the same for Demonology and Destruction
// (options.alwaysShowBestTrees — those two are already the top builds of their tree). Every build is also simulated with
// "No race" (A62) as a baseline for the racials.
// History of the earlier (Imp-first) list: rounds 3–13 in docs/03_BUILD_LOG.md.
// Round 316 (user: "change the rotation for all builds to use curse of elements first because the other raiders need the
// debuff"): Curse of the Elements is the first entry of every build's priority (the rotation card says why).
window.WL = window.WL || {};

WL.BUILDS = [
  {
    key: 'demo_pact_succ_sb', short: 'Shadow Demo',   // round 191 (user): was 'Demo Pact Shadow Bolt Succubus'; the key stays
    name: 'Demonology – Pact, Succubus out, Shadow Bolt',
    notes: '2/31/18. Imp sacrificed (+15% Shadow, kept by Demonic Pact) with the Succubus out: Master Demonologist gives +10% Shadow to you and to her, and she adds Lash of Pain, melee and the Demonic Brand bonus. Searing Pain keeps Demonic Brand up and renews it when it has less than 3 s left, Death Coil finishes the fight. The filler is Shadow Bolt with 5/5 Improved Shadow Bolt: the highest rank while your mana is at 50% or more and in the last 12 s, else Rank 2, which costs next to no mana and gets its full spell power, so you hardly ever need Life Tap.',
    talents: {
      suppression: 1, improvedCorruption: 1,   // round 61: -1 Improved Life Tap +1 Suppression (round 30 had moved it the other way)
      // round 197 (user): −2 Master Summoner +2 Demonic Embrace (+6% Stamina; Master Summoner does nothing in a fight); round 198
      // (user): −1 Demonic Energies +1 Demonic Embrace (no DPS change). Demonic Brand stays 3: at 2 (4 charges) the Succubus spends
      // the brand sooner, −1.4%. Round 368 (Xn: "for shadow demo take 2 points from demonic embrace and put them in master
      // summoner, take 1 point from demonic embrace and put it in demonic energies, then take 1 point from improved sayaad and put
      // it in feldom. those will be the new builds."): −3 Demonic Embrace +2 Master Summoner +1 Demonic Energies, −1 Improved
      // Sayaad +1 Fel Domination (Lash of Pain +20% instead of +30%; Master Summoner and Fel Domination only act on a summon)
      unholyPower: 5, felVitality: 3, demonicEnergies: 2, demonicSacrifice: 1, improvedSayaad: 2, masterSummoner: 2,
      decimation: 2, demonicBrand: 3, felDomination: 1, soulLink: 1, demonicKnowledge: 3, masterDemonologist: 5, demonicPact: 1,
      improvedShadowBolt: 5, bane: 5, ruin: 5, agonizingFlames: 3,   // round 61: -3 Cataclysm +3 Improved Shadow Bolt
    },
    pet: 'succubus', sacrifice: 'imp', oil: 'spellstone',
    // Round 218 (user: "drop immolate from shadow demo"): Immolate out of the priority. At the page's defaults (Pre-BiS gear) it was
    // worth −0.03% ±0.03 at 180 s, −0.07% at 120 s and 300 s, −0.73% at 60 s (tools/explore-apl.js, 20,000 / 10,000 fights, Orc).
    // Round 219 (user chose "best per build"): Activate trinket right above the filler — on-use trinkets right before a Shadow Bolt,
    // from the pull (Weakness Analyzer vs the old "with your other cooldowns": ±0.00% / +0.13% / +0.06% at 180 / 120 / 300 s; tools/explore-trinket.js).
    // Round 383 (Xn: "rank 2 benefits from full spellpower"): Shadow Bolt Rank 2 as the filler, the highest rank while mana is at 50%
    // or more and in the last 12 s (shadowBoltMax); "Life Tap when needed" and its Bane of Doom gate (round 282) are gone, there is nothing
    // left to tap for. Phase 1 list, Orc, 4,000 paired fights: +70.8 ±1.0 DPS at 180 s, +57.1 at 120 s, +80.5 at 300 s, +1.9 at 60 s.
    ranks: { shadowBolt: 2 },
    rotation: ['curseOfElements', 'deathCoilFinisher', 'bane', 'searingPainBrand', 'corruption', 'activateTrinket', 'shadowBoltMax', 'shadowBolt'],
    // Round 282 (user: "yes apply all three", after round 280 compared the build with another Forever sim's): Searing Pain also
    // renews Demonic Brand when it has less than 3 s left (+3.54 DPS then). Fire Demo unchanged (no gain there).
    params: { searingPainBrand: { sec: 3 }, shadowBoltMax: { pct: 50, sec: 12 } },   // until round 383 also lifeTapNeed 80 / 45: round 168 (user): Life Tap only when the rest of the fight needs it and no free mana is ready, same numbers (default settings ±0.00%, max buffs +0.1 … +5.9%). Round 105 (user): Life Tap below 80% mana with more than 45 s left, +0.59% (10,000 fights)
  },
  {
    key: 'demo_pact_fire', short: 'Fire Demo',   // round 191 (user): was 'Demo Pact Fire Imp'; the key stays
    name: 'Demonology – Pact, Imp out, Fire',
    notes: '2/31/18. Succubus sacrificed (+15% Fire, kept by Demonic Pact) with the Imp out: Master Demonologist gives +10% Fire to you and to the Imp. Searing Pain is the filler and keeps Demonic Brand up by itself; Soul Fire is cast in the execute phase (Decimation). Cataclysm, Aftermath and Agonizing Flames strengthen your Destruction spells, Immolate and Searing Pain, and Life Tap also refills the Imp (Demonic Energies).',
    talents: {
      suppression: 1, improvedCorruption: 1,
      // round 197 (user): −2 Master Summoner +2 Demonic Embrace; round 198 (user): −1 Demonic Brand −1 Demonic Energies +2 Demonic
      // Embrace; round 262 (user: "both", after the round-261 talent search): −2 Demonic Embrace +1 Demonic Brand +1 Demonic
      // Energies and −3 Aftermath +3 Cataclysm (+1.88 ± 0.13 Pre-BiS, +2.12 ± 0.15 Max, 30 × 1,000 paired). Round 368 (Xn: "in the
      // fire demo build take 2 points from demonic embrace and put them in master summoner, then take 1 point from demonic brand and
      // put it in fel dom."): −2 Demonic Embrace +2 Master Summoner, −1 Demonic Brand +1 Fel Domination (2/3 Brand: 4 charges)
      unholyPower: 5, improvedImp: 3, felVitality: 3, demonicEnergies: 2, demonicSacrifice: 1, masterSummoner: 2,
      decimation: 2, demonicBrand: 2, felDomination: 1, soulLink: 1, demonicKnowledge: 3, masterDemonologist: 5, demonicPact: 1,
      bane: 5, cataclysm: 3, aftermath: 2, ruin: 5, agonizingFlames: 3,
    },
    pet: 'imp', sacrifice: 'succubus', oil: 'firestone',
    // Round 219 (user chose "best per build") had Activate trinket on top, only once 60 s had gone. Round 344 (Xn: "yes look at the
    // fire demo trinkets" → "yes do it"): no Activate trinket, so the trinkets follow their "Use" setting (default 'cds': wait for the
    // Doom explosion unless waiting costs a quarter of a use, A77). The 60 s rule never used a trinket in a 60 s fight and lost up to
    // +12 DPS at 120 s; over every on-use trinket of the Trinkets tab (10 × 1,000 paired, level 63) this is +12.2 / +0.9 / +0.9 / +0.8
    // / +0.7 DPS at 60 / 120 / 180 / 240 / 300 s, worst cell −0.19 ± 0.07; the default gear at 180 s +0.01 ± 0.01. Using them whenever
    // ready instead loses up to 9.5 at 120 s (the cooldown misses the explosion).
    rotation: ['curseOfElements', 'deathCoilFinisher', 'searingPainBrand', 'lifeTapPet', 'bane', 'immolate', 'soulFire', 'corruption', 'lifeTapNeed', 'searingPain'],
    params: { lifeTapNeed: { pct: 80, sec: 45 } },   // round 168 (user): Life Tap only when the rest of the fight needs it and no free mana is ready, same numbers (default settings ±0.00%, max buffs +0.1 … +5.9%). Round 105 (user): Life Tap below 80% mana with more than 45 s left, +0.95% (10,000 fights)
  },
  {
    key: 'destro_incin_succ', short: 'Incinerate Pandemic',   // round 191 (user): was 'Destro Incinerate Succubus'; the key stays
    name: 'Destruction – Incinerate, Succubus out',
    notes: '18/0/33. Incinerate with Shadow and Flame, Conflagrate and Shadowburn; the Affliction points go to Suppression, Improved Corruption, Pandemic, Improved Life Tap, Amplify Curse and Malevolence. The Succubus fights on her own (melee and Lash of Pain). With a second target, Bane of Havoc copies part of your damage to it.',
    talents: {
      // round 261 (user pasted the build code: "this seems like a better incinerate pandemic build than the old one. replace the
      // old one with this one"): −4 Unholy Power, +2 Improved Corruption (5/5), +2 Malevolence. Round 149 (user; patch
      // 2026-10-16: Malediction gone): −5 Malediction +1 Amplify Curse +4 Unholy Power
      suppression: 5, improvedCorruption: 5, pandemic: 3, improvedLifeTap: 2, amplifyCurse: 1, malevolence: 2,
      bane: 5, cataclysm: 3, aftermath: 5, ruin: 5, shadowburn: 1, agonizingFlames: 3, conflagrate: 1,
      baneOfHavoc: 1, fireAndBrimstone: 3, shadowAndFlame: 5, incinerate: 1,
    },
    pet: 'succubus', sacrifice: null, oil: 'firestone',
    rotation: ['curseOfElements', 'deathCoilFinisher', 'bane', 'immolate', 'corruption', 'conflagrate', 'shadowburn', 'lifeTapNeed', 'incinerate'],
    params: { lifeTapNeed: { pct: 50, sec: 25 } },   // round 168 (user): Life Tap only when the rest of the fight needs it and no free mana is ready, same numbers (default settings ±0.00%, max buffs +0.1 … +5.9%). Round 105 (user): Life Tap below 50% mana with more than 25 s left, +0.36% (10,000 fights)
  },
  {
    key: 'destro_incin_ds', short: 'Incinerate DS',
    name: 'Destruction – Incinerate, Succubus sacrificed',
    notes: '8/11/32. Incinerate with Shadow and Flame, Conflagrate and Shadowburn, and the Succubus sacrificed for +15% Fire (Demonic Sacrifice): no demon in the fight. Demonic Embrace, Fel Vitality and Demonic Aegis lead to Demonic Sacrifice; Suppression, Improved Corruption and Improved Life Tap on the Affliction side (with no demon out the build is short on mana). With a second target, Bane of Havoc copies part of your damage to it.',
    talents: {
      // round 262 (user: "yes", after the round-261 talent search): −1 Aftermath −1 Improved Corruption +2 Improved Life Tap
      // (+8.82 ± 0.15 Pre-BiS, +8.61 ± 0.18 Max, 30 × 1,000 paired)
      suppression: 5, improvedCorruption: 1, improvedLifeTap: 2,
      demonicEmbrace: 5, felVitality: 3, demonicAegis: 2, demonicSacrifice: 1,
      bane: 5, cataclysm: 3, aftermath: 4, ruin: 5, shadowburn: 1, agonizingFlames: 3, conflagrate: 1,
      baneOfHavoc: 1, fireAndBrimstone: 3, shadowAndFlame: 5, incinerate: 1,
    },
    pet: null, sacrifice: 'succubus', oil: 'firestone',
    // Round 219 (user chose "best per build"): Activate trinket right above the filler (−0.01% / +0.16% / +0.04%). Incinerate Pandemic
    // keeps the old rule: no place in its priority beat it (above the filler −0.11% / −0.01% / −0.05%).
    rotation: ['curseOfElements', 'deathCoilFinisher', 'bane', 'immolate', 'corruption', 'conflagrate', 'shadowburn', 'lifeTapNeed', 'activateTrinket', 'incinerate'],
    params: { lifeTapNeed: { pct: 50, sec: 25 } },
  },
  {
    key: 'wrack_ds', short: 'Wrack DS',
    name: 'Wrack DS – Affliction (Wrack), Imp sacrificed',
    notes: '35/11/5. Deep Affliction with Wrack as the filler and the Imp sacrificed for +15% Shadow (Demonic Sacrifice): no demon in the fight. While Wrack channels, Corruption, Bane of Agony and Siphon Life tick twice as often, and those three are what Soul Siphon counts, so all three are kept up (Bane of Agony, never Bane of Doom). A Nightfall proc is used right away after a DoT cast or a full Wrack; Wrack is cut for it only when the proc is about to run out (6 s left). When you are free anyway, Bane of Agony is recast with 1 s or less left and Siphon Life with 2 s or less, so they do not have to cut the next Wrack. Life Tap comes right after a full Wrack, when the 5-second rule is already over, and only when the rest of the fight needs the mana. Cooldowns: Amplify Curse goes on the first Bane of Agony; the potion and your trinket are used at the first Wrack, once the DoTs are up (DoT ticks read your spell power as they land, so the opening casts gain nothing from them); Blood Fury and Power Infusion wait until the amplified Bane of Agony has 17 s or less left, to cover its biggest ticks. Suppression, Improved Corruption, Improved Life Tap, Pandemic, Amplify Curse, Malevolence, Siphon Life, Nightfall, Shadow Mastery, Soul Siphon and Improved Bane of Agony; Demonic Embrace, Fel Vitality and Demonic Aegis lead to Demonic Sacrifice; Improved Shadow Bolt for the Shadow Trance bolts.',
    talents: {
      // round 302 (user): −1 Improved Corruption +1 Cataclysm (+3.93 ± 0.14 Pre-BiS, +3.99 ± 0.15 Max, Orc, 20 × 1,000
      // paired, on round 301's rotation): 35/11/5 → 34/11/6. Corruption casts 0.4 s now, inside its global cooldown.
      // Round 307 (user: "go back to 35/11/0 for wrack"; that is 46 points, so the talents of before round 302): 35/11/5 again,
      // Corruption instant (−3.66 ± 0.12 / −3.73 ± 0.12 / −3.32 ± 0.12 DPS at 180 / 120 / 240 s, Orc, 20 × 1,000 paired; the user's call)
      suppression: 5, improvedCorruption: 5, improvedLifeTap: 2, pandemic: 3, amplifyCurse: 1, malevolence: 5, siphonLife: 1, nightfall: 2,
      shadowMastery: 5, soulSiphon: 3, wrack: 1, improvedBaneOfAgony: 2,
      demonicEmbrace: 5, felVitality: 3, demonicAegis: 2, demonicSacrifice: 1,
      improvedShadowBolt: 5,
    },
    pet: null, sacrifice: 'imp', oil: 'spellstone',
    // Round 186 (user: find the best rotation global by global): the user's order + Siphon Life after Corruption (+0.3%), Life Tap
    // below 40% (was 60%) and only right after a full Wrack — 6 s after the last mana spent, when Spirit regeneration starts at
    // once (+0.7%); 664.9 → 672.8 Undead, 10,000 fights. The decision search found nothing else that repeats (04_EXPLORATION §63).
    // Round 187 (user: "remove siphon life from wrack DS. it might be good at the default values but becomes worse very quickly"):
    // Siphon Life taken out of the priority (talent kept: Wrack needs it). Measured: +3.6% at gear level 0, +0.6% at the default
    // gear, +0.3% at levels 4–7 (Build Scaling levels, 10,000 fights) — its share shrinks with gear; the user's call.
    // Patch of 2026-11-10 (Soul Siphon counts only Corruption, Bane of Agony and Siphon Life; Wrack makes them tick twice as fast):
    // Bane of Agony instead of Bane of Doom and Siphon Life back in: +16.6% over the old priority at the default gear,
    // +17 to +21% at Build Scaling levels 0-7 (3,000 fights, Undead).
    // Round 200 (user chose it; +0.27 … +0.39% on 4 test sets of 10,000 fights: default gear, a second seed, 250 SP, 1000 SP):
    // a Shadow Trance proc is used only once it has 8 s or less left, so a proc during Wrack does not cut the channel at once
    // (the DoTs tick twice as fast only while Wrack channels), and Corruption comes before Bane of Agony.
    // Round 219 (user chose "best per build"): Activate trinket right above the filler (+0.17% / +0.22% / +0.13%).
    // Round 248 (user: "double check the amplify curse+racial+trinket timings for wrack"): the cooldown rule of builds that
    // never cast Doom (engine/sim.js ampHold): potion at the first Wrack, Blood Fury / Power Infusion with the last 17 s of the
    // amplified Bane of Agony (+12.2 / +4.3 / +5.1 DPS at 60 / 120 / 180 s, Orc). Weakness Analyzer stays at the first Wrack
    // (with the amplified Bane's last 16 / 10 s: −0.4 / −1.0 at 180 s; above the DoTs: −1.5); Amplify on the 2nd Bane: −1.0.
    // Round 288 (user: "yes do it as one package."): with the channel-end delay of 150 ms (fight.channelEndDelayMs, Warcraft Logs:
    // ~155 ms after a full Wrack) we measured casting Wrack again on itself after its 5th tick (the Wrack filler's number, 150 ms
    // after the tick, the same reaction time): +1.84 ± 0.18 DPS at latency 0 (950.85 → 952.69, Orc, page defaults, 20 × 1,000
    // fights paired; after the 4th tick −6.53, the 3rd −27.50; right on the tick +3.87), but +0.32 at 20 ms latency, −11.3 at 40,
    // −9.5 at 50, −7.7 at 100. The gain is a timing artifact: the hasted GCD (1.47 s) starts a Wrack 30 ms before Corruption's
    // half-way extra tick, whose next one then falls into the 150 ms after a full Wrack; any latency moves it. So the number
    // stays 0 here (main: "leave it at 0").
    // Round 301 (user: "do 1": search the Wrack DS rotation again, clear wins applied): +6.46 ± 0.16 DPS at the page defaults
    // (951.47 → 957.93, Orc, 20 × 1,000 fights paired). A DoT cast or a full Wrack leaves you free: less than 1.9 s since the last
    // mana spent (the global cooldown of that cast) or 5.5 s and more (the 6 s of a Wrack are over). A running Wrack is not free.
    // - Shadow Trance at once when free; a running Wrack is cut for it only with 6 s or less left (was: 8 s, free or not).
    // - rules: Bane of Agony with ≤ 1 s and Siphon Life with ≤ 2 s left are recast early when free, right above their own actions,
    //   which keep doing the rest (missing → recast, also in a running Wrack).
    rotation: ['curseOfElements', 'deathCoilFinisher', 'corruption', 'rule:0', 'baneOfAgony', 'shadowTrance', 'rule:1', 'siphonLife', 'lifeTapNeed', 'activateTrinket', 'wrack'],
    rules: [
      { spell: 'baneOfAgony', when: { t: 'all', c: [{ t: 'dot', spell: 'baneOfAgony', op: '<=', v: 1 },
        { t: 'any', c: [{ t: 'fsr', op: '<', v: 1.9 }, { t: 'fsr', op: '>=', v: 5.5 }] }, { t: 'paysOff', spell: 'baneOfAgony' }] } },
      { spell: 'siphonLife', when: { t: 'all', c: [{ t: 'dot', spell: 'siphonLife', op: '<=', v: 2 },
        { t: 'any', c: [{ t: 'fsr', op: '<', v: 1.9 }, { t: 'fsr', op: '>=', v: 5.5 }] }, { t: 'paysOff', spell: 'siphonLife' }] } },
    ],
    actWhen: { lifeTapNeed: { t: 'fsr', op: '>=', v: 6 },
      shadowTrance: { t: 'any', c: [{ t: 'aura', aura: 'shadowTrance', op: '<=', v: 6 }, { t: 'fsr', op: '<', v: 1.9 }, { t: 'fsr', op: '>=', v: 5.5 }] } },
    params: { lifeTapNeed: { pct: 40, sec: 25 } },
  },
];
