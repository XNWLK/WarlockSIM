// Round 382 tests (2026-12-22, Xn: "then all the bugs"), the page's part: Custom brings your own gear back instead of emptying it, a
// gear slot opens on the item search, step 5 scrolls to the Gear tab, phones fit the screen, a damaged build leaves the editor as it was.
(function () {
  function src(u) { try { var x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  function part(s, a, z) { var i = s.indexOf(a), j = i < 0 ? -1 : s.indexOf(z, i + a.length); return i < 0 || j < 0 ? '' : s.slice(i, j); }
  T.run('round 382: the page (source)', function () {
    T.group('round 382: the page (source)');
    var app = src('../app/app.js'), core = src('../app/new/core.js'), col = src('../app/new/column.js'), html = src('../index.html');
    if (!app || !core || !col) { T.warn('app/app.js or app/new not readable here (file://)', ''); return; }
    var qs = part(app, 'function quickSetup(', '\n  }'), gc = part(app, 'function gbCustom(', '\n  }'), sw = part(app, 'function gbSwitch(', '\n  }');
    T.ok(/own = gbCustom\(\)/.test(qs) && !/gbSave\(/.test(qs + gc), 'the gear buttons never write the kept gear');
    T.ok(sw && !/gbSave\(/.test(sw), 'nor does switching the gear builder on or off');
    T.ok(/'qgear:custom': 'Your own gear: [^']*kept in this browser[^']*starts naked/.test(app) && html.indexOf('Custom starts naked.') < 0, 'the texts say so');
    T.ok(/scrollIn\(mark, 'start'\)/.test(core) && /mark = NEWUI\.boxOf\(/.test(core) && /N\.boxOf\(/.test(col), 'steps and the rail scroll to something that has a box');
    T.ok(/combineWeights\(runCfg, a\.base, a\.by, j\.b, a\.race\)/.test(app), 'stat weights: divided by the step of that build and race');
    T.ok(app.indexOf('WL.cleanParams(b.params, b.rotation)') < 0 && app.split('WL.cleanParams(b.params, WL.actionsInUse(b))').length === 3, 'actions inside groups keep their numbers');
    T.ok(app.indexOf('Hit counts only up to the cap: close to it, the weight is measured over the hit that still fits.') > 0, 'the stat weights text names the cap');
  });

  // The page itself, in a frame (browser only)
  if (typeof document === 'undefined' || typeof document.createElement !== 'function' || typeof location === 'undefined' || !/^https?:$/.test(location.protocol) || typeof Promise === 'undefined' || !T.async) return;
  (T.page || T.async)('round 382: the page', function (done) {
    var G = 'round 382: the page', KEY = 'wfs.gearBuilder', kept = {}, f = document.createElement('iframe'), sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var ok = function (c, n, d) { T.group(G); T.ok(c, n, d); }, eq = function (a, b, n) { T.group(G); T.eq(a, b, n); };
    var OWN = JSON.stringify({ slots: { back: { custom: { name: 'Own cloak', slot: 'back', stats: { sp: 12 } } } }, enchants: {} });
    var site = location.href.replace(/tests\/[^\/]*$/, '');
    function keys() { return Object.keys(localStorage).filter(function (k) { return k.indexOf('wfs.') === 0; }); }
    keys().forEach(function (k) { kept[k] = localStorage.getItem(k); });
    function end() {
      f.remove(); keys().forEach(function (k) { if (!(k in kept)) localStorage.removeItem(k); });
      Object.keys(kept).forEach(function (k) { localStorage.setItem(k, kept[k]); }); done();
    }
    async function open(hash) {
      var old = f.contentDocument, t0 = Date.now(); f.src = site + 'index.html?x=' + Math.random() + (hash || '');
      while (Date.now() - t0 < 40000) { await sleep(150); try { var w = f.contentWindow; if (w.document !== old && w.document.readyState === 'complete' && w.WL && w.WL.APP && w.WL.APP.results.length && !w.WL.APP.running) { await sleep(400); return w; } } catch (e) { /* between two pages */ } }
      throw new Error('the page did not open');
    }
    f.style.cssText = 'position:absolute;left:-9999px;top:0;width:1400px;height:900px;border:0'; document.body.appendChild(f);
    (async function () {
      keys().forEach(function (k) { localStorage.removeItem(k); }); localStorage.setItem('wfs.tour', '1');
      // 1: your own gear
      localStorage.setItem(KEY, OWN);
      var w = await open(), d = w.document, A = w.WL.APP, q = function (v) { d.querySelector('#quickbar button[data-qgear="' + v + '"]').click(); };
      q('custom');
      eq(localStorage.getItem(KEY), OWN, 'Custom after a reload: the kept gear is still kept');
      ok(!A.cfg.gearMode && A.cfg.gearBuilder.on && A.cfg.gearBuilder.slots.back.custom.name === 'Own cloak' && A.cfg.gear.sp === 12, 'and it is on, with its numbers');
      var sp = d.getElementById('g_sp'); sp.value = 100; sp.dispatchEvent(new w.Event('input', { bubbles: true })); sp.dispatchEvent(new w.Event('change', { bubbles: true })); q('custom');
      eq(A.cfg.gear.sp, 100, 'Custom while it is on already: what you typed on top stays');
      ['maxbis', 'prebis', 'p1bis'].forEach(function (v) { q(v); eq(localStorage.getItem(KEY), OWN, v + ': the kept gear stays'); });
      d.getElementById('gbOn').click(); d.getElementById('gbOn').click(); eq(localStorage.getItem(KEY), OWN, 'the gear builder off and on over a list: stays too');
      q('custom'); eq(Object.keys(A.cfg.gearBuilder.slots).join(), 'back', 'back to Custom: your own gear again');
      localStorage.removeItem(KEY); q('p1bis'); q('custom');
      ok(!Object.keys(A.cfg.gearBuilder.slots).length && A.cfg.gear.sp === 0, 'nothing kept: Custom starts naked, as before');
      // 1b: changing a BiS list makes it your own gear; the own gear of before is kept as a gear set, once
      localStorage.setItem(KEY, OWN); localStorage.removeItem('wfs.gbSets'); w = await open(); d = w.document; A = w.WL.APP;
      d.getElementById('tab_gear').click();
      var strip = async function () { for (var j = 0; j < 2 && A.cfg.gearMode; j++) { d.getElementById('gbClear').click(); await sleep(100); } };
      await strip(); var sets = JSON.parse(localStorage.getItem('wfs.gbSets') || '[]');
      ok(!A.cfg.gearMode && sets.length === 1 && sets[0].name === 'My own gear' && sets[0].slots.back.custom.name === 'Own cloak', 'a BiS list changed: the own gear of before is kept as a gear set');
      ok(/kept as the gear set "My own gear"/.test(d.getElementById('gbMsg').textContent), 'and the page says so');
      localStorage.setItem(KEY, OWN); q('p1bis'); await strip(); eq(JSON.parse(localStorage.getItem('wfs.gbSets')).length, 1, 'the same gear again: no second set');
      // 2: a slot opens on the search
      d.getElementById('tab_gear').click(); d.querySelector('[data-gslot="head"]').click();
      eq(d.activeElement && d.activeElement.id, 'gbFind', 'a click on a slot: the item search has the focus');
      // 3: step 5, in both page layouts, also from far down
      for (var i = 0; i < 2; i++) {
        f.style.width = i ? '1024px' : '1400px'; await sleep(300);
        var cb = d.getElementById('cbody'), row = d.querySelector('#settings .tabrow'), at = {}, pageEnd = false;
        [7, 5].forEach(function (n) { w.scrollTo(0, 0); cb.scrollTop = 0; w.WL.NEWUI.focusStep(n); at[n] = row.getBoundingClientRect().top;
          if (n === 7) pageEnd = w.scrollY > 0 && w.scrollY + w.innerHeight >= d.documentElement.scrollHeight - 2; });   // round 394: the short Fight tab may end the page before its tab row is at the top
        ok((Math.abs(at[5] - at[7]) < 4 || (pageEnd && at[7] > at[5] && at[7] < w.innerHeight / 2)) && w.scrollY + cb.scrollTop > 50, f.style.width + ': step 5 brings its tab where step 7 does', JSON.stringify(at) + ' ' + w.scrollY + ' ' + cb.scrollTop);
        var y = w.scrollY + cb.scrollTop; w.scrollBy(0, 700); cb.scrollTop += 700; w.WL.NEWUI.focusStep(5);
        ok(Math.abs(w.scrollY + cb.scrollTop - y) < 4 && !row.style.position, f.style.width + ': and back up to it from below');
      }
      // 5: a build the editor cannot draw
      var W = w.WL, dec = W.decodeBuild, code = W.encodeBuild(W.BUILDS[1]), was = JSON.stringify(A.ed.b);
      [function (b) { b.talents.noSuchTalent = 3; }, function (b) { b.timeline = [{ t: 0, k: 'noSuchSpell' }]; }].forEach(function (spoil, n) {
        W.decodeBuild = function (c) { var b = dec(c); spoil(b); return b; };
        d.getElementById('edCode').value = code; d.getElementById('edLoadCode').click(); W.decodeBuild = dec;
        var err = ''; try { A.renderEditor(); } catch (e) { err = e.message; }
        ok(JSON.stringify(A.ed.b) === was && !err && /could not be read/.test(d.getElementById('edMsg').textContent), (n ? 'an unknown timeline spell' : 'an unknown talent') + ': refused, the editor keeps its build', err);
      });
      d.getElementById('edCode').value = code; d.getElementById('edLoadCode').click();
      eq(A.ed.b.short, W.BUILDS[1].short, 'a good code loads as before');
      // 4: no sideways scrolling, Custom and the DPS column in sight
      var P = [320, 375, 414, 768, 1400];
      for (var p = 0; p < P.length; p++) {
        f.style.width = P[p] + 'px'; await sleep(400);
        var de = d.documentElement; [3, 6, 5].forEach(function (n) { w.WL.NEWUI.focusStep(n); ok(de.scrollWidth <= de.clientWidth, P[p] + ' px, step ' + n + ': the page is not wider than the screen', de.scrollWidth + ' > ' + de.clientWidth); });
        var right = function (s) { var e = d.querySelector(s); return e ? e.getBoundingClientRect().right : 1e9; };
        ok(right('#quickbar [data-qgear="custom"]') <= de.clientWidth && right('#gear [data-gmode="custom"]') <= de.clientWidth, P[p] + ' px: both Custom buttons are on the screen');
        d.querySelector('.tbox').scrollLeft = 0; ok(right('#results.rk th.dh') <= right('.tbox') + 0.5, P[p] + ' px: the DPS column is in sight');
        ok((d.querySelector('#results.rk th.pc').getClientRects().length > 0) === P[p] > 480, P[p] + ' px: the Pets column ' + (P[p] > 480 ? 'is there' : 'gives way'));
      }
      // 5 again, as a real link (its unknown parts are left out by WL.decodeBuild)
      f.style.width = '1400px';
      var raw = JSON.parse(decodeURIComponent(escape(atob(code.slice(WL.BUILD_CODE_PREFIX.length))))); raw.talents.noSuchTalent = 3; raw.tl = [[0, 'noSuchSpell'], [1, 'corruption']];
      w = await open('#share=' + await WL.encodeShare({ v: 1, d: { gm: 'p1Bis', fight: { iterations: 2, weightIterations: 2 } }, b: raw })); await sleep(800);
      var e2 = ''; try { w.WL.APP.renderEditor(); } catch (e) { e2 = e.message; }
      ok(!e2 && w.WL.APP.ed.b && !w.WL.APP.ed.b.talents.noSuchTalent, 'a link with a damaged build: the editor works', e2);
      end();
    })().catch(function (e) { ok(false, 'the page: ' + e.message, e.stack); end(); });
  });
})();
