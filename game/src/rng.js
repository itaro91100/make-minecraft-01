// Deterministic random numbers and value noise for BLOCKVERSE.
// A single 32-bit seed grows the whole dimension, so the same seed always rebuilds the
// same hills, caves, trees and sky islands.

/** mulberry32: tiny seedable generator returning floats in [0, 1). */
export function seeded(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 0..1 hash of a lattice point plus salt. */
export function lattice(x, z, salt = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(salt | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const ease = (t) => t * t * (3 - 2 * t);

/** Bilinear value noise in [0, 1). */
export function value2(x, z, salt = 0) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = ease(x - xi);
  const fz = ease(z - zi);
  const a = lattice(xi, zi, salt);
  const b = lattice(xi + 1, zi, salt);
  const c = lattice(xi, zi + 1, salt);
  const d = lattice(xi + 1, zi + 1, salt);
  const north = a + (b - a) * fx;
  const south = c + (d - c) * fx;
  return north + (south - north) * fz;
}

/** Three octaves of value noise, for rolling country. */
export function hills(x, z, salt = 0) {
  return value2(x, z, salt) * 0.58 + value2(x * 2.07, z * 2.07, salt + 11) * 0.29 + value2(x * 4.3, z * 4.3, salt + 23) * 0.13;
}

/** 3D value noise used for caves and hollow crystal pockets. */
export function value3(x, y, z, salt = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const fx = ease(x - xi);
  const fy = ease(y - yi);
  const fz = ease(z - zi);
  const mix = (a, b, t) => a + (b - a) * t;
  const corner = (dx, dy, dz) => lattice(xi + dx, zi + dz, salt + (yi + dy) * 733);
  const low = mix(mix(corner(0, 0, 0), corner(1, 0, 0), fx), mix(corner(0, 1, 0), corner(1, 1, 0), fx), fy);
  const high = mix(mix(corner(0, 0, 1), corner(1, 0, 1), fx), mix(corner(0, 1, 1), corner(1, 1, 1), fx), fy);
  return mix(low, high, fz);
}

/** Clamp into [lo, hi]. */
export function clamp(n, lo, hi) {
  return n < lo ? lo : n > hi ? hi : n;
}

/** Linear interpolation over a clamped t. */
export function lerp(a, b, t) {
  return a + (b - a) * clamp(t, 0, 1);
}

/** One random item from a non-empty array. */
export function pick(list, rand = Math.random) {
  return list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
}

/** A shuffled copy of an array. */
export function shuffled(list, rand = Math.random) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const swap = out[i];
    out[i] = out[j];
    out[j] = swap;
  }
  return out;
}

/** A smooth 0..1 pulse that starts and ends at zero. */
export function pulse(t) {
  const s = Math.sin(Math.PI * clamp(t, 0, 1));
  return s * s;
}

/** Smooth step from a to b. */
export function smoothstep(a, b, t) {
  return ease(clamp((t - a) / (b - a), 0, 1));
}

/** Small seeded integer hash, useful for per-column decoration choices. */
export function intHash(x, z, salt = 0) {
  return Math.floor(lattice(x, z, salt) * 4294967296) >>> 0;
}
