// Round 402 tests (2026-12-27, one Warlock's log of two fights against Demons; Xn: "yes") [A157]: Left Tusk of Umbrinoth rolls 2.6 times a
// minute, its Shadowflame is Shadow and Fire at once: Demonic Sacrifice's 15% counts once (Imp or Succubus), so does Curse of the Elements.
(function () {
  var TUSK = 278990, PRISM = 278304;
  function cfg(id, coe, boss) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.fight.durationVarPct = c.fight.durationVarSec = 0;
    c.combat.levelResist.on = false; c.options.useCurseOfElements = false; c.fight.bossType = boss || 'demon'; c.fight.iterations = 1;
    ['buffs', 'debuffs', 'consumables'].forEach(function (g) { Object.keys(c[g]).forEach(function (k) { c[g][k].on = false; }); });
    if (coe) c.options.useCurseOfElements = true;
    c.gearBuilder = { on: true, slots: { trinket1: { id: id } } };
    return c;
  }
  function tb(sac, pet, tal) { return { key: 't402', short: 't', name: 't', notes: '', talents: tal || {}, pet: pet || null, sacrifice: sac || null, oil: 'none', rotation: ['shadowBolt'] }; }
  function hits(id, b, coe, boss) {
    var o = [];
    for (var s = 1; s <= 12; s++) WL.simulateOnce(b, 'human', cfg(id, coe, boss), { seed: s, duration: 300, log: true }).log.forEach(function (e) { if (e.spell === 'trinket:' + id && e.type === 'hit') o.push({ d: e.dmg / (e.crit ? 1.5 : 1), t: e.t }); });
    return o;
  }
  function span(h, lo, hi) { var a = h.map(function (x) { return x.d; }), mn = Math.min.apply(null, a), mx = Math.max.apply(null, a); return h.length > 40 && mn >= lo - 1 && mx <= hi + 1 && mn < lo + (hi - lo) * 0.2 && mx > hi - (hi - lo) * 0.2; }
  T.run('Round 402: Left Tusk of Umbrinoth', function () {
    T.group('Round 402: Left Tusk of Umbrinoth');
    var p = WL.TRINKET_FX[TUSK].proc;
    T.ok(p.ppm === 2.6 && p.ppm === WL.TRINKET_FX[PRISM].proc.ppm && p.school === 'shadowflame' && p.sacBonus === true && p.onCurse === true, '2.6 a minute as Prism of Duality, Shadow and Fire at once, curses roll it');
    T.eq(WL.schoolName(p.school), 'Shadowflame', 'its name on the page');
    var st = function (b) { return WL.computeStats(b, 'human', cfg(TUSK)).sacPct; };
    T.ok(st(tb('imp')) === 15 && st(tb('succubus')) === 15 && st(tb(null)) === 0 && st(tb('imp', 'imp')) === 0, 'sacPct: 15 with an Imp or a Succubus sacrificed, 0 without or with a demon out');
    var none = hits(TUSK, tb(null)), imp = hits(TUSK, tb('imp')), suc = hits(TUSK, tb('succubus')), md = hits(TUSK, tb(null, null, { shadowMastery: 5 }));
    T.ok(span(none, 368, 416), 'no sacrifice: 368–416 (' + none.length + ' hits)');
    T.ok(span(imp, 423.2, 478.4), 'Imp sacrificed: × 1.15 on every hit'); T.ok(span(suc, 423.2, 478.4), 'Succubus sacrificed: the same');
    T.ok(span(md, 368, 416), 'Shadow Mastery does not count');
    var pr = hits(PRISM, tb('imp'));
    T.ok(span(pr, 123, 185), 'Prism of Duality (Nature or Arcane) takes nothing from the sacrifice');
    T.eq(hits(TUSK, tb('imp'), false, 'undead').length, 0, 'nothing against Undead');
    // Curse of the Elements, page builds: the log's own window, 368–416 × 1.15 × 1.10
    var w = WL.BUILDS.filter(function (b) { return b.key === 'wrack_ds'; })[0], h = hits(TUSK, w, true).filter(function (x) { return x.t > 5; });
    T.ok(span(h, 465.5, 526.2), 'Wrack DS with Curse of the Elements: 466–526, as in the log (468–524)');
    // the rate: 6.5% on a cast at most 1.5 s, 13% on a 3 s Shadow Bolt
    T.near(WL.procChancePct(p, WL.SPELLS.wrack, 0), 6.5, 1e-9, 'a Wrack cast: 6.5% (the log: 8.0%, 4.9–12.7%)');
  });
})();
