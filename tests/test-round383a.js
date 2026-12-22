// Round 383 tests (2026-12-22, Xn: "start on the small items"), the page's part: charts say when they are out of date, stale results
// stay readable, the start-up check does one row before the page shows, the keyboard focus stays on the button that was pressed,
// the Race menu of the Stats card says what it is for, the worn item is marked in the item list.
(function () {
  function src(u) { try { var x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  T.run('round 383: the page (source)', function () {
    T.group('round 383: the page (source)');
    var app = src('../app/app.js'), core = src('../app/new/core.js'), html = src('../index.html'), rk = src('../app/new/ranking.css'), dk = src('../app/new/dock.css'), cl = src('../app/new/classic.css');
    if (!app || !core || !rk || !dk || !cl) { T.warn('app/ not readable here (file://)', ''); return; }
    T.ok(/list\[top\]\.firstFight\.dps !== D\.probe\[top\]\) return false;/.test(app) && !/list\.some\(function \(r, i\) \{ return r\.firstFight/.test(app), 'start-up: one shipped row is checked before the page shows');
    T.ok(/runCfg = rc; results = list; checkShipped\(list\);/.test(app) && /requestIdleCallback/.test(app), 'the others in idle time');
    T.ok(app.indexOf('Quick sim this build') < 0 && app.indexOf('press Quick sim ') < 0 && app.indexOf('Press <b>Quick estimate (not added)</b>') > 0 && html.indexOf('>Quick estimate (not added)</button>') > 0, 'the editor names its button as it is called');
    T.ok(!/#results\.old > tbody \{ opacity/.test(cl) && !/\.dock\.old \.dkhost \{ opacity/.test(dk) && !/\.old > :not\(\.qold\) \{ opacity/.test(cl + src('../app/new/editor.css')), 'stale results: no text is faded');
    T.ok(/#results\.old > tbody > tr:not\(\.newrow, \.pend\)/.test(cl), '"+ New build" and your draft do not look stale');
    T.ok(/id="chOld" role="status" hidden/.test(html) && /data-proxy="chRun">Draw chart again/.test(html), 'the line of an old chart has its draw button');
    T.ok(/aria-describedby="raceNote"/.test(html) && /id="raceNote">only for the stats shown here, not the ranking</.test(html), 'the Race menu in Stats says what it changes');
    T.ok((core.match(/focus\(/g) || []).length === (core.match(/focus\(\{ preventScroll: true \}\)/g) || []).length, 'core.js never scrolls the page for the focus');
  });

  // The page itself, in a frame (browser only)
  if (typeof document === 'undefined' || typeof document.createElement !== 'function' || typeof location === 'undefined' || !/^https?:$/.test(location.protocol) || typeof Promise === 'undefined' || !T.async) return;
  (T.page || T.async)('round 383: the page', function (done) {
    var G = 'round 383: the page', kept = {}, f = document.createElement('iframe'), sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var ok = function (c, n, d) { T.group(G); T.ok(c, n, d); }, eq = function (a, b, n) { T.group(G); T.eq(a, b, n); };
    var site = location.href.replace(/tests\/[^\/]*$/, '');
    function keys() { return Object.keys(localStorage).filter(function (k) { return k.indexOf('wfs.') === 0; }); }
    keys().forEach(function (k) { kept[k] = localStorage.getItem(k); });
    function end() {
      f.remove(); keys().forEach(function (k) { if (!(k in kept)) localStorage.removeItem(k); });
      Object.keys(kept).forEach(function (k) { localStorage.setItem(k, kept[k]); }); done();
    }
    async function until(fn, ms) { var t0 = Date.now(); while (Date.now() - t0 < (ms || 40000)) { try { if (fn()) return true; } catch (e) { /* not there yet */ } await sleep(60); } return false; }
    f.style.cssText = 'position:absolute;left:-9999px;top:0;width:1400px;height:900px;border:0'; document.body.appendChild(f);
    (async function () {
      keys().forEach(function (k) { localStorage.removeItem(k); }); localStorage.setItem('wfs.tour', '1');
      f.src = site + 'index.html?x=' + Math.random();
      if (!await until(function () { var w = f.contentWindow; return w.document.readyState === 'complete' && w.WL && w.WL.APP && w.WL.APP.results.length && !w.WL.APP.running; })) throw new Error('the page did not open');
      await sleep(400);
      var w = f.contentWindow, d = w.document, W = w.WL, A = W.APP, N = W.NEWUI, el = function (id) { return d.getElementById(id); }, q = function (s) { return d.querySelector(s); };
      var set = function (id, v) { var i = el(id); i.value = v; i.dispatchEvent(new w.Event('change', { bubbles: true })); };
      var press = async function (n) { n.focus(); n.click(); await sleep(60); return d.activeElement; };   // Enter on a button = focus + click
      var cs = function (n) { return w.getComputedStyle(n); }, shown = function (n) { return !!n && n.getClientRects().length > 0; };

      // 11: the focus
      var bk = N.sel.split('|')[0], other = A.results.map(function (r) { return r.build.key; }).filter(function (k) { return k !== bk; })[0];
      var a = await press(q('#results [data-races="' + other + '"]'));
      ok(a.getAttribute('data-races') === other && a.getAttribute('aria-expanded') === 'true', '+4 races: the focus stays on it', a.outerHTML.slice(0, 90));
      a = await press(a); ok(a.getAttribute('data-races') === other && a.getAttribute('aria-expanded') === 'false', 'and when they are hidden again');
      a = await press(q('#results [data-pin="' + other + '"]')); ok(a.getAttribute('data-pin') === other && a.getAttribute('aria-pressed') === 'true', 'Pin: stays');
      a = await press(q('.tray [data-pin="' + other + '"]')); ok(a.getAttribute('data-pin') === other && a.closest('#results') && a.getAttribute('aria-pressed') === 'false', 'Unpin in the tray: on to the row\'s own pin');
      await press(a); a = await press(q('.tray [data-rk="unpin"]')); ok(a.matches('#results tr.row.sel'), 'Clear: on to the selected row', a.tagName);
      a = await press(q('#cFoldBtn')); ok(a.getAttribute('data-crail') === 'open', 'folding the column: on to the button that opens it');
      a = await press(a); eq(a.id, 'cFoldBtn', 'opening it: on to the button that folds it');
      await press(a); a = await press(q('[data-crail="buffs"]')); eq(a.id, 'tab_buffs', 'the rail\'s Buffs: on to the tab it opened');
      el('tab_gear').click(); q('[data-gslot="neck"]').click(); await sleep(60);
      var list = q('#gbHits .gblist'), li = q('#gbHits .gbhitli.worn'), picks = d.querySelectorAll('#gbHits [data-gpick]'), p = picks[Math.min(9, picks.length - 1)], id = p.getAttribute('data-gpick');
      ok(li && li.querySelector('.gbworn') && li.querySelector('[aria-current="true"]') && d.querySelectorAll('#gbHits .gbhitli.worn').length === 1, 'the item list marks the one you wear');
      list.scrollTop = 160; var y = list.scrollTop, ty = p.getBoundingClientRect().top;
      a = await press(p); ok(a.getAttribute('data-gpick') === id && a.closest('.gbhitli').classList.contains('worn'), 'an item picked: the focus stays on it, and it is the marked one now');
      ok(Math.abs(q('#gbHits .gblist').scrollTop - y) < 2 && y > 0, 'and the list stays where it was scrolled to', y + ' ' + q('#gbHits .gblist').scrollTop);
      ok(Math.abs(a.getBoundingClientRect().top - ty) < 90, 'the page does not jump', ty + ' ' + a.getBoundingClientRect().top);
      a = await press(q('#gbEdit [data-gact="off"]')); eq(a.getAttribute('data-gact'), 'equip', 'Take it off: on to Put it on');

      // 9: the item changed the settings: the list is stale and readable
      ok(el('results').classList.contains('old') && [q('#results tr.row'), q('#results td.vs'), q('#results .newrow td'), q('#dockbody .dkhost:not([hidden])')].every(function (n) { return +cs(n).opacity === 1; }), 'stale results: the text is not faded');
      ok(cs(q('#results tr.row')).filter !== 'none' && cs(q('#results .newrow')).filter === 'none', 'the rows lose their colour, "+ New build" does not');
      eq(cs(q('#results td.bn .act')).opacity, '1', '"Edit a copy" is not faded');
      A.applySnapshot(A.runCfg && W.settingsSnapshot(A.runCfg)); await sleep(60);
      ok(!el('results').classList.contains('old'), 'the settings back: not stale');

      // 8: a chart
      N.reveal('charts'); await sleep(100);
      ok(A.chart && A.chart.shipped && el('chOld').hidden, 'the shipped chart with the default settings: up to date');
      set('duration', 97); ok(!el('chOld').hidden && /default settings, not yours/.test(el('chOldTxt').textContent) && el('charts').classList.contains('old'), 'with other settings it says so');
      set('iterations', 10); q('[data-ckind="len"]').click(); ok(el('chOld').hidden, 'a tab without a chart: nothing to say');
      a = el('chRun'); a.click(); if (!await until(function () { return !a.disabled; }, 60000)) throw new Error('the chart did not finish');
      ok(A.chart.kind === 'len' && el('chOld').hidden && !el('charts').classList.contains('old'), 'a chart just drawn: up to date');
      set('duration', 120); eq(el('chOldTxt').textContent, 'Drawn with earlier settings.', 'the fight length changed: out of date');
      ok(!el('chOld').hidden && shown(q('#chOld button')), 'with its button');
      set('duration', 97); ok(el('chOld').hidden && !el('charts').classList.contains('old'), 'the old value back: up to date again');
      var B = W.BUILDS[0], was = B.params; B.params = Object.assign({}, B.params, { lifeTapPct: 12 }); A.showStale();
      eq(A.chartOld(A.chart), 'builds', 'a build changed: out of date'); ok(/builds changed/.test(el('chOldTxt').textContent), 'and it says so');
      B.params = was; A.showStale(); eq(A.chartOld(A.chart), '', 'and back');
      set('duration', 110); q('#chOld button').focus(); q('#chOld button').click(); await until(function () { return !el('chRun').disabled && el('chOld').hidden; }, 60000);
      ok(el('chOld').hidden && A.chart.dur === 110 && d.activeElement === el('chRun'), '"Draw chart again" draws it, the focus goes to Draw chart', d.activeElement.id);
      q('[data-ckind="scale"]').click(); ok(!el('chOld').hidden, 'back to the other tab: its own chart is still out of date');

      // 7: a shipped row that differs → a live run
      A.applySnapshot(W.settingsSnapshot(A.runCfg)); await sleep(50);
      var D = W.DEFAULT_RESULTS, i = D.probe.length - 1, pr = D.probe[i];
      A.checkShipped(); await sleep(1500); ok(!A.running && A.results.length === D.results.length, 'the shipped rows checked: all as they should be');
      D.probe[i] = pr + 1; A.checkShipped(); var ran = await until(function () { return A.running; }, 15000);
      ok(ran && !A.results.length, 'one that differs: the shipped numbers go and a live run starts'); A.stop(); D.probe[i] = pr;
      end();
    })().catch(function (e) { ok(false, 'the page: ' + e.message, e.stack); end(); });
  });
})();
