// Round 305 tests (user: "1. yes"): under the cooldown setting 'doom' (default) a cooldown waits for the first Bane of Doom
// explosion unless waiting costs it more than a quarter of a use before the expected end of the fight (fight.duration); then
// its first use is right before the first filler cast, once the opening DoTs are up. Per item: racial, Spellblasting potion,
// trinkets, Power Infusion; also the rows of a custom timeline without a placed use. Builds without Doom (Wrack DS), 'pull',
// 'execute' and placed uses are untouched. [A77]
(function () {
  function bk(k) { return WL.BUILDS.filter(function (b) { return b.key === k; })[0]; }
  function cfgOf(b, dur, f, wear) {
    var c = WL.pageDefaultConfig(); c.fight.duration = dur; c.fight.durationVarPct = c.fight.durationVarSec = 0;
    if (f) f(c);
    c = WL.cfgFor(b, c);
    if (wear) wear.forEach(function (id, i) { c.gearBuilder.slots['trinket' + (i + 1)] = { id: id }; });
    return c;
  }
  function fight(b, race, c, dur) { return WL.simulateOnce(b, race, c, { seed: 7, duration: dur || c.fight.duration, log: true }); }
  function times(r, type, re) { return r.log.filter(function (e) { return e.type === type && (!re || re.test(e.spell)); }).map(function (e) { return e.t; }); }
  function boomOf(r) { var e = r.log.filter(function (x) { return x.type === 'tick' && x.spell === 'baneOfDoom'; })[0]; return e ? e.t : null; }
  function bf(r) { return times(r, 'racial', /Blood Fury/); }
  function pot(r) { return times(r, 'consumable', /Spellblasting/); }
  function pi(r) { return times(r, 'buff', /Power Infusion/); }
  function atBoom(t, r) { var b = boomOf(r); return t != null && b != null && t <= b + 1e-6 && b - t <= 3 + 1e-6; }
  var DOOMERS = [['demo_pact_succ_sb', 'shadowBoltMax'], ['demo_pact_fire', 'searingPain'], ['destro_incin_succ', 'incinerate'], ['destro_incin_ds', 'incinerate']];

  T.run('round 305: the cooldown waits for Doom unless that costs it a use', function () {
    T.group('180 s: potion and Blood Fury right before the first filler cast, and again');
    DOOMERS.forEach(function (x) {
      var b = bk(x[0]), r = fight(b, 'orc', cfgOf(b, 180)), f = bf(r), p = pot(r);
      var bane = times(r, 'cast', /^baneOfDoom$/)[0];
      var at = r.log.filter(function (e) { return e.type === 'cast' && Math.abs(e.t - f[0]) < 1e-9; })[0];
      T.ok(f.length === 2 && at && at.spell === x[1] && f[0] > bane && f[0] < 12, b.short + ': Blood Fury right before a ' + x[1] + ' once the Bane is up (' + f[0] + ' s; Bane of Doom ' + bane + ' s)');
      T.ok(f[1] - f[0] >= 120 - 1e-6 && f[1] - f[0] < 130, b.short + ': and again when it is ready (' + f.join(', ') + ' s)');
      T.ok(p.length === 2 && p[0] === f[0] && p[1] - p[0] >= 120 - 1e-6 && p[1] - p[0] < 130, b.short + ': the potion with it (' + p.join(', ') + ' s)');
    });

    T.group('120 and 240 s: nothing is lost by waiting, so the first use covers the explosion as before');
    [120, 240].forEach(function (D) {
      DOOMERS.forEach(function (x) {
        var b = bk(x[0]), r = fight(b, 'orc', cfgOf(b, D));
        T.ok(atBoom(bf(r)[0], r) && pot(r)[0] === bf(r)[0], b.short + ', ' + D + ' s: Blood Fury and potion at ' + bf(r)[0] + ' s, explosion ' + boomOf(r) + ' s');
      });
    });

    T.group('per item: each by its own cooldown and duration');
    var sd = bk('demo_pact_succ_sb'), id = bk('destro_incin_ds');
    var troll = fight(sd, 'troll', cfgOf(sd, 180));
    T.ok(atBoom(times(troll, 'racial')[0], troll) && pot(troll)[0] < 12, '180 s, Troll: Berserking (3 min, once either way) still waits for the explosion (' + times(troll, 'racial')[0] + ' s), the potion does not (' + pot(troll)[0] + ' s)');
    var pi180 = fight(sd, 'undead', cfgOf(sd, 180, function (c) { c.buffs.powerInfusion.on = true; }));
    T.ok(atBoom(pi(pi180)[0], pi180) && pi(pi180).length === 1 && pot(pi180)[0] < 12, '180 s: Power Infusion (3 min, 15 s) waits (' + pi(pi180)[0] + ' s)');
    var pi240 = fight(sd, 'undead', cfgOf(sd, 240, function (c) { c.buffs.powerInfusion.on = true; }));
    T.ok(pi(pi240)[0] < 12 && pi(pi240).length === 2 && atBoom(pot(pi240)[0], pi240), '240 s: Power Infusion is used early and again (' + pi(pi240).join(', ') + ' s), the potion waits (' + pot(pi240)[0] + ' s)');
    // trinkets: Restrained Essence of Sapphiron (20 s / 2 min), Eye of Moam (30 s / 3 min); "Activate trinket" is not in these lists
    var na = JSON.parse(JSON.stringify(id)); na.rotation = na.rotation.filter(function (k) { return k !== 'activateTrinket'; });
    var tr = fight(na, 'undead', cfgOf(na, 180, null, [23046, 21473]));
    var re = times(tr, 'trinket', /Sapphiron/), mo = times(tr, 'trinket', /Moam/);
    T.ok(re[0] < 12 && re.length === 2 && re[1] - re[0] >= 120 - 1e-6, '180 s: the 2-minute trinket early and again (' + re.join(', ') + ' s)');
    T.ok(atBoom(mo[0], tr) && mo.length === 1, '180 s: the 3-minute trinket waits for the explosion (' + mo[0] + ' s)');
    var tr2 = fight(na, 'undead', cfgOf(na, 120, null, [23046, 21473]));
    T.ok(atBoom(times(tr2, 'trinket', /Sapphiron/)[0], tr2) && atBoom(times(tr2, 'trinket', /Moam/)[0], tr2), '120 s: both at the explosion');
    var trR = fight(na, 'undead', cfgOf(na, 120, function (c) { c.options.trinketUse = { trinket1: 'ready', trinket2: 'cds' }; }, [23046, 21473]));
    T.ok(times(trR, 'trinket', /Sapphiron/)[0] < 3 && atBoom(times(trR, 'trinket', /Moam/)[0], trR), 'a trinket set to "whenever ready" is not touched');
    var gn = fight(sd, 'gnome', cfgOf(sd, 240));
    T.ok(times(gn, 'racial')[0] < 12 && atBoom(pot(gn)[0], gn), 'Eureka! keeps its own rule (before a filler, ' + times(gn, 'racial')[0] + ' s)');

    T.group('the expected end is the fight length setting, not this fight\'s own length');
    var lo = fight(sd, 'orc', cfgOf(sd, 180), 200), hi = fight(sd, 'orc', cfgOf(sd, 120), 180);
    T.ok(bf(lo)[0] < 12, 'set to 180 s, this fight 200 s: early (' + bf(lo)[0] + ' s)');
    T.ok(atBoom(bf(hi)[0], hi), 'set to 120 s, this fight 180 s: waits (' + bf(hi)[0] + ' s)');

    T.group('a quarter of a use');
    // 190 s: Blood Fury at ~60 s is ready again at ~180 s and runs 10 of its 15 s: a third of a use lost; at 195 s nothing is
    [[186, true], [190, true], [200, false]].forEach(function (x) {
      var r = fight(sd, 'orc', cfgOf(sd, x[0]));
      T.ok(x[1] ? bf(r)[0] < 12 : atBoom(bf(r)[0], r), x[0] + ' s: Blood Fury ' + (x[1] ? 'early' : 'at the explosion') + ' (' + bf(r)[0] + ' s)');
    });
  });

  T.run('round 305: what the rule does not touch', function () {
    // fight.duration is read by the rule only (the fight itself gets its own length): the same fight at a setting where the rule
    // applies (180) and one where it does not (120) must be identical
    function same(b, race, f, n) {
      for (var s = 1; s <= (n || 10); s++) {
        var a = WL.simulateOnce(b, race, cfgOf(b, 180, f), { seed: s, duration: 180 }).dps, z = WL.simulateOnce(b, race, cfgOf(b, 120, f), { seed: s, duration: 180 }).dps;
        if (a !== z) return false;
      }
      return true;
    }
    T.group('Wrack DS (no Bane of Doom): bit for bit');
    ['orc', 'troll', 'gnome', 'undead'].forEach(function (race) { T.ok(same(bk('wrack_ds'), race), race + ': the same fights'); });
    T.ok(same(bk('wrack_ds'), 'orc', function (c) { c.buffs.powerInfusion.on = true; }), 'with Power Infusion too');
    T.group("'pull', 'execute' and placed uses: bit for bit");
    ['pull', 'execute'].forEach(function (pol) {
      T.ok(same(bk('demo_pact_succ_sb'), 'orc', function (c) { c.options.activesPolicy = pol; c.buffs.powerInfusion.on = true; }), pol + ': the same fights');
    });
    var placed = function (c) { c.options.activesPolicy = 'custom'; c.options.activesTimeline = { racial: [30], majorSpellblasting: ['doom'] }; };
    T.ok(same(bk('demo_pact_succ_sb'), 'orc', placed), 'custom timeline, racial and potion placed: the same fights');
    T.ok(!same(bk('demo_pact_succ_sb'), 'orc', null), "(and the check itself sees the rule under 'doom')");
    var fd = bk('demo_pact_fire'), un = fight(fd, 'orc', cfgOf(fd, 180, function (c) { c.options.activesPolicy = 'custom'; c.options.activesTimeline = { racial: [30] }; }));
    T.ok(Math.abs(bf(un)[0] - 30) < 3.1 && pot(un)[0] < 12, 'custom timeline, only the racial placed: Blood Fury at ' + bf(un)[0] + ' s, the unplaced potion by the rule (' + pot(un)[0] + ' s)');
    var dm = fight(fd, 'orc', cfgOf(fd, 180)), em = fight(fd, 'orc', cfgOf(fd, 180, function (c) { c.options.activesPolicy = 'custom'; c.options.activesTimeline = {}; }));
    T.eq(em.dps, dm.dps, 'an empty custom timeline = the default setting');

    T.group('a scripted opener: never on its DoT casts');
    var so = JSON.parse(JSON.stringify(bk('destro_incin_ds'))); so.timeline = [{ t: 0, k: 'baneOfDoom' }, { t: 1.5, k: 'corruption' }, { t: 4, k: 'incinerate' }];
    var sr = fight(so, 'orc', cfgOf(so, 180)), fi = times(sr, 'cast', /^incinerate$/)[0];
    T.ok(bf(sr)[0] === fi && fi > 3, 'Blood Fury right before the first Incinerate of the script (' + bf(sr)[0] + ' s; Bane of Doom ' + times(sr, 'cast', /^baneOfDoom$/)[0] + ' s)');

    T.group('a list without a filler, a fight without Doom');
    var nf = { key: 't305', short: 't', name: 't', notes: '', talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: ['bane', 'corruption'] };
    var c0 = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); c0.fight.durationVarPct = c0.fight.durationVarSec = 0; c0.combat.baseHitPct = c0.combat.maxHitPct = 100; c0.fight.duration = 50;
    c0.consumables.majorSpellblasting.on = true;
    var r50 = WL.simulateOnce(nf, 'orc', c0, { seed: 1, duration: 50, log: true });
    T.ok(bf(r50)[0] < 5 && pot(r50).length === 1, '50 s (Bane of Agony instead of Doom), no filler: in the opener, as before (' + bf(r50)[0] + ' s)');
  });

  T.run('round 305: the texts', function () {
    function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
    T.group('page and MECHANICS.md');
    var app = src('../app/app.js'), ix = src('../classic.html'), md = src('../MECHANICS.md');
    if (!app || !ix || !md) { T.warn('classic.html / app/app.js / MECHANICS.md not readable here (file://)'); return; }
    T.ok(/<option value="doom">when the first Bane of Doom explodes \(earlier if waiting would cost a use\)<\/option>/.test(ix), 'the option');
    var RULE = 'A cooldown for which waiting would cost more than a quarter of a use before the expected end of the fight (the fight length setting) is used earlier instead, right before the first filler cast, once your opening DoTs are up. Example: at 180 s';
    T.ok(ix.indexOf(RULE) > 0 && md.indexOf(RULE) > 0, 'the hover text and MECHANICS.md explain the rule with its example');
    T.ok(/a cooldown for which waiting would cost more than a quarter of a use before the expected end of the fight: earlier, right before the first filler cast/.test(app), 'the "first popped" sentence of a build');
    T.ok(/buff: 'Auto: at the first Bane of Doom explosion \(earlier if waiting would cost a use\), then whenever ready'/.test(app), 'the unplaced rows of the custom timeline');
  });
})();
