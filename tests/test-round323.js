// Round 323 tests — the user, 2026-12-06: "can you include the filler in the timelines?" (the "DoTs on the target" chart of a
// build's details: Timeline & log on index.html, the row details on classic.html).
//  * app/app.js fillerLanes(r, log, D): the build's filler spell(s) (its priority's fillers, a filler with a condition too),
//    one row each, every cast of that spell in fight #1 as a block (cast time / channel as it really ran / an instant's GCD),
//    its hits / ticks as marks. Read here from app.js's own text and run on real fights of every shipped build.
//  * dotChartBlock: the filler rows after the DoT rows, the same four columns ("–" for early refresh), the legend sentence.
(function () {
  T.run('round 323: the filler in the DoT chart', function () {
    var src = (function () { try { var x = new XMLHttpRequest(); x.open('GET', '../app/app.js', false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } })();
    if (!src) { T.warn('app.js cannot be read here (no XMLHttpRequest): not checked'); return; }

    T.group('round 323: the page code');
    T.ok(src.indexOf('function fillerLanes(r, log, D)') >= 0 && src.indexOf('var fills = fillerLanes(r, log, D);') >= 0, 'dotChartBlock reads the filler lanes');
    T.ok(src.indexOf("esc(nm + ' (filler)')") >= 0 && src.indexOf('rows += fills.map(') >= 0, 'one "… (filler)" row each, after the DoT rows');
    T.ok(src.indexOf('Filler rows (the spell you cast when nothing above it is needed)') >= 0, 'the legend sentence');
    T.ok(src.indexOf('<h2>DoTs on the target · fight #1 (') >= 0 && src.indexOf('<span class="dh">early refresh</span>') >= 0, 'the chart\'s title and columns as before');

    // the real fillerLanes of app.js, with the few page helpers it calls
    var m = /\n  function fillerLanes\(r, log, D\) \{[\s\S]*?\n  \}\n/.exec(src);
    T.ok(!!m, 'fillerLanes found in app.js');
    if (!m) return;
    var fl = new Function('WL', 'spellName', 'rankText', 'clock', 'schoolColor', m[0] + '\nreturn fillerLanes;')(WL,
      function (k) { return WL.SPELLS[k] ? WL.SPELLS[k].name : k; }, function () { return ''; }, function (t) { return t.toFixed(2); },
      function (k) { return 'var(--sch-' + ((WL.SPELLS[k] && WL.SPELLS[k].school) || 'phys') + ')'; });

    T.group('round 323: the filler rows of the shipped builds (180 s, seed 5)');
    var c = WL.pageDefaultConfig();
    var want = { wrack_ds: 'wrack', demo_pact_fire: 'searingPain', destro_incin_ds: 'incinerate', destro_incin_succ: 'incinerate', demo_pact_succ_sb: 'shadowBoltMax,shadowBolt' };
    WL.BUILDS.filter(function (b) { return !b.custom; }).forEach(function (b) {
      var res = WL.simulateOnce(b, 'orc', c, { seed: 5, duration: 180, log: true }), D = res.duration, L = fl({ build: b }, res.log, D);
      if (want[b.key]) T.eq(L.map(function (F) { return F.k; }).join(), want[b.key], b.short + ': the filler row');
      L.forEach(function (F) {
        var bs = res.bySpell[F.k] || {}, sch = WL.SPELLS[F.k].school;
        T.eq(F.casts.length, bs.casts, b.short + ' · ' + F.k + ': one block per cast (' + F.casts.length + ')');
        T.ok(F.casts.every(function (x, i) { return x.b > x.a && x.a >= 0 && x.b <= D + 1e-9 && (!i || x.a >= F.casts[i - 1].b - 1e-6); }), b.short + ' · ' + F.k + ': blocks inside the fight, one after the other');
        T.ok(Math.abs(F.busy - bs.castTime) <= (WL.SPELLS[F.k].duration || 3.5) + 0.01, b.short + ' · ' + F.k + ': time spent casting ' + F.busy.toFixed(2) + ' s vs the engine\'s ' + (bs.castTime || 0).toFixed(2) + ' s (a cast cut by the end at most)');
        T.eq(F.color, 'var(--sch-' + sch + ')', b.short + ' · ' + F.k + ': the school colour');
        T.eq(F.hits.length, (bs.hits || 0) + (bs.ticks || 0), b.short + ' · ' + F.k + ': a mark per hit / tick');
        T.eq(F.hits.filter(function (e) { return e.crit; }).length, (bs.crits || 0) + (bs.tickCrits || 0), b.short + ' · ' + F.k + ': crits marked');
      });
    });

    T.group('round 323: a Wrack that missed (6 fights)');
    var missed = 0, ok = true, close = true;
    [1, 2, 3, 4, 5, 6].forEach(function (sd) {
      var w = WL.simulateOnce(WL.findBuild('wrack_ds'), 'orc', c, { seed: sd, duration: 180, log: true }), F = fl({ build: WL.findBuild('wrack_ds') }, w.log, w.duration)[0];
      missed += F.casts.filter(function (x) { return x.miss && /missed/.test(x.tip); }).length;
      ok = ok && F.casts.every(function (x, i) { return !i || x.a >= F.casts[i - 1].b - 1e-6; });
      close = close && Math.abs(F.busy - w.bySpell.wrack.castTime) <= 6.01;
    });
    T.ok(missed > 0 && ok, missed + ' missed Wracks drawn as their global cooldown only: no block runs into the next cast');
    T.ok(close, 'casting time = the engine\'s (but a channel cut by the end of the fight) in every fight');

    T.group('round 323: two fillers, two rows');
    var two = JSON.parse(JSON.stringify(WL.findBuild('wrack_ds'))); two.key = 'r323_two'; two.custom = true;
    two.rotation = two.rotation.map(function (a) { return a === 'wrack' ? 'wrackDots' : a; }).concat(['shadowBolt']);
    var r2 = WL.simulateOnce(two, 'orc', c, { seed: 5, duration: 180, log: true }), L2 = fl({ build: two }, r2.log, r2.duration);
    T.eq(L2.map(function (F) { return F.k; }).join(), 'wrack,shadowBolt', 'Wrack while the DoTs last, then Shadow Bolt: ' + L2.map(function (F) { return F.k + ' ' + F.casts.length + '×'; }).join(', '));
    var none = fl({ build: { rotation: ['corruption'] } }, [], 60);
    T.eq(none.length, 0, 'no filler cast: no row');
  });
})();
