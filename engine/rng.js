// Seeded PRNG (mulberry32) so every simulation is reproducible from config.fight.seed.
window.WL = window.WL || {};
WL.makeRng = function (seed) {
  var a = seed | 0, imul = Math.imul;                                     // round 311 (speed): a signed 32-bit state — the same bits, the same sequence
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    var t = a;
    t = imul(t ^ (t >>> 15), t | 1);
    t ^= t + imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
