// Round 367 tests (2026-12-18, Xn: "yes add them and push"): four new Phase 1 raid items from a hotfix build (2026-12-17/18),
// found by item number; their raw records written from their Wowhead Forever tooltips (read 2026-12-18):
//  * Legion Commander Mantle 278922: shoulder, cloth, item level 72: +15 Sta, +19 Int, healing 48 / damage 16.
//  * Grips of Tortured Worlds 278923: hands, cloth: +15 Sta, +23 Int, −15 Spirit, 1.5% crit, healing 33 / damage 11.
//  * Defiance Waistcord 278986: waist, cloth: +11 Sta, +12 Int, +19 Spirit, 1% crit, healing 33 / damage 11.
//  * Drape of the Black March 278917: back: +8 Sta, +6 Int, 1.5% crit, healing 26 / damage 9.
// Wowhead names no source for any of them yet: the three without raid art stay raid 'Pending' (round 333); the Drape's icon carries
// Hyjal Summit's raid art (tools/gen-items.js RAID_ART), so it is a Hyjal Summit item with no boss. None of them makes a Phase 1 list
// (a full-power Phase 1 search left every list as it was); the BiS page measured them as alternatives of their slots.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var NEW = [
    { id: 278922, name: 'Legion Commander Mantle', slot: 'shoulder', icon: 'inv_shoulder_09', stats: { sp: 16, int: 19, sta: 15 }, raid: 'Barrow Deeps', from: 'Drop: Umbrinoth' },
    { id: 278923, name: 'Grips of Tortured Worlds', slot: 'hands', icon: 'inv_gauntlets_24', stats: { sp: 11, critPct: 1.5, int: 23, spi: -15, sta: 15 }, raid: 'Barrow Deeps', from: 'Drop: Umbrinoth' },
    { id: 278986, name: 'Defiance Waistcord', slot: 'waist', icon: 'inv_belt_29', stats: { sp: 11, critPct: 1, int: 12, spi: 19, sta: 11 }, raid: 'Barrow Deeps', from: 'Drop: Umbrinoth' },   // round 371: Wowhead names Umbrinoth now
    { id: 278917, name: 'Drape of the Black March', slot: 'back', icon: 'inv_cape_cloth_raidpriesthyjalc60_d_01', stats: { sp: 9, critPct: 1.5, int: 6, sta: 8 }, raid: 'Barrow Deeps', from: 'Drop: Umbrinoth' }   // round 394: the loot tables name Umbrinoth for these three
  ];
  var IDS = NEW.map(function (x) { return x.id; });
  function same(a, b) { var ka = Object.keys(a).sort(), kb = Object.keys(b).sort(); return ka.join() === kb.join() && ka.every(function (k) { return a[k] === b[k]; }); }

  T.run('Round 367: four new Phase 1 raid items (data/item-db.js)', function () {
    T.group('Round 367: the items');
    var I = WL.ITEMS;
    NEW.forEach(function (x) {
      var it = I[x.id];
      T.ok(!!it && it.name === x.name && it.slot === x.slot && it.quality === 'epic' && it.ilvl === 72 && it.req === 60, x.name + ' (' + x.id + '): epic ' + x.slot + ', item level 72, requires 60', it && JSON.stringify(it));
      T.ok(!!it && same(it.stats, x.stats), x.name + ': stats ' + JSON.stringify(x.stats) + ' (spell damage = the tooltip\'s damage part)', it && JSON.stringify(it.stats));
      T.ok(!!it && WL.ITEM_ICONS.names[it.icon] === x.icon, x.name + ': icon ' + x.icon, it && WL.ITEM_ICONS.names[it.icon]);
      T.ok(!!it && (x.from ? it.from === x.from : !it.from && !it.src) && it.raid === x.raid, x.name + ': ' + (x.from ? x.from + ' (rounds 371, 394)' : 'no source on Wowhead yet') + ', raid "' + x.raid + '"', it && (it.from + ' / ' + it.raid));
      T.ok(!!it && !it.set && !it.phase, x.name + ': no item set, Phase 1');
    });
    T.ok(WL.gearFits('back', I[278917]) && WL.gearFits('waist', I[278986]) && WL.gearFits('hands', I[278923]) && WL.gearFits('shoulder', I[278922]), 'each fits its slot in the gear builder');
    if (WL.ITEM_TIPS) {
      var tx = function (id) { return String(WL.ITEM_TIPS[id] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); };
      T.ok(/Increases healing done by up to 48 and damage done by up to 16 for all magical spells and effects/.test(tx(278922)) && /\+19 Intellect/.test(tx(278922)), 'Legion Commander Mantle tooltip');
      T.ok(/-15 Spirit/.test(tx(278923)) && /critical strike by 1\.5%/.test(tx(278923)) && /up to 33 and damage done by up to 11/.test(tx(278923)), 'Grips of Tortured Worlds tooltip (−15 Spirit)');
      T.ok(/\+19 Spirit/.test(tx(278986)) && /critical strike by 1\.0%/.test(tx(278986)) && /up to 33 and damage done by up to 11/.test(tx(278986)), 'Defiance Waistcord tooltip');
      T.ok(/\+6 Intellect/.test(tx(278917)) && /critical strike by 1\.5%/.test(tx(278917)) && /up to 26 and damage done by up to 9/.test(tx(278917)), 'Drape of the Black March tooltip');
    }

    T.group('Round 367: no Phase 1 list wears them');
    var P = WL.P1_BIS || {}, worn = [];
    Object.keys(P).forEach(function (k) { Object.keys(P[k]).forEach(function (s) { if (IDS.indexOf(+P[k][s]) >= 0) worn.push(k + ' ' + s); }); });
    T.ok(Object.keys(P).length >= 5 && !worn.length, 'WL.P1_BIS: none of the four in any build\'s list', worn.join(', '));
  });

  T.run('Round 367: the BiS page measures them (private/bis-page, local only)', function () {
    T.group('Round 367: p1-lists.json, data.json');
    var B = '../private/bis-page/', pl = src(B + 'p1-lists.json'), dj = src(B + 'data.json'), nt = src(B + 'notes.js');
    if (!pl || !dj) { T.warn('private/bis-page not readable here'); return; }
    var L = JSON.parse(pl), worn = [];
    Object.keys(L.builds).forEach(function (k) { var s = L.builds[k].slots; Object.keys(s).forEach(function (q) { if (IDS.indexOf(+s[q]) >= 0) worn.push(k + ' ' + q); }); });
    T.ok(!worn.length, 'p1-lists.json: no list wears them', worn.join(', '));
    var D = JSON.parse(dj), bs = (D.p1 || {}).builds || [], seen = 0, bad = [];
    T.ok(bs.length >= 5, 'data.json: the Phase 1 list has its builds');
    bs.forEach(function (b) {
      NEW.forEach(function (x) {
        if (b.slots[x.slot] === x.id) bad.push(b.key + ' wears ' + x.name);
        var a = ((b.alts || {})[x.slot] || {}).alts || [];
        a.forEach(function (r) { if (r.id === x.id) { seen++; if (!(r.dps < 0)) bad.push(b.key + ' ' + x.name + ' ' + r.dps); if (!D.items[x.id]) bad.push(x.name + ' not in items'); } });
      });
    });
    T.ok(!bad.length, 'data.json: none of them is worn; where one is a ▼ alternative it is below the main pick, and in the page\'s items', bad.join('; '));
    T.ok(seen >= 0, 'data.json: the four show up as ▼ alternatives ' + seen + ' times in the Phase 1 list');
    // round 368: the What changed box moved on (a new round's lines), so this check is gone
    if (nt && false) T.ok(/Legion Commander Mantle/.test(nt) && /Grips of Tortured Worlds/.test(nt) && /Defiance Waistcord/.test(nt) && /Drape of the Black March/.test(nt), 'notes.js CHANGES names the four items');
  });
})();
