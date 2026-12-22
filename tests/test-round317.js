// Round 317 tests — the user, 2026-12-03: "can we have a setting to pick the ranks for spells used in the APL", then "per
// build per spell as you recommend, but give nightfall the setting too".
//  * data/spells.js: WL.SPELL_RANKS (every rank, Forever client build 1.60.1.71139), WL.spellsFor(cfg, build) merges the
//    build's ranks (build.ranks = { <spell>: <rank>, nightfall: <Shadow Bolt rank under Shadow Trance> }; missing = "Highest").
//  * engine/spelltable.js: the table at the build's ranks; shadowBolt.nf = the Nightfall rank's entry.
//  * engine/sim.js: a Shadow Bolt cast under Shadow Trance pays, deals and logs the Nightfall rank (cost checks, landing,
//    DoT end-of-fight check); log entries carry `rank` for a rank other than "Highest".
//  * engine/custom-builds.js: build codes (rk), WL.cleanRanks, WL.rankableSpells, validation; engine/apl-io.js: the ids of the
//    build's ranks (the Nightfall rank on a row that needs Shadow Trance), and the import reads them back into build.ranks.
(function () {
  var ENGINE = ['id', 'rank', 'base', 'coef', 'tickBase', 'tickCoef', 'tickEvery', 'duration', 'cast', 'cost', 'cd', 'manaBase', 'healthCost', 'effectSpell'];
  function withRanks(key, ranks, edit) { var b = key === 'demo_pact_succ_sb' ? WL.oldShadowDemo() : JSON.parse(JSON.stringify(WL.findBuild(key))); if (ranks) b.ranks = ranks; if (edit) edit(b); return b; }
  function run(b, seed, c) { return WL.simulateOnce(b, 'human', c || WL.DEFAULT_CONFIG, { seed: seed || 11, duration: 600, log: true }); }
  function sig(r) { return r.dps + '|' + JSON.stringify(r.bySpell) + '|' + JSON.stringify(r.log); }
  var bookCfg = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); bookCfg.options.bookRanks = true;

  T.run('round 317: spell ranks per build', function () {
    T.group('round 317: the rank data');
    Object.keys(WL.SPELL_RANKS).forEach(function (k) {
      var l = WL.SPELL_RANKS[k], s = WL.SPELLS[k];
      T.ok(!!s, k + ': a spell of the sim');
      if (!s) return;
      T.ok(l.length > 1, k + ': ' + l.length + ' ranks');
      T.ok(l.every(function (r, i) { return !i || r.rank > l[i - 1].rank; }), k + ': lowest first');
      var top = WL.highestRank(k, WL.DEFAULT_CONFIG);
      var bad = ENGINE.filter(function (f) { return top[f] !== undefined && s[f] !== undefined && top[f] !== s[f]; }).concat(ENGINE.filter(function (f) { return f !== 'rank' && s[f] !== undefined && top[f] === undefined && ['range'].indexOf(f) < 0 && !(f === 'cd' && !s[f]) && !(f === 'duration' && s.kind === 'direct'); }));
      T.ok(top.id === s.id && !bad.length, k + ': the top trainer rank (Rank ' + top.rank + ', ' + top.id + ') is WL.SPELLS' + (bad.length ? ' — differs in ' + bad.join(', ') : ''));
      var bk = WL.highestRank(k, bookCfg), BS = WL.spellsFor(bookCfg)[k];
      var badB = ENGINE.filter(function (f) { return bk[f] !== undefined && BS[f] !== undefined && bk[f] !== BS[f]; });
      T.ok(bk.id === BS.id && !badB.length, k + ': "Highest" with the book option (Rank ' + bk.rank + ') is the book table' + (badB.length ? ' — differs in ' + badB.join(', ') : ''));
      l.forEach(function (r) {
        if (!r.lvl) return;
        var v = r.base != null ? r.base : r.tickBase != null ? r.tickBase : r.manaBase;
        T.eq(WL.levelValue(r.lvl), v, k + ' Rank ' + r.rank + ': the value at 60 is its per-level formula');
      });
    });
    Object.keys(WL.BOOK_RANKS).forEach(function (k) {
      var b = WL.BOOK_RANKS[k], r = WL.rankEntry(k, b.rank);
      T.ok(!!r && !!r.book && Object.keys(b).every(function (f) { return f === 'book' || r[f] === b[f]; }), k + ': the book rank ' + b.rank + ' is in the list, marked as a book');
    });
    T.ok(!WL.SPELL_RANKS.curseOfElements && !WL.SPELL_RANKS.wrack, 'no list for Curse of the Elements (its resistance cut is a setting) or one-rank spells');

    T.group('round 317: WL.spellsFor(cfg, build)');
    var before = JSON.stringify(WL.SPELLS);
    T.ok(WL.spellsFor(WL.DEFAULT_CONFIG) === WL.SPELLS && WL.spellsFor(WL.DEFAULT_CONFIG, WL.findBuild('wrack_ds')) === WL.SPELLS, 'no ranks: WL.SPELLS itself');
    T.ok(WL.spellsFor(bookCfg, WL.findBuild('wrack_ds')) === WL.spellsFor(bookCfg), 'no ranks, book option: the book table itself');
    T.ok(WL.spellsFor(WL.DEFAULT_CONFIG, { ranks: { shadowBolt: 9, corruption: 6 } }) === WL.SPELLS, 'ranks at "Highest" named: still WL.SPELLS');
    T.ok(WL.spellsFor(bookCfg, { ranks: { shadowBolt: 10 } }) === WL.spellsFor(bookCfg), 'the book rank named with the option on: the book table');
    var S5 = WL.spellsFor(WL.DEFAULT_CONFIG, { ranks: { shadowBolt: 5, corruption: 3 } });
    T.ok(S5 !== WL.SPELLS && S5 === WL.spellsFor(WL.DEFAULT_CONFIG, { ranks: { corruption: 3, shadowBolt: 5 } }), 'picked ranks: a table of its own, cached');
    T.ok(S5.shadowBolt.base === 84 && S5.shadowBolt.cost === 160 && S5.shadowBolt.id === 1106 && S5.shadowBolt.rank === 5 && S5.shadowBolt.rankPicked && S5.shadowBolt.name === 'Shadow Bolt' && S5.shadowBolt.projectile, 'Shadow Bolt Rank 5: its numbers, the rest of the spell kept');
    T.ok(S5.corruption.tickBase === 22 && S5.corruption.duration === 18 && S5.corruption.cost === 100 && S5.immolate === WL.SPELLS.immolate, 'Corruption Rank 3; Immolate untouched (the same object)');
    T.ok(!!S5.shadowBolt.nf && S5.shadowBolt.nf.rank === 9 && !S5.shadowBolt.nf.rankPicked, 'a lower filler rank: Nightfall stays at "Highest" (Rank 9)');
    var R2 = WL.spellsFor(WL.DEFAULT_CONFIG, { ranks: { shadowBolt: 2 } }).shadowBolt;
    T.ok(R2.cast === 2.2 && R2.coef === 0.629 && R2.base === 24.5, 'Shadow Bolt Rank 2: 2.2 s cast, coefficient 0.629 (no low-rank penalty)');
    var NF = WL.spellsFor(WL.DEFAULT_CONFIG, { ranks: { nightfall: 3 } });
    T.ok(NF.shadowBolt !== WL.SPELLS.shadowBolt && NF.shadowBolt.base === 251 && NF.shadowBolt.nf.base === 43 && NF.shadowBolt.nf.rank === 3 && NF.shadowBolt.nf.rankPicked, 'Nightfall Rank 3: the filler stays Rank 9, .nf is Rank 3');
    T.ok(WL.spellsFor(WL.DEFAULT_CONFIG, { ranks: { shadowBolt: 5, nightfall: 5 } }).shadowBolt.nf === undefined, 'the same rank for both: no .nf');
    var LT = WL.spellsFor(WL.DEFAULT_CONFIG, { ranks: { lifeTap: 4 } }).lifeTap;
    T.ok(LT.manaBase === 220 && LT.healthCost === 220 && LT.id === 11687, 'Life Tap Rank 4: 220 mana for 220 health');
    var HF = WL.spellsFor(WL.DEFAULT_CONFIG, { ranks: { hellfire: 1, rainOfFire: 2 } });
    T.ok(HF.hellfire.effectSpell === 5857 && HF.hellfire.tickBase === 86 && HF.rainOfFire.effectSpell === 1282383, 'Hellfire / Rain of Fire ranks carry their damage spell');
    T.ok(WL.spellsFor(WL.DEFAULT_CONFIG, { ranks: { shadowBolt: 42 } }) === WL.SPELLS, 'a rank that does not exist: "Highest"');
    T.eq(JSON.stringify(WL.SPELLS), before, 'WL.SPELLS is never changed');

    T.group('round 317: no ranks = the same fights, bit for bit');
    ['wrack_ds', 'demo_pact_succ_sb', 'sm_ruin_classic'].forEach(function (key) {
      var a = sig(run(withRanks(key))), b = sig(run(withRanks(key, { shadowBolt: 9, corruption: 6, lifeTap: 6 })));
      T.ok(a === b, key + ': "Highest" picked by its number = no ranks');
      T.ok(sig(run(withRanks(key), 11, bookCfg)) === sig(run(withRanks(key, { shadowBolt: 10 }), 11, bookCfg)), key + ': book option, Rank 10 picked = no ranks');
    });
    T.ok(sig(run(withRanks('demo_pact_succ_sb'))) === sig(run(withRanks('demo_pact_succ_sb', { nightfall: 3 }))), 'Shadow Demo (no Nightfall talent): a Nightfall rank changes nothing');

    T.group('round 317: a lower rank costs and deals what the table says');
    var b5 = withRanks('sm_ruin_classic', { shadowBolt: 5 }), b0 = withRanks('sm_ruin_classic');
    var st = WL.computeStats(b5, 'human', WL.DEFAULT_CONFIG), t5 = WL.buildSpellTable(b5, st, WL.DEFAULT_CONFIG), t0 = WL.buildSpellTable(b0, st, WL.DEFAULT_CONFIG);
    var e5 = t5.shadowBolt, e0 = t0.shadowBolt;
    T.ok(Math.abs(e5.cost / e0.cost - 160 / 370) < 1e-12, 'cost: Rank 5\'s 160 mana with the same talents (' + e5.cost.toFixed(1) + ' vs ' + e0.cost.toFixed(1) + ')');
    T.ok(Math.abs(e5.directDmg - (84 + 0.857 * e5.sp) * e5.directMult) < 1e-9 && e5.directMult === e0.directMult && e5.critPct === e0.critPct, 'damage: 84 + 0.857 × spell power, the same modifiers');
    T.ok(e5.cast === e0.cast && e5.nf && e5.nf.spell.rank === 9 && e5.nf.cost === e0.cost, 'cast time as Rank 9; .nf = the Rank 9 entry');
    var b2 = withRanks('sm_ruin_classic', { shadowBolt: 2 }), e2 = WL.buildSpellTable(b2, st, WL.DEFAULT_CONFIG).shadowBolt;
    T.ok(Math.abs(e2.cast - (e0.cast - 0.8)) < 1e-9, 'Rank 2: 0.8 s shorter cast (' + e2.cast + ' vs ' + e0.cast + ')');
    var r5 = run(b5), sb5 = r5.log.filter(function (e) { return e.type === 'cast' && e.spell === 'shadowBolt'; });
    T.ok(sb5.length > 5 && sb5.every(function (e) { return e.trance ? e.rank === undefined : e.rank === 5; }), 'log: the filler casts say Rank 5, the Shadow Trance ones (Rank 9, "Highest") say nothing (' + sb5.length + ' casts, ' + sb5.filter(function (e) { return e.trance; }).length + ' instant)');
    var h5 = r5.log.filter(function (e) { return e.type === 'hit' && e.spell === 'shadowBolt'; });
    T.ok(h5.some(function (e) { return e.rank === 5; }) && h5.some(function (e) { return e.rank === undefined; }), 'log: the hits too');
    T.ok(r5.dps < run(b0).dps, 'Rank 5 filler: less DPS than Rank 9 (' + r5.dps.toFixed(1) + ')');
    // Life Tap: the health it costs is the rank's (round 368c: + Spirit, the game data 1.60.1.71542)
    var ltB = withRanks('sm_ruin_classic', { lifeTap: 4 }), lt = run(ltB), ltSpi = WL.computeStats(ltB, 'human', WL.DEFAULT_CONFIG).spi;
    T.ok(lt.lifeTaps > 0 && Math.abs(lt.health.tap - (220 + ltSpi) * lt.lifeTaps) < 1e-6, 'Life Tap Rank 4: ' + lt.lifeTaps + ' taps × (220 + ' + ltSpi + ' Spirit) health');
    // Corruption Rank 3: every tick is a Rank 3 tick
    var co = run(withRanks('sm_ruin_classic', { corruption: 3 })), ct = co.log.filter(function (e) { return e.type === 'tick' && e.spell === 'corruption'; });
    T.ok(ct.length > 10 && ct.every(function (e) { return e.rank === 3; }) && co.log.filter(function (e) { return e.type === 'cast' && e.spell === 'corruption'; }).every(function (e) { return e.rank === 3; }), 'Corruption Rank 3: casts and ticks say Rank 3');

    T.group('round 317: the Nightfall rank, only under Shadow Trance');
    var nf = run(withRanks('sm_ruin_classic', { nightfall: 3 })), nc = nf.log.filter(function (e) { return e.type === 'cast' && e.spell === 'shadowBolt'; });
    T.ok(nc.some(function (e) { return e.trance; }) && nc.every(function (e) { return e.trance ? e.rank === 3 && e.castTime === 0 : e.rank === undefined; }), 'Nightfall Rank 3: the instant bolts are Rank 3, the others Rank 9 (' + nc.filter(function (e) { return e.trance; }).length + ' of ' + nc.length + ')');
    var tb = WL.buildSpellTable(withRanks('sm_ruin_classic', { nightfall: 3 }), st, WL.DEFAULT_CONFIG).shadowBolt;
    T.ok(Math.abs(tb.nf.cost / tb.cost - 70 / 370) < 1e-12 && Math.abs(tb.nf.directDmg - (43 + 0.8 * tb.sp) * tb.directMult) < 1e-9, 'its entry: Rank 3\'s cost and damage (43 + 0.8 × spell power)');
    // the mana a Rank 3 trance bolt costs: the log's mana right before and after it (no other event at that moment spends)
    var paidOk = 0, paidN = 0;
    nf.log.forEach(function (e, i) {
      if (!(e.type === 'cast' && e.trance)) return;
      var p = nf.log[i - 1]; if (!p || p.t !== e.t || p.type === 'cast' || p.type === 'mana' || p.type === 'racial' || p.type === 'consumable') return;
      paidN++; if (Math.abs((p.mana - e.mana) - tb.nf.cost) <= 1) paidOk++;
    });
    T.ok(paidN === 0 || paidOk === paidN, 'the instant bolt pays Rank 3\'s ' + tb.nf.cost.toFixed(0) + ' mana (' + paidOk + ' of ' + paidN + ' checked)');
    var nh = nf.log.filter(function (e) { return e.type === 'hit' && e.spell === 'shadowBolt' && e.rank === 3; });
    T.ok(nh.length > 0, 'its hits say Rank 3 (' + nh.length + ')');
    // without the Shadow Trance action the filler takes the procs — at the Nightfall rank
    var noAct = run(withRanks('sm_ruin_classic', { nightfall: 3 }, function (b) { b.rotation = b.rotation.filter(function (a) { return a !== 'shadowTrance'; }); }));
    var na = noAct.log.filter(function (e) { return e.type === 'cast' && e.spell === 'shadowBolt' && e.trance; });
    T.ok(na.length > 0 && na.every(function (e) { return e.rank === 3; }), 'no Shadow Trance action: the filler consumes the proc as Rank 3 (' + na.length + ')');
    // a lower filler rank, Nightfall "Highest": the proc bolt is Rank 9 (round 59's rule)
    var lo = run(withRanks('sm_ruin_classic', { shadowBolt: 4 }, function (b) { b.rotation = b.rotation.filter(function (a) { return a !== 'shadowTrance'; }); }));
    var lt9 = lo.log.filter(function (e) { return e.type === 'cast' && e.spell === 'shadowBolt' && e.trance; });
    T.ok(lt9.length > 0 && lt9.every(function (e) { return e.rank === undefined; }), 'filler Rank 4 without the action: the procs are still Rank 9 ("Highest")');
    T.ok(sig(run(withRanks('sm_ruin_classic', { nightfall: 9 }))) === sig(run(withRanks('sm_ruin_classic'))), 'Nightfall at "Highest" by number: the same fights');

    T.group('round 317: build codes, saved builds, share links');
    var src = withRanks('wrack_ds', { nightfall: 3, corruption: 4, lifeTap: 5 }), code = WL.encodeBuild(src), d = WL.decodeBuild(code);
    T.eq(JSON.stringify(d.ranks), JSON.stringify({ nightfall: 3, corruption: 4, lifeTap: 5 }), 'build code: the ranks come back (saved builds and share links use the same code)');
    T.eq(WL.validateBuild(d).length, 0, 'the loaded build is legal');
    T.ok(sig(run(d)) === sig(run(src)), 'and fights the same');
    T.ok(WL.decodeBuild(WL.encodeBuild(WL.findBuild('wrack_ds'))).ranks === undefined && WL.encodeBuild(WL.findBuild('wrack_ds')).length === WL.encodeBuild(withRanks('wrack_ds', {})).length, 'a build without ranks: none in the code, none loaded (every spell at "Highest")');
    T.eq(JSON.stringify(WL.cleanRanks({ shadowBolt: 5, nightfall: 2, nope: 3, corruption: 2.5, immolate: '4', lifeTap: 0 })), JSON.stringify({ shadowBolt: 5, nightfall: 2 }), 'cleanRanks: spells of the sim, whole numbers');
    T.ok(WL.validateBuild(withRanks('wrack_ds', { corruption: 9 })).some(function (x) { return /Corruption: there is no Rank 9/.test(x); }), 'a rank that does not exist is a check');
    T.eq(JSON.stringify(WL.buildWithoutPoint(src, 'nightfall').build.ranks), JSON.stringify(src.ranks), '"Value of each point": the copy keeps the ranks');
    T.ok(sig(run(WL.decodeBuild(WL.encodeBuild(src)))) === sig(run(withRanks('wrack_ds', { lifeTap: 5, corruption: 4, nightfall: 3 }))), 'the order of the ranks does not matter');

    T.group('round 317: which spells get a dropdown');
    var rw = WL.rankableSpells(WL.findBuild('wrack_ds')), rs = WL.rankableSpells(WL.findBuild('demo_pact_succ_sb'));
    T.ok(rw.indexOf('nightfall') >= 0 && rw.indexOf('shadowBolt') >= 0 && rw.indexOf('corruption') >= 0 && rw.indexOf('siphonLife') >= 0 && rw.indexOf('lifeTap') >= 0 && rw.indexOf('wrack') < 0 && rw.indexOf('curseOfElements') < 0, 'Wrack DS: ' + rw.join(', '));
    T.ok(rs.indexOf('nightfall') < 0 && rs.indexOf('shadowBolt') >= 0 && rs.indexOf('searingPain') >= 0 && rs.indexOf('immolate') < 0, 'Shadow Demo (no Nightfall, no Immolate): ' + rs.join(', '));
    T.ok(WL.rankableSpells(WL.findBuild('destro_incin_succ')).indexOf('incinerate') >= 0 && WL.rankableSpells(WL.findBuild('destro_incin_succ')).indexOf('conflagrate') >= 0, 'Incinerate builds: Incinerate and Conflagrate ranks');

    T.group('round 317: APL export');
    var ids = function (b) { return (JSON.stringify(JSON.parse(WL.aplExport(b, WL.DEFAULT_CONFIG).json)).match(/"castSpell":\{"spellId":\{"spellId":\d+/g) || []).map(function (x) { return +x.replace(/\D+/g, ' ').trim().split(' ').pop(); }); };
    var i0 = ids(withRanks('sm_ruin_classic')), i1 = ids(withRanks('sm_ruin_classic', { shadowBolt: 5, nightfall: 3, corruption: 4 }));
    T.ok(i0.indexOf(11661) >= 0 && i0.indexOf(1106) < 0 && i0.indexOf(705) < 0, 'no ranks: Shadow Bolt 11661');
    T.ok(i1.indexOf(1106) >= 0 && i1.indexOf(705) >= 0 && i1.indexOf(11661) < 0 && i1.indexOf(7648) >= 0 && i1.indexOf(11672) < 0, 'filler Rank 5 (1106), Shadow Trance row Rank 3 (705), Corruption Rank 4 (7648)');
    var bk1 = JSON.stringify(JSON.parse(WL.aplExport(withRanks('sm_ruin_classic'), bookCfg).json));
    T.ok(/"spellId":25307/.test(bk1) && !/"spellId":11661/.test(bk1), 'book option, no ranks: Rank 10 (25307) as before');

    T.group('round 317: APL import reads ranks');
    var rks = function (b) { var r = (b && b.ranks) || {}; return Object.keys(r).sort().map(function (k) { return k + ':' + r[k]; }).join(','); };
    var pks = function (b, c) { var P = WL.pickedRanks(c || WL.DEFAULT_CONFIG, b) || {}; return Object.keys(P).sort().map(function (k) { return k + ':' + P[k].id; }).join(','); };
    var trip = function (b, c, json) { var e = WL.aplExport(b, c || WL.DEFAULT_CONFIG), im = WL.aplImport(json ? e.json : e.text, c), tb = WL.aplToBuild(im.lines, b); return { im: im, tb: tb }; };
    var rb = withRanks('sm_ruin_classic', { shadowBolt: 3, nightfall: 9, corruption: 2 });
    [0, 1].forEach(function (j) {
      var t = trip(rb, null, j);
      T.eq(rks(t.tb.build), 'corruption:2,shadowBolt:3', (j ? 'JSON' : 'text') + ': Shadow Bolt 3, Nightfall 9, Corruption 2 → export → import: Shadow Bolt 3 and Corruption 2 (Nightfall 9 is "Highest", left out)');
      T.eq(pks(t.tb.build), pks(rb), (j ? 'JSON' : 'text') + ': the same ranks cast (WL.pickedRanks: the Nightfall rank stays 11661)');
      T.ok(!t.tb.errors.length && !t.tb.warnings.length && !t.im.warnings.length, (j ? 'JSON' : 'text') + ': no warnings, a valid build' + (t.im.warnings.concat(t.tb.warnings, t.tb.errors)[0] ? ' — ' + t.im.warnings.concat(t.tb.warnings, t.tb.errors)[0] : ''));
    });
    var rb2 = withRanks('sm_ruin_classic', { shadowBolt: 5, nightfall: 3, corruption: 4, lifeTap: 4 }), t2 = trip(rb2);
    T.eq(rks(t2.tb.build), rks(rb2), 'Shadow Bolt 5, Nightfall 3, Corruption 4, Life Tap 4 (the automatic Life Tap row): exactly the same ranks back');
    T.ok(Math.abs(WL.simulateOnce(t2.tb.build, 'human', WL.DEFAULT_CONFIG, { seed: 3, duration: 300 }).dps - WL.simulateOnce(rb2, 'human', WL.DEFAULT_CONFIG, { seed: 3, duration: 300 }).dps) < 1e-9, 'and the same fight (seed 3)');
    var old = trip(withRanks('sm_ruin_classic'));
    T.ok(!old.tb.build.ranks && !old.tb.warnings.length, 'an export without ranks (every spell at "Highest") imports with no ranks');
    var bkt = trip(withRanks('sm_ruin_classic'), bookCfg);
    T.ok(bkt.tb.build.ranks && bkt.tb.build.ranks.shadowBolt === 10 && bkt.tb.build.ranks.corruption === 7 && pks(bkt.tb.build, bookCfg) === '', 'book ranks (25307, 25311) are set by their number (' + rks(bkt.tb.build) + '), "Highest" with the book option');
    var raw = WL.aplImport(JSON.stringify([{ action: { castSpell: { spellId: { spellId: 695 } } } }])), rawB = WL.aplToBuild(raw.lines, WL.findBuild('sm_ruin_classic'));
    T.ok(raw.lines.length === 1 && raw.lines[0].spell === 'shadowBolt' && !raw.notes.concat(raw.warnings).some(function (n) { return /Rank 2/.test(n); }), 'a raw row with spell 695: Shadow Bolt, no "Rank 2 is read as the max rank" note');
    T.eq(rks(rawB.build), 'shadowBolt:2', 'and it casts Shadow Bolt Rank 2');
    var dec = { auraIsActive: { auraId: { spellId: 440873 } } }, trn = { auraIsActive: { auraId: { spellId: 17941 } } };
    var mix = WL.aplImport(JSON.stringify([{ action: { condition: dec, castSpell: { spellId: { spellId: 705 } } } }, { action: { castSpell: { spellId: { spellId: 11661 } } } }])), mixB = WL.aplToBuild(mix.lines, WL.findBuild('sm_ruin_classic'));
    T.ok(rks(mixB.build) === 'shadowBolt:3' && mixB.warnings.some(function (w) { return /Shadow Bolt/.test(w) && /Rank 3, Rank 9/.test(w); }), 'Shadow Bolt rows at Rank 3 and Rank 9: the first row\'s rank (3), with a warning — ' + mixB.warnings.join(' | '));
    var nfs = WL.aplImport(JSON.stringify([{ action: { condition: trn, castSpell: { spellId: { spellId: 705 } } } }, { action: { castSpell: { spellId: { spellId: 11661 } } } }])), nfsB = WL.aplToBuild(nfs.lines, WL.findBuild('sm_ruin_classic'));
    T.ok(rks(nfsB.build) === 'nightfall:3' && !nfsB.warnings.length, 'a Shadow Bolt row under Shadow Trance at Rank 3, the filler at Rank 9: Nightfall Rank 3, no warning — ' + rks(nfsB.build) + ' ' + nfsB.warnings.join(' | '));
  });
})();
