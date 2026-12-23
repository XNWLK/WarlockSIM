// app/new/gear.js (P6): the Gear tab (#pane_gear > #gearTop > #gear) in layout M's look. Markup: app/new/html/55-gear.html;
// look: app/new/gear.css. app/app.js still renders and runs every part of the gear builder (its #gear listeners are
// untouched); this module only adds M's extras around them, by after-hooks and its own small listeners:
//  - the top row's gear mode buttons (Phase 1 BiS (round 334) / Realistic Pre-BiS / Max Pre-BiS / Custom, data-gmode): a click clicks #quickbar's
//    matching data-qgear button (app.js's quick setup, the same as the Builds toolbar); their pressed state and help text
//    follow those buttons (after:renderSetupBar, after:renderGear);
//  - the gear mode in words at the start of the intro line (span.gbmode);
//  - the Gear tab's Undo link, its only one (NEWUI.get('diff') entries of the gear tab; a click calls NEWUI.get('undo', tab),
//    P5's, which also keeps the items in this browser through WL.APP.gbSave);
//  - a "Gear sums" title over the sums table (#gbMid), the trinket box's note out of its uppercase title, the worn trinkets'
//    names there as slot links (data-gslot: tooltip, click opens the slot);
//  - the slots changed since the last Sim! (class 'ch', M's mark) and a one-line legend under the slots;
//  - the slot editor's item name in its quality colour;
//  - "What should I get next?" link: reveals #gbNext (the dock's Upgrades tab, P4);
//  - the item tooltip (app.js's #gbTip) also hides when a box scrolls inside the page (on index.html the window scrolls and
//    app.js hides it then): a scroll of any box but an item list sends #gear a mouseleave, app.js's own way to hide it;
//  - the Gear tab opens unfolded while you never folded it yourself (index.html starts the card folded while the builder
//    is off: less clutter on its one long page). "Hide" / "Show" (#gbFold) works and is kept ('wfs.gbFold') as there.
(function () {
  'use strict';
  if (!(window.WL && WL.NEWUI)) return;
  var N = WL.NEWUI, A = null;
  function $(id) { return document.getElementById(id); }
  function each(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function qgear(v) { return document.querySelector('#quickbar button[data-qgear="' + v + '"]'); }
  function listMode(c) { return !!(c && (c.gearMode === 'p1Bis' || c.gearMode === 'preBis' || c.gearMode === 'maxBis')); }   // round 334: + Phase 1 BiS
  var QCLASS = { '#9d9d9d': 'gbq0', '#1eff00': 'q2', '#0070dd': 'q3', '#a335ee': 'q4', '#ff8000': 'q5' };   // app.js GB_QUALITY -> base.css's theme colours
  function entryKey(e) { return e ? (e.id != null && !e.custom ? 'i' + e.id : 'c' + JSON.stringify(e.custom)) : 'none'; }   // app.js gbEntryKey

  // ----- the gear mode buttons: proxies of #quickbar's data-qgear buttons -----
  function syncModes() {
    each('#gear button[data-gmode]', function (b) {
      var q = qgear(b.getAttribute('data-gmode')); if (!q) return;
      b.setAttribute('aria-pressed', q.getAttribute('aria-pressed') === 'true' ? 'true' : 'false');
      if (q.title) b.title = q.title;
      b.disabled = !!q.disabled;
    });
  }
  // ----- the gear mode in words (M: "Phase 1 BiS: Wrack DS's own list. Click a slot …") -----
  function buildShown() {                                   // whose list the gear builder shows (app.js preBisKey, from outside)
    var vs = $('gbValFor'), c = A.cfg, G = (WL.gearListsFor && WL.gearListsFor(c.gearMode)) || WL.PRE_BIS_GEAR || {};
    if (!vs || vs.disabled || !vs.value) return '';
    var b = (WL.BUILDS || []).filter(function (x) { return x.key === vs.value; })[0];
    if (!G[vs.value] && b && b.gearOf && G[b.gearOf]) return ((WL.BUILDS || []).filter(function (x) { return x.key === b.gearOf; })[0] || b).short;   // round 390: a copy's list (app.js preBisKey)
    if (!G[vs.value]) b = (WL.BUILDS || []).filter(function (x) { return G[x.key]; })[0];
    return b ? b.short : '';
  }
  function modeText() {
    var el = document.querySelector('#gear .gbmode'); if (!el) return;
    var c = A.cfg, who = listMode(c) ? buildShown() : '';
    var t = c.gearMode === 'p1Bis' ? 'Phase 1 BiS: every build in its own list, raid loot included' + (who ? '; this is ' + who + '\'s' : '')   // round 334
      : c.gearMode === 'preBis' ? 'Realistic Pre-BiS: every build in its own list' + (who ? '; this is ' + who + '\'s' : '')
      : c.gearMode === 'maxBis' ? 'Max Pre-BiS: every build in its own list of the strongest Phase 1 pieces' + (who ? '; this is ' + who + '\'s' : '')
      : 'Custom: your own gear';
    el.textContent = t + '. ';
  }
  // ----- the Gear tab's Undo link, its only one (M: "Undo n" + the "new" badge at the end of the mode row; P5 provides diff /
  // undo and has no Gear Undo of its own) -----
  function undoLink() {
    var box = document.querySelector('#gear .gbundo'); if (!box) return;
    var n = 0, tab = null, d = N.has('diff') && N.has('undo') ? N.get('diff') : null;
    if (d && d.forEach) d.forEach(function (x) { if (x && /gear/i.test(String(x.tab || ''))) { n++; tab = x.tab; } });
    var h = n ? '<button type="button" class="link" data-gbundo="' + esc(tab) + '" title="Back to what the last run used (' + n + ' setting' + (n === 1 ? '' : 's') + ' in Gear)">Undo ' + n + '</button><span class="new">new</span>' : '';
    if (box.innerHTML !== h) box.innerHTML = h;
  }
  // ----- slots changed since the last Sim! (M's .ch mark) -----
  function slotMarks() {
    var c = A.cfg, rc = A.runCfg, g = c && c.gearBuilder, rg = rc && rc.gearBuilder, any = false;
    var cmp = !!(rc && rc !== c && g && g.on && rg && rg.on && !listMode(c));
    each('#gear .gbdoll [data-gslot]', function (b) {
      var k = b.getAttribute('data-gslot'), ch = cmp && (entryKey((g.slots || {})[k]) !== entryKey((rg.slots || {})[k]) ||
        entryKey((g.enchants || {})[k]) !== entryKey((rg.enchants || {})[k]));
      b.classList.toggle('ch', !!ch); if (ch) any = true;
    });
    var doll = document.querySelector('#gear .gbdoll'), lg = document.querySelector('#gear .gbchl');
    if (!doll) return;
    if (!lg) { lg = document.createElement('p'); lg.className = 'meta gbchl'; lg.innerHTML = '<i aria-hidden="true"></i>Changed since the last Sim!'; doll.parentNode.insertBefore(lg, doll.nextSibling); }
    lg.hidden = !any;
  }
  // ----- after renderGear: the sums title, the marks, the words -----
  function afterGear() {
    var mid = $('gbMid');
    if (mid && !mid.querySelector(':scope > h3.gbsumh')) {
      var on = !!(A.cfg.gearBuilder && A.cfg.gearBuilder.on), h = document.createElement('h3');
      h.className = 'gbsumh';
      h.innerHTML = 'Gear sums <span class="meta">' + (on ? 'your Sheet (gear) values in the Stats panel' : 'what the Sheet would be (the switch is off)') + '</span>';
      mid.insertBefore(h, mid.firstChild);
    }
    slotMarks(); modeText(); syncModes(); undoLink();
  }
  // The trinket box: its title's note "(switch the gear builder on …)" in plain case, as M (the words stay the same); the worn
  // trinkets' names are slot links, as M (data-gslot: app.js's #gear handlers show the item tooltip on hover and open that
  // slot's editor on a click). app.js draws the trinket1 row, then the trinket2 row, first in the box.
  function afterTrinkets() {
    var box = $('gbTrinkets'); if (!box) return;
    var h = box.querySelector(':scope > h3');
    if (h && !h.querySelector('.meta')) {
      var m = /^(.*?)( \(switch the gear builder on to use them\))$/.exec(h.textContent);
      if (m) h.innerHTML = esc(m[1]) + ' <span class="meta">' + esc(m[2].trim()) + '</span>';
    }
    var G = (A.cfg && A.cfg.gearBuilder) || {}, names = box.querySelectorAll(':scope > .trk > b'), i = 0;
    ['trinket1', 'trinket2'].forEach(function (slot) {
      var it = WL.gearItem && WL.gearItem((G.slots || {})[slot]); if (!it) return;
      var b = names[i++]; if (b && b.textContent === it.name) b.setAttribute('data-gslot', slot);
    });
  }
  // The slot editor's title: the item name in its quality colour (from the selected slot), as M.
  function afterEdit() {
    var h = document.querySelector('#gbEdit > .cardhead > h3'), sl = document.querySelector('#gear .gbslot.sel.full .gbin');
    if (!h || !sl || h.querySelector('span')) return;
    var t = h.textContent, i = t.indexOf(': '); if (i < 0) return;
    var m = /color:\s*([^;]+)/.exec(sl.getAttribute('style') || ''), q = m && QCLASS[m[1].trim().toLowerCase()];
    var sp = document.createElement('span'); sp.className = 'gbedname' + (q ? ' ' + q : ''); sp.textContent = t.slice(i + 2);
    h.textContent = t.slice(0, i + 2); h.appendChild(sp);
  }
  function unfoldOnce() {                                     // the card opens unfolded unless you folded it yourself
    var keep = null; try { keep = localStorage.getItem('wfs.gbFold'); } catch (e) { /* page only */ }
    var g = $('gear'), f = $('gbFold');
    if (keep != null || !g || !f || !g.classList.contains('folded')) return;
    g.classList.remove('folded'); f.textContent = 'Hide'; f.setAttribute('aria-expanded', 'true');   // app.js gbFoldSet(false), not kept
  }

  N.module('gear', {
    init: function (api) {
      A = api;
      N.on('after:renderGear', afterGear);
      N.on('after:renderSetupBar', syncModes);
      N.on('after:renderTrinketUse', afterTrinkets);
      N.on('after:renderGearEdit', afterEdit);
      N.on('after:showStale', function () { undoLink(); slotMarks(); });   // markDirty and a finished run end in showStale
      N.on('provide', function (name) { if (name === 'diff' || name === 'undo') undoLink(); });
      var gear = $('gear');
      if (gear) gear.addEventListener('click', function (e) {
        var t = e.target; if (!t || !t.closest) return;
        var b = t.closest('button[data-gmode]');
        if (b) { var q = qgear(b.getAttribute('data-gmode')); if (q && !q.disabled) q.click(); return; }
        var u = t.closest('button[data-gbundo]');
        if (u) { if (N.get('undo', u.getAttribute('data-gbundo'))) N.toast('Gear: back to what the last run used'); undoLink(); return; }   // P5's undo also saves the kept gear (gbSave); P5's words
        if (t.closest('button[data-gbnext]')) N.reveal('gbNext', { block: 'start', flash: true });
      });
      // The item tooltip hides when a box scrolls (index.html: the window scrolls, app.js hides it on that).
      document.addEventListener('scroll', function (e) {
        var t = e.target, tip = $('gbTip');
        if (!tip || tip.style.display === 'none' || !t || t === document || t === document.documentElement || t === document.body) return;
        if (t.closest && t.closest('.gblist, .nglist')) return;   // an item list scrolled under the pointer: the tooltip follows, as on index.html
        var g = $('gear'); if (g) g.dispatchEvent(new MouseEvent('mouseleave'));   // app.js: $('gear') mouseleave -> gbTipHide
      }, { capture: true, passive: true });
    },
    ready: function (api) {
      A = api;
      unfoldOnce();
      afterGear(); afterTrinkets(); afterEdit();
    },
  });
})();
