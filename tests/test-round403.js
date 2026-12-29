// Round 403 tests (2026-12-29, Xn: "how long is "pays off" though"; "yes add that"): from how much time left a DoT recast pays off,
// in seconds (WL.dotEndTimes), for the hover text on "still pays off" in the rotation priority [A69].
(function () {
  function cfg(f) { var c = WL.applyPageDefaults(JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG))); if (f) f(c); return c; }
  function build(k) { return WL.BUILDS.filter(function (b) { return b.key === k; })[0]; }
  function row(rows, k, tr) { return (rows || []).filter(function (x) { return x.spell === k && x.trance === !!tr; })[0]; }

  T.run('Round 403: the seconds', function () {
    T.group('Round 403: WL.dotEndTimes');
    var c = cfg(), b = build('wrack_ds'), a = WL.dotEndTimes(b, 'orc', c);
    var boa = row(a, 'baneOfAgony'), cor = row(a, 'corruption'), sl = row(a, 'siphonLife'), nf = row(a, 'corruption', true);
    T.ok(boa && cor && sl && nf, 'Wrack DS: Bane of Agony, Corruption, Siphon Life, and the ones with a Nightfall bolt ready');
    T.ok(boa.hi > 2 && boa.hi < 7 && cor.hi > 2 && cor.hi < 7, 'Bane of Agony and Corruption pay off within a few seconds: Wrack speeds them up (' + boa.hi.toFixed(1) + ' / ' + cor.hi.toFixed(1) + ' s)');
    T.ok(sl.hi > boa.hi && nf.hi > cor.hi + 3, 'Siphon Life needs longer, and so does a DoT that takes the place of a ready Nightfall bolt');
    T.ok(a.every(function (x) { return x.lo <= x.hi && x.hi < WL.PAY_WINDOW_S; }), 'lo ≤ hi, inside the window');
    T.ok(JSON.stringify(a) === JSON.stringify(WL.dotEndTimes(b, 'orc', c)), 'the same settings give the same seconds');
    WL.BUILDS.forEach(function (x) { if (!x.custom) T.ok((WL.dotEndTimes(x, 'orc', c, { fights: 40 }) || []).length > 0, x.key + ': has seconds'); });
    // Round 404 (found in the addon chat): a DoT weaker than the filler is still always recast while its whole time fits, as S.dotWorth does.
    [['gear.pierce 60', function (x) { x.gear.pierce = 60; }], ['100 Fire spell power', function (x) { x.gear.fireSp = 100; }]].forEach(function (z) {
      var weak = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); z[1](weak);
      var w = row(WL.dotEndTimes(build('destro_incin_ds'), 'orc', weak), 'corruption'), full = WL.SPELLS.corruption.duration + 2;
      T.ok(w && w.hi <= full, 'Incinerate DS with ' + z[0] + ': Corruption from ' + (w ? w.hi.toFixed(1) : '?') + ' s at the latest, not later than its full time');
    });
    T.ok(WL.dotEndTimes(b, 'orc', cfg(function (x) { x.options.dotEndCheck = false; })) === null, 'the end-of-fight check off: none');
    T.ok(WL.dotEndTimes({ key: 't403', short: 't', name: 't', notes: '', talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: ['shadowBolt'] }, 'orc', c) === null, 'a build without DoTs: none');
  });

  T.run('Round 403: looking changes nothing', function () {
    T.group('Round 403: the probe only reads');
    var c = cfg(function (x) { x.fight.duration = 70; });
    WL.BUILDS.forEach(function (b) {
      if (b.custom) return;
      var n = 0, p = WL.simulateOnce(b, 'orc', c, { seed: 9, duration: 70, log: true }),
        q = WL.simulateOnce(b, 'orc', c, { seed: 9, duration: 70, log: true, payProbe: function (S, dotValue, table) { n++; ['corruption', 'baneOfAgony', 'immolate', 'siphonLife'].forEach(function (k) { if (table[k]) dotValue(k, 0); }); } });
      T.ok(n > 5 && p.total === q.total && JSON.stringify(p.log) === JSON.stringify(q.log), b.key + ': the same fight with the probe on');
    });
  });
})();
