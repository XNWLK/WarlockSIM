// Round 368 tests (2026-12-18), Xn: "in the fire demo build take 2 points from demonic embrace and put them in master summoner,
// then take 1 point from demonic brand and put it in fel dom. for shadow demo take 2 points from demonic embrace and put them in
// master summoner, take 1 point from demonic embrace and put it in demonic energies, then take 1 point from improved sayaad and put
// it in feldom. those will be the new builds."
//   Fire Demo:   −2 Demonic Embrace +2 Master Summoner, −1 Demonic Brand +1 Fel Domination.
//   Shadow Demo: −3 Demonic Embrace +2 Master Summoner +1 Demonic Energies, −1 Improved Sayaad +1 Fel Domination.
// Paired fights (40 × 1,000, Orc, 180 s, page defaults): Fire Demo −0.35 ± 0.02 Pre-BiS, −0.09 ± 0.01 Phase 1 BiS (all from
// Demonic Brand 3 → 2); Shadow Demo −0.61 Pre-BiS, −0.67 Phase 1 BiS (all from Improved Sayaad 3 → 2: Lash of Pain +20% instead
// of +30%). Master Summoner, Fel Domination and Demonic Energies change nothing at the defaults (no summon in the fight, the
// Succubus has mana enough); Demonic Embrace only through Undead's Touch of the Grave (Stamina).
(function () {
  function build(k) { return WL.BUILDS.filter(function (b) { return b.key === k; })[0]; }
  function split(b) { var s = { affliction: 0, demonology: 0, destruction: 0 }; Object.keys(b.talents).forEach(function (t) { s[WL.TALENT_BY_KEY[t].tree] += b.talents[t]; }); return s.affliction + '/' + s.demonology + '/' + s.destruction; }
  var DEMO = ['unholyPower', 'improvedImp', 'demonicEmbrace', 'felVitality', 'demonicEnergies', 'improvedSayaad', 'demonicSacrifice', 'masterSummoner',
    'decimation', 'demonicBrand', 'felDomination', 'soulLink', 'demonicKnowledge', 'masterDemonologist', 'demonicPact'];
  function demo(b) { return DEMO.map(function (k) { return k + ' ' + (b.talents[k] || 0); }).join(', '); }

  T.run('Round 368: Fire Demo and Shadow Demo talents', function () {
    T.group('Round 368: Fire Demo');
    var f = build('demo_pact_fire');
    T.eq(demo(f), 'unholyPower 5, improvedImp 3, demonicEmbrace 0, felVitality 3, demonicEnergies 2, improvedSayaad 0, demonicSacrifice 1, masterSummoner 2, ' +
      'decimation 2, demonicBrand 2, felDomination 1, soulLink 1, demonicKnowledge 3, masterDemonologist 5, demonicPact 1', 'Demonology points (Embrace 2 → Master Summoner 2, Brand 3 → 2, Fel Domination 1)');
    T.ok(f.talents.suppression === 1 && f.talents.improvedCorruption === 1 && f.talents.bane === 5 && f.talents.cataclysm === 3 && f.talents.aftermath === 2 &&
      f.talents.ruin === 5 && f.talents.agonizingFlames === 3, 'Affliction and Destruction unchanged');
    T.eq(split(f), '2/31/18', '2/31/18 as before');
    T.eq(WL.validateBuild(f).join(' | '), '', 'a legal build (Fel Domination needs Master Summoner 2/2)');
    var df = WL.decodeBuild(WL.encodeBuild(f)).talents;
    T.ok(df.masterSummoner === 2 && df.felDomination === 1 && df.demonicBrand === 2 && !df.demonicEmbrace, 'survives a build code round trip');

    T.group('Round 368: Shadow Demo');
    var s = build('demo_pact_succ_sb');
    T.eq(demo(s), 'unholyPower 5, improvedImp 0, demonicEmbrace 0, felVitality 3, demonicEnergies 2, improvedSayaad 2, demonicSacrifice 1, masterSummoner 2, ' +
      'decimation 2, demonicBrand 3, felDomination 1, soulLink 1, demonicKnowledge 3, masterDemonologist 5, demonicPact 1', 'Demonology points (Embrace 3 → Master Summoner 2 + Energies 2/2, Sayaad 3 → 2, Fel Domination 1)');
    T.ok(s.talents.suppression === 1 && s.talents.improvedCorruption === 1 && s.talents.improvedShadowBolt === 5 && s.talents.bane === 5 &&
      s.talents.ruin === 5 && s.talents.agonizingFlames === 3, 'Affliction and Destruction unchanged');
    T.eq(split(s), '2/31/18', '2/31/18 as before');
    T.eq(WL.validateBuild(s).join(' | '), '', 'a legal build');
    var ds = WL.decodeBuild(WL.encodeBuild(s)).talents;
    T.ok(ds.masterSummoner === 2 && ds.felDomination === 1 && ds.improvedSayaad === 2 && ds.demonicEnergies === 2 && !ds.demonicEmbrace, 'survives a build code round trip');
    T.eq(WL.talentValue(s, 'improvedSayaad', 'lashPct'), 20, 'Lash of Pain +20% (was +30%)');

    T.group('Round 368: the notes still hold');
    T.ok(/^2\/31\/18\./.test(f.notes) && /^2\/31\/18\./.test(s.notes), 'both notes start with 2/31/18');
    T.ok(!/Demonic Embrace/.test(f.notes + s.notes), 'neither names Demonic Embrace');
  });
})();
