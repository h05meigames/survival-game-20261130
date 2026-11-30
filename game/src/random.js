// EMBERVALE — tiny deterministic randomness.
// The world generator and the wolf spawner both draw from here, so a
// given seed always grows the same clearing. Nothing in this file
// touches Math.random: every roll is reproducible.
export function makeRng(seed) {
  // Mulberry32: small, fast, and good enough for scattering pines.
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number between min and max, both ends included. */
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One element of a list, picked at random. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** A decimal between min (included) and max (excluded). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}
