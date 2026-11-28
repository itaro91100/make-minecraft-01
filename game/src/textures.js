// The block atlas is painted at boot: a 256×128 canvas of 32 px tiles, one per block face. No image
// files, no network — just hashed pixel noise and hand-placed seams, so every texture is original.
import { THREE } from './three.js';
import { ATLAS_COLS, TILE_PX, TILES } from './config.js';
import { hash2 } from './rng.js';

const S = TILE_PX;

/** Mix two hex colours by t (0..1). */
export function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `rgb(${r},${g},${bl})`;
}

/** Fill a tile with a base colour and hashed speckle, then hand it to `detail` for its seams. */
function speckle(ctx, ox, oy, base, salt, spread = 0.22, detail) {
  ctx.fillStyle = base;
  ctx.fillRect(ox, oy, S, S);
  for (let y = 0; y < S; y += 2) {
    for (let x = 0; x < S; x += 2) {
      const n = hash2(x, y, salt);
      if (n < 0.5) continue;
      const shade = (n - 0.5) * spread;
      ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(0,0,0,${-shade})`;
      ctx.fillRect(ox + x, oy + y, 2, 2);
    }
  }
  if (detail) detail(ctx, ox, oy);
}

const tilePainters = {
  grass_top(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#6dbe55', 11, 0.34);
    for (let i = 0; i < 18; i += 1) {
      const x = Math.floor(hash2(i, 3, 21) * S);
      const y = Math.floor(hash2(i, 7, 22) * S);
      ctx.fillStyle = i % 3 ? 'rgba(120,210,90,0.55)' : 'rgba(40,90,40,0.35)';
      ctx.fillRect(ox + x, oy + y, 3, 2);
    }
  },
  grass_side(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#8a5a36', 12, 0.3);
    ctx.fillStyle = '#6dbe55';
    ctx.fillRect(ox, oy, S, 7);
    for (let x = 0; x < S; x += 3) {
      const drop = 2 + Math.floor(hash2(x, 1, 31) * 5);
      ctx.fillRect(ox + x, oy + 7, 3, drop);
    }
  },
  dirt(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#8a5a36', 13, 0.32);
    for (let i = 0; i < 14; i += 1) {
      ctx.fillStyle = 'rgba(60,36,24,0.35)';
      ctx.fillRect(ox + Math.floor(hash2(i, 2, 41) * S), oy + Math.floor(hash2(i, 9, 42) * S), 2, 2);
    }
  },
  stone(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#7b7f87', 14, 0.26);
    ctx.strokeStyle = 'rgba(50,54,62,0.5)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i += 1) {
      const y = 6 + i * 9 + Math.floor(hash2(i, 4, 51) * 4);
      ctx.beginPath();
      ctx.moveTo(ox, oy + y);
      ctx.lineTo(ox + S * 0.55, oy + y + 2);
      ctx.lineTo(ox + S, oy + y - 1);
      ctx.stroke();
    }
  },
  sand(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#dcc578', 15, 0.2);
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = 'rgba(255,245,200,0.5)';
      ctx.fillRect(ox + Math.floor(hash2(i, 5, 61) * S), oy + Math.floor(hash2(i, 8, 62) * S), 2, 1);
    }
  },
  sandstone(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#c2a468', 16, 0.16);
    ctx.fillStyle = 'rgba(120,90,50,0.35)';
    for (let y = 4; y < S; y += 8) ctx.fillRect(ox, oy + y, S, 2);
    ctx.fillStyle = 'rgba(255,240,200,0.25)';
    for (let y = 7; y < S; y += 8) ctx.fillRect(ox, oy + y, S, 1);
  },
  snow(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#eaf4ff', 17, 0.14);
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = 'rgba(170,215,245,0.7)';
      ctx.fillRect(ox + Math.floor(hash2(i, 6, 71) * S), oy + Math.floor(hash2(i, 3, 72) * S), 2, 2);
    }
  },
  ice(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#9ed8f0', 18, 0.18);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i += 1) {
      const x = 5 + i * 10;
      ctx.beginPath();
      ctx.moveTo(ox + x, oy + 2);
      ctx.lineTo(ox + x + 3, oy + 14);
      ctx.lineTo(ox + x - 1, oy + 29);
      ctx.stroke();
    }
  },
  log_side(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#6b4a2b', 19, 0.26);
    ctx.fillStyle = 'rgba(45,28,16,0.45)';
    for (let x = 3; x < S; x += 7) ctx.fillRect(ox + x, oy, 2, S);
    ctx.fillStyle = 'rgba(150,105,60,0.4)';
    for (let x = 6; x < S; x += 7) ctx.fillRect(ox + x, oy, 1, S);
  },
  log_top(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#8a6238', 20, 0.2);
    ctx.strokeStyle = 'rgba(60,38,18,0.6)';
    ctx.lineWidth = 2;
    for (let r = 4; r < 16; r += 4) {
      ctx.beginPath();
      ctx.arc(ox + 16, oy + 16, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  },
  leaves(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#4fb568', 21, 0.4);
    for (let i = 0; i < 26; i += 1) {
      const x = Math.floor(hash2(i, 1, 81) * S);
      const y = Math.floor(hash2(i, 2, 82) * S);
      ctx.fillStyle = i % 4 === 0 ? 'rgba(14,54,28,0.5)' : 'rgba(150,240,160,0.5)';
      ctx.fillRect(ox + x, oy + y, 4, 3);
    }
  },
  basalt(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#4b4148', 22, 0.2);
    ctx.fillStyle = 'rgba(20,16,22,0.6)';
    ctx.beginPath();
    ctx.moveTo(ox + 4, oy);
    ctx.lineTo(ox + 12, oy + 16);
    ctx.lineTo(ox + 6, oy + 32);
    ctx.lineTo(ox + 1, oy + 32);
    ctx.lineTo(ox + 8, oy + 15);
    ctx.lineTo(ox, oy + 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,120,60,0.25)';
    for (let i = 0; i < 5; i += 1) ctx.fillRect(ox + 20 + (i % 3) * 3, oy + 8 + i * 4, 2, 2);
  },
  crystal(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#2fb8b4', 23, 0.2);
    ctx.fillStyle = 'rgba(190,255,250,0.85)';
    ctx.beginPath();
    ctx.moveTo(ox + 6, oy + 26);
    ctx.lineTo(ox + 15, oy + 4);
    ctx.lineTo(ox + 20, oy + 14);
    ctx.lineTo(ox + 27, oy + 9);
    ctx.lineTo(ox + 25, oy + 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(20,120,140,0.5)';
    ctx.fillRect(ox + 9, oy + 24, 16, 4);
  },
  starmetal(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#c99a2e', 24, 0.2);
    ctx.fillStyle = 'rgba(255,245,190,0.9)';
    for (let i = 0; i < 5; i += 1) {
      const x = 4 + i * 5;
      const y = 6 + ((i * 7) % 18);
      ctx.fillRect(ox + x, oy + y, 2, 8);
      ctx.fillRect(ox + x - 3, oy + y + 3, 8, 2);
    }
  },
  gold(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#f7b32b', 25, 0.18);
    ctx.fillStyle = 'rgba(120,70,0,0.35)';
    for (let y = 4; y < S; y += 8) ctx.fillRect(ox, oy + y, S, 1);
    for (let x = 4; x < S; x += 8) ctx.fillRect(ox + x, oy, 1, S);
    ctx.fillStyle = 'rgba(255,255,220,0.9)';
    ctx.fillRect(ox + 7, oy + 8, 3, 3);
    ctx.fillRect(ox + 21, oy + 19, 2, 2);
  },
  planks(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#b98a52', 26, 0.18);
    ctx.fillStyle = 'rgba(80,50,20,0.5)';
    for (let y = 7; y < S; y += 8) ctx.fillRect(ox, oy + y, S, 2);
    ctx.fillStyle = 'rgba(255,225,170,0.3)';
    for (let y = 2; y < S; y += 8) ctx.fillRect(ox, oy + y, S, 1);
    ctx.fillStyle = 'rgba(60,38,16,0.55)';
    ctx.fillRect(ox + 12, oy, 2, 7);
    ctx.fillRect(ox + 26, oy + 16, 2, 7);
  },
  brick(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#8d6a72', 27, 0.16);
    ctx.fillStyle = 'rgba(40,24,30,0.55)';
    for (let y = 0; y < S; y += 8) ctx.fillRect(ox, oy + y, S, 2);
    for (let y = 0; y < S; y += 16) {
      for (let x = 0; x < S; x += 16) ctx.fillRect(ox + x, oy + y, 2, 8);
    }
    for (let y = 8; y < S; y += 16) {
      for (let x = 8; x < S; x += 16) ctx.fillRect(ox + x, oy + y, 2, 8);
    }
  },
  lava(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#e0521a', 28, 0.3);
    for (let i = 0; i < 22; i += 1) {
      const x = Math.floor(hash2(i, 4, 91) * S);
      const y = Math.floor(hash2(i, 5, 92) * S);
      ctx.fillStyle = i % 3 ? 'rgba(255,190,60,0.75)' : 'rgba(120,20,0,0.5)';
      ctx.fillRect(ox + x, oy + y, 3, 3);
    }
  },
  obsidian(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#2b2436', 29, 0.3);
    ctx.fillStyle = 'rgba(130,90,200,0.25)';
    ctx.beginPath();
    ctx.moveTo(ox + 4, oy + 30);
    ctx.lineTo(ox + 14, oy + 2);
    ctx.lineTo(ox + 18, oy + 18);
    ctx.lineTo(ox + 29, oy + 6);
    ctx.lineTo(ox + 22, oy + 30);
    ctx.fill();
  },
  moss(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#5d7a44', 30, 0.3);
    for (let i = 0; i < 18; i += 1) {
      ctx.fillStyle = i % 2 ? 'rgba(40,70,30,0.5)' : 'rgba(140,200,110,0.45)';
      ctx.fillRect(ox + Math.floor(hash2(i, 1, 101) * S), oy + Math.floor(hash2(i, 3, 102) * S), 4, 3);
    }
  },
  glowstone(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#c9a24a', 31, 0.24);
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = 'rgba(255,245,180,0.95)';
      const x = Math.floor(hash2(i, 2, 111) * (S - 6)) + 2;
      const y = Math.floor(hash2(i, 6, 112) * (S - 6)) + 2;
      ctx.fillRect(ox + x, oy + y, 4, 4);
    }
  },
  ember(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#8a3a1a', 32, 0.24);
    ctx.strokeStyle = 'rgba(255,180,60,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox + 3, oy + 29);
    ctx.lineTo(ox + 10, oy + 16);
    ctx.lineTo(ox + 6, oy + 8);
    ctx.lineTo(ox + 16, oy + 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ox + 20, oy + 30);
    ctx.lineTo(ox + 26, oy + 18);
    ctx.lineTo(ox + 22, oy + 10);
    ctx.stroke();
  },
  frost(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#bfe8ff', 33, 0.16);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      const x = 5 + i * 8;
      ctx.beginPath();
      ctx.moveTo(ox + x, oy + 4);
      ctx.lineTo(ox + x + 4, oy + 16);
      ctx.lineTo(ox + x - 2, oy + 28);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(120,190,240,0.5)';
    ctx.fillRect(ox + 4, oy + 20, 24, 2);
  },
  cache(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#a8742a', 34, 0.18);
    ctx.fillStyle = 'rgba(60,36,10,0.6)';
    ctx.fillRect(ox, oy + 9, S, 3);
    ctx.fillRect(ox, oy + 24, S, 3);
    ctx.fillStyle = 'rgba(255,230,150,0.95)';
    ctx.fillRect(ox + 13, oy + 13, 6, 8);
    ctx.fillStyle = 'rgba(30,18,4,0.8)';
    ctx.fillRect(ox + 15, oy + 16, 2, 3);
  },
  bedrock(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#23232b', 35, 0.3);
    ctx.fillStyle = 'rgba(70,70,86,0.5)';
    for (let i = 0; i < 8; i += 1) {
      ctx.fillRect(ox + Math.floor(hash2(i, 2, 121) * 24), oy + Math.floor(hash2(i, 5, 122) * 24), 6, 5);
    }
  },
  cloud(ctx, ox, oy) {
    speckle(ctx, ox, oy, '#ffffff', 36, 0.06);
  },
};

const ATLAS_ROWS = Math.ceil(TILES.length / ATLAS_COLS);

/**
 * Paint the atlas and return its texture plus a uv lookup. `uv(tile)` returns the tile's four
 * inset corners (u0,v0,u1,v1) with v measured from the bottom, as three.js expects.
 */
export function buildAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * S;
  canvas.height = ATLAS_ROWS * S;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  TILES.forEach((name, i) => {
    const ox = (i % ATLAS_COLS) * S;
    const oy = Math.floor(i / ATLAS_COLS) * S;
    const painter = tilePainters[name] ?? tilePainters.stone;
    painter(ctx, ox, oy);
    // A touch of edge darkening makes the grid read as blocks from a distance.
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 0.5, oy + 0.5, S - 1, S - 1);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;

  const inset = 0.35 / (ATLAS_COLS * S);
  const atlasW = ATLAS_COLS * S;
  const atlasH = ATLAS_ROWS * S;
  function uv(tile) {
    const col = tile % ATLAS_COLS;
    const row = Math.floor(tile / ATLAS_COLS);
    const x0 = (col * S) / atlasW + inset;
    const x1 = ((col + 1) * S) / atlasW - inset;
    const y1 = 1 - (row * S) / atlasH - inset;
    const y0 = 1 - ((row + 1) * S) / atlasH + inset;
    return { u0: x0, u1: x1, v0: y0, v1: y1 };
  }

  return { texture, uv };
}
