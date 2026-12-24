import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * Christmas week, for the bigger children: short slapstick along the foot of a page, each with a set-up, a beat where nothing happens, and a pay-off.
 * The scooter trick, band practice, the tennis rally, the gingerbread siege, the pool relay.
 * Everything is drawn straight onto the canvas (no sprites), as a function of the act's age: it looks the same at 30 and at 60 frames a second.
 * One unit is one px at 1920 x 1080. A character's own 0, 0 is the ground between its feet, and it faces right.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
const act = <S>(a: Act<S>): Act<S> => a;

/* ---------------- timing ---------------- */
const { PI, sin, cos, abs, min, max, floor, exp, atan2, hypot, acos, sqrt } = Math, TAU = PI * 2;
const cl = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
const seg = (t: number, a: number, b: number): number => cl((t - a) / (b - a));
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
const io = (x: number): number => x * x * (3 - 2 * x);
const outE = (x: number): number => 1 - (1 - x) ** 3;
const inE = (x: number): number => x * x * x;
/** past the mark and back to it */
const over = (x: number): number => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
/** a dying wobble about 0 from a */
const ring = (t: number, a: number, f = 0.02, d = 0.004): number => (t < a ? 0 : exp(-(t - a) * d) * sin((t - a) * f));
/** up from a to b, stays, and down from c to d */
const hold = (t: number, a: number, b: number, c: number, d: number): number => io(seg(t, a, b)) * (1 - io(seg(t, c, d)));
/** 0, up to 1 in the middle, 0 again */
const hump = (u: number): number => sin(cl(u) * PI);
const blink = (t: number, seed = 0): number => { const m = (t + seed * 811) % (2700 + seed * 97); return m < 170 ? abs(m - 85) / 85 : 1; };
const dtOf = (s: Stage): number => cl(s.dt, 0.001, 0.05);

/* ---------------- drawing ---------------- */
const INK = '#2a1a12';
/** the act's floor: x from 0 at the left (or mirrored), y 0 at the foot of the screen and minus going up; `z` is the act's own size. Gives the width in units */
const ground = (s: Stage, flip = false, z = 1, up = 6): number => { const g = s.g; if (flip) { g.translate(s.w, 0); g.scale(-1, 1); } g.translate(0, s.h - up * s.k); g.scale(s.k * z, s.k * z); return s.w / (s.k * z); };
const toFloor = (s: Stage, x: number, y: number, flip = false, z = 1, up = 6): [number, number] => [(flip ? s.w - x : x) / (s.k * z), (y - (s.h - up * s.k)) / (s.k * z)];
const near = (x: number, y: number, cx: number, cy: number, r: number): boolean => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
const at = (g: G, x: number, y: number, r: number, f: () => void, sx = 1, sy = sx): void => { g.save(); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); f(); g.restore(); };
const ell = (g: G, x: number, y: number, rx: number, ry: number, rot = 0): void => { g.beginPath(); g.ellipse(x, y, max(0.01, rx), max(0.01, ry), rot, 0, TAU); };
/** fill the path and give it its dark outline */
const fs = (g: G, fill: string, lw = 2.6, line = INK): void => { g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = lw; g.stroke(); };
/** a limb: a thick round line with an outline, through a joint */
const limb = (g: G, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number, c: string, line = INK): void => {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = line; g.lineWidth = w + 5; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke();
};
const cap = (g: G, x0: number, y0: number, x1: number, y1: number, w: number, c: string, line = INK): void => limb(g, x0, y0, x1, y1, x1, y1, w, c, line);
const rr = (g: G, x: number, y: number, w: number, h: number, r: number): void => { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); };
/** an eye with a white and a pupil that looks (lx, ly from -1 to 1); a lash line when shut, a curve when happy */
const eye = (g: G, x: number, y: number, r: number, open = 1, lx = 0, ly = 0, happy = false): void => {
  if (open < 0.2 || happy) { g.strokeStyle = INK; g.lineWidth = max(2, r * 0.42); g.lineCap = 'round'; g.beginPath(); if (happy) g.arc(x, y + r * 0.5, r * 0.9, PI * 1.15, PI * 1.85); else g.arc(x, y - r * 0.4, r * 0.9, PI * 0.15, PI * 0.85); g.stroke(); return; }
  const ry = r * min(1.25, open), pr = r * 0.56, px = x + cl(lx, -1, 1) * (r - pr), py = y + cl(ly, -1, 1) * max(0, ry - pr * 0.9);
  ell(g, x, y, r, ry); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke();
  g.fillStyle = INK; ell(g, px, py, pr, min(pr, ry * 0.92)); g.fill(); g.fillStyle = '#fff'; ell(g, px + pr * 0.3, py - pr * 0.35, pr * 0.32, pr * 0.32); g.fill();
};
const smile = (g: G, x: number, y: number, w: number, o = 0, sad = 0): void => {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = max(1.8, w * 0.14); g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x, y + w * (0.42 - sad * 0.8), x + w / 2, y);
  if (o > 0.05) { g.quadraticCurveTo(x, y + w * (0.42 + o * 1.25), x - w / 2, y); g.fillStyle = '#7a1f2b'; g.fill(); } g.stroke();
};
const twinkle = (g: G, x: number, y: number, r: number): void => { g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); };
const starPath = (g: G, x: number, y: number, r: number, rot = 0, inner = 0.48): void => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - PI / 2 + (i * PI) / 5, l = i % 2 ? r * inner : r; g.lineTo(x + cos(a) * l, y + sin(a) * l); } g.closePath(); };
/** a note of music (z: its size; `two`: a pair on a beam) */
const note = (g: G, x: number, y: number, z: number, c: string, two: boolean): void => {
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const pass of [0, 1]) { g.fillStyle = g.strokeStyle = pass ? c : INK; const e = pass ? 0 : 1.6; g.lineWidth = (2.8 + e * 1.6) * z;
    g.beginPath(); g.ellipse(x, y, (5 + e) * z, (3.8 + e) * z, -0.4, 0, TAU); if (two) g.ellipse(x + 15 * z, y - 3 * z, (5 + e) * z, (3.8 + e) * z, -0.4, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(x + 4.4 * z, y - 1); g.lineTo(x + 4.4 * z, y - 19 * z); if (two) { g.lineTo(x + 19.4 * z, y - 22 * z); g.lineTo(x + 19.4 * z, y - 4 * z); } else g.quadraticCurveTo(x + 13 * z, y - 15 * z, x + 11 * z, y - 9 * z); g.stroke(); }
};
/** a soft shadow on the floor under something at height `up` */
const shade = (g: G, x: number, w: number, up = 0, a = 0.17): void => { const f = 1 / (1 + max(0, up) / 140); g.fillStyle = `rgba(40,30,60,${(a * f).toFixed(3)})`; g.beginPath(); g.ellipse(x, 1, w * (0.6 + 0.4 * f), 5 * f + 1.5, 0, 0, TAU); g.fill(); };

/* ---------------- dust, sparks, drops, paper, stars and notes: throwaway bits, in the act's own units ---------------- */
const PUFF = 0, SPARK = 1, DROP = 2, CONF = 3, STAR = 4, NOTE = 5;
interface Fx { k: number; x: number; y: number; vx: number; vy: number; a: number; life: number; r: number; c: string; rot: number; vr: number }
const GOLD = ['#ffc21a', '#ffdf6b', '#ff9f1a', '#ffe98a'], PAPER = ['#ff4d5e', '#ffc21a', '#1fae6a', '#2f8dff', '#b04dff', '#ff7ac0'], SNOW = ['#ffffff', '#dcebfa', '#c3dbf3'], WATER = ['#5cc0f2', '#8fd8fa', '#3aa4e0'];
/** the acts' own dice for the throwaway bits: seeded in `start` from the one number an act asks the browser for */
let rs = 0x2f6e2b1;
const rand = (): number => { rs = (rs + 0x6d2b79f5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const reseed = (): number => { const seed = floor(Math.random() * 1e9); rs = seed | 0; return seed; };
const rnd = (a: number, b: number): number => a + rand() * (b - a);
const fx = (to: Fx[], k: number, x: number, y: number, n: number, speed: number, cols: readonly string[], o: { dir?: number; fan?: number; life?: number; r?: number; cap?: number } = {}): void => {
  for (let i = 0; i < n && to.length < (o.cap ?? 140); i++) { const a = (o.dir ?? -PI / 2) + rnd(-1, 1) * (o.fan ?? PI), v = speed * rnd(0.35, 1);
    to.push({ k, x, y, vx: cos(a) * v, vy: sin(a) * v, a: 0, life: (o.life ?? 0.8) * rnd(0.7, 1.15), r: (o.r ?? 6) * rnd(0.7, 1.25), c: cols[floor(rand() * cols.length)], rot: rnd(0, TAU), vr: rnd(-8, 8) }); }
};
const drawFx = (g: G, list: Fx[], dt: number): void => {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]; p.a += dt; if (p.a >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
    const u = p.a / p.life;
    if (p.k === PUFF) { const d = exp(-3.4 * dt); p.vx *= d; p.vy = p.vy * d - 16 * dt; }
    else if (p.k === SPARK) { const d = exp(-2.4 * dt); p.vx *= d; p.vy = p.vy * d + 240 * dt; }
    else if (p.k === DROP) p.vy += 1500 * dt;
    else if (p.k === CONF) { const d = exp(-1.7 * dt); p.vx = p.vx * d + sin(p.a * 5 + p.rot) * 60 * dt; p.vy = p.vy * d + 330 * dt; }
    else if (p.k === NOTE) { const d = exp(-1.2 * dt); p.vx = p.vx * d + cos(p.a * 6 + p.rot) * 90 * dt; p.vy = p.vy * d - 40 * dt; }
    else p.vy += 900 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; g.fillStyle = p.c;
    if (p.k === PUFF) { g.globalAlpha = (1 - u) * 0.85; g.beginPath(); g.arc(p.x, p.y, p.r * (0.55 + u * 1.1), 0, TAU); g.fill(); g.strokeStyle = 'rgba(90,120,160,.35)'; g.lineWidth = 1.2; g.stroke(); }
    else if (p.k === SPARK) { g.globalAlpha = min(1, (1 - u) * 2.2); twinkle(g, p.x, p.y, p.r * (1.15 - u * 0.6)); }
    else if (p.k === DROP) { g.globalAlpha = min(1, (1 - u) * 3); const a = atan2(p.vy, p.vx); g.beginPath(); g.ellipse(p.x, p.y, p.r * 1.35, p.r * 0.8, a, 0, TAU); g.fill(); g.strokeStyle = '#1f6fa8'; g.lineWidth = 1.2; g.stroke(); }
    else if (p.k === CONF) { g.globalAlpha = min(1, (1 - u) * 3); const c = cos(p.rot), sn = sin(p.rot), f = cos(p.a * 9 + p.vr), w = p.r, h = p.r * 0.6 * f; g.beginPath(); g.moveTo(p.x - c * w + sn * h, p.y - sn * w - c * h); g.lineTo(p.x + c * w + sn * h, p.y + sn * w - c * h); g.lineTo(p.x + c * w - sn * h, p.y + sn * w + c * h); g.lineTo(p.x - c * w - sn * h, p.y - sn * w + c * h); g.closePath(); g.fill(); }
    else if (p.k === NOTE) { g.globalAlpha = min(1, (1 - u) * 2.5); note(g, p.x, p.y, (p.r / 6) * min(1, 0.4 + u * 4), p.c, p.vr > 0); }
    else { g.globalAlpha = min(1, (1 - u) * 3); starPath(g, p.x, p.y, p.r, p.rot); g.fill(); g.strokeStyle = 'rgba(120,70,0,.6)'; g.lineWidth = 1.3; g.stroke(); }
  }
  g.globalAlpha = 1;
};

/* ================================================================== *
 * The cast: furry ones from one pattern, a magpie, and what they hold
 * ================================================================== */
/** ears: 0 long (kangaroo), 1 round (quokka), 2 tiny (wombat), 3 big and pointed (possum), 4 fluffy (koala), 5 none. tail: 0 a kangaroo's, 1 none, 2 a curl, 3 a stub, 4 a flat paddle. A snout of 0 is a bill */
interface Sp { fur: string; far: string; belly: string; inner: string; H: number; L: number; W: number; R: number; sn: number; nose: number; ear: number; tail: number; arm: number; foot: number; legW: number }
const ROO: Sp = { fur: '#cf8f4f', far: '#a9713a', belly: '#f6dfb9', inner: '#f2b59e', H: 46, L: 68, W: 26, R: 22, sn: 17, nose: 5, ear: 0, tail: 0, arm: 46, foot: 34, legW: 13 };
const QUOKKA: Sp = { fur: '#b98761', far: '#966a4b', belly: '#efd7b6', inner: '#e9b29a', H: 24, L: 56, W: 31, R: 27, sn: 11, nose: 5.5, ear: 1, tail: 3, arm: 36, foot: 22, legW: 12 };
const WOMBAT: Sp = { fur: '#93806e', far: '#766453', belly: '#bcab97', inner: '#d6a892', H: 20, L: 58, W: 38, R: 29, sn: 11, nose: 9, ear: 2, tail: 1, arm: 36, foot: 20, legW: 14 };
const POSSUM: Sp = { fur: '#9ba2b0', far: '#7d8493', belly: '#f1f3f7', inner: '#f7b3c0', H: 28, L: 54, W: 25, R: 24, sn: 11, nose: 4.5, ear: 3, tail: 2, arm: 36, foot: 18, legW: 10 };
const KOALA: Sp = { fur: '#a4a9b5', far: '#868b97', belly: '#f2f3f6', inner: '#f3f4f7', H: 18, L: 50, W: 32, R: 28, sn: 7, nose: 9, ear: 4, tail: 1, arm: 34, foot: 18, legW: 13 };
interface PO {
  /** legs: the walk's phase and how much of a step; `kick` swings the near foot (back is minus) and `drop` lowers it; `tuck` pulls both up; `crouch` bends the knees */
  ph?: number; step?: number; kick?: number; drop?: number; tuck?: number; crouch?: number;
  lean?: number; head?: number; tail?: number; ear?: number;
  /** arms: an angle from hanging down (plus is forwards and up) with a bend at the elbow, or a place to reach for in the character's own units */
  armN?: number; armF?: number; bendN?: number; bendF?: number; reachN?: readonly [number, number]; reachF?: readonly [number, number];
  open?: number; lx?: number; ly?: number; happy?: boolean; mouth?: number; sad?: number; puff?: number; brow?: number;
  /** drawn in the near hand (x along the forearm), in the far hand, on top of the head, at the mouth, and about the body (behind it, and in front) */
  held?: () => void; heldF?: () => void; top?: () => void; lips?: () => void; back?: () => void; front?: () => void;
}
const mammal = (g: G, sp: Sp, o: PO): void => {
  const lean = o.lean ?? 0, cr = o.crouch ?? 0, hy = -sp.H * (1 - 0.5 * cr), ph = o.ph ?? 0, stp = o.step ?? 0, tuck = o.tuck ?? 0, kick = o.kick ?? 0, tw = o.tail ?? 0, R = sp.R;
  g.lineJoin = 'round'; g.lineCap = 'round';
  const bx = -sp.W * 0.5, by = hy - 4;
  if (sp.tail === 0) { const tx = bx - 82, ty = min(-4, hy + 42) - 60 * tw; g.beginPath(); g.moveTo(bx + 8, by - 14); g.quadraticCurveTo(bx - 44, by + 16 - 34 * tw, tx, ty); g.quadraticCurveTo(bx - 40, by + 40 - 34 * tw, bx + 10, by + 14); g.closePath(); fs(g, sp.fur); }
  else if (sp.tail === 2) { const u = 22 * tw; g.beginPath(); g.moveTo(bx + 4, by + 4); g.bezierCurveTo(bx - 44, by + 22, bx - 62, by - 26 - u, bx - 36, by - 38 - u); g.quadraticCurveTo(bx - 20, by - 40 - u, bx - 24, by - 26 - u); g.strokeStyle = INK; g.lineWidth = 11; g.stroke(); g.strokeStyle = sp.far; g.lineWidth = 6.5; g.stroke(); }
  else if (sp.tail === 3) cap(g, bx + 4, by + 6, bx - 24, min(-5, hy + sp.H - 6) - 14 * tw, 7, sp.far);
  else if (sp.tail === 4) { ell(g, bx - 22, min(-8, hy + sp.H - 9) - 22 * tw, 30, 9, 0.25 - tw); fs(g, sp.far); }
  const leg = (far: boolean): void => {
    const p = ph + (far ? PI : 0), h0 = far ? 6 : -4, fx0 = h0 + sin(p) * 15 * stp + (far ? 0 : kick * 28), fy0 = -max(0, cos(p)) * 10 * stp - tuck * sp.H * 0.5 + (far ? 0 : (o.drop ?? 0)), c = far ? sp.far : sp.fur;
    limb(g, h0, hy + 2, (h0 + fx0) * 0.5 + 6 + cr * 12 + tuck * 8, (hy + fy0) * 0.5, fx0, fy0 - 7, sp.legW, c);
    cap(g, fx0 - 3, fy0 - 6, fx0 + sp.foot - 6, fy0 - 5 + (far ? 0 : kick * -6), 9, c);
  };
  const sx = sp.W * 0.18, sy = -sp.L * 0.76, U = sp.arm * 0.52, c0 = cos(-lean), s0 = sin(-lean);
  const arm = (a: number | undefined, bend: number | undefined, reach: readonly [number, number] | undefined, c: string, held?: () => void): void => {
    let ex: number, ey: number, hx: number, hY: number, b: number;
    if (reach) { const rx0 = reach[0], ry0 = reach[1] - hy, tx = rx0 * c0 - ry0 * s0, ty = rx0 * s0 + ry0 * c0, dx = tx - sx, dy = ty - sy, d = cl(hypot(dx, dy), 4, 2 * U * 0.995), base = atan2(dy, dx), off = acos(d / (2 * U)); ex = sx + cos(base + off) * U; ey = sy + sin(base + off) * U; hx = sx + cos(base) * d; hY = sy + sin(base) * d; b = PI / 2 - atan2(hY - ey, hx - ex); }
    else { const a0 = a ?? 0.1; b = a0 + (bend ?? -0.3); ex = sx + sin(a0) * U; ey = sy + cos(a0) * U; hx = ex + sin(b) * U; hY = ey + cos(b) * U; }
    limb(g, sx, sy, ex, ey, hx, hY, 10, c);
    if (held) { g.save(); g.translate(hx, hY); g.rotate(PI / 2 - b); held(); g.restore(); ell(g, hx, hY, 6.2, 6.2); fs(g, c, 2.2); }
  };
  leg(true);
  g.save(); g.translate(0, hy); g.rotate(lean);
  if (o.back) o.back();
  arm(o.armF, o.bendF, o.reachF, sp.far, o.heldF);
  ell(g, 0, -sp.L * 0.48, sp.W, sp.L * 0.6); fs(g, sp.fur);
  g.fillStyle = sp.belly; ell(g, sp.W * 0.3, -sp.L * 0.4, sp.W * 0.56, sp.L * 0.4); g.fill();
  g.restore();
  leg(false);
  g.save(); g.translate(0, hy); g.rotate(lean);
  /* the head, about the neck */
  g.save(); g.translate(sp.W * 0.1, -sp.L * 0.96); g.rotate(o.head ?? 0);
  const cx = R * 0.3, cy = -R * 0.6, er = o.ear ?? 0, open = o.open ?? 1, lx = o.lx ?? 0.5, ly = o.ly ?? 0, puff = o.puff ?? 0;
  if (sp.ear === 0 || sp.ear === 3) { const long = sp.ear === 0, z = long ? 1 : 0.72;
    for (const [dx, r0, c] of [[-R * 0.5, -0.62, sp.far], [-R * 0.1, -0.2, sp.fur]] as const) { g.save(); g.translate(cx + dx, cy - R * 0.72); g.rotate(r0 - er * 0.7); g.scale(long ? 1 : 1.5, z); g.beginPath(); g.moveTo(-6, 3); g.quadraticCurveTo(-12, -22, 0, -40); g.quadraticCurveTo(11, -22, 6, 3); g.closePath(); fs(g, c, 2.4); g.fillStyle = sp.inner; g.beginPath(); g.moveTo(-2, -3); g.quadraticCurveTo(-5.5, -20, 0, -32); g.quadraticCurveTo(5.5, -20, 3, -3); g.closePath(); g.fill(); g.restore(); } }
  else if (sp.ear === 4) { for (const [dx, dy, r, c] of [[-R * 0.92, -R * 0.42, R * 0.52, sp.far], [R * 0.3, -R * 0.88, R * 0.46, sp.fur]] as const) { ell(g, cx + dx, cy + dy - er * 4, r, r); fs(g, c, 2.4); g.fillStyle = sp.inner; ell(g, cx + dx, cy + dy - er * 4, r * 0.56, r * 0.56); g.fill(); } }
  else if (sp.ear < 5) { const r = sp.ear === 1 ? R * 0.33 : R * 0.22; for (const dx of [-R * 0.66, R * 0.05]) { ell(g, cx + dx, cy - R * 0.8 - er * 3, r, r * 1.1); fs(g, dx < 0 ? sp.far : sp.fur, 2.4); g.fillStyle = sp.inner; ell(g, cx + dx, cy - R * 0.78 - er * 3, r * 0.5, r * 0.55); g.fill(); } }
  ell(g, cx, cy, R, R * 0.92); fs(g, sp.fur);
  if (puff > 0.02) { ell(g, cx + R * 0.22, cy + R * 0.36, R * (0.3 + 0.5 * puff), R * (0.28 + 0.42 * puff)); fs(g, sp.fur, 2.2); g.fillStyle = `rgba(235,60,60,${(0.6 * puff).toFixed(2)})`; g.fill(); g.fillStyle = `rgba(235,60,60,${(0.3 * puff).toFixed(2)})`; ell(g, cx, cy, R * 0.9, R * 0.82); g.fill(); }
  if (sp.sn <= 0) { ell(g, cx + R * 1.05, cy + R * 0.3, R * 0.8, R * 0.3, 0.06); fs(g, '#4a5568', 2.4); g.fillStyle = INK; ell(g, cx + R * 1.5, cy + R * 0.22, 1.6, 1.6); g.fill(); }
  else { ell(g, cx + R * 0.7, cy + R * 0.24, sp.sn, R * 0.44); fs(g, sp.belly, 2.2);
    g.fillStyle = INK; ell(g, cx + R * 0.7 + sp.sn * 0.66, cy + R * 0.08, sp.nose, sp.nose * 0.72); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; ell(g, cx + R * 0.7 + sp.sn * 0.66 - 1, cy + R * 0.08 - sp.nose * 0.3, sp.nose * 0.35, sp.nose * 0.2); g.fill(); }
  if (o.lips) at(g, cx + R * 0.7 + sp.sn * 0.8, cy + R * 0.42, 0, o.lips);
  else if (sp.sn > 0) smile(g, cx + R * 0.66, cy + R * 0.42, R * 0.5, o.mouth ?? 0, o.sad ?? 0);
  eye(g, cx + R * 0.74, cy - R * 0.3, R * 0.19, open, lx, ly, o.happy); eye(g, cx + R * 0.22, cy - R * 0.24, R * 0.25, open, lx, ly, o.happy);
  const br = o.brow ?? 0; if (abs(br) > 0.05) { g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - R * 0.08, cy - R * (0.6 + 0.12 * br)); g.lineTo(cx + R * 0.5, cy - R * (0.6 - 0.16 * br)); g.stroke(); }
  if (o.top) at(g, cx - R * 0.08, cy - R * 0.84, 0, o.top);
  g.restore();
  if (o.front) o.front();
  arm(o.armN, o.bendN, o.reachN, sp.fur, o.held);
  g.restore();
};

/* ---------------- a magpie, about 95 tall ---------------- */
const BK = '#1d2230', WH = '#f6f7fb', ME = '#8795ad';
interface MO { head?: number; wN?: number; wF?: number; open?: number; beak?: number; ph?: number; step?: number; tail?: number; heldN?: () => void; heldF?: () => void; top?: () => void }
const magpie = (g: G, o: MO): void => {
  const ph = o.ph ?? 0, st = o.step ?? 0, tl = (o.tail ?? 0) * 22;
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [bx, p] of [[-5, ph + PI], [8, ph]] as const) { const fx0 = bx + sin(p) * 10 * st, fy0 = -max(0, cos(p)) * 8 * st; g.strokeStyle = '#39424f'; g.lineWidth = 3.6; g.beginPath(); g.moveTo(bx, -28); g.lineTo(fx0, fy0 - 2); g.moveTo(fx0 - 6, fy0 - 2); g.lineTo(fx0 + 10, fy0 - 2); g.stroke(); }
  g.beginPath(); g.moveTo(-18, -56); g.lineTo(-64, -30 - tl); g.lineTo(-58, -19 - tl); g.lineTo(-12, -36); g.closePath(); fs(g, BK, 1.8, ME); g.fillStyle = WH; g.beginPath(); g.moveTo(-18, -56); g.lineTo(-36, -45.5 - tl * 0.4); g.lineTo(-30, -31 - tl * 0.4); g.lineTo(-12, -36); g.closePath(); g.fill();
  const wing = (w: number, c: string, held?: () => void): void => { g.save(); g.translate(5, -58); g.rotate(2.2 - w); g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(24, -13, 42, 0); g.quadraticCurveTo(22, 12, 0, 8); g.closePath(); fs(g, c, 1.8, ME); g.fillStyle = WH; g.beginPath(); g.moveTo(8, -4); g.quadraticCurveTo(22, -6, 32, 0); g.quadraticCurveTo(20, 5, 8, 4); g.closePath(); g.fill(); if (held) { g.translate(40, 0); g.rotate(-(2.2 - w)); held(); } g.restore(); };
  wing(o.wF ?? 0, '#2a3042', o.heldF);
  ell(g, 0, -48, 31, 25, -0.35); fs(g, BK, 1.8, ME); g.fillStyle = WH; ell(g, -15, -60, 12, 6.5, -0.6); g.fill();
  g.save(); g.translate(15, -68); g.rotate(o.head ?? 0);
  const bk = o.beak ?? 0; if (bk > 0.02) { g.save(); g.translate(14, -8); g.rotate(0.6 * bk); g.beginPath(); g.moveTo(0, -3); g.lineTo(24, 0); g.lineTo(0, 6); g.closePath(); fs(g, '#b9c3d0', 1.5, ME); g.restore(); }
  g.beginPath(); g.moveTo(14, -19); g.lineTo(44, -9.5); g.lineTo(14, -3); g.closePath(); fs(g, '#e4eaf1', 1.6, ME); g.fillStyle = '#39424f'; g.beginPath(); g.moveTo(34, -12.7); g.lineTo(44, -9.5); g.lineTo(34, -7.3); g.closePath(); g.fill();
  ell(g, 4, -12, 17.5, 17); fs(g, BK, 1.8, ME); g.fillStyle = WH; ell(g, -9, -13, 5.5, 11, 0.25); g.fill();
  const op = o.open ?? 1; if (op < 0.2) { g.strokeStyle = WH; g.lineWidth = 2.4; g.beginPath(); g.arc(9, -17, 5, PI * 0.15, PI * 0.85); g.stroke(); } else { g.fillStyle = '#e0702c'; ell(g, 9, -15, 5.6, 5.6 * min(1.2, op)); g.fill(); g.fillStyle = '#160d06'; ell(g, 10, -15, 2.9, 2.9); g.fill(); g.fillStyle = '#fff'; ell(g, 11, -16.3, 1.1, 1.1); g.fill(); }
  if (o.top) at(g, 2, -28, 0, o.top);
  g.restore();
  wing(o.wN ?? 0, BK, o.heldN);
};

/* ---------------- props ---------------- */
/** a wrapped present standing on the floor: x is its left side */
const present = (g: G, x: number, w: number, h: number, c: string, rib: string, bow = true): void => {
  rr(g, x, -h, w, h, 4); fs(g, c); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + w * 0.72, -h + 2, w * 0.26, h - 3); g.fillStyle = rib; g.fillRect(x + w * 0.4, -h + 1.3, w * 0.2, h - 2.6); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x + 6, -h + 7); g.lineTo(x + 6, -h * 0.45); g.stroke();
  if (bow) { for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x + w * 0.5, -h); g.quadraticCurveTo(x + w * 0.5 + d * 16, -h - 20, x + w * 0.5 + d * 19, -h - 6); g.quadraticCurveTo(x + w * 0.5 + d * 12, -h + 1, x + w * 0.5, -h); g.closePath(); fs(g, rib, 2); } ell(g, x + w * 0.5, -h - 1, 4.5, 4); fs(g, rib, 2); }
};
/** a kick scooter: 0, 0 is the ground under the middle of its deck. `whip` swings the deck round the front wheel (a tail whip) */
const scooter = (g: G, whip: number, roll: number, nod = 0): void => {
  const wheel = (x: number): void => { ell(g, x, -9, 9, 9); fs(g, '#ffd23f', 2.6); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x - cos(roll) * 5, -9 - sin(roll) * 5); g.lineTo(x + cos(roll) * 5, -9 + sin(roll) * 5); g.stroke(); };
  g.save(); g.translate(36, -9); g.rotate(whip); g.translate(-36, 9); cap(g, -36, -9, -22, -14, 5, '#8a94a6'); cap(g, -30, -13, 26, -13, 7, '#e5484d'); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-24, -14.5); g.lineTo(14, -14.5); g.stroke(); wheel(-36); g.restore();
  at(g, 36, -9, nod, () => { limb(g, 0, 0, -5, -30, -9, -79, 5, '#8a94a6'); cap(g, -17, -80, -1, -80, 6, '#2f8dff'); });
  wheel(36);
};

/* ================================================================== *
 * 1. The trick (a kangaroo, a kick scooter, a ramp of presents, and a magpie with a score paddle)
 *    First run: a clean tail whip, three stars, a bow. It goes back for a bigger one: huge air, loses the scooter, and comes down head first in a snow drift,
 *    feet and tail out. The scooter rolls back down the ramp, thinks about it, and does the trick by itself, perfectly. Five stars for the scooter.
 *    Touch the kangaroo while it rides: a bunny hop. Touch the judge: it flips the paddle.
 * ================================================================== */
const SC = { Z: 1.2, MS: 16400, T1: 2300, A1: 850, T2: 8150, A2: 1500, GO3: 10900, T3: 11750, A3: 900, POP: 13350, OUT: 14500 } as const;
interface Sct { flip: boolean; fx: Fx[]; prev: number; hop: number; pad: number; kick: number; kx: number; ky: number; can: boolean; jx: number }
const helmet = (g: G, snow: number): void => { g.beginPath(); g.ellipse(3, 12, 24, 21, 0, PI * 0.98, TAU + 0.12); g.lineTo(31, 12); g.lineTo(-21, 12); g.closePath(); fs(g, '#2f8dff'); g.strokeStyle = '#fff'; g.lineWidth = 3.4; g.beginPath(); g.ellipse(3, 12, 24, 21, 0, PI * 1.25, PI * 1.62); g.stroke(); g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.beginPath(); g.moveTo(-19, 8); g.lineTo(27, 8); g.stroke();
  if (snow > 0) { g.beginPath(); g.moveTo(-18, -1); g.bezierCurveTo(-16, -22 * snow - 4, 22, -24 * snow - 4, 24, 0); g.quadraticCurveTo(14, 5, 8, -1); g.quadraticCurveTo(0, 6, -8, 0); g.quadraticCurveTo(-13, 4, -18, -1); g.closePath(); fs(g, '#fff', 2.2, '#8fb0d6'); } };
const trick = act<Sct>({
  id: 'fz-scooter', kind: 'xmas', modes: ['page'], ms: SC.MS, phone: false,
  start: () => { const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, hop: -1e9, pad: -1e9, kick: -1e9, kx: NaN, ky: 0, can: false, jx: NaN }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), W = ground(s, st.flip, SC.Z), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx; st.prev = t;
    const RX = min(W * 0.54, W - 800), DX = RX + 430, SX = RX + 590, JX = RX + 730, LY = -85, { T1, A1, T2, A2, GO3, T3, A3, POP, OUT } = SC, TC = T2 + A2;
    const setY = (1 - outE(seg(t, 0, 650))) * 240 + inE(seg(t, 15400, 16300)) * 260;
    const onRamp = (xx: number): [number, number] => [LY * seg(xx, RX - 175, RX), -0.45 * io(seg(xx, RX - 205, RX - 150))];
    /* ---- where the scooter is ---- */
    let sx = 0, sy = 0, sr = 0, whip = 0, face = 1, nod = 0, crouch = 0;
    if (t < T1) { sx = mix(-150, RX, t / T1); [sy, sr] = onRamp(sx); }
    else if (t < T1 + A1) { const u = (t - T1) / A1; sx = RX + 230 * u; sy = LY * (1 - u) - 600 * u * (1 - u); sr = mix(-0.45, 0.07, u); whip = TAU * io(seg(u, 0.1, 0.82)); }
    else if (t < 5000) { sx = RX + 230 + 60 * outE(seg(t, T1 + A1, 3900)); crouch = max(0, ring(t, T1 + A1, 0.02, 0.007)) * 0.8 + 0.5 * exp(-(t - T1 - A1) / 90); }
    else if (t < 6480) { sx = mix(RX + 290, RX - 560, io(seg(t, 5200, 6300))); face = t < 6300 ? cos(PI * io(seg(t, 5000, 5200))) : -cos(PI * io(seg(t, 6300, 6480))); }
    else if (t < T2) { const u = seg(t, 7300, T2); sx = mix(RX - 560, RX, u * (0.3 + 0.7 * u)) - 16 * hold(t, 6850, 7200, 7300, 7460); [sy, sr] = onRamp(sx); }
    else if (t < T2 + 700) { const u = (t - T2) / 700; sx = RX + 34 * sin(u * PI) - 40 * u; sy = mix(LY, LY * (135 / 175), u) - 560 * u * (1 - u); sr = -0.45 + 0.7 * sin(u * TAU) * (1 - u); }
    else if (t < GO3) { sx = mix(RX - 40, RX - 380, outE(seg(t, T2 + 700, T2 + 2100))) - 18 * io(seg(t, GO3 - 420, GO3 - 80)); [sy, sr] = onRamp(sx); sy -= 16 * abs(ring(t, T2 + 700, 0.016, 0.008)); nod = 0.16 * hold(t, GO3 - 520, GO3 - 300, GO3 - 60, GO3) + 0.1 * ring(t, T2 + 2100, 0.02, 0.006); }
    else if (t < T3) { const u = seg(t, GO3, T3); sx = mix(RX - 398, RX, u * (0.3 + 0.7 * u)); [sy, sr] = onRamp(sx); }
    else if (t < T3 + A3) { const u = (t - T3) / A3; sx = RX + 260 * u; sy = LY * (1 - u) - 760 * u * (1 - u); sr = mix(-0.45, 0.05, u); whip = TAU * io(seg(u, 0.08, 0.8)); }
    else { sx = mix(RX + 260, SX, outE(seg(t, T3 + A3, 13300))) + inE(seg(t, OUT, OUT + 1250)) * (W + 220 - SX); sy = -9 * abs(ring(t, T3 + A3, 0.02, 0.008)); nod = 0.22 * hold(t, 13750, 13950, 14150, 14350); sr = 0.1 * hold(t, 13750, 13950, 14150, 14350); }
    const riding = t < T2 + 120, grounded = riding && (t < T1 || (t >= T1 + A1 && t < T2)) && sx < RX - 180 || (riding && t >= T1 + A1 && t < 5000);
    const hopU = seg(t, st.hop, st.hop + 520), hop = hopU > 0 && hopU < 1 ? hump(hopU) : 0; if (riding) { sy -= 78 * hop; sr -= 0.3 * hop * cos(hopU * PI); }
    /* ---- the ramp ---- */
    at(g, 0, setY, 0, () => {
      shade(g, RX - 85, 110); present(g, RX - 172, 56, 30, '#1fae6a', '#ffd23f', false); present(g, RX - 116, 58, 57, '#e5484d', '#ffffff', false); present(g, RX - 58, 58, 84, '#2f8dff', '#ffd23f', false);
      limb(g, RX - 196, -3, RX - 100, -50, RX + 3, -100, 6, '#f4f4f0'); g.strokeStyle = '#e5484d'; g.lineWidth = 6; g.setLineDash([12, 14]); g.beginPath(); g.moveTo(RX - 196, -3); g.lineTo(RX + 3, -100); g.stroke(); g.setLineDash([]);
    });
    /* ---- the kangaroo that is not on the scooter: in the air, in the drift, out of it ---- */
    let kx = NaN, ky = 0;
    const lookAt = (x: number, y: number, tx: number, ty: number): [number, number] => { const d = hypot(tx - x, ty - y) || 1; return [(tx - x) / d, (ty - y) / d]; };
    if (t >= TC && t < 14700) { if (t < SC.POP) { kx = DX; ky = -110; }
      const dig = seg(t, POP - 260, POP), wr = max(t < TC + 1500 ? 1 : 0.25 + 0.75 * hold(t, 11900, 12050, 12500, 12700), 1.5 * hump(seg(t, st.kick, st.kick + 800))) * (1 - dig), up = over(seg(t, POP, POP + 420));
      if (dig < 1) at(g, DX, 70 * dig + setY, 0, () => {
        const a = t / 62; g.beginPath(); g.moveTo(16, -62); g.quadraticCurveTo(58 + 12 * sin(a * 0.7) * wr, -96, 62 + 22 * sin(a * 0.7 + 1) * wr, -158); g.quadraticCurveTo(34 + 12 * sin(a * 0.7) * wr, -110, 2, -70); g.closePath(); fs(g, ROO.fur);
        for (const [hx, p, c] of [[10, PI, ROO.far], [-10, 0, ROO.fur]] as const) { const fx0 = hx * 1.6 + sin(a + p) * 15 * wr - 6, fy0 = -132 - cos(a + p) * 10 * wr; limb(g, hx, -62, hx * 1.3 + 9 * sin(a + p + 1) * wr, -98, fx0, fy0, 13, c); cap(g, fx0, fy0, fx0 + 26 * cos(-0.9 + 0.5 * sin(a + p) * wr), fy0 + 26 * sin(-0.9 + 0.5 * sin(a + p) * wr), 9, c); }
      });
      if (t >= POP) { const [lx, ly] = lookAt(DX, -150, t < 14050 ? JX - 46 : sx, t < 14050 ? -200 : -60); kx = DX; ky = -120;
        at(g, DX, mix(190, 12, up) + setY, 0, () => mammal(g, ROO, { lean: 0.03, head: 0.06 * sin(t / 300), ear: -1.1 + 0.3 * ring(t, POP + 300, 0.02, 0.004), open: blink(t, 3) * (t > 13900 && t < 14000 ? 0.1 : 1), lx, ly, mouth: 0, sad: 0.9, armN: 0.2, armF: 0.1, top: () => helmet(g, 1) })); }
    }
    /* ---- the drift ---- */
    const dsq = ring(t, TC, 0.03, 0.006) * 0.16 * (t >= TC ? 1 : 0) + 0.05 * ring(t, POP, 0.03, 0.007);
    at(g, DX, setY, 0, () => { shade(g, 0, 105); g.save(); g.scale(1 + dsq, 1 - dsq); g.beginPath(); g.moveTo(-92, 2); g.bezierCurveTo(-78, -44, -44, -84, -4, -80); g.bezierCurveTo(10, -92, 44, -72, 56, -52); g.bezierCurveTo(74, -40, 88, -22, 96, 2); g.closePath(); fs(g, '#ffffff', 2.8, '#7fa3cf'); g.strokeStyle = '#c7dcf2'; g.lineWidth = 3; g.beginPath(); g.moveTo(-58, -22); g.quadraticCurveTo(-40, -52, -12, -60); g.moveTo(30, -30); g.quadraticCurveTo(46, -40, 58, -30); g.moveTo(-20, -18); g.quadraticCurveTo(0, -26, 16, -16); g.stroke(); g.fillStyle = '#9cc4ee'; twinkle(g, -34, -36, 6 + 2 * sin(t / 300)); twinkle(g, 40, -48, 5 + 2 * cos(t / 260)); g.restore(); });
    if (t >= 14700) { const u = seg(t, 14700, 16250), hx = DX + (W + 240 - DX) * u, hy = -74 * abs(sin(u * PI * 3)) + 12 * (1 - seg(u, 0, 0.12)), air = abs(sin(u * PI * 3)); kx = hx; ky = hy - 90;
      shade(g, hx, 40, -hy); at(g, hx, hy, -0.12 + 0.2 * (1 - air), () => mammal(g, ROO, { lean: 0.3, tuck: 0.5 * air, crouch: 0.5 * (1 - air), ear: -0.6 * air, tail: 0.35 + 0.3 * air, armN: 1.5, armF: 1.3, reachN: undefined, lx: 1, mouth: 0.6, brow: -0.6, top: () => helmet(g, 0.7) })); }
    /* ---- the judge on its box, and the paddle ---- */
    const up1 = hold(t, 3750, 4150, 5150, 5450), up2 = hold(t, 13200, 13600, 15050, 15350), up = max(up1, up2), five = t > 9000, wx = riding ? sx : t < TC ? sx + 0 : t < GO3 - 400 ? DX : t < POP + 500 ? sx : t < 14300 ? DX : sx;
    let wy = riding ? sy - 100 : t < TC ? -100 : -60; let rk = NaN, rky = 0;
    if (t >= T2 + 120 && t < TC) { const u = (t - T2) / A2; rk = mix(RX, DX, u); rky = mix(-160, -40, u) - 1200 * u * (1 - u); wy = rky; }
    const wxx = !isNaN(rk) ? rk : wx, wince = hold(t, TC - 80, TC, TC + 500, TC + 900), jh = -cl(atan2(-(wy + 150), max(80, JX - wxx)), -0.25, 1.1) * (1 - wince) + 0.3 * wince + 0.35 * hold(t, 12950, 13150, 13250, 13450);
    st.jx = JX;
    at(g, 0, setY, 0, () => {
      shade(g, JX, 48); present(g, JX - 36, 72, 46, '#b04dff', '#ffd23f', false);
      at(g, JX, -46, 0, () => magpie(g, { head: jh, open: wince > 0.4 ? 0 : blink(t, 1), wN: 2.06 * up + 0.2 * sin(t / 400), wF: 0.5 * up2, tail: 0.3 * up + 0.2 * wince, beak: wince > 0.4 ? 0.6 : 0 }), -1, 1);
      if (up > 0.01) { const flipU = seg(t, st.pad, st.pad + 620), side = cos(PI * (1 - io(seg(up, 0.25, 0.9)))) * (flipU > 0 && flipU < 1 ? cos(TAU * io(flipU)) : 1), n = five ? 5 : 3;
        at(g, JX - 45, -96, mix(-1.9, -0.06, over(seg(up, 0, 0.9))) + 0.05 * sin(t / 230), () => { cap(g, 0, 0, 0, -54, 6, '#c99a5b'); g.save(); g.translate(0, -82); g.scale(1.25 * max(0.06, abs(side)), 1.25); rr(g, -80, -25, 160, 50, 12); fs(g, side > 0 ? '#fff8e6' : '#e5484d', 3);
          if (side > 0) for (let i = 0; i < 5; i++) { starPath(g, -58 + i * 29, 0, 12.5, 0.1 * sin(t / 200 + i) * (i < n ? 1 : 0)); if (i < n) fs(g, '#ffc21a', 2, '#8a5a00'); else { g.strokeStyle = '#d9cdb4'; g.lineWidth = 2; g.stroke(); } }
          g.restore(); });
      }
    });
    if (on(4150)) fx(F, STAR, JX - 45, -186, 8, 300, GOLD, { life: 0.8, r: 7 });
    if (on(13600)) { fx(F, STAR, JX - 45, -186, 16, 420, GOLD, { life: 1.1, r: 8 }); fx(F, CONF, JX - 45, -186, 18, 380, PAPER, { life: 1.5, r: 5.5 }); }
    /* ---- the kangaroo in the air ---- */
    if (!isNaN(rk)) { const u = (t - T2) / A2, rot = mix(-0.45, 3 * PI, u ** 1.25); kx = rk; ky = rky; shade(g, rk, 40, -rky);
      at(g, rk, rky, rot, () => at(g, 0, 75, 0, () => mammal(g, ROO, { ph: t / 45, step: 1, tuck: 0.3, lean: 0.15, armN: 2.5 + 0.9 * sin(t / 60), armF: 2.2 + 0.9 * cos(t / 52), bendN: 0.3, bendF: 0.3, ear: -1, tail: 0.6 + 0.3 * sin(t / 70), open: 1.4, lx: 0, ly: 0, mouth: 1, top: () => helmet(g, 0) }))); }
    if (on(TC)) { fx(F, PUFF, DX, -60, 16, 330, SNOW, { fan: 1.3, life: 1.0, r: 13 }); fx(F, SPARK, DX, -70, 10, 380, ['#9cc4ee', '#ffffff', '#cfe3f7'], { fan: 1.2, life: 0.8, r: 7 }); }
    if (on(POP)) fx(F, PUFF, DX, -84, 8, 190, SNOW, { fan: 1.2, life: 0.8, r: 10 });
    /* ---- the scooter, and the kangaroo on it ---- */
    const roll = sx / 9, air1 = t >= T1 && t < T1 + A1 ? hump((t - T1) / A1) : 0, bow = hold(t, 4150, 4450, 4900, 5100), ready = hold(t, 6480, 6800, 7300, 7500), pushU = ((t + 200) % 640) / 640, push = (t < T1 - 500 || (t > 7350 && t < T2 - 250) || (t > 5300 && t < 6200)) ? hump(seg(pushU, 0, 0.55)) : 0;
    shade(g, sx, 46, -sy);
    at(g, sx, sy, sr * face, () => {
      if (riding) { const land = t >= T1 + A1 ? exp(-(t - T1 - A1) / 160) : 0, [lx, ly] = bow > 0.3 ? [0.2, 0.9] : ready > 0.3 ? [1, -0.1] : [0.8, 0.1];
        scooter(g, whip, roll);
        at(g, -8, -15 - 22 * air1, 0, () => mammal(g, ROO, { lean: 0.14 + 0.5 * bow + 0.22 * ready + 0.1 * push - 0.12 * air1 + 0.15 * hop, crouch: cl(crouch + 0.55 * ready + 0.3 * land + 0.25 * push), tuck: 0.75 * air1 + 0.5 * hop, kick: -push, drop: 13 * push, head: 0.35 * bow - 0.1 * ready - 0.12 * air1, ear: -0.5 * air1 + 0.3 * sin(t / 90) * ready - 0.4 * hop - 0.25 * cl(abs(sx - RX) < 700 ? 0.6 : 0), tail: 0.25 + 0.4 * air1 + 0.25 * sin(t / 70) * ready + 0.3 * hop,
          reachN: bow > 0.5 ? undefined : [34, -80 - 22 * air1 + 22 * air1], armN: 1.9, bendN: -0.5, armF: mix(1.2, -1.3, bow), bendF: -0.4, open: blink(t, 2) * (ready > 0.5 ? 0.75 : 1), lx, ly, brow: ready, mouth: air1 > 0.2 || hop > 0.2 ? 0.9 : bow > 0.3 ? 0.5 : 0.15, happy: bow > 0.6, top: () => helmet(g, 0) }));
      } else scooter(g, whip, roll, nod);
    }, face, 1);
    if (riding) { kx = sx; ky = sy - 100; }
    st.kx = kx; st.ky = ky; st.can = grounded && hop === 0;
    if (on(T1 + A1) || on(T3 + A3)) fx(F, PUFF, sx - 20, -6, 5, 120, ['#e9e2d6', '#d9d0c0'], { fan: 1.3, life: 0.5, r: 8 });
    if (t > T3 && t < T3 + A3 && floor(t / 60) !== floor(was / 60)) fx(F, SPARK, sx - 20, sy - 14, 1, 60, GOLD, { life: 0.5, r: 7, cap: 60 });
    if (t > 7400 && t < T2 && floor(t / 70) !== floor(was / 70)) fx(F, PUFF, sx - 50, -8, 1, 60, ['#e9e2d6', '#d9d0c0'], { dir: PI, fan: 0.5, life: 0.45, r: 7, cap: 60 });
    if (on(T2 + 700)) fx(F, PUFF, sx, sy, 4, 100, ['#e9e2d6', '#d9d0c0'], { fan: 1.3, life: 0.4, r: 7 });
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip, SC.Z);
    if (!isNaN(st.jx) && near(X, Y, st.jx - 20, -130, 105) && t - st.pad > 700) { st.pad = t; s.sound('found'); return true; }
    if (!isNaN(st.kx) && near(X, Y, st.kx, st.ky, 105)) { if (st.can) { st.hop = t; s.sound('pop'); } else { st.kick = t; s.sound('jingle'); } return true; }
    return false;
  },
});

/* ================================================================== *
 * 2. Band practice (a kangaroo on trumpet, a possum on clarinet, a wombat on tuba, a magpie with cymbals)
 *    They march in and mark time. The clarinet squeaks: the whole band jumps and the wombat swallows its mouthpiece (it hiccups notes from then on).
 *    The trumpet's long high note blows the kangaroo's cheeks up until its hat goes off like a cork, and comes down on the tuba's bell.
 *    The magpie winds up for the big crash and ends up flat between its own cymbals; it tips over. About turn, and off they go, out of step.
 *    Touch a player: a flourish and a burst of notes.
 * ================================================================== */
const BD = { Z: 1.22, MS: 15600, IN: 2400, SQ: 3300, HI: 4900, POP: 7700, WIND: 9300, CRASH: 9950, TIP: 10700, UP: 11500, TURN: 12000, OFF: 12250 } as const, BX = [600, 440, 280, 130] as const, BV = [262, 245, 228, 214] as const, HIC = [4350, 6300, 8450, 10350, 13700] as const;
const BRASS = '#ffc21a', BRASS2 = '#ffe07a';
const shako = (g: G, c: string): void => { rr(g, -13, -36, 27, 38, 3); fs(g, c); g.fillStyle = '#ffd23f'; g.fillRect(-11.7, -10, 24.4, 6); cap(g, -13, 2, 23, 2, 4, '#2a2e3a'); ell(g, 1, -45, 7, 10); fs(g, '#fff', 2.2); starPath(g, 0.5, -22, 6.5); g.fillStyle = '#ffd23f'; g.fill(); };
/** a trumpet from the lips out along x; `v` works the valves */
const trumpet = (g: G, v: number): void => { cap(g, 2, 0, 50, 0, 5, BRASS); rr(g, 10, -3, 24, 15, 6); fs(g, BRASS2, 2.2); for (let i = 0; i < 3; i++) cap(g, 15 + i * 7, -5, 15 + i * 7, -11 + 3 * max(0, sin(v + i * 2.1)), 3, '#fff3b8'); g.beginPath(); g.moveTo(46, -4.5); g.quadraticCurveTo(60, -5, 68, -17); g.lineTo(68, 17); g.quadraticCurveTo(60, 5, 46, 4.5); g.closePath(); fs(g, BRASS); g.strokeStyle = '#fff3b8'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(64, -9); g.lineTo(64, 3); g.stroke(); };
const clarinet = (g: G): void => { cap(g, 2, 0, 56, 0, 6.5, '#23262f'); g.beginPath(); g.moveTo(54, -4.5); g.lineTo(68, -9); g.lineTo(68, 9); g.lineTo(54, 4.5); g.closePath(); fs(g, '#23262f', 2.4); g.fillStyle = '#d5dce6'; for (const x of [14, 22, 30, 38, 46]) { ell(g, x, -1, 2.4, 2.4); g.fill(); } g.strokeStyle = '#d5dce6'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(9, -3.6); g.lineTo(9, 3.6); g.moveTo(52, -3.8); g.lineTo(52, 3.8); g.stroke(); };
const cymbal = (g: G): void => { ell(g, 0, 0, 8, 30); fs(g, BRASS, 2.4); g.strokeStyle = BRASS2; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 4.4, 20, 0, 0, TAU); g.stroke(); ell(g, 0, 0, 3, 5); fs(g, '#ff9f1a', 1.6); };
/** the magpie flat between its cymbals, standing on its edge: the base is 0, 0 */
const sandwich = (g: G, t: number, tw: number): void => {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-3, -86); g.lineTo(-10, -114); g.lineTo(5, -107); g.lineTo(4, -86); g.closePath(); fs(g, BK, 1.8, ME);
  g.strokeStyle = '#39424f'; g.lineWidth = 3.6; g.beginPath(); for (const d of [-1, 1]) { const k = sin(t / 55 + d * 2) * 5 * tw; g.moveTo(d * 4, -18); g.lineTo(d * 6 + k, -1.5 + 15 * tw); g.moveTo(d * 6 + k - 6, -1.5 + 15 * tw); g.lineTo(d * 6 + k + 9, -1.5 + 15 * tw); } g.stroke();
  ell(g, 0, -52, 6, 36); fs(g, BK, 1.6, ME);
  g.beginPath(); g.moveTo(4, -84); g.lineTo(28, -78); g.lineTo(4, -72); g.closePath(); fs(g, '#e4eaf1', 1.6, ME);
  for (const d of [-1, 1]) { ell(g, d * 8, -52, 6, 40); fs(g, BRASS, 2.4); g.strokeStyle = BRASS2; g.lineWidth = 2; g.beginPath(); g.moveTo(d * 8 - 1, -80); g.lineTo(d * 8 - 1, -36); g.stroke(); cap(g, d * 15, -52, d * 20, -52, 4, '#e5484d'); }
};
interface Band { flip: boolean; fx: Fx[]; prev: number; solo: number[]; x: number[] }
const band = act<Band>({
  id: 'fz-band', kind: 'xmas', modes: ['page'], ms: BD.MS, phone: false,
  start: () => { const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, solo: [-1e9, -1e9, -1e9, -1e9], x: [NaN, NaN, NaN, NaN] }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx; ground(s, st.flip, BD.Z); st.prev = t;
    const { IN, SQ, HI, POP, WIND, CRASH, TIP, UP, TURN, OFF } = BD;
    const inU = 1 - (1 - seg(t, 0, IN)) ** 1.6, H = t < POP ? seg(t, HI, POP) : 0, popped = t >= POP, startle = hold(t, SQ, SQ + 90, SQ + 1250, SQ + 1500), flinch = hold(t, CRASH, CRASH + 70, CRASH + 520, CRASH + 820), thud = hump(seg(t, TIP + 440, TIP + 720));
    const hatU = seg(t, POP, POP + 1400), hatX = mix(BX[0] + 12, BX[2] - 34, hatU), hatY = mix(-204, -136, hatU) - 760 * hatU * (1 - hatU);
    /** where player i is: x, how far off the floor, which way it faces, its step and how much of one, and its solo (0 to 1) */
    const P = (i: number): [number, number, number, number, number, number] => {
      const d = (3 - i) * 130, off = max(0, t - OFF - d), so = seg(t, st.solo[i], st.solo[i] + 700), sol = so > 0 && so < 1 ? hump(so) : 0;
      const x = BX[i] - 760 * (1 - inU) - (BV[i] * off) / 1000, jump = hump(seg(t, SQ + 30 + i * 45, SQ + 470 + i * 45)) * 46 + flinch * 0 + hump(seg(t, CRASH + 20 + (3 - i) * 40, CRASH + 380 + (3 - i) * 40)) * (i < 3 ? 26 : 0) + thud * (i < 3 ? 7 : 0);
      const marching = t < IN || off > 0, ph = off > 0 ? (t * TAU) / (800 + 75 * i) + i * 1.9 : (t * TAU) / 900, step = marching ? 1 : t < SQ ? 0.55 : 0;
      st.x[i] = x; return [x, -jump - 34 * sol - (marching || t < SQ ? 4 * abs(sin(ph)) : 0), cos(PI * io(seg(t, TURN + d, TURN + d + 220))), ph, step, sol];
    };
    /** what everybody is looking at */
    const fx0 = t < SQ ? NaN : t < HI - 200 ? BX[1] : t < POP ? BX[0] : t < WIND ? hatX : t < UP + 600 ? BX[3] : NaN, fy0 = t < HI - 200 ? -120 : t < POP ? -170 : t < WIND ? hatY : -60;
    const look = (x: number, y: number, face: number): [number, number] => { if (isNaN(fx0)) return [0.6, 0]; const d = hypot(fx0 - x, fy0 - y) || 1; return [((fx0 - x) / d) * face, (fy0 - y) / d]; };
    const tune = t < SQ - 200 && t > 300, beat = floor(t / 300), tick = tune && beat !== floor(was / 300);
    /* ---- the magpie and its cymbals ---- */
    { const [x, y, face, ph, step, sol] = P(3);
      if (t < CRASH) { const wind = io(seg(t, WIND, CRASH - 130)), slam = seg(t, CRASH - 130, CRASH), c = t >= WIND ? mix(mix(1, 2.5, wind), 0, slam * slam) : H > 0 ? 1 : t < SQ ? 0.5 + 0.5 * cos((t * TAU) / 900) : 0.9 + 0.5 * startle, ears = t < POP ? io(seg(H, 0.25, 0.45)) : 0;
        shade(g, x, 34, -y); at(g, x, y, -0.12 * wind + 0.06 * ears, () => magpie(g, { ph, step, head: -0.5 * wind - 0.3 * startle + 0.12 * ears + 0.3 * sol * sin(t / 60), open: wind > 0.5 || ears > 0.5 ? 0 : startle > 0.3 ? 1.3 : blink(t, 4), beak: wind * 0.8 + startle * 0.7 + sol, wN: mix(2.2 - 0.6 * c, 3.25, ears) + sol * sin(t / 40) * 0.5, wF: mix(2.2 + 0.6 * c, 3.5, ears) - sol * sin(t / 40) * 0.5, tail: 0.4 * wind + 0.3 * startle, heldN: () => cymbal(g), heldF: () => cymbal(g), top: () => at(g, 0, 0, 0, () => shako(g, '#2f8dff'), 0.62) }), face, 1);
        if (t < SQ && floor((t + 450) / 900) !== floor((was + 450) / 900) && t > 500) fx(F, STAR, x + 40 * face, y - 62, 3, 160, GOLD, { life: 0.45, r: 5 });
      } else if (t < UP + 350) {
        const tip = seg(t, TIP, TIP + 450), upU = seg(t, UP, UP + 350), rot = -(PI / 2) * (inE(tip) - (tip >= 1 ? 0.1 * abs(ring(t, TIP + 450, 0.02, 0.006)) : 0)) * (1 - outE(upU)), jit = sin(t / 11) * 4 * exp(-(t - CRASH) / 260), teeter = t < TIP ? 0.05 * sin((t - CRASH) / 90) * seg(t, CRASH + 300, TIP) : 0, lying = abs(sin(rot));
        shade(g, x - 46 * lying, 30 + 40 * lying); at(g, x + jit, y - 13 * lying, rot + teeter, () => sandwich(g, t, lying * (0.4 + 0.6 * hold(t, TIP + 800, TIP + 900, UP - 200, UP)) + sol), 1 + 0.5 * upU, 1);
        const ru = seg(t, CRASH, CRASH + 480); if (ru > 0 && ru < 1) { g.strokeStyle = BRASS; g.lineCap = 'round'; g.lineWidth = 5 * (1 - ru); for (const d of [-1, 1]) for (const r of [44, 70]) { g.beginPath(); g.arc(x, -52, r + 90 * ru, d > 0 ? -0.6 : PI - 0.6, d > 0 ? 0.6 : PI + 0.6); g.stroke(); } }
      } else { const dz = seg(t, UP + 350, BD.MS), wob = ring(t, UP + 350, 0.03, 0.004);
        shade(g, x, 34, -y); at(g, x, y, 0.1 * sin(t / 170), () => magpie(g, { ph, step: step * 0.8, head: 0.25 * sin(t / 210), open: 0.6, beak: 0.3, wN: 1.0 + 0.2 * sin(t / 130), wF: 1.3, heldN: () => cymbal(g), heldF: () => cymbal(g), top: () => at(g, 0, 0, 0.5, () => shako(g, '#2f8dff'), 0.62) }), face * (1 + 0.5 * wob), 1 - 0.3 * wob);
        g.fillStyle = '#ffc21a'; for (let k = 0; k < 3; k++) { const a = t / 190 + (k * TAU) / 3; starPath(g, x + 14 * face + cos(a) * 26, y - 108 + sin(a) * 7, 6.5 * (1 - 0.5 * dz), a); fs(g, '#ffc21a', 1.4, '#8a5a00'); } }
      if (on(CRASH)) { fx(F, STAR, x, -60, 16, 480, GOLD, { life: 0.9, r: 8 }); fx(F, SPARK, x, -60, 10, 380, GOLD, { life: 0.7, r: 7 }); }
      if (on(TIP + 450)) fx(F, PUFF, x - 50, -6, 8, 150, ['#e9e2d6', '#d9d0c0'], { fan: 1.4, life: 0.6, r: 9 });
      if (on(UP + 200)) fx(F, PUFF, x, -50, 6, 170, ['#ffffff', '#e9e2d6'], { life: 0.5, r: 9 });
    }
    /* ---- the wombat and its tuba ---- */
    { const [x, y0, face, ph, step, sol] = P(2), gulp = hold(t, SQ + 150, SQ + 300, SQ + 800, SQ + 1100), gone = t >= SQ + 300; let hic = 0; for (const T of HIC) hic += hump(seg(t, T, T + 280));
      const y = y0 - 16 * hic, [lx, ly] = look(x, -110, face), toot = hump(seg(t, 13000, 13450)), landed = hatU >= 1, hsq = ring(t, POP + 1400, 0.03, 0.007) * 0.25, blow = t < SQ ? 0.35 + 0.2 * sin(t / 150) : 0;
      shade(g, x, 44, -y);
      at(g, x, y, 0, () => mammal(g, WOMBAT, { ph, step, lean: -0.05 - 0.1 * H - 0.1 * startle + 0.1 * sol * sin(t / 50), head: -0.2 * startle - 0.12 * hic + (landed && t < WIND ? -0.25 : 0) * (1 - seg(t, WIND - 200, WIND)), open: gulp > 0.3 || hic > 0.3 || startle > 0.3 ? 1.35 : blink(t, 5), lx: gulp > 0.3 ? 0.9 : lx, ly: gulp > 0.3 ? 0.9 : ly, puff: max(blow, gulp * 0.9), mouth: hic > 0.3 ? 0.8 : 0, sad: gone ? 0.6 : 0, brow: -0.7 * H, ear: startle + hic, reachN: [30, -44], reachF: [38, -58],
        top: () => at(g, 0, -5 * startle, -0.2 * startle, () => shako(g, '#1fae6a')),
        back: () => { limb(g, -18, -20, -30, -60, -34, -92, 13, BRASS); g.beginPath(); g.moveTo(-42, -88); g.quadraticCurveTo(-52, -100, -66, -106); g.lineTo(-2, -106); g.quadraticCurveTo(-18, -100, -26, -88); g.closePath(); fs(g, BRASS); ell(g, -34, -106, 32, 9); fs(g, '#b9770a', 2.4);
          if (landed) at(g, -34, -108 - 62 * toot, 0.5 * toot, () => shako(g, '#e5484d'), 1 + hsq, 1 - hsq); },
        front: () => { g.lineCap = 'round'; for (const pass of [0, 1]) { g.strokeStyle = pass ? BRASS : INK; g.lineWidth = pass ? 9 : 14; g.beginPath(); g.ellipse(2, -24, 33, 25, 0, 0, TAU); g.stroke(); } g.strokeStyle = BRASS2; g.lineWidth = 2.4; g.beginPath(); g.ellipse(2, -24, 33, 25, 0, PI * 1.1, PI * 1.5); g.stroke();
          for (let i = 0; i < 3; i++) cap(g, 8 + i * 9, -36, 8 + i * 9, -46 + 3 * max(0, sin(t / 110 + i * 2)) * (t < SQ ? 1 : 0), 4, '#fff3b8');
          if (gone) cap(g, 26, -40, 31, -47, 4, BRASS); else { limb(g, 26, -40, 34, -52, 41, -59, 4, BRASS); ell(g, 42, -60, 4.5, 4.5); fs(g, BRASS2, 2); } } }), face, 1);
      for (const T of HIC) if (on(T + 60)) fx(F, NOTE, x + 44 * face, y - 84, 1, 150, PAPER, { dir: -PI / 2 + 0.5 * face, fan: 0.3, life: 1.2, r: 6.5 });
      if (on(13000)) fx(F, NOTE, x - 34 * face, -150, 3, 190, PAPER, { fan: 0.5, life: 1.3, r: 8 });
      if (on(POP + 1400)) fx(F, PUFF, x - 34, -140, 4, 90, ['#ffffff', '#e9e2d6'], { life: 0.4, r: 7 });
      if (tick && beat % 3 === 0) fx(F, NOTE, x - 34, -138, 1, 130, PAPER, { fan: 0.4, life: 1.3, r: 8.5 });
    }
    /* ---- the possum and its clarinet ---- */
    { const [x, y, face, ph, step, sol] = P(1), sq = seg(t, SQ, SQ + 700), inno = hold(t, SQ + 550, SQ + 850, HI - 350, HI - 50), cover = t < POP + 600 ? hold(t, HI + 900, HI + 1300, POP + 150, POP + 550) : 0, ang = 1.05 - 0.7 * hump(seg(sq, 0, 0.5)) + 0.3 * inno + 0.15 * sin(ph) * (t < SQ ? 1 : 0) - 0.5 * sol * abs(sin(t / 60));
      const [lx0, ly0] = look(x, -110, face), lx = inno > 0.4 ? 0.3 : t < HI - 200 && t >= SQ ? 0.8 : lx0, ly = inno > 0.4 ? -1 : t < HI - 200 && t >= SQ ? 0.6 : ly0, ca = cos(ang), sa = sin(ang);
      shade(g, x, 34, -y);
      at(g, x, y, 0, () => mammal(g, POSSUM, { ph, step, lean: -0.1 * H - 0.12 * startle + 0.06 * inno, head: -0.22 * startle * (1 - inno) - 0.2 * inno + 0.1 * cover, open: startle > 0.3 && inno < 0.4 ? 1.4 : cover > 0.5 || flinch > 0.3 ? 0 : blink(t, 6), lx, ly, ear: startle * 0.8 - cover * 0.9 - flinch, tail: 0.3 + 0.5 * startle + 0.3 * sin(t / 200) + sol,
        reachN: cover > 0.05 ? [mix(35 + 30 * ca, 2, cover), mix(-84 + 30 * sa, -112, cover)] : [35 + 30 * ca, -84 + 30 * sa], reachF: cover > 0.05 ? [mix(35 + 16 * ca, 20, cover), mix(-84 + 16 * sa, -116, cover)] : [35 + 16 * ca, -84 + 16 * sa],
        lips: () => at(g, -2, 0, ang, () => clarinet(g)), top: () => at(g, 0, -6 * startle, -0.25 * startle + 0.1 * inno, () => shako(g, '#b04dff')) }), face, 1);
      const bx = x + (35 + 66 * ca) * face, by = y - 84 + 66 * sa;
      if (sq > 0 && sq < 1) { // the squeak: a jagged note
        const e = outE(sq), qx = bx + 120 * e * face, qy = by - 96 * e; g.save(); g.translate(qx, qy); g.rotate(sin(t / 30) * 0.2); g.scale(0.7 + 1.5 * e, 0.7 + 1.5 * e); g.globalAlpha = 1 - sq ** 4;
        g.beginPath(); for (let i = 0; i < 14; i++) { const a = (i * TAU) / 14, r = i % 2 ? 15 : 30 + 7 * sin(i * 2.3); g.lineTo(cos(a) * r, sin(a) * r); } g.closePath(); fs(g, '#ffe23f', 2.4, '#d7263d');
        g.strokeStyle = '#d7263d'; g.lineWidth = 3.4; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(-3, 11); g.lineTo(3, 3); g.lineTo(-4, -3); g.lineTo(3, -11); g.lineTo(11, -7); g.stroke(); g.lineJoin = 'round'; g.fillStyle = '#d7263d'; ell(g, -6, 12, 5.5, 4.2, -0.4); g.fill(); g.restore(); g.globalAlpha = 1; }
      if (tick && beat % 3 === 1) fx(F, NOTE, bx, by, 1, 140, PAPER, { dir: -0.9, fan: 0.4, life: 1.2, r: 7 });
    }
    /* ---- the kangaroo and its trumpet ---- */
    { const [x, y, face, ph, step, sol] = P(0), tilt = -0.55 * io(seg(t, HI, HI + 450)) * (1 - io(seg(t, POP, POP + 260))), puff = popped ? exp(-(t - POP) / 130) : H, shake = popped ? 0 : sin(t / 21) * 0.03 * H * H, daze = hold(t, POP, POP + 150, POP + 1700, POP + 2200);
      const hd = tilt + shake - 0.25 * startle + 0.12 * daze * sin(t / 230) + 0.25 * daze - 0.3 * sol, [lx0, ly0] = look(x, -150, face), droop = 0.7 * daze + 0.12 * sin(ph) * (t < SQ ? 1 : 0), cz = cos(hd), sz = sin(hd);
      shade(g, x, 40, -y);
      at(g, x, y - 7 * H, 0, () => mammal(g, ROO, { ph, step, lean: -0.14 * H + 0.16 * daze - 0.1 * startle, crouch: 0.45 * daze, head: hd, ear: startle - 0.9 * H - 0.5 * daze - flinch, tail: 0.25 + 0.3 * startle + 0.25 * H + 0.2 * sin(t / 240), puff: max(puff, t < SQ ? 0.25 + 0.12 * sin(t / 140) : 0),
        open: H > 0.3 ? 0 : daze > 0.3 ? 0.55 : startle > 0.3 ? 1.4 : flinch > 0.3 ? 0 : blink(t, 7), lx: t >= HI && t < POP + 250 ? 0.4 : lx0, ly: t >= HI && t < POP + 250 ? -0.2 : ly0, brow: H,
        lips: () => at(g, -3, 0, droop, () => trumpet(g, t / 90)), reachN: [2.6 + 52 * cz + 4 * sz, -111 + 52 * sz - 4 * cz + 30 * daze], armF: 1.7 - 0.5 * daze + sol * sin(t / 45), bendF: -0.9,
        top: popped ? undefined : () => at(g, 0, -7 * H ** 3 - 6 * startle, sin(t / 17) * 0.12 * H ** 3 - 0.2 * startle, () => shako(g, '#e5484d')) }), face, 1);
      const bx = x + (40 + 66 * cz) * face, by = y - 118 + 66 * sz;
      if (tick && beat % 3 === 2) fx(F, NOTE, bx, by, 1, 150, PAPER, { dir: -0.6, fan: 0.4, life: 1.2, r: 7.5 });
      if (t >= HI + 300 && t < POP && floor(t / 150) !== floor(was / 150)) fx(F, NOTE, bx, by, 1, 120 + 260 * H, ['#ff4d5e', '#ff7ac0', '#ffc21a'], { dir: -1.0 - 0.4 * H, fan: 0.12, life: 0.9, r: 5 + 3 * H, cap: 90 });
      if (on(POP)) { fx(F, PUFF, x + 10, -200, 7, 200, ['#ffffff', '#e9e2d6'], { life: 0.5, r: 10 }); fx(F, STAR, x + 10, -200, 9, 360, GOLD, { life: 0.7, r: 7 }); }
      if (popped && hatU < 1) at(g, hatX, hatY, -hatU * 4 * PI, () => at(g, 0, 18, 0, () => shako(g, '#e5484d')));
    }
    for (let i = 0; i < 4; i++) if (on(st.solo[i] + 20)) fx(F, NOTE, st.x[i], -150, 7, 300, PAPER, { fan: 1.1, life: 1.2, r: 7.5 });
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip, BD.Z);
    for (let i = 0; i < 4; i++) if (!isNaN(st.x[i]) && near(X, Y, st.x[i], -85, 85) && t - st.solo[i] > 800) { st.solo[i] = t; s.sound('jingle'); return true; }
    return false;
  },
});

/* ================================================================== *
 * 3. The rally (a quokka and a wombat, a net of tinsel, a red bauble for a ball, a koala umpire asleep in its high chair, two frogs watching)
 *    The rally gets faster and faster, the frogs' heads going left, right, left, right, until the wombat winds up for an almighty smash:
 *    the bauble goes straight up off the top of the screen. Everyone looks up. A long wait. A shrug; they start to walk off...
 *    and it comes down on the umpire's head, which does not wake up.
 *    Touch the ball in play: a smash that spins the next player round. Touch the umpire: it snores a big bubble.
 * ================================================================== */
const TN = { Z: 1.25, MS: 15900, SM: 8530, SHRUG: 11000, WALK: 11950, DOWN: 12900, BONK: 13220, OUT: 14800 } as const, HT = [1700, 2450, 3150, 3800, 4400, 4950, 5450, 5900, 6300, 6650, 6950, 7200, 7430, 8530] as const;
const racquet = (g: G): void => { cap(g, 0, 0, 22, 0, 5, '#e5484d'); g.beginPath(); g.ellipse(40, 0, 20, 15, 0, 0, TAU); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill(); g.strokeStyle = INK; g.lineWidth = 7; g.stroke(); g.strokeStyle = '#2f8dff'; g.lineWidth = 3.2; g.stroke(); g.strokeStyle = 'rgba(50,60,90,.55)'; g.lineWidth = 1.1; g.beginPath(); for (const d of [-8, 0, 8]) { g.moveTo(40 + d, -13); g.lineTo(40 + d, 13); g.moveTo(24, d * 0.8); g.lineTo(56, d * 0.8); } g.stroke(); };
/** a frog sitting, facing us, about 50 tall: its head and eyes turn to lx, ly */
const frog = (g: G, lx: number, ly: number, open: number, gape = 0): void => {
  g.lineJoin = 'round'; g.lineCap = 'round'; for (const d of [-1, 1]) { ell(g, d * 22, -5, 12, 5.5); fs(g, '#4aa63a', 2.2); }
  ell(g, 0, -18, 27, 18); fs(g, '#5fbf4a'); g.fillStyle = '#dff3b0'; ell(g, 0, -13, 17, 11); g.fill();
  at(g, lx * 6, -32 + ly * 4, lx * 0.14, () => { for (const d of [-1, 1]) { ell(g, d * 13, -12, 10.5, 10.5); fs(g, '#6fce58', 2.4); } ell(g, 0, 0, 25, 15); fs(g, '#6fce58'); for (const d of [-1, 1]) eye(g, d * 13, -13, 7.6, open, lx, ly); g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-15, 3); g.quadraticCurveTo(0, 9 + gape * 3, 15, 3); if (gape > 0.1) { g.quadraticCurveTo(0, 9 + gape * 16, -15, 3); g.fillStyle = '#7a1f2b'; g.fill(); } g.stroke(); });
};
const bauble = (g: G, spin: number): void => { at(g, 0, 0, spin, () => { rr(g, -4, -16, 8, 7, 2); fs(g, '#ffc21a', 1.8); }); ell(g, 0, 0, 11.5, 11.5); fs(g, '#e5484d', 2.4); g.fillStyle = 'rgba(255,255,255,.75)'; ell(g, -4, -4.5, 3.6, 2.6, -0.6); g.fill(); };
type Look = (x: number, y: number, tx: number, ty: number, face: number) => [number, number];
const lookTo: Look = (x, y, tx, ty, face) => { const d = hypot(tx - x, ty - y) || 1; return [((tx - x) / d) * face, (ty - y) / d]; };
interface Ten { flip: boolean; fx: Fx[]; prev: number; sm: number; who: number; spinT: number; bub: number; bx: number; by: number; cx: number }
const rally = act<Ten>({
  id: 'fz-tennis', kind: 'xmas', modes: ['page'], ms: TN.MS, phone: false,
  start: () => { const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, sm: -1e9, who: -1, spinT: -1e9, bub: -1e9, bx: NaN, by: 0, cx: NaN }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), W = ground(s, st.flip, TN.Z), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx; st.prev = t;
    const { SM, SHRUG, WALK, DOWN, BONK, OUT } = TN, X0 = W - 330, QX = X0 - 150, WX = X0 + 150, CY = -84;
    const setY = (u: number): number => (1 - outE(seg(t, u, u + 600))) * 330 + inE(seg(t, OUT + u * 0.5, OUT + 800 + u * 0.5)) * 340;
    /* ---- the ball ---- */
    let bx = QX - 14, by = -74, streak = 0, inPlay = false;
    if (t < HT[0]) by = -74 - 30 * io(seg(t, 1000, 1250)) - 105 * hump(seg(t, 1250, 1740)) + setY(120);
    else if (t < SM) { let i = 0; while (i < 12 && t >= HT[i + 1]) i++; const dur = HT[i + 1] - HT[i], u = (t - HT[i]) / dur, q = i % 2 === 0, arc = i === 12 ? 250 : 38 + dur * 0.14; bx = mix(q ? QX : WX, q ? WX : QX, u); by = mix(q ? -104 : -100, q ? -100 : -104, u) - arc * 4 * u * (1 - u); inPlay = true; }
    else if (t < DOWN) { bx = WX - 6; by = -100 - 3.9 * (t - SM); streak = 1; }
    else if (t < BONK) { bx = X0 + 8; by = mix(-1180, CY - 122, (t - DOWN) / (BONK - DOWN)); streak = -1; }
    else { let tau = (t - BONK) / 1000, x = X0 + 8, y = CY - 122, vx = 200, vy = -540; const G0 = 1700;
      for (let n = 0; n < 8; n++) { const T = (-vy + sqrt(vy * vy + 2 * G0 * (-12 - y))) / G0; if (tau < T) { x += vx * tau; y += vy * tau + 0.5 * G0 * tau * tau; break; } x += vx * T; y = -12; vy = -(vy + G0 * T) * 0.56; vx *= 0.72; tau -= T; if (abs(vy) < 70) { x += (vx * (1 - exp(-tau * 3))) / 3; break; } }
      bx = x; by = y + setY(120); }
    st.bx = inPlay ? bx : NaN; st.by = by; st.cx = X0;
    const upLook = hold(t, SM + 200, SM + 450, SHRUG - 250, SHRUG), startle = hold(t, BONK + 60, BONK + 200, OUT + 300, OUT + 600), dip = t < BONK ? 0 : exp(-(t - BONK) / 170) * 0.55 + ring(t, BONK, 0.016, 0.004) * 0.12;
    /* ---- the umpire in its high chair ---- */
    at(g, X0, setY(0), 0, () => {
      shade(g, 0, 60); for (const d of [-1, 1]) cap(g, d * 46, -2, d * 30, CY + 2, 6, '#1fae6a'); for (const y of [-28, -56]) cap(g, -43 + (y / CY) * 16, y, 43 - (y / CY) * 16, y, 5, '#1fae6a'); cap(g, -34, CY + 2, -40, CY - 52, 6, '#1fae6a'); cap(g, -40, CY + 4, 40, CY + 4, 8, '#f4f4f0');
      const tb = t - st.bub, big = tb >= 0 && tb < 900, since = t - max(st.bub + 900, t >= BONK ? BONK + 250 : 0), rB = big ? 6 + 34 * outE(tb / 900) : 5 + 11 * (0.5 - 0.5 * cos((since * TAU) / 1900)) * seg(since, 0, 300);
      at(g, 0, CY, 0, () => mammal(g, KOALA, { lean: 0.04 + 0.02 * sin(t / 950), head: 0.26 + 0.05 * sin(t / 950) + dip, open: 0, ear: -dip * 2, armN: 0.5, armF: 0.2, bendN: 0.9, mouth: 0 }));
      if (t < BONK || t > BONK + 250) { const nx = 43 + rB * 0.8, ny = CY - 62 + 7 * sin(t / 950) + rB * 0.2; ell(g, nx, ny, rB, rB * (1 + 0.05 * sin(t / 90))); g.fillStyle = 'rgba(160,215,250,.5)'; g.fill(); g.strokeStyle = '#3d8fd0'; g.lineWidth = 2.2; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.beginPath(); g.arc(nx, ny, rB * 0.62, PI * 1.1, PI * 1.45); g.stroke(); }
    });
    if (on(st.bub + 900)) fx(F, DROP, X0 + 76, CY - 56, 9, 260, WATER, { life: 0.6, r: 4.5 });
    if (on(BONK)) { fx(F, DROP, X0 + 50, CY - 62, 6, 220, WATER, { life: 0.5, r: 4 }); fx(F, STAR, X0 + 8, CY - 116, 12, 420, GOLD, { life: 0.8, r: 8 }); fx(F, PUFF, X0 + 8, CY - 112, 4, 120, ['#ffffff', '#e9e2d6'], { life: 0.4, r: 8 }); }
    /* ---- the players ---- */
    for (const p of [0, 1] as const) {
      const sp = p ? WOMBAT : QUOKKA, dir = p ? -1 : 1, home = p ? X0 + 208 : X0 - 208; let Tp = -1e9, Tn = 1e9; for (let i = p; i < HT.length; i += 2) { if (HT[i] <= t) Tp = HT[i]; else { Tn = HT[i]; break; } }
      const wind = seg(t, Tn - 240, Tn - 70) * (1 - seg(t, Tn - 40, Tn + 10)), follow = seg(t, Tp - 40, Tp + 10) * (1 - seg(t, Tp + 70, Tp + 330)), big = p === 1 && t < SM ? io(seg(t, 7520, 8400)) : 0, serve = p === 0 ? hold(t, 1000, 1250, 1640, 1700) : 0;
      const spinU = p === 1 ? seg(t, SM + 30, SM + 850) : 0, tapU = st.who === p ? seg(t, st.spinT, st.spinT + 650) : 0, dizzy = p === 1 ? hold(t, SM + 500, SM + 850, SM + 1150, SM + 1500) : 0;
      const away = io(seg(t, WALK, WALK + 220)) * (1 - io(seg(t, BONK + 130, BONK + 330))), wu = seg(t, WALK + 150, DOWN - 80), walking = wu > 0 && wu < 1;
      const face = dir * cos(PI * away) * cos(TAU * 2 * outE(spinU)) * cos(TAU * io(tapU)), up = hold(t, SM + 250 + p * 700, SM + 520 + p * 700, SHRUG - 250, SHRUG), shrug = hold(t, SHRUG + p * 120, SHRUG + 260 + p * 120, SHRUG + 720, WALK), aid = hold(t, SM + 1500 + p * 500, SM + 1800 + p * 500, SHRUG - 300, SHRUG - 50);
      const x = home - dir * 70 * io(wu) + (inPlay ? dir * 14 * (follow - wind) : 0), y = setY(60 + p * 80) - 48 * follow * (1 - follow) - 6 * shrug, fs0 = face >= 0 ? 1 : -1;
      const [lx, ly] = up > 0.3 ? [0.2, -1] : startle > 0.3 ? lookTo(x, -100, X0, -190, fs0) : t < SM ? lookTo(x, -100, bx, by, fs0) : [0.7, 0.1];
      const arm = 1.35 - 2.1 * wind + 1.35 * follow - big * 1.6 - TAU * 2 * big * big - 0.5 * serve + (t >= SM && p === 1 ? 2 * spinU * (1 - spinU) : 0);
      shade(g, x, sp.W + 8, -y);
      at(g, x, y, 0, () => mammal(g, sp, { ph: (t * TAU) / 620, step: walking ? 1 : 0, lean: 0.1 - 0.16 * wind + 0.24 * follow - 0.22 * big - 0.14 * up + 0.3 * dizzy * sin(t / 120), crouch: cl(0.3 * wind + 0.6 * big + 0.25 * (inPlay ? 1 : 0)), head: -0.5 * up - 0.12 * wind + 0.2 * dizzy * sin(t / 90) - 0.2 * startle,
        ear: -follow + startle + 0.5 * up, tail: 0.3 + follow, open: dizzy > 0.4 ? 0.5 : startle > 0.3 || big > 0.9 ? 1.4 : blink(t, 8 + p), lx, ly, brow: big + 0.5 * wind - 0.6 * up, mouth: follow > 0.3 ? 0.8 : shrug > 0.4 ? 0 : startle > 0.3 ? 0.7 : up > 0.5 ? 0.35 : 0.12, sad: 0.5 * shrug,
        armN: mix(arm, 1.15, shrug), bendN: mix(0.45 - 0.7 * wind - 0.3 * follow, 1.25, shrug), armF: mix(0.3 + 0.9 * wind - 0.5 * follow + 1.6 * serve, -1.0, shrug), bendF: mix(-0.5, -1.4, shrug), reachF: aid > 0.05 ? (p ? [mix(18, 12 + 4 * sin(t / 70), aid), mix(-52, -121, aid)] : [mix(16, 27, aid), mix(-50, -113, aid)]) : undefined, held: () => racquet(g) }), face * 1.1, 1.1);
      if (on(Tp + 1) && Tp > 0 && Tp < SM) fx(F, SPARK, p ? WX : QX, -94, 3, 150, GOLD, { life: 0.35, r: 6, cap: 50 });
      if (p === 1 && dizzy > 0.2) for (let k = 0; k < 3; k++) { const a = t / 150 + (k * TAU) / 3; starPath(g, x + cos(a) * 30, y - 128 + sin(a) * 8, 6.5 * dizzy, a); fs(g, '#ffc21a', 1.4, '#8a5a00'); }
    }
    if (on(SM)) { fx(F, STAR, WX, -92, 16, 520, GOLD, { life: 0.9, r: 9 }); fx(F, PUFF, WX, -92, 6, 200, ['#ffffff', '#e9e2d6'], { life: 0.5, r: 11 }); }
    /* ---- the net: two candy canes and a swag of tinsel ---- */
    at(g, X0, setY(200), 0, () => { for (const [dx, dy] of [[-13, -9], [13, 0]] as const) { cap(g, dx, dy - 1, dx, dy - 66, 6, '#ffffff'); g.strokeStyle = '#e5484d'; g.lineWidth = 6; g.lineCap = 'butt'; g.setLineDash([7, 8]); g.beginPath(); g.moveTo(dx, dy - 1); g.lineTo(dx, dy - 66); g.stroke(); g.setLineDash([]); }
      g.lineCap = 'round'; for (const [c, o2, lw] of [['#1fae6a', 0, 9], ['#ffd23f', 3, 3]] as const) { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash([3, 4]); g.lineDashOffset = -o2 - t / 160; g.beginPath(); for (let r = 0; r < 4; r++) { g.moveTo(-13, -72 + r * 16); g.quadraticCurveTo(0, -56 + r * 16 + 2 * sin(t / 300 + r), 13, -63 + r * 16); } g.stroke(); } g.setLineDash([]); g.lineDashOffset = 0; });
    /* ---- the ball ---- */
    const fire = inPlay && t - st.sm < 900;
    if (by < 40) { if (!streak) shade(g, bx, 12, -by, 0.14);
      at(g, bx, by, 0, () => { if (streak) { g.fillStyle = 'rgba(229,72,77,.35)'; g.beginPath(); g.moveTo(-9, 0); g.lineTo(0, streak * 130); g.lineTo(9, 0); g.closePath(); g.fill(); g.scale(0.8, 1.5); } if (fire) { g.fillStyle = '#ff9f1a'; twinkle(g, 0, 0, 30 + 6 * sin(t / 30)); g.fillStyle = '#fff3a8'; twinkle(g, 0, 0, 18); } bauble(g, bx / 14); }); }
    if (fire && floor(t / 40) !== floor(was / 40)) fx(F, SPARK, bx, by, 1, 60, GOLD, { life: 0.4, r: 7, cap: 70 });
    /* ---- the frogs, in front: their heads go with the ball, up after it, to the umpire when it comes down, then with the ball again ---- */
    for (const d of [-1, 1]) { const fxx = X0 + d * 98; let lx = 0, ly = -upLook;
      if (t < SM || t >= BONK + 500) { const [a, b] = lookTo(fxx, -40, t < HT[0] ? QX : bx, by, 1); lx = cl(a * 1.6, -1, 1); ly = b; } else if (t >= BONK) [lx, ly] = lookTo(fxx, -40, X0, -190, 1);
      at(g, fxx, setY(260 + d * 40) + 2, 0, () => { shade(g, 0, 30); frog(g, lx, ly, blink(t, 11 + d), t >= BONK + 80 && t < BONK + 900 ? 0.8 : 0); }, 1.2); }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip, TN.Z);
    if (!isNaN(st.bx) && near(X, Y, st.bx, st.by, 95) && t - st.sm > 500) { let n = 0; while (n < HT.length - 1 && HT[n] <= t) n++; st.sm = t; st.who = n % 2; st.spinT = HT[n] + 40; s.sound('pop'); return true; }
    if (!isNaN(st.cx) && near(X, Y, st.cx + 10, -160, 85) && t - st.bub > 1300 && t > 800 && t < TN.OUT) { st.bub = t; s.sound('found'); return true; }
    return false;
  },
});

/* ================================================================== *
 * 4. The gingerbread siege (two painted toy knights on round bases, a catapult, a gingerbread castle and its two defenders, and a very small dragon)
 *    The knights wheel the catapult up and fling marshmallows; the defenders bat them back with candy canes, one onto the captain's helmet.
 *    A measuring tape and a pair of dice roll out (the range is checked very seriously). The big shot knocks the tower's gumdrop off. Nothing happens.
 *    The drawbridge creaks down... and a tiny dragon trots out, toasts the marshmallows on the catapult with one puff, and both sides sit down to eat them.
 *    Touch the catapult: it fires early. Touch the castle: icing snow shakes off.
 * ================================================================== */
const SG = { Z: 1.3, MS: 17000, IN: 1600, F1: 2150, F2: 3300, TAPE: 5350, DICE: 6200, BACK: 7550, WIND: 7800, F3: 8550, HIT: 9550, BR: 10250, DOWN: 11400, DRAG: 11900, AT: 13000, PUFF: 13450, SIT: 13850, OUT: 16200 } as const;
const GB = '#c98445', STEEL = '#cfd7e3';
const mallow = (g: G, toast = 0): void => { rr(g, -9.5, -7.5, 19, 15, 5.5); fs(g, '#ffffff', 2.2); g.fillStyle = '#f3dfe6'; g.fillRect(-7, 1.5, 14, 3.5); if (toast > 0.02) { g.globalAlpha = toast; rr(g, -9.5, -7.5, 19, 15, 5.5); g.fillStyle = '#d99a4a'; g.fill(); g.fillStyle = '#8a4f1c'; ell(g, -3, -2, 4, 2.6); g.fill(); ell(g, 4, 2.5, 2.6, 1.8); g.fill(); g.globalAlpha = 1; rr(g, -9.5, -7.5, 19, 15, 5.5); g.strokeStyle = INK; g.lineWidth = 2.2; g.stroke(); } };
interface KO { c: string; plume: string; shield?: number; lx?: number; open?: number; sword?: number; mm?: number }
/** a painted toy knight on its round base, about 115 tall with its plume: it faces right, and it is stiff (the caller tilts and hops it) */
const knight = (g: G, o: KO): void => {
  const sh = o.shield ?? 0, sa = o.sword ?? 0, lx = o.lx ?? 0.5; g.lineJoin = 'round'; g.lineCap = 'round';
  ell(g, 0, -5, 28, 8); fs(g, '#2a2e3a'); g.fillStyle = '#566076'; ell(g, 0, -7.5, 24, 5.5); g.fill();
  for (const d of [-1, 1]) limb(g, d * 7, -36, d * 8, -22, d * 9 + 2, -12, 9, '#aab4c4');
  const hx = mix(-15, 20, sa), hy = mix(-62, -66, sa), r = mix(-0.35, 0.55, sa); limb(g, -6, -58, mix(-17, 6, sa), -50, hx, hy, 8, '#aab4c4');
  cap(g, hx, hy, hx + 34 * sin(r), hy - 34 * cos(r), 4, '#e4eaf1'); cap(g, hx - 6 * cos(r), hy - 6 * sin(r), hx + 6 * cos(r), hy + 6 * sin(r), 4, '#ffc21a'); if (o.mm) at(g, hx + 34 * sin(r), hy - 34 * cos(r), r, () => mallow(g, 1), o.mm);
  rr(g, -15, -68, 30, 38, 7); fs(g, o.c); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(-3, -66.5, 6, 31); g.fillStyle = '#5a3a1a'; g.fillRect(-14, -45, 28, 5);
  g.beginPath(); g.moveTo(0, -95); g.quadraticCurveTo(-6, -118, -24, -108); g.quadraticCurveTo(-13, -105, -9, -94); g.closePath(); fs(g, o.plume, 2.2);
  rr(g, -14, -97, 29, 31, 10); fs(g, STEEL); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-8, -90); g.lineTo(-8, -76); g.stroke(); rr(g, -3, -87, 19, 8.5, 3); g.fillStyle = INK; g.fill();
  if ((o.open ?? 1) > 0.3) { g.fillStyle = '#fff'; for (const x of [3, 10.5]) { ell(g, x + lx * 1.6, -82.8, 2.3, 2.3); g.fill(); } }
  const sx = 15 + 5 * sh, sy = -44 - 26 * sh; limb(g, 4, -58, 13, -50 - 8 * sh, sx, sy, 9, '#aab4c4');
  at(g, sx + 3, sy + 2, 0.06, () => { g.beginPath(); g.moveTo(-15, -21); g.lineTo(15, -21); g.lineTo(15, 2); g.quadraticCurveTo(13, 17, 0, 24); g.quadraticCurveTo(-13, 17, -15, 2); g.closePath(); fs(g, '#f4f4f0'); g.strokeStyle = o.c; g.lineWidth = 6; g.beginPath(); g.moveTo(-9, -10); g.lineTo(0, 0); g.lineTo(9, -10); g.stroke(); });
};
interface GO { bat?: number; lx?: number; ly?: number; mouth?: number; open?: number; mm?: number }
/** a gingerbread defender, about 75 tall, facing right, with a candy cane in its near hand (`bat`: its angle from hanging down, forwards and up) */
const ginger = (g: G, o: GO): void => {
  const a = o.bat ?? 2.6, lx = o.lx ?? 0.5, ly = o.ly ?? 0; g.lineJoin = 'round'; g.lineCap = 'round';
  for (const d of [-1, 1]) limb(g, d * 6, -24, d * 8, -13, d * 10, -5, 11, GB);
  limb(g, -10, -42, -19, -37, -25, -31, 9, GB); rr(g, -13, -48, 26, 28, 9); fs(g, GB);
  g.fillStyle = '#e5484d'; ell(g, 1, -40, 3, 3); g.fill(); g.fillStyle = '#1fae6a'; ell(g, 1, -31, 3, 3); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-9, -23); g.quadraticCurveTo(-4.5, -27, 0, -23); g.quadraticCurveTo(4.5, -19, 9, -23); g.stroke();
  ell(g, 1, -62, 16, 15); fs(g, GB); eye(g, 2, -64, 4.2, o.open ?? 1, lx, ly); eye(g, 11, -64, 3.8, o.open ?? 1, lx, ly); g.fillStyle = '#f29aa0'; ell(g, -5, -58, 3, 2.2); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(1, -56); g.quadraticCurveTo(7, -52 + 5 * (o.mouth ?? 0), 13, -56); g.stroke();
  const hx = 9 + 17 * sin(a), hy = -42 + 17 * cos(a); limb(g, 9, -42, 9 + 9 * sin(a - 0.4), -42 + 9 * cos(a - 0.4), hx, hy, 9, GB);
  at(g, hx, hy, PI / 2 - a - 0.25, () => { g.beginPath(); g.moveTo(-6, 0); g.lineTo(30, 0); g.arc(30, 8, 8, -PI / 2, PI * 0.6); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#e5484d'; g.setLineDash([5, 6]); g.lineCap = 'butt'; g.stroke(); g.setLineDash([]); g.lineCap = 'round'; if (o.mm) at(g, 34, 15, 0, () => mallow(g, 1), o.mm); });
};
/** a very small dragon, about 60 tall, facing right */
const dragonet = (g: G, t: number, o: { ph: number; step: number; puff: number; inhale: number; open: number; happy?: boolean }): void => {
  const GR = '#3fb86a', inh = o.inhale, wag = 5 * sin(t / 140); g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-12, -16); g.quadraticCurveTo(-38, -4 + wag, -48, -24 + wag); g.strokeStyle = INK; g.lineWidth = 11; g.stroke(); g.strokeStyle = GR; g.lineWidth = 6.5; g.stroke(); g.beginPath(); g.moveTo(-48, -36 + wag); g.lineTo(-58, -22 + wag); g.lineTo(-44, -20 + wag); g.closePath(); fs(g, GR, 2.2);
  for (const [x, p] of [[-8, PI], [8, 0]] as const) limb(g, x, -14, x + sin(o.ph + p) * 3 * o.step, -9, x + sin(o.ph + p) * 7 * o.step, -4 - max(0, cos(o.ph + p)) * 6 * o.step, 8, '#2f9a55');
  at(g, -6, -34, 0.5 * sin(t / 90) * (0.3 + o.step), () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, -20); g.quadraticCurveTo(-17, -10, -20, -4); g.quadraticCurveTo(-11, -6, -9, 2); g.closePath(); fs(g, '#9be3b3', 2.2); });
  ell(g, 0, -23 - 2 * inh, 17 + 4 * inh, 15 + 2 * inh); fs(g, GR); g.fillStyle = '#fff3b0'; ell(g, 6, -19 - 2 * inh, 10 + 3 * inh, 10); g.fill();
  at(g, 12, -37 - 3 * inh, -0.45 * inh + 0.12 * o.puff, () => {
    if (o.puff > 0.02) { const L = 84 * o.puff, f = sin(t / 23) * 5; g.beginPath(); g.moveTo(24, -6); g.quadraticCurveTo(24 + L * 0.5, -24 - f, 24 + L, -4 + f); g.quadraticCurveTo(24 + L * 0.6, 4, 24 + L * 0.85, 12 - f); g.quadraticCurveTo(24 + L * 0.4, 12, 24, 0); g.closePath(); fs(g, '#ff8a1a', 2.2, '#b3470a'); g.beginPath(); g.moveTo(26, -4); g.quadraticCurveTo(24 + L * 0.4, -12 - f * 0.5, 24 + L * 0.7, -2); g.quadraticCurveTo(24 + L * 0.4, 6, 26, -1); g.closePath(); g.fillStyle = '#ffe36b'; g.fill(); }
    for (const x of [-2, 7]) { g.beginPath(); g.moveTo(x - 3, -17); g.lineTo(x - 1, -27); g.lineTo(x + 4, -17); g.closePath(); fs(g, '#fff3b0', 2); }
    ell(g, 5, -8, 14, 12); fs(g, GR); ell(g, 18, -4, 9.5, 7.5); fs(g, GR, 2.4); g.fillStyle = INK; ell(g, 23, -7, 1.6, 1.6); g.fill();
    eye(g, 7, -11, 5.2, o.open, 0.6, 0, o.happy); if (o.puff > 0.02 || inh > 0.5) { g.fillStyle = '#7a1f2b'; ell(g, 21, 0, 4.5, 3.5 + 2 * o.puff); g.fill(); } else smile(g, 17, -1, 10, 0);
  });
};
const die = (g: G, n: number): void => { rr(g, -11, -11, 22, 22, 5); fs(g, '#fffdf5', 2.4); g.fillStyle = '#d7263d'; for (const [x, y] of n === 6 ? [[-5, -6], [5, -6], [-5, 0], [5, 0], [-5, 6], [5, 6]] : [[-5.5, -5.5], [5.5, -5.5], [0, 0], [-5.5, 5.5], [5.5, 5.5]]) { ell(g, x, y, 2.3, 2.3); g.fill(); } };
interface Siege { flip: boolean; fx: Fx[]; prev: number; early: number; shake: number; kx: number; cx: number }
const siege = act<Siege>({
  id: 'fz-siege', kind: 'xmas', modes: ['page'], ms: SG.MS, phone: false,
  start: () => { const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, early: -1e9, shake: -1e9, kx: NaN, cx: NaN }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), W = ground(s, st.flip, SG.Z), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx; st.prev = t;
    const { IN, F1, F2, TAPE, DICE, BACK, WIND, F3, HIT, BR, DOWN, DRAG, AT, PUFF, SIT, OUT } = SG, CX = W - 250, KX = CX - 410; st.kx = KX; st.cx = CX;
    const sink = inE(seg(t, OUT, SG.MS - 60)) * 320, cy = (1 - outE(seg(t, 0, 700))) * 320 + sink, inU = 1 - (1 - seg(t, 150, IN)) ** 1.7, ox = -(1 - inU) * 640;
    const shk = ring(t, st.shake, 0.06, 0.006) * 3.5 + ring(t, HIT, 0.06, 0.008) * 2.5, bU = seg(t, BR, DOWN), bridge = (bU >= 1 ? 1 : (floor(bU * 4) + outE(seg((bU * 4) % 1, 0, 0.55))) / 4) - 0.05 * abs(ring(t, DOWN, 0.03, 0.009));
    const toast = seg(t, PUFF + 60, PUFF + 420), sit = io(seg(t, SIT, SIT + 500)), fear = hold(t, BR + 150, BR + 500, PUFF + 500, PUFF + 900), munch = sit * (0.5 + 0.5 * sin(t / 110));
    /* ---- the dragon's road: out of the gate, along the bridge, up to the catapult ---- */
    const dU = seg(t, DRAG, AT), dX = mix(CX + 26, KX + 128, io(dU)), dY = -8 * seg(dX, CX - 78, CX - 60) + sink, inhale = hold(t, AT + 80, PUFF - 60, PUFF, PUFF + 80), flame = hold(t, PUFF, PUFF + 90, PUFF + 380, PUFF + 520);
    const dragon = (): void => { shade(g, dX, 24); at(g, dX, dY - 5 * abs(sin(dU * PI * 9)) * (dU < 1 ? 1 : 0), 0, () => dragonet(g, t, { ph: dU * PI * 18, step: dU > 0 && dU < 1 ? 1 : 0, puff: flame, inhale, open: blink(t, 13), happy: sit > 0.5 }), -1.1, 1.1); };
    if (t >= DRAG && dX > CX - 4) dragon();
    /* ---- the defenders on the wall, and on their way down ---- */
    const def = (i: number): void => {
      const B = (i ? F2 : F1) + 900, wx = CX + 52 + 60 * i, gx = KX + 205 + 58 * i, jU = seg(t, SIT + i * 140, SIT + 620 + i * 140), x = mix(wx, gx, io(jU)), y = mix(-96 + cy, sink, jU * jU) - 150 * jU * (1 - jU);
      const bat = 1.45 + 1.6 * seg(t, B - 420, B - 90) * (1 - seg(t, B - 40, B)) - 0.7 * seg(t, B - 40, B + 20) * (1 - seg(t, B + 160, B + 520)), peer = hold(t, TAPE + 200, TAPE + 550, WIND - 200, WIND) + hold(t, BR + 300, BR + 700, SIT - 200, SIT), gasp = hold(t, HIT, HIT + 100, HIT + 900, HIT + 1200);
      const cheer = hump(seg(t, B + 150, B + 700)), [lx, ly] = gasp > 0.3 ? [-0.8, -0.8] : peer > 0.3 ? [0.6, 0.8] : t > HIT + 1200 && t < BR ? [i ? -1 : 1, 0] : [0.7, 0];
      if (jU > 0) shade(g, x, 22, -(y - sink));
      at(g, x + shk * (jU > 0 ? 0 : 1), y - 14 * cheer - 12 * gasp * (jU > 0 ? 0 : 1) + 5 * peer - 4 * munch * (jU >= 1 ? 1 : 0), -0.22 * peer * (1 - jU), () => ginger(g, { bat: jU >= 1 ? 2.5 + 0.15 * munch : bat, lx, ly, open: gasp > 0.3 ? 1.4 : blink(t, 20 + i), mouth: cheer > 0.2 || sit > 0.5 ? 1 : gasp > 0.3 ? -1 : 0.3, mm: jU >= 1 ? over(seg(t, SIT + 820 + i * 140, SIT + 1050 + i * 140)) : 0 }), -1.25, 1.25);
    };
    if (t < SIT + 300) { def(0); def(1); }
    /* ---- the castle ---- */
    at(g, CX + shk, cy, 0, () => {
      shade(g, 115, 150); g.lineJoin = 'round'; g.lineCap = 'round';
      g.strokeStyle = '#e9e2d6'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(4, -92); g.lineTo(4 - 72 * sin((PI / 2) * bridge), -72 * cos((PI / 2) * bridge) * 0.98 - 6); g.stroke();
      at(g, 4, -2, (-PI / 2) * bridge, () => { rr(g, -5, -74, 10, 74, 3); fs(g, '#6b3d22'); g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([3, 9]); g.beginPath(); g.moveTo(-5, -66); g.lineTo(-5, -6); g.stroke(); g.setLineDash([]); });
      rr(g, 150, -128, 80, 132, 4); fs(g, '#b06a32'); for (let i = 0; i < 3; i++) { rr(g, 150 + i * 29, -144, 22, 18, 3); fs(g, '#b06a32'); }
      g.beginPath(); g.moveTo(144, -140); g.lineTo(190, -176); g.lineTo(236, -140); g.closePath(); fs(g, '#e5484d'); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(148 + i * 22, -140); g.quadraticCurveTo(159 + i * 22, -130, 170 + i * 22, -140); } g.stroke();
      g.fillStyle = '#3a2314'; rr(g, 178, -118, 24, 32, 11); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
      rr(g, 0, -100, 232, 106, 4); fs(g, '#c07a3e'); for (let i = 0; i < 4; i++) { rr(g, 6 + i * 37, -118, 23, 19, 3); fs(g, '#c07a3e'); }
      g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i < 9; i++) { g.moveTo(4 + i * 25, -99); g.quadraticCurveTo(16.5 + i * 25, -86 - (i % 2) * 5, 29 + i * 25, -99); } g.stroke();
      for (const [x, y, c] of [[40, -62, '#e5484d'], [84, -72, '#2f8dff'], [128, -58, '#ffc21a'], [62, -30, '#1fae6a'], [108, -34, '#ff7ac0'], [196, -92, '#ffc21a'], [176, -52, '#1fae6a'], [210, -40, '#e5484d']] as const) { ell(g, x, y, 6.5, 6.5); fs(g, c, 2); g.fillStyle = 'rgba(255,255,255,.7)'; ell(g, x - 2, y - 2, 2, 1.6); g.fill(); }
      g.fillStyle = '#3a2314'; rr(g, -1, -76, 11, 76, 3); if (bridge > 0.05) g.fill();
      if (t < HIT) { g.beginPath(); g.ellipse(190, -176, 14, 17, 0, PI, TAU); g.closePath(); fs(g, '#1fae6a'); g.fillStyle = '#fff'; for (const [x, y] of [[-6, -8], [3, -11], [7, -4], [-2, -3]] as const) { ell(g, 190 + x, -176 + y, 1.4, 1.4); g.fill(); } }
    });
    if (on(st.shake + 30)) { fx(F, PUFF, CX + 60, -112, 6, 120, SNOW, { dir: PI / 2, fan: 1.2, life: 0.9, r: 8 }); fx(F, PUFF, CX + 190, -156, 6, 130, SNOW, { dir: PI / 2, fan: 1.3, life: 0.9, r: 8 }); }
    if (on(DOWN)) fx(F, PUFF, CX - 60, -6, 7, 130, ['#e9e2d6', '#d9d0c0'], { fan: 1.4, life: 0.6, r: 9 });
    /* ---- the tape and the dice ---- */
    const flee = io(seg(t, DRAG + 250, DRAG + 1000)), capX = KX + 108 + ox - 260 * flee + 205 * io(seg(t, SIT + 200, SIT + 850)), aX = KX - 96 + ox - 60 * flee + 126 * io(seg(t, SIT + 100, SIT + 750));
    const tapeU = outE(seg(t, TAPE, TAPE + 800)) * (1 - inE(seg(t, BACK, BACK + 230)));
    if (tapeU > 0.01) { const x0 = capX + 30, x1 = mix(x0, CX - 8, tapeU); g.lineCap = 'butt'; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, -38); g.quadraticCurveTo((x0 + x1) / 2, -30 + 10 * tapeU, x1, -36); g.stroke(); g.strokeStyle = '#ffd23f'; g.lineWidth = 6; g.stroke(); g.strokeStyle = INK; g.lineWidth = 1.6; g.setLineDash([1.6, 9]); g.stroke(); g.setLineDash([]); g.lineCap = 'round'; cap(g, x1, -42, x1, -30, 3, '#cfd7e3'); rr(g, x0 - 12, -48, 18, 18, 5); fs(g, '#ffd23f'); }
    for (const i of [0, 1]) { const u = seg(t, DICE + i * 90, DICE + 620 + i * 90), b = seg(t, DICE + 620 + i * 90, DICE + 900 + i * 90); if (u <= 0 || t > SIT + 200) continue; const x = mix(capX + 30, KX + 216 + i * 42, u) + 12 * b, y = mix(-50, -13, u) - 240 * u * (1 - u) - 60 * b * (1 - b); shade(g, x, 12, -y); at(g, x, y + sink, (1 - b) * 9 * (i ? 1 : -1) * (u < 1 ? 1.5 - u : 0.5), () => die(g, i ? 5 : 6)); }
    /* ---- the catapult ---- */
    const fires = [F1, F2, F3], pull = (T: number): number => (t < T ? 0 : over(seg(t, T, T + 150)) * (T === F3 ? 1 : 1 - io(seg(t, T + 520, T + 880))));
    let th = -0.35 - 0.3 * io(seg(t, WIND, F3 - 80)) * (t < F3 ? 1 : 0); for (const T of fires) th += 2.1 * pull(T); th += 2.1 * (t >= st.early ? over(seg(t, st.early, st.early + 150)) * (1 - io(seg(t, st.early + 450, st.early + 760))) : 0);
    const cX = KX + ox, loaded = t > IN + 300 && t < F3 && th < -0.2, creak = t < F3 ? seg(t, WIND, F3) : 0;
    shade(g, cX, 74);
    at(g, cX, sink + 3 * creak, 0, () => {
      for (const x of [-42, 42]) { ell(g, x, -14, 14, 14); fs(g, '#9a6a35'); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 2; k++) { const a = cX / 14 + k * PI / 2; g.moveTo(x - cos(a) * 12, -14 - sin(a) * 12); g.lineTo(x + cos(a) * 12, -14 + sin(a) * 12); } g.stroke(); ell(g, x, -14, 3.5, 3.5); fs(g, '#ffc21a', 1.8); }
      cap(g, -58, -24, 58, -24, 9, '#b9824a'); limb(g, -10, -26, 10, -74, 28, -26, 7, '#b9824a'); cap(g, 2, -76, 22, -76, 6, '#8a5a2b');
      for (const [x, y] of [[36, -36], [52, -36], [44, -50]] as const) if (t < SIT + 700) at(g, x, y, 0, () => mallow(g, toast));
      at(g, 10, -50, th + sin(t / 24) * 0.012 * creak, () => { cap(g, 22, 0, -76, 0, 7, '#d49a5a'); g.beginPath(); g.arc(-80, -3, 11, 0.1, PI - 0.1); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#8a5a2b'; g.lineWidth = 4; g.stroke(); ell(g, 22, 0, 7, 7); fs(g, '#6b7280', 2); if (loaded) at(g, -80, -10, 0, () => mallow(g)); });
    });
    /* ---- marshmallows in the air ---- */
    const fly = (T: number, dur: number, x0: number, y0: number, x1: number, y1: number, arc: number, f?: () => void): boolean => { if (t < T || t >= T + dur) return false; const u = (t - T) / dur, x = mix(x0, x1, u), y = mix(y0, y1, u) - arc * 4 * u * (1 - u); shade(g, x, 10, -y, 0.12); at(g, x, y, u * 7, f ?? (() => mallow(g))); return true; };
    const SPX = KX - 4, SPY = -124, hx = capX + 4, hy = -118;
    fly(F1 + 90, 810, SPX, SPY, CX + 46, -152, 110); fly(F1 + 900, 900, CX + 46, -152, KX + 172, -9, 130);
    fly(F2 + 90, 810, SPX, SPY, CX + 104, -152, 110); fly(F2 + 900, 900, CX + 104, -152, hx, hy, 120); fly(F2 + 1800, 520, hx, hy, KX + 196, -9, 70);
    fly(F3 + 90, 910, SPX, SPY, CX + 190, -184, 170); fly(HIT, 700, CX + 190, -184, CX + 120, -108, 70);
    fly(st.early + 90, 760, SPX, SPY, CX + 14, -64, 120);
    if (t >= F1 + 1800 && t < SIT + 600) at(g, KX + 172, -9 + sink, 0, () => mallow(g, toast)); if (t >= F2 + 2320 && t < SIT + 600) at(g, KX + 196, -9 + sink, 0.2, () => mallow(g, toast));
    const gum = (): void => { g.beginPath(); g.ellipse(0, 6, 14, 17, 0, PI, TAU); g.closePath(); fs(g, '#1fae6a'); };
    if (!fly(HIT, 560, CX + 190, -184, CX + 70, -124, 80, gum) && !fly(HIT + 560, 480, CX + 70, -124, CX - 98, -8, 70, gum) && t >= HIT + 1040) at(g, CX - 98 - 10 * outE(seg(t, HIT + 1040, HIT + 1400)), -8 + sink, 0, gum);
    for (const T of [F1 + 900, F2 + 900]) if (on(T)) fx(F, STAR, CX + (T === F1 + 900 ? 46 : 104), -152, 6, 260, GOLD, { life: 0.5, r: 6 });
    if (on(F2 + 1800)) fx(F, STAR, hx, hy, 8, 300, GOLD, { life: 0.6, r: 7 });
    if (on(HIT)) { fx(F, STAR, CX + 190, -184, 10, 360, GOLD, { life: 0.7, r: 7 }); fx(F, PUFF, CX + 190, -166, 9, 170, SNOW, { fan: 1.6, life: 0.9, r: 9 }); fx(F, PUFF, CX + 70, -108, 5, 100, SNOW, { dir: PI / 2, fan: 1, life: 0.8, r: 7 }); }
    if (on(st.early + 850)) { fx(F, PUFF, CX + 10, -64, 7, 150, SNOW, { dir: PI, fan: 1.2, life: 0.6, r: 8 }); st.shake = t; }
    for (const T of fires) if (on(T)) fx(F, PUFF, cX - 40, -30, 4, 110, ['#e9e2d6', '#d9d0c0'], { fan: 1.2, life: 0.45, r: 8 });
    if (on(PUFF + 100)) fx(F, SPARK, KX + 60, -44, 12, 240, ['#ff8a1a', '#ffe36b', '#ffc21a'], { fan: 1.4, life: 0.7, r: 7 });
    /* ---- the knights: stiff little figures that rock and hop on their bases ---- */
    const bonk = ring(t, F2 + 1800, 0.017, 0.0032) * 0.4, nod = 0.24 * (hump(seg(t, DICE + 850, DICE + 1080)) + hump(seg(t, DICE + 1100, DICE + 1330))), trem = sin(t / 19) * 0.03 * fear;
    const hop = (u: number, n: number): number => (u > 0 && u < 1 ? abs(sin(u * PI * n)) : 0), walkIn = hop(inU, 7), fleeH = hop(seg(t, DRAG + 250, DRAG + 1000), 4), backA = hop(seg(t, SIT + 100, SIT + 750), 3), backC = hop(seg(t, SIT + 200, SIT + 850), 5);
    const lever = (T: number): number => hold(t, T - 260, T - 60, T + 60, T + 260), lv = lever(F1) + lever(F2) + lever(F3) + (t < F3 ? 0.6 * seg(t, WIND, F3 - 300) : 0), tapeArm = hold(t, TAPE - 200, TAPE + 100, BACK + 200, BACK + 500);
    const kn = (x: number, y: number, tilt: number, o: KO): void => { shade(g, x, 30, -y); at(g, x, y + sink, tilt, () => knight(g, o), 1.15, 1.15); };
    kn(aX, -9 * walkIn - 12 * fleeH - 12 * backA, 0.08 * sin(inU * PI * 7) * (inU < 1 ? 1 : 0) + 0.2 * lv - 0.14 * fear + trem + 0.06 * sin(t / 300) * sit - 0.1 * sit, { c: '#2f6fd0', plume: '#ffd23f', shield: fear * 0.9, lx: t > HIT && t < BR ? 0.9 : 0.5, open: blink(t, 15), sword: sit, mm: sit > 0.9 ? over(seg(t, SIT + 800, SIT + 1030)) * (1 - 0.15 * munch) : 0 });
    kn(capX, -9 * walkIn - 14 * fleeH - 12 * backC - 10 * hump(seg(t, BACK + 200, BACK + 420)), 0.08 * sin(inU * PI * 7 + 1) * (inU < 1 ? 1 : 0) + bonk + nod - 0.16 * fear - trem - 0.1 * sit + 0.06 * sin(t / 280 + 1) * sit, { c: '#d7263d', plume: '#ffffff', shield: max(fear, 0.3 * tapeArm), lx: t > F2 + 1800 && t < TAPE ? 0 : 0.6, open: t > F2 + 1800 && t < F2 + 2300 ? 0 : blink(t, 16), sword: sit, mm: sit > 0.9 ? over(seg(t, SIT + 900, SIT + 1130)) * (1 - 0.15 * munch) : 0 });
    if (t >= SIT + 300) { def(0); def(1); }
    if (t >= DRAG && dX <= CX - 4) dragon();
    if (sit > 0.6) for (let k = 0; k < 2; k++) if (floor((t + k * 450) / 900) !== floor((was + k * 450) / 900)) fx(F, PUFF, KX + 150 - 24 * 1.3 + k * 4, -64, 1, 40, ['#ffffff', '#e9e2d6'], { life: 0.9, r: 5, cap: 40 });
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip, SG.Z); if (isNaN(st.kx)) return false;
    if (X > st.kx - 110 && X < st.kx + 80 && Y > -150) { let ok = t > SG.IN + 400 && t < SG.F3 - 1000 && t - st.early > 1200; for (const T of [SG.F1, SG.F2]) if (t > T - 950 && t < T + 950) ok = false; if (ok) { st.early = t; s.sound('pop'); } else s.sound('jingle'); return true; }
    if (X > st.cx - 10 && X < st.cx + 240 && Y > -235 && t > 600 && t < SG.OUT) { if (t - st.shake > 500) st.shake = t; s.sound('jingle'); return true; }
    return false;
  },
});

/* ================================================================== *
 * 5. The pool relay (an inflatable paddling pool, three platypuses in swim caps and goggles, a candy cane for a baton, a wombat with a stopwatch)
 *    Two lengths each with a tumble turn that sends up a splash, the cane tossed from bill to bill. The last swimmer is the big one:
 *    it backs off for a run-up and bombs in so hard that all the water leaves the pool in one sheet, a rubber duck riding on it, and lands on the timekeeper.
 *    Nothing moves. The wombat looks at its stopped stopwatch, and holds up a soggy first-place rosette.
 *    Touch the pool: a splash. Touch the timekeeper: it shakes itself dry like a dog.
 * ================================================================== */
const RL = { Z: 1.25, MS: 15300, GO: 900, HO1: 4300, HO2: 7700, BACK: 8000, RUN: 9100, LEAP: 9400, IMPACT: 9900, LAND: 11000, RIB: 12300, OUT: 14300 } as const;
const PLATY: Sp = { fur: '#8f5f3f', far: '#6f452c', belly: '#cfa87f', inner: '#cfa87f', H: 18, L: 54, W: 26, R: 22, sn: 0, nose: 0, ear: 5, tail: 4, arm: 34, foot: 24, legW: 11 };
const WET: Sp = { ...WOMBAT, fur: '#6c5d50', far: '#56493e', belly: '#94836f' };
const CAPS = ['#e5484d', '#ffc21a', '#1fae6a'] as const;
const candy = (g: G, len = 34): void => { g.lineCap = 'round'; g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2 - 6, 0); g.arc(len / 2 - 6, 7, 7, -PI / 2, PI * 0.6); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#e5484d'; g.setLineDash([5, 6]); g.lineCap = 'butt'; g.stroke(); g.setLineDash([]); g.lineCap = 'round'; };
/** a swim cap and goggles, from the top of a head of radius R */
const swimcap = (g: G, R: number, c: string): void => {
  const hx = R * 0.08, hy = R * 0.84; g.beginPath(); g.ellipse(hx, hy, R * 1.05, R * 0.99, 0, PI * 1.0, PI * 1.9); g.closePath(); fs(g, c); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.beginPath(); g.ellipse(hx, hy, R * 0.8, R * 0.74, 0, PI * 1.2, PI * 1.5); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 3.2; g.beginPath(); g.moveTo(hx - R * 0.98, hy - R * 0.16); g.lineTo(hx + R * 0.1, hy - R * 0.26); g.stroke();
  for (const [ex, ey, r] of [[0.74, -0.3, 0.27], [0.22, -0.24, 0.34]] as const) { ell(g, hx + R * ex, hy + R * ey, R * r, R * r); g.fillStyle = 'rgba(150,215,250,.4)'; g.fill(); g.strokeStyle = INK; g.lineWidth = 4.6; g.stroke(); g.strokeStyle = '#ffd23f'; g.lineWidth = 2; g.stroke(); }
};
/** a platypus swimming: 0, 0 is the water line at its chest, it faces right; `rest` 1 when it hangs on the wall */
const swimmer = (g: G, ph: number, c: string, cane: boolean, rest = 0, open = 1): void => {
  const Fc = PLATY.fur; g.lineJoin = 'round'; g.lineCap = 'round';
  at(g, -40, 0, -0.2 + 0.45 * sin(ph * 2) * (1 - rest), () => { ell(g, -18, 0, 21, 8); fs(g, PLATY.far); });
  g.beginPath(); g.ellipse(-10, 3, 34, 16, 0, PI, TAU); g.closePath(); fs(g, Fc);
  const a = ph % TAU; if (sin(a) < 0.25 && rest < 0.5) { const hx = 4 + 36 * cos(a), hy = min(2, -2 + 32 * sin(a)); limb(g, 2, -4, 2 + 18 * cos(a), -10 + 16 * sin(a), hx, hy, 9, Fc); ell(g, hx, hy, 7.5, 5); fs(g, PLATY.far, 2); }
  at(g, 22, -10, 0.12 * sin(ph) * (1 - rest) - 0.25 * rest, () => { ell(g, 27, 5, 19, 7); fs(g, '#4a5568', 2.4); if (cane) at(g, 36, 5, -PI / 2, () => candy(g)); ell(g, 4, 0, 19, 17); fs(g, Fc); eye(g, 18, -5.7, 3.8, open, 0.5, 0); eye(g, 8.2, -4.6, 4.8, open, 0.5, 0); at(g, 2.5, -16, 0, () => swimcap(g, 19, c)); });
  g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-52, 4); g.quadraticCurveTo(-10, 10 + 2 * sin(ph), 46, 4); g.stroke();
};
const duck = (g: G): void => { g.lineJoin = 'round'; ell(g, 0, -9, 15, 10); fs(g, '#ffd23f', 2.2); g.beginPath(); g.moveTo(-12, -12); g.lineTo(-20, -19); g.lineTo(-9, -17); g.closePath(); fs(g, '#ffd23f', 2); ell(g, 10, -21, 9, 8.5); fs(g, '#ffd23f', 2.2); g.beginPath(); g.moveTo(17, -22); g.lineTo(27, -19.5); g.lineTo(17, -17); g.closePath(); fs(g, '#ff8a1a', 1.8); g.fillStyle = INK; ell(g, 12, -23, 1.8, 1.8); g.fill(); };
interface Rel { flip: boolean; fx: Fx[]; prev: number; splash: number; sx: number; shake: number; px: number; tx: number }
const relay = act<Rel>({
  id: 'fz-relay', kind: 'xmas', modes: ['page'], ms: RL.MS, phone: false,
  start: () => { const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, splash: -1e9, sx: 0, shake: -1e9, px: NaN, tx: NaN }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), W = ground(s, st.flip, RL.Z), was = st.prev, on = (T: number): boolean => was < T && t >= T, every = (ms: number): boolean => floor(t / ms) !== floor(was / ms), F = st.fx; st.prev = t;
    const { GO, HO1, HO2, BACK, RUN, LEAP, IMPACT, LAND, RIB, OUT } = RL, PX = W - 440, TX = PX + 322, LX = PX - 150, RX2 = PX + 150, LANE = -56, S2 = PX - 264, S3 = PX - 334; st.px = PX; st.tx = TX;
    const setY = (1 - over(seg(t, 0, 650))) * 300 + inE(seg(t, OUT, RL.MS - 60)) * 320, full = t < IMPACT, wob = (full ? 1 : 0) * (1.5 + 2 * hold(t, st.splash, st.splash + 80, st.splash + 400, st.splash + 900));
    const drops = (x: number, y: number, n: number, v = 300, fan = 1.1): void => fx(F, DROP, x, y, n, v, WATER, { fan, life: 0.7, r: 4.6, cap: 170 });
    /* ---- the pool: its far rim and the water ---- */
    at(g, PX, setY, 0, () => { shade(g, 0, 250); ell(g, 0, -58, 220, 26); fs(g, '#2f8dff'); ell(g, 0, -58 + sin(t / 170) * wob * 0.5, 203, 19); fs(g, full ? '#6ccaf5' : '#e6f4fd', 2.2, '#1f6fa8');
      if (full) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2.4; g.beginPath(); for (const [x, y, w] of [[-120, -64, 40], [30, -50, 56], [110, -62, 34], [-40, -68, 30]] as const) { g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 4 + sin(t / 200 + x) * wob, x + w, y); } g.stroke(); }
      else { g.fillStyle = '#9fd8f6'; ell(g, -90, -54, 30, 5); g.fill(); ell(g, 70, -62, 22, 4); g.fill(); } });
    /* ---- who is in the water ---- */
    const lap = (T0: number, T1: number, T2: number, T3: number): [number, number, number, number] => { // out from T0 to T1, the turn to T2, back to T3: x, which way, the turn (0 to 1), how hard it swims
      if (t < T0) return [LX, 1, 0, 0]; if (t < T1) return [mix(LX, RX2, io(seg(t, T0, T1)) * 0.3 + seg(t, T0, T1) * 0.7), 1, 0, 1]; if (t < T2) return [RX2, 1, seg(t, T1, T2), 0.4]; if (t < T3) return [mix(RX2, LX, seg(t, T2, T3)), -1, 0, 1]; return [LX, -1, 0, 0]; };
    const inPool: (() => void)[] = [];
    const swim = (i: number, T0: number, T1: number, T2: number, T3: number, hasCane: boolean, parkX: number): void => {
      const [x0, dir, turn, go] = lap(T0, T1, T2, T3), parked = io(seg(t, T3 + 350, T3 + 900)), x = mix(x0, parkX, parked), y = LANE - 9 * parked + setY, ph = (t * TAU) / 520 + i;
      if (on(T1)) drops(RX2 + 20, LANE - 6, 16, 380); if (go > 0.9 && every(130)) drops(x - dir * 46, y - 4, 1, 170, 0.6);
      if (full) inPool.push(() => at(g, x, y + 2 * sin(t / 190 + i), turn > 0 ? -TAU * io(turn) : 0, () => swimmer(g, ph, CAPS[i], hasCane, go > 0 ? 0 : 1, turn > 0 ? 0.1 : blink(t, 30 + i)), dir * (turn > 0.5 ? -1 : 1) * 1.05, 1.05));
      else { const gasp = hold(t, IMPACT + 100, IMPACT + 300, OUT, OUT + 200); inPool.push(() => at(g, parkX, -27 + setY, 0, () => mammal(g, PLATY, { lean: 0.02, head: -0.1 * gasp, open: gasp > 0.3 && t < LAND + 600 ? 1.4 : blink(t, 30 + i), lx: 0.9, ly: t < LAND ? -0.7 : 0, armN: 0.2, armF: 0.1, tail: 0.1, top: () => swimcap(g, PLATY.R, CAPS[i]) }), 1.05, 1.05)); }
    };
    const c1 = t < HO1, c2 = t >= HO1 + 300 && t < HO2;
    swim(0, GO + 100, 2500, 2900, HO1, c1, PX - 146);
    if (t >= 5000) swim(1, 5000, 6200, 6550, HO2, c2, PX - 84);
    /* ---- the third one, the big one: waiting, backing off, the run, the bomb, and standing in an empty pool ---- */
    const up3 = io(seg(t, 5000, 5700)), back = io(seg(t, BACK, BACK + 850)), run = seg(t, RUN, LEAP), leap = seg(t, LEAP, IMPACT), x3 = mix(mix(mix(S3, S2, up3), PX - 420, back), PX - 285, run * run), ready = hold(t, BACK + 850, RUN - 40, RUN, RUN + 80), Z3 = 1.36;
    if (t >= IMPACT) inPool.push(() => at(g, PX + 10, -27 + setY - 16 * abs(ring(t, IMPACT, 0.02, 0.006)), 0, () => mammal(g, PLATY, { lean: -0.04, head: -0.12, open: blink(t, 33), happy: t > LAND + 1200, lx: 0.8, ly: t < LAND ? -0.8 : 0, armN: t > RIB ? 2.9 + 0.2 * sin(t / 120) : 0.3, bendN: 0.1, armF: 0.2, mouth: t > RIB ? 0.8 : 0.2, tail: 0.1, lips: t > RIB ? undefined : () => at(g, 8, 2, -PI / 2, () => candy(g)), held: t > RIB ? () => at(g, 14, 0, 0, () => candy(g)) : undefined, top: () => swimcap(g, PLATY.R, CAPS[2]) }), Z3, Z3));
    for (const f of inPool) f();
    /* ---- the pool's near wall ---- */
    at(g, PX, setY, 0, () => { g.beginPath(); g.ellipse(0, -58, 220, 26, 0, PI, 0, true); g.lineTo(220, -26); g.ellipse(0, -26, 220, 26, 0, 0, PI, false); g.closePath(); fs(g, '#2f8dff');
      g.strokeStyle = '#1b5fc0'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(0, -42, 220, 26, 0, 0.04, PI - 0.04); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4; g.beginPath(); g.ellipse(0, -52, 214, 25, 0, PI * 0.56, PI * 0.9); g.stroke(); g.beginPath(); g.ellipse(0, -36, 214, 25, 0, PI * 0.62, PI * 0.84); g.stroke();
      for (const [a, c] of [[0.2, '#ffd23f'], [0.36, '#ff7ac0'], [0.5, '#ffffff'], [0.64, '#ffd23f'], [0.8, '#ff7ac0']] as const) { starPath(g, cos(a * PI) * 200, -34 + sin(a * PI) * 24, 8, 0); fs(g, c, 1.6); } });
    /* ---- the two waiting on the side, the cane in the air, the run and the bomb ---- */
    const toss = (T: number, x0: number, y0: number, x1: number, y1: number): void => { const u = seg(t, T, T + 300); if (u > 0 && u < 1) at(g, mix(x0, x1, u), mix(y0, y1, u) - 200 * u * (1 - u), u * TAU, () => candy(g)); };
    toss(HO1, LX - 30, LANE - 8, S2 + 40, -112); toss(HO2, LX - 30, LANE - 8, S2 + 52, -138);
    if (t < 5000) { const dv = seg(t, HO1 + 300, 5000), has = t >= HO1 + 300, bend = hold(t, HO1 - 500, HO1 - 200, HO1 + 300, HO1 + 450), x = mix(S2, LX, dv), y = -270 * dv * (1 - dv) + mix(0, LANE, dv * dv) + setY;
      if (dv <= 0) shade(g, S2, 34); at(g, x, y, dv > 0 ? 1.9 * dv : 0, () => mammal(g, PLATY, { lean: 0.3 * bend, crouch: 0.5 * bend, tuck: dv > 0 ? 0.6 : 0, head: 0.1 * bend, armN: dv > 0 ? 2.9 : 1.0 * bend + 0.2, armF: dv > 0 ? 2.7 : -0.9 * bend, bendN: 0.1, bendF: 0.1, open: blink(t, 31), lx: 0.8, ly: 0.2, tail: 0.2 + 0.3 * sin(t / 160), lips: has ? () => at(g, 8, 2, -PI / 2, () => candy(g)) : undefined, top: () => swimcap(g, PLATY.R, CAPS[1]) }), 1.05, 1.05);
      if (on(5000 - 30)) drops(LX, LANE - 6, 14, 340); }
    if (t < LEAP) { const warm = t < HO2 - 300 ? 1 : 0, circ = t / 260, snap = hump(seg(t, 6800, 7100)), has = t >= HO2 + 300, walking = (back > 0 && back < 1) || run > 0;
      shade(g, x3, 44); at(g, x3, setY - 5 * abs(sin(t / 110)) * (run > 0 ? 1 : 0), 0, () => mammal(g, PLATY, { ph: t / (run > 0 ? 50 : 110), step: walking ? 1 : 0, lean: 0.3 * ready + 0.3 * run - 0.08 * snap, crouch: 0.7 * ready, head: -0.12 * snap, armN: warm ? 1.6 + 1.5 * sin(circ) : 0.4 + 0.8 * run, armF: warm ? 1.6 - 1.5 * sin(circ) : 0.2 - 0.8 * run, bendN: warm ? 0 : -0.5, bendF: warm ? 0 : -0.5, open: ready > 0.5 ? 0.7 : blink(t, 32), brow: ready, lx: 0.9, ly: 0, tail: 0.2 + 0.5 * ready * (0.5 + 0.5 * sin(t / 50)), mouth: 0.2, lips: has ? () => at(g, 8, 2, -PI / 2, () => candy(g)) : undefined, top: () => swimcap(g, PLATY.R, CAPS[2]) }), Z3, Z3);
      if (run > 0 && every(70)) fx(F, PUFF, x3 - 30, -6, 1, 60, ['#e9e2d6', '#d9d0c0'], { dir: PI, fan: 0.5, life: 0.4, r: 7, cap: 60 }); }
    else if (t < IMPACT) { const x = mix(PX - 285, PX + 6, leap), y = mix(-70, LANE - 30, leap) - 1000 * leap * (1 - leap); shade(g, x, 44, -y);
      at(g, x, y, leap * TAU * 1.5, () => at(g, 0, 52, 0, () => mammal(g, PLATY, { tuck: 1, crouch: 1, lean: 0.7, head: 0.4, armN: 1.4, armF: 1.2, bendN: -1.6, bendF: -1.6, open: 0, tail: 0.6, lips: () => at(g, 8, 2, -PI / 2, () => candy(g)), top: () => swimcap(g, PLATY.R, CAPS[2]) }), Z3, Z3)); }
    /* ---- all the water, in one sheet, with the duck on it ---- */
    const su = seg(t, IMPACT, LAND);
    if (su > 0 && su < 1) { const cx = mix(PX, TX, su), cy = mix(-66, -120, su) - 760 * su * (1 - su), rx = mix(203, 96, su), ry = 19 + 52 * sin(su * PI) + 26 * su, rot = 0.5 * su;
      at(g, cx, cy, rot, () => { g.beginPath(); for (let k = 0; k <= 24; k++) { const a = (k / 24) * TAU, m = 1 + 0.07 * sin(a * 3 + t / 70) + 0.05 * sin(a * 5 - t / 45); g.lineTo(cos(a) * rx * m, sin(a) * ry * m); } g.closePath(); g.fillStyle = 'rgba(108,202,245,.9)'; g.fill(); g.strokeStyle = '#1f6fa8'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4; g.beginPath(); g.ellipse(0, 0, rx * 0.72, ry * 0.6, 0, PI * 1.1, PI * 1.45); g.stroke(); at(g, 10, -ry * 0.92, -rot + 0.2 * sin(t / 90), () => duck(g)); });
      if (every(60)) drops(cx - rx * 0.7, cy + 10, 1, 120, 2); }
    if (on(IMPACT)) { drops(PX - 120, -60, 14, 520, 0.7); drops(PX + 120, -60, 14, 520, 0.7); drops(PX, -70, 12, 600, 0.5); }
    if (on(LAND)) { drops(TX, -120, 34, 520, 1.5); fx(F, PUFF, TX, -40, 6, 200, ['#dff1fc', '#ffffff'], { fan: 1.6, life: 0.6, r: 12 }); }
    /* ---- the timekeeper ---- */
    { const wet = t >= LAND, shU = seg(t, st.shake, st.shake + 850), shaking = shU > 0 && shU < 1, dry = wet && st.shake > LAND && t > st.shake + 600, fluff = dry ? 1 + 0.14 * hold(t, st.shake + 600, st.shake + 800, st.shake + 2400, st.shake + 3000) : 1, sq = wet ? 0.5 * exp(-(t - LAND) / 200) + 0.12 * abs(ring(t, LAND, 0.02, 0.005)) : 0;
      const duckT = hold(t, IMPACT + 500, LAND - 250, LAND, LAND + 80), lookW = hold(t, LAND + 900, LAND + 1250, OUT, OUT + 300), rib = t >= RIB ? over(seg(t, RIB, RIB + 500)) : 0, who = t < GO ? PX - 150 : t < 5000 ? lap(GO + 100, 2500, 2900, HO1)[0] : t < HO2 ? lap(5000, 6200, 6550, HO2)[0] : x3;
      const lxy = t >= LEAP && t < LAND ? [0.5, -0.9] : lookW > 0.4 ? [0.9, 0.9] : [cl((TX - who) / 300, 0.2, 1), 0.1], rock = shaking ? sin((t - st.shake) / 21) * 0.24 * hump(shU) : 0, click = hump(seg(t, GO - 150, GO + 150));
      if (wet && !dry) { g.fillStyle = 'rgba(108,202,245,.6)'; ell(g, TX, setY, 74 * outE(seg(t, LAND, LAND + 900)), 7); g.fill(); g.strokeStyle = '#1f6fa8'; g.lineWidth = 1.6; g.stroke(); }
      shade(g, TX, 50);
      at(g, TX, setY, rock, () => mammal(g, wet && !dry ? WET : WOMBAT, { lean: 0.05 - 0.2 * duckT, crouch: cl(sq + 0.5 * duckT), head: 0.3 * lookW - 0.3 * duckT - rock * 1.6, ear: wet && !dry ? -1 : 0.2 * sin(t / 300), open: duckT > 0.5 || (wet && t < LAND + 500) || shaking ? 0 : t >= LEAP && t < LAND ? 1.4 : blink(t, 34), lx: lxy[0], ly: lxy[1], mouth: t >= LEAP && t < LAND ? 0.8 : 0, sad: wet && !dry ? 0.7 : 0, brow: wet && !dry ? -0.5 : 0,
        reachF: [44, -64 - 6 * click - 8 * lookW], reachN: rib > 0.02 ? [mix(16, 40, rib), mix(-40, -72, rib)] : undefined, armN: 0.25 }), -1.15 * fluff, 1.15 * fluff);
      // the stopwatch (its hand goes round until the water comes), the rosette on its stick, and the duck
      const wx = TX - 50, wy = -76 - 7 * click - 9 * lookW + setY, hand = wet ? 2.2 + 0.25 * sin(t / 160) * exp(-(t - LAND) / 900) : t < GO ? 0 : ((t - GO) * TAU) / 2400;
      at(g, wx, wy, rock, () => { rr(g, -3.5, -21, 7, 7, 2); fs(g, '#8a94a6', 2); ell(g, 0, 0, 15, 15); fs(g, '#f4f6fa', 2.6); g.strokeStyle = '#8a94a6'; g.lineWidth = 1.6; g.beginPath(); for (let k = 0; k < 4; k++) { const a = (k * PI) / 2; g.moveTo(cos(a) * 10, sin(a) * 10); g.lineTo(cos(a) * 12.5, sin(a) * 12.5); } g.stroke(); g.strokeStyle = '#d7263d'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(sin(hand) * 10.5, -cos(hand) * 10.5); g.stroke(); });
      if (rib > 0.02) { const hx = TX - 46, hy = mix(-46, -84, rib) + setY, droop = 12 + 4 * sin(t / 260); g.strokeStyle = INK; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo(hx - 8, hy - 62, hx - 44, hy - 76 + droop); g.stroke(); g.strokeStyle = '#c99a5b'; g.lineWidth = 3.4; g.stroke();
        at(g, hx - 48, hy - 72 + droop, -0.5 + 0.1 * sin(t / 260), () => { g.scale(1.25, 1.25); for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 4, 8); g.quadraticCurveTo(d * 12, 30, d * 6, 46 + d * 3); g.lineTo(d * 15, 42); g.quadraticCurveTo(d * 20, 26, d * 12, 6); g.closePath(); fs(g, '#2f6fd0', 2.2); } g.beginPath(); for (let k = 0; k < 16; k++) { const a = (k * TAU) / 16, r = k % 2 ? 17 : 21; g.lineTo(cos(a) * r, sin(a) * r); } g.closePath(); fs(g, '#2f8dff', 2.4); ell(g, 0, 0, 12, 12); fs(g, '#fff8e6', 2); starPath(g, 0, 0, 8); fs(g, '#ffc21a', 1.4, '#8a5a00'); });
        if (!dry && every(420)) fx(F, DROP, hx - 52, hy - 14 + droop, 1, 30, WATER, { dir: PI / 2, fan: 0.2, life: 0.6, r: 3.6, cap: 170 }); }
      if (wet) at(g, TX - 10 - 12 * lookW, -118 * 1.15 * fluff + 24 * sq * 1.15 + 8 * lookW + setY, rock * 2 + 0.06 * sin(t / 300), () => duck(g), -1, 1);
      if (wet && !dry && !shaking && every(300)) fx(F, DROP, TX + rnd(-34, 34), -100 + rnd(0, 60), 1, 30, WATER, { dir: PI / 2, fan: 0.2, life: 0.7, r: 3.6, cap: 170 });
      if (shaking && every(45)) drops(TX + rnd(-20, 20), -70 + rnd(-30, 30), wet && st.shake > LAND ? 3 : 1, 420, PI); }
    if (on(st.splash + 20)) drops(st.sx, LANE - 4, full ? 16 : 5, full ? 400 : 200, 0.9);
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip, RL.Z); if (isNaN(st.px) || t < 500 || t > RL.OUT) return false;
    if (near(X, Y, st.tx, -80, 95)) { if (t - st.shake > 1100) st.shake = t; s.sound('jingle'); return true; }
    if (abs(X - st.px) < 225 && Y > -120) { if (t - st.splash > 250) { st.splash = t; st.sx = cl(X, st.px - 180, st.px + 180); } s.sound('pop'); return true; }
    return false;
  },
});

export const ACTS: Act<any>[] = [trick, band, rally, siege, relay];
