// Round 389 (a user: "it was taking the int delta * the weight, and the crit delta * the weight but the crit already included the
// crit from int"): "Weights say" in the gear builder's Compare counted the crit of a swap's Intellect twice: once in the Intellect
// weight, once in the sheet's crit. WL.gearSwapValueStats (app/gear-builder.js) takes it off the crit; the fights were right.
(function () {
  if (!WL.gearSwapDiff) return;
  T.run('round 389: a swap\'s Intellect counts once', function () {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)), W = { sp: 1, hitPct: 10, critPct: 12, hastePct: 8, int: 0.3, pierce: 0, spellPen: 0 };
    var ring = function (st) { return { custom: { name: 'x', slot: 'finger', stats: st } }; }, gb = { on: true, slots: { finger1: ring({ sp: 10 }) }, enchants: {}, manual: {} };
    var sw = function (st) { return WL.gearSwapDiff(gb, WL.gearSwapAfter(gb, 'finger1', ring(st)), c); };
    var val = function (st, w) { return WL.gearValue(WL.gearSwapValueStats(sw(st), w || W, c), w || W, {}).dps; };
    var a = sw({ sp: 10, int: 30 });
    T.ok(a.delta.int === 30 && Math.abs(a.delta.critPct - 0.5) < 1e-9, 'the sheet changes by 30 Intellect and the 0.5% crit it gives');
    T.near(val({ sp: 10, int: 30 }), 9, 1e-9, '+30 Intellect: 30 × its weight, no crit on top (15 before)');
    T.near(val({ sp: 10 }) - val({ sp: 10, int: 30 }), -9, 1e-9, 'and the same taken away');
    T.near(val({ sp: 10, int: 30, critPct: 1 }), 21, 1e-9, 'the item\'s own crit still counts');
    T.near(val({ sp: 16, int: 12, critPct: 1, hitPct: 1 }), WL.gearValue({ sp: 6, int: 12, critPct: 1, hitPct: 1 }, W, {}).dps, 1e-9, 'the same worth as in the item list');
    T.near(val({ sp: 10, int: 30 }, { sp: 1, critPct: 12 }), 6, 1e-9, 'no Intellect weight (not ticked): its crit is counted by the crit weight');
    T.eq(a.delta.critPct, 0.5, 'the change shown stays the sheet\'s');
    T.near(WL.gearSwapValueStats({ delta: { int: 0, critPct: 0 }, prepull: { int: 20 } }, W, c).critPct, 0, 1e-9, 'a pre-pull Use\'s Intellect: nothing to take off');
    T.eq(WL.gearSwapValueStats({ delta: { int: 0 }, prepull: { int: 20 } }, W, c).int, 20, 'and it counts');
  });
  T.run('round 389: "Weights say" uses each build\'s own list', function () {
    if (!WL.applyPageDefaults || !WL.cfgFor) return;
    var c = WL.pageDefaultConfig(), by = {};
    WL.BUILDS.forEach(function (b) { var c0 = WL.cfgFor(b, c), g = c0.gearBuilder; if (!g || !g.slots.wrist) return; by[b.key] = WL.gearSwapCfg(c0, g, 'wrist', { id: 280208 }).delta; });
    T.ok(by.demo_pact_fire && JSON.stringify(by.demo_pact_fire) !== JSON.stringify(by.demo_pact_succ_sb), 'the same item changes Fire Demo and Shadow Demo by different stats (their lists wear different wrists)');
  });
})();
