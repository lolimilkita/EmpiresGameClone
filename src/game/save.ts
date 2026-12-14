import { DIFFICULTIES, type DifficultyKey } from './config';
import type { Game, GameSave } from './game';
import type { Renderer } from './renderer';

export const SAVE_VERSION = 1;
export type SaveSlotKey = 'auto' | '1' | '2' | '3';
export const ALL_SLOTS: SaveSlotKey[] = ['auto', '1', '2', '3'];
export const MANUAL_SLOTS: SaveSlotKey[] = ['1', '2', '3'];

export interface SaveMeta {
  difficulty: DifficultyKey;
  time: number;
  age: number;
  enemyAge: number;
  pop: number;
  popCap: number;
}

export interface SaveBundle {
  format: number;
  savedAt: number;
  meta: SaveMeta;
  camera: { x: number; y: number; zoom: number };
  state: GameSave;
}

export interface SaveSlotInfo {
  slot: SaveSlotKey;
  savedAt: number;
  meta: SaveMeta;
}

const PREFIX = 'aok_save_v1_';

function storageKey(slot: SaveSlotKey): string {
  return PREFIX + slot;
}
function normalizeSlot(slot: string): SaveSlotKey {
  if (slot === 'auto' || slot === '0') return 'auto';
  if (slot === '2') return '2';
  if (slot === '3') return '3';
  return '1';
}

export function slotName(slot: SaveSlotKey): string {
  if (slot === 'auto') return 'Autosave';
  return slot === '1' ? 'Slot I' : slot === '2' ? 'Slot II' : 'Slot III';
}

export function slotRoman(slot: SaveSlotKey): string {
  if (slot === 'auto') return 'A';
  return slot === '1' ? 'I' : slot === '2' ? 'II' : 'III';
}

export function writeSaveSlot(slot: SaveSlotKey, game: Game, renderer: Renderer): SaveBundle | null {
  if (game.ended) return null;
  try {
    const key = normalizeSlot(slot);
    const state = game.toSave();
    const bundle: SaveBundle = {
      format: SAVE_VERSION,
      savedAt: Date.now(),
      meta: {
        difficulty: game.difficulty,
        time: game.time,
        age: game.teams[0].age,
        enemyAge: game.teams[1].age,
        pop: game.getPop(0),
        popCap: game.getPopCap(0),
      },
      camera: { x: renderer.camX, y: renderer.camY, zoom: renderer.zoom },
      state,
    };
    localStorage.setItem(storageKey(key), JSON.stringify(bundle));
    return bundle;
  } catch (err) {
    console.warn('Unable to save chronicle', err);
    return null;
  }
}

export function readSaveSlot(slot: string): SaveBundle | null {
  try {
    const key = storageKey(normalizeSlot(slot));
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const bundle = JSON.parse(raw) as SaveBundle;
    if (!bundle || bundle.format !== SAVE_VERSION || !bundle.state || bundle.state.version !== SAVE_VERSION) return null;
    if (!Array.isArray(bundle.state.units) || !Array.isArray(bundle.state.buildings) || !Array.isArray(bundle.state.nodes)) return null;
    if (!bundle.state.teams || !bundle.state.ai) return null;
    return bundle;
  } catch {
    return null;
  }
}

export function deleteSaveSlot(slot: SaveSlotKey): void {
  try {
    localStorage.removeItem(storageKey(normalizeSlot(slot)));
  } catch {
    /* ignore */
  }
}

export function getSaveInfo(slot: SaveSlotKey): SaveSlotInfo | null {
  const bundle = readSaveSlot(slot);
  if (!bundle) return null;
  return { slot: normalizeSlot(slot), savedAt: bundle.savedAt, meta: bundle.meta };
}

export function listSaveSlots(): Record<SaveSlotKey, SaveSlotInfo | null> {
  const out = {} as Record<SaveSlotKey, SaveSlotInfo | null>;
  for (const s of ALL_SLOTS) out[s] = getSaveInfo(s);
  return out;
}

export function latestSave(): SaveSlotInfo | null {
  const all = listSaveSlots();
  let best: SaveSlotInfo | null = null;
  for (const s of ALL_SLOTS) {
    const info = all[s];
    if (info && (!best || info.savedAt > best.savedAt)) best = info;
  }
  return best;
}

export function describeSave(info: SaveSlotInfo): string {
  const m = info.meta;
  const mm = Math.floor(m.time / 60);
  const ss = Math.floor(m.time % 60);
  const diff = DIFFICULTIES[m.difficulty]?.name ?? m.difficulty;
  return `${diff} · ${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} · Pop ${m.pop}/${m.popCap}`;
}

export function formatSavedAt(ts: number): string {
  try {
    const d = new Date(ts);
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export type { GameSave };
