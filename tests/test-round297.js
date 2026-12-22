// Round 297 tests — "What should I get next?" (user): the best single upgrades for the gear in the gear builder.
//  * app/next-gear.js: the item pool (phase, raid, side, source, not worn), the gear with one item put on (enchants, two-handers),
//    pair rules, the ranking by stat weights, the upgrade rule (> 0.5 DPS and > 2 SE), the order, and the runner (a made-up pool).
//  * app/app.js + classic.html: the fold in the gear builder card.
//  * app/sim-pool.js: job ids count on over the runs (a stopped run's late answer is never taken for a new job's).
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  function grp(k) { return WL.NEXT_GEAR_GROUPS.filter(function (g) { return g.key === k; })[0]; }
  function byName(n) { return Object.keys(WL.ITEMS).filter(function (id) { return WL.ITEMS[id].name === n; }).map(Number); }
  function gbOf(slots, ench) { var g = { on: true, slots: {}, enchants: {}, manual: {} }; Object.keys(slots).forEach(function (k) { g.slots[k] = { id: slots[k] }; }); Object.keys(ench || {}).forEach(function (k) { g.enchants[k] = { id: ench[k] }; }); return g; }
  var DEF = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); delete DEF.gearMode;
  var P1 = { phase: 1, raid: false, faction: 'Horde' };
  // 2026-12-10 (user: "Best 1H setup"): the list's Sageblade wears Spell Power +30 and its off hand +6 Intellect +5 Spirit (was +65 Spell Power on the staff)
  var LE = { mainHand: WL.preRaidBisEnchants('wrack_ds').mainHand, offHand: WL.preRaidBisEnchants('wrack_ds').offHand };
  var KEY = 'wrack_ds', BIS = WL.PRE_RAID_BIS[KEY], GB = gbOf(BIS, LE);
  var B = WL.BUILDS.filter(function (b) { return b.key === KEY; })[0];
  var W = { sp: 1, hitPct: 8, critPct: 7, hastePct: 8, int: 0.3, pierce: 0.3 }, SHARE = { shadow: 1, fire: 0 };
  function args(gb, o) { return { build: B, race: 'orc', cfg: DEF, gb: gb, w: W, share: SHARE, o: o || P1 }; }

  T.run('round 297: pool', function () {
    T.group('round 297: the item pool');
    T.eq(WL.NEXT_GEAR_GROUPS.reduce(function (a, g) { return a.concat(g.slots); }, []).sort().join(), WL.GEAR_SLOTS.map(function (s) { return s.key; }).filter(function (k) { return WL.NEXT_GEAR_GROUPS.some(function (g) { return g.slots.indexOf(k) >= 0; }); }).sort().join(), 'every group slot is a gear builder slot, once');
    T.eq(WL.nextGearGroupName(grp('finger1')) + '/' + WL.nextGearGroupName(grp('trinket1')) + '/' + WL.nextGearGroupName(grp('head')), 'Rings/Trinkets/Head', 'group names');
    var it = { name: 'A', slot: 'head', req: 60, src: 'drop', from: 'Drop: B' }, w = function (o) { return Object.assign({}, it, o); };
    T.ok(WL.nextGearListed(1, it, P1), 'a Phase 1 drop is listed (no phase = 1)');
    T.ok(!WL.nextGearListed(1, w({ phase: 2 }), P1) && WL.nextGearListed(1, w({ phase: 2 }), { phase: 0 }), 'a later phase only with every item');
    T.ok(!WL.nextGearListed(1, w({ phase: 9 }), { phase: 0, raid: true }), 'not in the game (phase 9): never');
    T.ok(!WL.nextGearListed(1, w({ raid: 'Molten Core' }), P1) && WL.nextGearListed(1, w({ raid: 'Molten Core' }), { phase: 0, raid: true }), 'raid drops only when asked for');
    T.ok(!WL.nextGearListed(1, { name: 'A', slot: 'head' }, P1) && WL.nextGearListed(1, { name: 'A', slot: 'head', src: 'pvp' }, P1), 'no known source: not listed (PvP without a vendor: listed)');
    T.ok(!WL.nextGearListed(1, w({ req: 61 }), P1), 'above level 60: not listed');
    T.ok(!WL.nextGearListed(272407, w({}), P1), 'the items the user left out of the lists');
    T.ok(WL.nextGearListed(273940, w({}), P1), 'round 338 (the user: "yes suggest them"): the crafted Demonheart pieces are proposed again');
    T.ok(byName("Watcher's Signet of Brilliance").every(function (id) { return !WL.nextGearListed(id, WL.ITEMS[id], P1); }), 'the Watchers\' rings (from the raid: raid tag Barrow Deeps) are not listed');
    T.eq(WL.nextGearSide({ name: "Highlander's Cloth Boots" }) + WL.nextGearSide({ name: "Outrider's Silk Leggings" }) + WL.nextGearSide({ name: 'Ironbark Staff', from: 'Vendor: Samuel Hawke' }) + WL.nextGearSide({ name: 'Ironbark Staff', from: 'Vendor: Rutherford Twing' }) + '|' + WL.nextGearSide({ name: 'Staff of Sorrow', from: 'Drop: X' }), 'AllianceHordeAllianceHorde|', 'the side of an item, by name or vendor');
    T.ok(!WL.nextGearListed(1, w({ name: "Sentinel's Silk Leggings" }), P1) && WL.nextGearListed(1, w({ name: "Sentinel's Silk Leggings" }), { phase: 1, faction: 'Alliance' }) && WL.nextGearListed(1, w({ name: "Sentinel's Silk Leggings" }), { phase: 1, faction: '' }), 'the other side\'s items are out; no side known: both');
    var pool = WL.nextGearPool(GB, grp('head'), P1);
    T.ok(pool.length > 20 && pool.every(function (x) { return x.it.slot === 'head' && x.id !== BIS.head && (x.it.phase || 1) === 1; }), 'the head pool: Phase 1 heads, not the one worn (' + pool.length + ')');
    var rings = WL.nextGearPool(GB, grp('finger1'), P1);
    T.ok(!rings.some(function (x) { return x.id === BIS.finger1 || x.id === BIS.finger2; }), 'the ring pool leaves out both worn rings');
    T.ok(Object.keys(WL.PRE_RAID_BIS).every(function (k) { return Object.keys(WL.PRE_RAID_BIS[k]).every(function (s) { var id = WL.PRE_RAID_BIS[k][s]; return !id || WL.nextGearListed(id, WL.ITEMS[id], P1); }); }), 'every item of the pre-raid lists is in the pool');
    T.ok(Object.keys(WL.MAX_BIS_GEAR || {}).every(function (k) { var sl = WL.MAX_BIS_GEAR[k].slots; return Object.keys(sl).every(function (s) { return !sl[s] || WL.nextGearListed(sl[s], WL.ITEMS[sl[s]], k === 'destro_incin_ds' ? { phase: 1, raid: false, faction: 'Alliance' } : P1); }); }), 'every item of the Max lists too (round 382: Incinerate DS for the Alliance)');
    T.eq(WL.nextGearSource({ from: 'Drop: X', src: 'drop' }) + '/' + WL.nextGearSource({ src: 'pvp' }) + '/' + WL.nextGearSource({}), 'Drop: X/PvP/Source not known', 'source text');
  });

  T.run('round 297: putting an item on', function () {
    T.group('round 297: the gear with one item put on');
    var before = JSON.stringify(GB), one = Object.keys(WL.ITEMS).filter(function (id) { return WL.ITEMS[id].slot === 'oneHand' && WL.nextGearListed(id, WL.ITEMS[id], P1); })[0];
    var two = byName('Ironbark Staff').filter(function (id) { return WL.nextGearListed(id, WL.ITEMS[id], P1); })[0];
    var off = Object.keys(WL.ITEMS).filter(function (id) { return WL.ITEMS[id].slot === 'offHand' && WL.nextGearListed(id, WL.ITEMS[id], P1); })[0];
    var h = WL.nextGearAfter(gbOf({ head: BIS.head }, { head: 7662 }), 'head', 4535);
    T.ok(h.slots.head.id === 4535 && h.enchants.head.id === 7662, 'the slot\'s enchant stays');
    var a = WL.nextGearAfter(gbOf({ mainHand: +one, offHand: +off }, { mainHand: 8217, offHand: 1 }), 'mainHand', two);
    T.ok(!a.slots.offHand && a.enchants.mainHand.id === WL.TWO_HAND_ENCHANT, 'a two-hander empties the off hand and gets +65 Spell Power');
    var b = WL.nextGearAfter(gbOf({ mainHand: two }, { mainHand: WL.TWO_HAND_ENCHANT }), 'mainHand', +one);
    T.ok(!b.enchants.mainHand, 'a one-hander loses the two-hand enchant');
    T.ok(!WL.nextGearAfter(GB, 'head', null).slots.head && JSON.stringify(GB) === before, 'null takes it off; the gear itself is not changed');
    T.ok(!WL.nextGearGroups(gbOf({ mainHand: two })).some(function (g) { return g.key === 'offHand'; }) && WL.nextGearGroups(gbOf({ mainHand: +one })).some(function (g) { return g.key === 'offHand'; }), 'no off-hand slot behind a two-hander');
    T.ok(!WL.nextGearAllowed(gbOf({ finger1: 22339 }), 'finger2', 22339), 'the same ring twice: not allowed');
    T.ok(!WL.nextGearAllowed(gbOf({ finger1: 12545 }), 'finger2', 12543) && WL.nextGearAllowed(gbOf({ finger1: 12545 }), 'finger1', 12543), 'Eye of Orgrimmar and Songstone of Ironforge: not together, one for the other is fine');
    var cat = {}; Object.keys(WL.ITEMS).forEach(function (id) { var x = WL.ITEMS[id]; if (x.uniqueCat && (x.uniqueMax || 1) === 1) (cat[x.uniqueCat] = cat[x.uniqueCat] || []).push(+id); });
    var done = false; Object.keys(cat).some(function (c) {
      var l = cat[c], s1 = WL.GEAR_SLOTS.filter(function (s) { return WL.gearFits(s.key, WL.ITEMS[l[0]]); })[0], o = null, s2 = null;
      l.slice(1).some(function (id) { s2 = WL.GEAR_SLOTS.filter(function (s) { return s.key !== s1.key && WL.gearFits(s.key, WL.ITEMS[id]); })[0]; if (s2) o = id; return !!s2; });
      if (!o) return false; var sl = {}; sl[s1.key] = l[0]; done = true;
      T.ok(!WL.nextGearAllowed(gbOf(sl), s2.key, o), 'two of "' + c + '": not allowed'); return true;
    });
    T.ok(done, 'a unique-equipped category was tried');
    var c = WL.nextGearCfg(DEF, GB), s = WL.gearSheet(GB, DEF).sheet;
    T.ok(c.gear.sp === s.sp && c.gear.hitPct === s.hitPct && c.gearBuilder.on && c.gearBuilder.slots.head.id === BIS.head && c.gearMode === null && c.gear.critIncludesAll === false, 'the fight settings: the sheet values and the gear itself');
    T.ok(DEF.gear.sp !== s.sp || DEF.gearBuilder !== c.gearBuilder, 'the page\'s settings are not changed');
  });

  T.run('round 297: ranking', function () {
    T.group('round 297: ranking by stat weights');
    var N = WL.NEXT_GEAR, c = WL.nextGearCands(args(GB)), cnt = {}, must = 0;
    c.forEach(function (x) { if (x.must) must++; else cnt[x.group.key] = (cnt[x.group.key] || 0) + 1; });
    T.ok(Object.keys(cnt).every(function (k) { return cnt[k] <= (k === 'trinket1' ? N.perTrinket : N.perSlot); }), 'at most ' + N.perSlot + ' per slot (trinkets ' + N.perTrinket + ') by weights');
    T.ok(must > 5 && c.filter(function (x) { return x.must && x.group.key === 'trinket1'; }).length > 5, 'trinkets whose effect has no weight are all tried (' + must + ')');
    T.ok(c.every(function (x) { return x.must || x.est >= -N.margin; }), 'nothing far below what is worn (by weights)');
    var seen = {}, dup = []; c.forEach(function (x) { var k = x.group.key + x.it.name; if (seen[k]) dup.push(x.it.name); seen[k] = 1; });
    T.eq(dup.join(), '', 'one item per name and slot');
    var bare = gbOf(BIS, LE); delete bare.slots.waist; delete bare.slots.finger2;
    var c2 = WL.nextGearCands(args(bare)), waist = c2.filter(function (x) { return x.group.key === 'waist'; });
    T.ok(waist.some(function (x) { return x.id === BIS.waist; }) && waist.every(function (x) { return x.est > 0; }), 'a missing waist: the list\'s own waist is among the candidates');
    T.ok(c2.filter(function (x) { return x.group.key === 'finger1'; }).every(function (x) { return x.slot === 'finger2'; }), 'an empty ring slot is filled first');
    var val = WL.nextGearValuer(args(GB));
    T.eq(WL.nextGearSlotOf(GB, grp('finger1'), val, { finger1: 'finger2' }), 'finger2', 'rings: the measured weaker ring is replaced');
    var g3 = gbOf({ finger1: 22339, finger2: 4535 });
    T.eq(WL.nextGearSlotOf(g3, grp('finger1'), WL.nextGearValuer(args(g3)), null), 'finger2', 'without a measure: the one worth less by the weights');
    // hit counts only up to the cap
    var cap = JSON.parse(JSON.stringify(DEF)); var hitGb = gbOf({}); hitGb.manual = { hitPct: 40 };
    var v = WL.nextGearValuer({ build: B, race: 'orc', cfg: cap, gb: hitGb, w: W, share: SHARE, o: P1 });
    T.near(v(WL.nextGearAfter(hitGb, 'finger1', 22339)) - v(hitGb), 13, 1e-6, 'hit above the cap is worth nothing (Rune Band of Wizardry: its 13 spell power only)');
  });

  T.run('round 297: the rule and the order', function () {
    T.group('round 297: upgrade rule, order');
    T.eq(WL.nextGearVerdict(3, 1) + WL.nextGearVerdict(1, 0.2), 'upup', 'more than 0.5 DPS and more than 2 SE: an upgrade');
    T.eq(WL.nextGearVerdict(1.9, 1) + WL.nextGearVerdict(0.5, 0.01) + WL.nextGearVerdict(-0.4, 0.1) + WL.nextGearVerdict(-1.5, 1), 'samesamesamesame', 'else about the same');
    T.eq(WL.nextGearVerdict(-0.8, 0.1), 'down', 'clearly worse');
    var st = WL.nextGearStat([1, 3], 4); T.near(st.d, 2, 1e-9, 'mean'); T.near(st.se, 4 / Math.sqrt(2), 1e-9, 'few chunks: at least the pooled scatter');
    T.near(WL.nextGearStat([1, 2, 3, 4, 5, 6, 7, 8], 99).se, Math.sqrt(6) / Math.sqrt(8), 1e-9, 'eight chunks: their own scatter');
    T.near(WL.nextGearPooledSd([[1, 3], [0, 0, 0]]), Math.sqrt(2 / 3), 1e-9, 'pooled scatter');
    T.eq(WL.nextGearDiffs({ dps: [5, 7] }, [4, 4, 4]).join(), '1,3', 'differences, chunk by chunk');
    var R = function (id, key, d, se) { return { id: id, group: grp(key), d: d, se: se, est: 0, verdict: WL.nextGearVerdict(d, se) }; };
    var rows = [R(1, 'head', 0.2, 1), R(2, 'neck', 5, 0.5), R(3, 'finger1', 2, 0.3), R(3, 'finger1', 4, 0.3), R(4, 'head', -9, 1), R(5, 'legs', 8, 5), R(6, 'head', -1.4, 1)];
    T.eq(WL.nextGearSort(rows).map(function (r) { return r.id; }).join(), '2,3,3,5,1,6,4', 'upgrades by gain, then about the same, then worse');
    T.eq(WL.nextGearBest(rows).map(function (r) { return r.id + ':' + r.d; }).join(), '2:5,3:4', 'best upgrades: upgrades only, one row per item (its better slot)');
    T.eq(WL.nextGearBest(rows.concat([R(9, 'neck', 4.9, 0.3)])).map(function (r) { return r.id; }).join(), '2,3', 'best upgrades: one per slot (the others are in the list by slot)');
    var bs = WL.nextGearBySlot(rows, gbOf({}));
    T.eq(bs.filter(function (x) { return x.group.key === 'head'; })[0].rows.map(function (r) { return r.id; }).join() + '|' + bs.filter(function (x) { return x.group.key === 'back'; })[0].rows.length, '1|0', 'by slot: no losers, empty slots stay');
    var many = []; for (var i = 0; i < 80; i++) many.push(R(100 + i, i < 40 ? 'head' : 'neck', 20 - i / 10, 1));
    T.eq(WL.nextGearKeep(many, 1).length, 30 + 3, 'step 2: the best 30, and 3 of each slot');
    T.eq(WL.nextGearKeep([R(1, 'head', -3, 1), R(2, 'head', -1, 1)], 1).length, 1, 'what cannot win any more is left out');
    T.eq(WL.nextGearKeep([R(1, 'head', 30, 1), R(2, 'head', 3, 1)], 2).length, 1, 'step 3: not what is clear already');
  });

  T.run('round 297: the runner', function () {
    T.group('round 297: the runner (a made-up pool)');
    // DPS = spell power on the sheet + noise of the seed (the same for every gear: paired) + a little of its own
    var jobs0 = 0, seeds = {}, fake = { run: function (jobs, res, done) { jobs.forEach(function (j) {
      jobs0++; seeds[j.cfg.fight.seed] = 1; var id = j.cfg.gearBuilder.slots.waist ? j.cfg.gearBuilder.slots.waist.id : 0;
      res(j, { dps: 500 + j.cfg.gear.sp + (j.cfg.fight.seed % 97) * 5 + ((id + j.cfg.fight.seed) % 7) / 20 }); }); done(); return { stop: function () {} }; } };
    var bare = gbOf(BIS, LE); delete bare.slots.waist;
    var upd = 0, out = null;
    WL.nextGearRun(Object.assign(args(bare), { pool: fake }), function () { upd++; }, function (S) { out = S; });
    T.ok(out && out.finished && upd >= 2, 'runs to the end, with updates');
    var best = out ? WL.nextGearBest(out.rows) : [];
    T.ok(best.length && best[0].verdict === 'up' && best.every(function (r, i) { return !i || best[i - 1].d >= r.d; }), 'best first');
    T.ok(best.some(function (r) { return r.group.key === 'waist'; }), 'the empty waist slot has upgrades');
    T.ok(out && Object.keys(seeds).length === 16 && seeds[DEF.fight.seed], 'the same 16 seeds, the first is the page\'s');
    T.ok(out && out.rows.every(function (r) { return r.n >= 500; }) && best.length && best[0].n >= 1000, 'a short look at all, more fights for the best');
    T.ok(out && out.fights === jobs0 * WL.NEXT_GEAR.chunk, 'fights counted');
    var cb = 0, hold = null, slow = { run: function (jobs, res, done) { hold = done; return { stop: function () { cb++; } }; } }, fin = 0;
    var h = WL.nextGearRun(Object.assign(args(bare), { pool: slow }), function () {}, function () { fin++; });
    h.stop(); h.stop(); if (hold) hold();
    T.ok(cb === 1 && fin === 0 && !h.state.finished, 'Stop: the pool is stopped once and nothing goes on');
    // stopped in the middle of the first look: the items with both chunks keep their numbers
    var half = 0, part = { run: function (jobs, res, done) { if (++half < 2) { fake.run(jobs, res, done); } else jobs.slice(0, 11).forEach(function (j) { res(j, { dps: 500 + j.cfg.gear.sp }); }); return { stop: function () {} }; } };
    var h2 = WL.nextGearRun(Object.assign(args(bare), { pool: part }), function () {}, function () {}); h2.stop();
    var got = h2.state.rows.filter(function (r) { return r.n > 0; });
    T.ok(got.length === 5 && got.every(function (r) { return r.n === 500 && isFinite(r.d) && isFinite(r.se); }), 'Stop in the first look: what has both chunks is shown (' + got.length + ' items)');
  });

  T.run('round 297: the page', function () {
    T.group('round 297: the fold in the gear builder card');
    var ht = src('../classic.html'), ap = src('../app/app.js'), sp = src('../app/sim-pool.js');
    if (!ht || !ap) { T.warn('page sources not readable here (file://)'); return; }
    T.ok(/<section class="card gearcard" id="gear"[\s\S]*<details class="gbopt" id="gbNext"><summary>What should I get next\?/.test(ht), 'classic.html: the fold is in the gear builder card');
    T.ok(/app\/gear-builder\.js"><\/script>\s*<script src="app\/next-gear\.js"><\/script>\s*<script src="app\/app\.js">/.test(ht), 'classic.html loads app/next-gear.js before app/app.js');
    T.ok(/if \(ngRunning \|\| running \|\| batchRunning \|\| chartRunning \|\| quickRunning \|\| gbCmpRunning \|\| gbOptRunning \|\| lenRunning\)/.test(ap) && /ngRunning = chartRunning = true/.test(ap) && /ngRunning = chartRunning = false/.test(ap), 'app.js: one run at a time on the worker pool');
    T.ok(/data-ngwear/.test(ap) && /gbPutOn\(p\[0\], p\[1\]\)/.test(ap) && /function gbPutOn\(slot, id\)[\s\S]{0,200}gbChanged\(/.test(ap), 'app.js: "Put it on" is the item list\'s own');
    T.ok(/\[data-gpick\],\[data-gslot\],\[data-gitem\]/.test(ap), 'app.js: the rows show the item tooltip');
    T.ok(/READY_MS = 6000, id = 0;/.test(sp) && !/var id = 0;/.test(sp), 'sim-pool.js: job ids count on over the runs');
  });
})();
