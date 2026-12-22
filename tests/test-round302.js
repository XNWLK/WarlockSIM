// Round 302 tests — three changes the user approved:
//  * Wrack DS: −1 Improved Corruption +1 Cataclysm (35/11/5 → 34/11/6). Reverted in round 307 (test-round307.js).
//  * Incinerate DS, Realistic Pre-BiS: Headmaster's Charge (13937) instead of Elemental Mage Staff (944), as Headmaster's Use
//    (+20 Intellect for the whole fight, round 300) counts now; the Max Pre-BiS list is untouched.
//    Round 358 (Spell Pierce hit for binary spells): Elemental Mage Staff (8 Spell Pierce) is ahead of Headmaster's Charge again
//    (20,000 paired fights: −1.84 ± 0.16 DPS for Headmaster's Charge); the staff check below says so (2026-12-15, round 361).
//    2026-12-10 (user: "since 30sp can be enchanted on everyone it now becomes an option for pre raid bis as well as P1" → "Best
//    1H setup"): every Realistic list wields Sageblade + an off hand now; the staff fights below rebuild round 302's list (the
//    staff with +65 Spell Power, no off hand) from it.
//  * Eureka! (Gnome): under the cooldown settings 'doom' (default) and 'custom' (nothing placed) every use comes right before a
//    filler cast, not at the Doom explosion (engine/sim.js racialOk); 'pull', 'execute' and placed uses as before. [A31]
(function () {
  function bk(k) { return WL.BUILDS.filter(function (b) { return b.key === k; })[0]; }
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  function points(b) { var s = { affliction: 0, demonology: 0, destruction: 0 }; Object.keys(b.talents).forEach(function (t) { s[WL.TALENT_BY_KEY[t].tree] += b.talents[t]; }); return s.affliction + '/' + s.demonology + '/' + s.destruction; }
  var KEYS = ['demo_pact_succ_sb', 'demo_pact_fire', 'destro_incin_succ', 'destro_incin_ds', 'wrack_ds'];

  T.run('round 302: Wrack DS talents', function () {
    T.group('round 302: Wrack DS talents (34/11/6, reverted in round 307)');
    var b = JSON.parse(JSON.stringify(bk('wrack_ds'))); b.talents.improvedCorruption = 4; b.talents.cataclysm = 1;
    T.eq(points(b), '34/11/6', 'with round 302\'s point: 34/11/6');
    T.eq(WL.validateBuild(b).join(' | '), '', 'a legal build');
    var d = WL.decodeBuild(WL.encodeBuild(b)).talents;
    T.ok(d.improvedCorruption === 4 && d.cataclysm === 1, 'survives a build code round trip');
    var c = WL.cfgFor(b, WL.pageDefaultConfig()), st = WL.computeStats(b, 'orc', c), t = WL.buildSpellTable(b, st, c);
    T.near(t.corruption.cast, 0.4, 1e-9, 'Corruption: 0.4 s cast (2 s − 4 × 0.4), still inside the global cooldown');
    T.near(t.shadowBolt.cost, WL.SPELLS.shadowBolt.cost * 0.97, 0.01, 'Shadow Bolt costs 3% less');
  });

  T.run('round 302: Incinerate DS wields Headmaster\'s Charge (2026-12-10: Sageblade)', function () {
    T.group('round 302: Incinerate DS staff');
    T.ok(KEYS.every(function (k) { return WL.PRE_RAID_BIS[k].mainHand === 22383 && WL.PRE_RAID_BIS[k].offHand; }), 'every Realistic list: Sageblade and an off hand (2026-12-10, user: "Best 1H setup"; Headmaster\'s Charge with +65 Spell Power from round 302)');
    var g = WL.PRE_BIS_GEAR.destro_incin_ds;
    T.ok(g.slots.mainHand === 22383 && g.slots.offHand === 19315 && g.enchants.mainHand.id === 2504 && !g.sums.fireSp, 'the generated gear follows (Sageblade + Therazane\'s Touch, Spell Power +30 since 2026-12-10; no Fire spell power of Elemental Mage Staff left)');
    T.eq(WL.PRE_BIS_GEAR._common.slots.mainHand, 22383, '_common: Sageblade (2026-12-10; Headmaster\'s Charge from round 251)');
    // round 342 (item summons off by default): Shadow Demo's Max list is back on Ironbark Staff (2026-12-10: Sageblade + Book of the Dead)
    T.ok(KEYS.every(function (k) { var w = { demo_pact_fire: 272603, destro_incin_succ: 272603, destro_incin_ds: 272850 }[k] || 20220; return WL.MAX_PRE_RAID_BIS[k].mainHand === w && WL.MAX_BIS_GEAR[k].slots.mainHand === w; }), 'Max Pre-BiS: Ironbark Staff, since round 379 Premier High Warlord\'s War Staff for the two Incinerate builds and Fire Demo (round 342: Shadow Demo\'s too; 2026-12-10: Shadow Demo\'s Max list Sageblade + Book of the Dead)');
    var b = bk('destro_incin_ds'), N = 500;
    var run = function (id) {
      var keep = WL.PRE_BIS_GEAR.destro_incin_ds, c;
      // the list with the staff, its sums moved by the items' and enchants' own stats (2026-12-10: the list's Sageblade, off hand
      // and their enchants out; the staff with +65 Spell Power in, no off hand — round 302's list)
      var x = JSON.parse(JSON.stringify(keep)), to = WL.ITEMS[id].stats, en65 = WL.ENCHANTS[7662].stats, out = [WL.ITEMS[keep.slots.mainHand].stats];
      if (keep.slots.offHand) out.push(WL.ITEMS[keep.slots.offHand].stats);
      ['mainHand', 'offHand'].forEach(function (sl) { var e = keep.enchants[sl] && WL.ENCHANTS[keep.enchants[sl].id]; if (e) out.push(e.stats); });
      x.slots.mainHand = id; delete x.slots.offHand; x.enchants.mainHand = { id: 7662 }; delete x.enchants.offHand;
      out.forEach(function (st) { Object.keys(st).forEach(function (k) { x.sums[k] = (x.sums[k] || 0) - st[k]; }); });
      [to, en65].forEach(function (st) { Object.keys(st).forEach(function (k) { x.sums[k] = (x.sums[k] || 0) + st[k]; }); });
      WL.PRE_BIS_GEAR.destro_incin_ds = x;
      try { var pc = WL.pageDefaultConfig(); pc.gearMode = 'preBis'; c = WL.cfgFor(b, pc); } finally { WL.PRE_BIS_GEAR.destro_incin_ds = keep; }   // round 334: the Realistic list (the page starts on Phase 1 BiS)
      var s = WL.computeStats(b, 'undead', c), t = WL.buildSpellTable(b, s, c), sum = 0;
      for (var i = 0; i < N; i++) { var fp = WL.fightParams(c, i); sum += WL.simulateOnce(b, 'undead', c, { stats: s, table: t, seed: fp.seed, duration: fp.duration, log: false }).dps; }
      return sum / N;
    };
    var gain = run(13937) - run(944);
    // Round 358 (Spell Pierce gives binary spells +1/6% hit per point beyond the target's resistance): Elemental Mage Staff's
    // 8 Spell Pierce counts now, and it is ahead of Headmaster's Charge again (BiS page 2026-12-15, Realistic Pre-BiS: Elemental
    // −1.27, Headmaster −5.02 DPS against the list's Sageblade). Before round 358 Headmaster's Charge was ahead: +4.25 ± 0.13 (30,000 fights)
    T.ok(gain < 0 && gain > -10, 'page defaults, ' + N + ' paired fights: Headmaster\'s Charge ' + gain.toFixed(2) + ' DPS behind Elemental Mage Staff (round 358, its Spell Pierce; 20,000 fights: −1.84 ± 0.16; before round 358 ahead, 30,000 fights: +4.25 ± 0.13)');
  });

  T.run('round 302: Eureka! before a filler', function () {
    function cfgOf(b, pol, f) {
      var c = WL.pageDefaultConfig(); c.options.activesPolicy = pol; c.fight.durationVarPct = c.fight.durationVarSec = 0; if (f) f(c);
      return WL.cfgFor(b, c);
    }
    function fight(b, race, c, dur) { return WL.simulateOnce(b, race, c, { seed: 7, duration: dur || 300, log: true }); }
    function pops(r) {                                    // each racial use with the cast it was popped for
      return r.log.filter(function (e) { return e.type === 'racial'; }).map(function (e) {
        var x = r.log.filter(function (q) { return q.type === 'cast' && Math.abs(q.t - e.t) < 1e-9; })[0]; return { t: e.t, spell: x && x.spell };
      });
    }
    // Round 383: Shadow Demo's Shadow Bolt at its highest rank (shadowBoltMax) is its filler too.
    var FILL = { demo_pact_succ_sb: 'shadowBolt', demo_pact_fire: 'searingPain', destro_incin_succ: 'incinerate', destro_incin_ds: 'incinerate', wrack_ds: 'wrack' };

    T.group('round 302: Eureka! under the default setting');
    KEYS.forEach(function (k) {
      var b = bk(k), r = fight(b, 'gnome', cfgOf(b, 'doom')), p = pops(r), boom = r.log.filter(function (e) { return e.type === 'tick' && e.spell === 'baneOfDoom'; })[0];
      T.ok(p.length === 3 && p.every(function (x) { return x.spell === FILL[k] || (FILL[k] === 'shadowBolt' && x.spell === 'shadowBoltMax'); }), b.short + ': every use right before its filler (' + p.map(function (x) { return x.t + ' s ' + x.spell; }).join(', ') + ')');
      T.ok(p[0].t > 3 && p[0].t < 12 && (!boom || p[0].t < boom.t - 30), b.short + ': the first one once the opening DoTs and the curse are up, long before the Doom explosion (' + (boom ? boom.t + ' s' : 'no Doom') + ')');
      // 2026-12-14 raid item buff, Phase 1 search rerun: "whenever ready" = at the first filler cast once its 120 s cooldown is up
      // (no filler cast in between). The 130 s bound before it was this seed's timing: with the new Phase 1 lists Wrack DS's 2nd use
      // is ready at 125.9 s mid-way through DoT refreshes and Life Taps, so its next Wrack (the first filler after it) starts at 136.3 s.
      // Round 368: Fire Demo's filler is the spell that also renews Demonic Brand (now 2/3: 4 charges, spent sooner); a Searing Pain
      // cast while the brand is gone is the brand renewal, not the filler, so Eureka! waits for the next one (this seed: 250.7 s → 253.7 s).
      var brandOut = function (t) {                       // replays the brand from the log: a landed Searing Pain puts it up, each bonus hit spends a charge
        var n = 0, until = -1, ch = WL.talentValue(b, 'demonicBrand', 'charges');
        r.log.forEach(function (e) { if (e.t >= t - 1e-9) return; if (e.type === 'hit' && e.spell === 'searingPain') { n = ch; until = e.t + 10; } else if (e.type === 'pet' && e.spell === 'pet:brand') n--; });
        return !(n > 0 && until > t);
      };
      T.ok(p.every(function (x, i) { return !i || (x.t - p[i - 1].t >= 120 - 1e-6 && !r.log.some(function (e) { return e.type === 'cast' && e.spell === FILL[k] && e.t >= p[i - 1].t + 120 - 1e-6 && e.t < x.t - 1e-9 && !(k === 'demo_pact_fire' && brandOut(e.t)); })); }),
        b.short + ': then again whenever ready (the first filler once the cooldown is up: ' + p.map(function (x) { return x.t.toFixed(1); }).join(', ') + ' s)');
    });

    T.group('round 302: the other settings as before');
    var sd = bk('demo_pact_succ_sb'), fd = bk('demo_pact_fire');
    var pl = pops(fight(sd, 'gnome', cfgOf(sd, 'pull'))), pf = pops(fight(fd, 'gnome', cfgOf(fd, 'pull')));
    T.ok(pl[0].spell === 'searingPain' && pl[0].t < 4, 'on the pull: the first long cast, also a Searing Pain for Demonic Brand (Shadow Demo, ' + pl[0].t + ' s)');
    // round 316: Curse of the Elements first — the first Searing Pain (its first damaging cast) now follows the opening curse's GCD
    T.ok(pf[0].spell === 'searingPain' && pf[0].t > 0 && pf[0].t <= 1.5 + 1e-6, 'on the pull, Fire Demo: its first Searing Pain, right behind the opening Curse of the Elements (' + pf[0].t + ' s)');
    var ex = pops(fight(sd, 'gnome', cfgOf(sd, 'execute')));
    T.ok(ex[0].t >= 300 * 0.65 - 1e-6 && ex[0].t < 300 * 0.65 + 8, 'in the execute phase: below 35% (' + ex[0].t + ' s)');
    var un = pops(fight(sd, 'gnome', cfgOf(sd, 'custom', function (c) { c.options.activesTimeline = {}; }))), dm = pops(fight(sd, 'gnome', cfgOf(sd, 'doom')));
    T.eq(JSON.stringify(un), JSON.stringify(dm), 'custom timeline, nothing placed: as under the default setting');
    var pc = pops(fight(sd, 'gnome', cfgOf(sd, 'custom', function (c) { c.options.activesTimeline = { racial: [40] }; })));
    T.ok(pc[0].t >= 40 - 1e-6 && pc[0].t < 47, 'custom timeline, placed at 40 s: the next long cast from then on (' + pc[0].t + ' s)');
    var dpl = pops(fight(sd, 'gnome', cfgOf(sd, 'custom', function (c) { c.options.activesTimeline = { racial: ['doom'] }; })));
    T.ok(dpl[0].t > 55 && dpl[0].t < 66, 'custom timeline, placed at the Doom explosion: still there (' + dpl[0].t + ' s)');

    T.group('round 302: long-cast rule, other races, a priority without a filler');
    var tb = function (rot) { return { key: 't302', short: 't', name: 't', notes: '', talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: rot }; };
    var d = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); d.fight.durationVarPct = d.fight.durationVarSec = 0; d.combat.baseHitPct = d.combat.maxHitPct = 100; d.options.activesPolicy = 'doom';
    var nf = fight(tb(['corruption', 'baneOfAgony']), 'gnome', d, 60);
    T.eq(pops(nf).length, 0, 'only DoTs: Eureka! is never started on a DoT');
    T.ok(WL.RACES.gnome.racials.some(function (x) { return x.dmgPct === 10; }) && !WL.RACES.orc.racials.some(function (x) { return x.effect === 'cooldown' && x.dmgPct; }), 'Eureka! is the Gnome\'s only: the rule touches no other race');
    var orc = fight(fd, 'orc', cfgOf(fd, 'doom', function (c) { c.fight.duration = 120; })), oboom = orc.log.filter(function (e) { return e.type === 'tick' && e.spell === 'baneOfDoom'; })[0], op = pops(orc)[0];
    T.ok(op && oboom && op.t <= oboom.t + 1e-6 && oboom.t - op.t <= 3 + 1e-6, 'Orc: Blood Fury still right before the first Doom explosion (' + op.t + ' s, explosion ' + oboom.t + ' s)');   // round 305: at 180 s waiting would cost the 2-minute cooldowns a use (test-round305.js); at 120 s they wait

    T.group('round 302: the texts');
    var app = src('../app/app.js'), ix = src('../classic.html'), md = src('../MECHANICS.md');
    if (app && ix && md) {
      T.ok(/First used right before a filler cast, once the opening DoTs are up \(it does not wait for the Bane of Doom explosion\)/.test(app), 'the racial tooltip');
      T.ok(/eureka: 'Auto: before a filler cast once the DoTs are up, then whenever ready'/.test(app), 'the Gnome row of the custom timeline');
      T.ok(/it does not wait for the explosion but is used before a filler cast/.test(ix), 'the "Pop cooldowns" hover text');
      T.ok(/Eureka! does not wait for the explosion/.test(md), 'MECHANICS.md');
    }
  });
})();
