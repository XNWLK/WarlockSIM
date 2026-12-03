// Round 318 tests — the user, 2026-12-03: "i noticed cerebral cortex and the other blasted lands consumables dont currently
// stack. they should. so cerebral cortex int stacks with every other int consumable and buff."
//  * data/consumables.js: Cerebral Cortex Compound is no longer marked elixirStats, so the round 249 elixir rule (only the
//    largest elixir amount of a stat counts, none while Arcane Intellect is up) does not touch it: its +25 Intellect always
//    adds. Elixir of the Owl keeps the rule (Arcane Intellect still overwrites it).
(function () {
  var b0 = { key: 't318', talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: [] };
  // Engine default settings with every raid buff and consumable off, then the listed ones on.
  function st(buffs, cons) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    Object.keys(c.buffs).forEach(function (k) { c.buffs[k].on = buffs.indexOf(k) >= 0; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = cons.indexOf(k) >= 0; });
    return WL.computeStats(b0, 'orc', c);
  }
  function src(s) { return s.breakdown.filter(function (x) { return x.stat === 'int'; }).map(function (x) { return x.source; }); }

  T.run('round 318: Cerebral Cortex Compound always stacks', function () {
    var s0 = st([], []), ai = st(['arcaneIntellect'], []);
    T.group('round 318: the data');
    T.ok(!WL.CONSUMABLES.cerebralCortex.elixirStats, 'Cerebral Cortex Compound is not under the elixir rule');
    T.eq(WL.CONSUMABLES.cerebralCortex.int, 25, '… and still gives +25 Intellect');
    T.ok(WL.CONSUMABLES.elixirOwl.elixirStats, 'Elixir of the Owl still is');
    T.ok(!/does not add|none with/.test(WL.CONSUMABLES.cerebralCortex.desc), 'its text no longer says it does not stack: ' + WL.CONSUMABLES.cerebralCortex.desc);
    T.ok(!/Cortex/.test(WL.CONSUMABLES.elixirOwl.desc), 'the Owl\'s text no longer names the Cortex: ' + WL.CONSUMABLES.elixirOwl.desc);

    T.group('round 318: Intellect');
    var cx = st([], ['cerebralCortex']);
    T.near(cx.int - s0.int, 25, 1e-9, 'Cerebral Cortex Compound alone: +25 Intellect');
    var oc = st([], ['elixirOwl', 'cerebralCortex']);
    T.near(oc.int - s0.int, 50, 1e-9, 'Cerebral Cortex Compound + Elixir of the Owl: +50 Intellect');
    T.ok(src(oc).every(function (x) { return !/does not add to/.test(x); }), '… the breakdown lists both, neither "does not add to" (' + src(oc).join(' | ') + ')');
    var aic = st(['arcaneIntellect'], ['cerebralCortex']);
    T.near(aic.int - s0.int, 31 + 25, 1e-9, 'Cerebral Cortex Compound + Arcane Intellect: both count (+56)');
    T.ok(src(aic).some(function (x) { return x === 'Cerebral Cortex Compound'; }) && src(aic).every(function (x) { return !/replaces/.test(x); }),
      '… the breakdown lists the Cortex and Arcane Intellect replaces nothing (' + src(aic).join(' | ') + ')');
    var aio = st(['arcaneIntellect'], ['elixirOwl']);
    T.near(aio.int, ai.int, 1e-9, 'Elixir of the Owl alone is still overwritten by Arcane Intellect');
    var all = st(['arcaneIntellect'], ['elixirOwl', 'cerebralCortex']);
    T.near(all.int - ai.int, 25, 1e-9, 'Arcane Intellect + Owl + Cortex: Arcane Intellect + the Cortex (the Owl adds none)');
    var food = st(['arcaneIntellect', 'markOfTheWild'], ['cerebralCortex', 'soaringPamplona']), food0 = st(['arcaneIntellect', 'markOfTheWild'], ['soaringPamplona']);
    T.near(food.int - food0.int, 25, 1e-9, 'beside Mark of the Wild and the +20 Intellect food: the Cortex still adds +25');
    var k0 = st(['blessingOfKings'], ['elixirOwl']), k1 = st(['blessingOfKings'], ['elixirOwl', 'cerebralCortex']);
    T.near(k1.int - k0.int, 25 * 1.1, 1e-9, 'Blessing of Kings multiplies the Cortex\'s Intellect');
  });
})();
