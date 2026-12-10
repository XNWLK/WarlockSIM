// Round 307 tests — the user: "go back to 35/11/0 for wrack" (46 points: the talents of before round 302 are meant, 35/11/5).
//  * Wrack DS: Improved Corruption 5/5 again, no Cataclysm (round 302's point undone); its rotation, own lines and numbers
//    (round 301), gear and everything else stay.
//  * The page's shipped results, scaling chart and fight-length table were made with these talents.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  function bk(k) { return WL.BUILDS.filter(function (b) { return b.key === k; })[0]; }
  function points(b) { var s = { affliction: 0, demonology: 0, destruction: 0 }; Object.keys(b.talents).forEach(function (t) { s[WL.TALENT_BY_KEY[t].tree] += b.talents[t]; }); return s.affliction + '/' + s.demonology + '/' + s.destruction; }

  T.run('round 307: Wrack DS talents', function () {
    T.group('round 307: Wrack DS 35/11/5');
    var b = bk('wrack_ds'), FREE = [{ t: 'fsr', op: '<', v: 1.9 }, { t: 'fsr', op: '>=', v: 5.5 }];
    T.eq(points(b), '35/11/5', 'points per tree 35/11/5 (round 302: 34/11/6)');
    T.ok(b.talents.improvedCorruption === 5 && !('cataclysm' in b.talents), 'Improved Corruption 5/5, no Cataclysm');
    T.eq(Object.keys(b.talents).reduce(function (a, t) { return a + b.talents[t]; }, 0), 51, 'all 51 points');
    T.ok(/^35\/11\/5\. /.test(b.notes) && !/Cataclysm/.test(b.notes) && /Improved Shadow Bolt for the Shadow Trance bolts\.$/.test(b.notes), 'its notes say so');
    T.eq(WL.validateBuild(b).join(' | '), '', 'a legal build');
    var d = WL.decodeBuild(WL.encodeBuild(b)).talents;
    T.ok(d.improvedCorruption === 5 && !d.cataclysm, 'survives a build code round trip');
    var c = WL.cfgFor(b, WL.pageDefaultConfig()), st = WL.computeStats(b, 'orc', c), t = WL.buildSpellTable(b, st, c);
    T.near(t.corruption.cast, 0, 1e-9, 'Corruption is instant again');
    T.near(t.shadowBolt.cost, WL.SPELLS.shadowBolt.cost, 0.01, 'Shadow Bolt at its full cost');

    T.group('round 307: what stays');
    T.eq(b.rotation.join(), 'curseOfElements,deathCoilFinisher,corruption,rule:0,baneOfAgony,shadowTrance,rule:1,siphonLife,lifeTapNeed,activateTrinket,wrack', 'round 301\'s priority');   // round 316: Curse of the Elements first
    T.eq(JSON.stringify(b.rules), JSON.stringify([['baneOfAgony', 1], ['siphonLife', 2]].map(function (x) {
      return { spell: x[0], when: { t: 'all', c: [{ t: 'dot', spell: x[0], op: '<=', v: x[1] }, { t: 'any', c: FREE }, { t: 'paysOff', spell: x[0] }] } };
    })), 'its own lines');
    T.eq(JSON.stringify(b.actWhen), JSON.stringify({ lifeTapNeed: { t: 'fsr', op: '>=', v: 6 }, shadowTrance: { t: 'any', c: [{ t: 'aura', aura: 'shadowTrance', op: '<=', v: 6 }].concat(FREE) } }), 'its conditions');
    T.eq(JSON.stringify(b.params), '{"lifeTapNeed":{"pct":40,"sec":25}}', 'Life Tap\'s numbers');
    T.ok(b.pet === null && b.sacrifice === 'imp' && b.oil === 'spellstone', 'Imp sacrificed, Spellstone');
    T.eq(WL.PRE_RAID_BIS.wrack_ds.mainHand, 22383, 'Sageblade (2026-12-10, user: "Best 1H setup"; Headmaster\'s Charge in round 307)');

    T.group('round 307: the files made from it');
    var md = src('../MECHANICS.md');
    if (md) T.ok(/### Wrack DS \(35\/11\/5\)/.test(md) && !/34\/11\/6/.test(md), 'MECHANICS.md says 35/11/5');
    if (WL.DEFAULT_RESULTS) T.ok(JSON.stringify(WL.DEFAULT_RESULTS).indexOf('34/11/6') < 0, 'the shipped results hold no 34/11/6 build');
    if (WL.DEFAULT_SCALING) T.ok(JSON.stringify(WL.DEFAULT_SCALING).indexOf('34/11/6') < 0, 'nor does the shipped scaling chart');
  });

  T.run('round 307: what the point costs', function () {
    T.group('round 307: what the point costs');
    var b = bk('wrack_ds'), o = JSON.parse(JSON.stringify(b)), N = 1500; o.talents.improvedCorruption = 4; o.talents.cataclysm = 1;
    function run(x) {
      var c = WL.cfgFor(x, WL.pageDefaultConfig()), s = WL.computeStats(x, 'orc', c), t = WL.buildSpellTable(x, s, c), sum = 0;
      for (var i = 0; i < N; i++) { var fp = WL.fightParams(c, i); sum += WL.simulateOnce(x, 'orc', c, { stats: s, table: t, seed: fp.seed, duration: fp.duration, log: false }).dps; }
      return sum / N;
    }
    var diff = run(b) - run(o);
    T.ok(diff < -1.5 && diff > -6, 'Orc, page defaults, ' + N + ' paired fights: ' + diff.toFixed(2) + ' DPS against 34/11/6 (20,000 fights: −3.66 ± 0.12; the user\'s call)');
  });
})();
