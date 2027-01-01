// Round 388 (2026-12-22, the hotfix of that day and public evidence notes of live-realm combat logs):
//  * Arcanum of Rapidity (enchant 2543, head and legs): Haste +1%, casting speed too (it was attack speed only); on the head of both
//    Phase 1 Incinerate lists instead of Spell Power +8, on no other list and on no legs.
//  * Prism of Duality: 2.6 procs a minute (2 before).
//  * The original PvP rank gear is not in the game (Phase 9, "All items" only); the Premier pieces stay Phase 1.
(function () {
  if (!WL.ENCHANTS || !WL.ENCHANTS[2543]) return;
  T.run('round 388: Arcanum of Rapidity', function () {
    var e = WL.ENCHANTS[2543];
    T.ok(e.name === 'Haste +1%' && e.slots.join() === 'head,legs' && e.stats.hastePct === 1 && Object.keys(e.stats).length === 1 && e.wh === 'item=18329' && e.from === 'Arcanum of Rapidity', 'Haste +1% for head and legs, from Arcanum of Rapidity');
    T.eq(WL.enchantPhase(2543), 1, 'Phase 1, like Arcanum of Focus');
    var gb = function (h, l) { return { on: true, slots: { head: { id: 22267 }, legs: { id: 22342 } }, enchants: { head: { id: h }, legs: { id: l } }, manual: {} }; }, c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    var a = WL.gearSheet(gb(2544, 2544), c).enchants, b = WL.gearSheet(gb(2543, 2543), c).enchants;
    T.ok(a.sp === 16 && !a.hastePct && !b.sp && b.hastePct === 2, 'worn on both slots: 2% haste instead of 16 spell power');
    var P = WL.P1_BIS_ENCHANTS, inc = ['destro_incin_succ', 'destro_incin_ds', 'demo_pact_succ_sb'];   // round 401: Shadow Demo on both
    Object.keys(P).forEach(function (k) { T.ok(P[k].head === (inc.indexOf(k) >= 0 ? 2543 : 2544) && P[k].legs === (k === 'demo_pact_succ_sb' ? 2543 : 2544), k + ' (Phase 1): head ' + P[k].head + ', legs ' + P[k].legs); });
    var PRE = { demo_pact_succ_sb: [2543, 2543], destro_incin_succ: [2543, 2544] };   // round 401
    Object.keys(WL.PRE_RAID_BIS).forEach(function (k) { var e = WL.preRaidBisEnchants(k), w = PRE[k] || [2544, 2544]; T.ok(e.head === w[0] && e.legs === w[1], k + ' (pre-raid): head ' + e.head + ', legs ' + e.legs); });
  });
  T.run('round 388: Prism of Duality', function () { T.eq(WL.TRINKET_FX[278304].proc.ppm, 2.65, '2.65 procs a minute (round 406; 2.6 before)'); });
  T.run('round 388: the original PvP rank gear', function () {
    var pvp = Object.keys(WL.ITEMS).filter(function (id) { return WL.ITEMS[id].src === 'pvp' && +id !== 23207; }), prem = pvp.filter(function (id) { return /^Premier /.test(WL.ITEMS[id].name); }), old = pvp.filter(function (id) { return prem.indexOf(id) < 0; });
    T.ok(old.length > 100 && old.concat([220886, 220888]).every(function (id) { return WL.ITEMS[id].phase === 9; }), old.length + ' original pieces and the two Knight\'s ones: not in the game');
    T.ok(prem.length === 50 && prem.every(function (id) { return !WL.ITEMS[id].phase; }), 'the ' + prem.length + ' Premier pieces: Phase 1');
    T.eq(WL.ITEMS[23207].phase, 6, 'Mark of the Champion is no rank gear: Naxxramas, Phase 6');
  });
})();
