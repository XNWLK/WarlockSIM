// app/new/editor.js (P7): the build editor (#editor, the column's "Build editor" view) as layout M's numbered sections:
// #bs-1 Race, #bs-2 Build, #bs-3 Talents, #bs-4 Rotation & spell ranks, #bs-8 Sim your build, under a sticky quick-estimate
// line. app/app.js still owns the editor: it fills every control with an id (renderEditor, renderRuleEd, renderTimeline,
// renderQuickOut, renderPts) and handles every click in #editor (editorClick). This module only adds around it:
//   - the boxes without an id in 60-editor.html: .edest (the estimate line), .edrace (the race list), .edstart (where the
//     build started), .eddiff (talents changed from it), .edsum (the steps at a glance) and the "changed" tags;
//   - small touches on app.js's markup right after renderEditor: the coloured split in #edPts, the DPS and the open build
//     in #edList, a draft line there, grips and drag and drop on the APL list #edApl;
//   - #edSimMine "Sim! (add mine)": #edSave, then #runBtn, exactly as pressing both on the classic page (a build of the
//     ranking, unchanged, is not added again: only Sim! when the settings changed, else a toast);
//   - the fight timeline: the lane takes the focus after a block is picked, so Delete removes it (app.js's key handler);
//     it sits in Advanced (APL), which opens when a timeline comes in;
//   - #edPtsOut moves to the section whose "Value of each point" button was pressed; #edMsg is also shown as a toast when
//     it is out of sight; the Advanced (APL) box remembers whether it was open (wfs.new.edApl);
//   - #editor and #bs-n scroll only the column (#cbody) while it scrolls by itself: the page does not jump (colScroll).
// Provides NEWUI.get('draft') -> null (the editor holds a build of the ranking, unchanged) or
//   { name, splitHtml, race, est, err, pos, of, key, from, saved, legal }: est = the quick estimate (a number, only after
//   "Quick sim this build" was pressed, for the race ranked for or else the best race), pos / of = where it would rank.
// Emits 'draft' (d) when that changes. Reads app.js's state through WL.APP only; never copies it.
// Attribute names of this module: data-edx (its own buttons), data-edstep (a summary row: NEWUI.focusStep), data-apli.
(function () {
  'use strict';
  if (!(window.WL && WL.NEWUI)) return;
  var N = WL.NEWUI, A = null;
  var S = { q: 0, draftJson: '', stale: true, inProxy: false, aplFrom: null, tlOn: false, autoOpen: false };
  var STEPL = { 1: 'Race', 2: 'Build', 3: 'Talents', 4: 'Rotation', 5: 'Gear', 6: 'Buffs', 7: 'Fight' };

  function $(id) { return document.getElementById(id); }
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function each(list, fn) { Array.prototype.forEach.call(list || [], fn); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(x, d) { return A && A.fmt ? A.fmt(x, d) : (x == null || !isFinite(x) ? '–' : (+x).toFixed(d || 0)); }
  function f1(x) { return fmt(x, 1); }
  function sg(x, d) { return (x >= 0 ? '+' : '−') + fmt(Math.abs(x), d == null ? 1 : d); }
  function raceName(r) { return WL.RACES && WL.RACES[r] ? WL.RACES[r].name : String(r || ''); }
  function icon(key, title) { try { return A.icon(key, title) || ''; } catch (e) { return ''; } }
  function buildOf(key) { if (!key) return null; for (var i = 0; i < WL.BUILDS.length; i++) if (WL.BUILDS[i].key === key) return WL.BUILDS[i]; return null; }
  function edState() { return (A && A.ed) || {}; }
  function srcBuild() { var ed = edState(); return buildOf(ed.editing) || buildOf(ed.from); }   // the build the editor started from
  function setHtml(el, h) { if (el && el.__edh !== h) { el.innerHTML = h; el.__edh = h; } }

  // ---------- scrolling inside the column ----------
  // In the wide layout #cbody scrolls by itself, and the browser's scrollIntoView then scrolls the page as well: the header
  // goes off screen and the column's view tabs slide under the sticky Sim! bar. app.js opens the editor with `.open = true` and
  // then `$('editor').scrollIntoView(…)` (Edit a copy, Load of a build code, a spell rank picked in the details, Import APL,
  // the armory's open-in-editor), and NEWUI.focusStep(1-4, 8) scrolls to #bs-n the same way (P2's "Sim it ›", the dock, the
  // column foot). So #editor and the sections get their own scrollIntoView: while #cbody scrolls by itself and is in sight,
  // only #cbody moves (the page stays where it is, as in M); otherwise (one column, the page scrolls) the browser's own.
  var SIV = window.Element && Element.prototype.scrollIntoView;
  function pxOf(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function colOf(el) {
    var cb = $('cbody');
    if (!cb || !el || el === cb || !cb.contains(el) || !el.getClientRects().length) return null;
    var oy = getComputedStyle(cb).overflowY; if (oy === 'visible' || oy === 'clip') return null;
    var r = cb.getBoundingClientRect();
    return r.bottom > 60 && r.top < window.innerHeight - 60 ? cb : null;
  }
  function colScroll(el, o) {
    if (!el) return;
    o = o === undefined || o === true ? { block: 'start' } : o === false ? { block: 'end' } : (o || {});
    var cb = colOf(el);
    if (!cb) { if (SIV) SIV.call(el, o); return; }
    var c = cb.getBoundingClientRect(), r = el.getBoundingClientRect(), es = getComputedStyle(el), cs = getComputedStyle(cb);
    var top = c.top + cb.clientTop + pxOf(cs.scrollPaddingTop), bot = c.top + cb.clientTop + cb.clientHeight - pxOf(cs.scrollPaddingBottom);
    var et = r.top - pxOf(es.scrollMarginTop), eb = r.bottom + pxOf(es.scrollMarginBottom), h = eb - et, H = bot - top, b = o.block || 'start', d = 0;
    if (b === 'end') d = eb - bot;
    else if (b === 'center') d = (et + eb - top - bot) / 2;
    else if (b === 'nearest') {                                // the browser's rule for 'nearest'
      if (et < top && eb > bot) d = 0;
      else if ((et < top && h <= H) || (eb > bot && h > H)) d = et - top;
      else if ((et < top && h > H) || (eb > bot && h <= H)) d = eb - bot;
    } else d = et - top;
    if (Math.abs(d) >= 1) cb.scrollTo({ top: cb.scrollTop + d, behavior: o.behavior === 'smooth' ? 'smooth' : 'auto' });
  }
  // A paint still waiting for its frame (Edit a copy: edStart queues it) would grow the sections after the scroll (the
  // estimate line fills in, 11 → 31 px), and the browser's scroll anchoring then moves #cbody on by that much: step 1's
  // heading ended under the sticky estimate line. So the pending paint runs first and the scroll measures the final layout.
  function flush() { if (S.q && N.view() === 'build') { cancelAnimationFrame(S.q); tick(); } }
  function ownScroll(el) { if (el && SIV) el.scrollIntoView = function (o) { flush(); colScroll(this, o); }; }
  function revealIn(id, block) {                               // NEWUI.reveal, then scroll only the column (see above)
    var el = $(id); if (!el) return;
    N.reveal(el, { scroll: false, flash: true });
    colScroll(el, { block: block || 'nearest' });
  }

  // ---------- comparing builds (the same tests as the strip of steps, app/new/header.js; sig = app.js's own buildSig) ----------
  function norm(x) { return x == null || (typeof x === 'object' && !Array.isArray(x) && !Object.keys(x).length) || (Array.isArray(x) && !x.length) ? null : x; }
  function talentsOf(b) { var o = {}; Object.keys(b.talents || {}).sort().forEach(function (k) { if (b.talents[k]) o[k] = b.talents[k]; }); return JSON.stringify(o); }
  function rotOf(b) { return JSON.stringify([b.rotation || [], norm(b.timeline), norm(b.rules), norm(b.groups), norm(b.vars), norm(b.actWhen), norm(b.ranks), norm(b.params)]); }
  function kitOf(b) { return JSON.stringify([b.pet || null, b.sacrifice || null, b.oil || null]); }
  function sig(b) { return b && A ? A.buildSig(b) : ''; }   // what decides a build's numbers (its name does not)
  function changed() {
    var b = edState().b, s = srcBuild(), o = {};
    if (b && s) { o[2] = kitOf(s) !== kitOf(b); o[3] = talentsOf(s) !== talentsOf(b); o[4] = rotOf(s) !== rotOf(b); }
    return o;
  }
  function splitOf(b) {
    var s = { affliction: 0, demonology: 0, destruction: 0 };
    Object.keys((b && b.talents) || {}).forEach(function (k) { var t = WL.TALENT_BY_KEY[k]; if (t) s[t.tree] += b.talents[k] || 0; });
    return s;
  }
  function splitHtml(b) {
    var s = splitOf(b);
    return '<span class="tsplit" title="Affliction / Demonology / Destruction"><span class="ta">' + s.affliction + '</span><span class="sl">/</span><span class="td">' +
      s.demonology + '</span><span class="sl">/</span><span class="tx">' + s.destruction + '</span></span>';
  }
  function points(b) { var s = splitOf(b); return s.affliction + s.demonology + s.destruction; }

  // ---------- the quick sim of the build in the editor ----------
  // app.js's own objects, as its renderQuickOut reads them: WL.APP.quick (after "Quick sim this build"), else
  // WL.APP.quickFromSheet() (an unchanged build of the sheet, results current).
  // -> { sheet, old, n, name, rows: [{ race, dps, err }] (best first), vs (% against the ranking's best, same fights) } | null
  function quickData() {
    var b = edState().b; if (!b || !A) return null;
    var q = A.quick || A.quickFromSheet();
    if (!q || !q.rows || !q.rows.length) return null;
    return { sheet: !!q.sheet, old: q.sig !== sig(b), n: q.n, name: q.name, rows: q.rows.map(function (r) { return { race: r.race, dps: r.dps, err: r.err }; }),
      vs: q.ref && q.ref.dps ? (q.rows[0].dps / q.ref.dps - 1) * 100 : null };
  }
  function estOf(q) {                                         // the quick estimate for the race the ranking uses
    if (!q || q.old || !q.rows.length) return null;
    var mr = A.myRace, r = mr ? q.rows.filter(function (x) { return x.race === mr; })[0] : null;
    return r || q.rows[0];
  }
  function rankOf(v, skipKey) {                               // where a DPS would land in the ranking as shown
    var res = A.results || []; if (!res.length || v == null) return null;
    var rows = []; try { rows = A.rowsForView() || []; } catch (e) { rows = []; }
    rows = rows.filter(function (r) { return r.build.key !== skipKey; });
    return { pos: rows.filter(function (r) { return r.dps > v; }).length + 1, of: rows.length + 1 };
  }
  function rowOf(key) { if (!key || !(A.results || []).length) return null; try { return A.mainRow(key) || null; } catch (e) { return null; } }
  // What the build in the editor is worth now: its own row of the ranking (a build of the ranking, unchanged), or the quick
  // estimate (after "Quick sim this build"), or nothing yet. -> { kind: 'row' | 'est' | null, dps, race, err, n, vs, pos, of, q, s, same }
  // vs = % against the ranking's best: for 'row' the ranking's own % (the row against WL.APP.best(), as the ranking shows it),
  // for 'est' the quick sim's (its best race against the sheet's best on the same fights).
  function worth() {
    var ed = edState(), b = ed.b; if (!b) return null;
    var s = srcBuild(), same = !!s && sig(s) === sig(b), q = quickData(), skip = same ? s.key : ed.editing;
    if (same) {
      var row = rowOf(s.key);
      if (row) {
        var rk = rankOf(row.dps, s.key), top = 0; try { top = A.best() || 0; } catch (e) { top = 0; }
        return { kind: 'row', dps: row.dps, race: row.race, pos: rk && rk.pos, of: rk && rk.of, vs: top > 0 ? (row.dps / top - 1) * 100 : null, q: q, s: s, same: true };
      }
    }
    var e = estOf(q);
    if (e) { var rk2 = rankOf(e.dps, skip); return { kind: 'est', dps: e.dps, race: e.race, err: e.err, n: q.n, vs: q.vs, pos: rk2 && rk2.pos, of: rk2 && rk2.of, q: q, s: s, same: same }; }
    return { kind: null, q: q, s: s, same: same };
  }

  // ---------- the draft (NEWUI.get('draft')) ----------
  function draft() {
    if (!A) return null;
    var ed = edState(), b = ed.b; if (!b) return null;
    var s = srcBuild();
    if (s && sig(s) === sig(b)) return null;                  // a build of the ranking as it is: no draft
    var e = estOf(quickData()), rk = e ? rankOf(e.dps, ed.editing) : null, sv = $('edSave');
    return { name: b.short || 'Your build', splitHtml: splitHtml(b), race: e ? e.race : (A.myRace || null), est: e ? e.dps : null, err: e ? e.err : null,
      pos: rk ? rk.pos : null, of: rk ? rk.of : null, key: ed.editing || null, from: ed.from || null, saved: !!ed.editing, legal: !(sv && sv.disabled) };
  }
  function emitDraft() {
    var d = null; try { d = draft(); } catch (e) { N.note('editor:draft', e); }
    var j = JSON.stringify(d);
    if (j !== S.draftJson) { S.draftJson = j; N.emit('draft', d); }
  }

  // ---------- the sticky estimate line ----------
  function estHtml() {
    var ed = edState(), b = ed.b; if (!b) return '';
    var w = worth(), s = w.s, v = null, sub;
    var nm = '<b class="nm">' + esc(b.short || 'Your build') + '</b>';
    if (w.kind === 'row') {
      v = w.dps;
      sub = nm + ' · its row in the ranking (' + esc(raceName(w.race)) + ')' + (w.pos ? ' · <b>#' + w.pos + '</b> of ' + w.of : '') +
        (A.dirty ? ' · settings changed since the last Sim!' : '');
    } else if (w.kind === 'est') {
      var sr = s && !w.same ? rowOf(s.key) : null;
      v = w.dps;
      sub = nm + ' · quick estimate (' + (w.n ? fmt(w.n) + ' fights, ' : '') + esc(raceName(w.race)) + ')' +
        (sr ? ' · <b>' + sg(w.dps - sr.dps) + '</b> vs ' + esc(s.short) : '') + (w.pos ? ' · would rank <b>#' + w.pos + '</b> of ' + w.of : '');
    } else if (A.quickRunning) {
      sub = nm + ' · quick estimate running…';
    } else {
      sub = nm + ' · ' + (w.q && w.q.old ? 'changed since the quick estimate · ' : 'no quick estimate yet · ') +
        '<button type="button" class="link" data-proxy="edQuick" title="A preview: simulates only this build (300 fights per race) with the current settings, next to the ranking\'s best build. It does not add the build">Quick estimate</button>';
    }
    return '<div class="v">' + (v == null ? '–' : f1(v)) + '<small> DPS</small></div><div class="s">' + sub + '</div>';
  }

  // ---------- 1 Race ----------
  function raceHtml() {
    var ed = edState(), b = ed.b, s = srcBuild(), tr = $('t_race'), cur = tr ? tr.value : '', res = A.results || [], vals = {}, basis = '';
    if (s && res.length) { res.forEach(function (r) { if (r.build.key === s.key) vals[r.race] = r.dps; }); if (Object.keys(vals).length) basis = 'rank'; }
    if (!basis) { var q = quickData(); if (q && !q.old) { q.rows.forEach(function (r) { vals[r.race] = r.dps; }); basis = 'quick'; } }
    var base = vals[WL.BASELINE_RACE], best = null;
    WL.RACE_KEYS.forEach(function (r) { if (vals[r] != null && (best == null || vals[r] > vals[best])) best = r; });
    var keys = WL.SIM_RACE_KEYS.slice();                        // best first, No race last (M); with no numbers the Stats table's order
    if (basis) keys.sort(function (a, z) {
      var ba = a === WL.BASELINE_RACE, bz = z === WL.BASELINE_RACE, va = vals[a], vz = vals[z];
      if (ba !== bz) return ba ? 1 : -1;
      if (va == null || vz == null) return va == null ? (vz == null ? 0 : 1) : -1;
      return vz - va;
    });
    var h = '<div><h3>Race <span class="meta">' + (basis === 'rank' ? 'DPS of ' + esc(s.short) + ' in the ranking' + (base != null ? ' · vs no race' : '')
      : basis === 'quick' ? 'DPS of the quick estimate · vs the best race' : 'the race of the Stats table') + '</span></h3>' +
      '<div class="racelist" role="radiogroup" aria-label="Your race">';
    keys.forEach(function (r) {
      var R = WL.RACES[r] || { name: r }, v = vals[r], isBase = r === WL.BASELINE_RACE, rac = (R.racials || []).map(function (y) { return y.name; }).join(', ');
      var vs = v == null ? '' : isBase ? 'base' : base != null ? sg(v - base) : best ? (r === best ? 'best' : sg(v - vals[best])) : '';
      h += '<label class="' + (r === cur ? 'on' : '') + '"><input type="radio" name="edRace" value="' + esc(r) + '"' + (r === cur ? ' checked' : '') + '>' +
        (icon('race_' + r, R.name) || '<span class="ico noico" aria-hidden="true">–</span>') + '<span class="r">' + esc(R.name) + '</span>' +
        '<span class="rd">' + (v == null ? '' : f1(v)) + '</span><span class="rv">' + vs + '</span>' +
        '<span class="rn" title="' + esc(rac || 'No racials') + '">' + esc(rac || (isBase ? 'no racials (the baseline)' : '')) + '</span></label>';
    });
    h += '</div></div>';
    var mr = A.myRace, can = !!cur && cur !== WL.BASELINE_RACE;
    h += '<div class="fl"><label class="c edrankfor"><span class="lb">Rank the builds for ' + esc(can ? raceName(cur) : 'this race') + ' too</span>' +
      '<input type="checkbox" data-edx="rankfor"' + (can && mr === cur ? ' checked' : '') + (can ? '' : ' disabled') + '></label></div>';
    h += '<p class="note">' + (best ? 'Best race for ' + esc(basis === 'rank' ? s.short : b.short) + ': <b>' + esc(raceName(best)) + '</b>. ' : '') +
      'The same race as in the Stats table. Faction does not matter in the sim, only stats and racials.' +
      (mr ? ' The ranking is ranked for ' + esc(raceName(mr)) + '.' : ' The ranking shows each build with its best race.') + '</p>';
    return h;
  }
  function setRace(r) {                                        // = the Stats race; Rank for stays as it is (as on index.html)
    var tr = $('t_race'); if (!tr || tr.value === r) return;
    tr.value = r; tr.dispatchEvent(new Event('change', { bubbles: true }));
    queue();
  }
  function setRankFor(r) {
    var m = $('myRace'); if (!m) return;
    m.value = r || ''; m.dispatchEvent(new Event('change', { bubbles: true }));
    queue();
  }

  // ---------- 2 Build, 3 Talents ----------
  function startNote() {
    var ed = edState(), s = srcBuild();
    if (!s) return ed.held ? 'A build of yours that a game patch made illegal: fix it here, then press <b>Add to the ranking</b>.'
      : 'A new build of your own: empty, or from a build code.';
    if (s.custom) return 'Your build <b>' + esc(s.short) + '</b>' + (ed.editing ? ': <b>Update in the ranking</b> (step 8) saves the changes and sims them; <b>Add as a new build</b> keeps them as another build.' : '.');
    var n = String(s.notes || '').replace(/^\s*\d+\/\d+\/\d+\.\s*/, ''), first = n.split(/\.\s+/)[0];
    return 'Started from <b>' + esc(s.short) + '</b>' + (first ? ' — ' + esc(first.replace(/\.$/, '')) + '.' : '.');
  }
  function diffHtml() {
    var b = edState().b, s = srcBuild(); if (!b || !s) return '';
    var ch = WL.TALENTS.filter(function (t) { return (b.talents[t.key] || 0) !== (s.talents[t.key] || 0); });
    return '<h3>Changed from ' + esc(s.short) + '</h3>' + (ch.length ? '<div class="diff">' + ch.map(function (t) {
      var was = s.talents[t.key] || 0, now = b.talents[t.key] || 0;
      return '<span>' + icon('talent_' + t.key, t.name) + esc(t.name) + '</span><span class="n meta">' + was + ' → ' + now + '</span>' +
        '<span class="n">' + (now > was ? '+' : '−') + Math.abs(now - was) + '</span>';
    }).join('') + '</div>' : '<p class="note">Nothing yet: click the talents above.</p>');
  }

  // ---------- 8 Sim your build: the steps at a glance ----------
  function pressed(kind) { var b = qs('#quickbar button[data-' + kind + '][aria-pressed="true"]'); return b ? b.textContent.trim() : ''; }
  function actLabel(b, a) { try { return WL.actionLabel(b, a); } catch (e) { return (WL.ACTIONS[a] && WL.ACTIONS[a].label) || a; } }
  function sumHtml() {
    var ed = edState(), b = ed.b, c = A.cfg || {}, f = c.fight || {}, tr = $('t_race'), w = worth();
    var pets = { imp: 'Imp', succubus: 'Succubus', felhunter: 'Felhunter', voidwalker: 'Voidwalker' }, rot = b.rotation || [], last = rot[rot.length - 1];
    var t = f.targets || 1, n = rot.length, tot = points(b);
    var v = {
      1: [tr && tr.selectedIndex >= 0 ? tr.options[tr.selectedIndex].text : '–', A.myRace ? 'ranked for ' + raceName(A.myRace) : 'ranked by best race'],
      2: [b.short || '–', (b.pet ? pets[b.pet] + ' out' : 'no pet') + ' · ' + (b.sacrifice ? pets[b.sacrifice] + ' sacrificed' : 'none sacrificed')],
      3: [splitOf(b).affliction + '/' + splitOf(b).demonology + '/' + splitOf(b).destruction, tot + ' of 51 points'],
      4: [n + ' action' + (n === 1 ? '' : 's') + (norm(b.ranks) ? ' · ranks' : '') + (norm(b.timeline) ? ' · timeline' : ''), last ? 'ends with ' + actLabel(b, last) : ''],
      5: [pressed('qgear') || '–', 'every build'], 6: [pressed('qside') || 'Your own', 'every build'],
      7: [(f.duration || '–') + ' s · ' + t + ' target' + (t > 1 ? 's' : ''), 'every build'],
    };
    var h = '<table class="dt t edsteps"><tbody>' + [1, 2, 3, 4, 5, 6, 7].map(function (k) {
      return '<tr class="pick" data-edstep="' + k + '" title="Go to step ' + k + ': ' + STEPL[k] + '"><td class="meta">' + k + ' · ' + STEPL[k] + '</td><td><b>' + esc(v[k][0]) + '</b></td>' +
        '<td class="meta">' + esc(v[k][1]) + '</td></tr>';
    }).join('') + '</tbody></table>';
    var row = w.kind === 'row';
    h += '<div class="kv"><span>' + (row ? 'In the ranking' : 'Quick estimate') + '</span><span class="m est">' + (w.kind ? f1(w.dps) + ' DPS · ' + esc(raceName(w.race))
      : w.q && w.q.old ? 'out of date: press Quick estimate again' : 'not yet: press Quick estimate') + '</span>' +
      (w.kind && w.vs != null ? '<span>vs the ranking\'s best' + (row ? '' : ' (same fights)') + '</span><span class="m ' + (w.vs >= 0 ? 'd-good' : 'd-bad') + '">' +
        (row && Math.abs(w.vs) < 0.005 ? 'the best' : (w.vs >= 0 ? '+' : '−') + Math.abs(w.vs).toFixed(2) + '%') + '</span>' : '') +
      (w.pos ? '<span>' + (row ? 'Rank' : 'Would rank') + '</span><span class="m">#' + w.pos + ' of ' + w.of + '</span>' : '') + '</div>';
    return h;
  }

  // ---------- touches on app.js's markup (right after renderEditor) ----------
  function decorate() {
    var ed = edState(), b = ed.b; if (!b) return;
    var p = $('edPts');
    if (p) { var tot = points(b); p.innerHTML = splitHtml(b) + '<span class="edtot"> · ' + tot + ' / 51 points' + (tot < 51 ? ' · ' + (51 - tot) + ' left' : '') + '</span>'; }
    each(document.querySelectorAll('#edTrees .tcell .rk'), function (r) {   // "2/5": the points; "/5" shows on hover (M's small badge)
      var m = /^(\d+)\/(\d+)$/.exec(r.textContent); if (m) r.innerHTML = '<b>' + m[1] + '</b><i>/' + m[2] + '</i>';
    });
    var apl = $('edApl');
    if (apl) each(apl.children, function (li, i) {
      if (li.classList.contains('meta') || li.querySelector('.grip')) return;
      li.setAttribute('draggable', 'true'); li.setAttribute('data-apli', String(i));
      li.insertAdjacentHTML('afterbegin', '<span class="grip" aria-hidden="true" title="Drag to reorder">⠿</span>');
    });
    tlBox();
    decorateList();
  }
  // The fight timeline sits at the end of Advanced (APL), as in M. The box opens when a timeline comes in (switched on, or a
  // build that has one is loaded; that open is not remembered as the user's choice), and its summary is tagged while one is on.
  function tlBox() {
    var rb = $('edRulesBox'), b = edState().b, on = !!(b && b.timeline), tag = qs('#edRulesBox .edtltag');
    if (tag) tag.hidden = !on;
    if (on && !S.tlOn && rb && !rb.open) { S.autoOpen = true; rb.open = true; }
    S.tlOn = on;
  }
  function decorateList() {                                   // #edList: the DPS of each build of yours, the open one, the draft
    var list = $('edList'), ed = edState(), b = ed.b; if (!list || !b) return;
    each(list.querySelectorAll('.edx'), function (x) { x.parentNode.removeChild(x); });
    each(list.children, function (li) {
      var e = li.querySelector('[data-edit]'), held = li.querySelector('[data-edheld]');
      if (e) {
        var key = e.getAttribute('data-edit'), c = buildOf(key), row = rowOf(key);
        li.classList.toggle('on', key === ed.editing);
        var nb = li.querySelector('b'); if (nb && c && !nb.__ed) { nb.textContent = c.short; nb.__ed = 1; }
        e.insertAdjacentHTML('beforebegin', '<span class="edx edsp">' + (c ? splitHtml(c) : '') + '</span><span class="edx n edv' + (row ? '' : ' meta') + '">' +
          (row ? f1(row.dps) : 'not simmed') + '</span>');
      } else if (held) li.classList.add('held');
    });
    var d = draft();
    if (d && !d.saved) {
      list.insertAdjacentHTML('afterbegin', '<li class="edx draft"><b>' + esc(d.name) + '</b><span class="ytag">draft</span><span class="edsp">' + d.splitHtml + '</span>' +
        '<span class="n edv meta">' + (d.est != null ? 'est. ' + f1(d.est) : 'not saved') + '</span></li>');
    }
    var none = list.querySelector('li.meta:not(.edx)'); if (none) none.hidden = !!(d && !d.saved);
  }

  // ---------- painting my boxes (one frame after the change; only while the build view is shown) ----------
  function chgTags() {
    var ch = changed();
    [2, 3, 4].forEach(function (n) { var t = qs('#bs-' + n + ' .bsh .edchg'); if (t) t.hidden = !ch[n]; });
  }
  function paint() {
    var ed = edState(); if (!ed.b || !$('bs-1')) return;
    if (N.view() !== 'build') { S.stale = true; return; }
    S.stale = false;
    setHtml(qs('#editor .edest'), estHtml());
    setHtml(qs('#editor .edrace'), raceHtml());
    setHtml(qs('#editor .edstart'), startNote());
    setHtml(qs('#editor .eddiff'), diffHtml());
    setHtml(qs('#editor .edsum'), sumHtml());
    simNames(ed);
    chgTags();
    decorateList();
  }
  function tick() {
    S.q = 0;
    if (!A) return;
    try { emitDraft(); paint(); } catch (e) { N.note('editor:paint', e); }
  }
  function queue() { if (!S.q) S.q = requestAnimationFrame(tick); }

  // ---------- Add to the ranking (round 372: was "Sim! (add mine)" next to "Add to the sheet") ----------
  // The names follow what the editor holds: a build of yours being edited → "Update in the ranking" + "Add as a new build".
  function simNames(ed) {
    var sm = $('edSimMine'), sn = $('edSimNew'), sv = $('edSaveNew'), mine = !!ed.editing;
    var t = mine ? 'Update in the ranking' : 'Add to the ranking';
    if (sm && sm.textContent !== t) {
      sm.textContent = t;
      sm.title = mine ? 'Saves the changes to your build and sims it at once: its row in the ranking is updated' : 'Saves the build in the editor and sims it at once: it joins the ranking';
      var fb = qs('#cfoot [data-proxy="edSimMine"]'); if (fb) { fb.textContent = t; fb.title = sm.title; }   // the column's footer copy (column.js)
    }
    if (sn) { sn.hidden = !mine; sn.disabled = !sv || sv.disabled; }
  }
  function simMine(asNew) {
    if (A.running) { N.toast('A sim is running: wait for it to finish, or press Stop.', 2600); return; }
    if (A.quickRunning) { N.toast('Wait for the quick estimate to finish.', 2200); return; }
    var sv = $(asNew ? 'edSaveNew' : 'edSave'), run = $('runBtn'), ed = edState();
    if (!sv || sv.disabled) { N.toast('Fix the checks first.', 2200); revealIn('edErrs'); return; }
    if (!asNew && !ed.editing && !ed.held && draft() === null) {         // a build of the ranking, unchanged: no copy of it is added
      if (A.dirty && run && !run.disabled) { run.click(); return; }   // the settings changed: Sim! runs the ranking again, this build in it
      N.toast('This build is already in the ranking: change something first.', 2800); return;
    }
    sv.click();                                                // app.js: edSave() (adds the build, or updates yours; asNew: edSave(true))
    if (run && !run.disabled) run.click();                     // app.js: Sim! (only the new build is simmed when the settings are unchanged)
  }

  // ---------- listeners ----------
  function inView(el) {
    if (!el || !el.getClientRects().length || N.view() !== 'build') return false;
    var r = el.getBoundingClientRect(), box = el.closest('#cbody'), c = box ? box.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    return r.bottom > Math.max(0, c.top) && r.top < Math.min(window.innerHeight, c.bottom);
  }
  function focusLane() {
    var l = $('edTlLane'), b = edState().b; if (!l || !b || !b.timeline) return;
    try { l.focus({ preventScroll: true }); } catch (e) { l.focus(); }
  }
  function ptsTo(n) {                                          // #edPtsOut under the "Value of each point" button that was pressed
    var out = $('edPtsOut'), slot = qs('#bs-' + n + ' .ptslot');
    if (out && slot && out.parentNode !== slot) slot.appendChild(out);
  }
  function listen() {
    var ed = $('editor'); if (!ed) return;
    ed.addEventListener('click', function (e) {                // capture: before app.js's document handler
      var t = e.target; if (!t || !t.closest) return;
      if (t.closest('[data-proxy="edPoints"]')) { S.inProxy = true; ptsTo(8); setTimeout(function () { S.inProxy = false; }, 0); }
      else if (t.closest('#edPoints') && !S.inProxy) ptsTo(3);
    }, true);
    ed.addEventListener('click', function (e) {
      var t = e.target, x; if (!t || !t.closest) return;
      if (t.closest('#edSimMine')) { e.preventDefault(); simMine(); return; }
      if (t.closest('#edSimNew')) { e.preventDefault(); simMine(true); return; }   // round 372
      if ((x = t.closest('tr[data-edstep]'))) { N.focusStep(+x.getAttribute('data-edstep')); return; }   // core keeps the frame (steps 5-7); #bs-n scroll only #cbody
      if ((x = t.closest('[data-edx]'))) {
        var k = x.getAttribute('data-edx');
        if (k === 'books') revealIn('o_bookRanks', 'center');
        else if (k === 'code') { revealIn('edCode', 'center'); try { $('edCode').focus({ preventScroll: true }); } catch (y) { $('edCode').focus(); } }
        return;
      }
      if (t.closest('#edTlLane [data-tlmove], #edTlPal [data-tlnew], #edTlSel [data-tlnudge]')) setTimeout(focusLane, 0);
    });
    ed.addEventListener('change', function (e) {
      var t = e.target; if (!t) return;
      if (t.name === 'edRace' && t.checked) setRace(t.value);
      else if (t.getAttribute && t.getAttribute('data-edx') === 'rankfor') { var tr = $('t_race'); setRankFor(t.checked && tr ? tr.value : ''); }
    });
    ed.addEventListener('input', function (e) { if (e.target && e.target.id === 'edName') queue(); });
    var lane = $('edTlLane'); if (lane) lane.addEventListener('drop', function () { setTimeout(focusLane, 0); });
    // drag and drop in the APL list (as app.js does it in the simple list #edRot)
    var apl = $('edApl');
    if (apl) {
      var marks = function () { each(apl.querySelectorAll('.dropabove,.dropbelow'), function (x) { x.classList.remove('dropabove', 'dropbelow'); }); };
      apl.addEventListener('dragstart', function (e) {
        var li = e.target.closest && e.target.closest('li[data-apli]'); if (!li) return;
        S.aplFrom = +li.getAttribute('data-apli'); li.classList.add('dragging');
        try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'apl:' + S.aplFrom); } catch (x) { /* some browsers */ }
      });
      apl.addEventListener('dragover', function (e) {
        var li = e.target.closest && e.target.closest('li[data-apli]'); if (!li || S.aplFrom == null) return;
        e.preventDefault(); marks();
        var r = li.getBoundingClientRect(); li.classList.add(e.clientY < r.top + r.height / 2 ? 'dropabove' : 'dropbelow');
      });
      apl.addEventListener('drop', function (e) {
        var li = e.target.closest && e.target.closest('li[data-apli]'), b = edState().b; if (!li || S.aplFrom == null || !b) return;
        e.preventDefault();
        var from = S.aplFrom, to = +li.getAttribute('data-apli'), r = li.getBoundingClientRect();
        if (e.clientY >= r.top + r.height / 2) to++;
        S.aplFrom = null;
        var item = b.rotation.splice(from, 1)[0]; if (to > from) to--;
        b.rotation.splice(to, 0, item); A.renderEditor();
      });
      apl.addEventListener('dragend', function () { marks(); if (S.aplFrom == null) return; S.aplFrom = null; A.renderEditor(); });
    }
    // #edMsg (app.js's message line, in step 2) also as a toast when it is out of sight
    var msg = $('edMsg');
    if (msg && window.MutationObserver) new MutationObserver(function () {
      var tx = msg.textContent.trim(); if (tx && !inView(msg)) N.toast(tx, 2800);
    }).observe(msg, { childList: true, characterData: true, subtree: true });
    // the Advanced (APL) box: open or closed as last time
    var rb = $('edRulesBox');
    if (rb) {
      if (N.store('edApl')) rb.open = true;
      rb.addEventListener('toggle', function () {
        if (S.autoOpen) { S.autoOpen = false; if (rb.open) return; }   // opened for a timeline (tlBox): not the user's choice
        N.store('edApl', rb.open ? 1 : null);
      });
    }
  }

  WL.NEWUI.module('editor', {
    init: function (api) {
      A = api;
      N.provide('draft', draft);
      ['editor', 'bs-1', 'bs-2', 'bs-3', 'bs-4', 'bs-8'].forEach(function (id) { ownScroll($(id)); });   // static markup: there already
      ['edStart', 'renderEditor'].forEach(function (nm) {
        N.on('after:' + nm, function () {
          if (nm === 'edStart') S.tlOn = false;                 // another build came in: its timeline opens Advanced (tlBox)
          try { decorate(); } catch (e) { N.note('editor:decorate', e); }
          queue();
        });
      });
      ['renderQuickOut', 'renderPts', 'renderRuleEd', 'renderTimeline', 'render', 'renderTotals', 'renderSetupBar', 'initSettings'].forEach(function (nm) { N.on('after:' + nm, queue); });
      N.on('view', function (v) { if (v === 'build') { S.stale = true; queue(); } });
      N.on('step', function (n) {
        each(document.querySelectorAll('#editor .bsec'), function (s) { s.classList.toggle('cur', s.id === 'bs-' + n); });
      });
    },
    ready: function () {
      listen();
      try { decorate(); } catch (e) { N.note('editor:decorate', e); }
      queue();
    },
  });
})();
