// Round 335 tests — the set bonuses checked end to end before the Phase 1 BiS rerun (user: "make sure our set bonus is working
// correctly"; the rerun combines Demonheart Raiment with pieces of no set):
//  1. The data: every set's bonus lines (WL.ITEM_SETS) = the bonus lines of each piece's tooltip (data/item-tips.js); the pieces'
//     set ids = the set's piece list; the effect sets (WL.SET_FX) name the same pieces; Demonheart Raiment's six pieces, one per
//     slot, and its bonuses: (2) 1% hit and (4) 14 spell power are stats, (3) Banish, (4) 21 against Demons and (5) Life Tap are
//     not. The crafted Demonheart pieces (273940–273943) count toward it too (round 338, checked in game; rounds 241–337: nothing).
//  2. Counting: per distinct piece worn, each bonus on from exactly its count — the gear builder (WL.gearSets / WL.gearSheet)
//     and the engine's count (WL.setPiecesWorn: item ids only, no item list, as in the Web Workers) agree for 0–6 pieces; the
//     same item in two slots counts once.
//  3. The gear modes: for every build and every list (Phase 1 BiS, Pre-BiS, Max Pre-BiS) the baked gear (data/pre-bis-gear.js,
//     WL.cfgFor) = the gear builder's live numbers, and the engine counts the same pieces as the gear builder.
//  4. The fight: with the Phase 1 BiS gear the sheet stays and only the pieces change — Life Tap gives × 1.20 (× 1.40 / 1.20 with
//     Improved Life Tap 2/2), the same fight with 4 or 3 pieces is the same fight unless the boss is a Demon (then + 21 spell power).
//  5. "What should I get next?" (app/next-gear.js): the weights count Demonheart (4) against a Demon, and a piece that turns on
//     Demonheart (5) is always fought.
(function () {
  var DH = { head: 280887, shoulder: 280882, chest: 280883, hands: 280888, legs: 280886, feet: 280889 }, DH_KEYS = Object.keys(DH);
  function gbOf(slots, ench) {
    var g = { on: true, slots: {}, enchants: {}, manual: {} };
    Object.keys(slots).forEach(function (k) { if (slots[k] != null) g.slots[k] = { id: slots[k] }; });
    Object.keys(ench || {}).forEach(function (k) { if (g.slots[k]) g.enchants[k] = typeof ench[k] === 'number' ? { id: ench[k] } : ench[k]; });
    return g;
  }
  function dh(n) { var o = {}; DH_KEYS.slice(0, n).forEach(function (k) { o[k] = DH[k]; }); return o; }
  var PAGE = WL.applyPageDefaults(JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)));
  function dec(s) { return String(s).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim(); }

  T.run('round 335: the set data against the tooltips', function () {
    T.group('round 335: the set data');
    var bad = [];
    Object.keys(WL.ITEM_SETS).forEach(function (sid) {
      var S = WL.ITEM_SETS[sid], ours = S.bonuses.map(function (b) { return b.n + ' ' + dec(b.text); }).join(' | ');
      var listed = Object.keys(WL.ITEMS).filter(function (id) { return String(WL.ITEMS[id].set) === sid; }).map(Number).sort().join();
      if (listed !== S.items.slice().sort().join()) bad.push(S.name + ': items with set ' + sid + ' = ' + listed + ', the set lists ' + S.items.join());
      S.items.forEach(function (id) {
        var h = (WL.ITEM_TIPS || {})[id]; if (!h) return;   // a few pieces have no tooltip (Felheart Raiment 2139, not in the game)
        var re = /\((\d)\) Set ?:\s*([\s\S]*?)<\/span>/g, m, tip = [];
        while ((m = re.exec(h))) tip.push(m[1] + ' ' + dec(m[2]));
        if (tip.join(' | ') !== ours) bad.push(S.name + ' ' + id + ': tooltip ' + tip.join(' | ') + ' — ours ' + ours);
      });
    });
    T.ok(!bad.length, 'every set: its bonus lines = each piece\'s tooltip, its pieces = the items that carry its id', bad.slice(0, 5).join(' / '));
    var fxBad = Object.keys(WL.SET_FX).filter(function (sid) { return !WL.ITEM_SETS[sid] || WL.SET_FX[sid].pieces.slice().sort().join() !== WL.ITEM_SETS[sid].items.slice().sort().join(); });
    T.ok(!fxBad.length, 'the effect sets (WL.SET_FX) name the same pieces as the item list', fxBad.join());
    var S = WL.ITEM_SETS[2100];
    T.eq(S.items.filter(function (id) { return !WL.ITEMS[id].uniqueCat; }).map(function (id) { return WL.ITEMS[id].slot; }).sort().join(), 'chest,feet,hands,head,legs,shoulder', 'Demonheart Raiment: six raid pieces, one per slot');
    T.eq(S.size, 6, 'Demonheart Raiment: size 6');
    T.eq(JSON.stringify(S.bonuses.map(function (b) { return [b.n, b.stats || null]; })), JSON.stringify([[2, { hitPct: 1 }], [3, null], [4, null], [4, { sp: 14 }], [5, null]]),
      'Demonheart Raiment: (2) 1% hit and (4) 14 spell power are stats; (3) Banish, (4) against Demons and (5) Life Tap are not');
    T.ok(/up to 21 when fighting Demons/.test(S.bonuses[2].text) && /Life Tap generates 20% more Mana/.test(S.bonuses[4].text), 'Demonheart Raiment: the texts of (4) Demons and (5) Life Tap');
    T.ok([273940, 273941, 273942, 273943].every(function (id) { return WL.ITEMS[id] && WL.ITEMS[id].set === 2100 && S.items.indexOf(id) >= 0 && WL.SET_FX[2100].pieces.indexOf(id) >= 0; }),
      'the crafted Demonheart pieces (273940–273943) count toward Demonheart Raiment (round 338, checked in game; rounds 241–337: no set)');
  });

  T.run('round 335: counting the pieces', function () {
    T.group('round 335: counting');
    for (var n = 0; n <= 6; n++) {
      var gb = gbOf(dh(n)), sh = WL.gearSheet(gb, PAGE), set = WL.gearSets(gb).filter(function (s) { return s.id === 2100; })[0], c = { gearBuilder: gb, fight: { bossType: 'demon' } };
      var worn = set ? set.worn : 0, on = set ? set.bonuses.filter(function (b) { return b.on; }).map(function (b) { return b.n; }).join() : '';
      var want = [2, 3, 4, 4, 5].filter(function (x) { return x <= n; }).join();
      T.ok(worn === n && on === want && (WL.setPiecesWorn(c)[2100] || 0) === n, n + ' pieces: the gear builder and the engine count ' + n + ', bonuses on: ' + (want || 'none'), 'gearSets ' + worn + ' (' + on + '), engine ' + WL.setPiecesWorn(c)[2100]);
      T.near(sh.sets.hitPct, n >= 2 ? 1 : 0, 1e-9, n + ' pieces: set hit ' + (n >= 2 ? 1 : 0) + '%');
      T.near(sh.sets.sp, n >= 4 ? 14 : 0, 1e-9, n + ' pieces: set spell power ' + (n >= 4 ? 14 : 0));
      T.eq(WL.gearTapPct(c), n >= 5 ? 20 : 0, n + ' pieces: Life Tap +' + (n >= 5 ? 20 : 0) + '%');
      T.eq(WL.setEquipFx(c).length, n >= 4 ? 1 : 0, n + ' pieces: ' + (n >= 4 ? 'the' : 'no') + ' bonus against Demons');
    }
    // the same item twice counts once (Shard of the Scale in both trinket slots; Scale of the Gods needs both pieces)
    var two = gbOf({ trinket1: 17064, trinket2: 17064 }), both = gbOf({ trinket1: 17064, trinket2: 278476 });
    T.ok(WL.gearSets(two)[0].worn === 1 && WL.setPiecesWorn({ gearBuilder: two })[241] === 1, 'the same item in two slots counts once');
    T.ok(WL.gearSets(both)[0].worn === 2 && WL.setPiecesWorn({ gearBuilder: both })[241] === 2, 'Shard + Bark of the Scale: 2 pieces');
    T.eq(WL.setPiecesWorn({ gearBuilder: Object.assign(gbOf(dh(6)), { on: false }) })[2100], undefined, 'the gear builder off: the engine counts nothing');
  });

  T.run('round 335: the gear modes count as the gear builder', function () {
    T.group('round 335: gear modes');
    var L = { p1Bis: [WL.P1_BIS, function (k) { return WL.P1_BIS_ENCHANTS[k]; }], preBis: [WL.PRE_RAID_BIS, function (k) { return WL.preRaidBisEnchants(k); }],
      maxBis: [WL.MAX_PRE_RAID_BIS, function (k) { return WL.MAX_PRE_RAID_BIS_ENCHANTS[k]; }] };
    Object.keys(L).forEach(function (mode) {
      var bad = [], lists = L[mode][0] || {};
      Object.keys(lists).forEach(function (k) {
        var b = WL.BUILDS.filter(function (x) { return x.key === k; })[0]; if (!b) return;
        var gb = gbOf(lists[k], L[mode][1](k)), sh = WL.gearSheet(gb, PAGE), c = JSON.parse(JSON.stringify(PAGE)); c.gearMode = mode;
        var cf = WL.cfgFor(b, c), live = {}, eng = WL.setPiecesWorn(cf);
        WL.gearSets(gb).forEach(function (s) { live[s.id] = s.worn; });
        WL.GEAR_STAT_KEYS.forEach(function (s) { if (Math.abs((cf.gear[s] || 0) - (sh.sheet[s] || 0)) > 0.011) bad.push(k + ' ' + s + ' baked ' + cf.gear[s] + ' live ' + sh.sheet[s]); });
        Object.keys(WL.SET_FX).forEach(function (sid) { if ((eng[sid] || 0) !== (live[sid] || 0)) bad.push(k + ' set ' + sid + ' engine ' + eng[sid] + ' gear builder ' + (live[sid] || 0)); });
      });
      T.ok(!bad.length, mode + ': every build\'s baked gear (data/pre-bis-gear.js) = the gear builder\'s numbers, set bonuses included, and the same set pieces', bad.slice(0, 4).join(' / '));
    });
    var p1 = WL.P1_BIS || {};
    // 2026-12-14 raid item buff, Phase 1 search rerun: Shadow Demo wears 2 Demonheart pieces now (head, shoulder), the other three 5
    // 2026-12-15 BiS rerun (round 361): only Incinerate DS keeps 5; Fire Demo 4 (Gloves of Distant Self), Incinerate Pandemic 2
    // 2026-12-16 BiS rerun (round 362): both Incinerate lists 5, Shadow Demo 2, Fire Demo and Wrack DS none (x[2]: the count before)
    // 2026-12-17 (round 365, Xn: "can you change fire demo to the 2p demonheart instead …"): Fire Demo 2 (Skullcap, Boots; none before)
    // 2026-12-25 (round 398, Xn: the 4-piece set as the default): Fire Demo 4 (+ Robes, Leggings; 2 before)
    [['demo_pact_succ_sb', 2, 2], ['demo_pact_fire', 4, 2], ['destro_incin_succ', 5, 2], ['destro_incin_ds', 5, 5], ['wrack_ds', 0, 1]].forEach(function (x) {
      var k = x[0], tap = x[1] >= 5 ? 20 : 0;
      if (!p1[k]) return;
      var c = JSON.parse(JSON.stringify(PAGE)); c.gearMode = 'p1Bis';
      var cf = WL.cfgFor(WL.BUILDS.filter(function (b) { return b.key === k; })[0], c);
      T.ok((WL.setPiecesWorn(cf)[2100] || 0) === x[1] && WL.gearTapPct(cf) === tap, k + ': Phase 1 BiS wears ' + x[1] + ' Demonheart pieces → Life Tap +' + tap + '% (' + (x[0] === 'demo_pact_fire' ? '2026-12-25 (round 398)' : '2026-12-16 rerun (round 362)') + '; ' + x[2] + ' pieces, +' + (x[2] >= 5 ? 20 : 0) + '% before)');
    });
  });

  T.run('round 335: the bonuses in the fight', function () {
    T.group('round 335: in the fight');
    // Round 368 (Fire Demo: Demonic Brand 2/3): 40 → 200 fights. At 40 this seed had Fire Demo's 5 pieces 0.1 DPS below 4 by chance;
    // the real gain is +11.2 ± 0.26 (10 × 1,000 paired, Phase 1 BiS sheet, Orc).
    var N = 200;
    function fight(k, drop, boss, add) {
      var b = WL.BUILDS.filter(function (x) { return x.key === k; })[0], c = JSON.parse(JSON.stringify(PAGE)); c.gearMode = 'p1Bis';
      c = JSON.parse(JSON.stringify(WL.cfgFor(b, c)));                 // the Phase 1 BiS sheet stays; only the pieces worn change
      Object.keys(add || {}).forEach(function (s) { c.gearBuilder.slots[s] = { id: add[s] }; });
      (drop || []).forEach(function (s) { delete c.gearBuilder.slots[s]; });
      c.fight.bossType = boss || ''; c.fight.iterations = N; c.fight.seed = 335;
      var r = WL.simulate(b, 'orc', c, { iterations: N }), taps = r.log.filter(function (e) { return e.type === 'cast' && e.spell === 'lifeTap'; });
      return { dps: r.dps, gain: taps.length ? taps[0].gain : 0, sp: WL.computeStats(b, 'orc', c).sp, pieces: WL.setPiecesWorn(c)[2100] };
    }
    // 2026-12-14 rerun: Fire Demo for Shadow Demo (now 2 Demonheart pieces; the same talents in Affliction, no Improved Life Tap)
    // 2026-12-15 BiS rerun (round 361): Fire Demo wears 4 pieces now, so its fights put Demonheart Gloves back on the hands (the sheet
    // stays: only the pieces worn change); Incinerate DS (5 pieces, Improved Life Tap 2/2) for Incinerate Pandemic (2 pieces now)
    // 2026-12-16 BiS rerun (round 362): Fire Demo wears no Demonheart piece now, so its fights put on five (head, shoulder, chest,
    // hands, legs; Demonheart Gloves alone before); Incinerate DS as it was (5 pieces)
    // 2026-12-17 (round 365): Fire Demo wears Demonheart Boots now, so its fights put Shriekstep Slippers on the feet (still five pieces)
    [['demo_pact_fire', 1.2, { head: 280887, shoulder: 280882, chest: 280883, hands: 280888, legs: 280886, feet: 278463 }], ['destro_incin_ds', 1.4 / 1.2]].forEach(function (x) {
      if (!(WL.P1_BIS || {})[x[0]]) return;
      var a = x[2], f5 = fight(x[0], null, '', a), f4 = fight(x[0], ['head'], '', a), f3 = fight(x[0], ['head', 'shoulder'], '', a);
      var f4d = fight(x[0], ['head'], 'demon', a), f3d = fight(x[0], ['head', 'shoulder'], 'demon', a), f4s = fight(x[0], ['head'], 'satyr', a);
      T.ok(f5.pieces === 5 && f4.pieces === 4 && f3.pieces === 3, x[0] + ': 5 / 4 / 3 pieces worn');
      T.near(f5.gain / f4.gain, x[1], 0.003, x[0] + ': the first Life Tap gives × ' + x[1].toFixed(4) + ' with 5 pieces (' + f5.gain + ' against ' + f4.gain + ')');
      T.ok(f5.dps > f4.dps, x[0] + ': 5 pieces fight better than 4 (same seed, same sheet): ' + f5.dps.toFixed(1) + ' against ' + f4.dps.toFixed(1));
      T.eq(f4.dps, f3.dps, x[0] + ': no boss type — 4 and 3 pieces are the same fight');
      T.eq(f4d.sp - f3d.sp, 21, x[0] + ': against a Demon 4 pieces give + 21 spell power');
      T.ok(f4d.dps > f3d.dps, x[0] + ': against a Demon 4 pieces fight better than 3: ' + f4d.dps.toFixed(1) + ' against ' + f3d.dps.toFixed(1));
      T.eq(f4s.sp, f4d.sp, x[0] + ': a Satyr is a Demon');
    });
  });

  T.run('round 335: what should I get next', function () {
    T.group('round 335: next gear');
    var B = WL.BUILDS.filter(function (b) { return b.key === 'destro_incin_succ'; })[0], W = { sp: 1, hitPct: 8, critPct: 7, int: 0.3 }, D0 = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); delete D0.gearMode;
    function worth(n, boss) { var c = JSON.parse(JSON.stringify(D0)); c.fight.bossType = boss || ''; var g = gbOf(dh(n)); return WL.nextGearValuer({ build: B, race: 'orc', cfg: c, gb: g, w: W, share: { shadow: 0.5, fire: 0.5 } })(g); }
    var d0 = worth(4) - worth(3), dd = worth(4, 'demon') - worth(3, 'demon');
    T.near(dd - d0, 21 * W.sp, 1e-6, 'the weights count Demonheart (4) against a Demon: + 21 × the spell power weight (' + (dd - d0) + ')');
    T.ok(WL.nextGearSetFx(gbOf(dh(5))).indexOf('set2100_tap5') >= 0 && WL.nextGearSetFx(gbOf(dh(4))).indexOf('set2100_tap5') < 0, 'a 5th Demonheart piece turns on an effect the weights cannot see (it is always fought)');
  });
})();
