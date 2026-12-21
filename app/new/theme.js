// app/new/theme.js: the theme button of new.html (Auto / Light / Dark, 'wfs.theme' as on index.html), copied verbatim
// from index.html's inline theme script (P0). Loaded in the head, before the style sheets, so the theme applies before the
// first paint.
// Theme button (round 85, user): Auto (default — follows the system, or the theme the artifact viewer stamps on <html>),
// Light or Dark. An explicit choice sets data-theme on <html> (the CSS already has light / dark token sets for it) and is
// remembered per browser; Auto puts back whatever the viewer had stamped.
// Round 381: on the site (and the local copy of it) the browser runs only the page's own script files, nothing written into the page.
(function () {
  if (!/(^|\.)github\.io$|^localhost$|^127\.0\.0\.1$/.test(location.hostname) || !document.head) return;
  var m = document.createElement('meta'); m.httpEquiv = 'Content-Security-Policy'; m.content = "script-src 'self'; object-src 'none'; base-uri 'none'";
  document.head.appendChild(m);
})();
(function () {
  var root = document.documentElement, host = root.getAttribute('data-theme'), mine = null, mode = 'auto';
  try { var m = localStorage.getItem('wfs.theme'); if (m === 'light' || m === 'dark') mode = m; } catch (e) { /* storage off: Auto */ }
  function apply() {
    mine = mode === 'auto' ? host : mode;
    if (mine) root.setAttribute('data-theme', mine); else root.removeAttribute('data-theme');
    paint();
  }
  // The viewer may re-stamp the theme later: remember it for Auto, keep an explicit choice on top.
  new MutationObserver(function () {
    var v = root.getAttribute('data-theme');
    if (v === mine) return;
    host = v; apply();
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  function effective() {
    var v = root.getAttribute('data-theme');
    return v === 'light' || v === 'dark' ? v : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }
  var ICON = {
    auto: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor"/></svg>',
    light: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="currentColor"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6L13 13M3 13l1.4-1.4M11.6 4.4L13 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    dark: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 10.2A6 6 0 0 1 5.8 2.5a6 6 0 1 0 7.7 7.7z" fill="currentColor"/></svg>'
  };
  var NAME = { auto: 'Auto', light: 'Light', dark: 'Dark' };
  function next() { return mode === 'auto' ? (effective() === 'dark' ? 'light' : 'dark') : mode === 'light' ? 'dark' : 'auto'; }
  function paint() {
    var b = document.getElementById('themeBtn'); if (!b) return;
    b.innerHTML = ICON[mode] + NAME[mode];
    b.title = 'Colour theme: ' + NAME[mode] + (mode === 'auto' ? ' (follows your system / viewer setting)' : '') + '. Click for ' + NAME[next()] + '.';
    b.setAttribute('aria-label', b.title);
  }
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('themeBtn');
    b.addEventListener('click', function () {
      mode = next();
      try { if (mode === 'auto') localStorage.removeItem('wfs.theme'); else localStorage.setItem('wfs.theme', mode); } catch (e) { /* this page only */ }
      apply();
    });
    paint();
  });
  if (window.matchMedia) { var mq = matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', paint); }
  apply();
})();
