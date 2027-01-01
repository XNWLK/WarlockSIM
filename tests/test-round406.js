// Round 406 tests (2027-01-01, public combat-log studies; Xn: "yes do all of them and remeasure the bis lists"):
//  1. A demon picks its next spell only every 0.81 s: a Firebolt goes out every 2.43 s (1.62 s once its cast fits two steps), Lash of Pain every 12.15 s [A26]
//  2. Life Tap: Improved Life Tap × Demonheart Raiment (5) = 1.44 (was 1.40); the demon gets its share of the whole tap [A150]
//  3. Bane of Havoc's copy × 0.916 on a level-63 enemy [A61]
//  4. Resistance left resists along a line, 0.75 × R / (5 × level); the Spell Pierce bonus keeps its curve [A115]
//  5. Rates: Left Tusk 2.15, Prism of Duality 2.65, Spire of Hakkar 2 (never on a curse), Farraki Kris 1.8
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.gear.hitPct = 0; c.gear.pierce = 0; c.gear.hastePct = 0;
    c.fight.durationVarPct = c.fight.durationVarSec = 0; c.fight.healAmount = 0;
    c.combat.levelResist.on = false; c.options.activesPolicy = 'pull'; c.options.useCurseOfElements = false;
    ['buffs', 'debuffs', 'consumables'].forEach(function (g) { Object.keys(c[g]).forEach(function (k) { c[g][k].on = false; }); });
    c.pets.imp.mana = 1e7; c.pets.succubus.mana = 1e7;
    if (f) f(c);
    return c;
  }
  function tb(pet, talents, rot) { return { key: 't406', short: 't', name: 't', notes: '', talents: talents || {}, pet: pet || null, sacrifice: null, oil: 'none', rotation: rot || ['shadowBolt'] }; }
  function fight(b, c, race, dur) { return WL.simulateOnce(b, race || 'human', c, { seed: 5, duration: dur || 60, log: true }); }
  function gaps(r, k) { var t = r.log.filter(function (e) { return e.spell === k && (e.type === 'pet' || e.type === 'miss'); }).map(function (e) { return e.t; }); return t.slice(1).map(function (x, i) { return x - t[i]; }); }
  function every(a, v) { return a.length > 3 && a.every(function (x) { return Math.abs(x - v) < 1e-3; }); }
  function haste(p) { return det(function (c) { c.gear.hastePct = p; }); }

  T.run('Round 406: the demon\'s 0.81 s steps', function () {
    T.group('Round 406: a demon picks its next spell every 0.81 s');
    T.eq(WL.PET_STEP_S, 0.81, 'the step');
    T.ok(every(gaps(fight(tb('imp'), haste(0)), 'pet:firebolt'), 2.43), 'Firebolt 2.0 s: every 2.43 s');
    T.ok(every(gaps(fight(tb('imp'), haste(20)), 'pet:firebolt'), 2.43), '20% haste (1.67 s): still every 2.43 s');
    T.ok(every(gaps(fight(tb('imp'), haste(25)), 'pet:firebolt'), 1.62), '25% haste (1.60 s): every 1.62 s');
    T.ok(every(gaps(fight(tb('succubus'), haste(0), 'human', 120), 'pet:lashOfPain'), 12.15), 'Lash of Pain (12 s cooldown): every 12.15 s');
    var was = WL.PET_STEP_S; WL.PET_STEP_S = 0;
    try { T.ok(every(gaps(fight(tb('imp'), haste(0)), 'pet:firebolt'), 2), 'step 0 = off: right after each other, as before'); } finally { WL.PET_STEP_S = was; }
    var n = WL.explainSpell(tb('imp'), 'human', haste(0), 'pet:firebolt').notes.join(' ');
    T.ok(/every 0\.81 s/.test(n) && /every 2\.43 s/.test(n), 'the hover text says so');
  });

  T.run('Round 406: Life Tap', function () {
    T.group('Round 406: the two Life Tap bonuses multiply; the demon gets its share of the whole tap');
    var b = tb('imp', { improvedLifeTap: 2, demonicEnergies: 2 }), g = WL.gearTapPct;
    try {
      WL.gearTapPct = function () { return 20; };
      T.near(WL.tapMult(det(), b), 1.44, 1e-9, '20% and 20% = × 1.44');
      T.near(WL.tapMult(det(), tb('imp')), 1.2, 1e-9, 'the set alone × 1.2');
      var s = WL.explainSpell(b, 'human', det(), 'lifeTap'), st = WL.computeStats(b, 'human', det());
      T.near(s.values.mana, (WL.SPELLS.lifeTap.manaBase + st.spi) * 1.44, 1e-6, 'the calculation shown');
    } finally { WL.gearTapPct = g; }
    T.near(WL.tapMult(det(), b), 1.2, 1e-9, 'the talent alone × 1.2');
  });

  T.run('Round 406: Bane of Havoc', function () {
    T.group('Round 406: a copy loses the health the enemy\'s level adds');
    function ratio(diff) {
      var c = det(function (x) { x.fight.targets = 2; x.combat.levelResist.levelDiff = diff; }), r = fight(tb(null, { baneOfHavoc: 1 }), c), src = 0, up = false;
      r.log.forEach(function (e) { if (e.type === 'cast' && e.spell === 'baneOfHavoc') up = true; else if (up && e.type === 'hit' && e.spell === 'shadowBolt') src += e.dmg; });
      return r.bySpell.baneOfHavoc.dmg / src;
    }
    var p = WL.SPELLS.baneOfHavoc.havocPct / 100;
    T.near(ratio(3), p * 0.916, 1e-3, 'level 63: 15% × 0.916');
    T.near(ratio(2), p * 0.943, 1e-3, 'level 62: × 0.943');
    T.near(ratio(0), p, 1e-3, 'level 60: the full 15%');
  });

  T.run('Round 406: resistance', function () {
    T.group('Round 406: resistance left resists along a line');
    T.near(WL.fittedShare(75, 60), 0.1875, 1e-12, '75 at level 60: 18.75%');
    T.near(WL.fittedShare(150, 60), 0.375, 1e-12, '150: 37.5%');
    T.near(WL.fittedShare(-15, 60), -15 / 514, 1e-12, '15 Spell Pierce past it: the curve as before');
    var c = det(function (x) { x.combat.targetResist.shadow = 75; }), p = WL.spellResist(c, 0, 'shadow', false, 0, 'shadowBolt', false);
    T.near(p.mean, -0.1875, 1e-9, 'a Shadow Bolt loses 18.75% on average');
    T.near(p.dist.reduce(function (a, d) { return a + d.p; }, 0), 1, 1e-9, 'the steps add up to 1');
    T.near(WL.spellResist(c, 0, 'shadow', false, 0, 'corruption', true).mean, -0.01875, 1e-9, 'a tick: a tenth of it');
    T.ok(WL.pierceBonusOn(c, -5) === false && WL.pierceBonusOn(c, -6) === true, 'Spell Pierce\'s 1% cut as before');
  });

  T.run('Round 406: proc rates', function () {
    T.group('Round 406: measured rates');
    T.eq(WL.TRINKET_FX[278990].proc.ppm, 2.15, 'Left Tusk of Umbrinoth 2.15');
    T.eq(WL.TRINKET_FX[278304].proc.ppm, 2.65, 'Prism of Duality 2.65');
    T.eq(WL.ITEM_FX[10844].proc.procsPerMin, 2, 'Spire of Hakkar 2');
    T.eq(WL.ITEM_FX[274647].proc.procsPerMin, 1.8, 'Farraki Kris 1.8');
    var P = WL.ITEM_FX[10844].proc, was = P.procsPerMin; P.procsPerMin = 1e6;
    try {
      var run = function (rot, id) { return WL.simulateOnce(tb(null, {}, rot), 'human', det(function (c) { c.options.useCurseOfElements = true; c.gearBuilder = { on: true, slots: { mainHand: { id: id } } }; }), { seed: 5, duration: 20, log: true }); };
      var r = run(['curseOfElements', 'shadowBolt'], 10844), t0 = r.log.filter(function (e) { return e.type === 'cast' && e.spell === 'curseOfElements'; }), pr = r.log.filter(function (e) { return e.spell === 'trinket:10844'; });
      T.ok(t0.length > 0 && pr.length > 0 && pr.every(function (e) { return !t0.some(function (x) { return Math.abs(x.t - e.t) < 1e-6; }); }), 'always proccing, the Spire still does nothing on a curse (' + pr.length + ' procs)');
    } finally { P.procsPerMin = was; }
  });
})();
