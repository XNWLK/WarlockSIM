// Event-driven fight simulation: one boss, optionally 1-2 extra targets (Bane of Havoc / multi-DoT, A60/A61).
// One call to WL.simulateOnce = one fight. WL.simulate = many fights (Monte-Carlo) averaged.
// Event order at equal timestamps: periodic ticks (0) -> cast completions (1) -> player decisions (2).
window.WL = window.WL || {};

// Round 311 (speed; the numbers are the same bit for bit): WL, Math and Infinity are parameters of this function, so the engine does not
// look them up as globals all the time (slow in the vm context the tools load the engine into).
// 2026-12-18 (speed; the same numbers bit for bit): so are Object, Array, isFinite, Float64Array and Int32Array (used in every fight).
(function (WL, Math, Infinity, Object, Array, isFinite, Float64Array, Int32Array) {
  // ---------- events and a tiny binary heap ----------
  // Round 311: every event has the same fields, so the heap reads one kind of object. inst also holds a decision's token, i the
  // number of a tick, gen the pet's / timer's generation or (dotTickX) the target, x what only a few kinds need.
  function Ev(t, o, type, key, inst, i, gen, x) { this.t = t; this.o = o; this.seq = 0; this.type = type; this.key = key; this.inst = inst; this.i = i; this.gen = gen; this.x = x; }
  function ev0(t, o, type) { return new Ev(t, o, type, null, 0, 0, 0, null); }
  function evGen(t, o, type, gen) { return new Ev(t, o, type, null, 0, 0, gen, null); }
  function Heap() { this.a = []; this.seq = 0; }
  Heap.prototype.push = function (ev) { this.pushAt(ev, this.seq++); };
  Heap.prototype.pushAt = function (ev, seq) {                            // seq: a place in the order kept for it (Wrack, patch of 2026-11-10)
    ev.seq = seq; var a = this.a, i = a.length;
    a.push(ev);
    while (i > 0) { var p = (i - 1) >> 1, q = a[p]; if (!less(ev, q)) break; a[i] = q; i = p; }
    a[i] = ev;
  };
  Heap.prototype.pop = function () {
    var a = this.a, top = a[0], last = a.pop(), n = a.length;
    if (n) {
      var i = 0;
      for (;;) {
        var l = 2 * i + 1, r = l + 1, m = i, q = last, c;
        if (l < n && less(c = a[l], q)) { m = l; q = c; }
        if (r < n && less(c = a[r], q)) { m = r; q = c; }
        if (m === i) break; a[i] = q; i = m;
      }
      a[i] = last;
    }
    return top;
  };
  function less(x, y) { var d = x.t - y.t; if (d < -1e-9) return true; if (d > 1e-9) return false; return x.o < y.o || (x.o === y.o && x.seq < y.seq); }

  var EPS = 1e-9;

  // Custom cooldown timeline (options.activesTimeline, rounds 92–93) as { slot: [sorted times ≥ 0] }. Slots: 'racial', 'pi',
  // and one per consumable key. The round 92 names are mapped: potion → the ticked potion (else the Spellblasting
  // potion), rune → Demonic Rune, sapper → Goblin Sapper, explosive → the ticked explosive (else Dense Dynamite);
  // a list under the item's own key wins. Used by the engine and the page.
  // Round 120: an entry is a second, or 'exec' (the moment the boss reaches fight.executePct) or 'doom' (the first Bane of
  // Doom explosion: for the buffs right before the cast it falls into, as with the 'doom' setting; for the other rows as
  // soon as it has exploded). WL.cdTime gives the second such an entry stands for on the page and for sorting.
  WL.cdTime = function (x, cfg, dur) {
    if (x === 'exec') return (dur || cfg.fight.duration) * (1 - cfg.fight.executePct / 100);
    if (x === 'doom') return 60;
    return x;
  };
  WL.activesTimelineOf = function (cfg) {
    var src = (cfg.options && cfg.options.activesTimeline) || {}, C = cfg.consumables || {}, out = {};
    var first = function (test, fallback) { var k = Object.keys(C).filter(function (x) { return C[x].on && test(C[x]); })[0]; return k || fallback; };
    var legacy = { potion: first(function (c) { return c.cdGroup === 'potion'; }, 'majorSpellblasting'), rune: 'demonicRune', sapper: 'goblinSapper',
                   explosive: first(function (c) { return c.explosive && c.explosive.cdGroup !== 'sapper'; }, 'denseDynamite') };
    var put = function (k, v) {
      var a = (Array.isArray(v) ? v : []).map(function (x) { return x === 'exec' || x === 'doom' ? x : Number(x); })
        .filter(function (x) { return typeof x === 'string' || (isFinite(x) && x >= 0); })
        .filter(function (x, i, arr) { return arr.indexOf(x) === i; })
        .sort(function (x, y) { return WL.cdTime(x, cfg) - WL.cdTime(y, cfg); });
      if (a.length) out[k] = a;
    };
    Object.keys(src).forEach(function (k) { if (legacy[k]) put(legacy[k], src[k]); });
    Object.keys(src).forEach(function (k) { if (!legacy[k]) put(k, src[k]); });
    return out;
  };

  // Round 311 (speed): what is the same in every fight of a run (the settings with the build's gear, its stats and spell table,
  // the worn effects with their factors, the priority's actions, the talents' factors, tables filled on first use). WL.simulate
  // makes it once and passes it on as opt.pre; a single fight makes its own. Nothing in it changes a number: each value is the
  // one the fight worked out itself before.
  function prep(build, raceKey, cfg, stats, table) {
    var SPELLS = WL.spellsFor(cfg, build), race = WL.RACES[raceKey];   // round 317: with the build's own spell ranks
    var tv = function (k, f) { return WL.talentValue(build, k, f); };
    var racialOf = function (effect) { for (var i = 0; i < race.racials.length; i++) if (race.racials[i].effect === effect) return race.racials[i]; return null; };
    var cd = racialOf('cooldown'), buffList = WL.activeBuffs(cfg), PI = buffList.filter(function (b) { return b.spellDmgPct; })[0] || null;
    var P0 = { cfg: cfg, stats: stats, table: table, spells: SPELLS, race: race, TVC: {},
      cd: cd, proc: racialOf('proc'), cmd: racialOf('petDmgPct'),
      armorRed: WL.armorReduction(cfg), buffList: buffList, PI: PI, conList: WL.activeConsumables(cfg),
      KM: 1 + WL.activeBuffs(cfg).reduce(function (a, b) { return a + (b.statPct || 0); }, 0) / 100,
      petEquip: WL.trinketEquipFx ? WL.trinketEquipFx(cfg) : [],
      NF: {}, SS: WL.SOUL_SIPHON_EFFECTS.slice(), KI: {}, XK: [null, null, {}, {}], DOTA: {}, AN: BUFFS.slice(), AX: {},
      resFast: {}, resCache: {}, petResC: {}, VP: [], VPX: {} };
    WL.NIGHTFALL_SPELLS.forEach(function (k) { P0.NF[k] = true; });
    P0.K = {
      coe: 1 + SPELLS.curseOfElements.dmgTakenPct / 100, pi: PI ? 1 + PI.spellDmgPct / 100 : 1, bf: cd ? 1 + cd.spPct / 100 : 1, bk: cd && cd.hastePct ? 1 + cd.hastePct / 100 : 1,
      isb: tv('improvedShadowBolt'), isbF: 1 + tv('improvedShadowBolt', 'debuffPct') / 100,
      snf: tv('shadowAndFlame'), snfF: 1 + tv('shadowAndFlame', 'schoolPct') / 100, snfProc: tv('shadowAndFlame', 'procPct'),
      nf: tv('nightfall'), nfProc: tv('nightfall', 'procPct'), dec: tv('decimation'), decDmg: tv('decimation', 'dmgPct'), decCast: 1 - tv('decimation', 'sfCastRedPct') / 100,
      ss: tv('soulSiphon'), ssPer: tv('soulSiphon', 'perEffectPct'), ssMax: tv('soulSiphon', 'maxPct'), amp: tv('amplifyCurse'), ampF: 1 + tv('amplifyCurse', 'boaPct') / 100,
      brand: tv('demonicBrand'), brandN: tv('demonicBrand', 'charges'), tap: WL.tapMult(cfg, build),   // round 333: + Demonheart Raiment 5; round 406: × the talent's [A150]
      unholy: 1 + tv('unholyPower', 'petDmgPct') / 100, md: 1 + tv('masterDemonologist', 'schoolPct') / 100,
      sayaad: 1 + tv('improvedSayaad', 'lashPct') / 100, imp: 1 + tv('improvedImp', 'firebolt') / 100,
      energies: tv('demonicEnergies'), energiesPct: tv('demonicEnergies', 'tapPct'),
    };
    // worn effects: u / p = its use / proc, um / pm = their boss type / zone factor, uon / pon = do they count in this fight
    var TRU = (cfg.options && cfg.options.trinketUse) || {};
    P0.TRK = (WL.equippedTrinkets ? WL.equippedTrinkets(cfg) : []).concat(WL.equippedSetFx ? WL.equippedSetFx(cfg) : []).map(function (x, i) {
      var u = x.fx.use || null, p = x.fx.proc || null, um = u ? WL.fxMult(cfg, u) : 1;
      return { slot: x.slot, id: x.id, fx: x.fx, ix: i, u: u, p: p, um: um, pm: p ? WL.fxMult(cfg, p) : 1, uon: u ? WL.fxOn(cfg, u) && (u.range == null || WL.inReach(cfg, u.range)) && !(WL.itemSummonOff && WL.itemSummonOff(cfg, u)) : true, pon: p ? WL.fxOn(cfg, p) : true,   // uon, round 342: a summon only with cfg.itemSummons on
        kind: u ? u.kind : '', pkind: p ? p.kind : '', cdk: 'tr:' + x.slot, pol: TRU[x.slot] || 'cds', aura: auraIx(P0, 'tr:' + x.slot), amt: u && u.kind === 'mana' ? u.amount * um : 0 };
    });
    // Round 332b (public log studies (Forever): two Draconic Infused Emblems roll once each for the one buff) [A149]: pix = the
    // entry whose proc state (TS[pix].procUntil) holds this proc's buff — the first worn copy of a oneBuff item, else itself.
    P0.TRK.forEach(function (x) { var o = x.p && x.p.oneBuff && P0.TRK.filter(function (y) { return y.id === x.id && y.p; })[0]; x.pix = o ? o.ix : x.ix; });
    var T = function (f) { return P0.TRK.filter(f); };
    P0.trHitL = T(function (x) { return x.kind === 'hit'; });
    P0.trIntL = T(function (x) { return x.kind === 'stats' || (x.u && x.u.int); });
    P0.trCostL = T(function (x) { return x.kind === 'costRed'; });
    P0.trSpL = T(function (x) { return x.pkind === 'sp' || x.kind === 'sp' || x.kind === 'spDecay' || x.kind === 'spStack'; });
    P0.trPierceL = T(function (x) { return x.u && x.u.pierce; });
    P0.trCritL = T(function (x) { return x.kind === 'crit'; });
    P0.trPetL = T(function (x) { return x.kind === 'petDmg'; });
    P0.trSpiL = T(function (x) { return x.kind === 'spi' || x.kind === 'stats' || x.pkind === 'spi'; });
    P0.trCastL = T(function (x) { return x.kind === 'spDecay' || x.kind === 'spStack' || x.kind === 'dmgAfter' || (x.p && !x.p.onDamage && !x.p.onManaCast); });
    P0.trManaCastL = T(function (x) { return x.p && x.p.onManaCast && x.pon; });   // round 314: Magister's / Devout 5 — every cast that costs mana
    P0.trCurseL = T(function (x) { return x.p && x.p.onCurse && x.pon; });
    P0.trAreaL = T(function (x) { return x.p && x.p.areaCastPerTarget && x.pkind === 'sp' && x.pon; });
    P0.trTargetL = T(function (x) { return x.p && x.p.perTarget && x.pon; });
    P0.trDamageL = T(function (x) { return x.p && x.p.onDamage; });
    P0.trEndCritL = T(function (x) { return x.u && x.u.endsOnCrit; });
    P0.trLowL = T(function (x) { return x.pkind === 'lowMana'; });
    P0.trRegenL = T(function (x) { return x.pkind === 'castRegen'; });
    P0.trUseL = T(function (x) { return x.u && x.kind !== 'mana'; });
    P0.trManaL = T(function (x) { return x.kind === 'mana'; });
    P0.trAplL = T(function (x) { return x.u && x.kind !== 'mana' && x.pol !== 'never' && x.uon; });
    P0.EPR = WL.equippedEnchantFx ? WL.equippedEnchantFx(cfg) : [];
    P0.IFX = (WL.equippedItemFx ? WL.equippedItemFx(cfg) : []).filter(function (x) { return x.fx.proc; });
    P0.hpRegen = WL.healthRegenTick(cfg, raceKey, stats, build);       // round 318: health regeneration ticks in combat [A83]; round 330: + Demon Armor [A141]
    // the priority (round 157: built-in actions and the build's rules)
    P0.ROT = WL.effectiveRotation(build, cfg);
    P0.ACTS = P0.ROT.map(function (k) { return WL.actionOf(k, build); });
    P0.prio = WL.prioOf(build);
    // 2026-12-18 (speed; the same numbers bit for bit): more of what each fight worked out at its start the same way in every fight
    // of a run (from the settings, the worn effects and the priority only); the fight takes it from here. Nothing in it is changed.
    var cb = cfg.combat, CL = P0.conList;
    P0.DIST = WL.fightDistance(cfg);                                    // fight.distance (DIST)
    P0.spiR = cb.fsrSeconds > 0 ? WL.spiritRegen2s(cb, stats.spi) / 2 : 0;   // SPI_REGEN when the 5-second rule is on
    P0.spPot = CL.filter(function (c) { return c.spPotion && WL.consumableHolds(cfg, c); })[0] || null;
    P0.manaItems = CL.filter(function (c) { return c.manaRestore; });
    P0.manaCds = P0.manaItems.map(function (c) { return 'cd:' + c.cdGroup; });
    P0.explosives = CL.filter(function (c) { return c.explosive && WL.inReach(cfg, WL.reachOf(c.explosive.range || 0, c.explosive.radius || 0)); });
    P0.DRG = CL.filter(function (c) { return c.guardian; })[0] || null;
    P0.REV = P0.EPR.filter(function (x) { return x.fx.proc.kind === 'crit'; })[0] || null;
    P0.TRC = P0.TRK.some(function (x) { return x.fx.proc && x.fx.proc.onCurse; });
    P0.TRA = P0.TRK.some(function (x) { return x.fx.proc && x.fx.proc.areaCastPerTarget && x.fx.proc.kind === 'sp'; });
    P0.hasFill = P0.ACTS.some(function (a) { return a && (a.filler || a.preFiller); });
    P0.auraPush = Object.keys(cfg.buffs || {}).reduce(function (a, k) { var b = cfg.buffs[k]; return a + (b.on && b.pushbackResistPct ? b.pushbackResistPct : 0); }, 0);
    P0.threatBuffs = (function () {                                     // THREAT_BUFFS
      var m = 1, best = {};
      buffList.forEach(function (b) { if (!b.threatPct) return; if (b.group) best[b.group] = Math.max(best[b.group] || 0, b.threatPct); else m *= 1 - b.threatPct / 100; });
      Object.keys(best).forEach(function (g) { m *= 1 - best[g] / 100; });
      return m;
    })();
    P0.tlSrc = cfg.options && cfg.options.activesPolicy === 'custom' ? WL.activesTimelineOf(cfg) : null;   // the custom timeline's rows
    return P0;
  }
  // Auras of the uptime table by number: the buffs first (BUFFS), then DoTs, extra targets' DoTs / debuffs and trinkets as they come.
  // Round 330: soulHarvest = Soul Harvest (Soul Harvesting) [A140]; coex = your Curse of Exhaustion on the boss, daze = Aftermath's daze
  // on the boss [A144] (all last, so the others keep their numbers).
  var BUFFS = ['coe', 'shadowTrance', 'decimation', 'isb', 'snfShadow', 'snfFire', 'brand', 'bloodFury', 'berserking', 'eureka', 'spPotion', 'powerInfusion', 'havoc', 'soulHarvest', 'coex', 'daze'], NBUFF = BUFFS.length;
  var B_COE = 0, B_TRANCE = 1, B_DEC = 2, B_ISB = 3, B_SNFS = 4, B_SNFF = 5, B_BRAND = 6, B_BF = 7, B_BK = 8, B_EUR = 9, B_POT = 10, B_PI = 11, B_HAV = 12;
  var B_SH = 13, B_COEX = 14, B_DAZE = 15;
  function newBuffs() { return { coe: -1, shadowTrance: -1, decimation: -1, isb: -1, snfShadow: -1, snfFire: -1, brand: -1, bloodFury: -1, berserking: -1, eureka: -1, spPotion: -1, powerInfusion: -1, havoc: -1, soulHarvest: -1, coex: -1, daze: -1 }; }
  function auraIx(P0, name) { var i = P0.AX[name]; if (i === undefined) { i = P0.AX[name] = P0.AN.length; P0.AN.push(name); } return i; }
  // A resist profile (WL.spellResist / WL.petResist) ready to roll: roll = throw the dice, c = the steps' added-up chances, f = their
  // factors, pct / v = their percent and its place in the vulnerable-hit counts; exp = the expected factor (the DoT check).
  function profileOf(P0, pr) {
    var d = pr.dist, n = d.length, acc = 0, o = { R: pr.R, landP: pr.landP, flat: pr.flat, roll: n > 1 || !!d[0].pct, n: n, c: [], f: [], pct: [], v: [], exp: 0 };   // R: round 358 (a binary spell's Spell Pierce hit) [A151]
    for (var i = 0; i < n; i++) {
      acc += d[i].p; o.c.push(acc); o.f.push(1 + d[i].pct / 100); o.pct.push(d[i].pct);
      var k = String(d[i].pct), v = P0.VPX[k]; if (v === undefined) { v = P0.VPX[k] = P0.VP.length; P0.VP.push(d[i].pct); }
      o.v.push(v);
    }
    o.exp = pr.landP * pr.flat * d.reduce(function (a, x) { return a + x.p * (1 + x.pct / 100); }, 0);
    return o;
  }
  // nf (round 317): a Shadow Bolt cast under Shadow Trance at the build's Nightfall rank (table entry .nf)
  function CastX(castMult, target, tl, castT, rev, nf) { this.castMult = castMult; this.target = target; this.tl = tl; this.castT = castT; this.rev = rev; this.dead = false; this.nf = !!nf; }
  var NO_CD = {};
  function upTimeOf(t, E, cd, w) { var s = 0; for (; t < E; t += cd) s += Math.min(w, E - t); return s; }   // waitLoses

  // Round 318 (user: "do all 4"; public evidence notes (Forever, 2026-09-27 … 11-25)) [A83]: health regeneration in combat —
  // { tick: s, amt: health a tick, hp5, troll } or null when nothing regenerates. A tick every combat.healthRegen.tickS (2.02 s)
  // from the pull credits HP5 × tickS / 5 (0.404 × HP5; HP5 = the worn items', WL.gearHp5); no Spirit health regeneration in
  // combat, except a Troll's 0.2 of its own out-of-combat tick (Regeneration: 1.2 × 1.517 × the Warlock's table rate, 5/39 a
  // point of Spirit up to 50 and 1/22 above).
  // Round 330 [A141]: + your Demon Armor's HP5 (WL.demonArmorOf: 15, × 1.15 / 1.30 with the build's Demonic Aegis) when
  // fight.demonArmor is on — `da` = that HP5 (0 when off); `hp5` stays the items'.
  WL.healthRegenTick = function (cfg, raceKey, stats, build) {
    var hr = cfg && cfg.combat && cfg.combat.healthRegen; if (!hr || !(hr.tickS > 0)) return null;
    var hp5 = WL.gearHp5 ? WL.gearHp5(cfg) : 0, spi = (stats && stats.spi) || 0, troll = 0;
    var dArm = WL.demonArmorOf ? WL.demonArmorOf(cfg, build) : null, da = dArm ? dArm.hp5 : 0;   // round 330 [A141]
    if (raceKey === 'troll') troll = hr.trollInCombat * hr.trollRegen * hr.spiritK * (hr.perSpi50 * Math.min(spi, 50) + hr.perSpiAbove * Math.max(spi - 50, 0));
    var amt = (hp5 + da) * hr.tickS / 5 + troll;
    return amt > 0 ? { tick: hr.tickS, amt: amt, hp5: hp5, da: da, troll: troll } : null;
  };
  WL.PET_STEP_S = 0.81;                                                  // round 406 [A26]
  WL.petStepAt = function (t) { return WL.PET_STEP_S > 0 ? Math.ceil(t / WL.PET_STEP_S - 1e-6) * WL.PET_STEP_S : t; };   // the first step at or after t
  WL.LEVEL_COPY = [1, 0.971, 0.943, 0.916];                              // round 406 [A61]: by the levels the enemy is above you
  WL.levelCopyFactor = function (cfg) { return WL.LEVEL_COPY[Math.max(0, Math.min(3, Math.round((cfg.combat.levelResist || {}).levelDiff || 0)))]; };
  WL.simulateOnce = function (build, raceKey, cfg, opt) {
    opt = opt || {};
    var P0 = opt.pre, stats, table;
    if (!P0) {
      cfg = WL.cfgFor(build, cfg);   // round 211: Pre-BiS gear per build (engine/stats.js)
      stats = opt.stats || WL.computeStats(build, raceKey, cfg);
      P0 = prep(build, raceKey, cfg, stats, opt.table || WL.buildSpellTable(build, stats, cfg));
    }
    cfg = P0.cfg; stats = P0.stats; table = P0.table;
    var K = P0.K, SPELLS = P0.spells;                                    // trainer ranks, or the AQ20 book ranks (round 42); the build's ranks (round 317)
    var isSB = WL.isShadowBolt;                                          // Shadow Bolt (only Rank 9 since round 81)
    // Independent random streams per roll type (common random numbers for stat weights):
    // changing hit only moves hit rolls, changing crit only moves crit rolls, etc.
    var seed0 = opt.seed != null ? opt.seed : Math.floor((opt.rng || WL.makeRng(cfg.fight.seed))() * 4294967296);
    var R = { hit: WL.makeRng(seed0 ^ 0x1B873593), crit: WL.makeRng(seed0 ^ 0x85EBCA6B), proc: WL.makeRng(seed0 ^ 0xC2B2AE35),
              vuln: WL.makeRng(seed0 ^ 0x27D4EB2F), pet: WL.makeRng(seed0 ^ 0x165667B1),
              jow: WL.makeRng(seed0 ^ 0x3C6EF372),                                                     // Judgement of Wisdom (own stream, round 38)
              push: WL.makeRng(seed0 ^ 0x61C88647),                                                    // damage taken / pushback (own stream, round 78)
              tank: WL.makeRng(seed0 ^ 0x5BD1E995) };                                                  // round 330: the boss's hits on the tank / Fire Shield (own stream) [A139]
    var dur = opt.duration || cfg.fight.duration, cb = cfg.combat;                                    // per-fight length [A56]
    var EXEC_PCT = cfg.fight.executePct;                                 // 2026-12-18 (speed): read once (the settings do not change in a fight)
    // Round 331 (user: "grim reach and destructive reach aren't implemented") [A146]: your distance to the boss (fight.distance,
    // yards; every enemy of the fight stands there, your demon goes to the boss). A spell is cast only when its reach (spell
    // table e.reach: range with Grim Reach / Destructive Reach, Hellfire's radius, Rain of Fire's range + radius) is at least
    // that: inRange() in canCastNow, so the priority falls through to the next action as it does for movement. 0 = off.
    var DIST = P0.DIST;                                                  // WL.fightDistance(cfg) (2026-12-18: found once a run)
    function inRange(k) {
      if (!DIST) return true;
      var e = table[k]; if (!e) return true;                             // not a spell (pet swap, trinket action)
      return (e.reach != null ? e.reach : WL.reachOf(e.range, e.radius)) >= DIST - EPS;
    }
    var TVC = P0.TVC;
    var tv = function (k, f) { var c = TVC[k] || (TVC[k] = {}), q = f || '', v = c[q]; if (v === undefined) v = c[q] = WL.talentValue(build, k, f); return v; };
    var logOn = !!opt.log, log = [];
    var H = new Heap();

    // ---------- state ----------
    var S = {
      t: 0, remaining: dur, cfg: cfg, build: build,
      mana: stats.maxMana, health: stats.maxHealth, shards: Infinity,                // soul shards never run out (round 118, user; 30 per fight before) [A25]
      busyUntil: 0, gcdReady: 0, lastRegen: 0,
      lastSpend: -Infinity, spendAt: null, innervateUntil: 0,   // 5-second rule (round 114): last mana spent, cast in progress, Innervate window
      cds: {}, dots: {}, buffs: newBuffs(), channel: null, ampUp: false,
      targetHpPct: 100,
    };
    var inst = 0, decideToken = 0, BU = S.buffs;
    S.spells = SPELLS;                                                   // round 317: the spells at the build's ranks (engine/rotation.js)
    S.table = table;                                                     // round 382: the build's own spells (a rule's cast time, engine/rotation.js ruleCast)
    S.prio = P0.prio;                                                   // round 311: the fillers / DoTs of the priority (engine/rotation.js WL.prioOf)
    var res = { bySpell: {}, lifeTaps: 0, manaFromTaps: 0, manaFromSpirit: 0, fsrOutTime: 0, manaFromSac: 0, threat: 0,
      // health (round 119): lowest point, health paid for Life Tap / lost to your own spells and items, health gained from the
      // healing setting / leeching spells / the Felhunter sacrifice, seconds a Life Tap had to wait for health
      health: { min: stats.maxHealth, tap: 0, self: 0, healed: 0, leech: 0, sac: 0, blocked: 0, regen: 0, funnel: 0 }, minMana: stats.maxMana, total: 0, oom: 0, clipped: 0, idle: 0, pushbacks: 0, pushbackTime: 0, pushResisted: 0, vulnHits: {}, petOomTime: 0, exDmg: 0 };

    function row(key) {
      return res.bySpell[key] || (res.bySpell[key] = { casts: 0, landed: 0, misses: 0, crits: 0, hits: 0, ticks: 0, tickCrits: 0, dmg: 0, castTime: 0, glances: 0, threat: 0 });
    }
    // Cheat mode (round 166, user): a ticked spell always hits / always crits. The dice are still thrown, so every other
    // roll stays where it was. Keys: spell keys, 'pet:firebolt', 'pet:lashOfPain', 'pet:melee'.
    var CH = (cfg.options && cfg.options.cheat) || {}, CHH = CH.hit || {}, CHC = CH.crit || {};
    // 2026-12-18 (speed): CHH_ON / CHC_ON = is any spell ticked at all; when not, the rolls skip the look-up (it found nothing).
    var CHH_ON = false, CHC_ON = false, chq; for (chq in CHH) { CHH_ON = true; break; } for (chq in CHC) { CHC_ON = true; break; }
    // Wrack (patch of 2026-11-10): while you channel it, the DoTs in dotSpeedSpells tick dotSpeedPct faster on the boss
    // without getting shorter. Default since round 202 (user's choice), wrackMode 'halfway': each DoT keeps its normal ticks
    // and gets an extra tick at every half-way point between two of its normal ticks that falls inside a Wrack channel.
    // Other models are kept as internal options (not on the page), in case the game turns out to work another way:
    //   'restart' - a second tick timer starts with each channel (an extra tick every tickEvery of that channel); stopping
    //               Wrack throws its progress away;
    //   'saved'   - a second tick timer that only runs while Wrack channels and keeps its progress from one channel to the
    //               next (lost when the DoT ends or is cast again);
    //   'timer'   - rounds 195-201: the DoT's own tick timer runs at double speed during Wrack and keeps that progress;
    //               with it, wrackLastTick 'partial' = a smaller last tick for the part built up when the DoT ends (rounds
    //               195-200; lost since round 201, user's call);
    //   'damage'  - check version: normal tick times, ticks during Wrack deal dotSpeedPct more;
    //   'share'   - check version of 'timer': normal tick times, each tick deals dotSpeedPct more for the share of its
    //               interval Wrack was channelling (in theory the same damage as 'timer' with wrackLastTick 'partial').
    // 'halfway' / 'restart' / 'saved' are written for dotSpeedPct 100 (one extra tick per normal interval under Wrack).
    var WMODE = (cfg.options && cfg.options.wrackMode) || 'halfway';
    var WRACK_DMG = WMODE === 'damage';
    var WRACK_SHARE = WMODE === 'share';
    var WRACK_PARTIAL = !!(cfg.options && cfg.options.wrackLastTick === 'partial');
    var WRACK_GAIN = 1 + ((SPELLS.wrack && SPELLS.wrack.dotSpeedPct) || 0) / 100;
    // Wrack cast over a running Wrack: 'replace' (default, round 206, user): like any channel cast again, the old one is cut
    // and the new one runs its own 6 ticks. Option wrackRecast 'carry' (rounds 195–205): the ticks the old one had left are
    // added to the new one.
    var WRACK_CARRY = !!(cfg.options && cfg.options.wrackRecast === 'carry');
    var WRACK_X = WRACK_GAIN > 1 ? ({ halfway: 'A', restart: 'B', saved: 'C' })[WMODE] || null : null;   // the extra-tick models
    var WRACK_FAST = {}, WRACK_XS = {};
    if (!WRACK_DMG && table.wrack && SPELLS.wrack.dotSpeedSpells) SPELLS.wrack.dotSpeedSpells.forEach(function (k) { if (WRACK_X) WRACK_XS[k] = true; else WRACK_FAST[k] = true; });
    var WRACK_ANY = Object.keys(WRACK_FAST).length > 0 || Object.keys(WRACK_XS).length > 0;
    function wrackOn() { return !!(S.channel && S.channel.key === 'wrack'); }
    function wrackRate() { return !WRACK_SHARE && wrackOn() ? WRACK_GAIN : 1; }
    // Extra-tick models (WRACK_X): queue DoT d's next extra tick while Wrack channels (strict: right after one came).
    // d.xp = seconds the second timer has built up ('saved'), d.xat = when it last moved, d.xg = its generation.
    function xSched(key, d, strict) {
      var te = SPELLS[key].tickEvery, t;
      if (WRACK_X === 'A') {
        t = d.applied + (Math.ceil((S.t - d.applied) / te - 0.5 + (strict ? 1e-6 : -1e-6)) + 0.5) * te;
        if (d.xLast != null && t <= d.xLast + 1e-6) t += te;           // round 204: a point that already ticked (Wrack restarted at that moment) ticks once
      }
      else if (WRACK_X === 'B') t = S.t + te;
      else t = S.t + te - d.xp;
      if (t < d.expires - 1e-6) H.push(new Ev(t, 0, 'wrackX', key, d.inst, 0, d.xg, null));
    }
    function missRoll(k, ti) { var x = R.hit() * 100; return !(CHH_ON && CHH[k]) && x >= binHit(k, ti, TRX ? hitNow() : stats.hitPct); }   // round 209: + trinket hit; round 358: ti, + a binary spell's Spell Pierce hit
    // Round 358 (2026-12-15, a public combat-log study, EV-0301; Xn: "yes") [A151]: a binary spell (WL.RESIST_RULES binary)
    // hits 1/6% more per point of Spell Pierce beyond the target's resistance (its R below 0, the same R its resist rolls
    // use: target ti's own Curse of the Elements, Eye of Moam), up to combat.maxHitPct. Other spells, item procs and demons:
    // none. No Spell Pierce (stats.pierce 0): R never goes below 0, nothing to do. Until 2026-12-15 Pierce changed only damage.
    function binHit(k, ti, h) {
      if (!(stats.pierce > 0)) return h;
      var rl = WL.RESIST_RULES[k]; if (!rl || !rl.binary || !SPELLS[k]) return h;
      var ex = WL.binaryPierceHit(resProf(SPELLS[k].school, ti || 0, false, k).R);
      return ex > 0 ? Math.min(cb.maxHitPct, h + ex) : h;
    }
    // Round 377: crit while the boss is below a share of its health (Blackthorne Boots: 6% below 25%); extra targets follow the
    // boss's health line [A24]. LC = null without such an item: nothing changes.
    var LC = stats.lowCrit && stats.lowCrit.length ? stats.lowCrit : null;
    function lowCrit() { var c = 0; for (var i = 0; i < LC.length; i++) if (S.targetHpPct < LC[i].belowPct) c += LC[i].pct; return c; }
    function critRoll(k, pct, ti) { var x = R.crit() * 100; return !!(CHC_ON && CHC[k]) || x < pct + (TRX ? trCrit(k, ti) : 0) + (LC ? lowCrit() : 0); }   // + trinket crit (round 166); ti > 1: an extra target (round 241)
    function L(type, spell, extra) {
      if (!logOn) return;
      var e = { t: +S.t.toFixed(3), type: type, spell: spell, mana: Math.round(S.mana) };
      // Round 383: the demon's mana is only read here (petRegen() stored it in extra small steps: with the log on, rounding could shift a Firebolt).
      if (P && P.c.spell) e.petMana = Math.round(Math.min(P.maxMana, P.mana + P.regen * (S.t - P.lastRegen)));   // mana graph (W3)
      if (P && P.hurt) e.petHp = Math.round(P.hp);                              // round 330e: the demon's health once it was hurt [A142]
      if (extra) for (var k in extra) e[k] = extra[k];
      log.push(e);
    }

    // ---------- helpers exposed to rotation conditions ----------
    S.has = function (k) { return !!table[k]; };
    S.ready = function (k) { var c = S.cds[k]; return !c || c <= S.t + EPS; };
    S.buff = function (n) { return BU[n] > S.t + EPS; };
    S.dotLeft = function (k) { var d = S.dots[k]; return d && d.expires > S.t + EPS ? d.expires - S.t : 0; };
    // Round 359 (2026-12-15, a public combat-log study, EV-0302; Xn: "yes") [A153]: × stats.speedMult, the world buff's 15% (1
    // without it), a factor of its own like Berserking's (rounds 1–358: 1 + hastePct / 100 alone).
    var HF0 = (1 + stats.hastePct / 100) * (stats.speedMult || 1), HF1 = HF0 * K.bk;   // haste factor without / with Berserking (round 311; again after a pet swap)
    S.hasteFactor = function () { return BU.berserking > S.t + EPS ? HF1 : HF0; };
    // Round 359 (2026-12-15, a public combat-log study, EV-0302; Xn: "yes") [A152]: your demon casts and swings at your speed from
    // your Berserking (10%) and the world buff (15%) — measured: Firebolt 1.98 → 1.82 s under Berserking, 2.00 → 1.74 s with the
    // world buff; swings the same. Round 401 (2026-12-26, the same study's later count; Xn: "yes, add the demon haste"): your haste too —
    // 2% on an item and the "Haste +1%" enchant made 14 Imps' casts and 6 Succubi's swings faster by as much. The cast takes all of
    // hastePct (= your own haste factor), the swing the part that is attack speed (stats.attackHastePct: not the Spellstone's).
    // A cast or the next swing is timed by the factor at the moment it is scheduled (a Berserking that starts or ends during
    // it does not change it). Rounds 1–358: fixed 2.0 s Firebolt and swing intervals. Not the Arcanite Dragonling (a guardian).
    var PF0 = (1 + stats.attackHastePct / 100) * (stats.speedMult || 1), PF1 = PF0 * K.bk;
    function petSwingSpeed() { return BU.berserking > S.t + EPS ? PF1 : PF0; }
    S.castTime = function (k) {
      var c = table[k].cast;
      if (k === 'soulFire' && BU.decimation > S.t + EPS) c *= K.decCast;   // [A23]
      if (isSB(k) && BU.shadowTrance > S.t + EPS) c = 0;                                          // [A21]
      return c / (BU.berserking > S.t + EPS ? HF1 : HF0);
    };
    S.gcd = function () { return Math.max(cb.minGcd, cb.gcd / (BU.berserking > S.t + EPS ? HF1 : HF0)); };                    // [A08]
    var CDR = P0.cd;                                                        // the racial cooldown (round 311: found once)
    var EUREKA = CDR && CDR.dmgPct ? CDR : null;                            // Gnome
    var TOG = P0.proc;                                                                                   // Undead

    // ---------- aura tracking: uptime seconds (W4) and exact intervals for the fight-#1 timeline (W5) ----------
    // State only changes at events, so between two events every buff/DoT is either on or off until its expiry.
    // Round 311: by number instead of by name (upv[n] seconds, upn the order in which they came up first — the order of the
    // results); the DoTs running are listed (DL on the boss, XD per extra target), not looked up.
    var upv = new Float64Array(64), upn = [], iv = logOn ? [] : null, AN = P0.AN, DL = [], XD = [null, null, null, null], bo = new Int32Array(NBUFF), boN = 0;
    function auraAdd(n, a, b) {
      if (n >= upv.length) { var g = new Float64Array(n * 2); g.set(upv); upv = g; }
      if (upv[n] === 0) upn.push(n);
      upv[n] += b - a;
      if (iv) { var l = iv[n] || (iv[n] = []), last = l[l.length - 1]; if (last && Math.abs(last[1] - a) < 1e-6) last[1] = b; else l.push([a, b]); }
    }
    // A buff comes up / goes away early: bo keeps the order in which they came up until they first count.
    function bset(n) { if (bo[n] === 0) bo[n] = ++boN; }
    function bdel(n) { if (upv[n] === 0) bo[n] = 0; }
    function trackAuras(prev, t) {
      var from = prev + EPS;
      if (t <= from) return;
      var n0 = upn.length, e, i;
      e = BU.coe; if (e > from) auraAdd(B_COE, prev, e < t ? e : t);
      e = BU.shadowTrance; if (e > from) auraAdd(B_TRANCE, prev, e < t ? e : t);
      e = BU.decimation; if (e > from) auraAdd(B_DEC, prev, e < t ? e : t);
      e = BU.isb; if (e > from) auraAdd(B_ISB, prev, e < t ? e : t);
      e = BU.snfShadow; if (e > from) auraAdd(B_SNFS, prev, e < t ? e : t);
      e = BU.snfFire; if (e > from) auraAdd(B_SNFF, prev, e < t ? e : t);
      e = BU.brand; if (e > from && S.brandCharges > 0) auraAdd(B_BRAND, prev, e < t ? e : t);
      e = BU.bloodFury; if (e > from) auraAdd(B_BF, prev, e < t ? e : t);
      e = BU.berserking; if (e > from) auraAdd(B_BK, prev, e < t ? e : t);
      e = BU.eureka; if (e > from) auraAdd(B_EUR, prev, e < t ? e : t);
      e = BU.spPotion; if (e > from) auraAdd(B_POT, prev, e < t ? e : t);
      e = BU.powerInfusion; if (e > from) auraAdd(B_PI, prev, e < t ? e : t);
      e = BU.havoc; if (e > from) auraAdd(B_HAV, prev, e < t ? e : t);
      e = BU.soulHarvest; if (e > from) auraAdd(B_SH, prev, e < t ? e : t);   // round 330 [A140]
      e = BU.coex; if (e > from) auraAdd(B_COEX, prev, e < t ? e : t);   // round 330 [A144]
      e = BU.daze; if (e > from) auraAdd(B_DAZE, prev, e < t ? e : t);
      if (upn.length > n0 + 1) upSort(n0);
      for (i = 0; i < DL.length; i++) { e = DL[i].expires; if (e > from) auraAdd(DL[i].aura, prev, e < t ? e : t); }
      if (NT > 1) {
        for (var tj = 2; tj <= NT; tj++) for (var dl = XD[tj].dots, j = 0; j < dl.length; j++) { e = dl[j].expires; if (e > from) auraAdd(dl[j].aura, prev, e < t ? e : t); }
        for (var tk = 2; tk <= NT; tk++) for (var bl = XD[tk].debs, q = 0; q < bl.length; q++) { e = bl[q].until; if (e > from) auraAdd(bl[q].aura, prev, e < t ? e : t); }
      }
      for (i = 0; i < TRK.length; i++) { e = TS[i].until; if (e > from) auraAdd(TRK[i].aura, prev, e < t ? e : t); }   // round 219: an on-use trinket's effect (the timeline)
      if (DG) {                                                                                   // round 332: the Arcanite Dragonling [A147]
        e = DG.until; if (e > from) auraAdd(DRG_AU[0], prev, e < t ? e : t);
        e = DG.stacks > 0 ? DG.stackUntil : -1; if (e > from) auraAdd(DRG_AU[1], prev, e < t ? e : t);
      }
    }
    function upSort(n0) { var l = upn.splice(n0).sort(function (a, b) { return bo[a] - bo[b]; }); for (var i = 0; i < l.length; i++) upn.push(l[i]); }   // buffs that first count together: in the order they came up
    function dotSet(key, d) { var o = S.dots[key]; S.dots[key] = d; if (o) DL[DL.indexOf(o)] = d; else DL.push(d); }
    function dotDel(key) { var o = S.dots[key]; if (!o) return; S.dots[key] = undefined; DL.splice(DL.indexOf(o), 1); }
    function xdotSet(ti, key, d) { var x = XD[ti], o = S.xdots[ti][key]; S.xdots[ti][key] = d; if (o) x.dots[x.dots.indexOf(o)] = d; else x.dots.push(d); }
    function xdotDel(ti, key) { var x = XD[ti], o = S.xdots[ti][key]; if (!o) return; S.xdots[ti][key] = undefined; x.dots.splice(x.dots.indexOf(o), 1); }
    function xdebSet(ti, name, until) { var x = S.xdeb[ti], o = x[name]; if (o) o.until = until; else { o = x[name] = { until: until, aura: auraIx(P0, 'deb' + ti + ':' + name) }; XD[ti].debs.push(o); } }

    // Spirit regeneration per second outside the 5-second rule: WL.spiritRegen2s per 2 s (round 332b: 6.25 + Spirit / 8 a
    // second above 50 Spirit, Spirit / 4 up to 50 [A148]), accrued continuously like MP5. combat.fsrSeconds 0 / missing = no
    // Spirit regeneration in combat (the rule of rounds 1–113).
    var FSR = cb.fsrSeconds > 0 ? cb.fsrSeconds : 0, SPI_REGEN = FSR ? P0.spiR : 0;   // P0.spiR: WL.spiritRegen2s(cb, stats.spi) / 2 (2026-12-18)
    function spiritRegen(a, b) {                           // over [a, b], with S.lastSpend fixed during it
      if (S.lastSpend === -Infinity) return;               // nothing spent yet: mana is full (the first cast's cost is booked at its start)
      // Round 117 (user): no Spirit regeneration while you channel (drains, Wrack) — the 5 s still count from the start of the
      // channel, so a Life Tap right after a 5 s Drain Life does regenerate. S.channel is set from the channel's start to its
      // end / clip, and it only changes at events, so it holds for the whole of [a, b]. [A82]
      if (S.channel) return;
      var from = Math.max(a, S.lastSpend + FSR, S.innervateUntil);
      if (SH && BU.soulHarvest > a + EPS) { shRegen(a, b, from); return; }   // round 330: under Soul Harvest (spiritRegenS splits [a, b] at its end) [A140]
      if (CREG.length && from > a) {                                // round 210: Violet Meditation, a part of it also while casting
        var cr = castRegenPct(), to = Math.min(b, from), lo = Math.max(a, S.innervateUntil);
        if (cr > 0 && to > lo) { var bc = S.mana; S.mana = Math.min(stats.maxMana, S.mana + SPI_REGEN * cr / 100 * (to - lo)); res.manaFromSpirit += S.mana - bc; }
      }
      if (b <= from) return;
      var before = S.mana; S.mana = Math.min(stats.maxMana, S.mana + SPI_REGEN * (b - from));
      res.manaFromSpirit += S.mana - before; res.fsrOutTime += b - from;
    }
    // ---------- Soul Harvesting (round 330, user: "implement the talents that haven't been implemented yet") [A140] ----------
    // With the talent and fight.soulHarvestEvery = N s (0 = off), an add dies under your Drain Soul every N s (N, 2N, …; no
    // dice). When one is due you put Drain Soul on it at your next decision (decide → harvestCast): one global cooldown and
    // Drain Soul's mana (a channel: it spends when it starts), no damage, no hit roll, no procs; not while moving. The add dies
    // as that global cooldown ends (event 'soulHarvest') → Soul Harvest for durSec (10 s; a new kill restarts the 10 s).
    // While it is up: castRegenPct (50 / 100%) of your Spirit regeneration also runs inside the 5-second rule (adds to Violet
    // Meditation, at most 100%), and all of your Spirit regeneration is raised by regenPct (50 / 100%), inside and outside the
    // rule. Only Spirit regeneration counts as "Mana regeneration": not MP5, Life Tap, Innervate's ticks, potions, runes or
    // mana procs. No Spirit regeneration while you channel, so none then either (round 117). The adds are not the extra
    // targets of fight.targets (those live the whole fight).
    var SH = tv('soulHarvesting') > 0 && cfg.fight.soulHarvestEvery > 0 && table.drainSoul && SPI_REGEN > 0
      ? { every: +cfg.fight.soulHarvestEvery, cast: tv('soulHarvesting', 'castRegenPct'), mult: 1 + tv('soulHarvesting', 'regenPct') / 100,
          dur: tv('soulHarvesting', 'durSec'), next: +cfg.fight.soulHarvestEvery } : null;
    if (SH) { res.harvestCasts = 0; res.harvests = 0; res.manaFromHarvest = 0; }   // Drain Soul casts on adds, kills, mana of the Soul Harvest part
    // Spirit regeneration over [a, b] (all of it inside Soul Harvest), from = when the 5-second rule ends (or Innervate).
    function shRegen(a, b, from) {
      var lo = Math.max(a, S.innervateUntil), to = Math.min(b, from), bc = S.mana, base = 0, full = 0;
      if (to > lo) {                                                     // inside the rule: Violet Meditation + Soul Harvest
        var vm = CREG.length ? castRegenPct() : 0, cr = Math.min(100, vm + SH.cast);
        base += SPI_REGEN * vm / 100 * (to - lo); full += SPI_REGEN * SH.mult * cr / 100 * (to - lo);
      }
      if (b > from) { base += SPI_REGEN * (b - from); full += SPI_REGEN * SH.mult * (b - from); res.fsrOutTime += b - from; }
      if (!(full > 0)) return;
      S.mana = Math.min(stats.maxMana, S.mana + full);
      var got = S.mana - bc; res.manaFromSpirit += got; res.manaFromHarvest += got * (1 - base / full);   // the Soul Harvest part
    }
    // spiritRegen over [a, b], split where Soul Harvest ends (it only starts at an event, so never inside [a, b]).
    function spiritRegenS(a, b) {
      var u = SH ? BU.soulHarvest : -1;
      if (u > a + EPS && u < b - EPS) { spiritRegen(a, u); spiritRegen(u, b); } else spiritRegen(a, b);
    }
    function harvestCast() {                                             // true = the decision is taken
      var cost = effectiveCost('drainSoul');
      if (S.mana < cost) {
        if (stats.maxMana < cost) { SH.next = Infinity; return false; }
        lifeTap(); return true;                                          // Life Tap first, the add waits
      }
      do SH.next += SH.every; while (SH.next <= S.t + EPS);              // adds that died while you were busy are not caught up
      var g = S.gcd();
      S.mana -= cost;
      if (P0.trManaCastL.length && table.drainSoul.cost > 0) trOnManaCast();   // a cast that costs mana (round 314) [A116]
      if (cost > 0) S.lastSpend = S.t;                                   // 5-second rule: a channel spends when it starts
      row('drainSoul').casts++; row('drainSoul').castTime += g; res.harvestCasts++;
      S.minManaCheck();
      if (logOn) L('cast', 'drainSoul', { castTime: 0, gcd: +g.toFixed(3), channel: +g.toFixed(3), harvest: true });
      S.busyUntil = S.t + g; S.gcdReady = S.t + g;
      H.push(ev0(S.t + g, 0, 'soulHarvest'));                            // the add dies (before the next decision)
      scheduleDecide(S.gcdReady);
      return true;
    }
    function updateTime(t) {
      trackAuras(S.t, t < dur ? t : dur);
      S.t = t; S.remaining = Math.max(0, dur - t);
      S.targetHpPct = 100 * (1 - t / dur);                                                               // [A24]
      if (RGN) regenTo(t);                                                                               // round 318: health regeneration ticks [A83]
      if (stats.mp5) { S.mana = Math.min(stats.maxMana, S.mana + stats.mp5 / 5 * (t - S.lastRegen)); }  // [A11]
      // 5-second rule (round 114, user) [A82]: Spirit regeneration runs while no mana was spent for FSR seconds. A cast-time
      // spell spends its mana when the cast completes (S.spendAt, moved by pushback); instants and channels when they start.
      // Life Tap costs no mana and does not restart the 5 s (user). Not during Innervate: its ticks already hold the full
      // regeneration. Not while a channel runs (round 117, user).
      if (SPI_REGEN > 0) {
        if (S.spendAt != null && S.spendAt <= t + EPS) {
          var mid = Math.min(t, Math.max(S.lastRegen, S.spendAt));
          spiritRegenS(S.lastRegen, mid); S.lastSpend = S.spendAt; S.spendAt = null; spiritRegenS(mid, t);   // spiritRegenS: round 330 [A140]
        } else spiritRegenS(S.lastRegen, t);
      }
      S.lastRegen = t;
    }

    // ---------- damage ----------
    // Eureka! (Gnome). Patch 2026-10-16: an 8 s buff with no charges (S.buffs.eureka = when it ends; rounds 38–148: 3
    // charges within 15 s). +10% damage and −10% mana cost for every damaging spell that FINISHES while it is up (user): a
    // cast-time spell when its cast completes (pushback can push it out), an instant when it is cast — a projectile then
    // lands with the bonus even after the buff is gone. A channel: its cost when it starts inside the buff, each tick that
    // comes while the buff is up (assumption). DoT ticks never (round 80: "Eureka! no longer benefits periodic effects").
    // [A31][A93] Its +10% MULTIPLIES with everything (round 392, combat logs: 274 of 274 Wrack ticks, 11 of 11 Immolate hits;
    // rounds 43–391 added it to the spell's talent group).
    function eurekaAt(key, t) { if (EUREKA === null) return false; var k = SPELLS[key].kind; return k !== 'utility' && k !== 'dot' && BU.eureka > t + EPS; }   // not curses, not DoTs ("non-periodic damaging abilities", live tooltip)
    function eurekaTick(key, periodic) { return EUREKA !== null && periodic && SPELLS[key].kind === 'channel' && eurekaAt(key, S.t) ? 1 + EUREKA.dmgPct / 100 : 1; }
    // When a cast of `key` started now would finish: a channel counts from its start (its cost is paid then).
    function finishesAt(key) { return S.t + (SPELLS[key].kind === 'channel' ? 0 : S.castTime(key)); }
    // Additive spell-modifier bonus applied live (Decimation, round 43): (1 + group + pct) / (1 + group).
    function addOp0(key, pct) { var g = (table[key] && table[key].op0) || 0; return (1 + g + pct / 100) / (1 + g); }
    // Decimation (Shadow Bolt, Searing Pain) and Eureka! on a direct hit: Decimation adds to the talent group, Eureka! multiplies (round 392).
    function decApplies(key) { return K.dec && (isSB(key) || key === 'searingPain'); }
    function op0Now(key, eureka) { return (decApplies(key) ? addOp0(key, K.decDmg) : 1) * (eureka ? 1 + EUREKA.dmgPct / 100 : 1); }
    function liveMult(key, periodic) {
      var s = SPELLS[key], m = eurekaTick(key, periodic);
      var now = S.t + EPS, sch = s.school;
      if (BU.coe > now) m *= K.coe;                                                                    // [A34]
      if (PI && BU.powerInfusion > now) m *= K.pi;                                                         // Power Infusion
      if (sch === 'shadow' && BU.isb > now) m *= K.isbF;                                                 // [A20]
      if (sch === 'shadow' && BU.snfShadow > now) m *= K.snfF;                                            // [A22]
      if (sch === 'fire' && BU.snfFire > now) m *= K.snfF;
      if (WRACK_DMG && periodic && S.channel && S.channel.key === 'wrack' && SPELLS.wrack.dotSpeedSpells.indexOf(key) >= 0)
        m *= WRACK_GAIN;                                                                              // [A18] check version only (wrackMode 'damage')
      if (s.drain && K.ss) {                                                                             // [A19]
        var n = 0, SS = P0.SS;
        for (var i = 0; i < SS.length; i++) if (SS[i] === 'curseOfElements' ? BU.coe > now : S.dotLeft(SS[i]) > 0) n++;
        m *= 1 + Math.min(n * K.ssPer, K.ssMax) / 100;
      }
      return m;
    }
    // Raid buffs / boss debuffs from other players. [A53][A54][A55]
    var armorRed = P0.armorRed, buffList = P0.buffList, PI = P0.PI;
    var manaBuffs = buffList.filter(function (b) { return b.tide || b.innervate; }).map(function (b) { return { b: b, left: Math.max(1, Math.round(b.count || 1)), until: 0 }; });   // round 157: count
    // ---------- health (round 119, user) [A83] ----------
    // Your health starts full. It pays for Life Tap (424 + Spirit, round 368), Hellfire's ticks on yourself, the Demonic Rune (800) and the Goblin
    // Sapper; it comes back from the healing setting (fight.healAmount every fight.healEvery s), from Drain Life, Siphon Life,
    // Death Coil and Touch of the Grave (their damage × fight.leechFactor since round 318), from the Felhunter sacrifice and
    // (round 318) from health regeneration ticks (HP5 of worn items and, round 330, Demon Armor; a Troll's in-combat share). Nothing may take you to 0: a Life Tap
    // waits for health, a rune / Sapper is not used, Hellfire is only started when the whole channel is affordable (counting
    // the heals due during it) and ends early if the next tick would kill you. Damage from the boss is not modelled.
    var HEAL = cfg.fight.healAmount > 0 && cfg.fight.healEvery > 0 ? { amt: cfg.fight.healAmount, every: cfg.fight.healEvery } : null;
    // round 368 (game data 1.60.1.71542, Xn: fix): Life Tap costs (rank value + Spirit) health — the same Spirit its mana uses
    // (gear, buffs, trinket Spirit); Improved Life Tap raises only the mana (was: a flat 424 health).
    function tapHp() { return (SPELLS.lifeTap.healthCost || 0) + stats.spi + (TRX ? trSpi() : 0); }
    // Round 318 (user: "do all 4"; public evidence notes (Forever, 2026-10-04 … 12-02)) [A83]: a leech heals its damage × the
    // factor the target sets (fight.leechFactor; a crit's heal follows the crit's damage, the heal never crits on its own).
    var LEECH_F = isFinite(cfg.fight.leechFactor) && cfg.fight.leechFactor >= 0 ? +cfg.fight.leechFactor : WL.DEFAULT_CONFIG.fight.leechFactor;
    // Round 318 [A83]: health regeneration ticks (WL.healthRegenTick) — a tick at every multiple of RGN.tick from the pull, credited
    // when time reaches it (updateTime); health only changes at events, so ticks between two events add up (capped at the maximum).
    var RGN = P0.hpRegen, rgnN = 0;
    function regenTo(t) { var n = Math.floor((Math.min(t, dur) + EPS) / RGN.tick) - rgnN; if (n > 0) { rgnN += n; gainHealth(n * RGN.amt, 'regen'); } }
    function gainHealth(amt, src) { var before = S.health; S.health = Math.min(stats.maxHealth, S.health + amt); res.health[src] += S.health - before; }
    function loseHealth(amt, src) {
      if (SHIELD && src === 'self') amt = shieldAbsorb(amt);                   // round 330e: the Voidwalker's Sacrifice shield [A142]
      S.health -= amt; res.health[src] += amt; if (S.health < res.health.min) res.health.min = S.health;
    }
    function canTap() { return S.health > tapHp(); }
    // Round 132 (user): Molten Skin and Soul Link reduce the damage you take from your own Hellfire. Molten Skin: "Reduces
    // all damage taken by 2 / 4 / 6 / 8 / 10%". Soul Link: "30% of all damage taken by the caster is taken by your … Demon
    // instead" — only while a demon is out (stats.petActive: not after Demonic Sacrifice, and a pet swap changes it). The two
    // multiply (user-confirmed). Round 330e: the demon takes its share (petLink, demon health) [A142].
    // Round 133 (user): the Demonic Rune and the Goblin Sapper are reduced the same way; Life Tap is not (a cost). [A90]
    function selfTakenMult() { return (1 - tv('moltenSkin', 'dmgTakenPct') / 100) * (stats.petActive ? 1 - tv('soulLink', 'toPetPct') / 100 : 1); }
    function selfTick(key) { var s = SPELLS[key]; return s.selfDamage ? Math.round((s.tickBase + s.tickCoef * spNow(table[key])) * selfTakenMult()) : 0; }
    function healsDue(until) {
      return (HEAL ? HEAL.amt * (Math.floor((until + EPS) / HEAL.every) - Math.floor((S.t + EPS) / HEAL.every)) : 0) +
        (RGN ? RGN.amt * (Math.floor((Math.min(until, dur) + EPS) / RGN.tick) - rgnN) : 0);   // round 318: and the regeneration ticks due
    }
    function healthOk(k) { var s = SPELLS[k]; return !s || !s.selfDamage || S.health + healsDue(S.t + s.duration) > selfTick(k) * table[k].ticks; }
    // ---------- threat (round 119, user) [A84] ----------
    // 1 damage = 1 threat, Searing Pain twice that ("a high amount of threat"; less with Demonic Brand), all of it reduced by
    // Suppression (4% per point) and by threat buffs (none left: Tranquil Air Totem until round 149, Salvation until round 184). Your pet's damage is the
    // pet's threat, not yours. Not counted: threat from healing yourself, from mana gains and from applying curses.
    // Threat buffs of one `group` do not stack (round 125, user: Blessing of Salvation / Tranquil Air Totem; none share one now).
    var THREAT_BUFFS = P0.threatBuffs;                                    // 2026-12-18: worked out in prep (the same way)
    var THREAT_ALL = (1 - tv('suppression', 'threatPct') / 100) * THREAT_BUFFS;
    function threatMult(bk) {
      var s = SPELLS[bk], m = THREAT_ALL * ((s && s.threatMult) || 1);
      if (bk === 'searingPain') m *= 1 - tv('demonicBrand', 'threatRedPct') / 100;
      return m;
    }
    function manaBuffCheck() {
      if (!manaBuffs.length || S.mana >= 0.5 * stats.maxMana) return;
      manaBuffs.forEach(function (mb) {
        if (mb.left <= 0 || S.t < mb.until - EPS) return;              // round 157: the next one when the last one is over
        mb.left--; mb.until = S.t + (mb.b.innervate ? mb.b.innervate.duration : mb.b.tide.ticks * mb.b.tide.every);
        if (mb.b.tide) for (var i = 0; i < mb.b.tide.ticks; i++) H.push(new Ev(S.t + i * mb.b.tide.every, 0, 'mana', mb.b.name, 0, 0, 0, mb.b.tide.amount));
        if (mb.b.innervate) {
          // per 2 s: mult × Spirit regeneration, and (round 244, the user's pick) mult × your MP5 less the MP5 that runs anyway —
          // periodic energize ticks (stats.mp5Tick: Blessing of Wisdom, Mana Spring) are not scaled [A55]
          var mp5Scaled = Math.max(0, (stats.mp5 || 0) - (stats.mp5Tick || 0));
          var perTick = WL.spiritRegen2s(cb, stats.spi) * mb.b.innervate.mult + mp5Scaled * 2 / 5 * (mb.b.innervate.mult - 1);
          for (var j = 1; j <= mb.b.innervate.duration / 2; j++) H.push(new Ev(S.t + j * 2, 0, 'mana', mb.b.name, 0, 0, 0, perTick));
          S.innervateUntil = S.t + mb.b.innervate.duration;                 // no Spirit regeneration on top of it (round 114)
        }
        L('buff', mb.b.name);
      });
    }
    // Consumables used during the fight: Spellblasting Potion (SP), mana potions / runes (mana). [A57]
    var conList = P0.conList;
    var spPot = P0.spPot;                                                // round 237: Elemental Purging only vs Elementals (2026-12-18: found in prep)
    var manaItems = P0.manaItems, manaCds = P0.manaCds;                  // the mana potions / runes and their cooldown keys (2026-12-18: found in prep)
    function potSp() { return spPot && BU.spPotion > S.t + EPS ? spPot.spPotion.sp : 0; }
    // When the short cooldowns are popped for the first time (round 87, user; options.activesPolicy, A77): racial
    // cooldown, Spellblasting potion, Power Infusion. Once open, each is used again whenever it is ready.
    //   'pull'    right before the first damaging spell (the rule until round 86)
    //   'doom'    when the first Bane of Doom explodes: right before the cast the explosion falls into (so live effects
    //             cover it) or the first cast after it. At the pull if this build never casts Doom, if a Bane of Agony
    //             went up instead, or if Doom will not explode before the fight ends. Round 305 (user): a cooldown that
    //             would lose more than a quarter of a use by waiting is used earlier (waitLoses).
    //   'execute' once the boss is below fight.executePct
    //   'custom'  (round 92, user) a cooldown timeline, options.activesTimeline: per slot — racial (or racial_orc /
    //             racial_troll / racial_gnome with options.activesRacialSplit, round 95), pi and one per consumable key
    //             (round 93) — the times at which you use it. A slot is held until its next placed time and used at
    //             the first chance from then on; after its last placed use it is automatic again (whenever ready / the
    //             usual mana rule / on cooldown). Slots without a placed use: as usual — buffs by the 'doom' rule.
    var ACT_POL = (cfg.options && cfg.options.activesPolicy) || 'pull', actOpen = ACT_POL === 'pull', doomSeen = false;
    var ACT_DOOM = null;                                                   // does this build ever cast Bane of Doom? (set on first use: ROT is built below)
    var ACT_TL = null;                                                     // custom timeline: slot → { t: sorted times, i: next one }
    if (ACT_POL === 'custom') {
      ACT_TL = {};
      var tlSrc = P0.tlSrc;                                              // WL.activesTimelineOf(cfg) (2026-12-18: found in prep)
      // 'exec' becomes this fight's own execute second; 'doom' stays open until the explosion is due (round 120)
      Object.keys(tlSrc).forEach(function (k) { ACT_TL[k] = { t: tlSrc[k].map(function (x) { return x === 'exec' ? WL.cdTime(x, cfg, dur) : x; }), i: 0 }; });
    }
    // 0 = hold (a placed use is still ahead) · 1 = a placed time has come: use it now · 2 = automatic (nothing placed, or
    // every placed use is done). Without a custom timeline always 2.
    var RSLOT = cfg.options && cfg.options.activesRacialSplit ? 'racial_' + raceKey : 'racial';   // racial slot: shared, or one per race (round 95)
    // gateKey: the spell about to be cast (set by popActives), so a 'doom' entry of a buff row opens right before the cast the
    // explosion falls into; rows without a cast (mana items, explosives, pet swap) open once Doom has exploded.
    var gateKey = null;
    function doomDue() {
      if (ACT_DOOM === null) ACT_DOOM = ROT.indexOf('bane') >= 0 || (build.timeline || []).some(function (e) { return e.k === 'baneOfDoom'; });
      var d = S.dots.baneOfDoom;
      if (d) doomSeen = true;
      if (!d || d.expires <= S.t + EPS) return doomSeen || !ACT_DOOM || S.dotLeft('baneOfAgony') > 0;   // exploded, or it never will
      var toBoom = d.expires - S.t;
      if (toBoom > S.remaining) return true;                                                      // will not explode in this fight
      if (!gateKey) return false;
      var sp = SPELLS[gateKey], len = sp.kind === 'channel' ? sp.duration : Math.max(S.castTime(gateKey), S.gcd());
      return toBoom <= len + EPS;
    }
    function slotDue(x) { return x === 'doom' ? doomDue() : S.t >= x - EPS; }
    function slotGate(k) { var sl = ACT_TL && ACT_TL[k]; if (!sl || sl.i >= sl.t.length) return 2; return slotDue(sl.t[sl.i]) ? 1 : 0; }
    function slotUsed(k) { var sl = ACT_TL && ACT_TL[k]; if (sl && sl.i < sl.t.length && slotDue(sl.t[sl.i])) sl.i++; }
    // Racial cooldown, Spellblasting potion and Power Infusion, right before a damaging cast.
    // Round 248 (user: "double check the amplify curse+racial+trinket timings for wrack. might be worth popping racials and
    // trinkets towards the end of an amplified agony?"): under 'doom' (and a custom timeline's unplaced rows), a build that
    // never casts Bane of Doom no longer pops them on the pull. Every DoT is dynamic (A13): a buff popped on the opening
    // DoT casts runs while almost nothing ticks yet. Instead
    //  * the first use waits for the opener: right before the first cast of a filler of the priority (Wrack, Shadow Bolt …),
    //    once the DoTs and the curse above it are up (popFill; a priority without a filler: the pull, as before);
    //  * Blood Fury and Power Infusion (15 s of spell power / damage) also wait while an Amplify Curse Bane of Agony is
    //    coming (Amplify ready, or taken by a Bane that has not landed yet) or is up with more than
    //    options.activesAmpLeft s left (17): they cover its strongest ticks (the last 8 s).
    //    Without such a Bane they follow the first rule. Berserking (haste) and Eureka! (its own rule: before a filler, round 302) are not held.
    // Wrack DS, Pre-BiS page defaults, Orc, 4000 fights each, same fights: +12.2 / +4.3 / +5.1 DPS at 60 / 120 / 180 s
    // (potion alone +3.1 / +0.9 / +0.6); with Power Infusion on +39 / +18 / +11. Berserking at the first Wrack: −4 / −3 / −2.
    var popFill = null;                                                    // the cast about to start is a filler (decide sets it); null: not known
    var ACT_AMP = cfg.options && cfg.options.activesAmpLeft != null ? +cfg.options.activesAmpLeft : 17;
    function ampHold() {                                                   // hold Blood Fury / Power Infusion for the Amplify Curse Bane?
      if (!(ACT_AMP > 0) || ACT_DOOM !== false || (ACT_POL !== 'doom' && ACT_POL !== 'custom') || !tv('amplifyCurse') || !table.baneOfAgony) return false;
      if (S.ampUp) return true;                                            // taken, its Bane of Agony has not landed yet
      var d = S.dots.baneOfAgony;
      if (d && d.expires > S.t + EPS && d.snap && d.snap.castMult > 1) return d.expires - S.t > ACT_AMP + EPS;
      return S.ready('amplifyCurse') && slotGate('amplifyCurse') !== 0 && S.remaining > SPELLS.baneOfAgony.duration;   // the next Bane of Agony takes it
    }
    function racialOk(key) {                                               // the racial by the automatic rule
      var cd = CDR;
      if (cd && cd === EUREKA && (ACT_POL === 'doom' || ACT_POL === 'custom')) return popFill !== false;   // Eureka!: before a filler, not at the Doom explosion (round 302, user)
      if (activesOk(key, cd || NO_CD)) return !(cd && cd.spPct && ampHold());  // Blood Fury: also the Amplify Curse Bane
      return !!(cd && cd.hastePct) && ACT_DOOM === false;                  // Berserking: still on the pull (the opener's GCDs gain)
    }
    // Round 316 (found when Curse of the Elements went first and every Doom moved 1.5 s later): under 'doom', the explosion
    // can fall inside the GCD of a Life Tap or a curse, where nothing is popped (only before damaging casts), and the first
    // use came after it (Fire Demo 120 s: 63.4 s vs 63.0 s). Then the cooldowns go right before that Life Tap / curse.
    function popForBoom(key) {
      if (ACT_POL !== 'doom' || ACT_TL || actOpen) return;
      var d = S.dots.baneOfDoom; if (!d || d.expires <= S.t + EPS) return;
      var toBoom = d.expires - S.t; if (toBoom > S.remaining || toBoom > S.gcd() + EPS) return;
      popFill = false; popActives(key); popFill = null;              // popFill false: not a filler (Eureka! waits for one)
    }
    function popActives(key) {
      if (TRK.length) { gateKey = key; useTrinkets(key); gateKey = null; }   // round 166: each trinket follows its own use setting
      if (!ACT_TL) { if (racialOk(key)) useRacials(key); if (spPot && activesOk(key, potUse)) useSpPotion(); if (PI && activesOk(key, PI) && !ampHold()) usePowerInfusion(); return; }
      gateKey = key;
      var g = slotGate(RSLOT);
      if (g === 1 || (g === 2 && (ACT_TL[RSLOT] || racialOk(key)))) { if (useRacials(key)) slotUsed(RSLOT); }
      if (spPot) {
        g = slotGate(spPot.key);
        if (g === 1 || (g === 2 && (ACT_TL[spPot.key] || activesOk(key, potUse)))) { if (useSpPotion()) slotUsed(spPot.key); }
      }
      g = slotGate('pi');
      if (g === 1 || (g === 2 && (ACT_TL.pi || (activesOk(key, PI || {}) && !ampHold())))) { if (usePowerInfusion()) slotUsed('pi'); }
      gateKey = null;
    }
    // Round 305 (user: "1. yes"): wait for the Doom explosion unless waiting costs that cooldown more than a quarter of a use
    // before the expected end of the fight (fight.duration, not this fight's own length; u = { cd, duration }, none: one use
    // counts as 1 s). Then its first use is right before the first filler cast, the opening DoTs up. Builds without Doom,
    // 'pull', 'execute' and placed uses of a custom timeline are not touched. [A77]
    var potUse = spPot && { cd: spPot.cd, duration: spPot.spPotion.duration };
    function activesOk(key, u) { return activesOpen(key) || waitLoses(key, u); }
    function waitLoses(key, u) {
      if (!ACT_DOOM || popFill === false) return false;                    // null: no filler in the list, or a forced cast (checked in fillCast)
      var d = S.dots.baneOfDoom, w = u.duration || 1, E = cfg.fight.duration;
      return u.cd > 0 && upTimeOf(S.t, E, u.cd, w) - upTimeOf(d && d.expires > S.t ? d.expires : S.t + SPELLS.baneOfDoom.duration, E, u.cd, w) > w / 4 + EPS && fillCast(key);
    }
    function fillCast(key) {                                               // a cast of the fight timeline (decide did not set popFill): a filler of the priority?
      return popFill !== null || !ACT_HASFILL || ACTS.some(function (a) { return a && (a.filler || a.preFiller) && a.pick(S) === key; });
    }
    function activesOpen(key) {
      if (actOpen) return true;
      if (ACT_POL === 'execute') return actOpen = S.targetHpPct < cfg.fight.executePct;
      if (ACT_DOOM === null) ACT_DOOM = ROT.indexOf('bane') >= 0 || (build.timeline || []).some(function (e) { return e.k === 'baneOfDoom'; });
      var d = S.dots.baneOfDoom;                                           // 'doom'
      if (d) doomSeen = true;
      if (!d || d.expires <= S.t + EPS) return actOpen = doomSeen || (ACT_DOOM ? S.dotLeft('baneOfAgony') > 0 : popFill !== false);   // round 248: no Doom → after the opener
      var toBoom = d.expires - S.t, sp = SPELLS[key], len = sp.kind === 'channel' ? sp.duration : Math.max(S.castTime(key), S.gcd());
      return actOpen = toBoom > S.remaining || toBoom <= len + EPS;
    }
    // Round 157: count = how many Priests give you their Power Infusion; each has its own 3 min cooldown, and the next one
    // comes when the last has run out (it does not stack with itself).
    var piCd = [];
    function usePowerInfusion() {
      if (!PI || S.buff('powerInfusion')) return false;
      var n = Math.max(1, Math.round(PI.count || 1)), i = -1;
      for (var q = 0; q < n; q++) if ((piCd[q] || 0) <= S.t + EPS) { i = q; break; }
      if (i < 0) return false;
      piCd[i] = S.t + PI.cd; S.cds.powerInfusion = Math.min.apply(null, piCd.concat(n > piCd.length ? [0] : [])); BU.powerInfusion = S.t + PI.duration; bset(B_PI);
      L('buff', PI.name);
      return true;
    }
    function useSpPotion() {
      if (!spPot || !S.ready('cd:' + spPot.cdGroup)) return false;
      S.cds['cd:' + spPot.cdGroup] = S.t + spPot.cd; BU.spPotion = S.t + spPot.spPotion.duration; bset(B_POT);
      L('consumable', spPot.name);
      return true;
    }
    // Mana potion / rune: when at least their amount of mana is missing. On a custom timeline (round 92) a placed use is
    // taken at its time as soon as any mana is missing (the gain is capped at the missing mana).
    function useManaItems() {
      for (var mi = 0; mi < manaItems.length; mi++) {
        var c = manaItems[mi], mr = c.manaRestore, amt = mr.amount || stats.maxMana * mr.pct / 100, miss = stats.maxMana - S.mana;
        var slot = c.key, g = slotGate(slot);
        if (g === 0 || !S.ready(manaCds[mi]) || (g === 1 ? miss <= EPS : miss < amt)) continue;
        if (c.healthCost) {                                                   // Demonic Rune: 800 health (round 119), less with Molten Skin / Soul Link (round 133)
          var hc = Math.round(c.healthCost * selfTakenMult());
          if (S.health <= hc) continue;
          loseHealth(hc, 'self'); petLink(hc);                               // round 330e: Soul Link's share to the demon [A142]
        }
        if (amt > miss) amt = miss;
        S.cds[manaCds[mi]] = S.t + c.cd; S.mana += amt;
        res.manaFromConsumables = (res.manaFromConsumables || 0) + amt;
        if (logOn) L('consumable', c.name, { gain: Math.round(amt) });
        slotUsed(slot);
      }
    }
    // Engineering explosives (W14, A59): thrown on cooldown; instant, 1 s item GCD (the Goblin Sapper Charge: none, round 330); fixed damage (no spell power or
    // talents), spell hit roll, crit at the character-sheet crit ×1.5, Curse of the Elements applies.
    // Round 331 [A146]: only those that reach the boss at your distance (fight.distance): the Sapper within its radius around
    // you, Dense Dynamite / Thorium Grenade within their range to the aimed spot + radius (WL.reachOf).
    var explosives = P0.explosives;                                      // the ticked ones that reach the boss (2026-12-18: found in prep)
    function useExplosive() {
      if (S.t >= dur - EPS) return false;
      for (var i = 0; i < explosives.length; i++) {
        var c = explosives[i], x = c.explosive, key = 'item:' + c.key, r = row(key), xslot = c.key;
        if (!S.ready('cd:' + x.cdGroup) || slotGate(xslot) === 0) continue;           // custom timeline: held for its placed time
        if (x.selfMax) {                                                      // Sapper: its average damage to you (round 119), less with Molten Skin / Soul Link (round 133)
          var sm = selfTakenMult();
          if (S.health <= x.selfMax * sm) continue;                           // you must survive its biggest hit
          loseHealth(Math.round((x.selfMin + x.selfMax) / 2 * sm), 'self'); petLink(Math.round((x.selfMin + x.selfMax) / 2 * sm));   // round 330e [A142]
        }
        S.cds['cd:' + x.cdGroup] = S.t + x.cd; slotUsed(xslot);
        var xg = x.noGcd ? 0 : cb.minGcd;                                    // round 330: the Sapper is off the GCD (user)
        r.casts++; r.castTime += xg;
        if (xg) { S.busyUntil = S.t; S.gcdReady = S.t + xg; }
        L('cast', key, { castTime: 0, gcd: xg });
        for (var eti = 1; eti <= NT; eti++) {                                // round 390: every enemy in it (the boss only before), each with its own rolls
          if (R.hit() * 100 >= stats.hitPct) { r.misses++; L('miss', key, eti > 1 ? { target: eti } : undefined); continue; }
          r.landed++;
          var amt = x.min + (x.max - x.min) * R.proc();
          if (eti > 1 ? S.xDebLeft(eti, 'coe') > 0 : S.buff('coe')) amt *= 1 + SPELLS.curseOfElements.dmgTakenPct / 100;
          var crit = R.crit() * 100 < cfg.gear.critPct;
          if (crit) amt *= cb.critMultiplier;
          deal(key, amt, crit, false, eti > 1 ? eti : undefined);
          L('hit', key, { dmg: Math.round(amt), crit: crit, target: eti > 1 ? eti : undefined });
        }
        if (!xg) continue;                                                   // no GCD: the decision goes on at the same moment
        scheduleDecide(S.gcdReady);
        return true;
      }
      return false;
    }
    // ---------- Arcanite Dragonling (round 332, user) [A147] ----------
    // data/consumables.js arcaniteDragonling (sources and rules in its comment). Used once a fight at the first decision (a
    // placed time on the custom timeline holds it), 1 s item global cooldown. The guardian (DG) swings, casts Flame Buffet and
    // Flame Breath at the boss on its own timers and dice (R.drg), and despawns after `duration` s. Its damage: rows
    // item:arcaniteDragonling (melee) and …:flameBuffet / …:flameBreath; not your demon's, not copied by Bane of Havoc, no
    // threat of yours (keyInfo grd). Flame Buffet's stacks on the boss (drgStacks, up to 5, 45 s from the last one) add
    // perStack × the spell's coefficient a stack to every Fire hit and tick on the boss (fbAdd), after its own amount and before
    // Curse of the Elements, resists and the crit; the Imp's Fire Demonic Brand counts it as spell power (brandProc).
    var DRG = P0.DRG, DG = null;                                         // 2026-12-18: found in prep
    var DRK = DRG ? 'item:' + DRG.key : null, FBK = DRG ? DRG.guardian.flameBuffet.perStack : 0;
    if (DRG) R.drg = WL.makeRng(seed0 ^ 0x7FEB352D);                      // its own dice: the rest of the fight keeps its rolls
    var DRG_AU = DRG ? [auraIx(P0, 'dragonling'), auraIx(P0, 'flameBuffet')] : null;   // uptime / timeline: the dragonling out, its stacks on the boss
    function drgU(a, b) { return a + (b - a) * R.drg(); }
    function fbLog(school) { var n = DRG && school === 'fire' ? drgStacks() : 0; return n ? { fbStacks: n } : null; }   // the log: stacks a Fire hit took
    function drgStacks() { return DG && DG.stacks > 0 && DG.stackUntil > S.t + EPS ? DG.stacks : 0; }
    function fbAdd(coef) { var n = drgStacks(); return n ? n * FBK * coef * (BU.coe > S.t + EPS ? K.coe : 1) : 0; }   // a Fire hit / tick on the boss
    function useDragonling() {
      if (DG || S.t >= dur - EPS || slotGate(DRG.key) === 0) return false;
      var g = DRG.guardian, xg = cb.minGcd, r = row(DRK);
      slotUsed(DRG.key);
      DG = { until: S.t + g.duration, sg: 0, casting: null, stacks: 0, stackUntil: -1,
             fbDue: S.t + drgU(g.flameBuffet.firstMin, g.flameBuffet.firstMax), brDue: S.t + drgU(g.flameBreath.firstMin, g.flameBreath.firstMax) };
      r.casts++; r.castTime += xg;
      S.busyUntil = S.t; S.gcdReady = S.t + xg;
      L('cast', DRK, { castTime: 0, gcd: xg });
      drgSwingAt(S.t + g.first);                                             // it walks in: the first swing `first` s after the use (ASSUMED)
      drgNextCast(false);
      scheduleDecide(S.gcdReady);
      return true;
    }
    function drgSwingAt(t) { if (t < DG.until - EPS) H.push(new Ev(t, 0, 'drgSwing', null, 0, 0, DG.sg, null)); }
    // The next cast: Flame Buffet first when both are due; Flame Breath right after a Flame Buffet waits `afterBuffet` s.
    function drgNextCast(afterFb) {
      var g = DRG.guardian, t = Math.min(Math.max(S.t, DG.fbDue), Math.max(S.t + (afterFb ? g.flameBreath.afterBuffet : 0), DG.brDue));
      if (t < DG.until - EPS) H.push(new Ev(t, 0, 'drgCast', null, 0, 0, 0, null));
    }
    function drgCast() {                                                     // a cast starts: its swings stop until it ends
      if (DG.casting || S.t >= DG.until - EPS) return;
      var fb = DG.fbDue <= S.t + EPS;
      if (!fb && DG.brDue > S.t + EPS) { drgNextCast(false); return; }
      var sp = fb ? DRG.guardian.flameBuffet : DRG.guardian.flameBreath;
      DG.casting = fb ? 'fb' : 'br'; DG.sg++;
      if (S.t + sp.cast <= DG.until + EPS) H.push(new Ev(S.t + sp.cast, 0, 'drgLand', null, 0, 0, 0, null));   // else it is gone before the cast ends
    }
    function drgLand() {                                                     // the cast ends: its hit, then the swing timer starts again
      var g = DRG.guardian, fb = DG.casting === 'fb', sp = fb ? g.flameBuffet : g.flameBreath, key = DRK + (fb ? ':flameBuffet' : ':flameBreath'), r = row(key);
      DG.casting = null; r.casts++;
      if (R.drg() * 100 >= cb.baseHitPct) { r.misses++; L('miss', key); }    // a level-60 creature's spell hit against the boss
      else {
        r.landed++;
        var st = drgStacks(), amt = (fb ? drgU(sp.min, sp.max) : sp.dmg) + st * FBK;   // coefficient 1: + perStack a stack, priced on the stacks before it
        if (BU.coe > S.t + EPS) amt *= K.coe;
        var pm = drgResRoll(petRes('fire', 'dragonling')); amt *= pm;       // the boss's resistance after Curse of the Elements, partial resists
        var sc = R.drg() * 100 < (g.spellCritPct || 0); if (sc) amt *= g.spellCritMult;   // 2026-12-15: its spells crit (5%, ASSUMED) for 1.5 × [A147]
        deal(key, amt, sc, false);
        if (logOn) L('hit', key, Object.assign({ dmg: Math.round(amt), fbStacks: st || undefined, crit: sc || undefined }, pm < 1 ? { resistPct: Math.round((1 - pm) * 100) } : {}));
        if (fb) { DG.stacks = Math.min(sp.maxStacks, st + 1); DG.stackUntil = S.t + sp.stackS; L('debuff', key, { stacks: DG.stacks }); }
      }
      if (fb) DG.fbDue = S.t + drgU(sp.waitMin, sp.waitMax); else DG.brDue = S.t + drgU(sp.waitMin, sp.waitMax);
      drgSwingAt(S.t + g.swing.every);
      drgNextCast(fb);
    }
    function drgSwing(gen) {                                                 // one swing: its own one-roll table, Physical, the boss's armor
      if (gen !== DG.sg || DG.casting || S.t >= DG.until - EPS) return;
      var w = DRG.guardian.swing, r = row(DRK), roll = R.drg() * 100;
      if (roll < w.missPct + w.dodgePct) { r.misses++; L('miss', DRK, { dodge: roll >= w.missPct || undefined }); }
      else {
        r.landed++;
        var amt = w.dmg * (1 - armorRed), glance = roll < w.missPct + w.dodgePct + w.glancePct,
            crit = !glance && roll < w.missPct + w.dodgePct + w.glancePct + (w.critPct || 0);   // 2026-12-15: a crit row after the glancing blows (5%, ASSUMED) [A147]
        if (glance) { amt *= w.glanceDmgPct / 100; r.glances++; }
        if (crit) amt *= w.critMult;
        deal(DRK, amt, crit, false);
        if (logOn) L('hit', DRK, { dmg: Math.round(amt), glance: glance || undefined, crit: crit || undefined });
      }
      drgSwingAt(S.t + w.every);
    }
    function drgResRoll(pr) {
      if (!pr.roll) return 1;
      var x = R.drg(), i = 0, n = pr.n - 1, c = pr.c;
      while (i < n && !(x < c[i])) i++;
      return pr.f[i];
    }
    // ---------- trinkets (round 166, user) [A105] ----------
    // The gear builder's trinkets with an effect in data/trinkets.js. Use effects follow options.trinketUse[slot]:
    // 'cds' (default) with your other cooldowns ("Pop cooldowns", custom timeline rows trinket1 / trinket2), 'ready' whenever
    // ready from the pull, 'execute' only once the boss is below the execute line, 'never'. Mana trinkets: when their amount
    // is missing. Off the global cooldown; a trinket's hit (Shard of the Fallen Star …) has no spell power, rolls your spell
    // hit and crit (×1.5) and takes Curse of the Elements. Round 241 (user: "implement everything") [A129]: a Physical hit
    // (Everlook Pathcarver) takes the boss's armor instead; onlyVs effects do nothing unless the boss is of their type.
    // Round 311: TRK (engine/sim.js prep) holds each effect with its factors, TS[x.ix] its state in this fight; the functions below
    // go through the ones they concern (P0.tr…L, in the same order).
    var TRK = P0.TRK, TS = [], CREG = P0.trRegenL;
    res.trNames = {};                                                    // round 219: timeline rows of the trinket effects
    for (var tsi = 0; tsi < TRK.length; tsi++) {
      TS.push({ until: -1, n: 0, pending: 0, procUntil: -1, icdUntil: -1, intUntil: -1 });
      if (TRK[tsi].u && TRK[tsi].u.duration) res.trNames[TRK[tsi].slot] = TRK[tsi].fx.name;
    }
    // Round 219 (user: "make the APL a global 'activate trinket'"): with "Activate trinket" in the priority, the priority uses the
    // on-use trinkets (not mana ones) instead of options.trinketUse ('never' still keeps one unused). Set once ROT is built.
    var TRK_APL = false;
    var TRD = P0.trDamageL;                                              // round 209: procs on any damage of yours (Bolt's Charged Eyeball)
    // Weapon enchant effects (round 167) [A106]: procs on your landed damaging casts; Revelation (rules of round 243 below);
    // Dismantle (round 241) [A129]: a hit like a trinket's, against Mechanical bosses only.
    var EPR = P0.EPR, eps = {};
    EPR.forEach(function (x) { eps[x.id] = { until: -1, cdUntil: -1 }; });
    var REV = P0.REV;                                                    // Revelation (2026-12-18: found in prep)
    var TRX = TRK.length > 0 || EPR.length > 0;
    // Other gear with an effect (round 235, user: Blade of Eternal Darkness) [A127]: 'ppmCast' rolls on each landed spell you
    // cast at an enemy (curses, DoT / channel casts included, once per target; never ticks), at procsPerMin × max(minCast,
    // the cast time of the cast that launched it) / 60. landCT: that cast time, set right before each landing.
    // Round 265: only items with a proc (Book of the Dead's use is in TRK, with the trinkets). [A132]
    var IFX = P0.IFX, ifs = {}, landCT = 0, landS = null;            // landS (round 387): the spell landing now, at its rank (epRoll, Insight)
    IFX.forEach(function (x) { ifs[x.id] = { icdUntil: -1 }; });
    // Round 314 (a public combat-log study: an area channel's cast landing on each enemy is priced on 1 s, Moonshadow Stave's
    // 2.7% a Hurricane roll; the Kindling Stave and Blade of Eternal Darkness notes take it): aoe = Rain of Fire's cast, on
    // the boss and on each enemy in its area, priced on WL.AREA_CAST_S (1 s, below minCast; rounds 235–313: 1.5 s).
    function itemOnLand(ti, castT, areaCast, aoe, noDmg) {                  // areaCast (round 265): an extra target of an area channel's cast
      IFX.forEach(function (x) {
        var p = x.fx.proc, st = ifs[x.id];
        if (p.dmgOnly && (aoe || noDmg)) return;                         // round 406: Spire of Hakkar, no roll on a curse or Rain of Fire's cast
        if (p.kind !== 'ppmCast' || S.t < st.icdUntil - EPS || (areaCast && !p.areaCastPerTarget)) return;
        if (p.chancePct ? p.chancePct < 100 && R.proc() * 100 >= p.chancePct   // round 390: a chance per landing (Searing Dagger: always)
          : R.proc() >= p.procsPerMin * (aoe ? WL.AREA_CAST_S : Math.max(p.minCast, castT || 0)) / 60) return;
        st.icdUntil = S.t + p.icd;
        var g = p.mana ? Math.min(p.mana, stats.maxMana - S.mana) : 0; S.mana += g; if (p.mana) res.manaFromItems = (res.manaFromItems || 0) + g;   // also when its hit is resisted (round 265: Kindling Stave has none)
        var key = 'trinket:' + x.id, r = row(key); r.casts++;                 // one row for every target (it hits target ti)
        if (R.hit() * 100 >= hitNow()) { r.misses++; L('miss', key, { mana: p.mana ? g : undefined }); return; }
        if (p.binary) {                                                    // round 277, (user: "yes add both"; public evidence notes of live-realm combat logs, Forever, 2026-11-27): a binary hit [A127]
          var bp = resProf(p.school, ti, false, p.binary);
          if (bp.landP < 1 && R.vuln() >= bp.landP) { r.misses++; r.resisted = (r.resisted || 0) + 1; L('miss', key, { resisted: true, mana: p.mana ? g : undefined }); return; }
        }
        r.landed++;
        var tk = 1;
        if (p.ticks) {                                                     // round 390: a leech — its ticks before the end, less those a running one still had
          var lk = 'l' + (ti || 0), left = st[lk] > S.t ? Math.ceil((st[lk] - S.t) / p.every - 1e-6) : 0;
          tk = Math.min(p.ticks, Math.floor((dur - S.t) / p.every + 1e-6)) - Math.min(left, Math.floor((dur - S.t) / p.every + 1e-6)); st[lk] = S.t + p.ticks * p.every;
        }
        var amt = tk * (p.min + (p.max - p.min) * R.proc()) * trMult(p);     // round 265: × boss type (Kindling Stave: ×3 against Plants)
        var coe = ti > 1 ? S.xDebLeft(ti, 'coe') > 0 : S.buff('coe');
        if (coe && COE_SCHOOLS[p.school]) amt *= 1 + SPELLS.curseOfElements.dmgTakenPct / 100;
        var crit = !p.ticks && R.crit() * 100 < itemCrit(ti); if (crit) amt *= cb.critMultiplier;
        deal(key, amt, crit, false, ti > 1 ? ti : undefined);
        L('hit', key, { dmg: Math.round(amt), crit: crit, mana: p.mana ? g : undefined });
        if (REV && p.rollsRev) revRoll(crit);                            // round 387, as in trHit [A106]
      });
    }
    // Round 209 (user) [A113]: the fight's boss type / zone multiply an effect (WL.fxMult); new kinds hit, stats, costRed,
    // dmgOver, the Intellect a trinket adds or takes (crit), procs that deal damage.
    var KM = P0.KM;                                                      // Kings on a trinket's attributes
    var COE_SCHOOLS = { shadow: 1, fire: 1, arcane: 1, frost: 1, shadowflame: 1 };                                      // the schools Curse of the Elements raises
    function trMult(o) { return WL.fxMult(cfg, o); }
    function trHitPct() { var h = 0, l = P0.trHitL; for (var i = 0; i < l.length; i++) if (trUp(l[i])) h += l[i].u.pct; return h; }
    function hitNow() { var h = trHitPct(); return h ? Math.min(cb.maxHitPct, stats.hitPctUncapped + h) : stats.hitPct; }
    function trIntNow() {                                            // Intellect from trinkets now: Golden Banana +, Mindtap −
      var n = 0, l = P0.trIntL;
      for (var i = 0; i < l.length; i++) { var x = l[i]; if (x.kind === 'stats' && trUp(x)) n += x.u.stat * x.um; if (x.u.int && TS[x.ix].intUntil > S.t + EPS) n -= x.u.int; }
      return n * KM;
    }
    function trCostRed() { var c = 0, l = P0.trCostL; for (var i = 0; i < l.length; i++) if (trUp(l[i])) c += l[i].u.amount; return c; }
    // a mana trinket's amount: x.amt (Second Wind: doubled in Mountainous areas)
    function epUp(x) { return eps[x.id].until > S.t + EPS; }
    function trUp(x) { return TS[x.ix].until > S.t + EPS; }
    function trSp(school) {                                          // school: the spell's, null = none (school-only effects do not count)
      var s = 0, l = P0.trSpL, now = S.t + EPS;
      for (var i = 0; i < l.length; i++) {
        var x = l[i], st = TS[x.ix], u = x.u;
        if (x.pkind === 'sp' && st.procUntil > now) s += x.p.sp * x.pm;   // Draconic Infused Emblem (round 209)
        if (!u || !(st.until > now)) continue;
        if (x.kind === 'sp') { if (!u.school || school === u.school) s += u.sp * x.um; }
        else if (x.kind === 'spDecay') s += Math.max(0, u.sp - u.per * st.n);
        else if (x.kind === 'spStack') s += u.per * Math.min(u.max, st.n);
      }
      for (var j = 0; j < EPR.length; j++) { var p = EPR[j].fx.proc; if (p.kind === 'sp' && epUp(EPR[j])) s += p.sp; }   // Grand Sorcerer / Arcanist (round 167)
      return s;
    }
    function trPierce() { var p = 0, l = P0.trPierceL; for (var i = 0; i < l.length; i++) if (trUp(l[i])) p += l[i].u.pierce; return p; }
    // Round 241 (user: "implement everything"): × the fight's boss type / zone (Blackhand's Breadth: doubled against Orcs and
    // Ogres); target: a debuff on your target (not on extra targets). Your demon's attacks never roll this (ti 2: they take only the crit that is yours, not a debuff on the target; petCritPct).
    function trCrit(k, ti) { var c = trIntNow() * cb.critPerInt, s = SPELLS[k], l = P0.trCritL; for (var i = 0; i < l.length; i++) { var x = l[i], u = x.u; if (trUp(x) && (!u.tree || (s && s.tree === u.tree)) && !(u.target && ti > 1)) c += u.pct * x.um; } return c; }
    // The crit chance of an item's own hit (a trinket's, a weapon's proc): your spell crit now, the temporary crit that counts for every spell
    // included (round 390; before, the sheet's crit only, although its hit roll took temporary hit).
    function itemCrit(ti) { return stats.critPct + (TRX ? trCrit(null, ti) : 0) + (LC ? lowCrit() : 0); }
    function trPet() { var m = 1, l = P0.trPetL; for (var i = 0; i < l.length; i++) if (trUp(l[i])) m *= 1 + l[i].u.pct / 100; return m; }
    function trSpi() {
      var s = 0, l = P0.trSpiL;
      for (var i = 0; i < l.length; i++) { var x = l[i]; if (x.kind === 'spi' && trUp(x)) s += x.u.spi * KM; if (x.kind === 'stats' && trUp(x)) s += x.u.stat * x.um * KM; if (x.pkind === 'spi' && TS[x.ix].procUntil > S.t + EPS) s += x.p.spi * KM; }   // round 390: × Blessing of Kings, as the attributes of 'stats'
      EPR.forEach(function (x) { var p = x.fx.proc; if (p.kind === 'spiPct' && epUp(x)) s += stats.spi * p.pct / 100; });   // Insight (round 167)
      return s;
    }
    function trHit(x, u, ti) {                                       // a trinket's own hit (ti > 1: on that extra target, round 244)
      var key = 'trinket:' + x.id, r = row(key);
      if (R.hit() * 100 >= hitNow()) { r.misses++; L('miss', key); return; }
      r.landed++;
      var amt = (u.min + (u.max - u.min) * R.proc()) * trMult(u);            // round 209: × boss type / zone
      var sc = Array.isArray(u.school) ? WL.pickSchool(u.school, R.proc()) : u.school;   // round 333: Prism of Duality — Nature or Arcane at random [A150]
      if ((ti > 1 ? S.xDebLeft(ti, 'coe') > 0 : S.buff('coe')) && COE_SCHOOLS[sc || 'fire']) amt *= 1 + SPELLS.curseOfElements.dmgTakenPct / 100;   // round 209: not on Holy / Nature
      if (u.sacBonus) amt *= 1 + stats.sacPct / 100;                      // round 402: Left Tusk of Umbrinoth — Shadow and Fire at once [A157]
      if (sc === 'physical') amt *= 1 - armorRed;                       // round 241 (user: "implement everything"): Everlook Pathcarver — the boss's armor after debuffs, as for your demon's melee [A129]
      var crit = R.crit() * 100 < itemCrit(ti); if (crit) amt *= cb.critMultiplier;
      deal(key, amt, crit, false, ti > 1 ? ti : undefined);
      if (logOn) L('hit', key, { dmg: Math.round(amt), crit: crit });
      if (REV && u.rollsRev) revRoll(crit);                             // round 387: an item's direct spell of your level rolls Revelation too [A106]
    }
    // Round 265 (public evidence notes of live-realm combat logs, Forever 70938–71139) [A132]: one swing of a summoned fighter
    // (Book of the Dead's Summoned Skeleton) — its own one-roll table (miss → dodge → glancing → hit, never a crit against a
    // level-60+ target), not your spell hit or crit; Physical, the boss's armor after debuffs; no spell power, no demon buffs,
    // no Demonic Brand, no Judgement of Wisdom. Booked on the item's row like Zarla's whelp (swings in casts).
    function trSwing(x, u) {
      var key = 'trinket:' + x.id, r = row(key), roll = R.proc() * 100;
      if (roll < u.missPct + u.dodgePct) { r.misses++; L('miss', key, { dodge: roll >= u.missPct || undefined }); return; }
      r.landed++;
      var amt = (u.min + (u.max - u.min) * R.proc()) * trMult(u) * (1 - armorRed), glance = roll < u.missPct + u.dodgePct + u.glancePct;
      if (glance) { amt *= u.glanceDmgPct / 100; r.glances++; }
      deal(key, amt, false, false);
      L('hit', key, { dmg: Math.round(amt), glance: glance || undefined });
    }
    // A proc's chance in % on a landing of spell key (round 244; WL.procChancePct, data/trinkets.js): chancePct, or ppm on the
    // cast time of the cast that launched it (landCT) [A116]
    function procChancePct(p, key) { return !p.ppm ? p.chancePct : WL.procChancePct(p, key ? SPELLS[key] : null, landCT); }
    // a proc's buff for duration s (a proc while it is up renews it); oneBuff: on the first worn copy's state (pix) [A149]
    function trBuff(x) { var st = TS[x.pix]; if (st.procUntil <= S.t + EPS) L('buff', x.fx.name); st.procUntil = S.t + x.p.duration; }
    function trOnCast(key) {                                         // each landed damaging cast (the Touch of the Grave hook)
      for (var ci = 0, cl = P0.trCastL; ci < cl.length; ci++) {
        var x = cl[ci], u = x.u, p = x.p, st = TS[x.ix];
        if (u && trUp(x) && (u.kind === 'spDecay' || u.kind === 'spStack')) { st.n++; if (u.kind === 'spStack' && st.n >= u.casts) st.until = -1; }
        if (u && u.kind === 'dmgAfter' && st.pending > 0 && --st.pending === 0) trHit(x, u);
        if (p && !p.onDamage && !(p.icd && S.t < st.icdUntil - EPS) && x.pon && !(p.noRoll && p.noRoll[key]) && R.proc() * 100 < procChancePct(p, key)) {   // round 363: noRoll (Prism of Duality: Bane of Doom)   // round 241: onlyVs (Scented Runewood Brooch: Furbolg only)
          if (p.icd) st.icdUntil = S.t + p.icd;                             // Draconic Infused Emblem: 60 s internal cooldown (user, round 209)
          if (p.kind === 'dmg') trHit(x, p);                                // Cursed Murloc Eye (round 209)
          else if (p.kind === 'mana') { var mg = Math.min(p.amount * trMult(p), stats.maxMana - S.mana); S.mana += mg; res.manaFromConsumables = (res.manaFromConsumables || 0) + mg; L('buff', x.fx.name); }   // round 210: Magister's / Devout 5
          else if (p.kind === 'lowMana') { /* checked before each decision (setLowMana) */ }
          else { trBuff(x); }
        }
      }
      if (EPR.length) EPR.forEach(function (x) {                     // weapon enchants (round 167)
        var p = x.fx.proc;
        if (p.kind === 'dmg') {                                      // round 241 (user: "implement everything"): Dismantle — vs Mechanical only, a guessed chance [A129]
          if (WL.fxOn(cfg, p) && R.proc() * 100 < (cb.dismantleChancePct != null ? cb.dismantleChancePct : p.chancePct)) trHit({ id: 'ench' + x.id, fx: x.fx }, p);
          return;
        }
        if (p.kind !== 'sp' && p.kind !== 'spiPct') return;
        epRoll(x);
      });
    }
    // A buff enchant's roll (Grand Sorcerer / Arcanist, Insight). Round 314 (a public combat-log study of Insight wearers) [A106]:
    // cd — no roll for cd s after a gain (Insight: 35%, 45 s; rounds 244–313: 5.4%, no cooldown).
    function epRoll(x) {
      var p = x.fx.proc, st = eps[x.id];
      if (p.cd && S.t < st.cdUntil - EPS) return;
      if (R.proc() * 100 < p.chancePct * (p.lowRank ? WL.spellLevelShare(landS) : 1)) {   // round 387: less or nothing on a low rank
        st.until = S.t + p.duration; if (p.cd) st.cdUntil = S.t + p.cd; L('buff', x.fx.name);
        if (p.mana) { var g = Math.min(p.mana, stats.maxMana - S.mana); S.mana += g; res.manaFromConsumables = (res.manaFromConsumables || 0) + g; }
      }
    }
    // Round 314 (a public combat-log study: Sudden Insight follows a Magister's wearer's mana-costing Counterspells and none of
    // the free casts; Vestments of the Devout 4.91% of Renews): onManaCast set procs roll on every cast of yours that costs
    // mana, when it is made — landed, missed, damaging or not (curses, Hellfire, summons, Bane of Havoc) — never on Life Tap
    // (rounds 210–313: landed damaging casts on the boss). [A116]
    function trOnManaCast() {
      for (var i = 0, l = P0.trManaCastL; i < l.length; i++) {
        var x = l[i], p = x.p;
        if (R.proc() * 100 >= p.chancePct) continue;
        var mg = Math.min(p.amount * trMult(p), stats.maxMana - S.mana); S.mana += mg; res.manaFromConsumables = (res.manaFromConsumables || 0) + mg; L('buff', x.fx.name);
      }
    }
    // Round 244: a landing on an extra target (ti > 1) rolls only the set procs that roll once per target (perTarget: Necropile
    // Raiment 3, Violet Sorcerer's Vestments 4 — a public combat-log study, Warcraft Logs, Forever); trinkets and enchants count
    // your casts on the boss only, as before. [A116]
    // Round 273 (user: "yes add curses"; a Warcraft Logs report, Forever, Stratholme, one Warlock wearer: Curse of the Elements procced it 8 ms after its cast) [A113]: a proc with onCurse also rolls on a
    // landed curse that deals no damage (Curse of the Elements, on any target; Bane of Havoc's cast): its tooltip says "on harmful
    // spellcast". Buff procs (kind 'sp') and, since round 318, hits (kind 'dmg': Scented Runewood Brooch, on target ti) use it.
    function trOnCurse(key, ti) {
      P0.trCurseL.forEach(function (x) {
        var p = x.p, st = TS[x.ix];
        if (R.proc() * 100 >= procChancePct(p, key)) return;
        if (p.kind === 'dmg') { trHit(x, p, ti); return; }               // round 318 (public evidence notes (Forever, 2026-12-02): a debuff applied rolls the Brooch)
        trBuff(x);
      });
    }
    var TRC = P0.TRC;                                                    // a proc that rolls on curses (2026-12-18: found in prep)
    // round 277 (user: "yes add both"; public evidence notes of live-realm combat logs, Forever, 2026-11-27): a buff proc with areaCastPerTarget rolls once for each enemy in an area cast's
    // area (Rain of Fire; the boss's roll is the usual trOnCast) — Draconic Infused Emblem: 1 − 0.92ⁿ a cast.
    function trOnAreaCast(key) {
      P0.trAreaL.forEach(function (x) {
        var p = x.p, st = TS[x.ix];
        if (R.proc() * 100 >= procChancePct(p, key)) return;
        trBuff(x);
      });
    }
    var TRA = P0.TRA;                                                    // 2026-12-18: found in prep
    // Round 314 (a public combat-log study: Draconic Infused Emblem 7.99% on each landed harmful spell hit, every Warlock spell
    // once where it lands, by its hit or its debuff) [A113]: the Emblem (perTarget, kind 'sp') rolls here too; Insight (an
    // enchant with a cd) rolls on a cast at an extra target as on one at the boss — one roll per cast. [A106]
    function trOnLandX(ti, key) {
      P0.trTargetL.forEach(function (x) {
        var p = x.p, st = TS[x.ix];
        if (p.noRoll && p.noRoll[key]) return;                             // round 363: Prism of Duality never rolls on Bane of Doom
        if (R.proc() * 100 >= procChancePct(p, key)) return;
        if (p.kind === 'dmg') trHit(x, p, ti);
        else if (p.kind === 'castRegen' || p.kind === 'sp') { trBuff(x); }
      });
      for (var ei = 0; ei < EPR.length; ei++) if (EPR[ei].fx.proc.cd) epRoll(EPR[ei]);
    }
    // Round 390: Rain of Fire's cast on an extra enemy in its area rolls the damage procs that roll once per enemy (Prism of Duality, Scented
    // Runewood Brooch, Left Tusk of Umbrinoth, Necropile Raiment 3); before, on the boss only. Violet Sorcerer's (4): its 8.6% is per cast. [A116]
    function trOnAreaHits(key, ti) {
      for (var i = 0, l = P0.trTargetL; i < l.length; i++) {
        var x = l[i], p = x.p; if (p.kind !== 'dmg' || (p.noRoll && p.noRoll[key])) continue;
        if (p.icd && S.t < TS[x.ix].icdUntil - EPS) continue;               // Prism's 100 ms: one proc per cast
        if (R.proc() * 100 < procChancePct(p, key)) { if (p.icd) TS[x.ix].icdUntil = S.t + p.icd; trHit(x, p, ti); }
      }
    }
    function trOnDamage() {                                          // round 209: Bolt's Charged Eyeball — 15% per damage event, 3 s cooldown
      TRD.forEach(function (x) {
        var p = x.p, st = TS[x.ix];
        if (S.t < st.icdUntil - EPS || R.proc() * 100 >= p.chancePct) return;
        st.icdUntil = S.t + p.icd;
        if (R.proc() * 100 < (p.selfPct || 0)) { loseHealth(p.min + (p.max - p.min) * R.proc(), 'self'); L('buff', x.fx.name + ' (hits you)'); }
        else trHit(x, p);
      });
    }
    // Revelation (round 167; rules of round 243, the user's choices, from a public log study of Warcraft Logs reports,
    // Forever 1.60.1.70862–70959; channels and area ticks changed in round 250) [A106]: + pct % crit for 15 s (a new
    // trigger while it is up resets the 15 s). Round 387 (the same study): the chance × the share of the spell's level
    // (WL.spellLevelShare: Rank 2 Shadow Bolt never rolls), and an item's direct spell of about your level rolls it too (rollsRev).
    //  * Trigger: a landed direct hit that does not crit (any target), and each Hellfire / Rain of Fire tick whose first
    //    landed hit does not crit (once per tick since round 250, the first landing deciding since round 253, below), rolls 11% × (1 − 2 × crit) (WL.revelationChancePct;
    //    crit = your sheet crit, as since round 167). Never: DoT ticks, drain / Wrack ticks, your demon, other trinket and item hits.
    //  * Spent at the cast: a direct spell (or Immolate's direct part) cast while it is up takes it when the cast completes
    //    (instants: when cast) and crits when it lands, even after travel time — or not at all if it misses. Nothing else
    //    can use it meanwhile. DoTs, curses and Life Tap neither use nor spend it.
    //  * Round 250 (a live hotfix, the user, 2026-11-24: "ok so revelation was just hotfixed. it is now consumes on aoe
    //    ticks like hellfire. previously it would make the entire channel crit. it also now doesn't have a chance to
    //    trigger off of each individual hit from the aoe's but rather 1 chance per tick"; then for Drain Life / Wrack the
    //    user's pick "First tick only": "Like Hellfire now: the first tick crits and uses up the charge; the other ticks
    //    don't crit"):
    //    - Channels: a channel tick (Hellfire, Rain of Fire, Drain Life, Drain Soul, Wrack) that comes while it is up takes
    //      it and spends it (revTick): that one tick crits, the rest of the channel does not unless a new trigger comes.
    //      No channel holds it any more (rounds 243–249: every tick crit until the channel ended). ASSUMED: an area tick
    //      that takes it crits on every target it hits — it is one tick event.
    //    - An area tick rolls the trigger chance once (not once per target), after all its targets, when its first landed
    //      hit did not crit (round 253; rounds 250–252: when any landed hit did not crit — the old rule is kept in docs/07_MECHANICS_HISTORY.md). A
    //      tick that took it crits on every target, so it never rolls; a charge rolled by a tick is not used by that same
    //      tick (aoeTick).
    var rv = REV ? eps[REV.id] : null;
    function revUp() { return rv.until > S.t + EPS; }                // is it up now
    function revRoll(crit, s) {                                      // a landed direct hit / an area tick of spell s; round 387: less or nothing on a low rank (WL.spellLevelShare)
      if (crit || R.proc() * 100 >= WL.revelationChancePct(cb, stats.critPct) * WL.spellLevelShare(s)) return;
      rv.until = S.t + REV.fx.proc.duration; L('buff', REV.fx.name);
    }
    function revTake(key) {                                          // the cast of `key` completes now: does it use (and spend) it?
      if (!REV) return false;
      var k = SPELLS[key].kind;
      if ((k !== 'direct' && k !== 'hybrid') || !revUp()) return false;
      rv.until = -1; L('used', REV.fx.name, { for: key });
      return true;
    }
    function revTick(key) {                                          // round 250: a channel tick now: + pct and spent, while it is up
      if (!REV || !revUp()) return 0;
      rv.until = -1; L('used', REV.fx.name, { for: key });
      return REV.fx.proc.pct;
    }
    function trCritDone() { for (var i = 0, l = P0.trEndCritL; i < l.length; i++) if (trUp(l[i])) TS[l[i].ix].until = -1; }   // Weakness Analyzer
    function trHitAll(x, u) { trHit(x, u); if (u.aoe) for (var ai = 2; ai <= NT; ai++) trHit(x, u, ai); }   // round 390: an area effect hits every enemy of the fight (the boss only before)
    function trUse(x) {
      var u = x.u, st = TS[x.ix];
      if (!u || !S.ready(x.cdk) || S.t >= dur - EPS || !x.uon) return false;   // round 241: an onlyVs effect is not used where it does nothing
      S.cds[x.cdk] = S.t + u.cd;
      if (u.duration) { st.until = S.t + u.duration * (u.durZones ? trMult({ zones: u.durZones }) : 1); st.n = 0; }   // Golden Banana: longer in Forest areas
      L('trinket', x.fx.name);
      var r = row('trinket:' + x.id);
      if (u.kind === 'dmg') { r.casts++; trHitAll(x, u); }
      // round 209: Cannonball Runner; round 258: `first` = when the first shot lands (default `every`), then one every `every` s
      if (u.kind === 'dmgOver') { r.casts++; var f0 = u.first != null ? u.first : u.every; for (var si = 0; si < u.shots; si++) H.push(new Ev(S.t + f0 + si * u.every, 0, 'trShot', null, 0, x.ix, 0, null)); }
      // Round 265: Book of the Dead — a fighter that swings from `first` s after the use, every `every` s while it lasts [A132]
      if (u.kind === 'melee') { r.casts++; for (var mt = u.first; mt < u.duration - EPS; mt += u.every) H.push(new Ev(S.t + mt, 0, 'trSwing', null, 0, x.ix, 0, null)); }
      if (u.kind === 'dmgAfter') {
        r.casts++; st.pending = u.casts;
        if (u.castsZones) { var cn = u.casts * trMult({ zones: u.castsZones }); if (cn !== u.casts) st.pending = Math.floor(cn) + (R.proc() < cn % 1 ? 1 : 0); }   // round 209: Everlook Delivery Bot in Snowy areas: 3 or 4
      }
      if (u.int) st.intUntil = S.t + u.intDuration;                  // Mindtap Talisman: − Intellect for 2 min (round 209)
      if (u.kind === 'mana') { var miss = stats.maxMana - S.mana, amt = Math.min(x.amt, miss); S.mana += amt; res.manaFromConsumables = (res.manaFromConsumables || 0) + amt; }
      return true;
    }
    function trWhen(x, key) {                                        // may this trinket be used now (right before a damaging cast)?
      var pol = x.pol;
      if (pol === 'never') return false;
      if (pol === 'ready') return true;
      if (pol === 'execute') return S.targetHpPct < cfg.fight.executePct;
      if (!ACT_TL) return activesOk(key, x.fx.use);
      var g = slotGate(x.slot); return g === 1 || (g === 2 && (!!ACT_TL[x.slot] || activesOk(key, x.fx.use)));
    }
    // Round 210: Rotmender's Raiment 4 — below belowPct % mana, + amount (× zone), once per cd. [A116]
    function setLowMana() {
      for (var i = 0, l = P0.trLowL; i < l.length; i++) {
        var x = l[i], p = x.p, st = TS[x.ix]; if (S.t < st.icdUntil - EPS || S.mana >= stats.maxMana * p.belowPct / 100) continue;
        st.icdUntil = S.t + p.cd; var g = Math.min(p.amount * x.pm, stats.maxMana - S.mana); S.mana += g; res.manaFromConsumables = (res.manaFromConsumables || 0) + g; L('buff', x.fx.name);
      }
    }
    // Round 210: Violet Sorcerer's Vestments 4 — the part of Spirit regeneration that goes on while casting (0 = none).
    function castRegenPct() { var c = 0; for (var i = 0; i < CREG.length; i++) if (TS[CREG[i].ix].procUntil > S.t + EPS) c += CREG[i].p.pct * CREG[i].pm; return Math.min(100, c); }
    function useTrinkets(key) { if (TRK_APL) return; for (var i = 0, l = P0.trUseL; i < l.length; i++) if (trWhen(l[i], key) && trUse(l[i])) slotUsed(l[i].slot); }
    // Round 219: "Activate trinket" — every on-use trinket that is ready (off the global cooldown).
    var TAL = P0.trAplL;                                             // a use effect, not a mana one, not 'never', and it counts in this fight
    function trAplOk(x) { return S.ready(x.cdk) && S.t < dur - EPS; }
    S.trinketReady = function () { for (var i = 0; i < TAL.length; i++) if (trAplOk(TAL[i])) return true; return false; };
    function useTrinketsApl() { for (var i = 0; i < TAL.length; i++) if (trAplOk(TAL[i])) trUse(TAL[i]); }
    function useManaTrinkets() {
      for (var i = 0, l = P0.trManaL; i < l.length; i++) {
        var x = l[i]; if (x.pol === 'never') continue;
        if (stats.maxMana - S.mana >= x.amt && trUse(x)) slotUsed(x.slot);
      }
    }
    // Your spell power right now for this spell: sheet + school + Spellblasting potion, × Blood Fury. [A32]
    // Round 96 (user: in Forever every DoT is dynamic, unlike Classic): periodic ticks — DoTs incl. the Bane of Doom explosion,
    // and channels — read it when the tick lands, like a direct hit does when it is cast; nothing is kept from the cast. [A13]
    function spNow(e) { return (e.sp + potSp() + (TRX ? trSp(e.school) : 0)) * (BU.bloodFury > S.t + EPS ? K.bf : 1); }   // + trinkets (round 166)

    // Resistance / Spell Pierce roll for one Warlock damage event. [A43][A44]
    var resCache = P0.resCache, resFast = P0.resFast, VP = P0.VP, vh = [], vhn = [], lastVulnPct = 0;                 // vulnerable (+) / partially resisted (−) step of the last roll (log marker)
    // `ti` > 1 = an extra target: its own Curse of the Elements counts (round 39; the boss's CoE does not carry over).
    // Round 239 [A128]: each spell's own rule (WL.RESIST_RULES: binary / hit / tick; engine/resist.js WL.spellResist).
    // Round 311: profiles ready to roll (profileOf), found by spell / curse / periodic without Eye of Moam.
    function resProf(school, ti, periodic, sk) {
      var tp = P0.trPierceL.length ? trPierce() : 0;                    // Eye of Moam (round 166): −100 resistances while up
      var on = ti > 1 ? S.xDebLeft(ti, 'coe') > 0 : BU.coe > S.t + EPS;
      if (tp || SPELLS[sk] === undefined) return resProfOf(school, on, periodic, sk, tp);
      var fl = resFast[sk] || (resFast[sk] = [null, null, null, null]), fi = (on ? 1 : 0) + (periodic ? 2 : 0);
      return fl[fi] || (fl[fi] = resProfOf(school, on, periodic, sk, 0));
    }
    function resProfOf(school, coe, periodic, sk, tp) {
      var rl = WL.RESIST_RULES[sk], g = rl ? (rl.binary ? 'b' + (rl.noBonus ? 'n' : '') : (rl.noBonus ? 'n' : '') + (rl.tickShare ? 's' : '')) : '';   // 'bn': round 277   // 's': ticks at a tenth (Rain of Fire, round 241) [A130]
      var key = school + (coe ? '1' : '0') + (tp ? 'p' + tp : '') + (periodic ? 't' : '') + g;
      return resCache[key] || (resCache[key] = profileOf(P0, WL.spellResist(cfg, stats.pierce, school, coe, stats.spellPen + tp, sk, periodic)));
    }
    // A binary spell that hit: fully resisted while the target has resistance left (round 239) [A128].
    function binResisted(key, ti) {
      var rl = WL.RESIST_RULES[key];
      if (!rl || !rl.binary || (CHH_ON && CHH[key])) return false;
      var pr = resProf(SPELLS[key].school, ti, false, key);
      return pr.landP < 1 && R.vuln() >= pr.landP;
    }
    function vulnMult(school, ti, periodic, sk) {                 // periodic: a DoT / channel tick; sk: the spell (its resist rule)
      var pr = resProf(school, ti, periodic, sk);
      lastVulnPct = 0;
      if (!pr.roll) return pr.flat;                              // one step left: all 75% when the share is 90%+ (round 241 cap) [A130]
      var x = R.vuln(), i = 0, n = pr.n - 1, c = pr.c;
      while (i < n && !(x < c[i])) i++;
      lastVulnPct = pr.pct[i];
      var v = pr.v[i]; if (vh[v] === undefined) { vh[v] = 1; vhn.push(v); } else vh[v]++;   // the counts (res.vulnHits), written at the end
      return pr.flat * pr.f[i];
    }
    // Log fields for a hit: the vulnerable part of the final damage (crit included) = dmg × pct / (100 + pct);
    // a partial resist (round 39): the resisted part = dmg × r / (100 − r) (a full resist: dmg is 0, amount unknown).
    function vulnLog(amt) {
      if (lastVulnPct > 0) return { vulnPct: lastVulnPct, vulnDmg: Math.round(amt * lastVulnPct / (100 + lastVulnPct)) };
      if (lastVulnPct < 0) { var r = -lastVulnPct; return { resistPct: r, resistDmg: r < 100 ? Math.round(amt * r / (100 - r)) : null }; }
      return {};
    }

    // Second target (W11, A60): with 2 targets and the Bane of Havoc talent, 15% of all damage the Warlock (not the pet)
    // deals to the main target is also dealt to the Havoc target. Counted as its own damage line; no AoE/multi-DoT modelled.
    var HAV = (cfg.fight.targets || 1) >= 2 && tv('baneOfHavoc') > 0 && table.baneOfHavoc ? SPELLS.baneOfHavoc.havocPct / 100 : 0;
    // Multi-DoT (round 27, A61): up to 3 targets. Extra targets (2, 3) get their own DoTs via the `multiDot` action
    // (added before the filler when fight.multiDot is on; round 242: above "Life Tap when needed", WL.effectiveRotation). Havoc sits on target 2 and only copies damage dealt to OTHER
    // targets; target 2 cannot also carry Bane of Agony (one Bane per target). Extra targets live the whole fight and
    // carry none of the boss's debuffs (Curse of the Elements, Improved Shadow Bolt); your own buffs still apply.
    var NT = Math.max(1, Math.min(3, cfg.fight.targets || 1));
    var HAV_T = HAV ? 2 : 0;
    // Round 406 (2027-01-01, a public combat-log study, EV-0355; Xn: "do all of them") [A61]: a copy of a hit loses the health the enemy's level
    // adds: × 0.971 / 0.943 / 0.916 at level 61 / 62 / 63 (871 copies at 63: 0.914), 1 at level 60.
    var LEVEL_F = WL.levelCopyFactor(cfg);
    var ROT = P0.ROT, ACTS = P0.ACTS;                                      // round 157: built-in actions and the build's rules
    TRK_APL = ROT.indexOf('activateTrinket') >= 0;                         // round 219
    var ACT_HASFILL = P0.hasFill;                                          // round 248: has the priority a filler (the opener rule)? (2026-12-18: found in prep)
    // Decision search (round 186, user: "find the perfect rotation global to global"; tools/explore-oracle.js). Off unless
    // opt.ctl is given. Every decision is numbered: 'd' = a free decision (the priority list is asked), 'c' = a tick of a
    // running channel (keep channelling or clip). ctl.observe(info) sees each one; ctl.at / ctl.key replaces decision
    // number ctl.at with ctl.key ('continue' keeps a channel going) and from there on every dice stream is reseeded
    // with ctl.seed, so the fights of different choices share their dice after the branch. Everything else: the priority.
    var CTL = opt.ctl || null, ctlN = 0, ctlPending = null;
    function ctlReseed() {
      if (CTL.seed == null) return;
      var s = CTL.seed >>> 0;
      R.hit = WL.makeRng(s ^ 0x1B873593); R.crit = WL.makeRng(s ^ 0x85EBCA6B); R.proc = WL.makeRng(s ^ 0xC2B2AE35); R.vuln = WL.makeRng(s ^ 0x27D4EB2F);
      R.pet = WL.makeRng(s ^ 0x165667B1); R.jow = WL.makeRng(s ^ 0x3C6EF372); R.push = WL.makeRng(s ^ 0x61C88647);
      if (R.cc) R.cc = WL.makeRng(s ^ 0x2545F491);                       // round 330 [A144]
      if (R.drg) R.drg = WL.makeRng(s ^ 0x7FEB352D);                     // round 332 [A147]
    }
    function ctlLegal(k) {
      if (k === 'lifeTap') return canTap() && S.mana < stats.maxMana - EPS;
      if (!table[k] || !S.has(k) || !S.ready(k) || !canCastNow(k) || !healthOk(k)) return false;
      if (k === 'conflagrate' && !(S.dotLeft('immolate') > 0)) return false;
      if (k === 'soulFire' && !S.buff('decimation') && !(S.shards > 0)) return false;
      return S.mana >= effectiveCost(k);
    }
    function ctlIdx(k) { for (var i = 0; i < ACTS.length; i++) if (ROT[i] === k || (ACTS[i] && ACTS[i].filler && ACTS[i].pick(S) === k)) return i; return ROT.length; }
    function ctlAct(k) {                                                  // the forced choice of a free decision
      if (k === 'lifeTap') { lifeTap(); return; }
      if (SPELLS[k].kind !== 'utility' && S.mana >= discountedCost(k)) popActives(k);
      startCast(k, 0, false, ctlIdx(k));
    }
    function ctlInfo(kind, base) {
      var legal = (CTL.cands || []).filter(function (k) { return k !== base && ctlLegal(k) && !(kind === 'c' && S.channel && k === S.channel.key); });
      return { n: ctlN, kind: kind, t: S.t, base: base, legal: legal, S: S, lastSpend: S.lastSpend, spendAt: S.spendAt };
    }
    // Fight timeline (round 70, user; A73): an optional list of spells at fixed start times, built in the editor's
    // "super advanced" mode. A due entry is cast before the priority; the priority fills the gaps (only casts that end before
    // the next entry is due) and takes over after the timeline ends; a timeline cast that misses gives the priority one
    // turn (e.g. to recast a missed Immolate). Short on mana → Life Tap first, the rest of the timeline runs later.
    var TL = build.timeline && build.timeline.length
      ? { list: build.timeline.slice().sort(function (a, b) { return a.t - b.t; }), i: 0, turn: false, wake: null, hold: 0 } : null;
    S.xdots = {}; S.xdeb = {}; for (var ti0 = 2; ti0 <= NT; ti0++) { S.xdots[ti0] = {}; S.xdeb[ti0] = {}; XD[ti0] = { dots: [], debs: [] }; }
    S.multiTargets = NT; S.havocTarget = HAV_T; S.nextTarget = 0;
    S.xDotLeft = function (ti, key) { var d = S.xdots[ti] && S.xdots[ti][key]; return d && d.expires > S.t + EPS ? d.expires - S.t : 0; };
    // Per-target debuffs on extra targets (round 39): 'coe' = your Curse of the Elements there, 'isb' = Improved Shadow
    // Bolt from a Shadow Bolt crit on that target. Values are expiry times.
    S.xDebLeft = function (ti, name) { var o = S.xdeb[ti] && S.xdeb[ti][name], e = o ? o.until : 0; return e && e > S.t + EPS ? e - S.t : 0; };
    var XK = P0.XK, KI = P0.KI;
    function xkey(ti, key) { var m = XK[ti]; return m[key] || (m[key] = 'x' + ti + ':' + key); }   // damage / log key of a spell on an extra target
    // Round 311: what a damage key is (your demon's, an item's, its threat factor, the share of it that heals you), found once a run.
    function keyInfo(key) {
      var pet = key.indexOf('pet:') === 0, bk = key.charAt(0) === 'x' && key.charAt(2) === ':' ? key.slice(3) : key;
      // Touch of the Grave heals its hit × healMult (patch 2026-12-08: × 1.25) × the leech factor, the spells their leech share. [A138]
      // Round 332 [A147]: grd = the Arcanite Dragonling's damage (a guardian: no Bane of Havoc copy, no threat or leech of yours).
      return KI[key] = { pet: pet, grd: !!DRK && key.indexOf(DRK) === 0, item: key.indexOf('trinket:') === 0, threat: pet ? 0 : threatMult(bk), leech: bk === 'touchOfTheGrave' ? (TOG && TOG.healMult || 1) : (SPELLS[bk] && SPELLS[bk].leech) || 0 };
    }
    function deal(key, amount, crit, isTick, target) {
      var r = row(key), ki = KI[key] || keyInfo(key);
      if (ki.grd && DRG.ownDamage === false) return;                                // 2026-12-15: the BiS page's Trinkets tab counts the dragonling without its own hits (its stacks still count) [A147]
      r.dmg += amount; res.total += amount;
      if (isTick) { r.ticks++; if (crit) r.tickCrits++; } else { r.hits++; if (crit) r.crits++; }
      var copied = 0;
      if (HAV && !ki.pet && !ki.grd && target !== HAV_T && BU.havoc > S.t + EPS) { var h = row('baneOfHavoc'); copied = amount * HAV * LEVEL_F; h.dmg += copied; h.hits++; res.total += copied; }
      if (S.targetHpPct < EXEC_PCT) res.exDmg += amount + copied;                    // execute-phase damage (round 44)
      if (TRD.length && !ki.pet && !ki.item && !ki.grd) trOnDamage();   // round 209
      if (ki.grd) return;                                                           // round 332: the dragonling's own threat, not yours [A147]
      if (!ki.pet) {                                                                // threat and leeched health (round 119)
        var th = (amount + copied) * ki.threat;
        r.threat += th; res.threat += th;
        if (ki.leech) gainHealth(amount * ki.leech * LEECH_F, 'leech');   // round 318: × the target's factor (Touch of the Grave too) [A83][A138]
        if (PEN > 0 && P !== null && P.hp < P.maxHp) petHeal(amount * PEN, 'energies');   // round 330e: Demonic Energies heals the demon [A142]
      } else ph.threat += amount;                                                   // round 330e: the demon's own threat [A142]
    }

    // ---------- scheduling ----------
    // Encounter options (W11, A60): reaction latency after each of your actions, movement phases, second target.
    var LAT = Math.max(0, (cfg.fight.latencyMs || 0) / 1000);
    // Channel-end reaction delay (round 288, user: "yes do it as one package."; measured in round 286 on Warcraft Logs of 2
    // Forever Warlocks: after a full 6 s Wrack the next cast starts ~155 ms later (median), while a channel clipped by the next
    // cast costs ~0 ms). A channel that runs to its natural end, or to the end a pushback cut it to, puts the next decision at
    // max(end + CED, gcdReady) (+ latencyMs as before). No delay after a clip, a Wrack-on-Wrack carry or a missed channel. [A36]
    var CED = Math.max(0, (cfg.fight.channelEndDelayMs || 0) / 1000);
    res.chanEnds = 0; res.chanDelay = 0; res.chanPushEnds = 0; res.chanRecasts = 0;
    function chanEndAt(end) { return Math.max(end + CED, S.gcdReady); }
    function noteChanEnd(end) { res.chanEnds++; res.chanDelay += Math.max(0, Math.min(dur, end + CED) - Math.max(end, S.gcdReady)); }
    // Round 288: "cast Wrack again on itself after tick N" (the Wrack filler's number build.params.wrack.tick, 0 = never). At
    // that tick, with the GCD ready and nothing above it due, the channel is cut RCD (+ latencyMs) later — the same reaction time
    // as at a natural channel end (main, round 288: "you can't queue during a channel") — and the priority casts Wrack anew at
    // that moment: the new cast replaces the running channel, with no gap (Warcraft Logs, round 288: a Wrack cast on its own
    // Wrack shows as one "Refresh" of the debuff, no removal). A gap would also drop the DoTs' faster ticks under Wrack.
    var RCD = CED;
    // Round 291 (user: "yes add the clip reaction with a setting to turn it off?"): fight.clipReaction (default on). A channel
    // cut short for a higher-priority action is cut CLD (= the channel-end delay) + latencyMs after the tick that found it,
    // like a natural end: the channel keeps running until then (a tick that lands first still counts), then the decision is
    // taken at once (event chanClip, like chanRecast). Off (CLD < 0) = cut exactly on the tick, as before round 291. Round 290:
    // no tick-timed clip in the logs; 12 logged Wrack clips came 400-890 ms after the last tick. Health / timeline clips and
    // the Wrack-on-Wrack carry are unchanged. [A36]
    var CLD = cfg.fight.clipReaction === false ? -1 : CED;
    // A line of your own (a rule) can carry it too (rule.recastTick: the Wrack filler's line kept as a rule).
    var RECAST = P0.RECAST || (P0.RECAST = ROT.map(function (k, i) { return k === 'wrack' ? ((build.params && build.params.wrack && build.params.wrack.tick) || 0) : (ACTS[i] && ACTS[i].rule && ACTS[i].rule.recastTick) || 0; }));
    // Travel time of projectile spells (round 39, A65): Shadow Bolt, Soul Fire, Incinerate, Death Coil and the Imp's
    // Firebolt hit `travelMs` after they leave the caster. Default 0 = standing right in front of the boss (user).
    var TRAVEL = Math.max(0, (cfg.fight.travelMs || 0) / 1000);
    function pushDecide(t) { decideToken++; H.push(new Ev(t, 2, 'decide', null, decideToken, 0, 0, null)); }
    function scheduleDecide(t) { pushDecide(t > EPS ? t + LAT : t); }
    // Movement: from `moveEvery` s on, every `moveEvery` s you move for `moveDuration` s. While moving only instants can be
    // cast; a cast or channel is only started if it ends before the next movement phase (you plan around it).
    var MV = cfg.fight.moveEvery > 0 && cfg.fight.moveDuration > 0 ? { every: cfg.fight.moveEvery, dur: cfg.fight.moveDuration } : null;
    function isMoving(t) { if (!MV) return false; var k = Math.floor((t + EPS) / MV.every); return k >= 1 && t + EPS - k * MV.every < MV.dur; }
    function canCastNow(k) {
      if (DIST && !inRange(k)) return false;                                  // round 331: out of range: never [A146]
      if (!MV) return true;
      var s = SPELLS[k], len = s && s.kind === 'channel' ? s.duration : S.castTime(k);
      if (len <= EPS) return true;                                            // instants are fine while moving
      if (isMoving(S.t)) return false;
      var next = (Math.floor((S.t + EPS) / MV.every) + 1) * MV.every;
      return S.t + len <= next + EPS;
    }
    S.isMoving = function () { return isMoving(S.t); };

    // Damage taken → pushback (round 78, user; A76). Every `hitEvery` s (first hit at a random point of the first
    // interval) you take a direct hit. Casting: the cast is pushed back 1.0 / 0.8 / 0.6 / 0.4 / 0.2 s, then 0.2 s for
    // every later hit of the same cast (no cap on the number of hits), but never further back than its start.
    // Channeling: the channel loses 25% of its full duration per hit (and the ticks in it). Instants / idle: no effect.
    // Protection: Intensity (Destruction spells), Fel Concentration (Drain Life, Drain Soul, Wrack) and Concentration
    // Aura (all spells) add up, at most 100%; one roll per hit.
    var HIT = cfg.fight.hitEvery > 0 ? cfg.fight.hitEvery : 0;
    var AURA_PUSH = P0.auraPush;                                            // the buffs' pushback protection (2026-12-18: found in prep)
    var FEL_CONC = { drainLife: 1, drainSoul: 1, wrack: 1 };
    S.cast = null;                                                            // the cast-time spell being cast (pushback)
    function pushResistPct(key) {
      var s = SPELLS[key], p = AURA_PUSH;
      if (s.tree === 'destruction') p += tv('intensity', 'resistPct');
      if (FEL_CONC[key]) p += tv('felConcentration', 'resistPct');
      return Math.min(100, p);
    }
    function takeHit() {
      var c = S.channel, k = c ? c.key : (S.cast && S.t < S.cast.end - EPS ? S.cast.key : null);
      if (!k) return;
      if (SHIELD && shieldUp()) { ph.pushShielded++; L('pushResist', k, { shield: true }); return; }   // round 330e: Sacrifice's shield holds [A142]
      var pr = pushResistPct(k);
      if (pr > 0 && R.push() * 100 < pr) { res.pushResisted++; L('pushResist', k, { pct: pr }); return; }
      var lost;
      if (c) {
        var newEnd = Math.max(S.t, c.end - 0.25 * SPELLS[k].duration);
        lost = c.end - newEnd; c.end = newEnd;
        row(k).castTime -= lost;
        H.push(new Ev(c.end, 1, 'chanEnd', null, c.inst, 0, 0, null));
        L('pushback', k, { cut: +lost.toFixed(3) });
      } else {
        var cs = S.cast, step = Math.max(0.2, 1 - 0.2 * cs.n), end = Math.min(cs.end + step, S.t + cs.full);
        lost = end - cs.end; cs.n++;
        if (lost <= EPS) return;
        cs.end = end; cs.ev.x.dead = true;
        if (table[cs.key] && table[cs.key].cd && S.cds[cs.key]) S.cds[cs.key] += lost;   // its cooldown starts at the later cast end (round 107)
        if (S.spendAt != null) S.spendAt += lost;                                        // and so does the 5-second rule (round 114)
        var ox = cs.ev.x;
        cs.ev = new Ev(cs.ev.t + lost, cs.ev.o, 'castEnd', cs.ev.key, 0, 0, 0, new CastX(ox.castMult, ox.target, ox.tl, ox.castT, ox.rev, ox.nf));
        H.push(cs.ev);
        row(cs.rk).castTime += lost;
        L('pushback', k, { delay: +lost.toFixed(3) });
      }
      res.pushbacks++; res.pushbackTime += lost;
      S.busyUntil = c ? c.end : S.cast.end;
      scheduleDecide(c ? chanEndAt(S.busyUntil) : Math.max(S.busyUntil, S.gcdReady));   // round 288: a channel cut short ends on its own (not a clip)
    }

    function applyDot(key, snap) {
      var s = SPELLS[key], e = table[key], id = ++inst;
      if (s.bane) { dotDel('baneOfAgony'); dotDel('baneOfDoom'); }                                       // one Bane per target
      var d = { key: key, aura: auraOfDot(key), inst: id, applied: S.t, expires: S.t + s.duration, ticks: e.ticks, snap: snap,
                xp: 0, xg: null, xat: 0, xLast: null, fast: false, prog: 0, at: 0, rate: 0, gen: 0, n: 0, wacc: 0, seq0: 0 };
      dotSet(key, d);
      if (WRACK_XS[key]) { d.xp = 0; d.xg = 0; d.xat = S.t; if (S.wrackOn) xSched(key, d, false); }   // [A18] extra ticks under Wrack
      if (WRACK_FAST[key]) {                                                // [A18] Wrack can speed it up: one tick at a time
        d.fast = true; d.prog = 0; d.at = S.t; d.rate = wrackRate(); d.gen = 0; d.n = 0; d.wacc = 0;
        d.seq0 = H.seq; H.seq += e.ticks;                                  // its ticks keep the places in the order the fixed schedule gives them
        nextFastTick(key, d); return;
      }
      for (var i = 1; i <= e.ticks; i++) H.push(new Ev(S.t + i * s.tickEvery, 0, 'dotTick', key, id, i - 1, 0, null));
    }
    function auraOfDot(key) { var n = P0.DOTA[key]; return n === undefined ? P0.DOTA[key] = auraIx(P0, 'dot:' + key) : n; }
    // A DoT Wrack speeds up: d.prog = seconds of its normal tick timer built up since its last tick, growing at d.rate
    // (2 while you channel Wrack, else 1) since d.at. The next tick comes when it reaches tickEvery, while the DoT lasts.
    function nextFastTick(key, d) {
      var s = SPELLS[key], t = S.t + Math.max(0, s.tickEvery - d.prog) / d.rate;
      if (t <= d.expires + 1e-6) { H.pushAt(new Ev(Math.min(t, d.expires), 0, 'dotTick', key, d.inst, 0, d.gen, {}), fastSeq(d)); return; }   // x: a sped-up tick (frac: a part of one)
      if (!WRACK_PARTIAL) return;                                           // default (round 201): the part of a tick left at the end is lost
      var frac = (d.prog + (d.expires - S.t) * d.rate) / s.tickEvery;
      if (frac > 1e-6) H.pushAt(new Ev(d.expires, 0, 'dotTick', key, d.inst, 0, d.gen, { frac: Math.min(1, frac) }), fastSeq(d));
    }
    function fastSeq(d) { return d.seq0 + Math.min(d.n, d.ticks - 1); }
    function fastTick(key, d, frac) {
      var s = SPELLS[key], n = d.n++;
      // Bane of Agony's ramp follows the time since it was cast: a tick in the 3rd normal 2-second slot uses ramp[2].
      var ri = s.ramp ? Math.min(s.ramp.length - 1, Math.max(0, Math.ceil((S.t - d.applied) / s.tickEvery - 1e-6) - 1)) : n;
      var share = 1;                                                       // check version 'share': the Wrack part of this interval
      if (WRACK_SHARE) { if (S.wrackOn) d.wacc += S.t - d.at; share = 1 + (WRACK_GAIN - 1) * Math.min(1, d.wacc / s.tickEvery); d.wacc = 0; }
      periodicTick(key, d.snap, ri, false, frac, n, share);
      d.prog = 0; d.at = S.t;
      if (frac == null) nextFastTick(key, d);
    }
    // Wrack started or stopped: bring every sped-up DoT's timer up to now and re-time its next tick.
    function syncWrack() {
      var on = wrackOn();
      if (on === S.wrackOn) return;
      if (S.wrackOn) S.wrackTime += S.t - S.wrackOnAt; else S.wrackOnAt = S.t;
      var was = S.wrackOn, r = wrackRate();
      S.wrackOn = on; S.wrackRate = r;
      if (WRACK_X) for (var xi = 0; xi < DL.length; xi++) {                // extra-tick models: restart / stop the extra ticks
        var xd = DL[xi], xk = xd.key;
        if (!WRACK_XS[xk] || xd.xg == null) continue;
        if (was && WRACK_X === 'C') xd.xp += S.t - xd.xat;
        xd.xat = S.t; xd.xg++;
        if (on) xSched(xk, xd, false);
      }
      for (var di = 0; di < DL.length; di++) {
        var d = DL[di], k = d.key;
        if (!d.fast || d.expires <= S.t + EPS) continue;
        if (WRACK_SHARE && was) d.wacc += S.t - d.at;
        d.prog += (S.t - d.at) * d.rate; d.at = S.t;
        if (r !== d.rate) { d.rate = r; d.gen++; nextFastTick(k, d); }
      }
    }

    // ---------- curses, stuns and dazes (round 330, user: "i want all talents to be implemented") [A144] ----------
    // Curses: one curse of yours per target. Curse of the Elements and Curse of Exhaustion replace each other where they land
    // (a missed curse leaves the old one); Banes are not curses. Another Warlock's Curse of the Elements (debuffs.coeOther)
    // is not yours: your Curse of Exhaustion leaves it, and your own Curse of the Elements is never cast over it.
    var COE_OTHER = !!(cfg.debuffs && cfg.debuffs.coeOther && cfg.debuffs.coeOther.on);
    S.ownCoe = function () { return !COE_OTHER && BU.coe > S.t + EPS; };    // your own Curse of the Elements on the boss (engine/rotation.js)
    function curseOn(ti, key) {                                          // a curse of yours landed on target ti (0 / 1 = the boss): take your other curse off
      var other = key === 'curseOfElements' ? 'curseOfExhaustion' : 'curseOfElements', ob = other === 'curseOfElements' ? 'coe' : 'coex';
      if (ti > 1) { if (S.xDebLeft(ti, ob) > 0) { S.xdeb[ti][ob].until = S.t; L('remove', xkey(ti, other), { for: key }); } return; }
      if (ob === 'coe' ? S.ownCoe() : BU.coex > S.t + EPS) { BU[ob] = S.t; L('remove', other, { for: key }); }
    }
    function coexLand(ti, key) {                                         // Curse of Exhaustion landed: the 12 s slow (Amplify Curse: +20 points)
      var s = SPELLS.curseOfExhaustion, amp = S.ampUp, ex = { slow: s.slowPct + (amp ? 20 : 0), ampSlow: amp ? true : undefined };
      if (amp) S.ampUp = false;                                          // an Amplify Curse a missed Bane of Agony left up goes to this curse
      curseOn(ti, key);
      if (ti > 1) { xdebSet(ti, 'coex', S.t + s.duration); L('debuff', xkey(ti, key), ex); }
      else { BU.coex = S.t + s.duration; bset(B_COEX); L('debuff', key, ex); }
    }
    // Aftermath's daze (a landed Conflagrate: dazePct %, 50% slower for 5 s) and Pyroclasm's stun (a landed Soul Fire: stunPct %;
    // each Rain of Fire / Hellfire tick that damages a target: the share of stunPct that makes stunPct over the spell's full
    // duration, 1 − (1 − stunPct)^(1 / ticks)). Rolled on a dice stream of their own (R.cc), so no other roll moves. The boss
    // is immune to stuns (counted, nothing happens); extra targets are stunned for 3 s (a new stun renews it, no diminishing
    // returns). Nothing in the sim depends on a dazed or stunned target, so neither changes damage. res.cc counts them.
    var CC_DAZE = tv('aftermath', 'dazePct') || 0, CC_STUN = tv('pyroclasm', 'stunPct') || 0;
    if (CC_DAZE || CC_STUN) { R.cc = WL.makeRng(seed0 ^ 0x2545F491); res.cc = { dazes: 0, stuns: 0, stunImmune: 0 }; }
    var CC_TICK = {};                                                    // per-tick stun chance of an area channel, by spell
    function ccStunTick(key) { var c = CC_TICK[key]; return c !== undefined ? c : CC_TICK[key] = 100 * (1 - Math.pow(1 - CC_STUN / 100, 1 / table[key].ticks)); }
    function ccDaze(ti) {
      if (R.cc() * 100 >= CC_DAZE) return;
      var until = S.t + tv('aftermath', 'dazeS'), ex = { slow: tv('aftermath', 'dazeSlowPct') };
      res.cc.dazes++;
      if (ti > 1) { xdebSet(ti, 'daze', until); L('debuff', xkey(ti, 'daze'), ex); }
      else { BU.daze = until; bset(B_DAZE); L('debuff', 'daze', ex); }
    }
    function ccStun(ti, pct) {
      if (R.cc() * 100 >= pct) return;
      if (!(ti > 1)) { res.cc.stunImmune++; L('immune', 'stun'); return; }   // the boss: immune to stuns
      res.cc.stuns++; xdebSet(ti, 'stun', S.t + tv('pyroclasm', 'stunS')); L('debuff', xkey(ti, 'stun'));
    }

    // ---------- extra targets (multi-DoT, round 27; per-target CoE / ISB, round 39) ----------
    // Your own buffs apply there (Eureka!, Power Infusion, Shadow and Flame) plus that target's own Curse of the Elements
    // and Improved Shadow Bolt; the boss's debuffs and channel-based effects (Wrack, Soul Siphon) do not.
    function liveMultX(key, ti, periodic) {
      var s = SPELLS[key], m = eurekaTick(key, periodic);
      var now = S.t + EPS, sch = s.school;
      if (S.xDebLeft(ti, 'coe') > 0) m *= K.coe;
      if (sch === 'shadow' && S.xDebLeft(ti, 'isb') > 0) m *= K.isbF;
      if (PI && BU.powerInfusion > now) m *= K.pi;
      if (sch === 'shadow' && BU.snfShadow > now) m *= K.snfF;
      if (sch === 'fire' && BU.snfFire > now) m *= K.snfF;
      return m;
    }
    function applyDotX(ti, key, snap) {
      var s = SPELLS[key], e = table[key], id = ++inst;
      xdotSet(ti, key, { aura: auraIx(P0, 'dot' + ti + ':' + key), inst: id, applied: S.t, expires: S.t + s.duration, ticks: e.ticks, snap: snap });
      for (var i = 1; i <= e.ticks; i++) H.push(new Ev(S.t + i * s.tickEvery, 0, 'dotTickX', key, id, i - 1, ti, null));   // gen: the target
    }
    function periodicTickX(ti, key, snap, i) {
      var s = SPELLS[key], e = table[key], rk = xkey(ti, key);
      var amt = ((s.ramp ? s.tickBase * s.ramp[i] : s.tickBase) + s.tickCoef * spNow(e)) * e.periodicMult * liveMultX(key, ti, true) * (snap.castMult || 1);   // the ramp: base damage only [A15]
      amt *= vulnMult(s.school, ti, true, key);
      var crit = critRoll(key, e.critPct, ti);
      if (crit) amt *= e.critMult;
      deal(rk, amt, crit, true, ti);
      if (logOn) L('tick', rk, Object.assign({ dmg: Math.round(amt), crit: crit, n: i + 1, of: e.ticks, rank: s.rankPicked ? s.rank : undefined }, vulnLog(amt)));
      if (K.nf && P0.NF[key] && R.proc() * 100 < K.nfProc) {
        BU.shadowTrance = S.t + 10; bset(B_TRANCE); L('proc', 'shadowTrance');
      }
    }
    // A spell landing on an extra target: Curse of the Elements (round 39), a DoT, Immolate, or a direct spell (Shadow Bolt
    // spread for Improved Shadow Bolt, round 39).
    function landExtra(key, eureka, castMult, ti, rev, nf) {         // rev, nf: as for land (rounds 243, 317)
      var s = SPELLS[key], e = table[key], rk = xkey(ti, key), r = row(rk);
      if (nf && e.nf !== undefined) { e = e.nf; s = e.spell; }
      landS = s;
      if (missRoll(key, ti)) { r.misses++; L('miss', rk); return false; }
      if (binResisted(key, ti)) { r.misses++; r.resisted = (r.resisted || 0) + 1; L('miss', rk, { resisted: true }); return false; }   // round 239 [A128]
      r.landed++;
      if (IFX.length) itemOnLand(ti, landCT, false, false, s.kind === 'utility');   // Blade of Eternal Darkness (round 235)
      if (key === 'baneOfAgony') S.ampUp = false;                                        // Amplify Curse spent on a landed Bane (round 200)
      if (s.kind === 'utility') {                                         // your Curse of the Elements on this target
        if (key === 'curseOfElements') { if (S.xDebLeft(ti, 'coex') > 0) curseOn(ti, key); xdebSet(ti, 'coe', S.t + s.duration); L('debuff', rk); if (TRC) trOnCurse(key, ti); }   // round 273; round 318: on that target
        else if (key === 'curseOfExhaustion') { coexLand(ti, key); if (TRC) trOnCurse(key, ti); }   // round 330 [A144]
        return true;
      }
      if (s.kind === 'hybrid' || s.kind === 'direct') {                   // Immolate's direct part / a direct spell
        var amt = (s.base + s.coef * spNow(e)) * e.directMult * liveMultX(key, ti, false) * op0Now(key, eureka);
        var execute = S.targetHpPct < EXEC_PCT;                           // extra targets follow the boss's health line [A24]
        // Round 275 (user: "yes do it and recheck decimation points"): the +3 / 6% damage applies at any boss health
        // (public evidence notes of live-realm combat logs); only the Soul Fire buff needs the execute phase. [A23]
        if (decApplies(key) && execute) { S.buffs.decimation = S.t + 10; bset(B_DEC); }   // its damage: op0Now above
        amt *= vulnMult(s.school, ti, false, key);
        var crit = critRoll(key, e.critPct + (rev ? REV.fx.proc.pct : 0), ti);   // Revelation on an extra target too (round 243)
        if (REV && !rev) revRoll(crit, s);
        if (crit) amt *= e.critMult;
        deal(rk, amt, crit, false, ti);
        if (logOn) L('hit', rk, Object.assign({ dmg: Math.round(amt), crit: crit, rev: rev || undefined, rank: s.rankPicked ? s.rank : undefined }, vulnLog(amt)));
        if (crit && K.isb && isSB(key)) { xdebSet(ti, 'isb', S.t + 12); L('debuff', xkey(ti, 'isb')); }
        if (CC_STUN && key === 'soulFire') ccStun(ti, CC_STUN);            // round 330: Pyroclasm [A144]
        if (CC_DAZE && key === 'conflagrate') ccDaze(ti);                  // round 330: Aftermath's daze [A144]
      }
      if (s.kind !== 'direct') { applyDotX(ti, key, makeSnap(castMult)); L('apply', rk, castMult > 1 ? { amp: castMult } : null); }
      touchOfTheGrave(ti, key);                                           // any landed damaging cast, as on the boss [A29]
      return true;
    }

    // castMult multiplies every tick of this cast as a whole (Amplify Curse, A52; round 153 — it was the base value only).
    function makeSnap(castMult) {
      return { castMult: castMult || 1 };   // what belongs to this cast; spell power and crit are read live per tick (round 96) [A13]
    }

    function periodicTick(key, snap, i, isChannel, frac, n, share) {   // frac: part of a tick, n: tick number (sped-up DoTs), share: check version
      var s = SPELLS[key], e = table[key];
      var amt = ((s.ramp ? s.tickBase * s.ramp[i] : s.tickBase) + s.tickCoef * spNow(e)) * e.periodicMult * liveMult(key, true) * (snap.castMult || 1);   // the ramp: base damage only (round 391) [A15]
      if (DRG && s.school === 'fire') amt += fbAdd(s.tickCoef);             // round 332: Flame Buffet's stacks, read at each tick [A147]
      if (frac != null) amt *= frac;
      if (share) amt *= share;
      amt *= vulnMult(s.school, 0, true, key);
      var rvc = isChannel && REV ? revTick(key) : 0;                    // round 250: a channel tick takes Revelation (crits) and spends it [A106]
      var crit = critRoll(key, e.critPct + rvc);                                                         // [A07]
      if (crit) amt *= e.critMult;
      deal(key, amt, crit, true);
      if (logOn) L('tick', key, Object.assign({ dmg: Math.round(amt), crit: crit, rev: rvc ? true : undefined, n: (n != null ? n : i) + 1, of: n != null ? undefined : e.ticks, part: frac != null ? +frac.toFixed(3) : undefined, rank: s.rankPicked ? s.rank : undefined }, vulnLog(amt), DRG ? fbLog(s.school) : null));
      if (K.nf && P0.NF[key] && R.proc() * 100 < K.nfProc) {                                              // [A21]
        BU.shadowTrance = S.t + 10; bset(B_TRANCE); L('proc', 'shadowTrance');
      }
    }

    // A tick of an area channel (Hellfire, Rain of Fire; round 100, user; A79): every target of the fight (1–3) takes its
    // own damage event — own hit, resist / Spell Pierce and crit roll, that target's own Curse of the Elements. The
    // damage is live like every tick (A13); Eureka! counts it as a channel tick; Bane of Havoc copies what the other
    // targets take. Extra targets' damage is booked under x2: / x3: like the multi-DoT rows.
    // Round 250 (the user's hotfix note) [A106]: Revelation is checked once per tick, before its targets — a tick that comes
    // while it is up takes and spends it and crits on every target (one tick event; the public evidence notes confirm it);
    // otherwise the tick rolls the trigger at most once, after all its targets. So target 1 can neither spend it nor
    // trigger it for target 2 of the same tick (rounds 243–249: a roll per target hit, and the channel held it).
    // Round 253 (public evidence notes, a log study of Revelation wearers, Forever, hotfixes 2026-11-24 20:54 and
    // 2026-11-25 01:13 UTC: "a hit event rolls once however many targets it strikes" and its first result decides): the
    // one roll happens only when the tick's FIRST LANDED hit (the first target that did not miss) did not crit; a missed
    // target is no landing, and a tick with no landed hit rolls nothing. Rounds 250–252 rolled when ANY landed hit of the
    // tick did not crit — that old rule, and how to restore it, is written down in docs/07_MECHANICS_HISTORY.md (Revelation).
    function aoeTick(key, i) {
      var s = SPELLS[key], e = table[key];
      var rvc = REV ? revTick(key) : 0, first = null;                  // first: the crit result of the tick's first landed hit
      for (var ti = 1; ti <= NT; ti++) {
        var rk = ti > 1 ? xkey(ti, key) : key, r = row(rk);
        if (missRoll(key)) { r.misses++; if (logOn) L('miss', rk, { n: i + 1, of: e.ticks }); continue; }
        var amt = (s.tickBase + s.tickCoef * spNow(e)) * e.periodicMult * (ti > 1 ? liveMultX(key, ti, true) : liveMult(key, true));
        if (DRG && ti === 1 && s.school === 'fire') amt += fbAdd(s.tickCoef);   // round 332: on the boss only [A147]
        amt *= vulnMult(s.school, ti, false, key);
        var crit = critRoll(key, e.critPct + rvc, ti);
        if (first === null) first = crit;
        if (crit) amt *= e.critMult;
        deal(rk, amt, crit, true, ti);
        if (logOn) L('tick', rk, Object.assign({ dmg: Math.round(amt), crit: crit, rev: rvc ? true : undefined, n: i + 1, of: e.ticks, rank: s.rankPicked ? s.rank : undefined }, vulnLog(amt), DRG && ti === 1 ? fbLog(s.school) : null));
        if (CC_STUN) ccStun(ti, ccStunTick(key));                        // round 330: Pyroclasm, on each target the tick damages [A144]
      }
      if (REV && !rvc && first === false) revRoll(false, s);                // round 253: one roll per tick, only if its first landing did not crit [A106]
      if (s.selfDamage) { loseHealth(selfTick(key), 'self'); petLink(selfTick(key)); }     // Hellfire: the tick's base damage to yourself, no damage talents, no crit (round 119); less with Molten Skin / Soul Link (round 132); round 330e: Soul Link's share to the demon [A142]
    }

    // Improved Shadow Bolt (A20): every Shadow Bolt crit applies the debuff. Rounds 54–122 rolled a second spell-hit check
    // for it; round 123 (user): there is no separate roll — a crit is guaranteed to apply it.
    // Direct-damage landing (cast finished or instant). Returns true if it hit.
    // rev (round 243): this cast took Revelation when it was cast (revTake) [A106].
    // nf (round 317): a Shadow Bolt cast under Shadow Trance at the build's Nightfall rank — that rank's damage and coefficient.
    function land(key, eureka, castMult, target, rev, nf) {
      if (target > 1) return landExtra(key, eureka, castMult, target, rev, nf);
      var s = SPELLS[key], e = table[key], r = row(key);
      if (nf && e.nf !== undefined) { e = e.nf; s = e.spell; }
      landS = s;
      if (missRoll(key)) { r.misses++; L('miss', key); return false; }                  // [A01][A17]; cheat mode (round 166)
      if (binResisted(key, 0)) { r.misses++; r.resisted = (r.resisted || 0) + 1; L('miss', key, { resisted: true }); return false; }   // a binary spell fully resisted (round 239) [A128]
      r.landed++;
      if (IFX.length) itemOnLand(0, landCT, false, false, s.kind === 'utility');   // Blade of Eternal Darkness (round 235) [A127]
      if (key === 'baneOfAgony') S.ampUp = false;                                        // Amplify Curse spent on a landed Bane (round 200)
      if (s.kind === 'utility') {
        if (key === 'curseOfElements') { if (BU.coex > S.t + EPS) curseOn(0, key); BU.coe = S.t + s.duration; bset(B_COE); L('debuff', key); if (TRC) trOnCurse(key); }   // round 273
        else if (key === 'curseOfExhaustion') { coexLand(0, key); if (TRC) trOnCurse(key); }   // round 330 [A144]
        jowProc(false);                                                                                   // [A64]
        return true;
      }
      if (s.kind === 'dot') { applyDot(key, makeSnap(castMult)); L('apply', key, castMult > 1 ? { amp: castMult } : null); touchOfTheGrave(0, key); jowProc(false); return true; }
      // direct or hybrid
      var sp = spNow(e);
      var amt = (s.base + s.coef * sp) * e.directMult * liveMult(key, false) * op0Now(key, eureka);   // eureka: the cast finished inside Eureka!; Decimation in the same factor (round 390)
      if (key === 'incinerate' && S.dotLeft('immolate') > 0) amt *= 1 + s.immolateBonusPct / 100;
      var execute = S.targetHpPct < EXEC_PCT;
      if (decApplies(key)) {                         // [A23]; its damage ("Modifies Damage/Healing Done": adds to the spell's op0, round 43): op0Now above
        // Round 275 (user: "yes do it and recheck decimation points"): the damage at any boss health (public evidence
        // notes of live-realm combat logs); the 10 s Soul Fire buff only below the execute threshold.
        if (execute) S.buffs.decimation = S.t + 10;
        if (execute) bset(B_DEC);
      }
      if (DRG && s.school === 'fire') amt += fbAdd(s.coef);                 // round 332: Flame Buffet's stacks on the boss [A147]
      amt *= vulnMult(s.school, 0, false, key);
      var crit = critRoll(key, e.critPct + (rev ? REV.fx.proc.pct : 0));     // Revelation (round 167; taken at the cast, round 243)
      if (REV && !rev) revRoll(crit, s);
      if (crit) amt *= e.critMult;
      deal(key, amt, crit, false);
      if (crit && TRK.length) trCritDone();                                  // Weakness Analyzer ends on a direct crit (round 166)
      if (logOn) L('hit', key, Object.assign({ dmg: Math.round(amt), crit: crit, rev: rev || undefined, rank: s.rankPicked ? s.rank : undefined }, vulnLog(amt), DRG ? fbLog(s.school) : null));
      if (crit && K.isb && isSB(key)) { BU.isb = S.t + 12; bset(B_ISB); L('debuff', 'isb'); }
      if (key === 'searingPain' && K.brand && P) {                                                       // [A51] Demonic Brand
        BU.brand = S.t + cfg.demonicBrand.duration; bset(B_BRAND); S.brandCharges = K.brandN;
      }
      if (key === 'conflagrate') {
        if (K.snf) { BU.snfShadow = S.t + 20; bset(B_SNFS); }                                            // [A22]
        if (!(K.snf && R.proc() * 100 < K.snfProc)) { dotDel('immolate'); L('consume', 'immolate'); }
      }
      if (key === 'shadowburn' && K.snf) {
        BU.snfFire = S.t + 20; bset(B_SNFF);
        if (R.proc() * 100 < K.snfProc) { S.shards++; L('refund', 'soulShard'); }
      }
      if (CC_STUN && key === 'soulFire') ccStun(0, CC_STUN);             // round 330: Pyroclasm — the boss is immune [A144]
      if (CC_DAZE && key === 'conflagrate') ccDaze(0);                   // round 330: Aftermath's daze [A144]
      if (s.kind === 'hybrid') applyDot(key, makeSnap(castMult));
      touchOfTheGrave(0, key);
      jowProc(false);                                                                                     // [A64]
      return true;
    }
    // Judgement of Wisdom on the boss (Paladin debuff, round 38) [A64]: each landed spell you cast at the boss (not DoT or
    // channel ticks, not Life Tap) and each landed pet attack has a chance to restore mana to the attacker (you / the pet).
    var JOW = cfg.debuffs && cfg.debuffs.judgementOfWisdom && cfg.debuffs.judgementOfWisdom.on ? cfg.debuffs.judgementOfWisdom.jow : null;
    function jowProc(pet) {
      if (!JOW || R.jow() * 100 >= JOW.chancePct) return;
      if (pet) { if (!P) return; petRegen(); var pb = P.mana; P.mana = Math.min(P.maxMana, P.mana + JOW.mana); res.petManaFromJow = (res.petManaFromJow || 0) + (P.mana - pb); petWake(); return; }
      var before = S.mana; S.mana = Math.min(stats.maxMana, S.mana + JOW.mana);
      res.manaFromJow = (res.manaFromJow || 0) + (S.mana - before);
      if (logOn) L('mana', 'Judgement of Wisdom', { gain: Math.round(S.mana - before) });
    }
    // Touch of the Grave (Undead) [A29]: rolls once per landed cast of a spell with a damage component — direct spells,
    // DoTs and channels on cast, never on periodic ticks, never on curses / Life Tap (beta build 2026-09-24, S12:
    // "Shadow Word: Pain activates it on cast, but not on periodic damage"). Before round 30: direct casts only.
    // Damage: 4% of your maximum health (patch 2026-12-08; 5% before) — so it scales with Stamina; it heals you for that
    // × healMult 1.25 × the leech factor (deal(), keyInfo) [A138]. Patch 2026-10-16: nothing multiplies it any more (it
    // "no longer scales with Shadow increases on the target or the caster"; Power Infusion neither, user) — rounds 108–148
    // your Shadow auras, Improved Shadow Bolt, Curse of the Elements, Shadow and Flame and Power Infusion did. 30% chance
    // (was 10%), then an internal cooldown (race data: 15 s since round 164, 25 s before; no roll while it runs). No spell power, no crit, no resist / Spell Pierce
    // roll. `ti` > 1 = an extra target. [A29][A93]
    // key (round 244): the landing spell — Rain of Fire's cast never procs it (castNoTog; 0 of 171 casts in a public combat-log
    // study) [A131]; the per-target set procs (Necropile, Violet Sorcerer's) also roll on an extra target.
    function touchOfTheGrave(ti, key) {
      if (TRX) { if (ti > 1) trOnLandX(ti, key); else trOnCast(key); }   // trinkets count your landed damaging casts (round 166)
      if (key && SPELLS[key].castNoTog) return;
      if (TOG && !(S.togReady > S.t + EPS) && R.proc() * 100 < TOG.chancePct) {
        S.togReady = S.t + (TOG.icd || 0);
        var td = stats.maxHealth * TOG.maxHealthPct / 100;
        deal('touchOfTheGrave', td, false, false, ti > 1 ? ti : undefined); row('touchOfTheGrave').casts++;
        L('hit', 'touchOfTheGrave', { dmg: Math.round(td) });
      }
    }

    // ---------- casting ----------
    // Round 317: the table entry a cast of `key` started now uses — the Nightfall rank's for a Shadow Bolt under Shadow Trance
    // (when the build picked another rank for it), else the spell's own.
    function ent(key) { var e = table[key]; return e.nf !== undefined && BU.shadowTrance > S.t + EPS ? e.nf : e; }
    // Round 390 (the user): Eureka!'s and Cataclysm's cost cuts add (10% + 10% = 0.80 × the base cost; 0.90 × 0.90 before).
    function eurekaCost(key, pct) { var red = ent(key).costRed || 0; return (1 - red - pct / 100) / (1 - red); }
    function effectiveCost(key) {
      var c = ent(key).cost;
      if (EUREKA !== null && eurekaAt(key, finishesAt(key))) c *= eurekaCost(key, EUREKA.costRedPct);   // [A31][A93]
      if (P0.trCostL.length && c > 0) c = Math.max(0, c - trCostRed());                                   // Burst of Knowledge (round 209)
      return c;
    }

    // Cost if Eureka! were popped now (used to decide whether popping racials is worthwhile before this cast).
    function discountedCost(key) {
      var cd = CDR, c = ent(key).cost;
      if (cd && cd.costRedPct && (S.buff('eureka') || S.ready('racial'))) c *= eurekaCost(key, cd.costRedPct);
      if (P0.trCostL.length && c > 0) c = Math.max(0, c - trCostRed());   // round 390: as effectiveCost
      return c;
    }

    function startCast(key, target, fromTL, actIdx) {   // actIdx: place of the priority action that picked it (channel clipping)
      var s = SPELLS[key], e = table[key], rk = target > 1 ? xkey(target, key) : key;
      var castT = S.castTime(key), gcdT = S.gcd();
      var instantTrance = isSB(key) && BU.shadowTrance > S.t + EPS;
      var nfc = instantTrance && e.nf !== undefined;                       // round 317: cast at the build's Nightfall rank
      if (nfc) { e = e.nf; s = e.spell; }
      var paid = effectiveCost(key);
      S.mana -= paid;
      if (P0.trManaCastL.length && e.cost > 0) trOnManaCast();             // round 314: a cast that costs mana (its spell's cost) [A116]
      if (paid > 0) { if (castT > EPS && s.kind !== 'channel') S.spendAt = S.t + castT; else S.lastSpend = S.t; }   // 5-second rule (round 114)
      var eurekaCast = EUREKA !== null && eurekaAt(key, finishesAt(key));                   // Eureka! counts this cast (its cost is already cut)
      // Amplify Curse: off the GCD, next Bane of Agony +50%; 3 min cooldown. [A52] Round 153 (user): it takes that Bane of
      // Agony's final tick value after all calculations and multiplies it by 1.5 (rounds 25–152: the base value only).
      var castMult = 1;
      // Round 200 (user: "amplify curse stays up when bane of agony misses"): using it starts the 3 min cooldown; the bonus
      // stays up (S.ampUp) until a Bane of Agony LANDS (land / landExtra clear it), so a missed Bane passes it to the next.
      if (key === 'baneOfAgony' && K.amp) {
        if (!S.ampUp && S.ready('amplifyCurse') && slotGate('amplifyCurse') !== 0) {   // timeline row (round 120): held for its placed time
          S.ampUp = true; S.cds.amplifyCurse = S.t + 180; L('buff', 'amplifyCurse'); slotUsed('amplifyCurse');
        }
        if (S.ampUp) castMult = K.ampF;
      }
      if (s.shards && !(key === 'soulFire' && S.buff('decimation'))) S.shards -= s.shards;
      if (key === 'soulFire' && S.buff('decimation')) { BU.decimation = -1; bdel(B_DEC); }
      if (instantTrance) { BU.shadowTrance = -1; bdel(B_TRANCE); }
      // A cooldown starts when the cast is COMPLETE, not when it begins (round 107, user) — matters for Soul Fire, the only
      // spell with both a cast time and a cooldown. Instants: castT = 0. Pushback moves it along with the cast (takeHit).
      if (e.cd) S.cds[key] = S.t + castT + e.cd;
      row(rk).casts++;
      S.minManaCheck();
      if (logOn) L('cast', rk, { castTime: +castT.toFixed(3), gcd: +gcdT.toFixed(3), channel: s.kind === 'channel' ? s.duration : undefined,
                       eureka: eurekaCast || undefined, trance: instantTrance || undefined, timeline: fromTL || undefined, amp: castMult > 1 ? castMult : undefined,   // amp: round 316 (user: show Amplify Curse)
                       rank: s.rankPicked ? s.rank : undefined });   // round 317: a rank other than "Highest"

      S.cast = null;
      if (s.kind === 'channel') {
        var r = row(key);
        // Option wrackRecast 'carry': a Wrack cast on a running Wrack takes over the ticks the old one had left (a whole number).
        var carry = key === 'wrack' && S.wrackCarry && Math.abs(S.wrackCarry.t - S.t) < EPS ? S.wrackCarry.left : 0;
        S.wrackCarry = null;
        var chMiss = !s.aoe && missRoll(key), chRes = !s.aoe && !chMiss && binResisted(key, 0);   // Drain Soul is binary (round 239) [A128]
        if (chMiss || chRes) {
          if (carry) { res.clipped++; r.castTime -= carry; L('clip', key, { for: key }); }   // the recast missed: the old Wrack is gone
          r.misses++; if (chRes) r.resisted = (r.resisted || 0) + 1; L('miss', key, chRes ? { resisted: true } : undefined); if (fromTL) TL.turn = true; S.busyUntil = S.t; S.gcdReady = S.t + gcdT; r.castTime += gcdT; scheduleDecide(S.gcdReady); return;   // round 390: the miss costs its global cooldown ("Busy s", as a missed instant)
        }
        r.landed++;
        landS = s; landCT = 0;                                            // a channel prices as an instant (round 244: never a stale cast time)
        // Round 244 (the user's pick "Hellfire cast rolls no procs"; a public combat-log study, Warcraft Logs, Forever): every
        // effect of Hellfire's cast targets you, so it rolls nothing — no Blade of Eternal Darkness, Touch of the Grave,
        // Judgement of Wisdom, set, trinket or enchant procs (0 of 877 Judgement of Wisdom, 0 of 100 Touch of the Grave, 0 of
        // 465 Violet Meditation). Its ticks never did. Rain of Fire's cast rolls them, except Touch of the Grave. [A131]
        if (!s.castOnSelf) {
          if (IFX.length) itemOnLand(0, 0, false, s.aoe);                 // on cast (a channel prices as an instant; round 314: Rain of Fire's on 1 s), not on its ticks [A127]
          if (IFX.length && s.aoe) for (var ati = 2; ati <= NT; ati++) itemOnLand(ati, 0, true, true);   // round 265: Rain of Fire's cast on each enemy in its area (areaCastPerTarget: Kindling Stave) [A132]
          if (s.aoe && P0.trTargetL.length) for (var ati3 = 2; ati3 <= NT; ati3++) trOnAreaHits(key, ati3);   // round 390: a damage proc that rolls on each enemy (Prism of Duality, Necropile 3)
          if (TRA && s.aoe) for (var ati2 = 2; ati2 <= NT; ati2++) trOnAreaCast(key);   // round 277 (user: "yes add both"; public evidence notes of live-realm combat logs, Forever, 2026-11-27): Draconic Infused Emblem once more per extra enemy
          touchOfTheGrave(0, key);                                        // on cast, not on the channel's ticks [A29]
          jowProc(false);                                                 // [A64]
        }
        var id = ++inst;
        var nCh = e.ticks + (carry ? Math.floor(carry / s.tickEvery + 1e-6) : 0), chDur = carry ? nCh * s.tickEvery : s.duration;
        S.channel = { key: key, inst: id, snap: makeSnap(), start: S.t, end: S.t + chDur, ticks: nCh, tl: !!fromTL, idx: actIdx };   // timeline channels run to the end
        for (var i = 1; i <= nCh; i++) H.push(new Ev(S.t + i * s.tickEvery, 0, 'chanTick', key, id, i - 1, 0, null));
        S.busyUntil = S.t + chDur; S.gcdReady = S.t + gcdT;
        r.castTime += chDur - carry;                                      // the carried part was counted with the old cast
        if (logOn && carry) for (var li = log.length - 1; li >= 0; li--) if (log[li].type === 'cast') { log[li].channel = chDur; log[li].carry = +carry.toFixed(3); break; }
        scheduleDecide(chanEndAt(S.busyUntil));                           // round 288: the decision after its natural end
      } else if (castT > EPS) {
        S.busyUntil = S.t + castT; S.gcdReady = S.t + gcdT;
        row(rk).castTime += castT;
        // projectiles land `TRAVEL` s after the cast ends (round 39; the caster is free at cast end)
        var ce = new Ev(S.busyUntil + (s.projectile ? TRAVEL : 0), 1, 'castEnd', key, 0, 0, 0, new CastX(castMult, target, fromTL, castT, null, nfc));
        H.push(ce);
        S.cast = { key: key, rk: rk, full: castT, end: S.busyUntil, ev: ce, n: 0 };     // pushback (round 78)
        // Round 243 [A106]: a projectile in flight took Revelation when its cast completed — checked then (revCast).
        if (REV && s.projectile && TRAVEL > EPS) H.push(new Ev(S.busyUntil, 0, 'revCast', null, 0, 0, 0, S.cast));
        scheduleDecide(Math.max(S.busyUntil, S.gcdReady));
      } else {
        S.busyUntil = S.t; S.gcdReady = S.t + gcdT;
        row(rk).castTime += gcdT;
        var rvt = REV ? revTake(key) : false;                             // round 243: an instant takes Revelation when cast [A106]
        if (s.projectile && TRAVEL > EPS) H.push(new Ev(S.t + TRAVEL, 1, 'castEnd', key, 0, 0, 0, new CastX(castMult, target, fromTL, castT, rvt, nfc)));
        else {
          landCT = castT;
          if (!land(key, eurekaAt(key, S.t), castMult, target, rvt, nfc) && fromTL) TL.turn = true;
        }
        scheduleDecide(S.gcdReady);
      }
    }
    S.minManaCheck = function () { if (S.mana < res.minMana) res.minMana = S.mana; };

    function lifeTap(moving) {
      if (!canTap()) { res.health.blocked += 0.1; res.idle += 0.1; scheduleDecide(S.t + 0.1); return; }   // not enough health: wait for a heal (round 119)
      loseHealth(tapHp(), 'tap');
      var gain = (SPELLS.lifeTap.manaBase + stats.spi + (TRX ? trSpi() : 0)) * K.tap; // [A12]; + trinket Spirit (round 166)
      var before = S.mana;
      S.mana = Math.min(stats.maxMana, S.mana + gain);
      res.lifeTaps++; res.manaFromTaps += S.mana - before; row('lifeTap').casts++; S.tapMana += S.mana - before;
      S.busyUntil = S.t; S.gcdReady = S.t + S.gcd();
      res.tapTime = (res.tapTime || 0) + S.gcd();                           // GCD time spent on Life Tap (W3)
      if (moving) res.movingTaps = (res.movingTaps || 0) + 1;
      if (logOn) L('cast', 'lifeTap', { gain: Math.round(S.mana - before), castTime: 0, gcd: +(S.gcdReady - S.t).toFixed(3), moving: moving || undefined });
      if (P && K.energies) {   // Demonic Energies: the pet gains X% of the tap's mana. Round 406 (EV-0349; Xn: "do all of them"): the whole tap's, also what your full mana bar wasted (before: only what you gained)
        petRegen(); P.mana = Math.min(P.maxMana, P.mana + gain * K.energiesPct / 100); petWake();
      }
      scheduleDecide(S.gcdReady);
    }

    // Eureka! (Gnome): once the cooldown setting allows it (racialOk; round 302: 'doom' / 'custom' = before a filler), it is popped right before a long cast — a direct
    // spell or channel of ≥ 1.4 s — so its 8 s are not started on a DoT or an instant (rounds 42–148: none of its 3
    // charges went to one).
    // Round 88 (user): its own pop-timing option (rounds 38–87: 'any' / 'long' / 'doom') is gone — Eureka! no longer
    // affects DoTs at all (round 80), so there is nothing left to time separately. [A31]
    function eurekaPopOk(key) {
      var s = SPELLS[key], len = s.kind === 'channel' ? s.duration : S.castTime(key);
      return (s.kind === 'direct' || s.kind === 'channel') && len >= 1.4;
    }
    function useRacials(key) {
      var cd = CDR;
      if (!cd || !S.ready('racial')) return false;
      if (cd === EUREKA && key && !eurekaPopOk(key)) return false;
      S.cds.racial = S.t + cd.cd;
      if (cd.spPct) { BU.bloodFury = S.t + cd.duration; bset(B_BF); }
      if (cd.hastePct) { BU.berserking = S.t + cd.duration; bset(B_BK); }
      if (cd === EUREKA) { BU.eureka = S.t + cd.duration; bset(B_EUR); }                 // 8 s (patch 2026-10-16) [A93]
      L('racial', cd.name);
      return true;
    }

    // ---------- pet actor [A26][A45][A46] ----------
    // Pet spell power = cfg.petSpPct (default 10%, measured in Forever, round 31) of the Warlock's spell power (incl. Blood
    // Fury and the potion; since round 244 generic + the better school, petOwnerSp) + Demonic Knowledge's bonus in full (it
    // names the pet). Pet spell hit = Warlock hit (melee: 8/17 of it, A99); pet crit = cfg.petCrit (round 244: live = its own
    // + your gear's crit; rounds 31–243 the Warlock's sheet crit), ×1.5. Not affected by ISB / Shadow and Flame / Spell Pierce.
    // Pet mana: its pool, regen mp5PerOwnerInt × your Int / 5 a second (round 244) [A45].
    // Each pet gets a generation number; its scheduled events carry it, so a pet swapped out mid-fight (round 35) stops.
    var P = null, petGen = 0;
    function makePet(key) {
      if (!key || !cfg.options.includePetDamage) return null;
      var pc = cfg.pets[key];
      var p = { key: key, c: pc, maxMana: pc.mana * (1 + tv('felVitality', 'manaPct') / 100), lastRegen: S.t, lashReady: 0, gen: ++petGen };
      p.regenAdd = P0.petEquip.reduce(function (a, q) { return a + (q.petMp5 && (!q.pet || q.pet === key) ? q.petMp5 / 5 : 0); }, 0);   // Pimgib's Collar (round 209)
      // Round 244 (the user's pick "Imp regen from your Int") [A45]: mp5PerOwnerInt × your Intellect as MP5 — per second / 5,
      // all the time (MP5: no 5-second rule); the Felhunter (share never read) keeps manaRegen per second.
      p.regen = (pc.mp5PerOwnerInt != null ? pc.mp5PerOwnerInt * stats.int / 5 : pc.manaRegen || 0) + p.regenAdd;
      res.petRegen = p.regen;                                             // mana a second of the last demon summoned (round 244; tests)
      p.mana = p.maxMana;
      p.fsUntil = 0;                                                      // round 330: Fire Shield on the tank until (FS) [A139]
      return p;
    }
    P = makePet(build.pet);
    // Exposed to rotation conditions.
    S.petManaPct = function () { if (!P) return 100; petRegen(); return 100 * P.mana / P.maxMana; };
    S.petSpellCost = function () { return P && P.c.spell ? P.c.spell.cost : Infinity; };
    S.petMana = function () { if (!P) return Infinity; petRegen(); return P.mana; };
    // Round 168: the mana the rest of the fight needs at the rate it has gone down so far (Life Tap's own mana left out);
    // the first 6 s have no rate yet (the opening DoTs): everything counts as needed.
    S.manaStart = stats.maxMana; S.tapMana = 0;
    S.manaNeedLeft = function () { if (S.t < 6) return Infinity; return Math.max(0, (S.manaStart - S.mana + S.tapMana) / S.t) * S.remaining; };
    // Free mana that is ready and would come by itself as your mana falls (round 168): Innervate / Mana Tide (below 50%),
    // a mana potion or rune and a mana trinket (once their amount is missing). The mana level it comes at, or 0.
    S.freeManaLevel = function () {
      var lv = 0, mx = stats.maxMana, i, l;
      for (i = 0; i < manaBuffs.length; i++) if (manaBuffs[i].left > 0 && S.t >= manaBuffs[i].until - EPS) lv = Math.max(lv, 0.5 * mx);
      for (i = 0; i < manaItems.length; i++) if (S.ready(manaCds[i])) lv = Math.max(lv, mx - (manaItems[i].manaRestore.amount || mx * manaItems[i].manaRestore.pct / 100));
      for (i = 0, l = P0.trManaL; i < l.length; i++) if (l[i].pol !== 'never' && S.ready(l[i].cdk)) lv = Math.max(lv, mx - l[i].amt);
      return lv;
    };
    S.tapGain = function () { return (SPELLS.lifeTap.manaBase + stats.spi + (TRX ? trSpi() : 0)) * K.tap; };
    S.maxMana = stats.maxMana;
    function petRegen() { P.mana = Math.min(P.maxMana, P.mana + P.regen * (S.t - P.lastRegen)); P.lastRegen = S.t; }   // round 244: P.regen (makePet)
    function petMult(school) {
      var m = K.unholy * stats.mult.all;                                                               // Soul Link lives in mult.all
      var cmd = P0.cmd; if (cmd) m *= 1 + cmd.value / 100;                              // Command (Orc), patch notes of 2026-10-26 [A100]
      if (P0.trPetL.length) m *= trPet();                                                               // The Black Book (round 166)
      if ((build.pet === 'succubus' && school === 'shadow') || (build.pet === 'imp' && school === 'fire'))
        m *= K.md;
      if (school !== 'physical' && BU.coe > S.t + EPS) m *= K.coe;
      return m;
    }
    // Round 239 [A128]: a demon's spell against the boss's resistance after Curse of the Elements (no Spell Pierce /
    // Penetration of yours). R.pet rolls only while resistance is left, so the dice stay as they were when it is 0.
    var petResC = P0.petResC;                                            // [without / with Curse of the Elements] by attack and school
    function petRes(school, pk) {
      var coe = BU.coe > S.t + EPS, m = petResC[pk] || (petResC[pk] = {}), l = m[school] || (m[school] = [null, null]), i = coe ? 1 : 0;
      return l[i] || (l[i] = profileOf(P0, WL.petResist(cfg, school, coe, pk)));
    }
    function petResRoll(pr) {
      if (!pr.roll) return 1;                                   // round 241: a single 75% step still counts [A130]
      var x = R.pet(), i = 0, n = pr.n - 1, c = pr.c;
      while (i < n && !(x < c[i])) i++;
      return pr.f[i];
    }
    function warlockSpNow() { return (stats.sp + potSp() + (TRX ? trSp(null) : 0)) * (BU.bloodFury > S.t + EPS ? K.bf : 1); }
    // Round 244 (the user's pick "The small ones") [A26]: what a demon takes its tenth (and its attack power) from is your school
    // total — generic + the better of your Shadow / Fire spell power (cfg.petSchoolSp; rounds 31–243 generic only), live.
    function petOwnerSp() {
      if (cfg.petSchoolSp === false) return warlockSpNow();
      var best = 0, ts = TRX ? trSp(null) : 0;
      best = Math.max(best, (stats.schoolSp.shadow || 0) + (TRX ? trSp('shadow') - ts : 0));
      best = Math.max(best, (stats.schoolSp.fire || 0) + (TRX ? trSp('fire') - ts : 0));
      return (stats.sp + best + potSp() + ts) * (BU.bloodFury > S.t + EPS ? K.bf : 1);
    }
    function petSp() { return petOwnerSp() * (cfg.petSpPct != null ? cfg.petSpPct : 100) / 100 + (stats.dkSp || 0); }   // [A26][A27] pet spells
    // Round 244 (the user's pick "Demon crit as live") [A95]: cfg.petCrit.fromOwner false (live) = the demon's own crit + your
    // gear's "+X% crit" (stats.gearCritPct); true (announced, not live; rounds 152–243) = your spell crit. melee: its own melee crit.
    var PCRIT = cfg.petCrit || { fromOwner: true, ownMeleePct: 0, ownSpellPct: 0 };
    // Round 390 (the user): your temporary crit and hit reach the demon too (Weakness Analyzer, Golden Banana's Intellect; Eye of the Beast:
    // spells in full, melee at its 8/17). Not a debuff for your own spells on the target (Blackhand's Breadth), nor crit of one kind of spell.
    function petCritPct(melee) { return PCRIT.fromOwner ? stats.critPct + (TRX ? trCrit(null, 2) : 0) : (melee ? PCRIT.ownMeleePct : PCRIT.ownSpellPct) + (stats.gearCritPct || 0); }
    function petKey(k) { return k === 'firebolt' ? 'pet:firebolt' : k === 'lashOfPain' ? 'pet:lashOfPain' : 'pet:' + k; }
    function petSpellHit(sp) {
      var key = petKey(sp.key), r = row(key);
      r.casts++;
      var hx = R.pet() * 100; if (!(CHH_ON && CHH[key]) && hx >= (TRX ? hitNow() : stats.hitPct)) { r.misses++; L('miss', key); return; }   // cheat mode (round 166)
      var ppr = petRes(sp.school, sp.key);                               // round 239 [A128]: the boss's resistance, none of your Pierce
      if (ppr.landP < 1 && !(CHH_ON && CHH[key]) && R.pet() >= ppr.landP) { r.misses++; r.resisted = (r.resisted || 0) + 1; L('miss', key, { resisted: true }); return; }   // Firebolt is binary
      r.landed++;
      jowProc(true);                                                     // pet attack on the judged boss → pet mana [A64]
      // Improved Imp = "Modifies Damage/Healing Done" on Firebolt (whole hit); Improved Sayaad = "Modifies Spell
      // Effectiveness" on Lash of Pain → base value only, like Amplify Curse (round 43, A68). Unholy Power scales the
      // pet's passive damage aura → a separate multiplier (petMult).
      var base = sp.base * (sp.key === 'lashOfPain' ? K.sayaad : 1);
      var amt = (base + sp.coef * petSp()) * petMult(sp.school);
      if (sp.key === 'firebolt') amt *= K.imp;
      if (DRG && sp.school === 'fire') amt += fbAdd(sp.coef);               // round 332: Flame Buffet's stacks at the spell's coefficient [A147]
      var pm = petResRoll(ppr); amt *= pm;                               // Lash of Pain: partial resists (round 239)
      var cx = R.pet() * 100, crit = !!(CHC_ON && CHC[key]) || cx < petCritPct(false);   // the demon's spell crit (round 244, petCrit; rounds 31–243 your crit) [A26][A95]; cheat mode (round 166)
      if (crit) amt *= cb.critMultiplier;
      deal(key, amt, crit, false);
      if (logOn) L('pet', key, Object.assign({ dmg: Math.round(amt), crit: crit }, pm < 1 ? { resistPct: Math.round((1 - pm) * 100) } : {}, DRG ? fbLog(sp.school) : null));
      brandProc();
    }
    // Demonic Brand: a landed pet attack on a branded target spends a charge and adds bonus damage (cannot miss, no crit).
    // Scales with the Warlock's Shadow spell power and the pet's damage modifiers — the same petMult as every other pet
    // hit: Unholy Power, Soul Link (+3%, since round 42 — was missing), Master Demonologist, Curse of the Elements.
    // School follows the pet (Imp = Fire, Succubus = Shadow). [A51]
    function brandProc() {
      if (!(BU.brand > S.t + EPS) || !(S.brandCharges > 0)) return;
      S.brandCharges--;
      var db = cfg.demonicBrand, school = build.pet === 'imp' ? 'fire' : 'shadow';
      var m = petMult(school);
      // Round 314 (a public combat-log study: Blood Fury raises a single school's spell damage by 10% too) [A32][A51]: Blood Fury
      // multiplies the Shadow-only part as well (rounds 51–313: warlockSpNow() + Shadow spell power, the Shadow part unscaled).
      // Round 390: a trinket's Shadow-only spell power too (Frozen Heart of the Mountain): trSp('shadow').
      var bsp = (stats.sp + (stats.schoolSp.shadow || 0) + potSp() + (TRX ? trSp('shadow') : 0)) * (BU.bloodFury > S.t + EPS ? K.bf : 1);
      if (DRG && school === 'fire') bsp += drgStacks() * FBK;             // round 332: Flame Buffet's stacks count as spell power of its school [A147]
      var amt = ((db.baseMin + db.baseMax) / 2 + db.shadowSpCoef * bsp) * m;
      var bm = petResRoll(petRes(school, 'brand')); amt *= bm;          // partial resists (round 239) [A128]
      deal('pet:brand', amt, false, false); row('pet:brand').casts++;
      if (logOn) L('pet', 'pet:brand', Object.assign({ dmg: Math.round(amt) }, bm < 1 ? { resistPct: Math.round((1 - bm) * 100) } : {}, DRG ? fbLog(school) : null));
    }
    // Round 390: a demon out of mana waits for its regeneration — and mana that comes meanwhile (your Life Tap with Demonic Energies, Judgement
    // of Wisdom) shortens the wait. Before, it slept the wait planned at its start.
    function petSleep(cost, wait) {
      res.petOomTime += Math.min(wait, dur - S.t);
      P.oomEv = evGen(S.t + wait, 2, 'petAct', P.gen); P.oomCost = cost; H.push(P.oomEv);
    }
    function petWake() {
      var o = P.oomEv; if (!o || o.gen !== P.gen || !(o.t > S.t + EPS)) return;
      var wait = P.mana + 1e-6 >= P.oomCost ? 0 : P.regen > 0 ? (P.oomCost - P.mana) / P.regen : dur;
      if (!(S.t + wait < o.t - EPS)) return;
      res.petOomTime -= Math.min(o.t, dur) - Math.min(S.t, dur);
      o.gen = -1; petSleep(P.oomCost, wait);              // gen −1: the old event does nothing
    }
    // Round 406 (2027-01-01, a public combat-log study, EV-0187: 227 Warlocks' Imps, about 78,000 Firebolts; Xn: "do all of them") [A26]: a demon
    // picks its next spell only every WL.PET_STEP_S. A Firebolt of more than 1.62 s therefore goes out every 2.43 s (three steps), a shorter
    // one every 1.62 s; Lash of Pain every 12.15 s. Before: each Firebolt right after the last. The steps are counted from the pull (ASSUMED).
    function petAct() {                                   // spell-casting decision (Firebolt spam / Lash on cooldown)
      if (!P || !P.c.spell || S.t >= dur - EPS) return;   // no new pet actions at/after the end of the fight
      var stp = WL.petStepAt(S.t); if (stp > S.t + 1e-6) { H.push(evGen(stp, 2, 'petAct', P.gen)); return; }   // round 406: only on a step
      petRegen();
      var sp = P.c.spell;
      if (FS && P.key === 'imp' && P.fsUntil <= S.t + EPS && fireShieldCast()) return;   // round 330 [A139]
      if (sp.cd && P.lashReady > S.t + EPS) { H.push(evGen(P.lashReady, 2, 'petAct', P.gen)); return; }
      if (P.mana + 1e-6 < sp.cost) {                      // out of mana: wait for regen (round 383: a small tolerance for rounding)
        var wait = P.regen > 0 ? Math.max(0.1, (sp.cost - P.mana) / P.regen) : dur;   // round 244: its own regen (with Pimgib's Collar)
        petSleep(sp.cost, wait); return;
      }
      P.mana -= sp.cost;
      if (sp.cd) P.lashReady = S.t + sp.cd;
      if (sp.cast) {                                       // rounds 359, 401: ÷ your haste factor (haste, Berserking, world buff) [A152]
        var pct = sp.cast / S.hasteFactor();
        H.push(evGen(S.t + pct + (sp.projectile ? TRAVEL : 0), 1, 'petLand', P.gen)); H.push(evGen(S.t + pct, 2, 'petAct', P.gen));
      }
      else { petSpellHit(sp); H.push(evGen(P.lashReady || S.t + 1.5, 2, 'petAct', P.gen)); }
    }
    // Windfury Totem (extra attacks) and Flametongue Totem (a Fire hit per swing) were here in rounds 124–148; since the
    // patch of 2026-10-16 they only affect players (user). [A93]
    function petSwing() {
      if (S.t >= dur - EPS) return;
      petMeleeAttack('pet:melee', R.pet() * 100);
      H.push(evGen(S.t + P.c.melee.swing / petSwingSpeed(), 0, 'petSwing', P.gen));   // rounds 359, 401: ÷ your attack haste, Berserking and world buff [A152]
    }
    function petMeleeAttack(rk, roll) {                  // one swing; true if it landed
      var m = P.c.melee, r = row(rk), tb = cb.petMelee;
      r.casts++;
      // One-roll attack table (round 42) [A46]: miss (8% − pet melee hit; pet melee hit = 8/17 of your spell hit above the
      // base, round 158; nothing ignored since round 159 [A99]) → dodge 6.5% →
      // glancing 40% at 65% damage → crit (your spell crit − 4.8%; round 152, user: nothing of her own — rounds 75–151 her
      // own 7.52% + your melee crit from Agility) [A95] → hit.
      var hitBonus = WL.petMeleeHit(stats, cb) + (TRX ? trHitPct() * (tb.hitFromSpell != null ? tb.hitFromSpell : 1) : 0);   // round 390: + temporary hit
      var miss = Math.max(0, tb.missPct - hitBonus), dodge = tb.dodgePct;
      var critCh = Math.max(0, (m.critPct || 0) + (m.inheritSpellCrit ? petCritPct(true) : 0) - tb.critSuppressionPct);   // round 244: the demon's crit (petCrit) [A95]
      if (CHH_ON && CHH[rk]) { miss = 0; dodge = 0; }                                   // cheat mode (round 166): every swing lands (glancing blows stay)
      if (CHC_ON && CHC[rk]) critCh = 100;                                            // … and every one that is not a glancing blow crits
      if (roll >= miss + dodge) {
        r.landed++;
        jowProc(true);                                                   // [A64]
        var dps = m.baseDps + m.apPerSp * petOwnerSp() / m.apPerDps;                                    // [A46] own AP rule; your school total (round 244)
        var amt = dps * m.swing * (1 - armorRed) * petMult('physical') * (m.dmgPct != null ? m.dmgPct / 100 : 1);   // [A54] boss armor − debuffs; the Voidwalker's melee halved (round 244) [A46]
        var glance = roll < miss + dodge + tb.glancePct;
        var crit = !glance && ((CHC_ON && CHC[rk]) || roll < miss + dodge + tb.glancePct + critCh);
        if (glance) { amt *= tb.glanceDmgPct / 100; r.glances++; }
        if (crit) amt *= 2;
        deal(rk, amt, crit, false);
        brandProc();
        return true;
      }
      r.misses++; return false;
    }
    // ---------- the Imp's Fire Shield on the tank (round 330) [A139] ----------
    // User: "implement the talents that haven't been implemented yet" → "do all". With fight.fireShield on, the tank (in your
    // group) wears your Imp's Fire Shield while the Imp is out. The boss lands a melee hit on the tank every fight.tankHitEvery
    // s (the first at a random moment of the first interval; own random stream R.tank), and each hit while the shield is up
    // deals its Fire damage to the boss: cfg.pets.imp.fireShield.dmg × (1 + Improved Imp) × the demon's multipliers (petMult:
    // Unholy Power, Soul Link, Command, The Black Book, Master Demonologist, Curse of the Elements), partially resisted like
    // Demonic Brand. No spell power, no hit roll, no crit; not copied by Bane of Havoc, spends no Demonic Brand charge. The
    // shield is up from the pull (cast before it) for its duration; then the Imp casts it again before its next Firebolt
    // (its mana, one GCD). An Imp summoned mid-fight casts it first. Gone with the Imp (Demonic Sacrifice, a swap away).
    var FS = cfg.fight.fireShield && cfg.fight.tankHitEvery > 0 && cfg.pets.imp && cfg.pets.imp.fireShield ? cfg.pets.imp.fireShield : null;
    var FS_EVERY = FS ? +cfg.fight.tankHitEvery : 0, FS_K = 1 + tv('improvedImp', 'fireShield') / 100;
    if (FS && P && P.key === 'imp') P.fsUntil = FS.duration;              // cast before the pull
    function fireShieldCast() {                                           // true if the Imp's next action is taken care of
      petRegen();
      if (P.mana < FS.cost) {                                             // waits for the mana, as for a Firebolt
        var w = P.regen > 0 ? Math.max(0.1, (FS.cost - P.mana) / P.regen) : dur;
        petSleep(FS.cost, w); return true;
      }
      P.mana -= FS.cost; P.fsUntil = S.t + FS.duration;
      res.fireShieldCasts = (res.fireShieldCasts || 0) + 1;              // casts in the fight (the one before the pull not counted)
      H.push(evGen(S.t + FS.gcd, 2, 'petAct', P.gen));
      return true;
    }
    function fsResRoll(pr) {                                              // petResRoll on the shield's own stream
      if (!pr.roll) return 1;
      var x = R.tank(), i = 0, n = pr.n - 1, c = pr.c;
      while (i < n && !(x < c[i])) i++;
      return pr.f[i];
    }
    function tankHit() {
      if (!P || P.key !== 'imp' || !(P.fsUntil > S.t + EPS)) return;
      var amt = FS.dmg * FS_K * petMult(FS.school);
      var fm = fsResRoll(petRes(FS.school, 'fireShield')); amt *= fm;
      var r = row('pet:fireShield'); r.casts++; r.landed++;
      deal('pet:fireShield', amt, false, false);
      if (logOn) L('pet', 'pet:fireShield', Object.assign({ dmg: Math.round(amt) }, fm < 1 ? { resistPct: Math.round((1 - fm) * 100) } : {}));
    }

    // ---------- mid-fight pet swap (round 35, A63) ----------
    // At execute: Demonic Sacrifice on the active pet (off the GCD; its buff replaces the old sacrifice buff), Fel
    // Domination (off the GCD), summon the other demon (10 s − 6 s Fel Domination − 2/4 s Master Summoner; one GCD).
    // Afterwards the build's pet / sacrifice are changed and the static stats and spell values are rebuilt, so every
    // multiplier (sacrifice, Master Demonologist, Soul Link, Demonic Knowledge) follows the new setup; running DoTs keep
    // their snapshot but tick with the new multipliers.
    var PS = cfg.petSwap || null;
    S.swapped = false;
    S.canSwap = function (to) {
      var gs = slotGate('petSwap');                                 // timeline row (round 120): its placed time replaces "at execute"
      return !!PS && !S.swapped && !!build.pet && build.pet !== to && (gs === 1 || (gs === 2 && !(ACT_TL && ACT_TL.petSwap) && S.targetHpPct < cfg.fight.executePct)) &&
        tv('felDomination') > 0 && tv('demonicSacrifice') > 0 && tv('demonicPact') > 0 && S.ready('felDomination');
    };
    function summonCost(to) {
      var ms = tv('masterSummoner'), red = PS.felDom.costRedPct + (ms ? PS.masterSummoner.costRedPct[ms - 1] : 0);
      return WL.WARLOCK_BASE_60.mana * PS.summonCostPctBase[to] / 100 * Math.max(0, 1 - red / 100);
    }
    function summonCast(to) { var ms = tv('masterSummoner'); return Math.max(0, PS.summonCast - PS.felDom.castRed - (ms ? PS.masterSummoner.castRed[ms - 1] : 0)); }
    function rebuild(b) {
      build = b; S.build = b;
      stats = WL.computeStats(b, raceKey, cfg); table = WL.buildSpellTable(b, stats, cfg);
      HF0 = (1 + stats.hastePct / 100) * (stats.speedMult || 1); HF1 = HF0 * K.bk; S.prio = WL.prioOf(b);   // round 359: × speedMult [A153]
      PF0 = (1 + stats.attackHastePct / 100) * (stats.speedMult || 1); PF1 = PF0 * K.bk;                  // rounds 359, 401 [A152]
      S.maxMana = stats.maxMana; S.mana = Math.min(S.mana, stats.maxMana);
    }
    function doSwap(to) {
      var cost = summonCost(to);
      if (S.mana < cost) { lifeTap(); return; }
      var from = build.pet, nb = JSON.parse(JSON.stringify(build));
      S.swapped = true; res.swapAt = S.t; slotUsed('petSwap');
      nb.sacrifice = from; nb.pet = null; P = null; rebuild(nb);                 // 1. Demonic Sacrifice (off the GCD)
      L('cast', 'demonicSacrifice', { castTime: 0, gcd: 0, pet: from });
      S.cds.felDomination = S.t + PS.felDom.cd;                                   // 2. Fel Domination (off the GCD)
      L('cast', 'felDomination', { castTime: 0, gcd: 0 });
      S.mana -= cost; S.minManaCheck();                                           // 3. summon: one GCD
      if (P0.trManaCastL.length && cost > 0) trOnManaCast();                     // round 314: a summon costs mana [A116]
      if (cost > 0) S.lastSpend = S.t;
      var castT = summonCast(to) / S.hasteFactor(), gcdT = S.gcd();
      S.busyUntil = S.t + castT; S.gcdReady = S.t + gcdT;
      L('cast', 'summon:' + to, { castTime: +castT.toFixed(3), gcd: +gcdT.toFixed(3), cost: Math.round(cost) });
      if (castT > EPS) H.push(new Ev(S.busyUntil, 1, 'summonEnd', to, 0, 0, 0, null));
      else finishSummon(to);
      scheduleDecide(Math.max(S.busyUntil, S.gcdReady));
    }
    function finishSummon(to) {
      var nb = JSON.parse(JSON.stringify(build)); nb.pet = to; rebuild(nb);
      P = makePet(to);
      if (P && P.c.spell) H.push(evGen(S.t, 2, 'petAct', P.gen));
      if (P && P.c.melee) H.push(evGen(S.t, 0, 'petSwing', P.gen));
      petBack();                                                                   // round 330e: full health, its utility spells [A142]
      L('summon', 'pet_' + to);
    }

    // ---------- demon health and demon abilities (round 330e, user: "i want all talents to be implemented") [A142] ----------
    // Health: a demon starts with WL.petMaxHealth ((base + perOwnerSta × your Stamina) × (1 + Fel Vitality)). It loses health
    // to fight.petDmgTaken a second (Physical: one hit a second from 1 s; Master Demonologist's Voidwalker part lowers it) and to
    // Soul Link's share of the damage you take (your Hellfire, Demonic Rune and Goblin Sapper, before Molten Skin; Magic: the
    // Felhunter's Master Demonologist part lowers it). Demonic Energies heals it for 8 / 15% of all damage you deal (not the
    // demon's own, not Bane of Havoc's copy), Health Funnel and Devour Magic heal it too. At 0 health it dies: its attacks end
    // and the build is rebuilt without a demon (Soul Link, Demonic Knowledge, Master Demonologist end — as at a pet swap's
    // sacrifice). fight.petResummon: it is summoned again at your next decision — the summon of the mid-fight pet swap (10 s
    // cast, − 6 s and half the mana with Fel Domination when it is ready, − Master Summoner), only if that cast ends at least 1 s
    // before the boss dies (a summon is not pushed back). A summoned demon comes with full health and mana.
    // Utility spells on autocast (each off unless its setting is on): Voidwalker Torment / Suffering (threat for the demon),
    // Sacrifice below fight.petSacrificeBelow % health (a shield on you; the Voidwalker dies), Felhunter Tainted Blood / Spell
    // Lock (counted, no effect on a boss) and Devour Magic (fight.petDevourPerMin effects to devour), Succubus Soothing Kiss
    // (lowers her threat). Each costs the demon's mana when the game's spell does; none changes the demon's damage. They are cast
    // as soon as they are ready and the demon has the mana, besides its attacks (no demon global cooldown). Never cast in the
    // fight: Consume Shadows and Lesser Invisibility (out of combat only), Seduction (humanoids only, damage breaks it), Paranoia
    // (passive stealth detection).
    var PH = cfg.petHealth || null, PA = cfg.petAbilities || {}, FT = cfg.fight;
    var PDT = PH && FT.petDmgTaken > 0 ? +FT.petDmgTaken : 0;
    var RESUMMON = FT.petResummon !== false && !!PS && !!WL.WARLOCK_BASE_60;
    var PEN = tv('demonicEnergies', 'healPct') / 100;                              // Demonic Energies' heal share
    var SAC_BELOW = FT.petSacrificeBelow > 0 ? Math.min(100, +FT.petSacrificeBelow) : 0;
    var DEVOUR = FT.petDevourPerMin > 0 ? 60 / FT.petDevourPerMin : 0;             // seconds between two effects to devour
    var IVW = 1 + tv('improvedVoidwalker', 'effectPct') / 100, IFH = 1 + tv('improvedFelhunter', 'effectPct') / 100, IKISS = 1 + tv('improvedSayaad', 'kissPct') / 100;
    var HFN = SPELLS.healthFunnel || null, IHF = { heal: 1 + tv('improvedHealthFunnel', 'healPct') / 100, cost: 1 - tv('improvedHealthFunnel', 'costRedPct') / 100,
      threat: 1 - tv('improvedHealthFunnel', 'threatRedPct') / 100, any: tv('improvedHealthFunnel') > 0 };
    var PDOWN = null, PDEAD_AT = null, SHIELD = null, devourDue = 0;
    var ph = res.petHealth = { max: 0, min: Infinity, end: 0, taken: 0, link: 0, energies: 0, funnel: 0, devour: 0, deaths: 0, sacrifices: 0, firstDeath: null,
      resummons: 0, deadTime: 0, absorbed: 0, pushShielded: 0, threat: 0 };
    var UT = { imp: [], succubus: [], felhunter: [], voidwalker: [] };
    if (FT.petTaunt && PA.torment) UT.voidwalker.push({ k: 'torment', a: PA.torment });
    if (FT.petTaunt && PA.suffering) UT.voidwalker.push({ k: 'suffering', a: PA.suffering });
    if (FT.petTaintedBlood && PA.taintedBlood) UT.felhunter.push({ k: 'taintedBlood', a: PA.taintedBlood, cd: PA.taintedBlood.duration });   // kept up: cast again when it runs out
    if (DEVOUR && PA.devourMagic) UT.felhunter.push({ k: 'devourMagic', a: PA.devourMagic, need: function () { return devourDue > 0; } });
    if (FT.petSpellLock && PA.spellLock) UT.felhunter.push({ k: 'spellLock', a: PA.spellLock, cd: Math.max(0, PA.spellLock.cd - tv('improvedFelhunter', 'spellLockCdRed')) });
    if (FT.petSoothingKiss && PA.soothingKiss) UT.succubus.push({ k: 'soothingKiss', a: PA.soothingKiss });
    // Exposed to rotation conditions: the demon's health in % of its maximum (0 without a demon).
    S.petHpPct = function () { return P && P.maxHp > 0 ? 100 * P.hp / P.maxHp : 0; };
    function petHpInit(p) { p.maxHp = WL.petMaxHealth(cfg, p.key, stats, build); p.hp = p.maxHp; p.hurt = false; p.ucd = {}; p.utok = 0; if (!ph.max) ph.max = p.maxHp; }
    function petStart() {                                                         // before the first event
      if (P) petHpInit(P);
      if (PDT) H.push(ev0(1, 0, 'petHurt'));
      if (DEVOUR) H.push(ev0(DEVOUR, 0, 'petMagic'));
      petUtilAt(0);
    }
    function petBack() {                                                          // a demon was summoned (pet swap or resummon)
      if (PDEAD_AT !== null) { ph.deadTime += S.t - PDEAD_AT; PDEAD_AT = null; }
      if (P) { petHpInit(P); petUtilAt(S.t); }
    }
    function petHurt(amt, src) {                                                  // src: 'taken' (fight setting) | 'link' (Soul Link)
      if (!P || !(P.maxHp > 0) || !(amt > 0)) return;
      P.hp -= amt; ph[src] += amt; P.hurt = true;
      if (P.hp < ph.min) ph.min = Math.max(0, P.hp);
      if (P.hp <= 0) { petDie(false); return; }
      if (SAC_BELOW && P.key === 'voidwalker' && PA.sacrifice && P.hp < P.maxHp * SAC_BELOW / 100) petSacrifice();
    }
    function petHeal(amt, src) {
      if (!P || !(P.hp < P.maxHp) || !(amt > 0)) return 0;
      var b = P.hp; P.hp = Math.min(P.maxHp, P.hp + amt); ph[src] += P.hp - b;
      return P.hp - b;
    }
    // Soul Link: "30% of all damage taken by the caster is taken by your … Demon instead" — `taken` is what you took after
    // Molten Skin and Soul Link (selfTakenMult); the demon takes the raw damage × 30%.
    function petLink(taken) {
      if (!P || !stats.petActive || !(tv('soulLink') > 0) || !(taken > 0)) return;
      var amt = taken / selfTakenMult() * tv('soulLink', 'toPetPct') / 100;
      if (P.key === 'felhunter') amt *= 1 - tv('masterDemonologist', 'schoolPct') / 100;   // Magic damage taken −2 … 10%
      petHurt(amt, 'link');
    }
    function petDie(sac) {
      var from = P.key; P.hp = 0;
      if (sac) ph.sacrifices++; else { ph.deaths++; if (ph.firstDeath === null) ph.firstDeath = S.t; }
      L('petDeath', 'pet_' + from, sac ? { sacrifice: true } : undefined);
      if (S.channel && S.channel.key === 'healthFunnel') funnelStop('dead');
      P = null; PDEAD_AT = S.t;
      var nb = JSON.parse(JSON.stringify(build)); nb.pet = null; rebuild(nb);   // Soul Link, Demonic Knowledge, Master Demonologist end
      if (RESUMMON) PDOWN = from;
    }
    // Resummon (decide): true when it acted (the summon, or a Life Tap for its mana).
    function resummonStep() {
      if (!PDOWN || S.t >= dur - EPS) return false;
      var to = PDOWN, fd = tv('felDomination') > 0 && S.ready('felDomination'), ms = tv('masterSummoner');
      var red = (fd ? PS.felDom.costRedPct : 0) + (ms ? PS.masterSummoner.costRedPct[ms - 1] : 0);
      var cost = WL.WARLOCK_BASE_60.mana * (PS.summonCostPctBase[to] || 100) / 100 * Math.max(0, 1 - red / 100);
      var castT = Math.max(0, PS.summonCast - (fd ? PS.felDom.castRed : 0) - (ms ? PS.masterSummoner.castRed[ms - 1] : 0)) / S.hasteFactor();
      if (S.t + castT > dur - 1) { PDOWN = null; return false; }                // the boss dies first: no summon
      if (MV && castT > EPS && (isMoving(S.t) || S.t + castT > (Math.floor((S.t + EPS) / MV.every) + 1) * MV.every + EPS)) return false;   // moving: later
      if (S.mana < cost) { if (!canTap()) return false; lifeTap(); return true; }
      PDOWN = null; ph.resummons++;
      if (fd) { S.cds.felDomination = S.t + PS.felDom.cd; L('cast', 'felDomination', { castTime: 0, gcd: 0 }); }
      S.mana -= cost; S.minManaCheck();
      if (P0.trManaCastL.length && cost > 0) trOnManaCast();
      if (cost > 0) S.lastSpend = S.t;
      var gcdT = S.gcd();
      S.busyUntil = S.t + castT; S.gcdReady = S.t + gcdT;
      L('cast', 'summon:' + to, { castTime: +castT.toFixed(3), gcd: +gcdT.toFixed(3), cost: Math.round(cost), resummon: true });
      if (castT > EPS) H.push(new Ev(S.busyUntil, 1, 'summonEnd', to, 0, 0, 0, null));
      else finishSummon(to);
      scheduleDecide(Math.max(S.busyUntil, S.gcdReady));
      return true;
    }
    // Health Funnel (data/spells.js healthFunnel): a channel that heals the demon every tick and costs you health — healthCost when
    // it starts, healthPerTick at every tick (both × (1 − Improved Health Funnel's cut)); the heal × (1 + its bonus). Without
    // Improved Health Funnel it cannot be cast on a demon at full health. Started only when the whole channel is affordable
    // (counting the heals due during it, as Hellfire); it stops at a tick when the demon is full, when you could not pay the
    // next tick, or when the demon dies. A channel: no Spirit regeneration while it runs, hits push it back (25% each); it is
    // not cut for spells higher in the priority. Threat: healing threat (half the health healed) × threatPct × (1 − Improved
    // Health Funnel's threat cut) × your threat factors.
    function funnelOk() {
      if (!P || !(P.maxHp > 0) || !HFN || !table.healthFunnel) return false;
      if (!IHF.any && P.hp >= P.maxHp - EPS) return false;
      if (!canCastNow('healthFunnel')) return false;
      var n = Math.round(HFN.duration / HFN.tickEvery);
      return S.health + healsDue(S.t + HFN.duration) > (HFN.healthCost + HFN.healthPerTick * n) * IHF.cost;
    }
    function startFunnel(idx) {
      var up = HFN.healthCost * IHF.cost, gcdT = S.gcd(), id = ++inst, n = Math.round(HFN.duration / HFN.tickEvery), r = row('healthFunnel');
      loseHealth(up, 'funnel');
      r.casts++; r.landed++; r.castTime += HFN.duration;
      S.cast = null;
      S.channel = { key: 'healthFunnel', inst: id, snap: null, start: S.t, end: S.t + HFN.duration, ticks: n, tl: false, idx: idx, funnel: true };
      for (var i = 1; i <= n; i++) H.push(new Ev(S.t + i * HFN.tickEvery, 0, 'funnelTick', 'healthFunnel', id, i - 1, 0, null));
      S.busyUntil = S.t + HFN.duration; S.gcdReady = S.t + gcdT;
      L('cast', 'healthFunnel', { castTime: 0, gcd: +gcdT.toFixed(3), channel: HFN.duration, health: Math.round(up) });
      scheduleDecide(chanEndAt(S.busyUntil));
    }
    function funnelTick(ev) {
      var c = S.channel;
      if (!c || c.inst !== ev.inst || ev.t > c.end + EPS) return;                 // stopped, or cut by pushback
      var per = HFN.healthPerTick * IHF.cost;
      if (!P) { funnelStop('dead'); return; }
      if (S.health <= per) { funnelStop('health'); return; }
      loseHealth(per, 'funnel');
      var got = petHeal(HFN.healTick * IHF.heal, 'funnel'), th = got * 0.5 * HFN.threatPct / 100 * IHF.threat * THREAT_ALL, r = row('healthFunnel');
      r.ticks++; r.threat += th; res.threat += th;
      L('petHeal', 'healthFunnel', { heal: Math.round(got), health: Math.round(per) });
      if (ev.i === c.ticks - 1) { noteChanEnd(S.t); S.channel = null; return; }
      if (P.hp >= P.maxHp - EPS) funnelStop('full');
    }
    function funnelStop(why) {
      var c = S.channel; S.channel = null;
      row('healthFunnel').castTime -= Math.max(0, c.end - S.t);
      S.busyUntil = S.t; L('clip', 'healthFunnel', { for: why });
      scheduleDecide(Math.max(S.t, S.gcdReady));
    }
    // Voidwalker Sacrifice: the shield absorbs damage you take (loseHealth 'self') and stops pushback while it holds.
    function petSacrifice() {
      var a = PA.sacrifice;
      SHIELD = { left: a.absorb * IVW, until: S.t + a.duration };
      row('pet:sacrifice').casts++;
      L('petSpell', 'pet:sacrifice', { absorb: Math.round(SHIELD.left) });
      petDie(true);
    }
    function shieldUp() { return SHIELD !== null && SHIELD.left > EPS && SHIELD.until > S.t + EPS; }
    function shieldAbsorb(amt) { if (!shieldUp()) return amt; var x = Math.min(amt, SHIELD.left); SHIELD.left -= x; ph.absorbed += x; return amt - x; }
    // Utility autocasts: one pending check per demon (utok), at the next moment one of them is ready / affordable.
    function petUtilAt(t) { if (!P || !UT[P.key] || !UT[P.key].length || t >= dur - EPS) return; P.utok++; H.push(new Ev(t, 2, 'petUtil', null, P.utok, 0, P.gen, null)); }
    function petUtil() {
      if (!P || S.t >= dur - EPS) return;
      var list = UT[P.key], next = Infinity;
      petRegen();
      for (var i = 0; i < list.length; i++) {
        var u = list[i], a = u.a, rdy = P.ucd[u.k] || 0;
        if (rdy > S.t + EPS) { next = Math.min(next, rdy); continue; }
        if (u.need && !u.need()) continue;                                        // Devour Magic: woken by the next effect
        if (P.mana < a.cost) { next = Math.min(next, S.t + (P.regen > 0 ? Math.max(0.1, (a.cost - P.mana) / P.regen) : dur)); continue; }
        P.mana -= a.cost; P.ucd[u.k] = S.t + (u.cd != null ? u.cd : a.cd || 0);
        utilEffect(u.k, a);
        next = Math.min(next, Math.max(P.ucd[u.k], S.t + 0.1));
      }
      if (next < dur - EPS) petUtilAt(next);
    }
    function utilEffect(k, a) {
      var r = row('pet:' + k), x = {};
      r.casts++; r.landed++;
      if (k === 'torment' || k === 'suffering') { x.threat = Math.round(a.threat * IVW); ph.threat += a.threat * IVW; }
      else if (k === 'soothingKiss') { x.threat = Math.round(a.threat * IKISS); ph.threat = Math.max(0, ph.threat + a.threat * IKISS); }
      else if (k === 'devourMagic') { devourDue--; x.heal = Math.round(petHeal(a.heal * IFH, 'devour')); }
      L('petSpell', 'pet:' + k, x);
    }
    function petHealthEnd() {                                                     // after the last event
      if (P && P.maxHp > 0) ph.end = P.hp;
      if (ph.min === Infinity) ph.min = P ? P.maxHp || 0 : 0;
      if (PDEAD_AT !== null) ph.deadTime += Math.max(0, dur - PDEAD_AT);
    }

    // ---------- end-of-fight DoT check (round 53, A69) ----------
    // A DoT recast that cannot run its full duration before the boss dies is only worth it if the damage it still adds
    // beats what the filler does in the same time. Everything is an expected value at this moment (hit, crit, resists,
    // live buffs, SP snapshot) — the same formulas as the real hits and ticks.
    var DOT_END = !(cfg.options && cfg.options.dotEndCheck === false);
    res.dotSkips = {};
    function expVuln(school, ti, periodic, sk) {                  // round 239: with the spell's resist rule (a binary spell's land chance)
      return resProf(school, ti, periodic, sk).exp;
    }
    function expCrit(critPct, critMult) { return 1 + Math.max(0, Math.min(100, critPct + (LC ? lowCrit() : 0))) / 100 * (critMult - 1); }
    function lmult(key, ti, periodic) { return ti > 1 ? liveMultX(key, ti, periodic) : liveMult(key, periodic); }
    function hitChance(k, ti) { var h = Math.min(100, stats.hitPct); return (k ? binHit(k, ti, h) : h) / 100; }   // k, ti: round 358, a binary spell's Spell Pierce hit [A151]
    // Time a cast takes away from other casts: cast time or GCD, a channel its full duration.
    function occupies(key) { return SPELLS[key].kind === 'channel' ? SPELLS[key].duration : Math.max(S.castTime(key), S.gcd()); }
    // Expected damage of one cast of a direct spell or a full channel right now.
    // nf (round 317): true / false = the Shadow Bolt at the build's Nightfall rank / its filler rank; not given = the one a
    // cast now would be (the Nightfall rank while Shadow Trance is up).
    function expCast(key, ti, noImmolate, nf) {
      var s = SPELLS[key], e = table[key], amt;
      if (e.nf !== undefined && (nf === undefined ? BU.shadowTrance > S.t + EPS : nf)) { e = e.nf; s = e.spell; }
      if (s.aoe) {                                                          // area channel: the same ticks on every target (round 100)
        var sum = 0;
        for (var tj = 1; tj <= NT; tj++) sum += e.ticks * (s.tickBase + s.tickCoef * spNow(e)) * e.periodicMult * lmult(key, tj, true) * expVuln(s.school, tj, false, key);
        return hitChance(key, 0) * sum * expCrit(e.critPct, e.critMult);
      }
      if (s.kind === 'channel') {
        amt = 0;
        for (var i = 0; i < e.ticks; i++) amt += (s.tickBase + s.tickCoef * spNow(e)) * e.periodicMult * lmult(key, ti, true);
      } else {
        amt = (s.base + s.coef * spNow(e)) * e.directMult * lmult(key, ti, false);
        if (key === 'incinerate' && !noImmolate && S.dotLeft('immolate') > 0) amt *= 1 + s.immolateBonusPct / 100;
        amt *= op0Now(key, false);   // Decimation, at any health (round 275)
      }
      return hitChance(key, ti) * amt * expVuln(s.school, ti, s.kind === 'channel', key) * expCrit(e.critPct, e.critMult);
    }
    // What the rotation would cast instead of the DoT: the first action below it that picks a damaging direct spell or
    // channel right now (Soul Fire under Decimation, Conflagrate, a Shadow Trance bolt, the filler, …). Actions that
    // apply DoTs / curses / Life Tap / pet swaps are passed over (they are not the damage the DoT's time is taken from).
    var NOT_ALT = { bane: 1, baneOfAgony: 1, corruption: 1, siphonLife: 1, immolate: 1, multiDot: 1, curseOfElements: 1, curseOfExhaustion: 1, lifeTapPet: 1, lifeTapBelow: 1, lifeTapNeed: 1, healthFunnel: 1,
                    swapToImp: 1, swapToSuccubus: 1, shadowBoltSpread: 1, isbUpkeep: 1, deathCoilFinisher: 1 };
    function altBelow(idx) {
      for (var i = (idx == null ? -1 : idx) + 1; i < ROT.length; i++) {
        var a = ACTS[i];
        if (!a || NOT_ALT[ROT[i]]) continue;
        if (a.deep) continue;                                            // round 172: its condition runs this DoT check itself
        if (a.rule && !(SPELLS[a.rule.spell] && (SPELLS[a.rule.spell].kind === 'direct' || SPELLS[a.rule.spell].kind === 'channel'))) continue;   // a rule for a DoT, curse or Life Tap
        var k = a.pick(S), s = k && SPELLS[k];
        if (s && table[k] && (s.kind === 'direct' || s.kind === 'channel')) return k;
      }
      return table.shadowBolt ? 'shadowBolt' : null;
    }
    // Value of recasting DoT `key` on target `ti` now vs the filler in the same time. { worth, value, cost, filler }.
    function dotValue(key, ti) {
      var s = SPELLS[key], e = table[key], castT = S.castTime(key), tL = S.t + castT;
      // Cost = the damage rate of the alternative × the time the DoT cast takes. A smooth rate, not whole casts: counting
      // only casts that still land made the cost jump between decisions, so DoTs were skipped and then cast a few
      // seconds later with fewer ticks (−0.1…−0.35%; round 53 experiments).
      var f = altBelow(S.actionIndex), fRate = f ? expCast(f, 0, key === 'immolate') / (occupies(f) + LAT) : 0;
      var cost = (occupies(key) + LAT) * fRate;
      var end = Math.min(dur, tL + s.duration), gcd = S.gcd(), value = 0;
      var castMult = key === 'baneOfAgony' && tv('amplifyCurse') && (S.ampUp || (S.ready('amplifyCurse') && slotGate('amplifyCurse') !== 0)) ? 1 + tv('amplifyCurse', 'boaPct') / 100 : 1;
      var tickSp = s.tickCoef * spNow(e), tickAmt = (s.tickBase + tickSp) * castMult * e.periodicMult * lmult(key, ti, true) * expVuln(s.school, ti, true, key) * expCrit(e.critPct, e.critMult);
      // Wrack as the filler (patch of 2026-11-10): this DoT ticks WRACK_GAIN times as often (the check version: deals that much more).
      var wf = f === 'wrack' && ti <= 1 && tv('wrack') && SPELLS.wrack.dotSpeedSpells.indexOf(key) >= 0;
      if (wf && WRACK_DMG) tickAmt *= WRACK_GAIN;
      // Its tick times: the normal pace until Wrack can start after this cast, then faster by Wrack's share of the fight so
      // far (Life Tap, Nightfall bolts and recasts also take time from Wrack; 80% until 20 s have passed).
      var times = [], lastPart = 0;                                       // lastPart: the smaller last tick (share of a tick)
      if (wf && !WRACK_DMG) {
        var wOn = S.wrackTime + (S.wrackOn ? S.t - S.wrackOnAt : 0), share = S.t >= 20 ? wOn / S.t : 0.8;
        var g = 1 + (WRACK_GAIN - 1) * share, tW = Math.max(tL, S.t + occupies(key) + LAT), tEnd = tL + s.duration, tc = tL;
        for (;;) {
          var nt = tc < tW - EPS ? Math.min(tc + s.tickEvery, tW) : tc;
          if (nt < tc + s.tickEvery - EPS) nt += (s.tickEvery - (nt - tc)) / g;   // part of the way at the normal pace, the rest faster
          if (nt > tEnd + 1e-6) {
            if (WRACK_PARTIAL) lastPart = Math.min(1, (Math.max(0, Math.min(tW, tEnd) - tc) + Math.max(0, tEnd - Math.max(tW, tc)) * g) / s.tickEvery);
            break;
          }
          times.push(nt); tc = nt;
        }
      } else for (var i0 = 1; i0 <= e.ticks; i0++) times.push(tL + i0 * s.tickEvery);
      // Conflagrate (Destruction): a new Immolate lets the next Conflagrate happen, which then consumes it (unless
      // Shadow and Flame keeps it) — so ticks after that moment count only with the keep chance.
      var hit = hitChance(key, ti), tConf = Infinity, keep = 1;          // the DoT's land chance (round 358: + a binary DoT's Spell Pierce hit) [A151]
      var cfx = ROT.indexOf('conflagrateExpire') >= 0 && ROT.indexOf('conflagrate') < 0;   // only near Immolate's end (round 97)
      if (key === 'immolate' && ti <= 1 && (ROT.indexOf('conflagrate') >= 0 || ROT.indexOf('conflagrateSnF') >= 0 || cfx) && S.has('conflagrate')) {
        tConf = Math.max(cfx ? tL + s.duration - WL.CONFLAG_EXPIRE_S : tL, S.cds.conflagrate || 0);
        if (tConf < end - 1e-6 && tConf <= dur - gcd + EPS) {
          keep = tv('shadowAndFlame') ? tv('shadowAndFlame', 'procPct') / 100 : 0;
          value += hit * (expCast('conflagrate', 0) - gcd * fRate);        // a Conflagrate instead of one filler GCD (needs the Immolate)
        } else tConf = Infinity;
      }
      var nTicks = 0, ticks = 0;
      function rampAt(n) { return s.ramp ? (s.tickBase * s.ramp[n] + tickSp) / (s.tickBase + tickSp) : 1; }   // tick n as a share of the average one [A15]
      for (var i = 1; i <= times.length; i++) {
        var tt = times[i - 1];
        if (tt > dur + EPS) break;
        nTicks++;
        var ri = Math.min(e.ticks - 1, Math.max(0, Math.ceil((tt - tL) / s.tickEvery - 1e-6) - 1));   // the ramp by time since the cast
        ticks += tickAmt * rampAt(ri) * (tt > tConf + EPS ? keep : 1);
      }
      if (lastPart > 1e-6 && nTicks === times.length && tL + s.duration <= dur + EPS) ticks += tickAmt * rampAt(e.ticks - 1) * lastPart;
      value += hit * ticks;                                                // ticks need the DoT to land
      if (s.kind === 'hybrid') value += expCast(key, ti);                  // Immolate's direct hit (hit chance inside)
      var up = Math.max(0, end - (S.t + occupies(key)));                   // time the new DoT is up after this cast
      if (key === 'immolate' && ti <= 1 && f === 'incinerate')             // Incinerate +25% while Immolate is up
        value += hit * up / occupies('incinerate') * expCast('incinerate', 0, true) * SPELLS.incinerate.immolateBonusPct / 100;
      // Nightfall: a proc makes the next Shadow Bolt instant — always the max-rank bolt (round 59, `shadowBolt`), with the
      // Shadow Trance action or a Shadow Bolt filler of any rank (round 57) — so one filler GCD turns into that bolt.
      var sbKey = table.shadowBolt && (ROT.indexOf('shadowTrance') >= 0 || (f && isSB(f))) ? 'shadowBolt' : null;
      if (WL.NIGHTFALL_SPELLS.indexOf(key) >= 0 && tv('nightfall') && sbKey) {
        var procTicks = 0;
        for (var j = 1; j <= nTicks; j++) if (times[j - 1] <= dur - gcd + EPS) procTicks++;
        // round 317: the proc bolt at the build's Nightfall rank, the filler bolt it replaces at its own rank
        var sbNow = expCast(sbKey, 0, false, true), sbCast = table[sbKey].cast / S.hasteFactor();
        var sbFill = table[sbKey].nf !== undefined ? expCast(sbKey, 0, false, false) : sbNow;
        value += hit * procTicks * tv('nightfall', 'procPct') / 100 * Math.max(0, sbNow - gcd * (sbKey === f ? sbFill / Math.max(sbCast, gcd) : fRate));
      }
      if (f && SPELLS[f].drain && tv('soulSiphon') && ti <= 1 && WL.SOUL_SIPHON_EFFECTS.indexOf(key) >= 0) {   // Soul Siphon on the drain
        var others = 0, per = tv('soulSiphon', 'perEffectPct'), cap = tv('soulSiphon', 'maxPct');
        WL.SOUL_SIPHON_EFFECTS.forEach(function (x) { if (x !== key && (x === 'curseOfElements' ? S.buff('coe') : S.dotLeft(x) > 0)) others++; });
        var now = 1 + Math.min((others + (S.dotLeft(key) > 0 ? 1 : 0)) * per, cap) / 100;
        var gain = (Math.min((others + 1) * per, cap) - Math.min(others * per, cap)) / 100;
        value += hit * up * fRate / now * gain;
      }
      return { worth: value >= cost, value: value, cost: cost, filler: f };
    }
    // Used by the rotation (dotNeeded, bane, multiDot): true = recast. The whole DoT fitting before the end is always worth it.
    S.dotWorth = function (key, ti) {
      if (!DOT_END) return null;                                           // null = check off: the rotation uses the old rule
      var s = SPELLS[key];
      if (!table[key] || S.t + S.castTime(key) + s.duration <= dur + EPS) return true;
      var v = dotValue(key, ti || 0), id = (ti > 1 ? 'x' + ti + ':' : '') + key;
      if (!v.worth && !res.dotSkips[id]) {                                 // first skip of this DoT in the fight
        res.dotSkips[id] = { key: key, target: ti || 1, t: S.t, left: S.remaining, value: v.value, cost: v.cost, filler: v.filler };
        L('skip', id, { left: +S.remaining.toFixed(2), value: Math.round(v.value), cost: Math.round(v.cost), filler: v.filler });
      }
      return v.worth;
    };

    function isSwap(k) { return SPELLS[k] === undefined && k.indexOf('swap:') === 0; }
    var payProbe = opt.payProbe || null;                                 // round 403: WL.dotEndTimes looks at the DoT check near the end (reads only)
    function pickAction(excludeFrom, fitBy) {   // fitBy (timeline gaps, round 70): only casts that end by then (channels are clipped)
      var list = ROT;                                                    // build priority (+ multiDot if the option is on)
      if (payProbe !== null && dur - S.t < WL.PAY_WINDOW_S) payProbe(S, dotValue, table, dur - S.t);
      for (var i = 0; i < list.length; i++) {
        if (excludeFrom != null && i >= excludeFrom) return null;
        var a = ACTS[i];
        if (!a) throw new Error('Unknown rotation action: ' + list[i]);
        S.nextTarget = 0;                                                // set by multiDot to 2 / 3
        S.actionIndex = i;                                               // lets the DoT check find the filler below (round 53)
        var k = a.pick(S);
        if (k && isSwap(k)) return { key: k, index: i, target: 0 };   // pet swap (instant summon, round 35)
        if (k === 'trinket:use') { useTrinketsApl(); continue; }         // round 219: Activate trinket — off the GCD, the priority goes on
        if (k && fitBy != null && table[k] && SPELLS[k].kind !== 'channel' && S.t + tlOccupies(k) > fitBy + EPS) continue;   // does not fit the gap
        if (k === 'lifeTap' && !canTap()) continue;                      // an optional Life Tap is skipped without the health for it (round 119)
        if (k === 'healthFunnel' && !funnelOk()) continue;               // round 330e: a demon to heal, your health for the whole channel [A142]
        if (k && table[k] && canCastNow(k) && healthOk(k)) return { key: k, index: i, target: S.nextTarget || 0 };   // movement: only instants while moving (W11)
      }
      return null;
    }

    function decide() {
      if (S.t >= dur - EPS) return;
      // Round 383: only with the mana for it: Life Tap first; without the health for that the priority goes on (before: mana could go below 0).
      if (HAV && !S.buff('havoc') && inRange('baneOfHavoc') && (S.mana >= table.baneOfHavoc.cost || canTap())) {   // 2 targets: Bane of Havoc on the second one (round 331: in range)
        if (S.mana < table.baneOfHavoc.cost) { popForBoom('lifeTap'); lifeTap(); return; }
        // Patch of 2026-11-10 (round 199): it takes a global cooldown (rounds 27-198: off the GCD, the in-game bug the patch fixed).
        var hg = S.gcd();
        S.mana -= table.baneOfHavoc.cost; BU.havoc = S.t + SPELLS.baneOfHavoc.duration; bset(B_HAV);
        if (P0.trManaCastL.length && table.baneOfHavoc.cost > 0) trOnManaCast();   // round 314 [A116]
        if (table.baneOfHavoc.cost > 0) S.lastSpend = S.t;
        row('baneOfHavoc').casts++; row('baneOfHavoc').castTime += hg; if (logOn) L('cast', 'baneOfHavoc', { castTime: 0, gcd: +hg.toFixed(3) });
        if (IFX.length) itemOnLand(HAV_T, 0, false, false, true);                            // a curse on target 2 (round 235)
        if (TRC) { landCT = 0; trOnCurse('baneOfHavoc', HAV_T); }        // round 273: a harmful cast (Draconic Infused Emblem); round 318: an instant on target 2 (the Brooch's chance on 1.5 s)
        S.busyUntil = S.t; S.gcdReady = S.t + hg; scheduleDecide(S.gcdReady); return;
      }
      manaBuffCheck();
      if (manaItems.length) useManaItems();
      if (TRK.length) { useManaTrinkets(); setLowMana(); }               // round 166; round 210: set bonus
      if (SH && S.t >= SH.next - EPS && !isMoving(S.t) && inRange('drainSoul') && harvestCast()) return;   // round 330: Drain Soul on a dying add (Soul Harvesting) [A140]
      if (DRG && !DG && useDragonling()) return;                         // round 332: the Arcanite Dragonling at the pull [A147]
      if (explosives.length && useExplosive()) return;
      if (TL && !TL.turn && timelineStep()) return;
      if (PDOWN && resummonStep()) return;                                // round 330e: summon a dead demon again [A142]
      var fit = TL && !TL.turn && TL.wake != null ? TL.wake : null;       // a gap before the next timeline entry
      if (CTL && ctlPending) { var pk = ctlPending; ctlPending = null; ctlAct(pk); return; }   // the choice made at a channel tick
      var p = pickAction(null, fit);
      if (CTL) {                                                           // decision search (round 186)
        var baseK = !p ? null : p.key.indexOf('swap:') === 0 ? p.key : S.mana < effectiveCost(p.key) ? 'lifeTap' : p.key;
        if (CTL.observe) CTL.observe(ctlInfo('d', baseK));
        var dn = ctlN++;
        if (dn === CTL.at) { ctlReseed(); if (CTL.key !== baseK) { if (!ctlLegal(CTL.key)) { res.ctlIllegal = true; } else { ctlAct(CTL.key); return; } } }
      }
      if (TL && TL.turn) TL.turn = false;                                  // the priority's one turn after a timeline miss
      if (!p && TL && !TL.hold && TL.wake != null && TL.wake > S.t + EPS) { res.idle += TL.wake - S.t; scheduleDecide(TL.wake); return; }
      // Life Tap while moving (round 62, user; A71): when movement leaves nothing castable (moving: only instants; just before
      // a movement phase: no cast would finish in time) and the priority has no instant to cast, Life Tap (instant) instead of
      // waiting — whenever it restores any mana.
      if (!p && MV && cfg.fight.lifeTapWhileMoving && S.mana < stats.maxMana - EPS && canTap()) { lifeTap(true); return; }
      if (!p) { res.idle += 0.1; scheduleDecide(S.t + 0.1); return; }
      if (p.key === 'lifeTap') { popForBoom('lifeTap'); lifeTap(); return; }   // explicit Life Tap action (e.g. to feed the pet); popForBoom: round 316
      if (isSwap(p.key)) { doSwap(p.key.slice(5)); return; } // mid-fight pet swap (round 35)
      if (p.key === 'healthFunnel') { startFunnel(p.index); return; }   // round 330e: Health Funnel, its own channel [A142]
      // Racial cooldowns fire only right before an actual damaging cast (never before a curse or a Life Tap).
      // Checked with Eureka's cost reduction in mind: pop it only if we can then afford the spell.
      var damaging = SPELLS[p.key].kind !== 'utility';
      if (!damaging) popForBoom(p.key);                                   // round 316: the Doom explosion in a curse's GCD
      if (damaging && S.mana >= discountedCost(p.key)) {
        popFill = ACT_HASFILL ? !!(ACTS[p.index] && (ACTS[p.index].filler || ACTS[p.index].preFiller)) : null;   // round 248: the opener rule
        popActives(p.key); popFill = null;
      }
      if (S.mana < effectiveCost(p.key)) {
        if (stats.maxMana < effectiveCost(p.key)) { res.oom++; scheduleDecide(S.t + 1); return; }
        popForBoom('lifeTap'); lifeTap(); return;                       // popForBoom: round 316
      }
      startCast(p.key, p.target, false, p.index);
    }

    // ---------- fight timeline (round 70, A73) ----------
    // Time a priority spell takes before the next decision (cast or GCD, whichever is longer).
    function tlOccupies(k) { if (k === 'lifeTap' || !SPELLS[k] || k.indexOf('swap:') === 0) return S.gcd(); return Math.max(S.castTime(k), S.gcd()); }
    function tlUsable(k) {
      if (k === 'conflagrate') return S.dotLeft('immolate') > 0;
      if (k === 'shadowburn') return S.shards > 0;
      if (k === 'soulFire') return S.buff('decimation') || S.shards > 0;
      return true;
    }
    // Casts the next due timeline entry (true = handled). Sets TL.wake = when the timeline needs the caster next.
    function timelineStep() {
      TL.wake = null; TL.hold = 0;                                         // hold = 1: the due entry waits for health (round 383)
      while (TL.i < TL.list.length) {
        var e = TL.list[TL.i], k = e.k;
        if (e.t > dur - EPS) { TL.i = TL.list.length; break; }
        if (S.t + EPS < e.t) { TL.wake = e.t; return false; }                              // not due yet: the priority may fill the gap
        // Round 383: a Life Tap or Hellfire you do not have the health for waits (the priority goes on) until the next entry is due, then it is skipped.
        if (k === 'lifeTap' ? !canTap() : table[k] && inRange(k) && S.ready(k) && !healthOk(k)) {
          var nx = TL.list[TL.i + 1];
          if (nx && nx.t <= S.t + EPS) { TL.i++; L('skip', k, { timeline: true, health: true }); continue; }
          TL.hold = 1; TL.wake = nx ? nx.t : null; return false;
        }
        if (k === 'lifeTap') { TL.i++; lifeTap(); return true; }
        if (!table[k] || !S.has(k) || (SPELLS[k].talent && !tv(SPELLS[k].talent)) || !tlUsable(k)) {
          TL.i++; L('skip', k, { timeline: true }); continue;                               // cannot be cast (talent, Immolate, shard): skipped
        }
        if (!inRange(k)) { TL.i++; L('skip', k, { timeline: true, range: true }); continue; }   // round 331: out of range: skipped [A146]
        if (!S.ready(k)) { TL.wake = S.cds[k]; return false; }                            // on cooldown: wait (the priority may fill)
        if (!canCastNow(k)) { TL.wake = S.t + 0.1; return false; }                         // moving: wait for the phase to end
        if (S.mana < effectiveCost(k)) {
          if (stats.maxMana < effectiveCost(k)) { TL.i++; L('skip', k, { timeline: true }); continue; }
          lifeTap(); return true;                                                           // Life Tap first; the rest runs later
        }
        TL.i++;
        if (SPELLS[k].kind !== 'utility' && S.mana >= discountedCost(k)) popActives(k);
        startCast(k, 0, true);
        return true;
      }
      return false;
    }

    // ---------- main loop ----------
    // Pre-pull: Demonic Sacrifice is handled statically in computeStats (buff lasts 2 h).
    if (cfg.debuffs && cfg.debuffs.coeOther && cfg.debuffs.coeOther.on) { BU.coe = dur + 1; bset(B_COE); }   // another Warlock keeps CoE up
    // Precast (round 127, user; A87): fight.precast = a spell with a cast bar that you start before the pull so that it
    // completes exactly as the fight timer starts. It lands at 0 s (a projectile `travelMs` later) before anything else
    // happens then, its mana is already spent, its cooldown starts at 0 s (cast complete, A80), and its cast time is not
    // fight time: only what is left of its global cooldown (GCD − cast time, for casts shorter than the GCD) runs into the
    // fight. Nothing else is used before the pull: racial cooldown, potion and Power Infusion follow "Pop cooldowns" from
    // the first cast of the fight on, and Bane of Havoc is not up yet. A build that cannot precast the spell starts as usual.
    var PRE = WL.precastOf(build, cfg, table);
    if (PRE) {
      var preCast = S.castTime(PRE), preCost = table[PRE].cost, preGcd = Math.max(0, S.gcd() - preCast);
      S.mana -= preCost; if (preCost > 0) S.lastSpend = 0;                      // 5-second rule: spent when the cast completed
      if (P0.trManaCastL.length && preCost > 0) trOnManaCast();                  // round 314 [A116]
      if (table[PRE].cd) S.cds[PRE] = table[PRE].cd;
      if (SPELLS[PRE].shards) S.shards -= SPELLS[PRE].shards;
      S.gcdReady = preGcd;
      row(PRE).casts++; row(PRE).castTime += preGcd;
      S.minManaCheck();
      L('cast', PRE, { castTime: 0, gcd: +preGcd.toFixed(3), precast: +preCast.toFixed(3) });
      H.push(new Ev(SPELLS[PRE].projectile ? TRAVEL : 0, -1, 'castEnd', PRE, 0, 0, 0, new CastX(1, 0, undefined, preCast, null)));
      pushDecide(preGcd + LAT);   // your next cast: after the GCD and your reaction time, as after every cast
    } else scheduleDecide(0);
    if (HEAL) for (var ht = HEAL.every; ht < dur - EPS; ht += HEAL.every) H.push(ev0(ht, 0, 'heal'));
    var SAC = cfg.demonicSacrifice;
    if (SAC && (build.sacrifice === 'voidwalker' || build.sacrifice === 'felhunter')) for (var st = SAC.every; st < dur - EPS; st += SAC.every) H.push(ev0(st, 0, 'sacTick'));
    if (HIT) H.push(ev0(R.push() * HIT, 1, 'dmgTaken'));             // first hit at a random point of the first interval
    if (FS) H.push(ev0(R.tank() * FS_EVERY, 1, 'tankHit'));             // round 330: the boss's first hit on the tank [A139]
    if (P) {
      if (P.c.spell) H.push(evGen(0, 2, 'petAct', P.gen));
      if (P.c.melee) H.push(evGen(0, 0, 'petSwing', P.gen));
    }
    petStart();                                                       // round 330e: demon health, its autocasts [A142]
    var ev, cx;
    S.wrackRate = 1; S.wrackOn = false; S.wrackTime = 0; S.wrackOnAt = 0;
    while (H.a.length) {
      if (WRACK_ANY) syncWrack();                             // Wrack started or stopped since the last event
      ev = H.pop();
      if (ev.t > dur + EPS) break;
      updateTime(ev.t);
      // 2026-12-18 (speed): the kinds that come most often are tested first (decisions, DoT ticks, cast ends, channel ticks, Wrack's
      // extra ticks, the demon's); an event is of one kind only, so the order of the tests changes nothing.
      if (ev.type === 'decide') {
        if (ev.inst !== decideToken) continue;
        decide();
      } else if (ev.type === 'dotTick') {
        var d = S.dots[ev.key];
        if (!d || d.inst !== ev.inst) continue;               // refreshed or consumed [A14]
        if (ev.x !== null) { if (ev.gen === d.gen) fastTick(ev.key, d, ev.x.frac); continue; }   // re-timed by Wrack: a later copy
        periodicTick(ev.key, d.snap, ev.i, false);
        if (ev.i === d.ticks - 1) dotDel(ev.key);
      } else if (ev.type === 'castEnd') {
        cx = ev.x;
        if (cx.dead) continue;                                // pushed back: a later copy of this event lands it (round 78)
        var fin = ev.t - (SPELLS[ev.key].projectile && TRAVEL > EPS ? TRAVEL : 0);   // when the cast finished (a projectile flies on)
        landCT = cx.castT || 0;                               // the cast time of this cast (Blade of Eternal Darkness, round 235)
        // Round 243 [A106]: Revelation is taken when the cast completes — now, unless it flew (then at revCast / the instant's cast).
        var rvl = cx.rev != null ? cx.rev : REV && !(SPELLS[ev.key].projectile && TRAVEL > EPS) ? revTake(ev.key) : false;
        if (!land(ev.key, eurekaAt(ev.key, fin), cx.castMult, cx.target, rvl, cx.nf) && cx.tl && TL) TL.turn = true;   // missed timeline cast → priority turn
      } else if (ev.type === 'chanTick') {
        var c = S.channel;
        if (!c || c.inst !== ev.inst) continue;               // clipped
        if (ev.t > c.end + EPS) continue;                     // cut off by pushback (round 78); chanEnd closes the channel
        if (SPELLS[ev.key].aoe) aoeTick(ev.key, ev.i); else periodicTick(ev.key, c.snap, ev.i, true);
        var last = ev.i === (c.ticks || table[ev.key].ticks) - 1;
        if (last) { noteChanEnd(S.t); S.channel = null; continue; }
        if (SPELLS[ev.key].selfDamage && S.health <= selfTick(ev.key)) {   // the next Hellfire tick would kill you: stop channelling (round 119)
          S.channel = null; res.clipped++; row(ev.key).castTime -= (c.end - S.t);
          S.busyUntil = S.t; L('clip', ev.key, { for: 'health' }); scheduleDecide(Math.max(S.t, S.gcdReady)); continue;
        }
        // A priority channel in a timeline gap ends when the next timeline entry is due (round 70).
        if (TL && !c.tl && TL.i + TL.hold < TL.list.length && TL.list[TL.i + TL.hold].t <= S.t + EPS) {   // round 383: + hold
          S.channel = null; res.clipped++; row(ev.key).castTime -= (c.end - S.t);
          S.busyUntil = S.t; L('clip', ev.key, { for: 'timeline' }); scheduleDecide(Math.max(S.t, S.gcdReady)); continue;   // round 390: not before the channel's own global cooldown is over (S.t before)
        }
        // Clip the channel when something higher in the priority list is ready (and the GCD allows it).
        if (c.clipAt != null) continue;                            // round 291: the clip is already on its way (chanClip)
        if (S.t >= S.gcdReady - EPS && !c.tl) {
          var idx = c.idx != null ? c.idx : ROT.indexOf(ev.key);   // the action that started it (round 106: an action's key need not be the spell's)
          var higher = pickAction(idx >= 0 ? idx : ROT.length);
          // round 288: its own action casts it again after tick RECAST[idx] (the channel is cut RCD later, chanRecast)
          var recast = !higher && idx >= 0 && RECAST[idx] > 0 && ev.i === RECAST[idx] - 1 && ACTS[idx] && ACTS[idx].pick(S) === ev.key && canCastNow(ev.key) && healthOk(ev.key);
          if (CTL) {                                                       // decision search (round 186): keep channelling or clip for another spell
            var cBase = higher ? (S.mana < effectiveCost(higher.key) ? 'lifeTap' : higher.key) : recast ? (S.mana < effectiveCost(ev.key) ? 'lifeTap' : ev.key) : 'continue';
            if (CTL.observe) CTL.observe(ctlInfo('c', cBase));
            var cn = ctlN++;
            if (cn === CTL.at) {
              ctlReseed();
              if (CTL.key === 'continue') { higher = null; recast = false; }
              else if (CTL.key !== cBase) { if (ctlLegal(CTL.key)) { higher = { key: CTL.key }; ctlPending = CTL.key; recast = false; } else res.ctlIllegal = true; }
            }
          }
          if (recast && !higher) { H.push(new Ev(S.t + RCD + LAT, 1, 'chanRecast', null, c.inst, 0, 0, null)); continue; }
          if (WRACK_CARRY && higher && higher.key === 'wrack' && ev.key === 'wrack') {   // option 'carry': Wrack on Wrack clips nothing,
            S.wrackCarry = { t: S.t, left: c.end - S.t };                 // the new Wrack takes over the ticks this one has left
            S.channel = null; S.busyUntil = S.t; L('recast', ev.key, { left: +(c.end - S.t).toFixed(3) });
            scheduleDecide(S.t);
          } else if (higher && CLD >= 0) {                            // round 291: the clip reaction (chanClip)
            c.clipAt = S.t + CLD + LAT; H.push(new Ev(c.clipAt, 1, 'chanClip', higher.key, c.inst, 0, 0, null));   // key: what it is clipped for
          } else if (higher) {
            S.channel = null; res.clipped++;
            row(ev.key).castTime -= (c.end - S.t);
            S.busyUntil = S.t; L('clip', ev.key, { for: higher.key });
            scheduleDecide(S.t);
          }
        }
      } else if (ev.type === 'wrackX') {                       // an extra DoT tick under Wrack (round 202)
        var xd2 = S.dots[ev.key];
        if (!xd2 || xd2.inst !== ev.inst || ev.gen !== xd2.xg || !S.wrackOn) continue;
        var xs = SPELLS[ev.key], xri = xs.ramp ? Math.min(xs.ramp.length - 1, Math.max(0, Math.ceil((S.t - xd2.applied) / xs.tickEvery - 1e-6) - 1)) : 0;
        var xl = log.length;
        periodicTick(ev.key, xd2.snap, xri, false);           // Bane of Agony: the ramp of the 2-second slot it falls in
        if (logOn) for (; xl < log.length; xl++) if (log[xl].type === 'tick' && log[xl].spell === ev.key) { log[xl].extra = true; break; }   // its own line (procs may follow)
        xd2.xp = 0; xd2.xat = S.t; xd2.xLast = S.t; xSched(ev.key, xd2, true);
      } else if (ev.type === 'petSwing') {
        if (P && ev.gen === P.gen) petSwing();
      } else if (ev.type === 'petAct') {
        if (P && ev.gen === P.gen) petAct();                  // events of a pet that was swapped out are ignored
      } else if (ev.type === 'petLand') {
        if (P && ev.gen === P.gen) petSpellHit(P.c.spell);
      } else if (ev.type === 'trShot') {                               // round 209: one shot of a summoned helper (Cannonball Runner)
        trHitAll(TRK[ev.i], TRK[ev.i].u);
      } else if (ev.type === 'trSwing') {                              // round 265: one swing of a summoned fighter (Book of the Dead) [A132]
        trSwing(TRK[ev.i], TRK[ev.i].u);
      } else if (ev.type === 'drgSwing') {                             // round 332: the Arcanite Dragonling [A147]
        drgSwing(ev.gen);
      } else if (ev.type === 'drgCast') {
        drgCast();
      } else if (ev.type === 'drgLand') {
        drgLand();
      } else if (ev.type === 'revCast') {                     // a projectile's cast completes (round 243): it may take Revelation [A106]
        var rcs = ev.x;
        if (S.cast !== rcs) continue;
        if (rcs.end > S.t + EPS) { H.push(new Ev(rcs.end, 0, 'revCast', null, 0, 0, 0, rcs)); continue; }   // pushed back: check at the new end
        rcs.ev.x.rev = revTake(rcs.key);
      } else if (ev.type === 'mana') {
        var before = S.mana; S.mana = Math.min(stats.maxMana, S.mana + ev.x); res.manaFromBuffs = (res.manaFromBuffs || 0) + (S.mana - before);
        L('mana', ev.key, { gain: Math.round(S.mana - before) });
      } else if (ev.type === 'summonEnd') {
        finishSummon(ev.key);
      } else if (ev.type === 'petHurt') {                       // round 330e: the damage your demon takes (fight.petDmgTaken) [A142]
        if (P) petHurt(PDT * (P.key === 'voidwalker' ? 1 - tv('masterDemonologist', 'schoolPct') / 100 : 1), 'taken');
        H.push(ev0(S.t + 1, 0, 'petHurt'));
      } else if (ev.type === 'funnelTick') {                    // round 330e: Health Funnel [A142]
        funnelTick(ev);
      } else if (ev.type === 'petUtil') {                       // round 330e: the demon's utility autocasts [A142]
        if (P && ev.gen === P.gen && ev.inst === P.utok) petUtil();
      } else if (ev.type === 'petMagic') {                      // round 330e: a magic effect for Devour Magic [A142]
        devourDue = Math.min(3, devourDue + 1); if (P && P.key === 'felhunter') petUtilAt(S.t);
        H.push(ev0(S.t + DEVOUR, 0, 'petMagic'));
      } else if (ev.type === 'dotTickX') {                     // DoT tick on an extra target (multi-DoT)
        var dx = S.xdots[ev.gen][ev.key];
        if (!dx || dx.inst !== ev.inst) continue;
        periodicTickX(ev.gen, ev.key, dx.snap, ev.i);
        if (ev.i === dx.ticks - 1) xdotDel(ev.gen, ev.key);
      } else if (ev.type === 'soulHarvest') {                       // round 330: the add dies under your Drain Soul [A140]
        BU.soulHarvest = S.t + SH.dur; bset(B_SH); res.harvests++; L('buff', 'soulHarvest');
      } else if (ev.type === 'heal') {                              // the healing setting (round 119)
        var hb = S.health; gainHealth(HEAL.amt, 'healed'); L('heal', 'heal', { gain: Math.round(S.health - hb) });
      } else if (ev.type === 'sacTick') {                           // Voidwalker / Felhunter sacrifice (round 119)
        if (!stats.sacrificeActive) continue;
        if (build.sacrifice === 'voidwalker') { var vb = S.mana; S.mana = Math.min(stats.maxMana, S.mana + stats.maxMana * SAC.voidwalker.manaPct / 100); res.manaFromSac += S.mana - vb; }
        else if (build.sacrifice === 'felhunter') gainHealth(stats.maxHealth * SAC.felhunter.healthPct / 100, 'sac');
      } else if (ev.type === 'dmgTaken') {                          // damage taken (round 78)
        takeHit();
        H.push(ev0(S.t + HIT, 1, 'dmgTaken'));
      } else if (ev.type === 'tankHit') {                           // round 330: the boss hits the tank (Fire Shield) [A139]
        tankHit();
        H.push(ev0(S.t + FS_EVERY, 1, 'tankHit'));
      } else if (ev.type === 'chanEnd') {                      // a channel shortened by pushback ends (round 78)
        var ch = S.channel;
        if (!ch || ch.inst !== ev.inst || ch.end > S.t + EPS) continue;
        noteChanEnd(S.t); res.chanPushEnds++; S.channel = null;
      } else if (ev.type === 'chanRecast') {                   // round 288: cast the channel again on itself (RECAST, RCD after its tick)
        var rc = S.channel;
        if (!rc || rc.inst !== ev.inst || rc.end <= S.t + EPS) continue;   // ended or cut in the meantime
        res.chanRecasts++;
        if (WRACK_CARRY && rc.key === 'wrack') {                           // option 'carry': the new Wrack takes over the ticks left
          S.wrackCarry = { t: S.t, left: rc.end - S.t };
          S.channel = null; S.busyUntil = S.t; L('recast', rc.key, { left: +(rc.end - S.t).toFixed(3) });
        } else {
          S.channel = null; res.clipped++; row(rc.key).castTime -= (rc.end - S.t);
          S.busyUntil = S.t; L('clip', rc.key, { for: rc.key });
        }
        pushDecide(S.t);   // now: the reaction time is already in its time
      } else if (ev.type === 'chanClip') {                     // round 291: a clip for a higher action, CLD (+ latency) after its tick
        var cc = S.channel;
        if (!cc || cc.inst !== ev.inst || cc.end <= S.t + EPS) continue;   // ended, or cut by a hit / health / timeline meanwhile
        S.channel = null; res.clipped++; row(cc.key).castTime -= (cc.end - S.t);
        S.busyUntil = S.t; L('clip', cc.key, { for: ev.key });
        pushDecide(S.t);   // now: the reaction time is already in its time
      }
    }

    trackAuras(S.t, dur);                                   // close the last interval at the end of the fight
    petHealthEnd();                                         // round 330e [A142]
    var up = {}, qi; for (qi = 0; qi < upn.length; qi++) up[AN[upn[qi]]] = upv[upn[qi]];
    var ivs = iv && {}; if (iv) for (qi = 0; qi < upn.length; qi++) ivs[AN[upn[qi]]] = iv[upn[qi]];
    res.uptime = up; res.auras = ivs;
    for (qi = 0; qi < vhn.length; qi++) res.vulnHits[VP[vhn[qi]]] = vh[vhn[qi]];
    res.petDmg = 0; for (var pk in res.bySpell) if (pk.indexOf('pet:') === 0) res.petDmg += res.bySpell[pk].dmg;
    res.dps = res.total / dur;
    res.duration = dur;
    // Execute split (round 44): health falls linearly [A24], so the boss is below executePct for the last executePct% of the fight.
    res.exTime = dur * cfg.fight.executePct / 100; res.preTime = dur - res.exTime; res.preDmg = res.total - res.exDmg;
    res.log = log;
    res.endMana = S.mana;
    res.shardsLeft = S.shards;
    res.health.end = S.health;                                // health at the end of the fight (round 119)
    return res;
  };

  // Monte-Carlo wrapper: averages `iterations` fights; keeps the log of the first fight.
  // Seed and length of fight i of a run (round 76: shared by WL.simulate and WL.firstFight, so fight #1 can be rebuilt
  // exactly). Fight length varies per fight (uniform ±durationVarPct) so results don't hinge on one exact length [A56].
  // Round 315 (user: "add a seconds variation ... make only one of them usable"): durationVarMode 'sec' = ± durationVarSec
  // seconds instead of ± durationVarPct % (the same draw; the % way keeps its exact arithmetic, so its results do not move).
  WL.fightParams = function (cfg, i) {
    var F = cfg.fight, fseed = (F.seed * 7919 + i) >>> 0, u = 2 * WL.makeRng(fseed ^ 0x5bd1e995)() - 1;
    if (F.durationVarMode === 'sec') return { seed: fseed, duration: Math.max(1, F.duration + (F.durationVarSec || 0) * u) };
    return { seed: fseed, duration: F.duration * (1 + (F.durationVarPct || 0) / 100 * u) };
  };
  // ± how many seconds a fight's length may vary (round 315), and its label ("±10%" / "±15 s"; '' for none)
  WL.durVarSec = function (F) { return F.durationVarMode === 'sec' ? Math.min(F.durationVarSec || 0, Math.max(0, F.duration - 1)) : F.duration * (F.durationVarPct || 0) / 100; };
  WL.durVarText = function (F) { return F.durationVarMode === 'sec' ? (F.durationVarSec ? '±' + F.durationVarSec + ' s' : '') : (F.durationVarPct ? '±' + F.durationVarPct + '%' : ''); };
  // Fight #1 of a run with its full event log — the same fight WL.simulate keeps as firstFight / log.
  WL.firstFight = function (build, raceKey, cfg, stats, table) {
    stats = stats || WL.computeStats(build, raceKey, cfg);
    var fp = WL.fightParams(cfg, 0);
    return WL.simulateOnce(build, raceKey, cfg, { stats: stats, table: table || WL.buildSpellTable(build, stats, cfg), seed: fp.seed, duration: fp.duration, log: true });
  };
  // Round 76 (performance): a result without the parts that can be rebuilt on the page — the build, stats and spell
  // table (recomputed in a blink) and fight #1 with its log (~45 KB, rebuilt from its seed when a detail view needs it).
  // Used for results sent back by the Web Workers and for the default results shipped with the page.
  var HEAVY = { build: 1, stats: 1, table: 1, log: 1, firstFight: 1 };
  WL.stripResult = function (r) {
    var o = {}; Object.keys(r).forEach(function (k) { if (!HEAVY[k]) o[k] = r[k]; }); return o;
  };
  WL.hydrateResult = function (r, build, cfg) {
    r.build = build; r.stats = WL.computeStats(build, r.race, cfg); r.table = WL.buildSpellTable(build, r.stats, cfg);
    var ff = null, get = function () { return ff || (ff = WL.firstFight(build, r.race, cfg, r.stats, r.table)); };
    Object.defineProperty(r, 'firstFight', { get: get, enumerable: false, configurable: true });
    Object.defineProperty(r, 'log', { get: function () { return get().log; }, enumerable: false, configurable: true });
    return r;
  };

  // Round 403 (Xn: "how long is "pays off" though"): from how much fight time left a DoT recast is worth it, in seconds, for this
  // build with these settings. The end-of-fight check [A69] compares damage, not seconds, so the seconds are read from it: over the
  // last PAY_WINDOW_S of `fights` fights, at every decision, "would a recast of this DoT pay off now?" from its own line of the
  // priority. Rows { spell, trance, lo, hi }: below lo it (nearly) never pays off, from hi on it (nearly) always does; in between it
  // depends on what is ready. trance: a Shadow Trance (Nightfall) bolt is waiting. null: the check is off, or no DoT is kept up.
  // Reads only: the fights roll the same.
  WL.PAY_WINDOW_S = 40;
  WL.dotEndTimes = function (build, raceKey, cfg, opt) {
    opt = opt || {};
    if (cfg.options && cfg.options.dotEndCheck === false) return null;
    var cfgG = WL.cfgFor(build, cfg), stats = WL.computeStats(build, raceKey, cfgG), pre = prep(build, raceKey, cfgG, stats, WL.buildSpellTable(build, stats, cfgG));
    var at = {}, order = [], got = {};
    pre.ROT.forEach(function (a, i) {                                          // a DoT's first line in the priority
      var A = pre.ACTS[i], k = WL.DOT_ACTIONS[a] || (A && A.rule && WL.RULE_DOTS.indexOf(A.rule.spell) >= 0 && A.rule.spell !== 'baneOfDoom' ? A.rule.spell : null);
      if (k && pre.table[k] && at[k] === undefined) { at[k] = i; order.push(k); }
    });
    if (!order.length) return null;
    var probe = function (S, dotValue, table, left) {
      var idx = S.actionIndex, tr = S.buff('shadowTrance') ? 1 : 0;
      for (var q = 0; q < order.length; q++) {
        var k = order[q]; S.actionIndex = at[k];
        var v = dotValue(k, 0), nf = tr && v.filler && WL.isShadowBolt(v.filler) ? 1 : 0;
        var fits = S.castTime(k) + pre.spells[k].duration <= left + EPS;                  // round 404: as S.dotWorth, a DoT that still runs its full time is always recast
        (got[k + nf] = got[k + nf] || []).push([left, fits || v.worth ? 1 : 0]);
      }
      S.actionIndex = idx;
    };
    var n = opt.fights || Math.max(30, Math.min(120, Math.round(21600 / cfg.fight.duration)));
    for (var i = 0; i < n; i++) { var fp = WL.fightParams(cfg, i); WL.simulateOnce(build, raceKey, cfg, { pre: pre, seed: fp.seed, duration: fp.duration, payProbe: probe }); }
    var rows = [];
    order.forEach(function (k) {
      [0, 1].forEach(function (nf) {
        var a = got[k + nf]; if (!a || a.length < 20) return;
        a.sort(function (x, y) { return x[0] - y[0]; });
        // the share "worth it" by time left, made to only go up (pool adjacent violators): lo = first at 15%, hi = first at 85%
        var bl = [];
        a.forEach(function (x) {
          bl.push([x[0], x[1], 1]);
          while (bl.length > 1 && bl[bl.length - 2][1] / bl[bl.length - 2][2] >= bl[bl.length - 1][1] / bl[bl.length - 1][2]) { var z = bl.pop(), y = bl[bl.length - 1]; y[1] += z[1]; y[2] += z[2]; }
        });
        var first = function (p) { for (var j = 0; j < bl.length; j++) if (bl[j][1] / bl[j][2] >= p) return bl[j][0]; return null; };
        var lo = first(0.15), hi = first(0.85);
        if (hi !== null) rows.push({ spell: k, trance: nf === 1, lo: lo, hi: hi });
      });
    });
    return rows.length ? rows : null;
  };

  WL.simulate = function (build, raceKey, cfg, opt) {
    opt = opt || {};
    var n = opt.iterations || cfg.fight.iterations;
    var cfgG = WL.cfgFor(build, cfg);                                          // round 311: the build's gear, once a run
    var stats = WL.computeStats(build, raceKey, cfgG);
    var table = WL.buildSpellTable(build, stats, cfgG);
    var pre = prep(build, raceKey, cfgG, stats, table);                        // what every fight of this run shares
    var dpsList = [], agg = {}, first = null, lifeTaps = 0, movingTaps = 0, minMana = Infinity, clipped = 0, durSum = 0, push = { n: 0, time: 0, resisted: 0 }, upPct = {};
    var tapPct = 0, petOomFights = 0, petOomSec = 0, idleSec = 0, spiRegen = 0, fsrOut = 0, sacMana = 0;
    var tpsSum = 0, hp = { min: Infinity, tap: 0, self: 0, healed: 0, leech: 0, sac: 0, blocked: 0, regen: 0, funnel: 0 }, pha = petAggNew();   // pha: round 330e [A142]   // threat and health (round 119)             // W3 mana / pet-mana summary
    var exDmg = 0, exTime = 0, preDmg = 0, preTime = 0;                        // execute split (round 44)
    var skipAgg = {};                                                          // end-of-fight DoT skips (round 53)
    var shAgg = null;                                                          // Soul Harvesting (round 330) [A140]
    var ccAgg = null;                                                          // round 330: dazes / stuns (Aftermath, Pyroclasm) [A144]
    for (var i = 0; i < n; i++) {
      var fp = WL.fightParams(cfg, i);
      var r = WL.simulateOnce(build, raceKey, cfg, { pre: pre, seed: fp.seed, duration: fp.duration, log: i === 0 && opt.log !== false });
      if (i === 0) first = r;
      dpsList.push(r.dps); durSum += r.duration; lifeTaps += r.lifeTaps; movingTaps += r.movingTaps || 0; clipped += r.clipped; push.n += r.pushbacks; push.time += r.pushbackTime; push.resisted += r.pushResisted; minMana = Math.min(minMana, r.minMana);
      for (var uk in r.uptime) upPct[uk] = (upPct[uk] || 0) + 100 * r.uptime[uk] / r.duration;
      tapPct += 100 * (r.tapTime || 0) / r.duration; idleSec += r.idle; spiRegen += r.manaFromSpirit || 0; fsrOut += r.fsrOutTime || 0; sacMana += r.manaFromSac || 0;
      if (r.harvestCasts != null) { shAgg = shAgg || { casts: 0, kills: 0, mana: 0 }; shAgg.casts += r.harvestCasts; shAgg.kills += r.harvests; shAgg.mana += r.manaFromHarvest; }   // round 330 [A140]
      tpsSum += r.threat / r.duration; hp.min = Math.min(hp.min, r.health.min);
      var rh = r.health; hp.tap += rh.tap; hp.self += rh.self; hp.healed += rh.healed; hp.leech += rh.leech; hp.sac += rh.sac; hp.blocked += rh.blocked; hp.regen += rh.regen || 0; hp.funnel += rh.funnel || 0;
      petAggAdd(pha, r);                                                       // round 330e: demon health [A142]
      exDmg += r.exDmg; exTime += r.exTime; preDmg += r.preDmg; preTime += r.preTime;
      var rds = r.dotSkips || {};                                              // 2026-12-18 (speed): for … in (the keys in the order of Object.keys)
      for (var dk in rds) {
        var sx = rds[dk], sa = skipAgg[dk] || (skipAgg[dk] = { key: sx.key, target: sx.target, fights: 0, left: 0, value: 0, cost: 0, alt: {} });
        sa.fights++; sa.left += sx.left; sa.value += sx.value; sa.cost += sx.cost; sa.alt[sx.filler] = (sa.alt[sx.filler] || 0) + 1;
      }
      if (r.petOomTime > 1e-9) { petOomFights++; petOomSec += r.petOomTime; }
      if (r.cc) { ccAgg = ccAgg || { dazes: 0, stuns: 0, stunImmune: 0 }; for (var ck in r.cc) ccAgg[ck] += r.cc[ck]; }
      for (var sk in r.bySpell) {
        var a = agg[sk] || (agg[sk] = { casts: 0, landed: 0, misses: 0, crits: 0, hits: 0, ticks: 0, tickCrits: 0, dmg: 0, castTime: 0, glances: 0, threat: 0 });
        var b = r.bySpell[sk];
        a.casts += b.casts || 0; a.landed += b.landed || 0; a.misses += b.misses || 0; a.crits += b.crits || 0; a.hits += b.hits || 0; a.ticks += b.ticks || 0;
        a.tickCrits += b.tickCrits || 0; a.dmg += b.dmg || 0; a.castTime += b.castTime || 0; a.glances += b.glances || 0; a.threat += b.threat || 0;
      }
    }
    Object.keys(agg).forEach(function (k) { Object.keys(agg[k]).forEach(function (f) { agg[k][f] /= n; }); });
    ['tap', 'self', 'healed', 'leech', 'sac', 'blocked', 'regen', 'funnel'].forEach(function (k) { hp[k] /= n; });
    var mean = dpsList.reduce(function (a, b) { return a + b; }, 0) / n;
    var sorted = dpsList.slice().sort(function (a, b) { return a - b; });
    var median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
    var sd = Math.sqrt(dpsList.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / Math.max(1, n - 1));
    Object.keys(upPct).forEach(function (k) { upPct[k] /= n; });                      // mean uptime % per fight (W4)
    // Per skipped DoT: share of fights with a skip, and the mean time left / value / cost at the first skip.
    Object.keys(skipAgg).forEach(function (k) { var a = skipAgg[k]; a.fightsPct = 100 * a.fights / n; a.left /= a.fights; a.value /= a.fights; a.cost /= a.fights; });
    // DPS distribution (W6): 24 equal bins between the lowest and highest fight
    var nb = 24, lo = sorted[0], hi = sorted[n - 1], w = (hi - lo) / nb || 1, counts = [];
    for (var bi = 0; bi < nb; bi++) counts.push(0);
    dpsList.forEach(function (x) { counts[Math.min(nb - 1, Math.floor((x - lo) / w))]++; });
    var out = {
      uptimePct: upPct, dpsHist: { min: lo, max: hi, width: w, counts: counts },
      tps: tpsSum / n,                                                            // threat per second (round 119)
      health: { max: stats.maxHealth, min: hp.min, tapAvg: hp.tap, selfAvg: hp.self, healedAvg: hp.healed, leechAvg: hp.leech, sacAvg: hp.sac, blockedSecAvg: hp.blocked, regenAvg: hp.regen, funnelAvg: hp.funnel,
        demonArmor: WL.demonArmorOf ? WL.demonArmorOf(cfgG, build) : null },   // round 330: your Demon Armor (null = off) [A141]
      petHealth: petAggDone(pha, n),                                              // round 330e: demon health [A142]
      mana: { sacAvg: sacMana / n, spiritRegenAvg: spiRegen / n, fsrOutSecAvg: fsrOut / n, tapTimePct: tapPct / n, petOomFightsPct: 100 * petOomFights / n, petOomSecAvg: petOomFights ? petOomSec / petOomFights : 0, idleSecAvg: idleSec / n },
      build: build, race: raceKey, stats: stats, table: table, iterations: n,
      dps: mean, dpsMedian: median, dpsSd: sd, dpsMin: sorted[0], dpsMax: sorted[n - 1],
      dpsErr: 1.96 * sd / Math.sqrt(n),
      dpsPre: preTime ? preDmg / preTime : null, dpsExec: exTime ? exDmg / exTime : null,   // above / below the execute threshold
      execPct: cfg.fight.executePct,
      bySpell: agg, avgDuration: durSum / n, lifeTaps: lifeTaps / n, movingTaps: movingTaps / n, minMana: minMana, clipped: clipped / n,
      pushback: { n: push.n / n, time: push.time / n, resisted: push.resisted / n },   // per fight (round 78)
      dotSkips: skipAgg,
      cc: ccAgg ? { dazes: ccAgg.dazes / n, stuns: ccAgg.stuns / n, stunImmune: ccAgg.stunImmune / n } : undefined,   // round 330: per fight [A144]
      log: first.log, firstFight: first,
    };
    // Round 330 [A140]: Soul Harvesting — per fight: Drain Soul casts on dying adds, kills (Soul Harvests), and the mana of
    // the Soul Harvest part of your Spirit regeneration (already in spiritRegenAvg). Only with the setting and the talent.
    if (shAgg) out.mana.harvest = { castsAvg: shAgg.casts / n, killsAvg: shAgg.kills / n, manaAvg: shAgg.mana / n };
    return out;
  };

  // Stat weights: DPS gained per 1 SP, per 1% hit, per 1% crit, per 1% haste, per 1 Int, per 1 Spell Pierce.
  // Common random numbers: baseline and every +stat run use the same seed, so noise largely cancels.
  // ---------- demon health (round 330e) [A142] ----------
  // A demon's maximum health at level 60: (base + perOwnerSta × your Stamina) × (1 + Fel Vitality's health %). 0 = not known.
  WL.petMaxHealth = function (cfg, pet, stats, build) {
    var h = cfg && cfg.petHealth, b = h && h.base && h.base[pet];
    if (!b) return 0;
    return (b + (h.perOwnerSta || 0) * ((stats && stats.sta) || 0)) * (1 + WL.talentValue(build, 'felVitality', 'healthPct') / 100);
  };
  // Averages of the fights' res.petHealth (WL.simulate): per fight, except min (the lowest in any fight), max (fight #1's first
  // demon), deathFightsPct (fights with a death), firstDeathAvg (over the fights with one), tps (the demon's threat a second).
  function petAggNew() { return { n: 0, max: 0, min: Infinity, end: 0, taken: 0, link: 0, energies: 0, funnel: 0, devour: 0, deaths: 0, sacrifices: 0, deathFights: 0, firstDeath: 0, resummons: 0, deadTime: 0, absorbed: 0, pushShielded: 0, tps: 0 }; }
  function petAggAdd(a, r) {
    var p = r.petHealth; if (!p) return;
    if (!a.n) a.max = p.max;
    a.n++; a.min = Math.min(a.min, p.min); a.tps += p.threat / r.duration;
    // 2026-12-18 (speed): written out (was a forEach over the names; the same sums)
    a.end += p.end || 0; a.taken += p.taken || 0; a.link += p.link || 0; a.energies += p.energies || 0; a.funnel += p.funnel || 0; a.devour += p.devour || 0;
    a.deaths += p.deaths || 0; a.sacrifices += p.sacrifices || 0; a.resummons += p.resummons || 0; a.deadTime += p.deadTime || 0; a.absorbed += p.absorbed || 0; a.pushShielded += p.pushShielded || 0;
    if (p.firstDeath !== null) { a.deathFights++; a.firstDeath += p.firstDeath; }
  }
  function petAggDone(a, n) {
    var o = { max: a.max, min: a.min === Infinity ? 0 : a.min, deathFightsPct: 100 * a.deathFights / n, firstDeathAvg: a.deathFights ? a.firstDeath / a.deathFights : null };
    ['end', 'taken', 'link', 'energies', 'funnel', 'devour', 'deaths', 'sacrifices', 'resummons', 'deadTime', 'absorbed', 'pushShielded', 'tps'].forEach(function (k) { o[k + 'Avg'] = a[k] / n; });
    return o;
  }
  // Pet melee hit (round 158, user): 8/17 of your spell hit above the base, from the hit stat itself (not capped). [A99]
  WL.petMeleeHit = function (stats, cb) { var t = cb.petMelee; return Math.max(0, stats.hitPctUncapped - cb.baseHitPct) * (t.hitFromSpell != null ? t.hitFromSpell : 1); };
  WL.STAT_WEIGHT_KEYS = ['sp', 'hitPct', 'critPct', 'hastePct', 'int', 'pierce'];
  WL.WEIGHT_STATS = ['sp', 'hitPct', 'critPct', 'hastePct', 'int', 'pierce', 'spellPen', 'spi', 'sta', 'mp5'];   // round 157: the ones a weight can be computed for (round 374: Stamina)
  // Round 374 (a player: "Xn's sim gives stamina 0 weight on DPS. For undead due to touch of the grave this is not the case"; the
  // user: "yes add the stamina weight"): a race whose fights deal damage by its maximum health (Undead: Touch of the Grave, 4% of
  // it) gets the Stamina weight always, whatever is ticked; others only when Stamina is ticked (their default fights: exactly 0).
  WL.raceHealthDps = function (raceKey) {
    var r = WL.RACES && WL.RACES[raceKey];
    return !!(r && (r.racials || []).some(function (x) { return x.maxHealthPct > 0; }));
  };
  WL.weightKeysFor = function (keys, raceKey) {
    return keys.indexOf('sta') < 0 && WL.raceHealthDps(raceKey) ? keys.concat(['sta']) : keys;
  };
  // One stat-weight run: the baseline DPS (k = null) or the DPS with +weightDeltas[k] of stat k (round 76: split out so
  // the Web Workers can run the 7 runs of a build in parallel; WL.statWeights combines them exactly as before).
  // Round 382: how much of stat k the run adds. Hit only counts up to the cap (combat.maxHitPct, 100%): with less room than the step the run adds
  // exactly the room, so that the weight is per 1% you can still use (rounds 5–381 divided the gain by the full 2%); with under
  // 0.5% of room, too small a step to measure, it takes 2% away instead. At or over the cap the step stays (more hit: no gain).
  WL.weightStep = function (build, raceKey, cfg, k) {
    var d = cfg.weightDeltas[k]; if (k !== 'hitPct' || !build) return d;
    var room = cfg.combat.maxHitPct - WL.computeStats(build, raceKey, cfg).hitPctUncapped;
    return !(room > 1e-6) || room >= d ? d : room < 0.5 ? -d : room;
  };
  WL.statWeightRun = function (build, raceKey, cfg, n, k) {
    var c = cfg;
    if (k) { c = JSON.parse(JSON.stringify(cfg)); c.extra = c.extra || {}; c.extra[k] = (c.extra[k] || 0) + WL.weightStep(build, raceKey, cfg, k); }
    return WL.simulate(build, raceKey, c, { iterations: n, log: false }).dps;
  };
  // build, raceKey: whose weights these are (for the step of hit, WL.weightStep).
  WL.combineWeights = function (cfg, base, dpsByKey, build, raceKey) {
    var out = { base: base };
    WL.WEIGHT_STATS.forEach(function (k) { if (k in dpsByKey) out[k] = (dpsByKey[k] - base) / WL.weightStep(build, raceKey, cfg, k); });   // round 157: the stats that were run, in a fixed order
    return out;
  };
  WL.statWeights = function (build, raceKey, cfg, n) {
    var base = WL.statWeightRun(build, raceKey, cfg, n, null), by = {};
    WL.STAT_WEIGHT_KEYS.forEach(function (k) { by[k] = WL.statWeightRun(build, raceKey, cfg, n, k); });
    return WL.combineWeights(cfg, base, by, build, raceKey);
  };
})(window.WL, Math, Infinity, Object, Array, isFinite, Float64Array, Int32Array);
