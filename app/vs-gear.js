// "Against one kind of enemy" (round 374; a player: "is there a setting for viewing all items as if they are against their
// optimal target? … it would be nice to see what items are technically bis against one type of enemy, and i would like to not
// have to go through every enemy type for each item type"; the user's picks: a gear builder card, stat weights, instant).
// For every enemy type and kind of area that some item's effect names: the swaps, one per slot, that beat what the gear builder
// wears ONLY there, valued by the "Value for" build's stat weights as the item list values them (WL.nextGearValuer: items,
// enchants, sets, hit up to the cap, the effects' rough spell-power worth with that boss type / zone set). Pure logic; the card is
// in app/app.js (renderVsGear). Nothing here is read by the fight engine.
window.WL = window.WL || {};

// The situations: { kind: 'boss' | 'zone' | 'time' (round 377: at night), key, name, is } in the order of WL.BOSS_TYPES / WL.ZONE_TYPES, only those some item names.
WL.vsGearFxList = function () {                           // [{ id, fx, kind: 'trinket' | 'item' }]
  var out = [];
  Object.keys(WL.TRINKET_FX || {}).forEach(function (id) { out.push({ id: +id, fx: WL.TRINKET_FX[id], kind: 'trinket' }); });
  Object.keys(WL.ITEM_FX || {}).forEach(function (id) { out.push({ id: +id, fx: WL.ITEM_FX[id], kind: 'item' }); });
  return out;
};
WL.vsGearParts = function (fx) { return [fx.equip, fx.proc, fx.use].filter(Boolean); };
WL.vsGearSits = function () {
  var boss = {}, zone = {}, night = false;
  WL.vsGearFxList().forEach(function (x) {
    WL.vsGearParts(x.fx).forEach(function (p) {
      Object.keys(p.vs || {}).forEach(function (k) { boss[k] = 1; });
      Object.keys(p.zones || {}).forEach(function (k) { if (p.zones[k] > 1 || x.fx.equip) zone[k] = 1; });   // "halved in …" is no reason to go there
      if (p.night) night = true;                                                                              // round 377
    });
  });
  // A subtype (Orc, Elf …) is its own row when an item names it; its parent's items count there too (WL.bossIs).
  return WL.BOSS_TYPES.filter(function (b) { return b.key && boss[b.key]; }).map(function (b) { return { kind: 'boss', key: b.key, name: b.name, is: b.is || null }; })
    .concat(WL.ZONE_TYPES.filter(function (z) { return z.key && zone[z.key]; }).map(function (z) { return { kind: 'zone', key: z.key, name: z.name + ' areas' }; }))
    .concat(night ? [{ kind: 'time', key: 'night', name: 'At night' }] : []);
};
// The settings with that situation (and only it) in the fight: the others of boss type / zone / time of day are cleared.
WL.vsGearCfg = function (cfg, sit) {
  var c = JSON.parse(JSON.stringify(cfg)); c.fight = c.fight || {};
  c.fight.bossType = sit.kind === 'boss' ? sit.key : ''; c.fight.zone = sit.kind === 'zone' ? sit.key : '';
  c.fight.timeOfDay = sit.kind === 'time' ? sit.key : 'day';
  return c;
};
// Does an item's effect depend on the situation (and help there)?
WL.vsGearNames = function (fx, sit) {
  var c = WL.vsGearCfg({ fight: {} }, sit);
  return WL.vsGearParts(fx).some(function (p) {
    if (sit.kind === 'boss') return Object.keys(p.vs || {}).some(function (k) { return WL.bossIs(c, k); });
    if (sit.kind === 'time') return !!p.night;
    return !!(p.zones && p.zones[sit.key] && (p.zones[sit.key] > 1 || fx.equip));
  });
};
// The effect's worth the weights can see there (equip spell power, spell-power procs and uses); a damage proc or use they cannot.
WL.vsGearCounted = function (x, cfgS) {
  return x.kind === 'trinket' ? WL.trinketSpWorth(x.fx, cfgS) > 0 : !!(x.fx.equip && WL.trinketSpWorth(x.fx, cfgS) > 0);
};

// The name of a worn item (a slot's entry) whose effect the weights value at nothing there although it does something (a damage
// proc or use, or one they cannot see): null for the others.
WL.vsGearUncounted = function (e, cfgS) {
  var id = WL.nextGearEntryId(e), it = id != null && WL.ITEMS[id]; if (!it) return null;
  var t = WL.TRINKET_FX && WL.TRINKET_FX[id], f = WL.ITEM_FX && WL.ITEM_FX[id];
  if (t && !t.equip && WL.fxOn(cfgS, t.proc || t.use || {}) && !(WL.trinketSpWorth(t, cfgS) > 0)) return it.name;
  if (f && !f.equip && !f.prepull && !(WL.itemFxAbout(f, cfgS) > 0) && WL.fxOn(cfgS, f.proc || f.use || {})) return it.name;
  return null;
};
// The set bonuses the weights cannot see (WL.nextGearSetFx: procs, Life Tap's extra mana) that gb has and `after` has not: their names.
WL.vsGearSetLost = function (gb, after) {
  var now = WL.nextGearSetFx(after);
  return WL.nextGearSetFx(gb).filter(function (k) { return now.indexOf(k) < 0; }).map(function (k) {
    var m = /^set(\d+)_(?:tap|cast)?(\d+)$/.exec(k), sf = m && WL.SET_FX[m[1]];
    return sf ? sf.name + ' (' + m[2] + ')' : k;
  }).filter(function (x, i, l) { return l.indexOf(x) === i; });
};
// a = { build, race, cfg, gb, w, share, o (WL.nextGearListed) } → [{ sit, rows, worn, other, all }]:
//   rows  [{ group, picks: { slot: id }, ids, d (DPS by the weights), sp (d in spell power), was: [names], unc: [names of replaced
//         items the weights cannot value] }], best gain first
//   worn  [names] situational items you wear that count there; other [{ id, it }] listed items with an effect there the weights
//   cannot value (damage procs / uses: the BiS page's Trinkets tab measures those); all { d, sp, picks, n (slots), rows (rows used) } every row put on together.
WL.vsGear = function (a) {
  var sits = WL.vsGearSits(), fxs = WL.vsGearFxList(), sp = a.w && a.w.sp > 0 ? a.w.sp : 0, worn = WL.nextGearWorn(a.gb);
  var out = [];
  sits.forEach(function (sit) {
    var cfgS = WL.vsGearCfg(a.cfg, sit), val = WL.nextGearValuer(Object.assign({}, a, { cfg: cfgS })), v0 = val(a.gb);
    var mine = fxs.filter(function (x) { return WL.vsGearNames(x.fx, sit) && WL.ITEMS[x.id]; });
    var R = { sit: sit, rows: [], worn: [], other: [], all: null };
    mine.forEach(function (x) {
      var it = WL.ITEMS[x.id];
      if (worn[x.id]) { if (WL.vsGearCounted(x, cfgS)) R.worn.push(it.name); return; }
      if (!WL.nextGearListed(x.id, it, a.o)) return;
      if (!WL.vsGearCounted(x, cfgS) && !R.other.some(function (o) { return o.it.name === it.name; })) R.other.push({ id: x.id, it: it });   // one per name (ranks)
    });
    var cands = mine.filter(function (x) { return !worn[x.id] && WL.nextGearListed(x.id, WL.ITEMS[x.id], a.o) && WL.vsGearCounted(x, cfgS); });
    WL.nextGearGroups(a.gb).forEach(function (g) {
      var inG = cands.filter(function (x) { return WL.gearFits(g.slots[0], WL.ITEMS[x.id]); });
      var tryPicks = function (picks, best) {
        var after = a.gb, ok = true;
        Object.keys(picks).forEach(function (s) { if (ok && !WL.nextGearAllowed(after, s, picks[s])) ok = false; if (ok) after = WL.nextGearAfter(after, s, picks[s]); });
        if (!ok) return best;
        var d = val(after) - v0, unc = Object.keys(picks).map(function (s) { return WL.vsGearUncounted(a.gb.slots[s], cfgS); }).filter(Boolean);
        unc = unc.concat(WL.vsGearSetLost(a.gb, after));   // a set bonus it breaks that the weights cannot see (Demonheart Raiment 5)
        // Replacing an item whose effect the weights cannot value (a damage proc: Prism of Duality) gains too much by them: the
        // swaps that keep such items come first, and a row that replaces one says so (unc).
        if (!(d > 1e-6)) return best;
        return !best || unc.length < best.unc.length || (unc.length === best.unc.length && d > best.d + 1e-9) ? { group: g, picks: picks, d: d, unc: unc } : best;
      };
      var one = null, two = null;
      inG.forEach(function (x) { g.slots.forEach(function (s) { var p = {}; p[s] = x.id; one = tryPicks(p, one); }); });
      // Two of them in a pair of slots (Bark of the Scale + Shard of the Scale: their set bonus counts only together): a row of its
      // own when it beats the best single one.
      if (g.slots.length === 2) inG.forEach(function (x, i) { inG.slice(i + 1).forEach(function (y) { var p = {}; p[g.slots[0]] = x.id; p[g.slots[1]] = y.id; two = tryPicks(p, two); }); });
      [one, two && (!one || two.d > one.d + 1e-9) ? two : null].forEach(function (r) {
        if (!r) return;
        r.ids = Object.keys(r.picks).map(function (s) { return r.picks[s]; });
        r.was = Object.keys(r.picks).map(function (s) { var w = WL.gearItem(a.gb.slots[s]); return w ? w.name : null; }).filter(Boolean);
        r.sp = sp ? r.d / sp : null;
        R.rows.push(r);
      });
    });
    R.rows.sort(function (x, y) { return y.d - x.d; });
    if (R.rows.length) {                                  // all of them on, the best first (a later one may not fit then)
      var after = a.gb, picks = {}, used = 0;
      R.rows.forEach(function (r) {
        var ok = Object.keys(r.picks).every(function (s) { return !(s in picks) && WL.nextGearAllowed(after, s, r.picks[s]); });
        if (!ok) return;
        Object.keys(r.picks).forEach(function (s) { after = WL.nextGearAfter(after, s, r.picks[s]); picks[s] = r.picks[s]; });
        used++;
      });
      var d = val(after) - v0; R.all = { d: d, sp: sp ? d / sp : null, picks: picks, n: Object.keys(picks).length, rows: used };
    }
    if (R.rows.length || R.worn.length || R.other.length) out.push(R);
  });
  return out;
};
