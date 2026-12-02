// Round 316 tests — the user, 2026-12-02: "change the rotation for all builds to use curse of elements first because the
// other raiders need the debuff. you can add that disclaimer to the rotation prio. "(needs to be first because other casters
// need it immediately)"".
//  * data/builds.js: 'curseOfElements' is the first entry of every shipped build's priority.
//  * app/app.js: the rotation card adds the disclaimer when the curse is first; the build editor's new build starts with it.
// Also (user): "set the default fight length to +-5 seconds instead of +-10%" (fight.durationVarMode 'sec', durationVarSec 5;
// the encounter presets too) and "include amplify curse in the rotation logs and rotation settings etc, i cant see it anywhere"
// (log: the cast and landing of the amplified Bane of Agony carry amp; page: rotation card / editor line, "Casts only" log row,
// a timeline marker and an "Amplified Bane of Agony" lane).
(function () {
  T.run('round 316: Curse of the Elements first', function () {
    T.group('round 316: every shipped build');
    WL.BUILDS.filter(function (b) { return !b.custom; }).forEach(function (b) {
      T.eq(b.rotation[0], 'curseOfElements', b.short + ': the curse is the first entry');
      T.eq(b.rotation.filter(function (a) { return a === 'curseOfElements'; }).length, 1, b.short + ': once');
    });

    T.group('round 316: the first cast of the fight');
    var c = WL.pageDefaultConfig();
    WL.BUILDS.filter(function (b) { return !b.custom; }).forEach(function (b) {
      var log = WL.simulateOnce(b, 'orc', c, { seed: 3, duration: 120, log: true }).log;
      var first = log.filter(function (e) { return e.type === 'cast'; })[0];
      T.ok(first && first.spell === 'curseOfElements', b.short + ': first cast ' + (first ? first.spell + ' at ' + first.t.toFixed(2) + ' s' : 'none'));
    });
    var off = JSON.parse(JSON.stringify(c)); off.options.useCurseOfElements = false;
    var lo = WL.simulateOnce(WL.findBuild('wrack_ds'), 'orc', off, { seed: 3, duration: 60, log: true }).log;
    T.ok(!lo.some(function (e) { return e.type === 'cast' && e.spell === 'curseOfElements'; }), 'option off (another Warlock curses): never cast, the next entry goes first');

    T.group('round 316: ± 5 s fights by default');
    var F = WL.DEFAULT_CONFIG.fight, ls = []; for (var i = 0; i < 300; i++) ls.push(WL.fightParams(c, i).duration);
    T.ok(F.durationVarMode === 'sec' && F.durationVarSec === 5 && WL.durVarText(F) === '±5 s', 'default: ' + WL.durVarText(F));
    T.ok(Math.min.apply(null, ls) >= F.duration - 5 - 1e-9 && Math.max.apply(null, ls) <= F.duration + 5 + 1e-9 && Math.max.apply(null, ls) - Math.min.apply(null, ls) > 9, '180 s fights between ' + Math.min.apply(null, ls).toFixed(1) + ' and ' + Math.max.apply(null, ls).toFixed(1) + ' s');
    if (WL.DEFAULT_RESULTS) T.eq(JSON.parse(WL.DEFAULT_RESULTS.settings).fight.durationVarMode + ' ' + JSON.parse(WL.DEFAULT_RESULTS.settings).fight.durationVarSec, 'sec 5', 'the shipped default results are for ± 5 s');

    T.group('round 316: Amplify Curse in the log');
    var wl = WL.simulateOnce(WL.findBuild('wrack_ds'), 'orc', c, { seed: 3, duration: 180, log: true }).log;
    var au = wl.filter(function (e) { return e.type === 'buff' && e.spell === 'amplifyCurse'; }), ac = wl.filter(function (e) { return e.type === 'cast' && e.spell === 'baneOfAgony' && e.amp; });
    var ap = wl.filter(function (e) { return e.type === 'apply' && e.spell === 'baneOfAgony' && e.amp; });
    T.ok(au.length === 1 && ac.length === 1 && ac[0].t === au[0].t && ac[0].amp === 1.5, 'Wrack DS: Amplify Curse at ' + (au[0] && au[0].t) + ' s, the Bane of Agony cast then marked × 1.5');
    T.ok(ap.length === 1 && ap[0].t >= ac[0].t, 'its landing is marked too');
    T.eq(wl.filter(function (e) { return e.type === 'cast' && e.spell === 'baneOfAgony'; }).length - 1, wl.filter(function (e) { return e.type === 'cast' && e.spell === 'baneOfAgony' && !e.amp; }).length, 'the other Banes are not marked');
    var sd = WL.simulateOnce(WL.findBuild('demo_pact_succ_sb'), 'orc', c, { seed: 3, duration: 60, log: true }).log;
    T.ok(!sd.some(function (e) { return e.amp || e.spell === 'amplifyCurse'; }), 'Shadow Demo (no talent): nothing');

    T.group('round 316: Curse of the Elements recast before it runs out (3 s)');
    [21, 22, 23].forEach(function (sd) {
      var lg = WL.simulateOnce(WL.BUILDS.filter(function (b) { return b.key === 'demo_pact_succ_sb'; })[0], 'orc', c, { seed: sd, duration: 400, log: true }).log;
      var cu = lg.filter(function (e) { return e.type === 'debuff' && e.spell === 'curseOfElements'; });
      T.ok(cu.length >= 2 && cu[1].t - cu[0].t <= 300 + 1e-6 && cu[1].t - cu[0].t >= 297 - 1e-6, 'seed ' + sd + ': on at ' + (cu[0] && cu[0].t) + ' s, again at ' + (cu[1] && cu[1].t) + ' s (lasts 300 s): never off');
    });
    T.eq(WL.COE_REFRESH_S, 3, 'WL.COE_REFRESH_S');

    T.group('round 316: the Doom explosion inside a Life Tap or curse GCD');
    var c120 = JSON.parse(JSON.stringify(c)); c120.fight.duration = 120; c120.fight.durationVarSec = 0;
    var fl = WL.simulateOnce(WL.BUILDS.filter(function (b) { return b.key === 'demo_pact_fire'; })[0], 'orc', c120, { seed: 1, duration: 120, log: true }).log;
    var bf = fl.filter(function (e) { return e.type === 'racial'; })[0], boom = fl.filter(function (e) { return e.spell === 'baneOfDoom' && e.dmg != null; })[0];
    T.ok(bf && boom && bf.t <= boom.t + 1e-9 && boom.t - bf.t < 3, 'Fire Demo 120 s: Blood Fury at ' + (bf && bf.t) + ' s, the explosion at ' + (boom && boom.t) + ' s');

    T.group('round 316: the page');
    var src = (function () { try { var x = new XMLHttpRequest(); x.open('GET', '../app/app.js', false); x.send(); return x.responseText; } catch (e) { return ''; } })();
    if (src) {
      T.ok(src.indexOf('(needs to be first because other casters need it immediately)') >= 0, 'the rotation card has the disclaimer');
      T.ok(/rotation: \['curseOfElements', 'bane', 'corruption', 'immolate', 'shadowBolt'\] \}/.test(src), 'a new build in the editor starts with the curse');
      T.ok(/function ampLine\(b, cls, suffix\)/.test(src) && (src.match(/ampLine\(b, /g) || []).length >= 3, 'Amplify Curse line on the rotation card and in the build editor');
      T.ok(src.indexOf("e.type === 'buff' && e.spell === 'amplifyCurse') || e.type === 'racial'") >= 0 && src.indexOf("amp: ['Amplified Bane of Agony (Amplify Curse)'") >= 0, 'Casts only log row and the timeline lane');
      T.eq((src.match(/durationVarMode: 'sec', durationVarSec: 5,/g) || []).length, 10, 'the 10 encounter presets use ± 5 s');
    }
  });
})();
