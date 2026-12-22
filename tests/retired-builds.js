// Builds that were on the sheet until round 110 (user: taken off the sheet) — and, last in the list, Demo Pact Shadow Bolt
// Imp, taken off in round 122, and Aff Pact Shadow Bolt Succubus, taken off in round 160 (user: nothing Demo Pact Shadow Bolt
// does not already give), and Destro Incinerate Imp, taken off in round 166 (user: it does worse than the Succubus one). Kept here, exactly as they were, because
// tests of earlier rounds use them (drain filler, Demonic Brand upkeep, filler talents, Life Tap settings …).
// WL.findBuild(key): a build of the sheet, else one of these.
window.WL = window.WL || {};

WL.RETIRED_BUILDS = [
  {
    key: 'aff_pact_fire', short: 'Aff Pact Fire Imp',
    name: 'Affliction/Demonology – Pact, Imp out, Fire',
    notes: '15/31/5 (round 10). Suppression, Pandemic and Malediction with the Imp Pact tree. Searing Pain filler. Unchanged in round 16 (local optimum). Round 71: Death Coil as the finisher on top +0.22% (10,000 fights). Round 74 (user: apply Demonic Brand early): the Brand upkeep near the top of the priority +0.16% (10,000 fights).',
    talents: {
      suppression: 5, improvedCorruption: 2, improvedLifeTap: 2, grimReach: 2, soulHarvesting: 1, pandemic: 3,
      unholyPower: 5, improvedImp: 3, felVitality: 3, demonicEnergies: 2, demonicSacrifice: 1, masterSummoner: 2,
      decimation: 2, demonicBrand: 3, soulLink: 1, demonicKnowledge: 3, masterDemonologist: 5, demonicPact: 1,
      bane: 5,
    },
    pet: 'imp', sacrifice: 'succubus', oil: 'firestone',
    rotation: ['deathCoilFinisher', 'bane', 'searingPainBrand', 'curseOfElements', 'corruption', 'immolate', 'lifeTapPet', 'soulFire', 'lifeTapBelow', 'searingPain'],
    params: { lifeTapBelow: { pct: 80, sec: 45 } },   // round 105 (user): Life Tap below 80% mana with more than 45 s left, +0.93% (10,000 fights)
  },
  {
    key: 'demo_pact_succ_fire', short: 'Demo Pact Fire Succubus',
    name: 'Demonology – Pact, Succubus out, Searing Pain',
    notes: '2/31/18 (new in round 16; hill-climb −2 Improved Shadow Bolt +2 Aftermath, +0.7%). Same Succubus Pact tree with a Fire filler: Searing Pain keeps Demonic Brand up by itself, Firestone. Round 25: Soul Fire during Decimation added before the filler (+1.8%, 10,000 fights). Round 71: Death Coil as the finisher on top +0.18% (10,000 fights). Round 74 (user: apply Demonic Brand early): the Brand upkeep near the top of the priority +0.09% (10,000 fights).',
    talents: {
      suppression: 1, improvedCorruption: 1,
      unholyPower: 5, felVitality: 3, demonicEnergies: 2, demonicSacrifice: 1, improvedSayaad: 3, masterSummoner: 2,
      decimation: 2, demonicBrand: 3, soulLink: 1, demonicKnowledge: 3, masterDemonologist: 5, demonicPact: 1,
      bane: 5, cataclysm: 3, aftermath: 2, ruin: 5, agonizingFlames: 3,
    },
    pet: 'succubus', sacrifice: 'imp', oil: 'firestone',
    rotation: ['deathCoilFinisher', 'bane', 'searingPainBrand', 'curseOfElements', 'immolate', 'corruption', 'soulFire', 'lifeTapBelow', 'searingPain'],   // round 25: + Soul Fire during Decimation (+1.8%)
    params: { lifeTapBelow: { pct: 70, sec: 45 } },   // round 105 (user): Life Tap early; round 109 (search redone after the cooldown fix): 70% / 45 s, +0.93% (was 80% / 60 s, +0.76%)
  },
  {
    key: 'aff_pact_succ_drain', short: 'Aff Pact Drain Life Succubus',
    name: 'Affliction/Demonology – Pact, Succubus out, Drain Life',
    notes: '20/31/0 (new in round 24, user: drain-filler builds). Improved Drains 3/3, Pandemic, Nightfall (instant Shadow Bolts via Shadow Trance), Malediction, Improved Life Tap with the Succubus Pact tree; Drain Life filler. Hill-climbed from a 20/31/0 start (−1 Improved Bane of Agony +1 Improved Corruption, −2 Malevolence +2 Improved Life Tap); rotation order within 0.1% of the best of 720. About 13% behind the Shadow Bolt builds: Drain Life does ~210 damage per cast-second vs ~490 for Shadow Bolt, even with Improved Drains. Deep-Affliction Wrack builds are 23–29% behind (04_EXPLORATION §13). Round 71: Death Coil as the finisher on top +0.17% (10,000 fights). Round 82 (2-minute default fight, user): Searing Pain in the execute phase above Soul Fire +1.35% (587.98 → 595.92 Human, 10,000 fights); best race now Undead.',
    talents: {
      suppression: 5, improvedCorruption: 1, improvedLifeTap: 2, improvedDrains: 3, grimReach: 2, pandemic: 3, amplifyCurse: 1, nightfall: 2, malevolence: 1,
      unholyPower: 5, felVitality: 3, demonicEnergies: 2, demonicSacrifice: 1, improvedSayaad: 3, masterSummoner: 2,
      decimation: 2, demonicBrand: 3, soulLink: 1, demonicKnowledge: 3, masterDemonologist: 5, demonicPact: 1,
    },
    pet: 'succubus', sacrifice: 'imp', oil: 'spellstone',
    rotation: ['deathCoilFinisher', 'bane', 'curseOfElements', 'shadowTrance', 'searingPainBrand', 'corruption', 'immolate', 'searingPainExecute', 'soulFire', 'lifeTapBelow', 'drainLife'],   // round 25: + Soul Fire during Decimation (+1.1%); round 82: + Searing Pain at execute
    params: { lifeTapBelow: { pct: 60, sec: 10 } },   // round 105 (user): Life Tap below 60% mana with more than 10 s left, +0.60% (10,000 fights)
  },
  {
    key: 'aff_succ_sb', short: 'Aff Shadow Bolt Succubus',
    name: 'Affliction (25 points) – Succubus out, Shadow Bolt',
    notes: '25/24/2 (new in round 28, user: always show the best build with at least 25 Affliction points). Best of 24 starting builds (25/26/0, 30/21/0, 31/20/0 Wrack, 30/0/21, 40/11/0 families; Shadow Bolt / Wrack / Searing Pain fillers — Drain Life fillers lost in round 24; Succubus / Imp / sacrifice) after hill-climbs kept at >= 25 Affliction points (04_EXPLORATION §16): the climb from 30/21/0 moved Shadow Mastery out into Demonic Knowledge, Soul Link and Bane (moves >= +0.5% only). No Demonic Pact (needs 31 Demonology), so no sacrifice: the Succubus is out with Improved Sayaad, Demonic Brand, Soul Link and Demonic Knowledge. About 13% behind the best build. Every action pays (without Siphon Life -1.4%, Soul Fire -0.6%); best of 720 priority orders +0.37% (kept); Spellstone > Firestone. Round 29 (user checks, 10,000 fights): Master Summoner / Demonic Energies -> Demonic Embrace give identical DPS (none of the three adds damage; the Succubus never runs out of mana, so Demonic Energies does nothing here — the points are only row-gate fillers; Embrace is +0.01% per point for Undead via Touch of the Grave); Bane 2 -> Shadow Mastery 2 -0.74%, -> Soul Siphon 3/3 -1.74% (drains only). Round 30 (user): Master Summoner 1 -> Demonic Embrace, Demonic Energies 2 -> 1 (+1 Embrace) adopted anyway — same DPS, more Stamina (and slightly more Touch of the Grave for Undead). Round 61 (v52 defaults): -1 Soul Siphon (it only helps drains) -1 Improved Corruption +2 Malevolence (5/5): +0.51% Undead (598.60 -> 601.67), +0.49% Human, 10,000 fights (04_EXPLORATION §28). Round 71: Death Coil as the finisher on top +0.39% (10,000 fights). Round 82 (2-minute default fight, user): Searing Pain in the execute phase above the Shadow Bolt filler +0.53% (595.17 → 598.33 Undead, 10,000 fights).',
    talents: {
      suppression: 5, improvedCorruption: 4, improvedLifeTap: 2, grimReach: 2, soulHarvesting: 2, felConcentration: 1, pandemic: 3, malevolence: 5, siphonLife: 1,   // round 61: -1 Soul Siphon -1 Improved Corruption +2 Malevolence
      unholyPower: 5, demonicEmbrace: 2, felVitality: 3, demonicEnergies: 1, improvedSayaad: 3, demonicSacrifice: 1,
      decimation: 2, demonicBrand: 3, soulLink: 1, demonicKnowledge: 3,
      bane: 2,
    },
    pet: 'succubus', sacrifice: null, oil: 'spellstone',
    rotation: ['deathCoilFinisher', 'bane', 'curseOfElements', 'searingPainBrand', 'corruption', 'siphonLife', 'immolate', 'soulFire', 'searingPainExecute', 'lifeTapBelow', 'shadowBolt'],   // round 82: + Searing Pain at execute
    params: { lifeTapBelow: { pct: 60, sec: 10 } },   // round 105 (user): Life Tap below 60% mana with more than 10 s left, +0.84% (10,000 fights)
  },
  {
    key: 'ds_ruin_classic', short: 'DS Ruin (classic)',
    name: 'DS Ruin (classic) – Demonic Sacrifice (Imp) / Destruction, Shadow Bolt',
    notes: '22/11/18; round 83 (user: adopt the round 82 search result −2 Improved Corruption +2 Improved Life Tap, +1.20% at 120 s, 565.60 → 572.37 Human, 10,000 fights). Round 65 (user): the classic Demonic Sacrifice / Ruin layout — Suppression, Improved Corruption, Malediction 2, Pandemic, Nightfall, Malevolence; Demonic Embrace, Fel Vitality, Demonic Aegis, Demonic Sacrifice; Bane, Improved Shadow Bolt, Ruin, Agonizing Flames. Imp sacrificed (+15% Shadow; Succubus sacrifice +15% Fire is -10%), no pet out, Spellstone; Human best. Priority = best of all 120 orders (+0.35%); without Bane -14.8%, Corruption -9.1%, Curse of the Elements -8.4%, Immolate -2.3%, Shadow Trance neutral; Searing Pain filler -17.5%. Shadow Bolt Rank 2 filler +1.1% if Forever had no low-rank penalty (A70) — not used; Rank 2 since gutted in Forever, removed round 81 (04_EXPLORATION §30). Round 71: Death Coil as the finisher on top +0.50% (10,000 fights).',
    talents: {
      suppression: 5, improvedCorruption: 3, improvedLifeTap: 2, grimReach: 2, pandemic: 3, nightfall: 2, malevolence: 5,   // round 82/83: −2 Improved Corruption +2 Improved Life Tap
      demonicEmbrace: 5, felVitality: 3, demonicAegis: 2, demonicSacrifice: 1,
      bane: 5, improvedShadowBolt: 5, ruin: 5, agonizingFlames: 3,
    },
    pet: null, sacrifice: 'imp', oil: 'spellstone',
    rotation: ['deathCoilFinisher', 'bane', 'corruption', 'immolate', 'shadowTrance', 'curseOfElements', 'lifeTapBelow', 'shadowBolt'],
    params: { lifeTapBelow: { pct: 50, sec: 25 } },   // round 105 (user): Life Tap below 50% mana with more than 25 s left, +0.37% (10,000 fights)
  },
  {
    key: 'demo_pact_imp_sb', short: 'Demo Pact Shadow Bolt Imp',
    name: 'Demonology – Pact, Imp out, Shadow Bolt',
    notes: '2/31/18. Succubus sacrificed (+15% Fire for Immolate and Soul Fire) with the Imp out (Improved Imp, Demonic Energies). Shadow Bolt is the filler; in the execute phase Soul Fire and Searing Pain take over (Decimation). Demonic Brand is at 2/3 on purpose: the Imp uses up its charges before the brand runs out, so the third point would add nothing — the spare point sits in Improved Health Funnel.',
    talents: {
      suppression: 1, improvedCorruption: 1, improvedHealthFunnel: 1,   // round 61: -1 Suppression +1 Improved Corruption; Health Funnel = row-1 filler for the Brand point
      unholyPower: 5, improvedImp: 3, felVitality: 3, demonicEnergies: 2, demonicSacrifice: 1, masterSummoner: 2,
      decimation: 2, demonicBrand: 2, soulLink: 1, demonicKnowledge: 3, masterDemonologist: 5, demonicPact: 1,
      improvedShadowBolt: 2, bane: 5, cataclysm: 3, ruin: 5, agonizingFlames: 3,
    },
    pet: 'imp', sacrifice: 'succubus', oil: 'spellstone',
    rotation: ['deathCoilFinisher', 'searingPainBrand', 'lifeTapPet', 'bane', 'curseOfElements', 'immolate', 'corruption', 'soulFire', 'searingPainExecute', 'lifeTapBelow', 'shadowBolt'],   // round 82: + Searing Pain at execute
    params: { lifeTapBelow: { pct: 60, sec: 10 } },   // round 105 (user): Life Tap below 60% mana with more than 10 s left, +1.43% (10,000 fights)
  },
  {
    key: 'aff_pact_succ_sb', short: 'Aff Pact Shadow Bolt Succubus',
    name: 'Affliction/Demonology – Pact, Succubus out, Shadow Bolt',
    notes: '8/31/12. The same Succubus Pact tree with a small Affliction side: Suppression 5/5, Improved Corruption and Improved Life Tap, then Bane, Improved Shadow Bolt and Ruin. Imp sacrificed (+15% Shadow), Succubus out, Shadow Bolt filler, Searing Pain to keep Demonic Brand up.',
    talents: {
      suppression: 5, improvedCorruption: 1, improvedLifeTap: 2,   // round 149 (user; patch 2026-10-16: Malediction gone): −1 Malediction +1 Improved Corruption; then (user: "adopt both", search +0.90%): −3 Pandemic +3 Improved Shadow Bolt, −2 Improved Corruption +2 Ruin
      unholyPower: 5, felVitality: 3, demonicEnergies: 2, demonicSacrifice: 1, improvedSayaad: 3, masterSummoner: 2,
      decimation: 2, demonicBrand: 3, soulLink: 1, demonicKnowledge: 3, masterDemonologist: 5, demonicPact: 1,
      improvedShadowBolt: 5, bane: 5, ruin: 2,
    },
    pet: 'succubus', sacrifice: 'imp', oil: 'spellstone',
    rotation: ['deathCoilFinisher', 'bane', 'curseOfElements', 'searingPainBrand', 'corruption', 'immolate', 'lifeTapBelow', 'shadowBolt'],
    params: { lifeTapBelow: { pct: 80, sec: 45 } },   // round 105 (user): Life Tap below 80% mana with more than 45 s left, +0.43% (10,000 fights)
  },
  {
    key: 'destro_incin_imp', short: 'Destro Incinerate Imp',
    name: 'Destruction – Incinerate, Imp out',
    notes: '14/6/31. Incinerate with Shadow and Flame, Conflagrate and Shadowburn, the Imp out with Improved Imp. The Affliction points go to Suppression, Improved Corruption, Improved Life Tap, Pandemic and Amplify Curse. With a second target, Bane of Havoc copies part of your damage to it.',
    talents: {
      suppression: 5, improvedCorruption: 3, improvedLifeTap: 2, pandemic: 3, amplifyCurse: 1,
      unholyPower: 2, improvedImp: 3, demonicEnergies: 1,
      bane: 5, cataclysm: 3, aftermath: 3, ruin: 5, shadowburn: 1, agonizingFlames: 3, conflagrate: 1,
      baneOfHavoc: 1, fireAndBrimstone: 3, shadowAndFlame: 5, incinerate: 1,
    },
    pet: 'imp', sacrifice: null, oil: 'firestone',
    // Round 130 (user): Curse of the Elements moved up from after Conflagrate to right after Immolate — with level resistance
    // on (round 118) every hit before the curse can be partly resisted. +0.2% for every race (10,000 fights).
    rotation: ['deathCoilFinisher', 'bane', 'corruption', 'immolate', 'curseOfElements', 'lifeTapPet', 'conflagrate', 'shadowburn', 'lifeTapBelow', 'incinerate'],
    params: { lifeTapBelow: { pct: 40, sec: 60 } },   // round 105 (user): Life Tap below 40% mana with more than 60 s left, +0.32% (10,000 fights)
  },
  // Round 186 (user): SM Ruin deleted and Wrack Succubus replaced by Wrack DS — kept as fixtures (tests of rounds 65–185).
  {
    key: 'sm_ruin_classic', short: 'SM Ruin',   // round 160 (user): was 'SM Ruin (classic)'; the key stays
    name: 'SM Ruin – Affliction / Destruction, Succubus out, Shadow Bolt',
    notes: '30/0/21. The classic Shadow Mastery / Ruin layout: Suppression, Improved Corruption, Improved Life Tap, Pandemic, Amplify Curse, Improved Bane of Agony, Malevolence, Nightfall, Siphon Life and Shadow Mastery with Bane, Improved Shadow Bolt, Cataclysm, Ruin and Agonizing Flames. No Demonology, so nothing is sacrificed: the Succubus is out. Shadow Bolt filler, instant Shadow Bolts on Shadow Trance.',
    talents: {
      suppression: 5, improvedCorruption: 4, improvedLifeTap: 2, pandemic: 3, amplifyCurse: 1, improvedBaneOfAgony: 2, malevolence: 5, nightfall: 2,
      siphonLife: 1, shadowMastery: 5,   // round 149 (user; patch 2026-10-16: Malediction gone): −5 Malediction +2 Improved Corruption +1 Amplify Curse +2 Improved Bane of Agony
      bane: 5, improvedShadowBolt: 5, cataclysm: 3, ruin: 5, agonizingFlames: 3,   // round 82/83: −3 Improved Corruption +3 Cataclysm
    },
    pet: 'succubus', sacrifice: null, oil: 'spellstone',
    rotation: ['deathCoilFinisher', 'bane', 'corruption', 'shadowTrance', 'siphonLife', 'curseOfElements', 'immolate', 'lifeTapNeed', 'shadowBolt'],
    params: { lifeTapNeed: { pct: 40, sec: 25 } },   // round 168 (user): Life Tap only when the rest of the fight needs it and no free mana is ready, same numbers (default settings ±0.00%, max buffs +0.1 … +5.9%). Round 105 (user): Life Tap below 40% mana with more than 25 s left, +0.23% (10,000 fights)
  },
  {
    key: 'wrack_succubus', short: 'Wrack Succubus',
    name: 'Wrack Succubus – Affliction (Wrack) / Destruction (Improved Shadow Bolt), Succubus out',
    notes: '33/0/18. Deep Affliction with Wrack as the filler: while it channels, Corruption and Bane of Agony deal 10% more. Suppression, Improved Corruption, Improved Life Tap, Pandemic, Amplify Curse, Malevolence, Siphon Life, Nightfall, Shadow Mastery, Soul Siphon and Improved Bane of Agony, with Bane, Improved Shadow Bolt, Ruin and Agonizing Flames on the Destruction side. Wrack is the main filler: it channels whenever Corruption, Bane of Agony and Siphon Life all have at least 4 s left, and Shadow Bolt fills the gaps (Shadow Trance procs, and while a DoT needs refreshing soon). Succubus out, Bane of Agony only (never Bane of Doom).',
    talents: {
      suppression: 5, improvedCorruption: 3, improvedLifeTap: 2, pandemic: 3, amplifyCurse: 1, malevolence: 5, siphonLife: 1, nightfall: 2,
      shadowMastery: 5, soulSiphon: 3, wrack: 1, improvedBaneOfAgony: 2,
      improvedShadowBolt: 5, bane: 5, ruin: 5, agonizingFlames: 3,   // round 149 follow-up (user: "adopt both", search +3.54%): −2 Improved Corruption +1 Amplify Curse +1 Ruin, −3 Improved Drains +3 Agonizing Flames.   // round 149 (user; patch 2026-10-16: Malediction gone): −5 Malediction +2 Improved Life Tap +3 Ruin
    },
    pet: 'succubus', sacrifice: null, oil: 'spellstone',
    rotation: ['deathCoilFinisher', 'baneOfAgony', 'corruption', 'curseOfElements', 'immolate', 'wrack', 'shadowTrance', 'siphonLife', 'lifeTapNeed', 'shadowBolt'],   // round 185 (user: Wrack the main filler; patch 2026-11-03): Wrack above Shadow Trance, ISB upkeep removed, Siphon Life after Shadow Trance (+5.9%); round 168: Shadow Bolt when Wrack waits
    // Round 168 (user: "2 yes"): Wrack only while Corruption, Bane of Agony and Siphon Life all have at least 4 s left (+2.0%, 10,000 fights).
    actWhen: { wrack: { t: 'all', c: [{ t: 'dot', spell: 'corruption', op: '>=', v: 4 }, { t: 'dot', spell: 'baneOfAgony', op: '>=', v: 4 }, { t: 'dot', spell: 'siphonLife', op: '>=', v: 4 }] } },
    params: { lifeTapNeed: { pct: 60, sec: 25 } },   // round 168 (user): Life Tap only when the rest of the fight needs it and no free mana is ready, same numbers (default settings ±0.00%, max buffs +0.1 … +5.9%). Round 105 (user): Life Tap below 60% mana with more than 25 s left, +0.21% (10,000 fights)
  },
];

// Round 383: Shadow Demo as it was until v288 — Shadow Bolt at the highest rank only, "Life Tap when needed" (not in Bane of Doom's
// last 15 s) — for the tests that need a build which taps, or a filler of one rank. A fresh copy each time.
WL.oldShadowDemo = function () {
  var b = JSON.parse(JSON.stringify(WL.BUILDS.filter(function (x) { return x.key === 'demo_pact_succ_sb'; })[0]));
  delete b.ranks;
  b.rotation = ['curseOfElements', 'deathCoilFinisher', 'bane', 'searingPainBrand', 'corruption', 'lifeTapNeed', 'activateTrinket', 'shadowBolt'];
  b.actWhen = { lifeTapNeed: { t: 'any', c: [{ t: 'dot', spell: 'baneOfDoom', op: '<=', v: 0 }, { t: 'dot', spell: 'baneOfDoom', op: '>=', v: 15 }] } };
  b.params = { searingPainBrand: { sec: 3 }, lifeTapNeed: { pct: 80, sec: 45 } };
  return b;
};
WL.findBuild = function (key) {
  return WL.BUILDS.concat(WL.RETIRED_BUILDS).filter(function (b) { return b.key === key; })[0];
};
