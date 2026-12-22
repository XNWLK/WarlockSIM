// Round 382 tests (2026-12-22, Xn: "then all the bugs"), the engine's part: the hit weight near the cap (WL.weightStep), the raid
// buffs' counts in a share link, the numbers of actions inside groups, damaged builds in a code.
(function () {
  function b64(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  T.run('round 382: the hit weight near the cap', function () {
    T.group('round 382: the hit weight near the cap');
    var b = WL.BUILDS[0], c = clone(WL.DEFAULT_CONFIG), H = function (hit) { var x = clone(c); x.gear.hitPct = hit; return x; };
    var free = c.combat.maxHitPct - WL.computeStats(b, 'orc', H(0)).hitPctUncapped;               // the hit that fits on naked hit
    var step = function (room) { return WL.weightStep(b, 'orc', H(free - room), 'hitPct'); };
    T.eq(step(5), 2, 'plenty of room: +2%, as before'); T.eq(step(2), 2, 'exactly 2% too');
    T.ok(Math.abs(step(1.1) - 1.1) < 1e-9, '1.1% to the cap: the run adds 1.1%'); T.eq(step(0.3), -2, 'under 0.5%: 2% is taken away');
    T.eq([step(0), step(-1)].join(), '2,2', 'at or over the cap: as before (more hit gives nothing)');
    T.ok(['sp', 'critPct', 'int'].every(function (k) { return WL.weightStep(b, 'orc', H(free - 1), k) === c.weightDeltas[k]; }), 'the other stats keep their steps');
    // the weight itself: the gain of one run ÷ its step, and per 1% about the same whether 1% or 0.3% is left
    var h = H(free - 1.1), n = 60, base = WL.statWeightRun(b, 'orc', h, n, null), up = WL.statWeightRun(b, 'orc', h, n, 'hitPct'), full = H(free);
    T.ok(Math.abs(up - WL.statWeightRun(b, 'orc', full, n, null)) < 1e-6, 'the hit run is the same gear exactly at the cap');
    T.ok(Math.abs(WL.combineWeights(h, base, { hitPct: up }, b, 'orc').hitPct - (up - base) / 1.1) < 1e-6, 'the gain is divided by the 1.1% it added');
    T.eq(WL.combineWeights(h, 100, { hitPct: 110 }).hitPct, 5, 'without a build: the full step (old calls)');
    var lo = H(free - 0.3), bl = WL.statWeightRun(b, 'orc', lo, n, null), dn = WL.statWeightRun(b, 'orc', lo, n, 'hitPct');
    T.ok(dn < bl && WL.combineWeights(lo, bl, { hitPct: dn }, b, 'orc').hitPct > 0, 'taking hit away: less DPS, a weight above 0');
    if (WL.DEFAULT_RESULTS) {
      var pc = WL.pageDefaultConfig(), W = WL.DEFAULT_RESULTS.weights;
      T.ok(WL.BUILDS.filter(function (x) { return !x.custom; }).every(function (x) { return W[x.key].w.hitPct > 0; }), 'the shipped hit weights are above 0');
      var w0 = W[b.key]; T.ok(w0.w.hitPct > 9, b.short + ': 1% of the hit that still fits is worth over 9 DPS (rounds 5–381: 6.3)');
      T.ok(WL.weightStep(b, w0.race, pc, 'hitPct') < 2, '… it has less than 2% of room');
    }
  });
  T.run('round 382: counts in a share link', function () {
    T.group('round 382: counts in a share link');
    var c = WL.pageDefaultConfig(); c.buffs.powerInfusion.on = true; c.buffs.powerInfusion.count = 3; c.buffs.innervate.on = true; c.buffs.innervate.count = 2;
    var s = clone(WL.settingsSnapshot(c)), p = clone(WL.sharePayload(s)), back = WL.shareSnapshot(p), c2 = WL.pageDefaultConfig(); WL.applySettings(c2, back);
    T.eq([c2.buffs.powerInfusion.count, c2.buffs.innervate.count].join(), '3,2', 'three Power Infusions and two Innervates arrive as such');
    T.eq(JSON.stringify(WL.settingsSnapshot(c2)), JSON.stringify(s), 'the whole snapshot is the same');
    T.ok(!(WL.sharePayload(clone(WL.defaultSnapshot())).d || {}).counts, 'default counts are not written into the link');
    var old = clone(p); delete old.d.counts; var c3 = WL.pageDefaultConfig(); WL.applySettings(c3, WL.shareSnapshot(old));
    T.ok(c3.buffs.powerInfusion.on && c3.buffs.powerInfusion.count === WL.pageDefaultConfig().buffs.powerInfusion.count, 'an older link without them opens with the usual count');
  });
  T.run('round 382: builds in codes', function () {
    T.group('round 382: builds in codes');
    var b = clone(WL.BUILDS[0]); b.groups = { taps: ['lifeTapNeed'] }; b.rotation = ['group:taps'].concat(b.rotation.filter(function (a) { return a !== 'lifeTapNeed'; }));
    var key = WL.ACTIONS.lifeTapNeed.params[0].key; b.params = { lifeTapNeed: {} }; b.params.lifeTapNeed[key] = 7;
    var d = WL.decodeBuild(WL.encodeBuild(b)); T.ok(d.params && d.params.lifeTapNeed && d.params.lifeTapNeed[key] === 7, 'an action inside a group keeps its numbers');
    b.groups = {}; b.rotation = b.rotation.filter(function (a) { return a !== 'group:taps'; });
    T.ok(!(WL.decodeBuild(WL.encodeBuild(b)).params || {}).lifeTapNeed, 'one that is not in the build at all does not');
    var o = { v: 1, short: 'x', talents: { bane: 5, zz: 1, constructor: 1 }, rotation: ['shadowBolt'], tl: [[0, 'corruption'], [1, 'zz'], [2, 'constructor']] }, x = WL.decodeBuild(WL.BUILD_CODE_PREFIX + b64(o));
    T.eq(JSON.stringify(x.talents), '{"bane":5}', 'talents that do not exist are left out'); T.eq(JSON.stringify(x.timeline), '[{"t":0,"k":"corruption"}]', 'so are timeline spells');
    T.ok((x.migrated || []).join().indexOf('unknown talent') >= 0, 'and the page says so');
    WL.BUILDS.filter(function (y) { return !y.custom; }).forEach(function (y) { T.ok(!WL.decodeBuild(WL.encodeBuild(y)).migrated, y.short + ': nothing left out'); });
  });
})();
// Round 382: two conditions of your own that stopped the fight with an error (found by the addon's random tester).
(function () {
  T.run('round 382: conditions that stopped the fight', function () {
    T.group('round 382: conditions that stopped the fight');
    var c = WL.pageDefaultConfig ? WL.pageDefaultConfig() : JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)), base = JSON.parse(JSON.stringify(WL.BUILDS[0]));
    function run(f) { var b = JSON.parse(JSON.stringify(base)); f(b); try { return WL.simulate(b, 'orc', c, { iterations: 3 }).dps; } catch (e) { return 'ERR ' + e.message; } }
    var x = run(function (b) { b.actWhen = { shadowBolt: { t: 'not', c: { t: 'check', act: 'deathCoilFinisher' } } }; });
    T.ok(x > 100, 'a filler whose condition asks for the Death Coil finisher: the fight runs (' + x + ')');
    ['<', '>'].forEach(function (op) {
      var y = run(function (b) { b.rules = [{ spell: 'corruption', when: { t: 'fight', what: 'remaining', op: op, v: { cast: 'incinerate' } } }]; b.rotation = ['rule:0'].concat(b.rotation); });
      T.ok(y > 100, 'the cast time of a spell the build does not have (' + op + '): the fight runs (' + y + ')');
    });
  });
})();
