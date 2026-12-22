// Settings as a shareable code (W8) and the snapshot format used by batch compare (W13).
// Code = "WFS1:" + base64(JSON snapshot). The snapshot holds only what the user can change in the UI:
// fight, gear, options, which buffs / debuffs / consumables are on, professions, pet scaling, boss armor.
// Unknown keys in a code are ignored (older/newer versions stay loadable); lists missing from a code mean "all off".
window.WL = window.WL || {};

WL.SETTINGS_CODE_PREFIX = 'WFS1:';
// Settings that no longer exist: old codes may still carry them; they are dropped without a notice.
WL.RETIRED_SETTINGS = ['options.eurekaPolicy',    // round 88: Eureka! follows the cooldown setting
  'fight.startingShards',                         // round 118: soul shards are unlimited
  'gear.weaponIsSword',                           // round 149 (patch 2026-10-16): Ruthless needs no sword
  'buffs.windfuryTotem', 'buffs.flametongueTotem', 'buffs.tranquilAir',     // round 149: removed (they no longer help your demon)
  'gear.agi', 'buffs.graceOfAir', 'buffs.scrollOfAgility',                  // round 152: Agility does nothing (demons crit with your spell crit)
  'buffs.blessingOfSalvation'];                                             // round 184: Salvation removed from the game (patch 2026-11-03)

// Round 237: settings that moved to a new key (an old code turns on the new one): Baked Salmon replaced Nightfin Soup, the
// +20 Intellect foods Runn Tum Tuber Surprise.
WL.RENAMED_SETTINGS = { 'cons.nightfinSoup': 'bakedSalmon', 'cons.runnTumTuber': 'soaringPamplona' };

// Round 334 (user: "now have a p1 bis gear preset in the sim as well and make that the default"): the gear modes in which every
// build fights in its own list — Phase 1 BiS (the page's default since round 334), Realistic Pre-BiS (rounds 211–333), Max Pre-BiS.
var LIST_GM = { p1Bis: 1, preBis: 1, maxBis: 1 };
WL.SETTINGS_LIST_MODES = Object.keys(LIST_GM);
WL.settingsSnapshot = function (c) {
  var on = function (o) { return Object.keys(o || {}).filter(function (k) { return o[k].on; }); };
  var snap = {
    v: 1, fight: c.fight, gear: c.gear, options: c.options,
    buffs: on(c.buffs), debuffs: on(c.debuffs), cons: on(c.consumables),
    prof: c.professions || {}, petSpPct: c.petSpPct,
    succ: { apPerSp: c.pets.succubus.melee.apPerSp, baseDps: c.pets.succubus.melee.baseDps },
    bossArmor: c.combat.bossArmor,
    resist: c.combat.targetResist, levelResist: !!(c.combat.levelResist && c.combat.levelResist.on),   // round 39
    resModel: c.combat.resistModel || 'classic',                                                      // round 210
    itemSummons: !!c.itemSummons,                                                                     // round 342
  };
  // Round 147: the gear builder's items and your own additions, only while the builder is on (its numbers are in gear
  // anyway; this lets a code or link bring the builder back as it was). Off = not part of the settings.
  var gb = c.gearBuilder;
  var cn = {}; Object.keys(c.buffs || {}).forEach(function (k) { var b = c.buffs[k]; if (b.on && b.count > 1) cn[k] = b.count; });   // round 157: Innervate / PI counts
  if (Object.keys(cn).length) snap.counts = cn;
  if (gb && gb.on) snap.gb = { slots: gb.slots || {}, manual: gb.manual || {}, enchants: gb.enchants || {} };   // enchants: round 148
  // Round 211: the gear mode — 'preBis' (every build in its own Pre-BiS gear: the gear values and the gear builder's items
  // follow from it, so they are not part of the settings) or 'custom' (your own gear: the values, and the builder if on).
  // Round 248: 'maxBis' — every build in its own Max Pre-BiS gear, the same way. Round 334: + 'p1Bis' (Phase 1 BiS).
  snap.gm = LIST_GM[c.gearMode] ? c.gearMode : 'custom';
  if (snap.gm !== 'custom') { delete snap.gear; delete snap.gb; }
  return snap;
};

WL.encodeSettings = function (c) {
  var json = JSON.stringify(WL.settingsSnapshot(c));
  return WL.SETTINGS_CODE_PREFIX + btoa(unescape(encodeURIComponent(json)));
};

WL.decodeSettings = function (code) {
  var s = String(code || '').replace(/\s+/g, '');
  if (s.indexOf(WL.SETTINGS_CODE_PREFIX) !== 0) throw new Error('Not a settings code (it must start with ' + WL.SETTINGS_CODE_PREFIX + ')');
  var o;
  try { o = JSON.parse(decodeURIComponent(escape(atob(s.slice(WL.SETTINGS_CODE_PREFIX.length))))); }
  catch (e) { throw new Error('The code is damaged (could not be decoded)'); }
  if (!o || o.v !== 1) throw new Error('Unknown settings-code version');
  return WL.cleanSettings(o);
};

// Round 381: a snapshot from outside with only values of the kind each setting has. A number written as text ("180") counts as
// the number; a value of the wrong kind becomes the default; the limits keep a fight one that can be simulated.
var FIGHT_LIMITS = { duration: [1, 3600], iterations: [1, 1000000], weightIterations: [1, 1000000], executePct: [0, 100], targets: [1, 20], seed: [-1e15, 1e15],
  durationVarPct: [0, 100], durationVarSec: [0, 3600], petDevourPerMin: [0, 60], petSacrificeBelow: [0, 100], leechFactor: [0, 10] };
var EVERY = { moveEvery: 1, hitEvery: 1, healEvery: 1, tankHitEvery: 1, soulHarvestEvery: 1 };   // "every … s": 0 = never, else at least 0.1 s
// The settings that are lists or tables (options): each keeps its own shape; undefined = the default.
var WORD = /^\w[\w:]{0,39}$/;   // with ":" (cheat mode's demon spells: "pet:firebolt")
function table(x, val) { var o = {}; Object.keys(x && typeof x === 'object' && !Array.isArray(x) ? x : {}).forEach(function (k) { var v = WL.plainKey(k) && WORD.test(k) ? val(x[k]) : undefined; if (v !== undefined) o[k] = v; }); return o; }
var SHAPE = {
  weightStats: function (x) { var l = Array.isArray(x) ? x.filter(function (k) { return typeof k === 'string' && (WL.WEIGHT_STATS || Object.keys(WL.DEFAULT_CONFIG.weightDeltas)).indexOf(k) >= 0; }) : []; return l.length ? l : undefined; },
  cheat: function (x) { var on = function (v) { return v === true || v === 1 ? true : undefined; }; return { hit: table(x.hit, on), crit: table(x.crit, on) }; },
  trinketUse: function (x) { return table(x, function (v) { return typeof v === 'string' && WORD.test(v) ? v : undefined; }); },
  activesTimeline: function (x) { return table(x, function (l) { return Array.isArray(l) ? l.slice(0, 200).map(function (t) { return t === 'exec' || t === 'doom' ? t : WL.plainNumber(t); }).filter(function (t) { return t !== undefined; }) : undefined; }); },
  alwaysShowBestTrees: function (x) { return Array.isArray(x) ? x.slice(0, 20).filter(function (t) { return t && typeof t.tree === 'string' && WORD.test(t.tree); }).map(function (t) { return { tree: t.tree, minPoints: WL.plainNumber(t.minPoints) || 0 }; }) : undefined; }
};
WL.cleanSettings = function (o) {
  var D = WL.DEFAULT_CONFIG, src = o && typeof o === 'object' ? o : {}, out = {}, num = WL.plainNumber;
  var obj = function (v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
  Object.keys(src).forEach(function (k) {
    if (!WL.plainKey(k)) return;
    var v = src[k];
    if (k === 'fight' || k === 'gear' || k === 'options') {
      if (!v || typeof v !== 'object') return;
      var sec = out[k] = {};
      Object.keys(obj(v)).forEach(function (f) {
        if (!WL.plainKey(f)) return;
        var d = (D[k] || {})[f], x = v[f], y;
        if (typeof d === 'number') {
          y = num(x); if (y === undefined) y = d;
          if (k === 'fight') { var lim = FIGHT_LIMITS[f] || [0, 1e7]; y = Math.min(lim[1], Math.max(lim[0], y)); if (EVERY[f] && y > 0 && y < 0.1) y = 0.1; }
        } else if (typeof d === 'boolean') y = typeof x === 'boolean' ? x : x === 1 || x === 'true' ? true : x === 0 || x === 'false' ? false : d;
        else if (typeof d === 'string') y = k === 'gear' ? (typeof x === 'string' ? WL.plainText(x, 200) : d) : typeof x === 'string' && /^[\w-]{0,40}$/.test(x) ? x : d;   // gear.name is free text, the others are choices
        else if (d && typeof d === 'object') { y = SHAPE[f] && x && typeof x === 'object' ? SHAPE[f](x) : undefined; if (y === undefined) y = JSON.parse(JSON.stringify(d)); }
        else y = WL.plainData(x);                                           // not a setting of this version: only its name is shown
        if (y !== undefined) sec[WL.plainText(f, 60)] = y;
      });
    } else if (k === 'buffs' || k === 'debuffs' || k === 'cons') out[k] = (Array.isArray(v) ? v : []).filter(function (x) { return typeof x === 'string' && WL.plainKey(x); }).map(function (x) { return WL.plainText(x, 60); });
    else if (k === 'gb') { if (v && typeof v === 'object') out.gb = WL.cleanGearBuilder(v); }
    else if (k === 'counts' || k === 'succ' || k === 'resist') { out[k] = {}; Object.keys(obj(v)).forEach(function (f) { var y = num(v[f]); if (WL.plainKey(f) && y !== undefined) out[k][WL.plainText(f, 60)] = y; }); }
    else if (k === 'petSpPct' || k === 'bossArmor' || k === 'v') { var y = num(v); if (y !== undefined) out[k] = y; }
    else { var z = WL.plainData(v); if (z !== undefined) out[WL.plainText(k, 60)] = z; }
  });
  return out;
};
// The gear builder's part of it (also what this browser kept): { slots, enchants, manual }, each entry { id } or { custom: item }.
WL.cleanGearBuilder = function (g) {
  var out = { slots: {}, manual: {}, enchants: {} }, num = WL.plainNumber; g = g && typeof g === 'object' ? g : {};
  function stats(s) { var o = {}; Object.keys(s && typeof s === 'object' ? s : {}).forEach(function (k) { var v = num(s[k]); if (WL.plainKey(k) && /^\w{1,40}$/.test(k) && v !== undefined) o[k] = v; }); return o; }
  ['slots', 'enchants'].forEach(function (part) {
    Object.keys(g[part] && typeof g[part] === 'object' ? g[part] : {}).forEach(function (k) {
      var e = WL.cleanGearEntry(g[part][k]); if (e && WL.plainKey(k) && /^\w{1,40}$/.test(k)) out[part][k] = e;
    });
  });
  out.manual = stats(g.manual);
  return out;
};
WL.cleanGearEntry = function (e) {
  if (!e || typeof e !== 'object') return null;
  var out = {}, id = WL.plainNumber(e.id), c = e.custom;
  if (id !== undefined) out.id = id;
  if (c && typeof c === 'object' && !Array.isArray(c)) {
    var it = out.custom = {};
    Object.keys(c).forEach(function (k) {
      if (!WL.plainKey(k) || !/^\w{1,40}$/.test(k)) return;
      var v = c[k], n;
      if (k === 'name' || k === 'text' || k === 'from') { it[k] = WL.plainText(v, k === 'name' ? 80 : 200); return; }
      if (k === 'slot' || k === 'weapon' || k === 'quality' || k === 'src' || k === 'side') { if (typeof v === 'string' && /^\w{1,30}$/.test(v)) it[k] = v; return; }
      if (k === 'stats') { it.stats = {}; Object.keys(v && typeof v === 'object' ? v : {}).forEach(function (s) { var x = WL.plainNumber(v[s]); if (WL.plainKey(s) && /^\w{1,40}$/.test(s) && x !== undefined) it.stats[s] = x; }); return; }
      if (typeof v === 'boolean') { it[k] = v; return; }
      n = WL.plainNumber(v); if (n !== undefined) it[k] = n;               // id, icon, ilvl, req …: numbers only
    });
    if (!it.stats) it.stats = {};
    if (!it.name) it.name = 'Item';
  }
  return out.id === undefined && !out.custom ? null : out;
};

// Applies a snapshot onto config `c` in place. Returns the list of names in the code that this version does not know.
WL.applySettings = function (c, o) {
  o = WL.cleanSettings(o);                                                // round 381
  var unknown = [];
  if (c.options && !((o.options || {}).cheat)) c.options.cheat = { hit: {}, crit: {} };   // round 166: a code without cheat mode = none
  ['fight', 'gear', 'options'].forEach(function (sec) {
    Object.keys(o[sec] || {}).forEach(function (k) { if (k in c[sec]) c[sec][k] = o[sec][k]; else if (WL.RETIRED_SETTINGS.indexOf(sec + '.' + k) < 0) unknown.push(sec + '.' + k); });
  });
  // Round 288 (user: "yes do it as one package."): a code made before the channel-end delay existed has no
  // fight.channelEndDelayMs; it gets the new default (150 ms), not 0 and not whatever the page had.
  if (o.fight && !('channelEndDelayMs' in o.fight) && c.fight && WL.DEFAULT_CONFIG) c.fight.channelEndDelayMs = WL.DEFAULT_CONFIG.fight.channelEndDelayMs;
  // Round 291 (user: "yes add the clip reaction with a setting to turn it off?"): a code made before the clip reaction existed
  // has no fight.clipReaction; it gets the new default (on), not whatever the page had. (Such a code's results change: before
  // round 291 a clip came exactly on the tick.)
  if (o.fight && !('clipReaction' in o.fight) && c.fight && WL.DEFAULT_CONFIG) c.fight.clipReaction = WL.DEFAULT_CONFIG.fight.clipReaction;
  // Round 315: a code from before the seconds variation was made with the % one; it keeps that, whatever the page had.
  if (o.fight && !('durationVarMode' in o.fight) && c.fight) c.fight.durationVarMode = 'pct';
  // Round 377: a code from before the Time of day setting was made by day.
  if (o.fight && !('timeOfDay' in o.fight) && c.fight) c.fight.timeOfDay = 'day';
  // Round 318: a code from before the leech factor gets its default (1: the full heal, as before round 318), not whatever
  // the page had.
  if (o.fight && !('leechFactor' in o.fight) && c.fight && WL.DEFAULT_CONFIG) c.fight.leechFactor = WL.DEFAULT_CONFIG.fight.leechFactor;
  // Round 330 [A141]: a code from before Demon Armor gets its default (on: Warlocks keep it up), not whatever the page had.
  if (o.fight && !('demonArmor' in o.fight) && c.fight && WL.DEFAULT_CONFIG) c.fight.demonArmor = WL.DEFAULT_CONFIG.fight.demonArmor;
  // Round 330 [A139]: a code from before the Imp's Fire Shield gets its defaults (off, a hit every 3 s), not whatever the
  // page had — such a code was made without the shield.
  if (o.fight && c.fight && WL.DEFAULT_CONFIG) ['fireShield', 'tankHitEvery'].forEach(function (k) { if (!(k in o.fight)) c.fight[k] = WL.DEFAULT_CONFIG.fight[k]; });
  // Round 342 (user: "calculate the dps without the pet"; picked "Off by default, can turn on"): a code from before Count item
  // summons counted the items' summoned creatures (Book of the Dead, Zarla's Snack Pouch, Cannonball Runner): it opens with it on.
  c.itemSummons = typeof o.itemSummons === 'boolean' ? o.itemSummons : true;
  if (o.fight && !('soulHarvestEvery' in o.fight) && c.fight && WL.DEFAULT_CONFIG) c.fight.soulHarvestEvery = WL.DEFAULT_CONFIG.fight.soulHarvestEvery;
  // Round 331 [A146]: a code from before Your distance to the boss gets its default (0: right at the boss, every spell reaches),
  // not whatever the page had — such a code was made with the boss always in range.
  if (o.fight && !('distance' in o.fight) && c.fight && WL.DEFAULT_CONFIG) c.fight.distance = WL.DEFAULT_CONFIG.fight.distance;
  // Round 330e [A142]: a code from before the demon's health gets the demon settings' defaults (no damage to it, no autocasts).
  if (o.fight && !('petDmgTaken' in o.fight) && c.fight && WL.DEFAULT_CONFIG)
    ['petDmgTaken', 'petResummon', 'petTaunt', 'petSacrificeBelow', 'petTaintedBlood', 'petSpellLock', 'petDevourPerMin', 'petSoothingKiss'].forEach(function (k) { c.fight[k] = WL.DEFAULT_CONFIG.fight[k]; });
  [['buffs', 'buffs'], ['debuffs', 'debuffs'], ['cons', 'consumables']].forEach(function (p) {
    var list = (o[p[0]] || []).map(function (k) { return WL.RENAMED_SETTINGS[p[0] + '.' + k] || k; }), tgt = c[p[1]] || {};   // round 237
    Object.keys(tgt).forEach(function (k) { tgt[k].on = list.indexOf(k) >= 0; });
    list.forEach(function (k) { if (!tgt[k] && WL.RETIRED_SETTINGS.indexOf(p[0] + '.' + k) < 0) unknown.push(p[0] + '.' + k); });
  });
  c.professions = c.professions || {};
  Object.keys(c.professions).forEach(function (k) { c.professions[k] = !!(o.prof || {})[k]; });
  if (isFinite(o.petSpPct)) c.petSpPct = o.petSpPct;
  if (o.succ) {
    if (isFinite(o.succ.apPerSp)) c.pets.succubus.melee.apPerSp = o.succ.apPerSp;
    if (isFinite(o.succ.baseDps)) c.pets.succubus.melee.baseDps = o.succ.baseDps;
  }
  if (isFinite(o.bossArmor)) c.combat.bossArmor = o.bossArmor;
  if (o.resist) ['shadow', 'fire'].forEach(function (s) { if (isFinite(o.resist[s])) c.combat.targetResist[s] = o.resist[s]; });
  if (typeof o.levelResist === 'boolean' && c.combat.levelResist) c.combat.levelResist.on = o.levelResist;
  if (o.resModel === 'fitted' || o.resModel === 'classic') c.combat.resistModel = o.resModel;   // round 210 (a code without it keeps your model)
  // Gear builder (round 147): a code with it switches it on with its items; a code without it switches it off and keeps
  // the items you had (they no longer count).
  Object.keys(c.buffs || {}).forEach(function (k) { if (c.buffs[k].count != null) { var n = (o.counts || {})[k]; c.buffs[k].count = n > 0 ? Math.min(c.buffs[k].maxCount || 5, Math.round(n)) : 1; } });   // round 157
  // Round 211: gear mode. A code without one is your own gear (codes made before Pre-BiS existed).
  c.gearMode = LIST_GM[o.gm] ? o.gm : null;   // round 248: + Max Pre-BiS; round 334: + Phase 1 BiS (an old code's preBis / maxBis stays)
  if (c.gearMode) return unknown;                                       // the page shows the Pre-BiS items itself
  if (o.gb && typeof o.gb === 'object') c.gearBuilder = { on: true, slots: o.gb.slots || {}, manual: o.gb.manual || {}, enchants: o.gb.enchants || {} };
  else if (c.gearBuilder) c.gearBuilder.on = false;
  return unknown;
};

// Short human-readable summary of a snapshot (batch-compare list).
WL.describeSettings = function (o) {
  var g = o.gear || {};
  return (o.gm === 'p1Bis' ? 'Phase 1 BiS gear (each build its own)' : o.gm === 'preBis' ? 'Pre-BiS gear (each build its own)' : o.gm === 'maxBis' ? 'Max Pre-BiS gear (each build its own)' : g.sp + ' SP · ' + g.hitPct + '% hit · ' + g.critPct + '% crit · ' + g.hastePct + '% haste') + ' · ' +   // round 211
    (o.buffs || []).length + ' buffs · ' + (o.cons || []).length + ' consumables' + ((o.prof || {}).engineering ? ' · Engineering' : '') +
    ' · ' + (o.fight || {}).duration + ' s · ' + (o.fight || {}).iterations + ' fights';
};

// ---------- share link (round 140, user) ----------
// One link that opens the page with settings loaded, and optionally a build: <page>#share=<code>.
//   payload = { v: 1, d: what differs from the default settings (WL.settingsDiff), f: WL.defaultsMark() of the page that
//               made it, b: a built-in build's key or a build code's content (your own build), r: race } — b and r are
//               optional. Only the differences are carried so that a link stays short enough for a chat message; a link
//               made with other defaults than the page has now is recognised by its mark (a full snapshot under `s` is
//               read too).
//   code    = "1." + base64url(deflated JSON)   where the browser can compress (every current one), else
//             "0." + base64url(JSON). Both kinds are read everywhere a compressed one can be opened.
// Compression is asynchronous in browsers, so both functions return a Promise.
(function () {
  function b64u(bytes) {
    var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(str) {
    var s = atob(str.replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  function pipe(bytes, stream) {
    // If the data is damaged, the write side fails together with the read side. The read side below reports it;
    // the write side is silenced here, or the browser logs an uncaught error on top of the page's own message.
    var w = stream.writable.getWriter(), quiet = function () {};
    w.write(bytes).catch(quiet); w.close().catch(quiet);
    var rd = stream.readable.getReader(), parts = [], n = 0;               // round 381: at most 5 MB (a link unpacks to some 10 KB)
    return (function next() {
      return rd.read().then(function (r) {
        if (r.done) { var o = new Uint8Array(n), at = 0; parts.forEach(function (p) { o.set(p, at); at += p.length; }); return o; }
        n += r.value.length; if (n > 5e6) { rd.cancel().catch(quiet); throw new Error('too big'); }
        parts.push(r.value); return next();
      });
    })();
  }
  WL.canZipShare = function () { return typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined' && typeof Response !== 'undefined'; };
  WL.encodeShare = function (payload, noZip) {
    var bytes = new TextEncoder().encode(JSON.stringify(payload)), plain = function () { return '0.' + b64u(bytes); };
    if (noZip || !WL.canZipShare()) return Promise.resolve(plain());
    try { return pipe(bytes, new CompressionStream('deflate-raw')).then(function (z) { return '1.' + b64u(z); }, plain); }
    catch (e) { return Promise.resolve(plain()); }
  };
  WL.decodeShare = function (code) {
    var m = /^([01])\.([A-Za-z0-9_-]+)$/.exec(String(code || '').trim()), bytes;
    if (!m) return Promise.reject(new Error('That is not a share link of the sim.'));
    if (m[2].length > 400000) return Promise.reject(new Error('The share link is damaged.'));   // round 381: a link has a few thousand characters
    try { bytes = unb64u(m[2]); } catch (e) { return Promise.reject(new Error('The share link is damaged.')); }
    function parse(b) {
      var o;
      try { o = JSON.parse(new TextDecoder().decode(b)); } catch (e) { throw new Error('The share link is damaged.'); }
        if (!o || o.v !== 1 || !((o.s && o.s.v === 1) || (o.d && typeof o.d === 'object'))) throw new Error('This share link was made by a version of the sim that this page does not know.');
      return o;
    }
    if (m[1] === '0') return Promise.resolve(bytes).then(parse);
    if (!WL.canZipShare()) return Promise.reject(new Error('This browser cannot open this share link.'));
    try { return pipe(bytes, new DecompressionStream('deflate-raw')).then(parse, function () { throw new Error('The share link is damaged.'); }); }
    catch (e) { return Promise.reject(new Error('The share link is damaged.')); }
  };
  // What a snapshot has that differs from `base` (default: the default settings): changed keys of fight / gear / options,
  // and each of the other parts as a whole if it differs. WL.settingsMerge puts it back onto a base.
  var SECTIONS = ['fight', 'gear', 'options'], WHOLE = ['buffs', 'debuffs', 'cons', 'prof', 'petSpPct', 'succ', 'bossArmor', 'resist', 'levelResist', 'resModel', 'gb', 'gm', 'itemSummons', 'counts'];   // counts: round 382 (two Innervates in a link opened as one)   // itemSummons: round 342
  var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  // Round 211: the page's default settings = WL.DEFAULT_CONFIG with the page's gear mode (data/config.js WL.PAGE_GEAR_MODE).
  // Round 212: + the page's raid buffs and consumables (data/config.js WL.applyPageDefaults).
  WL.pageDefaultConfig = function () { var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); return WL.applyPageDefaults ? WL.applyPageDefaults(c) : c; };
  WL.defaultSnapshot = function () { return JSON.parse(JSON.stringify(WL.settingsSnapshot(WL.pageDefaultConfig()))); };
  WL.settingsDiff = function (snap, base) {
    base = base || WL.defaultSnapshot();
    var d = {};
    SECTIONS.forEach(function (sec) {
      var o = {}, a = snap[sec] || {}, b = base[sec] || {};
      Object.keys(a).forEach(function (k) { if (!same(a[k], b[k])) o[k] = a[k]; });
      if (Object.keys(o).length) d[sec] = o;
    });
    WHOLE.forEach(function (k) { if (!same(snap[k], base[k])) d[k] = snap[k]; });
    return d;
  };
  WL.settingsMerge = function (d, base) {
    var s = JSON.parse(JSON.stringify(base || WL.defaultSnapshot()));
    SECTIONS.forEach(function (sec) { Object.keys((d || {})[sec] || {}).forEach(function (k) { (s[sec] = s[sec] || {})[k] = d[sec][k]; }); });   // round 211: a Pre-BiS base has no gear section
    WHOLE.forEach(function (k) { if (d && k in d) s[k] = d[k]; });
    // round 211: in the order of a snapshot (a Pre-BiS base has no gear section, so a merged one would come last)
    var o = {}; ['v', 'fight', 'gear', 'options'].concat(Object.keys(s)).forEach(function (k) { if (k in s && !(k in o)) o[k] = s[k]; });
    if (LIST_GM[o.gm]) { delete o.gear; delete o.gb; }   // round 248: + Max Pre-BiS; round 334: + Phase 1 BiS
    return o;
  };
  // Round 334 (user: "now have a p1 bis gear preset in the sim as well and make that the default"): the settings of a decoded share
  // link. A link carries only what differs from the defaults of the page that made it, and a link from rounds 211–333 left its gear
  // mode out when it was that page's default, Realistic Pre-BiS. Links made since round 334 say which gear mode was the default
  // then (payload g = WL.PAGE_GEAR_MODE, WL.sharePayload); a difference without gm gets that one, from an older link 'preBis' —
  // so an old link still opens in the gear it was made with, not in today's default.
  // Round 336 (user: "this needs to be off by default"): level resistance, on by default in rounds 118–335, is off. The same
  // way: links made since round 336 say which it was then (payload l = the default's on / off, WL.shareDefaults); a link
  // without l and without levelResist in its differences had it on (the default then), so it opens with it on.
  // Round 342 (user: "calculate the dps without the pet"; picked "Off by default, can turn on"): Count item summons
  // (cfg.itemSummons) is off by default; before round 342 the summons always counted. Links made since say which the default
  // was (payload i); a link without i that left it out (every link before round 342) opens with it on.
  WL.shareDefaults = function () {
    var lr = WL.DEFAULT_CONFIG && WL.DEFAULT_CONFIG.combat.levelResist;
    return { g: WL.PAGE_GEAR_MODE || 'preBis', l: !!(lr && lr.on), i: !!(WL.DEFAULT_CONFIG && WL.DEFAULT_CONFIG.itemSummons) };
  };
  WL.sharePayload = function (snap, extra) {
    var p = { v: 1, d: WL.settingsDiff(snap), f: WL.defaultsMark() }, sd = WL.shareDefaults();
    p.g = sd.g; p.l = sd.l; p.i = sd.i;   // i: round 342
    Object.keys(extra || {}).forEach(function (k) { p[k] = extra[k]; });
    return p;
  };
  WL.shareSnapshot = function (p) {
    if (p && p.s) return WL.cleanSettings(p.s);
    var d = WL.cleanSettings((p && p.d) || {}), o = WL.settingsMerge(d), d2 = null;
    if (!('gm' in d)) {
      var was = p && (LIST_GM[p.g] || p.g === 'custom') ? p.g : 'preBis';
      if (was !== o.gm) { d2 = JSON.parse(JSON.stringify(d)); d2.gm = was; }
    }
    if (!('levelResist' in d)) {                                         // round 336: a link from before it had level resistance on
      var lrWas = p && typeof p.l === 'boolean' ? p.l : true;
      if (lrWas !== o.levelResist) { d2 = d2 || JSON.parse(JSON.stringify(d)); d2.levelResist = lrWas; }
    }
    if (!('itemSummons' in d)) {                                         // round 342: a link from before it counted the summons
      var isWas = p && typeof p.i === 'boolean' ? p.i : true;
      if (isWas !== o.itemSummons) { d2 = d2 || JSON.parse(JSON.stringify(d)); d2.itemSummons = isWas; }
    }
    return d2 ? WL.settingsMerge(d2) : o;
  };
  // A short mark of the default settings (FNV-1a of their snapshot): a link made with other defaults has another mark.
  WL.defaultsMark = function () {
    var str = JSON.stringify(WL.defaultSnapshot()), h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
  };
  // The code in a page address ("…#share=<code>"), or null.
  WL.shareFromHash = function (hash) {
    var m = /[#&]share=([^&]+)/.exec(String(hash || ''));
    if (!m) return null;
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  };
})();
