// Round 370 (Xn): the new layout is the only one on the site. Both buttons (#layoutSwitch) are gone and index.html's head
// script moves every visitor on to new.html (the classic page stays only on a local server, for us). With no button
// this file does nothing on either page (no click, no popup); it is kept with the classic layout for later.
// Layout switch (round 323, plan 1.9): one button in the header of both pages. index.html (the classic layout) has
// "Try the new layout", new.html has "Classic layout". A click remembers the pick in this browser ('wfs.layoutPick':
// 'new' or 'classic') and opens the other page with the settings as you have them now (as a share link's "#share=…"
// part, made from the settings on the page, typed or not; nothing at all when everything is at the defaults). Your
// builds, presets, gear builder and pins are kept in this browser already, so they are on the other page too.
// The pick is read by a tiny script in index.html's head: index.html is the page people open, so with 'new' it moves on
// to new.html (keeping "?…" and "#…"). new.html never moves anywhere by itself: a page you open on purpose stays.
// On arrival, the "Opened from a shared link" note says instead that the settings came along from the other layout.
(function () {
  var KEY = 'wfs.layoutPick', CAME = 'wfs.layoutSwitched';
  // Round 332: the address as this page arrived (this file runs before app.js takes "#share=…" out of it). Only a page that
  // came with settings reads the switch flag: another page of the site opening in the same tab at that moment (the test
  // suite's frames) must not use it up.
  var ARRIVED_WITH_SETTINGS = /(^#|&)share=/.test(location.hash);
  function isNew() { return !!(window.WL && window.WL.LAYOUT === 'new'); }
  function store(k, v, session) { try { (session ? sessionStorage : localStorage).setItem(k, v); } catch (e) { /* storage off: the switch still opens the page */ } }
  // The "#share=…" part for the settings as they are now; '' when every setting is at its default.
  function settingsHash() {
    var WL = window.WL, A = WL && WL.APP;
    if (!A || !WL.settingsDiff || !WL.encodeShare) return Promise.resolve('');
    try {
      if (A.readSettings) A.readSettings();                     // values typed but not yet read
      var d = WL.settingsDiff(JSON.parse(A.snapshot()));
      if (!Object.keys(d).length) return Promise.resolve('');
      // round 336: + l, the page's default level resistance (WL.shareDefaults; a link without it is from before round 336);
      // round 342: + i, the default of Count item summons (a link without it is from before round 342: summons on)
      return WL.encodeShare({ v: 1, d: d, f: WL.defaultsMark(), g: WL.PAGE_GEAR_MODE, l: WL.shareDefaults ? WL.shareDefaults().l : false, i: WL.shareDefaults ? WL.shareDefaults().i : false }).then(function (code) { return '#share=' + code; }, function () { return ''; });
    } catch (e) { return Promise.resolve(''); }
  }
  function go(btn) {
    var toNew = !isNew();
    btn.disabled = true;
    store(KEY, toNew ? 'new' : 'classic');
    settingsHash().then(function (hash) {
      if (hash) store(CAME, toNew ? 'classic' : 'new', true);
      location.href = (toNew ? 'new.html' : 'index.html') + location.search + hash;
    });
  }
  // After a switch: app.js says "Opened from a shared link: …"; say where the settings came from instead.
  function retell() {
    var from = null;
    if (!ARRIVED_WITH_SETTINGS) return;
    try { from = sessionStorage.getItem(CAME); sessionStorage.removeItem(CAME); } catch (e) { return; }
    var msg = document.getElementById('shareMsg');
    if (!from || !msg || !window.MutationObserver) return;
    var fix = function () {
      var t = msg.textContent, p = 'Opened from a shared link';
      if (t.indexOf(p) !== 0) return false;
      msg.textContent = 'Your settings came along from the ' + from + ' layout' + t.slice(p.length);
      return true;
    };
    if (fix()) return;
    var mo = new MutationObserver(function () { if (fix()) mo.disconnect(); });
    mo.observe(msg, { childList: true, characterData: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 20000);
  }
  function start() {
    var btn = document.getElementById('layoutSwitch');
    if (btn) {
      btn.hidden = false;
      btn.addEventListener('click', function (e) { e.preventDefault(); if (!btn.disabled) go(btn); });
      window.addEventListener('pageshow', function () { btn.disabled = false; });   // back to this page from the browser's cache
    }
    retell();
    if (btn) nudge(btn);
  }
  // Round 324 (user: give people a little popup that says "try the new layout"): on the classic page only, once per
  // browser, a small popup under the header button. Not shown when a layout was ever picked here ('wfs.layoutPick'),
  // once it was closed ('wfs.layoutNudge'), or while the welcome tour is open (it waits for the tour to end).
  // No storage (a private window, the artifact viewer): no popup, as it could not stay closed.
  var NUDGE = 'wfs.layoutNudge';
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return '1'; } }
  function nudge(btn) {
    if (isNew() || read(KEY) || read(NUDGE)) return;
    var box = null, tour = document.getElementById('tourCard');
    function place() {
      if (!box || box.hidden) return;
      var r = btn.getBoundingClientRect();
      if (!r.width) { box.style.display = 'none'; return; }   // the button is not on screen (page arranged without it)
      box.style.display = '';
      var w = box.offsetWidth, vw = document.documentElement.clientWidth, mid = r.left + r.width / 2;
      var left = Math.max(8, Math.min(mid - w / 2, vw - w - 8));
      box.style.left = (left + window.scrollX) + 'px';
      box.style.top = (r.bottom + window.scrollY + 10) + 'px';
      box.style.setProperty('--ax', Math.max(14, Math.min(w - 14, mid - left)) + 'px');
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() {
      store(NUDGE, '1');
      if (!box) return;
      box.hidden = true;
      window.removeEventListener('resize', place);
      document.removeEventListener('keydown', onKey);
    }
    function show() {
      if (box || read(KEY) || read(NUDGE) || btn.hidden) return;
      box = document.createElement('div');
      box.className = 'lnudge';
      box.id = 'layoutNudge';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-labelledby', 'layoutNudgeTitle');
      box.innerHTML = '<b id="layoutNudgeTitle">Try the new layout</b>' +
        '<p>Same sim, same numbers, a fresh look: every build in one ranked list, all the analytics in one place with tabs, ' +
        'and your character in one column. Your settings come along, and “Classic layout” brings you back any time.</p>' +
        '<div class="lnrow"><button type="button" class="resetbtn" data-n="no">No thanks</button>' +
        '<button type="button" class="primary" data-n="go">Try the new layout</button></div>';
      document.body.appendChild(box);
      box.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-n]');
        if (!b) return;
        close();
        if (b.getAttribute('data-n') === 'go' && !btn.disabled) go(btn);
      });
      window.addEventListener('resize', place);
      document.addEventListener('keydown', onKey);
      place();
    }
    function afterTour(fn) {
      if (!tour || tour.hidden || !window.MutationObserver) return fn();
      var mo = new MutationObserver(function () { if (tour.hidden) { mo.disconnect(); setTimeout(fn, 700); } });
      mo.observe(tour, { attributes: true, attributeFilter: ['hidden'] });
    }
    btn.addEventListener('click', close);   // the header button itself: seen, and the page moves on anyway
    setTimeout(function () { afterTour(show); }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
