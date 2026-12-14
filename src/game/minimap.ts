import { N, fromIso, clamp } from './config';
import type { Game } from './game';
import { MINIMAP_TILE_COLORS } from './terrain';
import { TILE } from './mapgen';
import type { Renderer } from './renderer';

export const MM_W = 228;
export const MM_H = 126;
const K = 2.11;
const CX = MM_W / 2;
const OY = 8;

function px(x: number, y: number): [number, number] {
  return [CX + (x - y) * K, OY + (x + y) * K * 0.5];
}
function tileFromMini(mx: number, my: number): [number, number] {
  const a = (mx - CX) / K;
  const b = (my - OY) / (K * 0.5);
  return [(a + b) / 2, (b - a) / 2];
}

export class Minimap {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  terrain: HTMLCanvasElement | null = null;
  base: HTMLCanvasElement;
  baseCtx: CanvasRenderingContext2D;
  baseKey = -1;
  dragging = false;
  lastDraw = 0;
  onJump: (tx: number, ty: number) => void;

  constructor(canvas: HTMLCanvasElement, onJump: (tx: number, ty: number) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.base = document.createElement('canvas');
    this.base.width = MM_W * 2;
    this.base.height = MM_H * 2;
    this.baseCtx = this.base.getContext('2d')!;
    this.onJump = onJump;
    const jump = (ev: PointerEvent): void => {
      const r = this.canvas.getBoundingClientRect();
      const mx = ((ev.clientX - r.left) / r.width) * MM_W;
      const my = ((ev.clientY - r.top) / r.height) * MM_H;
      const [tx, ty] = tileFromMini(mx, my);
      this.onJump(clamp(tx, 0.5, N - 0.5), clamp(ty, 0.5, N - 0.5));
    };
    canvas.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return;
      this.dragging = true;
      this.canvas.setPointerCapture(ev.pointerId);
      jump(ev);
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (this.dragging) jump(ev);
    });
    const end = (ev: PointerEvent): void => {
      this.dragging = false;
      try {
        this.canvas.releasePointerCapture(ev.pointerId);
      } catch {
        /* ignore */
      }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  setGame(game: Game): void {
    const c = document.createElement('canvas');
    c.width = MM_W * 2;
    c.height = MM_H * 2;
    const g = c.getContext('2d')!;
    g.scale(2, 2);
    g.fillStyle = '#12262f';
    g.fillRect(0, 0, MM_W, MM_H);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const t = game.map.tiles[y * N + x];
        const [cx, cy] = px(x + 0.5, y + 0.5);
        g.beginPath();
        g.moveTo(cx, cy - K * 0.5 - 0.45);
        g.lineTo(cx + K + 0.45, cy);
        g.lineTo(cx, cy + K * 0.5 + 0.45);
        g.lineTo(cx - K - 0.45, cy);
        g.closePath();
        g.fillStyle = MINIMAP_TILE_COLORS[t] ?? '#5f8746';
        g.fill();
      }
    }
    // darken deep water edges slightly for depth
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (game.map.tiles[y * N + x] === TILE.DEEP) {
          const [cx, cy] = px(x + 0.5, y + 0.5);
          g.fillStyle = 'rgba(8,28,44,0.24)';
          g.beginPath();
          g.moveTo(cx, cy - K * 0.5);
          g.lineTo(cx + K, cy);
          g.lineTo(cx, cy + K * 0.5);
          g.lineTo(cx - K, cy);
          g.closePath();
          g.fill();
        }
      }
    }
    this.terrain = c;
    this.baseKey = -1;
  }

  private redrawBase(game: Game): void {
    const b = this.baseCtx;
    b.setTransform(2, 0, 0, 2, 0, 0);
    b.clearRect(0, 0, MM_W, MM_H);
    b.fillStyle = '#0d1c24';
    b.fillRect(0, 0, MM_W, MM_H);
    if (this.terrain) {
      b.imageSmoothingEnabled = true;
      b.drawImage(this.terrain, 0, 0, MM_W, MM_H);
    }
    // Fog: per-tile rectangles (one draw call per tile; fast at this size).
    b.fillStyle = 'rgba(7,13,18,0.5)';
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        if (game.visible[i] || !game.explored[i]) continue;
        const [cx, cy] = px(x + 0.5, y + 0.5);
        b.fillRect(cx - K - 0.3, cy - K * 0.5 - 0.3, K * 2 + 0.6, K + 0.6);
      }
    }
    b.fillStyle = 'rgba(8,14,19,0.93)';
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        if (game.explored[i]) continue;
        const [cx, cy] = px(x + 0.5, y + 0.5);
        b.fillRect(cx - K - 0.3, cy - K * 0.5 - 0.3, K * 2 + 0.6, K + 0.6);
      }
    }
    this.baseKey = game.visVersion;
  }

  draw(game: Game, renderer: Renderer): void {
    const now = performance.now();
    if (now - this.lastDraw < 52) return;
    this.lastDraw = now;
    const g = this.ctx;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, MM_W, MM_H);
    if (this.baseKey !== game.visVersion || !this.terrain) this.redrawBase(game);
    g.drawImage(this.base, 0, 0, MM_W, MM_H);

    // Resource markers
    for (const n of game.nodes.values()) {
      if (!n.alive) continue;
      if (!game.explored[n.cellY * N + n.cellX]) continue;
      if (n.kind === 'gold' || n.kind === 'stone' || n.kind === 'berry') {
        const [mx, my] = px(n.x, n.y);
        g.fillStyle = n.kind === 'gold' ? '#ffd35a' : n.kind === 'stone' ? '#d3dae0' : '#ff8f76';
        g.fillRect(mx - 1.2, my - 1.2, 2.4, 2.4);
      }
    }

    // Farms (small gold plots)
    for (const b of game.buildings.values()) {
      if (!b.alive || b.type !== 'farm' || b.team !== 0) continue;
      const [mx, my] = px(b.x, b.y);
      g.fillStyle = b.constructed ? 'rgba(232,193,96,0.85)' : 'rgba(232,193,96,0.4)';
      g.fillRect(mx - 2.5, my - 1.5, 5, 3);
    }

    // Units
    for (const u of game.units.values()) {
      if (!u.alive) continue;
      const [mx, my] = px(u.x, u.y);
      if (u.team === 0) {
        g.fillStyle = u.type === 'villager' ? '#b8d6ff' : '#6eb2ff';
        g.beginPath();
        g.arc(mx, my, u.type === 'villager' ? 1.45 : 1.9, 0, Math.PI * 2);
        g.fill();
      } else {
        if (!game.canTeamSee(0, u.x, u.y)) continue;
        g.fillStyle = '#ff6d60';
        g.beginPath();
        g.arc(mx, my, 1.9, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(30,8,6,.6)';
        g.lineWidth = 0.6;
        g.stroke();
      }
    }

    // Buildings
    for (const b of game.buildings.values()) {
      if (!b.alive) continue;
      const cx = Math.floor(b.x);
      const cy = Math.floor(b.y);
      if (b.team === 1) {
        // remembered buildings stay on the map (dimmed)
        let seen = game.explored[cy * N + cx] === 1;
        for (const [ox, oy] of [
          [-b.size * 0.35, -b.size * 0.35],
          [b.size * 0.35, b.size * 0.35],
          [b.size * 0.35, -b.size * 0.35],
          [-b.size * 0.35, b.size * 0.35],
        ]) {
          const ex = Math.floor(b.x + ox);
          const ey = Math.floor(b.y + oy);
          if (ex >= 0 && ey >= 0 && ex < N && ey < N && game.explored[ey * N + ex]) seen = true;
        }
        if (!seen) continue;
      }
      const [mx, my] = px(b.x, b.y);
      const r = b.type === 'towncenter' ? 5.2 : b.type === 'tower' ? 3.2 : b.type === 'wall' ? 2.3 : b.type === 'gate' ? 2.9 : 3.6;
      const visible = b.team === 0 || game.canPlayerSeeBuilding(b);
      g.globalAlpha = visible ? 1 : 0.55;
      g.fillStyle = b.team === 0 ? '#4f95f2' : '#e8574b';
      g.strokeStyle = 'rgba(8,10,12,.8)';
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(mx, my - r);
      g.lineTo(mx + r, my);
      g.lineTo(mx, my + r);
      g.lineTo(mx - r, my);
      g.closePath();
      g.fill();
      g.stroke();
      if (b.type === 'towncenter') {
        g.fillStyle = '#ffe1a0';
        g.beginPath();
        g.arc(mx, my, 1.6, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    // Alert pings
    for (const p of game.pings) {
      const k = p.age / p.life;
      const [mx, my] = px(p.x, p.y);
      g.strokeStyle = p.color;
      g.globalAlpha = Math.max(0, 1 - k);
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(mx, my, 3 + k * 12, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }

    // Viewport polygon
    const corners: [number, number][] = [];
    for (const [sx, sy] of [
      [0, 0],
      [renderer.cw, 0],
      [renderer.cw, renderer.ch],
      [0, renderer.ch],
    ]) {
      const w = renderer.screenToWorld(sx, sy);
      const t = fromIso(w.x, w.y);
      corners.push(px(t.x, t.y));
    }
    g.beginPath();
    corners.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.closePath();
    g.strokeStyle = 'rgba(10,10,10,.65)';
    g.lineWidth = 3;
    g.stroke();
    g.strokeStyle = 'rgba(255,247,225,.92)';
    g.lineWidth = 1.45;
    g.stroke();

    // subtle border vignette
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, MM_W - 1, MM_H - 1);
  }
}
