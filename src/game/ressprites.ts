import {
  fillCircle,
  fillEllipse,
  fillRR,
  foliage,
  groundShadow,
  linGrad,
  makeSprite,
  poly,
  radGrad,
  rgba,
  seg,
  type P,
  type Sprite,
} from './art';

export interface ResourceSpriteSet {
  oak: Sprite[];
  pine: Sprite[];
  berry: Sprite[];
  gold: Sprite[];
  stone: Sprite[];
  stump: Sprite;
  rubbleGold: Sprite;
  rubbleStone: Sprite;
}

interface TreePalette {
  dark: string;
  mid: string;
  light: string;
  hi: string;
}

const OAK_PALS: TreePalette[] = [
  { dark: '#244a29', mid: '#396831', light: '#588a3f', hi: '#86b454' },
  { dark: '#2a4a26', mid: '#486d32', light: '#6f9341', hi: '#a4bc55' },
];
const PINE_PALS: TreePalette[] = [
  { dark: '#1d4233', mid: '#2c5c43', light: '#437b55', hi: '#6aa068' },
  { dark: '#1b3d39', mid: '#29574e', light: '#3f786a', hi: '#6ea391' },
];

function drawTrunk(g: CanvasRenderingContext2D, h: number, w: number, hasRoots: boolean): void {
  // roots
  if (hasRoots) {
    g.beginPath();
    g.moveTo(-w * 1.5, 2);
    g.quadraticCurveTo(-w * 0.7, -3, -w * 0.55, -h * 0.25);
    g.lineTo(w * 0.55, -h * 0.25);
    g.quadraticCurveTo(w * 0.7, -3, w * 1.45, 2.5);
    g.quadraticCurveTo(w * 0.5, 1.5, 0, 3);
    g.quadraticCurveTo(-w * 0.5, 1.5, -w * 1.5, 2);
    g.closePath();
    g.fillStyle = '#5a3d25';
    g.fill();
  }
  g.beginPath();
  g.moveTo(-w * 0.62, 0);
  g.quadraticCurveTo(-w * 0.42, -h * 0.3, -w * 0.34, -h);
  g.lineTo(w * 0.34, -h);
  g.quadraticCurveTo(w * 0.42, -h * 0.3, w * 0.62, 0);
  g.closePath();
  g.fillStyle = linGrad(g, -w, 0, w, 0, [
    [0, '#4a301d'],
    [0.38, '#7a5532'],
    [0.68, '#664428'],
    [1, '#3d2716'],
  ]);
  g.fill();
  g.strokeStyle = 'rgba(24,15,9,.5)';
  g.lineWidth = 1.0;
  g.stroke();
  // bark strokes
  g.strokeStyle = 'rgba(36,22,12,.45)';
  g.lineWidth = 1.1;
  for (const o of [-0.24, 0.02, 0.25]) {
    g.beginPath();
    g.moveTo(w * o, -4);
    g.quadraticCurveTo(w * (o + 0.08), -h * 0.4, w * (o - 0.04), -h * 0.85);
    g.stroke();
  }
  g.strokeStyle = 'rgba(214,170,112,.28)';
  g.lineWidth = 1.0;
  g.beginPath();
  g.moveTo(-w * 0.16, -5);
  g.quadraticCurveTo(-w * 0.06, -h * 0.4, -w * 0.12, -h * 0.8);
  g.stroke();
}

function makeOak(variant: number): Sprite {
  const pal = OAK_PALS[variant % OAK_PALS.length];
  const v = variant % 2;
  return makeSprite(116, 148, 58, 128, (g) => {
    groundShadow(g, 0, 3, 38, 13, 0.34);
    drawTrunk(g, 62, 12, true);
    // branches peeking out
    seg(g, -2, -42, -20, -58, '#5b3c23', 5.2);
    seg(g, 3, -44, 20, -62, '#5b3c23', 5.0);
    // under-canopy dark mass
    const clusters: [number, number, number][] =
      v === 0
        ? [
            [-2, -58, 24],
            [17, -60, 22],
            [-19, -64, 22],
            [4, -77, 26],
            [-23, -80, 19],
            [22, -82, 19],
            [0, -93, 20],
          ]
        : [
            [-4, -57, 23],
            [-18, -62, 23],
            [16, -61, 21],
            [-2, -75, 26],
            [-22, -82, 19],
            [18, -84, 20],
            [2, -94, 20],
            [6, -66, 18],
          ];
    for (const [cx, cy, r] of clusters) {
      fillCircle(g, cx, cy, r + 2.5, pal.dark);
    }
    for (const [cx, cy, r] of clusters) {
      foliage(g, cx, cy, r, pal.dark, pal.mid, pal.light, pal.hi);
    }
    // loose leaf accents around silhouette
    g.fillStyle = rgba(pal.hi, 0.62);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + variant;
      const rr = 36 + (i % 3) * 8;
      g.beginPath();
      g.ellipse(Math.cos(a) * rr * 0.85, -76 + Math.sin(a) * rr * 0.68, 3.2, 1.7, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = rgba(pal.hi, 0.85);
    for (let i = 0; i < 5; i++) {
      const a = 1.2 + i * 1.3;
      g.beginPath();
      g.ellipse(Math.cos(a) * 24 + 2, -78 + Math.sin(a) * 19, 2.6, 1.4, a, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function pineTier(g: CanvasRenderingContext2D, cy: number, hw: number, hh: number, pal: TreePalette, seed: number): void {
  g.beginPath();
  g.moveTo(0, cy - hh);
  const curve = (sx: number): void => {
    // right side (sx = 1) / left side (sx = -1) from apex to base
    g.quadraticCurveTo(sx * hw * 0.34, cy - hh * 0.55, sx * hw * 0.6, cy + hh * 0.02);
    g.lineTo(sx * hw * 0.98, cy + hh * 0.3);
    g.quadraticCurveTo(sx * hw * 0.72, cy + hh * 0.3, sx * hw * 0.64, cy + hh * 0.5);
    g.quadraticCurveTo(sx * hw * 0.46, cy + hh * 0.58, sx * hw * 0.32, cy + hh * 0.76);
    g.quadraticCurveTo(sx * hw * 0.16, cy + hh * 0.82, 0, cy + hh * 0.94);
  };
  // right side down
  g.quadraticCurveTo(hw * 0.34, cy - hh * 0.55, hw * 0.6, cy + hh * 0.02);
  g.lineTo(hw * 0.98, cy + hh * 0.3);
  g.quadraticCurveTo(hw * 0.72, cy + hh * 0.3, hw * 0.64, cy + hh * 0.5);
  g.quadraticCurveTo(hw * 0.46, cy + hh * 0.58, hw * 0.32, cy + hh * 0.76);
  g.quadraticCurveTo(hw * 0.16, cy + hh * 0.82, 0, cy + hh * 0.94);
  // left side back up
  g.quadraticCurveTo(-hw * 0.16, cy + hh * 0.82, -hw * 0.32, cy + hh * 0.76);
  g.quadraticCurveTo(-hw * 0.46, cy + hh * 0.58, -hw * 0.64, cy + hh * 0.5);
  g.quadraticCurveTo(-hw * 0.72, cy + hh * 0.3, -hw * 0.98, cy + hh * 0.3);
  g.lineTo(-hw * 0.6, cy + hh * 0.02);
  g.quadraticCurveTo(-hw * 0.34, cy - hh * 0.55, 0, cy - hh);
  g.closePath();
  g.fillStyle = linGrad(g, -hw * 0.8, cy - hh * 0.5, hw * 0.8, cy + hh * 0.7, [
    [0, pal.light],
    [0.35, pal.mid],
    [0.8, pal.dark],
    [1, pal.light],
  ]);
  g.fill();
  g.strokeStyle = rgba(pal.dark, 0.85);
  g.lineWidth = 1.2;
  g.stroke();
  // inner shading on right
  g.save();
  g.clip();
  g.fillStyle = rgba(pal.dark, 0.35);
  g.beginPath();
  g.moveTo(0, cy - hh);
  g.lineTo(hw * 1.2, cy + hh);
  g.lineTo(hw * 0.1, cy + hh);
  g.closePath();
  g.fill();
  // highlights on left boughs
  g.strokeStyle = rgba(pal.hi, 0.55);
  g.lineWidth = 1.7;
  for (let i = 0; i < 4; i++) {
    const t = 0.2 + i * 0.17;
    g.beginPath();
    g.moveTo(-hw * 0.08, cy - hh * (0.75 - t * 0.6));
    g.quadraticCurveTo(-hw * (0.28 + t * 0.2), cy - hh * (0.25 - t * 0.4), -hw * (0.52 + t * 0.42), cy + hh * (0.12 + t * 0.22));
    g.stroke();
  }
  // needle tufts
  g.fillStyle = rgba(pal.hi, 0.35);
  for (let i = 0; i < 5; i++) {
    const px = -hw * 0.6 + ((i * 13.3 + seed * 7) % (hw * 0.95));
    const py = cy + hh * 0.2 + ((i * 7.1 + seed) % (hh * 0.45));
    g.beginPath();
    g.ellipse(px, py, 4.2, 1.8, -0.35, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  void curve;
}

function makePine(variant: number): Sprite {
  const pal = PINE_PALS[variant % PINE_PALS.length];
  const v = variant % 2;
  return makeSprite(112, 156, 56, 140, (g) => {
    groundShadow(g, 0, 3, 30, 10.5, 0.34);
    drawTrunk(g, 80, 9, true);
    // dead lower twigs
    seg(g, -3, -40, -19, -31, '#4d3420', 3.4);
    seg(g, 3, -48, 18, -40, '#4d3420', 3.2);
    const tiers: [number, number, number][] = [
      [-36, 35, 29],
      [-59, 30, 28],
      [-82, 25, 27],
      [-104, 19, 26],
    ];
    for (let i = 0; i < tiers.length; i++) {
      const [cy, hw, hh] = tiers[i];
      const off = v === 1 ? (i % 2 ? 2.5 : -2) : 0;
      g.save();
      g.translate(off, 0);
      pineTier(g, cy, hw, hh, pal, i + variant);
      g.restore();
    }
    // top bud
    fillEllipse(g, 0, -131, 3.8, 6.5, pal.hi, rgba(pal.dark, 0.5), 0.8, 0.1);
  });
}

function makeBerry(variant: number): Sprite {
  const pal = OAK_PALS[variant % OAK_PALS.length];
  const v = variant % 2;
  return makeSprite(74, 68, 37, 54, (g) => {
    groundShadow(g, 0, 3, 21, 7, 0.33);
    const clusters: [number, number, number][] =
      v === 0
        ? [
            [-11, -14, 11],
            [11, -15, 11],
            [0, -21, 14],
            [1, -30, 11],
            [13, -29, 8],
            [-12, -28, 8],
          ]
        : [
            [-12, -16, 12],
            [10, -14, 11],
            [0, -22, 13],
            [-3, -31, 10],
            [13, -27, 9],
            [-14, -26, 8],
          ];
    for (const [cx, cy, r] of clusters) fillCircle(g, cx, cy, r + 2, pal.dark);
    for (const [cx, cy, r] of clusters) foliage(g, cx, cy, r, pal.dark, pal.mid, pal.light, pal.hi);
    // berries
    const spots: [number, number][] =
      v === 0
        ? [
            [-16, -13], [-7, -21], [2, -14], [11, -10], [17, -18], [-11, -27], [-1, -31], [9, -27], [5, -35], [-18, -21], [14, -32], [-5, -10],
          ]
        : [
            [-14, -18], [-4, -13], [6, -18], [14, -12], [-10, -29], [0, -25], [9, -30], [-15, -24], [5, -35], [16, -23], [-2, -36], [11, -8],
          ];
    for (const [bx, by] of spots) {
      fillCircle(g, bx + 0.6, by + 0.7, 2.8, 'rgba(40,16,14,.35)');
      fillCircle(g, bx, by, 2.7, radGrad(g, bx - 0.9, by - 1.0, 0.2, 3.6, [[0, '#ff9d86'], [0.45, '#e04a40'], [1, '#9c2620']]), 'rgba(70,16,14,.6)', 0.55);
      fillCircle(g, bx - 0.9, by - 1.0, 0.65, 'rgba(255,245,235,.8)');
    }
    // a few light leaf tips
    g.fillStyle = rgba(pal.hi, 0.8);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.9 + v;
      g.beginPath();
      g.ellipse(Math.cos(a) * 16, -26 + Math.sin(a) * 12, 2.4, 1.2, a, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function sparkle(g: CanvasRenderingContext2D, x: number, y: number, r: number, color = 'rgba(255,248,200,.95)'): void {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y - r);
  g.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
  g.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
  g.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
  g.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
  g.fill();
}

function makeGold(variant: number): Sprite {
  const v = variant % 2;
  return makeSprite(92, 88, 46, 68, (g) => {
    const s = v === 0 ? 1 : -1;
    groundShadow(g, 0, 4, 27, 9.5, 0.36);
    // rocks
    const rock = (pts: P[], c1: string, c2: string, c3: string): void => {
      poly(g, pts, linGrad(g, -24, -50, 22, 0, [[0, c1], [0.5, c2], [1, c3]]), 'rgba(24,26,28,.6)', 1.3);
    };
    rock(
      [
        { x: -18 * s, y: -16 },
        { x: -22 * s, y: -30 },
        { x: -9 * s, y: -46 },
        { x: 6 * s, y: -44 },
        { x: 15 * s, y: -27 },
        { x: 12 * s, y: -11 },
      ],
      '#b6bcc0',
      '#858d93',
      '#5a6268',
    );
    rock(
      [
        { x: -6 * s, y: 1 },
        { x: -25 * s, y: -5 },
        { x: -28 * s, y: -19 },
        { x: -14 * s, y: -25 },
        { x: 3 * s, y: -16 },
      ],
      '#c6cace',
      '#8c949a',
      '#5c646b',
    );
    rock(
      [
        { x: 4 * s, y: 3 },
        { x: -2 * s, y: -17 },
        { x: 13 * s, y: -31 },
        { x: 27 * s, y: -22 },
        { x: 28 * s, y: -5 },
        { x: 15 * s, y: 5 },
      ],
      '#b0b7bd',
      '#7e878e',
      '#535b62',
    );
    // facet highlights
    poly(g, [{ x: -8 * s, y: -40 }, { x: 4 * s, y: -42 }, { x: -2 * s, y: -27 }, { x: -14 * s, y: -30 }], 'rgba(255,255,255,.16)');
    poly(g, [{ x: 12 * s, y: -27 }, { x: 24 * s, y: -20 }, { x: 16 * s, y: -9 }, { x: 7 * s, y: -15 }], 'rgba(255,255,255,.13)');
    // gold veins
    const vein = (pts: [number, number][]): void => {
      for (const pass of [0, 1]) {
        g.beginPath();
        g.moveTo(pts[0][0] * s, pts[0][1]);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0] * s, pts[i][1]);
        g.strokeStyle = pass === 0 ? '#9a5d12' : '#ffd24a';
        g.lineWidth = pass === 0 ? 5.4 : 3.4;
        g.stroke();
        if (pass === 1) {
          g.strokeStyle = '#fff2a8';
          g.lineWidth = 1.15;
          g.stroke();
        }
      }
    };
    vein([
      [-15, -39],
      [-8, -31],
      [-11, -25],
      [-4, -19],
    ]);
    vein([
      [15, -26],
      [10, -19],
      [15, -13],
      [9, -7],
    ]);
    vein([
      [-22, -14],
      [-17, -10],
      [-19, -4],
    ]);
    // nuggets
    const nug = (x: number, y: number, r: number, rot = 0.3): void => {
      g.save();
      g.translate(x * s, y);
      g.rotate(rot * s);
      poly(g, [{ x: 0, y: -r }, { x: r * 0.95, y: 0.15 * r }, { x: r * 0.1, y: r * 0.85 }, { x: -r * 0.9, y: r * 0.1 }], linGrad(g, -r, -r, r, r, [[0, '#fff6b8'], [0.45, '#ffd24a'], [1, '#c58a1e']]), 'rgba(92,54,10,.78)', 0.8);
      poly(g, [{ x: 0, y: -r }, { x: r * 0.95, y: 0.15 * r }, { x: 0, y: 0.05 * r }], 'rgba(255,255,235,.5)');
      g.restore();
    };
    nug(-4, -26, 4.2, 0.2);
    nug(14, -10, 3.8, -0.3);
    nug(-18, -8, 3.2, 0.5);
    nug(3, -39, 2.8, -0.1);
    nug(21, -20, 2.6, 0.4);
    sparkle(g, 10 * s, -41, 5.2);
    sparkle(g, -19 * s, -24, 3.2, 'rgba(255,246,190,.8)');
    sparkle(g, 23 * s, -6, 3.8, 'rgba(255,246,190,.85)');
  });
}

function makeStone(variant: number): Sprite {
  const v = variant % 2;
  return makeSprite(94, 86, 47, 68, (g) => {
    const s = v === 0 ? 1 : -1;
    groundShadow(g, 0, 4, 28, 10, 0.36);
    const top = '#c3ccd3';
    const left = '#98a3ac';
    const right = '#6b7781';
    const edge = 'rgba(26,32,38,.62)';
    // big back block
    const A = { x: 2 * s, y: -57 };
    const B = { x: 22 * s, y: -45 };
    const C = { x: 18 * s, y: -27 };
    const D = { x: -7 * s, y: -37 };
    const D2 = { x: -4 * s, y: -15 };
    const C2 = { x: 3 * s, y: -11 };
    poly(g, [A, B, C, D], linGrad(g, 0, -58, 8, -30, [[0, '#d4dce2'], [1, top]]), edge, 1.2);
    poly(g, [D, C, C2, D2], linGrad(g, -6, -38, 18, -12, [[0, left], [1, '#828e98']]), edge, 1.2);
    poly(g, [C, B, { x: 21 * s, y: -20 }, C2], linGrad(g, 4, -28, 22, -12, [[0, right], [1, '#56616b']]), edge, 1.2);
    // left front block
    const E = { x: -21 * s, y: -36 };
    const F = { x: -7 * s, y: -42 };
    const G = { x: 2 * s, y: -27 };
    const H = { x: -10 * s, y: -19 };
    poly(g, [E, F, G, { x: -8 * s, y: -24 }], linGrad(g, -20, -40, 0, -24, [[0, '#ced6dc'], [1, '#abb6be']]), edge, 1.2);
    poly(g, [E, { x: -8 * s, y: -24 }, { x: -10 * s, y: -3 }, { x: -24 * s, y: -7 }], linGrad(g, -22, -34, -8, -4, [[0, '#98a4ad'], [1, '#78848e']]), edge, 1.2);
    poly(g, [{ x: -8 * s, y: -24 }, G, { x: 2 * s, y: -4 }, { x: -10 * s, y: -3 }], linGrad(g, -8, -24, 2, -4, [[0, '#727e88'], [1, '#535e68']]), edge, 1.2);
    // small front block
    const I = { x: 5 * s, y: -20 };
    const J = { x: 20 * s, y: -25 };
    const K = { x: 27 * s, y: -14 };
    const L = { x: 16 * s, y: -4 };
    const M = { x: 3 * s, y: -7 };
    poly(g, [I, J, K, L, M], linGrad(g, 5, -24, 22, -4, [[0, '#bcc6ce'], [0.45, '#8b97a1'], [1, '#606b75']]), edge, 1.2);
    poly(g, [I, J, { x: 14 * s, y: -15 }, { x: 6 * s, y: -13 }], 'rgba(240,246,250,.38)');
    // cracks & highlights
    g.strokeStyle = 'rgba(40,48,56,.45)';
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(8 * s, -45);
    g.lineTo(11 * s, -36);
    g.lineTo(7 * s, -31);
    g.stroke();
    g.beginPath();
    g.moveTo(-18 * s, -30);
    g.lineTo(-13 * s, -20);
    g.lineTo(-16 * s, -11);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.5)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-18 * s, -36);
    g.lineTo(2 * s, -56);
    g.stroke();
    g.beginPath();
    g.moveTo(6 * s, -19);
    g.lineTo(19 * s, -24);
    g.stroke();
  });
}

function makeStump(): Sprite {
  return makeSprite(60, 54, 30, 40, (g) => {
    groundShadow(g, 0, 4, 17, 6.5, 0.32);
    // roots
    poly(g, [{ x: -15, y: 4 }, { x: -7, y: 0 }, { x: -6, y: -8 }, { x: 7, y: -8 }, { x: 8, y: 0 }, { x: 15, y: 4 }, { x: 4, y: 3 }, { x: -4, y: 3 }], '#5a3d25', 'rgba(26,16,10,.5)', 0.9);
    // trunk sides
    g.beginPath();
    g.moveTo(-9, -5);
    g.lineTo(-8, -19);
    g.quadraticCurveTo(0, -14.5, 8, -19);
    g.lineTo(9, -5);
    g.quadraticCurveTo(0, 1, -9, -5);
    g.closePath();
    g.fillStyle = linGrad(g, -9, 0, 9, 0, [[0, '#4b311e'], [0.4, '#7c5734'], [1, '#3e2817']]);
    g.fill();
    g.strokeStyle = 'rgba(26,16,10,.55)';
    g.lineWidth = 0.9;
    g.stroke();
    // cut top
    fillEllipse(g, 0, -19, 8.3, 4.4, linGrad(g, -8, -22, 8, -16, [[0, '#f0d091'], [1, '#c69857']]), 'rgba(80,52,22,.7)', 1.0);
    for (const r of [5.6, 3.2, 1.3]) {
      g.beginPath();
      g.ellipse(0, -19, r, r * 0.5, 0, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(132,90,42,.55)';
      g.lineWidth = 0.8;
      g.stroke();
    }
    g.strokeStyle = 'rgba(92,60,28,.7)';
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(0, -19);
    g.lineTo(4.4, -18.2);
    g.stroke();
  });
}

function makeRubble(withGold: boolean): Sprite {
  return makeSprite(62, 50, 31, 38, (g) => {
    groundShadow(g, 0, 3, 19, 7, 0.32);
    const cols = withGold ? ['#9da5ab', '#7a8288', '#5c646a'] : ['#aab4bc', '#818d97', '#5d6872'];
    const stone = (cx: number, cy: number, rx: number, ry: number, col: string): void => {
      g.beginPath();
      g.moveTo(cx - rx, cy);
      g.lineTo(cx - rx * 0.5, cy - ry);
      g.lineTo(cx + rx * 0.5, cy - ry * 0.9);
      g.lineTo(cx + rx, cy - ry * 0.05);
      g.lineTo(cx + rx * 0.55, cy + ry * 0.55);
      g.lineTo(cx - rx * 0.5, cy + ry * 0.55);
      g.closePath();
      g.fillStyle = linGrad(g, cx - rx, cy - ry, cx + rx, cy + ry, [[0, col], [1, 'rgba(40,46,52,.9)']]);
      g.fill();
      g.strokeStyle = 'rgba(24,28,32,.65)';
      g.lineWidth = 0.9;
      g.stroke();
    };
    stone(-7, -7, 9, 7, cols[0]);
    stone(7, -5, 8, 8, cols[1]);
    stone(0, 0, 7, 5.5, cols[2]);
    stone(-1, -12, 6, 4.6, cols[0]);
    if (withGold) {
      fillCircle(g, -4, -9, 2.1, '#ffd24a', 'rgba(92,54,10,.7)', 0.6);
      fillCircle(g, 6, -3, 1.8, '#ffd24a', 'rgba(92,54,10,.7)', 0.6);
      sparkle(g, 2, -14, 3.2);
    }
  });
}

export function makeResourceSprites(): ResourceSpriteSet {
  return {
    oak: [makeOak(0), makeOak(1)],
    pine: [makePine(0), makePine(1)],
    berry: [makeBerry(0), makeBerry(1)],
    gold: [makeGold(0), makeGold(1)],
    stone: [makeStone(0), makeStone(1)],
    stump: makeStump(),
    rubbleGold: makeRubble(true),
    rubbleStone: makeRubble(false),
  };
}
