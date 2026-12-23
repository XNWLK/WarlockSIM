// Per-spell static values for one build + race: cast time, cost, crit chance, crit multiplier, damage multipliers.
// "Static" = does not change during the fight. Dynamic modifiers (CoE, ISB, Wrack, Shadow and Flame, Blood Fury,
// Berserking, Eureka, Decimation, Soul Siphon, Incinerate-vs-Immolate) are applied in engine/sim.js.
window.WL = window.WL || {};

// Round 331 [A146]: how far away (yards) a target may stand for a spell or item to hit it.
//   range > 0 with a radius   aimed at a spot up to `range` away, hits everything within `radius` of it (Rain of Fire, Dense
//                             Dynamite, Thorium Grenade): range + radius
//   range 0 with a radius     around you (Hellfire, Goblin Sapper Charge): radius
//   range > 0 without one     on the target: range ·  range 0 without one: on yourself (Life Tap): any distance (Infinity)
WL.reachOf = function (range, radius) { return range > 0 ? range + (radius > 0 ? radius : 0) : radius > 0 ? radius : Infinity; };
// Your distance to the boss (fight.distance, yards; 0 = right at it). Every enemy of the fight stands there.
WL.fightDistance = function (cfg) { var d = +(cfg && cfg.fight && cfg.fight.distance); return isFinite(d) && d > 0 ? d : 0; };
// true = something with this reach hits a target at the fight's distance
WL.inReach = function (cfg, reach) { var d = WL.fightDistance(cfg); return !d || reach >= d - 1e-9; };

WL.buildSpellTable =function (build, stats, cfg) {
  cfg = WL.cfgFor(build, cfg);   // round 211: Pre-BiS gear per build
  var tv = function (k, f) { return WL.talentValue(build, k, f); };
  var immoRed = WL.gearCastRed ? WL.gearCastRed(cfg, 'immolate') : 0;   // round 379: the PvP sets' bonus [A156]
  var table = {}, SPELLS = WL.spellsFor(cfg, build);      // trainer ranks, or AQ20 book ranks (round 42); the build's own ranks (round 317)
  Object.keys(SPELLS).forEach(function (key) {
    var s = SPELLS[key];
    if (s.talent && !build.talents[s.talent]) return;       // untalented spell not available
    table[key] = entryOf(key, s);
    if (s.nf) table[key].nf = entryOf(key, s.nf);           // round 317: the Shadow Bolt rank cast under Shadow Trance (Nightfall)
  });
  return table;
  function entryOf(key, s) {
    var e = { key: key, spell: s, notes: [] };

    // Cast time (before haste).
    var cast = s.cast || 0;
    if (WL.isShadowBolt(key) || key === 'immolate' || key === 'incinerate') cast -= tv('bane', 'castRed');   // Bane: Shadow Bolt, Immolate, Incinerate
    if (key === 'immolate' && immoRed) { cast -= immoRed; e.setCast = immoRed; }
    if (key === 'soulFire') cast -= tv('bane', 'sfCastRed');
    if (key === 'corruption') cast -= tv('improvedCorruption', 'castRed');
    e.cast = Math.max(0, +cast.toFixed(3));

    // Cooldown.
    e.cd = s.cd || 0;
    if (key === 'soulFire' && tv('decimation')) e.cd = s.cd * (1 - tv('decimation', 'sfCdRedPct') / 100);

    // Range in yards (0 = self). Patch 2026-10-16 (user, round 150): Destructive Reach +10 / 20% on Destruction spells only
    // (rounds 3–149: every spell with a range), Grim Reach +10 / 20% on Affliction spells; no spell gets both (Corruption with
    // both talents at 2/2: 36 yd). [A78][A94]
    // Round 331 (user: "grim reach and destructive reach aren't implemented"): the fight engine uses it. e.reach = how far away
    // the target may stand for the spell to hit it (WL.reachOf); with fight.distance set (Fight & pets → Your distance to the
    // boss) a spell whose reach is shorter is never cast — the priority skips it. Distance 0 (the default): every spell reaches. [A146]
    var reach = s.tree === 'destruction' ? tv('destructiveReach', 'rangePct') : s.tree === 'affliction' ? tv('grimReach', 'rangePct') : 0;
    e.range = s.range ? +(s.range * (1 + reach / 100)).toFixed(2) : 0;
    if (s.radius) e.radius = s.radius;                       // area spells; Destructive Reach's radius part does not list them [A79]
    e.reach = WL.reachOf(e.range, e.radius);

    // Mana cost. Cataclysm: Destruction spells. [talent text]
    e.cost = s.cost || 0;
    if (s.tree === 'destruction' && tv('cataclysm')) { e.costRed = tv('cataclysm', 'costRedPct') / 100; e.cost *= 1 - e.costRed; }   // costRed: Eureka!'s 10% adds to it (round 390)

    // Spell power for this spell's school.
    e.sp = stats.sp + (stats.schoolSp[s.school] || 0);
    e.school = s.school;                                      // round 166: school-only trinket spell power (Frozen Heart)

    // Crit chance.
    e.critPct = stats.critPct;
    if (s.school === 'shadow' && !cfg.gear.critIncludesAll) e.critPct += tv('malevolence', 'shadowCritPct');  // already in the sheet total otherwise
    if (key === 'searingPain') e.critPct += tv('agonizingFlames', 'spCritPct');
    if (key === 'conflagrate') e.critPct += tv('fireAndBrimstone', 'conflagCritPct');

    // Crit multiplier: base bonus 50% [A06], raised by Ruin (Destruction spells) and Pandemic (listed spells).
    var bonus = cfg.combat.critMultiplier - 1, bonusPct = 0;
    if (s.tree === 'destruction') bonusPct += tv('ruin', 'critBonusPct');
    if (WL.PANDEMIC_SPELLS.indexOf(key) >= 0) bonusPct += tv('pandemic', 'critBonusPct');
    e.critMult = 1 + bonus * (1 + bonusPct / 100);

    // Static damage multipliers (round 43, A16 / A68 — from the talents' effect types on Wowhead Forever):
    //  * auras ("Mod Damage Done %": Demonic Sacrifice, Master Demonologist, Soul Link) multiply;
    //  * talent spell modifiers ADD UP within their modifier group and the groups multiply with the auras:
    //    op0  "Modifies Damage/Healing Done" (direct hits):  Shadow Mastery (Shadow spells), Agonizing Flames
    //         (Destruction spells); live in the sim: Decimation
    //    op22 "Modifies Periodic Damage/Healing Done" (ticks): Shadow Mastery, Agonizing Flames (Immolate), Improved Drains;
    //         Malediction was here until the patch of 2026-10-16.
    //    Round 391: Improved Corruption and Improved Bane of Agony MULTIPLY with that group (they added until round 390):
    //    combat logs, 47,161 ticks: 87% match the multiplied formula to the point, 1% the added one.
    //    Round 392: so does Aftermath on Immolate's hit (logs: 256 of 315 hits at 1.65 / 1.54 / 1.32, none at 1.60 / 1.50 / 1.30), and Eureka! (engine/sim.js).
    //  Until round 42 every one of them multiplied.
    var aura = (stats.mult[s.school] || 1) * stats.mult.all;
    var sm = s.school === 'shadow' ? tv('shadowMastery', 'shadowPct') : 0;
    var agf = s.tree === 'destruction' && !s.noAgonizingFlames ? tv('agonizingFlames', 'dmgPct') : 0;   // not Hellfire [A79]
    var op0 = sm + agf;
    var op22 = sm + agf
      + (s.drain && !s.noImprovedDrains ? tv('improvedDrains', 'dmgPct') : 0);   // not Wrack (2026-11-03 patch)
    e.op0 = op0 / 100; e.op22 = op22 / 100;                   // kept for the live additive effect (Decimation)
    e.ownDot = (key === 'corruption' ? tv('improvedCorruption', 'dmgPct') : key === 'baneOfAgony' ? tv('improvedBaneOfAgony', 'dmgPct') : 0) / 100;
    e.ownHit = (key === 'immolate' ? tv('aftermath', 'immoInitPct') : 0) / 100;
    e.directMult = aura * (1 + e.op0) * (1 + e.ownHit);
    e.periodicMult = aura * (1 + e.op22) * (1 + e.ownDot);

    // Pre-computed un-crit, un-buffed damage (for display and tests).
    if (s.base != null) e.directDmg = (s.base + s.coef * e.sp) * e.directMult;
    if (s.tickBase != null) {
      e.ticks = Math.round(s.duration / s.tickEvery);
      e.tickDmg = (s.tickBase + s.tickCoef * e.sp) * e.periodicMult;   // average tick (Bane of Agony: its ramp is applied to tickBase per tick in the sim)
    }
    return e;
  }
};
