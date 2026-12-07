// app/new/help.js: "help text behind ⓘ" (new.html only). Long grey help paragraphs show their first sentence; the rest
// sits in a hidden span behind a small "ⓘ more" button that opens it inline (and "less" closes it again).
// Loaded with defer from the head of 00-shell.html, so it runs after app/new/boot.js: it registers the module 'help', which
// core starts at once (phase 'ready'). Its look (app/new/help.css) is linked from here, next to this file.
//
// Why at run time: the help text comes from several renderers (app/app.js, app/new/*.js) that re-draw it again and again.
// A MutationObserver (childList, whole body) asks for a pass; passes are throttled (one at most every 80 ms, every 500 ms
// while a Sim! runs) and drop their own mutations (takeRecords), so they never loop.
//
// What is folded: blocks matching SELECTOR (minus SKIP) whose text is MIN_LEN characters or more, that hold inline content
// only (no button, input, select, textarea, details, table, list, svg, div or p inside). Where the cut goes: the end of the
// first sentence (a ". " / "! " / "? " followed by a capital, outside brackets, in a text node of the block itself, so a
// link or any other element is never cut); when that is over MAX_FIRST characters, the first "; " / ": " / " — " / " · "
// between MIN_FIRST and MAX_FIRST; else the last space before WORD_AT (an ellipsis then marks the cut). At least MIN_REST
// characters must be left to hide, or the block stays as it is.
// How: the text node is split at the cut and every node after it is MOVED (not rebuilt) into <span class="hx-more" hidden>;
// a <button class="hx-tog" aria-expanded aria-controls> follows it. The button has no text of its own (its label is CSS
// content), so the block's textContent is exactly what the renderer wrote. A block that is re-rendered loses the fold and
// gets it again in the next pass; one the reader opened stays open (kept by its text, digits left out, for this page view).
//
// WL.NEWUI.helpFold = { SELECTOR, SKIP, pass(), blocks(), toggle(block, open?) } (for tests and the console).
(function () {
  'use strict';
  var SELECTOR = [
    '#totNote',                                   // the footnote under the column's Stats table (hit chance, weapon)
    '#cbody p.meta', '#cbody p.note',             // the column: Stats, buffs / consumables / fight panes, gear builder, editor, Codes & batch
    '#dockbody p.meta', '#dockbody p.note',       // the dock's tabs: DoT chart and timeline legends, damage notes, upgrades …
    '#chartArea p.meta', '#chartArea p.chcap'     // the Charts section: Build Scaling and the other captions, Racials by fight length
  ].join(', ');
  // already behind a disclosure of their own (More about these numbers, the tools' "more", the cheat box, gear options),
  // the ranking's Notes, and data lines that look like notes
  var SKIP = 'details.cmore, details.toolmore, details.adv, details.gbopt, #buildPanel .foot, .gbtot, .qold, [contenteditable], dialog';
  var NOT_INLINE = 'button, input, select, textarea, details, summary, table, ul, ol, div, p, svg, canvas, iframe';
  var MIN_LEN = 140, MIN_FIRST = 30, MAX_FIRST = 200, WORD_AT = 140, MIN_REST = 30;

  var N = window.WL && WL.NEWUI, A = null, obs = null, timer = 0, uid = 0, passes = 0, passMs = 0;
  var seen = typeof WeakMap === 'function' ? new WeakMap() : null;   // block -> textContent it was rejected with
  var opened = {};                                                    // key -> true: blocks the reader opened

  function keyOf(block) { return (block.textContent || '').replace(/[\d\s.,%±+−-]+/g, ' ').trim().slice(0, 60); }

  // the first non-space character after offset k of text node `node`, looking into the following siblings
  function nextChar(node, k) {
    var s = node.nodeValue.slice(k).replace(/^\s+/, '');
    for (var n = node.nextSibling; !s && n; n = n.nextSibling) s = (n.textContent || '').replace(/^\s+/, '');
    return s.charAt(0);
  }

  // where to cut the block: { node, offset, kind } or null
  function findCut(block) {
    var pos = 0, depth = 0, clause = null, word = null, kids = block.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var n = kids[i];
      if (n.nodeType === 3) {
        var s = n.nodeValue;
        for (var j = 0; j < s.length; j++) {
          var c = s.charAt(j), at = pos + j + 1;
          if (c === '(' || c === '[') { depth++; continue; }
          if (c === ')' || c === ']') { if (depth > 0) depth--; continue; }
          if (c === '.' || c === '!' || c === '?') {
            var k = j + 1, d = depth;
            while (k < s.length && /[)\]"'”’]/.test(s.charAt(k))) { if (/[)\]]/.test(s.charAt(k))) d--; k++; }
            if (d <= 0 && k < s.length && /\s/.test(s.charAt(k))) {
              var nc = nextChar(n, k);
              if (nc && !/[a-z]/.test(nc) && !/(^|[\s(])(e\.g|i\.e|vs|cf|approx|incl)$/i.test(s.slice(0, j))) {
                var end = pos + k;
                if (end >= MIN_FIRST && end <= MAX_FIRST) return { node: n, offset: k, kind: 'sentence' };
                if (end > MAX_FIRST) return clause || word;
              }
            }
          }
          if (depth === 0 && !clause && at >= MIN_FIRST && at <= MAX_FIRST) {
            if ((c === ';' || c === ':') && /\s/.test(s.charAt(j + 1) || ' ') ) clause = { node: n, offset: j + 1, kind: 'clause' };
            else if ((c === '—' || c === '·') && s.charAt(j - 1) === ' ' && s.charAt(j + 1) === ' ') clause = { node: n, offset: j + 1, kind: 'clause' };
          }
          if (/\s/.test(c) && at - 1 <= WORD_AT && at - 1 >= 60) word = { node: n, offset: j, kind: 'word' };
        }
        pos += s.length;
      } else {
        var t = n.textContent || '';
        for (var m = 0; m < t.length; m++) { var ch = t.charAt(m); if (ch === '(' || ch === '[') depth++; else if ((ch === ')' || ch === ']') && depth > 0) depth--; }
        pos += t.length;
      }
      if (pos > MAX_FIRST + 400 && (clause || word)) break;
    }
    return clause || word;
  }

  function restLen(cut) {
    var len = cut.node.nodeValue.slice(cut.offset).replace(/\s+/g, '').length;
    for (var n = cut.node.nextSibling; n; n = n.nextSibling) len += (n.textContent || '').replace(/\s+/g, '').length;
    return len;
  }

  function setOpen(block, open) {
    var btn = block.lastChild, more = btn && btn.previousSibling;
    if (!isFolded(block)) return false;
    more.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    block.classList.toggle('hx-open', !!open);
    if (open) opened[keyOf(block)] = true; else delete opened[keyOf(block)];
    return true;
  }

  function onClick(e) {
    var block = this.parentNode;
    e.preventDefault(); e.stopPropagation();                         // not a click on the row / box / table it sits in
    setOpen(block, this.getAttribute('aria-expanded') !== 'true');
  }

  function isFolded(block) {
    var btn = block.lastChild, more = btn && btn.previousSibling;
    return !!(btn && btn.nodeType === 1 && btn.classList.contains('hx-tog') && more && more.nodeType === 1 && more.classList.contains('hx-more'));
  }

  // put a folded block back the way the renderer left it (its nodes back in place, no span, no button)
  function unfold(block) {
    var tog = block.querySelector(':scope > .hx-tog'), more = block.querySelector(':scope > .hx-more');
    if (more) { while (more.firstChild) block.insertBefore(more.firstChild, more); more.remove(); }
    if (tog) tog.remove();
    block.classList.remove('hx', 'hx-cut', 'hx-open');
  }

  function fold(block) {
    if (isFolded(block)) return false;
    if (block.querySelector(':scope > .hx-tog, :scope > .hx-more')) unfold(block);   // something was added after the button
    var text = block.textContent || '';
    if (seen && seen.get(block) === text) return false;
    var ok = text.replace(/\s+/g, ' ').trim().length >= MIN_LEN && !block.closest(SKIP) && !block.querySelector(NOT_INLINE);
    var cut = ok && findCut(block);
    if (!cut || restLen(cut) < MIN_REST) { if (seen) seen.set(block, text); return false; }
    var rest = cut.offset < cut.node.nodeValue.length ? cut.node.splitText(cut.offset) : cut.node.nextSibling;
    var more = document.createElement('span');
    more.className = 'hx-more'; more.id = 'hxMore' + (++uid); more.hidden = true;
    while (rest) { var nx = rest.nextSibling; more.appendChild(rest); rest = nx; }
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'hx-tog';
    btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', more.id);
    btn.setAttribute('aria-label', 'Show the whole note');
    btn.title = 'Show / hide the rest of this note';
    btn.addEventListener('click', onClick);
    block.appendChild(more); block.appendChild(btn);
    block.classList.add('hx');
    if (cut.kind === 'word') block.classList.add('hx-cut');
    if (opened[keyOf(block)]) setOpen(block, true);
    return true;
  }

  function pass() {
    timer = 0;
    var t0 = Date.now(), n = 0;
    try {
      var list = document.querySelectorAll(SELECTOR);
      for (var i = 0; i < list.length; i++) if (fold(list[i])) n++;
    } catch (e) { if (N && N.note) N.note('help:pass', e); else if (window.console) console.error(e); }
    if (obs) obs.takeRecords();                                        // our own changes: no new pass for them
    passes++; passMs += Date.now() - t0;
    return n;
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(pass, A && A.running ? 500 : 80);
  }

  function start(api) {
    if (obs) return;
    A = api || (window.WL && WL.APP) || null;
    var css = document.createElement('link');                          // help.css, next to this file
    css.rel = 'stylesheet'; css.href = SRC.replace(/help\.js(\?.*)?$/, 'help.css');
    document.head.appendChild(css);
    pass();
    if (typeof MutationObserver === 'function') {
      obs = new MutationObserver(schedule);
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  var SRC = (document.currentScript && document.currentScript.src) || 'app/new/help.js';
  var api = {
    SELECTOR: SELECTOR, SKIP: SKIP, pass: pass,
    blocks: function () { return Array.prototype.slice.call(document.querySelectorAll('.hx')).filter(isFolded); },
    toggle: function (block, open) { return setOpen(block, open == null ? !block.classList.contains('hx-open') : !!open); },
    stats: function () { return { passes: passes, ms: passMs, folded: api.blocks().length }; }
  };
  if (N && typeof N.module === 'function') { N.helpFold = api; N.module('help', { ready: start }); }
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { start(null); });
  else start(null);
})();
