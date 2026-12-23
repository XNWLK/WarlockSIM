// Round 375 tests — a player: "Xn's sim gives stamina 0 weight on DPS. For undead due to touch of the grave this is not the case …
// when trying to compare items for their real value its missleading"; the user: "yes add the stamina weight".
//  * engine/sim.js: Stamina is a weight stat (WL.WEIGHT_STATS), always measured for a race whose fights deal damage by its maximum
//    health (WL.raceHealthDps: Undead's Touch of the Grave), else only when ticked (WL.weightKeysFor).
//  * engine/stats.js: the stat-weight test's extra Stamina; data/config.js weightDeltas.sta.
//  * app/gear-builder.js WL.gearValue counts Stamina with a weight; app.js / dock-extra.js show it; tools/gen-default-results.js.
//  * app.js: the weights are measured on the "Rank for" race when one is picked (Xn: "Follow Rank for"), else the best race.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var B = WL.BUILDS.filter(function (b) { return b.key === 'wrack_ds'; })[0];

  T.run('round 375: which races get it', function () {
    T.group('round 375: keys');
    T.ok(WL.WEIGHT_STATS.indexOf('sta') > WL.WEIGHT_STATS.indexOf('spi') && WL.WEIGHT_STATS.indexOf('sta') < WL.WEIGHT_STATS.indexOf('mp5'), 'Stamina is a weight stat (after Spirit, before MP5)');
    T.ok(WL.STAT_WEIGHT_KEYS.indexOf('sta') < 0 && WL.DEFAULT_CONFIG.options.weightStats.indexOf('sta') < 0, 'not ticked by default');
    T.ok(WL.raceHealthDps('undead'), 'Undead: Touch of the Grave hits by maximum health');
    Object.keys(WL.RACES).filter(function (k) { return k !== 'undead'; }).forEach(function (k) { T.ok(!WL.raceHealthDps(k), WL.RACES[k].name + ': no'); });
    var K = WL.STAT_WEIGHT_KEYS;
    T.eq(WL.weightKeysFor(K, 'undead').join(), K.concat(['sta']).join(), 'Undead: the ticked ones plus Stamina');
    T.eq(WL.weightKeysFor(K, 'orc').join(), K.join(), 'Orc: the ticked ones');
    T.eq(WL.weightKeysFor(K.concat(['sta']), 'undead').filter(function (k) { return k === 'sta'; }).length, 1, 'ticked and Undead: once');
    T.eq(WL.DEFAULT_CONFIG.weightDeltas.sta, 200, 'the test adds 200 Stamina');
  });

  T.run('round 375: the measure', function () {
    T.group('round 375: engine');
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); delete c.gearMode;
    var s0 = WL.computeStats(B, 'undead', c), c1 = JSON.parse(JSON.stringify(c)); c1.extra = { sta: 200 };
    var s1 = WL.computeStats(B, 'undead', c1);
    T.ok(s1.sta > s0.sta + 199 && s1.maxHealth > s0.maxHealth + 1990, 'extra Stamina reaches Stamina and maximum health', [s0.sta, s1.sta, s0.maxHealth, s1.maxHealth]);
    var u0 = WL.statWeightRun(B, 'undead', c, 400, null), u1 = WL.statWeightRun(B, 'undead', c, 400, 'sta');
    var o0 = WL.statWeightRun(B, 'orc', c, 400, null), o1 = WL.statWeightRun(B, 'orc', c, 400, 'sta');
    var wu = (u1 - u0) / 200, wo = (o1 - o0) / 200;
    T.ok(wu > 0.015 && wu < 0.08, 'Undead: about 0.03 DPS per Stamina (Touch of the Grave)', wu);
    T.eq(wo, 0, 'Orc: exactly 0 (the same fights)');
  });

  T.run('round 375: item values', function () {
    T.group('round 375: values');
    var w = { sp: 0.85, hitPct: 9, critPct: 8, hastePct: 9, int: 0.2, pierce: 0.2 };
    var v0 = WL.gearValue({ sp: 20, sta: 25 }, w, {}), v1 = WL.gearValue({ sp: 20, sta: 25 }, Object.assign({ sta: 0.034 }, w), {});
    T.ok(v0.unvalued.indexOf('sta') >= 0 && Math.abs(v0.dps - 17) < 1e-9, 'without a Stamina weight: not counted');
    T.ok(!v1.unvalued.length && Math.abs(v1.dps - (17 + 25 * 0.034)) < 1e-9, 'with one: 25 Stamina count');
  });

  T.run('round 375: the page and the tools', function () {
    T.group('round 375: sources');
    var a = src('../app/app.js'), d = src('../app/new/dock-extra.js'), g = src('../tools/gen-default-results.js'), idx = src('../index.html'), cl = src('../classic.html');
    T.ok(/var ks = WL\.weightKeysFor\(keys, x\.r\)/.test(a) && /\(reuse \? \[\] : \[null\]\)\.concat\(ks\)/.test(a), 'app.js: each build\'s weight runs add Stamina for its race');
    T.ok(/k: 'sta', label: 'per 1 Stamina'/.test(a) && /sta: 'Stamina'/.test(a) && /add\('Stamina', w\.w\.sta\)/.test(a), 'app.js: the weights card, the tick box and the Pawn scale know Stamina');
    T.ok(/\['sta', 'Stamina', '--c-int'\]/.test(d), 'the analytics\' At your gear table has a Stamina row');
    T.ok(/WL\.weightKeysFor\(WL\.STAT_WEIGHT_KEYS, best\.race\)/.test(g), 'the shipped results measure it the same way');
    T.ok(/Stamina is always measured for Undead/.test(idx) && /Stamina is always measured for Undead/.test(cl), 'the Stat weights setting says so');
    // Xn: "Follow Rank for" — the weights are measured on the "Rank for" race when one is picked (else the best race)
    T.ok(/mine = myRace \? raceRowOf\(b\.key, myRace\) : null, row = mine \|\| best/.test(a) && /r: row\.race, row: row/.test(a), 'weights on the Rank for race, else the best race');
    T.ok(/base: reuse \? x\.row\.dps : null/.test(a), 'the reused base run is that race\'s row');
    T.ok(/if \(weights\[x\.b\.key\] && weights\[x\.b\.key\]\.race !== x\.r\) delete weights\[x\.b\.key\]/.test(a), 'Sim! with the same settings measures again the weights of another race');
    T.ok(/\(the race you rank for\)' : 'the build\\'s best race'|the race you rank for\)'\) \+ ' with '/.test(a) || /w\.race === myRace \? ' \(the race you rank for\)' : ' \(its race in that run\)'/.test(a), 'the weights card says which race');
  });
})();
