import type { BuildingType, TeamId, UnitType } from './config';
import { ART_SS, type Sprite } from './art';
import { makeBuildingArtSet, type BuildingArt, type BuildingArtSet } from './buildingart';
import { makeResourceSprites, type ResourceSpriteSet } from './ressprites';
import { makeUnitSprites, unitSpriteIndex } from './unitsprites';

export class SpriteBank {
  resources: ResourceSpriteSet;
  buildingSets: [BuildingArtSet, BuildingArtSet];
  private units = new Map<string, Sprite[]>();
  private trimCache = new WeakMap<Sprite, { x: number; y: number; w: number; h: number }>();
  private iconCache = new Map<string, string>();

  constructor() {
    this.resources = makeResourceSprites();
    this.buildingSets = [makeBuildingArtSet(0), makeBuildingArtSet(1)];
  }

  getUnit(type: UnitType, team: TeamId): Sprite[] {
    const key = `${team}:${type}`;
    let set = this.units.get(key);
    if (!set) {
      set = makeUnitSprites(type, team);
      this.units.set(key, set);
    }
    return set;
  }

  getBuilding(type: BuildingType, team: TeamId, variant = 0): BuildingArt {
    const set = this.buildingSets[team][type];
    return set[Math.max(0, Math.min(set.length - 1, variant))];
  }

  resourceSprite(kind: 'oak' | 'pine' | 'berry' | 'gold' | 'stone' | 'stump' | 'rubbleGold' | 'rubbleStone', variant = 0): Sprite {
    if (kind === 'stump' || kind === 'rubbleGold' || kind === 'rubbleStone') return this.resources[kind];
    const arr = this.resources[kind];
    return arr[Math.abs(variant) % arr.length];
  }

  trim(s: Sprite): { x: number; y: number; w: number; h: number } {
    let t = this.trimCache.get(s);
    if (t) return t;
    const c = s.canvas;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    const data = g.getImageData(0, 0, c.width, c.height).data;
    let minX = c.width, minY = c.height, maxX = 0, maxY = 0;
    const step = 2;
    for (let y = 0; y < c.height; y += step) {
      for (let x = 0; x < c.width; x += step) {
        if (data[(y * c.width + x) * 4 + 3] > 14) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) {
      t = { x: 0, y: 0, w: c.width, h: c.height };
    } else {
      minX = Math.max(0, minX - 2);
      minY = Math.max(0, minY - 2);
      maxX = Math.min(c.width - 1, maxX + 2);
      maxY = Math.min(c.height - 1, maxY + 2);
      t = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
    }
    this.trimCache.set(s, t);
    return t;
  }

  private toIcon(s: Sprite, key: string, out = 112, pad = 6): string {
    const cached = this.iconCache.get(key);
    if (cached) return cached;
    const box = this.trim(s);
    const c = document.createElement('canvas');
    c.width = out;
    c.height = out;
    const g = c.getContext('2d')!;
    const scale = Math.min((out - pad * 2) / box.w, (out - pad * 2) / box.h);
    const dw = box.w * scale;
    const dh = box.h * scale;
    const dx = (out - dw) / 2;
    const dy = (out - dh) / 2 + (box.h < s.canvas.height * 0.8 ? 2 : 0);
    g.imageSmoothingQuality = 'high';
    g.drawImage(s.canvas, box.x, box.y, box.w, box.h, dx, dy, dw, dh);
    const url = c.toDataURL('image/png');
    this.iconCache.set(key, url);
    return url;
  }

  unitIcon(type: UnitType, team: TeamId = 0): string {
    const sprites = this.getUnit(type, team);
    // direction 2 faces the camera; walk frame 0 gives a readable pose
    const s = sprites[unitSpriteIndex(2, 0)];
    return this.toIcon(s, `unit:${type}:${team}`, 112, 4);
  }

  buildingIcon(type: BuildingType, team: TeamId = 0): string {
    const variant = type === 'farm' ? 2 : type === 'wall' ? 10 : 0;
    const art = this.getBuilding(type, team, variant);
    return this.toIcon(art.sprite, `bld:${type}:${team}`, 112, 4);
  }
}

export function spriteScale(): number {
  return ART_SS;
}
