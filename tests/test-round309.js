// Round 309 tests — the user: "yes add +30 shadow wrath gloves to the list". Master's Gloves (10251, item level 63, Requires Level
// 58, Binds when equipped, 51 Armor, a random enchantment) kept as its "of Shadow Wrath" roll, +30 Shadow (A124), like Master's
// Boots / Belt / Leggings of Shadow Wrath: in the gear builder, "What should I get next?", the tooltips and the armory import. On no
// list.
(function () {
  var GLOVES = 10251, NAME = "Master's Gloves of Shadow Wrath";
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }

  T.run('round 309: Master\'s Gloves of Shadow Wrath', function () {
    T.group('round 309: the item');
    var it = WL.ITEMS[GLOVES], boots = WL.ITEMS[10247];
    T.ok(it && it.name === NAME, 'item 10251 kept as its Shadow Wrath roll');
    if (!it) return;
    T.ok(it.slot === 'hands' && WL.gearFits('hands', it) && it.quality === 'uncommon' && it.ilvl === 63 && it.req === 58, 'green gloves, item level 63, Requires Level 58');
    T.eq(JSON.stringify(it.stats), '{"shadowSp":30}', '+30 Shadow damage, nothing else');
    T.ok(it.from === 'World drop' && it.src === 'drop' && !it.raid && (it.phase || 1) === 1, 'a world drop, Phase 1, no raid');
    T.ok(['quality', 'ilvl', 'req', 'from', 'src', 'phase', 'raid'].every(function (k) { return it[k] === boots[k]; }), 'all else as the boots of the same item level');
    T.ok(it.icon >= 0 && it.icon === WL.ITEM_ICONS.names.indexOf('inv_gauntlets_27') && it.icon === WL.ITEMS[12977].icon, 'its icon (inv_gauntlets_27) is in the icon sheet, the one of Magefist Gloves');
    T.eq(WL.ITEM_DB.count, Object.keys(WL.ITEMS).length, 'the list\'s count is right');

    T.group('round 309: where it shows');
    var hits = Object.keys(WL.ITEMS).filter(function (id) { return WL.gearFits('hands', WL.ITEMS[id]) && /shadow wrath/i.test(WL.ITEMS[id].name); }).map(Number);
    T.eq(hits.join(), String(GLOVES), 'a hands-slot search for "shadow wrath" finds it');
    var g = WL.gearSheet({ on: true, slots: { hands: { id: GLOVES } }, enchants: {}, manual: {} }, WL.DEFAULT_CONFIG).items;
    T.ok(g.shadowSp === 30 && !g.sp && !g.fireSp, 'worn, +30 to Shadow only');
    var P = WL.PRE_RAID_BIS.wrack_ds, gb = { on: true, slots: { hands: { id: P.hands } }, enchants: {}, manual: {} };
    var group = WL.nextGearGroups(gb).filter(function (x) { return x.slots.indexOf('hands') >= 0; })[0];
    function pool(b) { return WL.nextGearPool(b, group, { phase: 1, raid: false, faction: 'Horde' }).map(function (x) { return x.id; }); }
    T.ok(pool(gb).indexOf(GLOVES) >= 0 && WL.nextGearAllowed(gb, 'hands', GLOVES), 'What should I get next?: in the hands pool (Phase 1, no raid drops)');
    gb.slots.hands = { id: GLOVES };
    T.ok(pool(gb).indexOf(GLOVES) < 0, 'not while it is worn');
    T.eq(WL.nextGearSource(it), 'World drop', 'its source there');
    var t = (WL.ITEM_TIPS || {})[GLOVES] || '';
    if (!WL.ITEM_TIPS) T.warn('data/item-tips.js not loaded');
    else T.ok(/Master's Gloves of Shadow Wrath/.test(t) && /class="q2"/.test(t) && /Hands/.test(t) && /51 Armor/.test(t) && /\+30 Shadow Spell Damage/.test(t) && /Durability 25 \/ 25/.test(t) && /Requires Level 58/.test(t) && !/Random enchantment/i.test(t), 'its tooltip (51 Armor, +30 Shadow Spell Damage)');

    T.group('round 309: the armory import');
    function to(name, stats, id) {
      return WL.armoryToSim({ character: { name: 'Tester', slug: 't', region: 'eu', level: 60, race: { enum: 'ORC' }, 'class': { enum: 'WARLOCK' }, specs: [], stats: {}, gear: { hand: { id: id || GLOVES, name: name, quality: { type: 'UNCOMMON' }, inventory_type: { type: 'HAND' }, item_subclass: { id: 1 },
        stats: Object.keys(stats).map(function (k) { return { type: { type: k, name: k }, value: stats[k] }; }), enchantments: [], spells: [], bonus_list: [13070] } } } });
    }
    var r = to(NAME, { BONUS_STAT_SHADOW_DAMAGE_DONE: 30 });
    T.ok(JSON.stringify(r.slots.hands) === JSON.stringify({ id: GLOVES }) && r.itemsKnown === 1 && !r.notes.items.length, 'the Shadow Wrath +30 roll is the listed item');
    r = to("Master's Gloves of Shadow Wrath", { BONUS_STAT_SHADOW_DAMAGE_DONE: 29 });
    T.ok(r.slots.hands.custom && r.slots.hands.custom.stats.shadowSp === 29, 'a +29 roll: its own numbers');
    r = to("Master's Gloves of Fiery Wrath", { BONUS_STAT_FIRE_DAMAGE_DONE: 30 });
    T.ok(r.slots.hands.custom && r.slots.hands.custom.stats.fireSp === 30, 'another suffix: the rolled stats, not the listed ones');

    T.group('round 309: the lists and the sources');
    var A = WL.PRE_RAID_BIS, M = WL.MAX_PRE_RAID_BIS;
    T.ok(Object.keys(A).every(function (k) { return A[k].hands !== GLOVES && M[k].hands !== GLOVES; }), 'worn by no list');
    var gi = src('../tools/gen-items.js'), gt = src('../tools/gen-tooltips.js');
    if (gi) T.ok(/\n  10251: \{ s: \{ shasplpwr: 30 \}, name: "Master's Gloves of Shadow Wrath"/.test(gi) && /FROM_FIX = \{[^}]*10251: 'World drop'/.test(gi) && /WORLD_DROP = \{[^}]*10251: 1/.test(gi), 'tools/gen-items.js: STATS_FIX, FROM_FIX and WORLD_DROP');
    if (gt) T.ok(/\n  10251: '<table>/.test(gt), 'tools/gen-tooltips.js: its tooltip');
    var al = src('../private/bis-page/alts.js'), no = src('../private/bis-page/notes.js');   // local only
    if (al) T.ok(al.indexOf("const SW = id => !!(WL.ITEMS[id] && / of Shadow Wrath$/.test(WL.ITEMS[id].name))") >= 0 && / of Shadow Wrath$/.test(it.name), 'the pre-raid page\'s one-Shadow-Wrath-item rule knows it by its name');
    if (no) T.ok(/\n +10251: \['Expensive'\]/.test(no), 'its downside there: Expensive');
  });
})();
