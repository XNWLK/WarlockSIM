// Round 312 tests — the user, 2026-12-01: "for the builds where band of wizardry is bis, use it as bis instead of an upgrade. it
// being hard to get isn't an excuse anymore and leggings of torment are equipped as well despite being the same boss".
//  * Realistic Pre-BiS (data/pre-raid-bis.js WL.PRE_RAID_BIS): Rune Band of Wizardry (22339) in the top ring slot of Shadow Demo,
//    Fire Demo, Incinerate Pandemic and Incinerate DS, Channeler's Ring (272406) below it as before. Against the pair before
//    (Don Mauricio's / Maiden's Circle / Maiden's Circle / Songstone + Channeler's): +3.2 ± 0.4, +4.2, +3.5, +4.2 DPS.
//    Wrack DS keeps Channeler's Ring + Don Mauricio's; Max Pre-BiS is untouched.
//  * data/pre-bis-gear.js follows (the four lists and _common). The page's shipped results were made with it.
//  * The BiS page (private/bis-page/notes.js, local only): the ring's note shows next to the main item (MAIN_NOTE).
(function () {
  function bk(k) { return WL.BUILDS.filter(function (b) { return b.key === k; })[0]; }
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var RUNE = 22339, CHAN = 272406, DON = 22433, MAIDEN = 13001, SONG = 12543, WRACK = 'wrack_ds';
  var OLD = { demo_pact_succ_sb: DON, demo_pact_fire: MAIDEN, destro_incin_succ: MAIDEN, destro_incin_ds: SONG }, FOUR = Object.keys(OLD);

  T.run('round 312: the Realistic lists', function () {
    var P = WL.PRE_RAID_BIS, G = WL.PRE_BIS_GEAR, r = WL.ITEMS[RUNE];
    T.group('round 312: the ring');
    T.ok(r && r.name === 'Rune Band of Wizardry' && r.slot === 'finger' && r.quality === 'rare' && r.from === WL.ITEMS[22342].from && !r.raid && (r.phase || 1) === 1, 'Rune Band of Wizardry: a blue ring, Phase 1, the same drop as Leggings of Torment (' + (r && r.from) + ')');
    T.group('round 312: the lists');
    T.eq(Object.keys(P).sort().join(), FOUR.concat(WRACK).sort().join(), 'the five builds');
    FOUR.forEach(function (k) { T.ok(P[k].finger1 === RUNE && P[k].finger2 === CHAN, k + ': Rune Band of Wizardry + Channeler\'s Ring'); });
    T.ok(P[WRACK].finger1 === CHAN && P[WRACK].finger2 === DON, 'Wrack DS keeps Channeler\'s Ring + Don Mauricio\'s Band of Domination');
    T.ok(Object.keys(P).every(function (k) { var L = P[k], en = WL.preRaidBisEnchants(k), g = { slots: {} }; Object.keys(L).forEach(function (s) { g.slots[s] = { id: L[s] }; }); return L.finger1 !== L.finger2 && !en.finger1 && !en.finger2 && !WL.gearUniqueOver(g).length; }), 'two different rings, no ring enchants, no unique-equipped rule broken');
    T.group('round 312: the generated gear');
    FOUR.forEach(function (k) {
      var g = G[k], a = r.stats, o = WL.ITEMS[OLD[k]].stats, items = {};
      T.ok(g.slots.finger1 === RUNE && g.slots.finger2 === CHAN && !g.enchants.finger1 && !g.enchants.finger2, k + ': the rings');
      Object.keys(g.slots).forEach(function (s) { var st = WL.ITEMS[g.slots[s]].stats || {}; Object.keys(st).forEach(function (x) { items[x] = (items[x] || 0) + st[x]; }); });
      T.ok((items.hitPct || 0) >= (a.hitPct || 0) && Math.abs(g.sums.hitPct - items.hitPct) < 0.011 && !g.sums.pierce, k + ': its hit is its items\' (' + g.sums.hitPct + '%, +' + ((a.hitPct || 0) - (o.hitPct || 0)) + ' over the ring before), no Spell Pierce');
    });
    T.ok(G[WRACK].slots.finger1 === CHAN && G[WRACK].slots.finger2 === DON, 'Wrack DS: as before');
    T.ok([G._common.slots.finger1, G._common.slots.finger2].sort().join() === [CHAN, RUNE].sort().join(), '_common (your own builds): the two rings most builds wear');
    T.group('round 312: Max Pre-BiS');
    T.ok(FOUR.every(function (k) { return WL.MAX_PRE_RAID_BIS[k].finger1 === RUNE && WL.MAX_BIS_GEAR[k].slots.finger1 === RUNE; }) && WL.MAX_PRE_RAID_BIS[WRACK].finger1 === CHAN && WL.MAX_PRE_RAID_BIS[WRACK].finger2 === DON, 'the rings there as before (Rune Band of Wizardry in the same four builds)');
  });

  T.run('round 312: the gain', function () {
    T.group('round 312: the gain');
    var N = 600, sum = 0;
    FOUR.forEach(function (k) {
      var b = bk(k), race = (WL.DEFAULT_RESULTS && WL.DEFAULT_RESULTS.weights && WL.DEFAULT_RESULTS.weights[k] || {}).race || 'orc';
      var run = function (id) {
        var keep = WL.PRE_BIS_GEAR[k], c, x = JSON.parse(JSON.stringify(keep)), from = WL.ITEMS[RUNE].stats, to = WL.ITEMS[id].stats, n = 0;
        x.slots.finger1 = id;                              // the list with the other ring, its sums moved by the two rings' own stats
        Object.keys(from).concat(Object.keys(to)).filter(function (s, i, a) { return a.indexOf(s) === i; }).forEach(function (s) { x.sums[s] = (x.sums[s] || 0) - (from[s] || 0) + (to[s] || 0); });
        WL.PRE_BIS_GEAR[k] = x;
        try { var pc = WL.pageDefaultConfig(); pc.gearMode = 'preBis'; c = WL.cfgFor(b, pc); } finally { WL.PRE_BIS_GEAR[k] = keep; }   // round 334: the Realistic list (the page starts on Phase 1 BiS)
        var s = WL.computeStats(b, race, c), t = WL.buildSpellTable(b, s, c);
        for (var i = 0; i < N; i++) { var fp = WL.fightParams(c, i); n += WL.simulateOnce(b, race, c, { stats: s, table: t, seed: fp.seed, duration: fp.duration, log: false }).dps; }
        return n / N;
      };
      var gain = run(RUNE) - run(OLD[k]); sum += gain;
      T.ok(gain > -1 && gain < 10, k + ' (' + race + '), ' + N + ' paired fights: ' + gain.toFixed(2) + ' DPS over ' + WL.ITEMS[OLD[k]].name);
    });
    T.ok(sum / 4 > 1.5 && sum / 4 < 7, 'the four together: +' + (sum / 4).toFixed(2) + ' DPS on average (more fights: +3.2 ± 0.4, +4.2, +3.5, +4.2)');
  });

  T.run('round 312: the BiS page (private/bis-page, local only)', function () {
    T.group('round 312: notes.js');
    var nt = src('../private/bis-page/notes.js');
    if (!nt) { T.warn('private/bis-page not readable here (not in the repository, or file://)'); return; }
    var mod = { exports: {} }; new Function('module', nt)(mod);
    var N = mod.exports;
    T.eq(Object.keys(N.MAIN_NOTE).sort().join(), '22339,22342', 'MAIN_NOTE: Rune Band of Wizardry and Leggings of Torment show their note next to the main item');
    T.eq(JSON.stringify(N.NOTE[RUNE]), JSON.stringify(N.NOTE[22342]), 'the same note for both (' + (N.NOTE[RUNE] || []).join(', ') + ')');
    T.ok(N.UP_ONLY[RUNE] && Object.keys(N.UP_ONLY).length === 1, 'UP_ONLY stays (Wrack DS\'s ▼)');
  });
})();
