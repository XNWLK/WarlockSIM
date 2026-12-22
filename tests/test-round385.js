// Round 385 tests — a user's question, 2026-12-22: "why is Prism of Duality BiS … while when looking in the item list it's less SP".
// The ≈ SP of the gear builder leaves some procs and on-use effects out: those items carry "+ proc" / "+ use" (WL.itemFxUncounted).
(function () {
  if (typeof WL.itemFxUncounted !== 'function' || !WL.ITEMS || !WL.ITEMS[278304]) return;
  T.group('round 385: effects the ≈ SP leaves out are marked');
  var c = WL.clone ? WL.clone(WL.DEFAULT_CONFIG) : JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)), u = function (id, x) { return WL.itemFxUncounted(id, Object.assign({}, c, x || {})); };
  T.eq(u(278304), 'proc', 'Prism of Duality: a damage proc');
  T.eq(u(272438), 'use', 'Weakness Analyzer: an on-use crit bonus');
  T.eq(u(18467), '', 'Royal Seal of Eldre\'Thalas: stats only');
  T.eq(u(278229), '', 'Soulrip Staff: its proc is in the number already');
  T.eq(u(18820), '', 'Talisman of Ephemeral Power: its use is in the number');
  T.eq(u(278990), '', 'Left Tusk of Umbrinoth: only against Demons, nothing here');
  T.eq(u(278990, { fight: Object.assign({}, c.fight, { bossType: 'demon' }) }), 'proc', '… against a Demon: marked');
  T.eq([u(17067), u(17067, { itemSummons: true })].join(), ',', 'Ancient Cornerstone Grimoire: off = no Skeleton, on = in the number');
  T.eq([u(276744), u(276744, { itemSummons: true })].join(), ',use', 'Zarla\'s Snack Pouch: marked only with item summons on');
  T.eq([u(null), u(1)].join(), ',', 'no item, an item without an effect: nothing');
})();
