// Round 323 tests (P9 of the new layout, plan section 4 "live test"): index.html and new.html running side by side in
// frames of this page (same origin, 1400 x 900), in the browser only (the Node runner has no frames: nothing is run there).
//  1. Both pages open without errors (new.html: WL.NEWUI.errors empty), both show the shipped results
//     (WL.APP.isShipped()), with equal settings (WL.APP.snapshot()), equal results, ranking order, best row and weights.
//  2. A short twin replay BY ID on both pages (a buff, a consumable, two Fight & pets fields, the Quick setup's Max
//     button, Restore all defaults): equal settings and equal "changed since the run" (dirty) after each step.
//  3. The layout switch (app/layout-switch.js, plan 1.9): "Try the new layout" stores the pick 'new' and opens new.html
//     with the settings; "Classic layout" stores 'classic' and opens index.html, which then stays; index.html with the
//     pick 'new' moves on to new.html keeping "?…" and "#…"; new.html never moves.
// Every wfs.* key of this browser is put aside first and put back at the end (also after a run that was cut off: the
// copy waits in 'wfsLiveTestBackup' until the next run puts it back). The tour counts as seen during the test.
(function () {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function' || typeof location === 'undefined' ||
    !/^https?:$/.test(location.protocol) || typeof Promise === 'undefined') return;

  var BK = 'wfsLiveTestBackup';
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function wfsKeys() { var o = []; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^wfs\./.test(k)) o.push(k); } return o; }
  function putAside() {
    var old = localStorage.getItem(BK);
    if (old) putBack();                                             // an earlier run was cut off: its copy first
    var b = {}; wfsKeys().forEach(function (k) { b[k] = localStorage.getItem(k); });
    localStorage.setItem(BK, JSON.stringify(b));
    wfsKeys().forEach(function (k) { localStorage.removeItem(k); });
    localStorage.setItem('wfs.tour', '1');
  }
  function putBack() {
    var b = {}; try { b = JSON.parse(localStorage.getItem(BK) || '{}'); } catch (e) { b = {}; }
    wfsKeys().forEach(function (k) { localStorage.removeItem(k); });
    Object.keys(b).forEach(function (k) { localStorage.setItem(k, b[k]); });
    localStorage.removeItem(BK);
  }
  function frame() {
    var f = document.createElement('iframe');
    f.style.cssText = 'position:absolute;left:-9999px;top:0;width:1400px;height:900px;border:0'; f.setAttribute('aria-hidden', 'true');
    document.body.appendChild(f); return f;
  }
  // Wait until the frame shows a NEW document (not old, the one it had) whose page is ready: WL.APP with results, no run
  // going, new.html's modules ready. page: 'index' / 'new'. (A document, not the window, marks "new": the first page in a
  // frame keeps the window of its empty start page.)
  async function ready(f, page, old, ms) {
    var t0 = Date.now();
    while (Date.now() - t0 < (ms || 45000)) {
      await sleep(100);
      try {
        var w = f.contentWindow;
        if (w.document === old || w.document.readyState !== 'complete' || !w.WL || !w.WL.APP) continue;
        var isNew = /\/new\.html$/.test(w.location.pathname);
        if (page && (page === 'new') !== isNew) continue;
        if (!w.WL.APP.results.length || w.WL.APP.running || (isNew && (!w.WL.NEWUI || w.WL.NEWUI.phase !== 'ready'))) continue;
        await sleep(600);
        return w;
      } catch (e) { /* the frame is between two documents */ }
    }
    return null;
  }
  // the site's folder: the one above this file's tests/ folder (so the test also runs from another page)
  var SITE = (function () { try { return new URL('../', document.currentScript.src).href; } catch (e) { return '../'; } })();
  function open(f, url, page) { var old = null; try { old = f.contentDocument; } catch (e) { } f.src = SITE + url.replace(/^\.\.\//, ''); return ready(f, page, old); }
  function click(w, id) { var old = w.document; w.document.getElementById(id).click(); return old; }
  function pageOf(w) { return /\/new\.html$/.test(w.location.pathname) ? 'new.html' : 'index.html'; }
  var ck = function (s) { return String(s).replace(/custom_[a-z0-9]+/g, 'custom'); };
  var res = function (X) { return ck(X.results.map(function (r) { return r.build.key + '|' + r.race + '=' + r.dps + '±' + r.dpsErr; }).join(' ')); };
  var order = function (X) { return ck(X.rowsForView().map(function (r) { return X.id(r); }).join(' ')); };
  var wts = function (X) { return ck(JSON.stringify(Object.keys(X.weights).sort().map(function (k) { return [k, X.weights[k]]; }))); };
  function setVal(w, id, v) { var e = w.document.getElementById(id); e.value = v; e.dispatchEvent(new w.Event('input', { bubbles: true })); e.dispatchEvent(new w.Event('change', { bubbles: true })); }
  function errs(w) { return w && w.WL && w.WL.NEWUI ? w.WL.NEWUI.errors : []; }
  function noErrs(w, what) { var e = errs(w); T.ok(e.length === 0, what + ': no errors on new.html (WL.NEWUI.errors empty)', JSON.stringify(e).slice(0, 300)); }

  var frames = [];
  function finish(done) {
    frames.forEach(function (f) { try { f.remove(); } catch (e) { } });
    frames = [];
    putBack(); done();
  }

  T.async('round 323: index.html and new.html live, side by side', function (done) {
    putAside();
    var fI = frame(), fN = frame(); frames.push(fI, fN);
    (async function () {
      T.group('new layout live: both pages');
      var wI = await open(fI, '../index.html', 'index'), wN = wI && await open(fN, '../new.html', 'new');
      T.ok(wI && wN, 'index.html and new.html open in frames (1400 x 900) and get ready', !wI ? 'index.html not ready' : 'new.html not ready');
      if (!wI || !wN) return;
      var I = wI.WL.APP, A = wN.WL.APP, N = wN.WL.NEWUI;
      T.ok(!wI.WL.NEWUI && !wI.WL.LAYOUT, 'index.html stays the classic page (no WL.NEWUI, no WL.LAYOUT)');
      T.ok(N && wN.WL.LAYOUT === 'new' && N.phase === 'ready', 'new.html: the new layout, its modules ready');
      noErrs(wN, 'start');
      T.ok(I.isShipped() && A.isShipped(), 'both pages show the shipped results (WL.APP.isShipped())');
      T.eq(A.snapshot(), I.snapshot(), 'equal settings (WL.APP.snapshot())');
      var snap0 = I.snapshot();
      T.eq(res(A), res(I), 'equal results (build | race = DPS ± error)');
      T.eq(order(A), order(I), 'equal ranking order');
      var top = function (X) { var b = X.best(); return ck(X.rowsForView().filter(function (r) { return r.dps === b; }).map(function (r) { return X.id(r); }).join(' ')) + ' = ' + b; };
      T.eq(top(A), top(I), 'equal best row (' + top(I) + ')');
      T.eq(wts(A), wts(I), 'equal stat weights');

      T.group('new layout live: twin replay by id');
      var both = [wI, wN];
      async function step(name, fn) {
        both.forEach(function (w) { fn(w, w.document); });
        await sleep(350);
        T.eq(A.snapshot(), I.snapshot(), name + ': equal settings');
        T.eq(A.dirty, I.dirty, name + ': equal "changed since the run" (' + I.dirty + ')');
        noErrs(wN, name);
      }
      var dI = wI.document;
      var buff = Array.prototype.filter.call(dI.querySelectorAll('input[type=checkbox][id^="b_"]'), function (e) { return e.checked; })[0];
      var cons = Array.prototype.filter.call(dI.querySelectorAll('input[type=checkbox][id^="c_"]'), function (e) { return !e.checked; })[0];
      T.ok(buff && cons, 'a buff that is on and a consumable that is off found (' + (buff && buff.id) + ', ' + (cons && cons.id) + ')');
      if (buff) await step('buff ' + buff.id + ' off', function (w, d) { d.getElementById(buff.id).click(); });
      if (cons) await step('consumable ' + cons.id + ' on', function (w, d) { d.getElementById(cons.id).click(); });
      await step('fight length 150 s', function (w) { setVal(w, 'duration', 150); });
      var tg = dI.getElementById('targets'), tv = tg && Array.prototype.map.call(tg.options, function (o) { return o.value; }).filter(function (v) { return v !== tg.value; })[0];
      await step('targets ' + tv, function (w) { setVal(w, 'targets', tv); });
      T.ok(A.dirty && I.dirty, 'after the changes both pages know the results are from other settings');
      await step('Quick setup: Max', function (w, d) { d.querySelector('#quickbar [data-qside="max"]').click(); });
      T.ok(dI.querySelector('#quickbar [data-qside="max"]').getAttribute('aria-pressed') === 'true' &&
        wN.document.querySelector('#quickbar [data-qside="max"]').getAttribute('aria-pressed') === 'true', 'Quick setup: Max is pressed on both pages');
      T.ok(A.snapshot() !== snap0, 'the settings differ from the start now');
      await step('Restore all defaults (two clicks)', function (w, d) { d.getElementById('resetAll').click(); d.getElementById('resetAll').click(); });
      T.ok(A.snapshot() === snap0 && I.snapshot() === snap0, 'Restore all defaults: both pages back to the settings they started with');
    })().catch(function (e) { T.ok(false, 'live test (both pages) stopped', String(e && e.stack || e)); }).then(function () {
      // the switch next, with its own time (a new async test before this one ends, so the summary waits for it)
      frames.forEach(function (f) { try { f.remove(); } catch (e) { } }); frames = [];
      T.async('round 323: the layout switch, live', function (done2) {
        var f = frame(); frames.push(f);
        (async function () {
          T.group('new layout live: the layout switch');
          localStorage.removeItem('wfs.layoutPick');
          var w = await open(f, '../index.html', 'index');
          T.ok(!!w, 'index.html opens (no pick stored)'); if (!w) return;
          var b = w.document.getElementById('layoutSwitch');
          T.ok(b && !b.hidden && b.getClientRects().length && /Try the new layout/.test(b.textContent), 'index.html shows "Try the new layout"');
          setVal(w, 'showPct', 2);                                     // a setting that keeps the shipped results (no run)
          var snap = w.WL.APP.snapshot();
          T.ok(/"showWithinPct":2/.test(snap), 'a setting changed on index.html (Show builds within 2 % of best)', snap.slice(0, 200));
          var n = await ready(f, 'new', click(w, 'layoutSwitch'));
          T.eq(localStorage.getItem('wfs.layoutPick'), 'new', '"Try the new layout": the pick \'new\' is stored');
          T.ok(!!n, '"Try the new layout": new.html opens'); if (!n) return;
          T.eq(n.WL.APP.snapshot(), snap, 'new.html has the settings of index.html (sent along as #share=…)');
          T.ok(n.WL.APP.isShipped(), 'new.html shows the shipped results (only the display cut-off changed)');
          T.ok(/^Your settings came along from the classic layout/.test(n.document.getElementById('shareMsg').textContent), 'its note says the settings came along from the classic layout', n.document.getElementById('shareMsg').textContent.slice(0, 120));
          T.ok(!/share=/.test(n.location.hash), 'the settings part is taken out of the address afterwards (as with any share link)');
          noErrs(n, 'after the switch');
          var c = n.document.getElementById('layoutSwitch');
          T.ok(c && !c.hidden && c.getClientRects().length && /Classic layout/.test(c.textContent), 'new.html shows "Classic layout"');
          var i = await ready(f, 'index', click(n, 'layoutSwitch'));
          T.eq(localStorage.getItem('wfs.layoutPick'), 'classic', '"Classic layout": the pick \'classic\' is stored');
          T.ok(!!i, '"Classic layout": index.html opens'); if (!i) return;
          T.eq(i.WL.APP.snapshot(), snap, 'index.html has the settings back');
          T.ok(/^Your settings came along from the new layout/.test(i.document.getElementById('shareMsg').textContent), 'its note says the settings came along from the new layout');
          await sleep(800);
          T.eq(pageOf(f.contentWindow), 'index.html', 'index.html stays (the pick is \'classic\')');
          // an unchanged page opens the other one without any settings part
          setVal(i, 'showPct', 0);
          var n2 = await ready(f, 'new', click(i, 'layoutSwitch'));
          T.ok(n2 && n2.location.hash === '' && n2.document.getElementById('shareOut').hidden, 'settings at the defaults: new.html opens plainly (no #share=…, no note)');
          // the head script of index.html
          localStorage.setItem('wfs.layoutPick', 'new');
          var r = await open(f, '../index.html?p9=1#p9test', 'new');
          T.ok(r && pageOf(r) === 'new.html' && r.location.search === '?p9=1' && r.location.hash === '#p9test', 'pick \'new\': index.html?p9=1#p9test moves on to new.html?p9=1#p9test',
            r ? r.location.pathname + r.location.search + r.location.hash : 'not ready');
          T.ok(r && !r.WL.NEWUI.errors.length, 'and new.html is ready there, without errors', r ? JSON.stringify(r.WL.NEWUI.errors).slice(0, 200) : '');
          localStorage.setItem('wfs.layoutPick', 'classic');
          var s = await open(f, '../new.html#p9', 'new');
          await sleep(800);
          T.ok(s && pageOf(f.contentWindow) === 'new.html', 'pick \'classic\': new.html opened on purpose stays new.html (it never moves by itself)');
          var x = await open(f, '../index.html', 'index');
          await sleep(800);
          T.ok(x && pageOf(f.contentWindow) === 'index.html', 'pick \'classic\': index.html stays');
          localStorage.removeItem('wfs.layoutPick');
          var y = await open(f, '../index.html', 'index');
          await sleep(500);
          T.ok(y && pageOf(f.contentWindow) === 'index.html', 'no pick: index.html stays');
        })().catch(function (e) { T.ok(false, 'live test (layout switch) stopped', String(e && e.stack || e)); }).then(function () { finish(done2); });
      });
      done();
    });
  });
})();
