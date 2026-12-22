// Round 383 tests (Xn: "rank 2 benefits from full spellpower"): two ranks of Shadow Bolt in one priority — shadowBoltMax, the
// highest rank, next to the Shadow Bolt at the build's own rank — the action "Shadow Bolt (highest rank) when mana is at least
// _% or less than _ s remain", Shadow Demo with it, its export / import, the precast, and the cooldown condition's rounding.
(function () {
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function sd() { return clone(WL.BUILDS.filter(function (b) { return b.key === 'demo_pact_succ_sb'; })[0]); }
  function cfgOf(f) { var c = WL.pageDefaultConfig ? WL.pageDefaultConfig() : clone(WL.DEFAULT_CONFIG); c.fight.durationVarPct = c.fight.durationVarSec = 0; if (f) f(c); return c; }
  function mean(b, c, n, dur) { var s = 0; for (var i = 0; i < n; i++) s += WL.simulateOnce(b, 'orc', c, { seed: 100 + i, duration: dur, log: false }).dps; return s / n; }

  T.run('round 383: the highest-rank Shadow Bolt', function () {
    T.group('round 383: the spell');
    var M = WL.SPELLS.shadowBoltMax, B = WL.SPELLS.shadowBolt;
    T.ok(M && ['id', 'rank', 'base', 'coef', 'cast', 'cost', 'school', 'kind'].every(function (f) { return M[f] === B[f]; }), 'the same spell as Shadow Bolt at its highest rank');
    T.ok(WL.isShadowBolt('shadowBoltMax') && WL.isShadowBolt('shadowBolt'), 'talents and effects of Shadow Bolt count for both');
    var S = WL.spellsFor(WL.DEFAULT_CONFIG, { ranks: { shadowBolt: 2 } });
    T.ok(S.shadowBolt.rank === 2 && S.shadowBoltMax.rank === 9 && !S.shadowBoltMax.rankPicked, 'Shadow Bolt picked at Rank 2: that one stays Rank 9');
    var K = WL.spellsFor({ options: { bookRanks: true } }, { ranks: { shadowBolt: 2 } });
    T.ok(K.shadowBoltMax.rank === 10 && K.shadowBoltMax.id === 25307 && K.shadowBoltMax.name === M.name, 'with the book ranks: Rank 10');
    T.ok(WL.ranksOf('shadowBoltMax') === null && WL.rankableSpells(sd()).indexOf('shadowBoltMax') < 0 && WL.rankableSpells(sd()).indexOf('shadowBolt') >= 0, 'no rank to pick for it; the filler\'s rank can be picked');
    T.ok(WL.RULE_SPELLS.indexOf('shadowBoltMax') >= 0 && WL.PRECAST_SPELLS.indexOf('shadowBoltMax') < 0, 'rules can cast it; not a precast of its own');

    T.group('round 383: the action');
    var b = sd(), A = WL.ACTIONS.shadowBoltMax;
    T.ok(A.preFiller && !A.filler && A.params.length === 2 && WL.editorActions().indexOf('shadowBoltMax') >= 0, 'a filler with a condition, two numbers, offered in the editor');
    T.eq(WL.actionLabel(b, 'shadowBoltMax'), 'Shadow Bolt (highest rank) when mana is at least 50% or less than 12 s remain', 'its label with Shadow Demo\'s numbers');
    T.eq(WL.validateBuild(b).join(' | '), '', 'Shadow Demo is a legal build');
    var alone = sd(); alone.rotation = alone.rotation.filter(function (a) { return a !== 'shadowBolt'; });
    T.ok(WL.validateBuild(alone).some(function (e) { return /needs a filler/.test(e); }), 'it still needs a filler below it');
    var orig = A.pick, bad = [], n = 0, hi = 0;
    A.pick = function (S) {
      var r = orig.call(this, S), want = (S.mana >= S.maxMana * 0.5 || S.remaining <= 12) && S.remaining > S.castTime('shadowBoltMax') ? 'shadowBoltMax' : null;
      n++; if (r) hi++; if (r !== want && bad.length < 5) bad.push(S.t.toFixed(2) + ': ' + r); return r;
    };
    var r; try { r = WL.simulateOnce(b, 'orc', cfgOf(), { seed: 7, duration: 180, log: true }); } finally { A.pick = orig; }
    T.ok(n > 40 && hi > 10 && hi < n && !bad.length, n + ' checks, ' + hi + ' at the highest rank: exactly at 50% mana or more, or in the last 12 s, when the bolt still lands', bad.join(' | '));
    var casts = r.log.filter(function (e) { return e.type === 'cast' && WL.isShadowBolt(e.spell); });
    T.ok(casts.some(function (e) { return e.spell === 'shadowBolt' && e.rank === 2; }) && casts.some(function (e) { return e.spell === 'shadowBoltMax' && e.rank == null; }), 'the log has both: ' + casts.filter(function (e) { return e.spell === 'shadowBolt'; }).length + ' at Rank 2, ' + casts.filter(function (e) { return e.spell === 'shadowBoltMax'; }).length + ' at the highest');
    T.ok(r.bySpell.shadowBolt.dmg > 0 && r.bySpell.shadowBoltMax.dmg > 0, 'each with its own row in the breakdown');
  });

  T.run('round 383: Shadow Demo with two ranks', function () {
    T.group('round 383: stronger than one rank with Life Tap');
    var b = sd(), old = WL.oldShadowDemo(), c = cfgOf();
    T.ok(b.ranks && b.ranks.shadowBolt === 2 && b.rotation.slice(-2).join() === 'shadowBoltMax,shadowBolt' && b.rotation.indexOf('lifeTapNeed') < 0 && !b.actWhen, 'Rank 2 as the filler, the highest rank right above it, no Life Tap action');
    [[120, 1.03], [180, 1.04], [300, 1.05]].forEach(function (x) {
      var a = mean(old, c, 40, x[0]), z = mean(b, c, 40, x[0]);
      T.ok(z > a * x[1], x[0] + ' s: ' + a.toFixed(0) + ' → ' + z.toFixed(0) + ' DPS (40 fights each)');
    });
    var s0 = mean(old, c, 40, 60), s1 = mean(b, c, 40, 60);
    T.ok(s1 > s0 * 0.985, '60 s: no worse (' + s0.toFixed(0) + ' → ' + s1.toFixed(0) + ')');
  });

  T.run('round 383: build codes, export and import', function () {
    T.group('round 383: build codes, export and import');
    var b = sd(), c = cfgOf(), d = WL.decodeBuild(WL.encodeBuild(b));
    T.eq(JSON.stringify([d.ranks, d.rotation, d.params]), JSON.stringify([b.ranks, b.rotation, b.params]), 'a build code carries ranks, priority and numbers');
    var e = WL.aplExport(b, c), im = WL.aplImport(e.text, c), t = WL.aplToBuild(im.lines, b);
    T.eq(JSON.stringify([t.build.ranks, t.build.rotation, t.build.params]) + t.warnings.join() + t.errors.join(), JSON.stringify([b.ranks, b.rotation, b.params]), 'its own export comes back as the same build, no warnings');
    T.ok(/exported as "fight time left < Shadow Bolt cast time"/.test(e.warnings.join(' ')), 'the Death Coil finisher counts with the filler at the build\'s rank');
    // as another program would write it: no markers
    var bare = e.text.replace(/ ?\[[A-Za-z]+(:[-\d.,]+)?(\+\d+)? #[0-9a-z]{6}\]/g, ''), t2 = WL.aplToBuild(WL.aplImport(bare, c).lines, b);
    T.ok(t2.build.ranks && t2.build.ranks.shadowBolt === 2 && t2.build.rotation.slice(-2).join() === 'shadowBoltMax,shadowBolt' && !t2.errors.length && !/different ranks/.test(t2.warnings.join(' ')), 'without the markers: Rank 9 with a condition above Rank 2 → the same two actions', t2.warnings.join(' | '));
    T.eq(JSON.stringify(t2.build.params.shadowBoltMax), '{"pct":50,"sec":12}', 'with its two numbers');
    var one = WL.aplToBuild([{ spell: 'shadowBolt', when: { t: 'mana', op: '>=', v: 50 }, ranks: [{ spell: 'shadowBolt', rank: 9, top: true }] }, { spell: 'shadowBolt', ranks: [{ spell: 'shadowBolt', rank: 9, top: true }] }], b);
    T.ok(!one.build.ranks && JSON.stringify(one.build).indexOf('shadowBoltMax') < 0, 'only the highest rank there: plain Shadow Bolt, as before');

    T.group('round 383: the precast');
    var p = cfgOf(function (x) { x.fight.precast = 'shadowBolt'; }), P = function (x) { return WL.simulateOnce(x, 'orc', p, { seed: 3, duration: 60, log: true }).log.filter(function (y) { return y.type === 'cast' && y.precast != null; }).map(function (y) { return y.spell; }).join(); };
    T.eq(P(b), 'shadowBoltMax', 'Precast Shadow Bolt with Shadow Demo: the highest rank');
    T.eq(P(WL.oldShadowDemo()), 'shadowBolt', 'a build with one rank: as before');
    T.ok(/"castSpell":\{"spellId":\{"spellId":11661\}\}\},"doAtValue"/.test(WL.aplExport(b, p).text), 'the export precasts Rank 9 too');
  });

  T.run('round 383: "cooldown at most 0" is true as soon as the spell is ready', function () {
    T.group('round 383: the cooldown condition');
    var t = 250.29, S = { t: t, cds: { deathCoil: t + 2e-14 * t }, build: {} }, w = { t: 'cd', spell: 'deathCoil', op: '<=', v: 0 };
    T.ok(S.cds.deathCoil > t && WL.ruleCond(w, S, {}), 'a rounding rest of the cooldown counts as ready');
    S.cds.deathCoil = t + 0.01;
    T.ok(!WL.ruleCond(w, S, {}), '0.01 s left: not ready');
  });
})();
