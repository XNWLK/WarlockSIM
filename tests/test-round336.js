// Round 336 tests — the user, about the Fight setting "Level resistance (+24, removed by Curse of the Elements)": "this needs
// to be off by default."
//  * data/config.js combat.levelResist.on: false (rounds 118–335: true). The setting still works the same when on.
//  * Settings codes carry it either way (levelResist true / false); a share link carries only what differs from the defaults
//    of the page that made it, so links made since round 336 say which the default was (payload l, WL.shareDefaults), and a
//    link without l (rounds 140–335) that left levelResist out had it on — it still opens with it on (WL.shareSnapshot).
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }

  T.run('round 336: level resistance off by default', function () {
    T.group('round 336: the default');
    var D = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    T.eq(D.combat.levelResist.on, false, 'level resistance is off by default (user: "this needs to be off by default")');
    T.ok(D.combat.levelResist.perLevel === 8 && D.combat.levelResist.levelDiff === 3, 'still +8 per level, 3 levels when switched on');
    T.eq(WL.levelResist(D), 0, 'no level resistance at the defaults');
    T.eq(WL.effectiveResist(D, 0, 'shadow', false, 0), 0, 'without Curse of the Elements: 0 resistance');
    T.eq(WL.effectiveResist(D, 10, 'fire', false, 0), -10, 'Spell Pierce goes below 0 without the curse too');
    T.eq(WL.effectiveResist(D, 0, 'shadow', false, 30), 0, 'Spell Penetration does nothing (nothing to lower)');
    T.eq(WL.spellResist(D, 0, 'shadow', false, 0, 'immolate', false).landP, 1, 'binary spells are never resisted at the defaults');
    var P = WL.pageDefaultConfig ? WL.pageDefaultConfig() : null;
    if (P) T.eq(P.combat.levelResist.on, false, 'the page\'s default settings: off');
    var on = JSON.parse(JSON.stringify(D)); on.combat.levelResist.on = true;
    T.eq(WL.levelResist(on), 24, 'switched on: +24 against a level-63 boss');
    T.eq(WL.effectiveResist(on, 0, 'shadow', false, 0), 24, '… 24 without the curse');
    T.eq(WL.effectiveResist(on, 0, 'shadow', true, 0), 0, '… 0 with Curse of the Elements');

    T.group('round 336: settings codes');
    if (!WL.encodeSettings) { T.warn('engine/settings-code.js is not loaded'); return; }
    var cOn = WL.pageDefaultConfig(); cOn.combat.levelResist.on = true;
    var a = WL.pageDefaultConfig(); WL.applySettings(a, WL.decodeSettings(WL.encodeSettings(cOn)));
    T.eq(a.combat.levelResist.on, true, 'a code made with level resistance on loads with it on');
    var bOn = WL.pageDefaultConfig(); bOn.combat.levelResist.on = true; WL.applySettings(bOn, WL.decodeSettings(WL.encodeSettings(WL.pageDefaultConfig())));
    T.eq(bOn.combat.levelResist.on, false, 'a code made at the defaults loads with it off (on the page before)');
    var old = WL.settingsSnapshot(WL.pageDefaultConfig()); old.levelResist = true;   // as a round-118–335 code at its defaults
    var oc = WL.pageDefaultConfig(); WL.applySettings(oc, WL.decodeSettings(WL.SETTINGS_CODE_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(old))))));
    T.eq(oc.combat.levelResist.on, true, 'an old code (levelResist: true, its default then) still loads with it on');

    T.group('round 336: share links');
    T.ok(typeof WL.shareDefaults === 'function', 'WL.shareDefaults exists');
    var p0 = WL.sharePayload(WL.settingsSnapshot(WL.pageDefaultConfig()));
    T.ok(p0.l === false && p0.g === WL.PAGE_GEAR_MODE && JSON.stringify(p0.d) === '{}', 'a new link carries the default level resistance (l: false) and gear mode (g)');
    T.eq(WL.shareSnapshot(p0).levelResist, false, '… and opens with it off');
    var pOn = WL.sharePayload(WL.settingsSnapshot(cOn));
    T.ok(pOn.d.levelResist === true && WL.shareSnapshot(pOn).levelResist === true, 'a new link with it on: in the differences, opens with it on');
    // A link of rounds 140–335: no l; level resistance on was its default, so it is not in its differences.
    var c120 = WL.pageDefaultConfig(); c120.fight.duration = 120; c120.combat.levelResist.on = true;
    var oldBase = WL.defaultSnapshot(); oldBase.levelResist = true;
    var dOld = WL.settingsDiff(WL.settingsSnapshot(c120), oldBase);
    T.ok(!('levelResist' in dOld) && dOld.fight.duration === 120, 'an old link left out its level resistance (on, the default then)');
    var sOld = WL.shareSnapshot({ v: 1, d: dOld, f: 'old', g: WL.PAGE_GEAR_MODE });
    T.ok(sOld.levelResist === true && sOld.fight.duration === 120 && sOld.gm === WL.PAGE_GEAR_MODE, 'it still opens with level resistance on (and its 120 s, its gear mode)');
    var sOld333 = WL.shareSnapshot({ v: 1, d: { fight: { duration: 90 } }, f: 'old' });
    T.ok(sOld333.levelResist === true && sOld333.gm === 'preBis', 'a link from before round 334 (no g, no l): level resistance on and Realistic Pre-BiS');
    var sOldOff = WL.shareSnapshot({ v: 1, d: { levelResist: false }, f: 'old' });
    T.eq(sOldOff.levelResist, false, 'an old link that switched it off keeps it off');
    var sNewOn = WL.shareSnapshot({ v: 1, d: { levelResist: true }, f: WL.defaultsMark(), g: WL.PAGE_GEAR_MODE, l: false });
    T.eq(sNewOn.levelResist, true, 'a new link that switched it on keeps it on');
    var full = WL.settingsSnapshot(WL.pageDefaultConfig());
    T.eq(WL.shareSnapshot({ v: 1, s: full }).levelResist, false, 'a full snapshot (s) is taken as it is');
    var ac = WL.pageDefaultConfig(); WL.applySettings(ac, sOld);
    T.eq(ac.combat.levelResist.on, true, 'applied to the page: the setting is on');

    T.group('round 336: the pages');
    var app = src('../app/app.js'), ls = src('../app/layout-switch.js'), html = src('../classic.html'), nhtml = src('../index.html'), mech = src('../MECHANICS.md');
    if (!app || !ls || !html || !nhtml || !mech) { T.warn('the page files are not readable (file://)'); return; }
    T.ok(/l: WL\.shareDefaults \? WL\.shareDefaults\(\)\.l : false/.test(ls), 'the layout switch carries l too');
    T.ok(/p = WL\.sharePayload\(WL\.settingsSnapshot\(c\)\)/.test(app) && /var snap = WL\.shareSnapshot\(p\)/.test(app), 'the page makes and opens links through WL.sharePayload / WL.shareSnapshot');
    [['classic.html', html], ['index.html', nhtml]].forEach(function (x) {
      var m = x[1].match(/<label class="c" for="o_levelRes" title="([^"]*)">/);
      T.ok(m && /Off by default\./.test(m[1]), x[0] + ': the setting\'s hover text says it is off by default');
      T.ok(/<input id="o_levelRes" type="checkbox">/.test(x[1]) && !/<input id="o_levelRes" type="checkbox" checked/.test(x[1]), x[0] + ': the box is not checked in the page itself');
    });
    T.ok(/Level resistance is off by default \(round 336\)/.test(mech), 'MECHANICS.md says so (tools/gen-mechanics.js)');
    T.ok(!/How Spell Pierce works in Forever is not confirmed yet/.test(app), 'the stat-weights card no longer calls Spell Pierce unconfirmed');
  });
})();
