// Round 350 tests — Headmaster's Charge (party member) (user, 2026-12-14: "the headmaster's charge 20 int party buff does not
// stack with another headmaster's charge buff" → "sure, add it") [A136]: a raid-buff switch, off by default — another party
// member uses Headmaster's Charge before the pull: +20 Intellect as a buff, worn staff or not. While it is on, your own
// Headmaster's Charge Use adds nothing (the two do not stack): the staff then counts its item stats only.
//  * data/config.js buffs.headmastersCharge (samePrepull 13937, notMax); data/icons.js buff_headmastersCharge.
//  * data/trinkets.js: WL.prepullReplaced, WL.prepullFx / WL.gearPrepull / WL.itemValueStats / WL.itemFxText with the buffs.
//  * engine/stats.js: its own line in the breakdown; the staff's Use line gone.
//  * app/gear-builder.js WL.gearSwapDiff / WL.gearSwapCfg (Compare, Best combination), app/next-gear.js (What should I get next?).
//  * engine/settings-code.js: codes carry it; older codes and the page's defaults leave it off. Not in the "max" buffs.
(function () {
  var HM = 13937, IRON = 20220, ROD = 18534, K = 'headmastersCharge';
  var APP = (function () { try { var x = new XMLHttpRequest(); x.open('GET', '../app/app.js', false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } })();
  var B = WL.BUILDS.filter(function (b) { return b.key === 'demo_pact_succ_sb'; })[0];
  var NOPCT = { key: 'r350', short: 'x', name: 'x', talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: [] };
  function cfg(slots, buffs, cons) {                      // bare settings: only these buffs and consumables
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); c.gearMode = null;
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = (buffs || []).indexOf(k) >= 0; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = (cons || []).indexOf(k) >= 0; });
    c.gearBuilder = { on: !!slots, slots: {}, enchants: {}, manual: {} };
    Object.keys(slots || {}).forEach(function (k) { c.gearBuilder.slots[k] = typeof slots[k] === 'object' ? slots[k] : { id: slots[k] }; });
    return c;
  }
  function st(c, race, b) { return WL.computeStats(b || NOPCT, race || 'human', c); }
  function src(c, re) { return st(c).breakdown.filter(function (x) { return x.stat === 'int' && re.test(x.source); }); }

  T.run('round 350: Headmaster\'s Charge (party member) — the switch', function () {
    T.group('round 350: the data');
    var b = WL.DEFAULT_CONFIG.buffs[K];
    T.ok(b && b.name === "Headmaster's Charge (party member)" && b.id === 18264 && b.int === 20, 'a raid buff: Headmaster\'s Charge (party member), spell 18264, +20 Intellect');
    T.ok(b.samePrepull === HM && WL.ITEM_FX[HM] && WL.ITEM_FX[HM].prepull.int === 20, '… the same buff as the staff\'s own Use (13937)');
    T.ok(!b.group && !b.excl && !b.requires && !b.overwritesElixir, '… stacks with the other raid buffs and the elixirs');
    T.eq(b.on, false, 'off by default (the engine\'s defaults)');
    T.ok(b.notMax === true, 'not part of the "max" buffs');
    T.ok(!!(WL.ICONS || {}).buff_headmastersCharge, 'it has an icon');
    T.ok(/Gives 20 additional intellect/.test(b.text || ''), 'its tooltip text: the staff\'s in-game Use line');

    T.group('round 350: the page\'s defaults are unchanged');
    var d = WL.pageDefaultConfig();
    T.eq(d.buffs[K].on, false, 'off on the page by default');
    T.ok(WL.PAGE_BUFFS_ON.indexOf(K) < 0, 'not in WL.PAGE_BUFFS_ON');
    T.eq(JSON.stringify(Object.keys(d.buffs).filter(function (k) { return d.buffs[k].on; })), JSON.stringify(['arcaneIntellect', 'markOfTheWild', 'fortitude', 'divineSpirit', 'blessingOfKings', 'concentrationAura', 'blessingOfWisdom', 'manaSpring', 'restorativeTotems', 'moonkinAura']),
      'the page\'s raid buffs: the same ten as before');
    T.ok(WL.defaultSnapshot().buffs.indexOf(K) < 0, 'the default settings snapshot leaves it out');
  });

  T.run('round 350: +20 Intellect, and it does not stack with your own Headmaster\'s Charge', function () {
    T.group('round 350: on, without the staff');
    T.near(st(cfg(null, [K])).int - st(cfg(null)).int, 20, 1e-9, 'no gear builder: +20 Intellect');
    T.near(st(cfg({ mainHand: IRON }, [K])).int - st(cfg({ mainHand: IRON })).int, 20, 1e-9, 'another staff worn: +20 Intellect');
    var a = st(cfg({ mainHand: IRON })), b = st(cfg({ mainHand: IRON }, [K]));
    T.near(b.critPct - a.critPct, 20 / 60, 1e-9, 'crit from Intellect +20 / 60');
    T.near(b.maxMana - a.maxMana, 300, 1e-9, '+300 mana');
    T.near(st(cfg({ mainHand: IRON }, [K, 'blessingOfKings'])).int - st(cfg({ mainHand: IRON }, ['blessingOfKings'])).int, 22, 1e-9, 'Blessing of Kings multiplies it: +22');
    T.near(st(cfg({ mainHand: IRON }, [K, 'arcaneIntellect'], ['elixirOwl'])).int - st(cfg({ mainHand: IRON }, ['arcaneIntellect'], ['elixirOwl'])).int, 20, 1e-9, 'stacks with Arcane Intellect and the elixirs');
    var line = src(cfg({ mainHand: IRON }, [K]), /^Headmaster's Charge/);
    T.ok(line.length === 1 && line[0].source === "Headmaster's Charge (party member)" && line[0].value === 20, 'the stats list it as its own line: ' + (line[0] && line[0].source));
    T.ok(st(cfg(null, [K])).gearCritPct === st(cfg(null)).gearCritPct, 'a buff, not gear');

    T.group('round 350: on, wearing the staff — +20 in total, not +40');
    T.near(st(cfg({ mainHand: HM }, [K])).int - st(cfg({ mainHand: IRON })).int, 20, 1e-9, 'staff + party member\'s buff: +20 Intellect in total');
    T.near(st(cfg({ mainHand: HM }, [K])).int, st(cfg({ mainHand: HM })).int, 1e-9, '… the same as the staff alone');
    T.near(st(cfg({ mainHand: HM }, [K])).int, st(cfg({ mainHand: IRON }, [K])).int, 1e-9, '… and the same as the buff alone');
    T.near(st(cfg({ mainHand: HM }, [K, 'blessingOfKings', 'arcaneIntellect'])).int - st(cfg({ mainHand: IRON }, ['blessingOfKings', 'arcaneIntellect'])).int, 22, 1e-9, 'with Kings and Arcane Intellect: +22, not +44');
    T.eq(WL.prepullFx(cfg({ mainHand: HM }, [K])).length, 0, 'WL.prepullFx: the staff\'s Use is left out');
    T.eq(WL.prepullFx(cfg({ mainHand: HM })).length, 1, '… and still there with the switch off');
    T.eq(JSON.stringify(Object.keys(WL.prepullReplaced(cfg({ mainHand: HM }, [K])))), '["13937"]', 'WL.prepullReplaced names the staff');
    T.eq(Object.keys(WL.prepullReplaced(cfg({ mainHand: HM }))).length, 0, '… none with the switch off');
    T.eq(src(cfg({ mainHand: HM }, [K]), /Use before the pull/).length, 0, 'the stats: no "Use before the pull" line');
    var l2 = src(cfg({ mainHand: HM }, [K]), /^Headmaster's Charge \(party member\)/);
    T.ok(l2.length === 1 && l2[0].value === 20 && /does not stack/.test(l2[0].source), '… the buff\'s line says the staff\'s Use does not stack: ' + (l2[0] && l2[0].source));
    var offG = cfg({ mainHand: HM }, [K]); offG.gearBuilder.on = false;
    T.near(st(offG).int - st(cfg(null)).int, 20, 1e-9, 'gear builder off: the buff\'s +20 only');
    var w = WL.workerCfg(cfg({ mainHand: HM }, [K]));
    T.ok(WL.prepullFx(w).length === 0 && st(w).int === st(cfg({ mainHand: HM }, [K])).int, 'WL.workerCfg: the same');

    T.group('round 350: the text');
    var fx = WL.ITEM_FX[HM], plain = 'Use: +20 Intellect for 15 min (10 min cooldown): used before the pull, up the whole fight, stacks with your buffs and elixirs';
    T.eq(WL.itemFxText(fx), plain, 'without settings: as in round 300');
    T.eq(WL.itemFxText(fx, cfg({ mainHand: HM })), plain, 'switch off: as in round 300');
    T.ok(/^Use: \+20 Intellect .* — but not with the same buff from Headmaster's Charge \(party member\), which is on \(Buffs\): your own Use adds nothing$/.test(WL.itemFxText(fx, cfg({ mainHand: HM }, [K]))), 'switch on: says the Use adds nothing');

    T.group('round 350: in the fight');
    var f = cfg({ mainHand: HM }, [K]), f0 = cfg({ mainHand: HM }), f1 = cfg({ mainHand: IRON }, [K]);
    f.fight.iterations = f0.fight.iterations = f1.fight.iterations = 5;
    var r = WL.simulate(B, 'orc', f), r0 = WL.simulate(B, 'orc', f0), r1 = WL.simulate(B, 'orc', f1);
    T.near(r.dps, r0.dps, 1e-9, 'staff + buff: the same fights as the staff alone');
    T.near(r1.dps, r0.dps, 1e-9, 'buff without the staff: the same fights as the staff alone (+20 Intellect either way)');
  });

  T.run('round 350: the staff\'s value has no Intellect from its Use', function () {
    var W = { sp: 1, hitPct: 8, critPct: 7, hastePct: 8, int: 0.5, pierce: 0.3 }, S = WL.ITEMS[HM].stats;
    var on = cfg({ mainHand: ROD }, [K]), off = cfg({ mainHand: ROD });

    T.group('round 350: the gear builder\'s values');
    T.ok(WL.itemValueStats(HM, S, on) === S && !WL.itemValueStats({ id: HM }, S, on).int && !WL.itemValueStats({ custom: { id: HM } }, {}, on).int, 'switch on: the item\'s value has its stats only');
    T.eq(WL.itemValueStats(HM, S, off).int, 20, 'switch off: +20 Intellect as before');
    T.eq(WL.itemValueStats(HM, S).int, 20, 'no settings: +20 Intellect as before');
    T.near(WL.gearValue(WL.itemValueStats(HM, S, on), W).dps, WL.gearValue(S, W).dps, 1e-9, 'its DPS value: the item stats only');
    T.eq(WL.gearPrepull(cfg({ mainHand: HM }).gearBuilder, on).int, 0, 'WL.gearPrepull with the switch on: 0 (the gear summary)');
    T.eq(WL.gearPrepull(cfg({ mainHand: HM }).gearBuilder, off).int, 20, '… off: 20');
    T.eq(WL.gearPrepull(cfg({ mainHand: HM }).gearBuilder).int, 20, '… no settings: 20');

    T.group('round 350: Compare and Best combination');
    var G = on.gearBuilder;
    var d = WL.gearSwapDelta(G, 'mainHand', { id: HM }, on), d0 = WL.gearSwapDelta(G, 'mainHand', { id: HM }, off);
    T.ok(d.prepull.int === 0 && d.delta.int === -20, 'Rod → Headmaster\'s, switch on: sheet −20 Intellect (the Rod\'s), Use +0');
    T.eq(d0.prepull.int, 20, '… switch off: Use +20 (as in round 300)');
    T.eq(WL.gearSwapDelta(cfg({ mainHand: HM }).gearBuilder, 'mainHand', { id: ROD }, on).prepull.int, 0, 'and back: 0');
    var sw = WL.gearSwapCfg(on, G, 'mainHand', { id: HM });
    T.near(st(sw.cfg).int, st(on).int - 20, 1e-9, 'builder on: the fight loses the Rod\'s 20 Intellect, the Use gives none');
    var offB = Object.assign({}, on, { gearBuilder: Object.assign({}, G, { on: false }) }), sw2 = WL.gearSwapCfg(offB, offB.gearBuilder, 'mainHand', { id: HM });
    T.ok(!(sw2.cfg.extra || {}).int && st(sw2.cfg).int === st(offB).int - 20, 'builder off: no +20 added to your buffs (cfg.extra)');
    var sw0 = WL.gearSwapCfg(off, off.gearBuilder, 'mainHand', { id: HM });
    T.near(st(sw0.cfg).int, st(off).int, 1e-9, 'switch off: −20 on the sheet, +20 Use (as in round 349)');

    T.group('round 350: What should I get next?');
    var val = WL.nextGearValuer({ build: B, race: 'orc', cfg: on, gb: G, w: W, share: { shadow: 1, fire: 0 } });
    var withIt = val(WL.nextGearAfter(G, 'mainHand', HM)), keep = WL.ITEM_FX[HM]; delete WL.ITEM_FX[HM];
    var without; try { without = val(WL.nextGearAfter(G, 'mainHand', HM)); } finally { WL.ITEM_FX[HM] = keep; }
    T.near(withIt - without, 0, 1e-9, 'switch on: the Use adds nothing to its value');
    var val0 = WL.nextGearValuer({ build: B, race: 'orc', cfg: off, gb: off.gearBuilder, w: W, share: { shadow: 1, fire: 0 } });
    var w0 = val0(WL.nextGearAfter(G, 'mainHand', HM)); delete WL.ITEM_FX[HM];
    var wo0; try { wo0 = val0(WL.nextGearAfter(G, 'mainHand', HM)); } finally { WL.ITEM_FX[HM] = keep; }
    T.near(w0 - wo0, 10, 1e-9, 'switch off: +20 Intellect × its weight (as in round 300)');
  });

  T.run('round 350: settings codes, links and presets', function () {
    T.group('round 350: settings codes');
    var c = WL.pageDefaultConfig(); c.buffs[K].on = true;
    var o = WL.decodeSettings(WL.encodeSettings(c));
    T.ok(o.buffs.indexOf(K) >= 0, 'a code carries it');
    var back = WL.pageDefaultConfig(), unk = WL.applySettings(back, o);
    T.ok(back.buffs[K].on === true && unk.indexOf('buffs.' + K) < 0, '… and turns it back on (a known name)');
    var o2 = WL.decodeSettings(WL.encodeSettings(WL.pageDefaultConfig())), back2 = WL.pageDefaultConfig(); back2.buffs[K].on = true;
    WL.applySettings(back2, o2);
    T.eq(back2.buffs[K].on, false, 'a code with it off switches it off');
    var old = { v: 1, buffs: ['arcaneIntellect', 'blessingOfKings'], debuffs: [], cons: [] }, back3 = WL.pageDefaultConfig(); back3.buffs[K].on = true;
    WL.applySettings(back3, old);
    T.eq(back3.buffs[K].on, false, 'an older code (made before it existed): off');
    T.ok(!('buffs' in WL.settingsDiff(WL.defaultSnapshot())), 'the page\'s defaults: a link carries no buffs');
    var m = WL.settingsMerge({}, WL.defaultSnapshot());
    T.ok(m.buffs.indexOf(K) < 0, 'an older link without buffs opens with it off');
    var sn = WL.settingsSnapshot(c), dd = WL.settingsDiff(sn);
    T.ok(dd.buffs && dd.buffs.indexOf(K) >= 0 && WL.settingsMerge(dd).buffs.indexOf(K) >= 0, 'a link made with it on carries it');

    T.group('round 350: the presets are unchanged');
    if (!APP) return;
    var fn = function (n) { var mm = APP.match(new RegExp('  function ' + n + '\\([\\s\\S]*?\\n  }')); return mm ? mm[0] : ''; };
    T.ok(/b\.notMax[\s\S]*b\.on = false/.test(fn('applySidePreset')), 'the quick setup\'s Max (and the Full buffs preset made from it) leave it off');
    T.ok(/WL\.gearPrepull\(g, cfg\)/.test(fn('gbSummaryHtml')) && /buffs: cfg\.buffs/.test(fn('gbSummaryHtml')), 'the gear summary counts the Use with your buffs');
    T.ok(/WL\.itemValueStats\(e, it\.stats, cfg\)/.test(fn('gbSlotHtml')) && /WL\.itemValueStats\(x\.id, x\.it\.stats, cfg\)/.test(fn('gbHitsHtml')) && /WL\.itemValueStats\(h\.x\.id, it\.stats, cfg\)/.test(fn('gbHitsHtml')), 'the slots and the item list value it with your buffs');
  });
})();
