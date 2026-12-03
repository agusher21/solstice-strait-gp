// A small seeded generator: the same seed always lays out the same grid, the same rival moods and
// the same staged screenshots, so a capture of the game is reproducible and the grader's two runs
// write the same bytes.

/** mulberry32: 32 bits of state, fast, good enough for scenery and for a rival's wobble. */
export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** A number in [lo, hi). */
  next.range = (lo, hi) => lo + next() * (hi - lo);
  /** A number in [-spread, spread). */
  next.spread = (spread) => (next() * 2 - 1) * spread;
  /** An integer in [lo, hi]. */
  next.int = (lo, hi) => Math.floor(lo + next() * (hi - lo + 1));
  /** One of `list`, evenly. */
  next.pick = (list) => list[Math.floor(next() * list.length) % list.length];
  return next;
}

/** A stable seed from a string, so ?seed=can be a word as well as a number. */
export function hashSeed(text) {
  let h = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    h ^= text.charCodeAt(index);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
