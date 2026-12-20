// app/new/dock-extra.js (P4): the dock's Stat weights, Upgrades and Compare tabs (new.html only). Markup:
// app/new/html/45-dock-extra.html (#dxWeights, #dxUpgrades, #dxCompare with the classic #compare and #gbNext inside);
// look: app/new/dock-extra.css (its layout follows the dock's own width: @container dock).
//
// The tabs are registered with NEWUI.dockTab (orders 60 / 70 / 80); the dock (P3) draws the tab bar and calls
// render(r, host): the tab's box is moved into host (static markup is live: moved, never re-made) and filled for row r.
//  - Stat weights: "What one more point is worth, by how much you have" (layout M round 12, in the page's own data format:
//    the stats, ranges and points of app.js's CH_STATS). The dot is the weight measured by Sim! at the build's own gear
//    (1 SP = its DPS weight). The curve is real: it comes from the last "DPS by a stat" chart (Charts), the build's DPS at
//    every point on the same fights; "SP worth" / "DPS per point" are its slopes between neighbouring points. "Draw the
//    curve" runs that chart through app.js's own Draw chart button (its guards, its worker pool): every build on the sheet
//    (the best eight), or only the build shown when it is not among them. Next to it, M's "At your gear" table (the
//    measured weights, your gear, ±; app.js's Copy as Pawn scale button and notes) and every build's weights
//    (api.weightCells, with the help texts of index.html's weight heads: the owner moved the weights off the build rows).
//  - Upgrades: #gbNext (What should I get next?) with its own app.js listeners, in M's compact one-line look ("By slot" in
//    a fold); "Value for" (#gbValFor) follows the build selected in the ranking each time the selection changes while this
//    tab is shown; a Best combination box that opens #gbOpt in the Gear tab.
//  - Compare: with 2-4 pins, layout M's tables for the first four pins (Numbers, Damage by spell, Stat weights, Talents
//    that differ, Stats used in the fight, Where the time goes, Buff & debuff uptime, Priority, DPS over the fights, the
//    full talent trees; a race per column; Swap A and B; Rotate A), then the classic A / B compare (#compare: cmpA / cmpAR
//    / cmpSwap / cmpB / cmpBR / cmpOut) folded under them. With fewer pins the classic compare is the tab (open). A and B
//    follow the first two pins (and their races) whenever those change; a hand-picked A / B is named above the fold.
// #compare / #gbNext are opened (quietly, no scroll) while their tab is shown (#compare: unless it is folded) and closed
// when it is hidden, so app.js's $('compare').open = true (Compare with another build) always reveals the Compare tab.
(function () {
  'use strict';
  if (!(window.WL && WL.NEWUI)) return;
  var N = WL.NEWUI, A = null;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return A ? A.esc(s) : String(s); }
  function fmt(x, d) { return A ? A.fmt(x, d) : String(x); }
  function sg(x, d) { var v = +x.toFixed(d); return v === 0 ? '0' : (v > 0 ? '+' : '−') + fmt(Math.abs(v), d); }
  function visible(el) { return !!(el && el.isConnected && el.getClientRects().length); }
  function frag(html) { var t = document.createElement('template'); t.innerHTML = html || ''; return t.content; }
  var NATIVE_OPEN = window.HTMLDetailsElement && Object.getOwnPropertyDescriptor(HTMLDetailsElement.prototype, 'open');
  function isOpen(d) { return NATIVE_OPEN ? NATIVE_OPEN.get.call(d) : d.open; }
  function nativeClose(d) { if (d && isOpen(d)) { if (NATIVE_OPEN) NATIVE_OPEN.set.call(d, false); else d.open = false; } }
  // open a <details> of a shown tab without scrolling the page: NEWUI.reveal with scroll off (core marks it as opened by
  // core, so the toggle event does not reveal it a second time). Guarded: the dock's revealer may render this tab again.
  var opening = false;
  function quietOpen(d) {
    if (!d || isOpen(d) || opening) return;
    opening = true;
    try { N.reveal(d, { scroll: false }); } finally { opening = false; }
  }

  var BOX = {}, TAGS = ['A', 'B', 'C', 'D'], TCOL = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];
  function q(box, name) { return BOX[box] && BOX[box].querySelector('[data-dx="' + name + '"]'); }
  var IC = {   // the tab icons (layout M)
    weights: '<path d="M8 2v12M4 14h8M3 5h10M3 5l-1.5 4h3zM13 5l-1.5 4h3z"/>',
    upgrades: '<path d="M8 13V3M4 7l4-4 4 4"/><path d="M3 14h10" opacity=".5"/>',
    compare: '<rect x="2" y="3" width="5" height="10" rx="1"/><rect x="9" y="3" width="5" height="10" rx="1"/>',
  };

  // ---------- rows, builds, pins ----------
  function rowsOf(key) { return A.results.filter(function (x) { return x.build.key === key; }); }
  function rowAt(key, race) { return A.results.filter(function (x) { return x.build.key === key && x.race === race; })[0] || null; }
  function rowById(id) { if (!id) return null; var p = String(id).split('|'); return rowAt(p[0], p[1]); }
  function buildOf(key) {
    var b = (WL.BUILDS || []).filter(function (x) { return x.key === key; })[0]; if (b) return b;
    var r = A && A.bestRow(key); return r ? r.build : null;
  }
  function shortOf(key) { var r = A.bestRow(key), b = r ? r.build : buildOf(key); return b ? b.short : String(key); }
  function raceName(k) { return (WL.RACES[k] || {}).name || k; }
  function selRow() { return rowById(N.sel) || null; }
  function pinKeys() {                       // the first four pins (A-D) that have results
    var p = A.pins || {};
    return Object.keys(p).filter(function (k) { return A.bestRow(k); }).slice(0, 4);
  }
  function setPinOrder(first) {              // reorder the pins (insertion order = A-D), the way app.js changes them
    var p = A.pins, all = Object.keys(p);
    all.forEach(function (k) { delete p[k]; });
    first.concat(all.filter(function (k) { return first.indexOf(k) < 0; })).forEach(function (k) { p[k] = 1; });
    A.savePins();
  }
  function listMode() { var g = (A.runCfg || {}).gearMode; return g === 'p1Bis' || g === 'preBis' || g === 'maxBis'; }   // round 334: + Phase 1 BiS
  // a column's race: 'best' (the build's best race) or a race key; the row it means
  var colRace = {};
  function raceRow(key, rv) { return rv && rv !== 'best' ? rowAt(key, rv) || A.bestRow(key) : A.bestRow(key); }
  function raceOptions(key, val) {           // as app.js's race list of the compare (cmpRaceOptions); the best race named first
    var rows = rowsOf(key).sort(function (x, y) { return A.isBase(x) - A.isBase(y) || y.dps - x.dps; }), top = rows.filter(function (r) { return !A.isBase(r); })[0];
    if (val !== 'best' && !rows.some(function (r) { return r.race === val; })) val = 'best';
    return (top ? '<option value="best"' + (val === 'best' ? ' selected' : '') + '>' + esc(raceName(top.race)) + ' (best)</option>' : '') + rows.map(function (r) {
      return '<option value="' + r.race + '"' + (val === r.race ? ' selected' : '') + '>' + esc(raceName(r.race)) + (A.isBase(r) ? ' (baseline)' : '') + ' · ' + fmt(r.dps, 1) + '</option>';
    }).join('');
  }

  // =====================================================================================================================
  // Stat weights
  // =====================================================================================================================
  // the Charts section's "DPS by a stat" stats (app.js's CH_STATS: keys, axis names, points) and how many builds its
  // "every build on the sheet" draws (CH_MAX, the best eight)
  function chStats() { return A.CH_STATS; }
  function chStat(k) { return chStats().filter(function (s) { return s.k === k; })[0] || chStats()[1]; }
  function chMax() { return A.CH_MAX; }
  // the last "DPS by a stat" chart drawn (charts.js keeps one per chart kind; A.chart is the open Charts tab's chart)
  function statChart() {
    var C = N.has('chart') ? N.get('chart', 'stat') : null;
    return C || (A.chart && A.chart.kind === 'stat' ? A.chart : null);
  }
  var WS = { sp: ['SP', '--c-sp'], hitPct: ['Hit', '--c-hit'], critPct: ['Crit', '--c-crit'], hastePct: ['Haste', '--c-haste'], int: ['Int', '--c-int'], spi: ['Spirit', '--c-fight'], pierce: ['Pierce', '--c-pierce'] };
  // the rows of the "At your gear" table: app.js's STATS_ALL order (Spell Penetration, Spirit, MP5 when they were chosen)
  var WROWS = [['sp', 'SP', '--c-sp'], ['hitPct', 'Hit', '--c-hit'], ['critPct', 'Crit', '--c-crit'], ['hastePct', 'Haste', '--c-haste'], ['int', 'Int', '--c-int'],
    ['pierce', 'Pierce', '--c-pierce'], ['spellPen', 'Spell Penetration', '--c-pierce'], ['spi', 'Spirit', '--c-int'], ['sta', 'Stamina', '--c-int'], ['mp5', 'MP5', '--c-hit']];   // round 374: Stamina (always for Undead)
  var PCT = { hitPct: 1, critPct: 1, hastePct: 1 };
  var W = { stat: 'hitPct', unit: 'sp', cmp: false, hover: null, key: null, drew: null };
  function xFmt(cs, x) { return fmt(x, x % 1 ? 1 : 0) + cs.unit; }
  function unitLabel(k) {
    var one = PCT[k] ? '1%' : 'point', cs = chStat(k);
    return W.unit === 'sp' ? 'SP worth of one more ' + one : W.unit === 'dps' ? 'DPS per ' + one : 'DPS with that much ' + cs.name;
  }
  function valFmt(v) { return W.unit === 'tot' ? fmt(v, 1) : W.unit === 'dps' ? v.toFixed(Math.abs(v) < 1 ? 3 : 2) : v.toFixed(Math.abs(v) < 1 ? 2 : 1); }
  // the build's gear value of a stat in the last run (Pre-BiS: its own list, as Sim! and Charts run it)
  function gearVal(key, k) {
    var rc = A.runCfg, b = buildOf(key), c = b && WL.cfgFor ? WL.cfgFor(b, rc) : rc;
    return +((c && c.gear) || {})[k] || 0;
  }
  // the curve of one build for one stat: the last "DPS by a stat" chart, if it was drawn for that stat and holds that build
  function curveOf(key, k) {
    var C = statChart(); if (!C || C.kind !== 'stat' || !C.st || C.st.k !== k || !C.xs) return null;
    var s = (C.series || []).filter(function (x) { return x.b && x.b.key === key; })[0];
    if (!s || !s.y || s.y.length !== C.xs.length || s.y.some(function (v) { return typeof v !== 'number' || !isFinite(v); })) return null;
    return { xs: C.xs, ys: s.y, race: s.race, n: C.n };
  }
  function spwOf(key) { var w = A.weights[key]; return w && w.w && w.w.sp > 1e-9 ? w.w.sp : null; }
  // points [x, y] of the chosen unit: the DPS itself, or its slope at each point (per 1 / per 1%), in DPS or SP. The slope
  // is taken from the points on each side (one side at the ends): the fights' noise is about halved against one step.
  function derive(cv, unit, spw) {
    if (unit === 'tot') return cv.xs.map(function (x, i) { return [x, cv.ys[i]]; });
    if (unit === 'sp' && !spw) return null;
    var out = [], n = cv.xs.length;
    for (var i = 0; i < n; i++) {
      var a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = cv.xs[b] - cv.xs[a]; if (!(dx > 1e-9)) continue;
      var s = (cv.ys[b] - cv.ys[a]) / dx;
      out.push([cv.xs[i], unit === 'sp' ? s / spw : s]);
    }
    return out.length > 1 ? out : null;
  }
  function interp(pts, x) {
    if (!pts || !pts.length) return null;
    if (x <= pts[0][0]) return pts[0][1];
    for (var i = 0; i + 1 < pts.length; i++) if (x <= pts[i + 1][0]) { var a = pts[i], b = pts[i + 1], t = (x - a[0]) / ((b[0] - a[0]) || 1); return a[1] + t * (b[1] - a[1]); }
    return pts[pts.length - 1][1];
  }
  // the weight Sim! measured at your gear, in the chosen unit (with its ± when the run made several batches)
  function measured(key, k) {
    var w = A.weights[key]; if (!w || !w.w || w.w[k] == null) return null;
    var sp = w.w.sp, v = w.w[k], e = w.err ? w.err[k] : null, x = gearVal(key, k);
    if (W.unit === 'tot') { var r = rowAt(key, w.race); return r ? { x: x, y: r.dps, e: r.dpsErr, race: w.race } : null; }
    if (W.unit === 'dps') return { x: x, y: v, e: e, race: w.race };
    if (!(sp > 1e-9)) return null;
    return { x: x, y: k === 'sp' ? 1 : v / sp, e: e != null && k !== 'sp' ? e / sp : null, race: w.race };
  }
  function wCmpKey(key) { return pinKeys().filter(function (k) { return k !== key; })[0] || null; }

  function renderWeights(r) {
    var box = BOX.weights; if (!box) return;
    r = r || selRow();
    W.key = r ? r.build.key : null;
    var who = q('weights', 'who'), w = r && A.weights[r.build.key];
    who.textContent = r ? r.build.short + (w ? ' · ' + raceName(w.race) : '') : '';
    q('weights', 'chartbox').style.setProperty('--hc', 'var(' + (WS[W.stat] || WS.hitPct)[1] + ')');
    // stat buttons: every stat of the page's DPS by a stat chart
    var wsel = w ? w.w : {};
    q('weights', 'stats').innerHTML = chStats().filter(function (s) { return WS[s.k]; }).map(function (s) {
      return '<button type="button" data-wstat="' + s.k + '" aria-pressed="' + (W.stat === s.k) + '"' +
        (wsel[s.k] == null ? ' title="No weight measured for ' + esc(s.name) + ' (Fight &amp; pets › Advanced › Stat weights for): the curve can still be drawn"' : ' title="' + esc(s.axis) + '"') + '>' + WS[s.k][0] + '</button>';
    }).join('');
    var spOk = r && spwOf(r.build.key);
    if (W.unit === 'sp' && r && !spOk) W.unit = 'tot';
    Array.prototype.forEach.call(q('weights', 'units').querySelectorAll('button[data-wunit]'), function (b) {
      var u = b.getAttribute('data-wunit'); b.setAttribute('aria-pressed', String(W.unit === u)); b.disabled = u === 'sp' && !spOk;
    });
    var ck = r && wCmpKey(r.build.key), cb = ck && buildOf(ck);
    if (!ck) W.cmp = false;
    q('weights', 'cmp').innerHTML = '<button type="button" data-wcmp="0" aria-pressed="' + !W.cmp + '">This build</button>' +
      '<button type="button" data-wcmp="1" aria-pressed="' + W.cmp + '"' + (cb ? ' title="Dashed: ' + esc(cb.short) + ' (pinned)"' : ' disabled title="Pin a row in the ranking to draw its curve next to this one"') + '>' + (cb ? 'vs ' + esc(cb.short) : 'vs a pinned row') + '</button>';
    renderAt(r);
    renderAllWeights(r);
    drawChart();
    renderRunLine();
  }
  // M's "At your gear" box from the real numbers: the measured weights (SP worth; SP itself in DPS), your gear, the ±; the
  // stat in the chart marked, the best of hit / crit / haste highlighted. app.js's own Copy as Pawn scale button and notes
  // (from weightsBlock) are kept as they are.
  function renderAt(r) {
    var at = q('weights', 'at'); if (!at) return;
    if (!r) { at.innerHTML = '<h3>Stat weights at your gear</h3><p class="meta">Select a row in the ranking.</p>'; return; }
    var key = r.build.key, w = A.weights[key], card = frag(A.weightsBlock(r)).querySelector('.dcard');
    var notes = card && card.querySelector(':scope > p.meta'), pawn = card && card.querySelector('.btnrow');
    if (!w) { at.innerHTML = '<h3>Stat weights</h3>' + (notes ? notes.outerHTML : ''); return; }
    var sp = w.w.sp, best = null, anyErr = !!w.err && WROWS.some(function (s) { return w.w[s[0]] != null && w.err[s[0]] != null; });   // ± only after several runs
    ['hitPct', 'critPct', 'hastePct'].forEach(function (k) { if (w.w[k] != null && (!best || w.w[k] > w.w[best])) best = k; });
    var rows = WROWS.filter(function (s) { return w.w[s[0]] != null; }).map(function (s) {
      var k = s[0], v = w.w[k], eq = k !== 'sp' && sp > 1e-9 ? v / sp : null, e = w.err && w.err[k];
      var g = gearVal(key, k), unit = k === 'sp' ? 'DPS per 1' : PCT[k] ? 'SP per 1%' : 'SP per 1', inChart = !!WS[k] && chStats().some(function (c) { return c.k === k; });
      var tip = (k === 'sp' ? '1 spell power' : PCT[k] ? '1% ' + s[1].toLowerCase() : '1 ' + s[1]) + ' = ' + v.toFixed(3) + ' DPS' + (eq != null ? ' = ' + eq.toFixed(2) + ' spell power' : '') + (inChart ? ' · click: show it in the chart' : '');
      var pm = e != null ? (k === 'sp' ? e.toFixed(3) : sp > 1e-9 ? (e / sp).toFixed(2) : e.toFixed(3)) : '';
      return '<tr class="' + [k === best ? 'dxbest' : '', k === W.stat ? 'on' : '', inChart ? 'pick' : ''].join(' ').trim() + '"' + (inChart ? ' data-wstat="' + k + '"' : '') + ' title="' + esc(tip) + '">' +
        '<td><span class="dxsw" style="background:var(' + s[2] + ')"></span>' + esc(s[1]) + ' <span class="meta">' + unit + '</span></td>' +
        '<td class="n">' + fmt(g, PCT[k] ? (g % 1 ? 1 : 0) : 0) + (PCT[k] ? '%' : '') + '</td>' +
        '<td class="n dxw-wv" style="color:var(' + s[2] + ')">' + (k === 'sp' ? v.toFixed(3) : eq != null ? eq.toFixed(2) : v.toFixed(3)) + '</td>' +
        (anyErr ? '<td class="n meta">' + (pm ? '± ' + pm : '–') + '</td>' : '') + '</tr>';
    }).join('');
    var n = (A.runCfg.fight || {}).weightIterations;
    at.innerHTML = '<h3>Stat weights at your gear <span class="meta">' + esc(raceName(w.race)) + ' · as in the ranking</span></h3>' +
      '<table class="dt dxw-tab"><thead><tr><th>Stat</th><th class="n">Your gear</th><th class="n">Weight</th>' + (anyErr ? '<th class="n" title="95% range from the separate runs">±</th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table>' +
      nextBest(key) +
      '<div class="kv dxw-kv"><span>1 spell power</span><span class="m">' + sp.toFixed(3) + ' DPS</span><span>Measured</span><span class="m">' + (n ? fmt(n) + ' fights per stat' : '–') +
        (w.batches > 1 ? ' × ' + w.batches + ' runs (± = 95%)' : '') + ', ' + esc(raceName(w.race)) + '</span></div>' +
      (pawn ? pawn.outerHTML : '') +
      (notes ? '<details class="dxw-notes"><summary>About these numbers</summary>' + notes.outerHTML + '</details>' : '');
  }
  // "Next best": the best of hit / crit / haste at your gear (the same unit: per 1%), and where hit stops paying when its
  // curve is drawn
  function nextBest(key) {
    var w = A.weights[key]; if (!w || !(w.w.sp > 1e-9)) return '';
    var ks = ['hitPct', 'critPct', 'hastePct'].filter(function (k) { return w.w[k] != null; });
    if (ks.length < 2) return '';
    ks.sort(function (a, b) { return w.w[b] - w.w[a]; });
    var sp = w.w.sp, b0 = ks[0], b1 = ks[1], t = '<p class="dxw-next"><b>Next best: ' + WS[b0][0] + '</b> (' + fmt(w.w[b0] / sp, 1) + ' SP per 1%, ahead of ' + WS[b1][0] + ' at ' + fmt(w.w[b1] / sp, 1) + ')';
    var cap = hitCap(key);
    if (cap != null) t += b0 === 'hitPct' ? ' while you are under the hit cap (about ' + fmt(cap, 0) + '% on your gear)' : '; hit stops paying at about ' + fmt(cap, 0) + '% on your gear (the hit cap)';
    return t + '.</p>';
  }
  function hitCap(key) {                       // from a drawn hit curve: the first point past your gear where a 1% step adds less than a quarter of what it adds at your gear
    var cv = curveOf(key, 'hitPct'); if (!cv) return null;
    var s = derive(cv, 'dps'); if (!s) return null;
    var g = gearVal(key, 'hitPct'), at = interp(s, g); if (!(at > 0.05)) return null;
    for (var i = 0; i < s.length; i++) if (s[i][0] > g && s[i][1] < 0.25 * at) return i ? (s[i - 1][0] + s[i][0]) / 2 : s[i][0];
    return null;
  }
  function renderAllWeights(r) {
    var body = q('weights', 'all'); if (!body) return;
    var list = (WL.BUILDS || []).filter(function (b) { return A.weights[b.key] && A.mainRow(b.key); })
      .sort(function (a, b) { return A.mainRow(b.key).dps - A.mainRow(a.key).dps; });
    body.innerHTML = list.length ? list.map(function (b) {
      var w = A.weights[b.key];
      return '<tr class="pick' + (r && r.build.key === b.key ? ' dxon' : '') + '" data-wsel="' + esc(b.key) + '" title="Show the weights of ' + esc(b.short) + ' (' + esc(A.split(b)) + ', ' + esc(raceName(w.race)) + ')">' +
        '<td>' + (b.custom ? '<span class="ctag">yours</span>' : '') + esc(b.short) + '</td>' + A.weightCells(b) + '</tr>';
    }).join('') : '<tr><td colspan="7" class="meta">' + (A.running ? 'Being computed…' : 'No stat weights yet: press Sim!') + '</td></tr>';
  }
  // the chart, drawn at the box's real width (its text stays 11 px)
  function drawChart() {
    var box = q('weights', 'chart'); if (!box || !visible(box)) return;
    var key = W.key, cs = chStat(W.stat), k = cs.k, col = 'var(' + WS[k][1] + ')';
    if (!key) { box.innerHTML = '<p class="meta dxw-empty">Select a row in the ranking.</p>'; return; }
    var b = buildOf(key), ck = W.cmp ? wCmpKey(key) : null, cbld = ck && buildOf(ck);
    var lines = [{ key: key, b: b, dash: false }].concat(cbld ? [{ key: ck, b: cbld, dash: true }] : []);
    lines.forEach(function (L) {
      L.cv = curveOf(L.key, k); L.pts = L.cv ? derive(L.cv, W.unit, spwOf(L.key)) : null; L.m = measured(L.key, k);
    });
    var anyCurve = lines.some(function (L) { return L.pts; });
    var w0 = Math.max(300, box.clientWidth), H = Math.max(210, Math.min(290, Math.round(w0 * .36))), L0 = 46, R = 78, T = 18, B = 40;
    var x0 = cs.pts[0], x1 = cs.pts[cs.pts.length - 1];
    lines.forEach(function (L) { if (L.cv) { x0 = Math.min(x0, L.cv.xs[0]); x1 = Math.max(x1, L.cv.xs[L.cv.xs.length - 1]); } });
    var ys = [];
    lines.forEach(function (L) {
      if (L.pts) L.pts.forEach(function (p) { ys.push(p[1]); });
      if (L.m) { ys.push(L.m.y + (L.m.e || 0)); ys.push(L.m.y - (L.m.e || 0)); }
    });
    if (!ys.length) {
      var wk = A.weights[key], why = wk && wk.w && wk.w[k] == null
        ? 'No weight measured for ' + esc(cs.name) + ': tick it in Fight &amp; pets › Advanced › Stat weights for and press Sim!, or draw the curve below.'
        : W.unit === 'sp' ? 'No stat weights for this build yet: press Sim! (weights are measured for the builds shown in the ranking).' : 'Nothing to draw yet for this build: press Sim!, or draw the curve below.';
      box.innerHTML = '<p class="meta dxw-empty">' + why + '</p>';
      box.dataset.curve = '';
      return;
    }
    var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    if (W.unit !== 'tot') { y0 = Math.min(0, y0); if (!anyCurve) y1 = y1 * 1.15; }
    var pad = (y1 - y0) * .08 || Math.abs(y1) * .1 || 1; y1 += pad; if (W.unit === 'tot' || y0 < 0) y0 -= pad;
    var raw = (y1 - y0) / 4, p10 = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), st = [1, 2, 2.5, 5, 10].map(function (m) { return m * p10; }).filter(function (m) { return m >= raw; })[0] || raw;
    y0 = Math.floor(y0 / st) * st; y1 = Math.ceil(y1 / st) * st; var nt = Math.round((y1 - y0) / st);
    var px = function (v) { return L0 + (w0 - L0 - R) * (v - x0) / ((x1 - x0) || 1); }, py = function (v) { return T + (H - T - B) * (1 - (v - y0) / ((y1 - y0) || 1)); };
    var dec = st < 1 ? (st < .1 ? 2 : 1) : st % 1 ? 1 : 0;
    var s = '<svg class="dxw-svg" viewBox="0 0 ' + w0 + ' ' + H + '" width="' + w0 + '" height="' + H + '" role="img" aria-label="' + esc(unitLabel(k)) + ' by ' + esc(cs.axis) + '">';
    for (var i = 0; i <= nt; i++) { var v = y0 + st * i, Y = py(v).toFixed(1); s += '<line class="grid" x1="' + L0 + '" x2="' + (w0 - R) + '" y1="' + Y + '" y2="' + Y + '"/><text x="' + (L0 - 5) + '" y="' + (+Y + 3.5) + '" text-anchor="end">' + (W.unit === 'tot' ? fmt(v, 0) : v.toFixed(dec)) + '</text>'; }
    s += '<text class="yl" x="' + L0 + '" y="' + (T - 6) + '">' + esc(unitLabel(k)) + '</text>';
    var pts = cs.pts.slice(), every = Math.ceil(pts.length / (w0 < 520 ? 6 : 12)), lab = [];
    pts.forEach(function (v, j) { if (!(j % every)) lab.push(j); });
    if (lab[lab.length - 1] !== pts.length - 1) { if (px(pts[pts.length - 1]) - px(pts[lab[lab.length - 1]]) < 34) lab.pop(); lab.push(pts.length - 1); }
    lab.forEach(function (j) {
      var v = pts[j], X = px(v).toFixed(1);
      s += '<line class="tick" x1="' + X + '" x2="' + X + '" y1="' + (H - B) + '" y2="' + (H - B + 3) + '"/><text x="' + X + '" y="' + (H - B + 14) + '" text-anchor="middle">' + xFmt(cs, v) + '</text>';
    });
    s += '<line class="ax" x1="' + L0 + '" x2="' + (w0 - R) + '" y1="' + (H - B) + '" y2="' + (H - B) + '"/>';
    s += '<text class="cap2" x="' + ((L0 + w0 - R) / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(cs.axis) + '</text>';
    // your gear: the build's own value in the last run (Pre-BiS: its own list), where the dot is measured
    var gx = gearVal(key, k), cx = px(Math.min(x1, Math.max(x0, gx))), right = cx > w0 - R - 100;
    s += '<line class="nowl" x1="' + cx.toFixed(1) + '" x2="' + cx.toFixed(1) + '" y1="' + T + '" y2="' + (H - B) + '"/><text class="now" x="' + cx.toFixed(1) + '" y="' + (T + 10) + '" dx="' + (right ? -4 : 4) + '" text-anchor="' + (right ? 'end' : 'start') + '">your gear: ' + xFmt(cs, gx) + '</text>';
    // the hit cap, from the drawn curve: its label on the side of the line with room, at a height the curves leave free
    if (k === 'hitPct') {
      var cap = hitCap(key);
      if (cap != null) {
        var CX = px(cap), lw = 82, toLeft = CX + 4 + lw > w0 - R, xa = toLeft ? CX - 4 - lw : CX + 4, xb = xa + lw;
        var clear = function (y) {
          return lines.every(function (L) {
            if (!L.pts) return true;
            for (var t = 0; t <= 6; t++) { var yy = py(interp(L.pts, x0 + (x1 - x0) * ((xa + (xb - xa) * t / 6) - L0) / ((w0 - L0 - R) || 1))); if (yy > y - 13 && yy < y + 5) return false; }
            return true;
          });
        };
        var ly = [T + 26, H - B - 8, (T + H - B) / 2 + 4].filter(clear)[0] || T + 26;
        s += '<line class="cap" x1="' + CX.toFixed(1) + '" x2="' + CX.toFixed(1) + '" y1="' + (T + 16) + '" y2="' + (H - B) + '"/><text class="capl" x="' + (toLeft ? CX - 4 : CX + 4).toFixed(1) + '" y="' + ly.toFixed(1) + '"' + (toLeft ? ' text-anchor="end"' : '') + '>hit cap ≈ ' + fmt(cap, 0) + '%</text>';
      }
    }
    // the lines (this build solid, the pinned row dashed) and the measured weights (dots with their ±)
    var ends = [];
    lines.forEach(function (L) {
      if (L.pts) {
        s += '<polyline fill="none" stroke="' + col + '" stroke-width="' + (L.dash ? 1.4 : 2.2) + '"' + (L.dash ? ' stroke-dasharray="5 3" opacity=".85"' : '') + ' stroke-linejoin="round" points="' +
          L.pts.map(function (p) { return px(p[0]).toFixed(1) + ',' + py(p[1]).toFixed(1); }).join(' ') + '"/>';
        ends.push([py(L.pts[L.pts.length - 1][1]), L.b.short]);
      }
      if (L.m && L.m.x >= x0 - 1e-9 && L.m.x <= x1 + 1e-9) {
        var mx = px(L.m.x).toFixed(1), my = py(L.m.y);
        if (L.m.e) s += '<line class="err" x1="' + mx + '" x2="' + mx + '" y1="' + py(L.m.y + L.m.e).toFixed(1) + '" y2="' + py(L.m.y - L.m.e).toFixed(1) + '" style="stroke:' + col + '"/>';
        s += '<circle cx="' + mx + '" cy="' + my.toFixed(1) + '" r="3.8" fill="' + (L.dash ? 'var(--surface)' : col) + '" stroke="' + (L.dash ? col : 'var(--surface)') + '" stroke-width="1.6"><title>' +
          esc(L.b.short + ': ' + valFmt(L.m.y) + (L.m.e ? ' ± ' + valFmt(L.m.e) : '') + ' measured at its gear (' + raceName(L.m.race) + ')') + '</title></circle>';
        if (!L.pts) ends.push([my, L.b.short]);
      }
    });
    // end labels: 12 px apart, kept above the x axis and its tick labels
    ends.sort(function (a, c) { return a[0] - c[0]; });
    for (i = 1; i < ends.length; i++) if (ends[i][0] - ends[i - 1][0] < 12) ends[i][0] = ends[i - 1][0] + 12;
    var yMax = H - B - 6;
    for (i = ends.length - 1; i >= 0; i--) { var lim = i === ends.length - 1 ? yMax : ends[i + 1][0] - 12; if (ends[i][0] > lim) ends[i][0] = lim; }
    if (anyCurve) ends.forEach(function (e) { s += '<text class="endl" x="' + (w0 - R + 5) + '" y="' + (Math.max(T + 4, e[0]) + 3.5).toFixed(1) + '" style="fill:' + col + '">' + esc(e[1].length > 12 ? e[1].slice(0, 11) + '…' : e[1]) + '</text>'; });
    // the crosshair and its tip
    var tip = '';
    if (anyCurve && W.hover != null) {
      var hv = Math.max(x0, Math.min(x1, W.hover)), HX = px(hv);
      s += '<line class="xh" x1="' + HX.toFixed(1) + '" x2="' + HX.toFixed(1) + '" y1="' + T + '" y2="' + (H - B) + '"/>';
      var trs = '';
      lines.forEach(function (L) {
        if (!L.pts) return;
        var yv = interp(L.pts, hv);
        s += '<circle cx="' + HX.toFixed(1) + '" cy="' + py(yv).toFixed(1) + '" r="3" fill="var(--surface)" stroke="' + col + '" stroke-width="2"/>';
        trs += '<div class="tr"><i style="background:' + col + (L.dash ? ';opacity:.6' : '') + '"></i><span>' + esc(L.b.short) + '</span><b>' + valFmt(yv) + '</b></div>';
      });
      tip = '<div class="dxtip" style="' + (HX > w0 * .6 ? 'right:' + (w0 - HX + 10).toFixed(0) : 'left:' + (HX + 10).toFixed(0)) + 'px"><div class="th">' + esc(WS[k][0]) + ' ' + xFmt(cs, Math.round(hv * 10) / 10) +
        (Math.abs(hv - gx) < 1e-6 ? ' <span class="meta">(yours)</span>' : '') + '</div>' + trs + '<div class="tf">' + esc(unitLabel(k)) + '</div></div>';
    }
    s += '</svg>';
    // without a curve: a line under the chart (never over it, so the dot stays in sight)
    var hint = anyCurve ? '' : '<p class="dxw-hint">The dot is the weight Sim! measured at your gear. Draw the curve to see how it changes as you add or take away ' + esc(cs.name) + '.</p>';
    box.innerHTML = s + tip + hint;
    box.dataset.l = L0; box.dataset.r = R; box.dataset.w = w0; box.dataset.x0 = x0; box.dataset.x1 = x1; box.dataset.curve = anyCurve ? '1' : '';
  }
  function chartBusy() { var b = $('chRun'); return !!(A.running || A.quickRunning || (b && b.disabled)); }
  // the settings a drawn chart belongs to (taken when it is drawn): a later change marks the curve as old
  var chartSeen = null, chartSnap = null;
  function snap() { try { return A.snapshot(); } catch (e) { return null; } }
  function noteChart() { var C = statChart(); if (C && C !== chartSeen) { chartSeen = C; chartSnap = snap(); } }
  function chartOld() { var C = statChart(); return !!(C && C === chartSeen && chartSnap != null && chartSnap !== snap()); }
  // the builds "every build on the sheet" draws: app.js runChart's order (the DPS each build is listed with), best first
  function chartOrder() {
    var by = A.runByRace(), my = A.myRace;
    var listed = function (o) { if (!o) return null; if (my) return o[my] != null ? o[my] : null; var m = null; Object.keys(o).forEach(function (k) { if (m == null || o[k] > m) m = o[k]; }); return m; };
    return (WL.BUILDS || []).slice().sort(function (a, z) { return (listed(by[z.key]) || 0) - (listed(by[a.key]) || 0); }).map(function (b) { return b.key; });
  }
  function renderRunLine() {
    var el = q('weights', 'run'), note = q('weights', 'note'); if (!el) return;
    var cs = chStat(W.stat), key = W.key, cv = key && curveOf(key, cs.k), C = statChart();
    var n = Math.min((A.cfg.fight || {}).iterations || 400, 400), pts = cs.pts.length + (cs.pts.indexOf(+((A.cfg.gear || {})[cs.k]) || 0) < 0 ? 1 : 0);
    var busy = chartBusy(), msg = $('chMsg') ? $('chMsg').textContent : '';
    var top = key ? chartOrder().slice(0, chMax()) : [], alone = key && top.indexOf(key) < 0;
    var lacks = !busy && key && !cv && C && C.kind === 'stat' && C.st && C.st.k === cs.k;      // a chart for this stat without this build
    el.innerHTML = '<button type="button" class="xs' + (cv ? '' : ' primary') + '" data-dx="draw"' + (busy || !key ? ' disabled' : '') +
      ' title="Simulates ' + (alone ? 'this build' : 'every build on the sheet (the best ' + chMax() + ')') + ' at each point of the ' + esc(cs.axis) + ' range (Charts › DPS by a stat), with your current settings">' + (cv ? 'Draw it again' : 'Draw the curve') + '</button>' +
      '<span class="meta" data-dx="status">' + esc(busy && msg ? msg : cv ? 'From Charts › DPS by a stat: ' + fmt(cv.xs.length) + ' points × ' + fmt(cv.n) + ' fights, the same fights at every point.' +
        (chartOld() ? ' Your settings changed since it was drawn: draw it again for new numbers.' : '') :
        (lacks ? 'The last DPS by a stat chart for ' + cs.name + ' does not hold ' + shortOf(key) + '. ' : '') +
        fmt(pts) + ' points × ' + fmt(n) + ' fights ' + (alone ? 'for this build alone (it is not among the best ' + chMax() + ' builds the chart draws together)' : 'for each build') + ' (Charts › DPS by a stat).') + '</span>';
    var ck = W.cmp && key ? wCmpKey(key) : null, cmpMiss = ck && cv && !curveOf(ck, cs.k);
    note.innerHTML = 'x: ' + esc(cs.axis) + ', over the same range as DPS by a stat. The dashed line is your gear; the dot is the weight Sim! measured there' +
      (W.unit === 'sp' ? ' (1 spell power = the build\'s own DPS weight of spell power)' : '') + '. ' +
      (cv ? (W.unit === 'tot' ? 'The line is the build\'s DPS at each point.' : 'The line is the DPS one more point adds there, from the chart\'s points on each side.') + ' Hover the chart for the value at any point.' :
        C && C.kind === 'stat' && C.st && C.st.k !== cs.k ? 'The last DPS by a stat chart was drawn for ' + esc(C.st.name) + '.' : '') +
      (cmpMiss ? ' ' + esc(shortOf(ck)) + ' is not in that chart: it holds the best ' + chMax() + ' builds, or only the build you look at when that one is not among them.' : '');
  }
  function drawCurve() {
    if (chartBusy() || !W.key) return;
    var k = $('chKind'), st = $('chStat'), bl = $('chBuild'), run = $('chRun'); if (!k || !st || !bl || !run) return;
    if (k.value !== 'stat') { k.value = 'stat'; k.dispatchEvent(new Event('change', { bubbles: true })); }
    // "every build on the sheet" draws the best eight: a build outside them is drawn alone (never a run that leaves it out)
    var pick = chartOrder().slice(0, chMax()).indexOf(W.key) < 0 ? W.key : '';
    if (pick && !has(bl, pick)) A.chOptions();
    if (pick && !has(bl, pick)) pick = '';
    st.value = W.stat; bl.value = pick;
    st.dispatchEvent(new Event('change', { bubbles: true })); bl.dispatchEvent(new Event('change', { bubbles: true }));
    run.click();
    renderRunLine();
  }

  // =====================================================================================================================
  // Upgrades
  // =====================================================================================================================
  var followed = null;                       // the selection "Value for" last followed
  function followValFor(r) {
    var vs = $('gbValFor'); if (!r || !vs) return;
    var id = A.id(r); if (id === followed) return;
    var key = r.build.key, ok = Array.prototype.some.call(vs.options, function (o) { return o.value === key; });
    if (!ok || vs.disabled) return;        // no stat weights for it (yet): try again after the next run
    followed = id;
    if (vs.value === key) return;
    vs.value = key; vs.dispatchEvent(new Event('change', { bubbles: true }));   // app.js: gbValKey, the Pre-BiS list shown, renderGear()
  }
  function renderUpgrades(r) {
    r = r || selRow();
    followValFor(r);
    var vs = $('gbValFor'), f = q('upgrades', 'for'), b = vs && !vs.disabled ? buildOf(vs.value) : null;
    if (f) f.innerHTML = b ? 'Valued for <b>' + esc(b.short) + '</b>' + (r && r.build.key !== b.key ? ' (' + esc(r.build.short) + ' has no stat weights yet: it follows the row you select once it has)' : ', the build selected in the ranking') +
      '. "Value for" in the Gear tab changes it.' : 'The upgrades are valued with a build\'s stat weights: press Sim! first.';
    var of = q('upgrades', 'optfor'); if (of) of.textContent = b ? b.short : 'the "Value for" build';
    quietOpen($('gbNext'));
  }
  // renderNext's markup in M's compact look: "By slot" goes into a fold (its open state kept between redraws)
  var bySlotOpen = false;
  function foldBySlot() {
    var body = $('gbNextBody'); if (!body || !body.closest('.dx')) return;
    var hs = body.querySelectorAll(':scope > h4'), grid = body.querySelector(':scope > .ngslots');
    if (!grid) return;
    var h = Array.prototype.filter.call(hs, function (x) { return x.nextElementSibling === grid; })[0];
    var d = document.createElement('details'); d.className = 'dxu-slots'; d.open = bySlotOpen;
    var s = document.createElement('summary'); s.textContent = h ? h.textContent : 'By slot';
    d.appendChild(s); grid.parentNode.insertBefore(d, grid); d.appendChild(grid); if (h) h.parentNode.removeChild(h);
    d.addEventListener('toggle', function () { bySlotOpen = d.open; });
  }

  // =====================================================================================================================
  // Compare
  // =====================================================================================================================
  var lastAB = '';
  function has(s, v) { return !!s && Array.prototype.some.call(s.options, function (o) { return o.value === v; }); }
  function sigOf(P) { return P[0] + '|' + P[1] + '|' + (colRace[P[0]] || 'best') + '|' + (colRace[P[1]] || 'best'); }
  // A and B follow the first two pins (and their races) whenever those change. app.js's compare is drawn again only when
  // A, B or a race really changed (it is a big block).
  function syncAB() {
    var P = pinKeys(); if (P.length < 2) { lastAB = ''; return; }
    var sig = sigOf(P); if (sig === lastAB) return;
    var a = $('cmpA'), b = $('cmpB'); if (!has(a, P[0]) || !has(b, P[1])) return;
    lastAB = sig;
    if (a.value !== P[0] || b.value !== P[1]) { a.value = P[0]; b.value = P[1]; A.renderCompareOptions(); }   // new race lists; draws when open
    var ar = $('cmpAR'), br = $('cmpBR'), was = ar.value + '|' + br.value;
    if (has(ar, colRace[P[0]] || 'best')) ar.value = colRace[P[0]] || 'best';
    if (has(br, colRace[P[1]] || 'best')) br.value = colRace[P[1]] || 'best';
    if (ar.value + '|' + br.value !== was && isOpen($('compare'))) A.renderCompare();
  }
  function cmpLabelCount() { return pinKeys().length; }   // "Compare n/4" (the dock reads count() on every update)
  // With two or more pins the classic A / B compare is a fold under the pinned tables (closed unless the user opened it or
  // app.js opened it: Compare with another build); with fewer it is the tab itself, kept open.
  var cmpWanted = false, cmpMode = '';
  function renderCompareTab() {
    var P = pinKeys(), many = P.length >= 2, head = q('compare', 'head'), rot = q('compare', 'rot'), swap = q('compare', 'swap'), cmp = $('compare');
    head.innerHTML = many ? 'Same fights for every pinned build · differences against <span class="tg tA">A</span> · pin or unpin rows in the ranking (up to 4) · a race per column'
      : 'Pin two to four rows in the ranking to see them side by side here. Below: any two builds, A and B, in detail.';
    rot.hidden = swap.hidden = !many;
    var mode = many ? 'fold' : 'open';
    BOX.compare.classList.toggle('dxc-folds', many);
    if (cmpMode && mode !== cmpMode && many && !cmpWanted) nativeClose(cmp);    // a second pin: the pinned tables take over
    cmpMode = mode;
    var sum = q('compare', 'cmpsum'); if (sum) sum.textContent = many ? 'any two builds, A and B, in detail: the verdict, races and every number' : '';
    renderPinned(P);
    abNote(P);
    if (!many || cmpWanted) quietOpen(cmp);
  }
  // the classic part's A and B when they are not the first two pins (Compare with another build, or picked by hand)
  function abNote(P) {
    var el = q('compare', 'abnote'); if (!el) return;
    P = P || pinKeys();
    var a = $('cmpA').value, b = $('cmpB').value, off = P.length >= 2 && (a !== P[0] || b !== P[1]);
    el.hidden = !off;
    if (off) el.innerHTML = 'In the A / B compare below, A is <b>' + esc(shortOf(a)) + '</b> and B is <b>' + esc(shortOf(b)) + '</b>: not the pinned A and B. ' +
      '<button type="button" class="link" data-dx="abpins">Use the pinned A and B</button>';
  }
  function partOf(r) {                       // DPS from the pet and the casts per minute of your own spells
    var d = r.avgDuration || (r.firstFight && r.firstFight.duration) || 1, pet = 0, tot = 0, casts = 0;
    Object.keys(r.bySpell || {}).forEach(function (k) {
      var x = r.bySpell[k], bk = (/^x\d:(\w+)$/.exec(k) || [0, k])[1]; tot += x.dmg;
      if (bk.indexOf('pet:') === 0) pet += x.dmg; else if (bk !== 'touchOfTheGrave' && bk.indexOf('item:') !== 0) casts += x.casts || 0;
    });
    return { petPct: tot ? 100 * pet / tot : 0, cpm: casts / d * 60, d: d, tot: tot };
  }
  var PETN = { imp: 'Imp', succubus: 'Succubus', felhunter: 'Felhunter', voidwalker: 'Voidwalker' };
  // ---- per pinned row, from app.js's own parts (kept per row object: a new run makes new rows) ----
  var CACHE = typeof WeakMap === 'function' ? new WeakMap() : null;
  function cached(r, name, make) {
    var c = CACHE && CACHE.get(r);
    if (!c || c.rc !== A.runCfg) { c = { rc: A.runCfg }; if (CACHE) CACHE.set(r, c); }
    if (!(name in c)) { try { c[name] = make(); } catch (e) { N.note('dock-extra:' + name, e); c[name] = null; } }
    return c[name];
  }
  // the build's priority as simulated: app.js's shownRotation (the rotation with the precast and Bane of Havoc lines; not
  // the racial, Amplify Curse and Life Tap notes of the details) in app.js's words (actLabel): [{ html, key }], key = its
  // words. Each line's icon with its help text: app.js's actIcon / actionTip when the bridge offers them (hooks/p4.md 9),
  // else the icon of the same line in the details' "Rotation priority" list.
  function prioOf(r) {
    return cached(r, 'prio', function () {
      var b = r.build, own = typeof A.actIcon === 'function' && typeof A.actionTip === 'function', ico = null;
      var iconOf = function (a, lab) {
        if (own) return A.icon(A.actIcon(a, b), lab, '', A.actionTip(a, b));
        if (!ico) {
          ico = {};
          var f = frag(A.detailParts(r).T.build || ''), ol = null;
          Array.prototype.some.call(f.querySelectorAll('h2'), function (h) { if (/^Rotation priority/.test(h.textContent)) { ol = h.parentNode.querySelector('ol.prio'); return true; } return false; });
          if (ol) Array.prototype.forEach.call(ol.children, function (li) {
            var c = li.cloneNode(true), img = c.querySelector('img'); Array.prototype.forEach.call(c.querySelectorAll('.meta'), function (m) { m.remove(); });
            ico[c.textContent.replace(/\s+/g, ' ').trim()] = img ? img.outerHTML : '';
          });
        }
        return ico[lab] || '';
      };
      return A.shownRotation(b, A.runCfg).map(function (a) {
        var lab = String(A.actLabel(a, b)).replace(/\s+/g, ' ').trim(), ic = iconOf(a, lab);
        return { html: (ic ? ic + ' ' : '') + esc(lab), key: lab };
      });
    });
  }
  // the buff and debuff uptimes as app.js's uptimeBlock lists them: [{ grp, label (icon + name), key (name), w (bar %), v (text) }].
  // Read from uptimeBlock(r), not from auraKeys / auraName: the group (boss / extra targets / you) and the icon are not in
  // the bridge (auraInfo), and the on-use trinket's name comes from this row's own fight (uptimeBlock sets it first; in
  // Pre-BiS list mode each build wears its own trinkets).
  function upOf(r) {
    return cached(r, 'up', function () {
      var f = frag(A.uptimeBlock(r)), box = f.querySelector('.uptime'), out = [], grp = '', cur = null;
      if (box) Array.prototype.forEach.call(box.children, function (el) {
        if (el.classList.contains('uhead')) grp = el.textContent.trim();
        else if (el.classList.contains('ulabel')) { cur = { grp: grp, label: el.innerHTML, key: el.textContent.trim(), w: 0, v: '' }; out.push(cur); }
        else if (el.classList.contains('ubar') && cur) { var i = el.querySelector('span'); cur.w = i ? parseFloat(i.style.width) || 0 : 0; }
        else if (el.classList.contains('n') && cur) cur.v = el.textContent.trim();
      });
      return out;
    });
  }
  var pinSig = '', treesOpen = false;
  function renderPinned(P) {
    var box = q('compare', 'pinned'); if (!box) return;
    if (P.length < 2) { box.innerHTML = ''; box.hidden = true; pinSig = ''; return; }
    box.hidden = false;
    var C = P.map(function (k, i) { var rv = colRace[k] || 'best', r = raceRow(k, rv); return { k: k, i: i, t: TAGS[i], r: r, rv: rv, p: partOf(r) }; });
    var sig = [C.map(function (c) { var w = A.weights[c.k]; return A.id(c.r) + ':' + c.rv + ':' + c.r.dps + ':' + c.r.dpsErr + ':' + (w ? w.w.sp + '/' + w.race : '-'); }).join(','),
      A.best(), A.results.length, treesOpen, listMode()].join('|');
    if (sig === pinSig && box.firstChild && C.every(function (c) { return CACHE && CACHE.get(c.r) && CACHE.get(c.r).rc === A.runCfg; })) return;   // nothing changed: keep the drawn tables (and the race lists' focus)
    pinSig = sig;
    var a = C[0], top = A.best(), n = C.length;
    var tg = function (c) { return '<span class="tg t' + c.t + '">' + c.t + '</span>'; };
    var th = C.map(function (c) { return '<th class="n">' + tg(c) + '</th>'; }).join('');
    var head = '<tr class="dxc-head"><td></td>' + C.map(function (c) {
      return '<td class="n"><div class="dxc-name">' + tg(c) + '<b title="' + esc(c.r.build.name || c.r.build.short) + '">' + esc(c.r.build.short) + '</b></div>' +
        '<select data-dxrace="' + esc(c.k) + '" aria-label="Race of ' + esc(c.r.build.short) + '">' + raceOptions(c.k, c.rv) + '</select></td>';
    }).join('') + '</tr>';
    var big = '<tr><td class="meta">DPS</td>' + C.map(function (c) { return '<td class="n"><span class="dxbig">' + fmt(c.r.dps, 1) + '<small>± ' + fmt(c.r.dpsErr, 1) + '</small></span></td>'; }).join('') + '</tr>';
    var dcell = function (v, va, d, good, j) {
      if (v == null || !isFinite(v)) return '<td class="n meta">–</td>';
      var df = va != null ? v - va : 0, zero = Math.abs(+df.toFixed(d)) === 0;
      return '<td class="n">' + fmt(v, d) + (j && va != null ? ' <span class="dxdd ' + (zero ? 'meta' : df * good > 0 ? 'd-good' : 'd-bad') + '">' + (zero ? '=' : sg(df, d)) + '</span>' : '') + '</td>';
    };
    var row = function (nm, f, d, good, title) {
      var va = f(a);
      return '<tr><td' + (title ? ' title="' + esc(title) + '"' : '') + '>' + nm + '</td>' + C.map(function (c, j) { return dcell(f(c), va, d, good, j); }).join('') + '</tr>';
    };
    var txt = function (nm, f) { return '<tr><td>' + nm + '</td>' + C.map(function (c) { return '<td class="n dxc-txt">' + f(c) + '</td>'; }).join('') + '</tr>'; };
    var g2 = function (cls, x, y) { return '<div class="dxc-g2' + (cls ? ' ' + cls : '') + '">' + x + y + '</div>'; };
    // ---- Numbers ----
    var num = '<div class="box dxc-num"><h3>Numbers <span class="meta">side by side · differences against A</span></h3><div class="dxc-scroll"><table class="dt dxc-t"><tbody>' + head + big +
      row('vs #1', function (c) { return top > 0 ? c.r.dps - top : null; }, 1, 1, 'DPS behind the best build in the ranking') +
      row('Median fight', function (c) { return c.r.dpsMedian; }, 1, 1) + row('Lowest fight', function (c) { return c.r.dpsMin; }, 0, 1) + row('Highest fight', function (c) { return c.r.dpsMax; }, 0, 1) +
      row('Before execute', function (c) { return c.r.dpsPre; }, 1, 1, 'DPS above the execute line (boss health)') + row('Execute', function (c) { return c.r.dpsExec; }, 1, 1, 'DPS in the execute phase') +
      row('Threat / s', function (c) { return c.r.tps; }, 0, -1) + row('Casts / min', function (c) { return c.p.cpm; }, 1, 1, 'Casts of your own spells per minute') +
      row('Life Taps', function (c) { return c.r.lifeTaps; }, 1, -1, 'Life Taps per fight') + row('Pet share %', function (c) { return c.p.petPct; }, 1, 1, 'Share of the damage done by the pet') +
      txt('Talents', function (c) { return '<span class="dxsplit">' + A.split(c.r.build) + '</span>'; }) +
      txt('Pet · sacrificed', function (c) { return esc((PETN[c.r.build.pet] || 'none') + ' · ' + (PETN[c.r.build.sacrifice] || '–')); }) +
      txt('Weapon stone', function (c) { var sk = WL.stoneKey ? WL.stoneKey(c.r.build, A.runCfg) : null; return esc(sk && WL.OILS && WL.OILS[sk] ? WL.OILS[sk].name : '–'); }) +
      '</tbody></table></div></div>';
    // ---- Damage by spell: the 12 biggest sources of any of them, one bar per build ----
    var src = {}; C.forEach(function (c) { Object.keys(c.r.bySpell || {}).forEach(function (k) { if (c.r.bySpell[k].dmg > 0) src[k] = 1; }); });
    var dpsOf = function (c, k) { var x = c.r.bySpell[k]; return x ? x.dmg / c.p.d : 0; };
    var rowsS = Object.keys(src).map(function (k) { return [k, C.map(function (c) { return dpsOf(c, k); })]; })
      .sort(function (x, y) { return Math.max.apply(null, y[1]) - Math.max.apply(null, x[1]); }).slice(0, 12);
    var mx = rowsS.reduce(function (m, x) { return Math.max(m, Math.max.apply(null, x[1])); }, 1e-9);
    var bars = function (vals, max) { return '<div class="dxbar">' + vals.map(function (v, j) { return '<i style="width:' + (v ? Math.max(1, Math.min(100, 100 * v / max)) : 0).toFixed(1) + '%;background:' + TCOL[j] + '"></i>'; }).join('') + '</div>'; };
    var legend = '<div class="dxlg">' + C.map(function (c) { return '<span><i style="background:' + TCOL[c.i] + '"></i>' + c.t + ' ' + esc(c.r.build.short) + '</span>'; }).join('') + '</div>';
    var dmg = '<div class="box dxc-dmg"><h3>Damage by spell <span class="meta">DPS · one bar per build</span></h3><div class="dxc-scroll"><table class="dt dxc-t"><tbody>' + rowsS.map(function (x) {
      var k = x[0], nm = A.spellName(k);
      return '<tr><td class="dxc-sp"><span class="dxsw" style="background:' + A.colorOf(k) + '"></span>' + esc(nm) + '</td><td class="dxc-barc">' + bars(x[1], mx) + '</td>' +
        x[1].map(function (v) { return '<td class="n dxc-s">' + (v ? fmt(v, 1) : '–') + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>' + legend + '</div>';
    // ---- Stat weights (SP each is worth, as the ranking's weights) and the talents that differ ----
    var STATS = A.STATS || [];
    var wrow = STATS.map(function (s) {
      var wa = A.weights[a.k];
      var cell = function (c, j) {
        var w = A.weights[c.k]; if (!w || w.w[s.k] == null) return '<td class="n meta">–</td>';
        var v = s.k === 'sp' ? w.w.sp : w.w[s.k] / w.w.sp, va = wa && wa.w[s.k] != null ? (s.k === 'sp' ? wa.w.sp : wa.w[s.k] / wa.w.sp) : null;
        var d = s.k === 'sp' ? 3 : s.k === 'int' || s.k === 'pierce' ? 2 : 1;
        return '<td class="n">' + v.toFixed(d) + (j && va != null && Math.abs(v - va) > Math.pow(10, -d) / 2 ? '<span class="' + (v > va ? 'd-good' : 'd-bad') + ' dxc-ar">' + (v > va ? '▲' : '▼') + '</span>' : '') + '</td>';
      };
      return '<tr><td><span style="color:var(' + s.c + ')">' + esc((WS[s.k] || [s.unit])[0]) + '</span> <span class="meta">' + (s.k === 'sp' ? 'DPS per 1' : PCT[s.k] ? 'SP per 1%' : 'SP per 1') + '</span></td>' + C.map(cell).join('') + '</tr>';
    }).join('');
    var diffT = (WL.TALENTS || []).filter(function (t) { var v = {}; C.forEach(function (c) { v[c.r.build.talents[t.key] || 0] = 1; }); return Object.keys(v).length > 1; });
    var wts = '<div class="box"><h3>Stat weights <span class="meta">SP each is worth · ▲▼ against A</span></h3><table class="dt dxc-t"><thead><tr><th></th>' + th + '</tr></thead><tbody>' + wrow + '</tbody></table></div>';
    var tal = '<div class="box"><h3>Talents that differ <span class="meta">' + diffT.length + ' of ' + (WL.TALENTS || []).length + '</span></h3>' + (diffT.length ? '<table class="dt dxc-t"><thead><tr><th>Talent</th>' + th + '</tr></thead><tbody>' +
      diffT.slice(0, 12).map(function (t) {
        return '<tr><td><span class="dxsw" style="background:rgb(var(--tr-' + t.tree + '))"></span>' + esc(t.name) + '</td>' + C.map(function (c) { var v = c.r.build.talents[t.key] || 0; return '<td class="n">' + (v ? v + '/' + t.ranks : '·') + '</td>'; }).join('') + '</tr>';
      }).join('') + (diffT.length > 12 ? '<tr><td class="meta" colspan="' + (n + 1) + '">+' + (diffT.length - 12) + ' more: the full talent trees are further down</td></tr>' : '') + '</tbody></table>' : '<p class="meta">Same talents.</p>') + '</div>';
    // ---- Stats used in the fight (app.js renderCompare's list, one column per build) ----
    var pctOf = function (m) { return (m - 1) * 100; };
    var stl = [['Intellect', function (s) { return s.int; }, 0], ['Spirit', function (s) { return s.spi; }, 0], ['Stamina', function (s) { return s.sta; }, 0], ['Maximum mana', function (s) { return s.maxMana; }, 0],
      ['Spell power', function (s) { return s.sp; }, 0], ['Shadow spell power', function (s) { return s.sp + ((s.schoolSp || {}).shadow || 0); }, 0, 1], ['Fire spell power', function (s) { return s.sp + ((s.schoolSp || {}).fire || 0); }, 0, 1],
      ['Hit chance %', function (s) { return s.hitPct; }, 1], ['Crit % (every spell)', function (s) { return s.critPct; }, 2], ['Haste %', function (s) { return s.hastePct; }, 1, 1],
      ['Spell Pierce', function (s) { return s.pierce; }, 0, 1], ['Spell Penetration', function (s) { return s.spellPen; }, 0, 1],
      ['Shadow damage % (auras)', function (s) { return pctOf((s.mult || {}).shadow || 1); }, 1, 1], ['Fire damage % (auras)', function (s) { return pctOf((s.mult || {}).fire || 1); }, 1, 1],
      ['All damage % (auras)', function (s) { return pctOf((s.mult || {}).all || 1); }, 1, 1]];
    var stats = '<div class="box"><h3>Stats used in the fight</h3><div class="dxc-scroll"><table class="dt dxc-t"><thead><tr><th></th>' + th + '</tr></thead><tbody>' +
      stl.filter(function (s) { return !s[3] || C.some(function (c) { var v = s[1](c.r.stats || {}); return v && Math.abs(v) > 1e-9; }); }).map(function (s) {
        var va = s[1](a.r.stats || {});
        return '<tr><td class="dxc-txt">' + s[0] + '</td>' + C.map(function (c, j) { return dcell(s[1](c.r.stats || {}), va, s[2], 1, j); }).join('') + '</tr>';   // labels may wrap (four pins)
      }).join('') + '</tbody></table></div><p class="note">' + (listMode() ? 'Same buffs and consumables for all; each build wears its own gear list, so the gear differs too. The other differences come from talents, race, pet and weapon stone.'
      : 'Same gear, buffs and consumables for all: the differences come from talents, race, pet and weapon stone.') + '</p></div>';
    // ---- Where the time goes: seconds per fight on each spell (cast, channel or GCD), Life Tap, idle ----
    var tk = {}; C.forEach(function (c) { Object.keys(c.r.bySpell || {}).forEach(function (k) { if (c.r.bySpell[k].castTime > 0.05 && k.indexOf('pet:') !== 0) tk[k] = 1; }); });
    var trow = Object.keys(tk).map(function (k) { return { name: A.spellName(k), k: k, v: C.map(function (c) { var x = c.r.bySpell[k]; return x && x.castTime ? x.castTime : 0; }) }; });
    trow.push({ name: 'Life Tap', k: 'lifeTap', v: C.map(function (c) { return ((c.r.mana || {}).tapTimePct || 0) / 100 * c.p.d; }) });
    trow = trow.filter(function (x) { return x.v.some(function (v) { return v > 0.05; }); }).sort(function (x, y) { return Math.max.apply(null, y.v) - Math.max.apply(null, x.v); });
    if (C.some(function (c) { return ((c.r.mana || {}).idleSecAvg || 0) > 0.05; })) trow.push({ name: 'Idle (moving, waiting)', v: C.map(function (c) { return (c.r.mana || {}).idleSecAvg || 0; }) });
    var maxT = trow.reduce(function (m, x) { return Math.max(m, Math.max.apply(null, x.v)); }, 1e-9);
    var time = '<div class="box"><h3>Where the time goes <span class="meta">seconds per fight</span></h3><div class="dxc-scroll"><table class="dt dxc-t"><thead><tr><th>Spent on</th><th>' + C.map(function (c) { return c.t; }).join(' / ') + '</th>' + th + '</tr></thead><tbody>' +
      trow.map(function (x) {
        return '<tr><td class="dxc-sp">' + (x.k ? '<span class="dxsw" style="background:' + A.colorOf(x.k) + '"></span>' + A.icon(A.iconKeyOf(x.k), x.name) + ' ' : '') + esc(x.name) + '</td><td class="dxc-barc">' + bars(x.v, maxT) + '</td>' +
          x.v.map(function (v) { return '<td class="n">' + (v > 0.05 ? fmt(v, 1) : '–') + '</td>'; }).join('') + '</tr>';
      }).join('') + '<tr><td><b>Fight length</b></td><td></td>' + C.map(function (c) { return '<td class="n">' + fmt(c.p.d, 1) + '</td>'; }).join('') + '</tr></tbody></table></div>' +
      '<p class="note">Cast time, channel time, or the global cooldown for instants. DoTs count the time to cast them, not how long they tick.</p></div>';
    // ---- Buff & debuff uptime (app.js's uptime list of each build, one bar per build) ----
    var GORD = { 'On the boss': 0, 'On the extra targets': 1, 'On you': 2 }, ups = C.map(function (c) { return upOf(c.r) || []; }), keys = [], seen = {};
    ups.forEach(function (L) { L.forEach(function (x) { if (!seen[x.key]) { seen[x.key] = x; keys.push(x.key); } }); });
    keys.sort(function (x, y) { var gx = GORD[seen[x].grp], gy = GORD[seen[y].grp]; gx = gx == null ? 3 : gx; gy = gy == null ? 3 : gy; return gx - gy || keys.indexOf(x) - keys.indexOf(y); });
    var grp = '', upr = keys.map(function (k) {
      var x = seen[k], vals = ups.map(function (L) { return L.filter(function (y) { return y.key === k; })[0] || null; });
      var hd = x.grp !== grp ? '<tr class="dxc-grp"><td colspan="' + (n + 2) + '">' + esc(x.grp) + '</td></tr>' : ''; grp = x.grp;
      return hd + '<tr><td class="dxc-sp dxc-ul">' + x.label + '</td><td class="dxc-barc">' + bars(vals.map(function (y) { return y ? y.w : 0; }), 100) + '</td>' +
        vals.map(function (y) { return '<td class="n">' + (y ? esc(y.v) : '–') + '</td>'; }).join('') + '</tr>';
    }).join('');
    var up = '<div class="box"><h3>Buff &amp; debuff uptime <span class="meta">average of all fights</span></h3>' + (keys.length ? '<div class="dxc-scroll"><table class="dt dxc-t"><thead><tr><th></th><th></th>' + th + '</tr></thead><tbody>' + upr + '</tbody></table></div>'
      : '<p class="meta">Nothing tracked for these builds.</p>') + '</div>';
    // ---- Priority (as each build's details list it; highlighted = only in that build) ----
    var pr = C.map(function (c) { return prioOf(c.r) || []; });
    var prio = '<div class="box"><h3>Priority <span class="meta">highlighted = only in that build</span></h3><div class="dxc-n" style="--n:' + n + ';--n2:' + Math.min(n, 2) + '">' + C.map(function (c, j) {
      return '<div>' + tg(c) + ' <b>' + esc(c.r.build.short) + '</b><ol class="prio dxc-rot">' + pr[j].map(function (x) {
        var only = pr.every(function (L, i) { return i === j || !L.some(function (y) { return y.key === x.key; }); });
        return '<li' + (only ? ' class="only"' : '') + ' title="' + esc(x.key) + '"><span class="dxc-li">' + x.html + '</span></li>';
      }).join('') + '</ol></div>';
    }).join('') + '</div></div>';
    // ---- DPS over the fights (app.js's histogram of each build) ----
    var hist = '<div class="box dxc-hist"><h3>DPS over ' + fmt(a.r.iterations) + ' fights <span class="meta">each build</span></h3><div class="dxc-n" style="--n:' + Math.min(n, 2) + ';--n2:' + Math.min(n, 2) + '">' + C.map(function (c) {
      return '<div>' + tg(c) + ' <b>' + esc(c.r.build.short) + '</b> <span class="meta">' + esc(A.isBase(c.r) ? 'no race' : raceName(c.r.race)) + '</span>' + (A.histBlock(c.r) || '').replace(/<h2>[\s\S]*?<\/h2>/, '') + '</div>';
    }).join('') + '</div></div>';
    // ---- the full talent trees (drawn when the fold is open) ----
    var trees = '<div class="box"><details class="dxc-trees"' + (treesOpen ? ' open' : '') + '><summary>Full talent trees of ' + (n === 2 ? 'both builds' : 'every pinned build') + '</summary>' +
      (treesOpen ? C.map(function (c) { return '<div class="dxc-tree treebox">' + tg(c) + ' <b>' + esc(c.r.build.short) + '</b> <span class="dxsplit">' + A.split(c.r.build) + '</span>' + A.treesHtml(c.r.build) + '</div>'; }).join('') : '') + '</details></div>';
    box.innerHTML = g2('dxc-wide' + (n > 2 ? ' dxc-many' : '') + (n > 3 ? ' dxc-four' : ''), num, dmg) + g2('', wts, tal) + g2('', stats, time) + g2(n > 3 ? 'dxc-one' : '', up, prio) + hist + trees;   // four pins: uptime and priority each full width
  }
  function rotateA() {
    var all = Object.keys(A.pins || {}), P = pinKeys(); if (P.length < 2) return;
    var first = all[0]; setPinOrder(all.slice(1).concat([first]));
    syncAB(); A.render();
    N.toast('A is now ' + shortOf(pinKeys()[0]));
  }
  function swapPins() {                      // M: A and B change places (the pins, so the tray letters and the columns follow)
    var P = pinKeys(); if (P.length < 2) return;
    var ra = colRace[P[0]], rb = colRace[P[1]]; colRace[P[0]] = rb; colRace[P[1]] = ra;
    setPinOrder([P[1], P[0]]);
    syncAB(); A.render();
  }
  // the classic compare's section titles: a trailing "(…)" note shown as M's small grey note (the words stay)
  function tidyCompare() {
    var out = $('cmpOut'); if (!out || !out.closest('.dx')) return;
    Array.prototype.forEach.call(out.querySelectorAll('.cmpgrid > div > h2'), function (h) {
      if (h.querySelector('.dxh')) return;
      var last = h.lastChild; if (!last || last.nodeType !== 3) return;
      var m = /^([\s\S]*?)\s*\(([^()]+)\)\s*$/.exec(last.nodeValue); if (!m) return;
      last.nodeValue = m[1];
      var sp = document.createElement('span'); sp.className = 'meta dxh'; sp.textContent = m[2]; h.appendChild(sp);
    });
  }

  // ---------- the tab boxes ----------
  // The dock calls render(r, host) when the tab is shown (again) or the shown row / the results change; in between (pins,
  // races, the chart, a run's settings) a shown box redraws itself on 'render' / 'select'. Both go through one queue: the
  // redraw waits for the end of the current task (a microtask, after the dock's own update), and a render(r, host) of the
  // dock in that time makes it unneeded.
  var due = {}, DRAW = {};
  function later(name) {
    if (due[name]) return; due[name] = true;
    Promise.resolve().then(function () { if (!due[name]) return; due[name] = false; if (visible(BOX[name])) DRAW[name](null); });
  }
  function show(name, host) {
    var el = BOX[name]; if (!el) return;
    due[name] = false;
    if (host && host.nodeType === 1 && el.parentNode !== host) host.appendChild(el);
    el.hidden = false; el.setAttribute('data-dx-in', '1');
  }
  var WEIGHTS_DEF = { label: 'Stat weights', icon: IC.weights, order: 60, enabled: function () { return true; },
    render: function (r, host) { show('weights', host); renderWeights(r); } };
  var UPGRADES_DEF = { label: 'Upgrades', icon: IC.upgrades, order: 70, enabled: function () { return true; },
    render: function (r, host) { show('upgrades', host); renderUpgrades(r); } };
  var COMPARE_DEF = { label: 'Compare', icon: IC.compare, order: 80, enabled: function () { return true; },
    title: 'The pinned rows side by side (up to 4), and any two builds, A and B, in detail',
    count: function () { return (A ? cmpLabelCount() : 0) + '/4'; },
    // the dock's title row while this tab is open (the dock's renderWho draws it): A vs B (C, D)
    head: function () {
      var P = A ? pinKeys() : []; if (P.length < 2) return null;
      return P.length === 2 ? '<span class="tg tA">A</span> <b>' + esc(shortOf(P[0])) + '</b> <span class="meta">vs</span> <span class="tg tB">B</span> <b>' + esc(shortOf(P[1])) + '</b>'
        : P.map(function (k, i) { return '<span class="tg t' + TAGS[i] + '">' + TAGS[i] + '</span>'; }).join(' ') + ' <b>' + P.length + ' builds</b>';
    },
    render: function (r, host) { show('compare', host); renderCompareTab(); } };

  // a tab box that is no longer shown: its <details> closes (quietly), so app.js opening it again reveals the tab
  var roPending = false;
  function onResize() {
    if (roPending) return; roPending = true;
    requestAnimationFrame(function () {
      roPending = false;
      if (!visible(BOX.compare)) nativeClose($('compare'));
      if (!visible(BOX.upgrades)) nativeClose($('gbNext'));
      var c = q('weights', 'chart');
      if (visible(c) && +c.dataset.w !== Math.max(300, c.clientWidth)) drawChart();
    });
  }
  // in the dock its summary is a title: the box stays open while its tab is shown (#compare: unless it is a fold, with
  // two or more pins)
  function keepOpen(d) {
    var s = d && d.querySelector(':scope > summary'); if (!s) return;
    s.addEventListener('click', function (e) { if (d.closest('.dx[data-dx-in]') && !d.closest('.dxc-folds')) e.preventDefault(); });
  }

  N.module('dock-extra', {
    init: function (api) {
      A = api;
      BOX = { weights: $('dxWeights'), upgrades: $('dxUpgrades'), compare: $('dxCompare') };
      Object.keys(BOX).forEach(function (k) { if (BOX[k]) BOX[k].hidden = true; });   // shown by the dock's render (or the fallback in ready)
      N.dockTab('weights', WEIGHTS_DEF);
      N.dockTab('upgrades', UPGRADES_DEF);
      N.dockTab('compare', COMPARE_DEF);
      DRAW = { weights: renderWeights, upgrades: renderUpgrades, compare: renderCompareTab };
      // A / B follow the pins; a shown box is redrawn (once, see later())
      N.on('render', function () {
        syncAB();
        Object.keys(BOX).forEach(function (k) { if (visible(BOX[k])) later(k); });
      });
      N.on('select', function () {
        W.hover = null;
        if (visible(BOX.weights)) later('weights');
        if (visible(BOX.upgrades)) later('upgrades');
      });
      N.on('after:renderChart', function () { noteChart(); if (visible(BOX.weights)) later('weights'); });   // a new curve (or the hit cap in "Next best")
      N.on('after:showStale', function () { if (visible(BOX.weights)) later('weights'); });   // a setting changed: the drawn curve is marked as old
      N.on('after:renderGear', function () { if (visible(BOX.upgrades)) later('upgrades'); });  // "Value for" changed
      N.on('after:renderNext', foldBySlot);
      N.on('after:renderCompareOptions', function () { syncAB(); });
      N.on('after:renderCompare', function () { tidyCompare(); if (visible(BOX.compare)) abNote(); });
    },
    ready: function (api) {
      A = api;
      keepOpen($('compare')); keepOpen($('gbNext'));
      // clicks: the Stat weights controls, Rotate A, the race per column, Best combination, the pinned row's curve
      BOX.weights.addEventListener('click', function (e) {
        var t = e.target, b;
        if ((b = t.closest('[data-wstat]'))) { W.stat = b.getAttribute('data-wstat'); W.hover = null; renderWeights(null); return; }
        if ((b = t.closest('[data-wunit]')) && !b.disabled) { W.unit = b.getAttribute('data-wunit'); W.hover = null; renderWeights(null); return; }
        if ((b = t.closest('[data-wcmp]')) && !b.disabled) { W.cmp = b.getAttribute('data-wcmp') === '1'; renderWeights(null); return; }
        if ((b = t.closest('[data-dx="draw"]')) && !b.disabled) { drawCurve(); return; }
        if (t.closest('[data-pawn]') || t.closest('summary')) return;   // app.js copies the Pawn scale; the notes fold
        if ((b = t.closest('tr[data-wsel]'))) { var mr = A.mainRow(b.getAttribute('data-wsel')); if (mr) N.select(A.id(mr)); }
      });
      var chart = q('weights', 'chart'), hoverRaf = 0;
      chart.addEventListener('mousemove', function (e) {
        if (!chart.dataset.curve) return;
        var rc = chart.getBoundingClientRect(), w0 = +chart.dataset.w, l = +chart.dataset.l, r = +chart.dataset.r, x0 = +chart.dataset.x0, x1 = +chart.dataset.x1;
        var x = (e.clientX - rc.left) * (w0 / (rc.width || w0)), v = x0 + (x1 - x0) * (x - l) / ((w0 - l - r) || 1);
        W.hover = x < l - 4 || x > w0 - r + 4 ? null : Math.max(x0, Math.min(x1, v));
        if (!hoverRaf) hoverRaf = requestAnimationFrame(function () { hoverRaf = 0; drawChart(); });
      });
      chart.addEventListener('mouseleave', function () { if (W.hover == null) return; W.hover = null; drawChart(); });
      BOX.compare.addEventListener('click', function (e) {
        var t = e.target;
        if (t.closest('[data-dx="rot"]')) { rotateA(); return; }
        if (t.closest('[data-dx="swap"]')) { swapPins(); return; }
        if (t.closest('[data-dx="abpins"]')) { lastAB = ''; syncAB(); abNote(); return; }
      });
      BOX.compare.addEventListener('toggle', function (e) {           // capture: toggle does not bubble
        var d = e.target;
        if (d === $('compare') && visible(BOX.compare) && BOX.compare.classList.contains('dxc-folds')) cmpWanted = isOpen(d);
        if (d.classList && d.classList.contains('dxc-trees')) { var was = treesOpen; treesOpen = d.open; if (treesOpen && !was) { pinSig = ''; renderPinned(pinKeys()); } }
      }, true);
      BOX.compare.addEventListener('change', function (e) {
        var s = e.target.closest && e.target.closest('select[data-dxrace]'); if (!s) return;
        var k = s.getAttribute('data-dxrace'); colRace[k] = s.value;
        var P = pinKeys(), side = P[0] === k ? 'A' : P[1] === k ? 'B' : null;
        // A or B: its classic race list follows, and app.js's compare below is drawn for that race
        if (side && $('cmp' + side).value === k) { var rs = $('cmp' + side + 'R'); if (has(rs, s.value) && rs.value !== s.value) { rs.value = s.value; if (isOpen($('compare'))) A.renderCompare(); } }
        renderCompareTab();
      });
      ['A', 'B'].forEach(function (side, i) {                       // the classic race lists: the pinned columns follow them
        var rs = $('cmp' + side + 'R'); if (!rs) return;
        rs.addEventListener('change', function () { var P = pinKeys(); if (P.length >= 2 && $('cmp' + side).value === P[i]) { colRace[P[i]] = rs.value; if (visible(BOX.compare)) renderPinned(P); } });
      });
      ['cmpA', 'cmpB'].forEach(function (id) { var s = $(id); if (s) s.addEventListener('change', function () { if (visible(BOX.compare)) abNote(); }); });
      // the classic ⇄ (after app.js swapped the lists): when A and B are the first two pins, they swap places there too (as in M)
      document.addEventListener('click', function (e) {
        if (!(e.target.closest && e.target.closest('#cmpSwap'))) return;
        var P = pinKeys(); if (P.length < 2) return;
        if ($('cmpA').value === P[1] && $('cmpB').value === P[0]) {
          var ra = colRace[P[0]], rb = colRace[P[1]]; colRace[P[0]] = rb; colRace[P[1]] = ra;
          setPinOrder([P[1], P[0]]);
          A.render();                                                   // the ranking's tags; syncAB finds A / B already set
        } else if (visible(BOX.compare)) abNote();
      });
      q('upgrades', 'opt').addEventListener('click', function () { N.reveal('gbOpt', { block: 'start', flash: true }); });
      // the chart's progress line follows app.js's chart message while a curve is drawn
      var cm = $('chMsg');
      if (cm && window.MutationObserver) new MutationObserver(function () {
        var st = q('weights', 'status'); if (st && visible(st)) { if (chartBusy()) st.textContent = cm.textContent; var d = q('weights', 'draw'); if (d) d.disabled = chartBusy(); }
      }).observe(cm, { childList: true, characterData: true, subtree: true });
      if (window.ResizeObserver) { var ro = new ResizeObserver(onResize); Object.keys(BOX).forEach(function (k) { ro.observe(BOX[k]); }); ro.observe(q('weights', 'chart')); }
      // no dock tab bar (the dock is not there): the boxes stay in the page, one under the other, as on the classic page
      setTimeout(function () {
        if (document.querySelector('#dockbar [role=tab], #dockbar button')) return;
        Object.keys(BOX).forEach(function (k) { if (BOX[k] && !BOX[k].hasAttribute('data-dx-in')) BOX[k].hidden = false; });
      }, 0);
      syncAB();
    },
  });
})();
