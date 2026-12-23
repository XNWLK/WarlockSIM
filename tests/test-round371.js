// Round 371 tests (2026-12-19, Xn in the addon chat, after a player found only pre-raid items among their upgrades: "make the
// drop down say "pre bis" and "phase 1" where phase 1 is everything in phase 1, so pre bis items as well as raid items etc.
// basically everything we use for the current setup. and then when phase 2 comes out it'll be all the old stuff plus phase 2").
// "What should I get next?" has its own Items choice now (app/next-gear.js WL.nextGearChoices / WL.nextGearOpts):
//  * Pre-BiS ('prebis'): the items of the game now without raid drops (what "Phase 1 (now)" offered before).
//  * Phase 1 ('phase'): everything up to WL.PHASE_NOW, raid drops included; "Phase 2" once WL.PHASE_NOW is 2.
// The "raid drops too" box is gone. Raid loot with no known source yet (its source is its raid) is listed too: Demonheart
// Leggings / Gloves, Drape of the Black March and the 'Pending' items. The gear builder's item list keeps its own
// Phase 1 (now) / All items filter (WL.PHASE_CHOICES, gbFilt.phase).
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  // raid loot with no known source (2026-12-19): Demonheart Leggings / Gloves, Drape of the Black March, and the three items still 'Pending'
  var NOSRC = [280886, 280888, 278917, 278922, 278923, 278985];
  // Xn: "pending ones count as phase 1. try to find out where they are from but if they're available in this phase but we dont know which
  // boss then it's fine to include them". Wowhead Forever's item pages (2026-12-19) name a source for five of the eight (tools/gen-items.js).
  var FOUND = { 278556: 'Drop: Darlissa', 278970: 'Drop: Umbrinoth', 278986: 'Drop: Umbrinoth', 278940: "Drop: Del'lynar's Effects", 278980: 'Drop: Cache of the Warden' };

  T.run('Round 371: "What should I get next?" Items: Pre-BiS / Phase 1', function () {
    T.group('Round 371: the choices');
    if (!WL.nextGearChoices || !WL.nextGearListed || !WL.ITEMS) { T.warn('app/next-gear.js or the item data not loaded here', ''); return; }
    var C = WL.nextGearChoices();
    T.eq(C.map(function (c) { return c.v + '=' + c.name; }).join(' '), 'prebis=Pre-BiS phase=Phase ' + WL.PHASE_NOW, 'two choices: Pre-BiS and Phase ' + WL.PHASE_NOW + ' (the phase the game is in)');
    var keep = WL.PHASE_NOW; WL.PHASE_NOW = 2;
    var C2 = WL.nextGearChoices(), O2 = WL.nextGearOpts('phase', '');
    WL.PHASE_NOW = keep;
    T.ok(C2[1].name === 'Phase 2' && O2.phase === 2 && O2.raid === true, 'with Phase 2 out it reads "Phase 2": every item up to Phase 2, raid drops included');
    var P = WL.nextGearOpts('phase', 'Horde'), B = WL.nextGearOpts('prebis', 'Horde');
    T.ok(P.phase === WL.PHASE_NOW && P.raid === true && P.faction === 'Horde', 'Phase ' + WL.PHASE_NOW + ': this phase and earlier, raid drops included', JSON.stringify(P));
    T.ok(B.phase === WL.PHASE_NOW && B.raid === false, 'Pre-BiS: this phase and earlier, no raid drops', JSON.stringify(B));

    T.group('Round 371: the items offered');
    var I = WL.ITEMS, all = Object.keys(I);
    var old = all.filter(function (id) { return WL.nextGearListed(id, I[id], { phase: WL.PHASE_NOW, faction: 'Horde' }); }).length;
    var pre = all.filter(function (id) { return WL.nextGearListed(id, I[id], B); }).length;
    T.eq(pre, old, 'Pre-BiS offers exactly what "Phase 1 (now)" offered before (' + old + ' items for the Horde)');
    var raidNow = all.filter(function (id) { var it = I[id]; return it.raid && (it.phase || 1) <= WL.PHASE_NOW && !(it.phase >= 9) && !WL.NEXT_GEAR_SKIP[id] && !(it.req > 60); });
    var miss = raidNow.filter(function (id) { var it = I[id], s = WL.nextGearSide(it); return (!s || s === 'Horde') && !WL.nextGearListed(id, it, P); });
    T.ok(raidNow.length >= 100 && !miss.length, 'Phase ' + WL.PHASE_NOW + ' offers every raid item of the phase (' + raidNow.length + ': Onyxia\'s Lair, Hyjal Summit, Barrow Deeps, Pending)', 'missing: ' + miss.join(', '));
    T.ok(raidNow.every(function (id) { return !WL.nextGearListed(id, I[id], B); }), 'Pre-BiS offers none of them');
    T.ok(all.every(function (id) { var it = I[id]; return !(it.raid && (it.phase || 1) > WL.PHASE_NOW) || !WL.nextGearListed(id, it, P); }), 'no raid item of a later phase (Blackwing Lair … Naxxramas, Molten Core)');
    T.ok(NOSRC.every(function (id) { return I[id] && I[id].raid && !!I[id].from && WL.nextGearListed(id, I[id], P) && !WL.nextGearListed(id, I[id], B); }),
      'the raid loot that had no known source until round 394 is offered under Phase ' + WL.PHASE_NOW + ' (Demonheart Leggings / Gloves, Drape of the Black March, the 3 items once Pending)');
    T.ok(Object.keys(FOUND).every(function (id) { var it = I[id]; return it && it.raid === 'Barrow Deeps' && it.from === FOUND[id] && WL.nextGearListed(id, it, P) && !WL.nextGearListed(id, it, B); }),
      'five of the eight Pending items have their source now (Barrow Deeps: Darlissa, Umbrinoth ×2, Del\'lynar\'s Effects, Cache of the Warden), offered under Phase ' + WL.PHASE_NOW,
      Object.keys(FOUND).map(function (id) { return id + ' ' + (I[id] && I[id].raid + ' / ' + I[id].from); }).join('; '));
    T.ok([278922, 278923, 278985].every(function (id) { return I[id] && I[id].raid === 'Barrow Deeps' && I[id].from === 'Drop: Umbrinoth' && (I[id].phase || 1) === 1; }), 'the other three: Umbrinoth, Phase 1 (round 394)');
    T.ok(!WL.nextGearListed(1, { name: 'A', slot: 'head' }, P), 'an item with no source and no raid: still never offered');

    T.group('Round 371: the page (app/app.js)');
    var app = src('../app/app.js');
    if (!app) { T.warn('app/app.js not readable here (file://)', ''); return; }
    T.ok(/var ngPick = gbLoadJson\('wfs\.ngItems', 'phase'\) === 'prebis' \? 'prebis' : 'phase';/.test(app), 'its own choice, kept in this browser (wfs.ngItems), Phase ' + WL.PHASE_NOW + ' at first');
    T.ok(/o: WL\.nextGearOpts\(ngPick, rc\.faction\)/.test(app), 'the run uses it');
    T.ok(/WL\.nextGearChoices \? WL\.nextGearChoices\(\)/.test(app) && /<select id="ngPhase"/.test(app), 'the Items drop-down lists Pre-BiS / Phase ' + WL.PHASE_NOW);
    T.ok(!/ngRaid|raid drops too/.test(app), 'the "raid drops too" box is gone');
    T.ok(/ngPick = e\.target\.value === 'prebis' \? 'prebis' : 'phase'; gbKeep\('wfs\.ngItems', ngPick\)/.test(app) && !/id === 'ngPhase'\) \{ gbFilt\.phase/.test(app),
      'picking one keeps it; the item list\'s Phase filter is not touched');
    T.ok(/if \(\+f\.phase && \(it\.phase \|\| 1\) > \+f\.phase\) return false;/.test(app) && WL.PHASE_CHOICES.length === 2, 'the item list keeps its own Phase 1 (now) / All items filter');
  });
})();
