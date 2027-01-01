// Round 291 tests (user: "yes add the clip reaction with a setting to turn it off?"): fight.clipReaction (default on). A
// channel cut short for a higher-priority action is cut the channel-end delay (fight.channelEndDelayMs, 150 ms) + latency after
// the tick that found the action ready, like a natural end; the channel keeps running until then (a tick that lands first still
// counts), then the next decision is taken at once. Off = cut exactly on the tick, bit for bit as before round 291. Round 290:
// no log sample of a tick-timed clip; 12 logged Wrack clips (for Drain Soul / Nightfall) came 400-890 ms after the last tick.
(function () {
  function det(f) {
    var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG));
    c.combat.baseHitPct = 100; c.combat.maxHitPct = 100; c.fight.durationVarPct = c.fight.durationVarSec = 0; c.options.useCurseOfElements = false;
    c.combat.levelResist.on = true;   // round 336: off by default; the pinned numbers were made with it on
    if (f) f(c); return c;
  }
  function sheet(k) { return JSON.parse(JSON.stringify(WL.BUILDS.concat(WL.RETIRED_BUILDS || []).filter(function (b) { return b.key === k; })[0])); }
  // Wrack DS's priority before round 301 (the numbers pinned here are from it; its talents are the same again since round 307)
  function wrack300() { var b = sheet('wrack_ds'); b.rotation = b.rotation.filter(function (a) { return !/^rule:/.test(a); }); delete b.rules; b.actWhen.shadowTrance = { t: 'aura', aura: 'shadowTrance', op: '<=', v: 8 }; return b; }
  function once(b, c, dur, seed) { return WL.simulateOnce(b, 'orc', c, { seed: seed || 3, duration: dur || 120, log: true }); }
  function dpsList(b, c, n) { var st = WL.computeStats(b, 'orc', c), tb = WL.buildSpellTable(b, st, c), d = []; for (var i = 0; i < n; i++) { var fp = WL.fightParams(c, i); d.push(WL.simulateOnce(b, 'orc', c, { stats: st, table: tb, seed: fp.seed, duration: fp.duration, log: false }).dps); } return d; }
  function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }
  function off(c) { c.fight.clipReaction = false; return c; }
  // Each priority clip of a Wrack (not for health / a timeline): its time minus the Wrack ticks before it in that channel,
  // and whether the next cast starts at the clip.
  function clips(r) {
    var L = r.log, out = [];
    for (var i = 0; i < L.length; i++) {
      if (L[i].type !== 'clip' || L[i].spell !== 'wrack' || L[i].for === 'health' || L[i].for === 'timeline') continue;
      var start = -1; for (var j = i - 1; j >= 0; j--) if (L[j].type === 'cast' && L[j].spell === 'wrack') { start = j; break; }
      var ticks = L.slice(start + 1, i).filter(function (e) { return e.type === 'tick' && e.spell === 'wrack' && !e.extra; }).map(function (e) { return e.t; });
      var nx = L.slice(i + 1).filter(function (e) { return e.type === 'cast'; })[0];
      out.push({ t: L[i].t, ticks: ticks, after: ticks.length ? +(L[i].t - ticks[ticks.length - 1]).toFixed(6) : null, next: nx ? +(nx.t - L[i].t).toFixed(6) : null });
    }
    return out;
  }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }

  T.run('round 291: the clip reaction', function () {
    T.group('the setting');
    T.eq(WL.DEFAULT_CONFIG.fight.clipReaction, true, 'on by default');
    T.eq(WL.pageDefaultConfig().fight.clipReaction, true, 'the page starts with it on');

    T.group('on: the clip comes the channel-end delay after the tick');
    var b = wrack300(), ron = once(b, det()), roff = once(b, det(off));
    var con = clips(ron), coff = clips(roff);
    T.ok(con.length > 5 && coff.length > 5, 'Wrack DS, 120 s: ' + con.length + ' Wracks cut short (on), ' + coff.length + ' (off)');
    T.eq(uniq(con.map(function (x) { return x.after; })).join(), '0.15', 'on: every clip 150 ms after the last Wrack tick');
    T.eq(uniq(con.map(function (x) { return x.next; })).join(), '0', '… and the next cast starts at the clip (no further delay)');
    T.eq(uniq(coff.map(function (x) { return x.after; })).join(), '0', 'off: every clip exactly on the tick (as before round 291)');
    T.eq(uniq(coff.map(function (x) { return x.next; })).join(), '0', '… the next cast at once');
    var rl = once(b, det(function (c) { c.fight.latencyMs = 100; }));
    T.eq(uniq(clips(rl).map(function (x) { return x.after; })).join(), '0.25', 'latency adds to it (150 + 100 ms after the tick)');
    var rl0 = once(b, det(function (c) { c.fight.latencyMs = 100; off(c); })), cl0 = clips(rl0);
    T.ok(cl0.length > 5 && uniq(cl0.map(function (x) { return x.after; })).join() === '0' && uniq(cl0.map(function (x) { return x.next; })).join() === '0.1', 'off with latency: cut on the tick, the next cast 100 ms later (as before)');
    var r0 = once(b, det(function (c) { c.fight.channelEndDelayMs = 0; }));
    T.eq(uniq(clips(r0).map(function (x) { return x.after; })).join(), '0', 'channel-end delay 0: on the tick');

    T.group('a tick that lands during the wait counts');
    var rw = once(b, det(function (c) { c.fight.channelEndDelayMs = 1500; })), cw = clips(rw);
    var withTick = cw.filter(function (x) { return x.ticks.length >= 2 && Math.abs(x.t - x.ticks[x.ticks.length - 2] - 1.5) < 1e-6 && x.after < 1.5 - 1e-6; });
    T.ok(cw.length > 3, 'a 1.5 s delay (Wrack ticks every 1 s): ' + cw.length + ' Wracks still cut short');
    T.eq(withTick.length, cw.length, 'each clip 1.5 s after the tick that found the action, with the next tick in between (counted: ' + withTick.length + ' of ' + cw.length + ')');
    var nLog = rw.log.filter(function (e) { return e.type === 'tick' && e.spell === 'wrack' && !e.extra; }).length;
    T.eq(rw.bySpell.wrack.ticks, nLog, 'and they are dealt: the Wrack ticks counted = the Wrack ticks in the log (' + nLog + ')');

    T.group('off: bit for bit as before round 291');
    var shareNow = WL.fittedShare; WL.fittedShare = function (R, l) { return R / (Math.abs(R) + 8 * (l || 60) + 19); };   // round 406: the resistance curve of then
    try { roff = once(b, det(off)); } finally { WL.fittedShare = shareNow; }
    // round 391 changed the damage of Corruption and Bane of Agony (not a clip or a cast): 737.0297441868174 and 18880.849072 until then, checked on v294
    T.near(roff.dps, 742.2180719009834, 1e-9, 'Wrack DS, deterministic 120 s fight, seed 3: the pinned DPS');
    T.eq(roff.clipped + ' / ' + roff.log.length, '13 / 397', '… the same 13 clips and 397 log lines');
    var hm = WL.ITEM_FX[13937], d20; delete WL.ITEM_FX[13937];   // round 300: without Headmaster's Charge's Use (+20 Intellect), as it was then
    var c20 = off(WL.pageDefaultConfig()); c20.extra = { critPct: 3 / 60 };   // round 303: the Orc's −3 Intellect takes 0.05% crit since then; given back here
    // round 316: Curse of the Elements first + ± 5 s fights — given back here too (CoE in its old place behind Siphon Life, ± 10%
    // fights): with both the pinned sum is reproduced exactly
    var b316 = JSON.parse(JSON.stringify(b)); b316.rotation = b316.rotation.filter(function (a) { return a !== 'curseOfElements'; }); b316.rotation.splice(b316.rotation.indexOf('siphonLife') + 1, 0, 'curseOfElements');
    c20.fight.durationVarMode = 'pct';
    c20.combat.levelResist.on = true;   // round 336: level resistance was on by default then (off since round 336), given back here
    c20.gearMode = 'preBis';   // round 334: the page starts on Phase 1 BiS; the sum was made in Realistic Pre-BiS, given back here
    c20.combat.spiritRegenBase = 8;   // round 332b: the Classic Spirit regeneration of then given back (8 + Spirit / 4 per 2 s; now 12.5 + Spirit / 4 above 50 Spirit [A148])
    // 2026-12-10 (user: "since 30sp can be enchanted on everyone it now becomes an option for pre raid bis as well as P1" → "Best 1H
    // setup"): Wrack DS's list wields Sageblade + Book of the Dead now; its staff list of then (Headmaster's Charge with +65 Spell
    // Power, no off hand) is put back for this sum, the sums moved by the items' and enchants' own stats
    var keep = WL.PRE_BIS_GEAR.wrack_ds, x = JSON.parse(JSON.stringify(keep)), outSt = [WL.ITEMS[keep.slots.mainHand].stats];
    if (keep.slots.offHand) outSt.push(WL.ITEMS[keep.slots.offHand].stats);
    ['mainHand', 'offHand'].forEach(function (sl) { var e = keep.enchants[sl] && WL.ENCHANTS[keep.enchants[sl].id]; if (e) outSt.push(e.stats); });
    x.slots.mainHand = 13937; delete x.slots.offHand; x.enchants.mainHand = { id: 7662 }; delete x.enchants.offHand;
    outSt.forEach(function (st) { Object.keys(st).forEach(function (k) { x.sums[k] = (x.sums[k] || 0) - st[k]; }); });
    [WL.ITEMS[13937].stats, WL.ENCHANTS[7662].stats].forEach(function (st) { Object.keys(st).forEach(function (k) { x.sums[k] = (x.sums[k] || 0) + st[k]; }); });
    WL.PRE_BIS_GEAR.wrack_ds = x;
    WL.fittedShare = function (R, l) { return R / (Math.abs(R) + 8 * (l || 60) + 19); };
    try { d20 = dpsList(b316, c20, 20); } finally { WL.fittedShare = shareNow; if (hm) WL.ITEM_FX[13937] = hm; WL.PRE_BIS_GEAR.wrack_ds = keep; }
    T.eq(d20.reduce(function (a, x) { return a + x; }, 0).toFixed(6), '18946.769868', 'Wrack DS, page defaults, 20 fights: the pinned sum of DPS');
    ['demo_pact_succ_sb', 'demo_pact_fire', 'destro_incin_succ', 'destro_incin_ds'].forEach(function (k) {
      var bk = sheet(k), a = dpsList(bk, WL.pageDefaultConfig(), 30), z = dpsList(bk, off(WL.pageDefaultConfig()), 30);
      T.ok(a.every(function (x, j) { return x === z[j]; }), k + ': on and off fight the same (it cuts no channel)');
    });

    T.group('unchanged: health and timeline clips, the recast after tick N');
    // round 119's fixture: a Hellfire on the timeline with too little health (round 383: it waits; before, it stopped before the tick that would kill you)
    var bh = { key: 't291h', short: 't', name: 't', notes: '', talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: ['hellfire'], timeline: [{ t: 20, k: 'hellfire' }] };
    var hc = function (c) { c.fight.healAmount = 0; c.fight.targets = 3; };
    var h1 = WL.simulateOnce(bh, 'human', det(hc), { seed: 3, duration: 60, log: true }), h0 = WL.simulateOnce(bh, 'human', det(function (c) { hc(c); off(c); }), { seed: 3, duration: 60, log: true });
    var hHell = function (r) { return r.log.filter(function (e) { return e.spell === 'hellfire' && (e.type === 'cast' || e.type === 'clip'); }).map(function (e) { return e.type + ' ' + e.t; }).join(); };
    T.ok(/^cast [\d.]+$/.test(hHell(h1)) && hHell(h1) === hHell(h0) && h1.dps === h0.dps && h1.health.min > 0, 'Hellfire with too little health: the same with the setting on and off (' + hHell(h1) + ')');
    var w5 = sheet('wrack_ds'); w5.key = 't291r'; w5.rotation = ['wrack']; delete w5.actWhen; w5.params = Object.assign({}, w5.params, { wrack: { tick: 5 } });
    T.eq(once(w5, det(), 30).dps, once(w5, det(off), 30).dps, 'Wrack cast again on itself after its tick 5: the same with the setting on and off');
  });

  T.run('round 291: Wrack DS with the clip reaction', function () {
    T.group('what it costs');
    var b = sheet('wrack_ds');
    var a = dpsList(b, WL.pageDefaultConfig(), 1000), z = dpsList(b, off(WL.pageDefaultConfig()), 1000), diff = mean(a) - mean(z);
    T.near(diff, -5.8, 2.5, 'Wrack DS, Orc, page defaults: the clip reaction costs ' + diff.toFixed(2) + ' DPS (round 291: −5.8 in 20 × 1,000 paired fights)');
  });

  T.run('round 291: settings codes and the page checkbox', function () {
    T.group('settings codes');
    var c = off(WL.pageDefaultConfig()), code = WL.encodeSettings(c), c2 = WL.pageDefaultConfig();
    var unk = WL.applySettings(c2, WL.decodeSettings(code));
    T.eq(c2.fight.clipReaction, false, 'a code carries the setting (off)');
    var c4 = off(WL.pageDefaultConfig()); WL.applySettings(c4, WL.decodeSettings(WL.encodeSettings(WL.pageDefaultConfig())));
    T.eq(c4.fight.clipReaction, true, '… and on');
    var snap = WL.settingsSnapshot(WL.pageDefaultConfig()); snap.fight = JSON.parse(JSON.stringify(snap.fight)); delete snap.fight.clipReaction;
    var c3 = off(WL.pageDefaultConfig()), unk3 = WL.applySettings(c3, snap);
    T.eq(c3.fight.clipReaction, true, 'a code made before round 291 (no clipReaction): the new default (on), not what the page had');
    T.eq(unk.concat(unk3).join(), '', '… with no "unknown setting" notice');

    T.group('the page checkbox');
    function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
    var html = src('../classic.html'), app = src('../app/app.js');
    if (!html || !app) { T.warn('classic.html / app/app.js not readable here (file://)'); return; }
    T.ok(/<input id="channelEndDelayMs"[^>]*><\/label>\s*<label class="c" for="o_clipReact" title="On: cutting a channel[^"]*channel end delay[^"]*Off: the channel is cut exactly on the tick[^"]*"><input id="o_clipReact" type="checkbox"> Reaction before cutting a channel short<\/label>/.test(html), 'classic.html: the checkbox right after the Channel end delay field, with its tooltip');
    T.ok(/\['o_clipReact', 'fight', 'clipReaction'\]/.test(app), 'app/app.js: the checkbox reads and writes fight.clipReaction (boxFields)');
    T.ok(/'channelEndDelayMs', 'o_clipReact',[^\]]*\]\.indexOf\(t\.id\) >= 0\) \$\('encPreset'\)\.value = ''/.test(app), 'changing it clears the encounter preset shown');
    var pres = app.match(/^ {4}\w+: +\{ duration: [^\n]*$/mg) || [];
    T.ok(pres.length >= 10 && pres.every(function (l) { return /clipReaction: true/.test(l); }), 'every encounter preset sets it on (' + pres.length + ' presets)');
    T.ok(/\$\('o_clipReact'\)\.checked = cfg\.fight\.clipReaction !== false;/.test(app), '… and a preset ticks the checkbox');
  });
})();
