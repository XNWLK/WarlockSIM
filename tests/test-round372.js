// Round 372 tests (2026-12-19, Xn via the addon chat: "add an easy way to remove custom builds straight from the build section,
// maybe a nice button there instead of having to go into the build editor to remove it. show me some options"; picked: a ✕ on
// the row, asking first). The ranking (app/new/ranking.js) gives each row of yours a ✕ after "Edit this build"; it turns into
// "Remove? Yes / No"; Yes calls app.js edRemove (as the editor's Remove), No / Escape / a click elsewhere put the ✕ back.
// app.js's row click (open / close) skips the row's [data-rk] buttons.
// Also round 372 (a player: a build added with "Add to the sheet" waited unsimmed, out of the ranking, until Sim!; Xn picked
// "one add button"): step 8 has one button that saves AND sims (Add to the ranking / Update in the ranking, + Add as a new build
// for a build of yours); #edSave / #edSaveNew stay hidden as what it presses; Quick sim is "Quick estimate (not added)".
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var rk = src('../app/new/ranking.js'), app = src('../app/app.js'), css = src('../app/new/ranking.css');
  var part = src('../app/new/html/60-editor.html'), edj = src('../app/new/editor.js'), edc = src('../app/new/editor.css'), page = src('../index.html');

  T.run('Round 372: remove a build of yours from the ranking', function () {
    T.group('Round 372: the ✕ on a row of yours');
    if (!rk || !app) { T.warn('app sources not readable here'); return; }
    T.ok(/\(b\.custom \? rmHtml\(b\) : ''\)/.test(rk), 'ranking.js: only a row of yours gets the ✕ (rmHtml)');
    T.ok(/data-rk="rm" data-key="' \+ k \+ '"/.test(rk) && /aria-label="Remove ' \+ n \+ '"/.test(rk), 'ranking.js: the ✕ names the build it removes');
    T.ok(/'<span class="rmask" role="group"[^\n]*Remove\?/.test(rk) && /data-rk="rmyes"/.test(rk) && /data-rk="rmno"/.test(rk), 'ranking.js: the ✕ asks "Remove? Yes / No" first');
    T.ok(/if \(a === 'rmyes'\) \{/.test(rk) && /A\.edRemove\(key\)/.test(rk) && /N\.toast\('Removed "' \+ bd\.short \+ '"\.'/.test(rk), 'ranking.js: Yes removes it (app.js edRemove) and says so');
    T.ok(/if \(A\.running\) \{ N\.toast\('A sim is running/.test(rk.slice(rk.indexOf("a === 'rmyes'"))), 'ranking.js: not while a sim runs');
    T.ok(/if \(a === 'rmno'\) \{ rmAsk\(null\); return; \}/.test(rk) && /e\.key === 'Escape'\) rmAsk\(null\)/.test(rk) && /closest\('\.rmask, \[data-rk="rm"\]'\)\)\) rmAsk\(null\)/.test(rk),
      'ranking.js: No, Escape or a click elsewhere put the ✕ back');
    T.ok(/edRemove: function \(\) \{ return edRemove; \}/.test(app), 'app.js: edRemove is given to the new layout');
    T.ok(/if \(t\.closest\('tr\.row \[data-rk\]'\)\) return;\s+[^\n]*\n\s+var tr = t\.closest\('tr\.row'\);/.test(app), 'app.js: the ✕ / Yes / No do not open or close the row');
    T.ok(/#results\.rk td\.bn \.act\.rm \{/.test(css) && /#results\.rk td\.bn \.rmask \{/.test(css), 'ranking.css: the ✕ and the question have their look');

    T.group('Round 372: step 8, one button adds and sims');
    if (!part || !edj) { T.warn('editor sources not readable here'); return; }
    T.ok(/id="edSimMine"[^>]*>Add to the ranking<\/button>/.test(part) && /id="edSimNew" hidden[^>]*>Add as a new build<\/button>/.test(part), '60-editor.html: Add to the ranking (+ Add as a new build, hidden until you edit one of yours)');
    T.ok(/id="edQuick"[^>]*>Quick estimate \(not added\)<\/button>/.test(part) && part.indexOf('Sim! (add mine)') < 0, '60-editor.html: Quick estimate (not added); no Sim! (add mine)');
    T.ok(/#editor \.edsimrow #edSave, #editor \.edsimrow #edSaveNew \{ display: none !important; \}/.test(edc), 'editor.css: Add to the sheet is never shown in the new layout');
    T.ok(/function simNames\(ed\)/.test(edj) && /'Update in the ranking' : 'Add to the ranking'/.test(edj) && /sn\.hidden = !mine/.test(edj), 'editor.js: the names follow the build (Update in the ranking / Add as a new build)');
    T.ok(/var sv = \$\(asNew \? 'edSaveNew' : 'edSave'\), run = \$\('runBtn'\)/.test(edj) && /sv\.click\(\);[^\n]*\n\s+if \(run && !run\.disabled\) run\.click\(\);/.test(edj), 'editor.js: saving is always followed by the sim');
    T.ok(/t\.closest\('#edSimNew'\)\) \{ e\.preventDefault\(\); simMine\(true\);/.test(edj), 'editor.js: Add as a new build saves a new build and sims it');
    T.ok(/function addTxt\(k\) \{ return WL\.NEWUI \? /.test(app) && app.split('\n').filter(function (l) { return /"(Add to the sheet|Update on the sheet)"/.test(l) && !/^\s*\/\//.test(l); }).length === 0, 'app.js: the messages name the buttons of the page you are on (addTxt)');
    T.ok(/(WL\.NEWUI \? ' — simming it now' : ' — press Sim! to simulate it')/.test(app), 'app.js: after saving, the new layout says it is simming');
    if (page) T.ok(page.indexOf('>Add to the ranking</button>') > 0 && page.indexOf('Quick estimate (not added)') > 0, 'index.html (built from the partials): the new step 8');

  });
})();
