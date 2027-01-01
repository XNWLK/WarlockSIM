// Round 366 tests (2026-12-18, Xn: "wild god's blessing (item 291869) and bark of the scale (278476) are missing in the trinkets.
// maybe more are missing? check. they should be pretty good in their ideal situations"). Wowhead Forever's trinket tooltips read
// again on 2026-12-18:
//  * Wild God's Blessing 291869 (Hyjal Summit, Valdrus Blackthorne): +53 spell power against Beasts — in the item list now
//    (rounds 333–365 it had no stat the sim used and was left out).
//  * Bark of the Scale 278476 (Hyjal Summit) and Shard of the Scale 17064 (Onyxia): each +33 against Dragonkin now; Bark no longer
//    restores 15 health per 5 sec (WL.ITEM_HP5). Both worn: + Scale of the Gods (2), 53 → 119 against Dragonkin.
//  * Draconic Infused Emblem 22268: Unique-Equipped now (oneBuff stays, harmless).
//  * Left Tusk of Umbrinoth 278990 (new, Barrow Deeps, Umbrinoth by its name): 1.1% spell hit; 368–416 Shadowflame against Demons
//    only, 2 procs a minute on cast time assumed (Prism of Duality's rule).
//  * The BiS page's Trinkets tabs (private/bis-page, local only): a pair row "Bark of the Scale + Shard of the Scale" with both
//    trinket slots filled (trinkets-lib PAIRS, id −241), so the set bonus shows.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var WGB = 291869, BARK = 278476, SHARD = 17064, EMB = 22268, TUSK = 278990, PAIR = -241;
  function gb(ids) { var g = { on: true, slots: {}, enchants: {}, manual: {} }; ids.forEach(function (id, i) { g.slots['trinket' + (i + 1)] = { id: id }; }); return g; }
  function eqSp(ids, boss) { return WL.trinketEquipFx({ gearBuilder: gb(ids), fight: { bossType: boss } }).reduce(function (a, x) { return a + x.sp; }, 0); }

  T.run('Round 366: the trinkets Wowhead changed or added (data/trinkets.js, data/item-db.js)', function () {
    T.group('Round 366: data/trinkets.js');
    var F = WL.TRINKET_FX;
    T.ok(F[WGB] && F[WGB].equip.sp === 53 && F[WGB].equip.vs.beast === 1 && !F[WGB].proc && !F[WGB].use, "Wild God's Blessing: equip +53 against Beasts");
    T.ok(F[BARK] && F[BARK].equip.sp === 33 && F[BARK].equip.vs.dragonkin === 1, 'Bark of the Scale: equip +33 against Dragonkin');
    T.ok(F[SHARD] && F[SHARD].equip.sp === 33 && F[SHARD].equip.vs.dragonkin === 1, 'Shard of the Scale: equip +33 against Dragonkin');
    var p = F[TUSK] && F[TUSK].proc;
    T.ok(!!p && p.kind === 'dmg' && p.min === 368 && p.max === 416 && p.ppm === 2.15 && p.minCast === 1.5 && p.icd === 0.1, 'Left Tusk of Umbrinoth: 368–416, 2.15 a minute (round 406; 2.6 before) on cast time (at least 1.5 s), 100 ms cooldown');
    T.ok(!!p && p.school === 'shadowflame' && p.sacBonus === true && p.vs.demon === 1 && p.onlyVs === true && p.onCurse === true && p.perTarget === true, 'Left Tusk: Shadowflame (both at once, round 402), Demons only, curses roll it, once per enemy');
    T.ok(WL.ITEM_HP5[BARK] == null, 'Bark of the Scale: no health per 5 sec any more (WL.ITEM_HP5)');
    T.ok(F[EMB].proc.oneBuff === true, 'Draconic Infused Emblem keeps oneBuff (harmless now that it is Unique-Equipped)');

    T.group('Round 366: what the fight gets');
    T.eq(eqSp([WGB], 'beast'), 53, "Wild God's Blessing vs a Beast: +53"); T.eq(eqSp([WGB], 'dinosaur'), 53, '… a Dinosaur is a Beast'); T.eq(eqSp([WGB], ''), 0, '… nothing without a boss type'); T.eq(eqSp([WGB], 'dragonkin'), 0, '… nothing vs Dragonkin');
    T.eq(eqSp([BARK], 'dragonkin'), 33, 'Bark alone vs Dragonkin: +33'); T.eq(eqSp([SHARD], 'dragonkin'), 33, 'Shard alone vs Dragonkin: +33');
    T.eq(eqSp([BARK, SHARD], 'dragonkin'), 119, 'both vs Dragonkin: 33 + 33 + Scale of the Gods (2) 53 = 119'); T.eq(eqSp([BARK, SHARD], ''), 0, 'both, no boss type: nothing');
    T.ok(WL.fxOn({ fight: { bossType: 'demon' } }, p) && WL.fxOn({ fight: { bossType: 'satyr' } }, p) && !WL.fxOn({ fight: { bossType: '' } }, p) && !WL.fxOn({ fight: { bossType: 'undead' } }, p), 'Left Tusk counts against Demons (a Satyr too), nowhere else');
    T.near(WL.procChancePct(p, null, 3), 10.75, 1e-9, 'Left Tusk: 10.75% on a 3 s cast'); T.near(WL.procChancePct(p, null, 0), 5.375, 1e-9, '… 5.375% on an instant');
    var b = WL.BUILDS.filter(function (x) { return x.key === 'demo_pact_succ_sb'; })[0];
    if (b) {
      var fight = function (boss) { var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); c.fight.iterations = 40; c.fight.seed = 366; c.fight.bossType = boss; c.gearBuilder = gb([TUSK]); return WL.simulate(b, 'orc', c, { log: false }); };
      var dm = fight('demon'), un = fight('undead');
      T.ok(dm.bySpell && dm.bySpell['trinket:' + TUSK] && !(un.bySpell || {})['trinket:' + TUSK], 'a fight against a Demon has Left Tusk hits, one against Undead none');
      T.ok(dm.dps > un.dps, 'against a Demon it adds DPS (' + dm.dps.toFixed(1) + ' vs ' + un.dps.toFixed(1) + ' against Undead, 40 fights)');
    }

    T.group('Round 366: data/item-db.js and the tooltips');
    var I = WL.ITEMS;
    T.ok(I[EMB] && I[EMB].unique === true, 'Draconic Infused Emblem: Unique-Equipped (two cannot be worn)');
    T.ok(I[TUSK] && I[TUSK].slot === 'trinket' && I[TUSK].quality === 'epic' && I[TUSK].ilvl === 72 && I[TUSK].req === 60 && I[TUSK].stats.hitPct === 1.1 && Object.keys(I[TUSK].stats).length === 1, 'Left Tusk of Umbrinoth: epic trinket, item level 72, 1.1% hit');
    T.ok(I[TUSK] && I[TUSK].from === 'Drop: Umbrinoth' && I[TUSK].raid === 'Barrow Deeps' && I[TUSK].uniqueCat === 'Tusk of Umbrinoth' && I[TUSK].uniqueMax === 1, 'Left Tusk: Umbrinoth (Barrow Deeps; by its name, not confirmed), Unique-Equipped: Tusk of Umbrinoth (1)');
    T.ok(I[WGB] && I[WGB].slot === 'trinket' && !Object.keys(I[WGB].stats).length && I[WGB].from === 'Drop: Valdrus Blackthorne' && I[WGB].raid === 'Hyjal Summit' && I[WGB].uniqueCat === 'Gift of the Wild Gods', "Wild God's Blessing: in the item list, no stats, Valdrus Blackthorne (Hyjal Summit)");
    T.ok(I[BARK] && !Object.keys(I[BARK].stats).length && I[SHARD] && I[SHARD].stats.mp5 === 8, 'Bark: no stats; Shard: its 8 MP5');
    T.ok(!I[280573], 'the Right Tusk (its melee twin) is not in the list');
    if (WL.ITEM_TIPS) {
      var tx = function (id) { return String(WL.ITEM_TIPS[id] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); };
      T.ok(!/health per 5 sec/.test(tx(BARK)) && /Increases damage done to Dragonkin by magical spells and effects by up to 33\./.test(tx(BARK)), 'Bark of the Scale tooltip: +33 vs Dragonkin, no health per 5 sec');
      T.ok(/Increases damage done to Dragonkin by magical spells and effects by up to 33\./.test(tx(SHARD)) && /Restores \+8 mana per 5 sec/.test(tx(SHARD)), 'Shard of the Scale tooltip: +33 vs Dragonkin and its 8 MP5');
      T.ok(/Unique-Equipped/.test(tx(EMB)), 'Draconic Infused Emblem tooltip: Unique-Equipped');
      T.ok(/Improves your chance to hit by 1\.1%/.test(tx(TUSK)) && /Harmful spell casts against Demons have a chance to deal 368 to 416 Shadowflame damage/.test(tx(TUSK)), 'Left Tusk tooltip');
      T.ok(/Increases damage done to Beasts by magical spells and effects by up to 53\./.test(tx(WGB)), "Wild God's Blessing tooltip");
    }
  });

  T.run('Round 366: the pair row of the Trinkets tabs (BiS page)', function () {
    T.group('Round 366: trinkets-lib.js, trinkets.js, data.js, template.html (private/bis-page, local only)');
    var P = '../private/bis-page/', lib = src(P + 'trinkets-lib.js'), run = src(P + 'trinkets.js'), dt = src(P + 'data.js'), tp = src(P + 'template.html'), nt = src(P + 'notes.js');
    if (!lib || !run || !dt || !tp) { T.warn('private/bis-page not readable here'); return; }
    var mod = { exports: {} }; new Function('module', lib)(mod);
    var L = mod.exports(WL), pool = L.pool(), byId = {}; pool.forEach(function (r) { byId[r.id] = r; });
    var pr = L.PAIRS[PAIR];
    T.ok(!!pr && pr.set === 241 && pr.ids.join() === BARK + ',' + SHARD && pr.name === 'Bark of the Scale + Shard of the Scale', 'PAIRS: Scale of the Gods = Bark of the Scale + Shard of the Scale, id −241');
    T.eq(Object.keys(L.PAIRS).length, 1, 'the only set of two trinkets with a bonus at 2 pieces today');
    T.ok(byId[PAIR] && byId[PAIR].pair === pr && byId[BARK] && byId[SHARD] && byId[WGB] && byId[TUSK] && byId[EMB], 'the pool has the pair row, both pieces alone, Wild God\'s Blessing, Left Tusk and the Emblem');
    var s = L.settings(PAIR), m = L.meta(byId[PAIR]);
    T.ok(s.length === 1 && s[0].label === 'vs Dragonkin' && s[0].boss === 'dragonkin', 'the pair\'s ideal: vs Dragonkin');
    T.ok(m.pair.join() === BARK + ',' + SHARD && m.set === 'Scale of the Gods' && m.cond === 'vs Dragonkin' && /Scale of the Gods \(2\)/.test(m.note) && !m.only, 'its page data: both ids, the set, its condition, a note; not "only" (Shard\'s MP5 counts anywhere)');
    T.ok(L.signature(PAIR) === 'pair#241' && !byId[PAIR].sameAs, 'its own signature: measured on its own');
    T.ok(L.settings(WGB)[0].label === 'vs Beast' && L.onlyIdeal(WGB) && L.settings(TUSK)[0].label === 'vs Demon' && !L.onlyIdeal(TUSK) && L.onlyIdeal(BARK), "Wild God's Blessing only vs Beast; Left Tusk vs Demon (its hit counts anywhere); Bark only vs Dragonkin");
    T.ok(/2\.15 procs a minute on cast time/.test(L.meta(byId[TUSK]).note || ''), 'Left Tusk\'s row says where its rate is from');
    T.ok(/else if \(T\.pairOf\(id\)\) \{ const p = T\.pairOf\(id\); gb\.slots\.trinket1 = \{ id: p\.ids\[0\] \}; gb\.slots\.trinket2 = \{ id: p\.ids\[1\] \}; \}/.test(run), 'trinkets.js: a pair wears both trinket slots');
    T.ok(/const pr = TL\.pairOf\(id\);/.test(dt) && /m\.pair = pr\.ids\.slice\(\)/.test(dt), 'data.js: a pair row\'s two items and both sources');
    T.ok(/pr = m\.pair \|\| null/.test(tp) && /<span class="tag pair"/.test(tp) && /\.tag\.pair \{/.test(tp) && /class="tkpair"/.test(tp), 'template.html: two icons, two names and a "Pair" tag');
    var cd = nt && /CHANGES: \{ date: '(\d{4}-\d\d-\d\d)'/.exec(nt);   // round 371: a later update moves the date on (2026-12-19)
    if (nt) T.ok(!!cd && cd[1] >= '2026-12-18', 'notes.js CHANGES: dated 2026-12-18 or later', cd && cd[1]);

    T.group('Round 366: trinkets.json / trinkets-p1.json');
    [['trinkets.json', 'pre-raid'], ['trinkets-p1.json', 'Phase 1']].forEach(function (f) {
      var t = src(P + f[0]); if (!t) { T.warn(f[0] + ' not measured yet'); return; }
      var J = JSON.parse(t), M = J.combos[J.main];
      T.ok(J.trinkets[PAIR] && J.trinkets[PAIR].pair.join() === BARK + ',' + SHARD && J.trinkets[WGB] && J.trinkets[TUSK], f[1] + ': the pair row, Wild God\'s Blessing and Left Tusk are in ' + f[0]);
      Object.keys(M.builds).forEach(function (k) {
        var rows = M.builds[k].rows, row = function (id) { return rows.filter(function (r) { return r.id === id; })[0]; }, x = row(PAIR), w = row(WGB), tk = row(TUSK);
        T.ok(x && x.ideal.label === 'vs Dragonkin' && x.ideal.dps > x.gen.dps + 2 * Math.hypot(x.ideal.se, x.gen.se), f[1] + ' ' + k + ': the pair vs Dragonkin ' + (x ? x.ideal.dps + ' ± ' + x.ideal.se + ' (generic ' + x.gen.dps + ')' : 'missing'));
        T.ok(w && w.zero && w.ideal.label === 'vs Beast' && w.ideal.dps > 0, f[1] + ' ' + k + ": Wild God's Blessing: nothing generic, " + (w ? w.ideal.dps : '?') + ' vs Beast');
        T.ok(tk && tk.ideal.label === 'vs Demon' && tk.ideal.dps > tk.gen.dps, f[1] + ' ' + k + ': Left Tusk: ' + (tk ? tk.gen.dps + ' generic, ' + tk.ideal.dps + ' vs Demon' : 'missing'));
      });
    });
  });
})();
