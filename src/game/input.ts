import {
  BUILDING_DEFS,
  N,
  clamp,
  isoX,
  isoY,
  type BuildingType,
  type Pt,
} from './config';
import type { Building, Game, ResourceNode, Unit } from './game';
import type { Renderer } from './renderer';

export interface InputDeps {
  renderer: Renderer;
  isActive(): boolean;
  openPause(): void;
  selectTC(): void;
  cycleIdle(): void;
  triggerHotkey(key: string): boolean;
  playSound(name: string): void;
  onModesChanged?: () => void;
}

function bresenham8(x0: number, y0: number, x1: number, y1: number): Pt[] {
  const pts: Pt[] = [{ x: x0, y: y0 }];
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  let guard = 0;
  while ((x !== x1 || y !== y1) && guard++ < 400) {
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
    pts.push({ x, y });
  }
  return pts;
}

/** Orthogonally connected line (stair-stepped) so wall segments seal without gaps. */
function gridLineCells(x0: number, y0: number, x1: number, y1: number): Pt[] {
  const pts = bresenham8(x0, y0, x1, y1);
  const out: Pt[] = [pts[0]];
  const horizFirst = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  for (let i = 1; i < pts.length; i++) {
    const prev = out[out.length - 1];
    const cur = pts[i];
    if (prev.x !== cur.x && prev.y !== cur.y) {
      out.push(horizFirst ? { x: cur.x, y: prev.y } : { x: prev.x, y: cur.y });
    }
    const last = out[out.length - 1];
    if (last.x !== cur.x || last.y !== cur.y) out.push(cur);
  }
  return out;
}

export class InputController {
  canvas: HTMLCanvasElement;
  deps: InputDeps;
  renderer: Renderer;
  game: Game | null = null;
  keys = new Set<string>();
  mouseX = 0;
  mouseY = 0;
  private panning = false;
  private panLastX = 0;
  private panLastY = 0;
  private down: { x: number; y: number } | null = null;
  private dragging = false;
  private wallDrag: { startX: number; startY: number; cells: { x: number; y: number; valid: boolean }[] } | null = null;
  private marquee: HTMLElement;
  private groups = new Map<string, number[]>();
  private lastGroupKey = '';
  private lastGroupTime = 0;
  private lastClick = { time: 0, id: -1 };
  private cursor = '';
  private placementTimer = 0;

  // --- Touch controls ---
  private boxArmedFlag = false;
  private commandArmedFlag = false;
  private lastPointerTouch = false;
  private touchPts = new Map<
    number,
    { id: number; x: number; y: number; sx: number; sy: number; st: number; moved: boolean; mode: 'pending' | 'pan' | 'multi' | 'wall' | 'box' }
  >();
  private touchMulti: {
    t0: number;
    startX: number;
    startY: number;
    lastMidX: number;
    lastMidY: number;
    lastDist: number;
    tap: boolean;
    moved: boolean;
  } | null = null;

  constructor(canvas: HTMLCanvasElement, deps: InputDeps) {
    this.canvas = canvas;
    this.deps = deps;
    this.renderer = deps.renderer;
    this.marquee = document.getElementById('marquee')!;
    this.mouseX = window.innerWidth * 0.5;
    this.mouseY = window.innerHeight * 0.52;
    this.bind();
  }

  attach(game: Game): void {
    this.game = game;
    this.keys.clear();
    this.down = null;
    this.dragging = false;
    this.panning = false;
    this.wallDrag = null;
    this.boxArmedFlag = false;
    this.commandArmedFlag = false;
    this.touchPts.clear();
    this.touchMulti = null;
    this.groups.clear();
    this.lastGroupKey = '';
    this.hideMarquee();
    this.syncCursor();
  }

  get boxArmed(): boolean {
    return this.boxArmedFlag;
  }
  get commandArmed(): boolean {
    return this.commandArmedFlag;
  }

  /** Touch quick-bar: toggle drag-to-box-selection mode. */
  toggleBoxSelect(): boolean {
    const g = this.game;
    if (!g) return false;
    this.commandArmedFlag = false;
    if (g.placing || g.attackMoveMode) {
      g.placing = null;
      g.attackMoveMode = false;
    }
    this.wallDrag = null;
    this.boxArmedFlag = !this.boxArmedFlag;
    this.syncCursor();
    this.deps.onModesChanged?.();
    return this.boxArmedFlag;
  }

  /** Touch quick-bar: arm a tap-to-command mode (move / gather / attack / set rally). */
  toggleCommandSelect(): boolean {
    const g = this.game;
    if (!g) return false;
    this.boxArmedFlag = false;
    if (g.placing || g.attackMoveMode) {
      g.placing = null;
      g.attackMoveMode = false;
    }
    this.wallDrag = null;
    this.commandArmedFlag = !this.commandArmedFlag;
    this.syncCursor();
    this.deps.onModesChanged?.();
    return this.commandArmedFlag;
  }

  cancelModes(): void {
    const g = this.game;
    if (g) {
      g.placing = null;
      g.attackMoveMode = false;
    }
    this.wallDrag = null;
    this.boxArmedFlag = false;
    this.commandArmedFlag = false;
    this.hideMarquee();
    this.syncCursor();
    this.deps.onModesChanged?.();
  }

  // ---------------------------------------------------------------------------
  //  Event wiring
  // ---------------------------------------------------------------------------
  private bind(): void {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    c.addEventListener('pointerdown', (ev) => {
      this.lastPointerTouch = ev.pointerType === 'touch';
      if (ev.pointerType === 'touch') {
        this.onTouchDown(ev);
        return;
      }
      const g = this.game;
      if (!g || !this.deps.isActive()) return;
      this.mouseX = ev.clientX;
      this.mouseY = ev.clientY;
      if (ev.button === 1) {
        ev.preventDefault();
        this.panning = true;
        this.panLastX = ev.clientX;
        this.panLastY = ev.clientY;
        try {
          c.setPointerCapture(ev.pointerId);
        } catch {
          /* ignore */
        }
        this.syncCursor();
        return;
      }
      if (ev.button === 2) {
        ev.preventDefault();
        this.handleCommandAt(ev.clientX, ev.clientY);
        return;
      }
      if (ev.button !== 0) return;
      if (g.placing) {
        if (g.placing.type === 'wall') {
          const tile = this.renderer.screenToTile(ev.clientX, ev.clientY);
          const sx = clamp(Math.floor(tile.x), 0, N - 1);
          const sy = clamp(Math.floor(tile.y), 0, N - 1);
          this.wallDrag = { startX: sx, startY: sy, cells: [] };
          try {
            c.setPointerCapture(ev.pointerId);
          } catch {
            /* ignore */
          }
          this.updateWallDrag(ev.clientX, ev.clientY);
          return;
        }
        this.updatePlacementAt(ev.clientX, ev.clientY);
        const pl = g.placing;
        if (pl) {
          const builders = g.selectedUnits.filter((u) => u.team === 0 && u.type === 'villager').map((u) => u.id);
          const built = g.playerPlace(pl.type, pl.sx, pl.sy, builders);
          if (built) {
            if (!ev.shiftKey) {
              g.placing = null;
              this.syncCursor();
            } else {
              this.updatePlacementAt(ev.clientX, ev.clientY);
            }
          }
        }
        return;
      }
      if (g.attackMoveMode) {
        const enemy = this.pickEnemyAt(ev.clientX, ev.clientY);
        if (enemy) g.issueAttackPlayer(enemy.id);
        else {
          const tile = this.renderer.screenToTile(ev.clientX, ev.clientY);
          g.issueAttackMovePlayer(tile.x, tile.y);
        }
        g.attackMoveMode = false;
        this.syncCursor();
        return;
      }
      this.down = { x: ev.clientX, y: ev.clientY };
      this.dragging = false;
      try {
        c.setPointerCapture(ev.pointerId);
      } catch {
        /* ignore */
      }
    });

    c.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'touch') {
        this.onTouchMove(ev);
        return;
      }
      this.mouseX = ev.clientX;
      this.mouseY = ev.clientY;
      const g = this.game;
      if (!g) return;
      if (this.wallDrag) {
        this.updateWallDrag(ev.clientX, ev.clientY);
        return;
      }
      if (this.panning) {
        const dx = ev.clientX - this.panLastX;
        const dy = ev.clientY - this.panLastY;
        this.panLastX = ev.clientX;
        this.panLastY = ev.clientY;
        this.renderer.panByScreen(dx, dy);
        return;
      }
      if (g.placing) {
        this.updatePlacementAt(ev.clientX, ev.clientY);
        return;
      }
      if (this.down) {
        const dx = ev.clientX - this.down.x;
        const dy = ev.clientY - this.down.y;
        if (!this.dragging && Math.hypot(dx, dy) > 6) this.dragging = true;
        if (this.dragging) {
          const left = Math.min(this.down.x, ev.clientX);
          const top = Math.min(this.down.y, ev.clientY);
          this.marquee.style.left = `${left}px`;
          this.marquee.style.top = `${top}px`;
          this.marquee.style.width = `${Math.abs(dx)}px`;
          this.marquee.style.height = `${Math.abs(dy)}px`;
          this.marquee.classList.remove('hidden');
        }
      }
    });

    const endPointer = (ev: PointerEvent): void => {
      if (ev.pointerType === 'touch') {
        this.onTouchUp(ev, false);
        return;
      }
      const g = this.game;
      if (ev.button === 1 || this.panning) {
        this.panning = false;
        this.syncCursor();
        return;
      }
      if (ev.button === 0 && this.wallDrag) {
        this.finishWallDrag(ev.clientX, ev.clientY, ev.shiftKey, ev.pointerId);
        return;
      }
      if (ev.button !== 0 || !this.down) return;
      try {
        c.releasePointerCapture(ev.pointerId);
      } catch {
        /* ignore */
      }
      const start = this.down;
      const wasDrag = this.dragging;
      this.down = null;
      this.dragging = false;
      this.hideMarquee();
      if (!g || !this.deps.isActive()) return;
      if (wasDrag) this.boxSelect(start.x, start.y, ev.clientX, ev.clientY, ev.shiftKey);
      else this.clickSelect(ev.clientX, ev.clientY, ev.shiftKey);
    };
    c.addEventListener('pointerup', endPointer);
    c.addEventListener('pointercancel', (ev) => {
      if (ev.pointerType === 'touch') {
        this.onTouchUp(ev, true);
        return;
      }
      this.down = null;
      this.dragging = false;
      this.panning = false;
      if (this.wallDrag) {
        this.wallDrag = null;
        if (this.game?.placing) this.game.placing = null;
      }
      this.hideMarquee();
      this.syncCursor();
    });

    c.addEventListener(
      'wheel',
      (ev) => {
        if (!this.game || !this.deps.isActive()) return;
        ev.preventDefault();
        const factor = Math.exp(-ev.deltaY * 0.0014);
        this.renderer.zoomAt(ev.clientX, ev.clientY, factor);
      },
      { passive: false },
    );

    window.addEventListener('keydown', (ev) => this.onKeyDown(ev));
    window.addEventListener('keyup', (ev) => this.onKeyUp(ev));
    window.addEventListener('blur', () => this.keys.clear());
  }

  private hideMarquee(): void {
    this.marquee.classList.add('hidden');
  }

  // ---------------------------------------------------------------------------
  //  Keyboard
  // ---------------------------------------------------------------------------
  private onKeyDown(ev: KeyboardEvent): void {
    const g = this.game;
    if (!g || !this.deps.isActive()) return;
    const target = ev.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    const key = ev.key;
    const mod = ev.ctrlKey || ev.metaKey;
    if (mod) {
      if (/^[1-9]$/.test(key)) {
        ev.preventDefault();
        if (!ev.repeat) this.assignGroup(key);
      }
      return;
    }
    if (ev.altKey) return;
    if (key.startsWith('Arrow')) {
      this.keys.add(key);
      ev.preventDefault();
      return;
    }
    if (ev.repeat) return;
    if (/^[1-9]$/.test(key)) {
      ev.preventDefault();
      this.recallGroup(key);
      return;
    }
    const k = key.length === 1 ? key.toLowerCase() : key;
    if (k === 'Escape') {
      ev.preventDefault();
      if (g.placing) {
        g.placing = null;
        this.wallDrag = null;
        this.syncCursor();
        this.deps.playSound('click');
      } else if (g.attackMoveMode) {
        g.attackMoveMode = false;
        this.syncCursor();
      } else if (g.selectedIds.length) {
        g.clearSelection();
        this.deps.playSound('click');
      } else {
        this.deps.openPause();
      }
      return;
    }
    if (k === 'h') {
      ev.preventDefault();
      this.deps.selectTC();
      return;
    }
    if (k === '.' || k === '`') {
      ev.preventDefault();
      this.deps.cycleIdle();
      return;
    }
    if (key === ' ') {
      ev.preventDefault();
      this.centerSelection();
      return;
    }
    if (this.deps.triggerHotkey(key)) {
      ev.preventDefault();
    }
  }

  private onKeyUp(ev: KeyboardEvent): void {
    if (ev.key.startsWith('Arrow')) this.keys.delete(ev.key);
  }

  private centerSelection(): void {
    const g = this.game;
    if (!g) return;
    const ents = [
      ...g.selectedUnits.filter((u) => u.team === 0),
      ...g.selectedBuildings.filter((b) => b.team === 0),
    ];
    if (!ents.length) return;
    let x = 0;
    let y = 0;
    for (const e of ents) {
      x += e.x;
      y += e.y;
    }
    this.renderer.centerOnTile(x / ents.length, y / ents.length);
    this.deps.playSound('ack');
  }

  private assignGroup(key: string): void {
    const g = this.game;
    if (!g) return;
    const ids = g.selectedUnits.filter((u) => u.team === 0).map((u) => u.id);
    if (!ids.length) return;
    this.groups.set(key, ids);
    this.deps.playSound('ack');
  }

  private recallGroup(key: string): void {
    const g = this.game;
    if (!g) return;
    const ids = (this.groups.get(key) ?? []).filter((id) => {
      const u = g.units.get(id);
      return !!u && u.alive && u.team === 0;
    });
    if (!ids.length) return;
    g.setSelection(ids);
    this.deps.playSound('select');
    const now = performance.now();
    if (this.lastGroupKey === key && now - this.lastGroupTime < 380) {
      let x = 0;
      let y = 0;
      let n = 0;
      for (const id of ids) {
        const u = g.units.get(id);
        if (u) {
          x += u.x;
          y += u.y;
          n++;
        }
      }
      if (n) this.renderer.centerOnTile(x / n, y / n);
    }
    this.lastGroupKey = key;
    this.lastGroupTime = now;
  }

  // ---------------------------------------------------------------------------
  //  Per-frame update
  // ---------------------------------------------------------------------------
  update(dt: number): void {
    const g = this.game;
    if (!g) return;
    let mx = 0;
    let my = 0;
    if (this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('ArrowDown')) my += 1;
    if (mx || my) {
      const len = Math.hypot(mx, my) || 1;
      const speed = 760;
      this.renderer.panByScreen((-mx / len) * speed * dt, (-my / len) * speed * dt);
    }
    if (g.placing && !this.wallDrag) {
      this.placementTimer -= dt;
      if (this.placementTimer <= 0) {
        this.placementTimer = 0.18;
        this.updatePlacementAt(this.mouseX, this.mouseY);
      }
    }
    this.syncCursor();
  }

  syncCursor(): void {
    const g = this.game;
    let desired = 'default';
    if (g && (g.placing || g.attackMoveMode)) desired = 'crosshair';
    else if (this.panning) desired = 'grabbing';
    if (desired !== this.cursor) {
      this.cursor = desired;
      this.canvas.style.cursor = desired;
    }
  }

  // ---------------------------------------------------------------------------
  //  Placement
  // ---------------------------------------------------------------------------
  beginPlacement(type: BuildingType): void {
    const g = this.game;
    if (!g) return;
    g.attackMoveMode = false;
    this.wallDrag = null;
    this.boxArmedFlag = false;
    this.commandArmedFlag = false;
    if (this.lastPointerTouch || (this.mouseX === 0 && this.mouseY === 0)) {
      // Start the ghost near the middle of the view instead of wherever the last tap landed.
      this.mouseX = this.renderer.cw / 2;
      this.mouseY = this.renderer.ch * 0.42;
    }
    this.updatePlacementAt(this.mouseX, this.mouseY, type);
    this.syncCursor();
    this.deps.onModesChanged?.();
  }

  updatePlacementAt(sx: number, sy: number, typeOverride?: BuildingType): void {
    const g = this.game;
    if (!g) return;
    const type = typeOverride ?? g.placing?.type;
    if (!type) return;
    const tile = this.renderer.screenToTile(sx, sy);
    const size = BUILDING_DEFS[type].size;
    const px = size === 1 ? Math.floor(tile.x) : Math.round(tile.x - size / 2);
    const py = size === 1 ? Math.floor(tile.y) : Math.round(tile.y - size / 2);
    const valid = g.canPlace(type, 0, px, py, true, true);
    if (type === 'wall') {
      g.placing = { type, sx: px, sy: py, valid, cells: [{ x: px, y: py, valid }] };
    } else {
      g.placing = { type, sx: px, sy: py, valid };
    }
  }

  /** Builds the contiguous wall preview from the drag start to the cursor, respecting geometry and stone budget. */
  private updateWallDrag(clientX: number, clientY: number): void {
    const g = this.game;
    const drag = this.wallDrag;
    if (!g || !drag) return;
    const tile = this.renderer.screenToTile(clientX, clientY);
    const tx = clamp(Math.floor(tile.x), 0, N - 1);
    const ty = clamp(Math.floor(tile.y), 0, N - 1);
    const raw = gridLineCells(drag.startX, drag.startY, tx, ty);
    const stoneCost = BUILDING_DEFS.wall.cost.stone;
    let stoneLeft = g.teams[0].resources.stone;
    let stopped = false;
    const cells: { x: number; y: number; valid: boolean }[] = [];
    for (const c of raw) {
      let valid = false;
      if (!stopped) {
        const geom = g.canPlace('wall', 0, c.x, c.y, true, true);
        if (geom && stoneLeft + 1e-9 >= stoneCost) {
          valid = true;
          stoneLeft -= stoneCost;
        }
      }
      cells.push({ x: c.x, y: c.y, valid });
      if (!valid) stopped = true;
    }
    drag.cells = cells;
    const first = cells[0];
    g.placing = { type: 'wall', sx: first.x, sy: first.y, valid: first.valid, cells };
  }

  private finishWallDrag(clientX: number, clientY: number, keepPlacing: boolean, pointerId?: number): void {
    const g = this.game;
    const drag = this.wallDrag;
    if (!drag) return;
    if (pointerId !== undefined) {
      try {
        this.canvas.releasePointerCapture(pointerId);
      } catch {
        /* ignore */
      }
    }
    // Refresh with the final pointer position before clearing the drag state.
    this.updateWallDrag(clientX, clientY);
    const cells = drag.cells;
    this.wallDrag = null;
    if (!g || !this.deps.isActive()) {
      if (g) g.placing = null;
      return;
    }
    let placed = 0;
    for (const c of cells) {
      if (!c.valid) break;
      const b = g.playerPlace('wall', c.x, c.y, []);
      if (!b) break;
      placed++;
    }
    if (placed > 0) {
      const canContinue = keepPlacing && g.teams[0].resources.stone + 1e-9 >= BUILDING_DEFS.wall.cost.stone;
      if (canContinue) this.updatePlacementAt(clientX, clientY, 'wall');
      else g.placing = null;
    } else {
      g.toast('Cannot build there', 'warn');
      this.deps.playSound('error');
      this.updatePlacementAt(clientX, clientY, 'wall');
    }
    this.syncCursor();
  }

  // ---------------------------------------------------------------------------
  //  Touch gestures
  // ---------------------------------------------------------------------------
  private onTouchDown(ev: PointerEvent): void {
    const g = this.game;
    if (!g || !this.deps.isActive()) return;
    ev.preventDefault();
    this.mouseX = ev.clientX;
    this.mouseY = ev.clientY;
    const now = performance.now();
    const base = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, st: now, moved: false };
    try {
      this.canvas.setPointerCapture(ev.pointerId);
    } catch {
      /* ignore */
    }
    if (this.touchPts.size === 0) {
      if (g.placing && g.placing.type === 'wall') {
        const tile = this.renderer.screenToTile(ev.clientX, ev.clientY);
        const sx = clamp(Math.floor(tile.x), 0, N - 1);
        const sy = clamp(Math.floor(tile.y), 0, N - 1);
        this.wallDrag = { startX: sx, startY: sy, cells: [] };
        this.touchPts.set(ev.pointerId, { ...base, mode: 'wall' });
        this.updateWallDrag(ev.clientX, ev.clientY);
        return;
      }
      this.touchPts.set(ev.pointerId, { ...base, mode: 'pending' });
      return;
    }
    if (this.touchPts.size === 1) {
      const first = [...this.touchPts.values()][0];
      const firstMode = first.mode;
      const wasQuick = !first.moved && (now - first.st) < 300 && firstMode === 'pending';
      // A second finger cancels a pending wall stroke or marquee and begins a pan/pinch gesture.
      if (this.wallDrag) {
        this.wallDrag = null;
        this.updatePlacementAt(first.x, first.y);
      }
      this.hideMarquee();
      first.mode = 'multi';
      this.touchPts.set(ev.pointerId, { ...base, mode: 'multi' });
      const dist = Math.hypot(first.x - ev.clientX, first.y - ev.clientY) || 1;
      const midX = (first.x + ev.clientX) / 2;
      const midY = (first.y + ev.clientY) / 2;
      this.touchMulti = { t0: now, startX: midX, startY: midY, lastMidX: midX, lastMidY: midY, lastDist: dist, tap: wasQuick, moved: false };
      return;
    }
    // Third finger: disable tap/pinch semantics gracefully.
    if (this.touchMulti) this.touchMulti.tap = false;
    this.touchPts.set(ev.pointerId, { ...base, mode: 'multi' });
  }

  private onTouchMove(ev: PointerEvent): void {
    const g = this.game;
    if (!g) return;
    const rec = this.touchPts.get(ev.pointerId);
    if (!rec) return;
    ev.preventDefault();
    const prevX = rec.x;
    const prevY = rec.y;
    rec.x = ev.clientX;
    rec.y = ev.clientY;
    this.mouseX = rec.x;
    this.mouseY = rec.y;
    if (Math.hypot(rec.x - rec.sx, rec.y - rec.sy) > 8) rec.moved = true;

    if (this.touchPts.size >= 2) {
      const m = this.touchMulti;
      const multi = [...this.touchPts.values()].filter((p) => p.mode === 'multi');
      if (!m || multi.length < 2) return;
      const a = multi[0];
      const b = multi[1];
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const dxm = midX - m.lastMidX;
      const dym = midY - m.lastMidY;
      const ratio = dist / m.lastDist;
      if (Math.hypot(dxm, dym) > 1.2 || Math.abs(dist - m.lastDist) > 2.2) m.moved = true;
      if (Math.hypot(a.x - a.sx, a.y - a.sy) + Math.hypot(b.x - b.sx, b.y - b.sy) > 20) m.tap = false;
      if (Math.abs(dxm) > 0.01 || Math.abs(dym) > 0.01) this.renderer.panByScreen(dxm, dym);
      if (Math.abs(ratio - 1) > 0.004) this.renderer.zoomAt(midX, midY, clamp(ratio, 0.78, 1.28));
      m.lastMidX = midX;
      m.lastMidY = midY;
      m.lastDist = dist;
      return;
    }
    if (this.touchPts.size !== 1) return;
    if (rec.mode === 'wall' || this.wallDrag) {
      this.updateWallDrag(rec.x, rec.y);
      return;
    }
    if (rec.mode === 'pending') {
      if (!rec.moved) return;
      if (this.boxArmedFlag && !g.placing && !g.attackMoveMode && !this.commandArmedFlag) {
        rec.mode = 'box';
        this.showMarquee(rec.sx, rec.sy, rec.x, rec.y);
        return;
      }
      rec.mode = 'pan';
      this.renderer.panByScreen(rec.x - prevX, rec.y - prevY);
      return;
    }
    if (rec.mode === 'box') {
      this.showMarquee(rec.sx, rec.sy, rec.x, rec.y);
      return;
    }
    if (rec.mode === 'pan') {
      if (this.touchMulti) this.touchMulti.moved = true;
      this.renderer.panByScreen(rec.x - prevX, rec.y - prevY);
    }
  }

  private onTouchUp(ev: PointerEvent, cancelled: boolean): void {
    const g = this.game;
    const rec = this.touchPts.get(ev.pointerId);
    if (!rec) return;
    const now = performance.now();
    if (!cancelled) {
      rec.x = ev.clientX;
      rec.y = ev.clientY;
    }
    this.touchPts.delete(ev.pointerId);
    try {
      this.canvas.releasePointerCapture(ev.pointerId);
    } catch {
      /* ignore */
    }

    if (this.touchMulti) {
      // A two-finger gesture is active (or its fingers are lifting one by one).
      if (cancelled) this.touchMulti.tap = false;
      if (this.touchPts.size === 0) {
        const m = this.touchMulti;
        this.touchMulti = null;
        if (!cancelled && m.tap && !m.moved && now - m.t0 < 700 && g && this.deps.isActive()) {
          this.commandArmedFlag = false;
          this.boxArmedFlag = false;
          this.handleCommandAt(m.startX, m.startY);
        }
        this.hideMarquee();
        this.deps.onModesChanged?.();
        return;
      }
      // One or more fingers remain after a pinch/pan: let them keep panning, never tap-command.
      for (const p of this.touchPts.values()) {
        p.mode = 'pan';
        p.moved = true;
      }
      this.hideMarquee();
      this.deps.onModesChanged?.();
      return;
    }

    if (this.touchPts.size === 0) {
      this.touchPts.clear();
      if (rec.mode === 'wall' || this.wallDrag) {
        if (cancelled) {
          this.wallDrag = null;
          if (g) this.updatePlacementAt(rec.sx, rec.sy);
        } else {
          this.finishWallDrag(rec.x, rec.y, false, ev.pointerId);
        }
        this.deps.onModesChanged?.();
        return;
      }
      if (rec.mode === 'box') {
        this.hideMarquee();
        if (!cancelled && g && this.deps.isActive()) {
          if (rec.moved) this.boxSelect(rec.sx, rec.sy, rec.x, rec.y, false);
          else this.clickSelect(rec.x, rec.y, false);
        }
        this.boxArmedFlag = false;
        this.deps.onModesChanged?.();
        return;
      }
      if (rec.mode === 'pan') return;
      if (cancelled || rec.moved || !g || !this.deps.isActive()) return;
      if (now - rec.st > 700) return;
      if (g.placing) {
        if (g.placing.type !== 'wall') {
          this.updatePlacementAt(rec.x, rec.y);
          const pl = g.placing;
          if (pl) {
            const builders = g.selectedUnits.filter((u) => u.team === 0 && u.type === 'villager').map((u) => u.id);
            const built = g.playerPlace(pl.type, pl.sx, pl.sy, builders);
            if (built) {
              g.placing = null;
              this.syncCursor();
            }
          }
        }
      } else if (g.attackMoveMode) {
        const enemy = this.pickEnemyAt(rec.x, rec.y);
        if (enemy) g.issueAttackPlayer(enemy.id);
        else {
          const tile = this.renderer.screenToTile(rec.x, rec.y);
          g.issueAttackMovePlayer(tile.x, tile.y);
        }
        g.attackMoveMode = false;
        this.syncCursor();
      } else if (this.commandArmedFlag) {
        this.commandArmedFlag = false;
        this.handleCommandAt(rec.x, rec.y);
      } else {
        this.clickSelect(rec.x, rec.y, false);
      }
      this.deps.onModesChanged?.();
      return;
    }
  }

  private showMarquee(x0: number, y0: number, x1: number, y1: number): void {
    const left = Math.min(x0, x1);
    const top = Math.min(y0, y1);
    this.marquee.style.left = `${left}px`;
    this.marquee.style.top = `${top}px`;
    this.marquee.style.width = `${Math.abs(x1 - x0)}px`;
    this.marquee.style.height = `${Math.abs(y1 - y0)}px`;
    this.marquee.classList.remove('hidden');
  }

  // ---------------------------------------------------------------------------
  //  Hit testing
  // ---------------------------------------------------------------------------
  private unitHit(u: Unit, sx: number, sy: number): number {
    const sp = this.renderer.worldToScreen(isoX(u.x, u.y), isoY(u.x, u.y));
    const k = this.renderer.zoom;
    const hw = (u.def.mounted ? 23 : 15) * k;
    const top = (u.def.mounted ? 76 : 54) * k;
    const bot = 10 * k;
    const dx = sx - sp.x;
    const dy = sy - sp.y;
    if (Math.abs(dx) > hw || dy > bot || dy < -top) return Infinity;
    const cx = sp.x;
    const cy = sp.y - top * 0.45;
    return Math.hypot(sx - cx, sy - cy);
  }

  private pickUnitAt(sx: number, sy: number): Unit | null {
    const g = this.game;
    if (!g) return null;
    let best: Unit | null = null;
    let bestD = Infinity;
    for (const u of g.units.values()) {
      if (!u.alive) continue;
      if (u.team === 1 && !g.canTeamSee(0, u.x, u.y)) continue;
      const d = this.unitHit(u, sx, sy);
      if (d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  private pickEnemyAt(sx: number, sy: number): Unit | Building | null {
    const g = this.game;
    if (!g) return null;
    let bestU: Unit | null = null;
    let bestD = Infinity;
    for (const u of g.units.values()) {
      if (!u.alive || u.team !== 1) continue;
      if (!g.canTeamSee(0, u.x, u.y)) continue;
      const d = this.unitHit(u, sx, sy);
      if (d < bestD) {
        bestD = d;
        bestU = u;
      }
    }
    if (bestU) return bestU;
    const b = this.buildingAt(sx, sy);
    if (b && b.team === 1) return b;
    return null;
  }

  private buildingAt(sx: number, sy: number): Building | null {
    const g = this.game;
    if (!g) return null;
    const tile = this.renderer.screenToTile(sx, sy);
    const k = this.renderer.zoom;
    let bestTile: Building | null = null;
    let bestTileDepth = -1;
    let bestBox: Building | null = null;
    let bestBoxDepth = -1;
    for (const b of g.buildings.values()) {
      if (!b.alive) continue;
      if (b.team === 1) {
        const cx = Math.floor(b.x);
        const cy = Math.floor(b.y);
        const seen = (cx >= 0 && cy >= 0 && cx < N && cy < N && g.explored[cy * N + cx]) || g.canPlayerSeeBuilding(b);
        if (!seen) continue;
      }
      const inTile = tile.x >= b.sx - 0.18 && tile.x <= b.sx + b.size + 0.18 && tile.y >= b.sy - 0.18 && tile.y <= b.sy + b.size + 0.18;
      const depth = b.x + b.y;
      if (inTile) {
        if (depth > bestTileDepth) {
          bestTileDepth = depth;
          bestTile = b;
        }
        continue;
      }
      const sp = this.renderer.worldToScreen(isoX(b.x, b.y), isoY(b.x, b.y));
      const art = this.renderer.bank.getBuilding(b.type, b.team, b.type === 'farm' ? 2 : 0);
      const halfX = (b.def.gate ? 46 : b.def.wall ? 36 : b.size * 30 + 6) * k;
      const topY = sp.y + (art.extras.topY + 10) * k;
      const botY = sp.y + (b.size * 16 + 6) * k;
      if (Math.abs(sx - sp.x) <= halfX && sy >= topY && sy <= botY) {
        if (depth > bestBoxDepth) {
          bestBoxDepth = depth;
          bestBox = b;
        }
      }
    }
    return bestTile ?? bestBox;
  }

  private nodeAt(sx: number, sy: number): ResourceNode | null {
    const g = this.game;
    if (!g) return null;
    const tile = this.renderer.screenToTile(sx, sy);
    const k = this.renderer.zoom;
    const cx = Math.floor(tile.x);
    const cy = Math.floor(tile.y);
    let tileNode: ResourceNode | null = null;
    for (const n of g.nodes.values()) {
      if (n.alive && n.cellX === cx && n.cellY === cy && g.explored[n.cellY * N + n.cellX]) {
        tileNode = n;
        break;
      }
    }
    if (tileNode) return tileNode;
    let best: ResourceNode | null = null;
    let bestD = Infinity;
    for (const n of g.nodes.values()) {
      if (!n.alive || !g.explored[n.cellY * N + n.cellX]) continue;
      const sp = this.renderer.worldToScreen(isoX(n.x, n.y), isoY(n.x, n.y));
      const dx = sx - sp.x;
      const dy = sy - sp.y;
      let hw: number;
      let top: number;
      if (n.kind === 'oak' || n.kind === 'pine') {
        hw = 27;
        top = -92;
      } else if (n.kind === 'berry') {
        hw = 20;
        top = -32;
      } else {
        hw = 25;
        top = -46;
      }
      if (Math.abs(dx) <= hw * k && dy >= top * k && dy <= 12 * k) {
        const d = Math.hypot(dx, dy - top * 0.5 * k);
        if (d < bestD) {
          bestD = d;
          best = n;
        }
      }
    }
    return best;
  }

  // ---------------------------------------------------------------------------
  //  Selection
  // ---------------------------------------------------------------------------
  private clickSelect(sx: number, sy: number, shift: boolean): void {
    const g = this.game;
    if (!g) return;
    const u = this.pickUnitAt(sx, sy);
    if (u) {
      const now = performance.now();
      const dbl = now - this.lastClick.time < 330 && this.lastClick.id === u.id;
      this.lastClick = { time: now, id: u.id };
      if (dbl && u.team === 0) {
        const ids: number[] = [];
        for (const o of g.units.values()) {
          if (!o.alive || o.team !== 0 || o.type !== u.type) continue;
          const sp = this.renderer.worldToScreen(isoX(o.x, o.y), isoY(o.x, o.y));
          if (sp.x >= -20 && sp.x <= this.renderer.cw + 20 && sp.y >= 40 && sp.y <= this.renderer.ch - 140) ids.push(o.id);
        }
        g.setSelection(ids.length ? ids : [u.id]);
        this.deps.playSound('select');
        return;
      }
      if (shift) {
        if (u.team === 0) {
          const cur = g.selectedIds.filter((id) => g.units.has(id));
          const idx = cur.indexOf(u.id);
          if (idx >= 0) cur.splice(idx, 1);
          else cur.push(u.id);
          g.setSelection(cur);
        } else {
          g.setSelection([u.id]);
        }
      } else {
        g.setSelection([u.id]);
      }
      this.deps.playSound('select');
      return;
    }
    const b = this.buildingAt(sx, sy);
    if (b) {
      if (shift) {
        const cur = g.selectedIds.slice();
        const idx = cur.indexOf(b.id);
        if (idx >= 0) cur.splice(idx, 1);
        else cur.push(b.id);
        g.setSelection(cur);
      } else {
        g.setSelection([b.id]);
      }
      this.deps.playSound('select');
      return;
    }
    this.lastClick = { time: 0, id: -1 };
    if (!shift) g.clearSelection();
  }

  private boxSelect(x0: number, y0: number, x1: number, y1: number, shift: boolean): void {
    const g = this.game;
    if (!g) return;
    const left = Math.min(x0, x1);
    const right = Math.max(x0, x1);
    const top = Math.min(y0, y1);
    const bottom = Math.max(y0, y1);
    const picked: number[] = [];
    for (const u of g.units.values()) {
      if (!u.alive || u.team !== 0) continue;
      const sp = this.renderer.worldToScreen(isoX(u.x, u.y), isoY(u.x, u.y));
      if (sp.x >= left && sp.x <= right && sp.y >= top - 22 && sp.y <= bottom + 10) picked.push(u.id);
    }
    if (shift) {
      const cur = new Set(g.selectedIds.filter((id) => g.units.has(id) || g.buildings.has(id)));
      for (const id of picked) cur.add(id);
      g.setSelection([...cur]);
    } else {
      g.setSelection(picked);
    }
    if (picked.length) this.deps.playSound('select');
    else if (!shift) g.clearSelection();
  }

  // ---------------------------------------------------------------------------
  //  Right click
  // ---------------------------------------------------------------------------
  private handleCommandAt(sx: number, sy: number): void {
    const g = this.game;
    if (!g) return;
    if (g.placing) {
      g.placing = null;
      this.wallDrag = null;
      this.syncCursor();
      this.deps.playSound('click');
      this.deps.onModesChanged?.();
      return;
    }
    if (g.attackMoveMode) {
      g.attackMoveMode = false;
      this.syncCursor();
      this.deps.onModesChanged?.();
      return;
    }
    const units = g.selectedUnits.filter((u) => u.team === 0);
    const villagers = units.filter((u) => u.type === 'villager');
    const blds = g.selectedBuildings.filter((b) => b.team === 0);

    const enemyUnit = (() => {
      let best: Unit | null = null;
      let bd = Infinity;
      for (const u of g.units.values()) {
        if (!u.alive || u.team !== 1) continue;
        if (!g.canTeamSee(0, u.x, u.y)) continue;
        const d = this.unitHit(u, sx, sy);
        if (d < bd) {
          bd = d;
          best = u;
        }
      }
      return best;
    })();
    if (enemyUnit && units.length) {
      g.issueAttackPlayer(enemyUnit.id);
      return;
    }

    const bHit = this.buildingAt(sx, sy);
    if (bHit) {
      if (bHit.team === 1) {
        if (units.length) {
          g.issueAttackPlayer(bHit.id);
          return;
        }
      } else if (!bHit.constructed) {
        if (villagers.length) {
          g.issueBuildPlayer(bHit.id);
          return;
        }
      } else if (bHit.type === 'farm') {
        if (villagers.length) {
          g.issueGatherPlayer(bHit.id);
          return;
        }
      }
    }

    const node = this.nodeAt(sx, sy);
    if (node) {
      if (villagers.length) {
        g.issueGatherPlayer(node.id);
        return;
      }
      if (units.length) {
        g.issueMovePlayer(node.x, node.y);
        return;
      }
      if (blds.length === 1) {
        g.setRally(blds[0].id, node.x, node.y, node.id);
        return;
      }
    }

    if (units.length) {
      const tile = this.renderer.screenToTile(sx, sy);
      g.issueMovePlayer(tile.x, tile.y);
      return;
    }
    if (blds.length === 1) {
      const tile = this.renderer.screenToTile(sx, sy);
      const resId = bHit && bHit.team === 0 && bHit.type === 'farm' && bHit.constructed ? bHit.id : undefined;
      g.setRally(blds[0].id, tile.x, tile.y, resId);
    }
  }
}
