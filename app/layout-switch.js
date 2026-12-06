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
      return WL.encodeShare({ v: 1, d: d, f: WL.defaultsMark() }).then(function (code) { return '#share=' + code; }, function () { return ''; });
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
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
