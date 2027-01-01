// Round 359 (2026-12-15, a public combat-log study, EV-0302; Xn: "yes") [A152][A153]: (1) your demon casts and swings at your
// speed from your Berserking (10%) and the world buff (15%) — the Imp's Firebolt 2.0 s → 1.82 s under Berserking, → 1.739 s
// with the world buff; a demon's swing interval the same. Round 401: your gear / consumable haste too (tests/test-round401.js).
// (2) Warchief's Blessing / Might of Stormwind as a consumable (data/consumables.js worldBuff, off by default): 15% cast speed
// for you as a factor of its own (like Berserking's), +300 health, 10 mana every 5 s. The Arcanite Dragonling (a guardian) is
// not touched.
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.gear.hitPct = 0; c.gear.pierce = 0; c.gear.hastePct = 0;
    c.fight.durationVarPct = c.fight.durationVarSec = 0; c.fight.healAmount = 0;
    c.combat.levelResist.on = false; c.options.activesPolicy = 'pull'; c.options.useCurseOfElements = false;
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = false; });
    Object.keys(c.debuffs).forEach(function (k) { c.debuffs[k].on = false; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = false; });
    c.pets.imp.mana = 1e7;                                   // no pauses for the Imp's mana: the gaps are the cast times
    if (f) f(c);
    return c;
  }
  function wb(f) { return det(function (c) { c.consumables.worldBuff.on = true; if (f) f(c); }); }
  function tb(rot, pet) { return { key: 't359', short: 't', name: 't', notes: '', talents: {}, pet: pet || null, sacrifice: null, oil: 'none', rotation: rot }; }
  function fight(b, race, c, dur) { return WL.simulateOnce(b, race, c, { seed: 5, duration: dur || 60, log: true }); }
  function times(r, type, spell) { return r.log.filter(function (e) { return e.type === type && e.spell === spell; }).map(function (e) { return e.t; }); }
  function gaps(t) { return t.slice(1).map(function (x, i) { return x - t[i]; }); }
  function fbGaps(r) { return gaps(r.log.filter(function (e) { return e.spell === 'pet:firebolt' && (e.type === 'pet' || e.type === 'miss'); }).map(function (e) { return e.t; })); }
  function all(a, v, tol) { return a.length > 0 && a.every(function (x) { return Math.abs(x - v) <= tol; }); }
  function swings(r) { return (r.bySpell['pet:melee'] || {}).casts || 0; }
  // the number of swings of a 60 s fight: one at 0, then every `iv(t)` s (t = the moment the next one is scheduled)
  function swingCount(dur, iv) { var n = 0; for (var t = 0; t < dur - 1e-6; t += iv(t)) n++; return n; }
  var BK = WL.RACES.troll.racials.filter(function (x) { return x.effect === 'cooldown'; })[0];

  T.run('round 359: world buff — data and defaults', function () {
    T.group('round 359: Warchief\'s Blessing / Might of Stormwind — data, defaults, tooltip, icon');
    var w = WL.CONSUMABLES.worldBuff;
    T.ok(!!w, 'data/consumables.js has worldBuff');
    if (!w) return;
    T.ok(w.id === 16609 && w.cat === 'World buff' && w.group === 'World buff' && w.speedPct === 15 && w.maxHealth === 300 && w.mp5 === 10, 'spell 16609, its own slot; 15% speed, +300 health, 10 mana every 5 s (Wowhead Forever tooltip)');
    T.ok(WL.DEFAULT_CONFIG.consumables.worldBuff.on === false && WL.pageDefaultConfig().consumables.worldBuff.on === false, 'off by default (engine and page)');
    T.ok(!!(WL.ICONS || {}).consumable_worldBuff, 'an icon (placeholder until tools/gen-icons.ps1 fetches the real one)');
    var tip = (WL.CON_TIPS || {})[16609] || '';
    T.ok(/Warchief's Blessing/.test(tip) && /15% haste to all spells and attacks/.test(tip) && /Might of Stormwind/.test(tip), 'tooltip: its name, the 15% line, Might of Stormwind the same');
    var b = tb(['shadowBolt']), s0 = WL.computeStats(b, 'human', det()), s1 = WL.computeStats(b, 'human', wb());
    T.eq(s0.speedMult, 1, 'off: speedMult 1');
    T.near(s1.speedMult, 1.15, 1e-12, 'on: speedMult 1.15');
    T.ok(s1.hastePct === s0.hastePct, 'not added to hastePct (' + s1.hastePct + ')');
    T.near(s1.maxHealth - s0.maxHealth, 300, 1e-9, '+300 health');
    T.near(s1.mp5 - s0.mp5, 10, 1e-9, '+10 MP5');
    T.ok(s1.breakdown.some(function (x) { return x.stat === 'speedPct' && x.value === 15; }), 'the stats breakdown names it (speedPct 15)');
  });

  T.run('round 359: world buff — your casts', function () {
    T.group('round 359: your cast times and GCD ÷ 1.15, multiplied with your haste and Berserking');
    var b = tb(['shadowBolt']);
    var c0 = fight(b, 'human', det()).log.filter(function (e) { return e.type === 'cast' && e.spell === 'shadowBolt'; });
    var c1 = fight(b, 'human', wb()).log.filter(function (e) { return e.type === 'cast' && e.spell === 'shadowBolt'; });
    T.ok(all(c0.map(function (e) { return e.castTime; }), 3, 1e-3), 'off: Shadow Bolt 3.0 s');
    T.ok(all(c1.map(function (e) { return e.castTime; }), 3 / 1.15, 1e-3), 'on: Shadow Bolt 3 / 1.15 = ' + (3 / 1.15).toFixed(3) + ' s');
    var g = fight(tb(['corruption']), 'human', wb()).log.filter(function (e) { return e.type === 'cast' && e.spell === 'corruption'; });
    T.ok(g.length && g.every(function (e) { return Math.abs(e.castTime - 2 / 1.15) < 1e-3 && Math.abs(e.gcd - 1.5 / 1.15) < 1e-3; }), 'Corruption: 2 / 1.15 cast, GCD 1.5 / 1.15');
    var h = wb(function (c) { c.gear.hastePct = 10; }), ch = fight(b, 'human', h).log.filter(function (e) { return e.type === 'cast' && e.spell === 'shadowBolt'; });
    T.ok(all(ch.map(function (e) { return e.castTime; }), 3 / (1.10 * 1.15), 1e-3), 'with 10% gear haste: 3 / (1.10 × 1.15) (multiplied, not added)');
    var ct = fight(b, 'troll', wb()).log.filter(function (e) { return e.type === 'cast' && e.spell === 'shadowBolt'; }).map(function (e) { return e.castTime; });
    T.ok(ct.length && ct.every(function (x) { return Math.abs(x - 3 / (1.15 * 1.1)) < 1e-3 || Math.abs(x - 3 / 1.15) < 1e-3; }) && ct.some(function (x) { return Math.abs(x - 3 / (1.15 * 1.1)) < 1e-3; }), 'Troll: 3 / (1.15 × 1.10) under Berserking, 3 / 1.15 after');
    if (WL.timelineSpan) T.near(WL.timelineSpan(b, wb(), 'shadowBolt').cast, 3 / 1.15, 1e-9, 'the custom timeline\'s span: 3 / 1.15');
    if (WL.explainSpell) {
      var x = WL.explainSpell(tb(['shadowBolt']), 'human', wb(), 'shadowBolt');
      T.ok(x && x.notes.some(function (n) { return /÷ 1\.15 world buff/.test(n); }), 'Show the maths names the world buff');
    }
  });

  T.run('round 359: the Imp\'s Firebolt', function () {
    var stepWas = WL.PET_STEP_S; WL.PET_STEP_S = 0; try {   // round 406: a demon acts on 0.81 s steps (tests/test-round406.js); off here, this is about the cast itself
    T.group('round 359: Firebolt 2.0 s; ÷ 1.10 under your Berserking, ÷ 1.15 with the world buff, and by your haste (round 401)');
    var b = tb(['shadowBolt'], 'imp');
    T.ok(all(fbGaps(fight(b, 'human', det())), 2, 1e-3), 'Human, nothing: every 2.0 s');
    T.ok(all(fbGaps(fight(b, 'human', det(function (c) { c.gear.hastePct = 20; }))), 2 / 1.2, 1e-3), '20% gear haste: every 1.667 s (round 401; still 2.0 s before)');
    T.ok(all(fbGaps(fight(b, 'human', wb())), 2 / 1.15, 1e-3), 'world buff: every ' + (2 / 1.15).toFixed(3) + ' s (the logs: 1.74 s)');
    var tg = fbGaps(fight(b, 'troll', det(), 60));
    var inBk = tg.filter(function (x) { return Math.abs(x - 2 / 1.1) < 1e-3; }), rest = tg.filter(function (x) { return Math.abs(x - 2) < 1e-3; });
    T.ok(inBk.length + rest.length === tg.length && inBk.length >= Math.floor(BK.duration / (2 / 1.1)) - 1 && rest.length > 0, 'Troll: ' + inBk.length + ' gaps of ' + (2 / 1.1).toFixed(3) + ' s under Berserking (the logs: 1.82 s), then 2.0 s');
    var tw = fbGaps(fight(b, 'troll', wb(), 60));
    T.ok(tw.every(function (x) { return Math.abs(x - 2 / 1.265) < 1e-3 || Math.abs(x - 2 / 1.15) < 1e-3; }) && tw.some(function (x) { return Math.abs(x - 2 / 1.265) < 1e-3; }), 'Troll with the world buff: 2 / (1.15 × 1.10) under Berserking, 2 / 1.15 after');
    } finally { WL.PET_STEP_S = stepWas; }
  });

  T.run('round 359: a demon\'s swings', function () {
    T.group('round 359: swing every 2.0 s; ÷ 1.10 under your Berserking, ÷ 1.15 with the world buff; the damage of a swing unchanged');
    ['succubus', 'felhunter'].forEach(function (pet) {
      var b = tb(['shadowBolt'], pet);
      var r0 = fight(b, 'human', det()), r1 = fight(b, 'human', wb()), rh = fight(b, 'human', det(function (c) { c.gear.hastePct = 20; }));
      T.eq(swings(r0), swingCount(60, function () { return 2; }), pet + ': ' + swings(r0) + ' swings in 60 s (every 2.0 s)');
      T.eq(swings(r1), swingCount(60, function () { return 2 / 1.15; }), pet + ', world buff: ' + swings(r1) + ' swings (every ' + (2 / 1.15).toFixed(3) + ' s)');
      T.eq(swings(rh), swingCount(60, function () { return 2 / 1.2; }), pet + ', 20% gear haste: ' + swings(rh) + ' swings (every 1.667 s; round 401)');
      var rt = fight(b, 'troll', det()), bk = rt.log.filter(function (e) { return e.type === 'racial'; })[0];
      var t0 = bk ? bk.t : 0, end = t0 + BK.duration;
      var a = swingCount(60, function (t) { return t >= t0 - 1e-9 && t < end - 1e-6 ? 2 / 1.1 : 2; }), z = swingCount(60, function (t) { return t > t0 + 1e-9 && t < end - 1e-6 ? 2 / 1.1 : 2; });
      T.ok(swings(rt) === a || swings(rt) === z, pet + ', Troll: ' + swings(rt) + ' swings (Berserking at ' + t0.toFixed(1) + ' s for ' + BK.duration + ' s: ' + z + ' or ' + a + ')');
    });
    if (WL.explainSpell) {
      var e0 = WL.explainSpell(tb(['shadowBolt'], 'succubus'), 'human', det(), 'pet:melee'), e1 = WL.explainSpell(tb(['shadowBolt'], 'succubus'), 'human', wb(), 'pet:melee');
      T.ok(e0 && e1 && e0.values.swing === e1.values.swing, 'one swing deals the same with the world buff (' + (e0 && e0.values.swing.toFixed(1)) + ')');
      T.ok(e1 && e1.notes.some(function (n) { return /÷ 1\.15 world buff/.test(n); }), 'Show the maths: the swing interval with the world buff');
    }
  });

  T.run('round 359: defaults and the Arcanite Dragonling', function () {
    T.group('round 359: nothing changes while off; the dragonling keeps its 2.0 s swings');
    ['wrack_ds', 'demo_pact_fire'].forEach(function (k) {
      var c0 = WL.pageDefaultConfig(); c0.fight.iterations = 6;
      var c1 = JSON.parse(JSON.stringify(c0)); c1.consumables.worldBuff.on = false;
      var bld = JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0]));
      T.ok(WL.simulate(bld, 'orc', c0).dps === WL.simulate(bld, 'orc', c1).dps, k + ': the page default = world buff explicitly off');
    });
    var c = wb(function (x) { x.professions = x.professions || {}; x.professions.engineering = true; x.consumables.arcaniteDragonling.on = true; });
    var r = fight(tb(['searingPain'], 'imp'), 'troll', c, 60), K = 'item:arcaniteDragonling';
    var sw = r.log.filter(function (e) { return e.spell === K && e.type !== 'cast'; }).map(function (e) { return e.t; });
    T.ok(sw.length > 10 && Math.abs(sw[0] - 3) < 0.01 && gaps(sw).every(function (g) { return g >= 2 - 1e-6; }) && gaps(sw).some(function (g) { return Math.abs(g - 2) < 1e-6; }), 'the dragonling (Troll, world buff on): first swing at 3 s, then 2.0 s apart or more (' + sw.length + ' swings)');
  });

  T.run('round 359: settings codes', function () {
    T.group('round 359: old codes still work; the world buff round-trips');
    var p = WL.pageDefaultConfig(), code0 = WL.encodeSettings(p);
    var o = WL.decodeSettings(code0); o.cons = (o.cons || []).filter(function (k) { return k !== 'worldBuff'; });   // a code from before round 359
    var c = WL.pageDefaultConfig(); c.consumables.worldBuff.on = true;
    var unk = WL.applySettings(c, o);
    T.ok(unk.length === 0 && c.consumables.worldBuff.on === false, 'an old code: no unknown names, the world buff off');
    var q = WL.pageDefaultConfig(); q.consumables.worldBuff.on = true;
    var d = WL.pageDefaultConfig(); WL.applySettings(d, WL.decodeSettings(WL.encodeSettings(q)));
    T.ok(d.consumables.worldBuff.on === true, 'a code with the world buff on keeps it on');
  });
})();
