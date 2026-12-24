import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * New Year's Eve alone: the party before the bells.
 * Along the foot of a page: a conga line, two party poppers, a rocket that will not light, a countdown rehearsed by five frogs, and the year written with a sparkler.
 * Over the screensaver's picture: a quokka carried up by the year in balloons, and a magpie with a party blower that has a party blower of its own.
 * The only digits anywhere are those of the year that is coming, taken from the date.
 * Every character is a puppet of separate drawings, each about its own joint (0, 0); one unit is one px at 1920 x 1080.
 * A character's own 0, 0 is the ground between its feet, and it faces right.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
/** an act, with the type of what it keeps worked out from `start` */
const act = <S>(a: Act<S>): Act<S> => a;

/* ---------------- timing ---------------- */
const { PI, sin, cos, abs, min, max, floor, exp, atan2, hypot } = Math, TAU = PI * 2;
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
const part = (id: string, x: number, y: number, w: number, h: number, svg: string): Part => ({ id: `ne-${id}`, x, y, w, h, svg });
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
const starPath = (g: G, x: number, y: number, r: number, rot = 0, inner = 0.48): void => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - PI / 2 + (i * PI) / 5, l = i % 2 ? r * inner : r; g.lineTo(x + cos(a) * l, y + sin(a) * l); } g.closePath(); };

/* ---------------- dust, sparks, drops and paper: throwaway bits, in the act's own units ---------------- */
const PUFF = 0, SPARK = 1, DROP = 2, CONF = 3, STAR = 4;
interface Fx { k: number; x: number; y: number; vx: number; vy: number; a: number; life: number; r: number; c: string; rot: number; vr: number }
const GOLD = ['#ffc21a', '#ffdf6b', '#ff9f1a', '#fff3b8'], PAPER = ['#ff4d5e', '#ffc21a', '#1fae6a', '#2f8dff', '#b04dff', '#ff7ac0', '#ffffff'], SAND = ['#e8d3a8', '#f3e4c3', '#d9c08f'], SOOT = ['#3a3540', '#5a5560', '#2a2630'];
/** the acts' own dice for the throwaway bits: seeded in `start` from the one number an act asks the browser for, so a frame never asks for another */
let rs = 0x2f6e2b1;
const rand = (): number => { rs = (rs + 0x6d2b79f5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const reseed = (): number => { const seed = floor(Math.random() * 1e9); rs = seed | 0; return seed; };
const rnd = (a: number, b: number): number => a + rand() * (b - a);
const fx = (to: Fx[], k: number, x: number, y: number, n: number, speed: number, cols: readonly string[], o: { dir?: number; fan?: number; life?: number; r?: number; cap?: number } = {}): void => {
  for (let i = 0; i < n && to.length < (o.cap ?? 150); i++) { const a = (o.dir ?? -PI / 2) + rnd(-1, 1) * (o.fan ?? PI), v = speed * rnd(0.35, 1);
    to.push({ k, x, y, vx: cos(a) * v, vy: sin(a) * v, a: 0, life: (o.life ?? 0.8) * rnd(0.7, 1.15), r: (o.r ?? 6) * rnd(0.7, 1.25), c: cols[floor(rand() * cols.length)], rot: rnd(0, TAU), vr: rnd(-8, 8) }); }
};
const drawFx = (g: G, list: Fx[], dt: number, fade = 1, edge = false): void => {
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
    else if (p.k === SPARK) { g.globalAlpha = min(1, (1 - u) * 2.2) * fade; twinkle(g, p.x, p.y, p.r * (1.15 - u * 0.6)); if (edge) { g.strokeStyle = '#8a4b00'; g.lineWidth = 1.2; g.stroke(); } }
    else if (p.k === DROP) { g.globalAlpha = min(1, (1 - u) * 3) * fade; const a = atan2(p.vy, p.vx); g.beginPath(); g.ellipse(p.x, p.y, p.r * 1.35, p.r * 0.8, a, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x - p.r * 0.2, p.y - p.r * 0.25, p.r * 0.28, 0, TAU); g.fill(); }
    else if (p.k === CONF) { g.globalAlpha = min(1, (1 - u) * 3) * fade; const c = cos(p.rot), sn = sin(p.rot), f = cos(p.a * 9 + p.vr), w = p.r, h = p.r * 0.6 * f; g.beginPath(); g.moveTo(p.x - c * w + sn * h, p.y - sn * w - c * h); g.lineTo(p.x + c * w + sn * h, p.y + sn * w - c * h); g.lineTo(p.x + c * w - sn * h, p.y + sn * w + c * h); g.lineTo(p.x - c * w - sn * h, p.y - sn * w + c * h); g.closePath(); g.fill(); if (edge) { g.strokeStyle = '#2b1a10'; g.lineWidth = 1.1; g.lineJoin = 'round'; g.stroke(); } }
    else { g.globalAlpha = min(1, (1 - u) * 3) * fade; starPath(g, p.x, p.y, p.r, p.rot); g.fill(); g.strokeStyle = edge ? '#6b3a00' : 'rgba(120,70,0,.45)'; g.lineWidth = edge ? 1.5 : 1.2; g.stroke(); }
  }
  g.globalAlpha = 1;
};
/** a soft shadow on the floor under something at height `up` */
const shade = (g: G, x: number, w: number, up = 0, a = 0.16): void => { const f = 1 / (1 + max(0, up) / 140); g.fillStyle = `rgba(40,30,60,${(a * f).toFixed(3)})`; g.beginPath(); g.ellipse(x, 1, w * (0.6 + 0.4 * f), 5 * f + 1.5, 0, 0, TAU); g.fill(); };

/* ---------------- a magpie, about 60 tall ---------------- */
const ME = '#8795ad';
const M_TAIL = part('mtail', -56, -44, 42, 30, `<path d="M-18 -40 L-52 -24 L-48 -17 L-14 -27Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400" stroke-linejoin="round"/><path d="M-18 -40 L-30 -34.500 L-26 -23.500 L-14 -27Z" fill="#f6f7fb"/>`);
const M_BODY = part('mbody', -30, -56, 62, 48, `<path d="M-24 -30 C-22 -47 4 -53 19 -43 C29 -35 25 -17 9 -12 C-8 -8 -25 -15 -24 -30Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400"/><path d="M-24 -30 C-23 -39 -15 -45 -6 -48 C-11 -41 -15 -33 -15 -24 C-19 -25 -23 -27 -24 -30Z" fill="#f6f7fb"/><path d="M-8 -12 C2 -9 14 -12 20 -20 C12 -15 0 -14 -8 -12Z" fill="#3a4257"/>`);
const M_HEAD = part('mhead', -16, -24, 56, 34, `<path d="M15 -12 L37 -5 L15 0Z" fill="#dfe6ee" stroke="${ME}" stroke-width="1.200" stroke-linejoin="round"/><path d="M28 -8 L37 -5 L28 -2.500Z" fill="#39424f"/><circle cx="4" cy="-8" r="13.500" fill="#1d2230" stroke="${ME}" stroke-width="1.400"/><path d="M-9 -4 C-11 -12 -7 -19 -1 -21 C-5 -14 -5 -8 -3 -1 C-6 -1 -8 -2 -9 -4Z" fill="#f6f7fb"/><circle cx="9" cy="-11" r="4.200" fill="#d9662a"/><circle cx="9.800" cy="-11" r="2.200" fill="#160d06"/><circle cx="10.600" cy="-12" r=".9" fill="#fff"/>`);
/** the lower half of the beak, about its hinge, for singing */
const M_JAW = part('mjaw', -3, -4, 26, 13, `<path d="M0 -2 L20 .5 L0 6Z" fill="#b9c3d0" stroke="${ME}" stroke-width="1.100" stroke-linejoin="round"/><path d="M0 -1 L15 .6 L0 3.500Z" fill="#e4576b"/>`);
const M_WING = part('mwing', -34, -10, 46, 34, `<path d="M4 -5 C-10 -7 -26 4 -31 18 C-15 20 0 13 7 2Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400" stroke-linejoin="round"/><path d="M-4 1 C-13 5 -20 10 -25 15 C-16 14 -8 10 -1 5Z" fill="#f6f7fb"/>`);
const M_FLAP = part('mflap', -26, -64, 42, 72, `<path d="M-8 3 C-19 -14 -21 -40 -11 -60 C-4 -56 2 -50 6 -40 C11 -26 11 -10 8 3Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400" stroke-linejoin="round"/><path d="M-6 -4 C-11 -12 -12 -22 -9 -30 C-2 -24 2 -14 2 -4Z" fill="#f6f7fb"/><path d="M-9 -44 L-4 -36 M-3 -50 L1 -40" stroke="#454e63" stroke-width="1.600" stroke-linecap="round"/>`);
interface MagO { hop?: number; head?: number; fly?: number; flap?: number; tilt?: number; held?: () => void; legs?: number; open?: number; brow?: number; top?: () => void }
/** `fly` 0 on its feet to 1 on the wing; `flap` is the wingbeat's phase; `open` the beak, for a song; `brow` a frown (up to 1) or a worried look (down to -1) */
const magpie = (s: Stage, o: MagO): void => {
  const g = s.g, fly = o.fly ?? 0, hop = o.hop ?? 0, w = sin(o.flap ?? 0);
  g.strokeStyle = '#39424f'; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round';
  const tuck = fly * 8 + hop * 5, lg = o.legs ?? 0;
  g.beginPath(); for (const [x, d] of [[-3, -1], [8, 1]] as const) { const fx = x + lg * d * 6; g.moveTo(x, -16); g.lineTo(fx, -tuck); g.moveTo(fx - 5, -tuck); g.lineTo(fx + 7, -tuck); } g.stroke();
  at(g, 0, 0, (o.tilt ?? 0) - fly * 0.18, () => {
    if (fly > 0.3) put(s, M_FLAP, -2, -40, -0.75 + w * 1.25, 0.92);
    put(s, M_TAIL, 0, 0, fly * 0.2); put(s, M_BODY);
    at(g, 14, -40, o.head ?? 0, () => { if (o.open) put(s, M_JAW, 14, -3, 0.62 * o.open); if (o.held) at(g, 34, -5, 0, o.held); put(s, M_HEAD); if (o.top) at(g, 2, -20, -0.12, o.top);
      const b = o.brow ?? 0; if (abs(b) > 0.05) { g.globalAlpha = min(1, abs(b)); g.strokeStyle = '#f6f7fb'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(3.5, b > 0 ? -18.5 : -14.5); g.lineTo(14, b > 0 ? -14.2 : -18); g.stroke(); g.globalAlpha = 1; } });
    if (fly > 0.3) put(s, M_FLAP, 3, -37, -0.45 + w * 1.35); else put(s, M_WING, 4, -38, hop * -0.5);
  });
};
const MAG_ALL: readonly Part[] = [M_TAIL, M_BODY, M_HEAD, M_JAW, M_WING, M_FLAP];

/* ---------------- a kangaroo on two feet, about 190 tall, in a bow tie for the party ---------------- */
const RE = '#7d4a26';
const R_TAIL = part('rtail', -100, -18, 116, 66, `<path d="M2 -12 C-18 -4 -36 14 -72 17 C-94 20 -94 34 -74 36 C-42 40 -4 34 10 12Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/>`);
const R_TH = part('rth', -24, -22, 48, 68, `<path d="M-17 -8 C-20 14 -8 34 3 39 C14 42 21 31 19 14 C18 -5 8 -17 -4 -17 C-10 -17 -16 -14 -17 -8Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/><path d="M-12 -6 C-14 10 -7 24 2 31" stroke="#c98d59" stroke-width="4" fill="none" stroke-linecap="round"/>`);
const R_SH = part('rsh', -16, -12, 62, 50, `<path d="M-8 -4 L-9 21 C-9 28 -5 31 2 31 L34 31 C42 31 42 22 33 21 L9 17 L8 -4 C6 -9 -6 -9 -8 -4Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M26 22 L28 30 M33 22 L35 30" stroke="${RE}" stroke-width="2"/>`);
const R_BODY = part('rbody', -44, -100, 88, 126, `<path d="M-30 4 C-37 -30 -20 -70 -4 -86 C6 -94 20 -90 22 -74 C26 -46 36 -20 29 4 C18 21 -20 21 -30 4Z" fill="#c07d49" stroke="${RE}" stroke-width="1.600"/><path d="M4 -20 C20 -20 29 -10 27 3 C20 16 4 16 0 6 C-2 -4 -2 -18 4 -20Z" fill="#efd3ad"/><path d="M11 -68 L-1 -76 L0 -60Z M11 -68 L23 -76 L22 -60Z" fill="#7a3cff" stroke="#3d1a8a" stroke-width="1.400" stroke-linejoin="round"/><circle cx="11" cy="-68" r="3.600" fill="#b78bff" stroke="#3d1a8a" stroke-width="1.200"/>`);
const R_HEAD = part('rhead', -26, -46, 92, 66, `<path d="M-15 2 C-20 -22 -6 -37 13 -35 C25 -33 34 -23 48 -19 C58 -16 57 -4 46 -2 L18 4 C8 13 -9 14 -15 2Z" fill="#c07d49" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M26 -12 C36 -18 48 -19 48 -19 C58 -16 57 -4 46 -2 L18 4 C16 -2 20 -9 26 -12Z" fill="#efd3ad"/><ellipse cx="52" cy="-15" rx="5.500" ry="4.500" fill="#2b1a10"/><circle cx="50.500" cy="-16.500" r="1.400" fill="#fff"/><path d="M30 -2 C36 1 42 -1 47 -5" stroke="#8f5630" stroke-width="2.400" fill="none" stroke-linecap="round"/><circle cx="20" cy="-6" r="5" fill="#f08a6a" opacity=".5"/>`);
const R_EAR = part('rear', -15, -48, 30, 54, `<path d="M-6 2 C-13 -18 -7 -36 1 -43 C10 -34 12 -14 7 2Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-3 -2 C-7 -18 -3 -30 1 -35 C6 -28 7 -14 4 -2Z" fill="#f3c3b0"/>`);
const R_ARM = part('rarm', -11, -11, 22, 44, `<path d="M-7.500 -3 C-8 10 -7 22 -5.500 27 C-1 31 5 30 6.500 26 L8 -2 C6 -9 -6 -9 -7.500 -3Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/>`);
const R_FORE = part('rfore', -10, -10, 20, 44, `<path d="M-6 -3 L-5.500 17 H5.500 L6 -3 C5 -8 -5 -8 -6 -3Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/><circle cx="0" cy="23" r="7.500" fill="#a8683a" stroke="${RE}" stroke-width="1.600"/>`);
interface RooO { ph?: number; step?: number; lg?: [number, number, number, number]; drop?: number; armN: [number, number]; armF: [number, number]; head?: number; body?: number; ear?: number; tail?: number;
  open?: number; happy?: boolean; mouth?: number; hatR?: number; near?: () => void; far?: () => void; top?: () => void }
const turned = (x: number, y: number, r: number): [number, number] => [x * cos(r) - y * sin(r), x * sin(r) + y * cos(r)];
/** where a hand is, in the kangaroo's own units */
const rooHand = (o: RooO, nearSide = true): [number, number] => {
  const [a, b] = nearSide ? o.armN : o.armF, sx = nearSide ? -4 : 14, sy = nearSide ? -70 : -72, ex = sx - 25 * sin(a), ey = sy + 25 * cos(a), [x, y] = turned(ex - 24 * sin(a + b), ey + 24 * cos(a + b), o.body ?? 0);
  return [x, y - 58 + (o.drop ?? 0)];
};
/** where a hat sits, in the kangaroo's own units */
const rooTop = (o: RooO): [number, number] => { const [hx, hy] = turned(3, -31, o.head ?? 0), [x, y] = turned(hx + 7, hy - 84, o.body ?? 0); return [x, y - 58 + (o.drop ?? 0)]; };
const rArm = (s: Stage, x: number, y: number, a: number, b: number, f?: () => void): void => at(s.g, x, y, a, () => { put(s, R_ARM); at(s.g, 0, 25, b, () => { if (f) at(s.g, 0, 24, 0, f); put(s, R_FORE); }); });
const kanga = (s: Stage, t: number, o: RooO): void => {
  const g = s.g, st = o.step ?? 0, ph = o.ph ?? 0, dy = o.drop ?? 0;
  const leg = (p: number, x: number, th?: number, sh?: number): void => { const l = max(0, sin(p)) * st, b = max(0, -sin(p)) * st; at(g, x, -62 + dy, th ?? -l * 1.05 + b * 0.3, () => { at(g, 8, 32, sh ?? l * 1.15 - b * 0.1, () => put(s, R_SH)); put(s, R_TH); }); };
  const br = o.body ?? 0;
  put(s, R_TAIL, -20, -58 + dy, (o.tail ?? 0) + 0.02); leg(ph + PI, 6, o.lg?.[2], o.lg?.[3]);
  at(g, 0, -58 + dy, br, () => {
    rArm(s, 14, -72, o.armF[0], o.armF[1], o.far); put(s, R_BODY);
    at(g, 7, -84, o.head ?? 0, () => {
      const f = o.ear ?? 0; put(s, R_EAR, -1, -28, -0.5 + f); put(s, R_EAR, 13, -31, 0.2 + f * 0.8, 0.95); put(s, R_HEAD);
      eye(g, 18, -20, 5, o.open ?? blink(t, 2), 0.3, o.happy); if (o.mouth) smile(g, 38, -4, 13, o.mouth); if (o.top) at(g, 3, -31, -0.1 + f * 0.25 + (o.hatR ?? 0), o.top);
    });
  });
  leg(ph, -8, o.lg?.[0], o.lg?.[1]);
  at(g, 0, -58 + dy, br, () => rArm(s, -4, -70, o.armN[0], o.armN[1], o.near));
};
const ROO_ALL: readonly Part[] = [R_TAIL, R_TH, R_SH, R_HEAD, R_EAR, R_ARM, R_FORE, R_BODY];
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
/** a kangaroo's legs for a hop (`air` from `travel`) or a crouch of `c` radians, and how far the hips drop */
const rooLegs = (air: number, c = 0): { lg: [number, number, number, number]; drop: number; tail: number; ear: number } => {
  if (air > 0) { const th = 0.5 * cos(air * PI) - 0.2, sh = sin(air * PI) * 0.9 + 0.1; return { lg: [th, sh, th + 0.12, sh], drop: 0, tail: -0.28 * sin(air * PI), ear: 0.4 * sin(air * PI) }; }
  return { lg: [-c, c, -c, c], drop: 32 * (1 - cos(c)) + 8 * sin(c), tail: c * 0.2, ear: -c * 0.2 };
};

/* ---------------- four friends on one skeleton, about 105 tall and half turned to us: a quokka, a wombat, a possum and a koala ---------------- */
interface Skin { tail: Part; foot: Part; body: Part; head: Part; ear: Part; arm: Part; eyes: readonly [number, number, number, number, number, number]; mouth: readonly [number, number, number]; ears: readonly [number, number, number, number, number]; hat: number }
const QE = '#5f3b1f';
const QUOKKA: Skin = {
  tail: part('qtail', -58, -26, 48, 30, `<path d="M-16 -18 C-34 -16 -51 -9 -54 -3 C-43 2 -28 0 -14 -6Z" fill="#8a5a36" stroke="${QE}" stroke-width="1.600" stroke-linejoin="round"/>`),
  foot: part('qfoot', -14, -12, 36, 15, `<ellipse cx="4" cy="-5" rx="15" ry="5.500" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/>`),
  body: part('qbody', -36, -64, 72, 70, `<path d="M-25 -2 C-33 -22 -27 -50 -2 -58 C24 -52 32 -24 26 -2 C14 5 -14 5 -25 -2Z" fill="#a9743f" stroke="${QE}" stroke-width="1.600"/><path d="M1 -46 C17 -42 23 -22 19 -6 C9 0 -7 0 -13 -6 C-17 -24 -11 -42 1 -46Z" fill="#e3c298"/>`),
  head: part('qhead', -38, -60, 80, 66, `<ellipse cx="2" cy="-26" rx="31" ry="27" fill="#a9743f" stroke="${QE}" stroke-width="1.600"/><ellipse cx="9" cy="-15" rx="21" ry="14.500" fill="#dbb587"/><ellipse cx="17" cy="-22" rx="6.500" ry="4.600" fill="#2b1a10"/><ellipse cx="15.500" cy="-23.500" rx="2" ry="1.200" fill="#fff" opacity=".8"/><circle cx="-10" cy="-13" r="5.500" fill="#ff8f7a" opacity=".55"/><circle cx="31" cy="-14" r="4.500" fill="#ff8f7a" opacity=".55"/>`),
  ear: part('qear', -14, -14, 28, 28, `<circle r="11.500" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/><circle cx="1" cy="1" r="6.500" fill="#e9b7a0"/>`),
  arm: part('qarm', -9, -8, 18, 42, `<path d="M-6 -2 C-7 10 -6 18 -4 23 C0 30 6 29 6.500 23 L7 -1 C5 -7 -5 -7 -6 -2Z" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/><circle cx="1" cy="25" r="6" fill="#a9743f" stroke="${QE}" stroke-width="1.400"/>`),
  eyes: [-5, -31, 4.8, 22, -32, 4.4], mouth: [16, -12, 17], ears: [-20, -46, 23, -48, 0], hat: -46,
};
const WE = '#463c3b';
const WOMBAT: Skin = {
  tail: part('wtail', -40, -22, 22, 20, `<path d="M-21 -17 C-31 -17 -37 -11 -33 -6 C-29 -3 -22 -5 -20 -9Z" fill="#7d716e" stroke="${WE}" stroke-width="1.600" stroke-linejoin="round"/>`),
  foot: part('wfoot', -15, -13, 38, 16, `<ellipse cx="4" cy="-5.500" rx="16" ry="6" fill="#6f6461" stroke="${WE}" stroke-width="1.600"/><path d="M13 -8 V-3 M17 -7 V-3.500" stroke="${WE}" stroke-width="1.300" stroke-linecap="round"/>`),
  body: part('wbody', -42, -64, 84, 72, `<path d="M-31 -2 C-41 -22 -33 -50 -2 -58 C30 -52 39 -24 32 -2 C17 6 -17 6 -31 -2Z" fill="#8b7f7c" stroke="${WE}" stroke-width="1.600"/><path d="M2 -44 C20 -40 27 -22 23 -6 C12 1 -8 1 -15 -6 C-20 -24 -13 -40 2 -44Z" fill="#b9aca4"/>`),
  head: part('whead', -40, -58, 84, 66, `<ellipse cx="2" cy="-25" rx="34" ry="26" fill="#8b7f7c" stroke="${WE}" stroke-width="1.600"/><ellipse cx="11" cy="-13" rx="22" ry="13.500" fill="#b9aca4"/><rect x="7.500" y="-27" width="20" height="13" rx="6.500" fill="#3a2f2e"/><ellipse cx="14" cy="-23.500" rx="3.200" ry="1.500" fill="#fff" opacity=".7"/><circle cx="-13" cy="-12" r="5.500" fill="#f29a8a" opacity=".5"/><circle cx="33" cy="-13" r="4" fill="#f29a8a" opacity=".5"/>`),
  ear: part('wear', -11, -11, 22, 22, `<circle r="8.800" fill="#7d716e" stroke="${WE}" stroke-width="1.600"/><circle cx=".5" cy="1" r="4.600" fill="#c9a79c"/>`),
  arm: part('warm', -10, -8, 20, 42, `<path d="M-7 -2 C-8 10 -7 18 -5 23 C-1 30 6 29 7 23 L8 -1 C6 -7 -6 -7 -7 -2Z" fill="#7d716e" stroke="${WE}" stroke-width="1.600"/><circle cx="1" cy="25" r="6.500" fill="#8b7f7c" stroke="${WE}" stroke-width="1.400"/>`),
  eyes: [-8, -33, 4.2, 20, -34.5, 3.9], mouth: [17, -8.5, 15], ears: [-25, -43, 27, -44, 0], hat: -47,
};
const PE = '#474c5c';
const POSSUM: Skin = {
  tail: part('ptail', -74, -62, 66, 62, `<path d="M-14 -12 C-36 -6 -58 -14 -60 -32 C-61 -47 -44 -52 -40 -41 C-38 -34 -46 -31 -48 -37" fill="none" stroke="${PE}" stroke-width="11.500" stroke-linecap="round"/><path d="M-14 -12 C-36 -6 -58 -14 -60 -32 C-61 -47 -44 -52 -40 -41 C-38 -34 -46 -31 -48 -37" fill="none" stroke="#7f8698" stroke-width="8.300" stroke-linecap="round"/>`),
  foot: part('pfoot', -14, -12, 36, 15, `<ellipse cx="4" cy="-5" rx="15" ry="5.500" fill="#7f8698" stroke="${PE}" stroke-width="1.600"/>`),
  body: part('pbody', -36, -64, 72, 70, `<path d="M-23 -2 C-31 -22 -25 -50 -2 -58 C22 -52 30 -24 24 -2 C13 5 -13 5 -23 -2Z" fill="#969dae" stroke="${PE}" stroke-width="1.600"/><path d="M1 -46 C16 -42 22 -22 18 -6 C9 0 -6 0 -12 -6 C-16 -24 -10 -42 1 -46Z" fill="#f3ead9"/>`),
  head: part('phead', -36, -60, 80, 66, `<path d="M-29 -25 C-29 -45 -11 -54 5 -52 C24 -50 37 -38 39 -22 C40 -9 28 1 8 1 C-13 1 -29 -8 -29 -25Z" fill="#969dae" stroke="${PE}" stroke-width="1.600"/><path d="M-8 -9 C-2 -22 30 -26 38 -18 C39 -8 28 0 8 0 C0 0 -6 -3 -8 -9Z" fill="#f3ead9"/><ellipse cx="22" cy="-21" rx="5.400" ry="4" fill="#ff8fa3" stroke="#b8566b" stroke-width="1.200"/><path d="M30 -12 L41 -15 M30 -9 L41 -7 M2 -9 L-8 -11" stroke="${PE}" stroke-width="1" stroke-linecap="round" opacity=".7"/><circle cx="-13" cy="-13" r="5" fill="#ff9fb0" opacity=".5"/><circle cx="33" cy="-13" r="3.600" fill="#ff9fb0" opacity=".5"/>`),
  ear: part('pear', -12, -30, 24, 38, `<path d="M-7 5 C-13 -9 -8 -22 0 -27 C9 -21 12 -8 7 5Z" fill="#7f8698" stroke="${PE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-3.500 2 C-7 -8 -4 -17 0 -21 C5 -16 6.500 -8 4 2Z" fill="#ffc2cc"/>`),
  arm: part('parm', -9, -8, 18, 42, `<path d="M-6 -2 C-7 10 -6 18 -4 23 C0 30 6 29 6.500 23 L7 -1 C5 -7 -5 -7 -6 -2Z" fill="#7f8698" stroke="${PE}" stroke-width="1.600"/><circle cx="1" cy="25" r="6" fill="#ffc2cc" stroke="${PE}" stroke-width="1.400"/>`),
  eyes: [-6, -31, 5.6, 16, -33, 5], mouth: [18, -10, 13], ears: [-19, -44, 20, -47, 0.34], hat: -47,
};
const KE = '#4d5562';
const KOALA: Skin = {
  tail: part('ktail', -34, -20, 16, 16, `<circle cx="-25" cy="-11" r="6" fill="#8791a0" stroke="${KE}" stroke-width="1.600"/>`),
  foot: part('kfoot', -14, -12, 36, 15, `<ellipse cx="4" cy="-5" rx="15" ry="5.500" fill="#6f7a8a" stroke="${KE}" stroke-width="1.600"/>`),
  body: part('kbody', -36, -64, 72, 70, `<path d="M-25 -2 C-33 -22 -27 -50 -2 -58 C24 -52 32 -24 26 -2 C14 5 -14 5 -25 -2Z" fill="#9aa3b0" stroke="${KE}" stroke-width="1.600"/><path d="M1 -46 C17 -42 23 -22 19 -6 C9 0 -7 0 -13 -6 C-17 -24 -11 -42 1 -46Z" fill="#f2f4f7"/>`),
  head: part('khead', -38, -60, 80, 66, `<ellipse cx="2" cy="-26" rx="31" ry="27" fill="#9aa3b0" stroke="${KE}" stroke-width="1.600"/><ellipse cx="10" cy="-12" rx="19" ry="11" fill="#c5ccd6"/><ellipse cx="13" cy="-22" rx="7.500" ry="10.500" fill="#2b2a33"/><ellipse cx="10.500" cy="-27" rx="2.200" ry="3" fill="#fff" opacity=".6"/><circle cx="-12" cy="-12" r="5.500" fill="#ff9fb0" opacity=".55"/><circle cx="31" cy="-13" r="4.200" fill="#ff9fb0" opacity=".55"/>`),
  ear: part('kear', -20, -20, 40, 40, `<path d="M0 -16 C5 -19 11 -17 13 -12 C18 -9 19 -2 15 2 C17 8 12 15 6 14 C1 18 -6 17 -8 13 C-14 13 -18 7 -16 1 C-20 -4 -17 -11 -11 -13 C-9 -17 -3 -19 0 -16Z" fill="#8791a0" stroke="${KE}" stroke-width="1.600" stroke-linejoin="round"/><circle cx="0" cy="0" r="8.500" fill="#f6cdd4"/>`),
  arm: part('karm', -9, -8, 18, 42, `<path d="M-6 -2 C-7 10 -6 18 -4 23 C0 30 6 29 6.500 23 L7 -1 C5 -7 -5 -7 -6 -2Z" fill="#8791a0" stroke="${KE}" stroke-width="1.600"/><circle cx="1" cy="25" r="6" fill="#6f7a8a" stroke="${KE}" stroke-width="1.400"/>`),
  eyes: [-8, -30, 4.4, 26, -31, 4], mouth: [14, -5.5, 12], ears: [-27, -42, 30, -43, 0], hat: -49,
};
const skinAll = (k: Skin): Part[] => [k.tail, k.foot, k.body, k.head, k.ear, k.arm];
interface PalO { ph?: number; step?: number; lean?: number; head?: number; open?: number; happy?: boolean; mouth?: number; look?: number; armN: number; armF: number; hatUp?: number; hatR?: number; ear?: number; near?: () => void; far?: () => void; tail?: number; top?: () => void; kick?: number; back?: () => void }
/** where the near hand is, in a friend's own units */
const palHand = (o: PalO, nearSide = true): [number, number] => { const a = sin(o.ph ?? 0), st = o.step ?? 0, [hx, hy] = turned(1, 25, nearSide ? o.armN : o.armF), [x, y] = turned(hx + (nearSide ? -12 : 17), hy + (nearSide ? -43 : -45), (o.lean ?? 0) + a * 0.05 * st); return [x, y - abs(a) * 3 * st]; };
/** `kick`: the near foot thrown out in front (0 to 1); `back`: something drawn behind everything, in the body's frame */
const pal = (s: Stage, t: number, k: Skin, o: PalO): void => {
  const g = s.g, st = o.step ?? 0, ph = o.ph ?? 0, a = sin(ph), bob = abs(a) * 3 * st, kick = o.kick ?? 0, lean = (o.lean ?? 0) + a * 0.05 * st;
  if (o.back) at(g, 0, -bob, lean, o.back);
  put(s, k.tail, 0, -bob * 0.5, (o.tail ?? 0) + a * 0.12 * st);
  put(s, k.foot, 13 + a * 7 * st, 1 - max(0, -a) * 7 * st, -max(0, -a) * 0.3 * st);
  at(g, 0, -bob, lean, () => {
    at(g, 17, -45, o.armF, () => { if (o.far) at(g, 1, 25, 0, o.far); put(s, k.arm); });
    put(s, k.body);
    at(g, 1, -52, o.head ?? 0, () => {
      const e = o.ear ?? 0, [x0, y0, x1, y1, er] = k.ears; put(s, k.ear, x0, y0 + e * 3, -er - e * 0.5); put(s, k.ear, x1, y1 + e * 3, er + e * 0.5); put(s, k.head);
      const op = o.open ?? blink(t, 5), lx = o.look ?? 0, [ax, ay, ar, bx, by, br] = k.eyes, [mx, my, mw] = k.mouth;
      eye(g, ax + lx * 2, ay, ar, op, 0.3 + lx * 0.3, o.happy); eye(g, bx + lx * 2, by, br, op, 0.3 + lx * 0.3, o.happy);
      smile(g, mx, my, mw, o.mouth ?? 0);
      if (o.top) at(g, 3, k.hat - (o.hatUp ?? 0), -0.06 + (o.hatR ?? 0), o.top);
    });
  });
  put(s, k.foot, -7 - a * 7 * st * (1 - kick) + 30 * kick, 2 - max(0, a) * 7 * st * (1 - kick) - 24 * kick, -max(0, a) * 0.3 * st * (1 - kick) - 0.95 * kick);
  at(g, 0, -bob, lean, () => at(g, -12, -43, o.armN, () => { if (o.near) at(g, 1, 25, 0, o.near); put(s, k.arm); }));
};

/* ---------------- party hats (the brim at 0, 0), and the paper that goes with them ---------------- */
const OUTL = '#2b1a10';
const hatOf = (id: string, c: string, d: string, pom: string): Part => part(`hat${id}`, -22, -56, 44, 62, `<path d="M-17 0 L2 -45 L17 0 C8 4.500 -8 4.500 -17 0Z" fill="${c}" stroke="${OUTL}" stroke-width="1.800" stroke-linejoin="round"/><path d="M-12 -12 C-4 -8.500 6 -8.500 12.800 -12 L10 -20 C4 -17 -3 -17 -8.600 -20Z M-5.500 -27 C-2 -25 4 -25 7.700 -27.500 L5.300 -34.500 C3 -33 -1 -33 -2.700 -34.500Z" fill="${d}"/><path d="M-8 -5 L-1 -37" stroke="#fff" stroke-opacity=".45" stroke-width="2.600" stroke-linecap="round"/><path d="M-16 .5 C-8 4.500 8 4.500 16 .5" stroke="#fff" stroke-width="3.200" fill="none" stroke-linecap="round"/><circle cx="2" cy="-47" r="6.300" fill="${pom}" stroke="${OUTL}" stroke-width="1.600"/><circle cx=".3" cy="-49" r="1.900" fill="#fff" opacity=".8"/>`);
const RIBS = ['#ffd23f', '#ff7ac0', '#7df2ff', '#ff4d6d', '#b7f36b', '#ffffff'] as const;
const HATS: readonly Part[] = [hatOf('r', '#ff4d6d', '#ffd23f', '#ffd23f'), hatOf('b', '#2f8dff', '#ffffff', '#ff7ac0'), hatOf('g', '#1fae6a', '#ffd23f', '#ff4d6d'), hatOf('v', '#a35bff', '#7df2ff', '#ffd23f'), hatOf('y', '#ffc21a', '#ff4d6d', '#2f8dff'), hatOf('p', '#ff7ac0', '#ffffff', '#1fae6a')];
/** a paper streamer from x, y, flying back over n joints of `step`, with a dark edge: `wave` is how hard it flaps, `ph` where in the flap, `sag` how it droops */
const ribbon = (g: G, x: number, y: number, n: number, step: number, wave: number, ph: number, c: string, sag = 0.5, w = 3.4): void => {
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? c : OUTL; g.lineWidth = pass ? w : w + 2.4; g.beginPath(); g.moveTo(x, y); for (let j = 1; j <= n; j++) g.lineTo(x - j * step, y + sin(ph - j * 0.95) * wave * (j / n) + sag * j * j); g.stroke(); }
};
/** a hat with its streamer flying from the bobble, at size z */
const hat = (s: Stage, i: number, t: number, z = 1, flap = 9, sag = 0.28): void => at(s.g, 0, 0, 0, () => { ribbon(s.g, 2, -48, 7, 9 - sag * 2.5, flap, t / 95 + i * 1.7, RIBS[i % RIBS.length], sag); put(s, HATS[i % HATS.length]); }, z);
/** one strand of paper: the path `f` lays down, stroked dark and then in its colour */
const strand = (g: G, c: string, f: () => void, w = 3.6): void => { g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); f(); g.strokeStyle = OUTL; g.lineWidth = w + 2.4; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
/** the ten digits, each one stroke of the pen in a box 1 wide and 1.6 high about its middle (M, L and C as in a drawing's path) */
const PEN = ['M0 -.8C-.62 -.8 -.62 .8 0 .8C.62 .8 .62 -.8 0 -.8', 'M-.28 -.45L.08 -.8L.08 .8', 'M-.45 -.45C-.4 -.95 .5 -.95 .45 -.35C.42 .05 -.3 .4 -.48 .8L.5 .8', 'M-.42 -.6C-.2 -.95 .5 -.9 .42 -.4C.38 -.1 .1 -.02 -.1 -.02C.2 -.02 .52 .1 .48 .42C.42 .9 -.35 .92 -.5 .5', 'M.2 .8L.2 -.8L-.5 .3L.52 .3',
  'M.42 -.8L-.32 -.8L-.42 -.1C-.1 -.35 .5 -.25 .48 .28C.46 .85 -.3 .95 -.5 .5', 'M.36 -.72C0 -.95 -.5 -.5 -.48 .25C-.46 .9 .45 .95 .47 .32C.48 -.2 -.3 -.25 -.46 .2', 'M-.48 -.8L.48 -.8L-.1 .8', 'M0 -.04C-.6 -.2 -.5 -.82 0 -.8C.5 -.82 .6 -.2 0 -.04C-.7 .15 -.6 .82 0 .8C.6 .82 .7 .15 0 -.04', 'M.46 -.3C.3 .2 -.5 .15 -.47 -.35C-.45 -.9 .45 -.95 .47 -.3C.5 .3 .3 .75 -.3 .8'];
/** a digit as points along its stroke, evenly spaced: x0, y0, x1, y1 ... */
const penPts = (d: number, n = 28): number[] => {
  const raw: number[] = [], re = /([MLC])([^MLC]*)/g, src = PEN[((d % 10) + 10) % 10]; let m: RegExpExecArray | null, cx = 0, cy = 0;
  while ((m = re.exec(src))) { const v = m[2].trim().split(/\s+/).map(Number);
    if (m[1] === 'C') for (let i = 1; i <= 12; i++) { const u = i / 12, a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, c = 3 * u * u * (1 - u), e = u ** 3; raw.push(a * cx + b * v[0] + c * v[2] + e * v[4], a * cy + b * v[1] + c * v[3] + e * v[5]); }
    else if (m[1] === 'L') for (let i = 1; i <= 4; i++) raw.push(mix(cx, v[0], i / 4), mix(cy, v[1], i / 4)); else raw.push(v[0], v[1]);
    cx = v[v.length - 2]; cy = v[v.length - 1]; }
  // the same points again, at even steps along the line
  const len: number[] = [0]; for (let i = 2; i < raw.length; i += 2) len.push(len[len.length - 1] + hypot(raw[i] - raw[i - 2], raw[i + 1] - raw[i - 1]));
  const out: number[] = [], total = len[len.length - 1]; let j = 0;
  for (let i = 0; i < n; i++) { const want = (total * i) / (n - 1); while (j < len.length - 2 && len[j + 1] < want) j++; const u = cl((want - len[j]) / max(1e-6, len[j + 1] - len[j])); out.push(mix(raw[j * 2], raw[j * 2 + 2], u), mix(raw[j * 2 + 1], raw[j * 2 + 3], u)); }
  return out;
};
/** a digit drawn at x, y, z high: a dark line under a bright one */
const penDraw = (g: G, pts: readonly number[], x: number, y: number, z: number, c: string, w: number, upTo = 1): void => {
  const n = max(2, floor((pts.length / 2) * cl(upTo))); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < n; i++) { const px = x + pts[i * 2] * z * 0.625, py = y + pts[i * 2 + 1] * z * 0.625; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
  g.strokeStyle = OUTL; g.lineWidth = w + 2.6; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke();
};
/** the year that is coming, from today's date: its four digits */
const comingYear = (): number[] => { const d = new Date(), y = d.getFullYear() + (d.getMonth() >= 6 ? 1 : 0); return String(y).split('').map(Number); };

/* ================================================================== *
 * 1. The conga line
 *    A magpie leads, a kangaroo, a wombat, a quokka and a possum behind it, all in party hats, three steps and a kick, all the way along the foot of the page;
 *    a small koala at the back keeps losing hold and running to catch up, and behind the koala comes a frog nobody asked, turning head over heels on every kick.
 *    Touch one: it twirls.
 * ================================================================== */
const CG = { MS: 15000, BEAT: 390, N: 7 } as const;
const CG_OFF = [0, 118, 262, 372, 478, 566, 720] as const, CG_Z = [1.05, 0.88, 1.04, 1, 0.94, 0.72, 0.92] as const, CG_SKIN: readonly (Skin | null)[] = [null, null, WOMBAT, QUOKKA, POSSUM, KOALA, null];
interface Cg { flip: boolean; fx: Fx[]; prev: number; tw: number[]; xs: number[]; ys: number[]; kph: number; kx: number }
const conga = act<Cg>({
  id: 'ne-conga', kind: 'ny', days: ['nye'], modes: ['page'], ms: CG.MS, weight: 1.4, phone: false,
  start: (s) => { warm(s, [...ROO_ALL, ...MAG_ALL, ...skinAll(WOMBAT), ...skinAll(QUOKKA), ...skinAll(POSSUM), ...skinAll(KOALA), ...HATS, F_BODY, F_LEG]); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, tw: [-1e9, -1e9, -1e9, -1e9, -1e9, -1e9, -1e9], xs: [], ys: [], kph: 0, kx: NaN }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s, st.flip), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx; st.prev = t;
    const head = -90 + (W + 990) * (t / CG.MS);
    for (let i = 0; i < CG.N; i++) {
      // a wave runs back down the line: each one is a little behind the one in front
      const beat = t / CG.BEAT - i * 0.11, bi = floor(beat), bu = beat - bi, kicking = ((bi % 4) + 4) % 4 === 3, kick = kicking ? hump(io(bu)) : 0, land = kicking ? 0 : ring(t, (bi - (((bi % 4) + 4) % 4) + i * 0.11) * CG.BEAT, 0.03, 0.008);
      const tw = seg(t, st.tw[i], st.tw[i] + 640), spin = tw > 0 && tw < 1, turn = spin ? cos(TAU * io(tw)) : 1, z = CG_Z[i];
      let x = head - CG_OFF[i], y = -(kick * 20 + (spin ? 36 * hump(tw) : 0)); const sq = (spin ? 0 : land * 0.07) - kick * 0.04;
      if (i === 5) { // the small one: it slips behind, and runs
        const lag = 0.5 - 0.5 * cos(t / 1150), gap = 74 * lag * lag; x -= gap; if (isNaN(st.kx)) st.kx = x; st.kph += abs(x - st.kx) / 7.5; st.kx = x;
        const hurry = cl(gap / 30), O: PalO = { ph: st.kph, step: 1, lean: 0.1 + 0.16 * hurry, armN: -1.25 - 0.25 * hurry + sin(st.kph) * 0.2 * hurry, armF: -1.3 - 0.25 * hurry - sin(st.kph) * 0.2 * hurry, head: -0.08 - 0.1 * hurry, mouth: hurry > 0.4 ? 0.7 : 0.2, open: hurry > 0.5 ? 1.2 : undefined, look: 0.8, ear: hurry * 0.6, hatR: -0.1 - 0.2 * hurry, top: () => hat(s, 5, t, 1, 9 + 6 * hurry) };
        if (spin) { O.armN = -2.6; O.armF = -2.6; O.happy = true; O.mouth = 1; O.step = 0; O.lean = 0; }
        shade(g, x, 26, -y); at(g, x, y, 0, () => pal(s, t, KOALA, O), z * turn * (1 + sq), z * (1 - sq));
        if (hurry > 0.55 && floor(t / 170) !== floor(was / 170)) fx(F, PUFF, x - 22, -4, 1, 30, SAND, { dir: PI, fan: 0.5, life: 0.5, r: 5, cap: 40 });
      } else if (i === 6) { // the frog at the very back: a hop to every beat, and right over on the kick
        const a = cl((bu - 0.12) / 0.88), up = sin(a * PI), roll = kicking ? TAU * io(a) : 0; x = (isNaN(st.kx) ? x : st.kx - 92) + 10 * sin(beat * PI); y = -(kicking ? 62 : 26) * up - (spin ? 30 * hump(tw) : 0);
        const fsq = spin ? 0 : a <= 0 ? 0.14 * sin((bu / 0.12) * PI) : -0.08 * up;
        shade(g, x, 22, -y); at(g, x, y - 24 * z, roll, () => at(g, 0, 24 * z, 0, () => frog(s, t, { hat: 2, legs: up * 0.9, open: kicking || spin ? 0.8 : 0.15, happy: (kicking && a > 0.3) || spin, look: 0.7, up: 0.3, shut: blink(t, 4) < 0.3 }), z * turn * (1 + fsq), z * (1 - fsq)));
      } else if (i === 0) { // the leader: a hop to every beat, and a honk on the kick
        const hop = abs(sin(beat * PI)); y -= hop * (kicking ? 6 : 15);
        shade(g, x, 22, -y); at(g, x, y, 0, () => magpie(s, { hop: hop * 0.7 + kick, head: -0.12 * hop - 0.3 * kick + (spin ? -0.3 : 0), open: kick > 0.3 || spin ? 1 : 0, tilt: -0.12 * kick, legs: sin(beat * PI) * 0.6, fly: spin ? 0.6 : 0, flap: t / 40, top: () => hat(s, 0, t, 0.62) }), z * turn, z);
      } else if (i === 1) { // the kangaroo: elbows out, and the longest kick of all
        const hopU = cl((bu - 0.15) / 0.85), air = kicking ? 0 : hopU > 0 && hopU < 1 ? hopU : 0, legs = rooLegs(air * 0.6, kicking ? 0.1 : max(0, land) * 0.4); y -= air ? 12 * sin(hopU * PI) : 0;
        const R: RooO = { armN: [-0.55 + sin(beat * PI) * 0.3, -1.5], armF: [-0.55 - sin(beat * PI) * 0.3, -1.5], body: 0.06 - 0.14 * kick, head: -0.05 + 0.1 * sin(beat * PI) - 0.14 * kick, mouth: 0.3 + 0.6 * kick, happy: kick > 0.4 || spin, lg: legs.lg, drop: legs.drop, tail: legs.tail + 0.1 * sin(beat * PI), ear: legs.ear + kick * 0.4, top: () => hat(s, 1, t, 1.05) };
        if (kicking) R.lg = [-1.25 * kick, 0.25 * kick, 0.1 * kick, 0];
        if (spin) { R.armN = [-2.7, -0.3]; R.armF = [-2.5, -0.3]; }
        shade(g, x, 48, -y); at(g, x, y, 0, () => kanga(s, t, R), z * turn * (1 + sq), z * (1 - sq));
      } else { // the three in the middle: paws on the one in front, three steps and a kick
        const k = CG_SKIN[i] as Skin, pump = sin(beat * PI) * 0.12;
        const O: PalO = { ph: beat * PI, step: kicking ? 1 - kick : 1, kick, lean: 0.07 - 0.2 * kick, armN: -1.22 + pump, armF: -1.3 - pump, head: 0.09 * sin(beat * PI) - 0.16 * kick, mouth: 0.25 + 0.7 * kick, happy: kick > 0.45, look: 0.6, ear: kick * 0.8, hatUp: kick * 4, hatR: -0.1 * kick + 0.06 * sin(beat * PI), tail: 0.2 * kick, top: () => hat(s, i, t) };
        if (spin) { O.armN = -2.7; O.armF = -2.5; O.happy = true; O.mouth = 1; O.kick = 0; O.step = 0; O.lean = 0; }
        shade(g, x, 34, -y); at(g, x, y, 0, () => pal(s, t, k, O), z * turn * (1 + sq), z * (1 - sq));
      }
      st.xs[i] = x; st.ys[i] = y - (i === 1 ? 84 : i === 0 ? 34 : i === 6 ? 26 : 56) * z;
      if (kicking && bu < 0.5 && floor(beat * 2) !== floor((was / CG.BEAT - i * 0.11) * 2) && x > -40 && x < W + 40) fx(F, CONF, x + 10, y - (i === 1 ? 170 : 110) * z, 2, 150, PAPER, { fan: 0.9, life: 0.95, r: 4.5, cap: 70 });
      if (on(st.tw[i] + 20)) { fx(F, STAR, x, st.ys[i] - 20, 7, 260, GOLD, { fan: 1.4, life: 0.7, r: 6 }); fx(F, CONF, x, st.ys[i] - 30, 8, 240, PAPER, { fan: 1.5, life: 1, r: 5 }); }
    }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip);
    for (let i = 0; i < CG.N; i++) if (t - st.tw[i] > 800 && near(X, Y, st.xs[i], st.ys[i], (i === 1 ? 88 : i === 6 ? 50 : 62) * CG_Z[i])) { st.tw[i] = t; s.sound('found'); return true; }
    return false;
  },
});

/* ================================================================== *
 * 2. Party poppers (a bottom corner of a page)
 *    A possum and a quokka walk in with a popper each, aim at one another, nod themselves in (three nods), shut their eyes, and pop:
 *    each ends up wrapped in the other's streamers, and they cannot stop laughing. Then they go off the way they came, still wrapped.
 *    Touch a popper while they aim: it goes off early, and the other one answers. Touch either of them afterwards: a giggle and a last puff of paper.
 * ================================================================== */
const PP = { POP: 4000, MS: 12300, HX: [128, 448], Z: [1.02, 0.97], IN: [300, 0], AIM: 2150 } as const;
/** a party popper, held by its neck at 0, 0 and firing along +x */
const POPPER = part('popper', -14, -18, 56, 36, `<path d="M-2 0 C-7 3 -5 9 -10 11" stroke="${OUTL}" stroke-width="1.600" fill="none" stroke-linecap="round"/><circle cx="-10.500" cy="12" r="2.600" fill="#ff4d6d" stroke="${OUTL}" stroke-width="1.200"/><path d="M-2 -4.500 L30 -13 C34 -6 34 6 30 13 L-2 4.500 C-4 2 -4 -2 -2 -4.500Z" fill="#ffd23f" stroke="${OUTL}" stroke-width="1.800" stroke-linejoin="round"/><path d="M8 -7.300 L15 -9.200 C16.500 -3 16.500 3 15 9.200 L8 7.300 C9 2.500 9 -2.500 8 -7.300Z M22 -11 L26.500 -12.200 C28.500 -5 28.500 5 26.500 12.200 L22 11 C23.500 4 23.500 -4 22 -11Z" fill="#ff4d6d"/><path d="M1 -3 L27 -10" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/><ellipse cx="31" cy="0" rx="4.200" ry="13" fill="#7a3cff" stroke="${OUTL}" stroke-width="1.600"/>`);
const PP_C = [['#ff4d6d', '#ffd23f', '#7df2ff', '#b7f36b', '#ff7ac0'], ['#2f8dff', '#ff7ac0', '#ffd23f', '#ffffff', '#1fae6a']] as const;
/** what lands on you: four strands over the head, across the chest, round the middle and down one side, in a friend's own units */
const drape = (g: G, t: number, c: readonly string[], shake: number): void => {
  const w = sin(t / 140) * 3 * (1 + shake), v = cos(t / 170) * 3 * (1 + shake);
  strand(g, c[0], () => { g.moveTo(-29, -26); g.quadraticCurveTo(0, -10 + v * 0.4, 28, -30); g.quadraticCurveTo(36, -24, 33 + w, -12); });
  strand(g, c[1], () => { g.moveTo(-28, -60); g.bezierCurveTo(-10, -40, 12, -36, 27, -20); g.quadraticCurveTo(31 + v, -10, 26 + v * 1.6, -2); });
  strand(g, c[2], () => { g.moveTo(-38 + w, -70); g.quadraticCurveTo(-36, -92, -22, -108); g.quadraticCurveTo(0, -126, 24, -110); g.quadraticCurveTo(40, -100, 39 + v * 0.6, -84); g.quadraticCurveTo(44, -74, 38 - w, -66); });
  strand(g, c[3], () => { g.moveTo(8, -118); for (let j = 1; j <= 16; j++) g.lineTo(26 + min(18, j * 5) + sin(j * 0.75 + t / 260) * 6 + w * (j / 16), -116 + j * 4.4); });
};
interface Ppr { flip: boolean; fx: Fx[]; prev: number; pop: [number, number]; ph: [number, number]; px: [number, number]; tap: [number, number]; mx: [number, number]; my: [number, number]; cx: [number, number]; cy: [number, number]; gx: [number, number]; gy: [number, number] }
const poppers = act<Ppr>({
  id: 'ne-poppers', kind: 'ny', days: ['nye'], modes: ['page'], ms: PP.MS, weight: 1.3, phone: false,
  start: (s) => { warm(s, [...skinAll(QUOKKA), ...skinAll(POSSUM), ...HATS, POPPER]); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, pop: [PP.POP, PP.POP], ph: [0, 0], px: [NaN, NaN], tap: [-1e9, -1e9], mx: [0, 0], my: [0, 0], cx: [NaN, NaN], cy: [0, 0], gx: [NaN, NaN], gy: [0, 0] }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s); ground(s, st.flip); const was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx; st.prev = t;
    const TS = max(st.pop[0], st.pop[1]), late: (() => void)[] = [];
    // the possum (1) first: it stands further in, and the quokka (0) is drawn over its streamers
    for (const who of [1, 0] as const) {
      const own = st.pop[who], oth = st.pop[1 - who], fired = t >= own, tauO = t - own, hit = oth + 360, z = PP.Z[who], skin = who ? POSSUM : QUOKKA, t0 = PP.IN[who];
      const out0 = TS + (who ? 5600 : 5250), inU = io(seg(t, t0, t0 + 1500)), outU = seg(t, out0, out0 + 2100), x = mix(mix(-110, PP.HX[who], inU), -150, outU * outU * (3 - 2 * outU));
      // which way it faces: the possum turns round once it is there, the quokka when it is time to go
      const face = who ? cos(PI * io(seg(t, 1500, 1800))) : cos(PI * io(seg(t, TS + 4950, TS + 5250)));
      const aim = io(seg(t, 1800 + who * 130, PP.AIM + who * 130)), nod = fired ? 0 : hump(seg(t, 2250, 2620)) + hump(seg(t, 2800, 3170)) + hump(seg(t, 3350, 3720));
      const wind = !fired && own === PP.POP ? io(seg(t, own - 330, own - 60)) : 0, recoil = fired ? exp(-tauO / 150) : 0, down = fired ? io(seg(tauO, 600, 1100)) : 0;
      const startle = t < hit ? 0 : hold(t, hit, hit + 90, hit + 650, hit + 900), laugh = hold(t, TS + 1150, TS + 1450, TS + 4600, TS + 4950), wrap = seg(t, hit - 40, hit + 200), going = outU > 0 ? 1 : 0, gig = seg(t, st.tap[who], st.tap[who] + 520), gg = gig > 0 && gig < 1 ? hump(gig) : 0;
      const sh = sin(t / 88 + who * 2) * laugh;
      if (isNaN(st.px[who])) st.px[who] = x; const v = abs(x - st.px[who]) / dt; st.ph[who] += abs(x - st.px[who]) / 9; st.px[who] = x;
      const O: PalO = { ph: st.ph[who], step: cl(v / 100), armN: mix(mix(-0.8, -1.5, aim) + nod * 0.2 + wind * 0.12 - recoil * 1.1, -0.9 + sh * 0.1 - gg * 1.3, down), armF: mix(-0.2 - 0.5 * wind, -0.95 + sh * 0.12, laugh) - gg * 1.2, lean: -0.05 * aim - 0.16 * wind - 0.3 * recoil - 0.07 * laugh + sh * 0.045 + 0.08 * going,
        head: 0.3 * nod - 0.08 * wind - 0.26 * startle - 0.2 * laugh + sh * 0.07, open: wind > 0.5 ? 0.12 : startle > 0.3 ? 1.3 : undefined, happy: laugh > 0.5 || gg > 0.2 || going > 0, mouth: startle > 0.3 ? 0.65 : laugh > 0.3 || gg > 0.2 ? 0.75 + 0.25 * abs(sh) : going ? 0.6 : 0.15 + 0.2 * aim, look: 0.8, ear: startle * 0.9 - wind * 0.5 + abs(sh) * 0.3, hatR: -0.25 * startle + sh * 0.08, hatUp: startle * 5,
        tail: 0.15 * sh - 0.3 * startle, top: () => hat(s, who ? 3 : 0, t, 1, 3 + 8 * cl(v / 100), 0.9 - 0.6 * cl(v / 100)), near: () => at(g, 0, 0, PI / 2 + 0.06 - recoil * 0.5 - 0.75 * (1 - aim * (1 - down)), () => { if (fired) { ribbon(g, 30, -4, 5, -5, 4, t / 120, PP_C[who][0], 0.5, 2.6); ribbon(g, 30, 5, 4, -4, 5, t / 100 + 2, PP_C[who][2], 0.9, 2.6); } put(s, POPPER); }) };
      const y = -30 * hump(seg(t, hit, hit + 360)) - 7 * abs(sin(t / 176 + who)) * laugh - 22 * gg, sq = ring(t, hit + 360, 0.034, 0.009) * (t >= hit + 360 ? 0.12 : 0) - 0.05 * gg;
      const [hx, hy] = palHand(O), ang = O.armN + (O.lean ?? 0) + PI / 2 + 0.06 - 0.75 * (1 - aim * (1 - down)), mx = x + face * z * (hx + 36 * cos(ang)), my = y + z * (hy + 36 * sin(ang));
      st.gx[who] = mx; st.gy[who] = my; st.cx[who] = x; st.cy[who] = y - 60 * z;
      if (!fired) { st.mx[who] = mx; st.my[who] = my; }
      shade(g, x, 34, -y); at(g, x, y, 0, () => pal(s, t, skin, O), z * face * (1 + sq), z * (1 - sq));
      if (wrap > 0) { g.globalAlpha = wrap; at(g, x, y - 16 * (1 - wrap), O.lean ?? 0, () => drape(g, t, PP_C[1 - who], abs(sh) + startle * 2), z * face * (1 + sq), z * (1 - sq)); g.globalAlpha = 1; }
      // the bang: paper out of the popper, and the streamers on their way across
      const dir = who ? -1 : 1, tx = PP.HX[1 - who], fly = seg(t, own, own + 400);
      if (on(own)) { fx(F, CONF, st.mx[who], st.my[who], 16, 520, PAPER, { dir: dir > 0 ? -0.35 : PI + 0.35, fan: 0.55, life: 1.3, r: 5.5 }); fx(F, STAR, st.mx[who], st.my[who], 6, 300, GOLD, { dir: dir > 0 ? -0.3 : PI + 0.3, fan: 0.8, life: 0.6, r: 6 }); fx(F, PUFF, st.mx[who], st.my[who], 4, 60, ['#ffffff', '#f3e9ff'], { life: 0.5, r: 8 }); }
      if (on(hit)) fx(F, CONF, tx, -70, 9, 200, PAPER, { fan: 1.5, life: 1.1, r: 5 });
      if (on(st.tap[who] + 10)) fx(F, CONF, mx, my, 7, 260, PAPER, { fan: 1, life: 0.9, r: 4.5 });
      if (fly > 0 && fly < 1) late.push(() => { for (let j = 0; j < 4; j++) { const ty = -92 + j * 22, lift = 46 - j * 20;
        strand(g, PP_C[who][j], () => { for (let q = 0; q <= 8; q++) { const u = max(0, fly * 1.25 - 0.45 + (q / 8) * 0.45); if (u > 1) break; const px = mix(st.mx[who], tx - dir * 16, u), py = mix(st.my[who], ty, u) - lift * sin(u * PI) + sin(u * 17 + j * 2) * 5; if (q) g.lineTo(px, py); else g.moveTo(px, py); } }, 3.2); } });
    }
    for (const f of late) f();
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip), TS = max(st.pop[0], st.pop[1]);
    for (const who of [0, 1] as const) {
      if (isNaN(st.cx[who])) continue;
      const onIt = near(X, Y, st.gx[who], st.gy[who], 58) || near(X, Y, st.cx[who], st.cy[who], 66);
      if (onIt && t >= PP.AIM + 150 && t < st.pop[who] - 40) { st.pop[who] = t; st.pop[1 - who] = min(st.pop[1 - who], t + 700); s.sound('pop'); return true; }
      if (onIt && t > TS + 900 && t < TS + 4900 && t - st.tap[who] > 600) { st.tap[who] = t; s.sound('pop'); return true; }
    }
    return false;
  },
});

/* ================================================================== *
 * 3. The rocket that will not light (a bottom corner of a page)
 *    A wombat plants a firework rocket, lights the fuse, backs away and hides its face: the fuse fizzes down, and goes out. Nothing.
 *    It creeps back for a look, and the rocket goes with the wombat holding on: up, a burst of stars, and down again under a very small umbrella.
 *    Touch the rocket on the ground: sparks, and a wombat that jumps. Touch the wombat under its umbrella: it turns right round.
 * ================================================================== */
const RK = { X: 300, Z: 1.02, PLANT: 1500, LIT: 2700, OUT: 4500, GO: 6750, UP: 820, FALL: 3000, MS: 13700, TOP: -400 } as const;
/** a firework rocket about the foot of its case: the stick goes down to 48 */
const FWORK = part('fwork', -16, -88, 32, 140, `<rect x="-2.200" y="-6" width="4.400" height="54" rx="1.500" fill="#c99a5b" stroke="${OUTL}" stroke-width="1.500"/><path d="M-11.500 -58 L0 -85 L11.500 -58Z" fill="#ffd23f" stroke="${OUTL}" stroke-width="1.800" stroke-linejoin="round"/><rect x="-11" y="-58" width="22" height="54" rx="3" fill="#ff4d6d" stroke="${OUTL}" stroke-width="1.800"/><path d="M-11 -45 H11 M-11 -17 H11" stroke="#fff" stroke-width="5"/><path d="M-11 -31 H11" stroke="#2f8dff" stroke-width="9"/><path d="M0 -36 l1.500 3.100 3.400 .5 -2.450 2.400 .6 3.400 -3.050 -1.600 -3.050 1.600 .6 -3.400 -2.450 -2.400 3.400 -.5z" fill="#ffd23f"/><path d="M-7 -54 V-8" stroke="#fff" stroke-opacity=".5" stroke-width="2.400" stroke-linecap="round"/><path d="M-4 -66 L0 -76" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/>`);
/** a very small umbrella, held by the crook at 0, 0: the stick goes up to its top at -128 */
const BROLLY = part('brolly', -56, -134, 112, 150, `<path d="M0 -92 V2 C0 12 -12 12 -12 3" fill="none" stroke="${OUTL}" stroke-width="5.400" stroke-linecap="round"/><path d="M0 -92 V2 C0 12 -12 12 -12 3" fill="none" stroke="#ffd23f" stroke-width="2.600" stroke-linecap="round"/><path d="M-50 -92 C-46 -118 -24 -128 0 -128 C24 -128 46 -118 50 -92 C42 -99 33 -99 25 -92 C17 -99 8 -99 0 -92 C-8 -99 -17 -99 -25 -92 C-33 -99 -42 -99 -50 -92Z" fill="#ff4d6d" stroke="${OUTL}" stroke-width="2" stroke-linejoin="round"/><path d="M-25 -92 C-24 -110 -14 -124 0 -128 C14 -124 24 -110 25 -92 C17 -99 8 -99 0 -92 C-8 -99 -17 -99 -25 -92Z" fill="#fff"/><path d="M0 -128 V-92" stroke="${OUTL}" stroke-opacity=".3" stroke-width="1.200"/><circle cx="-36" cy="-108" r="3.400" fill="#fff"/><circle cx="36" cy="-108" r="3.400" fill="#fff"/><circle cx="0" cy="-112" r="3.400" fill="#ff4d6d"/><path d="M0 -128 V-133" stroke="${OUTL}" stroke-width="3" stroke-linecap="round"/>`);
interface Rkt { flip: boolean; fx: Fx[]; prev: number; ph: number; px: number; tr: number; tw: number; wX: number; wY: number; ax: number; ay: number; al: number }
const rocket = act<Rkt>({
  id: 'ne-rocket', kind: 'ny', days: ['nye'], modes: ['page'], ms: RK.MS, weight: 1.3, phone: false,
  start: (s) => { warm(s, [...skinAll(WOMBAT), ...HATS, FWORK, BROLLY]); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, ph: 0, px: NaN, tr: -1e9, tw: -1e9, wX: NaN, wY: 0, ax: NaN, ay: 0, al: 0 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s); ground(s, st.flip); const was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { X, Z, PLANT, LIT, OUT, GO, UP, FALL } = RK; st.prev = t;
    const BU = GO + UP, LAND = BU + FALL, up = seg(t, GO, BU), flying = t >= GO && t < BU, after = t >= BU;
    /* ---- the wombat on the ground: in, plant it, light it, back off, hide, peep, creep back, peer ---- */
    const plant = io(seg(t, PLANT, PLANT + 420)), light = hold(t, 2050, 2350, LIT + 50, LIT + 300), back = io(seg(t, LIT + 150, LIT + 900)), hide = hold(t, LIT + 800, LIT + 1050, OUT + 550, OUT + 1050), peep = seg(t, OUT + 250, OUT + 900), creep = io(seg(t, OUT + 1050, OUT + 1750)), peer = hold(t, OUT + 1700, OUT + 2000, GO - 60, GO), jolt = t < st.tr ? 0 : hold(t, st.tr, st.tr + 70, st.tr + 420, st.tr + 700);
    const shock = seg(t, GO - 260, GO - 160), walkOff = seg(t, LAND + 750, LAND + 2850), face = after ? cos(PI * io(seg(t, LAND + 450, LAND + 750))) : 1;
    let x = mix(mix(mix(-100, X - 80, io(seg(t, 0, PLANT))), X - 192, back), X - 74, creep), y = -26 * hump(seg(t, st.tr, st.tr + 380)) * (jolt > 0 ? 1 : 0);
    const O: PalO = { armN: mix(-0.5, -0.75, plant) - 0.5 * light, armF: mix(-1.15, -0.5, plant), lean: 0.05 + 0.12 * hump(plant) + 0.22 * light - 0.1 * back * (1 - creep) - 0.1 * hide + 0.3 * peer, head: 0.12 * light + 0.16 * hide + 0.22 * peer - 0.25 * jolt, look: 0.8, mouth: 0.15, ear: -0.6 * hide + jolt, tail: 0, top: () => hat(s, 2, t, 1, 4, 0.85) };
    if (hide > 0) { O.armN = mix(O.armN, -2.5 + sin(t / 31) * 0.03, hide); O.armF = mix(O.armF, -2.72 + sin(t / 29) * 0.03, hide); O.open = hide > 0.5 ? mix(0.1, 0.75, io(peep)) : undefined; O.mouth = 0; }
    if (peer > 0.3) { O.mouth = 0.05; O.armF = mix(O.armF, -1.9, peer); }                       // a paw to its chin
    if (shock > 0 && !flying && !after) { O.open = 1.35; O.mouth = 0.6; O.ear = 1; O.head = (O.head ?? 0) - 0.3 * shock; O.lean = (O.lean ?? 0) - 0.2 * shock; }
    if (jolt > 0.2) { O.open = 1.3; O.mouth = 0.5; }
    /* ---- the rocket: carried, planted, fizzing, sulking, and gone ---- */
    const [fhx, fhy] = palHand(O, false), carryX = x + Z * (fhx + 2), carryY = Z * (fhy - 22), wob = ring(t, st.tr, 0.04, 0.006) * 0.16 + (t > GO - 260 && t < GO ? sin(t / 21) * 0.05 : 0);
    let rx = mix(carryX, X, plant), ry = mix(carryY, -48, plant), rr = wob + (1 - plant) * sin(st.ph) * 0.05;
    if (t >= GO) { const u = up, e = u * u * (0.6 + 0.4 * u); rx = X + sin(u * 8.5) * 30 * u; ry = mix(-48, RK.TOP, e); rr = cos(u * 8.5) * 0.3 * u + sin(t / 24) * 0.03; }
    const burn = seg(t, LIT, OUT), fuseLit = (t >= LIT && t < OUT) || (t >= GO - 260 && t < GO), fl = t < LIT ? 1 : t < OUT ? 1 - 0.8 * burn : 0.2;
    const theRocket = (): void => at(g, rx, ry, rr, () => {
      if (plant > 0.5 && t < GO) { // the fuse, and the spark eating it
        const ex = 11 + 22 * fl, ey = -2 + 9 * fl * fl; g.lineCap = 'round'; g.strokeStyle = OUTL; g.lineWidth = 3.6; g.beginPath(); g.moveTo(9, -5); g.quadraticCurveTo(13 + 9 * fl, -9, ex, ey); g.stroke(); g.strokeStyle = '#efe6d0'; g.lineWidth = 1.6; g.stroke();
        if (fuseLit) { const f = 5.5 + 2 * sin(t / 17) + 1.5 * sin(t / 7); g.fillStyle = '#ff7a1a'; twinkle(g, ex, ey, f * 1.5); g.fillStyle = '#fff6b0'; twinkle(g, ex, ey, f * 0.8); if (floor(t / 90) !== floor(was / 90)) fx(F, SPARK, rx + ex, ry + ey, 1, 110, GOLD, { life: 0.4, r: 4, cap: 60 }); }
      }
      if (t >= GO) { const len = 36 + 8 * sin(t / 19) + 4 * sin(t / 7); g.lineJoin = 'round'; g.fillStyle = '#ff9f1a'; g.strokeStyle = '#a8430a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-8, -4); g.quadraticCurveTo(-13, len * 0.5, 4, len); g.quadraticCurveTo(13, len * 0.45, 8, -4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff3a8'; g.beginPath(); g.moveTo(-4, -4); g.quadraticCurveTo(-5, len * 0.3, 3, len * 0.6); g.quadraticCurveTo(6, len * 0.3, 4, -4); g.closePath(); g.fill(); }
      put(s, FWORK);
    });
    if (!after && !flying) theRocket();
    if (on(OUT)) fx(F, PUFF, X + 14, -52, 5, 40, ['#b9b3c4', '#d9d4e0'], { life: 0.9, r: 7 });
    if (on(GO)) { fx(F, PUFF, X, -8, 9, 150, ['#ffffff', '#e9e2d6', '#d9d4e0'], { dir: -PI / 2, fan: 1.5, life: 0.9, r: 12 }); fx(F, STAR, X, -20, 8, 320, GOLD, { dir: PI / 2, fan: 1.3, life: 0.6, r: 6 }); }
    if (flying && floor(t / 45) !== floor(was / 45)) { fx(F, SPARK, rx - sin(rr) * -30, ry + 30, 2, 90, GOLD, { dir: PI / 2, fan: 0.6, life: 0.55, r: 5, cap: 90 }); fx(F, PUFF, rx, ry + 44, 1, 30, ['#ffffff', '#e9e2d6'], { life: 0.7, r: 9, cap: 90 }); }
    if (on(BU)) { const bx = rx, by = ry - 40; fx(F, STAR, bx, by, 22, 520, [...GOLD, '#ff4d6d', '#2f8dff', '#ff7ac0', '#1fae6a'], { life: 1.15, r: 7.5, cap: 200 }); fx(F, SPARK, bx, by, 18, 380, GOLD, { life: 0.9, r: 7, cap: 200 }); fx(F, CONF, bx, by, 16, 420, PAPER, { life: 1.6, r: 5.5, cap: 200 }); }
    /* ---- the wombat in the air: hanging on, then under its umbrella, then home ---- */
    let sq = 0, turn = 1, lean0 = 0;
    if (flying) {
      const sx = rx - sin(rr) * 44, sy = ry + cos(rr) * 44; O.lean = 0.5 * io(seg(up, 0.05, 0.3)) + rr * 0.5 + 0.14 * sin(t / 60); O.armN = -3.0 + rr - O.lean; O.armF = -2.2 + sin(t / 40) * 0.4; O.open = 1.35; O.mouth = 0.9; O.ear = -0.9; O.head = -0.15; O.hatUp = 4; O.hatR = -0.3; O.tail = 0.4; O.kick = 0.3 + 0.3 * sin(t / 50);
      const [hx, hy] = palHand(O); x = sx - Z * hx; y = min(0, sy - Z * hy); st.ax = x; st.ay = y; st.al = O.lean;
    } else if (after) {
      const tau = t - BU, open = cl(over(seg(tau, 200, 480))), v = seg(tau, 260, FALL), fall = 1 - (1 - v) ** 1.35, sway = (0.3 * sin(tau / 400) + ring(t, st.tw, 0.012, 0.003) * 0.3) * (1 - io(seg(v, 0.82, 1))), landed = t >= LAND, tw = seg(t, st.tw, st.tw + 700);
      const topY = mix(RK.TOP + 60, 0, fall) + (tau < 260 ? -40 * sin((tau / 260) * PI * 0.5) + 30 * (tau / 260) ** 2 : 0), topX = X + mix(30 * sin(8.5) - 20, -10, io(v)) + 34 * sin(tau / 640) * (1 - io(seg(v, 0.8, 1)));
      x = topX - walkOff * walkOff * (3 - 2 * walkOff) * (X + 190); y = landed ? 0 : topY; lean0 = landed ? 0 : sway; turn = tw > 0 && tw < 1 ? cos(TAU * io(tw)) : 1;
      sq = landed ? ring(t, LAND, 0.034, 0.009) * 0.16 : 0;
      const hang = landed ? 1 - io(seg(t, LAND, LAND + 350)) : 1, glad = tau > 700;
      O.armF = mix(-2.5, -3.0, hang) + (landed ? sin(st.ph) * 0.03 : 0); O.armN = mix(-0.3, -0.9 + 0.5 * sin(tau / 210), hang * (tau < 600 ? 1 : 0.35)); O.lean = landed ? 0.04 : -sway * 0.3; O.head = landed ? -0.05 : -0.16 + sway * 0.2;
      O.open = tau < 520 ? 1.3 : undefined; O.happy = glad && (!landed || t < LAND + 700 || walkOff > 0); O.mouth = tau < 520 ? 0.8 : 0.7; O.ear = tau < 520 ? -0.8 : 0.2 * sin(tau / 300); O.hatR = 0.22; O.kick = landed ? 0 : 0.25 + 0.2 * sin(tau / 330); O.look = 0.4;
      O.top = () => { hat(s, 2, t, 1, 5, landed ? 0.85 : -0.5); g.fillStyle = 'rgba(38,34,44,.5)'; g.beginPath(); g.ellipse(-12, 26, 7, 4.5, 0.4, 0, TAU); g.ellipse(27, 20, 5, 3.4, -0.3, 0, TAU); g.ellipse(8, 3, 6, 3, 0.1, 0, TAU); g.fill(); };
      // out of the rocket's hand and into the umbrella's: no jump between the two
      if (!isNaN(st.ax) && tau < 420) { const b = io(tau / 420); x = mix(st.ax, x, b); y = mix(st.ay, y, b); O.lean = mix(st.al, O.lean ?? 0, b); }
      O.far = () => at(g, 0, 0, -O.armF - (O.lean ?? 0) + (landed ? 0.12 : 0), () => put(s, BROLLY, 0, 0, 0, open, 0.35 + 0.65 * open));
    }
    if (isNaN(st.px)) st.px = x; const v = abs(x - st.px) / dt, grounded = !flying && (!after || t >= LAND); if (grounded) st.ph += abs(x - st.px) / 8.5; st.px = x; O.ph = st.ph; O.step = grounded ? cl(v / 90) : 0;
    st.wX = x; st.wY = y - 58 * Z;
    shade(g, x, 36, -y);
    // under the umbrella it swings from the umbrella's top, not from its own feet
    if (after && t < LAND) at(g, x + Z * 20, y - Z * 196, lean0, () => at(g, -Z * 20, Z * 196, 0, () => pal(s, t, WOMBAT, O), Z * turn, Z));
    else at(g, x, y, 0, () => pal(s, t, WOMBAT, O), Z * face * turn * (1 + sq), Z * (1 - sq));
    if (flying) theRocket();                                                              // in the air the rocket is in front: the flame is what you see
    if (on(st.tr + 10)) fx(F, SPARK, rx + 14, ry - 4, 9, 260, GOLD, { life: 0.6, r: 5.5 });
    if (on(st.tw + 10)) fx(F, STAR, x, y - 150, 8, 260, GOLD, { fan: 1.5, life: 0.7, r: 6 });
    if (on(LAND)) fx(F, PUFF, x, -4, 6, 90, SAND, { dir: -PI / 2, fan: 1.4, life: 0.6, r: 8 });
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip), BU = RK.GO + RK.UP;
    if (t > RK.PLANT + 420 && t < RK.GO - 300 && t - st.tr > 800 && near(X, Y, RK.X, -70, 62)) { st.tr = t; s.sound('pop'); return true; }
    if (t > BU + 500 && t < BU + RK.FALL - 300 && t - st.tw > 900 && !isNaN(st.wX) && (near(X, Y, st.wX, st.wY, 74) || near(X, Y, st.wX, st.wY - 130, 70))) { st.tw = t; s.sound('found'); return true; }
    return false;
  },
});

/* ================================================================== *
 * 4. The year in balloons (over the screensaver's picture, up the free strip on the right)
 *    A quokka in a party hat comes up from the foot of the picture under five balloons, four of them carrying the digits of the year that is coming.
 *    The fifth pops: down it sinks. It thinks, throws out its ballast (a roll of streamer, which unrolls all the way down), and up it goes again, out through the garland.
 *    Touch a balloon: the fifth pops early; after that they bob. Touch the quokka: it kicks its feet and waves.
 * ================================================================== */
const BL = { POP: 5200, MS: 15000, Z: 1.12 } as const;
const balloonOf = (id: string, c: string, d: string): Part => part(`bal${id}`, -34, -78, 68, 90, `<path d="M0 -3 L-5.500 7 H5.500Z" fill="${d}" stroke="${OUTL}" stroke-width="1.800" stroke-linejoin="round"/><ellipse cx="0" cy="-38" rx="29.500" ry="35.500" fill="${c}" stroke="${OUTL}" stroke-width="2.200"/><path d="M14 -62 C24 -50 26 -32 19 -17 C12 -8 2 -4 -6 -5 C8 -10 17 -24 17 -40 C17 -48 16 -56 14 -62Z" fill="${d}" opacity=".55"/><path d="M-18 -55 C-21 -47 -21 -38 -18 -30" stroke="#fff" stroke-opacity=".85" stroke-width="4.400" fill="none" stroke-linecap="round"/><circle cx="-13" cy="-62" r="2.600" fill="#fff" opacity=".85"/>`);
const BALS: readonly Part[] = [balloonOf('p', '#ff5d9e', '#c22b6b'), balloonOf('b', '#3d9bff', '#1c62c4'), balloonOf('g', '#35c46f', '#17874a'), balloonOf('v', '#a35bff', '#6a2fc0'), balloonOf('r', '#ffc21a', '#c98a00')];
/** where each balloon's knot floats above the paw that holds the strings (the fifth, in front, is the one that pops) */
const BAL_AT: readonly (readonly [number, number])[] = [[-66, -112], [-23, -150], [23, -152], [66, -114], [0, -84]];
/** a roll of paper streamer, about its middle */
const ROLL = part('roll', -15, -15, 30, 30, `<circle r="12.500" fill="#ff7ac0" stroke="${OUTL}" stroke-width="2"/><path d="M0 0 C4 -1 5 4 1 5.500 C-5 7 -8 0 -5 -5 C-1 -10 8 -8 9.500 0" fill="none" stroke="#c22b6b" stroke-width="1.800" stroke-linecap="round"/><circle r="2.400" fill="#fff"/>`);
interface Bal { fx: Fx[]; prev: number; pop: number; tb: number; tq: number; yr: number[][]; kx: number; ky: number; qx: number; qy: number; lx: number; vx: number }
const lift = act<Bal>({
  id: 'ne-lift', kind: 'ny', days: ['nye'], modes: ['art'], ms: BL.MS, weight: 1.3, phone: false,
  start: (s) => { warm(s, [...skinAll(QUOKKA), ...HATS, ...BALS, ROLL]); reseed(); return { fx: [], prev: -1, pop: BL.POP, tb: -1e9, tq: -1e9, yr: comingYear().map((d) => penPts(d)), kx: NaN, ky: 0, qx: 0, qy: 0, lx: NaN, vx: 0 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), k = s.k, W = s.w / k, H = s.h / k, was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, Z = BL.Z, P = st.pop, tau = t - P, popped = tau >= 0; st.prev = t;
    g.scale(k, k);
    /* ---- where the paw that holds the strings is: up, a sink when the fifth goes, and away once the ballast is out ---- */
    const Y1 = H * 0.5, sink = popped ? 74 * (1 - exp(-tau / 260)) + ring(t, P, 0.012, 0.0035) * 16 : 0, away = inE(seg(t, P + 3300, BL.MS - 500));
    const kx = W * 0.772 + 24 * sin(t / 1900) + 8 * sin(t / 730), ky = mix(H + 250, Y1, outE(seg(t, 0, BL.POP))) + sink - (Y1 + 74 + 150) * away + 7 * sin(t / 610);
    if (isNaN(st.lx)) st.lx = kx; st.vx = mix(st.vx, (kx - st.lx) / dt, 0.08); st.lx = kx;
    const swing = cl(-st.vx / 260, -0.3, 0.3) + ring(t, P, 0.009, 0.0025) * 0.16 + ring(t, st.tq, 0.012, 0.003) * 0.14, bob = ring(t, st.tb, 0.016, 0.0035);
    st.kx = kx; st.ky = ky;
    /* ---- the streamer it throws out: a roll that falls unrolling from the far paw, then all of it, fluttering down ---- */
    const T0 = P + 1900, hold0 = seg(t, P + 1150, P + 1500), held = t < T0 + 900, fall = max(0, t - T0) / 1000, letGo = max(0, t - T0 - 900) / 1000;
    /* ---- the quokka, hanging by one paw ---- */
    const startle = popped ? hold(tau, 0, 90, 700, 1000) : 0, think = popped ? hold(tau, 950, 1200, 1850, 2000) : 0, toss = popped ? hold(tau, 1750, 1900, 2150, 2500) : 0, wave = hold(t, 1600, 1900, 3600, 3900) + hold(t, P + 4300, P + 4600, BL.MS, BL.MS + 1), giggle = hold(t, st.tq, st.tq + 80, st.tq + 600, st.tq + 800) * (t >= st.tq ? 1 : 0);
    const hang = 0.6 + 0.05 * sin(t / 700) - 0.2 * startle;
    const O: PalO = { armN: -3.04 - hang - swing * 0.5, armF: mix(mix(-0.35 + 0.1 * sin(t / 500), -2.3 + sin(t / 105) * 0.38, cl(wave)), -1.25, hold0) - 1.2 * toss, lean: hang, head: -0.4 - 0.3 * startle + 0.24 * think - 0.12 * cl(wave) + 0.06 * sin(t / 830), open: startle > 0.3 ? 1.35 : undefined, happy: giggle > 0.3 || (!popped && wave > 0.5) || tau > 4600,
      mouth: startle > 0.3 ? 0.7 : giggle > 0.3 ? 1 : think > 0.4 ? 0 : 0.35 + 0.3 * cl(wave), look: think > 0.4 ? 0.2 : 0.6, ear: -0.8 * startle + 0.3 * giggle, kick: 0.2 + 0.14 * sin(t / 420) + 0.4 * startle * abs(sin(t / 60)) + 0.5 * giggle * abs(sin(t / 70)), tail: 0.3 * sin(t / 520) - 0.4 * startle, hatR: 0.08 - 0.2 * startle, hatUp: 5 * startle,
      top: () => hat(s, 4, t, 1, 4, 0.75), far: held && hold0 > 0.05 && fall < 0.05 ? () => put(s, ROLL, 0, 2, 0, hold0) : undefined };
    const [hx, hy] = palHand(O), qx = -Z * hx, qy = -Z * hy, cs = cos(swing), sn = sin(swing);
    st.qx = kx + qx * cs - (qy - 60 * Z) * sn; st.qy = ky + qx * sn + (qy - 60 * Z) * cs;
    const [fxh, fyh] = palHand(O, false), fhx = kx + (qx + Z * fxh) * cs - (qy + Z * fyh) * sn, fhy = ky + (qx + Z * fxh) * sn + (qy + Z * fyh) * cs;
    /* ---- strings, and the balloons at the far ends of them ---- */
    g.lineCap = 'round';
    const tips: number[] = [];
    for (let i = 0; i < 5; i++) { const [bx, by] = BAL_AT[i], a = swing * 0.7 + 0.05 * sin(t / 540 + i * 1.9) + bob * 0.12 * (i % 2 ? 1 : -1) + (i === 4 ? 0.1 * sin(t / 410) : 0), up = 1 + 0.03 * sin(t / 470 + i) + bob * 0.05; tips.push(kx + (bx * cos(a) - by * sin(a)) * up, ky + (bx * sin(a) + by * cos(a)) * up, a + bx * 0.0045); }
    for (let i = 0; i < 5; i++) { if (i === 4 && popped) continue; const x = tips[i * 3], y = tips[i * 3 + 1]; for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? OUTL : 'rgba(255,255,255,.7)'; g.lineWidth = pass ? 1.5 : 3.4; g.beginPath(); g.moveTo(kx, ky); g.quadraticCurveTo(mix(kx, x, 0.5) + (x - kx) * 0.16, mix(ky, y, 0.5) + 10, x, y + 5); g.stroke(); } }
    if (popped) { // what is left of the fifth: a limp string with a scrap of red on it
      const d = min(1, tau / 500); for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? OUTL : 'rgba(255,255,255,.7)'; g.lineWidth = pass ? 1.5 : 3.4; g.beginPath(); g.moveTo(kx, ky); g.bezierCurveTo(kx + 30, ky - 40 * (1 - d), kx + 34 + 10 * sin(t / 300), ky + 30 * d, kx + 26 + 8 * sin(t / 260), ky + 62 * d); g.stroke(); }
      g.fillStyle = '#ffc21a'; g.strokeStyle = OUTL; g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath(); const sx = kx + 26 + 8 * sin(t / 260), sy = ky + 62 * d; g.moveTo(sx, sy); g.lineTo(sx - 6, sy + 9); g.lineTo(sx + 1, sy + 7); g.lineTo(sx + 6, sy + 11); g.closePath(); g.fill(); g.stroke();
    }
    for (const i of [1, 2, 0, 3, 4]) { if (i === 4 && popped) continue; const x = tips[i * 3], y = tips[i * 3 + 1], a = tips[i * 3 + 2], sq = i === 4 && !popped && t > P - 500 ? 0.07 * sin(t / 26) * seg(t, P - 500, P) : bob * 0.06;
      at(g, x, y, a, () => { put(s, BALS[i], 0, 0, 0, 1 + sq, 1 - sq); if (i < 4 && st.yr[i]) penDraw(g, st.yr[i], 0, -38, 36, '#ffffff', 4.2); else if (i === 4) { g.fillStyle = '#fff'; g.strokeStyle = OUTL; g.lineWidth = 1.6; g.lineJoin = 'round'; starPath(g, 0, -38, 13, 0.1); g.fill(); g.stroke(); } }); }
    if (on(P)) { const x = tips[12], y = tips[13] - 38; fx(F, CONF, x, y, 14, 360, ['#ffc21a', '#ffdf6b', '#ff9f1a'], { life: 1.1, r: 6 }); fx(F, STAR, x, y, 7, 300, GOLD, { life: 0.7, r: 7 }); }
    if (popped && tau < 190) { const x = tips[12], y = tips[13] - 38, r = 20 + tau * 0.26; g.lineCap = 'round'; for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? '#fff6c8' : OUTL; g.lineWidth = pass ? 3.4 : 6.4; g.beginPath(); for (let j = 0; j < 8; j++) { const a = j * (TAU / 8) + 0.3; g.moveTo(x + cos(a) * r, y + sin(a) * r); g.lineTo(x + cos(a) * (r + 15), y + sin(a) * (r + 15)); } g.stroke(); } }
    /* ---- the quokka, swinging from the paw ---- */
    at(g, kx, ky, swing, () => at(g, qx, qy, 0, () => pal(s, t, QUOKKA, O), Z));
    /* ---- the ballast ---- */
    if (t >= T0 - 20 && fall > 0) {
      const len = min(300, 30 + 330 * fall * fall + 60 * fall), drop = 150 * letGo + 260 * letGo * letGo, x0 = fhx, y0 = (held ? fhy : st.qy + 20) + drop;
      if (y0 < H + 40) { const n = 16; strand(g, '#ff7ac0', () => { for (let j = 0; j <= n; j++) { const q = j / n, px = x0 + sin(q * 7 - t / 170) * (5 + 13 * q) * (held ? q : 1) + (held ? 0 : 20 * sin(t / 500) * (1 - q)), py = y0 + len * q; if (j) g.lineTo(px, py); else g.moveTo(px, py); } }, 4.6);
        const ru = cl(1 - len / 300), rx = x0 + sin(7 - t / 170) * 18, ry = y0 + len; if (ru > 0.04 && ry < H + 30) put(s, ROLL, rx, ry + 6, t / 60, 0.45 + 0.55 * ru); }
    }
    if (on(st.tq + 10)) fx(F, STAR, st.qx, st.qy, 6, 220, GOLD, { fan: 1.6, life: 0.7, r: 6 });
    drawFx(g, F, dt, 1, true);
  },
  tap(s, x, y, t, st) {
    if (isNaN(st.kx)) return false; const k = s.k, X = x / k, Y = y / k;
    if (t - st.tq > 700 && near(X, Y, st.qx, st.qy, 66)) { st.tq = t; s.sound('found'); return true; }
    if (near(X, Y, st.kx, st.ky - 125, 118)) { if (t < st.pop - 40 && t > 900) { st.pop = t; s.sound('pop'); return true; } if (t - st.tb > 500 && t > st.pop + 300) { st.tb = t; s.sound('pop'); return true; } }
    return false;
  },
});

/* ================================================================== *
 * 5. The party blower (over the screensaver's picture, on its bottom edge)
 *    A magpie in a party hat hops up onto the edge with a blower in its beak. A breath, a toot: out it rolls, and back. A bigger breath, a longer toot.
 *    Then the biggest breath there has ever been: the blower unrolls, and a second one unrolls from the end of it, and a third from the end of that.
 *    They all snap back at once and bowl the magpie over backwards; its hat comes down after it. A bow, and it drops out of sight.
 *    Touch the magpie between breaths: a quick toot. Touch the blower while it is out: it shivers and throws stars.
 * ================================================================== */
const BW = { MS: 13200, Z: 1.2, L: 90, B1: 2150, B2: 4300, B3: 7200, SNAP: 8750, OFF: 11700 } as const;
/** one blower from 0, 0 along +x: `u` how far it is unrolled, L its paper, z its size, and where its far end is (for the next one) */
const blower = (g: G, t: number, u: number, L: number, z: number, c: string, d: string, shiver = 0): [number, number, number] => {
  const len = L * cl(u, 0, 1.12), r = (4 + 8.5 * (1 - cl(u))) * z, w = 11 * z, bend = (0.05 * sin(t / 43) + shiver) * cl(u), ex = len * cos(bend), ey = len * sin(bend) - len * 0.06;
  g.lineCap = 'butt'; g.lineJoin = 'round';
  if (len > 2) { for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? c : OUTL; g.lineWidth = pass ? w : w + 3.6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -len * 0.01, ex, ey); g.stroke(); }
    g.strokeStyle = d; g.lineWidth = w; const n = max(1, floor(len / (15 * z))); g.beginPath(); for (let i = 0; i < n; i++) { const a = (i + 0.3) / n, b = (i + 0.72) / n; g.moveTo(ex * a, ey * a * a); g.lineTo(ex * b, ey * b * b); } g.stroke(); }
  // the roll at the far end of it, smaller the further it is out
  g.fillStyle = c; g.strokeStyle = OUTL; g.lineWidth = 1.8; g.beginPath(); g.arc(ex + r * 0.2, ey - r * 0.85, r, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = d; g.lineWidth = 1.6 * z; g.lineCap = 'round'; g.beginPath(); g.arc(ex + r * 0.2, ey - r * 0.85, r * 0.5, 0.6, 4.6); g.stroke();
  return [ex + r * 0.2, ey - r * 0.85, bend];
};
/** two notes of a toot, a pale edge round each, rising from x, y over v from 0 to 1 */
const toot = (g: G, x: number, y: number, v: number, z: number, two: boolean): void => {
  if (v <= 0 || v >= 1) return; g.globalAlpha = min(1, (1 - v) * 2.5); const px = x + 26 * v + 6 * sin(v * 9), py = y - 14 - 46 * v; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) { // white first and a little fatter: the pale edge
    const e = pass ? 0 : 3.4; g.fillStyle = g.strokeStyle = pass ? '#2b1a10' : '#ffffff';
    for (let h = 0; h < (two ? 2 : 1); h++) { g.beginPath(); g.ellipse(px + h * 15 * z, py - h * 3 * z, 5 * z + e / 2, 3.8 * z + e / 2, -0.4, 0, TAU); g.fill(); }
    g.lineWidth = 2.6 * z + e; g.beginPath(); g.moveTo(px + 4.4 * z, py - 1); g.lineTo(px + 4.4 * z, py - 19 * z); if (two) { g.lineTo(px + 19.4 * z, py - 22 * z); g.lineTo(px + 19.4 * z, py - 4 * z); } else g.quadraticCurveTo(px + 13 * z, py - 15 * z, px + 11 * z, py - 9 * z); g.stroke(); }
  g.globalAlpha = 1;
};
interface Blw { fx: Fx[]; prev: number; tt: number; tb: number; mx: number; my: number; ex: number; ey: number; out: number }
const blow = act<Blw>({
  id: 'ne-blower', kind: 'ny', days: ['nye'], modes: ['art'], ms: BW.MS, weight: 1.2, phone: false,
  start: (s) => { warm(s, [...MAG_ALL, ...HATS]); reseed(); return { fx: [], prev: -1, tt: -1e9, tb: -1e9, mx: NaN, my: 0, ex: NaN, ey: 0, out: 0 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), k = s.k, W = s.w / k, H = s.h / k, was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { Z, L, B1, B2, B3, SNAP, OFF } = BW; st.prev = t;
    g.scale(k, k);
    /* ---- three breaths, each bigger than the last, and how far each blower is out ---- */
    const br1 = hold(t, B1 - 650, B1 - 60, B1, B1 + 520), br2 = hold(t, B2 - 800, B2 - 60, B2, B2 + 600) * 1.5, br3 = hold(t, B3 - 1250, B3 - 80, B3, B3 + 500) * 2.5, breath = br1 + br2 + br3, tremble = t > B3 - 700 && t < B3 ? sin(t / 19) * 0.02 * seg(t, B3 - 700, B3) : 0;
    const out = (a: number, b: number, ms = 230): number => (t < a ? 0 : t < b ? over(seg(t, a, a + ms)) : 1 - inE(seg(t, b, b + 170)));
    const quick = t >= st.tt && t < st.tt + 560 ? over(seg(t, st.tt, st.tt + 170)) * (1 - inE(seg(t, st.tt + 380, st.tt + 560))) * 0.55 : 0, last = t >= 10650 && t < 11150 ? over(seg(t, 10650, 10800)) * (1 - inE(seg(t, 11000, 11150))) * 0.4 : 0;
    const u1 = max(out(B1, B1 + 800), out(B2, B2 + 950) * 1.3, out(B3, SNAP + 300), quick, last), u2 = out(B3 + 240, SNAP + 150, 200), u3 = out(B3 + 440, SNAP, 170), blowing = u1 > 0.5 && t < SNAP + 300, shiver = ring(t, st.tb, 0.05, 0.006) * 0.12;
    /* ---- the magpie: up onto the edge, the recoil of each toot, and right over backwards at the end ---- */
    const up = over(seg(t, 250, 1050)), tumble = seg(t, SNAP + 300, SNAP + 1050), rec = (t >= B1 ? exp(-(t - B1) / 180) * 5 : 0) + (t >= B2 ? exp(-(t - B2) / 200) * 16 : 0) + (t >= B3 ? exp(-(t - B3) / 260) * 26 : 0), off = seg(t, OFF, OFF + 700);
    const [, hy, hair, hsq] = travel(t, [[B2, 1, 300, 0, 0, 16], [B3, 1, 380, 0, 0, 30], [st.tt, 1, 300, 0, 0, 18], [10650, 1, 320, 0, 0, 26]], 0);
    const mx = W * 0.605 - rec * 0.5 - 14 * cl((t - B2) / 400) - 46 * io(tumble), my = H - 5 + 150 * (1 - up) + hy - 74 * hump(tumble) + (off > 0 ? -26 * hump(seg(off, 0, 0.4)) + 190 * inE(seg(off, 0.3, 1)) : 0);
    const spin = -TAU * io(tumble), land = ring(t, SNAP + 1050, 0.034, 0.008) * (t >= SNAP + 1050 ? 0.16 : 0), bow = hold(t, 9850, 10150, 10500, 10650), dizzy = t > SNAP + 1050 && t < 9850 ? sin(t / 110) * 0.12 * (1 - seg(t, SNAP + 1050, 9850)) : 0;
    // the hat: knocked off when it all snaps back, and down again a moment after the magpie is
    const hu = seg(t, SNAP + 300, SNAP + 1500), hatFly = hu > 0 && hu < 1 ? 92 * sin(hu * PI) * (1 - 0.25 * hu) : 0, hatSpin = hu > 0 && hu < 1 ? TAU * 2 * hu : ring(t, SNAP + 1500, 0.03, 0.007) * 0.25, hatSq = ring(t, SNAP + 1500, 0.04, 0.009) * (t >= SNAP + 1500 ? 0.2 : 0);
    const swell = breath * (1 - cl(u1 * (t < SNAP ? 1 : 0)) * 0.9), thin = blowing ? 0.07 * cl(u1) : 0, sx = Z * (1 + 0.1 * swell - thin + land + hsq), sy = Z * (1 + 0.075 * swell + thin * 0.5 - land - hsq);
    st.mx = mx; st.my = my - 42 * Z; st.out = u1;
    const M: MagO = { hop: (hair ? 0.8 : 0) + 0.5 * cl(breath) + (tumble > 0 && tumble < 1 ? 1 : 0) + bow * 0.9, head: -0.22 * cl(breath) + (blowing ? 0.12 : 0) + 0.5 * bow + dizzy + (t > B2 + 1100 && t < B3 - 1300 ? 0.3 * hold(t, B2 + 1150, B2 + 1400, B3 - 1650, B3 - 1350) : 0), tilt: -0.1 * cl(breath) + (blowing ? 0.1 : 0) + tremble + 0.12 * bow, fly: up < 1 ? 1 - seg(t, 700, 1000) : off > 0.3 ? 1 : tumble > 0 && tumble < 1 ? 0.7 : 0, flap: t / 38, legs: 0.2 * sin(t / 300) * (1 - cl(breath)), brow: t > B2 + 1150 && t < B3 - 1350 ? -0.9 : blowing && t > B3 ? 0.8 : 0,
      top: () => at(g, 0, -hatFly / Z, hatSpin, () => hat(s, 1, t, 0.66, 4, 0.8), 1 + hatSq, 1 - hatSq),
      held: () => { // the blower, in its beak: one, and at the last a second on the end of it, and a third on the end of that
        g.fillStyle = '#ffd23f'; g.strokeStyle = OUTL; g.lineWidth = 1.6; g.beginPath(); g.rect(-3, -4.5, 11, 9); g.fill(); g.stroke();
        at(g, 8, 0, -0.12 + tremble * 2, () => {
          const [ax, ay, ab] = blower(g, t, u1, L / Z, 1.25 / Z, '#ff4d6d', '#ffffff', shiver);
          st.ex = ax; st.ey = ay;
          if (u2 > 0.02) at(g, ax, ay, ab - 0.78, () => { const [bx, by, bb] = blower(g, t + 300, u2, (L * 0.64) / Z, 1 / Z, '#2f8dff', '#ffd23f', shiver); if (u3 > 0.02) at(g, bx, by, bb - 0.8, () => { blower(g, t + 700, u3, (L * 0.42) / Z, 0.78 / Z, '#35c46f', '#ffffff', shiver); }); });
        });
      } };
    at(g, mx, my - 30 * Z * (tumble > 0 && tumble < 1 ? 1 : 0), spin, () => at(g, 0, 30 * Z * (tumble > 0 && tumble < 1 ? 1 : 0), 0, () => magpie(s, M), sx, sy));
    /* ---- toots, and paper from the last of them ---- */
    const tx = mx + 60 * Z + L * min(1.1, u1), ty = my - 46 * Z - L * 0.2 * min(1, u1);
    for (const [a, z2] of [[B1, 1.1], [B2, 1.3], [B3, 1.2], [B3 + 300, 1.4], [B3 + 620, 1.6], [st.tt, 1], [10650, 1]] as const) { toot(g, tx + (a === B3 + 300 ? 30 : a === B3 + 620 ? 26 : 0), ty - (a === B3 + 300 ? 46 : a === B3 + 620 ? 92 : 0), (t - a - 120) / 900, z2, a !== B1); if (a !== B1 && a !== st.tt) toot(g, tx - 34, ty + 2, (t - a - 330) / 900, z2 * 0.8, false); }
    if (on(B3 + 640)) { fx(F, CONF, tx + 34, ty - 96, 16, 300, PAPER, { fan: 1.2, life: 1.4, r: 5.5 }); fx(F, STAR, tx + 34, ty - 96, 7, 250, GOLD, { fan: 1.2, life: 0.8, r: 6.5 }); }
    if (on(SNAP + 300)) fx(F, STAR, mx + 50, my - 60, 8, 260, GOLD, { life: 0.6, r: 6.5 });
    if (on(st.tb + 10)) fx(F, STAR, tx, ty, 7, 240, GOLD, { life: 0.7, r: 6 });
    drawFx(g, F, dt, 1, true);
  },
  tap(s, x, y, t, st) {
    if (isNaN(st.mx)) return false; const k = s.k, X = x / k, Y = y / k, { Z, L, B1, B2, B3, SNAP } = BW;
    if (st.out > 0.5 && t - st.tb > 450 && X > st.mx + 40 && X < st.mx + 100 + L * 1.6 && abs(Y - (st.my - 40)) < 130 && Y < st.my + 40) { st.tb = t; s.sound('found'); return true; }
    const quiet = (t > 1000 && t < B1 - 700) || (t > B1 + 1100 && t < B2 - 850) || (t > B2 + 1300 && t < B3 - 1300) || (t > SNAP + 1500 && t < 10500);
    if (near(X, Y, st.mx, st.my, 60 * Z)) { if (quiet && t - st.tt > 700) { st.tt = t; s.sound('pop'); return true; } return false; }
    return false;
  },
});

/* ================================================================== *
 * 6. Rehearsing the countdown (a bottom corner of a page)
 *    Five frogs in very small hats hop in and sit in a row; a koala pushes in a crate, climbs onto it and raises its baton.
 *    Five beats: the frogs puff up one after another along the row and hold it. On the big upbeat they all leap, and the paper flies. All but one,
 *    who was looking the other way: it goes up by itself as the rest come down. A paw over the conductor's eyes, a laugh, a bow, and off they hop.
 *    Touch a frog: it croaks and hops. Touch the conductor: a flourish of the baton.
 * ================================================================== */
const CD = { MS: 14300, KX: 84, KZ: 0.8, BOX: 34, F0: 196, GAP: 70, ATT: 2950, T0: 3600, BEAT: 650, GO: 6900, LATE: 3, AGAIN: 780, UP: 900, E: 10800 } as const;
const FG = '#2c6b23';
const F_BODY = part('frog', -32, -56, 64, 60, `<ellipse cx="-10" cy="-2.500" rx="6.500" ry="3.600" fill="#3f9a33" stroke="${FG}" stroke-width="1.400"/><ellipse cx="10" cy="-2.500" rx="6.500" ry="3.600" fill="#3f9a33" stroke="${FG}" stroke-width="1.400"/><circle cx="-12" cy="-40" r="9.800" fill="#62c24a" stroke="${FG}" stroke-width="1.800"/><circle cx="12" cy="-40" r="9.800" fill="#62c24a" stroke="${FG}" stroke-width="1.800"/><path d="M-22 -4 C-30 -22 -19 -41 0 -41 C19 -41 30 -22 22 -4 C13 1 -13 1 -22 -4Z" fill="#62c24a" stroke="${FG}" stroke-width="1.800"/><path d="M-13 -4 C-17 -15 -9 -22 0 -22 C9 -22 17 -15 13 -4 C8 -1 -8 -1 -13 -4Z" fill="#e4f5b5"/><path d="M-19 -27 C-21 -21 -21 -15 -19 -10" stroke="#9be07f" stroke-width="2.600" fill="none" stroke-linecap="round"/><circle cx="-12" cy="-40" r="8.200" fill="#62c24a"/><circle cx="12" cy="-40" r="8.200" fill="#62c24a"/><circle cx="-18" cy="-24" r="3.400" fill="#ff9f8a" opacity=".6"/><circle cx="18" cy="-24" r="3.400" fill="#ff9f8a" opacity=".6"/><circle cx="-6" cy="-36" r="1" fill="${FG}" opacity=".5"/><circle cx="6" cy="-36" r="1" fill="${FG}" opacity=".5"/>`);
/** a hind leg folded up beside it (the right-hand one) */
const F_LEG = part('fleg', 8, -26, 36, 30, `<ellipse cx="23" cy="-12" rx="12.500" ry="9.500" transform="rotate(-28 23 -12)" fill="#4fae3c" stroke="${FG}" stroke-width="1.800"/><path d="M13 -2 C19 -7.500 36 -7.500 41 -2.500 C36 1.500 19 1.500 13 -2Z" fill="#3f9a33" stroke="${FG}" stroke-width="1.600" stroke-linejoin="round"/>`);
const CRATE = part('crate', -34, -38, 68, 42, `<ellipse cx="0" cy="-1" rx="33" ry="3.600" fill="#281e3c" opacity=".16"/><rect x="-30" y="-34" width="60" height="34" rx="2.500" fill="#d39a55" stroke="${OUTL}" stroke-width="1.800"/><path d="M-30 -23 H30 M-30 -11 H30" stroke="#a8702f" stroke-width="1.600"/><rect x="-30" y="-34" width="8" height="34" fill="#b98040" stroke="${OUTL}" stroke-width="1.400"/><rect x="22" y="-34" width="8" height="34" fill="#b98040" stroke="${OUTL}" stroke-width="1.400"/><path d="M0 -25 l2.300 4.700 5.200 .750 -3.750 3.650 .9 5.200 -4.650 -2.450 -4.650 2.450 .9 -5.200 -3.750 -3.650 5.200 -.750z" fill="#ff4d6d" opacity=".85"/><g fill="#7a4f1e"><circle cx="-26" cy="-29" r="1.200"/><circle cx="-26" cy="-5" r="1.200"/><circle cx="26" cy="-29" r="1.200"/><circle cx="26" cy="-5" r="1.200"/></g>`);
interface FrogO { puff?: number; look?: number; up?: number; open?: number; legs?: number; shut?: boolean; happy?: boolean; hat: number; wide?: number; shy?: number }
/** a frog from the front, sitting at 0, 0: `puff` its throat, `legs` let down under it for a leap, `look` and `up` where its eyes go */
const frog = (s: Stage, t: number, o: FrogO): void => {
  const g = s.g, puff = o.puff ?? 0, legs = o.legs ?? 0, wide = o.wide ?? 0;
  if (legs > 0.25) { g.lineCap = 'round'; g.lineJoin = 'round'; for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? '#4fae3c' : FG; g.lineWidth = pass ? 6.4 : 9.6; g.beginPath(); for (const d of [-1, 1]) { g.moveTo(d * 15, -9); g.lineTo(d * (25 - 5 * legs), 6 * legs); g.lineTo(d * 17, 4 + 24 * legs); g.lineTo(d * (17 + 9), 8 + 26 * legs); } g.stroke(); } }
  else { put(s, F_LEG); put(s, F_LEG, 0, 0, 0, -1, 1); }
  at(g, 0, 0, 0, () => {
    put(s, F_BODY);
    if (puff > 0.03) { const r = 5 + 16 * puff; g.fillStyle = '#fff3a8'; g.strokeStyle = '#a98a22'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, -17 + r * 0.25, r, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.arc(0, -17 + r * 0.25, r * 0.66, PI * 1.08, PI * 1.42); g.stroke(); }
    for (const d of [-1, 1]) { const ex = d * 12, ey = -41, r = 6.6 * (1 + 0.14 * wide);
      if (o.shut || o.happy) { g.strokeStyle = FG; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); if (o.happy) g.arc(ex, ey + 3, 5, PI * 1.15, PI * 1.85); else g.arc(ex, ey - 3, 5, PI * 0.15, PI * 0.85); g.stroke(); }
      else { g.fillStyle = '#fff'; g.strokeStyle = FG; g.lineWidth = 1.3; g.beginPath(); g.arc(ex, ey, r, 0, TAU); g.fill(); g.stroke(); const px = ex + (o.look ?? 0) * 2.6, py = ey - (o.up ?? 0) * 2.4; g.fillStyle = INK; g.beginPath(); g.arc(px, py, 3.5 - 0.6 * wide, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px + 1.1, py - 1.2, 1.2, 0, TAU); g.fill(); } }
    const op = o.open ?? 0, shy = o.shy ?? 0; g.strokeStyle = FG; g.lineWidth = 1.9; g.lineCap = 'round'; g.beginPath(); g.moveTo(-12 + 5 * shy, -29); g.quadraticCurveTo(0, -24 + 4 * op - 2 * shy, 12 - 5 * shy, -29); if (op > 0.08) { g.quadraticCurveTo(0, -24 + 13 * op, -12, -29); g.fillStyle = '#b8323f'; g.fill(); } g.stroke();
    put(s, HATS[o.hat % HATS.length], 0, -48, 0.08 * sin(t / 400 + o.hat), 0.4);
  }, 1 + 0.15 * puff, 1 + 0.05 * puff);
};
interface Cdn { flip: boolean; fx: Fx[]; prev: number; tf: number[]; tk: number; ph: number; px: number; fxs: number[]; fys: number[]; kx: number; ky: number }
const count = act<Cdn>({
  id: 'ne-count', kind: 'ny', days: ['nye'], modes: ['page'], ms: CD.MS, weight: 1.3, phone: false,
  start: (s) => { warm(s, [...skinAll(KOALA), ...HATS, F_BODY, F_LEG, CRATE]); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, tf: [-1e9, -1e9, -1e9, -1e9, -1e9], tk: -1e9, ph: 0, px: NaN, fxs: [], fys: [], kx: NaN, ky: 0 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s); ground(s, st.flip); const was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { KX, KZ, BOX, T0, BEAT, GO, LATE, AGAIN, UP, E, ATT } = CD; st.prev = t;
    /* ---- the conductor and its crate ---- */
    const push = io(seg(t, 1000, 2300)), hopOn = seg(t, 2380, 2830), hopOff = seg(t, E, E + 420), pushOff = io(seg(t, E + 480, E + 1750)), onBox = hopOn >= 1 && hopOff <= 0;
    const crateX = mix(mix(-114, KX, push), -124, pushOff);
    let kx = mix(mix(-160, KX - 46, push), KX, io(hopOn)), ky = -BOX * io(hopOn) - 34 * hump(hopOn);
    if (hopOff > 0) { kx = mix(mix(KX, KX + 48, io(hopOff)), -78, pushOff); ky = -BOX * (1 - io(hopOff)) - 30 * hump(hopOff); }
    const kface = cos(PI * io(seg(hopOff, 0.15, 0.85)));
    let beatP = 0, nb = -1; for (let i = 0; i < 5; i++) { const tb = T0 + i * BEAT; if (t >= tb) { beatP += exp(-(t - tb) / 190); nb = i; } }
    const att = hold(t, ATT, ATT + 300, GO - 380, GO - 200), wind = hold(t, GO - 380, GO - 150, GO - 40, GO + 30), big = hold(t, GO, GO + 110, GO + 520, GO + 900), watch = hold(t, GO + AGAIN - 100, GO + AGAIN + 100, GO + AGAIN + UP + 100, GO + AGAIN + UP + 250), palm = hold(t, GO + AGAIN + UP + 150, GO + AGAIN + UP + 400, GO + 2650, GO + 2900), laugh = hold(t, GO + 2800, GO + 3000, GO + 3300, GO + 3450), bow = hold(t, GO + 3250, GO + 3500, GO + 3780, GO + 3900), flo = seg(t, st.tk, st.tk + 650), fl = flo > 0 && flo < 1 ? hump(flo) : 0;
    const pushing = (push > 0 && push < 1) || (pushOff > 0 && pushOff < 1) ? 1 : 0, lateU = seg(t, GO + AGAIN, GO + AGAIN + UP), lateUp = lateU > 0 && lateU < 1 ? sin(lateU * PI) : 0;
    const K: PalO = { armN: mix(-0.3, -2.35, att) + 1.25 * beatP * att + 1.6 * wind - 2.75 * big, armF: mix(-0.3, -2.1, att) + 0.5 * beatP * att + 1.5 * wind - 2.6 * big, lean: 0.04 + 0.1 * beatP * att + 0.16 * wind - 0.12 * big + 0.5 * bow + 0.2 * pushing, head: 0.16 * beatP * att + 0.1 * wind - 0.26 * big - 0.34 * watch * lateUp + 0.14 * palm + 0.25 * bow, look: 0.8, mouth: 0.2 + 0.5 * big, ear: big * 0.8 - 0.4 * palm, hatR: -0.2 * big, hatUp: 4 * big,
      top: () => hat(s, 5, t, 1, 4, 0.8), near: () => at(g, 0, 0, -0.5 - 0.6 * beatP * att + 0.5 * big + TAU * 2 * io(flo > 0 && flo < 1 ? flo : 0), () => { g.lineCap = 'round'; g.strokeStyle = OUTL; g.lineWidth = 4.4; g.beginPath(); g.moveTo(0, -4); g.lineTo(2, 34); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 2.2; g.stroke(); g.fillStyle = '#ffd23f'; g.strokeStyle = OUTL; g.lineWidth = 1.3; g.beginPath(); g.arc(0, -3, 3.4, 0, TAU); g.fill(); g.stroke(); }) };
    if (att <= 0 && big <= 0 && wind <= 0) { // not conducting: pushing, watching, a paw over its eyes, laughing, bowing
      if (pushing) { K.armN = -1.3; K.armF = -1.4; }
      if (palm > 0) { K.armF = mix(K.armF, -2.5, palm); K.armN = mix(K.armN, -0.5, palm); K.open = palm > 0.5 ? 0.1 : undefined; K.mouth = 0; }
      if (laugh > 0.3) { K.happy = true; K.mouth = 0.9; K.lean = (K.lean ?? 0) + sin(t / 80) * 0.05; K.head = (K.head ?? 0) - 0.15 + sin(t / 80) * 0.06; }
      if (bow > 0.2) { K.armN = mix(K.armN, -1.0, bow); K.armF = mix(K.armF, 0.6, bow); K.happy = true; K.mouth = 0.5; }
    }
    if (big > 0.3) { K.open = 1.25; K.mouth = 0.8; } if (wind > 0.4) K.open = 0.14; if (fl > 0) { K.armN = mix(K.armN, -2.5, fl); K.happy = true; }
    if (isNaN(st.px)) st.px = kx; const kv = abs(kx - st.px) / dt; if (ky > -1) st.ph += abs(kx - st.px) / 7; st.px = kx; K.ph = st.ph; K.step = ky > -1 ? cl(kv / 80) : 0;
    const khop = -22 * hump(seg(t, GO, GO + 420)) * (onBox ? 1 : 0) - 14 * fl, ksq = (onBox ? ring(t, 2830, 0.034, 0.009) * 0.14 + ring(t, GO + 420, 0.034, 0.009) * (t >= GO + 420 ? 0.14 : 0) - 0.1 * wind : 0) + 0.05 * beatP * att;
    st.kx = kx; st.ky = ky + khop - 46 * KZ;
    put(s, CRATE, crateX, 0, 0, 1, 1 - (onBox ? max(0, ring(t, 2830, 0.034, 0.009)) * 0.06 : 0));
    if (ky > -4) shade(g, kx, 26, 0); at(g, kx, ky + khop, 0, () => pal(s, t, KOALA, K), KZ * kface * (1 + ksq), KZ * (1 - ksq));
    /* ---- the frogs ---- */
    for (let i = 4; i >= 0; i--) {
      const X = CD.F0 + i * CD.GAP, late = i === LATE, n = 3 + (i >> 1) + (i === 4 ? 1 : 0), tIn = (4 - i) * 170, tOut = E + 1000 + i * 150, tb = T0 + i * BEAT, go = GO + (late ? AGAIN : 0), z = late ? 0.88 : i % 2 ? 1.04 : 0.98;
      const [hx, wy, wair, wsq] = travel(t, [[tIn, n, 270, -60, X, 30], [GO + 2250 + i * 110, 1, 330, X, X, 26], [tOut, n, 270, X, -70, 30]], -60), [, ty, tair, tsq] = travel(t, [[st.tf[i], 1, 330, 0, 0, 34]], 0), hy = wy + ty, hair = wair || tair, hsq = wsq + tsq;
      const lu = seg(t, go, go + UP), leaping = lu > 0 && lu < 1, H = (late ? 205 : 150 + 22 * (i % 2)), ly = leaping ? -H * sin(lu * PI) : 0, crouch = hold(t, go - 300, go - 80, go, go + 60), landSq = t >= go + UP ? ring(t, go + UP, 0.034, 0.009) * 0.2 : 0;
      const held = t >= tb && t < go, puff = held ? over(seg(t, tb, tb + 230)) * (1 + 0.04 * sin(t / 23) * seg(t, tb + 300, go)) : t >= st.tf[i] && t < st.tf[i] + 420 ? hump(seg(t, st.tf[i], st.tf[i] + 420)) : t > GO + 2250 + i * 110 && t < GO + 2700 + i * 110 ? 0.6 * hump(seg(t, GO + 2250 + i * 110, GO + 2700 + i * 110)) : 0;
      const lost = late && t >= tb - 500 && t < GO + 330, O: FrogO = { hat: i, puff, look: lost ? 0.9 + 0.1 * sin(t / 300) : late && t >= GO + 330 && t < go ? sin(t / 70) : t > go + UP && t < GO + 2300 ? (late ? -0.3 : i < LATE ? 1 : -1) * (t > GO + AGAIN ? 1 : 0) : -0.9, up: lost ? 0.5 : late && t < go && t >= GO + 330 ? 1 : !late && t > GO + AGAIN && t < GO + AGAIN + UP ? lateUp : att > 0.3 ? 0.4 : 0,
        legs: leaping ? (lu < 0.55 ? 1 : 1 - seg(lu, 0.55, 0.95)) : hair ? 0.7 * sin(hair * PI) : 0, open: leaping ? 0.9 : puff > 0.5 && !held ? 0.5 : 0, happy: (leaping && lu > 0.45) || (t > GO + 2250 + i * 110 && t < GO + 3300), wide: (late && t >= GO + 330 && t < go ? 1 : 0) + (held ? 0.5 : 0), shut: !held && !leaping && blink(t, i + 1) < 0.3, shy: late && t > go + UP && t < GO + 3300 ? 1 : 0 };
      const x = hx, y = hy + ly, sq = hsq + 0.16 * crouch + landSq - (leaping ? 0.1 * sin(lu * PI) : 0) + (att > 0 && !held && !leaping ? -0.05 * att : 0) + (t >= tb && t < tb + 400 ? ring(t, tb, 0.04, 0.008) * 0.12 : 0);
      st.fxs[i] = x; st.fys[i] = y - 26;
      shade(g, x, 24, -y); at(g, x, y, leaping ? 0.1 * sin(lu * TAU) * (i % 2 ? 1 : -1) : 0, () => frog(s, t, O), z * (1 + sq), z * (1 - sq));
      if (on(go)) { fx(F, CONF, x, -34, late ? 16 : 8, late ? 460 : 400, PAPER, { fan: 0.7, life: 1.5, r: 5, cap: 190 }); fx(F, STAR, x, -30, late ? 6 : 2, 300, GOLD, { fan: 0.9, life: 0.7, r: 5.5, cap: 190 }); }
      if (on(go + UP)) fx(F, PUFF, x, -3, 3, 60, SAND, { dir: -PI / 2, fan: 1.4, life: 0.45, r: 6, cap: 190 });
      if (on(st.tf[i] + 10)) fx(F, STAR, x, y - 40, 4, 200, GOLD, { fan: 1.2, life: 0.6, r: 5 });
    }
    if (on(GO)) fx(F, CONF, CD.F0 + 2 * CD.GAP, -120, 26, 520, PAPER, { fan: 1.5, life: 1.8, r: 5.5, cap: 190 });
    if (nb >= 0 && on(T0 + nb * BEAT)) fx(F, STAR, kx + 40, ky - 96, 2, 120, GOLD, { life: 0.5, r: 5 });
    if (on(st.tk + 10)) fx(F, STAR, kx + 20, ky - 110, 7, 240, GOLD, { fan: 1.4, life: 0.7, r: 5.5 });
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y, st.flip), { GO, AGAIN, UP, E } = CD;
    for (let i = 0; i < 5; i++) if (t > 2200 && (t < CD.T0 - 400 || (t > GO + AGAIN + UP + 300 && t < E + 800)) && t - st.tf[i] > 600 && near(X, Y, st.fxs[i], st.fys[i], 40)) { st.tf[i] = t; s.sound('pop'); return true; }
    if (!isNaN(st.kx) && t > 2900 && t < E - 200 && t - st.tk > 900 && near(X, Y, st.kx, st.ky, 58)) { st.tk = t; s.sound('found'); return true; }
    return false;
  },
});

/* ================================================================== *
 * 7. The year in sparkler light (a bottom corner of a page)
 *    A kangaroo hops in with a very long sparkler and writes the year that is coming in the air, digit by digit, backing away as it writes so as not to stand in its own light,
 *    and finishes it with a star in one stroke.
 *    The light hangs there and slowly goes. The sparkler's last spark drifts off by itself, and a magpie comes for it: two snaps, two misses,
 *    and when the magpie gives up and lands, the spark settles on the end of its beak and goes out. Then home.
 *    Touch the writing: it flares. Touch the spark: it jumps. Touch the kangaroo: it hops.
 * ================================================================== */
const SP = { RZ: 0.95, MZ: 1.1, WR: 2200, DT: 1050, GT: 220, DZ: 72, GAP: 62, DY: -186, WIRE: 104, STAR: 31, MS: 14900 } as const;
/** part of a line of points (x0, y0, x1, y1 ...) laid down from ox, oy at size sc, as far as `frac` of the way along */
const lay = (g: G, pts: readonly number[], ox: number, oy: number, sc: number, frac: number): void => {
  const m = pts.length / 2 - 1, n = cl(frac) * m, k = min(m, floor(n)); g.moveTo(ox + pts[0] * sc, oy + pts[1] * sc); for (let i = 1; i <= k; i++) g.lineTo(ox + pts[i * 2] * sc, oy + pts[i * 2 + 1] * sc);
  if (k < m && n > k) { const u = n - k; g.lineTo(ox + mix(pts[k * 2], pts[k * 2 + 2], u) * sc, oy + mix(pts[k * 2 + 1], pts[k * 2 + 3], u) * sc); }
};
/** where along such a line `frac` of the way is */
const along = (pts: readonly number[], ox: number, oy: number, sc: number, frac: number): [number, number] => { const m = pts.length / 2 - 1, n = cl(frac) * m, k = min(m - 1, floor(n)), u = n - k; return [ox + mix(pts[k * 2], pts[k * 2 + 2], u) * sc, oy + mix(pts[k * 2 + 1], pts[k * 2 + 3], u) * sc]; };
/** the near arm's two angles that put the kangaroo's hand at hx, hy (its own units, from the ground between its feet) */
const rooReach = (o: RooO, hx: number, hy: number): [number, number] => {
  const br = o.body ?? 0, [sx, sy0] = turned(-4, -70, br), [vx, vy] = turned(hx - sx, hy - (sy0 - 58 + (o.drop ?? 0)), -br), d = cl(hypot(vx, vy), 8, 48.7), phi = atan2(-vx, vy);
  return [phi + Math.acos(cl((625 + d * d - 576) / (50 * d), -1, 1)), -(PI - Math.acos(cl((1201 - d * d) / 1200, -1, 1)))];
};
interface Spk { side: number; fx: Fx[]; prev: number; yr: number[][]; fl: number[]; bx: number; ph: number; tf: number; tk: number; ts: number; sx: number; sy: number; kx: number; ky: number; x0: number; lit: boolean }
const sparkler = act<Spk>({
  id: 'ne-sparkler', kind: 'ny', days: ['nye'], modes: ['page'], ms: SP.MS, weight: 1.5, phone: false,
  start: (s) => {
    warm(s, [...ROO_ALL, ...MAG_ALL, ...HATS]); const seed = reseed(), fl: number[] = [], w = 3 * SP.GAP;
    // the star after the four digits: five strokes without lifting the pen, ending where it began, at the top
    for (let e = 0; e < 5; e++) for (let j = e ? 1 : 0; j <= 7; j++) { const a0 = -PI / 2 + e * 0.8 * PI, a1 = a0 + 0.8 * PI, u = j / 7; fl.push(w + 66 + SP.STAR * mix(cos(a0), cos(a1), u), SP.DY + 3 + SP.STAR * mix(sin(a0), sin(a1), u)); }
    return { side: seed & 1, fx: [], prev: -1, yr: comingYear().map((d) => penPts(d, 30)), fl, bx: NaN, ph: 0, tf: -1e9, tk: -1e9, ts: -1e9, sx: NaN, sy: 0, kx: NaN, ky: 0, x0: 0, lit: true };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { RZ, MZ, WR, DT, GT, DZ, GAP, DY, WIRE } = SP; st.prev = t;
    const side = st.side, DX0 = side ? W - 660 : 205, sc = DZ * 0.625, edge = side ? W + 170 : -170, X0 = DX0 + 88, HOME = DX0 + 3 * GAP + 66 + SP.STAR + 66;
    const END = WR + 3 * (DT + GT) + DT, FL0 = END + 260, FL1 = FL0 + 820, DEAD = FL1 + 160, MA = DEAD + 60, FADE = MA + 900, SET = MA + 2850, WINK = MA + 4000, EX = MA + 4800, FX1 = DX0 + st.fl[st.fl.length - 2], FY1 = st.fl[st.fl.length - 1];
    st.x0 = DX0;
    /* ---- where the pen is, and whether it is writing ---- */
    const rest = (bx: number, by: number, f: number): [number, number] => [bx + f * 76 * RZ, by - 158 + 4 * sin(t / 300)];
    let pen: [number, number] | null = null, down = false, stand = X0;
    for (let i = 0; i < 4 && !pen; i++) { const a = WR + i * (DT + GT), ox = DX0 + i * GAP; if (t >= a) stand = ox + 88; if (t >= a && t <= a + DT) { pen = along(st.yr[i], ox, DY, sc, 0.25 * io((t - a) / DT) + 0.75 * ((t - a) / DT)); down = true; }
      else if (i < 3 && t > a + DT && t < a + DT + GT) { const [ax, ay] = along(st.yr[i], ox, DY, sc, 1), [bx, by] = along(st.yr[i + 1], ox + GAP, DY, sc, 0), u = io((t - a - DT) / GT); pen = [mix(ax, bx, u), mix(ay, by, u) - 12 * sin(u * PI)]; } }
    if (t > END) stand = HOME; if (!pen && t > END && t < FL0) { const [ax, ay] = along(st.yr[3], DX0 + 3 * GAP, DY, sc, 1), u = io((t - END) / (FL0 - END)); pen = [mix(ax, DX0 + st.fl[0], u), mix(ay, st.fl[1], u) - 10 * sin(u * PI)]; }
    if (!pen && t >= FL0 && t <= FL1) { pen = along(st.fl, DX0, 0, 1, io((t - FL0) / (FL1 - FL0)) * 0.5 + 0.5 * ((t - FL0) / (FL1 - FL0))); down = true; }
    /* ---- the kangaroo: in, along behind its pen, a look at what it wrote, a laugh, and off ---- */
    const [hx, hy, hair, hsq] = travel(t, [[0, side ? 2 : 3, 420, edge, X0, 44], [EX + 250, side ? 3 : 4, 350, HOME, edge, 46]], edge), [, ty, tair, tsq] = travel(t, [[st.tk, 1, 400, 0, 0, 40]], 0);
    const writing = t >= WR - 500 && t < EX + 250;
    if (isNaN(st.bx)) st.bx = hx; if (!writing) st.bx = hx; else st.bx += (stand - st.bx) * min(1, dt * 5.5);
    const bx = st.bx, by = (writing ? 0 : hy) + ty, air = (writing ? 0 : hair) || tair, sq = (writing ? 0 : hsq) + tsq;
    if (writing) st.ph += abs(bx - (st.kx || bx)) / 15; const vel = abs(bx - (isNaN(st.kx) ? bx : st.kx)) / dt; st.kx = bx; st.ky = by - 90 * RZ;
    const face = side ? -cos(PI * io(seg(t, EX, EX + 250))) : cos(PI * io(seg(t, 1300, 1560)));
    if (!pen) { const [rx, ry] = rest(bx, by, face), up = io(seg(t, WR - 500, WR)), [ax, ay] = along(st.yr[0], DX0, DY, sc, 0), dn = io(seg(t, DEAD + 200, DEAD + 900)); pen = t < WR ? [mix(rx, ax, up), mix(ry, ay, up)] : [mix(FX1, bx + face * 58 * RZ, dn), mix(FY1, by - 62, dn)]; }
    const lit = t < DEAD, legs = rooLegs(air, max(0, sq) * 1.5), admire = hold(t, DEAD + 300, DEAD + 700, MA + 1100, MA + 1400), laugh = hold(t, WINK + 100, WINK + 350, EX - 150, EX + 100), watch = hold(t, MA + 1100, MA + 1400, WINK, WINK + 200);
    const R: RooO = { armN: [0, 0], armF: [mix(-0.2, -0.9, admire) + 0.1 * sin(t / 400), mix(-0.5, -1.2, admire)], body: 0.05 + (down ? 0.05 : 0) + laugh * sin(t / 85) * 0.04, head: cl(-(pen[1] - by + 150) / 260, -0.4, 0.3) * (lit ? 1 : 0) - 0.3 * admire * (1 - watch) - 0.06 * watch + laugh * (-0.14 + sin(t / 85) * 0.05), mouth: down ? 0.15 : laugh > 0.3 ? 1 : 0.3, happy: laugh > 0.5 || admire > 0.6 || (tair > 0), lg: legs.lg, drop: legs.drop, tail: legs.tail + 0.08 * sin(t / 500), ear: legs.ear + 0.1 * sin(t / 700), ph: st.ph, step: writing && !air ? cl(vel / 70) : 0, top: () => hat(s, 1, t, 1.05, 4 + 5 * cl(vel / 200), 0.7) };
    if (writing && !air) R.lg = undefined;
    // the hand goes where the wire needs it: the wire runs from the hand to the pen
    const prx = ((pen[0] - bx) * face) / RZ, pry = (pen[1] - by) / RZ, sdx = prx + 4, sdy = pry + 128, sd = max(1, hypot(sdx, sdy)), wl = cl(sd - 12, 30, WIRE / RZ); R.armN = rooReach(R, prx - (sdx / sd) * wl, pry - (sdy / sd) * wl);
    const [h0x, h0y] = rooHand(R), handX = bx + face * RZ * h0x, handY = by + RZ * h0y;
    /* ---- the writing: it hangs, flickers, flares when touched, and goes ---- */
    const fade = 1 - seg(t, FADE, FADE + 1500), flare = t >= st.tf ? exp(-(t - st.tf) / 320) : 0;
    if (t >= WR && fade > 0) {
      g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = fade;
      for (let pass = 0; pass < 3; pass++) { g.strokeStyle = pass === 0 ? '#e8741a' : pass === 1 ? '#ffc82e' : '#fffbe0'; g.lineWidth = (pass === 0 ? 9.4 : pass === 1 ? 6 : 2.4) * (1 + 0.06 * sin(t / 90 + pass)) + flare * (pass === 0 ? 7 : 3); g.beginPath();
        for (let i = 0; i < 4; i++) { const a = WR + i * (DT + GT), u = (t - a) / DT; if (u > 0.01) lay(g, st.yr[i], DX0 + i * GAP, DY, sc, 0.25 * io(cl(u)) + 0.75 * cl(u)); }
        if (t > FL0) { const u = cl((t - FL0) / (FL1 - FL0)); lay(g, st.fl, DX0, 0, 1, io(u) * 0.5 + 0.5 * u); } g.stroke(); }
      // twinkles on it, here and there
      for (let j = 0; j < 5; j++) { const q = t / 230 + j * 1.37, i = (floor(q) * 7 + j * 3) % 4, a = WR + i * (DT + GT), fr = (floor(q) * 0.381 + j * 0.23) % 1, v = q - floor(q); if (t < a + DT * fr + 100) continue; const [px, py] = along(st.yr[i], DX0 + i * GAP, DY, sc, fr); g.fillStyle = '#ffffff'; g.strokeStyle = '#e8741a'; g.lineWidth = 1.2; twinkle(g, px, py, (5 + 9 * flare) * sin(v * PI) + 2); g.stroke(); }
      g.globalAlpha = 1;
      if (fade < 1 && floor(t / 120) !== floor(was / 120)) { const i = floor(rand() * 4), [px, py] = along(st.yr[i], DX0 + i * GAP, DY, sc, rand()); fx(F, SPARK, px, py, 1, 40, GOLD, { dir: PI / 2, fan: 0.5, life: 0.7, r: 4, cap: 140 }); }
    }
    if (on(st.tf + 10)) for (let i = 0; i < 4; i++) { const [px, py] = along(st.yr[i], DX0 + i * GAP, DY, sc, rand()); fx(F, STAR, px, py, 3, 220, GOLD, { life: 0.7, r: 5.5, cap: 180 }); fx(F, SPARK, px, py, 3, 180, GOLD, { life: 0.6, r: 5, cap: 180 }); }
    /* ---- the kangaroo, its wire, and the fizz on the end of it ---- */
    shade(g, bx, 46, -by); at(g, bx, by, 0, () => kanga(s, t, R), RZ * face * (1 + sq), RZ * (1 - sq));
    g.lineCap = 'round'; g.strokeStyle = OUTL; g.lineWidth = 3.6; g.beginPath(); g.moveTo(handX, handY); g.lineTo(pen[0], pen[1]); g.stroke(); g.strokeStyle = '#9aa3b0'; g.lineWidth = 1.6; g.stroke();
    { const mxw = mix(handX, pen[0], 0.5), myw = mix(handY, pen[1], 0.5); g.strokeStyle = lit ? '#6b6f7a' : '#3a3540'; g.lineWidth = 4.6; g.beginPath(); g.moveTo(mxw, myw); g.lineTo(pen[0], pen[1]); g.stroke(); }
    if (lit) { const f = 9 + 3 * sin(t / 17) + 2 * sin(t / 7); g.strokeStyle = '#ff9f1a'; g.lineWidth = 1.8; g.beginPath(); for (let j = 0; j < 7; j++) { const a = rand() * TAU, r0 = f * 0.7, r1 = f * (1.3 + rand() * 1.2); g.moveTo(pen[0] + cos(a) * r0, pen[1] + sin(a) * r0); g.lineTo(pen[0] + cos(a) * r1, pen[1] + sin(a) * r1); } g.stroke();
      g.fillStyle = '#ff9f1a'; twinkle(g, pen[0], pen[1], f * 1.5); g.fillStyle = '#ffe36b'; twinkle(g, pen[0], pen[1], f); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(pen[0], pen[1], f * 0.36, 0, TAU); g.fill();
      fx(F, SPARK, pen[0], pen[1], down ? 2 : 1, 190, GOLD, { life: 0.45, r: 4.2, cap: 140 }); }
    if (on(DEAD)) fx(F, PUFF, FX1, FY1, 4, 30, ['#b9b3c4', '#d9d4e0'], { life: 0.9, r: 6 });
    /* ---- the last spark, and the magpie that wants it ---- */
    const tm = t - MA, cx = FX1 - 150, mhx = cx - 96, L1 = MA + 1300, L2 = MA + 1950, l1 = hump(seg(t, L1, L1 + 330)), l2 = hump(seg(t, L2, L2 + 330)), jump = t >= st.ts ? hump(seg(t, st.ts, st.ts + 500)) : 0;
    const inU = io(seg(tm, 0, 1100)), landU = io(seg(tm, 2350, 2850)), outU = seg(t, EX, EX + 1000), tired = hold(t, MA + 2850, MA + 3050, SET - 100, SET + 200), stare = hold(t, SET + 550, SET + 700, WINK, WINK + 60), joy = t >= WINK + 250 ? hump(seg(t, WINK + 250, WINK + 650)) + hump(seg(t, WINK + 650, WINK + 1000)) * 0.7 : 0;
    const mx = mix(mix(edge, mhx, inU), edge, outU * outU) + 42 * (l1 + l2), my = mix(mix(-250, -150, inU) + 8 * sin(t / 210), 0, landU) - 30 * joy + (outU > 0 ? mix(0, -330, io(outU)) : 0);
    const beakX = mx + MZ * 50, beakY = my - MZ * 44;
    if (tm > 0 && t < WINK) {
      const dodge = hump(seg(t, L1 + 60, L1 + 520)) + hump(seg(t, L2 + 60, L2 + 520)), setU = io(seg(t, SET, SET + 620)), away = io(seg(tm, 0, 700));
      const wx = cx + 34 * sin(tm / 520) + 40 * dodge, wy = -196 + 20 * sin(tm / 330) - 44 * dodge - 50 * jump, sx = mix(mix(FX1, wx, away), beakX + 5, setU), sy = mix(mix(FY1, wy, away), beakY - 3, setU) - 26 * sin(setU * PI);
      st.sx = sx; st.sy = sy; const f = 6.6 + 1.6 * sin(t / 37) + 1.2 * sin(t / 13) - 2 * stare * seg(t, SET + 700, WINK);
      g.fillStyle = '#ff9f1a'; twinkle(g, sx, sy, f * 1.9); g.fillStyle = '#ffe36b'; twinkle(g, sx, sy, f * 1.25); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(sx, sy, f * 0.5, 0, TAU); g.fill();
      if (floor(t / 110) !== floor(was / 110)) fx(F, SPARK, sx, sy, 1, 30, GOLD, { dir: PI / 2, fan: 0.6, life: 0.5, r: 3, cap: 140 });
    } else st.sx = NaN;
    if (on(WINK)) { fx(F, STAR, beakX + 5, beakY - 3, 5, 150, GOLD, { life: 0.6, r: 5 }); fx(F, PUFF, beakX + 5, beakY - 8, 2, 20, ['#b9b3c4', '#d9d4e0'], { life: 0.8, r: 5 }); }
    if (on(st.ts + 10) && !isNaN(st.sx)) fx(F, STAR, st.sx, st.sy, 6, 220, GOLD, { life: 0.6, r: 5 });
    if (tm > 0 && t < EX + 1000) { const flying = landU < 1 || outU > 0, mface = outU > 0.1 ? (side ? 1 : -1) : side && inU < 0.8 ? -1 : 1;
      if (!flying) shade(g, mx, 22, -my);
      at(g, mx, my, 0, () => magpie(s, { fly: flying ? 1 : 0, flap: t / 36, hop: joy, head: -0.2 * l1 - 0.2 * l2 + 0.3 * tired - 0.12 * stare + (flying ? 0.1 : 0), open: max(seg(t, L1, L1 + 150) * (1 - seg(t, L1 + 170, L1 + 230)), seg(t, L2, L2 + 150) * (1 - seg(t, L2 + 170, L2 + 230)), tired * (0.5 + 0.3 * sin(t / 120)), joy > 0.2 ? 1 : 0), tilt: -0.25 * (l1 + l2), brow: stare > 0.3 ? -1 : l1 + l2 > 0.3 ? 1 : 0, legs: 0, top: () => hat(s, 3, t, 0.62, 4, flying ? 0.3 : 0.8) }), MZ * mface, MZ); }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y), { WR, DT, GT, GAP, DY, DZ } = SP, END = WR + 3 * (DT + GT) + DT, MA = END + 260 + 820 + 220;
    if (!isNaN(st.sx) && t - st.ts > 600 && near(X, Y, st.sx, st.sy, 48)) { st.ts = t; s.sound('pop'); return true; }
    if (!isNaN(st.kx) && t - st.tk > 700 && (t < WR - 600 || t > END + 1300) && t < MA + 4800 && near(X, Y, st.kx, st.ky, 76)) { st.tk = t; s.sound('pop'); return true; }
    if (t > WR + 400 && t < MA + 900 + 1100 && t - st.tf > 500 && X > st.x0 - 40 && X < st.x0 + 3 * GAP + 110 && Y > DY - DZ * 0.5 - 22 && Y < DY + DZ * 0.5 + 44) { st.tf = t; s.sound('found'); return true; }
    return false;
  },
});

export const ACTS: Act<any>[] = [conga, poppers, rocket, count, sparkler, lift, blow];
