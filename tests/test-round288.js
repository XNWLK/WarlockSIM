// Round 288 tests (user: "yes do it as one package."): the channel-end delay (fight.channelEndDelayMs, default 150 ms;
// round 286, Warcraft Logs of 2 Forever Warlocks: after a full 6 s Wrack the next cast starts ~155 ms later, a channel
// clipped by the next cast ~0 ms). A channel that runs to its natural end, or to the end a pushback cut it to, puts the next
// decision at max(end + delay, GCD ready) (+ latency); no delay after a clip, a missed channel or a Wrack-on-Wrack carry.
// And the Wrack filler's number "cast again on itself after its tick _" (build.params.wrack.tick, 0 = never): the channel is
// cut the same delay (+ latency) after that tick and a new Wrack starts at once. Wrack DS keeps 0 (main: "leave it at 0":
// its +1.84 DPS at latency 0 is a timing artifact that turns into −9.5 at 50 ms latency).
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.fight.durationVarPct = 0; c.options.useCurseOfElements = false;
    c.fight.clipReaction = false;   // round 291: these fixtures pin round 288 (a clip on the tick); test-round291.js tests the clip reaction
    if (f) f(c); return c;
  }
  function sheet(k) { return JSON.parse(JSON.stringify(WL.BUILDS.concat(WL.RETIRED_BUILDS || []).filter(function (b) { return b.key === k; })[0])); }
  function wrackOnly(tick) { var b = sheet('wrack_ds'); b.key = 't288'; b.rotation = ['wrack']; delete b.actWhen; if (tick != null) b.params = Object.assign({}, b.params, { wrack: { tick: tick } }); return b; }
  function casts(r, k) { return r.log.filter(function (e) { return e.type === 'cast' && (!k || e.spell === k); }).map(function (e) { return e.t; }); }
  function gaps(a) { return a.slice(1).map(function (t, i) { return +(t - a[i]).toFixed(3); }); }
  function once(b, c, dur, seed) { return WL.simulateOnce(b, 'orc', c, { seed: seed || 1, duration: dur || 30, log: true }); }
  function dpsList(b, c, n) { var st = WL.computeStats(b, 'orc', c), tb = WL.buildSpellTable(b, st, c), d = []; for (var i = 0; i < n; i++) { var fp = WL.fightParams(c, i); d.push(WL.simulateOnce(b, 'orc', c, { stats: st, table: tb, seed: fp.seed, duration: fp.duration, log: false }).dps); } return d; }
  function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }

  T.run('round 288: the reaction delay after a channel that runs to its end', function () {
    T.group('the setting');
    T.eq(WL.DEFAULT_CONFIG.fight.channelEndDelayMs, 150, 'default 150 ms (Warcraft Logs: ~155 ms after a full Wrack, round 286)');
    T.eq(WL.pageDefaultConfig().fight.channelEndDelayMs, 150, 'the page starts with 150 too');

    T.group('natural end: the next cast waits');
    var r150 = once(wrackOnly(), det()), r0 = once(wrackOnly(), det(function (c) { c.fight.channelEndDelayMs = 0; }));
    T.eq(gaps(casts(r150, 'wrack')).slice(0, 4).join(), '6.15,6.15,6.15,6.15', 'Wrack after Wrack, each run to its end: 6 s + 150 ms apart');
    T.eq(gaps(casts(r0, 'wrack')).slice(0, 4).join(), '6,6,6,6', 'with 0 ms: back to back, as before round 288');
    T.ok(r150.chanEnds >= 4 && r150.chanPushEnds === 0 && r150.chanRecasts === 0, 'counted as natural ends: ' + r150.chanEnds);
    T.near(r150.chanDelay, 0.15 * r150.chanEnds, 0.15 + 1e-9, 'the delay counted: ' + r150.chanDelay.toFixed(2) + ' s');
    var rl = once(wrackOnly(), det(function (c) { c.fight.latencyMs = 100; }));
    T.eq(gaps(casts(rl, 'wrack')).slice(0, 3).join(), '6.25,6.25,6.25', 'latency adds to it, as before (150 + 100 ms)');
    var rg = once(wrackOnly(), det(function (c) { c.fight.channelEndDelayMs = 5000; }));
    T.eq(gaps(casts(rg, 'wrack')).slice(0, 2).join(), '11,11', 'the next decision is max(end + delay, GCD ready): a 5 s delay waits 5 s');

    T.group('no delay after a clip, a missed channel');
    var d = once(sheet('wrack_ds'), det(), 120, 3), L = d.log, nClip = 0, badClip = [], nNat = 0, badNat = [];
    for (var i = 0; i < L.length; i++) {
      if (L[i].type === 'clip' && L[i].spell === 'wrack') {
        nClip++; var nx = L.slice(i + 1).filter(function (e) { return e.type === 'cast'; })[0];
        if (nx && Math.abs(nx.t - L[i].t) > 1e-6) badClip.push(L[i].t + ' → ' + nx.t);
      }
      if (L[i].type === 'cast' && L[i].spell === 'wrack') {
        var t0 = L[i].t, rest = L.slice(i + 1), cut = rest.filter(function (e) { return e.type === 'clip' && e.t < t0 + 6 - 1e-6; })[0], nc = rest.filter(function (e) { return e.type === 'cast'; })[0];
        if (!cut && nc && t0 + 6.15 < 120 && !rest.some(function (e) { return e.type === 'miss' && e.t === t0; })) { nNat++; if (Math.abs(nc.t - (t0 + 6.15)) > 1e-6) badNat.push(t0 + ' → ' + nc.t); }
      }
    }
    T.ok(nClip > 5 && nNat > 3, 'Wrack DS, 120 s: ' + nClip + ' Wracks clipped, ' + nNat + ' run to their end');
    T.eq(badClip.join(' | '), '', 'a clip: the next cast at the same moment');
    T.eq(badNat.join(' | '), '', 'a full Wrack: the next cast 150 ms after its end');
    var rm = once(wrackOnly(), det(function (c) { c.combat.baseHitPct = 0; c.combat.maxHitPct = 0; c.gear.hitPct = 0; }), 12);
    var gm = gaps(casts(rm, 'wrack'));
    T.ok(gm.length >= 3 && gm.every(function (g) { return g < 1.6; }) && rm.chanEnds === 0, 'a Wrack that misses: the next one after the GCD, no delay (' + gm.slice(0, 3).join(', ') + ' s)');

    T.group('pushback: the end a hit cut it to counts as an end');
    var rp = once(wrackOnly(), det(function (c) { c.fight.hitEvery = 2; }), 60, 5), rp0 = once(wrackOnly(), det(function (c) { c.fight.hitEvery = 2; c.fight.channelEndDelayMs = 0; }), 60, 5);
    T.ok(rp.chanPushEnds > 0 && rp.chanPushEnds <= rp.chanEnds, 'channels cut short by hits: ' + rp.chanPushEnds + ' of ' + rp.chanEnds + ' ends');
    T.ok(rp.chanDelay > 0.15 * rp.chanPushEnds - 1e-9, 'each with its delay (' + rp.chanDelay.toFixed(2) + ' s)');
    T.ok(casts(rp, 'wrack').length < casts(rp0, 'wrack').length || rp.dps < rp0.dps, 'and so fewer Wracks / less damage than with 0 ms');

    T.group('builds without a channel are untouched');
    ['demo_pact_succ_sb', 'demo_pact_fire', 'destro_incin_succ', 'destro_incin_ds'].forEach(function (k) {
      var b = sheet(k), a = dpsList(b, WL.pageDefaultConfig(), 40), z = dpsList(b, (function () { var c = WL.pageDefaultConfig(); c.fight.channelEndDelayMs = 0; return c; })(), 40);
      T.ok(a.every(function (x, j) { return x === z[j]; }), k + ': the same fights with 150 and 0 ms (bit for bit)');
    });
  });

  T.run('round 288: settings codes and the page field', function () {
    var c = WL.pageDefaultConfig(); c.fight.channelEndDelayMs = 60;
    var code = WL.encodeSettings(c), c2 = WL.pageDefaultConfig(); c2.fight.channelEndDelayMs = 0;
    WL.applySettings(c2, WL.decodeSettings(code));
    T.eq(c2.fight.channelEndDelayMs, 60, 'a code carries the channel-end delay');
    var snap = WL.settingsSnapshot(WL.pageDefaultConfig()); snap.fight = JSON.parse(JSON.stringify(snap.fight)); delete snap.fight.channelEndDelayMs;
    var c3 = WL.pageDefaultConfig(); c3.fight.channelEndDelayMs = 40;
    var unk = WL.applySettings(c3, snap);
    T.eq(c3.fight.channelEndDelayMs, 150, 'a code made before round 288 (no channelEndDelayMs): the new default 150 ms, not what the page had');
    T.eq(unk.join(), '', '… with no "unknown setting" notice');
  });

  T.run('round 288: Wrack cast again on itself after its tick _', function () {
    T.group('the action\'s number');
    var P = WL.ACTIONS.wrack.params;
    T.eq(JSON.stringify(P.map(function (p) { return [p.key, p.def, p.min, p.max]; })), '[["tick",0,0,5]]', 'the Wrack filler has one number: tick, default 0 (never), 0 to 5');
    T.ok(/_/.test(WL.ACTIONS.wrack.label), 'its label has the "_" for it');
    T.ok(!(sheet('wrack_ds').params || {}).wrack, 'Wrack DS keeps 0 (main: "leave it at 0")');

    T.group('the decision');
    var r5 = once(wrackOnly(5), det());
    T.eq(gaps(casts(r5, 'wrack')).slice(0, 4).join(), '5.15,5.15,5.15,5.15', 'tick 5: a new Wrack 150 ms after the 5th tick (the same reaction time as after a full channel)');
    T.ok(r5.chanRecasts >= 4 && r5.chanEnds <= 1, 'counted as recasts (' + r5.chanRecasts + '), not as channel ends');
    T.ok(r5.log.some(function (e) { return e.type === 'clip' && e.spell === 'wrack' && e.for === 'wrack'; }), 'the log shows the clip "for Wrack"');
    var w5 = r5.bySpell.wrack;
    T.ok(w5.ticks <= 5 * w5.landed + 1 && w5.ticks >= 5 * (w5.landed - 1), 'its ticks: 5 per recast Wrack, the 6th is given up (' + w5.ticks + ' ticks for ' + w5.landed + ' Wracks)');
    var r50 = once(wrackOnly(5), det(function (c) { c.fight.channelEndDelayMs = 0; }));
    T.eq(gaps(casts(r50, 'wrack')).slice(0, 3).join(), '5,5,5', 'with 0 ms: right on the tick');
    var r5l = once(wrackOnly(5), det(function (c) { c.fight.latencyMs = 100; }));
    var c5l = casts(r5l, 'wrack'), clip1 = r5l.log.filter(function (e) { return e.type === 'clip'; })[0];
    T.eq(gaps(c5l).slice(0, 3).join(), '5.25,5.25,5.25', 'latency adds to it (150 + 100 ms after the tick)');
    T.ok(clip1 && Math.abs(clip1.t - c5l[1]) < 1e-9, 'and the new Wrack replaces the old one at that moment: no gap between the two channels');
    var r3 = once(wrackOnly(3), det());
    T.eq(gaps(casts(r3, 'wrack')).slice(0, 3).join(), '3.15,3.15,3.15', 'tick 3: after the 3rd tick');
    var a0 = dpsList(wrackOnly(0), det(), 20), aN = dpsList(wrackOnly(), det(), 20);
    T.ok(a0.every(function (x, j) { return x === aN[j]; }), 'tick 0 = the plain filler, bit for bit');
    var dd = once(sheet('wrack_ds'), det(), 120, 3), d5b = sheet('wrack_ds'); d5b.params = Object.assign({}, d5b.params, { wrack: { tick: 5 } });
    var d5 = once(d5b, det(), 120, 3);
    T.ok(d5.chanRecasts > 3 && d5.chanRecasts <= dd.chanEnds + 2, 'Wrack DS with tick 5: it recasts where a Wrack ran to its end before (' + d5.chanRecasts + ' recasts, ' + dd.chanEnds + ' full Wracks before), not where something above is due');

    T.group('APL lines and the APL export');
    var b5 = sheet('wrack_ds'); b5.params = Object.assign({}, b5.params, { wrack: { tick: 5 } });
    T.eq(JSON.stringify(WL.aplLines('wrack', b5)), '[{"spell":"wrack","recastTick":5}]', 'tick 5: its line carries recastTick 5');
    T.eq(JSON.stringify(WL.aplLines('wrack', sheet('wrack_ds'))), '[{"spell":"wrack"}]', 'tick 0: the line as before');
    var m5 = WL.aplMatch({ spell: 'wrack', recastTick: 4 }, b5, []);
    T.ok(m5 && m5.key === 'wrack' && m5.params && m5.params.tick === 4 && !m5.extra, 'a Wrack line with recastTick 4 → the Wrack filler with 4');
    var m0 = WL.aplMatch({ spell: 'wrack' }, b5, []);
    T.ok(m0 && m0.key === 'wrack' && m0.params && m0.params.tick === 0, 'a plain Wrack line, in a build with 5 → the Wrack filler with 0');
    T.ok(!WL.aplMatch({ spell: 'wrack', recastTick: 4, when: { t: 'minDot', op: '>', v: 6 } }, b5, []) || WL.aplMatch({ spell: 'wrack', recastTick: 4, when: { t: 'minDot', op: '>', v: 6 } }, b5, []).key === 'wrack', 'with a condition it is still Wrack (its number kept), never "Wrack while the DoTs last" without the number');
    T.ok(/cast again on itself after its tick 5/.test(WL.ruleText({ spell: 'wrack', recastTick: 5 }, b5)), 'the line in words says so');
    var e = WL.aplExport(b5), rows = JSON.parse(e.json).player.rotation.priorityList, ch = rows.filter(function (it) { return it.action && it.action.channelSpell && it.action.channelSpell.spellId.spellId === WL.SPELLS.wrack.id; })[0];
    T.ok(ch && ch.action.channelSpell.allowRecast === true && /"spellChanneledTicks":\{"spellId":\{"spellId":1316697[^}]*\}+,"rhs":\{"const":\{"val":"5"\}\}/.test(JSON.stringify(ch.action.channelSpell.interruptIf)), 'the export: a channel row that may recast, interrupted once 5 ticks are channelled');
    T.ok(e.notes.some(function (n) { return /Cast again on itself after its tick 5/.test(n); }), 'with a note on where the recast comes here');
    var e0 = WL.aplExport(sheet('wrack_ds')), ch0 = JSON.parse(e0.json).player.rotation.priorityList.filter(function (it) { return it.action && it.action.channelSpell; })[0];
    T.ok(ch0 && !/spellChanneledTicks/.test(JSON.stringify(ch0)), 'tick 0: the export as before (no tick count)');
    [e.text, e.json].forEach(function (t, j) {
      var im = WL.aplImport(t), tb = WL.aplToBuild(im.lines, sheet('wrack_ds'));
      T.ok(!im.error && !tb.errors.length && tb.build.params && tb.build.params.wrack && tb.build.params.wrack.tick === 5, 'export → import' + (j ? ' (JSON)' : '') + ': the Wrack filler with 5 again (marker)');
    });
    var bare = JSON.parse(e.json); bare.player.rotation.priorityList.forEach(function (it) { delete it.notes; });
    var imb = WL.aplImport(JSON.stringify(bare)), tbb = WL.aplToBuild(imb.lines, sheet('wrack_ds'));
    T.ok(!imb.error && tbb.build.params && tbb.build.params.wrack && tbb.build.params.wrack.tick === 5 && tbb.build.rotation[tbb.build.rotation.length - 1] === 'wrack', 'without the markers: read from its interrupt condition (5 ticks channelled, may recast) → the Wrack filler with 5');
    T.ok(!imb.warnings.some(function (w) { return /interrupt condition is left out/.test(w); }), '… with no "interrupt condition left out" warning');

    T.group('a line of your own keeps it');
    var br = sheet('wrack_ds'); br.rules = (br.rules || []).concat([{ spell: 'wrack', recastTick: 5 }]); br.rotation = br.rotation.slice(0, -1).concat(['rule:' + (br.rules.length - 1)]);
    var rr = WL.simulateOnce(br, 'orc', det(), { seed: 3, duration: 120, log: false });
    T.eq(rr.dps, d5.dps, 'a rule "Wrack, cast again on itself after its tick 5" fights exactly like the filler with 5');
  });

  T.run('round 288: Wrack DS with the delay', function () {
    var b = sheet('wrack_ds'), c150 = WL.pageDefaultConfig(), c0 = WL.pageDefaultConfig(); c0.fight.channelEndDelayMs = 0;
    c150.fight.clipReaction = false; c0.fight.clipReaction = false;   // round 291: round 288's measurement (clips on the tick)
    T.group('what it costs');
    b.talents.improvedCorruption = 5; delete b.talents.cataclysm;   // round 302 moved a point (an instant Corruption no more): measured with the talents of then
    var a = dpsList(b, c150, 1000), z = dpsList(b, c0, 1000), diff = mean(a) - mean(z);
    T.near(diff, -11.6, 2.5, 'Wrack DS, Orc, page defaults: the 150 ms delay costs ' + diff.toFixed(2) + ' DPS (round 287: −11.64 ± 0.17 in 20 × 1,000 fights; 962.50 → 950.85)');
  });
})();
