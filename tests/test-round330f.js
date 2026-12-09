// Round 330 (user: "implement the talents that haven't been implemented yet" → "what about other talents like coex, felhunter,
// pyroclasm etc. i want all talents to be implemented") [A144]:
//  * Curse of Exhaustion — a curse of the rotation (action curseOfExhaustion, APL, timeline): 110 mana, instant, 12 s, a 30%
//    slow on the boss (no damage effect). One curse of yours per target: it and Curse of the Elements replace each other; Banes
//    are not curses; another Warlock's Curse of the Elements stays.
//  * Pyroclasm — Soul Fire 13 / 26% to stun; Rain of Fire / Hellfire roll each tick on each target they damage at
//    1 − (1 − p)^(1 / ticks). The boss is immune (counted), extra targets are stunned 3 s.
//  * Aftermath's daze — a landed Conflagrate dazes (20–100%, 50% slower, 5 s).
// Stuns and dazes roll on a dice stream of their own: no other roll moves, so no number changes.
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.gear.hitPct = 0; c.gear.pierce = 0;
    c.fight.durationVarPct = c.fight.durationVarSec = 0; c.fight.healAmount = 0; c.options.includePetDamage = false;
    c.combat.levelResist.on = false; c.options.activesPolicy = 'pull';
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = false; });
    Object.keys(c.debuffs).forEach(function (k) { c.debuffs[k].on = false; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = false; });
    if (f) f(c);
    return c;
  }
  var TAL = { curseOfExhaustion: 1, amplifyCurse: 1 };
  function tb(rot, t) { return { key: 't330f', short: 't', name: 't', notes: '', talents: t || TAL, pet: null, sacrifice: null, oil: 'none', rotation: rot }; }
  function fight(b, c, dur, seed) { return WL.simulateOnce(b, 'human', c, { seed: seed || 5, duration: dur || 60, log: true }); }
  function of(r, type, spell) { return r.log.filter(function (e) { return e.type === type && (spell == null || e.spell === spell); }); }
  function shipped(k) { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); }

  T.run('round 330: Curse of Exhaustion — data', function () {
    T.group('round 330: Curse of Exhaustion — data');
    var s = WL.SPELLS.curseOfExhaustion;
    T.ok(s && s.id === 18223 && s.kind === 'utility' && s.curse && s.talent === 'curseOfExhaustion', 'a talent spell (18223), a curse', JSON.stringify(s));
    T.ok(s.cost === 110 && s.cast === 0 && s.duration === 12 && s.slowPct === 30 && s.range === 30, '110 mana (8% of base mana), instant, 12 s, 30% slower, 30 yd');
    T.ok(WL.SPELLS.curseOfElements.curse && !WL.SPELLS.baneOfAgony.curse && !WL.SPELLS.baneOfDoom.curse && !WL.SPELLS.baneOfHavoc.curse, 'Curse of the Elements is a curse; the Banes are not');
    T.eq(JSON.stringify(WL.TALENT_BY_KEY.curseOfExhaustion.v), '{"slowPct":[30],"durS":[12]}', 'talent values: 30%, 12 s');
    T.ok(/movement speed by 30% for 12 sec/.test(WL.SPELL_TEXT[18223] || ''), 'its spell tooltip', WL.SPELL_TEXT[18223]);
    T.ok(WL.ACTIONS.curseOfExhaustion && WL.editorActions().indexOf('curseOfExhaustion') >= 0, 'a priority action the editor offers');
    T.ok(WL.TIMELINE_SPELLS.indexOf('curseOfExhaustion') >= 0 && WL.RULE_SPELLS.indexOf('curseOfExhaustion') >= 0, 'on the fight timeline and in rules');
    T.ok(WL.RULE_AURAS.some(function (a) { return a[0] === 'coex'; }), 'a condition aura "Curse of Exhaustion on the boss"');
    var noTal = tb(['curseOfExhaustion', 'shadowBolt'], {}); noTal.talents = { suppression: 5 };
    T.ok(WL.validateBuild(noTal).some(function (e) { return /needs the Curse of Exhaustion talent/.test(e); }), 'without the talent the editor says so');
    T.ok(!WL.buildSpellTable(noTal, WL.computeStats(noTal, 'human', det()), det()).curseOfExhaustion, 'without the talent: not in the spell table');
  });

  T.run('round 330: Curse of Exhaustion in a fight', function () {
    T.group('round 330: Curse of Exhaustion — cast, kept up, no damage');
    var c = det(function (x) { x.options.useCurseOfElements = true; }), r = fight(tb(['curseOfExhaustion', 'shadowBolt']), c, 60);
    var casts = of(r, 'cast', 'curseOfExhaustion'), deb = of(r, 'debuff', 'curseOfExhaustion');
    T.ok(casts.length >= 6 && casts.length <= 7 && deb.length === casts.length, 'cast every ~9 s (3 s or less left): ' + casts.length + ' casts in 60 s, each lands (100% hit)', casts.map(function (e) { return e.t; }).join(','));
    T.ok(casts.every(function (e) { return e.castTime === 0 && e.gcd === 1.5; }) && deb.every(function (e) { return e.slow === 30; }), 'instant, one 1.5 s global cooldown; the slow 30%');
    T.ok(r.uptime.coex > 59.9, 'on the boss the whole fight (' + r.uptime.coex.toFixed(2) + ' s)');
    var row = r.bySpell.curseOfExhaustion;
    T.ok(row.dmg === 0 && row.casts === casts.length, 'no damage of its own');
    var m0 = WL.simulateOnce(tb(['curseOfExhaustion', 'shadowBolt']), 'human', c, { seed: 5, duration: 0.5, log: true });
    T.eq(of(m0, 'cast', 'curseOfExhaustion')[0].mana, Math.round(WL.computeStats(tb([]), 'human', c).maxMana - 110), 'costs 110 mana');
    var none = fight(tb(['shadowBolt']), c, 60);
    T.ok(r.dps < none.dps && !(none.uptime.coex > 0), 'its GCDs cost Shadow Bolts (' + r.dps.toFixed(1) + ' vs ' + none.dps.toFixed(1) + ' DPS)');

    T.group('round 330: one curse of yours per target');
    var both = fight(tb(['curseOfExhaustion', 'curseOfElements', 'shadowBolt']), c, 60);
    var rm = of(both, 'remove');
    T.ok(of(both, 'cast', 'curseOfExhaustion').length === 1 && rm.length === 1 && rm[0].spell === 'curseOfExhaustion' && rm[0].for === 'curseOfElements',
      'Curse of Exhaustion first, then Curse of the Elements replaces it — and it is never cast over your Curse of the Elements', JSON.stringify(rm));
    T.ok(both.uptime.coe > 58 && both.uptime.coex < 2, 'Curse of the Elements up after the first GCD, Curse of Exhaustion only until then (' + both.uptime.coex.toFixed(2) + ' s)');
    var both2 = fight(tb(['curseOfElements', 'curseOfExhaustion', 'shadowBolt']), c, 60);
    T.ok(!of(both2, 'cast', 'curseOfExhaustion').length && !(both2.uptime.coex > 0), 'Curse of the Elements first: Curse of Exhaustion is never cast');
    // A timeline Curse of the Elements at 20 s replaces a running Curse of Exhaustion; at 30 s a timeline Curse of Exhaustion replaces it back
    var tlb = tb(['curseOfExhaustion', 'shadowBolt']); tlb.timeline = [{ t: 20, k: 'curseOfElements' }, { t: 40, k: 'curseOfExhaustion' }];
    var tl = fight(tlb, c, 60), rm2 = of(tl, 'remove');
    T.eq(rm2.map(function (e) { return e.spell + '@' + Math.round(e.t); }).join(','), 'curseOfExhaustion@20,curseOfElements@40', 'the timeline curse replaces the running one, each way');
    T.ok(Math.abs(tl.uptime.coe - (rm2[1].t - rm2[0].t)) < 1e-6 && tl.uptime.coex > 59 - tl.uptime.coe, 'Curse of the Elements up from 20 s to 40 s (' + tl.uptime.coe.toFixed(3) + ' s), Curse of Exhaustion the rest');
    // Banes are not curses
    var bn = fight(tb(['curseOfExhaustion', 'baneOfAgony', 'shadowBolt']), c, 60);
    T.ok(!of(bn, 'remove').length && of(bn, 'tick', 'baneOfAgony').length >= 20 && bn.uptime.coex > 59.9, 'with Bane of Agony: both stay up (a Bane is not a curse)');
    // Another Warlock's Curse of the Elements is not yours: Curse of Exhaustion goes on, the other stays
    var co = det(function (x) { x.options.useCurseOfElements = true; x.debuffs.coeOther.on = true; });
    var ot = fight(tb(['curseOfElements', 'curseOfExhaustion', 'shadowBolt']), co, 60);
    T.ok(ot.uptime.coex > 59.9 && ot.uptime.coe > 59.9 && !of(ot, 'remove').length && !of(ot, 'cast', 'curseOfElements').length,
      'another Warlock keeps Curse of the Elements up: yours is not cast, Curse of Exhaustion is, and both stay');
    // the 'coex' condition and the action check
    var rb = tb(['rule:0', 'shadowBolt']); rb.rules = [{ spell: 'curseOfExhaustion', when: { t: 'aura', aura: 'coex', op: '<=', v: 0 } }];
    var rr = fight(rb, c, 60);
    var rc = of(rr, 'cast', 'curseOfExhaustion');
    T.ok(rc.length >= 4 && rc.length <= 5 && rc.slice(1).every(function (e, i) { return e.t - rc[i].t >= 12 - 1e-6; }), 'a rule "Curse of Exhaustion time left <= 0": recast only once it has fallen off (' + rc.map(function (e) { return e.t; }).join(', ') + ')');

    T.group('round 330: Amplify Curse and the curse');
    // a missed Bane of Agony leaves Amplify Curse up (round 200); a Curse of Exhaustion that lands next takes it (50% slower)
    var ar = WL.simulateOnce(tb(['curseOfExhaustion', 'baneOfAgony', 'shadowBolt']), 'human', det(function (x) { x.options.cheat = { hit: { curseOfExhaustion: true } }; x.combat.baseHitPct = 0; }), { seed: 5, duration: 20, log: true });
    var ad = of(ar, 'debuff', 'curseOfExhaustion');
    T.ok(ad.length >= 2 && ad[0].slow === 30 && ad[1].slow === 50 && ad[1].ampSlow === true && of(ar, 'buff', 'amplifyCurse').length === 1,
      'every Bane of Agony misses (0% hit; the curse hits by cheat): the first curse 30%, the next one takes the Amplify Curse a missed Bane left up — 50% slower', JSON.stringify(ad.slice(0, 2)));
  });

  T.run('round 330: Curse of Exhaustion — APL, codes, explain, extra targets', function () {
    T.group('round 330: APL view, import / export, codes');
    var vt = shipped('destro_incin_succ').talents; vt.suppression -= 1; vt.curseOfExhaustion = 1;   // a full, valid tree (import checks it)
    var b = tb(['curseOfExhaustion', 'shadowBolt'], vt);
    T.eq(WL.validateBuild(b).join(' | '), '', 'Destro Incin with a point moved from Suppression to Curse of Exhaustion: a valid build');
    var L = WL.aplLines('curseOfExhaustion', b);
    T.eq(JSON.stringify(L), '[{"spell":"curseOfExhaustion","when":{"t":"check","act":"curseOfExhaustion"}}]', 'its APL line: the whole check of the action');
    T.eq((WL.aplMatch(L[0], b, []) || {}).key, 'curseOfExhaustion', 'that line is the action again');
    T.ok(/Curse of Exhaustion is missing or has 3 s or less left/.test(WL.condText(L[0].when, b)), 'the check in words');
    var c = det(function (x) { x.options.useCurseOfElements = true; });
    var e = WL.aplExport(b, c);
    T.ok(/"auraRemainingTime":\{"sourceUnit":\{"type":"CurrentTarget"\},"auraId":\{"spellId":18223\}\}/.test(e.text) && /"castSpell":\{"spellId":\{"spellId":18223\}\}/.test(e.text), 'export: a Curse of Exhaustion row with its aura time left');
    var im = WL.aplImport(e.text, c), back = WL.aplToBuild(im.lines, b);
    T.ok(!im.error && !back.errors.length && back.build.rotation.join(',') === 'curseOfExhaustion,shadowBolt', 'import gives the action back', JSON.stringify(back.build.rotation) + (im.error || back.errors[0] || ''));
    var bc = WL.decodeBuild(WL.encodeBuild(b));
    T.eq(bc.rotation.join(','), 'curseOfExhaustion,shadowBolt', 'build code round trip');
    var rl = tb(['rule:0', 'shadowBolt'], vt); rl.rules = [{ spell: 'curseOfExhaustion', when: { t: 'aura', aura: 'coex', op: '<=', v: 0 } }];
    T.eq(WL.validateBuild(rl).join(' | '), '', 'a rule on its aura is valid');
    var ex = WL.aplExport(rl, c);
    T.ok(/"auraIsActive":\{"sourceUnit":\{"type":"CurrentTarget"\},"auraId":\{"spellId":18223\}\}/.test(ex.text), 'its aura exports with spell id 18223');

    T.group('round 330: explain');
    var st = WL.computeStats(b, 'human', c), tab = WL.buildSpellTable(b, st, c);
    var xp = WL.explainSpell(b, 'human', c, 'curseOfExhaustion', st, tab);
    T.ok(xp && /replaces your Curse of the Elements/.test(xp.notes.join(' ')) && /110 mana/.test(xp.notes.join(' ')), 'the spell explains itself', xp && xp.notes.join(' '));
    var fb = shipped('destro_incin_succ'), fs = WL.computeStats(fb, 'human', c), ft = WL.buildSpellTable(fb, fs, c);
    T.ok(/Aftermath: 100% to daze/.test(WL.explainSpell(fb, 'human', c, 'conflagrate', fs, ft).notes.join(' ')), 'Conflagrate: the Aftermath daze note');
  });

  T.run('round 330: Aftermath daze and Pyroclasm stun', function () {
    T.group('round 330: Aftermath\'s daze');
    var A = WL.TALENT_BY_KEY.aftermath.v, P = WL.TALENT_BY_KEY.pyroclasm.v;
    T.eq(A.dazePct.join('/') + ' ' + A.dazeSlowPct[0] + ' ' + A.dazeS[0], '20/40/60/80/100 50 5', 'daze 20–100%, 50% slower, 5 s');
    T.eq(P.stunPct.join('/') + ' ' + P.stunS.join('/'), '13/26 3/3', 'Pyroclasm 13 / 26%, 3 s');
    var c = det(), dt = { conflagrate: 1, aftermath: 5 };
    var r = fight(tb(['immolate', 'conflagrate', 'shadowBolt'], dt), c, 60);
    var cf = of(r, 'hit', 'conflagrate'), dz = of(r, 'debuff', 'daze');
    T.ok(cf.length >= 4 && dz.length === cf.length && dz.every(function (e) { return e.slow === 50; }), 'Aftermath 5/5: every landed Conflagrate dazes (' + dz.length + ' of ' + cf.length + ')');
    T.ok(r.uptime.daze > 0 && r.cc && r.cc.dazes === dz.length, 'daze uptime ' + (r.uptime.daze || 0).toFixed(1) + ' s, counted in res.cc');
    var r2 = fight(tb(['immolate', 'conflagrate', 'shadowBolt'], { conflagrate: 1, aftermath: 1 }), c, 300, 7), cf2 = of(r2, 'hit', 'conflagrate').length, dz2 = of(r2, 'debuff', 'daze').length;
    T.ok(dz2 > 0 && dz2 < cf2, 'Aftermath 1/5: some (20%): ' + dz2 + ' of ' + cf2);

    T.group('round 330: Pyroclasm');
    var pt = { pyroclasm: 2, intensity: 3, decimation: 0 };
    var sf = WL.simulate(tb(['soulFireShards', 'shadowBolt'], pt), 'human', c, { iterations: 200, log: false });
    var nSf = sf.bySpell.soulFire.landed;
    T.ok(sf.cc && sf.cc.stuns === 0 && Math.abs(sf.cc.stunImmune / nSf - 0.26) < 0.05, 'Soul Fire on the boss: 26% of landings "stun" — the boss is immune (' + (100 * sf.cc.stunImmune / nSf).toFixed(1) + '%), nothing stunned');
    var c3 = det(function (x) { x.fight.targets = 3; x.fight.healAmount = WL.DEFAULT_CONFIG.fight.healAmount; });   // healing: Hellfire costs health
    var hb = tb(['hellfire'], pt), hr = WL.simulate(hb, 'human', c3, { iterations: 100, log: false });
    var p = 1 - Math.pow(0.74, 1 / 15), adds = hr.bySpell['x2:hellfire'].ticks + hr.bySpell['x3:hellfire'].ticks, boss = hr.bySpell.hellfire.ticks;
    T.ok(Math.abs(hr.cc.stuns / adds - p) < 4 * Math.sqrt(p * (1 - p) / (adds * 100)), 'Hellfire: each tick on each extra target stuns with 1 − 0.74^(1/15) = ' + (100 * p).toFixed(2) + '% (' + (100 * hr.cc.stuns / adds).toFixed(2) + '%)');
    T.ok(Math.abs(hr.cc.stunImmune / boss - p) < 4 * Math.sqrt(p * (1 - p) / (boss * 100)), 'the boss\'s share is counted as immune (' + (100 * hr.cc.stunImmune / boss).toFixed(2) + '%)');
    T.ok(hr.uptimePct['deb2:stun'] > 0 && hr.uptimePct['deb3:stun'] > 0 && !(hr.uptimePct.stun > 0), 'stun uptime on targets 2 and 3, none on the boss');
    var one = fight(hb, c3, 300, 3), st = of(one, 'debuff').filter(function (e) { return /^x\d:stun$/.test(e.spell); });
    T.ok(st.length > 0, 'stuns logged on the extra targets (' + st.length + ' in 300 s)');
    T.ok(of(one, 'immune', 'stun').length > 0 && st.every(function (e) { return one.uptime['deb' + e.spell.charAt(1) + ':stun'] > 0; }), 'the boss logs "immune"; stunned time on the extra targets');

    T.group('round 330: no number moves');
    // the dice of stuns and dazes are their own: a build with the talents deals what it did with chances of 0
    function zero(f) { var k1 = A.dazePct, k2 = P.stunPct; A.dazePct = [0, 0, 0, 0, 0]; P.stunPct = [0, 0]; try { return f(); } finally { A.dazePct = k1; P.stunPct = k2; } }
    var ds = shipped('destro_incin_succ'), cfg = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    var a1 = WL.simulate(ds, 'undead', cfg, { iterations: 100, log: false }), a0 = zero(function () { return WL.simulate(ds, 'undead', cfg, { iterations: 100, log: false }); });
    T.ok(a1.dps === a0.dps && a1.cc.dazes > 0 && !a0.cc, 'Destro Incin (Succ), Aftermath 5/5: the same DPS to the last digit with and without dazes (' + a1.dps.toFixed(3) + ', ' + a1.cc.dazes.toFixed(1) + ' dazes a fight)');
    var fd = shipped('demo_pact_fire'); fd.talents.pyroclasm = 2;
    var c2 = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); c2.fight.targets = 3; c2.fight.multiDot = true;
    var p1 = WL.simulate(fd, 'orc', c2, { iterations: 60, log: false }), p0 = zero(function () { return WL.simulate(fd, 'orc', c2, { iterations: 60, log: false }); });
    T.ok(p1.dps === p0.dps && p1.cc.stunImmune > 0, 'Fire Demo + Pyroclasm on 3 targets: the same DPS with and without stuns (' + p1.dps.toFixed(3) + ')');
    var dp = shipped('demo_pact_fire'), wc = shipped('demo_pact_fire'); wc.rotation = wc.rotation.concat([]).slice(); wc.rotation.splice(1, 0, 'curseOfExhaustion');
    T.eq(WL.simulate(wc, 'orc', cfg, { iterations: 60, log: false }).dps, WL.simulate(dp, 'orc', cfg, { iterations: 60, log: false }).dps, 'a build without the talent and "Curse of Exhaustion" in its priority: nothing changes');
  });
})();
