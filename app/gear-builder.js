// Gear builder maths (round 147): what you wear → the Stats panel's Sheet (gear) values. Page code only — the fight engine
// reads the resulting cfg.gear as always and knows nothing about items.
//
// cfg.gearBuilder = { on, slots: { <slot key>: entry }, enchants: { <slot key>: entry }, manual: { <stat>: number } }
//   item entry    = { id: <game item id> } for an item of WL.ITEMS, or { custom: { name, slot, stats, weapon } } for one you
//                   typed or brought in with a gear code (a custom item may keep its game `id`)
//   enchant entry = { id: <enchant id> } for one of WL.ENCHANTS, or { custom: { name, stats } } (round 148)
//   manual        = what you added by hand in the Stats panel on top of naked + items + enchants (0 when switched on)
// Sheet (gear) value of a stat = naked + items + enchants + manual, in the units of cfg.gear:
//   - naked: 0 for everything except spell crit. The sheet's crit is the character-sheet total (base 1.7% + Intellect / 60
//     + gear), so a naked Warlock already has 1.7% + 110 / 60 = 3.53%. Base Intellect, Spirit and Stamina (class
//     + race) are not in the sheet column: the sim adds them on top, as it always has (Total column).
//   - Intellect from items, enchants and what you add by hand raises the sheet's crit by Int / 60, as on the character sheet.
//   - An enchant only counts while its slot holds an item that counts.
window.WL = window.WL || {};

WL.gearSlot = function (key) { return WL.GEAR_SLOTS.filter(function (s) { return s.key === key; })[0] || null; };

// The item in a slot entry, or null (empty, or an id this page does not know).
WL.gearItem = function (entry) {
  if (!entry) return null;
  if (entry.custom) return entry.custom;
  return entry.id != null && WL.ITEMS[entry.id] ? WL.ITEMS[entry.id] : null;
};
// The enchant in an enchant entry, or null.
WL.gearEnchant = function (entry) {
  if (!entry) return null;
  if (entry.custom) return entry.custom;
  return entry.id != null && WL.ENCHANTS[entry.id] ? WL.ENCHANTS[entry.id] : null;
};

// Can this item go into this slot?
WL.gearFits = function (slotKey, item) {
  var s = WL.gearSlot(slotKey);
  return !!(s && item && s.fits.indexOf(item.slot) >= 0);
};

// A two-handed weapon in the main hand leaves the off hand empty.
WL.gearOffHandBlocked = function (gb) {
  var mh = WL.gearItem(((gb || {}).slots || {}).mainHand);
  return !!(mh && mh.slot === 'twoHand');
};

// Round 252 (user, 2026-11-25: "make the gear builder load the +65 enchant with the staff. 65 spellpower isn't expensive
// anymore so it's the default enchant for all 2handers"): +65 Spell Power (7662) is the weapon enchant a two-hander gets.
WL.TWO_HAND_ENCHANT = 7662;
// The main hand's enchant entry once `item` (an item, or a WL.ITEMS id) is in the main hand, from the entry on it now (`cur`;
// an entry, or an enchant id):
//   - a two-hander keeps an enchant made for two-handed weapons only (+65 Spell Power, Spell Power +55, Grand Arcanist …) or
//     one you typed in yourself; anything else (none, Revelation, a one-hand enchant, an id this page does not know) →
//     +65 Spell Power;
//   - a one-hander loses an enchant made for two-handed weapons only (null: no enchant); any other stays;
//   - no item: the entry stays (an enchant only counts while its slot holds an item).
WL.weaponEnchantFor = function (item, cur) {
  if (item != null && typeof item !== 'object') item = WL.ITEMS[item] || null;
  if (cur != null && typeof cur !== 'object') cur = { id: +cur };
  var en = cur && !cur.custom && cur.id != null ? WL.ENCHANTS[cur.id] : null;
  if (!item) return cur || null;
  if (item.slot === 'twoHand') return cur && (cur.custom || (en && en.twoHand)) ? cur : { id: WL.TWO_HAND_ENCHANT };
  return en && en.twoHand ? null : cur || null;
};
// After an item went into the main hand of the gear-builder state `gb` (changed in place, and returned): its enchant by
// WL.weaponEnchantFor, and with a two-hander the off hand and its enchant come off, as in the game.
WL.gearFixWeapon = function (gb) {
  var slots = gb.slots = gb.slots || {}, ench = gb.enchants = gb.enchants || {}, it = WL.gearItem(slots.mainHand);
  if (!it) return gb;
  var e = WL.weaponEnchantFor(it, ench.mainHand || null);
  if (e) ench.mainHand = e; else delete ench.mainHand;
  if (it.slot === 'twoHand') { delete slots.offHand; delete ench.offHand; }
  return gb;
};

WL.gearNaked = function (cfg) {
  var o = {}; WL.GEAR_STAT_KEYS.forEach(function (k) { o[k] = 0; });
  o.critPct = cfg.combat.baseCritPct + WL.WARLOCK_BASE_60.int * cfg.combat.critPerInt;
  return o;
};

WL.gearRound = function (x) { return Math.round(x * 100) / 100; };   // the sheet shows two decimals

// Round 210 (user: "start implementing the set bonuses for phase 1 items"): the item sets you wear (WL.ITEM_SETS, data/item-db.js) —
// per set the pieces worn (each item once) and its bonuses that count: [{ id, name, size, worn, bonuses: [{ n, text, stats, on }] }].
// Only items that count (fit their slot; not an off-hand blocked by a two-handed weapon).
WL.gearSets = function (gb) {
  var S = WL.ITEM_SETS || {}, slots = (gb || {}).slots || {}, blocked = WL.gearOffHandBlocked(gb), by = {}, seen = {};
  WL.GEAR_SLOTS.forEach(function (s) {
    var e = slots[s.key], it = WL.gearItem(e), id = e && !e.custom ? e.id : it && it.id;
    if (!it || !it.set || !S[it.set] || !WL.gearFits(s.key, it) || (s.key === 'offHand' && blocked) || seen[id]) return;
    seen[id] = 1; by[it.set] = (by[it.set] || 0) + 1;
  });
  return Object.keys(by).map(function (sid) {
    var s = S[sid], n = by[sid];
    return { id: +sid, name: s.name, size: s.size, worn: n, bonuses: (s.bonuses || []).map(function (b) { return { n: b.n, text: b.text, stats: b.stats || null, spell: b.spell, on: n >= b.n }; }) };
  });
};

// Round 241 (item sync): a unique-equipped category ("Unique-Equipped: Artisan's Tier (1)", item.uniqueCat / uniqueMax from
// tools/gen-items.js): at most uniqueMax items of the category worn at once, across all slots. Only items that count.
// gearUniqueWorn: per category the worn items, except slot `skip` → { cat: [{ slot, name, max }] }.
WL.gearUniqueWorn = function (gb, skip) {
  var slots = (gb || {}).slots || {}, blocked = WL.gearOffHandBlocked(gb), by = {};
  WL.GEAR_SLOTS.forEach(function (s) {
    var it = WL.gearItem(slots[s.key]);
    if (s.key === skip || !it || !it.uniqueCat || !WL.gearFits(s.key, it) || (s.key === 'offHand' && blocked)) return;
    (by[it.uniqueCat] = by[it.uniqueCat] || []).push({ slot: s.key, name: it.name, max: it.uniqueMax || 1 });
  });
  return by;
};
// The categories worn more often than they may be: [{ cat, max, names }].
WL.gearUniqueOver = function (gb) {
  var by = WL.gearUniqueWorn(gb);
  return Object.keys(by).filter(function (c) { return by[c].length > by[c][0].max; })
    .map(function (c) { return { cat: c, max: by[c][0].max, names: by[c].map(function (x) { return x.name; }) }; });
};
// May the gear `after` replace `now` (the gear optimizer, round 241 review)? Every category at most max(its limit, how many of
// it `now` wears): a combination may keep a category you already wear too often, but never add to one or break another.
WL.gearUniqueAllowed = function (now, after) {
  var a = WL.gearUniqueWorn(now), b = WL.gearUniqueWorn(after);
  return Object.keys(b).every(function (c) { return b[c].length <= Math.max(b[c][0].max, (a[c] || []).length); });
};
// Putting `item` into `slotKey`: the warning when that wears more of its category than allowed, else ''.
// Round 241 review: judged on the gear with the item put in, so a two-hander going into the main hand no longer counts what
// still sits in the off hand, and an item going into an off hand that a two-hander blocks does not count at all.
WL.gearUniqueWarn = function (gb, slotKey, item) {
  if (!item || !item.uniqueCat) return '';
  var after = JSON.parse(JSON.stringify(gb || {})); after.slots = after.slots || {}; after.slots[slotKey] = { custom: item };
  if (slotKey === 'offHand' && WL.gearOffHandBlocked(after)) return '';
  var max = item.uniqueMax || 1, worn = WL.gearUniqueWorn(after, slotKey)[item.uniqueCat] || [];
  if (worn.length < max) return '';
  return 'Unique-Equipped: ' + item.uniqueCat + ' (' + max + '): you already wear ' + worn.map(function (x) { return x.name; }).join(', ');
};
// The gear builder's unique warnings for putting item `id` into `slotKey` (moved here from app.js in the round 241 review):
// "Unique" when the same item sits in the other ring / trinket slot; else the unique-equipped category's warning. An item
// that is both (Signet Ring of the Bronze Dragonflight) warns once.
WL.gearUniqueWarnings = function (gb, slotKey, id, item) {
  var other = { finger1: 'finger2', finger2: 'finger1', trinket1: 'trinket2', trinket2: 'trinket1' }[slotKey];
  var o = other && ((gb || {}).slots || {})[other];
  if (item && item.unique && o && String(o.id) === String(id)) return ['Unique: you already wear it in the other slot'];
  var uw = WL.gearUniqueWarn(gb, slotKey, item);
  return uw ? [uw] : [];
};

// Round 399 (a player, by way of Xn: "when you look for best items from bags/favorites it doesn't account for the set bonuses"): the
// moves of the best-combination search (app.js gbOptRun) that change several slots at once. One slot at a time never reaches a
// set bonus: the first piece alone only costs DPS. groups = per slot group its options ({ slot: entry|null }), best = the option
// worn per group, val(i, option) = the DPS with only group i changed (known from the last pass; null = not allowed).
// → a list of { best: [option per group], set, n }: per set and bonus the cheapest pieces that reach it (by the sum of the single
// changes), and the same with each chosen slot left out once; and for a set whose bonus is on: down to each lower bonus, or off.
WL.gearSetMoves = function (groups, best, val) {
  var S = WL.ITEM_SETS || {}, count = function (o, sid) {
    var seen = {}, n = 0; Object.keys(o).forEach(function (k) { var e = o[k], it = e && WL.gearItem(e), id = it && (e.custom ? it.id : e.id); if (it && String(it.set) === sid && !seen[id]) { seen[id] = 1; n++; } }); return n; };
  var sids = {}; groups.forEach(function (opts) { opts.forEach(function (o) { Object.keys(o).forEach(function (k) { var it = o[k] && WL.gearItem(o[k]); if (it && it.set && S[it.set]) sids[it.set] = 1; }); }); });
  var base = val(0, best[0]), out = [], seen = {};
  function add(b, sid, n) {
    var k = b.map(function (o, i) { return groups[i].indexOf(o); }).join(); if (seen[k] || b.every(function (o, i) { return o === best[i]; })) return;
    seen[k] = 1; out.push({ best: b, set: +sid, n: n });
  }
  Object.keys(sids).forEach(function (sid) {
    var needs = {}; (S[sid].bonuses || []).forEach(function (b) { needs[b.n] = 1; }); needs = Object.keys(needs).map(Number).sort(function (a, b) { return a - b; });
    var cur = best.map(function (o) { return count(o, sid); }), worn = cur.reduce(function (a, n) { return a + n; }, 0);
    // per group: the best option for each number of pieces → { pieces: { o, d } }
    var by = groups.map(function (opts, i) {
      var m = {}; opts.forEach(function (o) { var v = o === best[i] ? base : val(i, o); if (v == null) return; var n = count(o, sid), d = v - base; if (!m[n] || d > m[n].d) m[n] = { o: o, d: d }; });
      return m;
    });
    // the pieces that reach `need` at the smallest loss; group `skip` keeps out of it
    function reach(need, skip) {
      var st = { 0: { d: 0, b: [] } };
      by.forEach(function (m, i) {
        var nx = {}, put = function (n, d, b) { n = Math.min(n, need); if (!nx[n] || d > nx[n].d) nx[n] = { d: d, b: b }; };
        Object.keys(st).forEach(function (n0) {
          var s = st[n0]; put(+n0 + (i === skip ? 0 : cur[i]), s.d, s.b.concat([best[i]]));
          if (i !== skip) Object.keys(m).forEach(function (p) { if (+p > cur[i]) put(+n0 + +p, s.d + m[p].d, s.b.concat([m[p].o])); });
        });
        st = nx;
      });
      return st[need] ? st[need].b : null;
    }
    needs.forEach(function (need) {
      if (need <= worn) return;
      var b = reach(need, -1); if (!b) return;
      add(b, sid, need);
      b.forEach(function (o, i) { if (o !== best[i]) { var v = reach(need, i); if (v) add(v, sid, need); } });
    });
    // a set you wear: off, or down to a lower bonus (the slots whose other item is best first)
    if (needs.length && worn >= needs[0]) [0].concat(needs.filter(function (n) { return n < worn; })).forEach(function (keep) {
      var b = best.slice(), n = worn;
      by.map(function (m, i) { return { i: i, x: cur[i] && m[0] }; }).filter(function (y) { return y.x; }).sort(function (p, q) { return q.x.d - p.x.d; })
        .forEach(function (y) { if (n - cur[y.i] >= keep) { b[y.i] = y.x.o; n -= cur[y.i]; } });
      add(b, sid, n);
    });
  });
  return out;
};

// Everything the builder shows: per stat the naked value, the items' sum, the enchants' sum, your own additions and the
// resulting sheet value (rounded to 2 decimals); `crit from Int` separately; which slots / enchants count. (Until round 149
// also the main hand's weapon type, for Sword Specialization; Ruthless needs no sword.)
WL.gearSheet = function (gb, cfg) {
  gb = gb || {}; var slots = gb.slots || {}, ench = gb.enchants || {}, manual = gb.manual || {};
  var naked = WL.gearNaked(cfg), items = {}, enchants = {}, sets = {}, mine = {}, sheet = {}, used = [], enchUsed = [];
  WL.GEAR_STAT_KEYS.forEach(function (k) { items[k] = 0; enchants[k] = 0; sets[k] = 0; mine[k] = +manual[k] || 0; });
  var blocked = WL.gearOffHandBlocked(gb);
  var add = function (to, stats) { WL.GEAR_STAT_KEYS.forEach(function (k) { var v = +((stats || {})[k]); if (isFinite(v)) to[k] += v; }); };
  WL.GEAR_SLOTS.forEach(function (s) {
    var it = WL.gearItem(slots[s.key]);
    if (!it || !WL.gearFits(s.key, it) || (s.key === 'offHand' && blocked)) return;
    used.push(s.key); add(items, it.stats);
    var en = s.enchant ? WL.gearEnchant(ench[s.key]) : null;
    if (en) { enchUsed.push(s.key); add(enchants, en.stats); }
  });
  var setList = WL.gearSets(gb);                                    // round 210: set bonuses that count
  setList.forEach(function (s) { s.bonuses.forEach(function (b) { if (b.on && b.stats) add(sets, b.stats); }); });
  var critFromInt = (items.int + enchants.int + sets.int + mine.int) * cfg.combat.critPerInt;
  WL.GEAR_STAT_KEYS.forEach(function (k) { sheet[k] = WL.gearRound(naked[k] + items[k] + enchants[k] + sets[k] + mine[k] + (k === 'critPct' ? critFromInt : 0)); });
  return { naked: naked, items: items, enchants: enchants, sets: sets, setList: setList, manual: mine, critFromInt: critFromInt, sheet: sheet, used: used, enchUsed: enchUsed,
           offHandBlocked: blocked };
};

// You typed `value` into the Stats panel for stat k while the builder is on: what you added by hand becomes the difference
// to naked + items + enchants (+ crit from Int). Changing Intellect by hand also moves the sheet's crit.
WL.gearManualFor = function (gb, cfg, k, value) {
  var r = WL.gearSheet(gb, cfg), base = r.naked[k] + r.items[k] + r.enchants[k] + r.sets[k];
  if (k === 'critPct') base += (r.items.int + r.enchants.int + r.sets.int + (r.manual.int || 0)) * cfg.combat.critPerInt;
  return Math.round((value - base) * 10000) / 10000;
};

// Round 148: what the Sheet (gear) values change by when `entry` goes into slot `slotKey` (null = take it off), with
// everything else as worn — the slot's enchant stays, a two-handed weapon empties the off hand. Works whether the builder
// is on or off: add the result to cfg.gear. Round 252: a weapon going into the main hand gets its enchant as the gear
// builder puts it on (WL.gearFixWeapon: a two-hander +65 Spell Power unless it keeps a two-hand enchant).
// Round 300: `prepull` = what the pre-pull buffs of the worn items change by (Headmaster's Charge's Use: { int, spi, sta };
// buffs, so not in the sheet values).
WL.gearSwapDelta = function (gb, slotKey, entry, cfg) {
  return WL.gearSwapDiff(gb, WL.gearSwapAfter(gb, slotKey, entry), cfg);
};
// Round 349: the gear-builder state `gb` with the swap made (a copy; `gb` stays): `picks` = { slotKey: entry | null (empty it) },
// or (gb, slotKey, entry) for one slot. Another weapon in the main hand gets its enchant and empties the off hand as the gear
// builder does it (WL.gearFixWeapon).
WL.gearSwapAfter = function (gb, picks, entry) {
  if (typeof picks === 'string') { var one = {}; one[picks] = entry || null; picks = one; }
  var after = JSON.parse(JSON.stringify(gb || {})); after.slots = after.slots || {}; after.enchants = after.enchants || {};
  Object.keys(picks || {}).forEach(function (k) { if (picks[k]) after.slots[k] = picks[k]; else delete after.slots[k]; });
  var mh = (picks || {}).mainHand;
  if (mh && JSON.stringify(mh) !== JSON.stringify(((gb || {}).slots || {}).mainHand || null)) WL.gearFixWeapon(after);
  return after;
};
// What the Sheet (gear) values (delta) and the worn items' pre-pull buffs (prepull) change by from gear `gb` to gear `after`.
WL.gearSwapDiff = function (gb, after, cfg) {
  var a = WL.gearSheet(gb, cfg), b = WL.gearSheet(after, cfg), d = {};
  WL.GEAR_STAT_KEYS.forEach(function (k) { d[k] = WL.gearRound(b.sheet[k] - a.sheet[k]); });
  var pa = WL.gearPrepull(gb, cfg), pb = WL.gearPrepull(after, cfg), pp = {};   // cfg: round 350 (a party member's Headmaster's Charge)
  Object.keys(pa).forEach(function (k) { pp[k] = pb[k] - pa[k]; });
  // Round 390: place = what their Spell Pierce / MP5 of an area changes by in this fight (only while the gear builder is on: effects).
  var qa = WL.gearPlaceStats(gb, cfg), qb = WL.gearPlaceStats(after, cfg), pl = {};
  Object.keys(qa).forEach(function (k) { pl[k] = gb && gb.on ? qb[k] - qa[k] : 0; });
  return { delta: d, prepull: pp, place: pl };
};
// Round 349 (user: "couldn't get the sim to value Jewel of the Guard Captain over Royal Seal of Eldre'Thalas with the zone set
// to Forest / Grassland"): the settings `cfg` with a gear swap made, for a fight. The engine takes the plain stats from cfg.gear
// but every item EFFECT (a trinket's equip / proc / use, a weapon's proc, set effects, weapon enchant effects, the pre-pull Use,
// HP5) from cfg.gearBuilder: so the copy gets cfg.gear + what the sheet changes by AND cfg.gearBuilder = the gear after the swap.
// Rounds 148–348 ("compare", Best combination) changed cfg.gear only: the new item's effects never counted (Jewel's +16 spell
// power in Forest areas), the old one's still did. `gb` = the gear `cfg` wears (cfg.gearBuilder; in a gear-list mode the build's
// own list, WL.cfgFor); `picks` / `entry` as in WL.gearSwapAfter. With the gear builder off neither side has effects (the
// gear builder keeps `on`): the pre-pull change is then added with your buffs (cfg.extra), as the stat weights do; with it on
// the engine counts the pre-pull Use from the worn items itself (not twice). cfg.gearMode stays: null / custom, or a list mode
// already applied ('p1Bis:applied' …, which WL.cfgFor leaves alone); a list mode not yet applied becomes null (these numbers).
// → { cfg, after, delta, prepull }.
WL.gearSwapCfg = function (cfg, gb, picks, entry) {
  var after = WL.gearSwapAfter(gb, picks, entry), sw = WL.gearSwapDiff(gb, after, cfg), c = JSON.parse(JSON.stringify(cfg));
  c.gear = c.gear || {};
  WL.GEAR_STAT_KEYS.forEach(function (k) { c.gear[k] = WL.gearRound((+c.gear[k] || 0) + sw.delta[k]); });
  after.on = !!(gb && gb.on); c.gearBuilder = after;
  if (!after.on) {
    c.extra = Object.assign({}, c.extra);
    ['int', 'spi'].forEach(function (k) { if (sw.prepull[k]) c.extra[k] = (c.extra[k] || 0) + sw.prepull[k]; });
  }
  if (WL.isGearListMode && WL.isGearListMode(c.gearMode)) c.gearMode = null;
  return { cfg: c, after: after, delta: sw.delta, prepull: sw.prepull, place: sw.place };
};
// Round 349: a rough spell-power worth of the effects of gear `gb` (as worn, on or off) — trinkets' equip / proc / use, other
// items' effects (WL.ITEM_FX), weapon enchant effects, set spell power against a kind of enemy — in this fight (cfg: boss type,
// zone, item summons). For the stat-weight estimates; the fights count the effects themselves.
WL.gearFxWorth = function (gb, cfg, build) {   // build (round 390): the weapon enchant's worth to it
  var on = { gearBuilder: Object.assign({}, gb || {}, { on: true }) }, slots = (gb || {}).slots || {}, v = 0;
  ['trinket1', 'trinket2'].forEach(function (k) {
    var e = slots[k], id = e && (e.id != null && !e.custom ? e.id : e.custom && e.custom.id), fx = id != null && WL.TRINKET_FX && WL.TRINKET_FX[id];
    if (fx) v += WL.trinketSpWorth(fx, cfg);
  });
  if (WL.equippedItemFx) WL.equippedItemFx(on).forEach(function (x) { v += x.fx.equip ? WL.trinketSpWorth(x.fx, cfg) : WL.itemFxAbout(x.fx, cfg); });
  if (WL.equippedEnchantFx) WL.equippedEnchantFx(on).forEach(function (x) { v += WL.enchantAbout(x.id, build); });
  if (WL.setEquipFx) WL.setEquipFx(on).forEach(function (x) { v += WL.trinketSpWorth({ equip: x.equip }, cfg); });
  if (WL.gearTapWorth) v += WL.gearTapWorth(on, build);                  // round 390: a set's Life Tap bonus
  return v;
};
// Round 349: what an item's own effect is roughly worth in spell power (as WL.gearFxWorth counts it), for the item lists.
WL.itemFxWorth = function (id, cfg) {
  if (id == null) return 0;
  var t = WL.TRINKET_FX && WL.TRINKET_FX[id], f = WL.ITEM_FX && WL.ITEM_FX[id];
  return (t ? WL.trinketSpWorth(t, cfg) : 0) + (f ? (f.equip ? WL.trinketSpWorth(f, cfg) : WL.itemFxAbout(f, cfg)) : 0);
};
// Round 385: an item's proc or on-use effect that this number leaves out although the fights count it: 'proc' (Prism of Duality's
// damage), 'use' (Weakness Analyzer's crit), else ''. Nothing for one that does not work in this fight (only against another kind
// of enemy; a summon while item summons are off).
WL.itemFxUncounted = function (id, cfg) {
  var fx = id != null && ((WL.TRINKET_FX && WL.TRINKET_FX[id]) || (WL.ITEM_FX && WL.ITEM_FX[id])), o = fx && (fx.proc || fx.use);
  if (!o || fx.equip || !WL.fxOn(cfg, o) || WL.itemSummonOff(cfg, fx.use) || WL.itemFxWorth(id, cfg) > 0) return '';
  return fx.proc ? 'proc' : 'use';
};
// Round 349: a signature of the effects gear `gb` brings into the fight (trinkets, other items, sets, enchants, Life Tap, HP5):
// two gears with the same signature fight the same, stats aside.
WL.gearFxKey = function (gb) {
  var c = { gearBuilder: Object.assign({}, gb || {}, { on: true }) }, ids = function (l) { return (l || []).map(function (x) { return x.slot + ':' + (x.id != null ? x.id : x.fx && x.fx.name); }); };
  return JSON.stringify([ids(WL.equippedTrinkets ? WL.equippedTrinkets(c) : []), ids(WL.equippedItemFx ? WL.equippedItemFx(c) : []),
    (WL.equippedSetFx ? WL.equippedSetFx(c) : []).map(function (x) { return x.slot || x.name; }), (WL.setEquipFx ? WL.setEquipFx(c) : []).map(function (x) { return x.name; }),
    ids(WL.equippedEnchantFx ? WL.equippedEnchantFx(c) : []), WL.gearTapPct ? WL.gearTapPct(c) : 0, WL.gearCastRed ? WL.gearCastRed(c, 'immolate') : 0, WL.gearHp5 ? WL.gearHp5(c) : 0]);
};

// Round 148: an item's (or enchant's) worth for a build from its stat weights (DPS per 1 of each stat, as in the results
// table), in DPS and in spell power. Intellect's weight already holds the crit it gives, so the item's own stats are used.
// Shadow / Fire spell power count as spell power times the share of the build's damage done by your own spells of that
// school (`share` = { shadow, fire }, 0–1). Spirit, Stamina and MP5 without a weight: listed in `unvalued` (round 374: Stamina has one for Undead, or when ticked).
WL.gearValue = function (stats, w, share) {
  stats = stats || {}; share = share || {};
  var per = { sp: w.sp, hitPct: w.hitPct, critPct: w.critPct, hastePct: w.hastePct, int: w.int, pierce: w.pierce, spellPen: w.spellPen, spi: w.spi, mp5: w.mp5, sta: w.sta,   // round 157: the last three when computed; round 374: Stamina (always for Undead)
              shadowSp: w.sp * (share.shadow || 0), fireSp: w.sp * (share.fire || 0) };
  var dps = 0, unvalued = [];
  WL.GEAR_STAT_KEYS.forEach(function (k) {
    var v = +stats[k]; if (!v || !isFinite(v)) return;
    if (per[k] == null || !isFinite(per[k])) unvalued.push(k); else dps += v * per[k];
  });
  return { dps: dps, sp: w.sp > 0 ? dps / w.sp : null, unvalued: unvalued };
};

// Round 389 (a user: "it was taking the int delta * the weight, and the crit delta * the weight but the crit already included the
// crit from int"): the stats of a gear swap (WL.gearSwapDiff: { delta, prepull }) as WL.gearValue wants them. `delta` is what the
// SHEET changes by, whose crit holds Intellect / 60; the Intellect weight holds that crit too, so it comes off here (once is
// enough). Without an Intellect weight it stays: nothing else counts it. The pre-pull stats are plain ones: added as they are.
// Round 390: with who = { build, race } (cfg: the settings of the "now" side) also what a weight per point cannot tell: hit counts only up to
// the cap, and Spell Pierce along its own curve (WL.pierceEquiv). Hit lost from over the cap, where its weight is 0: hitUnknown.
WL.gearSwapValueStats = function (sw, w, cfg, who) {
  var all = Object.assign({}, sw.delta), pp = sw.prepull || {};
  if (w && w.int != null && isFinite(w.int) && all.int) all.critPct = WL.gearRound((all.critPct || 0) - all.int * cfg.combat.critPerInt);
  Object.keys(pp).forEach(function (k) { if (pp[k]) all[k] = (all[k] || 0) + pp[k]; });
  Object.keys(sw.place || {}).forEach(function (k) { if (sw.place[k]) all[k] = (all[k] || 0) + sw.place[k]; });   // round 390
  var st = who && who.build && (all.hitPct || all.pierce) ? WL.computeStats(who.build, who.race, cfg) : null;
  if (st && all.hitPct) {
    var cap = cfg.combat.maxHitPct, u = st.hitPctUncapped; all.hitPct = WL.gearRound(Math.min(cap, u + all.hitPct) - Math.min(cap, u));
    if (all.hitPct < 0 && w && !(Math.abs(w.hitPct) > 1e-9)) all.hitUnknown = true;
  }
  if (st && all.pierce) all.pierce = WL.pierceEquiv(cfg, st.pierce, all.pierce, st.spellPen);
  return all;
};
// Round 390: d more (or less) Spell Pierce at p points, as points of its stat weight. The weight is the average over the +20 points it is measured
// with, but the bonus damage is not a straight line: nothing under the 1% cut (5 points), then less and less a point (engine/resist.js).
WL.pierceEquiv = function (cfg, p, d, pen) {
  var step = (cfg.weightDeltas || {}).pierce || 20, E = function (x) { return WL.spellResist(cfg, Math.max(0, x), 'shadow', true, pen || 0, 'shadowBoltMax', false).mean; };
  var e0 = E(p), per = E(p + step) - e0;
  return per > 1e-9 ? step * (E(p + d) - e0) / per : d;
};
// Round 390: the shares of a row's own Shadow and Fire spell damage (together 1): what school spell power is worth beside spell power for every
// school. Not of ALL its damage (the gear builder until round 389): your demon's part of the spell power weight comes with either.
WL.schoolShares = function (r) {
  var by = { shadow: 0, fire: 0 };
  Object.keys((r && r.bySpell) || {}).forEach(function (k) {
    var s = WL.SPELLS[String(k).replace(/^x\d:/, '')], d = r.bySpell[k].dmg; if (s && d > 0 && by[s.school] != null) by[s.school] += d;
  });
  var t = by.shadow + by.fire; return t > 0 ? { shadow: by.shadow / t, fire: by.fire / t } : null;
};
// Round 390: casts of your own in a row's bySpell: casts on extra targets too, never your demon's, an item's or a proc's.
WL.ownCasts = function (r) {
  return Object.keys((r && r.bySpell) || {}).reduce(function (n, k) {
    var b = k.replace(/^x\d:/, ''); return /^(pet:|item:|trinket:)/.test(b) || b === 'touchOfTheGrave' ? n : n + (r.bySpell[k].casts || 0);
  }, 0);
};

// ---------- gear code (round 148): your gear as a line of text, made by the in-game addon or by this page ----------
// "WFG1:" + base64(UTF-8 JSON) — the same wrapping as settings codes (WFS1:). JSON:
//   { v: 1,
//     items:    { <slot key>: { id, name, slot, quality, weapon, stats: { <stat>: n } } },
//     enchants: { <slot key>: { id, name, stats } } }
// Slot keys = WL.GEAR_SLOTS keys (each also names its game inventory slot number, `inv`). stats in the units of the Sheet
// (gear) values: spell power in points, hit / crit / haste in % as the tooltip shows them. Only `name` or a known `id` is
// needed per entry; missing stats = 0, a missing item slot type = the slot's first type. An id this page knows (WL.ITEMS /
// WL.ENCHANTS) is used as listed; any other entry comes in with the name and stats it carries.
WL.GEAR_CODE_PREFIX = 'WFG1:';
// Round 390: items listed as ONE roll of a random suffix ("… of Shadow Wrath", tools/gen-items.js STATS_FIX): a code or an armory character
// can hold the same id with another suffix, so there the stats it carries decide: other stats than the listed roll = an item of its own.
WL.SUFFIX_ITEMS = [10247, 10251, 10252, 10255, 11766, 11934, 13409];
WL.gearOtherRoll = function (id, stats) {
  var it = WL.SUFFIX_ITEMS.indexOf(+id) >= 0 && WL.ITEMS[id]; if (!it) return false;
  var s = stats || {}, has = false, diff = false;
  WL.GEAR_STAT_KEYS.forEach(function (k) { var v = +s[k] || 0; if (v) has = true; if (Math.abs(v - (+it.stats[k] || 0)) >= 0.011) diff = true; });
  return has && diff;
};
// Round 393 (user: fill the sim's item gaps): an item with a random part, by its bonus numbers (a raid log's gear line, an item link) →
// a slot entry with what that very roll gives (data/item-rolls.js), or null: not such an item, so the list decides. A roll that is not
// known leaves the item with its own stats only. Also names the worn items on which the sim counts nothing (a carrot on a stick).
WL.rolledItem = function (id, bonuses) {
  var R = WL.ITEM_ROLLS || {}, own = function (o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }, b = (bonuses || []).filter(function (x) { return own(R.names, x); })[0];
  var plain = own(R.nothing, id) ? R.nothing[id] : null, r = own(R.items, id) ? R.items[id] : null, listed = own(WL.ITEMS, id) ? WL.ITEMS[id] : null;
  if (!r && !plain) return null;
  if (r && listed && !(bonuses || []).length) return null;    // the numbers are not known at all: the listed version
  var x = plain || r, kind = { head: 1, chest: 1, legs: 1, shoulder: 2, hands: 2, waist: 2, feet: 2, neck: 3, back: 3, wrist: 3, finger: 3 }[x.slot];
  var roll = r && b ? (r.rolls || (R.levels || {})[r.ilvl + '/' + kind] || {})[b] : null, oneRoll = WL.SUFFIX_ITEMS.indexOf(+id) >= 0, st = Object.assign({}, listed && !oneRoll ? listed.stats : x.stats);
  Object.keys(roll || {}).forEach(function (k) { st[k] = (st[k] || 0) + roll[k]; });
  if (listed && oneRoll && !WL.gearOtherRoll(id, st) && roll) return { id: +id };
  var it = { id: +id, name: x.name + (b ? ' ' + R.names[b] : ''), slot: x.slot, quality: x.quality, ilvl: x.ilvl, stats: st }; if (x.weapon) it.weapon = x.weapon;
  if (r && !roll) it.rollUnknown = true;
  return { custom: it };
};
// The items with a random part that fit a slot, highest item level first, and the rolls of one of them that a Warlock could want.
WL.rollItems = function (slotKey) {
  var I = (WL.ITEM_ROLLS || {}).items || {};
  return Object.keys(I).filter(function (id) { return WL.gearFits(slotKey, I[id]); }).map(function (id) { return { id: +id, name: I[id].name, ilvl: I[id].ilvl }; })
    .sort(function (a, b) { return b.ilvl - a.ilvl || (a.name < b.name ? -1 : 1); });
};
WL.rollChoices = function (id) {
  var R = WL.ITEM_ROLLS || {}, seen = {}, val = function (s) { return (s.sp || 0) * 1.3 + Math.max(s.shadowSp || 0, s.fireSp || 0) + (s.int || 0) * 0.3 + (s.spi || 0) * 0.1; };
  return Object.keys(R.names || {}).map(function (b) {
    var e = WL.rolledItem(id, [+b]), it = e && WL.gearItem(e); if (!it || it.rollUnknown) return null;
    var k = R.names[b] + JSON.stringify(it.stats); if (seen[k]) return null; seen[k] = 1;
    return { bonus: +b, name: R.names[b], item: it, v: val(it.stats) };
  }).filter(function (x) { return x && x.v > 0; }).sort(function (a, b) { return b.v - a.v; });
};
(function () {
  function cleanStats(s) {
    var o = {}; WL.GEAR_STAT_KEYS.forEach(function (k) { var v = +((s || {})[k]); if (v && isFinite(v)) o[k] = v; });
    return o;
  }
  WL.encodeGear = function (gb) {
    gb = gb || {}; var out = { v: 1, items: {}, enchants: {} };
    Object.keys(gb.slots || {}).forEach(function (k) {
      var e = gb.slots[k], it = WL.gearItem(e); if (!it || !WL.gearSlot(k)) return;
      var o = { name: it.name, slot: it.slot, stats: cleanStats(it.stats) };
      var id = e.id != null ? e.id : it.id; if (id != null) o.id = id;
      if (it.quality) o.quality = it.quality; if (it.weapon) o.weapon = it.weapon;
      out.items[k] = o;
    });
    Object.keys(gb.enchants || {}).forEach(function (k) {
      var e = gb.enchants[k], en = WL.gearEnchant(e); if (!en || !(WL.gearSlot(k) || {}).enchant) return;
      var o = { name: en.name, stats: cleanStats(en.stats) }, id = e.id != null ? e.id : en.id; if (id != null) o.id = id;
      out.enchants[k] = o;
    });
    return WL.GEAR_CODE_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(out))));
  };
  // → { slots, enchants, ignored: [names of what could not be used] }; throws on a code that is not a gear code.
  WL.decodeGear = function (code) {
    var s = String(code || '').replace(/\s+/g, ''), o;
    if (s.indexOf(WL.GEAR_CODE_PREFIX) !== 0) throw new Error('Not a gear code (it must start with ' + WL.GEAR_CODE_PREFIX + ')');
    try { o = JSON.parse(decodeURIComponent(escape(atob(s.slice(WL.GEAR_CODE_PREFIX.length))))); }
    catch (e) { throw new Error('The gear code is damaged (could not be decoded)'); }
    if (!o || o.v !== 1) throw new Error('Unknown gear-code version');
    o = WL.plainData(o);                                                // round 381
    var slots = {}, enchants = {}, ignored = [];
    Object.keys(o.items || {}).forEach(function (k) {
      var x = o.items[k] || {}, sl = WL.gearSlot(k);
      if (!sl) { ignored.push('slot "' + k + '"'); return; }
      if (x.id != null && Object.prototype.hasOwnProperty.call(WL.ITEMS, x.id) && !(x.name && WL.gearOtherRoll(x.id, cleanStats(x.stats)))) { slots[k] = { id: x.id }; return; }
      if (!x.name) { ignored.push(sl.name + ' (no name)'); return; }
      var it = { name: String(x.name).slice(0, 80), slot: sl.fits.indexOf(x.slot) >= 0 ? x.slot : sl.fits[0], stats: cleanStats(x.stats) };
      if (WL.plainNumber(x.id) !== undefined) it.id = +x.id; if (/^\w{1,30}$/.test(x.quality || '')) it.quality = x.quality; if (/^\w{1,30}$/.test(x.weapon || '')) it.weapon = x.weapon;
      slots[k] = { custom: it };
    });
    Object.keys(o.enchants || {}).forEach(function (k) {
      var x = o.enchants[k] || {}, sl = WL.gearSlot(k);
      if (!sl || !sl.enchant) { ignored.push('enchant on "' + k + '"'); return; }
      if (x.id != null && Object.prototype.hasOwnProperty.call(WL.ENCHANTS, x.id)) { enchants[k] = { id: x.id }; return; }
      if (!x.name) { ignored.push(sl.name + ' enchant (no name)'); return; }
      var en = { name: String(x.name).slice(0, 80), stats: cleanStats(x.stats) }; if (WL.plainNumber(x.id) !== undefined) en.id = +x.id;
      enchants[k] = { custom: en };
    });
    // Round 157: the items in the bags (the in-game addon's "Bags too"), as slot entries — a listed item by its id, any other
    // with the name and stats it carries. Only what fits a Warlock slot type and has a stat of the sheet; the addon sends
    // every equippable item, so an item that is not in the list may still be one a Warlock cannot wear (flagged `unlisted`).
    var bag = [], seen = {};
    (Array.isArray(o.bag) ? o.bag : []).forEach(function (x) {
      if (!x) return;
      var key = x.id != null ? 'i' + x.id : 'n' + x.name; if (seen[key]) return;
      if (x.id != null && Object.prototype.hasOwnProperty.call(WL.ITEMS, x.id) && !(x.name && WL.gearOtherRoll(x.id, cleanStats(x.stats)))) { seen[key] = 1; bag.push({ id: +x.id }); return; }
      var st = cleanStats(x.stats), types = WL.GEAR_SLOTS.reduce(function (a, s) { return a.concat(s.fits); }, []);
      if (!x.name || types.indexOf(x.slot) < 0 || !Object.keys(st).some(function (k) { return k !== 'sta'; })) return;
      var it = { name: String(x.name).slice(0, 80), slot: x.slot, stats: st, unlisted: true };
      if (WL.plainNumber(x.id) !== undefined) it.id = +x.id; if (/^\w{1,30}$/.test(x.quality || '')) it.quality = x.quality; if (/^\w{1,30}$/.test(x.weapon || '')) it.weapon = x.weapon;
      seen[key] = 1; bag.push({ custom: it });
    });
    return { slots: slots, enchants: enchants, ignored: ignored, bag: bag };
  };
})();
