// Round 387 (public evidence notes of live-realm combat logs) [A106]: a spell far under your level rolls Revelation and Insight at
// a smaller share of the chance, clamp((spell level + 32 − 60) / 20, 0, 1): Rank 2 Shadow Bolt (level 6), Shadow Demo's filler
// since round 383, never; it still uses the charge up. An item's direct hit of about your level rolls Revelation too.
(function () {

  if (typeof WL.spellLevelShare !== 'function') return;
  function det(f) { var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); if (f) f(c); return c; }
  function wield(c, ench) { c.gearBuilder = { on: true, slots: { mainHand: { id: 1 } }, enchants: ench ? { mainHand: { id: ench } } : {}, manual: {} }; return c; }
  function sheet(k, ranks) { var x = JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); if (ranks !== undefined) { if (ranks) x.ranks = ranks; else delete x.ranks; } return x; }
  function trig(b, c, n) {                                            // which hit each Revelation / Insight gain follows
    var o = { r2: 0, r2gain: 0, max: 0, maxGain: 0, r2rev: 0, r2revCrit: 0 };
    for (var s = 1; s <= n; s++) {
      var log = WL.simulateOnce(b, 'human', c, { seed: s, duration: 180, log: true }).log;
      log.forEach(function (e, i) {
        if (e.type !== 'hit' || !WL.isShadowBolt(e.spell)) return;
        var g = log[i - 1] && log[i - 1].type === 'buff' && log[i - 1].spell === 'Revelation';
        if (e.rank === 2) { if (e.rev) { o.r2rev++; if (e.crit) o.r2revCrit++; } if (!e.crit) { o.r2++; if (g) o.r2gain++; } }
        else if (!e.crit) { o.max++; if (g) o.maxGain++; }
      });
    }
    return o;
  }
  T.run('round 387: the share of a spell\'s level', function () {
    [[6, 0], [28, 0], [32, 0.2], [38, 0.5], [46, 0.9], [48, 1], [60, 1]].forEach(function (x) { T.near(WL.spellLevelShare({ level: x[0] }), x[1], 1e-9, 'spell level ' + x[0] + ' → ' + x[1]); });
    T.eq(WL.spellLevelShare(WL.SPELLS.shadowBolt), 1, 'a highest rank: the whole chance'); T.eq(WL.spellLevelShare(null), 1, 'no spell (an item\'s hit): the whole chance');
    Object.keys(WL.SPELL_RANKS).forEach(function (k) { if (k === 'lifeTap') return; var h = WL.highestRank(k, det()); T.ok(h.level >= 48, k + ': its highest rank is learned at ' + h.level + ', the whole chance'); });
    var t = WL.spellsFor(det(), sheet('demo_pact_succ_sb'));
    T.eq(t.shadowBolt.rank, 2, 'Shadow Demo\'s filler: Rank 2'); T.eq(WL.spellLevelShare(t.shadowBolt), 0, '… never'); T.eq(WL.spellLevelShare(t.shadowBoltMax), 1, '… its highest-rank bolt: the whole chance');
  });
  T.run('round 387: Revelation in the fight', function () {
    var c = wield(det(function (x) { x.combat.revelationChancePct = 100; x.combat.revelationCritFactor = 0; }), 8217);
    var o = trig(sheet('demo_pact_succ_sb'), c, 20);
    T.ok(o.r2 > 100 && o.r2gain === 0, 'Rank 2 Shadow Bolt never triggers it, even at 100% (' + o.r2gain + ' of ' + o.r2 + ')');
    T.ok(o.max > 50 && o.maxGain === o.max, 'the highest rank does at 100% (' + o.maxGain + ' of ' + o.max + ')');
    T.ok(o.r2rev > 5 && o.r2revCrit === o.r2rev, 'a Rank 2 bolt still takes the charge and crits (' + o.r2revCrit + ' of ' + o.r2rev + ')');
    var p = trig(sheet('demo_pact_succ_sb', { shadowBolt: 6 }), c, 1);
    T.near(WL.spellLevelShare(WL.spellsFor(det(), sheet('demo_pact_succ_sb', { shadowBolt: 6 })).shadowBolt), 0.4, 1e-9, 'Rank 6 (level 36): 40% of the chance'); T.ok(!!p, 'and it runs');
  });
  T.run('round 387: Insight on a low rank', function () {
    function gains(ranks) { var n = 0, b = sheet('demo_pact_succ_sb', ranks); b.rotation = ['shadowBolt']; for (var s = 1; s <= 30; s++) n += WL.simulateOnce(b, 'human', wield(det(), 8216), { seed: s, duration: 60, log: true }).log.filter(function (e) { return e.type === 'buff' && e.spell === 'Insight'; }).length; return n; }
    T.eq(gains({ shadowBolt: 2 }), 0, 'Rank 2 Shadow Bolts alone never give Insight'); T.ok(gains(null) > 20, 'the highest rank does');
  });
  T.run('round 387: an item\'s hit rolls Revelation', function () {
    if (!WL.TRINKET_FX || !WL.ITEM_FX) return;
    [WL.TRINKET_FX[278304], WL.TRINKET_FX[278990], WL.ITEM_FX[17780], WL.ITEM_FX[278229]].forEach(function (x) { T.ok(x.proc.rollsRev === true, x.name + ' rolls it (spell level 55 or 60)'); });
    T.ok(!WL.ITEM_FX[11750].proc.rollsRev && !WL.TRINKET_FX[273840].proc.rollsRev, 'Kindling Stave (spell level 1) and Cursed Murloc Eye (none): never');
    var c = wield(det(function (x) { x.combat.revelationChancePct = 100; x.combat.revelationCritFactor = 0; }), 8217); c.gearBuilder.slots.trinket1 = { id: 278304 };
    var b = sheet('demo_pact_succ_sb'), hit = 0, gain = 0; b.rotation = ['corruption', 'baneOfAgony'].filter(function (a) { return WL.ACTIONS ? WL.ACTIONS[a] : true; });
    for (var s = 1; s <= 60; s++) { var log = WL.simulateOnce(b, 'human', c, { seed: s, duration: 180, log: true }).log; log.forEach(function (e, i) { if (e.type === 'hit' && /278304/.test(e.spell) && !e.crit) { hit++; if (log[i + 1] && log[i + 1].type === 'buff' && log[i + 1].spell === 'Revelation') gain++; } }); }
    T.ok(hit > 10 && gain === hit, 'Prism of Duality\'s hits that do not crit, at 100%: ' + gain + ' of ' + hit);
  });
})();
