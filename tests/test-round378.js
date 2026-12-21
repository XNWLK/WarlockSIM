// Round 378 (2026-12-21): Band of Fallen Ambition (280212), found while the items' effects were checked. Blood Ruby Pendant
// (18023) stays out: Wowhead Forever says it is not available to players.
(function () {
  T.run('round 378: Band of Fallen Ambition', function () {
    T.group('round 378: Band of Fallen Ambition');
    var it = WL.ITEMS[280212];
    T.ok(!!it && it.name === 'Band of Fallen Ambition' && it.slot === 'finger', 'it is in the item list, a ring');
    if (it) {
      T.near(it.stats.hitPct, 1.6, 1e-9, '1.6% hit');
      T.eq(Object.keys(it.stats).join(), 'hitPct', 'nothing else the sim uses (Strength and Agility do nothing for you)');
      T.ok(it.from === 'Drop: Valdrus Blackthorne' && it.raid === 'Hyjal Summit' && it.unique === true, 'Valdrus Blackthorne, Hyjal Summit, unique');
      T.ok(it.icon >= 0 && WL.ITEM_ICONS.names[it.icon] === 'inv_jewelry_ring_ahnqiraj_05', 'its icon');
    }
    if (WL.ITEM_TIPS) T.ok(/chance to hit by 1\.6%/.test(WL.ITEM_TIPS[280212] || ''), 'its tooltip');
    T.ok(!WL.ITEMS[18023], 'Blood Ruby Pendant is not in the list (not available to players)');
  });
})();
