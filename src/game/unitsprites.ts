import {
  TEAM_STYLES,
  type TeamStyle,
  type UnitType,
} from './config';
import {
  fillCircle,
  fillEllipse,
  fillRR,
  groundShadow,
  linGrad,
  makeSprite,
  poly,
  radGrad,
  rgba,
  seg,
  shade,
  shieldShape,
  type Sprite,
} from './art';

interface HumanLook {
  tunic: string;
  pants: string;
  skin: string;
  hair: string;
  team: TeamStyle;
  headgear: 'straw' | 'hood' | 'kettle' | 'cap' | 'helm';
  weapon: 'hoe' | 'sword' | 'spear' | 'bow';
  shield?: 'round' | 'heater';
  hoodColor?: string;
  quiver?: boolean;
  trimTeam?: boolean;
}

interface DrawOpts {
  noShadow?: boolean;
  noLegs?: boolean;
}

function norm(x: number, y: number): [number, number] {
  const d = Math.hypot(x, y) || 1;
  return [x / d, y / d];
}

function drawBoot(g: CanvasRenderingContext2D, x: number, y: number, side: number): void {
  fillRR(g, x - 3.7 + side * 0.7, y, 8.2, 7.4, 2.4, linGrad(g, x - 3, y, x + 4, y + 7, [[0, '#5a402b'], [1, '#33241a']]), 'rgba(18,11,8,.65)', 0.8);
  fillEllipse(g, x + side * 2.2, y + 1.6, 2.0, 1.0, 'rgba(255,235,200,.16)');
}

function drawSword(g: CanvasRenderingContext2D, hx: number, hy: number, fx: number, fy: number, side: number, pose: number): void {
  let dx: number;
  let dy: number;
  if (pose === 2) [dx, dy] = norm(fx * 0.88 + side * 0.22, fy * 0.82 - 0.42);
  else if (pose === 1) [dx, dy] = norm(-fx * 0.18 + side * 0.46, -1);
  else [dx, dy] = norm(side * 0.24 + fx * 0.1, -1);
  const len = pose === 0 ? 26 : 28;
  const px = -dy;
  const py = dx;
  // grip & pommel
  seg(g, hx - dx * 5.5, hy - dy * 5.5, hx + dx * 1.5, hy + dy * 1.5, '#4b2e1b', 3.2);
  fillCircle(g, hx - dx * 6.2, hy - dy * 6.2, 2.0, '#ddb45f', 'rgba(70,46,12,.6)', 0.6);
  // blade
  const tipx = hx + dx * len;
  const tipy = hy + dy * len;
  const mx = hx + dx * len * 0.8;
  const my = hy + dy * len * 0.8;
  poly(
    g,
    [
      { x: hx + dx * 2 + px * 2.1, y: hy + dy * 2 + py * 2.1 },
      { x: mx + px * 1.7, y: my + py * 1.7 },
      { x: tipx, y: tipy },
      { x: mx - px * 1.7, y: my - py * 1.7 },
      { x: hx + dx * 2 - px * 2.1, y: hy + dy * 2 - py * 2.1 },
    ],
    linGrad(g, hx - px * 2, hy - py * 2, hx + px * 2, hy + py * 2, [
      [0, '#ffffff'],
      [0.4, '#d9e1e9'],
      [1, '#8794a6'],
    ]),
    'rgba(28,34,42,.78)',
    0.85,
  );
  seg(g, hx + dx * 3, hy + dy * 3, mx * 0.96 + hx * 0.04, my * 0.96 + hy * 0.04, 'rgba(255,255,255,.72)', 0.8);
  // crossguard
  seg(g, hx - px * 4.9 + dx * 1, hy - py * 4.9 + dy * 1, hx + px * 4.9 + dx * 1, hy + py * 4.9 + dy * 1, '#e0b75e', 2.5);
  seg(g, hx - px * 4.5 + dx * 1, hy - py * 4.5 + dy * 1, hx + px * 4.5 + dx * 1, hy + py * 4.5 + dy * 1, '#fff0b2', 0.8);
}

function drawSpear(
  g: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  fx: number,
  fy: number,
  side: number,
  pose: number,
  team: TeamStyle,
  len = 46,
  backLen = 20,
): void {
  let dx: number;
  let dy: number;
  if (pose === 2) {
    [dx, dy] = norm(fx * 1.0 + side * 0.12, fy * 0.86 - 0.3);
  } else if (pose === 1) {
    [dx, dy] = norm(fx * 0.12 + side * 0.52, -1);
    backLen += 4;
  } else {
    [dx, dy] = norm(fx * 0.24 + side * 0.16, -1);
  }
  const px = -dy;
  const py = dx;
  const x0 = hx - dx * backLen;
  const y0 = hy - dy * backLen;
  const x1 = hx + dx * (len - backLen);
  const y1 = hy + dy * (len - backLen);
  seg(g, x0, y0, x1, y1, '#5f4124', 2.8, 'round');
  seg(g, x0 - 0.7, y0, x1 - 0.7, y1, '#9c7648', 0.9, 'round');
  fillCircle(g, x0, y0, 1.9, '#b6c0ca', 'rgba(30,36,44,.65)', 0.6);
  // leaf-shaped tip
  const tx = x1 + dx * 10;
  const ty = y1 + dy * 10;
  poly(
    g,
    [
      { x: x1 - dx * 1.5, y: y1 - dy * 1.5 },
      { x: x1 + dx * 3.2 + px * 3.4, y: y1 + dy * 3.2 + py * 3.4 },
      { x: tx, y: ty },
      { x: x1 + dx * 3.2 - px * 3.4, y: y1 + dy * 3.2 - py * 3.4 },
    ],
    linGrad(g, x1 - px * 3, y1 - py * 3, x1 + px * 3, y1 + py * 3, [
      [0, '#f8fbfd'],
      [0.5, '#c2ccd7'],
      [1, '#748190'],
    ]),
    'rgba(28,34,42,.7)',
    0.8,
  );
  // team pennon
  const nx = x1 - dx * 8.5;
  const ny = y1 - dy * 8.5;
  const ox = px * side * 7.5;
  const oy = py * side * 7.5 - 1.5;
  poly(
    g,
    [
      { x: nx, y: ny - 1.2 },
      { x: nx + ox + side * 1.2, y: ny + oy + 1.2 },
      { x: nx + ox * 0.45 + side * 0.8, y: ny + oy * 0.45 + 1.6 },
      { x: nx, y: ny + 2.6 },
    ],
    team.primary,
    rgba(team.dark, 0.85),
    0.7,
  );
}

function drawBow(
  g: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  fx: number,
  fy: number,
  side: number,
  pose: number,
  team: TeamStyle,
): void {
  const cx = hx;
  const cy = hy - 4.5;
  const top = { x: cx - side * 9.5, y: cy - 17.5 };
  const bot = { x: cx - side * 9.5, y: cy + 17.5 };
  // drawn string bends the bow limbs slightly more than at rest
  const drawKick = pose === 1 ? 1.6 : pose === 2 ? 0.5 : 0;
  const ctrl = { x: cx + side * 6.5 + fx * (1.5 + drawKick), y: cy };
  g.beginPath();
  g.moveTo(top.x, top.y);
  g.quadraticCurveTo(ctrl.x, ctrl.y, bot.x, bot.y);
  g.strokeStyle = '#7c522c';
  g.lineWidth = 3.2;
  g.stroke();
  g.strokeStyle = '#d6a261';
  g.lineWidth = 1.0;
  g.stroke();
  // grip wrapping at belly
  seg(g, cx - side * 1.2, cy - 4.5, cx - side * 1.2, cy + 4.5, '#52341d', 3.8);
  fillCircle(g, cx - side * 1.4, cy + 1.5, 2.8, '#e6b287', 'rgba(60,36,20,.3)', 0.6);
  const [ax, ay] = norm(fx, fy * 0.62);
  if (pose === 1) {
    // windup: string drawn, arrow nocked and aimed
    const nock = { x: cx - side * 16 + fx * 2, y: cy + fy * 4 };
    seg(g, top.x, top.y, nock.x, nock.y, '#f2e9d3', 1.05, 'round');
    seg(g, nock.x, nock.y, bot.x, bot.y, '#f2e9d3', 1.05, 'round');
    const tip = { x: nock.x + ax * 32, y: nock.y + ay * 32 };
    seg(g, nock.x, nock.y, tip.x, tip.y, '#e0bd80', 2.0, 'round');
    poly(
      g,
      [
        { x: tip.x + ax * 5, y: tip.y + ay * 5 },
        { x: tip.x - ay * 2.4, y: tip.y + ax * 2.4 },
        { x: tip.x + ay * 2.4, y: tip.y - ax * 2.4 },
      ],
      '#e8eef4',
      'rgba(30,36,44,.7)',
      0.6,
    );
    seg(g, nock.x + ax * 4, nock.y + ay * 4, nock.x + ax * 1 + ay * 3, nock.y + ay * 1 - ax * 3, team.light, 2.0);
    seg(g, nock.x + ax * 4, nock.y + ay * 4, nock.x + ax * 1 - ay * 3, nock.y + ay * 1 + ax * 3, team.primary, 2.0);
  } else if (pose === 2) {
    // strike / release: string snaps forward and the arrow streaks away
    const nock = { x: cx - side * 4.5 + fx * 3, y: cy + fy * 3 };
    seg(g, top.x, top.y, nock.x, nock.y, '#f2e9d3', 1.05, 'round');
    seg(g, nock.x, nock.y, bot.x, bot.y, '#f2e9d3', 1.05, 'round');
    const a0 = { x: nock.x + ax * 8, y: nock.y + ay * 8 };
    const a1 = { x: nock.x + ax * 31, y: nock.y + ay * 31 };
    seg(g, a0.x, a0.y, a1.x, a1.y, 'rgba(224,189,128,.9)', 2.0, 'round');
    poly(
      g,
      [
        { x: a1.x + ax * 5, y: a1.y + ay * 5 },
        { x: a1.x - ay * 2.4, y: a1.y + ax * 2.4 },
        { x: a1.x + ay * 2.4, y: a1.y - ax * 2.4 },
      ],
      '#eef3f8',
      'rgba(30,36,44,.7)',
      0.6,
    );
    seg(g, a0.x, a0.y, a0.x + ax * 5 + ay * 2.4, a0.y + ay * 5 - ax * 2.4, team.light, 2.0);
    seg(g, a0.x, a0.y, a0.x + ax * 5 - ay * 2.4, a0.y + ay * 5 + ax * 2.4, team.primary, 2.0);
  } else {
    seg(g, top.x, top.y, bot.x, bot.y, '#f2e9d3', 1.05, 'round');
  }
}

function drawHoe(g: CanvasRenderingContext2D, hx: number, hy: number, fx: number, fy: number, side: number, pose: number): void {
  let x0: number;
  let y0: number;
  let x1: number;
  let y1: number;
  if (pose === 2) {
    // strike: tool sweeps forward and bites into the soil
    x0 = hx - fx * 6 - side * 2;
    y0 = hy - 11;
    x1 = hx + fx * 15 + side * 10;
    y1 = Math.min(9, hy + 12 + fy * 8);
  } else if (pose === 1) {
    // windup: hoe lifted high and drawn back over the shoulder
    x0 = hx + fx * 1.5 + side * 2.5;
    y0 = hy + 11;
    x1 = hx - fx * 6.5 - side * 5;
    y1 = hy - 26;
  } else {
    x0 = hx - fx * 2;
    y0 = hy + 12;
    x1 = hx + fx * 7 + side * 7.5;
    y1 = hy - 25;
  }
  seg(g, x0, y0, x1, y1, '#7d5933', 2.9);
  seg(g, x0 - 0.8, y0, x1 - 0.8, y1, '#bb8d55', 0.95);
  // small binding below the blade
  const ang = Math.atan2(y1 - y0, x1 - x0);
  g.save();
  g.translate(x1, y1);
  g.rotate(ang + Math.PI / 2);
  fillRR(g, -5.6, -2.6, 11.2, 5.8, 1.8, linGrad(g, -5, -2, 5, 3, [[0, '#dfe6ed'], [0.5, '#aab5c1'], [1, '#6e7a87']]), 'rgba(30,36,44,.72)', 0.8);
  seg(g, -4.2, -1.6, 4.0, -1.6, 'rgba(255,255,255,.5)', 0.8, 'round');
  g.restore();
  if (pose === 2) {
    // little clods of earth kicked up at the impact point
    fillCircle(g, x1 + side * 3.2, Math.min(10, y1 + 1.2), 1.15, '#8d6c45');
    fillCircle(g, x1 + side * 6.0, Math.min(8, y1 - 2.0), 0.9, '#a98658');
    fillCircle(g, x1 + side * 1.0, Math.min(7, y1 - 4.6), 0.8, '#775a3a');
  }
}

function drawShield(g: CanvasRenderingContext2D, kind: 'round' | 'heater', x: number, y: number, team: TeamStyle, scale = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  const w = kind === 'round' ? 18.5 : 17;
  const h = kind === 'round' ? 18.5 : 22;
  shieldShape(g, 1.3, 2.0, w, h, kind);
  g.fillStyle = 'rgba(8,10,10,.32)';
  g.fill();
  shieldShape(g, 0, 0, w, h, kind);
  g.fillStyle = linGrad(g, -w / 2, -h / 2, w / 2, h / 2, [
    [0, shade(team.primary, 0.32)],
    [0.45, team.primary],
    [1, shade(team.primary, -0.38)],
  ]);
  g.fill();
  g.save();
  shieldShape(g, 0, 0, w, h, kind);
  g.clip();
  // heraldic band
  g.strokeStyle = team.accent;
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(-w / 2, -h * 0.24);
  g.lineTo(w / 2, -h * 0.46);
  g.stroke();
  // faint lower diagonal
  g.strokeStyle = rgba(team.light, 0.5);
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(-w / 2, h * 0.26);
  g.lineTo(w / 2, h * 0.06);
  g.stroke();
  // rivets
  g.fillStyle = rgba(team.accent, 0.85);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.25 + i * Math.PI * 0.5;
    g.beginPath();
    g.arc(Math.cos(a) * w * 0.36, Math.sin(a) * h * 0.36, 0.85, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  shieldShape(g, 0, 0, w, h, kind);
  g.strokeStyle = shade(team.primary, -0.58);
  g.lineWidth = 2.1;
  g.stroke();
  shieldShape(g, 0, 0, w - 4.4, h - 4.4, kind);
  g.strokeStyle = rgba(team.accent, 0.58);
  g.lineWidth = 0.9;
  g.stroke();
  fillCircle(
    g,
    0,
    0,
    2.7,
    radGrad(g, -0.8, -0.8, 0.2, 3.2, [
      [0, '#fff7df'],
      [0.5, '#cdb176'],
      [1, '#7b6030'],
    ]),
    'rgba(48,32,10,.6)',
    0.7,
  );
  g.restore();
}

function drawHead(g: CanvasRenderingContext2D, look: HumanLook, fx: number, fy: number, profile: boolean, back: boolean): void {
  const side = fx >= 0 ? 1 : -1;
  const hx = fx * 2.2;
  const hy = -48.6;
  const team = look.team;
  // neck
  fillRR(g, -2.7, -44.5, 5.4, 6.5, 1.8, shade(look.skin, -0.16), 'rgba(70,40,20,.3)', 0.6);

  const drawFace = (show: boolean): void => {
    if (!show) return;
    // skin
    fillCircle(
      g,
      hx,
      hy,
      8.25,
      radGrad(g, hx - 2.4 + fx * 1.2, hy - 2.8, 0.8, 11, [
        [0, shade(look.skin, 0.16)],
        [0.55, look.skin],
        [1, shade(look.skin, -0.22)],
      ]),
      'rgba(70,42,22,.42)',
      0.85,
    );
    // rosy cheek
    fillEllipse(g, hx + fx * 2.2 - 2.6, hy + 3.0, 1.9, 1.2, 'rgba(205,98,78,.25)');
    fillEllipse(g, hx + fx * 2.2 + 2.6, hy + 3.0, 1.9, 1.2, 'rgba(205,98,78,.25)');
    // eyes
    g.fillStyle = '#2c1d14';
    if (profile) {
      g.beginPath();
      g.arc(hx + side * 4.1, hy - 0.8, 1.25, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.8)';
      g.beginPath();
      g.arc(hx + side * 4.45, hy - 1.25, 0.45, 0, Math.PI * 2);
      g.fill();
    } else {
      for (const ox of [-2.9, 2.9]) {
        g.fillStyle = '#2c1d14';
        g.beginPath();
        g.ellipse(hx + ox + fx * 1.6, hy - 0.7, 1.15, 1.35, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.82)';
        g.beginPath();
        g.arc(hx + ox + fx * 1.6 - 0.35, hy - 1.15, 0.42, 0, Math.PI * 2);
        g.fill();
      }
    }
    // brows
    g.strokeStyle = rgba(look.hair, 0.85);
    g.lineWidth = 1.2;
    g.beginPath();
    if (profile) {
      g.moveTo(hx + side * 2.6, hy - 3.0);
      g.lineTo(hx + side * 5.3, hy - 2.5);
    } else {
      g.moveTo(hx - 4.2 + fx * 1.6, hy - 2.8);
      g.lineTo(hx - 1.7 + fx * 1.6, hy - 3.2);
      g.moveTo(hx + 1.7 + fx * 1.6, hy - 3.2);
      g.lineTo(hx + 4.2 + fx * 1.6, hy - 2.8);
    }
    g.stroke();
    // mouth
    g.strokeStyle = 'rgba(96,48,36,.72)';
    g.lineWidth = 1.15;
    g.beginPath();
    g.moveTo(hx + fx * 1.8 - 1.8, hy + 4.1);
    g.quadraticCurveTo(hx + fx * 1.8, hy + 4.8, hx + fx * 1.8 + 1.8, hy + 4.1);
    g.stroke();
  };

  switch (look.headgear) {
    case 'straw': {
      // hair behind
      fillEllipse(g, hx * 0.4, hy - 0.4, 8.9, 8.7, look.hair);
      drawFace(!back);
      if (!back) {
        // fringe
        g.beginPath();
        g.ellipse(hx, hy - 4.8, 7.9, 4.2, 0, Math.PI, Math.PI * 2);
        g.fillStyle = look.hair;
        g.fill();
      }
      // hat brim & crown
      fillEllipse(g, hx * 0.6, hy - 4.6, 13.6, 4.3, linGrad(g, -13, 0, 13, 0, [[0, '#b98c45'], [0.5, '#e0bb69'], [1, '#a87c3d']]), 'rgba(70,48,20,.62)', 0.9);
      g.beginPath();
      g.ellipse(hx * 0.6, hy - 5.4, 8.1, 7.2, 0, Math.PI, Math.PI * 2);
      g.closePath();
      g.fillStyle = linGrad(g, -8, hy - 12, 8, hy - 4, [[0, '#f0d185'], [0.55, '#d5ac5b'], [1, '#a67c3b']]);
      g.fill();
      g.strokeStyle = 'rgba(70,48,20,.6)';
      g.lineWidth = 0.9;
      g.stroke();
      // team band
      g.strokeStyle = team.primary;
      g.lineWidth = 2.1;
      g.beginPath();
      g.ellipse(hx * 0.6, hy - 5.8, 8.0, 2.3, 0, 0.05, Math.PI - 0.05);
      g.stroke();
      g.strokeStyle = rgba(team.accent, 0.75);
      g.lineWidth = 0.9;
      g.beginPath();
      g.ellipse(hx * 0.6, hy - 5.8, 8.0, 3.0, 0, 0.1, Math.PI - 0.1);
      g.stroke();
      break;
    }
    case 'hood': {
      const hood = look.hoodColor ?? '#46603b';
      // back cloth
      fillEllipse(g, hx * 0.45, hy - 0.5, 10.6, 10.8, radGrad(g, hx - 3, hy - 5, 1, 14, [[0, shade(hood, 0.18)], [0.55, hood], [1, shade(hood, -0.32)]]), 'rgba(20,22,14,.6)', 1.1);
      if (!back) {
        // shadowed opening
        fillEllipse(g, hx + fx * 1.2, hy + 0.3, 7.4, 8.2, shade(hood, -0.42));
        drawFace(true);
        // fringe
        g.fillStyle = look.hair;
        g.beginPath();
        g.ellipse(hx + fx * 1.5, hy - 5.3, 6.0, 2.8, 0, Math.PI, Math.PI * 2);
        g.fill();
        // hood rim trim (team)
        g.strokeStyle = team.primary;
        g.lineWidth = 2.6;
        g.beginPath();
        g.ellipse(hx + fx * 1.2, hy + 0.1, 8.0, 8.8, 0, Math.PI * 0.7, Math.PI * 2.32);
        g.stroke();
        g.strokeStyle = rgba(team.accent, 0.7);
        g.lineWidth = 0.9;
        g.beginPath();
        g.ellipse(hx + fx * 1.2, hy + 0.1, 8.9, 9.7, 0, Math.PI * 0.76, Math.PI * 2.26);
        g.stroke();
        // hood highlight & top peak
        g.beginPath();
        g.ellipse(hx - 2.4, hy - 7.6, 4.4, 2.0, -0.5, 0, Math.PI * 2);
        g.fillStyle = rgba(shade(hood, 0.34), 0.6);
        g.fill();
        poly(g, [{ x: hx - 1.5, y: hy - 10.2 }, { x: hx + 2.4, y: hy - 14.5 }, { x: hx + 3.8, y: hy - 9.6 }], shade(hood, -0.1), rgba(hood, 0.9), 0.8);
      } else {
        // back folds
        g.strokeStyle = rgba(shade(hood, -0.4), 0.6);
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(hx - 2, hy - 9);
        g.quadraticCurveTo(hx + fx * 2, hy - 1, hx - 1 + fx * 2, hy + 8);
        g.stroke();
        g.fillStyle = rgba(team.primary, 0.9);
        g.beginPath();
        g.ellipse(hx * 0.4, hy + 3.0, 9.2, 2.0, 0, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'kettle': {
      // chainmail coif
      fillEllipse(g, hx * 0.4, hy + 0.4, 9.5, 9.0, radGrad(g, hx - 3, hy - 4, 1, 12, [[0, '#8b929b'], [0.6, '#636972'], [1, '#3e434b']]), 'rgba(22,24,28,.7)', 1.0);
      g.fillStyle = 'rgba(30,34,40,.45)';
      for (let i = 0; i < 9; i++) {
        const a = i * 2.1;
        g.beginPath();
        g.arc(hx * 0.4 + Math.cos(a) * 6.4, hy + 0.4 + Math.sin(a) * 6.0, 0.65, 0, Math.PI * 2);
        g.fill();
      }
      drawFace(!back);
      if (!back) {
        g.fillStyle = look.hair;
        g.beginPath();
        g.ellipse(hx + fx, hy - 5.4, 6.0, 2.2, 0, Math.PI, Math.PI * 2);
        g.fill();
      }
      // kettle dome
      const cx = hx * 0.7;
      g.beginPath();
      g.ellipse(cx, hy - 2.4, 9.8, 7.8, 0, Math.PI, Math.PI * 2);
      g.closePath();
      g.fillStyle = linGrad(g, -10, hy - 11, 10, hy - 2, [[0, '#f2f6f9'], [0.4, '#b6c0ca'], [0.78, '#7c8895'], [1, '#5b6672']]);
      g.fill();
      g.strokeStyle = 'rgba(26,32,38,.7)';
      g.lineWidth = 1.0;
      g.stroke();
      // brim
      fillEllipse(g, cx, hy - 2.6, 12.8, 3.3, linGrad(g, -12, 0, 12, 0, [[0, '#dce4eb'], [0.45, '#9ea9b5'], [1, '#6c7784']]), 'rgba(26,32,38,.72)', 1.0);
      // ridge & rivets
      g.beginPath();
      g.ellipse(cx - 2.6, hy - 6.4, 4.4, 1.7, -0.35, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.fill();
      fillCircle(g, cx - 8, hy - 2.8, 0.8, '#f3e2a9');
      fillCircle(g, cx + 8, hy - 2.8, 0.8, '#f3e2a9');
      break;
    }
    case 'cap': {
      fillEllipse(g, hx * 0.4, hy - 0.4, 8.8, 8.6, look.hair);
      drawFace(!back);
      if (!back) {
        g.fillStyle = look.hair;
        g.beginPath();
        g.ellipse(hx + fx, hy - 4.6, 6.8, 2.8, 0, Math.PI, Math.PI * 2);
        g.fill();
      }
      const cx = hx * 0.6;
      // dome
      g.beginPath();
      g.ellipse(cx, hy - 3.6, 8.8, 6.6, 0, Math.PI, Math.PI * 2);
      g.closePath();
      g.fillStyle = linGrad(g, -9, hy - 11, 9, hy - 3, [[0, '#eef3f7'], [0.42, '#b2bcc7'], [0.8, '#7b8794'], [1, '#596470']]);
      g.fill();
      g.strokeStyle = 'rgba(26,32,38,.72)';
      g.lineWidth = 1.0;
      g.stroke();
      // brim band
      fillRR(g, cx - 9.4, hy - 4.6, 18.8, 3.0, 1.5, linGrad(g, -9, 0, 9, 0, [[0, '#c6d0da'], [0.6, '#8f9aa7'], [1, '#6a7582']]), 'rgba(26,32,38,.7)', 0.8);
      // nasal guard
      if (!back) {
        fillRR(g, cx + fx * 4.6 - 1.1, hy - 3.4, 2.2, 7.6, 1.0, linGrad(g, -1, 0, 1, 0, [[0, '#d9e1e8'], [1, '#7f8b98']]), 'rgba(26,32,38,.65)', 0.7);
      }
      // team circlet
      g.strokeStyle = rgba(team.accent, 0.92);
      g.lineWidth = 1.3;
      g.beginPath();
      g.ellipse(cx, hy - 4.6, 8.9, 2.3, 0, 0.05, Math.PI - 0.05);
      g.stroke();
      g.beginPath();
      g.ellipse(cx - 2.4, hy - 7.2, 4.0, 1.5, -0.3, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.fill();
      break;
    }
    case 'helm': {
      // bucket great helm
      const gr = linGrad(g, hx - 9, hy - 9, hx + 9, hy + 8, [[0, '#f4f7fa'], [0.34, '#b9c3cd'], [0.7, '#7f8b98'], [1, '#586370']]);
      fillRR(g, hx - 8.4, hy - 9.4, 16.8, 17.6, 5.2, gr, 'rgba(24,30,36,.78)', 1.15);
      // top highlight
      fillEllipse(g, hx - 2.6, hy - 6.4, 4.2, 1.8, 'rgba(255,255,255,.48)', undefined, 0, -0.3);
      if (!back) {
        // visor slit
        const vx = hx + fx * 2.2;
        fillRR(g, vx - 5.8, hy - 2.2, 11.6, 2.3, 1.1, '#1a1c20');
        fillCircle(g, vx - 2.6, hy - 1.1, 0.65, 'rgba(255,240,190,.75)');
        fillCircle(g, vx + 2.6, hy - 1.1, 0.65, 'rgba(255,240,190,.75)');
        // nasal ridge
        seg(g, hx, hy - 9, hx, hy - 2.3, 'rgba(255,255,255,.42)', 1.4);
        // breath holes
        g.fillStyle = 'rgba(22,26,32,.8)';
        for (const [ox, oy] of [
          [-4, 3.6],
          [4, 3.6],
          [-2, 5.6],
          [2, 5.6],
        ]) {
          g.beginPath();
          g.arc(hx + ox + fx * 2, hy + oy, 0.9, 0, Math.PI * 2);
          g.fill();
        }
      } else {
        seg(g, hx, hy - 8.5, hx, hy + 7, 'rgba(80,90,102,.5)', 1.4);
      }
      // gold crown band
      seg(g, hx - 8, hy - 6.8, hx + 8, hy - 6.8, team.accent, 1.8, 'butt');
      fillCircle(g, hx, hy - 6.8, 1.6, team.accent);
      // plume
      const sw = -side;
      g.beginPath();
      g.moveTo(hx - 0.5, hy - 9.2);
      g.quadraticCurveTo(hx + sw * 5 + fx * 3, hy - 19, hx + sw * 12 + fx * 4, hy - 14.5);
      g.quadraticCurveTo(hx + sw * 8 + fx * 2, hy - 10.8, hx + sw * 2, hy - 8.2);
      g.closePath();
      g.fillStyle = linGrad(g, hx - 8, hy - 18, hx + 8, hy - 9, [[0, team.light], [0.55, team.primary], [1, team.dark]]);
      g.fill();
      g.strokeStyle = rgba(team.dark, 0.7);
      g.lineWidth = 0.8;
      g.stroke();
      g.strokeStyle = rgba(team.light, 0.75);
      g.lineWidth = 1.0;
      g.beginPath();
      g.moveTo(hx + sw * 1, hy - 11.5);
      g.quadraticCurveTo(hx + sw * 6, hy - 15.5, hx + sw * 9.5, hy - 14.3);
      g.stroke();
      break;
    }
  }
  void team;
}

/** Draws a foot-soldier / villager around local origin (feet). */
export function drawHuman(g: CanvasRenderingContext2D, look: HumanLook, fx: number, fy: number, frame: number, opts: DrawOpts = {}): void {
  const side = fx >= 0 ? 1 : -1;
  const off = -side;
  const back = fy < -0.42;
  const profile = Math.abs(fx) > 0.82;
  const moving = frame === 1;
  const action = frame >= 2;
  const pose = frame === 2 ? 1 : frame === 3 ? 2 : 0;
  const raising = pose === 1;
  const striking = pose === 2;
  const team = look.team;

  // Body bobs slightly on the off-frame.
  g.save();
  if (moving) g.translate(0, -1.15);

  // ---- legs ----
  if (!opts.noLegs) {
    const stance = 1 - Math.abs(fx) * 0.28 + (raising ? 0.1 : striking ? 0.2 : 0);
    const l1x = -4.9 * stance + (moving ? -fx * 2.2 : 0);
    const l2x = 4.9 * stance + (moving ? fx * 2.2 : 0);
    const l1lift = moving ? 2.0 : 0;
    // back leg first
    for (const [lx, lift, order] of [
      [l1x, l1lift, 0],
      [l2x, 0, 1],
    ] as [number, number, number][]) {
      const topY = -20;
      const botY = -7.5 - lift;
      fillRR(
        g,
        lx - 3.4,
        topY,
        6.8,
        botY - topY + 2.5,
        2.8,
        linGrad(g, lx - 3.4, 0, lx + 3.4, 0, [
          [0, shade(look.pants, -0.22)],
          [0.55, look.pants],
          [1, shade(look.pants, 0.12)],
        ]),
        'rgba(24,16,11,.5)',
        0.8,
      );
      drawBoot(g, lx + (order === 1 ? side * 1.0 : side * 0.4), -7.2 - lift, side);
    }
  }

  // Upper body leans back on windup and presses into the blow on the strike; feet stay planted.
  let leanX = 0;
  let leanY = 0;
  if (raising) {
    leanX = -fx * 1.4 - side * 0.7;
    leanY = -1.3 - Math.max(0, fy) * 0.9 - Math.max(0, -fy) * 0.4;
  } else if (striking) {
    leanX = fx * 2.1 + side * 0.6;
    leanY = 1.0 + fy * 1.5;
  }
  g.save();
  g.translate(leanX, leanY);

  // ---- off-hand arm (behind torso) ----
  const offHandX = off * 13.4 + fx * 2.4 + (raising ? -fx * 2.0 + off * 1.8 : striking ? fx * 4.5 : 0);
  const offHandY = -25.6 + fy * 1.3 + (moving ? 1.0 : 0) + (raising ? -5.0 : striking ? 1.5 : 0);
  seg(g, off * 9.6, -36.2, offHandX, offHandY, shade(look.tunic, -0.2), 6.2);
  fillCircle(g, offHandX, offHandY, 2.9, look.skin, 'rgba(60,36,20,.3)', 0.6);

  // ---- torso ----
  const tg = linGrad(g, -10, 0, 10, 0, [
    [0, shade(look.tunic, -0.28)],
    [0.42, look.tunic],
    [0.74, shade(look.tunic, 0.16)],
    [1, shade(look.tunic, -0.18)],
  ]);
  g.beginPath();
  g.moveTo(-9.8, -38.2);
  g.quadraticCurveTo(0, -41.4, 9.8, -38.2);
  g.lineTo(8.4, -20.4);
  g.quadraticCurveTo(0, -18.2, -8.4, -20.4);
  g.closePath();
  g.fillStyle = tg;
  g.fill();
  g.strokeStyle = 'rgba(22,15,11,.58)';
  g.lineWidth = 1.1;
  g.stroke();

  // tunic skirt
  g.beginPath();
  g.moveTo(-8.4, -22.4);
  g.lineTo(8.4, -22.4);
  g.lineTo(9.4, -16.2);
  g.quadraticCurveTo(0, -13.6, -9.4, -16.2);
  g.closePath();
  g.fillStyle = linGrad(g, -9, 0, 9, 0, [
    [0, shade(look.tunic, -0.32)],
    [0.5, shade(look.tunic, -0.08)],
    [1, shade(look.tunic, -0.24)],
  ]);
  g.fill();
  g.strokeStyle = 'rgba(22,15,11,.5)';
  g.lineWidth = 1.0;
  g.stroke();
  // hem trim
  g.strokeStyle = rgba(team.accent, 0.75);
  g.lineWidth = 1.15;
  g.beginPath();
  g.moveTo(-8.8, -17.0);
  g.quadraticCurveTo(0, -14.6, 8.8, -17.0);
  g.stroke();

  // belt
  const beltGrad = linGrad(g, -9, -24, 9, -20, [[0, '#3f2b1b'], [0.5, '#5d4128'], [1, '#3b2819']]);
  fillRR(g, -8.8, -24.4, 17.6, 4.0, 1.4, beltGrad, 'rgba(20,13,9,.55)', 0.7);
  fillRR(g, -2.1 + fx * 1.1, -24.2, 4.2, 3.6, 1.0, linGrad(g, -2, -24, 2, -21, [[0, '#ffe6a3'], [0.5, '#dcb25a'], [1, '#997430']]), 'rgba(60,40,10,.65)', 0.6);

  // shoulders & chest detailing
  if (look.weapon === 'sword') {
    // chainmail shoulder caps
    fillEllipse(g, -8.6, -37.2, 4.8, 3.6, linGrad(g, -12, -40, -5, -34, [[0, '#b9c3cd'], [1, '#6a7480']]), 'rgba(28,32,38,.5)', 0.7);
    fillEllipse(g, 8.6, -37.2, 4.8, 3.6, linGrad(g, 5, -40, 12, -34, [[0, '#aab4be'], [1, '#5d6772']]), 'rgba(28,32,38,.5)', 0.7);
  }
  if (look.weapon === 'hoe') {
    // simple collar lacing
    g.strokeStyle = 'rgba(250,236,200,.6)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-3.4, -38.2);
    g.lineTo(0, -30.8);
    g.lineTo(3.4, -38.2);
    g.stroke();
  } else if (look.weapon !== 'bow') {
    // heraldic diamond on chest
    const ex = fx * 1.4;
    const ey = -31.2;
    poly(g, [{ x: ex, y: ey - 4.4 }, { x: ex + 3.4, y: ey }, { x: ex, y: ey + 4.4 }, { x: ex - 3.4, y: ey }], team.accent, 'rgba(78,52,16,.55)', 0.7);
    fillCircle(g, ex, ey, 1.1, shade(team.primary, -0.1));
  } else {
    // archer leather chest strap
    seg(g, -7, -37.5, 7, -25.5, '#3f2c1b', 2.2, 'butt');
    fillRR(g, -2.0, -32.4, 4.2, 3.6, 1.0, linGrad(g, -2, -32, 2, -29, [[0, '#ffe6a3'], [1, '#b18a41']]), 'rgba(60,40,10,.6)', 0.6);
  }

  // ---- shield on off-hand ----
  if (look.shield) {
    const sx = off * 12.2 + fx * 2.2 + (raising ? off * 1.8 : striking ? off * 0.4 + fx * 2.2 : 0);
    const sy = -29.2 + fy * 1.2 + (moving ? 0.4 : 0) + (raising ? -3.2 : striking ? 1.0 : 0);
    drawShield(g, look.shield, sx, sy, team, profile ? 0.86 : 1.0);
  }

  // ---- quiver on back ----
  if (look.quiver) {
    g.save();
    const qx = back ? -side * 4.6 : off * 7.8;
    g.translate(qx, -35 + (back ? 0 : 1));
    g.rotate(off * 0.28);
    fillRR(g, -2.8, -10.5, 5.6, 18.5, 2.3, linGrad(g, -3, 0, 3, 0, [[0, '#4b3220'], [0.6, '#7a5632'], [1, '#4d3420']]), 'rgba(24,16,10,.6)', 0.8);
    seg(g, -2.6, -4.6, 2.6, -4.6, '#d8b25a', 1.4, 'butt');
    for (let i = -1; i <= 1; i++) {
      seg(g, i * 1.6, -10.2, i * 2.0, -15.4, '#e9dfc8', 1.2, 'round');
      poly(g, [{ x: i * 2.0, y: -15.8 }, { x: i * 2.0 - 2.2, y: -13.4 }, { x: i * 2.0 + 0.2, y: -12.6 }], i === 0 ? team.accent : team.light);
    }
    g.restore();
  }

  // ---- head ----
  drawHead(g, look, fx, fy, profile, back);

  // ---- weapon arm ----
  const wSh = { x: side * 9.8, y: -36.2 };
  let handX = side * 13.8 + fx * 2.2;
  let handY = -27.4 + fy * 1.0 + (moving ? -0.6 : 0);
  let armX = handX;
  let armY = handY;
  if (look.weapon === 'hoe') {
    if (raising) {
      handX = side * 14.6 + fx * 2.0;
      handY = -37.4 + fy * 1.0;
    } else if (striking) {
      handX = side * 12.6 + fx * 7.4;
      handY = -26.6 + fy * 3.0;
    }
    armX = handX;
    armY = handY;
  } else if (look.weapon === 'sword') {
    if (raising) {
      handX = side * 13.8 + fx * 1.2;
      handY = -38.2 + fy * 0.8;
    } else if (striking) {
      handX = side * 13.2 + fx * 6.5;
      handY = -32.2 + fy * 2.6;
    }
    armX = handX;
    armY = handY;
  } else if (look.weapon === 'bow') {
    if (raising) {
      armX = side * 12.6 + fx * 4.6;
      armY = -32.8 + fy * 1.4;
    } else if (striking) {
      armX = side * 12.8 + fx * 5.2;
      armY = -31.8 + fy * 1.4;
    } else {
      armX = side * 12.4 + fx * 4.0;
      armY = -30.6 + fy * 1.4;
    }
    handX = armX;
    handY = armY;
  } else if (look.weapon === 'spear') {
    if (raising) {
      armX = side * 13.4 + fx * 1.0;
      armY = -31.2 + fy * 0.6;
    } else if (striking) {
      armX = side * 13.0 + fx * 4.6;
      armY = -29.2 + fy * 2.0;
    } else {
      armX = side * 13.0 + fx * 2.6;
      armY = -28.2;
    }
    handX = armX;
    handY = armY;
  }
  seg(g, wSh.x, wSh.y, armX, armY, shade(look.tunic, -0.08), 6.3);
  // gauntlet / bracer
  if (look.weapon === 'sword') {
    seg(g, armX - (armX - wSh.x) * 0.18, armY - (armY - wSh.y) * 0.18, armX - side * 0.8, armY + 0.6, '#8b96a3', 4.6);
  }

  // ---- weapon ----
  if (look.weapon === 'sword') drawSword(g, handX, handY, fx, fy, side, pose);
  else if (look.weapon === 'spear') drawSpear(g, handX, handY, fx, fy, side, pose, team, 46);
  else if (look.weapon === 'bow') drawBow(g, handX, handY, fx, fy, side, pose, team);
  else drawHoe(g, handX, handY, fx, fy, side, pose);

  // hand over grip
  fillCircle(g, handX, handY, 2.9, look.skin, 'rgba(60,36,20,.34)', 0.6);

  // sword slash trail on the strike pose
  if (striking && look.weapon === 'sword') {
    const [dx, dy] = norm(fx * 0.7 + side * 0.3, fy * 0.7 - 0.45);
    const a = Math.atan2(dy, dx);
    g.strokeStyle = 'rgba(255,250,230,.55)';
    g.lineWidth = 2.0;
    g.beginPath();
    g.arc(handX, handY, 27, a - 0.85, a - 0.18);
    g.stroke();
    g.strokeStyle = 'rgba(255,250,230,.25)';
    g.lineWidth = 4.4;
    g.beginPath();
    g.arc(handX, handY, 25, a - 0.72, a - 0.32);
    g.stroke();
  }

  g.restore();
  g.restore();
}

function drawHorseLeg(g: CanvasRenderingContext2D, hipX: number, hipY: number, footX: number, footY: number, color: string, armored: boolean, near = false): void {
  const kneeX = (hipX + footX) / 2 + (near ? 0.9 : -0.5);
  const kneeY = (hipY + footY) / 2 + 0.5;
  seg(g, hipX, hipY, kneeX, kneeY, shade(color, -0.06), 5.4, 'round');
  seg(g, kneeX, kneeY, footX, footY - 1.5, shade(color, -0.16), 4.1, 'round');
  fillEllipse(g, footX, footY, 3.4, 2.4, linGrad(g, footX - 3, footY - 2, footX + 3, footY + 2, [[0, '#433427'], [1, '#211813']]), 'rgba(12,8,6,.65)', 0.7);
  if (armored) {
    seg(g, kneeX, kneeY - 1, footX, footY - 3.0, '#9ea9b4', 2.7, 'round');
    seg(g, kneeX - 0.7, kneeY - 1.4, footX - 0.7, footY - 3.4, '#e8eef3', 0.8, 'round');
  }
}

function drawMounted(g: CanvasRenderingContext2D, look: HumanLook, team: TeamStyle, fx: number, fy: number, frame: number, heavy: boolean): void {
  const side = fx >= 0 ? 1 : -1;
  const sideView = Math.abs(fx) >= 0.45;
  const back = fy < -0.45;
  const coat = heavy ? '#5b544f' : '#85522f';
  const coatD = heavy ? '#332e2b' : '#4c2c18';
  const coatL = heavy ? '#857a70' : '#b57745';
  const mane = heavy ? '#2b2725' : '#3b2312';
  const moving = frame === 1;
  const action = frame >= 2;
  const raising = frame === 2;
  const striking = frame === 3;
  const bob = moving ? -1.1 : raising ? -2.8 : striking ? -0.8 : 0;

  groundShadow(g, 0, 2, 27, 9, 0.34);
  g.save();
  g.translate(0, bob);

  if (sideView) {
    // tail
    g.beginPath();
    g.moveTo(-side * 15, -38);
    g.quadraticCurveTo(-side * 28, -35 - (moving ? 3 : 0), -side * 26, -12 + (moving ? 4 : 0));
    g.strokeStyle = mane;
    g.lineWidth = 5.4;
    g.stroke();
    g.strokeStyle = shade(mane, 0.24);
    g.lineWidth = 1.6;
    g.stroke();

    // far legs
    drawHorseLeg(g, -side * 13, -28, -side * 13 - (moving ? side * 3.6 : 0) - (striking ? side * 2 : raising ? side * 1.8 : 0), moving ? -1.5 : raising ? -2.2 : 0, shade(coat, -0.24), heavy);
    drawHorseLeg(g, side * 12, -28, side * 12 + (moving ? side * 3.4 : 0) + (striking ? side * 4 : raising ? side * 1.2 : 0), moving ? -1.5 : raising ? -2.2 : 0, shade(coat, -0.24), heavy);

    // barrel
    g.beginPath();
    g.ellipse(-side * 0.5, -35, 20, 12.6, side * 0.04, 0, Math.PI * 2);
    g.fillStyle = linGrad(g, -18, -47, 16, -22, [
      [0, coatL],
      [0.42, coat],
      [1, coatD],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(22,15,11,.58)';
    g.lineWidth = 1.2;
    g.stroke();

    if (heavy) {
      // caparison with scalloped hem
      g.beginPath();
      g.moveTo(-side * 19.5, -36.5);
      g.quadraticCurveTo(0, -47, side * 19, -38.5);
      g.lineTo(side * 17, -24);
      g.lineTo(side * 11.5, -27);
      g.lineTo(side * 6.5, -21.5);
      g.lineTo(side * 0.5, -26);
      g.lineTo(-side * 6, -20.5);
      g.lineTo(-side * 12, -25.5);
      g.lineTo(-side * 18.5, -22);
      g.closePath();
      g.fillStyle = linGrad(g, -18, -44, 18, -22, [
        [0, shade(team.primary, -0.26)],
        [0.46, team.primary],
        [1, shade(team.primary, 0.1)],
      ]);
      g.fill();
      g.strokeStyle = rgba(team.accent, 0.92);
      g.lineWidth = 1.5;
      g.stroke();
      // emblem
      const ex = side * 1.2;
      const ey = -32.5;
      poly(g, [{ x: ex, y: ey - 5.4 }, { x: ex + 4, y: ey }, { x: ex, y: ey + 5.4 }, { x: ex - 4, y: ey }], team.accent, 'rgba(82,54,14,.6)', 0.7);
      fillCircle(g, ex, ey, 1.3, team.primary);
    } else {
      // saddle blanket
      g.beginPath();
      g.moveTo(-7.5, -43);
      g.lineTo(8, -43);
      g.lineTo(9.2, -30);
      g.lineTo(3, -27);
      g.lineTo(-2, -29.5);
      g.lineTo(-8.2, -28);
      g.closePath();
      g.fillStyle = linGrad(g, -8, -43, 8, -28, [
        [0, shade(team.primary, -0.16)],
        [0.55, team.primary],
        [1, shade(team.primary, 0.12)],
      ]);
      g.fill();
      g.strokeStyle = rgba(team.accent, 0.92);
      g.lineWidth = 1.35;
      g.stroke();
    }

    // neck & head
    const nx = side * 16.5;
    const ny = -43.5;
    g.beginPath();
    g.moveTo(nx - side * 6, ny + 4);
    g.quadraticCurveTo(nx + side * 3, ny - 10, nx + side * 5.2, ny - 16.5);
    g.lineTo(nx + side * 10.4, ny - 11.6);
    g.quadraticCurveTo(nx + side * 7.2, ny - 3, nx + side * 5.2, ny + 7);
    g.closePath();
    g.fillStyle = linGrad(g, nx - 6, ny - 16, nx + 8, ny + 6, [
      [0, coatL],
      [0.5, coat],
      [1, coatD],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(22,15,11,.58)';
    g.lineWidth = 1.2;
    g.stroke();
    // mane
    g.beginPath();
    g.moveTo(nx - side * 4.4, ny + 1.4);
    g.quadraticCurveTo(nx + side * 2.4, ny - 8.4, nx + side * 4.9, ny - 16.6);
    g.strokeStyle = mane;
    g.lineWidth = 3.8;
    g.stroke();
    if (heavy) {
      // neck barding
      g.beginPath();
      g.moveTo(nx - side * 0.6, ny - 0.4);
      g.lineTo(nx + side * 5.4, ny - 14.6);
      g.lineTo(nx + side * 9.4, ny - 10.2);
      g.lineTo(nx + side * 2.8, ny + 2.4);
      g.closePath();
      g.fillStyle = team.primary;
      g.fill();
      g.strokeStyle = rgba(team.accent, 0.92);
      g.lineWidth = 1.25;
      g.stroke();
    }
    // head
    g.save();
    g.translate(nx + side * 6.6, ny - 11.2);
    g.rotate(side * 0.36 + (striking ? -side * 0.22 : raising ? side * 0.16 : 0));
    fillEllipse(g, side * 5, 0, 8.2, 5.4, linGrad(g, -3, -5, 9, 5, [[0, coatL], [0.5, coat], [1, coatD]]), 'rgba(22,15,11,.58)', 1.1);
    // ear
    poly(g, [{ x: -1.4, y: -4.1 }, { x: 1.7, y: -4.1 }, { x: 0.4, y: -10.2 }], coat, 'rgba(22,15,11,.55)', 0.9);
    if (heavy) {
      fillEllipse(g, side * 5, -0.3, 6.7, 4.2, linGrad(g, -2, -4, 9, 4, [[0, '#eef3f7'], [0.5, '#b2bcc7'], [1, '#6d7986']]), 'rgba(28,34,42,.68)', 1.0);
      fillCircle(g, side * 8.4, -0.6, 1.7, '#ddb55b', 'rgba(70,46,12,.6)', 0.5);
    }
    fillCircle(g, side * 4.4, -1.5, 1.3, '#fff6dd');
    fillCircle(g, side * 4.4 + side * 0.35, -1.5, 0.85, '#1b120d');
    fillCircle(g, side * 11.6, 0.7, 1.05, 'rgba(20,12,8,.65)');
    // bridle
    seg(g, side * 2.8, -3.9, side * 2.1, 4.0, '#3c2819', 1.4);
    seg(g, side * 8.4, -2.2, side * 8.8, 3.3, '#3c2819', 1.1);
    g.restore();

    // near legs
    drawHorseLeg(g, -side * 8.8, -28, -side * 8.8 - (moving ? side * 3.6 : 0) + (striking ? -side * 3 : raising ? -side * 2.2 : 0), moving ? -1.6 : raising ? -2.4 : 0, coat, heavy, true);
    drawHorseLeg(g, side * 8.2, -28, side * 8.2 + (moving ? side * 3.6 : 0) + (striking ? -side * 4.6 : raising ? -side * 1.4 : 0), moving ? -1.6 : raising ? -2.4 : 0, coat, heavy, true);
  } else {
    // front / back view
    if (back) {
      g.beginPath();
      g.moveTo(0, -35);
      g.quadraticCurveTo(side * 3, -18, side * (moving ? 4 : 1), -8);
      g.strokeStyle = mane;
      g.lineWidth = 5.2;
      g.stroke();
    }
    // far legs
    drawHorseLeg(g, -12.2, -28, -12.2, 0, shade(coat, -0.15), heavy);
    drawHorseLeg(g, 12.2, -28, 12.2, 0, shade(coat, -0.15), heavy);
    // barrel
    fillEllipse(g, 0, -34, 12.4, 14.4, linGrad(g, -12, -45, 12, -22, [[0, coatL], [0.46, coat], [1, coatD]]), 'rgba(22,15,11,.58)', 1.2);
    if (heavy) {
      g.beginPath();
      g.moveTo(-12.6, -40.5);
      g.quadraticCurveTo(0, -47, 12.6, -40.5);
      g.lineTo(11.2, -20.5);
      g.lineTo(6, -23);
      g.lineTo(0, -18.2);
      g.lineTo(-6, -23);
      g.lineTo(-11.2, -20.5);
      g.closePath();
      g.fillStyle = linGrad(g, -12, -43, 12, -20, [[0, shade(team.primary, -0.22)], [0.5, team.primary], [1, shade(team.primary, 0.1)]]);
      g.fill();
      g.strokeStyle = rgba(team.accent, 0.92);
      g.lineWidth = 1.45;
      g.stroke();
      poly(g, [{ x: 0, y: -35 }, { x: 3.8, y: -30 }, { x: 0, y: -24.8 }, { x: -3.8, y: -30 }], team.accent, 'rgba(82,54,14,.6)', 0.65);
    } else {
      g.beginPath();
      g.moveTo(-8.3, -43.5);
      g.lineTo(8.3, -43.5);
      g.lineTo(9, -29);
      g.lineTo(0, -25.6);
      g.lineTo(-9, -29);
      g.closePath();
      g.fillStyle = linGrad(g, -8, -43, 8, -26, [[0, shade(team.primary, -0.14)], [1, shade(team.primary, 0.12)]]);
      g.fill();
      g.strokeStyle = rgba(team.accent, 0.92);
      g.lineWidth = 1.35;
      g.stroke();
    }
    if (back) {
      // ears & top of head peeking behind rider
      poly(g, [{ x: -4.6, y: -62 }, { x: -2.4, y: -71 }, { x: 0.4, y: -63 }], coat, 'rgba(22,15,11,.5)', 0.9);
      poly(g, [{ x: 4.6, y: -62 }, { x: 2.4, y: -71 }, { x: -0.4, y: -63 }], coat, 'rgba(22,15,11,.5)', 0.9);
    } else {
      // facing viewer
      fillRR(g, -5.4, -62.5, 10.8, 25, 5.2, linGrad(g, -5, -60, 5, -36, [[0, coatL], [0.5, coat], [1, coatD]]), 'rgba(22,15,11,.55)', 1.1);
      fillEllipse(g, 0, -58.5, 7.8, 9.6, linGrad(g, -7, -68, 7, -50, [[0, coatL], [0.5, coat], [1, coatD]]), 'rgba(22,15,11,.58)', 1.2);
      poly(g, [{ x: -6.2, y: -64 }, { x: -4.4, y: -73.5 }, { x: -1.5, y: -65 }], coat, 'rgba(22,15,11,.55)', 0.9);
      poly(g, [{ x: 6.2, y: -64 }, { x: 4.4, y: -73.5 }, { x: 1.5, y: -65 }], coat, 'rgba(22,15,11,.55)', 0.9);
      poly(g, [{ x: -2.7, y: -66.5 }, { x: 0, y: -61.2 }, { x: 2.7, y: -66.5 }, { x: 0, y: -69.5 }], mane);
      if (heavy) {
        fillEllipse(g, 0, -56.5, 6.5, 7.8, linGrad(g, -6, -64, 6, -50, [[0, '#eef3f7'], [0.45, '#b3bdc8'], [1, '#6d7986']]), 'rgba(28,34,42,.68)', 1.1);
        poly(g, [{ x: 0, y: -64 }, { x: 2.6, y: -58 }, { x: 0, y: -52 }, { x: -2.6, y: -58 }], '#ddb55b', 'rgba(82,54,14,.6)', 0.65);
        fillCircle(g, 0, -64.8, 1.8, team.accent, 'rgba(82,54,14,.6)', 0.5);
      }
      fillCircle(g, -3.2, -60, 1.35, '#f7edd6');
      fillCircle(g, 3.2, -60, 1.35, '#f7edd6');
      fillCircle(g, -3.0, -60, 0.88, '#1b120d');
      fillCircle(g, 3.0, -60, 0.88, '#1b120d');
      fillEllipse(g, -2.2, -53.5, 1.25, 0.95, 'rgba(20,12,8,.68)');
      fillEllipse(g, 2.2, -53.5, 1.25, 0.95, 'rgba(20,12,8,.68)');
      // team blaze on forehead
      if (!heavy) {
        poly(g, [{ x: 0, y: -66 }, { x: 2.2, y: -60.5 }, { x: 0, y: -59 }, { x: -2.2, y: -60.5 }], team.primary, rgba(team.dark, 0.7), 0.6);
      }
    }
    drawHorseLeg(g, -5.6, -28, -5.6 - (moving ? 1.5 : 0), moving ? -1.3 : 0, coat, heavy, true);
    drawHorseLeg(g, 5.6, -28, 5.6 + (moving ? 1.5 : 0), moving ? -1.3 : 0, coat, heavy, true);
  }

  // ---- rider ----
  const ry = -38.4;
  if (sideView) {
    seg(g, side * 1.6, ry + 4, side * 7.4, ry + 14.5, look.pants, 6.1, 'round');
    fillRR(g, side * 7.2 - 3.2, ry + 12.2, 7.4, 8.4, 2.6, linGrad(g, 0, ry + 12, 0, ry + 20, [[0, '#5a402b'], [1, '#33241a']]), 'rgba(18,11,8,.65)', 0.8);
  } else {
    for (const s of [-1, 1]) {
      seg(g, s * 8.2, ry + 4.5, s * 9.8, ry + 15, look.pants, 5.7, 'round');
      fillRR(g, s * 9.8 - 3.4, ry + 13.4, 6.8, 8.0, 2.4, linGrad(g, 0, ry + 13, 0, ry + 21, [[0, '#5a402b'], [1, '#33241a']]), 'rgba(18,11,8,.65)', 0.8);
    }
  }
  g.save();
  g.translate(fx * 0.9, ry);
  g.scale(0.84, 0.84);
  drawHuman(g, look, fx, fy, frame, { noShadow: true, noLegs: true });
  g.restore();

  g.restore();
}

export function makeUnitLook(type: UnitType, teamIdx: 0 | 1): HumanLook {
  const team = TEAM_STYLES[teamIdx];
  switch (type) {
    case 'villager':
      return {
        tunic: team.primary,
        pants: '#6d5841',
        skin: '#e6b48c',
        hair: '#5d3a22',
        team,
        headgear: 'straw',
        weapon: 'hoe',
      };
    case 'swordsman':
      return {
        tunic: team.primary,
        pants: '#4c443e',
        skin: '#e2ad86',
        hair: '#4c3220',
        team,
        headgear: 'kettle',
        weapon: 'sword',
        shield: 'heater',
      };
    case 'spearman':
      return {
        tunic: team.primary,
        pants: '#5b4a39',
        skin: '#dba57d',
        hair: '#6a4425',
        team,
        headgear: 'cap',
        weapon: 'spear',
        shield: 'round',
      };
    case 'archer':
      return {
        tunic: '#6d6a46',
        pants: '#574839',
        skin: '#e5b18a',
        hair: '#7a502b',
        team,
        headgear: 'hood',
        weapon: 'bow',
        hoodColor: '#46613b',
        quiver: true,
      };
    case 'scout':
      return {
        tunic: team.primary,
        pants: '#5c4734',
        skin: '#dfa981',
        hair: '#5a3a22',
        team,
        headgear: 'cap',
        weapon: 'spear',
        shield: 'round',
      };
    case 'knight':
      return {
        tunic: team.primary,
        pants: '#4c4541',
        skin: '#e2ad86',
        hair: '#3d291c',
        team,
        headgear: 'helm',
        weapon: 'sword',
        shield: 'heater',
      };
  }
}

export const UNIT_FRAMES = 4;

export function makeUnitSprites(type: UnitType, teamIdx: 0 | 1): Sprite[] {
  const look = makeUnitLook(type, teamIdx);
  const mounted = type === 'scout' || type === 'knight';
  const heavy = type === 'knight';
  const out: Sprite[] = [];
  const w = mounted ? 108 : 80;
  const h = mounted ? 120 : 94;
  const ax = w / 2;
  const ay = mounted ? 104 : 80;
  for (let d = 0; d < 8; d++) {
    const ang = (d * Math.PI) / 4;
    const fx = Math.cos(ang);
    const fy = Math.sin(ang);
    for (let f = 0; f < UNIT_FRAMES; f++) {
      out.push(
        makeSprite(w, h, ax, ay, (g) => {
          if (!mounted) groundShadow(g, 0, 1.2, 15.5, 5.8, 0.33);
          if (mounted) drawMounted(g, look, look.team, fx, fy, f, heavy);
          else drawHuman(g, look, fx, fy, f);
        }),
      );
    }
  }
  return out;
}

/** Frames per direction: 0 idle, 1 walk, 2 windup/aim, 3 strike/release. */
export function unitSpriteIndex(dir: number, frame: number): number {
  return dir * UNIT_FRAMES + frame;
}
