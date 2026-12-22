// Round 381 (2026-12-22, Xn: "yes, fix the share links"): what comes from outside — settings codes, share links, build codes, gear
// codes, kept gear — holds only values of the kind each setting has (WL.cleanSettings, WL.cleanGearBuilder, WL.plainData), and
// whatever a link says, it stays text on the page. Legit codes and links open exactly as before.
(function () {
  var BAD = '"><i data-x381="1"></i>" data-x381="1';
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function spoil(v) {                                            // the same shape, every value a hostile text
    if (Array.isArray(v)) return v.length ? v.map(spoil) : [BAD];
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) { o[k] = spoil(v[k]); }); o[BAD] = BAD; return o; }
    return BAD;
  }
  function allTexts(v, f) { if (typeof v === 'string') f(v); else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { f(k); allTexts(v[k], f); }); }
  function markup(v) { var n = 0; allTexts(v, function (s) { if (/<[a-z\/!?]/i.test(s)) n++; }); return n; }
  function b64(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
  var item = { name: 'Rhok "x" \' & 5 < 6', slot: 'back', stats: { sp: 12, hitPct: 1.2 }, quality: 'epic', ilvl: 70, id: 999999 };
  function badItem() { return { custom: { name: BAD, slot: BAD, stats: { sp: BAD, int: 5 }, quality: BAD, ilvl: BAD, req: BAD, icon: BAD, id: BAD, text: BAD, weapon: BAD, from: BAD } }; }
  function full() {                                              // a snapshot with something in every part
    var c = WL.pageDefaultConfig(); c.gearMode = null;
    c.gearBuilder = { on: true, slots: { back: { custom: clone(item) }, head: { id: +Object.keys(WL.ITEMS || { 1: 1 })[0] } }, enchants: { chest: { custom: { name: 'Own', stats: { int: 3 } } } }, manual: { sp: 4.5 } };
    c.buffs.powerInfusion.on = true; c.buffs.powerInfusion.count = 3;
    c.options.activesTimeline = { racial: [0, 120.5], potion: ['exec', 'doom'] }; c.options.cheat = { hit: { immolate: true, 'pet:firebolt': true }, crit: { 'pet:lashOfPain': true, 'pet:melee': true } }; c.options.trinketUse = { trinket1: 'never' };
    c.fight.duration = 95.5; c.fight.latencyMs = 80; c.fight.zone = 'x'; c.fight.multiDot = true;
    return JSON.parse(JSON.stringify(WL.settingsSnapshot(c)));
  }
  T.run('round 381: codes and links hold only plain values', function () {
    T.group('round 381: codes and links hold only plain values');
    // Legit ones: unchanged
    var s = full(), d = JSON.parse(JSON.stringify(WL.defaultSnapshot()));
    T.eq(JSON.stringify(WL.cleanSettings(s)), JSON.stringify(s), 'a full snapshot comes out exactly the same');
    T.eq(JSON.stringify(WL.cleanSettings(d)), JSON.stringify(d), 'so do the default settings');
    T.eq(JSON.stringify(WL.cleanSettings(WL.cleanSettings(s))), JSON.stringify(s), 'twice too');
    var c = WL.pageDefaultConfig(); WL.applySettings(c, s);
    T.eq(JSON.stringify(WL.settingsSnapshot(c)), JSON.stringify(s), 'and opens as it was made');
    T.eq(WL.plainText('mana < 50% <= x'), 'mana < 50% <= x', '"<" and "<=" stay'); T.eq(WL.plainText('<<b>i>a</<b>b>').indexOf('<b'), -1, 'nested markup does not survive');
    WL.BUILDS.filter(function (b) { return !b.custom; }).forEach(function (b) {
      var code = WL.encodeBuild(b); T.eq(WL.encodeBuild(WL.decodeBuild(code)), code, b.key + ': its build code comes out the same');
    });
    var bx = clone(WL.BUILDS[0]); bx.short = 'Ünï "q" 5 < 6'; bx.groups = { 'My "taps"': ['lifeTapNeed'] }; bx.rotation = ['group:My "taps"'].concat(bx.rotation.filter(function (a) { return a !== 'lifeTapNeed'; }));
    bx.actWhen = { corruption: { t: 'mana', op: '<', v: 50 } }; bx.rules = [{ spell: 'immolate', when: { t: 'mana', op: '<=', v: 40 } }];
    var by = WL.decodeBuild(WL.encodeBuild(bx));
    T.eq(JSON.stringify([by.short, by.groups, by.rotation, by.actWhen, by.rules]), JSON.stringify([bx.short, bx.groups, bx.rotation, bx.actWhen, bx.rules]), 'names with quotes and conditions with < and <= stay');
    // Numbers written as text, values of the wrong kind
    c = WL.pageDefaultConfig(); WL.applySettings(c, { v: 1, fight: { duration: '120', iterations: 'many', targets: null, latencyMs: -5, moveEvery: 1e-9, multiDot: 'yes', clipReaction: false, zone: 7 }, gear: { sp: '612', hitPct: {} } });
    T.eq([c.fight.duration, c.gear.sp].join(), '120,612', 'a number written as text is that number');
    T.eq([c.fight.iterations, c.fight.targets, c.gear.hitPct, c.fight.zone, c.fight.multiDot].join('|'), [1000, 1, WL.DEFAULT_CONFIG.gear.hitPct, '', false].join('|'), 'a value of the wrong kind is the default');
    T.eq([c.fight.latencyMs, c.fight.moveEvery, c.fight.clipReaction].join(), '0,0.1,false', 'limits; a plain off stays off');
    var r = WL.simulate(WL.BUILDS[0], 'orc', Object.assign(c, { fight: Object.assign(c.fight, { moveEvery: 0 }) }), { iterations: 3 }); T.ok(r.dps > 0 && isFinite(r.dps), 'and it can be simulated');
    c = WL.cleanSettings({ v: 1, fight: { petDevourPerMin: 1e7, durationVarPct: 1e7, durationVarSec: 1e7 } }); T.eq([c.fight.petDevourPerMin, c.fight.durationVarPct, c.fight.durationVarSec].join(), '60,100,3600', 'numbers that would never end a fight are limited');
    // Hostile ones
    var sp = spoil(s); sp.v = 1; sp.gm = 'custom'; sp.gb = { slots: {}, enchants: {}, manual: { sp: BAD } }; ['back', 'head', 'mainHand', BAD].forEach(function (k) { sp.gb.slots[k] = badItem(); sp.gb.enchants[k] = { id: BAD, custom: { name: BAD, stats: { sp: BAD } } }; });
    var cs = WL.cleanSettings(sp); T.eq(markup(cs), 0, 'every value of a snapshot hostile: no markup is left');
    ['fight', 'gear'].forEach(function (sec) { T.ok(Object.keys(WL.DEFAULT_CONFIG[sec]).every(function (k) { return !(k in cs[sec]) || typeof cs[sec][k] === typeof WL.DEFAULT_CONFIG[sec][k]; }), sec + ': every value has the kind of its setting'); });
    T.ok(cs.gb.slots.back && !('ilvl' in cs.gb.slots.back.custom) && cs.gb.slots.back.custom.stats.int === 5 && !('sp' in cs.gb.slots.back.custom.stats), 'an item: only real numbers');
    T.eq(markup(WL.decodeSettings('WFS1:' + b64(sp))), 0, 'the same through a settings code'); T.eq(markup(WL.shareSnapshot({ v: 1, d: sp })), 0, 'and a share link'); T.eq(markup(WL.shareSnapshot({ v: 1, s: sp })), 0, 'and an old full link');
    var bb = WL.decodeBuild('WFB1:' + b64({ v: 1, short: BAD, talents: spoil({ bane: 5 }), pet: { a: BAD }, sacrifice: [BAD], oil: BAD, rotation: [BAD, 5, { a: 1 }, 'corruption'], tl: [[BAD, BAD], BAD], p: spoil({ lifeTapNeed: { pct: 5 } }), rules: [{ spell: BAD, name: BAD, when: spoil({ t: 'mana', op: '<', v: 5 }) }], groups: spoil({ a: ['b'] }), vars: { v: { cond: spoil({ t: 'mana' }) } }, aw: { corruption: spoil({ t: 'mana', v: 1 }) }, rk: { shadowBolt: BAD }, g: BAD }));
    T.eq(markup(bb), 0, 'a build code: no markup'); T.eq([bb.pet, bb.sacrifice, bb.timeline.length].join('|'), '||0', 'a demon that is no name, a time that is no number: left out');
    T.throws ? T.throws(function () { WL.decodeBuild('WFB1:' + b64({ v: 1, talents: null })); }, 'no talents: refused') : 0;
    if (WL.decodeGear) {
      var g = WL.decodeGear('WFG1:' + b64({ v: 1, items: { back: badItem().custom }, enchants: { chest: { name: BAD, id: BAD, stats: { sp: 5 } } }, bag: [Object.assign(badItem().custom, { slot: 'back' })] }));
      T.eq(markup(g), 0, 'a gear code: no markup'); T.ok(g.slots.back.custom.stats.int === 5 && !('id' in g.slots.back.custom) && !('quality' in g.slots.back.custom), 'only what an item has');
    }
    var pr = WL.plainData(JSON.parse('{"__proto__":{"x":1},"constructor":{"y":2},"a":1}')); T.ok(pr.x === undefined && Object.keys(pr).join() === 'a', 'no inherited names');
  });
  // The page itself, in a frame (browser only)
  if (typeof document === 'undefined' || typeof document.createElement !== 'function' || typeof location === 'undefined' || !/^https?:$/.test(location.protocol) || typeof Promise === 'undefined' || !T.async) return;
  (T.page || T.async)('round 381: links on the page', function (done) {
    T.group('round 381: links on the page');
    var f = document.createElement('iframe'), kept = {}, keys = ['wfs.gearBuilder', 'wfs.tour', 'wfs.simmed'], sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    keys.forEach(function (k) { kept[k] = localStorage.getItem(k); }); localStorage.setItem('wfs.tour', '1');
    f.style.cssText = 'position:absolute;left:-9999px;top:0;width:1400px;height:900px;border:0'; document.body.appendChild(f);
    var site = location.href.replace(/tests\/[^\/]*$/, '');
    async function open(p) {
      var old = f.contentDocument, code = await WL.encodeShare(p), t0 = Date.now(); f.src = site + 'index.html?x=' + Math.random() + '#share=' + code;
      while (Date.now() - t0 < 40000) { await sleep(150); try { var w = f.contentWindow; if (w.document !== old && w.document.readyState === 'complete' && w.WL && w.WL.APP && w.WL.APP.results.length && !w.WL.APP.running) { await sleep(500); return w; } } catch (e) { /* between two pages */ } }
      return null;
    }
    function marks(w) { ['tab_buffs', 'tab_cons', 'tab_fight', 'tab_gear'].forEach(function (id) { var t = w.document.getElementById(id); if (t) t.click(); }); Array.prototype.forEach.call(w.document.querySelectorAll('[data-gslot]'), function (b, i, l) { if (i < 3) w.document.querySelectorAll('[data-gslot]')[i].click(); }); return w.document.querySelectorAll('[data-x381]').length; }
    (async function () {
      var s = full(); s.fight.iterations = 2; s.fight.weightIterations = 2; s.fight.zone = '';
      var ok = await open(WL.sharePayload(s)); T.ok(!!ok, 'a normal link opens');
      if (ok) { T.eq(ok.WL.APP.snapshot ? JSON.parse(typeof ok.WL.APP.snapshot() === 'string' ? ok.WL.APP.snapshot() : JSON.stringify(ok.WL.APP.snapshot())).fight.duration : 95.5, 95.5, 'with its settings'); var b = ok.document.querySelector('[data-gslot="back"]'); T.ok(b && b.textContent.indexOf('Rhok "x"') >= 0 && b.textContent.indexOf('70') >= 0, 'its own item with name and level');
        T.ok(!!ok.document.querySelector('meta[http-equiv="Content-Security-Policy"]') || !/github\.io$|^localhost$|^127/.test(location.hostname), 'the page allows only its own script files'); }
      var h = spoil(s); h.v = 1; h.gm = 'custom'; h.fight.iterations = 2; h.fight.weightIterations = 2; h.gb = { slots: {}, enchants: {}, manual: {} };
      WL.GEAR_SLOTS.forEach(function (x) { h.gb.slots[x.key] = badItem(); h.gb.enchants[x.key] = { custom: { name: BAD, stats: { sp: 5 } } }; });
      var w1 = await open({ v: 1, d: h, f: BAD, g: BAD, b: 'demo_pact_fire', r: BAD }); T.ok(!!w1, 'a hostile link opens too: the fights run'); if (w1) T.eq(marks(w1), 0, 'and all of it stays text');
      var raw = { v: 1, short: BAD, talents: { bane: 5, nightfall: 2 }, pet: 'imp', oil: BAD, rotation: ['corruption', BAD, 'shadowBolt'], groups: {}, rules: [{ spell: 'immolate', name: BAD, when: { t: 'mana', op: '<', v: BAD } }], vars: {}, p: { lifeTapNeed: { pct: BAD } } }; raw.groups[BAD] = [BAD, 'corruption']; raw.vars[BAD] = { num: 5 };
      var w2 = await open({ v: 1, d: { gm: 'custom', gb: h.gb, fight: { iterations: 2, weightIterations: 2 } }, b: raw, r: 'orc' }); T.ok(!!w2, 'a hostile build opens'); if (w2) { await sleep(1500); T.eq(marks(w2), 0, 'and stays text in the editor'); }
      f.remove(); keys.forEach(function (k) { if (kept[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, kept[k]); }); done();
    })().catch(function (e) { T.ok(false, 'links on the page: ' + e.message); f.remove(); done(); });
  });
})();
