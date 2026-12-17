// BiS page tests (private/bis-page, local only), 2026-12-12. The user (relayed): "when you calculate items like book of the dead that
// have a pet or zarlas for example, calculate the dps without the pet but add a note to it saying how much the pet would add. this
// would make the book weaker than therazanes for example, which is more realistic" (the sim: cfg.itemSummons, off by default).
//  * The page measures on the sim's defaults: nothing in private/bis-page turns the pets on, except petworth.js (its "on" side).
//  * rcache: itemSummons on is a setting of its own (in the cell); a change of the default is a new engine (env = engine text +
//    base config), whose probes wear Book of the Dead / Zarla's Snack Pouch, so numbers measured with the pets are not reused.
//  * The sim's summoning items (use.summon): Book of the Dead and Ancient Cornerstone Grimoire (Summoned Skeleton), Zarla's Snack Pouch (Black Dragon Whelp), Cannonball
//    Runner (Scarlet Cannon).
//  * petworth.js: per tab and build (and per Trinkets-tab fight), on against off, paired, 20 × 1,000 → petworth.json → data.js
//    addPets → data.json pets → template.html petTxt / petTag: "Summoned Skeleton (on use) would add about +X DPS" on every row of the item.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var B = '../private/bis-page/', pw = src(B + 'petworth.js'), dt = src(B + 'data.js'), tp = src(B + 'template.html'), dj = src(B + 'data.json'), pj = src(B + 'petworth.json'),
    rc = src(B + 'rcache.js'), rl = src(B + 'rcache-lib.js'), others = ['alts.js', 'alts-lib.js', 'alts-run.js', 'round.js', 'trinkets.js', 'trinkets-lib.js', 'p1-search.js', 'notes.js', 'data.js', 'rcache.js'].map(function (f) { return [f, src(B + f)]; });
  var BOOK = '13353', ZARLA = '276744', CANNON = '13382', GRIM = '17067', PETS = [BOOK, ZARLA, CANNON, GRIM];

  T.run('BiS pets: left out, with a note (private/bis-page, local only)', function () {
    T.group('BiS pets: Book of the Dead and Zarla\'s Snack Pouch');
    if (!pw || !dt || !tp) { T.warn('private/bis-page not readable here'); return; }
    T.ok(/calculate the dps without the pet but add a note to it/.test(pw), 'petworth.js quotes the request');
    // nothing forces the pets on
    others.forEach(function (f) { if (f[1]) T.ok(!/itemSummons\s*(=|:)\s*true/.test(f[1]), f[0] + ': never turns itemSummons on (the page runs on the sim\'s default: off)'); });
    T.ok(/WL\.itemFxAbout \? WL\.itemFxAbout\(x\.fx, D\)/.test(src(B + 'alts-lib.js')), 'alts-lib.js valuer: an item\'s summon is worth nothing in the weights when it is off (the sim\'s itemFxAbout)');
    T.ok(/const D = WL\.applyPageDefaults\(JSON\.parse\(JSON\.stringify\(WL\.DEFAULT_CONFIG\)\)\)/.test(src(B + 'alts-lib.js')), 'alts-lib.js: the settings are the sim\'s page defaults');
    // the cache
    T.ok(/const baseOf = WL => \{ const c = WL\.applyPageDefaults\(X\.clone\(WL\.DEFAULT_CONFIG\)\)/.test(rc) && /const envOf = \(text, base\) => sha\(JSON\.stringify\(\[text, base,/.test(rc), 'rcache.js: the engine (env) includes the default settings: a new default = a new engine, compared by probes');
    T.ok(/Object\.keys\(WL\.ITEM_FX\)\.forEach/.test(rc) && /Object\.keys\(WL\.TRINKET_FX\)\.forEach/.test(rc) && /add\('the list, 180 s', 400, full\)/.test(rc), 'rcache.js: probe rows wear every item effect (Book of the Dead, Zarla\'s Snack Pouch) and the lists that wear them');
    var X = null; try { var m = { exports: {} }; new Function('module', rl)(m); X = m.exports(); } catch (e) { X = null; }
    if (X) { var base = { fight: { duration: 180 }, itemSummons: false, gear: {} };
      var on = X.delta(base, { fight: { duration: 180 }, itemSummons: true, gear: {} }), off = X.delta(base, { fight: { duration: 180 }, itemSummons: false, gear: {} });
      T.ok(on.set.length === 1 && on.set[0][0].join('.') === 'itemSummons' && off.set.length === 0, 'rcache-lib delta: itemSummons on is in the cell, off (the default) is not');
      T.ok(X.compare({ rows: { a: { h: 'h', n: 1, seed: 1, r: [1], core: true, feats: ['f'], cls: [] }, b: { h: 'h2', n: 1, seed: 1, r: [1], core: true, feats: [], cls: [] }, c: { h: 'h3', n: 1, seed: 1, r: [1], core: true, feats: [], cls: [] }, d: { h: 'h4', n: 1, seed: 1, r: [1], core: true, feats: [], cls: [] } } },
        { rows: { a: { h: 'h', n: 1, seed: 1, r: [2], core: true, feats: ['f'], cls: [] }, b: { h: 'h2', n: 1, seed: 1, r: [1], core: true, feats: [], cls: [] }, c: { h: 'h3', n: 1, seed: 1, r: [1], core: true, feats: [], cls: [] }, d: { h: 'h4', n: 1, seed: 1, r: [1], core: true, feats: [], cls: [] } } }).verdict === 'different',
        'rcache-lib compare: a core probe (a list with the pet) that differs → the older engine\'s numbers are measured again');
    } else T.warn('rcache-lib.js could not be loaded here: delta / compare checks skipped');
    T.ok(/keyOf = \(cell, n, seed\) => cell \+ '\|' \+ n \+ '\|' \+ seed/.test(rl), 'rcache-lib: a number is keyed by cell, fights and seed');
    // petworth.js
    T.ok(/const petsOf = WL =>/.test(pw) && /if \(u && u\.summon\) o\[id\] = \{ name: u\.summon/.test(pw), 'petworth.js: every item whose on-use summons a creature (the sim\'s use.summon), named as the sim names it');
    T.ok(/dps\(on, c\) - dps\(off, c\) - \(other \? dps\(onB, c\) - dps\(offB, c\) : 0\)/.test(pw), 'petworth.js: only the measured item\'s creature counts (another summoning item in the gear is taken out of the difference)');
    T.ok(/if \(P0\.slot === 'offHand'\) \{/.test(pw) && /filter\(x => x && x\.oh === id\)\[0\]/.test(pw), 'petworth.js: every off-hand summoner as Book of the Dead (Ancient Cornerstone Grimoire: user, "the ancient cornerstone grimoire skeleton and the book of the dead skeleton are the same")');
    T.ok(/Object\.keys\(PETS\)\.filter\(id0 => inPool\[id0\]\)/.test(pw), 'petworth.js: per tab only the items of its pool (the Grimoire, raid loot, only on Phase 1)');
    T.ok(/PETWORTH_DRY === '1'/.test(pw), 'petworth.js: PETWORTH_DRY=1 shows the gear of each job without fights');
    T.ok(/on = sw\(cfg, true\), off = sw\(cfg, false\)/.test(pw) && /const seedOf = c => 12345 \+ c \* 7919/.test(pw), 'petworth.js: on against off, paired, the alts.js seeds');
    T.ok(/\+\(val\('--chunks'\) \|\| 20\)/.test(pw) && /\+\(val\('--fights'\) \|\| 1000\)/.test(pw), 'petworth.js: 20 × 1,000 fights by default');
    T.ok(/!\('itemSummons' in AL0\.WL\.DEFAULT_CONFIG\)/.test(pw), 'petworth.js: refuses to run before the sim has itemSummons');
    T.ok(/s\.offHand = id; how = 'in place of the off hand'/.test(pw) && /in place of the two-hander/.test(pw) && /s\.trinket1 = id; how = 'in place of trinket 1'/.test(pw), 'petworth.js: the item worn in the tab\'s list (Book: off hand, with a one-hander when the list has a two-hander; Zarla\'s: trinket 1)');
    T.ok(/LENGTHS\.forEach\(len =>/.test(pw) && /gb\.slots\.trinket1 = \{ id: \+id \}/.test(pw) && /D0\.gearMode = 'preBis'/.test(pw), 'petworth.js: the Trinkets tab per level and fight length, on its Realistic list (= trinkets.js config)');
    // data.js / template.html
    T.ok(/function addPets\(out\)/.test(dt) && /if \(process\.argv\[2\] === 'pets'\)/.test(dt) && /addPets\(out\);/.test(dt), 'data.js: addPets (also `node data.js pets`, no fights)');
    T.ok(/function petTxt\(b, id, tk\)/.test(tp) && /' \(on use\) would add about \+' \+ f1\(Math\.max\(0, v\.x\)\) \+ ' DPS<\/span>'/.test(tp), 'template.html: "<pet> (on use) would add about +X DPS"');
    T.ok(/src\(id\) \+ petTag\(b, \{ id: id \}\) \+ tags\(a\.mainMinus\)/.test(tp), 'template.html: on the main row');
    T.ok(/ohLine\(b, up\) \+ (withLine\(b, up\) \+ )?petTag\(b, up\)/.test(tp), 'template.html: on the ▲ (the item or a setup\'s off hand; 2026-12-17 (round 365): after a pair ▲\'s other items)');
    T.ok(/ohLine\(b, x\) \+ petTag\(b, x\) \+ tags\(x\.minus\)/.test(tp), 'template.html: on every ▼ (the item or a setup\'s off hand)');
    T.ok(/petTxt\(b, r\.id, TK\.level \+ '-' \+ TK\.len\)/.test(tp), 'template.html: on the Trinkets tab, for the fight shown');

    // the numbers (once measured)
    if (!pj) { T.warn('petworth.json not there yet (node petworth.js after the sim part)'); return; }
    var P = JSON.parse(pj), D = dj ? JSON.parse(dj) : null;
    T.ok(P.chunks === 20 && P.fights === 1000, 'petworth.json: 20 × 1,000 fights', P.chunks + ' × ' + P.fights);
    ['pre', 'p1'].forEach(function (l) { Object.keys(P[l] || {}).forEach(function (k) { PETS.filter(function (id) { return !(l === 'pre' && id === GRIM); }).forEach(function (id) { var v = P[l][k][id];
      T.ok(v && v.x > 0 && v.se < Math.max(0.5, v.x / 5), l + ' ' + k + ' ' + P.names[id] + ': adds something, measured closely', v && v.x + ' ± ' + v.se); }); }); });
    if (!D) return;
    T.ok(!!D.pets && D.pets.names[BOOK] === 'Summoned Skeleton' && D.pets.names[ZARLA] === 'Black Dragon Whelp' && D.pets.names[CANNON] === 'Scarlet Cannon' && D.pets.names[GRIM] === 'Summoned Skeleton', 'data.json: pets (node data.js pets)');
    var miss = []; [['pre', D.builds], ['p1', (D.p1 || {}).builds || []]].forEach(function (z) { z[1].forEach(function (b) {
      var ids = []; Object.keys(b.slots).forEach(function (s) { ids.push(String(b.slots[s])); });
      Object.keys(b.alts || {}).forEach(function (s) { var a = b.alts[s]; [a.up].concat(a.alts || []).forEach(function (x) { if (x) { ids.push(String(x.id)); if (x.oh) ids.push(String(x.oh)); } }); });
      ids.filter(function (id) { return PETS.indexOf(id) >= 0; }).forEach(function (id) { if (!(((D.pets || {})[z[0]] || {})[b.key] || {})[id]) miss.push(z[0] + ' ' + b.key + ' ' + id); }); }); });
    T.ok(!miss.length, 'every row with Book of the Dead / Ancient Cornerstone Grimoire / Zarla\'s Snack Pouch / Cannonball Runner has its note', miss.join(', '));
    if (D.trinkets && D.trinkets.meta[ZARLA]) T.ok(Object.keys(D.trinkets.combos).every(function (c) { return D.pets.tk && D.pets.tk[c] && Object.keys(D.pets.tk[c]).length === 5 && Object.keys(D.pets.tk[c]).every(function (k) { return D.pets.tk[c][k][ZARLA] && D.pets.tk[c][k][CANNON]; }); }), 'Trinkets tab: each summoning trinket\'s creature in every fight, every build');
  });
})();
