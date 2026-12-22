// Round 313 tests — the patch of 2026-12-01 (the user: "check out the newest patch notes"):
//  * "Stamina now provides 15 health per point (was 10 health per point) of Stamina above 20 points of Stamina."
//    engine/stats.js: maximum health = base 1,414 + 20 + 15 × (Stamina − 20). Life Tap's cost stays 424 (it never read
//    Stamina). Only Touch of the Grave (5% of maximum health, Undead) turns it into damage: Undead +2.8 … +3.6 DPS,
//    and Undead becomes the best race of Incinerate DS.
//  * "Fixed an issue where succubus and incubus were not getting the correct spell critical strike chance" — the user:
//    "demon now uses our crit": data/config.js petCrit.fromOwner true. About +7 … +8 DPS for the three builds with a demon out.
//  * "Don Julio's Band and Don Rodrigo's Band share a unique equip category": data/item-db.js uniqueCat "Don's Band"
//    (tools/gen-items.js UNIQUE_FIX), so the gear builder and the optimizer never wear both.
//  * "Don Rodrigo's Band is no longer class restricted": its tooltip loses the class line.
(function () {
  function bk(k) { return WL.BUILDS.filter(function (b) { return b.key === k; })[0]; }
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }

  T.run('round 313: the patch of 2026-12-01', function () {
    T.group('round 313: 15 health per Stamina');
    var b = bk('wrack_ds'), c = WL.pageDefaultConfig(), s0 = WL.computeStats(b, 'orc', c);
    T.near(s0.maxHealth, WL.WARLOCK_BASE_60.health + 20 + 15 * (s0.sta - 20), 1e-9, 'maximum health = 1,414 + 20 + 15 × (Stamina − 20): ' + s0.maxHealth.toFixed(1));
    var c1 = JSON.parse(JSON.stringify(c)); c1.gear.sta += 10;
    var s1 = WL.computeStats(b, 'orc', c1);
    T.near(s1.maxHealth - s0.maxHealth, 15 * (s1.sta - s0.sta), 1e-9, '+' + (s1.sta - s0.sta).toFixed(2) + ' Stamina = +' + (s1.maxHealth - s0.maxHealth).toFixed(1) + ' health (15 per point)');
    T.eq(WL.SPELLS.lifeTap.healthCost, 424, 'Life Tap still costs 424 health (no Stamina in it)');

    T.group('round 313: demons crit with your spell crit');
    T.ok(WL.DEFAULT_CONFIG.petCrit.fromOwner === true, 'cfg.petCrit.fromOwner true (the user: "demon now uses our crit")');
    var so = WL.computeStats(bk('demo_pact_succ_sb'), 'orc', WL.pageDefaultConfig());
    var xs = WL.explainSpell(bk('demo_pact_succ_sb'), 'orc', WL.pageDefaultConfig(), 'pet:lashOfPain').steps.map(function (q) { return q.label + ' ' + q.calc; }).join(' | ');
    T.ok(/A crit your spell crit [0-9.]+%/.test(xs) && Math.abs(parseFloat(xs.split('A crit your spell crit ')[1]) - so.critPct) < 0.006, 'Lash of Pain crit = your spell crit ' + so.critPct.toFixed(2) + '% (the breakdown says so)', xs.slice(0, 300));

    T.group('round 313: the shipped results');
    var txt = src('../data/default-results.js'), best = function (k) { var m = txt.match(new RegExp('"' + k + '":\\{"race":"([a-z]+)"')); return m ? m[1] : '?'; };
    // Round 328 (patch 2026-12-08): Touch of the Grave 4% of maximum health (was 5%) undoes this: Undead −2.3 … −2.9 DPS,
    // Incinerate DS's best race Gnome (881.6; Undead 881.0), Incinerate Pandemic's Orc (904.0; Undead 901.5).
    // Round 334 (the page's default gear Phase 1 BiS, 158–178 Stamina from gear): Undead 990.3 edges out Gnome 989.2 (a tie, ± 2.0).
    T.eq(best('destro_incin_ds'), 'undead', 'Incinerate DS: Undead again since round 388 (Arcanum of Rapidity on the head: 1054.6, Gnome 1050.5); Gnome by 0.24 DPS over Undead (a tie) since the 2026-12-16 rerun (round 362; the BiS page keeps Undead); Undead rounds 334–361, Phase 1 BiS (Gnome rounds 328–333; Undead rounds 313–327, Touch of the Grave 5% then)');
    ['demo_pact_succ_sb', 'demo_pact_fire', 'wrack_ds'].forEach(function (k) { T.eq(best(k), 'orc', k + ': Orc stays the best race'); });
    // round 321b: with Sandworm Skin Gloves Incinerate Pandemic's Undead (904.1) edged out Orc (904.0); round 328: Orc again
    T.eq(best('destro_incin_succ'), 'orc', 'destro_incin_succ: Orc (round 328; Undead or Orc, a tie, rounds 321b–327)');

    T.group('round 313: Don Julio\'s and Don Rodrigo\'s Band');
    var J = WL.ITEMS[19325], D = WL.ITEMS[21563];
    T.ok(J && D && J.uniqueCat && J.uniqueCat === D.uniqueCat && J.uniqueMax === 1 && D.uniqueMax === 1, 'one unique-equipped category: ' + (J && J.uniqueCat));
    if (WL.gearUniqueOver) {
      var gb = { slots: { finger1: { id: 19325 }, finger2: { id: 21563 } } }, over = WL.gearUniqueOver(gb);
      T.ok(over.length === 1 && over[0].names.length === 2, 'the gear builder flags both worn at once', JSON.stringify(over));
    }
    T.ok(!/Classes: Priest, Mage, Warlock/.test(WL.ITEM_TIPS ? WL.ITEM_TIPS[21563] || '' : ''), 'Don Rodrigo\'s Band: no class line in its tooltip');
  });
})();
