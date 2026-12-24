// BiS page tests (private/bis-page, local only), 2026-12-12. The user (relayed, "yes rebuild it"): an item whose source is unknown
// (raid "Pending" or no source text, e.g. Shriekstep Slippers, Band of the Bound Wyrm, King's Covenant) shows "Raid drop, boss not
// known yet" instead of a blank, in the same style as the other sources, everywhere a source shows.
//  * template.html srcOf(): the fallback for a raid item / an epic (anything else with no source keeps "Source not listed"); the slot
//    rows, ▲, ▼, setup off hands and the tooltip all go through it.
//  * data.js trinketSrc(): the Trinkets tab's sources are read again from the item data (no fights), same fallback.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var B = '../private/bis-page/', dt = src(B + 'data.js'), tp = src(B + 'template.html'), dj = src(B + 'data.json');
  var NOSRC = 'Raid drop, boss not known yet';

  T.run('BiS sources: unknown sources (private/bis-page, local only)', function () {
    T.group('BiS sources: "Raid drop, boss not known yet"');
    if (!dt || !tp) { T.warn('private/bis-page not readable here'); return; }
    T.ok(tp.indexOf("var NOSRC = '" + NOSRC + "';") >= 0, 'template.html: the text');
    T.ok(/function srcOf\(id\) \{ var it = IT\[id\]; return \(it && it\.from\) \|\| \(it && it\.raid \? NOSRC : 'Source not listed'\); \}/.test(tp), 'template.html srcOf: no source on a raid item → the text (round 382: not on every epic); anything else → "Source not listed"');
    T.ok(tp.indexOf("'</span><span class=\"src\">' + esc(slotSrc(id)) + '</span>'") >= 0 && /function slotSrc\(id\) \{\s+var t = srcOf\(id\)/.test(tp), 'template.html: the slot rows (main item) show the short source of srcOf (round 386), same .src style');
    T.ok(/\.doll \.slot, \.weap \.slot \{ height: 76px;/.test(tp) && /\.sts \{ display: grid; grid-template-columns: repeat\(5,/.test(tp) && /\.bsum \{ display: grid; grid-template-columns: minmax\(0, 1fr\) 200px auto;/.test(tp), 'template.html (round 386): slot rows of one height, ten stat fields in a fixed grid, the DPS box in one place');
    T.ok(/function src\(id\) \{ return '<span class="src">' \+ esc\(srcOf\(id\)\) \+ raidTag\(id\) \+ '<\/span>'; \}/.test(tp), 'template.html: src() (▲ and the main line) uses srcOf');
    T.ok(/esc\(x\.src \|\| srcOf\(x\.id\)\) \+ raidTag\(x\.id\)/.test(tp) && /esc\(x\.ohSrc \|\| srcOf\(x\.oh\)\) \+ raidTag\(x\.oh\)/.test(tp), 'template.html: ▼ rows and setup off hands fall back to srcOf');
    T.ok(/'<div class="tipx">' \+ esc\(srcOf\(a\.getAttribute\('data-id'\)\)\) \+ '<\/div>'/.test(tp), 'template.html: the tooltip shows the source, unknown ones too');
    T.ok(tp.indexOf("|| 'Source not listed'; }") < 0, 'template.html: the old blanket "Source not listed" fallback is gone');
    T.ok(/const trinketSrc = it =>/.test(dt) && /m\.src = trinketSrc\(it\);/.test(dt) && /'Raid drop, boss not known yet' : 'Source not listed'/.test(dt), 'data.js: the Trinkets tab sources come from the item data again, same fallback');

    if (!dj) { T.warn('data.json not readable here'); return; }
    var D = JSON.parse(dj), IT = D.items, m = /function srcOf\(id\) \{[^\n]*\}/.exec(tp), srcOf = m && new Function('IT', 'NOSRC', m[0] + '; return srcOf;')(IT, NOSRC);
    T.ok(!!srcOf, 'srcOf can be run against data.json');
    if (!srcOf) return;
    // 2026-12-15 (round 361): Dreamless Sky Epaulets (278441) has a source now ("Drop: Hyjal Summit", the Dreambound Cache, Nythus the
    // Dreambound's chest, item scan of round 360): Bracers of the Unmade King (Hyjal Summit, no boss yet) takes its place here
    // 2026-12-17 (round 364, item scan): Wowhead now names their bosses (Bracers of the Unmade King and King's Covenant: Valdrus
    // Blackthorne; Band of the Bound Wyrm: the Dreambound Cache), so three items Wowhead still names no source for take their place
    // 2026-12-19 (round 371, Xn: "try to find out where they are from"): Wowhead names a source for those three now (below), so the items
    // still without one take their place: Grips of Tortured Worlds (raid Pending), Drape of the Black March and Demonheart Gloves (Hyjal Summit)
    // 2026-12-23 (round 394): those three have their boss now; no raid item is without a source, so the fallback is checked on a made-up one
    [['278923', 'Grips of Tortured Worlds', 'Drop: Umbrinoth'], ['278917', 'Drape of the Black March', 'Drop: Umbrinoth'], ['280888', 'Demonheart Gloves', 'Token: Corrupted Gloves of the Harbinger (Ravus and Darlissa)']].forEach(function (x) {
      T.ok(IT[x[0]] && srcOf(x[0]) === x[2], x[1] + ': "' + x[2] + '"', IT[x[0]] && srcOf(x[0])); });
    IT._t = { raid: 'Barrow Deeps' }; T.eq(srcOf('_t'), NOSRC, 'a raid item without a source: the text'); delete IT._t;
    [['280208', 'Bracers of the Unmade King', 'Drop: Valdrus Blackthorne'], ['278495', "King's Covenant", 'Drop: Valdrus Blackthorne'], ['278395', 'Band of the Bound Wyrm', 'Drop: Nythus the Dreambound'],
     ['278946', 'Deepburn Mantle', 'Drop: Umbrinoth'], ['278964', "Darlissa's Embrace", 'Drop: Darlissa']].forEach(function (x) {
      T.ok(IT[x[0]] && srcOf(x[0]) === x[2], x[1] + ': "' + x[2] + '" (2026-12-17, round 364: Wowhead / Xn)', IT[x[0]] && srcOf(x[0])); });
    [['278980', "Hunter's Trophy", 'Drop: Sonya Darkhallow'], ['278940', 'Circlet of Preserved Moments', "Drop: Del'lynar's Effects"],
     ['278986', 'Defiance Waistcord', 'Drop: Umbrinoth']].forEach(function (x) {
      T.ok(IT[x[0]] && srcOf(x[0]) === x[2] && IT[x[0]].raid === 'Barrow Deeps', x[1] + ': "' + x[2] + '", Barrow Deeps (2026-12-19, round 371: Wowhead)', IT[x[0]] && srcOf(x[0])); });
    // 2026-12-12, Xn: "shriekstep slippers ... they're from kathris"
    T.ok(IT['278463'] && srcOf('278463') === 'Drop: Kathris' && IT['278463'].raid === 'Hyjal Summit', 'Shriekstep Slippers: Drop: Kathris (Hyjal Summit)', IT['278463'] && srcOf('278463'));
    var pend = Object.keys(IT).filter(function (id) { return IT[id].raid === 'Pending'; });
    T.eq(pend.length, 0, 'no raid item on the page without its raid (round 394)');
    T.ok(Object.keys(IT).every(function (id) { var it = IT[id]; return !!srcOf(id) && (it.from || (it.raid ? srcOf(id) === NOSRC : srcOf(id) === 'Source not listed')); }), 'no item on the page has a blank source');
    T.ok(IT['280887'] && IT['280887'].raid === "Onyxia's Lair" && /Onyxia/.test(IT['280887'].from), 'Demonheart Skullcap: Onyxia\'s Lair (token from Onyxia)', IT['280887'] && IT['280887'].raid);
    T.ok(IT['280883'] && /The Wild King/.test(IT['280883'].from), 'Demonheart Robes: The Wild King', IT['280883'] && IT['280883'].from);
    if (D.trinkets) { var tm = D.trinkets.meta;
      T.ok(Object.keys(tm).every(function (id) { return tm[id].src && !/Pending/.test(tm[id].src); }), 'Trinkets tab: every trinket has a source, never "Pending"');
      T.ok(Object.keys(tm).every(function (id) { return ['Drop', 'Vendor', 'Quest'].indexOf(tm[id].src) < 0 || !IT[id] || IT[id].from === tm[id].src; }), 'Trinkets tab: the sources match the item data (no stale "Drop" / "Vendor" / "Quest")'); }
    if (D.p1 && D.p1.loot) { var L = D.p1.loot;
      T.ok(D.p1.raids.indexOf('Pending') < 0 && L["Onyxia's Lair"] > 0 && L['Hyjal Summit'] > 0 && L['Barrow Deeps'] > 0, 'Phase 1 raid counters: one per raid, none for "Pending"', D.p1.raids.map(function (r) { return r + ' ' + L[r]; }).join(', ')); }
  });
})();
