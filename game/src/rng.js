// Seeded randomness and cheap value noise. Every world is grown from one 32-bit seed, so a seed
// always rebuilds the same terrain, caves, trees and floating islands.

/** Mulberry32: a small, fast, seedable PRNG returning floats in [0, 1). */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable hash of two integers (x, z) and a salt, in [0, 1). */
export function hash2(x, z, salt = 0) {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(salt, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);

/** Value noise in 2D, bilinear over hashed lattice points, in [0, 1). */
export function noise2(x, z, salt = 0) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = smooth(x - xi);
  const zf = smooth(z - zi);
  const a = hash2(xi, zi, salt);
  const b = hash2(xi + 1, zi, salt);
  const c = hash2(xi, zi + 1, salt);
  const d = hash2(xi + 1, zi + 1, salt);
  return (a + (b - a) * xf) * (1 - zf) + (c + (d - c) * xf) * zf;
}

/** Two octaves of value noise: the shape of hills, dunes and mountain ridges. */
export function fbm2(x, z, salt = 0) {
  return noise2(x, z, salt) * 0.65 + noise2(x * 2.03, z * 2.03, salt + 7) * 0.35;
}

/** Value noise in 3D, used to hollow caves and thread crystal veins through stone. */
export function noise3(x, y, z, salt = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const zf = smooth(z - zi);
  const mix = (a, b, t) => a + (b - a) * t;
  const corner = (dx, dy, dz) => hash2(xi + dx, zi + dz, salt + yi * 131 + dy * 977);
  const x00 = mix(corner(0, 0, 0), corner(1, 0, 0), xf);
  const x10 = mix(corner(0, 1, 0), corner(1, 1, 0), xf);
  const x01 = mix(corner(0, 0, 1), corner(1, 0, 1), xf);
  const x11 = mix(corner(0, 1, 1), corner(1, 1, 1), xf);
  return mix(mix(x00, x10, yf), mix(x01, x11, yf), zf);
}

/** A small integer hash, for decorations that must not repeat from a seed. */
export function hashInt(x, z, salt = 0) {
  return Math.floor(hash2(x, z, salt) * 4294967296) >>> 0;
}

/** Uniformly pick one item from a non-empty list, with Math.random unless a random is given. */
export function pick(list, rand = Math.random) {
  return list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
}

/** A copy of the list in a fresh random order (Fisher-Yates), leaving the input untouched. */
export function shuffle(list, rand = Math.random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const swap = copy[i];
    copy[i] = copy[j];
    copy[j] = swap;
  }
  return copy;
}

/** Clamp a number into [lo, hi]. */
export const clamp = (value, lo, hi) => (value < lo ? lo : value > hi ? hi : value);

/** Linear interpolation, safe at both ends. */
export const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
