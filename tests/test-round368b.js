// Round 368b tests (2026-12-18, Xn: "apply the item update"): 36 items whose item level the game raised (Wowhead's item list
// data and the game data agree): Demonheart Robes 65 → 72, Demonheart Skullcap 68 → 70, Bracers of the Unmade King 65 → 72,
// the Warden's signets 65 → 70 and every Premier PvP piece 65 → 68 / 70, with their new stats. research/raw/forever-items.json
// patched for those 36, data/item-db.js from tools/gen-items.js, their tooltips read again from Wowhead's tooltip service into
// research/raw/forever-tooltips.json and data/item-tips.js from tools/gen-tooltips.js. tools/item-patches.js: an item level above
// the 2026-12-14 patch's "after" means the game changed the item again, so that patch is left out for it (the Skullcap's
// 65 → 68 would have set it back from 70 to 68, and its armor from 87 to 85).
(function () {
  var NEW = [
    { id: 280883, name: 'Demonheart Robes', ilvl: 72, stats: { sp: 21, hitPct: 2.1, int: 17, sta: 23 }, tip: ['+23 Stamina', '+17 Intellect', 'by up to <span>21</span>', 'hit by 2.1%'] },
    { id: 280887, name: 'Demonheart Skullcap', ilvl: 70, stats: { sp: 22, hitPct: 1.1, pierce: 4, int: 18, sta: 21 }, tip: ['87 Armor', '+21 Stamina', '+18 Intellect', 'by up to <span>22</span>', 'pierce 4'] },
    { id: 280208, name: 'Bracers of the Unmade King', ilvl: 72, stats: { sp: 18, pierce: 3, int: 12, sta: 13 }, tip: ['+13 Stamina', '+12 Intellect', 'by up to <span>18</span>', 'pierce 3'] },
    { id: 275982, name: 'Warden\'s Signet of Brilliance', ilvl: 70, stats: { sp: 18, critPct: 1, sta: 13 }, tip: ['+13 Stamina', 'by up to <span>18</span>', 'critical strike by 1.0%'] },
    { id: 272685, name: 'Premier High Warlord\'s Tome of Destruction', ilvl: 68, stats: { sp: 15, int: 12, sta: 19 }, tip: ['+19 Stamina', '+12 Intellect', 'by up to <span>15</span>'] },
    { id: 278158, name: 'Premier Grand Marshal\'s Tome of Power', ilvl: 68, stats: { sp: 15, int: 12, sta: 19 }, tip: ['+19 Stamina', '+12 Intellect', 'by up to <span>15</span>'] }
  ];
  function same(a, b) { var ka = Object.keys(a).sort(), kb = Object.keys(b).sort(); return ka.join() === kb.join() && ka.every(function (k) { return a[k] === b[k]; }); }

  T.run('Round 368b: item-level raises (data/item-db.js, data/item-tips.js)', function () {
    T.group('Round 368b: the items');
    NEW.forEach(function (x) {
      var it = WL.ITEMS[x.id];
      T.ok(!!it && it.name === x.name && it.ilvl === x.ilvl, x.name + ' (' + x.id + '): item level ' + x.ilvl, it && (it.name + ' ' + it.ilvl));
      T.ok(!!it && same(it.stats, x.stats), x.name + ': stats ' + JSON.stringify(x.stats), it && JSON.stringify(it.stats));
    });
    T.group('Round 368b: the tooltips');
    var tips = WL.ITEM_TIPS;
    if (!tips) { T.warn('Round 368b: tooltips', 'WL.ITEM_TIPS not loaded here'); return; }
    NEW.forEach(function (x) {
      var h = tips[x.id] || '';
      T.ok(x.tip.every(function (s) { return h.indexOf(s) >= 0; }), x.name + ': the tooltip shows ' + x.tip.join(', '), h.slice(0, 300));
    });
    T.ok((tips[280887] || '').indexOf('85 Armor') < 0, 'Demonheart Skullcap: the 2026-12-14 patch (65 → 68, 85 Armor) is not applied over the newer item');
  });
})();
