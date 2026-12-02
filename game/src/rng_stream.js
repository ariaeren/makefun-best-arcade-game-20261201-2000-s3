// A deterministic random stream, so a photographed frame and a played frame are the same game: the
// simulation takes a seed, and the same seed always builds the same field.

/** A mulberry32 generator: 32 bits of state, one float in [0, 1) per call. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [low, high). */
export function span(rng, low, high) {
  return low + rng() * (high - low);
}

/** An integer in [low, high]. */
export function whole(rng, low, high) {
  return Math.floor(low + rng() * (high - low + 1));
}

/** One entry of `list`, chosen evenly. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

/** Either pole, evenly. */
export function flip(rng) {
  return rng() < 0.5 ? 1 : -1;
}
