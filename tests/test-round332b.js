// Round 332b tests — two rule changes from public log studies (Forever), the user: "all of them":
//  1. Spirit mana regeneration [A148]: Spirit / 4 a second up to 50 Spirit, 6.25 + Spirit / 8 a second above (12.5 at 50
//     either way); data/config.js spiritRegenBase 12.5, spiritRegenPerSpi 0.25 (per 2 s above 50), spiritRegenLowSpi 50,
//     spiritRegenLowPerSpi 0.5 (per 2 s up to 50); WL.spiritRegen2s (engine/stats.js) for the 5-second rule, Innervate,
//     Soul Harvest and the armory sheet. Rounds 1–331: 8 + Spirit / 4 per 2 s at any Spirit (4 + Spirit / 8 a second).
//  2. Draconic Infused Emblem worn twice [A149]: each copy rolls its own 8%, but there is one buff — a proc of either renews
//     the one +35 spell power (data/trinkets.js proc.oneBuff); rounds 209–331: two copies kept two buffs (+70).
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.gear.hitPct = 0; c.gear.pierce = 0;
    c.fight.durationVarPct = c.fight.durationVarSec = 0; c.options.includePetDamage = false;
    c.combat.levelResist.on = false; c.options.useCurseOfElements = false; c.options.activesPolicy = 'pull';
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = false; });
    Object.keys(c.debuffs).forEach(function (k) { c.debuffs[k].on = false; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = false; });
    if (f) f(c);
    return c;
  }
  function tb(rot, tal) { return { key: 't332b', short: 't', name: 't', notes: '', talents: tal || {}, pet: null, sacrifice: null, oil: 'none', rotation: rot }; }
  function one(b, c, seed, dur) { return WL.simulateOnce(b, 'human', c, { seed: seed || 1, duration: dur || 120, log: true }); }
  function wear(ids) { var s = {}; ids.forEach(function (id, i) { s['trinket' + (i + 1)] = { id: id }; }); return { on: true, slots: s, manual: {}, enchants: {} }; }
  // A config whose Spirit is about `want` (gear Spirit set to get there; Human, no buffs).
  function withSpi(want, f) {
    var b = tb(['shadowBolt']), c0 = det(function (c) { c.gear.spi = 0; }), c1 = det(function (c) { c.gear.spi = 10; });
    var s0 = WL.computeStats(b, 'human', c0).spi, per = (WL.computeStats(b, 'human', c1).spi - s0) / 10;
    return det(function (c) { c.gear.spi = (want - s0) / per; if (f) f(c); });
  }

  T.run('round 332b: Spirit regeneration — the formula [A148]', function () {
    T.group('round 332b: Spirit regeneration — the formula');
    var cb = WL.DEFAULT_CONFIG.combat, R = function (spi) { return WL.spiritRegen2s(cb, spi); };
    T.ok(cb.spiritRegenBase === 12.5 && cb.spiritRegenPerSpi === 0.25 && cb.spiritRegenLowSpi === 50 && cb.spiritRegenLowPerSpi === 0.5,
      'data/config.js: 12.5 + Spirit / 4 per 2 s above 50 Spirit, Spirit / 2 per 2 s up to 50 (rounds 1–331: 8 + Spirit / 4 at any Spirit)');
    // The study's character sheets (mana per 5 s while not casting, cut down to a whole number; no MP5 gear on any of them).
    [[37, 46], [36, 45], [30, 37], [29, 36], [45, 56], [44, 55], [54, 65], [99, 93], [136, 116], [164, 133], [211, 163]].forEach(function (x) {
      T.eq(Math.floor(2.5 * R(x[0]) + 1e-9), x[1], 'Spirit ' + x[0] + ': ' + (2.5 * R(x[0])).toFixed(2) + ' per 5 s, the sheet ' + x[1]);
    });
    T.near(R(211) / 2, 6.25 + 211 / 8, 1e-9, 'the Warlock of the study, 211 Spirit: 6.25 + 211 / 8 = ' + (R(211) / 2).toFixed(3) + ' a second');
    T.near(R(40) / 2, 10, 1e-9, '40 Spirit: Spirit / 4 = 10 a second');
    T.ok(R(50) === 25 && Math.abs(R(50.0001) - 25) < 1e-4, 'at 50 Spirit both give 25 per 2 s (12.5 a second): no step');
    T.near(R(230) - (8 + 230 / 4), 4.5, 1e-9, 'above 50 Spirit: 4.5 per 2 s (2.25 a second) more than the Classic formula of rounds 1–331');
    T.near(WL.spiritRegen2s({ spiritRegenBase: 8, spiritRegenPerSpi: 0.25 }, 30), 15.5, 1e-9, 'a combat config without spiritRegenLowSpi: base + per Spirit × Spirit at any Spirit');
    T.group('round 332b: every shipped build is above 50 Spirit (the low branch never runs there)');
    var pc = WL.applyPageDefaults(JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG))), lo = Infinity;
    WL.BUILDS.filter(function (b) { return !b.custom; }).forEach(function (b) { WL.SIM_RACE_KEYS.forEach(function (r) { lo = Math.min(lo, WL.computeStats(b, r, pc).spi); }); });
    T.ok(lo > 50, 'the lowest Spirit of the shipped build × race rows at page defaults: ' + lo.toFixed(1));
    if (WL.armorySheet) {
      var sh = WL.armorySheet(det(), 'human', {});
      T.near(sh.regen, 2.5 * R(sh.spi) + sh.mp5, 1e-9, 'the armory sheet\'s mana per 5 s: 2.5 × WL.spiritRegen2s + MP5 = ' + sh.regen.toFixed(2));
    }
  });

  T.run('round 332b: Spirit regeneration — in the fight [A148][A82]', function () {
    // Shadow Bolt only, 9 s of movement every 20 s: Spirit regenerates in the pauses (the round 114 fixture).
    function mv(c) { c.fight.moveEvery = 20; c.fight.moveDuration = 9; c.fight.lifeTapWhileMoving = false; c.fight.channelEndDelayMs = 0; }
    var b = tb(['shadowBolt']);
    [[230, 'above 50 Spirit: 6.25 + Spirit / 8 a second'], [40, 'up to 50 Spirit: Spirit / 4 a second']].forEach(function (x) {
      T.group('round 332b: the 5-second rule, ' + x[1]);
      var c = withSpi(x[0], mv), st = WL.computeStats(b, 'human', c), r = one(b, c, 1, 60);
      var want = x[0] > 50 ? 6.25 + st.spi / 8 : st.spi / 4;
      T.near(st.spi, x[0], 0.5, 'Spirit ' + st.spi.toFixed(2));
      T.ok(r.fsrOutTime > 3, r.fsrOutTime.toFixed(2) + ' s outside the rule');
      T.near(r.manaFromSpirit, want * r.fsrOutTime, 1e-6, 'mana from Spirit = ' + want.toFixed(3) + ' a second × that time = ' + r.manaFromSpirit.toFixed(1));
    });
    T.group('round 332b: Innervate ticks at low Spirit');
    var ci = withSpi(40, function (c) { c.buffs.innervate.on = true; c.gear.mp5 = 0; }), sti = WL.computeStats(b, 'human', ci);
    var ri = one(b, ci, 2, 300), ticks = ri.log.filter(function (e) { return e.type === 'mana' && e.spell === 'Innervate'; });
    T.ok(sti.mp5 === 0 && ticks.length >= 10, ticks.length + ' Innervate ticks, no MP5');
    T.ok(ticks.slice(0, 10).every(function (e) { return e.gain === Math.round(5 * sti.spi / 2); }), 'each 2 s tick: 5 × Spirit / 2 = ' + (5 * sti.spi / 2).toFixed(1) + ' (Spirit ' + sti.spi.toFixed(1) + ')');
    T.group('round 332b: Soul Harvest at low Spirit [A140]');
    var bs = tb(['shadowBolt'], { soulHarvesting: 2 }), cs = withSpi(40, function (c) { c.fight.soulHarvestEvery = 30; }), sts = WL.computeStats(bs, 'human', cs);
    var rs = one(bs, cs, 3, 120);
    T.eq(rs.harvests, 3, '3 adds die under Drain Soul');
    T.near(rs.manaFromSpirit, 3 * 10 * (sts.spi / 4) * 2, 1e-6, '2/2: 3 × 10 s × Spirit / 4 × 2 = ' + rs.manaFromSpirit.toFixed(1) + ' (all of it inside the rule, while casting)');
  });

  T.run('round 332b: Draconic Infused Emblem worn twice — one buff [A149]', function () {
    T.group('round 332b: Draconic Infused Emblem — data');
    var fx = WL.TRINKET_FX[22268], p = fx.proc;
    T.ok(p.oneBuff === true && p.kind === 'sp' && p.sp === 35 && p.chancePct === 8 && p.duration === 10, 'oneBuff: two copies share one +35 spell power buff (8%, 10 s)');
    if (WL.ITEMS) T.ok(WL.ITEMS[22268] && WL.ITEMS[22268].unique === true, 'round 366: Unique-Equipped now (its Wowhead Forever tooltip, 2026-12-18; rounds 332b–365: two could be worn) — oneBuff stays for a hand-made gear set with two');
    var others = Object.keys(WL.TRINKET_FX).filter(function (id) { return +id !== 22268 && WL.TRINKET_FX[id].proc && WL.TRINKET_FX[id].proc.oneBuff; });
    T.eq(others.length, 0, 'no other item has oneBuff (only the Emblem was measured)');

    T.group('round 332b: two copies never give +70');
    // Corruption ticks (no variance; buffs, debuffs, resistances off): every tick value two copies give is one one copy gives.
    var b = tb(['corruption', 'shadowBolt']);
    function levels(ids) {
      var v = {}, c = det(function (x) { x.gearBuilder = wear(ids); });
      for (var s = 1; s <= 5; s++) one(b, c, s, 600).log.forEach(function (e) { if (e.type === 'tick' && e.spell === 'corruption') v[e.dmg] = 1; });
      return Object.keys(v).map(Number).sort(function (a, z) { return a - z; });
    }
    var l1 = levels([22268]), l2 = levels([22268, 22268]), l0 = levels([]);
    T.ok(l2.every(function (d) { return l1.indexOf(d) >= 0; }), 'two copies: Corruption ticks ' + l2.join(', ') + ' — one copy: ' + l1.join(', '));
    T.ok(l1.length > l0.length, 'one copy adds the +35 tick values (no Emblem: ' + l0.join(', ') + ')');
    var keep = p.oneBuff; delete p.oneBuff;
    try { var lx = levels([22268, 22268]); } finally { p.oneBuff = keep; }
    T.ok(lx.length > l2.length, 'without oneBuff (rounds 209–331) two copies give more tick values (+70): ' + lx.join(', '));

    T.group('round 332b: each copy rolls its own 8%');
    var d0 = p.duration; p.duration = 0.0005;                       // every gain logs (a proc while the buff is up logs nothing)
    try {
      var c2 = det(function (x) { x.gearBuilder = wear([22268, 22268]); }), land = 0, procd = 0, twice = 0;
      for (var s = 1; s <= 24; s++) {
        var r = one(tb(['shadowBolt']), c2, s, 600);
        r.log.forEach(function (e, i) {
          if (e.type !== 'hit' || e.spell !== 'shadowBolt') return;
          land++;
          var n1 = r.log[i + 1], n2 = r.log[i + 2], g1 = n1 && n1.type === 'buff' && n1.spell === fx.name;
          if (g1) { procd++; if (n2 && n2.type === 'buff' && n2.spell === fx.name && n2.t === e.t) twice++; }
        });
      }
      var want = 1 - 0.92 * 0.92, se = Math.sqrt(want * (1 - want) / land);
      T.near(procd / land, want, 4 * se, (procd / land * 100).toFixed(2) + '% of ' + land + ' Shadow Bolt hits gain it: 1 − 0.92² = 15.36% ± ' + (4 * se * 100).toFixed(2) + ' (one copy: 8%)');
      T.eq(twice, 0, 'both copies proccing on one hit gain it once (the second is a refresh)');
      var c3 = det(function (x) { x.gearBuilder = wear([22268, 22268]); x.fight.targets = 3; }), casts = 0, rp = 0;
      for (var s3 = 1; s3 <= 16; s3++) {
        var r3 = one(tb(['rainOfFire']), c3, s3, 600), gains = {};
        r3.log.forEach(function (e) { if (e.type === 'buff' && e.spell === fx.name) gains[e.t] = 1; });
        r3.log.forEach(function (e) { if (e.type === 'cast' && e.spell === 'rainOfFire') { casts++; if (gains[e.t]) rp++; } });
      }
      var w3 = 1 - Math.pow(0.92, 6), se3 = Math.sqrt(w3 * (1 - w3) / casts);
      T.near(rp / casts, w3, 4 * se3, 'Rain of Fire on 3 enemies: ' + (rp / casts * 100).toFixed(1) + '% of ' + casts + ' casts gain it, 1 − 0.92^(2 × 3) = ' + (w3 * 100).toFixed(1) + '% (one copy: 22.1%)');
    } finally { p.duration = d0; }
  });
})();
