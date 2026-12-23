// Round 394 (user: "since we can have multiple biomes and multiple boss types, give me an option to select multiple of those";
// "check for confirmed loot locations for things we dont have"): boss type and zone hold several at once; better item sources.
(function () {
  if (!WL.pageDefaultConfig || !WL.cfgFor) return;
  var f = function (o) { return { fight: o }; };

  T.run('round 394: several boss types at once', function () {
    var two = f({ bossType: 'undead,satyr' });
    T.ok(WL.bossIs(two, 'undead') && WL.bossIs(two, 'satyr') && WL.bossIs(two, 'demon') && !WL.bossIs(two, 'dragonkin') && !WL.bossIs(two, ''), 'each of them, and a Satyr is a Demon too');
    T.ok(WL.bossIs(f({ bossType: 'demon' }), 'demon') && !WL.bossIs(f({ bossType: 'demon' }), 'satyr') && !WL.bossIs(f({ bossType: '' }), 'demon') && !WL.bossIs({}, 'demon'), 'one or none as before');
    T.eq(WL.fxMult(two, { vs: { undead: 2, demon: 3 } }), 3, 'an effect both raise is raised once, by the larger');
    T.eq(WL.fxMult(two, { vs: { dragonkin: 2 }, onlyVs: true }), 0, 'an effect only against another kind stays off');
    var B = WL.BUILDS.filter(function (b) { return b.key === 'demo_pact_succ_sb'; })[0];
    var sp = function (t) { var c = JSON.parse(JSON.stringify(WL.cfgFor(B, WL.pageDefaultConfig()))); c.fight.bossType = t; c.gearBuilder = { on: true, slots: { trinket1: { id: 19812 }, trinket2: { id: 18467 } }, enchants: {}, manual: {} }; return WL.computeStats(B, 'orc', c).sp; };
    var s0 = sp('');
    T.eq(sp('undead') - s0, 46, 'Rune of the Dawn against Undead'); T.eq(sp('demon') - s0, 18, "Royal Seal of Eldre'Thalas against Demons");
    T.eq(sp('demon,undead') - s0, 64, 'both ticked: both count');
  });

  T.run('round 394: several zones at once', function () {
    var z = f({ zone: 'haunted,wasteland' });
    T.ok(WL.inZone(z, 'haunted') && WL.inZone(z, 'wasteland') && !WL.inZone(z, 'snowy') && !WL.inZone({}, 'snowy'), 'in each of them');
    T.eq(WL.fxMult(z, { zones: { haunted: 2, wasteland: 2 } }), 2, 'doubled in both: doubled once');
    T.eq(WL.fxMult(f({ zone: 'forest,snowy' }), { zones: { snowy: 0.5 } }), 0.5, 'halved in one of them: halved');
    T.ok(WL.fxHolds(z, { zones: { wasteland: 1 } }) && !WL.fxHolds(z, { zones: { snowy: 1 } }), 'an equip effect of either area holds');
  });

  T.run('round 394: kept in settings codes, in one order', function () {
    T.eq(WL.kindValue(WL.BOSS_TYPES, ['undead', 'demon', 'x']), 'demon,undead', 'the list\'s order, unknown ones left out');
    T.eq(WL.kindNames(WL.ZONE_TYPES, 'snowy,forest').join(' + '), 'Forest / Grassland + Snowy', 'their names');
    var c = WL.pageDefaultConfig(); c.fight.bossType = 'demon,undead,troll'; c.fight.zone = 'forest,marsh,mountain,snowy,volcanic,desert,wasteland,haunted,city';
    var o = WL.decodeSettings(WL.encodeSettings(c));
    T.eq(o.fight.bossType, 'demon,undead,troll', 'three boss types'); T.eq(o.fight.zone, c.fight.zone, 'every zone');
    c.fight.bossType = 'demon'; T.eq(WL.decodeSettings(WL.encodeSettings(c)).fight.bossType, 'demon', 'one, as in older codes');
    c.fight.bossType = 'demon,<b>'; T.eq(WL.decodeSettings(WL.encodeSettings(c)).fight.bossType, '', 'anything else: not set');
  });

  T.run('round 394: item sources', function () {
    if (!WL.ITEMS || !WL.ITEMS[280888]) return;
    [280888, 280886, 278922, 278923, 278985, 278917].forEach(function (id) { T.eq(WL.ITEMS[id].raid, 'Barrow Deeps', WL.ITEMS[id].name + ': Barrow Deeps'); });
    T.ok(/Ravus and Darlissa/.test(WL.ITEMS[280888].from) && /Sonya Darkhallow/.test(WL.ITEMS[280886].from) && /Umbrinoth/.test(WL.ITEMS[278985].from), 'with their bosses');
    T.ok(!Object.keys(WL.ITEMS).some(function (id) { return WL.ITEMS[id].raid === 'Pending'; }), 'no raid item without a raid any more');
  });

  // the tabs follow the column's own width (a dragged column has no empty half)
  T.async('round 394: a wide right column', function (done) {
    if (typeof document === 'undefined' || typeof fetch === 'undefined') { done(); return; }
    var get = function (p) { return fetch('../app/new/' + p).then(function (r) { return r.text(); }); };
    Promise.all([get('column.css'), get('gear.css'), get('editor.css'), get('column.js')]).then(function (x) {
      T.group('round 394: a wide right column');
      T.ok(/#cbody \{ container: cbody \/ inline-size;/.test(x[0]), 'the column is a size container');
      T.ok(/@container cbody \(min-width: 500px\)[\s\S]*#pane_fight \.fcols \{ grid-template-columns: repeat\(2/.test(x[0]) && /@container cbody \(min-width: 860px\)[\s\S]*repeat\(3/.test(x[0]), 'Fight & pets: two, then three columns');
      T.ok(/@container cbody \(min-width: 980px\) \{ #consBoxes\.cslots/.test(x[0]), 'Consumables: up to four a row');
      T.ok(/@container cbody \(min-width: 1060px\)[\s\S]*#gbMid \{ grid-column: 2; \}/.test(x[1]), 'Gear: the sums beside the slots');
      T.ok(/@container cbody \(min-width: 900px\)[\s\S]*::details-content/.test(x[2]), 'the build editor: two sections a row');
      T.ok(/function widePlus\(\)/.test(x[3]), 'the editing extra leaves the ranking its room');
      done();
    }, function () { done(); });
  });

  // the BiS page (private/bis-page, local only): the crafted Demonheart pieces are Phase 1 alternatives, never on the pre-raid list
  T.async('round 394: the BiS page', function (done) {
    if (typeof document === 'undefined' || typeof fetch === 'undefined') { done(); return; }
    fetch('../private/bis-page/data.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (D) {
      T.group('round 394: the BiS page');
      if (!D) { T.warn('data.json not readable here'); done(); return; }
      var ids = [273940, 273941, 273942, 273943], has = function (b) { var n = 0; Object.keys(b.alts).forEach(function (s) { (b.alts[s].alts || []).forEach(function (x) { if (ids.indexOf(x.id) >= 0) n++; }); }); return n; };
      var main = function (b) { return Object.keys(b.slots).some(function (s) { var x = b.slots[s]; return ids.indexOf(x && x.id || x) >= 0; }); };
      T.ok(!/27394[0-3]/.test(JSON.stringify(D.builds)), 'none on the pre-raid list');
      T.ok(D.p1.builds.every(function (b) { return has(b) > 0 && !main(b); }), 'alternatives for every Phase 1 build, never a main item');
      done();
    }).catch(function (e) { T.ok(false, 'readable', String(e)); done(); });
  });
})();
