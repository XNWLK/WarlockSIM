// Round 392 (user: "do all"): two more findings from the raid logs. Aftermath multiplies with Agonizing Flames on Immolate's hit, and
// Eureka! (Gnome) multiplies with the talents (both were added to the talent group since round 43).
(function () {
  if (!WL.pageDefaultConfig) return;
  var find = function (k) { return JSON.parse(JSON.stringify(WL.findBuild(k))); };
  T.run('round 392: Aftermath on Immolate', function () {
    var b = find('destro_incin_ds'), c = WL.pageDefaultConfig(), im = WL.SPELLS.immolate, tv = function (k, f) { return WL.talentValue(b, k, f) / 100; };
    [[5, 1.65], [4, 1.54], [2, 1.32]].forEach(function (x) {       // the three ranks seen in the logs, with Agonizing Flames 3/3
      b.talents.aftermath = x[0]; b.talents.agonizingFlames = 3;
      var st = WL.computeStats(b, 'orc', c), t = WL.buildSpellTable(b, st, c).immolate, aura = (st.mult.fire || 1) * st.mult.all;
      T.near(t.directMult / aura, x[1], 1e-9, 'Aftermath ' + x[0] + '/5: × ' + x[1]);
      T.near(t.periodicMult / aura, 1 + tv('agonizingFlames', 'dmgPct'), 1e-9, '… not on its burn');
      T.near(t.directDmg, (im.base + im.coef * t.sp) * t.directMult, 1e-9, '… and in the damage shown');
      var e = WL.explainSpell(b, 'orc', c, 'immolate'); T.near(e.values.directCalc, e.values.direct, 1e-6, '… "show the maths" gives the same');
    });
  });
  T.run('round 392: Eureka! on Wrack ticks', function () {
    var b = find('wrack_ds'), c = WL.pageDefaultConfig(), cd = WL.RACES.gnome.racials.filter(function (x) { return x.dmgPct && x.effect === 'cooldown'; })[0];
    var ticks = function () { return WL.simulateOnce(b, 'gnome', c, { seed: 5, duration: 60, log: true }).log.filter(function (e) { return e.type === 'tick' && e.spell === 'wrack'; }); };
    var on = ticks(), was = cd.dmgPct, off; cd.dmgPct = 1e-9; try { off = ticks(); } finally { cd.dmgPct = was; }
    var q = on.map(function (e, i) { return e.dmg / off[i].dmg; }).filter(function (r) { return Math.abs(r - 1) > 1e-6; });
    T.ok(on.length === off.length && q.length > 0 && q.every(function (r) { return Math.abs(r - 1.1) < 0.006; }), q.length + ' Wrack ticks under Eureka!: each × 1.10 (rounded damage)');
  });
})();
