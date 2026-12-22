// Round 330e tests (the user: "i want all talents to be implemented") — your demon's health and its utility spells [A142]:
//  * Demon health: (base + 2.875 × your Stamina) × (1 + Fel Vitality); bases with the 2026-12-08 patch (+25%).
//  * fight.petDmgTaken (default 0) hurts the demon; Soul Link's share of your self-damage too. At 0 health it dies (its attacks,
//    Soul Link, Demonic Knowledge and Master Demonologist end); fight.petResummon summons it again.
//  * Demonic Energies heals the demon for 8 / 15% of your damage; Health Funnel (a priority action) heals it for your health,
//    with Improved Health Funnel's heal / cost / threat values.
//  * Voidwalker Torment / Suffering / Sacrifice (Improved Voidwalker), Felhunter Tainted Blood / Spell Lock / Devour Magic
//    (Improved Felhunter), Succubus Soothing Kiss (Improved Sayaad): each behind its own setting, off by default; they cost
//    demon mana and never change its damage.
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.fight.durationVarPct = c.fight.durationVarSec = 0;
    if (f) f(c);
    return c;
  }
  function build(k) { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); }
  function withPet(k, pet) { var b = k === 'demo_pact_succ_sb' ? WL.oldShadowDemo() : build(k);   /* round 383: with Life Taps, so the demon's mana lasts */ b.pet = pet; return b; }
  function once(b, c, seed, dur) { return WL.simulateOnce(b, 'orc', c, { seed: seed || 7, duration: dur || 180, log: true }); }
  function petDmg(r) { return Object.keys(r.bySpell).filter(function (k) { return /^pet:(melee|lashOfPain|firebolt|brand)$/.test(k); }).reduce(function (a, k) { return a + r.bySpell[k].dmg; }, 0); }
  function funnelTop(b, pct) { b.rotation = ['healthFunnel'].concat(b.rotation); b.params = Object.assign({}, b.params, { healthFunnel: { pct: pct } }); return b; }
  var SB = build('demo_pact_succ_sb'), FIRE = build('demo_pact_fire'), INC = build('destro_incin_succ') || build('demo_pact_fire');

  T.run('round 330e: data', function () {
    T.group('round 330e: data');
    var F = WL.DEFAULT_CONFIG.fight, PH = WL.DEFAULT_CONFIG.petHealth, PA = WL.DEFAULT_CONFIG.petAbilities, HF = WL.SPELLS.healthFunnel;
    T.ok(F.petDmgTaken === 0 && F.petResummon === true && F.petTaunt === false && F.petSacrificeBelow === 0 && F.petTaintedBlood === false && F.petSpellLock === false &&
      F.petDevourPerMin === 0 && F.petSoothingKiss === false, 'defaults: no damage to the demon, resummon on, every autocast off');
    T.eq(PH.perOwnerSta, 2.875, 'health from your Stamina: 2.3 × 1.25 (the 2026-12-08 patch)');
    T.eq(JSON.stringify(PH.base), JSON.stringify({ imp: 1300, succubus: 2525, voidwalker: 5057, felhunter: 2525 }), 'bases × 1.25: Imp 1300, Succubus 2525, Voidwalker 5057, Felhunter 2525 (assumed = Succubus)');
    T.ok(HF && HF.id === 11695 && HF.kind === 'channel' && HF.heal && HF.duration === 10 && HF.tickEvery === 1 && HF.healTick === 191.25 && HF.healthCost === 79 && HF.healthPerTick === 61.2 && HF.range === 20 && HF.threatPct === 50,
      'Health Funnel R7: 10 s channel, 191.25 a second (153 × 1.25, the December 2026 hotfixes; round 368c), 79 + 61.2 a second health, 20 yd, reduced threat');
    // 2026-12-13 (user: "yes do those changes"): the December 2026 hotfixes, "Healthstones, Mend Pet, Health Funnel, food, absorbs
    // and item heals +25%": Health Funnel's heal and the Sacrifice shield × 1.25; Health Funnel's health cost unchanged.
    // Round 368c (the game data, build 1.60.1.71542): the +25% is already in Health Funnel's 191.25 (153 × 1.25); Sacrifice at level 60
    // is 1930.6 (1943 was the level-62 value), × 1.25 kept; Health Funnel costs 61.2 a second (was 61).
    T.eq(HF.healTick, 153 * 1.25, 'hotfix: Health Funnel heals 153 × 1.25 = 191.25 a second (round 368c; was 191 × 1.25)');
    T.eq(PA.sacrifice.absorb, 1930.6 * 1.25, 'hotfix: the Sacrifice shield absorbs 1930.6 × 1.25 = 2413.25 (round 368c; was 1943 × 1.25)');
    T.ok(HF.healthCost === 79 && HF.healthPerTick === 61.2, 'Health Funnel costs 79 + 61.2 a second (round 368c: the game data)');
    T.ok(/Gives 191 health/.test(WL.SPELL_TEXT[11695]) && /absorb 2413 damage/.test(WL.SPELL_TEXT[19443]), 'hotfix: the tooltips show 191 and 2413 (round 368c; were 239 and 2429)');
    T.ok(WL.SPELL_TEXT && WL.SPELL_TEXT[11695], 'Health Funnel has a tooltip');
    T.ok(PA.torment.cost === 145 && PA.torment.cd === 5 && PA.torment.threat === 600 && PA.suffering.cost === 600 && PA.suffering.cd === 120, 'Torment 145 mana / 5 s / 600 threat, Suffering 600 mana / 2 min');
    T.ok(PA.sacrifice.absorb === 2413.25 && PA.sacrifice.duration === 30, 'Sacrifice: 2413.25 absorbed for 30 s (round 368c)');
    T.ok(PA.spellLock.cost === 200 && PA.spellLock.cd === 30 && PA.devourMagic.cost === 215 && PA.devourMagic.cd === 8 && PA.devourMagic.heal === 619 && PA.taintedBlood.cost === 170, 'Felhunter: Spell Lock 200 / 30 s, Devour Magic 215 / 8 s heals 619, Tainted Blood 170');
    T.ok(PA.soothingKiss.cost === 100 && PA.soothingKiss.cd === 4 && PA.soothingKiss.threat === -167, 'Soothing Kiss 100 mana / 4 s / −167 threat (round 368c; was −165)');
    var tv = function (k, f, n) { var b = { talents: {} }; b.talents[k] = n; return WL.talentValue(b, k, f); };
    T.ok(tv('improvedHealthFunnel', 'healPct', 2) === 40 && tv('improvedHealthFunnel', 'costRedPct', 2) === 30 && tv('improvedHealthFunnel', 'threatRedPct', 2) === 100, 'Improved Health Funnel 2/2: +40% heal, −30% cost, −100% threat');
    T.ok(tv('improvedVoidwalker', 'effectPct', 3) === 30 && tv('improvedFelhunter', 'effectPct', 3) === 30 && tv('improvedFelhunter', 'spellLockCdRed', 3) === 6, 'Improved Voidwalker / Felhunter 3/3: +30%, Spell Lock −6 s');
    T.ok(tv('felVitality', 'healthPct', 3) === 15 && tv('improvedSayaad', 'kissPct', 3) === 30 && tv('demonicEnergies', 'healPct', 2) === 15, 'Fel Vitality +15% health, Improved Sayaad Soothing Kiss +30%, Demonic Energies 15% heal');
  });

  T.run('round 330e: demon health', function () {
    T.group('round 330e: maximum health');
    var c = det(), st = WL.computeStats(SB, 'orc', c), fv = WL.talentValue(SB, 'felVitality', 'healthPct');
    T.near(WL.petMaxHealth(c, 'succubus', st, SB), (2525 + 2.875 * st.sta) * (1 + fv / 100), 1e-6, 'Succubus: (2525 + 2.875 × ' + Math.round(st.sta) + ' Stamina) × (1 + Fel Vitality ' + fv + '%)');
    var noFv = JSON.parse(JSON.stringify(SB)); delete noFv.talents.felVitality;
    T.near(WL.petMaxHealth(c, 'voidwalker', st, noFv), 5057 + 2.875 * st.sta, 1e-6, 'Voidwalker without Fel Vitality');
    var r = once(SB, det());
    T.near(r.petHealth.max, WL.petMaxHealth(det(), 'succubus', r.stats || st, SB), 1, 'a fight starts with the demon at its maximum');
    T.eq(r.petHealth.deaths, 0, 'default: the demon never dies');
  });

  T.run('round 330e: defaults leave DPS unchanged', function () {
    T.group('round 330e: neutral settings');
    [['succubus', { petSoothingKiss: true }], ['felhunter', { petTaintedBlood: true, petSpellLock: true, petDevourPerMin: 3 }], ['voidwalker', { petTaunt: true }]].forEach(function (p) {
      var b = withPet('demo_pact_succ_sb', p[0]), a = once(b, det()), u = once(b, det(function (c) { Object.assign(c.fight, p[1]); }));
      T.eq(u.dps, a.dps, p[0] + ': its utility spells on change no damage (same seed): ' + a.dps.toFixed(3));
      T.eq(petDmg(u), petDmg(a), p[0] + ': its own damage the same');
    });
    var r0 = once(FIRE, det()), r1 = once(FIRE, det(function (c) { c.fight.petResummon = false; }));
    T.eq(r1.dps, r0.dps, 'resummon off without damage to the demon: same DPS');
  });

  T.run('round 330e: damage, death and resummon', function () {
    T.group('round 330e: death');
    var c = det(function (x) { x.fight.petDmgTaken = 300; }), r = once(SB, c), r0 = once(SB, det());
    T.ok(r.petHealth.deaths >= 1 && r.petHealth.firstDeath > 0, 'at 300 a second the Succubus dies (' + r.petHealth.deaths + ' times, first at ' + (r.petHealth.firstDeath || 0).toFixed(1) + ' s)');
    T.ok(r.log.some(function (e) { return e.type === 'petDeath'; }) && r.log.some(function (e) { return e.type === 'cast' && e.spell === 'summon:succubus' && e.resummon; }), 'the log has the death and the new summon');
    T.ok(r.petHealth.resummons >= 1 && r.petHealth.resummons <= r.petHealth.deaths, 'summoned again: ' + r.petHealth.resummons);
    T.ok(r.dps < r0.dps && petDmg(r) < petDmg(r0), 'less damage: ' + r.dps.toFixed(1) + ' < ' + r0.dps.toFixed(1));
    var rn = once(SB, det(function (x) { x.fight.petDmgTaken = 300; x.fight.petResummon = false; }));
    T.ok(rn.petHealth.deaths === 1 && rn.petHealth.resummons === 0, 'resummon off: it dies once and stays dead');
    var d = rn.petHealth.firstDeath, late = rn.log.filter(function (e) { return e.t > d + 0.01 && /^pet:(melee|lashOfPain)$/.test(e.spell); });
    T.eq(late.length, 0, 'no demon attack after its death');
    T.ok(rn.petHealth.deadTime > 0 && Math.abs(rn.petHealth.deadTime - (rn.duration - d)) < 0.01, 'dead for the rest of the fight: ' + rn.petHealth.deadTime.toFixed(1) + ' s');
    T.ok(r.log.some(function (e) { return e.petHp != null; }), 'the log carries the demon\'s health once it is hurt (graph)');
    T.group('round 330e: Soul Link and Demonic Energies');
    var hb = build('demo_pact_fire');
    T.ok(r0.petHealth.link >= 0 && r0.petHealth.energies >= 0, 'Soul Link share and Demonic Energies heal tracked');
    if (hb.talents.demonicEnergies) {
      var re = once(hb, det(function (x) { x.fight.petDmgTaken = 50; })), noDe = JSON.parse(JSON.stringify(hb)); delete noDe.talents.demonicEnergies; noDe.rotation = noDe.rotation.filter(function (a) { return a !== 'lifeTapPet'; });
      var rx = once(noDe, det(function (x) { x.fight.petDmgTaken = 50; }));
      T.ok(re.petHealth.energies > 0 && rx.petHealth.energies === 0, 'Demonic Energies heals the demon (' + Math.round(re.petHealth.energies) + '), nothing without it');
      T.ok(re.petHealth.min > rx.petHealth.min, 'with it the demon stays healthier: lowest ' + Math.round(re.petHealth.min) + ' vs ' + Math.round(rx.petHealth.min));
    }
  });

  T.run('round 330e: Health Funnel', function () {
    T.group('round 330e: Health Funnel');
    var b = funnelTop(build('demo_pact_fire'), 60), c = det(function (x) { x.fight.petDmgTaken = 150; });
    T.eq(WL.validateBuild(b).filter(function (e) { return /Health Funnel/.test(e); }).length, 0, 'the action is valid with a demon');
    var nb = funnelTop(build('demo_pact_fire'), 60); nb.pet = null;
    T.ok(WL.validateBuild(nb).some(function (e) { return /Health Funnel/.test(e); }), 'without a demon it is an error');
    var r = once(b, c), hf = r.bySpell.healthFunnel, heals = r.log.filter(function (e) { return e.type === 'petHeal' && e.spell === 'healthFunnel'; });
    T.ok(hf && hf.casts >= 1 && heals.length >= 1, 'cast when the demon is below 60%: ' + (hf ? hf.casts : 0) + ' casts, ' + heals.length + ' ticks');
    var ihf = WL.talentValue(b, 'improvedHealthFunnel', 'healPct'), ihc = WL.talentValue(b, 'improvedHealthFunnel', 'costRedPct');
    T.ok(heals.every(function (e) { return e.heal <= Math.round(191.25 * (1 + ihf / 100)) && e.health === Math.round(61.2 * (1 - ihc / 100)); }), 'a tick heals up to 191.25 × ' + (1 + ihf / 100) + ' for 61.2 × ' + (1 - ihc / 100) + ' health');
    T.ok(r.health.funnel > 0 && r.petHealth.funnel > 0, 'your health paid (' + Math.round(r.health.funnel) + '), the demon healed (' + Math.round(r.petHealth.funnel) + ')');
    var b2 = funnelTop(build('demo_pact_fire'), 60); b2.talents.improvedHealthFunnel = 2; delete b2.talents.decimation;
    var r2 = once(b2, c), h2 = r2.log.filter(function (e) { return e.type === 'petHeal' && e.spell === 'healthFunnel'; });
    T.ok(h2.length && h2.some(function (e) { return e.heal === Math.round(191.25 * 1.4); }) && h2.every(function (e) { return e.health === Math.round(61.2 * 0.7); }), 'Improved Health Funnel 2/2: 268 a tick for 43 health (round 368c; was 334)');
    T.ok(r2.bySpell.healthFunnel.threat === 0, 'and no threat');
    var rf = once(funnelTop(build('demo_pact_fire'), 100), det());
    T.ok(!rf.bySpell.healthFunnel || rf.bySpell.healthFunnel.casts === 0, 'never cast on a demon at full health');
    T.eq(WL.condText({ t: 'petHp', op: '<', v: 40 }), 'demon health % < 40', 'the condition reads "demon health %"');
    T.eq(WL.condErrors({ t: 'petHp', op: '<', v: 40 }, b, 'x').length, 0, 'the condition is valid');
    var ex = WL.explainSpell(b, 'orc', det(), 'healthFunnel');
    T.ok(ex && ex.steps.length >= 3 && ex.values.heal > 0, 'Show the maths explains Health Funnel');
    T.ok(ex.notes.some(function (n) { return /191\.25 a second is the old 153 × 1\.25/.test(n); }), 'Show the maths names the December 2026 hotfix (153 × 1.25, round 368c)');   // 2026-12-13
  });

  T.run('round 330e: Voidwalker', function () {
    T.group('round 330e: Voidwalker');
    var b = withPet('demo_pact_succ_sb', 'voidwalker'), ivw = 1 + WL.talentValue(b, 'improvedVoidwalker', 'effectPct') / 100;
    var r = once(b, det(function (x) { x.fight.petTaunt = true; }));
    T.ok(r.bySpell['pet:torment'] && r.bySpell['pet:torment'].casts >= 10 && r.bySpell['pet:suffering'] && r.bySpell['pet:suffering'].casts >= 1, 'Torment and Suffering cast: ' + (r.bySpell['pet:torment'] || {}).casts + ' / ' + (r.bySpell['pet:suffering'] || {}).casts);
    var tl = r.log.filter(function (e) { return e.spell === 'pet:torment'; });
    T.ok(tl.every(function (e, i) { return !i || e.t - tl[i - 1].t >= 5 - 1e-6; }), 'Torment at most every 5 s');
    T.ok(tl.length && tl[0].threat === Math.round(600 * ivw), 'Torment threat 600 × ' + ivw);
    var s = once(b, det(function (x) { x.fight.petDmgTaken = 250; x.fight.petSacrificeBelow = 20; x.fight.hitEvery = 2; }));
    T.ok(s.petHealth.sacrifices >= 1 && s.petHealth.deaths === 0, 'Sacrifice below 20%: ' + s.petHealth.sacrifices + ' times, no death counted');
    T.ok(s.petHealth.pushShielded > 0, 'the shield stops pushback (' + s.petHealth.pushShielded + ')');
    var sac = s.log.filter(function (e) { return e.spell === 'pet:sacrifice'; })[0];
    T.ok(sac && sac.absorb === Math.round(2413.25 * ivw), 'shield 2413.25 × ' + ivw + ' (round 368c)');
  });

  T.run('round 330e: Felhunter and Succubus', function () {
    T.group('round 330e: Felhunter');
    var b = withPet('demo_pact_succ_sb', 'felhunter'), red = WL.talentValue(b, 'improvedFelhunter', 'spellLockCdRed');
    var r = once(b, det(function (x) { x.fight.petSpellLock = true; x.fight.petTaintedBlood = true; x.fight.petDevourPerMin = 4; x.fight.petDmgTaken = 60; }), 7, 180);
    var sl = r.log.filter(function (e) { return e.spell === 'pet:spellLock'; });
    T.ok(sl.length >= 2 && sl.every(function (e, i) { return !i || e.t - sl[i - 1].t >= 30 - red - 1e-6; }), 'Spell Lock every ' + (30 - red) + ' s or later: ' + sl.length + ' casts');
    T.ok(r.bySpell['pet:taintedBlood'] && r.bySpell['pet:taintedBlood'].casts >= 3, 'Tainted Blood kept up: ' + (r.bySpell['pet:taintedBlood'] || {}).casts);
    T.ok(r.bySpell['pet:devourMagic'] && r.bySpell['pet:devourMagic'].casts >= 1 && r.petHealth.devour > 0, 'Devour Magic heals the Felhunter: ' + Math.round(r.petHealth.devour));
    T.group('round 330e: Succubus');
    var k = once(SB, det(function (x) { x.fight.petSoothingKiss = true; })), k0 = once(SB, det());
    T.ok(k.bySpell['pet:soothingKiss'] && k.bySpell['pet:soothingKiss'].casts >= 20, 'Soothing Kiss every 4 s: ' + (k.bySpell['pet:soothingKiss'] || {}).casts);
    T.ok(k.petHealth.threat < k0.petHealth.threat, 'it lowers her threat: ' + Math.round(k.petHealth.threat) + ' < ' + Math.round(k0.petHealth.threat));
  });

  T.run('round 330e: settings codes and APL', function () {
    T.group('round 330e: settings codes');
    if (WL.applySettings) {
      var c = det(function (x) { x.fight.petDmgTaken = 200; x.fight.petTaunt = true; }), snap = WL.settingsSnapshot(det());
      ['petDmgTaken', 'petResummon', 'petTaunt', 'petSacrificeBelow', 'petTaintedBlood', 'petSpellLock', 'petDevourPerMin', 'petSoothingKiss'].forEach(function (k) { delete snap.fight[k]; });
      WL.applySettings(c, snap);
      T.ok(c.fight.petDmgTaken === 0 && c.fight.petTaunt === false && c.fight.petResummon === true, 'a code from before the demon settings gets their defaults');
      var c2 = det(), s2 = WL.settingsSnapshot(det(function (x) { x.fight.petDmgTaken = 120; x.fight.petSpellLock = true; }));
      WL.applySettings(c2, s2);
      T.ok(c2.fight.petDmgTaken === 120 && c2.fight.petSpellLock === true, 'a new code carries them');
    }
    T.group('round 330e: APL');
    if (WL.aplExport && WL.aplImport) {
      var b = funnelTop(build('demo_pact_fire'), 40), txt = WL.aplExport(b, det()).json.replace(/\s+/g, '');
      T.ok(/11695/.test(txt) && txt.indexOf('"currentHealthPercent":{"sourceUnit":{"type":"Pet"') >= 0, 'export: Health Funnel with the demon\'s health % as its condition');
      var row = { action: { condition: { cmp: { op: 'OpLt', lhs: { currentHealthPercent: { sourceUnit: { type: 'Pet', owner: { type: 'Self' } } } }, rhs: { const: { val: '30%' } } } }, channelSpell: { spellId: { spellId: 11695 } } } };
      var im = WL.aplImport(JSON.stringify({ type: 'TypeAPL', priorityList: [row, { action: { castSpell: { spellId: { spellId: 25307 } } } }] }), det());
      T.ok(im && im.lines && im.lines[0].spell === 'healthFunnel' && im.lines[0].when && im.lines[0].when.t === 'petHp' && im.lines[0].when.v === 30, 'import: the pet\'s health % → the petHp condition');
    }
  });
})();
