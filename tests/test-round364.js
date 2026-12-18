// Round 364 tests (2026-12-17, Xn: "can you also make it so in the bis list it shows how much a set bonus would be worth? so lets say i
// have 2 random pieces and a the tier pieces for those 2 slots are a 1 dps downgrade each but the set bonus would've been 5 dps
// increase, so that people can see the altenratives or whatever"). The BiS page (private/bis-page, local only):
//  * setworth.js: per build, item set and bonus step the best pieces in the list and three numbers against it in paired real fights
//    (pieces alone = the bonus off, bonus = with − alone, together = with − main), or what a bonus the list wears is worth;
//    → setworth.json / setworth-p1.json → data.js addSetWorth (`node data.js sets`) → data.json builds[].setWorth (both lists) →
//    template.html swHtml ("Set bonuses" box under the list) and swTag ("Set piece: see Set bonuses" on a ▲ / ▼ set piece).
//  * The bonus is switched off with no sim change: the piece worn as a gear-builder custom item without its set (and without its id
//    for a set in WL.SET_FX): WL.gearSets and WL.setPiecesWorn then count one piece less (checked here on the engine).
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var B = '../private/bis-page/', sw = src(B + 'setworth.js'), dt = src(B + 'data.js'), tp = src(B + 'template.html'), rd = src(B + 'README.md'), dj = src(B + 'data.json');

  T.run('Round 364: what a set bonus is worth (BiS page)', function () {
    T.group('Round 364: the engine switch (a piece that does not count)');
    var DH = [280887, 280882, 280883, 280886, 280889], SL = ['head', 'shoulder', 'chest', 'legs', 'feet'];
    if (WL.ITEMS[DH[0]] && WL.ITEM_SETS && WL.ITEM_SETS[2100]) {
      var gb = { on: true, slots: {}, enchants: {}, manual: {} }; SL.forEach(function (s, i) { gb.slots[s] = { id: DH[i] }; });
      var worn = function (g) { var x = WL.gearSets(g).filter(function (y) { return y.id === 2100; })[0]; return x ? x.worn : 0; };
      T.eq(worn(gb), 5, 'Demonheart Raiment 5 pieces worn: gearSets counts 5');
      T.eq(WL.setPiecesWorn({ gearBuilder: gb })[2100], 5, 'setPiecesWorn (the fight effects) counts 5');
      var g2 = JSON.parse(JSON.stringify(gb)), it = JSON.parse(JSON.stringify(WL.ITEMS[DH[4]])); delete it.set; g2.slots.feet = { custom: it };
      T.eq(worn(g2), 4, 'the boots as the same item without its set: gearSets counts 4');
      T.eq(WL.setPiecesWorn({ gearBuilder: g2 })[2100], 4, 'and setPiecesWorn 4 (no id: the 5-piece Life Tap is off)');
      T.eq(WL.gearTapPct({ gearBuilder: g2 }), 0, 'Life Tap +20% mana off with 4 counted pieces');
      var cfg = WL.applyPageDefaults(JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG))), a = WL.gearSheet(gb, cfg), b = WL.gearSheet(g2, cfg);
      T.ok(a.items.sp === b.items.sp && a.items.int === b.items.int, 'the piece keeps its own stats', a.items.sp + ' / ' + b.items.sp);
      var g3 = JSON.parse(JSON.stringify(g2)), it2 = JSON.parse(JSON.stringify(WL.ITEMS[DH[3]])); delete it2.set; g3.slots.legs = { custom: it2 };
      T.ok(WL.gearSheet(g3, cfg).sets.sp === a.sets.sp - 14, 'two pieces off (3 counted): the 4-piece +14 spell power is gone', WL.gearSheet(g3, cfg).sets.sp + ' vs ' + a.sets.sp);
    } else T.warn('Demonheart Raiment not in the item data here: engine checks skipped');

    T.group('Round 364: setworth.js, data.js, template.html (private/bis-page, local only)');
    if (!sw || !dt || !tp) { T.warn('private/bis-page not readable here (or setworth.js missing)'); return; }
    T.ok(/a set bonus would be worth/.test(sw) && /round 364 \(2026-12-17, Xn:/.test(sw), 'setworth.js quotes the request (dated round 364)');
    T.ok(/delete it\.set; if \(!\(WL\.SET_FX \|\| \{\}\)\[sid\]\) it\.id = id;/.test(sw) && /gb\.slots\[q\] = \{ custom: plain\(s\[q\]\) \}/.test(sw), 'setworth.js: a piece that does not count = a custom item without its set (no id for a WL.SET_FX set)');
    T.ok(/byId !== n/.test(sw), 'setworth.js: checks that gearSets and setPiecesWorn count the same');
    T.ok(/12345 \+ i \* 7919/.test(sw) && /L\.cached\(k\)/.test(sw), 'setworth.js: alts-lib\'s cached chunks on the alts.js seeds');
    T.ok(/\+\(val\('--chunks'\) \|\| \(TEST \? 2 : 20\)\)/.test(sw) && /\+\(val\('--fights'\) \|\| \(TEST \? 200 : 1000\)\)/.test(sw), 'setworth.js: 20 × 1,000 fights (the test option: 2 × 200)');
    T.ok(/alone: stat\(aloneC, mc\), bonus: stat\(withC, aloneC\), together: stat\(withC, mc\)/.test(sw), 'setworth.js: pieces alone, bonus = with − alone, together = with − main');
    T.ok(/aloneC = run\(gbAt\(pick\.s, m\), CH\)/.test(sw), 'setworth.js: "alone" counts as many pieces as the main list wears');
    T.ok(/worth: stat\(run\(gW, CH\), run\(gO, CH\)\)/.test(sw), 'setworth.js: a step in the list: counted up to it − counted up to the step below');
    T.ok(/changes nothing in the fight/.test(sw) && /same\(run\(/.test(sw), 'setworth.js: a step that changes nothing in the fight is left out');
    T.ok(/'setworth-test' : 'setworth'\) \+ \(LISTN === 'p1' \? '-p1' : ''\)/.test(sw), 'setworth.js: setworth.json / setworth-p1.json; the test option writes setworth-test*.json');
    T.ok(/os\.setPriority\(\+\(process\.env\.BIS_PRIO \|\| 19\)\)/.test(sw) && /process\.env\.WORKERS && process\.env\.WORKERS !== 'auto' \? \+process\.env\.WORKERS : /.test(sw) && /require\('\.\/bis-workers\.js'\)\.budget\(\)/.test(sw), 'setworth.js: Idle priority, WORKERS (2026-12-18: default bis-workers.js, 4 while the game runs, up to 20 when the PC is free)');
    T.ok(/function addSetWorth\(out\)/.test(dt) && /process\.argv\[2\] === 'sets'/.test(dt) && /\naddSetWorth\(out\);/.test(dt) && /addP1\(d\); addPets\(d\); addSetWorth\(d\);/.test(dt), 'data.js: addSetWorth (node data.js, node data.js p1, node data.js sets)');
    T.ok(/function swHtml\(b\)/.test(tp) && /\+ swHtml\(b\) \+ '<\/section>'/.test(tp), 'template.html: the Set bonuses box under each build\'s list (both lists)');
    T.ok(/Pieces alone <b>/.test(tp) && />Bonus <b>/.test(tp) && /Together ' \+ swNum\(s\.together\)/.test(tp) && /In the list\./.test(tp), 'template.html: pieces alone, bonus, together; "In the list" with its worth');
    T.ok(/tags\(x\.minus\) \+ swTag\(b, x\.id\)/.test(tp) && /tags\(up\.minus\) \+ swTag\(b, up\.id\)/.test(tp) && /Set piece: see Set bonuses/.test(tp), 'template.html: a ▲ / ▼ set piece points to the box');
    T.ok(/## Set bonuses \(round 364/.test(rd), 'README.md: the Set bonuses section');

    // the numbers add up (every setworth file there, test files included)
    ['setworth.json', 'setworth-p1.json', 'setworth-test.json', 'setworth-test-p1.json'].forEach(function (f) { var t = src(B + f); if (!t) return; var S = JSON.parse(t), bad = [], n = 0;
      Object.keys(S.builds).forEach(function (k) { S.builds[k].sets.forEach(function (x) { x.steps.forEach(function (s) { n++;
        if (s.inList) { if (!s.worth || !(s.n <= x.worn)) bad.push(k + ' ' + x.name + ' ' + s.n); return; }
        if (!(Math.abs(s.together.d - (s.alone.d + s.bonus.d)) <= 0.02) || s.n <= x.worn || !s.changes.length) bad.push(k + ' ' + x.name + ' ' + s.n + ': ' + s.together.d + ' vs ' + s.alone.d + ' + ' + s.bonus.d); }); }); });
      T.ok(!bad.length && n > 0, f + ': ' + n + ' steps, together = pieces alone + bonus (±0.02), in-list steps only where the list wears them', bad.join('; ')); });
    if (!dj) return;
    var D = JSON.parse(dj), has = function (l, bs) { return (bs || []).some(function (b) { return b.setWorth && b.setWorth.sets.length; }); };
    if (!D.setWorth) { T.warn('data.json has no set bonuses yet (node setworth.js --list pre / p1, then node data.js sets)'); return; }
    T.ok(!!D.setWorth.pre && has('pre', D.builds), 'data.json: the pre-raid list carries the set bonuses');
    T.ok(!!D.setWorth.p1 && has('p1', (D.p1 || {}).builds), 'data.json: the Phase 1 list carries the set bonuses');
    T.ok(!D.setWorth.pre || !D.setWorth.pre.test, 'data.json: no test numbers on the pre-raid list');
    T.ok(!D.setWorth.p1 || !D.setWorth.p1.test, 'data.json: no test numbers on the Phase 1 list');
    var bad = []; [D.builds, (D.p1 || {}).builds || []].forEach(function (bs) { bs.forEach(function (b) { ((b.setWorth || {}).sets || []).forEach(function (x) { x.steps.forEach(function (s) {
      if (!s.inList && Math.abs(s.together.d - (s.alone.d + s.bonus.d)) > 0.02) bad.push(b.key + ' ' + x.name + ' ' + s.n);
      if (!s.inList) s.changes.forEach(function (c) { if (!D.items[c[2]]) bad.push(b.key + ' item ' + c[2] + ' missing'); }); }); }); }); });
    T.ok(!bad.length, 'data.json: together = pieces alone + bonus, every piece in items', bad.join('; '));
  });
})();
