import { N, START_POINTS, type NodeType } from './config';

export const TILE = {
  GRASS: 0,
  GRASS_LT: 1,
  MEADOW: 2,
  DIRT: 3,
  SAND: 4,
  SHALLOW: 5,
  DEEP: 6,
  FOREST: 7,
} as const;

export interface NodeSpec {
  cellX: number;
  cellY: number;
  kind: NodeType;
  amount: number;
  variant: number;
}

export interface MapData {
  seed: number;
  tiles: Uint8Array;
  variant: Float32Array;
  water: Uint8Array;
  nodes: NodeSpec[];
  waterTiles: { x: number; y: number; deep: boolean; phase: number }[];
  spawnCell: { x: number; y: number };
}

export function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function vnoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm(x: number, y: number, seed: number): number {
  let v = 0;
  let amp = 0.55;
  let freq = 1;
  for (let o = 0; o < 3; o++) {
    v += vnoise(x * freq, y * freq, seed + o * 101) * amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return v / 0.9625;
}

export function generateMap(seed: number): MapData {
  const tiles = new Uint8Array(N * N);
  const variant = new Float32Array(N * N);
  const water = new Uint8Array(N * N);
  const occupied = new Uint8Array(N * N);
  const idx = (x: number, y: number): number => y * N + x;
  const inB = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < N && y < N;

  const pc = START_POINTS.player;
  const ec = START_POINTS.enemy;
  const bases = [
    { cx: pc.cx, cy: pc.cy, sx: pc.sx, sy: pc.sy },
    { cx: ec.cx, cy: ec.cy, sx: ec.sx, sy: ec.sy },
  ];

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      variant[idx(x, y)] = hash2(x, y, seed + 7);
    }
  }

  // Mark town center footprints as reserved land.
  for (const b of bases) {
    for (let y = b.sy - 1; y <= b.sy + 4; y++) {
      for (let x = b.sx - 1; x <= b.sx + 4; x++) {
        if (inB(x, y)) occupied[idx(x, y)] = 1;
      }
    }
  }

  // --- Water mask ---
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let isWater = false;
      // Island coastline
      const edge = Math.min(x, y, N - 1 - x, N - 1 - y) + (fbm(x * 0.17, y * 0.17, seed + 31) - 0.5) * 3.4;
      if (edge < 1.35) isWater = true;
      // Central lake
      const lx = (px - 25.5) / 5.1;
      const ly = (py - 25.5) / 3.9;
      const ld = lx * lx + ly * ly + (fbm(x * 0.26, y * 0.26, seed + 77) - 0.5) * 0.6;
      if (ld < 1.0) isWater = true;
      // Two mirrored ponds
      for (const pond of [
        { x: 8.4, y: 18.4, r: 2.05 },
        { x: 43.6, y: 33.6, r: 2.05 },
        { x: 43.4, y: 44.6, r: 1.65 },
        { x: 8.6, y: 7.4, r: 1.65 },
      ]) {
        const dx = px - pond.x;
        const dy = py - pond.y;
        const pd = (dx * dx + dy * dy) / (pond.r * pond.r) + (fbm(x * 0.4, y * 0.4, seed + 19) - 0.5) * 0.55;
        if (pd < 1) isWater = true;
      }
      // Keep base clearings dry.
      for (const b of bases) {
        const dx = px - b.cx;
        const dy = py - b.cy;
        if (dx * dx + dy * dy < 11.6 * 11.6) isWater = false;
      }
      if (isWater) water[idx(x, y)] = 1;
    }
  }

  // --- Base tile classification ---
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = idx(x, y);
      if (water[i]) continue;
      let nearWater = false;
      for (let dy = -1; dy <= 1 && !nearWater; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (inB(nx, ny) && water[idx(nx, ny)]) {
            nearWater = true;
            break;
          }
        }
      }
      if (nearWater) {
        tiles[i] = TILE.SAND;
        continue;
      }
      const moist = fbm(x * 0.11 + 4.2, y * 0.11 + 9.1, seed + 5);
      const det = fbm(x * 0.33 + 1.7, y * 0.33 + 3.3, seed + 21);
      if (moist > 0.57) tiles[i] = TILE.MEADOW;
      else if (det > 0.58) tiles[i] = TILE.GRASS_LT;
      else tiles[i] = TILE.GRASS;
    }
  }
  for (const b of bases) {
    for (let y = b.sy - 6; y <= b.sy + 10; y++) {
      for (let x = b.sx - 6; x <= b.sx + 10; x++) {
        if (!inB(x, y)) continue;
        const i = idx(x, y);
        if (water[i]) continue;
        const d = Math.hypot(x + 0.5 - b.cx, y + 0.5 - b.cy);
        const wobble = (fbm(x * 0.45, y * 0.45, seed + 61) - 0.5) * 2.2;
        if (d < 4.3 + wobble) tiles[i] = TILE.DIRT;
      }
    }
  }

  // --- Water depth classification ---
  const waterTiles: MapData['waterTiles'] = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = idx(x, y);
      if (!water[i]) continue;
      let landN = 0;
      let total = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (!inB(nx, ny)) {
            landN++;
            total++;
            continue;
          }
          total++;
          if (!water[idx(nx, ny)]) landN++;
        }
      }
      const deep = landN === 0 && total > 0;
      tiles[i] = deep ? TILE.DEEP : TILE.SHALLOW;
      waterTiles.push({ x: x + 0.5, y: y + 0.5, deep, phase: hash2(x, y, seed + 123) * Math.PI * 2 });
    }
  }

  // --- Resource nodes ---
  const specs: NodeSpec[] = [];
  const nodeCells = new Map<number, NodeSpec>();
  const rng = (k: number): number => hash2(k, 17, seed + 999);

  const addNodeAt = (kind: NodeType, cx: number, cy: number, allowOverwrite = false): NodeSpec | null => {
    if (!inB(cx, cy)) return null;
    const i = idx(cx, cy);
    if (water[i]) return null;
    if (occupied[i] && !allowOverwrite) return null;
    const existing = nodeCells.get(i);
    if (existing) {
      if (!allowOverwrite) return null;
      existing.kind = kind;
      const def = nodeAmount(kind);
      existing.amount = def;
      if (kind === 'oak' || kind === 'pine') tiles[i] = TILE.FOREST;
      return existing;
    }
    const spec: NodeSpec = {
      cellX: cx,
      cellY: cy,
      kind,
      amount: nodeAmount(kind),
      variant: Math.floor(hash2(cx, cy, seed + 333) * 2),
    };
    specs.push(spec);
    nodeCells.set(i, spec);
    occupied[i] = 1;
    if (kind === 'oak' || kind === 'pine') tiles[i] = TILE.FOREST;
    return spec;
  };
  const addSym = (kind: NodeType, cx: number, cy: number): void => {
    addNodeAt(kind, cx, cy);
    addNodeAt(kind, N - 1 - cx, N - 1 - cy);
  };

  // Starting clearings — player side (mirrored automatically for the rival).
  // Berry bushes to the south-east of the keep.
  for (const [x, y] of [
    [19, 41],
    [20, 41],
    [19, 42],
    [20, 42],
    [18, 42],
  ]) {
    addSym('berry', x, y);
  }
  // Gold to the south-west.
  addSym('gold', 7, 43);
  addSym('gold', 8, 44);
  addSym('gold', 9, 42);
  // Stone to the north-east.
  addSym('stone', 17, 34);
  addSym('stone', 18, 35);
  // Home forest to the west / north-west.
  for (let y = 31; y <= 40; y++) {
    for (let x = 5; x <= 8; x++) {
      const edge = x === 5 || x === 8 || y === 31 || y === 40;
      const h = hash2(x, y, seed + 404);
      if (edge && h < 0.28) continue;
      if (!edge && h < 0.08) continue;
      addSym(h % 0.52 < 0.28 ? 'oak' : 'pine', x, y);
    }
  }
  // Second woodline to the south-east (beyond the berries).
  for (let y = 45; y <= 47; y++) {
    for (let x = 16; x <= 21; x++) {
      const edge = x === 16 || x === 21 || y === 47;
      if (edge && hash2(x, y, seed + 505) < 0.3) continue;
      addSym(hash2(x, y, seed + 506) < 0.55 ? 'oak' : 'pine', x, y);
    }
  }

  // Remote contested forest groves.
  const addForestBlob = (cx: number, cy: number, r: number, salt: number, oakBias = 0.5): void => {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (!inB(x, y)) continue;
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        const n = fbm(x * 0.7, y * 0.7, seed + salt);
        if (d > r + (n - 0.5) * 1.4) continue;
        if (d > r * 0.55 && hash2(x, y, seed + salt + 7) < 0.26) continue;
        addSym(hash2(x, y, seed + salt + 3) < oakBias ? 'oak' : 'pine', x, y);
      }
    }
  };
  addForestBlob(7.5, 22.5, 3.2, 11, 0.45);
  addForestBlob(32.5, 38.0, 2.6, 23, 0.55);
  addForestBlob(36.0, 22.0, 2.2, 37, 0.4);
  addForestBlob(25.0, 43.0, 2.3, 43, 0.5);

  // Extra berries, gold and stone in contested ground.
  for (const [x, y] of [
    [30, 36],
    [31, 36],
    [30, 37],
    [31, 37],
  ]) {
    addSym('berry', x, y);
  }
  addSym('gold', 23, 19);
  addSym('gold', 24, 20);
  addSym('stone', 34, 31);
  addSym('stone', 35, 30);

  // Sparse wild trees for texture.
  let wild = 0;
  for (let k = 0; k < 420 && wild < 46; k++) {
    const cx = Math.floor(rng(k * 3 + 1) * N);
    const cy = Math.floor(rng(k * 3 + 2) * N);
    if (!inB(cx, cy) || water[idx(cx, cy)] || occupied[idx(cx, cy)]) continue;
    if (tiles[idx(cx, cy)] === TILE.SAND) continue;
    if (fbm(cx * 0.18, cy * 0.18, seed + 808) < 0.56) continue;
    let tooClose = false;
    for (const b of bases) {
      if (Math.hypot(cx + 0.5 - b.cx, cy + 0.5 - b.cy) < 10.5) tooClose = true;
    }
    if (tooClose) continue;
    // Leave a small moat of space around manual clusters.
    for (let dy = -1; dy <= 1 && !tooClose; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (inB(nx, ny) && nodeCells.has(idx(nx, ny))) tooClose = true;
      }
    }
    if (tooClose) continue;
    if (addNodeAt(rng(k * 7 + 5) < 0.45 ? 'oak' : 'pine', cx, cy)) {
      addNodeAt(rng(k * 7 + 5) < 0.45 ? 'oak' : 'pine', N - 1 - cx, N - 1 - cy);
      wild++;
    }
  }

  // --- Connectivity guarantee ---
  const spawnCell = { x: 13, y: 42 };
  const enemySpawn = { x: N - 1 - spawnCell.x, y: N - 1 - spawnCell.y };
  const connected = (): boolean => {
    const blocked = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) if (water[i] || nodeCells.has(i)) blocked[i] = 1;
    // TC footprints
    for (const b of bases) {
      for (let y = b.sy; y < b.sy + 4; y++) for (let x = b.sx; x < b.sx + 4; x++) blocked[idx(x, y)] = 1;
    }
    const q = [idx(spawnCell.x, spawnCell.y)];
    const seen = new Uint8Array(N * N);
    seen[q[0]] = 1;
    for (let h = 0; h < q.length; h++) {
      const cur = q[h];
      const cx = cur % N;
      const cy = Math.floor(cur / N);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!inB(nx, ny)) continue;
        const ni = idx(nx, ny);
        if (seen[ni] || blocked[ni]) continue;
        seen[ni] = 1;
        q.push(ni);
      }
    }
    return !!seen[idx(enemySpawn.x, enemySpawn.y)];
  };
  // If wild trees pinched off a corridor, thin them out from the end of the list.
  let guard = 0;
  while (!connected() && guard++ < 120) {
    for (let i = specs.length - 1; i >= 0; i--) {
      const s = specs[i];
      const cx = s.cellX;
      const cy = s.cellY;
      const nearBase = bases.some((b) => Math.hypot(cx + 0.5 - b.cx, cy + 0.5 - b.cy) < 13);
      if (!nearBase && (s.kind === 'oak' || s.kind === 'pine')) {
        nodeCells.delete(idx(cx, cy));
        specs.splice(i, 1);
        break;
      }
    }
  }

  return { seed, tiles, variant, water, nodes: specs, waterTiles, spawnCell };
}

function nodeAmount(kind: NodeType): number {
  switch (kind) {
    case 'oak':
    case 'pine':
      return 100;
    case 'berry':
      return 140;
    case 'gold':
      return 800;
    case 'stone':
      return 500;
  }
}

export function tileAt(map: MapData, cx: number, cy: number): number {
  if (cx < 0 || cy < 0 || cx >= N || cy >= N) return TILE.DEEP;
  return map.tiles[cy * N + cx];
}
