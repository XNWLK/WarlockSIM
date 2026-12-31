// Round 405 tests (2026-12-31, GitHub issue 4: "Wrong tooltip for improved drains talent"): the talent texts say what the game says
// after the hotfixes, and what the sim does.
(function () {
  function txt(k) { return WL.TALENT_TEXT[k] || []; }
  T.run('Round 405: tooltips', function () {
    T.group('Round 405: talent texts after the hotfixes');
    var d = txt('improvedDrains'), v = WL.TALENT_BY_KEY.improvedDrains.v.dmgPct;
    T.ok(d.length === 3 && d.every(function (x, i) { return !/Wrack/.test(x) && /Drain Life, Drain Soul, and Drain Mana/.test(x) && x.indexOf('by ' + v[i] + '%') > 0; }), 'Improved Drains: Drain Life, Drain Soul and Drain Mana, not Wrack; 7 / 13 / 20%', d[2]);
    T.ok(WL.SPELLS.wrack.noImprovedDrains === true, '… as the sim has it: Improved Drains does not raise Wrack');
    T.ok(txt('felDomination')[0].indexOf('reduced by ' + WL.DEFAULT_CONFIG.petSwap.felDom.castRed + ' sec') > 0, 'Fel Domination: the seconds the sim uses', txt('felDomination')[0]);
    T.ok(txt('felConcentration').length === 3 && txt('intensity').length === 3 && /47% chance to not lose casting time/.test(txt('felConcentration')[1]) && /70% chance to not lose casting time/.test(txt('intensity')[2]), 'Fel Concentration and Intensity: the game\'s wording');
    T.ok(txt('soulHarvesting').length === 2 && /by 100% for 10 sec/.test(txt('soulHarvesting')[1]), 'Soul Harvesting: 50 / 100%');
    T.ok([2, 4, 6].every(function (n, i) { return txt('demonicBrand')[i].indexOf('next ' + n + ' attacks') > 0; }), 'Demonic Brand: 2 / 4 / 6 attacks');
    var all = []; Object.keys(WL.TALENT_TEXT).forEach(function (k) { all = all.concat(WL.TALENT_TEXT[k]); }); Object.keys(WL.SPELL_TEXT).forEach(function (k) { all.push(WL.SPELL_TEXT[k]); });
    var raw = all.filter(function (x) { return /\(\(|\[\(| \* /.test(x); });
    T.ok(all.length > 150 && !raw.length, 'no tooltip shows a raw formula', raw.join(' | '));
  });
})();
