// app/new/core.js: the core of the new layout ("layout M", new.html only), WL.NEWUI. Round 322, plan sections 1.2 - 1.5.
// Loaded right before the eight area modules and app/app.js. It sets WL.LAYOUT = 'new', makes WL.NEWUI and traps errors
// before anything else. app/app.js's bridge (top of its IIFE) re-binds chosen functions to NEWUI.wrap wrappers and calls
// NEWUI._init(WL.APP); app/new/boot.js (after app/app.js) calls NEWUI._ready(). On index.html none of this exists.
//
// THE API (stable: the area modules build on it; ask for changes in build\HOOK-REQUESTS.md)
//  Lifecycle
//   NEWUI.module(name, { init(api), ready(api) })   register an area module (at load time, before app/app.js runs).
//      init(api)  from the bridge, before app/app.js builds anything: the static markup is there, app.js-made markup is not,
//                 and of app.js's state only api.cfg / results / weights / open / raceOpen / runCfg / running / dirty are.
//                 Register overrides, listeners, revealers, dock tabs, providers and popovers here.
//      ready(api) after app/app.js ran: its first render is done and start-up has begun (shipped results shown, or a run
//                 started, or a share link still being read: results may come later, follow 'after:render').
//      api = WL.APP (also NEWUI.api). Modules run in script order; every call is guarded (an error goes to NEWUI.errors and
//      the console, the other modules still run). A module registered late gets init / ready at once.
//   NEWUI.phase  'load' -> 'init' -> 'ready'           NEWUI.modules()  the registered names
//  Hooks into app/app.js (the wrapped names are those of the bridge, plan 2.1; NEWUI.wrapped() lists them)
//   NEWUI.override(name, fn(orig, args))   take over a wrapped function: fn decides whether / how to call
//      orig.apply(null, args), its return value is returned. One per name (a second is refused and noted). If fn throws,
//      the original runs instead (noted). Core itself overrides 'render' (see 'ranking' below) and 'lyApply' (a no-op).
//   NEWUI.on('after:' + name, fn(args, result))   run after a wrapped function returned (any number, in order).
//   NEWUI.wrap(name, fn)   bridge only: returns the wrapper.
//   'ranking' (P2): NEWUI.provide('ranking', fn(orig, args)) renders the ranking instead of the classic render; core's render
//      override calls it (or the classic render when there is none), then emits 'render' (args) for the dock. It must still
//      do render's first lines: #moveNote, api.renderRefBar(), api.renderQuickOut() when api.ed.b && !api.quickRunning.
//  Events
//   NEWUI.on(event, fn) -> off()    NEWUI.off(event, fn)    NEWUI.emit(event, ...args)
//   Core emits 'init', 'ready', 'after:<name>' (args, result), 'render' (args), 'view' (view, prev), 'select' (id, prev),
//   'rowRef' (id, prev), 'reveal' (el), 'step' (n), 'pop' (name, prev), 'dockTabs' (list), 'provide' (name).
//  Navigation: reveal instead of scroll (plan 1.5)
//   NEWUI.reveal(elOrId, { scroll: true, block: 'nearest', open: true, flash: false }) -> true / false
//      walks from the outermost ancestor down to the element: applies each data-reveal="kind:value ..." through its revealer
//      and opens every closed <details> on the way (the element itself too), then scrolls the element into view. Inside
//      M's frame (#app a grid, wide windows) only the boxes scroll: the window is put back on the frame's top if it moved
//      (focusStep too).
//   NEWUI.revealer(kind, fn(value, node, target))   register a kind ('dock': every value), or one value of a kind
//      ('unfold:char': used for that value instead of the kind's revealer). Core: 'view' (column view) and 'ctab' (settings
//      tab: clicks the tab button). Packages: 'unfold:char' (P5), 'unfold:dock' (P3), 'unfold:charts' (P8), 'dock' (P3),
//      'chart' (P8). A kind with no revealer is skipped.
//   NEWUI.view(name?)   the column view: 'char' | 'build' | 'io'; no argument = the current one. Sets #char[data-view], hides
//      the other views' containers (data-reveal="view:x"), sets the view tabs' aria-selected (button[data-view]) and keeps
//      #editor.open === (view is build), #tools.open === (view is io). Closing #editor / #tools while shown goes back to
//      'char'. Every <details> with a data-reveal kind in the static markup is revealed when it opens: at once when code
//      sets .open = true (its own 'open' property; app.js then scrolls / fills it), on the toggle event when the user opens
//      it. A click on [data-gearshow] reveals #gear before app.js scrolls to it.
//   NEWUI.focusStep(n)   1-4, 8: #bs-n (P7's editor sections; #editor until they exist); 5: #tab_gear; 6: #tab_buffs (or
//      #tab_cons when that is the open tab); 7: #tab_fight. Reveals, scrolls to the start, flashes; emits 'step'.
//   NEWUI.flash(elOrId)   the 'hl' class for 1.6 s.
//   <button data-proxy="realId">   a click clicks the real control (nothing when it is missing or disabled); with
//      data-proxy-reveal it reveals the real control first. An id exists once: copies are proxies.
//  Shared state
//   NEWUI.sel / NEWUI.select(id, noRender)   the selected row id ('buildKey|race'); select emits 'select' and, unless
//      noRender, calls api.select(id) (open = { id: true }; render()).
//   NEWUI.rowRef / NEWUI.setRowRef(id)       "Rows vs this one": emits 'rowRef', then api.render().
//   NEWUI.dockTab(name, { label, icon, order, render(r, host), enabled() })   register (null removes; no def = get);
//      NEWUI.dockTabs() the sorted list. Orders: overview 10, damage 20, talents 30, timeline 40, mana 50, weights 60,
//      upgrades 70, compare 80.
//   NEWUI.provide(name, fn)   NEWUI.get(name, ...args) -> fn(...args) (or the stub)   NEWUI.has(name)
//      stubs: get('diff') -> [] (P5: [{ key, label, tab, was, now }]), get('undo', tab) -> false, get('draft') -> null (P7).
//   NEWUI.popover(name, { el, button, render(el), close(el) })   optional; el defaults to #<name>Pop, buttons are every
//      [data-pop="name"] (+ def.button). NEWUI.pop(name) toggles, pop(name, true) opens, pop(name, false) closes it,
//      pop(null) closes any, pop() -> the open name. One open at a time; a click outside it or Esc closes it (that Esc
//      keydown gets preventDefault(): other Esc handlers should skip events with defaultPrevented).
//   NEWUI.toast(text, ms = 1800)   #toast gets the text and the class 'on'.
//   NEWUI.store(key) -> value | null;  NEWUI.store(key, value) (null removes): localStorage 'wfs.new.<key>', JSON.
//  Errors
//   NEWUI.errors   [{ src, msg, stack?, file?, line?, t }]: uncaught errors ('error'), rejections ('rejection') and
//      every guarded failure ('module:x:init', 'override:x', 'on:x', 'reveal:x', ...). Must stay empty.
//   NEWUI.note(src, err)   add one yourself (also logged to the console). NEWUI.benign counts ignored ResizeObserver loops.
(function () {
  'use strict';
  var NEWUI = { errors: [], benign: 0, phase: 'load', api: null, sel: null, rowRef: null };
  window.WL = window.WL || {};
  WL.LAYOUT = 'new';
  WL.NEWUI = NEWUI;

  // ---------- the error trap (first) ----------
  function note(src, err, extra) {
    var e = { src: String(src), msg: String(err && err.message || err) };
    if (err && err.stack) e.stack = String(err.stack).split('\n').slice(0, 5).join('\n');
    if (extra) Object.keys(extra).forEach(function (k) { if (extra[k] != null && extra[k] !== '') e[k] = extra[k]; });
    e.t = Math.round(performance.now());
    if (NEWUI.errors.length < 200) NEWUI.errors.push(e);
    if (src !== 'error' && src !== 'rejection') { try { console.error('[new layout] ' + e.src + ': ' + e.msg + (e.stack ? '\n' + e.stack : '')); } catch (x) { /* no console */ } }
    return e;
  }
  window.addEventListener('error', function (ev) {
    var msg = ev.message || (ev.error && ev.error.message) || 'error';
    if (/^ResizeObserver loop/.test(msg)) { NEWUI.benign++; return; }   // the browser's harmless layout notice
    note('error', ev.error || msg, { file: ev.filename, line: ev.lineno });
  });
  window.addEventListener('unhandledrejection', function (ev) { note('rejection', ev.reason); });
  NEWUI.note = note;

  // ---------- small helpers ----------
  function $(id) { return document.getElementById(id); }
  function elOf(x) { return typeof x === 'string' ? $(x) : x && x.nodeType === 1 ? x : null; }
  function slice(a, i) { return Array.prototype.slice.call(a, i || 0); }
  function guard(src, fn, self, args) { try { return fn.apply(self, args || []); } catch (e) { note(src, e); } }
  function kinds(n) { var s = n.getAttribute && n.getAttribute('data-reveal'); return s ? s.split(/\s+/).filter(Boolean) : []; }
  function viewOf(n) { var v = null; kinds(n).forEach(function (k) { if (k.indexOf('view:') === 0) v = k.slice(5); }); return v; }

  // ---------- events ----------
  var subs = {};
  function emit(ev) {
    var l = subs[ev]; if (!l || !l.length) return;
    var args = slice(arguments, 1);
    l.slice().forEach(function (fn) { guard('on:' + ev, fn, null, args); });
  }
  NEWUI.on = function (ev, fn) {
    if (typeof fn !== 'function') { note('on:' + ev, 'not a function'); return function () {}; }
    (subs[ev] = subs[ev] || []).push(fn);
    return function () { NEWUI.off(ev, fn); };
  };
  NEWUI.off = function (ev, fn) { var l = subs[ev], i = l ? l.indexOf(fn) : -1; if (i >= 0) l.splice(i, 1); };
  NEWUI.emit = emit;

  // ---------- modules ----------
  var mods = [];
  function runInit(m) { if (m.inited) return; m.inited = true; if (typeof m.def.init === 'function') guard('module:' + m.name + ':init', m.def.init, m.def, [NEWUI.api]); }
  function runReady(m) { if (m.readied) return; m.readied = true; if (typeof m.def.ready === 'function') guard('module:' + m.name + ':ready', m.def.ready, m.def, [NEWUI.api]); }
  NEWUI.module = function (name, def) {
    def = def || {};
    if (mods.some(function (m) { return m.name === name; })) { note('module:' + name, 'registered twice'); return def; }
    var m = { name: String(name), def: def, inited: false, readied: false };
    mods.push(m);
    if (NEWUI.phase !== 'load') runInit(m);
    if (NEWUI.phase === 'ready') runReady(m);
    return def;
  };
  NEWUI.modules = function () { return mods.map(function (m) { return m.name; }); };

  // ---------- wrap / override ----------
  var overrides = {}, wrapped = {};
  NEWUI.wrap = function (name, fn) {
    if (typeof fn !== 'function') { note('wrap:' + name, 'not a function'); return fn; }
    if (wrapped[name]) note('wrap:' + name, 'wrapped twice');
    wrapped[name] = fn;
    var w = function () {
      var o = overrides[name], r;
      if (o) {
        try { r = o.call(this, fn, arguments); }
        catch (e) { note('override:' + name, e); r = fn.apply(this, arguments); }
      } else r = fn.apply(this, arguments);
      emit('after:' + name, arguments, r);
      return r;
    };
    w.orig = fn;
    return w;
  };
  NEWUI.override = function (name, fn) {
    if (typeof fn !== 'function') { note('override:' + name, 'not a function'); return false; }
    if (overrides[name]) { note('override:' + name, 'a second override was refused (one per name)'); return false; }
    if (NEWUI.phase !== 'load' && !wrapped[name]) note('override:' + name, 'app/app.js does not wrap this name (see its bridge)');
    overrides[name] = fn;
    return true;
  };
  NEWUI.wrapped = function () { return Object.keys(wrapped); };

  // ---------- providers ----------
  var providers = {}, STUBS = { diff: function () { return []; }, undo: function () { return false; }, draft: function () { return null; } };
  NEWUI.provide = function (name, fn) {
    if (typeof fn !== 'function') { note('provide:' + name, 'not a function'); return; }
    if (providers[name]) note('provide:' + name, 'provided twice (the last one counts)');
    providers[name] = fn;
    emit('provide', name);
  };
  NEWUI.get = function (name) {
    var f = providers[name] || STUBS[name];
    if (!f) return undefined;
    try { return f.apply(null, slice(arguments, 1)); }
    catch (e) { note('get:' + name, e); return STUBS[name] ? STUBS[name]() : undefined; }
  };
  NEWUI.has = function (name) { return !!providers[name]; };

  // Core's own overrides: render = the ranking (P2's provider, else the classic render), then 'render' for the dock;
  // lyApply = nothing (the classic layout editor moves .colmain / .colside boxes, which this page does not have).
  NEWUI.override('render', function (orig, args) {
    var r, rank = providers.ranking;
    if (rank) { try { r = rank(orig, args); } catch (e) { note('provide:ranking', e); r = orig.apply(null, args); } }
    else r = orig.apply(null, args);
    emit('render', args);
    return r;
  });
  NEWUI.override('lyApply', function () { /* the classic box mover must not touch this page */ });

  // ---------- reveal ----------
  // revealers[kind] or revealers['kind:value']: three packages share 'unfold' (char / dock / charts), one value each
  var revealers = Object.create(null), coreOpened = new WeakSet();
  NEWUI.revealer = function (kind, fn) {
    if (typeof fn !== 'function') { note('revealer:' + kind, 'not a function'); return; }
    if (revealers[kind]) note('revealer:' + kind, 'registered twice (the last one counts)');
    revealers[kind] = fn;
  };
  // the browser's own details.open (core sets it directly: its own 'open' hook below is for everyone else)
  var OPEN = window.HTMLDetailsElement && Object.getOwnPropertyDescriptor(HTMLDetailsElement.prototype, 'open');
  function setOpen(d, v) { if (OPEN && OPEN.set) OPEN.set.call(d, v); else d.open = v; }
  function openDetails(n) { if (n.tagName === 'DETAILS' && !n.open) { coreOpened.add(n); setOpen(n, true); } }
  // Round 382: a part without a box of its own (the settings card while the Gear tab is open: display: contents, column.css)
  // stands for its first child with one (the tab row). unstuck: a sticky row is scrolled to where it belongs, not to where it sticks.
  NEWUI.boxOf = function (t) {
    if (t.getClientRects().length || getComputedStyle(t).display !== 'contents') return t;
    return slice(t.children).filter(function (c) { return c.getClientRects().length; })[0] || t;
  };
  NEWUI.unstuck = function (t, fn) {
    var was = t.style.position, stuck = getComputedStyle(t).position === 'sticky';
    if (stuck) t.style.position = 'static';
    try { fn(); } finally { if (stuck) t.style.position = was; }
  };
  // scrollIntoView also scrolls the window. In M's frame (#app is a grid of the window's height, 1101 px and up: only the
  // list, the dock and the column scroll) a target inside #app keeps the frame in place: when the call moved the window,
  // the window goes back to the frame's top (hooks P1-1, P5-2, P7-3). Outside #app (#chartArea) and in one column
  // (#app a block, the page scrolls): the browser's own scroll, as before.
  function scrollIn(t, block) {
    t = NEWUI.boxOf(t);
    if (!t.getClientRects().length || !t.scrollIntoView) return;
    var app = $('app'), x = window.scrollX, y = window.scrollY;
    var framed = !!app && app !== t && app.contains(t) && getComputedStyle(app).display === 'grid';
    NEWUI.unstuck(t, function () { t.scrollIntoView({ block: block || 'nearest', inline: 'nearest' }); });
    if (framed && (window.scrollX !== x || window.scrollY !== y)) window.scrollTo(x, Math.max(0, Math.round(app.getBoundingClientRect().top + window.scrollY)));
  }
  NEWUI.reveal = function (target, opts) {
    var t = elOf(target); if (!t) return false;
    opts = opts || {};
    var chain = [];
    for (var n = t; n && n.nodeType === 1; n = n.parentElement) chain.unshift(n);
    chain.forEach(function (node) {
      kinds(node).forEach(function (kv) {
        var i = kv.indexOf(':'), kind = i < 0 ? kv : kv.slice(0, i), key = revealers[kv] ? kv : kind, f = revealers[key];
        if (f) guard('reveal:' + key, f, null, [i < 0 ? '' : kv.slice(i + 1), node, t]);
      });
      if (opts.open !== false) openDetails(node);
    });
    if (opts.scroll !== false) scrollIn(t, opts.block);
    if (opts.flash) NEWUI.flash(t);
    emit('reveal', t);
    return true;
  };
  NEWUI.flash = function (x) {
    var t = elOf(x); if (!t) return;
    t.classList.remove('hl'); void t.offsetWidth; t.classList.add('hl');
    clearTimeout(t.__nflash); t.__nflash = setTimeout(function () { t.classList.remove('hl'); }, 1600);
  };

  // ---------- the column views (#char[data-view]) and the <details> that are views ----------
  var VIEWS = ['char', 'build', 'io'], VIEW_BOX = { build: 'editor', io: 'tools' };
  NEWUI.view = function (v) {
    var c = $('char');
    if (!arguments.length) return c ? c.getAttribute('data-view') : null;
    if (VIEWS.indexOf(v) < 0 || !c) return false;
    var prev = c.getAttribute('data-view');
    c.setAttribute('data-view', v);
    slice(c.querySelectorAll('[data-reveal]')).forEach(function (n) { var nv = viewOf(n); if (nv) n.hidden = nv !== v; });
    slice(c.querySelectorAll('button[data-view]')).forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-view') === v)); });
    Object.keys(VIEW_BOX).forEach(function (k) {
      var d = $(VIEW_BOX[k]); if (!d || d.open === (k === v)) return;
      if (k === v) coreOpened.add(d);
      setOpen(d, k === v);
    });
    if (prev !== v) emit('view', v, prev);
    return true;
  };
  NEWUI.revealer('view', function (v) { NEWUI.view(v); });
  NEWUI.revealer('ctab', function (tabId) { var b = $(tabId); if (b && b.getAttribute('aria-selected') !== 'true') b.click(); });
  // A <details> with a data-reveal kind opened by app.js or by hand (toggle does not bubble: capture) is revealed where it
  // lives; one of the views closed while shown goes back to the character view.
  document.addEventListener('toggle', function (ev) {
    var d = ev.target; if (!d || d.tagName !== 'DETAILS' || !kinds(d).length) return;
    var mine = coreOpened.has(d); coreOpened.delete(d);
    var v = viewOf(d);
    if (d.open) { if (!mine) NEWUI.reveal(d); }
    else if (v && NEWUI.view() === v) NEWUI.view('char');
  }, true);
  // app.js opens #editor, #tools, #compare … with .open = true and scrolls to them or fills them in the same breath (the
  // toggle event comes a moment later): the static <details> with a data-reveal kind get their own 'open' property, which
  // reveals them first, so they are shown when app.js's next line runs.
  function hookOpen(d) {
    if (!OPEN || !OPEN.set || Object.prototype.hasOwnProperty.call(d, 'open')) return;
    var busy = false;
    Object.defineProperty(d, 'open', {
      configurable: true, enumerable: true,
      get: function () { return OPEN.get.call(this); },
      set: function (v) {
        if (v && !busy && !OPEN.get.call(this)) { busy = true; coreOpened.add(this); try { NEWUI.reveal(this); } finally { busy = false; } }
        OPEN.set.call(this, v);
      },
    });
  }

  // ---------- steps ----------
  var STEP_TAB = { 5: 'tab_gear', 6: 'tab_buffs', 7: 'tab_fight' }, TAB_STEP = { tab_gear: 5, tab_buffs: 6, tab_cons: 6, tab_fight: 7 };
  NEWUI.focusStep = function (n) {
    n = +n;
    var target, mark;
    if (STEP_TAB[n]) {
      var on = document.querySelector('.tabs [role=tab][aria-selected="true"]'), id = on && TAB_STEP[on.id] === n ? on.id : STEP_TAB[n];
      target = $(id); if (!target) return false;
      NEWUI.reveal(target, { scroll: false });
      if (target.getAttribute('aria-selected') !== 'true') target.click();
      mark = NEWUI.boxOf(target.closest('.card') || target);
    } else if ((n >= 1 && n <= 4) || n === 8) {
      target = $('bs-' + n) || $('editor'); if (!target) return false;
      NEWUI.reveal(target, { scroll: false });
      mark = target;
    } else return false;
    scrollIn(mark, 'start');
    NEWUI.flash(mark);
    emit('step', n);
    return true;
  };

  // ---------- selection, row reference, dock tabs ----------
  NEWUI.select = function (id, noRender) {
    id = id == null || id === '' ? null : String(id);
    var prev = NEWUI.sel; NEWUI.sel = id;
    if (prev !== id) emit('select', id, prev);
    if (!noRender && NEWUI.api) NEWUI.api.select(id);
    return id;
  };
  NEWUI.setRowRef = function (id) {
    id = id == null || id === '' ? null : String(id);
    var prev = NEWUI.rowRef; NEWUI.rowRef = id;
    if (prev !== id) { emit('rowRef', id, prev); if (NEWUI.api) NEWUI.api.render(); }
    return id;
  };
  var docks = {};
  NEWUI.dockTab = function (name, def) {
    if (arguments.length < 2) return docks[name] || null;
    if (def == null) delete docks[name];
    else {
      var o = { name: name, label: name, icon: '', order: 100, render: null, enabled: null };
      Object.keys(def).forEach(function (k) { o[k] = def[k]; });
      o.name = name; docks[name] = o;
    }
    emit('dockTabs', NEWUI.dockTabs());
    return docks[name] || null;
  };
  NEWUI.dockTabs = function () {
    return Object.keys(docks).map(function (k) { return docks[k]; }).sort(function (a, b) { return (a.order - b.order) || (a.name < b.name ? -1 : 1); });
  };

  // ---------- popovers ----------
  var pops = {}, popName = null;
  NEWUI.popover = function (name, def) { pops[name] = def || {}; };
  function popEl(name) { var d = pops[name] || {}; return elOf(d.el) || $(name + 'Pop'); }
  function popBtns(name) {
    var d = pops[name] || {}, list = slice(document.querySelectorAll('[data-pop="' + name + '"]')), b = elOf(d.button);
    if (b && list.indexOf(b) < 0) list.push(b);
    return list;
  }
  NEWUI.pop = function (name, open) {
    if (!arguments.length) return popName;
    var next = name == null ? null : open === true ? name : open === false ? (popName === name ? null : popName) : popName === name ? null : name;
    if (next === popName) return popName;
    var prev = popName, d, e;
    if (prev) {
      d = pops[prev] || {}; e = popEl(prev);
      if (e) e.hidden = true;
      popBtns(prev).forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
      if (typeof d.close === 'function') guard('pop:' + prev, d.close, d, [e]);
    }
    popName = next;
    if (next) {
      d = pops[next] || {}; e = popEl(next);
      if (typeof d.render === 'function') guard('pop:' + next, d.render, d, [e]);
      if (e) e.hidden = false;
      popBtns(next).forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    }
    emit('pop', popName, prev);
    return popName;
  };

  // ---------- toast, storage ----------
  var toastT = 0;
  NEWUI.toast = function (text, ms) {
    var t = $('toast'); if (!t) return;
    t.textContent = String(text); t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, ms || 1800);
  };
  NEWUI.store = function (key, value) {
    var k = 'wfs.new.' + key, get = arguments.length < 2;
    try {
      if (get) { var v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); }
      if (value == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(value));
    } catch (e) { if (get) return null; }
    return value;
  };

  // ---------- delegated clicks and keys (registered before app/app.js's own) ----------
  document.addEventListener('click', function (ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var pb = t.closest('[data-pop]');
    if (pb) { NEWUI.pop(pb.getAttribute('data-pop')); return; }
    if (popName && t.isConnected) {                                    // a click outside the open popover closes it
      var pe = popEl(popName);
      if (!(pe && pe.contains(t)) && !popBtns(popName).some(function (b) { return b.contains(t); })) NEWUI.pop(null);
    }
    var vb = t.closest('button[data-view]'), vv = vb && vb.getAttribute('data-view');   // a view button (char / build / io), anywhere; other data-view values are not core's
    if (vb && VIEWS.indexOf(vv) >= 0) { NEWUI.view(vv); var cb = $('cbody'); if (cb) cb.scrollTop = 0; return; }
    if (t.closest('[data-gearshow]')) NEWUI.reveal('gear', { scroll: false });   // "Show it in the gear builder": app.js scrolls to #gear next
    var px = t.closest('[data-proxy]');
    if (px) {
      ev.preventDefault();
      var real = $(px.getAttribute('data-proxy'));
      if (!real || real === px || real.disabled) return;
      if (px.hasAttribute('data-proxy-reveal')) NEWUI.reveal(real);
      real.click();
    }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && popName) { NEWUI.pop(null); ev.preventDefault(); }
  });

  // ---------- focus after a redraw (round 383) ----------
  // Many buttons redraw the list they sit in (pins, +4 races, the item lists, Put it on); the browser then drops the focus to
  // <body>. If a click lost it this way, the same button of the new list gets it back, else its heir (HEIR), else the row it
  // was in, else the selected row. The page never scrolls for it; a focus that something else set stays.
  var FKEYS = ['data-pin', 'data-races', 'data-race', 'data-gpick', 'data-gepick', 'data-gfav', 'data-ngwear', 'data-vswear', 'data-gowear', 'data-gslot', 'data-gact', 'data-rk', 'data-id'];
  var HEIR = { 'data-ngwear': function (v) { return ['data-gitem', v.split(':')[1]]; },          // "on" now: the item itself
    'data-gact': function (v) { return v === 'off' ? ['data-gact', 'equip'] : v === 'unenchant' ? ['data-gact', 'enchant'] : null; } };
  function shown(n) { return !!(n && n.isConnected && n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden'); }
  function near(box, key, val, y) {             // the shown element with that mark, the one closest to where the button was
    return slice(box.querySelectorAll('[' + key + '="' + CSS.escape(val) + '"]')).filter(shown).map(function (n) { return { n: n, d: Math.abs(n.getBoundingClientRect().top - y) }; })
      .sort(function (a, z) { return a.d - z.d; }).map(function (x) { return x.n; })[0] || null;
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest('button, [tabindex]'); if (!b || document.activeElement !== b) return;
    var key = FKEYS.filter(function (k) { return b.hasAttribute(k); })[0]; if (!key) return;
    var val = b.getAttribute(key), y = b.getBoundingClientRect().top, row = b.closest('tr[data-id]'), rid = row && row.getAttribute('data-id'), ids = [];
    for (var n = b.parentElement; n; n = n.parentElement) if (n.id) ids.push(n.id);
    setTimeout(function () {
      if (shown(b) || (document.activeElement && document.activeElement !== document.body)) return;
      var h = HEIR[key] && HEIR[key](val), to = null;
      ids.forEach(function (id) { var box = !to && $(id); if (box) to = near(box, key, val, y) || (h && near(box, h[0], h[1], y)); });
      if (!to && ids.indexOf('buildPanel') >= 0) to = (rid && near($('buildPanel'), 'data-id', rid, y)) || document.querySelector('#results tr.row.sel');
      if (to) to.focus({ preventScroll: true });
    }, 0);
  }, true);

  // ---------- the two init phases ----------
  NEWUI._init = function (api) {                // the bridge at the top of app/app.js, once
    if (NEWUI.phase !== 'load') { note('init', 'the bridge ran twice'); return; }
    NEWUI.api = api; NEWUI.phase = 'init';
    Object.keys(overrides).forEach(function (n) { if (!wrapped[n]) note('override:' + n, 'app/app.js does not wrap this name (see its bridge)'); });
    guard('core:init', function () { slice(document.querySelectorAll('details[data-reveal]')).forEach(hookOpen); NEWUI.view(NEWUI.view() || 'char'); });
    mods.forEach(runInit);
    emit('init');
  };
  NEWUI._ready = function () {                  // app/new/boot.js, after app/app.js
    if (NEWUI.phase === 'ready') return;
    if (NEWUI.phase !== 'init') { note('boot', 'app/app.js did not start the new layout (its bridge did not run)'); return; }
    NEWUI.phase = 'ready';
    mods.forEach(runReady);
    emit('ready');
  };
})();
