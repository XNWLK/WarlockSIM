// Round 319 tests — the user, 2026-12-03: "can you have mutually exclusive consumables as a drop down instead?", "also add
// the other rumsey rums, also as a drop down since you can only have one but there are multiple options." and "so add
// gizzard and the other one but as a drop down with cortex".
//  * data/consumables.js: group 'blastedLands' (was 'cortex') = Cerebral Cortex Compound, Gizzard Gum (+25 Spirit), Lung
//    Juice Cocktail (+25 Stamina) — one at a time, none under the elixir rule (they stack with every other buff); group
//    'rum' = Rumsey Rum Black Label (+15 Stamina), Rumsey Rum Dark (+10), Rumsey Rum (+10), Rumsey Rum Light (+5), apart
//    from Kreeg's Stout Beatdown's 'drink' (whether they stack in Forever is unknown).
//  * app/app.js: every group is one slot with a drop-down list (round 177); the slot now shows a ▾ and the list marks the
//    current pick. Settings codes still store one flag per item key.
(function () {
  var b0 = { key: 't319', talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: ['shadowBolt'] };
  function cfgWith(buffs, cons) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = buffs.indexOf(k) >= 0; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = cons.indexOf(k) >= 0; });
    return c;
  }
  function st(buffs, cons, race) { return WL.computeStats(b0, race || 'orc', cfgWith(buffs, cons)); }
  function act(cons) { return WL.activeConsumables(cfgWith([], cons)).map(function (x) { return x.key; }).join(','); }
  function inGroup(g) { return Object.keys(WL.CONSUMABLES).filter(function (k) { return WL.CONSUMABLES[k].group === g; }).join(','); }
  var BL = ['cerebralCortex', 'gizzardGum', 'lungJuiceCocktail'], RUMS = ['rumseyRumBlackLabel', 'rumseyRumDark', 'rumseyRum', 'rumseyRumLight'];

  T.run('round 319: the Blasted Lands group and the Rumsey Rums (data)', function () {
    var C = WL.CONSUMABLES;
    T.group('round 319: groups');
    T.eq(inGroup('blastedLands'), BL.join(','), 'Blasted Lands: Cerebral Cortex Compound, Gizzard Gum, Lung Juice Cocktail');
    T.eq(inGroup('cortex'), '', 'the old group key \'cortex\' is gone');
    T.eq(inGroup('rum'), RUMS.join(','), 'Rumsey Rum: Black Label, Dark, Rumsey Rum, Light (strongest first)');
    T.eq(inGroup('drink'), 'kreegsStout', 'Kreeg\'s Stout Beatdown keeps its own group (stacking with a rum unknown)');
    T.eq(inGroup('zanza'), 'spiritOfZanza', 'Spirit of Zanza keeps its own group');

    T.group('round 319: values (Wowhead Forever tooltips, 2026-12-03)');
    var want = {
      gizzardGum:          { id: 8424, icon: 'inv_misc_food_30', cat: 'Elixir', spi: 25, text: /^Increases Spirit by 25 when consumed\. Effect lasts for 60 minutes\.$/ },
      lungJuiceCocktail:   { id: 8411, icon: 'inv_drink_12', cat: 'Elixir', sta: 25, text: /^Increases Stamina by 25 when consumed\. Effect lasts for 60 minutes\.$/ },
      rumseyRumBlackLabel: { id: 21151, icon: 'inv_drink_04', cat: 'Food', sta: 15, text: /^Increases Stamina by 15 for 15 min and gets you drunk to boot!$/ },
      rumseyRumDark:       { id: 21114, icon: 'inv_drink_04', cat: 'Food', sta: 10, text: /^Increases Stamina by 10 for 15 min/ },
      rumseyRum:           { id: 17048, icon: 'inv_drink_03', cat: 'Food', sta: 10, text: /^Increases Stamina by 10 for 15 min/ },
      rumseyRumLight:      { id: 20709, icon: 'inv_drink_08', cat: 'Food', sta: 5, text: /^Increases Stamina by 5 for 15 min/ },
    };
    Object.keys(want).forEach(function (k) {
      var c = C[k], w = want[k];
      T.ok(!!c, k + ' exists');
      if (!c) return;
      T.eq(c.id + ' ' + c.icon + ' ' + c.cat, w.id + ' ' + w.icon + ' ' + w.cat, c.name + ': id, icon, kind');
      T.eq((c.spi || 0) + '/' + (c.sta || 0) + '/' + (c.int || 0) + '/' + (c.sp || 0), (w.spi || 0) + '/' + (w.sta || 0) + '/0/0', c.name + ': Spirit / Stamina / Intellect / spell power');
      T.ok(w.text.test(c.text), c.name + ': the tooltip\'s Use line (' + c.text + ')');
      T.ok(!c.on && !c.elixirStats && !c.critGroup, c.name + ': off by default, not under the elixir rule, no crit group');
      T.ok(!!WL.ICONS['consumable_' + k], c.name + ': its icon is embedded');
    });
    T.eq(C.cerebralCortex.int + ' ' + C.cerebralCortex.id + ' ' + !!C.cerebralCortex.elixirStats, '25 8423 false', 'Cerebral Cortex Compound unchanged (+25 Intellect, round 318 rule)');
    T.eq(BL.concat(RUMS).filter(function (k) { return WL.PAGE_CONSUMABLES_ON.indexOf(k) >= 0; }).join(','), '', 'none of them is in the page\'s default setup');
  });

  T.run('round 319: one of each group, stacking with everything else', function () {
    T.group('round 319: one at a time');
    T.eq(act(BL), 'cerebralCortex', 'all three Blasted Lands items on (a hand-made code): only the first counts');
    T.eq(act(['gizzardGum', 'lungJuiceCocktail']), 'gizzardGum', 'Gizzard Gum + Lung Juice Cocktail: only Gizzard Gum');
    T.eq(act(RUMS), 'rumseyRumBlackLabel', 'all four rums on: only Black Label counts');
    T.eq(act(['rumseyRumLight', 'rumseyRum']), 'rumseyRum', 'Rumsey Rum + Light: the first listed (Rumsey Rum)');
    var s0 = st([], []), allR = st([], RUMS), allB = st([], BL);
    T.near(allR.sta - s0.sta, 15, 1e-9, 'four rums on: +15 Stamina, not +40');
    T.near(allB.int - s0.int + allB.spi - s0.spi + allB.sta - s0.sta, 25, 1e-9, 'three Blasted Lands items on: +25 of one stat only');

    T.group('round 319: they stack with the other buffs');
    var g0 = st(['divineSpirit'], ['elixirSages', 'spiritOfZanza', 'kreegsStout']), g1 = st(['divineSpirit'], ['elixirSages', 'spiritOfZanza', 'kreegsStout', 'gizzardGum']);
    T.near(g1.spi - g0.spi, 25, 1e-9, 'Gizzard Gum beside Divine Spirit, Elixir of Sages, Spirit of Zanza and Kreeg\'s: +25 Spirit');
    T.near(st([], ['gizzardGum']).spi - s0.spi, 25, 1e-9, 'Gizzard Gum alone: +25 Spirit');
    var l0 = st(['fortitude'], ['spiritOfZanza', 'flaskNaturalAccuracy']), l1 = st(['fortitude'], ['spiritOfZanza', 'flaskNaturalAccuracy', 'lungJuiceCocktail']);
    T.near(l1.sta - l0.sta, 25, 1e-9, 'Lung Juice Cocktail beside Power Word: Fortitude, Spirit of Zanza and a +60 Stamina flask: +25 Stamina');
    T.near(l1.maxHealth - l0.maxHealth, 25 * 15, 1e-9, '… +375 health (15 a Stamina point)');
    var k0 = st(['blessingOfKings'], []), k1 = st(['blessingOfKings'], ['lungJuiceCocktail']);
    T.near(k1.sta - k0.sta, 25 * 1.1, 1e-9, 'Blessing of Kings multiplies it');
    var c0 = st(['arcaneIntellect'], ['elixirOwl']), c1 = st(['arcaneIntellect'], ['elixirOwl', 'cerebralCortex']);
    T.near(c1.int - c0.int, 25, 1e-9, 'Cerebral Cortex Compound still stacks with Arcane Intellect and the Owl (round 318)');
    var r0 = st(['fortitude'], ['kreegsStout', 'lungJuiceCocktail']), r1 = st(['fortitude'], ['kreegsStout', 'lungJuiceCocktail', 'rumseyRumBlackLabel']);
    T.near(r1.sta - r0.sta, 15, 1e-9, 'Rumsey Rum Black Label beside Kreeg\'s Stout, Fortitude and Lung Juice Cocktail: +15 Stamina');
    T.ok(st([], ['rumseyRumDark']).breakdown.some(function (x) { return x.stat === 'sta' && x.source === 'Rumsey Rum Dark'; }), 'the Stats breakdown names the rum');
    var u0 = st([], [], 'undead'), u1 = st([], ['lungJuiceCocktail'], 'undead');
    T.near(u1.maxHealth - u0.maxHealth, 375, 1e-9, 'Undead: Lung Juice Cocktail adds the same 375 health (Touch of the Grave reads max health)');
  });

  T.run('round 319: settings codes', function () {
    T.group('round 319: old and new codes');
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    var old = { v: 1, cons: ['flaskSupremePower', 'cerebralCortex', 'kreegsStout'] };   // a code from before round 319
    var unk = WL.applySettings(c, old);
    T.eq(unk.join(','), '', 'an old code with Cerebral Cortex Compound: nothing unknown');
    T.eq(BL.concat(RUMS).filter(function (k) { return c.consumables[k].on; }).join(','), 'cerebralCortex', '… Cortex on, Gizzard Gum / Lung Juice / the rums off');
    T.ok(c.consumables.kreegsStout.on && c.consumables.flaskSupremePower.on, '… the rest as in the code');
    var n = cfgWith([], ['lungJuiceCocktail', 'rumseyRumLight', 'kreegsStout']);
    var back = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    var unk2 = WL.applySettings(back, WL.decodeSettings(WL.encodeSettings(n)));
    T.eq(unk2.join(','), '', 'a new code reads back with nothing unknown');
    T.eq(Object.keys(back.consumables).filter(function (k) { return back.consumables[k].on; }).join(','), 'lungJuiceCocktail,kreegsStout,rumseyRumLight', '… Lung Juice Cocktail, Kreeg\'s and Rumsey Rum Light on');
  });

  T.run('round 319: the drop-downs (page source)', function () {
    var get = function (p) { try { var x = new XMLHttpRequest(); x.open('GET', p, false); x.send(); return x.responseText; } catch (e) { return ''; } };
    var app = get('../app/app.js'), html = get('../classic.html'), gt = get('../tools/gen-tooltips.js');
    if (!app || !html) { T.warn('classic.html / app.js could not be read (file://)'); return; }
    var has = function (s, t) { return t.indexOf(s) >= 0; };
    T.group('round 319: one drop-down per group');
    T.ok(has("blastedLands: 'Blasted Lands'", app) && has("rum: 'Rumsey Rum'", app) && !/[{,]\s*cortex:/.test(app.slice(app.indexOf('var CON_GROUPS'), app.indexOf('function tabCounts'))), 'the slots\' labels: Blasted Lands and Rumsey Rum (no \'cortex\' label)');
    T.ok(has('var g = cfg.consumables[k].group, blk = groups.filter', app), 'one slot per group, its list built from the group\'s items');
    T.ok(has('role="menuitemradio" data-cpick="\' + esc(blk.g) + \':"', app) && has('<b>None</b>', app), 'each list starts with None');
    T.ok(has('<span class="cslotcaret" aria-hidden="true">▾</span>', app) && has('.cslotcaret {', html), 'the slot shows a drop-down arrow');
    T.ok(has("p.classList.toggle('cur', cur); p.setAttribute('aria-checked'", app) && has('.cslotmenu button.cur {', html), 'the open list marks the current pick');
    T.ok(has("if (on) btn.setAttribute('data-tip', conTip(on))", app) && has("icon('consumable_' + on, o.name)", app), 'the slot shows the picked item\'s icon and its tooltip');
    T.ok(has("if (t.id && t.id.indexOf('c_') === 0 && t.checked) {", app) && has("box.dispatchEvent(new Event('change', { bubbles: true }));", app), 'a pick ticks the hidden box and fires change (one per group; "Settings changed")');
    var maxList = (app.match(/var MAX_CONS = \[([^\]]*)\]/) || [])[1] || '';
    T.ok(maxList && BL.slice(1).concat(RUMS.slice(1)).every(function (k) { return maxList.indexOf("'" + k + "'") < 0; }) && maxList.indexOf("'cerebralCortex'") >= 0 && maxList.indexOf("'rumseyRumBlackLabel'") >= 0,
      'Max buffs & consumables: Cerebral Cortex Compound and Rumsey Rum Black Label (user: "turn on the best rumsey and cortex for the max preset"); no Gizzard Gum, Lung Juice or other rum');
    T.group('round 319: tooltips');
    T.ok(gt && [8424, 8411, 21151, 21114, 17048, 20709].every(function (id) { return new RegExp('\\n  ' + id + ': "<table>').test(gt); }), 'tools/gen-tooltips.js carries the six Forever tooltips (CON_ADD)');
    if (WL.CON_TIPS && WL.CON_TIPS[8424]) T.ok(/Gizzard Gum/.test(WL.CON_TIPS[8424]) && /Rumsey Rum Black Label/.test(WL.CON_TIPS[21151]), 'data/con-tips.js has them (after tools/gen-tooltips.js)');
    else T.warn('data/con-tips.js has no tooltip for the new items yet: run node tools/gen-tooltips.js');
  });
})();
