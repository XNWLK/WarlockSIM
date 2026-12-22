// Round 333 tests — the raids' loot (Wowhead Forever, 2026-12-10; user: "do the engine work") [A150]:
//  1. Spell power against one kind of enemy from gear other than trinkets and from set bonuses (WL.ITEM_FX equip, WL.SET_FX
//     equipAt; WL.trinketEquipFx adds them): Eventide Blade 12, Footwraps of the Fallen Watch 19, Gharalis' Nightmare 23
//     (Undead), Demonheart Raiment (4) 21 (Demons), Scale of the Gods (2) 53 (Dragonkin); the trinket Old Gloomlurker Eye 35
//     (Elementals).
//  2. Demonheart Raiment (5): Life Tap + 20% mana at the same health cost (WL.SET_FX tapAt, WL.gearTapPct), added to Improved
//     Life Tap.
//  3. Procs: Soulrip Staff (ITEM_FX ppmCast, 82–114 Shadow, ×3 Undead), Prism of Duality (trinket, 123–185 Nature or Arcane
//     at random, ×3 Elves; boss type Elf). Both rates (2 a minute on cast time) are guesses.
//  4. The item list keeps them (gen-items: other gear with an effect, a set piece with one; "OLD" only in capitals).
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.gear.hitPct = 0; c.gear.pierce = 0;
    c.fight.durationVarPct = c.fight.durationVarSec = 0; c.options.includePetDamage = false;
    c.combat.levelResist.on = false; c.options.useCurseOfElements = false; c.options.activesPolicy = 'pull';
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = false; });
    Object.keys(c.debuffs).forEach(function (k) { c.debuffs[k].on = false; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = false; });
    if (f) f(c);
    return c;
  }
  function tb(rot, tal) { return { key: 't333', short: 't', name: 't', notes: '', talents: tal || {}, pet: null, sacrifice: null, oil: 'none', rotation: rot }; }
  function gbOf(slots) { var s = {}; Object.keys(slots).forEach(function (k) { s[k] = { id: slots[k] }; }); return { on: true, slots: s, manual: {}, enchants: {} }; }
  function cfgOf(slots, boss, f) { return det(function (c) { c.gearBuilder = gbOf(slots); c.fight.bossType = boss || ''; if (f) f(c); }); }
  var B = tb(['shadowBolt']);
  function sp(slots, boss) { return WL.computeStats(B, 'human', cfgOf(slots, boss)).sp; }
  var DH = { head: 280887, shoulder: 280882, chest: 280883, hands: 280888, legs: 280886, feet: 280889 };
  function dh(n) { var o = {}; Object.keys(DH).slice(0, n).forEach(function (k) { o[k] = DH[k]; }); return o; }

  T.run('round 333: the data [A150]', function () {
    T.group('round 333: the data');
    T.ok(WL.BOSS_TYPES.some(function (b) { return b.key === 'elf' && b.is === 'humanoid'; }), 'boss type Elf (a Humanoid)');
    var g = WL.TRINKET_FX[278419], p = WL.TRINKET_FX[278304] && WL.TRINKET_FX[278304].proc;
    T.ok(g && g.equip.sp === 35 && g.equip.vs.elemental === 1, 'Old Gloomlurker Eye: +35 against Elementals');
    T.ok(p && p.kind === 'dmg' && p.min === 123 && p.max === 185 && p.school.join() === 'nature,arcane' && p.vs.elf === 3 && p.ppm === 2.6 && p.minCast === 1.5, 'Prism of Duality: 123–185 Nature or Arcane, ×3 against Elves, 2.6 a minute on cast time (round 388; 2 before, a guess)');
    var s = WL.ITEM_FX[278229] && WL.ITEM_FX[278229].proc;
    T.ok(s && s.kind === 'ppmCast' && s.min === 82 && s.max === 114 && s.school === 'shadow' && s.vs.undead === 3 && s.icd === 1 && !s.mana, 'Soulrip Staff: 82–114 Shadow, ×3 against Undead, 1 s cooldown, the drained mana not counted');
    [[278221, 'mainHand', 12], [278254, 'feet', 19], [278504, 'neck', 23]].forEach(function (x) {
      var f = WL.ITEM_FX[x[0]]; T.ok(f && f.slot === x[1] && f.equip.sp === x[2] && f.equip.vs.undead === 1, f.name + ': +' + x[2] + ' against Undead (' + x[1] + ')');
    });
    var d = WL.SET_FX[2100], sg = WL.SET_FX[241];
    T.ok(d && d.pieces.join() === '273940,273941,273942,273943,280882,280883,280886,280887,280888,280889' && d.equipAt[4].sp === 21 && d.equipAt[4].vs.demon === 1 && d.tapAt[5] === 20, 'Demonheart Raiment (with the crafted four, round 338): (4) +21 against Demons, (5) Life Tap +20% mana');
    T.ok(sg && sg.pieces.join() === '278476,17064' && sg.equipAt[2].sp === 53 && sg.equipAt[2].vs.dragonkin === 1, 'Scale of the Gods: (2) +53 against Dragonkin');
    T.ok(WL.ITEM_HP5[278476] == null, 'Bark of the Scale: no HP5 since round 366 (its Wowhead Forever tooltip, 2026-12-18; rounds 333–365: 15)');
    T.group('round 333: the item list');
    [278419, 278476, 278504, 278304, 278229, 278221, 278254, 21582].forEach(function (id) { T.ok(!!WL.ITEMS[id], (WL.ITEMS[id] || { name: id }).name + ' is in the gear builder'); });
    // 2026-12-15 (round 361): Bark of the Scale is Hyjal Summit (Wowhead 2026-12-15 lists it from the Dreambound Cache, Nythus the
    // Dreambound's chest; item scan of round 360); Onyxia's Lair before, by guess
    T.ok(WL.ITEMS[278419].raid === 'Hyjal Summit' && WL.ITEMS[278504].raid === 'Hyjal Summit' && WL.ITEMS[278476].raid === 'Hyjal Summit', 'raids: Old Gloomlurker Eye, Gharalis\' Nightmare and Bark of the Scale Hyjal Summit (Bark of the Scale: Dreambound Cache, 2026-12-15; Onyxia\'s Lair before, by guess)');
    var pend = Object.keys(WL.ITEMS).filter(function (id) { return WL.ITEMS[id].raid === 'Pending'; });
    T.ok(WL.ITEMS[278304].raid === 'Hyjal Summit' && WL.ITEMS[278254].raid === 'Hyjal Summit' && pend.length >= 1 && pend.every(function (id) { return +id >= 278000 && +id < 280000 && WL.ITEMS[id].quality === 'epic' && !WL.ITEMS[id].src; }),
      'the raids\' loot whose raid is not known yet: raid "Pending" (' + pend.length + ' items; Prism of Duality and Footwraps of the Fallen Watch, known since the second scan of 2026-12-10, are Hyjal Summit)');
    T.ok(WL.ITEM_SETS[241] &&WL.ITEM_SETS[241].items.indexOf(278476) >= 0 && WL.ITEM_SETS[241].items.indexOf(17064) >= 0, 'Scale of the Gods lists both pieces');
    T.ok(WL.pickSchool(['nature', 'arcane'], 0.2) === 'nature' && WL.pickSchool(['nature', 'arcane'], 0.7) === 'arcane' && WL.pickSchool(['nature', 'arcane'], 0.999999) === 'arcane' && WL.pickSchool('fire', 0.5) === 'fire', 'pickSchool: half each');
    T.ok(WL.schoolName(['nature', 'arcane']) === 'Nature or Arcane' && WL.schoolName('shadow') === 'Shadow', 'schoolName');
    T.ok(/Undead/.test(WL.itemFxText(WL.ITEM_FX[278504])) && /Shadow damage/.test(WL.itemFxText(WL.ITEM_FX[278229])), 'the gear builder\'s text for an equip item and for the staff');
    var notes = WL.ITEM_SETS[2100].bonuses.map(function (b) { return WL.setBonusNote(2100, b); });
    T.ok(/Demon/.test(notes[2]) && notes[3] === '' && /Life Tap \+20%/.test(notes[4]), 'the set list says what the sim does with each Demonheart bonus: ' + notes.join(' | '));
  });

  T.run('round 333: spell power against a kind of enemy [A150]', function () {
    T.group('round 333: spell power against a kind of enemy');
    [[{ neck: 278504 }, 'undead', 23, "Gharalis' Nightmare"], [{ feet: 278254 }, 'undead', 19, 'Footwraps of the Fallen Watch'], [{ mainHand: 278221 }, 'undead', 12, 'Eventide Blade'],
      [{ trinket1: 278419 }, 'elemental', 35, 'Old Gloomlurker Eye'], [dh(4), 'demon', 21, 'Demonheart Raiment, 4 pieces'], [dh(6), 'satyr', 21, 'Demonheart Raiment, 6 pieces, a Satyr (a Demon)'],
      [{ trinket1: 278476, trinket2: 17064 }, 'dragonkin', 119, 'Scale of the Gods, both (round 366: 33 + 33 + the set\'s 53)'], [{ feet: 278976 }, 'humanoid', 30, 'Footpads of Final Judgment (round 362)']].forEach(function (x) {
      T.near(sp(x[0], x[1]) - sp(x[0], ''), x[2], 1e-9, x[3] + ': +' + x[2] + ' against ' + x[1] + ', nothing without a boss type');
      var other = x[1] === 'humanoid' ? 'demon' : 'elf';   // round 362: an Elf is a Humanoid (the Footpads count there)
      T.near(sp(x[0], other) - sp(x[0], ''), 0, 1e-9, x[3] + ': nothing against ' + (other === 'elf' ? 'an Elf' : 'a Demon'));
    });
    T.near(sp(dh(3), 'demon') - sp(dh(3), ''), 0, 1e-9, 'Demonheart Raiment, 3 pieces: nothing yet');
    T.near(sp({ trinket1: 17064 }, 'dragonkin') - sp({ trinket1: 17064 }, ''), 33, 1e-9, 'Shard of the Scale alone: its own +33 (round 366; no set bonus)');
    var c = cfgOf({ neck: 278504 }, 'undead', function (c) { c.gearBuilder.on = false; });
    T.near(WL.computeStats(B, 'human', c).sp - WL.computeStats(B, 'human', cfgOf({ neck: 278504 }, '', function (c) { c.gearBuilder.on = false; })).sp, 0, 1e-9, 'the gear builder off: nothing');
  });

  T.run('round 333: Demonheart Raiment (5) — Life Tap [A150]', function () {
    T.group('round 333: Life Tap +20% mana');
    T.ok(WL.gearTapPct(cfgOf(dh(5))) === 20 && WL.gearTapPct(cfgOf(dh(6))) === 20 && WL.gearTapPct(cfgOf(dh(4))) === 0, 'gearTapPct: 20 from 5 pieces, 0 with 4');
    function perTap(slots, tal) {
      var c = cfgOf(slots), b = tb(['shadowBolt'], tal), r = WL.simulateOnce(b, 'human', c, { seed: 3, duration: 300, log: false });
      return { per: r.manaFromTaps / r.lifeTaps, spi: WL.computeStats(b, 'human', c).spi, n: r.lifeTaps, hp: r };
    }
    var a = perTap(dh(5)), z = perTap(dh(4));
    T.ok(a.n > 3 && z.n > 3, 'Life Taps cast: ' + a.n + ' and ' + z.n);
    T.near(a.per, (WL.SPELLS.lifeTap.manaBase + a.spi) * 1.2, 1, '5 pieces: (' + WL.SPELLS.lifeTap.manaBase + ' + Spirit) × 1.2 a tap');
    T.near(z.per, WL.SPELLS.lifeTap.manaBase + z.spi, 1, '4 pieces: (' + WL.SPELLS.lifeTap.manaBase + ' + Spirit) a tap');
    var t = perTap(dh(5), { improvedLifeTap: 2 });
    T.near(t.per, (WL.SPELLS.lifeTap.manaBase + t.spi) * 1.4, 1, 'with Improved Life Tap 2/2: × 1.4 (added: 20% + 20%)');
  });

  T.run('round 333: Soulrip Staff and Prism of Duality [A150]', function () {
    T.group('round 333: the procs');
    function dmg(slots, boss, coe) {
      var c = cfgOf(slots, boss, function (c) { c.options.useCurseOfElements = !!coe; c.debuffs.coeOther.on = !!coe; }), r = WL.simulateOnce(tb(['shadowBolt']), 'human', c, { seed: 7, duration: 300, log: true });
      var k = 'trinket:' + (slots.mainHand || slots.trinket1), ev = r.log.filter(function (e) { return e.spell === k && e.type === 'hit'; });
      return { n: ev.length, sum: ev.reduce(function (a, e) { return a + e.dmg; }, 0), r: r };
    }
    var s0 = dmg({ mainHand: 278229 }, ''), s3 = dmg({ mainHand: 278229 }, 'undead');
    T.ok(s0.n > 3 && s0.n === s3.n, 'Soulrip Staff procs: ' + s0.n + ' in 300 s (2 a minute on cast time, 3 s Shadow Bolts: 10%) — the same with a boss type');
    T.near(s3.sum / s0.sum, 3, 0.01, 'Soulrip Staff: ×3 against Undead');
    T.near(s0.sum / s0.n, 98, 98 * 0.25, 'Soulrip Staff: about 98 a hit (82–114, crits ×1.5)');
    var p0 = dmg({ trinket1: 278304 }, ''), p3 = dmg({ trinket1: 278304 }, 'elf'), ph = dmg({ trinket1: 278304 }, 'humanoid');
    T.ok(p0.n > 3 && p0.n === p3.n, 'Prism of Duality procs: ' + p0.n + ' in 300 s');
    T.near(p3.sum / p0.sum, 3, 0.01, 'Prism of Duality: ×3 against an Elf');
    T.near(ph.sum / p0.sum, 1, 0.01, 'Prism of Duality: ×1 against any Humanoid');
    var pc = dmg({ trinket1: 278304 }, '', true);
    var m = (pc.sum / pc.n) / (p0.sum / p0.n);
    T.ok(m > 1.01 && m < 1.1, 'with Curse of the Elements only the Arcane half gains: × ' + m.toFixed(3) + ' a hit (all of them: × ' + (1 + WL.SPELLS.curseOfElements.dmgTakenPct / 100).toFixed(2) + ')');
  });
})();
