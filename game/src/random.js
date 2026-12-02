// Seeded random: mulberry32. Same seed, same field — the cover freeze
// renders byte-identical, and every run starts from a known layout.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [lo, hi] from a seeded stream.
export function intBetween(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

// Pick one item from a list, seeded.
export function pickFrom(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
