// app/new/charts.js (P8): the Charts section (#chartArea: index.html's #charts and #lenSheet), Codes & batch (#tools, the
// column's "io" view), the dialogs (#armDlg, #aplDlg) and the welcome tour, in layout M's look. Markup:
// app/new/html/70-charts.html, 75-tools.html, 80-dialogs.html; look: app/new/charts.css. Everything is drawn by app/app.js
// (renderChart, renderBuffChart, renderLen, renderSetups, renderBatch, armRender, tourShow): this module arranges it.
//
//  Charts: five tabs. Four of them are index.html's chart kinds (#chKind: stat, len, scale, buffs; a tab sets #chKind and
//   fires its change event, so app.js runs chOptions as on index.html); the fifth shows #lenSheet (Racials by fight length).
//   Each kind keeps its own last chart: app.js holds one chart (api.chart); when a tab is opened, the chart of that kind
//   drawn before is given back to app.js (api.setChart: the same object app.js made for it) and redrawn, or the tab says
//   "not drawn yet: Draw chart"
//   (index.html: one chart box, the last chart drawn; the next Draw chart draws the kind chosen). Build Scaling starts with
//   the chart shipped with the page (data/default-scaling.js) in "% of the best build", as on index.html; a newly drawn
//   Build Scaling chart keeps the view you picked last (by default %). Around app.js's chart (M round 12): the lines as
//   chips (a click switches one line off or on; app.js then draws the others), the Show DPS / % switch, a side box with
//   every line at your value (or at the point under the mouse), and the table of values under it. Racials by fight
//   length: app.js's #lenTable split into one table per build (M's grid). Section fold: 'wfs.new.chartsFold'.
//  Revealers: 'unfold:charts' (#chartArea: unfolds; a target in #charts while the Racials tab is shown opens the chart
//   tabs; #chStat's label opens DPS by a stat, #chScaleBar Build Scaling) and 'chart' (#lenSheet chart:racial: its tab).
//  The Builds list (#chBuild) is filled again when the builds on the sheet change (app.js: on opening the Charts box).
//  Codes & batch: index.html's #tools (app.js drives it); "‹ Back to your character"; M's Results row (proxies of Copy
//   results / Share link: their message also comes as a toast; the armory bookmark).
//  Provides NEWUI.get('chart', kind): the last chart drawn of that kind (one object per drawn chart), so other parts of the
//   page (P4's stat-weight curve) do not depend on the open tab.
//  Tour: M's steps with index.html's Sim! step first (api.setTour in ready); tourShow is overridden to reveal the step's
//   part of the page first (an unfolded column / dock, …), then app.js's tourShow places the card; a part taller than 60%
//   of the window gets the card inside its top (M), and the card is placed again once an unfold has finished.
(function () {
  'use strict';
  if (!(window.WL && WL.NEWUI)) return;
  var N = WL.NEWUI, api = null;
  function $(id) { return document.getElementById(id); }
  function each(list, fn) { Array.prototype.forEach.call(list || [], fn); }
  function esc(s) { return api ? api.esc(s) : String(s); }
  function fmt(x, d) { return api ? api.fmt(x, d) : String(x); }

  var KINDS = ['stat', 'len', 'scale', 'buffs', 'racial'];
  var NAMES = { stat: 'DPS by a stat', len: 'DPS by fight length', scale: 'Build Scaling', buffs: 'What each raid buff and debuff is worth', racial: 'Racials by fight length' };
  var INTRO = {
    stat: 'How a build\'s damage grows as one stat on your gear goes up, with everything else as you have set it: for example where more hit stops helping.',
    len: 'Which build is ahead in short and in long fights: every build at fight lengths from 30 to 300 seconds.',
    scale: 'DPS by gear level: every build from level 0 (no spell power, hit, crit, haste or Spell Pierce unless you set a "from" value above) up to the top level; a stat with the same from and to stays fixed.',
    buffs: 'For one build: what you lose without each raid buff and debuff you have on, and what you would gain with each one you have off.',
  };
  var shown = 'scale';             // the kind whose tab is open
  var cache = {}, msgs = {};       // per kind: the last chart drawn (a copy of app.js's chart object) and its status line
  var hide = {};                   // lines switched off (build keys), for every line chart
  var relPref = true;              // Build Scaling: % of the best build (true) or DPS, as picked last
  var drawn = false;               // #chOut holds app.js's chart of the shown kind
  var drew = false;                // the renderChart call now running drew into #chOut (its after: listener decorates it)
  var hover = null, folded = false, busy = false, section = false;
  var seq = 0;                     // numbers every chart app.js draws (C.__p8)
  var bsig = null;                 // the builds on the sheet when the Builds list was last filled
  var tourI = -1, tourT = 0, tourRaf = 0;   // the tour step shown; its re-placing after a layout change

  // ---------- small helpers ----------
  function running() { return !!($('chRun') && $('chRun').disabled); }
  function setMsg(s) { var m = $('chMsg'); if (!m) return; m.textContent = s || ''; m.style.color = ''; }
  function cap1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function selKey() { var s = N.sel; return s ? String(s).split('|')[0] : null; }
  function raceName(s, i) { var r = s.raceAt ? (i == null ? 'best' : s.raceAt[i]) : s.race; return r === 'best' ? 'best race' : WL.RACES[r] ? WL.RACES[r].name : r; }
  // Build Scaling's gear levels, for the side box's heading: app.js's own text (round 329: from / to, "haste fixed at 2%")
  function scaleText(lv, def) { return api.scaleText(lv, false, def); }

  // ---------- which chart app.js holds ----------
  // cache[kind] is app.js's own chart object of that kind (app.js makes a new one for every Draw chart; a redraw, the
  // DPS / % switch or a line switched off keep it), so its identity changes only when a new chart of that kind is drawn
  // (NEWUI.get('chart', kind) hands it out: P4's stat-weight curve).
  function keep(C) {
    if (!C || !C.kind) return;
    cache[C.kind] = C;
    var m = $('chMsg') ? $('chMsg').textContent : '';
    if (m && !/^Simulating/.test(m)) msgs[C.kind] = m;
    else if (!msgs[C.kind] && C.shipped) {      // the chart shipped with the page (app.js says so only in its caption)
      msgs[C.kind] = C.shipped === 'default' ? 'Shipped with the page for the default settings: Draw chart redoes it with yours.'
        : 'Made with the default settings, not yours: Draw chart redoes it with yours.';
      if (C.kind === shown && !running() && !m) setMsg(msgs[C.kind]);
    }
  }
  function useChart(C) { if (api.chart !== C) api.setChart(C); }   // make the given (cached) chart app.js's chart again

  // ---------- the tabs ----------
  function tabs() {
    each(document.querySelectorAll('#chartArea .chtabs [data-ckind]'), function (b) {
      var on = b.getAttribute('data-ckind') === shown;
      b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
      if (on) { var d = b.querySelector('.dot'); if (d) d.remove(); }
    });
  }
  function markFresh(kind) {
    var b = document.querySelector('#chartArea .chtabs [data-ckind="' + kind + '"]');
    if (b && !b.querySelector('.dot')) b.insertAdjacentHTML('beforeend', '<span class="dot" aria-label="(new chart)"> •</span>');
  }
  function show(k) {
    if (KINDS.indexOf(k) < 0) return;
    shown = k; tabs();
    var racial = k === 'racial', ch = $('charts'), ls = $('lenSheet');
    ch.hidden = racial; ls.hidden = !racial;
    if (racial) {
      if (!ls.open) { busy = true; try { N.reveal(ls, { scroll: false }); } finally { busy = false; } }
      return;
    }
    if (!ch.open) ch.open = true;
    var sel = $('chKind');
    if (sel.value !== k) { sel.value = k; sel.dispatchEvent(new Event('change', { bubbles: true })); }   // app.js: chOptions
    display();
  }
  function display() {                         // the shown kind's chart, or "not drawn yet"
    if (!running()) setMsg(msgs[shown] || '');
    var C = api.chart;
    if (!(C && C.kind === shown) && cache[shown]) useChart(cache[shown]);
    C = api.chart;
    if (C && C.kind === shown) api.renderChart(); else { empty(); markOld(); }
  }
  function empty() {
    drawn = false; hover = null;
    layout('empty');
    $('chLeg').hidden = true; $('chLeg').innerHTML = ''; $('chTables').innerHTML = '';
    $('chOut').innerHTML = '<h2>' + esc(NAMES[shown]) + '</h2><p class="meta chcap">' + esc(INTRO[shown] || '') + '</p>' +
      '<p class="chempty">Not drawn yet. Press <b>Draw chart</b>: it simulates the chosen builds at every point of the chart with your settings (this takes a little while).</p>';
  }
  function layout(mode) {                      // before app.js draws: the side box takes its column, so #chOut has its width
    var line = mode !== 'buffs' && mode !== 'empty';
    $('chGrid').classList.toggle('wide', !line);
    $('chSide').hidden = !line;
  }
  // Round 383: a chart drawn with other settings or builds than now is dimmed, with a line that says so and its draw button.
  // Racials by fight length: only your own table (the shipped one says "Default settings").
  var OLDT = { set: 'Drawn with earlier settings.', 'default': 'Drawn with the default settings, not yours.', builds: 'Your builds changed since this was drawn.' };
  var lenWas = false;
  function markOld() {
    if (!api) return;
    var C = api.chart, w = drawn && C && C.kind === shown ? api.chartOld(C) : '', n = $('chOld'), len = api.lenOld;
    $('charts').classList.toggle('old', !!w);
    if (w) $('chOldTxt').textContent = OLDT[w];
    if (!w && n.contains(document.activeElement)) $('chRun').focus({ preventScroll: true });
    n.hidden = !w;
    if (len !== lenWas) { lenWas = len; $('lenSheet').classList.toggle('old', len); api.renderLen(); }   // its line of text says it
  }
  function buildSig() { return (WL.BUILDS || []).map(function (b) { return b.key + ':' + b.short; }).join('|'); }
  function refreshBuilds() {                   // app.js's chOptions (the Builds list), keeping the gear levels' boxes as typed
    var ids = ['scSp', 'scHit', 'scCrit', 'scHaste', 'scPierce', 'scInt', 'scSpi', 'scSta', 'scRace', 'scSpFrom', 'scHitFrom', 'scCritFrom', 'scHasteFrom', 'scPierceFrom', 'scIntFrom', 'scSpiFrom', 'scStaFrom'], was = {}, cb = $('scIntSpi'), on = cb && cb.checked;
    ids.forEach(function (id) { var e = $(id); if (e) was[id] = e.value; });
    api.chOptions();
    ids.forEach(function (id) { var e = $(id); if (e && id in was) e.value = was[id]; });
    if (cb) { cb.checked = on; ['scInt', 'scSpi', 'scSta', 'scIntFrom', 'scSpiFrom', 'scStaFrom'].forEach(function (id) { if ($(id)) $(id).disabled = !on; }); }
  }
  function setFold(on) {
    folded = !!on;
    $('chartArea').classList.toggle('folded', folded);
    var b = $('chFold'); b.textContent = folded ? 'Open ▾' : 'Fold ▴'; b.setAttribute('aria-expanded', String(!folded));
    N.store('chartsFold', folded ? 1 : null);
  }

  // ---------- around app.js's chart ----------
  function hidden(C) { return hide[C.kind] || (hide[C.kind] = {}); }
  function visibleSeries(C) { var off = hidden(C), v = (C.series || []).filter(function (s) { return !off[s.b.key]; }); return v.length ? v : (C.series || []); }
  function atOf(C) { var i = C.noCur ? C.xs.length - 1 : C.xs.indexOf(C.cur); return i < 0 ? C.xs.length - 1 : i; }
  function decorate() {
    var C = api.chart, out = $('chOut'); if (!C) return;
    if (C.kind === 'buffs') { buffsLook(out); $('chLeg').hidden = true; $('chLeg').innerHTML = ''; $('chTables').innerHTML = ''; return; }
    var rel = out.querySelector('.chrel'), leg = out.querySelector('.chlegend'), tbl = out.querySelector('details.chtable');
    if (leg) leg.remove();
    legend(C, rel);
    $('chTables').innerHTML = ''; if (tbl) $('chTables').appendChild(tbl);
    colourEnds(C);
    markCur();
    markSel(C);
    side(C, null);
    hoverSide(C);
  }
  function markCur() {                         // your value on the x axis (its label at the top and its tick): bold ink (M)
    var svg = $('chOut').querySelector('svg.chart'), cur = svg && svg.querySelector('line.cur'); if (!cur) return;
    var cx = cur.getAttribute('x1');
    each(svg.querySelectorAll('text'), function (t) {
      if (t.classList.contains('dl')) return;
      if (t.classList.contains('axl') ? /^your (gear|setting)/.test(t.textContent) : t.getAttribute('x') === cx) t.classList.add('curt');
    });
  }
  function markSel(C) {                        // the selected row's build: its line drawn thicker (M)
    var k = selKey(), S = visibleSeries(C), s = S.length > 1 ? S.filter(function (x) { return x.b.key === k; })[0] : null;
    var col = s ? 'var(--s' + s.slot + ')' : null;
    each($('chOut').querySelectorAll('svg.chart polyline.ln'), function (p) { p.classList.toggle('hi', !!col && (p.getAttribute('style') || '').indexOf(col) >= 0); });
  }
  function legend(C, rel) {
    var box = $('chLeg'), all = (C.series || []).slice(), at = atOf(C), one = all.length === 1, hid = hidden(C);
    all.sort(function (a, z) { return (z.y[at] || 0) - (a.y[at] || 0); });
    var chip = function (s) {
      var off = !!hid[s.b.key];
      return '<button type="button" class="cbchip" data-cbuild="' + esc(s.b.key) + '" aria-pressed="' + !off + '"' + (one ? ' disabled title="The only line of this chart"' : ' title="Switch the line of ' + esc(s.b.short) + ' off or on"') + '>' +
        '<i style="background:var(--s' + s.slot + ')"></i>' + (s.b.custom ? '<span class="cbyours">yours</span>' : '') + esc(s.b.short) + ' <span class="meta">' + esc(raceName(s)) + '</span></button>';
    };
    var h = all.map(chip).join('');
    if (!one && WL.BUILDS.length <= 8) WL.BUILDS.forEach(function (b) {   // a build the chart does not have (e.g. yours in the shipped chart)
      if (all.some(function (s) { return s.b.key === b.key; })) return;
      h += '<button type="button" class="cbchip" aria-pressed="false" disabled title="Not in this chart: Draw chart adds it"><i></i>' + (b.custom ? '<span class="cbyours">yours</span>' : '') + esc(b.short) + '</button>';
    });
    box.innerHTML = '<span class="chf">' + (one ? 'Build' : 'Lines') + '</span><span class="chbuilds">' + h + '</span>';
    if (rel) {                                 // app.js's Show DPS / % switch (its buttons keep data-chrel): % first, as in M
      var pct = rel.querySelector('[data-chrel="1"]'), dps = rel.querySelector('[data-chrel="0"]');
      if (pct && dps) { rel.insertBefore(pct, dps); pct.title = 'Each build as a share of the best build at that gear level (the default for this chart)'; }
      box.appendChild(rel);
    }
    box.hidden = false;
  }
  function colourEnds(C) {                     // the names at the right end of the lines take their line's colour (M)
    var S = visibleSeries(C), byName = {};
    S.forEach(function (s) { var nm = s.b.short.length > 26 ? s.b.short.slice(0, 25) + '…' : s.b.short; byName[nm] = s.slot; });
    each($('chOut').querySelectorAll('svg.chart text.dl'), function (t) { var sl = byName[t.textContent]; if (sl) t.style.fill = 'var(--s' + sl + ')'; });
  }
  function side(C, at) {
    var box = $('chSide');
    if (!C || !C.xs || C.kind === 'buffs') { box.hidden = true; return; }
    var S = visibleSeries(C), n = C.xs.length, sc = C.kind === 'scale', len = C.kind === 'len';
    var rel = sc && C.rel && S.length > 1;
    var top = C.xs.map(function (x, i) { return Math.max.apply(null, S.map(function (s) { return s.y[i]; })); });
    var val = function (s, i) { return rel ? 100 * s.y[i] / top[i] : s.y[i]; };
    var i0 = at != null ? at : atOf(C), nx = i0 < n - 1 ? i0 : i0 - 1, x = C.xs[i0];
    var unit = len ? ' s' : sc ? '' : (C.st && C.st.unit) || '', fx = function (v) { return fmt(v, v % 1 ? 1 : 0); };
    var head = sc ? 'Gear level ' + x + (at == null ? ' (the top)' : '') : len ? (at == null ? 'Your fight length: ' : 'Fight length ') + x + ' s'
      : (at == null ? 'Your gear: ' : cap1(C.st.name) + ' ') + fx(x) + unit;
    var third = sc ? 'Level 1 → ' + C.xs[n - 1] : len ? C.xs[0] + ' → ' + C.xs[n - 1] + ' s' : 'DPS per 1' + unit + ' here';
    var rows = S.slice().sort(function (a, z) { return val(z, i0) - val(a, i0); }), best = rows.length ? val(rows[0], i0) : 0, mine = selKey();
    var h = '<h3>' + esc(head) + (sc && C.sc ? ' <span class="meta">' + esc(scaleText(x, C.sc)) + '</span>' : '') + '</h3>' +
      '<table class="dt"><thead><tr><th>Build</th><th class="n">' + (rel ? '%' : 'DPS') + '</th><th class="n">vs top</th><th class="n">' + esc(third) + '</th></tr></thead><tbody>' +
      rows.map(function (s) {
        var v = val(s, i0), d = best ? 100 * (v / best - 1) : 0, t;
        if (sc) t = '×' + fmt(s.y[n - 1] / (s.y[1] || 1), 2);
        else if (len) { var p = 100 * (s.y[n - 1] / s.y[0] - 1); t = (p >= 0 ? '+' : '−') + fmt(Math.abs(p), 1) + '%'; }
        else { var sl = n > 1 ? (s.y[nx + 1] - s.y[nx]) / (C.xs[nx + 1] - C.xs[nx]) : null; t = sl == null || !isFinite(sl) ? '–' : fmt(sl, Math.abs(sl) < 1 ? 3 : 2); }
        return '<tr' + (s.b.key === mine ? ' class="on"' : '') + '><td><i class="csw" style="background:var(--s' + s.slot + ')"></i>' + esc(s.b.short) +
          ' <span class="meta">' + esc(raceName(s, s.raceAt ? i0 : null)) + '</span></td><td class="n"><b>' + fmt(v, 1) + (rel ? '%' : '') + '</b></td><td class="n">' +
          (Math.abs(d) < 1e-9 ? '<span class="meta">top</span>' : (d > 0 ? '+' : '−') + fmt(Math.abs(d), 2) + '%') + '</td><td class="n">' + t + '</td></tr>';
      }).join('') + '</tbody></table>';
    box.innerHTML = h; box.hidden = false;
  }
  function hoverSide(C) {                      // the side box follows the point under the mouse (app.js's chart tip does too)
    var out = $('chOut'), svg = out.querySelector('svg.chart'), hit = $('chHit');
    if (!svg || !hit || !svg.viewBox || !svg.viewBox.baseVal) return;
    var W = svg.viewBox.baseVal.width, L = hit.x.baseVal.value, pw = hit.width.baseVal.value, xs = C.xs, x0 = xs[0], x1 = xs[xs.length - 1], raf = 0;
    var X = function (v) { return L + (x1 === x0 ? 0.5 : (v - x0) / (x1 - x0)) * pw; };
    var move = function (ev) {
      var r = svg.getBoundingClientRect(); if (!r.width) return;
      var mx = (ev.clientX - r.left) / r.width * W, bi = 0, bd = 1e9;
      xs.forEach(function (x, i) { var d = Math.abs(X(x) - mx); if (d < bd) { bd = d; bi = i; } });
      if (bi === hover) return;
      hover = bi; cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { if (api.chart === C || (api.chart && api.chart.kind === C.kind)) side(api.chart, hover); });
    };
    hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move);
    hit.addEventListener('pointerleave', function () { hover = null; cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { if (api.chart) side(api.chart, null); }); });
  }
  function buffsLook(out) {                    // the two lists side by side, each in a box with its count (M)
    var grid = document.createElement('div'); grid.className = 'bvgrid';
    each(Array.prototype.slice.call(out.querySelectorAll(':scope > h3')), function (h3) {
      var list = h3.nextElementSibling, box = document.createElement('div'); box.className = 'box';
      var cnt = list && list.classList.contains('bvlist') ? list.querySelectorAll('.bvname').length : 0;
      if (cnt) h3.insertAdjacentHTML('beforeend', ' <span class="meta">' + cnt + '</span>');
      box.appendChild(h3); if (cnt) box.appendChild(list);
      grid.appendChild(box);
    });
    if (grid.children.length) out.appendChild(grid);
  }

  // ---------- Racials by fight length: one table per build (M's grid) ----------
  function splitLen() {
    var t = $('lenTable'); if (!t) return;
    var sc = t.closest('.scroll'); if (!sc) return;
    sc.classList.add('lengrid');
    var home = t.parentElement.classList.contains('lenbox') ? t.parentElement : null;
    if (!home) { home = document.createElement('div'); home.className = 'lenbox'; sc.insertBefore(home, t); home.appendChild(t); }
    each(Array.prototype.slice.call(sc.querySelectorAll('.lenbox.more')), function (e) { e.remove(); });
    var head = t.tHead && t.tHead.rows[0], body = t.tBodies[0];
    if (!head || !body) return;                // "No table yet"
    var groups = [], g = null;
    each(Array.prototype.slice.call(body.rows), function (tr) {
      if (tr.classList.contains('lb')) { g = { name: tr.textContent, rows: [] }; groups.push(g); tr.remove(); }
      else if (g) g.rows.push(tr);
    });
    if (!groups.length) return;
    head.cells[0].textContent = groups[0].name;
    groups.slice(1).forEach(function (gr) {
      var box = document.createElement('div'), tb = document.createElement('table'), th = document.createElement('thead'), b = document.createElement('tbody'), hr = head.cloneNode(true);
      box.className = 'lenbox more'; tb.className = 'lentable';
      hr.cells[0].textContent = gr.name; th.appendChild(hr); tb.appendChild(th);
      gr.rows.forEach(function (tr) { b.appendChild(tr); }); tb.appendChild(b); box.appendChild(tb); sc.appendChild(box);
    });
  }

  // ---------- the tour: M's steps, with index.html's Sim! step first ----------
  var TOUR = [
    [null, 'Welcome to Xn\'s Forever Warlock Sim', 'A short look around the page. Move with the buttons or the arrow keys, and skip it any time: "Tour" at the top starts it again.'],
    ['#simBar', 'Sim!', 'Press Sim! to simulate every build with your settings. While it runs you see how far it is and the best DPS so far, and Sim! becomes Stop. Afterwards the bar shows the last run and whether it still matches your settings. It stays at the top while you scroll.'],
    ['#buildPanel', 'The ranking', 'Every build with every race, simulated over many fights (1,000 each by default). Your own builds join it, marked yours. Click a row: its numbers show below.'],
    ['#dock', 'The analytics', 'Follows the selected row: damage by spell, the fights, the timeline, the stat weights, upgrades. Pin rows to compare builds side by side. Charts of all builds, and every build and race by fight length, are its Charts tab (key C).'],
    ['#char', 'Your character and the fight', 'Your stats, buffs, consumables, fight and gear. Presets load a whole setup in one click. Change anything and the Sim bar says what is not simmed yet.'],
    ['#strip', 'The steps', 'New here? Go from 1 to 7: each step takes this column to its part. Steps 1 to 4 are the build editor: race, build, talents and the priority (a simple list or APL lines), with a quick sim of the build. Then press Sim! and your build is in the ranking.'],
  ];
  function tourFit() {                         // a tall part (the column): the card inside its top, as in M (app.js puts it under the part)
    var card = $('tourCard'), st = TOUR[tourI]; if (!card || card.hidden || !st || !st[0]) return;
    var el = document.querySelector(st[0]); if (!el || !el.getClientRects().length) return;
    var r = el.getBoundingClientRect(), H = window.innerHeight, W = window.innerWidth; if (r.height < H * 0.6) return;
    var cw = card.offsetWidth, ch = card.offsetHeight;
    card.style.left = Math.max(8, Math.min(W - cw - 8, r.left + Math.min(40, r.width / 4))) + 'px';
    card.style.top = Math.max(8, Math.min(H - ch - 8, Math.max(r.top, 0) + 30)) + 'px';
  }
  function tourReplace() {                     // app.js places the spot and the card on any scroll (its tourPlace), then tourFit
    cancelAnimationFrame(tourRaf);
    tourRaf = requestAnimationFrame(function () { var c = $('tourCard'); if (c && !c.hidden) document.dispatchEvent(new Event('scroll')); });
  }

  // ---------- Codes & batch: the toolbar's share message as a toast for the Results proxies ----------
  function toastShare() {
    var m = $('shareMsg'); if (!m || !window.MutationObserver) return;
    var before = m.textContent, done = false;
    var mo = new MutationObserver(function () {
      var s = m.textContent; if (done || !s || s === before || /^Copying/.test(s)) return;
      done = true; mo.disconnect(); N.toast(s, 3600);
      if (/Ctrl\+C/.test(s)) N.reveal('shareOut');   // the page could not copy: the text is selected in the box at the top
    });
    mo.observe(m, { childList: true, characterData: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 5000);
  }

  N.module('charts', {
    init: function (a) {
      api = a;
      // app.js draws; this module arranges
      N.override('renderChart', function (orig, args) {
        var C = api.chart; drew = false;
        if (!C) { drawn = false; return orig.apply(null, args); }
        var fresh = !C.__p8;
        if (fresh) {                           // a chart drawn just now: Build Scaling in the view picked last (% by default)
          C.__p8 = ++seq;
          if (C.kind === 'scale' && relPref && !C.rel && !C.shipped && C.series && C.series.length > 1) C.rel = true;
        }
        if (C.kind !== shown) {                // drawn while another tab is open: kept for its tab, the open tab stays as it is
          if (fresh) {                         // (#chOut still shows the open tab's chart: `drawn` stays as it was)
            keep(C); markFresh(C.kind);
            N.toast('The chart "' + NAMES[C.kind] + '" is ready: open its tab to see it.', 3200);
          }
          if (shown !== 'racial') {
            if (cache[shown]) useChart(cache[shown]);
            if (fresh) setMsg(msgs[shown] || '');
          }
          return;
        }
        drawn = false;
        layout(C.kind);
        var off = hide[C.kind] || {}, full = C.series, cut = null;
        if (C.kind !== 'buffs' && full) { var v = full.filter(function (s) { return !off[s.b.key]; }); if (v.length && v.length < full.length) cut = v; }
        if (cut) C.series = cut;
        try { var r = orig.apply(null, args); drawn = drew = true; return r; }
        finally { if (cut) C.series = full; }
      });
      N.on('after:renderChart', function () {
        if (!drew) return;                     // only a call that drew into #chOut (not one kept for another tab)
        drew = false;
        decorate(); keep(api.chart); markOld();
      });
      N.on('after:showStale', markOld);        // a setting or a build changed, or a run ended
      N.on('after:renderLen', markOld);
      N.on('after:chOptions', function () {
        var k = $('chKind').value, o = $('chBuild').options[0];
        if (o && o.value === '' && k === 'buffs') o.textContent = 'the best build on the sheet';
        if (shown !== 'racial' && shown !== k && N.phase === 'ready') show(k);   // #chKind changed by something else
      });
      N.on('after:renderLen', splitLen);
      N.on('select', function () {
        var C = api.chart;
        if (drawn && C && C.kind === shown && C.kind !== 'buffs') { side(C, hover); markSel(C); }
      });
      // the Builds list follows the sheet (index.html refills it each time the Charts box is opened; here the box stays open)
      N.on('render', function () {
        if (N.phase !== 'ready') return;
        var s = buildSig(); if (s === bsig) return;
        bsig = s; refreshBuilds();
      });
      // the last chart of each kind, for other parts of the page: NEWUI.get('chart', 'stat') (P4's stat-weight curve stays
      // when another Charts tab is opened); no kind: the chart app.js holds now (the open tab's)
      N.provide('chart', function (kind) {
        if (!kind) return api.chart || null;
        return cache[kind] || (api.chart && api.chart.kind === kind ? api.chart : null);
      });
      N.override('tourShow', function (orig, args) {
        tourI = args[0];
        var st = TOUR[tourI], el = st && st[0] && document.querySelector(st[0]);
        if (el && N.phase === 'ready') N.reveal(el, { scroll: false });   // unfold / open the part first; app.js scrolls to it
        var x = window.scrollX, y = window.scrollY, r = orig.apply(null, args);
        // app.js's scrollIntoView (block center / start) also scrolls the window: #dock's step moved it ~220 px, the header
        // left the screen. Core's scrollIn rule (hooks P1-1): a part inside M's frame (#app a grid) keeps the frame in place.
        var app = $('app');
        if (el && app && app !== el && app.contains(el) && getComputedStyle(app).display === 'grid' && (window.scrollX !== x || window.scrollY !== y)) {
          window.scrollTo(x, Math.max(0, Math.round(app.getBoundingClientRect().top + window.scrollY)));   // its scroll event places the card again
        }
        tourFit();
        clearTimeout(tourT); tourT = setTimeout(tourReplace, 260);   // an unfold animates the page's grid (.2 s): place it again after
        return r;
      });
      N.on('after:tourShow', function () {
        var nx = $('tourNext'), bk = $('tourBack');
        if (nx.textContent === 'Next') nx.textContent = 'Next ›';
        if (bk.textContent === 'Back') bk.textContent = '‹ Back';
      });
      N.revealer('unfold:charts', function (v, node, target) {
        if (folded) setFold(false);
        if (!target || target === $('chartArea')) return;
        // a control only one chart kind shows (app.js hides the others): its tab
        var want = $('chStatLbl').contains(target) ? 'stat' : $('chScaleBar').contains(target) ? 'scale' : null;
        if (want) { if (shown !== want) show(want); return; }
        if (shown !== 'racial') return;
        if (target === $('charts')) { section = true; return; }   // the C key, the Charts link: the section with its open tab
        if ($('charts').contains(target)) show($('chKind').value);
      });
      N.on('reveal', function (el) {           // #charts is hidden while the Racials tab is open: core could not scroll to it
        if (!section) return; section = false;
        if (el === $('charts') && $('charts').hidden) { var db = $('dockbody'), ca = $('chartArea');   // round 373: inside the dock: scroll its body only
          if (db && db.contains(ca)) db.scrollTop = 0; else ca.scrollIntoView({ block: 'start' }); }
      });
      N.revealer('chart', function (v) {
        if (busy) return;
        if (v === 'racial') { if (shown !== 'racial') show('racial'); }
        else if (KINDS.indexOf(v) >= 0 && v !== shown) show(v);
      });

      // the static part: tabs, panes, fold (before app.js draws its first chart into #chOut)
      shown = $('chKind').value || 'scale';
      tabs();
      $('lenSheet').hidden = true;
      $('charts').open = true;                 // no data-reveal on #charts: a plain details (app.js: toggle -> chOptions)
      $('chKind').tabIndex = -1;               // the tabs choose the kind (the select stays for app.js and screen readers)
      layout(shown);
      setFold(!!N.store('chartsFold'));

      document.addEventListener('click', function (ev) {   // capture: before core clicks the proxied control
        if (ev.target.closest && ev.target.closest('[data-toolnote]')) toastShare();
      }, true);
      document.addEventListener('click', function (ev) {
        var t = ev.target; if (!t || !t.closest) return;
        var tb = t.closest('#chartArea .chtabs [data-ckind]');
        if (tb) { if (folded) setFold(false); show(tb.getAttribute('data-ckind')); return; }
        if (t.closest('#chFold')) { setFold(!folded); return; }
        var cb = t.closest('#chLeg [data-cbuild]');
        if (cb && !cb.disabled) {
          var k = cb.getAttribute('data-cbuild'), C = api.chart; if (!C || C.kind !== shown) return;
          var hid = hidden(C);
          if (!hid[k] && C.series && C.series.filter(function (s) { return !hid[s.b.key]; }).length <= 1) { N.toast('One line stays: switch another one on first.'); return; }
          if (hid[k]) delete hid[k]; else hid[k] = 1;
          api.renderChart();
          return;
        }
        var cr = t.closest('[data-chrel]'); if (cr) relPref = cr.getAttribute('data-chrel') === '1';   // app.js redraws
        if (t.closest('#tools .toolback')) { N.view('char'); var cbd = $('cbody'); if (cbd) cbd.scrollTop = 0; return; }
        if (t.closest('[data-armmark]')) setTimeout(function () {   // after app.js opened the armory dialog: its bookmark part
          var d = document.querySelector('#armDlg .armmarkbox'); if (!d) return;
          d.open = true; if ($('armMark')) $('armMark').focus(); d.scrollIntoView({ block: 'nearest' });
        }, 0);
      });
      var tl = document.querySelector('#chartArea .chtabs');
      if (tl) tl.addEventListener('keydown', function (ev) {   // arrow keys move along the tabs
        var d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : ev.key === 'Home' ? -99 : ev.key === 'End' ? 99 : 0; if (!d) return;
        var i = KINDS.indexOf(shown), j = Math.max(0, Math.min(KINDS.length - 1, Math.abs(d) > 1 ? (d < 0 ? 0 : KINDS.length - 1) : i + d));
        ev.preventDefault(); show(KINDS[j]);
        var b = tl.querySelector('[data-ckind="' + KINDS[j] + '"]'); if (b) b.focus();
      });
    },
    ready: function (a) {
      api = a;
      api.setTour(TOUR);
      bsig = buildSig();
      // after app.js's own listeners (registered further down app.js than init): its tourPlace first, then tourFit
      window.addEventListener('scroll', tourFit, true);
      window.addEventListener('resize', tourFit);
      document.addEventListener('transitionend', function (ev) {   // the column / dock unfolded or resized: place the tour again
        var w = $('work'), c = $('tourCard');
        if (c && !c.hidden && w && (ev.target === w || ev.target.parentNode === w)) tourReplace();
      });
      var C = api.chart;
      if (!(C && C.kind === shown && drawn)) display();   // no chart of the open kind yet (or it came before init)
    },
  });
})();
