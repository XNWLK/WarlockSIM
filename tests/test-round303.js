// Round 303 tests — what an official armory sheet (a level 60 Gnome, Fel Vitality 3/3, Demonic Embrace 5/5) showed (user: "Fix
// Dreadmist 3-piece, Fel Vitality and Expansive Mind multiplied, Gnome crit from Intellect, and check Spirit regeneration").
//  * Dreadmist (3) = 18 spell power; maximum mana × Fel Vitality × Expansive Mind; a race's Intellect offset gives crit.
//  * Spirit regeneration is unchanged (8 + Spirit / 4 per 2 s); the sheet's 133 was open [A55]; closed in round 306 (user, 2026-11-30: "use default values from classic").
(function () {
  var NOPCT = { key: 'r303', short: 'x', name: 'x', talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: [] };
  function cfg(gear, buffs) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); c.gearMode = null; c.gearBuilder = { on: false, slots: {}, enchants: {}, manual: {} };
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = (buffs || []).indexOf(k) >= 0; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = false; });
    Object.keys(gear || {}).forEach(function (k) { c.gear[k] = gear[k]; });
    return c;
  }
  function build(t) { var b = JSON.parse(JSON.stringify(NOPCT)); b.talents = t; return b; }
  function st(race, c, t) { return WL.computeStats(build(t || {}), race, c || cfg()); }
  function rows(s, k) { return s.breakdown.filter(function (x) { return x.stat === k; }); }
  function sum(s, k) { return rows(s, k).reduce(function (a, x) { return a + x.value; }, 0); }

  T.run('round 303: the armory sheet', function () {
    T.group('round 303: Dreadmist (3)');
    var b = {}; WL.ITEM_SETS[183].bonuses.forEach(function (x) { b[x.n] = x; });
    T.ok(b[3].stats.sp === 18 && /up to 18\./.test(b[3].text), '18 spell power');
    T.ok(/\+8 All Resistances/.test(b[2].text) && /2% chance of causing the attacker to flee/.test(b[4].text) && /5% chance to heal you for 270 to 330/.test(b[5].text) && b[6].stats.mp5 === 8, 'the other bonuses as on the armory');
    // The sheet: 13 items with spell power, 3 enchants of 6, Briarwood Reed 15, the set — 310 spell power.
    var D = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)), gb = { on: true, slots: {}, manual: {}, enchants: { chest: { id: 8492 }, hands: { id: 8492 }, legs: { id: 8492 } } };
    var ids = { back: 272411, chest: 280057, feet: 18102, hands: 16705, head: 18727, finger1: 22433, finger2: 12543, trinket1: 272438, trinket2: 12930, legs: 12965, neck: 18728, offHand: 22253, ranged: 275837, shoulder: 16701, waist: 16702, mainHand: 17780 };
    Object.keys(ids).forEach(function (k) { gb.slots[k] = { id: ids[k] }; });
    var r = WL.gearSheet(gb, D);
    T.eq(r.sets.sp, 18, 'three pieces worn: + 18');
    T.eq(r.items.int + r.items.spi * 1000, 102 + 49 * 1000, 'its items: 102 Intellect, 49 Spirit (the sheet\'s bonus on 113 and 115)');
    T.eq(r.items.sta + 7, 117, 'its items and the wrist enchant: 117 Stamina');
    T.eq(r.items.sp + r.sets.sp + 3 * 6, 310, 'spell power 310, as on the sheet (292 + 18)');

    T.group('round 303: maximum mana');
    var c = cfg({ int: 102, sta: 117, spi: 49 }), T3 = { felVitality: 3, demonicEmbrace: 5 };
    var s = st('gnome', c, T3);
    T.eq(s.int, 215, 'Intellect 215');
    T.near(s.maxMana, 4318 * 1.15 * 1.05, 1e-9, '4,318 × 1.15 × 1.05'); T.eq(Math.round(s.maxMana), 5214, '5,214, as on the sheet');
    T.near(sum(s, 'maxMana'), s.maxMana, 1e-9, 'the breakdown adds up');
    T.eq(rows(s, 'maxMana').map(function (x) { return x.source; }).slice(1).join(' | '), 'Fel Vitality +15% | Expansive Mind +5%', 'a line for each');
    T.near(rows(s, 'maxMana')[2].value, 4318 * 1.15 * 0.05, 1e-9, 'Expansive Mind counts on top of Fel Vitality');
    [1, 2, 3].forEach(function (p) { T.near(st('gnome', c, { felVitality: p }).maxMana, 4318 * (1 + 0.05 * p) * 1.05, 1e-9, 'Fel Vitality ' + p + '/3'); });
    T.near(st('gnome', c).maxMana, 4318 * 1.05, 1e-9, 'Expansive Mind alone'); T.near(st('human', c, T3).maxMana, (4318 - 45) * 1.15, 1e-9, 'Fel Vitality alone');
    T.near(st('human', c).maxMana, 4273, 1e-9, 'neither');
    T.near(s.sta, 208.15, 1e-9, 'Stamina 208.15: not cut to the sheet\'s 208 (not changed)'); T.near(s.maxHealth, 4256.25, 1e-9, 'health 4,256.25 (15 per Stamina since the patch of 2026-12-01; the sheet was taken before it: 3,314 from 208 at 10 each)');
    T.eq(1414 + 20 + 10 * (Math.floor(s.sta) - 20), 3314, 'the sheet\'s health is from whole Stamina');

    T.group('round 303: crit from the race\'s Intellect');
    var g = cfg({ int: 102, critPct: 1.7 + 212 / 60 + 1 });
    WL.SIM_RACE_KEYS.forEach(function (k) {
      var x = st(k, g), off = WL.RACES[k].offset.int, rc = WL.RACES[k].racials.filter(function (y) { return y.effect === 'critPct'; })[0];
      T.near(x.critPct, 1.7 + x.int / 60 + 1 + (rc ? rc.value : 0), 1e-9, k + ': 1.7 + Intellect ' + x.int + ' / 60 + gear' + (rc ? ' + ' + rc.name : ''));
      T.near(sum(x, 'critPct'), x.critPct, 1e-9, k + ': the breakdown adds up');
      T.eq(rows(x, 'critPct').filter(function (y) { return / Intellect [+−]/.test(y.source); }).length, off ? 1 : 0, k + ': ' + (off ? 'one line for it' : 'no line'));
      T.near(x.gearCritPct, 1, 1e-9, k + ': the demon still takes the gear\'s 1% only');
    });
    var kg = st('gnome', cfg({ int: 102, critPct: 1.7 + 212 / 60 }, ['blessingOfKings', 'arcaneIntellect']));
    T.near(kg.critPct, 1.7 + kg.int / 60, 1e-9, 'with Kings and Arcane Intellect: every point of Intellect counts once');
    var all = cfg({ int: 102, critPct: 10 }); all.gear.critIncludesAll = true;
    WL.SIM_RACE_KEYS.forEach(function (k) { T.near(st(k, all).critPct, 10, 1e-9, k + ': "Sheet crit % already includes …" — not added'); });

    // Round 332b: the open question of round 303 is settled by public log studies (Forever) — 6.25 + Spirit / 8 a second above
    // 50 Spirit [A148]; rounds 303–331 asserted the Classic 8 + Spirit / 4 per 2 s here (122.5 per 5 s at 164 Spirit).
    T.group('round 303 / 332b: Spirit regeneration');
    T.ok(WL.DEFAULT_CONFIG.combat.spiritRegenBase === 12.5 && WL.DEFAULT_CONFIG.combat.spiritRegenPerSpi === 0.25, '12.5 + Spirit / 4 per 2 s above 50 Spirit');
    T.near(2.5 * WL.spiritRegen2s(WL.DEFAULT_CONFIG.combat, 164), 133.75, 1e-9, 'Spirit 164: 133.75 per 5 s (the sheet of round 303 says 133, cut down to a whole number)');
  });
})();
