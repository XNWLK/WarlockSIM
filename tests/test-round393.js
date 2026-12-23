// Round 393 (user: "fill the sim's gaps"): items with a random part ("… of Shadow Wrath") by their bonus number, and worn items without
// anything the sim counts (data/item-rolls.js, WL.rolledItem in app/gear-builder.js).
(function () {
  if (!WL.ITEM_ROLLS || !WL.rolledItem) return;
  var st = function (id, b) { var it = WL.gearItem(WL.rolledItem(id, b == null ? [] : [b])); return it && it.stats; };
  T.run('round 393: rolls as the in-game tooltips show them', function () {
    [[14313, 12761, 'Celestial Cape of Shadow Wrath', { shadowSp: 19 }], [14330, 12757, 'Eternal Bindings of Fiery Wrath', { fireSp: 21 }], [10210, 12718, 'Elegant Mantle of the Eagle', { sta: 13, int: 13 }],
      [11979, 12747, 'Peridot Circle of the Channeler', { sta: 11, spi: 6, sp: 6 }], [10504, 13062, 'Green Lens of Shadow Wrath', { sta: 10, shadowSp: 34 }], [10828, 13106, 'Dire Nail of the Channeler', { sta: 9, spi: 6, sp: 67 }],
      [10143, 12731, "High Councillor's Robe of Stamina", { sta: 28 }], [12926, 13202, 'Flaming Band of the Owl', { fireSp: 24, int: 6, spi: 6 }]].forEach(function (x) {
      var it = WL.gearItem(WL.rolledItem(x[0], [x[1]])); T.eq(it.name, x[2], x[2]);
      WL.GEAR_STAT_KEYS.forEach(function (k) { if (it.stats[k] || x[3][k]) T.eq(it.stats[k], x[3][k], '… ' + k); });
    });
  });
  T.run('round 393: items the list has as one roll', function () {
    T.eq(JSON.stringify(WL.rolledItem(10247, [12761])), '{"id":10247}', "Master's Boots of Shadow Wrath +30: the listed item");
    T.eq(JSON.stringify(WL.rolledItem(10252, [12761])), '{"id":10252}', "Master's Leggings +40: the listed item");
    T.eq(JSON.stringify(st(10247, 12731)), '{"sta":21}', "Master's Boots of Stamina: no Shadow damage");
    T.eq(WL.rolledItem(10247, []), null, 'no number in the log: the list decides');
    T.eq(st(13386, 13048).mp5, 4, 'Archivist Cape: its own mana stays'); T.eq(st(13386, 13048).int, 9, '… and the roll comes on top');
  });
  T.run('round 393: unknown things', function () {
    T.eq(WL.rolledItem(19019, [12761]), null, 'an item without a random part'); T.eq(WL.rolledItem('constructor', [1]), null, 'no item number');
    var u = WL.gearItem(WL.rolledItem(14313, [99])); T.ok(u.rollUnknown && !Object.keys(u.stats).length, 'an unknown roll: no stats, and it says so');
    var c = WL.gearItem(WL.rolledItem(11122, [])); T.eq(c.name, 'Carrot on a Stick', 'nothing on it counts, but it has a name');
  });
  T.run('round 393: the table and the chooser', function () {
    var R = WL.ITEM_ROLLS, bad = Object.keys(R.items).filter(function (id) { var x = R.items[id]; return !x.name || !WL.GEAR_SLOTS.some(function (s) { return s.fits.indexOf(x.slot) >= 0; }) || !st(id, 12761) || !st(id, 12761).shadowSp; });
    T.eq(bad.join(), '', Object.keys(R.items).length + ' items: each has a name, a slot and a Shadow Wrath roll');
    var c = WL.rollChoices(14313); T.ok(c.length > 8 && c.every(function (x) { return Object.keys(x.item.stats).length; }), c.length + ' rolls to choose from');
    T.ok(WL.rollItems('back').some(function (x) { return x.id === 14313; }) && !WL.rollItems('trinket1').length, 'items by slot');
    var g = { on: true, slots: { back: WL.rolledItem(14313, [12761]) }, enchants: {}, manual: {} }; T.eq(WL.gearSheet(g, WL.pageDefaultConfig()).sheet.shadowSp, 19, 'it counts on the gear sheet');
  });
})();
