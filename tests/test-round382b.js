// Round 382: the side of an item (it.side) comes from the item data (tools/gen-items.js sideOf): the factions of its tooltip, the
// rank pair of the PvP weapons, two quests. "What should I get next?" and the pre-raid page's alternatives read the same side, and
// the page (private/bis-page, local only) says "PvP rank reward" / "PvP reward" for PvP pieces instead of "Raid drop, boss not known yet".
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var I = WL.ITEMS, side = function (id) { return I[id] ? I[id].side || '' : 'missing'; };

  T.run('round 382: the side of an item', function () {
    T.group('round 382: the side of an item (data/item-db.js)');
    [[271953, 'Alliance', 'Theramore Shoulderpads'], [272103, 'Horde', 'Darkspear Shoulderpads'], [19101, 'Horde', 'Whiteout Staff'], [19102, 'Alliance', 'Crackling Staff'],
     [20220, 'Horde', 'Ironbark Staff (The Defilers)'], [20069, 'Alliance', 'Ironbark Staff (The League of Arathor)'], [22747, 'Horde', "Outrider's Silk Leggings"], [22752, 'Alliance', "Sentinel's Silk Leggings"],
     [271903, 'Alliance', 'Enriched Seal'], [272061, 'Horde', 'Darkspear Voodoo Seal'], [272603, 'Horde', "Premier High Warlord's War Staff"], [272850, 'Alliance', "Premier Grand Marshal's Stave"],
     [274968, 'Horde', "Premier Senior Sergeant's Insignia"], [274969, 'Alliance', "Premier Master Sergeant's Insignia"], [270225, 'Horde', 'Jewel of the Guard Captain'], [270276, 'Alliance', 'Cleansed Vilebranch Icon'],
     [12545, 'Horde', 'Eye of Orgrimmar'], [12543, 'Alliance', 'Songstone of Ironforge'], [12548, 'Alliance', "Magni's Will (the same quest)"]
    ].forEach(function (x) { T.eq(side(x[0]), x[1], x[2] + ': ' + x[1]); });
    [[19309, 'Tome of Shadow Force (Stormpike or Frostwolf)'], [19315, "Therazane's Touch"], [19595, "Dryad's Wrist Bindings (Silverwing or Warsong)"], [21565, 'Rune of Perfection'],
     [274746, "Sea Giant's Toe Ring (Booty Bay)"], [274417, 'Barkskin Baubles (Barkskin Burrow, no side known)'], [276202, 'Disengagement Ring (Powderfuse, no side known)'],
     [275982, "Warden's Signet of Brilliance (The Watchers)"], [272578, "Premier Sergeant's Cloak (one rank for both)"]
    ].forEach(function (x) { T.eq(side(x[0]), '', x[1] + ': both sides'); });
    var ids = Object.keys(I), bad = ids.filter(function (i) { return I[i].side && I[i].side !== 'Alliance' && I[i].side !== 'Horde'; });
    T.eq(bad.join(), '', 'only Alliance, Horde or nothing');
    if (!WL.nextGearSide) return;
    // The name rule and the item data never disagree
    bad = ids.filter(function (i) { var c = Object.assign({}, I[i]); delete c.side; var n = WL.nextGearSide(c); return I[i].side && n && n !== I[i].side; });
    T.eq(bad.join(), '', 'the names say the same side as the item data');
    // Same stats, same item level, one twin per side
    T.ok(JSON.stringify(I[271953].stats) === JSON.stringify(I[272103].stats) && JSON.stringify(I[19101].stats) === JSON.stringify(I[19102].stats), 'the twins have the same stats');
    var P = { phase: 1, raid: true }, on = function (id, f) { return WL.nextGearListed(id, I[id], { phase: P.phase, raid: P.raid, faction: f }); };
    T.ok(!on(271953, 'Horde') && on(271953, 'Alliance') && on(272103, 'Horde') && !on(272103, 'Alliance'), '"What should I get next?": Theramore Shoulderpads for the Alliance, Darkspear Shoulderpads for the Horde');
    T.ok(!on(19102, 'Horde') && on(19101, 'Horde') && on(19102, 'Alliance') && !on(19101, 'Alliance'), 'Whiteout Staff for the Horde, Crackling Staff for the Alliance');
    T.ok(on(19315, 'Horde') && on(19315, 'Alliance') && on(19595, 'Horde') && on(19595, 'Alliance'), 'what both sides can buy is offered to both');
    T.ok(on(271953, '') && on(272103, ''), 'no side chosen: both twins');
    // The built-in lists: Incinerate DS is a Gnome's, the others are for the Horde races; no piece of the other side in any
    bad = [];
    ['PRE_RAID_BIS', 'MAX_PRE_RAID_BIS', 'P1_BIS'].forEach(function (n) { var L = WL[n] || {}; Object.keys(L).forEach(function (k) { var s = L[k].slots || L[k]; Object.keys(s).forEach(function (q) { if (I[s[q]] && WL.nextGearSide(I[s[q]]) === (k === 'destro_incin_ds' ? 'Horde' : 'Alliance')) bad.push(n + ' ' + k + ' ' + q); }); }); });
    T.eq(bad.join(', '), '', 'no item of the other side in the built-in lists');
    if (WL.MAX_PRE_RAID_BIS) [[22752, 22747], [272850, 272603]].forEach(function (p) { T.eq(JSON.stringify(I[p[0]].stats), JSON.stringify(I[p[1]].stats), I[p[0]].name + ' = ' + I[p[1]].name); });
  });

  T.run('round 382: the tooltips and the side', function () {
    T.group('round 382: the tooltips and the side (data/item-tips.js)');
    var tips = WL.ITEM_TIPS; if (!tips) { var t = src('../data/item-tips.js'); if (t) { var w = {}; new Function('window', 'WL', t)(w, w.WL = {}); tips = w.WL.ITEM_TIPS; } }
    if (!tips) { T.warn('data/item-tips.js not readable here'); return; }
    var F = { 'Stormpike Guard': 'Alliance', 'Silverwing Sentinels': 'Alliance', 'The League of Arathor': 'Alliance', 'Theramore Expeditionary Force': 'Alliance',
      'Frostwolf Clan': 'Horde', 'Warsong Outriders': 'Horde', 'The Defilers': 'Horde', 'Darkspear Raiders': 'Horde' }, n = 0, bad = [];
    Object.keys(I).forEach(function (id) {
      var x = String(tips[id] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), s = {};
      Object.keys(F).forEach(function (f) { if (x.indexOf('Requires ' + f + ' - ') >= 0) s[F[f]] = 1; });
      var k = Object.keys(s); if (!k.length) return; n++;
      if (side(id) !== (k.length === 1 ? k[0] : '')) bad.push(id + ' ' + I[id].name);
    });
    T.ok(n > 100, 'items that need a reputation of one side: ' + n);
    T.eq(bad.join(', '), '', 'each has that side; both sides named = none');
  });

  T.run('round 382: the pre-raid page (private/bis-page, local only)', function () {
    T.group('round 382: the pre-raid page');
    var B = '../private/bis-page/', dj = src(B + 'data.json'), tp = src(B + 'template.html'), lib = src(B + 'alts-lib.js'), gh = src(B + 'github/index.html'), art = src(B + 'pre-raid-bis.html');
    if (!dj || !tp || !lib) { T.warn('private/bis-page not readable here (not in the repository, or file://)'); return; }
    var D = JSON.parse(dj), IT = D.items, all = D.builds.concat((D.p1 || {}).builds || []), bad = [], reps = [], n = 0, not = 'Alliance';
    var see = function (id, where) { if (!id || !I[id]) return; n++; if (WL.nextGearSide(I[id]) === not) bad.push(where + ': ' + I[id].name); };
    all.forEach(function (b, i) {
      not = /^(Gnome|Human)$/.test(b.race) ? 'Horde' : 'Alliance';     // by the list's race (round 388: Incinerate DS Undead in Phase 1, Gnome pre-raid)
      var l = i < D.builds.length ? 'pre ' : 'p1 ';
      Object.keys(b.slots).forEach(function (s) { see(b.slots[s], l + b.key + ' ' + s); });
      Object.keys(b.alts).forEach(function (s) { var a = b.alts[s]; [a.up].concat(a.alts || []).forEach(function (x) { if (!x) return;
        see(x.id, l + b.key + ' ' + s); see(x.oh, l + b.key + ' ' + s); (x.with || []).forEach(function (w) { see(w.id, l + b.key + ' ' + s); });
        if ((x.minus || []).some(function (m) { return /reputation \d/.test(m); })) reps.push(l + b.key + ' ' + s + ' ' + x.id); }); });
      ((b.setWorth || {}).sets || []).forEach(function (q) { q.steps.forEach(function (t) { (t.changes || []).forEach(function (c) { see(c[2], l + b.key + ' ' + q.name); }); }); });
    });
    not = 'Alliance';
    [D.trinkets, (D.p1 || {}).trinkets].forEach(function (t) { Object.keys((t || {}).meta || {}).forEach(function (id) { see(id, 'Trinkets tab'); }); });
    T.ok(n > 500, 'main items, upgrades, alternatives, set pieces and trinkets looked at: ' + n);
    T.eq(bad.join(', '), '', 'none that only the other side can wear');
    T.eq(reps.join(', '), '', 'every reputation has its name');
    T.ok(/const s = WL\.nextGearSide\(it\)/.test(lib) && !/ALLIANCE_REP/.test(lib), 'alts-lib.js reads the side as the sim does');
    // Sources
    var NOSRC = 'Raid drop, boss not known yet', m = /function srcOf\(id\) \{[^\n]*\}/.exec(tp), srcOf = m && new Function('IT', 'NOSRC', m[0] + '; return srcOf;')(IT, NOSRC);
    T.ok(!!srcOf, 'template.html srcOf can be run against data.json'); if (!srcOf) return;
    T.eq(srcOf(272603), 'PvP rank reward', "Premier High Warlord's War Staff: PvP rank reward");
    T.eq(srcOf(272554), 'PvP rank reward', "Premier Centurion's Felweave Boots: PvP rank reward");
    T.eq(srcOf(272548), 'PvP reward', 'Premier Felweave Robe (no rank in its data): PvP reward');
    bad = Object.keys(IT).filter(function (id) { return srcOf(id) === NOSRC && !(I[id] && I[id].raid); });
    T.eq(bad.join(), '', '"' + NOSRC + '" only on items the data places in a raid');
    bad = Object.keys(IT).filter(function (id) { return I[id] && I[id].src === 'pvp' && (srcOf(id) === NOSRC || srcOf(id) === 'Source not listed'); });
    T.eq(bad.join(), '', 'every PvP piece on the page has a source');
    T.ok([gh, art].every(function (h) { return h.indexOf('PvP rank reward') >= 0 && h.indexOf('"271953":') < 0; }), 'both builds of the page (GitHub, artifact) carry it');
  });
})();
