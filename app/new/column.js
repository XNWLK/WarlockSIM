// app/new/column.js (P5): the character column (#char: head, views, Stats card, settings tabs, footer, rail) and the
// Layout popup. Markup: app/new/html/50-column.html; look: app/new/column.css. Layout M on the real page: every control
// is app.js's own (ids, handlers and settings unchanged); this file adds what M adds around them:
//   - the column's place: right or left (the Layout popup's lists), its width (drag the inner edge, 360 px to 45% of the window, at least 600, double-click
//     = the default), folded to a rail (» in the head, NEWUI.get('fold'), the revealer 'unfold:char'), wider while editing
//     a build ("Wide while editing" in the Build editor view). Kept in this browser: wfs.new.layout, .colW, .colFold, .wideEd.
//   - "changed since the last run": NEWUI.provide('diff') → [{ key, label, tab, was, now }] (tab = stats | buffs | cons |
//     fight | gear; get('diff', fromSnap, toSnap) compares two settings snapshots instead), dots •N on the tabs (and the
//     rail), a mark on each changed tile / slot / row, and Undo N per tab (NEWUI.provide('undo', tab) → true when it put the
//     last run's values back; the Gear tab's Undo link is P6's, in #gear, and calls the same provider).
//   - DPS worth on the buff tiles and consumable slots: an estimate for the selected row (or the top row) from the stats
//     each one gives and that build's stat weights; "–" = no estimate (not plain stats, or only stats without a weight),
//     "0" = adds nothing for that build here. On / off kept in wfs.new.worth. While a Sim! measures the weights again
//     the last numbers stay, dimmed (.wvold), until the run ends.
//   - M's look for app.js's lists: a consumable slot's list inline under its row, the presets list inside the column, the
//     Targets field as a 1 | 2 | 3 switch (the field itself stays, hidden).
//   - the footer: the step you are on (Back · Step n of 7 · Next, NEWUI 'step' events), or how the steps work.
//   - the counts in compact form (10·3), "N of M" in the list heads, spell icons in the cheat list, the presets' messages
//     also as a toast.
// Emits 'column' ({ fold, side, width }) when the column's place or size changes.
(function () {
  'use strict';
  if (!(window.WL && WL.NEWUI)) return;
  var N = WL.NEWUI, api = null, ready = false;
  var $ = function (id) { return document.getElementById(id); };
  var qa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var clone = function (o) { return o == null ? o : JSON.parse(JSON.stringify(o)); };
  var same = function (x, y) { return JSON.stringify(x) === JSON.stringify(y); };
  var frame = function (f) { return window.requestAnimationFrame ? window.requestAnimationFrame(f) : setTimeout(f, 16); };

  // ---------- state ----------
  // The page boxes of the Layout popup. Wide screens: the ranking and its analytics stay together in one column, the
  // character column takes the other side (left / right); the charts are always full width at the bottom. Narrower windows
  // (one column, ≤ 1100 px): the ranking, the analytics and the character column in the order of the "stack" list
  // (column.css: CSS order from --ly-builds / --ly-dock / --ly-char on #work), the charts below them.
  var LY_BLOCKS = { builds: 'Builds (the ranking)', dock: 'Analytics of the selected row', char: 'Your character and the fight', charts: 'Charts' };
  var LY_DEFAULT = { left: ['builds', 'dock'], right: ['char'], stack: ['builds', 'dock', 'char'] };
  var S = { ly: clone(LY_DEFAULT), side: 'right', fold: false, userW: null, wide: true, worth: true, step: 0, byTab: {}, worthKey: '', worthVals: null };
  var WIDE_PLUS = 140;     // "Wide while editing": the Build editor is this much wider than Character & fight (480 → 620 …)
  var TABN = { stats: 'Stats', buffs: 'Buffs & debuffs', cons: 'Consumables', fight: 'Fight & pets', gear: 'Gear' };
  var TAB_STEP = { tab_gear: 5, tab_buffs: 6, tab_cons: 6, tab_fight: 7 };
  var STEPT = { 1: 'Race', 2: 'Build', 3: 'Talents', 4: 'Rotation & spell ranks', 5: 'Gear', 6: 'Buffs & consumables', 7: 'Fight', 8: 'Sim your build' };

  // the wide lists follow from the side; a layout kept by an older version (with "charts" in the lists, any mix) is read
  // as its side plus its narrow order
  function lyWide(side) { return side === 'left' ? { left: ['char'], right: ['builds', 'dock'] } : { left: ['builds', 'dock'], right: ['char'] }; }
  function lyRead(v) {
    var ids = 'builds,char,dock', noCh = function (l) { return Array.isArray(l) ? l.filter(function (x) { return x !== 'charts'; }) : null; };
    if (!v || typeof v !== 'object') return clone(LY_DEFAULT);
    var side = noCh(v.left) && v.left.indexOf('char') >= 0 ? 'left' : 'right', st = noCh(v.stack), w = lyWide(side);
    return { left: w.left, right: w.right, stack: st && st.slice().sort().join(',') === ids ? st : LY_DEFAULT.stack.slice() };
  }
  function lyStore() { N.store('layout', same(S.ly, LY_DEFAULT) ? null : S.ly); }
  function loadState() {
    var kept = N.store('layout');
    S.ly = lyRead(kept);
    if (kept && !same(kept, S.ly)) lyStore();
    S.side = S.ly.left.indexOf('char') >= 0 ? 'left' : 'right';
    S.fold = N.store('colFold') === true;
    var w = +N.store('colW'); S.userW = w >= 360 && w <= 2000 ? Math.round(w) : null;
    S.wide = N.store('wideEd') !== false;
    S.worth = N.store('worth') !== false;
  }

  // ---------- the column's place, width and fold ----------
  // the Build editor while "Wide while editing" is ticked: the default editing width (base.css --cwe), or a dragged width
  // + 140 px (a dragged width is the Character & fight width; the editor keeps the same 140 px more)
  function wideNow() { return N.view() === 'build' && S.wide && !S.fold; }
  // round 394: the editing extra only takes what the ranking can spare (its table needs 850 px)
  function widePlus() { return Math.max(0, Math.min(WIDE_PLUS, window.innerWidth - 885 - Math.min(S.userW, maxW()))); }
  function maxW() { return Math.max(600, Math.round(window.innerWidth * 0.45)); }   // round 394: the widest a drag makes it (600 px on every screen before)
  function applyWork() {
    var w = $('work'), fb = $('cFoldBtn'), wide = wideNow();
    if (w) {
      w.classList.toggle('cfold', S.fold);
      w.classList.toggle('cleft', S.side === 'left');
      if (S.userW) w.style.setProperty('--cw', (Math.min(S.userW, maxW()) + (wide ? widePlus() : 0)) + 'px'); else w.style.removeProperty('--cw');
      w.classList.toggle('wideed', wide && !S.userW);
      S.ly.stack.forEach(function (id, i) { w.style.setProperty('--ly-' + id, String(i + 1)); });   // narrower windows: the boxes' order
    }
    if (fb) { fb.setAttribute('aria-pressed', String(S.fold)); fb.title = S.fold ? 'Open the column (F)' : 'Fold this column to a slim rail (F)'; }
    qa('[data-cwide]').forEach(function (i) { i.checked = S.wide; });
    renderRail();
  }
  function emitCol() { N.emit('column', { fold: S.fold, side: S.side, width: S.userW }); }
  function narrow() { return !!(window.matchMedia && window.matchMedia('(max-width: 1100px)').matches); }
  function setFold(on) {
    on = !!on; if (on === S.fold) return S.fold;
    var ae = document.activeElement, from = on ? $('char') : $('crail'), had = !!(ae && from && from.contains(ae));
    S.fold = on; N.store('colFold', on ? true : null);
    applyWork(); emitCol();
    if (had) { var to = on ? document.querySelector('#crail .copen') : $('cFoldBtn'); if (to) to.focus({ preventScroll: true }); }   // round 383: the focus goes to the button that undoes it
    if (N.pop() === 'layout') renderLayoutPop();
    return S.fold;
  }
  function setSide(side) {           // the popup's "left / right" choice and the character column's row in the wide lists
    if (side !== 'left' && side !== 'right') return;
    if (S.side !== side) {
      var w = lyWide(side); S.ly.left = w.left; S.ly.right = w.right; lyStore();
      S.side = side; applyWork(); emitCol();
    }
  }
  function setColW(px, keep) {
    if (px == null) { S.userW = null; N.store('colW', null); }
    else { S.userW = Math.round(Math.max(360, Math.min(maxW(), px))); if (keep !== false) N.store('colW', S.userW); }
    applyWork();
  }
  function grip() {
    var g = $('cGrip'); if (!g) return;
    var x0 = null, w0 = 0, nx = 0, pending = 0;
    g.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      var c = $('char'); if (!c) return;
      x0 = nx = e.clientX; w0 = c.getBoundingClientRect().width - (wideNow() ? widePlus() : 0);   // the editor's extra width stays on top of what you drag
      try { g.setPointerCapture(e.pointerId); } catch (x) { /* no capture: still works while the pointer stays on it */ }
      g.classList.add('drag'); document.body.classList.add('cdrag'); e.preventDefault();
    });
    g.addEventListener('pointermove', function (e) {
      if (x0 == null) return; nx = e.clientX; if (pending) return;
      pending = frame(function () { pending = 0; if (x0 == null) return; var d = nx - x0; setColW(S.side === 'left' ? w0 + d : w0 - d, false); });
    });
    var end = function () {
      if (x0 == null) return;
      if (pending) { var d = nx - x0; setColW(S.side === 'left' ? w0 + d : w0 - d, false); }   // the last move, when the button comes up before its frame
      x0 = null; g.classList.remove('drag'); document.body.classList.remove('cdrag');
      if (S.userW) { N.store('colW', S.userW); emitCol(); }
    };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end); g.addEventListener('lostpointercapture', end);
    g.addEventListener('dblclick', function () { setColW(null); emitCol(); });
  }

  // ---------- the rail of the folded column ----------
  function spriteIcon(match, title) {
    var I = WL.ITEM_ICONS; if (!I || !I.names) return '';
    var i = -1; for (var k = 0; k < I.names.length; k++) if (I.names[k].indexOf(match) === 0) { i = k; break; }
    if (i < 0) return '';
    var z = 20, cols = I.cols || 24, rows = Math.ceil(I.names.length / cols);
    return '<span class="ico isp" role="img" aria-label="' + esc(title) + '" style="background-image:url(' + esc(I.file) + ');background-size:' + (cols * z) + 'px ' + (rows * z) + 'px;background-position:-' +
      ((i % cols) * z) + 'px -' + (Math.floor(i / cols) * z) + 'px"></span>';
  }
  function railIcon(k, label) {
    var ico = function (key) { return api && WL.ICONS && WL.ICONS[key] ? api.icon(key, label) : ''; };
    if (k === 'stats') { var r = $('t_race'); return ico('race_' + (r && r.value)) || ico('race_human') || '≡'; }
    if (k === 'buffs') return ico('buff_arcaneIntellect') || 'B';
    if (k === 'cons') return ico('consumable_flaskSupremePower') || 'C';
    if (k === 'fight') return ico('pet_imp') || 'F';
    if (k === 'gear') return spriteIcon('inv_helmet', label) || 'G';
    return ico('tree_affliction') || '✎';
  }
  var RAIL = [['stats', 'Stats'], ['buffs', 'Buffs & debuffs'], ['cons', 'Consumables'], ['fight', 'Fight & pets'], ['gear', 'Gear'], ['build', 'Build editor']];
  function renderRail() {
    var r = $('crail'); if (!r) return;
    if (!S.fold || !ready) { if (r.firstChild) r.innerHTML = ''; return; }
    var ae = document.activeElement, had = ae && r.contains(ae) ? ae.getAttribute('data-crail') : null;
    r.innerHTML = '<button type="button" class="copen" data-crail="open" title="Open the column (F)" aria-label="Open the column">«</button>' +
      RAIL.map(function (x) {
        var n = S.byTab[x[0]] || 0;
        return '<button type="button" data-crail="' + x[0] + '" title="' + esc(x[1] + (n ? ' · ' + n + ' changed, not simmed yet' : '')) + '" aria-label="' + esc(x[1]) + '">' + railIcon(x[0], x[1]) +
          (n ? '<span class="chd" aria-hidden="true"></span>' : '') + '</button>';
      }).join('') + '<span class="rl" aria-hidden="true">Your character and the fight</span><span class="new">new</span>';
    if (had) r.querySelector('[data-crail="' + had + '"]').focus({ preventScroll: true });   // round 383
  }
  function showTab(tabId) {           // a settings tab: the column open, Character & fight, the tab chosen, its card in view
    setFold(false); N.view('char');
    var t = $(tabId); if (!t) return;
    if (t.getAttribute('aria-selected') !== 'true') t.click();
    if (document.activeElement === $('cFoldBtn')) t.focus({ preventScroll: true });   // round 383: from the rail: on to the tab it opened
    var card = N.boxOf(t.closest('.card') || t);   // round 382: the Gear tab's card has no box, its tab row has
    N.unstuck(card, function () { bringIn(card); });
    N.flash(card);
  }
  // Scroll a part of the column into view: inside the column's own scroll box on wide screens (the page itself stays where
  // it is), the page on narrow screens (the column is part of the page there).
  function bringIn(el) {
    var cb = $('cbody');
    if (cb && cb.contains(el) && getComputedStyle(cb).overflowY !== 'visible') {
      cb.scrollTop += el.getBoundingClientRect().top - cb.getBoundingClientRect().top - 4;
      var r = el.getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight - 60) el.scrollIntoView({ block: 'nearest' });
    } else if (el.scrollIntoView) el.scrollIntoView({ block: 'start' });
  }
  function railClick(k) {
    if (k === 'open') { setFold(false); return; }
    if (k === 'build') { setFold(false); N.focusStep(1); return; }
    if (k === 'stats') {
      setFold(false); N.view('char'); S.step = 0; renderFoot();
      var cb = $('cbody'); if (cb) cb.scrollTop = 0;
      var sc = document.querySelector('#settings .statcard'); if (sc) N.flash(sc);
      return;
    }
    var id = { buffs: 'tab_buffs', cons: 'tab_cons', fight: 'tab_fight', gear: 'tab_gear' }[k];
    if (id) { showTab(id); S.step = TAB_STEP[id]; renderFoot(); }
  }

  // ---------- the footer ----------
  function renderFoot() {
    var f = $('cfoot'); if (!f) return;
    var n = S.step, v = N.view(), h;
    if (n) {
      // step 8: the editor's own "Sim! (add mine)" (#edSimMine, P7) through a proxy, so both do exactly the same
      var sm = $('edSimMine');
      var simBtn = sm ? '<button type="button" class="primary sm" data-proxy="edSimMine" title="' + esc(sm.title) + '">' + esc(sm.textContent.trim()) + '</button>' : '';
      h = '<button type="button" class="sm" data-cgo="' + (n === 8 ? 7 : n - 1) + '"' + (n === 1 ? ' disabled' : '') + '>‹ Back</button>' +
        '<span class="meta">' + (n === 8 ? 'Last step' : 'Step ' + n + ' of 7') + ' · ' + esc(STEPT[n]) + ' · keys 1–7</span>' +
        (n === 8 ? simBtn
          : '<button type="button" class="primary sm" data-cgo="' + (n === 7 ? 8 : n + 1) + '">Next: ' + (n === 7 ? 'Sim' : esc(STEPT[n + 1].split(' ')[0])) + ' ›</button>');
    } else {                      // (Codes & batch has its own "Back to your character" at its top: P8's view)
      h = '<span class="meta">The numbered steps above walk through this column · keys <kbd>1</kbd>–<kbd>7</kbd></span>' +
        (v === 'build' ? '<button type="button" class="primary sm" data-cgo="8">Sim mine ›</button>' : '');
    }
    if (f.innerHTML !== h) f.innerHTML = h;
  }

  // ---------- what changed since the last run ----------
  var FIGHT_IDS = { duration: 'duration', durationVarPct: 'durVar', durationVarMode: 'durVarMode', durationVarSec: 'durVarSec', iterations: 'iterations',
    weightIterations: 'weightIterations', seed: 'seed', executePct: 'executePct', latencyMs: 'latencyMs', channelEndDelayMs: 'channelEndDelayMs',
    clipReaction: 'o_clipReact', travelMs: 'travelMs', precast: 'precast', moveEvery: 'moveEvery', moveDuration: 'moveDuration', hitEvery: 'hitEvery', distance: 'distance',   // distance: round 331 [A146]
    lifeTapWhileMoving: 'o_ltMove', targets: 'targets', multiDot: 'o_multiDot', healAmount: 'healAmount', healEvery: 'healEvery', leechFactor: 'leechFactor', demonArmor: 'o_demonArmor',   // demonArmor: round 330
    fireShield: 'o_fireShield', tankHitEvery: 'tankHitEvery',   // round 330 [A139]
    soulHarvestEvery: 'soulHarvestEvery',   // round 330 [A140]
    petDmgTaken: 'petDmgTaken', petResummon: 'o_petResummon', petSacrificeBelow: 'petSacrificeBelow', petTaunt: 'o_petTaunt',   // round 330e [A142]
    petTaintedBlood: 'o_petTaintedBlood', petSpellLock: 'o_petSpellLock', petDevourPerMin: 'petDevourPerMin', petSoothingKiss: 'o_petSoothingKiss',
    bossType: 'bossTypeBtn', zone: 'zoneBtn', timeOfDay: 'timeOfDay' };
  var OPT_IDS = { useCurseOfElements: 'o_coe', includePetDamage: 'o_pet', weightPrecision: 'weightPrecision', activesPolicy: 'o_actives', bookRanks: 'o_bookRanks', dotEndCheck: 'o_dotEnd' };
  var OPT_LABEL = { cheat: 'Cheat mode', weightStats: 'Stat weights for', activesTimeline: 'Cooldown timeline', activesRacialSplit: 'Cooldown timeline: one per race',
    activesAmpLeft: 'Pop cooldowns: Amplify Curse seconds left', trinketUse: 'Trinket use', alwaysShowBestTrees: 'Best build of each tree always shown' };
  var TOP_IDS = { petSpPct: 'p_spPct', bossArmor: 'bossArmor', levelResist: 'o_levelRes', itemSummons: 'o_itemSummons', 'succ.apPerSp': 'p_succAp', 'succ.baseDps': 'p_succBase', 'resist.shadow': 'resShadow', 'resist.fire': 'resFire' };
  var GM = { p1Bis: 'Phase 1 BiS', preBis: 'Realistic Pre-BiS', maxBis: 'Max Pre-BiS', custom: 'Custom' }, LIST_MODES = { p1Bis: 1, preBis: 1, maxBis: 1 };   // round 334: + Phase 1 BiS
  var GEAR_STATS = WL.GEAR_STAT_KEYS || ['sp', 'shadowSp', 'fireSp', 'hitPct', 'critPct', 'hastePct', 'pierce', 'spellPen', 'int', 'spi', 'sta', 'mp5'];
  // the build whose Pre-BiS list (of that gear mode) has exactly the items of this gear builder, or null
  function listKeyOf(mode, gb) {
    var G = gb && WL.gearListsFor && WL.gearListsFor(mode); if (!G) return null;
    var sl = gb.slots || {}, idOf = function (x) { return (x && typeof x === 'object' ? x.id : x) || null; };
    return Object.keys(G).filter(function (k) {
      var P = G[k] && G[k].slots; if (!P) return false;
      return Object.keys(Object.assign({}, P, sl)).every(function (s) { return idOf(sl[s]) === (P[s] || null); });
    })[0] || null;
  }
  // the Sheet (gear) values of that list, as the engine counts them (WL.cfgFor)
  function listGear(mode, key, base) {
    if (!base || !WL.cfgFor) return null;
    var c = {}; Object.keys(base).forEach(function (k) { c[k] = base[k]; }); c.gearMode = mode;
    var b = (WL.BUILDS || []).filter(function (x) { return x.key === key; })[0] || { key: key };
    try { return WL.cfgFor(b, c).gear; } catch (e) { return null; }
  }
  function labelText(id) {
    var l = document.querySelector('label[for="' + id + '"]'); if (!l) { var e = $(id); l = e && e.closest('label'); }
    if (!l) return id;
    var t = ''; Array.prototype.forEach.call(l.childNodes, function (n) { if (n.nodeType === 3) t += n.textContent; });
    t = t.replace(/\s+/g, ' ').trim();
    return t || l.textContent.replace(/\s+/g, ' ').trim();
  }
  function fmtV(v) {
    if (typeof v === 'boolean') return v ? 'on' : 'off';
    if (typeof v === 'number') return String(Math.round(v * 100) / 100);
    if (v == null || v === '') return 'none';
    if (typeof v === 'object') { var s = JSON.stringify(v); return s.length > 40 ? s.slice(0, 39) + '…' : s; }
    return String(v);
  }
  function valOf(id, v) {
    if (id === 'bossTypeBtn' || id === 'zoneBtn') return WL.kindNames(id === 'zoneBtn' ? WL.ZONE_TYPES : WL.BOSS_TYPES, v).join(' + ') || 'not set';   // round 394: any number of them
    var e = $(id);
    if (e && e.tagName === 'SELECT') { var o = qa('option', e).filter(function (x) { return x.value === String(v == null ? '' : v); })[0]; if (o) return o.textContent.replace(/\s+/g, ' ').trim(); }
    return fmtV(v);
  }
  function optVal(k, v) {
    if (k === 'cheat') { var n = Object.keys((v || {}).hit || {}).length + Object.keys((v || {}).crit || {}).length; return n ? n + ' ticked' : 'off'; }
    if (k === 'weightStats') { var W = (api && api.WSTAT_NAMES) || {}; return (v || []).map(function (x) { return W[x] || x; }).join(', ') || 'spell power'; }
    if (k === 'activesTimeline') { var c = 0; Object.keys(v || {}).forEach(function (x) { c += Array.isArray(v[x]) ? v[x].length : 1; }); return c ? c + ' placed' : 'none placed'; }
    if (k === 'trinketUse') return Object.keys(v || {}).map(function (x) { return x.replace(/(\d)$/, ' $1') + ': ' + (v[x] === 'cds' ? 'with your cooldowns' : v[x]); }).join(' · ') || 'with your cooldowns';
    return fmtV(v);
  }
  function snapOf(c) { return clone(WL.settingsSnapshot(c)); }
  function nameOf(list, k) { var c = api && api.cfg && api.cfg[list]; return c && c[k] ? c[k].name : k; }
  function groupName(g) { var e = document.querySelector('#consBoxes [data-cslot="' + g + '"] .cslotg'); return e ? e.textContent : g; }
  function itemName(id) { var it = id && WL.ITEMS && WL.ITEMS[id]; return it ? it.name : id ? String(id) : 'empty'; }
  function slotName(s) { var x = (WL.GEAR_SLOTS || []).filter(function (o) { return o.key === s; })[0]; return x ? x.name : s; }
  // diff() = the last run vs the settings now; diff(fromSnap, toSnap) = what differs between two settings snapshots
  // (WL.settingsSnapshot objects; the header's "since the run before" uses that).
  function diffList(from, to) {
    var two = !!(from && to && typeof from === 'object' && typeof to === 'object');
    if (!api || !api.cfg) return [];
    if (!two && (!api.results || !api.results.length || !api.runCfg || api.running)) return [];
    var a = two ? clone(from) : snapOf(api.runCfg), b = two ? clone(to) : snapOf(api.cfg), out = [];
    var add = function (key, label, tab, was, now) { out.push({ key: key, label: label, tab: tab, was: was, now: now }); };
    // Stats: the sheet values (while both are your own gear), the crit option, Engineering
    if (a.gear && b.gear) Object.keys(Object.assign({}, a.gear, b.gear)).forEach(function (k) {
      if (k === 'name' || same(a.gear[k], b.gear[k])) return;
      var id = k === 'critIncludesAll' ? 'o_critAll' : 'g_' + k;
      add('gear.' + k, labelText(id), 'stats', valOf(id, a.gear[k]), valOf(id, b.gear[k]));
    });
    // A gear list (Phase 1 BiS / Realistic / Max) became your own gear. Its items unchanged = a value typed in the Stats card did it
    // (app.js turns the list into Custom gear): the sheet values that differ from the list's are Stats changes. Items
    // changed too (the Gear tab): the values you typed on top of them are.
    var listKey = LIST_MODES[a.gm] && b.gm === 'custom' ? listKeyOf(a.gm, b.gb) : null;
    if (LIST_MODES[a.gm] && b.gm === 'custom') {
      if (listKey && b.gear) {
        var pg = listGear(a.gm, listKey, two ? api.cfg : api.runCfg) || {};
        GEAR_STATS.forEach(function (k) {
          var x = +pg[k] || 0, y = +b.gear[k] || 0;
          if (Math.abs(x - y) > 0.005) add('gear.' + k, labelText('g_' + k), 'stats', fmtV(x), fmtV(y));
        });
      } else if (b.gb) Object.keys(b.gb.manual || {}).forEach(function (k) {
        if (+b.gb.manual[k]) add('gb.manual.' + k, labelText('g_' + k) + ' (typed, on top of the items)', 'stats', '0', fmtV(+b.gb.manual[k]));
      });
    }
    var pa = a.prof || {}, pb = b.prof || {};
    Object.keys(Object.assign({}, pa, pb)).forEach(function (k) {
      if (!!pa[k] !== !!pb[k]) add('prof.' + k, k === 'engineering' ? labelText('o_eng') : k, 'stats', fmtV(!!pa[k]), fmtV(!!pb[k]));
    });
    // Buffs & debuffs (and how many)
    ['buffs', 'debuffs'].forEach(function (L) {
      var x = a[L] || [], y = b[L] || [];
      x.concat(y.filter(function (k) { return x.indexOf(k) < 0; })).forEach(function (k) {
        var ia = x.indexOf(k) >= 0, ib = y.indexOf(k) >= 0;
        if (ia !== ib) add(L + '.' + k, nameOf(L, k), 'buffs', ia ? 'on' : 'off', ib ? 'on' : 'off');
      });
    });
    var ca = a.counts || {}, cb = b.counts || {};
    Object.keys(Object.assign({}, ca, cb)).forEach(function (k) {
      if ((ca[k] || 1) !== (cb[k] || 1)) add('counts.' + k, nameOf('buffs', k) + ': how many', 'buffs', String(ca[k] || 1), String(cb[k] || 1));
    });
    // Consumables: one entry per group
    var C = api.cfg.consumables || {}, groups = {}, gl = [];
    Object.keys(C).forEach(function (k) { var g = C[k].group; if (!groups[g]) { groups[g] = []; gl.push(g); } groups[g].push(k); });
    gl.forEach(function (g) {
      var xa = groups[g].filter(function (k) { return (a.cons || []).indexOf(k) >= 0; }), xb = groups[g].filter(function (k) { return (b.cons || []).indexOf(k) >= 0; });
      var nm = function (l) { return l.map(function (k) { return C[k].name; }).join(' + ') || 'none'; };
      if (!same(xa, xb)) add('cons.' + g, groupName(g), 'cons', nm(xa), nm(xb));
    });
    // Fight & pets: the fight, the options, pets and the boss
    var fa = a.fight || {}, fb = b.fight || {};
    Object.keys(Object.assign({}, fa, fb)).forEach(function (k) {
      if (same(fa[k], fb[k])) return;
      var id = FIGHT_IDS[k];
      add('fight.' + k, id ? labelText(id) : k, 'fight', id ? valOf(id, fa[k]) : fmtV(fa[k]), id ? valOf(id, fb[k]) : fmtV(fb[k]));
    });
    var oa = a.options || {}, ob = b.options || {};
    Object.keys(Object.assign({}, oa, ob)).forEach(function (k) {
      if (k === 'showWithinPct' || same(oa[k], ob[k])) return;   // the cut-off only changes what is shown (no rerun)
      var id = OPT_IDS[k];
      add('options.' + k, id ? labelText(id) : (OPT_LABEL[k] || k), k === 'trinketUse' ? 'gear' : 'fight', id ? valOf(id, oa[k]) : optVal(k, oa[k]), id ? valOf(id, ob[k]) : optVal(k, ob[k]));
    });
    Object.keys(TOP_IDS).forEach(function (path) {
      var p = path.split('.'), va = p.length > 1 ? (a[p[0]] || {})[p[1]] : a[p[0]], vb = p.length > 1 ? (b[p[0]] || {})[p[1]] : b[p[0]];
      if (!same(va, vb)) add(path, labelText(TOP_IDS[path]), 'fight', valOf(TOP_IDS[path], va), valOf(TOP_IDS[path], vb));
    });
    if (a.resModel !== b.resModel) add('resModel', 'Resistance model', 'fight', fmtV(a.resModel), fmtV(b.resModel));
    // Gear: the gear mode and the gear builder's items
    if (a.gm !== b.gm) add('gm', 'Gear', 'gear', GM[a.gm] || fmtV(a.gm), GM[b.gm] || fmtV(b.gm));
    if (LIST_MODES[a.gm] && b.gm === 'custom' && b.gb) {          // the list's items were in the gear builder already
      if (!listKey) add('gb', 'Gear builder items', 'gear', 'the ' + GM[a.gm] + ' list', 'your own');
    } else if (!same(a.gb || null, b.gb || null)) {
      if (!a.gb || !b.gb) add('gb', 'Gear builder', 'gear', a.gb ? 'on' : 'off', b.gb ? 'on' : 'off');
      else {
        var sa = a.gb.slots || {}, sb = b.gb.slots || {}, ea = a.gb.enchants || {}, eb = b.gb.enchants || {}, ma = a.gb.manual || {}, mb = b.gb.manual || {};
        var idOf = function (x) { return x && typeof x === 'object' ? x.id : x; };
        Object.keys(Object.assign({}, sa, sb)).forEach(function (s) { if (!same(sa[s], sb[s])) add('gb.slots.' + s, slotName(s), 'gear', itemName(idOf(sa[s])), itemName(idOf(sb[s]))); });
        Object.keys(Object.assign({}, ea, eb)).forEach(function (s) { if (!same(ea[s], eb[s])) add('gb.enchants.' + s, slotName(s) + ' enchant', 'gear', ea[s] ? 'set' : 'none', eb[s] ? 'set' : 'none'); });
        Object.keys(Object.assign({}, ma, mb)).forEach(function (k) { if (!same(ma[k], mb[k])) add('gb.manual.' + k, 'Your own ' + labelText('g_' + k).toLowerCase(), 'gear', fmtV(ma[k] || 0), fmtV(mb[k] || 0)); });
      }
    }
    return out;
  }
  // Undo one tab: the settings of that tab back to the last run's (the rest stays as it is now). Same path as loading a preset.
  function undo(tab) {
    if (!api || !api.results || !api.results.length || api.running || !TABN[tab]) return false;
    var run = snapOf(api.runCfg), s = snapOf(api.cfg);
    if (tab === 'buffs') { s.buffs = run.buffs; s.debuffs = run.debuffs; if (run.counts) s.counts = run.counts; else delete s.counts; }
    else if (tab === 'cons') s.cons = run.cons;
    else if (tab === 'fight') {
      var keep = { showWithinPct: (s.options || {}).showWithinPct, trinketUse: (s.options || {}).trinketUse };
      s.fight = run.fight; s.options = run.options || {};
      s.options.showWithinPct = keep.showWithinPct; if (keep.trinketUse !== undefined) s.options.trinketUse = keep.trinketUse;
      ['petSpPct', 'succ', 'bossArmor', 'resist', 'levelResist', 'resModel', 'itemSummons'].forEach(function (k) { s[k] = run[k]; });
    } else if (tab === 'stats') {
      s.prof = run.prof;
      if (run.gear && s.gear) { s.gear = run.gear; if (run.gb && s.gb) s.gb.manual = run.gb.manual; }   // the builder adds its "yours" on top: those too
      else if (LIST_MODES[run.gm] && s.gm === 'custom') {
        if (listKeyOf(run.gm, s.gb)) { s.gm = run.gm; delete s.gear; delete s.gb; }   // only typed values made it Custom: the list again
        else if (s.gb) s.gb.manual = {};                                              // the items changed too (Gear tab): only what you typed goes
      }
    }
    else if (tab === 'gear') {
      s.gm = run.gm;
      if (run.gear) s.gear = run.gear; else delete s.gear;
      if (run.gb) s.gb = run.gb; else delete s.gb;
      s.options = s.options || {}; s.options.trinketUse = (run.options || {}).trinketUse;
    }
    var r = $('t_race'), race = r && r.value;
    api.applySnapshot(s);
    if (tab === 'gear' && api.gbSave) api.gbSave();   // the kept gear ('wfs.gearBuilder') follows the Undo, as after any gear change
    if (race && r && r.value !== race) { r.value = race; api.renderTotals(); }
    sched();
    return true;
  }
  function markEl(key) {
    var p = key.split('.'), s = p[0], k = p.slice(1).join('.');
    var lbl = function (id) { var e = $(id); return e ? (e.closest('label') || document.querySelector('label[for="' + id + '"]')) : null; };
    if (s === 'buffs' || s === 'counts') return lbl('b_' + k);
    if (s === 'debuffs') return lbl('d_' + k);
    if (s === 'cons') return document.querySelector('#consBoxes [data-cslot="' + k + '"]');
    if (s === 'gear' || key.indexOf('gb.manual.') === 0) {
      var inp = $(k === 'critIncludesAll' ? 'o_critAll' : 'g_' + key.split('.').pop()); return inp ? (inp.closest('tr') || inp.closest('label')) : null;
    }
    if (s === 'prof') return lbl('o_eng');
    if (s === 'fight') return FIGHT_IDS[k] ? lbl(FIGHT_IDS[k]) : null;
    if (s === 'options') return OPT_IDS[k] ? lbl(OPT_IDS[k]) : null;
    return TOP_IDS[key] ? lbl(TOP_IDS[key]) : null;
  }
  function renderChanged() {
    var list = diffList(), by = {};
    list.forEach(function (d) { by[d.tab] = (by[d.tab] || 0) + 1; });
    S.byTab = by;
    qa('[data-chd]').forEach(function (el) {
      var t = el.getAttribute('data-chd'), n = by[t] || 0;
      el.hidden = !n; el.textContent = n ? '•' + n : ''; el.title = n ? n + ' changed since the last run, not simmed yet' : '';
    });
    qa('[data-cundo]').forEach(function (b) {
      var t = b.getAttribute('data-cundo'), n = by[t] || 0;
      b.textContent = 'Undo ' + n; b.title = 'Back to what the last run used (' + n + ' ' + (n === 1 ? 'setting' : 'settings') + ' in ' + TABN[t] + ')';
      if (b.parentNode) b.parentNode.hidden = !n;
    });
    qa('#char .cchg').forEach(function (e) { e.classList.remove('cchg'); });
    list.forEach(function (d) { var el = markEl(d.key); if (el && el.closest('#char')) el.classList.add('cchg'); });
    renderRail();
    var dd = qa('[data-cdraft]'), dr = N.get('draft');
    dd.forEach(function (e) { e.hidden = !(dr && dr.changed); });
  }

  // ---------- counts ----------
  function counts() {
    var c = $('cnt_stats'), t = c ? c.textContent : '', m = t.match(/^(\d+) buffs? · (\d+) debuffs?$/);
    if (m) { c.title = t; c.textContent = m[1] + '·' + m[2]; }
    var cfg = api && api.cfg; if (!cfg) return;
    var on = function (o) { return Object.keys(o || {}).filter(function (k) { return o[k].on; }).length; };
    qa('[data-lgcount]').forEach(function (e) { var L = e.getAttribute('data-lgcount'), o = cfg[L] || {}; e.textContent = on(o) + ' of ' + Object.keys(o).length; });
  }

  // ---------- DPS worth on the tiles ----------
  var WSTAT = ['sp', 'hitPct', 'critPct', 'hastePct', 'int', 'pierce', 'spellPen', 'spi', 'mp5', 'sta'];   // sta: round 390 (Undead: a weight since round 374)
  function worthRow() {
    var res = (api && api.results) || []; if (!res.length) return null;
    var r = null, id = N.sel;
    if (id) r = res.filter(function (x) { return api.id(x) === id; })[0];
    if (!r) { var rows = api.rowsForView(); r = rows && rows[0]; }
    return r || null;
  }
  function vec(r, cfg) {
    var s = WL.computeStats(r.build, r.race, cfg);
    return { sp: s.sp, shadow: (s.schoolSp || {}).shadow || 0, fire: (s.schoolSp || {}).fire || 0, hitPct: s.hitPct, critPct: s.critPct, hastePct: s.hastePct, int: s.int,
      pierce: s.pierce, spellPen: s.spellPen || 0, spi: s.spi, mp5: s.mp5, sta: s.sta, m: JSON.stringify(s.mult || null) + '|' + (s.speedMult || 1) };   // round 359 (2026-12-15, EV-0302): the world buff's speed has no weight → no estimate [A153]
  }
  function shares(r) { return WL.schoolShares(r) || { shadow: .5, fire: .5 }; }   // the row's damage by school: school spell power counts as spell power for that share
  // the item's own fields that give plain stats (data/config.js buffs, data/consumables.js)
  var PLAIN = ['sp', 'schoolSp', 'oil', 'int', 'spi', 'sta', 'critPct', 'hitPct', 'hastePct', 'mp5', 'pierce', 'spellPen', 'statPct', 'spiPct'];
  function plainItem(o) { return !!o && PLAIN.some(function (k) { return o[k] != null && o[k] !== 0; }); }
  // → { v: DPS or null, k: 'ok' | 'zero' (adds nothing for this build here) | 'plain' (not plain stats) | 'nw' (only stats
  // without a weight), miss: the changed stats that have no weight (not counted) }
  function worthOf(v1, v0, w, sh, item, cpi) {
    if (v1.m !== v0.m) return { v: null, k: 'plain' };
    var d = {}, changed = false;
    ['sp', 'shadow', 'fire', 'hitPct', 'critPct', 'hastePct', 'int', 'pierce', 'spellPen', 'spi', 'mp5', 'sta'].forEach(function (k) { d[k] = (v1[k] || 0) - (v0[k] || 0); if (Math.abs(d[k]) > 1e-9) changed = true; });
    if (!changed) return plainItem(item) ? { v: 0, k: 'zero' } : { v: null, k: 'plain' };
    // The crit that extra Intellect gives (engine/stats.js: Intellect above the sheet × critPerInt) is part of the Intellect
    // weight already (measured with +Intellect, crit included): count it once.
    if (w.int != null && Math.abs(d.int) > 1e-9) d.critPct -= d.int * cpi;
    var sum = 0, used = false, miss = [], NM = (api && api.WSTAT_NAMES) || {};
    if (Math.abs(d.sp) + Math.abs(d.shadow) + Math.abs(d.fire) > 1e-9) {          // school spell power counts for the row's share of that school
      if (w.sp != null) { sum += (d.sp + d.shadow * sh.shadow + d.fire * sh.fire) * w.sp; used = true; } else miss.push('Spell power');
    }
    WSTAT.forEach(function (k) {
      if (k === 'sp' || Math.abs(d[k]) < 1e-9) return;
      if (w[k] == null) { miss.push((NM[k] || k) + (k === 'int' && w.critPct != null ? ' (its crit is counted)' : '')); return; }
      sum += d[k] * w[k]; used = true;
    });
    if (!used) return { v: null, k: 'nw', miss: miss };
    return Math.abs(sum) < 1e-9 ? { v: 0, k: 'zero', miss: miss } : { v: sum, k: 'ok', miss: miss };
  }
  function computeWorth() {
    var r = worthRow(), cfg = api && api.cfg; if (!r || !cfg) return null;
    var W = api.weights && api.weights[r.build.key];
    var key = api.id(r) + '|' + JSON.stringify(W ? W.w : null) + '|' + JSON.stringify(WL.settingsSnapshot(cfg));
    if (key === S.worthKey && S.worthVals) return S.worthVals;
    var out = { row: r, none: !W || !W.w, v: {} };
    if (!out.none) {
      var w = W.w, sh = shares(r), save = [], cpi = (cfg.combat || {}).critPerInt || 0;
      ['buffs', 'debuffs', 'consumables'].forEach(function (L) { Object.keys(cfg[L] || {}).forEach(function (k) { save.push([cfg[L][k], cfg[L][k].on]); }); });
      try {
        ['buffs', 'debuffs'].forEach(function (L) {
          var o = cfg[L] || {}, pre = L === 'buffs' ? 'b_' : 'd_';
          Object.keys(o).forEach(function (k) {
            var g = o[k].group, before = Object.keys(o).map(function (x) { return o[x].on; });
            if (g) Object.keys(o).forEach(function (x) { if (x !== k && o[x].group === g) o[x].on = false; });
            o[k].on = true; var v1 = vec(r, cfg); o[k].on = false; var v0 = vec(r, cfg);
            Object.keys(o).forEach(function (x, i) { o[x].on = before[i]; });
            out.v[pre + k] = worthOf(v1, v0, w, sh, o[k], cpi);
          });
        });
        var C = cfg.consumables || {}, groups = {};
        Object.keys(C).forEach(function (k) { (groups[C[k].group] = groups[C[k].group] || []).push(k); });
        Object.keys(groups).forEach(function (g) {
          var ks = groups[g], before = ks.map(function (k) { return C[k].on; });
          ks.forEach(function (k) { C[k].on = false; });
          var v0 = vec(r, cfg);
          ks.forEach(function (k) { C[k].on = true; out.v['c_' + k] = worthOf(vec(r, cfg), v0, w, sh, C[k], cpi); C[k].on = false; });
          ks.forEach(function (k, i) { C[k].on = before[i]; });
        });
      } finally { save.forEach(function (p) { p[0].on = p[1]; }); }
    }
    S.worthKey = key; S.worthVals = out;
    return out;
  }
  function wvNum(v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1); }
  function wvText(x) { return !x || x.v == null ? '–' : x.k === 'zero' ? '0' : wvNum(x.v); }
  function wvTitle(x, out) {
    var who = out && out.row ? out.row.build.short + ' (' + ((WL.RACES[out.row.race] || {}).name || out.row.race) + ')' : 'the selected row';
    if (out && out.none) return 'No stat weights for ' + who + ' yet: Sim! measures them';
    var miss = x && x.miss && x.miss.length ? ' Not counted (no stat weight): ' + x.miss.join(', ') + '.' : '';
    if (!x || x.k === 'plain') return 'Not plain stats (a timed effect, a damage bonus or another effect): no estimate';
    if (x.k === 'nw') return 'Only stats without a stat weight here (' + x.miss.join(', ') + '): no estimate. "Stat weights for" (Fight & pets › Advanced) can add them.';
    if (x.k === 'zero') return 'Adds nothing for ' + who + ' with these settings: the build does not use these stats, or another buff replaces them.' + miss;
    return 'About ' + wvNum(x.v) + ' DPS for ' + who + ': the stats it gives × that build\'s stat weights (an estimate).' + miss;
  }
  var wvOld = false;             // true while a run re-measures the weights: the numbers shown are the last run's (dimmed)
  function putWv(host, x, out, before) {
    if (!host) return;
    var s = host.querySelector(':scope > .wv');
    if (!s) { s = document.createElement('span'); s.className = 'wv'; if (before && before.parentNode === host) host.insertBefore(s, before); else host.appendChild(s); }
    s.textContent = out.none ? '–' : wvText(x);
    s.title = (wvOld ? 'From before this run (the stat weights are being measured again): updated when the run ends. ' : '') + wvTitle(x, out);
    s.classList.toggle('wvold', wvOld);
  }
  function renderWorth() {
    var on = S.worth && api && api.results && api.results.length;
    qa('[data-cworth]').forEach(function (i) { i.checked = S.worth; });
    if (!on) { qa('#settings .wv').forEach(function (s) { s.remove(); }); return; }
    var out = computeWorth(); if (!out) { qa('#settings .wv').forEach(function (s) { s.remove(); }); return; }
    // A Sim! clears the stat weights until it has measured them again: keep the last numbers (dimmed) until the run ends.
    wvOld = false;
    if (!out.none) S.worthLast = out;
    else if (api.running && S.worthLast) { out = S.worthLast; wvOld = true; }
    var who = out.row.build.short + ' · ' + ((WL.RACES[out.row.race] || {}).name || out.row.race);
    qa('.cworth').forEach(function (l) { l.title = 'What each one adds for the selected row (' + who + '), valued with its stat weights: an estimate. – = no estimate (not plain stats), 0 = adds nothing for it'; });
    qa('#buffBoxes label.btile, #debuffBoxes label.btile').forEach(function (l) { var id = l.getAttribute('for'); putWv(l, out.v[id], out); });
    qa('#consBoxes .cslotbtn').forEach(function (b) {
      var box = b.parentNode, pick = box && qa('input[type=checkbox]', box).filter(function (i) { return i.checked; })[0];
      var old = b.querySelector(':scope > .wv');
      if (!pick) { if (old) old.remove(); return; }
      putWv(b, out.v[pick.id], out, b.querySelector('.cslotcaret'));
    });
    qa('#consBoxes [data-cpick]').forEach(function (p) {
      var k = (p.getAttribute('data-cpick') || '').split(':')[1];
      if (!k) return;
      putWv(p, out.v['c_' + k], out);
    });
  }
  function setWorth(on) { S.worth = !!on; N.store('worth', S.worth ? null : false); renderWorth(); }

  // ---------- app.js's lists in the column: consumable slots, presets ----------
  // A slot's list opens inline, across the card, under the slot's row (column.css: the slots' grid). app.js closes every list
  // on any scroll; when the column has to scroll to show the whole list, that one scroll keeps it open.
  var keepMenu = null;
  function consMenuShown(btn) {
    var m = btn.parentNode && btn.parentNode.querySelector('.cslotmenu'); if (!m || m.hidden) return;
    m.style.left = ''; m.style.top = '';                                   // app.js's fixed place (unused here)
    var cb = $('cbody'), own = cb && getComputedStyle(cb).overflowY !== 'visible';
    var r = m.getBoundingClientRect(), br = btn.getBoundingClientRect(), tab = document.querySelector('#settings .tabrow');
    var lo = own ? cb.getBoundingClientRect().bottom : window.innerHeight;
    var hi = own ? Math.max(cb.getBoundingClientRect().top, tab ? tab.getBoundingClientRect().bottom : 0) + 4 : 8;
    var d = Math.min(r.bottom + 6 - lo, br.top - hi);                       // the whole list in sight, its slot too
    if (d <= 1) return;
    keepMenu = { m: m, b: btn, until: Date.now() + 600 };
    if (own) cb.scrollTop += Math.round(d); else window.scrollBy(0, Math.round(d));
  }
  // app.js's scroll listener may run before or after this one (column.js starts before app.js has added its own): open it
  // again now and in this frame's animation callbacks (they run after the scroll events, before the paint)
  function keepMenuOpen() {
    var k = keepMenu; if (!k) return;
    keepMenu = null;
    if (Date.now() > k.until || !k.m.isConnected) return;
    var open = function () { if (!k.m.isConnected) return; k.m.hidden = false; k.b.setAttribute('aria-expanded', 'true'); };
    open(); frame(open);
  }
  // the presets list: as wide as in M (column.css) and inside the column, at its right edge
  function placePresetMenu() {
    var m = $('presetMenu'), c = $('char'); if (!m || m.hidden || !c) return;
    var cr = c.getBoundingClientRect(), w = m.offsetWidth;
    var left = Math.max(cr.left + 6, cr.right - 6 - w);
    m.style.left = Math.round(Math.max(8, Math.min(left, window.innerWidth - w - 8))) + 'px';
  }

  // ---------- Targets as a 1 | 2 | 3 switch (M); #targets stays app.js's field, hidden, and the switch only sets it ----------
  function targetsSeg() {
    var sel = $('targets'); if (!sel) return null;
    var seg = sel.parentNode.querySelector('.ctseg');
    if (!seg) {
      seg = document.createElement('span'); seg.className = 'seg ctseg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Targets');
      seg.innerHTML = qa('option', sel).map(function (o) { return '<button type="button" data-ctargets="' + esc(o.value) + '" aria-pressed="false">' + esc(o.textContent) + '</button>'; }).join('');
      sel.insertAdjacentElement('afterend', seg); sel.tabIndex = -1;          // the switch is the way in (the field is hidden)
    }
    return seg;
  }
  function syncTargets() {
    var sel = $('targets'), seg = targetsSeg(); if (!seg) return;
    qa('button', seg).forEach(function (b) { var on = b.getAttribute('data-ctargets') === sel.value; if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on)); });
  }
  function setTargets(v) {
    var sel = $('targets'); if (!sel || sel.value === v) return;
    sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true }));
    syncTargets();
  }

  // ---------- small decorations of what app.js builds ----------
  function statTitles() {
    qa('#totalTable td.stat').forEach(function (td) { td.title = td.textContent.trim(); });
  }
  function srcTitles() {
    qa('#totalTable td.src').forEach(function (td) {
      var t = td.textContent.trim(); if (td.title !== t) td.title = t;
      // the table's rows (not #totNote): the text in a .srcl box, two lines at most (column.css); app.js writes the cell anew
      if (td.closest('tbody') && !(td.firstElementChild && td.firstElementChild.classList.contains('srcl') && td.childNodes.length === 1) && t) {
        var s = document.createElement('span'); s.className = 'srcl';
        while (td.firstChild) s.appendChild(td.firstChild);
        td.appendChild(s);
      }
    });
  }
  function cheatIcons() {
    if (!api) return;
    qa('#cheatList input[data-cheat="hit"]').forEach(function (i) {
      var lab = i.closest('label'), span = lab && lab.previousElementSibling, k = i.getAttribute('data-ck');
      if (!span || span.querySelector('.ico') || !k) return;
      var h = api.icon(api.iconKeyOf(k), span.textContent);
      if (h) span.insertAdjacentHTML('afterbegin', h);
    });
  }

  // ---------- one update per frame ----------
  var queued = false;
  function sched() {
    if (queued) return; queued = true;
    frame(function () { queued = false; if (!api) return; renderChanged(); counts(); renderWorth(); renderFoot(); syncTargets(); });
  }

  // ---------- the Layout popup (#layoutPop, opened by the header's Layout button: data-pop="layout") ----------
  // A move in the lists: in the narrow list any box moves (↑ ↓ or a drag); in the wide lists only the character column,
  // from one side to the other (the ranking and its analytics stay together).
  function lyMove(c, from, toC, to) {
    if (c === 'stack' || toC === 'stack') {
      if (c !== toC) return;
      var id = S.ly.stack.splice(from, 1)[0]; if (id == null) return;
      if (to > from) to--;
      S.ly.stack.splice(Math.max(0, Math.min(to, S.ly.stack.length)), 0, id);
      lyStore(); applyWork();
    } else if (S.ly[c] && S.ly[c][from] === 'char' && toC !== c) setSide(toC);
    renderLayoutPop();
  }
  function lyHtml() {
    var fixed = function (id, why, tag) { return '<li class="fix" title="' + esc(why) + '"><span class="lyn">' + esc(LY_BLOCKS[id]) + '</span>' + (tag ? '<span class="lyt">' + tag + '</span>' : '') + '</li>'; };
    var col = function (c) {
      return '<ol class="lylist" data-ly="' + c + '" aria-label="' + esc(c === 'stack' ? 'Narrower windows, top to bottom' : 'Wide screens, ' + c) + '">' + S.ly[c].map(function (id, i, a) {
        if (c !== 'stack' && id !== 'char') return fixed(id, id === 'builds' ? 'The ranking: its analytics sit right under it' : 'The analytics of the selected row: right under the ranking');
        var to = c === 'left' ? 'right' : 'left';
        return '<li data-lyid="' + id + '" data-lyc="' + c + '"' + (id === 'char' ? ' class="cur"' : '') + '><span class="lyg" aria-hidden="true">⠿</span><span class="lyn">' + esc(LY_BLOCKS[id]) + '</span>' +
          (c === 'stack' ? '<button type="button" data-clymove="' + c + ':' + i + ':-1" aria-label="Move up"' + (i ? '' : ' disabled') + '>↑</button>' +
            '<button type="button" data-clymove="' + c + ':' + i + ':1" aria-label="Move down"' + (i < a.length - 1 ? '' : ' disabled') + '>↓</button>'
            : '<button type="button" data-clyswap="' + c + ':' + i + '" title="To the ' + to + '" aria-label="To the ' + to + '">' + (c === 'left' ? '→' : '←') + '</button>') + '</li>';
      }).join('') + (c === 'stack' ? fixed('charts', 'The charts are a tab of the analytics', 'bottom') : '') + '</ol>';
    };
    return '<div class="lyb"><div class="lyh"><b>Page boxes</b><span class="new">new</span></div>' +
      '<p class="meta">Wide screens: drag the character column to the left or the right list (or use its arrow); the ranking and its analytics stay together on the other side. ' +
      'Narrower windows show one column: drag the boxes or use ↑ ↓. The charts are a tab of the analytics (key C). Kept in this browser.</p>' +
      '<div class="lygrid"><section><h4>Wide screens · left</h4>' + col('left') + '</section><section><h4>Wide screens · right</h4>' + col('right') + '</section>' +
      '<section><h4>Narrower windows · top to bottom</h4>' + col('stack') + '</section></div>' +
      '<div class="btnrow"><button type="button" class="ghost xs" data-clyreset' + (same(S.ly, LY_DEFAULT) ? ' disabled' : '') + '>Back to the default layout</button></div></div>';
  }
  function renderLayoutPop(el) {
    el = el || $('layoutPop'); if (!el) return;
    var v = S.fold ? 'fold' : S.side;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Layout');
    el.innerHTML = '<div class="ph"><b>Layout</b><span class="meta">kept in this browser</span><button type="button" class="ghost xs x" data-pop="layout" aria-label="Close">✕</button></div>' +
      '<div class="lopt" role="radiogroup" aria-label="The character column">' + [['right', 'Character column on the right'], ['left', 'Character column on the left'], ['fold', 'Character column folded to a rail']].map(function (o) {
        return '<label><input type="radio" name="clyside" value="' + o[0] + '"' + (o[0] === v ? ' checked' : '') + '><span>' + o[1] + '</span></label>';
      }).join('') + '</div>' + lyHtml() +
      (N.has('dockReset') ? '<div class="foot"><button type="button" class="sm" data-clydock' + (dockSized() ? '' : ' disabled') +
        ' title="The line between the ranking and the analytics goes back to where it starts (you can also double-click it)">Ranking / analytics: back to the default split</button></div>' : '');
  }
  // the analytics box (P3's dock) dragged to its own height: #work.dkset. Back to fit = P3's provider 'dockReset'.
  function dockSized() { var w = $('work'); return !!(w && w.classList.contains('dkset')); }
  function dockReset() { N.get('dockReset'); }
  function placeLayoutPop() {
    var el = $('layoutPop'); if (!el || el.hidden) return;
    if (window.matchMedia && window.matchMedia('(max-width: 760px)').matches) { el.style.left = ''; el.style.top = ''; return; }
    var b = $('nLayoutBtn') || document.querySelector('[data-pop="layout"]:not(#layoutPop *)'), op = el.offsetParent || document.body;
    var pr = op.getBoundingClientRect(), br = b ? b.getBoundingClientRect() : { left: 8, bottom: 40 };
    var left = Math.max(8, Math.min(br.left, window.innerWidth - el.offsetWidth - 8));
    el.style.left = Math.round(left - pr.left) + 'px'; el.style.top = Math.round(br.bottom + 3 - pr.top) + 'px';
  }
  var lyDrag = null, lyJust = false;
  var lyTarget = function (ol, y) { var lis = ol.querySelectorAll('li[data-lyid]'); for (var i = 0; i < lis.length; i++) { var r = lis[i].getBoundingClientRect(); if (y < r.top + r.height / 2) return i; } return lis.length; };
  var lyUnmark = function () { qa('#layoutPop .dropabove, #layoutPop .dropbelow, #layoutPop .dropin').forEach(function (x) { x.classList.remove('dropabove', 'dropbelow', 'dropin'); }); };
  var lyListAt = function (x, y) {
    var el = document.elementFromPoint(x, y), ol = el && el.closest && el.closest('#layoutPop .lylist'), c = ol && ol.getAttribute('data-ly');
    return ol && lyDrag && (c === 'stack') === (lyDrag.c === 'stack') ? ol : null;
  };
  function layoutEvents() {
    document.addEventListener('pointerdown', function (e) {
      var li = e.target.closest && e.target.closest('#layoutPop .lylist li[data-lyid]');
      if (!li || e.target.closest('button') || e.button > 0) return;
      var c = li.getAttribute('data-lyc');
      lyDrag = { c: c, i: S.ly[c].indexOf(li.getAttribute('data-lyid')), li: li, x: e.clientX, y: e.clientY, moved: false };
      e.preventDefault();
    });
    document.addEventListener('pointermove', function (e) {
      if (!lyDrag) return;
      if (!lyDrag.moved && Math.abs(e.clientX - lyDrag.x) + Math.abs(e.clientY - lyDrag.y) < 5) return;
      lyDrag.moved = true; lyDrag.li.classList.add('dragging'); lyUnmark();
      var ol = lyListAt(e.clientX, e.clientY); if (!ol) return;
      var t = lyTarget(ol, e.clientY), lis = ol.querySelectorAll('li[data-lyid]');
      if (t < lis.length) lis[t].classList.add('dropabove'); else if (lis.length) lis[lis.length - 1].classList.add('dropbelow'); else ol.classList.add('dropin');
    });
    document.addEventListener('pointerup', function (e) {
      if (!lyDrag) return;
      var d = lyDrag, ol = d.moved ? lyListAt(e.clientX, e.clientY) : null;
      lyDrag = null; lyUnmark(); d.li.classList.remove('dragging');
      if (d.moved) { lyJust = true; setTimeout(function () { lyJust = false; }, 0); }
      if (ol) lyMove(d.c, d.i, ol.getAttribute('data-ly'), lyTarget(ol, e.clientY));
    });
    // the click that ends a drag must not reach the page (its row is drawn again by then: a click "outside" would close the popup)
    window.addEventListener('click', function (e) { if (lyJust) { lyJust = false; e.stopPropagation(); e.preventDefault(); } }, true);
    window.addEventListener('resize', function () { if (N.pop() === 'layout') frame(placeLayoutPop); });
    window.addEventListener('resize', function () { if (S.userW) frame(applyWork); });   // round 394: a dragged width fits the window (maxW)
    window.addEventListener('scroll', keepMenuOpen, true);   // after app.js's own "close the slot lists on any scroll"
  }

  // ---------- clicks and changes ----------
  function events() {
    document.addEventListener('click', function (e) {
      var t = e.target, x; if (!t || !t.closest) return;
      if (t.closest('#cFoldBtn')) { setFold(!S.fold); return; }
      if ((x = t.closest('[data-crail]'))) { railClick(x.getAttribute('data-crail')); return; }
      if ((x = t.closest('#cfoot [data-cgo]'))) { if (!x.disabled) N.focusStep(+x.getAttribute('data-cgo')); return; }
      if ((x = t.closest('[data-cundo]'))) {
        var tab = x.getAttribute('data-cundo');
        if (undo(tab)) N.toast(TABN[tab] + ': back to what the last run used');
        return;
      }
      if ((x = t.closest('#layoutPop [data-clymove]'))) { var p = x.getAttribute('data-clymove').split(':'); lyMove(p[0], +p[1], p[0], +p[1] + (+p[2] > 0 ? 2 : -1)); return; }
      if ((x = t.closest('#layoutPop [data-clyswap]'))) { var q = x.getAttribute('data-clyswap').split(':'), o = q[0] === 'left' ? 'right' : 'left'; lyMove(q[0], +q[1], o, S.ly[o].length); return; }
      if (t.closest('#layoutPop [data-clyreset]')) {
        S.ly = clone(LY_DEFAULT); N.store('layout', null);
        if (S.side !== 'right') { S.side = 'right'; emitCol(); }
        applyWork(); renderLayoutPop(); return;
      }
      if ((x = t.closest('#layoutPop [data-clydock]'))) { if (!x.disabled) { dockReset(); N.toast('Analytics: fit to the open tab again'); } renderLayoutPop(); return; }
      // app.js opens (or closes) these lists in its own click listener; a microtask runs after every listener of this click
      if ((x = t.closest('#consBoxes [data-cslot]'))) { var sb = x; Promise.resolve().then(function () { consMenuShown(sb); }); return; }
      if (t.closest('#presetMore')) { Promise.resolve().then(placePresetMenu); return; }
      if ((x = t.closest('#pane_fight [data-ctargets]'))) { setTargets(x.getAttribute('data-ctargets')); return; }
      if (t.closest('#cviews button[data-view]')) { S.step = 0; renderFoot(); return; }   // core switched the view; a step is over
      if ((x = t.closest('#settings .tabs [role=tab]')) && S.step >= 5 && S.step <= 7 && TAB_STEP[x.id]) { S.step = TAB_STEP[x.id]; renderFoot(); }
    });
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t || !t.matches) return;
      if (t.matches('[data-cwide]')) { S.wide = t.checked; N.store('wideEd', S.wide ? null : false); applyWork(); return; }
      if (t.id === 'targets' || t.id === 'encPreset') sched();             // the Targets switch follows the field
      if (t.matches('#layoutPop input[name="clyside"]')) {
        if (t.value === 'fold') setFold(true);
        else { setSide(t.value); setFold(false); }
        renderLayoutPop();
      }
    });
    // DPS worth sits inside #settings: its change must not reach app.js's settings handler (it is not a setting)
    qa('[data-cworth]').forEach(function (i) { i.addEventListener('change', function (e) { e.stopPropagation(); setWorth(i.checked); }); });
    // the presets' message line is trimmed in the head: say it in a toast too
    var pm = $('presetMsg');
    if (pm && window.MutationObserver) new MutationObserver(function () { var s = pm.textContent.trim(); if (s) N.toast(s, 2600); }).observe(pm, { childList: true, characterData: true, subtree: true });
  }

  WL.NEWUI.module('column', {
    init: function (a) {
      api = a;
      loadState();
      N.revealer('unfold:char', function () { setFold(false); });
      N.popover('layout', { render: function (el) { renderLayoutPop(el); } });
      N.provide('diff', diffList);
      N.provide('undo', undo);
      N.provide('fold', function (on) { return setFold(on == null ? !S.fold : on); });
      N.provide('foldColumn', function () {   // the header's F key (P1); narrow windows show the column below the analytics, never folded
        if (narrow()) { N.toast('Folding works on wide screens: here the column sits below the analytics', 2600); return S.fold; }
        return setFold(!S.fold);
      });
      N.on('after:initSettings', function () { statTitles(); counts(); sched(); });
      N.on('after:renderTotals', function () { srcTitles(); sched(); });
      N.on('after:tabCounts', function () { counts(); sched(); });
      N.on('after:renderConsSlots', function () { if (S.worthVals && S.worth) renderWorth(); sched(); });
      N.on('after:renderCheat', cheatIcons);
      N.on('after:showStale', sched);
      N.on('render', sched);
      N.on('select', sched);
      N.on('view', function () { applyWork(); renderFoot(); });
      N.on('step', function (n) { S.step = +n || 0; renderFoot(); });
      N.on('pop', function (name) { if (name === 'layout') placeLayoutPop(); });
      N.on('provide', function (name) { if (name === 'draft') sched(); });
      applyWork(); grip(); events(); layoutEvents();
    },
    ready: function () {
      ready = true;
      statTitles(); srcTitles(); cheatIcons(); counts(); applyWork(); renderFoot(); syncTargets(); sched();
    },
  });
})();
