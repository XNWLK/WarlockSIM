// Round 399 (2026-12-25): where raid items drop, and the "Against one kind of enemy" box shows the best combination first.
//  * Six Barrow Deeps items name their boss (Del'lynar Songwood, Darlissa, Sonya Darkhallow) instead of "one of the last three bosses" / a chest.
//  * The BiS page (private/bis-page, local only): template.html vsType.
//  * The best-combination search tries whole item sets (WL.gearSetMoves, app/gear-builder.js; app.js gbOptRun setStep).
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  T.run('Round 399: drop sources, and the best combination first', function () {
    T.group('Round 399: drop sources');
    var F = function (id) { return (WL.ITEMS[id] || {}).from; };
    [278940, 278671, 278971, 278975].forEach(function (id) { T.eq(F(id), "Drop: Del'lynar Songwood", WL.ITEMS[id].name); });
    T.eq(F(279498), 'Drop: Darlissa', 'Locket of Forbidden Love');
    T.eq(F(278976), 'Drop: Sonya Darkhallow', 'Footpads of Final Judgment');
    var vague = Object.keys(WL.ITEMS).filter(function (id) { return /one of the|'s Effects|Cache of/i.test(WL.ITEMS[id].from || ''); });
    T.eq(vague.join(), '', 'no item names a chest or "one of the bosses" as its source');

    T.group('Round 399: whole item sets in the best-combination search');
    // six slots: an own item or a Demonheart piece; each piece alone costs, the bonuses at 2 / 4 / 5 pieces pay
    var D = { shoulder: 280882, chest: 280883, legs: 280886, head: 280887, hands: 280888, feet: 280889 }, own = { shoulder: 278946, chest: 278236, legs: 278389, head: 278280, hands: 278971, feet: 278463 };
    var cost = { shoulder: 9, chest: 4, legs: 3, head: 2, hands: 8, feet: 5 }, S = Object.keys(D);
    var groups = S.map(function (s) { var a = {}, b = {}; a[s] = { id: own[s] }; b[s] = { id: D[s] }; return [a, b]; });
    var worn = function (best) { return S.filter(function (s, i) { return best[i][s].id === D[s]; }); };
    var dps = function (gain) { return function (best) { var w = worn(best), v = 1000; w.forEach(function (s) { v -= cost[s]; }); Object.keys(gain).forEach(function (n) { if (w.length >= +n) v += gain[n]; }); return v; }; };
    var moves = function (best, F) { return WL.gearSetMoves(groups, best, function (i, o) { var x = best.slice(); x[i] = o; return F(x); }); };
    var top = function (best, F) { return moves(best, F).slice().sort(function (a, b) { return F(b.best) - F(a.best); })[0]; };
    var none = groups.map(function (g) { return g[0]; }), F4 = dps({ 4: 30 });
    T.ok(S.every(function (s, i) { var x = none.slice(); x[i] = groups[i][1]; return F4(x) < F4(none); }), 'every piece alone is a loss, so one slot at a time stays put');
    var t = top(none, F4);
    T.eq(worn(t.best).join(), 'chest,legs,head,feet', 'the four pieces that cost least go on together');
    T.eq(F4(t.best), 1016, 'and the four-piece bonus counts');
    T.eq(worn(top(none, dps({ 2: 10 })).best).join(), 'legs,head', 'a two-piece bonus: only the two cheapest pieces');
    var all4 = t.best, bad = dps({ 4: 5 });
    T.eq(worn(top(all4, bad).best).join(), '', 'a worn set that is not worth it comes off as a whole');
    T.eq(moves(none, function () { return 1000; }).filter(function (m) { return worn(m.best).length < 2; }).length, 0, 'no move puts on a single piece');
    var one = groups.map(function (g) { return [g[0]]; });
    T.eq(WL.gearSetMoves(one, none, function () { return 1000; }).length, 0, 'no set pieces among the candidates (or locked slots): nothing extra to try');

    T.group('Round 399: the BiS page');
    var tp = src('../private/bis-page/template.html'); if (!tp) { T.warn('private/bis-page not readable here'); return; }
    T.ok(/Wear this, all together/.test(tp) && /Pick one of these instead/.test(tp) && !/Best together/.test(tp), 'the best combination comes first, the single swaps below it as a choice');
  });
})();
