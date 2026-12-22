// Round 251 tests — the user, 2026-11-24: "change the bis weapon for every build to
// https://www.wowhead.com/forever/item=18534/rod-of-the-ogre-magi with 65 spellpower enchant. make that fix in the bis list
// and the sim. have the upgrade still be ironbark, remove the enchant remark on it. make the alternative the next best staff
// … basically we're dropping all 1 handers from the list. adjust the gear in the sim accordingly"; then, on the staff fights:
// "ironbark should be the upgrade for every build. make the actual equipped item whatever the 2nd best after ironbark is. if
// it is headmasters then make that one equipped and put ogre magi as the alternative. if ogre magi is better than equip that
// and make whatever comes next the alternative".
//  * Realistic Pre-BiS (data/pre-raid-bis.js WL.PRE_RAID_BIS): every build wields the 2nd best staff after Ironbark with +65
//    Spell Power (7662), no off hand — Headmaster's Charge (13937); Incinerate DS Elemental Mage Staff (944), the clear 2nd
//    there in 8 seeds × 4,000 fights (round 302, Headmaster's Use counting: Headmaster's Charge there too). Revelation / the off hand's +9 Intellect / Wrack DS's Intellect +22 are gone.
//    2026-12-10 (user: "since 30sp can be enchanted on everyone it now becomes an option for pre raid bis as well as P1" → "Best
//    1H setup"): the Realistic lists wield one-handers again — Sageblade (22383) with Spell Power +30 (2504; Shadow Demo
//    Revelation, 8217) and Book of the Dead (13353, Shadow Demo, Wrack DS) or Therazane's Touch (19315) with +6 Intellect +5
//    Spirit (7661). The Realistic checks below follow; the Max ones stay.
//  * Max Pre-BiS (WL.MAX_PRE_RAID_BIS): Ironbark Staff with 7662 in every build (Shadow Demo's Sageblade + Therazane's Touch
//    replaced). 2026-12-10 (the same words of the user; the Max search over Spell Power +30 and the one-handers): Shadow Demo's
//    Max list wields Sageblade with Revelation + Book of the Dead with +6 Intellect +5 Spirit (+3.9 ± 0.36 DPS over Ironbark
//    Staff with +65 Spell Power); the other four keep Ironbark Staff with 7662.
//  * Round 342 (item summons off by default): Book of the Dead without its Skeleton loses — Realistic Shadow Demo wields
//    Therazane's Touch, Wrack DS Tome of Shadow Force (19309); Shadow Demo's Max list is Ironbark Staff with 7662 again.
//  * The generated gear (data/pre-bis-gear.js) follows; the BiS page (private/bis-page, local only): the equipped staff →
//    ▲ Ironbark Staff without the enchant remark, ▼ Rod of the Ogre Magi (Incinerate DS: Staff of Sorrow, the next staff), no
//    one-hander or off-hand item. 2026-12-10 ("Best 1H setup"; user via the main session: "show the staff as a ▲/▼ alternative
//    as usual"): the page's main weapon is Sageblade with its enchant, an off-hand row, and the two-handers (+65 Spell Power,
//    alts.js: a two-hander is a ▼ candidate when the main weapon is a one-hander) as the weapon's ▲ / ▼ by rule — Ironbark
//    Staff (Arathi Basin Exalted) among them in every build.
(function () {
  function bk(k) { return WL.BUILDS.filter(function (b) { return b.key === k; })[0]; }
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var HEADMASTER = 13937, ELEMENTAL = 944, ROD = 18534, SORROW = 280082, IRONBARK = 20220, SP65 = 7662;
  var KEYS = ['demo_pact_succ_sb', 'demo_pact_fire', 'destro_incin_succ', 'destro_incin_ds', 'wrack_ds'];
  var EQUIP = { demo_pact_succ_sb: HEADMASTER, demo_pact_fire: HEADMASTER, destro_incin_succ: HEADMASTER, destro_incin_ds: HEADMASTER, wrack_ds: HEADMASTER };   // round 302: Incinerate DS was ELEMENTAL (the BiS page's rows, below)
  var SAGEBLADE = 22383, BOOK = 13353, THERAZANE = 19315, SP30 = 2504, REVELATION = 8217, OH_INT_SPI = 7661;   // 2026-12-10: the Realistic lists' weapons
  // round 342 (item summons off by default: "calculate the dps without the pet"): Book of the Dead without its Skeleton loses —
  // Shadow Demo takes Therazane's Touch, Wrack DS Tome of Shadow Force (2026-12-10: Book of the Dead for both)
  var TOME = 19309;
  var OFF = { demo_pact_succ_sb: THERAZANE, demo_pact_fire: THERAZANE, destro_incin_succ: THERAZANE, destro_incin_ds: THERAZANE, wrack_ds: TOME };
  // round 342: Shadow Demo's Max list is back on Ironbark Staff with +65 Spell Power (with Royal Seal, +5.5 ± 0.3 DPS over
  // Sageblade + Book of the Dead without its Skeleton): no Max list is one-handed (2026-12-10: 'demo_pact_succ_sb', Sageblade + Book of the Dead)
  var MAX_1H = null;
  var WENCH = { demo_pact_succ_sb: REVELATION, demo_pact_fire: SP30, destro_incin_succ: SP30, destro_incin_ds: SP30, wrack_ds: SP30 };
  var ALT = {}; ALT[HEADMASTER] = ROD; ALT[ELEMENTAL] = SORROW;
  function staff(id) { var it = WL.ITEMS[id]; return !!(it && it.slot === 'twoHand' && it.weapon === 'staff' && (it.phase || 1) === 1 && !it.raid); }

  T.run('round 251: staves only (the 2nd best staff after Ironbark; 2026-12-10: Max only, Realistic "Best 1H setup")', function () {
    T.group('the items and the enchant');
    T.ok([HEADMASTER, ELEMENTAL, ROD, SORROW, IRONBARK].every(staff), 'Headmaster\'s Charge, Elemental Mage Staff, Rod of the Ogre Magi, Staff of Sorrow, Ironbark Staff: Phase 1 staves, not from a raid');
    var hm = WL.ITEMS[HEADMASTER], em = WL.ITEMS[ELEMENTAL];
    T.ok(hm.name === 'Headmaster\'s Charge' && hm.stats.sp === 90 && hm.stats.spi === 20 && hm.stats.sta === 30, 'item 13937: Headmaster\'s Charge, 90 spell power, 20 Spi, 30 Sta');
    T.ok(em.name === 'Elemental Mage Staff' && em.stats.fireSp === 100 && em.stats.pierce === 8 && em.stats.int === 26, 'item 944: Elemental Mage Staff, 100 Fire spell power, 8 Spell Pierce, 26 Int');
    var en = WL.ENCHANTS[SP65];
    T.ok(en && en.name === '+65 Spell Power' && en.stats.sp === 65 && en.twoHand && WL.enchantPhase(SP65) === 1, 'enchant 7662: +65 Spell Power, two-handed weapons, Phase 1');

    T.group('Realistic Pre-BiS (WL.PRE_RAID_BIS; 2026-12-10: "Best 1H setup")');
    T.eq(Object.keys(WL.PRE_RAID_BIS).sort().join(','), KEYS.slice().sort().join(','), 'the five builds');
    KEYS.forEach(function (k) {
      var L = WL.PRE_RAID_BIS[k], E = WL.preRaidBisEnchants(k);
      T.ok(L.mainHand === SAGEBLADE && L.offHand === OFF[k], k + ': Sageblade + ' + WL.ITEMS[OFF[k]].name + ' (2026-12-10; was ' + WL.ITEMS[EQUIP[k]].name + ', no off hand, round 251)');
      T.eq(E.mainHand, WENCH[k], k + ': ' + WL.ENCHANTS[WENCH[k]].name + ' on it (2026-12-10; was +65 Spell Power)');
      T.eq(E.offHand, OH_INT_SPI, k + ': +6 Intellect +5 Spirit on the off hand (2026-12-10; no off-hand enchant from round 251)');
    });
    T.eq(WL.PRE_RAID_BIS_ENCHANTS.mainHand, SP30, 'the common enchant table: Spell Power +30 (2026-12-10; +65 Spell Power from round 251; was Revelation)');
    T.eq(WL.PRE_RAID_BIS_ENCHANTS.offHand, OH_INT_SPI, '… and +6 Intellect +5 Spirit on the off hand (2026-12-10; none from round 251; was +9 Intellect)');
    T.ok(KEYS.every(function (k) { var o = (WL.PRE_RAID_BIS_ENCHANTS_BY_BUILD[k] || {}).mainHand; return k === 'demo_pact_succ_sb' ? o === REVELATION : o == null; }), 'only Shadow Demo overrides the weapon enchant: Revelation (2026-12-10; Wrack DS\'s Intellect +22 is gone since round 251)');

    T.group('Max Pre-BiS (WL.MAX_PRE_RAID_BIS)');
    KEYS.forEach(function (k) {
      var M = WL.MAX_PRE_RAID_BIS[k], ME = WL.MAX_PRE_RAID_BIS_ENCHANTS[k];
      if (k === MAX_1H) {                                             // 2026-12-10: Shadow Demo's Max list, one-handed
        T.ok(M.mainHand === SAGEBLADE && M.offHand === BOOK, k + ': Sageblade + Book of the Dead (2026-12-10, +3.9 ± 0.36 DPS over Ironbark Staff with +65 Spell Power; was Ironbark Staff, no off hand)');
        T.ok(ME.mainHand === REVELATION && ME.offHand === OH_INT_SPI, k + ': Revelation on it, +6 Intellect +5 Spirit on the off hand (2026-12-10; was +65 Spell Power)');
        return;
      }
      var w = { demo_pact_fire: 272603, destro_incin_succ: 272603, destro_incin_ds: 272850 }[k] || IRONBARK;   // round 382: a Gnome's list wears the Alliance's   // round 379: Premier High Warlord's War Staff (+6.2 / +11.8 / +18.0 DPS)
      T.ok(M.mainHand === w && !('offHand' in M), k + ': ' + WL.ITEMS[w].name + ', no off hand');
      T.ok(ME.mainHand === SP65 && !('offHand' in ME), k + ': +65 Spell Power on it, no off-hand enchant');
    });

    T.group('the generated gear (data/pre-bis-gear.js)');
    [['Max', WL.MAX_BIS_GEAR]].forEach(function (x) {                // 2026-12-10: Realistic wields Sageblade (below)
      var G = x[1];
      KEYS.concat(['_common']).filter(function (k) { return k !== MAX_1H; }).forEach(function (k) {   // 2026-12-10: Shadow Demo's Max list below
        var g = G[k], it = g && WL.ITEMS[g.slots.mainHand];
        T.ok(it && it.slot === 'twoHand' && !g.slots.offHand && g.enchants.mainHand && g.enchants.mainHand.id === SP65 && !g.enchants.offHand, x[0] + ' ' + k + ': a two-hander with +65 Spell Power, no off hand (' + (it && it.name) + ')');
      });
    });
    var gm = MAX_1H && WL.MAX_BIS_GEAR[MAX_1H];
    if (MAX_1H) T.ok(gm && gm.slots.mainHand === SAGEBLADE && gm.slots.offHand === BOOK && gm.enchants.mainHand.id === REVELATION && gm.enchants.offHand.id === OH_INT_SPI, 'Max ' + MAX_1H + ': Sageblade with Revelation, Book of the Dead with +6 Intellect +5 Spirit (2026-12-10; was Ironbark Staff with +65 Spell Power)');
    KEYS.concat(['_common']).forEach(function (k) {
      var g = WL.PRE_BIS_GEAR[k], oh = k === '_common' ? THERAZANE : OFF[k], we = k === '_common' ? SP30 : WENCH[k];
      T.ok(g && g.slots.mainHand === SAGEBLADE && g.slots.offHand === oh && g.enchants.mainHand && g.enchants.mainHand.id === we && g.enchants.offHand && g.enchants.offHand.id === OH_INT_SPI,
        'Realistic ' + k + ': Sageblade with ' + WL.ENCHANTS[we].name + ', ' + WL.ITEMS[oh].name + ' with +6 Intellect +5 Spirit (2026-12-10, "Best 1H setup"; round 251: Headmaster\'s Charge with +65 Spell Power, no off hand)');
    });

    T.group('the fights (WL.cfgFor)');
    var c = WL.pageDefaultConfig(), m = WL.pageDefaultConfig(); m.gearMode = 'maxBis'; c.gearMode = 'preBis';   // round 334: the page starts on Phase 1 BiS; c = Realistic
    KEYS.forEach(function (k) {
      [['Max', m]].filter(function () { return k !== MAX_1H; }).forEach(function (x) {   // 2026-12-10: Shadow Demo's Max list is one-handed (checked above)
        var g = WL.cfgFor(bk(k), x[1]), gb = g.gearBuilder, sh = WL.gearSheet(gb, x[1]);
        T.ok(!gb.slots.offHand && gb.enchants.mainHand.id === SP65 && !WL.equippedEnchantFx(g).length && sh.enchants.sp >= 65, x[0] + ' ' + k + ': no off hand, +65 Spell Power counted, no weapon effect');
      });
      var r = WL.cfgFor(bk(k), c), rb = r.gearBuilder, rs = WL.gearSheet(rb, c), rev = WENCH[k] === REVELATION;   // 2026-12-10: Realistic
      T.ok(rb.slots.offHand && rb.slots.offHand.id === OFF[k] && rb.enchants.mainHand.id === WENCH[k] && rb.enchants.offHand.id === OH_INT_SPI && WL.equippedEnchantFx(r).length === (rev ? 1 : 0) && rs.enchants.sp >= (rev ? 0 : 30) && rs.used.indexOf('offHand') >= 0,
        'Realistic ' + k + ': Sageblade + ' + WL.ITEMS[OFF[k]].name + ', ' + WL.ENCHANTS[WENCH[k]].name + (rev ? ' (its weapon effect)' : ' counted') + ', the off hand counts (2026-12-10; round 251: no off hand, +65 Spell Power)');
    });
  });

  T.run('round 251: the BiS page (private/bis-page, local only)', function () {
    var nt = src('../private/bis-page/notes.js'), dj = src('../private/bis-page/data.json');
    if (!nt || !dj) { T.warn('private/bis-page not readable here (not in the repository, or file://)'); return; }
    var mod = { exports: {} }; new Function('module', nt)(mod);
    var N = mod.exports;
    T.group('notes.js');
    T.ok(N.UP[HEADMASTER] === IRONBARK && N.UP[ELEMENTAL] === IRONBARK, '▲ upgrade of each equipped staff: Ironbark Staff (user: "ironbark should be the upgrade for every build")');
    // round 289 (user: "the alternatives should just be the items in order up to a maximum of 15 dps loss"): no ▼ pins (ALT gone);
    // the staffs are in the ▼ lists by rule (checked below)
    T.ok(!('ALT' in N), 'round 289: no hand-picked ▼ (ALT) any more; Rod of the Ogre Magi / Staff of Sorrow are ▼ by rule');
    T.ok(!(ROD in N.UP), 'no ▲ keyed by Rod of the Ogre Magi any more (it is no main item)');
    T.eq(JSON.stringify(N.NOTE[IRONBARK]), JSON.stringify(['Arathi Basin Exalted']), 'Ironbark Staff\'s note: Arathi Basin Exalted only (user: "remove the enchant remark on it")');

    T.group('data.json (the page\'s data)');
    var D = JSON.parse(dj), oneH = [];
    T.eq(D.builds.length, 5, 'five builds');
    D.builds.forEach(function (b) {
      var a = b.alts.mainHand || {}, rows = [a.up].concat(a.alts || []).filter(Boolean);
      // 2026-12-10 ("Best 1H setup"): Sageblade + the off hand, their enchants by name, an off-hand row
      T.ok(b.slots.mainHand === SAGEBLADE && b.slots.offHand === OFF[b.key] && !!b.alts.offHand, b.key + ': Sageblade + ' + WL.ITEMS[OFF[b.key]].name + ', with an off-hand row (2026-12-10; round 251: ' + WL.ITEMS[EQUIP[b.key]].name + ', no off-hand row)');
      T.eq(b.ench.mainHand, WL.ENCHANTS[WENCH[b.key]].name, b.key + ': its enchant is ' + WL.ENCHANTS[WENCH[b.key]].name + ' (2026-12-10; round 251: +65 Spell Power)');
      T.eq(b.ench.offHand, WL.ENCHANTS[OH_INT_SPI].name, b.key + ': the off hand\'s enchant is +6 Intellect +5 Spirit');
      // the staves: ▲ / ▼ by rule, each with +65 Spell Power; Ironbark Staff among them (▲ where it beats Sageblade), its note Arathi Basin Exalted only
      var IB = b.key === 'destro_incin_ds' ? 20069 : IRONBARK, ib = rows.filter(function (x) { return x.id === IB; })[0];   // round 382: a Gnome's, the Alliance's Ironbark Staff
      T.ok(ib && ib.ench === '+65 Spell Power' && (ib.minus || []).join('|') === 'Arathi Basin Exalted', b.key + ': Ironbark Staff with +65 Spell Power among the weapon\'s ' + (a.up && a.up.id === IB ? '▲' : '▼') + ', its note Arathi Basin Exalted');
      T.ok(rows.filter(function (x) { var it = WL.ITEMS[x.id]; return it && it.slot === 'twoHand'; }).every(function (x) { return x.ench === '+65 Spell Power'; }), b.key + ': every two-hander on the weapon row shows +65 Spell Power (the enchant it was measured with)');
      Object.keys(b.alts).filter(function (s) { return s !== 'mainHand'; }).forEach(function (s) { [b.alts[s].up].concat(b.alts[s].alts || []).forEach(function (x) { var it = x && WL.ITEMS[x.id]; if (it && it.slot === 'twoHand') oneH.push(b.key + ' ' + s + ' ' + it.name); }); });
    });
    T.ok(!oneH.length, 'two-handers only on the weapon row', oneH.join(', '));
  });
})();
