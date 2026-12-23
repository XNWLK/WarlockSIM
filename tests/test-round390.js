// Round 390 (user: "go through the entire thing and try to see if there's other mistakes?", "fix everything you find, even if the
// difference is small"): what a full check of the sim found.
(function () {
  if (!WL.pageDefaultConfig || !WL.cfgFor) return;
  var sheet = function (k) { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); };
  var conf = function (b, f) { var c = JSON.parse(JSON.stringify(WL.cfgFor(b, WL.pageDefaultConfig()))); if (f) f(c); return c; };
  function src(u) { try { var x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var dotsOnly = function (b) { b.rotation = ['corruption', 'baneOfAgony']; b.rules = []; b.groups = {}; delete b.timeline; return b; };

  T.run('round 390: Eureka! and Decimation add', function () {
    // The same fights (seed) with Eureka!'s damage on and off: its hits differ by (1 + group + Decimation + Eureka!) / (1 + group + Decimation).
    var b = sheet('demo_pact_succ_sb'), R = WL.RACES.gnome, cd = R.racials.filter(function (x) { return x.dmgPct && x.effect === 'cooldown'; })[0], c = conf(b, function (x) { x.fight.duration = 60; }); if (!cd || !cd.dmgPct) { T.warn('Eureka! not found', ''); return; }
    var st = WL.computeStats(b, 'gnome', c), tab = WL.buildSpellTable(b, st, c), g = tab.shadowBoltMax.op0, dec = WL.talentValue(b, 'decimation', 'dmgPct') / 100, e = cd.dmgPct / 100;
    var hits = function () { return WL.simulateOnce(b, 'gnome', c, { seed: 7, duration: 60, log: true }).log.filter(function (x) { return x.type === 'hit' && /^shadowBolt/.test(x.spell); }); };
    var on = hits(), was = cd.dmgPct; cd.dmgPct = 1e-9; var off; try { off = hits(); } finally { cd.dmgPct = was; }
    var want = (1 + g + dec + e) / (1 + g + dec), n = 0, bad = 0;
    T.eq(on.length, off.length, 'the same casts');
    on.forEach(function (h, i) { var q = h.dmg / off[i].dmg; if (Math.abs(q - 1) < 1e-6) return; n++; if (Math.abs(q - want) > 0.003) bad++; });
    T.ok(n > 0 && !bad, n + ' Shadow Bolts under Eureka!: each × ' + want.toFixed(4) + ' (× ' + ((1 + g + e) / (1 + g)).toFixed(4) + ' before)');
  });

  T.run('round 390: eight items with an effect of their own', function () {
    var need = { 10844: 'mainHand', 274647: 'mainHand', 273003: 'mainHand', 9492: 'head', 14134: 'back', 9397: 'back', 940: 'chest', 284042: 'mainHand' };
    T.ok(Object.keys(need).every(function (id) { return WL.ITEM_FX[id] && WL.ITEM_FX[id].slot === need[id]; }), 'all in WL.ITEM_FX, in their slot');
    var run = function (id, f, key) { var b = dotsOnly(sheet(key || 'demo_pact_succ_sb')), c = conf(b, function (x) { x.gearBuilder.on = true; x.gearBuilder.slots[need[id]] = { id: +id }; if (need[id] === 'mainHand') { delete x.gearBuilder.slots.offHand; x.gearBuilder.enchants.mainHand = null; } x.fight.durationVarPct = 0; if (f) f(x); }); return WL.simulate(b, 'human', c, { iterations: 300 }); };
    var row = function (r, id) { return r.bySpell['trinket:' + id] || { dmg: 0, casts: 0, landed: 0 }; };
    var sd = row(run(273003), 273003);
    T.ok(sd.casts > 5 && sd.landed > 0 && sd.dmg / sd.landed > 7 && sd.dmg / sd.landed < 7 * 1.1 * 1.6, 'Searing Dagger: 7 Fire on every landed spell (' + sd.casts.toFixed(1) + ' a fight)');
    var sp = row(run(10844), 10844);
    T.ok(sp.landed > 0 && sp.dmg / sp.landed <= 112 * 1.1 + 1e-6 && sp.dmg / sp.landed > 80, 'Spire of Hakkar: a leech of at most 112 (× the curse), never a crit: ' + (sp.dmg / sp.landed).toFixed(1));
    var gf = row(run(9492), 9492);
    T.near(gf.casts, 1, 1e-9, 'Gigaflux Reactivator: used once in 3 minutes');
    T.eq(row(run(14134, function (x) { x.fight.distance = 20; }), 14134).casts || 0, 0, 'Cloak of Fire: nothing from 20 yd');
    T.ok(row(run(14134, function (x) { x.fight.distance = 5; }), 14134).casts === 2, 'and twice from 5 yd');
    T.ok(Object.keys(need).every(function (id) { var t = WL.itemFxText(WL.ITEM_FX[id], WL.pageDefaultConfig()); return t && !/undefined|NaN/.test(t); }), 'each has a readable text');
  });

  T.run('round 390: an item\'s hit takes the temporary crit', function () {
    var s = src('../engine/sim.js'); if (!s) return;
    T.eq((s.match(/R\.crit\(\) \* 100 < itemCrit\(ti\)/g) || []).length, 2, 'both item hits use itemCrit');
  });

  T.run('round 390: Rain of Fire\'s cast rolls Prism of Duality on each enemy', function () {
    var hits = function (tg, id) {
      var b = sheet('destro_incin_ds'); b.rotation = ['rainOfFire']; b.rules = []; b.groups = {}; delete b.timeline;
      var c = conf(b, function (x) { x.fight.targets = tg; x.gearBuilder.slots.trinket1 = { id: id }; delete x.gearBuilder.slots.trinket2; });
      var r = WL.simulate(b, 'human', c, { iterations: 1500 }); return (r.bySpell['trinket:' + id] || { casts: 0, landed: 0 }).landed;
    };
    var a = hits(1, 278304), z = hits(3, 278304);
    T.ok(a > 0 && z > a * 2, 'three enemies: ' + z.toFixed(2) + ' hits a fight, one: ' + a.toFixed(2) + ' (the same before)');
  });

  T.run('round 390: bombs and area trinkets hit every enemy', function () {
    var b = sheet('demo_pact_succ_sb'), get = function (tg) {
      var c = conf(b, function (x) { x.fight.targets = tg; x.professions.engineering = true; x.consumables.goblinSapper.on = true; x.gearBuilder.slots.trinket1 = { id: 21891 }; });
      var r = WL.simulate(b, 'orc', c, { iterations: 200 }); return [r.bySpell['item:goblinSapper'], r.bySpell['trinket:21891']];
    }, one = get(1), three = get(3);
    [0, 1].forEach(function (i) { T.ok(three[i].casts <= one[i].casts + 0.1 && three[i].landed > one[i].landed * 2.7, ['Goblin Sapper Charge', 'Shard of the Fallen Star'][i] + ': three enemies, three hits a use'); });
  });

  T.run('round 390: your temporary hit and crit reach the demon; Eureka! and Cataclysm add', function () {
    var b = sheet('demo_pact_fire'), pet = function (use, hit) {
      var c = conf(b, function (x) { x.gearBuilder.slots.trinket1 = { id: 13968 }; delete x.gearBuilder.slots.trinket2; if (hit != null) x.gear.hitPct = hit; x.options.trinketUse = { trinket1: 'ready' }; });
      var fx = WL.TRINKET_FX[13968], was = fx.use; fx.use = use; try { var r = WL.simulate(b, 'orc', c, { iterations: 150 }).bySpell['pet:firebolt']; return { crit: r.crits / r.hits, land: r.landed / r.casts }; } finally { fx.use = was; }
    };
    var none = pet({ kind: 'spi', spi: 0, duration: 999, cd: 999 }), crit = pet({ kind: 'crit', pct: 100, duration: 999, cd: 999 }), mark = pet({ kind: 'crit', pct: 100, target: true, duration: 999, cd: 999 });
    T.ok(crit.crit > 0.97 && none.crit < 0.5, 'a +100% crit trinket: Firebolt crits ' + (100 * crit.crit).toFixed(1) + '% (' + (100 * none.crit).toFixed(1) + '% without)');
    T.near(mark.crit, none.crit, 0.03, 'a mark for your own spells on the target: not the demon\'s');
    var low = pet({ kind: 'spi', spi: 0, duration: 999, cd: 999 }, 0), hit = pet({ kind: 'hit', pct: 12, duration: 999, cd: 999 }, 0);
    T.ok(hit.land - low.land > 0.08, 'a +12% hit trinket: Firebolt lands ' + (100 * hit.land).toFixed(1) + '% (' + (100 * low.land).toFixed(1) + '% without)');
    var tab = WL.buildSpellTable(b, WL.computeStats(b, 'gnome', conf(b)), conf(b)), s = src('../engine/sim.js');
    T.ok(tab.shadowBoltMax.costRed === WL.talentValue(b, 'cataclysm', 'costRedPct') / 100 || !tab.shadowBoltMax.costRed, 'the spell table keeps Cataclysm\'s share');
    if (s) T.ok(/return \(1 - red - pct \/ 100\) \/ \(1 - red\);/.test(s) && (s.match(/c \*= eurekaCost\(/g) || []).length === 2, 'Eureka! adds to it: 0.80, not 0.81');
  });

  T.run('round 390: a long value leaves its label room', function () {
    var s = src('../app/new/base.css');
    if (s) T.ok(/\n\.kv \{ display: grid; grid-template-columns: minmax\(0, 1fr\) fit-content\(55%\);/.test(s), 'the value column of a label / value list is capped');
    if (s) T.ok(/\.kv > span:nth-child\(even\) \{[^}]*white-space: normal/.test(s), '… and its values wrap');
  });

  T.run('round 390: the BiS measuring tools', function () {
    T.eq(WL.ITEM_SETS[345].size, 6, 'Champion\'s Threads: six pieces (its tooltip says 4, with a 6-piece bonus)');
    Object.keys(WL.ITEM_SETS).forEach(function (id) { var s = WL.ITEM_SETS[id]; if (s.bonuses.some(function (b) { return b.n > s.size; })) T.ok(false, s.name + ': a bonus above its size'); });
    var tk = src('../private/bis-page/trinkets.js'), al = src('../private/bis-page/alts-lib.js'); if (!tk || !al) return;     // local files
    T.ok(/z = DATA\[baseKey\(lv, len, b, boss, zone\)\]/.test(tk), 'Trinkets tab: the ideal number is against the empty slot in the same fight');
    T.ok(/if \(LIST === 'p1'\) return \{ w: DR\.weights\[k\]\.w/.test(al) && /pre-weights\.json/.test(al), 'the pre-raid alternatives are picked with weights of the pre-raid lists');
    T.ok(/WL\.schoolShares\(r\)/.test(al), 'its school shares are the sim\'s');
  });

  T.run('round 390: a demon out of mana acts again as soon as it has the mana', function () {
    var s = src('../engine/sim.js'); if (s) T.eq((s.match(/petWake\(\);/g) || []).length, 2, 'Life Tap (Demonic Energies) and Judgement of Wisdom wake it');
    var b = sheet('demo_pact_fire'), c = conf(b, function (x) { x.fight.duration = 300; });
    b.rotation = b.rotation.filter(function (k) { return k !== 'lifeTapPet'; });
    var ok = true; for (var i = 1; i <= 20; i++) { var r = WL.simulateOnce(b, 'orc', c, { seed: i }); if (!(r.petOomTime >= -1e-9 && r.petOomTime <= 300)) ok = false; }
    T.ok(ok, 'its time without mana stays within the fight');
  });

  T.run('round 390: a built-in build\'s code, random-suffix items', function () {
    WL.BUILDS.filter(function (b) { return !b.custom; }).forEach(function (b) {
      var d = WL.decodeBuild(WL.encodeBuild(b)), c = WL.pageDefaultConfig();
      T.eq(JSON.stringify(WL.cfgFor(d, c).gearBuilder.slots), JSON.stringify(WL.cfgFor(b, c).gearBuilder.slots), b.short + ': loaded from its code it wears the same list');
    });
    var name = 'Tearfall Bracers of Fiery Wrath', gb = { on: true, slots: { wrist: { custom: { id: 13409, name: name, slot: 'wrist', stats: { fireSp: 22 } } } }, enchants: {}, manual: {} };
    var back = WL.decodeGear(WL.encodeGear(gb)).slots.wrist;
    T.ok(back.custom && back.custom.name === name && back.custom.stats.fireSp === 22, 'a gear code keeps "of Fiery Wrath"');
    var same = WL.decodeGear(WL.encodeGear({ on: true, slots: { wrist: { id: 13409 } }, enchants: {}, manual: {} })).slots.wrist;
    T.ok(same.id === 13409 && !same.custom, 'the listed roll stays the listed item');
    var fix = src('../tools/gen-items.js');
    if (fix) { var ids = []; fix.replace(/^\s*(\d+): \{[^\n]*why: 'random suffix/gm, function (m, id) { ids.push(+id); }); T.eq(ids.sort(function (a, b) { return a - b; }).join(), WL.SUFFIX_ITEMS.slice().sort(function (a, b) { return a - b; }).join(), 'WL.SUFFIX_ITEMS = the items the list keeps as one roll'); }
  });

  T.run('round 390: estimates count an area\'s Spell Pierce and MP5, and each build\'s enchant worth', function () {
    var c = WL.pageDefaultConfig(), f = WL.pageDefaultConfig(); c.fight.zone = ''; f.fight.zone = 'forest';
    T.eq((WL.itemValueStats(21565, WL.ITEMS[21565].stats, f).pierce || 0) - (WL.itemValueStats(21565, WL.ITEMS[21565].stats, c).pierce || 0), 7, 'Rune of Perfection in a Forest area: 7 more Spell Pierce');
    T.eq(WL.itemValueStats(279892, {}, f).mp5, 4, 'Wisdom of Ursol: 4 MP5');
    var gb = { on: true, slots: {}, enchants: {}, manual: {} }, W = { sp: 1, pierce: 1 };
    var sw = WL.gearSwapDiff(gb, WL.gearSwapAfter(gb, 'trinket1', { id: 21565 }), f);
    T.eq(WL.gearSwapValueStats(sw, W, f).pierce, 10, 'Compare: 3 + 7');
    T.eq(sw.delta.pierce, 3, 'the change shown stays the sheet\'s');
    T.ok(WL.enchantAbout(8217, sheet('wrack_ds')) < 5 && WL.enchantAbout(8217, sheet('demo_pact_succ_sb')) > 15, 'Revelation: next to nothing on Wrack DS');
    T.eq(WL.enchantAbout(8217, { gearOf: 'wrack_ds' }), WL.enchantAbout(8217, sheet('wrack_ds')), 'a copy: as its base build');
    T.eq(WL.enchantAbout(8217, null), WL.ENCHANT_FX[8217].about, 'any other build: the common number');
  });

  T.run('round 390: estimates of the page', function () {
    var c = WL.pageDefaultConfig(), b = sheet('demo_pact_succ_sb'), c0 = conf(b);
    var sh = WL.schoolShares({ bySpell: { shadowBolt: { dmg: 80, casts: 10 }, immolate: { dmg: 20, casts: 4 }, 'pet:melee': { dmg: 900, casts: 50 } } });
    T.ok(Math.abs(sh.shadow - 0.8) < 1e-9 && Math.abs(sh.fire - 0.2) < 1e-9, 'school shares: of your own Shadow and Fire damage, the demon\'s left out');
    T.eq(WL.ownCasts({ bySpell: { shadowBolt: { casts: 10 }, 'x2:corruption': { casts: 3 }, 'pet:melee': { casts: 50 }, 'trinket:17780': { casts: 2 }, 'item:sapper': { casts: 1 }, touchOfTheGrave: { casts: 5 } } }), 13, 'casts a minute: target 2 counts, procs and items do not');
    var st = WL.computeStats(b, 'orc', c0), room = c0.combat.maxHitPct - st.hitPctUncapped, W = { hitPct: 5, pierce: 1, sp: 1 }, who = { build: b, race: 'orc' };
    T.near(WL.gearSwapValueStats({ delta: { hitPct: room + 3 } }, W, c0, who).hitPct, room, 0.011, 'Compare: hit only up to the cap');
    var over = JSON.parse(JSON.stringify(c0)); over.gear.hitPct += room + 1;
    var lost = WL.gearSwapValueStats({ delta: { hitPct: -4 } }, { hitPct: 0, sp: 1 }, over, who);
    T.ok(Math.abs(lost.hitPct + 3) < 0.011 && lost.hitUnknown, 'from 1% over the cap, −4% is −3%, and a weight of 0 cannot price it');
    T.near(WL.pierceEquiv(c0, 7, 20), 20, 1e-6, 'Spell Pierce: +20 is 20 points of the weight');
    T.ok(WL.pierceEquiv(c0, 7, -3) < -5, '7 → 4 costs more than 3 points (under the 1% cut nothing is left)');
    T.eq(WL.pierceEquiv(c0, 0, 5), 0, '0 → 5: nothing');
    var di = sheet('destro_incin_ds'), dc = conf(di), g5 = dc.gearBuilder, g4 = WL.gearSwapAfter(g5, 'feet', { id: 19684 });
    if (WL.gearTapPct(dc) > 0) T.ok(WL.gearFxWorth(g5, dc, di) - WL.gearFxWorth(g4, dc, di) > 15, 'breaking Demonheart\'s 5 pieces costs an Incinerate build its Life Tap mana in the estimate too');
  });

  T.run('round 390: the item data', function () {
    var I = WL.ITEMS;
    T.ok(I[862] && I[862].unique, 'plain "Unique-Equipped" counts (Runed Ring)');
    T.ok(!Object.keys(I).some(function (id) { return /^\[TMP\]/.test(I[id].name); }), 'no [TMP] items');
  });

  T.run('round 390: the page (source)', function () {
    var a = src('../app/app.js'); if (!a) return;
    T.ok(/if \(!force && k === preBisShown && preBisShownMode === cfg\.gearMode && preBisHeld\(\)\) return;/.test(a), 'the gear builder refreshes a list it does not really hold');
    T.ok(/if \(own && own\.gearOf && G\[own\.gearOf\]\) return own\.gearOf;/.test(a), 'a copy shows its base build\'s list');
    T.ok(/if \(k === 'int'\) c\.gear\.critPct = /.test(a), 'the Intellect chart moves the crit too');
  });
})();
