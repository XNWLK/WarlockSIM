// Round 401 tests (2026-12-26, a public combat-log study; Xn: "yes, add the demon haste and remeasure the bis lists") [A152]: your
// haste reaches your demon. The Imp's Firebolt takes all of it (items, enchants, flask, Spellstone), a demon's swing the part that
// is attack speed too (not the Spellstone's 2% spell haste). Times Berserking and the world buff, as before.
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.gear.hitPct = 0; c.gear.pierce = 0; c.gear.hastePct = 0;
    c.fight.durationVarPct = c.fight.durationVarSec = 0; c.fight.healAmount = 0;
    c.combat.levelResist.on = false; c.options.activesPolicy = 'pull'; c.options.useCurseOfElements = false;
    ['buffs', 'debuffs', 'consumables'].forEach(function (g) { Object.keys(c[g]).forEach(function (k) { c[g][k].on = false; }); });
    c.pets.imp.mana = 1e7;
    if (f) f(c);
    return c;
  }
  function haste(p, f) { return det(function (c) { c.gear.hastePct = p; if (f) f(c); }); }
  function on(k) { return function (c) { c.consumables[k].on = true; }; }
  function tb(pet) { return { key: 't401', short: 't', name: 't', notes: '', talents: {}, pet: pet || null, sacrifice: null, oil: 'none', rotation: ['shadowBolt'] }; }
  function fight(pet, c, race) { return WL.simulateOnce(tb(pet), race || 'human', c, { seed: 5, duration: 60, log: true }); }
  function fb(r) { var t = r.log.filter(function (e) { return e.spell === 'pet:firebolt' && (e.type === 'pet' || e.type === 'miss'); }).map(function (e) { return e.t; }); return t.slice(1).map(function (x, i) { return x - t[i]; }); }
  function every(a, v) { return a.length > 5 && a.every(function (x) { return Math.abs(x - v) < 1e-3; }); }
  function swings(r) { return (r.bySpell['pet:melee'] || {}).casts || 0; }
  function count(iv) { var n = 0; for (var t = 0; t < 60 - 1e-6; t += iv) n++; return n; }

  T.run('Round 401: what counts as attack speed', function () {
    T.group('Round 401: your haste, and the part of it a demon\'s swing takes');
    function st(c) { return WL.computeStats(tb('succubus'), 'human', c); }
    var a = st(haste(3)), s = st(haste(3, on('majorSpellstone'))), f = st(haste(3, on('flaskNaturalSwiftness')));
    T.ok(a.hastePct === 3 && a.attackHastePct === 3, 'items and enchants: both');
    T.ok(s.hastePct === 5 && s.attackHastePct === 3, 'Spellstone: spell haste only');
    T.ok(f.hastePct === 5 && f.attackHastePct === 5, 'Flask of Natural Swiftness: both');
  });

  T.run('Round 401: the Imp', function () {
    var stepWas = WL.PET_STEP_S; WL.PET_STEP_S = 0; try {   // round 406: a demon acts on 0.81 s steps (tests/test-round406.js); off here, this is about the cast itself
    T.group('Round 401: Firebolt ÷ your haste');
    T.ok(every(fb(fight('imp', haste(0))), 2), 'no haste: 2.0 s');
    T.ok(every(fb(fight('imp', haste(2))), 2 / 1.02), '2%: ' + (2 / 1.02).toFixed(3) + ' s (the logs: 1.964 s)');
    T.ok(every(fb(fight('imp', haste(0, on('majorSpellstone')))), 2 / 1.02), 'the Spellstone\'s 2%: the same');
    T.ok(every(fb(fight('imp', haste(10, on('worldBuff')))), 2 / 1.1 / 1.15), '10% and the world buff: 2 / (1.10 × 1.15)');
    var t = fb(fight('imp', haste(5), 'troll'));
    T.ok(t.every(function (x) { return Math.abs(x - 2 / 1.05 / 1.1) < 1e-3 || Math.abs(x - 2 / 1.05) < 1e-3; }) && t.some(function (x) { return Math.abs(x - 2 / 1.05 / 1.1) < 1e-3; }), 'Troll with 5%: 2 / (1.05 × 1.10) under Berserking, 2 / 1.05 after');
    } finally { WL.PET_STEP_S = stepWas; }
  });

  T.run('Round 401: swings', function () {
    T.group('Round 401: a demon\'s swings ÷ your attack haste');
    ['succubus', 'felhunter'].forEach(function (p) {
      T.eq(swings(fight(p, haste(20))), count(2 / 1.2), p + ', 20%: a swing every 1.667 s');
      T.eq(swings(fight(p, haste(0, on('majorSpellstone')))), count(2), p + ', the Spellstone alone: every 2.0 s');
      T.eq(swings(fight(p, haste(20, on('worldBuff')))), count(2 / 1.2 / 1.15), p + ', 20% and the world buff');
    });
    if (WL.explainSpell) {
      var e = WL.explainSpell(tb('succubus'), 'human', haste(2, on('majorSpellstone')), 'pet:melee'), i = WL.explainSpell(tb('imp'), 'human', haste(2, on('majorSpellstone')), 'pet:firebolt');
      T.ok(e && e.notes.some(function (n) { return /÷ 1\.02 your haste = 1\.96 s/.test(n); }), 'Show the maths, swing: ÷ 1.02', e && e.notes.join(' | '));
      T.ok(i && i.notes.some(function (n) { return /÷ 1\.04 your haste = 1\.92 s/.test(n); }), 'Show the maths, Firebolt: ÷ 1.04', i && i.notes.join(' | '));
    }
  });

  T.run('Round 401: the default builds', function () {
    T.group('Round 401: builds without a demon out don\'t change with it');
    var c = WL.pageDefaultConfig();
    WL.BUILDS.filter(function (b) { return !b.custom; }).forEach(function (b) {
      var s = WL.computeStats(b, 'orc', c);
      T.ok(s.attackHastePct <= s.hastePct + 1e-9 && s.attackHastePct >= 0, b.short + ': attack haste ' + s.attackHastePct + '% of ' + s.hastePct + '%');
    });
  });
})();
