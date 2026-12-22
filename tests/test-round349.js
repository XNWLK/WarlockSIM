// Round 349 tests — the user: "couldn't get the sim to value Jewel of the Guard Captain over Royal Seal of Eldre'Thalas with the
// zone set to Forest / Grassland, Wrack DS".
//  * The engine takes the plain stats from cfg.gear but every item EFFECT (a trinket's equip / proc / use, other items' effects,
//    set effects, weapon enchant effects, the pre-pull Use, HP5) from cfg.gearBuilder. The gear builder's "compare" (⇄) and
//    Best combination added only the sheet change to cfg.gear and left cfg.gearBuilder on the worn items: the new item's effects
//    never counted (Jewel's +16 spell power in Forest areas), the worn one's still did.
//  * app/gear-builder.js WL.gearSwapCfg (with WL.gearSwapAfter / WL.gearSwapDiff): the settings with the swap made — cfg.gear +
//    the sheet change AND cfg.gearBuilder = the gear after the swap (a new main-hand weapon with its enchant, WL.gearFixWeapon).
//    gbOptCfg and gbCompare (app/app.js) use it; in a gear-list mode each build swaps the slot in its own list (WL.cfgFor).
//  * WL.gearFxWorth / WL.itemFxWorth: the effects' rough spell-power worth, for "Weights say" of compare (new minus worn), the
//    slots' values and the item list; "What should I get next?" (WL.nextGearValuer) uses the same function.
(function () {
  var JEWEL = 270225, SEAL = 18467, WA = 272438, TOEP = 18820;
  var APP = (function () { try { var x = new XMLHttpRequest(); x.open('GET', '../app/app.js', false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } })();
  function bld(k) { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); }
  var B = bld('wrack_ds');
  function base(zone, mode) {                            // the default settings, Phase 1 BiS (or `mode`), in a zone
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); c.gearMode = mode === undefined ? 'p1Bis' : mode; c.fight.zone = zone || ''; c.fight.bossType = '';
    return c;
  }
  // Wrack DS's Phase 1 list with these trinkets, worn directly (the gear builder's own numbers): the reference
  function worn(zone, t1, t2) {
    var c = JSON.parse(JSON.stringify(WL.cfgFor(B, base(zone))));
    c.gearMode = null; c.gearBuilder.slots.trinket1 = { id: t1 }; c.gearBuilder.slots.trinket2 = { id: t2 };
    var s = WL.gearSheet(c.gearBuilder, c).sheet; WL.GEAR_STAT_KEYS.forEach(function (k) { c.gear[k] = s[k]; }); c.gear.critIncludesAll = false;
    return c;
  }
  function st(c) { return WL.computeStats(B, 'human', c); }
  function ids(c) { return WL.equippedTrinkets(c).map(function (x) { return x.id; }); }
  function legacy(c0, gb, slot, entry) {                 // rounds 148–348: the sheet change only, cfg.gearBuilder kept
    var d = WL.gearSwapDelta(gb, slot, entry, c0).delta, c1 = JSON.parse(JSON.stringify(c0));
    WL.GEAR_STAT_KEYS.forEach(function (k) { c1.gear[k] = WL.gearRound((c1.gear[k] || 0) + d[k]); });
    return c1;
  }

  T.run('round 349: a gear swap wears the new item for its effects', function () {
    T.group('round 349: the data');
    T.ok(WL.TRINKET_FX[JEWEL] && WL.TRINKET_FX[JEWEL].equip.sp === 16 && WL.TRINKET_FX[JEWEL].equip.zones.forest, 'Jewel of the Guard Captain: +16 spell power in Forest areas (equip)');
    T.ok(WL.TRINKET_FX[SEAL] && WL.TRINKET_FX[SEAL].equip.vs.demon, 'Royal Seal of Eldre\'Thalas: its equip effect only against Demons');
    var P = WL.gearListsFor('p1Bis').wrack_ds;
    T.ok(P && P.slots.trinket1 === SEAL && P.slots.trinket2 === WA, 'Wrack DS\'s Phase 1 BiS list wears the Seal and Weakness Analyzer');
    T.ok(typeof WL.gearSwapCfg === 'function' && typeof WL.gearSwapAfter === 'function' && typeof WL.gearSwapDiff === 'function' && typeof WL.gearFxWorth === 'function' && typeof WL.itemFxWorth === 'function', 'the helpers (app/gear-builder.js)');

    T.group('round 349: the engine adds a trinket\'s TRINKET_FX stats only through the item list');
    var w0 = worn('forest', SEAL, WA), sj = st(worn('forest', JEWEL, WA)), sn = st(worn('', JEWEL, WA));
    T.near(sj.sp - sn.sp, 16, 1e-9, 'Jewel worn in Forest: +16 spell power over no zone (the equip effect once)');
    T.near(sj.critPct, sn.critPct, 1e-9, '… and no extra crit: its stats { sp: 8, critPct: 0.5 } count once, from the sheet');
    T.eq(WL.gearSheet(worn('', JEWEL, WA).gearBuilder, w0).items.sp - WL.gearSheet(worn('', SEAL, WA).gearBuilder, w0).items.sp, 8 - 18, 'the sheet: Jewel 8, Seal 18 spell power (item stats)');

    T.group('round 349: compare (gbCompare) in a gear-list mode — each build swaps its own list');
    var cfg = base('forest'), c0 = JSON.parse(JSON.stringify(WL.cfgFor(B, cfg))), r = WL.gearSwapCfg(c0, c0.gearBuilder, 'trinket1', { id: JEWEL }), c1 = r.cfg;
    T.eq(c0.gearMode, 'p1Bis:applied', '"now": the build\'s own list (WL.cfgFor)');
    T.eq(c1.gearMode, 'p1Bis:applied', '"with": stays applied …');
    T.ok(WL.cfgFor(B, c1) === c1, '… so WL.cfgFor does not put the list back over the swap');
    T.eq(c1.gearBuilder.slots.trinket1.id, JEWEL, 'the gear builder of "with" wears the Jewel');
    T.eq(c0.gearBuilder.slots.trinket1.id, SEAL, '"now" is not changed (a copy)');
    T.ok(c1.gearBuilder.on === true, 'the list\'s gear builder is on');
    T.ok(ids(c1).indexOf(JEWEL) >= 0 && ids(c1).indexOf(SEAL) < 0, 'its trinkets: the Jewel, not the Seal');
    var s1 = st(c1), sw = st(worn('forest', JEWEL, WA)), sl = st(legacy(c0, c0.gearBuilder, 'trinket1', { id: JEWEL }));
    T.near(s1.sp, sw.sp, 0.011, '"with" = the Jewel worn directly: spell power ' + s1.sp);
    T.near(s1.critPct, sw.critPct, 0.011, '… crit');
    T.ok(s1.breakdown.some(function (x) { return x.stat === 'sp' && x.source === 'Jewel of the Guard Captain' && x.value === 16; }), '… with the Jewel\'s +16 in the breakdown');
    T.near(s1.sp - sl.sp, 16, 0.011, 'rounds 148–348 (the sheet change only) missed the +16');
    T.near(st(c0).sp - s1.sp, 10 - 16, 0.011, 'Seal → Jewel in Forest: −10 spell power of stats, +16 of effect');
    var noZone = WL.gearSwapCfg(JSON.parse(JSON.stringify(WL.cfgFor(B, base('')))), WL.cfgFor(B, base('')).gearBuilder, 'trinket1', { id: JEWEL }).cfg;
    T.near(st(noZone).sp, st(worn('', JEWEL, WA)).sp, 0.011, 'no zone: no +16');

    T.group('round 349: Best combination (gbOptCfg) — the gear builder shows the list, the pick is worn');
    var page = base('forest'), gbShown = JSON.parse(JSON.stringify(WL.cfgFor(B, page).gearBuilder));   // as preBisShow: the gear builder = the list
    var pc = JSON.parse(JSON.stringify(page)); pc.gearBuilder = gbShown; var sh = WL.gearSheet(gbShown, pc).sheet; WL.GEAR_STAT_KEYS.forEach(function (k) { pc.gear[k] = sh[k]; });
    var oc = WL.gearSwapCfg(pc, gbShown, { trinket1: { id: JEWEL }, trinket2: { id: WA } }).cfg;
    oc.gearMode = null;                                   // gbOptCfg's own line
    T.ok(gbShown.slots.trinket1.id === SEAL && oc.gearBuilder.slots.trinket1.id === JEWEL, 'the pick is worn by the copy, the gear builder keeps the Seal');
    T.near(st(oc).sp, sw.sp, 0.011, 'the pick fights as worn directly (+16 in Forest)');
    T.eq(WL.gearSwapCfg(pc, gbShown, { trinket1: { id: JEWEL } }).cfg.gearMode, null, 'a list mode not applied yet becomes null (these numbers)');

    T.group('round 349: an on-use trinket');
    var u = WL.gearSwapCfg(c0, c0.gearBuilder, 'trinket2', { id: TOEP }).cfg;
    T.ok(ids(u).indexOf(TOEP) >= 0 && ids(u).indexOf(WA) < 0 && ids(u).indexOf(SEAL) >= 0, 'Talisman of Ephemeral Power in, Weakness Analyzer out, the Seal stays');
    T.ok(ids(legacy(c0, c0.gearBuilder, 'trinket2', { id: TOEP })).indexOf(WA) >= 0, 'rounds 148–348: the old trinket\'s use still fought');
    var t = WL.gearSwapCfg(c0, c0.gearBuilder, 'trinket2', null).cfg;
    T.ok(ids(t).indexOf(WA) < 0 && !t.gearBuilder.slots.trinket2, 'taking a trinket off: its use is gone');

    T.group('round 349: a weapon, the builder off, the pre-pull Use');
    var mh = WL.gearSwapCfg(c0, c0.gearBuilder, 'mainHand', { id: 13937 });   // Headmaster's Charge: a two-hander with a pre-pull Use
    T.ok(mh.after.slots.mainHand.id === 13937 && !mh.after.slots.offHand && mh.after.enchants.mainHand && mh.after.enchants.mainHand.id === WL.TWO_HAND_ENCHANT, 'a two-hander: +65 Spell Power on it, the off hand empty (WL.gearFixWeapon)');
    T.ok(mh.cfg.gearBuilder === mh.after && WL.prepullFx(mh.cfg).length === 1 && !(mh.cfg.extra || {}).int, 'its Use comes from the worn staff (the engine), not again from cfg.extra');
    T.eq(mh.prepull.int, 20, '… the change still says +20 (shown in compare)');
    var off = JSON.parse(JSON.stringify(worn('forest', SEAL, WA))); off.gearBuilder.on = false;
    var oo = WL.gearSwapCfg(off, off.gearBuilder, 'trinket1', { id: JEWEL }).cfg;
    T.ok(oo.gearBuilder.on === false && ids(oo).length === 0 && ids(off).length === 0, 'the gear builder off: neither side has item effects (it stays off)');
    T.near(oo.gear.sp - off.gear.sp, -10, 1e-9, '… only the stat change');

    T.group('round 349: the effects\' rough worth (stat-weight estimates)');
    var gS = worn('forest', SEAL, WA).gearBuilder, gJ = worn('forest', JEWEL, WA).gearBuilder;
    T.near(WL.gearFxWorth(gJ, base('forest')) - WL.gearFxWorth(gS, base('forest')), 16, 1e-9, 'compare\'s "Weights say": Jewel − Seal = +16 spell power in Forest');
    T.near(WL.gearFxWorth(gJ, base('')) - WL.gearFxWorth(gS, base('')), 0, 1e-9, '… 0 without a zone');
    var dem = base('forest'); dem.fight.bossType = 'demon';
    T.near(WL.gearFxWorth(gJ, dem) - WL.gearFxWorth(gS, dem), 16 - 18, 1e-9, '… against Demons the Seal\'s +18 counts');
    T.eq(WL.itemFxWorth(JEWEL, base('forest')), 16, 'an item\'s own effect (the item list, the slots)');
    T.eq(WL.itemFxWorth(SEAL, base('forest')), 0, '… the Seal outside a Demon fight: 0');
    T.ok(WL.gearFxKey(gJ) !== WL.gearFxKey(gS) && WL.gearFxKey(gS) === WL.gearFxKey(JSON.parse(JSON.stringify(gS))), 'the effects\' signature tells the two apart (compare runs even when no stat changes)');
    if (WL.nextGearValuer) {
      var W = { sp: 0.5, hitPct: 10, critPct: 8, hastePct: 0, int: 0.2, pierce: 0, spellPen: 0 }, val = WL.nextGearValuer({ build: B, race: 'human', cfg: base('forest'), gb: gS, w: W, share: { shadow: 1, fire: 0 } });
      T.near(val(gJ) - val(gS), WL.gearValue({ sp: -10, critPct: 0.5 }, W, { shadow: 1, fire: 0 }).dps + 16 * W.sp, 1e-9, '"What should I get next?" values the Jewel\'s +16 too (WL.gearFxWorth)');
    }

    T.group('round 349: the fights');
    var n = 150, run = function (c) { var x = JSON.parse(JSON.stringify(c)); x.fight.seed = 4242; return WL.statWeightRun(B, 'human', x, n, null); };
    var dWith = run(c1), dWorn = run(worn('forest', JEWEL, WA)), dLeg = run(legacy(c0, c0.gearBuilder, 'trinket1', { id: JEWEL })), dNow = run(c0);
    T.near(dWith, dWorn, 0.5, 'compare\'s "with" fights as the Jewel worn directly (' + dWith.toFixed(1) + ' / ' + dWorn.toFixed(1) + ' DPS, the same fights)');
    T.ok(dWith > dLeg, 'more DPS than rounds 148–348 gave it (' + dLeg.toFixed(1) + ')');
    T.ok(dWith > dNow, 'Jewel beats the Seal in Forest for Wrack DS (' + dWith.toFixed(1) + ' against ' + dNow.toFixed(1) + ' DPS)');

    T.group('round 349: the page');
    if (!APP) { T.warn('app/app.js not readable here (file://)'); return; }
    var fn = function (name) { var i = APP.indexOf('function ' + name + '('); return i < 0 ? '' : APP.slice(i, APP.indexOf('\n  }\n', i)); };
    T.ok(/WL\.gearSwapCfg\(cfg, gb\(\), pick\)/.test(fn('gbOptCfg')) && /c\.gearMode = null/.test(fn('gbOptCfg')), 'Best combination: WL.gearSwapCfg, these numbers');
    T.ok(/g0 = c0\.gearBuilder \|\| g, x = WL\.gearSwapCfg\(c0, g0/.test(fn('gbCompare')) && /WL\.cfgFor\(b, cfg\)/.test(fn('gbCompare')), 'compare: WL.gearSwapCfg on each build\'s own settings (its list)');
    T.ok(/WL\.gearFxKey/.test(fn('gbCompare')) && /fxSp/.test(fn('gbCompare')) && /r\.c\[2\]\.fxSp/.test(fn('renderGbCmp')), 'compare: runs for an effect alone; "Weights say" counts the effects');
    T.ok(/WL\.itemFxWorth\(x\.id, cfg\)/.test(fn('gbHitsHtml')) && /WL\.itemFxWorth\(/.test(fn('gbSlotHtml')), 'the item list and the slots value an item\'s effect the same way');
    T.ok(APP.indexOf('function gbExtraAdd(') < 0, 'no cfg.extra on top of a worn Use (WL.gearSwapCfg does it only with the builder off)');
  });
})();
