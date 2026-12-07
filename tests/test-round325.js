// Round 325 tests — the user, 2026-12-07, on the build editor's "What each talent point is worth" table: "some talents have
// value even though they dont contribute to dps … can we change that to a better presentation".
//  * engine/custom-builds.js WL.buildWithoutPoint: the copy keeps the build's Pre-BiS gear list (gearOf). Without it every copy
//    wore the common list, and every row carried the gap between the two lists (Wrack DS: about +35.7 DPS on talents that do
//    nothing for damage).
//  * WL.pointNeededFor(b, key): the talents of the build that need that point (row rule or prerequisite), deepest first.
//  * app/app.js renderPts: two groups (damage / "No damage of their own") and a "Needed for" column.
(function () {
  T.run('round 325: what each talent point is worth', function () {
    var src = WL.BUILDS.filter(function (b) { return b.key === 'wrack_ds'; })[0];
    var copy = JSON.parse(JSON.stringify(src)); copy.key = 'pt_base'; copy.custom = true; copy.gearOf = 'wrack_ds';

    T.group('round 325: the copy keeps its gear list');
    T.eq(WL.buildWithoutPoint(copy, 'demonicAegis').build.gearOf, 'wrack_ds', 'a copy (gearOf) keeps gearOf');
    T.eq(WL.buildWithoutPoint(src, 'demonicAegis').build.gearOf, 'wrack_ds', 'a shipped build gives its own key');
    var own = JSON.parse(JSON.stringify(copy)); delete own.gearOf;
    T.ok(WL.buildWithoutPoint(own, 'demonicAegis').build.gearOf === undefined, 'a build of your own without a list: none (the common list, as the build itself)');

    var c = WL.pageDefaultConfig(), n = 100;
    var base = WL.statWeightRun(copy, 'undead', c, n, null);
    var w = WL.buildWithoutPoint(copy, 'demonicAegis').build; w.key = 'pt_demonicAegis'; w.custom = true;
    var v = base - WL.statWeightRun(w, 'undead', c, n, null);
    T.ok(Math.abs(v) < 0.05, 'Demonic Aegis (Imp sacrificed) is worth 0 DPS in Wrack DS', 'got ' + v.toFixed(2) + ' (was about +35.7 before round 325)');

    T.group('round 325: Needed for');
    T.eq(WL.pointNeededFor(src, 'demonicAegis').join(','), 'demonicSacrifice', 'Demonic Aegis: Demonic Sacrifice (the row rule)');
    T.eq(WL.pointNeededFor(src, 'siphonLife').join(','), 'wrack', 'Siphon Life: Wrack (its prerequisite)');
    T.eq(WL.pointNeededFor(src, 'demonicSacrifice').length, 0, 'the deepest talent: nothing');
    T.eq(WL.pointNeededFor(src, 'noSuchTalent').length, 0, 'an unknown talent: nothing');
    var ne = WL.pointNeededFor(src, 'demonicEmbrace');
    T.ok(ne[0] === 'demonicSacrifice', 'Demonic Embrace: Demonic Sacrifice first (deepest first)', ne.join(','));

    T.group('round 325b: the whole talent');
    var wt = WL.buildWithoutTalent(src, 'suppression').build;
    T.ok(!wt.talents.suppression, 'buildWithoutTalent: no point left in the talent');
    T.eq(wt.talents.malevolence, src.talents.malevolence, 'the other talents stay');
    T.eq(wt.gearOf, 'wrack_ds', 'it keeps the gear list too');
    T.eq(src.talents.suppression, 5, 'the build itself is not changed');
    var ws = WL.buildWithoutTalent(src, 'siphonLife');
    T.ok(ws.build.rotation.indexOf('siphonLife') < 0 && ws.notes.length > 0, 'a 1-point talent: as buildWithoutPoint (its priority action goes, with a note)');
    T.eq(WL.buildWithoutTalent(src, 'noSuchTalent').build.talents.suppression, 5, 'a talent the build does not have: nothing changes');
    var allEmb = WL.pointNeededFor(src, 'demonicEmbrace', true);
    T.ok(allEmb.indexOf('demonicSacrifice') >= 0 && allEmb.length >= WL.pointNeededFor(src, 'demonicEmbrace').length, 'Needed for, the whole talent: at least what its last point is needed for', allEmb.join(','));

    var app = (function () { try { var x = new XMLHttpRequest(); x.open('GET', '../app/app.js', false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } })();
    if (!app) { T.ok(true, 'app.js cannot be read here (no XMLHttpRequest): skipped'); return; }
    T.group('round 325: the table');
    T.ok(app.indexOf('var w = WL.buildWithoutTalent(ed.b, k);') >= 0, 'round 325b: every row is the build without the whole talent');
    T.ok(app.indexOf('need: WL.pointNeededFor(ed.b, k, true)') >= 0, 'every row is measured with its "Needed for" list (whole talent)');
    T.ok(app.indexOf('>Needed for</th>') >= 0 && app.indexOf('No damage of their own') >= 0, 'the column and the second group');
    T.ok(app.indexOf('<th>The whole talent</th>') >= 0 && app.indexOf('>Per point</th>') >= 0, 'round 325b: "The whole talent" and "Per point" columns');
  });
})();
