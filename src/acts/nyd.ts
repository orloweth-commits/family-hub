import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * New Year's Day alone: the first morning of the year, at the beach.
 * The centre of the show is the first sunrise: night sea, the last party lantern going out, the sun coming up with its path of light,
 * the digits of the new year bobbing up like buoys, a kookaburra laughing on a post, a kangaroo in board shorts catching the first wave.
 * Then small stories along the foot of a page: something growing, the morning after, a brand-new calendar, and everybody off for a swim.
 * Every character is a puppet of separate drawings, each about its own joint (0, 0); one unit is one px at 1920 x 1080.
 * A character's own 0, 0 is the ground between its feet, and it faces right.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
/** an act, with the type of what it keeps worked out from `start` */
const act = <S>(a: Act<S>): Act<S> => a;

/* ---------------- timing ---------------- */
const { PI, sin, cos, abs, min, max, floor, ceil, exp, atan2 } = Math, TAU = PI * 2;
const cl = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
const seg = (t: number, a: number, b: number): number => cl((t - a) / (b - a));
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
const io = (x: number): number => x * x * (3 - 2 * x);
const outE = (x: number): number => 1 - (1 - x) ** 3;
const inE = (x: number): number => x * x * x;
/** past the mark and back to it */
const over = (x: number): number => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
/** a spring let go at a: 0 before, then 1 with a dying wobble */
const boing = (t: number, a: number, f = 0.016, d = 0.004): number => (t < a ? 0 : 1 - exp(-(t - a) * d) * cos((t - a) * f));
/** a dying wobble about 0 from a */
const ring = (t: number, a: number, f = 0.02, d = 0.004): number => (t < a ? 0 : exp(-(t - a) * d) * sin((t - a) * f));
/** up from a to b, stays, and down from c to d */
const hold = (t: number, a: number, b: number, c: number, d: number): number => io(seg(t, a, b)) * (1 - io(seg(t, c, d)));
/** 0, up to 1 in the middle, 0 again */
const hump = (u: number): number => sin(cl(u) * PI);
const blink = (t: number, seed = 0): number => { const m = (t + seed * 811) % (2700 + seed * 97); return m < 170 ? abs(m - 85) / 85 : 1; };
/** a small seeded generator (mulberry32): the act's own dice */
const dice = (seed: number): (() => number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const dtOf = (s: Stage): number => cl(s.dt, 0.001, 0.05);

/* ---------------- drawing ---------------- */
interface Part { id: string; x: number; y: number; w: number; h: number; svg: string }
const part = (id: string, x: number, y: number, w: number, h: number, svg: string): Part => ({ id: `nd-${id}`, x, y, w, h, svg });
const put = (s: Stage, p: Part, x = 0, y = 0, r = 0, sx = 1, sy = sx): void => {
  const i = s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); if (!i) return;
  const g = s.g; g.save(); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); g.drawImage(i, p.x, p.y, p.w, p.h); g.restore();
};
const warm = (s: Stage, ps: readonly Part[]): void => { for (const p of ps) s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); };
/** everything `f` draws hangs from a joint at x, y */
const at = (g: G, x: number, y: number, r: number, f: () => void, sx = 1, sy = sx): void => { g.save(); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); f(); g.restore(); };
/** the act's floor: x from 0 at the left (or mirrored), y 0 at the foot of the screen and minus going up. Gives the width and height in units */
const ground = (s: Stage, flip = false, up = 6): [number, number] => { const g = s.g; if (flip) { g.translate(s.w, 0); g.scale(-1, 1); } g.translate(0, s.h - up * s.k); g.scale(s.k, s.k); return [s.w / s.k, s.h / s.k]; };
/** a touch in the floor's units */
const toFloor = (s: Stage, x: number, y: number, flip = false, up = 6): [number, number] => [(flip ? s.w - x : x) / s.k, (y - (s.h - up * s.k)) / s.k];
const near = (x: number, y: number, cx: number, cy: number, r: number): boolean => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
const INK = '#20130b';
/** a dark eye with a glint, or a lash line when shut (`happy`: curved up) */
const eye = (g: G, x: number, y: number, r: number, open = 1, lx = 0.3, happy = false): void => {
  if (open < 0.22 || happy) { g.strokeStyle = INK; g.lineWidth = max(1.6, r * 0.5); g.lineCap = 'round'; g.beginPath(); if (happy) g.arc(x, y + r * 0.6, r * 1.1, PI * 1.12, PI * 1.88); else g.arc(x, y - r * 0.5, r * 1.1, PI * 0.14, PI * 0.86); g.stroke(); return; }
  g.fillStyle = INK; g.beginPath(); g.ellipse(x, y, r, r * min(1.25, open), 0, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x + r * lx, y - r * 0.35 * min(1, open), r * 0.36, 0, TAU); g.fill();
};
/** a smile (o from 0, closed, to 1, wide open) */
const smile = (g: G, x: number, y: number, w: number, o = 0): void => {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = max(1.6, w * 0.13); g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x, y + w * 0.42, x + w / 2, y);
  if (o > 0.05) { g.quadraticCurveTo(x, y + w * (0.42 + o * 1.25), x - w / 2, y); g.fillStyle = '#7a1f2b'; g.fill(); } g.stroke();
};
/** a four-pointed twinkle */
const twinkle = (g: G, x: number, y: number, r: number): void => { g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); };
/** a rounded rectangle's path */
const rrect = (g: G, x: number, y: number, w: number, h: number, r: number): void => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const starPath = (g: G, x: number, y: number, r: number, rot = 0, inner = 0.48): void => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - PI / 2 + (i * PI) / 5, l = i % 2 ? r * inner : r; g.lineTo(x + cos(a) * l, y + sin(a) * l); } g.closePath(); };
/** a sheet of paper to paint once and draw many times: w x h units, at the screen's own sharpness times q */
const sheetOf = (s: Stage, w: number, h: number, q = 1): [HTMLCanvasElement, G | null] => { const c = document.createElement('canvas'), f = min(2.5, s.k * s.dpr) * q; c.width = max(1, ceil(w * f)); c.height = max(1, ceil(h * f)); const g = c.getContext('2d'); if (g) g.setTransform(f, 0, 0, f, 0, 0); return [c, g]; };
/** the stage a centre act owns: x from -W / 2 to W / 2, y from -H at the top to 0 at the foot, in units */
const centre = (s: Stage): [number, number] => { s.g.translate(s.w * 0.5, s.h * 0.86); s.g.scale(s.k, s.k); return [(s.w * 0.8) / s.k, (s.h * 0.71) / s.k]; };
const toCentre = (s: Stage, x: number, y: number): [number, number] => [(x - s.w * 0.5) / s.k, (y - s.h * 0.86) / s.k];

/* ---------------- dust, sparks, drops and paper: throwaway bits, in the act's own units ---------------- */
const PUFF = 0, SPARK = 1, DROP = 2, CONF = 3, STAR = 4;
interface Fx { k: number; x: number; y: number; vx: number; vy: number; a: number; life: number; r: number; c: string; rot: number; vr: number }
const GOLD = ['#ffc21a', '#ffdf6b', '#ff9f1a', '#fff3b8'], PAPER = ['#ff4d5e', '#ffc21a', '#1fae6a', '#2f8dff', '#b04dff', '#ff7ac0', '#ffffff'], WATER = ['#f2fbff', '#bfe8ff', '#8fd3ff'], SMOKE = ['#8f8fb5', '#b9b9d6', '#6f6f98'], SOIL = ['#8a5a36', '#6b4226', '#a9743f'], PETAL = ['#ffd23f', '#ffb21a', '#ffe27a', '#ff9f1a'];
/** the acts' own dice for the throwaway bits: seeded in `start` from the one number an act asks the browser for, so a frame never asks for another */
let rs = 0x2f6e2b1;
const rand = (): number => { rs = (rs + 0x6d2b79f5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const reseed = (): number => { const seed = floor(Math.random() * 1e9); rs = seed | 0; return seed; };
const rnd = (a: number, b: number): number => a + rand() * (b - a);
const fx = (to: Fx[], k: number, x: number, y: number, n: number, speed: number, cols: readonly string[], o: { dir?: number; fan?: number; life?: number; r?: number; cap?: number } = {}): void => {
  for (let i = 0; i < n && to.length < (o.cap ?? 150); i++) { const a = (o.dir ?? -PI / 2) + rnd(-1, 1) * (o.fan ?? PI), v = speed * rnd(0.35, 1);
    to.push({ k, x, y, vx: cos(a) * v, vy: sin(a) * v, a: 0, life: (o.life ?? 0.8) * rnd(0.7, 1.15), r: (o.r ?? 6) * rnd(0.7, 1.25), c: cols[floor(rand() * cols.length)], rot: rnd(0, TAU), vr: rnd(-8, 8) }); }
};
const drawFx = (g: G, list: Fx[], dt: number, fade = 1): void => {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]; p.a += dt; if (p.a >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
    const u = p.a / p.life;
    if (p.k === PUFF) { const d = exp(-3.4 * dt); p.vx *= d; p.vy = p.vy * d - 16 * dt; }
    else if (p.k === SPARK) { const d = exp(-2.4 * dt); p.vx *= d; p.vy = p.vy * d + 240 * dt; }
    else if (p.k === DROP) p.vy += 1500 * dt;
    else if (p.k === CONF) { const d = exp(-1.7 * dt); p.vx = p.vx * d + sin(p.a * 5 + p.rot) * 60 * dt; p.vy = p.vy * d + 330 * dt; }
    else p.vy += 900 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; g.fillStyle = p.c;
    if (p.k === PUFF) { g.globalAlpha = (1 - u) * 0.6 * fade; g.beginPath(); g.arc(p.x, p.y, p.r * (0.55 + u * 1.1), 0, TAU); g.fill(); }
    else if (p.k === SPARK) { g.globalAlpha = min(1, (1 - u) * 2.2) * fade; twinkle(g, p.x, p.y, p.r * (1.15 - u * 0.6)); }
    else if (p.k === DROP) { g.globalAlpha = min(1, (1 - u) * 3) * fade; const a = atan2(p.vy, p.vx); g.beginPath(); g.ellipse(p.x, p.y, p.r * 1.35, p.r * 0.8, a, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x - p.r * 0.2, p.y - p.r * 0.25, p.r * 0.28, 0, TAU); g.fill(); }
    else if (p.k === CONF) { g.globalAlpha = min(1, (1 - u) * 3) * fade; const c = cos(p.rot), sn = sin(p.rot), f = cos(p.a * 9 + p.vr), w = p.r, h = p.r * 0.6 * f; g.beginPath(); g.moveTo(p.x - c * w + sn * h, p.y - sn * w - c * h); g.lineTo(p.x + c * w + sn * h, p.y + sn * w - c * h); g.lineTo(p.x + c * w - sn * h, p.y + sn * w + c * h); g.lineTo(p.x - c * w - sn * h, p.y - sn * w + c * h); g.closePath(); g.fill(); }
    else { g.globalAlpha = min(1, (1 - u) * 3) * fade; starPath(g, p.x, p.y, p.r, p.rot); g.fill(); }
  }
  g.globalAlpha = 1;
};
/** a soft shadow on the floor under something at height `up` */
const shade = (g: G, x: number, w: number, up = 0, a = 0.16): void => { const f = 1 / (1 + max(0, up) / 140); g.fillStyle = `rgba(40,30,60,${(a * f).toFixed(3)})`; g.beginPath(); g.ellipse(x, 1, w * (0.6 + 0.4 * f), 5 * f + 1.5, 0, 0, TAU); g.fill(); };
/** hops along the ground: when each run of hops starts, how many, how long each, from where to where, how high */
type Leg = readonly [t0: number, n: number, ms: number, x0: number, x1: number, h: number];
/** where a hopper is at t: x, y (minus is up), how far through the air (0 on the ground) and its squash */
const travel = (t: number, legs: readonly Leg[], x: number): [number, number, number, number] => {
  let y = 0, air = 0, sq = 0;
  for (const [t0, n, ms, x0, x1, h] of legs) {
    if (t < t0) break; const q = (t - t0) / ms;
    if (q >= n) { x = x1; y = 0; air = 0; sq = 0.16 * exp((-(q - n) * ms) / 110); continue; }
    const i = floor(q), u = q - i, a = cl((u - 0.2) / 0.8); x = mix(x0, x1, (i + io(a)) / n); y = -h * sin(a * PI); air = a > 0 && a < 1 ? max(0.001, a) : 0;
    sq = u < 0.2 ? sin((u / 0.2) * PI) * 0.12 + (i ? 0.16 * exp((-u * ms) / 110) : 0) : -sin(a * PI) * 0.07;
  }
  return [x, y, air, sq];
};

/* ================================================================== *
 * The cast
 * ================================================================== */
/* ---------------- a kangaroo in board shorts, about 190 tall ---------------- */
const RE = '#7d4a26', SH1 = '#12b5a5', SH2 = '#0b8377';
const R_TAIL = part('rtail', -100, -18, 116, 66, `<path d="M2 -12 C-18 -4 -36 14 -72 17 C-94 20 -94 34 -74 36 C-42 40 -4 34 10 12Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/>`);
const R_TH = part('rth', -24, -22, 48, 68, `<path d="M-17 -8 C-20 14 -8 34 3 39 C14 42 21 31 19 14 C18 -5 8 -17 -4 -17 C-10 -17 -16 -14 -17 -8Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/><path d="M-12 -6 C-14 10 -7 24 2 31" stroke="#c98d59" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-17 -8 C-19 4 -16 14 -11 22 L19.500 14 C18 -5 8 -17 -4 -17 C-10 -17 -16 -14 -17 -8Z" fill="${SH1}" stroke="${SH2}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-11 22 L19.500 14" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="0" cy="3" r="3.600" fill="#ffd23f"/><circle cx="9" cy="-6" r="2.600" fill="#fff"/><circle cx="-8" cy="-7" r="2.400" fill="#ff7ac0"/>`);
const R_SH = part('rsh', -16, -12, 62, 50, `<path d="M-8 -4 L-9 21 C-9 28 -5 31 2 31 L34 31 C42 31 42 22 33 21 L9 17 L8 -4 C6 -9 -6 -9 -8 -4Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M26 22 L28 30 M33 22 L35 30" stroke="${RE}" stroke-width="2"/>`);
const R_BODY = part('rbody', -44, -100, 88, 126, `<path d="M-30 4 C-37 -30 -20 -70 -4 -86 C6 -94 20 -90 22 -74 C26 -46 36 -20 29 4 C18 21 -20 21 -30 4Z" fill="#c07d49" stroke="${RE}" stroke-width="1.600"/><path d="M4 -52 C18 -50 26 -34 27 -16 C14 -8 2 -10 0 -24 C-1 -36 0 -48 4 -52Z" fill="#efd3ad"/><path d="M-33 -14 C-18 -5 14 -5 31 -15 C33 -7 32 0 29 4 C18 21 -20 21 -30 4 C-33 -2 -34 -8 -33 -14Z" fill="${SH1}" stroke="${SH2}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-33 -14 C-18 -5 14 -5 31 -15" stroke="#fff" stroke-width="3.600" fill="none" stroke-linecap="round"/><circle cx="-16" cy="5" r="4" fill="#ffd23f"/><circle cx="6" cy="9" r="3.400" fill="#fff"/><circle cx="21" cy="1" r="3" fill="#ff7ac0"/><circle cx="-4" cy="-1" r="2.400" fill="#fff"/>`);
const R_HEAD = part('rhead', -26, -46, 92, 66, `<path d="M-15 2 C-20 -22 -6 -37 13 -35 C25 -33 34 -23 48 -19 C58 -16 57 -4 46 -2 L18 4 C8 13 -9 14 -15 2Z" fill="#c07d49" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M26 -12 C36 -18 48 -19 48 -19 C58 -16 57 -4 46 -2 L18 4 C16 -2 20 -9 26 -12Z" fill="#efd3ad"/><path d="M33 -17 C38 -16 43 -13 45 -9" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="52" cy="-15" rx="5.500" ry="4.500" fill="#2b1a10"/><circle cx="50.500" cy="-16.500" r="1.400" fill="#fff"/><path d="M30 -2 C36 1 42 -1 47 -5" stroke="#8f5630" stroke-width="2.400" fill="none" stroke-linecap="round"/><circle cx="20" cy="-6" r="5" fill="#f08a6a" opacity=".5"/>`);
const R_EAR = part('rear', -15, -48, 30, 54, `<path d="M-6 2 C-13 -18 -7 -36 1 -43 C10 -34 12 -14 7 2Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-3 -2 C-7 -18 -3 -30 1 -35 C6 -28 7 -14 4 -2Z" fill="#f3c3b0"/>`);
const R_ARM = part('rarm', -11, -11, 22, 44, `<path d="M-7.500 -3 C-8 10 -7 22 -5.500 27 C-1 31 5 30 6.500 26 L8 -2 C6 -9 -6 -9 -7.500 -3Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/>`);
const R_FORE = part('rfore', -10, -10, 20, 44, `<path d="M-6 -3 L-5.500 17 H5.500 L6 -3 C5 -8 -5 -8 -6 -3Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/><circle cx="0" cy="23" r="7.500" fill="#a8683a" stroke="${RE}" stroke-width="1.600"/>`);
interface RooO { lg?: [number, number, number, number]; drop?: number; armN: [number, number]; armF: [number, number]; head?: number; body?: number; ear?: number; tail?: number; open?: number; happy?: boolean; mouth?: number; near?: () => void; far?: () => void }
const rArm = (s: Stage, x: number, y: number, a: number, b: number, f?: () => void): void => at(s.g, x, y, a, () => { put(s, R_ARM); at(s.g, 0, 25, b, () => { if (f) at(s.g, 0, 24, 0, f); put(s, R_FORE); }); });
const kanga = (s: Stage, t: number, o: RooO): void => {
  const g = s.g, dy = o.drop ?? 0;
  const leg = (x: number, th = 0, sh = 0): void => at(g, x, -62 + dy, th, () => { at(g, 8, 32, sh, () => put(s, R_SH)); put(s, R_TH); });
  const br = o.body ?? 0;
  put(s, R_TAIL, -20, -58 + dy, (o.tail ?? 0) + 0.02); leg(6, o.lg?.[2], o.lg?.[3]);
  at(g, 0, -58 + dy, br, () => {
    rArm(s, 14, -72, o.armF[0], o.armF[1], o.far); put(s, R_BODY);
    at(g, 7, -84, o.head ?? 0, () => {
      const f = o.ear ?? 0; put(s, R_EAR, -1, -28, -0.5 + f); put(s, R_EAR, 13, -31, 0.2 + f * 0.8, 0.95); put(s, R_HEAD);
      eye(g, 18, -20, 5, o.open ?? blink(t, 2), 0.3, o.happy); if (o.mouth) smile(g, 38, -4, 13, o.mouth);
    });
  });
  leg(-8, o.lg?.[0], o.lg?.[1]);
  at(g, 0, -58 + dy, br, () => rArm(s, -4, -70, o.armN[0], o.armN[1], o.near));
};
const ROO_ALL: readonly Part[] = [R_TAIL, R_TH, R_SH, R_BODY, R_HEAD, R_EAR, R_ARM, R_FORE];
/** a kangaroo's legs for a hop (`air` from `travel`) or a crouch of `c` radians, and how far the hips drop */
const rooLegs = (air: number, c = 0): { lg: [number, number, number, number]; drop: number; tail: number; ear: number } => {
  if (air > 0) { const th = 0.5 * cos(air * PI) - 0.2, sh = sin(air * PI) * 0.9 + 0.1; return { lg: [th, sh, th + 0.12, sh], drop: 0, tail: -0.28 * sin(air * PI), ear: 0.4 * sin(air * PI) }; }
  return { lg: [-c, c, -c, c], drop: 32 * (1 - cos(c)) + 8 * sin(c), tail: c * 0.2, ear: -c * 0.2 };
};

/* ---------------- a kookaburra, about 75 tall, sitting ---------------- */
const KE = '#5a3d22';
const K_TAIL = part('ktail', -62, -30, 52, 46, `<path d="M-18 -24 L-56 4 L-47 12 L-12 -10Z" fill="#8a5d3a" stroke="${KE}" stroke-width="1.500" stroke-linejoin="round"/><path d="M-30 -12 L-24 -4 M-40 -4 L-33 4 M-49 3 L-42 10" stroke="${KE}" stroke-width="2.400" stroke-linecap="round"/>`);
const K_BODY = part('kbody', -40, -78, 76, 84, `<path d="M-26 -8 C-36 -34 -24 -66 2 -72 C24 -70 32 -40 24 -10 C14 2 -16 2 -26 -8Z" fill="#f6ecd9" stroke="${KE}" stroke-width="1.500"/><path d="M-27 -12 C-38 -34 -28 -62 -6 -70 C-1 -50 -5 -24 -13 -5 C-19 -5 -24 -8 -27 -12Z" fill="#7a5638" stroke="${KE}" stroke-width="1.500" stroke-linejoin="round"/><path d="M-25 -40 C-21 -48 -14 -51 -9 -49 C-9 -40 -12 -33 -18 -28Z" fill="#4da3d8"/><path d="M-24 -26 C-20 -24 -16 -24 -13 -26 M-26 -18 C-21 -15 -17 -15 -13 -17" stroke="${KE}" stroke-width="1.600" fill="none" stroke-linecap="round" opacity=".7"/><path d="M2 -26 q6 4 12 0 M4 -38 q5 3.500 10 0 M0 -14 q6 4 12 0" stroke="#d9c7a8" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M-6 0 l-4 7 M-6 0 l3 8 M10 0 l-3 8 M10 0 l5 7" stroke="#6b5a48" stroke-width="2.400" stroke-linecap="round"/>`);
const K_HEAD = part('khead', -30, -52, 104, 62, `<path d="M22 -32 L70 -21 L24 -13Z" fill="#45413c" stroke="#2a2724" stroke-width="1.400" stroke-linejoin="round"/><ellipse cx="4" cy="-24" rx="27" ry="23" fill="#f6ecd9" stroke="${KE}" stroke-width="1.500"/><path d="M-21 -32 C-14 -50 22 -51 29 -33 C14 -41 -6 -41 -21 -32Z" fill="#7a5638" stroke="${KE}" stroke-width="1.300" stroke-linejoin="round"/><path d="M-23 -21 C-8 -30 14 -31 30 -25 C16 -20 -8 -17 -23 -21Z" fill="${KE}"/>`);
/** the lower half of the beak, about its hinge */
const K_JAW = part('kjaw', -4, -6, 46, 18, `<path d="M0 -3 L40 -4 L0 9Z" fill="#ecd29c" stroke="#8a6d3a" stroke-width="1.300" stroke-linejoin="round"/><path d="M0 -2 L28 -3 L0 4Z" fill="#e4576b"/>`);
const K_POST = part('kpost', -30, -8, 60, 372, `<rect x="-20" y="0" width="40" height="360" rx="5" fill="#b98f62" stroke="#6b4a2c" stroke-width="1.800"/><rect x="6" y="2" width="13" height="356" rx="4" fill="#8f6a44" opacity=".55"/><path d="M-10 30 V110 M-3 140 V230 M-11 250 V330 M4 60 V96" stroke="#8f6a44" stroke-width="2.400" stroke-linecap="round"/><path d="M-21 120 C-8 128 8 128 21 120 M-21 131 C-8 139 8 139 21 131" stroke="#f3e6c8" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M-21 120 C-8 128 8 128 21 120 M-21 131 C-8 139 8 139 21 131" stroke="#b9a273" stroke-width="1.200" fill="none"/><rect x="-24" y="-5" width="48" height="19" rx="7" fill="#fbf7ea" stroke="#a79f8a" stroke-width="1.800"/><path d="M-17 1 H6" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`);
const KZ = 1.42, K_NOD = 0.32;
/** night falls on a drawing: every colour in it becomes the dark of the sea before dawn */
const dark = (svg: string): string => svg.replace(/fill="(?!none)[^"]*"/g, 'fill="#0a1140"').replace(/stroke="[^"]*"/g, 'stroke="#0a1140"').replace(/ opacity="[^"]*"/g, '');
/** the post with the bird asleep on it, as a shape against the night */
const K_SIL = part('ksil', -96, -172, 212, 540, dark(`${K_POST.svg}<g transform="scale(${KZ})">${K_TAIL.svg}${K_BODY.svg}<g transform="translate(8 -60) rotate(${((K_NOD * 180) / PI).toFixed(2)})"><g transform="translate(27 -15)">${K_JAW.svg}</g>${K_HEAD.svg}</g></g>`));
interface KkO { head?: number; jaw?: number; open?: number; happy?: boolean; tail?: number }
const kooka = (s: Stage, o: KkO): void => { const g = s.g; put(s, K_TAIL, 0, 0, o.tail ?? 0); put(s, K_BODY); at(g, 8, -60, o.head ?? 0, () => { put(s, K_JAW, 27, -15, o.jaw ?? 0); put(s, K_HEAD); eye(g, 13, -26, 4.8, o.open ?? 1, 0.3, o.happy); }); };
const KOOK_ALL: readonly Part[] = [K_TAIL, K_BODY, K_HEAD, K_JAW, K_POST, K_SIL];

/* ---------------- a quokka, about 105 tall, half turned to us ---------------- */
const QE = '#5f3b1f';
const Q_TAIL = part('qtail', -58, -26, 48, 30, `<path d="M-16 -18 C-34 -16 -51 -9 -54 -3 C-43 2 -28 0 -14 -6Z" fill="#8a5a36" stroke="${QE}" stroke-width="1.600" stroke-linejoin="round"/>`);
const Q_FOOT = part('qfoot', -14, -12, 36, 15, `<ellipse cx="4" cy="-5" rx="15" ry="5.500" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/>`);
const Q_BODY = part('qbody', -36, -64, 72, 70, `<path d="M-25 -2 C-33 -22 -27 -50 -2 -58 C24 -52 32 -24 26 -2 C14 5 -14 5 -25 -2Z" fill="#a9743f" stroke="${QE}" stroke-width="1.600"/><path d="M1 -46 C17 -42 23 -22 19 -6 C9 0 -7 0 -13 -6 C-17 -24 -11 -42 1 -46Z" fill="#e3c298"/>`);
const Q_HEAD = part('qhead', -38, -60, 80, 66, `<ellipse cx="2" cy="-26" rx="31" ry="27" fill="#a9743f" stroke="${QE}" stroke-width="1.600"/><ellipse cx="9" cy="-15" rx="21" ry="14.500" fill="#dbb587"/><ellipse cx="17" cy="-22" rx="6.500" ry="4.600" fill="#2b1a10"/><ellipse cx="15.500" cy="-23.500" rx="2" ry="1.200" fill="#fff" opacity=".8"/><circle cx="-10" cy="-13" r="5.500" fill="#ff8f7a" opacity=".55"/><circle cx="31" cy="-14" r="4.500" fill="#ff8f7a" opacity=".55"/>`);
const Q_EAR = part('qear', -14, -14, 28, 28, `<circle r="11.500" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/><circle cx="1" cy="1" r="6.500" fill="#e9b7a0"/>`);
const Q_ARM = part('qarm', -9, -8, 18, 42, `<path d="M-6 -2 C-7 10 -6 18 -4 23 C0 30 6 29 6.500 23 L7 -1 C5 -7 -5 -7 -6 -2Z" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/><circle cx="1" cy="25" r="6" fill="#a9743f" stroke="${QE}" stroke-width="1.400"/>`);
interface QkO { ph?: number; step?: number; lean?: number; head?: number; open?: number; happy?: boolean; mouth?: number; look?: number; armN: number; armF: number; hatUp?: number; hatR?: number; ear?: number; near?: () => void; far?: () => void; tail?: number; top?: () => void }
const turned = (x: number, y: number, r: number): [number, number] => [x * cos(r) - y * sin(r), x * sin(r) + y * cos(r)];
/** where the near hand is, and where a hat sits, in the quokka's own units */
const quokHand = (o: QkO): [number, number] => { const a = sin(o.ph ?? 0), st = o.step ?? 0, [hx, hy] = turned(1, 25, o.armN), [x, y] = turned(hx - 12, hy - 43, (o.lean ?? 0) + a * 0.05 * st); return [x, y - abs(a) * 3 * st]; };
const quokTop = (o: QkO): [number, number] => { const a = sin(o.ph ?? 0), st = o.step ?? 0, [hx, hy] = turned(3, -46 - (o.hatUp ?? 0), o.head ?? 0), [x, y] = turned(hx + 1, hy - 52, (o.lean ?? 0) + a * 0.05 * st); return [x, y - abs(a) * 3 * st]; };
const quok = (s: Stage, t: number, o: QkO): void => {
  const g = s.g, st = o.step ?? 0, ph = o.ph ?? 0, a = sin(ph), bob = abs(a) * 3 * st;
  put(s, Q_TAIL, 0, -bob * 0.5, (o.tail ?? 0) + a * 0.12 * st);
  put(s, Q_FOOT, 13 + a * 7 * st, 1 - max(0, -a) * 7 * st, -max(0, -a) * 0.3 * st);
  at(g, 0, -bob, (o.lean ?? 0) + a * 0.05 * st, () => {
    at(g, 17, -45, o.armF, () => { if (o.far) at(g, 1, 25, 0, o.far); put(s, Q_ARM); });
    put(s, Q_BODY);
    at(g, 1, -52, o.head ?? 0, () => {
      const e = o.ear ?? 0; put(s, Q_EAR, -20, -46 + e * 3, -e * 0.5); put(s, Q_EAR, 23, -48 + e * 3, e * 0.5); put(s, Q_HEAD);
      const op = o.open ?? blink(t, 5), lx = o.look ?? 0;
      eye(g, -5 + lx * 2, -31, 4.8, op, 0.3 + lx * 0.3, o.happy); eye(g, 22 + lx * 2, -32, 4.4, op, 0.3 + lx * 0.3, o.happy);
      smile(g, 16, -12, 17, o.mouth ?? 0);
      if (o.top) at(g, 3, -46 - (o.hatUp ?? 0), -0.06 + (o.hatR ?? 0), o.top);
    });
  });
  put(s, Q_FOOT, -7 - a * 7 * st, 2 - max(0, a) * 7 * st, -max(0, a) * 0.3 * st);
  at(g, 0, -bob, (o.lean ?? 0) + a * 0.05 * st, () => at(g, -12, -43, o.armN, () => { if (o.near) at(g, 1, 25, 0, o.near); put(s, Q_ARM); }));
};
const QUOK_ALL: readonly Part[] = [Q_TAIL, Q_FOOT, Q_BODY, Q_HEAD, Q_EAR, Q_ARM];

/* ---------------- a magpie, about 60 tall ---------------- */
const ME = '#8795ad';
const M_TAIL = part('mtail', -56, -44, 42, 30, `<path d="M-18 -40 L-52 -24 L-48 -17 L-14 -27Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400" stroke-linejoin="round"/><path d="M-18 -40 L-30 -34.500 L-26 -23.500 L-14 -27Z" fill="#f6f7fb"/>`);
const M_BODY = part('mbody', -30, -56, 62, 48, `<path d="M-24 -30 C-22 -47 4 -53 19 -43 C29 -35 25 -17 9 -12 C-8 -8 -25 -15 -24 -30Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400"/><path d="M-24 -30 C-23 -39 -15 -45 -6 -48 C-11 -41 -15 -33 -15 -24 C-19 -25 -23 -27 -24 -30Z" fill="#f6f7fb"/><path d="M-8 -12 C2 -9 14 -12 20 -20 C12 -15 0 -14 -8 -12Z" fill="#3a4257"/>`);
const M_HEAD = part('mhead', -16, -24, 56, 34, `<path d="M15 -12 L37 -5 L15 0Z" fill="#dfe6ee" stroke="${ME}" stroke-width="1.200" stroke-linejoin="round"/><path d="M28 -8 L37 -5 L28 -2.500Z" fill="#39424f"/><circle cx="4" cy="-8" r="13.500" fill="#1d2230" stroke="${ME}" stroke-width="1.400"/><path d="M-9 -4 C-11 -12 -7 -19 -1 -21 C-5 -14 -5 -8 -3 -1 C-6 -1 -8 -2 -9 -4Z" fill="#f6f7fb"/><circle cx="9" cy="-11" r="4.200" fill="#d9662a"/><circle cx="9.800" cy="-11" r="2.200" fill="#160d06"/><circle cx="10.600" cy="-12" r=".9" fill="#fff"/>`);
/** the lower half of the beak, about its hinge, for singing */
const M_JAW = part('mjaw', -3, -4, 26, 13, `<path d="M0 -2 L20 .5 L0 6Z" fill="#b9c3d0" stroke="${ME}" stroke-width="1.100" stroke-linejoin="round"/><path d="M0 -1 L15 .6 L0 3.500Z" fill="#e4576b"/>`);
const M_WING = part('mwing', -34, -10, 46, 34, `<path d="M4 -5 C-10 -7 -26 4 -31 18 C-15 20 0 13 7 2Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400" stroke-linejoin="round"/><path d="M-4 1 C-13 5 -20 10 -25 15 C-16 14 -8 10 -1 5Z" fill="#f6f7fb"/>`);
const M_FLAP = part('mflap', -26, -64, 42, 72, `<path d="M-8 3 C-19 -14 -21 -40 -11 -60 C-4 -56 2 -50 6 -40 C11 -26 11 -10 8 3Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400" stroke-linejoin="round"/><path d="M-6 -4 C-11 -12 -12 -22 -9 -30 C-2 -24 2 -14 2 -4Z" fill="#f6f7fb"/><path d="M-9 -44 L-4 -36 M-3 -50 L1 -40" stroke="#454e63" stroke-width="1.600" stroke-linecap="round"/>`);
interface MagO { hop?: number; head?: number; fly?: number; flap?: number; tilt?: number; held?: () => void; legs?: number; open?: number; brow?: number }
/** `fly` 0 on its feet to 1 on the wing; `flap` is the wingbeat's phase; `open` the beak, for a song; `brow` a frown (up to 1) or a worried look (down to -1) */
const magpie = (s: Stage, o: MagO): void => {
  const g = s.g, fly = o.fly ?? 0, hop = o.hop ?? 0, w = sin(o.flap ?? 0);
  g.strokeStyle = '#39424f'; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round';
  const tuck = fly * 8 + hop * 5, lg = o.legs ?? 0;
  g.beginPath(); for (const [x, d] of [[-3, -1], [8, 1]] as const) { const fx = x + lg * d * 6; g.moveTo(x, -16); g.lineTo(fx, -tuck); g.moveTo(fx - 5, -tuck); g.lineTo(fx + 7, -tuck); } g.stroke();
  at(g, 0, 0, (o.tilt ?? 0) - fly * 0.18, () => {
    if (fly > 0.3) put(s, M_FLAP, -2, -40, -0.75 + w * 1.25, 0.92);
    put(s, M_TAIL, 0, 0, fly * 0.2); put(s, M_BODY);
    at(g, 14, -40, o.head ?? 0, () => { if (o.open) put(s, M_JAW, 14, -3, 0.62 * o.open); if (o.held) at(g, 34, -5, 0, o.held); put(s, M_HEAD);
      const b = o.brow ?? 0; if (abs(b) > 0.05) { g.globalAlpha = min(1, abs(b)); g.strokeStyle = '#f6f7fb'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(3.5, b > 0 ? -18.5 : -14.5); g.lineTo(14, b > 0 ? -14.2 : -18); g.stroke(); g.globalAlpha = 1; } });
    if (fly > 0.3) put(s, M_FLAP, 3, -37, -0.45 + w * 1.35); else put(s, M_WING, 4, -38, hop * -0.5);
  });
};
const MAG_ALL: readonly Part[] = [M_TAIL, M_BODY, M_HEAD, M_JAW, M_WING, M_FLAP];

/* ================================================================== *
 * 1. The first sunrise (centre stage)
 *    A window opens on the night sea. The last party lantern drifts down and goes out on the water. The horizon warms, the sun comes up
 *    and lays its path of light towards us, the sea turns from ink to turquoise band by band, and the digits of the new year bob up like buoys
 *    in their party hats. The kookaburra on the post wakes and laughs, gulls wheel, dolphins cross the light, a kangaroo in board shorts
 *    paddles out, stands up on the first wave of the year and rides it past the digits. The sun winks and puts its sunglasses on.
 *    Then the wave throws an arch of spray with a rainbow in it, the sky fills with light and galahs, the hats go up, and it all settles.
 *    Touch the sun (it flares), a digit (it bounces), the surfer (a spin), the kookaburra (it laughs) or the sea (a splash).
 * ================================================================== */
const SUN = part('sun', -70, -70, 140, 140, `<circle r="62" fill="#ffd23f" stroke="#e09a00" stroke-width="2"/><circle r="50" fill="#ffe27a"/><circle cx="-27" cy="15" r="9" fill="#ff9a6b" opacity=".6"/><circle cx="27" cy="15" r="9" fill="#ff9a6b" opacity=".6"/>`);
const SUN_RAYS = part('sunrays', -116, -116, 232, 232, Array.from({ length: 12 }, (_, i) => { const a = (i * PI) / 6, q = (r: number, d: number): string => `${(cos(a + d) * r).toFixed(1)} ${(sin(a + d) * r).toFixed(1)}`; return `<path d="M${q(73, -0.16)} L${q(i % 2 ? 98 : 112, 0)} L${q(73, 0.16)}Z" fill="${i % 2 ? '#ffc21a' : '#ffad1a'}" stroke="#e09a00" stroke-width="1.600" stroke-linejoin="round"/>`; }).join(''));
const SHADES = part('shades', -50, -16, 100, 38, `<path d="M-44 -8 H44" stroke="#14202c" stroke-width="4" stroke-linecap="round"/><rect x="-42" y="-9" width="36" height="24" rx="10" fill="#14202c"/><rect x="6" y="-9" width="36" height="24" rx="10" fill="#14202c"/><path d="M-34 -2 l10 0 M14 -2 l10 0" stroke="#7fd0ff" stroke-width="3.400" stroke-linecap="round"/>`);
const cloudOf = (id: string, c: string, e: string, under: string): Part => part(`cloud${id}`, -88, -42, 180, 78, `<path d="M-62 22 C-82 22 -82 -6 -58 -6 C-58 -28 -24 -34 -14 -16 C-4 -38 36 -34 38 -8 C64 -12 78 22 52 22Z" fill="${c}" stroke="${e}" stroke-width="1.800" stroke-linejoin="round"/><path d="M-66 14 C-40 8 30 8 62 12 C66 18 60 22 52 22 L-62 22 C-66 22 -68 18 -66 14Z" fill="${under}" opacity=".75"/><path d="M-50 -8 C-46 -20 -30 -24 -20 -16 M-8 -18 C0 -30 26 -28 30 -10" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/>`);
const CLOUD_DAWN = cloudOf('a', '#e98aa6', '#a85a92', '#ffd08a'), CLOUD_DAY = cloudOf('b', '#ffffff', '#bcd6ee', '#dcecfa');
const MOON = part('moon', -36, -36, 72, 72, `<path d="M4 -30 A30 30 0 1 0 4 30 A19 30 0 1 1 4 -30Z" fill="#fff6cf" stroke="#e8d48a" stroke-width="1.500" stroke-linejoin="round"/>`);
const LANT = part('lant', -36, -56, 72, 118, `<path d="M0 -54 V-40" stroke="#c9a15a" stroke-width="2.400" stroke-linecap="round"/><path d="M0 34 C-3 44 3 50 0 60 M-5 34 C-8 42 -6 48 -9 54 M5 34 C8 42 6 48 9 54" stroke="#ff5d5d" stroke-width="2.200" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-3" rx="29" ry="34" fill="#ff7a3c" stroke="#c4471a" stroke-width="1.800"/><ellipse cx="0" cy="-3" rx="16" ry="24" fill="#ffe27a" opacity=".9"/><ellipse cx="0" cy="-3" rx="7" ry="13" fill="#fffbe0"/><path d="M-14 -33 C-24 -14 -24 8 -14 27 M14 -33 C24 -14 24 8 14 27 M0 -37 V31" stroke="#c4471a" stroke-width="1.500" fill="none" opacity=".7"/><rect x="-13" y="-42" width="26" height="8" rx="3" fill="#8a5a2b" stroke="#5f3b1f" stroke-width="1.400"/><rect x="-11" y="28" width="22" height="7" rx="3" fill="#8a5a2b" stroke="#5f3b1f" stroke-width="1.400"/>`);
const HAT = part('hat', -24, -58, 48, 66, `<path d="M0 -46 L19 0 C9 6 -9 6 -19 0Z" fill="#ff5d8f" stroke="#b3265a" stroke-width="1.600" stroke-linejoin="round"/><path d="M-6.500 -30 L8 -27 M-11 -18 L13.500 -13 M-16 -6 L17.500 -2" stroke="#ffe27a" stroke-width="4.200" stroke-linecap="round"/><path d="M-19 0 C-9 6 9 6 19 0" stroke="#fff" stroke-width="3.400" fill="none" stroke-linecap="round"/><circle cx="0" cy="-48" r="7" fill="#ffd23f" stroke="#c98a00" stroke-width="1.400"/><path d="M-3 -50 l3 -2" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`);
const BOARD = part('board', -134, -16, 268, 46, `<path d="M-86 6 L-108 27 L-68 9Z" fill="#14509a" stroke="#0c3566" stroke-width="1.600" stroke-linejoin="round"/><path d="M-124 2 C-80 -11 82 -13 128 -3 C92 11 -82 13 -124 2Z" fill="#fffaf0" stroke="#bfa772" stroke-width="1.800" stroke-linejoin="round"/><path d="M-112 1 C-70 -4 80 -6 118 -2" stroke="#ef3340" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M-96 6 C-60 9 50 8 92 3" stroke="#ffc21a" stroke-width="3" fill="none" stroke-linecap="round"/>`);
const WAVE = part('wave', -236, -160, 472, 172, `<path d="M-232 6 C-160 -6 -70 -74 14 -124 C56 -150 122 -150 134 -110 C139 -92 122 -84 110 -93 C116 -112 92 -122 76 -110 C106 -58 160 -12 232 6Z" fill="#63dbe2" stroke="#0f79ae" stroke-width="3" stroke-linejoin="round"/><path d="M-170 6 C-110 -8 -40 -60 20 -104 C40 -80 90 -30 150 6Z" fill="#2fb6d6" opacity=".6"/><path d="M-36 -86 C-4 -108 24 -128 52 -134 C86 -142 124 -136 132 -108 C122 -128 96 -132 72 -122 C40 -110 0 -96 -36 -86Z" fill="#fff" opacity=".92"/><path d="M-150 -18 C-110 -34 -74 -58 -44 -80 M-96 -10 C-60 -26 -20 -56 8 -78 M92 -62 C112 -40 140 -18 176 -4" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6"/><g fill="#fff"><circle cx="122" cy="-138" r="6"/><circle cx="138" cy="-124" r="4.500"/><circle cx="100" cy="-150" r="5"/><circle cx="70" cy="-150" r="4"/><circle cx="148" cy="-142" r="3"/><circle cx="34" cy="-140" r="3.600"/></g>`);
const ARCH = part('arch', -262, -262, 524, 272, `<path d="M-222 0 A222 222 0 0 1 222 0" stroke="#fff" stroke-opacity=".42" stroke-width="40" fill="none" stroke-linecap="round"/>${['#ff5d5d', '#ffa53c', '#ffe14d', '#4fd08a', '#4aa3ff', '#b06bff'].map((c, i) => `<path d="M-${198 - i * 7} 0 A${198 - i * 7} ${198 - i * 7} 0 0 1 ${198 - i * 7} 0" stroke="${c}" stroke-opacity=".55" stroke-width="7" fill="none"/>`).join('')}<path d="M-232 0 A232 232 0 0 1 232 0" stroke="#fff" stroke-opacity=".8" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="3 19"/><g fill="#fff">${Array.from({ length: 40 }, (_, i) => { const a = PI + ((i + 0.5) * PI) / 40, r = 226 + 24 * sin(i * 7.3) + 8 * sin(i * 2.1); return `<circle cx="${(cos(a) * r).toFixed(1)}" cy="${(sin(a) * r).toFixed(1)}" r="${(3.2 + 2.6 * abs(sin(i * 3.7))).toFixed(1)}" opacity="${(0.65 + 0.35 * abs(sin(i * 1.9))).toFixed(2)}"/>`; }).join('')}</g>`);
const DOLPHIN = part('dolphin', -90, -52, 178, 92, `<path d="M-56 2 L-86 -20 C-79 -7 -79 5 -86 20Z" fill="#4a7fad" stroke="#2f5f8a" stroke-width="1.800" stroke-linejoin="round"/><path d="M-4 -27 C2 -44 14 -49 23 -46 C16 -38 16 -30 19 -23Z" fill="#4a7fad" stroke="#2f5f8a" stroke-width="1.800" stroke-linejoin="round"/><path d="M-60 2 C-40 -26 10 -34 44 -18 C60 -10 74 -2 84 4 C72 6 62 8 54 12 C20 27 -30 22 -60 2Z" fill="#5d94c2" stroke="#2f5f8a" stroke-width="1.800" stroke-linejoin="round"/><path d="M-44 9 C-10 22 30 22 56 11 C40 13 0 15 -44 9Z" fill="#d7ecf8"/><path d="M16 10 C12 22 4 30 -6 32 C-2 24 0 16 2 8Z" fill="#4a7fad" stroke="#2f5f8a" stroke-width="1.600" stroke-linejoin="round"/><circle cx="54" cy="-6" r="3.400" fill="#14202c"/><circle cx="55" cy="-7" r="1.100" fill="#fff"/><path d="M62 5 C68 7 75 6 81 4" stroke="#2f5f8a" stroke-width="1.800" fill="none" stroke-linecap="round"/>`);
const CROWN = part('crown', -72, -96, 144, 100, `<path d="M-60 0 C-66 -30 -52 -52 -44 -64 C-42 -44 -34 -30 -26 -22 C-26 -52 -12 -76 0 -90 C12 -76 26 -52 26 -22 C34 -30 42 -44 44 -64 C52 -52 66 -30 60 0Z" fill="#f2fbff" stroke="#6bbbe8" stroke-width="2" stroke-linejoin="round"/><path d="M-40 0 C-42 -18 -34 -30 -30 -36 C-26 -22 -18 -10 -12 -6 C-10 -30 -4 -46 0 -56 C4 -46 10 -30 12 -6 C18 -10 26 -22 30 -36 C34 -30 42 -18 40 0Z" fill="#a8e0ff"/>`);
const RISE_ALL: readonly Part[] = [SUN, SUN_RAYS, SHADES, MOON, CLOUD_DAWN, CLOUD_DAY, LANT, HAT, BOARD, WAVE, ARCH, DOLPHIN, CROWN, ...ROO_ALL, ...KOOK_ALL];
/** the ten digits as one stroke each, in a box 100 wide and 160 tall: they are drawn fat, like pool floats */
const DIGIT: readonly string[] = [
  'M50 15 C76 15 85 45 85 80 C85 115 76 145 50 145 C24 145 15 115 15 80 C15 45 24 15 50 15Z',
  'M24 50 L56 16 L56 145',
  'M17 48 C17 5 86 5 83 50 C81 82 30 104 17 145 L86 145',
  'M18 32 C36 6 84 10 82 44 C80 70 56 76 44 76 C62 76 87 84 85 112 C82 152 30 154 15 124',
  'M68 145 L68 15 L15 106 L88 106',
  'M80 15 L29 15 L22 72 C42 56 85 62 85 102 C85 150 30 155 15 125',
  'M76 22 C50 4 15 40 15 96 C15 130 30 145 50 145 C72 145 85 128 85 108 C85 85 70 72 50 72 C32 72 18 84 15 100',
  'M15 15 L85 15 L44 145',
  'M50 76 C26 76 20 58 20 45 C20 28 32 15 50 15 C68 15 80 28 80 45 C80 58 74 76 50 76 C22 76 15 95 15 110 C15 130 28 145 50 145 C72 145 85 130 85 110 C85 95 78 76 50 76Z',
  'M24 138 C50 156 85 120 85 64 C85 30 70 15 50 15 C28 15 15 32 15 52 C15 75 30 88 50 88 C68 88 82 76 85 60'
];
/** where a party hat sits on each digit (in its box) */
const HAT_AT: readonly (readonly [number, number])[] = [[50, 3], [55, 4], [50, 2], [50, 2], [68, 3], [54, 3], [70, 8], [24, 3], [50, 3], [50, 3]];
const DIG_C: readonly (readonly [string, string])[] = [['#ff5d5d', '#a81f2b'], ['#ffc21a', '#a86e00'], ['#ff8a3c', '#a84a12'], ['#ff6fb5', '#a8317a'], ['#b98cff', '#6a3fc0']];
const SR = { MS: 28000, LAND: 3200, RISE: 5800, WAKE: 9900, D0: 10100, DG: 600, GULL: 11600, KL: 12700, PAD: 13300, DOL: 14300, WAVE: 16300, STAND: 16900, RIDE: 17500, WINK: 19200, SHADES: 19650, FIN: 22000, HATS: 23500, CALM: 25200, OUT: 27000 } as const;
interface Rise {
  W: number; H: number; sky: HTMLCanvasElement[]; night: HTMLCanvasElement[]; day: HTMLCanvasElement[]; glit: HTMLCanvasElement[]; glow: HTMLCanvasElement; fan: HTMLCanvasElement; digs: HTMLCanvasElement[]; hat: (readonly [number, number])[];
  stars: [number, number, number][]; fx: Fx[]; prev: number; spin: number; tsun: number; tk: number; tsurf: number; hop: number[]; rings: [number, number, number, number, number][]; kx: number; ky: number; kz: number; sunY: number; px: number;
}
/** what the scene is measured by, from the stage's width and height in units */
const riseGeo = (W: number, H: number) => {
  const HY = -H * 0.47, BY = [HY, HY + H * 0.1, HY + H * 0.215, HY + H * 0.335], BH = [H * 0.16, H * 0.18, H * 0.19, H * 0.17];
  return { CX: -W * 0.48, CY: -H * 0.985, CW: W * 0.96, CH: H * 0.97, HY, BY, BH, BW: W * 1.06, GW: W * 0.56, SX: -W * 0.03, SYE: -H * 0.765, GR: 290, FR: W * 0.58, DXC: -W * 0.03, DSP: 132, PX: W * 0.412, PY: -H * 0.33, X0: -W * 0.31, X1: W * 0.3, X2: W * 0.265, AXC: W * 0.27 };
};
const BUMP = [16, 28, 42, 58];
const paintRise = (s: Stage, W: number, H: number, r: () => number, year: string): Pick<Rise, 'sky' | 'night' | 'day' | 'glit' | 'glow' | 'fan' | 'digs' | 'hat' | 'stars'> => {
  const { CX, CY, CW, CH, HY, BH, BW, GW, SX, SYE, GR, FR } = riseGeo(W, H), hf = (HY - CY) / CH;
  /* ---- four skies: night, the violet and rose before dawn, gold, and a clear morning ---- */
  const skyOf = (stops: readonly (readonly [number, string])[], glow: readonly [string, number, number, number]): HTMLCanvasElement => {
    const [cv, a] = sheetOf(s, CW, CH, 0.5); if (!a) return cv;
    const gr = a.createLinearGradient(0, 0, 0, CH); for (const [o, c] of stops) gr.addColorStop(cl(o), c); a.fillStyle = gr; a.fillRect(0, 0, CW, CH);
    if (glow[1] > 0) { const gx = SX - CX, gy = HY - CY + glow[3], rg = a.createRadialGradient(gx, gy, 0, gx, gy, glow[2]); rg.addColorStop(0, `rgba(${glow[0]},${glow[1]})`); rg.addColorStop(0.45, `rgba(${glow[0]},${glow[1] * 0.42})`); rg.addColorStop(1, `rgba(${glow[0]},0)`); a.fillStyle = rg; a.fillRect(0, 0, CW, CH); }
    return cv;
  };
  const sky = [
    skyOf([[0, '#040824'], [hf * 0.6, '#0a1448'], [hf, '#1b2b7a'], [1, '#1b2b7a']], ['0,0,0', 0, 1, 0]),
    skyOf([[0, '#12144c'], [hf * 0.42, '#46308a'], [hf * 0.78, '#c4587f'], [hf, '#ff9e78'], [1, '#ff9e78']], ['255,205,140', 0.8, H * 0.5, 0]),
    skyOf([[0, '#3a5cba'], [hf * 0.4, '#927fca'], [hf * 0.72, '#ff9f7c'], [hf, '#ffd76a'], [1, '#ffd76a']], ['255,246,196', 0.92, H * 0.62, 0]),
    skyOf([[0, '#1b8bf0'], [hf * 0.55, '#69c3fb'], [hf, '#d8f3ff'], [1, '#d8f3ff']], ['255,255,232', 0.6, H * 0.52, SYE - HY])
  ];
  /* ---- the sea: four bands of cut paper, each once for the night and once for the day, and the light that lies on each ---- */
  const NIGHT = [['#17266f', '#0d1752'], ['#132168', '#0a144a'], ['#101c5e', '#081142'], ['#0d1854', '#060d38']], DAY = [['#2a9fd0', '#1f8cc6'], ['#2fb3d8', '#22a0cf'], ['#45c9dc', '#2fb4d6'], ['#74e1de', '#4acdd9']];
  const night: HTMLCanvasElement[] = [], day: HTMLCanvasElement[] = [], glit: HTMLCanvasElement[] = [];
  for (let i = 0; i < 4; i++) {
    const h = BH[i], bump = BUMP[i];
    for (const isDay of [false, true]) {
      const [cv, b] = sheetOf(s, BW, h); (isDay ? day : night).push(cv); if (!b) continue;
      const [c1, c2] = isDay ? DAY[i] : NIGHT[i];
      const edge = (dy: number): void => { b.beginPath(); b.moveTo(0, 10 + dy); for (let x = 0; x < BW; x += bump * 2) b.quadraticCurveTo(x + bump, 10 + dy + bump * 0.5, x + bump * 2, 10 + dy); };
      if (i) { edge(-6); b.lineTo(BW, h); b.lineTo(0, h); b.closePath(); b.fillStyle = isDay ? 'rgba(6,60,110,.18)' : 'rgba(0,0,20,.3)'; b.fill(); }
      edge(0); b.lineTo(BW, h); b.lineTo(0, h); b.closePath(); const gr = b.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c1); gr.addColorStop(1, c2); b.fillStyle = gr; b.fill();
      edge(isDay ? 6 : 3); b.strokeStyle = isDay ? `rgba(255,255,255,${0.45 + i * 0.14})` : `rgba(150,170,255,${0.22 + i * 0.05})`; b.lineWidth = isDay ? 2.5 + i * 1.3 : 2; b.stroke();
      b.strokeStyle = isDay ? 'rgba(255,255,255,.42)' : 'rgba(140,160,255,.16)'; b.lineWidth = 2 + i * 0.5; b.lineCap = 'round';
      for (let j = 0; j < 14 + i * 3; j++) { const x = r() * BW, y = 22 + bump * 0.5 + r() * (h - 40 - bump * 0.5), l = 8 + i * 5; b.beginPath(); b.moveTo(x, y); b.quadraticCurveTo(x + l, y - l * 0.45, x + l * 2, y); b.stroke(); }
    }
    const [gv, c] = sheetOf(s, GW, h); glit.push(gv); if (!c) continue;
    // the light on this band, cut to the band's own edge so it can start right at the crest
    const top = [24, 46, 84, 136][i], core = [46, 84, 136, 200][i], spread = [60, 120, 200, 300][i], off = SX - GW / 2 + BW / 2, x0 = -(off % (bump * 2)) - bump * 2, lg = c.createLinearGradient(GW / 2 - core, 0, GW / 2 + core, 0);
    c.beginPath(); c.moveTo(x0, 10); for (let x = x0; x < GW; x += bump * 2) c.quadraticCurveTo(x + bump, 10 + bump * 0.5, x + bump * 2, 10); c.lineTo(GW + bump * 2, h); c.lineTo(x0, h); c.closePath(); c.clip();
    lg.addColorStop(0, 'rgba(255,214,120,0)'); lg.addColorStop(0.5, 'rgba(255,226,140,.5)'); lg.addColorStop(1, 'rgba(255,214,120,0)'); c.fillStyle = lg; c.beginPath(); c.moveTo(GW / 2 - top, 8); c.lineTo(GW / 2 + top, 8); c.lineTo(GW / 2 + core, h); c.lineTo(GW / 2 - core, h); c.closePath(); c.fill();
    for (let j = 0; j < 20 + i * 7; j++) { const x = GW / 2 + (r() + r() - 1) * spread, y = 14 + r() * (h - 22); c.fillStyle = j % 3 ? `rgba(255,232,160,${(0.6 + r() * 0.4).toFixed(2)})` : `rgba(255,250,224,${(0.7 + r() * 0.3).toFixed(2)})`; c.beginPath(); c.ellipse(x, y, 6 + r() * (9 + i * 7), 1.5 + r() * 1.6 + i * 0.5, 0, 0, TAU); c.fill(); }
  }
  /* ---- the sun's halo, and a fan of light for when the whole sky fills ---- */
  const [glow, e] = sheetOf(s, GR * 2, GR * 2, 0.5);
  if (e) { const rg = e.createRadialGradient(GR, GR, 0, GR, GR, GR); rg.addColorStop(0, 'rgba(255,248,206,.95)'); rg.addColorStop(0.3, 'rgba(255,230,150,.5)'); rg.addColorStop(1, 'rgba(255,214,120,0)'); e.fillStyle = rg; e.fillRect(0, 0, GR * 2, GR * 2); }
  const [fan, f] = sheetOf(s, FR * 2, FR * 2, 0.35);
  if (f) { f.translate(FR, FR); const rg = f.createRadialGradient(0, 0, FR * 0.06, 0, 0, FR); rg.addColorStop(0, 'rgba(255,251,220,.7)'); rg.addColorStop(0.5, 'rgba(255,248,205,.3)'); rg.addColorStop(1, 'rgba(255,248,205,0)'); f.fillStyle = rg; f.beginPath();
    for (let i = 0; i < 14; i++) { const a = (i * TAU) / 14, w = i % 2 ? 0.085 : 0.13; f.moveTo(0, 0); f.lineTo(cos(a - w) * FR, sin(a - w) * FR); f.lineTo(cos(a + w) * FR, sin(a + w) * FR); f.closePath(); } f.fill(); }
  /* ---- the digits of the year, each a fat float on a white ring ---- */
  const digs: HTMLCanvasElement[] = [], hat: (readonly [number, number])[] = [];
  for (let i = 0; i < year.length; i++) {
    const n = cl(year.charCodeAt(i) - 48, 0, 9) | 0, [cv, b] = sheetOf(s, 130, 196); digs.push(cv); hat.push(HAT_AT[n]); if (!b) continue;
    let p: Path2D; try { p = new Path2D(DIGIT[n]); } catch { continue; }
    const [c, d] = DIG_C[i % DIG_C.length]; b.translate(15, 6); b.lineCap = 'round'; b.lineJoin = 'round';
    b.fillStyle = '#e3edf5'; b.strokeStyle = '#7f96ad'; b.lineWidth = 2; b.beginPath(); b.ellipse(50, 163, 62, 19, 0, PI, TAU); b.lineTo(112, 163); b.closePath(); b.fill(); b.stroke();
    b.strokeStyle = d; b.lineWidth = 37; b.stroke(p); b.strokeStyle = c; b.lineWidth = 31; b.stroke(p);
    b.save(); b.translate(-6, -6); b.strokeStyle = 'rgba(255,255,255,.6)'; b.lineWidth = 5.5; b.stroke(p); b.restore(); b.save(); b.translate(7, 7); b.strokeStyle = 'rgba(80,20,40,.16)'; b.lineWidth = 9; b.stroke(p); b.restore();
    b.beginPath(); b.ellipse(50, 163, 62, 19, 0, 0, PI); b.ellipse(50, 158, 36, 7, 0, PI, 0, true); b.closePath(); b.fillStyle = '#fff'; b.fill(); b.strokeStyle = '#7f96ad'; b.lineWidth = 2; b.stroke();
    b.save(); b.clip(); b.fillStyle = '#ef3340'; b.fillRect(8, 140, 18, 50); b.fillRect(74, 140, 18, 50); b.restore();
  }
  const stars: [number, number, number][] = []; for (let i = 0; i < 48; i++) stars.push([CX + 16 + r() * (CW - 32), CY + 16 + r() * (HY - CY - 44), 0.9 + r() * r() * 2.2]);
  return { sky, night, day, glit, glow, fan, digs, hat, stars };
};
const sunrise = act<Rise>({
  id: 'fin-sunrise', kind: 'ny', days: ['nyd'], modes: ['show'], ms: SR.MS, stage: true, phone: false,
  start: (s) => {
    warm(s, RISE_ALL); const seed = reseed(), W = (s.w * 0.8) / s.k, H = (s.h * 0.71) / s.k, year = String(new Date().getFullYear());
    return { W, H, ...paintRise(s, W, H, dice(seed), year), fx: [], prev: -1, spin: 0, tsun: -1e9, tk: -1e9, tsurf: -1e9, hop: Array.from({ length: year.length }, () => -1e9), rings: [], kx: 1e9, ky: 0, kz: 1, sunY: 0, px: -1e9 };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W, H] = centre(s), was = st.prev, on = (T: number): boolean => was < T && t >= T, every = (ms: number): boolean => floor(t / ms) !== floor(was / ms), F = st.fx; st.prev = t;
    const { MS, LAND, RISE, WAKE, D0, DG, GULL, KL, PAD, DOL, WAVE: WV, STAND, RIDE, WINK, SHADES: SHD, FIN, HATS, CALM, OUT } = SR;
    const { CX, CY, CW, CH, HY, BY, BH, BW, GW, SX, SYE, GR, FR, DXC, DSP, PX, PY, X0, X1, X2, AXC } = riseGeo(W, H), N = st.digs.length;
    const fade = seg(t, 0, 220) * (1 - seg(t, MS - 300, MS - 60)), A = (a = 1): void => { g.globalAlpha = cl(a) * fade; };
    /* ---- the window opens from a line of light at the horizon, and folds back to it ---- */
    const open = max(0.004, outE(seg(t, 80, 950)) * (1 - inE(seg(t, OUT, MS - 150))));
    g.translate(0, HY); g.scale(mix(0.9, 1, cl(open)), open); g.translate(0, -HY);
    A(1); g.save(); rrect(g, CX + 6, CY + 6, CW - 12, CH - 12, 38); g.clip();

    /* ---- the sky: one painted sheet fading into the next ---- */
    const p = seg(t, 3400, 5800) + seg(t, 5800, 8600) + seg(t, 10200, 14000), i0 = min(2, floor(p)), pu = p - i0, dayU = seg(t, 10200, 14000), dark0 = 1 - seg(t, 3400, 5600);
    g.drawImage(st.sky[i0], CX, CY, CW, CH); if (pu > 0.004) { A(pu); g.drawImage(st.sky[i0 + 1], CX, CY, CW, CH); A(1); }
    if (dark0 > 0.01) {
      g.fillStyle = '#fff'; for (let k = 0; k < 3; k++) { A(dark0 * (0.62 + 0.38 * sin(t / 430 + k * 2.1))); g.beginPath(); for (let i = k; i < st.stars.length; i += 3) { const [x, y, r] = st.stars[i]; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fill(); }
      A(dark0); put(s, MOON, -W * 0.36, -H * 0.8 + (1 - dark0) * 50, -0.45, 1.25); A(1);
      const su = seg(t, 1500, 2150); if (su > 0 && su < 1) { const hx = mix(W * 0.3, W * 0.1, su), hy = mix(-H * 0.93, -H * 0.72, su); A(hump(su)); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 3; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + 86, hy - 90); g.stroke(); g.lineWidth = 1.4; g.beginPath(); g.moveTo(hx + 86, hy - 90); g.lineTo(hx + 150, hy - 157); g.stroke(); g.fillStyle = '#fff'; twinkle(g, hx, hy, 11); A(1); }
    }
    // the last two rockets of the night, a long way off
    if (on(650)) fx(F, SPARK, W * 0.27, -H * 0.68, 14, 260, PAPER, { life: 1.2, r: 7 }); if (on(1250)) fx(F, SPARK, -W * 0.1, -H * 0.8, 10, 200, GOLD, { life: 1, r: 6 });
    /* ---- first light along the horizon, and two clouds that catch the dawn before they turn white ---- */
    const first = hump(seg(t, 5700, 7700)); if (first > 0.01) { const u = seg(t, 5700, 7700); A(first * 0.75); g.fillStyle = '#fff3c4'; g.beginPath(); g.ellipse(SX, HY - 1, 50 + u * W * 0.42, 2 + first * 5, 0, 0, TAU); g.fill(); A(1); }
    const cdawn = seg(t, 3700, 5700) * (1 - seg(t, 10400, 13200)), cday = seg(t, 10400, 13200);
    for (let i = 0; i < 2; i++) { const cx = [-W * 0.27, W * 0.31][i] + t * 0.0022 * (i ? 1 : 1.5), cy = [-H * 0.66, -H * 0.74][i] + sin(t / 2600 + i * 2) * 3, z = i ? 1 : 1.3; if (cdawn > 0.01) { A(cdawn); put(s, CLOUD_DAWN, cx, cy, 0, z); } if (cday > 0.01) { A(cday); put(s, CLOUD_DAY, cx, cy, 0, z); } }
    A(1);
    /* ---- the sun: its halo, the fan of light, its rays, its face, and in the end its sunglasses ---- */
    const sy = mix(HY + 104, SYE, io(seg(t, RISE, 12400))), SZ = 1.3, tapS = t - st.tsun, burst = tapS >= 0 && tapS < 1300 ? hump(tapS / 1300) : 0, glory = hold(t, FIN + 300, FIN + 1700, CALM - 500, CALM + 900);
    st.spin += dt * (0.26 + burst * 6 + glory * 0.5); st.sunY = sy;
    const fanA = 0.16 * seg(t, 12400, 13800) + 0.62 * glory + burst * 0.3;
    if (fanA > 0.01) { A(fanA); g.save(); g.translate(SX, sy); g.rotate(st.spin * 0.22); g.drawImage(st.fan, -FR, -FR, FR * 2, FR * 2); g.restore(); }
    if (glory > 0.01) { A(glory * 0.3); g.fillStyle = '#fff6d0'; g.fillRect(CX, CY, CW, CH); }
    const glowA = seg(t, 5000, 7400) * mix(1, 0.62, dayU); if (glowA > 0.01) { A(glowA); const z = 1 + burst * 0.25 + sin(t / 900) * 0.03; g.drawImage(st.glow, SX - GR * z, sy - GR * z, GR * 2 * z, GR * 2 * z); }
    A(1);
    if (t > RISE) {
      const rays = boing(t, WAKE, 0.02, 0.006), shd = seg(t, SHD, SHD + 460), wink = t > WINK && t < WINK + 400, awake = t > WAKE, grin = burst > 0.15 || shd >= 1 || glory > 0.3;
      if (rays > 0.01) put(s, SUN_RAYS, SX, sy, st.spin, SZ * rays * (1 + burst * 0.5 + sin(t / 600) * 0.03));
      put(s, SUN, SX, sy, sin(t / 1300) * 0.04, SZ * (1 + burst * 0.12 + ring(t, st.tsun, 0.03, 0.006) * 0.1 + ring(t, SHD + 460, 0.03, 0.008) * 0.06));
      g.save(); g.translate(SX, sy); g.scale(SZ, SZ);
      if (shd < 1) { eye(g, -24, -12, 8, awake ? blink(t, 3) : 0, 0.3, burst > 0.15); eye(g, 24, -12, 8, awake && !wink ? blink(t, 3) : 0, 0.3, burst > 0.15 || wink); }
      smile(g, 0, 15, awake ? 38 : 22, grin ? 1 : wink ? 0.6 : awake ? 0.15 : 0);
      g.restore();
      if (shd > 0) put(s, SHADES, SX, mix(sy - 420, sy - 13 * SZ, inE(shd)) - abs(ring(t, SHD + 460, 0.03, 0.01)) * 16, (1 - outE(shd)) * -2.6 + ring(t, st.tsun, 0.04, 0.007) * 0.3, SZ * 1.12);
      if (on(SHD + 460)) fx(F, SPARK, SX + 40, sy - 18, 7, 240, ['#fff', '#fff3b8', '#bfe8ff'], { life: 0.7, r: 9 });
    }
    /* ---- gulls wheeling, and the galahs that cross the whole sky at the end ---- */
    if (t > GULL) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (let pass = 0; pass < 2; pass++) {
        g.strokeStyle = pass ? '#fff' : 'rgba(40,70,120,.35)'; g.lineWidth = pass ? 4.2 : 7; g.beginPath();
        for (let j = 0; j < 3; j++) { const u = seg(t, GULL + j * 700, GULL + j * 700 + 2600), a = t / (2300 + j * 420) + j * 2.2, cx = mix(W * 0.7, [-W * 0.26, W * 0.24, -W * 0.05][j], outE(u)), x = cx + cos(a) * (150 + j * 26), y = -H * (0.8 - j * 0.045) + sin(a) * 34 + sin(a * 2.3) * 8, f = sin(t / (150 + j * 22) + j) * 9, z = 1.15 + 0.25 * sin(a), d = cos(a) > 0 ? -1 : 1;
          g.moveTo(x - 24 * z, y - 7 * z + f); g.quadraticCurveTo(x - 10 * z, y - 13 * z - f * 0.6, x, y); g.quadraticCurveTo(x + 10 * z, y - 13 * z - f * 0.6, x + 24 * z, y - 7 * z + f); g.moveTo(x, y); g.lineTo(x + d * 5 * z, y + 2); }
        g.stroke();
      }
    }
    const fl = seg(t, FIN + 500, FIN + 4300);
    if (fl > 0 && fl < 1) {
      const lx = mix(-W * 0.62, W * 0.86, fl), ly = mix(-H * 0.58, -H * 0.9, fl) + sin(fl * 9) * 12, bird = (j: number): [number, number, number] => { const row = ceil(j / 2), side = j % 2 ? 1 : -1; return [lx - row * 50 + sin(j * 5.1) * 12, ly + side * row * 21 + sin(t / 310 + j * 1.3) * 6 + row * 8, sin(t / 78 + j * 1.9)]; };
      g.fillStyle = '#8b95ab'; g.beginPath(); for (let j = 0; j < 19; j++) { const [x, y, w] = bird(j); g.moveTo(x - 10, y - 2); g.quadraticCurveTo(x - 16, y - 16 * w, x - 9, y - 31 * w); g.quadraticCurveTo(x + 4, y - 14 * w, x + 9, y - 2); g.closePath(); g.moveTo(x - 13, y - 3); g.lineTo(x - 31, y + 1); g.lineTo(x - 13, y + 5); g.closePath(); } g.fill();
      g.fillStyle = '#ff7aa5'; g.beginPath(); for (let j = 0; j < 19; j++) { const [x, y] = bird(j); g.moveTo(x + 17, y); g.ellipse(x, y, 17, 9, -0.1, 0, TAU); g.moveTo(x + 24, y - 5); g.arc(x + 15, y - 5, 8.5, 0, TAU); } g.fill();
      g.fillStyle = '#ffe1ec'; g.beginPath(); for (let j = 0; j < 19; j++) { const [x, y] = bird(j); g.moveTo(x + 20, y - 10); g.arc(x + 14, y - 10.5, 6, PI, TAU); } g.fill();
      g.fillStyle = '#f4ead8'; g.beginPath(); for (let j = 0; j < 19; j++) { const [x, y] = bird(j); g.moveTo(x + 22, y - 6); g.lineTo(x + 28, y - 2.5); g.lineTo(x + 22, y - 1); g.closePath(); } g.fill();
    }

    /* ---- the sea, band by band from the far one, with what floats between them ---- */
    const bob = (i: number): number => sin(t / (900 + i * 160) + i * 1.7) * (2 + i * 1.5), sway = (i: number): number => sin(t / (1700 + i * 290) + i * 2.1) * W * 0.006 * (i + 1);
    const band = (i: number): void => {
      const x = -BW / 2 + sway(i), y = BY[i] - 10 + bob(i), l = io(seg(t, 8200 + i * 800, 9700 + i * 800)), ga = io(seg(t, 6900 + i * 650, 8100 + i * 650)) * (0.8 + 0.2 * sin(t / 230 + i * 1.9)) * mix(1, 0.8, dayU);
      A(1); if (l < 1) g.drawImage(st.night[i], x, y, BW, BH[i]); if (l > 0) { A(l); g.drawImage(st.day[i], x, y, BW, BH[i]); }
      if (ga > 0.01) { A(ga); g.drawImage(st.glit[i], SX - GW / 2 + sway(i), y, GW, BH[i]); }
      A(1);
      for (let k = st.rings.length - 1; k >= 0; k--) { // splashes and their rings, on this band's water
        const [t0, rx, ry, z, lay] = st.rings[k]; if (lay !== i) continue; const u = (t - t0) / 800; if (u >= 1) { st.rings.splice(k, 1); continue; } if (u < 0) continue;
        g.strokeStyle = '#fff'; g.lineWidth = 3; A(1 - u); g.beginPath(); g.ellipse(rx, ry + 4, (26 + u * 110) * z, (6 + u * 18) * z, 0, 0, TAU); g.stroke(); A(1);
        put(s, CROWN, rx, ry + 6, 0, z * (0.6 + u * 0.4), z * 0.8 * (u < 0.3 ? over(u / 0.3) : 1 - inE((u - 0.3) / 0.7)));
      }
    };
    const splash = (x: number, lay: number, z: number, n = 10): void => { st.rings.push([t, x, BY[lay] + 10 + BUMP[lay] * 0.3, z, lay]); if (st.rings.length > 9) st.rings.shift(); fx(F, DROP, x, BY[lay] + 8, n, 330 + z * 90, WATER, { fan: 0.8, life: 0.75, r: 5, cap: 170 }); };
    /* ---- the first wave of the year, and the kangaroo on it: worked out once, drawn in whichever gap between the bands it has reached ---- */
    const kpad = seg(t, PAD, WV) ** 0.8, kride = io(seg(t, RIDE, FIN)), kinn = io(seg(t, FIN + 300, FIN + 2500)), FY = BY[1] + 4;
    const kx = mix(mix(mix(-W * 0.57, X0, kpad), X1, kride), X2, kinn), kyw = mix(mix(BY[3] + 6, FY, kpad), BY[3] + 38, kinn), kz = mix(mix(0.9, 0.54, kpad), 1.04, kinn);
    let slot = 4; for (let i = 3; i >= 0; i--) if (BY[i] > kyw - 12) slot = i;
    const surf = (lay: number): void => {
      if (t <= PAD || lay !== slot) return;
      const rise = over(seg(t, WV, WV + 900)) * (1 - io(seg(t, FIN + 250, FIN + 1350))), up = io(seg(t, STAND, STAND + 540)), cheer = hold(t, FIN + 2350, FIN + 2650, CALM - 200, CALM + 300), sit = io(seg(t, CALM + 100, CALM + 800));
      const cph = (t - RIDE) / 470, carve = seg(t, RIDE, RIDE + 600) * (1 - seg(t, FIN, FIN + 900)), lift = (rise * 72 + sin(cph) * 17 * carve * rise) * kz, y = kyw + sin(t / 780) * 3 * kz - lift, RZ = 0.92;
      const tapR = t - st.tsurf, trick = tapR >= 0 && tapR < 780 ? tapR / 780 : -1, tilt = -0.1 * rise + cos(cph) * 0.1 * carve * rise + sin(t / 700) * 0.03;
      // the wave swells under the board, travels with it, and breaks away as the kangaroo turns for the shore
      if (rise > 0.01) { A(rise * 2.2); at(g, kx - 76 * kz, kyw + 18 * kz, 0, () => put(s, WAVE), 1.1 * kz, max(0.4, rise) * 1.1 * kz * (1 + 0.04 * sin(t / 310))); A(1); }
      // the pose: paddling on its knees, up on its feet, riding, arms up at the end, and a sit and a wave
      const wob = ring(t, STAND + 250, 0.03, 0.0035) * 0.7 * (1 - kride), pp = (t - PAD) / 185, c = mix(mix(1.08, 0.46 + 0.1 * sin(cph) * carve, up), 0.98, sit), L = rooLegs(0, c);
      const m2 = (a: [number, number], b: [number, number], u: number): [number, number] => [mix(a[0], b[0], u), mix(a[1], b[1], u)];
      let aN: [number, number] = m2([-1.02 + 0.8 * sin(pp), -0.25], [1.32 + wob + sin(t / 310) * 0.07, 0.25], up), aF: [number, number] = m2([-1.02 - 0.8 * sin(pp), -0.25], [-1.52 - wob - sin(t / 290) * 0.07, -0.2], up);
      aN = m2(aN, [2.5 + sin(t / 88) * 0.22, 0.3], cheer); aF = m2(aF, [-2.15 - sin(t / 88) * 0.22, -0.3], cheer); aN = m2(aN, [0.25, -0.7], sit); aF = m2(aF, [-2.5 + sin(t / 170) * 0.38, -0.45], sit);
      const R: RooO = { lg: L.lg, drop: L.drop, tail: L.tail + 0.25 * up * (1 - sit), ear: L.ear + sin(cph) * 0.2 * carve + (trick >= 0 ? 0.5 : 0), body: mix(mix(0.86, 0.14, up), 0.22, sit) + wob * 0.12, head: mix(-0.56, -0.06, up) - cheer * 0.22, armN: aN, armF: aF, mouth: up > 0.5 ? (cheer > 0.3 || trick >= 0 ? 1 : 0.7) : 0.2, happy: cheer > 0.4 || trick >= 0 };
      const hopY = trick >= 0 ? -4 * 130 * kz * trick * (1 - trick) : 0; st.kx = kx; st.ky = y - 90 * kz + hopY; st.kz = kz;
      if (slot === 4) { A(0.5); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(kx, y + 9, 126 * kz, 9, 0, 0, TAU); g.fill(); A(1); }
      g.save(); g.translate(kx, y + hopY); g.rotate(tilt); g.scale(kz, kz); if (trick >= 0) { g.translate(0, -84); g.rotate(io(trick) * TAU); g.translate(0, 84); }
      put(s, BOARD, 0, -2); at(g, -8, -8, 0, () => kanga(s, t, R), RZ, RZ); g.restore();
      if (t < WV && t > PAD + 300 && every(370)) fx(F, DROP, kx + 40 * kz, kyw, 2, 150 * kz, WATER, { fan: 0.7, life: 0.45, r: 4 * kz, cap: 170 });
      if (carve * rise > 0.3 && every(70)) fx(F, DROP, kx - 118 * kz, y + 2, 2, 250, WATER, { dir: -2.5, fan: 0.45, life: 0.5, r: 3.6, cap: 170 });
      if (kinn > 0.05 && kinn < 0.97 && every(90)) fx(F, DROP, kx + rnd(-90, 90) * kz, y + 4, 2, 260, WATER, { fan: 1, life: 0.5, r: 5 * kz, cap: 180 });
      if (trick >= 0 && on(st.tsurf + 700)) splash(kx, min(3, slot), 0.5 + kz * 0.6, 10);
    };
    if (on(FIN + 2500)) splash(X2 - 20, 3, 1.5, 14);
    // the digits hop one after another as it goes by behind them: a wave of their own
    if (t > RIDE && t < FIN) for (let i = 0; i < N; i++) { const dx = DXC + (i - (N - 1) / 2) * DSP - 30; if (st.px < dx && kx >= dx && t - st.hop[i] > 700) st.hop[i] = t; }
    st.px = kx;
    /* ---- the arch of spray the wave throws, with a rainbow in it: the way in to the shore ---- */
    const arch = (): void => {
      const au = seg(t, FIN + 100, FIN + 950), aout = seg(t, FIN + 2500, FIN + 3300), AS = 0.82, ay = BY[2] + 18; if (au <= 0 || aout >= 1) return;
      A(min(1, au * 2) * (1 - aout)); at(g, AXC - 222 * AS, ay, mix(-1.15, 0, outE(au)), () => put(s, ARCH, 222, aout * 46, 0, mix(0.35, 1, over(au))), AS); A(1);
      if (on(FIN + 2500)) for (let k = 0; k < 14; k++) { const a = PI + ((k + 0.5) * PI) / 14; fx(F, DROP, AXC + cos(a) * 226 * AS, ay + sin(a) * 226 * AS, 2, 120, WATER, { life: 0.9, r: 6, cap: 190 }); }
      if (au > 0.5 && aout <= 0 && every(150)) { const a = PI + rand() * PI; fx(F, SPARK, AXC + cos(a) * 214 * AS, ay + sin(a) * 214 * AS, 1, 20, ['#fff', '#fffbe0'], { life: 0.5, r: 9, cap: 190 }); }
    };

    band(0); surf(1); band(1);

    /* ---- the last lantern of the party comes down, and goes out on the water ---- */
    const LX = -W * 0.27, lu = seg(t, 300, LAND), lout = seg(t, LAND, LAND + 520), lxx = LX + sin(t / 640) * 36 * (1 - lu * 0.7), lyy = mix(CY - 80, BY[2] - 34, io(lu) * 0.4 + lu * 0.6) + inE(seg(t, LAND + 250, LAND + 1500)) * 100, flame = (1 - lout) * (0.8 + 0.2 * sin(t / 83));
    if (t < LAND + 1500) {
      if (flame > 0.01) { A(flame * 0.85); g.drawImage(st.glow, lxx - 104, lyy - 108, 208, 208); }
      A(1 - 0.5 * lout - 0.5 * seg(t, LAND + 800, LAND + 1500)); put(s, LANT, lxx, lyy, sin(t / 520) * 0.12 * (1 - lout), 0.95); A(1);
      if (on(LAND)) splash(lxx, 2, 0.7, 5); if (on(LAND + 380)) fx(F, PUFF, lxx, lyy - 40, 6, 46, SMOKE, { fan: 0.5, life: 1.3, r: 9 });
    }

    /* ---- the digits of the year come up one by one, dripping, in their party hats ---- */
    const DY = BY[2] + 8, ZD = 0.87;
    for (let i = 0; i < N; i++) {
      const T = D0 + i * DG; if (t < T) continue;
      const x = DXC + (i - (N - 1) / 2) * DSP, up = over(seg(t, T, T + 720)), [, hy, , hsq] = travel(t, [[st.hop[i], 1, 520, 0, 0, 84]], 0), y = DY + (1 - up) * 200 + sin(t / 620 + i * 1.3) * 6 + bob(2) + hy, rot = sin(t / 830 + i * 1.9) * 0.05 + ring(t, st.hop[i] + 520, 0.03, 0.006) * 0.08;
      if (on(T + 120)) splash(x, 1, 1, 8); if (t < T + 2300 && t > T + 300 && every(130)) fx(F, DROP, x + rnd(-42, 42), y - rnd(40, 130), 1, 30, WATER, { dir: PI / 2, fan: 0.4, life: 0.42, r: 4, cap: 170 });
      const toss = seg(t, HATS + i * 130, HATS + i * 130 + 980), hu = 4 * toss * (1 - toss), [hx0, hy0] = st.hat[i];
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(ZD * (1 + hsq), ZD * (1 - hsq)); g.drawImage(st.digs[i], -65, -169, 130, 196);
      put(s, HAT, hx0 - 50, hy0 - 160 - hu * 250 + hy * 0.25, (i % 2 ? 0.2 : -0.16) + toss * TAU * (i % 2 ? 2 : -2) + ring(t, st.hop[i] + 520, 0.03, 0.006) * 0.3, 0.92);
      g.restore();
      if (on(HATS + i * 130 + 60)) fx(F, CONF, x, y - 150, 7, 330, PAPER, { fan: 0.9, life: 1.1, r: 6, cap: 190 });
      if (on(HATS + i * 130 + 980)) fx(F, SPARK, x + (hx0 - 50) * ZD, y - 190, 5, 200, GOLD, { life: 0.6, r: 8, cap: 190 });
    }
    surf(2); arch(); band(2);
    if (t < LAND + 600 && lu > 0.45) { A(flame * (lu - 0.45) * 1.2); g.fillStyle = '#ffae5c'; g.beginPath(); g.ellipse(lxx, BY[2] + 26 + bob(2), 30 + sin(t / 140) * 6, 4, 0, 0, TAU); g.ellipse(lxx + sin(t / 190) * 8, BY[2] + 40 + bob(2), 18, 3, 0, 0, TAU); g.fill(); A(1); }

    /* ---- dolphins through the path of light ---- */
    for (let d = 0; d < 5; d++) {
      const late = d > 2, t0 = late ? FIN + 1000 + (d - 3) * 520 : DOL + d * 470, u = (t - t0) / 1000, z = late ? 1.05 : 1.18 - d * 0.08, hgt = late ? 120 : 150 - d * 12, xs = late ? -W * 0.2 - (d - 3) * 50 : SX + 215 - d * 40, xe = xs - (late ? W * 0.17 : 440 - d * 20), y0 = BY[3] + 46;
      if (on(t0 + 70)) splash(xs - 14, 3, 0.8, 6); if (on(t0 + 900)) splash(xe + 14, 3, 0.9, 7);
      if (u > 0 && u < 1) at(g, mix(xs, xe, u), y0 - 4 * hgt * u * (1 - u), atan2(-4 * hgt * (1 - 2 * u), xe - xs) - PI, () => put(s, DOLPHIN), -z, z);
    }

    surf(3); band(3); surf(4);

    /* ---- the post, and the kookaburra that wakes on it and laughs ---- */
    {
      const lit = seg(t, 8900, 11000), wake = io(seg(t, 11100, 11500)), lf = max(hold(t, KL, KL + 260, KL + 1800, KL + 2100), hold(t, FIN + 1500, FIN + 1760, FIN + 3100, FIN + 3400), hold(t, st.tk, st.tk + 200, st.tk + 1300, st.tk + 1600)), ha = lf > 0.5;
      g.save(); g.translate(PX, PY + bob(3) * 0.3); g.scale(-1, 1);
      put(s, K_POST);
      at(g, 0, -abs(sin(t / 62)) * 5 * lf, sin(t / 62) * 0.03 * lf, () => kooka(s, { head: mix(K_NOD, 0, wake) + ring(t, 11500, 0.03, 0.006) * 0.12 - lf * (0.95 + sin(t / 48) * 0.07), jaw: lf * (0.34 + 0.3 * sin(t / 52)), open: wake < 0.5 ? 0 : blink(t, 4), happy: ha, tail: -lf * 0.35 + sin(t / 900) * 0.04 }), KZ, KZ);
      if (lit < 1) { A(1 - lit); put(s, K_SIL); A(1); }
      if (ha) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { const u = (t / 300 + k / 3) % 1; A((1 - u) * lf); g.beginPath(); g.arc(-18, -212, 34 + u * 40, -PI * 0.5 - 0.5 + k * 0.5 - 0.3, -PI * 0.5 - 0.5 + k * 0.5 + 0.3); g.stroke(); } A(1); }
      g.restore();
    }
    /* ---- sparkles on the water by day, and all the drops and sparks ---- */
    if (dayU > 0.3 && t < OUT && every(240)) fx(F, SPARK, SX + rnd(-1, 1) * rnd(40, 260), rnd(BY[1] + 30, BY[3] + 70), 1, 0, ['#fff', '#fffbe0'], { life: 0.4, r: 8, cap: 170 });
    if (glory > 0.4 && every(120)) fx(F, SPARK, rnd(CX + 60, CX + CW - 60), rnd(CY + 40, HY - 30), 1, 30, GOLD, { life: 0.7, r: 9, cap: 190 });
    drawFx(g, F, dt, fade); A(1); g.restore();
    /* ---- the window's frame ---- */
    g.strokeStyle = '#fff6e0'; g.lineWidth = 14; rrect(g, CX + 7, CY + 7, CW - 14, CH - 14, 38); g.stroke(); g.strokeStyle = '#d7c391'; g.lineWidth = 2; rrect(g, CX, CY, CW, CH, 44); g.stroke(); rrect(g, CX + 14, CY + 14, CW - 28, CH - 28, 32); g.stroke();
    g.globalAlpha = 1;
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toCentre(s, x, y), { W, H } = st, F = st.fx, G0 = riseGeo(W, H), N = st.digs.length;
    if (t < 1200 || t > SR.OUT - 200 || X < G0.CX || X > G0.CX + G0.CW || Y < G0.CY || Y > G0.CY + G0.CH) return false;
    if (t > SR.STAND + 500 && near(X, Y, st.kx, st.ky, 50 + 80 * st.kz)) { if (t - st.tsurf > 800) st.tsurf = t; s.dust(x, y, 8); s.sound('jingle'); return true; }
    if (t > 9000 && near(X, Y, G0.PX, G0.PY - 80, 110)) { if (t - st.tk > 1500) st.tk = t; s.dust(x, y, 8); s.sound('jingle'); return true; }
    if (t > 7600 && near(X, Y, G0.SX, st.sunY, 135) && st.sunY < G0.HY - 20) { st.tsun = t; fx(F, SPARK, G0.SX, st.sunY, 16, 480, GOLD, { life: 0.9, r: 11, cap: 190 }); s.dust(x, y, 12); s.sound('found'); return true; }
    for (let i = 0; i < N; i++) { const dx = G0.DXC + (i - (N - 1) / 2) * G0.DSP; if (t > SR.D0 + i * SR.DG + 700 && abs(X - dx) < 66 && Y > G0.BY[2] - 180 && Y < G0.BY[2] + 30) { if (t - st.hop[i] > 560) st.hop[i] = t; fx(F, DROP, dx, G0.BY[2] + 6, 8, 330, WATER, { fan: 0.8, life: 0.7, r: 5, cap: 190 }); s.dust(x, y, 8); s.sound('pop'); return true; } }
    if (Y > G0.HY + 12) { let lay = 0; for (let i = 1; i < 4; i++) if (Y > G0.BY[i] + 10) lay = i; st.rings.push([t, X, Y - 8, 1.1, lay]); if (st.rings.length > 9) st.rings.shift(); fx(F, DROP, X, Y, 12, 420, WATER, { fan: 0.8, life: 0.8, r: 6, cap: 190 }); s.dust(x, y, 8); s.sound('pop'); return true; }
    return false;
  }
});

/* ================================================================== *
 * 2. Something growing (a bottom corner of a page)
 *    The soil heaves, a shoot comes up, two leaves open, a bud swells and pops into a flower whose face is a little sun.
 *    A blue butterfly wanders in and lands on it; the flower waves it goodbye with a leaf and goes back to seed.
 *    Touch the flower: it grows a bit more, and sneezes petals (the butterfly takes fright and comes back). Touch the butterfly: it loops.
 * ================================================================== */
const SOILM = part('soil', -52, -26, 104, 32, `<path d="M-46 2 C-40 -14 -20 -21 0 -21 C20 -21 40 -14 46 2Z" fill="#8a5a36" stroke="#5f3b1f" stroke-width="1.600" stroke-linejoin="round"/><path d="M-30 -6 C-18 -14 -6 -16 6 -15" stroke="#a9743f" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="20" cy="-8" r="2.600" fill="#5f3b1f"/><circle cx="-12" cy="-4" r="2.200" fill="#5f3b1f"/><circle cx="32" cy="-2" r="2" fill="#6b4226"/><circle cx="-38" cy="1" r="3" fill="#8a5a36" stroke="#5f3b1f" stroke-width="1.200"/><circle cx="43" cy="1.500" r="2.400" fill="#8a5a36" stroke="#5f3b1f" stroke-width="1.200"/>`);
const LEAF = part('leaf', -4, -28, 66, 42, `<path d="M0 0 C10 -20 40 -26 58 -8 C42 8 14 10 0 0Z" fill="#3fae5a" stroke="#1f7a3a" stroke-width="1.600" stroke-linejoin="round"/><path d="M2 -1 C18 -8 36 -10 54 -8" stroke="#1f7a3a" stroke-width="1.600" fill="none" stroke-linecap="round"/><path d="M12 -8 C22 -16 34 -18 44 -15" stroke="#8fe0a0" stroke-width="2.400" fill="none" stroke-linecap="round" opacity=".8"/>`);
const BUD = part('bud', -16, -40, 32, 44, `<path d="M0 0 C-14 -8 -13 -26 0 -37 C13 -26 14 -8 0 0Z" fill="#57c26e" stroke="#1f7a3a" stroke-width="1.600" stroke-linejoin="round"/><path d="M0 -37 C-5 -30 -5 -22 0 -16 C5 -22 5 -30 0 -37Z" fill="#ffd23f"/>`);
const PETALS = part('petals', -54, -54, 108, 108, Array.from({ length: 12 }, (_, i) => `<ellipse cx="0" cy="-34" rx="9" ry="16" transform="rotate(${i * 30})" fill="${i % 2 ? '#ffc21a' : '#ffad1a'}" stroke="#d98a00" stroke-width="1.500"/>`).join(''));
const FACE = part('face', -30, -30, 60, 60, `<circle r="26" fill="#ffe27a" stroke="#e09a00" stroke-width="2"/><circle r="20" fill="#fff0a8" opacity=".6"/><circle cx="-13" cy="7" r="5" fill="#ff9a6b" opacity=".6"/><circle cx="13" cy="7" r="5" fill="#ff9a6b" opacity=".6"/>`);
/** one side of a butterfly, from the body out to the right */
const BWING = part('bwing', -4, -36, 52, 68, `<path d="M0 0 C4 -24 30 -34 40 -18 C46 -6 26 2 0 0Z" fill="#2f8dff" stroke="#14202c" stroke-width="2.200" stroke-linejoin="round"/><path d="M0 0 C16 0 34 8 30 20 C24 30 6 18 0 0Z" fill="#5cc8ff" stroke="#14202c" stroke-width="2.200" stroke-linejoin="round"/><circle cx="30" cy="-18" r="3" fill="#fff"/><circle cx="22" cy="-24" r="2" fill="#fff"/><circle cx="22" cy="14" r="2.400" fill="#fff"/><path d="M6 -6 C16 -14 26 -18 34 -16" stroke="#bfe4ff" stroke-width="2" fill="none" stroke-linecap="round"/>`);
const SP = { X: 52, POKE: 700, GROW: 1300, TALL: 4300, BUD: 3500, OPEN: 4700, FLY: 6000, LANDED: 8500, AWAY: 11400, SHUT: 12300, DOWN: 12600, MS: 14000, H: 112 } as const;
interface Sprout { flip: boolean; fx: Fx[]; prev: number; n: number; h: number; tg: number; tb: number; bx: number; by: number; hy: number; sat: boolean }
const sprout = act<Sprout>({
  id: 'nd-sprout', kind: 'ny', days: ['nyd'], modes: ['page'], ms: SP.MS, phone: false,
  start: (s) => { warm(s, [SOILM, LEAF, BUD, PETALS, FACE, BWING]); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, n: 0, h: 1, tg: -1e9, tb: -1e9, bx: 1e9, by: 0, hy: 0, sat: false }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { X, POKE, GROW, TALL, BUD: TB, OPEN, FLY, LANDED, AWAY, SHUT, DOWN, MS, H } = SP; st.prev = t; ground(s, st.flip);
    const leave = inE(seg(t, DOWN, DOWN + 900)), mound = over(seg(t, 0, 800)) * (1 - seg(t, MS - 500, MS - 100));
    st.h += (1 + 0.13 * st.n - st.h) * min(1, dt * 5);
    const grow = (0.14 * io(seg(t, POKE, GROW)) + 0.86 * io(seg(t, GROW, TALL))) * (1 - leave), Ht = H * grow * st.h;
    // a sneeze: a long breath in with the head going back, and then the head thrown forward
    const sn = t - st.tg, sneeze = sn >= 0 && sn < 1500, tilt = !sneeze ? 0 : sn < 380 ? -0.42 * io(sn / 380) : sn < 520 ? mix(-0.42, 0.5, (sn - 380) / 140) : 0.5 * exp(-(sn - 520) * 0.006) * cos((sn - 520) * 0.02);
    const sway = sin(t / 900) * 5 + ring(t, OPEN, 0.02, 0.004) * 8 + tilt * 34, hx = X + sway * grow, hy = -12 - Ht, open = over(seg(t, OPEN, OPEN + 520)) * (1 - seg(t, SHUT, SHUT + 380)); st.hy = hy;
    if (on(260)) fx(F, PUFF, X, -8, 6, 90, SOIL, { fan: 1.3, life: 0.5, r: 7 }); if (on(POKE)) fx(F, PUFF, X, -16, 4, 70, SOIL, { fan: 0.9, life: 0.4, r: 5 });
    const stemAt = (q: number): [number, number] => [(1 - q) * (1 - q) * X + 2 * q * (1 - q) * (X - 5 * grow) + q * q * hx, (1 - q) * (1 - q) * -10 + 2 * q * (1 - q) * (-10 - Ht * 0.5) + q * q * hy];
    if (Ht > 1.5) { g.lineCap = 'round'; g.strokeStyle = '#1f7a3a'; g.lineWidth = 8; g.beginPath(); g.moveTo(X, -10); g.quadraticCurveTo(X - 5 * grow, -10 - Ht * 0.5, hx, hy); g.stroke(); g.strokeStyle = '#4fbf68'; g.lineWidth = 4.2; g.stroke(); }
    const wave = hold(t, AWAY + 250, AWAY + 450, SHUT - 150, SHUT + 50);
    for (const [q, T, d] of [[0.34, 2300, 1], [0.58, 2900, -1]] as const) { const z = boing(t, T, 0.02, 0.006) * (1 - leave) * (0.68 + 0.17 * st.h), [lx, ly] = stemAt(q); if (z > 0.01) put(s, LEAF, lx, ly, d * (-0.25 + sin(t / 700 + d) * 0.08) - (d > 0 ? wave * (0.55 + sin(t / 90) * 0.4) : 0) + tilt * 0.3, d * z, z); }
    put(s, SOILM, X, 3, 0, 1, mound);
    const budz = over(seg(t, TB, TB + 700)) * (1 - seg(t, OPEN, OPEN + 160)) + seg(t, SHUT + 150, SHUT + 380) * (1 - leave); if (budz > 0.01 && Ht > 8) put(s, BUD, hx, hy + 8, sway * 0.02 + tilt, budz);
    if (open > 0.01) {
      const pz = sneeze && sn > 430 ? 1 - 0.24 * exp(-(sn - 430) * 0.004) : 1, bl = st.bx < 1e8 ? cl((st.bx - hx) / 140, -1, 1) : sin(t / 1500) * 0.5, shut = sneeze && sn < 520, glad = st.sat || (sneeze && sn >= 520) || wave > 0.3;
      at(g, hx, hy, tilt + sway * 0.012, () => {
        put(s, PETALS, 0, 0, t / 2600, pz); put(s, FACE, 0, 0, 0, 1 + (sneeze && sn < 380 ? 0.09 * io(sn / 380) : 0));
        const op = shut || t < OPEN + 650 ? 0 : blink(t, 1); eye(g, -9, -5, 3.6, op, 0.3 + bl * 0.4, glad && !shut); eye(g, 9, -5, 3.6, op, 0.3 + bl * 0.4, glad && !shut);
        smile(g, 0, 6, 15, shut ? (sn < 380 ? 0.45 : 1) : glad ? 0.75 : 0.12);
      }, open);
      if (on(OPEN + 80)) fx(F, SPARK, hx, hy, 10, 260, PETAL, { life: 0.7, r: 7 });
      if (on(st.tg + 430)) fx(F, CONF, hx + 16, hy, 14, 380, PETAL, { dir: -0.3, fan: 1, life: 1.2, r: 7 });
    }
    // the butterfly: in on a wandering line, down onto a petal, up again at a sneeze, and away
    if (t > FLY && t < AWAY + 1900) {
      const ua = io(seg(t, FLY, LANDED)), ul = inE(seg(t, AWAY, AWAY + 1800)), sc = t - (st.tg + 430), sv = sc > 0 && sc < 2200 && st.tg + 430 > LANDED ? hump(sc / 2200) : 0, lp = t - st.tb, la = lp >= 0 && lp < 900 ? io(lp / 900) * TAU : 0;
      const flying = ua < 1 || ul > 0 || sv > 0.02 || la > 0;
      const x = mix(X + 520, hx + 3, ua) + (1 - ua) * sin(t / 260) * 46 + sv * (46 + 50 * sin(sc / 260)) + ul * 640 + sin(t / 240) * 30 * min(1, ul * 4) + sin(la) * 44;
      const y = mix(-270, hy - 45 * open, ua) + (1 - ua) * cos(t / 190) * 30 - sv * (64 + 18 * cos(sc / 210)) - ul * 120 - (1 - cos(la)) * 44;
      const flap = flying ? abs(sin(t / 48)) : 0.62 + 0.38 * sin(t / 520);
      at(g, x, y, flying ? sin(t / 300) * 0.22 : 0.08, () => {
        put(s, BWING, 0, 0, 0, -max(0.12, flap), 1); put(s, BWING, 0, 0, 0, max(0.12, flap), 1);
        g.fillStyle = '#14202c'; g.beginPath(); g.ellipse(0, -2, 2.8, 11, 0, 0, TAU); g.fill(); g.strokeStyle = '#14202c'; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-1, -12); g.quadraticCurveTo(-5, -20, -8, -23); g.moveTo(1, -12); g.quadraticCurveTo(5, -20, 8, -23); g.stroke();
      }, max(0.02, 0.9 * (1 - seg(t, AWAY + 1250, AWAY + 1850))));
      if (on(LANDED)) fx(F, SPARK, x, y, 4, 120, ['#bfe4ff', '#fff'], { life: 0.5, r: 5 });
      st.bx = x; st.by = y; st.sat = !flying;
    } else { st.bx = 1e9; st.sat = false; }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip);
    if (st.bx < 1e8 && near(X, Y, st.bx, st.by - 4, 52)) { if (t - st.tb > 900) st.tb = t; s.sound('jingle'); return true; }
    if (t > SP.GROW && t < SP.SHUT - 200 && X > SP.X - 62 && X < SP.X + 66 && Y > st.hy - 62 && Y < 8) { if (t - st.tg > 800) { st.tg = t; st.n = min(3, st.n + 1); } s.sound('pop'); return true; }
    return false;
  }
});

/* ================================================================== *
 * 3. The morning after (along the foot of a page)
 *    Streamers and party hats lie where they fell, and in the corner a quokka is fast asleep under a hat.
 *    A magpie hops in with a tiny broom and sweeps the lot along the dock, the quokka with it, still asleep, blowing bubbles.
 *    It wakes, sits up in the heap, yawns (so does the magpie), gets to its feet, and the two of them push the heap off together.
 *    Touch the magpie: a hop and a flap. Touch the quokka: asleep, a bubble pops and an ear twitches; awake, it jumps. Touch the heap: paper flies.
 * ================================================================== */
const STREAM_D = 'M-32 0 C-26 -14 -18 -14 -14 -2 C-10 8 -2 8 2 -3 C6 -14 14 -14 18 -3 C22 6 28 6 32 -2';
const streamOf = (id: string, c: string, d: string): Part => part(`stream${id}`, -40, -20, 80, 34, `<path d="${STREAM_D}" stroke="${d}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="${STREAM_D}" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>`);
const STREAMS: readonly Part[] = [streamOf('p', '#ff7ac0', '#b03d80'), streamOf('b', '#4aa3ff', '#1f6fcc'), streamOf('y', '#ffd23f', '#b98a00')];
const CONFS = part('confs', -38, -14, 76, 18, `<g stroke="#00000022" stroke-width=".8"><circle cx="-28" cy="-3" r="4" fill="#ff4d5e"/><rect x="-18" y="-8" width="8" height="6" rx="1" fill="#2f8dff" transform="rotate(20 -14 -5)"/><circle cx="-4" cy="-2.500" r="3.400" fill="#ffc21a"/><rect x="4" y="-6" width="8" height="5" rx="1" fill="#1fae6a" transform="rotate(-25 8 -3)"/><circle cx="19" cy="-3" r="3.800" fill="#b04dff"/><rect x="26" y="-5" width="7" height="5" rx="1" fill="#ff7ac0"/><circle cx="-12" cy="0" r="2.400" fill="#fff"/><circle cx="12" cy="-9" r="2.600" fill="#ff7ac0"/></g>`);
const BROOM = part('broom', -8, -8, 82, 82, `<path d="M0 0 L38 42" stroke="#7a4a22" stroke-width="6" stroke-linecap="round"/><path d="M0 0 L38 42" stroke="#c9975a" stroke-width="2.600" stroke-linecap="round"/><path d="M30 40 L47 33 L68 60 L40 70Z" fill="#f1c84b" stroke="#a9853f" stroke-width="1.600" stroke-linejoin="round"/><path d="M38 47 L48 65 M44 43 L57 63 M49 40 L63 60" stroke="#a9853f" stroke-width="1.400" stroke-linecap="round"/><path d="M31 41 L46 34.500" stroke="#e63946" stroke-width="5.500" stroke-linecap="round"/>`);
const SW = { IN: 600, T0: 1700, TS: 8300, MS: 14300, QS: 1.02, MZ: 1.25, V2: 0.2 } as const;
interface Sweep { flip: boolean; fx: Fx[]; prev: number; got: number[]; n: number; roll: number; pp: number; tm: number; tq: number; tp: number; qx: number; qy: number; mx: number; my: number; px: number }
const sweep = act<Sweep>({
  id: 'nd-sweep', kind: 'ny', days: ['nyd'], modes: ['page'], ms: SW.MS, phone: false,
  start: (s) => { warm(s, [...QUOK_ALL, ...MAG_ALL, ...STREAMS, CONFS, BROOM, HAT]); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, got: [-1, -1, -1, -1, -1, -1], n: 0, roll: 0, pp: NaN, tm: -1e9, tq: -1e9, tp: -1e9, qx: 1e9, qy: 0, mx: 1e9, my: 0, px: 1e9 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s, st.flip), was = st.prev, on = (T: number): boolean => was < T && t >= T, every = (ms: number): boolean => floor(t / ms) !== floor(was / ms), F = st.fx, { IN, T0, TS, QS, MZ, V2 } = SW; st.prev = t;
    const V = (W - 600) / (TS - T0), M0 = W - 40, QX0 = W - 215, WAKE = TS - 650, UP = TS + 250, YAWN = TS + 900, STAND = TS + 2100, PUSH = TS + 2800, PS = 560 - 101 - 62 - 118;
    /* ---- where everything is: the magpie, the tip of its broom, the heap, and the quokka in it ---- */
    const [hx0, hy0, , hsq] = travel(t, [[IN, 2, 380, W + 90, M0, 26]], W + 90), P1 = PS - V2 * max(0, t - PUSH);
    const mx = t < T0 ? hx0 : t < TS ? M0 - V * (t - T0) : t < PUSH ? 560 + 40 * outE(seg(t, TS + 80, TS + 380)) - 109 * io(seg(t, PUSH - 600, PUSH)) : P1 + 212;
    const qx = t < TS ? min(QX0, mx - 163) : t < STAND ? 397 : P1 + 118 - 56 * io(seg(t, STAND, STAND + 400)), P = t < STAND ? qx - 118 : P1;
    if (isNaN(st.pp)) st.pp = P; st.roll += (st.pp - P) / 24; st.pp = P; st.px = P - 26;
    const moving = (t >= T0 && t < TS) || t >= PUSH, tapM = t - st.tm, mhop = tapM >= 0 && tapM < 520 ? hump(tapM / 520) : 0;
    /* ---- what is left of the party: it comes down as the page opens, and is swept up piece by piece ---- */
    const LIT: readonly (readonly [Part, number, number, number])[] = [[STREAMS[0], 1, 0, -7], [HAT, 0.8, 1.42, -17], [CONFS, 1, 0, -2], [STREAMS[1], 1, 0.1, -7], [HAT, 0.8, -1.42, -17], [STREAMS[2], 1, -0.1, -7]];
    for (let j = 0; j < LIT.length; j++) {
      const [pt, z, r0, y0] = LIT[j], x0 = W - 430 - j * ((W - 1010) / 5); if (st.got[j] < 0 && t >= T0 && P + 16 <= x0) { st.got[j] = st.n++; fx(F, CONF, x0, -10, 3, 150, PAPER, { fan: 1, life: 0.6, r: 4 }); }
      const k = st.got[j], fall = 1 - io(seg(t, j * 110, j * 110 + 750));
      if (k < 0) put(s, pt, x0 + sin(t / 230 + j) * 26 * fall, y0 - fall * 200, r0 + fall * sin(t / 180 + j * 2) * 0.9, z);
      else put(s, pt, P - (k % 3) * 24 + (k > 2 ? 12 : 0), y0 - (k > 2 ? 17 : 0) - abs(sin(st.roll * 0.9 + k)) * 5 * (moving ? 1 : 0), r0 + sin(st.roll + k * 1.7) * 0.5 + (t - st.tp < 600 ? ring(t, st.tp, 0.04, 0.006) * 0.8 : 0), z);
    }
    /* ---- the quokka: asleep on its back, awake and darting looks, sitting up, a yawn, on its feet, pushing ---- */
    const sitU = io(seg(t, UP, UP + 520)), yawn = hold(t, YAWN, YAWN + 380, YAWN + 950, YAWN + 1250), push = io(seg(t, PUSH - 250, PUSH + 150)), asleep = t < WAKE, face = t < STAND + 200 ? 1 : -1, tapQ = t - st.tq;
    const [, sy0, sair] = travel(t, [[STAND, 1, 400, 0, 0, 34], [asleep ? 1e12 : st.tq, 1, 440, 0, 0, 42]], 0);
    const Q: QkO = { armN: mix(mix(mix(-0.55, -0.15, sitU), -2.75, yawn), -1.5, push), armF: mix(mix(mix(0.35, 0.25, sitU), -2.95, yawn), -1.25, push), lean: mix(-1.25, 0, sitU) + (asleep ? sin(t / 700) * 0.03 : 0) - yawn * 0.14 + push * 0.3, head: -yawn * 0.3 + (asleep ? 0 : t < UP ? 0.1 : 0),
      open: asleep ? 0 : yawn > 0.35 ? 0 : t < UP ? 1.2 : undefined, look: t < UP ? sin((t - WAKE) / 150) : t < STAND ? 0.8 : 0.4, mouth: yawn > 0.05 ? yawn : t > STAND ? 0.7 : asleep ? 0.05 : 0.3, happy: t > STAND + 400 && !(tapQ >= 0 && tapQ < 440) ? false : t > STAND + 400,
      ear: asleep ? (tapQ >= 0 && tapQ < 500 ? sin(tapQ / 40) * 0.5 : 0) : t < UP ? 0.7 : sair ? -0.4 : 0, hatR: mix(0.95, 0.12, sitU) + ring(t, UP + 520, 0.03, 0.006) * 0.3, hatUp: max(0, ring(t, UP, 0.03, 0.008)) * 8 + (sair ? 5 : 0), top: () => put(s, HAT, 0, 5, 0, 0.6),
      step: push, ph: (PS - P1) / 9 };
    shade(g, qx - (1 - sitU) * 40 * QS, 40 + (1 - sitU) * 36, -sy0, 0.13);
    at(g, qx, sy0, 0, () => quok(s, t, Q), face * QS, QS); st.qx = qx - (1 - sitU) * 44 * QS; st.qy = sy0 - mix(34, 62, sitU) * QS;
    if (asleep) { // bubbles from its nose, one after another
      const nx = qx - 62 * QS, ny = -52 * QS, pop = tapQ >= 0 && tapQ < 900; g.lineWidth = 1.6;
      for (let k = 0; k < 3; k++) { const u = (t / 1500 + k / 3) % 1; if (pop && u > 0.3) continue; g.globalAlpha = (1 - u) * 0.9; g.fillStyle = 'rgba(255,255,255,.7)'; g.strokeStyle = '#6fa9d6'; g.beginPath(); g.arc(nx - 4 + sin(u * 6 + k) * 6, ny - u * 58, 2.5 + u * 7, 0, TAU); g.fill(); g.stroke(); }
      g.globalAlpha = 1;
    }
    if (on(WAKE)) fx(F, SPARK, qx - 62 * QS, -70, 4, 130, ['#fff', '#bfe8ff'], { life: 0.5, r: 6 });
    /* ---- the magpie and its broom ---- */
    const sp = (M0 - mx) / 10, stopT = t - TS, look = t >= TS && t < PUSH - 600;
    const mhead = moving ? 0.1 + 0.17 * sin(sp * 0.8) : t < T0 ? 0.2 * seg(t, IN + 800, T0) : look ? -0.12 - 0.2 * sin(stopT / 380) : 0, mtilt = (moving ? 0.08 : 0) + (look ? -0.12 * outE(seg(stopT, 80, 300)) : 0);
    const M: MagO = { hop: t < T0 ? (hy0 < -1 ? 1 : 0) : mhop, legs: moving ? sin(sp) : 0, head: mhead, tilt: mtilt, fly: mhop > 0.05 ? 0.9 : 0, flap: t / 40, open: hump(seg(t, YAWN + 650, YAWN + 1500)) * 0.9, brow: look && stopT < 900 ? -1 : 0,
      held: () => put(s, BROOM, 0, 0, -(mhead + mtilt) * (mhop > 0.05 ? 0.3 : 0.92) - 0.06 + (moving ? sin(sp * 0.8 + 1.2) * 0.1 : look ? 0.34 * outE(seg(stopT, 80, 300)) : 0), 0.64) };
    const my = (t < T0 ? hy0 : moving ? -abs(sin(sp)) * 3 : 0) - mhop * 36; st.mx = mx; st.my = my - 36 * MZ;
    shade(g, mx, 26 * MZ, -my, 0.14); at(g, mx, my, 0, () => magpie(s, M), -MZ * (1 + hsq), MZ * (1 - hsq));
    if (moving && every(210)) fx(F, PUFF, mx - 104, -4, 1, 50, ['#e9e2d0', '#d9d0b8'], { dir: -0.5, fan: 0.6, life: 0.45, r: 6 });
    if (on(TS + 80)) fx(F, STAR, mx - 20, -76, 3, 200, GOLD, { life: 0.6, r: 5 });
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip), F = st.fx;
    if (near(X, Y, st.mx, st.my, 58)) { if (t - st.tm > 560) st.tm = t; s.sound('jingle'); return true; }
    if (near(X, Y, st.qx, st.qy, 62)) { if (t - st.tq > 560) st.tq = t; if (t < SW.TS - 650) fx(F, DROP, st.qx - 20, st.qy - 40, 5, 150, WATER, { life: 0.4, r: 3 }); s.sound('pop'); return true; }
    if (st.n > 0 && near(X, Y, st.px, -16, 56)) { st.tp = t; fx(F, CONF, st.px, -20, 12, 330, PAPER, { fan: 1.1, life: 1, r: 6 }); s.sound('pop'); return true; }
    return false;
  }
});

/* ================================================================== *
 * 4. A brand-new calendar (a bottom corner of a page)
 *    A quokka carries in a calendar on a pole, last night still on it: a moon and the party's streamers. It stands it up, tears the old page off
 *    (under it is a clean sunrise, no words), folds the old one into a paper plane and lets it go down the length of the dock, with a loop on the way.
 *    Then it shoulders the calendar and goes. Touch the plane: it loops again. Touch the quokka: it hops. Touch the calendar: it rings with light.
 * ================================================================== */
const CAL = part('cal', -68, -208, 136, 216, `<rect x="-4.500" y="-80" width="9" height="82" rx="3" fill="#b98f62" stroke="#6b4a2c" stroke-width="1.600"/><ellipse cx="0" cy="1" rx="15" ry="4.500" fill="#8a5a36" stroke="#5f3b1f" stroke-width="1.400"/><rect x="-62" y="-198" width="124" height="130" rx="9" fill="#fffaf0" stroke="#b9a273" stroke-width="2"/><path d="M-62 -176 V-189 C-62 -194 -58 -198 -53 -198 H53 C58 -198 62 -194 62 -189 V-176Z" fill="#e63946" stroke="#9c1f2b" stroke-width="2" stroke-linejoin="round"/><path d="M-30 -186 V-203 M30 -186 V-203" stroke="#8795ad" stroke-width="4.500" stroke-linecap="round"/><circle cx="-30" cy="-186" r="3.400" fill="#fffaf0"/><circle cx="30" cy="-186" r="3.400" fill="#fffaf0"/>`);
const PAGE_NEW = part('pnew', -53, -48, 106, 96, `<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6cc4fb"/><stop offset="1" stop-color="#fff1c2"/></linearGradient></defs><rect x="-52" y="-47" width="104" height="94" rx="3" fill="#35bfd6"/><path d="M-52 16 V-44 C-52 -46 -51 -47 -49 -47 H49 C51 -47 52 -46 52 -44 V16Z" fill="url(#a)"/>${Array.from({ length: 7 }, (_, i) => { const a = PI + ((i + 0.5) * PI) / 7; return `<path d="M0 16 L${(cos(a - 0.09) * 60).toFixed(1)} ${(16 + sin(a - 0.09) * 60).toFixed(1)} L${(cos(a + 0.09) * 60).toFixed(1)} ${(16 + sin(a + 0.09) * 60).toFixed(1)}Z" fill="#fff6c8" opacity=".75"/>`; }).join('')}<path d="M-25 16 A25 25 0 0 1 25 16Z" fill="#ffc21a" stroke="#e09a00" stroke-width="1.600"/><path d="M-52 16 H52" stroke="#fff" stroke-width="2"/><path d="M-10 23 H10 M-16 31 H16 M-22 39 H22" stroke="#fff6c8" stroke-width="3.400" stroke-linecap="round"/><path d="M-44 26 q5 -3 10 0 M30 30 q5 -3 10 0 M-36 40 q5 -3 10 0" stroke="#fff" stroke-width="1.800" fill="none" stroke-linecap="round" opacity=".8"/><rect x="-52" y="-47" width="104" height="94" rx="3" fill="none" stroke="#c9b48a" stroke-width="1.600"/>`);
const PAGE_OLD = part('pold', -53, -48, 106, 96, `<rect x="-52" y="-47" width="104" height="94" rx="3" fill="#26306e" stroke="#11183f" stroke-width="1.600"/><rect x="-52" y="18" width="104" height="29" fill="#172057"/><path d="M-20 -32 A14 14 0 1 0 -20 -4 A9 14 0 1 1 -20 -32Z" fill="#fff6cf"/><g fill="#fff"><circle cx="8" cy="-34" r="1.600"/><circle cx="30" cy="-22" r="1.300"/><circle cx="-40" cy="-10" r="1.300"/><circle cx="40" cy="-38" r="1.600"/><circle cx="18" cy="-8" r="1.200"/></g><path d="M14 4 l8 -8 M22 4 l0 -11 M30 4 l-8 -8 M10 -4 l12 0 M34 -4 l-12 0" stroke="#ffd23f" stroke-width="1.800" stroke-linecap="round"/><path d="M-44 30 C-38 22 -32 38 -26 30 C-20 22 -14 38 -8 30" stroke="#ff7ac0" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="10" cy="30" r="3" fill="#ff4d5e"/><circle cx="24" cy="36" r="2.600" fill="#ffc21a"/><circle cx="38" cy="28" r="2.800" fill="#1fae6a"/>`);
const PLANE = part('plane', -38, -20, 76, 40, `<path d="M-32 -7 L34 0 L-32 15 L-21 3Z" fill="#26306e" stroke="#0f1640" stroke-width="1.800" stroke-linejoin="round"/><path d="M-32 -7 L34 0 L-21 3Z" fill="#5967c4" stroke="#0f1640" stroke-width="1.400" stroke-linejoin="round"/><circle cx="-10" cy="-2" r="1.800" fill="#fff6cf"/><circle cx="6" cy="-.500" r="1.300" fill="#fff6cf"/><path d="M-21 3 L34 0" stroke="#0f1640" stroke-width="1.200"/>`);
const CA = { PLANT: 2400, TEAR: 2950, FREE: 3650, THROW: 4500, LIFT: 5900, GO: 6500, FLY: 5200, MS: 10400, QS: 1.05, CZ: 0.86, QXS: 250, PX: 330 } as const;
interface Cal { flip: boolean; fx: Fx[]; prev: number; W: number; tl: number; tq: number; tc: number; plx: number; ply: number; qx: number }
/** where the paper plane is at tt: out of the hand, a long dip and climb down the dock, one loop of its own and any it is asked for */
const planeAt = (tt: number, W: number, tl: number): [number, number] => {
  const T1 = CA.THROW + 290, u = (tt - T1) / CA.FLY, x0 = CA.QXS + 36, la = io(seg(u, 0.26, 0.44)) * TAU, lp = tt - tl, lb = lp > 0 && lp < 900 ? io(lp / 900) * TAU : 0;
  return [x0 + (W + 150 - x0) * u + sin(la) * 46 + sin(lb) * 42, -82 - 46 * sin(cl(u) * PI) - 26 * u + 10 * sin(u * 15) * min(1, u * 5) - (1 - cos(la)) * 46 - (1 - cos(lb)) * 42];
};
const calendar = act<Cal>({
  id: 'nd-calendar', kind: 'ny', days: ['nyd'], modes: ['page'], ms: CA.MS, phone: false,
  start: (s) => { warm(s, [...QUOK_ALL, CAL, PAGE_NEW, PAGE_OLD, PLANE]); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, W: s.w / s.k, tl: -1e9, tq: -1e9, tc: -1e9, plx: 1e9, ply: 0, qx: 1e9 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s, st.flip), was = st.prev, on = (T: number): boolean => was < T && t >= T, every = (ms: number): boolean => floor(t / ms) !== floor(was / ms), F = st.fx, { PLANT, TEAR, FREE, THROW, LIFT, GO, FLY, QS, CZ, QXS, PX } = CA; st.prev = t; st.W = W;
    const T1 = THROW + 290, uin = seg(t, 0, PLANT - 150), go = max(0, t - GO), qx = t < GO ? mix(-100, QXS, 1 - (1 - uin) ** 1.5) : QXS - 0.15 * (go < 400 ? (go * go) / 800 : go - 200), face = t < LIFT + 120 ? 1 : -1, walking = uin < 1 || go > 0;
    const pu = io(seg(t, PLANT - 150, PLANT + 420)), lu = io(seg(t, LIFT + 120, LIFT + 600)), carry = 1 - pu + lu, pe = io(seg(t, TEAR, FREE)), fold = seg(t, FREE, FREE + 700), wind = io(seg(t, THROW, THROW + 210)) * (1 - seg(t, THROW + 210, THROW + 300)), thrown = seg(t, THROW + 210, THROW + 330);
    const watch = hold(t, T1, T1 + 250, LIFT - 700, LIFT - 400), proud = hold(t, LIFT - 650, LIFT - 400, LIFT, LIFT + 150), [, jy, jair] = travel(t, [[st.tq, 1, 420, 0, 0, 40]], 0);
    /* ---- the quokka ---- */
    let aN = mix(-1.25, -1.95, pu * (1 - pe)); aN = mix(aN, -1.2, pe); if (t >= FREE) aN = mix(-1.15 + sin(t / 60) * 0.12 * (1 - seg(t, FREE + 600, FREE + 700)), 0.55, wind); if (thrown > 0) aN = mix(0.55, -2.3, thrown) * (1 - seg(t, T1 + 200, T1 + 600)) + 0.2 * seg(t, T1 + 200, T1 + 600); aN = mix(aN, 0.5, proud); aN = mix(aN, -1.25, lu);
    let aF = mix(-0.9, -0.5, pu); if (t >= FREE && t < THROW) aF = -1.35 - sin(t / 60) * 0.12 * (1 - seg(t, FREE + 600, FREE + 700)); aF = mix(aF, -2.6 + sin(t / 110) * 0.32, watch); aF = mix(aF, -0.5, proud); aF = mix(aF, -0.9, lu);
    const Q: QkO = { armN: aN, armF: aF, step: walking ? 1 : 0, ph: qx / 9, lean: -0.1 * pe * (1 - fold) + 0.12 * thrown * (1 - seg(t, T1 + 100, T1 + 500)) + (walking ? 0.05 : 0), head: (t >= FREE && t < THROW ? 0.14 : 0) - watch * 0.16, look: watch > 0.3 ? 1 : proud > 0.3 ? 0.9 : 0.5, mouth: watch > 0.3 ? 0.8 : proud > 0.3 ? 0.6 : pe > 0 && pe < 1 ? 0.3 : 0.15, happy: proud > 0.5, ear: jair ? -0.4 : pe > 0 && pe < 1 ? 0.3 : 0 };
    const [hx, hy] = quokHand(Q), HX = qx + face * QS * hx, HY = jy + QS * hy, rc = -0.42 * face + (walking ? sin(qx / 9) * 0.04 : 0), [cfx, cfy] = turned(0, 24 * CZ, rc);
    /* ---- the calendar: over a shoulder, or standing on its pole ---- */
    const board = (): void => at(g, mix(PX, HX + cfx, carry), mix(0, HY + cfy, carry), mix(0, rc, carry) + ring(t, PLANT + 420, 0.03, 0.007) * 0.05 * (1 - lu) + ring(t, st.tc, 0.035, 0.006) * 0.07, () => {
      put(s, CAL); put(s, PAGE_NEW, 0, -123);
      if (t < FREE) { g.save(); g.translate(0, -170); g.rotate(-0.1 * pe); g.scale(1, 1 - 0.88 * pe); put(s, PAGE_OLD, 0, 47); g.restore(); if (pe > 0.02) { g.strokeStyle = '#11183f'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-52, -170 + 94 * (1 - 0.88 * pe)); g.lineTo(52, -170 + 94 * (1 - 0.88 * pe) - 10 * pe); g.stroke(); } }
      else { const gq = ((t - FREE) / 1500) % 1, gl = hump(gq / 0.5) * (gq < 0.5 ? 1 : 0); if (gl > 0.02) { g.fillStyle = '#fff'; g.globalAlpha = gl; twinkle(g, -38 + gq * 150, -158 + gq * 60, 10 * gl); g.globalAlpha = 1; } }
    }, CZ);
    if (carry > 0.5) board();
    shade(g, qx, 34, -jy, 0.14); at(g, qx, jy, 0, () => quok(s, t, Q), face * QS, QS); st.qx = qx;
    if (carry <= 0.5) board();
    if (on(PLANT + 380)) fx(F, PUFF, PX, -3, 5, 80, ['#e9e2d0', '#d9d0b8'], { fan: 1.4, life: 0.45, r: 6 });
    if (on(FREE)) fx(F, SPARK, PX, -123 * CZ, 10, 300, GOLD, { life: 0.8, r: 8 });
    if (t > FREE && t < LIFT && every(330)) fx(F, SPARK, PX + rnd(-60, 60), -123 * CZ + rnd(-60, 60), 1, 20, GOLD, { life: 0.5, r: 6 });
    /* ---- the old page: in the hand, folded, and away ---- */
    if (t >= FREE && t < T1) { const sx = 1 - io(seg(fold, 0.1, 0.6)), pz = over(seg(fold, 0.5, 1)); if (sx > 0.03) put(s, PAGE_OLD, HX + face * 8, HY - 12, 0.3 + fold * 1.2, 0.46 * sx, 0.46); if (pz > 0.01) put(s, PLANE, HX + face * 6, HY - 8, -0.25 - wind * 0.5, pz * 1.05); if (on(FREE + 400)) fx(F, SPARK, HX, HY - 10, 4, 120, ['#fff', '#bfc8ff'], { life: 0.4, r: 5 }); }
    const pu2 = (t - T1) / FLY;
    if (pu2 >= 0 && pu2 < 1) {
      const [x1, y1] = planeAt(t, W, st.tl), [x0, y0] = planeAt(t - 40, W, st.tl); st.plx = x1; st.ply = y1;
      g.fillStyle = 'rgba(70,90,160,.5)'; g.beginPath(); for (let k = 1; k <= 5; k++) { const [tx, ty] = planeAt(t - k * 85, W, st.tl); if (t - k * 85 > T1) { g.moveTo(tx + 3, ty); g.arc(tx, ty, 3.2 - k * 0.45, 0, TAU); } } g.fill();
      put(s, PLANE, x1, y1, atan2(y1 - y0, x1 - x0), 1.05);
    } else st.plx = 1e9;
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip), F = st.fx;
    if (st.plx < 1e8 && near(X, Y, st.plx, st.ply, 60)) { if (t - st.tl > 950) st.tl = t; fx(F, SPARK, st.plx, st.ply, 5, 160, ['#fff', '#bfc8ff', '#ffd23f'], { life: 0.5, r: 6 }); s.sound('jingle'); return true; }
    if (t > CA.PLANT + 400 && t < CA.LIFT && near(X, Y, CA.PX, -123 * CA.CZ, 70)) { st.tc = t; fx(F, SPARK, CA.PX, -123 * CA.CZ, 10, 300, GOLD, { life: 0.8, r: 8 }); s.sound('found'); return true; }
    if (near(X, Y, st.qx, -55, 60)) { if (t - st.tq > 500) st.tq = t; s.sound('pop'); return true; }
    return false;
  }
});

/* ================================================================== *
 * 5. Off to the beach (along the foot of a page)
 *    The first swim of the year: the kangaroo hops ahead in its board shorts with a boogie board under one arm and zinc on its nose,
 *    the quokka follows in sunglasses and a duck ring, and last comes the magpie, walking backwards, hauling an enormous inflatable flamingo on a string.
 *    Touch any of them: a hop, a spin of the ring, a flap. Touch the flamingo: it bounds up and squeaks out stars.
 * ================================================================== */
const BOOGIE = part('boogie', -62, -22, 124, 44, `<path d="M-54 -14 C-58 -4 -58 4 -54 14 L40 16 C54 12 58 4 58 0 C58 -4 54 -12 40 -16Z" fill="#2f8dff" stroke="#1c56bd" stroke-width="1.800" stroke-linejoin="round"/><path d="M-50 0 H52" stroke="#ffd23f" stroke-width="6" stroke-linecap="round"/><path d="M-44 -9 C-10 -11 20 -11 40 -9" stroke="#bfe4ff" stroke-width="2.400" fill="none" stroke-linecap="round" opacity=".8"/>`);
/** the front of a swim ring with a duck's head on it, as it sits round a quokka's middle */
const DUCK = part('duck', -58, -36, 132, 56, `<path d="M-44 -6 C-44 15 44 15 44 -6" stroke="#b98a00" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M-44 -6 C-44 15 44 15 44 -6" stroke="#ffd23f" stroke-width="18" fill="none" stroke-linecap="round"/><path d="M-30 4 C-12 11 12 11 30 4" stroke="#fff3b0" stroke-width="3.400" fill="none" stroke-linecap="round"/><path d="M56 -20 L70 -15 L56 -10Z" fill="#ff8a3c" stroke="#b3521a" stroke-width="1.400" stroke-linejoin="round"/><circle cx="46" cy="-17" r="13" fill="#ffd23f" stroke="#b98a00" stroke-width="1.800"/><circle cx="50" cy="-20" r="2.400" fill="#20130b"/><circle cx="50.800" cy="-20.800" r=".8" fill="#fff"/>`);
const FLAM_NECK = 'M66 -40 C104 -62 102 -100 76 -116 C54 -130 60 -158 86 -162';
const FLAM = part('flam', -118, -188, 244, 198, `<path d="M-96 -30 L-116 -52 L-100 -24 L-116 -14Z" fill="#ff8fc0" stroke="#c23f88" stroke-width="1.800" stroke-linejoin="round"/><ellipse cx="0" cy="-28" rx="104" ry="30" fill="#ff8fc0" stroke="#c23f88" stroke-width="2"/><ellipse cx="-8" cy="-33" rx="54" ry="12" fill="#e0609f" stroke="#c23f88" stroke-width="1.600"/><path d="M-84 -22 C-50 -4 50 -4 84 -22" stroke="#ffc4df" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M-44 -50 C-22 -78 30 -76 44 -50 C20 -43 -18 -43 -44 -50Z" fill="#ffb1d6" stroke="#c23f88" stroke-width="1.800" stroke-linejoin="round"/><path d="${FLAM_NECK}" stroke="#c23f88" stroke-width="27" fill="none" stroke-linecap="round"/><path d="${FLAM_NECK}" stroke="#ff8fc0" stroke-width="23" fill="none" stroke-linecap="round"/><path d="M98 -172 C116 -172 124 -156 117 -138 C110 -146 103 -152 96 -152Z" fill="#fffaf0" stroke="#c23f88" stroke-width="1.600" stroke-linejoin="round"/><path d="M113 -160 C121 -154 121 -146 117 -138 C112 -146 110 -152 113 -160Z" fill="#20130b"/><circle cx="88" cy="-166" r="3.600" fill="#20130b"/><circle cx="89" cy="-167" r="1.200" fill="#fff"/><path d="M74 -122 C66 -134 68 -148 76 -156" stroke="#ffc4df" stroke-width="4" fill="none" stroke-linecap="round"/>`);
const PR = { MS: 13500, RZ: 0.9, QS: 1.05, MZ: 1.2, FZ: 0.86, HOP: 560, GQ: 215, GM: 385, GF: 300 } as const;
interface Par { flip: boolean; fx: Fx[]; prev: number; tr: number; tq: number; tm: number; tf: number; rx: number; qx: number; mx: number; fxx: number; fy: number }
const parade = act<Par>({
  id: 'nd-parade', kind: 'ny', days: ['nyd'], modes: ['page'], ms: PR.MS, phone: false,
  start: (s) => { warm(s, [...ROO_ALL, ...QUOK_ALL, ...MAG_ALL, BOOGIE, DUCK, FLAM, SHADES]); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, tr: -1e9, tq: -1e9, tm: -1e9, tf: -1e9, rx: 1e9, qx: 1e9, mx: 1e9, fxx: 1e9, fy: 0 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s, st.flip), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { MS, RZ, QS, MZ, FZ, HOP, GQ, GM, GF } = PR; st.prev = t;
    const V = (W + 110 + GM + GF + 130) / (MS - 200), n = ceil((W + 300) / (V * HOP)), base = -110 + V * t;
    /* ---- the flamingo comes last, so it is drawn first: bounding along on its string ---- */
    const tapF = t - st.tf, fb = tapF >= 0 && tapF < 700 ? hump(tapF / 700) : 0, fxx = base - GM - GF - 24 * sin(t / 640), fy = -abs(sin(t / 270)) * 18 - fb * 90, mx = base - GM, mph = mx / 10, my = -abs(sin(mph)) * 4;
    const tapM = t - st.tm, mhop = tapM >= 0 && tapM < 520 ? hump(tapM / 520) : 0, bx = mx - 50 * MZ, by = my - mhop * 36 - 44 * MZ, sx0 = fxx + 96 * FZ, sy0 = fy - 40 * FZ;
    st.fxx = fxx; st.fy = fy - 70; st.mx = mx;
    shade(g, fxx, 92 * FZ, -fy, 0.13);
    at(g, fxx, fy, sin(t / 270) * 0.05 + ring(t, st.tf + 700, 0.03, 0.006) * 0.12 - fb * 0.2, () => put(s, FLAM), FZ * (1 + 0.05 * sin(t / 135)), FZ * (1 - 0.05 * sin(t / 135)));
    g.strokeStyle = '#6b7c93'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx0, sy0); g.quadraticCurveTo((sx0 + bx) / 2, max(sy0, by) + 16 + 10 * sin(t / 270), bx, by); g.stroke();
    if (on(st.tf + 60)) fx(F, STAR, fxx, fy - 90, 6, 300, ['#ff8fc0', '#ffd23f', '#fff'], { life: 0.8, r: 7 });
    /* ---- the magpie, backwards, with the string in its beak ---- */
    shade(g, mx, 26 * MZ, -my + mhop * 36, 0.14);
    at(g, mx, my - mhop * 36, 0, () => magpie(s, { hop: mhop, legs: sin(mph), head: 0.1 + sin(mph * 2) * 0.08, tilt: -0.16, fly: mhop > 0.05 ? 0.9 : 0, flap: t / 40, brow: 1 }), -MZ, MZ);
    /* ---- the quokka in its duck ring and sunglasses ---- */
    const qx = base - GQ, qph = qx / 9, [, qy, qair] = travel(t, [[st.tq, 1, 460, 0, 0, 44]], 0), spin = t - st.tq >= 0 && t - st.tq < 460 ? cos(((t - st.tq) / 460) * TAU) : 1; st.qx = qx;
    const Q: QkO = { armN: -1.0 + sin(qph) * 0.2, armF: -1.15 - sin(qph) * 0.2, step: 1, ph: qph, mouth: 0.7, look: 0.6, ear: qair ? -0.4 : 0, lean: 0.04,
      top: () => { put(s, SHADES, 6, 15, 0, 0.58); g.strokeStyle = '#fff'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(9, 26); g.lineTo(19, 24); g.stroke(); } };
    shade(g, qx, 36, -qy, 0.14); at(g, qx, qy, 0, () => { quok(s, t, Q); put(s, DUCK, 0, -20 - abs(sin(qph)) * 3, sin(qph) * 0.05, spin, 1); }, QS);
    /* ---- the kangaroo out in front: board shorts, zinc on its nose, a boogie board under one arm ---- */
    const [rx, ry, rair, rsq] = travel(t, [[0, n, HOP, -110, -110 + n * V * HOP, 44]], -110), [, jy, jair] = travel(t, [[st.tr, 1, 480, 0, 0, 70]], 0), air = jair || rair, L = rooLegs(air, max(0, rsq) * 1.6); st.rx = rx;
    const R: RooO = { lg: L.lg, drop: L.drop, tail: L.tail, ear: L.ear, armN: [0.5, -0.9], armF: jair ? [-2.6 + sin(t / 80) * 0.3, -0.3] : [-0.5 + 0.5 * sin(air * PI), -0.7], body: 0.08, mouth: 0.7, happy: jair > 0, near: () => put(s, BOOGIE, -4, 2, 1.3, 0.95) };
    shade(g, rx, 60 * RZ, -(ry + jy), 0.14); at(g, rx, ry + jy, 0, () => kanga(s, t, R), RZ * (1 + rsq), RZ * (1 - rsq));
    if (floor(t / HOP) !== floor(was / HOP) && rx > 0 && rx < W) fx(F, PUFF, rx - 10, -4, 4, 70, ['#e9e2d0', '#d9d0b8'], { fan: 1.4, life: 0.4, r: 6 });
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip);
    if (near(X, Y, st.rx, -90, 84)) { if (t - st.tr > 560) st.tr = t; s.sound('jingle'); return true; }
    if (near(X, Y, st.qx, -56, 60)) { if (t - st.tq > 520) st.tq = t; s.sound('pop'); return true; }
    if (near(X, Y, st.mx, -40, 52)) { if (t - st.tm > 560) st.tm = t; s.sound('jingle'); return true; }
    if (near(X, Y, st.fxx, st.fy, 100)) { if (t - st.tf > 760) st.tf = t; s.sound('pop'); return true; }
    return false;
  }
});

export const ACTS: Act<any>[] = [sunrise, sprout, sweep, calendar, parade];
