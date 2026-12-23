// Round 391 (user: "adopt both"): two findings of the desktop app's sim check over 20 raid combat logs (Forever, Dec 11 - 20, 2026).
//  1. Improved Corruption and Improved Bane of Agony multiply with Shadow Mastery (they were added).
//  2. Bane of Agony's ramp (50 / 100 / 150%) is on its base damage only; the part from spell power is the same in every tick.
(function () {
  if (!WL.pageDefaultConfig) return;
  var B = WL.SPELLS.baneOfAgony, tick = function (sp, i, m) { return (B.tickBase * B.ramp[i] + B.tickCoef * sp) * m; };

  T.run('round 391: logged Bane of Agony ticks', function () {
    // Ticks 1 - 4 / 5 - 8 / 9 - 12 of a Bane without Amplify Curse or Wrack, constant spell power; the game cuts the fraction off.
    [[538, [131, 163, 195]], [847, [188, 220, 252]]].forEach(function (x) {
      var got = [0, 4, 8].map(function (i) { return Math.floor(tick(x[0], i, 1.3915)); });
      T.eq(got.join(' / '), x[1].join(' / '), 'at ' + x[0] + ' spell power (all multipliers together 1.3915)');
    });
  });

  T.run('round 391: the fight uses them', function () {
    var b = JSON.parse(JSON.stringify(WL.findBuild('wrack_ds'))); b.rotation = ['baneOfAgony', 'corruption']; b.rules = []; b.groups = {}; delete b.timeline;
    b.talents = { shadowMastery: 5, improvedCorruption: 5, improvedBaneOfAgony: 2 }; b.pet = null; b.sacrifice = null;
    var c = WL.pageDefaultConfig(); c.combat.baseHitPct = c.combat.maxHitPct = 100; c.gear.hitPct = 0; c.fight.durationVarPct = c.fight.durationVarSec = 0; c.combat.levelResist.on = false; c.options.useCurseOfElements = false;
    ['buffs', 'debuffs', 'consumables'].forEach(function (g) { Object.keys(c[g]).forEach(function (k) { c[g][k].on = false; }); });
    if (c.gearBuilder) c.gearBuilder.on = false; c.gearMode = null;
    var t = WL.buildSpellTable(b, WL.computeStats(b, 'human', c), c), r = WL.simulateOnce(b, 'human', c, { seed: 11, duration: 25, log: true });
    var of = function (k) { return r.log.filter(function (e) { return e.type === 'tick' && e.spell === k; }).map(function (e) { return e.crit ? e.dmg / t[k].critMult : e.dmg; }); };
    var boa = of('baneOfAgony').slice(0, 12), co = of('corruption'), aura = t.siphonLife ? t.siphonLife.periodicMult / 1.1 : t.baneOfAgony.periodicMult / 1.21;
    T.near(t.corruption.periodicMult / aura, 1.21, 1e-9, 'Corruption: 1.10 × 1.10');
    T.near(t.baneOfAgony.periodicMult / aura, 1.21, 1e-9, 'Bane of Agony: 1.10 × 1.10');
    T.ok(boa.length === 12 && boa.every(function (d, i) { return Math.abs(d - tick(t.baneOfAgony.sp, i, t.baneOfAgony.periodicMult)) <= 1; }), '12 ticks of Bane of Agony: ' + boa.map(Math.round).join(' '));
    T.near(boa.reduce(function (a, d) { return a + d; }, 0), 12 * t.baneOfAgony.tickDmg, 6, 'a full Bane deals 12 average ticks, as before');
    T.ok(co.length > 0 && co.every(function (d) { return Math.abs(d - t.corruption.tickDmg) <= 1; }), 'Corruption ticks ' + t.corruption.tickDmg.toFixed(1));
    ['corruption', 'baneOfAgony'].forEach(function (k) {
      var x = WL.explainSpell(b, 'human', c, k), txt = JSON.stringify(x);
      T.ok(/multiplies/.test(txt) && Math.abs(x.values.tickCalc - x.values.tick) < 1e-6, k + ': "show the maths" has the step and its product is the engine\'s number');
    });
  });
})();
