// Round 300 tests — Headmaster's Charge's Use (user: "add the headmaster's on use effect to its value"): +20 Intellect for the
// whole fight, put up before the pull, while the staff (13937) is worn. [A136]
//  * data/trinkets.js: WL.ITEM_FX[13937].prepull, WL.prepullFx, WL.gearPrepull, WL.itemValueStats, WL.itemFxText.
//  * engine/stats.js: added with the raid buffs (Kings; crit, mana); stacks with Arcane Intellect and elixirs.
//  * the workers, the Pre-BiS lists, the gear builder's sums (unchanged), values, Compare, Best combination, What should I get next?
(function () {
  var HM = 13937, IRON = 20220, ROD = 18534, BLADE = 17780;
  var APP = (function () { try { var x = new XMLHttpRequest(); x.open('GET', '../app/app.js', false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } })();
  var B = WL.BUILDS.filter(function (b) { return b.key === 'demo_pact_succ_sb'; })[0];
  var NOPCT = { key: 'r300', short: 'x', name: 'x', talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: [] };
  function cfg(slots, buffs, cons) {                      // bare settings: only these buffs and consumables
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); c.gearMode = null;
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = (buffs || []).indexOf(k) >= 0; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = (cons || []).indexOf(k) >= 0; });
    c.gearBuilder = { on: !!slots, slots: {}, enchants: {}, manual: {} };
    Object.keys(slots || {}).forEach(function (k) { c.gearBuilder.slots[k] = typeof slots[k] === 'object' ? slots[k] : { id: slots[k] }; });
    return c;
  }
  function st(c, race, b) { return WL.computeStats(b || NOPCT, race || 'human', c); }
  function diff(buffs, cons, race) { return st(cfg({ mainHand: HM }, buffs, cons), race).int - st(cfg({ mainHand: IRON }, buffs, cons), race).int; }   // the same sheet, so only the effect

  T.run('round 300: Headmaster\'s Charge — +20 Intellect from its Use', function () {
    T.group('round 300: the data');
    var fx = WL.ITEM_FX[HM], it = WL.ITEMS[HM];
    T.ok(it && it.name === "Headmaster's Charge" && it.slot === 'twoHand' && !it.stats.int, 'item 13937: Headmaster\'s Charge, no Intellect of its own');
    T.ok(fx && fx.name === it.name && fx.slot === 'mainHand' && fx.prepull.int === 20 && fx.prepull.duration === 900 && fx.prepull.cd === 600, '+20 Intellect, 15 min, 10 min cooldown');
    T.ok(/Gives 20 additional intellect/.test((WL.ITEM_TIPS || {})[HM] || 'Gives 20 additional intellect'), 'the in-game tooltip says 20');
    T.ok(!fx.use && !fx.proc, 'no use in the fight and no proc');
    T.eq(WL.itemFxText(fx), 'Use: +20 Intellect for 15 min (10 min cooldown): used before the pull, up the whole fight, stacks with your buffs and elixirs', 'the gear builder\'s text');

    T.group('round 300: worn or not');
    T.near(diff(), 20, 1e-9, 'worn: +20 Intellect');
    T.eq(WL.prepullFx(cfg({ mainHand: HM })).length, 1, 'one buff');
    T.eq(WL.prepullFx(cfg({ mainHand: IRON })).length, 0, 'another staff: none');
    T.eq(WL.prepullFx(cfg({ head: 22267 })).length, 0, 'the main hand empty: none');
    var off = cfg({ mainHand: HM }); off.gearBuilder.on = false;
    T.near(st(off).int, st(cfg(null)).int, 1e-9, 'the gear builder off: none');
    T.near(st(cfg({ mainHand: { custom: { id: HM, name: 'x', slot: 'twoHand', stats: {} } } })).int - st(cfg({})).int, 20, 1e-9, 'a typed-in item or gear code with its game id counts');
    T.eq(WL.equippedTrinkets(cfg({ mainHand: HM })).length, 0, 'not in the trinket uses (no row, no cooldown, no setting)');
    var src = st(cfg({ mainHand: HM })).breakdown.filter(function (x) { return x.stat === 'int' && /^Headmaster's Charge/.test(x.source); });
    T.ok(src.length === 1 && src[0].value === 20 && /before the pull/.test(src[0].source), 'the stats list it once: ' + (src[0] && src[0].source));

    T.group('round 300: it is a buff — Kings, crit, mana');
    T.near(diff(['blessingOfKings']), 22, 1e-9, 'Blessing of Kings: +22');
    var a = st(cfg({ mainHand: IRON })), b = st(cfg({ mainHand: HM }));
    T.near(b.critPct - a.critPct, 20 / 60, 1e-9, 'crit +20 / 60');
    T.near(b.maxMana - a.maxMana, 300, 1e-9, '+300 mana');
    var ga = st(cfg({ mainHand: IRON }), 'gnome'), gb = st(cfg({ mainHand: HM }), 'gnome');
    T.near(gb.maxMana - ga.maxMana, 300 * 1.05, 1e-6, 'Gnome: Expansive Mind raises its mana too');
    T.near(b.gearCritPct, a.gearCritPct, 1e-9, 'not gear: what the demon takes from your gear\'s crit stays');

    T.group('round 300: it stacks');
    T.near(diff(['arcaneIntellect']), 20, 1e-9, 'with Arcane Intellect');
    T.near(st(cfg({ mainHand: HM }, ['arcaneIntellect'])).int - st(cfg({ mainHand: IRON })).int, 51, 1e-9, 'Arcane Intellect + the staff: +51');
    T.near(diff([], ['elixirOwl']), 20, 1e-9, 'with Elixir of the Owl');
    T.near(diff(['arcaneIntellect', 'markOfTheWild', 'blessingOfKings'], ['elixirOwl', 'cerebralCortex', 'soaringPamplona']), 22, 1e-9, 'with everything at once (× Kings)');
    var owl = st(cfg({ mainHand: HM }, [], ['elixirOwl'])).breakdown.filter(function (x) { return x.stat === 'int' && /^Elixir of the Owl$/.test(x.source); });
    T.ok(owl.length === 1 && owl[0].value === 25, '… and it replaces no elixir');
  });

  T.run('round 300: lists, sums and the fights', function () {
    T.group('round 300: the Pre-BiS lists');
    var c = WL.pageDefaultConfig ? WL.pageDefaultConfig() : WL.applyPageDefaults(JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)));
    [['preBis', WL.PRE_BIS_GEAR], ['maxBis', WL.MAX_BIS_GEAR]].forEach(function (x) {
      Object.keys(x[1]).filter(function (k) { return k !== '_common'; }).forEach(function (k) {
        var bd = WL.BUILDS.filter(function (z) { return z.key === k; })[0]; if (!bd) return;
        c.gearMode = x[0]; var has = x[1][k].slots.mainHand === HM;
        T.eq(WL.prepullFx(WL.cfgFor(bd, c)).length, has ? 1 : 0, x[0] + ' ' + k + (has ? ': the buff' : ': another weapon, none'));
        var G = { on: true, slots: {}, enchants: x[1][k].enchants || {}, manual: {} }; Object.keys(x[1][k].slots).forEach(function (s) { G.slots[s] = { id: x[1][k].slots[s] }; });
        var sh = WL.gearSheet(G, c), sum = sh.items.int + sh.enchants.int + sh.sets.int;
        T.near(x[1][k].sums.int || 0, sum, 1e-9, '… its sums hold the items\' Intellect only (' + sum + ')');
      });
    });
    T.group('round 300: the sheet');
    var dry = cfg({ mainHand: HM });
    T.eq(WL.gearSheet(dry.gearBuilder, dry).sheet.int, 0, 'the sheet (gear) Intellect leaves it out');

    T.group('round 300: the workers');
    var w = WL.workerCfg(cfg({ mainHand: HM }));
    T.eq(WL.prepullFx(w).length, 1, 'WL.workerCfg keeps it');
    T.near(st(w).int, st(cfg({ mainHand: HM })).int, 1e-9, '… the same Intellect');

    T.group('round 300: in the fight');
    var f = cfg({ mainHand: HM }), f0 = cfg({ mainHand: IRON }); f.fight.iterations = f0.fight.iterations = 5;
    var r = WL.simulate(B, 'orc', f), r0 = WL.simulate(B, 'orc', f0), e = cfg({ mainHand: IRON }); e.fight.iterations = 5; e.extra.int = 20;
    T.ok(Math.abs(r.dps - r0.dps) > 1e-9, 'the DPS changes');
    T.near(r.dps, WL.simulate(B, 'orc', e).dps, 1e-9, 'the same fights as +20 Intellect with your buffs');
    T.ok(!r.log.some(function (x) { return /Headmaster/.test(x.spell || ''); }), 'no cast in the log');
  });

  T.run('round 300: the gear builder\'s values', function () {
    T.group('round 300: values');
    var W = { sp: 1, hitPct: 8, critPct: 7, hastePct: 8, int: 0.5, pierce: 0.3 }, S = WL.ITEMS[HM].stats;
    var v = WL.itemValueStats(HM, S);
    T.ok(v.int === 20 && v.sp === S.sp && !S.int, 'the item\'s value counts 20 Intellect (the item itself is not changed)');
    T.eq(WL.itemValueStats({ id: HM }, S).int, 20, '… for a slot\'s entry');
    T.eq(WL.itemValueStats({ custom: { id: HM } }, {}).int, 20, '… and a typed-in one');
    T.ok(WL.itemValueStats(ROD, WL.ITEMS[ROD].stats) === WL.ITEMS[ROD].stats && WL.itemValueStats(BLADE, WL.ITEMS[BLADE].stats) === WL.ITEMS[BLADE].stats, 'any other item: its stats as they are');
    T.near(WL.gearValue(v, W).dps - WL.gearValue(S, W).dps, 10, 1e-9, '20 Intellect × its weight');
    var G = cfg({ mainHand: ROD }).gearBuilder, cf = cfg({ mainHand: ROD });
    var d = WL.gearSwapDelta(G, 'mainHand', { id: HM }, cf), back = WL.gearSwapDelta(cfg({ mainHand: HM }).gearBuilder, 'mainHand', { id: ROD }, cf);
    T.ok(d.prepull.int === 20 && d.delta.int === -20, 'Rod → Headmaster\'s: sheet −20 Intellect (the Rod\'s), Use +20');
    T.eq(back.prepull.int, -20, 'and back: −20');
    T.eq(WL.gearSwapDelta(G, 'head', { id: 22267 }, cf).prepull.int, 0, 'another slot: 0');
    var bl = cfg({ mainHand: BLADE }).gearBuilder;
    T.eq(WL.gearPrepull(WL.nextGearAfter(bl, 'mainHand', HM)).int, 20, 'put on by "What should I get next?": the buff');
    var val = WL.nextGearValuer({ build: B, race: 'orc', cfg: cf, gb: G, w: W, share: { shadow: 1, fire: 0 } });
    var withIt = val(WL.nextGearAfter(G, 'mainHand', HM)), keep = WL.ITEM_FX[HM]; delete WL.ITEM_FX[HM];
    var without; try { without = val(WL.nextGearAfter(G, 'mainHand', HM)); } finally { WL.ITEM_FX[HM] = keep; }
    T.near(withIt - without, 10, 1e-9, '"What should I get next?" values it by the Intellect weight');
    T.near(st(WL.nextGearCfg(cf, WL.nextGearAfter(G, 'mainHand', HM))).int, 110 + 20, 1e-9, '… and fights with it');

    T.group('round 300: the page');
    if (!APP) return;
    var fn = function (n) { var m = APP.match(new RegExp('  function ' + n + '\\([\\s\\S]*?\\n  }')); return m ? m[0] : ''; };
    T.ok(/WL\.itemValueStats\(e, it\.stats(, cfg)?\)/.test(fn('gbSlotHtml')) && /gbItemFxText\(e\)/.test(fn('gbSlotHtml')), 'the slot: value and effect text');
    T.ok(/WL\.itemValueStats\(x\.id, x\.it\.stats(, cfg)?\)/.test(fn('gbHitsHtml')) && /WL\.itemFxText/.test(fn('gbHitsHtml')), 'the item list: value and effect text');
    T.ok(/WL\.gearPrepull\(g(, cfg)?\)/.test(fn('gbSummaryHtml')), 'the summary: all together');
    // Round 349: Best combination and Compare fight with WL.gearSwapCfg (app/gear-builder.js): the gear after the swap is worn
    // (cfg.gearBuilder), so with the gear builder on the engine counts the new item's Use itself; off, the change is added to cfg.extra.
    T.ok(/WL\.gearSwapCfg\(/.test(fn('gbOptCfg')), 'Best combination fights with the change');
    T.ok(/WL\.gearSwapCfg\(/.test(fn('gbCompare')) && /Use before the pull/.test(fn('renderGbCmp')), 'Compare fights with the change and says so');
    T.ok(/WL\.equippedItemFx[\s\S]*WL\.itemFxText\(x\.fx, cfg\)/.test(fn('renderTrinketUse')), 'the worn items\' effects box lists it');
    var on = WL.gearSwapCfg(cf, G, 'mainHand', { id: HM }), offG = Object.assign({}, G, { on: false }), off = WL.gearSwapCfg(Object.assign({}, cf, { gearBuilder: offG }), offG, 'mainHand', { id: HM });
    T.ok(st(on.cfg).int === st(cf).int && st(off.cfg).int === st(Object.assign({}, cf, { gearBuilder: offG })).int, 'Rod → Headmaster\'s: the same Intellect in the fight (−20 on the sheet, +20 Use), builder on or off');
    T.ok(!(cf.extra || {}).int && !(on.cfg.extra || {}).int && off.cfg.extra.int === 20, 'on: the Use comes from the worn item (not twice); off: +20 with your buffs, in a copy of the settings');
  });
})();
