// A small seeded random number generator: the same seed gives the same game,
// which is what makes the screenshot scenes repeatable. A xorshift-style
// generator with a warm-up pass, written for this game.

export function createRandom(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  // Warm up so the first values do not betray the seed.
  for (let i = 0; i < 8; i += 1) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
  }
  return function random() {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
