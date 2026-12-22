// Round 306 tests — the Trinkets tab of the pre-raid BiS page (private/bis-page, local only). The user: "create a trinket
// analysis section in the bis list which lists all the available trinkets in the game with their dps, ordered by best to worst,
// based on a 3min fight, by spec. for every trinket have a column for generic enemy/biome and one with ideal enemy type/biome",
// then "also add a setting so people can pick between a lvl 60 enemy and a lvl 63(boss) enemy … also have a fight length
// setting. 1min,2min,3min,4min,5min."
//  * trinkets-lib.js: the pool (one row per name, lower ranks and faction versions merged), the ideal enemy / area and its label,
//    the order. trinkets.js measures, trinkets.json → data.js → template.html.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var P = '../private/bis-page/', lib = src(P + 'trinkets-lib.js'), run = src(P + 'trinkets.js'), tj = src(P + 'trinkets.json'), dj = src(P + 'data.json'), tp = src(P + 'template.html'), dt = src(P + 'data.js');
  if (!lib || !run || !tp) { T.run('round 306: the Trinkets tab', function () { T.group('round 306'); T.warn('private/bis-page not readable here (not in the repository, or file://)'); }); return; }
  var mod = { exports: {} }; new Function('module', lib)(mod);
  var L = mod.exports(WL), pool = L.pool(), byId = {}; pool.forEach(function (r) { byId[r.id] = r; });
  function set(id) { return L.settings(id); }

  T.run('round 306: the pool', function () {
    T.group('round 306: every trinket of the sim, one row per name');
    var all = Object.keys(WL.ITEMS).map(Number).filter(function (id) { return WL.ITEMS[id].slot === 'trinket'; }), got = {}, names = {};
    pool.forEach(function (r) { got[r.id] = (got[r.id] || 0) + 1; r.also.forEach(function (x) { got[x.id] = (got[x.id] || 0) + 1; }); names[r.name] = (names[r.name] || 0) + 1; });
    T.ok(all.length >= 60 && all.every(function (id) { return got[id] === 1; }) && Object.keys(got).length === all.length + Object.keys(L.EXTRA).length + Object.keys(L.PAIRS || {}).length, 'each of the ' + all.length + ' trinkets is in exactly one of the ' + pool.length + ' rows');
    T.ok(Object.keys(names).every(function (n) { return names[n] === 1; }), 'no name twice');
    T.ok(byId[16022] && byId[16022].extra === 'arcaniteDragonling' && !L.NOT_IN_SIM.some(function (x) { return x.id === 16022; }) && !L.signature(16022).indexOf('extra#'), '2026-12-15: the Arcanite Dragonling is a row of the pool (the sim\'s toggle), no longer in "the sim does not have"');
    T.ok(byId[21565] && !byId[21566] && byId[21565].also[0].id === 21566 && /lower rank, level 20/.test(byId[21565].also[0].why), 'Rune of Perfection: the level 40 one, with the level 20 one in its row');
    T.ok(byId[272061] && !byId[271903] && byId[272061].also.length === 3, 'Darkspear Voodoo Seal: its lower rank and both Enriched Seals (Alliance) in its row');
    T.ok(byId[270225] && !byId[270276] && byId[19120] && !byId[270275], 'Jewel / Rune of the Guard Captain with the Alliance versions (Cleansed Vilebranch Icon / Medallion)');
    Object.keys(L.FACTION).forEach(function (h) { T.ok(L.signature(+h) === L.signature(L.FACTION[h]), WL.ITEMS[h].name + ' = ' + WL.ITEMS[L.FACTION[h]].name + ' (same stats and effect)'); });
    T.ok(pool.filter(function (r) { return r.sameAs; }).every(function (r) { return byId[r.sameAs] && !byId[r.sameAs].sameAs && L.signature(r.id) === L.signature(r.sameAs); }), 'a row that takes another row\'s numbers has the same stats and effect');
    T.ok(byId[18820] && byId[23046] && byId[19379] && L.meta(byId[18820]).phase === 9 && L.meta(byId[23046]).phase === 6 && L.meta(byId[18467]).phase === 1, 'raid and later-phase trinkets are in, with their phase');
    T.ok(L.NOT_IN_SIM.every(function (x) { return !WL.ITEMS[x.id]; }), 'the list "the sim does not have" holds no item of the sim');
    T.ok(Object.keys(L.LEFT_OUT).every(function (id) { return byId[id]; }), 'the list "effects the sim leaves out" holds only trinkets of the pool');
    // every trinket without an effect in data/trinkets.js has plain stats
    T.ok(pool.every(function (r) { return r.extra || r.pair || WL.TRINKET_FX[r.id] || Object.keys(WL.ITEMS[r.id].stats || {}).length || Object.keys(WL.SET_FX).some(function (k) { return WL.SET_FX[k].pieces.indexOf(+r.id) >= 0; }); }), 'a trinket has an effect in the sim or plain stats (or both), or is a piece of a set with one (round 333: Bark of the Scale)');
  });

  T.run('round 306: the ideal enemy / area', function () {
    T.group('round 306: labels');
    [[13965, 'vs Orc or Ogre'], [23207, 'vs Demon or Undead'], [19812, 'vs Undead'], [12930, 'in Marsh / Swamp'], [270225, 'in Forest / Grassland'], [249469, 'in Snowy areas'], [11819, 'in Mountainous areas'],
      [22268, 'vs Dragonkin'], [280032, 'vs Dinosaur'], [269741, 'vs Furbolg'], [274760, 'in Snowy areas'], [744, 'vs Plant'], [270226, 'in Forest / Grassland']].forEach(function (x) {
      var s = set(x[0]); T.ok(s.length === 1 && s[0].label === x[1], WL.ITEMS[x[0]].name + ': ' + (s[0] && s[0].label));
    });
    [13968, 272438, 18354, 23046, 13213].forEach(function (id) { T.ok(!set(id).length, WL.ITEMS[id].name + ': no condition, so no ideal of its own'); });
    T.ok(L.label([{ boss: 'undead', zone: 'marsh' }]) === 'vs Undead in Marsh / Swamp' && L.label([{ boss: 'orc', zone: '' }, { boss: 'ogre', zone: '' }, { boss: 'troll', zone: '' }]) === 'vs Orc, Ogre or Troll', 'label: both conditions; three kinds');
    T.ok(pool.every(function (r) { var fx = L.fxOf(r.id), cond = fx && /"(vs|zones|durZones|castsZones)":/.test(JSON.stringify(fx)); return !!cond === set(r.id).length > 0; }), 'every trinket with a condition in data/trinkets.js, and only those, has an ideal setting');
    T.ok(pool.every(function (r) { return set(r.id).every(function (s) { return L.effect(L.fxOf(r.id), s.boss, s.zone) !== L.effect(L.fxOf(r.id), '', ''); }); }), 'an ideal setting changes the effect');
    T.ok(L.onlyIdeal(19812) && L.onlyIdeal(23207) && L.onlyIdeal(269741) && !L.onlyIdeal(18467) && !L.onlyIdeal(13382), 'nothing without its enemy: Rune of the Dawn, Mark of the Champion, Scented Runewood Brooch only');
    T.group('round 306: the ideal column and the order');
    var b = L.best({ dps: 5, se: 0.1 }, [{ dps: 4, se: 0.1, label: 'a' }]), c = L.best({ dps: 5, se: 0.1 }, [{ dps: 6, se: 0.2, label: 'a' }, { dps: 9, se: 0.2, label: 'b' }]);
    T.ok(b.dps === 5 && b.label === null && c.dps === 9 && c.label === 'b', 'the best of generic and the conditions; generic when no condition is better');
    var o = L.order([{ id: 1, gen: { dps: 1 }, ideal: { dps: 9 } }, { id: 2, gen: { dps: 0 }, zero: true, ideal: { dps: 20 } }, { id: 3, gen: { dps: -0.2 }, ideal: { dps: -0.2 } }, { id: 4, gen: { dps: 5 }, ideal: { dps: 5 } }], 'gen');
    T.ok(o.map(function (r) { return r.id; }).join() === '4,1,3,2', 'generic: best to worst, the ones that change nothing last');
    T.ok(L.order(o, 'ideal').map(function (r) { return r.id; }).join() === '2,1,4,3', 'ideal: best to worst');
  });

  T.run('round 306: the corrected trinkets and the level-60 enemy', function () {
    T.group('round 306: data/trinkets.js (user, 2026-11-30)');
    T.eq(WL.TRINKET_FX[272439].use.cd, 360, 'Serenity Field: 6 min cooldown (was 90 s)');
    T.eq(WL.TRINKET_FX[19288].proc.chancePct, 3, 'Darkmoon Card: Blue Dragon: 3% (was 2%)');
    T.eq(WL.TRINKET_FX[269741].proc.ppm, 1.6, 'Scented Runewood Brooch: 1.6 a minute on cast time (round 318; rounds 306–317: a 20% placeholder, before 100%)');   // round 318
    T.ok(L.meta(byId[269741]).note.indexOf('1.6 procs a minute on cast time') >= 0, 'its row on the page says so');   // round 318 (was "20% proc chance assumed (placeholder)")
    T.group('round 306: level 60 (user: 5% spell hit, the rest as Classic)');
    T.ok(run.indexOf('60: { ready: true, set: c => { c.combat.baseHitPct = 95; c.combat.levelResist.levelDiff = 0; Object.assign(c.combat.petMelee, { missPct: 5, dodgePct: 5, glancePct: 10, glanceDmgPct: 95, critSuppressionPct: 0 }); } }') >= 0, 'trinkets.js: 95% base hit, no level resistance, the melee table of the demon at equal level');
    T.ok(/5% spell hit needed; the rest are Classic values; the armor of a level 60 enemy is unknown/.test(tp), 'the caption says so');
  });

  T.run('round 306: the page', function () {
    T.group('round 306: template.html and data.js');
    T.ok(/cur === TKI && TKD \? tkView\(\)/.test(tp) && /h === 'trinkets' && TKD/.test(tp) && /Include later phases/.test(tp) && /Enemy level/.test(tp) && /Fight length/.test(tp), 'the Trinkets tab with the build, level and length choices and the later-phase toggle');
    T.ok(/\(TKD \? '<button class="tab"/.test(tp), 'the tab is hidden without trinkets.json');
    T.ok(/a ' \+ min \+ '-minute fight \(± 10%\) against a level ' \+ TK\.level/.test(tp) && /Not measured yet/.test(tp), 'the caption names the length and the level; a missing combination says so');
    T.ok(/addTrinkets\(out\)/.test(dt) && /process\.argv\[2\] === 'trinkets'/.test(dt), 'data.js: trinkets.json → data.json (also alone: node data.js trinkets)');
    T.ok(/delete gb\.slots\.trinket1; delete gb\.slots\.trinket2;\n  const x = T\.extraOf\(id\); if \(x\) \{[^\n]*consumables\[x\.key\]\.on = true; base\.consumables\[x\.key\]\.ownDamage = false; \}[^\n]*\n(  else if \(T\.pairOf\(id\)\) \{[^\n]*gb\.slots\.trinket1 = \{ id: p\.ids\[0\] \}; gb\.slots\.trinket2 = \{ id: p\.ids\[1\] \}; \}[^\n]*\n)?  else if \(id\) gb\.slots\.trinket1 = \{ id: id \};/.test(run) && /const LENGTHS = \[60, 120, 180, 240, 300\]/.test(run), 'trinkets.js: both slots empty, the trinket in the first (2026-12-15: a consumable trinket: its toggle on, without its own hits); 1–5 min');
    if (!tj) { T.warn('trinkets.json not measured yet'); return; }
    T.group('round 306: trinkets.json');
    var J = JSON.parse(tj), M = J.combos[J.main], keys = Object.keys(WL.PRE_RAID_BIS);
    T.ok(M && keys.every(function (k) { return M.builds[k] && M.builds[k].rows.length; }), 'level 63, 180 s: every build has rows');
    Object.keys(J.combos).forEach(function (c) {
      keys.forEach(function (k) {
        var x = J.combos[c].builds[k]; if (!x) return;
        var bad = x.rows.filter(function (r) { return r.ideal.dps < r.gen.dps - 1e-9; }), conds = [], odd = [];
        // Round 383: the error of a value from 2 chunks is itself a guess; it counts as at least the generic one's spread at that many chunks.
        // Round 387: and as at least 0.45 at 60 s with 2 chunks (one pair of 1,000 fights varies by 2.6 for a proc trinket there, measured on 48 pairs).
        var seOf = function (q, g) { return Math.max(q.se, g.se * Math.sqrt((g.n || 1) / (q.n || 1)), /-60$/.test(c) && (q.n || 1) <= 2 ? 0.45 : 0); };
        x.rows.forEach(function (r) { (r.conds || []).forEach(function (q) { conds.push(q); if (q.dps < r.gen.dps - Math.max(0.5, 4 * Math.hypot(seOf(q, r.gen), r.gen.se))) odd.push(r.id + ' ' + q.dps + ' < ' + r.gen.dps); }); });
        T.ok(!bad.length && !odd.length, c + ' ' + k + ': ideal is never below generic beyond the noise (' + x.rows.length + ' rows) ' + odd.join('; '));
        var s = L.order(x.rows, 'gen').map(function (r) { return r.id; }).join();
        T.ok(s === x.rows.map(function (r) { return r.id; }).join(), c + ' ' + k + ': best to worst');
        T.ok(x.rows.every(function (r) { return byId[r.id] && J.trinkets[r.id]; }) && (!x.full || x.rows.length === pool.length), c + ' ' + k + ': the rows are the pool\'s');
      });
    });
    var D = dj ? JSON.parse(dj) : null;
    if (!D || !D.trinkets) { T.warn('data.json has no trinkets yet (node data.js trinkets)'); return; }
    if (D.trinkets.made !== J.made || Object.keys(D.trinkets.combos).length !== Object.keys(J.combos).length) { T.warn('data.json is older than trinkets.json (node data.js trinkets && node build.js)'); return; }
    T.group('round 306: the page\'s rows');
    var diff = 0, n = 0; Object.keys(J.combos).forEach(function (c) { Object.keys(J.combos[c].builds).forEach(function (k) {
      var a = J.combos[c].builds[k].rows, p = D.trinkets.combos[c][k].rows; if (a.length !== p.length) { diff += 100; return; }
      a.forEach(function (r, i) { n++; var q = p[i]; if (q[0] !== r.id || Math.abs(q[1] - r.gen.dps) > 0.0501 || Math.abs(q[3] - r.ideal.dps) > 0.0501 || !!q[5] !== !!r.ideal.label) diff++; });
    }); });
    if (diff) T.warn('data.json is older than trinkets.json (' + diff + ' of ' + n + ' rows differ: node data.js trinkets && node build.js)'); else T.ok(true, n + ' rows = trinkets.json');
    T.ok(pool.every(function (r) { if (r.pair) return r.pair.ids.every(function (i) { return D.items[i] && D.items[i].name === WL.ITEMS[i].name; }) && D.trinkets.meta[r.id] && D.trinkets.meta[r.id].pair.join() === r.pair.ids.join(); var it = D.items[r.id]; return it && it.name === (WL.ITEMS[r.id] || L.EXTRA[r.id]).name && (it.icon != null || /^data:image\//.test(it.img || '')); }), 'every trinket has its name and icon in data.json (2026-12-15: the dragonling its own image; round 366: a pair row its two items)');
  });
})();
