export const N = 52;
export const TW = 64;
export const TH = 32;
export const MAP_W = N * TW;
export const MAP_H = N * TH;
export const OX = MAP_W / 2;
export const HALF_W = TW / 2;
export const HALF_H = TH / 2;

export type TeamId = 0 | 1;
export type ResourceKind = 'food' | 'wood' | 'gold' | 'stone';
export type ResAmounts = Record<ResourceKind, number>;
export type UnitType = 'villager' | 'swordsman' | 'spearman' | 'archer' | 'scout' | 'knight';
export type BuildingType =
  | 'towncenter'
  | 'house'
  | 'mill'
  | 'lumbercamp'
  | 'miningcamp'
  | 'farm'
  | 'barracks'
  | 'archery'
  | 'stable'
  | 'tower'
  | 'wall'
  | 'gate';
export type NodeType = 'oak' | 'pine' | 'berry' | 'gold' | 'stone';
export type DifficultyKey = 'squire' | 'knight' | 'warlord';

export interface Pt {
  x: number;
  y: number;
}

export const isoX = (x: number, y: number): number => OX + (x - y) * HALF_W;
export const isoY = (x: number, y: number): number => (x + y) * HALF_H;
export function fromIso(wx: number, wy: number): Pt {
  const a = (wx - OX) / HALF_W;
  const b = wy / HALF_H;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const dist2 = (ax: number, ay: number, bx: number, by: number): number => {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
};

export interface TeamStyle {
  name: string;
  primary: string;
  dark: string;
  light: string;
  accent: string;
  ui: string;
}

export const TEAM_STYLES: TeamStyle[] = [
  {
    name: 'Azure',
    primary: '#3b78dc',
    dark: '#1f418c',
    light: '#82b6ff',
    accent: '#f3d184',
    ui: '#62a8ff',
  },
  {
    name: 'Crimson',
    primary: '#cb4539',
    dark: '#78201b',
    light: '#ff8b7b',
    accent: '#f3c276',
    ui: '#ff6f61',
  },
];

export const RESOURCE_ORDER: ResourceKind[] = ['food', 'wood', 'gold', 'stone'];
export const RESOURCE_NAMES: Record<ResourceKind, string> = {
  food: 'Food',
  wood: 'Wood',
  gold: 'Gold',
  stone: 'Stone',
};
export const RESOURCE_COLORS: Record<ResourceKind, string> = {
  food: '#e46b5a',
  wood: '#c98a4f',
  gold: '#f2ca5c',
  stone: '#b9c0c9',
};

export const emptyRes = (): ResAmounts => ({ food: 0, wood: 0, gold: 0, stone: 0 });
export const cost = (food = 0, wood = 0, gold = 0, stone = 0): ResAmounts => ({ food, wood, gold, stone });

export function canAfford(have: ResAmounts, need: Partial<ResAmounts>): boolean {
  for (const k of RESOURCE_ORDER) {
    if (have[k] + 1e-9 < (need[k] ?? 0)) return false;
  }
  return true;
}
export function missingResources(have: ResAmounts, need: Partial<ResAmounts>): { kind: ResourceKind; amount: number }[] {
  const out: { kind: ResourceKind; amount: number }[] = [];
  for (const k of RESOURCE_ORDER) {
    const diff = (need[k] ?? 0) - have[k];
    if (diff > 1e-6) out.push({ kind: k, amount: Math.ceil(diff) });
  }
  return out;
}

export interface AgeDef {
  name: string;
  roman: string;
  motto: string;
  color: string;
  advance?: {
    cost: ResAmounts;
    time: number;
    to: string;
  };
}

export const AGE_DEFS: AgeDef[] = [
  {
    name: 'Dark Age',
    roman: 'I',
    motto: 'Hearth and hammer',
    color: '#c9b089',
    advance: { cost: cost(200, 0, 100, 0), time: 20, to: 'Feudal Age' },
  },
  {
    name: 'Feudal Age',
    roman: 'II',
    motto: 'Iron and ambition',
    color: '#8fc6ef',
    advance: { cost: cost(350, 0, 180, 0), time: 28, to: 'Castle Age' },
  },
  {
    name: 'Castle Age',
    roman: 'III',
    motto: 'Crown and citadel',
    color: '#cf9aee',
    advance: { cost: cost(600, 0, 350, 0), time: 38, to: 'Imperial Age' },
  },
  {
    name: 'Imperial Age',
    roman: 'IV',
    motto: 'Glory everlasting',
    color: '#f3d071',
  },
];

export const ageStatMult = (age: number): number => 1 + age * 0.1;

export interface UnitDef {
  key: UnitType;
  name: string;
  role: string;
  desc: string;
  hp: number;
  attack: number;
  armor: number;
  range: number;
  cooldown: number;
  speed: number;
  radius: number;
  vision: number;
  cost: ResAmounts;
  trainTime: number;
  pop: number;
  building: BuildingType;
  minAge: number;
  tags: string[];
  bonus?: { tag: string; amount: number };
  projectile?: boolean;
  mounted?: boolean;
  attackStyle: 'melee' | 'ranged';
}

export const UNIT_DEFS: Record<UnitType, UnitDef> = {
  villager: {
    key: 'villager',
    name: 'Villager',
    role: 'Economy',
    desc: 'Gathers food, wood, gold and stone. Constructs new buildings and tends farms.',
    hp: 32,
    attack: 3,
    armor: 0,
    range: 0.55,
    cooldown: 1.4,
    speed: 2.15,
    radius: 0.22,
    vision: 5.2,
    cost: cost(50, 0, 0, 0),
    trainTime: 9,
    pop: 1,
    building: 'towncenter',
    minAge: 0,
    tags: ['villager'],
    attackStyle: 'melee',
  },
  swordsman: {
    key: 'swordsman',
    name: 'Swordsman',
    role: 'Infantry',
    desc: 'A sturdy armoured soldier. Strong in melee, weak to massed archers.',
    hp: 82,
    attack: 8,
    armor: 2,
    range: 0.6,
    cooldown: 1.25,
    speed: 2.0,
    radius: 0.26,
    vision: 6,
    cost: cost(60, 0, 20, 0),
    trainTime: 10,
    pop: 1,
    building: 'barracks',
    minAge: 0,
    tags: ['infantry'],
    attackStyle: 'melee',
  },
  spearman: {
    key: 'spearman',
    name: 'Spearman',
    role: 'Infantry',
    desc: 'Reaches further than a sword and deals heavy bonus damage to cavalry.',
    hp: 66,
    attack: 6,
    armor: 1,
    range: 0.85,
    cooldown: 1.35,
    speed: 2.05,
    radius: 0.25,
    vision: 6,
    cost: cost(45, 20, 0, 0),
    trainTime: 9,
    pop: 1,
    building: 'barracks',
    minAge: 0,
    tags: ['infantry'],
    bonus: { tag: 'cavalry', amount: 9 },
    attackStyle: 'melee',
  },
  archer: {
    key: 'archer',
    name: 'Archer',
    role: 'Ranged',
    desc: 'Looses arrows from a safe distance. Fragile if caught in melee.',
    hp: 46,
    attack: 6,
    armor: 0,
    range: 5.5,
    cooldown: 1.55,
    speed: 1.95,
    radius: 0.24,
    vision: 6.5,
    cost: cost(0, 40, 25, 0),
    trainTime: 11,
    pop: 1,
    building: 'archery',
    minAge: 1,
    tags: ['archer'],
    projectile: true,
    attackStyle: 'ranged',
  },
  scout: {
    key: 'scout',
    name: 'Scout',
    role: 'Cavalry',
    desc: 'Fast rider with keen eyes. Excellent for raiding villagers and scouting.',
    hp: 68,
    attack: 5,
    armor: 1,
    range: 0.75,
    cooldown: 1.3,
    speed: 3.25,
    radius: 0.3,
    vision: 9,
    cost: cost(55, 0, 15, 0),
    trainTime: 9,
    pop: 1,
    building: 'stable',
    minAge: 1,
    tags: ['cavalry'],
    bonus: { tag: 'villager', amount: 3 },
    mounted: true,
    attackStyle: 'melee',
  },
  knight: {
    key: 'knight',
    name: 'Knight',
    role: 'Heavy Cavalry',
    desc: 'An armoured charger. Devastating in the open, but beware of spearmen.',
    hp: 130,
    attack: 11,
    armor: 2,
    range: 0.8,
    cooldown: 1.3,
    speed: 2.65,
    radius: 0.33,
    vision: 7,
    cost: cost(90, 0, 45, 0),
    trainTime: 15,
    pop: 1,
    building: 'stable',
    minAge: 2,
    tags: ['cavalry'],
    mounted: true,
    attackStyle: 'melee',
  },
};

export interface BuildingDef {
  key: BuildingType;
  name: string;
  role: string;
  desc: string;
  cost: ResAmounts;
  buildTime: number;
  hp: number;
  armor: number;
  size: number;
  blocks: boolean;
  vision: number;
  minAge: number;
  buildable: boolean;
  dropoff?: ResourceKind[];
  popBonus?: number;
  trains?: UnitType[];
  attack?: { damage: number; range: number; cooldown: number };
  food?: number;
  hotkey?: string;
  /** Walls and gates finish the moment they are placed (drag-lines for walls). */
  instant?: boolean;
  wall?: boolean;
  gate?: boolean;
}

export const BUILDING_DEFS: Record<BuildingType, BuildingDef> = {
  towncenter: {
    key: 'towncenter',
    name: 'Town Center',
    role: 'Heart of the realm',
    desc: 'Trains villagers, accepts every resource and defends itself with a volley of arrows.',
    cost: cost(),
    buildTime: 0,
    hp: 1500,
    armor: 2,
    size: 4,
    blocks: true,
    vision: 9.5,
    minAge: 0,
    buildable: false,
    dropoff: ['food', 'wood', 'gold', 'stone'],
    popBonus: 10,
    trains: ['villager'],
    attack: { damage: 7, range: 7, cooldown: 1.8 },
  },
  house: {
    key: 'house',
    name: 'House',
    role: '+5 population',
    desc: 'A warm hearth for your people. Raises the population limit by 5.',
    cost: cost(0, 30, 0, 0),
    buildTime: 8,
    hp: 240,
    armor: 2,
    size: 2,
    blocks: true,
    vision: 4,
    minAge: 0,
    buildable: true,
    popBonus: 5,
    hotkey: 'Q',
  },
  mill: {
    key: 'mill',
    name: 'Windmill',
    role: 'Food drop-off',
    desc: 'A place to drop off food and a good spot to build farms around.',
    cost: cost(0, 100, 0, 0),
    buildTime: 11,
    hp: 360,
    armor: 2,
    size: 2,
    blocks: true,
    vision: 5,
    minAge: 0,
    buildable: true,
    dropoff: ['food'],
    hotkey: 'W',
  },
  lumbercamp: {
    key: 'lumbercamp',
    name: 'Lumber Camp',
    role: 'Wood drop-off',
    desc: 'Lets your villagers deposit wood close to the forest.',
    cost: cost(0, 100, 0, 0),
    buildTime: 11,
    hp: 360,
    armor: 2,
    size: 2,
    blocks: true,
    vision: 5,
    minAge: 0,
    buildable: true,
    dropoff: ['wood'],
    hotkey: 'E',
  },
  miningcamp: {
    key: 'miningcamp',
    name: 'Mining Camp',
    role: 'Gold & stone drop-off',
    desc: 'Lets your villagers deposit gold and stone close to the mines.',
    cost: cost(0, 100, 0, 0),
    buildTime: 11,
    hp: 360,
    armor: 2,
    size: 2,
    blocks: true,
    vision: 5,
    minAge: 0,
    buildable: true,
    dropoff: ['gold', 'stone'],
    hotkey: 'R',
  },
  farm: {
    key: 'farm',
    name: 'Farm',
    role: 'Renewable food',
    desc: 'A plot of wheat that yields 300 food. Build again when the field is spent.',
    cost: cost(0, 60, 0, 0),
    buildTime: 5,
    hp: 140,
    armor: 0,
    size: 2,
    blocks: false,
    vision: 2.5,
    minAge: 0,
    buildable: true,
    food: 300,
    hotkey: 'A',
  },
  barracks: {
    key: 'barracks',
    name: 'Barracks',
    role: 'Trains infantry',
    desc: 'Trains Swordsmen and Spearmen to defend your lands.',
    cost: cost(0, 150, 0, 0),
    buildTime: 16,
    hp: 560,
    armor: 2,
    size: 3,
    blocks: true,
    vision: 5.5,
    minAge: 0,
    buildable: true,
    trains: ['swordsman', 'spearman'],
    hotkey: 'S',
  },
  archery: {
    key: 'archery',
    name: 'Archery Range',
    role: 'Trains archers',
    desc: 'Trains Archers, whose arrows strike from afar. Requires Feudal Age.',
    cost: cost(0, 140, 0, 0),
    buildTime: 17,
    hp: 500,
    armor: 2,
    size: 3,
    blocks: true,
    vision: 5.5,
    minAge: 1,
    buildable: true,
    trains: ['archer'],
    hotkey: 'D',
  },
  stable: {
    key: 'stable',
    name: 'Stable',
    role: 'Trains cavalry',
    desc: 'Trains Scouts, and Knights from the Castle Age. Requires Feudal Age.',
    cost: cost(0, 140, 0, 0),
    buildTime: 17,
    hp: 540,
    armor: 2,
    size: 3,
    blocks: true,
    vision: 5.5,
    minAge: 1,
    buildable: true,
    trains: ['scout', 'knight'],
    hotkey: 'F',
  },
  tower: {
    key: 'tower',
    name: 'Watch Tower',
    role: 'Defensive tower',
    desc: 'Tall stone tower that shoots arrows at nearby enemies. Requires Feudal Age.',
    cost: cost(0, 100, 0, 50),
    buildTime: 14,
    hp: 520,
    armor: 3,
    size: 2,
    blocks: true,
    vision: 8.5,
    minAge: 1,
    buildable: true,
    attack: { damage: 10, range: 8, cooldown: 1.5 },
    hotkey: 'Z',
  },
  wall: {
    key: 'wall',
    name: 'Stone Wall',
    role: 'Fortification',
    desc: 'A sturdy stone rampart. Blocks all movement. Hold and drag to raise a whole line in one stroke.',
    cost: cost(0, 0, 0, 3),
    buildTime: 1,
    hp: 260,
    armor: 3,
    size: 1,
    blocks: true,
    vision: 2.5,
    minAge: 0,
    buildable: true,
    instant: true,
    wall: true,
    hotkey: 'C',
  },
  gate: {
    key: 'gate',
    name: 'Gate',
    role: 'Fortified passage',
    desc: 'A gatehouse that opens for your own villagers and soldiers while barring the enemy. Connects to adjacent walls.',
    cost: cost(0, 10, 0, 10),
    buildTime: 1,
    hp: 380,
    armor: 2,
    size: 1,
    blocks: true,
    vision: 4,
    minAge: 0,
    buildable: true,
    instant: true,
    gate: true,
    hotkey: 'G',
  },
};

export const BUILD_ORDER: BuildingType[] = [
  'house',
  'mill',
  'lumbercamp',
  'miningcamp',
  'farm',
  'barracks',
  'archery',
  'stable',
  'tower',
  'wall',
  'gate',
];

export interface NodeDef {
  name: string;
  res: ResourceKind;
  amount: number;
  rate: number;
  blocks: boolean;
}

export const NODE_DEFS: Record<NodeType, NodeDef> = {
  oak: { name: 'Oak Tree', res: 'wood', amount: 100, rate: 0.85, blocks: true },
  pine: { name: 'Pine Tree', res: 'wood', amount: 100, rate: 0.85, blocks: true },
  berry: { name: 'Berry Bush', res: 'food', amount: 140, rate: 0.85, blocks: true },
  gold: { name: 'Gold Vein', res: 'gold', amount: 800, rate: 0.75, blocks: true },
  stone: { name: 'Stone Outcrop', res: 'stone', amount: 500, rate: 0.7, blocks: true },
};

export const CARRY_CAPACITY = 10;

export interface DifficultyDef {
  key: DifficultyKey;
  name: string;
  subtitle: string;
  desc: string;
  eco: number;
  bonus: ResAmounts;
  vilTarget: number;
  firstAttack: number;
  firstWave: number;
  waveGrow: number;
  waveInterval: number;
  ageTimes: [number, number, number];
  towerLimit: number;
  warnsWaves: boolean;
}

export const DIFFICULTIES: Record<DifficultyKey, DifficultyDef> = {
  squire: {
    key: 'squire',
    name: 'Squire',
    subtitle: 'A gentle introduction',
    desc: 'A slower rival realm. Room to learn, build and prosper.',
    eco: 0.85,
    bonus: cost(50, 50, 0, 0),
    vilTarget: 9,
    firstAttack: 175,
    firstWave: 2,
    waveGrow: 1,
    waveInterval: 95,
    ageTimes: [250, 460, 690],
    towerLimit: 0,
    warnsWaves: true,
  },
  knight: {
    key: 'knight',
    name: 'Knight',
    subtitle: 'The intended duel',
    desc: 'A balanced rival who expands, advances ages and attacks in force.',
    eco: 0.97,
    bonus: cost(0, 0, 0, 0),
    vilTarget: 14,
    firstAttack: 100,
    firstWave: 4,
    waveGrow: 1,
    waveInterval: 56,
    ageTimes: [132, 268, 425],
    towerLimit: 1,
    warnsWaves: true,
  },
  warlord: {
    key: 'warlord',
    name: 'Warlord',
    subtitle: 'For seasoned commanders',
    desc: 'A ruthless rival with a richer war chest, earlier raids and larger hosts.',
    eco: 1.12,
    bonus: cost(120, 120, 60, 40),
    vilTarget: 17,
    firstAttack: 80,
    firstWave: 5,
    waveGrow: 1,
    waveInterval: 44,
    ageTimes: [115, 240, 380],
    towerLimit: 2,
    warnsWaves: true,
  },
};

export const START_POINTS = {
  player: { sx: 11, sy: 37, cx: 13, cy: 39 },
  enemy: { sx: 37, sy: 11, cx: 39, cy: 13 },
};

export const PLAYER_START_RES = cost(300, 250, 120, 80);

export const MAX_POP = 80;
export const POP_PER_HOUSE = 5;
export const BASE_POP = 10;

export const AGE_ROMAN = ['I', 'II', 'III', 'IV'];

export function formatCost(c: Partial<ResAmounts>): string {
  const parts: string[] = [];
  for (const k of RESOURCE_ORDER) {
    if ((c[k] ?? 0) > 0) parts.push(`${c[k]} ${RESOURCE_NAMES[k].toLowerCase()}`);
  }
  return parts.join(', ');
}
