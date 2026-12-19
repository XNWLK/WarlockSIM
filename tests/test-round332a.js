// Round 332 (user: the Arcanite Dragonling) [A147]: item 16022 as an Engineering toggle in data/consumables.js (off by default,
// needs Engineering). Used at the first decision of the fight (once: 1 h cooldown), 1 s global cooldown of its own. The
// dragonling fights 60 s: melee 115 every 2 s (the skeleton's attack table), Flame Buffet 79–81 Fire (a stack on the boss,
// up to 5, 45 s: every Fire hit and tick on the boss +80 × its coefficient a stack, before CoE / resists / crit) and Flame
// Breath 305 Fire. Its spells hit 83%, are partially resisted like a demon's; no spell power, 5% crits since 2026-12-15 (assumed: 2 × a swing, 1.5 × a spell), not your demon, no
// Havoc copy, no threat. Numbers from public log studies (Forever).
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.gear.hitPct = 0; c.gear.pierce = 0;
    c.fight.durationVarPct = c.fight.durationVarSec = 0; c.fight.healAmount = 0; c.options.includePetDamage = false;
    c.combat.levelResist.on = false; c.options.activesPolicy = 'pull'; c.options.useCurseOfElements = false;
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = false; });
    Object.keys(c.debuffs).forEach(function (k) { c.debuffs[k].on = false; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = false; });
    if (f) f(c);
    return c;
  }
  function drg(f) { return det(function (c) { c.professions = c.professions || {}; c.professions.engineering = true; c.consumables.arcaniteDragonling.on = true; if (f) f(c); }); }
  function tb(rot, t, pet) { return { key: 't332a', short: 't', name: 't', notes: '', talents: t || {}, pet: pet || null, sacrifice: null, oil: 'none', rotation: rot }; }
  function fight(b, c, dur, seed) { return WL.simulateOnce(b, 'human', c, { seed: seed || 7, duration: dur || 60, log: true }); }
  function of(r, type, spell) { return r.log.filter(function (e) { return e.type === type && (spell == null || e.spell === spell); }); }
  function shipped(k) { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); }
  var K = 'item:arcaniteDragonling', FB = K + ':flameBuffet', BR = K + ':flameBreath';

  T.run('round 332a: Arcanite Dragonling — data', function () {
    T.group('round 332a: the Arcanite Dragonling — data, defaults, tooltip, icon');
    var d = WL.CONSUMABLES.arcaniteDragonling, g = d && d.guardian;
    T.ok(!!g, 'data/consumables.js has arcaniteDragonling with a guardian block');
    if (!g) return;
    T.ok(d.id === 16022 && d.requires === 'engineering' && d.group === 'dragonling' && d.cat === 'Engineering', 'item 16022, Engineering, its own group');
    T.ok(WL.DEFAULT_CONFIG.consumables.arcaniteDragonling.on === false && (!WL.pageDefaultConfig || WL.pageDefaultConfig().consumables.arcaniteDragonling.on === false), 'off by default (engine and page)');
    T.ok(g.duration === 60 && g.cd === 3600 && g.first === 3, '60 s, 1 h cooldown, first swing 3 s after the use');
    T.ok(g.swing.dmg === 115 && g.swing.every === 2 && g.swing.missPct === 8 && g.swing.dodgePct === 5.1 && g.swing.glancePct === 36.2 && g.swing.glanceDmgPct === 65, 'melee 115 every 2 s; 8% miss, 5.1% dodge, 36.2% glancing at 65%');
    T.ok(g.flameBuffet.min === 79 && g.flameBuffet.max === 81 && g.flameBuffet.cast === 2.2 && g.flameBuffet.perStack === 80 && g.flameBuffet.maxStacks === 5 && g.flameBuffet.stackS === 45, 'Flame Buffet 79–81, 2.2 s cast, +80 a stack, 5 stacks, 45 s');
    T.ok(g.flameBreath.dmg === 305 && g.flameBreath.cast === 1.7 && g.flameBreath.waitMin === 40 && g.flameBreath.waitMax === 60, 'Flame Breath 305, 1.7 s cast, 40–60 s between');
    T.ok(g.flameBuffet.waitMin === 5.9 && g.flameBuffet.waitMax === 20 && g.swing.critPct === 5 && g.swing.critMult === 2 && g.spellCritPct === 5 && g.spellCritMult === 1.5, '2026-12-15: Flame Buffet 5.9–20 s between; 5% crits (2 × a swing, 1.5 × a spell)');
    T.ok(!!(WL.ICONS && WL.ICONS.consumable_arcaniteDragonling), 'icon consumable_arcaniteDragonling');
    var tip = (WL.CON_TIPS || {})[16022] || '';
    T.ok(/Arcanite Dragonling/.test(tip) && /Requires Engineering \(300\)/.test(tip) && /1 Hour Cooldown/.test(tip) && !/Sell Price/.test(tip), 'tooltip: name, Requires Engineering (300), the Use line, no sell price');
  });

  T.run('round 332a: Arcanite Dragonling — Engineering gate and defaults', function () {
    T.group('round 332a: Engineering gate, nothing changes while off');
    var b = tb(['searingPain'], {});
    var noEng = det(function (c) { c.consumables.arcaniteDragonling.on = true; });
    T.ok(WL.activeConsumables(noEng).every(function (c) { return c.key !== 'arcaniteDragonling'; }), 'without Engineering it is not active');
    var r0 = fight(b, det()), r1 = fight(b, noEng), r2 = fight(b, drg());
    T.ok(r0.dps === r1.dps && !r1.bySpell[K], 'on without Engineering: the same fight as off (' + r0.dps.toFixed(2) + ')');
    T.ok(!!r2.bySpell[K] && r2.dps > r0.dps, 'with Engineering: its rows appear and DPS rises');
    ['wrack_ds', 'demo_pact_fire'].forEach(function (k) {
      var c0 = WL.pageDefaultConfig ? WL.pageDefaultConfig() : JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
      c0.fight.iterations = 8; var ce = JSON.parse(JSON.stringify(c0)); ce.professions.engineering = true; ce.consumables.goblinSapper && (ce.consumables.goblinSapper.on = false);
      var ce2 = JSON.parse(JSON.stringify(ce)); ce2.consumables.arcaniteDragonling.on = false;
      var ra = WL.simulate(shipped(k), 'orc', ce), rb = WL.simulate(shipped(k), 'orc', ce2);
      T.ok(ra.dps === rb.dps, k + ': Engineering on, dragonling at its default (off) = explicitly off (' + ra.dps.toFixed(2) + ')');
    });
  });

  T.run('round 332a: Arcanite Dragonling — the fight', function () {
    T.group('round 332a: use, melee, Flame Buffet, Flame Breath');
    var b = tb(['searingPain'], {}), r = fight(b, drg(), 180, 11);
    var use = of(r, 'cast', K);
    T.ok(use.length === 1 && use[0].t < 0.01, 'used once, at the pull (t ' + (use[0] && use[0].t) + ')');
    var sw = r.log.filter(function (e) { return e.spell === K && e.type !== 'cast'; });
    T.ok(sw.length > 15 && Math.abs(sw[0].t - 3) < 0.01, 'first swing 3 s after the use (' + (sw[0] && sw[0].t) + '), ' + sw.length + ' swing outcomes');
    T.ok(sw.every(function (e) { return e.t <= 60 + 1e-6; }), 'no swing after 60 s');
    var hits = sw.filter(function (e) { return e.type === 'hit' && !e.glance && !e.crit; }), cr = sw.filter(function (e) { return e.crit; }), gl = sw.filter(function (e) { return e.glance; });
    var one = Math.round(115 * (1 - WL.armorReduction(drg())));
    T.ok(hits.length && hits.every(function (e) { return Math.abs(e.dmg - one) <= 1; }), 'a normal swing: 115 × (1 − armor) = ' + one);
    T.ok(gl.every(function (e) { return Math.abs(e.dmg - one * 0.65) <= 1.5; }), 'a glancing swing: 65% of that');
    T.ok(cr.every(function (e) { return Math.abs(e.dmg - one * 2) <= 1.5; }) && !sw.some(function (e) { return e.crit && e.glance; }), 'a crit (2026-12-15: 5%, assumed): twice a normal swing, never glancing (' + cr.length + ')');
    var n = 0, c = 0, sn = 0, sc = 0;
    for (var q = 1; q <= 400; q++) { var rq = fight(b, drg(), 60, q); rq.log.forEach(function (e) { if (e.spell === K && e.type === 'hit') { n++; if (e.crit) c++; } if ((e.spell === FB || e.spell === BR) && e.type === 'hit') { sn++; if (e.crit) sc++; } }); }
    T.ok(n > 3000 && Math.abs(c / n * 100 - 5 / (100 - 8 - 5.1) * 100) < 1.2, 'swing crits: 5% of all swings (' + (c / n * 100).toFixed(2) + '% of ' + n + ' landed)');
    T.ok(sn > 1500 && Math.abs(sc / sn * 100 - 5) < 1.5, 'spell crits: 5% of the landed Flame Buffets and Breaths (' + (sc / sn * 100).toFixed(2) + '% of ' + sn + ')');
    var fb = of(r, 'hit', FB), st = of(r, 'debuff', FB), br = of(r, 'hit', BR);
    T.ok(fb.length >= 1 && fb.length <= 7, 'Flame Buffet lands ' + fb.length + ' time(s) in 60 s');
    T.ok(st.length === fb.length && st.every(function (e, i) { return e.stacks === Math.min(5, i + 1); }), 'each landed Flame Buffet adds a stack (up to 5)');
    var cm = function (e) { return e.crit ? 1.5 : 1; };
    T.ok(fb.every(function (e) { var n = e.fbStacks || 0; return e.dmg >= (79 + 80 * n) * cm(e) - 1 && e.dmg <= (81 + 80 * n) * cm(e) + 1; }), 'Flame Buffet: 79–81 + 80 a stack already on the boss (CoE off; a crit 1.5 ×)');
    T.ok(br.length <= 2 && br.every(function (e) { return Math.abs(e.dmg - (305 + 80 * (e.fbStacks || 0)) * cm(e)) <= 1; }), 'Flame Breath: 305 + 80 a stack (a crit 1.5 ×)');
    T.ok((r.bySpell[K].threat || 0) === 0 && (r.bySpell[FB].threat || 0) === 0, 'no threat of yours');
    var r2 = fight(b, drg(function (c) { c.fight.duration = 600; }), 600, 3);
    T.eq(of(r2, 'cast', K).length, 1, 'a 10 min fight: still once (1 h cooldown)');
  });

  T.run('round 332a: Arcanite Dragonling — Flame Buffet on your Fire spells', function () {
    T.group('round 332a: +80 × coefficient a stack');
    var b = tb(['searingPain'], {}), r = fight(b, drg(), 90, 11);
    var sp = of(r, 'hit', 'searingPain').filter(function (e) { return !e.crit; });
    var base = sp.filter(function (e) { return !e.fbStacks; }).map(function (e) { return e.dmg; });
    var withS = sp.filter(function (e) { return e.fbStacks; });
    T.ok(base.length && withS.length, 'Searing Pain hits before and during stacks (' + base.length + ' / ' + withS.length + ')');
    var c = WL.buildSpellTable(b, WL.computeStats(b, 'human', drg()), drg()).searingPain.spell.coef;
    T.ok(withS.every(function (e) { return Math.abs(e.dmg - base[0] - e.fbStacks * 80 * c) <= 1; }), 'Searing Pain + ' + (80 * c).toFixed(1) + ' a stack (80 × ' + c + ')');
    var rc = fight(b, drg(function (x) { x.debuffs.coeOther.on = true; }), 90, 11);
    var spc = of(rc, 'hit', 'searingPain').filter(function (e) { return !e.crit; }), bc = spc.filter(function (e) { return !e.fbStacks && e.t > 5; }).map(function (e) { return e.dmg; });
    var wc = spc.filter(function (e) { return e.fbStacks; });
    T.ok(bc.length && wc.length && wc.every(function (e) { return Math.abs(e.dmg - bc[0] - e.fbStacks * 80 * c * 1.1) <= 1.5; }), 'with Curse of the Elements on the boss (another Warlock): the stack bonus × 1.10 too');
    var ri = fight(tb(['immolate'], {}), drg(), 90, 11);
    var tk = of(ri, 'tick', 'immolate').filter(function (e) { return !e.crit; });
    var t0 = tk.filter(function (e) { return !e.fbStacks; }).map(function (e) { return e.dmg; }), t1 = tk.filter(function (e) { return e.fbStacks; });
    var tc = WL.buildSpellTable(tb(['immolate'], {}), WL.computeStats(tb(['immolate'], {}), 'human', drg()), drg()).immolate.spell.tickCoef;
    T.ok(t0.length && t1.length && t1.every(function (e) { return Math.abs(e.dmg - t0[0] - e.fbStacks * 80 * tc) <= 1; }), 'an Immolate tick + ' + (80 * tc).toFixed(1) + ' a stack, read at each tick');
    var rs = fight(tb(['shadowBolt'], {}), drg(), 90, 11);
    T.ok(of(rs, 'hit', 'shadowBolt').every(function (e) { return !e.fbStacks; }), 'Shadow spells gain nothing');
  });

  T.run('round 332a: Arcanite Dragonling — explanations and the page', function () {
    T.group('round 332a: explain.js, names, icons, settings');
    var b = shipped('demo_pact_fire'), c = drg();
    if (WL.explainSpell) {
      var m = WL.explainSpell(b, 'human', c, K), f = WL.explainSpell(b, 'human', c, FB), br = WL.explainSpell(b, 'human', c, BR);
      T.ok(m && Math.abs(m.values.swing - 115 * (1 - WL.armorReduction(c))) < 1e-9, 'melee: one swing = 115 × (1 − armor)');
      var pc = WL.pageDefaultConfig ? WL.pageDefaultConfig() : JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); pc.professions.engineering = true; pc.consumables.arcaniteDragonling.on = true;
      var brp = WL.explainSpell(b, "human", pc, BR);
      T.ok(f && f.values.hit === 80 && br && br.values.hit === 305 && brp.values.hitPct === 83 && br.values.hitPct === c.combat.baseHitPct, "Flame Buffet 80 on average, Flame Breath 305; hits with the creature base hit (83% on the page)");
      var s = WL.explainSpell(b, 'human', c, 'searingPain'), s0 = WL.explainSpell(b, 'human', det(), 'searingPain');
      T.near(s.values.fbPerStack, 80 * 0.429, 1e-6, 'Searing Pain explanation: +34.32 a stack while it is on');
      T.ok(s0.values.fbPerStack === undefined, 'no such note while it is off');
      var fbx = WL.explainSpell(b, 'human', c, 'pet:firebolt');
      T.ok(!fbx || Math.abs(fbx.values.fbPerStack - 80 * c.pets.imp.spell.coef) < 1e-6, 'Firebolt: 80 × its coefficient a stack');
    }
    var get = function (p) { try { var x = new XMLHttpRequest(); x.open('GET', p, false); x.send(); return x.responseText; } catch (e) { return ''; } };
    var app = get('../app/app.js'), idx = get('../classic.html'), nw = get('../index.html');
    T.ok(/dragonling: 'Engineering: Arcanite Dragonling/.test(app), 'its own consumables group label');
    T.ok(/c\.explosive \|\| c\.guardian/.test(app) && /'arcaniteDragonling'\]/.test(app), 'a row on the cooldown timeline');
    T.ok(/flameBuffet: \['Flame Buffet \(Arcanite Dragonling\)'/.test(app), 'Flame Buffet in the uptime list (on the boss)');
    T.ok(/Engineering \(explosives, Dragonling\)/.test(idx) && /Engineering \(explosives, Dragonling\)/.test(nw), 'both layouts: the Engineering box names it');
    var r = WL.simulate(shipped('demo_pact_fire'), 'human', drg(function (x) { x.fight.iterations = 4; }));
    T.ok(r.uptimePct && r.uptimePct.dragonling > 0 && r.uptimePct.flameBuffet > 0, 'uptime: the dragonling and Flame Buffet on the boss');
  });
})();
