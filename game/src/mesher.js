// Turns one 16×72×16 chunk of blocks into two buffer geometries: the lit world (stone, turf,
// planks…) and the glowing one (lava, crystals, gold) drawn unlit. Faces between two solid blocks
// are dropped, and every corner is darkened by its neighbours so caves and overhangs read in 3D.
import { THREE } from './three.js';
import { BLOCK, BLOCKS, WORLD_SIZE } from './config.js';
import { hash2 } from './rng.js';

const { x: SX, y: SY, z: SZ, chunk: CS } = WORLD_SIZE;

// corners are listed counter-clockwise seen from outside, with their uv corner.
const FACES = [
  { dir: [1, 0, 0], axis: 0, sign: 1, light: 0.80, corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { dir: [-1, 0, 0], axis: 0, sign: -1, light: 0.70, corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { dir: [0, 1, 0], axis: 1, sign: 1, light: 1.0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { dir: [0, -1, 0], axis: 1, sign: -1, light: 0.48, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [0, 0, 1], axis: 2, sign: 1, light: 0.88, corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { dir: [0, 0, -1], axis: 2, sign: -1, light: 0.62, corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];
const UV = [[0, 1], [0, 0], [1, 0], [1, 1]];

// Fixed triangulation of each quad.
const TRIS = [0, 1, 2, 0, 2, 3];

class Bucket {
  constructor() {
    this.pos = [];
    this.norm = [];
    this.color = [];
    this.uv = [];
    this.index = [];
    this.count = 0;
  }

  quad(px, py, pz, face, uvRect, light) {
    const n = face.dir;
    const base = this.count;
    for (let i = 0; i < 4; i += 1) {
      const c = face.corners[i];
      this.pos.push(px + c[0], py + c[1], pz + c[2]);
      this.norm.push(n[0], n[1], n[2]);
      const u = uvRect.u0 + (uvRect.u1 - uvRect.u0) * (UV[i][0] ? 1 : 0);
      const v = uvRect.v0 + (uvRect.v1 - uvRect.v0) * (UV[i][1] ? 1 : 0);
      this.uv.push(u, v);
      this.color.push(light, light, light);
    }
    for (const t of TRIS) this.index.push(base + t);
    this.count += 4;
  }

  geometry() {
    if (this.count === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.index);
    geo.computeBoundingSphere();
    return geo;
  }
}

/** How dark a face corner is, from the solid blocks packed around it. */
function cornerShade(world, bx, by, bz, face, corner) {
  const axis = face.axis;
  const u = (axis + 1) % 3;
  const v = (axis + 2) % 3;
  const p = [0, 0, 0];
  p[axis] = face.sign;
  const su = corner[u] === 0 ? -1 : 1;
  const sv = corner[v] === 0 ? -1 : 1;
  const sample = (du, dv) => {
    const q = [bx + p[0], by + p[1], bz + p[2]];
    q[u] += du;
    q[v] += dv;
    return world.get(q[0], q[1], q[2]);
  };
  const a = BLOCKS[sample(su, 0)].solid;
  const b = BLOCKS[sample(0, sv)].solid;
  const c = BLOCKS[sample(su, sv)].solid;
  if (a && b) return 0.52;
  let occ = 0;
  if (a) occ += 1;
  if (b) occ += 1;
  if (c) occ += 1;
  return [1, 0.8, 0.64, 0.52][occ];
}

/**
 * Build the geometry of chunk (cx, cz). `atlas.uv(tile)` gives the tile's uv rectangle.
 * Returns { opaque, glow } BufferGeometries (either may be null).
 */
export function buildChunk(world, cx, cz, atlas) {
  const opaque = new Bucket();
  const glow = new Bucket();
  const x0 = cx * CS;
  const z0 = cz * CS;

  for (let x = x0; x < Math.min(x0 + CS, SX); x += 1) {
    for (let z = z0; z < Math.min(z0 + CS, SZ); z += 1) {
      for (let y = 0; y < SY; y += 1) {
        const id = world.get(x, y, z);
        if (id === BLOCK.AIR) continue;
        const block = BLOCKS[id];
        const bucket = block.glow ? glow : opaque;
        if (!block.solid && !block.glow) continue;
        for (const face of FACES) {
          const nx = x + face.dir[0];
          const ny = y + face.dir[1];
          const nz = z + face.dir[2];
          const nid = world.get(nx, ny, nz);
          const neighbourSolid = BLOCKS[nid].solid;
          if (block.fluid) {
            if (nid === id || neighbourSolid) continue;
          } else if (neighbourSolid) {
            continue;
          }
          const tile = block.tiles[face.dir[1] > 0 ? 0 : face.dir[1] < 0 ? 2 : 1];
          const uvRect = atlas.uv(tile);
          // A pinch of per-block tint breaks up large flat surfaces of one material.
          const tint = 0.92 + hash2(x + y * 7, z + y * 13, 5) * 0.13;
          if (bucket === opaque) {
            const base = opaque.count;
            for (let i = 0; i < 4; i += 1) {
              const c = face.corners[i];
              opaque.pos.push(x + c[0], y + c[1], z + c[2]);
              opaque.norm.push(face.dir[0], face.dir[1], face.dir[2]);
              const u = uvRect.u0 + (uvRect.u1 - uvRect.u0) * UV[i][0];
              const v = uvRect.v0 + (uvRect.v1 - uvRect.v0) * UV[i][1];
              opaque.uv.push(u, v);
              const l = Math.min(1.12, face.light * cornerShade(world, x, y, z, face, c) * tint);
              opaque.color.push(l, l, l);
            }
            for (const t of TRIS) opaque.index.push(base + t);
            opaque.count += 4;
          } else {
            glow.quad(x, y, z, face, uvRect, 1);
          }
        }
      }
    }
  }
  return { opaque: opaque.geometry(), glow: glow.geometry() };
}
