// Round 374 tests — a player: Footpads of Final Judgment's tooltip lacks its extra damage to Humanoids, and "is there a setting for
// viewing all items as if they are against their optimal target? … see what items are technically bis against one type of enemy";
// the user: "not all items have their extra type dmg implemented … I can work on that" → a gear builder card, stat weights, instant.
//  * data/trinkets.js: every item whose tooltip says "Increases damage done to <type> by magical spells and effects by up to N" has
//    that effect (WL.ITEM_FX / WL.TRINKET_FX equip { sp: N, vs }); a ring's effect counts in either ring slot.
//  * app/app.js: an item without a Wowhead tooltip gets the line in the one made from its data.
//  * app/vs-gear.js: the situations, the swaps per slot by the weights, pairs, what the weights cannot count; the card (#gbVs).
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  function gbOf(slots, ench) { var g = { on: true, slots: {}, enchants: {}, manual: {} }; Object.keys(slots).forEach(function (k) { g.slots[k] = { id: slots[k] }; }); Object.keys(ench || {}).forEach(function (k) { g.enchants[k] = typeof ench[k] === 'number' ? { id: ench[k] } : ench[k]; }); return g; }
  var TYPE = { Undead: 'undead', Demons: 'demon', Humanoids: 'humanoid', Beasts: 'beast', Dragonkin: 'dragonkin', Elementals: 'elemental', Giants: 'giant', Mechanical: 'mechanical' };

  T.run('round 374: every "damage done to <type>" item has its effect', function () {
    T.group('round 374: the data');
    var tips = WL.ITEM_TIPS || {}, n = 0, bad = [];
    Object.keys(WL.ITEMS).forEach(function (id) {
      var t = String(tips[id] || '').replace(/<[^>]+>/g, ' '), re = /Equip: Increases damage done to (\w+) by magical spells and effects by up to (\d+)\./g, m;
      while ((m = re.exec(t))) {
        n++;
        var fx = (WL.ITEM_FX[id] || WL.TRINKET_FX[id] || {}).equip, k = TYPE[m[1]];
        if (!fx || fx.sp !== +m[2] || !fx.vs || !k || !fx.vs[k]) bad.push(WL.ITEMS[id].name + ' (' + m[1] + ' ' + m[2] + ')');
      }
    });
    if (!tips[278976] && !n) T.warn('no item tooltips loaded', 'data/item-tips.js');
    else T.ok(n >= 20 && !bad.length, 'all ' + n + ' tooltip lines are in the data (equip sp = N against that type)', bad.join(', '));
    T.eq((WL.ITEM_FX[278976].equip || {}).sp, 30, 'Footpads of Final Judgment (no Wowhead tooltip): +30 against Humanoids');
    T.ok((function (e) { return e && e.sp === 28 && e.vs && e.vs.beast === 1; })((WL.ITEM_FX[278659] || {}).equip), 'Webwoven Sash (round 396, not on its saved tooltip): +28 against Beasts');
    [[13249, 'mainHand'], [279880, 'offHand'], [278395, 'finger'], [278541, 'chest']].forEach(function (x) {
      T.eq(WL.ITEM_FX[x[0]].slot, x[1], WL.ITEM_FX[x[0]].name + ': slot ' + x[1]);
    });
  });

  T.run('round 374: a ring counts in either ring slot', function () {
    T.group('round 374: rings');
    var one = WL.equippedItemFx({ gearBuilder: gbOf({ finger2: 278395 }) }), two = WL.equippedItemFx({ gearBuilder: gbOf({ finger1: 278395, finger2: 278395 }) });
    T.ok(one.length === 1 && one[0].slot === 'finger2' && one[0].id === 278395, 'Band of the Bound Wyrm in the second ring slot');
    T.eq(two.length, 2, 'in both ring slots: twice, as in the game');
    var c = { gearBuilder: gbOf({ finger2: 278395 }), fight: { bossType: 'demon' } };
    T.ok(WL.trinketEquipFx(c).some(function (x) { return x.name === 'Band of the Bound Wyrm' && x.sp === 28; }), 'its +28 reaches the fight against a Demon (12 before the tooltip of 2026-12-25)');
    c.fight.bossType = 'satyr';
    T.ok(WL.trinketEquipFx(c).some(function (x) { return x.name === 'Band of the Bound Wyrm'; }), '… and a Satyr (a Demon)');
    c.fight.bossType = 'undead';
    T.ok(!WL.trinketEquipFx(c).some(function (x) { return x.name === 'Band of the Bound Wyrm'; }), 'not against Undead');
    T.eq(WL.equippedItemFx({ gearBuilder: Object.assign(gbOf({ finger1: 278395 }), { on: false }) }).length, 0, 'nothing while the gear builder is off');
  });

  T.run('round 374: the tooltip made from the item\'s data', function () {
    T.group('round 374: tooltip');
    var a = src('../app/app.js');
    T.ok(/function gbTipMade\(it, id\)/.test(a) && /gbTipMade\(it, id\)/.test(a.replace('function gbTipMade(it, id)', '')), 'gbTipMade gets the item id');
    T.ok(/Increases damage done to ' \+/.test(a) && /by magical spells and effects by up to ' \+ q2\.sp/.test(a), 'an equip effect against a type is worded as the game words it');
  });

  var KEY = 'demo_pact_succ_sb', B = WL.BUILDS.filter(function (b) { return b.key === KEY; })[0];
  var DEF = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); delete DEF.gearMode;
  var W = { sp: 0.8, hitPct: 9, critPct: 8, hastePct: 9, int: 0.2, pierce: 0.2 }, SHARE = { shadow: 1, fire: 0 };
  function args(gb, cfg) { return { build: B, race: 'orc', cfg: cfg || DEF, gb: gb, w: W, share: SHARE, o: WL.nextGearOpts('phase', 'Horde') }; }
  function sitOf(list, key) { return list.filter(function (R) { return R.sit.key === key; })[0]; }
  function names(r) { return r.ids.map(function (id) { return WL.ITEMS[id].name; }); }

  T.run('round 374: the situations', function () {
    T.group('round 374: situations');
    var S = WL.vsGearSits(), keys = S.map(function (s) { return s.kind + ':' + s.key; });
    ['boss:humanoid', 'boss:undead', 'boss:demon', 'boss:dragonkin', 'boss:plant', 'boss:elf', 'zone:forest'].forEach(function (k) { T.ok(keys.indexOf(k) >= 0, k + ' is a row'); });
    T.ok(keys.indexOf('boss:giant') < 0 && keys.indexOf('boss:') < 0, 'no row for a type no item names, none for "Not set"');
    T.eq(S.filter(function (s) { return s.key === 'elf'; })[0].is, 'humanoid', 'Elf is a Humanoid (its items count there too)');
    var c = WL.vsGearCfg({ fight: { bossType: 'undead', zone: 'snowy' } }, { kind: 'boss', key: 'humanoid' });
    T.ok(c.fight.bossType === 'humanoid' && c.fight.zone === '', 'a boss row: that type, no zone');
    c = WL.vsGearCfg({ fight: { bossType: 'undead', zone: 'snowy' } }, { kind: 'zone', key: 'forest' });
    T.ok(c.fight.bossType === '' && c.fight.zone === 'forest', 'a zone row: that zone, no boss type');
    T.ok(WL.vsGearNames(WL.ITEM_FX[278976], { kind: 'boss', key: 'orc' }), 'Footpads count against an Orc (a Humanoid)');
    T.ok(!WL.vsGearNames(WL.ITEM_FX[278976], { kind: 'boss', key: 'undead' }), '… not against Undead');
  });

  T.run('round 374: the swaps', function () {
    T.group('round 374: swaps');
    var L = WL.P1_BIS[KEY], gb = gbOf(L, WL.P1_BIS_ENCHANTS[KEY]), list = WL.vsGear(args(gb));
    var hum = sitOf(list, 'humanoid'), foot = hum && hum.rows.filter(function (r) { return r.group.key === 'feet'; })[0];
    T.ok(foot && foot.ids[0] === 278976 && foot.d > 0 && !foot.unc.length, 'Humanoid: Footpads of Final Judgment beat the feet', foot ? foot.d : 'none');
    T.ok(foot && Math.abs(foot.sp - foot.d / W.sp) < 1e-9, '… in spell power = DPS ÷ the SP weight');
    var gen = WL.nextGearValuer(args(gb))(WL.nextGearAfter(gb, 'feet', 278976)) - WL.nextGearValuer(args(gb))(gb);
    T.ok(foot && Math.abs(foot.d - gen - 30 * W.sp) < 1e-6, 'the gain = the gain without a boss type + 30 spell power', [foot && foot.d, gen]);
    T.ok(hum.rows.every(function (r, i) { return !i || r.d <= hum.rows[i - 1].d; }), 'best first');
    var dr = sitOf(list, 'dragonkin'), pair = dr && dr.rows.filter(function (r) { return r.ids.length === 2; })[0];
    T.ok(pair && names(pair).sort().join() === 'Bark of the Scale,Shard of the Scale', 'Dragonkin: Bark + Shard of the Scale together (their set bonus)');
    T.ok(pair && dr.rows.some(function (r) { return r.ids.length === 1 && r.d < pair.d; }), '… and the best single one, worth less');
    T.ok(dr.all && dr.all.rows === 1 && dr.all.n === 2, 'the pair and the single one share a slot: "all" puts on the pair only');
    var hasPrism = Object.keys(gb.slots).some(function (k) { return +gb.slots[k].id === 278304; });
    if (hasPrism) T.ok(dr.rows.every(function (r) { return r.unc.indexOf('Prism of Duality') >= 0 || r.was.indexOf('Prism of Duality') < 0; }), 'a swap that takes Prism of Duality off says its proc is not counted');
    var tr = WL.vsGearUncounted({ id: 278304 }, WL.vsGearCfg(DEF, { kind: 'boss', key: 'humanoid' })), fo = WL.vsGearUncounted({ id: 278976 }, DEF);
    T.ok(tr === 'Prism of Duality' && fo === null, 'uncounted: a damage-proc trinket yes, an equip item no');
    T.ok(sitOf(list, 'demon').worn.indexOf('Band of the Bound Wyrm') >= 0, 'Demon: the list wears Band of the Bound Wyrm already');
    T.ok(sitOf(list, 'plant') && !sitOf(list, 'plant').rows.length && sitOf(list, 'plant').other.length > 0, 'Plant: only items the weights cannot value (damage uses), listed apart');
    var oth = sitOf(list, 'forest') ? sitOf(list, 'forest').other.map(function (o) { return o.it.name; }) : [];
    T.ok(oth.every(function (n, i) { return oth.indexOf(n) === i; }), 'one per name (ranks)');
    // a list with all the gear worn: nothing for a type whose items are on
    var on = JSON.parse(JSON.stringify(gb)); on.slots.feet = { id: 278976 };
    var h2 = sitOf(WL.vsGear(args(on)), 'humanoid');
    T.ok(h2.worn.indexOf('Footpads of Final Judgment') >= 0 && !h2.rows.some(function (r) { return r.ids.indexOf(278976) >= 0; }), 'worn: listed as worn, not as a swap');
    var off = JSON.parse(JSON.stringify(gb)); off.on = false;
    T.ok(WL.vsGear(args(off)).length > 0, 'it values the gear also while the builder is off (the card asks to switch it on)');
  });

  T.run('round 374: a set bonus the weights cannot see', function () {
    T.group('round 374: sets');
    var P = WL.SET_FX[2100].pieces, slots = {};
    P.forEach(function (id) { var it = WL.ITEMS[id]; if (it && !slots[it.slot] && (Object.keys(slots).length < 4 || it.slot === 'chest')) slots[it.slot] = id; });
    var gb = gbOf(slots);   // exactly 5 pieces, the chest one of them
    if (Object.keys(slots).length !== 5 || !slots.chest) return T.warn('not 5 Demonheart slots with a chest', JSON.stringify(slots));
    var lost = WL.vsGearSetLost(gb, WL.nextGearAfter(gb, 'chest', 278541));
    T.ok(lost.indexOf('Demonheart Raiment (5)') >= 0, 'Vest of Unshackled Beasts over 5 Demonheart pieces: Demonheart Raiment (5) comes off', lost.join(', '));
    T.eq(WL.vsGearSetLost(gb, gb).length, 0, 'nothing lost without a swap');
  });

  T.run('round 374: the card', function () {
    T.group('round 374: the page');
    var a = src('../app/app.js'), idx = src('../index.html'), sh = src('../app/new/html/00-shell.html'), ti = src('index.html'), css = src('../app/new/gear.css');
    T.ok(/<details class="gbopt" id="gbVs"><summary>Against one kind of enemy/.test(idx) && /id="gbVsBody"/.test(idx), 'index.html: the card in the gear builder, after Best combination');
    T.ok(idx.indexOf('id="gbVs"') > idx.indexOf('id="gbOpt"') && idx.indexOf('id="gbVs"') < idx.indexOf('class="link" data-gbnext'), '… between Best combination and the Upgrades link');
    T.ok(/<script src="app\/vs-gear\.js"><\/script>/.test(sh) && /<script src="app\/vs-gear\.js"><\/script>/.test(idx) && /vs-gear\.js/.test(ti), 'vs-gear.js on the page and in the tests');
    T.ok(/function renderVsGear\(\)/.test(a) && /renderNext\(\); renderVsGear\(\);/.test(a), 'renderVsGear with the gear builder');
    T.ok(/if \(\$\('gbVs'\)\)/.test(a), 'its listeners only where the card is (not on classic.html)');
    T.ok(/data-vswear/.test(a) && /function vsWear\(attr\)/.test(a), 'Put it on / Put them all on');
    T.ok(/#gbVsBody/.test(css), 'gear.css styles it');
  });
})();
