// Round 298 tests (user: the page's buttons easier to tap on a phone): one block of CSS at the end of classic.html's style, only for touch
// screens and phone-narrow windows; the desktop rules above it are the same as before.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var HEAD = '@media (max-width: 640px), (pointer: coarse) {', PHONE = '@media (max-width: 640px) {';
  function body(css, at) { var d = 0, i = css.indexOf('{', at), s = i; for (; i < css.length; i++) { if (css[i] === '{') d++; else if (css[i] === '}' && !--d) return css.slice(s + 1, i); } return ''; }

  T.run('round 298: touch sizes', function () {
    T.group('round 298: finger-sized controls on touch screens');
    var h = src('../classic.html');
    if (!h) { T.warn('classic.html not readable here (file://)'); return; }
    var css = h.slice(h.indexOf('<style>') + 7, h.indexOf('</style>')), at = css.indexOf(HEAD), ph = css.indexOf(PHONE), b = at < 0 ? '' : body(css, at), p = ph < 0 ? '' : body(css, ph);
    T.ok(at > 0 && css.indexOf(HEAD, at + 1) < 0, 'one block for touch screens and phone-narrow windows');
    T.ok(ph > at && css.indexOf(PHONE, ph + 1) < 0, 'and one for phones after it');
    T.eq(css.slice(ph + PHONE.length + p.length + 1).replace(/\s+/g, ''), '', 'they are the last rules of the style');
    T.ok(/:where\(button, select, textarea, input:not\(\[type=checkbox\], \[type=radio\]\)\) \{ min-height: 38px; \}/.test(b), 'buttons, lists and fields: at least 38 px tall');
    T.ok(/select, textarea, input:not\(\[type=checkbox\], \[type=radio\]\) \{ font-size: 16px !important; \}/.test(b), 'lists and fields: 16 px text (iOS does not zoom in)');
    T.ok(/label\.c \{ min-height: 36px;/.test(b) && /:where\(summary\) \{ padding-block: 11px; \}/.test(b) && /\.btile \{ min-height: 40px; \}/.test(b), 'tick box rows, fold titles and buff tiles');
    T.ok(/\.pinbtn, \.rtog,[^{]*\{ min-height: 32px; min-width: 32px; \}/.test(b), 'small buttons in rows: at least 32 px');
    T.eq((b.match(/min-height: (\d+)px/g) || []).filter(function (x) { return +/\d+/.exec(x)[0] < 32; }).join(), '', 'nothing in the block is under 32 px');
    T.ok(/#gbMid \{ overflow-x: auto; \}/.test(p), 'phones: the gear builder\'s sums stay in their card');

    T.group('round 298: the desktop rules are untouched');
    var desk = css.slice(0, at);
    T.ok(desk.indexOf('pointer: coarse') < 0, 'no touch rule above the block');
    ['button { font: 600 12.5px var(--sans); border-radius: 4px; padding: 6px 12px;', 'select { font: 12px var(--sans); padding: 2px 4px;', '.resetbtn { padding: 3px 9px; font-size: 11.5px;',
      '.tabs button { border: 0;', 'input[type=number] { width: 100%; font: 12.5px var(--mono); padding: 3px 6px;', 'textarea, input[type=text] { font: 11.5px var(--mono); padding: 5px 7px;',
      '.cdlane { position: relative; height: 18px;', '.gbtab td { font-size: 12px; padding: 2px 5px; }'].forEach(function (r) { T.ok(desk.indexOf(r) >= 0, r); });
    T.eq((desk.match(/min-height: (32|36|38|40|44)px/g) || []).length, 0, 'no touch height outside the block');
  });
})();
