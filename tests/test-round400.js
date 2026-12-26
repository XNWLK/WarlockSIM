// Round 400 tests (2026-12-26, Xn: "swap the boots enchant in the pre bis list from minor speed to speed. in the p1 bis swap them
// from the armor kit to speed as well"): the boots of the Realistic and the Phase 1 lists wear Speed (movement speed +8%, no stat).
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  T.run('Round 400: Speed on the boots', function () {
    T.group('Round 400: the lists and the gear made from them');
    var S = WL.SPEED_BOOTS, is = function (e) { return !!(e && e.custom && e.custom.name === 'Speed' && /\+8%/.test(e.custom.text) && !Object.keys(e.custom.stats).length); };
    T.ok(is(S), 'Speed: +8% movement speed, no stat');
    Object.keys(WL.P1_BIS).forEach(function (k) {
      T.ok(is(WL.preRaidBisEnchants(k).feet) && is(WL.P1_BIS_ENCHANTS[k].feet), k + ': the Realistic and the Phase 1 list');
      T.ok(is(WL.PRE_BIS_GEAR[k].enchants.feet) && is(WL.P1_BIS_GEAR[k].enchants.feet), k + ': the generated gear');
      T.eq(WL.MAX_BIS_GEAR[k].enchants.feet.id, 8492, k + ': the Max list keeps the armor kit');
      var gb = { on: true, slots: {}, enchants: {}, manual: {} }, P = WL.P1_BIS[k], E = WL.P1_BIS_ENCHANTS[k];
      Object.keys(P).forEach(function (s) { gb.slots[s] = { id: P[s] }; }); Object.keys(E).forEach(function (s) { gb.enchants[s] = typeof E[s] === 'number' ? { id: E[s] } : E[s]; });
      var a = WL.gearSheet(gb, WL.DEFAULT_CONFIG).enchants.sp; gb.enchants.feet = { id: 8492 };
      T.eq(WL.gearSheet(gb, WL.DEFAULT_CONFIG).enchants.sp - a, 6, k + ': 6 spell power less than with the armor kit');
    });
    T.ok(is(WL.P1_BIS_GEAR._common.enchants.feet) && is(WL.PRE_BIS_GEAR._common.enchants.feet), 'your own builds wear it too');

    T.group('Round 400: the BiS page');
    var dj = src('../private/bis-page/data.json'), lj = src('../private/bis-page/p1-lists.json'); if (!dj || !lj) { T.warn('private/bis-page not readable here'); return; }
    var D = JSON.parse(dj), L = JSON.parse(lj).builds;
    D.builds.concat(D.p1.builds).forEach(function (b, i) { T.eq(b.ench.feet + ' ' + b.enchWh.feet, 'Speed spell=1328948', (i < D.builds.length ? 'pre-raid ' : 'Phase 1 ') + b.key + ': Speed on the boots, with its Wowhead link'); });
    Object.keys(L).forEach(function (k) { T.eq(JSON.stringify(L[k].ench), JSON.stringify(WL.P1_BIS_ENCHANTS[k]), k + ': p1-lists.json and the sim have the same enchants'); });
  });
})();
