// Round 321 tests (user: "sandworm skin gloves are in the game btw"): Sandworm Skin Gloves (20716) are Phase 1 — in the
// user's review (data/item-phases.js), in the item list (data/item-db.js: no phase = 1) and offered by the gear builder's
// "Phase 1 (now)" list and "What should I get next?".
(function () {
  T.run('round 321: Sandworm Skin Gloves are in the game', function () {
    var id = 20716, it = WL.ITEMS[id];
    T.group('item');
    T.ok(it && it.name === 'Sandworm Skin Gloves' && it.slot === 'hands' && it.quality === 'rare', 'Sandworm Skin Gloves: blue hands in the item list');
    T.ok(it && it.stats.sp === 27 && it.stats.int === 5 && it.stats.sta === 8, '+27 spell power, +5 Intellect, +8 Stamina');
    T.ok(it && /Armaments of War/.test(it.from || ''), 'source: the quest Armaments of War');
    T.group('phase');
    T.eq(WL.ITEM_PHASE_SET[id], 1, "the user's review: Phase 1 (was Phase 5 by the Silithus rule)");
    T.ok(it && it.phase == null, 'item list: no phase field (missing = Phase 1)');
    T.eq((it.phase || 1), WL.PHASE_NOW, 'in the phase the game is in now');
    T.group('offered');
    var phase1 = Object.keys(WL.ITEMS).filter(function (k) { var x = WL.ITEMS[k]; return WL.gearFits('hands', x) && (x.phase || 1) <= WL.PHASE_NOW; });
    T.ok(phase1.indexOf(String(id)) >= 0, 'the gear builder\'s "Phase 1 (now)" list of hands offers it (' + phase1.length + ' hands items)');
    if (WL.nextGearListed) T.ok(WL.nextGearListed(id, it, { phase: WL.PHASE_NOW, faction: 'Horde' }), '"What should I get next?" may propose it in Phase 1');
    if (WL.ITEM_TIPS) T.ok(/Sandworm Skin Gloves/.test(WL.ITEM_TIPS[id] || ''), 'its tooltip is there');
  });

  // round 321b (user: "go max power and yes rerun"): they replace Hands of Power (13253) in the four Realistic lists that wore it
  // (paired fights, 20 × 1,000: Shadow Demo +0.75, Fire Demo +1.32, Incinerate Pandemic +0.91, Incinerate DS +0.90 DPS); Wrack DS
  // keeps Felcloth Gloves (−3.41 with them), every Max list keeps its gloves (−1.3 … −5.7)
  T.run('round 321b: Sandworm Skin Gloves on the Pre-BiS lists', function () {
    var SW = 20716, HOP = 13253, FOUR = ['demo_pact_succ_sb', 'demo_pact_fire', 'destro_incin_succ', 'destro_incin_ds'];
    var P = WL.PRE_RAID_BIS, M = WL.MAX_PRE_RAID_BIS, G = WL.PRE_BIS_GEAR;
    T.group('Realistic lists');
    FOUR.forEach(function (k) { T.eq(P[k].hands, SW, k + ': Sandworm Skin Gloves (was Hands of Power)'); });
    T.eq(P.wrack_ds.hands, 18407, 'Wrack DS keeps Felcloth Gloves');
    T.ok(Object.keys(P).every(function (k) { return P[k].hands !== HOP; }), 'Hands of Power is on no Realistic list any more');
    T.group('generated gear (data/pre-bis-gear.js)');
    FOUR.concat(['_common']).forEach(function (k) { T.eq(G[k] && G[k].slots.hands, SW, k + ': generated hands = Sandworm Skin Gloves'); });
    T.eq(G.wrack_ds.slots.hands, 18407, 'Wrack DS generated hands = Felcloth Gloves');
    // 2026-12-10 (user: "since 30sp can be enchanted on everyone it now becomes an option for pre raid bis as well as P1" → "Best 1H
    // setup"): Sageblade + an off hand for Headmaster's Charge with +65 Spell Power moved the sums again (round 321's numbers in the messages)
    // round 342 (item summons off by default): Therazane's Touch (29 spell power) for Book of the Dead (16 Shadow) → 391 + 56
    T.ok(G.demo_pact_succ_sb.sums.sp === 405 && G.demo_pact_succ_sb.sums.shadowSp === 56, 'Shadow Demo spell power from gear 405 + 56 Shadow (round 401: Haste +1% on head and legs, 421 before; round 387: +30 on the weapon; round 342: Therazane\'s Touch for Book of the Dead; 362 + 72 on 2026-12-10: Sageblade, Book of the Dead, Revelation; round 321: 419 → 423)');
    T.eq(G.demo_pact_fire.sums.sp, 469, 'Fire Demo spell power from gear 469 (2026-12-10: Sageblade + Therazane\'s Touch; round 321: 467 → 471)');
    T.ok(G.destro_incin_succ.sums.sp === 455 && G.destro_incin_ds.sums.sp === 463, 'Incinerate Pandemic 455 (round 401: Haste +1% on the head, 463 before), Incinerate DS 463 (2026-12-10; round 321: 461 → 465)');
    T.ok(G.demo_pact_fire.sums.int === 109 && G.demo_pact_fire.sums.spi === 24 && G.demo_pact_fire.sums.sta === 85, 'Fire Demo Int 109, Spirit 24, Stamina 85 (2026-12-10: no Headmaster\'s Charge; round 321: Int 101 → 97, Spirit 47 → 39, Stamina 93 → 101)');
    T.group('enchants kept');
    T.eq(WL.preRaidBisEnchants('demo_pact_fire').hands, 8492, 'Fire Demo keeps its gloves enchant');
    T.ok(['demo_pact_succ_sb', 'destro_incin_succ', 'destro_incin_ds'].every(function (k) { return WL.preRaidBisEnchants(k).hands === 931; }), 'the other three keep Haste +1%');
    T.group('Max lists unchanged');
    T.ok(M.demo_pact_succ_sb.hands === 14146 && M.demo_pact_fire.hands === 226911 && M.destro_incin_succ.hands === 14146 && M.destro_incin_ds.hands === 226911 && M.wrack_ds.hands === 14146, 'Max: Gloves of Spell Mastery / Deathmist Wraps as before');
    T.ok(Object.keys(M).every(function (k) { return M[k].hands !== SW; }), 'on no Max list');
  });
})();
