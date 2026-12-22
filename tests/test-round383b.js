// Round 383 tests (2026-12-22), the small items of the review: a timeline Hellfire or Life Tap waits for health; an old settings
// code opens the same on every page; the log changes no fight; Bane of Havoc needs its mana; every item's stats and side against
// its tooltip; the shipped results, length table and scaling belong to the current files (hashes only, no Workers).
(function () {
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function cfg(f) { var c = WL.pageDefaultConfig(); c.gearMode = null; f(c); return c; }
  function build(k) { return clone(WL.BUILDS.filter(function (b) { return b.key === k; })[0]); }

  T.run('round 383: a fight timeline and your health', function () {
    T.group('round 383: a fight timeline and your health');
    var b = build('destro_incin_succ'), c = cfg(function (c) { c.fight.healAmount = 0; c.fight.distance = 5; }), t;
    var skips = function (r, k) { return r.log.filter(function (e) { return e.type === 'skip' && e.spell === k && e.timeline && e.health; }); };
    var casts = function (r, k) { return r.log.filter(function (e) { return e.type === 'cast' && e.spell === k; }).length; };
    b.timeline = []; for (t = 0; t < 60; t += 15.5) b.timeline.push({ t: t, k: 'hellfire' });
    var r = WL.simulateOnce(b, 'orc', c, { seed: 7, duration: 120, log: true });
    T.ok(r.health.min > 0, 'Hellfire every 15.5 s without heals: you never drop to 0 (lowest ' + Math.round(r.health.min) + '; before: below 0)');
    T.ok(casts(r, 'hellfire') >= 1 && skips(r, 'hellfire').length >= 1, 'the first is cast, one without the health for it is skipped when the next is due');
    var s0 = (skips(r, 'hellfire')[0] || {}).t;
    T.ok(r.log.some(function (e) { return e.type === 'cast' && e.t < s0 - 0.5 && e.t > s0 - 15 && e.spell !== 'hellfire'; }), 'while it waits the priority goes on');
    b.timeline = []; for (t = 0; t < 40; t += 2) b.timeline.push({ t: t, k: 'lifeTap' });
    r = WL.simulateOnce(b, 'orc', c, { seed: 7, duration: 60, log: true });
    T.ok(r.health.min > 0 && casts(r, 'lifeTap') >= 5 && skips(r, 'lifeTap').length >= 5, 'Life Tap every 2 s: taps while the health lasts, the rest are skipped with the reason "health"');
    b.timeline = [{ t: 0, k: 'hellfire' }, { t: 15.5, k: 'hellfire' }];
    r = WL.simulateOnce(b, 'orc', cfg(function (c) { c.fight.distance = 5; c.fight.healAmount = 400; c.fight.healEvery = 5; }), { seed: 7, duration: 120, log: true });
    T.ok(casts(r, 'hellfire') === 2 && !skips(r, 'hellfire').length && r.health.min > 0, 'with heals the last entry waits as long as it needs and is cast');
  });

  T.run('round 383: settings codes from before a setting existed', function () {
    T.group('round 383: settings codes from before a setting existed');
    var D = WL.DEFAULT_CONFIG, other = function (v) { return typeof v === 'number' ? v + 3 : typeof v === 'boolean' ? !v : typeof v === 'string' ? 'zz' : v; };
    var changed = function () { var c = WL.pageDefaultConfig(); ['fight', 'options'].forEach(function (s) { Object.keys(c[s]).forEach(function (k) { c[s][k] = other(c[s][k]); }); }); return c; };
    var bad = [], n = 0, snap = WL.settingsSnapshot(WL.pageDefaultConfig());
    ['fight', 'options'].forEach(function (s) {
      Object.keys(D[s]).forEach(function (k) {
        var o = clone(snap), c = changed(); delete o[s][k]; WL.applySettings(c, o); n++;
        var want = s + '.' + k === 'fight.durationVarMode' ? 'pct' : D[s][k];
        if (JSON.stringify(c[s][k]) !== JSON.stringify(want)) bad.push(s + '.' + k + ' = ' + JSON.stringify(c[s][k]));
      });
    });
    T.ok(n > 30 && !bad.length, 'a code without a fight or options setting gives its default, never the value the page had (' + n + ' settings)', bad.join(', '));
    var c = changed(); c.itemSummons = false; c.combat.resistModel = 'classic'; WL.applySettings(c, { v: 1, fight: { duration: 200 } });
    T.eq(c.fight.duration, 200, 'what the code has is taken'); T.eq(c.itemSummons, true, 'item summons: on, as when the code was made');
    T.eq(c.combat.resistModel, 'classic', 'the resistance model stays the page\'s'); T.eq(c.options.includePetDamage, other(D.options.includePetDamage), 'a code without the whole section leaves it');
  });

  T.run('round 383: the log changes nothing', function () {
    T.group('round 383: the log changes nothing');
    // an Imp short of mana: the log's extra reads of its mana used to shift some Firebolts by rounding (5 of these 20 fights)
    var b = build('demo_pact_fire'), c = cfg(function (c) { c.fight.latencyMs = 1500; c.debuffs.judgementOfWisdom.on = false; }), diff = [];
    for (var i = 0; i < 20; i++) {
      var x = WL.simulateOnce(b, 'human', c, { seed: 1000 + i, duration: 650, log: false }).dps, y = WL.simulateOnce(b, 'human', c, { seed: 1000 + i, duration: 650, log: true }).dps;
      if (x !== y) diff.push(i + ': ' + x + ' / ' + y);
    }
    T.ok(!diff.length, '20 fights of 650 s: the same DPS to the last digit with the log on and off', diff.join('; '));
  });

  T.run('round 383: Bane of Havoc and mana', function () {
    T.group('round 383: Bane of Havoc and mana');
    ['destro_incin_succ', 'destro_incin_ds'].forEach(function (k) {
      var c = cfg(function (c) { c.fight.targets = 3; c.fight.multiDot = true; c.debuffs.judgementOfWisdom.on = false; }), low = Infinity, n = 0;
      for (var i = 0; i < 20; i++) WL.simulateOnce(build(k), 'orc', c, { seed: 1000 + i, duration: 400 + 12 * i, log: true }).log.forEach(function (e) { if (e.mana < low) low = e.mana; if (e.type === 'cast' && e.spell === 'baneOfHavoc') n++; });
      T.ok(low >= 0 && n >= 20, k + ', 3 targets, 400 to 628 s: mana never below 0 (lowest ' + low + ', ' + n + ' Banes of Havoc; before: down to −24)');
    });
  });

  T.run('round 383: item stats', function () {
    T.group('round 383: item stats');
    var I = WL.ITEMS, st = function (id, k) { return (I[id].stats || {})[k] || 0; };
    [[2621, 'sta', -5], [2944, 'sta', -3], [4462, 'sta', -6], [4746, 'sta', -11], [5611, 'spi', -3], [6199, 'sta', -5], [6440, 'sta', -10], [18425, 'int', -20],
      [284228, 'sta', -10], [284668, 'sta', -5], [287034, 'spi', -10], [279892, 'mp5', 0]].forEach(function (x) { T.eq(st(x[0], x[1]), x[2], I[x[0]].name + ': ' + x[1] + ' ' + x[2]); });
    var fx = WL.ITEM_FX[279892];
    T.ok(fx && fx.slot === 'back' && fx.equip.mp5 === 4 && fx.equip.zones.forest === 1 && Object.keys(fx.equip.zones).length === 1, 'Wisdom of Ursol: 4 mana per 5 s, only in the zone Forest and Grassland');
    var mp5 = function (zone) { var c = cfg(function (c) { c.fight.zone = zone; c.gearBuilder = { on: true, slots: { back: { id: 279892 } }, manual: {}, enchants: {} }; }); return WL.computeStats(build('wrack_ds'), 'orc', c).mp5; };
    T.near(mp5('forest') - mp5(''), 4, 1e-9, '… +4 MP5 there'); T.near(mp5('snowy') - mp5(''), 0, 1e-9, '… nothing elsewhere');
    T.ok(/4 mana per 5 s/.test(WL.itemFxText(fx)), 'its text: ' + WL.itemFxText(fx));
  });

  T.async('round 383: every item against its tooltip', function (done) {
    var tips = WL.ITEM_TIPS;
    if (!tips) { T.group('round 383: every item against its tooltip'); T.warn('item tooltips not loaded on this page: not checked'); done(); return; }
    fetch('../tools/tip-stats.js').then(function (r) { if (!r.ok) throw new Error('tools/tip-stats.js: ' + r.status); return r.text(); }).then(function (txt) {
      var m = { exports: {} }; new Function('module', txt)(m);
      var X = m.exports, I = WL.ITEMS, ids = Object.keys(I), off = [], none = [], sides = [], n = 0;
      T.group('round 383: every item against its tooltip');
      var A = ['Stormpike Guard', 'Silverwing Sentinels', 'The League of Arathor', 'Theramore Expeditionary Force'], H = ['Frostwolf Clan', 'Warsong Outriders', 'The Defilers', 'Darkspear Raiders'];
      ids.forEach(function (id) {
        if (!tips[id]) { none.push(id); return; }
        var d = X.tipDiff(id, I[id].stats, tips[id]); if (d.length) off.push(id + ' ' + I[id].name + ': ' + d.join(', '));
        // the side: "Requires <faction> - <standing>" lines, or the rank pair "Requires <Alliance> / <Horde> (Rank n)"
        var s = {}; X.tipLines(tips[id]).forEach(function (l) {
          var q = /Requires (?!Level )([A-Z][\w' ]*?) - (?:Neutral|Friendly|Honored|Revered|Exalted)\b/.exec(l); if (q) s[A.indexOf(q[1]) >= 0 ? 'Alliance' : H.indexOf(q[1]) >= 0 ? 'Horde' : ''] = 1;
          q = /Requires (?!Level )([A-Z][\w ]*?) \/ ([A-Z][\w ]*?) \(Rank \d+\)/.exec(l); if (q) { if (I[id].name.indexOf(q[1] + "'s ") >= 0) s.Alliance = 1; if (I[id].name.indexOf(q[2] + "'s ") >= 0) s.Horde = 1; }
        });
        var k = Object.keys(s); if (!k.length) return; n++;
        var want = k.length === 1 ? k[0] : ''; if ((I[id].side || '') !== want) sides.push(id + ' ' + I[id].name + ': ' + (I[id].side || 'both') + ', tooltip ' + (want || 'both'));
      });
      T.ok(ids.length > 2000 && !none.length, ids.length + ' items, all with a tooltip', none.join(' '));
      T.ok(!off.length, 'their stats are the tooltip\'s (a miss: tools/gen-items.js STATS_FIX)', off.join('; '));
      T.ok(n > 50 && !sides.length, n + ' items that name a faction or a rank: their side is the tooltip\'s', sides.join('; '));
      T.ok(X.tipDiff(0, { sp: 10 }, 'Equip: Increases damage and healing done by magical spells and effects by up to 12.').length === 1 &&
        X.tipDiff(0, { sta: 0 }, '-5 Stamina').length === 1 && !X.tipDiff(0, { sta: -5 }, '-5 Stamina').length, 'the comparison does see a wrong number and a missing negative one');
      done();
    }).catch(function (e) { T.group('round 383: every item against its tooltip'); T.warn('not checked', e.message); done(); });
  });

  // The three shipped files keep a SHA-256 of every engine / data file they were made from. A plain comparison, so that it also runs
  // where the tests that simulate again (rounds 76, 166, 189) cannot: without Workers.
  T.async('round 383: the shipped results belong to the current files', function (done) {
    var G = 'round 383: the shipped results belong to the current files', text = function (f) { return fetch('../' + f).then(function (r) { if (!r.ok) throw new Error(f + ': ' + r.status); return r.text(); }); };
    if (typeof crypto === 'undefined' || !crypto.subtle) { T.group(G); T.warn('no SHA-256 on this page (it needs localhost or https): not checked'); done(); return; }
    text('tools/load-wl.js').then(function (t) {
      var files = [], m, re = /'([\w\/-]+\.js)'/g, list = /SOURCE_FILES = \[([\s\S]*?)\]/.exec(t)[1]; while ((m = re.exec(list))) files.push(m[1]);
      return Promise.all(files.map(function (f) {
        return text(f).then(function (x) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(x.replace(/\r\n/g, '\n'))); }).then(function (h) {
          return Array.prototype.map.call(new Uint8Array(h), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        });
      })).then(function (hs) {
        T.group(G);
        T.ok(files.length >= 15, files.length + ' files decide the numbers (tools/load-wl.js SOURCE_FILES)');
        return Promise.all([['data/default-results.js', 'gen-default-results.js'], ['data/length-table.js', 'gen-length-table.js'], ['data/default-scaling.js', 'gen-scaling.js']].map(function (s) { return text(s[0]).then(function (x) {   // read from the file: it may not be loaded here
          var r = /"src":(\{[^}]*\})/.exec(x), src = r ? JSON.parse(r[1]) : {}, old = files.filter(function (f, i) { return src[f] !== hs[i]; });
          T.ok(!old.length && Object.keys(src).length === files.length, s[0] + ' was made from the current files (else run node tools/' + s[1] + ')', old.length ? 'changed since: ' + old.join(', ') : Object.keys(src).length + ' hashes');
        }); }));
      });
    }).then(function () { done(); }).catch(function (e) { T.group(G); T.warn('not checked', e.message); done(); });
  });

  // SEEDS.md (public) shows fight #1's length and first crit rolls.
  T.async('round 383: SEEDS.md', function (done) {
    fetch('../SEEDS.md').then(function (r) { if (!r.ok) throw new Error('SEEDS.md: ' + r.status); return r.text(); }).then(function (md) {
      T.group('round 383: SEEDS.md'); var p = WL.fightParams(WL.pageDefaultConfig(), 0), g = WL.makeRng(p.seed ^ 0x85EBCA6B), l = [];   // the crit stream, as engine/sim.js makes it
      T.ok(md.indexOf('(' + p.duration.toFixed(1) + ' s with the default settings)') >= 0, 'fight #1\'s length is the one it names (' + p.duration.toFixed(1) + ' s)');
      for (var i = 0; i < 8; i++) l.push((g() * 100).toFixed(1));
      T.ok(md.replace(/ +/g, ' ').indexOf(l.join(' ')) >= 0, 'its first eight crit rolls are the ones it lists: ' + l.join(' '));
      done();
    }).catch(function (e) { T.group('round 383: SEEDS.md'); T.warn('not checked', e.message); done(); });
  });
})();
