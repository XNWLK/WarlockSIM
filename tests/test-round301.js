// Round 301 tests — Wrack DS's rotation (user: "do 1": search it again, clear wins applied): +6.46 ± 0.16 DPS at the page defaults.
//  * data/builds.js wrack_ds: Shadow Trance at once when free (a DoT cast's global cooldown, a full Wrack), a running Wrack is
//    cut for it with 6 s or less left; rules: Bane of Agony with ≤ 1 s / Siphon Life with ≤ 2 s left are recast when free.
//  * the first built-in build with lines of its own ('rule:N'): build codes, validateBuild, APL export / import (apl-io.js:
//    "free" → the channel is not running; own lines kept whole in a hidden row), armory copies, talent point value.
(function () {
  var FREE = [{ t: 'fsr', op: '<', v: 1.9 }, { t: 'fsr', op: '>=', v: 5.5 }];
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.fight.durationVarPct = c.fight.durationVarSec = 0;
    if (f) f(c); return c;
  }
  function sheet() { return JSON.parse(JSON.stringify(WL.BUILDS.filter(function (b) { return b.key === 'wrack_ds'; })[0])); }
  function old() {                                        // the priority before round 301
    var b = sheet(); b.rotation = b.rotation.filter(function (a) { return !/^rule:/.test(a); }); delete b.rules;
    b.actWhen.shadowTrance = { t: 'aura', aura: 'shadowTrance', op: '<=', v: 8 }; return b;
  }
  function canon(x) { return JSON.stringify(WL.APL_IO.canon(x == null ? null : x)); }
  function parts(b) { return canon([b.rotation, WL.cleanParams(b.params, b.rotation) || null, b.actWhen || null, b.rules || null]); }
  function rows(text) { return text.slice(text.indexOf('\npriority:\n')).split('\n').filter(function (l) { return /^ {2}`/.test(l); }).map(function (l) { return JSON.parse(l.trim().slice(1, -1)); }); }
  function castsOf(L, k) { return L.filter(function (e) { return e.type === 'cast' && e.spell === k; }); }
  if (WL.APL_IO) WL.APL_IO.precastFights = 8;             // the export's precast pick in fewer fights (not tested here)

  T.run('round 301: Wrack DS — the list', function () {
    T.group('round 301: the list');
    var b = sheet();
    T.eq(b.rotation.join(), 'curseOfElements,deathCoilFinisher,corruption,rule:0,baneOfAgony,shadowTrance,rule:1,siphonLife,lifeTapNeed,activateTrinket,wrack', 'the priority: each early refresh right above its own action');   // round 316: Curse of the Elements first
    T.eq(JSON.stringify(b.rules), JSON.stringify([['baneOfAgony', 1], ['siphonLife', 2]].map(function (x) {
      return { spell: x[0], when: { t: 'all', c: [{ t: 'dot', spell: x[0], op: '<=', v: x[1] }, { t: 'any', c: FREE }, { t: 'paysOff', spell: x[0] }] } };
    })), 'two lines of its own: Bane of Agony ≤ 1 s, Siphon Life ≤ 2 s left, when free, while it still pays off');
    T.eq(canon(b.actWhen), canon({ lifeTapNeed: { t: 'fsr', op: '>=', v: 6 }, shadowTrance: { t: 'any', c: [{ t: 'aura', aura: 'shadowTrance', op: '<=', v: 6 }].concat(FREE) } }), 'Shadow Trance: 6 s or less left, or free; Life Tap as before');
    T.eq(JSON.stringify(b.params), '{"lifeTapNeed":{"pct":40,"sec":25}}', 'Life Tap\'s numbers unchanged');
    T.eq(WL.validateBuild(b).join(' | '), '', 'a legal build');
    T.ok(/used right away after a DoT cast or a full Wrack; Wrack is cut for it only when the proc is about to run out \(6 s left\)/.test(b.notes) && !/held for 2 seconds/.test(b.notes), 'its notes say so');
    T.ok(b.rotation.every(function (a) { return !!WL.actionOf(a, b); }) && /^Bane of Agony if \(Bane of Agony time left <= 1 s and /.test(WL.actionLabel(b, 'rule:0')) && /^Siphon Life if \(Siphon Life time left <= 2 s and /.test(WL.actionLabel(b, 'rule:1')), 'the lines in words');
    T.eq(WL.effectiveRotation(b, det(function (c) { c.fight.targets = 2; c.fight.multiDot = true; })).join(), b.rotation.join().replace('lifeTapNeed', 'multiDot,lifeTapNeed'), 'multi-DoT still goes right above Life Tap');
  });

  T.run('round 301: Wrack DS — what it does', function () {
    T.group('round 301: decisions');
    var b = sheet();
    function S(o) {
      var s = Object.assign({ t: 60, remaining: 100, build: b, buffs: {}, cds: {}, dots: {}, lastSpend: 60 - (o.fsr == null ? 3 : o.fsr), spendAt: null }, o);
      s.dotLeft = function (k) { return s.dots[k] || 0; }; s.buff = function (k) { return s.buffs[k] > s.t; }; s.has = function () { return true; }; s.ready = function () { return true; };
      s.castTime = function () { return 0; }; return s;
    }
    function pick(key, o) { return WL.actionOf(key, b).pick(S(o)); }
    [[0.5, true], [1.5, true], [1.89, true], [1.91, false], [3, false], [5.4, false], [5.5, true], [6.15, true], [8, true]].forEach(function (x) {
      T.ok(!!pick('rule:0', { fsr: x[0], dots: { baneOfAgony: 1 } }) === x[1] && !!pick('rule:1', { fsr: x[0], dots: { siphonLife: 2 } }) === x[1] && !!pick('shadowTrance', { fsr: x[0], buffs: { shadowTrance: 69 } }) === x[1],
        x[0] + ' s after the last mana spent: ' + (x[1] ? 'free — Bane of Agony at 1 s, Siphon Life at 2 s, a fresh Nightfall proc' : 'in a Wrack — none of the three'));
    });
    T.ok(!pick('rule:0', { fsr: 6.2, dots: { baneOfAgony: 1.01 } }) && !pick('rule:1', { fsr: 6.2, dots: { siphonLife: 2.01 } }), 'never earlier than that');
    T.ok(pick('shadowTrance', { fsr: 3, buffs: { shadowTrance: 66 } }) === 'shadowBolt' && !pick('shadowTrance', { fsr: 3, buffs: { shadowTrance: 66.01 } }) && !pick('shadowTrance', { fsr: 6.2 }), 'in a Wrack: with 6 s or less left only; no proc, no bolt');
    T.ok(pick('baneOfAgony', { fsr: 3 }) === 'baneOfAgony' && pick('siphonLife', { fsr: 3 }) === 'siphonLife', 'their own actions recast a missing DoT at any time, as before');
    T.ok(!pick('rule:0', { fsr: 6.2, remaining: 5 }), 'not when it no longer pays off');

    T.group('round 301: fights');
    function study(bb) {
      var o = { early: 0, badEarly: [], bolts: 0, heldCut: [], cutLate: 0 };
      for (var seed = 1; seed <= 6; seed++) {
        var L = WL.simulateOnce(bb, 'orc', det(), { seed: seed, duration: 180, log: true }).log, clips = {}, end = {}, st = 0;
        L.forEach(function (e) { if (e.type === 'clip' && e.spell === 'wrack') clips[e.t.toFixed(3)] = 1; });
        var lastSpend = -99;
        L.forEach(function (e) {
          if (e.type === 'proc' && e.spell === 'shadowTrance') st = e.t + 10;
          if (e.type !== 'cast') return;
          var lim = e.spell === 'baneOfAgony' ? 1 : e.spell === 'siphonLife' ? 2 : 0;
          if (lim) {
            var left = (end[e.spell] || 0) - e.t;
            // free = not in the middle of a Wrack: less than 1.9 s or at least 5.5 s since the last spell that costs mana
            if (left > 1e-6) { o.early++; if (left > lim + 1e-6 || !(e.t - lastSpend < 1.9 || e.t - lastSpend >= 5.5)) o.badEarly.push(e.spell + ' at ' + e.t + ' (' + left.toFixed(2) + ' s left)'); }
            end[e.spell] = e.t + WL.SPELLS[e.spell].duration;
          }
          if (e.spell === 'shadowBolt') {
            o.bolts++;
            var d = e.t - lastSpend;
            if (!(d < 1.9 || d >= 5.5)) { if (st - e.t > 6 + 0.16) o.heldCut.push(e.t + ': ' + (st - e.t).toFixed(2) + ' s left'); else o.cutLate++; }   // 0.15 s: the clip reaction (round 291)
          }
          if (e.spell !== 'lifeTap' && e.spell !== 'amplifyCurse') lastSpend = e.t;
        });
      }
      return o;
    }
    var n = study(b), p = study(old());
    T.ok(n.early >= 4 && p.early === 0, 'early refreshes in 6 fights of 180 s: ' + n.early + ' (before round 301: ' + p.early + ')');
    T.eq(n.badEarly.slice(0, 3).join(' | '), '', 'each one when free and with at most 1 s (Bane of Agony) / 2 s (Siphon Life) left');
    T.ok(n.bolts > 15 && n.cutLate > 0, 'Shadow Trance bolts: ' + n.bolts + ', ' + n.cutLate + ' of them into a Wrack');
    T.eq(n.heldCut.slice(0, 3).join(' | '), '', 'a Wrack is cut for a bolt only with 6 s of Shadow Trance or less');
    var c = WL.cfgFor ? WL.cfgFor(b, WL.pageDefaultConfig()) : WL.pageDefaultConfig(), diff = 0, d2 = 0, N = 400;
    var run = function (x) { var s = WL.computeStats(x, 'orc', c), t = WL.buildSpellTable(x, s, c), a = []; for (var i = 0; i < N; i++) { var fp = WL.fightParams(c, i); a.push(WL.simulateOnce(x, 'orc', c, { stats: s, table: t, seed: fp.seed, duration: fp.duration, log: false }).dps); } return a; };
    var A = run(b), B = run(old());
    A.forEach(function (x, i) { var y = x - B[i]; diff += y; d2 += y * y; });
    diff /= N; var se = Math.sqrt((d2 / N - diff * diff) / N);
    T.ok(diff > 3 && diff < 10, 'page defaults, ' + N + ' paired fights: +' + diff.toFixed(2) + ' ± ' + se.toFixed(2) + ' DPS over the old priority (20,000 fights: +6.46 ± 0.16)');
  });

  T.run('round 301: Wrack DS — copies, codes, APL', function () {
    T.group('round 301: build code, copies');
    var b = sheet(), d = WL.decodeBuild(WL.encodeBuild(b));
    T.eq(parts(d), parts(b), 'a build code brings back the priority, its lines, conditions and numbers');
    T.eq(WL.validateBuild(d).join(' | '), '', 'legal');
    var c = det(), one = function (x) { return WL.simulateOnce(x, 'orc', c, { seed: 7, duration: 120 }).dps; };
    T.ok(Math.abs(one(d) - one(b)) < 1e-9, 'the same fight');
    var m = WL.buildWithoutPoint(b, 'malevolence'), s = WL.buildWithoutPoint(b, 'siphonLife');
    T.eq(JSON.stringify(m.build.rules), JSON.stringify(b.rules), '"Value of each point" keeps the lines');
    T.ok(s.build.rotation.indexOf('siphonLife') < 0 && castsOf(WL.simulateOnce(s.build, 'orc', c, { seed: 3, duration: 60, log: true }).log, 'siphonLife').length === 0, 'without Siphon Life its line never casts');
    var x = sheet(); delete x.talents.siphonLife;
    T.ok(/Rule 2: Siphon Life needs the Siphon Life talent/.test(WL.validateBuild(x).join(' | ')), 'a line whose talent is missing is an error while it is in the priority');
    x.rotation = x.rotation.filter(function (a) { return a !== 'rule:1' && a !== 'siphonLife'; });
    T.ok(!/Rule 2/.test(WL.validateBuild(x).join(' | ')), '… and none once it is out of it');
    if (WL.armoryBuild) {
      var t = JSON.parse(JSON.stringify(b.talents)); delete t.siphonLife; t.grimReach = 1;
      var ab = WL.armoryBuild(t, 'x');
      T.ok(ab.build.rotation.indexOf('rule:0') >= 0 && ab.build.rotation.indexOf('rule:1') < 0 && !/Rule \d/.test(WL.validateBuild(ab.build).join(' | ')), 'an armory copy without Siphon Life: its line goes out of the priority, no fault');
    }

    T.group('round 301: APL export and import');
    var e = WL.aplExport(b, WL.pageDefaultConfig(), 'orc'), R = rows(e.text);
    [e.text, e.json].forEach(function (txt, j) {
      var im = WL.aplImport(txt), tb = WL.aplToBuild(im.lines, b);
      T.eq(parts(tb.build), parts(b), (j ? 'JSON' : 'text') + ': export → import gives the same priority, lines, conditions and numbers');
      T.ok(!im.warnings.concat(tb.warnings, tb.errors).length && !im.notes.some(function (w) { return /is casting/.test(w); }), '… with no warning');
    });
    var byId = function (id) { return R.filter(function (r) { return r.action.castSpell && r.action.castSpell.spellId.spellId === id && !/\[auto /.test(r.notes || ''); }); };
    var boa = byId(11713), sl = byId(18881), sb = byId(11661), NC = canon({ not: { val: { spellIsChanneling: { spellId: { spellId: 1316697 } } } } });
    T.ok(boa.length === 2 && sl.length === 2 && sb.length === 1, 'Bane of Agony and Siphon Life: two rows each, one Shadow Bolt row');
    T.ok(canon(boa[0].action.condition.and.vals[1]) === NC && canon(sl[0].action.condition.and.vals[1]) === NC && canon(sb[0].action.condition.and.vals[1].or.vals[0]) === NC && /"6s"/.test(JSON.stringify(sb[0])),
      '"free" is "Wrack is not being channelled" there; the Nightfall bolt: that, or 6 s left');
    T.ok(canon(boa[1].action.condition).indexOf('spellIsChanneling') < 0 && canon(sl[1].action.condition).indexOf('spellIsChanneling') < 0, 'their own actions (missing → recast) as before');
    var wr = R.filter(function (r) { return r.action.channelSpell; })[0].action.channelSpell.interruptIf;
    T.ok(JSON.stringify(wr).split('spellIsChanneling').length === 4, 'the Wrack row\'s interrupt condition has the same parts: false while Wrack runs, so the early refreshes and a fresh proc do not cut it');
    T.eq(R.filter(function (r) { return r.hide && / \[line:1 #[0-9a-z]{6}\]$/.test(r.notes); }).length, 2, 'the two lines are kept whole in hidden rows for the way back');
    T.ok(e.warnings.some(function (w) { return /free: not in a running Wrack\) is exported as "Wrack is not being channelled"/.test(w); }) && !e.warnings.some(function (w) { return /the whole "or" is left out/.test(w); }), 'warned; no "or" is left out');
    var ed = e.text.split('\n').map(function (l) { return /\[rule #/.test(l) && /Bane of Agony if/.test(l) ? l.replace('"12s"', '"20s"') : l; }).join('\n'), ie = WL.aplImport(ed);
    var L0 = ie.lines.filter(function (l) { return l.spell === 'baneOfAgony'; })[0];
    T.ok(ed !== e.text && L0 && JSON.stringify(L0.when).indexOf('"paysOff"') < 0 && /"v":20/.test(JSON.stringify(L0.when)), 'a line changed there is read from its APL, not from the hidden row');

    T.group('round 301: other own lines');
    var o = sheet(); o.rotation = ['rule:0', 'rule:1', 'wrack']; delete o.actWhen; delete o.params; o.vars = { Late: { cond: { t: 'fight', what: 'remaining', op: '<', v: 30 } } };
    o.rules = [{ spell: 'corruption', name: 'Mine', when: { t: 'all', c: [{ t: 'freeMana' }, { t: 'var', name: 'Late' }] } }, { spell: 'siphonLife', when: { t: 'fsr', op: '>=', v: 6 } }];
    var oe = WL.aplExport(o, det()), oi = WL.aplImport(oe.text), ob = WL.aplToBuild(oi.lines, o).build;
    T.eq(canon(ob.rules), canon([{ spell: 'corruption', name: 'Mine', when: { t: 'all', c: [{ t: 'freeMana' }, { t: 'fight', what: 'remaining', op: '<', v: 30 }] } }, { spell: 'siphonLife', when: { t: 'fsr', op: '>=', v: 6 } }]),
      'a line with a part that has no equivalent, and one with no row there at all ("siphonLife ≥ 6 s after mana"), come back whole (a named condition put in place)');
    T.ok(/\[line:0 #/.test(oe.text) && /\[line:1 #/.test(oe.text), 'both kinds of hidden row');
    var ex = sheet(); ex.rotation = ['rule:0', 'wrack']; delete ex.actWhen; ex.rules = [{ spell: 'corruption', when: { t: 'dot', spell: 'corruption', op: '<=', v: 0.5 } }];
    T.ok(!/\[line:/.test(WL.aplExport(ex, det()).text), 'a line with an exact equivalent needs no hidden row');
    var nf = sheet(); nf.rotation = ['rule:0', 'shadowBolt']; delete nf.actWhen; nf.rules = [{ spell: 'corruption', when: { t: 'all', c: [{ t: 'dot', spell: 'corruption', op: '<=', v: 0 }, { t: 'any', c: FREE }] } }];
    T.ok(!/spellIsChanneling/.test(WL.aplExport(nf, det()).text), 'a build whose filler is not a channel: the pair has no such meaning, left out as before');
  });
})();
