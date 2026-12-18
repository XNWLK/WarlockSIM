// Round 368c tests (2026-12-18), Xn: "fix 1, 2, 3, 4, 5, 6" — spell values checked against the game data (build 1.60.1.71542,
// hotfixes up to 2026-12-18):
//   1. Health Funnel R7 heals 191.25 a second: the game data already holds the December +25% (153 × 1.25), so 191 × 1.25 = 238.75
//      counted it twice. Improved Health Funnel's +20/40% still on top.
//   2. Health Funnel costs 61.2 health a second (was 61).
//   3. Life Tap costs (rank value + Spirit) health — 424 + Spirit at rank 6 — and gives (424 + Spirit) × (1 + Improved Life Tap)
//      mana; Improved Life Tap raises only the mana (was: a flat 424 health).
//   4. Drain Life ranks 2–5 tick for 17 / 26 / 34 / 43 (whole numbers in the game data; were 16.8 / 26.4 / 33.6 / 42.51).
//   5. Summon Felhunter and Summon Voidwalker cost 100% of base mana (were 80%; Imp 80%, Succubus 100% as before).
//   6. Fel Domination cuts a summon's cast by 5.5 s (was 6 s): with Master Summoner 2/2 a summon is a 0.5 s cast (was instant).
//   Also: Sacrifice R6 absorbs 1930.6 × 1.25 = 2413.25 (1930.6 = the level-60 value; was 1943 × 1.25), Consume Shadows R6 heals
//   1943 (388.6 × 5; was 1969), Soothing Kiss R4 −167 threat (was −165).
// Paired fights (20 × 1,000, page defaults, Pre-BiS and Phase 1 BiS, the five builds): every fight identical (0.000 DPS) — at the
// default healing (1000 every 10 s) no Life Tap ever waits for health; the taps only spend ~45% more health.
(function () {
  function near(a, b, tol) { return Math.abs(a - b) <= (tol == null ? 1e-6 : tol); }
  function build(k) { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); }
  function cfg(edit) { var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); c.fight.duration = 120; if (edit) edit(c); return c; }

  T.run('Round 368c: spell values from the game data', function () {
    T.group('Round 368c: Health Funnel');
    var HF = WL.SPELLS.healthFunnel;
    T.eq(HF.healTick, 191.25, 'heals 191.25 a second (153 × 1.25, the +25% already in the game data; was 238.75)');
    T.eq(HF.healTick, 153 * 1.25, '191.25 = 153 × 1.25');
    T.eq(HF.healthPerTick, 61.2, 'costs 61.2 health a second (was 61)');
    T.ok(HF.healthCost === 79 && HF.duration === 10 && HF.tickEvery === 1, 'still 79 health to start, 10 s, a tick every second');

    T.group('Round 368c: Life Tap health = rank value + Spirit');
    T.eq(WL.SPELLS.lifeTap.healthCost, 424, 'rank 6 value 424 (the Spirit is added in the fight)');
    T.eq(WL.SPELL_RANKS.lifeTap.map(function (r) { return r.healthCost + '/' + r.manaBase; }).join(' '), '30/30 75/75 140/140 220/220 310/310 424/424', 'every rank: the same value for health and mana (+ Spirit in the fight)');
    var b = build('destro_incin_ds'), ilt = WL.talentValue(b, 'improvedLifeTap', 'manaPct');
    T.ok(ilt > 0, 'test setup: Incinerate DS has Improved Life Tap (' + ilt + '%)');
    var c = cfg(function (x) { x.gearMode = 'preBis'; }), st = WL.computeStats(b, 'human', c);
    var r = WL.simulateOnce(b, 'human', c, { seed: 3, log: true }), taps = r.log.filter(function (e) { return e.type === 'cast' && e.spell === 'lifeTap'; });
    T.ok(r.lifeTaps >= 3 && taps.length === r.lifeTaps, r.lifeTaps + ' Life Taps in a 2-minute fight');
    T.ok(near(r.health.tap / r.lifeTaps, 424 + st.spi, 0.01), 'each costs 424 + ' + st.spi.toFixed(1) + ' Spirit = ' + (424 + st.spi).toFixed(1) + ' health, not × Improved Life Tap (' + (r.health.tap / r.lifeTaps).toFixed(2) + ')');
    var tapPct = WL.gearTapPct ? WL.gearTapPct(c) : 0, full = (424 + st.spi) * (1 + (ilt + tapPct) / 100);
    T.ok(taps.some(function (e) { return Math.abs(e.gain - full) <= 1; }), 'mana gained still (424 + Spirit) × ' + (1 + (ilt + tapPct) / 100).toFixed(2) + ' = ' + Math.round(full), taps.map(function (e) { return e.gain; }).join(','));
    var lowSpi = cfg(function (x) { x.gearMode = 'preBis'; x.fight.healAmount = 0; }), r0 = WL.simulateOnce(b, 'human', lowSpi, { seed: 3 });
    T.ok(r0.health.min > 0, 'without healing your health still never reaches 0 (lowest ' + Math.round(r0.health.min) + ')');
    T.ok(r0.lifeTaps <= Math.ceil(st.maxHealth / (424 + st.spi)), 'and only as many taps as ' + Math.round(st.maxHealth) + ' health pays at ' + Math.round(424 + st.spi) + ' each (' + r0.lifeTaps + ')');

    T.group('Round 368c: Drain Life ranks');
    T.eq(WL.SPELL_RANKS.drainLife.map(function (r) { return r.tickBase; }).join(' / '), '12 / 17 / 26 / 34 / 43 / 51', 'ticks 12 / 17 / 26 / 34 / 43 / 51 (ranks 2–5 were 16.8 / 26.4 / 33.6 / 42.51)');
    T.eq(WL.SPELL_RANKS.drainLife.map(function (r) { return r.id; }).join(' '), '689 699 709 7651 11699 11700', 'spell ids unchanged');
    T.eq(WL.SPELLS.drainLife.tickBase, 51, 'the default (rank 6) still 51');

    T.group('Round 368c: summons and Fel Domination');
    var PS = WL.DEFAULT_CONFIG.petSwap;
    T.eq(['imp', 'succubus', 'felhunter', 'voidwalker'].map(function (k) { return k + ' ' + PS.summonCostPctBase[k]; }).join(', '), 'imp 80, succubus 100, felhunter 100, voidwalker 100',
      'Summon Imp 80%, Succubus / Felhunter / Voidwalker 100% of base mana (Felhunter and Voidwalker were 80%)');
    T.eq(PS.felDom.castRed, 5.5, 'Fel Domination: −5.5 s cast (was 6 s)');
    T.ok(PS.felDom.costRedPct === 50 && PS.felDom.cd === 300 && PS.summonCast === 10, 'still −50% mana, 5 min cooldown, 10 s summon');
    T.eq(PS.summonCast - PS.felDom.castRed - PS.masterSummoner.castRed[1], 0.5, 'with Master Summoner 2/2: 10 − 5.5 − 4 = 0.5 s');

    T.group('Round 368c: the swap summon is a 0.5 s cast');
    var sb = build('demo_pact_succ_sb');
    sb.rotation = ['bane', 'curseOfElements', 'immolate', 'corruption', 'swapToImp', 'searingPain'];
    delete sb.actWhen; delete sb.params;
    T.ok(sb.talents.felDomination === 1 && sb.talents.masterSummoner === 2 && sb.talents.demonicSacrifice === 1 && sb.talents.demonicPact === 1, 'test setup: Shadow Demo has Fel Domination and Master Summoner 2/2');
    var cs = cfg(function (x) { x.gearMode = 'preBis'; x.fight.duration = 150; }), rs = WL.simulateOnce(sb, 'human', cs, { seed: 7, log: true });
    var sum = rs.log.filter(function (e) { return e.type === 'cast' && e.spell === 'summon:imp'; });
    var hf = WL.computeStats(sb, 'human', cs), hFac = (1 + hf.hastePct / 100) * (hf.speedMult || 1);
    T.ok(sum.length === 1 && sum[0].castTime > 0, 'one Summon Imp, with a cast (' + (sum[0] && sum[0].castTime) + ' s)');
    T.ok(sum.length === 1 && near(sum[0].castTime, +(0.5 / hFac).toFixed(3), 0.0015), '0.5 s ÷ haste = ' + (0.5 / hFac).toFixed(3) + ' s');
    T.ok(sum.length === 1 && sum[0].castTime < sum[0].gcd, 'shorter than its GCD (' + (sum[0] && sum[0].gcd) + ' s): the next spell is not later');
    T.eq(sum.length && sum[0].cost, Math.round(1373 * 0.80 * (1 - 0.50 - 0.40)), 'Summon Imp still 80% of base mana × (1 − 50% − 40%)');

    T.group('Round 368c: the demons\' utility spells');
    var PA = WL.DEFAULT_CONFIG.petAbilities;
    T.eq(PA.sacrifice.absorb, 2413.25, 'Sacrifice R6 absorbs 2413.25 (was 2428.75)');
    T.ok(near(PA.sacrifice.absorb, (1905 + 6.4 * (60 - 56)) * 1.25), '= (1905 + 6.4 × 4) × 1.25 = 1930.6 × 1.25 (the level-60 value × the +25% ruling)');
    T.eq(PA.consumeShadows.heal, 1943, 'Consume Shadows R6 heals 1943 (was 1969)');
    T.ok(near(PA.consumeShadows.heal, (386 + 1.3 * 2) * 5), '= 388.6 × 5');
    T.eq(PA.soothingKiss.threat, -167, 'Soothing Kiss R4: −167 threat (was −165)');
    T.eq(WL.DEFAULT_CONFIG.pets.imp.spell.base, 45.2, 'Firebolt R7 unchanged: 45.2 = 44 + 0.6 × 2');

    T.group('Round 368c: tooltips and Show the maths');
    T.ok(/Gives 191 health/.test(WL.SPELL_TEXT[11695]), 'Health Funnel tooltip: 191 a second (was 239)');
    T.ok(/recovering 1943 health/.test(WL.SPELL_TEXT[17854]), 'Consume Shadows tooltip: 1943 (was 1969)');
    T.ok(/absorb 2413 damage/.test(WL.SPELL_TEXT[19443]), 'Sacrifice tooltip: 2413 (was 2429)');
    if (WL.explainSpell) {
      var eb = build('destro_incin_ds'), ec = cfg(), ex1 = WL.explainSpell(eb, 'human', ec, 'lifeTap');
      T.ok(ex1 && JSON.stringify(ex1.steps).indexOf('Spirit health and one global cooldown') >= 0, 'Life Tap: the cost step names the Spirit');
    } else T.warn('Show the maths not loaded', 'WL.explainSpell missing');
  });
})();
