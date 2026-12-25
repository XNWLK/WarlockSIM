// Round 376 tests — the user picked two of the visual mockups ("i like 2 and 4"):
//  * 2, the Sim bar (app/new/header.css): Sim! with its key (S; Esc while it is Stop), a status light (green up to date, orange
//    changed), the stat chips as one strip with a short line in each stat's colour.
//  * 4, the gear builder (app/new/gear.css + app.js gbSlotHtml): the item's quality on the slot (data-q) frames its icon and tints
//    the slot, the item level as a badge (.gbil), the value as a pill, dashed empty slots. The classic page hides the badge.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }

  T.run('round 376: Sim bar and gear builder looks', function () {
    T.group('round 376: css');
    var h = src('../app/new/header.css'), g = src('../app/new/gear.css'), a = src('../app/app.js'), cl = src('../classic.html');
    T.ok(/\.simbar #runBtn::after \{ content: 'S'/.test(h) && /\.simbar #runBtn\.stop::after \{ content: 'Esc'; \}/.test(h), 'Sim! shows its key, Stop shows Esc');
    T.ok(/\.simstatus \.st::before \{ content: ''/.test(h) && /\.simstatus \.st\.ok::before \{ background: var\(--good\)/.test(h) && /\.simstatus \.st\.warn::before \{ background: var\(--c-crit\)/.test(h), 'the status light: green up to date, orange changed');
    T.ok(/#statbar \.chip::after \{[^}]*background: var\(--c, var\(--muted\)\)/.test(h) && /\.simbar #statbar \{[^}]*background: var\(--sunk\)/.test(h), 'the chips: one strip, a line in each stat\'s colour');
    T.ok(!/#statbar \.chip \{[^}]*border-left/.test(h), 'no more left border on a chip');
    ['poor', 'uncommon', 'rare', 'epic', 'legendary'].forEach(function (q) { T.ok(new RegExp('#gear \\.gbslot\\[data-q=' + q + '\\] \\{ --vq: var\\(--').test(g), 'quality ' + q + ' has its colour'); });
    T.ok(/#gear \.gbslot\.full \.gbico\.img \{ border: 2px solid var\(--vq\)/.test(g), 'the icon framed in its quality');
    T.ok(/#gear \.gbslot:not\(\.full\) \{ border-style: dashed/.test(g), 'empty slots dashed');
    T.ok(/#gear \.gbil \{/.test(g) && /#gear \.gbil::before \{ content: 'ilvl '; /.test(g) && /#gbWeap \.gbil::before \{ content: ''; \}/.test(g), 'the item level badge (the number alone in the weapon row)');
    T.ok(/#gear \.gbval \{[^}]*border-radius: 999px/.test(g), 'the value as a pill');
    T.ok(/\(shown && it\.quality \? ' data-q="' \+ esc\(it\.quality\) \+ '"' : ''\)/.test(a) && /<span class="gbil" title="Item level ' \+ esc\(it\.ilvl\)/.test(a), 'app.js writes the quality and the item level');
    T.ok(/\.gbil \{ display: none; \}/.test(cl), 'the classic page hides the badge');
    var ids = Object.keys(WL.ITEMS || {}), noLvl = ids.filter(function (k) { return !WL.ITEMS[k].ilvl; });
    T.eq(noLvl.length, 0, 'every item has an item level', noLvl.slice(0, 5));
  });

  T.run('round 376: the page', function () {
    T.group('round 376: dom');
    if (typeof document === 'undefined' || !document.getElementById('gear')) return;   // the test page has no gear builder: only where one is loaded
    var s = document.querySelector('#gear .gbslot.full[data-q]');
    if (!s) return;
    T.ok(!!s.querySelector('.gbil'), 'a worn item shows its level');
  });

  T.run('round 397: an enchanted slot shows both values', function () {   // Xn: the item's value green, the enchant's blue
    T.group('round 397: css and code');
    var g = src('../app/new/gear.css'), a = src('../app/app.js');
    T.ok(/#gear \.gbval \.gbve, #gear \.gbhv\.en \{ color: var\(--c-haste\)/.test(g), 'the enchant\'s value is blue, in the slot and in the enchant list');
    T.ok(/#gear \.gbval \{[^}]*color: var\(--good\)/.test(g) && /#gear \.gbhv \{[^}]*color: var\(--good\)/.test(g), 'the item\'s value stays green');
    T.ok(!/#gear \.gbsn \{[^}]*(nowrap|overflow)/.test(g) && /#gear \.gbval \{[^}]*white-space: nowrap/.test(g), 'a value without room goes to its own line, never cut off');
    T.ok(/function gbEnchSp\(e, en, ctx\)/.test(a) && /WL\.enchantAbout\(e\.id, ctx\.b\)/.test(a), 'a weapon enchant\'s effect counts as in the enchant list');
    if (typeof document === 'undefined' || !document.getElementById('gear')) return;
    var v = document.querySelector('#gear .gbslot.full .gbve');
    if (v) T.ok(/^≈ [\d,.]+[+−][\d,.]+ SP$/.test(v.parentNode.textContent), 'e.g. ≈ 130+65 SP: ' + v.parentNode.textContent);
  });
})();
