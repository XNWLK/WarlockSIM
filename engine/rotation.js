// Rotation actions. A build's `rotation` is an ordered list of these keys; at every decision point the engine
// casts the FIRST action whose condition returns a spell key. Conditions read the sim state `S` (see engine/sim.js).
//
//   S.t            current time (s)          S.remaining   fight time left (s)
//   S.has(key)     spell available (talented)  S.ready(key) cooldown ready
//   S.dotLeft(key) seconds left on own DoT (0 if absent)
//   S.castTime(key) hasted cast time now     S.buff(name) buff/debuff active
//   S.targetHpPct  target health % (falls linearly [A24])
window.WL = window.WL || {};
// Round 311 (speed): WL, Math and Infinity are parameters of this function (its functions are used in this file only).
(function (WL, Math, Infinity) {

// A DoT should be (re)applied when it is missing or will expire before the new cast lands. Near the end of the fight
// (the new DoT cannot run its full duration) the engine's end-of-fight check S.dotWorth decides: recast only if the
// damage it still adds beats the filler in the same time (round 53, A69). With that check switched off
// (options.dotEndCheck = false, S.dotWorth returns null) the old rule applies: at least `minTicks` ticks must fit.
function dotWorthOr(S, key, ti, oldRule) { var w = S.dotWorth ? S.dotWorth(key, ti) : null; return w === null ? oldRule : w; }
function dotNeeded(S, key, minTicks) {
  if (!S.has(key)) return false;
  if (S.dotLeft(key) > S.castTime(key)) return false;
  var w = S.dotWorth ? S.dotWorth(key, 0) : null;                         // round 311: the old rule is only worked out when it decides
  return w === null ? S.remaining - S.castTime(key) >= (S.spells || WL.SPELLS)[key].tickEvery * (minTicks || 2) : w;
}
// Round 311 (speed): what the checks below read of the whole priority — its fillers (actions, conditional ones too, in order) and
// the DoTs it keeps up (WL.DOT_ACTIONS). The engine makes it once a run and keeps it in S.prio; without it, or for another build
// (a pet swap), it is made on the spot.
WL.prioOf = function (build) {
  var rot = WL.expandGroups(build), o = { build: build, fillers: [], dots: [] };
  rot.forEach(function (k) {
    var A = WL.actionOf(k, build), d = WL.DOT_ACTIONS[k];
    if (A && (A.filler || A.preFiller)) o.fillers.push(A);
    if (d) o.dots.push(d);
  });
  return o;
};
function prioOf(S) { return S.prio && S.prio.build === S.build ? S.prio : WL.prioOf(S.build); }

// The DoTs a priority list keeps up, for "Wrack when the shortest DoT has more than _ s left" (round 106): action → DoT.
// "bane" counts only as Bane of Agony — Bane of Doom is left out (user): it cannot be refreshed before it explodes.
WL.DOT_ACTIONS = { corruption: 'corruption', immolate: 'immolate', siphonLife: 'siphonLife', baneOfAgony: 'baneOfAgony', bane: 'baneOfAgony' };
// Shortest time left on those DoTs. A DoT that is not on the boss right now is not counted (its own action recasts
// it, or the end-of-fight check decided against it); Infinity when none is running.
WL.minDotLeft = function (S) {
  var dots = prioOf(S).dots, min = Infinity;
  for (var i = 0; i < dots.length; i++) {
    var left = S.dotLeft(dots[i]);
    if (left > 0 && left < min) min = left;
  }
  return min;
};

var MULTI_DOTS = ['curseOfElements', 'corruption', 'siphonLife', 'baneOfAgony', 'immolate'];
WL.COE_REFRESH_S = 3;   // round 316: Curse of the Elements is recast with this much (or less) left
WL.CONFLAG_EXPIRE_S = 3;   // "about to expire" for conflagrateExpire: one Immolate tick interval
WL.ACTIONS = {
  // Keep Curse of the Elements on the boss. [A34] Round 316 (found while putting it first for the raid): recast with
  // WL.COE_REFRESH_S (3 s) or less left — before, only once it had fallen off, so it could drop for up to a cast (a 2.5 s
  // Shadow Bolt started just before it ran out) in fights over 5 minutes.
  curseOfElements: {
    label: 'Curse of the Elements if missing (or 3 s or less left)',
    pick: function (S) { return S.cfg.options.useCurseOfElements && (S.buff('coe') ? S.buffs.coe - S.t : 0) <= WL.COE_REFRESH_S && S.remaining > 10 ? 'curseOfElements' : null; },
  },
  // Round 330 (user: "i want all talents to be implemented") [A144]: Curse of Exhaustion (talent) on the boss — missing, or
  // WL.COE_REFRESH_S (3 s) or less left. One curse of yours per target: never cast over your own Curse of the Elements (so a
  // priority with both keeps the Curse of the Elements; another Warlock's does not count). No end-of-fight cut-off: the slow
  // is kept up to the end. It deals no damage (the boss does not move in the sim).
  curseOfExhaustion: {
    label: 'Curse of Exhaustion if missing (or 3 s or less left), unless your Curse of the Elements is on the boss',
    pick: function (S) { return S.has('curseOfExhaustion') && (S.buff('coex') ? S.buffs.coex - S.t : 0) <= WL.COE_REFRESH_S && !(S.ownCoe && S.ownCoe()) ? 'curseOfExhaustion' : null; },
  },
  // Round 219 (user: "make the sim use trinkets that have an on use effect … add the APL for it. make the APL a global
  // 'activate trinket'"): every on-use trinket you wear (not the mana ones) that is ready — off the global cooldown, so the
  // priority goes on to the next action at once. With it in the priority, the trinkets' own "Use" settings are not read
  // (except "never"). Give it a condition (APL) to time it.
  activateTrinket: {
    label: 'Activate trinket (every on-use trinket that is ready; off the GCD)',
    pick: function (S) { return S.trinketReady && S.trinketReady() ? 'trinket:use' : null; },
  },
  // Nightfall proc: instant Shadow Bolt.
  shadowTrance: {
    label: 'Shadow Bolt (Nightfall rank) if Shadow Trance (Nightfall) is up',   // round 317: was "(max rank)"; the build's Nightfall rank (Spell ranks, default Highest)
    pick: function (S) { return S.buff('shadowTrance') ? 'shadowBolt' : null; },
  },
  // One Bane per target: Bane of Doom when ready and it will explode before the fight ends, else Bane of Agony.
  bane: {
    label: 'Bane of Doom if ≥60 s left and ready, else Bane of Agony if no Bane (while it still pays off)',
    pick: function (S) {
      if (S.dotLeft('baneOfDoom') > 0 || S.dotLeft('baneOfAgony') > 0) return null;
      if (S.ready('baneOfDoom') && S.remaining >= 60) return 'baneOfDoom';
      if (S.has('baneOfAgony') && dotWorthOr(S, 'baneOfAgony', 0, S.remaining >= 12)) return 'baneOfAgony';
      return null;
    },
  },
  // Bane of Agony for the whole fight, never Bane of Doom (round 56, user) — use it instead of `bane`. Cast when no Bane
  // is on the target; near the end of the fight only while it still pays off (A69; check off: ≥ 12 s left).
  baneOfAgony: {
    label: 'Bane of Agony if no Bane (never Bane of Doom)',
    pick: function (S) {
      if (S.dotLeft('baneOfDoom') > 0 || S.dotLeft('baneOfAgony') > 0) return null;
      return S.has('baneOfAgony') && dotWorthOr(S, 'baneOfAgony', 0, S.remaining >= 12) ? 'baneOfAgony' : null;
    },
  },
  corruption: { label: 'Corruption if missing/expiring', pick: function (S) { return dotNeeded(S, 'corruption') ? 'corruption' : null; } },
  siphonLife: { label: 'Siphon Life if missing/expiring', pick: function (S) { return dotNeeded(S, 'siphonLife') ? 'siphonLife' : null; } },
  // With "Conflagrate only when Immolate is about to expire" in the list (round 97) an Immolate that is still up is not
  // refreshed while Conflagrate is ready: the Conflagrate goes first and takes that Immolate, then the new one is cast.
  immolate:   { label: 'Immolate if missing/expiring', pick: function (S) {
    if (S.build.rotation.indexOf('conflagrateExpire') >= 0 && S.has('conflagrate') && S.ready('conflagrate') && S.dotLeft('immolate') > 0) return null;
    return dotNeeded(S, 'immolate') ? 'immolate' : null;
  } },
  conflagrate: {
    label: 'Conflagrate on cooldown while Immolate is up',
    pick: function (S) { return S.has('conflagrate') && S.ready('conflagrate') && S.dotLeft('immolate') > 0 ? 'conflagrate' : null; },
  },
  // Conflagrate only when Immolate is about to expire (round 97, user): Conflagrate consumes Immolate, so on cooldown it
  // cuts Immolate short (10 s cooldown vs 15 s Immolate). Here it waits until Immolate has at most CONFLAG_EXPIRE_S left —
  // 4 of its 5 ticks are done — and the Immolate action above / below then recasts it. Works at any place in the list.
  conflagrateExpire: {
    label: 'Conflagrate only when Immolate is about to expire (≤ 3 s left)',
    pick: function (S) {
      if (!S.has('conflagrate') || !S.ready('conflagrate')) return null;
      var left = S.dotLeft('immolate');
      return left > 0 && left <= WL.CONFLAG_EXPIRE_S ? 'conflagrate' : null;
    },
  },
  shadowburn: {
    label: 'Shadowburn on cooldown (needs a Soul Shard)',
    pick: function (S) { return S.has('shadowburn') && S.ready('shadowburn') && S.shards > 0 ? 'shadowburn' : null; },
  },
  // Shadowburn only to keep Shadow and Flame's Fire buff (+20% Fire at 5/5 since the patch of 2026-11-03, 20 s) up: cast when the buff is missing or has
  // ≤ 3 s left (≈ one filler cast, so the refresh is not pushed past the expiry), instead of on every 15 s cooldown
  // (user, round 25). Tested thresholds 1 GCD / 2.5 / 3 / 4 s: all within noise of "on cooldown" (04_EXPLORATION §14).
  shadowburnSnF: {
    label: 'Shadowburn only to keep Shadow and Flame (Fire bonus) up (≤ 3 s left)',
    pick: function (S) {
      if (!S.has('shadowburn') || !S.build.talents.shadowAndFlame || !S.ready('shadowburn') || !(S.shards > 0)) return null;
      var left = S.buff('snfFire') ? S.buffs.snfFire - S.t : 0;
      return left <= 3 ? 'shadowburn' : null;
    },
  },
  // Conflagrate only to keep Shadow and Flame's Shadow buff (+20% Shadow at 5/5 since the patch of 2026-11-03, 20 s) up (round 67, user; like shadowburnSnF):
  // cast when the buff is missing or has ≤ 3 s left, instead of on every 10 s cooldown. Needs Immolate on the target.
  conflagrateSnF: {
    label: 'Conflagrate only to keep Shadow and Flame (Shadow bonus) up (≤ 3 s left)',
    pick: function (S) {
      if (!S.has('conflagrate') || !S.build.talents.shadowAndFlame || !S.ready('conflagrate') || !(S.dotLeft('immolate') > 0)) return null;
      var left = S.buff('snfShadow') ? S.buffs.snfShadow - S.t : 0;
      return left <= 3 ? 'conflagrate' : null;
    },
  },
  // Multi-DoT (round 27, A61): keep Corruption / Siphon Life / Bane of Agony / Immolate on targets 2 and 3.
  // Same refresh rule as on the boss (missing or expiring; near the end only while it still pays off, round 53). The Havoc target cannot
  // take Bane of Agony (one Bane per target). Sets S.nextTarget so the engine applies the spell to that target.
  // Round 39: your Curse of the Elements goes on each extra target first (when "Keep Curse of the Elements up" is on;
  // one curse per target, a Bane is not a curse) — it raises your damage there by 10%.
  multiDot: {
    label: 'Keep Curse of the Elements and DoTs on the extra targets (multi-DoT)',
    pick: function (S) {
      var order = MULTI_DOTS;
      for (var ti = 2; ti <= (S.multiTargets || 1); ti++) {
        for (var j = 0; j < order.length; j++) {
          var k = order[j];
          if (k === 'curseOfElements') {
            if (S.cfg.options.useCurseOfElements && S.xDebLeft(ti, 'coe') <= WL.COE_REFRESH_S && S.remaining > 10) { S.nextTarget = ti; return k; }   // round 316: 3 s
            continue;
          }
          if (!S.has(k) || (k === 'baneOfAgony' && ti === S.havocTarget)) continue;
          if (S.xDotLeft(ti, k) > S.castTime(k)) continue;
          var w = S.dotWorth ? S.dotWorth(k, ti) : null;
          if (!(w === null ? S.remaining - S.castTime(k) >= (S.spells || WL.SPELLS)[k].tickEvery * 2 : w)) continue;
          S.nextTarget = ti; return k;
        }
      }
      return null;
    },
  },
  // Improved Shadow Bolt on the extra targets (round 39, user: per-target ISB): ISB only lands on the target a Shadow Bolt
  // crits. This casts Shadow Bolt at an extra target that has at least one of your DoTs and no ISB (or ISB running out
  // before the cast lands). Needs Improved Shadow Bolt; does nothing with 1 target.
  shadowBoltSpread: {
    label: 'Shadow Bolt an extra target that has your DoTs but no Improved Shadow Bolt',
    pick: function (S) {
      if (!S.build.talents.improvedShadowBolt) return null;
      var dots = ['corruption', 'siphonLife', 'baneOfAgony', 'immolate'];
      for (var ti = 2; ti <= (S.multiTargets || 1); ti++) {
        if (S.xDebLeft(ti, 'isb') > S.castTime('shadowBolt')) continue;
        if (!dots.some(function (k) { return S.xDotLeft(ti, k) > 0; })) continue;
        S.nextTarget = ti; return 'shadowBolt';
      }
      return null;
    },
  },
  // Keep Improved Shadow Bolt up on the boss (round 63, user; A72): cast the max-rank Shadow Bolt while the debuff is
  // missing or runs out before the bolt lands, so a Fire build's Shadow damage (Corruption, Banes, Shadowburn, Siphon Life)
  // gets +20%; the rest of the time the build's own filler (e.g. Incinerate). Put it right above the filler. Needs the talent.
  isbUpkeep: {
    label: 'Shadow Bolt to keep Improved Shadow Bolt up on the boss',   // round 317: was "(max rank)"; the build's Shadow Bolt rank
    pick: function (S) {
      if (!S.build.talents.improvedShadowBolt) return null;
      var left = S.buff('isb') ? S.buffs.isb - S.t : 0;
      return left <= S.castTime('shadowBolt') ? 'shadowBolt' : null;
    },
  },
  // Death Coil (round 71, user; damage only, the heal is not modelled) [A74]
  deathCoil: {
    label: 'Death Coil on cooldown',
    pick: function (S) { return S.ready('deathCoil') ? 'deathCoil' : null; },
  },
  // Finisher: the last spell before the boss dies — when the time left is shorter than the filler's cast (so a normal
  // spell could not land any more) and Death Coil can still land (travel time). Put it at the top of the priority.
  deathCoilFinisher: {
    label: 'Death Coil as the finisher (when the filler would not land before the boss dies)',
    pick: function (S) {
      if (!S.ready('deathCoil') || S.inFinisher) return null;           // round 382: a filler whose own condition asks for this check (it would never end): no
      var F = prioOf(S).fillers, f = null;
      S.inFinisher = true;
      // what the list would cast as its filler right now: a conditional filler (preFiller, round 106) when it applies, else the filler
      for (var i = 0; i < F.length && !f; i++) f = F[i].pick(S);
      S.inFinisher = false;
      var sf = f && (S.spells || WL.SPELLS)[f], need = !f ? S.gcd() : sf.kind === 'channel' ? sf.tickEvery : Math.max(S.castTime(f), 0.001);
      var travel = Math.max(0, (S.cfg.fight.travelMs || 0) / 1000);
      return S.remaining < need - 1e-6 && S.remaining > travel + 1e-6 ? 'deathCoil' : null;
    },
  },
  // Mid-fight pet swap (round 35, A63): the first time the boss is in the execute phase, sacrifice the active pet
  // (Demonic Sacrifice, off the GCD), Fel Domination (off the GCD) and summon the other demon (10 − 5.5 Fel Domination − 4
  // Master Summoner 2/2 = a 0.5 s cast inside one GCD; round 368 (game data 1.60.1.71542, Xn: fix): was instant with Fel Domination −6 s). Needs Demonic Sacrifice, Demonic Pact and Fel Domination. The sim then
  // uses the new sacrifice buff and the new pet for the rest of the fight.
  swapToImp: {
    label: 'At execute: sacrifice the pet, Fel Domination, summon the Imp',
    pick: function (S) { return S.canSwap && S.canSwap('imp') ? 'swap:imp' : null; },
  },
  swapToSuccubus: {
    label: 'At execute: sacrifice the pet, Fel Domination, summon the Succubus',
    pick: function (S) { return S.canSwap && S.canSwap('succubus') ? 'swap:succubus' : null; },
  },
  // Searing Pain only in the execute phase (where Decimation makes Soul Fire fast; its +6% applies at any health since round 275) — place it above the
  // normal filler to change fillers at execute (round 35).
  searingPainExecute: {
    label: 'Searing Pain in the execute phase (below the execute threshold)',
    pick: function (S) { return S.targetHpPct < S.cfg.fight.executePct ? 'searingPain' : null; },
  },
  // Searing Pain in the execute phase only to trigger Decimation (round 98, user): one Searing Pain right before Soul Fire
  // comes off cooldown, when the buff would not be up by then — for fillers that do not trigger Decimation themselves
  // (Drain Life, Wrack, Incinerate). The filler stays the filler. Does nothing without a Soul Fire action in the list,
  // or when the Soul Fire could not be cast before the boss dies.
  searingPainDecimation: {
    label: 'Searing Pain in the execute phase only to trigger Decimation (for Soul Fire)',
    pick: function (S) {
      var rank = S.build.talents.decimation, rot = S.build.rotation;
      if (!rank || !(S.targetHpPct < S.cfg.fight.executePct)) return null;
      if (rot.indexOf('soulFire') < 0 && rot.indexOf('soulFireShards') < 0) return null;
      var cd = Math.max(0, (S.cds.soulFire || 0) - S.t), up = S.buff('decimation') ? S.buffs.decimation - S.t : 0;
      if (up > cd) return null;                                           // Decimation is already up when Soul Fire is ready
      var sp = S.castTime('searingPain');
      if (cd > sp) return null;                                           // too early: the filler goes first
      var sf = S.castTime('soulFire') * (S.buff('decimation') ? 1 : 1 - WL.TALENT_BY_KEY.decimation.v.sfCastRedPct[rank - 1] / 100);
      return S.remaining >= Math.max(sp, S.gcd()) + sf ? 'searingPain' : null;
    },
  },
  // Soul Fire only while Decimation makes it free and fast (no shard spending otherwise).
  soulFire: {
    label: 'Soul Fire while Decimation buff is up',
    pick: function (S) { return S.buff('decimation') && S.ready('soulFire') ? 'soulFire' : null; },
  },
  // Demonic Energies: Life Tap early to keep the pet casting. Only when the pet is about to run dry
  // and the Warlock has room for the whole tap (the pet only gets mana the Warlock actually gains).
  lifeTapPet: {
    label: 'Life Tap to feed the pet (Demonic Energies) when it is nearly out of mana',
    pick: function (S) {
      if (!S.build.talents.demonicEnergies || !S.build.pet) return null;
      if (S.petMana() >= 2 * S.petSpellCost()) return null;
      return S.maxMana - S.mana >= S.tapGain() ? 'lifeTap' : null;
    },
  },
  // Round 330e (user: "i want all talents to be implemented") [A142]: Health Funnel (a channel that heals your demon for your
  // health; engine/sim.js startFunnel) when the demon is below _% of its maximum health (build.params.healthFunnel.pct, default 50).
  // The engine also needs a demon that can be healed and your health for the whole channel (funnelOk).
  healthFunnel: {
    label: 'Health Funnel when your demon is below _% health',
    params: [{ key: 'pct', def: 50, min: 1, max: 100, name: 'demon health %' }],
    pick: function (S) {
      if (!S.build.pet || !S.petHpPct) return null;
      var p = S.build.params && S.build.params.healthFunnel, pct = p && p.pct != null ? p.pct : 50;
      return S.petHpPct() < pct ? 'healthFunnel' : null;
    },
  },
  // Life Tap early (round 104, user): when mana is below X% of your maximum and more than Y s of the fight remain. X and Y
  // are the build's own numbers (build.params.lifeTapBelow = { pct, sec }, typed into the build editor; `params` below
  // lists them with their defaults and limits — the "_" in the label are where they go). The automatic Life Tap (mana
  // below the next spell's cost) stays as it is.
  lifeTapBelow: {
    label: 'Life Tap when mana is below _% and more than _ s remain',
    params: [{ key: 'pct', def: 40, min: 1, max: 100, name: 'mana %' }, { key: 'sec', def: 25, min: 0, max: 3600, name: 'seconds left' }],
    pick: function (S) {
      var p = S.build.params && S.build.params.lifeTapBelow;
      var pct = p && p.pct != null ? p.pct : 40, sec = p && p.sec != null ? p.sec : 25;
      return S.mana < S.maxMana * pct / 100 && S.remaining > sec ? 'lifeTap' : null;
    },
  },
  // Round 168 (user): Life Tap only when the mana you have will not last the rest of the fight. The fight so far gives the
  // rate your mana goes down (what you spent minus everything you got back except Life Tap, per second); that rate × the
  // time left is what you still need. It taps while you have less than that, mana is below _% and more than _ s remain.
  // Not while free mana is ready and would come by itself as your mana falls (Innervate / Mana Tide below 50%, a mana potion,
  // rune or mana trinket once its amount is missing): that comes first. With plenty of mana it taps less; with little, the same.
  lifeTapNeed: {
    label: 'Life Tap when the rest of the fight needs more mana than you have and no free mana is ready (below _% mana, more than _ s left)',
    params: [{ key: 'pct', def: 90, min: 1, max: 100, name: 'mana %' }, { key: 'sec', def: 10, min: 0, max: 3600, name: 'seconds left' }],
    pick: function (S) {
      var p = S.build.params && S.build.params.lifeTapNeed;
      var pct = p && p.pct != null ? p.pct : 90, sec = p && p.sec != null ? p.sec : 10;
      if (!(S.mana < S.maxMana * pct / 100) || !(S.remaining > sec)) return null;
      var fm = S.freeManaLevel ? S.freeManaLevel() : 0;
      if (fm > 0 && S.mana >= fm) return null;                          // free mana is ready: use it first
      return S.mana < S.manaNeedLeft() ? 'lifeTap' : null;
    },
  },
  // Demonic Brand upkeep: Searing Pain when the brand is down (or out of charges) and a pet is out.
  // Round 282 (user: "yes apply all three", after round 280's look at Shadow Demo): also when the brand has less than X s left
  // (build.params.searingPainBrand.sec; default 0 = only when it is down, as before), so the new brand is on before the old one ends.
  searingPainBrand: {
    label: 'Searing Pain to (re)apply Demonic Brand when it is down or has less than _ s left',
    params: [{ key: 'sec', def: 0, min: 0, max: 10, name: 'seconds left on the brand' }],
    pick: function (S) {
      if (!S.build.talents.demonicBrand || !S.build.pet) return null;
      if (!S.buff('brand') || !(S.brandCharges > 0)) return 'searingPain';
      var p = S.build.params && S.build.params.searingPainBrand, sec = p && p.sec != null ? p.sec : 0;
      return S.buffs.brand - S.t < sec ? 'searingPain' : null;
    },
  },
  // Soul Fire on cooldown, spending a Soul Shard when Decimation is not up (tests whether shards should be spent). [A25]
  soulFireShards: {
    label: 'Soul Fire on cooldown (spends a Soul Shard outside Decimation)',
    pick: function (S) { return S.ready('soulFire') && (S.buff('decimation') || S.shards > 0) ? 'soulFire' : null; },
  },
  // Wrack only while your DoTs have time left (round 106, user feedback): starts a Wrack when the shortest of the DoTs
  // this priority list keeps up (WL.DOT_ACTIONS, Bane of Doom left out) has more than X s left; otherwise it passes and
  // the list goes on to the filler below it (Shadow Bolt, Drain Life, …). X = build.params.wrackDots.sec (default 6 = one
  // full Wrack). Not a filler itself: the list still needs one at the end. A running Wrack is clipped as before when
  // something above it becomes due.
  wrackDots: {
    label: 'Wrack when the shortest DoT has more than _ s left',
    preFiller: true,                                                    // a filler with a condition: sits above the real filler
    params: [{ key: 'sec', def: 6, min: 0, max: 60, name: 'seconds left on the shortest DoT' }],
    pick: function (S) {
      if (!S.has('wrack')) return null;
      var p = S.build.params && S.build.params.wrackDots, sec = p && p.sec != null ? p.sec : 6;
      return WL.minDotLeft(S) > sec ? 'wrack' : null;
    },
  },
  // Round 383 (Xn: "rank 2 benefits from full spellpower"): the highest rank of Shadow Bolt above a low-rank Shadow Bolt filler
  // (Spell ranks): while mana is at or above _% of the maximum, and in the last _ s of the fight, where left-over mana is worth
  // nothing. Only when that bolt still lands before the end (else the shorter low rank gets its turn).
  shadowBoltMax: {
    label: 'Shadow Bolt (highest rank) when mana is at least _% or less than _ s remain',
    preFiller: true,                                                    // a filler with a condition: sits above the real filler
    params: [{ key: 'pct', def: 50, min: 0, max: 100, name: 'mana %' }, { key: 'sec', def: 12, min: 0, max: 3600, name: 'seconds left' }],
    pick: function (S) {
      var p = S.build.params && S.build.params.shadowBoltMax, pct = p && p.pct != null ? p.pct : 50, sec = p && p.sec != null ? p.sec : 12;
      if (!(S.mana >= S.maxMana * pct / 100 || S.remaining <= sec)) return null;
      return S.remaining > S.castTime('shadowBoltMax') ? 'shadowBoltMax' : null;
    },
  },
  // Fillers (always available).
  // Round 288 (user: "yes do it as one package."): the Wrack filler can cast Wrack again on itself after its tick N
  // (build.params.wrack.tick; 0 = never, the default): at that tick, with the global cooldown ready and nothing above it due,
  // the channel is cut fight.channelEndDelayMs later and a new Wrack starts (engine/sim.js RECAST / chanRecast), so the
  // reaction delay after a full channel is not paid; the ticks after tick N are lost.
  wrack:       { label: 'Wrack (filler channel), cast again on itself after its tick _ (0 = never)', filler: true,
    params: [{ key: 'tick', def: 0, min: 0, max: 5, name: 'tick (1-5, 0 = never)' }],
    pick: function (S) { return S.has('wrack') ? 'wrack' : null; } },
  shadowBolt:  { label: 'Shadow Bolt (filler)',   filler: true, pick: function () { return 'shadowBolt'; } },
  incinerate:  { label: 'Incinerate (filler)',    filler: true, pick: function (S) { return S.has('incinerate') ? 'incinerate' : null; } },
  drainLife:   { label: 'Drain Life (filler channel)', filler: true, pick: function () { return 'drainLife'; } },
  // AoE channels as fillers (round 100, user): every tick hits every target of the fight (Fight & pets → Targets). [A79]
  hellfire:    { label: 'Hellfire (filler channel, hits every target)', filler: true, pick: function () { return 'hellfire'; } },
  rainOfFire:  { label: 'Rain of Fire (filler channel, hits every target)', filler: true, pick: function () { return 'rainOfFire'; } },
  // Drain Soul removed: its execute bonus no longer exists and it is not used (user, 2026-09-23).
  searingPain: { label: 'Searing Pain (filler)',  filler: true, pick: function () { return 'searingPain'; } },
};

// ---------- rules, groups and variables of your own (round 157, user: "an action priority list" like other sims) ----------
// Besides the actions above, a build's priority can hold
//   'rule:N'     build.rules[N] = { spell, when, name? }: cast `spell` when the condition `when` holds (no condition = always);
//                the spell must be talented and off cooldown. A rule never checks more than you wrote: a DoT rule without
//                "Corruption has ≤ 0 s left" recasts the DoT at once.
//   'group:Name' build.groups[Name] = [action keys]: the group's actions are put in its place (one level; a group in a group
//                is taken out).
// Conditions (`when`, and the named ones in build.vars) are trees of
//   { t: 'all', c: [...] } every one holds · { t: 'any', c: [...] } at least one · { t: 'not', c: node }
//   { t: 'dot',  spell, op, v }  seconds left on your DoT on the boss (0 when it is not up)
//   { t: 'aura', aura, op, v }   seconds left on a buff / debuff (WL.RULE_AURAS; 0 when it is not up)
//   { t: 'cd',   spell, op, v }  seconds until the spell's cooldown is ready (0 = ready)
//   { t: 'fight', what: 'remaining' | 'elapsed' | 'bossHp', op, v }   fight seconds left / gone, boss health %
//   { t: 'mana', op, v }         your mana in % of the maximum · { t: 'shards', op, v } · { t: 'brand', op, v } charges left
//   { t: 'petHp', op, v }        your demon's health in % of its maximum (0 without a demon; round 330e)
//   { t: 'var', name }           a named condition of build.vars
// Round 172 (the APL view of the built-in actions): the checks those actions make, as conditions of their own —
//   { t: 'refresh', spell }      the DoT needs a recast: missing, or runs out before the new cast lands, and still worth it
//   { t: 'paysOff', spell }      the DoT still pays off before the fight ends (the end-of-fight check)
//   { t: 'known', spell }        you know the spell (talent spells) · { t: 'talent', talent, op, v } points in a talent
//   { t: 'pet' }                 a demon is out · { t: 'setting', key: 'coe' } "Keep Curse of the Elements up" is on
//   { t: 'manaNeed' }            the rest of the fight needs more mana than you have (as lifeTapNeed)
//   { t: 'freeMana' }            free mana is ready (Innervate, Mana Tide, a rune, a potion, a mana trinket)
//   { t: 'minDot', op, v }       the shortest DoT this priority keeps up (as wrackDots)
//   { t: 'fsr', op, v }          seconds since you last spent mana (round 186; the 5-second rule: Spirit regenerates from 5 s on,
//                                not while you channel; a cast being cast counts as spending now)
//   { t: 'check', act }          the whole check of a built-in action that has no shorter form (WL.APL_CHECKS)
// op = '<', '<=', '>', '>=' or '='; v = a number, or { var: name } = a named number of build.vars ({ num: 12 }),
// or (round 172) { cast: spell } = that spell's cast time now, { exec: 1 } = the execute threshold (Fight & pets).
WL.RULE_SPELLS = Object.keys(WL.SPELLS).filter(function (k) { return k !== 'drainSoul' && k !== 'baneOfHavoc'; });
WL.RULE_DOTS = ['corruption', 'immolate', 'siphonLife', 'baneOfAgony', 'baneOfDoom'];
WL.RULE_AURAS = [['shadowTrance', 'Shadow Trance (Nightfall)'], ['decimation', 'Decimation'], ['isb', 'Improved Shadow Bolt on the boss'],
  ['coe', 'Curse of the Elements on the boss'], ['coex', 'Curse of Exhaustion on the boss'], ['brand', 'Demonic Brand on the boss'], ['snfFire', 'Shadow and Flame (Fire)'], ['snfShadow', 'Shadow and Flame (Shadow)'],
  ['bloodFury', 'Blood Fury'], ['berserking', 'Berserking'], ['eureka', 'Eureka!'], ['powerInfusion', 'Power Infusion'], ['spPotion', 'Spellblasting potion']];
WL.RULE_OPS = ['<', '<=', '>', '>=', '='];
// Round 172: exact, like the built-in actions (a tolerance made a rule and its action disagree at an exact 60.000 s); '=' keeps one.
// Seconds left on a cooldown; 0 as soon as the spell is ready (round 383: the tolerance of S.ready — rounding could leave 1e-14 s,
// and "cooldown at most 0" missed the moment).
function ruleCd(S, k) { var x = (S.cds[k] || 0) - S.t; return x > 1e-9 ? x : 0; }
function ruleCmp(a, op, b) { return op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : op === '>=' ? a >= b : Math.abs(a - b) < 1e-6; }
WL.ruleNum = function (v, build, S) {
  if (v && typeof v === 'object' && v.var != null) { var x = ((build && build.vars) || {})[v.var]; return x && typeof x.num === 'number' ? x.num : NaN; }
  if (v && typeof v === 'object' && v.cast != null) return !WL.SPELLS[v.cast] ? NaN : S ? ruleCast(S, v.cast) : 1;   // round 172 (S: in a fight; without it a stand-in for the checks)
  if (v && typeof v === 'object' && v.exec) return S ? S.cfg.fight.executePct : 1;
  if (v && typeof v === 'object') return NaN;
  return +v;
};
WL.ruleCond = function (n, S, build, depth) {
  if (!n) return true;
  depth = depth || 0; if (depth > 12) return false;                      // a variable that refers to itself
  var b = build || S.build, val = function () { return WL.ruleNum(n.v, b, S); };
  switch (n.t) {
    case 'all': return (n.c || []).every(function (x) { return WL.ruleCond(x, S, b, depth + 1); });
    case 'any': return (n.c || []).some(function (x) { return WL.ruleCond(x, S, b, depth + 1); });
    case 'not': return !WL.ruleCond(n.c, S, b, depth + 1);
    case 'dot': return ruleCmp(Math.max(0, S.dotLeft(n.spell)), n.op, val());
    case 'aura': return ruleCmp(S.buff(n.aura) ? S.buffs[n.aura] - S.t : 0, n.op, val());
    case 'cd': return ruleCmp(ruleCd(S, n.spell), n.op, val());
    case 'fight': return ruleCmp(n.what === 'elapsed' ? S.t : n.what === 'bossHp' ? S.targetHpPct : S.remaining, n.op, val());
    case 'mana': return ruleCmp(S.mana, n.op, S.maxMana * val() / 100);   // round 172: the same sum as the Life Tap actions
    case 'shards': return ruleCmp(S.shards, n.op, val());
    case 'brand': return ruleCmp(S.buff('brand') ? S.brandCharges || 0 : 0, n.op, val());
    case 'petHp': return ruleCmp(S.petHpPct ? S.petHpPct() : 0, n.op, val());   // round 330e: your demon's health % (0 without one) [A142]
    case 'var': { var x = ((b && b.vars) || {})[n.name]; return !!(x && x.cond) && WL.ruleCond(x.cond, S, b, depth + 1); }
    // round 172: the built-in actions' own checks (each exactly as the action makes it)
    case 'known': return !!S.has(n.spell);
    case 'talent': return ruleCmp(((b && b.talents) || {})[n.talent] || 0, n.op, val());
    case 'pet': return !!(b && b.pet);
    case 'setting': return n.key === 'coe' && !!S.cfg.options.useCurseOfElements;
    case 'refresh': return !!WL.SPELLS[n.spell] && dotNeeded(S, n.spell);
    case 'paysOff': return !!WL.SPELLS[n.spell] && !!S.has(n.spell) && dotWorthOr(S, n.spell, 0, n.spell === 'baneOfAgony' ? S.remaining >= 12 : S.remaining - S.castTime(n.spell) >= (S.spells || WL.SPELLS)[n.spell].tickEvery * 2);
    case 'manaNeed': return !!S.manaNeedLeft && S.mana < S.manaNeedLeft();
    case 'freeMana': return !!S.freeManaLevel && S.mana >= S.freeManaLevel() && S.freeManaLevel() > 0;
    case 'minDot': return ruleCmp(WL.minDotLeft(S), n.op, val());
    case 'fsr': return ruleCmp(S.spendAt != null ? 0 : S.t - S.lastSpend, n.op, val());   // nothing spent yet: Infinity
    case 'check': return !!WL.APL_CHECKS[n.act] && WL.ACTIONS[n.act].pick(S) != null;
  }
  return false;
};
// Round 311 (speed): the same condition as a function of S, for an action / rule that is asked at every decision (the build given
// to WL.actionOf; its numbers and variables are read once, when it is first asked). Each node gives what WL.ruleCond gives.
// Round 382: the cast time a condition asks for; a spell this build does not have: its plain cast time (it stopped the fight).
function ruleCast(S, k) { return S.table && !S.table[k] ? WL.SPELLS[k].cast || 0 : S.castTime(k); }
function ruleNumOf(v, b) {                                                // the number: { n } fixed, or { f: function of S }
  if (v && typeof v === 'object' && v.var == null && v.cast != null && WL.SPELLS[v.cast]) { var k = v.cast; return { n: 0, f: function (S) { return ruleCast(S, k); } }; }
  if (v && typeof v === 'object' && v.var == null && v.cast == null && v.exec) return { n: 0, f: function (S) { return S.cfg.fight.executePct; } };
  return { n: WL.ruleNum(v, b), f: null };
}
function condOf(n, b, depth) {
  if (!n) return function () { return true; };
  if (depth > 12) return function () { return false; };
  var c = Array.isArray(n.c) ? n.c : null, list, i, x, op = n.op, k = n.spell, N = ruleNumOf(n.v, b), v = N.n, f = N.f;
  switch (n.t) {
    case 'all': case 'any':
      if (n.c && !c) break;
      list = []; if (c) for (i = 0; i < c.length; i++) list.push(condOf(c[i], b, depth + 1));
      return n.t === 'all' ? function (S) { for (var j = 0; j < list.length; j++) if (!list[j](S)) return false; return true; }
        : function (S) { for (var j = 0; j < list.length; j++) if (list[j](S)) return true; return false; };
    case 'not': x = condOf(n.c, b, depth + 1); return function (S) { return !x(S); };
    case 'var': {
      var q = ((b && b.vars) || {})[n.name], g = null; if (!(q && q.cond)) return function () { return false; };
      return function (S) { return (g || (g = condOf(q.cond, b, depth + 1)))(S); };   // made when asked: a variable may name itself
    }
    case 'dot': return function (S) { return ruleCmp(Math.max(0, S.dotLeft(k)), op, f ? f(S) : v); };
    case 'aura': { var a = n.aura; return function (S) { return ruleCmp(S.buff(a) ? S.buffs[a] - S.t : 0, op, f ? f(S) : v); }; }
    case 'cd': return function (S) { return ruleCmp(ruleCd(S, k), op, f ? f(S) : v); };
    case 'fight':
      if (n.what === 'elapsed') return function (S) { return ruleCmp(S.t, op, f ? f(S) : v); };
      if (n.what === 'bossHp') return function (S) { return ruleCmp(S.targetHpPct, op, f ? f(S) : v); };
      return function (S) { return ruleCmp(S.remaining, op, f ? f(S) : v); };
    case 'mana': return function (S) { return ruleCmp(S.mana, op, S.maxMana * (f ? f(S) : v) / 100); };
    case 'fsr': return function (S) { return ruleCmp(S.spendAt != null ? 0 : S.t - S.lastSpend, op, f ? f(S) : v); };
    case 'minDot': return function (S) { return ruleCmp(WL.minDotLeft(S), op, f ? f(S) : v); };
    case 'refresh': if (!WL.SPELLS[k]) return function () { return false; }; return function (S) { return dotNeeded(S, k); };
  }
  return function (S) { return WL.ruleCond(n, S, b, depth); };
}
function lazyCond(w, build) { var f = null; return function (S) { return (f || (f = condOf(w, build, 0)))(S); }; }
// The action object of a priority key for this build (built-in, or one of the build's rules); null when unknown.
WL.actionOf = function (key, build) {
  // Round 166 (user: advanced conditions per priority action): build.actWhen = { actionKey: condition } — the built-in action
  // only fires when its own check AND that condition hold. Same conditions as the rules (WL.ruleCond).
  if (WL.ACTIONS[key]) {
    var base = WL.ACTIONS[key], w = build && build.actWhen && build.actWhen[key];
    if (!w) return base;
    var o = Object.create(base); o.when = w; o.baseLabel = base.label; o.label = base.label + ' — only when ' + WL.condText(w, build);
    o.deep = WL.condDeep(w, build);                                   // round 172: see WL.condDeep
    if (base.filler) { o.filler = false; o.preFiller = true; }        // a filler with a condition can pass: the next filler below it is cast then
    var wf = lazyCond(w, build);                                        // round 311: WL.ruleCond(w, S, build)
    o.pick = function (S) { return wf(S) ? base.pick(S) : null; };
    return o;
  }
  var m = /^rule:(\d+)$/.exec(key || ''), r = m && build && build.rules && build.rules[+m[1]];
  if (!r || WL.RULE_SPELLS.indexOf(r.spell) < 0) return null;
  var rf = lazyCond(r.when, build);
  return { rule: r, label: WL.ruleText(r, build), filler: !r.when, deep: WL.condDeep(r.when, build), pick: function (S) {
    if (!S.has(r.spell) || !S.ready(r.spell)) return null;
    return rf(S) ? r.spell : null;
  } };
};
// Round 172: does a condition run the end-of-fight DoT check or a whole built-in check (refresh, paysOff, check)? The sim
// asks the actions below a DoT what they would cast instead (to value the DoT); such a condition is not asked there — it
// would start that DoT check again, without end.
WL.condDeep = function (n, build, depth) {
  if (!n || (depth || 0) > 12) return false;
  if (n.t === 'refresh' || n.t === 'paysOff' || n.t === 'check') return true;
  if (n.t === 'all' || n.t === 'any') return (n.c || []).some(function (x) { return WL.condDeep(x, build, (depth || 0) + 1); });
  if (n.t === 'not') return WL.condDeep(n.c, build, (depth || 0) + 1);
  if (n.t === 'var') { var x = ((build && build.vars) || {})[n.name]; return !!(x && x.cond) && WL.condDeep(x.cond, build, (depth || 0) + 1); }
  return false;
};
// A condition / rule in words (for the page and the validator).
WL.condText = function (n, build) {
  if (!n) return 'always';
  var sn = function (k) { return (WL.SPELLS[k] || {}).name || k; }, an = function (k) { var a = WL.RULE_AURAS.filter(function (x) { return x[0] === k; })[0]; return a ? a[1] : k; };
  var v = function () { return WL.valText(n.v); }, u = function () { return n.v && typeof n.v === 'object' && n.v.var == null ? '' : ' s'; };
  switch (n.t) {
    case 'all': return (n.c || []).length ? '(' + n.c.map(function (x) { return WL.condText(x, build); }).join(' and ') + ')' : 'always';
    case 'any': return (n.c || []).length ? '(' + n.c.map(function (x) { return WL.condText(x, build); }).join(' or ') + ')' : 'never';
    case 'not': return 'not ' + WL.condText(n.c, build);
    case 'dot': return sn(n.spell) + ' time left ' + n.op + ' ' + v() + u();
    case 'aura': return an(n.aura) + ' time left ' + n.op + ' ' + v() + u();
    case 'cd': return sn(n.spell) + ' cooldown ' + n.op + ' ' + v() + u();
    case 'fight': return (n.what === 'elapsed' ? 'fight time gone' : n.what === 'bossHp' ? 'boss health %' : 'fight time left') + ' ' + n.op + ' ' + v() + (n.what === 'bossHp' ? '' : ' s');
    case 'mana': return 'mana % ' + n.op + ' ' + v();
    case 'shards': return 'Soul Shards ' + n.op + ' ' + v();
    case 'brand': return 'Demonic Brand charges ' + n.op + ' ' + v();
    case 'petHp': return 'demon health % ' + n.op + ' ' + v();
    case 'var': return n.name;
    case 'known': return 'you know ' + sn(n.spell);
    case 'talent': return ((WL.TALENT_BY_KEY[n.talent] || {}).name || n.talent) + ' points ' + n.op + ' ' + v();
    case 'pet': return 'a demon is out';
    case 'setting': return WL.APL_SETTINGS[n.key] || n.key;
    case 'refresh': return sn(n.spell) + ' needs a recast';
    case 'paysOff': return sn(n.spell) + ' still pays off';
    case 'manaNeed': return 'the rest of the fight needs more mana than you have';
    case 'freeMana': return 'free mana is ready';
    case 'minDot': return 'shortest DoT time left ' + n.op + ' ' + v() + u();
    case 'fsr': return 'time since you last spent mana ' + n.op + ' ' + v() + u();
    case 'check': return WL.APL_CHECKS[n.act] || n.act;
  }
  return '?';
};
// A number of a condition in words (round 172: also a cast time, the execute threshold, and "_" for a number you fill in).
WL.valText = function (x) {
  if (x && typeof x === 'object') {
    if (x.var != null) return x.var;
    if (x.cast != null) return ((WL.SPELLS[x.cast] || {}).name || x.cast) + ' cast time';
    if (x.exec) return 'the execute %';
    if (x.param != null) return '_';
  }
  return String(x);
};
WL.ruleText = function (r, build) { return (r.name ? r.name + ': ' : '') + ((WL.SPELLS[r.spell] || {}).name || r.spell) + (r.when ? ' if ' + WL.condText(r.when, build) : '') + WL.recastText(r); };
// Round 288: a Wrack line that casts Wrack again on itself after its tick N (the Wrack filler's number) says so.
WL.recastText = function (r) { return r && r.recastTick > 0 ? ', cast again on itself after its tick ' + r.recastTick : ''; };
// Faults in a rule's condition (unknown spell, aura, operator, variable, a number that is not one).
WL.condErrors = function (n, build, where, depth) {
  var out = [], b = build || {}; depth = depth || 0;
  if (!n) return out;
  if (depth > 12) return [where + ': the condition is nested too deep'];
  var num = function () { var x = WL.ruleNum(n.v, b); if (!isFinite(x)) out.push(where + ': ' + (n.v && n.v.var != null ? 'no number named "' + n.v.var + '"' : n.v && n.v.cast != null ? 'unknown spell "' + n.v.cast + '"' : 'a number is missing')); if (WL.RULE_OPS.indexOf(n.op) < 0) out.push(where + ': unknown comparison "' + n.op + '"'); };
  switch (n.t) {
    case 'all': case 'any': (n.c || []).forEach(function (x) { out = out.concat(WL.condErrors(x, b, where, depth + 1)); }); break;
    case 'not': out = out.concat(WL.condErrors(n.c, b, where, depth + 1)); break;
    case 'dot': if (WL.RULE_DOTS.indexOf(n.spell) < 0) out.push(where + ': "' + n.spell + '" is not a DoT'); num(); break;
    case 'aura': if (!WL.RULE_AURAS.some(function (x) { return x[0] === n.aura; })) out.push(where + ': unknown buff "' + n.aura + '"'); num(); break;
    case 'cd': if (!WL.SPELLS[n.spell]) out.push(where + ': unknown spell "' + n.spell + '"'); num(); break;
    case 'fight': if (['remaining', 'elapsed', 'bossHp'].indexOf(n.what) < 0) out.push(where + ': unknown fight value'); num(); break;
    case 'mana': case 'shards': case 'brand': case 'petHp': num(); break;
    case 'var': { var x = (b.vars || {})[n.name]; if (!x || !x.cond) out.push(where + ': no condition named "' + n.name + '"'); break; }
    case 'known': if (!WL.SPELLS[n.spell]) out.push(where + ': unknown spell "' + n.spell + '"'); break;
    case 'refresh': case 'paysOff': if (WL.RULE_DOTS.indexOf(n.spell) < 0) out.push(where + ': "' + n.spell + '" is not a DoT'); break;
    case 'talent': if (!WL.TALENT_BY_KEY[n.talent]) out.push(where + ': unknown talent "' + n.talent + '"'); num(); break;
    case 'setting': if (!WL.APL_SETTINGS[n.key]) out.push(where + ': unknown setting "' + n.key + '"'); break;
    case 'check': if (!WL.APL_CHECKS[n.act]) out.push(where + ': unknown check "' + n.act + '"'); break;
    case 'pet': case 'manaNeed': case 'freeMana': break;
    case 'minDot': case 'fsr': num(); break;
    default: out.push(where + ': unknown condition');
  }
  return out;
};
// ---------- the APL view of the built-in actions (round 172, user: "convert the default priority rotation into APL's") ----------
// Each built-in action as APL lines: cast `spell` when `when` holds — the same check the action makes (tests/test-round172.js
// compares them decision by decision in real fights). { param: key } = a number of the build (build.params, e.g. Life Tap's
// mana %). An action that picks its own target or swaps the pet has no single-spell form: { special: true }.
WL.APL_CHECKS = { deathCoilFinisher: 'the filler would not land before the boss dies', searingPainDecimation: 'the next Soul Fire needs Decimation',
  lifeTapPet: 'the pet is nearly out of mana and a whole Life Tap fits',
  curseOfExhaustion: 'Curse of Exhaustion is missing or has 3 s or less left, and your Curse of the Elements is not on the boss' };   // round 330 [A144]
WL.APL_SETTINGS = { coe: '"Keep Curse of the Elements up" is on' };
function aplAll() { var c = Array.prototype.slice.call(arguments); return c.length === 1 ? c[0] : { t: 'all', c: c }; }
function aplTal(k) { return { t: 'talent', talent: k, op: '>=', v: 1 }; }
function aplDot(k, op, v) { return { t: 'dot', spell: k, op: op, v: v }; }
function aplAura(k, op, v) { return { t: 'aura', aura: k, op: op, v: v }; }
function aplFight(w, op, v) { return { t: 'fight', what: w, op: op, v: v }; }
var APL_NO_BANE = [aplDot('baneOfDoom', '<=', 0), aplDot('baneOfAgony', '<=', 0)];
var APL_AGONY = { spell: 'baneOfAgony', when: aplAll(APL_NO_BANE[0], APL_NO_BANE[1], { t: 'paysOff', spell: 'baneOfAgony' }) };
WL.APL_TEMPLATES = {
  curseOfElements: [{ spell: 'curseOfElements', when: aplAll({ t: 'setting', key: 'coe' }, aplAura('coe', '<=', 3), aplFight('remaining', '>', 10)) }],   // round 316: 3 s left (WL.COE_REFRESH_S)
  curseOfExhaustion: [{ spell: 'curseOfExhaustion', when: { t: 'check', act: 'curseOfExhaustion' } }],   // round 330 [A144]
  shadowTrance: [{ spell: 'shadowBolt', when: aplAura('shadowTrance', '>', 0) }],
  bane: [{ spell: 'baneOfDoom', when: aplAll(APL_NO_BANE[0], APL_NO_BANE[1], aplFight('remaining', '>=', 60)) }, APL_AGONY],
  baneOfAgony: [APL_AGONY],
  corruption: [{ spell: 'corruption', when: { t: 'refresh', spell: 'corruption' } }],
  siphonLife: [{ spell: 'siphonLife', when: { t: 'refresh', spell: 'siphonLife' } }],
  // with "Conflagrate when Immolate is about to expire" in the list, a running Immolate waits for that Conflagrate
  immolate: function (b) {
    var r = { t: 'refresh', spell: 'immolate' };
    if ((b.rotation || []).indexOf('conflagrateExpire') >= 0) r = aplAll(r, { t: 'not', c: aplAll({ t: 'known', spell: 'conflagrate' }, { t: 'cd', spell: 'conflagrate', op: '<=', v: 0 }, aplDot('immolate', '>', 0)) });
    return [{ spell: 'immolate', when: r }];
  },
  conflagrate: [{ spell: 'conflagrate', when: aplDot('immolate', '>', 0) }],
  conflagrateExpire: [{ spell: 'conflagrate', when: aplAll(aplDot('immolate', '>', 0), aplDot('immolate', '<=', 3)) }],
  shadowburn: [{ spell: 'shadowburn', when: { t: 'shards', op: '>', v: 0 } }],
  shadowburnSnF: [{ spell: 'shadowburn', when: aplAll(aplTal('shadowAndFlame'), { t: 'shards', op: '>', v: 0 }, aplAura('snfFire', '<=', 3)) }],
  conflagrateSnF: [{ spell: 'conflagrate', when: aplAll(aplTal('shadowAndFlame'), aplDot('immolate', '>', 0), aplAura('snfShadow', '<=', 3)) }],
  multiDot: [{ special: true }], shadowBoltSpread: [{ special: true }], swapToImp: [{ special: true }], swapToSuccubus: [{ special: true }],
  activateTrinket: [{ special: true }],   // round 219: uses items, not a spell
  isbUpkeep: [{ spell: 'shadowBolt', when: aplAll(aplTal('improvedShadowBolt'), aplAura('isb', '<=', { cast: 'shadowBolt' })) }],
  deathCoil: [{ spell: 'deathCoil', when: { t: 'cd', spell: 'deathCoil', op: '<=', v: 0 } }],
  deathCoilFinisher: [{ spell: 'deathCoil', when: { t: 'check', act: 'deathCoilFinisher' } }],
  searingPainExecute: [{ spell: 'searingPain', when: aplFight('bossHp', '<', { exec: 1 }) }],
  searingPainDecimation: [{ spell: 'searingPain', when: { t: 'check', act: 'searingPainDecimation' } }],
  soulFire: [{ spell: 'soulFire', when: aplAura('decimation', '>', 0) }],
  lifeTapPet: [{ spell: 'lifeTap', when: { t: 'check', act: 'lifeTapPet' } }],
  healthFunnel: [{ spell: 'healthFunnel', when: aplAll({ t: 'pet' }, { t: 'petHp', op: '<', v: { param: 'pct' } }) }],   // round 330e [A142]
  lifeTapBelow: [{ spell: 'lifeTap', when: aplAll({ t: 'mana', op: '<', v: { param: 'pct' } }, aplFight('remaining', '>', { param: 'sec' })) }],
  lifeTapNeed: [{ spell: 'lifeTap', when: aplAll({ t: 'mana', op: '<', v: { param: 'pct' } }, aplFight('remaining', '>', { param: 'sec' }), { t: 'not', c: { t: 'freeMana' } }, { t: 'manaNeed' }) }],
  // round 282: with "less than _ s left" above 0 the line gets "or the brand has less than _ s left"; at 0 it stays as it was
  searingPainBrand: function (b) { return WL.APL_FORMS.searingPainBrand[WL.actionParams && WL.actionParams(b, 'searingPainBrand').sec > 0 ? 1 : 0].lines; },
  soulFireShards: [{ spell: 'soulFire', when: { t: 'any', c: [aplAura('decimation', '>', 0), { t: 'shards', op: '>', v: 0 }] } }],
  wrackDots: [{ spell: 'wrack', when: { t: 'minDot', op: '>', v: { param: 'sec' } } }],
  shadowBoltMax: [{ spell: 'shadowBoltMax', when: aplAll({ t: 'fight', what: 'remaining', op: '>', v: { cast: 'shadowBoltMax' } }, { t: 'any', c: [{ t: 'mana', op: '>=', v: { param: 'pct' } }, { t: 'fight', what: 'remaining', op: '<=', v: { param: 'sec' } }] }) }],   // round 383
  // round 288: with "cast again on itself after its tick _" above 0 the line carries that tick (recastTick); at 0 it stays as it was
  wrack: function (b) { return WL.APL_FORMS.wrack[WL.actionParams && WL.actionParams(b, 'wrack').tick > 0 ? 1 : 0].lines; },
  shadowBolt: [{ spell: 'shadowBolt' }], incinerate: [{ spell: 'incinerate' }], drainLife: [{ spell: 'drainLife' }],
  hellfire: [{ spell: 'hellfire' }], rainOfFire: [{ spell: 'rainOfFire' }], searingPain: [{ spell: 'searingPain' }],
};
// Round 282: an action whose lines take another form with its numbers lists every form here, each with the numbers that form
// stands for (`params`) — WL.aplMatch tries them all, so a line of either form becomes the action again.
WL.APL_FORMS = {
  searingPainBrand: [
    { lines: [{ spell: 'searingPain', when: aplAll(aplTal('demonicBrand'), { t: 'pet' }, { t: 'brand', op: '<=', v: 0 }) }], params: { sec: 0 } },
    { lines: [{ spell: 'searingPain', when: aplAll(aplTal('demonicBrand'), { t: 'pet' }, { t: 'any', c: [{ t: 'brand', op: '<=', v: 0 }, aplAura('brand', '<', { param: 'sec' })] }) }] },
  ],
  // round 288: the Wrack filler, plain (tick 0) or cast again on itself after its tick N (a line field, not a condition: it
  // decides when the channel ends, not when it starts)
  wrack: [{ lines: [{ spell: 'wrack' }], params: { tick: 0 } }, { lines: [{ spell: 'wrack', recastTick: { param: 'tick' } }] }],
};
// The template of an action (a fresh copy; { param } left in), or null.
WL.aplTemplate = function (key, build) {
  var t = WL.APL_TEMPLATES[key]; if (!t) return null;
  return JSON.parse(JSON.stringify(typeof t === 'function' ? t(build || {}) : t));
};
function aplFill(n, p) {
  if (!n || typeof n !== 'object') return n;
  if (n.param != null) return p[n.param];
  if (Array.isArray(n)) return n.map(function (x) { return aplFill(x, p); });
  var o = {}; Object.keys(n).forEach(function (k) { o[k] = aplFill(n[k], p); }); return o;
}
// The APL lines of a priority entry as it runs in this build: the build's numbers filled in, and its extra condition
// (build.actWhen) added to every line. null for an entry that is not a built-in action.
WL.aplLines = function (key, build) {
  var t = WL.aplTemplate(key, build); if (!t) return null;
  var p = WL.ACTIONS[key] && WL.ACTIONS[key].params && WL.actionParams ? WL.actionParams(build, key) : {}, aw = build && build.actWhen && build.actWhen[key];
  return t.map(function (l) {
    if (l.special) return l;
    var w = aplFill(l.when, p);
    if (aw) w = w ? { t: 'all', c: aplConj(w).concat(aplConj(aw)) } : aw;
    var o = { spell: l.spell }; if (w) o.when = w;
    if (l.recastTick != null) o.recastTick = aplFill(l.recastTick, p);   // round 288
    return o;
  });
};
function aplConj(w) { return !w ? [] : w.t === 'all' ? (w.c || []).slice() : [w]; }
// Same condition? A { param } in the template takes any number in its range (the same one everywhere it appears).
function aplEq(t, x, params, key) {
  if (t && typeof t === 'object' && t.param != null) {
    var P = ((WL.ACTIONS[key] || {}).params || []).filter(function (q) { return q.key === t.param; })[0];
    if (typeof x !== 'number' || !P || !(x >= P.min && x <= P.max)) return false;
    if (params[t.param] != null && params[t.param] !== x) return false;
    params[t.param] = x; return true;
  }
  if (t === null || typeof t !== 'object') return t === x;
  if (!x || typeof x !== 'object' || Array.isArray(t) !== Array.isArray(x)) return false;
  var ka = Object.keys(t), kb = Object.keys(x);
  if (ka.length !== kb.length) return false;
  return ka.every(function (k) { return kb.indexOf(k) >= 0 && aplEq(t[k], x[k], params, key); });
}
// The simple action an APL line { spell, when } is, or null: { key, params (or null), extra (a condition, or null) }.
// The line may have conditions of its own on top of the action's (they become build.actWhen; a filler with one can pass to the
// next filler, like Wrack while the DoTs last) — not when the action is in the priority elsewhere (`others`: the other entries).
// The match with the fewest extra conditions wins.
WL.aplMatch = function (r, build, others) {
  var conj = aplConj(r && r.when), best = null;
  Object.keys(WL.APL_TEMPLATES).forEach(function (key) {
    var forms = WL.APL_FORMS[key] ? WL.APL_FORMS[key] : [{ lines: WL.aplTemplate(key, build) }];   // round 282: every form of the action
    forms.forEach(function (F) { tryForm(key, JSON.parse(JSON.stringify(F.lines || null)), F.params); });
  });
  function tryForm(key, T, fixed) {
    if (!T || T.length !== 1 || T[0].special || T[0].spell !== r.spell) return;
    var tc = aplConj(T[0].when), used = {}, params = {};
    // round 288: the recast tick of a Wrack line must match too (a line without one matches only a form without one)
    if (T[0].recastTick == null ? r.recastTick > 0 : !aplEq(T[0].recastTick, r.recastTick, params, key)) return;
    for (var i = 0; i < tc.length; i++) {
      var hit = -1;
      for (var j = 0; j < conj.length && hit < 0; j++) {
        if (used[j]) continue;
        var p2 = JSON.parse(JSON.stringify(params));
        if (aplEq(tc[i], conj[j], p2, key)) { hit = j; params = p2; }
      }
      if (hit < 0) return;
      used[hit] = 1;
    }
    // round 282: the numbers a form stands for (the old Demonic Brand line = 0 s), when the build has others now
    if (fixed) { var cur = WL.actionParams(build, key); Object.keys(fixed).forEach(function (q) { if (cur[q] !== fixed[q]) params[q] = fixed[q]; }); }
    var extra = conj.filter(function (x, j) { return !used[j]; });
    var elsewhere = (others || []).indexOf(key) >= 0;
    if (extra.length && elsewhere) return;
    if (elsewhere && build && build.actWhen && build.actWhen[key]) return;   // the action there has a condition this line has not
    if (elsewhere && Object.keys(params).length && JSON.stringify(WL.actionParams(build, key)) !== JSON.stringify(Object.assign({}, WL.actionParams(build, key), params))) return;
    if (!best || extra.length < best.extra.length) best = { key: key, params: params, extra: extra };
  }
  if (!best) return null;
  return { key: best.key, params: Object.keys(best.params).length ? best.params : null,
    extra: !best.extra.length ? null : best.extra.length === 1 ? best.extra[0] : { t: 'all', c: best.extra } };
};

// Groups put in place (one level).
WL.expandGroups = function (build, rot) {
  var g = (build && build.groups) || {}, out = [];
  (rot || build.rotation).forEach(function (a) {
    var m = /^group:(.+)$/.exec(a);
    if (!m) { out.push(a); return; }
    (g[m[1]] || []).forEach(function (x) { if (!/^group:/.test(x)) out.push(x); });
  });
  return out;
};

// The priority list actually simulated: with 2+ targets and fight.multiDot on, "Keep DoTs on the extra targets" is
// inserted right before the first filler (unless the build already places it itself). (round 27)
// Round 39: if the build has "Shadow Bolt an extra target", multi-DoT goes right above it — otherwise the spread action
// keeps bolting target 2 and target 3 never gets its DoTs (found in the round-39 value check, MISTAKES A20).
// Round 242 (user: "move multi-dot above life tap for all builds"): if "Life Tap when needed" (lifeTapNeed) comes before
// that place, multi-DoT goes right above it instead — the placement measured in round 241 (docs/04_EXPLORATION.md
// section 69, tools/explore-aoe.js "multi-DoT above Life Tap" control): +0.03 … +1.33% on 2-3 targets for every build.
// Only "Life Tap when needed" moves it, as measured; other Life Tap actions (lifeTapPet, lifeTapBelow, …) keep their
// place, above or below. Never below "Shadow Bolt an extra target"; a build that lists multiDot itself keeps its place.
WL.effectiveRotation = function (build, cfg) {
  var rot = WL.expandGroups(build), f = cfg && cfg.fight || {};   // round 157: groups put in place
  if (f.multiDot && (f.targets || 1) >= 2 && rot.indexOf('multiDot') < 0) {
    var fi = rot.map(function (a) { var A = WL.actionOf(a, build); return !!(A && (A.filler || A.preFiller)); }).indexOf(true);   // before the filler and any conditional filler (round 106)
    var si = rot.indexOf('shadowBoltSpread');
    if (si >= 0 && (fi < 0 || si < fi)) fi = si;
    if (fi < 0) fi = rot.length;
    var ti = rot.indexOf('lifeTapNeed');   // round 242: right above "Life Tap when needed" when it comes first
    if (ti >= 0 && ti < fi) fi = ti;
    rot.splice(fi, 0, 'multiDot');
  }
  return rot;
};

// Precast (round 127, user; A87): "a spell that finishes before the fight timer starts". Only a spell with a cast bar
// can do that — an instant or a channel would start the fight. In the order of WL.SPELLS.
WL.PRECAST_SPELLS = Object.keys(WL.SPELLS).filter(function (k) { var s = WL.SPELLS[k]; return k !== 'shadowBoltMax' && s.cast > 0 && s.kind !== 'channel' && s.kind !== 'utility'; });
// The spell this build precasts under these settings, or null: nothing chosen (fight.precast ''), the build cannot cast
// it (talent spell without the talent), or its talents make it an instant (Corruption with Improved Corruption 5/5), or (round
// 331) it does not reach the boss at your distance (fight.distance) [A146].
// `table` = the build's spell table (WL.buildSpellTable).
WL.precastOf = function (build, cfg, table) {
  var k = cfg && cfg.fight && cfg.fight.precast;
  // round 383: a build that also casts the highest-rank Shadow Bolt (next to a low-rank filler) precasts that one
  if (k === 'shadowBolt' && WL.expandGroups(build).some(function (a) { var A = WL.actionOf(a, build); return a === 'shadowBoltMax' || !!(A && A.rule && A.rule.spell === 'shadowBoltMax'); })) k = 'shadowBoltMax';
  if (!k || (k !== 'shadowBoltMax' && WL.PRECAST_SPELLS.indexOf(k) < 0) || !table || !table[k] || !(table[k].cast > 0)) return null;
  if (WL.inReach && !WL.inReach(cfg, table[k].reach != null ? table[k].reach : WL.reachOf(table[k].range, table[k].radius))) return null;   // round 331
  return k;
};
})(window.WL, Math, Infinity);
