// Round 342 tests — the user: "when you calculate items like book of the dead that have a pet or zarlas for example, calculate
// the dps without the pet but add a note to it saying how much the pet would add. this would make the book weaker than therazanes
// for example, which is more realistic"; then picked "Off by default, can turn on".
//  * data/config.js cfg.itemSummons: false. The on-uses that summon a creature (use.summon: Book of the Dead's Summoned
//    Skeleton, Zarla's Snack Pouch's Black Dragon Whelp, Cannonball Runner's Scarlet Cannon) are only used with it on; off,
//    the items bring their stats. On = the fights of round 341, bit for bit.
//  * Settings codes and share links carry it; a code or link from before round 342 opens with it on (the summons counted then):
//    a code without itemSummons → on; a link without payload i that left it out → on (WL.shareSnapshot, as level resistance in
//    round 336).
//  * The item lists (gear builder, next gear) value Book of the Dead's use (about) only with it on; the items' notes say what
//    the creature would add (WL.itemSummonNote, WL.ITEM_SUMMON_DPS).
//  * "Count item summons" in Fight & pets → Options, on both layouts.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var BOOK = 13353, ZARLA = 276744, CANNON = 13382, GRIM = 17067;
  function bld(k) { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); }
  function cfgOf(k, on, t2) {
    var c = WL.cfgFor(bld(k), WL.pageDefaultConfig ? WL.pageDefaultConfig() : JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)));
    c = JSON.parse(JSON.stringify(c)); c.fight.iterations = 100; c.itemSummons = on;
    if (t2) c.gearBuilder.slots.trinket2 = { id: t2 };
    // round 342: Shadow Demo's Phase 1 list wears Therazane's Touch now (Book of the Dead without its Skeleton loses); these
    // checks are about the Book's Skeleton, so Shadow Demo wears the Book in the off hand here (with Sageblade, as the list did)
    // 2026-12-14 raid item buff, Phase 1 search rerun: the list wields the Soulrip Staff (two-hander, no off hand) now, so Shadow
    // Demo wears the round-342 weapons here: Sageblade with Revelation + Book of the Dead
    if (k === 'demo_pact_succ_sb' && !(c.gearBuilder.slots.offHand && c.gearBuilder.slots.offHand.id === BOOK)) {
      c.gearBuilder.slots.mainHand = { id: 22383 }; c.gearBuilder.slots.offHand = { id: BOOK };
      c.gearBuilder.enchants = c.gearBuilder.enchants || {}; c.gearBuilder.enchants.mainHand = { id: 8217 }; delete c.gearBuilder.enchants.offHand;
    }
    return c;
  }
  var SD0 = bld('demo_pact_succ_sb');
  function rows(r) { return Object.keys(r.bySpell || {}).filter(function (k) { return /^trinket:/.test(k); }); }
  // The engine of round 341: no summon tag on any item, so every use counts whatever the setting.
  function untagged(f) {
    var saved = [];
    [WL.TRINKET_FX, WL.ITEM_FX].forEach(function (M) { Object.keys(M).forEach(function (id) { var u = M[id].use; if (u && u.summon) { saved.push([u, u.summon]); delete u.summon; } }); });
    try { return f(); } finally { saved.forEach(function (x) { x[0].summon = x[1]; }); }
  }

  T.run('round 342: item summons off by default', function () {
    T.group('round 342: the setting and the items');
    T.eq(WL.DEFAULT_CONFIG.itemSummons, false, 'cfg.itemSummons is off by default (the user picked "Off by default, can turn on")');
    if (WL.pageDefaultConfig) T.eq(WL.pageDefaultConfig().itemSummons, false, 'the page\'s default settings: off');
    var tagged = [];
    [['TRINKET_FX', WL.TRINKET_FX], ['ITEM_FX', WL.ITEM_FX]].forEach(function (p) { Object.keys(p[1]).forEach(function (id) { var u = p[1][id].use; if (u && u.summon) tagged.push(+id + ':' + u.summon); }); });
    T.eq(tagged.sort().join(', '), [BOOK + ':Summoned Skeleton', GRIM + ':Summoned Skeleton', CANNON + ':Scarlet Cannon', ZARLA + ':Black Dragon Whelp'].sort().join(', '), 'exactly four items summon a creature: ' + tagged.join(', '));
    // Xn: "also the ancient cornerstone grimoire skeleton and the book of the dead skeleton are the same"
    var g = WL.ITEM_FX[GRIM];
    T.ok(g && g.name === 'Ancient Cornerstone Grimoire' && g.slot === 'offHand' && WL.ITEMS[GRIM] && WL.ITEMS[GRIM].slot === 'offHand', 'Ancient Cornerstone Grimoire (17067) is in WL.ITEM_FX, worn in the off hand');
    T.eq(JSON.stringify(g && g.use), JSON.stringify(WL.ITEM_FX[BOOK].use), 'its use = Book of the Dead\'s: the same Summoned Skeleton, 60 s, 15 min cooldown, the same swings and attack table');
    T.ok(g && g.use !== WL.ITEM_FX[BOOK].use && g.about === WL.ITEM_FX[BOOK].about, 'a copy of it (not the same object), with the same rough worth (' + (g && g.about) + ' spell power)');
    T.ok(WL.itemSummonOff(WL.pageDefaultConfig ? WL.pageDefaultConfig() : WL.DEFAULT_CONFIG, g.use) && WL.itemFxAbout(g, {}) === 0 && WL.itemFxAbout(g, { itemSummons: true }) === g.about, 'off by default (Count item summons), worth nothing then');
    var gc = function (on) { var c = cfgOf('demo_pact_succ_sb', on); c.gearBuilder.slots.offHand = { id: GRIM }; return c; };
    T.ok(WL.equippedTrinkets(gc(false)).some(function (x) { return x.id === GRIM; }), 'worn with a one-hander: its use is with the trinkets (slot offHand)');
    var gOn = WL.simulate(SD0, 'orc', gc(true)), gOff = WL.simulate(SD0, 'orc', gc(false));
    T.ok(rows(gOn).indexOf('trinket:' + GRIM) >= 0 && rows(gOff).indexOf('trinket:' + GRIM) < 0, 'in the fight: a Skeleton row only with the setting on');
    T.ok(/Summoned Skeleton is not counted/.test(WL.itemFxText(g, {})), 'its note says so, like the Book\'s');
    T.ok(!WL.TRINKET_FX[280032].use, 'Bolt\'s Charged Eyeball is a proc, not a summon (untouched)');
    T.ok(WL.itemSummonOff({}, WL.ITEM_FX[BOOK].use) && !WL.itemSummonOff({ itemSummons: true }, WL.ITEM_FX[BOOK].use) && !WL.itemSummonOff({}, WL.TRINKET_FX[13965].use), 'WL.itemSummonOff: a summon is off unless cfg.itemSummons; other uses never');
    T.ok(WL.itemFxAbout(WL.ITEM_FX[BOOK], {}) === 0 && WL.itemFxAbout(WL.ITEM_FX[BOOK], { itemSummons: true }) === WL.ITEM_FX[BOOK].about && WL.ITEM_FX[BOOK].about > 0, 'Book of the Dead\'s rough worth for the item lists: 0 off, its about (' + WL.ITEM_FX[BOOK].about + ' spell power) on');
    T.eq(WL.itemFxAbout(WL.ITEM_FX[17780], {}), WL.ITEM_FX[17780].about, 'a proc weapon keeps its worth (Blade of Eternal Darkness)');
    var nOff = WL.itemFxText(WL.ITEM_FX[BOOK], {}), nOn = WL.itemFxText(WL.ITEM_FX[BOOK], { itemSummons: true });
    T.ok(/Summoned Skeleton is not counted/.test(nOff) && /it would add about \+\d+ DPS/.test(nOff) && /off by default/.test(nOff), 'the Book\'s note, off: ' + nOff.replace(/^.*not your demon[^.]*\. /, ''));
    T.ok(/Summoned Skeleton is counted/.test(nOn), 'the Book\'s note, on: ' + nOn.replace(/^.*not your demon[^.]*\. /, ''));
    T.ok(WL.ITEM_SUMMON_DPS['Book of the Dead'] >= 10 && WL.ITEM_SUMMON_DPS["Zarla's Snack Pouch"] >= 4 && WL.ITEM_SUMMON_DPS['Cannonball Runner'] >= 4, 'the measured worth of each creature is in the notes');
    T.ok(/Black Dragon Whelp is not counted/.test(WL.itemSummonNote(WL.TRINKET_FX[ZARLA], {})), 'Zarla\'s Snack Pouch: the same note');

    T.group('round 342: the fights');
    var SD = bld('demo_pact_succ_sb'), FD = bld('demo_pact_fire');
    var sdOn = WL.simulate(SD, 'orc', cfgOf('demo_pact_succ_sb', true)), sdOff = WL.simulate(SD, 'orc', cfgOf('demo_pact_succ_sb', false));
    var sd341 = untagged(function () { return WL.simulate(SD, 'orc', cfgOf('demo_pact_succ_sb', false)); });
    T.ok(WL.equippedTrinkets(cfgOf('demo_pact_succ_sb', true)).some(function (x) { return x.id === BOOK; }), 'Shadow Demo wears Book of the Dead in these fights');
    if (!WL.P1_BIS || WL.P1_BIS.demo_pact_succ_sb.offHand !== BOOK) T.warn('Shadow Demo\'s Phase 1 BiS list no longer wears Book of the Dead (round 342: Therazane\'s Touch; 2026-12-14: the Soulrip Staff): the paired checks put Sageblade + the Book on (cfgOf)');
    T.eq(sdOn.dps, sd341.dps, 'Shadow Demo (Phase 1 BiS, Orc, 100 fights, seed 12345): on = the round 341 engine, bit for bit (' + sdOn.dps.toFixed(3) + ')');
    T.ok(rows(sdOn).indexOf('trinket:' + BOOK) >= 0 && rows(sdOff).indexOf('trinket:' + BOOK) < 0, 'on: a Book of the Dead (Skeleton) row; off: none');
    T.ok(!sdOff.uptimePct || !('tr:offHand' in sdOff.uptimePct) || sdOff.uptimePct['tr:offHand'] === 0, 'off: the Book is never used');
    T.ok(sdOff.dps < sdOn.dps, 'off: Shadow Demo loses the Skeleton (' + (sdOn.dps - sdOff.dps).toFixed(1) + ' DPS in these 100 fights; about 12 in 20 × 1,000)');
    var stOn = WL.computeStats(SD, 'orc', cfgOf('demo_pact_succ_sb', true)), stOff = WL.computeStats(SD, 'orc', cfgOf('demo_pact_succ_sb', false));
    T.ok(stOn.sp === stOff.sp && stOn.int === stOff.int && stOn.schoolSp.shadow === stOff.schoolSp.shadow, 'the Book\'s stats count either way (spell power, Shadow spell power, Intellect)');
    var fdOn = WL.simulate(FD, 'orc', cfgOf('demo_pact_fire', true, ZARLA)), fdOff = WL.simulate(FD, 'orc', cfgOf('demo_pact_fire', false, ZARLA));
    var fd341 = untagged(function () { return WL.simulate(FD, 'orc', cfgOf('demo_pact_fire', false, ZARLA)); });
    T.eq(fdOn.dps, fd341.dps, 'Fire Demo with Zarla\'s Snack Pouch in place of its second trinket: on = the round 341 engine, bit for bit');
    T.ok(rows(fdOn).indexOf('trinket:' + ZARLA) >= 0 && rows(fdOff).indexOf('trinket:' + ZARLA) < 0, 'on: a Black Dragon Whelp (Zarla\'s Snack Pouch) row; off: none');
    var cOff = WL.simulate(FD, 'orc', cfgOf('demo_pact_fire', false, CANNON));
    T.ok(rows(cOff).indexOf('trinket:' + CANNON) < 0, 'off: no Cannonball Runner row either');
    var fdPlain = WL.simulate(FD, 'orc', cfgOf('demo_pact_fire', false)), fdPlainOn = WL.simulate(FD, 'orc', cfgOf('demo_pact_fire', true));
    T.eq(fdPlain.dps, fdPlainOn.dps, 'a list without a summon: the setting changes nothing (Fire Demo, Phase 1 BiS)');

    T.group('round 342: settings codes and share links');
    if (!WL.encodeSettings) { T.warn('engine/settings-code.js is not loaded'); return; }
    var cOn = WL.pageDefaultConfig(); cOn.itemSummons = true;
    T.eq(WL.settingsSnapshot(WL.pageDefaultConfig()).itemSummons, false, 'the snapshot carries it (false at the defaults)');
    var a = WL.pageDefaultConfig(); WL.applySettings(a, WL.decodeSettings(WL.encodeSettings(cOn)));
    T.eq(a.itemSummons, true, 'a code made with it on loads with it on');
    var b = WL.pageDefaultConfig(); b.itemSummons = true; WL.applySettings(b, WL.decodeSettings(WL.encodeSettings(WL.pageDefaultConfig())));
    T.eq(b.itemSummons, false, 'a code made at the defaults loads with it off (on on the page before)');
    var old = WL.settingsSnapshot(WL.pageDefaultConfig()); delete old.itemSummons;   // as a code of rounds 1–341
    var oc = WL.pageDefaultConfig(); WL.applySettings(oc, WL.decodeSettings(WL.SETTINGS_CODE_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(old))))));
    T.eq(oc.itemSummons, true, 'an old code (no itemSummons) loads with it on: the summons counted then');
    var p0 = WL.sharePayload(WL.settingsSnapshot(WL.pageDefaultConfig()));
    T.ok(p0.i === false && JSON.stringify(p0.d) === '{}', 'a new link carries the default (i: false) and no difference');
    T.eq(WL.shareSnapshot(p0).itemSummons, false, '… and opens with it off');
    var pOn = WL.sharePayload(WL.settingsSnapshot(cOn));
    T.ok(pOn.d.itemSummons === true && WL.shareSnapshot(pOn).itemSummons === true, 'a new link with it on: in the differences, opens with it on');
    var oldBase = WL.defaultSnapshot(); delete oldBase.itemSummons; oldBase.levelResist = true;
    var c120 = WL.pageDefaultConfig(); c120.fight.duration = 120; var s120 = WL.settingsSnapshot(c120); delete s120.itemSummons; s120.levelResist = true;
    var dOld = WL.settingsDiff(s120, oldBase);
    T.ok(!('itemSummons' in dOld) && dOld.fight.duration === 120, 'an old link has no itemSummons in its differences');
    var sOld = WL.shareSnapshot({ v: 1, d: dOld, f: 'old', g: WL.PAGE_GEAR_MODE, l: false });
    T.ok(sOld.itemSummons === true && sOld.fight.duration === 120, 'a link of rounds 336–341 (g, l, no i) opens with the summons on (and its 120 s)');
    var sOld2 = WL.shareSnapshot({ v: 1, d: { fight: { duration: 90 } }, f: 'old' });
    T.ok(sOld2.itemSummons === true && sOld2.levelResist === true, 'an older link (no g, l or i): summons on, level resistance on');
    T.eq(WL.shareSnapshot({ v: 1, d: { itemSummons: false }, f: WL.defaultsMark(), g: WL.PAGE_GEAR_MODE, l: false, i: false }).itemSummons, false, 'a link that says off stays off');
    var ac = WL.pageDefaultConfig(); WL.applySettings(ac, sOld);
    T.eq(ac.itemSummons, true, 'applied to the page: the setting is on');
    T.eq(WL.shareSnapshot({ v: 1, s: WL.settingsSnapshot(WL.pageDefaultConfig()) }).itemSummons, false, 'a full snapshot (s) is taken as it is');

    T.group('round 342: the item lists');
    if (WL.nextGearValuer && WL.gearSheet) {
      var gbBook = cfgOf('demo_pact_succ_sb', false).gearBuilder, w = { sp: 1 };
      var vOff = WL.nextGearValuer({ build: SD, race: 'orc', cfg: cfgOf('demo_pact_succ_sb', false), gb: gbBook, w: w, share: null });
      var vOn = WL.nextGearValuer({ build: SD, race: 'orc', cfg: cfgOf('demo_pact_succ_sb', true), gb: gbBook, w: w, share: null });
      T.ok(Math.abs(vOn(gbBook) - vOff(gbBook) - WL.ITEM_FX[BOOK].about) < 1e-6, 'next gear: the Book\'s use is worth its about (' + WL.ITEM_FX[BOOK].about + ' spell power) only with the setting on');
    } else T.warn('app/next-gear.js or app/gear-builder.js not loaded');

    T.group('round 342: the pages');
    var app = src('../app/app.js'), ng = src('../app/next-gear.js'), col = src('../app/new/column.js'), ls = src('../app/layout-switch.js'), html = src('../classic.html'), nhtml = src('../index.html'), part = src('../app/new/html/50-column.html'), mech = src('../MECHANICS.md'), sim = src('../engine/sim.js');
    if (!app || !html || !nhtml || !mech) { T.warn('the page files are not readable (file://)'); return; }
    [['classic.html', html], ['index.html', nhtml], ['app/new/html/50-column.html', part]].forEach(function (x) {
      var m = x[1].match(/<label class="c" for="o_itemSummons" title="([^"]*)"><input id="o_itemSummons" type="checkbox"> ([^<]*)<\/label>/);
      T.ok(m && /Count item summons/.test(m[2]) && /Book of the Dead/.test(m[1]) && /Zarla's Snack Pouch/.test(m[1]) && /Off by default/.test(m[1]), x[0] + ': "' + (m ? m[2] : '?') + '" with its hover text');
      var opt = x[1].indexOf('<legend>Options</legend>'), at = x[1].indexOf('id="o_itemSummons"'), dot = x[1].indexOf('id="o_dotEnd"');
      T.ok(opt >= 0 && at > dot && dot > opt && x[1].indexOf('</fieldset>', opt) > at, x[0] + ': in Fight & pets → Options, after the DoT recast option');
    });
    T.ok(/\$\('o_itemSummons'\)\.checked = !!cfg\.itemSummons;/.test(app) && /cfg\.itemSummons = \$\('o_itemSummons'\)\.checked;/.test(app), 'app.js shows and reads it (both layouts)');
    T.ok(/cfg\.itemSummons = D\.itemSummons;/.test(app), 'app.js: resetting Fight & pets resets it');
    // round 349: through WL.itemFxWorth (the list, the slots) and WL.gearFxWorth (next gear, compare), app/gear-builder.js
    T.ok(/WL\.itemFxWorth\(x\.id, cfg\)/.test(app) && /WL\.gearFxWorth\(gb, a\.cfg\)/.test(ng) && /WL\.itemFxAbout\(f, cfg\)/.test(String(WL.itemFxWorth)) && /WL\.itemFxAbout\(x\.fx, cfg\)/.test(String(WL.gearFxWorth)) &&
      WL.itemFxWorth(BOOK, {}) === 0 && WL.itemFxWorth(BOOK, { itemSummons: true }) === WL.ITEM_FX[BOOK].about, 'the gear builder\'s list and next gear value the Book\'s use through WL.itemFxAbout');
    T.ok(/WL\.itemSummonOff\(cfg, u\)\) return;/.test(app), 'the cooldown timeline shows no row for a summon that is off');
    if (col) T.ok(/itemSummons: 'o_itemSummons'/.test(col) && /'levelResist', 'resModel', 'itemSummons'\]/.test(col), 'new layout: listed under what changed since the run, undone with Fight & pets');
    if (ls) T.ok(/i: WL\.shareDefaults \? WL\.shareDefaults\(\)\.i : false/.test(ls), 'the layout switch carries i');
    if (sim) T.ok(/!\(WL\.itemSummonOff && WL\.itemSummonOff\(cfg, u\)\)/.test(sim), 'engine: a summon that is off is never used (uon)');
    T.ok(/\*\*Count item summons\*\* \(Fight & pets → Options; round 342\): \*\*off by default\*\*/.test(mech), 'MECHANICS.md describes the setting');
  });
})();
