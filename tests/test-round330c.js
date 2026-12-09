// Round 330 tests (user: "implement the talents that haven't been implemented yet" → "do all"): Demon Armor and Demonic Aegis.
// Your own Demon Armor (Wowhead Forever 11735: 570 armor, 15 Shadow resistance, 15 health per 5 s) is up all fight while
// Fight & pets → Demon Armor (fight.demonArmor, default on) is on; Demonic Aegis multiplies it by 1.15 / 1.30. Only its HP5
// counts: it ticks in combat like an item's (0.404 × HP5 every 2.02 s, WL.healthRegenTick). [A141]
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.fight.durationVarPct = c.fight.durationVarSec = 0; c.fight.healAmount = 0;
    if (f) f(c);
    return c;
  }
  function build(k) { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); }
  function aegis(b, n) { var x = JSON.parse(JSON.stringify(b)); if (n) x.talents.demonicAegis = n; else delete x.talents.demonicAegis; return x; }
  var DS = build('destro_incin_ds'), FIRE = build('demo_pact_fire');

  T.run('round 330: Demon Armor and Demonic Aegis', function () {
    T.group('round 330: the data (Wowhead Forever 11735; Demonic Aegis tooltip)');
    var D = WL.DEMON_ARMOR;
    T.ok(D && D.id === 11735 && D.armor === 570 && D.shadowRes === 15 && D.hp5 === 15 && D.mana === 1580 && D.durationS === 1800, 'Demon Armor (level 60): 570 armor, 15 Shadow resistance, 15 HP5, 1,580 mana, 30 min', JSON.stringify(D));
    T.ok(/armor by 570, Shadow resistance by 15 and increases health regeneration by 15 health per 5 sec/.test(D.text), 'its tooltip text holds the three values');
    var t = WL.TALENT_BY_KEY.demonicAegis;
    T.eq(JSON.stringify(t.v.effectPct), '[15,30]', 'Demonic Aegis: +15 / 30%');
    T.ok(/by 15%/.test(WL.TALENT_TEXT.demonicAegis[0]) && /by 30%/.test(WL.TALENT_TEXT.demonicAegis[1]), '… as its rank tooltips say');
    T.eq(WL.DEFAULT_CONFIG.fight.demonArmor, true, 'on by default (Warlocks keep it up)');
    if (WL.pageDefaultConfig) T.eq(WL.pageDefaultConfig().fight.demonArmor, true, 'on in the page\'s default settings too');

    T.group('round 330: WL.demonArmorOf');
    var c = det(), d0 = WL.demonArmorOf(c, aegis(DS, 0)), d1 = WL.demonArmorOf(c, aegis(DS, 1)), d2 = WL.demonArmorOf(c, DS);
    T.ok(d0.mult === 1 && d0.aegis === 0 && d0.hp5 === 15 && d0.armor === 570 && d0.shadowRes === 15, 'no Demonic Aegis: 15 HP5, 570 armor, 15 Shadow resistance');
    T.ok(Math.abs(d1.mult - 1.15) < 1e-12 && Math.abs(d1.hp5 - 17.25) < 1e-9 && Math.abs(d1.armor - 655.5) < 1e-9 && Math.abs(d1.shadowRes - 17.25) < 1e-9, 'Demonic Aegis 1/2: × 1.15 = 17.25 HP5, 655.5 armor, 17.25 Shadow resistance');
    T.ok(Math.abs(d2.mult - 1.3) < 1e-12 && d2.aegis === 2 && Math.abs(d2.hp5 - 19.5) < 1e-9 && Math.abs(d2.armor - 741) < 1e-9 && Math.abs(d2.shadowRes - 19.5) < 1e-9, 'Demonic Aegis 2/2: × 1.30 = 19.5 HP5, 741 armor, 19.5 Shadow resistance');
    T.eq(WL.demonArmorOf(det(function (x) { x.fight.demonArmor = false; }), DS), null, 'fight.demonArmor false: none');
    T.eq(WL.demonArmorOf(c, null).hp5, 15, 'no build: no talent, 15 HP5');

    T.group('round 330: health regeneration ticks');
    var st = WL.computeStats(DS, 'human', c), rt = WL.healthRegenTick(c, 'human', st, DS);
    T.ok(rt && rt.hp5 === 0 && Math.abs(rt.da - 19.5) < 1e-9 && Math.abs(rt.amt - 19.5 * 0.404) < 1e-9, 'a Human, no items with HP5, Demonic Aegis 2/2: 7.878 a tick (0.404 × 19.5)', JSON.stringify(rt));
    T.near(WL.healthRegenTick(c, 'human', st, aegis(DS, 0)).amt, 15 * 0.404, 1e-9, 'without the talent: 6.06 a tick');
    T.eq(WL.healthRegenTick(det(function (x) { x.fight.demonArmor = false; }), 'human', st, DS), null, 'Demon Armor off, no HP5: nothing regenerates (as before round 330)');
    var tr = WL.healthRegenTick(c, 'troll', WL.computeStats(DS, 'troll', c), DS), tr0 = WL.healthRegenTick(det(function (x) { x.fight.demonArmor = false; }), 'troll', WL.computeStats(DS, 'troll', c), DS);
    T.near(tr.amt - tr0.amt, 19.5 * 0.404, 1e-9, 'a Troll: its share and Demon Armor add up');
    var g = det(function (x) { x.gearBuilder = { on: true, slots: { mainHand: { id: 18353 } }, manual: {}, enchants: {} }; });
    T.near(WL.healthRegenTick(g, 'human', st, DS).amt, (18 + 19.5) * 0.404, 1e-9, 'with Stoneflower Staff (18 HP5): (18 + 19.5) × 0.404');

    T.group('round 330: in a fight with no healing (Incinerate DS, Human, 180 s)');
    function run(b, cfg, seed) { return WL.simulateOnce(b, 'human', cfg, { seed: seed || 5, duration: 180, log: true }); }
    var off = run(DS, det(function (x) { x.fight.demonArmor = false; })), on0 = run(aegis(DS, 0), det()), on2 = run(DS, det());
    T.eq(off.health.regen, 0, 'Demon Armor off: no regeneration');
    var N = Math.floor((180 + 1e-9) / 2.02);
    T.ok(on2.health.regen > 0 && on2.health.regen <= N * 19.5 * 0.404 + 1e-6, 'on, Demonic Aegis 2/2: ' + on2.health.regen.toFixed(1) + ' health regenerated (at most ' + N + ' ticks of 7.878)');
    T.ok(on0.health.regen > 0 && on0.health.regen <= N * 15 * 0.404 + 1e-6, 'on, no Demonic Aegis: ' + on0.health.regen.toFixed(1) + ' (at most ' + N + ' ticks of 6.06)');
    T.ok(on2.health.regen > on0.health.regen, 'Demonic Aegis regenerates more');
    T.ok(on2.health.blocked <= off.health.blocked + 1e-9, 'waiting for health to Life Tap: ' + on2.health.blocked.toFixed(1) + ' s with it, ' + off.health.blocked.toFixed(1) + ' s without');
    var hs = WL.simulate(DS, 'human', det(function (x) { x.fight.iterations = 10; }));
    T.ok(hs.health.demonArmor && Math.abs(hs.health.demonArmor.hp5 - 19.5) < 1e-9 && hs.health.regenAvg > 0, 'the summary lists it (health.demonArmor: 19.5 HP5) and its regeneration');
    T.eq(WL.simulate(DS, 'human', det(function (x) { x.fight.iterations = 2; x.fight.demonArmor = false; })).health.demonArmor, null, '… null when it is off');

    T.group('round 330: no damage of its own');
    var fOn = WL.simulateOnce(FIRE, 'human', det(function (x) { x.fight.healAmount = 1000; }), { seed: 9, duration: 180 }), fOff = WL.simulateOnce(FIRE, 'human', det(function (x) { x.fight.healAmount = 1000; x.fight.demonArmor = false; }), { seed: 9, duration: 180 });
    T.ok(fOn.health.regen > 0 && fOff.health.regen === 0, 'Fire Demo with healing on: it regenerates (' + fOn.health.regen.toFixed(0) + ')');
    T.near(fOn.dps, fOff.dps, 1e-9, 'Fire Demo with the default healing: the same fight, the same DPS (' + fOn.dps.toFixed(2) + ')');
    var sOn = WL.computeStats(DS, 'human', det()), sOff = WL.computeStats(DS, 'human', det(function (x) { x.fight.demonArmor = false; }));
    T.ok(['sp', 'critPct', 'hitPct', 'maxHealth', 'maxMana', 'spi', 'mp5'].every(function (k) { return sOn[k] === sOff[k]; }), 'your stats do not change (armor and Shadow resistance do nothing)');

    T.group('round 330: settings codes and share links');
    var snap = WL.settingsSnapshot(det(function (x) { x.fight.demonArmor = false; }));
    T.eq(snap.fight.demonArmor, false, 'the snapshot carries it');
    var c2 = det(); WL.applySettings(c2, snap); T.eq(c2.fight.demonArmor, false, 'a code with it off: off');
    var old = WL.settingsSnapshot(det()); delete old.fight.demonArmor;
    var c3 = det(function (x) { x.fight.demonArmor = false; }); WL.applySettings(c3, old);
    T.eq(c3.fight.demonArmor, true, 'a code from before Demon Armor: on (the default), not what the page had');
    var cd = WL.decodeSettings(WL.encodeSettings(det(function (x) { x.fight.demonArmor = false; })));
    T.eq(cd.fight.demonArmor, false, 'through a settings code');
    if (WL.settingsDiff && WL.pageDefaultConfig) {
      var pd = WL.pageDefaultConfig(), dOn = WL.settingsDiff(WL.settingsSnapshot(pd));
      T.ok(!dOn.fight || !('demonArmor' in dOn.fight), 'a share link of the default settings does not carry it');
      pd.fight.demonArmor = false;
      var dOff = WL.settingsDiff(WL.settingsSnapshot(pd));
      T.eq(dOff.fight && dOff.fight.demonArmor, false, 'switched off, a share link carries it');
      T.eq(WL.settingsMerge(dOff).fight.demonArmor, false, '… and brings it back');
    }

    T.group('round 330: show the maths, APL import');
    var ex = WL.explainSpell(DS, 'human', det(), 'lifeTap');
    T.ok(ex && Math.abs(ex.values.demonArmorHp5 - 19.5) < 1e-9 && Math.abs(ex.values.demonArmorTick - 7.878) < 1e-9 && ex.notes.some(function (n) { return /Demon Armor/.test(n) && /Demonic Aegis/.test(n); }), 'Life Tap\'s explanation: Demon Armor gives 19.5 HP5 back (7.878 a tick)');
    var ex0 = WL.explainSpell(DS, 'human', det(function (x) { x.fight.demonArmor = false; }), 'lifeTap');
    T.ok(ex0 && ex0.values.demonArmorHp5 === undefined && !ex0.notes.some(function (n) { return /Demon Armor/.test(n); }), '… nothing about it when it is off');
    if (WL.aplImport) {
      var im = WL.aplImport(JSON.stringify({ priorityList: [{ action: { castSpell: { spellId: { spellId: 11735 } } } }, { action: { castSpell: { spellId: { spellId: 11661 } } } }] }));
      T.ok(im.warnings.some(function (w) { return /Demon Armor is a Fight & pets setting here/.test(w); }), 'an imported Demon Armor row: "a Fight & pets setting here"', im.warnings.join(' | '));
    }
  });
})();
