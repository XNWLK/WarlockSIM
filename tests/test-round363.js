// Round 363 (2026-12-16, a public combat-log study, EV-0297; Xn: "make it so curses dont roll it") [A154]: Prism of Duality
// rolls on no curse and not on Bane of Doom (0 of 496 lone landings of those debuffs); dots that land do (Corruption, Bane of
// Agony …). data/trinkets.js: no onCurse, noRoll { baneOfDoom }; engine/sim.js trOnCast / trOnLandX skip noRoll spells.
(function () {
  var PRISM = 278304;
  function run(noRoll, seed) {
    var p = WL.TRINKET_FX[PRISM].proc, keep = { ppm: p.ppm, noRoll: p.noRoll, onCurse: p.onCurse };
    p.ppm = 1000;                                            // every roll procs (the 0.1 s cooldown aside): what rolls shows
    if (noRoll === false) { delete p.noRoll; p.onCurse = true; }
    try {
      var b = WL.BUILDS.filter(function (x) { return x.key === 'demo_pact_succ_sb'; })[0], c0 = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
      c0.gearMode = 'p1Bis';
      var c = WL.cfgFor(b, c0); c.gearBuilder.slots.trinket1 = { id: PRISM };
      return WL.simulateOnce(b, 'orc', c, { seed: seed, duration: 300, log: true });
    } finally { p.ppm = keep.ppm; if (keep.noRoll) p.noRoll = keep.noRoll; else delete p.noRoll; if (keep.onCurse) p.onCurse = true; else delete p.onCurse; }
  }
  // a Prism hit logged right after the landing (before the next cast) = a roll on that landing
  function after(r, type, spell) {
    var L = r.log, n = 0, of = 0;
    L.forEach(function (e, i) {
      if (e.type !== type || e.spell !== spell) return; of++;
      for (var j = i + 1; j < L.length && L[j].type !== 'cast' && L[j].t <= e.t + 1e-6; j++) if (L[j].type === 'hit' && L[j].spell === 'trinket:' + PRISM) { n++; break; }
    });
    return [n, of];
  }
  T.run('round 363: Prism of Duality rolls on no curse and not on Bane of Doom [A154]', function () {
    T.group('round 363: Prism of Duality and curses');
    var p = WL.TRINKET_FX[PRISM].proc;
    T.ok(p && !p.onCurse && p.noRoll && p.noRoll.baneOfDoom === 1 && p.ppm === 2, 'data: no onCurse, noRoll Bane of Doom, the rate stays 2 a minute (Xn, 2026-12-13)');
    var now = { doom: [0, 0], coe: [0, 0], corr: [0, 0] }, old = { doom: [0, 0], coe: [0, 0] };
    for (var s = 1; s <= 4; s++) {
      var a = run(true, s), b = run(false, s);
      [['doom', 'apply', 'baneOfDoom'], ['coe', 'debuff', 'curseOfElements'], ['corr', 'apply', 'corruption']].forEach(function (k) { var x = after(a, k[1], k[2]); now[k[0]][0] += x[0]; now[k[0]][1] += x[1]; });
      [['doom', 'apply', 'baneOfDoom'], ['coe', 'debuff', 'curseOfElements']].forEach(function (k) { var x = after(b, k[1], k[2]); old[k[0]][0] += x[0]; old[k[0]][1] += x[1]; });
    }
    T.ok(now.doom[1] > 0 && now.doom[0] === 0, 'Bane of Doom: ' + now.doom[1] + ' landings, no roll (with every roll a proc)');
    T.ok(now.coe[1] > 0 && now.coe[0] === 0, 'Curse of the Elements: ' + now.coe[1] + ' landings, no roll');
    T.ok(now.corr[1] > 0 && now.corr[0] >= 0.9 * now.corr[1], 'Corruption still rolls (some within its 0.1 s cooldown): ' + now.corr[0] + ' of ' + now.corr[1] + ' landings');
    T.ok(old.doom[0] > 0 && old.coe[0] > 0, 'rounds 333–362 (onCurse, no noRoll): ' + old.doom[0] + ' Bane of Doom and ' + old.coe[0] + ' Curse of the Elements rolls in the same fights');
  });
})();
