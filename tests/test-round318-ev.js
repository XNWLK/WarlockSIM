// Round 318 tests (the user: "do all 4"; public evidence notes, Forever) — four rule changes:
//  * Scented Runewood Brooch: 1.6 procs a minute on the landing's cast time, at least 1.5 s (was a 20% placeholder), curses too
//    (onCurse), once per enemy (perTarget); still only against Furbolg.
//  * Lord Sakrasis' Scepter (off hand): its equip proc, 2 a minute on cast time (at least 1.5 s), 56 Holy damage (WL.ITEM_FX).
//  * Leeches heal their damage × fight.leechFactor (default 1, the user's pick; rounds 119–317: always 1) — Drain Life, Siphon Life, Death Coil
//    and Touch of the Grave.
//  * Health regeneration in combat: a tick every 2.02 s from the pull, 0.404 × the HP5 of worn items (WL.ITEM_HP5) plus a
//    Troll's 0.2 × 1.2 × 1.517 × the Warlock's Spirit table rate (combat.healthRegen, WL.healthRegenTick). [A83]
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.fight.durationVarPct = c.fight.durationVarSec = 0;
    c.fight.demonArmor = false;   // round 330: these check items and a Troll alone (Demon Armor: test-round330c.js)
    if (f) f(c);
    return c;
  }
  function build(k) { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); }
  function wear(c, slots) { c.gearBuilder = { on: true, slots: Object.assign({ mainHand: { id: 1 } }, slots), manual: {}, enchants: {} }; c.options.trinketUse = { trinket1: 'ready', trinket2: 'ready' }; return c; }
  function events(r, key) { return r.log.filter(function (e) { return e.spell === key && (e.type === 'hit' || e.type === 'miss'); }); }
  // Landings that roll an item proc on the boss: every landed spell of yours (not your demon's, not an item's, not Touch of the
  // Grave, Life Tap or Hellfire, which targets you).
  function landings(r) {
    var n = 0;
    Object.keys(r.bySpell).forEach(function (k) {
      if (/^(pet:|trinket:|x\d:)/.test(k) || ['touchOfTheGrave', 'lifeTap', 'hellfire', 'baneOfHavoc'].indexOf(k) >= 0) return;
      n += r.bySpell[k].landed || 0;
    });
    return n;
  }
  var SP = WL.SPELLS, SB = build('demo_pact_succ_sb'), FIRE = build('demo_pact_fire');

  T.run('round 318: Scented Runewood Brooch', function () {
    T.group('round 318: the rate (public evidence notes, Forever, 2026-11-12 … 12-02)');
    var br = WL.TRINKET_FX[269741].proc;
    T.ok(br.kind === 'dmg' && br.ppm === 1.6 && br.minCast === 1.5 && br.chancePct === undefined && br.onCurse && br.perTarget && br.onlyVs && br.vs.furbolg === 1, '1.6 a minute on cast time, at least 1.5 s; curses too; on each enemy; only against Furbolg');
    T.near(WL.procChancePct(br, SP.shadowBolt, 3), 8, 1e-9, 'a 3 s Shadow Bolt: 8%');
    T.near(WL.procChancePct(br, SP.shadowBolt, 2.5), 1.6 * 2.5 / 60 * 100, 1e-9, 'a 2.5 s Shadow Bolt: 6.67%');
    T.near(WL.procChancePct(br, SP.immolate, 2), 1.6 * 2 / 60 * 100, 1e-9, 'a 2 s Immolate: 5.33%');
    T.near(WL.procChancePct(br, SP.corruption, 0), 4, 1e-9, 'an instant (Corruption): 4% (priced on 1.5 s)');
    T.near(WL.procChancePct(br, SP.curseOfElements, 0), 4, 1e-9, 'Curse of the Elements: 4%');
    T.near(WL.procChancePct(br, SP.shadowBolt, 1.2), 4, 1e-9, 'a 1.2 s cast (haste): 4%, the 1.5 s floor');
    T.near(WL.procChancePct(br, SP.drainLife, 5), 4, 1e-9, 'a drain prices as an instant: 4%');
    T.near(WL.procChancePct(br, SP.rainOfFire, 0), 1.6 * WL.AREA_CAST_S / 60 * 100, 1e-9, "Rain of Fire's cast: on WL.AREA_CAST_S (2.67%)");
    var vs = WL.SET_FX[2134].at[4];
    T.eq(WL.procChancePct(vs, SP.rainOfFire, 0), 8.6, "Violet Sorcerer's 4 keeps its measured 8.6% on Rain of Fire's cast");

    T.group('round 318: in the fight');
    function run(seed, f, bossType) { return WL.simulateOnce(SB, 'human', wear(det(function (c) { c.fight.bossType = bossType == null ? 'furbolg' : bossType; if (f) f(c); }), { trinket1: { id: 269741 } }), { seed: seed, duration: 180, log: true }); }
    var r0 = WL.simulateOnce(SB, 'human', wear(det(), {}), { seed: 5, duration: 180, log: true }), rn = run(5, null, '');
    T.eq(rn.dps, r0.dps, 'no boss type: the same fight as without it');
    // forced to 100% (40 a minute × 1.5 s): every landing rolls, curses included
    var m0 = br.ppm; br.ppm = 40;
    var rf = run(5), hits = events(rf, 'trinket:269741'), coe = rf.log.filter(function (e) { return e.type === 'debuff' && e.spell === 'curseOfElements'; });
    br.ppm = m0;
    T.ok(coe.length > 0 && coe.every(function (d) { return hits.some(function (h) { return h.t === d.t; }); }), 'each Curse of the Elements (' + coe.length + ') rolls it, at once');
    T.ok(hits.length >= landings(rf), 'at 100%: a roll on every landed spell (' + hits.length + ' for ' + landings(rf) + ' landings)');
    T.ok(hits.filter(function (e) { return e.type === 'hit' && !e.crit; }).every(function (e) { return e.dmg >= 84 && e.dmg <= 126; }), 'non-crit hits 84–126 Nature (no Curse of the Elements)');
    // the rate: 1.6 a minute on cast time — about 4–8% a landing for this Shadow Bolt build (2.5 s casts)
    var n = 0, l = 0;
    for (var s = 1; s <= 40; s++) { var r = run(s); n += events(r, 'trinket:269741').length; l += landings(r); }
    T.ok(n / l > 0.04 && n / l < 0.075, 'over 40 fights: ' + n + ' procs on ' + l + ' landings = ' + (100 * n / l).toFixed(2) + '% (Shadow Bolt 6.7%, instants 4%)');  });

  T.run("round 318: Lord Sakrasis' Scepter", function () {
    T.group('round 318: the data (public evidence notes, Forever, 2026-11-12 … 12-02: 2 a minute)');
    var fx = WL.ITEM_FX[5028], p = fx && fx.proc;
    T.ok(fx && fx.slot === 'offHand' && p.kind === 'ppmCast' && p.procsPerMin === 2 && p.minCast === 1.5 && p.min === 56 && p.max === 56 && p.school === 'holy' && !p.mana && !p.binary && !p.areaCastPerTarget, "off hand: 2 a minute on cast time (at least 1.5 s), 56 Holy, no mana");
    if (WL.ITEMS && WL.ITEMS[5028]) T.eq(WL.ITEMS[5028].stats.int, 6, '+6 Intellect stays an item stat');
    T.ok(/^2 a minute on your cast time \(at least 1\.5 s/.test(WL.itemFxText(fx)) && /56 Holy damage/.test(WL.itemFxText(fx)), 'its text: ' + WL.itemFxText(fx));
    var on = wear(det(), { offHand: { id: 5028 } });
    T.ok(WL.equippedItemFx(on).some(function (x) { return x.id === 5028; }), 'worn in the off hand: it counts');
    if (WL.gearOffHandBlocked) T.ok(!WL.equippedItemFx(wear(det(), { mainHand: { id: 13937 }, offHand: { id: 5028 } })).some(function (x) { return x.id === 5028; }), "not with a two-hander (Headmaster's Charge)");

    T.group('round 318: in the fight');
    function run(seed, f) { return WL.simulateOnce(FIRE, 'human', wear(det(f), { offHand: { id: 5028 } }), { seed: seed, duration: 180, log: true }); }
    var n = 0, l = 0, all = [];
    for (var s = 1; s <= 40; s++) { var r = run(s); var ev = events(r, 'trinket:5028'); all = all.concat(ev); n += ev.length; l += landings(r); }
    T.ok(n / l > 0.05 && n / l < 0.09, 'over 40 fights: ' + n + ' procs on ' + l + ' landings = ' + (100 * n / l).toFixed(2) + '% (2 × max(1.5, cast) / 60: 5% on instants, 8.3% on a 2.5 s cast)');
    var plain = all.filter(function (e) { return e.type === 'hit' && !e.crit; }), crits = all.filter(function (e) { return e.type === 'hit' && e.crit; });
    T.ok(plain.length > 0 && plain.every(function (e) { return e.dmg === 56; }), 'a hit: 56 (no spell power, no Curse of the Elements on Holy)');
    T.ok(crits.length > 0 && crits.every(function (e) { return e.dmg === 84; }), 'a crit: 84 (×1.5)');
    T.ok(all.some(function (e) { return e.type === 'miss'; }), 'your spell hit rolls (misses)');
    var rr = run(3, function (c) { c.combat.targetResist = { shadow: 300, fire: 300 }; }), row = rr.bySpell['trinket:5028'];
    T.ok(row && !row.resisted, 'the boss\'s Shadow / Fire resistance never resists it');
  });

  T.run('round 318: leech heals × the target factor', function () {
    T.group('round 318: the setting (public evidence notes, Forever, 2026-10-04 … 12-02)');
    T.eq(WL.DEFAULT_CONFIG.fight.leechFactor, 1, 'default 1 (the user: "set default leech to 1"): the full heal, as before round 318');
    T.ok(WL.SPELLS.drainLife.leech === 1 && WL.SPELLS.siphonLife.leech === 1 && WL.SPELLS.deathCoil.leech === 1, 'Drain Life, Siphon Life and Death Coil leech (× the factor)');
    var WR = build('wrack_ds');
    function cfgF(f) { return det(function (c) { c.fight.healAmount = 0; c.fight.leechFactor = f; }); }
    // Round 328: Touch of the Grave counts × its healMult (1.25 since the patch of 2026-12-08) — what it heals before the factor.
    var togHm = WL.RACES.undead.racials.filter(function (x) { return x.effect === 'proc'; })[0].healMult || 1;
    function leechDmg(r, tog) { var d = 0; Object.keys(r.bySpell).forEach(function (k) { if ((tog ? /^(x\d:)?(drainLife|siphonLife|deathCoil|touchOfTheGrave)$/ : /^(x\d:)?(drainLife|siphonLife|deathCoil)$/).test(k)) d += r.bySpell[k].dmg * (/touchOfTheGrave$/.test(k) ? togHm : 1); }); return d; }
    // Health that never fills up: the fight starts at 5,000 health, then the cap is out of reach (the stats' maxHealth is read
    // twice before the fight — your health and its lowest point — then by each heal's cap). A Human: no Touch of the Grave,
    // which deals a share of the maximum (4% since round 328).
    function roomy(b, cfg, seed) {
      var st = WL.computeStats(b, 'human', cfg), reads = 0;
      Object.defineProperty(st, 'maxHealth', { get: function () { return reads++ < 2 ? 5000 : 1e12; } });
      return WL.simulateOnce(b, 'human', cfg, { seed: seed, duration: 180, stats: st });
    }
    var tot = { 1: [0, 0], 0.5: [0, 0], 0: [0, 0] };
    [1, 0.5, 0].forEach(function (f) { for (var s = 1; s <= 5; s++) { var r = roomy(WR, cfgF(f), s); tot[f][0] += r.health.leech; tot[f][1] += leechDmg(r); } });
    T.ok(tot[1][1] > 0, 'Siphon Life / Drain Life / Death Coil damage: ' + Math.round(tot[1][1]) + ' in 5 fights (Wrack DS, healing off)');
    T.near(tot[1][0] / tot[1][1], 1, 1e-9, 'factor 1: heals its damage (as rounds 119–317)');
    T.near(tot[0.5][0] / tot[0.5][1], 0.5, 1e-9, 'factor 0.5: half of it');
    T.eq(tot[0][0], 0, 'factor 0: nothing');
    var u1 = WL.simulateOnce(FIRE, 'undead', cfgF(1), { seed: 7, duration: 180 }), u5 = WL.simulateOnce(FIRE, 'undead', cfgF(0.5), { seed: 7, duration: 180 });
    T.ok(u1.bySpell.touchOfTheGrave && u1.bySpell.touchOfTheGrave.dmg > 0, 'Touch of the Grave procs (Undead)');
    T.ok(u5.health.leech > 0 && u5.health.leech <= 0.5 * leechDmg(u5, true) + 1e-6 && u1.health.leech <= leechDmg(u1, true) + 1e-6 && u5.health.leech < u1.health.leech,
      'Touch of the Grave × the factor too: ' + Math.round(u5.health.leech) + ' of ' + Math.round(leechDmg(u5, true)) + ' at 0.5, ' + Math.round(u1.health.leech) + ' of ' + Math.round(leechDmg(u1, true)) + ' at 1 (capped at full health)');
    T.group('round 318: settings codes');
    if (WL.applySettings) {
      var c = det(function (x) { x.fight.leechFactor = 0.8; }), snap = WL.settingsSnapshot(det()); delete snap.fight.leechFactor;
      WL.applySettings(c, snap);
      T.eq(c.fight.leechFactor, 1, 'a code from before the setting gets the default 1');
    }
  });

  T.run('round 318: health regeneration in combat', function () {
    T.group('round 318: the rule (public evidence notes, Forever, 2026-09-27 … 11-25)');
    var hr = WL.DEFAULT_CONFIG.combat.healthRegen;
    T.ok(hr.tickS === 2.02 && hr.trollInCombat === 0.2 && hr.trollRegen === 1.2 && hr.spiritK === 1.517 && hr.perSpi50 === 5 / 39 && hr.perSpiAbove === 1 / 22, 'a 2.02 s tick; Troll 0.2 × 1.2 × 1.517 × (5/39 to 50 Spirit, 1/22 above)');
    var c0 = det(), st = WL.computeStats(FIRE, 'troll', c0), tr = WL.healthRegenTick(c0, 'troll', st);
    var want = 0.2 * 1.2 * 1.517 * (5 / 39 * 50 + (st.spi - 50) / 22);
    T.ok(tr && tr.hp5 === 0 && Math.abs(tr.amt - want) < 1e-9, 'a Troll with ' + st.spi.toFixed(1) + ' Spirit and no HP5: ' + tr.amt.toFixed(3) + ' a tick');
    T.eq(WL.healthRegenTick(c0, 'human', WL.computeStats(FIRE, 'human', c0)), null, 'a Human with no HP5: nothing regenerates in combat');
    T.near(WL.healthRegenTick(c0, 'troll', { spi: 40 }).amt, 0.2 * 1.2 * 1.517 * 5 / 39 * 40, 1e-12, 'up to 50 Spirit: 5/39 a point');

    T.group('round 318: HP5 of worn items (their tooltips)');
    T.ok(Object.keys(WL.ITEM_HP5).length === 18 && WL.ITEM_HP5[278476] == null && WL.ITEM_HP5[18353] === 18 && WL.ITEM_HP5[287028] === 14 && WL.ITEM_HP5[284162] === 29, '18 items (round 333: + Bark of the Scale 15; round 366: Bark no longer): Stoneflower Staff 18, Tormented Cuffs 14, Mossflayer Witchdoctor\'s Robe 29 …');
    if (WL.ITEM_TIPS) T.ok(Object.keys(WL.ITEM_HP5).every(function (id) { var m = /Restores \+(\d+) health per 5 sec/.exec(WL.ITEM_TIPS[id] || ''); return m && +m[1] === WL.ITEM_HP5[id]; }), 'each value is its tooltip\'s');
    var g = wear(det(), { mainHand: { id: 18353 }, wrist: { id: 287028 } });
    T.eq(WL.gearHp5(g), 32, 'Stoneflower Staff + Tormented Cuffs: 32 HP5');
    if (WL.gearOffHandBlocked) T.eq(WL.gearHp5(wear(det(), { mainHand: { id: 18353 }, wrist: { id: 287028 }, offHand: { id: 18602 } })), 32, 'an off hand (Tome of Sacrifice) does not count with a two-hander');
    T.eq(WL.gearHp5(wear(det(), { offHand: { id: 18602 } })), 12, '… it does with a one-hander');
    var off = det(); off.gearBuilder = { on: false, slots: { mainHand: { id: 18353 } } };
    T.eq(WL.gearHp5(off), 0, 'the gear builder off: none');
    var th = WL.healthRegenTick(g, 'human', WL.computeStats(FIRE, 'human', g));
    T.near(th.amt, 32 * 0.404, 1e-9, '32 HP5: 12.928 a tick (0.404 × HP5)');

    T.group('round 318: in a fight with no healing');
    function run(race, cfg, seed) { return WL.simulateOnce(FIRE, race, cfg, { seed: seed || 2, duration: 180, log: true }); }
    function check(name, race, cfg, amt) {
      var r = run(race, cfg), first = r.log.filter(function (e) { return e.spell === 'lifeTap' || (e.spell === 'hellfire' && e.type === 'tick'); })[0];
      var N = Math.floor((180 + 1e-9) / 2.02), k0 = first ? Math.floor((first.t + 1e-9) / 2.02) : N;
      T.ok(r.health.regen > 0 && r.health.regen <= amt * (N - k0) + 1e-6 && r.health.regen >= amt * (N - k0 - 2) - 1e-6,
        name + ': ' + r.health.regen.toFixed(1) + ' regenerated = ' + (r.health.regen / amt).toFixed(2) + ' ticks of ' + amt.toFixed(3) + ' (' + (N - k0) + ' ticks after the first health spent at ' + (first && first.t) + ' s, of ' + N + ')');
      return r;
    }
    var nh = function (c) { c.fight.healAmount = 0; return c; };
    check('a Troll', 'troll', nh(det()), tr.amt);
    var rh = check('a Human with 32 HP5', 'human', nh(wear(det(), { mainHand: { id: 18353 }, wrist: { id: 287028 } })), 32 * 0.404);
    var rn = run('human', nh(det(function (c) { c.combat.healthRegen = null; })));
    T.eq(rn.health.regen, 0, 'combat.healthRegen null: no ticks');
    T.eq(run('human', nh(det())).health.regen, 0, 'a Human with no HP5: none');
    var hs = WL.simulate(FIRE, 'troll', det(function (c) { c.fight.healAmount = 0; c.fight.iterations = 20; }));
    T.ok(hs.health.regenAvg > 0, 'the summary has it: ' + hs.health.regenAvg.toFixed(0) + ' a fight (health.regenAvg)');
  });
})();
