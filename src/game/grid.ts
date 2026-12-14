import { N, type Pt } from './config';

const SQRT2 = Math.SQRT2;
const DX = [1, 1, 0, -1, -1, -1, 0, 1];
const DY = [0, 1, 1, 1, 0, -1, -1, -1];
const DC = [1, SQRT2, 1, SQRT2, 1, SQRT2, 1, SQRT2];

export class Grid {
  readonly terrain = new Uint8Array(N * N);
  readonly nodes = new Uint8Array(N * N);
  readonly buildings = new Uint8Array(N * N);
  /** Gate ownership per cell: 0 = none, 1 = team 0, 2 = team 1. Gates are passable only for their owner. */
  readonly gates = new Uint8Array(N * N);

  private gScore = new Float32Array(N * N);
  private cameFrom = new Int32Array(N * N);
  private state = new Uint8Array(N * N);
  private heapIdx: number[] = [];
  private heapF: number[] = [];

  idx(cx: number, cy: number): number {
    return cy * N + cx;
  }
  inBounds(cx: number, cy: number): boolean {
    return cx >= 0 && cy >= 0 && cx < N && cy < N;
  }
  isBlockedCell(cx: number, cy: number, team?: number): boolean {
    if (cx < 0 || cy < 0 || cx >= N || cy >= N) return true;
    const i = cy * N + cx;
    if (this.terrain[i] !== 0 || this.nodes[i] !== 0 || this.buildings[i] !== 0) return true;
    const gate = this.gates[i];
    if (gate !== 0 && (team === undefined || gate !== team + 1)) return true;
    return false;
  }
  isWalkable(cx: number, cy: number, team?: number): boolean {
    return !this.isBlockedCell(cx, cy, team);
  }
  setNode(cx: number, cy: number, v: number): void {
    if (this.inBounds(cx, cy)) this.nodes[cy * N + cx] = v;
  }
  setBuilding(cx: number, cy: number, v: number): void {
    if (this.inBounds(cx, cy)) this.buildings[cy * N + cx] = v;
  }
  setGate(cx: number, cy: number, v: number): void {
    if (this.inBounds(cx, cy)) this.gates[cy * N + cx] = v;
  }
  gateAt(cx: number, cy: number): number {
    if (!this.inBounds(cx, cy)) return 0;
    return this.gates[cy * N + cx];
  }
  isFreeAt(x: number, y: number, r: number, team?: number): boolean {
    const x0 = Math.floor(x - r);
    const x1 = Math.floor(x + r);
    const y0 = Math.floor(y - r);
    const y1 = Math.floor(y + r);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (!this.isBlockedCell(cx, cy, team)) continue;
        const nx = x < cx ? cx : x > cx + 1 ? cx + 1 : x;
        const ny = y < cy ? cy : y > cy + 1 ? cy + 1 : y;
        const dx = x - nx;
        const dy = y - ny;
        if (dx * dx + dy * dy < r * r) return false;
      }
    }
    return true;
  }
  lineFree(x0: number, y0: number, x1: number, y1: number, r: number, team?: number): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const d = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(d / 0.18));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (!this.isFreeAt(x0 + dx * t, y0 + dy * t, r, team)) return false;
    }
    return true;
  }

  nearestWalkable(tx: number, ty: number, maxR = 12, team?: number): { cx: number; cy: number } | null {
    let tcx = Math.floor(tx);
    let tcy = Math.floor(ty);
    if (this.isWalkable(tcx, tcy, team)) return { cx: tcx, cy: tcy };
    let best: { cx: number; cy: number } | null = null;
    let bestD = Infinity;
    for (let r = 1; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const cx = tcx + dx;
          const cy = tcy + dy;
          if (!this.isWalkable(cx, cy, team)) continue;
          const px = cx + 0.5;
          const py = cy + 0.5;
          const d = (px - tx) * (px - tx) + (py - ty) * (py - ty) + r * 0.001;
          if (d < bestD) {
            bestD = d;
            best = { cx, cy };
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  findPath(sx: number, sy: number, tx: number, ty: number, radius = 0.22, team?: number): Pt[] | null {
    let start = this.nearestWalkable(sx, sy, 4, team);
    if (!start) return null;
    let tcx = Math.floor(tx);
    let tcy = Math.floor(ty);
    const targetExact = this.isWalkable(tcx, tcy, team);
    let goal: { cx: number; cy: number } | null = targetExact ? { cx: tcx, cy: tcy } : this.nearestWalkable(tx, ty, 14, team);
    if (!goal) return null;

    let cells = this.astar(start.cx, start.cy, goal.cx, goal.cy, team);
    let usedFallback = false;
    let finalX = targetExact ? tx : goal.cx + 0.5;
    let finalY = targetExact ? ty : goal.cy + 0.5;
    if (!cells) {
      const best = this.closestReachable(start.cx, start.cy, tx, ty, team);
      if (!best || (best.cx === start.cx && best.cy === start.cy)) return null;
      cells = this.astar(start.cx, start.cy, best.cx, best.cy, team);
      if (!cells) return null;
      usedFallback = true;
      finalX = best.cx + 0.5;
      finalY = best.cy + 0.5;
    }
    const raw: Pt[] = cells.map((c) => ({ x: (c % N) + 0.5, y: Math.floor(c / N) + 0.5 }));
    if (!usedFallback) raw[raw.length - 1] = { x: finalX, y: finalY };
    if (raw.length === 1) {
      if (usedFallback) return raw;
      return [{ x: finalX, y: finalY }];
    }
    // String-pull the tile path into a few smooth waypoints.
    const out: Pt[] = [];
    let anchor = { x: sx, y: sy };
    let i = 0;
    while (i < raw.length - 1) {
      let far = i + 1;
      for (let j = raw.length - 1; j > i + 1; j--) {
        if (this.lineFree(anchor.x, anchor.y, raw[j].x, raw[j].y, Math.max(0.03, radius * 0.42), team)) {
          far = j;
          break;
        }
      }
      out.push(raw[far]);
      anchor = raw[far];
      i = far;
    }
    return out;
  }

  /** BFS returning the reachable cell that is closest to (tx, ty). */
  closestReachable(scx: number, scy: number, tx: number, ty: number, team?: number): { cx: number; cy: number } | null {
    if (!this.isWalkable(scx, scy, team)) return null;
    const visited = new Uint8Array(N * N);
    const qx: number[] = [scx];
    const qy: number[] = [scy];
    let head = 0;
    visited[scy * N + scx] = 1;
    let bestX = scx;
    let bestY = scy;
    let bestD = (scx + 0.5 - tx) ** 2 + (scy + 0.5 - ty) ** 2;
    while (head < qx.length) {
      const cx = qx[head];
      const cy = qy[head];
      head++;
      for (let k = 0; k < 8; k++) {
        const nx = cx + DX[k];
        const ny = cy + DY[k];
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const ni = ny * N + nx;
        if (visited[ni] || this.isBlockedCell(nx, ny, team)) continue;
        if (k % 2 === 1) {
          if (this.isBlockedCell(cx + DX[k], cy, team) || this.isBlockedCell(cx, cy + DY[k], team)) continue;
        }
        visited[ni] = 1;
        qx.push(nx);
        qy.push(ny);
        const d = (nx + 0.5 - tx) ** 2 + (ny + 0.5 - ty) ** 2;
        if (d < bestD) {
          bestD = d;
          bestX = nx;
          bestY = ny;
        }
      }
    }
    if (bestX === scx && bestY === scy) return null;
    return { cx: bestX, cy: bestY };
  }

  randomWalkableNear(tx: number, ty: number, rMin: number, rMax: number, rng: () => number, team?: number): Pt | null {
    const tcx = Math.floor(tx);
    const tcy = Math.floor(ty);
    for (let attempt = 0; attempt < 120; attempt++) {
      const ang = rng() * Math.PI * 2;
      const r = rMin + rng() * (rMax - rMin);
      const cx = Math.floor(tcx + Math.cos(ang) * r);
      const cy = Math.floor(tcy + Math.sin(ang) * r);
      if (this.isWalkable(cx, cy, team)) {
        // Prefer a little elbow room.
        let open = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (this.isWalkable(cx + i, cy + j, team)) open++;
        if (open >= 6) return { x: cx + 0.5, y: cy + 0.5 };
      }
    }
    const nw = this.nearestWalkable(tx, ty, 10, team);
    return nw ? { x: nw.cx + 0.5, y: nw.cy + 0.5 } : null;
  }

  private heapPush(i: number, f: number): void {
    const hi = this.heapIdx;
    const hf = this.heapF;
    let n = hi.length;
    hi.push(i);
    hf.push(f);
    while (n > 0) {
      const p = (n - 1) >> 1;
      if (hf[p] <= hf[n]) break;
      const ti = hi[p]; hi[p] = hi[n]; hi[n] = ti;
      const tf = hf[p]; hf[p] = hf[n]; hf[n] = tf;
      n = p;
    }
  }
  private heapPop(): number {
    const hi = this.heapIdx;
    const hf = this.heapF;
    const top = hi[0];
    const lastI = hi.pop()!;
    const lastF = hf.pop()!;
    if (hi.length > 0) {
      hi[0] = lastI;
      hf[0] = lastF;
      let n = 0;
      const len = hi.length;
      for (;;) {
        let l = n * 2 + 1;
        let r = l + 1;
        let m = n;
        if (l < len && hf[l] < hf[m]) m = l;
        if (r < len && hf[r] < hf[m]) m = r;
        if (m === n) break;
        const ti = hi[m]; hi[m] = hi[n]; hi[n] = ti;
        const tf = hf[m]; hf[m] = hf[n]; hf[n] = tf;
        n = m;
      }
    }
    return top;
  }

  private astar(scx: number, scy: number, gcx: number, gcy: number, team?: number): number[] | null {
    const start = scy * N + scx;
    const goal = gcy * N + gcx;
    if (start === goal) return [start];
    this.gScore.fill(Infinity);
    this.state.fill(0);
    this.heapIdx.length = 0;
    this.heapF.length = 0;
    this.gScore[start] = 0;
    this.cameFrom[start] = -1;
    const h = (i: number): number => {
      const x = i % N;
      const y = Math.floor(i / N);
      const dx = Math.abs(x - gcx);
      const dy = Math.abs(y - gcy);
      return Math.max(dx, dy) + (SQRT2 - 1) * Math.min(dx, dy);
    };
    this.heapPush(start, h(start));
    let guard = 0;
    while (this.heapIdx.length > 0 && guard++ < 9000) {
      const cur = this.heapPop();
      if (this.state[cur] === 2) continue;
      this.state[cur] = 2;
      if (cur === goal) break;
      const cx = cur % N;
      const cy = Math.floor(cur / N);
      const cg = this.gScore[cur];
      for (let k = 0; k < 8; k++) {
        const nx = cx + DX[k];
        const ny = cy + DY[k];
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        if (this.isBlockedCell(nx, ny, team)) continue;
        if (k % 2 === 1) {
          if (this.isBlockedCell(cx + DX[k], cy, team) || this.isBlockedCell(cx, cy + DY[k], team)) continue;
        }
        const ni = ny * N + nx;
        if (this.state[ni] === 2) continue;
        const tentative = cg + DC[k];
        if (tentative < this.gScore[ni]) {
          this.gScore[ni] = tentative;
          this.cameFrom[ni] = cur;
          this.state[ni] = 1;
          this.heapPush(ni, tentative + h(ni) * 1.001);
        }
      }
    }
    if (this.state[goal] !== 2) return null;
    const out: number[] = [];
    let cur = goal;
    let guard2 = 0;
    while (cur !== -1 && guard2++ < 5000) {
      out.push(cur);
      if (cur === start) break;
      cur = this.cameFrom[cur];
    }
    out.reverse();
    return out[0] === start ? out : null;
  }
}
