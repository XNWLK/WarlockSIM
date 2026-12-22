// Round 384 tests — Xn, 2026-12-22: "hovering over both shadow bolt icons gives the same rank. i assume one of them is rank 2 though".
// A spell's tooltip shows the rank the build casts (spellTipByKey(k, b)): Shadow Demo's Shadow Bolt Rank 2, its highest-rank one Rank 9.
(function () {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function' || typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return;   // the page itself, in a frame (browser only)
  (T.page || T.async)('round 384: tooltips show the rank the build casts', function (done) {
    var G = 'round 384: tooltips show the rank the build casts', f = document.createElement('iframe'), t0 = Date.now();
    f.style.cssText = 'position:absolute;left:-9999px;width:1200px;height:800px'; f.src = '../index.html?t384'; document.body.appendChild(f);
    function icons(sel) { try { return [].slice.call(f.contentDocument.querySelectorAll(sel + ' img.ico')).filter(function (i) { return /^Shadow Bolt/.test(i.alt) && i.getAttribute('data-tip'); }).map(function (i) { return i.getAttribute('data-tip'); }); } catch (e) { return []; } }
    function rank(x) { return (/Rank (\d+)/.exec(x) || [])[1]; }
    (function wait() {
      var a = icons('.pdown').slice(0, 2), b = icons('td.nm').slice(0, 2);
      if ((a.length < 2 || b.length < 2) && Date.now() - t0 < 30000) { setTimeout(wait, 200); return; }
      T.group(G);
      T.eq(a.map(rank).join(), '2,9', 'the ranking: Shadow Demo\'s two Shadow Bolt icons are Rank 2 (its filler, the bigger share) and Rank 9');
      T.eq(b.map(rank).join(), '2,9', 'the damage table: the same');
      T.ok(/40 Mana/.test(a[0]) && /2\.2 sec cast/.test(a[0]) && /24\.5 Shadow damage on average \(\+62\.9% of Spell Power\)/.test(a[0]), 'Rank 2: 40 mana, 2.2 sec cast and its own damage');
      f.remove(); done();
    })();
  });
})();
