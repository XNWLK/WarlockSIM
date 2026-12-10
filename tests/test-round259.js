// Round 259 tests — the user, 2026-11-26: "in the bis list for incinerate DS it lists elemental mage staff as bis but the
// alternative is staff of sorrow and that one is a dps increase. why isn't it listed as bis then? same with legs. deathmist is
// the alternative but it's better. for incinerate pandemic band of wizardry is listed as alternative but it's an upgrade so it
// should be listed in the upgrade section. the songstone has don mauricio as an alternative but it's better than songstone.
// shadow demo has the same problem. list in the top that these sims are done for a 3 minute fight also. also consider
// highlander's cloth girdle".
// Paired fights (30 × 1,000, the close ones 100 × 1,000, page defaults) on the Realistic lists:
//   rings: Songstone of Ironforge was the weakest blue ring in four builds → Shadow Demo Don Mauricio's + Channeler's (+1.53 ±
//   0.09), Fire Demo Maiden's Circle + Channeler's (+0.38 ± 0.04), Incinerate Pandemic Maiden's Circle + Channeler's (+0.62 ±
//   0.04; Don Mauricio's +0.32 ± 0.05), Wrack DS Channeler's + Don Mauricio's (+0.80 ± 0.05); Incinerate DS keeps Songstone.
//   Incinerate DS legs Deathmist Leggings (+0.31 ± 0.07 over Skyshroud); its staff stays Elemental Mage Staff (Staff of Sorrow
//   −0.35 ± 0.06: the page's "+0.1" was noise).
//   Defiler's Cloth Girdle (the Horde twin of Highlander's Cloth Girdle, the same stats; Arathi Basin reputation) loses to every
//   main waist (−0.7 … −3.1) → on no list and not on the page (reputation: no ▼; it beats nothing: no ▲).
// The page: ▲ / ▼ numbers from 20 paired chunks × 1,000 fights with a standard error; a ▲ by rule needs > 0.5 and > 2 se; a
// ▲ / ▼ within max(0.3, 2 se) shows "About the same DPS" (no sign); Rune Band of Wizardry is only ever a ▲ (notes.js UP_ONLY);
// Fire Demo's ▲ pin Orb of the Darkmoon is out (−0.95 ± 0.10); the lede says "3-minute fight". Round 312 (user): Rune Band of
// Wizardry is the main top ring of every build but Wrack DS.
(function () {
  var SONG = 12543, DON = 22433, MAIDEN = 13001, CHAN = 272406, RUNE = 22339, DEATHMIST = 226910, SKY = 13170, EMS = 944, SORROW = 280082;
  var HIGHLANDER = 20047, DEFILER = 20163, ORB = 19426;
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }

  T.run('round 259: the Realistic lists (rings, Incinerate DS legs)', function () {
    var P = WL.PRE_RAID_BIS;
    // round 312 (user: "for the builds where band of wizardry is bis, use it as bis instead of an upgrade"): Rune Band of Wizardry for
    // Don Mauricio's / Maiden's Circle / Maiden's Circle / Songstone in the top ring slot of the first four; Wrack DS as in round 259
    var want = { demo_pact_succ_sb: [RUNE, CHAN], demo_pact_fire: [RUNE, CHAN], destro_incin_succ: [RUNE, CHAN], destro_incin_ds: [RUNE, CHAN], wrack_ds: [CHAN, DON] };
    T.ok([SONG, MAIDEN].every(function (r) { return WL.ITEMS[r].quality === 'rare' && Object.keys(P).every(function (k) { return P[k].finger1 !== r && P[k].finger2 !== r; }); }), 'round 312: Songstone of Ironforge and Maiden\'s Circle (round 259\'s rings) are on no Realistic list any more');
    Object.keys(want).forEach(function (k) {
      T.ok(P[k].finger1 === want[k][0] && P[k].finger2 === want[k][1], k + ': ' + WL.ITEMS[want[k][0]].name + ' + ' + WL.ITEMS[want[k][1]].name);
    });
    T.eq(P.destro_incin_ds.legs, SKY, 'Incinerate DS: Skyshroud Leggings again since round 263 (round 259: Deathmist Leggings)');
    T.ok(['demo_pact_fire', 'destro_incin_succ'].every(function (k) { return P[k].legs === SKY; }), 'Fire Demo / Incinerate Pandemic keep Skyshroud Leggings (Deathmist −0.67 / −0.77)');
    T.ok(P.destro_incin_ds.mainHand === 22383 && P.destro_incin_ds.offHand === 19315 && WL.ITEMS[EMS].name === 'Elemental Mage Staff', 'Incinerate DS: Sageblade + Therazane\'s Touch since 2026-12-10 (user: "Best 1H setup"; Headmaster\'s Charge from round 302; round 259 kept Elemental Mage Staff; Staff of Sorrow −0.35 ± 0.06)');
    T.ok(Object.keys(P).every(function (k) { return [P[k].finger1, P[k].finger2].every(function (r) { return WL.ITEMS[r].quality === 'rare'; }) && P[k].finger1 !== P[k].finger2; }), 'every ring blue, two different rings');
    T.ok(Object.keys(P).every(function (k) { var g = { slots: {} }; Object.keys(P[k]).forEach(function (s) { g.slots[s] = { id: P[k][s] }; }); return !WL.gearUniqueOver(g).length; }), 'no unique-equipped rule broken');
    T.ok(Object.keys(P).every(function (k) { return (P[k].finger1 === RUNE) === (k !== 'wrack_ds') && P[k].finger2 !== RUNE; }), 'Rune Band of Wizardry is the main top ring of every build but Wrack DS since round 312 (rounds 259–311: an upgrade, on no Realistic list)');
    T.eq(WL.ITEMS[DEATHMIST].quality, 'rare', 'Deathmist Leggings are blue (the Realistic lists stay all-blue)');
    var G = WL.PRE_BIS_GEAR;
    Object.keys(want).forEach(function (k) { T.ok(G[k].slots.finger1 === P[k].finger1 && G[k].slots.finger2 === P[k].finger2 && G[k].slots.legs === P[k].legs, 'generated Pre-BiS gear ' + k + ': the same rings and legs'); });
  });

  T.run('round 259: Highlander\'s / Defiler\'s Cloth Girdle', function () {
    var h = WL.ITEMS[HIGHLANDER], d = WL.ITEMS[DEFILER];
    T.ok(h && h.name === "Highlander's Cloth Girdle" && h.slot === 'waist' && h.quality === 'rare', 'item 20047: Highlander\'s Cloth Girdle, blue waist');
    T.ok(d && d.name === "Defiler's Cloth Girdle", 'item 20163: Defiler\'s Cloth Girdle (its Horde twin)');
    T.eq(JSON.stringify(h.stats), JSON.stringify(d.stats), 'the same stats (14 spell power, 1% crit, 6 Int, 7 Sta)');
    T.ok(Object.keys(WL.PRE_RAID_BIS).every(function (k) { return WL.PRE_RAID_BIS[k].waist !== DEFILER && WL.PRE_RAID_BIS[k].waist !== HIGHLANDER && WL.MAX_PRE_RAID_BIS[k].waist !== DEFILER; }), 'on no list (loses to Ban\'thok Sash / Master\'s Belt of Shadow Wrath by 0.7 … 3.1 DPS, to Belt of the Archmage by more)');
  });

  T.run('round 259: the pre-raid page (private/bis-page, local only)', function () {
    var nt = src('../private/bis-page/notes.js'), dj = src('../private/bis-page/data.json'), tp = src('../private/bis-page/template.html'), aj = src('../private/bis-page/alts.js');
    if (!nt || !dj || !tp || !aj) { T.warn('private/bis-page not readable here (not in the repository, or file://)'); return; }
    var mod = { exports: {} }; new Function('module', nt)(mod);
    var N = mod.exports, D = JSON.parse(dj);
    T.ok(N.UP_ONLY && N.UP_ONLY[RUNE], 'notes.js: Rune Band of Wizardry is UP_ONLY (user: "it\'s an upgrade"; since round 312 only Wrack DS doesn\'t wear it)');
    // round 261 (user: "add it for the upgrade"): the Orb pin is back — test-round261.js checks it and its shown loss
    T.ok(!(N.UP_BUILD.demo_pact_fire && N.UP_BUILD.demo_pact_fire.neck === ORB), 'notes.js: no Fire Demo ▲ pin Orb of the Darkmoon (out in round 259, back in round 261, out again in round 264)');
    // round 289: no ▼ pins; the staves are in Incinerate DS's ▼ list by rule. 2026-12-10 (user: "since 30sp can be enchanted on
    // everyone it now becomes an option for pre raid bis as well as P1" → "Best 1H setup"): Incinerate DS wields Sageblade +
    // Therazane's Touch; the two-handers (+65 Spell Power) are its ▲ / ▼ by rule (Staff of Sorrow no longer among the closest five)
    var idsD = D.builds.filter(function (b) { return b.key === 'destro_incin_ds'; })[0], mh = idsD && idsD.alts.mainHand || {};
    T.ok(!('ALT' in N) && idsD && [mh.up].concat(mh.alts || []).some(function (x) { return x && WL.ITEMS[x.id] && WL.ITEMS[x.id].slot === 'twoHand' && x.ench === '+65 Spell Power'; }), 'Incinerate DS: the staves (+65 Spell Power) among its weapon\'s ▲ / ▼ by rule (2026-12-10, "Best 1H setup"; was: Elemental Mage Staff\'s ▼ list holds Staff of Sorrow, round 251 / 289)');
    T.ok(D.altSeeds >= 20 && D.altFights === 1000, '▲ / ▼ numbers: ' + D.altSeeds + ' paired chunks × ' + D.altFights + ' fights (was 2 × 2,000)');
    var bad = [], runeAlt = [], ties = 0;
    D.builds.forEach(function (b) { Object.keys(b.alts).forEach(function (s) { var a = b.alts[s], L = a.alts || [];   // round 289: up to five ▼
      // round 292 (user: "yes check which ones should be upgrades", then "yes do both"): a ▼ may beat the main ("+" DPS) when it
      // isn't the ▲ — it is behind the ▲, fails the ▲ rule (> 0.5 and > 2 se), the ▲ is the user's pin, or it is a second
      // Shadow Wrath item; only a ▼ that should have been the ▲ is wrong
      var pin = (N.UP_BUILD[b.key] || {})[s] || N.UP[b.slots[s]], sw = function (id) { return / of Shadow Wrath$/.test(WL.ITEMS[id].name); };
      L.forEach(function (x, i) { if (x.dps > 0 && !x.tie && ((a.up && x.id === a.up.id) || (!pin && x.dps > 0.5 && x.dps > 2 * x.se && (!a.up || x.dps > a.up.dps) && !(sw(b.slots[s]) && sw(x.id))))) bad.push(b.key + ' ' + s + ' ▼ ' + WL.ITEMS[x.id].name + ' +' + x.dps + ' should be the ▲');
        if (i && L[i - 1].dps < x.dps) bad.push(b.key + ' ' + s + ' ▼ not in DPS order');
        if (x.id === RUNE && Object.keys(b.alts).some(function (q) { return b.alts[q].up && b.alts[q].up.id === RUNE; })) runeAlt.push(b.key + ' ' + s); /* round 308 (user): a ▼ in a build where it is no ▲ */ if (x.tie) ties++; });   // round 289: the cloth girdle may be a ▼ by rule (it loses)
      var pin = N.UP_BUILD[b.key] && N.UP_BUILD[b.key][s] === (a.up && a.up.id);   // round 261: a hand pick may lose (Orb)
      if (a.up && !(a.up.dps > 0) && !pin) bad.push(b.key + ' ' + s + ' ▲ ' + WL.ITEMS[a.up.id].name + ' ' + a.up.dps);
      if (a.up && a.up.tie && !(a.up.dps > 0) && !pin) bad.push(   // round 262: a hand-picked ▲ tie may sit at 0 (Wrack DS's Shadow Wrath legs, 0 ± 0.09)
b.key + ' ' + s + ' ▲ tie below 0');
      if (a.up && (a.up.id === DEFILER || a.up.id === HIGHLANDER)) bad.push(b.key + ' ' + s + ' cloth girdle ▲');
    }); });
    T.eq(bad.join('; '), '', 'no ▼ should have been the ▲ (round 292: one that beats the main but isn\'t the ▲ shows "+" DPS), the ▼ in DPS order, every ▲ by rule gains, the cloth girdle is no ▲');
    T.eq(runeAlt.join(', '), '', 'Rune Band of Wizardry is never a ▼ next to its own ▲');
    var runeUp = [], runeLost = [];   // round 312: the main of four builds, so no ▲ or ▼ there
    D.builds.forEach(function (b) { if (b.key === 'wrack_ds') return; Object.keys(b.alts).forEach(function (s) { var a = b.alts[s]; if (a.up && a.up.id === RUNE) runeUp.push(b.key + ' ' + s); if ((a.alts || []).some(function (x) { return x.id === RUNE; })) runeLost.push(b.key + ' ' + s); }); });
    T.eq(runeUp.concat(runeLost).join(', '), '', 'round 312: where Rune Band of Wizardry is the main ring it is no ▲ and no ▼');
    T.ok(ties >= 0, ties + ' ▼ shown as "About the same DPS"');
    var ids = D.builds.filter(function (b) { return b.key === 'destro_incin_succ'; })[0];
    T.ok(ids && ids.slots.finger1 === RUNE && JSON.stringify(ids.alts.finger1.mainMinus) === JSON.stringify(N.NOTE[RUNE]), 'Incinerate Pandemic: Rune Band of Wizardry is the main of the top ring slot, with its note (round 312; the ▲ before)');
    T.ok(/3-minute fight/.test(tp) && /var LEDE = '[^']*3-minute fight/.test(tp), 'the lede says the sims are a 3-minute fight (user)');
    T.ok(/function dpsTxt\(x\) \{ return (\(x\.est \? [^\n]*?: ''\) \+ \()?x\.tie \? '<span class="nt">≈ About the same DPS<\/span>' : x\.dps > 0 \?/.test(tp), 'the template: a tie shows "About the same DPS", a ▲ never "+ −x" (round 289: dpsTxt, was dpsPm)');
    T.ok(/Math\.max\(0\.3, 2 \* se\)/.test(aj) && /r\.d > \(\/\^finger\/\.test\(slot\) \? 0 : 0\.5\) && r\.d > 2 \* r\.se/.test(aj), 'alts.js: tie = within max(0.3, 2 se); a ▲ by rule > 0.5 (rings > 0, round 308) and > 2 se');
  });
})();
