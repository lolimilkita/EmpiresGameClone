import {
  AGE_DEFS,
  BASE_POP,
  BUILDING_DEFS,
  CARRY_CAPACITY,
  DIFFICULTIES,
  MAX_POP,
  N,
  NODE_DEFS,
  PLAYER_START_RES,
  POP_PER_HOUSE,
  RESOURCE_COLORS,
  RESOURCE_NAMES,
  START_POINTS,
  TEAM_STYLES,
  UNIT_DEFS,
  ageStatMult,
  canAfford,
  clamp,
  emptyRes,
  fromIso,
  isoX,
  isoY,
  missingResources,
  type BuildingDef,
  type BuildingType,
  type DifficultyDef,
  type DifficultyKey,
  type NodeType,
  type Pt,
  type ResAmounts,
  type ResourceKind,
  type TeamId,
  type UnitDef,
  type UnitType,
} from './config';
import { generateMap, type MapData, type NodeSpec } from './mapgen';
import { Grid } from './grid';
import { AIController } from './ai';

export type Order =
  | { type: 'idle' }
  | { type: 'move'; x: number; y: number; attackMove: boolean }
  | { type: 'gather'; resourceId: number; phase: 'to' | 'harvest' | 'drop'; kind: ResourceKind; dropId?: number; prefer?: NodeType }
  | { type: 'build'; targetId: number }
  | { type: 'attack'; targetId: number; auto: boolean; guardX: number; guardY: number };

export interface Unit {
  id: number;
  team: TeamId;
  type: UnitType;
  def: UnitDef;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  attack: number;
  armor: number;
  speed: number;
  vision: number;
  alive: boolean;
  order: Order;
  path: Pt[];
  pathI: number;
  goalX: number;
  goalY: number;
  repathTimer: number;
  blockedTimer: number;
  stuckTime: number;
  dir: number;
  walkTime: number;
  moving: boolean;
  attackAnim: number;
  attackAnimMax: number;
  cooldown: number;
  carry: number;
  carryType: ResourceKind | null;
  gatherFx: number;
  acquireTimer: number;
  attackMoveGoal: { x: number; y: number } | null;
  lastDamagedAt: number;
  ageTrained: number;
}

export interface QueueItem {
  unit: UnitType;
  progress: number;
  total: number;
}

export interface Rally {
  x: number;
  y: number;
  resourceId?: number;
}

export interface Building {
  id: number;
  team: TeamId;
  type: BuildingType;
  def: BuildingDef;
  sx: number;
  sy: number;
  size: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  armor: number;
  constructed: boolean;
  buildProgress: number;
  alive: boolean;
  queue: QueueItem[];
  rally: Rally | null;
  cooldown: number;
  aging: { progress: number; total: number } | null;
  food: number;
  lastDamagedAt: number;
  attackAnim: number;
  fxT: number;
  /** Animated open state for gates (0 closed .. 1 open for the owning team). */
  gateOpen: number;
}

export interface ResourceNode {
  id: number;
  kind: NodeType;
  resKind: ResourceKind;
  name: string;
  rate: number;
  x: number;
  y: number;
  cellX: number;
  cellY: number;
  amount: number;
  maxAmount: number;
  variant: number;
  alive: boolean;
  /** Decaying visual shake amplitude (seconds) after a villager chops/mines this node. */
  shake: number;
}

export interface Remnant {
  x: number;
  y: number;
  kind: 'stump' | 'rubbleGold' | 'rubbleStone';
  variant: number;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
  kind: 'smoke' | 'dust' | 'spark' | 'debris' | 'leaf';
  grav: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

export interface Projectile {
  team: TeamId;
  attack: number;
  bonus?: { tag: string; amount: number };
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  targetId: number;
  hEnd: number;
  t: number;
  dur: number;
  arc: number;
}

export interface Corpse {
  x: number;
  y: number;
  team: TeamId;
  type: UnitType;
  dir: number;
  life: number;
  maxLife: number;
}

export interface Ping {
  x: number;
  y: number;
  age: number;
  life: number;
  color: string;
}

export interface TeamState {
  resources: ResAmounts;
  age: number;
  gathered: ResAmounts;
  unitsTrained: number;
  unitsLost: number;
  enemiesKilled: number;
  buildingsBuilt: number;
  buildingsLost: number;
}

export type GameEvent =
  | { type: 'toast'; text: string; tone?: 'info' | 'good' | 'warn' | 'danger' }
  | { type: 'banner'; title: string; subtitle?: string; tone?: 'gold' | 'age' | 'danger' | 'victory' | 'defeat'; color?: string }
  | { type: 'sound'; name: string }
  | { type: 'alert'; text: string; x: number; y: number }
  | { type: 'ageUp'; team: TeamId; age: number }
  | { type: 'end'; winner: TeamId };

export type SavedUnit = Omit<Unit, 'def' | 'alive' | 'radius'>;
export type SavedBuilding = Omit<Building, 'def' | 'alive' | 'size' | 'x' | 'y'>;

export interface SavedNode {
  id: number;
  kind: NodeType;
  cellX: number;
  cellY: number;
  amount: number;
  maxAmount: number;
  variant: number;
}

export interface AISaveData {
  nextAttackAt: number;
  waveThreshold: number;
  lastDefendAt: number;
  barracksCounter: number;
  stableCounter: number;
  waveCount: number;
  fortified: boolean;
  fortifyCooldown: number;
}

export interface GameSave {
  version: number;
  seed: number;
  difficulty: DifficultyKey;
  time: number;
  nextId: number;
  teams: [TeamState, TeamState];
  teamPop: [number, number];
  explored: string;
  nodes: SavedNode[];
  remnants: Remnant[];
  buildings: SavedBuilding[];
  units: SavedUnit[];
  selectedIds: number[];
  lastAlertAt: number;
  ai: AISaveData;
}

export interface GameOptions {
  difficulty: DifficultyKey;
  seed?: number;
  onEvent?: (ev: GameEvent) => void;
  save?: GameSave;
}

function bytesToBase64(bytes: Uint8Array): string {
  let s = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}
function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function mulberry32(a: number): () => number {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Game {
  opts: GameOptions;
  seed: number;
  rng: () => number;
  difficulty: DifficultyKey;
  profile: DifficultyDef;
  map: MapData;
  grid: Grid;
  teams: [TeamState, TeamState];
  units = new Map<number, Unit>();
  buildings = new Map<number, Building>();
  nodes = new Map<number, ResourceNode>();
  remnants: Remnant[] = [];
  projectiles: Projectile[] = [];
  particles: Particle[] = [];
  texts: FloatingText[] = [];
  corpses: Corpse[] = [];
  pings: Ping[] = [];
  nextId = 1;
  time = 0;
  ended = false;
  winner: TeamId | null = null;
  selectedIds: number[] = [];
  selectionVersion = 0;
  selectionDirty = false;
  visible = new Uint8Array(N * N);
  explored = new Uint8Array(N * N);
  prevVisible = new Uint8Array(N * N);
  prevExplored = new Uint8Array(N * N);
  fogDirty = true;
  visVersion = 0;
  visTimer = 0;
  teamPop: [number, number] = [0, 0];
  hoverTile: Pt | null = null;
  placing: { type: BuildingType; sx: number; sy: number; valid: boolean; cells?: { x: number; y: number; valid: boolean }[] } | null = null;
  attackMoveMode = false;
  lastAlertAt = -99;
  ai: AIController;
  onEvent?: (ev: GameEvent) => void;

  constructor(opts: GameOptions) {
    this.opts = opts;
    this.onEvent = opts.onEvent;
    const save = opts.save;
    this.seed = save?.seed ?? opts.seed ?? ((Math.random() * 1e9) | 0);
    this.rng = mulberry32(this.seed + 1337);
    this.difficulty = save?.difficulty ?? opts.difficulty;
    this.profile = DIFFICULTIES[this.difficulty];
    this.map = generateMap(this.seed);
    this.grid = new Grid();
    for (let i = 0; i < N * N; i++) if (this.map.water[i]) this.grid.terrain[i] = 1;

    this.teams = [
      { resources: { ...PLAYER_START_RES }, age: 0, gathered: emptyRes(), unitsTrained: 0, unitsLost: 0, enemiesKilled: 0, buildingsBuilt: 0, buildingsLost: 0 },
      { resources: { ...PLAYER_START_RES }, age: 0, gathered: emptyRes(), unitsTrained: 0, unitsLost: 0, enemiesKilled: 0, buildingsBuilt: 0, buildingsLost: 0 },
    ];
    for (const k of ['food', 'wood', 'gold', 'stone'] as ResourceKind[]) this.teams[1].resources[k] += this.profile.bonus[k] ?? 0;

    if (save) {
      this.ai = new AIController(this, 1, this.profile);
      this.loadFromData(save);
      return;
    }

    for (const spec of this.map.nodes) this.makeNode(spec);

    const tcp = START_POINTS.player;
    const tce = START_POINTS.enemy;
    const tc0 = this.createBuildingDirect(0, 'towncenter', tcp.sx, tcp.sy, true);
    const tc1 = this.createBuildingDirect(1, 'towncenter', tce.sx, tce.sy, true);

    // Starting villagers
    for (let i = 0; i < 5; i++) {
      const c0 = this.findSpawnCell(tc0, { x: tcp.cx + 1.5, y: tcp.cy + 3.5 }) ?? { x: tcp.cx, y: tcp.cy + 3 };
      this.spawnUnit(0, 'villager', c0.x, c0.y, true);
      const c1 = this.findSpawnCell(tc1, { x: tce.cx - 1.5, y: tce.cy - 3.5 }) ?? { x: tce.cx, y: tce.cy - 3 };
      this.spawnUnit(1, 'villager', c1.x, c1.y, true);
    }
    this.updateVisibility();
    this.assignStartingWorkers(0);
    this.assignStartingWorkers(1);

    this.ai = new AIController(this, 1, this.profile);
    this.ai.init();
  }

  emit(ev: GameEvent): void {
    this.onEvent?.(ev);
  }
  sound(name: string): void {
    this.emit({ type: 'sound', name });
  }
  toast(text: string, tone: 'info' | 'good' | 'warn' | 'danger' = 'info'): void {
    this.emit({ type: 'toast', text, tone });
  }

  // ---------------------------------------------------------------------------
  //  Entity creation
  // ---------------------------------------------------------------------------
  makeNode(spec: NodeSpec): ResourceNode {
    const def = NODE_DEFS[spec.kind];
    const id = this.nextId++;
    const node: ResourceNode = {
      id,
      kind: spec.kind,
      resKind: def.res,
      name: def.name,
      rate: def.rate,
      x: spec.cellX + 0.5,
      y: spec.cellY + 0.5,
      cellX: spec.cellX,
      cellY: spec.cellY,
      amount: spec.amount,
      maxAmount: spec.amount,
      variant: spec.variant,
      alive: true,
      shake: 0,
    };
    this.nodes.set(id, node);
    if (def.blocks) this.grid.setNode(spec.cellX, spec.cellY, 1);
    return node;
  }

  createBuildingDirect(team: TeamId, type: BuildingType, sx: number, sy: number, constructed: boolean): Building {
    const def = BUILDING_DEFS[type];
    const id = this.nextId++;
    const b: Building = {
      id,
      team,
      type,
      def,
      sx,
      sy,
      size: def.size,
      x: sx + def.size / 2,
      y: sy + def.size / 2,
      hp: constructed ? def.hp : Math.round(def.hp * 0.15),
      maxHp: def.hp,
      armor: def.armor,
      constructed,
      buildProgress: constructed ? def.buildTime : 0,
      alive: true,
      queue: [],
      rally: null,
      cooldown: 0.4,
      aging: null,
      food: def.food ?? 0,
      lastDamagedAt: -99,
      attackAnim: 0,
      fxT: 0,
      gateOpen: 0,
    };
    this.buildings.set(id, b);
    if (def.blocks) this.markFootprint(b, 1);
    return b;
  }

  markFootprint(b: Building, v: number): void {
    for (let dy = 0; dy < b.size; dy++) {
      for (let dx = 0; dx < b.size; dx++) {
        const cx = b.sx + dx;
        const cy = b.sy + dy;
        if (b.def.gate) this.grid.setGate(cx, cy, v ? b.team + 1 : 0);
        else if (b.def.blocks) this.grid.setBuilding(cx, cy, v);
      }
    }
  }

  /** 4-neighbour wall connection mask: N=1, E=2, S=4, W=8 (same team, walls and gates connect). */
  wallMask(b: Building): number {
    let mask = 0;
    for (const o of this.buildings.values()) {
      if (!o.alive || o.id === b.id || o.team !== b.team) continue;
      if (!o.def.wall && !o.def.gate) continue;
      const dx = o.sx - b.sx;
      const dy = o.sy - b.sy;
      if (dx === 0 && dy === -1) mask |= 1;
      else if (dx === 1 && dy === 0) mask |= 2;
      else if (dx === 0 && dy === 1) mask |= 4;
      else if (dx === -1 && dy === 0) mask |= 8;
    }
    return mask;
  }

  gateAxisY(b: Building): boolean {
    const m = this.wallMask(b);
    const ns = (m & 1 ? 1 : 0) + (m & 4 ? 1 : 0);
    const ew = (m & 2 ? 1 : 0) + (m & 8 ? 1 : 0);
    return ns > ew;
  }

  /** Preview mask for a planned wall line, mixing ghost cells with existing friendly walls/gates. */
  wallPreviewMask(team: TeamId, x: number, y: number, planned: Set<string>): number {
    let mask = 0;
    const dirs: [number, number, number][] = [
      [0, -1, 1],
      [1, 0, 2],
      [0, 1, 4],
      [-1, 0, 8],
    ];
    for (const [dx, dy, bit] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (planned.has(`${nx},${ny}`)) {
        mask |= bit;
        continue;
      }
      for (const o of this.buildings.values()) {
        if (o.alive && o.team === team && (o.def.wall || o.def.gate) && o.sx === nx && o.sy === ny) {
          mask |= bit;
          break;
        }
      }
    }
    return mask;
  }

  spawnUnit(team: TeamId, type: UnitType, x: number, y: number, silent = false): Unit {
    const def = UNIT_DEFS[type];
    const age = this.teams[team].age;
    const mult = silent ? 1 : ageStatMult(age);
    const id = this.nextId++;
    const unit: Unit = {
      id,
      team,
      type,
      def,
      x,
      y,
      radius: def.radius,
      hp: Math.round(def.hp * mult),
      maxHp: Math.round(def.hp * mult),
      attack: Math.round(def.attack * mult * 100) / 100,
      armor: def.armor,
      speed: def.speed,
      vision: def.vision,
      alive: true,
      order: { type: 'idle' },
      path: [],
      pathI: 0,
      goalX: -999,
      goalY: -999,
      repathTimer: 0,
      blockedTimer: 0,
      stuckTime: 0,
      dir: 2,
      walkTime: 0,
      moving: false,
      attackAnim: 0,
      attackAnimMax: 0.34,
      cooldown: this.rng() * 0.4,
      carry: 0,
      carryType: null,
      gatherFx: 0,
      acquireTimer: this.rng() * 0.25,
      attackMoveGoal: null,
      lastDamagedAt: -99,
      ageTrained: age,
    };
    this.units.set(id, unit);
    this.teamPop[team]++;
    if (!silent) this.teams[team].unitsTrained++;
    return unit;
  }

  findSpawnCell(b: Building, pref?: Pt | null): Pt | null {
    const px = pref ? pref.x : b.x + b.size * 0.3;
    const py = pref ? pref.y : b.y + b.size * 0.4;
    const occAt = (x: number, y: number): number => {
      let occ = 0;
      for (const u of this.units.values()) {
        if (u.alive && Math.abs(u.x - x) < 0.72 && Math.abs(u.y - y) < 0.72) occ++;
      }
      return occ;
    };
    const scoreAt = (cx: number, cy: number, maxOcc: number, edgeWeight: number): number => {
      if (!this.grid.isWalkable(cx, cy)) return Infinity;
      const x = cx + 0.5;
      const y = cy + 0.5;
      const occ = occAt(x, y);
      if (occ > maxOcc) return Infinity;
      const edge = Math.max(Math.abs(x - b.x) - b.size / 2, Math.abs(y - b.y) - b.size / 2, 0);
      return occ * 100 + edge * edgeWeight + Math.hypot(x - px, y - py);
    };
    // Pass 1: perimeter cells, preferring uncrowded ones.
    let best: { x: number; y: number; score: number } | null = null;
    for (let dy = -1; dy <= b.size; dy++) {
      for (let dx = -1; dx <= b.size; dx++) {
        if (dx !== -1 && dx !== b.size && dy !== -1 && dy !== b.size) continue;
        const cx = b.sx + dx;
        const cy = b.sy + dy;
        const sc = scoreAt(cx, cy, 1, 0);
        if (sc < Infinity && (!best || sc < best.score)) best = { x: cx + 0.5, y: cy + 0.5, score: sc };
      }
    }
    if (best) return { x: best.x, y: best.y };
    // Pass 2: any perimeter cell, even if crowded.
    best = null;
    for (let dy = -1; dy <= b.size; dy++) {
      for (let dx = -1; dx <= b.size; dx++) {
        if (dx !== -1 && dx !== b.size && dy !== -1 && dy !== b.size) continue;
        const cx = b.sx + dx;
        const cy = b.sy + dy;
        const sc = scoreAt(cx, cy, 99, 0);
        if (sc < Infinity && (!best || sc < best.score)) best = { x: cx + 0.5, y: cy + 0.5, score: sc };
      }
    }
    if (best) return { x: best.x, y: best.y };
    // Pass 3: widen outward in rings (the structure may be boxed in by other buildings).
    for (let rad = 2; rad <= 9; rad++) {
      best = null;
      for (let dy = -rad; dy <= b.size - 1 + rad; dy++) {
        for (let dx = -rad; dx <= b.size - 1 + rad; dx++) {
          if (dx > -rad && dx < b.size - 1 + rad && dy > -rad && dy < b.size - 1 + rad) continue;
          const cx = b.sx + dx;
          const cy = b.sy + dy;
          const sc = scoreAt(cx, cy, 99, 6);
          if (sc < Infinity && (!best || sc < best.score)) best = { x: cx + 0.5, y: cy + 0.5, score: sc };
        }
      }
      if (best) return { x: best.x, y: best.y };
    }
    return null;
  }

  getTC(team: TeamId): Building | null {
    for (const b of this.buildings.values()) if (b.alive && b.team === team && b.type === 'towncenter') return b;
    return null;
  }
  getEntity(id: number): Unit | Building | ResourceNode | undefined {
    return this.units.get(id) ?? this.buildings.get(id) ?? this.nodes.get(id);
  }
  getPop(team: TeamId): number {
    return this.teamPop[team];
  }
  getPopCap(team: TeamId): number {
    let cap = BASE_POP;
    let houses = 0;
    for (const b of this.buildings.values()) {
      if (b.alive && b.constructed && b.team === team && b.def.popBonus && b.type === 'house') {
        houses++;
        if (houses >= 15) break;
      }
    }
    return Math.min(MAX_POP, cap + houses * POP_PER_HOUSE);
  }
  pendingPop(team: TeamId): number {
    let n = 0;
    for (const b of this.buildings.values()) {
      if (b.alive && b.constructed && b.team === team && b.queue.length) n += b.queue.length;
    }
    return n;
  }
  pendingVillagers(team: TeamId): number {
    let n = 0;
    for (const b of this.buildings.values()) {
      if (b.alive && b.team === team) for (const q of b.queue) if (q.unit === 'villager') n++;
    }
    return n;
  }

  // ---------------------------------------------------------------------------
  //  Placement
  // ---------------------------------------------------------------------------
  canPlace(type: BuildingType, team: TeamId, sx: number, sy: number, checkExplored = true, checkUnits = true): boolean {
    const def = BUILDING_DEFS[type];
    if (!def.buildable) return false;
    const size = def.size;
    if (sx < 1 || sy < 1 || sx + size > N - 1 || sy + size > N - 1) return false;
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        const cx = sx + dx;
        const cy = sy + dy;
        const i = cy * N + cx;
        // No-team check treats existing gates as blocked for placement, nodes, water and structures.
        if (this.grid.isBlockedCell(cx, cy)) return false;
        if (team === 0 && checkExplored && !this.explored[i]) return false;
      }
    }
    // Rect overlap checks (farms don't occupy the grid, and blocking structures must not sit on farms)
    for (const b of this.buildings.values()) {
      if (!b.alive) continue;
      const overlap = sx < b.sx + b.size && sx + size > b.sx && sy < b.sy + b.size && sy + size > b.sy;
      if (overlap) {
        if (!def.blocks || !b.def.blocks) return false;
      }
    }
    if (checkUnits) {
      for (const u of this.units.values()) {
        if (!u.alive) continue;
        if (u.x > sx - 0.3 && u.x < sx + size + 0.3 && u.y > sy - 0.3 && u.y < sy + size + 0.3) return false;
      }
    }
    return true;
  }

  /** Player-driven build. Deducts resources, creates a foundation and assigns builders. */
  playerPlace(type: BuildingType, sx: number, sy: number, builderIds: number[]): Building | null {
    if (this.ended) return null;
    const def = BUILDING_DEFS[type];
    const team: TeamId = 0;
    if (!this.canPlace(type, team, sx, sy, true, true)) {
      this.toast('Cannot build there', 'warn');
      this.sound('error');
      return null;
    }
    const res = this.teams[team].resources;
    if (!canAfford(res, def.cost)) {
      this.notEnough(def.cost, team);
      return null;
    }
    for (const k of Object.keys(def.cost) as ResourceKind[]) res[k] = Math.max(0, res[k] - def.cost[k]);
    if (def.instant) {
      // Walls and gates are raised on placement — no builder required.
      const b2 = this.createBuildingDirect(team, type, sx, sy, true);
      this.sound(type === 'gate' ? 'buildDone' : 'build');
      this.spawnDust(b2.x, b2.y, type === 'gate' ? 7 : 3, '#c9b48a');
      if (type === 'gate') this.addPing(b2.x, b2.y, '#d9d1c0', 0.9);
      return b2;
    }
    const b = this.createBuildingDirect(team, type, sx, sy, false);
    const builders = builderIds
      .map((id) => this.units.get(id))
      .filter((u): u is Unit => !!u && u.alive && u.team === team && u.type === 'villager')
      // Leave villagers who are already raising another unfinished foundation where they are
      // so Shift-placing several structures assigns each one a free builder when possible.
      .filter((u) => {
        if (u.order.type !== 'build') return true;
        const t = this.buildings.get(u.order.targetId);
        return !(t && t.alive && !t.constructed);
      });
    if (builders.length) this.orderBuild(builders.map((u) => u.id), b.id);
    this.sound('build');
    this.spawnDust(b.x, b.y, 8, '#c9b48a');
    return b;
  }

  notEnough(c: Partial<ResAmounts>, team: TeamId): void {
    if (team !== 0) return;
    const miss = missingResources(this.teams[team].resources, c);
    const txt = miss.map((m) => `${m.amount} ${RESOURCE_NAMES[m.kind].toLowerCase()}`).join(' and ');
    this.toast(`Not enough resources — need ${txt}`, 'warn');
    this.sound('error');
  }

  /** AI build helper. */
  aiPlace(team: TeamId, type: BuildingType, sx: number, sy: number): Building | null {
    const def = BUILDING_DEFS[type];
    if (!this.canPlace(type, team, sx, sy, false, true)) return null;
    const res = this.teams[team].resources;
    if (!canAfford(res, def.cost)) return null;
    for (const k of Object.keys(def.cost) as ResourceKind[]) res[k] = Math.max(0, res[k] - def.cost[k]);
    const b = this.createBuildingDirect(team, type, sx, sy, def.instant ? true : false);
    if (def.instant) this.spawnDust(b.x, b.y, 3, '#c9b48a');
    return b;
  }

  // ---------------------------------------------------------------------------
  //  Selection & commands
  // ---------------------------------------------------------------------------
  pruneSelection(): void {
    const next = this.selectedIds.filter((id) => {
      const e = this.getEntity(id);
      return !!e && (e as Unit | Building).alive !== false && (this.units.has(id) || this.buildings.has(id));
    });
    if (next.length !== this.selectedIds.length) {
      this.selectedIds = next;
      this.selectionVersion++;
    }
  }
  setSelection(ids: number[]): void {
    this.selectedIds = ids;
    this.selectionVersion++;
  }
  clearSelection(): void {
    if (this.selectedIds.length) {
      this.selectedIds = [];
      this.selectionVersion++;
    }
  }
  get selectedUnits(): Unit[] {
    return this.selectedIds.map((id) => this.units.get(id)).filter((u): u is Unit => !!u && u.alive);
  }
  get selectedBuildings(): Building[] {
    return this.selectedIds.map((id) => this.buildings.get(id)).filter((b): b is Building => !!b && b.alive);
  }

  resetMotion(u: Unit): void {
    u.path = [];
    u.pathI = 0;
    u.goalX = -999;
    u.goalY = -999;
    u.repathTimer = 0;
    u.blockedTimer = 0;
    u.stuckTime = 0;
    u.moving = false;
  }

  moveTo(u: Unit, gx: number, gy: number, force = false): boolean {
    if (!force && u.path.length > 0 && Math.abs(u.goalX - gx) < 0.05 && Math.abs(u.goalY - gy) < 0.05) return true;
    const path = this.grid.findPath(u.x, u.y, gx, gy, u.radius, u.team);
    u.goalX = gx;
    u.goalY = gy;
    if (path && path.length) {
      u.path = path;
      u.pathI = 0;
      u.stuckTime = 0;
      u.blockedTimer = 0;
      return true;
    }
    u.path = [];
    return false;
  }

  formationSlots(n: number, cx: number, cy: number, spacing = 0.62): Pt[] {
    const slots: Pt[] = [];
    for (let r = -6; r <= 6; r++) {
      for (let c = -6; c <= 6; c++) {
        slots.push({ x: cx + c * spacing, y: cy + r * spacing });
      }
    }
    slots.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
    return slots.slice(0, n).map((p) => ({ x: clamp(p.x, 0.6, N - 0.6), y: clamp(p.y, 0.6, N - 0.6) }));
  }

  orderMove(units: Unit[], x: number, y: number, attackMove = false): void {
    const alive = units.filter((u) => u.alive);
    if (!alive.length) return;
    const cx = clamp(x, 0.6, N - 0.6);
    const cy = clamp(y, 0.6, N - 0.6);
    const slots = alive.length > 1 ? this.formationSlots(alive.length, cx, cy) : [{ x: cx, y: cy }];
    const sorted = [...alive].sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
    sorted.forEach((u, i) => {
      const s = slots[i];
      u.attackMoveGoal = attackMove ? { x: s.x, y: s.y } : null;
      u.order = { type: 'move', x: s.x, y: s.y, attackMove };
      u.attackAnim = 0;
      this.resetMotion(u);
    });
  }

  orderGather(units: Unit[], resourceId: number): number {
    const info = this.gatherInfo(resourceId);
    if (!info.exists) return 0;
    let n = 0;
    for (const u of units) {
      if (!u.alive || u.type !== 'villager') continue;
      u.attackMoveGoal = null;
      this.resetMotion(u);
      u.order = { type: 'gather', resourceId, phase: u.carry > 0.01 && u.carryType !== info.kind ? 'drop' : 'to', kind: info.kind };
      u.attackAnim = 0;
      n++;
    }
    return n;
  }

  orderBuild(unitIds: number[], buildingId: number): number {
    const b = this.buildings.get(buildingId);
    if (!b || !b.alive) return 0;
    let n = 0;
    for (const id of unitIds) {
      const u = this.units.get(id);
      if (!u || !u.alive || u.type !== 'villager') continue;
      u.attackMoveGoal = null;
      this.resetMotion(u);
      if (!b.constructed) {
        u.order = { type: 'build', targetId: buildingId };
      } else if (b.type === 'farm' && b.food > 0) {
        u.order = { type: 'gather', resourceId: buildingId, phase: 'to', kind: 'food' };
      } else {
        u.order = { type: 'idle' };
      }
      n++;
    }
    return n;
  }

  orderAttack(units: Unit[], targetId: number): number {
    if (!units.length) return 0;
    const t = this.getEntity(targetId);
    if (!t || !this.isEnemyOf(units[0].team, t)) return 0;
    let n = 0;
    for (const u of units) {
      if (!u.alive) continue;
      u.attackMoveGoal = null;
      this.resetMotion(u);
      u.order = { type: 'attack', targetId, auto: false, guardX: u.x, guardY: u.y };
      n++;
    }
    return n;
  }

  orderAttackMove(units: Unit[], x: number, y: number): number {
    const mil = units.filter((u) => u.alive && u.type !== 'villager');
    if (!mil.length) return 0;
    const cx = clamp(x, 0.6, N - 0.6);
    const cy = clamp(y, 0.6, N - 0.6);
    const slots = mil.length > 1 ? this.formationSlots(mil.length, cx, cy) : [{ x: cx, y: cy }];
    const sorted = [...mil].sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
    sorted.forEach((u, i) => {
      const s = slots[i];
      u.attackMoveGoal = { x: s.x, y: s.y };
      this.resetMotion(u);
      u.order = { type: 'move', x: s.x, y: s.y, attackMove: true };
    });
    return sorted.length;
  }

  orderStop(units: Unit[]): void {
    for (const u of units) {
      if (!u.alive) continue;
      u.attackMoveGoal = null;
      this.resetMotion(u);
      u.order = { type: 'idle' };
    }
  }

  issueMovePlayer(x: number, y: number): void {
    const us = this.selectedUnits.filter((u) => u.team === 0);
    if (!us.length) return;
    this.orderMove(us, x, y, false);
    this.sound('move');
  }
  issueAttackMovePlayer(x: number, y: number): void {
    const us = this.selectedUnits.filter((u) => u.team === 0);
    if (!us.length) return;
    if (this.orderAttackMove(us, x, y)) this.sound('attack');
  }
  issueGatherPlayer(resourceId: number): boolean {
    const vs = this.selectedUnits.filter((u) => u.team === 0 && u.type === 'villager');
    if (!vs.length) return false;
    const n = this.orderGather(vs, resourceId);
    if (n) this.sound('move');
    return n > 0;
  }
  issueBuildPlayer(buildingId: number): boolean {
    const vs = this.selectedUnits.filter((u) => u.team === 0 && u.type === 'villager');
    if (!vs.length) return false;
    const n = this.orderBuild(vs.map((u) => u.id), buildingId);
    if (n) this.sound('move');
    return n > 0;
  }
  issueAttackPlayer(targetId: number): boolean {
    const us = this.selectedUnits.filter((u) => u.team === 0);
    if (!us.length) return false;
    const n = this.orderAttack(us, targetId);
    if (n) this.sound('attack');
    return n > 0;
  }
  stopPlayer(): void {
    const us = this.selectedUnits.filter((u) => u.team === 0);
    if (us.length) {
      this.orderStop(us);
      this.sound('ack');
    }
  }

  // ---------------------------------------------------------------------------
  //  Buildings: placement helpers, training, aging
  // ---------------------------------------------------------------------------
  queueUnit(buildingId: number, unitType: UnitType, silent = false): boolean {
    const b = this.buildings.get(buildingId);
    if (!b || !b.alive || !b.constructed) return false;
    const def = UNIT_DEFS[unitType];
    if (b.team === 0 && !b.def.trains?.includes(unitType)) return false;
    const team = b.team;
    if (this.teams[team].age < def.minAge) {
      if (!silent && team === 0) {
        this.toast(`Requires ${AGE_DEFS[def.minAge].name}`, 'warn');
        this.sound('error');
      }
      return false;
    }
    if (b.queue.length >= (team === 0 ? 5 : 3)) {
      if (!silent && team === 0) {
        this.toast('Training queue is full', 'warn');
        this.sound('error');
      }
      return false;
    }
    if (this.getPop(team) + this.pendingPop(team) + def.pop > this.getPopCap(team)) {
      if (!silent && team === 0) {
        this.toast('Population limit reached — build more houses', 'warn');
        this.sound('error');
      }
      return false;
    }
    const res = this.teams[team].resources;
    if (!canAfford(res, def.cost)) {
      if (!silent) this.notEnough(def.cost, team);
      return false;
    }
    for (const k of Object.keys(def.cost) as ResourceKind[]) res[k] = Math.max(0, res[k] - def.cost[k]);
    b.queue.push({ unit: unitType, progress: 0, total: def.trainTime });
    if (team === 0) this.sound('click');
    return true;
  }

  cancelQueue(buildingId: number, index: number): void {
    const b = this.buildings.get(buildingId);
    if (!b || index < 0 || index >= b.queue.length) return;
    const q = b.queue[index];
    const def = UNIT_DEFS[q.unit];
    const res = this.teams[b.team].resources;
    for (const k of Object.keys(def.cost) as ResourceKind[]) res[k] += def.cost[k];
    b.queue.splice(index, 1);
    if (b.team === 0) this.sound('click');
  }

  setRally(buildingId: number, x: number, y: number, resourceId?: number): void {
    const b = this.buildings.get(buildingId);
    if (!b || !b.alive) return;
    b.rally = { x: clamp(x, 0.6, N - 0.6), y: clamp(y, 0.6, N - 0.6), resourceId };
    if (b.team === 0) this.sound('ack');
  }

  startAgeAdvance(team: TeamId): boolean {
    const tc = this.getTC(team);
    const st = this.teams[team];
    if (!tc || tc.aging || st.age >= 3 || this.ended) return false;
    const adv = AGE_DEFS[st.age].advance!;
    if (!canAfford(st.resources, adv.cost)) {
      if (team === 0) this.notEnough(adv.cost, team);
      return false;
    }
    for (const k of Object.keys(adv.cost) as ResourceKind[]) st.resources[k] = Math.max(0, st.resources[k] - adv.cost[k]);
    tc.aging = { progress: 0, total: adv.time };
    if (team === 0) {
      this.toast(`Scholars begin charting the ${adv.to}`, 'info');
      this.sound('ageStart');
      this.addPing(tc.x, tc.y, '#f3d071');
    }
    return true;
  }

  completeBuilding(b: Building): void {
    if (b.constructed || !b.alive) return;
    b.constructed = true;
    b.hp = b.maxHp;
    b.buildProgress = b.def.buildTime;
    this.teams[b.team].buildingsBuilt++;
    if (b.team === 0) {
      this.sound('buildDone');
      if (b.type !== 'farm') this.toast(`${b.def.name} completed`, 'good');
      this.addPing(b.x, b.y, '#8fd6a0');
    }
    this.spawnDust(b.x, b.y, 10, '#e7d7b4');
    if (b.type === 'house' && b.team === 0) this.sound('popUp');
  }

  updateAgeComplete(team: TeamId, tc: Building): void {
    tc.aging = null;
    const st = this.teams[team];
    st.age = Math.min(3, st.age + 1);
    this.emit({ type: 'ageUp', team, age: st.age });
    this.addPing(tc.x, tc.y, '#f3d071');
  }

  // ---------------------------------------------------------------------------
  //  Resource lookup
  // ---------------------------------------------------------------------------
  gatherInfo(id: number): {
    exists: boolean;
    x: number;
    y: number;
    kind: ResourceKind;
    rate: number;
    amount: number;
    isFarm: boolean;
    nodeType?: NodeType;
  } {
    const node = this.nodes.get(id);
    if (node && node.alive) {
      return { exists: true, x: node.x, y: node.y, kind: node.resKind, rate: node.rate, amount: node.amount, isFarm: false, nodeType: node.kind };
    }
    const b = this.buildings.get(id);
    if (b && b.alive && b.type === 'farm' && b.constructed && b.food > 0) {
      return { exists: true, x: b.x, y: b.y, kind: 'food', rate: 0.9, amount: b.food, isFarm: true };
    }
    return { exists: false, x: 0, y: 0, kind: 'food', rate: 0, amount: 0, isFarm: false };
  }

  findNearestResource(team: TeamId, x: number, y: number, kind: ResourceKind, prefer?: NodeType, excludeId?: number): number | null {
    let best: number | null = null;
    let bestScore = Infinity;
    const checkVis = (cx: number, cy: number): boolean => {
      if (team !== 0) return true;
      return !!this.explored[cy * N + cx];
    };
    for (const n of this.nodes.values()) {
      if (!n.alive || n.resKind !== kind || n.id === excludeId) continue;
      if (!checkVis(n.cellX, n.cellY)) continue;
      let d = Math.hypot(n.x - x, n.y - y);
      if (prefer && n.kind === prefer) d -= 1.8;
      if (d < bestScore) {
        bestScore = d;
        best = n.id;
      }
    }
    if (kind === 'food') {
      for (const b of this.buildings.values()) {
        if (!b.alive || b.type !== 'farm' || !b.constructed || b.food <= 0 || b.id === excludeId) continue;
        if (!checkVis(Math.floor(b.x), Math.floor(b.y))) continue;
        const d = Math.hypot(b.x - x, b.y - y) - 0.6;
        if (d < bestScore) {
          bestScore = d;
          best = b.id;
        }
      }
    }
    return best;
  }

  findDropoff(team: TeamId, x: number, y: number, kind: ResourceKind): number | null {
    let best: number | null = null;
    let bestD = Infinity;
    for (const b of this.buildings.values()) {
      if (!b.alive || !b.constructed || b.team !== team) continue;
      if (!b.def.dropoff?.includes(kind)) continue;
      const d = this.distToFootprint(x, y, b) + Math.hypot(b.x - x, b.y - y) * 0.03;
      if (d < bestD) {
        bestD = d;
        best = b.id;
      }
    }
    return best;
  }

  distToFootprint(x: number, y: number, b: Building): number {
    const dx = Math.max(Math.abs(x - b.x) - b.size / 2, 0);
    const dy = Math.max(Math.abs(y - b.y) - b.size / 2, 0);
    return Math.hypot(dx, dy);
  }

  exhaustNode(node: ResourceNode): void {
    if (!node.alive) return;
    node.alive = false;
    this.nodes.delete(node.id);
    this.grid.setNode(node.cellX, node.cellY, 0);
    let kind: Remnant['kind'] | null = null;
    if (node.kind === 'oak' || node.kind === 'pine') kind = 'stump';
    else if (node.kind === 'gold') kind = 'rubbleGold';
    else if (node.kind === 'stone') kind = 'rubbleStone';
    if (kind) this.remnants.push({ x: node.x, y: node.y, kind, variant: node.variant });
    this.selectionDirty = true;
  }

  exhaustFarm(b: Building): void {
    if (!b.alive) return;
    b.alive = false;
    this.buildings.delete(b.id);
    this.spawnDust(b.x, b.y, 7, '#d8b86a');
    if (b.team === 0) this.toast('A farm has been harvested — sow a new field', 'info');
    this.selectionDirty = true;
  }

  // ---------------------------------------------------------------------------
  //  Combat
  // ---------------------------------------------------------------------------
  isEnemyOf(team: TeamId, ent: Unit | Building | ResourceNode): boolean {
    return 'team' in ent && ent.team !== team;
  }

  canTeamSee(team: TeamId, x: number, y: number): boolean {
    if (team === 1) return true;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= N || cy >= N) return false;
    return !!this.visible[cy * N + cx];
  }
  canPlayerSeeBuilding(b: Building): boolean {
    for (const [ox, oy] of [
      [0, 0],
      [-b.size * 0.3, -b.size * 0.3],
      [b.size * 0.3, b.size * 0.3],
      [b.size * 0.3, -b.size * 0.3],
      [-b.size * 0.3, b.size * 0.3],
    ]) {
      if (this.canTeamSee(0, b.x + ox, b.y + oy)) return true;
    }
    return false;
  }

  findEnemyNear(team: TeamId, x: number, y: number, radius: number, includeBuildings: boolean, enemyBuildingsOnly = false): Unit | Building | null {
    let best: Unit | Building | null = null;
    let bestD = Infinity;
    if (!enemyBuildingsOnly) {
      for (const u of this.units.values()) {
        if (!u.alive || u.team === team) continue;
        if (team === 0 && !this.canTeamSee(0, u.x, u.y)) continue;
        const d = Math.hypot(u.x - x, u.y - y) - u.radius;
        if (d <= radius && d < bestD) {
          bestD = d;
          best = u;
        }
      }
      if (best) return best;
    }
    if (includeBuildings) {
      for (const b of this.buildings.values()) {
        if (!b.alive || b.team === team || b.type === 'farm') continue;
        if (team === 0 && !this.canPlayerSeeBuilding(b)) continue;
        const d = this.distToFootprint(x, y, b);
        if (d <= radius + 0.15 && d < bestD) {
          bestD = d;
          best = b;
        }
      }
    }
    return best;
  }

  findEnemyUnitInRange(team: TeamId, x: number, y: number, range: number): Unit | null {
    let best: Unit | null = null;
    let bestD = Infinity;
    for (const u of this.units.values()) {
      if (!u.alive || u.team === team) continue;
      if (team === 0 && !this.canTeamSee(0, u.x, u.y)) continue;
      const d = Math.hypot(u.x - x, u.y - y) - u.radius;
      if (d <= range && d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  faceUnitTo(u: Unit, tx: number, ty: number): void {
    const dx = tx - u.x;
    const dy = ty - u.y;
    const sdx = dx - dy;
    const sdy = (dx + dy) * 0.5;
    const ang = Math.atan2(sdy, sdx);
    let d = Math.round(ang / (Math.PI / 4));
    d = ((d % 8) + 8) % 8;
    u.dir = d;
  }

  beginAttack(u: Unit, targetId: number, auto: boolean, guardX: number, guardY: number): void {
    this.resetMotion(u);
    u.order = { type: 'attack', targetId, auto, guardX, guardY };
  }

  endAttack(u: Unit, order: Extract<Order, { type: 'attack' }>): void {
    if (u.attackMoveGoal) {
      const goal = u.attackMoveGoal;
      u.order = { type: 'move', x: goal.x, y: goal.y, attackMove: true };
      this.resetMotion(u);
      return;
    }
    if (order.auto) {
      const next = this.findEnemyNear(u.team, u.x, u.y, u.type === 'villager' ? 2.2 : 5.6, true);
      if (next) {
        this.beginAttack(u, next.id, true, order.guardX, order.guardY);
        return;
      }
    }
    if (order.auto && Math.hypot(order.guardX - u.x, order.guardY - u.y) > 0.7) {
      u.order = { type: 'move', x: order.guardX, y: order.guardY, attackMove: false };
      this.resetMotion(u);
    } else {
      this.resetMotion(u);
      u.order = { type: 'idle' };
    }
  }

  damageEntity(target: Unit | Building, rawAtk: number, attackerTeam: TeamId, bonus?: { tag: string; amount: number }): void {
    if (!target.alive) return;
    let dmg = rawAtk;
    if (bonus && 'def' in target) {
      const tags = (target as Unit).def?.tags ?? [];
      if (tags.includes(bonus.tag)) dmg += bonus.amount;
    }
    const armor = target.armor;
    const final = Math.max(1, Math.round(dmg - armor));
    target.hp -= final;
    target.lastDamagedAt = this.time;
    if (target.team === 0) this.alertUnderAttack(target);
    const isUnit = this.units.has(target.id);
    // impact particles
    this.emitHitParticles(target.x, target.y, isUnit, final);
    if (target.hp <= 0) {
      target.hp = 0;
      this.killEntity(target, attackerTeam);
    }
  }

  alertUnderAttack(victim: Unit | Building): void {
    if (this.time - this.lastAlertAt < 5) return;
    this.lastAlertAt = this.time;
    const isUnit = this.units.has(victim.id);
    let text = 'Your town is under attack!';
    if (isUnit) {
      const u = victim as Unit;
      text = u.type === 'villager' ? 'Your villagers are under attack!' : 'Your soldiers are under attack!';
    } else {
      const b = victim as Building;
      text = b.type === 'towncenter' ? 'Your Town Center is under attack!' : `Your ${b.def.name} is under attack!`;
    }
    this.emit({ type: 'alert', text, x: victim.x, y: victim.y });
    this.sound('alert');
    this.addPing(victim.x, victim.y, '#ff5b4d');
  }

  killEntity(target: Unit | Building, killerTeam: TeamId): void {
    const victimTeam = target.team;
    if (this.units.has(target.id)) {
      const u = target as Unit;
      if (!u.alive) return;
      u.alive = false;
      this.units.delete(u.id);
      this.teamPop[u.team] = Math.max(0, this.teamPop[u.team] - 1);
      this.teams[u.team].unitsLost++;
      if (killerTeam !== u.team) this.teams[killerTeam].enemiesKilled++;
      this.corpses.push({ x: u.x, y: u.y, team: u.team, type: u.type, dir: u.dir, life: 14, maxLife: 14 });
      if (this.corpses.length > 60) this.corpses.shift();
      this.spawnDust(u.x, u.y, 6, '#bbb09a');
      if (u.team === 0 || this.canTeamSee(0, u.x, u.y)) this.sound('death');
      const idx = this.selectedIds.indexOf(u.id);
      if (idx >= 0) {
        this.selectedIds.splice(idx, 1);
        this.selectionVersion++;
      }
    } else if (this.buildings.has(target.id)) {
      const b = target as Building;
      if (!b.alive) return;
      b.alive = false;
      this.buildings.delete(b.id);
      if (b.def.blocks) this.markFootprint(b, 0);
      this.teams[b.team].buildingsLost++;
      this.debrisBurst(b);
      const idx = this.selectedIds.indexOf(b.id);
      if (idx >= 0) {
        this.selectedIds.splice(idx, 1);
        this.selectionVersion++;
      }
      if (b.type === 'towncenter') {
        this.sound('collapse');
        this.endGame(killerTeam === 0 ? 0 : 1);
        return;
      }
      if (b.team === 0 || this.canTeamSee(0, b.x, b.y)) this.sound('collapse');
      if (b.team === 0) {
        this.toast(`${b.def.name} was destroyed!`, 'danger');
      }
    }
  }

  /** Removes one of the player's own walls/gates so a misplaced line can be corrected. */
  demolishBuilding(id: number): boolean {
    const b = this.buildings.get(id);
    if (!b || !b.alive || b.team !== 0 || !(b.def.wall || b.def.gate)) return false;
    b.alive = false;
    this.buildings.delete(b.id);
    if (b.def.blocks) this.markFootprint(b, 0);
    this.spawnDust(b.x, b.y, 6, '#c9b48a');
    const idx = this.selectedIds.indexOf(b.id);
    if (idx >= 0) {
      this.selectedIds.splice(idx, 1);
      this.selectionVersion++;
    }
    this.selectionDirty = true;
    return true;
  }

  endGame(winner: TeamId): void {
    if (this.ended) return;
    this.ended = true;
    this.winner = winner;
    this.selectionDirty = true;
    this.emit({ type: 'end', winner });
  }

  addPing(x: number, y: number, color = '#ffd36e', life = 2.4): void {
    this.pings.push({ x, y, age: 0, life, color });
    if (this.pings.length > 12) this.pings.shift();
  }

  // ---------------------------------------------------------------------------
  //  Visibility
  // ---------------------------------------------------------------------------
  updateVisibility(): void {
    const vis = this.visible;
    const exp = this.explored;
    vis.fill(0);
    const stamp = (cx: number, cy: number, r: number): void => {
      const x0 = Math.max(0, Math.floor(cx - r));
      const x1 = Math.min(N - 1, Math.ceil(cx + r));
      const y0 = Math.max(0, Math.floor(cy - r));
      const y1 = Math.min(N - 1, Math.ceil(cy + r));
      const r2 = r * r;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          if (dx * dx + dy * dy <= r2) {
            vis[y * N + x] = 1;
            exp[y * N + x] = 1;
          }
        }
      }
    };
    for (const u of this.units.values()) if (u.alive && u.team === 0) stamp(u.x, u.y, u.vision);
    for (const b of this.buildings.values()) if (b.alive && b.team === 0) stamp(b.x, b.y, b.def.vision * (b.constructed ? 1 : 0.85));
    let changed = false;
    const pv = this.prevVisible;
    const pe = this.prevExplored;
    for (let i = 0; i < vis.length; i++) {
      if (vis[i] !== pv[i] || exp[i] !== pe[i]) {
        changed = true;
        break;
      }
    }
    if (changed) {
      pv.set(vis);
      pe.set(exp);
      this.fogDirty = true;
      this.visVersion++;
    }
  }

  // ---------------------------------------------------------------------------
  //  Effects
  // ---------------------------------------------------------------------------
  addParticle(p: Partial<Particle> & { x: number; y: number }): void {
    if (this.particles.length > 520) this.particles.shift();
    this.particles.push({
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0.7,
      maxLife: 0.7,
      size: 4,
      color: '#d9c8a6',
      alpha: 0.6,
      kind: 'dust',
      grav: 0,
      ...p,
    });
  }

  spawnDust(tx: number, ty: number, n = 6, color = '#cdbb98'): void {
    const wx = isoX(tx, ty);
    const wy = isoY(tx, ty);
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 12 + this.rng() * 32;
      this.addParticle({
        x: wx + (this.rng() - 0.5) * 30,
        y: wy + (this.rng() - 0.5) * 14,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.5 - 8,
        vz: 10 + this.rng() * 22,
        life: 0.45 + this.rng() * 0.45,
        maxLife: 0.9,
        size: 3.5 + this.rng() * 4,
        color,
        alpha: 0.55,
        kind: 'dust',
        grav: 22,
      });
    }
  }

  emitHitParticles(tx: number, ty: number, isUnit: boolean, _dmg: number): void {
    const wx = isoX(tx, ty);
    const wy = isoY(tx, ty) - (isUnit ? 26 : 28);
    const n = isUnit ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 24 + this.rng() * 55;
      this.addParticle({
        x: wx + (this.rng() - 0.5) * 12,
        y: wy + (this.rng() - 0.5) * 8,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.5 - 14,
        vz: 20 + this.rng() * 28,
        life: 0.25 + this.rng() * 0.25,
        maxLife: 0.5,
        size: 2.0 + this.rng() * 1.8,
        color: i % 2 ? '#fff1c4' : '#ffb35c',
        alpha: 0.9,
        kind: 'spark',
        grav: 90,
      });
    }
  }

  debrisBurst(b: Building): void {
    const wx = isoX(b.x, b.y);
    const wy = isoY(b.x, b.y);
    const n = b.size >= 4 ? 34 : b.size >= 3 ? 24 : 14;
    for (let i = 0; i < n; i++) {
      const ox = (this.rng() - 0.5) * b.size * 42;
      const oy = (this.rng() - 0.5) * b.size * 20;
      const a = this.rng() * Math.PI * 2;
      const sp = 25 + this.rng() * 75;
      const debris = i % 3 !== 0;
      this.addParticle({
        x: wx + ox,
        y: wy + oy,
        z: 8 + this.rng() * 46,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.5 - 10,
        vz: 40 + this.rng() * 70,
        life: 0.7 + this.rng() * 0.8,
        maxLife: 1.5,
        size: debris ? 3 + this.rng() * 5 : 9 + this.rng() * 12,
        color: debris ? (i % 2 ? '#8f8577' : '#b9ad99') : '#6e655b',
        alpha: debris ? 0.95 : 0.5,
        kind: debris ? 'debris' : 'smoke',
        grav: debris ? 180 : -14,
      });
    }
    for (let i = 0; i < 8; i++) {
      this.addParticle({
        x: wx + (this.rng() - 0.5) * b.size * 30,
        y: wy + (this.rng() - 0.5) * b.size * 16,
        z: 10 + this.rng() * 30,
        vx: (this.rng() - 0.5) * 24,
        vy: -8 - this.rng() * 16,
        vz: 22 + this.rng() * 26,
        life: 1.0 + this.rng() * 1.0,
        maxLife: 2.0,
        size: 10 + this.rng() * 14,
        color: '#7b746a',
        alpha: 0.45,
        kind: 'smoke',
        grav: -8,
      });
    }
    this.addPing(b.x, b.y, '#ff6b5c', 2.2);
  }

  addText(tx: number, ty: number, text: string, color: string, size = 14): void {
    this.texts.push({ x: isoX(tx, ty), y: isoY(tx, ty), text, color, life: 1.25, maxLife: 1.25, size });
    if (this.texts.length > 30) this.texts.shift();
  }

  fireProjectile(team: TeamId, attack: number, bonus: { tag: string; amount: number } | undefined, fromX: number, fromY: number, startLift: number, target: Unit | Building, hEnd: number): void {
    const sx = isoX(fromX, fromY);
    const sy = isoY(fromX, fromY) - startLift;
    const ex = isoX(target.x, target.y);
    const ey = isoY(target.x, target.y) - hEnd;
    const dist = Math.hypot(ex - sx, ey - sy);
    this.projectiles.push({
      team,
      attack,
      bonus,
      sx,
      sy,
      ex,
      ey,
      targetId: target.id,
      hEnd,
      t: 0,
      dur: clamp(dist / 520, 0.24, 0.9),
      arc: clamp(dist * 0.2, 10, 46),
    });
    if (this.projectiles.length > 140) this.projectiles.shift();
    this.sound('bow');
  }

  // ---------------------------------------------------------------------------
  //  Orders per unit
  // ---------------------------------------------------------------------------
  tickUnit(u: Unit, dt: number): void {
    u.cooldown = Math.max(0, u.cooldown - dt);
    u.attackAnim = Math.max(0, u.attackAnim - dt);
    u.repathTimer = Math.max(0, u.repathTimer - dt);
    u.gatherFx = Math.max(0, u.gatherFx - dt);
    const order = u.order;
    switch (order.type) {
      case 'idle': {
        u.acquireTimer -= dt;
        if (u.acquireTimer <= 0) {
          u.acquireTimer = 0.28;
          const isVill = u.type === 'villager';
          const range = isVill ? 2.1 : u.def.projectile ? 6.0 : 5.4;
          const target = this.findEnemyNear(u.team, u.x, u.y, range, !isVill);
          if (target) {
            this.beginAttack(u, target.id, true, u.x, u.y);
            u.acquireTimer = 0.1;
          }
        }
        break;
      }
      case 'move': {
        if (order.attackMove) {
          u.acquireTimer -= dt;
          if (u.acquireTimer <= 0) {
            u.acquireTimer = 0.22;
            const target = this.findEnemyNear(u.team, u.x, u.y, u.def.projectile ? 6.0 : 5.2, true);
            if (target) {
              this.beginAttack(u, target.id, true, u.x, u.y);
              return;
            }
          }
        }
        const d = Math.hypot(u.x - order.x, u.y - order.y);
        if (d <= 0.24) {
          this.resetMotion(u);
          u.attackMoveGoal = null;
          u.order = { type: 'idle' };
          return;
        }
        if (u.path.length === 0 && u.repathTimer <= 0) {
          u.repathTimer = 0.32;
          if (!this.moveTo(u, order.x, order.y)) {
            u.blockedTimer += 0.32;
            if (u.blockedTimer > 0.8) {
              this.resetMotion(u);
              u.attackMoveGoal = null;
              u.order = { type: 'idle' };
            }
          }
        }
        break;
      }
      case 'attack': {
        const target = this.getEntity(order.targetId) as Unit | Building | undefined;
        if (!target || !target.alive || !('team' in target) || target.team === u.team) {
          this.endAttack(u, order);
          return;
        }
        const isB = this.buildings.has(target.id);
        if (u.team === 0) {
          const visible = isB ? this.canPlayerSeeBuilding(target as Building) : this.canTeamSee(0, target.x, target.y);
          if (!visible) {
            this.endAttack(u, order);
            return;
          }
        }
        // Leash for auto-acquired targets
        if (order.auto && Math.hypot(u.x - order.guardX, u.y - order.guardY) > 8.6) {
          this.endAttack(u, order);
          return;
        }
        const tb = isB ? (target as Building) : null;
        const gap = tb ? this.distToFootprint(u.x, u.y, tb) : Math.hypot(u.x - target.x, u.y - target.y) - (target as Unit).radius;
        const inRange = gap <= u.def.range + (tb ? 0.18 : 0.06);
        if (inRange) {
          if (u.path.length) this.resetMotion(u);
          this.faceUnitTo(u, target.x, target.y);
          if (u.cooldown <= 0) {
            u.cooldown = u.def.cooldown;
            const swingDur = u.def.projectile ? 0.42 : 0.34;
            u.attackAnim = swingDur;
            u.attackAnimMax = swingDur;
            if (u.def.projectile) {
              this.fireProjectile(u.team, u.attack, u.def.bonus, u.x, u.y, 34, target, isB ? 32 : 24);
            } else {
              this.damageEntity(target, u.attack, u.team, u.def.bonus);
              this.sound('sword');
            }
          }
        } else {
          if (u.path.length === 0 || u.repathTimer <= 0) {
            u.repathTimer = 0.34;
            const ok = this.moveTo(u, target.x, target.y);
            if (!ok) {
              u.blockedTimer += 0.34;
              if (u.blockedTimer > 1.1) {
                u.blockedTimer = 0;
                this.endAttack(u, order);
              }
            }
          }
        }
        break;
      }
      case 'gather': {
        this.tickGather(u, order, dt);
        break;
      }
      case 'build': {
        this.tickBuild(u, order, dt);
        break;
      }
    }
  }

  tickGather(u: Unit, order: Extract<Order, { type: 'gather' }>, dt: number): void {
    const info = this.gatherInfo(order.resourceId);
    if (order.phase === 'harvest' && !info.exists) {
      // Resource vanished right under us
      if (u.carry > 0.05 && u.carryType) {
        order.phase = 'drop';
        order.dropId = undefined;
        this.resetMotion(u);
      } else {
        this.retargetGather(u, order, true);
      }
      return;
    }
    if (order.phase === 'to') {
      if (!info.exists) {
        this.retargetGather(u, order, false);
        return;
      }
      order.kind = info.kind;
      const d = Math.hypot(u.x - info.x, u.y - info.y);
      const reach = info.isFarm ? 0.85 : 1.24;
      if (d <= reach) {
        order.phase = 'harvest';
        if (u.path.length) this.resetMotion(u);
        order.prefer = info.nodeType;
        return;
      }
      if (u.path.length === 0 && u.repathTimer <= 0) {
        u.repathTimer = 0.4;
        if (!this.moveTo(u, info.x, info.y)) {
          u.blockedTimer += 0.4;
          if (u.blockedTimer > 1.1) {
            if (!info.isFarm && d <= 1.72) {
              order.phase = 'harvest';
            } else if (u.team === 0) {
              u.blockedTimer = 0;
              this.retargetGather(u, order, true);
            } else {
              this.retargetGather(u, order, true);
            }
          }
        }
      }
      return;
    }
    if (order.phase === 'harvest') {
      this.faceUnitTo(u, info.x, info.y);
      u.carryType = info.kind;
      const mult = u.team === 1 ? this.profile.eco : 1;
      const rate = info.rate * mult;
      const take = Math.min(rate * dt, CARRY_CAPACITY - u.carry, info.amount);
      u.carry += take;
      let remaining = info.amount - take;
      if (info.isFarm) {
        const b = this.buildings.get(order.resourceId);
        if (b) {
          b.food = Math.max(0, b.food - take);
          remaining = b.food;
          if (b.food <= 0.001) {
            this.exhaustFarm(b);
          }
        }
      } else {
        const node = this.nodes.get(order.resourceId);
        if (node) {
          node.amount = Math.max(0, node.amount - take);
          remaining = node.amount;
          if (node.amount <= 0.001) this.exhaustNode(node);
        }
      }
      // Visible tool swing (strike -> windup -> strike) with resource chips, shake and dust on impact.
      if (u.attackAnim <= 0) {
        const swingDur = info.isFarm ? 0.58 : info.kind === 'wood' ? 0.62 : info.kind === 'gold' || info.kind === 'stone' ? 0.68 : 0.55;
        u.attackAnim = swingDur;
        u.attackAnimMax = swingDur;
        const node = info.isFarm ? undefined : this.nodes.get(order.resourceId);
        if (node) node.shake = 0.3;
        const wx = isoX(info.x, info.y);
        const wy = isoY(info.x, info.y);
        const rand = (a: number): number => (this.rng() - 0.5) * 2 * a;
        if (info.kind === 'wood') {
          for (let k = 0; k < 4; k++) {
            this.addParticle({
              x: wx + rand(14),
              y: wy - 32 + rand(8),
              z: 24 + this.rng() * 14,
              vx: rand(44),
              vy: -12 - this.rng() * 22,
              vz: 24 + this.rng() * 28,
              life: 0.42 + this.rng() * 0.22,
              maxLife: 0.64,
              size: 2.2 + this.rng() * 1.6,
              color: k === 0 ? '#c79a5e' : info.nodeType === 'pine' ? '#5d8250' : k % 2 ? '#84a249' : '#6f913f',
              alpha: 0.96,
              kind: 'leaf',
              grav: 115,
            });
          }
          this.addParticle({ x: wx + rand(6), y: wy - 22, z: 8, vx: 0, vy: -4, vz: 10, life: 0.4, maxLife: 0.4, size: 6 + this.rng() * 3, color: '#cdbb98', alpha: 0.38, kind: 'dust', grav: 8 });
        } else if (info.kind === 'gold') {
          for (let k = 0; k < 4; k++) {
            this.addParticle({
              x: wx + rand(15),
              y: wy - 27 + rand(8),
              z: 20 + this.rng() * 6,
              vx: rand(46),
              vy: -10 - this.rng() * 20,
              vz: 24 + this.rng() * 26,
              life: 0.32 + this.rng() * 0.18,
              maxLife: 0.5,
              size: 2.0 + this.rng() * 1.8,
              color: k === 0 ? '#fff3b0' : k % 2 ? '#ffe176' : '#f2b93e',
              alpha: 0.96,
              kind: 'spark',
              grav: 130,
            });
          }
        } else if (info.kind === 'stone') {
          for (let k = 0; k < 4; k++) {
            this.addParticle({
              x: wx + rand(15),
              y: wy - 25 + rand(8),
              z: 18 + this.rng() * 6,
              vx: rand(44),
              vy: -8 - this.rng() * 20,
              vz: 22 + this.rng() * 24,
              life: 0.34 + this.rng() * 0.2,
              maxLife: 0.54,
              size: 2.0 + this.rng() * 2.0,
              color: k === 0 ? '#e1e6ea' : k % 2 ? '#c4ccd2' : '#9aa4ad',
              alpha: 0.94,
              kind: 'debris',
              grav: 155,
            });
          }
          this.addParticle({ x: wx + rand(6), y: wy - 20, z: 8, vx: 0, vy: -4, vz: 9, life: 0.42, maxLife: 0.42, size: 7 + this.rng() * 3, color: '#d4cdc0', alpha: 0.34, kind: 'dust', grav: 8 });
        } else if (info.kind === 'food') {
          const farm = info.isFarm;
          const n = farm ? 5 : 4;
          for (let k = 0; k < n; k++) {
            this.addParticle({
              x: wx + (farm ? rand(30) : rand(14)),
              y: wy - (farm ? 12 : 22) + rand(8),
              z: (farm ? 14 : 18) + this.rng() * 8,
              vx: rand(farm ? 38 : 30),
              vy: -14 - this.rng() * 22,
              vz: 24 + this.rng() * 24,
              life: 0.48 + this.rng() * 0.26,
              maxLife: 0.76,
              size: 2.1 + this.rng() * 1.5,
              color: farm ? (k === 0 ? '#fff0a0' : k % 2 ? '#e8c45a' : '#c8983e') : k === 0 ? '#d94b42' : k % 2 ? '#7fa64c' : '#e6b94f',
              alpha: 0.95,
              kind: 'leaf',
              grav: farm ? 70 : 105,
            });
          }
        }
      }
      const full = u.carry >= CARRY_CAPACITY - 1e-4;
      if (full || remaining <= 0.001) {
        order.prefer = info.nodeType;
        this.resetMotion(u);
        if (remaining <= 0.001 && u.carry <= 0.01) {
          this.retargetGather(u, order, true);
        } else {
          order.phase = 'drop';
          order.dropId = undefined;
          u.attackAnim = 0;
        }
      }
      return;
    }
    if (order.phase === 'drop') {
      if (!u.carryType || u.carry <= 0.01) {
        order.phase = 'to';
        this.retargetGather(u, order, false);
        return;
      }
      let db = order.dropId !== undefined ? this.buildings.get(order.dropId) : undefined;
      if (!db || !db.alive || !db.constructed || !db.def.dropoff?.includes(u.carryType)) {
        const id = this.findDropoff(u.team, u.x, u.y, u.carryType);
        if (id === null) {
          // Nowhere to drop off; wait.
          if (u.team === 0 && u.repathTimer <= 0) {
            u.repathTimer = 2;
            this.toast('No drop-off site for your resources', 'warn');
          }
          this.resetMotion(u);
          return;
        }
        order.dropId = id;
        db = this.buildings.get(id)!;
        this.resetMotion(u);
      }
      const dd = this.distToFootprint(u.x, u.y, db);
      if (dd <= 1.15) {
        const amount = u.carry;
        const kind = u.carryType;
        const st = this.teams[u.team];
        st.resources[kind] += amount;
        st.gathered[kind] += amount;
        u.carry = 0;
        u.carryType = null;
        if (u.team === 0) {
          this.addText(db.x, db.y - 0.5, `+${Math.round(amount)}`, RESOURCE_COLORS[kind], 14);
          this.sound('deposit');
        }
        this.resetMotion(u);
        const prefer = order.prefer;
        const wantKind = order.kind;
        const next = this.findNearestResource(u.team, u.x, u.y, wantKind, prefer);
        if (next !== null) {
          u.order = { type: 'gather', resourceId: next, phase: 'to', kind: wantKind, prefer };
        } else {
          u.order = { type: 'idle' };
        }
        return;
      }
      if (db) this.faceUnitTo(u, db.x, db.y);
      if (u.path.length === 0 && u.repathTimer <= 0) {
        u.repathTimer = 0.4;
        if (!this.moveTo(u, db.x, db.y)) {
          u.blockedTimer += 0.4;
          if (u.blockedTimer > 1.2) {
            u.blockedTimer = 0;
            order.dropId = undefined;
          }
        }
      }
    }
  }

  retargetGather(u: Unit, order: Extract<Order, { type: 'gather' }>, excludeCurrent: boolean): void {
    const prefer = order.prefer;
    const next = this.findNearestResource(u.team, u.x, u.y, order.kind, prefer, excludeCurrent ? order.resourceId : undefined);
    if (next === null) {
      if (u.carry > 0.05 && u.carryType) {
        order.phase = 'drop';
        order.dropId = undefined;
      } else {
        this.resetMotion(u);
        u.order = { type: 'idle' };
      }
      return;
    }
    if (next === order.resourceId) {
      // keep current order; try to approach again
      this.resetMotion(u);
      order.phase = 'to';
      return;
    }
    this.resetMotion(u);
    u.order = { type: 'gather', resourceId: next, phase: 'to', kind: order.kind, prefer };
  }

  tickBuild(u: Unit, order: Extract<Order, { type: 'build' }>, dt: number): void {
    const b = this.buildings.get(order.targetId);
    if (!b || !b.alive) {
      this.resetMotion(u);
      u.order = { type: 'idle' };
      return;
    }
    if (b.constructed) {
      this.resetMotion(u);
      if (b.type === 'farm' && b.food > 0) u.order = { type: 'gather', resourceId: b.id, phase: 'to', kind: 'food' };
      else u.order = { type: 'idle' };
      return;
    }
    const d = this.distToFootprint(u.x, u.y, b);
    if (d <= 1.16) {
      if (u.path.length) this.resetMotion(u);
      this.faceUnitTo(u, b.x, b.y);
      b.buildProgress += dt;
      b.hp = Math.min(b.maxHp, b.hp + (b.maxHp * 0.85 * dt) / b.def.buildTime);
      if (u.attackAnim <= 0) {
        u.attackAnim = 0.5;
        u.attackAnimMax = 0.5;
        const ang = this.rng() * Math.PI * 2;
        const rr = b.size * (0.22 + this.rng() * 0.2);
        const px = b.x + Math.cos(ang) * rr;
        const py = b.y + Math.sin(ang) * rr;
        for (let k = 0; k < 4; k++) {
          const a2 = ang + (this.rng() - 0.5) * 1.6;
          this.addParticle({
            x: isoX(px, py) + (this.rng() - 0.5) * 6,
            y: isoY(px, py) - 16 - this.rng() * 22,
            vx: Math.cos(a2) * (18 + this.rng() * 26),
            vy: Math.sin(a2) * (10 + this.rng() * 14) - 10,
            vz: 22 + this.rng() * 24,
            life: 0.3 + this.rng() * 0.16,
            maxLife: 0.46,
            size: 2.0 + this.rng() * 1.6,
            color: k === 0 ? '#fff0c2' : this.rng() > 0.45 ? '#e8d4a6' : '#c7a26b',
            alpha: 0.94,
            kind: 'spark',
            grav: 150,
          });
        }
        // puff of stone dust where the hammer lands
        this.addParticle({ x: isoX(px, py), y: isoY(px, py) - 14, z: 6, vx: 0, vy: -3, vz: 8, life: 0.38, maxLife: 0.38, size: 6 + this.rng() * 3, color: '#d6cad2', alpha: 0.32, kind: 'dust', grav: 8 });
        if (this.rng() < 0.28) this.sound('hammer');
      }
      if (b.buildProgress >= b.def.buildTime) {
        this.completeBuilding(b);
        this.resetMotion(u);
        if (b.type === 'farm' && b.food > 0) u.order = { type: 'gather', resourceId: b.id, phase: 'to', kind: 'food' };
        else u.order = { type: 'idle' };
      }
      return;
    }
    if (u.path.length === 0 && u.repathTimer <= 0) {
      u.repathTimer = 0.4;
      if (!this.moveTo(u, b.x, b.y)) {
        u.blockedTimer += 0.4;
        if (u.blockedTimer > 1.2) {
          this.resetMotion(u);
          u.order = { type: 'idle' };
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  //  Building tick
  // ---------------------------------------------------------------------------
  tickBuilding(b: Building, dt: number): void {
    b.cooldown = Math.max(0, b.cooldown - dt);
    b.attackAnim = Math.max(0, b.attackAnim - dt);
    b.fxT += dt;
    if (!b.constructed) return;

    if (b.type === 'gate') {
      let wantOpen = 0;
      for (const u of this.units.values()) {
        if (u.alive && u.team === b.team && Math.hypot(u.x - b.x, u.y - b.y) < 2.1) {
          wantOpen = 1;
          break;
        }
      }
      const step = dt * 7;
      b.gateOpen = wantOpen > b.gateOpen ? Math.min(1, b.gateOpen + step) : Math.max(0, b.gateOpen - step);
    }

    if (b.aging) {
      b.aging.progress += dt;
      if (b.aging.progress >= b.aging.total) this.updateAgeComplete(b.team, b);
    }

    // training queue
    if (b.queue.length && !(b.type === 'towncenter' && b.aging)) {
      const q = b.queue[0];
      if (q.progress < q.total) q.progress = Math.min(q.total, q.progress + dt);
      if (q.progress >= q.total) {
        const def = UNIT_DEFS[q.unit];
        if (this.getPop(b.team) + def.pop <= this.getPopCap(b.team)) {
          const pref = b.rally ? { x: b.rally.x, y: b.rally.y } : null;
          const cell = this.findSpawnCell(b, pref);
          if (cell) {
            const u = this.spawnUnit(b.team, q.unit, cell.x, cell.y, false);
            b.queue.shift();
            if (b.rally) {
              if (q.unit === 'villager' && b.rally.resourceId !== undefined && this.gatherInfo(b.rally.resourceId).exists) {
                this.orderGather([u], b.rally.resourceId);
              } else {
                u.order = { type: 'move', x: b.rally.x, y: b.rally.y, attackMove: false };
              }
            }
            if (b.team === 0) this.sound('unitReady');
          }
        }
      }
    }

    // defensive arrows
    if (b.def.attack) {
      if (b.cooldown <= 0) {
        const target = this.findEnemyUnitInRange(b.team, b.x, b.y, b.def.attack.range);
        if (target) {
          b.cooldown = b.def.attack.cooldown;
          b.attackAnim = 0.32;
          const dmg = Math.round(b.def.attack.damage * (1 + this.teams[b.team].age * 0.2) * 100) / 100;
          const lift = b.type === 'towncenter' ? 78 : 92;
          this.fireProjectile(b.team, dmg, undefined, b.x, b.y, lift, target, target.def.mounted ? 34 : 24);
        } else {
          b.cooldown = 0.25;
        }
      }
    }

    // ambient smoke puffs from chimneys (visual particles owned by renderer, but we emit a few light puffs here)
    if ((b.type === 'towncenter' || b.type === 'house') && b.fxT > 1.1) {
      b.fxT = 0;
      this.addParticle({
        x: isoX(b.x, b.y) + (b.type === 'towncenter' ? 42 : 33),
        y: isoY(b.x, b.y) - (b.type === 'towncenter' ? 172 : 92),
        z: 0,
        vx: 6 + this.rng() * 8,
        vy: -10 - this.rng() * 6,
        vz: 14 + this.rng() * 8,
        life: 1.6 + this.rng() * 0.8,
        maxLife: 2.4,
        size: 5 + this.rng() * 4,
        color: '#d9d4c8',
        alpha: 0.26,
        kind: 'smoke',
        grav: -4,
      });
    }
  }

  // ---------------------------------------------------------------------------
  //  Movement & separation
  // ---------------------------------------------------------------------------
  moveUnits(dt: number): void {
    for (const u of this.units.values()) {
      if (!u.alive) continue;
      if (u.path.length === 0 || u.pathI >= u.path.length) {
        u.moving = false;
        continue;
      }
      // Attackers in range: path already cleared by order handler.
      const stepLen = u.speed * dt;
      let rem = stepLen;
      let moved = 0;
      let mvx = 0;
      let mvy = 0;
      const r = Math.min(0.19, Math.max(0.1, u.radius * 0.52));
      const team = u.team;
      const startFree = this.grid.isFreeAt(u.x, u.y, r, team);
      let guard = 0;
      while (rem > 1e-6 && u.pathI < u.path.length && guard++ < 4) {
        const wp = u.path[u.pathI];
        const dx = wp.x - u.x;
        const dy = wp.y - u.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.025) {
          u.pathI++;
          continue;
        }
        const step = Math.min(rem, d);
        const nx = u.x + (dx / d) * step;
        const ny = u.y + (dy / d) * step;
        let ok = false;
        if (this.grid.isFreeAt(nx, ny, r, team)) {
          u.x = nx;
          u.y = ny;
          ok = true;
        } else if (this.grid.isFreeAt(nx, u.y, r, team)) {
          u.x = nx;
          ok = true;
        } else if (this.grid.isFreeAt(u.x, ny, r, team)) {
          u.y = ny;
          ok = true;
        } else if (!startFree && this.grid.isWalkable(Math.floor(nx), Math.floor(ny), team)) {
          // Wedged against a structure edge (e.g. pushed there by a crowd): allow slipping out.
          u.x = nx;
          u.y = ny;
          ok = true;
        }
        if (!ok) break;
        rem -= step;
        moved += step;
        mvx += (dx / d) * step;
        mvy += (dy / d) * step;
        if (d - step < 0.025) {
          u.x = wp.x;
          u.y = wp.y;
          u.pathI++;
        }
      }
      if (moved > 1e-4) {
        u.walkTime += moved;
        u.stuckTime = 0;
        u.moving = true;
        u.dir = this.dirFromTileVec(mvx, mvy);
      } else {
        u.stuckTime += dt;
        u.moving = false;
      }
      if (u.pathI >= u.path.length) {
        u.path.length = 0;
        u.pathI = 0;
        u.moving = false;
      }
      if (u.stuckTime > 0.42) {
        u.stuckTime = 0;
        u.path.length = 0;
        u.pathI = 0;
        u.repathTimer = Math.max(u.repathTimer, 0.05);
      }
    }
  }

  dirFromTileVec(dx: number, dy: number): number {
    const sdx = dx - dy;
    const sdy = (dx + dy) * 0.5;
    const ang = Math.atan2(sdy, sdx);
    let d = Math.round(ang / (Math.PI / 4));
    return ((d % 8) + 8) % 8;
  }

  separateUnits(): void {
    const buckets = new Map<number, Unit[]>();
    const B = 2;
    for (const u of this.units.values()) {
      if (!u.alive) continue;
      const cx = Math.floor(u.x / B);
      const cy = Math.floor(u.y / B);
      const k = cx + cy * 64;
      let arr = buckets.get(k);
      if (!arr) buckets.set(k, (arr = []));
      arr.push(u);
    }
    for (const u of this.units.values()) {
      if (!u.alive) continue;
      const cx = Math.floor(u.x / B);
      const cy = Math.floor(u.y / B);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const arr = buckets.get(cx + ox + (cy + oy) * 64);
          if (!arr) continue;
          for (const v of arr) {
            if (v.id <= u.id || !v.alive) continue;
            const dx = v.x - u.x;
            const dy = v.y - u.y;
            const min = (u.radius + v.radius) * 0.92;
            const d2 = dx * dx + dy * dy;
            if (d2 >= min * min) continue;
            let d = Math.sqrt(d2);
            let nx: number;
            let ny: number;
            if (d < 1e-4) {
              const a = ((u.id * 17 + v.id * 31) % 360) * (Math.PI / 180);
              nx = Math.cos(a);
              ny = Math.sin(a);
              d = 0;
            } else {
              nx = dx / d;
              ny = dy / d;
            }
            const overlap = min - d;
            const push = Math.min(overlap * 0.5, 0.035);
            // Do not let separation push units through walls.
            const uPrefer = u.moving ? 0.35 : 0.5;
            const ux = u.x - nx * push * uPrefer * 2;
            const uy = u.y - ny * push * uPrefer * 2;
            const vx = v.x + nx * push * (v.moving ? 0.35 : 0.5) * 2;
            const vy = v.y + ny * push * (v.moving ? 0.35 : 0.5) * 2;
            if (this.grid.isFreeAt(ux, uy, u.radius * 0.46, u.team)) {
              u.x = ux;
              u.y = uy;
            }
            if (this.grid.isFreeAt(vx, vy, v.radius * 0.46, v.team)) {
              v.x = vx;
              v.y = vy;
            }
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  //  Projectiles, effects, update
  // ---------------------------------------------------------------------------
  updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const target = this.getEntity(p.targetId) as Unit | Building | undefined;
      if (!target || !target.alive || !(this.units.has(target.id) || this.buildings.has(target.id))) {
        this.projectiles.splice(i, 1);
        continue;
      }
      const isB = this.buildings.has(target.id);
      const tb = isB ? (target as Building) : (target as Unit);
      p.ex = isoX(tb.x, tb.y);
      p.ey = isoY(tb.x, tb.y) - p.hEnd;
      p.t += dt / p.dur;
      if (p.t >= 1) {
        this.projectiles.splice(i, 1);
        this.damageEntity(target, p.attack, p.team, p.bonus);
      }
    }
  }

  updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vz -= p.grav * dt;
      if (p.z < 0) {
        p.z = 0;
        p.vz = 0;
        p.vx *= 0.5;
        p.vy = 0;
      }
    }
    for (const n of this.nodes.values()) {
      if (n.shake > 0) n.shake = Math.max(0, n.shake - dt);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      this.texts[i].life -= dt;
      if (this.texts[i].life <= 0) this.texts.splice(i, 1);
    }
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      this.corpses[i].life -= dt;
      if (this.corpses[i].life <= 0) this.corpses.splice(i, 1);
    }
    for (let i = this.pings.length - 1; i >= 0; i--) {
      this.pings[i].age += dt;
      if (this.pings[i].age >= this.pings[i].life) this.pings.splice(i, 1);
    }
  }

  update(dt: number): void {
    if (this.ended) {
      this.updateEffects(dt);
      return;
    }
    this.time += dt;
    this.ai.tick(dt);
    for (const b of [...this.buildings.values()]) {
      if (b.alive) this.tickBuilding(b, dt);
    }
    for (const u of [...this.units.values()]) {
      if (u.alive) this.tickUnit(u, dt);
    }
    this.moveUnits(dt);
    this.separateUnits();
    this.updateProjectiles(dt);
    this.updateEffects(dt);
    this.visTimer -= dt;
    if (this.visTimer <= 0) {
      this.visTimer = 0.18;
      this.updateVisibility();
    }
    // Trivial stalemate elimination check
    if (!this.ended) this.checkElimination();
  }

  checkElimination(): void {
    for (const team of [0, 1] as TeamId[]) {
      if (this.getTC(team)) continue;
      this.endGame(team === 0 ? 1 : 0);
      return;
    }
  }

  // ---------------------------------------------------------------------------
  //  Starting workers
  // ---------------------------------------------------------------------------
  assignStartingWorkers(team: TeamId): void {
    const tc = this.getTC(team);
    if (!tc) return;
    const vills = [...this.units.values()].filter((u) => u.team === team && u.type === 'villager');
    if (vills.length < 5) return;
    const pick = (kind: ResourceKind, n: number): number[] => {
      const out: number[] = [];
      for (let i = 0; i < n; i++) {
        // find nth nearest distinct resource
        const cands: { id: number; d: number }[] = [];
        for (const node of this.nodes.values()) {
          if (node.alive && node.resKind === kind) cands.push({ id: node.id, d: Math.hypot(node.x - tc.x, node.y - tc.y) });
        }
        cands.sort((a, b) => a.d - b.d);
        const node = cands.find((c) => !out.includes(c.id));
        if (node) out.push(node.id);
      }
      return out;
    };
    const berries = pick('food', 2);
    const trees = pick('wood', 2);
    const gold = pick('gold', 1);
    const jobs: [Unit, number][] = [];
    if (berries[0]) jobs.push([vills[0], berries[0]]);
    if (trees[0]) jobs.push([vills[1], trees[0]]);
    if (trees[1]) jobs.push([vills[2], trees[1]]);
    if (gold[0]) jobs.push([vills[3], gold[0]]);
    if (berries[1] ?? berries[0]) jobs.push([vills[4], berries[1] ?? berries[0]]);
    for (const [u, resId] of jobs) this.orderGather([u], resId);
  }

  // ---------------------------------------------------------------------------
  //  Save / load
  // ---------------------------------------------------------------------------
  toSave(): GameSave {
    const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
    const units: SavedUnit[] = [];
    for (const u of this.units.values()) {
      if (!u.alive) continue;
      units.push({
        id: u.id,
        team: u.team,
        type: u.type,
        x: u.x,
        y: u.y,
        hp: u.hp,
        maxHp: u.maxHp,
        attack: u.attack,
        armor: u.armor,
        speed: u.speed,
        vision: u.vision,
        order: clone(u.order),
        path: u.path.map((p) => ({ x: p.x, y: p.y })),
        pathI: u.pathI,
        goalX: u.goalX,
        goalY: u.goalY,
        repathTimer: u.repathTimer,
        blockedTimer: u.blockedTimer,
        stuckTime: u.stuckTime,
        dir: u.dir,
        walkTime: u.walkTime,
        moving: u.moving,
        attackAnim: u.attackAnim,
        attackAnimMax: u.attackAnimMax,
        cooldown: u.cooldown,
        carry: u.carry,
        carryType: u.carryType,
        gatherFx: u.gatherFx,
        acquireTimer: u.acquireTimer,
        attackMoveGoal: u.attackMoveGoal ? { x: u.attackMoveGoal.x, y: u.attackMoveGoal.y } : null,
        lastDamagedAt: u.lastDamagedAt,
        ageTrained: u.ageTrained,
      });
    }
    const buildings: SavedBuilding[] = [];
    for (const b of this.buildings.values()) {
      if (!b.alive) continue;
      buildings.push({
        id: b.id,
        team: b.team,
        type: b.type,
        sx: b.sx,
        sy: b.sy,
        hp: b.hp,
        maxHp: b.maxHp,
        armor: b.armor,
        constructed: b.constructed,
        buildProgress: b.buildProgress,
        queue: b.queue.map((q) => ({ unit: q.unit, progress: q.progress, total: q.total })),
        rally: b.rally ? { x: b.rally.x, y: b.rally.y, resourceId: b.rally.resourceId } : null,
        cooldown: b.cooldown,
        aging: b.aging ? { progress: b.aging.progress, total: b.aging.total } : null,
        food: b.food,
        lastDamagedAt: b.lastDamagedAt,
        attackAnim: b.attackAnim,
        fxT: b.fxT,
        gateOpen: b.gateOpen,
      });
    }
    const nodes: SavedNode[] = [];
    for (const n of this.nodes.values()) {
      if (!n.alive) continue;
      nodes.push({ id: n.id, kind: n.kind, cellX: n.cellX, cellY: n.cellY, amount: n.amount, maxAmount: n.maxAmount, variant: n.variant });
    }
    return {
      version: 1,
      seed: this.seed,
      difficulty: this.difficulty,
      time: this.time,
      nextId: this.nextId,
      teams: JSON.parse(JSON.stringify(this.teams)) as [TeamState, TeamState],
      teamPop: [this.teamPop[0], this.teamPop[1]],
      explored: bytesToBase64(this.explored),
      nodes,
      remnants: this.remnants.map((r) => ({ ...r })),
      buildings,
      units,
      selectedIds: [...this.selectedIds],
      lastAlertAt: this.lastAlertAt,
      ai: this.ai.serialize(),
    };
  }

  loadFromData(save: GameSave): void {
    if (!save || save.version !== 1) throw new Error('Unsupported save version');
    if (this.seed !== save.seed) {
      this.seed = save.seed;
      this.map = generateMap(this.seed);
      this.grid = new Grid();
      for (let i = 0; i < N * N; i++) if (this.map.water[i]) this.grid.terrain[i] = 1;
    }
    const diffKey: DifficultyKey = save.difficulty && DIFFICULTIES[save.difficulty] ? save.difficulty : 'knight';
    this.difficulty = diffKey;
    this.profile = DIFFICULTIES[diffKey];
    this.opts = { ...this.opts, difficulty: diffKey, seed: save.seed, save: undefined };
    this.rng = mulberry32(this.seed + 1337);

    const mkTeam = (t: Partial<TeamState> | undefined): TeamState => ({
      resources: { ...emptyRes(), ...(t?.resources ?? {}) },
      age: clamp(Math.round(t?.age ?? 0), 0, 3),
      gathered: { ...emptyRes(), ...(t?.gathered ?? {}) },
      unitsTrained: t?.unitsTrained ?? 0,
      unitsLost: t?.unitsLost ?? 0,
      enemiesKilled: t?.enemiesKilled ?? 0,
      buildingsBuilt: t?.buildingsBuilt ?? 0,
      buildingsLost: t?.buildingsLost ?? 0,
    });
    this.teams = [mkTeam(save.teams?.[0]), mkTeam(save.teams?.[1])];

    this.units.clear();
    this.buildings.clear();
    this.nodes.clear();
    this.remnants = [];
    this.projectiles = [];
    this.particles = [];
    this.texts = [];
    this.corpses = [];
    this.pings = [];
    this.placing = null;
    this.attackMoveMode = false;
    this.visible.fill(0);
    this.explored.fill(0);
    this.prevVisible.fill(0);
    this.prevExplored.fill(0);
    this.grid.nodes.fill(0);
    this.grid.buildings.fill(0);
    this.grid.gates.fill(0);

    try {
      const exp = base64ToBytes(save.explored ?? '');
      if (exp.length === N * N) this.explored.set(exp);
    } catch {
      /* malformed fog data: start unexplored, visibility will reveal the base */
    }

    let maxId = 0;
    for (const nd of save.nodes ?? []) {
      const def = NODE_DEFS[nd.kind];
      if (!def || !this.grid.inBounds(nd.cellX, nd.cellY)) continue;
      const node: ResourceNode = {
        id: nd.id,
        kind: nd.kind,
        resKind: def.res,
        name: def.name,
        rate: def.rate,
        x: nd.cellX + 0.5,
        y: nd.cellY + 0.5,
        cellX: nd.cellX,
        cellY: nd.cellY,
        amount: Math.max(0, nd.amount),
        maxAmount: nd.maxAmount ?? def.amount,
        variant: nd.variant ?? 0,
        alive: true,
        shake: 0,
      };
      this.nodes.set(node.id, node);
      if (def.blocks) this.grid.setNode(nd.cellX, nd.cellY, 1);
      if (node.id > maxId) maxId = node.id;
    }
    for (const r of save.remnants ?? []) {
      if (r && Number.isFinite(r.x) && Number.isFinite(r.y)) this.remnants.push({ x: r.x, y: r.y, kind: r.kind, variant: r.variant ?? 0 });
    }

    for (const bd of save.buildings ?? []) {
      const def = BUILDING_DEFS[bd.type];
      if (!def) continue;
      const b: Building = {
        id: bd.id,
        team: bd.team,
        type: bd.type,
        def,
        sx: bd.sx,
        sy: bd.sy,
        size: def.size,
        x: bd.sx + def.size / 2,
        y: bd.sy + def.size / 2,
        hp: clamp(bd.hp ?? def.hp, 1, def.hp),
        maxHp: def.hp,
        armor: def.armor,
        constructed: !!bd.constructed,
        buildProgress: bd.buildProgress ?? (bd.constructed ? def.buildTime : 0),
        alive: true,
        queue: (bd.queue ?? []).map((q) => ({ unit: q.unit, progress: q.progress, total: q.total || UNIT_DEFS[q.unit]?.trainTime || 1 })),
        rally: bd.rally ? { x: bd.rally.x, y: bd.rally.y, resourceId: bd.rally.resourceId } : null,
        cooldown: bd.cooldown ?? 0.4,
        aging: bd.aging ? { progress: bd.aging.progress, total: bd.aging.total } : null,
        food: bd.food ?? def.food ?? 0,
        lastDamagedAt: bd.lastDamagedAt ?? -99,
        attackAnim: 0,
        fxT: 0,
        gateOpen: bd.gateOpen ?? 0,
      };
      this.buildings.set(b.id, b);
      if (def.blocks) this.markFootprint(b, 1);
      if (b.id > maxId) maxId = b.id;
    }

    this.teamPop = [0, 0];
    for (const ud of save.units ?? []) {
      const def = UNIT_DEFS[ud.type];
      if (!def) continue;
      const order: Order = ud.order ? (JSON.parse(JSON.stringify(ud.order)) as Order) : { type: 'idle' };
      const u: Unit = {
        id: ud.id,
        team: ud.team,
        type: ud.type,
        def,
        x: ud.x,
        y: ud.y,
        radius: def.radius,
        hp: clamp(ud.hp ?? def.hp, 1, ud.maxHp ?? def.hp),
        maxHp: ud.maxHp ?? def.hp,
        attack: ud.attack ?? def.attack,
        armor: ud.armor ?? def.armor,
        speed: ud.speed ?? def.speed,
        vision: ud.vision ?? def.vision,
        alive: true,
        order,
        path: Array.isArray(ud.path) ? ud.path.map((p) => ({ x: p.x, y: p.y })) : [],
        pathI: ud.pathI ?? 0,
        goalX: ud.goalX ?? -999,
        goalY: ud.goalY ?? -999,
        repathTimer: ud.repathTimer ?? 0,
        blockedTimer: ud.blockedTimer ?? 0,
        stuckTime: ud.stuckTime ?? 0,
        dir: ud.dir ?? 2,
        walkTime: ud.walkTime ?? 0,
        moving: false,
        attackAnim: 0,
        attackAnimMax: ud.attackAnimMax ?? (def.projectile ? 0.42 : 0.34),
        cooldown: ud.cooldown ?? 0,
        carry: ud.carry ?? 0,
        carryType: ud.carryType ?? null,
        gatherFx: ud.gatherFx ?? 0,
        acquireTimer: ud.acquireTimer ?? 0,
        attackMoveGoal: ud.attackMoveGoal ? { x: ud.attackMoveGoal.x, y: ud.attackMoveGoal.y } : null,
        lastDamagedAt: ud.lastDamagedAt ?? -99,
        ageTrained: ud.ageTrained ?? 0,
      };
      this.units.set(u.id, u);
      this.teamPop[u.team]++;
      if (u.id > maxId) maxId = u.id;
    }

    this.nextId = Math.max(save.nextId ?? 1, maxId + 1);
    this.time = save.time ?? 0;
    this.ended = false;
    this.winner = null;
    this.selectedIds = (save.selectedIds ?? []).filter((id) => this.units.has(id) || this.buildings.has(id));
    this.selectionVersion++;
    this.selectionDirty = true;
    this.lastAlertAt = save.lastAlertAt ?? this.time;
    this.ai = new AIController(this, 1, this.profile);
    if (save.ai) this.ai.restore(save.ai);

    // Fog: keep explored area, reveal fresh surroundings around current units/structures.
    this.prevVisible.fill(0);
    this.prevExplored.set(this.explored);
    this.updateVisibility();
    this.visVersion++;
    this.fogDirty = true;
    this.visTimer = 0.18;
  }

  // ---------------------------------------------------------------------------
  //  UI helpers
  // ---------------------------------------------------------------------------
  getGatherCounts(team: TeamId): Record<ResourceKind, number> {
    const out: Record<ResourceKind, number> = { food: 0, wood: 0, gold: 0, stone: 0 };
    for (const u of this.units.values()) {
      if (!u.alive || u.team !== team || u.type !== 'villager') continue;
      if (u.order.type === 'gather') {
        const info = this.gatherInfo(u.order.resourceId);
        if (info.exists) out[info.kind]++;
        else if (u.carryType) out[u.carryType]++;
      }
    }
    return out;
  }

  unitStatus(u: Unit): string {
    const o = u.order;
    switch (o.type) {
      case 'idle':
        return 'Idle';
      case 'move':
        return o.attackMove ? 'Marching to war' : 'Moving';
      case 'attack': {
        const t = this.getEntity(o.targetId);
        if (!t) return 'In combat';
        if (this.buildings.has(t.id)) return `Attacking ${(t as Building).def.name}`;
        return `Attacking ${(t as Unit).def.name}`;
      }
      case 'build': {
        const b = this.buildings.get(o.targetId);
        return b ? `Building ${b.def.name}` : 'Building';
      }
      case 'gather': {
        const name = RESOURCE_NAMES[o.kind];
        if (o.phase === 'harvest') return o.kind === 'food' ? 'Harvesting food' : `Gathering ${name.toLowerCase()}`;
        if (o.phase === 'drop') return `Carrying ${name.toLowerCase()} home`;
        return `Heading to ${o.kind === 'food' ? 'food' : name.toLowerCase()}`;
      }
    }
  }
}

// re-export for convenience in other modules
export type { ResourceNode as GameResourceNode };
export { fromIso, isoX, isoY };
