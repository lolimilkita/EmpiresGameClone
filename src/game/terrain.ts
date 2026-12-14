import { HALF_H, HALF_W, MAP_H, MAP_W, N, isoX, isoY } from './config';
import { TILE, fbm, hash2, type MapData } from './mapgen';

export const TERRAIN_SCALE = 1.0;

const PALETTE: Record<number, string[]> = {
  [TILE.GRASS]: ['#678d49', '#6b934c', '#638947', '#709750', '#5f8645'],
  [TILE.GRASS_LT]: ['#79a055', '#7da559', '#759c52', '#82aa5d'],
  [TILE.MEADOW]: ['#84a65a', '#88aa5e', '#80a257', '#8caf61'],
  [TILE.DIRT]: ['#a3865b', '#9b7f55', '#aa8d62', '#96794f'],
  [TILE.SAND]: ['#d3bd8a', '#ccb682', '#d8c390', '#c8b17d'],
  [TILE.SHALLOW]: ['#4f8fa4', '#4a899e', '#5696aa', '#468398'],
  [TILE.DEEP]: ['#316f8e', '#2e6987', '#357593', '#2b6482'],
  [TILE.FOREST]: ['#48693b', '#446538', '#4d6f3f', '#406035'],
};

export const MINIMAP_TILE_COLORS: Record<number, string> = {
  [TILE.GRASS]: '#5f8746',
  [TILE.GRASS_LT]: '#6c984f',
  [TILE.MEADOW]: '#7c9f55',
  [TILE.DIRT]: '#9b8057',
  [TILE.SAND]: '#c9b47f',
  [TILE.SHALLOW]: '#4f8fa4',
  [TILE.DEEP]: '#2f6b89',
  [TILE.FOREST]: '#3c5d34',
};

function diamond(g: CanvasRenderingContext2D, cx: number, cy: number, hw: number, hh: number, pad = 0.45): void {
  g.beginPath();
  g.moveTo(cx, cy - hh - pad);
  g.lineTo(cx + hw + pad * 1.6, cy);
  g.lineTo(cx, cy + hh + pad);
  g.lineTo(cx - hw - pad * 1.6, cy);
  g.closePath();
}

export interface TerrainRender {
  canvas: HTMLCanvasElement;
  scale: number;
}

export function renderTerrain(map: MapData): TerrainRender {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(MAP_W * TERRAIN_SCALE);
  canvas.height = Math.ceil(MAP_H * TERRAIN_SCALE);
  const g = canvas.getContext('2d')!;
  g.scale(TERRAIN_SCALE, TERRAIN_SCALE);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const seed = map.seed;

  g.fillStyle = '#2b6380';
  g.fillRect(0, 0, MAP_W, MAP_H);

  const tileAt = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= N || y >= N) return TILE.DEEP;
    return map.tiles[y * N + x];
  };
  const isWater = (t: number): boolean => t === TILE.SHALLOW || t === TILE.DEEP;

  // 1 — base diamond fills
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = tileAt(x, y);
      const pal = PALETTE[t];
      const v = map.variant[y * N + x];
      const cx = isoX(x + 0.5, y + 0.5);
      const cy = isoY(x + 0.5, y + 0.5);
      const c = pal[Math.floor(v * pal.length * 0.999)];
      // smooth colour blend across neighbouring grass tiles
      diamond(g, cx, cy, HALF_W, HALF_H);
      g.fillStyle = c;
      g.fill();
      if (t !== TILE.SHALLOW && t !== TILE.DEEP) {
        if (v > 0.78) {
          g.fillStyle = 'rgba(255,246,210,0.045)';
          g.fill();
        } else if (v < 0.16) {
          g.fillStyle = 'rgba(18,40,24,0.06)';
          g.fill();
        }
      }
    }
  }

  // 2 — soft painterly light & shade blotches
  for (let k = 0; k < 26; k++) {
    const bx = hash2(k, 3, seed + 700) * MAP_W;
    const by = hash2(k, 9, seed + 701) * MAP_H;
    const r = 130 + hash2(k, 5, seed + 702) * 260;
    const warm = hash2(k, 7, seed + 703) > 0.42;
    const grad = g.createRadialGradient(bx, by, 0, bx, by, r);
    if (warm) {
      grad.addColorStop(0, 'rgba(255,236,170,0.075)');
      grad.addColorStop(1, 'rgba(255,236,170,0)');
    } else {
      grad.addColorStop(0, 'rgba(14,34,36,0.10)');
      grad.addColorStop(1, 'rgba(14,34,36,0)');
    }
    g.fillStyle = grad;
    g.fillRect(bx - r, by - r, r * 2, r * 2);
  }

  // 3 — shoreline foam
  const N_D = [
    { dx: 0, dy: -1, a: [-HALF_W, 0], b: [0, -HALF_H] },
    { dx: 1, dy: 0, a: [0, -HALF_H], b: [HALF_W, 0] },
    { dx: 0, dy: 1, a: [HALF_W, 0], b: [0, HALF_H] },
    { dx: -1, dy: 0, a: [0, HALF_H], b: [-HALF_W, 0] },
  ];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = tileAt(x, y);
      if (!isWater(t)) continue;
      const cx = isoX(x + 0.5, y + 0.5);
      const cy = isoY(x + 0.5, y + 0.5);
      for (let d = 0; d < 4; d++) {
        const nd = N_D[d];
        const nt = tileAt(x + nd.dx, y + nd.dy);
        if (isWater(nt)) continue;
        // Edge from a to b, nudged toward the cell centre
        const ax = cx + nd.a[0];
        const ay = cy + nd.a[1];
        const bx = cx + nd.b[0];
        const by = cy + nd.b[1];
        for (let pass = 0; pass < 2; pass++) {
          const inset = 2.2 + pass * 3.4;
          const mx = (ax + bx) / 2;
          const my = (ay + by) / 2;
          const ix = cx + (mx - cx) * (1 - inset / 34);
          const iy = cy + (my - cy) * (1 - inset / 18);
          const w = Math.sin(seed * 0.01 + x * 1.7 + y * 2.3 + pass * 1.9) * 2.4;
          const sx = ax + (cx - ax) * (inset / 32) * 0.85;
          const sy = ay + (cy - ay) * (inset / 16) * 0.85;
          const ex = bx + (cx - bx) * (inset / 32) * 0.85;
          const ey = by + (cy - by) * (inset / 16) * 0.85;
          g.beginPath();
          g.moveTo(sx, sy);
          g.quadraticCurveTo(ix + (ix - (cx + mx) / 2) * 0.4 + w, iy + (iy - (cy + my) / 2) * 0.2, ex, ey);
          g.strokeStyle = pass === 0 ? 'rgba(225,246,242,0.42)' : 'rgba(210,240,238,0.2)';
          g.lineWidth = pass === 0 ? 1.7 : 1.1;
          g.stroke();
        }
      }
    }
  }

  // 4 — tile detail pass
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = tileAt(x, y);
      const cx = isoX(x + 0.5, y + 0.5);
      const cy = isoY(x + 0.5, y + 0.5);
      const h1 = hash2(x, y, seed + 1001);
      const h2 = hash2(x, y, seed + 1002);
      const h3 = hash2(x, y, seed + 1003);

      if (t === TILE.GRASS || t === TILE.GRASS_LT || t === TILE.MEADOW || t === TILE.FOREST) {
        // grass tufts
        const count = t === TILE.MEADOW ? 3 : 2;
        for (let k = 0; k < count; k++) {
          const r1 = hash2(x * 5 + k, y * 7 + k, seed + 1100);
          const r2 = hash2(x * 11 + k, y * 13 + k, seed + 1200);
          const ox = (r1 - 0.5) * 46;
          const oy = (r2 - 0.5) * 20;
          if (Math.abs(ox) / 31 + Math.abs(oy) / 14 > 0.86) continue;
          const px = cx + ox;
          const py = cy + oy;
          const dark = (k + (x & 1)) % 2 === 0;
          g.strokeStyle = dark ? 'rgba(34,62,30,0.38)' : 'rgba(205,226,143,0.30)';
          g.lineWidth = 1.15;
          g.beginPath();
          g.moveTo(px - 3, py);
          g.quadraticCurveTo(px - 4, py - 4, px - 5.2, py - 6);
          g.moveTo(px, py + 0.5);
          g.quadraticCurveTo(px + 0.4, py - 5, px + 0.6, py - 7.2);
          g.moveTo(px + 3, py);
          g.quadraticCurveTo(px + 4.2, py - 4, px + 5.4, py - 5.4);
          g.stroke();
        }
        // wildflowers
        if (h1 < 0.052 && t !== TILE.FOREST) {
          const fx = cx + (h2 - 0.5) * 36;
          const fy = cy + (h3 - 0.5) * 14 + 2;
          const colors = ['#f6efdd', '#f4d35e', '#e6a2c8', '#b7a4ee', '#f6efdd'];
          const col = colors[Math.floor(h2 * 7) % colors.length];
          g.fillStyle = col;
          for (let p = 0; p < 3; p++) {
            const a = (p / 3) * Math.PI * 2 + h3 * 4;
            g.beginPath();
            g.arc(fx + Math.cos(a) * 2.1, fy + Math.sin(a) * 1.2, 1.25, 0, Math.PI * 2);
            g.fill();
          }
          g.fillStyle = '#b47b2f';
          g.beginPath();
          g.arc(fx, fy, 0.9, 0, Math.PI * 2);
          g.fill();
        }
        if (t === TILE.FOREST && h1 > 0.8) {
          g.fillStyle = 'rgba(22,38,22,0.3)';
          g.beginPath();
          g.ellipse(cx + (h2 - 0.5) * 24, cy + (h3 - 0.5) * 10, 8, 3.4, 0, 0, Math.PI * 2);
          g.fill();
        }
      } else if (t === TILE.DIRT) {
        // small stones & scuffs
        for (let k = 0; k < 2; k++) {
          const r1 = hash2(x * 3 + k, y * 5 + k, seed + 1300);
          const r2 = hash2(x * 9 + k, y * 2 + k, seed + 1400);
          const px = cx + (r1 - 0.5) * 42;
          const py = cy + (r2 - 0.5) * 18 + 1;
          g.fillStyle = k === 0 ? 'rgba(82,61,36,0.32)' : 'rgba(238,220,180,0.26)';
          g.beginPath();
          g.ellipse(px, py, 1.6 + r1 * 1.8, 0.9 + r2, 0, 0, Math.PI * 2);
          g.fill();
        }
        if (h1 > 0.72) {
          g.strokeStyle = 'rgba(76,56,34,0.25)';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(cx - 8 + h2 * 8, cy + 2);
          g.lineTo(cx - 2 + h2 * 10, cy - 2);
          g.lineTo(cx + 5 + h2 * 8, cy + 1);
          g.stroke();
        }
      } else if (t === TILE.SAND) {
        g.fillStyle = 'rgba(120,96,58,0.25)';
        for (let k = 0; k < 4; k++) {
          const r1 = hash2(x * 3 + k, y, seed + 1500);
          const r2 = hash2(x, y * 3 + k, seed + 1600);
          g.beginPath();
          g.ellipse(cx + (r1 - 0.5) * 44, cy + (r2 - 0.5) * 18, 1.1, 0.7, 0, 0, Math.PI * 2);
          g.fill();
        }
        if (h1 > 0.5) {
          g.strokeStyle = 'rgba(247,238,208,0.35)';
          g.lineWidth = 1.1;
          g.beginPath();
          g.moveTo(cx - 10, cy + 2 + h2 * 4);
          g.quadraticCurveTo(cx - 2, cy - 3 + h2 * 4, cx + 8, cy + 2 + h2 * 4);
          g.stroke();
        }
      } else if (t === TILE.SHALLOW || t === TILE.DEEP) {
        // soft ripple strokes
        if (h1 > 0.48) {
          const px = cx + (h2 - 0.5) * 34;
          const py = cy + (h3 - 0.5) * 14;
          g.strokeStyle = t === TILE.SHALLOW ? 'rgba(215,242,245,0.30)' : 'rgba(170,215,232,0.20)';
          g.lineWidth = 1.3;
          const w = 7 + h2 * 7;
          g.beginPath();
          g.moveTo(px - w, py);
          g.quadraticCurveTo(px - w * 0.4, py - 3.2, px, py);
          g.quadraticCurveTo(px + w * 0.4, py + 3.2, px + w, py);
          g.stroke();
        }
      }
    }
  }

  // 5 — reeds & cattails on some shorelines
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = tileAt(x, y);
      if (t !== TILE.SAND) continue;
      let adjWater = false;
      for (let d = 0; d < 4; d++) if (isWater(tileAt(x + N_D[d].dx, y + N_D[d].dy))) adjWater = true;
      if (!adjWater || hash2(x, y, seed + 1700) < 0.45) continue;
      const cx = isoX(x + 0.5, y + 0.5) + (hash2(x, y, seed + 1701) - 0.5) * 26;
      const cy = isoY(x + 0.5, y + 0.5) + (hash2(x, y, seed + 1702) - 0.5) * 10;
      for (let r = 0; r < 4; r++) {
        const rx = cx + (r - 1.5) * 3.2;
        const rh = 8 + hash2(x * 4 + r, y, seed + 1710) * 7;
        g.strokeStyle = 'rgba(54,86,44,0.75)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(rx, cy);
        g.quadraticCurveTo(rx + 1.5, cy - rh * 0.5, rx + (r % 2 ? 2 : -1), cy - rh);
        g.stroke();
        if (r === 1 || r === 2) {
          g.fillStyle = '#6b4a2a';
          g.beginPath();
          g.ellipse(rx + 1, cy - rh + 1.5, 1.7, 3.6, 0.15, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }

  // 6 — gentle warm/cool global wash to tie the palette together
  const wash = g.createLinearGradient(0, 0, MAP_W, MAP_H);
  wash.addColorStop(0, 'rgba(255,225,160,0.04)');
  wash.addColorStop(0.5, 'rgba(255,255,255,0)');
  wash.addColorStop(1, 'rgba(10,26,34,0.06)');
  g.fillStyle = wash;
  g.fillRect(0, 0, MAP_W, MAP_H);

  void fbm;
  return { canvas, scale: TERRAIN_SCALE };
}
