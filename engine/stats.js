// Character stat calculation: race + gear + buffs + talents + weapon oil -> final (static) stats.
// Dynamic effects (Blood Fury, Berserking, debuffs, procs) are applied by the simulation loop.
// Every contribution is pushed to `breakdown` so the UI can show exactly where each number comes from.
window.WL = window.WL || {};

WL.talentValue = function (build, key, field) {
  var pts = build.talents[key] || 0;
  if (!pts) return 0;
  var t = WL.TALENT_BY_KEY[key];
  return field ? t.v[field][pts - 1] : pts;
};

// Buffs that are switched on (a buff with `requires` only counts when that buff is also on, e.g. Restorative Totems).
// Buffs that cannot be up together carry the same `excl` tag — one tag or a list of tags; two buffs clash when they share
// one (rounds 125–148 the Shaman totems; none of today's buffs has a tag since round 149). Of clashing buffs that are on
// only the first listed counts. The page keeps them exclusive; this covers hand-made settings.
WL.buffExcl = function (b) { return b && b.excl ? [].concat(b.excl) : []; };
WL.buffsClash = function (a, b) {
  var x = WL.buffExcl(b);
  return a !== b && WL.buffExcl(a).some(function (t) { return x.indexOf(t) >= 0; });
};
WL.activeBuffs = function (cfg) {
  var B = cfg.buffs || {}, seen = {};
  return Object.keys(B).filter(function (k) {
    var b = B[k]; if (!b.on || (b.requires && !(B[b.requires] || {}).on)) return false;
    var x = WL.buffExcl(b);
    if (x.some(function (t) { return seen[t]; })) return false;
    x.forEach(function (t) { seen[t] = 1; });
    return true;
  }).map(function (k) { return B[k]; });
};

// Consumables that are switched on; only the first active one per group counts (the UI keeps groups exclusive). [A57]
WL.activeConsumables = function (cfg) {
  var C = cfg.consumables || {}, seen = {}, prof = cfg.professions || {};
  return Object.keys(C).filter(function (k) {
    var c = C[k]; if (!c.on || seen[c.group]) return false;
    if (c.requires && !prof[c.requires]) return false;                 // e.g. explosives need Engineering (W14)
    seen[c.group] = 1; return true;
  }).map(function (k) { return Object.assign({}, C[k], { key: k }); });   // a copy: the settings stay as they were (test-round283)
};

// Round 237: a consumable that works only against a boss type (vs: Blessed Wizard Oil, Potion of Elemental Purging) — does it
// hold in this fight (fight.bossType)? Without the boss-type data (data/trinkets.js) it does not.
WL.consumableHolds = function (cfg, c) { return !c.vs || (WL.fxHolds ? WL.fxHolds(cfg, c) : false); };

// Weapon effects for a build (round 86, user: stone and oil are not exclusive in Forever): the per-build Spellstone /
// Firestone (consumable group 'stone') and a weapon oil (group 'weapon') — both count. Returns the active ones as a list
// of { name, sp, critPct, mp5, hastePct, schoolSp }; empty = nothing on the weapon.
// Round 271 (user: "can you separate spellstone and firestonne so i can freely choose? we can have the current setting be
// auto and then the 2 invidivual stones so i can swap?"): WL.stoneKey = the WL.OILS key of the stone this build carries in
// these settings — auto (buildOil): the build's own (build.oil); Major Spellstone / Major Firestone (`stone`): that one for
// every build; no stone chosen: 'none'.
WL.stoneKey = function (build, cfg) {
  var stone = WL.activeConsumables(cfg).filter(function (c) { return c.group === 'stone'; })[0];
  if (!cfg.consumables || !Object.keys(cfg.consumables).length) stone = { buildOil: true };   // configs without consumables
  var k = !stone ? 'none' : stone.stone ? stone.stone : stone.buildOil ? (build && build.oil) : 'none';
  return WL.OILS[k] ? k : 'none';
};
WL.weaponEffects = function (build, cfg) {
  var act = WL.activeConsumables(cfg), out = [], sk = WL.stoneKey(build, cfg);
  if (sk !== 'none') out.push(WL.OILS[sk]);
  var w = act.filter(function (c) { return c.group === 'weapon'; })[0];
  if (w && w.oil && WL.consumableHolds(cfg, w)) out.push({ name: w.name, sp: w.oil.sp || 0, critPct: w.oil.critPct || 0, mp5: w.oil.mp5 || 0, hastePct: 0 });   // round 237: Blessed Wizard Oil only vs Undead
  return out;
};

// Boss armor after debuffs, and the resulting physical damage reduction for a level-60 attacker (pet melee). [A54]
// Debuffs of the same `group` do not stack: only the strongest of each group counts; debuffs without a group add up.
// Groups: 'major' = Sunder Armor / Expose Armor; 'minor' = Faerie Fire / Curse of Recklessness (round 68, user: no longer
// stack in Forever).
WL.bossArmor = function (cfg) {
  var D = cfg.debuffs || {}, byGroup = {}, loose = 0;
  Object.keys(D).forEach(function (k) {
    var d = D[k]; if (!d.on || !d.armor) return;
    if (d.group) byGroup[d.group] = Math.max(byGroup[d.group] || 0, d.armor); else loose += d.armor;
  });
  var grouped = Object.keys(byGroup).reduce(function (s, g) { return s + byGroup[g]; }, 0);
  return Math.max(0, cfg.combat.bossArmor - grouped - loose);
};
WL.armorReduction = function (cfg) {
  var a = WL.bossArmor(cfg);
  return a / (a + 400 + 85 * 60);
};

// Round 211 (user: "change the quick gear setups … to Pre-BiS and Custom"; each build its own list): with cfg.gearMode
// 'preBis' every build fights in its own Pre-BiS gear (data/pre-bis-gear.js; a build without a list wears the items most
// builds wear, `_common`). Returns the settings that fight uses: the Sheet (gear) values of that gear — as the gear builder
// counts them: naked crit and crit from Intellect from these settings, two decimals — and the gear builder's items (for
// trinket and set effects). Any other gearMode: the settings as they are. The engine's entry points (computeStats,
// buildSpellTable, simulateOnce, the explanations) call it, so the page, the Web Workers and the tools all get the same.
// Round 248 (user: "add a gear preset to realistic pre-bis and custom, called Max Pre-BiS … basically the maximum power
// available right now, regardless of reputation or money constraints"): cfg.gearMode 'maxBis' does the same with the Max
// Pre-BiS lists (data/pre-bis-gear.js WL.MAX_BIS_GEAR).
// Round 334 (user: "now have a p1 bis gear preset in the sim as well and make that the default"): cfg.gearMode 'p1Bis' — the
// Phase 1 BiS lists, raid loot included (data/pre-bis-gear.js WL.P1_BIS_GEAR); the page's default gear (data/config.js).
var GEAR_KEYS = ['sp', 'shadowSp', 'fireSp', 'hitPct', 'critPct', 'hastePct', 'pierce', 'spellPen', 'int', 'spi', 'sta', 'mp5'];
WL.gearListsFor = function (mode) { return mode === 'preBis' ? WL.PRE_BIS_GEAR : mode === 'maxBis' ? WL.MAX_BIS_GEAR : mode === 'p1Bis' ? WL.P1_BIS_GEAR : null; };
// Round 334: the gear modes that put every build in its own list, in the quick setup's order.
WL.GEAR_LIST_MODES = ['p1Bis', 'preBis', 'maxBis'];
WL.isGearListMode = function (mode) { return WL.GEAR_LIST_MODES.indexOf(mode) >= 0; };
WL.cfgFor = function (build, cfg) {
  var G = cfg && WL.gearListsFor(cfg.gearMode);
  if (!G) return cfg;
  var P = G[build && build.key] || (build && build.gearOf && G[build.gearOf]) || G._common;   // round 281: a copy (editor, APL import, saved / shared code) wears the list of the build it came from (build.gearOf)
  if (!P) return cfg;
  var r2 = function (x) { return Math.round(x * 100) / 100; }, s = P.sums || {}, cb = cfg.combat, gear = {}, slots = {};
  Object.keys(cfg.gear || {}).forEach(function (k) { gear[k] = cfg.gear[k]; });
  GEAR_KEYS.forEach(function (k) { gear[k] = r2(s[k] || 0); });
  gear.critPct = r2(cb.baseCritPct + (WL.WARLOCK_BASE_60.int + (s.int || 0)) * cb.critPerInt + (s.critPct || 0));
  gear.critIncludesAll = false;
  Object.keys(P.slots).forEach(function (k) { slots[k] = { id: P.slots[k] }; });
  var c = {}; Object.keys(cfg).forEach(function (k) { c[k] = cfg[k]; });
  var ench = {}; Object.keys(P.enchants || {}).forEach(function (k) { ench[k] = JSON.parse(JSON.stringify(P.enchants[k])); });   // round 213: the Phase 1 enchants (Revelation's effect)
  c.gear = gear; c.gearBuilder = { on: true, slots: slots, enchants: ench, manual: {} }; c.gearMode = cfg.gearMode + ':applied';
  return c;
};

// Mana from Spirit per 2 s (round 332b, public log studies (Forever)) [A148]: Spirit × lowPerSpi up to lowSpi Spirit (Spirit / 4
// a second), base + perSpi × Spirit above (6.25 + Spirit / 8 a second); both 25 per 2 s at 50 Spirit. A combat config
// without spiritRegenLowSpi: base + perSpi × Spirit at any Spirit (the one-line formula of rounds 1–331).
WL.spiritRegen2s = function (cb, spi) {
  return cb.spiritRegenLowSpi > 0 && spi <= cb.spiritRegenLowSpi ? cb.spiritRegenLowPerSpi * spi : cb.spiritRegenBase + cb.spiritRegenPerSpi * spi;
};

WL.computeStats = function (build, raceKey, cfg) {
  cfg = WL.cfgFor(build, cfg);
  var race = WL.RACES[raceKey], base = WL.WARLOCK_BASE_60, gear = cfg.gear, cb = cfg.combat;
  var tv = function (k, f) { return WL.talentValue(build, k, f); };
  var oils = WL.weaponEffects(build, cfg);
  function oilStat(stat, f) { var sum = 0; oils.forEach(function (o) { sum += add(stat, o.name, o[f || stat] || 0); }); return sum; }
  var bd = [];
  function add(stat, source, value) { if (value) bd.push({ stat: stat, source: source, value: value }); return value; }
  function racial(effect) {
    var r = race.racials.filter(function (x) { return x.effect === effect; })[0];
    return r || null;
  }

  // --- Primary stats ---
  var cons = WL.activeConsumables(cfg).filter(function (c) { return c.group !== 'weapon' && c.group !== 'stone'; });
  // Round 249 (the user's pick; public evidence notes, Forever, 2026-11-23: in-game checks of the character sheet and buff
  // tooltips): of the active elixirs marked elixirStats (data/consumables.js: Elixir of the Owl, Elixir of Sages) only the
  // largest amount of each stat counts, and a raid buff with overwritesElixir (data/config.js: Arcane Intellect, Divine
  // Spirit, Power Word: Fortitude) replaces that stat of the elixirs while it is up — the elixir then adds none of it,
  // whichever is larger. Rounds 1–248: everything added up. Round 318 (user): Cerebral Cortex Compound is not marked any
  // more and always adds (rounds 249–317: Owl + Cortex = +25 Intellect, none with Arcane Intellect up).
  var elixirsOf = function (s) { return cons.filter(function (c) { return c.elixirStats && c[s] > 0; }); };
  var overwriter = function (s) { return WL.activeBuffs(cfg).filter(function (b) { return b.overwritesElixir && [].concat(b.overwritesElixir).indexOf(s) >= 0; })[0] || null; };
  // Buffs that share a `group` do not stack: of the active ones only the biggest value of a stat counts (round 118, user).
  // Round 350 [A136]: a buff that is the same as a worn item's pre-pull Use (Headmaster's Charge (party member)) says so: the
  // item's own Use then adds nothing (WL.prepullFx leaves it out).
  var worn = (WL.equippedItemFx ? WL.equippedItemFx(cfg) : []).map(function (x) { return x.id; });
  var sameNote = function (b) { return b.samePrepull != null && worn.indexOf(+b.samePrepull) >= 0 ? ' (your own ' + WL.ITEM_FX[b.samePrepull].name + ' Use does not stack with it: adds nothing)' : ''; };
  var buffStat = function (s) {
    var sum = 0, best = {}, act = WL.activeBuffs(cfg), ow = overwriter(s), gone = ow ? elixirsOf(s).map(function (c) { return c.name; }) : [];
    act.forEach(function (b) { if (b[s] && b.group && (!best[b.group] || b[s] > best[b.group][s])) best[b.group] = b; });
    act.forEach(function (b) { if (b[s] && (!b.group || best[b.group] === b)) sum += add(s, b.name + (b === ow && gone.length ? ' (replaces ' + gone.join(', ') + ')' : '') + sameNote(b), b[s]); });
    return sum;
  };
  var conStat = function (s) {
    var sum = 0, el = elixirsOf(s);
    cons.forEach(function (c) { if (c[s] && el.indexOf(c) < 0) sum += add(s, c.name, c[s]); });
    if (el.length && !overwriter(s)) {                                     // round 249: the strongest elixir alone
      var top = el.reduce(function (a, c) { return c[s] > a[s] ? c : a; });
      var rest = el.filter(function (c) { return c !== top; }).map(function (c) { return c.name; });
      sum += add(s, top.name + (rest.length ? ' (does not add to ' + rest.join(', ') + ')' : ''), top[s]);
    }
    return sum;
  };
  // Crit from consumables (round 110, user): items that share a critGroup do not stack their crit — only the highest of the
  // active ones counts (Elixir of the Owl + Elixir of Sages = 2%, not 4%). Their other stats are not affected.
  var conCrit = function () {
    var sum = 0, best = {};
    cons.forEach(function (c) { if (c.critPct && c.critGroup && (!best[c.critGroup] || c.critPct > best[c.critGroup].critPct)) best[c.critGroup] = c; });
    cons.forEach(function (c) {
      if (!c.critPct) return;
      if (!c.critGroup) { sum += add('critPct', c.name, c.critPct); return; }
      if (best[c.critGroup] !== c) return;
      var same = cons.filter(function (x) { return x !== c && x.critPct && x.critGroup === c.critGroup; }).map(function (x) { return x.name; });
      sum += add('critPct', c.name + (same.length ? ' (does not stack with ' + same.join(', ') + ')' : ''), c.critPct);
    });
    return sum;
  };
  // Round 300 (user) [A136]: a worn item's buff put up before the pull (Headmaster's Charge: +20 Intellect) — a buff like Arcane
  // Intellect (Kings, crit from Intellect, mana …); it stacks with the raid buffs and elixirs. Round 350: not with the same buff
  // from a party member (Headmaster's Charge (party member) on): WL.prepullFx then leaves the item's Use out.
  var ppFx = WL.prepullFx ? WL.prepullFx(cfg) : [];
  var ppStat = function (s) { return ppFx.reduce(function (a, p) { return a + add(s, p.name + ' (Use before the pull)', p[s]); }, 0); };
  var kingsPct = WL.activeBuffs(cfg).reduce(function (a, b) { return a + (b.statPct || 0); }, 0);
  var ex = cfg.extra || {};
  var intFlat = add('int', 'Base (L60 Warlock) [A09]', base.int) + add('int', race.name + ' offset', race.offset.int)
          + add('int', 'Gear', gear.int) + buffStat('int') + conStat('int') + ppStat('int') + add('int', 'Stat-weight test', ex.int || 0);
  var int = intFlat * (1 + kingsPct / 100);
  if (kingsPct) add('int', 'Blessing of Kings +' + kingsPct + '%', int - intFlat);
  var spiFlat = add('spi', 'Base (L60 Warlock) [A09]', base.spi) + add('spi', race.name + ' offset', race.offset.spi)
          + add('spi', 'Gear', gear.spi) + buffStat('spi') + conStat('spi') + ppStat('spi') + add('spi', 'Stat-weight test', ex.spi || 0);
  var spiPct = racial('spiritPct') ? racial('spiritPct').value : 0;
  var diPct = WL.activeBuffs(cfg).reduce(function (a, b) { return a + (b.spiPct || 0); }, 0);   // Dark Inspiration (round 166) [A104]
  var spi = spiFlat * (1 + spiPct / 100) * (1 + kingsPct / 100) * (1 + diPct / 100);       // percentage bonuses multiply [A16]
  if (spiPct) add('spi', 'The Human Spirit +' + spiPct + '%', spiFlat * spiPct / 100);
  if (kingsPct) add('spi', 'Blessing of Kings +' + kingsPct + '%', spiFlat * (1 + spiPct / 100) * kingsPct / 100);
  if (diPct) add('spi', 'Dark Inspiration +' + diPct + '%', spi - spiFlat * (1 + spiPct / 100) * (1 + kingsPct / 100));
  var staFlat = add('sta', 'Base (L60 Warlock) [A09]', base.sta) + add('sta', race.name + ' offset', race.offset.sta)
          + add('sta', 'Gear', gear.sta) + buffStat('sta') + conStat('sta') + ppStat('sta') + add('sta', 'Stat-weight test', ex.sta || 0);   // round 374
  var staPct = tv('demonicEmbrace', 'staPct');
  var sta = staFlat * (1 + staPct / 100) * (1 + kingsPct / 100);
  if (staPct) add('sta', 'Demonic Embrace +' + staPct + '%', staFlat * staPct / 100);
  if (kingsPct) add('sta', 'Blessing of Kings +' + kingsPct + '%', sta - staFlat * (1 + staPct / 100));

  // Agility: none since round 152 (user: demons crit with your spell crit only, so it does nothing; rounds 75–151 it gave
  // you a melee crit the Succubus inherited) [A95].

  // --- Pools --- [A10]
  var manaFlat = base.mana + 20 + cb.manaPerInt * (int - 20);
  // Round 303 (user; an official armory sheet, level 60 Gnome with Fel Vitality 3/3: 5,214 = 4,318 × 1.15 × 1.05): the two
  // percentages multiply [A16]. Rounds 1–302: they added up (× 1.20 = 5,182).
  var fvPct = tv('felVitality', 'manaPct'), raceMana = racial('manaPct'), raceManaPct = raceMana ? raceMana.value : 0;
  var maxMana = manaFlat * (1 + fvPct / 100) * (1 + raceManaPct / 100);
  add('maxMana', 'Base mana ' + base.mana + ' + 20 + 15 × (Int − 20) [A10]', manaFlat);
  if (fvPct) add('maxMana', 'Fel Vitality +' + fvPct + '%', manaFlat * fvPct / 100);
  if (raceManaPct) add('maxMana', raceMana.name + ' +' + raceManaPct + '%', maxMana - manaFlat * (1 + fvPct / 100));
  maxMana += conStat('maxMana');                                          // flat maximum mana from a consumable (none left since round 90: Flask of Distilled Wisdom removed)
  // Patch 2026-12-01 (round 313): 15 health per point of Stamina above 20 (was 10) [A10].
  var maxHealth = base.health + 20 + 15 * (sta - 20);
  add('maxHealth', 'Base ' + base.health + ' + 20 + 15 × (Sta − 20)', maxHealth);
  maxHealth += conStat('maxHealth');                                      // Round 359 (2026-12-15, EV-0302; Xn: "yes"): flat health (the world buff's +300) [A153]

  // --- Pet state ---
  var petActive = !!build.pet;
  var sacrificeActive = !!build.sacrifice && (!build.pet || tv('demonicPact') > 0);

  // --- Spell power ---
  var sp = add('sp', 'Gear', gear.sp) + add('sp', 'Stat-weight test', ex.sp || 0) + conStat('sp') + oilStat('sp') + buffStat('sp');   // buffStat: round 157 (Atiesh)
  // Round 209: a worn trinket's bonus that holds against this boss type / in this zone (Mark of the Champion, Briarwood Reed …) [A113]
  var trEq = WL.trinketEquipFx ? WL.trinketEquipFx(cfg) : [];
  trEq.forEach(function (q) { sp += add('sp', q.name, q.sp); });
  var dkSp = 0;   // Demonic Knowledge: "your spell damage and your Demon pet's spell damage" — the pet gets it too (round 31)
  if (petActive && tv('demonicKnowledge')) {
    dkSp = Math.round(60 * tv('demonicKnowledge', 'levelPct') / 100);
    sp += add('sp', 'Demonic Knowledge (' + tv('demonicKnowledge', 'levelPct') + '% of level 60) [A27]', dkSp);
  }
  var schoolSp = { shadow: add('shadowSp', 'Gear', gear.shadowSp || 0), fire: add('fireSp', 'Gear', gear.fireSp || 0) };
  oils.forEach(function (oil) { if (oil.schoolSp) Object.keys(oil.schoolSp).forEach(function (s) { schoolSp[s] += add(s + 'Sp', oil.name, oil.schoolSp[s]); }); });
  cons.forEach(function (c) { if (c.schoolSp) Object.keys(c.schoolSp).forEach(function (s) { schoolSp[s] += add(s + 'Sp', c.name, c.schoolSp[s]); }); });

  // --- Hit --- [A01][A02]
  var hitRaw = add('hitPct', 'Base vs L63 boss [A01]', cb.baseHitPct)
             + add('hitPct', 'Suppression', tv('suppression', 'hitPct'))
             + add('hitPct', 'Gear', gear.hitPct || 0)
             + add('hitPct', 'Stat-weight test', ex.hitPct || 0) + conStat('hitPct');
  var hitPct = Math.min(cb.maxHitPct, hitRaw);

  // --- Crit --- [A03][A04][A42]: gear.critPct is the character-sheet total (base + Int + gear).
  // Extra Int from buffs / stat-weight tests adds crit on top of that total.
  // gear.critIncludesAll (user, round 3): the sheet total already contains racials, weapon oil and crit talents
  // (Malevolence), so none of those are added again. Spell-specific talents (Fire and Brimstone, Agonizing Flames)
  // are not on the character sheet and are still added per spell in spelltable.js.
  // Round 303 (user): the sheet crit counts the Human's 110 Intellect for every race (gearNaked, cfgFor: 1.7 + 110 / 60 + gear),
  // so a race's Intellect offset (Gnome +3 … Troll −4) gives or takes its crit here; rounds 1–302 left it out. [A03]
  var intAboveSheet = int - (base.int + race.offset.int + gear.int);
  var critPct = add('critPct', gear.critIncludesAll ? 'Character sheet total incl. talents, racials, oil [A42]' : 'Character sheet (base + Int + gear) [A42]', gear.critPct || 0)
              + add('critPct', 'Extra Int ' + Math.round(intAboveSheet * 10) / 10 + ' / 60', intAboveSheet * cb.critPerInt)   // label rounded (round 110); the value is exact
              + add('critPct', 'Stat-weight test', ex.critPct || 0);
  critPct += buffStat('critPct') + conCrit();                            // e.g. Moonkin Form aura, Elixir of the Owl
  if (!gear.critIncludesAll) {
    var offInt = race.offset.int;
    critPct += add('critPct', race.name + ' Intellect ' + (offInt < 0 ? '−' : '+') + Math.abs(offInt) + ' / 60', offInt * cb.critPerInt);   // round 303
    critPct += oilStat('critPct');
    var rc = racial('critPct');                                         // Ruthless (Human) [A93]; Savage (Orc) removed 2026-10-26 [A100]
    if (rc) critPct += add('critPct', rc.name + ' [A93]', rc.value);
  }

  // --- Haste --- [A05][A08]
  var hastePct = add('hastePct', 'Gear', gear.hastePct || 0)
               + add('hastePct', 'Stat-weight test', ex.hastePct || 0)
               + oilStat('hastePct') + conStat('hastePct');
  // Round 401 (2026-12-26, the same log study, EV-0302; Xn: "yes, add the demon haste") [A152]: the part of it that is attack speed
  // too — items, enchants, flask, not the Spellstone's spell haste. Your demon casts with all of hastePct and swings with this.
  var attackHastePct = hastePct - oils.reduce(function (a, o) { return a + (o.hastePct || 0); }, 0);
  // Round 359 (2026-12-15, a public combat-log study, EV-0302; Xn: "yes") [A153]: cast speed as a factor of its own (the world
  // buff's 15%), not in hastePct: engine/sim.js multiplies your haste factor by it (as Berserking's) and your demon's cast and
  // swing speed [A152]. 1 = none.
  var speedMult = cons.reduce(function (a, c) { return c.speedPct ? a * (1 + add('speedPct', c.name, c.speedPct) / 100) : a; }, 1);
  var pierce = add('pierce', 'Gear', gear.pierce || 0) + add('pierce', 'Stat-weight test', ex.pierce || 0)
             + trEq.reduce(function (a, q) { return a + add('pierce', q.name, q.pierce || 0); }, 0);              // round 210: Rune of Perfection in its zone
  var spellPen = add('spellPen', 'Gear', gear.spellPen || 0) + add('spellPen', 'Stat-weight test', ex.spellPen || 0)
               + trEq.reduce(function (a, q) { return a + add('spellPen', q.name, q.spellPen); }, 0);                // round 155: lowers resistance down to 0 [A96]

  var mp5 = add('mp5', 'Gear', gear.mp5 || 0) + buffStat('mp5') + conStat('mp5') + oilStat('mp5') + add('mp5', 'Stat-weight test', ex.mp5 || 0)
          + trEq.reduce(function (a, q) { return a + add('mp5', q.name, q.mp5); }, 0);
  // Round 244 (Innervate scales MP5, not periodic energize ticks): the part of mp5 that comes as such ticks (buffs with tick:
  // true — Blessing of Wisdom, Mana Spring, Restorative Totems). [A55]
  var mp5Tick = WL.activeBuffs(cfg).reduce(function (a, b) { return a + (b.tick && b.mp5 ? b.mp5 : 0); }, 0);
  // Round 244 (the user's pick "Demon crit as live") [A95]: your gear's "+X% critical strike" — the sheet crit less its base and
  // your Intellect's share (in Pre-BiS gear exactly the items' and enchants' crit), what a live demon takes from you.
  var gearCritPct = Math.max(0, (gear.critPct || 0) - cb.baseCritPct - (base.int + (gear.int || 0)) * cb.critPerInt);

  // --- Static caster damage AURAS per school ("Mod Damage Done %" buffs: they multiply with each other and with the
  // talent spell modifiers [A16]). Talent spell modifiers (Shadow Mastery, Agonizing Flames, Malediction, …) are not
  // here: they add up per spell and modifier group in engine/spelltable.js (round 43, A68).
  var mult = { shadow: 1, fire: 1, all: 1 };
  function mul(school, source, pct) { if (pct) { mult[school] *= 1 + pct / 100; add(school + 'DmgPct', source, pct); } }
  // sacPct: the bonus for an item's hit that is Shadow and Fire at once (Left Tusk of Umbrinoth, engine/sim.js trHit) [A157]
  var sacPct = sacrificeActive && (build.sacrifice === 'imp' || build.sacrifice === 'succubus') ? 15 : 0;
  if (sacrificeActive && build.sacrifice === 'imp') mul('shadow', 'Demonic Sacrifice (Imp)', 15);
  if (sacrificeActive && build.sacrifice === 'succubus') mul('fire', 'Demonic Sacrifice (Succubus)', 15);
  if (petActive && build.pet === 'succubus') mul('shadow', 'Master Demonologist (Succubus)', tv('masterDemonologist', 'schoolPct'));
  if (petActive && build.pet === 'imp') mul('fire', 'Master Demonologist (Imp)', tv('masterDemonologist', 'schoolPct'));
  if (petActive) mul('all', 'Soul Link', tv('soulLink', 'dmgPct'));

  // Round 377: crit that counts only while the boss is below a share of its health (Blackthorne Boots); the fight adds it
  // (engine/sim.js lowCrit), the sheet and your demon's crit leave it out.
  var lowCrit = trEq.filter(function (q) { return q.critPct && q.belowPct; }).map(function (q) { return { name: q.name, pct: q.critPct, belowPct: q.belowPct }; });

  return {
    lowCrit: lowCrit, race: raceKey, int: int, spi: spi, sta: sta, maxMana: maxMana, maxHealth: maxHealth,
    sp: sp, dkSp: dkSp, schoolSp: schoolSp, hitPct: hitPct, hitPctUncapped: hitRaw, critPct: critPct, hastePct: hastePct, attackHastePct: attackHastePct, speedMult: speedMult, mp5: mp5, mp5Tick: mp5Tick, gearCritPct: gearCritPct, pierce: pierce, spellPen: spellPen,
    mult: mult, petActive: petActive, sacrificeActive: sacrificeActive, sacPct: sacPct, oilName: oils.length ? oils.map(function (o) { return o.name; }).join(' + ') : WL.OILS.none.name, breakdown: bd,
  };
};
