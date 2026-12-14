import {
  AGE_DEFS,
  BUILDING_DEFS,
  BUILD_ORDER,
  DIFFICULTIES,
  RESOURCE_COLORS,
  RESOURCE_NAMES,
  RESOURCE_ORDER,
  TEAM_STYLES,
  UNIT_DEFS,
  ageStatMult,
  canAfford,
  formatCost,
  missingResources,
  type BuildingDef,
  type BuildingType,
  type DifficultyKey,
  type ResAmounts,
  type ResourceKind,
  type UnitDef,
  type UnitType,
} from './config';
import type { Building, Game, GameEvent, Unit } from './game';
import type { Renderer, Quality } from './renderer';
import type { SpriteBank } from './sprites';
import type { AudioEngine } from './audio';
import type { Minimap } from './minimap';
import { icon } from './icons';
import {
  ALL_SLOTS,
  describeSave,
  formatSavedAt,
  latestSave,
  listSaveSlots,
  slotName,
  slotRoman,
  type SaveSlotKey,
} from './save';

export interface UIActions {
  onStart(difficulty: DifficultyKey): void;
  onRestart(): void;
  onMainMenu(): void;
  onPauseChange(paused: boolean): void;
  onQuality(q: Quality): void;
  onSpeed(s: number): void;
  onStartPlacement(type: BuildingType): void;
  onCenterOn(tx: number, ty: number): void;
  onSaveSlot(slot: SaveSlotKey): void;
  onLoadSlot(slot: SaveSlotKey): void;
  onLoadLatest(): void;
  onTouchArmy(): void;
  onTouchBox(): void;
  onTouchCommand(): void;
  onTouchHome(): void;
  onTouchCancel(): void;
  getTouchModes(): { box: boolean; command: boolean; placing: boolean; attackMove: boolean };
}

function detectTouchDevice(): boolean {
  try {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches && window.matchMedia?.('(hover: none)').matches;
    return !!coarse || (navigator.maxTouchPoints > 0 && window.matchMedia?.('(hover: none)').matches);
  } catch {
    return false;
  }
}

interface UiCommand {
  id: string;
  kind: 'build' | 'train' | 'action';
  label: string;
  title: string;
  role?: string;
  desc: string;
  hotkey: string;
  cost?: ResAmounts;
  iconUrl?: string;
  iconName?: string;
  reqAge?: number;
  active?: boolean;
}

interface SelRefs {
  unitIds?: number[];
  buildingId?: number;
  hpFill?: HTMLElement | null;
  hpText?: HTMLElement | null;
  status?: HTMLElement | null;
  ageFill?: HTMLElement | null;
  ageText?: HTMLElement | null;
  qprog?: HTMLElement | null;
}

const PLURALS: Record<UnitType, string> = {
  villager: 'Villagers',
  swordsman: 'Swordsmen',
  spearman: 'Spearmen',
  archer: 'Archers',
  scout: 'Scouts',
  knight: 'Knights',
};

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${m.toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
}
function fmtNum(v: number): string {
  return Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1);
}
function costPairHtml(c: Partial<ResAmounts>): string {
  let out = '';
  for (const k of RESOURCE_ORDER) {
    const n = c[k] ?? 0;
    if (n > 0) out += `<span class="c-pair"><i class="c-dot ${k}"></i>${n}</span>`;
  }
  return out;
}
function shortCost(c: Partial<ResAmounts>): string {
  return RESOURCE_ORDER.filter((k) => (c[k] ?? 0) > 0)
    .map((k) => `${c[k]} ${RESOURCE_NAMES[k].toLowerCase()}`)
    .join(' · ');
}

export class UIController {
  bank: SpriteBank;
  audio: AudioEngine;
  actions: UIActions;
  game: Game | null = null;
  renderer: Renderer | null = null;
  minimap: Minimap | null = null;

  selectedDiff: DifficultyKey = 'knight';
  quality: Quality = 'balanced';
  speed = 1;
  commands: UiCommand[] = [];
  private cmdKey = '';
  private cmdEls = new Map<string, HTMLButtonElement>();
  private selKey = '';
  private selRefs: SelRefs = {};
  private lastTick = 0;
  private lastIdleId = 0;

  private tooltipEl: HTMLElement;
  private activeTipKey: string | null = null;
  private activeTipEl: HTMLElement | null = null;
  private helpPausedGame = false;
  private loadingEl: HTMLElement | null = null;

  private cmdGrid: HTMLElement;
  private selBody: HTMLElement;
  private toastsEl: HTMLElement;
  private bannerEl: HTMLElement;
  private startScreen: HTMLElement;
  private hud: HTMLElement;
  private pauseModal: HTMLElement;
  private helpModal: HTMLElement;
  private endModal: HTMLElement;
  private endCard: HTMLElement;
  private endContent: HTMLElement;
  private saveSlotsEl: HTMLElement;
  private continueBtn: HTMLButtonElement;
  private continueLabel: HTMLElement;
  private touch = false;
  private touchBar: HTMLElement | null = null;
  private tbButtons: HTMLButtonElement[] = [];

  constructor(bank: SpriteBank, audio: AudioEngine, actions: UIActions) {
    this.bank = bank;
    this.audio = audio;
    this.actions = actions;
    this.tooltipEl = $('tooltip');
    this.cmdGrid = $('cmd-grid');
    this.selBody = $('selection-body');
    this.toastsEl = $('toasts');
    this.bannerEl = $('banner-layer');
    this.startScreen = $('start-screen');
    this.hud = $('hud');
    this.pauseModal = $('pause-modal');
    this.helpModal = $('help-modal');
    this.endModal = $('end-modal');
    this.endCard = $('end-card');
    this.endContent = $('end-content');
    this.saveSlotsEl = $('save-slots');
    this.continueBtn = $<HTMLButtonElement>('btn-continue');
    this.continueLabel = $('continue-label');

    try {
      const q = localStorage.getItem('aok_quality') as Quality | null;
      if (q === 'high' || q === 'balanced' || q === 'performance') this.quality = q;
      const sp = parseFloat(localStorage.getItem('aok_speed') || '1');
      if (sp === 1 || sp === 1.5 || sp === 2) this.speed = sp;
    } catch {
      /* ignore */
    }

    this.touch = detectTouchDevice();
    document.body.classList.toggle('is-touch', this.touch);
    this.touchBar = document.getElementById('touch-bar');
    this.tbButtons = this.touchBar ? [...this.touchBar.querySelectorAll<HTMLButtonElement>('.tb-btn')] : [];

    // static icons
    document.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
      const n = el.getAttribute('data-icon');
      if (n) el.innerHTML = icon(n);
    });

    this.bindStatic();
    this.bindTooltips();
    this.bindModals();
    this.syncSegs();
    this.refreshContinue();
    this.refreshSaveSlots();
  }

  // ---------------------------------------------------------------------------
  //  Wire-up
  // ---------------------------------------------------------------------------
  private bindStatic(): void {
    document.querySelectorAll<HTMLButtonElement>('.diff-card').forEach((card) => {
      card.addEventListener('click', () => {
        this.selectedDiff = (card.dataset.diff as DifficultyKey) ?? 'knight';
        document.querySelectorAll('.diff-card').forEach((c) => c.classList.toggle('active', c === card));
        this.audio.play('click');
      });
    });

    $('btn-start').addEventListener('click', () => {
      this.audio.init();
      this.audio.play('click');
      this.startLoading();
      this.actions.onStart(this.selectedDiff);
    });
    this.continueBtn.addEventListener('click', () => {
      this.audio.init();
      this.audio.play('click');
      this.startLoading('Unrolling the chronicle…');
      this.actions.onLoadLatest();
    });
    $('btn-help-start').addEventListener('click', () => {
      this.audio.play('click');
      this.openHelp(false);
    });
    this.saveSlotsEl.addEventListener('click', (ev) => {
      const t = ev.target as Element;
      const saveBtn = t.closest('[data-save-slot]') as HTMLButtonElement | null;
      if (saveBtn) {
        this.hideTip();
        this.audio.play('click');
        this.actions.onSaveSlot(saveBtn.dataset.saveSlot as SaveSlotKey);
        return;
      }
      const loadBtn = t.closest('[data-load-slot]') as HTMLButtonElement | null;
      if (loadBtn && !loadBtn.disabled) {
        this.hideTip();
        this.audio.play('click');
        this.startLoading('Unrolling the chronicle…');
        this.actions.onLoadSlot(loadBtn.dataset.loadSlot as SaveSlotKey);
      }
    });
    $('btn-menu').addEventListener('click', () => this.openPause());
    $('btn-resume').addEventListener('click', () => this.closePause());
    $('btn-restart').addEventListener('click', () => {
      this.audio.play('click');
      this.hidePause();
      this.hideEnd();
      this.startLoading();
      this.actions.onRestart();
    });
    $('btn-mainmenu').addEventListener('click', () => {
      this.audio.play('click');
      this.hidePause();
      this.hideEnd();
      this.actions.onMainMenu();
    });
    $('btn-idle').addEventListener('click', () => this.cycleIdle());
    $('btn-age').addEventListener('click', () => this.advanceAge());

    this.cmdGrid.addEventListener('click', (ev) => {
      const btn = (ev.target as Element).closest('button.cmd[data-cmd]') as HTMLElement | null;
      if (!btn) return;
      const id = btn.dataset.cmd;
      if (id) {
        this.hideTip();
        this.executeCommand(id);
      }
    });
    this.selBody.addEventListener('click', (ev) => {
      const slot = (ev.target as Element).closest('[data-queue-index]') as HTMLElement | null;
      if (!slot || !this.game) return;
      const idx = parseInt(slot.dataset.queueIndex || '', 10);
      const b = this.game.selectedBuildings.filter((x) => x.team === 0)[0];
      if (!b || Number.isNaN(idx)) return;
      this.game.cancelQueue(b.id, idx);
      this.audio.play('click');
      this.hideTip();
      this.selKey = '';
      this.refreshCommands();
      this.rebuildSelection(true);
      this.updateTopbar();
      this.updateSelectionDynamic();
    });

    this.endContent.addEventListener('click', (ev) => {
      const btn = (ev.target as Element).closest('[data-end-action]') as HTMLElement | null;
      if (!btn) return;
      this.audio.play('click');
      const act = btn.dataset.endAction;
      if (act === 'again') {
        this.hideEnd();
        this.startLoading();
        this.actions.onRestart();
      } else if (act === 'menu') {
        this.hideEnd();
        this.actions.onMainMenu();
      }
    });

    $('quality-seg').addEventListener('click', (ev) => {
      const b = (ev.target as Element).closest('button') as HTMLButtonElement | null;
      if (!b) return;
      this.quality = (b.dataset.quality as Quality) ?? 'balanced';
      try {
        localStorage.setItem('aok_quality', this.quality);
      } catch {
        /* ignore */
      }
      this.syncSegs();
      this.audio.play('click');
      this.actions.onQuality(this.quality);
    });
    $('speed-seg').addEventListener('click', (ev) => {
      const b = (ev.target as Element).closest('button') as HTMLButtonElement | null;
      if (!b) return;
      this.speed = parseFloat(b.dataset.speed || '1');
      try {
        localStorage.setItem('aok_speed', String(this.speed));
      } catch {
        /* ignore */
      }
      this.syncSegs();
      this.audio.play('click');
      this.actions.onSpeed(this.speed);
    });
    $('sfx-seg').addEventListener('click', (ev) => {
      const b = (ev.target as Element).closest('button') as HTMLButtonElement | null;
      if (!b) return;
      this.audio.init();
      this.audio.setSfx(b.dataset.on === '1');
      this.syncSegs();
      this.audio.play('click');
    });
    $('music-seg').addEventListener('click', (ev) => {
      const b = (ev.target as Element).closest('button') as HTMLButtonElement | null;
      if (!b) return;
      this.audio.init();
      this.audio.setMusic(b.dataset.on === '1');
      this.syncSegs();
      this.audio.play('click');
    });

    if (this.touchBar) {
      this.touchBar.addEventListener('click', (ev) => {
        const btn = (ev.target as Element).closest('button.tb-btn[data-touch]') as HTMLButtonElement | null;
        if (!btn) return;
        this.hideTip();
        const act = btn.dataset.touch;
        if (act === 'army') this.actions.onTouchArmy();
        else if (act === 'box') this.actions.onTouchBox();
        else if (act === 'command') this.actions.onTouchCommand();
        else if (act === 'home') this.actions.onTouchHome();
        else if (act === 'idle') this.cycleIdle();
        else if (act === 'cancel') this.actions.onTouchCancel();
        this.audio.play('click');
        this.syncTouchBar();
      });
    }

    window.addEventListener('resize', () => this.hideTip());
    window.addEventListener('blur', () => this.hideTip());
  }

  isTouch(): boolean {
    return this.touch;
  }

  /** Reflect placement / armed modes and idle count on the mobile quick bar. */
  syncTouchBar(): void {
    if (!this.touchBar) return;
    const modes = this.actions.getTouchModes();
    const cancelOn = modes.box || modes.command || modes.placing || modes.attackMove;
    for (const b of this.tbButtons) {
      const act = b.dataset.touch;
      if (act === 'box') b.classList.toggle('active', modes.box);
      else if (act === 'command') b.classList.toggle('active', modes.command);
      else if (act === 'cancel') {
        b.classList.toggle('active', cancelOn);
        b.classList.toggle('tb-armed', cancelOn);
      } else if (act === 'army') {
        const g = this.game;
        const hasArmy = !!g && [...g.units.values()].some((u) => u.alive && u.team === 0 && u.type !== 'villager');
        b.classList.toggle('tb-dim', !hasArmy);
      }
    }
    const g = this.game;
    if (!g) return;
    const idle = [...g.units.values()].filter((u) => u.alive && u.team === 0 && u.type === 'villager' && u.order.type === 'idle').length;
    const badge = document.getElementById('tb-idle-count');
    if (badge) badge.textContent = String(idle);
    const idleBtn = this.tbButtons.find((b) => b.dataset.touch === 'idle');
    if (idleBtn) idleBtn.classList.toggle('has-idle', idle > 0);
  }

  private syncSegs(): void {
    document.querySelectorAll<HTMLButtonElement>('#quality-seg button').forEach((b) => b.classList.toggle('active', b.dataset.quality === this.quality));
    document.querySelectorAll<HTMLButtonElement>('#speed-seg button').forEach((b) => b.classList.toggle('active', parseFloat(b.dataset.speed || '0') === this.speed));
    document.querySelectorAll<HTMLButtonElement>('#sfx-seg button').forEach((b) => b.classList.toggle('active', (b.dataset.on === '1') === this.audio.sfxOn));
    document.querySelectorAll<HTMLButtonElement>('#music-seg button').forEach((b) => b.classList.toggle('active', (b.dataset.on === '1') === this.audio.musicOn));
  }

  private bindModals(): void {
    this.helpModal.addEventListener('click', (ev) => {
      const t = ev.target as Element;
      if (t === this.helpModal || t.closest('[data-close="help-modal"]')) this.closeHelp();
    });
    this.pauseModal.addEventListener('click', (ev) => {
      if (ev.target === this.pauseModal) this.closePause();
    });
    window.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (!this.helpModal.classList.contains('hidden')) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          this.closeHelp();
          return;
        }
        if (!this.pauseModal.classList.contains('hidden')) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          this.closePause();
        }
        return;
      }
      if (ev.key === 'F1' || (ev.key === '?' && this.game && !this.game.ended)) {
        if (this.game && this.hud.classList.contains('hidden') === false && this.helpModal.classList.contains('hidden') && this.pauseModal.classList.contains('hidden') && this.endModal.classList.contains('hidden')) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          this.openHelp(true);
        }
      }
    });
  }

  // ---------------------------------------------------------------------------
  //  Tooltips
  // ---------------------------------------------------------------------------
  private bindTooltips(): void {
    document.addEventListener('mouseover', (ev) => {
      const t = ev.target as Element | null;
      const el = t?.closest?.('[data-tipkey]') as HTMLElement | null;
      if (el) {
        if (el !== this.activeTipEl || this.activeTipKey !== el.dataset.tipkey) this.showTip(el);
      } else if (this.activeTipEl) {
        this.hideTip();
      }
    });
    document.addEventListener('mouseout', (ev) => {
      const t = ev.target as Element | null;
      const el = t?.closest?.('[data-tipkey]') as HTMLElement | null;
      if (el && el === this.activeTipEl) {
        const rel = ev.relatedTarget as Element | null;
        if (!rel || !el.contains(rel)) {
          // moving onto a child keeps tooltip via mouseover handler
          if (!rel || !(rel as Element).closest?.('[data-tipkey]')) this.hideTip();
        }
      }
    });
    document.addEventListener('pointerdown', () => this.hideTip(), true);
    document.addEventListener('wheel', () => this.hideTip(), { passive: true });
  }

  private showTip(el: HTMLElement): void {
    const key = el.dataset.tipkey;
    if (!key) return;
    const html = this.tooltipHtml(key);
    if (!html) {
      this.hideTip();
      return;
    }
    this.activeTipKey = key;
    this.activeTipEl = el;
    this.tooltipEl.innerHTML = html;
    this.tooltipEl.classList.add('show');
    this.positionTip(el);
  }
  private refreshTip(): void {
    if (!this.activeTipKey || !this.activeTipEl) return;
    if (!this.activeTipEl.isConnected) {
      this.hideTip();
      return;
    }
    const html = this.tooltipHtml(this.activeTipKey);
    if (!html) {
      this.hideTip();
      return;
    }
    const changed = this.tooltipEl.innerHTML !== html;
    if (changed) {
      this.tooltipEl.innerHTML = html;
      this.positionTip(this.activeTipEl);
    }
  }
  private positionTip(el: HTMLElement): void {
    const r = el.getBoundingClientRect();
    const tw = this.tooltipEl.offsetWidth;
    const th = this.tooltipEl.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const forceBottom = el.dataset.tipPos === 'bottom';
    const below = forceBottom || r.top < 110;
    let top = below ? r.bottom + 10 : r.top - th - 12;
    if (top + th > vh - 8) top = r.top - th - 12;
    if (top < 8) top = r.bottom + 10;
    let left = r.left + r.width / 2 - tw / 2;
    left = Math.max(8, Math.min(vw - tw - 8, left));
    this.tooltipEl.style.left = `${Math.round(left)}px`;
    this.tooltipEl.style.top = `${Math.round(Math.max(8, top))}px`;
  }
  private hideTip(): void {
    this.tooltipEl.classList.remove('show');
    this.activeTipKey = null;
    this.activeTipEl = null;
  }

  private cmdById(id: string): UiCommand | undefined {
    return this.commands.find((c) => c.id === id);
  }

  private tooltipHtml(key: string): string | null {
    const g = this.game;
    if (key.startsWith('cmd:')) {
      const c = this.cmdById(key.slice(4));
      if (!c) return null;
      return this.cmdTooltip(c);
    }
    if (key.startsWith('queue:')) {
      const [, bidStr, idxStr] = key.split(':');
      const b = g?.buildings.get(parseInt(bidStr, 10));
      const idx = parseInt(idxStr, 10);
      const q = b?.queue[idx];
      if (!b || !q) return null;
      const def = UNIT_DEFS[q.unit];
      const pct = Math.min(100, Math.floor((q.progress / q.total) * 100));
      return `<div class="tip-title"><span>${def.name}</span><em>${pct}% trained</em></div><div class="tip-desc">${b.team === 0 ? 'Click to cancel this training and recover its full cost.' : 'The rival realm is training this unit.'}</div>${b.team === 0 ? `<div class="tip-ok">Cancel · refunds ${shortCost(def.cost)}</div>` : ''}`;
    }
    if (!g) return null;
    switch (key) {
      case 'res-food':
      case 'res-wood':
      case 'res-gold':
      case 'res-stone': {
        const k = key.slice(4) as ResourceKind;
        const descs: Record<ResourceKind, string> = {
          food: 'Harvested from berry bushes and golden wheat fields. Feeds new villagers and soldiers.',
          wood: 'Cut from forests. Raises houses, mills, farms, military structures and ships archers.',
          gold: 'Mined from glittering veins. Trains soldiers and funds the great ages of your realm.',
          stone: 'Quarried from grey outcrops. Required for Watch Towers.',
        };
        const counts = g.getGatherCounts(0);
        return `<div class="tip-title"><span>${RESOURCE_NAMES[k]}</span><em>${Math.floor(g.teams[0].resources[k] + 1e-6)} stored</em></div><div class="tip-desc">${descs[k]}</div><div class="tip-sep"></div><div class="tip-row"><span>Villagers gathering</span><b>${counts[k]}</b></div>`;
      }
      case 'pop': {
        const pop = g.getPop(0);
        const cap = g.getPopCap(0);
        return `<div class="tip-title"><span>Population</span><em>${pop} / ${cap}</em></div><div class="tip-desc">Every villager and soldier uses one population. Each <b>House</b> raises the limit by 5, up to a maximum of ${80}.</div>${pop >= cap ? '<div class="tip-req">Population is full — build more houses.</div>' : cap - pop <= 2 ? `<div class="tip-req">Only ${cap - pop} space${cap - pop === 1 ? '' : 's'} left — consider a house.</div>` : ''}`;
      }
      case 'idle': {
        const idle = [...g.units.values()].filter((u) => u.alive && u.team === 0 && u.type === 'villager' && u.order.type === 'idle').length;
        return `<div class="tip-title"><span>Idle Villagers</span><em>${idle} waiting</em></div><div class="tip-desc">Find and select your next idle villager. Give them a job by right-clicking a resource or an unfinished structure.</div>${idle > 0 ? '<div class="tip-ok">Click or press . to cycle through idle villagers.</div>' : '<div class="tip-ok">Everyone is busy.</div>'}`;
      }
      case 'menu':
        return `<div class="tip-title"><span>Chronicle Menu</span><em>Esc</em></div><div class="tip-desc">Pause the game, adjust graphics quality, game speed and audio, restart this skirmish, or return to the main menu.</div>`;
      case 'age':
        return this.ageTooltip();
      default:
        return null;
    }
  }

  private costLine(c: Partial<ResAmounts>): string {
    const res = this.game?.teams[0].resources;
    let html = '';
    for (const k of RESOURCE_ORDER) {
      const n = c[k] ?? 0;
      if (n > 0) {
        const lack = res ? res[k] + 1e-6 < n : false;
        html += `<span class="${lack ? 'lack' : ''}"><i class="c-dot ${k}"></i>${n} ${RESOURCE_NAMES[k]}</span>`;
      }
    }
    return html;
  }

  private cmdTooltip(c: UiCommand): string {
    const g = this.game;
    const st = g?.teams[0];
    const age = st?.age ?? 0;
    const locked = c.reqAge !== undefined && age < c.reqAge;
    let html = `<div class="tip-title"><span>${c.title}</span><em>${c.role ?? ''}${c.hotkey ? ` · ${c.hotkey}` : ''}</em></div><div class="tip-desc">${c.desc}</div>`;
    if (c.id.startsWith('train:')) {
      const def = UNIT_DEFS[c.id.slice(6) as UnitType];
      const mult = ageStatMult(age);
      html += `<div class="tip-stats"><span>Health <b>${Math.round(def.hp * mult)}</b></span><span>Attack <b>${fmtNum(def.attack * mult)}</b></span><span>Armor <b>${def.armor}</b></span><span>Speed <b>${def.speed.toFixed(2)}</b></span>${def.range >= 1 ? `<span>Range <b>${def.range}</b></span>` : ''}<span>Training <b>${def.trainTime}s</b></span>${def.bonus ? `<span>Bonus <b>+${def.bonus.amount} vs ${def.bonus.tag}</b></span>` : ''}</div>`;
    } else if (c.id.startsWith('build:')) {
      const def = BUILDING_DEFS[c.id.slice(6) as BuildingType];
      html += `<div class="tip-stats"><span>${def.instant ? 'Built <b>Instantly</b>' : `Build time <b>${def.buildTime}s</b>`}</span><span>Health <b>${def.hp}</b></span><span>Armor <b>${def.armor}</b></span>${def.popBonus ? `<span>Population <b>+${def.popBonus}</b></span>` : ''}${def.attack ? `<span>Arrows <b>${def.attack.damage} dmg · range ${def.attack.range}</b></span>` : ''}${def.food ? `<span>Food <b>${def.food}</b></span>` : ''}${def.wall ? '<span><b>Drag</b> to draw a wall line</span>' : ''}${def.gate ? '<span>Opens for <b>your troops only</b></span>' : ''}</div>`;
    }
    if (c.cost) {
      html += `<div class="tip-sep"></div><div class="tip-row"><div class="tip-cost">${this.costLine(c.cost)}</div>${c.id.startsWith('train:') ? `<span style="color:#a9997f">${UNIT_DEFS[c.id.slice(6) as UnitType].trainTime}s</span>` : c.id.startsWith('build:') ? `<span style="color:#a9997f">${BUILDING_DEFS[c.id.slice(6) as BuildingType].buildTime}s</span>` : ''}</div>`;
    }
    if (locked && c.reqAge !== undefined) {
      html += `<div class="tip-req">Requires ${AGE_DEFS[c.reqAge].name}</div>`;
    } else if (c.cost && st && !canAfford(st.resources, c.cost)) {
      const miss = missingResources(st.resources, c.cost)
        .map((m) => `${m.amount} ${RESOURCE_NAMES[m.kind].toLowerCase()}`)
        .join(', ');
      html += `<div class="tip-req">Need ${miss}</div>`;
    } else if (c.id === 'age' && g) {
      const tc = g.getTC(0);
      if (tc?.aging) html += `<div class="tip-ok">Advancing — ${Math.floor(tc.aging.progress)} / ${Math.ceil(tc.aging.total)}s elapsed</div>`;
      else if (c.cost) html += `<div class="tip-ok">Ready — 2 villagers can work on it via the Town Center.</div>`;
    }
    return html;
  }

  private ageTooltip(): string {
    const g = this.game;
    if (!g) return '';
    const st = g.teams[0];
    const tc = g.getTC(0);
    if (st.age >= 3) {
      return `<div class="tip-title"><span>Imperial Age</span><em>Apex of the realm</em></div><div class="tip-desc">Your chronicle stands at its zenith. Newly trained soldiers enjoy a <b>+30%</b> bonus to health and attack.</div>`;
    }
    const adv = AGE_DEFS[st.age].advance!;
    const next = AGE_DEFS[st.age + 1];
    if (tc?.aging) {
      const pct = Math.floor((tc.aging.progress / tc.aging.total) * 100);
      return `<div class="tip-title"><span>Advancing to ${next.name}</span><em>${pct}%</em></div><div class="tip-desc">Your scholars are at work. Training pauses at the Town Center until they finish.</div>`;
    }
    let unlocked = '';
    if (st.age === 0) unlocked = 'Unlocks the <b>Archery Range</b>, <b>Stable</b> and <b>Watch Tower</b>.';
    else if (st.age === 1) unlocked = 'Unlocks <b>Knights</b> in the Stable and lets experienced soldiers grow stronger.';
    else unlocked = 'The final age. All newly trained soldiers gain the full <b>+30%</b> bonus.';
    const miss = missingResources(st.resources, adv.cost);
    return `<div class="tip-title"><span>Advance to ${next.name}</span><em>${adv.time}s</em></div><div class="tip-desc">${next.motto}. ${unlocked} Each new age grants newly trained units <b>+10% health and attack</b>.</div><div class="tip-sep"></div><div class="tip-row"><div class="tip-cost">${this.costLine(adv.cost)}</div><span style="color:#a9997f">${adv.time}s research</span></div>${miss.length ? `<div class="tip-req">Need ${miss.map((m) => `${m.amount} ${RESOURCE_NAMES[m.kind].toLowerCase()}`).join(', ')}</div>` : '<div class="tip-ok">Ready — click to begin in your Town Center.</div>'}`;
  }

  // ---------------------------------------------------------------------------
  //  Game binding
  // ---------------------------------------------------------------------------
  attachGame(game: Game, renderer: Renderer, minimap: Minimap): void {
    this.game = game;
    this.renderer = renderer;
    this.minimap = minimap;
    this.commands = [];
    this.cmdKey = '';
    this.cmdEls.clear();
    this.selKey = '__unset__';
    this.selRefs = {};
    this.lastIdleId = 0;
    this.helpPausedGame = false;
    this.hideTip();
    this.toastsEl.innerHTML = '';
    this.bannerEl.innerHTML = '';
    this.hidePause();
    this.hideHelp();
    this.hideEnd();
    this.audio.init();
    this.hud.classList.remove('hidden');
    this.startScreen.classList.add('hidden');
    this.hideLoading();
    this.lastTick = 0;
    this.update(performance.now());
    this.syncTouchBar();
  }

  refreshSaveSlots(): void {
    const slots = listSaveSlots();
    let html = '';
    const ordered: SaveSlotKey[] = ['auto', '1', '2', '3'];
    for (const slot of ordered) {
      const info = slots[slot];
      const isAuto = slot === 'auto';
      const desc = info ? `${describeSave(info)}${info.savedAt ? ` · ${formatSavedAt(info.savedAt)}` : ''}` : isAuto ? 'Saved automatically while you play' : 'Empty chronicle';
      html += `<div class="save-slot ${info ? '' : 'empty'}">
        <span class="save-slot-badge">${slotRoman(slot)}</span>
        <div class="save-slot-info"><b>${slotName(slot)}</b><small>${desc}</small></div>
        ${isAuto ? '<span class="slot-auto-tag">Auto</span>' : `<button type="button" class="slot-btn" data-save-slot="${slot}">Save</button>`}
        <button type="button" class="slot-btn load" data-load-slot="${slot}" ${info ? '' : 'disabled'}>Load</button>
      </div>`;
    }
    this.saveSlotsEl.innerHTML = html;
  }

  flashSaveSlot(slot: SaveSlotKey): void {
    const btn = this.saveSlotsEl.querySelector(`[data-save-slot="${slot}"]`);
    const row = btn?.closest('.save-slot');
    if (row) {
      row.classList.add('just-saved');
      window.setTimeout(() => row.classList.remove('just-saved'), 1000);
    }
  }

  refreshContinue(): void {
    const latest = latestSave();
    if (!latest) {
      this.continueBtn.classList.add('hidden');
      return;
    }
    this.continueBtn.classList.remove('hidden');
    const m = latest.meta;
    this.continueLabel.textContent = `${slotName(latest.slot)} · ${AGE_DEFS[m.age]?.name ?? ''} · ${fmtTime(m.time)}`;
  }

  startLoading(text = 'Raising the banners…'): void {
    if (!this.loadingEl) {
      const el = document.createElement('div');
      el.id = 'loading-curtain';
      el.innerHTML = `<div class="load-crest">K</div><div class="loading-text">Raising the banners…</div>`;
      $('app').appendChild(el);
      this.loadingEl = el;
    }
    const label = this.loadingEl.querySelector<HTMLElement>('.loading-text');
    if (label) label.textContent = text;
    this.loadingEl.classList.remove('hidden');
    const btn = $<HTMLButtonElement>('btn-start');
    btn.disabled = true;
    $('btn-start-label').textContent = 'Raising the Banners…';
  }
  hideLoading(): void {
    this.loadingEl?.classList.add('hidden');
    const btn = $<HTMLButtonElement>('btn-start');
    if (btn) {
      btn.disabled = false;
      $('btn-start-label').textContent = 'Begin Conquest';
    }
    this.refreshContinue();
  }

  showStartScreen(): void {
    this.game = null;
    this.hideTip();
    this.hud.classList.add('hidden');
    this.hidePause();
    this.hideHelp();
    this.hideEnd();
    this.hideLoading();
    this.refreshContinue();
    this.refreshSaveSlots();
    this.startScreen.classList.remove('hidden');
  }

  // ---------------------------------------------------------------------------
  //  Modals
  // ---------------------------------------------------------------------------
  openHelp(fromGame: boolean): void {
    this.hideTip();
    if (fromGame && this.game && !this.game.ended) {
      this.helpPausedGame = true;
      this.actions.onPauseChange(true);
    }
    this.helpModal.classList.remove('hidden');
  }
  closeHelp(): void {
    this.helpModal.classList.add('hidden');
    if (this.helpPausedGame) {
      this.helpPausedGame = false;
      this.actions.onPauseChange(false);
    }
  }
  hideHelp(): void {
    this.helpModal.classList.add('hidden');
  }
  openPause(): void {
    if (!this.game || this.game.ended) return;
    this.hideTip();
    this.syncSegs();
    this.refreshSaveSlots();
    this.pauseModal.classList.remove('hidden');
    this.actions.onPauseChange(true);
  }
  closePause(): void {
    this.pauseModal.classList.add('hidden');
    this.actions.onPauseChange(false);
  }
  hidePause(): void {
    this.pauseModal.classList.add('hidden');
  }
  hideEnd(): void {
    this.endModal.classList.add('hidden');
  }

  showEnd(winner: 0 | 1, game: Game): void {
    this.hidePause();
    this.hideHelp();
    this.hideTip();
    const win = winner === 0;
    const st = game.teams[0];
    const total = st.gathered.food + st.gathered.wood + st.gathered.gold + st.gathered.stone;
    const diffName = DIFFICULTIES[game.difficulty].name;
    this.endCard.classList.toggle('victory', win);
    this.endCard.classList.toggle('defeat', !win);
    this.endContent.innerHTML = `
      <div class="end-crest">${icon(win ? 'crown' : 'shield')}</div>
      <div class="modal-kicker">${win ? 'The chronicle is written' : 'The chronicle is ended'}</div>
      <h2>${win ? 'Victory' : 'Defeat'}</h2>
      <p class="end-sub">${
        win
          ? 'The Crimson banner is torn from its keep. The Sunlit Vale is yours — may your reign be sung for generations.'
          : 'Your Town Center has fallen and the Crimson host holds the vale. Regroup, rebuild, and ride out again.'
      }</p>
      <div class="end-stats">
        <div class="end-stat"><b>${fmtTime(game.time)}</b><span>Battle Time</span></div>
        <div class="end-stat"><b>${st.unitsTrained}</b><span>Units Trained</span></div>
        <div class="end-stat"><b>${st.enemiesKilled}</b><span>Foes Slain</span></div>
        <div class="end-stat"><b>${Math.floor(total).toLocaleString()}</b><span>Resources Gathered</span></div>
        <div class="end-stat"><b>${st.buildingsBuilt}</b><span>Structures Raised</span></div>
        <div class="end-stat"><b>${st.unitsLost}</b><span>Units Lost</span></div>
        <div class="end-stat"><b>${st.buildingsLost}</b><span>Structures Lost</span></div>
        <div class="end-stat"><b>${diffName}</b><span>Difficulty</span></div>
      </div>
      <div class="end-actions">
        <button class="btn-primary" data-end-action="again"><span>${icon('retry')}</span> Play Again</button>
        <button class="btn-ghost" data-end-action="menu">Main Menu</button>
      </div>`;
    this.endModal.classList.remove('hidden');
  }

  // ---------------------------------------------------------------------------
  //  Toast / banner
  // ---------------------------------------------------------------------------
  toast(text: string, tone: 'info' | 'good' | 'warn' | 'danger' = 'info'): void {
    const existing = Array.from(this.toastsEl.children).find((c) => c.textContent === text);
    if (existing) existing.remove();
    while (this.toastsEl.children.length >= 2) this.toastsEl.firstElementChild?.remove();
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.textContent = text;
    this.toastsEl.appendChild(el);
    window.setTimeout(() => el.remove(), 4100);
  }

  banner(title: string, subtitle = '', tone: 'gold' | 'age' | 'danger' | 'victory' | 'defeat' = 'gold'): void {
    this.bannerEl.innerHTML = '';
    const el = document.createElement('div');
    el.className = `banner ${tone}`;
    el.innerHTML = `<h2>${title}</h2><div class="banner-rule"></div>${subtitle ? `<p>${subtitle}</p>` : ''}`;
    this.bannerEl.appendChild(el);
    window.setTimeout(() => {
      if (el.parentElement === this.bannerEl) el.remove();
    }, 4400);
  }

  ageFlash(): void {
    const el = $('age-flash');
    el.classList.remove('go');
    void el.offsetWidth;
    el.classList.add('go');
  }

  // ---------------------------------------------------------------------------
  //  Top bar
  // ---------------------------------------------------------------------------
  private updateTopbar(): void {
    const g = this.game;
    if (!g) return;
    const st = g.teams[0];
    const counts = g.getGatherCounts(0);
    for (const k of RESOURCE_ORDER) {
      const val = Math.floor(st.resources[k] + 1e-6);
      const v = $(`res-${k}`);
      if (v.textContent !== String(val)) v.textContent = String(val);
      const sub = $(`sub-${k}`);
      const txt = counts[k] > 0 ? `${counts[k]} gathering` : 'no gatherers';
      if (sub.textContent !== txt) sub.textContent = txt;
    }
    const pop = g.getPop(0);
    const cap = g.getPopCap(0);
    $('pop-val').textContent = String(pop);
    $('pop-cap').textContent = String(cap);
    $('pop-pill').classList.toggle('danger', pop >= cap);

    const idle = [...g.units.values()].filter((u) => u.alive && u.team === 0 && u.type === 'villager' && u.order.type === 'idle').length;
    $('idle-count').textContent = String(idle);
    $('btn-idle').classList.toggle('has-idle', idle > 0);

    const age = st.age;
    const adef = AGE_DEFS[age];
    document.documentElement.style.setProperty('--age-color', adef.color);
    $('age-roman').textContent = adef.roman;
    $('age-name').textContent = adef.name;
    $('age-motto').textContent = adef.motto;

    const tc = g.getTC(0);
    const btn = $('btn-age');
    const title = $('age-btn-title');
    const sub = $('age-btn-sub');
    const prog = $('age-progress');
    btn.classList.remove('ready', 'cant', 'aging', 'maxed');
    if (tc?.aging && age < 3) {
      const adv = AGE_DEFS[age].advance!;
      const k = Math.min(1, tc.aging.progress / tc.aging.total);
      btn.classList.add('aging');
      title.textContent = adv.to;
      sub.textContent = `Advancing · ${Math.floor(k * 100)}%`;
      prog.firstElementChild!.setAttribute('style', `width:${(k * 100).toFixed(1)}%`);
    } else if (age >= 3) {
      btn.classList.add('maxed');
      title.textContent = 'Imperial Age';
      sub.textContent = 'Apex of the realm';
      prog.firstElementChild!.setAttribute('style', 'width:0%');
    } else {
      const adv = AGE_DEFS[age].advance!;
      const ok = canAfford(st.resources, adv.cost);
      btn.classList.add(ok ? 'ready' : 'cant');
      title.textContent = adv.to;
      sub.textContent = `Advance · ${shortCost(adv.cost)}`;
      prog.firstElementChild!.setAttribute('style', 'width:0%');
    }

    $('game-time').textContent = fmtTime(g.time);
    $('enemy-age').textContent = `Crimson · ${AGE_DEFS[g.teams[1].age].name}`;
    const dl = $('difficulty-label');
    const dn = DIFFICULTIES[g.difficulty].name;
    if (dl.textContent !== dn) dl.textContent = dn;
  }

  // ---------------------------------------------------------------------------
  //  Commands
  // ---------------------------------------------------------------------------
  private makeTrainCmd(ut: UnitType, hotkey: string): UiCommand {
    const def = UNIT_DEFS[ut];
    return {
      id: `train:${ut}`,
      kind: 'train',
      label: def.name,
      title: def.name,
      role: def.role,
      desc: def.desc,
      hotkey,
      cost: def.cost,
      iconUrl: this.bank.unitIcon(ut, 0),
      reqAge: ut === 'villager' ? undefined : def.minAge,
    };
  }

  private commandKey(): string {
    const g = this.game!;
    const ownU = g.selectedUnits.filter((u) => u.team === 0);
    const ownB = g.selectedBuildings.filter((b) => b.team === 0);
    let k = `${g.selectionVersion}|${g.teams[0].age}|${g.placing ? g.placing.type : ''}|${g.attackMoveMode ? 1 : 0}`;
    if (ownU.length) k += '|u' + ownU.map((u) => u.type).join(',');
    if (ownB.length) {
      const b = ownB[0];
      k += `|b${b.id}:${b.constructed ? 1 : 0}:${b.aging ? 1 : 0}:${b.type}`;
    }
    return k;
  }

  private refreshCommands(force = false): void {
    const g = this.game;
    if (!g) return;
    const key = this.commandKey();
    if (!force && key === this.cmdKey) return;
    this.cmdKey = key;
    const cmds: UiCommand[] = [];
    const ownUnits = g.selectedUnits.filter((u) => u.team === 0);
    const ownBlds = g.selectedBuildings.filter((b) => b.team === 0);
    if (ownUnits.length) {
      const allVill = ownUnits.every((u) => u.type === 'villager');
      if (allVill) {
        for (const bt of BUILD_ORDER) {
          const def = BUILDING_DEFS[bt];
          cmds.push({
            id: `build:${bt}`,
            kind: 'build',
            label: def.name,
            title: def.name,
            role: def.role,
            desc: def.desc,
            hotkey: def.hotkey ?? '',
            cost: def.cost,
            iconUrl: this.bank.buildingIcon(bt, 0),
            reqAge: def.minAge,
          });
        }
        cmds.push({ id: 'stop', kind: 'action', label: 'Stop', title: 'Stop', role: 'Command', desc: 'Halt the selected villagers and cancel their current orders.', hotkey: 'X', iconName: 'stop' });
      } else {
        cmds.push({ id: 'attackMove', kind: 'action', label: 'Attack Move', title: 'Attack-Move', role: 'Command', desc: 'March to the chosen point. Soldiers engage any enemies they meet along the way.', hotkey: 'A', iconName: 'attackMove' });
        cmds.push({ id: 'stop', kind: 'action', label: 'Stop', title: 'Stop', role: 'Command', desc: 'Halt the selected soldiers and cancel their current orders.', hotkey: 'S', iconName: 'stop' });
      }
    } else if (ownBlds.length) {
      const b = ownBlds[0];
      if (b.constructed) {
        if (b.type === 'towncenter') {
          cmds.push(this.makeTrainCmd('villager', 'Q'));
          if (g.teams[0].age < 3) {
            const adv = AGE_DEFS[g.teams[0].age].advance!;
            cmds.push({
              id: 'age',
              kind: 'action',
              label: b.aging ? 'Advancing' : 'Advance Age',
              title: b.aging ? `Advancing to ${adv.to}` : `Advance to ${adv.to}`,
              role: 'Town Center',
              desc: b.aging ? 'Your scholars are at work. Training pauses until the new age dawns.' : `Enter the ${adv.to}. Unlocks new structures and soldiers; newly trained units gain +10% health and attack.`,
              hotkey: 'E',
              cost: b.aging ? undefined : adv.cost,
              iconName: 'crown',
              active: !!b.aging,
            });
          }
        } else if (b.def.trains) {
          const keys = ['Q', 'W', 'E'];
          b.def.trains.forEach((ut, i) => {
            cmds.push(this.makeTrainCmd(ut, keys[i] ?? 'Q'));
          });
        }
      }
      if (b.constructed && (b.def.wall || b.def.gate)) {
        cmds.push({
          id: 'demolish',
          kind: 'action',
          label: 'Demolish',
          title: b.def.name === 'Gate' ? 'Demolish Gate' : 'Demolish Wall',
          role: 'Command',
          desc: 'Tear down this fortification to reopen the way. No resources are refunded.',
          hotkey: 'Del',
          iconName: 'stop',
        });
      }
    }
    this.commands = cmds;
    this.cmdEls.clear();
    this.cmdGrid.innerHTML = '';
    if (!cmds.length) {
      const enemySelected = g.selectedIds.length > 0 && ownUnits.length === 0 && ownBlds.length === 0;
      const cmdVerb = this.touch ? 'Two-finger tap' : 'Right-click';
      if (enemySelected) {
        this.cmdGrid.innerHTML = `<div class="cmd-empty"><span class="ce-ico">${icon('target')}</span><b>Rival Realm</b><span>${cmdVerb} enemy units and structures with your soldiers to attack them.</span></div>`;
      } else if (ownBlds.length && !ownBlds[0].constructed) {
        this.cmdGrid.innerHTML = `<div class="cmd-empty"><span class="ce-ico">${icon('clock')}</span><b>Under Construction</b><span>Your villagers are raising this ${ownBlds[0].def.name.toLowerCase()}. ${cmdVerb} it with more villagers to speed the work.</span></div>`;
      } else if (ownBlds.length) {
        const b = ownBlds[0];
        this.cmdGrid.innerHTML = `<div class="cmd-empty"><span class="ce-ico">${icon(b.type === 'farm' ? 'food' : 'banner')}</span><b>${b.def.name}</b><span>${b.type === 'farm' ? `Villagers harvest this field automatically. ${cmdVerb} it with idle villagers to put them to work.` : `No commands for this structure. ${cmdVerb} the ground or a resource to set a rally point for new units.`}</span></div>`;
      } else if (this.touch) {
        this.cmdGrid.innerHTML = `<div class="cmd-empty"><span class="ce-ico">${icon('sword')}</span><b>Awaiting Orders</b><span>Tap a villager to build, or a structure to train soldiers. Drag one finger to pan · pinch with two to zoom.</span></div>`;
      } else {
        this.cmdGrid.innerHTML = `<div class="cmd-empty"><span class="ce-ico">${icon('sword')}</span><b>Awaiting Orders</b><span>Select a villager to build, or a structure to train soldiers.<br/><kbd>H</kbd> Town Center · <kbd>.</kbd> Idle villager</span></div>`;
      }
      return;
    }
    for (const c of cmds) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'cmd';
      el.dataset.cmd = c.id;
      el.dataset.tipkey = `cmd:${c.id}`;
      const locked = c.reqAge !== undefined && g.teams[0].age < c.reqAge;
      if (locked) el.classList.add('locked');
      const iconHtml = c.iconUrl
        ? `<img class="cmd-img" src="${c.iconUrl}" alt="" draggable="false"/>`
        : `<span class="cmd-img" style="padding:5px;color:#f4d795">${icon(c.iconName ?? 'info')}</span>`;
      el.innerHTML = `<span class="cmd-key">${c.hotkey}</span>${iconHtml}<span class="cmd-name">${c.label}</span><span class="cmd-cost">${c.cost ? costPairHtml(c.cost) : ''}</span>${locked ? `<span class="cmd-lock">${icon('lock')}</span>` : ''}`;
      this.cmdGrid.appendChild(el);
      this.cmdEls.set(c.id, el);
    }
    this.updateCommandState();
  }

  private updateCommandState(): void {
    const g = this.game;
    if (!g) return;
    const st = g.teams[0];
    for (const c of this.commands) {
      const el = this.cmdEls.get(c.id);
      if (!el) continue;
      const locked = c.reqAge !== undefined && st.age < c.reqAge;
      el.classList.toggle('locked', locked);
      const unaff = !!c.cost && !canAfford(st.resources, c.cost);
      el.classList.toggle('unaffordable', unaff && !locked);
      let active = !!c.active;
      if (c.id === 'attackMove') active = g.attackMoveMode;
      if (c.id === 'age') {
        const tc = g.getTC(0);
        active = !!tc?.aging;
      }
      if (c.kind === 'build' && g.placing) active = g.placing.type === c.id.slice(6);
      el.classList.toggle('active', active);
    }
  }

  executeCommand(id: string): void {
    const g = this.game;
    if (!g || g.ended) return;
    const c = this.cmdById(id);
    if (!c) return;
    const st = g.teams[0];
    if (c.reqAge !== undefined && st.age < c.reqAge) {
      this.audio.play('error');
      this.toast(`Requires ${AGE_DEFS[c.reqAge].name}`, 'warn');
      return;
    }
    if (c.kind === 'build') {
      if (c.cost && !canAfford(st.resources, c.cost)) {
        this.flashMissing(c.cost);
        g.notEnough(c.cost, 0);
        return;
      }
      const type = id.slice(6) as BuildingType;
      if (g.placing && g.placing.type === type) {
        g.placing = null;
        this.audio.play('click');
        this.updateCommandState();
        return;
      }
      this.actions.onStartPlacement(type);
      this.audio.play('click');
      return;
    }
    if (c.kind === 'train') {
      const b = g.selectedBuildings.filter((x) => x.team === 0)[0];
      if (!b) return;
      const ut = id.slice(6) as UnitType;
      const def = UNIT_DEFS[ut];
      if (c.cost && !canAfford(st.resources, c.cost)) {
        this.flashMissing(c.cost);
        g.notEnough(def.cost, 0);
        return;
      }
      if (g.queueUnit(b.id, ut)) {
        this.selKey = '';
        this.rebuildSelection(true);
        this.updateSelectionDynamic();
      }
      return;
    }
    switch (id) {
      case 'age':
        this.advanceAge();
        break;
      case 'attackMove':
        if (g.attackMoveMode) {
          g.attackMoveMode = false;
        } else {
          g.attackMoveMode = true;
          g.placing = null;
          this.toast('Attack-move armed — left-click a destination', 'info');
        }
        this.audio.play('click');
        break;
      case 'stop':
        g.stopPlayer();
        break;
      case 'demolish': {
        const b = g.selectedBuildings.filter((x) => x.team === 0)[0];
        if (b && g.demolishBuilding(b.id)) {
          this.soundPlay('build');
          this.selKey = '';
          this.cmdKey = '';
        }
        break;
      }
    }
    this.refreshCommands();
    this.updateCommandState();
  }

  private soundPlay(name: string): void {
    this.audio.play(name);
  }

  advanceAge(): void {
    const g = this.game;
    if (!g || g.ended) return;
    const st = g.teams[0];
    const tc = g.getTC(0);
    if (!tc) return;
    if (tc.aging) {
      this.toast('Your scholars are already at work', 'info');
      this.audio.play('click');
      return;
    }
    if (st.age >= 3) {
      this.toast('You already lead the Imperial Age', 'info');
      return;
    }
    const adv = AGE_DEFS[st.age].advance!;
    if (!canAfford(st.resources, adv.cost)) {
      this.flashMissing(adv.cost);
      g.notEnough(adv.cost, 0);
      return;
    }
    if (g.startAgeAdvance(0)) {
      if (!g.selectedIds.includes(tc.id)) g.setSelection([tc.id]);
      this.actions.onCenterOn(tc.x, tc.y);
      this.audio.play('click');
      this.selKey = '';
      this.refreshCommands();
    }
  }

  private flashMissing(cost: Partial<ResAmounts>): void {
    const g = this.game;
    if (!g) return;
    for (const k of RESOURCE_ORDER) {
      if ((cost[k] ?? 0) > g.teams[0].resources[k] + 1e-6) {
        const el = document.querySelector<HTMLElement>(`.res-item[data-res="${k}"]`);
        if (!el) continue;
        el.classList.remove('flash');
        void el.offsetWidth;
        el.classList.add('flash');
        window.setTimeout(() => el.classList.remove('flash'), 560);
      }
    }
  }

  private commandKeyFor(key: string): string {
    return key.toLowerCase();
  }

  triggerHotkey(key: string): boolean {
    if (!this.game || this.game.ended) return false;
    let k = this.commandKeyFor(key);
    if (k === 'delete' || k === 'backspace') k = 'del';
    const c = this.commands.find((x) => x.hotkey.toLowerCase() === k);
    if (!c) return false;
    this.executeCommand(c.id);
    return true;
  }

  // ---------------------------------------------------------------------------
  //  Selection panel
  // ---------------------------------------------------------------------------
  private selectionSignature(): string {
    const g = this.game!;
    return g.selectedIds
      .map((id) => {
        const u = g.units.get(id);
        if (u && u.alive) return `u${id}:${u.team}`;
        const b = g.buildings.get(id);
        if (b && b.alive) return `b${id}:${b.team}:${b.constructed ? 1 : 0}:${b.aging ? 1 : 0}:${b.queue.length}:${b.type}`;
        return '';
      })
      .join('|');
  }

  private rebuildSelection(force = false): void {
    const g = this.game;
    if (!g) return;
    const sig = this.selectionSignature();
    if (!force && sig === this.selKey) return;
    this.selKey = sig;
    this.selRefs = {};
    const units = g.selectedUnits;
    if (units.length) {
      this.selBody.innerHTML = units.length === 1 ? this.singleUnitHtml(g, units[0]) : this.groupUnitsHtml(g, units);
    } else {
      const blds = g.selectedBuildings;
      if (blds.length) this.selBody.innerHTML = this.buildingHtml(g, blds[0]);
      else {
        this.selBody.innerHTML = `<div class="sel-empty">
          <div class="crest">${icon('crown')}</div>
          <div>
            <b>Your Realm Awaits</b>
            <p>${this.touch ? 'Tap a villager or soldier to select them, then <b>two-finger tap</b> a tree, bush, gold vein or the ground to give an order. Use the quick bar for <b>Army</b>, <b>Box</b> select, <b>Command</b>, <b>Keep</b> and <b>Idle</b>.' : 'Left-click a villager to gather and build, or drag a box around your soldiers. Right-click the world to issue orders. Press <kbd>H</kbd> to return to your Town Center, or <kbd>.</kbd> to find an idle villager.'}</p>
          </div>
        </div>`;
        return;
      }
    }
    // collect dynamic refs
    const refs: SelRefs = {};
    const q = (name: string): HTMLElement | null => this.selBody.querySelector<HTMLElement>(`[data-ref="${name}"]`);
    refs.hpFill = q('hp');
    refs.hpText = q('hptext');
    refs.status = q('status');
    refs.ageFill = q('agefill');
    refs.ageText = q('agetext');
    refs.qprog = this.selBody.querySelector<HTMLElement>('[data-qprog="0"]');
    if (units.length) refs.unitIds = units.map((u) => u.id);
    else refs.buildingId = g.selectedBuildings[0]?.id;
    this.selRefs = refs;
  }

  private unitChips(u: Unit): string {
    const d = u.def;
    let html = '';
    html += `<span class="stat-chip">Attack <b>${fmtNum(u.attack)}</b></span>`;
    html += `<span class="stat-chip">Armor <b>${u.armor}</b></span>`;
    html += `<span class="stat-chip">Speed <b>${u.speed.toFixed(2)}</b></span>`;
    html += `<span class="stat-chip">${d.range >= 1 ? 'Range' : 'Reach'} <b>${d.range >= 1 ? d.range : d.range.toFixed(1)}</b></span>`;
    if (d.bonus) html += `<span class="stat-chip">+${d.bonus.amount} vs ${d.bonus.tag}</span>`;
    return html;
  }

  private singleUnitHtml(g: Game, u: Unit): string {
    const enemy = u.team !== 0;
    const team = TEAM_STYLES[u.team];
    const pct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
    return `<div class="sel-wrap">
      <div class="portrait ${enemy ? 'enemy' : ''}">
        <img src="${this.bank.unitIcon(u.type, u.team)}" alt="" draggable="false"/>
        <span class="p-team">${enemy ? 'Crimson' : 'Azure'}</span>
      </div>
      <div class="sel-info">
        <div class="sel-head"><span class="sel-name">${u.def.name}</span><span class="sel-role">${u.def.role} · ${team.name}${u.ageTrained > 0 ? ` · +${u.ageTrained * 10}% veteran` : ''}</span></div>
        <div class="hpbar ${enemy ? 'enemy' : ''}"><i data-ref="hp" style="width:${pct.toFixed(1)}%"></i><span data-ref="hptext">${Math.ceil(u.hp)} / ${u.maxHp}</span></div>
        <div class="stats-row">${this.unitChips(u)}</div>
        <div class="sel-desc">${u.def.desc}</div>
        <div class="sel-status" data-ref="status">${g.unitStatus(u)}</div>
      </div>
    </div>`;
  }

  private groupUnitsHtml(g: Game, units: Unit[]): string {
    const first = units[0];
    const own = units.every((u) => u.team === 0);
    const enemy = !own;
    const counts = new Map<UnitType, number>();
    for (const u of units) counts.set(u.type, (counts.get(u.type) ?? 0) + 1);
    const totalHp = units.reduce((s, u) => s + u.hp, 0);
    const totalMax = units.reduce((s, u) => s + u.maxHp, 0);
    const pct = totalMax > 0 ? (totalHp / totalMax) * 100 : 0;
    const same = counts.size === 1;
    const name = same ? PLURALS[first.type] : units.every((u) => u.type === 'villager') ? 'Villagers' : 'War Party';
    const role = same ? first.def.role : units.every((u) => u.type === 'villager') ? 'Economy' : 'Mixed company';
    let chips = '';
    for (const [t, n] of counts) {
      chips += `<span class="group-chip"><img src="${this.bank.unitIcon(t, first.team)}" alt=""/>${UNIT_DEFS[t].name} ×${n}</span>`;
    }
    const desc = same ? first.def.desc : units.some((u) => u.type === 'villager') ? 'A mixed company of villagers and soldiers. Villagers gather and build; soldiers fight.' : 'A mixed host of soldiers. Use Attack-Move (A) to march and engage enemies along the way.';
    return `<div class="sel-wrap">
      <div class="portrait ${enemy ? 'enemy' : ''}">
        <img src="${this.bank.unitIcon(first.type, first.team)}" alt="" draggable="false"/>
        <span class="p-count">${units.length}</span>
        <span class="p-team">${enemy ? 'Crimson' : 'Azure'}</span>
      </div>
      <div class="sel-info">
        <div class="sel-head"><span class="sel-name">${name}</span><span class="sel-role">${role}</span></div>
        <div class="hpbar ${enemy ? 'enemy' : ''}"><i data-ref="hp" style="width:${pct.toFixed(1)}%"></i><span data-ref="hptext">${Math.ceil(totalHp)} / ${totalMax}</span></div>
        <div class="group-chips">${chips}</div>
        <div class="sel-desc">${desc}</div>
        <div class="sel-status" data-ref="status">Awaiting orders</div>
      </div>
    </div>`;
  }

  private buildingHtml(g: Game, b: Building): string {
    const def = b.def;
    const enemy = b.team !== 0;
    const own = !enemy;
    const team = TEAM_STYLES[b.team];
    const barHtml = b.constructed
      ? `<div class="hpbar ${enemy ? 'enemy' : ''}"><i data-ref="hp" style="width:${Math.min(100, (b.hp / b.maxHp) * 100).toFixed(1)}%"></i><span data-ref="hptext">${Math.ceil(b.hp)} / ${b.maxHp}</span></div>`
      : `<div class="hpbar work"><i data-ref="hp" style="width:${Math.min(100, (b.buildProgress / def.buildTime) * 100).toFixed(1)}%"></i><span data-ref="hptext">0% built</span></div>`;
    const agingHtml = b.aging
      ? `<div class="hpbar work"><i data-ref="agefill" style="width:${Math.min(100, (b.aging.progress / b.aging.total) * 100).toFixed(1)}%"></i><span data-ref="agetext">${AGE_DEFS[g.teams[b.team].age].advance?.to ?? ''} · ${Math.floor((b.aging.progress / b.aging.total) * 100)}%</span></div>`
      : '';
    const chips: string[] = [];
    chips.push(`<span class="stat-chip">Armor <b>${def.armor}</b></span>`);
    chips.push(`<span class="stat-chip">Vision <b>${def.vision}</b></span>`);
    if (def.popBonus) chips.push(`<span class="stat-chip">Population <b>+${def.popBonus}</b></span>`);
    if (def.dropoff) chips.push(`<span class="stat-chip">Drop-off <b>${def.dropoff.map((k) => RESOURCE_NAMES[k]).join(', ')}</b></span>`);
    if (def.wall) chips.push(`<span class="stat-chip">Blocks <b>All movement</b></span>`);
    if (def.gate) chips.push(`<span class="stat-chip">Passage <b>${own ? 'Your troops' : 'Owner only'}</b></span>`);
    if (def.attack) {
      const dmg = Math.round(def.attack.damage * (1 + g.teams[b.team].age * 0.2));
      chips.push(`<span class="stat-chip">Arrows <b>${dmg} dmg</b></span>`);
      chips.push(`<span class="stat-chip">Range <b>${def.attack.range}</b></span>`);
    }
    let queueHtml = '';
    const hasQueue = !!def.trains && b.constructed;
    if (hasQueue) {
      const maxSlots = 5;
      let slots = '';
      for (let i = 0; i < maxSlots; i++) {
        const q = b.queue[i];
        if (q) {
          const ud = UNIT_DEFS[q.unit];
          const img = this.bank.unitIcon(q.unit, b.team);
          const prog = i === 0 ? `<span class="q-prog" data-qprog="0" style="width:${Math.min(100, (q.progress / q.total) * 100).toFixed(1)}%"></span>` : '';
          slots += own
            ? `<button type="button" class="queue-slot ${i === 0 ? 'active' : ''}" data-queue-index="${i}" data-tipkey="queue:${b.id}:${i}" aria-label="Cancel ${ud.name}"><img src="${img}" alt="" draggable="false"/>${prog}</button>`
            : `<span class="queue-slot ${i === 0 ? 'active' : ''}" data-tipkey="queue:${b.id}:${i}"><img src="${img}" alt="" draggable="false"/>${prog}</span>`;
        } else {
          slots += `<span class="queue-slot empty"></span>`;
        }
      }
      queueHtml = `<div class="queue-row"><span class="queue-label">Training</span>${slots}</div>`;
    }
    const statusHtml = `<div class="sel-status" data-ref="status"></div>`;
    const desc = hasQueue ? '' : `<div class="sel-desc">${def.desc}</div>`;
    return `<div class="sel-wrap">
      <div class="portrait ${enemy ? 'enemy' : ''}">
        <img src="${this.bank.buildingIcon(b.type, b.team)}" alt="" draggable="false"/>
        <span class="p-team">${enemy ? 'Crimson' : 'Azure'}</span>
      </div>
      <div class="sel-info">
        <div class="sel-head"><span class="sel-name">${def.name}</span><span class="sel-role">${def.role}${b.constructed ? '' : ' · Foundation'}</span></div>
        ${barHtml}
        ${agingHtml}
        <div class="stats-row">${chips.join('')}</div>
        ${desc}
        ${queueHtml}
        ${statusHtml}
      </div>
    </div>`;
  }

  private updateSelectionDynamic(): void {
    const g = this.game;
    if (!g) return;
    const refs = this.selRefs;
    if (refs.unitIds) {
      let hp = 0;
      let max = 0;
      const alive: Unit[] = [];
      for (const id of refs.unitIds) {
        const u = g.units.get(id);
        if (u && u.alive) {
          hp += u.hp;
          max += u.maxHp;
          alive.push(u);
        }
      }
      if (!alive.length) return;
      if (refs.hpFill) refs.hpFill.style.width = `${Math.max(0, Math.min(100, (hp / max) * 100)).toFixed(1)}%`;
      if (refs.hpText) refs.hpText.textContent = `${Math.ceil(hp)} / ${max}`;
      const first = alive[0];
      if (refs.status) {
        let txt: string;
        let cls = 'sel-status';
        if (alive.length === 1) {
          txt = g.unitStatus(first);
          if (first.order.type === 'attack') cls += ' war';
          else if (first.order.type !== 'idle') cls += ' busy';
        } else {
          const idle = alive.filter((u) => u.order.type === 'idle').length;
          const war = alive.filter((u) => u.order.type === 'attack').length;
          const builders = alive.filter((u) => u.order.type === 'build').length;
          if (war > 0) {
            txt = `${war} in combat · ${alive.length - war} on the move`;
            cls += ' war';
          } else if (idle === alive.length) {
            txt = 'Awaiting orders';
          } else if (builders === alive.length) {
            txt = 'Raising a structure';
            cls += ' busy';
          } else {
            txt = `${alive.length - idle} on duty · ${idle} idle`;
            cls += ' busy';
          }
        }
        refs.status.textContent = txt;
        refs.status.className = cls;
      }
      return;
    }
    if (refs.buildingId !== undefined) {
      const b = g.buildings.get(refs.buildingId);
      if (!b || !b.alive) return;
      if (refs.hpFill) {
        if (b.constructed) refs.hpFill.style.width = `${Math.max(0, Math.min(100, (b.hp / b.maxHp) * 100)).toFixed(1)}%`;
        else refs.hpFill.style.width = `${Math.min(100, (b.buildProgress / b.def.buildTime) * 100).toFixed(1)}%`;
      }
      if (refs.hpText) {
        if (b.constructed) refs.hpText.textContent = `${Math.ceil(b.hp)} / ${b.maxHp}`;
        else refs.hpText.textContent = `${Math.floor((b.buildProgress / b.def.buildTime) * 100)}% built`;
      }
      if (b.aging && refs.ageFill && refs.ageText) {
        const k = Math.min(1, b.aging.progress / b.aging.total);
        refs.ageFill.style.width = `${(k * 100).toFixed(1)}%`;
        refs.ageText.textContent = `${AGE_DEFS[g.teams[b.team].age].advance?.to ?? ''} · ${Math.floor(k * 100)}%`;
      }
      if (refs.qprog && b.queue[0]) {
        const q = b.queue[0];
        refs.qprog.style.width = `${Math.min(100, (q.progress / q.total) * 100).toFixed(1)}%`;
      }
      if (refs.status) {
        let txt: string;
        let cls = 'sel-status';
        if (!b.constructed) {
          txt = `Under construction — ${Math.floor((b.buildProgress / b.def.buildTime) * 100)}%`;
          cls += ' busy';
        } else if (b.aging) {
          txt = `Scholars at work — ${Math.ceil(b.aging.total - b.aging.progress)}s remaining`;
          cls += ' busy';
        } else if (b.queue.length) {
          const q = b.queue[0];
          const ud = UNIT_DEFS[q.unit];
          if (q.progress >= q.total) txt = `Waiting for housing to train ${ud.name}`;
          else txt = `Training ${ud.name} — ${Math.floor((q.progress / q.total) * 100)}%`;
          cls += ' busy';
        } else if (b.type === 'farm') {
          txt = `Golden wheat remaining: ${Math.ceil(b.food)} food`;
          cls += ' busy';
        } else {
          txt = b.def.role;
        }
        refs.status.textContent = txt;
        refs.status.className = cls;
      }
    }
  }

  // ---------------------------------------------------------------------------
  //  Per-frame throttled update
  // ---------------------------------------------------------------------------
  update(now: number): void {
    if (!this.game) return;
    if (now - this.lastTick < 95) return;
    this.lastTick = now;
    this.game.pruneSelection();
    this.refreshCommands();
    this.rebuildSelection();
    this.updateTopbar();
    this.updateSelectionDynamic();
    this.updateCommandState();
    this.refreshTip();
    this.syncTouchBar();
  }

  // ---------------------------------------------------------------------------
  //  Idle / TC helpers
  // ---------------------------------------------------------------------------
  selectArmy(): boolean {
    const g = this.game;
    if (!g) return false;
    const army = [...g.units.values()].filter((u) => u.alive && u.team === 0 && u.type !== 'villager');
    if (!army.length) {
      this.toast('No soldiers yet — train some at a Barracks', 'info');
      return false;
    }
    let sx = 0;
    let sy = 0;
    for (const u of army) {
      sx += u.x;
      sy += u.y;
    }
    g.setSelection(army.map((u) => u.id));
    this.actions.onCenterOn(sx / army.length, sy / army.length);
    this.selKey = '';
    this.refreshCommands(true);
    this.rebuildSelection(true);
    return true;
  }

  cycleIdle(): void {
    const g = this.game;
    if (!g) return;
    const idle = [...g.units.values()]
      .filter((u) => u.alive && u.team === 0 && u.type === 'villager' && u.order.type === 'idle')
      .sort((a, b) => a.id - b.id);
    if (!idle.length) {
      this.toast('No idle villagers — everyone is busy', 'info');
      this.audio.play('click');
      return;
    }
    const next = idle.find((u) => u.id > this.lastIdleId) ?? idle[0];
    this.lastIdleId = next.id;
    g.setSelection([next.id]);
    this.actions.onCenterOn(next.x, next.y);
    this.audio.play('select');
    this.selKey = '';
    this.refreshCommands(true);
    this.rebuildSelection(true);
  }

  selectTC(): void {
    const g = this.game;
    if (!g) return;
    const tc = g.getTC(0);
    if (!tc) return;
    g.setSelection([tc.id]);
    this.actions.onCenterOn(tc.x, tc.y);
    this.audio.play('select');
    this.selKey = '';
    this.refreshCommands(true);
    this.rebuildSelection(true);
  }
}

// Keep type-only imports referenced for TS isolated modules.
export type { GameEvent, BuildingDef, UnitDef };
