// Round 330 tests (part a) — the user, 2026-12-09: "implement the talents that haven't been implemented yet" → "do all".
// This part: Improved Imp's Fire Shield half, and the Imp's Fire Shield itself [A139].
//  * cfg.pets.imp.fireShield: Rank 5 (11771), 13 Fire damage per landed melee hit on the tank, 165 mana, 3 min, 1.5 s GCD.
//  * fight.fireShield (off by default) + fight.tankHitEvery (3 s): the boss hits the tank every N s (first at a random
//    moment, own random stream); each hit while the Imp is out deals 13 × (1 + Improved Imp) × the demon's multipliers
//    (partial resists, no spell power, no crit) as the row 'pet:fireShield'. Up from the pull; the Imp recasts it after
//    3 min (its mana, one GCD); an Imp summoned mid-fight casts it first; gone with the Imp.
//  * Off = every number as before (no new rolls on the other streams).
//  * Settings codes from before round 330 load with the defaults; both layouts have the two settings.
(function () {
  var fireDemo = function () { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (x) { return x.key === 'demo_pact_fire'; })[0])); };
  function conf(on, every) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.fight.fireShield = on; if (every != null) c.fight.tankHitEvery = every;
    return c;
  }
  function noResist(c) { c.combat.levelResist.on = false; c.combat.targetResist.fire = 0; c.combat.targetResist.shadow = 0; return c; }
  var rows = function (r) { return Object.keys(r.bySpell).filter(function (k) { return k !== 'pet:fireShield'; }).sort(); };

  T.run('round 330: the Imp\'s Fire Shield on the tank', function () {
    T.group('round 330: data and defaults');
    var fs = WL.DEFAULT_CONFIG.pets.imp.fireShield;
    T.ok(fs && fs.id === 11771 && fs.dmg === 13 && fs.school === 'fire' && fs.cost === 165 && fs.duration === 180 && fs.gcd === 1.5,
      'Fire Shield Rank 5: 13 Fire damage, 165 mana, 3 min, 1.5 s GCD', JSON.stringify(fs));
    T.eq(WL.DEFAULT_CONFIG.fight.fireShield, false, 'Fire Shield on the tank: off by default');
    T.eq(WL.DEFAULT_CONFIG.fight.tankHitEvery, 3, 'the boss hits the tank every 3 s by default');
    T.eq([1, 2, 3].map(function (n) { return WL.talentValue({ talents: { improvedImp: n } }, 'improvedImp', 'fireShield'); }).join('/'), '10/20/30', 'Improved Imp: Fire Shield +10 / 20 / 30%');
    T.eq([1, 2, 3].map(function (n) { return WL.talentValue({ talents: { improvedImp: n } }, 'improvedImp', 'firebolt'); }).join('/'), '10/20/30', '… Firebolt +10 / 20 / 30% as before');
    T.ok(/Fire Shield spell by 10%/.test(WL.TALENT_TEXT.improvedImp[0]), 'the game text names the Fire Shield part');

    T.group('round 330: off = as before');
    var b = fireDemo(), cOff = conf(false), cPlain = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    delete cPlain.fight.fireShield; delete cPlain.fight.tankHitEvery;
    var r0 = WL.simulateOnce(b, 'orc', cOff, { seed: 33, duration: 150 }), r1 = WL.simulateOnce(b, 'orc', cPlain, { seed: 33, duration: 150 });
    T.ok(!r0.bySpell['pet:fireShield'] && !r0.fireShieldCasts, 'off: no Fire Shield row, no Fire Shield cast');
    T.eq(r0.total, r1.total, 'off: the same damage as a config without the two settings (seed 33, 150 s)');
    var cOn = conf(true);
    var r2 = WL.simulateOnce(b, 'orc', cOn, { seed: 33, duration: 150 });
    T.ok(r2.bySpell['pet:fireShield'] && r2.bySpell['pet:fireShield'].dmg > 0, 'on: a Fire Shield (Imp) row with damage');
    T.ok(rows(r2).join() === rows(r0).join() && rows(r0).every(function (k) { return r2.bySpell[k].dmg === r0.bySpell[k].dmg && r2.bySpell[k].casts === r0.bySpell[k].casts; }),
      'on, a fight shorter than the shield (150 s, no recast): every other row is exactly as with it off (own random stream)');
    T.near(r2.total - r0.total, r2.bySpell['pet:fireShield'].dmg, 1e-6, '… and the total grows by the shield\'s damage only');

    T.group('round 330: one hit');
    var c3 = noResist(conf(true)), dur = 150;
    var r3 = WL.simulateOnce(b, 'orc', c3, { seed: 5, duration: dur, log: true });
    var hits = r3.log.filter(function (e) { return e.type === 'pet' && e.spell === 'pet:fireShield'; });
    var ex = WL.explainSpell(b, 'orc', c3, 'pet:fireShield').values;
    var pm = (1 + WL.talentValue(b, 'unholyPower', 'petDmgPct') / 100) * 1.03 * (1 + WL.RACES.orc.racials.filter(function (x) { return x.effect === 'petDmgPct'; })[0].value / 100) * (1 + WL.talentValue(b, 'masterDemonologist', 'schoolPct') / 100);
    T.near(ex.hit, 13 * 1.3 * pm, 1e-9, 'Show the maths: 13 × 1.30 Improved Imp × Unholy Power × Soul Link × Command × Master Demonologist = ' + ex.hit.toFixed(2));
    T.ok(ex.onBoss > ex.hit && Math.abs(ex.onBoss / ex.hit - 1.1) < 1e-9, '… × 1.10 with Curse of the Elements on the boss = ' + ex.onBoss.toFixed(2));
    T.near(ex.perSec, ex.onBoss / 3, 1e-9, '… ÷ 3 s = ' + ex.perSec.toFixed(2) + ' a second');
    T.ok(hits.length >= Math.floor(dur / 3) && hits.length <= Math.ceil(dur / 3), 'one hit every 3 s: ' + hits.length + ' in ' + dur + ' s');
    var gaps = hits.slice(1).map(function (e, i) { return e.t - hits[i].t; });
    T.ok(gaps.every(function (g) { return Math.abs(g - 3) < 0.002; }) && hits[0].t < 3, 'evenly 3 s apart, the first within the first 3 s (' + hits[0].t + ' s)');
    T.ok(hits.every(function (e) { return Math.abs(e.dmg - ex.hit) <= 0.5 || Math.abs(e.dmg - ex.onBoss) <= 0.5; }) && hits.some(function (e) { return Math.abs(e.dmg - ex.onBoss) <= 0.5; }),
      'every logged hit is the explained value, with or without the curse up (no crit, no spread)', hits.map(function (e) { return e.dmg; }).join(','));
    var row = r3.bySpell['pet:fireShield'];
    T.ok(row.crits === 0 && row.misses === 0 && row.hits === hits.length && row.casts === hits.length, 'the row: no crit, no miss, a hit per boss hit');
    T.eq(r3.bySpell['pet:fireShield'].threat, 0, 'demon damage: no threat of yours');

    T.group('round 330: Improved Imp and the hit interval');
    var b0 = fireDemo(); delete b0.talents.improvedImp; b0.talents.felVitality = 3;   // points elsewhere do not matter here
    var e0 = WL.explainSpell(b0, 'orc', c3, 'pet:fireShield').values;
    T.near(ex.hit / e0.hit, 1.3, 1e-9, 'Improved Imp 3/3 multiplies the shield by 1.30');
    var rr0 = WL.simulateOnce(b0, 'orc', c3, { seed: 5, duration: dur }), rr3 = WL.simulateOnce(b, 'orc', c3, { seed: 5, duration: dur });
    T.near(rr3.bySpell['pet:fireShield'].dmg / rr0.bySpell['pet:fireShield'].dmg, 1.3, 1e-9, '… in the fight too (same seed)');
    var r15 = WL.simulateOnce(b, 'orc', noResist(conf(true, 1.5)), { seed: 5, duration: dur });
    T.ok(Math.abs(r15.bySpell['pet:fireShield'].hits - dur / 1.5) <= 1, 'a hit every 1.5 s: ' + r15.bySpell['pet:fireShield'].hits + ' hits in ' + dur + ' s');
    var rz = WL.simulateOnce(b, 'orc', conf(true, 0), { seed: 5, duration: dur });
    T.ok(!rz.bySpell['pet:fireShield'] && !rz.fireShieldCasts, 'every 0 s = no hits on the tank, no shield');

    T.group('round 330: resistance');
    var cR = conf(true); cR.options.useCurseOfElements = false; cR.combat.levelResist.on = true;   // round 336: switched on (off by default) cR.debuffs.coeOther && (cR.debuffs.coeOther.on = false);
    var bR = fireDemo(); bR.rotation = bR.rotation.filter(function (k) { return k !== 'curseOfElements'; });
    var rR = WL.simulateOnce(bR, 'orc', cR, { seed: 9, duration: 150, log: true });
    var hR = rR.log.filter(function (e) { return e.type === 'pet' && e.spell === 'pet:fireShield'; });
    var rp = hR.filter(function (e) { return e.resistPct; }).map(function (e) { return e.resistPct; });
    T.ok(rp.length > 0 && rp.length < hR.length && rp.every(function (x) { return x > 0 && x <= 75; }),
      'without the curse the boss\'s level resistance partly resists some hits: ' + rp.length + ' of ' + hR.length + ' (' + rp.join(', ') + '%)');
    T.ok(hR.every(function (e) { return e.dmg > 0; }), '… never fully (partial resists, capped at 75%)');

    T.group('round 330: the Imp\'s mana and the recast');
    var cL = noResist(conf(true)), rL = WL.simulateOnce(b, 'orc', cL, { seed: 11, duration: 400, log: true });
    T.eq(rL.fireShieldCasts, 2, 'a 400 s fight: the Imp casts it again at 180 s and 360 s (2 casts; the one before the pull is not counted)');
    var hL = rL.log.filter(function (e) { return e.type === 'pet' && e.spell === 'pet:fireShield'; });
    T.ok(hL.length >= Math.floor(400 / 3) - 3 && hL.length <= Math.ceil(400 / 3), 'the shield stays up (short gaps at most while the Imp finishes a Firebolt): ' + hL.length + ' hits');
    var rS = WL.simulateOnce(b, 'orc', noResist(conf(false)), { seed: 11, duration: 400 });
    T.ok(rL.bySpell['pet:firebolt'].casts < rS.bySpell['pet:firebolt'].casts, 'the recasts cost Firebolts (' + rL.bySpell['pet:firebolt'].casts + ' vs ' + rS.bySpell['pet:firebolt'].casts + ')');

    T.group('round 330: only while the Imp is out');
    var cP = conf(true);
    WL.BUILDS.forEach(function (bb) {
      var r = WL.simulateOnce(bb, 'orc', cP, { seed: 3, duration: 120 });
      T.eq(!!r.bySpell['pet:fireShield'], bb.pet === 'imp', bb.short + ' (' + (bb.pet || 'no demon') + ' out): ' + (bb.pet === 'imp' ? 'a' : 'no') + ' Fire Shield row');
    });
    var cNp = conf(true); cNp.options.includePetDamage = false;
    T.ok(!WL.simulateOnce(b, 'orc', cNp, { seed: 3, duration: 120 }).bySpell['pet:fireShield'], 'pets not simulated: no Fire Shield');
    var sb = JSON.parse(JSON.stringify(WL.BUILDS.filter(function (x) { return x.key === 'demo_pact_succ_sb'; })[0]));
    delete sb.talents.demonicEmbrace; sb.talents.masterSummoner = 2; sb.talents.demonicEnergies = 2; delete sb.talents.suppression; sb.talents.felDomination = 1; sb.talents.improvedSayaad = 3;   // round 368: the scenario keeps Improved Sayaad 3/3
    delete sb.params.searingPainBrand; delete sb.actWhen; sb.key = 't330swap';
    sb.rotation = ['bane', 'curseOfElements', 'searingPainBrand', 'immolate', 'corruption', 'swapToImp', 'soulFire', 'searingPainExecute', 'shadowBolt'];
    var rW = WL.simulateOnce(sb, 'human', noResist(conf(true)), { seed: 7, duration: 150, log: true });
    var hW = rW.log.filter(function (e) { return e.type === 'pet' && e.spell === 'pet:fireShield'; });
    T.ok(rW.swapAt > 0 && hW.length > 0 && hW.every(function (e) { return e.t > rW.swapAt; }), 'Succubus out, swap to the Imp at ' + (rW.swapAt || 0).toFixed(1) + ' s: Fire Shield hits only after the swap (' + hW.length + ')');
    T.eq(rW.fireShieldCasts, 1, '… the new Imp casts it once, first thing');

    T.group('round 330: many fights');
    var a0 = WL.simulate(b, 'orc', conf(false), { iterations: 40 }), a1 = WL.simulate(b, 'orc', conf(true), { iterations: 40 });
    T.ok(a1.dps > a0.dps && a1.dps - a0.dps < 20, 'Fire Demo gains a little with the shield on (' + (a1.dps - a0.dps).toFixed(2) + ' DPS, 40 fights)');
    T.ok(a1.bySpell['pet:fireShield'] && a1.bySpell['pet:fireShield'].dmg > 0, '… the averaged result has the row');
  });

  T.run('round 330: settings, codes and the page', function () {
    T.group('round 330: settings codes');
    var c = WL.pageDefaultConfig(); c.fight.fireShield = true; c.fight.tankHitEvery = 2.2;
    var d = WL.pageDefaultConfig(), u = WL.applySettings(d, WL.decodeSettings(WL.encodeSettings(c)));
    T.ok(d.fight.fireShield === true && d.fight.tankHitEvery === 2.2 && u.length === 0, 'a code keeps both settings (on, 2.2 s), nothing unknown');
    var old = WL.settingsSnapshot(WL.pageDefaultConfig()); delete old.fight.fireShield; delete old.fight.tankHitEvery;
    var e = WL.pageDefaultConfig(); e.fight.fireShield = true; e.fight.tankHitEvery = 1;
    WL.applySettings(e, JSON.parse(JSON.stringify(old)));
    T.ok(e.fight.fireShield === false && e.fight.tankHitEvery === 3, 'a code from before round 330 loads with the defaults (off, 3 s), not the page\'s values');
    var diff = WL.settingsDiff(WL.settingsSnapshot(c));
    T.ok(diff.fight && diff.fight.fireShield === true && diff.fight.tankHitEvery === 2.2, 'a share link carries them as differences');

    T.group('round 330: the page');
    if (typeof XMLHttpRequest === 'undefined' || typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return;
    function get(u) { var x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); return x.status === 200 ? x.responseText : ''; }
    ['../classic.html', '../index.html', '../app/new/html/50-column.html'].forEach(function (p) {
      var h = get(p);
      T.ok(/<input id="o_fireShield" type="checkbox">\s*Imp's Fire Shield on the tank<\/label>/.test(h), p + ': the "Imp\'s Fire Shield on the tank" box');
      T.ok(/for="tankHitEvery"[^>]*>Boss hits the tank every \(s\)<input id="tankHitEvery" type="number"/.test(h), p + ': the "Boss hits the tank every (s)" field');
    });
    var app = get('../app/app.js');
    T.ok(/\['o_fireShield', 'fight', 'fireShield'\]/.test(app) && /\['tankHitEvery', 'fight', 'tankHitEvery'\]/.test(app), 'app.js reads and writes both');
    T.ok(/improvedImp: \['cond'/.test(app) && !/Fire Shield does not/.test(app), 'Improved Imp is no longer marked "Fire Shield does not count"');
    T.ok(/fireShield: 'o_fireShield', tankHitEvery: 'tankHitEvery'/.test(get('../app/new/column.js')), 'the new layout lists both under what changed since the last run');
    var mech = get('../MECHANICS.md');
    T.ok(mech && !/Fire Shield is not simulated/.test(mech) && /Imp's Fire Shield on the tank/.test(mech), 'MECHANICS.md: Fire Shield described, no longer "not simulated"');
  });
})();
