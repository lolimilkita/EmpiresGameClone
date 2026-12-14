import {
  AGE_DEFS,
  BUILDING_DEFS,
  UNIT_DEFS,
  canAfford,
  type BuildingType,
  type DifficultyDef,
  type ResAmounts,
  type ResourceKind,
  type TeamId,
  type UnitType,
} from './config';
import type { AISaveData, Building, Game, Unit } from './game';

interface KindCounts {
  food: number;
  wood: number;
  gold: number;
  stone: number;
}

export class AIController {
  g: Game;
  team: TeamId;
  profile: DifficultyDef;
  timer = 0.25;
  saving = false;
  nextAttackAt: number;
  waveThreshold: number;
  lastDefendAt = -99;
  barracksCounter = 0;
  stableCounter = 0;
  waveCount = 0;
  fortified = false;
  fortifyCooldown = 0;

  constructor(g: Game, team: TeamId, profile: DifficultyDef) {
    this.g = g;
    this.team = team;
    this.profile = profile;
    this.nextAttackAt = profile.firstAttack;
    this.waveThreshold = profile.firstWave;
  }

  init(): void {
    // Starting villagers already receive basic gathering orders from the game.
  }

  serialize(): AISaveData {
    return {
      nextAttackAt: this.nextAttackAt,
      waveThreshold: this.waveThreshold,
      lastDefendAt: this.lastDefendAt,
      barracksCounter: this.barracksCounter,
      stableCounter: this.stableCounter,
      waveCount: this.waveCount,
      fortified: this.fortified,
      fortifyCooldown: this.fortifyCooldown,
    };
  }

  restore(data: AISaveData): void {
    this.nextAttackAt = data.nextAttackAt ?? this.nextAttackAt;
    this.waveThreshold = data.waveThreshold ?? this.waveThreshold;
    this.lastDefendAt = data.lastDefendAt ?? this.lastDefendAt;
    this.barracksCounter = data.barracksCounter ?? 0;
    this.stableCounter = data.stableCounter ?? 0;
    this.waveCount = data.waveCount ?? 0;
    this.fortified = !!data.fortified;
    this.fortifyCooldown = data.fortifyCooldown ?? 0;
    this.timer = 0.35;
    if (!this.fortified) {
      for (const b of this.g.buildings.values()) {
        if (b.alive && b.team === this.team && (b.def.wall || b.def.gate)) {
          this.fortified = true;
          break;
        }
      }
    }
  }

  /** Raises a short 5-segment wall-and-gate line on the approach to the rival keep. */
  private tryFortify(tc: Building, baseX: number, baseY: number): boolean {
    const g = this.g;
    const st = g.teams[this.team];
    const cost = { stone: 22, wood: 10 };
    if (st.resources.stone < cost.stone || st.resources.wood < cost.wood) return false;
    const playerTC = g.getTC(0);
    let dx = (playerTC ? playerTC.x : 25.5) - baseX;
    let dy = (playerTC ? playerTC.y : 25.5) - baseY;
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl;
    dy /= dl;
    const PATTERN_A: [number, number][] = [[-1, 1], [0, 1], [0, 0], [0, -1], [1, -1]];
    const PATTERN_B: [number, number][] = [[-1, -1], [-1, 0], [0, 0], [1, 0], [1, 1]];
    const pattern = dx * dy > 0 ? PATTERN_A : PATTERN_B;
    for (let rad = 4.4; rad <= 7.6; rad += 0.8) {
      for (const side of [0, 1, -1, 2, -2, 3, -3]) {
        const gx = Math.round(baseX + dx * rad - dy * side * 0.8);
        const gy = Math.round(baseY + dy * rad + dx * side * 0.8);
        const cells: { x: number; y: number; type: 'wall' | 'gate' }[] = [];
        let ok = true;
        for (let i = 0; i < pattern.length; i++) {
          const cx = gx + pattern[i][0];
          const cy = gy + pattern[i][1];
          const type = i === 2 ? 'gate' : 'wall';
          if (!g.canPlace(type, this.team, cx, cy, false, true)) {
            ok = false;
            break;
          }
          cells.push({ x: cx, y: cy, type });
        }
        if (!ok) continue;
        let placed = 0;
        for (const c of cells) {
          if (g.aiPlace(this.team, c.type, c.x, c.y)) placed++;
        }
        if (placed === cells.length) return true;
        // Should not happen after validation, but do not leave half a fortification behind.
        return placed > 0;
      }
    }
    return false;
  }

  tick(dt: number): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.35;
    this.think();
  }

  think(): void {
    const g = this.g;
    if (g.ended) return;
    const tc = g.getTC(this.team);
    if (!tc) return;
    const st = g.teams[this.team];
    const res = st.resources;
    const age = st.age;
    const baseX = tc.x;
    const baseY = tc.y;

    const vils: Unit[] = [];
    const army: Unit[] = [];
    for (const u of g.units.values()) {
      if (!u.alive || u.team !== this.team) continue;
      if (u.type === 'villager') vils.push(u);
      else army.push(u);
    }

    const ageTime = age < 3 ? this.profile.ageTimes[age] : Infinity;
    const adv = age < 3 ? AGE_DEFS[age].advance! : null;
    const saveLead = age === 0 ? 32 : 20;
    const firstWaveUnderway = this.waveCount > 0 || g.time >= ageTime + 15;
    this.saving = !!adv && !tc.aging && g.time >= ageTime - saveLead && (age > 0 || firstWaveUnderway);

    const canSpend = (cost: Partial<ResAmounts>, essential = false): boolean => {
      if (!canAfford(res, cost)) return false;
      if (!essential && this.saving && adv) {
        for (const k of ['food', 'wood', 'gold', 'stone'] as ResourceKind[]) {
          const c = cost[k] ?? 0;
          if (c > 0 && res[k] - c < adv.cost[k] - 1e-6) return false;
        }
      }
      return true;
    };

    // ---- Age advancement takes priority when affordable ----
    if (adv && !tc.aging && g.time >= ageTime && vils.length >= 5 && canAfford(res, adv.cost)) {
      if (g.startAgeAdvance(this.team)) this.saving = false;
    }

    const countType = (type: BuildingType, includeUnbuilt = true): number => {
      let n = 0;
      for (const b of g.buildings.values()) {
        if (b.alive && b.team === this.team && b.type === type && (includeUnbuilt || b.constructed)) n++;
      }
      return n;
    };
    const findOne = (type: BuildingType, constructed = false): Building | null => {
      for (const b of g.buildings.values()) {
        if (b.alive && b.team === this.team && b.type === type && (!constructed || b.constructed)) return b;
      }
      return null;
    };
    const findSpot = (type: BuildingType, ax: number, ay: number, rMin: number, rMax: number): { sx: number; sy: number } | null => {
      const size = BUILDING_DEFS[type].size;
      const cands: { dx: number; dy: number; d: number; jitter: number }[] = [];
      for (let dy = -Math.ceil(rMax); dy <= Math.ceil(rMax); dy++) {
        for (let dx = -Math.ceil(rMax); dx <= Math.ceil(rMax); dx++) {
          const d = Math.hypot(dx, dy);
          if (d < rMin || d > rMax) continue;
          cands.push({ dx, dy, d, jitter: g.rng() * 0.8 });
        }
      }
      cands.sort((a, b) => a.d + a.jitter - (b.d + b.jitter));
      for (const c of cands) {
        const sx = Math.round(ax + c.dx - size / 2);
        const sy = Math.round(ay + c.dy - size / 2);
        if (g.canPlace(type, this.team, sx, sy, false, true)) return { sx, sy };
      }
      return null;
    };
    let placements = 0;
    let houseQueued = false;

    const tryPlace = (type: BuildingType, spot: { sx: number; sy: number } | null): Building | null => {
      if (!spot) return null;
      const b = g.aiPlace(this.team, type, spot.sx, spot.sy);
      if (b) placements++;
      return b;
    };

    // ---- 1. Housing ----
    const pop = g.getPop(this.team);
    const cap = g.getPopCap(this.team);
    const queuedAll = g.pendingPop(this.team);
    if (cap < 80 && pop + queuedAll >= cap - 1 && countType('house', true) <= countType('house', false) && canAfford(res, BUILDING_DEFS.house.cost)) {
      let spot = findSpot('house', baseX, baseY, 3.3, 6.8);
      if (!spot) spot = findSpot('house', baseX, baseY, 6.8, 9.5);
      if (tryPlace('house', spot)) houseQueued = true;
    }

    // ---- 2. Barracks first for defense ----
    if (countType('barracks') === 0 && placements < 2 && canSpend(BUILDING_DEFS.barracks.cost)) {
      let spot = findSpot('barracks', baseX, baseY, 4.6, 7.4);
      if (!spot) spot = findSpot('barracks', baseX, baseY, 7.4, 10);
      tryPlace('barracks', spot);
    }

    // ---- 3. Farms when the larder needs them ----
    const mill = findOne('mill');
    let berriesNear = 0;
    for (const n of g.nodes.values()) {
      if (n.alive && n.kind === 'berry' && Math.hypot(n.x - baseX, n.y - baseY) < 13) berriesNear++;
    }
    const farms = countType('farm', true);
    let farmGoal = Math.min(5, Math.floor(Math.max(0, vils.length - 5) / 3.2) + (berriesNear === 0 ? 2 : 0));
    if (farmGoal < 1 && vils.length >= 8) farmGoal = 1;
    if (farms < farmGoal && canAfford(res, BUILDING_DEFS.farm.cost)) {
      const anchor = mill ? { x: mill.x, y: mill.y } : { x: baseX, y: baseY };
      let spot = findSpot('farm', anchor.x, anchor.y, 2.6, 5.8);
      if (!spot && mill) spot = findSpot('farm', baseX, baseY, 3, 6.8);
      tryPlace('farm', spot);
    }

    // ---- 4. Windmill ----
    if (!mill && countType('mill') === 0 && vils.length >= 7 && placements < 2 && canSpend(BUILDING_DEFS.mill.cost)) {
      let spot = findSpot('mill', baseX, baseY, 3.4, 5.8);
      if (!spot) spot = findSpot('mill', baseX, baseY, 5.8, 8);
      tryPlace('mill', spot);
    }

    // ---- 5. Military structures once in Feudal Age ----
    if (age >= 1) {
      const archery = countType('archery');
      const stable = countType('stable');
      if (archery === 0 && placements < 3 && canSpend(BUILDING_DEFS.archery.cost)) {
        let spot = findSpot('archery', baseX, baseY, 4.8, 7.8);
        if (!spot) spot = findSpot('archery', baseX, baseY, 7.8, 10.5);
        tryPlace('archery', spot);
      }
      if (stable === 0 && placements < 3 && canSpend(BUILDING_DEFS.stable.cost)) {
        let spot = findSpot('stable', baseX, baseY, 4.8, 8);
        if (!spot) spot = findSpot('stable', baseX, baseY, 8, 10.5);
        tryPlace('stable', spot);
      }
      const towers = countType('tower');
      if (towers < this.profile.towerLimit && placements < 3 && canSpend(BUILDING_DEFS.tower.cost)) {
        const dirX = 25.5 - baseX;
        const dirY = 25.5 - baseY;
        const dl = Math.hypot(dirX, dirY) || 1;
        const tx = baseX + (dirX / dl) * 4.2;
        const ty = baseY + (dirY / dl) * 4.2;
        let spot = findSpot('tower', tx, ty, 0, 2.6);
        if (!spot) spot = findSpot('tower', baseX, baseY, 4.2, 7);
        tryPlace('tower', spot);
      }
    }

    // ---- 5b. A short wall-and-gate line once the realm is prospering ----
    if (
      age >= 1 &&
      !this.saving &&
      !this.fortified &&
      g.time >= this.fortifyCooldown &&
      countType('wall') + countType('gate') === 0 &&
      placements < 3 &&
      res.stone >= 22 &&
      res.wood >= 10
    ) {
      if (this.tryFortify(tc, baseX, baseY)) {
        this.fortified = true;
        placements += 5;
      } else {
        this.fortifyCooldown = g.time + 7;
      }
    }

    // ---- 6. Production ----
    // Villagers come first: the rival commander keeps 50 food in hand for the next villager
    // before spending food on soldiers, so the economy keeps compounding.
    const pendingVils = g.pendingVillagers(this.team);
    const vilGoal = Math.min(this.profile.vilTarget, 6 + Math.floor(g.time / 20));
    const wantMoreVils = !this.saving && vils.length + pendingVils < vilGoal;
    // Just before the first warband marches, make sure the larder fills for soldiers.
    const homeArmyCount = army.filter((u) => Math.hypot(u.x - baseX, u.y - baseY) < 10.5).length;
    const needArmyForFirstWave = this.waveCount === 0 && g.time >= this.profile.firstAttack - 28 && homeArmyCount < this.waveThreshold;
    if (!tc.aging && vils.length + pendingVils < vilGoal && (!needArmyForFirstWave || res.food >= 130)) {
      const c = UNIT_DEFS.villager.cost;
      const tcLimit = wantMoreVils && res.food >= 140 ? 2 : 1;
      if (tc.queue.length < tcLimit && canSpend(c, false) && g.getPop(this.team) + g.pendingPop(this.team) + 1 <= g.getPopCap(this.team)) {
        g.queueUnit(tc.id, 'villager', true);
      }
    }
    for (const b of g.buildings.values()) {
      if (!b.alive || b.team !== this.team || !b.constructed || !b.def.trains) continue;
      if (b.id === tc.id) continue;
      const limit = wantMoreVils || this.saving ? 1 : res.food > 160 && cap - pop >= 2 ? 2 : 1;
      if (b.queue.length >= limit) continue;
      let choices: UnitType[] = [];
      if (b.type === 'barracks') {
        choices = this.barracksCounter % 3 === 2 ? ['spearman', 'swordsman'] : ['swordsman', 'spearman'];
      } else if (b.type === 'archery') {
        choices = ['archer'];
      } else if (b.type === 'stable') {
        choices = age >= 2 && this.stableCounter % 2 === 0 ? ['knight', 'scout'] : ['scout', 'knight'];
      }
      const canQueueType = (ut: UnitType): boolean => {
        const def = UNIT_DEFS[ut];
        if (age < def.minAge) return false;
        if (!canSpend(def.cost, false)) return false;
        // Keep the next villager's food untouched while the town is still growing.
        if (wantMoreVils && !needArmyForFirstWave && res.food - def.cost.food < 50) return false;
        if (g.getPop(this.team) + g.pendingPop(this.team) + def.pop > g.getPopCap(this.team)) return false;
        return true;
      };
      const choice = choices.find(canQueueType);
      if (!choice) continue;
      if (g.queueUnit(b.id, choice, true)) {
        if (b.type === 'barracks') this.barracksCounter++;
        if (b.type === 'stable') this.stableCounter++;
      }
    }

    // ---- 7. Workers: builders first, then idle hands ----
    const gatherCounts = (): KindCounts => {
      const c: KindCounts = { food: 0, wood: 0, gold: 0, stone: 0 };
      for (const v of vils) {
        if (!v.alive) continue;
        if (v.order.type === 'gather') {
          const info = g.gatherInfo(v.order.resourceId);
          if (info.exists) c[info.kind]++;
          else if (v.carryType) c[v.carryType]++;
        }
      }
      return c;
    };
    const idleVils = (): Unit[] => vils.filter((v) => v.alive && v.order.type === 'idle');

    // Assign builders to any foundations that lack one.
    const foundations: Building[] = [];
    for (const b of g.buildings.values()) {
      if (b.alive && b.team === this.team && !b.constructed) foundations.push(b);
    }
    foundations.sort((a, b) => a.buildProgress - b.buildProgress);
    for (const f of foundations) {
      let workers = 0;
      for (const v of vils) if (v.alive && v.order.type === 'build' && v.order.targetId === f.id) workers++;
      if (workers > 0) continue;
      const idle = idleVils();
      let donor: Unit | null = null;
      if (idle.length) {
        donor = idle[0];
      } else {
        const counts = gatherCounts();
        // Pull from the most numerous role (wood on ties) as long as the economy keeps moving.
        const order: ResourceKind[] = ['wood', 'food', 'gold', 'stone'];
        let bestKind: ResourceKind | null = null;
        let bestCount = 1;
        for (const k of order) {
          if (counts[k] > bestCount) {
            bestCount = counts[k];
            bestKind = k;
          }
        }
        if (bestKind) {
          const cands = vils.filter((v) => v.alive && v.order.type === 'gather' && g.gatherInfo(v.order.resourceId).kind === bestKind && v.order.resourceId !== f.id);
          cands.sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y));
          donor = cands[0] ?? null;
        }
      }
      if (donor) g.orderBuild([donor.id], f.id);
    }

    // Assign remaining idle villagers to the role with the greatest shortfall.
    let idle = idleVils();
    if (idle.length) {
      let builders = 0;
      for (const v of vils) if (v.alive && v.order.type === 'build') builders++;
      const totalWorkers = Math.max(1, vils.length - builders);
      const desired: KindCounts = {
        food: Math.ceil(totalWorkers * 0.4),
        wood: Math.ceil(totalWorkers * 0.34),
        gold: Math.max(1, Math.ceil(totalWorkers * 0.18)),
        stone: vils.length >= 12 ? 1 : 0,
      };
      const counts = gatherCounts();
      for (const v of idle) {
        if (!v.alive || v.order.type !== 'idle') continue;
        const kinds: ResourceKind[] = ['food', 'wood', 'gold', 'stone'];
        kinds.sort((a, b) => counts[a] / Math.max(1, desired[a]) - counts[b] / Math.max(1, desired[b]));
        let assigned = false;
        for (const k of kinds) {
          if (counts[k] >= desired[k]) continue;
          const id = g.findNearestResource(this.team, v.x, v.y, k);
          if (id !== null) {
            if (g.orderGather([v], id) > 0) {
              counts[k]++;
              assigned = true;
              break;
            }
          }
        }
        if (!assigned) {
          // Any available job fallback (food first, then wood, then any)
          for (const k of ['food', 'wood', 'gold', 'stone'] as ResourceKind[]) {
            const id = g.findNearestResource(this.team, v.x, v.y, k);
            if (id !== null && g.orderGather([v], id) > 0) break;
          }
        }
      }
    }

    // ---- 8. Defense & attack waves ----
    let threat: { x: number; y: number } | null = null;
    let threatD = Infinity;
    for (const u of g.units.values()) {
      if (!u.alive || u.team === this.team) continue;
      let dMin = Math.hypot(u.x - baseX, u.y - baseY);
      if (dMin < 15) {
        for (const b of g.buildings.values()) {
          if (!b.alive || b.team !== this.team) continue;
          const db = Math.hypot(u.x - b.x, u.y - b.y) - b.size * 0.5;
          if (db < dMin) dMin = db;
        }
      }
      if (dMin < 10.5 && dMin < threatD) {
        threatD = dMin;
        threat = { x: u.x, y: u.y };
      }
    }
    // Also react immediately if one of our buildings was just struck.
    if (!threat) {
      for (const b of g.buildings.values()) {
        if (b.alive && b.team === this.team && g.time - b.lastDamagedAt < 2.6) {
          threat = { x: b.x, y: b.y };
          break;
        }
      }
    }
    if (threat) {
      if (g.time - this.lastDefendAt > 1.7) {
        this.lastDefendAt = g.time;
        const defenders = army.filter((u) => u.alive && Math.hypot(u.x - baseX, u.y - baseY) < 15);
        if (defenders.length) g.orderAttackMove(defenders, threat.x, threat.y);
      }
    } else {
      const homeArmy = army.filter((u) => u.alive && Math.hypot(u.x - baseX, u.y - baseY) < 10.5);
      if (g.time >= this.nextAttackAt && homeArmy.length >= this.waveThreshold) {
        const target = g.getTC(0) ?? this.nearestPlayerBuilding(baseX, baseY);
        if (target) {
          // Send the warband that was promised; the rest of the garrison stays home.
          const party = homeArmy.slice(0, Math.max(this.waveThreshold, this.waveCount === 0 ? this.profile.firstWave : 0));
          g.orderAttackMove(party, target.x, target.y + 1.4);
          this.nextAttackAt = g.time + this.profile.waveInterval;
          this.waveThreshold = Math.min(12, this.waveThreshold + this.profile.waveGrow);
          this.waveCount++;
          if (this.profile.warnsWaves) {
            g.emit({ type: 'toast', text: 'A Crimson warband marches on your town!', tone: 'danger' });
            g.sound('warhorn');
            g.addPing(baseX, baseY, '#ff6b5c', 3.2);
          }
        }
      }
    }
    void houseQueued;
  }

  nearestPlayerBuilding(x: number, y: number): Building | null {
    let best: Building | null = null;
    let bd = Infinity;
    for (const b of this.g.buildings.values()) {
      if (!b.alive || b.team === this.team) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }
}
