// app/new/ranking.js (P2): the ranking (#buildPanel, #results) and the compare tray, layout M's rows. Markup:
// app/new/html/30-ranking.html; look: app/new/ranking.css.
//
// What it does
//  - NEWUI.provide('ranking', fn): core's render override calls it instead of app.js's render(). It does render's first
//    lines (#moveNote, renderRefBar, renderQuickOut when a sheet build is in the editor), then draws the head and the rows
//    into #results (never the classic details rows: the dock shows a row's details). Core emits 'render' afterwards.
//  - Rows: tr.row[data-id="buildKey|race"] (app.js's openShared and Copy results read them), with button[data-pin],
//    button[data-races] (one-race mode) and button[data-editcopy]: app.js handles those clicks as on index.html.
//    Show all races off: one row per build (its best race, or the Rank for race) with "+4 races" (race sub-rows, each a
//    row of its own). Show all races on: one column per race (click a head: Rank for that race; click a number: that
//    race's row) and the no-race baseline.
//  - Selection: a click on a row (not on its buttons) goes on to app.js as on index.html (so its "click outside closes
//    the menu" handlers run); the render it starts makes the clicked row / race number the selection (NEWUI.select)
//    instead of opening classic details; a click on a spell icon also emits 'spell' ({ id, spell }) for the dock. The row
//    app.js opens (a share link) is adopted as the selection. The selection always points at a row or number the table
//    shows (else the same build's listed row, else the #1 row). Race numbers and race heads take Enter / Space.
//  - "vs #1" (or "vs ref" when NEWUI.rowRef is set: "Rows vs this one"), the reference run's +/- % (refRun), rank moves,
//    "N builds hidden" with Show them all, the draft row (NEWUI.get('draft'), P7), + New build, load a build code, the
//    legend, Notes (the classic footnote), the tray (pins A-D, Clear, Compare n/4 -> the dock's Compare tab).
//  - ▲▼ under each DPS number (M): the change since the run before (api.prevRun, the numbers of app.js's rank moves),
//    when the since-pop's "Show ▲▼ in the table" is on (NEWUI.store('showDelta'), default on; 'showDelta' event). It takes
//    the ± error's place (the error stays in the number's title); a number with no value in the run before (a new build,
//    the no-race baseline) shows nothing there; a reference-run change keeps its place. Off: the ± error as before.
//  - Density: roomy / narrow / tight (classes on #results), from the table's natural widths, checked again (next frame)
//    when the ranking's width changes.
// Events: emits 'spell' ({ id, spell } or null); listens to 'select', 'spell', 'view', 'provide', after:renderQuickOut /
// renderEditor / edStart (the draft row), 'showDelta'. Storage: wfs.new.rankNotes (Notes open), wfs.new.showDelta (read;
// the legend's "hide" sets it false and emits 'showDelta', as the since-pop's switch does).
(function () {
  'use strict';
  if (!(window.WL && WL.NEWUI)) return;
  var N = WL.NEWUI, A = null;
  function $(id) { return document.getElementById(id); }
  var RACE_ORDER = ['orc', 'undead', 'human', 'gnome', 'troll'];   // M's columns: the two best races first
  var TAGS = 'ABCD';
  var PIN_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M10.5 1.5 14.5 5.5 13 6l-2.6 2.6.4 3.4-1.3 1.3L7 10.8 3.2 14.6l-.8-.8L6.2 10 3.7 7.5 5 6.2l3.4.4L11 4z"/></svg>';
  var st = {
    rmAsk: null,                                  // round 372: the build key whose ✕ asks "Remove? Yes / No"
    sig: '', dens: 'roomy', W: null, spell: null, want: null, emitSpell: null, inRender: false, nc: 8, mode: 'one',
    titles: {}, ids: new WeakMap(), nid: 0, spells: new WeakMap(), raf: 0, w0: 0,
  };
  function objId(o) { if (!o || typeof o !== 'object') return 0; var v = st.ids.get(o); if (!v) { v = ++st.nid; st.ids.set(o, v); } return v; }
  function esc(s) { return A.esc(s == null ? '' : s); }
  function f1(x) { return A.fmt(x, 1); }
  function sg(d) { return (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d).toFixed(2) + '%'; }   // a real minus sign (as M)
  function baseKey(k) { var m = /^x\d:(\w+)$/.exec(k); return m ? m[1] : k; }
  function races() {
    var k = WL.RACE_KEYS || [];
    return RACE_ORDER.filter(function (r) { return k.indexOf(r) >= 0; }).concat(k.filter(function (r) { return RACE_ORDER.indexOf(r) < 0; }));
  }
  function raceName(r) { return (WL.RACES[r] || {}).name || r; }
  function table() { return $('results'); }
  function panel() { return $('buildPanel'); }

  // ---------- cells ----------
  function splitHtml(b) {
    var p = String(A.split(b)).split('/');
    return '<span class="tsplit" title="Talent points: Affliction / Demonology / Destruction"><span class="ta">' + p[0] + '</span><span class="sl">/</span><span class="td">' +
      p[1] + '</span><span class="sl">/</span><span class="tx">' + p[2] + '</span></span>';
  }
  function raceIco(race, tip) {
    if (race === WL.BASELINE_RACE) return '<span class="ico noico" title="No race: Human base stats, no racials (baseline)">–</span>';
    return A.icon('race_' + race, tip || raceName(race)) || '<span class="ico noico"></span>';
  }
  function petsHtml(b) {
    var h = (b.pet ? A.icon('pet_' + b.pet, 'Active: ' + b.pet) : '') +
      (b.sacrifice ? '<span class="sac" title="Sacrificed: ' + esc(b.sacrifice) + '">' + A.icon('pet_' + b.sacrifice, 'Sacrificed ' + b.sacrifice) + '</span>' : '');
    return h ? '<span class="pets">' + h + '</span>' : '<span class="nopet" title="No pet">–</span>';
  }
  // the tree tags ("best Affliction", always shown) are app.js's, with their help text, in full words (round 344, Xn: "since there's
  // so much space on the right cant we shift everything so we can fit the full words"; round 343 shortened them to Affli / Demo /
  // Destro). Never cut: ranking.css lets the name column take the line's whole width.
  var TREE_SHORT = null;
  function treeTags(r) {
    var m = String(A.buildName(r, true)).match(/<span class="ctag t-[a-z]+"[^>]*>[^<]*<\/span>/g);
    return m ? m.join('') : '';
  }
  // the reference run's change (app.js's tag and help text; the words "vs ref" are left out: the legend names it). It sits
  // under the DPS number (as index.html shows it next to the DPS), never on the build cell's second line, which is cut.
  function refHtml(r) { return String(A.refTag(r) || '').replace(' vs ref</span>', '</span>'); }
  function errRef(r) { var ref = refHtml(r); return '± ' + f1(r.dpsErr) + (ref ? ' ' + ref : ''); }
  // ▲▼ (M): on = the switch is on and there is a run before. prevOf = that run's DPS for this build and race (none for
  // the no-race baseline and for builds that were not in it).
  function deltaOn() { return N.store('showDelta') !== false && !!A.prevRun; }
  function prevOf(r) { if (!A.prevRun || A.isBase(r)) return null; var v = (A.prevRun[r.build.key] || {})[r.race]; return typeof v === 'number' && isFinite(v) ? v : null; }
  function dltHtml(r) {
    var p = prevOf(r); if (p == null) return '';
    var d = r.dps - p, tt = (d >= 0 ? '+' : '−') + f1(Math.abs(d)) + ' DPS since the run before (' + f1(p) + ' → ' + f1(r.dps) + '); this run ± ' + f1(r.dpsErr) + ' (95% confidence)';
    if (Math.abs(d) < 0.05) return '<span class="dl same" title="No change since the run before (' + f1(p) + ' DPS)"></span>';
    return '<span class="dl ' + (d > 0 ? 'up' : 'down') + '" title="' + esc(tt) + '">' + (d > 0 ? '▲' : '▼') + f1(Math.abs(d)) + '</span>';
  }
  // the line under a one-race number (the main row, a race sub-row): the reference change keeps today's line, else ▲▼
  function under1(r) { return deltaOn() && !refHtml(r) ? dltHtml(r) : errRef(r); }
  function errTip(r) { return deltaOn() && !refHtml(r) ? ' · ± ' + f1(r.dpsErr) + ' DPS' : ''; }
  // the rank move: ▲n / ▼n before the number (as M); "same place" shows nothing, its help text goes on the # cell
  function noCell(m, n) {
    var tag = String(A.moveTag(m) || ''), same = /class="mv same"/.test(tag), tt = same ? /title="([^"]*)"/.exec(tag) : null;
    return '<td class="no"' + (tt ? ' title="' + tt[1] + '"' : '') + '>' + tag + n + '</td>';
  }
  // "Spells & damage": app.js's strip (its icons, bars, % and tooltips), each slot marked with its spell for the click,
  // the 5th and later marked for the tight density, which shows a "+N" chip instead.
  function spellsHtml(r) {
    var c = st.spells.get(r); if (c != null) return c;
    var html = '';
    try { html = A.prioDamage(r, r.avgDuration || (r.firstFight && r.firstFight.duration)) || ''; } catch (e) { N.note('ranking:spells', e); }
    var tpl = document.createElement('template'); tpl.innerHTML = html;
    var byName = {}, amt = {};
    Object.keys(r.bySpell || {}).forEach(function (k) { var b = baseKey(k), d = r.bySpell[k].dmg || 0; byName[A.spellName(b)] = b; amt[b] = (amt[b] || 0) + d; });
    var pds = tpl.content.querySelectorAll('.pd'), own = tpl.content.querySelectorAll('.pdown > .pd').length, rest = [];
    Array.prototype.forEach.call(pds, function (pd, i) {
      var img = pd.querySelector('img.ico'), two = pd.querySelector('.ico2'), key = null, name = '';
      if (two) { key = (amt.baneOfDoom || 0) >= (amt.baneOfAgony || 0) ? 'baneOfDoom' : 'baneOfAgony'; name = two.getAttribute('aria-label') || ''; }
      else if (img) { name = img.getAttribute('alt') || ''; key = byName[name] || null; }
      if (key) pd.setAttribute('data-spell', key);
      if (i >= 4) { pd.classList.add('x5'); var p = pd.querySelector('.pct'); rest.push(name + (p ? ' ' + p.textContent : '')); }
    });
    var sep = tpl.content.querySelector('.pdsep'); if (sep && own >= 4) sep.classList.add('x5');
    var out = '<span class="pdrow">' + tpl.innerHTML + (rest.length ? '<span class="pdmore" title="' + esc('Also: ' + rest.join(' · ')) + '">+' + rest.length + '</span>' : '') + '</span>';
    st.spells.set(r, out);
    return out;
  }
  // the pins that can be compared, in pin order: A-D are the first four of these (the Compare tab uses the same rule)
  function cmpPins() { return A.results ? Object.keys(A.pins).filter(function (k) { return !!A.bestRow(k); }) : []; }
  function pinBtn(bk, short, letter) {
    var on = !!A.pins[bk];
    return '<button type="button" class="pinb' + (on ? ' on' : '') + '" data-pin="' + esc(bk) + '" aria-pressed="' + on + '" title="' +
      (on ? 'Pinned: always shown, whatever the cut-off. Click to unpin.' : 'Pin: keep this build shown when a cut-off hides builds behind the best') +
      (letter ? ' Pin ' + letter + ' in the compare tray.' : on ? '' : '. The first four pins can be compared.') + '" aria-label="' + (on ? 'Unpin ' : 'Pin ') + esc(short) + '">' + PIN_SVG + (letter || '') + '</button>';
  }

  // ---------- the head ----------
  function headHtml(all, refR) {
    var T = st.titles, h = '<tr><th class="pin" title="' + esc(T.pin) + '"></th><th class="no">#</th><th class="bh" title="' + esc(T.bh) + '">Build</th><th class="pc">Pets</th>';
    if (all) {
      h += races().map(function (x) {
        var R = WL.RACES[x] || {}, on = A.myRace === x, rac = (R.racials || []).map(function (y) { return y.name; }).join(', ');
        return '<th class="race' + (on ? ' on' : '') + '" data-race="' + x + '" tabindex="0" title="' + esc(raceName(x) + (R.faction ? ' (' + R.faction + ')' : '') + (rac ? ': ' + rac : '') + '. ' +
          (on ? 'The list is ranked for this race: click to rank each build by its best race again.' : 'Click: rank the list for ' + raceName(x) + '.') +
          ' A number in this column: that race\'s analytics below.') + '">' +
          raceIco(x) + esc(raceName(x)) + '<span class="fac">' + esc(R.faction || '') + '</span></th>';
      }).join('') + '<th class="race base" title="' + esc(T.vnr) + '">No race<span class="fac">best race adds</span></th>';
    } else h += '<th class="race on dh">DPS<span class="fac">± error</span></th>';
    h += refR ? '<th class="vs ref" data-rk="unref" tabindex="0" title="' + esc('Each row against ' + refR.build.short + ' (' + raceName(refR.race) + ', ' + f1(refR.dps) + ' DPS), set with Rows vs this one. Click: back to vs #1') + '">vs ref</th>'
      : '<th class="vs" title="DPS against the #1 row">vs #1</th>';
    if (!all) h += '<th class="vs vnr" title="' + esc(T.vnr) + '">vs no race</th>';
    return h + '<th class="sp" title="' + esc(T.sp) + '">Spells &amp; damage</th></tr>';
  }

  // ---------- the rows ----------
  function vsCell(r, top, refR, all) {
    if (refR) {
      if (A.id(r) === A.id(refR)) return '<td class="vs top">ref</td>';
      return '<td class="vs' + (r.dps > refR.dps ? ' up' : '') + '">' + sg((r.dps / refR.dps - 1) * 100) + '</td>';
    }
    var d = (r.dps / top - 1) * 100;
    if (Math.abs(d) < 1e-9) return '<td class="vs top">' + (all ? 'top' : 'best') + '</td>';
    return '<td class="vs' + (d > 0 ? ' up' : '') + '">' + sg(d) + '</td>';
  }
  function mainRowHtml(r, i, top, ctx) {
    var b = r.build, bk = b.key, key = A.id(r), all = ctx.all, pi = ctx.pinKeys.indexOf(bk), letter = pi >= 0 && pi < 4 ? TAGS[pi] : '';
    var others = all ? [] : A.otherRaces(r), open = !all && A.racesShown(bk), nReal = others.filter(function (x) { return !A.isBase(x); }).length;
    // first line: talent split, name, then the row's own "Edit a copy" (a small button in its own place at the line's end,
    // never over the text). Second line, by importance: race, yours, +4 races, the "ref" row marker, the tree tags; the name
    // column is as wide as its longest line, so nothing on it is cut
    var h = '<tr class="row' + (b.custom ? ' yours' : '') + '" tabindex="0" data-id="' + esc(key) + '" aria-expanded="false">' +
      '<td class="pin">' + pinBtn(bk, b.short, letter) + '</td>' +
      noCell(ctx.moves[bk], i + 1) +
      '<td class="bn" title="' + esc(b.name || b.short) + '"><div class="l1">' + splitHtml(b) + '<b>' + esc(b.short) + '</b>' +
        '<button type="button" class="xs act" data-editcopy="' + esc(bk) + '" title="' + (b.custom ? 'Edit this build in the build editor' : 'Edit a copy in the build editor') + '">' +
        (b.custom ? 'Edit this build' : 'Edit a copy') + '</button>' + (b.custom ? rmHtml(b) : '') + '</div><div class="l2">' +
        raceIco(r.race, raceName(r.race) + (A.myRace ? ' (the race you rank for)' : ' (best race for this build)')) +
        '<span class="rn">' + esc(raceName(r.race)) + (A.myRace && !all ? ' (ranked)' : '') + '</span>' + (b.custom ? '<span class="ytag">yours</span>' : '') +
        (others.length ? '<button type="button" class="morer" data-races="' + esc(bk) + '" aria-expanded="' + open + '" title="' + (open ? 'Hide' : 'Show') +
          ' the other races and the no-race baseline">+' + nReal + ' races ' + (open ? '▴' : '▾') + '</button>' : '') +
        (ctx.refR && A.id(ctx.refR) === key ? '<span class="ctag ref" title="Rows vs this one: every row shows its DPS against this row">ref</span>' : '') + treeTags(r) + '</div></td>' +
      '<td class="pc">' + petsHtml(b) + '</td>';
    if (all) {
      var best = A.bestRow(bk), b0 = A.baseRow(bk), dOn = deltaOn();
      h += races().map(function (x) {
        var c = ctx.byId[bk + '|' + x]; if (!c) return '<td class="c">–</td>';
        var dB = best ? (c.dps / best.dps - 1) * 100 : 0, d1 = (c.dps / top - 1) * 100, rp = A.racePct(c), isBest = best && c === best, rr = ctx.refRun ? ((ctx.refRun.by || {})[bk] || {})[x] : null;
        var cid = bk + '|' + x, ref = refHtml(c);
        var tip = raceName(x) + ': ' + f1(c.dps) + ' ± ' + f1(c.dpsErr) + ' DPS (mean of ' + A.fmt(c.iterations) + ' fights)' +
          (isBest ? ' · this build\'s best race' : best ? ' · ' + sg(dB) + ' vs ' + raceName(best.race) : '') + (Math.abs(d1) < 1e-9 ? ' · the #1 DPS' : ' · ' + sg(d1) + ' vs #1') +
          (rp != null ? ' · ' + sg(rp) + ' vs no race' : '') +
          (rr > 0 ? ' · reference run ' + f1(rr) + ' DPS (' + sg((c.dps / rr - 1) * 100) + ')' : '') + '. Click: this race\'s analytics below';
        // under the number: the change vs the reference run when one is set (every race), else ▲▼ when on, else the best
        // race's ± error
        return '<td class="c' + (isBest ? ' best' : '') + (A.myRace === x ? ' col' : '') + '" data-id="' + esc(cid) + '"' + (cid !== key ? ' tabindex="0"' : '') + ' title="' + esc(tip) + '">' + f1(c.dps) +
          '<span class="u2">' + (ref || (dOn ? dltHtml(c) : isBest ? '± ' + f1(c.dpsErr) : '')) + '</span></td>';
      }).join('');
      if (b0) {
        var add = best ? (best.dps / b0.dps - 1) * 100 : null;
        h += '<td class="c base" data-id="' + esc(A.id(b0)) + '" tabindex="0" title="' + esc('No race (Human base stats, no racials): ' + f1(b0.dps) + ' ± ' + f1(b0.dpsErr) + ' DPS' +
          (add != null ? ' · ' + raceName(best.race) + ' adds ' + sg(add) : '') + '. Click: the baseline\'s analytics below') + '">' + f1(b0.dps) +
          '<span class="u2 add">' + (add != null ? sg(add) : '') + '</span></td>';
      } else h += '<td class="c base">–</td>';
    } else {
      h += '<td class="c one" title="Mean of ' + A.fmt(r.iterations) + ' fights; ± = 95% confidence of the mean' + errTip(r) + '">' + f1(r.dps) + '<span class="u2">' + under1(r) + '</span></td>';
    }
    h += vsCell(r, top, ctx.refR, all);
    if (!all) h += String(A.raceCell(r)).replace('<td class="', '<td class="vs vnr ');
    h += '<td class="sp">' + spellsHtml(r) + '</td></tr>';
    if (open) others.forEach(function (x) { h += raceRowHtml(x, r, top, ctx); });
    return h;
  }
  // a race sub-row (Show all races off, "+4 races" open): app.js's raceRow content in M's look
  function raceRowHtml(x, main, top, ctx) {
    var base = A.isBase(x), dB = (x.dps / main.dps - 1) * 100, key = A.id(x);
    var rac = base ? '— baseline: Human base stats, no racials' : (WL.RACES[x.race].racials || []).map(function (y) { return y.name; }).join(', ');
    return '<tr class="row racerow' + (base ? ' baserow' : '') + '" tabindex="0" data-id="' + esc(key) + '" aria-expanded="false">' +
      '<td class="pin"></td><td class="no"></td>' +
      '<td class="bn">' + raceIco(x.race) + ' <b>' + esc(raceName(x.race)) + '</b> <span class="meta rcl" title="' + esc(rac) + '">' + esc(rac) + '</span></td>' +
      '<td class="pc"></td>' +
      '<td class="c" title="Mean of ' + A.fmt(x.iterations) + ' fights; ± = 95% confidence of the mean' + errTip(x) + '">' + f1(x.dps) + '<span class="u2">' + under1(x) + '</span></td>' +
      vsCell(x, top, ctx.refR, false) + String(A.raceCell(x)).replace('<td class="', '<td class="vs vnr ') +
      '<td class="sp"><span class="meta rvs">' + sg(dB) + ' vs ' + esc(raceName(main.race)) + '</span></td></tr>';
  }
  function hiddenHtml(nc) {
    var hid = A.hiddenBuilds(), top = A.best(), cut = (A.cfg.options || {}).showWithinPct;
    if (!hid.length) return '';
    return '<tr class="hidnote"><td></td><td></td><td colspan="' + (nc - 2) + '" class="meta">' + hid.length + ' more build' + (hid.length > 1 ? 's are' : ' is') +
      ' simulated but hidden (more than ' + esc(cut) + '% behind the best): ' + hid.map(function (r) {
        return A.split(r.build) + ' ' + esc(r.build.short) + ' ' + f1(r.dps) + ' (' + ((r.dps / top - 1) * 100).toFixed(1) + '%)'; }).join(' · ') +
      '. Change the cut-off in Fight &amp; pets → Advanced (0 = show all), or show a build again by pinning it (📌) while the cut-off is 0. ' +
      '<button type="button" class="link" data-rk="showall" title="Sets Show builds within % of best (Fight &amp; pets → Advanced) to 0">Show them all</button></td></tr>';
  }
  // Round 372 (Xn: "add an easy way to remove custom builds straight from the build section ... instead of having to go into
  // the build editor to remove it"; picked: a ✕ on the row that asks first). A row of yours gets a ✕ after "Edit this build";
  // it turns into "Remove? Yes / No" in the same place; Yes removes the build from the sheet and this browser (app.js
  // edRemove, as the editor's Remove); No, Escape or a click anywhere else puts the ✕ back.
  function rmHtml(b) {
    var k = esc(b.key), n = esc(b.short);
    if (st.rmAsk === b.key) return '<span class="rmask" role="group" aria-label="Remove ' + n + '?">Remove?' +
      '<button type="button" class="xs danger" data-rk="rmyes" data-key="' + k + '" title="Removes ' + n + ' from the sheet and from this browser">Yes</button>' +
      '<button type="button" class="xs" data-rk="rmno" title="Keep it">No</button></span>';
    return '<button type="button" class="xs act rm" data-rk="rm" data-key="' + k + '" aria-label="Remove ' + n + '" title="Remove ' + n + ' (asks first)">✕</button>';
  }
  function rmAsk(key) {
    if (st.rmAsk === key) return;
    st.rmAsk = key; st.sig = '';                  // the rows are drawn again with the question (or the ✕)
    A.render();
    if (key) { var y = document.querySelector('#results [data-rk="rmyes"]'); if (y) try { y.focus({ preventScroll: true }); } catch (e) { y.focus(); } }
  }
  function newRowHtml(nc) {
    return '<tr class="newrow"><td></td><td></td><td colspan="' + (nc - 2) + '"><button type="button" class="xs" data-proxy="edNew" data-proxy-reveal title="Start an empty build in the build editor">+ New build</button>' +
      ' <span class="meta">or <b>Edit a copy</b> of any row · your builds join this ranking, kept in this browser · ' +
      '<button type="button" class="link" data-rk="code" title="A build code (WFB1:…) or a Wowhead talent link, in the build editor">load a build code</button></span></td></tr>';
  }
  function draftHtml(nc) {
    var d = null;
    try { d = N.get('draft'); } catch (e) { d = null; }
    if (!d) return '';
    var est = typeof d.est === 'number' && isFinite(d.est), pos = d.pos != null ? d.pos : '';
    return '<tr class="pend"><td></td><td class="no">' + esc(pos) + (pos !== '' ? '?' : '') + '</td><td colspan="' + (nc - 2) + '"><span class="ytag">draft</span><b>' + esc(d.name || 'Your build') + '</b>' +
      (d.splitHtml ? ' ' + d.splitHtml : '') + (d.race ? ' <span class="meta">· ' + raceIco(d.race) + ' ' + esc(raceName(d.race)) + ' ·</span>' : '') +
      (est ? ' <span class="meta">quick estimate</span> <b class="est">' + f1(d.est) + '</b>' + (pos !== '' ? ' <span class="meta">· would rank #' + esc(pos) + ' ·</span>' : '')
        : ' <span class="meta">no quick estimate yet ·</span>') +
      ' <button type="button" class="xs primary" data-rk="draft" title="Step 8 of the build editor: sim your build, it joins the ranking">Sim it ›</button></td></tr>';
  }

  // ---------- the draw ----------
  // The ids the table shows: every listed row; with Show all races off the race sub-rows of the builds whose races are
  // open; with it on every race number and the no-race number of the listed builds.
  function shownIds(rows, all, byId) {
    var s = {}, rk = races();
    rows.forEach(function (r) {
      var bk = r.build.key; s[A.id(r)] = 1;
      if (all) { rk.forEach(function (x) { if (byId[bk + '|' + x]) s[bk + '|' + x] = 1; }); var b0 = A.baseRow(bk); if (b0) s[A.id(b0)] = 1; }
      else if (A.racesShown(bk)) A.otherRaces(r).forEach(function (x) { s[A.id(x)] = 1; });
    });
    return s;
  }
  // The selection always points at something the table shows (then a row or a number is marked, and the dock / the Sim
  // bar's chips name what is marked). Order: what a click asked for (st.want: a row, a race number, a spell icon), a row
  // the page opened (a share link, a run, app.js's own row click), the current selection. One that is not shown (Rank for
  // changed, Show all races turned off, a race sub-row closed, a cut-off) moves to the same build's listed row, else to the
  // #1 row.
  function adopt(rows, byId, all) {
    var open = A.open, keys = Object.keys(open).filter(function (k) { return open[k]; }), cur = N.sel, shown = shownIds(rows, all, byId);
    var want = st.want; st.want = null;
    var fresh = keys.filter(function (k) { return k !== cur; });
    var next = want && shown[want.id] ? want.id : fresh.length ? fresh[fresh.length - 1] : cur;
    if (next && !shown[next]) {
      var bk = next.slice(0, next.lastIndexOf('|')), main = rows.filter(function (r) { return r.build.key === bk; })[0];
      next = main ? A.id(main) : null;
    }
    if (!next && rows.length) next = A.id(rows[0]);
    if (!next) return;
    if (keys.length !== 1 || keys[0] !== next) { Object.keys(open).forEach(function (k) { delete open[k]; }); open[next] = true; }
    if (next !== cur) N.select(next, true);
    if (want && want.spell && next === want.id) { st.spell = { id: next, spell: want.spell }; st.emitSpell = { id: next, spell: want.spell }; }
  }
  function signature(rows, all, refR) {
    var o = A.cfg.options || {};
    return [objId(A.results), A.results.length, all ? 1 : 0, A.myRace || '', rows.map(A.id).join(','), JSON.stringify(A.raceOpen), Object.keys(A.pins).join(','),
      A.refRun ? A.refRun.at : '', refR ? A.id(refR) : '', objId(A.prevRun), deltaOn() ? 1 : 0, o.showWithinPct || 0].join('|');
  }
  function draw() {
    var t = table(), tb = t && t.tBodies[0]; if (!tb) return;
    var rows = A.rowsForView(), all = !!A.allRaces, byId = {};
    A.results.forEach(function (r) { byId[A.id(r)] = r; });
    adopt(rows, byId, all);
    var refR = N.rowRef ? byId[N.rowRef] || null : null;
    var sig = signature(rows, all, refR);
    if (sig === st.sig) { markSel(); drawDraft(); drawTray(byId); return; }   // only the selection changed
    st.sig = sig; st.mode = all ? 'races' : 'one';
    var nc = st.nc = all ? 4 + races().length + 3 : 8;                 // pin, #, build, pets + races + no race, vs, spells
    t.classList.toggle('races', all);
    t.tHead.innerHTML = headHtml(all, refR);
    if (!rows.length) { tb.innerHTML = '<tr><td colspan="' + nc + '" class="meta">Simulating…</td></tr>'; st.W = null; drawLegend(all); drawTray(byId); return; }
    var top = A.best(), ctx = { all: all, byId: byId, refR: refR, refRun: A.refRun, moves: A.rankMoves(), pinKeys: cmpPins() };
    tb.innerHTML = rows.map(function (r, i) { return mainRowHtml(r, i, top, ctx); }).join('') + hiddenHtml(nc) + newRowHtml(nc);
    drawDraft();
    drawLegend(all);
    drawTray(byId);
    markSel();
    fit();
  }
  function drawDraft() {
    var tb = table() && table().tBodies[0]; if (!tb || !tb.querySelector('tr.newrow')) return;
    var html = draftHtml(st.nc), old = tb.querySelector('tr.pend');
    if (old && old.__html === html) return;
    if (old) old.remove();
    if (!html) return;
    var tmp = document.createElement('tbody'); tmp.innerHTML = html;
    var row = tmp.firstElementChild; row.__html = html;
    tb.insertBefore(row, tb.querySelector('tr.hidnote') || tb.querySelector('tr.newrow'));
  }
  function drawLegend(all) {
    var p = panel(), el = p && p.querySelector('.rkleg'); if (!el) return;
    var R = A.refRun;
    el.innerHTML = (all ? '<span><span class="sw best"></span>best race</span><span title="Click a race in the head: rank the list for it. Click a number: that race\'s analytics below.">click a race: rank for it</span>'
      : '<span><b>+4 races</b>: every race of a build</span>') +
      (R ? '<span title="' + esc(R.label || '') + '"><span class="refd" style="color:var(--good)">±%</span> under the DPS: vs the reference run of ' +
        esc(new Date(R.at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })) + '</span>' : '') +
      (deltaOn() ? '<span class="dlleg" title="The DPS each number gained or lost since the run before (its ± error is in its tooltip). On / off: Show ▲▼ in the table, in the popup of the Sim bar"><b class="up">▲</b><b class="down">▼</b> under the DPS: change since the run before · ' +
        '<button type="button" class="link" data-rk="hidedelta" title="Show the ± error under the DPS again (on again: Show ▲▼ in the table, in the popup of the Sim bar)">hide</button></span>' : '');
  }
  function drawTray(byId) {
    var p = panel(), t = p && p.querySelector('.tray'); if (!t) return;
    var keys = Object.keys(A.pins);
    if (!keys.length) { t.hidden = true; t.innerHTML = ''; return; }
    var first = cmpPins().slice(0, 4), n = first.length;
    var h = '<span class="tl">Pinned</span><span class="new">new</span>' + first.map(function (k, i) {
      var r = A.mainRow(k) || A.bestRow(k), b = r.build;
      return '<span class="tchip"><span class="tg t' + TAGS[i] + '">' + TAGS[i] + '</span><b>' + esc(b.short) + '</b><span class="n">' + f1(r.dps) + '</span>' +
        '<button type="button" data-pin="' + esc(k) + '" aria-pressed="true" title="Unpin" aria-label="Unpin ' + esc(b.short) + '">✕</button></span>';
    }).join('');
    for (var i = first.length; i < 4; i++) h += '<span class="slot">' + TAGS[i] + ' · pin a row</span>';
    if (keys.length > n) h += '<span class="slot more" title="Only the first four pinned builds with results are compared; the other pins still keep their builds shown in the ranking">+' + (keys.length - n) + ' more pinned</span>';
    h += '<span class="end"><button type="button" class="ghost xs" data-rk="unpin" title="Unpin every build">Clear</button><button type="button" class="' + (n >= 2 ? 'primary ' : '') +
      'sm" data-rk="compare"' + (n < 2 ? ' disabled title="Pin at least two rows"' : ' title="Compare the pinned builds in the analytics under the table"') + '>Compare ' + n + '/4</button></span>';
    t.innerHTML = h; t.hidden = false;
  }
  // the selected row (and in the race columns another race's number when that one is selected: framed), the spell shown
  // in the dock; aria-selected on the selected row, aria-expanded = its analytics are the ones shown (index.html's open)
  function markSel() {
    var t = table(); if (!t) return;
    var sel = N.sel, sp = st.spell;
    Array.prototype.forEach.call(t.querySelectorAll('tbody tr.row'), function (tr) {
      var id = tr.getAttribute('data-id'), cell = null;
      Array.prototype.forEach.call(tr.querySelectorAll('td.c[data-id]'), function (td) {
        var tid = td.getAttribute('data-id'), on = tid === sel && sel !== id;
        td.classList.toggle('selc', on); if (on) td.setAttribute('aria-current', 'true'); else td.removeAttribute('aria-current');
        if (tid === sel) cell = td;
      });
      var on = id === sel || !!cell;
      tr.classList.toggle('sel', on);
      if (on) tr.setAttribute('aria-selected', 'true'); else tr.removeAttribute('aria-selected');
      tr.setAttribute('aria-expanded', String(on));
      Array.prototype.forEach.call(tr.querySelectorAll('.pd[data-spell]'), function (pd) { pd.classList.toggle('on', !!sp && sp.id === id && pd.getAttribute('data-spell') === sp.spell); });
    });
  }
  // keyboard focus follows the selection (↑ ↓ move it): no second highlighted row
  function followFocus() {
    var t = table(), tb = t && t.tBodies[0], ae = document.activeElement, sel = N.sel;
    if (!tb || !sel || !ae || !tb.contains(ae) || !ae.matches('tr.row, td.c[data-id]')) return;
    var q = CSS.escape(sel), el = tb.querySelector('td.c[data-id="' + q + '"][tabindex="0"]') || tb.querySelector('tr.row[data-id="' + q + '"]');
    if (el && el !== ae) el.focus({ preventScroll: true });
  }
  // keep the selected row inside the ranking's own scroll box (arrow keys), without moving the page
  function keepInView() {
    var p = panel(), t = table(); if (!p || !t || !N.sel) return;
    if (p.scrollHeight <= p.clientHeight + 1 || getComputedStyle(p).overflowY === 'visible') return;
    var tr = t.querySelector('tbody tr.sel'); if (!tr) return;
    var pb = p.getBoundingClientRect(), rb = tr.getBoundingClientRect(), head = t.tHead ? t.tHead.getBoundingClientRect().height : 0;
    var tray = p.querySelector('.tray'), trayH = tray && !tray.hidden ? tray.getBoundingClientRect().height : 0;
    if (rb.top < pb.top + head) p.scrollTop -= pb.top + head - rb.top;
    else if (rb.bottom > pb.bottom - trayH) p.scrollTop += rb.bottom - (pb.bottom - trayH);
  }

  // ---------- density: roomy (7 spell slots, bigger icons) / narrow (5) / tight (4 + "+N", shorter names) ----------
  function avail() {
    var t = table(), box = t && t.parentNode; if (!box) return 0;
    return Math.max(box.clientWidth, parseFloat(getComputedStyle(t).minWidth) || 0);
  }
  function densFor(w) { var W = st.W; return !W || w >= W.roomy ? 'roomy' : w >= W.narrow ? 'narrow' : 'tight'; }
  function applyDens(d) { var t = table(); if (!t) return; st.dens = d; t.classList.toggle('narrow', d !== 'roomy'); t.classList.toggle('tight', d === 'tight'); }
  function fit() {
    var t = table(); if (!t || !t.querySelector('tbody tr.row')) return;
    var av = avail(); if (!av) return;                                  // not shown now: the observer measures when it is
    var cl = t.classList, w = function () { return Math.ceil(t.getBoundingClientRect().width) + 2; };
    cl.add('measure'); cl.remove('narrow', 'tight');
    var roomy = w(); cl.add('narrow'); var narrow = w(); cl.remove('measure');
    st.W = { roomy: roomy, narrow: narrow }; st.w0 = av;
    applyDens(densFor(av));
  }
  function watch() {
    var p = panel(); if (!p) return;
    var later = function () {
      if (st.raf) return;
      st.raf = requestAnimationFrame(function () {                       // never inside the observer's own callback
        st.raf = 0;
        var av = avail(); if (!av || Math.abs(av - st.w0) < 2) return;
        if (!st.W) { fit(); return; }
        st.w0 = av; var d = densFor(av); if (d !== st.dens) applyDens(d);
      });
    };
    if (window.ResizeObserver) new ResizeObserver(later).observe(p);
    else window.addEventListener('resize', later);
    if (document.fonts) {                                               // a font that arrives late changes the widths
      var tm = 0, refit = function () { clearTimeout(tm); tm = setTimeout(function () { requestAnimationFrame(fit); }, 30); };
      if (document.fonts.ready) document.fonts.ready.then(refit);
      if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', refit);
    }
  }

  // ---------- clicks ----------
  function rankFor(race) {
    var s = $('myRace'); if (!s) return;
    s.value = A.myRace === race ? '' : race;
    s.dispatchEvent(new Event('change', { bubbles: true }));
  }
  // capture phase on #results: a click on a row (not on its buttons) notes what it asks for (st.want: the row, a race
  // number, a spell icon) and goes on as on index.html: the page's other click handlers see it (menus close as on
  // index.html), app.js opens / closes the row and renders, and adopt() makes the wanted id the selection (never the
  // classic details: the provider draws none). If no render came, the click selects by itself right after.
  function onTable(ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var th = t.closest('thead th[data-race]'); if (th) { rankFor(th.getAttribute('data-race')); return; }
    if (t.closest('thead th[data-rk="unref"]')) { N.setRowRef(null); return; }
    var tr = t.closest('tr.row'); if (!tr || !tr.hasAttribute('data-id')) return;
    if (t.closest('button, a, input, select, textarea, label')) return;   // pins, races, Edit a copy: app.js
    var rid = tr.getAttribute('data-id'), cell = t.closest('td.c[data-id]'), pd = t.closest('.pd[data-spell]');
    st.want = pd ? { id: rid, spell: pd.getAttribute('data-spell') } : { id: cell ? cell.getAttribute('data-id') : rid };
    var w = st.want;
    setTimeout(function () { if (st.want === w) N.select(w.id); }, 0);   // no render came (nothing should stop it): select now
  }
  // Enter / Space on a focused race number or race head = its click (app.js's own key handler would click the whole row)
  function onTableKey(ev) {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    var t = ev.target; if (!t || !t.matches || !t.matches('td.c[data-id], thead th[data-race], thead th[data-rk]')) return;
    ev.preventDefault(); ev.stopPropagation();
    t.click();
  }
  function onPanel(ev) {
    var b = ev.target && ev.target.closest && ev.target.closest('[data-rk]'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-rk');
    if (a === 'notes') { setNotes(!notesOpen()); return; }
    if (a === 'showall') { var s = $('showPct'); if (s) { s.value = '0'; s.dispatchEvent(new Event('change', { bubbles: true })); } return; }
    if (a === 'code') { if (N.reveal('edCode', { flash: true })) { var c = $('edCode'); if (c) c.focus({ preventScroll: true }); } return; }
    if (a === 'draft') { N.focusStep(8); return; }
    if (a === 'unpin') { Object.keys(A.pins).forEach(function (k) { delete A.pins[k]; }); A.savePins(); A.render(); A.showStale(); return; }
    if (a === 'compare') { N.reveal('compare'); return; }
    if (a === 'hidedelta') { N.store('showDelta', false); N.emit('showDelta', false); return; }
    if (a === 'rm') { rmAsk(b.getAttribute('data-key')); return; }                                  // round 372
    if (a === 'rmno') { rmAsk(null); return; }
    if (a === 'rmyes') {
      if (A.running) { N.toast('A sim is running: wait for it to finish, or press Stop.', 2600); return; }
      var key = b.getAttribute('data-key'), bd = WL.BUILDS.filter(function (x) { return x.key === key; })[0];
      st.rmAsk = null; st.sig = '';
      if (bd) { A.edRemove(key); N.toast('Removed "' + bd.short + '".', 2200); } else A.render();
      return;
    }
  }
  function notesOpen() { var f = panel() && panel().querySelector('.tnote .foot'); return !!f && !f.hidden; }
  function setNotes(on, keep) {
    var p = panel(); if (!p) return;
    var f = p.querySelector('.tnote .foot'), b = p.querySelector('[data-rk="notes"]');
    if (f) f.hidden = !on;
    if (b) { b.setAttribute('aria-expanded', String(!!on)); b.textContent = on ? 'Hide notes' : 'Notes'; }
    if (keep !== false) N.store('rankNotes', on ? true : null);
  }

  N.module('ranking', {
    init: function (api) {
      A = api;
      var t = table(), p = panel();
      // the classic help texts, word for word, from the partial's head (the head is redrawn with them)
      if (t && t.tHead) ['pin', 'bh', 'vnr', 'sp'].forEach(function (c) { var th = t.tHead.querySelector('th.' + c); st.titles[c] = th ? th.getAttribute('title') || '' : ''; });
      N.provide('ranking', function () {
        st.inRender = true;
        try {
          var moves = A.rankMoves(), mn = $('moveNote');
          if (mn) mn.hidden = !Object.keys(moves).length;
          A.renderRefBar();
          if (A.ed && A.ed.b && !A.quickRunning) A.renderQuickOut();     // the quick-sim panel can show a sheet build's results
          draw();
        } finally { st.inRender = false; }
        var sp = st.emitSpell; st.emitSpell = null;
        if (sp) N.emit('spell', sp);                                    // a spell icon was clicked: the dock opens Damage with it
      });
      if (t) { t.addEventListener('click', onTable, true); t.addEventListener('keydown', onTableKey); }
      if (p) p.addEventListener('click', onPanel);
      document.addEventListener('click', function (e) {                // round 372: a click anywhere else puts the ✕ back
        if (st.rmAsk && !(e.target.closest && e.target.closest('.rmask, [data-rk="rm"]'))) rmAsk(null);
      }, true);
      document.addEventListener('keydown', function (e) { if (st.rmAsk && e.key === 'Escape') rmAsk(null); });
      N.on('select', function (id) {
        if (st.spell && st.spell.id !== id) st.spell = null;
        markSel(); keepInView(); followFocus();
      });
      // the run line stays one line on wide screens (ranking.css): its full text on hover
      var rm = $('runMeta');
      if (rm && window.MutationObserver) {
        var tip = function () { var s = rm.textContent.trim(); if (rm.title !== s) rm.title = s; };
        new MutationObserver(tip).observe(rm, { childList: true, characterData: true, subtree: true }); tip();
      }
      N.on('spell', function (s) { st.spell = s && s.id ? { id: s.id, spell: s.spell } : null; markSel(); });
      var redraft = function () { if (!st.inRender) drawDraft(); };
      ['after:renderQuickOut', 'after:renderEditor', 'after:edStart', 'view', 'draft'].forEach(function (ev) { N.on(ev, redraft); });
      N.on('provide', function (name) { if (name === 'draft') redraft(); });
      N.on('showDelta', function () { if (A.results && !st.inRender) draw(); });   // the switch: the signature has it
      if (N.store('rankNotes')) setNotes(true, false);
      watch();
    },
    ready: function () { if (!st.W) requestAnimationFrame(fit); },
  });
})();
