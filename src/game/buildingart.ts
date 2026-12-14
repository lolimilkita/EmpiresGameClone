import { TEAM_STYLES, type BuildingType } from './config';
import {
  archWindow,
  fillCircle as circ,
  fillCircle,
  fillEllipse,
  fillRR,
  groundShadow,
  hangBanner,
  isoBox,
  linGrad,
  makeSprite,
  plasterTexture,
  poly,
  radGrad,
  rgba,
  seg,
  shade,
  shieldShape,
  stoneTexture,
  timberBeam,
  type P,
  type Sprite,
} from './art';

type Point = P;

export interface BuildingExtras {
  flags: { x: number; y: number; size?: 'small' | 'large' }[];
  windmill?: { x: number; y: number };
  chimneys: { x: number; y: number }[];
  barY: number;
  topY: number;
}

export interface BuildingArt {
  sprite: Sprite;
  extras: BuildingExtras;
}

export type BuildingArtSet = Record<BuildingType, BuildingArt[]>;

function lerpP(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

const STONE_COLS = {
  left: '#8c887e',
  right: '#b6ae9f',
  top: '#c6bfb1',
  outline: 'rgba(30,24,18,.55)',
};

const PLINTH_COLS = {
  left: '#77736b',
  right: '#99938a',
  top: '#aaa498',
  outline: 'rgba(28,22,16,.55)',
};

function stoneCourse(g: CanvasRenderingContext2D, a: Point, b: Point, h: number, cols: { top: string; bottom: string; joint?: string }): void {
  const a2 = { x: a.x, y: a.y - h };
  const b2 = { x: b.x, y: b.y - h };
  poly(g, [a2, b2, b, a], linGrad(g, a.x, 0, b.x, 0, [[0, cols.top], [1, cols.bottom]]));
  // brick joints
  const rows = Math.max(2, Math.round(h / 9));
  g.save();
  g.beginPath();
  g.moveTo(a2.x, a2.y);
  g.lineTo(b2.x, b2.y);
  g.lineTo(b.x, b.y);
  g.lineTo(a.x, a.y);
  g.closePath();
  g.clip();
  const jc = cols.joint ?? 'rgba(40,34,26,.26)';
  for (let r = 1; r < rows; r++) {
    const t = r / rows;
    const p0 = lerpP(a, a2, t);
    const p1 = lerpP(b, b2, t);
    seg(g, p0.x, p0.y, p1.x, p1.y, jc, 0.9, 'butt');
    seg(g, p0.x, p0.y + 1.6, p1.x, p1.y + 1.6, 'rgba(255,248,228,.15)', 0.7, 'butt');
    const n = 5 + (r % 2);
    for (let i = 0; i < n; i++) {
      const u = (i + (r % 2) * 0.5) / n + 0.03;
      if (u > 1) continue;
      const j0 = lerpP(p0, p1, u);
      const j1 = lerpP(lerpP(a, a2, (r - 1) / rows), lerpP(b, b2, (r - 1) / rows), u);
      seg(g, j0.x, j0.y, j1.x, j1.y, jc, 0.8, 'butt');
    }
  }
  g.restore();
  poly(g, [a2, b2, b, a], undefined, 'rgba(30,24,18,.42)', 1.2);
}

function timberFrame(
  g: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  h: number,
  posts: number,
  col = '#5b3d24',
  hi = '#805a33',
  braceDir = 1,
  topV = 0.94,
  bottomV = 0.06,
): void {
  const P3 = (t: number, v: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - h * v });
  // sill & plate
  timberBeam(g, P3(0, bottomV).x, P3(0, bottomV).y, P3(1, bottomV).x, P3(1, bottomV).y, 3.4, col, hi);
  timberBeam(g, P3(0, topV).x, P3(0, topV).y, P3(1, topV).x, P3(1, topV).y, 3.6, col, hi);
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const p0 = P3(t, bottomV);
    const p1 = P3(t, topV);
    timberBeam(g, p0.x, p0.y, p1.x, p1.y, 3.4, col, hi);
  }
  for (let i = 0; i < posts; i++) {
    const t0 = i / posts + 0.045;
    const t1 = (i + 1) / posts - 0.045;
    const down = (i + braceDir) % 2 === 0;
    const p0 = P3(t0, down ? topV - 0.05 : bottomV + 0.05);
    const p1 = P3(t1, down ? bottomV + 0.06 : topV - 0.05);
    timberBeam(g, p0.x, p0.y, p1.x, p1.y, 2.4, col, hi);
  }
}

function archedDoor(
  g: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  w: number,
  h: number,
  opts: { frame?: string; woodA?: string; woodB?: string; glow?: boolean; team?: number; noFrame?: boolean; ring?: string } = {},
): void {
  const frame = opts.frame ?? '#6f695f';
  const woodA = opts.woodA ?? '#6b4426';
  const woodB = opts.woodB ?? '#452a16';
  const r = w / 2;
  if (!opts.noFrame) {
    // stone arch surround
    const fw = 3.2;
    g.beginPath();
    g.moveTo(cx - r - fw, baseY + 1.5);
    g.lineTo(cx - r - fw, baseY - h + r);
    g.arc(cx, baseY - h + r, r + fw, Math.PI, 0);
    g.lineTo(cx + r + fw, baseY + 1.5);
    g.closePath();
    g.fillStyle = linGrad(g, cx - r, 0, cx + r, 0, [[0, '#6e6a62'], [0.45, opts.ring ?? '#a9a294'], [1, '#746f66']]);
    g.fill();
    g.strokeStyle = 'rgba(26,20,14,.65)';
    g.lineWidth = 1.1;
    g.stroke();
    // arch stones
    g.strokeStyle = 'rgba(36,30,24,.35)';
    g.lineWidth = 0.85;
    for (let i = 1; i < 7; i++) {
      const a = Math.PI + (i / 7) * Math.PI;
      seg(
        g,
        cx + Math.cos(a) * (r + 0.5),
        baseY - h + r + Math.sin(a) * (r + 0.5),
        cx + Math.cos(a) * (r + fw - 0.2),
        baseY - h + r + Math.sin(a) * (r + fw - 0.2),
        'rgba(36,30,24,.4)',
        0.85,
      );
    }
  }
  // door leaf
  g.beginPath();
  g.moveTo(cx - r, baseY);
  g.lineTo(cx - r, baseY - h + r);
  g.arc(cx, baseY - h + r, r, Math.PI, 0);
  g.lineTo(cx + r, baseY);
  g.closePath();
  g.fillStyle = linGrad(g, cx - r, 0, cx + r, 0, [[0, woodB], [0.38, woodA], [0.72, shade(woodA, 0.12)], [1, woodB]]);
  g.fill();
  g.strokeStyle = 'rgba(20,12,8,.75)';
  g.lineWidth = 1.2;
  g.stroke();
  // planks
  g.save();
  g.beginPath();
  g.moveTo(cx - r, baseY);
  g.lineTo(cx - r, baseY - h + r);
  g.arc(cx, baseY - h + r, r, Math.PI, 0);
  g.lineTo(cx + r, baseY);
  g.closePath();
  g.clip();
  for (let i = 1; i < 4; i++) {
    const px = cx - r + (i / 4) * w;
    seg(g, px, baseY - h, px, baseY, 'rgba(22,13,8,.45)', 1.0, 'butt');
  }
  // iron hinge bands
  g.fillStyle = 'rgba(38,40,44,.78)';
  g.fillRect(cx - r, baseY - h * 0.68, w, 2.4);
  g.fillRect(cx - r, baseY - h * 0.3, w, 2.4);
  g.fillStyle = 'rgba(200,208,214,.35)';
  g.fillRect(cx - r, baseY - h * 0.68, w, 0.8);
  if (opts.glow) {
    g.fillStyle = 'rgba(255,196,96,.16)';
    g.fillRect(cx - 1, baseY - h, 2, h);
  }
  g.restore();
  // handle ring / studs
  circ(g, cx + w * 0.24, baseY - h * 0.46, 1.6, '#d9b25a', 'rgba(60,40,10,.7)', 0.6);
  if (opts.team !== undefined) {
    // tiny heraldic diamond on lintel
    poly(g, [{ x: cx, y: baseY - h + r - 3.2 }, { x: cx + 3.0, y: baseY - h + r }, { x: cx, y: baseY - h + r + 3.2 }, { x: cx - 3.0, y: baseY - h + r }], '#e9c26e', 'rgba(60,40,10,.55)', 0.6);
  }
}

function wallStrip(g: CanvasRenderingContext2D, a: Point, b: Point, h: number, fill: string, stroke?: string, lw = 1.2): void {
  const a2 = { x: a.x, y: a.y - h };
  const b2 = { x: b.x, y: b.y - h };
  poly(g, [a2, b2, b, a], fill, stroke, lw);
}

interface RoofCols {
  hi: string;
  lo: string;
  edge: string;
  ridge: string;
  line: string;
}

function roofGable(
  g: CanvasRenderingContext2D,
  cx: number,
  eaveY: number,
  hw: number,
  rise: number,
  cols: RoofCols,
  style: 'tile' | 'thatch' | 'slate' | 'shingle',
): void {
  const hh = hw * 0.5;
  const N = { x: cx, y: eaveY - hh };
  const E = { x: cx + hw, y: eaveY };
  const S = { x: cx, y: eaveY + hh };
  const W = { x: cx - hw, y: eaveY };
  const A = { x: (N.x + W.x) / 2, y: (N.y + W.y) / 2 - rise };
  const B = { x: (S.x + E.x) / 2, y: (S.y + E.y) / 2 - rise };

  // main visible slope W-S-B-A
  poly(g, [W, S, B, A], linGrad(g, cx - hw * 0.3, A.y, cx + hw * 0.2, S.y, [
    [0, cols.hi],
    [0.45, cols.lo],
    [1, shade(cols.lo, -0.14)],
  ]));

  g.save();
  g.beginPath();
  g.moveTo(W.x, W.y);
  g.lineTo(S.x, S.y);
  g.lineTo(B.x, B.y);
  g.lineTo(A.x, A.y);
  g.closePath();
  g.clip();

  // ridge-side light bloom
  g.strokeStyle = 'rgba(255,255,255,.17)';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(A.x, A.y + 4);
  g.lineTo(B.x, B.y + 4);
  g.stroke();

  if (style === 'thatch') {
    const layers = 6;
    for (let r = 1; r < layers; r++) {
      const t = r / layers;
      const p0 = lerpP(W, A, t);
      const p1 = lerpP(S, B, t);
      g.strokeStyle = 'rgba(74,50,20,.25)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(p0.x, p0.y);
      g.quadraticCurveTo((p0.x + p1.x) / 2, (p0.y + p1.y) / 2 + 2.4, p1.x, p1.y);
      g.stroke();
    }
    // straw strokes
    for (let i = 0; i < 34; i++) {
      const u = ((i * 0.6180339) % 1) * 0.94 + 0.03;
      const v = ((i * 0.381966) % 1) * 0.9 + 0.05;
      const ridge = lerpP(A, B, u);
      const eave = lerpP(W, S, u);
      const p = lerpP(ridge, eave, v);
      const dir = lerpP(A, B, 1) as Point;
      const dx = (dir.x - A.x) * 0.04;
      const dy = (dir.y - A.y) * 0.04;
      seg(g, p.x - dx, p.y - dy, p.x + dx, p.y + dy + 2.5, i % 3 === 0 ? 'rgba(255,232,168,.25)' : 'rgba(76,50,20,.22)', 1.4);
    }
    // ragged eave fringe
    for (let i = 0; i < 14; i++) {
      const u = (i + 0.5) / 14;
      const p = lerpP(W, S, u);
      seg(g, p.x, p.y - 2, p.x + 1.2, p.y + 3.2, cols.edge, 2.0);
    }
  } else {
    const rows = style === 'slate' ? 7 : 6;
    for (let r = 1; r < rows; r++) {
      const t = r / rows;
      const p0 = lerpP(W, A, t);
      const p1 = lerpP(S, B, t);
      seg(g, p0.x, p0.y, p1.x, p1.y, rgba(cols.line, 0.34), 1.35, 'butt');
      seg(g, p0.x, p0.y + 1.7, p1.x, p1.y + 1.7, 'rgba(255,244,220,.12)', 0.9, 'butt');
    }
    const colsN = style === 'tile' ? 9 : 8;
    for (let r = 0; r < rows; r++) {
      const v0 = r / rows;
      const v1 = (r + 1) / rows;
      const ridge0 = lerpP(A, B, 0);
      const eave0 = lerpP(W, S, 0);
      const dirR = { x: B.x - A.x, y: B.y - A.y };
      const dirE = { x: S.x - W.x, y: S.y - W.y };
      const n = style === 'tile' ? 12 : 9;
      const off = (r % 2) * 0.5;
      for (let c = 0; c <= n; c++) {
        const u = (c + off) / n;
        if (u > 1) continue;
        const p0 = { x: A.x + dirR.x * u, y: A.y + dirR.y * u + (eave0.y - ridge0.y) * v0 };
        const p1 = { x: A.x + dirR.x * u, y: A.y + dirR.y * u + (eave0.y - ridge0.y) * v1 };
        seg(g, p0.x, p0.y, p1.x, p1.y, rgba(cols.line, 0.24), 0.9, 'butt');
      }
      void dirE;
    }
  }
  // soft shade bottom-left corner
  g.fillStyle = 'rgba(40,24,10,.12)';
  g.beginPath();
  g.moveTo(W.x, W.y);
  g.lineTo(S.x, S.y);
  g.lineTo(S.x - 10, S.y - 14);
  g.closePath();
  g.fill();
  g.restore();

  // fascia (eave thickness) and rake
  seg(g, W.x, W.y - 1.4, S.x, S.y - 1.4, cols.edge, 4.6, 'round');
  seg(g, W.x + 1.5, W.y - 3.2, S.x - 1.5, S.y - 3.2, cols.hi, 1.15, 'round');
  seg(g, S.x, S.y - 1.5, B.x, B.y, cols.edge, 3.8, 'round');
  seg(g, S.x, S.y - 3.0, B.x, B.y - 1.5, cols.hi, 1.0, 'round');
  // ridge cap
  seg(g, A.x, A.y + 1, B.x, B.y + 1, 'rgba(26,18,12,.5)', 6.2, 'round');
  seg(g, A.x, A.y, B.x, B.y, cols.edge, 5.0, 'round');
  seg(g, A.x, A.y - 1.3, B.x, B.y - 1.3, cols.ridge, 2.3, 'round');
}

function roofPoints(cx: number, eaveY: number, hw: number, rise: number): { N: Point; E: Point; S: Point; W: Point; A: Point; B: Point } {
  const hh = hw * 0.5;
  const N = { x: cx, y: eaveY - hh };
  const E = { x: cx + hw, y: eaveY };
  const S = { x: cx, y: eaveY + hh };
  const W = { x: cx - hw, y: eaveY };
  const A = { x: (N.x + W.x) / 2, y: (N.y + W.y) / 2 - rise };
  const B = { x: (S.x + E.x) / 2, y: (S.y + E.y) / 2 - rise };
  return { N, E, S, W, A, B };
}

/** Renders a gable-end triangle on the +x (right-front) wall. */
function gableWall(
  g: CanvasRenderingContext2D,
  S: Point,
  E: Point,
  B: Point,
  fill: string | CanvasGradient,
  opts: { beam?: string; hi?: string; roundWindow?: boolean; windowX?: number } = {},
): void {
  poly(g, [S, E, B], fill, 'rgba(30,22,14,.5)', 1.2);
  const beam = opts.beam ?? '#5b3d24';
  const hi = opts.hi ?? '#805a33';
  // rakes and king post
  timberBeam(g, S.x, S.y - 2, B.x, B.y, 3.2, beam, hi);
  timberBeam(g, E.x, E.y - 2, B.x, B.y, 3.2, beam, hi);
  const mid = lerpP(S, E, 0.5);
  timberBeam(g, mid.x, mid.y, B.x, B.y, 3.0, beam, hi);
  timberBeam(g, lerpP(S, E, 0.18).x, lerpP(S, E, 0.18).y, lerpP(E, B, 0.42).x, lerpP(E, B, 0.42).y, 2.2, beam, hi);
  timberBeam(g, lerpP(E, S, 0.18).x, lerpP(E, S, 0.18).y, lerpP(S, B, 0.42).x, lerpP(S, B, 0.42).y, 2.2, beam, hi);
  const wc = opts.windowX !== undefined ? { x: opts.windowX } : mid;
  if (opts.roundWindow) {
    // round attic window
    const wy = B.y + (mid.y - B.y) * 0.45;
    fillCircle(g, wc.x, wy, 6.4, '#4a3420', 'rgba(26,18,12,.65)', 1.2);
    fillCircle(g, wc.x, wy, 4.6, radGrad(g, wc.x - 1.5, wy - 1.5, 0.4, 5, [[0, '#fff0b4'], [0.5, '#ffcf72'], [1, '#a36127']]));
    seg(g, wc.x - 4.5, wy, wc.x + 4.5, wy, '#4a3420', 1.1, 'butt');
    seg(g, wc.x, wy - 4.5, wc.x, wy + 4.5, '#4a3420', 1.1, 'butt');
  }
}

function hipRoof(g: CanvasRenderingContext2D, cx: number, eaveY: number, hw: number, rise: number, cols: RoofCols, style: 'tile' | 'slate'): void {
  const hh = hw * 0.5;
  const N = { x: cx, y: eaveY - hh };
  const E = { x: cx + hw, y: eaveY };
  const S = { x: cx, y: eaveY + hh };
  const W = { x: cx - hw, y: eaveY };
  const T = { x: cx, y: eaveY - rise };
  // left face (W,S,T)
  poly(g, [W, S, T], linGrad(g, W.x, 0, S.x, 0, [[0, cols.hi], [0.55, cols.lo], [1, shade(cols.lo, -0.12)]]), 'rgba(30,20,12,.45)', 1.1);
  // right face (S,E,T)
  poly(g, [S, E, T], linGrad(g, S.x, 0, E.x, 0, [[0, shade(cols.lo, -0.12)], [0.5, cols.lo], [1, shade(cols.lo, -0.24)]]), 'rgba(30,20,12,.45)', 1.1);
  // hatches
  g.save();
  g.beginPath();
  g.moveTo(W.x, W.y);
  g.lineTo(S.x, S.y);
  g.lineTo(E.x, E.y);
  g.lineTo(T.x, T.y);
  g.closePath();
  g.clip();
  for (let r = 1; r <= 5; r++) {
    const t = r / 6;
    const yL = lerpP(T, S, t).y;
    seg(g, W.x, yL, E.x, yL, rgba(cols.line, 0.32), 1.3, 'butt');
    seg(g, W.x, yL + 1.6, E.x, yL + 1.6, 'rgba(255,246,220,.12)', 0.9, 'butt');
  }
  for (let k = -4; k <= 4; k++) {
    const u = k / 4.4;
    seg(g, T.x, T.y, S.x + u * hw, S.y, rgba(cols.line, 0.2), 1.0, 'butt');
  }
  g.restore();
  // hip ridges
  seg(g, W.x, W.y, T.x, T.y, cols.edge, 3.2, 'round');
  seg(g, E.x, E.y, T.x, T.y, cols.edge, 3.2, 'round');
  seg(g, S.x, S.y, T.x, T.y, cols.ridge, 2.2, 'round');
  seg(g, W.x, W.y, S.x, S.y, cols.edge, 4.2, 'round');
  seg(g, S.x, S.y, E.x, E.y, cols.edge, 4.2, 'round');
}

function roundTower(
  g: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  r: number,
  wallH: number,
  roofH: number,
  opts: {
    style: 'stone' | 'plaster';
    roof: RoofCols;
    bannerColor?: string;
    accent?: string;
    slit?: boolean;
  },
): { topY: number; apex: Point } {
  const topY = baseY - wallH;
  const ry = r * 0.44;
  // body
  g.beginPath();
  g.moveTo(cx - r, topY);
  g.lineTo(cx - r, baseY);
  g.quadraticCurveTo(cx - r, baseY + ry * 1.15, cx, baseY + ry);
  g.quadraticCurveTo(cx + r, baseY + ry * 1.15, cx + r, baseY);
  g.lineTo(cx + r, topY);
  g.closePath();
  const left = opts.style === 'stone' ? '#89857b' : '#d9c8a6';
  const midC = opts.style === 'stone' ? '#b4ad9f' : '#efe2c4';
  const rightC = opts.style === 'stone' ? '#77736a' : '#b7a17c';
  g.fillStyle = linGrad(g, cx - r, 0, cx + r, 0, [
    [0, shade(left, -0.18)],
    [0.28, left],
    [0.56, midC],
    [0.82, opts.style === 'stone' ? '#969083' : '#cdb28a'],
    [1, shade(rightC, -0.12)],
  ]);
  g.fill();
  g.strokeStyle = 'rgba(28,22,16,.55)';
  g.lineWidth = 1.2;
  g.stroke();

  g.save();
  g.beginPath();
  g.rect(cx - r, topY - 2, r * 2, wallH + ry + 6);
  g.clip();
  if (opts.style === 'stone') {
    for (let row = 0; row < Math.round(wallH / 11); row++) {
      const y = topY + 8 + row * 11;
      g.strokeStyle = 'rgba(46,38,30,.22)';
      g.lineWidth = 0.9;
      g.beginPath();
      g.ellipse(cx, y, r + 2, ry * 0.4, 0, 0.08, Math.PI - 0.08);
      g.stroke();
      g.strokeStyle = 'rgba(255,248,232,.14)';
      g.beginPath();
      g.ellipse(cx, y + 1.5, r + 2, ry * 0.4, 0, 0.1, Math.PI - 0.1);
      g.stroke();
      const cols = 5;
      for (let c = 0; c < cols; c++) {
        const xx = cx - r + ((c + (row % 2) * 0.5) / cols) * r * 2 + 2;
        seg(g, xx, y - 7, xx + 0.5, y + 2, 'rgba(46,38,30,.2)', 0.8, 'butt');
      }
    }
  } else {
    // plaster + curved timber bands
    plasterTexture(g, cx - r, topY, r * 2, wallH, 'rgba(96,72,44,.13)');
    for (const t of [0.08, 0.5, 0.92]) {
      const y = topY + wallH * t;
      g.strokeStyle = '#5b3d24';
      g.lineWidth = 3.4;
      g.beginPath();
      g.ellipse(cx, y, r - 3, ry * 0.42, 0, 0.06, Math.PI - 0.06);
      g.stroke();
      g.strokeStyle = 'rgba(150,108,62,.7)';
      g.lineWidth = 1.0;
      g.beginPath();
      g.ellipse(cx, y - 1, r - 3, ry * 0.42, 0, 0.08, Math.PI - 0.08);
      g.stroke();
    }
  }
  // soft vertical shade on right
  g.fillStyle = 'rgba(32,24,18,.15)';
  g.beginPath();
  g.moveTo(cx + r * 0.42, topY);
  g.lineTo(cx + r, topY);
  g.lineTo(cx + r, baseY + ry);
  g.lineTo(cx + r * 0.42, baseY + ry);
  g.closePath();
  g.fill();
  g.restore();

  // eave shadow
  fillEllipse(g, cx, topY + 3, r * 1.1, ry * 0.55, 'rgba(20,14,10,.32)');

  // cone roof
  const erx = r * 1.3;
  const ery = r * 0.56;
  const apex = { x: cx, y: topY - roofH };
  g.beginPath();
  g.moveTo(cx - erx, topY + 1.5);
  g.lineTo(apex.x, apex.y);
  g.lineTo(cx + erx, topY + 1.5);
  g.quadraticCurveTo(cx + erx * 0.55, topY + 1.5 + ery * 1.55, cx, topY + 1.5 + ery);
  g.quadraticCurveTo(cx - erx * 0.55, topY + 1.5 + ery * 1.55, cx - erx, topY + 1.5);
  g.closePath();
  g.fillStyle = linGrad(g, cx - erx, 0, cx + erx, 0, [
    [0, shade(opts.roof.hi, 0.05)],
    [0.3, opts.roof.hi],
    [0.62, opts.roof.lo],
    [1, shade(opts.roof.lo, -0.22)],
  ]);
  g.fill();
  g.strokeStyle = 'rgba(28,18,10,.62)';
  g.lineWidth = 1.3;
  g.stroke();
  // cone shingle rows
  g.save();
  g.beginPath();
  g.moveTo(cx - erx, topY + 1.5);
  g.lineTo(apex.x, apex.y);
  g.lineTo(cx + erx, topY + 1.5);
  g.quadraticCurveTo(cx + erx * 0.55, topY + 1.5 + ery * 1.55, cx, topY + 1.5 + ery);
  g.quadraticCurveTo(cx - erx * 0.55, topY + 1.5 + ery * 1.55, cx - erx, topY + 1.5);
  g.closePath();
  g.clip();
  for (let r = 1; r <= 5; r++) {
    const t = r / 6;
    const y = apex.y + (topY - apex.y) * t + 2;
    const rw = erx * t * 1.02;
    g.strokeStyle = rgba(opts.roof.line, 0.36);
    g.lineWidth = 1.2;
    g.beginPath();
    g.ellipse(cx, y, rw, ery * t, 0, 0.08, Math.PI - 0.08);
    g.stroke();
    g.strokeStyle = 'rgba(255,244,220,.13)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.ellipse(cx, y + 1.5, rw, ery * t, 0, 0.1, Math.PI - 0.1);
    g.stroke();
  }
  for (let k = -3; k <= 3; k++) {
    const u = k / 4;
    seg(g, apex.x, apex.y + 4, cx + u * erx, topY + 3 + ery * 0.9, rgba(opts.roof.line, 0.2), 0.9, 'butt');
  }
  g.restore();
  // eave rim
  g.strokeStyle = opts.roof.edge;
  g.lineWidth = 3.0;
  g.beginPath();
  g.moveTo(cx - erx, topY + 1.5);
  g.quadraticCurveTo(cx - erx * 0.55, topY + 1.5 + ery * 1.55, cx, topY + 1.5 + ery);
  g.quadraticCurveTo(cx + erx * 0.55, topY + 1.5 + ery * 1.55, cx + erx, topY + 1.5);
  g.stroke();
  // finial
  fillCircle(g, apex.x, apex.y - 1, 3.4, radGrad(g, apex.x - 1, apex.y - 2, 0.3, 4, [[0, '#fff3bd'], [0.5, '#e0b65a'], [1, '#8f6a2c']]), 'rgba(54,36,10,.65)', 0.7);

  if (opts.slit !== false) {
    for (const [dx, dy, h] of [
      [-r * 0.36, topY + wallH * 0.42, 13],
      [r * 0.32, topY + wallH * 0.72, 11],
    ] as [number, number, number][]) {
      fillRR(g, cx + dx - 2.0, dy - h / 2, 4.0, h, 2.0, '#2c2219', 'rgba(16,12,8,.6)', 0.7);
      fillRR(g, cx + dx - 2.8, dy + h / 2 - 1.2, 5.6, 2.4, 1.0, '#8f897d');
    }
  }
  return { topY, apex };
}

function smallFlagPoleTop(g: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  // Baked pole; cloth itself is animated by the renderer at (x, y - h).
  seg(g, x, y, x, y - h, '#4a3320', 2.2, 'round');
  fillCircle(g, x, y - h, 2.1, '#e2bb62', 'rgba(60,40,10,.65)', 0.6);
}

function smokeStack(g: CanvasRenderingContext2D, x: number, topY: number, w = 12, h = 24, stone = true): void {
  fillRR(g, x - w / 2, topY, w, h, 2, linGrad(g, x - w / 2, 0, x + w / 2, 0, stone ? [[0, '#7b756b'], [0.5, '#aba394'], [1, '#6c675e']] : [[0, '#7b3f2a'], [0.5, '#b0613f'], [1, '#6a3524']]), 'rgba(26,20,14,.6)', 1.0);
  fillRR(g, x - w / 2 - 2.2, topY - 3.8, w + 4.4, 5.2, 1.6, linGrad(g, x - 6, 0, x + 6, 0, [[0, '#8f897d'], [0.5, '#c3bbae'], [1, '#777168']]), 'rgba(26,20,14,.62)', 0.9);
  fillEllipse(g, x, topY - 3.4, w / 2 - 1, 1.6, '#2c2621');
}

function barrel(g: CanvasRenderingContext2D, x: number, y: number, s = 1): void {
  fillRR(g, x - 6 * s, y - 13 * s, 12 * s, 13 * s, 4 * s, linGrad(g, x - 6 * s, 0, x + 6 * s, 0, [[0, '#583a22'], [0.42, '#93673a'], [1, '#4a2f1b']]), 'rgba(24,15,9,.62)', 0.9);
  fillEllipse(g, x, y - 13 * s, 6 * s, 2.4 * s, '#b18757', 'rgba(24,15,9,.55)', 0.8);
  seg(g, x - 6 * s, y - 9 * s, x + 6 * s, y - 9 * s, '#3a3c40', 1.4 * s, 'butt');
  seg(g, x - 6 * s, y - 4 * s, x + 6 * s, y - 4 * s, '#3a3c40', 1.4 * s, 'butt');
}

function sack(g: CanvasRenderingContext2D, x: number, y: number, s = 1, grain = true): void {
  fillEllipse(g, x, y - 5 * s, 7.5 * s, 6.5 * s, linGrad(g, x - 6 * s, y - 10 * s, x + 6 * s, y, [[0, '#e2cd9e'], [0.55, '#c4aa78'], [1, '#8e774f']]), 'rgba(60,46,26,.55)', 0.8);
  fillRR(g, x - 4 * s, y - 13.5 * s, 8 * s, 5 * s, 2 * s, '#b89d6d', 'rgba(60,46,26,.55)', 0.8);
  if (grain) fillEllipse(g, x, y - 6 * s, 3 * s, 1.4 * s, 'rgba(120,100,62,.5)');
}

function crate(g: CanvasRenderingContext2D, x: number, y: number, w = 14, h = 10): void {
  fillRR(g, x - w / 2, y - h, w, h, 1.5, linGrad(g, x - w / 2, 0, x + w / 2, 0, [[0, '#6b4a2a'], [0.5, '#9a6f42'], [1, '#593d23']]), 'rgba(24,15,9,.62)', 0.9);
  fillRR(g, x - w / 2, y - h, w, 3.2, 1.2, '#b08554', 'rgba(24,15,9,.55)', 0.7);
  seg(g, x - w / 2 + 1.5, y - h + 4, x + w / 2 - 1.5, y - 1.5, 'rgba(40,26,14,.45)', 1.0, 'butt');
}

// =====================================================================================
//  HOUSE
// =====================================================================================
function makeHouse(teamIdx: 0 | 1): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const sprite = makeSprite(190, 196, 95, 152, (g) => {
    groundShadow(g, 0, 10, 72, 26, 0.32);
    const plinth = isoBox(g, 0, 5, 58, 8, PLINTH_COLS);
    // walls
    const wall = isoBox(g, 0, 0, 47, 36, {
      left: '#e3d2ae',
      right: '#f2e3c2',
      top: '#d7c5a0',
      leftTop: '#eadab8',
      rightTop: '#f8ecd2',
    });
    plasterTexture(g, -47, -50, 94, 64, 'rgba(112,86,52,.12)');
    // stone wainscot
    stoneCourse(g, wall.W, wall.S, 10, { top: '#959084', bottom: '#7d786e' });
    stoneCourse(g, wall.S, wall.E, 10, { top: '#b6ae9f', bottom: '#9a9384' });
    // timber framing
    timberFrame(g, wall.W, wall.S, 36, 2, '#5a3c23', '#7d5832', 1, 0.9, 0.08);
    timberFrame(g, wall.S, wall.E, 36, 2, '#5a3c23', '#7d5832', 0, 0.9, 0.08);
    // door on right wall
    const dr = lerpP(wall.S, wall.E, 0.48);
    archedDoor(g, dr.x - 1.5, dr.y, 13, 21, { team: teamIdx });
    // window on left wall
    const wl = lerpP(wall.W, wall.S, 0.52);
    archWindow(g, wl.x, wl.y - 18, 7.5, 11, '#ffd27a');
    // small window right wall
    const wr = lerpP(wall.S, wall.E, 0.83);
    archWindow(g, wr.x, wr.y - 19, 6.5, 9.5, '#ffd27a');
    // roof
    const rp = roofPoints(0, -36, 58, 38);
    const gableFill = linGrad(g, rp.S.x, rp.S.y, rp.E.x, rp.B.y, [[0, '#e9d9b7'], [1, '#f4e7ca']]);
    gableWall(g, rp.S, rp.E, rp.B, gableFill, { roundWindow: true });
    roofGable(g, 0, -36, 58, 38, {
      hi: '#e8c57a',
      lo: '#c3974b',
      edge: '#7a572b',
      ridge: '#f1d490',
      line: '#78552a',
    }, 'thatch');
    // little door canopy step
    fillRR(g, dr.x - 11, dr.y - 1, 22, 4, 1.5, '#9a9487', 'rgba(30,24,18,.5)', 0.8);
    // chimney
    smokeStack(g, 33, -82, 11, 26, true);
    // tiny team pennant near peak (baked pole)
    smallFlagPoleTop(g, rp.A.x + 26, rp.A.y - 2, 0.01);
    void plinth;
  });
  const rp = roofPoints(0, -36, 58, 38);
  return {
    sprite,
    extras: {
      flags: [{ x: rp.A.x + 26, y: rp.A.y - 22, size: 'small' }],
      chimneys: [{ x: 33, y: -87 }],
      barY: rp.A.y - 26,
      topY: rp.A.y - 10,
    },
  };
}

// =====================================================================================
//  TOWN CENTER
// =====================================================================================
function makeTownCenter(teamIdx: 0 | 1): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const roofCols: RoofCols = {
    hi: '#d9774f',
    lo: '#b25034',
    edge: '#6d3322',
    ridge: '#e8a078',
    line: '#5c281a',
  };
  const sprite = makeSprite(360, 410, 180, 322, (g) => {
    groundShadow(g, 0, 14, 158, 50, 0.34);
    // grand plinth
    isoBox(g, 0, 12, 122, 20, PLINTH_COLS);
    // step stones at door right-front
    isoBox(g, 44, 34, 18, 6, { left: '#8f897d', right: '#b4ad9f', top: '#c6bfb1' });

    // ---- main stone hall ----
    const base = isoBox(g, 2, 2, 88, 48, STONE_COLS);
    stoneCourse(g, base.W, base.S, 48, { top: '#9b9589', bottom: '#7f7a70' });
    stoneCourse(g, base.S, base.E, 48, { top: '#c0b8a8', bottom: '#9f988a' });
    // re-stroke corners crisp
    poly(g, [base.N2, base.E2, base.S2, base.W2], undefined, 'rgba(30,24,18,.45)', 1.2);

    // door area on right wall
    const dr = lerpP(base.S, base.E, 0.44);
    archedDoor(g, dr.x, dr.y, 24, 34, { frame: '#766f63', woodA: '#5e3d24', woodB: '#3d2717', team: teamIdx });
    // door-side warm lanterns
    for (const t of [0.25, 0.63]) {
      const p = lerpP(base.S, base.E, t);
      fillCircle(g, p.x, p.y - 20, 2.3, radGrad(g, p.x - 0.7, p.y - 21, 0.2, 3.5, [[0, '#fff4bf'], [0.5, '#ffc656'], [1, '#b36b20']]), 'rgba(50,30,10,.7)', 0.7);
      fillRR(g, p.x - 1.2, p.y - 25, 2.4, 3.4, 0.8, '#42362a');
    }
    // left wall windows
    for (const t of [0.3, 0.74]) {
      const p = lerpP(base.W, base.S, t);
      archWindow(g, p.x, p.y - 25, 11, 17, '#ffd27a');
    }
    // wall banners flanking door on right wall
    for (const t of [0.17, 0.7]) {
      const p = lerpP(base.S, base.E, t);
      hangBanner(g, p.x, p.y - 47, 14, 31, team.primary, team.accent);
    }
    // corner quoins
    for (const q of [base.W, base.S, base.E]) {
      const qx = q.x;
      for (let i = 0; i < 4; i++) {
        fillRR(g, qx - 4.5 + (i % 2) * 1.5, q.y - 8 - i * 10.5, 8.5, 8, 1.2, i % 2 ? '#c9c1b2' : '#b3ab9c', 'rgba(34,28,20,.35)', 0.6);
      }
    }

    // ---- timbered upper floor ----
    const upper = isoBox(g, 2, -46, 82, 42, {
      left: '#d9c7a4',
      right: '#efe0bf',
      top: '#d2bf99',
      leftTop: '#e2d2b0',
      rightTop: '#f6e9cc',
    });
    plasterTexture(g, -82, -92, 166, 52, 'rgba(104,78,44,.12)');
    // jetty shadow
    seg(g, upper.W.x, upper.W.y - 2, upper.S.x, upper.S.y - 2, 'rgba(30,20,12,.3)', 5.5, 'round');
    seg(g, upper.S.x, upper.S.y - 2, upper.E.x, upper.E.y - 2, 'rgba(30,20,12,.3)', 5.5, 'round');
    timberFrame(g, upper.W, upper.S, 42, 3, '#583a21', '#7e5832', 1, 0.93, 0.05);
    timberFrame(g, upper.S, upper.E, 42, 3, '#583a21', '#7e5832', 0, 0.93, 0.05);
    for (const t of [0.26, 0.72]) {
      const p = lerpP(upper.W, upper.S, t);
      archWindow(g, p.x, p.y - 26, 9, 13, '#ffd47e');
      const q = lerpP(upper.S, upper.E, t);
      archWindow(g, q.x, q.y - 26, 9, 13, '#ffd47e');
    }

    // ---- grand roof ----
    const rp = roofPoints(2, -88, 99, 58);
    const gFill = linGrad(g, rp.S.x, rp.S.y, rp.B.x, rp.B.y, [[0, '#e7d7b6'], [1, '#f3e6c9']]);
    gableWall(g, rp.S, rp.E, rp.B, gFill, { roundWindow: true, beam: '#583a21', hi: '#805a33' });
    // heraldic shield on gable
    const gcx = (rp.S.x + rp.E.x + rp.B.x) / 3;
    const gcy = (rp.S.y + rp.E.y + rp.B.y) / 3 + 4;
    shieldShape(g, gcx, gcy, 15, 18, 'heater');
    g.fillStyle = linGrad(g, gcx - 7, gcy - 9, gcx + 7, gcy + 9, [[0, team.light], [0.5, team.primary], [1, team.dark]]);
    g.fill();
    g.strokeStyle = '#e2bb62';
    g.lineWidth = 1.8;
    g.stroke();
    circ(g, gcx, gcy - 1, 2.4, team.accent, 'rgba(70,46,12,.6)', 0.6);

    roofGable(g, 2, -88, 99, 58, roofCols, 'tile');
    // ridge ornaments
    circ(g, rp.A.x, rp.A.y - 1, 4.5, radGrad(g, rp.A.x - 1, rp.A.y - 2, 0.4, 5, [[0, '#fff0b8'], [0.5, '#dcb057'], [1, '#8a6428']]), 'rgba(54,36,10,.65)', 0.8);
    circ(g, rp.B.x, rp.B.y - 1, 4.8, radGrad(g, rp.B.x - 1, rp.B.y - 2, 0.4, 5, [[0, '#fff0b8'], [0.5, '#dcb057'], [1, '#8a6428']]), 'rgba(54,36,10,.65)', 0.8);
    // chimney
    smokeStack(g, 25, -158, 16, 32, true);
    // dormer window on roof slope
    const dx0 = 42, dy0 = -110;
    poly(g, [{ x: dx0 - 12, y: dy0 + 2 }, { x: dx0 + 8, y: dy0 + 12 }, { x: dx0 + 8, y: dy0 - 6 }, { x: dx0 - 12, y: dy0 - 16 }], '#eadbb9', 'rgba(40,26,14,.6)', 1.1);
    poly(g, [{ x: dx0 - 15, y: dy0 - 14 }, { x: dx0 + 10, y: dy0 - 2 }, { x: dx0 + 2, y: dy0 - 16 }, { x: dx0 - 10, y: dy0 - 24 }], '#a54c32', 'rgba(40,22,12,.65)', 1.0);
    archWindow(g, dx0 - 2, dy0 - 2, 7, 10, '#ffd680');

    // ---- round tower (front-left) ----
    fillEllipse(g, -90, 18, 34, 15, 'rgba(8,12,10,.25)');
    const tw = roundTower(g, -90, 18, 27, 148, 56, { style: 'stone', roof: roofCols });
    // tower base plinth
    g.beginPath();
    g.ellipse(-90, 20, 32, 15, 0, 0, Math.PI * 2);
    g.fillStyle = linGrad(g, -122, 0, -58, 0, [[0, '#6b675f'], [0.5, '#9a9489'], [1, '#66625a']]);
    g.fill();
    g.strokeStyle = 'rgba(26,20,14,.55)';
    g.lineWidth = 1.2;
    g.stroke();
    // re-draw tower over plinth bottom
    // (roundTower bottom already covers most of plinth; add lower stone ring)
    g.beginPath();
    g.ellipse(-90, 19, 28, 12.5, 0, 0.1, Math.PI - 0.1);
    g.strokeStyle = 'rgba(34,28,22,.35)';
    g.lineWidth = 1.2;
    g.stroke();
    // tower windows & door
    archWindow(g, -90, -42, 8, 12, '#ffd47e');
    archedDoor(g, -90, 24, 12, 22, { noFrame: true, woodA: '#5e3d24', woodB: '#3b2516' });
    { const p = { x: -95, y: -73 }; hangBanner(g, p.x, p.y, 11, 25, team.primary, team.accent); }
    // flag pole on spire
    seg(g, tw.apex.x, tw.apex.y - 2, tw.apex.x, tw.apex.y - 32, '#4c3522', 2.7, 'round');
    circ(g, tw.apex.x, tw.apex.y - 32, 2.6, '#e4bd63', 'rgba(60,40,10,.65)', 0.6);
    // foreground shrubs
    for (const [sx, sy, sr] of [[-124, 34, 9], [-55, 54, 8], [112, 20, 8]] as [number, number, number][]) {
      fillCircle(g, sx, sy, sr, radGrad(g, sx - sr * 0.35, sy - sr * 0.4, 0.5, sr * 1.4, [[0, '#7fa653'], [0.55, '#4d7739'], [1, '#294a2b']]));
    }
  });
  const flag = { x: -90, y: -90 - 148 - 56 - 36 };
  return {
    sprite,
    extras: {
      flags: [{ x: flag.x, y: flag.y, size: 'large' }],
      chimneys: [{ x: 25, y: -163 }],
      barY: -222,
      topY: -214,
    },
  };
}

// =====================================================================================
//  WINDMILL
// =====================================================================================
function makeMill(teamIdx: 0 | 1): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const roofCols: RoofCols = { hi: '#b98d55', lo: '#8f683b', edge: '#5b3e22', ridge: '#d2a872', line: '#5e4224' };
  const sprite = makeSprite(200, 250, 100, 190, (g) => {
    groundShadow(g, 0, 10, 78, 27, 0.32);
    isoBox(g, 0, 8, 58, 10, PLINTH_COLS);
    // round body
    const bodyTop = -78;
    const r = 31;
    const ry = r * 0.44;
    g.beginPath();
    g.moveTo(-r, bodyTop);
    g.lineTo(-r, 0);
    g.quadraticCurveTo(-r, ry * 1.25, 0, ry);
    g.quadraticCurveTo(r, ry * 1.25, r, 0);
    g.lineTo(r, bodyTop);
    g.closePath();
    g.fillStyle = linGrad(g, -r, 0, r, 0, [
      [0, '#b7a27c'],
      [0.28, '#e4d3b0'],
      [0.55, '#f3e6c8'],
      [0.82, '#d5c19c'],
      [1, '#9f8a68'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(30,22,14,.55)';
    g.lineWidth = 1.2;
    g.stroke();
    g.save();
    g.beginPath();
    g.rect(-r, bodyTop, r * 2, 84);
    g.clip();
    plasterTexture(g, -r, bodyTop, r * 2, 80, 'rgba(108,82,48,.14)');
    // timber bands
    for (const t of [0.1, 0.52, 0.92]) {
      const y = bodyTop + 80 * t;
      g.strokeStyle = '#5b3d24';
      g.lineWidth = 3.6;
      g.beginPath();
      g.ellipse(0, y, r - 2, ry * 0.42, 0, 0.05, Math.PI - 0.05);
      g.stroke();
      g.strokeStyle = 'rgba(154,112,64,.75)';
      g.lineWidth = 1.0;
      g.beginPath();
      g.ellipse(0, y - 1, r - 2, ry * 0.42, 0, 0.08, Math.PI - 0.08);
      g.stroke();
    }
    // colored team band at top
    g.strokeStyle = team.primary;
    g.lineWidth = 4.2;
    g.beginPath();
    g.ellipse(0, bodyTop + 14, r - 2, ry * 0.42, 0, 0.06, Math.PI - 0.06);
    g.stroke();
    g.strokeStyle = 'rgba(20,14,10,.35)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(r * 0.45, bodyTop);
    g.lineTo(r * 0.45, ry + 2);
    g.stroke();
    g.fillStyle = 'rgba(32,22,14,.14)';
    g.fillRect(r * 0.45, bodyTop, r, 90);
    g.restore();
    // door
    archedDoor(g, 0, 15, 15, 25, { frame: '#7a7469', woodA: '#664227', woodB: '#3e2817', team: teamIdx });
    // small side window
    archWindow(g, -20, -32, 6, 9, '#ffd27a');
    // roof
    const erx = 42, ery = 18, topY = bodyTop;
    const apex = { x: 0, y: topY - 42 };
    fillEllipse(g, 0, topY + 2, 36, 13, 'rgba(20,14,10,.3)');
    g.beginPath();
    g.moveTo(-erx, topY + 1);
    g.lineTo(apex.x, apex.y);
    g.lineTo(erx, topY + 1);
    g.quadraticCurveTo(erx * 0.5, topY + 1 + ery * 1.6, 0, topY + 1 + ery);
    g.quadraticCurveTo(-erx * 0.5, topY + 1 + ery * 1.6, -erx, topY + 1);
    g.closePath();
    g.fillStyle = linGrad(g, -erx, 0, erx, 0, [[0, '#c79f67'], [0.32, '#b08653'], [0.65, '#8a633a'], [1, '#614326']]);
    g.fill();
    g.strokeStyle = 'rgba(26,18,10,.62)';
    g.lineWidth = 1.3;
    g.stroke();
    g.strokeStyle = roofCols.edge;
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(-erx, topY + 1);
    g.quadraticCurveTo(-erx * 0.52, topY + 1 + ery * 1.58, 0, topY + 1 + ery);
    g.quadraticCurveTo(erx * 0.52, topY + 1 + ery * 1.58, erx, topY + 1);
    g.stroke();
    // roof hatch
    g.strokeStyle = 'rgba(72,50,24,.28)';
    g.lineWidth = 1.2;
    for (let r = 1; r <= 4; r++) {
      const t = r / 5;
      g.beginPath();
      g.ellipse(0, apex.y + (topY - apex.y) * t + 1, erx * t, ery * t, 0, 0.1, Math.PI - 0.1);
      g.stroke();
    }
    circ(g, 0, apex.y - 2, 3.2, radGrad(g, -1, apex.y - 3, 0.3, 4, [[0, '#fff2bb'], [0.5, '#dfb45b'], [1, '#8d682b']]), 'rgba(54,36,10,.65)', 0.7);
    // hub mount
    fillCircle(g, 0, -64, 7.5, '#4a3320', 'rgba(22,14,8,.65)', 1.0);
    fillCircle(g, -0.8, -65, 3.6, radGrad(g, -1.5, -66.5, 0.3, 4.2, [[0, '#fff5cf'], [0.5, '#d8b25c'], [1, '#80602a']]), 'rgba(54,36,10,.65)', 0.7);
    // props
    sack(g, 34, 16, 1.05);
    sack(g, 41, 11, 0.9, false);
    barrel(g, -34, 17, 1.0);
    crate(g, 21, 8, 15, 10);
    // team banner next to door
    hangBanner(g, 22, -14, 10, 20, team.primary, team.accent);
    // little flowers at base
    for (const [fx, fy] of [[-44, 20], [-47, 17], [46, 4], [-24, 24]] as [number, number][]) {
      fillCircle(g, fx, fy, 2.0, '#f4e6c2');
      fillCircle(g, fx, fy, 0.9, '#e8c154');
    }
  });
  return {
    sprite,
    extras: {
      flags: [],
      windmill: { x: 0, y: -64 },
      chimneys: [],
      barY: -124,
      topY: -118,
    },
  };
}

// =====================================================================================
//  LUMBER CAMP
// =====================================================================================
function logEnd(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  fillEllipse(g, x, y, rx, ry, linGrad(g, x - rx, y - ry, x + rx, y + ry, [[0, '#e1bf85'], [0.55, '#c3985f'], [1, '#8d683f']]), 'rgba(50,32,16,.7)', 0.9);
  g.strokeStyle = 'rgba(112,76,40,.6)';
  g.lineWidth = 0.8;
  for (const k of [0.62, 0.32]) {
    g.beginPath();
    g.ellipse(x, y, rx * k, ry * k, 0, 0, Math.PI * 2);
    g.stroke();
  }
}

function makeLumberCamp(teamIdx: 0 | 1): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const roofCols: RoofCols = { hi: '#b78b58', lo: '#8a633d', edge: '#593c22', ridge: '#cfa670', line: '#5b3f24' };
  const sprite = makeSprite(200, 168, 100, 128, (g) => {
    groundShadow(g, 0, 8, 82, 28, 0.3);
    // dirt yard
    g.beginPath();
    g.ellipse(0, 10, 62, 27, 0, 0, Math.PI * 2);
    g.fillStyle = radGrad(g, -8, 2, 6, 68, [[0, 'rgba(180,146,96,.75)'], [0.7, 'rgba(150,118,74,.55)'], [1, 'rgba(140,108,68,0)']]);
    g.fill();
    // back wall (plank)
    const floor = isoBox(g, 0, 4, 56, 4, { left: '#8d6b44', right: '#a37d50', top: '#b08a5b' });
    // posts
    const post = (x: number, y: number, h: number, w = 6): void => {
      fillRR(g, x - w / 2, y - h, w, h, 1.4, linGrad(g, x - w / 2, 0, x + w / 2, 0, [[0, '#4d331e'], [0.45, '#805a34'], [1, '#462d1a']]), 'rgba(22,14,8,.65)', 0.9);
      fillRR(g, x - w / 2 - 1.2, y - h - 1.5, w + 2.4, 3.4, 1.2, '#96703f', 'rgba(22,14,8,.55)', 0.7);
    };
    const W = { x: -50, y: 2 };
    const S = { x: 0, y: 22 };
    const E = { x: 50, y: 2 };
    // back half-timber wall
    poly(g, [{ x: -46, y: -42 }, { x: 2, y: -64 }, { x: 46, y: -44 }, { x: 46, y: 4 }, { x: 2, y: -18 }, { x: -46, y: 4 }], '#4d3622', 'rgba(20,13,8,.6)', 1.1);
    // stacked planks inside
    for (let i = 0; i < 4; i++) {
      fillRR(g, -40 + i * 3, -28 + i * 2, 34, 5.2, 1.4, i % 2 ? '#c08e53' : '#a27443', 'rgba(40,26,12,.55)', 0.8);
    }
    post(W.x, W.y, 44, 6.4);
    post(E.x, E.y, 44, 6.4);
    post(S.x, S.y, 44, 6.6);
    post(-24, -12, 36, 5);
    post(26, -16, 36, 5);
    // hanging tools on post
    seg(g, 47, -34, 41, -27, '#4b3320', 2.0);
    fillRR(g, 36, -31, 9, 5, 1.5, '#b6c0ca', 'rgba(28,34,40,.7)', 0.7);

    // roof
    const rp = roofPoints(0, -45, 64, 25);
    const gFill = linGrad(g, rp.S.x, rp.S.y, rp.B.x, rp.B.y, [[0, '#4a3220'], [1, '#2f2014']]);
    gableWall(g, rp.S, rp.E, rp.B, gFill, { beam: '#4a311d', hi: '#73502e' });
    // saw emblem on gable
    circ(g, (rp.S.x + rp.E.x + rp.B.x) / 3, (rp.S.y + rp.E.y + rp.B.y) / 3 + 1, 7.5, '#c0a172', 'rgba(50,32,12,.7)', 1.2);
    seg(g, (rp.S.x + rp.E.x + rp.B.x) / 3 - 4.5, (rp.S.y + rp.E.y + rp.B.y) / 3 + 2, (rp.S.x + rp.E.x + rp.B.x) / 3 + 4.5, (rp.S.y + rp.E.y + rp.B.y) / 3, '#6d737a', 2.2);
    roofGable(g, 0, -45, 64, 25, roofCols, 'shingle');

    // log pile front-left
    const logRow = (ox: number, oy: number, n: number, len = 34): void => {
      for (let i = 0; i < n; i++) {
        const x = ox + i * 9.5;
        const y = oy - i * 0.8;
        fillRR(g, x - len / 2, y - 5, len, 10, 4.8, linGrad(g, 0, y - 5, 0, y + 5, [[0, '#9a6c3e'], [0.45, '#7e5630'], [1, '#573a1e']]), 'rgba(28,17,9,.68)', 1.0);
        // bark lines
        seg(g, x - len / 2 + 4, y - 2, x + len / 2 - 5, y - 2, 'rgba(50,32,16,.35)', 1.0, 'butt');
        logEnd(g, x + len / 2 - 1.5, y, 4.8, 4.6);
      }
    };
    logRow(-56, 19, 3, 32);
    for (let i = 0; i < 2; i++) {
      const x = -50 + i * 9.5;
      const y = 9 - i * 0.8;
      fillRR(g, x - 16, y - 5, 32, 10, 4.8, linGrad(g, 0, y - 5, 0, y + 5, [[0, '#a17344'], [0.45, '#845a32'], [1, '#5b3d20']]), 'rgba(28,17,9,.68)', 1.0);
      logEnd(g, x + 14.5, y, 4.8, 4.6);
    }
    // sawbuck with log & saw right-front
    const sbx = 32, sby = 25;
    seg(g, sbx - 13, sby, sbx - 5, sby - 18, '#5b3d22', 3.2, 'round');
    seg(g, sbx + 13, sby, sbx + 5, sby - 18, '#5b3d22', 3.2, 'round');
    seg(g, sbx - 8, sby - 9, sbx + 8, sby - 6, '#6c4a29', 2.6, 'round');
    fillRR(g, sbx - 19, sby - 25, 38, 9.5, 4.6, linGrad(g, 0, sby - 25, 0, sby - 16, [[0, '#a67848'], [0.5, '#855c34'], [1, '#5b3d20']]), 'rgba(28,17,9,.68)', 1.0);
    logEnd(g, sbx + 18, sby - 20.5, 4.8, 4.6);
    // saw blade
    g.save();
    g.translate(sbx + 4, sby - 29);
    g.rotate(0.35);
    fillRR(g, -15, -3.6, 30, 7.2, 1.5, linGrad(g, 0, -3.6, 0, 3.6, [[0, '#eef3f8'], [0.5, '#b3bec9'], [1, '#77838f']]), 'rgba(28,34,42,.7)', 0.8);
    g.fillStyle = '#7c8792';
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.moveTo(-13 + i * 4, 3.4);
      g.lineTo(-10.5 + i * 4, 6.2);
      g.lineTo(-8 + i * 4, 3.4);
      g.fill();
    }
    fillRR(g, 13, -5, 11, 6, 2, '#5a3a20', 'rgba(24,14,8,.6)', 0.8);
    g.restore();
    // chopping stump
    fillRR(g, -14, 24, 16, 9, 3, linGrad(g, 0, 24, 0, 33, [[0, '#7f5834'], [1, '#52361d']]), 'rgba(28,17,9,.65)', 0.9);
    fillEllipse(g, -14, 24, 8, 3.4, '#d5af74', 'rgba(60,38,16,.65)', 0.9);
    // team banner on front post
    hangBanner(g, 6, -22, 13, 24, team.primary, team.accent);
    // axe leaning
    seg(g, 13, 18, 20, -2, '#6c4a29', 2.8, 'round');
    poly(g, [{ x: 15, y: -2 }, { x: 26, y: 0 }, { x: 24, y: 8 }, { x: 16, y: 5 }], linGrad(g, 16, -2, 26, 8, [[0, '#eef2f6'], [0.5, '#aeb9c4'], [1, '#6e7a87']]), 'rgba(28,34,42,.68)', 0.8);
    void floor;
  });
  return { sprite, extras: { flags: [], chimneys: [], barY: -82, topY: -76 } };
}

// =====================================================================================
//  MINING CAMP
// =====================================================================================
function makeMiningCamp(teamIdx: 0 | 1): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const sprite = makeSprite(200, 172, 100, 130, (g) => {
    groundShadow(g, 0, 8, 80, 28, 0.32);
    // ground dirt & rails
    g.beginPath();
    g.ellipse(0, 10, 60, 27, 0, 0, Math.PI * 2);
    g.fillStyle = radGrad(g, -6, 2, 5, 64, [[0, 'rgba(168,136,88,.72)'], [0.7, 'rgba(142,112,70,.5)'], [1, 'rgba(130,100,62,0)']]);
    g.fill();
    // rail track toward front-right
    const railA = { x: 14, y: -18 }, railB = { x: 58, y: 28 };
    for (const off of [-4, 4]) {
      seg(g, railA.x + off * 0.8 + 6, railA.y + off, railB.x + off * 0.8 + 6, railB.y + off, '#4a4640', 2.2, 'round');
      seg(g, railA.x + off * 0.8 + 5.4, railA.y + off - 0.5, railB.x + off * 0.8 + 5.4, railB.y + off - 0.5, '#a9a59c', 0.9, 'round');
    }
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const x = railA.x + 6 + (railB.x - railA.x) * t;
      const y = railA.y + (railB.y - railA.y) * t;
      seg(g, x - 5, y - 2.5, x + 12, y + 2.2, '#6b4c2c', 2.8, 'round');
    }
    // stone cabin
    isoBox(g, -18, 0, 48, 7, PLINTH_COLS);
    const cabin = isoBox(g, -18, -4, 35, 34, {
      left: '#969084',
      right: '#bfb7a8',
      top: '#cfc7b8',
      leftTop: '#a39d90',
      rightTop: '#c9c1b2',
    });
    stoneCourse(g, cabin.W, cabin.S, 34, { top: '#9d978b', bottom: '#807b72' });
    stoneCourse(g, cabin.S, cabin.E, 34, { top: '#c4bcad', bottom: '#a29b8e' });
    // roof
    const rp = roofPoints(-18, -36, 44, 23);
    gableWall(g, rp.S, rp.E, rp.B, '#dfd0b0', { roundWindow: false, beam: '#593c22', hi: '#7d5832' });
    roofGable(g, -18, -36, 44, 23, { hi: '#6c7a86', lo: '#4b5965', edge: '#333e48', ridge: '#8b99a6', line: '#2c3742' }, 'slate');
    // cabin door
    const dr = lerpP(cabin.S, cabin.E, 0.45);
    archedDoor(g, dr.x, dr.y, 11, 18, { woodA: '#5e3d24', woodB: '#3b2516' });
    // cabin window
    const wl = lerpP(cabin.W, cabin.S, 0.5);
    archWindow(g, wl.x, wl.y - 18, 6.5, 9, '#ffd27a');
    hangBanner(g, lerpP(cabin.S, cabin.E, 0.82).x, lerpP(cabin.S, cabin.E, 0.82).y - 30, 10, 21, team.primary, team.accent);
    // chimney
    smokeStack(g, -3, -68, 9, 18, true);
    // ore cart
    const cx = 30, cy = 26;
    fillCircle(g, cx - 9, cy + 1, 4.6, '#3f4044', 'rgba(20,20,22,.7)', 1.0);
    fillCircle(g, cx + 12, cy - 1, 4.6, '#3f4044', 'rgba(20,20,22,.7)', 1.0);
    fillCircle(g, cx - 9, cy + 1, 1.8, '#9aa3ab');
    fillCircle(g, cx + 12, cy - 1, 1.8, '#9aa3ab');
    poly(g, [{ x: cx - 15, y: cy - 19 }, { x: cx + 19, y: cy - 21 }, { x: cx + 15, y: cy - 3 }, { x: cx - 11, y: cy - 2 }], linGrad(g, 0, cy - 21, 0, cy - 2, [[0, '#7d6c5a'], [0.5, '#5d5044'], [1, '#3d342c']]), 'rgba(20,16,12,.7)', 1.1);
    seg(g, cx - 14, cy - 15, cx + 18, cy - 17, '#a3917c', 1.7, 'round');
    seg(g, cx - 13, cy - 8, cx + 16, cy - 10, '#a3917c', 1.5, 'round');
    // ore in cart
    for (const [ox, oy, r, gold] of [[-7, -20, 5, true], [1, -22, 5.5, true], [9, -20, 5, false], [-1, -25, 4, true], [12, -24, 3.6, true]] as [number, number, number, boolean][]) {
      fillCircle(g, cx + ox, cy + oy, r, gold ? '#e7b943' : '#8f979e', 'rgba(56,36,12,.6)', 0.8);
      fillCircle(g, cx + ox - r * 0.3, cy + oy - r * 0.3, r * 0.36, gold ? '#fff0aa' : '#c1c8ce');
    }
    // pickaxe leaning on cabin
    seg(g, 13, 13, 22, -10, '#6b4929', 2.8, 'round');
    g.beginPath();
    g.moveTo(14, -12);
    g.quadraticCurveTo(24, -16, 31, -8);
    g.strokeStyle = '#bcc6d0';
    g.lineWidth = 3.6;
    g.stroke();
    g.strokeStyle = '#f2f6f9';
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(15, -13);
    g.quadraticCurveTo(24, -17, 30, -9);
    g.stroke();
    // crates & ore pile
    crate(g, 47, 18, 16, 11);
    crate(g, 10, -4, 14, 10);
    for (const [ox, oy, r, gold] of [[-38, 23, 5, true], [-30, 26, 4.4, true], [-44, 26, 4, false], [-35, 28, 3.8, true]] as [number, number, number, boolean][]) {
      fillCircle(g, ox, oy, r, gold ? '#e6b843' : '#9199a0', 'rgba(56,36,12,.6)', 0.8);
      fillCircle(g, ox - r * 0.3, oy - r * 0.3, r * 0.35, gold ? '#fff1ae' : '#c3cad0');
    }
  });
  return { sprite, extras: { flags: [], chimneys: [{ x: -3, y: -73 }], barY: -78, topY: -74 } };
}

// =====================================================================================
//  FARM
// =====================================================================================
function fenceRun(g: CanvasRenderingContext2D, a: Point, b: Point, posts: number, h = 11, skipLast = false): void {
  const railCol = '#7a5a38';
  const railHi = '#a17a4f';
  for (const v of [0.38, 0.72]) {
    const yOff = -h * v;
    seg(g, a.x, a.y + yOff, b.x, b.y + yOff, '#4a3220', 2.4, 'round');
    seg(g, a.x, a.y + yOff - 0.7, b.x, b.y + yOff - 0.7, railHi, 0.9, 'round');
  }
  for (let i = 0; i < posts; i++) {
    if (skipLast && i === posts - 1) continue;
    const t = i / (posts - 1);
    const p = lerpP(a, b, t);
    fillRR(g, p.x - 2.2, p.y - h, 4.4, h + 1.5, 1.2, linGrad(g, p.x - 2.2, 0, p.x + 2.2, 0, [[0, '#4f3621'], [0.5, railCol], [1, '#432c1a']]), 'rgba(24,15,9,.6)', 0.7);
    fillRR(g, p.x - 2.8, p.y - h - 1.4, 5.6, 2.6, 1.0, '#ac8252', 'rgba(24,15,9,.55)', 0.6);
  }
}

function makeFarm(teamIdx: 0 | 1, stage: number): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const sprite = makeSprite(204, 158, 102, 108, (g) => {
    groundShadow(g, 0, 6, 84, 31, 0.25);
    const W = { x: -73, y: 2 };
    const N = { x: 0, y: -36 };
    const E = { x: 73, y: 2 };
    const S = { x: 0, y: 40 };
    // earth bed
    poly(g, [{ x: 0, y: -41 }, { x: 78, y: 1 }, { x: 0, y: 43 }, { x: -78, y: 1 }], linGrad(g, -40, -34, 40, 38, [[0, '#8c6c46'], [0.5, '#745836'], [1, '#5c442a']]), 'rgba(38,26,14,.62)', 1.3);
    // back fences
    fenceRun(g, S, W, 5, 11);
    fenceRun(g, W, N, 5, 11);
    fenceRun(g, N, E, 5, 11);
    // inner field
    const iw = 65, ih = 32;
    const iW = { x: -iw, y: 1 };
    const iN = { x: 0, y: 1 - ih };
    const iE = { x: iw, y: 1 };
    const iS = { x: 0, y: 1 + ih };
    const soilA = stage === 2 ? '#a68a54' : stage === 1 ? '#a38654' : '#90744d';
    const soilB = stage === 2 ? '#8d7446' : '#7e6442';
    poly(g, [iN, iE, iS, iW], linGrad(g, -20, -28, 20, 32, [[0, soilA], [0.55, stage === 2 ? '#9a804e' : '#8f744b'], [1, soilB]]), 'rgba(48,34,18,.45)', 1.1);
    // furrows + crops
    const pt = (u: number, v: number): Point => {
      // u along W->S to N->E, v across
      const a = { x: W.x + (S.x - W.x) * u, y: W.y + (S.y - W.y) * u };
      const b = { x: N.x + (E.x - N.x) * u, y: N.y + (E.y - N.y) * u };
      const ax = a.x + (b.x - a.x) * 0.13;
      const ay2 = a.y + (b.y - a.y) * 0.13;
      const bx = a.x + (b.x - a.x) * 0.87;
      const by = a.y + (b.y - a.y) * 0.87;
      const fx = ax + (iw * 0.9 - (0 - ax)) * 0; // unused
      void fx;
      // clamp into inner diamond via inner lerp
      const p0 = { x: iW.x + (iS.x - iW.x) * u, y: iW.y + (iS.y - iW.y) * u };
      const p1 = { x: iN.x + (iE.x - iN.x) * u, y: iN.y + (iE.y - iN.y) * u };
      return { x: p0.x + (p1.x - p0.x) * v, y: p0.y + (p1.y - p0.y) * v };
    };
    const rowCount = 7;
    g.save();
    g.beginPath();
    g.moveTo(iN.x, iN.y);
    g.lineTo(iE.x, iE.y);
    g.lineTo(iS.x, iS.y);
    g.lineTo(iW.x, iW.y);
    g.closePath();
    g.clip();
    for (let r = 0; r < rowCount; r++) {
      const v = 0.12 + (r / (rowCount - 1)) * 0.76;
      const a = pt(0.02, v);
      const b = pt(0.98, v);
      seg(g, a.x, a.y + 2.2, b.x, b.y + 2.2, 'rgba(52,36,18,.4)', 3.0, 'round');
      seg(g, a.x, a.y, b.x, b.y, 'rgba(212,180,118,.24)', 1.3, 'round');
      // crops along the row, draw rows back-to-front by v descending later; here small so ok
      const density = stage === 0 ? 0.42 : stage === 1 ? 0.72 : 1.0;
      const count = 11;
      for (let cI = 0; cI < count; cI++) {
        const u = 0.08 + (cI / (count - 1)) * 0.84 + ((r % 2) - 0.5) * 0.018;
        const hseed = ((u * 7.13 + v * 13.7 + cI * 0.61 + r) % 1 + 1) % 1;
        if (hseed > density) continue;
        const p = pt(u, v);
        const sway = (hseed - 0.5) * 3.0;
        if (stage === 0) {
          for (let k = -1; k <= 1; k++) {
            seg(g, p.x + k * 1.6, p.y + 1, p.x + k * 2.5 + sway * 0.4, p.y - 4.2 - hseed * 2.6, k === 0 ? '#7da94c' : '#5f8b3e', 1.7, 'round');
          }
          fillCircle(g, p.x + sway * 0.4, p.y - 6, 0.9, '#a7c66c');
        } else if (stage === 1) {
          for (let k = -1; k <= 1; k++) {
            seg(g, p.x + k * 1.5, p.y + 1.5, p.x + k * 2.6 + sway * 0.6, p.y - 7.8 - hseed * 3.2, k === 0 ? '#8dae4e' : '#6f9441', 1.9, 'round');
            fillCircle(g, p.x + k * 2.6 + sway * 0.6, p.y - 8.2 - hseed * 3.2, 1.15, k === 0 ? '#d9cb60' : '#b9bd58');
          }
        } else {
          for (let k = -1; k <= 1; k++) {
            const tx = p.x + k * 2.2 + sway * 0.75;
            const ty = p.y - 10.5 - hseed * 3.4;
            seg(g, p.x + k * 1.3, p.y + 2, tx, ty, k === 0 ? '#c69a3d' : '#a87f31', 1.9, 'round');
            fillEllipse(g, tx, ty - 1.6, 1.55, 3.2, k === 0 ? '#f4d471' : '#e0b953', 'rgba(110,74,22,.45)', 0.5, k * 0.16);
            if (k === 0) seg(g, p.x - 1, p.y - 2, p.x - 4.2 + sway * 0.4, p.y - 7.6, '#7f9a44', 1.6, 'round');
          }
        }
      }
    }
    g.restore();
    // fence front edges (leave gap on S-E near scalar for entrance)
    fenceRun(g, E, S, 4, 11, true);
    fenceRun(g, S, W, 5, 11);
    // team ribbon on a front post
    {
      const p = lerpP(W, S, 0.5);
      poly(g, [{ x: p.x, y: p.y - 11 }, { x: p.x + 9, y: p.y - 9.5 }, { x: p.x + 5.5, y: p.y - 6 }, { x: p.x + 8, y: p.y - 3.5 }, { x: p.x, y: p.y - 4 }], team.primary, rgba(team.dark, 0.8), 0.6);
    }
    // scarecrow
    {
      const sx = -9, sy = 0;
      seg(g, sx, sy + 3, sx, sy - 34, '#6b4a29', 2.8, 'round');
      seg(g, sx - 13, sy - 26, sx + 13, sy - 26, '#6b4a29', 2.6, 'round');
      // ragged tunic
      poly(g, [{ x: sx - 11, y: sy - 27 }, { x: sx + 11, y: sy - 27 }, { x: sx + 9, y: sy - 9 }, { x: sx + 5, y: sy - 11 }, { x: sx + 2, y: sy - 7 }, { x: sx - 2, y: sy - 10 }, { x: sx - 6, y: sy - 7.5 }, { x: sx - 9, y: sy - 10 }], linGrad(g, sx - 10, 0, sx + 10, 0, [[0, shade(team.primary, -0.25)], [0.5, team.primary], [1, shade(team.primary, 0.1)]]), 'rgba(22,14,10,.6)', 1.0);
      // straw hands
      for (const hx of [sx - 14, sx + 14]) {
        seg(g, hx - 2, sy - 27, hx - 3.5, sy - 23, '#d9b45b', 1.5, 'round');
        seg(g, hx, sy - 27, hx + 0.6, sy - 22.5, '#e7c66f', 1.5, 'round');
        seg(g, hx + 2, sy - 27, hx + 4, sy - 23.5, '#c9a149', 1.5, 'round');
      }
      // head sack
      fillCircle(g, sx, sy - 34, 7.2, radGrad(g, sx - 2, sy - 36.5, 0.5, 8.5, [[0, '#ecd8a8'], [0.6, '#cdb27d'], [1, '#94794e']]), 'rgba(56,38,18,.65)', 1.0);
      fillCircle(g, sx - 2.6, sy - 34.5, 1.15, '#3a2a1c');
      fillCircle(g, sx + 2.6, sy - 34.5, 1.15, '#3a2a1c');
      seg(g, sx - 2.2, sy - 30.5, sx + 2.2, sy - 30.5, 'rgba(80,50,28,.7)', 1.1);
      // straw hat
      fillEllipse(g, sx, sy - 39.5, 11.5, 3.4, '#c99f50', 'rgba(70,46,18,.65)', 0.9);
      g.beginPath();
      g.ellipse(sx, sy - 40, 6.2, 5.2, 0, Math.PI, Math.PI * 2);
      g.closePath();
      g.fillStyle = '#e2bd6b';
      g.fill();
      g.strokeStyle = 'rgba(70,46,18,.6)';
      g.lineWidth = 0.8;
      g.stroke();
    }
    // little stones & tufts outside
    for (const [tx, ty] of [[-60, 32], [64, 14], [-70, -4], [52, 34]] as [number, number][]) {
      seg(g, tx - 2, ty, tx - 3, ty - 4, '#5d7d40', 1.3, 'round');
      seg(g, tx, ty, tx + 0.5, ty - 5, '#76994c', 1.3, 'round');
      seg(g, tx + 2, ty, tx + 3.5, ty - 3.5, '#5d7d40', 1.3, 'round');
    }
  });
  return { sprite, extras: { flags: [], chimneys: [], barY: -52, topY: -50 } };
}

// =====================================================================================
//  BARRACKS
// =====================================================================================
function wallShield(g: CanvasRenderingContext2D, x: number, y: number, team: (typeof TEAM_STYLES)[number], s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  shieldShape(g, 1, 1.8, 14, 17, 'heater');
  g.fillStyle = 'rgba(10,10,10,.32)';
  g.fill();
  shieldShape(g, 0, 0, 14, 17, 'heater');
  g.fillStyle = linGrad(g, -7, -8, 7, 8, [[0, team.light], [0.5, team.primary], [1, team.dark]]);
  g.fill();
  g.strokeStyle = team.accent;
  g.lineWidth = 1.5;
  g.stroke();
  circ(g, 0, -1.2, 2.4, team.accent, 'rgba(70,46,12,.6)', 0.55);
  g.restore();
}

function makeBarracks(teamIdx: 0 | 1): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const roofCols: RoofCols = { hi: '#7c8996', lo: '#56636f', edge: '#333e48', ridge: '#9caab7', line: '#2a343d' };
  const sprite = makeSprite(260, 246, 130, 190, (g) => {
    groundShadow(g, 0, 14, 114, 39, 0.34);
    isoBox(g, 0, 12, 91, 11, PLINTH_COLS);
    const base = isoBox(g, 4, 2, 76, 58, {
      left: '#dfceaa',
      right: '#f1e2c0',
      top: '#d6c39d',
      leftTop: '#e8d8b5',
      rightTop: '#f8ecd1',
    });
    plasterTexture(g, -80, -112, 168, 120, 'rgba(108,80,46,.13)');
    // stone wainscot
    stoneCourse(g, base.W, base.S, 20, { top: '#9e978a', bottom: '#807b70' });
    stoneCourse(g, base.S, base.E, 20, { top: '#c4bcac', bottom: '#a19a8c' });
    // timber framing
    timberFrame(g, base.W, base.S, 58, 3, '#583a21', '#7e5832', 1, 0.92, 0.34);
    // lower posts from stone up
    for (let i = 0; i <= 3; i++) {
      const pw = lerpP(base.W, base.S, i / 3 + 0.015);
      timberBeam(g, pw.x, pw.y - 18, pw.x, pw.y - 55, 3.2, '#583a21', '#7e5832');
      const pe = lerpP(base.S, base.E, i / 3 - 0.015);
      if (i > 0 && i < 3) timberBeam(g, pe.x, pe.y - 18, pe.x, pe.y - 55, 3.2, '#583a21', '#7e5832');
    }
    timberFrame(g, base.S, base.E, 58, 3, '#583a21', '#7e5832', 0, 0.92, 0.34);
    // beam line at top of wainscot
    timberBeam(g, lerpP(base.W, base.S, 0).x, lerpP(base.W, base.S, 0).y - 19, lerpP(base.W, base.S, 1).x, lerpP(base.W, base.S, 1).y - 19, 3.2, '#583a21', '#7e5832');
    timberBeam(g, lerpP(base.S, base.E, 0).x, lerpP(base.S, base.E, 0).y - 19, lerpP(base.S, base.E, 1).x, lerpP(base.S, base.E, 1).y - 19, 3.2, '#583a21', '#7e5832');

    // big doors on right wall
    const dr = lerpP(base.S, base.E, 0.44);
    archedDoor(g, dr.x, dr.y, 21, 31, { frame: '#726c61', woodA: '#5e3d24', woodB: '#3a2415', team: teamIdx });
    // door steps
    fillRR(g, dr.x - 14, dr.y - 1, 28, 4.5, 1.6, '#9e978a', 'rgba(30,24,18,.55)', 0.8);
    // wall shields beside door
    const sh1 = lerpP(base.S, base.E, 0.2);
    const sh2 = lerpP(base.S, base.E, 0.69);
    wallShield(g, sh1.x, sh1.y - 31, team, 1.05);
    wallShield(g, sh2.x, sh2.y - 31, team, 1.05);
    // windows
    for (const t of [0.2, 0.78]) {
      const p = lerpP(base.W, base.S, t);
      archWindow(g, p.x, p.y - 37, 9, 14, '#ffd27a');
    }
    const wr = lerpP(base.S, base.E, 0.86);
    archWindow(g, wr.x, wr.y - 38, 8, 12, '#ffd27a');
    // banner
    const bl = lerpP(base.W, base.S, 0.5);
    hangBanner(g, bl.x, bl.y - 55, 14, 30, team.primary, team.accent);

    // roof
    const rp = roofPoints(4, -56, 89, 42);
    const gFill = linGrad(g, rp.S.x, rp.S.y, rp.E.x, rp.B.y, [[0, '#e9d9b7'], [1, '#f5e8cb']]);
    gableWall(g, rp.S, rp.E, rp.B, gFill);
    const gcx = (rp.S.x + rp.E.x + rp.B.x) / 3;
    const gcy = (rp.S.y + rp.E.y + rp.B.y) / 3 + 3;
    // crossed swords emblem
    seg(g, gcx - 9, gcy - 9, gcx + 9, gcy + 9, '#d7dee6', 2.5, 'round');
    seg(g, gcx + 9, gcy - 9, gcx - 9, gcy + 9, '#c4ccd5', 2.5, 'round');
    seg(g, gcx - 7, gcy + 10, gcx - 3.2, gcy + 6.4, '#dcb45c', 2.4, 'round');
    seg(g, gcx + 7, gcy + 10, gcx + 3.2, gcy + 6.4, '#dcb45c', 2.4, 'round');
    wallShield(g, gcx, gcy + 9, team, 0.82);
    roofGable(g, 4, -56, 89, 42, roofCols, 'slate');
    // ridge pennant
    seg(g, rp.B.x, rp.B.y, rp.B.x, rp.B.y - 27, '#463120', 2.4, 'round');
    circ(g, rp.B.x, rp.B.y - 27, 2.0, '#e0b85f', 'rgba(60,40,10,.65)', 0.6);

    // training dummy front-left
    {
      const dx = -47, dy = 28;
      fillEllipse(g, dx, dy + 1, 13, 4.6, 'rgba(8,12,10,.28)');
      seg(g, dx, dy, dx, dy - 34, '#654526', 3.4, 'round');
      seg(g, dx - 12, dy - 25, dx + 12, dy - 25, '#654526', 3.0, 'round');
      // straw body
      fillRR(g, dx - 9, dy - 27, 18, 19, 5, linGrad(g, dx - 9, 0, dx + 9, 0, [[0, shade(team.primary, -0.25)], [0.5, team.primary], [1, shade(team.primary, 0.12)]]), 'rgba(22,14,10,.62)', 1.0);
      seg(g, dx - 9, dy - 23, dx - 13, dy - 19, '#d8b25a', 3.0, 'round');
      seg(g, dx + 9, dy - 23, dx + 13, dy - 19, '#d8b25a', 3.0, 'round');
      // head bucket & shield
      fillCircle(g, dx, dy - 33, 6.8, radGrad(g, dx - 2, dy - 35, 0.5, 8, [[0, '#f0d49e'], [0.6, '#c4a46e'], [1, '#84683f']]), 'rgba(50,34,16,.62)', 0.9);
      fillEllipse(g, dx, dy - 37, 8.5, 2.8, '#9da8b3', 'rgba(26,32,38,.65)', 0.8);
      // round shield
      circ(g, dx + 1, dy - 17, 8.2, '#d9d1c1', 'rgba(40,34,24,.6)', 0.9);
      circ(g, dx + 1, dy - 17, 6, team.primary, rgba(team.dark, 0.7), 1.0);
      circ(g, dx + 1, dy - 17, 2.0, team.accent, 'rgba(70,46,12,.6)', 0.5);
    }
    // weapon rack front-right
    {
      const rx = 52, ry = 28;
      seg(g, rx - 12, ry, rx - 12, ry - 24, '#5b3d22', 3.0, 'round');
      seg(g, rx + 12, ry - 1, rx + 12, ry - 24, '#5b3d22', 3.0, 'round');
      seg(g, rx - 13, ry - 17, rx + 13, ry - 18, '#5b3d22', 2.6, 'round');
      // spears
      seg(g, rx - 8, ry + 1, rx - 12, ry - 40, '#8a653b', 2.0, 'round');
      poly(g, [{ x: rx - 13, y: ry - 40 }, { x: rx - 11.4, y: ry - 47 }, { x: rx - 9.8, y: ry - 39 }], '#d7dfe7', 'rgba(30,36,44,.65)', 0.6);
      seg(g, rx + 1, ry + 1, rx, ry - 41, '#8a653b', 2.0, 'round');
      poly(g, [{ x: rx - 1.4, y: ry - 41 }, { x: rx, y: ry - 48 }, { x: rx + 1.4, y: ry - 41 }], '#d7dfe7', 'rgba(30,36,44,.65)', 0.6);
      seg(g, rx + 8, ry + 1, rx + 10, ry - 35, '#8a653b', 2.0, 'round');
      poly(g, [{ x: rx + 8.6, y: ry - 35 }, { x: rx + 11, y: ry - 42 }, { x: rx + 11.3, y: ry - 34 }], '#d7dfe7', 'rgba(30,36,44,.65)', 0.6);
      // small shield resting
      wallShield(g, rx + 15, ry - 6, team, 0.8);
    }
    barrel(g, 32, 25, 0.95);
    crate(g, 20, 21, 13, 9);
  });
  const rp = roofPoints(4, -56, 89, 42);
  return {
    sprite,
    extras: {
      flags: [{ x: rp.B.x, y: rp.B.y - 28, size: 'small' }],
      chimneys: [],
      barY: rp.A.y - 16,
      topY: rp.A.y - 8,
    },
  };
}

// =====================================================================================
//  ARCHERY RANGE
// =====================================================================================
function hayBale(g: CanvasRenderingContext2D, x: number, y: number, w = 22, h = 13): void {
  fillRR(g, x - w / 2, y - h, w, h, 4, linGrad(g, 0, y - h, 0, y, [[0, '#e8c574'], [0.5, '#cfa552'], [1, '#96713a']]), 'rgba(50,34,16,.62)', 0.9);
  for (let i = 0; i < 7; i++) {
    seg(g, x - w / 2 + 3 + i * ((w - 6) / 6), y - h + 2, x - w / 2 + 2 + i * ((w - 6) / 6), y - 1.4, 'rgba(92,64,28,.38)', 0.95, 'round');
  }
  seg(g, x - w / 2 + 1, y - h * 0.5, x + w / 2 - 1, y - h * 0.5, '#6e4f2a', 1.3, 'butt');
}

function archeryTarget(g: CanvasRenderingContext2D, x: number, y: number, s: number, teamIdx: 0 | 1): void {
  const team = TEAM_STYLES[teamIdx];
  fillEllipse(g, x, y + 1.5, 13 * s, 4.8 * s, 'rgba(8,12,10,.28)');
  // tripod legs
  seg(g, x - 3 * s, y - 27 * s, x - 10 * s, y, '#5f4226', 2.8 * s, 'round');
  seg(g, x + 3 * s, y - 27 * s, x + 10 * s, y, '#5f4226', 2.8 * s, 'round');
  seg(g, x, y - 27 * s, x + 1 * s, y + 1, '#4c341e', 2.6 * s, 'round');
  // butt disk
  const cy = y - 31 * s;
  const r = 13.5 * s;
  circ(g, x + 1, cy + 1.2, r + 1.6, 'rgba(8,10,8,.3)');
  circ(g, x, cy, r, linGrad(g, x - r, cy - r, x + r, cy + r, [[0, '#e6c98a'], [0.55, '#d2ab64'], [1, '#96713a']]), 'rgba(50,34,16,.7)', 1.1);
  circ(g, x, cy, r * 0.78, linGrad(g, x - r * 0.5, cy - r * 0.5, x + r * 0.5, cy + r * 0.5, [[0, '#faf1da'], [1, '#d9c8a4']]), 'rgba(60,44,24,.4)', 0.7);
  circ(g, x, cy, r * 0.55, linGrad(g, x - r * 0.4, cy - r * 0.4, x + r * 0.4, cy + r * 0.4, [[0, '#e8886d'], [1, '#bd4c38']]), 'rgba(60,24,16,.45)', 0.7);
  circ(g, x, cy, r * 0.32, linGrad(g, x - r * 0.2, cy - r * 0.2, x + r * 0.2, cy + r * 0.2, [[0, '#fff0a4'], [1, '#e2b248']]), 'rgba(70,46,12,.5)', 0.7);
  circ(g, x, cy, r * 0.12, '#d24a3a');
  // arrows stuck in target
  seg(g, x - 2 * s, cy - 1 * s, x - 9 * s, cy - 9 * s, '#e4c38b', 1.5 * s, 'round');
  poly(g, [{ x: x - 9 * s, y: cy - 9 * s }, { x: x - 12.5 * s, y: cy - 7.5 * s }, { x: x - 10.6 * s, y: cy - 11.8 * s }], team.light);
  seg(g, x + 4 * s, cy + 2 * s, x + 10 * s, cy - 3 * s, '#e4c38b', 1.5 * s, 'round');
  poly(g, [{ x: x + 10 * s, y: cy - 3 * s }, { x: x + 13 * s, y: cy - 0.4 * s }, { x: x + 11.8 * s, y: cy - 5.2 * s }], team.primary);
}

function makeArchery(teamIdx: 0 | 1): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const roofCols: RoofCols = { hi: '#c9a468', lo: '#9c7744', edge: '#614425', ridge: '#e0be88', line: '#5e4123' };
  const sprite = makeSprite(256, 228, 128, 172, (g) => {
    groundShadow(g, 0, 10, 112, 36, 0.3);
    // packed earth yard
    g.beginPath();
    g.ellipse(4, 8, 94, 37, 0, 0, Math.PI * 2);
    g.fillStyle = radGrad(g, -6, 0, 8, 98, [[0, 'rgba(180,148,98,.8)'], [0.64, 'rgba(150,120,78,.58)'], [1, 'rgba(140,112,72,0)']]);
    g.fill();
    // ---- open shed at back-left ----
    const cx = -24;
    isoBox(g, cx, 6, 55, 4, { left: '#8c6942', right: '#a37d50', top: '#b28c5c' });
    // back woven wall
    poly(g, [{ x: cx - 48, y: -46 }, { x: cx, y: -70 }, { x: cx + 48, y: -48 }, { x: cx + 48, y: 2 }, { x: cx, y: -22 }, { x: cx - 48, y: 2 }], linGrad(g, 0, -66, 0, -4, [[0, '#5a4128'], [1, '#3a2a1a']]), 'rgba(20,13,8,.62)', 1.1);
    for (let i = 0; i < 5; i++) {
      seg(g, cx - 40 + i * 2, -28 - i * 6.5, cx + 40 - i * 1, -18 - i * 6.5, 'rgba(196,154,100,.26)', 1.5, 'round');
    }
    // hanging bows inside shed
    for (const [bx, by, flip] of [[cx - 26, -34, 1], [cx + 8, -44, -1]] as [number, number, number][]) {
      g.beginPath();
      g.moveTo(bx, by - 13);
      g.quadraticCurveTo(bx + 10 * flip, by, bx, by + 13);
      g.strokeStyle = '#a97a45';
      g.lineWidth = 2.4;
      g.stroke();
      seg(g, bx, by - 13, bx, by + 13, '#eadfc6', 0.9, 'round');
    }
    // posts
    const post = (x: number, y: number, h: number, w = 6): void => {
      fillRR(g, x - w / 2, y - h, w, h, 1.4, linGrad(g, x - w / 2, 0, x + w / 2, 0, [[0, '#4b311d'], [0.48, '#805a34'], [1, '#452c19']]), 'rgba(22,14,8,.66)', 0.9);
    };
    post(cx - 48, 2, 48, 6.4);
    post(cx + 48, 2, 48, 6.4);
    post(cx, 28, 48, 6.6);
    // table inside with arrows & bows
    fillRR(g, cx - 22, 4, 40, 5.5, 1.5, '#b58a57', 'rgba(30,18,10,.62)', 0.9);
    seg(g, cx - 16, 8, cx - 16, 20, '#5d3f24', 2.6, 'round');
    seg(g, cx + 12, 8, cx + 12, 20, '#5d3f24', 2.6, 'round');
    for (let i = 0; i < 4; i++) {
      seg(g, cx - 16 + i * 5, 4, cx - 2 + i * 5, -6, '#e1bf89', 1.5, 'round');
      poly(g, [{ x: cx - 2 + i * 5, y: -6 }, { x: cx - 0.5 + i * 5, y: -9 }, { x: cx + 1.2 + i * 5, y: -5.2 }], i % 2 ? team.light : team.accent);
    }
    // roof
    const rp = roofPoints(cx, -50, 60, 23);
    gableWall(g, rp.S, rp.E, rp.B, '#3a2a1a', { beam: '#4c341f', hi: '#77522e' });
    roofGable(g, cx, -50, 60, 23, roofCols, 'thatch');
    hangBanner(g, cx + 42, -26, 12, 25, team.primary, team.accent);

    // ---- targets ----
    archeryTarget(g, 55, 2, 1.08, teamIdx);
    archeryTarget(g, 30, 24, 1.0, teamIdx);
    archeryTarget(g, 72, 20, 0.92, teamIdx);
    // props: hay bales, barrel, quiver
    hayBale(g, -60, 26, 24, 14);
    hayBale(g, -36, 36, 20, 12);
    barrel(g, -76, 16, 0.9);
    // arrows stuck in ground
    for (const [ax, ay] of [[46, 31], [49, 27], [14, 36]] as [number, number][]) {
      seg(g, ax, ay, ax + 3.5, ay - 9, '#e1bf89', 1.5, 'round');
      poly(g, [{ x: ax + 3.5, y: ay - 9 }, { x: ax + 0.4, y: ay - 7.8 }, { x: ax + 2.3, y: ay - 11.2 }], team.light);
    }
    // small team pennant pole
    seg(g, rp.B.x, rp.B.y, rp.B.x, rp.B.y - 25, '#463120', 2.3, 'round');
    circ(g, rp.B.x, rp.B.y - 25, 1.9, '#e0b85f', 'rgba(60,40,10,.65)', 0.6);
  });
  const rp = roofPoints(-24, -50, 60, 23);
  return {
    sprite,
    extras: {
      flags: [{ x: rp.B.x, y: rp.B.y - 26, size: 'small' }],
      chimneys: [],
      barY: -88,
      topY: -84,
    },
  };
}

// =====================================================================================
//  STABLE
// =====================================================================================
function makeStable(teamIdx: 0 | 1): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const roofCols: RoofCols = { hi: '#947353', lo: '#6f5338', edge: '#3f2c1c', ridge: '#b79772', line: '#3b2a1b' };
  const sprite = makeSprite(276, 258, 138, 194, (g) => {
    groundShadow(g, 0, 14, 122, 41, 0.34);
    isoBox(g, 0, 12, 94, 11, PLINTH_COLS);
    // barn walls
    const base = isoBox(g, 4, 2, 74, 62, {
      left: '#8a5c34',
      right: '#aa7541',
      top: '#7e5532',
      leftTop: '#96663b',
      rightTop: '#b68049',
    });
    // plank seams
    g.save();
    g.beginPath();
    g.moveTo(base.W.x, base.W.y);
    g.lineTo(base.S.x, base.S.y);
    g.lineTo(base.E.x, base.E.y);
    g.lineTo(base.E2.x, base.E2.y);
    g.lineTo(base.S2.x, base.S2.y);
    g.lineTo(base.W2.x, base.W2.y);
    g.closePath();
    g.clip();
    for (let i = 0; i < 12; i++) {
      const p0 = lerpP(base.W, base.S, i / 11 + 0.02);
      const p1 = lerpP(base.E, base.S, i / 11 + 0.02);
      seg(g, p0.x, p0.y, p0.x, p0.y - 62, 'rgba(48,28,14,.3)', 1.2, 'butt');
      seg(g, p0.x + 1.3, p0.y, p0.x + 1.3, p0.y - 62, 'rgba(236,190,128,.14)', 0.9, 'butt');
      seg(g, p1.x, p1.y, p1.x, p1.y - 62, 'rgba(48,28,14,.28)', 1.2, 'butt');
      seg(g, p1.x + 1.3, p1.y, p1.x + 1.3, p1.y - 62, 'rgba(236,190,128,.12)', 0.9, 'butt');
    }
    g.restore();
    // stone plinth course
    stoneCourse(g, base.W, base.S, 13, { top: '#9d9689', bottom: '#7f7a70' });
    stoneCourse(g, base.S, base.E, 13, { top: '#c2baaa', bottom: '#9f988a' });
    // heavy timber frame
    timberFrame(g, base.W, base.S, 62, 3, '#54371f', '#7b5632', 1, 0.94, 0.24);
    for (let i = 0; i <= 3; i++) {
      const pw = lerpP(base.W, base.S, i / 3 + 0.01);
      timberBeam(g, pw.x, pw.y - 12, pw.x, pw.y - 59, 3.6, '#54371f', '#7b5632');
      const pe = lerpP(base.S, base.E, i / 3 - 0.01);
      if (i > 0 && i < 3) timberBeam(g, pe.x, pe.y - 12, pe.x, pe.y - 59, 3.6, '#54371f', '#7b5632');
    }
    timberFrame(g, base.S, base.E, 62, 3, '#54371f', '#7b5632', 0, 0.94, 0.24);
    timberBeam(g, lerpP(base.W, base.S, 0).x, lerpP(base.W, base.S, 0).y - 56, lerpP(base.W, base.S, 1).x, lerpP(base.W, base.S, 1).y - 56, 4.0, '#54371f', '#7b5632');

    // big open barn doorway on right wall
    const dr = lerpP(base.S, base.E, 0.47);
    const dw = 25, dh = 36;
    // stone arch frame
    g.beginPath();
    g.moveTo(dr.x - dw / 2 - 3.5, dr.y + 1.5);
    g.lineTo(dr.x - dw / 2 - 3.5, dr.y - dh + dw / 2);
    g.arc(dr.x, dr.y - dh + dw / 2, dw / 2 + 3.5, Math.PI, 0);
    g.lineTo(dr.x + dw / 2 + 3.5, dr.y + 1.5);
    g.closePath();
    g.fillStyle = linGrad(g, dr.x - dw / 2, 0, dr.x + dw / 2, 0, [[0, '#6d675c'], [0.5, '#a9a08f'], [1, '#706a5f']]);
    g.fill();
    g.strokeStyle = 'rgba(26,20,14,.65)';
    g.lineWidth = 1.1;
    g.stroke();
    // dark interior
    g.beginPath();
    g.moveTo(dr.x - dw / 2, dr.y + 1);
    g.lineTo(dr.x - dw / 2, dr.y - dh + dw / 2);
    g.arc(dr.x, dr.y - dh + dw / 2, dw / 2, Math.PI, 0);
    g.lineTo(dr.x + dw / 2, dr.y + 1);
    g.closePath();
    g.fillStyle = linGrad(g, 0, dr.y - dh, 0, dr.y, [[0, '#22160f'], [0.65, '#332217'], [1, '#4a3322']]);
    g.fill();
    g.strokeStyle = 'rgba(18,12,8,.75)';
    g.lineWidth = 1.2;
    g.stroke();
    // horse peeking from the doorway
    {
      const hx = dr.x + 1, hy = dr.y - 17;
      fillEllipse(g, hx, hy + 7, 6.5, 9, '#7b4e2c', 'rgba(24,14,8,.6)', 0.8);
      fillEllipse(g, hx, hy - 1.5, 6.0, 7.6, linGrad(g, hx - 6, hy - 8, hx + 6, hy + 5, [[0, '#a56f42'], [0.5, '#84552f'], [1, '#57351d']]), 'rgba(24,14,8,.65)', 0.9);
      poly(g, [{ x: hx - 5.2, y: hy - 6 }, { x: hx - 3.6, y: hy - 13.5 }, { x: hx - 1.2, y: hy - 6.8 }], '#7b4e2c', 'rgba(24,14,8,.55)', 0.8);
      poly(g, [{ x: hx + 5.2, y: hy - 6 }, { x: hx + 3.6, y: hy - 13.5 }, { x: hx + 1.2, y: hy - 6.8 }], '#7b4e2c', 'rgba(24,14,8,.55)', 0.8);
      poly(g, [{ x: hx - 1.8, y: hy - 8 }, { x: hx + 2.0, y: hy - 1 }, { x: hx - 2.4, y: hy + 0.2 }], '#ead9b8');
      circ(g, hx - 2.6, hy - 2, 1.15, '#f8efda');
      circ(g, hx + 2.6, hy - 2, 1.15, '#f8efda');
      circ(g, hx - 2.4, hy - 2, 0.75, '#1b120d');
      circ(g, hx + 2.4, hy - 2, 0.75, '#1b120d');
      fillEllipse(g, hx - 1.8, hy + 3.2, 1.0, 0.8, 'rgba(20,12,8,.65)');
      fillEllipse(g, hx + 1.8, hy + 3.2, 1.0, 0.8, 'rgba(20,12,8,.65)');
      // hay at floor
      fillRR(g, dr.x - 9, dr.y - 5, 18, 5.5, 2, '#cfa552', 'rgba(50,34,16,.55)', 0.7);
    }
    // open door leaves (planks splayed outward)
    poly(g, [{ x: dr.x - dw / 2 - 1, y: dr.y - dh + 5 }, { x: dr.x - dw / 2 - 11, y: dr.y - dh + 9 }, { x: dr.x - dw / 2 - 9, y: dr.y + 4 }, { x: dr.x - dw / 2 - 1, y: dr.y + 1 }], linGrad(g, -12, 0, 0, 0, [[0, '#6d4a2b'], [1, '#8f6339']]), 'rgba(24,14,8,.68)', 1.0);
    seg(g, dr.x - dw / 2 - 9, dr.y - dh + 12, dr.x - dw / 2 - 8, dr.y, 'rgba(50,32,18,.55)', 1.3, 'butt');
    poly(g, [{ x: dr.x + dw / 2 + 1, y: dr.y - dh + 5 }, { x: dr.x + dw / 2 + 10, y: dr.y - dh + 8 }, { x: dr.x + dw / 2 + 8, y: dr.y + 4 }, { x: dr.x + dw / 2 + 1, y: dr.y + 1 }], linGrad(g, 0, 0, 12, 0, [[0, '#805832'], [1, '#5c3d23']]), 'rgba(24,14,8,.68)', 1.0);
    seg(g, dr.x + dw / 2 + 8, dr.y - dh + 12, dr.x + dw / 2 + 7, dr.y, 'rgba(50,32,18,.55)', 1.3, 'butt');

    // windows
    archWindow(g, lerpP(base.W, base.S, 0.3).x, lerpP(base.W, base.S, 0.3).y - 36, 8.5, 13, '#ffd27a');
    archWindow(g, lerpP(base.W, base.S, 0.72).x, lerpP(base.W, base.S, 0.72).y - 36, 8.5, 13, '#ffd27a');

    // roof
    const rp = roofPoints(4, -60, 89, 50);
    const gFill = linGrad(g, rp.S.x, rp.S.y, rp.B.x, rp.B.y, [[0, '#8f633c'], [1, '#a97748']]);
    gableWall(g, rp.S, rp.E, rp.B, gFill, { beam: '#52361f', hi: '#7a5531' });
    const gcx = (rp.S.x + rp.E.x + rp.B.x) / 3 + 2;
    const gcy = (rp.S.y + rp.E.y + rp.B.y) / 3 + 5;
    // hayloft opening
    fillRR(g, gcx - 9, gcy - 13, 18, 22, 2.2, '#2a1c12', 'rgba(60,38,20,.7)', 1.2);
    hayBale(g, gcx, gcy + 8, 13, 8);
    // hoist beam
    seg(g, gcx, gcy - 16, gcx, gcy - 28, '#4e3420', 3.0, 'round');
    seg(g, gcx, gcy - 26, gcx + 14, gcy - 24, '#4e3420', 2.6, 'round');
    seg(g, gcx + 12, gcy - 24, gcx + 12, gcy - 12, '#c9b389', 1.2, 'round');
    roofGable(g, 4, -60, 89, 50, roofCols, 'shingle');
    // cupola on ridge
    const cup = { x: rp.A.x + 32, y: rp.A.y + 16 };
    fillRR(g, cup.x - 8, cup.y - 15, 16, 18, 2.5, linGrad(g, cup.x - 8, 0, cup.x + 8, 0, [[0, '#6e4b2d'], [0.5, '#a27347'], [1, '#573a21']]), 'rgba(24,14,8,.62)', 1.0);
    poly(g, [{ x: cup.x - 11, y: cup.y - 14 }, { x: cup.x, y: cup.y - 29 }, { x: cup.x + 11, y: cup.y - 14 }], linGrad(g, cup.x - 10, 0, cup.x + 10, 0, [[0, '#c16e4b'], [0.5, '#9c4f35'], [1, '#713524']]), 'rgba(30,18,10,.62)', 1.1);
    seg(g, cup.x, cup.y - 29, cup.x, cup.y - 43, '#463120', 2.3, 'round');
    circ(g, cup.x, cup.y - 29, 1.9, '#e0b85f', 'rgba(60,40,10,.65)', 0.6);

    // paddock fence & hay front-left
    const fa = { x: -84, y: 24 };
    const fb = { x: -48, y: 46 };
    const fc = { x: -20, y: 34 };
    fenceRun(g, fa, fb, 4, 13);
    fenceRun(g, fb, fc, 4, 13);
    hayBale(g, -46, 34, 26, 15);
    hayBale(g, -38, 25, 23, 13);
    // water trough
    fillRR(g, -66, 31, 26, 8, 2.5, '#5c4128', 'rgba(24,14,8,.65)', 1.0);
    fillEllipse(g, -53, 32, 10.5, 2.7, '#6fb0c4', 'rgba(30,60,72,.55)', 0.7);
    fillEllipse(g, -55, 31.3, 5, 1.0, 'rgba(230,250,252,.4)');
    // team shield on barn wall
    wallShield(g, lerpP(base.W, base.S, 0.5).x, lerpP(base.W, base.S, 0.5).y - 36, team, 1.02);
  });
  const rp = roofPoints(4, -60, 89, 50);
  return {
    sprite,
    extras: {
      flags: [{ x: rp.B.x, y: rp.B.y - 30, size: 'small' }],
      chimneys: [],
      barY: rp.A.y - 16,
      topY: rp.A.y - 8,
    },
  };
}

// =====================================================================================
//  WATCH TOWER
// =====================================================================================
function makeTower(teamIdx: 0 | 1): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const sprite = makeSprite(168, 290, 84, 244, (g) => {
    groundShadow(g, 0, 10, 64, 23, 0.34);
    isoBox(g, 0, 8, 54, 11, PLINTH_COLS);
    // body
    const base = isoBox(g, 0, 2, 35, 126, STONE_COLS);
    stoneCourse(g, base.W, base.S, 126, { top: '#9b9589', bottom: '#817c72' });
    stoneCourse(g, base.S, base.E, 126, { top: '#c2b9a9', bottom: '#a19a8c' });
    // stone blocks accent
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      fillRR(g, base.S.x - 4.6, base.S.y - 12 - i * 17, 8.8, 8.4, 1.2, i % 2 ? '#c8c0b1' : '#b2aa9b', 'rgba(34,28,20,.35)', 0.6);
    }
    // horizontal bands
    for (const v of [0.34, 0.67]) {
      const h = 126 * v;
      seg(g, base.W.x, base.W.y - h, base.S.x, base.S.y - h, 'rgba(226,218,202,.34)', 3.6, 'butt');
      seg(g, base.S.x, base.S.y - h, base.E.x, base.E.y - h, 'rgba(242,234,216,.42)', 3.6, 'butt');
      seg(g, base.W.x, base.W.y - h + 2.8, base.S.x, base.S.y - h + 2.8, 'rgba(40,32,24,.36)', 1.4, 'butt');
      seg(g, base.S.x, base.S.y - h + 2.8, base.E.x, base.E.y - h + 2.8, 'rgba(40,32,24,.36)', 1.4, 'butt');
    }
    // arrow slits
    const slit = (a: Point, b: Point, t: number, v: number): void => {
      const p = lerpP(a, b, t);
      const x = p.x;
      const y = p.y - 126 * v;
      fillRR(g, x - 2.1, y - 7.5, 4.2, 15, 2.1, '#291f17', 'rgba(16,12,8,.65)', 0.7);
      fillRR(g, x - 3.1, y - 8.6, 6.2, 2.8, 1.0, '#d6cdbd', 'rgba(40,32,24,.5)', 0.6);
    };
    slit(base.W, base.S, 0.5, 0.48);
    slit(base.W, base.S, 0.5, 0.8);
    slit(base.S, base.E, 0.84, 0.48);
    // door right wall
    const dr = lerpP(base.S, base.E, 0.44);
    archedDoor(g, dr.x, dr.y, 12, 22, { team: teamIdx });
    fillRR(g, dr.x - 10, dr.y - 1, 20, 4.2, 1.5, '#9e978a', 'rgba(30,24,18,.55)', 0.8);
    // banners & shield
    const bp = lerpP(base.W, base.S, 0.5);
    hangBanner(g, bp.x, bp.y - 78, 13, 31, team.primary, team.accent);
    const bp2 = lerpP(base.S, base.E, 0.16);
    hangBanner(g, bp2.x, bp2.y - 52, 11, 24, team.primary, team.accent);
    wallShield(g, lerpP(base.S, base.E, 0.78).x, lerpP(base.S, base.E, 0.78).y - 54, team, 1.05);

    // corbelled parapet
    const parapet = isoBox(g, 0, -123, 43, 11, {
      left: '#9b9589',
      right: '#c6bdae',
      top: '#d2cabd',
      leftTop: '#aea89c',
      rightTop: '#d7cfc1',
    });
    // corbels under parapet
    for (let i = 0; i < 4; i++) {
      const p = lerpP(base.W, base.S, (i + 0.5) / 4);
      fillRR(g, p.x - 2.5, p.y - 129, 5, 8, 1.4, '#8d887d', 'rgba(34,28,20,.45)', 0.6);
      const q = lerpP(base.S, base.E, (i + 0.5) / 4);
      fillRR(g, q.x - 2.5, q.y - 129, 5, 8, 1.4, '#bcb4a5', 'rgba(34,28,20,.45)', 0.6);
    }
    // dark interior floor
    const topY = -134;
    const iw = 33, ih = 16.5;
    poly(g, [{ x: 0, y: topY - ih }, { x: iw, y: topY }, { x: 0, y: topY + ih }, { x: -iw, y: topY }], linGrad(g, 0, topY - ih, 0, topY + ih, [[0, '#3d352c'], [1, '#5e5447']]), 'rgba(24,18,12,.55)', 1.0);
    // inner back wall hint
    poly(g, [{ x: 0, y: topY - ih + 4 }, { x: iw - 7, y: topY }, { x: 0, y: topY - 2 }, { x: -iw + 7, y: topY }], 'rgba(22,16,11,.55)');
    // merlons around the rim
    const rim: Point[] = [];
    const hw = 43, hh = 21.5;
    const rims = [
      { x: 0, y: topY - hh },
      { x: hw, y: topY },
      { x: 0, y: topY + hh },
      { x: -hw, y: topY },
    ];
    for (let e = 0; e < 4; e++) {
      const a = rims[e];
      const b = rims[(e + 1) % 4];
      rim.push(a);
      rim.push(lerpP(a, b, 0.5));
    }
    rim.sort((a, b) => a.y - b.y);
    for (const p of rim) {
      const shadeX = p.x < 0 ? ['#9d978b', '#c5bcad'] : ['#b3ab9d', '#d8d0c2'];
      fillRR(g, p.x - 6.4, p.y - 15, 12.8, 15.5, 1.8, linGrad(g, p.x - 6.4, 0, p.x + 6.4, 0, [[0, shadeX[0]], [0.6, shadeX[1]], [1, shade('#8f8a7f', 0.02)]]), 'rgba(30,24,18,.6)', 1.0);
      fillRR(g, p.x - 7.2, p.y - 17, 14.4, 3.4, 1.2, '#ded6c8', 'rgba(30,24,18,.55)', 0.7);
    }
    // flag pole
    seg(g, 0, topY + 2, 0, topY - 34, '#4a3320', 2.7, 'round');
    circ(g, 0, topY - 34, 2.3, '#e2bb62', 'rgba(60,40,10,.65)', 0.6);
    // ivy on left wall
    for (let i = 0; i < 7; i++) {
      const p = lerpP(base.W, base.S, 0.2 + (i % 3) * 0.07);
      fillEllipse(g, p.x + (i % 2) * 3 - 2, p.y - 14 - i * 8, 4.0, 2.2, i % 2 ? '#4f7b3b' : '#3f6833', undefined, 0, i * 0.8);
    }
    void parapet;
  });
  return {
    sprite,
    extras: {
      flags: [{ x: -2, y: -136 - 42, size: 'small' }],
      chimneys: [],
      barY: -190,
      topY: -184,
    },
  };
}


// =====================================================================================
//  STONE WALLS & GATES
// =====================================================================================
type TP = { x: number; y: number };

/** Local isometric projection for tile-space offsets around a 1x1 cell centre. */
function ip(tx: number, ty: number): TP {
  return { x: (tx - ty) * 32, y: (tx + ty) * 16 };
}

function extrudePrism(
  g: CanvasRenderingContext2D,
  pts: TP[],
  h: number,
  cols: { left: string; right: string; top: string; outline?: string },
): void {
  const outline = cols.outline ?? 'rgba(28,22,16,.55)';
  const top = pts.map((p) => ({ x: p.x, y: p.y - h }));
  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= pts.length;
  cy /= pts.length;
  const edges: { i: number; j: number; my: number; mx: number }[] = [];
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    edges.push({ i, j, my: (pts[i].y + pts[j].y) / 2 + (top[i].y + top[j].y) / 2, mx: (pts[i].x + pts[j].x) / 2 });
  }
  edges.sort((a, b) => a.my - b.my);
  for (const e of edges) {
    const p0 = pts[e.i];
    const p1 = pts[e.j];
    const t0 = top[e.i];
    const t1 = top[e.j];
    const fill =
      e.mx < cx - 0.5
        ? linGrad(g, Math.min(p0.x, p1.x), 0, Math.max(p0.x, p1.x), 0, [[0, shade(cols.left, 0.06)], [1, shade(cols.left, -0.12)]])
        : linGrad(g, Math.min(p0.x, p1.x), 0, Math.max(p0.x, p1.x), 0, [[0, cols.right], [1, shade(cols.right, 0.1)]]);
    poly(g, [t0, t1, p1, p0], fill, outline, 0.9);
  }
  poly(g, top, cols.top, outline, 1.0);
  // subtle top highlight along the back-left edge
  g.strokeStyle = 'rgba(255,250,235,.28)';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(top[0].x, top[0].y);
  g.lineTo(top[1].x, top[1].y);
  g.stroke();
}

const WALL_COLS = { left: '#8b867b', right: '#b4ac9d', top: '#c8c0b1', outline: 'rgba(28,22,16,.58)' };
const CONN_COLS = { left: '#928d82', right: '#b9b1a2', top: '#cdc5b6', outline: 'rgba(28,22,16,.55)' };

function wallConnector(g: CanvasRenderingContext2D, ndx: number, ndy: number, len = 0.6, th = 0.2, h = 24): void {
  // ndx/ndy is one tile step toward the neighbouring wall (N=0,-1 E=1,0 S=0,1 W=-1,0).
  const px = ndx !== 0 ? 0 : th;
  const py = ndx !== 0 ? th : 0;
  const start = -0.08;
  const end = len;
  const corners: TP[] = [
    ip(ndx * start - px, ndy * start - py),
    ip(ndx * end - px, ndy * end - py),
    ip(ndx * end + px, ndy * end + py),
    ip(ndx * start + px, ndy * start + py),
  ];
  extrudePrism(g, corners, h, CONN_COLS);
}

function wallCrenels(g: CanvasRenderingContext2D, W2: TP, S2: TP, E2: TP, h = 8, w = 8.4, cols = { l: '#9a9488', r: '#c4bcad' }): void {
  // Merlons along the two camera-facing top edges of an iso top diamond.
  const spots: TP[] = [];
  for (const t of [0.22, 0.72]) spots.push(lerpP(W2, S2, t));
  spots.push(S2);
  for (const t of [0.28, 0.78]) spots.push(lerpP(S2, E2, t));
  const sorted = spots.sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    fillRR(g, p.x - w / 2, p.y - h - 3.6, w, h + 2.6, 1.4, linGrad(g, p.x - w / 2, 0, p.x + w / 2, 0, [[0, cols.l], [0.55, cols.r], [1, '#8f897d']]), 'rgba(28,22,16,.6)', 0.9);
    fillRR(g, p.x - w / 2 - 0.8, p.y - h - 4.6, w + 1.6, 2.8, 1.0, '#e1d9cb', 'rgba(28,22,16,.5)', 0.7);
  }
}

function makeWall(teamIdx: 0 | 1, mask: number): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const sprite = makeSprite(110, 114, 55, 86, (g) => {
    // soft cell shadow
    fillEllipse(g, 0, 2, 34, 16, 'rgba(8,12,10,.22)');
    // low stone base slab filling the cell footprint
    isoBox(g, 0, 5, 28, 6, PLINTH_COLS);
    // connectors to neighbouring wall cells
    if (mask & 1) wallConnector(g, 0, -1, 0.68, 0.2, 24);
    if (mask & 8) wallConnector(g, -1, 0, 0.68, 0.2, 24);
    if (mask & 4) wallConnector(g, 0, 1, 0.68, 0.2, 24);
    if (mask & 2) wallConnector(g, 1, 0, 0.68, 0.2, 24);
    // central rampart post (kept narrow so the wall-walk between posts is clearly visible)
    const base = isoBox(g, 0, 3, 14, 32, STONE_COLS);
    stoneCourse(g, base.W, base.S, 31, { top: '#9a9488', bottom: '#7f7a70' });
    stoneCourse(g, base.S, base.E, 31, { top: '#c2baab', bottom: '#a19a8c' });
    // arrow slit on the right face
    fillRR(g, 6.4, -21, 2.8, 8.5, 1.3, '#2b2118', 'rgba(16,12,8,.6)', 0.55);
    fillRR(g, 5.5, -13.8, 4.6, 1.8, 0.7, '#d7cebe');
    // team heraldry shield on the right face
    wallShield(g, 7.4, -4.6, team, 0.6);
    // team cloth band on the left face
    seg(g, lerpP(base.W2, base.S2, 0.26).x, lerpP(base.W2, base.S2, 0.26).y + 11, lerpP(base.W2, base.S2, 0.74).x, lerpP(base.W2, base.S2, 0.74).y + 11, team.primary, 2.8, 'butt');
    // crenellated parapet
    wallCrenels(g, base.W2, base.S2, base.E2, 9, 7.2);
    // top cap stone
    fillRR(g, -2.8, base.W2.y - 1.6, 5.6, 5.0, 1.3, '#d8d0c2', 'rgba(28,22,16,.45)', 0.7);
  });
  return {
    sprite,
    extras: {
      flags: [],
      chimneys: [],
      barY: -56,
      topY: -52,
    },
  };
}

function gateDoorway(g: CanvasRenderingContext2D, dx: number, baseY: number, open: boolean, team: (typeof TEAM_STYLES)[number], teamIdx: 0 | 1): void {
  const w = 16.5;
  const h = 27;
  const r = w / 2;
  // stone surround
  g.beginPath();
  g.moveTo(dx - r - 3.1, baseY + 1.2);
  g.lineTo(dx - r - 3.1, baseY - h + r);
  g.arc(dx, baseY - h + r, r + 3.1, Math.PI, 0);
  g.lineTo(dx + r + 3.1, baseY + 1.2);
  g.closePath();
  g.fillStyle = linGrad(g, dx - r, 0, dx + r, 0, [[0, '#6d675c'], [0.45, '#aaa292'], [1, '#716b60']]);
  g.fill();
  g.strokeStyle = 'rgba(26,20,14,.68)';
  g.lineWidth = 1.05;
  g.stroke();
  // arch opening
  g.beginPath();
  g.moveTo(dx - r, baseY + 0.6);
  g.lineTo(dx - r, baseY - h + r);
  g.arc(dx, baseY - h + r, r, Math.PI, 0);
  g.lineTo(dx + r, baseY + 0.6);
  g.closePath();
  if (open) {
    g.fillStyle = linGrad(g, 0, baseY - h, 0, baseY, [[0, '#140f0b'], [0.65, '#1d1510'], [1, '#3a2a1c']]);
  } else {
    g.fillStyle = linGrad(g, dx - r, 0, dx + r, 0, [[0, '#3a2516'], [0.4, '#644125'], [0.75, '#7a5230'], [1, '#3a2415']]);
  }
  g.fill();
  g.save();
  g.clip();
  if (!open) {
    // heavy plank doors
    for (let i = 1; i < 4; i++) seg(g, dx - r + (i / 4) * w, baseY - h, dx - r + (i / 4) * w, baseY, 'rgba(22,13,8,.5)', 1.0, 'butt');
    g.fillStyle = 'rgba(40,42,46,.85)';
    g.fillRect(dx - r, baseY - h * 0.7, w, 2.3);
    g.fillRect(dx - r, baseY - h * 0.32, w, 2.3);
    g.fillStyle = 'rgba(214,220,226,.4)';
    g.fillRect(dx - r, baseY - h * 0.7, w, 0.8);
    seg(g, dx, baseY - h + 1, dx, baseY, 'rgba(18,11,7,.65)', 1.6, 'butt'); // centre seam
    fillCircle(g, dx - 2.1, baseY - 10, 1.2, '#e0b85f', 'rgba(60,40,10,.6)', 0.45);
    fillCircle(g, dx + 2.1, baseY - 10, 1.2, '#e0b85f', 'rgba(60,40,10,.6)', 0.45);
  } else {
    // warm torch glow + open door leaves folded along the jambs
    fillEllipse(g, dx, baseY - 9, 6.5, 9, 'rgba(232,142,58,.16)');
    fillCircle(g, dx - 4.4, baseY - 16, 1.7, 'rgba(255,206,110,.9)');
    fillCircle(g, dx + 4.4, baseY - 16, 1.7, 'rgba(255,206,110,.9)');
    fillRR(g, dx - r, baseY - h, 3.2, h, 1.2, '#5b3b22', 'rgba(20,12,8,.6)', 0.6);
    fillRR(g, dx + r - 3.2, baseY - h, 3.2, h, 1.2, '#5b3b22', 'rgba(20,12,8,.6)', 0.6);
  }
  // portcullis: lowered when closed, raised when open
  const bars = 5;
  const barH = open ? 7.5 : 17;
  g.strokeStyle = 'rgba(40,43,48,.92)';
  g.lineWidth = 1.15;
  for (let i = 0; i < bars; i++) {
    const bx = dx - r + 2.2 + (i / (bars - 1)) * (w - 4.4);
    g.beginPath();
    g.moveTo(bx, baseY - h + 0.5);
    g.lineTo(bx, baseY - h + 0.5 + barH);
    g.stroke();
    // pointed tip
    poly(g, [{ x: bx - 1.5, y: baseY - h + 0.5 + barH }, { x: bx, y: baseY - h + 3 + barH }, { x: bx + 1.5, y: baseY - h + 0.5 + barH }], '#3a3d42');
  }
  g.strokeStyle = 'rgba(40,43,48,.95)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(dx - r + 0.8, baseY - h + 3.2);
  g.lineTo(dx + r - 0.8, baseY - h + 3.2);
  if (open) {
    g.moveTo(dx - r + 0.8, baseY - h + 6.4);
    g.lineTo(dx + r - 0.8, baseY - h + 6.4);
  }
  g.stroke();
  g.restore();
  g.strokeStyle = 'rgba(18,12,8,.78)';
  g.lineWidth = 1.15;
  g.beginPath();
  g.moveTo(dx - r, baseY + 0.6);
  g.lineTo(dx - r, baseY - h + r);
  g.arc(dx, baseY - h + r, r, Math.PI, 0);
  g.lineTo(dx + r, baseY + 0.6);
  g.closePath();
  g.stroke();
  // small team heraldic diamond on the arch keystone
  poly(g, [
    { x: dx, y: baseY - h - 1.8 },
    { x: dx + 2.4, y: baseY - h + 0.4 },
    { x: dx, y: baseY - h + 2.6 },
    { x: dx - 2.4, y: baseY - h + 0.4 },
  ], team.accent, 'rgba(60,40,10,.6)', 0.5);
}

function makeGate(teamIdx: 0 | 1, axisY: boolean, open: boolean): BuildingArt {
  const team = TEAM_STYLES[teamIdx];
  const sprite = makeSprite(132, 126, 66, 96, (g) => {
    fillEllipse(g, 0, 4, 38, 17, 'rgba(8,12,10,.24)');
    // gatehouse plinth slab
    isoBox(g, 0, 6, 30, 7, PLINTH_COLS);
    // wall connectors along the gate axis
    if (axisY) {
      wallConnector(g, 0, -1, 0.64, 0.2, 25);
      wallConnector(g, 0, 1, 0.64, 0.2, 25);
    } else {
      wallConnector(g, -1, 0, 0.64, 0.2, 25);
      wallConnector(g, 1, 0, 0.64, 0.2, 25);
    }
    // gatehouse block
    const base = isoBox(g, 0, 5, 27, 40, STONE_COLS);
    stoneCourse(g, base.W, base.S, 39, { top: '#9c968a', bottom: '#817c72' });
    stoneCourse(g, base.S, base.E, 39, { top: '#c5bdae', bottom: '#a39c8e' });
    // tiny flanking buttresses
    for (const [bx, by, bw] of [[-25, -2, 5], [25, -2, 5]] as [number, number, number][]) {
      fillRR(g, bx - bw / 2, by - 30, bw, 31, 1.3, linGrad(g, bx - bw / 2, 0, bx + bw / 2, 0, [[0, '#979185'], [0.5, '#c2baab'], [1, '#7d786e']]), 'rgba(28,22,16,.55)', 0.9);
      fillRR(g, bx - bw / 2 - 1, by - 33, bw + 2, 4.2, 1.2, '#d9d1c3', 'rgba(28,22,16,.5)', 0.7);
    }
    if (axisY) {
      // arch faces +x (toward south-east)
      gateDoorway(g, 13.5, 18, open, team, teamIdx);
      hangBanner(g, -6.5, base.S2.y + 12, 9.5, 19, team.primary, team.accent);
      wallShield(g, 13.5, -21.5, team, 0.66);
    } else {
      // arch faces +y (toward south-west)
      gateDoorway(g, -13.5, 18, open, team, teamIdx);
      hangBanner(g, 8.5, base.W2.y + 14, 9.5, 19, team.primary, team.accent);
      wallShield(g, -13.5, -21.5, team, 0.66);
    }
    // battlement crown
    wallCrenels(g, base.W2, base.S2, base.E2, 9.5, 9.6);
    // roof flag pole base
    seg(g, -2, base.W2.y - 1, -2, base.W2.y - 20, '#49321f', 2.4, 'round');
    circ(g, -2, base.W2.y - 20, 2.0, '#e1ba62', 'rgba(60,40,10,.6)', 0.55);
  });
  const topFlag = { x: -2, y: -41 - 22 };
  return {
    sprite,
    extras: {
      flags: [{ x: topFlag.x, y: topFlag.y, size: 'small' }],
      chimneys: [],
      barY: -84,
      topY: -80,
    },
  };
}

export function makeBuildingArtSet(teamIdx: 0 | 1): BuildingArtSet {
  return {
    towncenter: [makeTownCenter(teamIdx)],
    house: [makeHouse(teamIdx)],
    mill: [makeMill(teamIdx)],
    lumbercamp: [makeLumberCamp(teamIdx)],
    miningcamp: [makeMiningCamp(teamIdx)],
    farm: [makeFarm(teamIdx, 0), makeFarm(teamIdx, 1), makeFarm(teamIdx, 2)],
    barracks: [makeBarracks(teamIdx)],
    archery: [makeArchery(teamIdx)],
    stable: [makeStable(teamIdx)],
    tower: [makeTower(teamIdx)],
    wall: Array.from({ length: 16 }, (_, mask) => makeWall(teamIdx, mask)),
    gate: [makeGate(teamIdx, false, false), makeGate(teamIdx, false, true), makeGate(teamIdx, true, false), makeGate(teamIdx, true, true)],
  };
}
