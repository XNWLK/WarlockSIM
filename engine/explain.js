// "Show the maths" (round 138, user): how one damage source of a build is calculated, step by step, with the build's own
// stats and the current settings. It repeats the engine's formulas (engine/spelltable.js, engine/sim.js) in words; the
// tests compare every result here with the engine's own value, so the two cannot drift apart unnoticed.
//   WL.explainSpell(build, raceKey, cfg, key[, stats, table]) → { title, steps: [{ label, calc, result }], notes: [text],
//                                                                 values: { … numbers for the tests … } } or null
//   key = a damage row of a result (r.bySpell): a spell key, 'x2:…' / 'x3:…' (extra target), 'pet:…', 'item:…',
//         'touchOfTheGrave', 'baneOfHavoc', 'lifeTap'.
// Not part of the simulation: nothing here changes a number.
window.WL = window.WL || {};

(function () {
  function f(x, d) { return Number(x).toLocaleString('en-US', { maximumFractionDigits: d == null ? 1 : d }); }
  function x2(m) { return '× ' + m.toFixed(2); }
  function clean(s) { return String(s).replace(/\s*\[A\d+\]/g, '').replace(/ \(\d+% of level 60\)/, '').replace(/^Base \(L60 Warlock\)$/, 'base').replace(/^Gear$/, 'gear').replace(/ offset$/, ''); }
  function sources(stats, stat) { return stats.breakdown.filter(function (e) { return e.stat === stat; }); }
  function sumText(list, d) { return list.map(function (e, i) { return (i ? (e.value < 0 ? '− ' : '+ ') : (e.value < 0 ? '−' : '')) + f(Math.abs(e.value), d) + ' ' + clean(e.source); }).join(' '); }
  function coeOn(cfg) { return !!((cfg.options && cfg.options.useCurseOfElements) || (cfg.debuffs && cfg.debuffs.coeOther && cfg.debuffs.coeOther.on)); }
  function activeBuff(cfg, field) { return WL.activeBuffs(cfg).filter(function (b) { return b[field]; })[0] || null; }

  WL.explainSpell = function (build, raceKey, cfg, key, stats, table) {
    cfg = WL.cfgFor(build, cfg);   // round 211: Pre-BiS gear per build
    stats = stats || WL.computeStats(build, raceKey, cfg);
    table = table || WL.buildSpellTable(build, stats, cfg);
    var SPELLS = WL.spellsFor(cfg, build), cb = cfg.combat, race = WL.RACES[raceKey];
    var tv = function (k, fld) { return WL.talentValue(build, k, fld); };
    var xt = /^x(\d):(.+)$/.exec(key), bk = xt ? xt[2] : key, extra = !!xt;
    var steps = [], notes = [], values = {};
    function step(label, calc, result) { steps.push({ label: label, calc: calc, result: result == null ? '' : result }); }
    var coe = 1 + SPELLS.curseOfElements.dmgTakenPct / 100, hasCoe = coeOn(cfg);
    var PI = activeBuff(cfg, 'spellDmgPct');
    var auraOf = function (school) { return sources(stats, school + 'DmgPct').concat(sources(stats, 'allDmgPct')); };
    var auraText = function (list) { return list.map(function (e) { return (1 + e.value / 100).toFixed(2) + ' ' + clean(e.source); }).join(' × '); };
    var auraMult = function (list) { return list.reduce(function (a, e) { return a * (1 + e.value / 100); }, 1); };
    var critNote = function () { return 'Every hit and tick rolls its own crit.'; };
    // Round 331 [A146]: range and Your distance to the boss (engine/spelltable.js e.reach, engine/sim.js inRange)
    var DIST = WL.fightDistance(cfg);
    function distText(reach) {
      return DIST > 0 ? (reach >= DIST - 1e-9 ? ' At your distance of ' + f(DIST) + ' yd (Fight & pets) it reaches the boss.' : ' Your distance to the boss is ' + f(DIST) + ' yd (Fight & pets): out of reach, it is never ' + (bk.indexOf('item:') === 0 ? 'used.' : 'cast — the priority goes on to the next action.')) : '';
    }
    function rangeNote() {
      var s0 = SPELLS[bk], e0 = table[bk]; if (!s0 || !e0) return '';
      var pct = s0.tree === 'destruction' ? tv('destructiveReach', 'rangePct') : s0.tree === 'affliction' ? tv('grimReach', 'rangePct') : 0;
      var talent = pct ? ' (' + s0.range + ' yd + ' + pct + '% ' + (s0.tree === 'destruction' ? 'Destructive Reach' : 'Grim Reach') + ')' : '';
      var what = !e0.range ? (e0.radius ? 'Hits what is within ' + e0.radius + ' yd around you' : '') :
        e0.radius ? 'Range ' + f(e0.range, 2) + ' yd' + talent + ' to the centre, ' + e0.radius + ' yd radius: it reaches a target up to ' + f(e0.reach, 2) + ' yd away' :
        'Range ' + f(e0.range, 2) + ' yd' + talent + (bk === 'healthFunnel' ? ' to your demon, which stands at the boss' : '');
      return what ? what + '.' + distText(e0.reach) : '';
    }

    // ---------- your demon ----------
    function petMultParts(school, withCoe) {
      var p = [];
      if (tv('unholyPower')) p.push([1 + tv('unholyPower', 'petDmgPct') / 100, 'Unholy Power']);
      if (stats.mult.all !== 1) p.push([stats.mult.all, 'Soul Link']);
      var cmd = race.racials.filter(function (r) { return r.effect === 'petDmgPct'; })[0]; if (cmd) p.push([1 + cmd.value / 100, cmd.name]);   // Orc [A100]
      if (((build.pet === 'succubus' && school === 'shadow') || (build.pet === 'imp' && school === 'fire')) && tv('masterDemonologist')) p.push([1 + tv('masterDemonologist', 'schoolPct') / 100, 'Master Demonologist']);
      if (withCoe && school !== 'physical' && hasCoe) p.push([coe, 'Curse of the Elements']);
      return p;
    }
    var partsText = function (p) { return p.map(function (q) { return q[0].toFixed(2) + ' ' + q[1]; }).join(' × '); };
    var partsMult = function (p) { return p.reduce(function (a, q) { return a * q[0]; }, 1); };
    // Round 244: your school total — generic + the better of Shadow / Fire (cfg.petSchoolSp) [A26]
    var petSchool = cfg.petSchoolSp === false ? 0 : Math.max(stats.schoolSp.shadow || 0, stats.schoolSp.fire || 0), ownerSp = stats.sp + petSchool;
    function petSpStep() {
      var pct = cfg.petSpPct != null ? cfg.petSpPct : 100, sp = ownerSp * pct / 100 + (stats.dkSp || 0);
      step('Demon\'s spell power', pct + '% of your ' + f(ownerSp) + ' spell power' + (petSchool ? ' (' + f(stats.sp) + ' + ' + f(petSchool) + ' of your better school)' : '') + (stats.dkSp ? ' + ' + stats.dkSp + ' Demonic Knowledge' : ''), f(sp));
      return sp;
    }
    // Round 244: the demon's crit (cfg.petCrit): live = its own + your gear's "+X% crit"; fromOwner = your spell crit [A95]
    var PCR = cfg.petCrit || { fromOwner: true, ownMeleePct: 0, ownSpellPct: 0 };
    function petCritOf(melee) { return PCR.fromOwner ? stats.critPct : (melee ? PCR.ownMeleePct : PCR.ownSpellPct) + (stats.gearCritPct || 0); }
    function petCritText(melee) { return PCR.fromOwner ? 'your spell crit ' + f(stats.critPct, 2) + '%' : 'its own ' + (melee ? PCR.ownMeleePct : PCR.ownSpellPct) + '% + your gear\'s crit ' + f(stats.gearCritPct || 0, 2) + '%'; }
    if (bk.indexOf('pet:') === 0) {
      var pk = bk.slice(4), pc = build.pet && cfg.pets[build.pet];
      if (!pc) return null;
      if (pc.spell && pc.spell.key === pk) {
        var ps = pc.spell, psp = petSpStep(), sayaad = pk === 'lashOfPain' ? tv('improvedSayaad', 'lashPct') : 0, impImp = pk === 'firebolt' ? tv('improvedImp', 'firebolt') : 0;
        var pbase = ps.base * (1 + sayaad / 100) + ps.coef * psp;
        step('Base hit', (sayaad ? ps.base + ' × ' + (1 + sayaad / 100).toFixed(2) + ' Improved Sayaad' : ps.base) + ' + ' + ps.coef + ' × ' + f(psp), f(pbase));
        var pp = petMultParts(ps.school, false);
        if (impImp) pp.unshift([1 + impImp / 100, 'Improved Imp']);
        var pv = pbase * partsMult(pp);
        if (pp.length) step('Demon\'s damage bonuses (each multiplies)', partsText(pp), f(pv));
        values.hit = pv;
        if (hasCoe) { step('With Curse of the Elements on the boss', f(pv) + ' ' + x2(coe), f(pv * coe)); values.onBoss = pv * coe; }
        step('A crit', petCritText(false) + ' = ' + f(petCritOf(false), 2) + '%, deals × ' + cb.critMultiplier, f((values.onBoss || pv) * cb.critMultiplier));   // round 244
        // Round 359 (2026-12-15, a public combat-log study, EV-0302; Xn: "yes") [A152]: the cast follows your Berserking and the world buff; round 401: and your haste.
        var psm = stats.speedMult || 1, psh = 1 + stats.hastePct / 100;
        notes.push('It misses with your miss chance (' + f(100 - stats.hitPct) + '%). ' + (ps.cast ? ps.cast + ' s cast' + (psh !== 1 ? ' ÷ ' + f(psh, 3) + ' your haste' : '') + (psm !== 1 ? ' ÷ ' + psm.toFixed(2) + ' world buff' : '') + (psh * psm !== 1 ? ' = ' + f(ps.cast / psh / psm, 2) + ' s' : '') + '; your Berserking (Troll) shortens it more while up. Your demon picks its next spell only every ' + WL.PET_STEP_S + ' s, so this one goes out every ' + f(WL.petStepAt(ps.cast / psh / psm), 2) + ' s' : 'Instant, ' + ps.cd + ' s cooldown (every ' + f(WL.petStepAt(ps.cd), 2) + ' s: your demon picks its next spell only every ' + WL.PET_STEP_S + ' s)') + ', ' + ps.cost + ' mana of the demon\'s own.');
        notes.push('The demon\'s spell power follows yours as it is at that moment: a Spellblasting potion or Blood Fury raises it.');
        var drgP = WL.activeConsumables(cfg).filter(function (c) { return c.guardian; })[0];   // round 332 [A147]
        if (drgP && ps.school === 'fire') { values.fbPerStack = drgP.guardian.flameBuffet.perStack * ps.coef; notes.push(drgP.name + ' (on): each Flame Buffet stack on the boss adds ' + f(values.fbPerStack) + ' (' + drgP.guardian.flameBuffet.perStack + ' × ' + ps.coef + ') to every hit, after the demon\'s bonuses and before Curse of the Elements, resists and the crit.'); }
        return { title: ps.name, steps: steps, notes: notes, values: values };
      }
      if (pk === 'melee' && pc.melee) {
        var m = pc.melee, tbm = cb.petMelee;
        var spellHit = Math.max(0, stats.hitPctUncapped - cb.baseHitPct), petHit = WL.petMeleeHit(stats, cb);
        var miss = Math.max(0, tbm.missPct - petHit);
        var critCh = Math.max(0, (m.critPct || 0) + (m.inheritSpellCrit ? petCritOf(true) : 0) - tbm.critSuppressionPct);   // round 244: the demon's crit
        var ap = m.apPerSp * ownerSp, dps = m.baseDps + ap / m.apPerDps, half = m.dmgPct != null ? m.dmgPct / 100 : 1, armor = WL.bossArmor(cfg), red = WL.armorReduction(cfg);
        step('Attack power from you', f(ownerSp) + ' spell power ÷ 6', f(ap));
        step('Damage per second', m.baseDps + ' base + ' + f(ap) + ' ÷ ' + m.apPerDps, f(dps, 2));
        step('Boss armor', f(cb.bossArmor, 0) + ' − armor debuffs = ' + f(armor, 0) + '; ' + f(armor, 0) + ' ÷ (' + f(armor, 0) + ' + 5,500)', f(red * 100, 2) + '% less');
        var mp = petMultParts('physical', false); if (half !== 1) mp.push([half, 'its melee is halved']);   // round 244: the Voidwalker [A46]
        var sw = dps * m.swing * (1 - red) * partsMult(mp);
        step('One normal swing', f(dps, 2) + ' × ' + m.swing + ' s × (1 − ' + f(red, 4) + ')' + (mp.length ? ' × ' + partsText(mp) : ''), f(sw));
        values.swing = sw; values.miss = miss; values.crit = critCh;
        step('Her melee hit', '8/17 of your spell hit ' + f(spellHit) + '% (above the ' + cb.baseHitPct + '% base)', f(petHit, 2) + '%');
        step('Miss', tbm.missPct + '% − ' + f(petHit, 2) + '%, not below 0', f(miss, 2) + '%');
        step('Dodge', '', tbm.dodgePct + '%');
        step('Glancing blow', 'deals ' + tbm.glanceDmgPct + '% damage, cannot crit', tbm.glancePct + '% → ' + f(sw * tbm.glanceDmgPct / 100));
        step('Crit', (m.critPct ? m.critPct + '% own + ' : '') + (m.inheritSpellCrit ? petCritText(true) : '') + ' − ' + tbm.critSuppressionPct + '%; deals × 2', f(critCh, 2) + '% → ' + f(sw * 2));
        step('Normal hit', 'the rest', f(Math.max(0, 100 - miss - tbm.dodgePct - tbm.glancePct - critCh), 2) + '% → ' + f(sw));
        notes.push('Master Demonologist and Curse of the Elements do not apply to melee. ' + (PCR.fromOwner ? 'Her crit is your spell crit (the same as for her spells, without spell-specific talents such as Malevolence)' : 'Her crit is her own ' + PCR.ownMeleePct + '% plus your gear\'s crit (as live; your Intellect, buffs and consumables do not count)') + ', less 4.8% against a level-63 boss.');
        // Round 359 (2026-12-15, a public combat-log study, EV-0302; Xn: "yes") [A152]: the swing interval; a swing's damage stays the same. Round 401: your haste too, without the Spellstone's.
        var msm = stats.speedMult || 1, msh = 1 + stats.attackHastePct / 100;
        notes.push('A swing every ' + m.swing + ' s' + (msh !== 1 ? ' ÷ ' + f(msh, 3) + ' your haste' : '') + (msm !== 1 ? ' ÷ ' + msm.toFixed(2) + ' world buff' : '') + (msh * msm !== 1 ? ' = ' + f(m.swing / msh / msm, 2) + ' s' : '') + '; your Berserking (Troll) makes them faster while up, the Spellstone\'s spell haste does not. A faster swing deals the same damage.');
        return { title: pc.name + ' melee', steps: steps, notes: notes, values: values };
      }
      if (pk === 'brand') {
        var db = cfg.demonicBrand, bb = (db.baseMin + db.baseMax) / 2, ssp = stats.sp + (stats.schoolSp.shadow || 0), bsch = build.pet === 'imp' ? 'fire' : 'shadow';
        var bbase = bb + db.shadowSpCoef * ssp, bp = petMultParts(bsch, false), bvv = bbase * partsMult(bp);
        step('Base', bb + ' + ' + db.shadowSpCoef + ' × ' + f(ssp) + ' (your Shadow spell power)', f(bbase));
        if (bp.length) step('Demon\'s damage bonuses (each multiplies)', partsText(bp), f(bvv));
        values.hit = bvv;
        if (hasCoe) { step('With Curse of the Elements on the boss', f(bvv) + ' ' + x2(coe), f(bvv * coe)); values.onBoss = bvv * coe; }
        notes.push('A landed Searing Pain brands the boss for ' + db.duration + ' s with ' + tv('demonicBrand', 'charges') + ' charges. Every landed attack of your demon spends one charge and adds this hit (' + (bsch === 'fire' ? 'Fire' : 'Shadow') + '). It cannot miss or crit.');
        // Round 314 (a public combat-log study: Blood Fury raises a single school's spell damage by 10% too) [A32]
        notes.push('Your spell power is read at each hit: a Spellblasting potion or Blood Fury raises it, and Blood Fury multiplies the whole Shadow spell power, the Shadow-only part too.');
        var drgB = WL.activeConsumables(cfg).filter(function (c) { return c.guardian; })[0];   // round 332 [A147]
        if (drgB && bsch === 'fire') { values.fbPerStack = db.shadowSpCoef * drgB.guardian.flameBuffet.perStack * partsMult(bp); notes.push(drgB.name + ' (on): each Flame Buffet stack on the boss counts as ' + drgB.guardian.flameBuffet.perStack + ' spell power here: + ' + db.shadowSpCoef + ' × ' + drgB.guardian.flameBuffet.perStack + (bp.length ? ' × the demon\'s bonuses' : '') + ' = ' + f(values.fbPerStack, 2) + ' a stack (before Curse of the Elements). Blood Fury does not raise that part.'); }
        return { title: 'Demonic Brand', steps: steps, notes: notes, values: values };
      }
      // Round 330 [A139]: the Imp's Fire Shield on the tank (engine/sim.js tankHit)
      if (pk === 'fireShield' && build.pet === 'imp' && pc.fireShield) {
        var fsd = pc.fireShield, fsi = tv('improvedImp', 'fireShield'), fsp = petMultParts(fsd.school, false);
        if (fsi) fsp.unshift([1 + fsi / 100, 'Improved Imp']);
        var fsv = fsd.dmg * partsMult(fsp), fse = cfg.fight.tankHitEvery;
        step('Base', fsd.dmg + ' Fire damage per hit on the tank (Fire Shield, Rank 5)', f(fsd.dmg));
        if (fsp.length) step('Demon\'s damage bonuses (each multiplies)', partsText(fsp), f(fsv));
        values.hit = fsv;
        if (hasCoe) { step('With Curse of the Elements on the boss', f(fsv) + ' ' + x2(coe), f(fsv * coe)); values.onBoss = fsv * coe; }
        if (fse > 0) { step('Per second', f(values.onBoss || fsv) + ' ÷ one boss hit on the tank every ' + f(fse, 2) + ' s', f((values.onBoss || fsv) / fse, 2)); values.perSec = (values.onBoss || fsv) / fse; }
        notes.push('Only with "Imp\'s Fire Shield on the tank" on (Fight & pets): the tank is in your group and wears your Imp\'s Fire Shield. Every boss melee hit that lands on the tank deals this to the boss. Your demon\'s damage.');
        notes.push('No spell power, no hit roll, no crit. Partially resisted while the boss has Fire resistance left (before Curse of the Elements).');
        notes.push('The shield is up from the pull for ' + (fsd.duration / 60) + ' minutes; then the Imp casts it again (' + fsd.cost + ' of its mana and one ' + fsd.gcd + ' s global cooldown instead of a Firebolt). Gone with the Imp: after Demonic Sacrifice or a swap to another demon.');
        return { title: 'Fire Shield (Imp)', steps: steps, notes: notes, values: values };
      }
      return null;
    }

    // ---------- racial, items, Havoc, Life Tap ----------
    if (bk === 'touchOfTheGrave') {
      var tog = race.racials.filter(function (r) { return r.effect === 'proc'; })[0]; if (!tog) return null;
      var tb0 = stats.maxHealth * tog.maxHealthPct / 100;
      step('Damage', tog.maxHealthPct + '% of your ' + f(stats.maxHealth, 0) + ' maximum health', f(tb0));
      // Patch 2026-12-08: the heal is the hit × 1.25 (healMult) × the leech factor [A138]
      var tgHm = tog.healMult || 1, tgLf = cfg.fight.leechFactor != null && isFinite(cfg.fight.leechFactor) && cfg.fight.leechFactor >= 0 ? +cfg.fight.leechFactor : 1;
      step('Heal', f(tb0) + (tgHm !== 1 ? ' × ' + tgHm : '') + ' × leech factor ' + tgLf, f(tb0 * tgHm * tgLf));
      values.hit = tb0; values.heal = tb0 * tgHm * tgLf;
      notes.push(tog.chancePct + '% chance on every landed cast of a damaging spell (a direct spell, a DoT when it is applied, a channel when it starts; never a tick)' +
        (tog.icd ? ', then nothing for ' + tog.icd + ' s' : '') + '. It heals you for that amount' + (tgHm !== 1 ? ' × ' + tgHm + ' (' + Math.round((tgHm - 1) * 100) + '% more since the patch of 8 December 2026)' : '') +
        ' × the leech factor (' + tgLf + ', set in Fight & pets).');
      notes.push('It scales with Stamina, not with spell power. Nothing raises it: no talent, no aura, no debuff on the target, no Power Infusion. It cannot crit and is never resisted.');
      return { title: 'Touch of the Grave', steps: steps, notes: notes, values: values };
    }
    if (bk === 'baneOfHavoc') {
      step('Copy', SPELLS.baneOfHavoc.havocPct + '% of everything you deal to the other targets' + (WL.levelCopyFactor(cfg) < 1 ? ' × ' + WL.levelCopyFactor(cfg) + ' (level ' + (60 + cb.levelResist.levelDiff) + ' enemy)' : ''), 'dealt to target 2 as well');
      notes.push('Your demon\'s damage is not copied. Bane of Havoc is cast (one global cooldown) as soon as it is not up.');
      var rnv = rangeNote(); if (rnv) notes.push(rnv);   // round 331 [A146]
      return { title: 'Bane of Havoc', steps: steps, notes: notes, values: values };
    }
    // Round 332 [A147]: the Arcanite Dragonling's rows (engine/sim.js useDragonling): item:<key> = its melee,
    // item:<key>:flameBuffet / :flameBreath = its spells.
    var gm = /^item:(\w+)(?::(\w+))?$/.exec(bk), gc = gm && (cfg.consumables || {})[gm[1]];
    if (gc && gc.guardian) {
      var G = gc.guardian, gfb = G.flameBuffet, gbr = G.flameBreath, gsw = G.swing, gsp = gm[2] ? G[gm[2]] : null;
      if (gm[2] && !gsp) return null;
      var gtl = 'Used once a fight at the pull (its cooldown is 1 hour), with a 1 s global cooldown of its own (a placed time on the custom timeline holds it). It fights for ' + G.duration + ' s.';
      var gnot = 'Not your demon: no demon talents, no Command, no Demonic Brand charges; its damage is not copied by Bane of Havoc and is no threat of yours. No spell power. It crits ' + (G.swing.critPct || 0) + '% of the time (assumed: a crit was seen in the logs, its rate against a boss is not known): a swing for ' + G.swing.critMult + ' ×, a spell for ' + G.spellCritMult + ' ×.';
      if (!gsp) {
        var gred = WL.armorReduction(cfg), garm = WL.bossArmor(cfg), gone = gsw.dmg * (1 - gred);
        var gland = 100 - gsw.missPct - gsw.dodgePct, gcr = gsw.critPct || 0, gavg = gone * (gland - gsw.glancePct * (1 - gsw.glanceDmgPct / 100) + gcr * ((gsw.critMult || 2) - 1)) / 100;
        step('Swing', gsw.dmg + ' Physical before armor, one every ' + gsw.every + ' s', f(gsw.dmg));
        step('Boss armor', f(cb.bossArmor, 0) + ' − armor debuffs = ' + f(garm, 0) + '; ' + f(garm, 0) + ' ÷ (' + f(garm, 0) + ' + 5,500)', f(gred * 100, 2) + '% less');
        step('One normal swing', gsw.dmg + ' × (1 − ' + f(gred, 4) + ')', f(gone));
        step('Its attack table', gsw.missPct + '% miss, ' + gsw.dodgePct + '% dodge, ' + gsw.glancePct + '% glancing at ' + gsw.glanceDmgPct + '%, ' + gcr + '% crits at ' + gsw.critMult + ' ×, the rest hits', f(gavg) + ' a swing on average');
        values.swing = gone; values.avgSwing = gavg; values.miss = gsw.missPct; values.dodge = gsw.dodgePct; values.glance = gsw.glancePct;
        notes.push(gtl + ' It walks in: its first swing ' + G.first + ' s after the use (assumed), then every ' + gsw.every + ' s; each of its casts stops the swings, the next one ' + gsw.every + ' s after the cast ends.');
        notes.push('The attack table is the one measured for the other level-60 guardian against a level-63 boss (Book of the Dead\'s skeleton). Curse of the Elements does nothing for melee.');
        notes.push(gnot);
        return { title: gc.name + ' (melee)', steps: steps, notes: notes, values: values };
      }
      var gfb1 = gm[2] === 'flameBuffet', gamt = gfb1 ? (gsp.min + gsp.max) / 2 : gsp.dmg;
      step('Damage', gfb1 ? 'a roll between ' + gsp.min + ' and ' + gsp.max : gsp.dmg + ' Fire', f(gamt) + (gfb1 ? ' on average' : ''));
      step('Each Flame Buffet stack already on the boss', '+ ' + gfb.perStack + ' × coefficient 1 (up to ' + gfb.maxStacks + ' stacks: + ' + gfb.perStack * gfb.maxStacks + ')', f(gamt + gfb.perStack) + ' with 1 stack');
      values.hit = gamt;
      if (hasCoe) { step('With Curse of the Elements on the boss', f(gamt) + ' ' + x2(coe), f(gamt * coe)); values.onBoss = gamt * coe; }
      var gpr = WL.petResist(cfg, 'fire', hasCoe, 'dragonling');
      if (gpr.mean < 0) step('Resists', 'the boss\'s level resistance and Fire resistance' + (hasCoe ? ' after the curse' : ''), f(-gpr.mean * 100, 1) + '% lost on average');
      values.hitPct = cb.baseHitPct;
      if (G.spellCritPct) { step('Crit', G.spellCritPct + '% of the landed ones for ' + G.spellCritMult + ' × (assumed)', '× ' + f(1 + G.spellCritPct / 100 * (G.spellCritMult - 1), 3) + ' on average'); values.critPct = G.spellCritPct; }
      notes.push(gsp.cast + ' s cast. ' + (gfb1 ? 'The first one starts ' + gsp.firstMin + '–' + gsp.firstMax + ' s after the use, then ' + gsp.waitMin + '–' + gsp.waitMax + ' s after each cast ends (even spread).'
        : 'The first one starts ' + gsp.firstMin + '–' + gsp.firstMax + ' s after the use, then ' + gsp.waitMin + '–' + gsp.waitMax + ' s after each cast ends (even spread; most fights see one). With Flame Buffet due as well, Flame Buffet goes first and Flame Breath starts ' + gsp.afterBuffet + ' s after it.') +
        ' A cast that would end after the dragonling has gone never lands.');
      notes.push('Hits with a level-60 creature\'s ' + cb.baseHitPct + '% against the boss (none of your hit). Partially resisted like your demon\'s spells; Curse of the Elements adds ' + SPELLS.curseOfElements.dmgTakenPct + '% and lowers the resistance.');
      if (gfb1) notes.push('Each landed Flame Buffet adds a stack on the boss (up to ' + gsp.maxStacks + '; all of them stay ' + gsp.stackS + ' s from the last one, also after the dragonling has gone). A stack makes every Fire hit and tick on the boss deal ' + gsp.perStack +
        ' × that spell\'s coefficient more, after its own amount and before Curse of the Elements, resists and the crit: your Searing Pain +' + f(gsp.perStack * SPELLS.searingPain.coef) + ', an Immolate tick +' + f(gsp.perStack * SPELLS.immolate.tickCoef) +
        ', the Imp\'s Firebolt +' + f(gsp.perStack * ((cfg.pets && cfg.pets.imp && cfg.pets.imp.spell && cfg.pets.imp.spell.coef) || 0)) + ', Flame Buffet and Flame Breath +' + gsp.perStack + ' a stack. The Imp\'s Demonic Brand counts it as spell power (× ' + cfg.demonicBrand.shadowSpCoef + ', under the demon\'s bonuses). Hits with no coefficient (explosives, trinkets, Fire Shield) gain nothing.');
      else notes.push('Hits the boss only (adds in its cone are not counted).');
      notes.push(gnot);
      return { title: gsp.name + ' (' + gc.name + ')', steps: steps, notes: notes, values: values };
    }
    if (bk.indexOf('item:') === 0) {
      var it = (cfg.consumables || {})[bk.slice(5)]; if (!it || !it.explosive) return null;
      var ex = it.explosive, avg = (ex.min + ex.max) / 2;
      step('Damage', 'a roll between ' + ex.min + ' and ' + ex.max, f(avg) + ' on average');
      values.hit = avg;
      if (hasCoe) { step('With Curse of the Elements on the boss', f(avg) + ' ' + x2(coe), f(avg * coe)); values.onBoss = avg * coe; }
      step('A crit', 'your sheet crit, ' + f(cfg.gear.critPct, 2) + '%, deals × ' + cb.critMultiplier, f((values.onBoss || avg) * cb.critMultiplier));
      notes.push((ex.range ? 'Thrown at a spot up to ' + ex.range + ' yd away; it hits what is within ' + ex.radius + ' yd of it (reach ' + (ex.range + ex.radius) + ' yd).' : 'Explodes around you: it hits what is within ' + ex.radius + ' yd.') + distText(WL.reachOf(ex.range || 0, ex.radius || 0)));   // round 331 [A146]
      notes.push('No spell power and no talents. It misses with your miss chance (' + f(100 - stats.hitPct) + '%) and is never resisted. Thrown whenever its ' + ex.cd + ' s cooldown is ready; instant, ' + (ex.noGcd ? 'off the global cooldown (your next spell goes out at the same moment).' : 'with a 1 s global cooldown of its own.'));
      return { title: it.name, steps: steps, notes: notes, values: values };
    }
    if (bk === 'lifeTap') {
      var ilt = tv('improvedLifeTap', 'manaPct'), stp = WL.gearTapPct ? WL.gearTapPct(cfg) : 0, gain = (SPELLS.lifeTap.manaBase + stats.spi) * WL.tapMult(cfg, build);   // round 333: + Demonheart Raiment 5 [A150]
      step('Mana gained', (ilt || stp ? '(' : '') + SPELLS.lifeTap.manaBase + ' + ' + f(stats.spi) + ' Spirit' + (ilt || stp ? ') × ' + [ilt ? (1 + ilt / 100).toFixed(2) + ' Improved Life Tap' : '', stp ? (1 + stp / 100).toFixed(2) + ' Demonheart Raiment (5)' : ''].filter(Boolean).join(' × ') : ''), f(gain));
      values.mana = gain;
      step('Cost', SPELLS.lifeTap.healthCost + ' + ' + f(stats.spi) + ' Spirit health and one global cooldown', f(SPELLS.lifeTap.healthCost + stats.spi) + ' health');   // round 368 (game data 1.60.1.71542, Xn: fix): health = rank value + Spirit (was 424 flat)
      notes.push('Cast by itself whenever the next spell costs more mana than you have. It does not restart the 5-second rule, and nothing reduces its health cost.');
      // Round 330 [A141]: the health your Demon Armor gives back
      var ltDa = WL.demonArmorOf ? WL.demonArmorOf(cfg, build) : null, ltHr = cb.healthRegen;
      if (ltDa && ltHr && ltHr.tickS > 0) {
        values.demonArmorHp5 = ltDa.hp5; values.demonArmorTick = ltDa.hp5 * ltHr.tickS / 5;
        notes.push('Your Demon Armor (Fight & pets) gives health back: ' + f(WL.DEMON_ARMOR.hp5, 2) + ' health per 5 s' + (ltDa.aegis ? ' × ' + ltDa.mult.toFixed(2) + ' Demonic Aegis = ' + f(ltDa.hp5, 2) : '') +
          ', ' + f(values.demonArmorTick, 3) + ' every ' + ltHr.tickS + ' s in combat (' + (ltHr.tickS / 5).toFixed(3) + ' of it a tick). Its armor and Shadow resistance do nothing here: the boss does not hit you.');
      }
      return { title: 'Life Tap', steps: steps, notes: notes, values: values };
    }
    // Round 330e [A142]: Health Funnel heals your demon for your health (engine/sim.js startFunnel / funnelTick).
    if (bk === 'healthFunnel') {
      var hf = SPELLS.healthFunnel; if (!hf || !build.pet) return null;
      var ihH = tv('improvedHealthFunnel', 'healPct'), ihC = tv('improvedHealthFunnel', 'costRedPct'), ihT = tv('improvedHealthFunnel', 'threatRedPct');
      var hn = Math.round(hf.duration / hf.tickEvery), hTick = hf.healTick * (1 + ihH / 100), cTick = hf.healthPerTick * (1 - ihC / 100), cUp = hf.healthCost * (1 - ihC / 100);
      step('Heal to your demon each second', hf.healTick + (ihH ? ' × ' + (1 + ihH / 100).toFixed(2) + ' Improved Health Funnel' : ''), f(hTick));
      step('Your health it costs', hf.healthCost + ' when it starts + ' + hf.healthPerTick + ' each second' + (ihC ? ', × ' + (1 - ihC / 100).toFixed(2) + ' Improved Health Funnel' : ''), f(cUp) + ' + ' + f(cTick) + ' / s');
      step('A full channel (' + hf.duration + ' s)', hn + ' × ' + f(hTick) + ' healed for ' + f(cUp) + ' + ' + hn + ' × ' + f(cTick) + ' health', f(hTick * hn) + ' healed');
      values.heal = hTick; values.health = cTick;
      var demonMax = WL.petMaxHealth(cfg, build.pet, stats, build);
      // 2026-12-13 (user: "yes do those changes"): the December hotfixes made Health Funnel's heal +25% (data/spells.js healTick).
      // round 368 (game data 1.60.1.71542, Xn: fix): 191.25 = 153 × 1.25, the +25% already in the game data (was 191 × 1.25 = 238.75).
      notes.push('The heal of ' + hf.healTick + ' a second is the old 153 × 1.25: the December 2026 hotfixes made healthstones, Health Funnel, food, absorbs and item heals 25% stronger (the game data, build 1.60.1.71542). The health it costs did not change.');
      if (demonMax > 0) notes.push('Your ' + build.pet + '\'s maximum health: ' + f(demonMax, 0) + '. Without Improved Health Funnel it cannot be cast on a demon at full health.');
      notes.push('No spell power, no crit. A channel: hits push it back, it stops when your demon is full or dead, or when you could not pay the next second. Threat: half the health healed × ' + hf.threatPct + '%' + (ihT ? ' × ' + (1 - ihT / 100).toFixed(2) + ' Improved Health Funnel' : '') + '.');
      var rnf = rangeNote(); if (rnf) notes.push(rnf);   // round 331 [A146]
      return { title: hf.name, steps: steps, notes: notes, values: values };
    }

    // ---------- your own spells ----------
    var s = SPELLS[bk], e = table[bk];
    if (!s || !e) return null;
    if (s.kind === 'utility') {
      if (bk === 'curseOfElements') notes.push('No damage of its own. On the target for ' + f(s.duration / 60, 0) + ' minutes: it takes ' + s.dmgTakenPct + '% more damage from your spells, your demon\'s spells and explosives, and its resistance drops by ' + cb.coeResistReduction + '. It has to hit (' + f(100 - stats.hitPct) + '% miss).');
      else if (bk === 'curseOfExhaustion') notes.push('No damage of its own (round 330). On the target for ' + s.duration + ' s: it moves ' + s.slowPct + '% slower (50% with Amplify Curse) — nothing in the sim moves, so it changes no number. A curse: only one curse of yours per target, so it replaces your Curse of the Elements there (and that curse replaces it); Banes are not curses. ' + f(e.cost, 0) + ' mana, instant, one global cooldown; it has to hit (' + f(100 - stats.hitPct) + '% miss).');
      else return null;
      var rnu = rangeNote(); if (rnu) notes.push(rnu);   // round 331 [A146]
      return { title: s.name, steps: steps, notes: notes, values: values };
    }
    var school = s.school, schoolName = school === 'fire' ? 'Fire' : 'Shadow';
    var spSrc = sources(stats, 'sp').concat(sources(stats, school + 'Sp'));
    step('Spell power for ' + schoolName + ' spells', spSrc.length > 1 ? sumText(spSrc, 0) : '', f(e.sp));
    var auras = auraOf(school), am = auraMult(auras);
    var isb = school === 'shadow' && tv('improvedShadowBolt') ? 1 + tv('improvedShadowBolt', 'debuffPct') / 100 : 0;
    var sm = school === 'shadow' ? tv('shadowMastery', 'shadowPct') : 0;
    var agf = s.tree === 'destruction' && !s.noAgonizingFlames ? tv('agonizingFlames', 'dmgPct') : 0;
    function group(parts, total) {             // talents of one group add up
      parts = parts.filter(function (p) { return p[1]; });
      var sum = parts.reduce(function (a, p) { return a + p[1]; }, 0);
      if (Math.abs(sum / 100 - total) > 1e-9) return { text: 'talents', mult: 1 + total };   // an effect this text does not know: still the engine's number
      return { text: parts.map(function (p) { return p[0] + ' +' + p[1] + '%'; }).join(', '), mult: 1 + total, n: parts.length };
    }
    function onBoss(periodic) {                // what is normally on the boss
      var p = [];
      if (bk === 'incinerate' && !periodic) p.push([1 + s.immolateBonusPct / 100, 'Immolate on the target']);
      if (hasCoe) p.push([coe, 'Curse of the Elements']);
      if (isb) p.push([isb, 'Improved Shadow Bolt']);
      return p;
    }
    function others(periodic) {           // effects that come and go
      var o = [];
      var snf = tv('shadowAndFlame') ? 1 + tv('shadowAndFlame', 'schoolPct') / 100 : 0;
      if (snf) o.push('Shadow and Flame × ' + snf.toFixed(2) + ' for 20 s after a ' + (school === 'shadow' ? 'Conflagrate' : 'Shadowburn'));
      if (PI) o.push(PI.name + ' × ' + (1 + PI.spellDmgPct / 100).toFixed(2) + ' for ' + PI.duration + ' s');
      if (periodic && tv('wrack') && SPELLS.wrack.dotSpeedSpells.indexOf(bk) >= 0 && !extra) o.push('ticks ' + (1 + SPELLS.wrack.dotSpeedPct / 100) + ' times as often while you channel Wrack (same duration)');
      if (periodic && s.drain && tv('soulSiphon') && !extra) o.push('Soul Siphon × 1.' + ('0' + tv('soulSiphon', 'perEffectPct')).slice(-2) + ' for each of Corruption, Bane of Agony and Siphon Life on the target, at most × ' + (1 + tv('soulSiphon', 'maxPct') / 100).toFixed(2));
      var eu = race.racials.filter(function (r) { return r.effect === 'cooldown' && r.dmgPct; })[0];
      if (eu && (!periodic || s.kind === 'channel')) o.push('Eureka! gives ' + eu.dmgPct + '% more ' + (periodic ? 'for every tick that comes while it is up' : 'when the cast finishes while it is up') + ': × ' + f(1 + eu.dmgPct / 100, 2));
      return o;
    }
    var critParts = [f(stats.critPct, 2) + '% from your stats'];
    if (school === 'shadow' && !cfg.gear.critIncludesAll && tv('malevolence')) critParts.push(tv('malevolence', 'shadowCritPct') + '% Malevolence');
    if (bk === 'searingPain' && tv('agonizingFlames')) critParts.push(tv('agonizingFlames', 'spCritPct') + '% Agonizing Flames');
    if (bk === 'conflagrate' && tv('fireAndBrimstone')) critParts.push(tv('fireAndBrimstone', 'conflagCritPct') + '% Fire and Brimstone');
    var critWhy = s.tree === 'destruction' && tv('ruin') ? ' with Ruin' : WL.PANDEMIC_SPELLS.indexOf(bk) >= 0 && tv('pandemic') ? ' with Pandemic' : '';
    var critCalc = critParts.join(' + ') + (critParts.length > 1 ? ' = ' + f(e.critPct, 2) + '%' : '') + '; deals × ' + f(e.critMult, 3) + critWhy;

    if (s.base != null) {                      // a direct hit (also the first part of Immolate)
      var hyb = s.kind === 'hybrid', base = s.base + s.coef * e.sp;
      var g0 = group([['Shadow Mastery', sm], ['Agonizing Flames', agf]], e.op0);
      step(hyb ? 'Base of the initial hit' : 'Base hit', s.base + ' + ' + s.coef + ' × ' + f(e.sp), f(base));
      if (e.op0) step('Talents' + (g0.n > 1 ? ' (they add up)' : ''), g0.text, x2(g0.mult));
      if (e.ownHit) step('Aftermath' + (e.op0 ? ' (multiplies)' : ''), '+' + Math.round(100 * e.ownHit) + '%', x2(1 + e.ownHit));   // round 392
      if (auras.length) step('Auras' + (auras.length > 1 ? ' (each multiplies)' : ''), auraText(auras), '× ' + f(am, 4));
      if (e.op0 || e.ownHit || auras.length) step(hyb ? 'Initial hit before the boss\'s debuffs' : 'Hit before the boss\'s debuffs', f(base) + (e.op0 ? ' × ' + g0.mult.toFixed(2) : '') + (e.ownHit ? ' × ' + (1 + e.ownHit).toFixed(2) : '') + (auras.length ? ' × ' + f(am, 4) : ''), f(e.directDmg));
      values.direct = e.directDmg; values.directCalc = base * g0.mult * (1 + e.ownHit) * am;
      var ob = onBoss(false), dv = e.directDmg * partsMult(ob);
      if (ob.length) step('With these on the ' + (extra ? 'target' : 'boss'), partsText(ob), f(dv));
      values.directOnBoss = dv;
      step('A crit', critCalc, f(dv * e.critMult));
      step('Average hit with crits', f(dv) + ' × (1 + ' + f(e.critPct, 2) + '% × ' + f(e.critMult - 1, 3) + ')', f(dv * (1 + e.critPct / 100 * (e.critMult - 1))));
      var od = others(false); if (od.length) notes.push('Comes and goes: ' + od.join('; ') + '.');
      // Round 275 (user: "yes do it and recheck decimation points"): Decimation's damage at any boss health (public
      // evidence notes of live-realm combat logs); added as the spell lands, so the steps above do not include it.
      var dec = (WL.isShadowBolt(bk) || bk === 'searingPain') ? tv('decimation', 'dmgPct') : 0;
      if (dec) notes.push('Decimation adds ' + dec + '% to the talent group of every hit, at any boss health (added as the spell lands, not in the steps above): × ' + f((1 + e.op0 + dec / 100) / (1 + e.op0), 4) +
        '. A hit below ' + cfg.fight.executePct + '% boss health also gives the 10 s buff for Soul Fire.');
    }
    if (s.tickBase != null) {                  // ticks: a DoT, a channel, Immolate's burn
      var tbase = s.tickBase + s.tickCoef * e.sp, what = s.kind === 'hybrid' ? 'burn tick' : 'tick', once = e.ticks === 1;
      var g1 = group([['Shadow Mastery', sm], ['Agonizing Flames', agf],
        ['Improved Drains', s.drain && !s.noImprovedDrains ? tv('improvedDrains', 'dmgPct') : 0]], e.op22);
      step(once ? 'Base' : 'Base of one ' + what, s.tickBase + ' + ' + s.tickCoef + ' × ' + f(e.sp), f(tbase));
      if (e.op22) step('Talents' + (g1.n > 1 ? ' (they add up)' : ''), g1.text, x2(g1.mult));
      if (e.ownDot) step((bk === 'corruption' ? 'Improved Corruption' : 'Improved Bane of Agony') + (e.op22 ? ' (multiplies)' : ''), '+' + Math.round(100 * e.ownDot) + '%', x2(1 + e.ownDot));   // round 391
      if (auras.length && s.base == null) step('Auras' + (auras.length > 1 ? ' (each multiplies)' : ''), auraText(auras), '× ' + f(am, 4));
      if (e.op22 || e.ownDot || auras.length) step((once ? 'The hit' : 'One ' + what) + ' before the boss\'s debuffs', f(tbase) + (e.op22 ? ' × ' + g1.mult.toFixed(2) : '') + (e.ownDot ? ' × ' + (1 + e.ownDot).toFixed(2) : '') + (auras.length ? ' × ' + f(am, 4) : ''), f(e.tickDmg));
      values.tick = e.tickDmg; values.tickCalc = tbase * g1.mult * (1 + e.ownDot) * am;
      var obp = onBoss(true), tvv = e.tickDmg * partsMult(obp);
      if (obp.length) step('With these on the ' + (extra ? 'target' : 'boss'), partsText(obp), f(tvv));
      values.tickOnBoss = tvv;
      if (!once) step('All ' + e.ticks + ' ' + what + 's', f(tvv) + ' × ' + e.ticks + ', one every ' + s.tickEvery + ' s', f(tvv * e.ticks) + ' before crits');
      step('A crit', critCalc + (once ? '' : '; every tick rolls its own'), f(tvv * e.critMult));
      if (s.ramp) notes.push('The ticks ramp up: the base damage counts 50% in ticks 1–4, 100% in ticks 5–8 and 150% in ticks 9–12, the part from spell power stays the same (' + [0.5, 1, 1.5].map(function (r) { return f(tvv * (s.tickBase * r + s.tickCoef * e.sp) / tbase); }).join(' / ') + ').');
      if (bk === 'baneOfAgony' && tv('amplifyCurse')) notes.push('Amplify Curse (every 3 minutes): every tick of that Bane of Agony × ' + f(1 + tv('amplifyCurse', 'boaPct') / 100, 2) + ', after everything else (' + f(tvv) + ' → ' + f(tvv * (1 + tv('amplifyCurse', 'boaPct') / 100)) + ' for the tick above).' +
        (function () {                                                 // round 248: engine/sim.js ampHold
          var o = cfg.options || {}, pol = o.activesPolicy || 'doom', amp = o.activesAmpLeft != null ? +o.activesAmpLeft : 17;
          if ((pol !== 'doom' && pol !== 'custom') || !(amp > 0) || WL.expandGroups(build).indexOf('bane') >= 0) return '';
          return ' Blood Fury and Power Infusion wait until that Bane has ' + amp + ' s or less left, so their 15 s cover its biggest ticks.';
        })());
      if (s.aoe) notes.push('Every tick hits every target of the fight, each with its own hit, crit and resist roll.' + (s.selfDamage ? ' It also hits you for ' + f(tbase) + ' per tick (no talents, no crit; less with Molten Skin and Soul Link).' : ''));
      var op = others(true); if (op.length) notes.push((s.base != null ? 'The burn — comes and goes: ' : 'Comes and goes: ') + op.join('; ') + '.');
      notes.push('Spell power is read at every tick: a potion or Blood Fury that starts later still counts for the ticks after it.');
    }
    var castParts = [];
    if (s.kind === 'channel') castParts.push('Channelled for ' + s.duration + ' s (haste does not shorten it)');
    else if (e.cast > 0) {
      var hsm = stats.speedMult || 1, hf = (1 + stats.hastePct / 100) * hsm, redBy = s.cast - e.cast - (e.setCast || 0);   // round 379: e.setCast = a set bonus [A156]; round 359: × the world buff [A153]
      castParts.push('Cast ' + f(e.cast / hf, 2) + ' s' + (redBy > 1e-9 || e.setCast || stats.hastePct || hsm !== 1 ? ' (' + s.cast + ' s' + (redBy > 1e-9 ? ' − ' + f(redBy, 1) + ' s ' + (bk === 'corruption' ? 'Improved Corruption' : 'Bane') : '') + (e.setCast ? ' − ' + f(e.setCast, 1) + ' s set bonus' : '') + (stats.hastePct ? ', ÷ ' + (1 + stats.hastePct / 100).toFixed(2) + ' haste' : '') + (hsm !== 1 ? ', ÷ ' + hsm.toFixed(2) + ' world buff' : '') + ')' : ''));
    } else castParts.push(s.cast > 0 ? 'Instant with your talents' : 'Instant');
    castParts.push(f(e.cost, 0) + ' mana' + (e.cost < s.cost ? ' (' + s.cost + ' − Cataclysm)' : ''));
    if (e.cd) castParts.push(f(e.cd, 0) + ' s cooldown' + (e.cd < s.cd ? ' (' + s.cd + ' s − Decimation)' : ''));
    // Round 358 (2026-12-15, a public combat-log study, EV-0301; Xn: "yes") [A151]: a binary spell hits 1/6% more per point
    // of Spell Pierce beyond the target's resistance (with the curse up, as the numbers above; up to the hit cap).
    var bpR = (WL.RESIST_RULES[bk] || {}).binary && stats.pierce > 0 ? WL.effectiveResist(cfg, stats.pierce, school, hasCoe, stats.spellPen) : 0;
    var bpHit = WL.binaryPierceHit(bpR), bpTot = Math.min(cb.maxHitPct, stats.hitPct + bpHit);
    castParts.push('misses ' + f(100 - (bpHit > 0 ? bpTot : stats.hitPct)) + '% of the time' + (s.aoe ? ' (rolled for every tick and target)' : '') +
      (bpHit > 0 ? ' (' + f(100 - stats.hitPct) + '% less ' + f(bpTot - stats.hitPct, 2) + '% hit from ' + f(-bpR, 0) + ' Spell Pierce beyond the ' + (extra ? 'target' : 'boss') + '\'s resistance: a binary spell gains 1/6% hit a point)' : ''));
    notes.push(castParts.join(' · ') + '.');
    var rn = rangeNote(); if (rn) notes.push(rn);
    if (WL.levelResist(cfg) > 0 || (cb.targetResist[school] || 0) > 0 || stats.pierce > 0) {
      // Round 239 [A128]: the spell's own rule (binary / hit / tick). Round 241 [A130]: Rain of Fire's ticks (tickShare) lose a tenth.
      var rl = WL.RESIST_RULES[bk] || {}, tk = s.kind === 'dot' || (s.kind === 'channel' && !s.aoe);
      var pr = WL.spellResist(cfg, stats.pierce, school, hasCoe, stats.spellPen, bk, tk), pr0 = WL.spellResist(cfg, stats.pierce, school, false, stats.spellPen, bk, tk);
      function lost(p) { return 1 - p.landP * (1 + p.mean); }
      var how = rl.binary ? (lost(pr) > 0 ? 'fully resisted ' + f(lost(pr) * 100, 1) + '% of the time (it is binary: the whole cast lands or not).' : '')
                          : (pr.mean < 0 ? (tk || rl.tickShare ? 'each tick loses ' + f(-pr.mean * 100, 2) + '% on average (a tenth of what a direct hit loses).' : 'on average ' + f(-pr.mean * 100, 1) + '% is resisted.') : '');
      notes.push((hasCoe && lost(pr0) > 0 ? 'Before the curse is on the ' + (extra ? 'target' : 'boss') + ', ' + f(lost(pr0) * 100, 1) + '% is lost to resists on average. ' : '') +
        (how ? how.charAt(0).toUpperCase() + how.slice(1) : pr.mean > 0 ? 'Spell Pierce adds ' + f(pr.mean * 100, 2) + '% on average.' : hasCoe ? 'With the curse up nothing is resisted.' : '') +
        (pr.R < 0 && pr.mean === 0 ? (tk ? ' Ticks get no Spell Pierce bonus damage.' : rl.noBonus ? ' Rain of Fire gets no Spell Pierce bonus damage.'
          : !WL.pierceBonusOn(cfg, pr.R) ? ' Spell Pierce gives no bonus damage while its share is under 1% (' + f(-WL.fittedShare(pr.R, cb.casterLevel || 60) * 100, 2) + '%; 6 Spell Pierce at level 60).' : '') : ''));   // round 249
    }
    if (extra) notes.push('On an extra target only its own Curse of the Elements and Improved Shadow Bolt count; Wrack\'s and Soul Siphon\'s bonuses do not apply there.');
    // Round 332 [A147]: Flame Buffet's stacks (the Arcanite Dragonling, data/consumables.js) on the boss
    var drgOn = WL.activeConsumables(cfg).filter(function (c) { return c.guardian; })[0];
    if (drgOn && school === 'fire' && !extra) {
      var fbk = drgOn.guardian.flameBuffet.perStack, fbp = [];
      if (s.base != null) fbp.push((s.kind === 'hybrid' ? 'its hit +' : '+') + f(fbk * s.coef) + ' (' + fbk + ' × ' + s.coef + ')');
      if (s.tickBase != null) fbp.push((s.base != null ? 'each tick +' : 'each tick +') + f(fbk * s.tickCoef) + ' (' + fbk + ' × ' + s.tickCoef + ')');
      values.fbPerStack = s.base != null ? fbk * s.coef : fbk * s.tickCoef;
      notes.push(drgOn.name + ' (on): each Flame Buffet stack on the boss (up to ' + drgOn.guardian.flameBuffet.maxStacks + ') adds ' + fbp.join(', ') + ' a stack, after the amount above and before Curse of the Elements, resists and the crit.');
    }
    // Round 330 [A140]: Soul Harvesting with "Add dies under Drain Soul every (s)" — those casts go on a dying add.
    if (bk === 'drainSoul' && tv('soulHarvesting') && cfg.fight.soulHarvestEvery > 0) notes.push('Soul Harvesting: every ' + cfg.fight.soulHarvestEvery + ' s an add dies under your Drain Soul. Those casts cost ' + f(e.cost, 0) + ' mana and one global cooldown and deal no damage here (the add dies as the global cooldown ends); each kill gives Soul Harvest for ' + tv('soulHarvesting', 'durSec') + ' s: ' + tv('soulHarvesting', 'castRegenPct') + '% of your Spirit regeneration also while casting, and all of it +' + tv('soulHarvesting', 'regenPct') + '%.');
    // Round 330 [A144]: Pyroclasm's stun and Aftermath's daze (no damage of their own)
    if (tv('pyroclasm') && (bk === 'soulFire' || s.aoe)) notes.push('Pyroclasm: ' + (s.aoe ? 'each tick that damages a target stuns it for ' + tv('pyroclasm', 'stunS') + ' s with ' + f(100 * (1 - Math.pow(1 - tv('pyroclasm', 'stunPct') / 100, 1 / e.ticks)), 2) + '% (' + tv('pyroclasm', 'stunPct') + '% over the whole ' + s.duration + ' s)' : tv('pyroclasm', 'stunPct') + '% to stun the target for ' + tv('pyroclasm', 'stunS') + ' s') + '. The boss is immune to stuns; extra targets are stunned. No damage effect.');
    if (bk === 'conflagrate' && tv('aftermath')) notes.push('Aftermath: ' + tv('aftermath', 'dazePct') + '% to daze the target (' + tv('aftermath', 'dazeSlowPct') + '% slower for ' + tv('aftermath', 'dazeS') + ' s). No damage effect.');
    if (s.nf && e.nf && tv('nightfall')) notes.push('Under Shadow Trance (Nightfall) this build casts Rank ' + s.nf.rank + ' instead: ' + s.nf.base + ' + ' + s.nf.coef + ' × spell power, ' + f(e.nf.cost, 0) + ' mana, instant.');   // round 317
    return { title: s.name + (s.rank ? ' (Rank ' + s.rank + ')' : ''), steps: steps, notes: notes, values: values };
  };
})();
