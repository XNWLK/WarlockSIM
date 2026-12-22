// app/new/dock.js (P3): the dock, the analytics of the selected row (#dock, #dockbar, #dockbody). Markup:
// app/new/html/40-dock.html; look: app/new/dock.css. Round 322, package P3 (plan section 3 "P3 Dock core").
//
// What it does
//  - The frame: wide windows fit the dock to its open tab (dock.css: as tall as its content, at most the window under
//    the Sim bar; the page grows and scrolls). The drag handle #dkHandle sets a height of its own instead (kept in
//    wfs.new.dockH, class .dkset on #work; the page scrolls along so the handle stays under the pointer); double-click
//    it, Home on it or the ⋯ menu's "Fit to the open tab" go back to fit. Fold / Open (#dkFold, kept in
//    wfs.new.dockFold) sets .folded on #work (dock.css has its grid rows).
//  - The title row #dkWho (race, build name, DPS ±, the build's facts) and the action row #dkActs: Share this build
//    (data-share), Rows vs this one (NEWUI.setRowRef), Edit a copy (data-editcopy), the ⋯ menu (Compare with another
//    build = data-cmp, Show this row in the table, Fit to the open tab). app.js handles data-share / data-editcopy /
//    data-cmp itself (its document click handler).
//  - The tab bar #dkTabs from the registry NEWUI.dockTabs() and one host per tab in #dockbody (div.dkhost#dkPane-<tab>,
//    data-reveal="dock:<tab>"). A direct child of #dockbody with data-reveal="dock:<tab>" (P4's #compare, #gbNext) is
//    shown only while that tab is open. #compare.open follows the Compare tab (P0.md deviation 3).
//  - The five core tabs, built from WL.APP.detailParts(r) (the classic detail tab bodies, nothing recomputed that app.js
//    already shows): Overview, Damage, Talents & rotation, Timeline & log, Mana & health. Every classic detail block is
//    placed in one of them; a block this module does not know (a later app.js addition) is added at the end of the tab of
//    its classic part, so nothing goes missing. The classic Stat weights card is left to the Stat weights tab (P4).
//  - Cache: the detail parts per row (row object, results, run settings, Rank for, gear mode, book ranks, and a counter
//    bumped by the clicks that change them: show the maths, log mode, timeline options); only the open tab is rendered,
//    and only when its key changed.
//  - Revealers: 'dock' (every value: unfold, open that tab) and 'unfold:dock'.
//  - The 'spell' event (P2: a spell icon in the ranking, { id, spell }): opens Damage with that spell highlighted on that
//    row; ✕ in the note clears it and emits 'spell' null (the ranking unmarks the icon).
// For other packages
//  - NEWUI.get('foldDock')               -> folds / opens the dock (the D key, P1); ('foldDock', true | false) sets it.
//    Returns the new state. NEWUI.get('dockFolded') -> true when folded. A change emits 'dockFolded' (folded).
//  - NEWUI.get('dockTab')                -> the open tab's name; NEWUI.get('dockTab', name) opens that tab (unfolds).
//    A switch emits 'dockTab' (name, prev).
//  - NEWUI.get('dockReset')              -> the dock fits its open tab again (P5's Layout popup; = double-click the handle).
//  - NEWUI.dockTab(name, { label, icon, order, render(r, host), enabled(), title, count | cnt, head() })
//    label / title / count may be functions; count() -> a short text after the label (e.g. '2/4'); icon = the inner
//    markup of a 16 x 16 line icon (stroke = currentColor). render(r, host) of another package's tab is called when its
//    tab is shown (again) or the shown row / the results change; the package keeps its box up to date in between.
//    head() -> markup for the title row while that tab is open (P4's Compare: the pinned builds), or null / '' for the
//    selected row's title.
//  - [data-dk="<tab>"] anywhere in the dock: a click opens that tab. [data-dkstep="n"]: NEWUI.focusStep(n).
(function () {
  'use strict';
  if (!(window.WL && WL.NEWUI)) return;
  var N = WL.NEWUI, api = null;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(x, d) { return api ? api.fmt(x, d) : String(x); }
  function num(x, d) { return fmt(x, d).replace(/\.0+$/, ''); }          // 4.0 -> 4, 13.2 stays
  function sg(x, d) { return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d == null ? 2 : d); }
  function slice(a) { return Array.prototype.slice.call(a || []); }

  // ---------- the tabs: M's order, labels and 16 px line icons ----------
  var TABIC = {
    overview: '<rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/>',
    damage: '<path d="M2 4h11M2 8h8M2 12h5"/>',
    talents: '<circle cx="8" cy="3" r="1.6"/><circle cx="3.5" cy="13" r="1.6"/><circle cx="12.5" cy="13" r="1.6"/><path d="M8 4.6V8M8 8L4.3 11.5M8 8l3.7 3.5"/>',
    timeline: '<path d="M2 4h5M5 8h7M3 12h9"/><path d="M14 2v12" opacity=".5"/>',
    mana: '<path d="M8 2c2.5 3.2 4 5.3 4 7.2A4 4 0 0 1 4 9.2C4 7.3 5.5 5.2 8 2z"/>',
    weights: '<path d="M8 2v12M4 14h8M3 5h10M3 5l-1.5 4h3zM13 5l-1.5 4h3z"/>',
    upgrades: '<path d="M8 13V3M4 7l4-4 4 4"/><path d="M3 14h10" opacity=".5"/>',
    compare: '<rect x="2" y="3" width="5" height="10" rx="1"/><rect x="9" y="3" width="5" height="10" rx="1"/>',
    charts: '<path d="M2 14h12"/><path d="M2 11l3.5-4 3 2.5L14 3"/>',   // round 373: the Charts section is a tab now
  };
  var LABEL = { overview: 'Overview', damage: 'Damage', talents: 'Talents & rotation', timeline: 'Timeline & log', mana: 'Mana & health',
    weights: 'Stat weights', upgrades: 'Upgrades', compare: 'Compare', charts: 'Charts' };
  // round 373: Charts (70-charts.html, included in #dockbody, data-reveal dock:charts) gets its tab from fallbacks(), before Compare
  var ORDER = { overview: 10, damage: 20, talents: 30, timeline: 40, mana: 50, weights: 60, upgrades: 70, charts: 75, compare: 80 };
  var MINE = { overview: 1, damage: 1, talents: 1, timeline: 1, mana: 1 };

  var S = { tab: 'overview', hl: '', hlId: '', hlOn: '', hlScroll: false, folded: false, statsOpen: false, tok: 0, shows: 0, ready: false, fb: {}, mine: {}, tabsHtml: '', lastMs: 0 };

  // ---------- rows ----------
  function rowOf(id) { var L = api.results || []; for (var i = 0; i < L.length; i++) if (api.id(L[i]) === id) return L[i]; return null; }
  // The row the dock shows: the selected one (NEWUI.sel), else a single open row (a share link opens one), else the
  // ranking's first row.
  function curRow() {
    var L = api.results || [], r;
    if (!L.length) return null;
    if (N.sel && (r = rowOf(N.sel))) return r;
    var o = api.open || {}, ks = Object.keys(o).filter(function (k) { return o[k]; });
    if (ks.length === 1 && (r = rowOf(ks[0]))) return r;
    var v = api.rowsForView();
    return v[0] || L[0];
  }
  function raceName(r) { return (WL.RACES[r.race] || {}).name || r.race; }
  function durOf(r) { return r.avgDuration || (r.firstFight && r.firstFight.duration) || 1; }
  function baseKey(k) { return String(k).replace(/^x\d:/, ''); }
  function schoolOf(k, b) { var m = /--sch-([\w-]+)/.exec(api.schoolColor(k, b) || ''); return m ? m[1] : 'phys'; }
  var SCHN = { shadow: 'Shadow', fire: 'Fire', phys: 'Physical', item: 'Items' };
  function schools(r) {
    var sc = {}, tot = 0, pet = 0;
    Object.keys(r.bySpell || {}).forEach(function (k) {
      var d = r.bySpell[k].dmg || 0; if (!(d > 0)) return;
      var s = schoolOf(k, r.build); sc[s] = (sc[s] || 0) + d; tot += d;
      if (baseKey(k).indexOf('pet:') === 0) pet += d;
    });
    var order = Object.keys(sc).sort(function (a, b) { return sc[b] - sc[a]; });
    return { sc: sc, tot: tot, pet: pet, order: order };
  }
  function petName(k) { return k ? api.petName(k) : ''; }            // app.js's PET_NAMES ('succubus' → 'Succubus')
  function stoneName(b) { try { return WL.OILS[WL.stoneKey(b, api.runCfg)].name; } catch (e) { return ''; } }
  // the spell clicked in the ranking: highlighted on that row only (the ranking marks its icon on that row too)
  function hlOf(r) { return S.hl && r && api.id(r) === S.hlId ? S.hl : ''; }
  function hlMatch(k) {
    var h = S.hlOn; if (!h) return false;
    var bk = baseKey(k);
    return k === h || bk === h || (h === 'bane' && /^baneOf(Doom|Agony)$/.test(bk));
  }

  // ---------- the detail parts, cached per row ----------
  var serial = typeof WeakMap === 'function' ? new WeakMap() : null, nser = 0;
  function sid(o) { if (!o || typeof o !== 'object' || !serial) return 0; var v = serial.get(o); if (!v) { v = ++nser; serial.set(o, v); } return v; }
  function stamp(r) {
    var c = api.cfg || {}, o = c.options || {};
    return [sid(r), sid(api.results), (api.results || []).length, sid(api.runCfg), api.myRace || '', c.gearMode || '', o.bookRanks ? 1 : 0, S.tok].join(':');
  }
  var PARTS = typeof Map === 'function' ? new Map() : null;
  function parts(r) {
    var id = api.id(r), k = stamp(r), e = PARTS && PARTS.get(id);
    if (e && e.k === k) { PARTS.delete(id); PARTS.set(id, e); return e; }
    var p = api.detailParts(r);
    e = { k: k, T: p.T || {}, head: p.head || '' };
    if (PARTS) { PARTS.delete(id); PARTS.set(id, e); while (PARTS.size > 16) PARTS.delete(PARTS.keys().next().value); }
    return e;
  }

  // ---------- classic blocks -> M's boxes ----------
  function frag(html) { var t = document.createElement('template'); t.innerHTML = html || ''; return t.content; }
  function one(html) { return frag(html).firstElementChild; }
  function div(cls) { var d = document.createElement('div'); if (cls) d.className = cls; return d; }
  // Where each classic block goes: the detail part (T.<part>) and its heading decide the tab.
  var ROUTE = {
    overview: function (t) { return /^Summary/.test(t) ? 'damage' : /^Stat weights/.test(t) ? (N.dockTab('weights') ? '' : 'overview') : 'overview'; },
    gear: 'overview', stats: 'overview', damage: 'damage', mana: 'mana', log: 'timeline', build: 'talents',
    fight: function (t) { return /^(DoTs at the end|Buff & debuff uptime)/.test(t) ? 'damage' : 'timeline'; },
  };
  function blocks(html) {
    return slice(frag(html).children).map(function (el) { var h = el.querySelector('h2'); return { el: el, title: h ? h.textContent.replace(/\s+/g, ' ').trim() : '', used: false }; });
  }
  function gather(P, tab) {
    var out = [];
    Object.keys(P.T).forEach(function (part) {
      var R = ROUTE[part] || 'overview';
      blocks(P.T[part]).forEach(function (b) { if ((typeof R === 'function' ? R(b.title) : R) === tab) { b.part = part; out.push(b); } });
    });
    return out;
  }
  function take(list, test) {
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (!b.used && (typeof test === 'function' ? test(b) : test.test(b.title))) { b.used = true; return b.el; }
    }
    return null;
  }
  // a classic title as M's header: the name in the header's capitals, the rest ("· fight #1 (180.5 s)", "(average per
  // fight)", and any markup after it) as normal-case meta, so units stay lowercase. A title that does not start with
  // plain text keeps its markup.
  function titleHtml(h2) {
    var first = h2.firstChild;
    if (!first || first.nodeType !== 3) return h2.innerHTML;
    var t = first.nodeValue.replace(/\s+/g, ' ').trim(), m = /^(.+?)(?: · | \()/.exec(t);
    var after = slice(h2.childNodes).slice(1).map(function (n) { return n.nodeType === 3 ? esc(n.nodeValue) : n.outerHTML || ''; }).join('').trim();
    if (!t) return h2.innerHTML;
    if (!m) return after ? esc(t) + ' <span class="meta">' + after + '</span>' : esc(t);
    var rest = t.slice(m[1].length).replace(/^ · /, '').trim();
    if (/^\([^()]*\)$/.test(rest)) rest = rest.slice(1, -1);
    return esc(m[1]) + ' <span class="meta">' + esc(rest) + (after ? ' ' + after : '') + '</span>';
  }
  // a classic card (div with an h2) as an M box: the h2 becomes the box's h3 (or o.title), the rest moves in
  function box(el, o) {
    o = o || {};
    var b = div('box' + (o.cls ? ' ' + o.cls : ''));
    if (el) slice(el.classList).forEach(function (c) { if (c !== 'dcard' && c !== 'wide') b.classList.add(c); });   // e.g. .dgear: classic.css styles its inside by it
    if (o.hc) b.style.setProperty('--hc', o.hc);
    var h2 = el && el.querySelector(':scope > h2');
    if (o.title !== false && (o.title != null || h2)) {
      var h3 = document.createElement('h3');
      h3.innerHTML = o.title != null ? o.title : titleHtml(h2);
      if (o.more) h3.insertAdjacentHTML('beforeend', ' ' + o.more);
      b.appendChild(h3);
    }
    if (h2) h2.parentNode.removeChild(h2);
    if (el) while (el.firstChild) b.appendChild(el.firstChild);
    return b;
  }
  function restInto(list, wrap) { list.forEach(function (b) { if (!b.used) { b.used = true; wrap.appendChild(box(b.el)); } }); }
  function link(tab, text) { return N.dockTab(tab) ? '<button type="button" class="link" data-dk="' + tab + '">' + text + '</button>' : ''; }

  // ---------- Overview ----------
  // The scoreboard (style C, the owner's pick): DPS, place, what the race adds; range, before / execute, the damage split,
  // threat, casts per minute. The formulas are app.js detail()'s (its KPI tiles), the help texts its tiles' titles.
  function scoreboard(r) {
    var b = r.build, base = api.isBase(r), F = (api.runCfg && api.runCfg.fight) || {}, top = api.best();
    var view = api.rowsForView(), isTop = top > 0 && r.dps >= top - 1e-9;
    var b0 = base ? null : api.baseRow(b.key), add = b0 ? r.dps - b0.dps : null;
    var ic = base ? '<span class="norace" title="No race: Human base stats, no racials (baseline)">–</span>' : api.icon('race_' + r.race, raceName(r));
    var dur = durOf(r), sp = schools(r), petPct = sp.tot > 0 ? 100 * sp.pet / sp.tot : 0;
    var casts = Object.keys(r.bySpell).filter(function (k) { return !/^(pet:|item:|x\d:)/.test(k) && k !== 'touchOfTheGrave' && k !== 'pet:brand'; })
      .reduce(function (n, k) { return n + (r.bySpell[k].casts || 0); }, 0), apm = dur > 0 ? casts / dur * 60 : 0;
    var lo = r.dpsMin, hi = r.dpsMax, pos = function (v) { return hi > lo ? Math.max(0, Math.min(100, 100 * (v - lo) / (hi - lo))) : 50; };
    var sd = r.dpsSd || 0, exP = r.execPct != null ? r.execPct : (F.executePct != null ? F.executePct : 35);
    var cell = function (label, body, tip) { return '<div' + (tip ? ' title="' + esc(tip) + '"' : '') + '><span class="kl">' + label + '</span>' + body + '</div>'; };
    var l1 = '<div class="l1">' + ic + '<span class="kl">DPS · ' + esc(raceName(r)) + '</span>' +
      '<span class="big" title="Mean of ' + fmt(r.iterations) + ' fights, ± 95% range of that mean">' + fmt(r.dps, 1) + '<small>± ' + fmt(r.dpsErr, 1) + '</small></span>' +
      (isTop ? '<span class="dchip good" title="The best DPS of the table' + (api.myRace ? ' for the race you rank for' : '') + '">#1 <span>top of ' + view.length + '</span></span>'
        : top > 0 ? '<span class="dchip bad" title="DPS behind the best row of the table">▼ ' + fmt(top - r.dps, 1) + ' <span>' + sg(100 * (r.dps / top - 1)) + '% vs top</span></span>' : '') +
      (add != null ? '<span class="dchip ' + (add >= 0 ? 'good' : 'bad') + '" title="What the race adds: this build with no race (Human base stats, no racials) does ' + fmt(b0.dps, 1) + ' DPS">' +
          (add >= 0 ? '▲ ' : '▼ ') + fmt(Math.abs(add), 1) + ' <span>' + sg(100 * add / b0.dps) + '%</span><span>vs no race</span></span>'
        : base ? '<span class="dchip" title="This row is the baseline: Human base stats, no racials">baseline <span>no race</span></span>' : '') +
      '<span class="rt">' + fmt(r.iterations) + ' fights · <b>' + esc(F.duration != null ? F.duration + ' s' : fmt(dur, 0) + ' s') + (WL.durVarText ? ' ' + esc(WL.durVarText(F)) : '') + '</b>' +
        ' · median <b>' + fmt(r.dpsMedian, 1) + '</b> · SD <b>' + fmt(sd, 1) + '</b></span></div>';
    var range = '<span class="row"><span>' + fmt(lo, 0) + '</span><span class="rbar" title="Lowest ' + fmt(lo, 0) + ' · highest ' + fmt(hi, 0) + ' · band = mean ± 1 SD · thin mark = median ' + fmt(r.dpsMedian, 1) + ' · orange = mean ' + fmt(r.dps, 1) + '">' +
      '<i class="band" style="left:' + pos(r.dps - sd).toFixed(1) + '%;width:' + (pos(r.dps + sd) - pos(r.dps - sd)).toFixed(1) + '%"></i><i class="md" style="left:' + pos(r.dpsMedian).toFixed(1) + '%"></i><i class="mn" style="left:' + pos(r.dps).toFixed(1) + '%"></i></span>' +
      '<span>' + fmt(hi, 0) + '</span></span><span class="leg"><span><i class="lmd"></i>median</span><span><i class="lmn"></i>mean</span><span><i class="lsd"></i>± 1 SD</span></span>';
    var pre = r.dpsPre != null ? '<span class="row"><span class="ink">' + fmt(r.dpsPre, 0) + '</span><span class="xbar" title="Above ' + exP + '% boss health: ' + fmt(r.dpsPre, 1) + ' DPS · execute (below ' + exP + '%): ' + fmt(r.dpsExec, 1) + ' DPS">' +
      '<i class="pre" style="width:' + (100 - exP) + '%"></i><i class="exe" style="width:' + exP + '%"></i></span><span class="exn">' + fmt(r.dpsExec, 0) + '</span></span><span class="leg">' + (100 - exP) + '% of the fight | below ' + exP + '%</span>'
      : '<span class="row">–</span>';
    var split = '<span class="row"><span class="kbar">' + sp.order.filter(function (s) { return 100 * sp.sc[s] / sp.tot > 0.3; }).map(function (s) {
      return '<i style="width:' + (100 * sp.sc[s] / sp.tot).toFixed(1) + '%;background:var(--sch-' + s + ')" title="' + esc((SCHN[s] || s) + ' ' + fmt(100 * sp.sc[s] / sp.tot, 1) + '%') + '"></i>'; }).join('') + '</span></span>' +
      '<span class="leg">' + (b.pet ? 'You ' + fmt(100 - petPct, 0) + '% · pet ' + fmt(petPct, 0) + '% · ' + fmt(sp.pet / dur, 1) + ' DPS from the ' + esc(petName(b.pet)) : sp.order.filter(function (s) { return 100 * sp.sc[s] / sp.tot >= 1; }).map(function (s) { return (SCHN[s] || s) + ' ' + fmt(100 * sp.sc[s] / sp.tot, 0) + '%'; }).join(' · ') + ' · no pet') + '</span>';
    var l2 = '<div class="l2">' + cell('Range', range) + cell('Before | execute', pre) +
      cell('Damage', split, 'Share of the total damage: yours (spells, DoTs, items, racials) and your pet\'s (its attacks and spells, and Demonic Brand\'s bonus hits)') +
      cell('Threat / s', r.tps != null ? '<b class="kv2">' + fmt(r.tps, 1) + '</b><span class="leg">' + fmt(100 * r.tps / r.dps, 0) + '% of the DPS</span>' : '<b class="kv2">–</b>',
        'Threat you generate per second: your damage (Searing Pain counts double, less with Demonic Brand), reduced by Suppression. Your pet\'s damage is the pet\'s threat.') +
      cell('Casts / min', '<b class="kv2">' + fmt(apm, 1) + '</b><span class="leg">' + fmt(casts, 0) + ' casts per fight</span>', 'Your casts, Life Taps included (not the pet\'s)') + '</div>';
    return '<div class="kC">' + l1 + l2 + '</div>';
  }
  function chips(r) {
    var s = r.stats || {}, sh = s.schoolSp || {}, sp = schools(r), fire = (sp.sc.fire || 0) > (sp.sc.shadow || 0), w = !!N.dockTab('weights');
    var chip = function (l, v, c, name, tip) {          // tip: the chip's own title (round 327), the Stat weights hint after it
      var t = (tip ? tip + (w ? '. ' : '') : '') + (w ? 'What more ' + name + ' is worth: the Stat weights tab' : '');
      return '<span class="uchip' + (w ? ' go' : '') + '" style="--c:var(' + c + ')"' + (w ? ' data-dk="weights" role="button" tabindex="0"' : '') + (t ? ' title="' + esc(t) + '"' : '') + '>' + l + ' <b>' + v + '</b></span>';
    };
    var extra = fire ? (sh.fire ? ' + ' + fmt(sh.fire, 0) + ' Fire' : '') : (sh.shadow ? ' + ' + fmt(sh.shadow, 0) + ' Shadow' : '');
    var cb = (api.runCfg && api.runCfg.combat) || {}, hitUp = s.hitPctUncapped != null ? s.hitPctUncapped : s.hitPct;
    // Round 327 (user: "i dont know if it recognizes my hit and crit talents correctly"): the build's hit and crit talents by
    // name and points (app.js WL.talentHitCrit, the engine's numbers): Suppression in the hit tip, Malevolence's Shadow crit
    // next to the crit (not when the sheet crit already includes talents), the one-spell crit talents in the crit tip.
    var tc = WL.talentHitCrit ? WL.talentHitCrit(r.build, api.runCfg) : null, sup = tc && tc.hit.value ? tc.hit : null;
    var pts = function (t) { return t.name + ' ' + t.pts + '/' + t.ranks; };
    var hitTip = 'Hit chance vs the boss: ' + num(cb.baseHitPct != null ? cb.baseHitPct : 0, 1) + '% base' +
      (cb.baseHitPct != null ? (sup ? ' + ' + num(sup.value, 1) + '% ' + pts(sup) : '') + ' + ' + num(hitUp - cb.baseHitPct - (sup ? sup.value : 0), 1) + '% from gear, buffs and consumables' + (sup ? '' : ' (no Suppression in this build)') : '') +
      (cb.maxHitPct != null ? ' (cap ' + num(cb.maxHitPct, 0) + '%)' : '');
    var shc = tc ? tc.shadowCrit : 0, cast = tc ? tc.spells.filter(function (t) { return r.bySpell[t.spell]; }) : [];
    var critTip = 'Crit chance of every spell: ' + num(s.critPct, 1) + '% (' + (tc && tc.critIncluded ? 'your sheet crit, buffs and consumables' : 'gear, race, buffs and consumables') + ')' +
      (shc ? '. Shadow spells: ' + num(s.critPct + shc, 1) + '% with ' + pts(tc.malevolence) + ' (+' + num(shc, 1) + '%)'
        : tc && tc.critIncluded ? '. Your sheet crit already includes your talents (the option in Stats), so nothing is added'
        : tc && !tc.malevolence.pts ? '. No Malevolence in this build' : '') +
      cast.map(function (t) { return '. ' + api.spellName(t.spell) + ': ' + num(s.critPct + t.value, 1) + '% with ' + pts(t) + ' (+' + num(t.value, 1) + '%)'; }).join('');
    var critV = num(s.critPct, 1) + '%' + (shc ? '</b> · Shadow <b>' + num(s.critPct + shc, 1) + '%' : '');
    return '<div class="uchips"><span class="ulbl">Stats used</span>' + chip('SP', fmt(s.sp, 0) + extra, '--c-sp', 'spell power') +
      '<span class="uchip' + (w ? ' go' : '') + '" style="--c:var(--c-hit)"' + (w ? ' data-dk="weights" role="button" tabindex="0"' : '') + ' title="' + esc(hitTip + (w ? '. What more hit is worth: the Stat weights tab' : '')) + '">Hit chance <b>' + num(s.hitPct, 1) + '%</b></span>' +
      chip('Crit', critV, '--c-crit', 'crit', critTip) + chip('Haste', num(s.hastePct, 1) + '%', '--c-haste', 'haste') + chip('Int', fmt(s.int, 0), '--c-int', 'Intellect') +
      chip('Spi', fmt(s.spi, 0), '--muted', 'Spirit') + chip('Pierce', fmt(s.pierce, 0), '--c-pierce', 'Spell Pierce') +
      '<span class="meta">gear, race, buffs, consumables and talents · <button type="button" class="link" data-dkstep="5">change in 5 Gear</button></span></div>';
  }
  function spellRows(r, n) {
    var b = r.build, dur = durOf(r), all = Object.keys(r.bySpell), total = all.reduce(function (a, k) { return a + (r.bySpell[k].dmg || 0); }, 0);
    var keys = all.filter(function (k) { return r.bySpell[k].dmg > 0; }).sort(function (a, c) { return r.bySpell[c].dmg - r.bySpell[a].dmg; });
    var topD = keys.length ? r.bySpell[keys[0]].dmg : 0;
    return { n: all.length, html: keys.slice(0, n || keys.length).map(function (k) {
      var x = r.bySpell[k];
      return '<tr data-spell="' + esc(k) + '"' + (hlMatch(k) ? ' class="hl"' : '') + '><td class="nm" title="' + esc(api.spellName(k)) + '">' + api.icon(api.iconKeyOf(k), api.spellName(k), '', api.spellTipByKey(k, b)) + ' ' + esc(api.rankedName ? api.rankedName(k, b) : api.spellName(k)) + '</td>' +
        '<td class="bar"><span class="dkbar"><i style="width:' + (topD ? 100 * x.dmg / topD : 0).toFixed(1) + '%;background:' + api.schoolColor(k, b) + '"></i></span></td>' +
        '<td class="n">' + fmt(total ? 100 * x.dmg / total : 0, 1) + '%</td><td class="n">' + fmt(x.dmg / dur, 1) + '</td></tr>';
    }).join('') };
  }
  function upTop(el, n) {          // the classic uptime grid (label, bar, %) as a short table, highest first
    var out = [], g = el && el.querySelector('.uptime');
    if (g) slice(g.children).forEach(function (c, i, all) {
      if (!c.classList.contains('ulabel')) return;
      var bar = all[i + 1], val = all[i + 2], w = bar && bar.firstElementChild ? parseFloat(bar.firstElementChild.style.width) || 0 : 0;
      out.push({ label: c, bar: bar, val: val, w: w });
    });
    out.sort(function (a, b) { return b.w - a.w; });
    var t = document.createElement('table'); t.className = 'dt dkup';
    var tb = document.createElement('tbody'); t.appendChild(tb);
    out.slice(0, n).forEach(function (o) {
      var tr = document.createElement('tr'), a = document.createElement('td'), b = document.createElement('td'), c = document.createElement('td');
      a.className = 'nm'; while (o.label.firstChild) a.appendChild(o.label.firstChild);
      a.title = a.textContent.replace(/s+/g, ' ').trim();          // the full name (a long one wraps, dock.css)
      b.className = 'bar'; if (o.bar) b.appendChild(o.bar);
      c.className = 'n'; c.textContent = o.val ? o.val.textContent : '';
      tr.appendChild(a); tr.appendChild(b); tr.appendChild(c); tb.appendChild(tr);
    });
    return { table: t, n: out.length };
  }
  // A priority line as M's list: the action's name in ink, the rest (its condition, the classic notes) muted and smaller
  // (M's .cnd). The whole line stays the item's title; the full list is in Talents & rotation.
  var PRIO_CUT = /:\s| if | \(| when | whenever | as | right before |, /;
  function prioLine(li) {
    li.title = li.textContent.replace(/\s+/g, ' ').trim();
    var tn = null;
    slice(li.childNodes).forEach(function (n) { if (!tn && n.nodeType === 3 && n.nodeValue.trim()) tn = n; });
    if (!tn) return;
    var s = tn.nodeValue.replace(/^\s+/, ''), m = PRIO_CUT.exec(s), name = m ? s.slice(0, m.index) : s.replace(/\s+$/, ''), rest = m ? s.slice(m.index).replace(/^:\s*/, '').trim() : '';
    var pn = document.createElement('span'); pn.className = 'pn'; pn.textContent = name;
    var cnd = document.createElement('span'); cnd.className = 'cnd'; if (rest) cnd.appendChild(document.createTextNode(rest));
    var after = slice(li.childNodes).slice(slice(li.childNodes).indexOf(tn) + 1);
    li.insertBefore(document.createTextNode(' '), tn); li.replaceChild(pn, tn);
    after.forEach(function (n) {                                     // e.g. "(added by the Multi-DoT option)"
      if (n.nodeType === 1 && cnd.childNodes.length) cnd.appendChild(document.createTextNode(' '));
      cnd.appendChild(n);
    });
    if (cnd.textContent.trim()) li.appendChild(cnd);
  }
  // The classic Gear block as M's compact list: two columns of slot + item name (quality colour) + enchant. The same
  // elements as index.html (data-gitem, data-gx: hover or focus an item for its in-game tooltip, which also names its
  // source and enchant); the stat totals, the set bonuses and "Show it in the gear builder" stay under the list.
  function gearList(bx) {
    var cols = bx.querySelector('.dgcols'); if (!cols) return bx;
    var slots = slice(cols.querySelectorAll('.gbslot')), half = Math.ceil(slots.length / 2);
    slots.forEach(function (s) {
      var sn = s.querySelector('.gbsn'), t = sn && sn.firstChild;
      if (t && t.nodeType === 3) t.nodeValue = t.nodeValue.replace(/\s*·\s*$/, '');   // the source (.dgfrom) is in the tooltip
    });
    var a = div('gbcol'), b = div('gbcol');
    slots.forEach(function (s, i) { (i < half ? a : b).appendChild(s); });
    cols.textContent = ''; cols.appendChild(a); cols.appendChild(b);
    var lead = cols.previousElementSibling;                          // "Each build fights in its own … list": under the list
    if (lead && lead.tagName === 'P') bx.appendChild(lead);
    return bx;
  }
  function tOverview(r, P, host) {
    var L = gather(P, 'overview'), wrap = div('stack');
    wrap.appendChild(one('<div class="kwrap">' + scoreboard(r) + '</div>'));
    wrap.appendChild(one(chips(r)));
    var st = take(L, /^Stats used/);
    if (st) {                                                        // "where each stat comes from": the classic Stats tab, folded
      var d = document.createElement('details'); d.className = 'box dkfold'; d.open = S.statsOpen;
      d.innerHTML = '<summary>Where each stat comes from <span class="meta">every stat used in the fight, and what adds to it</span></summary>';
      var h2 = st.querySelector(':scope > h2'); if (h2) h2.parentNode.removeChild(h2);
      while (st.firstChild) d.appendChild(st.firstChild);
      d.addEventListener('toggle', function () { S.statsOpen = d.open; });
      wrap.appendChild(d);
    }
    var g = div('ovw'), sr = spellRows(r, 7);
    g.appendChild(one('<div class="box" style="--hc:var(--sch-shadow)"><h3>Damage by spell <span class="meta">share · DPS</span></h3><table class="dt dkspells"><tbody>' + sr.html + '</tbody></table>' +
      '<p class="note">' + link('damage', 'All ' + sr.n + ' sources: casts, crits, misses, the maths ›') + '</p></div>'));
    var hb = take(L, /^DPS distribution/);
    if (hb) g.appendChild(box(hb, { title: 'DPS over ' + fmt(r.iterations) + ' fights', hc: 'var(--c-haste)', cls: 'histbox' }));
    var ub = blocks(P.T.fight || '').filter(function (b) { return /^Buff & debuff uptime/.test(b.title); })[0];
    if (ub) {
      var u = upTop(ub.el, 8), bx = box(null, { title: 'Uptimes <span class="meta">highest 8 of ' + u.n + '</span>', hc: 'var(--c-hit)' });
      bx.appendChild(u.table);
      if (u.n > 8) bx.appendChild(one('<p class="note">' + link('damage', 'All ' + u.n + ' buffs and debuffs ›') + '</p>'));
      g.appendChild(bx);
    }
    var pb = blocks(P.T.build || '').filter(function (b) { return /^Rotation priority/.test(b.title); })[0], ol = pb && pb.el.querySelector('ol.prio');
    if (ol) {
      var pbx = box(null, { title: 'Priority <span class="meta">top = checked first</span>', hc: 'var(--c-crit)' });
      ol.classList.add('ovprio');                                    // two lines at most here; the whole text: Talents & rotation
      slice(ol.children).forEach(prioLine);
      pbx.appendChild(ol);
      pbx.appendChild(one('<p class="note">' + link('talents', 'Rotation explained, APL, spell ranks ›') + '</p>'));
      g.appendChild(pbx);
    }
    var rc = take(L, /^Races for this build/); if (rc) g.appendChild(box(rc, { hc: 'var(--c-int)' }));
    var vs = take(L, /^This build vs the others/); if (vs) g.appendChild(box(vs, { hc: 'var(--c-sp)' }));
    var gb = take(L, function (b) { return b.part === 'gear'; });
    if (gb) g.appendChild(gearList(box(gb, { cls: 'gearbox', hc: 'var(--q4)', more: '<span class="meta">· <button type="button" class="link" data-dkstep="5">swap in 5 Gear</button></span>' })));
    restInto(L, g);
    wrap.appendChild(g);
    host.appendChild(wrap);
  }

  // ---------- Damage ----------
  function tDamage(r, P, host) {
    var L = gather(P, 'damage'), wrap = div('stack'), sp = schools(r), b = r.build;
    wrap.appendChild(one('<div class="box"><h3>Damage by school' + (b.pet ? ' <span class="meta">you ' + fmt(100 - 100 * sp.pet / (sp.tot || 1), 0) + '% · your pet ' + fmt(100 * sp.pet / (sp.tot || 1), 0) + '%</span>' : '') + '</h3><div class="dkschool">' +
      sp.order.filter(function (s) { return 100 * sp.sc[s] / sp.tot > 0.05; }).map(function (s) {
        var p = 100 * sp.sc[s] / sp.tot;
        return '<span style="width:' + p.toFixed(2) + '%;background:var(--sch-' + s + ')" title="' + esc((SCHN[s] || s) + ' ' + fmt(p, 1) + '%') + '">' + esc(SCHN[s] || s) + ' ' + fmt(p, 0) + '%</span>';
      }).join('') + '</div></div>'));
    var spl = take(L, /^Spells/);
    if (spl) {
      var bx = box(spl, { hc: 'var(--sch-shadow)', cls: 'dmgbox' }), tb = bx.querySelector('table');
      if (tb) {
        tb.classList.add('dt', 'dmgt');
        // app.js lists r.bySpell biggest damage first (its detail()); the same order names each row's spell
        var keys = Object.keys(r.bySpell).sort(function (a, c) { return r.bySpell[c].dmg - r.bySpell[a].dmg; }), i = 0;
        slice(tb.tBodies[0] ? tb.tBodies[0].rows : []).forEach(function (tr) {
          if (tr.classList.contains('mathrow')) return;
          var k = keys[i++]; if (!k) return;
          tr.setAttribute('data-spell', k);
          if (hlMatch(k)) tr.classList.add('hl');
        });
      }
      if (S.hlOn && tb && tb.querySelector('tr.hl')) {
        var first = tb.querySelector('tr.hl'), k0 = first.getAttribute('data-spell');
        var note = one('<div class="hlnote">' + api.icon(api.iconKeyOf(k0), api.spellName(k0)) + '<b>' + esc(api.spellName(S.hlOn === 'bane' ? k0 : S.hlOn)) + '</b>&nbsp;· the spell you clicked in the table' +
          '<button type="button" class="ghost xs" id="dkHlClear" title="Stop highlighting this spell" aria-label="Stop highlighting this spell">✕</button></div>');
        bx.insertBefore(note, bx.children[1] || null);
      }
      wrap.appendChild(bx);
    }
    var g = div('g21'), side = div('stack');
    var sm = take(L, /^Summary/);
    if (sm) g.appendChild(box(sm, { title: 'Summary <span class="meta">' + esc(raceName(r)) + ' · ' + fmt(r.iterations) + ' fights</span>', hc: 'var(--c-sp)' }));
    var up = take(L, /^Buff & debuff uptime/);
    if (up) side.appendChild(box(up, { title: 'Uptimes <span class="meta">average of ' + fmt(r.iterations) + ' fights</span>', hc: 'var(--c-hit)' }));
    if (side.children.length) g.appendChild(side);
    if (g.children.length === 1) g.classList.add('one');
    if (g.children.length) wrap.appendChild(g);
    var de = take(L, /^DoTs at the end/); if (de) wrap.appendChild(box(de, { hc: 'var(--bad)', cls: 'dotendbox' }));
    restInto(L, wrap);
    wrap.appendChild(one('<p class="note">Your pet, Demonic Brand, Touch of the Grave and items are listed with your spells. Click a spell with an arrow to see how its damage is calculated.</p>'));
    host.appendChild(wrap);
  }

  // ---------- Talents & rotation ----------
  var SIM_KEY = '<span class="sim none">✕</span> not simulated <span class="sim part">½</span> partly simulated <span class="sim cond">if</span> only with a setting · hover a talent for the game\'s tooltip';
  function tTalents(r, P, host) {
    var L = gather(P, 'talents'), wrap = div('stack');
    var tr = take(L, /^Talents/);
    if (tr) {
      var tb = box(tr, { more: '<span class="meta">' + esc(r.build.short) + '</span>', cls: 'treebox' }), tt = tb.querySelector('.trees');
      if (tt) tt.classList.add('rotrees');
      slice(tb.querySelectorAll('.tcell .rk')).forEach(function (rk) {   // M's rank badge: the points only (n / max: the icon's tooltip)
        var m = /^(\d+)\/(\d+)$/.exec(rk.textContent.trim()); if (m) { rk.title = m[0]; rk.textContent = m[1]; }
      });
      tb.appendChild(one('<p class="note simkey">' + SIM_KEY + '</p>'));
      wrap.appendChild(tb);
    }
    var g = div('g2'), side = div('stack');
    var pr = take(L, /^Rotation priority/);
    if (pr) g.appendChild(box(pr, { title: 'Rotation priority <span class="meta">top = checked first</span>', cls: 'rotbox', hc: 'var(--c-crit)' }));
    var rk = take(L, /^Spell ranks/); if (rk) side.appendChild(box(rk, { hc: 'var(--c-int)' }));
    var ab = take(L, function (b) { return !!b.el.querySelector('details.bd'); });
    if (ab) side.appendChild(box(ab, { title: false, cls: 'aboutbox' }));
    restInto(L, side);
    if (side.children.length) g.appendChild(side);
    if (g.children.length === 1) g.classList.add('one');
    if (g.children.length) wrap.appendChild(g);
    host.appendChild(wrap);
  }

  // ---------- Timeline & log ----------
  function tTimeline(r, P, host) {
    var L = gather(P, 'timeline'), wrap = div('stack');
    var dc = take(L, /^DoTs on the target/);
    if (dc) {
      var dbx = box(dc, { hc: 'var(--sch-shadow)' }), ch = dbx.querySelector('.dotchart');
      if (ch) { var sc = div('scroll dkdots'); ch.parentNode.insertBefore(sc, ch); sc.appendChild(ch); }   // narrow docks: the chart keeps its width and scrolls
      wrap.appendChild(dbx);
    }
    var tl = take(L, /^Timeline/); if (tl) wrap.appendChild(box(tl, { cls: 'tlbox', hc: 'var(--c-haste)' }));
    var lg = take(L, /^Rotation log/); if (lg) wrap.appendChild(box(lg, { cls: 'logbox', hc: 'var(--c-int)' }));
    restInto(L, wrap);
    if (!wrap.children.length) wrap.appendChild(one('<p class="note">No timeline for this row.</p>'));
    host.appendChild(wrap);
  }

  // ---------- Mana & health ----------
  function tMana(r, P, host) {
    var L = gather(P, 'mana'), wrap = div('stack');
    var mb = take(L, /^Mana/);
    if (mb) {
      var g = div('g21'), kv = mb.querySelector('.kv'), svg = mb.querySelector('svg'), p = mb.querySelector(':scope > p.meta');
      var left = box(null, { title: 'Mana over the fight <span class="meta">fight #1</span>', hc: 'var(--c-haste)', cls: 'manabox' });
      if (svg) left.appendChild(svg);
      if (p) left.appendChild(p);
      var right = box(null, { title: 'Mana and health <span class="meta">per fight</span>', hc: 'var(--good)' });
      if (kv) right.appendChild(kv);
      var h2 = mb.querySelector(':scope > h2'); if (h2) h2.parentNode.removeChild(h2);
      while (mb.firstChild) right.appendChild(mb.firstChild);       // anything else of the card
      g.appendChild(left); g.appendChild(right);
      wrap.appendChild(g);
    }
    restInto(L, wrap);
    host.appendChild(wrap);
  }
  var BUILD = { overview: tOverview, damage: tDamage, talents: tTalents, timeline: tTimeline, mana: tMana };

  // ---------- the title row, the actions ----------
  function renderWho(r) {
    var who = $('dkWho'); if (!who) return;
    if (!r) {                                                        // one short line here; the body says what comes
      who.innerHTML = '<span class="meta">' + (api.running ? 'Simulating…' : 'No results yet') + '</span>';
      return;
    }
    // the open tab may bring its own title row (P4's Compare: "[A] … vs [B] …" with two or more pins)
    var def = N.dockTab(S.tab), hd = def && typeof def.head === 'function' ? call(def, 'head') : null;
    if (hd) { who.innerHTML = '<span class="dkhead">' + hd + '</span>'; return; }
    var b = r.build, base = api.isBase(r), dot = '<span class="dot">·</span>';
    var pets = (b.pet ? api.icon('pet_' + b.pet, 'Active: ' + b.pet) : '') + (b.sacrifice ? api.icon('pet_' + b.sacrifice, 'Sacrificed ' + b.sacrifice) : '');
    var facts = (b.pet || b.sacrifice ? (pets ? '<span class="pets">' + pets + '</span>' : '') + '<span>' + [b.pet ? petName(b.pet) + ' out' : '', b.sacrifice ? petName(b.sacrifice) + ' sacrificed' : ''].filter(Boolean).join(', ') + '</span>'
      : '<span>no pet</span>') + dot + (stoneName(b) ? '<span>' + esc(stoneName(b)) + '</span>' + dot : '') + '<span class="m">' + esc(api.split(b)) + '</span>' + dot +
      '<span><span class="m">' + fmt(r.lifeTaps, 1) + '</span> Life Taps / fight</span>';
    who.innerHTML = (base ? '<span class="norace" title="No race: Human base stats, no racials (baseline)">–</span>' : api.icon('race_' + r.race, raceName(r))) +
      (b.custom ? '<span class="dkyours">yours</span>' : '') + '<span class="bname" title="' + esc(b.name || b.short) + '">' + esc(b.short) + '</span>' +
      '<span class="rn">' + esc(raceName(r)) + (base ? ' · baseline' : '') + '</span><span class="dps">' + fmt(r.dps, 1) + '</span><span class="pm">± ' + fmt(r.dpsErr, 1) + '</span>' +
      (stale() ? '<span class="dkold" title="These numbers are from the last run: the settings changed since. Sim! to update them.">settings changed</span>' : '') +
      '<span class="facts">' + facts + '</span>';
  }
  // results from before a settings change (index.html dims its open details with the table: #results.old)
  function stale() { return !!(api && api.dirty && !api.running && (api.results || []).length); }
  function markOld() { var d = $('dock'); if (d) d.classList.toggle('old', stale()); }
  function setData(el, name, v) { if (!el) return; if (v) el.setAttribute(name, v); else el.removeAttribute(name); }
  function renderActs(r) {
    var id = r ? api.id(r) : '', b = r && r.build;
    var sh = $('dkShare'), ed = $('dkEdit'), vs = $('dkVs'), cm = $('dkCmp'), fd = $('dkFind'), mb = $('dkMoreBtn');
    setData(sh, 'data-share', id); if (sh) sh.disabled = !r;
    if (mb) { mb.disabled = !r; if (!r && N.pop() === 'dkMore') N.pop('dkMore', false); }
    setData(ed, 'data-editcopy', b ? b.key : '');
    if (ed) { ed.disabled = !r; ed.textContent = b && b.custom ? 'Edit this build' : 'Edit a copy'; ed.title = b && b.custom ? 'Edit this build in the build editor' : 'Edit a copy in the build editor'; }
    setData(cm, 'data-cmp', id); if (cm) cm.disabled = !r;
    if (fd) fd.disabled = !r;
    if (vs) { vs.disabled = !r; vs.setAttribute('aria-pressed', String(!!r && N.rowRef === id)); }
  }

  // ---------- the tab bar ----------
  function call(t, k) { var v = t[k]; if (typeof v !== 'function') return v; try { return v.call(t); } catch (e) { N.note('dock:' + t.name + ':' + k, e); return null; } }
  // narrow docks (the editing column) show a short label (dock.css draws data-sh in place of the label; the button's text
  // stays the full label); only for the labels this module knows
  var SHORT = { 'Talents & rotation': 'Talents', 'Timeline & log': 'Timeline', 'Mana & health': 'Mana', 'Stat weights': 'Weights' };
  function labHtml(t, lab) {
    var s = lab == null ? t.name : String(lab), sh = SHORT[s];
    return '<span class="lb"' + (sh ? ' data-sh="' + esc(sh) + '"' : '') + '><span>' + esc(s) + '</span></span>';
  }
  function enabled(t) { return typeof t.enabled !== 'function' || call(t, 'enabled') !== false; }
  function renderTabs() {
    var bar = $('dkTabs'); if (!bar) return;
    var h = N.dockTabs().map(function (t) {
      var on = t.name === S.tab, lab = call(t, 'label'), cnt = call(t, t.count != null ? 'count' : 'cnt'), ti = call(t, 'title'), ic = t.icon || TABIC[t.name] || '';
      return '<button type="button" role="tab" id="dkTab-' + esc(t.name) + '" data-dkt="' + esc(t.name) + '" aria-selected="' + on + '" aria-controls="dkPane-' + esc(t.name) + '" tabindex="' + (on ? 0 : -1) + '"' +
        (enabled(t) ? '' : ' disabled') + (ti ? ' title="' + esc(ti) + '"' : '') + '>' + (ic ? '<svg viewBox="0 0 16 16" aria-hidden="true">' + ic + '</svg>' : '') +
        labHtml(t, lab) + (cnt ?'<span class="cnt">' + esc(cnt) + '</span>' : '') + '</button>';
    }).join('');
    if (h === S.tabsHtml) return;
    var had = document.activeElement && bar.contains(document.activeElement) ? document.activeElement.getAttribute('data-dkt') : null;
    bar.innerHTML = h; S.tabsHtml = h;
    N.dockTabs().forEach(function (t) { hostOf(t.name); });         // every tab's aria-controls names a panel (empty until shown)
    if (had) { var f = bar.querySelector('[data-dkt="' + had + '"]'); if (f) f.focus(); }
  }

  // ---------- hosts, the open tab ----------
  function hostOf(name) {
    var id = 'dkPane-' + name, el = $(id);
    if (!el) {
      el = div('dkhost'); el.id = id; el.setAttribute('role', 'tabpanel'); el.setAttribute('data-reveal', 'dock:' + name);
      el.setAttribute('aria-labelledby', 'dkTab-' + name); el.hidden = true;
      $('dockbody').appendChild(el);
    }
    return el;
  }
  function showOnly(tab) {          // hosts and the static boxes with data-reveal="dock:<tab>" (P4's #compare, #gbNext)
    var body = $('dockbody'); if (!body) return;
    slice(body.children).forEach(function (c) {
      if (c.classList.contains('dkhost')) { c.hidden = c.id !== 'dkPane-' + tab; return; }
      var m = /(?:^|\s)dock:([\w-]+)/.exec(c.getAttribute('data-reveal') || '');
      if (m) c.hidden = m[1] !== tab;
    });
  }
  function extraKey(tab, r) {
    if (tab === 'overview') {
      var v = api.rowsForView();
      return [N.dockTab('weights') ? 1 : 0, N.dockTab('damage') ? 1 : 0, N.dockTab('talents') ? 1 : 0, v.length, api.best(), S.hlOn].join(':');
    }
    return tab === 'damage' ? S.hlOn : '';
  }
  function emptyHtml() {
    return '<div class="dkempty">' + (api.running ? 'The analytics of the row you pick show here when the run is done.' : (api.results || []).length ? 'Pick a row in the table.' : 'Press Sim! to simulate every build.') + '</div>';
  }
  function renderHost(tab, host, r) {
    var def = N.dockTab(tab), body = $('dockbody');
    if (MINE[tab] && def && S.mine[tab] === def) {
      if (!r) { if (host.__k !== 'empty') { host.innerHTML = emptyHtml(); host.__k = 'empty'; } return; }
      var P = parts(r), id = api.id(r), k = id + '|' + P.k + '|' + extraKey(tab, r);
      if (host.__k === k) return;
      var st = body ? body.scrollTop : 0, same = host.__tab === tab && host.__k && host.__k !== 'empty';
      var fm = document.activeElement && host.contains(document.activeElement) && document.activeElement.getAttribute ? document.activeElement.getAttribute('data-math') : null;
      var t0 = performance.now(), C = host.__cache || (host.__cache = typeof Map === 'function' ? new Map() : null);
      // the tab as drawn for the last few rows is kept (detached): going back to a row puts it back instead of drawing it
      if (C && host.__k && host.__k !== 'empty' && host.firstChild) {
        var keep = document.createDocumentFragment();
        while (host.firstChild) keep.appendChild(host.firstChild);
        C.delete(host.__k); C.set(host.__k, keep);
        while (C.size > 6) C.delete(C.keys().next().value);
      } else host.textContent = '';
      var hit = C && C.get(k);
      if (hit) {
        C.delete(k); host.appendChild(hit);
        slice(host.querySelectorAll('details.dkfold')).forEach(function (d) { if (d.open !== S.statsOpen) d.open = S.statsOpen; });
      } else {
        try { BUILD[tab](r, P, host); } catch (e) { N.note('dock:' + tab, e); host.appendChild(one('<p class="note">This part could not be shown.</p>')); }
      }
      host.__k = k; host.__tab = tab; S.lastMs = performance.now() - t0;
      if (body && same) body.scrollTop = st;
      if (fm) { var f = host.querySelector('tr[data-math="' + (window.CSS && CSS.escape ? CSS.escape(fm) : fm) + '"]'); if (f) f.focus({ preventScroll: true }); }
      return;
    }
    // another package's tab: render(r, host) when the tab is shown again or its row / results change (the package keeps
    // its own box up to date in between, on 'render' / 'select')
    var k2 = S.shows + '|' + (r ? api.id(r) : '') + '|' + sid(r) + '|' + sid(api.results);
    if (host.__k === k2 || !def || typeof def.render !== 'function') return;
    host.__k = k2;
    try { def.render(r, host); } catch (e) { N.note('dock:' + tab, e); }
  }
  function firstTab() { var L = N.dockTabs(); return L.length ? L[0].name : 'overview'; }
  // events (render, select, the tab registry) update once, after the code that sent them; the dock's own actions at once
  var pending = false;
  function schedule() {
    if (pending || !S.ready) return;
    pending = true;
    Promise.resolve().then(function () { if (!pending) return; try { update(); } catch (e) { pending = false; N.note('dock:update', e); } });
  }
  function update() {
    pending = false;
    var t0 = performance.now(), dock = $('dock');
    if (!S.ready || !api || !dock) return;
    if (!N.dockTab(S.tab)) S.tab = N.dockTab('overview') ? 'overview' : firstTab();
    var r = curRow();
    S.hlOn = hlOf(r);
    renderWho(r); renderActs(r); renderTabs(); markOld();
    showOnly(S.tab);
    dock.setAttribute('data-tab', S.tab);
    if (S.folded || !N.dockTab(S.tab)) return;                       // folded: the body waits until it opens
    var host = hostOf(S.tab); host.hidden = false;
    renderHost(S.tab, host, r);
    dock.setAttribute('data-ms', (performance.now() - t0).toFixed(1));   // the last update's time (checks: < 100 ms cached)
    if (S.tab === 'damage' && S.hlScroll) {                          // the highlighted spell into view (inside the dock)
      S.hlScroll = false;
      var hl = host.querySelector('tr.hl');
      if (hl && hl.getClientRects().length) hl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
  // #compare.open follows the Compare tab (P0.md deviation 3): closed when the tab is left, so app.js's
  // $('compare').open = true (Compare with another build) reveals the tab again. Opening it is the Compare tab's own work
  // (P4, quietly, when it renders); a fallback tab (no P4) opens its static <details> here.
  var NATIVE_OPEN = window.HTMLDetailsElement && Object.getOwnPropertyDescriptor(HTMLDetailsElement.prototype, 'open');
  function nativeOpen(d) { return NATIVE_OPEN ? NATIVE_OPEN.get.call(d) : d.open; }
  function detailsOf(name) {
    var re = new RegExp('(^|\\s)dock:' + name + '(\\s|$)');
    return slice(document.querySelectorAll('#dockbody details[data-reveal]')).filter(function (x) { return re.test(x.getAttribute('data-reveal')); });
  }
  function syncDetails(prev, next) {
    if (prev && prev !== next) detailsOf(prev).forEach(function (d) { if (nativeOpen(d)) { if (NATIVE_OPEN) NATIVE_OPEN.set.call(d, false); else d.open = false; } });
    if (next && S.fb[next] && N.dockTab(next) === S.fb[next]) detailsOf(next).forEach(function (d) { if (!nativeOpen(d)) N.reveal(d, { scroll: false }); });
  }
  function setTab(name) {
    if (!N.dockTab(name)) return false;
    var prev = S.tab;
    S.tab = name;
    if (S.folded) fold(false, true);
    if (prev !== name) { S.shows++; if ($('dockbody')) $('dockbody').scrollTop = 0; }
    update();
    if (prev !== name) syncDetails(prev, name);
    N.emit('dockTab', name, prev);
    return true;
  }

  // ---------- fold, height ----------
  function fold(v, quiet) {
    if (v == null || v === 'toggle') v = !S.folded;
    v = !!v;
    var d = $('dock'), w = $('work'), btn = $('dkFold'), was = S.folded;
    S.folded = v;
    if (d) d.classList.toggle('collapsed', v);
    if (w) w.classList.toggle('folded', v);
    if (btn) { btn.textContent = v ? 'Open ▴' : 'Fold ▾'; btn.setAttribute('aria-expanded', String(!v)); btn.title = v ? 'Open the analytics again (key D)' : 'Fold the analytics away (key D). Click again to open them.'; }
    N.store('dockFold', v ? 1 : null);
    if (was !== v) {
      if (!v) S.shows++;
      else syncDetails(S.tab, null);                                 // a folded Compare tab is not shown: #compare closes
      if (!v && !quiet) update();
      N.emit('dockFolded', v);
    }
    return v;
  }
  // A dragged height: at least 120 px, at most the work area less 110 px for the ranking (round 373: the page is a frame of
  // the window, the handle is the line between the ranking and the dock). A stored height is kept as it was set; only the
  // shown one is clamped (a smaller window, then a bigger one: back to it).
  var H_MIN = 120, RANK_MIN = 110;
  function simH() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--simH')) || 36; }
  function maxH() {
    var w = $('work'), h = w && !narrow() ? w.clientHeight - RANK_MIN : window.innerHeight - simH() - 12;
    return Math.max(H_MIN, h);
  }
  function setH(px, save) {
    var w = $('work'), hd = $('dkHandle'), rs = $('dkReset'); if (!w) return;
    if (hd) { hd.setAttribute('aria-valuemin', H_MIN); hd.setAttribute('aria-valuemax', Math.round(maxH())); }
    if (px == null) {
      w.style.removeProperty('--dockH'); w.classList.remove('dkset'); if (save) N.store('dockH', null);
      if (hd) { hd.removeAttribute('aria-valuenow'); hd.setAttribute('aria-valuetext', 'the default split'); }
      if (rs) rs.disabled = true;
      return;
    }
    px = Math.round(Math.max(H_MIN, Math.min(maxH(), px)));
    w.style.setProperty('--dockH', px + 'px'); w.classList.add('dkset');
    if (hd) { hd.setAttribute('aria-valuenow', px); hd.setAttribute('aria-valuetext', px + ' pixels high'); }
    if (rs) rs.disabled = false;
    if (save) N.store('dockH', px);
  }
  // a new height from the handle (drag, arrow keys). Round 373: the page no longer scrolls (a frame of the window): the
  // dock's bottom stays at the window's bottom and its top, the line under the ranking, follows the pointer.
  function resizeTo(px, save) { setH(px, save); }
  // the window got smaller or bigger: show the stored height again, clamped to the room there is now (deferred: no layout
  // work inside the resize event)
  var refitQ = 0;
  function refit() {
    if (refitQ) return;
    refitQ = requestAnimationFrame(function () {
      refitQ = 0;
      var h = N.store('dockH');
      if (typeof h === 'number' && h > 0) setH(h); else setH(null);
    });
  }
  function narrow() { return window.matchMedia && window.matchMedia('(max-width: 1100px)').matches; }
  function initHandle() {
    var hd = $('dkHandle'); if (!hd) return;
    hd.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || narrow()) return;
      var dock = $('dock'), y0 = e.clientY, ys = e.clientY, moved = false;
      if (S.folded) fold(false);
      try { hd.setPointerCapture(e.pointerId); } catch (x) { /* no capture */ }
      hd.classList.add('drag'); document.body.classList.add('dkdrag');
      // step by step from the shown height (a height the window clamps, or a dock that fills the room, has no dead zone);
      // a click without a move (or the first click of a double-click) keeps the dock fitted
      var mv = function (ev) {
        if (!moved && Math.abs(ev.clientY - ys) < 3) return;
        moved = true;
        resizeTo(dock.getBoundingClientRect().height + (y0 - ev.clientY)); y0 = ev.clientY;
      };
      var up = function (ev) {
        hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); hd.removeEventListener('pointercancel', up);
        hd.classList.remove('drag'); document.body.classList.remove('dkdrag');
        if (moved) resizeTo(dock.getBoundingClientRect().height + (y0 - (ev.clientY != null ? ev.clientY : y0)), true);
      };
      hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up);
      e.preventDefault();
    });
    hd.addEventListener('dblclick', function () { setH(null, true); });
    hd.addEventListener('keydown', function (e) {
      var k = e.key, step = e.shiftKey ? 80 : 24;
      if (k !== 'ArrowUp' && k !== 'ArrowDown' && k !== 'Home' && k !== 'Enter' && k !== ' ') return;
      e.preventDefault();
      if (k === 'Enter' || k === ' ') { fold('toggle'); return; }
      if (k === 'Home') { setH(null, true); return; }
      if (S.folded) fold(false);
      resizeTo($('dock').getBoundingClientRect().height + (k === 'ArrowUp' ? step : -step), true);
    });
  }

  // ---------- Share this build: app.js's message (#shareMsg, at the top of the page) also as a toast ----------
  // The dock is often scrolled far below that message (narrow windows, phones). Same as the Results proxies' toast (P8).
  function toastShare() {
    var m = $('shareMsg'); if (!m || !window.MutationObserver) return;
    var before = m.textContent, done = false;
    var mo = new MutationObserver(function () {
      var s = m.textContent; if (done || !s || s === before || /^Copying/.test(s)) return;
      done = true; mo.disconnect(); N.toast(s, 3600);
      if (/Ctrl\+C/.test(s)) N.reveal('shareOut');                   // the page could not copy: the link is selected up there
    });
    mo.observe(m, { childList: true, characterData: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 5000);
  }
  // ---------- the ⋯ menu: focus into it when it opens, back to its button when it closes ----------
  function menuItems() { var p = $('dkMorePop'); return p ? slice(p.querySelectorAll('[role=menuitem]')).filter(function (b) { return !b.disabled && b.getClientRects().length; }) : []; }
  function onPop(name, prev) {
    var p = $('dkMorePop'), btn = $('dkMoreBtn');
    if (name === 'dkMore') { var it = menuItems()[0]; if (it) it.focus({ preventScroll: true }); return; }
    if (prev === 'dkMore' && p && btn && p.contains(document.activeElement)) btn.focus({ preventScroll: true });
  }

  // ---------- clicks and keys inside the dock ----------
  function initDock() {
    var dock = $('dock'); if (!dock) return;
    // clicks that change what app.js's detail() draws (show the maths, log mode): its handler calls render() next
    dock.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      if (t.closest('tr[data-math], button[data-log]')) S.tok++;
      var x;
      if ((x = t.closest('[data-dkt]'))) { if (!x.disabled) setTab(x.getAttribute('data-dkt')); return; }
      if ((x = t.closest('[data-dk]'))) { setTab(x.getAttribute('data-dk')); return; }
      if ((x = t.closest('[data-dkstep]'))) { N.focusStep(+x.getAttribute('data-dkstep')); return; }
      if (t.closest('#dkFold')) { fold('toggle'); return; }
      if (t.closest('#dkVs')) { var r = curRow(); if (r) N.setRowRef(N.rowRef === api.id(r) ? null : api.id(r)); renderActs(curRow()); return; }
      if (t.closest('#dkHlClear')) { S.hl = S.hlId = ''; update(); N.emit('spell', null); return; }
      if (t.closest('#dkFind')) {
        N.pop('dkMore', false);
        // the row, or (Show all races) the race's cell in its build's row
        var cr = curRow(), rid = cr && api.id(cr), same = function (el) { return el.getAttribute('data-id') === rid; };
        var row = cr && slice(document.querySelectorAll('#results tr.row')).filter(same)[0];
        var cell = !row && cr ? slice(document.querySelectorAll('#results td.c[data-id]')).filter(same)[0] : null;
        if (row || cell) { (row || cell.closest('tr') || cell).scrollIntoView({ block: 'nearest' }); N.flash(row || cell); }
        else N.toast('This row is not in the table now (hidden by the cut-off, or a race that is folded).', 2600);
        return;
      }
      if (t.closest('#dkReset')) { N.pop('dkMore', false); setH(null, true); return; }
      if (t.closest('#dkCmp')) { N.pop('dkMore', false); return; }        // app.js's handler (data-cmp) does the rest
      if (t.closest('#dkShare') && !t.closest('#dkShare').disabled) toastShare();   // app.js copies the link (data-share)
    });
    dock.addEventListener('change', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      if (t.closest('[data-tlopt]')) S.tok++;
      // Spell ranks: a pick opens a copy in the editor (app.js, its document listener, after this one) and does not change
      // this row's build: the select goes back to the build's rank, as index.html's does on its next render
      if (t.matches && t.matches('select[data-rankof]')) setTimeout(function () {
        var d = slice(t.options).filter(function (o) { return o.defaultSelected; })[0];
        t.value = d ? d.value : (t.options[0] ? t.options[0].value : '');
      }, 0);
    });
    dock.addEventListener('keydown', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('#dkMorePop') && /^(ArrowDown|ArrowUp|Home|End)$/.test(e.key)) {   // the ⋯ menu: arrows between its items
        var items = menuItems(), i = items.indexOf(t.closest('[role=menuitem]')), n = items.length;
        if (!n) return;
        e.preventDefault();
        var j = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key === 'ArrowDown' ? (i + 1) % n : (i - 1 + n) % n;
        items[j].focus();
        return;
      }
      if (t && t.closest && t.closest('[data-dk]') && !t.closest('button') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); t.closest('[data-dk]').click(); return; }
      var tb = t && t.closest && t.closest('[data-dkt]'); if (!tb) return;
      var all = slice($('dkTabs').querySelectorAll('[data-dkt]:not([disabled])')), i = all.indexOf(tb), j = -1;
      if (e.key === 'ArrowRight') j = (i + 1) % all.length; else if (e.key === 'ArrowLeft') j = (i - 1 + all.length) % all.length;
      else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = all.length - 1; else return;
      e.preventDefault();
      if (all[j]) { setTab(all[j].getAttribute('data-dkt')); var f = $('dkTabs').querySelector('[data-dkt="' + all[j].getAttribute('data-dkt') + '"]'); if (f) f.focus(); }
    });
  }

  // ---------- tabs whose package is missing: keep their boxes reachable ----------
  function fallbacks() {
    if (!N.dockTab('weights')) {
      S.fb.weights = N.dockTab('weights', { label: LABEL.weights, order: ORDER.weights, render: function (r, host) {
        if (!r) { host.innerHTML = emptyHtml(); return; }
        var k = api.id(r) + '|' + stamp(r); if (host.__k === k) return;
        host.textContent = ''; var w = div('stack'); w.appendChild(box(one(api.weightsBlock(r)), { hc: 'var(--c-sp)' })); host.appendChild(w); host.__k = k;
      } });
    }
    slice($('dockbody').children).forEach(function (c) {
      var m = /(?:^|\s)dock:([\w-]+)/.exec(c.getAttribute('data-reveal') || ''); if (!m || c.classList.contains('dkhost') || N.dockTab(m[1])) return;
      S.fb[m[1]] = N.dockTab(m[1], { label: LABEL[m[1]] || m[1], order: ORDER[m[1]] || 90, render: function () { /* the box is shown where it is */ } });
    });
  }

  WL.NEWUI.module('dock', {
    init: function (a) {
      api = a;
      S.mine = {};
      Object.keys(MINE).forEach(function (name) {
        S.mine[name] = N.dockTab(name, { label: LABEL[name], icon: TABIC[name], order: ORDER[name], render: function (r, host) {
          host.textContent = ''; if (r) BUILD[name](r, parts(r), host); else host.innerHTML = emptyHtml(); host.__k = '';
        } });
      });
      // reveal: the outer 'unfold:dock' (#dock) comes first, then 'dock:<tab>' (a host, P4's boxes): unfold quietly when a
      // tab switch follows (it renders once), else unfold and render
      N.revealer('dock', function (v) {
        if (v && v !== S.tab && N.dockTab(v)) { setTab(v); return; }
        if (S.folded) fold(false);
      });
      N.revealer('unfold:dock', function (v, node, target) {
        if (!S.folded) return;
        var h = target && target.closest ? target.closest('#dockbody > [data-reveal]') : null, m = h && /(?:^|\s)dock:([\w-]+)/.exec(h.getAttribute('data-reveal') || '');
        fold(false, !!(m && m[1] !== S.tab && N.dockTab(m[1])));
      });
      N.provide('foldDock', function (v) { return fold(arguments.length ? v : 'toggle'); });   // the D key (P1)
      N.provide('dockFolded', function () { return S.folded; });
      N.provide('dockTab', function (name) { if (arguments.length && name) setTab(String(name)); return S.tab; });
      N.provide('dockReset', function () { setH(null, true); return true; });   // P5's Layout popup: fit the open tab again
      N.popover('dkMore', { el: 'dkMorePop' });
      N.on('pop', onPop);
      N.on('after:showStale', function () { if (S.ready) { markOld(); renderWho(curRow()); } });   // settings changed / a run: mark old results
      window.addEventListener('resize', refit);
      N.on('render', schedule);
      N.on('select', schedule);
      N.on('dockTabs', schedule);
      N.on('rowRef', function () { if (S.ready) renderActs(curRow()); });
      N.on('spell', function (a1, a2) {                               // P2: { id, spell } (null: no spell)
        var o = a1 && typeof a1 === 'object' ? a1 : { id: a1, spell: a2 }, sp = o && (o.spell || o.key);
        if (!sp) { if (S.hl) { S.hl = S.hlId = ''; schedule(); } return; }
        if (o.id && o.id !== N.sel && rowOf(o.id)) N.select(o.id);
        var r = o.id ? rowOf(o.id) : curRow();
        S.hl = String(sp); S.hlId = r ? api.id(r) : ''; S.hlScroll = true;
        if (!setTab('damage')) update();
      });
      // the frame from the static markup (app.js has built nothing yet)
      var h = N.store('dockH'); if (typeof h === 'number' && h > 0) setH(h);
      if (N.store('dockFold')) fold(true, true);
      showOnly(S.tab);
      initHandle();
      initDock();
    },
    ready: function () {
      fallbacks();
      S.ready = true;
      update();
      refit();                                                       // the stored height against the finished page's room
    },
  });
})();
