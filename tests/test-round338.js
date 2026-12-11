// Round 338 tests — the crafted Demonheart pieces count toward Demonheart Raiment (the user, in game 2026-12-11: "does a crafted
// Demonheart piece count toward the set?" → "yes it does"; rounds 241–337 counted them toward nothing). The crafted Leggings /
// Gloves / Spaulders / Boots (273940–273943, ilvl 60, Unique-Equipped: Artisan's Tier (1)) count exactly like the raid piece of
// their slot (280886 / 280888 / 280882 / 280889), everywhere pieces are counted:
//  1. The data: tools/gen-items.js gives them set 2100 (WL.ITEMS[id].set, WL.ITEM_SETS[2100].items) and data/trinkets.js lists
//     them in WL.SET_FX[2100].pieces (the engine's count in the Web Workers, which have no item list).
//  2. Counting: 4 raid pieces + 1 crafted = (5); 1 crafted + 1 raid = (2) +1% hit; each crafted piece in place of its slot's raid
//     piece changes no set number; each distinct item counts once.
//  3. The item tooltip's "Demonheart Raiment (n/6)": the page (app/app.js, the gear builder's tooltip) counts the set's listed
//     piece names among the worn items' names — a crafted piece has its raid piece's name, so it counts in n, and n = the count of
//     the gear builder and the engine.
//  4. "What should I get next?" (app/next-gear.js): a worn crafted piece counts in the weights and in WL.nextGearSetFx, so a raid
//     piece that makes it 5 turns on Life Tap's mana (always fought). The four are proposed (the user: "yes suggest them"), one at a time.
(function () {
  var RAID = { head: 280887, shoulder: 280882, chest: 280883, hands: 280888, legs: 280886, feet: 280889 };
  var CRAFT = { legs: 273940, hands: 273941, shoulder: 273942, feet: 273943 };
  function gbOf(slots) { var g = { on: true, slots: {}, enchants: {}, manual: {} }; Object.keys(slots).forEach(function (k) { if (slots[k] != null) g.slots[k] = { id: slots[k] }; }); return g; }
  function pick(keys, swap) { var o = {}; keys.forEach(function (k) { o[k] = (swap && swap[k]) || RAID[k]; }); return o; }
  function count(gb, boss) {
    var c = { gearBuilder: gb, fight: { bossType: boss || 'demon' } }, s = WL.gearSets(gb).filter(function (x) { return x.id === 2100; })[0], sh = WL.gearSheet(gb, WL.DEFAULT_CONFIG);
    return { worn: s ? s.worn : 0, on: s ? s.bonuses.filter(function (b) { return b.on; }).map(function (b) { return b.n; }).join() : '', engine: WL.setPiecesWorn(c)[2100] || 0,
      hit: sh.sets.hitPct, sp: sh.sets.sp, tap: WL.gearTapPct(c), demon: WL.setEquipFx(c).length, fx: WL.nextGearSetFx(gb).join() };
  }
  // The page's tooltip rule (app/app.js, gear builder tooltip): "<set> (n/size)" = the listed piece names among the worn items' names.
  function tipCount(id, gb) {
    var h = (WL.ITEM_TIPS || {})[id] || '', m = /<span class="q">([^<]*) \((\d+)\/(\d+)\)<\/span><div class="q0 indent">([\s\S]*?)<\/div>/.exec(h); if (!m) return null;
    var worn = {}; Object.keys(gb.slots).forEach(function (k) { var w = WL.gearItem(gb.slots[k]); if (w) worn[w.name] = 1; });
    var names = (m[4].match(/<span>[^<]*<\/span>/g) || []).map(function (x) { return x.replace(/<[^>]+>/g, '').trim(); });
    return { set: m[1], size: +m[3], n: names.filter(function (x) { return worn[x]; }).length, names: names };
  }

  T.run('round 338: the data', function () {
    T.group('round 338: crafted Demonheart pieces — the data');
    Object.keys(CRAFT).forEach(function (k) {
      var id = CRAFT[k], it = WL.ITEMS[id], raid = WL.ITEMS[RAID[k]];
      T.ok(it && it.set === 2100 && it.slot === k, it.name + ' (' + id + '): set 2100, slot ' + k);
      T.ok(raid && raid.name === it.name, it.name + ': the same name as the raid piece of its slot (' + RAID[k] + ')');
      T.ok(WL.ITEM_SETS[2100].items.indexOf(id) >= 0 && WL.SET_FX[2100].pieces.indexOf(id) >= 0, it.name + ': in WL.ITEM_SETS[2100].items and WL.SET_FX[2100].pieces');
      T.eq(it.uniqueCat, "Artisan's Tier", it.name + ": still Unique-Equipped: Artisan's Tier (1)");
    });
    T.eq(WL.ITEM_SETS[2100].size, 6, 'Demonheart Raiment: still a set of 6');
    T.ok(WL.SET_FX[2100].pieces.slice().sort().join() === WL.ITEM_SETS[2100].items.slice().sort().join(), 'the engine\'s piece list = the item list\'s');
  });

  T.run('round 338: counting', function () {
    T.group('round 338: crafted Demonheart pieces — counting');
    var five = count(gbOf(pick(['head', 'shoulder', 'chest', 'hands', 'legs'], { legs: CRAFT.legs })));
    T.ok(five.worn === 5 && five.engine === 5 && five.on === '2,3,4,4,5', '4 raid pieces + the crafted Leggings: Demonheart Raiment (5) — gear builder and engine count 5', JSON.stringify(five));
    T.ok(five.tap === 20 && five.demon === 1 && Math.abs(five.hit - 1) < 1e-9 && Math.abs(five.sp - 14) < 1e-9, '… (5) Life Tap +20%, (4) +21 vs Demons and +14 spell power, (2) +1% hit', JSON.stringify(five));
    var two = count(gbOf({ hands: CRAFT.hands, head: RAID.head }));
    T.ok(two.worn === 2 && two.engine === 2 && two.on === '2', 'the crafted Gloves + the raid Skullcap: Demonheart Raiment (2)', JSON.stringify(two));
    T.near(two.hit, 1, 1e-9, '… +1% spell hit from (2)');
    T.ok(two.sp === 0 && two.tap === 0 && two.demon === 0, '… nothing from (4) or (5)');
    var allC = count(gbOf(pick(['head', 'chest', 'shoulder', 'hands', 'legs', 'feet'], CRAFT)));
    T.ok(allC.worn === 6 && allC.engine === 6 && allC.on === '2,3,4,4,5', 'the four crafted pieces + raid head and chest: 6 pieces', JSON.stringify(allC));
    var crafted4 = count(gbOf(CRAFT));
    T.ok(crafted4.worn === 4 && crafted4.engine === 4 && crafted4.demon === 1 && crafted4.tap === 0, 'the four crafted pieces alone (not wearable together in game: Artisan\'s Tier) count 4', JSON.stringify(crafted4));
    // each crafted piece in place of its slot's raid piece: the same set numbers, with 1–6 pieces worn
    var KEYS = ['legs', 'hands', 'shoulder', 'feet', 'head', 'chest'], bad = [];
    for (var n = 1; n <= 6; n++) Object.keys(CRAFT).forEach(function (k) {
      var keys = KEYS.slice(0, n); if (keys.indexOf(k) < 0) return;
      var sw = {}; sw[k] = CRAFT[k];
      var a = JSON.stringify(count(gbOf(pick(keys)))), b = JSON.stringify(count(gbOf(pick(keys, sw))));
      if (a !== b) bad.push(n + ' pieces, crafted ' + k + ': raid ' + a + ' / crafted ' + b);
    });
    T.ok(!bad.length, 'every crafted piece counts exactly like the raid piece of its slot (1–6 pieces worn)', bad.slice(0, 3).join(' | '));
    // distinct items: the same crafted id put into two slots counts once (only one of them fits; the engine's count is per id)
    var dup = gbOf({ legs: CRAFT.legs, hands: CRAFT.hands }); dup.slots.feet = { id: CRAFT.legs };
    var d = count(dup);
    T.ok(d.worn === 2 && d.engine === 2, 'the crafted Leggings in two slots: counted once (2 pieces with the Gloves)', JSON.stringify(d));
  });

  T.run('round 338: the tooltip set line', function () {
    T.group('round 338: crafted Demonheart pieces — tooltip (n/6)');
    Object.keys(CRAFT).forEach(function (k) {
      var t = tipCount(CRAFT[k], gbOf({}));
      T.ok(t && t.set === 'Demonheart Raiment' && t.size === 6 && t.names.indexOf(WL.ITEMS[CRAFT[k]].name) >= 0, WL.ITEMS[CRAFT[k]].name + ': its tooltip has "Demonheart Raiment (n/6)" and lists its own name');
    });
    var gb = gbOf({ head: RAID.head, hands: CRAFT.hands, legs: CRAFT.legs, chest: RAID.chest }), c = count(gb);
    [RAID.head, CRAFT.hands, RAID.legs, RAID.feet, CRAFT.feet].forEach(function (id) {
      var t = tipCount(id, gb);
      T.ok(t && t.n === 4 && t.n === c.worn && t.n === c.engine, WL.ITEMS[id].name + ' (' + id + ') tooltip with 2 raid + 2 crafted worn: (4/6) = the gear builder\'s and the engine\'s count', t && ('n ' + t.n + ', gear builder ' + c.worn + ', engine ' + c.engine));
    });
    var one = gbOf({ feet: CRAFT.feet });
    T.eq((tipCount(RAID.feet, one) || {}).n, 1, 'the raid Boots\' tooltip with only the crafted Boots worn: (1/6)');
  });

  T.run('round 338: what should I get next', function () {
    T.group('round 338: crafted Demonheart pieces — next gear');
    var B = WL.BUILDS.filter(function (b) { return b.key === 'destro_incin_succ'; })[0], W = { sp: 1, hitPct: 8, critPct: 7, int: 0.3 }, D0 = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); delete D0.gearMode;
    function worth(slots, boss) { var c = JSON.parse(JSON.stringify(D0)); c.fight.bossType = boss || ''; var g = gbOf(slots); return WL.nextGearValuer({ build: B, race: 'orc', cfg: c, gb: g, w: W, share: { shadow: 0.5, fire: 0.5 } })(g); }
    var three = pick(['head', 'shoulder', 'chest']), four = pick(['head', 'shoulder', 'chest', 'legs'], { legs: CRAFT.legs });
    var d0 = worth(four) - worth(three), dd = worth(four, 'demon') - worth(three, 'demon');
    T.near(dd - d0, 21 * W.sp, 1e-6, 'the weights: the crafted Leggings as 4th piece turn on (4) +21 against a Demon (' + (dd - d0) + ')');
    var four2 = pick(['head', 'shoulder', 'chest', 'hands'], { hands: CRAFT.hands }), five = pick(['head', 'shoulder', 'chest', 'hands', 'feet'], { hands: CRAFT.hands });
    T.ok(WL.nextGearSetFx(gbOf(five)).indexOf('set2100_tap5') >= 0 && WL.nextGearSetFx(gbOf(four2)).indexOf('set2100_tap5') < 0,
      'with the crafted Gloves worn, a raid 5th piece turns on (5) Life Tap\'s mana (always fought)');
    var withC = pick(['head', 'shoulder', 'chest', 'hands', 'legs'], { legs: CRAFT.legs });
    T.ok(WL.nextGearSetFx(gbOf(withC)).indexOf('set2100_tap5') >= 0, 'a crafted piece as the 5th piece turns on (5) too');
    // the candidates: wearing 3 raid pieces + the crafted Leggings, the raid Boots turn on (5) and are always fought
    var c = JSON.parse(JSON.stringify(D0)), g = gbOf(four), cands = WL.nextGearCands({ build: B, race: 'orc', cfg: c, gb: g, w: W, share: { shadow: 0.5, fire: 0.5 }, o: { phase: 0, raid: true } });
    var boots = cands.filter(function (x) { return x.id === RAID.feet; })[0];
    T.ok(!!boots && boots.must, 'next gear with 3 raid pieces + the crafted Leggings: the raid Demonheart Boots are a candidate that is always fought (they make 5)');
    T.ok(!WL.NEXT_GEAR_SKIP[CRAFT.legs] && !WL.NEXT_GEAR_SKIP[CRAFT.hands] && !WL.NEXT_GEAR_SKIP[CRAFT.shoulder] && !WL.NEXT_GEAR_SKIP[CRAFT.feet], 'the crafted pieces are no longer skipped (the user: "yes suggest them")');
    T.ok(!cands.some(function (x) { return x.id === CRAFT.feet || x.id === CRAFT.hands || x.id === CRAFT.shoulder; }), 'with the crafted Leggings worn, no other crafted piece is proposed (Unique-Equipped: Artisan\'s Tier (1))');
    T.ok([CRAFT.legs, CRAFT.hands, CRAFT.shoulder, CRAFT.feet].every(function (id) { return WL.nextGearListed(id, WL.ITEMS[id], { phase: 0, raid: true }); }), 'each crafted piece may be proposed again (WL.nextGearListed)');
  });
})();
