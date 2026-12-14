export interface Sprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  ax: number;
  ay: number;
}

export const ART_SS = 2;

export function makeSprite(w: number, h: number, ax: number, ay: number, draw: (g: CanvasRenderingContext2D) => void): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * ART_SS);
  canvas.height = Math.ceil(h * ART_SS);
  const g = canvas.getContext('2d')!;
  g.scale(ART_SS, ART_SS);
  g.translate(ax, ay);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  draw(g);
  return { canvas, w, h, ax, ay };
}

export function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}
export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function mix(a: string, b: string, t: number): string {
  const A = hexRgb(a);
  const B = hexRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
export const shade = (hex: string, amt: number): string => (amt >= 0 ? mix(hex, '#ffffff', amt) : mix(hex, '#000000', -amt));

export interface P {
  x: number;
  y: number;
}

export function poly(g: CanvasRenderingContext2D, pts: P[] | number[][], fill?: string | CanvasGradient, stroke?: string, lw = 1): void {
  g.beginPath();
  const p0 = pts[0];
  const x0 = Array.isArray(p0) ? p0[0] : p0.x;
  const y0 = Array.isArray(p0) ? p0[1] : p0.y;
  g.moveTo(x0, y0);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (Array.isArray(p)) g.lineTo(p[0], p[1]);
    else g.lineTo(p.x, p.y);
  }
  g.closePath();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
}

export function rrPath(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rad, y);
  g.lineTo(x + w - rad, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rad);
  g.lineTo(x + w, y + h - rad);
  g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  g.lineTo(x + rad, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rad);
  g.lineTo(x, y + rad);
  g.quadraticCurveTo(x, y, x + rad, y);
  g.closePath();
}
export function fillRR(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, stroke?: string, lw = 1): void {
  rrPath(g, x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
}
export function fillEllipse(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, fill: string | CanvasGradient, stroke?: string, lw = 1, rot = 0): void {
  g.beginPath();
  g.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
}
export function fillCircle(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string | CanvasGradient, stroke?: string, lw = 1): void {
  fillEllipse(g, cx, cy, r, r, fill, stroke, lw);
}
export function seg(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, lw: number, cap: CanvasLineCap = 'round'): void {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = cap;
  g.stroke();
}
export function linGrad(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}
export function radGrad(g: CanvasRenderingContext2D, cx: number, cy: number, r0: number, r1: number, stops: [number, string][]): CanvasGradient {
  const gr = g.createRadialGradient(cx, cy, r0, cx, cy, r1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}
export function groundShadow(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, alpha = 0.3): void {
  fillEllipse(g, cx, cy, rx, ry, radGrad(g, cx, cy, 0, Math.max(rx, ry), [
    [0, `rgba(6,12,10,${alpha})`],
    [0.62, `rgba(6,12,10,${alpha * 0.72})`],
    [1, 'rgba(6,12,10,0)'],
  ]));
}

/** Diamond footprint corners for an isometric box. */
export function isoBox(
  g: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  hw: number,
  height: number,
  cols: { left: string; right: string; top: string; leftTop?: string; rightTop?: string; outline?: string },
  drawTop = true,
): { N: P; E: P; S: P; W: P; N2: P; E2: P; S2: P; W2: P } {
  const hh = hw * 0.5;
  const N = { x: cx, y: baseY - hh };
  const E = { x: cx + hw, y: baseY };
  const S = { x: cx, y: baseY + hh };
  const W = { x: cx - hw, y: baseY };
  const N2 = { x: N.x, y: N.y - height };
  const E2 = { x: E.x, y: E.y - height };
  const S2 = { x: S.x, y: S.y - height };
  const W2 = { x: W.x, y: W.y - height };
  const outline = cols.outline ?? 'rgba(28,20,14,0.5)';

  // Left (SW-facing) wall
  g.beginPath();
  g.moveTo(W.x, W.y);
  g.lineTo(S.x, S.y);
  g.lineTo(S2.x, S2.y);
  g.lineTo(W2.x, W2.y);
  g.closePath();
  g.fillStyle = linGrad(g, W.x, 0, S.x, 0, [
    [0, cols.leftTop ?? shade(cols.left, 0.06)],
    [0.55, cols.left],
    [1, shade(cols.left, -0.1)],
  ]);
  g.fill();
  g.strokeStyle = outline;
  g.lineWidth = 1.3;
  g.stroke();

  // Right (SE-facing) wall
  g.beginPath();
  g.moveTo(S.x, S.y);
  g.lineTo(E.x, E.y);
  g.lineTo(E2.x, E2.y);
  g.lineTo(S2.x, S2.y);
  g.closePath();
  g.fillStyle = linGrad(g, S.x, 0, E.x, 0, [
    [0, cols.right],
    [1, cols.rightTop ?? shade(cols.right, 0.08)],
  ]);
  g.fill();
  g.strokeStyle = outline;
  g.lineWidth = 1.3;
  g.stroke();

  if (drawTop) {
    poly(g, [N2, E2, S2, W2], cols.top, outline, 1.3);
  }
  return { N, E, S, W, N2, E2, S2, W2 };
}

export function stoneTexture(
  g: CanvasRenderingContext2D,
  pts: P[],
  baseY: number,
  colW: number,
  colH: number,
  rows: number,
  color = 'rgba(40,32,24,0.26)',
  hi = 'rgba(255,250,230,0.16)',
): void {
  g.save();
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.clip();
  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));
  void baseY;
  for (let r = 0; r < rows; r++) {
    const y = minY + ((r + 0.5) / rows) * (maxY - minY);
    g.strokeStyle = color;
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(minX, y + Math.sin(r * 2.1) * 0.8);
    g.lineTo(maxX, y + 1.5);
    g.stroke();
    g.strokeStyle = hi;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(minX, y + 1.8);
    g.lineTo(maxX, y + 3.1);
    g.stroke();
    const offset = (r % 2) * colW * 0.5;
    for (let x = minX + offset; x < maxX; x += colW) {
      g.strokeStyle = color;
      g.lineWidth = 0.85;
      g.beginPath();
      g.moveTo(x + Math.sin(r + x * 0.3) * 1.3, y);
      g.lineTo(x + Math.sin(r + x * 0.3) * 1.3 + 0.4, y + (maxY - minY) / rows);
      g.stroke();
    }
  }
  // speckle highlights
  g.strokeStyle = hi;
  for (let i = 0; i < colH; i++) {
    const hx = minX + ((i * 37.7) % (maxX - minX || 1));
    const hy = minY + ((i * 19.3) % (maxY - minY || 1));
    g.strokeStyle = hi;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(hx, hy);
    g.lineTo(hx + 4, hy - 0.4);
    g.stroke();
  }
  g.restore();
}

export function plasterTexture(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color = 'rgba(96,72,44,0.14)'): void {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = color;
  for (let i = 0; i < 12; i++) {
    const px = x + ((i * 53.3) % w);
    const py = y + ((i * 31.7) % h);
    g.fillRect(px, py, 2 + (i % 3), 1.2);
    g.fillRect(px + 7, py + 5, 1.4, 1.4);
  }
  g.restore();
}

export function timberBeam(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w = 3.2, color = '#5b3c22', hi = '#7c5630'): void {
  seg(g, x0, y0, x1, y1, color, w, 'square');
  seg(g, x0 - w * 0.18, y0, x1 - w * 0.18, y1, hi, Math.max(0.7, w * 0.28), 'square');
}

export function archWindow(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, glow = '#ffd587', frame = '#4b3420'): void {
  g.fillStyle = frame;
  g.beginPath();
  g.moveTo(x - w / 2 - 1.5, y + h / 2 + 1.2);
  g.lineTo(x - w / 2 - 1.5, y - h / 2 + w / 2);
  g.arc(x, y - h / 2 + w / 2, w / 2 + 1.5, Math.PI, 0);
  g.lineTo(x + w / 2 + 1.5, y + h / 2 + 1.2);
  g.closePath();
  g.fill();
  const gr = linGrad(g, 0, y - h / 2, 0, y + h / 2, [
    [0, '#fff0b8'],
    [0.5, glow],
    [1, '#b36a2a'],
  ]);
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(x - w / 2, y + h / 2);
  g.lineTo(x - w / 2, y - h / 2 + w / 2);
  g.arc(x, y - h / 2 + w / 2, w / 2, Math.PI, 0);
  g.lineTo(x + w / 2, y + h / 2);
  g.closePath();
  g.fill();
  seg(g, x, y - h / 2, x, y + h / 2, frame, 1.1, 'butt');
  seg(g, x - w / 2, y - 1, x + w / 2, y - 1, frame, 1.1, 'butt');
}

export function shieldShape(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, kind: 'round' | 'heater'): void {
  if (kind === 'round') {
    g.beginPath();
    g.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else {
    g.beginPath();
    g.moveTo(x - w / 2, y - h / 2);
    g.quadraticCurveTo(x, y - h / 2 - 1.5, x + w / 2, y - h / 2);
    g.quadraticCurveTo(x + w / 2 + 0.8, y + h * 0.12, x + w * 0.3, y + h * 0.34);
    g.quadraticCurveTo(x + w * 0.12, y + h * 0.46, x, y + h / 2);
    g.quadraticCurveTo(x - w * 0.12, y + h * 0.46, x - w * 0.3, y + h * 0.34);
    g.quadraticCurveTo(x - w / 2 - 0.8, y + h * 0.12, x - w / 2, y - h / 2);
  }
  g.closePath();
}

/** Hanging banner (baked into building art). */
export function hangBanner(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, primary: string, accent: string): void {
  g.save();
  g.translate(x, y);
  // pole
  seg(g, -w / 2 - 1.5, 0, w / 2 + 1.5, 0, '#3a2a1a', 2.2, 'round');
  fillCircle(g, -w / 2 - 1.8, 0, 2, '#d8b061');
  fillCircle(g, w / 2 + 1.8, 0, 2, '#d8b061');
  // cloth
  const gr = linGrad(g, -w / 2, 0, w / 2, 0, [
    [0, shade(primary, -0.25)],
    [0.45, primary],
    [1, shade(primary, 0.14)],
  ]);
  g.beginPath();
  g.moveTo(-w / 2, 1.5);
  g.lineTo(w / 2, 1.5);
  g.lineTo(w / 2, h - 4);
  g.lineTo(w * 0.24, h);
  g.lineTo(0, h - 5);
  g.lineTo(-w * 0.24, h);
  g.lineTo(-w / 2, h - 4);
  g.closePath();
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = rgba(accent, 0.9);
  g.lineWidth = 1.2;
  g.stroke();
  // inner trim line
  g.strokeStyle = rgba('#ffffff', 0.35);
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(-w / 2 + 2, 3.5);
  g.lineTo(w / 2 - 2, 3.5);
  g.stroke();
  // heraldic diamond
  const cy = h * 0.43;
  poly(g, [
    { x: 0, y: cy - 4.4 },
    { x: 3.6, y: cy },
    { x: 0, y: cy + 4.4 },
    { x: -3.6, y: cy },
  ], accent);
  g.fillStyle = 'rgba(40,24,10,0.35)';
  g.fillRect(-w / 2 + 1.8, h - 7, w - 3.6, 1.3);
  g.restore();
}

/** Foliage clump helper for trees, canopies. */
export function foliage(g: CanvasRenderingContext2D, x: number, y: number, r: number, dark: string, mid: string, light: string, hi: string): void {
  fillCircle(g, x, y, r, radGrad(g, x - r * 0.32, y - r * 0.36, r * 0.08, r * 1.28, [
    [0, hi],
    [0.28, light],
    [0.64, mid],
    [1, dark],
  ]));
  // leaf clusters
  g.fillStyle = rgba(hi, 0.5);
  g.beginPath();
  g.ellipse(x - r * 0.32, y - r * 0.4, r * 0.34, r * 0.2, -0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = rgba(dark, 0.55);
  g.beginPath();
  g.ellipse(x + r * 0.25, y + r * 0.42, r * 0.4, r * 0.22, 0.35, 0, Math.PI * 2);
  g.fill();
  // leaf flecks
  g.fillStyle = rgba(light, 0.55);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.9 + x * 0.07;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.34, r * 0.15, r * 0.09, a, 0, Math.PI * 2);
    g.fill();
  }
}
