// Round 373 tests (2026-12-19). A player's feedback Xn pasted: "the quantity of windows on the screen, vertical scrolling can
// kinda be confusing/ pain in the ass" (the page, the analytics and the column all scrolled, one inside the other). Xn picked
// "fit to the window": on wide windows (over 1100 px) the page is a frame of the window again and never scrolls; the ranking and
// the analytics share the left side, the analytics' handle is the line between them (drag; double-click / Home / the ⋯ menu:
// the default split), each box scrolls by itself; the Charts section is a tab of the analytics (key C and the Charts link open
// it). "Builds ↑" is hidden there (nothing to scroll back to). Narrow windows keep their one scrolling column.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var B = '../app/new/', colc = src(B + 'column.css'), dkc = src(B + 'dock.css'), dkj = src(B + 'dock.js'), chc = src(B + 'charts.css'), chj = src(B + 'charts.js'),
    colj = src(B + 'column.js'), hdc = src(B + 'header.css'), rkc = src(B + 'ranking.css'), shell = src(B + 'html/00-shell.html'), dkh = src(B + 'html/40-dock.html'),
    chh = src(B + 'html/70-charts.html'), page = src('../index.html');

  T.run('Round 373: the page fits the window', function () {
    T.group('Round 373: a frame of the window, Charts as a tab');
    if (!colc || !dkc || !dkj) { T.warn('app sources not readable here'); return; }
    T.ok(colc.indexOf('#app:has(> #work) { height: auto; min-height: 100vh; }') < 0 && /@media \(min-width: 1101px\) \{\n  \.work > \.char, \.work > \.crail \{ contain: size; \}\n\}/.test(colc),
      'column.css: wide windows no longer let #app grow (header.css keeps it 100vh); the column is not sticky any more, it fills its rows');
    T.ok(dkc.indexOf('.dock { max-height: calc(100vh') < 0 && /\.work\.dkset \{ grid-template-rows: minmax\(0, 1fr\) var\(--dockH\); \}/.test(dkc) && /\.work\.dkset \.rank \{ max-height: none; \}/.test(dkc),
      'dock.css: a dragged handle sets the analytics height, the ranking takes the rest');
    T.ok(/\.work\.folded, \.work\.folded\.dkset \{ grid-template-rows: minmax\(0, 1fr\) auto; \}/.test(dkc), 'dock.css: folded analytics give the ranking everything, dragged or not');
    T.ok(/max-height: 40vh;/.test(rkc), 'ranking.css: the default split gives the ranking at most 40% of the window');
    T.ok(/var H_MIN = 120, RANK_MIN = 110;/.test(dkj) && /w\.clientHeight - RANK_MIN/.test(dkj), 'dock.js: the analytics can grow until 110 px are left for the ranking');
    T.ok(/function resizeTo\(px, save\) \{ setH\(px, save\); \}/.test(dkj) && dkj.indexOf('window.scrollBy(0, dh)') < 0, 'dock.js: dragging no longer scrolls the page');
    T.ok(/charts: 'Charts' \}/.test(dkj) && /upgrades: 70, charts: 75, compare: 80/.test(dkj) && /charts: '<path/.test(dkj), 'dock.js: a Charts tab (label, icon), between Upgrades and Compare');
    T.ok(dkh.indexOf('<!--#include 45-dock-extra.html-->\n<!--#include 70-charts.html-->\n    </div>') > 0 && shell.indexOf('70-charts.html') < 0, '40-dock.html: the charts are inside the analytics body (no longer at the page bottom)');
    T.ok(/id="chartArea" data-reveal="dock:charts unfold:charts"/.test(chh) && chh.indexOf('<kbd>C</kbd> opens this tab') > 0, '70-charts.html: the section is the Charts tab; C opens it');
    T.ok(/#dockbody > \.charts #chFold \{ display: none; \}/.test(chc) && /#dockbody > \.charts\.folded \.chbody \{ display: block; \}/.test(chc), 'charts.css: no Fold of its own inside the tab, never folded there');
    T.ok(/@container dock \(max-width: 1250px\) \{ \.chgrid, \.bvgrid \{ grid-template-columns: minmax\(0, 1fr\); \} \}/.test(chc), 'charts.css: a narrow analytics box puts the side table under the chart');
    T.ok(/#dockbody #charts, #dockbody #lenSheet \{ scroll-margin-top: 200px; \}/.test(chc), 'charts.css: C keeps the chart kinds in view');
    T.ok(/are its Charts tab \(key C\)/.test(chj) && chj.indexOf('further down (key C)') < 0, 'charts.js: the tour says where the charts are');
    T.ok(/if \(db && db\.contains\(ca\)\) db\.scrollTop = 0;/.test(chj), 'charts.js: the Racials tab scrolls the analytics body, not the page');
    T.ok(colj.indexOf('The charts are a tab of the analytics') > 0 && colj.indexOf('always at the bottom, full width') < 0 && /Ranking \/ analytics: back to the default split/.test(colj), 'column.js: the Layout popup says where the charts are; its button resets the split');
    T.ok(dkh.indexOf('Drag to move the line between the ranking and the analytics') > 0 && dkh.indexOf('>Back to the default split</button>') > 0, '40-dock.html: the handle and the ⋯ menu speak of the split');
    T.ok(/@media \(min-width: 1101px\) \{ \.simbar #simToTop \{ display: none; \} \}/.test(hdc), 'header.css: "Builds ↑" only where the page scrolls (narrow windows)');
    if (page) {
      var a = page.indexOf('id="dockbody"'), c = page.indexOf('id="chartArea"'), k = page.indexOf('id="char"');
      T.ok(a > 0 && c > a && k > c, 'index.html (built from the partials): #chartArea sits in #dockbody, before the column');
    }
  });
})();
