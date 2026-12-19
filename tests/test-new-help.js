// Tests of app/new/help.js ("help text behind ⓘ": long help notes of index.html show their first sentence, the rest opens
// with a "ⓘ more" button). Static checks of the files (read as text), then a live check with index.html in a frame of this
// page (1400 x 900; browser over http only, like test-new-layout-live.js). The live check writes no storage.
(function () {
  function get(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return { ok: x.status === 200 || x.status === 0, text: x.responseText || '' }; } catch (e) { return { ok: false, text: '' }; } }

  T.run('help text behind ⓘ: files', function () {
    T.group('new layout: help notes (static)');
    var js = get('../app/new/help.js'), css = get('../app/new/help.css'), nw = get('../index.html'), idx = get('../classic.html');
    var shell = get('../app/new/html/00-shell.html');
    if (!js.ok || !js.text || !nw.text) { T.warn('app/new/help.js or index.html not readable here (file://)', ''); return; }
    T.ok(css.ok && /\.hx-tog/.test(css.text), 'app/new/help.css is there and styles the button (.hx-tog)');
    var head = (nw.text.split(/<\/head>/i)[0] || '');
    T.ok(/<script src="app\/new\/help\.js" defer><\/script>/.test(head), 'index.html loads app/new/help.js in its head, deferred (it starts after app/new/boot.js)');
    T.ok(/<script src="app\/new\/help\.js" defer>/.test(shell.text), 'the tag comes from app/new/html/00-shell.html');
    T.ok(!/help\.(js|css)/.test(idx.text), 'classic.html (the classic page) does not load it');
    T.ok(/N\.module\('help'/.test(js.text), 'it registers the module \'help\' (WL.NEWUI.module)');
    T.ok(/new MutationObserver/.test(js.text) && /takeRecords\(\)/.test(js.text) && /setTimeout\(pass/.test(js.text),
      'a MutationObserver asks for throttled passes, which drop their own mutations (takeRecords)');
    T.ok(/aria-expanded/.test(js.text) && /aria-controls/.test(js.text) && /btn\.type = 'button'/.test(js.text), 'the toggle is a real button with aria-expanded and aria-controls');
    T.ok(/appendChild\(rest\)/.test(js.text) && !/innerHTML/.test(js.text), 'the hidden part is made of the moved nodes (no innerHTML, nothing rebuilt from text)');
    T.ok(/help\.css/.test(js.text), 'it links app/new/help.css itself');
    T.ok(/content: 'ⓘ more'/.test(css.text) && /content: 'less'/.test(css.text) && /\.hx-more\[hidden\]/.test(css.text),
      'the labels "ⓘ more" / "less" are CSS content (the note\'s text stays the same), the hidden part stays hidden');
  });

  if (typeof document === 'undefined' || typeof location === 'undefined' || !/^https?:$/.test(location.protocol) || typeof Promise === 'undefined') return;
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var SITE = (function () { try { return new URL('../', document.currentScript.src).href; } catch (e) { return '../'; } })();

  T.async('help text behind ⓘ: live on index.html', function (done) {
    var f = document.createElement('iframe');
    f.style.cssText = 'position:absolute;left:-9999px;top:0;width:1400px;height:900px;border:0'; f.setAttribute('aria-hidden', 'true');
    document.body.appendChild(f);
    f.src = SITE + 'index.html';
    (async function () {
      T.group('new layout: help notes (live)');
      var w = null, t0 = Date.now();
      while (!w && Date.now() - t0 < 60000) {
        await sleep(150);
        try {
          var x = f.contentWindow;
          if (x.document.readyState === 'complete' && x.WL && x.WL.APP && x.WL.NEWUI && x.WL.NEWUI.phase === 'ready' && x.WL.APP.results.length && !x.WL.APP.running) w = x;
        } catch (e) { }
      }
      T.ok(!!w, 'index.html opens in a frame and gets ready'); if (!w) return;
      await sleep(800);
      var N = w.WL.NEWUI, H = N.helpFold, d = w.document;
      T.ok(N.modules().indexOf('help') >= 0 && !!H, 'the module \'help\' runs (WL.NEWUI.helpFold)');
      if (!H) return;
      var blocks = H.blocks();
      T.ok(blocks.length >= 3, 'long help notes are folded (' + blocks.length + ')');
      var tn = d.getElementById('totNote');
      T.ok(tn && tn.classList.contains('hx'), 'the footnote under the Stats table (#totNote) is folded');
      if (!tn || !tn.classList.contains('hx')) return;
      var more = tn.querySelector(':scope > .hx-more'), btn = tn.querySelector(':scope > button.hx-tog');
      var txt = tn.textContent;
      T.ok(/^Hit chance vs a level-63 boss: [\d.]+% \(cap/.test(txt) && txt.indexOf('ⓘ') < 0 && /Wizard Oil/.test(txt),
        'its text is unchanged (textContent: the first sentence + the rest, no button label)', txt.slice(0, 120));
      T.ok(more && more.hidden && w.getComputedStyle(more).display === 'none', 'the rest is hidden');
      var vis = txt.length - more.textContent.length;
      T.ok(vis > 20 && vis <= 200 && /\)\.$/.test(txt.slice(0, vis)), 'the first sentence stays visible (' + vis + ' characters)', txt.slice(0, vis));
      T.ok(btn && btn.type === 'button' && btn.tabIndex >= 0 && btn.getAttribute('aria-expanded') === 'false' && btn.getAttribute('aria-controls') === more.id,
        'a "ⓘ more" button: keyboard-usable, aria-expanded false, aria-controls the hidden part');
      T.ok(/more/.test(w.getComputedStyle(btn, '::after').content), 'its label is "ⓘ more"', w.getComputedStyle(btn, '::after').content);
      btn.click(); await sleep(50);
      T.ok(!more.hidden && w.getComputedStyle(more).display !== 'none' && btn.getAttribute('aria-expanded') === 'true' && /less/.test(w.getComputedStyle(btn, '::after').content),
        'a click opens the rest inline; the button says "less" (aria-expanded true)');
      // app.js re-renders the note (it sets its textContent): the fold comes back in the next pass, still open
      tn.textContent = txt;
      await sleep(400);
      var btn2 = tn.querySelector(':scope > button.hx-tog'), more2 = tn.querySelector(':scope > .hx-more');
      T.ok(btn2 && more2 && btn2 !== btn, 'after a re-render the note is folded again');
      T.ok(btn2 && btn2.getAttribute('aria-expanded') === 'true' && more2 && !more2.hidden, 'and the one the reader opened stays open');
      if (btn2) { btn2.click(); await sleep(50); }
      T.ok(more2 && more2.hidden && btn2.getAttribute('aria-expanded') === 'false', 'a second click closes it again');
      // no loop: with nothing changing, no more passes
      var p0 = H.stats().passes; await sleep(600);
      T.eq(H.stats().passes, p0, 'with nothing changing the module does no more passes (no loop on its own changes)');
      // short notes stay as they are
      var shortOnes = Array.prototype.filter.call(d.querySelectorAll(H.SELECTOR), function (b) { return b.textContent.replace(/\s+/g, ' ').trim().length < 140; });
      T.ok(shortOnes.length && !shortOnes.some(function (b) { return b.classList.contains('hx'); }), 'short notes (under 140 characters) are not folded (' + shortOnes.length + ')');
      T.ok(!blocks.some(function (b) { return b.closest('tbody, thead, button, label, summary'); }), 'nothing folded inside a table body, button, label or summary');
      T.ok(!N.errors.length, 'no errors on index.html (WL.NEWUI.errors empty)', JSON.stringify(N.errors).slice(0, 300));
    })().catch(function (e) { T.ok(false, 'help notes live test stopped', String(e && e.stack || e)); }).then(function () { try { f.remove(); } catch (e) { } done(); });
  });
})();
