// Round 330 tests (the user: "implement the talents that haven't been implemented yet" → "do all") — Soul Harvesting. [A140]
//  * data/talents.js: Soul Harvest for 10 s; while it is up 50 / 100% of your Spirit regeneration also runs while casting, and
//    your Spirit regeneration is 50 / 100% higher (castRegenPct, regenPct, durSec).
//  * fight.soulHarvestEvery (default 0 = never): an add dies under your Drain Soul every N s. Builds with the talent put Drain
//    Soul on it at their next decision (one global cooldown, Drain Soul's mana, no damage); it dies as that global cooldown
//    ends → Soul Harvest. Not MP5, not Life Tap; nothing while channelling.
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.fight.durationVarPct = c.fight.durationVarSec = 0;
    if (f) f(c);
    return c;
  }
  function build(k) { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === k; })[0])); }
  function withSh(b, pts) { b = JSON.parse(JSON.stringify(b)); b.key += '_sh' + pts; b.talents.soulHarvesting = pts; return b; }
  function every(s) { return det(function (c) { c.fight.soulHarvestEvery = s; }); }
  // A plain Shadow Bolt build: every cast spends mana, no channel, so outside Soul Harvest Spirit never regenerates (the
  // 5-second rule) and inside it regenerates at castRegenPct × (1 + regenPct) the whole 10 s.
  var SB = { key: 't330b_sb', name: 't330b', talents: { soulHarvesting: 2 }, pet: null, sacrifice: null, oil: 'none', rotation: ['shadowBolt'] };
  var DL = { key: 't330b_dl', name: 't330b', talents: { soulHarvesting: 2 }, pet: null, sacrifice: null, oil: 'none', rotation: ['drainLife'] };
  function one(b, cfg, seed) { return WL.simulateOnce(b, 'human', cfg, { seed: seed || 3, duration: 120, log: true }); }

  T.run('round 330b: Soul Harvesting — data and setting', function () {
    T.group('round 330b: data and setting');
    var t = WL.TALENT_BY_KEY.soulHarvesting;
    T.ok(t.v.castRegenPct.join() === '50,100' && t.v.regenPct.join() === '50,100' && t.v.durSec.join() === '10,10', 'talent values: while casting 50 / 100%, +50 / 100%, 10 s');
    T.eq(WL.DEFAULT_CONFIG.fight.soulHarvestEvery, 0, 'the setting is off by default (0 = never)');
    if (WL.applySettings) {
      var c = every(30), snap = WL.settingsSnapshot(c);
      T.eq(snap.fight.soulHarvestEvery, 30, 'a settings code carries it');
      var c2 = det(); WL.applySettings(c2, snap); T.eq(c2.fight.soulHarvestEvery, 30, '… and brings it back');
      var c3 = every(25), old = WL.settingsSnapshot(det()); delete old.fight.soulHarvestEvery;
      WL.applySettings(c3, old); T.eq(c3.fight.soulHarvestEvery, 0, 'a code from before the setting gets the default 0');
    }
  });

  T.run('round 330b: Soul Harvesting — off changes nothing', function () {
    T.group('round 330b: off changes nothing');
    var WR = build('wrack_ds'), W2 = withSh(WR, 2);
    var a = one(WR, det()), b = one(W2, det()), c = one(WR, every(30)), d = one(W2, det(function (x) { x.fight.soulHarvestEvery = 0; }));
    T.eq(b.dps, a.dps, 'the talent alone (setting 0): the same fight, ' + a.dps.toFixed(3) + ' DPS');
    T.eq(c.dps, a.dps, 'the setting without the talent: the same fight (no Drain Soul on adds)');
    T.eq(d.dps, a.dps, 'setting 0 with the talent: the same fight');
    T.ok(a.harvestCasts === undefined && !(a.bySpell.drainSoul) && !('soulHarvest' in a.uptime), 'no Soul Harvest fields, no Drain Soul row, no buff');
  });

  T.run('round 330b: Soul Harvesting — Drain Soul on the dying add and Soul Harvest', function () {
    T.group('round 330b: Drain Soul on the dying add, Soul Harvest');
    var cfg = every(30), r = one(SB, cfg), st = WL.computeStats(SB, 'human', cfg), tb = WL.buildSpellTable(SB, st, cfg);
    var casts = r.log.filter(function (e) { return e.type === 'cast' && e.spell === 'drainSoul'; }), kills = r.log.filter(function (e) { return e.type === 'buff' && e.spell === 'soulHarvest'; });
    T.eq(casts.length, 3, 'a 120 s fight, an add every 30 s: 3 Drain Soul casts (30, 60, 90 s)');
    T.ok(casts.every(function (e, i) { return e.harvest && e.t >= 30 * (i + 1) - 1e-9 && e.t < 30 * (i + 1) + 3.5; }), 'each at the first decision after the add is due: ' + casts.map(function (e) { return e.t; }).join(', '));
    T.ok(kills.length === 3 && kills.every(function (k, i) { return Math.abs(k.t - casts[i].t - casts[i].gcd) < 1e-6; }), 'the add dies (Soul Harvest) as the global cooldown ends');
    T.eq(r.harvestCasts, 3, 'res.harvestCasts'); T.eq(r.harvests, 3, 'res.harvests');
    T.near(r.uptime.soulHarvest, 30, 1e-6, 'Soul Harvest is up 3 × 10 s');
    T.ok(r.bySpell.drainSoul.casts === 3 && r.bySpell.drainSoul.dmg === 0, 'its row: 3 casts, no damage');
    T.ok(tb.drainSoul.cost > 0, 'Drain Soul costs ' + tb.drainSoul.cost + ' mana');
    // Exact regeneration: Shadow Bolt spam stays inside the 5-second rule, so all Spirit regeneration is Soul Harvest's.
    var cb = cfg.combat, spi = (cb.spiritRegenBase + cb.spiritRegenPerSpi * st.spi) / 2;
    T.near(r.manaFromSpirit, 3 * 10 * spi * 2, 1e-6, '2/2: 3 × 10 s × ' + spi.toFixed(2) + ' × 2 = ' + r.manaFromSpirit.toFixed(1) + ' mana (100% while casting, +100%)');
    T.ok(r.manaFromHarvest > 0.5 * r.manaFromSpirit && r.manaFromHarvest <= r.manaFromSpirit + 1e-6, '… Soul Harvest mana ' + r.manaFromHarvest.toFixed(1) + ': all of it inside the 5-second rule, half of it outside (the part Spirit gives anyway)');
    var b1 = JSON.parse(JSON.stringify(SB)); b1.talents.soulHarvesting = 1;
    var r1 = one(b1, cfg);
    T.ok(r1.manaFromSpirit >= 3 * 10 * spi * 0.5 * 1.5 - 1e-6 && r1.manaFromSpirit <= 3 * 10 * spi * 1.5 + 1e-6 && r1.manaFromSpirit < r.manaFromSpirit, '1/2: between 10 s × 50% × 1.5 and 10 s × 1.5 a kill (outside the rule: × 1.5): ' + r1.manaFromSpirit.toFixed(1));
    var off = one(SB, det());
    T.eq(off.manaFromSpirit, 0, 'the same build without the setting: no Spirit regeneration at all');
    var m = WL.simulate(SB, 'human', det(function (c) { c.fight.soulHarvestEvery = 30; c.fight.iterations = 20; c.fight.duration = 120; }), {});
    T.ok(m.mana.harvest && Math.abs(m.mana.harvest.castsAvg - 3) < 1e-9 && m.mana.harvest.manaAvg > 0, 'WL.simulate: mana.harvest per fight (' + JSON.stringify(m.mana.harvest) + ')');
    T.ok(m.uptimePct.soulHarvest > 20, 'uptime ' + m.uptimePct.soulHarvest.toFixed(1) + '%');
    T.ok(WL.simulate(SB, 'human', det(function (c) { c.fight.iterations = 5; }), {}).mana.harvest === undefined, 'no mana.harvest without the setting');
  });

  T.run('round 330b: Soul Harvesting — what it does not raise', function () {
    T.group('round 330b: what it does not raise');
    var cfg = every(30);
    var dl = one(DL, cfg), sb = one(SB, cfg);
    T.ok(dl.harvests === 3 && dl.manaFromHarvest < 0.25 * sb.manaFromHarvest, 'a Drain Life spammer channels nearly all the time: little Soul Harvest mana (' + dl.manaFromHarvest.toFixed(0) + ' vs ' + sb.manaFromHarvest.toFixed(0) + ')');
    var mp = det(function (c) { c.fight.soulHarvestEvery = 30; c.gear.mp5 = 50; }), mp0 = det(function (c) { c.gear.mp5 = 50; });
    var a = one(SB, mp), b = one(SB, mp0);
    T.near(a.manaFromSpirit, sb.manaFromSpirit, 1e-6, 'MP5 is not raised: the Spirit part is the same with 50 MP5');
    T.ok(a.lifeTaps <= b.lifeTaps, 'Life Taps with it ' + a.lifeTaps + ', without ' + b.lifeTaps);
    var x = WL.explainSpell(withSh(build('wrack_ds'), 2), 'human', every(30), 'drainSoul');
    T.ok(x && x.notes.some(function (n) { return /Soul Harvesting: every 30 s an add dies/.test(n); }), 'Show the maths: Drain Soul names the casts on dying adds');
    var ex = WL.aplExport ? WL.aplExport(withSh(build('wrack_ds'), 2), every(30), 'human') : null;
    if (ex) T.ok(JSON.stringify(ex).indexOf('Soul Harvesting') >= 0, 'APL export: says the Drain Soul on dying adds is not exported');
  });

  T.run('round 330b: Soul Harvesting — the page', function () {
    T.group('round 330b: the page');
    function get(u) { try { var x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : null; } catch (e) { return null; } }
    var idx = get('../classic.html'), nw = get('../index.html'), app = get('../app/app.js'), col = get('../app/new/column.js');
    if (!idx || !app) { T.warn('the page files cannot be read here: not checked'); return; }
    T.ok(/id="soulHarvestEvery"/.test(idx) && /id="soulHarvestEvery"/.test(nw || ''), 'the setting is on both layouts (classic.html, index.html)');
    T.ok(app.indexOf("['soulHarvestEvery', 'fight', 'soulHarvestEvery']") >= 0, 'app.js saves and loads it');
    T.ok(/soulHarvestEvery: 'soulHarvestEvery'/.test(col || ''), 'the new layout lists it among the fight settings');
    T.ok(/soulHarvesting: \['cond'/.test(app), 'the talent is marked "only with a setting", no longer "not simulated"');
    T.ok(app.indexOf("soulHarvest: ['Soul Harvest (Soul Harvesting)'") >= 0 && app.indexOf("harvestAuto") >= 0, 'the buff has a name and icon; the priority shows the automatic Drain Soul');
  });
})();
