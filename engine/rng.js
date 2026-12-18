// Seeded PRNG (mulberry32) so every simulation is reproducible from config.fight.seed.
window.WL = window.WL || {};
// 2026-12-18 (speed; the same sequence bit for bit): Math.imul is looked up once when this file loads, not at every WL.makeRng
// (about ten a fight) — a global lookup is slow in the vm context the tools load the engine into.
WL.makeRng = (function (imul) {
  return function (seed) {
    var a = seed | 0;                                                     // round 311 (speed): a signed 32-bit state — the same bits, the same sequence
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = a;
      t = imul(t ^ (t >>> 15), t | 1);
      t ^= t + imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
})(Math.imul);
