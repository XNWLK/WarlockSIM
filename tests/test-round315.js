// Round 315 tests — the user, 2026-12-02: "add a length variation to the fight & pets tab that does exact seconds. right
// now we have a percentag variation, add a seconds variaten. make only one of them usable".
//  * data/config.js fight.durationVarMode 'pct' (default) | 'sec', fight.durationVarSec (15).
//  * engine/sim.js WL.fightParams: 'sec' = duration ± durationVarSec × the same uniform draw; 'pct' keeps its exact
//    arithmetic (the shipped results do not move). WL.durVarSec / WL.durVarText for the page.
//  * classic.html: a "Length variation" select (± % / ± seconds); the input not in use is disabled (app.js durVarUi).
//  * engine/settings-code.js: an older share code (no durationVarMode) keeps the % variation.
(function () {
  function bk(k) { return WL.BUILDS.filter(function (b) { return b.key === k; })[0]; }
  T.run('round 315: fight length variation in seconds', function () {
    T.group('round 315: the setting');
    var D = WL.DEFAULT_CONFIG.fight;
    T.ok(D.durationVarMode === 'sec' && D.durationVarPct === 10 && D.durationVarSec === 5, 'defaults (round 316): ± 5 s in use, ± 10% ready');

    T.group('round 315: the fight lengths');
    var c = WL.pageDefaultConfig(), cs = JSON.parse(JSON.stringify(c)); c.fight.durationVarMode = 'pct'; cs.fight.durationVarMode = 'sec'; cs.fight.durationVarSec = 20;   // round 316: the default is seconds now
    var lp = [], ls = [];
    for (var i = 0; i < 400; i++) { lp.push(WL.fightParams(c, i).duration); ls.push(WL.fightParams(cs, i).duration); }
    var mn = function (a) { return Math.min.apply(null, a); }, mx = function (a) { return Math.max.apply(null, a); };
    T.ok(mn(lp) >= 162 - 1e-9 && mx(lp) <= 198 + 1e-9 && mx(lp) - mn(lp) > 30, '± 10%: 180 s fights between ' + mn(lp).toFixed(1) + ' and ' + mx(lp).toFixed(1) + ' s');
    T.ok(mn(ls) >= 160 - 1e-9 && mx(ls) <= 200 + 1e-9 && mx(ls) - mn(ls) > 35, '± 20 s: between ' + mn(ls).toFixed(1) + ' and ' + mx(ls).toFixed(1) + ' s');
    var same = true; for (var j = 0; j < 400; j++) if (Math.abs((ls[j] - 180) / 20 - (lp[j] - 180) / 18) > 1e-9) same = false;
    T.ok(same, 'the same draw per fight in both modes (only the width differs)');
    T.eq(WL.fightParams(c, 7).duration, 180 * (1 + 10 / 100 * (2 * WL.makeRng(((12345 * 7919 + 7) >>> 0) ^ 0x5bd1e995)() - 1)), '% mode: the exact arithmetic as before (shipped results unchanged)');
    var c0 = JSON.parse(JSON.stringify(cs)); c0.fight.durationVarSec = 0;
    T.eq(WL.fightParams(c0, 3).duration, 180, '± 0 s: every fight exactly 180 s');
    var cb = JSON.parse(JSON.stringify(cs)); cb.fight.duration = 10; cb.fight.durationVarSec = 50;
    var lb = []; for (var k = 0; k < 200; k++) lb.push(WL.fightParams(cb, k).duration);
    T.ok(mn(lb) >= 1, 'a variation longer than the fight never makes a fight shorter than 1 s (' + mn(lb).toFixed(2) + ')');
    var cp = JSON.parse(JSON.stringify(c)); cp.fight.durationVarSec = 99;
    T.eq(WL.fightParams(cp, 5).duration, WL.fightParams(c, 5).duration, '% mode ignores the seconds field');
    var cq = JSON.parse(JSON.stringify(cs)); cq.fight.durationVarPct = 40;
    T.eq(WL.fightParams(cq, 5).duration, WL.fightParams(cs, 5).duration, 'seconds mode ignores the % field');

    T.group('round 315: helpers and a run');
    T.eq(WL.durVarSec(c.fight), 18, '± 10% of 180 s = 18 s'); T.eq(WL.durVarSec(cs.fight), 20, '± 20 s');
    T.eq(WL.durVarText(c.fight) + ' / ' + WL.durVarText(cs.fight), '±10% / ±20 s', 'labels');
    cs.fight.iterations = 50; var r = WL.simulate(bk('wrack_ds'), 'orc', cs, { log: false });
    T.ok(r.dps > 0 && r.avgDuration > 170 && r.avgDuration < 190, 'a run in seconds mode: ' + r.dps.toFixed(1) + ' DPS, fights ' + r.avgDuration.toFixed(1) + ' s on average');

    T.group('round 315: share codes');
    var back = WL.pageDefaultConfig(), un = WL.applySettings(back, WL.decodeSettings(WL.encodeSettings(cs)));   // round 383: a real check (these names never existed: it checked nothing)
    T.ok(!un.length && back.fight.durationVarMode === 'sec' && back.fight.durationVarSec === cs.fight.durationVarSec && back.fight.durationVarPct === cs.fight.durationVarPct, 'a settings code keeps the mode, the seconds and the %');
    var html = (function () { try { var x = new XMLHttpRequest(); x.open('GET', '../classic.html', false); x.send(); return x.responseText; } catch (e) { return ''; } })();
    if (html) T.ok(/id="durVarMode"/.test(html) && /id="durVarSec"/.test(html) && /id="durVar"/.test(html), 'the page has the select and both inputs');
  });
})();
