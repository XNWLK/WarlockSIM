// Round 331 (user: "grim reach and destructive reach aren't implemented") [A146]: range. fight.distance = your distance to
// the boss in yards (0 = right at it, the default: nothing changes). A spell is cast only when it reaches that far — its
// range with Grim Reach (Affliction spells) / Destructive Reach (Destruction spells), Hellfire's radius around you, Rain of
// Fire's range + radius (aimed at a spot); the priority skips what does not reach. Every enemy stands at that distance; the
// demon goes to the boss (its attacks always reach), Health Funnel needs it within 20 yd. Explosives by their reach, the
// Everlook Pathcarver within 8 yd; a timeline entry or a precast out of reach is dropped, Bane of Havoc not cast.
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
  function tb(rot, t, pet) { return { key: 't331', short: 't', name: 't', notes: '', talents: t || {}, pet: pet || null, sacrifice: null, oil: 'none', rotation: rot }; }
  function at(d, f) { return det(function (c) { c.fight.distance = d; if (f) f(c); }); }
  function fight(b, c, dur, seed) { return WL.simulateOnce(b, 'human', c, { seed: seed || 7, duration: dur || 60, log: true }); }
  function of(r, type, spell) { return r.log.filter(function (e) { return e.type === type && (spell == null || e.spell === spell); }); }
  function casts(r, spell) { return of(r, 'cast', spell).length; }
  function shipped(k) { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); }
  function tab(b, c) { c = c || det(); return WL.buildSpellTable(b, WL.computeStats(b, 'human', c), c); }

  T.run('round 331: reach of spells and items', function () {
    T.group('round 331: reach — data and the spell table');
    T.eq(WL.DEFAULT_CONFIG.fight.distance, 0, 'default distance 0 (right at the boss: everything reaches)');
    T.eq(WL.reachOf(30, 0), 30, 'a spell on the target: its range');
    T.eq(WL.reachOf(30, 8), 38, 'aimed at a spot (Rain of Fire): range + radius');
    T.eq(WL.reachOf(0, 10), 10, 'around you (Hellfire, the Sapper): the radius');
    T.eq(WL.reachOf(0, 0), Infinity, 'on yourself (Life Tap): any distance');
    T.ok(WL.fightDistance(det()) === 0 && WL.fightDistance(at(-5)) === 0 && WL.fightDistance(at('x')) === 0 && WL.fightDistance(at(33)) === 33, 'fightDistance: 0 / negative / junk → 0; 33 → 33');
    T.ok(WL.inReach(det(), 0) && WL.inReach(at(30), 30) && !WL.inReach(at(30.5), 30), 'inReach: distance 0 always; 30 yd reaches 30, not 30.5');
    var t0 = tab(tb(['shadowBolt'], {})), g1 = tab(tb(['shadowBolt'], { grimReach: 1 })), g2 = tab(tb(['shadowBolt'], { grimReach: 2 }));
    var d2 = tab(tb(['shadowBolt'], { destructiveReach: 2 })), both = tab(tb(['shadowBolt'], { grimReach: 2, destructiveReach: 2 }));
    T.ok(t0.wrack === undefined && t0.corruption.reach === 30 && g1.corruption.reach === 33 && g2.corruption.reach === 36, 'Corruption (Affliction): 30 / 33 / 36 yd with Grim Reach 0 / 1 / 2');
    T.ok(t0.drainLife.reach === 20 && g1.drainLife.reach === 22 && g2.drainLife.reach === 24, 'Drain Life: 20 / 22 / 24 yd');
    T.ok(g2.shadowBolt.reach === 30 && d2.shadowBolt.reach === 36 && d2.corruption.reach === 30, 'Grim Reach leaves Shadow Bolt (Destruction) at 30; Destructive Reach raises it to 36 and leaves Corruption at 30');
    T.ok(both.corruption.reach === 36 && both.shadowBolt.reach === 36 && both.immolate.reach === 36, 'both talents: no spell gets both (36, not 43.2)');
    T.ok(t0.hellfire.reach === 10 && d2.hellfire.reach === 10, 'Hellfire: 10 yd around you, Destructive Reach does not change it');
    T.ok(t0.rainOfFire.reach === 38 && d2.rainOfFire.reach === 44 && d2.rainOfFire.radius === 8, 'Rain of Fire: 30 + 8 = 38 yd; Destructive Reach 2/2: 36 + 8 = 44 (the aim, not the radius)');
    T.ok(t0.lifeTap.reach === Infinity && t0.healthFunnel.reach === 20 && g2.healthFunnel.reach === 20, 'Life Tap: any distance; Health Funnel 20 yd (Demonology: neither talent)');
    T.eq(WL.TRINKET_FX[274759].use.range, 8, 'Everlook Pathcarver: range 8 yd');
    var ex = function (k) { var x = WL.DEFAULT_CONFIG.consumables[k].explosive; return WL.reachOf(x.range, x.radius); };
    T.ok(ex('goblinSapper') === 10 && ex('denseDynamite') === 35 && ex('thoriumGrenade') === 48, 'explosives: Sapper 10 yd around you, Dense Dynamite 30 + 5, Thorium Grenade 45 + 3');
  });

  T.run('round 331: distance 0 changes nothing', function () {
    T.group('round 331: defaults identical');
    ['wrack_ds', 'demo_pact_succ_sb', 'destro_incin_succ'].forEach(function (k) {
      var b = shipped(k), c0 = WL.pageDefaultConfig ? WL.pageDefaultConfig() : JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
      c0.fight.iterations = 10;
      var cu = JSON.parse(JSON.stringify(c0)); delete cu.fight.distance;
      var c30 = JSON.parse(JSON.stringify(c0)); c30.fight.distance = 30;
      var r0 = WL.simulate(b, 'undead', c0), ru = WL.simulate(b, 'undead', cu), r30 = WL.simulate(b, 'undead', c30);
      T.ok(r0.dps === ru.dps && r0.dps === r30.dps, k + ': distance 0, no distance and 30 yd (every spell it casts reaches 30) give the same DPS (' + r0.dps.toFixed(2) + ')', [r0.dps, ru.dps, r30.dps].join(' / '));
    });
  });

  T.run('round 331: the priority skips what does not reach', function () {
    T.group('round 331: out of reach → the next action');
    var b = tb(['drainLife', 'shadowBolt']);
    var r20 = fight(b, at(20)), r21 = fight(b, at(21)), r0 = fight(b, det());
    T.ok(casts(r20, 'drainLife') > 0 && casts(r20, 'drainLife') === casts(r0, 'drainLife'), 'Drain Life (20 yd) at 20 yd: cast as at 0 yd (' + casts(r20, 'drainLife') + ' casts)');
    T.ok(casts(r21, 'drainLife') === 0 && casts(r21, 'shadowBolt') >= 18, 'at 21 yd: never cast, Shadow Bolt instead (' + casts(r21, 'shadowBolt') + ' casts)');
    var g2 = tb(['drainLife', 'shadowBolt'], { grimReach: 2 });
    T.ok(casts(fight(g2, at(24)), 'drainLife') > 0 && casts(fight(g2, at(24.5)), 'drainLife') === 0, 'Grim Reach 2/2: Drain Life reaches 24 yd, not 24.5');

    T.group('round 331: Grim Reach and Destructive Reach at 33 yd');
    var aff = function (t) { return tb(['corruption', 'shadowBolt'], t); };
    var a0 = fight(aff({}), at(33)), a1 = fight(aff({ grimReach: 1 }), at(33)), a3 = fight(aff({ destructiveReach: 1 }), at(33)), a4 = fight(aff({ grimReach: 1, destructiveReach: 1 }), at(33));
    T.ok(casts(a0, 'corruption') === 0 && casts(a0, 'shadowBolt') === 0 && a0.dps === 0, 'no talent: nothing reaches 33 yd — nothing is cast, 0 DPS');
    T.ok(a0.idle > 59, '… you wait the whole fight (idle ' + (a0.idle || 0).toFixed(1) + ' s)');
    T.ok(casts(a1, 'corruption') > 0 && casts(a1, 'shadowBolt') === 0, 'Grim Reach 1/2: Corruption (Affliction) reaches, Shadow Bolt (Destruction) does not');
    T.ok(casts(a3, 'corruption') === 0 && casts(a3, 'shadowBolt') > 0, 'Destructive Reach 1/2: Shadow Bolt reaches, Corruption does not');
    T.ok(casts(a4, 'corruption') > 0 && casts(a4, 'shadowBolt') > 0 && a4.dps > a1.dps && a4.dps > a3.dps, 'both: both reach (' + a4.dps.toFixed(1) + ' DPS)');
    var ltb = tb(['lifeTapBelow', 'shadowBolt']); ltb.params = { lifeTapBelow: { pct: 101, sec: 0 } };
    T.ok(casts(fight(ltb, at(80), 10), 'lifeTap') > 0, 'Life Tap (on yourself) at 80 yd: still cast');

    T.group('round 331: area spells');
    var hf = tb(['hellfire', 'shadowBolt']);
    T.ok(casts(fight(hf, at(10)), 'hellfire') > 0 && casts(fight(hf, at(10.5)), 'hellfire') === 0, 'Hellfire: cast at 10 yd (its radius around you), not at 10.5');
    var rf = tb(['rainOfFire', 'shadowBolt']), rfd = tb(['rainOfFire', 'shadowBolt'], { destructiveReach: 2 });
    var r38 = fight(rf, at(38)), r39 = fight(rf, at(39));
    T.ok(casts(r38, 'rainOfFire') > 0 && r38.bySpell.rainOfFire.dmg > 0 && casts(r39, 'rainOfFire') === 0, 'Rain of Fire: 38 yd (30 to the centre + 8 radius) yes, 39 no');
    T.ok(casts(fight(rfd, at(44)), 'rainOfFire') > 0 && casts(fight(rfd, at(44.5)), 'rainOfFire') === 0, 'with Destructive Reach 2/2: 44 yd yes, 44.5 no');

    T.group('round 331: extra targets stand at the same distance');
    var md = function (d) { return at(d, function (c) { c.fight.targets = 3; c.fight.multiDot = true; }); };
    var m30 = fight(tb(['corruption', 'shadowBolt']), md(30)), m31 = fight(tb(['corruption', 'shadowBolt']), md(31));
    T.ok(m30.bySpell['x2:corruption'] && m30.bySpell['x3:corruption'] && !m31.bySpell['x2:corruption'] && !m31.bySpell['x3:corruption'] && casts(m31, 'corruption') === 0,
      'multi-DoT: at 30 yd Corruption on targets 2 and 3, at 31 yd on none');
    var hv = tb(['shadowBolt'], { baneOfHavoc: 1, destructiveReach: 1 }), hvg = tb(['shadowBolt'], { baneOfHavoc: 1, destructiveReach: 1, grimReach: 1 });
    var h2 = function (d) { return at(d, function (c) { c.fight.targets = 2; }); };
    T.ok(casts(fight(hv, h2(30)), 'baneOfHavoc') > 0 && casts(fight(hv, h2(33)), 'baneOfHavoc') === 0 && casts(fight(hvg, h2(33)), 'baneOfHavoc') > 0,
      'Bane of Havoc (Affliction): cast at 30 yd, not at 33 — with Grim Reach 1/2 again');
  });

  T.run('round 331: your demon, Health Funnel', function () {
    T.group('round 331: your demon goes to the boss');
    var c = function (d) { return at(d, function (x) { x.options.includePetDamage = true; }); };
    var p50 = fight(tb(['shadowBolt'], {}, 'imp'), c(50));
    T.ok(casts(p50, 'shadowBolt') === 0 && p50.bySpell['pet:firebolt'] && p50.bySpell['pet:firebolt'].dmg > 0, 'at 50 yd you cast nothing, your Imp still casts Firebolt');
    var s50 = fight(tb(['shadowBolt'], {}, 'succubus'), c(50));
    T.ok(s50.bySpell['pet:melee'] && s50.bySpell['pet:melee'].dmg > 0, '… and the Succubus still hits in melee');
    var hb = tb(['healthFunnel', 'shadowBolt'], { improvedHealthFunnel: 1 }, 'imp'); hb.params = { healthFunnel: { pct: 101 } };
    T.ok(casts(fight(hb, c(20), 30), 'healthFunnel') > 0 && casts(fight(hb, c(21), 30), 'healthFunnel') === 0, 'Health Funnel (20 yd; your demon stands at the boss): cast at 20 yd, not at 21');
  });

  T.run('round 331: items, timeline, precast, Soul Harvesting', function () {
    T.group('round 331: explosives');
    var eng = function (d, k) { return at(d, function (c) { c.professions = c.professions || {}; c.professions.engineering = true; c.consumables[k].on = true; }); };
    var sb = tb(['shadowBolt']);
    var xs = function (d, k) { return casts(fight(sb, eng(d, k), 120), 'item:' + k); };
    T.ok(xs(10, 'goblinSapper') > 0 && xs(10.5, 'goblinSapper') === 0, 'Goblin Sapper Charge: used at 10 yd (around you), not at 10.5');
    T.ok(xs(35, 'denseDynamite') > 0 && xs(35.5, 'denseDynamite') === 0, 'Dense Dynamite: 35 yd (30 + 5 radius) yes, 35.5 no');
    T.ok(xs(30, 'thoriumGrenade') > 0 && xs(48, 'thoriumGrenade') > 0 && xs(48.5, 'thoriumGrenade') === 0, 'Thorium Grenade: 48 yd (45 + 3) yes, 48.5 no (Shadow Bolt no longer reaches there; the grenade still goes)');

    T.group('round 331: Everlook Pathcarver (8 yd)');
    var wear = function (d) { return at(d, function (c) { c.gearBuilder = { on: true, slots: { mainHand: { id: 1 }, trinket1: { id: 274759 } }, manual: {}, enchants: {} }; c.options.trinketUse = { trinket1: 'ready' }; }); };
    var pc8 = fight(sb, wear(8), 30), pc9 = fight(sb, wear(9), 30);
    T.ok(pc8.bySpell['trinket:274759'] && pc8.bySpell['trinket:274759'].dmg > 0 && !(pc9.bySpell['trinket:274759'] && pc9.bySpell['trinket:274759'].casts > 0), 'used at 8 yd, not at 9');

    T.group('round 331: timeline and precast');
    var tl = tb(['shadowBolt']); tl.timeline = [{ t: 3, k: 'drainLife' }, { t: 6, k: 'corruption' }];
    var rt = fight(tl, at(25), 20), sk = of(rt, 'skip', 'drainLife');
    T.ok(sk.length === 1 && sk[0].timeline && sk[0].range && casts(rt, 'drainLife') === 0, 'a timeline entry out of reach (Drain Life at 25 yd) is skipped and logged', JSON.stringify(sk));
    T.ok(casts(rt, 'corruption') === 1, '… the next entry still runs');
    var pb = tb(['shadowBolt']), pre = function (d, b) { var c = at(d, function (x) { x.fight.precast = 'shadowBolt'; }); return WL.precastOf(b || pb, c, tab(b || pb, c)); };
    T.ok(pre(30) === 'shadowBolt' && pre(31) === null && pre(33, tb(['shadowBolt'], { destructiveReach: 1 })) === 'shadowBolt', 'precast Shadow Bolt: at 30 yd yes, 31 no; with Destructive Reach 1/2 at 33 yes');

    T.group('round 331: Soul Harvesting');
    var sh = function (t) { return tb(['shadowBolt'], Object.assign({ soulHarvesting: 2, destructiveReach: 2 }, t)); }, sc = function (d) { return at(d, function (c) { c.fight.soulHarvestEvery = 10; }); };
    var s30 = fight(sh({}), sc(30)), s31 = fight(sh({}), sc(31)), s31g = fight(sh({ grimReach: 1 }), sc(31));
    T.ok(s30.harvestCasts > 0 && s31.harvestCasts === 0 && s31g.harvestCasts > 0, 'Drain Soul on the dying add (30 yd): at 30 yd yes, at 31 no, with Grim Reach 1/2 yes (' + [s30.harvestCasts, s31.harvestCasts, s31g.harvestCasts].join(' / ') + ')');
  });

  T.run('round 331: settings code, explain', function () {
    T.group('round 331: settings code');
    var c = det(); c.fight.distance = 25;
    var o = WL.decodeSettings(WL.encodeSettings(c)), d = det(); WL.applySettings(d, o);
    T.eq(d.fight.distance, 25, 'a code carries the distance');
    var old = WL.settingsSnapshot(det()); delete old.fight.distance;
    var e = det(); e.fight.distance = 40; WL.applySettings(e, JSON.parse(JSON.stringify(old)));
    T.eq(e.fight.distance, 0, 'a code from before round 331 gets 0 (the boss in range), not what the page had');

    T.group('round 331: explain');
    var g = tb(['wrack'], { wrack: 1, grimReach: 2 }), n0 = WL.explainSpell(g, 'human', det(), 'wrack').notes.join(' '), n40 = WL.explainSpell(g, 'human', at(40), 'wrack').notes.join(' ');
    T.ok(/Range 36 yd \(30 yd \+ 20% Grim Reach\)/.test(n0) && !/distance/.test(n0), 'Wrack: "Range 36 yd (30 yd + 20% Grim Reach)"', n0);
    T.ok(/out of reach, it is never cast/.test(n40), 'at 40 yd: out of reach, never cast', n40);
    T.ok(/reaches the boss/.test(WL.explainSpell(g, 'human', at(36), 'wrack').notes.join(' ')), 'at 36 yd: it reaches the boss');
    T.ok(/Hits what is within 10 yd around you/.test(WL.explainSpell(g, 'human', det(), 'hellfire').notes.join(' ')), 'Hellfire: within 10 yd around you');
    T.ok(/reaches a target up to 38 yd away/.test(WL.explainSpell(g, 'human', det(), 'rainOfFire').notes.join(' ')), 'Rain of Fire: up to 38 yd');
    var xc = at(20, function (x) { x.consumables.goblinSapper.on = true; x.professions = { engineering: true }; });
    T.ok(/never used/.test(WL.explainSpell(g, 'human', xc, 'item:goblinSapper').notes.join(' ')), 'Goblin Sapper Charge at 20 yd: never used');
  });
})();
