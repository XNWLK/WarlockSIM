// Round 379 (2026-12-21, Xn: "yes they're in the game now, make those three changes"): the epic Premier PvP pieces are Phase 1, and
// the PvP sets' "Reduces the casting time of your Immolate spell by 0.2 sec" is simulated (WL.SET_FX castAt, WL.gearCastRed) [A156].
(function () {
  T.run('round 379: epic Premier PvP gear', function () {
    T.group('round 379: epic Premier PvP gear');
    var ids = Object.keys(WL.ITEMS).filter(function (i) { return /^Premier /.test(WL.ITEMS[i].name); });
    var ep = ids.filter(function (i) { return WL.ITEMS[i].quality === 'epic'; });
    T.eq(ep.length, 30, '30 epic Premier pieces');
    T.ok(ep.every(function (i) { return !WL.ITEMS[i].phase && WL.ITEM_PHASE_SET[i] === 1; }), 'all of them Phase 1');
    T.ok([17581, 17591, 231590, 18874, 23451].every(function (i) { return WL.ITEMS[i].phase === 9; }), 'the older Marshal / Warlord epics are not in the game (round 388; Phase 2 before)');
    T.ok([272548, 272549, 272550, 272551, 272552, 272553, 272630, 272643].every(function (i) { return !WL.ITEMS[i].phase; }), 'the blue Premier Felweave pieces (Horde) are Phase 1 too');
    // Round 380 (Xn: "yes, move the cloaks and insignias to phase 1 too")
    T.ok(ids.every(function (i) { return !WL.ITEMS[i].phase; }), 'every Premier piece is Phase 1, the cloaks and insignias too (' + ids.length + ')');
    // Which side: every armor piece and weapon of theirs
    if (WL.nextGearSide) {
      T.ok([272560, 272558, 272556, 272554, 272555, 272603, 272683, 272548].every(function (i) { return WL.nextGearSide(WL.ITEMS[i]) === 'Horde'; }), 'Felweave, Warlord, General, Champion, Centurion, Legionnaire: Horde');
      T.ok([272805, 272803, 272808, 272807, 272806, 272850, 272856, 272800].every(function (i) { return WL.nextGearSide(WL.ITEMS[i]) === 'Alliance'; }), 'Dreadweave, Field Marshal, Marshal, Lieutenant Commander, Knight: Alliance');
      T.ok(ep.every(function (i) { return !!WL.nextGearSide(WL.ITEMS[i]); }), 'every epic one has a side');
      T.ok(WL.nextGearListed(272560, WL.ITEMS[272560], { phase: 1, raid: false, faction: 'Horde' }) && !WL.nextGearListed(272805, WL.ITEMS[272805], { phase: 1, raid: false, faction: 'Horde' }), 'a Horde Warlock is offered the Felweave robe, not the Dreadweave one');
    }
    // The set bonus
    var want = { 345: 4, 346: 4, 391: 3, 392: 3, 1734: 3, 1746: 3 };
    var cfgOf = function (sid, n) {
      var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)), gb = { on: true, slots: {}, enchants: {}, manual: {} };
      delete c.gearMode; WL.SET_FX[sid].pieces.slice(0, n).forEach(function (id) { gb.slots[WL.ITEMS[id].slot] = { id: id }; }); c.gearBuilder = gb; return c;
    };
    Object.keys(want).forEach(function (sid) {
      var n = want[sid], s = WL.ITEM_SETS[sid];
      T.ok(s.bonuses.some(function (b) { return b.n === n && b.spell === 23047; }), s.name + ' (' + sid + '): the Immolate bonus at ' + n + ' pieces');
      T.eq(Object.keys(cfgOf(sid, 6).gearBuilder.slots).length, 6, sid + ': six pieces, six slots');
      T.eq(WL.gearCastRed(cfgOf(sid, n), 'immolate'), 0.2, sid + ': ' + n + ' pieces: 0.2 s');
      T.eq(WL.gearCastRed(cfgOf(sid, n - 1), 'immolate'), 0, sid + ': ' + (n - 1) + ' pieces: nothing');
      T.ok(/^in the fight: Immolate casts 0\.2 s faster/.test(WL.setBonusNote(sid, s.bonuses.filter(function (b) { return b.n === n; })[0])), sid + ': the gear builder says it counts');
    });
    var c3 = cfgOf(391, 3), c2 = cfgOf(391, 2);
    T.eq(WL.gearCastRed(c3, 'shadowBolt'), 0, 'only Immolate');
    T.eq(WL.gearCastRed(Object.assign({}, c3, { gearBuilder: Object.assign({}, c3.gearBuilder, { on: false }) }), 'immolate'), 0, 'the gear builder off: nothing');
    var b = WL.BUILDS.filter(function (x) { return x.key === 'destro_incin_succ'; })[0], tab = function (bb, c) { return WL.buildSpellTable(bb, WL.computeStats(bb, 'orc', c), c); };
    T.near(tab(b, c2).immolate.cast, 1.5, 1e-9, 'Bane 5/5, 2 pieces: 1.5 s'); T.near(tab(b, c3).immolate.cast, 1.3, 1e-9, '3 pieces: 1.3 s');
    T.eq(tab(b, c3).incinerate.cast, tab(b, c2).incinerate.cast, 'Incinerate as before');
    var b0 = JSON.parse(JSON.stringify(b)); delete b0.talents.bane;
    T.near(tab(b0, c3).immolate.cast, 1.8, 1e-9, 'without Bane: 2.0 → 1.8 s');
    // In the fight: without Bane the bonus shortens the cast
    var run = function (bb, c) { c = JSON.parse(JSON.stringify(c)); return WL.simulateOnce(bb, 'orc', c, { seed: 5, duration: 120, log: true }); };
    var cast = function (r) { var e = (r.log || []).filter(function (x) { return x.type === 'cast' && x.spell === 'immolate'; })[0]; return e ? e.castTime : null; };
    var k2 = cast(run(b0, c2)), k3 = cast(run(b0, c3));
    T.ok(k2 > 0 && k3 > 0 && Math.abs(k3 / k2 - 0.9) < 0.002, 'the fight casts it in 1.8 / 2.0 of the time (' + k2 + ' → ' + k3 + ' s)');
    if (WL.nextGearSetFx) T.ok(WL.nextGearSetFx(c3.gearBuilder).indexOf('set391_cast3') >= 0 && WL.nextGearSetFx(c2.gearBuilder).indexOf('set391_cast3') < 0, '"What should I get next?" sees the bonus');
    if (WL.gearFxKey) T.ok(WL.gearFxKey(c3.gearBuilder) !== WL.gearFxKey(c2.gearBuilder), 'and counts it as another fight');
    // The Max Pre-BiS lists
    var MX = WL.MAX_PRE_RAID_BIS || {};
    if (MX.demo_pact_fire) T.ok(['demo_pact_fire', 'destro_incin_succ', 'destro_incin_ds'].every(function (k) { var w = k === 'destro_incin_ds' ? 272850 : 272603; return MX[k].mainHand === w && WL.MAX_BIS_GEAR[k].slots.mainHand === w && WL.MAX_BIS_GEAR[k].sums.pierce >= 10; }) && MX.demo_pact_succ_sb.mainHand === 20220 && MX.wrack_ds.mainHand === 20220, 'Max Pre-BiS: the War Staff for Fire Demo and the two Incinerate builds, Ironbark Staff for Shadow Demo and Wrack DS');
  });
})();
