// Round 329 tests — the user, 2026-12-09: "make it so we can edit the min and max for this chart. some people want to set
// haste for example to 2% as a fixed value without it increasing so they can see the scaling of other stats while haste
// stays the same".
//  * Build Scaling's bar: every stat has a "from" (level 0) and a "to" (top level) box; level lv = from + (to − from) × lv /
//    levels; from = to keeps the stat fixed ("haste fixed at 2%"); from above to: the stat goes down.
//  * wfs.scale v: 3 { min, max }; a v2 / v1 setting loads with from 0 (v1: the pierce rule of round 224 stays).
//  * The shipped chart (data/default-scaling.js) is used only while the gear levels are its own (CH_SCALE_DEF, from 0).
// In the browser only (frames of this page, same origin). The frames save nothing once ready; the tester's own wfs.scale is
// put back as soon as a frame's app.js has read the one set for it (other tests open frames at the same time).
(function () {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function' || typeof location === 'undefined' ||
    !/^https?:$/.test(location.protocol) || typeof Promise === 'undefined') return;

  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var SITE = (function () { try { return new URL('../', document.currentScript.src).href; } catch (e) { return '../'; } })();
  var KEYS = ['sp', 'hitPct', 'critPct', 'hastePct', 'pierce', 'int', 'spi', 'sta'];
  var FROM = ['scSpFrom', 'scHitFrom', 'scCritFrom', 'scHasteFrom', 'scPierceFrom', 'scIntFrom', 'scSpiFrom', 'scStaFrom'];
  var TO = ['scSp', 'scHit', 'scCrit', 'scHaste', 'scPierce', 'scInt', 'scSpi', 'scSta'];
  var DEF_MAX = { sp: 2000, hitPct: 17, critPct: 30, hastePct: 20, pierce: 100, int: 600, spi: 200, sta: 640 };
  function zero() { var o = {}; KEYS.forEach(function (k) { o[k] = 0; }); return o; }
  function frame() {
    var f = document.createElement('iframe');
    f.style.cssText = 'position:absolute;left:-9999px;top:0;width:1400px;height:900px;border:0'; f.setAttribute('aria-hidden', 'true');
    document.body.appendChild(f); return f;
  }
  var saved = [];                                  // what the frame tried to save (its setItem is a recorder once ready)
  async function open(f, page, onApp) {          // onApp: once the page's app.js has read this browser's settings
    var old = null; try { old = f.contentDocument; } catch (e) { }
    f.src = SITE + page;
    var t0 = Date.now();
    while (Date.now() - t0 < 45000) {
      await sleep(100);
      try {
        var w = f.contentWindow;
        if (w.document !== old && w.WL && w.WL.APP && onApp) { onApp(); onApp = null; }
        if (w.document === old || w.document.readyState !== 'complete' || !w.WL || !w.WL.APP) continue;
        if (!w.WL.APP.results.length || w.WL.APP.running || (/index\.html$/.test(page) && (!w.WL.NEWUI || w.WL.NEWUI.phase !== 'ready'))) continue;
        w.Storage.prototype.setItem = function (k, v) { saved.push({ k: k, v: v }); };   // the tester's settings stay
        await sleep(500);
        return w;
      } catch (e) { /* between two documents */ }
    }
    return null;
  }
  function showScale(w) {
    var d = w.document, ch = d.getElementById('charts'); if (ch && !ch.open) ch.open = true;
    // round 373: on index.html the charts are a tab of the analytics: open it (a closed tab hides the Build Scaling bar)
    if (w.WL && w.WL.NEWUI && w.WL.NEWUI.reveal && d.getElementById('chartArea')) w.WL.NEWUI.reveal('chartArea');
    var tab = d.querySelector('[data-ckind="scale"]'); if (tab) tab.click();
    var k = d.getElementById('chKind'); if (k.value !== 'scale') { k.value = 'scale'; k.dispatchEvent(new w.Event('change', { bubbles: true })); }
  }
  function boxes(w, name, want) {                  // want: { min, max } the boxes should show
    var d = w.document, bar = d.getElementById('chScaleBar');
    T.ok(bar && !bar.hidden && bar.offsetParent !== null, name + ': the Build Scaling bar is shown');
    FROM.forEach(function (id, i) {
      var f = d.getElementById(id), t = d.getElementById(TO[i]);
      T.ok(f && t && f.type === 'number' && f.closest('label') === t.closest('label'), name + ': #' + id + ' and #' + TO[i] + ' side by side in one label');
      if (f && t && want) T.ok(+f.value === want.min[KEYS[i]] && +t.value === want.max[KEYS[i]], name + ': ' + KEYS[i] + ' shows ' + want.min[KEYS[i]] + ' to ' + want.max[KEYS[i]], f.value + ' to ' + t.value);
      if (f && f.offsetParent !== null) T.ok(f.getBoundingClientRect().width <= 80 && f.scrollWidth <= f.clientWidth + 1, name + ': #' + id + ' is small and its number fits', Math.round(f.getBoundingClientRect().width) + ' px');
    });
    var lead = bar && bar.querySelector('.meta');
    T.ok(lead && /^Gear levels, from level 0 to the top level:$/.test(lead.textContent) && /same number in both boxes keeps that stat fixed/.test(lead.title), name + ': the bar says what the two boxes are', lead && lead.textContent);
    var def = d.getElementById('scDef');
    T.ok(def && /Every stat from 0 at level 0/.test(def.title) && /100 Spell Pierce/.test(def.title), name + ': the defaults button says "from 0" (and 100 Spell Pierce)', def && def.title);
  }

  (T.page || T.async)('round 329: Build Scaling, from and to for every stat', function (done) {
    var f = frame(), mine = null;
    try { mine = localStorage.getItem('wfs.scale'); } catch (e) { }
    function put(v) { try { if (v == null) localStorage.removeItem('wfs.scale'); else localStorage.setItem('wfs.scale', v); } catch (e) { } }
    function back() { put(mine); }
    (async function () {
      // ---------- 1. classic.html, no saved setting: the math, the old settings, the shipped chart, a drawn haste-fixed chart
      put(null);
      var w = await open(f, 'classic.html', back);
      T.ok(!!w, 'classic.html opens in a frame and gets ready');
      if (!w) return;
      var A = w.WL.APP, D = w.WL.DEFAULT_SCALING;
      T.group('round 329: the gear levels');
      var dflt = { levels: 7, max: DEF_MAX, intSpi: true, race: 'listed' };
      var same = true;
      for (var lv = 0; lv <= 7; lv++) { var g = A.scaleGear(lv, dflt); KEYS.forEach(function (k) { var pct = /Pct$/.test(k); if (g[k] !== +(DEF_MAX[k] * lv / 7).toFixed(pct ? 2 : 0)) same = false; }); }
      T.ok(same, 'no "from" (the defaults, the shipped chart\'s own): every level as before (top × level / 7)');
      var fix = { levels: 7, min: Object.assign(zero(), { hastePct: 2 }), max: Object.assign({}, DEF_MAX, { hastePct: 2 }), intSpi: true, race: 'listed' };
      var hs = []; for (lv = 0; lv <= 7; lv++) hs.push(A.scaleGear(lv, fix).hastePct);
      T.eq(hs.join(','), '2,2,2,2,2,2,2,2', 'haste 2 to 2: 2% haste at every level');
      T.eq(A.scaleGear(3, fix).sp, 857, 'haste 2 to 2: spell power still grows (level 3: 857)');
      var mid = { levels: 7, min: Object.assign(zero(), { sp: 700, critPct: 10 }), max: Object.assign({}, DEF_MAX, { sp: 1400 }), intSpi: false, race: 'listed' };
      T.eq(A.scaleGear(0, mid).sp, 700, 'spell power 700 to 1400: level 0 = 700');
      T.eq(A.scaleGear(2, mid).sp, 900, 'spell power 700 to 1400: level 2 = 700 + 700 × 2 / 7 = 900');
      T.eq(A.scaleGear(7, mid).sp, 1400, 'spell power 700 to 1400: level 7 = 1400');
      T.eq(A.scaleGear(7, mid).critPct, 30, 'crit 10 to 30: level 7 = 30');
      T.eq(A.scaleGear(0, mid).critPct, 10, 'crit 10 to 30: level 0 = 10');
      T.ok(!('int' in A.scaleGear(3, mid)), 'Intellect, Spirit and Stamina off: not set at any level');
      var down = { levels: 7, min: Object.assign(zero(), { hastePct: 14 }), max: Object.assign({}, DEF_MAX, { hastePct: 0 }), intSpi: true, race: 'listed' };
      T.eq(A.scaleGear(0, down).hastePct + ' / ' + A.scaleGear(7, down).hastePct + ' / ' + A.scaleGear(1, down).hastePct, '14 / 0 / 12', 'from above to (haste 14 to 0): it goes down, 2% a level');

      T.group('round 329: what a level says');
      T.eq(A.scaleText(7, false, dflt), '2,000 SP · 17% hit · 30% crit · 20% haste · 100 Spell Pierce · 600 Int · 200 Spirit · 640 Stamina', 'the defaults: the top level as before');
      var t3 = A.scaleText(3, false, fix);
      T.ok(/haste fixed at 2%/.test(t3) && !/% haste/.test(t3), 'haste 2 to 2: a level says "haste fixed at 2%"', t3);
      T.ok(/^857 SP · 7\.3% hit/.test(t3), 'haste 2 to 2: the other stats as usual', t3);
      T.ok(/^700 SP · 0% hit · 10% crit/.test(A.scaleText(0, false, mid)), 'from values: level 0 says them', A.scaleText(0, false, mid));

      T.group('round 329: kept in this browser (wfs.scale v: 3)');
      var v2 = A.scaleLoad({ v: 2, max: { sp: 1500, hitPct: 16, critPct: 25, hastePct: 10, pierce: 50, int: 500, spi: 150, sta: 500 }, intSpi: false, race: 'best' });
      T.eq(JSON.stringify(v2.min), JSON.stringify(zero()), 'a v2 setting: from 0 for every stat');
      T.ok(v2.max.sp === 1500 && v2.max.pierce === 50 && v2.intSpi === false && v2.race === 'best', 'a v2 setting: its top level, switch and race kept');
      var v1 = A.scaleLoad({ max: { sp: 1800, hitPct: 17, critPct: 30, hastePct: 20, pierce: 0, int: 600, spi: 200 } });
      T.ok(v1.max.sp === 1800 && v1.max.pierce === 100 && v1.min.sp === 0 && v1.min.pierce === 0, 'a v1 setting (no v): from 0, pierce 0 takes the default 100 (round 224)', JSON.stringify(v1));
      var v3 = A.scaleLoad({ v: 3, min: { sp: 100, hitPct: 2, critPct: -5, hastePct: 2, pierce: 'x' }, max: Object.assign({}, DEF_MAX, { hastePct: 2 }), intSpi: true, race: 'listed' });
      T.ok(v3.min.sp === 100 && v3.min.hitPct === 2 && v3.min.hastePct === 2 && v3.max.hastePct === 2, 'a v3 setting: its from values kept', JSON.stringify(v3.min));
      T.ok(v3.min.critPct === 0 && v3.min.pierce === 0 && v3.min.int === 0, 'a v3 setting: a negative / not-a-number / missing from = 0');
      T.ok(!A.scaleLoad({ v: 2, min: { sp: 500 }, max: DEF_MAX }).min.sp, 'a v2 setting\'s stray min is not read');
      T.eq(JSON.stringify(A.scaleLoad(null)), JSON.stringify(Object.assign({ levels: 7, max: DEF_MAX, intSpi: true, race: 'listed' }, { min: zero() })), 'nothing saved: the defaults, from 0');

      T.group('round 329: the shipped chart only with its own gear levels');
      T.ok(!!D && A.scaleIsDef(A.CH_SCALE, D.def), 'nothing saved: the gear levels are the shipped chart\'s');
      T.ok(!!A.chart && A.chart.kind === 'scale' && !!A.chart.shipped, 'nothing saved: the shipped chart is shown', A.chart && A.chart.shipped);
      T.ok(!A.scaleIsDef(fix, D.def), 'haste 2 to 2: not the shipped chart\'s gear levels');
      T.ok(!A.scaleIsDef(Object.assign({}, D.def, { min: Object.assign(zero(), { sp: 1 }) }), D.def), 'any "from" above 0: not the shipped chart\'s');
      T.ok(A.scaleIsDef(Object.assign({}, D.def, { min: zero() }), D.def), 'every "from" 0 = the shipped chart\'s (from 0 = none)');

      T.group('round 329: the bar (classic.html)');
      showScale(w); await sleep(300);
      boxes(w, 'classic.html', { min: zero(), max: DEF_MAX });
      var d = w.document, cb = d.getElementById('scIntSpi');
      cb.checked = false; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
      T.ok(['scIntFrom', 'scSpiFrom', 'scStaFrom', 'scInt', 'scSpi', 'scSta'].every(function (id) { return d.getElementById(id).disabled; }), 'the switch off: the Int / Spirit / Stamina boxes, from and to, are locked');
      cb.checked = true; cb.dispatchEvent(new w.Event('change', { bubbles: true }));

      T.group('round 329: a chart with haste 2 to 2, drawn');
      d.getElementById('scHasteFrom').value = 2; d.getElementById('scHaste').value = 2;
      var bl = d.getElementById('chBuild'); bl.value = 'wrack_ds'; bl.dispatchEvent(new w.Event('change', { bubbles: true }));
      var jobHaste = {}, run0 = w.WL.SimPool.run;
      w.WL.SimPool.run = function (jobs) { jobs.forEach(function (j) { jobHaste[j.xi] = j.cfg.gear.hastePct; }); return run0.apply(this, arguments); };
      saved.length = 0;
      d.getElementById('chRun').click();
      var t0 = Date.now(); await sleep(200);
      while (d.getElementById('chRun').disabled && Date.now() - t0 < 120000) await sleep(200);
      w.WL.SimPool.run = run0;
      var C = A.chart;
      T.ok(C && C.kind === 'scale' && !C.shipped && C.series.length === 1, 'drawn live for one build');
      if (C) {
        T.eq(Object.keys(jobHaste).map(function (k) { return jobHaste[k]; }).join(','), '2,2,2,2,2,2,2,2', 'every level was simulated with 2% haste');
        T.ok(C.series[0].y.every(function (v, i) { return i === 0 || v > C.series[0].y[i - 1]; }), 'more DPS at every level (the other stats grow)', C.series[0].y.map(function (v) { return v.toFixed(0); }).join(' → '));
        var svgT = Array.prototype.map.call(d.querySelectorAll('#chOut svg text'), function (x) { return x.textContent; });
        T.eq(svgT.filter(function (s) { return s === '2% haste'; }).length, 8, 'under every level: "2% haste"');
        var ax = svgT.filter(function (s) { return /^Gear level/.test(s); })[0] || '';
        T.ok(/haste fixed at 2%\)$/.test(ax) && /0 = no spell power, hit, crit or Spell Pierce;/.test(ax), 'the x axis\'s name: level 0 without haste, "haste fixed at 2%"', ax);
        var cap = (d.querySelector('#chOut .chcap') || {}).textContent || '';
        T.ok(/Each level adds the same amount of every stat: 286 SP · 2\.4% hit · 4\.3% crit · 14 Spell Pierce · 86 Int · 29 Spirit · 91 Stamina; haste fixed at 2%\./.test(cap), 'the caption: each level\'s step, haste fixed', cap);
        T.ok(/spell power, hit, crit and Spell Pierce your sheet has; haste fixed at 2%, so left out/.test(cap), 'the caption: your gear\'s level leaves the fixed haste out', cap);
        var th = d.querySelector('#chOut .chtable th[title]');
        T.ok(th && /haste fixed at 2%$/.test(th.title), 'the table\'s level titles say it too', th && th.title);
        var rec = saved.filter(function (x) { return x.k === 'wfs.scale'; }).pop(), sv = rec ? JSON.parse(rec.v) : null;
        T.ok(sv && sv.v === 3 && sv.min.hastePct === 2 && sv.max.hastePct === 2 && sv.min.sp === 0 && sv.max.sp === 2000, 'saved as v: 3 with from and to', rec && rec.v);
      }
      saved.length = 0;
      d.getElementById('scDef').click();
      var rd = saved.filter(function (x) { return x.k === 'wfs.scale'; }).pop(), dv = rd ? JSON.parse(rd.v) : null;
      T.ok(dv && dv.v === 3 && JSON.stringify(dv.min) === JSON.stringify(zero()) && dv.max.hastePct === 20 && d.getElementById('scHasteFrom').value === '0' && d.getElementById('scHaste').value === '20',
        'Default levels: from 0 to the default top level, saved and in the boxes');
      T.ok(/^Gear levels back to their defaults: every stat from 0 at level 0 to 2,000 SP/.test(d.getElementById('chMsg').textContent), 'Default levels says so', d.getElementById('chMsg').textContent);

      // ---------- 2. classic.html with haste 2 to 2 saved: the boxes, no shipped chart
      var fixedSaved = JSON.stringify({ v: 3, min: fix.min, max: fix.max, intSpi: true, race: 'listed' });
      put(fixedSaved);
      w = await open(f, 'classic.html', back);
      T.ok(!!w, 'classic.html (haste 2 to 2 saved) opens');
      if (w) {
        T.group('round 329: haste 2 to 2 saved (classic.html)');
        T.ok(!w.WL.APP.chart, 'the shipped chart is not used: Draw chart draws it live');
        showScale(w); await sleep(300);
        boxes(w, 'classic.html (saved)', { min: fix.min, max: fix.max });
      }
      // ---------- 3. index.html with an old v2 setting: from 0, its top level, no shipped chart
      put(JSON.stringify({ v: 2, max: Object.assign({}, DEF_MAX, { sp: 1500 }), intSpi: true, race: 'listed' }));
      w = await open(f, 'index.html', back);
      T.ok(!!w, 'index.html (a v2 setting saved) opens');
      if (w) {
        T.group('round 329: an old v2 setting (index.html)');
        showScale(w); await sleep(400);
        boxes(w, 'index.html (v2)', { min: zero(), max: Object.assign({}, DEF_MAX, { sp: 1500 }) });
        T.ok(!w.WL.APP.chart || w.WL.APP.chart.kind !== 'scale' || !w.WL.APP.chart.shipped, 'another top level: the shipped chart is not used');
        T.ok(/Not drawn yet/.test(w.document.getElementById('chOut').textContent), 'Build Scaling: "Not drawn yet" (Draw chart draws it live)');
        T.eq((w.WL.NEWUI.errors || []).length, 0, 'index.html: no errors (WL.NEWUI.errors)');
      }
      // ---------- 4. index.html, nothing saved: the shipped chart, the from boxes
      put(null);
      w = await open(f, 'index.html', back);
      T.ok(!!w, 'index.html opens');
      if (w) {
        T.group('round 329: the bar (index.html)');
        showScale(w); await sleep(400);
        boxes(w, 'index.html', { min: zero(), max: DEF_MAX });
        var C4 = w.WL.APP.chart;
        T.ok(C4 && C4.kind === 'scale' && !!C4.shipped, 'nothing saved: the shipped chart is shown');
        var h3 = w.document.querySelector('#chSide h3');
        T.ok(h3 && /2,000 SP · 17% hit · 30% crit · 20% haste · 100 Spell Pierce/.test(h3.textContent), 'the side box\'s heading: app.js\'s level text', h3 && h3.textContent);
        T.eq((w.WL.NEWUI.errors || []).length, 0, 'index.html: no errors (WL.NEWUI.errors)');
      }
    })().catch(function (e) { T.ok(false, 'round 329 live test stopped', String(e && e.stack || e)); }).then(function () {
      put(mine);
      try { f.remove(); } catch (e) { }
      done();
    });
  });
})();
