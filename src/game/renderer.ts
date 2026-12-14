import {
  BUILDING_DEFS,
  HALF_H,
  HALF_W,
  MAP_H,
  MAP_W,
  N,
  RESOURCE_COLORS,
  clamp,
  fromIso,
  isoX,
  isoY,
  type BuildingType,
} from './config';
import type { Building, Game, Particle, Unit } from './game';
import { renderTerrain, type TerrainRender } from './terrain';
import type { SpriteBank } from './sprites';
import type { Sprite } from './art';
import { groundShadow } from './art';
import { unitSpriteIndex } from './unitsprites';

export type Quality = 'high' | 'balanced' | 'performance';

interface DrawItem {
  depth: number;
  kind: 'node' | 'remnant' | 'building' | 'unit' | 'corpse' | 'ghost';
  id: number;
  x: number;
  y: number;
  wx: number;
  wy: number;
  alpha: number;
  ghostType?: BuildingType;
  ghostValid?: boolean;
  ghostVariant?: number;
}

const FOG_SCALE = 0.25;
const FOG_W = Math.ceil(MAP_W * FOG_SCALE);
const FOG_H = Math.ceil(MAP_H * FOG_SCALE);

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  bank: SpriteBank;
  quality: Quality = 'balanced';
  cw = 0;
  ch = 0;
  rs = 1;
  zoom = 1.05;
  camX = MAP_W / 2;
  camY = MAP_H / 2;
  terrain: TerrainRender | null = null;
  groundCanvas: HTMLCanvasElement;
  groundCtx: CanvasRenderingContext2D;
  fogSmall: HTMLCanvasElement;
  fogSmallCtx: CanvasRenderingContext2D;
  fogImageData: ImageData | null = null;
  fogTileMap: Uint16Array | null = null;
  fogBuiltVersion = -1;
  mapSeed = -1;
  showDebug = false;
  fps = 60;
  private fpsAcc = 0;
  private fpsFrames = 0;
  private adaptCap = 1.35;
  private adaptStrikes = 0;
  private view = { vx0: 0, vy0: 0, vx1: 0, vy1: 0 };

  constructor(canvas: HTMLCanvasElement, bank: SpriteBank) {
    this.canvas = canvas;
    this.bank = bank;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.groundCanvas = document.createElement('canvas');
    this.groundCtx = this.groundCanvas.getContext('2d', { alpha: false })!;
    this.fogSmall = document.createElement('canvas');
    this.fogSmall.width = FOG_W;
    this.fogSmall.height = FOG_H;
    this.fogSmallCtx = this.fogSmall.getContext('2d')!;
    this.fogImageData = this.fogSmallCtx.createImageData(FOG_W, FOG_H);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setQuality(q: Quality): void {
    this.quality = q;
    if (q === 'balanced') {
      this.adaptCap = 1.35;
      this.adaptStrikes = 0;
    }
    this.resize();
  }

  resize(): void {
    this.cw = window.innerWidth;
    this.ch = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const cap = this.quality === 'high' ? 2 : this.quality === 'balanced' ? Math.min(1.35, this.adaptCap) : 1;
    this.rs = Math.min(dpr, cap);
    if (this.quality === 'performance') this.rs = 1;
    this.canvas.width = Math.max(1, Math.round(this.cw * this.rs));
    this.canvas.height = Math.max(1, Math.round(this.ch * this.rs));
    this.canvas.style.width = this.cw + 'px';
    this.canvas.style.height = this.ch + 'px';
    this.clampCamera();
  }

  setGameWorld(game: Game): void {
    this.terrain = renderTerrain(game.map);
    this.mapSeed = game.seed;
    this.groundCanvas.width = this.terrain.canvas.width;
    this.groundCanvas.height = this.terrain.canvas.height;
    if (!this.fogTileMap) this.buildFogTileMap();
    this.fogBuiltVersion = -1;
    this.updateGroundFog(game);
    this.zoom = this.cw < 1200 ? 0.92 : 1.04;
    const tc = game.getTC(0);
    if (tc) this.centerOnTile(tc.x + 0.6, tc.y + 0.6);
    this.clampCamera();
  }

  private buildFogTileMap(): void {
    const map = new Uint16Array(FOG_W * FOG_H);
    for (let py = 0; py < FOG_H; py++) {
      for (let px = 0; px < FOG_W; px++) {
        const wx = (px + 0.5) / FOG_SCALE;
        const wy = (py + 0.5) / FOG_SCALE;
        const t = fromIso(wx, wy);
        const cx = Math.floor(t.x);
        const cy = Math.floor(t.y);
        map[py * FOG_W + px] = cx >= 0 && cy >= 0 && cx < N && cy < N ? cy * N + cx : 65535;
      }
    }
    this.fogTileMap = map;
  }

  private viewCx(): number {
    return this.cw / 2;
  }
  private viewCy(): number {
    return this.ch / 2 - clamp(this.ch * 0.048, 18, 44);
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return { x: (wx - this.camX) * this.zoom + this.viewCx(), y: (wy - this.camY) * this.zoom + this.viewCy() };
  }
  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: this.camX + (sx - this.viewCx()) / this.zoom, y: this.camY + (sy - this.viewCy()) / this.zoom };
  }
  screenToTile(sx: number, sy: number): { x: number; y: number } {
    const w = this.screenToWorld(sx, sy);
    return fromIso(w.x, w.y);
  }
  centerOn(wx: number, wy: number): void {
    this.camX = wx;
    this.camY = wy;
    this.clampCamera();
  }
  centerOnTile(tx: number, ty: number): void {
    this.centerOn(isoX(tx, ty), isoY(tx, ty));
  }
  panByScreen(dx: number, dy: number): void {
    this.camX -= dx / this.zoom;
    this.camY -= dy / this.zoom;
    this.clampCamera();
  }
  zoomAt(sx: number, sy: number, factor: number): void {
    const before = this.screenToWorld(sx, sy);
    this.zoom = clamp(this.zoom * factor, 0.72, 1.55);
    this.camX = before.x - (sx - this.viewCx()) / this.zoom;
    this.camY = before.y - (sy - this.viewCy()) / this.zoom;
    this.clampCamera();
  }
  clampCamera(): void {
    const hw = this.cw / (2 * this.zoom);
    const hh = this.ch / (2 * this.zoom);
    const mx = 70;
    const mTop = 80;
    const mBot = 150;
    if (2 * hw > MAP_W + 2 * mx) this.camX = MAP_W / 2;
    else this.camX = clamp(this.camX, hw - mx, MAP_W - hw + mx);
    if (2 * hh > MAP_H + mTop + mBot) this.camY = MAP_H / 2;
    else this.camY = clamp(this.camY, hh - mTop - 40, MAP_H - hh + mBot + 30);
  }

  private computeView(): void {
    const a = this.screenToWorld(0, 0);
    const b = this.screenToWorld(this.cw, this.ch);
    this.view = { vx0: a.x, vy0: a.y, vx1: b.x, vy1: b.y };
  }

  // ---------------------------------------------------------------------------
  //  Fog of war (composited into the cached ground layer)
  // ---------------------------------------------------------------------------
  private updateGroundFog(game: Game): void {
    const terrain = this.terrain;
    const img = this.fogImageData;
    const map = this.fogTileMap;
    if (!terrain || !img || !map) return;
    const data = new Uint32Array(img.data.buffer);
    // little-endian RGBA word: A<<24 | B<<16 | G<<8 | R
    const unseen = (242 << 24) | (18 << 16) | (11 << 8) | 6;
    const dim = (138 << 24) | (18 << 16) | (11 << 8) | 6;
    const vis = game.visible;
    const exp = game.explored;
    for (let i = 0, n = map.length; i < n; i++) {
      const t = map[i];
      if (t === 65535) data[i] = unseen;
      else if (vis[t]) data[i] = 0;
      else if (exp[t]) data[i] = dim;
      else data[i] = unseen;
    }
    this.fogSmallCtx.putImageData(img, 0, 0);
    const gc = this.groundCtx;
    const gw = this.groundCanvas.width;
    const gh = this.groundCanvas.height;
    gc.setTransform(1, 0, 0, 1, 0, 0);
    gc.globalAlpha = 1;
    gc.imageSmoothingEnabled = false;
    gc.drawImage(terrain.canvas, 0, 0);
    gc.imageSmoothingEnabled = true;
    gc.imageSmoothingQuality = 'low';
    gc.drawImage(this.fogSmall, 0, 0, FOG_W, FOG_H, 0, 0, gw, gh);
    this.fogBuiltVersion = game.visVersion;
  }

  // ---------------------------------------------------------------------------
  //  Main render
  // ---------------------------------------------------------------------------
  render(game: Game, t: number, dt: number): void {
    const g = this.ctx;
    const cw = this.cw;
    const ch = this.ch;
    const rs = this.rs;
    const zoom = this.zoom;
    // fps tracking
    this.fpsAcc += dt;
    this.fpsFrames++;
    if (this.fpsAcc >= 0.5) {
      this.fps = this.fpsFrames / this.fpsAcc;
      this.fpsAcc = 0;
      this.fpsFrames = 0;
      // Adaptive resolution keeps crowded battles fluid on modest GPUs.
      if (this.quality === 'balanced') {
        if (this.fps < 53 && this.rs > 1.06 && document.visibilityState === 'visible' && this.adaptCap > 1.0) {
          this.adaptStrikes++;
          if (this.adaptStrikes >= 4) {
            this.adaptCap = Math.max(1.0, this.adaptCap - 0.12);
            this.adaptStrikes = 0;
            this.resize();
          }
        } else if (this.fps > 57) {
          this.adaptStrikes = 0;
        }
      }
    }

    g.setTransform(rs, 0, 0, rs, 0, 0);
    g.fillStyle = '#0d2029';
    g.fillRect(0, 0, cw, ch);

    if (!this.terrain) return;
    if (game.visVersion !== this.fogBuiltVersion) this.updateGroundFog(game);
    game.fogDirty = false;
    this.computeView();
    const v = this.view;

    // World transform
    g.setTransform(rs * zoom, 0, 0, rs * zoom, rs * (this.viewCx() - this.camX * zoom), rs * (this.viewCy() - this.camY * zoom));
    g.lineJoin = 'round';
    g.lineCap = 'round';

    // ---- Terrain (viewport-cropped) ----
    const tx0 = Math.max(0, Math.floor(v.vx0));
    const ty0 = Math.max(0, Math.floor(v.vy0));
    const tx1 = Math.min(MAP_W, Math.ceil(v.vx1));
    const ty1 = Math.min(MAP_H, Math.ceil(v.vy1));
    if (tx1 > tx0 && ty1 > ty0) {
      const ts = this.terrain.scale;
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'low';
      g.drawImage(this.groundCanvas, tx0 * ts, ty0 * ts, (tx1 - tx0) * ts, (ty1 - ty0) * ts, tx0, ty0, tx1 - tx0, ty1 - ty0);
    }

    // ---- Water shimmer ----
    if (this.quality !== 'performance') {
      const shimmerCount = this.quality === 'high' ? 1 : 0.7;
      for (const wt of game.map.waterTiles) {
        const wx = isoX(wt.x, wt.y);
        const wy = isoY(wt.x, wt.y);
        if (wx < v.vx0 - 50 || wx > v.vx1 + 50 || wy < v.vy0 - 40 || wy > v.vy1 + 40) continue;
        const ph = wt.phase;
        const s = Math.sin(t * 1.25 + ph + wt.x * 0.3);
        const s2 = Math.sin(t * 0.8 + ph * 1.7);
        const a = (wt.deep ? 0.16 : 0.26) * (0.55 + 0.45 * s) * shimmerCount;
        if (a <= 0.02) continue;
        g.strokeStyle = `rgba(214,244,247,${a.toFixed(3)})`;
        g.lineWidth = 1.5;
        const ox = wx + s2 * 8 - 6;
        const oy = wy + Math.cos(t * 1.1 + ph) * 2;
        g.beginPath();
        g.moveTo(ox - 7, oy);
        g.quadraticCurveTo(ox - 2, oy - 3.2, ox + 2, oy);
        g.quadraticCurveTo(ox + 6, oy + 3.0, ox + 11, oy);
        g.stroke();
      }
    }

    const selected = new Set(game.selectedIds);
    const inv = 1 / zoom;

    // ---- Ground overlays: selection, pings, rally, placement footprints ----
    for (const id of game.selectedIds) {
      const u = game.units.get(id);
      if (u && u.alive) {
        const wx = isoX(u.x, u.y);
        const wy = isoY(u.x, u.y) + 1;
        const mounted = u.def.mounted;
        const rx = mounted ? 25 : 16;
        const ry = mounted ? 10 : 7;
        const col = u.team === 0 ? '#ffe2a0' : '#ff9f92';
        g.beginPath();
        g.ellipse(wx, wy, rx, ry, 0, 0, Math.PI * 2);
        g.strokeStyle = 'rgba(10,10,8,.55)';
        g.lineWidth = 5.2 * inv;
        g.stroke();
        g.strokeStyle = col;
        g.lineWidth = 2.3 * inv;
        g.stroke();
      }
      const b = game.buildings.get(id);
      if (b && b.alive) {
        const wx = isoX(b.x, b.y);
        const wy = isoY(b.x, b.y);
        const hw = b.type === 'farm' ? 80 : b.def.wall || b.def.gate ? 34 : b.size * HALF_W + 9;
        const hh = b.type === 'farm' ? 40 : b.def.wall || b.def.gate ? 17.5 : b.size * HALF_H + 6;
        g.beginPath();
        g.moveTo(wx, wy - hh);
        g.lineTo(wx + hw, wy);
        g.lineTo(wx, wy + hh);
        g.lineTo(wx - hw, wy);
        g.closePath();
        g.fillStyle = 'rgba(255,220,140,0.07)';
        g.fill();
        g.strokeStyle = 'rgba(10,10,8,.5)';
        g.lineWidth = 5 * inv;
        g.stroke();
        g.strokeStyle = b.team === 0 ? '#ffe2a0' : '#ff9f92';
        g.lineWidth = 2.2 * inv;
        g.stroke();
      }
    }
    // Pings
    for (const p of game.pings) {
      if (p.age > 1.6) continue;
      const k = p.age / 1.6;
      const wx = isoX(p.x, p.y);
      const wy = isoY(p.x, p.y);
      g.beginPath();
      g.ellipse(wx, wy, 12 + k * 46, (12 + k * 46) * 0.5, 0, 0, Math.PI * 2);
      g.strokeStyle = p.color;
      g.globalAlpha = Math.max(0, 0.85 * (1 - k));
      g.lineWidth = 3 * inv;
      g.stroke();
      g.globalAlpha = 1;
    }
    // Rally point
    for (const b of game.selectedBuildings) {
      if (b.team !== 0 || !b.rally) continue;
      const ax = isoX(b.x, b.y);
      const ay = isoY(b.x, b.y);
      const rx = isoX(b.rally.x, b.rally.y);
      const ry = isoY(b.rally.x, b.rally.y);
      g.save();
      g.setLineDash([7 * inv, 6 * inv]);
      g.strokeStyle = 'rgba(255,226,160,.85)';
      g.lineWidth = 2 * inv;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(rx, ry);
      g.stroke();
      g.restore();
      g.fillStyle = 'rgba(255,226,160,.9)';
      g.beginPath();
      g.arc(rx, ry, 4 * inv, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#4b3421';
      g.lineWidth = 2 * inv;
      g.beginPath();
      g.moveTo(rx, ry);
      g.lineTo(rx, ry - 18 * inv);
      g.stroke();
      g.fillStyle = '#3b78dc';
      g.beginPath();
      g.moveTo(rx, ry - 18 * inv);
      g.lineTo(rx + 14 * inv, ry - 14 * inv);
      g.lineTo(rx, ry - 10 * inv);
      g.closePath();
      g.fill();
    }
    // Build placement footprint cells
    if (game.placing) {
      const pl = game.placing;
      const cells = pl.cells ?? [{ x: pl.sx, y: pl.sy, valid: pl.valid, w: BUILDING_DEFS[pl.type].size, h: BUILDING_DEFS[pl.type].size }];
      for (const c of cells) {
        const cw = 'w' in c ? c.w : 1;
        const ch = 'h' in c ? c.h : 1;
        for (let dy = 0; dy < ch; dy++) {
          for (let dx = 0; dx < cw; dx++) {
            const cx = c.x + dx + 0.5;
            const cy = c.y + dy + 0.5;
            const wx = isoX(cx, cy);
            const wy = isoY(cx, cy);
            g.beginPath();
            g.moveTo(wx, wy - HALF_H);
            g.lineTo(wx + HALF_W, wy);
            g.lineTo(wx, wy + HALF_H);
            g.lineTo(wx - HALF_W, wy);
            g.closePath();
            g.fillStyle = c.valid ? 'rgba(120,232,140,0.26)' : 'rgba(255,96,80,0.32)';
            g.fill();
            g.strokeStyle = c.valid ? 'rgba(170,255,185,.65)' : 'rgba(255,150,130,.7)';
            g.lineWidth = 1.3 * inv;
            g.stroke();
          }
        }
      }
    }

    // ---- Build sorted drawables ----
    const items: DrawItem[] = [];
    const padX = 150;
    for (const node of game.nodes.values()) {
      if (!node.alive) continue;
      const ni = node.cellY * N + node.cellX;
      if (!game.explored[ni]) continue;
      const wx = isoX(node.x, node.y);
      const wy = isoY(node.x, node.y);
      if (wx < v.vx0 - padX || wx > v.vx1 + padX || wy < v.vy0 - 140 || wy > v.vy1 + 100) continue;
      items.push({ depth: node.x + node.y, kind: 'node', id: node.id, x: node.x, y: node.y, wx, wy, alpha: game.visible[ni] ? 1 : 0.5 });
    }
    for (let ri = 0; ri < game.remnants.length; ri++) {
      const r = game.remnants[ri];
      const cx = Math.floor(r.x);
      const cy = Math.floor(r.y);
      if (cx < 0 || cy < 0 || cx >= N || cy >= N || !game.explored[cy * N + cx]) continue;
      const wx = isoX(r.x, r.y);
      const wy = isoY(r.x, r.y);
      if (wx < v.vx0 - 80 || wx > v.vx1 + 80 || wy < v.vy0 - 80 || wy > v.vy1 + 60) continue;
      items.push({ depth: r.x + r.y, kind: 'remnant', id: ri, x: r.x, y: r.y, wx, wy, alpha: game.visible[cy * N + cx] ? 1 : 0.5 });
    }
    for (const b of game.buildings.values()) {
      if (!b.alive) continue;
      if (b.team === 1) {
        const cx = Math.floor(b.x);
        const cy = Math.floor(b.y);
        let seen = game.explored[cy * N + cx] === 1;
        for (const [ox, oy] of [
          [-b.size * 0.35, -b.size * 0.35],
          [b.size * 0.35, b.size * 0.35],
          [b.size * 0.35, -b.size * 0.35],
          [-b.size * 0.35, b.size * 0.35],
        ]) {
          if (seen) break;
          const ex = Math.floor(b.x + ox);
          const ey = Math.floor(b.y + oy);
          if (ex >= 0 && ey >= 0 && ex < N && ey < N && game.explored[ey * N + ex]) seen = true;
        }
        if (!seen) continue;
      }
      const wx = isoX(b.x, b.y);
      const wy = isoY(b.x, b.y);
      if (wx < v.vx0 - 260 || wx > v.vx1 + 260 || wy < v.vy0 - 220 || wy > v.vy1 + 200) continue;
      const fogged = b.team === 1 && !game.canPlayerSeeBuilding(b);
      items.push({ depth: b.x + b.y + 0.02 * b.size, kind: 'building', id: b.id, x: b.x, y: b.y, wx, wy, alpha: fogged ? 0.62 : 1 });
    }
    for (const u of game.units.values()) {
      if (!u.alive) continue;
      if (u.team === 1) {
        const cx = Math.floor(u.x);
        const cy = Math.floor(u.y);
        if (cx < 0 || cy < 0 || cx >= N || cy >= N || !game.visible[cy * N + cx]) continue;
      }
      const wx = isoX(u.x, u.y);
      const wy = isoY(u.x, u.y);
      if (wx < v.vx0 - 80 || wx > v.vx1 + 80 || wy < v.vy0 - 120 || wy > v.vy1 + 60) continue;
      items.push({ depth: u.x + u.y, kind: 'unit', id: u.id, x: u.x, y: u.y, wx, wy, alpha: 1 });
    }
    for (let ci = 0; ci < game.corpses.length; ci++) {
      const c = game.corpses[ci];
      if (c.team === 1) {
        const cx = Math.floor(c.x);
        const cy = Math.floor(c.y);
        if (cx < 0 || cy < 0 || cx >= N || cy >= N || !game.visible[cy * N + cx]) continue;
      }
      const wx = isoX(c.x, c.y);
      const wy = isoY(c.x, c.y);
      if (wx < v.vx0 - 60 || wx > v.vx1 + 60 || wy < v.vy0 - 80 || wy > v.vy1 + 40) continue;
      items.push({ depth: c.x + c.y - 0.35, kind: 'corpse', id: ci, x: c.x, y: c.y, wx, wy, alpha: 1 });
    }
    if (game.placing) {
      const pl = game.placing;
      if (pl.cells) {
        const planned = new Set<string>(pl.cells.filter((c) => c.valid).map((c) => `${c.x},${c.y}`));
        for (const c of pl.cells) {
          if (!c.valid) continue;
          const gcx = c.x + 0.5;
          const gcy = c.y + 0.5;
          const variant = pl.type === 'wall' ? game.wallPreviewMask(0, c.x, c.y, planned) : 0;
          items.push({ depth: gcx + gcy + 0.03, kind: 'ghost', id: -1, x: gcx, y: gcy, wx: isoX(gcx, gcy), wy: isoY(gcx, gcy), alpha: 1, ghostType: pl.type, ghostValid: true, ghostVariant: variant });
        }
      } else {
        const gs = BUILDING_DEFS[pl.type].size;
        const gcx = pl.sx + gs / 2;
        const gcy = pl.sy + gs / 2;
        let gvar = 0;
        if (pl.type === 'farm') gvar = 2;
        else if (pl.type === 'wall') gvar = game.wallPreviewMask(0, pl.sx, pl.sy, new Set());
        else if (pl.type === 'gate') gvar = 0;
        items.push({ depth: gcx + gcy + 0.03, kind: 'ghost', id: -1, x: gcx, y: gcy, wx: isoX(gcx, gcy), wy: isoY(gcx, gcy), alpha: 1, ghostType: pl.type, ghostValid: pl.valid, ghostVariant: gvar });
      }
    }
    items.sort((a, b) => a.depth - b.depth);

    for (const it of items) {
      const faded = it.alpha < 0.999;
      if (faded) {
        g.save();
        g.globalAlpha = it.alpha;
      }
      if (it.kind === 'node') this.drawNode(game, it);
      else if (it.kind === 'remnant') this.drawRemnantItem(game, it);
      else if (it.kind === 'building') this.drawBuilding(game, it, t, selected);
      else if (it.kind === 'unit') this.drawUnit(game, it, t, selected);
      else if (it.kind === 'ghost') this.drawGhost(it);
      else this.drawCorpse(game, it);
      if (faded) g.restore();
    }

    // ---- Projectiles ----
    for (const p of game.projectiles) {
      const x = p.sx + (p.ex - p.sx) * p.t;
      const y = p.sy + (p.ey - p.sy) * p.t - Math.sin(Math.PI * p.t) * p.arc;
      const pt = fromIso(x, y + 20);
      const pcx = Math.floor(pt.x);
      const pcy = Math.floor(pt.y);
      if (pcx < 0 || pcy < 0 || pcx >= N || pcy >= N || !game.visible[pcy * N + pcx]) continue;
      const nx = p.sx + (p.ex - p.sx) * Math.min(1, p.t + 0.04);
      const ny = p.sy + (p.ey - p.sy) * Math.min(1, p.t + 0.04) - Math.sin(Math.PI * Math.min(1, p.t + 0.04)) * p.arc;
      const ang = Math.atan2(ny - y, nx - x);
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.strokeStyle = '#5b3d22';
      g.lineWidth = 2.0;
      g.beginPath();
      g.moveTo(-9, 0);
      g.lineTo(9, 0);
      g.stroke();
      g.fillStyle = '#e7edf2';
      g.beginPath();
      g.moveTo(12, 0);
      g.lineTo(7.5, -2.0);
      g.lineTo(7.5, 2.0);
      g.closePath();
      g.fill();
      g.fillStyle = p.team === 0 ? '#9dc6ff' : '#ff9c8d';
      g.beginPath();
      g.moveTo(-9, 0);
      g.lineTo(-13, -2.2);
      g.lineTo(-11, 0);
      g.lineTo(-13, 2.2);
      g.closePath();
      g.fill();
      g.restore();
    }

    // ---- Particles (world space) ----
    for (const p of game.particles) {
      if (p.x < v.vx0 - 60 || p.x > v.vx1 + 60 || p.y < v.vy0 - 80 || p.y > v.vy1 + 60) continue;
      const pt = fromIso(p.x, p.y);
      const pcx = Math.floor(pt.x);
      const pcy = Math.floor(pt.y);
      if (pcx < 0 || pcy < 0 || pcx >= N || pcy >= N || !game.visible[pcy * N + pcx]) continue;
      this.drawParticle(g, p);
    }

    // ---- Screen-space pass: bars, floating text, debug ----
    g.setTransform(rs, 0, 0, rs, 0, 0);
    this.drawBars(game, selected);
    for (const ft of game.texts) {
      const age = 1 - ft.life / ft.maxLife;
      const ftt = fromIso(ft.x, ft.y);
      const fcx = Math.floor(ftt.x);
      const fcy = Math.floor(ftt.y);
      if (fcx < 0 || fcy < 0 || fcx >= N || fcy >= N || !game.visible[fcy * N + fcx]) continue;
      const sp = this.worldToScreen(ft.x, ft.y - 20 - age * 34);
      const a = ft.life < 0.35 ? ft.life / 0.35 : 1;
      g.globalAlpha = a;
      g.font = `700 ${Math.round(ft.size * clamp(zoom, 0.85, 1.25))}px "Alegreya Sans", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3.4;
      g.strokeStyle = 'rgba(12,9,6,.82)';
      g.strokeText(ft.text, sp.x, sp.y);
      g.fillStyle = ft.color;
      g.fillText(ft.text, sp.x, sp.y);
      g.globalAlpha = 1;
    }
    if (this.showDebug) {
      g.font = '600 12px "Alegreya Sans", sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'top';
      const lines = [
        `FPS ${this.fps.toFixed(0)}  zoom ${zoom.toFixed(2)}  scale ${rs.toFixed(2)}`,
        `units ${game.units.size}  buildings ${game.buildings.size}  particles ${game.particles.length}`,
        `cam ${this.camX.toFixed(0)}, ${this.camY.toFixed(0)}  t ${game.time.toFixed(1)}s`,
      ];
      g.fillStyle = 'rgba(8,10,12,.7)';
      g.fillRect(12, ch - 250, 330, 64);
      g.fillStyle = '#d7e6d8';
      lines.forEach((ln, i) => g.fillText(ln, 20, ch - 244 + i * 17));
    }
  }

  private drawGhost(it: DrawItem): void {
    const g = this.ctx;
    const type = it.ghostType;
    if (!type) return;
    const size = BUILDING_DEFS[type].size;
    const art = this.bank.getBuilding(type, 0, it.ghostVariant ?? (type === 'farm' ? 2 : 0));
    const s = art.sprite;
    g.save();
    g.globalAlpha = it.ghostValid ? 0.82 : 0.42;
    g.drawImage(s.canvas, it.wx - s.ax, it.wy - s.ay, s.w, s.h);
    g.restore();
    if (!it.ghostValid) {
      const inv = 1 / this.zoom;
      g.strokeStyle = 'rgba(255,110,96,.9)';
      g.lineWidth = 3.2 * inv;
      const r = Math.max(18, size * 9);
      const cy = it.wy - size * 13 * inv;
      g.beginPath();
      g.moveTo(it.wx - r, cy - r);
      g.lineTo(it.wx + r, cy + r);
      g.moveTo(it.wx + r, cy - r);
      g.lineTo(it.wx - r, cy + r);
      g.stroke();
    }
  }

  private drawNode(game: Game, it: DrawItem): void {
    const g = this.ctx;
    const node = game.nodes.get(it.id);
    if (!node) return;
    const s = this.bank.resourceSprite(node.kind, node.variant);
    if (node.shake > 0.001) {
      const kAmt = Math.min(1, node.shake / 0.3);
      const sw = Math.sin(game.time * 62 + node.id * 1.7);
      const tree = node.kind === 'oak' || node.kind === 'pine';
      g.save();
      g.translate(it.wx + sw * (tree ? 2.8 : 1.6) * kAmt, it.wy);
      g.rotate(sw * (tree ? 0.022 : 0.011) * kAmt);
      g.drawImage(s.canvas, -s.ax, -s.ay, s.w, s.h);
      g.restore();
    } else {
      g.drawImage(s.canvas, it.wx - s.ax, it.wy - s.ay, s.w, s.h);
    }
    // subtle swaying glint for gold
    if (node.kind === 'gold') {
      const glint = 0.5 + 0.5 * Math.sin(game.time * 2.1 + node.id);
      if (glint > 0.72) {
        g.save();
        g.globalAlpha = (glint - 0.72) * 3;
        g.fillStyle = 'rgba(255,247,196,.9)';
        const gx = it.wx + 8;
        const gy = it.wy - 38;
        const r = 4.5;
        g.beginPath();
        g.moveTo(gx, gy - r);
        g.quadraticCurveTo(gx + 0.8, gy - 0.8, gx + r, gy);
        g.quadraticCurveTo(gx + 0.8, gy + 0.8, gx, gy + r);
        g.quadraticCurveTo(gx - 0.8, gy + 0.8, gx - r, gy);
        g.quadraticCurveTo(gx - 0.8, gy - 0.8, gx, gy - r);
        g.fill();
        g.restore();
      }
    }
  }

  private drawRemnantItem(game: Game, it: DrawItem): void {
    const g = this.ctx;
    const rem = game.remnants[it.id];
    if (!rem) return;
    const s = this.bank.resourceSprite(rem.kind, rem.variant);
    g.drawImage(s.canvas, it.wx - s.ax, it.wy - s.ay, s.w, s.h);
  }

  private drawCorpse(game: Game, it: DrawItem): void {
    const g = this.ctx;
    const c = game.corpses[it.id];
    if (!c) return;
    const sprites = this.bank.getUnit(c.type, c.team);
    const s = sprites[unitSpriteIndex(c.dir, 0)];
    const fade = clamp(c.life / 3.0, 0, 1);
    g.save();
    g.translate(it.wx, it.wy - 1);
    g.rotate(Math.PI / 2);
    g.globalAlpha = 0.72 * fade;
    g.drawImage(s.canvas, -s.ax, -s.ay - 2, s.w, s.h);
    g.restore();
  }

  private buildingVariant(game: Game, b: Building): number {
    if (b.type === 'farm') {
      const frac = b.constructed ? b.food / (b.def.food ?? 300) : 0;
      return frac > 0.6 ? 2 : frac > 0.25 ? 1 : 0;
    }
    if (b.type === 'wall') return game.wallMask(b);
    if (b.type === 'gate') return (game.gateAxisY(b) ? 2 : 0) + (b.gateOpen > 0.5 ? 1 : 0);
    return 0;
  }

  private drawBuilding(game: Game, it: DrawItem, t: number, selected: Set<number>): void {
    const g = this.ctx;
    const b = game.buildings.get(it.id);
    if (!b) return;
    const variant = this.buildingVariant(game, b);
    const art = this.bank.getBuilding(b.type, b.team, variant);
    const s = art.sprite;
    const left = it.wx - s.ax;
    const top = it.wy - s.ay;

    if (!b.constructed) {
      if (b.type === 'farm') {
        g.save();
        g.globalAlpha = 0.9;
        g.drawImage(s.canvas, left, top, s.w, s.h);
        g.restore();
        // building progress overlay handled in bars
      } else {
        const prog = clamp(b.buildProgress / b.def.buildTime, 0, 1);
        const baseBottom = 34;
        const contentTop = art.extras.topY;
        const reveal = 0.16 + 0.84 * prog;
        const clipTopLocal = baseBottom - (baseBottom - contentTop) * reveal;
        g.save();
        g.beginPath();
        g.rect(left - 10, it.wy + clipTopLocal, s.w + 20, s.h + 40);
        g.clip();
        g.drawImage(s.canvas, left, top, s.w, s.h);
        g.restore();
        // scaffolding poles
        g.save();
        const inv = 1 / this.zoom;
        const half = b.size * 26;
        const topY = it.wy + clipTopLocal;
        g.strokeStyle = 'rgba(74,50,28,.85)';
        g.lineWidth = 2.4 * inv;
        for (const ox of [-half, half]) {
          g.beginPath();
          g.moveTo(it.wx + ox, it.wy + b.size * 12);
          g.lineTo(it.wx + ox, topY - 4);
          g.stroke();
        }
        g.strokeStyle = 'rgba(126,88,50,.8)';
        g.lineWidth = 1.8 * inv;
        g.beginPath();
        g.moveTo(it.wx - half, topY + 6);
        g.lineTo(it.wx + half, topY + 6);
        g.moveTo(it.wx - half, (topY + it.wy) / 2 + 4);
        g.lineTo(it.wx + half, topY + 6);
        g.stroke();
        g.restore();
      }
    } else {
      // regular sprite
      g.drawImage(s.canvas, left, top, s.w, s.h);
    }

    if (b.constructed) {
      if (b.type === 'farm') this.drawFarmCrops(game, b, it.wx, it.wy, t, variant);
      // dynamic flags
      for (let fi = 0; fi < art.extras.flags.length; fi++) {
        const f = art.extras.flags[fi];
        this.drawFlag(g, it.wx + f.x, it.wy + f.y, t, b.team, f.size === 'large', b.id * 0.7 + fi);
      }
      // windmill sails
      if (art.extras.windmill) {
        this.drawSails(g, it.wx + art.extras.windmill.x, it.wy + art.extras.windmill.y, t);
      }
    }
    void selected;
  }

  /** Gently swaying wheat tips layered over the baked farm field; stronger near a harvesting farmer. */
  private drawFarmCrops(game: Game, b: Building, wx: number, wy: number, t: number, stage: number): void {
    const g = this.ctx;
    let worker = false;
    for (const u of game.units.values()) {
      if (u.alive && u.order.type === 'gather' && u.order.resourceId === b.id && u.order.phase === 'harvest') {
        worker = true;
        break;
      }
    }
    const W = { x: -65, y: 1 };
    const N = { x: 0, y: -31 };
    const E = { x: 65, y: 1 };
    const S = { x: 0, y: 33 };
    const lerp = (p: { x: number; y: number }, q: { x: number; y: number }, k: number): { x: number; y: number } => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
    const pts: { x: number; y: number; r: number; c: number }[] = [];
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < rows; c++) {
        const u = clamp((c + 0.5) / rows + Math.sin(r * 5.1 + c * 2.3 + b.id) * 0.025, 0.08, 0.92);
        const v = clamp((r + 0.5) / rows + Math.cos(r * 2.7 + c * 4.1 + b.id) * 0.025, 0.08, 0.92);
        const p = lerp(lerp(W, N, v), lerp(S, E, v), u);
        pts.push({ x: p.x, y: p.y, r, c });
      }
    }
    // draw back-to-front
    pts.sort((a, c) => a.y - c.y);
    const stemLen = stage === 2 ? 8.6 : stage === 1 ? 6.6 : 4.2;
    const swayAmp = (stage === 2 ? 2.7 : stage === 1 ? 2.0 : 1.2) * (worker ? 1.6 : 1);
    const stemCols = stage === 2 ? ['#b98a36', '#d9a943'] : stage === 1 ? ['#879b43', '#a8ad4c'] : ['#6f9345', '#86a852'];
    const grainCol = stage === 2 ? '#f6d471' : '#d7c65f';
    g.save();
    g.lineCap = 'round';
    for (const p of pts) {
      if (stage === 0 && (p.r + p.c) % 2 === 1) continue;
      const bx = wx + p.x;
      const by = wy + p.y - 2;
      const phase = t * 2.35 + p.x * 0.075 + p.y * 0.15 + b.id * 0.9;
      const gust = Math.sin(t * 4.8 + p.y * 0.35 + p.x * 0.05) * 0.65;
      for (let s = 0; s < 2; s++) {
        const off = s === 0 ? -2.1 : 2.1;
        const h = stemLen + Math.sin(p.x * 0.3 + p.r * 1.7 + s * 2.2) * 1.4;
        const sway = Math.sin(phase + s * 0.9) * swayAmp + gust + off * 0.25;
        const sx = bx + off;
        const tipX = sx + sway;
        const tipY = by - h;
        g.strokeStyle = stemCols[(p.r + s) % 2];
        g.lineWidth = stage === 2 ? 1.4 : 1.15;
        g.beginPath();
        g.moveTo(sx, by);
        g.quadraticCurveTo(sx + sway * 0.22, by - h * 0.58, tipX, tipY);
        g.stroke();
        if (stage >= 1) {
          g.fillStyle = stage === 2 ? grainCol : '#d3cb6b';
          g.globalAlpha = stage === 2 ? 0.95 : 0.8;
          g.beginPath();
          g.ellipse(tipX + sway * 0.1, tipY - 1.2, stage === 2 ? 1.7 : 1.3, stage === 2 ? 3.1 : 2.4, sway * 0.08, 0, Math.PI * 2);
          g.fill();
          if (stage === 2) {
            g.fillStyle = '#fff0a6';
            g.globalAlpha = 0.8;
            g.beginPath();
            g.ellipse(tipX + sway * 0.08 - 0.5, tipY - 1.8, 0.55, 1.3, sway * 0.08, 0, Math.PI * 2);
            g.fill();
          }
          g.globalAlpha = 1;
        }
      }
    }
    g.restore();
  }

  private drawFlag(g: CanvasRenderingContext2D, x: number, y: number, t: number, team: 0 | 1, large: boolean, phase: number): void {
    const teamCol = team === 0 ? '#4f8fe8' : '#e0584c';
    const dark = team === 0 ? '#1f418c' : '#78201b';
    const light = team === 0 ? '#9cc5ff' : '#ff9f92';
    const poleLen = large ? 34 : 22;
    g.strokeStyle = 'rgba(12,10,8,.4)';
    g.lineWidth = 3.6;
    g.beginPath();
    g.moveTo(x + 1, y - 2 + 1);
    g.lineTo(x + 1, y + poleLen + 1);
    g.stroke();
    g.strokeStyle = '#4a3320';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x, y - 2);
    g.lineTo(x, y + poleLen);
    g.stroke();
    g.fillStyle = '#e3bd63';
    g.beginPath();
    g.arc(x, y - 2, large ? 3.1 : 2.3, 0, Math.PI * 2);
    g.fill();
    const len = large ? 31 : 21;
    const h = large ? 17 : 12;
    const segs = 4;
    g.beginPath();
    g.moveTo(x + 1, y + 1.5);
    for (let i = 1; i <= segs; i++) {
      const px = x + 1 + (len * i) / segs;
      const py = y + 1.5 + Math.sin(t * 5.2 + phase + i * 1.25) * (1.9 * (i / segs));
      g.lineTo(px, py);
    }
    for (let i = segs; i >= 0; i--) {
      const px = x + 1 + (len * i) / segs;
      const py = y + 1.5 + h + Math.sin(t * 5.2 + phase + i * 1.25 + 0.9) * (2.3 * (i / segs));
      g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = teamCol;
    g.fill();
    g.strokeStyle = rgbaHex(dark, 0.85);
    g.lineWidth = 1.2;
    g.stroke();
    // trim
    g.strokeStyle = 'rgba(255,228,160,.82)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x + 2, y + h * 0.55 + 1.5);
    g.lineTo(x + len * 0.92, y + h * 0.55 + 1.5 + Math.sin(t * 5.2 + phase + segs * 1.25 + 0.4) * 1.2);
    g.stroke();
    g.strokeStyle = rgbaHex(light, 0.55);
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(x + 2, y + 3.4);
    g.quadraticCurveTo(x + len * 0.5, y + 2.2 + Math.sin(t * 5.2 + phase + 2) * 1.5, x + len * 0.86, y + 3.6);
    g.stroke();
  }

  private drawSails(g: CanvasRenderingContext2D, x: number, y: number, t: number): void {
    g.save();
    g.translate(x, y);
    // soft shadow behind sails
    g.save();
    g.rotate(t * 0.72 + 0.3);
    g.strokeStyle = 'rgba(10,10,8,.18)';
    g.lineWidth = 5;
    for (let k = 0; k < 4; k++) {
      g.rotate(Math.PI / 2);
      g.beginPath();
      g.moveTo(6, 0);
      g.lineTo(43, 0);
      g.stroke();
    }
    g.restore();
    g.rotate(t * 0.72 + 0.3);
    for (let k = 0; k < 4; k++) {
      g.save();
      g.rotate((k * Math.PI) / 2);
      // spar
      g.strokeStyle = '#4d3420';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(4, 0);
      g.lineTo(44, 0);
      g.stroke();
      g.strokeStyle = '#8a6339';
      g.lineWidth = 1.0;
      g.beginPath();
      g.moveTo(5, -0.8);
      g.lineTo(43, -0.8);
      g.stroke();
      // sail cloth
      const gr = g.createLinearGradient(11, -7, 40, 7);
      gr.addColorStop(0, '#f6ecd4');
      gr.addColorStop(0.55, '#e6d4ad');
      gr.addColorStop(1, '#b79869');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(12, -3.6);
      g.lineTo(41, -7.2);
      g.lineTo(41, 7.2);
      g.lineTo(12, 3.6);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(72,48,22,.72)';
      g.lineWidth = 1.1;
      g.stroke();
      // wooden slats
      g.strokeStyle = 'rgba(94,66,36,.7)';
      g.lineWidth = 1.4;
      for (const sx of [19, 26, 33]) {
        g.beginPath();
        g.moveTo(sx, -4.2);
        g.lineTo(sx, 4.4);
        g.stroke();
      }
      g.restore();
    }
    g.fillStyle = '#3d2a1a';
    g.beginPath();
    g.arc(0, 0, 6.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#d8b25b';
    g.beginPath();
    g.arc(-0.8, -0.8, 3.3, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  private drawUnit(game: Game, it: DrawItem, t: number, selected: Set<number>): void {
    const g = this.ctx;
    const u = game.units.get(it.id);
    if (!u) return;
    const sprites = this.bank.getUnit(u.type, u.team);
    let frame = 0;
    let bob = 0;
    if (u.attackAnim > 0) {
      // Impact lands at the start of the swing (strike pose), then the tool lifts back for the next blow.
      const dur = u.attackAnimMax > 0.05 ? u.attackAnimMax : 0.34;
      const elapsed = dur - u.attackAnim;
      frame = elapsed < dur * 0.44 ? 3 : 2;
    } else if (u.moving) {
      frame = ((u.walkTime * 3.1) | 0) & 1;
      bob = Math.abs(Math.sin(u.walkTime * 7.6)) * 1.5;
    }
    const s = sprites[unitSpriteIndex(u.dir, frame)];
    if (bob > 0.03) {
      const tilt = Math.sin(u.walkTime * 7.6) * (u.def.mounted ? 0.012 : 0.026);
      g.save();
      g.translate(it.wx, it.wy - bob);
      g.rotate(tilt);
      g.drawImage(s.canvas, -s.ax, -s.ay, s.w, s.h);
      g.restore();
    } else {
      g.drawImage(s.canvas, it.wx - s.ax, it.wy - s.ay, s.w, s.h);
    }

    // carried resource bundle (bounces along while walking)
    if (u.carry > 0.4 && u.carryType) {
      const ox = it.wx + (u.def.mounted ? 15 : 11);
      const oy = it.wy - (u.def.mounted ? 70 : 52) - bob;
      this.drawCarryIcon(g, ox, oy, u.carryType);
    }
    // idle villager marker
    if (u.team === 0 && u.type === 'villager' && u.order.type === 'idle') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.3 + u.id);
      const my = it.wy - 64 - pulse * 3;
      g.save();
      g.translate(it.wx, my);
      g.fillStyle = 'rgba(10,10,8,.55)';
      g.beginPath();
      g.ellipse(0, 2.2, 5.2, 6.0, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffd978';
      g.beginPath();
      g.moveTo(0, -5.4);
      g.lineTo(4.4, 0);
      g.lineTo(0, 5.4);
      g.lineTo(-4.4, 0);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(70,44,10,.7)';
      g.lineWidth = 1.1;
      g.stroke();
      g.restore();
    }
    void selected;
  }

  private drawCarryIcon(g: CanvasRenderingContext2D, x: number, y: number, kind: 'food' | 'wood' | 'gold' | 'stone'): void {
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(10,10,8,.35)';
    g.beginPath();
    g.ellipse(1, 1.5, 7.2, 7.2, 0, 0, Math.PI * 2);
    g.fill();
    if (kind === 'food') {
      g.fillStyle = '#e2c891';
      g.beginPath();
      g.ellipse(0, 0.5, 5.8, 6.5, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(70,50,24,.7)';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#b89660';
      g.beginPath();
      g.ellipse(0, -5.4, 2.4, 1.5, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(110,80,40,.6)';
      g.beginPath();
      g.moveTo(-3.4, -2.2);
      g.lineTo(3.4, -2.2);
      g.stroke();
    } else if (kind === 'wood') {
      g.save();
      g.rotate(-0.35);
      g.fillStyle = '#8a5f36';
      g.beginPath();
      g.ellipse(-1.5, -1.2, 6.2, 3.2, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#a87845';
      g.beginPath();
      g.ellipse(1.4, 1.8, 6.2, 3.2, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(40,24,12,.7)';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#e0bd86';
      g.beginPath();
      g.ellipse(6.4, 2.6, 1.7, 2.6, 0.2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    } else if (kind === 'gold') {
      g.fillStyle = '#f2c94c';
      g.beginPath();
      g.arc(-2.5, 1, 4.0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(92,54,10,.75)';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#ffe37e';
      g.beginPath();
      g.arc(2.4, -2.2, 3.7, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = 'rgba(255,250,220,.8)';
      g.beginPath();
      g.arc(1.3, -3.2, 1.1, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = '#aeb8c1';
      g.beginPath();
      g.moveTo(-5.4, 2.2);
      g.lineTo(-3, -4);
      g.lineTo(2.6, -5);
      g.lineTo(5.6, 0);
      g.lineTo(3, 4.6);
      g.lineTo(-2.4, 4.8);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(36,42,48,.75)';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,.4)';
      g.beginPath();
      g.moveTo(-3, -4);
      g.lineTo(2.6, -5);
      g.lineTo(0.4, -1.4);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  private drawParticle(g: CanvasRenderingContext2D, p: Particle): void {
    const a = p.alpha * clamp(p.life / (p.maxLife * 0.55), 0, 1);
    if (a <= 0.01) return;
    g.globalAlpha = a;
    const x = p.x;
    const y = p.y - p.z;
    if (p.kind === 'smoke') {
      const lifeFrac = 1 - p.life / p.maxLife;
      const r = p.size * (0.7 + lifeFrac * 1.3);
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, rgbaHex(p.color, 0.9));
      grad.addColorStop(0.6, rgbaHex(p.color, 0.5));
      grad.addColorStop(1, rgbaHex(p.color, 0));
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    } else if (p.kind === 'spark') {
      g.strokeStyle = p.color;
      g.lineWidth = p.size * 0.85;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - p.vx * 0.035, y - p.vy * 0.035 + p.vz * 0.02);
      g.stroke();
    } else if (p.kind === 'debris' || p.kind === 'leaf') {
      g.fillStyle = p.color;
      g.save();
      g.translate(x, y);
      g.rotate(p.life * 5.5 + p.x * 0.05);
      g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.8);
      g.restore();
    } else {
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(x, y, p.size * (0.6 + 0.4 * (p.life / p.maxLife)), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  private drawBars(game: Game, selected: Set<number>): void {
    const g = this.ctx;
    const zoom = this.zoom;
    for (const u of game.units.values()) {
      if (!u.alive) continue;
      if (u.team === 1 && !game.canTeamSee(0, u.x, u.y)) continue;
      const isSel = selected.has(u.id);
      if (u.hp >= u.maxHp && !isSel) continue;
      const wx = isoX(u.x, u.y);
      const wy = isoY(u.x, u.y) - (u.def.mounted ? 78 : 58);
      const sp = this.worldToScreen(wx, wy);
      const w = (u.def.mounted ? 32 : 27) * clamp(zoom, 0.85, 1.15);
      const h = 4;
      const x = Math.round(sp.x - w / 2);
      const y = Math.round(sp.y - h / 2);
      g.fillStyle = 'rgba(8,10,10,.8)';
      this.rr(g, x - 1, y - 1, w + 2, h + 2, 2.5);
      g.fill();
      const frac = clamp(u.hp / u.maxHp, 0, 1);
      g.fillStyle = this.hpColor(u.team, frac);
      this.rr(g, x, y, Math.max(1.5, w * frac), h, 1.6);
      g.fill();
      if (isSel) {
        g.strokeStyle = 'rgba(255,235,180,.85)';
        g.lineWidth = 1;
        this.rr(g, x - 1.6, y - 1.6, w + 3.2, h + 3.2, 3);
        g.stroke();
      }
    }
    for (const b of game.buildings.values()) {
      if (!b.alive) continue;
      const isSel = selected.has(b.id);
      if (b.team === 1 && !isSel) {
        if (!game.canPlayerSeeBuilding(b)) continue;
        if (b.constructed && b.hp >= b.maxHp && game.time - b.lastDamagedAt > 3.0) continue;
      }
      const art = this.bank.getBuilding(b.type, b.team, this.buildingVariant(game, b));
      const wx = isoX(b.x, b.y);
      let wy = isoY(b.x, b.y) + art.extras.barY;
      if (!b.constructed && b.type !== 'farm') {
        // Keep the construction bar just above the rising structure.
        const reveal = 0.16 + 0.84 * clamp(b.buildProgress / b.def.buildTime, 0, 1);
        wy = isoY(b.x, b.y) + 34 - (34 - art.extras.topY) * reveal - 13;
      }
      const sp = this.worldToScreen(wx, wy);
      if (!b.constructed) {
        const w = 48;
        const h = 5;
        const x = Math.round(sp.x - w / 2);
        const y = Math.round(sp.y - h / 2);
        g.fillStyle = 'rgba(8,10,10,.8)';
        this.rr(g, x - 1.2, y - 1.2, w + 2.4, h + 2.4, 2.8);
        g.fill();
        const frac = clamp(b.buildProgress / b.def.buildTime, 0, 1);
        g.fillStyle = '#e7bd68';
        this.rr(g, x, y, Math.max(1.5, w * frac), h, 1.8);
        g.fill();
        if (isSel) {
          g.strokeStyle = 'rgba(255,235,180,.85)';
          g.lineWidth = 1;
          this.rr(g, x - 1.8, y - 1.8, w + 3.6, h + 3.6, 3.2);
          g.stroke();
        }
        continue;
      }
      if (b.hp >= b.maxHp && !isSel) continue;
      const w = b.size >= 4 ? 80 : b.size >= 3 ? 58 : 38;
      const h = 5;
      const x = Math.round(sp.x - w / 2);
      const y = Math.round(sp.y - h / 2);
      g.fillStyle = 'rgba(8,10,10,.82)';
      this.rr(g, x - 1.2, y - 1.2, w + 2.4, h + 2.4, 2.8);
      g.fill();
      const frac = clamp(b.hp / b.maxHp, 0, 1);
      g.fillStyle = this.hpColor(b.team, frac);
      this.rr(g, x, y, Math.max(1.5, w * frac), h, 1.8);
      g.fill();
      if (isSel) {
        g.strokeStyle = 'rgba(255,235,180,.85)';
        g.lineWidth = 1;
        this.rr(g, x - 1.8, y - 1.8, w + 3.6, h + 3.6, 3.2);
        g.stroke();
      }
    }
  }

  private hpColor(team: 0 | 1, frac: number): string {
    if (team === 1) return frac > 0.35 ? '#ff6457' : '#ff8a70';
    if (frac > 0.55) return '#6fdc72';
    if (frac > 0.28) return '#f0cf5d';
    return '#f07a5c';
  }
  private rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rad = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rad, y);
    g.lineTo(x + w - rad, y);
    g.quadraticCurveTo(x + w, y, x + w, y + rad);
    g.lineTo(x + w, y + h - rad);
    g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    g.lineTo(x + rad, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - rad);
    g.lineTo(x, y + rad);
    g.quadraticCurveTo(x, y, x + rad, y);
    g.closePath();
  }
}

function rgbaHex(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const gg = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${gg},${b},${a})`;
}
