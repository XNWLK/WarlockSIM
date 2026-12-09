// Round 328 tests — the patch of 2026-12-08 (official notes, pasted by the user): "Touch of the Grave now does 4% of the
// Undead's maximum health as damage (was 5%) and now heals for 25% more". The sim: the hit = 4% of maximum health, the heal =
// that hit × 1.25 (healMult) × the fight's leech factor — 5% of maximum health × the factor, the same heal as before. [A138]
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.gear.hitPct = 0; c.gear.pierce = 0;
    c.fight.durationVarPct = c.fight.durationVarSec = 0; c.fight.healAmount = 0; c.options.includePetDamage = false;
    c.options.useCurseOfElements = false; c.combat.levelResist.on = false; c.options.activesPolicy = 'pull';
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = false; });
    Object.keys(c.debuffs).forEach(function (k) { c.debuffs[k].on = false; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = false; });
    if (f) f(c);
    return c;
  }
  function tb(rot) { return { key: 't328', short: 't', name: 't', notes: '', talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: rot }; }
  function tog(r) { return r.log.filter(function (e) { return e.type === 'hit' && e.spell === 'touchOfTheGrave'; }); }

  T.run('round 328: Touch of the Grave 4% of maximum health, heals × 1.25 × the leech factor (patch 2026-12-08)', function () {
    var rc = WL.RACES.undead.racials.filter(function (r) { return r.effect === 'proc'; })[0];
    T.group('round 328: the data');
    T.ok(rc && rc.maxHealthPct === 4 && rc.healMult === 1.25 && rc.patch === '2026-12-08', 'Touch of the Grave: 4% of maximum health (was 5%), heal × 1.25, patch 2026-12-08', JSON.stringify(rc));
    T.ok(rc.chancePct === 30 && rc.icd === 15, 'chance and cooldown unchanged: 30%, 15 s');
    T.ok(/up to 4% of your maximum Health/.test(WL.SPELL_TEXT[rc.id] || '') && /25% more/.test(WL.SPELL_TEXT[rc.id] || ''), 'its tooltip: 4%, heals 25% more', WL.SPELL_TEXT[rc.id]);

    var keep = rc.chancePct, keepCd = rc.icd;
    rc.chancePct = 100; rc.icd = 0;                      // every landed cast procs (restored below)
    try {
      T.group('round 328: the hit in a fight log');
      var b = tb(['searingPain']), c1 = det(), H = WL.computeStats(b, 'undead', c1).maxHealth;
      var t1 = tog(WL.simulateOnce(b, 'undead', c1, { seed: 3, duration: 30, log: true }));
      T.ok(t1.length >= 10 && t1.every(function (e) { return e.dmg === Math.round(H * 0.04); }), 'every proc = 4% of ' + H + ' health = ' + Math.round(H * 0.04) + ' (' + t1.length + ' procs)');

      T.group('round 328: the heal = the hit × 1.25 × the leech factor');
      // Health that cannot fill up: the fight starts at 1 health (the stats' maxHealth is read twice before the fight — your
      // health and its lowest point), then every read is the real maximum (the hit and the heal's cap). 12 s of Searing Pain
      // heal far less than the gap, and Searing Pain itself heals nothing.
      function lowStart(f) {
        var c = det(function (x) { x.fight.leechFactor = f; }), st = WL.computeStats(b, 'undead', c), reads = 0;
        Object.defineProperty(st, 'maxHealth', { get: function () { return reads++ < 2 ? 1 : H; } });
        return WL.simulateOnce(b, 'undead', c, { seed: 5, duration: 12, stats: st, log: true });
      }
      [1, 0.5, 0.73].forEach(function (f) {
        var r = lowStart(f), d = r.bySpell.touchOfTheGrave ? r.bySpell.touchOfTheGrave.dmg : 0, n = tog(r).length;
        T.ok(n >= 4 && d * 1.25 * f < H * 0.9, 'leech factor ' + f + ': ' + n + ' procs, ' + Math.round(d) + ' damage (gap not filled)');
        T.near(d, n * H * 0.04, 1e-6, '… each 4% of ' + H);
        T.near(r.health.leech, d * 1.25 * f, 1e-6, '… healed ' + Math.round(r.health.leech) + ' = damage × 1.25 × ' + f + ' (= 5% of maximum health × ' + f + ' a proc, as before the patch)');
      });

      T.group('round 328: the explanation');
      var c2 = det(function (x) { x.fight.leechFactor = 0.5; }), st2 = WL.computeStats(b, 'undead', c2);
      var ex = WL.explainSpell(b, 'undead', c2, 'touchOfTheGrave', st2, WL.buildSpellTable(b, st2, c2));
      T.near(ex.values.hit, st2.maxHealth * 0.04, 1e-9, 'hit = 4% of ' + st2.maxHealth);
      T.near(ex.values.heal, st2.maxHealth * 0.04 * 1.25 * 0.5, 1e-9, 'heal = hit × 1.25 × 0.5');
      var txt = ex.steps.map(function (s) { return s.label + ' ' + s.calc + ' ' + s.result; }).join(' | ') + ' | ' + ex.notes.join(' ');
      T.ok(/4% of your/.test(txt) && /Heal .*× 1\.25 × leech factor 0\.5/.test(txt) && /25% more/.test(txt), 'its steps and notes: 4%, × 1.25, × the leech factor', txt);
    } finally { rc.chancePct = keep; rc.icd = keepCd; }
    T.eq([rc.chancePct, rc.icd].join('/'), '30/15', 'proc chance and cooldown restored');
  });
})();
