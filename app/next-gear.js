// "What should I get next?" (round 297, user): the single items that would raise your DPS the most, for what the gear builder
// wears. Pure logic plus the runner; the page part (the fold in the gear builder card) is in app/app.js. Nothing here is read
// by the fight engine.
//   1. Pool per slot: what a Warlock can wear (data/item-db.js holds nothing else), of the chosen phase, not from a raid, for your
//      side, with a known source, not worn already (WL.nextGearPool).
//   2. Ranked by the build's stat weights with the item put on (set bonuses, hit cap, rough effect worth): the best few per slot
//      go on, and every trinket whose effect the weights cannot value (WL.nextGearCands).
//   3. Real fights, paired: the worn gear and the gear with the one item swapped fight on the same seeds. A short look at all,
//      then more fights for the ones that can still win (WL.nextGearRun). An upgrade = more than 0.5 DPS and more than 2 standard
//      errors (the rule of the pre-raid page).
window.WL = window.WL || {};

WL.NEXT_GEAR = {
  perSlot: 4, perTrinket: 6,            // how many per slot go from the weights to the fights
  margin: 6,                            // … if the weights do not put them more than this many DPS below what you wear
  chunk: 250, steps: [2, 4, 16],        // fights per chunk; chunks after each step (500, 1,000, 4,000 fights)
  minGain: 0.5,                         // DPS an upgrade must win by (and by more than 2 standard errors)
  keep2: 30, keepSlot2: 3,              // step 2: the best so many of all, and of every slot
  keep3: 14, keepSlot3: 2, cap3: 24,    // step 3
  list: 10, perGroup: 3                 // shown: the best upgrades, and per slot
};
WL.NEXT_GEAR_GROUPS = [['head'], ['neck'], ['shoulder'], ['back'], ['chest'], ['wrist'], ['hands'], ['waist'], ['legs'], ['feet'],
  ['finger1', 'finger2'], ['trinket1', 'trinket2'], ['mainHand'], ['offHand'], ['ranged']].map(function (slots) {
  return { key: slots[0], slots: slots, name: slots[0] === 'finger1' ? 'Rings' : slots[0] === 'trinket1' ? 'Trinkets' : null };
});
WL.nextGearGroupName = function (g) { return g.name || (WL.gearSlot(g.key) || { name: g.key }).name; };

// Items left out although their data says Phase 1 (the user's calls for the pre-raid lists): the Demonheart pieces (round 241, "they
// will be part of the next bis list later") and Blessed Band of Light. Round 338: a worn crafted Demonheart piece counts toward
// Demonheart Raiment like the raid piece of its slot (WL.gearSets, WL.setPiecesWorn), so the weights and WL.nextGearSetFx see the
// bonuses it helps turn on. Round 338 (the user: "yes suggest them"): the four are proposed again (one at a time: Unique-Equipped
// Artisan's Tier (1), see below). Items without any known source are left out by rule
// (that covers the Watchers' rings, round 226: they come from the raid). Round 371: not raid loot, whose source is the raid
// (Demonheart Leggings / Gloves, Drape of the Black March, the 'Pending' items): it is listed whenever raid drops are.
WL.NEXT_GEAR_SKIP = { 272407: 1 };
// Items that cannot be worn together although no unique category says so (round 216): rewards of the same quest.
WL.NEXT_GEAR_PAIRS = [[12545, 12543]];
// The item's own side (it.side, tools/gen-items.js, round 382) comes first; the name and the vendor say it for the honor gear whose
// item data names none. The pre-raid page's alternatives use the same function (private/bis-page/alts-lib.js).
WL.NEXT_GEAR_SIDE = {
  Alliance: { name: /^(Sentinel's|Knight's|Knight-Lieutenant's|Knight-Captain's|Lieutenant Commander's|Commander's|Marshal's|Field Marshal's|Grand Marshal's|Premier (?:Grand Marshal's|Field Marshal's|Marshal's|Lieutenant Commander's|Knight-|Dreadweave)|Stormpike|Silverwing|Arathor|Highlander's|Stormwind|Ironforge|Darnassian|Gnomeregan|Exodar)/,
    from: /Samuel Hawke|Illiyana Moonblaze|Captain Dirgehammer/ },
  Horde: { name: /^(Outrider's|Blood Guard's|Legionnaire's|Champion's|General's|Warlord's|High Warlord's|Premier (?:High Warlord's|Warlord's|General's|Champion's|Legionnaire's|Centurion's|Felweave)|Frostwolf|Warsong|Defiler's|Darkspear|Orgrimmar|Undercity|Thunder Bluff)/,
    from: /Kelm Hargunth|Rutherford Twing|Creeg Bothunk/ }
};
WL.nextGearSide = function (it) {                         // 'Alliance' | 'Horde' | '' (both)
  if (it.side) return it.side;
  var out = ''; ['Alliance', 'Horde'].forEach(function (s) { var r = WL.NEXT_GEAR_SIDE[s]; if (r.name.test(it.name) || r.from.test(it.from || '')) out = s; });
  return out;
};
WL.nextGearSource = function (it) {
  return it.from || { crafted: 'Crafted', quest: 'Quest', vendor: 'Vendor', drop: 'Drop', pvp: 'PvP' }[it.src] || 'Source not known';
};

// Round 371 (Xn, after a player found no raid loot among the upgrades: "make the drop down say "pre bis" and "phase 1" where phase 1 is everything in phase 1, so pre bis items as well as raid
// items etc. basically everything we use for the current setup. and then when phase 2 comes out it'll be all the old stuff plus phase 2"):
// the Items choice of "What should I get next?", its own now (the gear builder's item list keeps Phase 1 (now) / All items).
// 'prebis': the items of the game now without raid drops (the old "Phase 1 (now)"); 'phase': everything up to the phase the
// game is in, raid drops included ("Phase 1" now; "Phase 2" with WL.PHASE_NOW = 2: the old items plus Phase 2).
WL.nextGearChoices = function () { return [{ v: 'prebis', name: 'Pre-BiS' }, { v: 'phase', name: 'Phase ' + (WL.PHASE_NOW || 1) }]; };
WL.nextGearOpts = function (pick, faction) { return { phase: WL.PHASE_NOW || 1, raid: pick !== 'prebis', faction: faction || '' }; };

// May this item be proposed at all? o = { phase: 1 … (0 = every item), raid: true (raid drops too), faction }.
WL.nextGearListed = function (id, it, o) {
  o = o || {};
  var ph = it.phase || 1, side = WL.nextGearSide(it);
  if (ph >= 9 || WL.NEXT_GEAR_SKIP[id] || /^\[TMP\]/.test(it.name)) return false;   // not in the game
  if (+o.phase && ph > +o.phase) return false;
  if (it.raid && !o.raid) return false;
  if (!it.from && !it.src && !it.raid) return false;           // round 371: raid loot's source is its raid
  if (it.req > 60) return false;
  if (side && o.faction && side !== o.faction) return false;
  return true;
};

WL.nextGearEntryId = function (e) { return e ? (e.id != null && !e.custom ? +e.id : e.custom && e.custom.id != null ? +e.custom.id : null) : null; };
WL.nextGearWorn = function (gb) {                         // { item id: 1 } of everything in the slots
  var o = {}, s = (gb || {}).slots || {};
  Object.keys(s).forEach(function (k) { var id = WL.nextGearEntryId(s[k]); if (id != null) o[id] = 1; });
  return o;
};
// The items that can go in a slot group: listed, fitting, not worn.
WL.nextGearPool = function (gb, group, o) {
  var worn = WL.nextGearWorn(gb), slot = group.slots[0];
  return Object.keys(WL.ITEMS).filter(function (id) { return !worn[id] && WL.gearFits(slot, WL.ITEMS[id]) && WL.nextGearListed(id, WL.ITEMS[id], o); })
    .map(function (id) { return { id: +id, it: WL.ITEMS[id] }; });
};

// The gear with item `id` in `slot` (null: that slot empty), exactly as "Put it on" does it: the slot's enchant stays, a weapon gets its enchant
// and a two-hander empties the off hand (WL.gearFixWeapon).
WL.nextGearAfter = function (gb, slot, id) {
  var g = JSON.parse(JSON.stringify(gb || {})); g.on = true; g.slots = g.slots || {}; g.enchants = g.enchants || {};
  if (id == null) { delete g.slots[slot]; return g; }
  g.slots[slot] = { id: +id };
  if (slot === 'mainHand') WL.gearFixWeapon(g);
  return g;
};
// May it be worn there, with the rest of the gear as it is? (the same item twice, unique-equipped categories, WL.NEXT_GEAR_PAIRS)
WL.nextGearAllowed = function (gb, slot, id) {
  var after = WL.nextGearAfter(gb, slot, id), worn = {}, twice = false;
  Object.keys(after.slots).forEach(function (k) { var x = WL.nextGearEntryId(after.slots[k]); if (x == null) return; if (x === +id && worn[x]) twice = true; worn[x] = 1; });
  if (twice || !WL.gearUniqueAllowed(gb, after)) return false;
  return !WL.NEXT_GEAR_PAIRS.some(function (p) { return p.indexOf(+id) >= 0 && p.some(function (x) { return x !== +id && worn[x]; }); });
};

// The settings with this gear on: its sheet values and the gear itself (trinket, set and enchant effects). One set of numbers: no gear mode.
WL.nextGearCfg = function (cfg, gb) {
  var c = JSON.parse(JSON.stringify(cfg)), s = WL.gearSheet(gb, cfg).sheet;
  WL.GEAR_STAT_KEYS.forEach(function (k) { c.gear[k] = s[k]; });
  c.gear.critIncludesAll = false; c.gearBuilder = JSON.parse(JSON.stringify(gb)); c.gearBuilder.on = true; c.gearMode = null;
  return c;
};
// DPS worth of a whole gear by the build's stat weights: items + enchants + set bonuses, hit only up to the cap, the rough worth
// of trinket, weapon and enchant effects. Round 342: a summon (Book of the Dead) is worth nothing with Count item summons off.
WL.nextGearValuer = function (a) {                        // a = { build, race, cfg, gb, w, share }
  var c = WL.nextGearCfg(a.cfg, a.gb), st = WL.computeStats(a.build, a.race, c), sp = a.w.sp > 0 ? a.w.sp : 0, room = Infinity;
  if (st && isFinite(st.hitPctUncapped) && isFinite(c.combat.maxHitPct)) room = c.combat.maxHitPct - (st.hitPctUncapped - c.gear.hitPct);
  var pq = {}, peq = function (d) { d = WL.gearRound(d); return !d || !st ? d : pq[d] != null ? pq[d] : (pq[d] = WL.pierceEquiv(c, st.pierce, d, st.spellPen)); };
  return function (gb) {
    var r = WL.gearSheet(gb, a.cfg), s = {}, v;
    WL.GEAR_STAT_KEYS.forEach(function (k) { s[k] = r.items[k] + r.enchants[k] + r.sets[k]; });
    s.hitPct = Math.min(s.hitPct, Math.max(0, room - r.manual.hitPct));
    var pp = WL.gearPrepull(gb, a.cfg); Object.keys(pp).forEach(function (k) { s[k] += pp[k]; });   // round 300: Headmaster's Charge's Use (round 350: none with a party member's on)
    var pl = WL.gearPlaceStats(gb, a.cfg); Object.keys(pl).forEach(function (k) { s[k] += pl[k]; });   // round 390: an area's Spell Pierce / MP5
    s.pierce = c.gear.pierce + peq(r.manual.pierce + s.pierce - c.gear.pierce) - r.manual.pierce;   // round 390: along its curve, from what you have now
    v = WL.gearValue(s, a.w, a.share).dps;
    // Trinkets, other items (round 333: an equip effect against a kind of enemy), weapon enchants, and (round 335) a set bonus's
    // spell power against a kind of enemy (Demonheart Raiment 4, Scale of the Gods 2) when it holds in this fight. Round 349: one
    // function (WL.gearFxWorth, app/gear-builder.js), shared with the gear builder's "compare" estimate.
    return v + WL.gearFxWorth(gb, a.cfg, a.build) * sp;
  };
};
// The set effects the weights cannot see, worn with gb: the procs (WL.equippedSetFx) and, round 335, Life Tap's extra mana
// (WL.SET_FX tapAt: Demonheart Raiment 5) — a candidate that turns one on is always fought.
WL.nextGearSetFx = function (gb) {
  var c = { gearBuilder: Object.assign({}, gb, { on: true }) }, n = WL.setPiecesWorn ? WL.setPiecesWorn(c) : {}, out = WL.equippedSetFx(c).map(function (x) { return x.slot; });
  Object.keys(n).forEach(function (sid) { Object.keys(WL.SET_FX[sid].tapAt || {}).forEach(function (need) { if (n[sid] >= +need) out.push('set' + sid + '_tap' + need); });
    Object.keys(WL.SET_FX[sid].castAt || {}).forEach(function (need) { if (n[sid] >= +need) out.push('set' + sid + '_cast' + need); }); });   // round 379: a spell that casts faster
  return out;
};

// The slot of a pair (rings, trinkets) the new item goes into: an empty one, else the one whose item is worth less — `weak`
// (measured: { group key: slot }) or by the weights.
WL.nextGearSlotOf = function (gb, group, val, weak) {
  var s = (gb || {}).slots || {}, empty = group.slots.filter(function (k) { return !WL.gearItem(s[k]); });
  if (group.slots.length === 1) return group.slots[0];
  if (empty.length) return empty[0];
  if (weak && weak[group.key]) return weak[group.key];
  var v = group.slots.map(function (k) { return val(WL.nextGearAfter(gb, k, null)); });   // more left without it = worth less
  return v[0] > v[1] ? group.slots[0] : group.slots[1];
};
// The groups that can change: no off hand behind a two-hander.
WL.nextGearGroups = function (gb) {
  return WL.NEXT_GEAR_GROUPS.filter(function (g) { return g.key !== 'offHand' || !WL.gearOffHandBlocked(gb); });
};

// Step 1: the candidates for the fights, [{ group, slot, id, it, est }] (est: DPS against what you wear by the weights). a = as for WL.nextGearValuer
// plus o (WL.nextGearListed) and weak.
WL.nextGearCands = function (a) {
  var N = WL.NEXT_GEAR, val = WL.nextGearValuer(a), v0 = val(a.gb), set0 = WL.nextGearSetFx(a.gb), out = [];
  WL.nextGearGroups(a.gb).forEach(function (g) {
    var slot = WL.nextGearSlotOf(a.gb, g, val, a.weak), trk = g.key === 'trinket1', names = {};
    var wornNames = {}; g.slots.forEach(function (k) { var w = WL.gearItem(a.gb.slots[k]); if (w) wornNames[w.name] = 1; });
    var list = WL.nextGearPool(a.gb, g, a.o).filter(function (x) { return WL.nextGearAllowed(a.gb, slot, x.id); }).map(function (x) {
      var after = WL.nextGearAfter(a.gb, slot, x.id), fx = trk && WL.TRINKET_FX[x.id];
      return { group: g, slot: slot, id: x.id, it: x.it, est: val(after) - v0,
        must: !!(fx && !WL.trinketSpWorth(fx, a.cfg)) || WL.nextGearSetFx(after).some(function (k) { return set0.indexOf(k) < 0; }) };   // the weights cannot see what it does
    }).sort(function (x, y) { return (y.est - x.est) || ((y.it.ilvl || 0) - (x.it.ilvl || 0)) || (x.id - y.id); })
      .filter(function (x) {                              // one item per name (other ranks of the same item)
        if (names[x.it.name] || (wornNames[x.it.name] && !(x.est > 0))) return false;
        names[x.it.name] = 1; return true;
      });
    var n = trk ? N.perTrinket : N.perSlot, top = list.filter(function (x) { return x.est >= -N.margin; }).slice(0, n);
    out = out.concat(list.filter(function (x) { return x.must || top.indexOf(x) >= 0; }));
  });
  return out;
};

// ---------- the measured differences ----------
WL.nextGearDiffs = function (row, base) { return row.dps.map(function (v, i) { return v - base[i]; }); };
// Standard deviation of a chunk's difference, pooled over all rows (2 or more chunks each).
WL.nextGearPooledSd = function (list) {
  var ss = 0, df = 0;
  list.forEach(function (d) { if (d.length < 2) return; var m = d.reduce(function (p, q) { return p + q; }, 0) / d.length; d.forEach(function (x) { ss += (x - m) * (x - m); }); df += d.length - 1; });
  return df ? Math.sqrt(ss / df) : 0;
};
// Mean and standard error. Few chunks: at least the pooled scatter (two chunks can agree by chance).
WL.nextGearStat = function (d, pooled) {
  var n = d.length; if (!n) return { d: 0, se: Infinity, n: 0 };
  var m = d.reduce(function (p, q) { return p + q; }, 0) / n, sd = n > 1 ? Math.sqrt(d.reduce(function (p, q) { return p + (q - m) * (q - m); }, 0) / (n - 1)) : 0;
  if (n < 8) sd = Math.max(sd, pooled || 0);
  return { d: m, se: sd / Math.sqrt(n), n: n };
};
// 'up' = more than 0.5 DPS and more than 2 standard errors; 'same' = within max(0.5, 2 SE); 'down' = worse.
WL.nextGearVerdict = function (d, se) {
  if (d > WL.NEXT_GEAR.minGain && d > 2 * se) return 'up';
  return d >= -Math.max(WL.NEXT_GEAR.minGain, 2 * se) ? 'same' : 'down';
};
WL.nextGearCouldWin = function (r) { return r.d + 2.5 * r.se > WL.NEXT_GEAR.minGain; };
// Best first: upgrades by gain, then about the same, then worse.
WL.nextGearSort = function (rows) {
  var o = { up: 0, same: 1, down: 2 };
  return rows.slice().sort(function (a, b) { return (o[a.verdict] - o[b.verdict]) || (b.d - a.d) || (b.est - a.est); });
};
// The rows that get more fights: step 2 or 3 (index 1, 2 of WL.NEXT_GEAR.steps).
WL.nextGearKeep = function (rows, step) {
  var N = WL.NEXT_GEAR, all = step === 1 ? N.keep2 : N.keep3, per = step === 1 ? N.keepSlot2 : N.keepSlot3, cnt = {};
  var list = rows.filter(function (r) { return WL.nextGearCouldWin(r) && !(step === 2 && r.d > 10 * r.se); }).sort(function (a, b) { return b.d - a.d; });   // step 3: not what is clear already
  var out = list.filter(function (r, i) { var k = r.group.key; cnt[k] = (cnt[k] || 0) + 1; return i < all || cnt[k] <= per; });
  return step === 2 ? out.slice(0, N.cap3) : out;
};
// One row per item (the better slot of a pair).
WL.nextGearOnce = function (rows) { var seen = {}; return WL.nextGearSort(rows).filter(function (r) { if (seen[r.id]) return false; seen[r.id] = 1; return true; }); };
// The best upgrade of every slot (rings and trinkets: one each), best first.
WL.nextGearBest = function (rows) {
  var seen = {};
  return WL.nextGearOnce(rows).filter(function (r) { if (r.verdict !== 'up' || seen[r.group.key]) return false; seen[r.group.key] = 1; return true; }).slice(0, WL.NEXT_GEAR.list);
};
// Per slot: [{ group, rows: up to 3 that are an upgrade or about the same (at most 1 DPS below) }] in the order of the slots.
WL.nextGearBySlot = function (rows, gb) {
  var once = WL.nextGearOnce(rows);
  return WL.nextGearGroups(gb).map(function (g) {
    return { group: g, rows: once.filter(function (r) { return r.group.key === g.key && (r.verdict === 'up' || (r.verdict === 'same' && r.d >= -1)); }).slice(0, WL.NEXT_GEAR.perGroup) };
  });
};

// ---------- the runner ----------
// a = { gb, cfg, build, race, w, share, o, pool (WL.SimPool) }; onUpdate(S), onDone(S) with
// S = { step (1–3), steps, done, total, rows: [{ group, slot, id, it, est, d, se, n, verdict, was }], base: DPS of the worn gear,
//       fights, finished }. Returns { stop(), state } — stop() keeps what is measured so far.
WL.nextGearRun = function (a, onUpdate, onDone) {
  var N = WL.NEXT_GEAR, gb0 = WL.nextGearAfter(a.gb, 'none', null), base = { gb: gb0, dps: [] }, pooled = 0, h = null, stopped = false, now = null;
  var S = { step: 1, steps: N.steps.length, done: 0, total: 0, rows: [], base: null, fights: 0, finished: false };
  function cfgOf(r) { return r.cfg || (r.cfg = WL.nextGearCfg(a.cfg, r.gb)); }
  function measure(list, n, then) {                        // every row of the list (and the worn gear) up to n chunks
    var jobs = [];
    [base].concat(list).forEach(function (r) {
      for (var i = r.dps.length; i < n; i++) {
        var c = Object.assign({}, cfgOf(r)); c.fight = Object.assign({}, c.fight, { seed: a.cfg.fight.seed + i * 7919 });
        jobs.push({ kind: 'weight', build: a.build, race: a.race, cfg: c, n: N.chunk, stat: null, row: r, i: i });
      }
    });
    S.done = 0; S.total = jobs.length;
    if (!jobs.length) return then();
    var got = []; now = got;
    h = a.pool.run(jobs, function (j, res) { got.push([j.row, j.i, res.dps]); S.done++; S.fights += N.chunk; if (S.done < S.total) onUpdate(S); }, function () {
      if (stopped) return;
      now = null; got.forEach(function (g) { g[0].dps[g[1]] = g[2]; });   // a whole step at a time: chunk i of every row is there
      then();
    });
  }
  function count() {                                       // the rows' numbers from what is measured
    pooled = WL.nextGearPooledSd(S.rows.map(function (r) { return WL.nextGearDiffs(r, base.dps); })) || pooled;
    S.rows.forEach(function (r) { var s = WL.nextGearStat(WL.nextGearDiffs(r, base.dps), pooled); r.d = s.d; r.se = s.se; r.n = s.n * N.chunk; r.verdict = WL.nextGearVerdict(s.d, s.se); });
    S.base = base.dps.reduce(function (p, q) { return p + q; }, 0) / base.dps.length;
  }
  function rowOf(x, slot) {
    var was = WL.gearItem(a.gb.slots[slot]);
    return { group: x.group, slot: slot, id: x.id, it: x.it, est: x.est, was: was ? was.name : null, gb: WL.nextGearAfter(a.gb, slot, x.id), dps: [], d: 0, se: Infinity, n: 0, verdict: 'same' };
  }
  function finish() { S.finished = true; onDone(S); }
  function screen(weak) {
    S.rows = WL.nextGearCands(Object.assign({}, a, { weak: weak })).map(function (x) { return rowOf(x, x.slot); });
    if (!S.rows.length) return finish();
    measure(S.rows, N.steps[0], function () { count(); onUpdate(S); second(); });
  }
  function second() {
    S.step = 2;
    var go = WL.nextGearKeep(S.rows, 1), cnt = {};
    go.slice().forEach(function (r) {                      // rings and trinkets: the best three also in the other slot
      if (r.group.slots.length < 2 || (cnt[r.group.key] = (cnt[r.group.key] || 0) + 1) > 3) return;
      if (r.group.slots.some(function (k) { return !WL.gearItem(a.gb.slots[k]); })) return;
      var other = r.group.slots.filter(function (k) { return k !== r.slot; })[0];
      if (!WL.nextGearAllowed(a.gb, other, r.id)) return;
      var x = rowOf(r, other); S.rows.push(x); go.push(x);
    });
    measure(go, N.steps[1], function () { count(); onUpdate(S); third(); });
  }
  function third() {
    S.step = 3;
    measure(WL.nextGearKeep(S.rows, 2), N.steps[2], function () { count(); finish(); });
  }
  // First: which ring and which trinket of yours is worth less (the gear without it, a short look).
  var pairs = WL.nextGearGroups(gb0).filter(function (g) { return g.slots.length === 2 && g.slots.every(function (k) { return WL.gearItem(gb0.slots[k]); }); });
  var offs = []; pairs.forEach(function (g) { g.slots.forEach(function (k) { offs.push({ group: g, slot: k, gb: WL.nextGearAfter(gb0, k, null), dps: [] }); }); });
  measure(offs, N.steps[0], function () {
    var weak = {}, sum = function (r) { return r.dps.reduce(function (p, q) { return p + q; }, 0); };
    pairs.forEach(function (g) { var l = offs.filter(function (r) { return r.group === g; }); weak[g.key] = sum(l[0]) > sum(l[1]) ? l[0].slot : l[1].slot; });
    screen(weak);
  });
  return { state: S, stop: function () {
    if (S.finished || stopped) return; stopped = true; if (h) h.stop();
    // what the unfinished step has already measured counts too: every row up to its first missing chunk (two at least)
    if (now) now.forEach(function (g) { g[0].dps[g[1]] = g[2]; });
    [base].concat(S.rows).forEach(function (r) { var n = 0; while (n < r.dps.length && r.dps[n] != null) n++; r.dps.length = r === base ? n : n < 2 || base.dps.length < 2 ? 0 : Math.min(n, base.dps.length); });
    if (base.dps.length) count();
  } };
};
