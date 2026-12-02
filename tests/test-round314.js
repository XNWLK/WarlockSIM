// Round 314 tests — six rule changes from public combat-log studies (the user: "change 2, 4, 5, 6, 7, 9"):
//  2. Insight: 35% per landing, 45 s cooldown from the gain, one roll per cast however many targets (rounds 244–313: 5.4%,
//     no cooldown) [A106];
//  4. Draconic Infused Emblem: rolls on every landing on every enemy (extra targets too; never ticks, never Hellfire) [A113];
//  5. an area channel's cast (Rain of Fire) prices a ppmCast item's roll on each enemy on 1 s, not the 1.5 s floor (Kindling
//     Stave; Blade of Eternal Darkness now on each enemy in the area too) [A127][A132];
//  6. Blood Fury multiplies school-only spell power too: the Demonic Brand hit's Shadow-only part is inside its × 1.10 [A32][A51];
//  7. Magister's Regalia / Vestments of the Devout 5: 5% on every cast that costs mana — damaging or not, landed or missed —
//     never on a cast that costs nothing (Life Tap) [A116];
//  9. Searing Dagger (273003): +18 spell power (its in-game tooltip; tools/gen-items.js STATS_FIX).
(function () {
  function det(f) { var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); c.fight.durationVarPct = c.fight.durationVarSec = 0; if (f) f(c); return c; }
  var tb = function (rot, pet, tal) { return { key: 't314', short: 't', name: 't', notes: '', talents: tal || {}, pet: pet || null, sacrifice: null, oil: 'none', rotation: rot }; };
  function wear(ids, ench) {                                         // the gear builder wearing these items (each in the first free slot it fits)
    var s = {};
    ids.forEach(function (id) { s[WL.GEAR_SLOTS.filter(function (g) { return WL.gearFits(g.key, WL.ITEMS[id]) && !s[g.key]; })[0].key] = { id: id }; });
    return { on: true, slots: s, manual: {}, enchants: ench ? { mainHand: { id: ench } } : {} };
  }
  function runs(b, race, c, n, dur, log, s0) { var out = []; for (var s = 1; s <= n; s++) out.push(WL.simulateOnce(b, race, c, { seed: (s0 || 0) + s, duration: dur || 180, log: !!log })); return out; }
  function sum(rs, f) { return rs.reduce(function (a, r) { return a + (f(r) || 0); }, 0); }
  function rowOf(r, k) { return r.bySpell[k] || { casts: 0, landed: 0, misses: 0, crits: 0, hits: 0, dmg: 0 }; }
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }

  T.run('round 314: Insight — 35%, 45 s cooldown, one roll per cast [A106]', function () {
    T.group('round 314: Insight');
    var p = WL.ENCHANT_FX[8216].proc;
    T.ok(p.chancePct === 35 && p.cd === 45 && p.pct === 100 && p.duration === 10, '35% per landing, 45 s cooldown, Spirit +100% for 10 s (unchanged)', JSON.stringify(p));
    T.group('round 314: Insight — Shadow Bolt gains / landings with the cooldown ready');
    var c = det(function (x) { x.gearBuilder = wear([17780], 8216); }), rs = runs(tb(['shadowBolt']), 'human', c, 12, 600, true);
    var ready = 0, gains = 0, minGap = 1e9;
    rs.forEach(function (r) {
      var last = -1e9;
      r.log.forEach(function (e, i) {
        if (e.type === 'buff' && e.spell === 'Insight') { if (last > -1e8) minGap = Math.min(minGap, e.t - last); last = e.t; gains++; }
        if (e.type === 'hit' && e.spell === 'shadowBolt' && e.t >= last + 45 - 1e-6) ready++;
      });
    });
    var se = Math.sqrt(0.35 * 0.65 / ready);
    T.near(gains / ready, 0.35, 4 * se, (gains / ready * 100).toFixed(1) + '% of ' + ready + ' Shadow Bolt hits with the cooldown ready (35% ± ' + (4 * se * 100).toFixed(1) + ')');
    T.ok(minGap >= 45 - 1e-6, 'the smallest gap between two gains is ' + minGap.toFixed(2) + ' s (at least 45 s)');
    T.group('round 314: Insight — Rain of Fire on 3 enemies: one roll per cast');
    var c3 = det(function (x) { x.gearBuilder = wear([17780], 8216); x.fight.targets = 3; }), r3 = runs(tb(['rainOfFire']), 'human', c3, 16, 600, true);
    var rc = 0, rg = 0;
    r3.forEach(function (r) {
      var last = -1e9;
      r.log.forEach(function (e) {
        if (e.type === 'buff' && e.spell === 'Insight') { last = e.t; rg++; }
        if (e.type === 'cast' && e.spell === 'rainOfFire' && e.t >= last + 45 - 1e-6) rc++;
      });
    });
    var se3 = Math.sqrt(0.35 * 0.65 / rc);
    T.near(rg / rc, 0.35, 4 * se3, (rg / rc * 100).toFixed(1) + '% of ' + rc + ' ready casts (one roll a cast: 35%; one per enemy would be 72.5%)');
    T.group('round 314: Insight — a cast at an extra target');
    var cx = det(function (x) { x.gearBuilder = wear([17780], 8216); x.fight.targets = 3; x.fight.multiDot = true; }), onX = 0;
    runs(tb(['corruption', 'shadowBolt']), 'human', cx, 6, 600, true).forEach(function (r) { r.log.forEach(function (e, i) {
      var nx = r.log[i + 1]; if (nx && nx.type === 'buff' && nx.spell === 'Insight' && e.type === 'apply' && /^x[23]:/.test(e.spell)) onX++;
    }); });
    T.ok(onX > 0, 'Corruption landing on an extra target gains it (' + onX + ' times; rounds 244–313: never)');
  });

  T.run('round 314: Draconic Infused Emblem on every landing on every enemy [A113]', function () {
    T.group('round 314: Draconic Infused Emblem');
    var fx = WL.TRINKET_FX[22268], p = fx.proc, d0 = p.duration;
    T.ok(p.perTarget === true && p.chancePct === 8 && p.areaCastPerTarget === true && p.onCurse === true, '8%, perTarget, areaCastPerTarget, onCurse');
    p.duration = 0.0005;                                              // every proc logs (a proc while it is up logs nothing)
    try {
      var c = det(function (x) { x.gearBuilder = wear([22268]); x.fight.targets = 3; x.fight.multiDot = true; });
      var rs = runs(tb(['corruption', 'shadowBolt']), 'human', c, 16, 600, true), xl = 0, xp = 0, afterTick = 0, afterHf = 0;
      rs.forEach(function (r) { r.log.forEach(function (e, i) {
        var nx = r.log[i + 1], pr = nx && nx.type === 'buff' && nx.spell === fx.name;
        if ((e.type === 'apply' || e.type === 'hit') && /^x[23]:(corruption|shadowBolt)$/.test(e.spell)) { xl++; if (pr) xp++; }
        if (e.type === 'tick' && pr) afterTick++;
      }); });
      var se = Math.sqrt(0.08 * 0.92 / xl);
      T.near(xp / xl, 0.08, 4 * se, (xp / xl * 100).toFixed(2) + '% of ' + xl + ' landings on extra targets (8% ± ' + (4 * se * 100).toFixed(2) + '; rounds 209–313: 0)');
      T.eq(afterTick, 0, 'no tick rolls it');
      var rh = runs(tb(['hellfire']), 'human', det(function (x) { x.gearBuilder = wear([22268]); x.fight.targets = 3; }), 3, 120, true);
      T.eq(sum(rh, function (r) { return r.log.filter(function (e) { return e.type === 'buff' && e.spell === fx.name; }).length; }), 0, 'Hellfire rolls nothing');
    } finally { p.duration = d0; }
  });

  T.run('round 314: an area channel\'s cast is priced on 1 s [A127][A132]', function () {
    T.group('round 314: Rain of Fire cast on 1 s');
    T.eq(WL.AREA_CAST_S, 1, 'WL.AREA_CAST_S = 1 s');
    T.ok(WL.ITEM_FX[17780].proc.areaCastPerTarget === true && WL.ITEM_FX[11750].proc.areaCastPerTarget === true, 'Blade of Eternal Darkness and Kindling Stave roll on each enemy in Rain of Fire\'s area');
    T.ok(/Rain of Fire's cast on 1 s/.test(WL.itemFxText(WL.ITEM_FX[11750])), 'the gear builder says so: ' + WL.itemFxText(WL.ITEM_FX[11750]).slice(0, 90));
    [[11750, 1.85], [17780, 1.8]].forEach(function (x) {
      var c = det(function (cc) { cc.gearBuilder = wear([x[0]]); cc.fight.targets = 3; }), rs = runs(tb(['rainOfFire']), 'human', c, 40, 600, false, 100);
      var casts = sum(rs, function (r) { return rowOf(r, 'rainOfFire').landed; }), procs = sum(rs, function (r) { return rowOf(r, 'trinket:' + x[0]).casts; });
      var want = 1 - Math.pow(1 - x[1] / 60, 3), old = 1 - Math.pow(1 - x[1] * 1.5 / 60, x[0] === 11750 ? 3 : 1), se = Math.sqrt(want * (1 - want) / casts);
      T.near(procs / casts, want, 4 * se, WL.ITEM_FX[x[0]].name + ': ' + (procs / casts * 100).toFixed(2) + '% of ' + casts + ' Rain of Fire casts on 3 enemies proc (1 − (1 − ' + x[1] + ' / 60)³ = ' + (want * 100).toFixed(2) + '% ± ' + (4 * se * 100).toFixed(2) + '; old rule ' + (old * 100).toFixed(2) + '%)');
    });
  });

  T.run('round 314: Blood Fury scales the Demonic Brand hit\'s Shadow-only spell power [A32][A51]', function () {
    T.group('round 314: Blood Fury and Demonic Brand');
    var b = WL.BUILDS.filter(function (x) { return WL.talentValue(x, 'demonicBrand', 'charges') > 0 && x.pet; })[0];
    T.ok(!!b, 'a build with Demonic Brand: ' + (b && b.key));
    if (!b) return;
    // The same Shadow spell power, once as Shadow-only and once as generic: RNG and decisions are the same (boss health
    // follows time), so the brand hits match one for one only when Blood Fury multiplies the Shadow-only part as well.
    var mk = function (k) { return det(function (c) { c.gear[k] = (c.gear[k] || 0) + 300; }); };
    var dB = 0, dG = 0, bf = 0, hits = 0;
    for (var s = 1; s <= 3; s++) {
      var rS = WL.simulateOnce(b, 'orc', mk('shadowSp'), { seed: s, duration: 180, log: true }), rG = WL.simulateOnce(b, 'orc', mk('sp'), { seed: s, duration: 180, log: true });
      dB += rowOf(rS, 'pet:brand').dmg; dG += rowOf(rG, 'pet:brand').dmg; hits += rowOf(rS, 'pet:brand').casts;
      bf += rS.log.filter(function (e) { return e.type === 'racial' && e.spell === 'Blood Fury'; }).length;
    }
    T.ok(hits > 50 && bf > 0, hits + ' brand hits, Blood Fury used (' + bf + ' log lines)');
    T.near(dB / dG, 1, 1e-9, 'brand damage with +300 Shadow-only = with +300 generic spell power (' + dB.toFixed(1) + ' / ' + dG.toFixed(1) + ')');
    var ex = WL.explainSpell(b, 'orc', WL.pageDefaultConfig(), 'pet:brand');
    T.ok(ex && ex.notes.some(function (n) { return /Shadow-only part too/.test(n); }), 'the breakdown says Blood Fury multiplies the Shadow-only part too');
  });

  T.run('round 314: Magister\'s / Devout 5 on every cast that costs mana [A116]', function () {
    T.group('round 314: Magister / Devout 5');
    [181, 182].forEach(function (k) { var p = WL.SET_FX[k].at[5]; T.ok(p.onManaCast === true && p.chancePct === 5 && p.amount === 200, WL.SET_FX[k].name + ' (5): 5% per cast that costs mana, 200 mana'); });
    T.ok(/per cast that costs mana/.test(WL.setBonusNote(181, { n: 5 })), 'the gear builder\'s set note: ' + WL.setBonusNote(181, { n: 5 }));
    var name = WL.SET_FX[181].name, pieces = WL.SET_FX[181].pieces.slice(0, 5);
    var c = det(function (x) { x.gearBuilder = wear(pieces); }), rs = runs(tb(['corruption', 'shadowBolt']), 'human', c, 12, 600, true);
    var casts = 0, procs = 0, missProc = 0, tapProc = 0;
    rs.forEach(function (r) { r.log.forEach(function (e, i) {
      if (e.type === 'cast' && (e.spell === 'shadowBolt' || e.spell === 'corruption')) casts++;
      if (e.type !== 'buff' || e.spell !== name) return;
      procs++;
      var nx = r.log[i + 1]; if (nx && nx.type === 'cast' && nx.spell === 'lifeTap') tapProc++;
      if (nx && nx.type === 'cast' && nx.spell === 'shadowBolt') { for (var j = i + 2; j < r.log.length; j++) { var q = r.log[j]; if (q.spell === 'shadowBolt' && (q.type === 'hit' || q.type === 'miss')) { if (q.type === 'miss') missProc++; break; } } }
    }); });
    var se = Math.sqrt(0.05 * 0.95 / casts);
    T.near(procs / casts, 0.05, 4 * se, (procs / casts * 100).toFixed(2) + '% of ' + casts + ' Shadow Bolt and Corruption casts (5% ± ' + (4 * se * 100).toFixed(2) + ')');
    T.ok(missProc > 0, 'a Shadow Bolt that then misses rolled it at its cast (' + missProc + ' times; rounds 210–313: never)');
    T.eq(tapProc, 0, 'Life Tap (no mana cost) never rolls it');
    var rh = runs(tb(['hellfire']), 'human', det(function (x) { x.gearBuilder = wear(pieces); }), 6, 300, true);
    var hc = sum(rh, function (r) { return rowOf(r, 'hellfire').casts; }), hp = sum(rh, function (r) { return r.log.filter(function (e) { return e.type === 'buff' && e.spell === name; }).length; });
    T.ok(hc > 50 && hp > 0, 'Hellfire\'s cast (it costs mana) rolls it: ' + hp + ' of ' + hc + ' casts (rounds 210–313: none)');
  });

  T.run('round 314: Searing Dagger +18 spell power', function () {
    T.group('round 314: Searing Dagger');
    var it = WL.ITEMS[273003];
    T.ok(it && it.stats.sp === 18 && it.stats.spi === 4, 'Searing Dagger: +18 spell power, +4 Spirit', it && JSON.stringify(it.stats));
    var g = src('../tools/gen-items.js');
    if (g) T.ok(/273003: \{ s: \{ splpwr: 18, spi: 4 \}/.test(g), 'tools/gen-items.js STATS_FIX keeps it on a regeneration');
  });
})();
