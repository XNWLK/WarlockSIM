// Round 334 tests — the user: "now have a p1 bis gear preset in the sim as well and make that the default".
//  * data/pre-raid-bis.js WL.P1_BIS + WL.P1_BIS_ENCHANTS: the BiS page's Phase 1 lists of 2026-12-11 (raid loot included:
//    Barrow Deeps, Onyxia's Lair, Hyjal Summit) → tools/gen-pre-bis.js → data/pre-bis-gear.js WL.P1_BIS_GEAR (written last).
//  * cfg.gearMode 'p1Bis' ("Phase 1 BiS"): every build in its own list (engine/stats.js WL.gearListsFor / WL.cfgFor), the
//    page's default gear (data/config.js WL.PAGE_GEAR_MODE; Realistic Pre-BiS rounds 211–333), the first quick-setup gear
//    button in both layouts, and in the gear builder's list loader (p1:<build>, items and enchants).
//  * Settings codes keep their gear mode (an old preBis / maxBis code still loads as it was); a share link from before round
//    334 without a gear mode opens in Realistic Pre-BiS (WL.shareSnapshot), newer links carry the page's default (g).
//  * The lists' effects reach the fight as on the BiS page (gear builder items + sheet): Demonheart Raiment 4 / 5, Prism of
//    Duality, Revelation, Book of the Dead (round 342: Therazane's Touch) — the same fights bit for bit.
//  * Round 337 (user: "try to run the bis setup again to see if there's any improvements in gear we can make"): the lists and
//    the pinned DPS follow the BiS page's deep rerun of 2026-12-11 (four lists changed, Wrack DS as it was; Incinerate DS now
//    wields Key to the Kingdom and is measured as Undead).
//  * 2026-12-14 raid item buff, Phase 1 search rerun (private/bis-page/p1-lists.json): every list wields the Soulrip Staff
//    (two-hander, +65 Spell Power); Shadow Demo Robe of Withered Boughs, Moonwake Bands, Mirewoven Mitts (Haste +1%),
//    Leggings of Overwhelming Power (2 Demonheart pieces, no Revelation); Fire Demo Demonheart Skullcap, Decayer's Drape,
//    Robe of Withered Boughs; Incinerate Pandemic Decayer's Drape, Dreadspun Legwraps; Incinerate DS Decayer's Drape;
//    Wrack DS Tempestwing Circlet, Ring of Violet Diamonds.
//  * 2026-12-15 BiS rerun (round 361, after round 358's Spell Pierce hit, round 359's demon speed and round 360's Barrow Deeps
//    loot; private/bis-page/data.json p1, p1-lists.json): Gloves of Distant Self in four lists, Royal Seal of Eldre'Thalas in four
//    (Prism of Duality only in Fire Demo), Key to the Kingdom in both Incinerate lists; Shadow Demo Tempestwing Circlet, Demonheart
//    Robes, Warden's Signet of Brilliance; Incinerate Pandemic Crown of the Hollow Queen, Robe of Withered Boughs, Songstone of
//    Ironforge; Incinerate DS Robe of Withered Boughs, Demonheart Leggings, Songstone of Ironforge; Wrack DS's rings swap places.
//  * 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs tried in real fights, the 7 new Barrow Deeps items;
//    private/bis-page/data.json p1): Signet of Darkhallow in every list, Deepburn Mantle in Shadow Demo, Fire Demo and Wrack DS,
//    Prism of Duality in both Demonology lists, the Soulrip Staff in four lists and Parallax in Incinerate DS; Shadow Demo
//    Demonheart Skullcap; Fire Demo Crown of the Hollow Queen, Astral Veil, Wildweave Pants, Shriekstep Slippers, Band of the
//    Bound Wyrm (no Demonheart piece); both Incinerate lists Demonheart Skullcap, Robes, Leggings (5 pieces each, Life Tap +20%);
//    Wrack DS Warden's Signet of Brilliance in finger2 (no Demonheart piece).
//  * 2026-12-16 BiS rerun (round 363: Prism of Duality no longer procs from curses and Bane of Doom): Shadow Demo Royal Seal of
//    Eldre'Thalas (Prism of Duality only in Fire Demo again); the two rings change places (the same pair) in Shadow Demo and both
//    Incinerate lists; Incinerate DS measured as Gnome on the page.
//  * 2026-12-17 (round 365, Xn: "can you change fire demo to the 2p demonheart instead and list the slippers as an upgrade? people
//    use that spec for dungeons too and we dont tend to do a lot of shadow dmg there"): Fire Demo Demonheart Skullcap + Demonheart
//    Boots (the user's pick, 2 pieces; Crown of the Hollow Queen + Shriekstep Slippers are the page's feet ▲), and with them Prism
//    of Duality again (the search, +3.33 ± 0.27 over Royal Seal of Eldre'Thalas).
(function () {
  function bk(k) { return WL.BUILDS.filter(function (b) { return b.key === k; })[0]; }
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  function gbOf(slots, ench) {
    var gb = { on: true, slots: {}, enchants: {}, manual: {} };
    Object.keys(slots).forEach(function (s) { gb.slots[s] = { id: slots[s] }; });
    Object.keys(ench || {}).forEach(function (s) { if (slots[s]) gb.enchants[s] = typeof ench[s] === 'number' ? { id: ench[s] } : ench[s]; });
    return gb;
  }
  function modeCfg(mode) { var c = WL.pageDefaultConfig(); c.gearMode = mode; return c; }
  var KEYS = ['demo_pact_succ_sb', 'demo_pact_fire', 'destro_incin_succ', 'destro_incin_ds', 'wrack_ds'];
  var INC = ['destro_incin_succ', 'destro_incin_ds'];   // the two Incinerate lists (2026-12-15 BiS rerun: both with Key to the Kingdom; 2026-12-16 rerun: Soulrip Staff / Parallax)
  // The BiS page's Phase 1 DPS (1,000 fights, page defaults, each build at the page's race): the deep rerun of 2026-12-11
  // (round 337; round 334: 1058.1 / 1038.4 / 1008.4 / 989.2 Gnome / 1040.9)
  // Round 342 (user: "calculate the dps without the pet"): Shadow Demo wears Therazane's Touch for Book of the Dead (Count item
  // summons off by default) and the BiS page measured it again: 1055.6 (1060.9 with Book of the Dead and its Skeleton, 2026-12-11).
  // 2026-12-14 raid item buff (tools/item-patch-2026-12-14.json: the lists' raid items got new stats, the lists themselves are
  // unchanged): the shipped results of the same lists, 1078.3 / 1055.9 / 1025.1 / 1021.7 / 1066.3 (were 1055.6 / 1039.2 / 1009.2 /
  // 993.5 / 1040.9). The BiS page has not measured them again yet: PAGE_BIS keeps its numbers (private/bis-page/data.json) until
  // its next run.
  // 2026-12-14 raid item buff, Phase 1 search rerun (p1-lists.json, the new lists above): the BiS page 1097.9 / 1073.5 / 1038.5 /
  // 1023.3 / 1079.8 (were 1055.6 / 1039.2 / 1009.2 / 993.5 / 1040.9), the shipped results the same (were 1078.3 / 1055.9 /
  // 1025.1 / 1021.7 / 1066.3 with the lists before the rerun).
  // 2026-12-15 (user: "add this", Warden's Signet of Brilliance 275982): Incinerate Pandemic, Incinerate DS and Wrack DS wear it
  // (round.js ▲ +3.6 / +2.1 / +4.3): 1038.5 / 1023.3 / 1079.8 → 1041.8 / 1024.5 / 1083.8, the page and the shipped results alike.
  // 2026-12-15 BiS rerun (round 361: round 358's Spell Pierce hit and round 359's demon speed in the engine, the new lists above):
  // the BiS page 1097.5 / 1079.2 / 1048.2 / 1039.0 Undead / 1089.8 (were 1097.9 / 1073.5 / 1041.8 / 1024.5 / 1083.8; the old lists
  // with the new engine 1098.0 / 1074.9 / 1041.8 / 1024.5 / 1083.8), the shipped results the same.
  // 2026-12-16 BiS rerun (round 362: item sets and ring / trinket pairs in real fights, the 7 new Barrow Deeps items, the new lists
  // above): the BiS page 1116.5 / 1094 / 1063.3 / 1048.4 Undead / 1101.1 (were 1097.5 / 1079.2 / 1048.2 / 1039.0 / 1089.8), the
  // shipped results the same once data/default-results.js is regenerated.
  // 2026-12-16 BiS rerun (round 363: Prism of Duality without curses / Bane of Doom, the new lists above): the BiS page 1113.4 /
  // 1094 / 1063.3 / 1048.7 Gnome / 1101.1 (were 1116.5 / 1094 / 1063.3 / 1048.4 Undead / 1101.1), the shipped results the same
  // once data/default-results.js is regenerated.
  // 2026-12-17 BiS rerun (round 364: a full-power search; Shadow Demo Prism of Duality again, Fire Demo Royal Seal of Eldre'Thalas):
  // the BiS page 1118.4 / 1091.5 / 1063.3 / 1048.7 Gnome / 1101.1 (were 1113.4 / 1094 / … ), the shipped results the same
  // 2026-12-17 (round 365, Xn: "can you change fire demo to the 2p demonheart instead and list the slippers as an upgrade?"): Fire Demo
  // Demonheart Skullcap + Boots and Prism of Duality: the BiS page 1093.3 (was 1091.5), the shipped results the same
  // 2026-12-18 (round 368: new Fire Demo / Shadow Demo points, the item-level raises (Demonheart Robes / Skullcap, Warden's signets …),
  // the game-data spell fixes; Fire Demo Decayer's Drape): the BiS page 1120.1 / 1094.7 / 1066.4 / 1052.2 Gnome / 1102 (were 1118.4 /
  // 1093.3 / 1063.3 / 1048.7 / 1101.1), the shipped results the same
  // 2026-12-22 (round 383: Shadow Demo's two ranks of Shadow Bolt): the BiS page 1187.2 (was 1120.1), the shipped results the same
  // 2026-12-22 (round 388: Arcanum of Rapidity on both Incinerate heads, Prism of Duality 2.6 a minute): 1190.5 / 1095.7 / 1068.5 / 1054.6 Undead / 1102; 2026-12-23 (round 390, the audit): 1190.7 / 1095.8 / 1068.6 / 1054.6 / 1102;
  // 2026-12-23 (rounds 391 + 392, talents that multiply): 1190.8 / 1096.7 / 1070.2 / 1056.1 / 1104.3; the BiS page itself shows round 390's until its next rerun
  // 2026-12-25 (round 398, Fire Demo's four Demonheart pieces): Fire Demo 1097.3 (was 1096.7), the others the same
  // 2026-12-26 (round 400, Speed on the boots instead of the armor kit's Spell Power +6): 1185 / 1092.3 / 1065.1 / 1050.9 / 1099 (were 1190.8 / 1097.3 / 1070.2 / 1056.1 / 1104.3)
  // 2026-12-26 (round 401, your haste reaches your demon; Shadow Demo Haste +1% on head and legs): Shadow Demo 1187.1, Incinerate Pandemic 1066.5, the others the same
  // 2027-01-01 (round 406: demon steps, Life Tap x set, proc rates; the lists unchanged): 1186.9 / 1053.4 / 1068.1 / 1054.2 / 1099
  var PAGE = { demo_pact_succ_sb: ['orc', 1186.9], demo_pact_fire: ['orc', 1053.4], destro_incin_succ: ['orc', 1068.1], destro_incin_ds: ['undead', 1054.2], wrack_ds: ['orc', 1099] };
  var PAGE_BIS = { demo_pact_succ_sb: ['orc', 1186.9], demo_pact_fire: ['orc', 1053.4], destro_incin_succ: ['orc', 1068.1], destro_incin_ds: ['undead', 1054.2], wrack_ds: ['orc', 1099] };

  T.run('round 334: Phase 1 BiS lists and gear', function () {
    var P = WL.P1_BIS, PE = WL.P1_BIS_ENCHANTS, G = WL.P1_BIS_GEAR;
    T.group('round 334: the lists (data/pre-raid-bis.js)');
    T.ok(P && PE && G, 'WL.P1_BIS, WL.P1_BIS_ENCHANTS and WL.P1_BIS_GEAR are loaded');
    if (!P || !PE || !G) return;
    T.eq(Object.keys(P).join(','), KEYS.join(','), 'a Phase 1 list for each built-in build');
    T.eq(Object.keys(PE).join(','), KEYS.join(','), '… each with its enchants');
    KEYS.forEach(function (k) {
      var L = P[k], bad = [], two = WL.ITEMS[L.mainHand] && WL.ITEMS[L.mainHand].slot === 'twoHand';
      Object.keys(L).forEach(function (s) { var it = WL.ITEMS[L[s]]; if (!it || !WL.gearFits(s, it) || (it.phase || 1) > 1) bad.push(s + ' ' + L[s]); });
      T.ok(!bad.length, k + ': ' + Object.keys(L).length + ' items, each in the item list, fits its slot, Phase 1', bad.join(', '));
      T.ok(!(two && L.offHand) && !WL.gearUniqueOver(gbOf(L)).length, k + ': no off hand with a two-hander, no unique-equipped category worn too often');
      var eb = Object.keys(PE[k]).filter(function (s) { if (s === 'feet' && PE[k][s] === WL.SPEED_BOOTS) return !L[s]; var en = WL.ENCHANTS[PE[k][s]]; return !L[s] || !en || (en.slots || []).indexOf(s) < 0 || WL.enchantPhase(PE[k][s]) !== 1 || (en.twoHand && !two); });
      T.ok(!eb.length, k + ': ' + Object.keys(PE[k]).length + ' enchants, each Phase 1, for a worn slot', eb.join(', '));
      T.ok(Object.keys(L).some(function (s) { return WL.ITEMS[L[s]].raid; }), k + ': raid loot in it (' + Object.keys(L).filter(function (s) { return WL.ITEMS[L[s]].raid; }).length + ' pieces)');
    });
    // 2026-12-14 raid item buff, Phase 1 search rerun: the Soulrip Staff in every list (round 342: Shadow Demo Sageblade with
    // Revelation + Therazane's Touch; Fire Demo, Incinerate Pandemic, Wrack DS Ironbark Staff; round 337: Incinerate DS Key to the Kingdom)
    // 2026-12-15 BiS rerun (round 361): both Incinerate lists wield Key to the Kingdom (two-hander, +65 Spell Power as well)
    // 2026-12-16 BiS rerun (round 362): the Soulrip Staff in four lists again, Incinerate DS Parallax (a staff, +65 Spell Power as well)
    T.ok(KEYS.every(function (k) { return P[k].mainHand === (k === 'destro_incin_ds' ? 278671 : 278229) && WL.ITEMS[P[k].mainHand].weapon === 'staff' && PE[k].mainHand === 7662 && !P[k].offHand && !PE[k].offHand; }),
      'every list a staff with +65 Spell Power, no off hand: the Soulrip Staff, Incinerate DS Parallax (2026-12-16 rerun (round 362); the Incinerate lists Key to the Kingdom before, 2026-12-15 rerun; the Soulrip Staff in every list before that, 2026-12-14 rerun; Sageblade + Therazane\'s Touch / Ironbark Staff / Key to the Kingdom before that)');
    T.ok(P.demo_pact_succ_sb.head === 280887 && P.demo_pact_succ_sb.shoulder === 278946 && P.demo_pact_succ_sb.chest === 280883 && P.demo_pact_succ_sb.wrist === 278210 && P.demo_pact_succ_sb.hands === 278971 && PE.demo_pact_succ_sb.hands === 931 && P.demo_pact_succ_sb.legs === 279495 && P.demo_pact_succ_sb.finger1 === 278981 && P.demo_pact_succ_sb.finger2 === 278395,
      'Shadow Demo: Demonheart Skullcap, Deepburn Mantle, Signet of Darkhallow in finger1 + Band of the Bound Wyrm in finger2 (2026-12-17 (round 364); Band of the Bound Wyrm + Signet of Darkhallow before, 2026-12-16 (round 363); Signet of Darkhallow + Band of the Bound Wyrm before, 2026-12-16 rerun (round 362); Tempestwing Circlet, Demonheart Spaulders, Warden\'s Signet of Brilliance before that), Demonheart Robes, Gloves of Distant Self with Haste +1% (2026-12-15 rerun), Moonwake Bands, Leggings of Overwhelming Power (2026-12-14 rerun)');
    T.ok(P.demo_pact_fire.head === 280887 && P.demo_pact_fire.shoulder === 278946 && P.demo_pact_fire.back === 278270 && P.demo_pact_fire.chest === 280883 && P.demo_pact_fire.hands === 278971 && P.demo_pact_fire.legs === 280886 && P.demo_pact_fire.feet === 280889 && P.demo_pact_fire.finger1 === 278981 && P.demo_pact_fire.finger2 === 278395,
      'Fire Demo: Demonheart Skullcap, Robes, Leggings and Boots, the user\'s pick (2026-12-25 (round 398): equal on a boss of no kind, +17.6 against a Demon; Robe of Withered Boughs + Wildweave Pants before; the Skullcap and Boots 2026-12-17 (round 365); Crown of the Hollow Queen + Shriekstep Slippers before, now the feet ▲ of the BiS page), Deepburn Mantle, Decayer\'s Drape (2026-12-18 (round 368), +0.33 ± 0.09; Astral Veil before), Signet of Darkhallow + Band of the Bound Wyrm (2026-12-16 rerun (round 362); Demonheart Skullcap, Demonheart Spaulders, Decayer\'s Drape, Demonheart Leggings, Demonheart Boots, Band of the Bound Wyrm + Channeler\'s Ring before), Gloves of Distant Self (2026-12-15 rerun)');
    T.ok(INC.every(function (k) { return P[k].head === 280887 && P[k].shoulder === 280882 && P[k].back === 278270 && P[k].chest === 280883 && P[k].hands === 278971 && P[k].legs === 280886 && P[k].feet === 280889; }),
      'the Incinerate lists: Demonheart Skullcap, Spaulders, Robes, Leggings, Boots, Gloves of Distant Self (2026-12-16 rerun (round 362); Incinerate Pandemic Crown of the Hollow Queen, Robe of Withered Boughs, Dreadspun Legwraps before; Incinerate DS Robe of Withered Boughs, Demonheart Gloves before), Decayer\'s Drape (2026-12-14 rerun)');
    T.ok(INC.every(function (k) { return P[k].finger1 === 278981 && P[k].finger2 === 275982; }), 'Incinerate Pandemic and Incinerate DS: Signet of Darkhallow in finger1 + Warden\'s Signet of Brilliance in finger2 (2026-12-16 (round 363); Warden\'s Signet of Brilliance + Signet of Darkhallow before, 2026-12-16 rerun (round 362); Songstone of Ironforge before that)');
    T.ok(P.wrack_ds.head === 278280 && P.wrack_ds.shoulder === 278946 && P.wrack_ds.hands === 278971 && P.wrack_ds.finger1 === 278981 && P.wrack_ds.finger2 === 275982, 'Wrack DS: Tempestwing Circlet (2026-12-14 rerun), Gloves of Distant Self (2026-12-15 rerun), Deepburn Mantle, Signet of Darkhallow in finger1 + Warden\'s Signet of Brilliance in finger2 (2026-12-16 rerun (round 362); Demonheart Spaulders, Warden\'s Signet of Brilliance + Band of the Bound Wyrm before)');
    T.ok(KEYS.every(function (k) { return P[k].finger1 === 278981 || P[k].finger2 === 278981; }) && ['demo_pact_succ_sb', 'demo_pact_fire', 'wrack_ds'].every(function (k) { return P[k].shoulder === 278946; }),
      'Signet of Darkhallow in every list, Deepburn Mantle in Shadow Demo, Fire Demo and Wrack DS (2026-12-16 rerun (round 362): new Barrow Deeps items)');
    T.ok(P.demo_pact_succ_sb.trinket1 === 278304 && P.demo_pact_fire.trinket1 === 278304 && ['destro_incin_succ', 'destro_incin_ds', 'wrack_ds'].every(function (k) { return P[k].trinket1 === 18467; }),
      'Prism of Duality in both Demonology lists, Royal Seal of Eldre\'Thalas in the other three (2026-12-17 (round 365: Fire Demo takes it back with the Demonheart pair, +3.33 ± 0.27); Shadow Demo only before, 2026-12-17 (round 364: a full-power search; the two trinkets are close for both Demonology builds); Fire Demo only before, 2026-12-16 (round 363: Prism of Duality without curses / Bane of Doom); Shadow Demo Prism of Duality before, 2026-12-16 rerun (round 362); Fire Demo only before that, 2026-12-15 rerun; in four lists before that)');
    var dh = [280882, 280883, 280886, 280887, 280888, 280889], pieces = function (k) { return Object.keys(P[k]).filter(function (s) { return dh.indexOf(P[k][s]) >= 0; }).length; };
    T.eq(KEYS.map(pieces).join(','), '2,4,5,5,0', 'Demonheart Raiment pieces: 5 in both Incinerate lists, 4 for Fire Demo, 2 for Shadow Demo, none for Wrack DS (2026-12-25 (round 398): Fire Demo 4, the user\'s pick; 2,2,5,5,0 before, 2026-12-17 (round 365): Fire Demo 2, the user\'s pick; 2,0,5,5,0 before, 2026-12-16 rerun (round 362); 2,4,2,5,1 before, 2026-12-15 rerun; 2,5,5,5,2 before that)');

    // the lists = the BiS page's (private/bis-page/data.json, local only: the live page's data)
    var dj = src('../private/bis-page/data.json'), D = null;
    try { D = dj ? JSON.parse(dj) : null; } catch (e) { D = null; }
    if (!D || !D.p1) T.warn('private/bis-page/data.json not readable (local only): the lists are not compared with the page');
    else {
      T.group('round 334: = the BiS page\'s Phase 1 lists (data.json)');
      T.eq(D.p1.builds.map(function (b) { return b.key; }).join(','), KEYS.join(','), 'the page lists the same builds');
      D.p1.builds.forEach(function (b) {
        var srt = function (o) { var r = {}; Object.keys(o).sort().forEach(function (s) { r[s] = o[s]; }); return JSON.stringify(r); };
        T.eq(srt(P[b.key]), srt(b.slots), b.short + ': the same items in the same slots');
        var e = {}; Object.keys(b.ench).forEach(function (s) { var x = D.enchants[b.ench[s]]; e[s] = x && (x.id || x.name); });
        var pe = {}; Object.keys(PE[b.key]).forEach(function (s) { var x = PE[b.key][s]; pe[s] = x.custom ? x.custom.name : x; });   // round 400: Speed by its name
        T.eq(srt(pe), srt(e), b.short + ': the same enchants');
        T.ok(PAGE_BIS[b.key] && PAGE_BIS[b.key][1] === b.dps && WL.RACES[PAGE_BIS[b.key][0]].name === b.race, b.short + ': the page\'s DPS ' + b.dps + ' (' + b.race + ') as this test pins it');
      });
    }

    T.group('round 334: the generated gear (data/pre-bis-gear.js WL.P1_BIS_GEAR)');
    T.eq(Object.keys(G).join(','), KEYS.concat(['_common']).join(','), 'every list + _common');
    var c0 = WL.pageDefaultConfig();
    KEYS.forEach(function (k) {
      T.eq(JSON.stringify(G[k].slots), JSON.stringify(P[k]), k + ': the items of the list');
      var en = {}; Object.keys(PE[k]).forEach(function (s) { en[s] = typeof PE[k][s] === 'number' ? { id: PE[k][s] } : PE[k][s]; });
      T.eq(JSON.stringify(G[k].enchants), JSON.stringify(en), k + ': the enchants of the list');
      var sh = WL.gearSheet(gbOf(P[k], PE[k]), c0), ok = WL.GEAR_STAT_KEYS.every(function (st) { return Math.abs((G[k].sums[st] || 0) - Math.round((sh.items[st] + sh.sets[st] + sh.enchants[st]) * 100) / 100) < 1e-9; });
      T.ok(ok, k + ': the stat sums are the gear builder\'s (items, set bonuses, enchants): ' + JSON.stringify(G[k].sums));
      T.ok(G[k].sums.sp + (G[k].sums.shadowSp || 0) + (G[k].sums.fireSp || 0) > WL.PRE_BIS_GEAR[k].sums.sp + (WL.PRE_BIS_GEAR[k].sums.shadowSp || 0), k + ': more spell power than the Realistic list');
    });
    var cm = G._common, cmTwo = WL.ITEMS[cm.slots.mainHand] && WL.ITEMS[cm.slots.mainHand].slot === 'twoHand';
    T.ok(!(cmTwo && cm.slots.offHand) && Object.keys(cm.enchants).every(function (s) { return cm.slots[s]; }), '_common: a whole list (no off hand with a two-hander, enchants only on worn slots)');
    var gtxt = src('../data/pre-bis-gear.js'), gen = src('../tools/gen-pre-bis.js');
    if (!gtxt || !gen) T.warn('data/pre-bis-gear.js / tools/gen-pre-bis.js not readable (file://)');
    else {
      var iPre = gtxt.indexOf('WL.PRE_BIS_GEAR = {'), iMax = gtxt.indexOf('WL.MAX_BIS_GEAR = {'), iP1 = gtxt.indexOf('WL.P1_BIS_GEAR = {');
      T.ok(iPre > 0 && iMax > iPre && iP1 > iMax, 'the file: Realistic, Max, then Phase 1 BiS (written last, the parts before as they were)');
      T.ok(/cfg\.gearMode is 'p1Bis'/.test(gtxt) && /genList\('Phase 1 BiS', P1, WL\.P1_BIS_ENCHANTS/.test(gen), 'tools/gen-pre-bis.js writes it from WL.P1_BIS (genList, as the Max lists)');
    }
  });

  T.run('round 334: the gear mode and the fights', function () {
    var G = WL.P1_BIS_GEAR; if (!G) return;
    T.group('round 334: the page\'s default gear');
    T.eq(WL.PAGE_GEAR_MODE, 'p1Bis', 'WL.PAGE_GEAR_MODE = p1Bis (Realistic Pre-BiS rounds 211–333)');
    T.eq(WL.pageDefaultConfig().gearMode, 'p1Bis', 'the page\'s default settings start on Phase 1 BiS');
    T.ok(!('gearMode' in WL.DEFAULT_CONFIG), 'WL.DEFAULT_CONFIG still has no gear mode (the engine\'s own default gear)');
    T.ok(WL.gearListsFor('p1Bis') === G && WL.gearListsFor('preBis') === WL.PRE_BIS_GEAR && WL.gearListsFor('maxBis') === WL.MAX_BIS_GEAR && WL.gearListsFor(null) === null, 'WL.gearListsFor: p1Bis → WL.P1_BIS_GEAR (the other two as before, Custom none)');
    T.eq((WL.GEAR_LIST_MODES || []).join(','), 'p1Bis,preBis,maxBis', 'WL.GEAR_LIST_MODES in the quick setup\'s order');
    var c = WL.pageDefaultConfig();
    KEYS.forEach(function (k) {
      var g = WL.cfgFor(bk(k), c), ids = {};
      Object.keys(g.gearBuilder.slots).forEach(function (s) { ids[s] = g.gearBuilder.slots[s].id; });
      T.ok(g.gearMode === 'p1Bis:applied' && JSON.stringify(ids) === JSON.stringify(WL.P1_BIS[k]) && g.gear.sp === G[k].sums.sp, k + ': WL.cfgFor wears its Phase 1 list (' + g.gear.sp + ' SP)');
    });
    T.eq(WL.cfgFor({ key: 'mine_334', talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: [] }, c).gearBuilder.slots.head.id, G._common.slots.head, 'a build without a list wears the Phase 1 _common list');

    T.group('round 334: the effects reach the fight (as the BiS page measures them)');
    // 2026-12-14 rerun: Shadow Demo wears 2 Demonheart pieces now, so the 4 / 5 piece checks are Fire Demo's (5 pieces)
    // 2026-12-15 BiS rerun (round 361): Fire Demo wears 4 pieces now (Gloves of Distant Self), Incinerate DS 5: the 5 piece check is
    // Incinerate DS's, the 4 piece check stays Fire Demo's; Prism of Duality is Fire Demo's (Shadow Demo wears the Royal Seal now)
    // 2026-12-16 BiS rerun (round 362): both Incinerate lists wear 5 pieces, Fire Demo and Wrack DS none: the 4 piece check is
    // Incinerate DS's now (its 5 pieces include (4)); Prism of Duality in both Demonology lists
    // 2026-12-16 (round 363): Shadow Demo wears the Royal Seal again, the Prism check is Fire Demo's alone
    var sd = WL.cfgFor(bk('demo_pact_succ_sb'), c), fd = WL.cfgFor(bk('demo_pact_fire'), c), ip = WL.cfgFor(bk('destro_incin_succ'), c), ids = WL.cfgFor(bk('destro_incin_ds'), c), wr = WL.cfgFor(bk('wrack_ds'), c);
    T.ok(WL.gearTapPct(ids) === 20 && WL.gearTapPct(ip) === 20, 'Incinerate Pandemic and Incinerate DS: Demonheart Raiment (5): Life Tap +20% mana (2026-12-16 rerun (round 362); Incinerate DS only before, 2026-12-15 rerun; Fire Demo before that)');
    T.ok([sd, fd, wr].every(function (g) { return WL.gearTapPct(g) === 0; }), 'Shadow Demo, Fire Demo, Wrack DS (2 / 2 / 0 pieces): none (2026-12-17 (round 365): Fire Demo 2 pieces; 2 / 0 / 0 before, 2026-12-16 rerun (round 362); 2 / 4 / 1 pieces before, Incinerate Pandemic 2; 2026-12-15 rerun: Fire Demo and Incinerate Pandemic 5 pieces before; 2026-12-14 rerun: Shadow Demo 5 pieces before)');
    T.eq(WL.trinketEquipFx(ids).length, 0, 'Demonheart Raiment (4): no spell power without a Boss type (the default: not set)');
    var idsD = JSON.parse(JSON.stringify(ids)); idsD.fight.bossType = 'demon';
    T.ok(WL.trinketEquipFx(idsD).some(function (x) { return /Demonheart Raiment \(4\)/.test(x.name) && x.sp === 21; }), '… +21 spell power with Boss type Demon (Incinerate DS, 5 pieces; 2026-12-16 rerun (round 362); Fire Demo with 4 pieces before)');
    var hasPrism = function (g) { return WL.equippedTrinkets(g).some(function (x) { return x.fx && x.fx.proc && /Prism of Duality/.test(x.fx.name); }); };
    T.ok(hasPrism(sd) && hasPrism(fd), 'Prism of Duality\'s proc is worn (Shadow Demo and Fire Demo: 2026-12-17 (round 365); Shadow Demo only before, 2026-12-17 (round 364); Fire Demo only before, 2026-12-16 (round 363); Shadow Demo and Fire Demo before, 2026-12-16 rerun (round 362); Fire Demo only before that; Shadow Demo before the 2026-12-15 rerun)');
    // 2026-12-14 rerun: the Soulrip Staff with +65 Spell Power (no enchant effect) in every list, its proc in the fight (round 342:
    // Shadow Demo Revelation on Sageblade + Therazane's Touch, no item effect). 2026-12-15 BiS rerun: the Incinerate lists wield
    // Key to the Kingdom (no item effect). 2026-12-16 BiS rerun (round 362): the Soulrip Staff in four lists, Incinerate DS Parallax
    // (no item effect)
    // Round 374: Band of the Bound Wyrm's +12 against Demons (Shadow / Fire Demo) is an equip effect that holds only with Boss
    // type Demon: left out here (the page's fights have no boss type).
    T.ok(KEYS.every(function (k) { var g = WL.cfgFor(bk(k), c), it = WL.equippedItemFx(g).filter(function (x) { return !(x.fx.equip && x.fx.equip.vs); }); return !WL.equippedEnchantFx(g).length && (k === 'destro_incin_ds' ? !it.length : it.length === 1 && it[0].id === 278229 && it[0].fx.proc); }),
      'every list: no weapon enchant effect; the Soulrip Staff\'s proc in the fight, Incinerate DS (Parallax) no item effect (2026-12-16 rerun (round 362); the Incinerate lists Key to the Kingdom before, 2026-12-15 rerun; the Soulrip Staff in every list before that, 2026-12-14; Shadow Demo Revelation on Sageblade before that)');
    // the BiS page's way (private/bis-page alts-lib cfgOf): page defaults without a gear mode, the list in the gear builder,
    // the sheet from WL.gearSheet — the same fights, bit for bit
    KEYS.forEach(function (k) {
      var b = bk(k), race = PAGE[k][0], a = WL.pageDefaultConfig(), p = WL.pageDefaultConfig(); delete p.gearMode;
      var gb = gbOf(WL.P1_BIS[k], WL.P1_BIS_ENCHANTS[k]), sh = WL.gearSheet(gb, p);
      WL.GEAR_STAT_KEYS.forEach(function (s) { p.gear[s] = sh.sheet[s]; }); p.gear.critIncludesAll = false; p.gearBuilder = gb;
      a.fight.iterations = p.fight.iterations = 60;
      var ra = WL.simulate(b, race, a, { log: false }), rp = WL.simulate(b, race, p, { log: false });
      T.eq(ra.dps, rp.dps, b.short + ' (' + race + '): Phase 1 BiS mode = the BiS page\'s gear builder fights (60 fights, ' + ra.dps.toFixed(1) + ' DPS)');
    });
    var DR = WL.DEFAULT_RESULTS;
    if (DR && DR.keys) KEYS.forEach(function (k) {
      var r = DR.results.filter(function (x, i) { return DR.keys[i] === k && x.race === PAGE[k][0]; })[0];
      T.ok(r && Math.abs(r.dps - PAGE[k][1]) < 0.05, bk(k).short + ': the shipped results (1,000 fights, ' + PAGE[k][0] + ') = the BiS page\'s ' + PAGE[k][1] + ' DPS', r ? r.dps.toFixed(2) : 'no row');
    });
  });

  T.run('round 334: settings codes and share links', function () {
    T.group('round 334: settings codes');
    ['p1Bis', 'preBis', 'maxBis'].forEach(function (m) {
      var s = WL.settingsSnapshot(modeCfg(m));
      T.ok(s.gm === m && !s.gear && !s.gb, m + ': the code says so; no gear values or items in it');
      ['p1Bis', 'preBis', 'maxBis', null].forEach(function (into) {
        var back = modeCfg(into); WL.applySettings(back, WL.decodeSettings(WL.encodeSettings(modeCfg(m))));
        T.eq(back.gearMode, m, m + ' code into ' + (into || 'Custom') + ' settings: loads as ' + m);
      });
    });
    // a code of round 333 (Realistic Pre-BiS, the default then): the same format, gm 'preBis'
    var old = WL.settingsSnapshot(modeCfg('preBis')), oldCode = WL.SETTINGS_CODE_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(old))));
    var oc = WL.pageDefaultConfig(); WL.applySettings(oc, WL.decodeSettings(oldCode));
    T.eq(oc.gearMode, 'preBis', 'a settings code from before round 334 (Realistic Pre-BiS) still loads as Realistic Pre-BiS, not the new default');
    var cu = modeCfg(null); cu.gear.sp = 345; var cc = WL.pageDefaultConfig(); WL.applySettings(cc, WL.decodeSettings(WL.encodeSettings(cu)));
    T.ok(cc.gearMode === null && cc.gear.sp === 345, 'a Custom code: your own gear');
    T.ok(/^Phase 1 BiS gear/.test(WL.describeSettings(WL.settingsSnapshot(WL.pageDefaultConfig()))), 'the batch list names it: ' + WL.describeSettings(WL.settingsSnapshot(WL.pageDefaultConfig())).split(' · ')[0]);

    T.group('round 334: share links');
    T.ok(WL.sharePayload && WL.shareSnapshot, 'WL.sharePayload and WL.shareSnapshot exist');
    if (!WL.sharePayload || !WL.shareSnapshot) return;
    T.eq(JSON.stringify(WL.settingsDiff(WL.settingsSnapshot(WL.pageDefaultConfig()))), '{}', 'the default settings differ in nothing');
    var p0 = WL.sharePayload(WL.settingsSnapshot(WL.pageDefaultConfig()));
    T.ok(p0.v === 1 && p0.g === 'p1Bis' && p0.f === WL.defaultsMark() && JSON.stringify(p0.d) === '{}', 'a new link carries the page\'s default gear mode (g: p1Bis)');
    T.eq(WL.shareSnapshot(p0).gm, 'p1Bis', '… and opens in Phase 1 BiS');
    ['preBis', 'maxBis'].forEach(function (m) {
      var p = WL.sharePayload(WL.settingsSnapshot(modeCfg(m)));
      T.ok(p.d.gm === m && WL.shareSnapshot(p).gm === m && !WL.shareSnapshot(p).gear, 'a new link of ' + m + ': gm in the differences, opens in it');
    });
    var c120 = WL.pageDefaultConfig(); c120.fight.duration = 120; c120.gearMode = 'preBis';
    var dOld = WL.settingsDiff(WL.settingsSnapshot(c120), (function () { var b = WL.defaultSnapshot(); b.gm = 'preBis'; return b; })());   // as a round-333 page made it: gm was its default, not carried
    T.ok(!('gm' in dOld) && dOld.fight.duration === 120, 'an old link (rounds 211–333) left out its default gear mode');
    var sOld = WL.shareSnapshot({ v: 1, d: dOld, f: 'old' });
    T.ok(sOld.gm === 'preBis' && sOld.fight.duration === 120 && !sOld.gear, 'it still opens in Realistic Pre-BiS (and its 120 s), not in today\'s default');
    var sOldMax = WL.shareSnapshot({ v: 1, d: { gm: 'maxBis' }, f: 'old' }), sOldCu = WL.shareSnapshot({ v: 1, d: { gm: 'custom', gear: { sp: 222 } }, f: 'old' });
    T.ok(sOldMax.gm === 'maxBis' && sOldCu.gm === 'custom' && sOldCu.gear.sp === 222, 'an old link that named its gear mode keeps it (Max Pre-BiS, Custom)');
    var full = WL.settingsSnapshot(modeCfg('maxBis'));
    T.eq(WL.shareSnapshot({ v: 1, s: full }).gm, 'maxBis', 'a full snapshot (s) is taken as it is');
    var app = src('../app/app.js'), ls = src('../app/layout-switch.js');
    if (app && ls) T.ok(/p = WL\.sharePayload\(WL\.settingsSnapshot\(c\)\)/.test(app) && /var snap = WL\.shareSnapshot\(p\)/.test(app) && /g: WL\.PAGE_GEAR_MODE/.test(ls), 'the page makes and opens links with them (app.js; layout-switch.js carries g too)');
  });

  T.run('round 334: the labels (both layouts)', function () {
    var html = src('../classic.html'), nhtml = src('../index.html'), app = src('../app/app.js');
    var col = src('../app/new/column.js'), gear = src('../app/new/gear.js'), head = src('../app/new/header.js'), dx = src('../app/new/dock-extra.js');
    if (!html || !nhtml || !app) { T.warn('the page files are not readable (file://)'); return; }
    T.group('round 334: classic.html');
    var order = function (t, attr) { var bar = (t.match(new RegExp('aria-label="Gear(?: preset)?">((?:(?!</span>)[\\s\\S])*?' + attr + '=[\\s\\S]*?)</span>')) || [])[1] || ''; return (bar.match(new RegExp(attr + '="(\\w+)"', 'g')) || []).map(function (s) { return s.replace(/.*="|"/g, ''); }).join(','); };
    T.eq(order(html, 'data-qgear'), 'p1bis,prebis,maxbis,custom', 'quick setup: Phase 1 BiS first, then Realistic Pre-BiS, Max Pre-BiS, Custom');
    T.ok(/data-qgear="p1bis"[^>]*>Phase 1 BiS</.test(html), 'the button reads "Phase 1 BiS"');
    T.ok(/Default gear: Phase 1 BiS — every build in its own Phase 1 best-in-slot list, raid loot included/.test(html) && !/Default gear: Realistic Pre-BiS/.test(html), 'the Stats panel\'s help: the default gear is Phase 1 BiS');
    T.group('round 334: index.html (generated by tools/build-new-html.js)');
    T.eq(order(nhtml, 'data-qgear'), 'p1bis,prebis,maxbis,custom', 'Builds toolbar: Phase 1 BiS first');
    T.eq(order(nhtml, 'data-gmode'), 'p1bis,prebis,maxbis,custom', 'Gear tab\'s mode buttons: Phase 1 BiS first');
    T.ok(/Default gear: Phase 1 BiS/.test(nhtml) && !/Default gear: Realistic Pre-BiS/.test(nhtml), 'its help: the default gear is Phase 1 BiS');
    T.group('round 334: the scripts');
    T.ok(/function listName\(mode\) \{ return mode === 'p1Bis' \? 'Phase 1 BiS'/.test(app) && /c\.gearMode === 'p1Bis' \|\| c\.gearMode === 'preBis' \|\| c\.gearMode === 'maxBis'/.test(app), 'app.js: listMode / listName know Phase 1 BiS');
    T.ok(/'qgear:p1bis':/.test(app) && /which === 'p1bis' \? 'p1Bis'/.test(app) && /cfg\.gearMode === 'p1Bis' \? 'p1bis'/.test(app), 'app.js: its tooltip, the button sets p1Bis, the button lights up');
    T.ok(/p1Bis: 'Phase 1 BiS'/.test(col) && /LIST_MODES = \{ p1Bis: 1/.test(col), 'new/column.js: the gear mode names and list modes');
    T.ok(/c\.gearMode === 'p1Bis' \? 'Phase 1 BiS: every build in its own list, raid loot included'/.test(gear), 'new/gear.js: the gear mode in words');
    T.ok(/c\.gearMode === 'p1Bis' \? 'Phase 1 BiS'/.test(head) && /g === 'p1Bis' \|\| g === 'preBis'/.test(dx), 'new/header.js and new/dock-extra.js');
    T.group('round 334: the gear builder\'s list loader (app.js renderGbSets / gbSetLoad)');
    T.ok(/<optgroup label="Phase 1 BiS \(raid loot included\)">/.test(app) && /'<option value="p1:' \+ b\.key \+ '">Phase 1 BiS · '/.test(app), 'the menu: a Phase 1 BiS group first (p1:<build>)');
    T.ok(/\/\^p1:\/\.test\(v\) && \(WL\.P1_BIS_GEAR \|\| \{\}\)\[v\.slice\(3\)\]/.test(app), 'loading one puts on its items and its enchants');
  });

  // Live: classic.html in a frame — the quick setup lights Phase 1 BiS, and the loader's Phase 1 list puts on its items and enchants.
  var SITE = (function () { try { return new URL('../', document.currentScript.src).href; } catch (e) { return '../'; } })();
  T.async('round 334: live (classic.html)', function (done) {
    if (location.protocol === 'file:') { T.warn('round 334 live: needs a web server'); done(); return; }
    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var f = document.createElement('iframe');
    f.style.cssText = 'position:absolute;left:-9999px;top:0;width:1400px;height:900px;border:0'; f.setAttribute('aria-hidden', 'true');
    document.body.appendChild(f);
    (async function () {
      f.src = SITE + 'classic.html';
      var w = null, t0 = Date.now();
      while (Date.now() - t0 < 45000) {
        await sleep(100);
        try { var x = f.contentWindow; if (x.document.readyState === 'complete' && x.WL && x.WL.APP && x.WL.APP.results.length && !x.WL.APP.running) { x.Storage.prototype.setItem = function () { }; await sleep(500); w = x; break; } } catch (e) { /* loading */ }
      }
      T.group('round 334 (live): classic.html');
      T.ok(!!w, 'classic.html opens in a frame and gets ready');
      if (!w) return;
      var d = w.document, q = d.querySelector('#quickbar button[data-qgear="p1bis"]');
      T.ok(q && q.getAttribute('aria-pressed') === 'true', 'the page starts with Phase 1 BiS lit');
      T.ok(q && /Phase 1 best-in-slot gear, raid loot included/.test(q.title), 'its tooltip', q && q.title);
      var sel = d.getElementById('gbSetSel'), opts = sel ? Array.prototype.map.call(sel.options, function (o) { return o.value; }) : [];
      T.eq(opts.filter(function (v) { return /^p1:/.test(v); }).join(','), KEYS.map(function (k) { return 'p1:' + k; }).join(','), 'the loader offers every Phase 1 list');
      T.ok(opts.indexOf('p1:demo_pact_succ_sb') >= 0 && opts.indexOf('p1:demo_pact_succ_sb') < opts.indexOf('bis:demo_pact_succ_sb'), '… before the Pre-raid BiS lists');
      sel.value = 'p1:wrack_ds'; sel.dispatchEvent(new w.Event('change', { bubbles: true }));
      var ld = d.getElementById('gbSetLoad'); if (ld) ld.click();
      await sleep(300);
      var g = w.WL.APP.cfg.gearBuilder, ids = {}, en = {};
      Object.keys(g.slots || {}).forEach(function (s) { if (g.slots[s]) ids[s] = g.slots[s].id; });
      Object.keys(g.enchants || {}).forEach(function (s) { if (g.enchants[s] && ids[s]) en[s] = g.enchants[s].custom ? JSON.stringify(g.enchants[s]) : g.enchants[s].id; });
      var want = {}; Object.keys(WL.P1_BIS.wrack_ds).forEach(function (s) { want[s] = WL.P1_BIS.wrack_ds[s]; });
      var same = function (a, b) { return Object.keys(a).sort().join() === Object.keys(b).sort().join() && Object.keys(a).every(function (k) { return a[k] === b[k]; }); };
      T.ok(g.on && same(ids, want), 'loading "Phase 1 BiS · Wrack DS" puts on its items', JSON.stringify(ids));
      var wantE = {}; Object.keys(WL.P1_BIS_ENCHANTS.wrack_ds).forEach(function (s) { var e = WL.P1_BIS_ENCHANTS.wrack_ds[s]; wantE[s] = typeof e === 'number' ? e : JSON.stringify(e); });   // round 400: the boots' Speed has no id
      T.ok(same(en, wantE), '… and its enchants', JSON.stringify(en));
    })().catch(function (e) { T.ok(false, 'round 334 live test stopped', String(e && e.stack || e)); }).then(function () {
      if (f.parentNode) f.parentNode.removeChild(f);
      done();
    });
  });
})();
