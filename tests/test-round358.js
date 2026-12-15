// Round 358 (2026-12-15, a public combat-log study, EV-0301; Xn: "yes") [A151]: Spell Pierce beyond the target's resistance
// also lowers the miss chance of BINARY spells (WL.RESIST_RULES binary: Immolate, Incinerate, Shadowburn, Death Coil, Bane
// of Agony, Drain Soul): +1/6% hit a point of −R (R = WL.effectiveResist: Spell Penetration only down to 0, Curse of the
// Elements / level resistance off leave all of the Pierce), the Pierce under the 1% cut included, no cap; the hit still
// stops at combat.maxHitPct. Spells that are not binary, item procs and demons: unchanged.
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.maxHitPct = 100; c.gear.hitPct = 0; c.gear.pierce = 0; c.gear.spellPen = 0;
    c.fight.durationVarPct = c.fight.durationVarSec = 0; c.fight.healAmount = 0; c.options.includePetDamage = false;
    c.combat.levelResist.on = false; c.options.activesPolicy = 'pull'; c.options.useCurseOfElements = false;
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = false; });
    Object.keys(c.debuffs).forEach(function (k) { c.debuffs[k].on = false; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = false; });
    if (f) f(c);
    return c;
  }
  function tb(rot, t, pet) { return { key: 't358', short: 't', name: 't', notes: '', talents: t || {}, pet: pet || null, sacrifice: null, oil: 'none', rotation: rot }; }
  var INC = tb(['incinerate'], { incinerate: 1 }), SP = tb(['searingPain'], {});
  // Miss % of spell `k` over `n` fights of 120 s (misses = miss rolls; a binary resist would add to r.misses, so count it apart).
  function missPct(b, c, k, n) {
    var casts = 0, miss = 0;
    for (var s = 1; s <= n; s++) {
      var r = WL.simulateOnce(b, 'human', c, { seed: s, duration: 120 }), row = r.bySpell[k];
      if (!row) continue;
      casts += row.casts; miss += row.misses - (row.resisted || 0);
    }
    return { pct: casts ? miss / casts * 100 : NaN, casts: casts, miss: miss };
  }
  function noise(p, n) { return 4 * Math.sqrt(Math.max(p, 0.5) / 100 * (1 - p / 100) / n) * 100 + 0.05; }   // 4 standard deviations

  T.run('round 358: the rule', function () {
    T.group('round 358: binary spells gain 1/6% hit a point of Spell Pierce beyond the resistance [A151]');
    T.ok(Math.abs(WL.PIERCE_HIT_PER_POINT - 1 / 6) < 1e-12, 'WL.PIERCE_HIT_PER_POINT = 1/6 (% hit a point)');
    T.ok(WL.binaryPierceHit(0) === 0 && WL.binaryPierceHit(24) === 0 && Math.abs(WL.binaryPierceHit(-12) - 2) < 1e-12 && Math.abs(WL.binaryPierceHit(-5) - 5 / 6) < 1e-12,
      'binaryPierceHit(R): 0 at R ≥ 0, −R / 6 below (12 → 2%, 5 under the 1% cut → 0.83%)');
    var lr = det(function (c) { c.combat.levelResist.on = true; });
    T.ok(WL.effectiveResist(lr, 30, 'fire', false, 0) === -6 && Math.abs(WL.binaryPierceHit(WL.effectiveResist(lr, 30, 'fire', false, 0)) - 1) < 1e-12,
      'level resistance 24, no curse, 30 Pierce: 6 beyond → +1%');
    T.ok(Math.abs(WL.binaryPierceHit(WL.effectiveResist(lr, 30, 'fire', true, 0)) - 5) < 1e-12, 'with the curse (resistance 0): all 30 count → +5%');
    T.ok(Math.abs(WL.binaryPierceHit(WL.effectiveResist(lr, 20, 'fire', false, 10)) - 1) < 1e-12, 'Spell Penetration 10 clears 10 of the 24, 20 Pierce: R = 14 − 20 = −6 → +1%');
    T.ok(WL.binaryPierceHit(WL.effectiveResist(lr, 0, 'fire', false, 40)) === 0, 'Spell Penetration alone stops at 0: no extra hit');
  });

  T.run('round 358: binary miss in the fight', function () {
    T.group('round 358: Incinerate misses 17% − Pierce / 6; Searing Pain does not change');
    [0, 5, 10, 20].forEach(function (p) {
      var m = missPct(INC, det(function (c) { c.gear.pierce = p; }), 'incinerate', 300), want = 17 - p / 6;
      T.ok(Math.abs(m.pct - want) < noise(want, m.casts), 'Incinerate, ' + p + ' Spell Pierce: misses ' + m.pct.toFixed(2) + '% of ' + m.casts + ' (rule ' + want.toFixed(2) + '%)', m.pct.toFixed(3));
    });
    var a = missPct(SP, det(), 'searingPain', 150), b = missPct(SP, det(function (c) { c.gear.pierce = 20; }), 'searingPain', 150);
    T.ok(a.miss === b.miss && a.casts === b.casts && Math.abs(a.pct - 17) < noise(17, a.casts), 'Searing Pain (not binary): the same misses at 0 and 20 Spell Pierce (' + a.pct.toFixed(2) + '% / ' + b.pct.toFixed(2) + '%)');
    var lr = missPct(INC, det(function (c) { c.combat.levelResist.on = true; c.gear.pierce = 30; }), 'incinerate', 300);
    T.ok(Math.abs(lr.pct - 16) < noise(16, lr.casts), 'level resistance 24 without the curse, 30 Pierce: 6 beyond → 16% miss (' + lr.pct.toFixed(2) + '%)');
  });

  T.run('round 358: the hit cap', function () {
    T.group('round 358: the hit still stops at combat.maxHitPct');
    var a = missPct(INC, det(function (c) { c.gear.hitPct = 16; c.gear.pierce = 12; }), 'incinerate', 60);
    T.ok(a.casts > 1000 && a.miss === 0, '16% hit + 12 Pierce (2%): no miss at all (' + a.miss + ' of ' + a.casts + ')');
    var b = missPct(INC, det(function (c) { c.gear.pierce = 120; }), 'incinerate', 60);
    T.ok(b.casts > 1000 && b.miss === 0, '120 Pierce (20% > 17%): no miss, nothing below 0 (' + b.miss + ' of ' + b.casts + ')');
    var cl = det(function (c) { c.combat.maxHitPct = 95; c.gear.pierce = 120; }), d = missPct(INC, cl, 'incinerate', 150);
    T.ok(Math.abs(d.pct - 5) < noise(5, d.casts), 'a 95% cap holds: 120 Pierce still misses 5% (' + d.pct.toFixed(2) + '%)');
  });

  T.run('round 358: demons', function () {
    T.group('round 358: your demon gets none of it');
    function pet(p) { return det(function (c) { c.options.includePetDamage = true; c.gear.pierce = p; }); }
    var b = tb(['searingPain'], {}, 'imp'), n0 = 0, m0 = 0, n1 = 0, m1 = 0;
    for (var s = 1; s <= 40; s++) {
      var r0 = WL.simulateOnce(b, 'human', pet(0), { seed: s, duration: 120 }).bySpell['pet:firebolt'], r1 = WL.simulateOnce(b, 'human', pet(30), { seed: s, duration: 120 }).bySpell['pet:firebolt'];
      if (r0) { n0 += r0.casts; m0 += r0.misses; } if (r1) { n1 += r1.casts; m1 += r1.misses; }
    }
    T.ok(n0 > 500 && n0 === n1 && m0 === m1, 'Imp Firebolt (binary): the same misses at 0 and 30 Spell Pierce (' + m0 + ' of ' + n0 + ')');
  });

  T.run('round 358: Show the maths', function () {
    T.group('round 358: the explain text names the extra hit');
    var c = det(function (c) { c.gear.pierce = 12; }), ex = WL.explainSpell(INC, 'human', c, 'incinerate');
    var txt = ex.notes.join(' ');
    T.ok(/misses 15(\.0+)?% of the time/.test(txt) && /2(\.00)?% hit from 12 Spell Pierce/.test(txt), 'Incinerate with 12 Pierce: misses 15% (17% less 2% from 12 Spell Pierce)', txt.slice(0, 600));
    var sp = WL.explainSpell(SP, 'human', c, 'searingPain').notes.join(' ');
    T.ok(/misses 17(\.0+)?% of the time/.test(sp) && !/Spell Pierce beyond/.test(sp.split('misses')[1] || ''), 'Searing Pain: still 17%', sp.slice(0, 400));
  });
})();
