// app/new/header.js (P1): the header, the Sim bar, the Builds toolbar, the step strip and the keys of new.html (layout M).
// Markup: app/new/html/10-header.html, 20-toolbar.html; look: app/new/header.css. Runs on the real page through WL.APP (api)
// and WL.NEWUI (core.js); nothing here keeps a copy of app.js's state.
//  - Sim bar: overrides renderSimStatus and renderStatbar. app.js's own function runs first (Sim! / Stop text, title and
//    class, #addRunBtn, everything it sets), then M's look is painted over #simStatus / #statbar:
//    status = Simulating (progress bar, how far, time left, best so far) | Up to date | Settings changed - Sim! to update,
//    the since-pop button ("N changes not simmed" from NEWUI.get('diff'); "since the run before" after a run), the last run
//    (time, best build, the run's fight); chips = the stats of the selected row (NEWUI.sel; none = the top row) as it was
//    simmed, with its gear. Emits 'runDone' ({ at, changed }) when a run ends (running true -> false).
//    The since-pop after a run: "Show ▲▼ in the table" = the table's rank moves (class .nomv on #app; header.css hides
//    them) and P2's DPS change under each number; NEWUI.store('showDelta') (false = off, default on), emits 'showDelta'.
//  - Toolbar: #quickMsg also shows as a toast; #refBar gets M's button look (after:renderRefBar); "Codes & batch" shows the
//    column's Codes & batch view; Keys = popover 'keys'; the since-pop = popover 'since'. "Builds ↑" (#simToTop): in M's
//    frame the window and the list go back to their tops (app.js's own scroll would push the frame up).
//  - Step strip: Start from (#nFrom copies #edFrom's list, names first; a mouse pick loads it with #edLoadFrom, then step 1;
//    with the keyboard: Enter loads; a changed draft it replaced can be put back with #nFromUndo), Import from the armory
//    (data-armopen, app.js), steps 1-7 + Sim with live values (api.ed, #t_race, the quick setup, api.cfg), a click =
//    NEWUI.focusStep(n). Updated after edStart / renderEditor / renderQuickOut / renderPts / renderSetupBar / initSettings,
//    on 'render', 'step', 'view', every change in the page and while the build's name is typed (one update per frame).
//  - Keys: S Sim! / Stop, 1-7 steps, Up / Down the row selection, P pin, V compare the pins, C charts, D fold the analytics,
//    F fold the column, ? this list (Esc: core closes popovers). Quiet inside fields, with Ctrl / Alt / Cmd, while a dialog
//    or the tour is open, and Up / Down inside lists that use them (tabs, sliders, drag rows, .gblist, .nglist); a held key
//    acts once (Up / Down repeat). Keys that show something in the frame bring the frame back to the top first (frameTop);
//    the scroll itself is core's (reveal / focusStep keep the frame). D / F: NEWUI.get('foldDock') (P3) / ('foldColumn') (P5).
(function () {
  'use strict';
  if (!(window.WL && WL.NEWUI)) return;
  var N = WL.NEWUI, A = null;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fmt = function (x, d) { return (x == null || !isFinite(x)) ? '–' : Number(x).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var pct = function (x) { var s = fmt(x, 1); return s.replace(/\.0$/, ''); };   // 4.0 -> "4", 13.19 -> "13.2"
  var clock = function (d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  // what this module remembers (only its own things: run times, the settings of the run before, the strip's place, the
  // "Show ▲▼ in the table" box, Start from's keyboard state and the build it replaced)
  var S = { running: false, idleRunCfg: null, startSig: '', startCfg: null, beforeSnap: null, beforeAt: '', prevSnap: null, prevAt: '',
    runAt: '', step: null, seen: {}, stripQ: 0, stripBuilt: false, sinceSeen: true, popNew: false, fromMode: null, fromPending: false, undo: null, undoT: 0, loading: false };

  function raceName(k) { return (WL.RACES && WL.RACES[k] || {}).name || String(k); }
  function buildOf(key) { return (WL.BUILDS || []).filter(function (b) { return b.key === key; })[0] || null; }
  function snapOf(c) { try { return c ? WL.settingsSnapshot(c) : null; } catch (e) { return null; } }
  function resSig() { return (A.results || []).map(function (r) { return r.build.key + '|' + r.race + '=' + r.dps; }).join(','); }
  function gridMode() { var a = $('app'); return !!a && getComputedStyle(a).display === 'grid'; }
  function phone() { return !!(window.matchMedia && matchMedia('(max-width: 760px)').matches); }
  function typing(t) { return !!(t && t.closest && t.closest('input, select, textarea, [contenteditable]:not([contenteditable="false"])')); }
  // M's frame (1101 px and up: #app fills the window, the Charts below it) never moves: only the list, the dock and the
  // column scroll. core's reveal() / focusStep() keep it in place when their scroll moved the window; a key or a strip step
  // that shows something in the frame also brings the frame back first when the user is down at the Charts (even when the
  // target would already be in sight there).
  function frameTop() {
    var a = $('app'); if (!a || !gridMode()) return;
    var top = Math.max(0, Math.round(a.getBoundingClientRect().top + window.scrollY));
    if (window.scrollY !== top) window.scrollTo(window.scrollX, top);
  }
  function toTop() {                                                   // "Builds ↑" in the frame: the frame and the list at their tops
    window.scrollTo({ top: 0, behavior: 'smooth' });
    var bp = $('buildPanel'); if (bp && bp.scrollTop) bp.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- the run: start / end, its time, the settings of the run before ----------
  function trackRun() {
    var on = !!A.running;
    if (on && !S.running) {                                            // a run started (app.js replaced runCfg already)
      S.startSig = resSig(); S.startCfg = A.runCfg;
      S.beforeSnap = S.startSig && S.idleRunCfg && S.idleRunCfg !== A.runCfg ? snapOf(S.idleRunCfg) : null;
      S.beforeAt = S.runAt;
    }
    var ended = !on && S.running, changed = false;
    if (ended) {
      changed = resSig() !== S.startSig;
      if (changed) {
        S.runAt = clock(new Date());                                     // "Show ▲▼ in the table" stays as set (kept)
        if (S.beforeSnap && A.runCfg === S.startCfg) { S.prevSnap = S.beforeSnap; S.prevAt = S.beforeAt; }   // a full run with other settings
      }
    }
    if (!on) S.idleRunCfg = A.runCfg;
    S.running = on;
    return ended ? { at: S.runAt, changed: changed } : null;
  }
  function fightText(c) {
    var f = (c && c.fight) || {}, v = WL.durVarText ? WL.durVarText(f) : '', t = f.targets || 1;
    var pre = WL.PRECAST_SPELLS && WL.PRECAST_SPELLS.indexOf(f.precast) >= 0 ? ((WL.SPELLS[f.precast] || {}).name || f.precast) + ' precast' : '';
    return [f.duration + ' s' + (v ? ' ' + v : ''), t > 1 ? t + ' targets' : '', pre, fmt(f.iterations) + ' fights'].filter(Boolean).join(' · ');
  }
  function gearShort(c) { return c && c.gearMode === 'p1Bis' ? 'Phase 1 BiS' : c && c.gearMode === 'maxBis' ? 'Max Pre-BiS' : c && c.gearMode === 'preBis' ? 'Realistic Pre-BiS' : 'your gear'; }   // round 334: + Phase 1 BiS
  function gearLong(c) {
    if (c && (c.gearMode === 'p1Bis' || c.gearMode === 'preBis' || c.gearMode === 'maxBis')) return gearShort(c) + ' gear: each build in its own list';
    var g = (c && c.gear) || {};
    return 'Your own gear: ' + fmt(g.sp) + ' spell power, ' + pct(g.hitPct) + '% hit, ' + pct(g.critPct) + '% crit (the sheet)';
  }

  // ---------- the since-pop: what is not simmed yet, or what changed since the run before ----------
  function diffNow() { var d = N.get('diff'); return Array.isArray(d) ? d : []; }
  function diffPrev() {
    if (!S.prevSnap) return [];
    var d = N.get('diff', S.prevSnap, snapOf(A.runCfg));
    return Array.isArray(d) ? d : [];
  }
  function chgList(L) {
    return '<div class="chg">' + L.map(function (c) {
      return '<span>' + esc(c.label || c.key) + '</span><span>' + esc(c.was) + '<span class="ar" aria-hidden="true">→</span><b>' + esc(c.now) + '</b></span>';
    }).join('') + '</div>';
  }
  // the since feature is new (M's "new" tag): in the Sim bar until its pop was opened once (wfs.new.sinceSeen), in the pop
  // while that first pop is open
  function newTag(on) { return on ? '<span class="new">new</span>' : ''; }
  function popHead(title, meta) {
    return '<div class="ph"><b>' + esc(title) + '</b>' + newTag(S.popNew) + (meta ? '<span class="meta">' + esc(meta) + '</span>' : '') +
      '<button type="button" class="ghost xs x" data-pop="since" aria-label="Close">✕</button></div>';
  }
  function moves() { try { return A.rankMoves() || {}; } catch (e) { return {}; } }
  function showMv() { return N.store('showDelta') !== false; }        // "Show ▲▼ in the table": stored, default on
  function applyMv() { var a = $('app'); if (a) a.classList.toggle('nomv', !showMv()); }   // header.css hides the table's rank ▲▼ (and its note)
  function setMv(on) { N.store('showDelta', on ? null : false); applyMv(); N.emit('showDelta', !!on); }   // P2 redraws the DPS ▲▼
  function movesBlock() {
    var M = moves();
    var keys = Object.keys(M); if (!keys.length) return '';
    var avg = keys.reduce(function (a, k) { return a + (M[k].now / M[k].prev - 1); }, 0) / keys.length * 100;
    var big = keys.filter(function (k) { return M[k].by; }).sort(function (a, b) { return Math.abs(M[b].by) - Math.abs(M[a].by); })[0];
    var b = big && buildOf(big), n = big ? Math.abs(M[big].by) : 0;
    return '<div class="chg chg2"><span>Average change</span><span class="n">' + (avg >= 0 ? '+' : '') + avg.toFixed(2) + '% DPS</span>' +
      (big ? '<span>Biggest mover</span><span>' + esc(b ? b.short : big) + ' <span class="mv ' + (M[big].by > 0 ? 'up' : 'down') + '">' + (M[big].by > 0 ? '▲' : '▼') + n + '</span> place' + (n === 1 ? '' : 's') + '</span>'
        : '<span>Order</span><span>unchanged</span>') + '</div>';
  }
  function renderSince(el) {
    if (!el || !A) return;
    var h;
    if (!S.sinceSeen) {
      S.sinceSeen = true; S.popNew = true; N.store('sinceSeen', 1);
      Array.prototype.forEach.call(document.querySelectorAll('#simStatus .new'), function (x) { x.parentNode.removeChild(x); });
    }
    if (A.dirty) {
      var L = diffNow();
      h = popHead('Not simmed yet', 'the table still shows the last run') + (L.length ? chgList(L) : '<p class="note">Your settings differ from the run in the table.</p>') +
        '<div class="foot"><button type="button" class="primary sm" data-proxy="runBtn">Sim! <kbd>S</kbd></button>' +
        '<button type="button" class="sm" data-nact="discard" title="Puts every setting back the way it was for the run in the table">Discard the changes</button></div>';
    } else if (S.prevSnap) {
      var P = diffPrev(), hasMv = Object.keys(moves()).length > 0 || !!A.prevRun;
      h = popHead('Since the run before', (S.prevAt || 'the built-in results') + ' → ' + (S.runAt || 'now')) +
        (P.length ? chgList(P) : '') + movesBlock() +
        '<div class="foot">' + (hasMv ? '<label class="c" title="Before the rank: the places each build gained or lost since the run before. Under each DPS: the DPS it gained or lost (off: the ± error there again)"><input type="checkbox" data-nmv' + (showMv() ? ' checked' : '') + '> Show ▲▼ in the table</label>' : '') +
        '<span class="grow"></span><button type="button" class="sm" data-nact="backprev" title="Puts back the settings of the run before (then Sim! to see it again)">Back to the previous settings</button></div>';
    } else h = popHead('Up to date', '') + '<p class="note">The table shows the run of your current settings.</p>';
    el.innerHTML = h;
  }
  function sinceBtn(text, title) {
    return '<button type="button" class="since" data-pop="since" aria-expanded="' + (N.pop() === 'since') + '" title="' + esc(title) + '">' + esc(text) + '</button>';
  }

  // ---------- the Sim bar ----------
  function paintStatus() {
    var box = $('simStatus'), bar = $('simBar'); if (!box || !A) return;
    var ev = trackRun(), res = A.results || [], P = A.simProg, h;
    if (A.running && P) {
      var f = P.total ? Math.min(1, P.done / P.total) : 0, el = (performance.now() - P.t0) / 1000;
      var left = P.done >= Math.max(3, P.total / 10) && P.total > P.done ? el * (P.total - P.done) / P.done : 0;   // as app.js: no guess from the first few
      h = '<span class="st">Simulating…</span>' +
        '<span class="simprog" role="progressbar" aria-label="' + esc(P.label) + '" aria-valuemin="0" aria-valuemax="' + P.total + '" aria-valuenow="' + P.done + '"><i style="width:' + (100 * f).toFixed(1) + '%"></i></span>' +
        '<span>' + esc(P.label) + ' ' + P.done + ' / ' + P.total + (left > 0.5 ? ' · about ' + Math.ceil(left) + ' s left' : '') + '</span>' +
        (P.best ? '<span class="last"><b>' + fmt(P.best, 1) + '</b> DPS <span class="meta">best so far</span></span>' : '');
    } else {
      var top = res.length ? A.cmpBuilds()[0] : null;
      if (!top) h = '<span class="meta">No results yet — press Sim!</span>';
      else {
        var st, tag = newTag(!S.sinceSeen);
        if (A.dirty) {
          var L = diffNow();
          st = '<span class="st warn"' + (L.length ? ' title="Sim! to update the table">Settings changed' : '>Settings changed — Sim! to update') + '</span>' +   // M: the button says what
            (L.length ? sinceBtn(L.length + ' change' + (L.length === 1 ? '' : 's') + ' not simmed ▾', 'What you changed since the run in the table') + tag + '<span class="tsl">the table shows the last run</span>' : '');
        } else {
          var mv = Object.keys(moves()).length;
          var D = S.prevSnap ? diffPrev() : [];
          st = '<span class="st ok">Up to date</span>' + (S.prevSnap && (D.length || mv)
            ? sinceBtn(D.length ? D.length + ' change' + (D.length === 1 ? '' : 's') + ' since the run before ▾' : 'Since the run before ▾', 'What changed since the run before, and what it did to the ranking') + tag : '');
        }
        // the run's time; the rows that come with the page have none: "Built-in results"
        var built = !S.runAt && A.isShipped(), lbl = S.runAt ? 'Last run ' + S.runAt : built ? 'Built-in results' : 'Last run';
        h = st + '<span class="last"' + (built ? ' title="The results that come with the page, simmed with the default settings"' : '') + '>' + lbl +
          ' · best <b>' + fmt(top.dps, 1) + '</b> ' + esc(top.build.short) + ' <span class="meta">(' + esc(raceName(top.race)) + ')</span></span>' +
          '<span class="fight" title="' + esc(gearLong(A.runCfg)) + '">' + esc(fightText(A.runCfg)) + '</span>';
      }
    }
    box.innerHTML = h;
    applyMv();
    if (bar) bar.classList.toggle('running', !!A.running);
    if (N.pop() === 'since') { if (A.running) N.pop('since', false); else renderSince($('sincePop')); }
    if (ev) N.emit('runDone', ev);
  }

  // the stat chips of the selected row (NEWUI.sel; none: the top row of the table), as it was simmed
  var TALENT_NAMES = null;
  function talentNames() {
    if (!TALENT_NAMES) { TALENT_NAMES = {}; (WL.TALENTS || []).forEach(function (t) { TALENT_NAMES[t.name] = 1; }); }
    return TALENT_NAMES;
  }
  function selRow() {
    var res = A.results || [], s = N.sel, i, r = null;
    if (!res.length) return null;
    if (s) for (i = 0; i < res.length; i++) if (A.id(res[i]) === s) { r = res[i]; break; }
    if (!r) { var v = A.rowsForView(); r = v && v[0]; }
    return r || res[0];
  }
  function srcOf(st, key) {
    return (st.breakdown || []).filter(function (x) { return x.stat === key; }).map(function (x) {
      return String(x.source).replace(/ \[A\d+\]/g, '') + ' ' + (x.value > 0 ? '+' : '') + fmt(x.value, Math.abs(x.value) < 10 && x.value % 1 ? 1 : 0);
    }).join(' · ');
  }
  function chip(c, v, l, t) { return '<span class="chip" style="--c:var(' + c + ')"' + (t ? ' title="' + esc(t) + '"' : '') + '><b>' + v + '</b><span>' + l + '</span></span>'; }
  function mainSchool(r) {
    var s = { shadow: 0, fire: 0 };
    Object.keys(r.bySpell || {}).forEach(function (k) { var sp = WL.SPELLS && WL.SPELLS[k]; if (sp && s[sp.school] != null) s[sp.school] += r.bySpell[k].dmg || 0; });
    return s.fire > s.shadow ? 'fire' : 'shadow';
  }
  function paintChips() {
    var el = $('statbar'); if (!el || !A) return;
    var r = selRow(), st = r && r.stats;
    if (!st) { el.innerHTML = '<span class="for">' + esc(gearShort(A.runCfg)) + '</span>'; return; }
    var T = talentNames(), base = 0, tal = 0;
    (st.breakdown || []).forEach(function (x) { if (x.stat !== 'hitPct') return; if (/^Base/.test(x.source)) base += x.value; else if (T[x.source]) tal += x.value; });
    var hit = st.hitPct - base - tal, sch = mainSchool(r), ssp = (st.schoolSp || {})[sch] || 0;
    el.innerHTML = '<span class="for" title="' + esc(r.build.short + ' with ' + (A.isBase(r) ? 'no race' : raceName(r.race)) + ' · ' + gearLong(A.runCfg)) + '">' +
        esc(r.build.short) + ' · ' + esc(raceName(r.race)) + '<span class="gw"> · ' + esc(gearShort(A.runCfg)) + '</span></span>' +
      chip('--c-sp', fmt(st.sp), 'SP', 'Spell power ' + fmt(st.sp) + (srcOf(st, 'sp') ? ': ' + srcOf(st, 'sp') : '')) +
      (ssp ? chip('--c-sp', '+' + fmt(ssp), sch === 'fire' ? 'Fire' : 'Shadow', (sch === 'fire' ? 'Fire' : 'Shadow') + ' spell power on top: ' + fmt(st.sp + ssp) + ' in all') : '') +
      chip('--c-hit', pct(hit) + '%', 'Hit', 'Hit from gear and buffs. Hit chance against the boss: ' + pct(st.hitPct) + '%' + (srcOf(st, 'hitPct') ? ' (' + srcOf(st, 'hitPct') + ')' : '')) +
      chip('--c-crit', pct(st.critPct) + '%', 'Crit', 'Crit before talents' + (srcOf(st, 'critPct') ? ': ' + srcOf(st, 'critPct') : '')) +
      chip('--c-haste', pct(st.hastePct) + '%', 'Haste', 'Haste' + (srcOf(st, 'hastePct') ? ': ' + srcOf(st, 'hastePct') : '')) +
      chip('--c-int', fmt(st.int), 'Int', 'Intellect' + (srcOf(st, 'int') ? ': ' + srcOf(st, 'int') : '')) +
      chip('--muted', fmt(st.spi), 'Spi', 'Spirit' + (srcOf(st, 'spi') ? ': ' + srcOf(st, 'spi') : '')) +
      chip('--muted', (st.maxMana / 1000).toFixed(1) + 'k', 'Mana', 'Maximum mana ' + fmt(st.maxMana));
  }

  // ---------- the toolbar ----------
  function styleRefBar() {                                             // M's look: one button, "Clear ref · 21:42" (the date line folds into it)
    ['refSet', 'refClear'].forEach(function (k) { var b = $(k); if (b) { b.classList.remove('resetbtn'); b.classList.add('ghost', 'sm'); } });
    var c = $('refClear'), ref = A && A.refRun;
    if (!c || !ref) return;
    var m = c.parentNode.querySelector('.meta'), d = new Date(ref.at), now = new Date();
    var when = d.toDateString() === now.toDateString() ? clock(d) : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + clock(d);
    c.textContent = 'Clear ref · ' + when;
    c.setAttribute('aria-label', 'Clear the reference run of ' + (m ? m.textContent.replace(/^Reference:\s*/, '') : when));
    if (m && m.title && c.title.indexOf(m.title) < 0) c.title += ' · ' + m.title;      // the run's label (on index.html: the date's tooltip)
    if (m) m.hidden = true;
  }
  function syncIo() { var b = $('nIoBtn'); if (b) b.setAttribute('aria-expanded', String(N.view() === 'io')); }
  function keysNew() { var n = $('nKeysNew'); if (n) n.hidden = !!N.store('keysSeen'); }
  var KEYS = [['S', 'Sim! (Stop while it runs)'], ['1 – 7', 'a step: the column shows it'], ['↑ ↓', 'move the row selection'], ['P', 'pin / unpin the selected row'],
    ['V', 'compare the pinned rows'], ['C', 'Charts: all builds side by side'], ['D', 'fold / open the analytics'], ['F', 'fold / open the character column'],
    ['Esc', 'close a popup'], ['?', 'this list']];
  function renderKeys(el) {
    if (!el) return;
    el.innerHTML = '<div class="ph"><b>Keyboard</b><span class="new">new</span><button type="button" class="ghost xs x" data-pop="keys" aria-label="Close">✕</button></div><div class="keys">' +
      KEYS.map(function (k) { return '<span>' + k[0].split(' ').map(function (x) { return x === '–' ? '–' : '<kbd>' + esc(x) + '</kbd>'; }).join(' ') + '</span><span>' + esc(k[1]) + '</span>'; }).join('') +
      '</div><span class="meta">Off while you type in a field, and while a dialog or the tour is open.</span>';
    N.store('keysSeen', 1); keysNew();
  }

  // ---------- the step strip ----------
  var STEPT = { 1: 'Race', 2: 'Build', 3: 'Talents', 4: 'Rotation & spell ranks', 5: 'Gear', 6: 'Buffs & consumables', 7: 'Fight', 8: 'Sim your build' };
  var STEPH = { 1: 'the race of the Stats panel', 2: 'name, pet, weapon stone, codes', 3: 'the talent points of your build', 4: 'the priority, top = checked first',
    5: 'for every build in the ranking', 6: 'for every build in the ranking', 7: 'the fight every build is simmed in', 8: 'your build joins the ranking' };
  var STEPL = { 1: 'Race', 2: 'Build', 3: 'Talents', 4: 'Rotation', 5: 'Gear', 6: 'Buffs', 7: 'Fight', 8: 'Sim' };
  var TAB_STEP = { tab_gear: 5, tab_buffs: 6, tab_cons: 6, tab_fight: 7 };
  function norm(x) { return x == null || (typeof x === 'object' && !Array.isArray(x) && !Object.keys(x).length) || (Array.isArray(x) && !x.length) ? null : x; }
  function talentsOf(b) { var o = {}; Object.keys(b.talents || {}).sort().forEach(function (k) { if (b.talents[k]) o[k] = b.talents[k]; }); return JSON.stringify(o); }
  function rotOf(b) { return JSON.stringify([b.rotation || [], norm(b.timeline), norm(b.rules), norm(b.groups), norm(b.vars), norm(b.actWhen), norm(b.ranks), norm(b.params)]); }
  function kitOf(b) { return JSON.stringify([b.pet || null, b.sacrifice || null, b.oil || null]); }
  function pressed(kind) { var b = document.querySelector('#quickbar button[data-' + kind + '][aria-pressed="true"]'); return b ? b.textContent.trim() : ''; }
  function stepVals() {
    var ed = A.ed || {}, b = ed.b, c = A.cfg || {}, f = c.fight || {}, v = {}, tr = $('t_race'), n, sp = '–';
    v[1] = tr && tr.selectedIndex >= 0 ? tr.options[tr.selectedIndex].text : '–';
    v[2] = b ? b.short : '–';
    try { sp = b ? A.split(b) : '–'; } catch (e) { sp = '–'; }
    v[3] = sp;
    n = b ? (b.rotation || []).length : 0;
    v[4] = b ? n + ' action' + (n === 1 ? '' : 's') + (norm(b.ranks) ? ' · ranks' : '') + (norm(b.timeline) ? ' · timeline' : '') : '–';
    v[5] = pressed('qgear') || '–';
    v[6] = pressed('qside') || 'Your own';
    var t = f.targets || 1; v[7] = f.duration + ' s · ' + t + ' target' + (t > 1 ? 's' : '');
    v[8] = simVal();
    return v;
  }
  function srcBuild() { var ed = A.ed || {}; return ed.editing ? buildOf(ed.editing) : ed.from ? buildOf(ed.from) : null; }
  function simVal() {
    var ed = A.ed || {}, b = ed.b; if (!b) return 'not simmed';
    var src = srcBuild();
    if (src && talentsOf(src) === talentsOf(b) && rotOf(src) === rotOf(b) && kitOf(src) === kitOf(b)) {
      var r = null; try { r = A.mainRow(src.key); } catch (e) { r = null; }
      if (r) return ed.editing ? fmt(r.dps, 1) + ' DPS' : 'est. ' + fmt(r.dps, 1);
    }
    var d = N.get('draft');
    if (d && d.est != null && d.est !== '') return 'est. ' + (typeof d.est === 'number' ? fmt(d.est, 1) : String(d.est));
    return 'not simmed';
  }
  function stepChanged() {
    var ed = A.ed || {}, b = ed.b, src = srcBuild(), o = {};
    if (b && src) { o[2] = kitOf(src) !== kitOf(b); o[3] = talentsOf(src) !== talentsOf(b); o[4] = rotOf(src) !== rotOf(b); }
    diffNow().forEach(function (x) {                                   // settings not simmed yet, by the tab they live in
      var t = String(x.tab || '');
      if (/gear/i.test(t)) o[5] = true; else if (/buff|cons|debuff/i.test(t)) o[6] = true; else if (/fight|pet/i.test(t)) o[7] = true;
    });
    return o;
  }
  function buildStrip() {
    var ol = $('stepStrip'); if (!ol) return;
    var h = '';
    [1, 2, 3, 4, 5, 6, 7].forEach(function (n) {
      if (n === 5) h += '<li class="div" aria-hidden="true" title="Steps 1 – 4: your build. Steps 5 – 7: settings for every build in the ranking"></li>';
      h += '<li><button type="button" data-step="' + n + '" title="' + esc(STEPT[n] + ' (' + STEPH[n] + ', key ' + n + ')') + '"><i>' + n + '</i><span class="sl">' + STEPL[n] + '</span><b></b></button></li>';
    });
    h += '<li class="simstep"><button type="button" data-step="8" title="' + esc(STEPT[8] + ' (' + STEPH[8] + ')') + '"><i aria-hidden="true">▸</i><span class="sl">Sim</span><b></b></button></li>';
    ol.innerHTML = h; S.stripBuilt = true;
  }
  function renderStrip() {
    S.stripQ = 0;
    if (!A || !A.ed) return;
    if (!S.stripBuilt) buildStrip();
    var v = stepVals(), ch = stepChanged();
    Array.prototype.forEach.call(document.querySelectorAll('#stepStrip button[data-step]'), function (b) {
      var n = +b.getAttribute('data-step'), val = b.querySelector('b');
      if (val && val.textContent !== v[n]) {                          // the title carries the whole value (it ends in "…" on a short row)
        val.innerHTML = String(v[n]).split(' ').map(function (w) { return '<span class="w">' + esc(w) + '</span>'; }).join(' ');   // phones wrap between words only ("Pre-BiS" stays whole)
        b.title = STEPT[n] + ': ' + v[n] + ' (' + STEPH[n] + (n <= 7 ? ', key ' + n : '') + ')';
      }
      b.classList.toggle('chg', !!ch[n]);
      b.classList.toggle('seen', !!S.seen[n] && S.step !== n);
      if (S.step === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    syncFrom();
  }
  function queueStrip() { if (!S.stripQ) S.stripQ = requestAnimationFrame(function () { try { renderStrip(); } catch (e) { N.note('header:strip', e); } }); }
  function syncFrom() {                                                // #nFrom = a copy of #edFrom (its list and its value)
    var src = $('edFrom'), dst = $('nFrom'); if (!src || !dst) return;
    var a = Array.prototype.map.call(src.options, function (o) { return o.value + '\u0001' + o.text; }).join('\u0002');
    if (dst.__sig !== a) {                                             // M: the build's name first (the talent split goes behind it, and only
      var nm = function (o) { var b = buildOf(o.value); return b ? b.short + (b.custom ? ' (yours)' : '') : o.text; }, cnt = {};   // when two names are the same)
      Array.prototype.forEach.call(src.options, function (o) { var n = nm(o); cnt[n] = (cnt[n] || 0) + 1; });
      dst.innerHTML = Array.prototype.map.call(src.options, function (o) {
        var b = buildOf(o.value), n = nm(o), sp = ''; try { sp = b ? A.split(b) : ''; } catch (e) { sp = ''; }
        return '<option value="' + esc(o.value) + '" title="' + esc(o.text) + '">' + esc(n + (cnt[n] > 1 && sp ? ' · ' + sp : '')) + '</option>';
      }).join('');
      dst.__sig = a;
    }
    if (dst.value !== src.value && !S.fromPending) dst.value = src.value;
  }
  function step(n) { frameTop(); return N.focusStep(n); }            // a step from the strip or a key; the page frame stays put (only the column scrolls)

  // ---------- Start from: a pick loads it (M) by clicking index.html's Load (#edLoadFrom) ----------
  // Mouse (or a pick in the open list): loads at once. Arrow keys / letters on the closed select only change it (Edge fires
  // 'change' for each one): Enter loads, leaving it puts the old choice back. A draft that differs from its own source
  // build (or has none) is kept: "Undo" next to Start from puts it back (until the next load, or 30 s).
  function draftChanged() {
    var ed = A.ed || {}, b = ed.b; if (!b) return false;
    var src = srcBuild(); if (!src) return true;
    return kitOf(src) !== kitOf(b) || talentsOf(src) !== talentsOf(b) || rotOf(src) !== rotOf(b) || b.short !== (src.custom ? src.short : src.short + ' (copy)');
  }
  function showUndo(on) {
    var u = $('nFromUndo'); if (u) u.hidden = !on;
    clearTimeout(S.undoT); S.undoT = on ? setTimeout(function () { S.undo = null; showUndo(false); }, 30000) : 0;
  }
  function loadFrom() {
    var src = $('edFrom'), go = $('edLoadFrom'), from = $('nFrom'); if (!src || !go || !from || !A.ed) return;
    var ed = A.ed, keep = draftChanged() ? { b: JSON.parse(JSON.stringify(ed.b)), editing: ed.editing, from: ed.from, name: ed.b.short } : null;
    S.fromPending = false;
    S.loading = true; try { src.value = from.value; go.click(); } finally { S.loading = false; }
    step(1);
    S.undo = keep; showUndo(!!keep);
    if (keep) { var b = A.ed.b; N.toast((b ? '"' + b.short + '" loaded. ' : '') + 'Undo (next to Start from) brings back "' + keep.name + '".', 5000); }
  }
  function undoFrom() {                                                // the draft as it was: app.js's own editor state (as edStart sets it)
    var d = S.undo, ed = A.ed; S.undo = null; showUndo(false);
    if (!d || !ed) return;
    ed.b = d.b; ed.editing = d.editing; ed.from = d.from; ed.held = null;
    var ef = $('edFrom'), tl = $('edTlOn'); if (ef) ef.value = d.from || ''; if (tl) tl.checked = !!d.b.timeline;
    A.renderEditor(); syncFrom(); queueStrip();
    N.toast('"' + d.name + '" is back in the editor', 2500);
  }
  function wireFrom() {
    var from = $('nFrom'); if (!from) return;
    from.addEventListener('focus', function () { syncFrom(); S.fromMode = null; });
    from.addEventListener('pointerdown', function () { S.fromMode = 'pointer'; });
    from.addEventListener('keydown', function (e) {
      var k = e.key, ef = $('edFrom');
      if (k === 'Enter') { if (S.fromPending || (ef && from.value !== ef.value)) { e.preventDefault(); loadFrom(); } return; }
      if (e.altKey || k === 'F4' || k === ' ') { S.fromMode = 'open'; return; }   // opens the list: a pick in it is a pick
      if (/^(Arrow|Page)/.test(k) || k === 'Home' || k === 'End' || k.length === 1) S.fromMode = 'keys';
    });
    from.addEventListener('change', function () {
      if (S.fromMode !== 'keys') { loadFrom(); return; }
      S.fromPending = true;
      var o = from.options[from.selectedIndex];
      N.toast('Press Enter to start from ' + (o ? '"' + o.text + '"' : 'it'), 2500);
    });
    from.addEventListener('blur', function () { if (S.fromPending) { S.fromPending = false; syncFrom(); } S.fromMode = null; });
    var u = $('nFromUndo'); if (u) u.addEventListener('click', undoFrom);
  }

  // ---------- keys ----------
  function rowsShown() {
    return Array.prototype.filter.call(document.querySelectorAll('#results tbody tr.row[data-id]'), function (tr) { return tr.getClientRects().length; });
  }
  function moveSel(d) {
    var rows = rowsShown(); if (!rows.length) return false;
    var ids = rows.map(function (tr) { return tr.getAttribute('data-id'); }), i = ids.indexOf(N.sel);
    if (i < 0 && N.sel) i = rows.indexOf(document.querySelector('#results tbody tr.row.sel'));   // a race number is selected: its build's row (P2 marks it .sel)
    var j = i < 0 ? 0 : Math.max(0, Math.min(ids.length - 1, i + d));   // no row selected (or one out of view): the first row
    if (ids[j] === N.sel) return true;
    N.select(ids[j]);
    var tr = rowsShown().filter(function (x) { return x.getAttribute('data-id') === ids[j]; })[0];
    if (tr) N.reveal(tr, { open: false });                             // core's scroll: the list moves, the frame stays
    return true;
  }
  function pinSel() {
    var s = N.sel; if (!s) { N.toast('Select a row first (↑ ↓ or a click)'); return; }
    var tr = rowsShown().filter(function (x) { return x.getAttribute('data-id') === s; })[0], key = s.split('|')[0];
    var b = (tr && tr.querySelector('button[data-pin]')) || Array.prototype.filter.call(document.querySelectorAll('#results button[data-pin]'), function (x) { return x.getAttribute('data-pin') === key; })[0];
    if (b) b.click(); else N.toast('This row has no pin');
  }
  function showKeys() {                                                // the ? key: the sheet hangs under the Keys button, so that must be in sight
    if (N.pop() !== 'keys') {
      if (gridMode()) frameTop();
      else if (!phone()) { var b = $('nKeysBtn'); if (b) b.scrollIntoView({ block: 'nearest' }); }   // phones: the sheet is fixed under the Sim bar
    }
    N.pop('keys');
  }
  function onKey(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (typing(e.target)) return;
    if (document.querySelector('dialog[open]')) return;
    var tc = $('tourCard'); if (tc && !tc.hidden) return;
    var k = e.key, arrows = k === 'ArrowDown' || k === 'ArrowUp';
    if (e.repeat && !arrows) return;                                   // a held key acts once (S would start and stop a run); ↑ ↓ may repeat
    // arrows inside lists that use them (tabs, sliders, drag rows, the gear builder's item list, the Upgrades list): theirs
    if (arrows && e.target && e.target.closest && e.target.closest('[role=tablist], [role=listbox], [role=grid], [role=slider], [role=menu], [draggable="true"], .gblist, .nglist')) return;
    if (k === 's' || k === 'S') { e.preventDefault(); var rb = $('runBtn'); if (rb && !rb.disabled) rb.click(); }
    else if (/^[1-7]$/.test(k)) { e.preventDefault(); step(+k); }
    else if (arrows) { frameTop(); if (moveSel(k === 'ArrowDown' ? 1 : -1)) e.preventDefault(); }
    else if (k === 'p' || k === 'P') { e.preventDefault(); pinSel(); }
    else if (k === 'v' || k === 'V') { e.preventDefault(); if (Object.keys(A.pins || {}).length >= 2) { frameTop(); N.reveal('compare'); } else N.toast('Pin two rows first (P)'); }
    else if (k === 'c' || k === 'C') { e.preventDefault(); N.reveal('charts', { block: 'start' }); }
    else if (k === 'd' || k === 'D') { e.preventDefault(); N.get('foldDock'); }        // P3's provider (dock.js)
    else if (k === 'f' || k === 'F') { e.preventDefault(); N.get('foldColumn'); }      // P5's provider (column.js)
    else if (k === '?') { e.preventDefault(); showKeys(); }
  }

  // ---------- clicks of this area ----------
  function onClick(e) {
    var t = e.target; if (!t || !t.closest) return;
    var a = t.closest('[data-nact]');
    if (a) {
      var act = a.getAttribute('data-nact');
      if (act === 'charts') { e.preventDefault(); N.reveal('charts', { block: 'start' }); }
      else if (act === 'discard') {
        var tabs = {}; diffNow().forEach(function (x) { if (x.tab) tabs[x.tab] = 1; });
        Object.keys(tabs).forEach(function (tb) { N.get('undo', tb); });
        if (A.dirty) A.applySnapshot(snapOf(A.runCfg));
        N.pop(null); N.toast('Back to the settings of the run in the table');
      } else if (act === 'backprev' && S.prevSnap) {
        A.applySnapshot(S.prevSnap); N.pop(null); N.toast('The settings of the run before are back: Sim! to see them again', 3000);
      }
      return;
    }
    // "Builds ↑": app.js's own listener (registered before this one) scrolled #buildPanel to the top of the WINDOW, which pushes
    // M's frame up (header gone, the toolbar under the Sim bar). In the frame: the window and the list back at their tops
    // instead (a new smooth scroll replaces app.js's). One column (1100 px and less): the Builds card under the Sim bar, so
    // the list comes with its toolbar, as on index.html (its toolbar is inside #buildPanel there).
    if (t.closest('#simToTop')) {
      if (gridMode()) toTop();
      else { var tc = document.querySelector('section.topcard'); if (tc) tc.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      return;
    }
    if (t.closest('#nIoBtn')) { if (N.view() === 'io') N.view('char'); else N.reveal('tools'); syncIo(); return; }
    var sb = t.closest('#stepStrip button[data-step]');
    if (sb) { step(+sb.getAttribute('data-step')); return; }
    var tab = t.closest('.tabs [role=tab]');
    if (tab && TAB_STEP[tab.id]) { S.step = TAB_STEP[tab.id]; S.seen[S.step] = 1; queueStrip(); }
  }

  N.module('header', {
    init: function (api) {
      A = api;
      N.override('renderSimStatus', function (orig, args) { var r = orig.apply(null, args); paintStatus(); return r; });
      N.override('renderStatbar', function (orig, args) { var r = orig.apply(null, args); paintChips(); return r; });
      N.on('after:renderRefBar', styleRefBar);
      ['renderSetupBar', 'edStart', 'renderEditor', 'renderQuickOut', 'renderPts', 'initSettings', 'renderTotals', 'showStale'].forEach(function (n) { N.on('after:' + n, queueStrip); });
      N.on('render', function () { paintChips(); queueStrip(); });
      N.on('select', paintChips);
      N.on('step', function (n) { S.step = n; S.seen[n] = 1; queueStrip(); });
      N.on('view', function (v) {
        if (v === 'io') S.step = null;
        else if (v === 'build' && S.step >= 5 && S.step <= 7) S.step = null;
        else if (v === 'char' && S.step != null && (S.step <= 4 || S.step === 8)) { var on = document.querySelector('.tabs [role=tab][aria-selected="true"]'); S.step = on ? TAB_STEP[on.id] || null : null; }
        syncIo(); queueStrip();
      });
      N.on('provide', function (name) { if (name === 'diff' || name === 'draft') { if (A.results) paintStatus(); queueStrip(); } });
      N.on('showDelta', function () {                                   // also from the table's legend ("hide")
        applyMv(); var b = document.querySelector('#sincePop [data-nmv]'); if (b) b.checked = showMv();
      });
      N.on('pop', function (name, prev) { if (prev === 'since' && name !== 'since') S.popNew = false; });
      N.on('after:edStart', function () { if (!S.loading && S.undo) { S.undo = null; showUndo(false); } });   // another build was started in the editor: no Undo to an older one
      N.popover('since', { render: renderSince });
      N.popover('keys', { render: renderKeys });
    },
    ready: function (api) {
      document.addEventListener('click', onClick);
      document.addEventListener('keydown', onKey);
      document.addEventListener('change', function (e) {
        var t = e.target;
        if (t && t.matches && t.matches('#sincePop [data-nmv]')) { setMv(t.checked); return; }
        queueStrip();
      });
      document.addEventListener('input', function (e) { if (e.target && e.target.id === 'edName') queueStrip(); });   // step 2 follows the name as it is typed
      wireFrom();
      var qm = $('quickMsg');                                          // the quick setup's message: a toast too (the line itself is for screen readers)
      if (qm && window.MutationObserver) new MutationObserver(function () { var s = qm.textContent.trim(); if (s) N.toast(s, 4500); }).observe(qm, { childList: true, characterData: true, subtree: true });
      var bar = $('simBar');                                           // the sticky Sim bar's height: what a box scrolled into view must clear
      if (bar && window.ResizeObserver) {
        var q = 0;
        new ResizeObserver(function () {
          if (q) return;
          q = requestAnimationFrame(function () { q = 0; document.documentElement.style.setProperty('--simH', Math.ceil(bar.getBoundingClientRect().height) + 'px'); });
        }).observe(bar);
      }
      S.sinceSeen = !!N.store('sinceSeen');
      styleRefBar(); syncIo(); keysNew();
      paintStatus(); paintChips(); renderStrip();
    },
  });
})();
