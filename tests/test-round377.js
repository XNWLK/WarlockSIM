// Round 377 tests — the user: "both feral aura and moonkin aura are mutually exclusive and simply give 3% crit"; "check if other
// items have additional effects we are not using".
//  * data/config.js: the Druid aura's name and text (the number stays 3).
//  * data/trinkets.js WL.ITEM_FX: Blackthorne Boots (crit below 25% health), Legwraps of Gathering Flame (+15 while standing still),
//    Darlissa's Embrace (+35 against Demons), Fang of the Forlorn (+6 in Snowy areas), Black Horn Necklace (+4 in cities).
//  * engine/stats.js lowCrit, engine/sim.js critRoll: only below that health share, only with such an item.
(function () {
  var B = WL.BUILDS.filter(function (b) { return b.key === 'destro_incin_succ'; })[0];
  function cfgOf(slots, mod) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); delete c.gearMode; c.gearBuilder = { on: true, slots: {}, enchants: {}, manual: {} };
    Object.keys(slots).forEach(function (k) { c.gearBuilder.slots[k] = { id: slots[k] }; }); if (mod) mod(c); return c;
  }
  function sp(c) { return WL.computeStats(B, 'orc', c).sp; }

  T.run('round 377: the Druid aura', function () {
    T.group('round 377: Moonkin / Feral aura');
    var a = WL.DEFAULT_CONFIG.buffs.moonkinAura;
    T.ok(a.name === 'Moonkin / Feral aura' && a.critPct === 3 && /\+3% crit \(raid\).*don't stack/.test(a.desc), 'one buff for both auras, 3% crit', a.name + ': ' + a.desc);
  });

  T.run('round 377: the items\' stats', function () {
    T.group('round 377: stats');
    if (!WL.ITEMS[278223]) return T.warn('no items loaded', 'data/item-db.js');
    T.eq(WL.ITEMS[278223].stats.sp, 61, 'Fang of the Forlorn: 61 everywhere (its +6 is the Snowy part)');
    T.eq(WL.ITEMS[279863].stats.sp, 4, 'Black Horn Necklace: 4 everywhere');
    var none = Object.keys(WL.ITEMS).filter(function (i) { return +i < 1000000 && !(WL.ITEM_TIPS || {})[i]; });
    if (WL.ITEM_TIPS) T.eq(none.length, 0, 'every item has a Wowhead tooltip');
  });

  T.run('round 377: spell power effects', function () {
    T.group('round 377: conditional spell power');
    var s0 = sp(cfgOf({}));
    T.near(sp(cfgOf({ chest: 278964 }, function (c) { c.fight.bossType = 'demon'; })) - s0, 35, 1e-9, "Darlissa's Embrace: +35 against a Demon");
    T.near(sp(cfgOf({ chest: 278964 })) - s0, 0, 1e-9, '… nothing without a boss type');
    T.near(sp(cfgOf({ mainHand: 278223 }, function (c) { c.fight.zone = 'snowy'; })) - s0, 6, 1e-9, 'Fang of the Forlorn: +6 in Snowy areas');
    T.near(sp(cfgOf({ mainHand: 278223 })) - s0, 0, 1e-9, '… not elsewhere');
    T.near(sp(cfgOf({ neck: 279863 }, function (c) { c.fight.zone = 'city'; })) - s0, 4, 1e-9, 'Black Horn Necklace: +4 in cities');
    T.near(sp(cfgOf({ legs: 278970 })) - s0, 15, 1e-9, 'Legwraps of Gathering Flame: +15 standing still (the default)');
    T.near(sp(cfgOf({ legs: 278970 }, function (c) { c.fight.moveEvery = 30; c.fight.moveDuration = 5; })) - s0, 10, 1e-9, '… × 20 s of every 30 with a 5 s move every 30 s');
    T.near(sp(cfgOf({ legs: 278970 }, function (c) { c.fight.moveEvery = 8; c.fight.moveDuration = 4; })) - s0, 0, 1e-9, '… nothing when you never stand still for 5 s');
  });

  T.run('round 377: time of day', function () {
    T.group('round 377: time of day');
    T.eq(WL.DEFAULT_CONFIG.fight.timeOfDay, 'day', 'day by default');
    var night = function (c) { c.fight.timeOfDay = 'night'; }, old = function (c) { delete c.fight.timeOfDay; }, s0 = sp(cfgOf({}));
    T.near(sp(cfgOf({ legs: 278203 }, night)) - s0, 7, 1e-9, 'Moonwoven Leggings: +7 at night (on top of their 7)');
    T.near(sp(cfgOf({ legs: 278203 })) - s0, 0, 1e-9, '… not by day');
    T.near(sp(cfgOf({ legs: 278203 }, old)) - s0, 0, 1e-9, '… and settings without a time of day are day');
    T.near(sp(cfgOf({}, night)), s0, 1e-9, 'night changes nothing without such an item');
    var back = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)), code = WL.encodeSettings(cfgOf({}, night)); WL.applySettings(back, WL.decodeSettings(code));
    T.eq(back.fight.timeOfDay, 'night', 'a settings code carries it');
    var o = WL.decodeSettings(code); delete o.fight.timeOfDay; WL.applySettings(back, o);
    T.eq(back.fight.timeOfDay, 'day', 'a code from before the setting: day, whatever the page had');
    if (WL.vsGearSits) {
      var sit = WL.vsGearSits().filter(function (x) { return x.kind === 'time'; })[0], on = sit && WL.vsGearCfg(cfgOf({}), sit), off = WL.vsGearCfg(cfgOf({}, night), { kind: 'zone', key: 'snowy' });
      T.ok(sit && sit.key === 'night' && on.fight.timeOfDay === 'night' && WL.vsGearNames(WL.ITEM_FX[278203], sit) && !WL.vsGearNames(WL.ITEM_FX[278964], sit), '"Against one kind of enemy": a row for the night');
      T.eq(off.fight.timeOfDay, 'day', '… the other rows are by day');
    }
  });

  T.run('round 377: Blackthorne Boots', function () {
    T.group('round 377: crit below 25% health');
    var c1 = cfgOf({ feet: 278501 }), c0 = cfgOf({}), s1 = WL.computeStats(B, 'orc', c1), s0 = WL.computeStats(B, 'orc', c0);
    T.ok(s1.lowCrit.length === 1 && s1.lowCrit[0].pct === 6 && s1.lowCrit[0].belowPct === 25 && !s0.lowCrit.length, 'stats.lowCrit: 6% below 25%');
    T.eq(s1.critPct, s0.critPct, 'the character sheet\'s crit does not change (nor your demon\'s)');
    // against 6% crit all fight long (the same seeds)
    function dps(slots, crit, n) { var c = cfgOf(slots, function (x) { x.fight.iterations = n; x.fight.seed = 4242; x.gear.critPct += crit || 0; }); var r = WL.simulate(B, 'orc', c, { log: false }); return r.dps.mean != null ? r.dps.mean : r.dps; }
    var n = 400, d0 = dps({}, 0, n), d1 = dps({ feet: 278501 }, 0, n), d6 = dps({}, 6, n), share = (d1 - d0) / (d6 - d0);
    T.ok(d1 > d0, 'more damage with the boots', (d1 - d0).toFixed(2));
    T.ok(share > 0.1 && share < 0.45, 'about a quarter of what 6% crit all fight gives', share.toFixed(2));
    c1.fight.zone = 'forest'; T.eq(WL.computeStats(B, 'orc', c1).lowCrit.length, 1, 'in every zone');
  });

  T.run('round 377: the item lists', function () {
    T.group('round 377: worth and text');
    T.eq(WL.trinketSpWorth(WL.ITEM_FX[278501], WL.DEFAULT_CONFIG), 15, 'Blackthorne Boots: about 15 spell power in the lists');
    T.eq(WL.trinketSpWorth(WL.ITEM_FX[278970], WL.DEFAULT_CONFIG), 15, 'Legwraps: +15 standing still');
    T.eq(WL.trinketSpWorth(WL.ITEM_FX[278964], WL.DEFAULT_CONFIG), 0, "Darlissa's Embrace: 0 without a Demon");
    T.ok(/\+6% crit .* below 25% health/.test(WL.itemFxText(WL.ITEM_FX[278501], WL.DEFAULT_CONFIG)), 'the boots\' text', WL.itemFxText(WL.ITEM_FX[278501], WL.DEFAULT_CONFIG));
    T.ok(/not moved for 5 s/.test(WL.itemFxText(WL.ITEM_FX[278970], WL.DEFAULT_CONFIG)), 'the Legwraps\' text');
    T.ok(/in Snowy areas/.test(WL.itemFxText(WL.ITEM_FX[278223], WL.DEFAULT_CONFIG)), 'the Fang\'s text');
    if (WL.vsGearSits) T.ok(WL.vsGearSits().some(function (s) { return s.key === 'snowy'; }) && WL.vsGearNames(WL.ITEM_FX[278964], { kind: 'boss', key: 'demon' }), '"Against one kind of enemy" knows them');
  });
})();
