import './styles.css';
import { SpriteBank } from './game/sprites';
import { Renderer } from './game/renderer';
import { AudioEngine } from './game/audio';
import { Minimap } from './game/minimap';
import { UIController, type UIActions } from './game/ui';
import { InputController } from './game/input';
import { Game, type GameEvent } from './game/game';
import { AGE_DEFS, DIFFICULTIES, type DifficultyKey } from './game/config';
import { latestSave, readSaveSlot, slotName, writeSaveSlot, type SaveBundle, type SaveSlotKey } from './game/save';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const minimapCanvas = document.getElementById('minimap') as HTMLCanvasElement;

const bank = new SpriteBank();
const audio = new AudioEngine();
const renderer = new Renderer(canvas, bank);
const minimap = new Minimap(minimapCanvas, (tx, ty) => renderer.centerOnTile(tx, ty));

let game: Game | null = null;
let paused = true;
let speed = 1;
let startToken = 0;
let endTimeout = 0;

function randomSeed(): number {
  return ((Math.random() * 0x7fffffff) | 0) ^ (Date.now() & 0xffff);
}

function handleEvent(ev: GameEvent): void {
  switch (ev.type) {
    case 'toast':
      ui.toast(ev.text, ev.tone);
      break;
    case 'banner':
      ui.banner(ev.title, ev.subtitle, ev.tone);
      break;
    case 'sound':
      audio.play(ev.name);
      break;
    case 'alert':
      ui.toast(ev.text, 'danger');
      break;
    case 'ageUp': {
      const def = AGE_DEFS[ev.age];
      if (ev.team === 0) {
        ui.ageFlash();
        const benefit = ev.age === 1 ? 'Archery Range · Stable · Watch Tower unlocked' : ev.age === 2 ? 'Knights unlocked · new soldiers +20% stronger' : 'Apex of the realm · new soldiers +30% stronger';
        ui.banner(def.name, benefit, 'age');
        audio.play('ageUp');
      } else {
        ui.toast(`Crimson has entered the ${def.name}`, 'danger');
        audio.play('ageStart');
      }
      break;
    }
    case 'end': {
      const g = game;
      if (!g) break;
      paused = true;
      const win = ev.winner === 0;
      ui.banner(win ? 'Victory' : 'Defeat', win ? 'The Crimson banner falls' : 'Your Town Center has fallen', win ? 'victory' : 'defeat');
      audio.play(win ? 'victory' : 'defeat');
      window.clearTimeout(endTimeout);
      endTimeout = window.setTimeout(() => {
        if (game === g) ui.showEnd(ev.winner, g);
      }, 1950);
      break;
    }
  }
}

const actions: UIActions = {
  onStart: (diff) => scheduleStart(diff),
  onRestart: () => {
    const diff = game?.difficulty ?? ui.selectedDiff;
    scheduleStart(diff);
  },
  onMainMenu: () => goMainMenu(),
  onPauseChange: (p) => {
    paused = p;
  },
  onQuality: (q) => renderer.setQuality(q),
  onSpeed: (s) => {
    speed = s;
  },
  onStartPlacement: (type) => {
    if (game && !game.ended && !paused) input.beginPlacement(type);
  },
  onCenterOn: (tx, ty) => renderer.centerOnTile(tx, ty),
  onSaveSlot: (slot) => saveToSlot(slot),
  onLoadSlot: (slot) => scheduleLoad(slot),
  onLoadLatest: () => {
    const latest = latestSave();
    if (!latest) {
      ui.hideLoading();
      ui.refreshContinue();
      ui.toast('No saved chronicle was found', 'info');
      return;
    }
    scheduleLoad(latest.slot);
  },
  onTouchArmy: () => {
    if (!game || paused || game.ended) return;
    const ok = ui.selectArmy();
    audio.play(ok ? 'select' : 'click');
  },
  onTouchBox: () => {
    if (!game || paused || game.ended) return;
    const on = input.toggleBoxSelect();
    if (on) ui.toast('Box select armed — drag a rectangle with one finger', 'info');
  },
  onTouchCommand: () => {
    if (!game || paused || game.ended) return;
    const on = input.toggleCommandSelect();
    if (on) ui.toast('Command armed — tap the ground, a resource or an enemy', 'info');
  },
  onTouchHome: () => {
    if (!game || paused || game.ended) return;
    ui.selectTC();
  },
  onTouchCancel: () => {
    if (!game || paused) return;
    input.cancelModes();
    ui.syncTouchBar();
  },
  getTouchModes: () => ({
    box: input.boxArmed,
    command: input.commandArmed,
    placing: !!game?.placing,
    attackMove: !!game?.attackMoveMode,
  }),
};

const ui = new UIController(bank, audio, actions);
renderer.setQuality(ui.quality);
speed = ui.speed;

const input = new InputController(canvas, {
  renderer,
  isActive: () => !!game && !paused && !game.ended,
  openPause: () => ui.openPause(),
  selectTC: () => ui.selectTC(),
  cycleIdle: () => ui.cycleIdle(),
  triggerHotkey: (k) => ui.triggerHotkey(k),
  playSound: (n) => audio.play(n),
  onModesChanged: () => ui.syncTouchBar(),
});

function scheduleStart(diff: DifficultyKey, seed?: number): void {
  const token = ++startToken;
  paused = true;
  window.clearTimeout(endTimeout);
  window.setTimeout(() => {
    requestAnimationFrame(() => {
      if (token !== startToken) return;
      try {
        startGame(diff, seed ?? randomSeed());
      } catch (err) {
        console.error('Failed to begin skirmish', err);
        ui.hideLoading();
        ui.toast('The realm could not be prepared. Please try again.', 'danger');
      }
    });
  }, 45);
}

function startGame(diff: DifficultyKey, seed: number): void {
  audio.init();
  const g = new Game({ difficulty: diff, seed, onEvent: handleEvent });
  game = g;
  paused = false;
  speed = ui.speed;
  const accReset = 0;
  void accReset;
  acc = 0;
  last = performance.now();
  renderer.setGameWorld(g);
  renderer.zoom = ui.isTouch() ? (Math.min(renderer.cw, renderer.ch) <= 430 ? 0.8 : 0.92) : renderer.cw < 1200 ? 0.92 : 1.04;
  minimap.setGame(g);
  input.attach(g);
  ui.attachGame(g, renderer, minimap);
  window.setTimeout(() => {
    if (game === g && !g.ended) {
      ui.banner('The Dark Age', 'Gather · Build · Advance · Conquer', 'gold');
    }
  }, 700);
  window.setTimeout(() => {
    if (game === g && !g.ended && !paused) {
      if (ui.isTouch()) ui.toast('Tap to select · drag to pan · pinch with two fingers · two-finger tap to command', 'info');
      else ui.toast('Press H for your Town Center · . finds idle villagers · F1 opens the field manual', 'info');
    }
  }, 5200);
}

function saveToSlot(slot: SaveSlotKey): void {
  if (!game || game.ended) return;
  const bundle = writeSaveSlot(slot, game, renderer);
  if (bundle) {
    ui.refreshSaveSlots();
    ui.flashSaveSlot(slot);
    ui.refreshContinue();
    ui.toast(`Chronicle saved to ${slotName(slot)}`, 'good');
    audio.play('unitReady');
  } else {
    ui.toast('Save failed — browser storage is unavailable or full', 'danger');
    audio.play('error');
  }
}

let autoSaveTimer = 0;
function autoSave(): void {
  if (!game || game.ended) return;
  const bundle = writeSaveSlot('auto', game, renderer);
  if (bundle) {
    // Keep the open pause menu's slot list in sync if it happens to be visible.
    if (!document.getElementById('pause-modal')?.classList.contains('hidden')) ui.refreshSaveSlots();
  }
}

function scheduleLoad(slot: SaveSlotKey): void {
  const bundle = readSaveSlot(slot);
  if (!bundle) {
    paused = true;
    ui.hideLoading();
    ui.toast('That chronicle could not be read', 'danger');
    ui.refreshSaveSlots();
    ui.refreshContinue();
    return;
  }
  const token = ++startToken;
  paused = true;
  window.clearTimeout(endTimeout);
  window.setTimeout(() => {
    requestAnimationFrame(() => {
      if (token !== startToken) return;
      try {
        startFromBundle(bundle);
      } catch (err) {
        console.error('Failed to restore chronicle', err);
        ui.hideLoading();
        ui.toast('That chronicle could not be restored', 'danger');
        ui.refreshSaveSlots();
        ui.refreshContinue();
      }
    });
  }, 45);
}

function startFromBundle(bundle: SaveBundle): void {
  audio.init();
  const st = bundle.state;
  const g = new Game({ difficulty: st.difficulty, seed: st.seed, onEvent: handleEvent, save: st });
  game = g;
  paused = false;
  speed = ui.speed;
  acc = 0;
  last = performance.now();
  input.attach(g);
  renderer.setGameWorld(g);
  minimap.setGame(g);
  if (bundle.camera && Number.isFinite(bundle.camera.x) && Number.isFinite(bundle.camera.y)) {
    renderer.zoom = Math.max(0.72, Math.min(1.55, bundle.camera.zoom || 1.04));
    renderer.centerOn(bundle.camera.x, bundle.camera.y);
  }
  ui.attachGame(g, renderer, minimap);
  const mm = Math.floor(g.time / 60);
  const ss = Math.floor(g.time % 60);
  window.setTimeout(() => {
    if (game === g && !g.ended) {
      ui.banner('Chronicle Restored', `${AGE_DEFS[g.teams[0].age].name} · ${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} · ${DIFFICULTIES[g.difficulty].name}`, 'gold');
      ui.toast('Welcome back, commander', 'good');
    }
  }, 550);
}

window.setInterval(() => {
  if (game && !game.ended && !paused) autoSave();
}, 25000);

window.addEventListener('beforeunload', () => {
  if (game && !game.ended && !paused) autoSave();
});

function goMainMenu(): void {
  startToken++;
  window.clearTimeout(endTimeout);
  game = null;
  paused = true;
  input.game = null;
  ui.showStartScreen();
}

// iOS Safari: stop page-level pinch zoom so two-finger gestures always belong to the game.
document.addEventListener('gesturestart', (ev) => ev.preventDefault());
document.addEventListener('gesturechange', (ev) => ev.preventDefault());

window.addEventListener('keydown', (ev) => {
  if (ev.key === 'F3') {
    ev.preventDefault();
    renderer.showDebug = !renderer.showDebug;
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && !game.ended && !paused) {
    ui.openPause();
  }
});

// ---------------------------------------------------------------------------
//  Main loop
// ---------------------------------------------------------------------------
const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);
  const raw = Math.min(0.1, Math.max(0.0005, (now - last) / 1000));
  last = now;
  if (!game) return;
  if (!paused && !game.ended) {
    input.update(raw);
    acc += raw * speed;
    let steps = 0;
    while (acc >= STEP && steps < 6) {
      game.update(STEP);
      acc -= STEP;
      steps++;
      if (game.ended) break;
    }
    if (steps >= 6) acc = 0;
  } else if (game.ended) {
    game.update(raw);
  }
  renderer.render(game, now / 1000, raw);
  minimap.draw(game, renderer);
  ui.update(now);
}
requestAnimationFrame(frame);

// Handy debug handle for verification and curious tinkerers.
(window as unknown as { __aok: Record<string, unknown> }).__aok = {
  get game() {
    return game;
  },
  renderer,
  minimap,
  input,
  ui,
  audio,
  bank,
  startGame: (diff: DifficultyKey = 'knight', seed?: number) => {
    startToken++;
    window.clearTimeout(endTimeout);
    ui.hidePause();
    startGame(diff, seed ?? randomSeed());
  },
};
