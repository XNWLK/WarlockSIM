// Round 310 tests — the BiS page's measuring tools (private/bis-page, local only) get a result cache and early stopping. The user:
// "any way to save certain things so that future computations can be done faster?" → "go for all 4" (this file: 1–3).
//  * rcache-lib.js: what decides a number (the key), what a job exercises, when an older engine's numbers still hold (probes),
//    reading the part files; rcache.js keeps the files and runs the probe fights.
//  * early.js: which items stop before all 20 chunks, and that the page's list stays what it was (recorded chunk data).
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var P = '../private/bis-page/', lib = src(P + 'rcache-lib.js'), early = src(P + 'early.js'), rc = src(P + 'rcache.js'), aj = src(P + 'alts.js'), ar = src(P + 'alts-run.js'), tr = src(P + 'trinkets.js'), al = src(P + 'alts-lib.js'), rd = src(P + 'README.md');
  if (!lib || !early || !rc) { T.run('round 310: the result cache', function () { T.group('round 310'); T.warn('private/bis-page not readable here (not in the repository, or file://)'); }); return; }
  function mod(t) { var m = { exports: {} }; new Function('module', t)(m); return m.exports(); }
  var X = mod(lib), EL = mod(early);
  function hash(s) { var a = 0xdeadbeef, b = 0x41c6ce57; for (var i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 2654435761); b = Math.imul(b ^ s.charCodeAt(i), 1597334677); } return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0'); }
  var clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  function base() { var c = WL.applyPageDefaults(clone(WL.DEFAULT_CONFIG)); delete c.gearMode; delete c.gearBuilder; return c; }
  var B0 = base(), BUILD = WL.BUILDS.filter(function (b) { return b.key === 'destro_incin_ds'; })[0] || WL.BUILDS[0];
  function cfg(slots, mut, ench) {
    var c = clone(B0), gb = { on: true, slots: {}, enchants: ench || {}, manual: {} }; Object.keys(slots).forEach(function (s) { gb.slots[s] = { id: slots[s] }; });
    var sh = WL.gearSheet(gb, c).sheet; WL.GEAR_STAT_KEYS.forEach(function (s) { c.gear[s] = sh[s]; }); c.gear.critIncludesAll = false; c.gearBuilder = gb; if (mut) mut(c); return c;
  }
  function job(c, b, race) { return X.job(WL, hash, b || BUILD, race || 'gnome', B0, c); }

  T.run('round 310: the key', function () {
    T.group('round 310: what decides a number');
    var L = { hands: 10251, trinket1: 18467, trinket2: 18371 }, k = job(cfg(L)).cell;
    T.eq(job(cfg(L)).cell, k, 'the same job, the same key (every time)');
    T.eq(job(cfg(L, function (c) { c.fight.seed = 777; c.fight.iterations = 50; })).cell, k, 'seed and number of fights are not in the cell (they are in the key next to it)');
    T.ok(X.keyOf(k, 1000, 12345) !== X.keyOf(k, 1000, 20264) && X.keyOf(k, 1000, 12345) !== X.keyOf(k, 200, 12345), 'key: cell, fights, seed');
    T.ok(job(cfg(L, function (c) { c.fight.duration = 60; })).cell !== k, 'the fight length is'); T.ok(job(cfg(L, function (c) { c.fight.bossType = 'undead'; })).cell !== k, 'the boss type'); T.ok(job(cfg(L, function (c) { c.combat.baseHitPct = 95; })).cell !== k, 'the enemy');
    T.ok(job(cfg(L, function (c) { c.consumables.majorSpellblasting.on = false; })).cell !== k, 'a potion'); T.ok(job(cfg(L), null, 'orc').cell !== k, 'the race');
    T.ok(job(cfg(L, function (c) { c.gear.sp += 0.01; })).cell !== k, 'the gear sums, to the last digit'); T.ok(job(cfg(L, null, { mainHand: { id: 8217 } })).cell !== k, 'the enchants');
    var b = clone(BUILD); b.name = 'x'; b.short = 'y'; b.notes = 'z'; b.key = 'custom_1'; b.gearOf = 'wrack_ds'; T.eq(job(cfg(L), b).cell, k, 'a build\'s key, name and notes are not');
    b = clone(BUILD); b.talents[Object.keys(b.talents)[0]] = 0; T.ok(job(cfg(L), b).cell !== k, 'its talents are'); b = clone(BUILD); b.rotation = b.rotation.slice().reverse(); T.ok(job(cfg(L), b).cell !== k, 'its rotation');
    b = clone(BUILD); b.params = Object.assign({ zz: { sec: 1 } }, b.params); T.ok(job(cfg(L), b).cell !== k, 'its parameters'); b = clone(BUILD); b.somethingNew = 1; T.ok(job(cfg(L), b).cell !== k, 'and any field it may get later');
    var threw = false; try { X.delta(B0, Object.assign(clone(B0), { gearMode: 'preBis' })); } catch (e) { threw = true; } T.ok(threw, 'a config with a gear mode is refused (its lists would not be in the key)');

    T.group('round 310: an item edit only touches the jobs that wear it');
    var it = WL.ITEMS[10251], was = it.stats.shadowSp, other = { hands: 12977, trinket1: 18467 }, o = job(cfg(other)).cell;
    try { it.stats.shadowSp = 31; T.ok(job(cfg(L)).cell !== k, 'its stats: another key for who wears it'); T.eq(job(cfg(other)).cell, o, 'the same key for who does not'); } finally { it.stats.shadowSp = was; }
    var fx = WL.TRINKET_FX[18371], s = JSON.stringify(fx);
    try { fx.use.amount = (fx.use.amount || 0) + 1; T.ok(job(cfg(L)).cell !== k, 'a trinket effect: the same'); T.eq(job(cfg(other)).cell, o, '(not for another trinket)'); } finally { WL.TRINKET_FX[18371] = JSON.parse(s); }
    T.eq(job(cfg(L)).cell, k, 'back as it was');
    fx = WL.ITEM_FX[17780]; var bl = job(cfg({ mainHand: 17780 })).cell, ab = fx.about; try { fx.about = 99; T.eq(job(cfg({ mainHand: 17780 })).cell, bl, 'its worth for the item list (about) is not in the key'); fx.proc.mana++; T.ok(job(cfg({ mainHand: 17780 })).cell !== bl, 'its proc is'); fx.proc.mana--; } finally { fx.about = ab; }
    var set = { 0: 0 }, pieces = WL.SET_FX[122].pieces.filter(function (id) { return WL.ITEMS[id]; }), sl = {}; pieces.forEach(function (id) { sl[WL.ITEMS[id].slot] = id; }); delete set[0];
    if (Object.keys(sl).length >= 3) { var sk = job(cfg(sl)), p = WL.SET_FX[122].at[3], c0 = p.chancePct; try { p.chancePct = 50; T.ok(job(cfg(sl)).cell !== sk.cell, 'a set effect that is worn'); T.eq(job(cfg(L)).cell, k, '(not for who wears no set)'); } finally { p.chancePct = c0; } }

    T.group('round 310: settings as a difference');
    var c = cfg(L, function (q) { q.fight.duration = 60; q.options.somethingNew = { a: 1 }; delete q.options.bookRanks; q.gear.hitPct = 3; }), d = X.delta(B0, c), back = X.apply(B0, d, c.fight.iterations, c.fight.seed);
    T.eq(JSON.stringify(X.delta(B0, back)), JSON.stringify(d), 'difference → settings → the same difference'); T.ok(back.fight.duration === 60 && back.options.somethingNew.a === 1 && !('bookRanks' in back.options) && back.gear.hitPct === 3 && back.gearBuilder.slots.hands.id === 10251, 'changed, new and missing settings come back');
    T.eq(JSON.stringify(X.delta(B0, cfg(L)).set), '[]', 'the page defaults: no difference besides the gear');
  });

  T.run('round 310: the probes', function () {
    T.group('round 310: do an older engine\'s numbers hold?');
    function rows(n) { var r = {}; for (var i = 0; i < 6; i++) r['c' + i] = { label: 'core ' + i, core: true, cls: [], h: 'h' + i, n: 100, seed: 1, r: [900 + i, 5], feats: ['list', 'set' + i] };
      r.t1 = { label: 'trinket 1', core: false, cls: ['trinket:use:sp'], h: 'ht1', n: 20, seed: 1, r: [910.25, 5], feats: ['list', 'fx1'] };
      r.t2 = { label: 'trinket 2', core: false, cls: ['trinket:proc:dmg'], h: 'ht2', n: 20, seed: 1, r: [911.5, 5], feats: ['list', 'fx2'] }; if (n) n(r); return { rows: r }; }
    var j0 = [{ f: 'list', c: [] }], j1 = [{ f: 'list', c: [] }, { f: 'fx1', c: ['trinket:use:sp'] }], j2 = [{ f: 'list', c: [] }, { f: 'fx2', c: ['trinket:proc:dmg'] }], j3 = [{ f: 'fx3', c: ['trinket:use:sp'] }];
    var c = X.compare(rows(), rows()); T.ok(c.verdict === 'same' && c.common === 8 && X.covers(c, j0) && X.covers(c, j1) && X.covers(c, j2), 'all equal: everything the probes exercised holds');
    T.ok(!X.covers(c, j3), 'an effect no probe wore does not (whatever the others say)'); T.ok(!X.covers(c, [{ f: 'set fight.duration=45', c: [] }]), 'nor a setting no probe had');
    c = X.compare(rows(), rows(function (r) { r.c3.r = [903.0000000000001, 5]; })); T.ok(c.verdict === 'different' && !X.covers(c, j0), 'one core probe off by the last bit: nothing holds');
    c = X.compare(rows(), rows(function (r) { r.t1.r = [910.26, 5]; })); T.ok(c.verdict === 'partial' && X.covers(c, j0) && X.covers(c, j2) && !X.covers(c, j1), 'only a trinket\'s probe differs: what wears that kind of effect is stale, the rest holds');
    var other = [{ f: 'list', c: ['trinket:use:sp'] }]; T.ok(!X.covers(c, other), '… also another trinket of the same kind');
    c = X.compare(rows(), rows(function (r) { r.t1.h = 'edited'; r.t1.r = [950, 5]; })); T.ok(c.verdict === 'same' && X.covers(c, j2) && !X.covers(c, j1), 'an edited trinket (other contents): no statement about the engine, its own numbers are not used');
    c = X.compare(rows(), rows(function (r) { delete r.c0; delete r.c1; delete r.c2; })); T.ok(c.verdict === 'incomparable' && !X.covers(c, j0), 'too few core probes in common: not used'); T.ok(!X.covers(X.compare(rows(), null), j0) && !X.covers(null, j0), 'no probe: not used');
    c = X.compare(rows(function (r) { r.c0.r = [null]; }), rows(function (r) { r.c0.r = [1]; })); T.eq(c.verdict, 'different', 'a probe without numbers is not equal');
    var L = cfg({ trinket1: 12930 }, function (q) { q.fight.zone = 'marsh'; }), f = job(L).feats, g = job(cfg({ trinket1: 12930 })).feats; T.ok(f.length === g.length + 1 && f[0].f !== g[0].f && f[0].c[0] === 'trinket:equip:', 'a conditional effect counts as exercised per boss type and zone');
  });

  T.run('round 310: the files', function () {
    T.group('round 310: reading part files');
    var l = X.line('0123456789abcdef', 1000, 12345, 881.2345678901234, 3210.4), r = X.parse(l + l); T.ok(r.list.length === 2 && r.list[0].d === 881.2345678901234 && r.list[0].t === 3210 && r.used === 2 * l.length && !r.bad && l.length < 100, 'a line (' + l.length + ' characters) comes back exactly');
    r = X.parse(l + l.slice(0, 40)); T.ok(r.list.length === 1 && r.used === l.length && !r.bad, 'a line cut by a stop is left alone'); r = X.parse(l.slice(0, 40) + '\n' + l + '{"c":"0123456789abcdef","n":1000,"s":1,"d":null}\n\n'); T.ok(r.list.length === 1 && r.bad === 2, 'broken lines are left out');
    T.ok(/flag: 'wx'/.test(rc) && /process\.kill\(pid, 0\)/.test(rc), 'one process runs the probes (lock; a dead process\'s lock is taken over)');
    T.ok(/engineText\(root\) !== before/.test(rc), 'files that change while they are loaded: an error, not a mixed engine');
  });

  // ---- early stopping ----
  function rng(seed) { return function () { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var O = { C: 20, start: 4, step: 2, max: 5, maxLoss: 15 };
  // the page's outcome of a pool: the ▼ list and the items that beat the main, with their numbers (alts.js's rules)
  function outcome(dfs, n) { var a = dfs.map(function (df, i) { var s = df.length >= O.C ? EL.stat(df) : null; return s && { i: i, d: s.d, se: s.se, tie: EL.tieOf(s.d, s.se) }; }).filter(Boolean);
    return JSON.stringify([a.filter(function (x) { return (x.tie || x.d <= 0) && x.d >= -O.maxLoss; }).sort(function (p, q) { return q.d - p.d; }).slice(0, O.max), a.filter(function (x) { return !x.tie && x.d > 0; })]); }
  function screen(all) {   // = alts.js: the screen on the first 4 chunks
    var p = all.map(function (df, i) { return { i: i, s: EL.stat(df.slice(0, 4)) }; }), below = p.filter(function (x) { return !(x.s.d > 0.5 + 3 * x.s.se); }).sort(function (a, b) { return b.s.d - a.s.d; }), fifth = below[O.max - 1], cut = fifth ? fifth.s.d - Math.max(1, 3 * fifth.s.se) : -Infinity;
    return p.filter(function (x) { return x.s.d >= cut && x.s.d >= -O.maxLoss - Math.max(1, 3 * x.s.se); }).map(function (x) { return x.i; });
  }
  function tryPool(all, step) { var ran = 0, o = Object.assign({}, O, { step: step || O.step }), dfs = EL.runPool(all.length, function (i, n) { return all[i].slice(0, n); }, o); dfs.forEach(function (d) { ran += d.length; });
    return { same: outcome(dfs) === outcome(all), ran: ran, all: all.length * O.C, up: all.filter(function (df) { return df.length; }).length }; }

  T.run('round 310: early stopping', function () {
    T.group('round 310: early stopping, synthetic pools');
    var r = rng(310), g = function () { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }, bad = 0, ran = 0, all = 0, n = 2000;
    for (var t = 0; t < n; t++) { var pool = [], m = 5 + Math.floor(r() * 12), spread = 2 + r() * 14, sd = 0.6 + r() * 2.5; for (var i = 0; i < m; i++) { var mu = 2 - r() * spread, s = sd * (0.6 + 0.8 * r()), df = []; for (var c = 0; c < 20; c++) df.push(mu + s * g()); pool.push(df); }
      var x = tryPool(pool); if (!x.same) bad++; ran += x.ran; all += x.all; }
    T.ok(bad <= 1, n + ' random pools: the list, its numbers and the items above the main are the same (' + bad + ' differ)'); T.ok(ran < 0.95 * all, 'chunks run: ' + (100 * ran / all).toFixed(0) + '%');
    var flat = []; for (i = 0; i < 8; i++) { flat.push([]); for (c = 0; c < 20; c++) flat[i].push(0); } T.ok(tryPool(flat).same && tryPool(flat).ran === 160, 'items that change nothing at all (all ties): none stops');
    var far = []; for (i = 0; i < 9; i++) { far.push([]); for (c = 0; c < 20; c++) far[i].push(-2 * i - (i > 6 ? 20 : 0) + 0.3 * (c % 2 ? 1 : -1)); } x = tryPool(far); T.ok(x.same && x.ran === 5 * 20 + 4 * 8, 'five clear ones: the other four stop after the first 8 chunks (' + x.ran + ')');
    var few = far.slice(0, 4).concat([far[8]]); x = tryPool(few); T.ok(x.same && x.ran === 4 * 20 + 8, 'fewer than five: only what is below the loss limit stops');
    var drift = far.slice(0, 5).map(function (d) { return d.slice(); }); drift.push(far[5].map(function (v, c) { return c < 4 ? -30 + 0.01 * c : 0; })); var dfs = EL.runPool(6, function (i, q) { return drift[i].slice(0, q); }, O);
    T.ok(dfs.length === 6 && EL.range([1, 2, 3, 4, 1, 2, 3, 4], 20, 0).hi > 2.5 + 3.8 * EL.sdOf([1, 2, 3, 4, 1, 2, 3, 4]) / Math.sqrt(8) && EL.range(far[0], 20).lo === EL.range(far[0], 20).hi, 'after 8 chunks the range is almost 4 standard errors each way; with all chunks it is the number');
    T.ok(EL.range([1, 1, 1, 1], 20, 2).hi > 3.9, 'a quiet start does not count as certain (the pool\'s spread is the floor)');

    T.group('round 310: early stopping, ▲ candidates');
    var need = 0.5, miss = 0, saved = 0, cand = 3000; for (t = 0; t < cand; t++) { var mu2 = 3 - 8 * r(), sd2 = 0.6 + 2 * r(), d2 = []; for (c = 0; c < 20; c++) d2.push(mu2 + sd2 * g()); var got = EL.runUp(function (q) { return d2.slice(0, q); }, Object.assign({ need: need, floor: 1 }, { C: 20, start: 4, step: 2 })), w = function (s) { return s.d > need && s.d > 2 * s.se; }; saved += 20 - got.length; if (w(EL.stat(d2)) && got.length < 20) miss++; if (!w(EL.stat(d2)) && w(EL.stat(got))) miss++; }
    T.ok(miss <= 1, cand + ' random candidates: none that wins is stopped, none that stops wins (' + miss + ' differ)'); T.ok(saved > 0.2 * cand * 20, 'chunks saved: ' + (100 * saved / cand / 20).toFixed(0) + '%');
  });

  // Recorded chunk differences (alts.js with ALTS_EARLY=0 ALTS_SCREEN=20 ALTS_RECORD, 1,000 fights a chunk, 2026-11-30)
  var REC = {
    'destro_incin_ds hands': [
      [1.1961, 1.5329, 1.4031, 1.3806, 1.4227, 1.8008, 1.7971, 0.7169, 1.6658, 1.0046, 1.0372, 1.9127, 1.7016, 0.642, 1.6289, 2.1835, 1.3396, 1.847, 0.8681, 1.2098],   // 14146
      [-1.0632, -1.0492, -1.2718, -0.8063, -1.1813, -0.6864, -0.5687, -0.8824, -1.0293, -0.4151, -1.4437, -0.2231, -0.5377, -1.3163, -0.3348, -0.0071, -1.3641, -0.6432, -1.0795, -0.8796],   // 18408
      [-2.7551, -2.4479, -1.8154, -2.8913, -4.2252, -4.1586, -1.688, -3.5817, -3.1572, -4.1126, -3.1884, -1.9383, -2.2714, -2.7629, -3.9137, -2.0962, -3.4075, -2.6387, -2.7851, -3.2223],   // 287018
      [-4.7446, -3.9752, -4.0791, -4.8412, -5.1646, -5.1105, -3.8365, -4.5612, -4.077, -4.1299, -5.3071, -2.5231, -4.6684, -5.1587, -3.3921, -3.8244, -5.2393, -3.4308, -4.8384, -4.5282],   // 21318
      [-4.9459, -5.1342, -4.7731, -4.5208, -5.6749, -4.5322, -4.8332, -5.3882, -5.3198, -5.1182, -5.5468, -4.9238, -5.0501, -5.124, -5.3919, -4.922, -5.3774, -4.9684, -4.9199, -5.359],   // 22256
      [-5.3634, -5.4538, -5.6943, -5.9176, -5.5742, -5.8602, -5.0571, -5.4591, -5.223, -4.538, -5.9109, -4.6417, -5.2226, -5.6568, -5.0135, -4.6344, -5.6333, -5.096, -5.7906, -5.831],   // 10019
      [-8.3217, -8.2244, -6.7567, -8.1369, -8.7304, -7.4033, -7.4564, -7.903, -7.3773, -8.7998, -8.9275, -6.4988, -8.1221, -7.7544, -8.5371, -7.7969, -7.8463, -8.3337, -8.7411, -8.3157],   // 271945
      [-8.3217, -8.2244, -6.7567, -8.1369, -8.7304, -7.4033, -7.4564, -7.903, -7.3773, -8.7998, -8.9275, -6.4988, -8.1221, -7.7544, -8.5371, -7.7969, -7.8463, -8.3337, -8.7411, -8.3157],   // 272097
      [-6.9802, -7.0837, -6.782, -6.4792, -7.6214, -6.6362, -6.7427, -7.3188, -7.2967, -6.8775, -7.5612, -6.7949, -7.123, -7.0571, -7.1127, -6.8153, -7.2625, -6.8689, -6.9509, -7.0476],   // 254099
      [-6.6077, -7.6239, -7.4086, -6.6929, -8.2722, -7.767, -6.5883, -8.2408, -8.3526, -8.1687, -7.6849, -6.8054, -5.6087, -7.2538, -7.8561, -6.8865, -7.0245, -7.4192, -6.7011, -7.7518],   // 16705
      [-8.9888, -9.6274, -9.4781, -9.4913, -10.3216, -9.4938, -9.0184, -9.865, -9.9882, -10.1947, -9.3562, -9.0066, -8.1452, -9.5124, -10.1193, -8.5375, -9.3506, -9.8227, -8.735, -9.4495],   // 286989
      [-7.9102, -8.3278, -8.2252, -8.3658, -9.1683, -8.1784, -8.2513, -7.8175, -8.6018, -8.4103, -8.7611, -7.9771, -8.7346, -8.6054, -8.6098, -7.8934, -8.613, -8.2929, -8.5237, -8.4376],   // 18409
    ],
    'destro_incin_ds finger2': [
      [-0.3355, 0.0031, -1.0104, -1.7712, -1.1975, -0.9348, -0.1173, -1.0916, -0.9279, -0.5162, -1.2522, 0.7964, -0.9848, -1.3354, 0.1528, -0.6321, -0.4614, -0.4206, -1.3832, -1.1536],   // 22339
      [-3.9856, -3.3955, -4.2971, -5.1566, -4.5752, -4.7299, -3.3326, -4.603, -3.9573, -3.8157, -4.5276, -2.6125, -4.1082, -4.5597, -3.2238, -3.815, -3.6565, -3.7251, -4.3676, -4.2932],   // 19325
      [-4.3526, -4.5944, -3.3125, -4.6868, -4.0121, -5.1786, -3.7867, -4.8171, -4.7035, -4.6028, -4.5908, -2.2773, -4.6791, -3.9285, -4.1811, -4.0578, -3.7071, -4.3539, -5.6749, -4.0725],   // 13001
      [-5.5952, -4.7155, -4.8292, -5.7689, -5.5746, -6.7227, -4.4262, -6.8265, -5.5387, -5.1242, -6.4516, -3.3129, -5.29, -5.7741, -4.6145, -5.8308, -5.0591, -5.4455, -6.8881, -5.2892],   // 22433
      [-5.4205, -5.9908, -4.6962, -6.0791, -5.2438, -6.0228, -4.8367, -6.1574, -5.8039, -6.1686, -5.7288, -3.8021, -5.5195, -5.9169, -5.5678, -5.2615, -4.5112, -5.8162, -6.8184, -4.96],   // 275738
      [-5.3991, -6.2096, -4.4398, -6.3063, -5.1557, -6.228, -4.8985, -6.4188, -5.8058, -6.1476, -5.7698, -3.8731, -5.7672, -5.4416, -5.5648, -5.3787, -4.6278, -6.0239, -6.6394, -4.9445],   // 276073
      [-7.152, -6.5053, -6.7145, -7.8457, -7.3206, -8.4139, -6.5109, -8.5658, -7.771, -7.2121, -8.241, -4.9802, -7.5904, -7.5876, -6.4421, -7.7134, -7.1215, -7.4351, -8.9009, -7.0765],   // 12926
      [-7.2472, -7.1629, -7.3644, -7.6792, -6.9202, -6.5355, -6.6739, -7.2056, -7.0927, -7.0204, -7.2971, -7.1285, -7.2759, -7.167, -6.6907, -7.3308, -7.4214, -6.7912, -6.9699, -7.2719],   // 18314
      [-5.7313, -4.7386, -4.9899, -5.605, -5.5306, -7.0041, -4.6657, -6.8448, -5.9179, -5.3664, -6.5905, -3.393, -5.5065, -5.7417, -4.6602, -5.9695, -5.1596, -5.7427, -7.2138, -5.4469],   // 21563
      [-8.5821, -9.2932, -7.5857, -9.5066, -8.4085, -9.629, -8.5865, -9.5187, -9.1389, -9.5319, -8.9733, -6.8373, -9.1398, -8.8218, -8.734, -8.514, -8.5011, -8.8186, -10.2004, -8.8267],   // 17045
      [-8.5821, -9.2932, -7.5857, -9.5066, -8.4085, -9.629, -8.5865, -9.5187, -9.1389, -9.5319, -8.9733, -6.8373, -9.1398, -8.8218, -8.734, -8.514, -8.5011, -8.8186, -10.2004, -8.8267],   // 19109
      [-7.3644, -8.3138, -9.1315, -8.4088, -8.8035, -9.5229, -7.9676, -8.9245, -8.6668, -7.571, -8.7134, -7.9098, -9.0235, -8.9714, -8.4486, -8.3746, -8.3972, -8.7567, -8.678, -8.597],   // 280015
    ],
  };
  T.run('round 310: early stopping on recorded chunks', function () {
    T.group('round 310: early stopping, recorded slots');
    if (!Object.keys(REC).length) { T.warn('no recorded slot'); return; }
    Object.keys(REC).forEach(function (k) {
      var all = REC[k], fi = screen(all), pool = fi.map(function (i) { return all[i]; }), x = tryPool(pool); T.ok(all.every(function (d) { return d.length === 20; }), k + ': ' + all.length + ' items × 20 chunks, ' + pool.length + ' past the screen');
      T.ok(x.same, k + ': the shown items, their DPS, SE and order are identical (' + x.ran + ' of ' + x.all + ' chunks)');
      var r = rng(77), bad = 0, ran = 0, tot = 0, n = 500; for (var t = 0; t < n; t++) { var ix = []; for (var c = 0; c < 20; c++) ix.push(c); for (c = 19; c > 0; c--) { var z = Math.floor(r() * (c + 1)), h = ix[c]; ix[c] = ix[z]; ix[z] = h; }
        var sh = all.map(function (d) { return ix.map(function (q) { return d[q]; }); }), pl = screen(sh).map(function (i) { return sh[i]; }), y = tryPool(pl); if (!y.same) bad++; ran += y.ran; tot += y.all; }
      T.eq(bad, 0, k + ': the same with the chunks in ' + n + ' other orders (' + (100 * ran / tot).toFixed(0) + '% of the chunks run)');
    });
  });

  T.run('round 310: the tools', function () {
    T.group('round 310: where it is used');
    T.ok(/ALTS_EARLY !== '0'/.test(aj) && /EL\.runPool\(full\.length/.test(aj) && /C\.dps\(j, N, SEEDS\[i\]\)/.test(aj), 'alts.js: the cache and early stopping (on by default since round 344; ALTS_EARLY=0 = off)'); T.ok(/rule: \{ max: MAXALTS, maxLoss: MAXLOSS, margin: MARGIN, pool: POOL, screen: SCREEN, swOneAlt: SW_ONE_ALT \}/.test(aj), 'alts.json\'s rule is as it was (partial reruns still merge)');
    T.ok(/RC\.load\(ROOT/.test(al) && /rcache\.js'\), 'prepare'/.test(ar) && /\.stats'/.test(ar), 'alts-lib.js / alts-run.js: the engine\'s fingerprint, the probes first, the totals'); T.ok(/h: w\.cell, e: g\.env/.test(tr) && /adopt/.test(tr) && /old-lines-stale/.test(tr), 'trinkets.js: fingerprints in its own files, old lines adopted or stale'); T.ok(/rcache\.js/.test(rd) && /ALTS_EARLY/.test(rd), 'README.md');
  });
})();
