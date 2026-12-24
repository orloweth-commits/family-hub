import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * Christmas Day alone: small surprises for the morning the children come down.
 * Santa has been (boot prints, an empty plate, a present to open), carols on a wire, a Christmas cracker pulled along the foot of the page,
 * the pavlova carried across with its sparkler lit, and a present that hops in and unwraps itself.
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
const part = (id: string, x: number, y: number, w: number, h: number, svg: string): Part => ({ id: `xd-${id}`, x, y, w, h, svg });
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
/** a note of music (z: its size; `two`: a pair on a beam) */
const note = (g: G, x: number, y: number, z: number, c: string, two: boolean): void => {
  g.fillStyle = g.strokeStyle = c; g.lineWidth = 2.6 * z; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.ellipse(x, y, 5 * z, 3.8 * z, -0.4, 0, TAU); if (two) g.ellipse(x + 15 * z, y - 3 * z, 5 * z, 3.8 * z, -0.4, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(x + 4.4 * z, y - 1); g.lineTo(x + 4.4 * z, y - 19 * z); if (two) { g.lineTo(x + 19.4 * z, y - 22 * z); g.lineTo(x + 19.4 * z, y - 4 * z); } else g.quadraticCurveTo(x + 13 * z, y - 15 * z, x + 11 * z, y - 9 * z); g.stroke();
};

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
    else { g.globalAlpha = min(1, (1 - u) * 3) * fade; starPath(g, p.x, p.y, p.r, p.rot); g.fill(); g.strokeStyle = 'rgba(120,70,0,.45)'; g.lineWidth = 1.2; g.stroke(); }
  }
  g.globalAlpha = 1;
};
/** a soft shadow on the floor under something at height `up` */
const shade = (g: G, x: number, w: number, up = 0, a = 0.16): void => { const f = 1 / (1 + max(0, up) / 140); g.fillStyle = `rgba(40,30,60,${(a * f).toFixed(3)})`; g.beginPath(); g.ellipse(x, 1, w * (0.6 + 0.4 * f), 5 * f + 1.5, 0, 0, TAU); g.fill(); };

/* ================================================================== *
 * The cast
 * ================================================================== */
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
 * 1. Santa has been
 *    Sooty boot prints come one by one along the foot of the page to a corner, where there is a plate of crumbs, a glass with the milk gone,
 *    what is left of a carrot beside the prints of a kangaroo (they pull the sleigh in this house), a red mitten somebody dropped, and one small gold present.
 *    Touch the present: its lid lifts and stars come out. Touch the plate, the glass, the carrot or the mitten: crumbs hop, the glass rings, the others rock.
 * ================================================================== */
const SB = { N: 14, T0: 500, GAP: 290, STEP: 92, END: 478, PLATE: 4700, GLASS: 5150, CARROT: 5600, PAW: 5980, MITT: 6330, GIFT: 6750, OUT: 12300, MS: 14000, Z: 1.15, XG: 58, XP: 140, XM: 214, XC: 312, XR: 400, XT: 500 } as const;
const BOOT = part('boot', -30, -13, 60, 26, `<g fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="2.600"><rect x="-24" y="-7.500" width="13.500" height="15" rx="6"/><path d="M-6 -8.500 C4 -11.500 17 -10.500 22.500 -3 C25.500 3.500 17 10.500 5 10 L-6 8.500 C-8.500 3 -8.500 -3 -6 -8.500Z"/></g><g fill="#2b2730"><rect x="-24" y="-7.500" width="13.500" height="15" rx="6" opacity=".66"/><path d="M-6 -8.500 C4 -11.500 17 -10.500 22.500 -3 C25.500 3.500 17 10.500 5 10 L-6 8.500 C-8.500 3 -8.500 -3 -6 -8.500Z" opacity=".66"/><circle cx="-27" cy="4" r="1.300" opacity=".4"/><circle cx="26.500" cy="-7" r="1.500" opacity=".4"/><circle cx="-9" cy="11" r="1.200" opacity=".4"/><circle cx="12" cy="-12" r="1.100" opacity=".35"/></g><path d="M1 -8.500 V8.500 M8 -9.500 V9.500 M15 -8.500 V8.500 M-19.500 -5.500 V5.500 M-15 -5.500 V5.500" stroke="#fff" stroke-opacity=".26" stroke-width="2" stroke-linecap="round"/>`);
const PLATE = part('plate', -58, -26, 116, 30, `<ellipse cx="0" cy="-3" rx="51" ry="5.500" fill="#281e3c" opacity=".16"/><ellipse cx="0" cy="-10" rx="52" ry="13" fill="#fdfdfb" stroke="#9fb1c6" stroke-width="1.600"/><ellipse cx="0" cy="-10.300" rx="45.500" ry="10.400" fill="none" stroke="#d7263d" stroke-width="2.200"/><ellipse cx="0" cy="-8.600" rx="33" ry="7" fill="#eef2f6" stroke="#cdd7e2" stroke-width="1.200"/><path d="M-41 -14 C-31 -19.500 -13 -21.500 2 -21.500" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round"/>`);
const GLASS = part('glass', -22, -66, 44, 70, `<ellipse cx="0" cy="-1" rx="17" ry="3.600" fill="#281e3c" opacity=".16"/><path d="M-15 -58 L-11.500 -3 C-11 1 11 1 11.500 -3 L15 -58Z" fill="#eaf5fb" fill-opacity=".6" stroke="#6f9dbd" stroke-width="1.600" stroke-linejoin="round"/><path d="M-14.100 -44 L-12 -11 L12 -11 L14.100 -44Z" fill="#fff" opacity=".5"/><path d="M-14.100 -44 C-6 -41.200 6 -41.200 14.100 -44" stroke="#fff" stroke-width="2.800" fill="none" stroke-linecap="round"/><path d="M-12.100 -12 C-5 -10 5 -10 12.100 -12 L11.500 -3 C11 1 -11 1 -11.500 -3Z" fill="#fff"/><ellipse cx="0" cy="-12" rx="12" ry="2.400" fill="#f7fafc" stroke="#d5e0ea" stroke-width=".9"/><ellipse cx="0" cy="-58" rx="15" ry="3.200" fill="#fff" fill-opacity=".4" stroke="#6f9dbd" stroke-width="1.400"/><path d="M-9.600 -51 L-7.700 -18" stroke="#fff" stroke-width="2.600" stroke-linecap="round" opacity=".9"/><path d="M9.500 -50 L8.300 -30" stroke="#fff" stroke-width="1.400" stroke-linecap="round" opacity=".7"/>`);
const CARROT = part('carrot', -40, -34, 88, 38, `<ellipse cx="3" cy="-1" rx="30" ry="3.500" fill="#281e3c" opacity=".14"/><path d="M22 -11 C30 -22 40 -27 44 -23 C39 -18 32 -13 26 -9Z" fill="#3fae5a" stroke="#1f7a3a" stroke-width="1.200" stroke-linejoin="round"/><path d="M23 -9 C34 -13 43 -11 44 -6 C37 -5 30 -6 25 -7Z" fill="#2f9a4c" stroke="#1f7a3a" stroke-width="1.200" stroke-linejoin="round"/><path d="M21 -12 C23 -24 29 -31 34 -29 C32 -22 29 -16 26 -11Z" fill="#57c26e" stroke="#1f7a3a" stroke-width="1.200" stroke-linejoin="round"/><path d="M-17 -17 C-4 -20 14 -21 22 -18 C27.500 -15 27.500 -5.500 22 -3.500 C12 -1.500 -6 -1.500 -18 -3 C-15 -5 -19.500 -7.500 -16 -10 C-19.500 -12.500 -15 -14.500 -17 -17Z" fill="#f58a1f" stroke="#c4600a" stroke-width="1.500" stroke-linejoin="round"/><path d="M-17 -17 C-15 -14.500 -19.500 -12.500 -16 -10 C-19.500 -7.500 -15 -5 -18 -3 C-11.500 -4 -10.500 -16 -17 -17Z" fill="#ffc98a"/><path d="M-4 -19 C-3 -16 -3 -14 -5 -12 M8 -20 C9 -17 9 -15 7 -13 M16 -4 C15 -6.500 15 -8.500 16 -10.500" stroke="#c4600a" stroke-width="1.300" fill="none" stroke-linecap="round"/><path d="M-8 -16 C2 -17.200 12 -17.200 19 -15.600" stroke="#ffb45a" stroke-width="2.200" fill="none" stroke-linecap="round"/><circle cx="-27" cy="-3" r="2.300" fill="#f58a1f"/><circle cx="-34" cy="-1.600" r="1.500" fill="#f9a24a"/><circle cx="-23.500" cy="-.800" r="1.300" fill="#f58a1f"/>`);
/** where a kangaroo stood: its two long feet, and the line of its tail behind them */
const RPAW = part('rpaw', -66, -17, 104, 30, `<g fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2.400"><path d="M-22 -7.500 C-12 -11.800 14 -11.300 24 -7.800 C14 -4.600 -12 -3.800 -22 -7.500Z"/><path d="M-22 4 C-12 .200 14 -.300 24 4.300 C14 7.400 -12 8.200 -22 4Z"/></g><g fill="#6b4a2c" opacity=".62"><path d="M-22 -7.500 C-12 -11.800 14 -11.300 24 -7.800 C14 -4.600 -12 -3.800 -22 -7.500Z"/><ellipse cx="-7" cy="-13" rx="9" ry="1.900"/><path d="M-22 4 C-12 .200 14 -.300 24 4.300 C14 7.400 -12 8.200 -22 4Z"/><ellipse cx="-7" cy="9.800" rx="9" ry="1.900"/><path d="M27 -8 l6 .300 -6 1.800Z M27 4.400 l6 -.300 -6 -1.800Z"/></g><path d="M-62 -1 C-52 -5 -44 1 -33 -2" stroke="#6b4a2c" stroke-opacity=".42" stroke-width="3.400" fill="none" stroke-linecap="round"/>`);
const PBOX = part('pbox', -34, -44, 68, 50, `<ellipse cx="0" cy="-1" rx="31" ry="4.200" fill="#281e3c" opacity=".18"/><rect x="-25" y="-38" width="50" height="38" rx="3" fill="#f5b81c" stroke="#b07600" stroke-width="1.600"/><rect x="11" y="-38" width="14" height="38" rx="3" fill="#cf8f00" opacity=".5"/><g fill="#ffe791"><circle cx="-17" cy="-27" r="2.100"/><circle cx="-13.500" cy="-9" r="2.100"/><circle cx="16" cy="-22" r="2"/><circle cx="17.500" cy="-7" r="1.600"/><circle cx="-19.500" cy="-17.500" r="1.300"/><circle cx="10" cy="-31" r="1.400"/></g><rect x="-5.500" y="-38" width="11" height="38" fill="#d7263d"/><rect x="2.200" y="-38" width="3.300" height="38" fill="#a8172c" opacity=".6"/><path d="M-21 -33 V-13" stroke="#fff6c8" stroke-width="2.400" stroke-linecap="round" opacity=".85"/>`);
const PLID = part('plid', -34, -36, 68, 40, `<rect x="-29" y="-12" width="58" height="13" rx="3" fill="#ffcb38" stroke="#b07600" stroke-width="1.600"/><rect x="14" y="-12" width="15" height="13" rx="3" fill="#cf8f00" opacity=".45"/><rect x="-5.500" y="-12" width="11" height="13" fill="#d7263d"/><path d="M-25 -8.500 H-10" stroke="#fff6c8" stroke-width="2.200" stroke-linecap="round" opacity=".85"/><path d="M0 -13 C-8 -31 -25 -31 -23 -18.500 C-22 -11 -8 -11 0 -13Z" fill="#e63946" stroke="#a8172c" stroke-width="1.400" stroke-linejoin="round"/><path d="M0 -13 C8 -31 25 -31 23 -18.500 C22 -11 8 -11 0 -13Z" fill="#e63946" stroke="#a8172c" stroke-width="1.400" stroke-linejoin="round"/><path d="M-5 -16 C-10 -21.500 -16 -23.500 -19 -20" stroke="#ff8f99" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M5 -17 C9 -22 14 -24 17.500 -21.500" stroke="#ff8f99" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="0" cy="-14" r="4.800" fill="#d7263d" stroke="#a8172c" stroke-width="1.400"/>`);
const PTAG = part('ptag', -10, -3, 22, 36, `<path d="M0 0 C2.500 5 1.500 8 0 11" stroke="#8a5a2b" stroke-width="1.300" fill="none" stroke-linecap="round"/><path d="M-7.500 14.500 L0 10 L7.500 14.500 V29.500 H-7.500Z" fill="#fff6dc" stroke="#b98a2e" stroke-width="1.300" stroke-linejoin="round"/><circle cx="0" cy="14.500" r="1.400" fill="#b98a2e"/><path d="M0 17.300 l1.400 2.900 3.200 .450 -2.300 2.250 .550 3.200 -2.850 -1.500 -2.850 1.500 .550 -3.200 -2.300 -2.250 3.200 -.450z" fill="#e63946"/>`);
/** a mitten, dropped: its cuff to the left, the thumb up */
const MITT = part('mitt', -28, -32, 56, 36, `<ellipse cx="0" cy="-1" rx="24" ry="3.300" fill="#281e3c" opacity=".14"/><path d="M-4 -19 C-6.500 -27.500 2 -30.500 6 -25.500 C8.500 -22 6.500 -19 4 -18Z" fill="#c21f35" stroke="#8f1426" stroke-width="1.500" stroke-linejoin="round"/><path d="M-12 -20.500 C-2 -24.500 16 -23.500 22 -14.500 C26.500 -7 20 -2 10 -2 L-12 -3Z" fill="#d7263d" stroke="#8f1426" stroke-width="1.500" stroke-linejoin="round"/><path d="M-3 -17.500 C4 -19.500 12 -18.500 17.500 -14" stroke="#ff7482" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M12 -5.500 C16 -5.500 19.500 -7 21 -9.500" stroke="#a8172c" stroke-width="1.400" fill="none" stroke-linecap="round"/><rect x="-23.500" y="-23" width="13.500" height="21.500" rx="6.500" fill="#fff" stroke="#aebccd" stroke-width="1.400"/><path d="M-19.200 -17.500 V-7.500 M-14.800 -17.500 V-7.500" stroke="#dbe4ee" stroke-width="1.700" stroke-linecap="round"/>`);
const BEEN_ALL: readonly Part[] = [BOOT, PLATE, GLASS, CARROT, RPAW, MITT, PBOX, PLID, PTAG];
/** crumbs on the plate (in its own units), and what colour each is */
const CRUMBS: readonly (readonly [number, number, number])[] = [[-24, -10, 2.3], [-11, -6.5, 1.8], [3, -12.5, 2.5], [15, -7.5, 1.8], [27, -11, 2.1], [-33, -8.5, 1.5], [-3, -8, 1.4], [9, -11, 1.3], [-17, -13, 1.4]];
const CRUMB_C = ['#c98d4a', '#e0b070', '#a8702f'];
interface Been { flip: boolean; fx: Fx[]; prev: number; tb: number; tg: number; tp: number; tc: number; tm: number; jit: number[]; n: number }
/** a thing that settles at T and is whisked away at O: how far above the floor, its squash, how big, how much of it is there */
const settle = (t: number, T: number, O: number): [up: number, sq: number, z: number, a: number] => {
  if (t < T || t > O + 330) return [0, 0, 0, 0];
  const u = seg(t, T, T + 230), v = seg(t, O, O + 330);
  return [44 * (1 - u * u) + 30 * hump(v), u < 1 ? -0.1 * (1 - u) : ring(t, T + 230, 0.034, 0.009) * 0.2, 1 - inE(v), seg(t, T, T + 110)];
};
const been = act<Been>({
  id: 'xd-been', kind: 'xmas', days: ['xmas'], modes: ['page'], ms: SB.MS, weight: 1.5, phone: false,
  start: (s) => {
    warm(s, BEEN_ALL);
    const seed = reseed(), r = dice(seed), jit: number[] = []; for (let i = 0; i < SB.N * 2; i++) jit.push(r() - 0.5);
    return { flip: (seed & 1) === 1, fx: [], prev: -1, tb: -1e9, tg: -1e9, tp: -1e9, tc: -1e9, tm: -1e9, jit, n: 0 };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s, st.flip), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, Z = SB.Z; st.prev = t;
    /* ---- the boots: each print comes with a puff of soot and goes again a few seconds after ---- */
    for (let i = 0; i < SB.N; i++) {
      const T = SB.T0 + i * SB.GAP; if (t < T) break; const a = seg(t, T, T + 90) * (1 - io(seg(t, T + 3300, T + 4200))); if (a <= 0) continue;
      const x = W - SB.END - (SB.N - 1 - i) * SB.STEP + st.jit[i] * 12, y = (i % 2 ? -8 : -22) + st.jit[i + SB.N] * 3, z = 1.28 * mix(1.35, 1, outE(seg(t, T, T + 170)));
      if (on(T)) { fx(F, PUFF, x + 4, y - 3, 3, 46, SOOT, { fan: 1.3, life: 0.55, r: 6 }); fx(F, SPARK, x + 8, y - 8, 1, 50, GOLD, { fan: 0.8, life: 0.7, r: 5 }); }
      g.globalAlpha = a; put(s, BOOT, x, y, st.jit[i] * 0.16 + (i % 2 ? 0.05 : -0.05), z, z * (i % 2 ? 0.62 : -0.62));
    }
    g.globalAlpha = 1;

    /* ---- where the kangaroo stood ---- */
    if (t >= SB.PAW) {
      const a = seg(t, SB.PAW, SB.PAW + 100) * (1 - io(seg(t, SB.OUT, SB.OUT + 500))), z = mix(1.5, 1, outE(seg(t, SB.PAW, SB.PAW + 180)));
      if (on(SB.PAW)) fx(F, PUFF, W - SB.XR, -8, 5, 60, SAND, { fan: 1.4, life: 0.6, r: 8 });
      if (a > 0) { g.globalAlpha = a; put(s, RPAW, W - SB.XR, -12, -0.04, Z * z, Z * z); g.globalAlpha = 1; }
    }

    /* ---- the glass, the plate and the carrot ---- */
    /** a wink of light in the air, just before a thing is there */
    const wink = (x: number, T: number, r: number): void => { const fl = hump(seg(t, T - 170, T + 130)); if (fl > 0) { g.fillStyle = '#fff3b8'; g.globalAlpha = fl; twinkle(g, x, -40 * Z, r * fl * Z); g.fillStyle = '#fff'; twinkle(g, x, -40 * Z, r * 0.5 * fl * Z); g.globalAlpha = 1; } };
    const thing = (p: Part, x: number, T: number, O: number, rot: number, f?: () => void): void => {
      wink(x, T, 17); const [up, sq, z, a] = settle(t, T, O); if (a <= 0 || z <= 0) return;
      if (on(T + 230)) fx(F, PUFF, x, -3, 4, 50, SAND, { fan: 1.4, life: 0.45, r: 6 });
      if (on(O + 330)) fx(F, SPARK, x, -24, 5, 150, GOLD, { life: 0.5, r: 7 });
      g.globalAlpha = a; at(g, x, -up, rot, () => { put(s, p); if (f) f(); }, Z * z * (1 + sq), Z * z * (1 - sq)); g.globalAlpha = 1;
    };
    thing(GLASS, W - SB.XM, SB.GLASS, SB.OUT + 350, ring(t, st.tg, 0.034, 0.006) * 0.13 + ring(t, SB.GLASS + 230, 0.03, 0.008) * 0.05);
    thing(PLATE, W - SB.XP, SB.PLATE, SB.OUT + 550, 0, () => {
      for (let i = 0; i < CRUMBS.length; i++) { const [cx, cy, r] = CRUMBS[i], T = st.tp + i * 28, hop = hump(seg(t, T, T + 380)) * (9 + (i % 3) * 5) + hump(seg(t, SB.PLATE + 230 + i * 20, SB.PLATE + 520 + i * 20)) * 5;
        g.fillStyle = CRUMB_C[i % 3]; g.beginPath(); g.ellipse(cx, cy - hop, r * 1.25, r * 0.8, i, 0, TAU); g.fill(); }
    });
    thing(CARROT, W - SB.XC, SB.CARROT, SB.OUT + 150, ring(t, SB.CARROT + 230, 0.026, 0.006) * 0.16 + ring(t, st.tc, 0.03, 0.005) * 0.3);
    thing(MITT, W - SB.XT, SB.MITT, SB.OUT + 250, ring(t, SB.MITT + 230, 0.026, 0.006) * 0.14 + ring(t, st.tm, 0.03, 0.005) * 0.34);
    // the glass rings when it is touched
    if (t - st.tg < 700) { const u = (t - st.tg) / 700; g.strokeStyle = '#7fb6d9'; g.lineWidth = 2; g.lineCap = 'round'; g.globalAlpha = (1 - u) * 0.8; for (const d of [-1, 1]) { g.beginPath(); g.arc(W - SB.XM, -62 * Z, (26 + u * 16) * Z, d < 0 ? PI * 1.08 : PI * 1.72, d < 0 ? PI * 1.28 : PI * 1.92); g.stroke(); } g.globalAlpha = 1; }

    /* ---- the present: gold paper, a red bow, a tag with a star on it ---- */
    const TG = SB.GIFT, OG = SB.OUT + 850, [up, sq0, z, a] = settle(t, TG, OG);
    wink(W - SB.XG, TG, 24);
    if (a > 0 && z > 0) {
      const L = t - st.tb, lift = L < 1000 ? outE(seg(L, 0, 170)) * (1 - inE(seg(L, 600, 900))) : 0, shut = L >= 900 ? ring(t, st.tb + 900, 0.036, 0.01) : 0;
      // nobody has touched it yet: the lid rattles, to say that it can be opened
      const tease = st.tb < 0 ? hump(seg(t, 9300, 9460)) + hump(seg(t, 9520, 9680)) + hump(seg(t, 10900, 11060)) + hump(seg(t, 11120, 11280)) : 0;
      const sq = sq0 + shut * 0.1 - 0.07 * hump(seg(L, 0, 220)), lidUp = 50 * lift + tease * 5 + max(0, -shut) * 3, lidR = -0.42 * lift + shut * 0.06 + tease * 0.05, x = W - SB.XG;
      if (on(TG + 230)) { fx(F, SPARK, x, -40, 9, 190, GOLD, { life: 0.7, r: 8 }); fx(F, PUFF, x, -3, 4, 50, SAND, { fan: 1.4, life: 0.45, r: 6 }); }
      if (on(OG + 330)) fx(F, STAR, x, -30, 7, 300, GOLD, { fan: 1.1, life: 0.7, r: 7 });
      // a warm glow behind it, breathing
      const gl = seg(t, TG + 230, TG + 800) * (1 - seg(t, OG, OG + 300)); if (gl > 0) { g.fillStyle = '#ffe27a'; for (const [w, h, al] of [[64, 54, 0.12], [44, 38, 0.16]] as const) { g.globalAlpha = gl * (al + 0.045 * sin(t / 380)); g.beginPath(); g.ellipse(x, -32 * Z, w * Z, h * Z, 0, 0, TAU); g.fill(); } }
      g.globalAlpha = a;
      at(g, x, -up, 0, () => {
        put(s, PBOX);
        if (lift > 0.02) {
          g.fillStyle = '#7a4d00'; g.beginPath(); g.ellipse(0, -38, 23, 3.6, 0, 0, TAU); g.fill();
          g.globalAlpha = a * 0.42 * lift; g.fillStyle = '#fff1a8'; g.beginPath(); g.moveTo(-21, -38); g.lineTo(21, -38); g.lineTo(46, -38 - 84 * lift); g.lineTo(-46, -38 - 84 * lift); g.closePath(); g.fill();
          g.globalAlpha = a * 0.5 * lift; g.beginPath(); g.moveTo(-12, -38); g.lineTo(12, -38); g.lineTo(22, -38 - 96 * lift); g.lineTo(-22, -38 - 96 * lift); g.closePath(); g.fill(); g.globalAlpha = a;
        }
        at(g, -lift * 16, -38 - lidUp, lidR, () => { put(s, PLID); put(s, PTAG, -27, -5, sin(t / 620) * 0.1 + ring(t, st.tb, 0.016, 0.0035) * 0.9 + ring(t, TG + 230, 0.016, 0.004) * 0.6 + 0.12); });
      }, Z * z * (1 + sq), Z * z * (1 - sq));
      // it sparkles, so that it is found
      if (t > TG + 300 && t < OG) for (let j = 0; j < 4; j++) { const q = (t / 1500 + j * 0.27) % 1, r = hump(q) * (j % 2 ? 7 : 10); g.globalAlpha = a * hump(q); g.fillStyle = j % 2 ? '#fff' : '#ffd23f'; twinkle(g, x + [-44, 40, -34, 34][j] * Z, [-74, -58, -20, -92][j] * Z, r * Z); }
      g.globalAlpha = 1;
    }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [fx0, fy] = toFloor(s, x, y, st.flip), W = s.w / s.k, Z = SB.Z;
    if (t > SB.GIFT + 230 && t < SB.OUT + 850 && near(fx0, fy, W - SB.XG, -34 * Z, 66) && t - st.tb > 500) {
      st.tb = t; s.sound('pop'); const X = W - SB.XG, Y = -44 * Z, n = st.n++ % 3;
      // stars every time, and something more that changes: coloured stars, then paper, then a cloud of twinkles
      fx(st.fx, STAR, X, Y, n === 2 ? 8 : 14, 620, GOLD, { fan: 0.75, life: 1.1, r: 9 });
      if (n === 0) fx(st.fx, STAR, X, Y, 5, 520, PAPER, { fan: 0.6, life: 1, r: 7 }); else if (n === 1) fx(st.fx, CONF, X, Y, 20, 560, PAPER, { fan: 0.8, life: 1.4, r: 6 }); else fx(st.fx, SPARK, X, Y - 10, 16, 520, ['#ffffff', '#bfe3f7', '#ffdf6b'], { fan: 0.9, life: 1.2, r: 9 });
      fx(st.fx, SPARK, X, Y - 10, 12, 330, GOLD, { fan: 1.2, life: 0.9, r: 8 }); return true;
    }
    if (t > SB.GLASS + 230 && t < SB.OUT + 350 && near(fx0, fy, W - SB.XM, -32 * Z, 42)) { st.tg = t; fx(st.fx, SPARK, W - SB.XM, -66 * Z, 4, 120, ['#ffffff', '#bfe3f7'], { life: 0.5, r: 6 }); return true; }
    if (t > SB.PLATE + 230 && t < SB.OUT + 550 && near(fx0, fy, W - SB.XP, -12 * Z, 52)) { st.tp = t; return true; }
    if (t > SB.MITT + 230 && t < SB.OUT + 250 && near(fx0, fy, W - SB.XT, -14 * Z, 40)) { st.tm = t; return true; }
    if (t > SB.CARROT + 230 && t < SB.OUT + 150 && near(fx0, fy, W - SB.XC, -12 * Z, 46)) { st.tc = t; fx(st.fx, PUFF, W - SB.XC - 30, -6, 4, 70, ['#f58a1f', '#f9a24a'], { dir: PI, fan: 1, life: 0.45, r: 3.5 }); return true; }
    return false;
  },
});

/* ================================================================== *
 * 2. Carols on the wire
 *    A spare length of the lights sags into the gap in the header, and five magpies land on it one by one and sing, swaying together.
 *    One of them comes in half a beat late; the rest stop and look at it; it shrinks; one counts them in again, and this time it is right.
 *    Touch a bird: it flaps and sings a bigger note. Touch the wire: it twangs, and they all go up and down on it.
 * ================================================================== */
const CA = { Z: 0.8, B1: 3900, BEAT: 600, STARE: 6300, ALONE: 7450, B2: 9200, BEAT2: 560, FIN: 12560, OFF: 13700, MS: 16000, ODD: 3, Y0: -8 } as const;
/** the order they land in: the one that cannot keep time is last */
const CA_RANK = [1, 3, 0, 4, 2] as const;
const caIn = (i: number): number => 350 + CA_RANK[i] * 520, caLand = (i: number): number => caIn(i) + 850, caOff = (i: number): number => CA.OFF + CA_RANK[i] * 170 + (i === CA.ODD ? 260 : 0);
/** when each of the others stops and looks: the ones beside it first */
const caStop = (i: number): number => (i === CA.ODD ? CA.ALONE : CA.STARE + [3, 2, 1, 0, 0][i] * 230);
const caU = (i: number): number => 0.18 + i * 0.16;
const NOTE_C = ['#e63946', '#1f9d57', '#3a86ff', '#e08a00', '#b04dff'], BULB_C = ['#e63946', '#ffd23f', '#1f9d57', '#3a86ff', '#ff7ac0', '#ffffff'];
interface Nt { x: number; y: number; vx: number; vy: number; a: number; life: number; z: number; c: string; two: boolean; sour: boolean }
interface Car { notes: Nt[]; fx: Fx[]; prev: number; tap: number[]; tw: number }
/** how far the wire sags: it drops in, each bird that lands weighs it down a little more, and it springs up as they go */
const caSag = (t: number, tap: readonly number[], tw: number): number => {
  let sg = 50 * boing(t, 0, 0.016, 0.006) + ring(t, tw, 0.026, 0.0045) * 9;
  for (let i = 0; i < 5; i++) sg += 5 * boing(t, caLand(i) - 40, 0.024, 0.007) - 5 * boing(t, caOff(i) + 130, 0.024, 0.007) + ring(t, tap[i], 0.03, 0.007) * 3;
  return sg * (1 - io(seg(t, CA.MS - 850, CA.MS - 150)));
};
const caY = (u: number, sag: number): number => CA.Y0 + sag * (1 - abs(2 * u - 1) ** 4);
/** where a bird is: x, y, how much on the wing, which way it faces; x is NaN when it is not there */
const caBird = (i: number, t: number, X0: number, X1: number, sag: number): [number, number, number, number] => {
  const u = caU(i), px = mix(X0, X1, u), wy = caY(u, sag), tin = caIn(i), land = caLand(i), off = caOff(i), turn = (T: number): number => io(seg(t, T, T + 170));
  let face = i === 4 ? mix(-1, 1, turn(off - 60)) : mix(-1, 1, turn(land - 90)); if (i === CA.ODD) face += -2 * turn(CA.ALONE + 150) + 2 * turn(CA.ALONE + 520);
  if (abs(face) < 0.06) face = face < 0 ? -0.06 : 0.06;
  if (t < tin || t > off + 900) return [NaN, 0, 0, face];
  if (t < land) { const v = seg(t, tin, land); return [px + 330 * (1 - outE(v)), mix(-96, wy, io(v)) - 13 * hump(seg(v, 0.5, 1)), 1 - io(seg(v, 0.85, 1)), face]; }
  if (t < off) return [px, wy, 0, face];
  const v = (t - off) / 900, w = seg(v, 0.12, 1); return [px + 360 * inE(w), mix(wy, -110, io(w)) + 5 * hump(seg(v, 0, 0.12)), io(seg(v, 0.08, 0.22)), face];
};
const carols = act<Car>({
  id: 'xd-carols', kind: 'xmas', days: ['xmas'], modes: ['page'], ms: CA.MS, phone: false,
  start: (s) => { warm(s, MAG_ALL); reseed(); return { notes: [], fx: [], prev: -1, tap: [-1e9, -1e9, -1e9, -1e9, -1e9], tw: -1e9 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), k = s.k, W = s.w / k, was = st.prev, on = (T: number): boolean => was < T && t >= T, X0 = W * 0.557, X1 = W * 0.87, Z = CA.Z, N = st.notes; st.prev = t;
    g.scale(k, k);
    const sag = caSag(t, st.tap, st.tw), twang = t - st.tw < 520 ? hump((t - st.tw) / 520) : 0, song1 = t >= CA.B1 && t < CA.ALONE, song2 = t >= CA.B2 && t < CA.FIN, fin = hold(t, CA.FIN, CA.FIN + 170, CA.FIN + 950, CA.FIN + 1150);
    const q2 = (t - CA.B2) / CA.BEAT2, beat = song2 ? exp(-(q2 - floor(q2)) * 3.2) : song1 ? exp(-(((t - CA.B1) / CA.BEAT) % 1) * 3.2) : fin;

    /* ---- the wire and its bulbs, which glow in time ---- */
    if (sag > 1) {
      g.strokeStyle = '#14532d'; g.lineWidth = 2.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); for (let j = 0; j <= 28; j++) { const u = j / 28; g.lineTo(mix(X0, X1, u), caY(u, sag)); } g.stroke();
      for (let j = 0; j < 6; j++) { const u = 0.1 + j * 0.16, x = mix(X0, X1, u), y = caY(u, sag), glow = 0.45 + 0.55 * (song1 || song2 || fin ? beat * (song2 || fin ? 1 : j % 2 ? 0.5 : 1) : 0.5 + 0.5 * sin(t / 420 + j * 2.1)), c = BULB_C[j];
        g.fillStyle = c; g.globalAlpha = 0.26 * glow; g.beginPath(); g.arc(x, y + 7, 11, 0, TAU); g.fill(); g.globalAlpha = 0.55 + 0.45 * glow; g.beginPath(); g.ellipse(x, y + 7, 4.4, 6.6, 0, 0, TAU); g.fill();
        if (c === '#ffffff') { g.strokeStyle = 'rgba(38,98,170,.55)'; g.lineWidth = 1; g.stroke(); } g.globalAlpha = 1; g.fillStyle = '#14532d'; g.fillRect(x - 2.4, y - 1, 4.8, 3.6); }
    }

    /* ---- the choir ---- */
    for (let i = 0; i < 5; i++) {
      const [x, y, fly, face] = caBird(i, t, X0, X1, sag); if (isNaN(x)) continue;
      const odd = i === CA.ODD, land = caLand(i), off = caOff(i), perched = t >= land && t < off, o: MagO = { fly, flap: t / 42 + i };
      let tilt = 0, head = 0, open = 0, bob = 0, sq = perched ? ring(t, land, 0.03, 0.008) * 0.16 : 0, hop = 0, brow = 0;
      if (perched) {
        tilt = sin(t / 900 + i * 1.7) * 0.02;
        // the first go: one of them is half a beat behind, and sways the other way
        const q1 = (t - CA.B1) / CA.BEAT - (odd ? 0.5 : 0), stop = caStop(i), in1 = q1 >= 0 && t < stop, q = in1 ? q1 : song2 ? q2 : -1;
        if (in1 || song2) {
          const ph = q - floor(q), w = song2 ? 0.15 : 0.11; open = ph < 0.62 ? sin((ph / 0.62) * PI) ** 0.7 : 0; tilt = sin(q * PI) * w * (face < 0 ? -1 : 1); head = -0.3 * open; bob = 3.5 * open;
          const was1 = (was - (in1 ? CA.B1 : CA.B2)) / (in1 ? CA.BEAT : CA.BEAT2) - (in1 && odd ? 0.5 : 0);
          if (floor(q) > floor(was1) || (was1 < 0 && q >= 0)) { const sour = in1 && odd, big = sour && t > CA.STARE + 500;
            N.push({ x: x + face * Z * 50, y: y - Z * 46, vx: face * (sour ? 18 : 30), vy: sour ? 4 : -15, a: 0, life: sour ? 1.5 : 1.3, z: big ? 1.15 : 0.8, c: sour ? '#7d8aa0' : NOTE_C[(floor(q) + i * 2) % 5], two: (floor(q) + i) % 3 === 0, sour }); }
        }
        // the others stop and look along the wire at it
        if (!odd) { const st1 = hold(t, stop, stop + 220, 8050, 8400); tilt += 0.2 * st1; head += 0.16 * st1 - 0.1 * hump(seg(t, stop, stop + 260)); brow = st1; }
        else { // it carries on alone, looks one way and the other, and wishes it were smaller
          const small = hold(t, CA.ALONE + 780, CA.ALONE + 1000, CA.B2 - 500, CA.B2 - 150); sq += small * 0.13; head += small * 0.4; tilt -= small * 0.06; brow = -hold(t, CA.ALONE + 150, CA.ALONE + 300, CA.B2 - 300, CA.B2);
          if (on(CA.ALONE + 820)) fx(st.fx, DROP, x + face * 4, y - Z * 66, 2, 90, ['#8fd3ff'], { dir: -PI / 2 - face * 0.7, fan: 0.4, life: 0.6, r: 3.2 });
          if (t >= CA.ALONE && t < CA.ALONE + 150) open = 0.6 * (1 - seg(t, CA.ALONE + 60, CA.ALONE + 150));
        }
        // one of them nods the time: two for nothing
        if (i === 2) { const nod = hump(seg(t, CA.B2 - 880, CA.B2 - 620)) + hump(seg(t, CA.B2 - 440, CA.B2 - 180)); head += nod * 0.34; bob -= nod * 2; }
        // the last note, held
        if (fin) { open = max(open, fin * (0.86 + 0.14 * sin(t / 38))); tilt -= 0.2 * fin; head -= 0.22 * fin; hop = fin * (0.7 + 0.3 * sin(t / 60 + i)); if (on(CA.FIN + 40 + i * 50)) N.push({ x: x + face * Z * 50, y: y - Z * 50, vx: face * 36, vy: -20, a: 0, life: 1.5, z: 1.25, c: NOTE_C[i], two: i % 2 === 0, sour: false }); }
        // a touch: up it hops, flapping, with a note twice the size
        const T = st.tap[i]; if (t - T < 680) { const u = (t - T) / 680, h = hump(u); bob += 7 * h; o.fly = min(1, h * 1.5); o.flap = t / 34; open = max(open, h); head -= 0.2 * h; sq += u > 0.92 ? 0.1 : 0; }
        // the wire has been twanged: wings out for balance
        if (twang) { hop = max(hop, twang); tilt += sin((t - st.tw) / 60 + i) * 0.1 * twang; bob += 3 * twang; }
        // getting ready to go
        const crouch = hump(seg(t, off - 260, off)); sq += crouch * 0.12;
      }
      o.tilt = tilt; o.head = head; o.open = open; o.hop = hop; o.brow = brow;
      at(g, x, y - bob * Z, 0, () => magpie(s, o), Z * face * (1 + sq), Z * (1 - sq));
    }
    if (on(CA.FIN)) for (let j = 0; j < 5; j++) fx(st.fx, SPARK, mix(X0, X1, caU(j)), caY(caU(j), sag) - 56, 2, 110, GOLD, { life: 0.8, r: 6 });

    /* ---- what they sing ---- */
    for (let j = N.length - 1; j >= 0; j--) {
      const n = N[j]; n.a += dt; if (n.a >= n.life) { N[j] = N[N.length - 1]; N.pop(); continue; }
      const u = n.a / n.life; n.x += (n.vx + sin(n.a * 6 + n.y) * 9) * dt; n.y += n.vy * dt; if (n.sour) n.vy += 46 * dt; else n.vy *= exp(-0.5 * dt);
      g.globalAlpha = min(1, u * 7) * (1 - inE(u)); const z = n.z * (0.45 + 0.55 * over(min(1, u * 4)));
      if (n.sour) at(g, n.x, n.y, sin(n.a * 8) * 0.5 + 0.4, () => note(g, 0, 0, z, n.c, n.two)); else note(g, n.x, n.y, z, n.c, n.two);
    }
    g.globalAlpha = 1; drawFx(g, st.fx, dt);
  },
  tap(s, x, y, t, st) {
    const k = s.k, W = s.w / k, sag = caSag(t, st.tap, st.tw);
    for (let i = 0; i < 5; i++) {
      const [bx, by] = caBird(i, t, W * 0.557, W * 0.87, sag); if (isNaN(bx) || t < caLand(i) || t >= caOff(i) - 200 || t - st.tap[i] < 500) continue;
      if (near(x / k, y / k, bx, by - 24, 42)) { st.tap[i] = t; s.sound('found'); st.notes.push({ x: bx + (i === 4 ? -1 : 1) * CA.Z * 50, y: by - CA.Z * 44, vx: (i === 4 ? -1 : 1) * 34, vy: -12, a: 0, life: 1.6, z: 1.6, c: '#ffb300', two: true, sour: false }); return true; }
    }
    // not a bird: the wire itself, anywhere along it
    const u = (x / k - W * 0.557) / (W * 0.313);
    if (sag > 20 && t < CA.OFF && t - st.tw > 500 && u > 0.03 && u < 0.97 && abs(y / k - caY(u, sag)) < 30) { st.tw = t; return true; }
    return false;
  },
});

/* ---------------- a kangaroo on two feet, about 190 tall, in the red collar and bell of the sleigh's team ---------------- */
const RE = '#7d4a26';
const R_TAIL = part('rtail', -100, -18, 116, 66, `<path d="M2 -12 C-18 -4 -36 14 -72 17 C-94 20 -94 34 -74 36 C-42 40 -4 34 10 12Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/>`);
const R_TH = part('rth', -24, -22, 48, 68, `<path d="M-17 -8 C-20 14 -8 34 3 39 C14 42 21 31 19 14 C18 -5 8 -17 -4 -17 C-10 -17 -16 -14 -17 -8Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/><path d="M-12 -6 C-14 10 -7 24 2 31" stroke="#c98d59" stroke-width="4" fill="none" stroke-linecap="round"/>`);
const R_SH = part('rsh', -16, -12, 62, 50, `<path d="M-8 -4 L-9 21 C-9 28 -5 31 2 31 L34 31 C42 31 42 22 33 21 L9 17 L8 -4 C6 -9 -6 -9 -8 -4Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M26 22 L28 30 M33 22 L35 30" stroke="${RE}" stroke-width="2"/>`);
const R_BODY = part('rbody', -44, -100, 88, 126, `<path d="M-30 4 C-37 -30 -20 -70 -4 -86 C6 -94 20 -90 22 -74 C26 -46 36 -20 29 4 C18 21 -20 21 -30 4Z" fill="#c07d49" stroke="${RE}" stroke-width="1.600"/><path d="M4 -20 C20 -20 29 -10 27 3 C20 16 4 16 0 6 C-2 -4 -2 -18 4 -20Z" fill="#efd3ad"/><path d="M-9 -76 C0 -68 13 -67 24 -71" stroke="#d7263d" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-8 -78 C0 -71 12 -70 23 -73.500" stroke="#ff7a85" stroke-width="1.600" fill="none" stroke-linecap="round"/><circle cx="12" cy="-62" r="6" fill="#ffd23f" stroke="#b98200" stroke-width="1.400"/><path d="M7.500 -61 H16.500 M12 -61 V-57" stroke="#b98200" stroke-width="1.400" stroke-linecap="round"/><circle cx="10" cy="-64.500" r="1.500" fill="#fff8d0"/>`);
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

/* ---------------- a quokka, about 105 tall, half turned to us ---------------- */
const QE = '#5f3b1f';
const Q_TAIL = part('qtail', -58, -26, 48, 30, `<path d="M-16 -18 C-34 -16 -51 -9 -54 -3 C-43 2 -28 0 -14 -6Z" fill="#8a5a36" stroke="${QE}" stroke-width="1.600" stroke-linejoin="round"/>`);
const Q_FOOT = part('qfoot', -14, -12, 36, 15, `<ellipse cx="4" cy="-5" rx="15" ry="5.500" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/>`);
const Q_BODY = part('qbody', -36, -64, 72, 70, `<path d="M-25 -2 C-33 -22 -27 -50 -2 -58 C24 -52 32 -24 26 -2 C14 5 -14 5 -25 -2Z" fill="#a9743f" stroke="${QE}" stroke-width="1.600"/><path d="M1 -46 C17 -42 23 -22 19 -6 C9 0 -7 0 -13 -6 C-17 -24 -11 -42 1 -46Z" fill="#e3c298"/>`);
const Q_HEAD = part('qhead', -38, -60, 80, 66, `<ellipse cx="2" cy="-26" rx="31" ry="27" fill="#a9743f" stroke="${QE}" stroke-width="1.600"/><ellipse cx="9" cy="-15" rx="21" ry="14.500" fill="#dbb587"/><ellipse cx="17" cy="-22" rx="6.500" ry="4.600" fill="#2b1a10"/><ellipse cx="15.500" cy="-23.500" rx="2" ry="1.200" fill="#fff" opacity=".8"/><circle cx="-10" cy="-13" r="5.500" fill="#ff8f7a" opacity=".55"/><circle cx="31" cy="-14" r="4.500" fill="#ff8f7a" opacity=".55"/>`);
const Q_EAR = part('qear', -14, -14, 28, 28, `<circle r="11.500" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/><circle cx="1" cy="1" r="6.500" fill="#e9b7a0"/>`);
const Q_ARM = part('qarm', -9, -8, 18, 42, `<path d="M-6 -2 C-7 10 -6 18 -4 23 C0 30 6 29 6.500 23 L7 -1 C5 -7 -5 -7 -6 -2Z" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/><circle cx="1" cy="25" r="6" fill="#a9743f" stroke="${QE}" stroke-width="1.400"/>`);
interface QkO { ph?: number; step?: number; lean?: number; head?: number; open?: number; happy?: boolean; mouth?: number; look?: number; armN: number; armF: number; hatUp?: number; hatR?: number; ear?: number; near?: () => void; far?: () => void; tail?: number; top?: () => void }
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

/* ---------------- paper crowns, as they come out of a cracker ---------------- */
const crownOf = (id: string, c: string, d: string): Part => part(`crown${id}`, -27, -26, 54, 34, `<path d="M-22 2 L-23 -17 L-15 -7 L-8 -21 L0 -8 L8 -21 L15 -7 L23 -17 L22 2 C8 6 -8 6 -22 2Z" fill="${c}" stroke="${d}" stroke-width="1.400" stroke-linejoin="round"/><path d="M-21 -3 C-8 1 8 1 21 -3" stroke="#fff" stroke-opacity=".6" stroke-width="2.400" fill="none" stroke-linecap="round"/><path d="M-19 -9 L-15 -4 M-8 -15 L-5 -9 M8 -15 L5 -9 M19 -9 L15 -4" stroke="${d}" stroke-opacity=".45" stroke-width="1.400" stroke-linecap="round"/>`);
const CROWNS: readonly Part[] = [crownOf('p', '#ff5d8f', '#c22b5f'), crownOf('g', '#34c06f', '#18874a'), crownOf('y', '#ffd23f', '#c98a00'), crownOf('b', '#4aa3ff', '#1f6fcc'), crownOf('v', '#b06bff', '#7a35d1')];

/* ================================================================== *
 * 3. The cracker
 *    A quokka hauls a Christmas cracker in from the side, backwards, with one of the sleigh's kangaroos on the other end of it.
 *    One last heave and it snaps: the quokka goes over on its back, a paper crown flutters down onto its head, a spinning top and the slip with the joke on it fly out.
 *    Touch it before it snaps and it snaps now. Touch either of them after: another pop, and another crown comes down on that one. Touch the top: it jumps.
 * ================================================================== */
const CK = { QS: 1.05, RS: 0.9, CS: 1.3, TS: 4700, LAND: 2300, GO: 4400, MS: 12600 } as const;
/** half a cracker: the split is at 0, 0, the hand holds it at the pinch (-40, 0), and the frill is beyond */
const CRK_H = part('crk', -68, -17, 74, 34, `<path d="M-40 -5 L-63 -14.500 L-59 -7 L-65 0 L-59 7 L-63 14.500 L-40 5Z" fill="#e63946" stroke="#a8172c" stroke-width="1.400" stroke-linejoin="round"/><path d="M-55 -5 L-44 -2 M-55 5 L-44 2" stroke="#ffd23f" stroke-width="1.600" stroke-linecap="round"/><path d="M-40 -5 C-37 -13 -33 -13 -30 -13 L0 -13 L-3.500 -6.500 L2 0 L-3.500 6.500 L0 13 L-30 13 C-33 13 -37 13 -40 5Z" fill="#1f9d57" stroke="#14703c" stroke-width="1.400" stroke-linejoin="round"/><path d="M-27 -13 V13" stroke="#ffd23f" stroke-width="5.500"/><path d="M-40 -5.500 V5.500" stroke="#ffd23f" stroke-width="3.400" stroke-linecap="round"/><path d="M-20 -8.500 H-7" stroke="#fff" stroke-opacity=".55" stroke-width="2.400" stroke-linecap="round"/><circle cx="-13" cy="2.500" r="3.200" fill="#ffd23f"/>`);
const TOP = part('top', -16, -36, 32, 40, `<path d="M0 0 L-12.500 -16 C-12.500 -25 12.500 -25 12.500 -16Z" fill="#3a86ff" stroke="#1f5fc4" stroke-width="1.400" stroke-linejoin="round"/><path d="M-9.500 -12 C-4 -9.500 4 -9.500 9.500 -12" stroke="#ffd23f" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-19.500" rx="12.500" ry="4.200" fill="#7db8ff" stroke="#1f5fc4" stroke-width="1.200"/><path d="M-7 -20 C-3 -22 3 -22 7 -20" stroke="#fff" stroke-opacity=".7" stroke-width="1.600" fill="none" stroke-linecap="round"/><rect x="-2.200" y="-31" width="4.400" height="11" rx="2" fill="#e63946" stroke="#a8172c" stroke-width="1"/><circle cx="0" cy="-31" r="3.400" fill="#e63946" stroke="#a8172c" stroke-width="1"/>`);
const SLIP = part('slip', -19, -9, 38, 18, `<rect x="-17" y="-7" width="34" height="14" rx="1.500" fill="#fffbe8" stroke="#bfae7c" stroke-width="1.100"/><path d="M-13 -2 q2 -2.400 4 0 t4 0 t4 0 t4 0" stroke="#8a8fa0" stroke-width="1.300" fill="none" stroke-linecap="round"/><path d="M-13 3 q2 -2.400 4 0 t4 0 t4 0" stroke="#8a8fa0" stroke-width="1.300" fill="none" stroke-linecap="round"/><path d="M11.500 -2.600 l1.100 2.300 2.500 .350 -1.800 1.750 .450 2.500 -2.250 -1.200 -2.250 1.200 .450 -2.500 -1.800 -1.750 2.500 -.350z" fill="#e63946"/>`);
/** a crown on its way down to a head: whose (0 the quokka, 1 the kangaroo), from when, for how long, how many are under it, which colour, and where it starts */
interface Crn { who: 0 | 1; t0: number; ms: number; n: number; c: number; sx: number; sy: number; rise: boolean }
interface Ckr { flip: boolean; fx: Fx[]; prev: number; ts: number; crowns: Crn[]; px: number; qph: number; got: boolean; tq: number; tr: number; qX: number; qY: number; rX: number; rY: number; cX: number; cY: number; c0: number; r0: number; tk: number; kX: number; kY: number }
const cracker = act<Ckr>({
  id: 'xd-cracker', kind: 'xmas', days: ['xmas'], modes: ['page'], ms: CK.MS, weight: 1.2, phone: false,
  start: (s) => {
    warm(s, [...ROO_ALL, ...QUOK_ALL, ...CROWNS, CRK_H, TOP, SLIP]);
    const seed = reseed();
    return { flip: (seed & 1) === 1, fx: [], prev: -1, ts: CK.TS, crowns: [], px: NaN, qph: 0, got: false, tq: -1e9, tr: -1e9, qX: NaN, qY: 0, rX: NaN, rY: 0, cX: NaN, cY: 0, c0: (seed >> 1) % 5, r0: NaN, tk: -1e9, kX: NaN, kY: 0 };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s, st.flip), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { QS, RS, CS } = CK; st.prev = t;
    const TS = st.ts, tt = min(t, TS), tau = t - TS, snapped = tau >= 0;

    /* ---- the haul: four pulls, the kangaroo hopping after each, and one last heave ---- */
    let qp = 0, rp = 0, rair = 0;
    for (let j = 0; j < 4; j++) { const a = 450 + j * 780; qp += io(seg(tt, a, a + 430)); const v = seg(tt, a + 250, a + 650); rp += io(v); if (v > 0 && v < 1) rair = v; }
    const heave = io(seg(tt, 3650, 4450)), taut = cl(qp - rp), stretch = 1 + 0.2 * taut + 0.24 * heave + (heave > 0 && !snapped ? sin(t / 24) * 0.014 * heave : 0);

    /* ---- the quokka ---- */
    let qx = W + 110 - 152 * qp - 30 * heave, qy = 0, qsq = 0;
    const Q: QkO = { armN: -1.9 - 0.3 * heave, armF: -1.75 - 0.3 * heave, lean: -0.08 - 0.2 * taut - 0.3 * heave, head: 0.1 * taut + 0.14 * heave, mouth: 0.05, look: 0.7, ear: 0 };
    if (heave > 0.4) Q.open = 0.16;
    let scrabble = heave * (snapped ? 0 : 1);
    if (snapped) {
      const fall = hold(tau, 0, 230, 950, 1450), up = hold(tau, 1350, 1650, CK.LAND, CK.LAND + 250), joy = hold(tau, CK.LAND + 200, CK.LAND + 450, CK.GO - 250, CK.GO), go = max(0, tau - CK.GO) / 1000;
      qx += -96 * outE(seg(tau, 0, 520)) + 370 * (go < 0.5 ? go * go : go - 0.25); qy = -22 * hump(seg(tau, 0, 330));
      Q.lean = mix(Q.lean ?? 0, 0, seg(tau, 0, 160)) - 1.12 * fall + ring(t, TS + 1450, 0.02, 0.006) * 0.08; scrabble = fall * 0.9;
      Q.armN = mix(mix(-1.3, -0.7, io(seg(tau, 1250, 1650))), -1.05 + sin(t / 95) * 0.22, joy); Q.armF = mix(mix(-2.4, 0.3, io(seg(tau, 1250, 1650))), -2.7 - sin(t / 95) * 0.3, joy);
      Q.head = -0.2 * fall - 0.34 * up; Q.open = fall > 0.3 ? 0.14 : up > 0.4 ? 1.25 : undefined; Q.mouth = fall > 0.3 ? 0.7 : up > 0.3 ? 0.45 : joy > 0.3 ? 1 : 0.2; Q.happy = joy > 0.5 && tau < CK.GO; Q.look = up > 0.3 ? 0.2 : 0.7; Q.ear = fall;
      const [, jy, ja, js] = travel(t, [[TS + CK.LAND + 380, 2, 640, 0, 0, 50]], 0), [, ty, , tsq] = travel(t, [[st.tq, 1, 420, 0, 0, 34]], 0); qy += jy + ty; qsq = js + tsq; if (ja > 0) Q.ear = -0.5;
      Q.hatUp = max(0, ring(t, TS + CK.LAND, 0.03, 0.007)) * 7 + (ja > 0 ? 5 * sin(ja * PI) : 0); Q.hatR = 0.14 + ring(t, TS + CK.LAND, 0.02, 0.005) * 0.2;
      if (go > 0) { Q.lean = 0.1 * min(1, go * 2); Q.mouth = 0.8; Q.happy = false; }
    }
    if (isNaN(st.px)) st.px = qx; const qv = abs(qx - st.px) / dt; st.qph += abs(qx - st.px) / 9 + scrabble * dt * 17; st.px = qx; Q.ph = st.qph; Q.step = max(cl(qv / 110), scrabble);
    const [qhx, qhy] = quokHand(Q), H1x = qx + QS * qhx, H1y = qy + QS * qhy;

    /* ---- the kangaroo: bent down to the quokka's height, hopping after it, then braced ---- */
    const R: RooO = { armN: [mix(-0.62, -0.98, heave), mix(-0.3, -0.12, heave)], armF: [mix(-0.5, -0.85, heave), mix(-0.3, -0.15, heave)], body: 0.44 - 0.1 * taut - 0.36 * heave, head: -0.3 + 0.12 * heave, mouth: 0 };
    let ry = -22 * hump(rair) * (snapped ? 0 : 1), rair2 = snapped ? 0 : rair, rsq = 0, crouch = 0.22 + 0.34 * heave, rface = -1, rdx = 0;
    if (heave > 0.4) R.open = 0.16;
    if (snapped) {
      const flail = 1 - io(seg(tau, 500, 950)), watch = hold(tau, 950, 1250, CK.LAND, CK.LAND + 250), laugh = hold(tau, CK.LAND + 150, CK.LAND + 400, CK.GO - 200, CK.GO);
      const [hx, hy, ha, hs] = travel(t, [[TS, 2, 390, 0, 128, 36], [TS + CK.GO + 150, 3, 520, 128, 700, 48]], 0), [, ty, ta, tsq] = travel(t, [[st.tr, 1, 460, 0, 0, 44]], 0);
      rdx = hx; ry = hy + (ha ? 0 : ty); rair2 = ha || ta; rsq = hs + (ha ? 0 : tsq); crouch = 0.12 * laugh * (0.5 + 0.5 * sin(t / 85));
      R.body = mix(mix(R.body ?? 0, -0.3, outE(seg(tau, 0, 170))), 0, io(seg(tau, 450, 1000))) + laugh * sin(t / 85) * 0.035;
      R.armN = [mix(0.25, -2.3 + sin(tau / 52) * 0.5, flail) - laugh * 0.25 * (0.5 + 0.5 * sin(t / 85)), mix(-0.95, -0.4, flail)]; R.armF = [mix(-0.1, -2 + cos(tau / 52) * 0.5, flail), mix(-0.7, -0.4, flail)];
      R.head = -0.12 * flail - 0.36 * watch - 0.1 * laugh; R.open = flail > 0.5 ? 1.25 : undefined; R.mouth = flail > 0.5 ? 0.6 : laugh > 0.3 ? 1 : 0.25; R.happy = laugh > 0.5; rface = -1 + 2 * io(seg(tau, CK.GO, CK.GO + 170));
    }
    const legs = rooLegs(rair2, crouch + max(0, rsq) * 1.5); R.lg = legs.lg; R.drop = legs.drop; R.tail = legs.tail; R.ear = legs.ear + (snapped ? 0.5 * (1 - io(seg(tau, 0, 900))) : -0.2 * heave);
    const [rhx, rhy] = rooHand(R), H2y = ry + RS * rhy, D = 80 * CS * stretch, dyh = H2y - H1y, dxh = Math.sqrt(max(400, D * D - dyh * dyh));
    // before the snap the kangaroo is wherever the cracker lets it be; after it, wherever that left it
    if (!snapped || isNaN(st.r0)) st.r0 = H1x + dxh + RS * rhx; const rx = st.r0 + rdx, H2x = rx + rface * RS * rhx;
    st.qX = qx; st.qY = qy; st.rX = rx; st.rY = ry;

    shade(g, qx, 34, -qy); shade(g, rx + rface * 6, 52, -ry);
    const crownsOf = (who: 0 | 1): void => { for (const c of st.crowns) if (c.who === who && t >= c.t0 + c.ms) at(g, 0, -10 * c.n - max(0, ring(t, c.t0 + c.ms, 0.03, 0.008)) * 5, (c.n % 2 ? -0.16 : 0.1) + ring(t, c.t0 + c.ms, 0.022, 0.006) * 0.16, () => put(s, CROWNS[c.c]), who ? 0.82 : 1); };
    const half = (r: number): void => at(g, 0, 0, r, () => put(s, CRK_H, 40 * CS, 0, 0, CS));
    if (snapped) { R.near = () => half(0.1); Q.near = () => half(1); } R.top = () => crownsOf(1); Q.top = () => crownsOf(0);
    at(g, rx, ry, 0, () => kanga(s, t, R), RS * rface * (1 + rsq), RS * (1 - rsq));
    at(g, qx, qy, 0, () => quok(s, t, Q), QS * (1 + qsq), QS * (1 - qsq));

    /* ---- the cracker, stretched between their hands; then the bang, and what was in it ---- */
    const cx = (H1x + H2x) / 2, cy = (H1y + H2y) / 2;
    if (!snapped) { st.cX = cx; st.cY = cy; at(g, cx, cy, atan2(H2y - H1y, H2x - H1x), () => { put(s, CRK_H, 0, 0, 0, CS * stretch, CS / Math.sqrt(stretch)); put(s, CRK_H, 0, 0, 0, -CS * stretch, CS / Math.sqrt(stretch)); }); }
    const bx = st.cX, by = st.cY;
    if (on(TS)) {
      fx(F, CONF, bx, by, 26, 430, PAPER, { life: 1.5, r: 6 }); fx(F, STAR, bx, by, 6, 420, GOLD, { life: 0.8, r: 7 }); fx(F, PUFF, bx, by, 7, 150, ['#ffffff', '#e9e4dc'], { life: 0.7, r: 13 });
      st.crowns.push({ who: 0, t0: t, ms: CK.LAND, n: 0, c: st.c0, sx: bx, sy: by, rise: true });
    }
    if (snapped && tau < 300) { const u = tau / 300, r = 22 + 74 * outE(u); g.globalAlpha = (1 - u) ** 1.5; g.fillStyle = '#ffd23f'; starPath(g, bx, by, r, 0.3, 0.42); g.fill(); starPath(g, bx, by, r * 0.86, 0.3 + PI / 5, 0.42); g.fill(); g.fillStyle = '#fffbe0'; starPath(g, bx, by, r * 0.56, 0.1, 0.5); g.fill(); g.globalAlpha = 1; }
    if (on(TS + 520)) fx(F, PUFF, qx - 30, -4, 6, 110, SAND, { fan: 1.4, life: 0.6, r: 10 });
    if (on(TS + CK.LAND)) fx(F, SPARK, qx, qy - 118, 7, 170, GOLD, { life: 0.7, r: 7 });
    if (snapped) {
      // the top: out in an arc, two bounces, then it spins where it stands until it tires
      const tx = bx + 96;
      if (!st.got) {
        let x = tx, y = 0, rot = 0, sy = 1;
        if (tau < 720) { const u = tau / 720; x = mix(bx, tx - 30, u); y = mix(by, 0, u) - 4 * 150 * u * (1 - u); rot = tau / 70; }
        else { let q = tau - 720, done = true; x = tx - 30; for (const [ms, h, dx] of [[330, 46, 20], [230, 18, 10]] as const) { if (q < ms) { const u = q / ms; x += dx * u; y = -4 * h * u * (1 - u); rot = (1 - u) * 0.5; sy = 1 - 0.2 * (1 - cl(q / 80)); done = false; break; } q -= ms; x += dx; }
          if (done) { const tire = io(seg(tau, 3300, 4200)), w = 0.12 + 0.5 * tire; rot = sin(tau / (130 + 160 * tire)) * w * (1 - tire) + 1.25 * inE(seg(tau, 3900, 4300)); x += sin(tau / 210) * 7 * (1 - tire); } }
        const [, ky, , ks] = travel(t, [[st.tk, 1, 430, 0, 0, 40]], 0); y += ky; st.kX = x; st.kY = y - 20;
        shade(g, x, 12, -y, 0.14); put(s, TOP, x, y, rot, 1.15 * (1 + ks), 1.15 * sy * (1 - ks));
        if (tau > 1300 && tau < 3600) { g.strokeStyle = 'rgba(58,134,255,.5)'; g.lineWidth = 1.6; g.lineCap = 'round'; const a = tau / 60; for (const d of [0, PI]) { g.beginPath(); g.ellipse(x, y - 21, 20, 5.5, 0, a + d, a + d + 1.1); g.stroke(); } }
        if (tau > CK.GO && qx > x - 26) { st.got = true; fx(F, SPARK, x, -18, 7, 170, GOLD, { life: 0.6, r: 7 }); }
      }
      // the slip of paper: up, and down the slow way
      if (tau < CK.GO + 500) { const u = seg(tau, 0, 2700), v = seg(u, 0.22, 1), a = 1 - seg(tau, CK.GO, CK.GO + 500);
        const x = u < 0.22 ? mix(bx, bx - 34, outE(u / 0.22)) : bx - 34 + sin(v * PI * 3.2) * 30 * (1 - v) + 16 * v, y = u < 0.22 ? mix(by, by - 150, outE(u / 0.22)) : mix(by - 150, -5, v * (0.5 + 0.5 * v));
        g.globalAlpha = a; put(s, SLIP, x, y, u < 1 ? sin(v * PI * 3.2 + 1.2) * 0.6 * (1 - v) + 0.08 : 0.08, 1.35, u < 1 ? 1.35 * mix(max(0.3, abs(cos(tau / 170))), 0.36, inE(v)) : 0.49); g.globalAlpha = 1; }
    }

    /* ---- crowns on their way down ---- */
    const [qtx, qty] = quokTop(Q), [rtx, rty] = rooTop(R);
    for (const c of st.crowns) {
      const u = (t - c.t0) / c.ms; if (u >= 1 || u < 0) continue;
      const hx = c.who ? rx + rface * RS * (1 + rsq) * rtx : qx + QS * (1 + qsq) * qtx, hy = (c.who ? ry + RS * (1 - rsq) * rty : qy + QS * (1 - qsq) * qty) - 10 * c.n * (c.who ? RS * 0.82 : QS), z = c.who ? RS * 0.82 : QS, r0 = c.rise ? 0.3 : 0, ax = c.rise ? mix(c.sx, hx, 0.6) : c.sx, ay = c.rise ? -330 : c.sy;
      let x: number, y: number, rot: number;
      if (u < r0) { const v = outE(u / r0); x = mix(c.sx, ax, v); y = mix(c.sy, ay, v); rot = v * 5; }
      else { const v = (u - r0) / (1 - r0), e = io(v); x = mix(ax, hx, e) + sin(v * PI * 3) * 34 * (1 - v); y = mix(ay, hy, v * (0.45 + 0.55 * v)); rot = sin(v * PI * 3 + 1.3) * 0.55 * (1 - v) + (c.who ? -0.1 : 0.08) * e; }
      g.globalAlpha = c.rise ? 1 : min(1, u * 6); put(s, CROWNS[c.c], x, y, rot, z * (c.rise && u < r0 ? 0.4 + 0.6 * (u / r0) : 1)); g.globalAlpha = 1;
    }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [fx0, fy] = toFloor(s, x, y, st.flip), tau = t - st.ts; if (isNaN(st.qX)) return false;
    if (tau < 0) { if (t > 900 && tau < -120 && (near(fx0, fy, st.cX, st.cY, 90) || near(fx0, fy, st.qX, st.qY - 55, 70) || near(fx0, fy, st.rX - 20, st.rY - 95, 95))) { st.ts = t + 50; s.sound('pop'); return true; } return false; }
    if (!st.got && tau > 1300 && tau < CK.GO && t - st.tk > 450 && near(fx0, fy, st.kX, st.kY, 38)) { st.tk = t; s.sound('pop'); fx(st.fx, SPARK, st.kX, st.kY - 10, 7, 190, GOLD, { life: 0.7, r: 6 }); return true; }
    if (tau < 600 || tau > CK.GO - 100) return false;
    const who: 0 | 1 | -1 = near(fx0, fy, st.qX, st.qY - 55, 72) ? 0 : near(fx0, fy, st.rX - 10, st.rY - 95, 100) ? 1 : -1; if (who < 0) return false;
    const X = who ? st.rX - 30 : st.qX, Y = who ? st.rY - 215 : st.qY - 150, have = st.crowns.reduce((n, c) => n + (c.who === who ? 1 : 0), 0);
    s.sound('pop'); fx(st.fx, CONF, X, Y, 16, 300, PAPER, { life: 1.3, r: 6 }); fx(st.fx, STAR, X, Y, 4, 260, GOLD, { life: 0.7, r: 6 });
    if (who) st.tr = t; else if (tau > CK.LAND + 1700 || tau < CK.LAND) st.tq = t;
    if (have < 3) st.crowns.push({ who: who as 0 | 1, t0: t, ms: 1500, n: have, c: (st.c0 + 1 + st.crowns.length) % 5, sx: X + (st.crowns.length % 2 ? 46 : -46), sy: Y - 70, rise: false });
    return true;
  },
});
/* ================================================================== *
 * 4. The pavlova
 *    A quokka in a paper crown carries the pavlova across the foot of the page: three tiers, cream, fruit and a sparkler, and every tier with a wobble of its own.
 *    Halfway it trips; it keeps the tower up, but the strawberry off the top rolls away, and a magpie comes down and pinches it.
 *    Touch the quokka or the pavlova: a hop, a wobble and a shower from the sparkler. Touch the magpie: it jumps.
 * ================================================================== */
const PV = { QS: 1.08, MZ: 1.1, TZ: 1.25, PX: 54, TRIP: 5200, LOOSE: 5560, IN: 6900, LAND: 7850, PECK: 8700, UP: 9150, ON: 9800, MS: 15000 } as const;
const n1 = (x: number): string => (Math.round(x * 10) / 10).toString();
const straw = (x: number, y: number, z = 1): string => `<path d="M${n1(x - 7 * z)} ${n1(y)} C${n1(x - 8.5 * z)} ${n1(y - 8 * z)} ${n1(x - 3 * z)} ${n1(y - 15 * z)} ${n1(x)} ${n1(y - 16 * z)} C${n1(x + 3 * z)} ${n1(y - 15 * z)} ${n1(x + 8.5 * z)} ${n1(y - 8 * z)} ${n1(x + 7 * z)} ${n1(y)} C${n1(x + 3 * z)} ${n1(y + 2.5 * z)} ${n1(x - 3 * z)} ${n1(y + 2.5 * z)} ${n1(x - 7 * z)} ${n1(y)}Z" fill="#e8394a" stroke="#a8172c" stroke-width="1.200" stroke-linejoin="round"/><g fill="#ffd9a0"><circle cx="${n1(x - 3 * z)}" cy="${n1(y - 4 * z)}" r=".9"/><circle cx="${n1(x + 2.5 * z)}" cy="${n1(y - 6 * z)}" r=".9"/><circle cx="${n1(x)}" cy="${n1(y - 10.5 * z)}" r=".9"/><circle cx="${n1(x + 3.5 * z)}" cy="${n1(y - 1.5 * z)}" r=".9"/></g><path d="M${n1(x - 4.5 * z)} ${n1(y - 3 * z)} C${n1(x - 5 * z)} ${n1(y - 8 * z)} ${n1(x - 2.5 * z)} ${n1(y - 12 * z)} ${n1(x - z)} ${n1(y - 13 * z)}" stroke="#ff9aa3" stroke-width="1.400" fill="none" stroke-linecap="round"/>`;
const blueb = (x: number, y: number): string => `<circle cx="${x}" cy="${y}" r="4.300" fill="#4254c5" stroke="#27348b" stroke-width="1.100"/><circle cx="${x - 1.3}" cy="${y - 1.4}" r="1.200" fill="#9aa8ff"/>`;
const kiwi = (x: number, y: number): string => `<ellipse cx="${x}" cy="${y}" rx="7.500" ry="4.200" fill="#9bd437" stroke="#5a8f12" stroke-width="1.100"/><ellipse cx="${x}" cy="${y}" rx="2.600" ry="1.400" fill="#f4f9d8"/><g fill="#20130b"><circle cx="${x - 4.2}" cy="${y}" r=".6"/><circle cx="${x + 4.2}" cy="${y}" r=".6"/><circle cx="${x - 2}" cy="${y - 2.2}" r=".6"/><circle cx="${x + 2}" cy="${y + 2.2}" r=".6"/><circle cx="${x + 2}" cy="${y - 2.2}" r=".6"/><circle cx="${x - 2}" cy="${y + 2.2}" r=".6"/></g>`;
/** one tier of meringue, a wide and h high, its foot at 0, 0: cream on top, passionfruit running down, and the fruit given */
const tier = (id: string, a: number, h: number, fruit: string): Part => part(`tier${id}`, -a - 11, -h - 27, a * 2 + 22, h + 35,
  `<path d="M${-a} 0 C${-a - 7} ${n1(-h * 0.3)} ${-a - 3} ${n1(-h * 0.78)} ${-a + 6} ${-h} C${n1(-a * 0.5)} ${-h - 4} ${n1(a * 0.5)} ${-h - 4} ${a - 6} ${-h} C${a + 3} ${n1(-h * 0.78)} ${a + 7} ${n1(-h * 0.3)} ${a} 0 C${n1(a * 0.5)} 5 ${n1(-a * 0.5)} 5 ${-a} 0Z" fill="#fff8ec" stroke="#c9ae82" stroke-width="1.500" stroke-linejoin="round"/>`
  + `<path d="M${n1(a * 0.45)} ${-h + 1} C${a + 1} ${n1(-h * 0.75)} ${a + 4} ${n1(-h * 0.3)} ${a - 2} 1 C${n1(a * 0.7)} 3 ${n1(a * 0.55)} 3.500 ${n1(a * 0.4)} 3.600Z" fill="#efdcbc" opacity=".75"/>`
  + `<path d="M${-a + 5} ${n1(-h * 0.5)} C${n1(-a * 0.4)} ${n1(-h * 0.36)} ${n1(a * 0.4)} ${n1(-h * 0.36)} ${a - 5} ${n1(-h * 0.5)} M${-a + 2} ${n1(-h * 0.22)} C${n1(-a * 0.4)} ${n1(-h * 0.08)} ${n1(a * 0.4)} ${n1(-h * 0.08)} ${a - 2} ${n1(-h * 0.22)}" stroke="#e3ceab" stroke-width="1.600" fill="none" stroke-linecap="round"/>`
  + `<path d="M${-a + 3} ${-h + 1} C${-a + 1} ${-h - 7} ${n1(-a * 0.55)} ${-h - 10} ${n1(-a * 0.3)} ${-h - 7} C${n1(-a * 0.1)} ${-h - 12} ${n1(a * 0.25)} ${-h - 12} ${n1(a * 0.4)} ${-h - 7} C${n1(a * 0.6)} ${-h - 10} ${a - 1} ${-h - 7} ${a - 3} ${-h + 1} C${n1(a * 0.5)} ${-h + 5} ${n1(-a * 0.5)} ${-h + 5} ${-a + 3} ${-h + 1}Z" fill="#ffffff" stroke="#d9cbb2" stroke-width="1.300" stroke-linejoin="round"/>`
  + `<path d="M${n1(-a * 0.55)} ${-h - 3} c2 5 -1 9 1 13 c2 3 5 1 4 -3 c-1 -4 1 -7 0 -10Z" fill="#f6b100"/><circle cx="${n1(-a * 0.55 + 2.6)}" cy="${-h + 5}" r="1" fill="#3a2a10"/><path d="M${n1(a * 0.5)} ${-h - 2} c1 4 -1 7 1 10 c2 2 4 0 3 -3 c-1 -3 1 -5 0 -7Z" fill="#f6b100"/><circle cx="${n1(a * 0.5 + 2)}" cy="${-h + 3}" r=".9" fill="#3a2a10"/>` + fruit);
const T1 = tier('1', 36, 30, blueb(-31, -36) + kiwi(30, -35.5) + blueb(-23, -39)), T2 = tier('2', 27, 26, straw(22, -29, 0.72) + blueb(-22, -32) + kiwi(-12, -35)), T3 = tier('3', 19, 22, kiwi(-11, -29.5) + blueb(12, -29) + blueb(5, -32.5));
const PLAT = part('plat', -52, -8, 104, 22, `<ellipse cx="0" cy="4" rx="48" ry="7" fill="#e0a92e" stroke="#a87608" stroke-width="1.400"/><ellipse cx="0" cy="1.500" rx="48" ry="6.500" fill="#f6cf5a" stroke="#a87608" stroke-width="1.400"/><ellipse cx="0" cy="1" rx="41" ry="4.600" fill="#fff" stroke="#e8dcc0" stroke-width="1"/><path d="M-40 -1 C-28 -4.500 -12 -5.500 2 -5.500" stroke="#fff6c8" stroke-width="1.800" fill="none" stroke-linecap="round"/>`);
/** the strawberry off the top, about its own middle, so that it can roll */
const BERRY = part('berry', -12, -12, 24, 24, straw(0, 7, 1.12) + `<path d="M-6.500 7.500 l2.500 3 3 -2.500 2.500 2.500 3 -2.500 2 -.500" fill="#3fae5a" stroke="#1f7a3a" stroke-width="1" stroke-linejoin="round"/>`);
/** a sparkler's fizz */
const fizz = (g: G, t: number, x: number, y: number, r: number): void => {
  const f = floor(t / 64); g.lineCap = 'round';
  for (let c = 0; c < 2; c++) { g.strokeStyle = c ? '#ffd23f' : '#ff9f1c'; g.lineWidth = c ? 1.8 : 2.8; g.beginPath(); for (let i = 0; i < 9; i++) { const a = ((f * 37 + i * 101 + c * 53) % 360) / 57.3, l = r * (0.45 + ((f * 13 + i * 29 + c * 7) % 10) / 16); g.moveTo(x + cos(a) * l * 0.3, y + sin(a) * l * 0.3); g.lineTo(x + cos(a) * l, y + sin(a) * l); } g.stroke(); }
  g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(x, y, r * 0.2, 0, TAU); g.fill();
};
interface Pav { flip: boolean; fx: Fx[]; prev: number; px: number; ph: number; tw: number; tm: number; c: number; X: number; Y: number; qX: number; qY: number; mX: number; mY: number; bx0: number; by0: number }
/** the strawberry on its way down the tiers and along the floor, from where it came loose: how far along, how far down (from its start), and whether it has stopped */
const berryAt = (q: number, drop: number, z: number): [number, number] => {
  if (q < 320) { const u = q / 320; return [26 * z * io(u), 26 * z * u * u - 15 * hump(u)]; } q -= 320;
  if (q < 300) { const u = q / 300; return [(26 + 24 * u) * z, mix(26, 56, u * u) * z - 4 * 9 * u * (1 - u)]; } q -= 300;
  if (q < 380) { const u = q / 380; return [(50 + 34 * u) * z, mix(56 * z, drop, u * u) - 4 * 10 * u * (1 - u)]; } q -= 380; let x = 84 * z;
  for (const [ms, h, dx] of [[340, 44, 62], [250, 17, 36]] as const) { if (q < ms) { const u = q / ms; return [x + dx * u, drop - 4 * h * u * (1 - u)]; } q -= ms; x += dx; }
  return [x + 64 * outE(cl(q / 750)), drop];
};
const pavlova = act<Pav>({
  id: 'xd-pavlova', kind: 'xmas', days: ['xmas'], modes: ['page'], ms: PV.MS, phone: false,
  start: (s) => {
    warm(s, [...QUOK_ALL, ...MAG_ALL, ...CROWNS, T1, T2, T3, PLAT, BERRY]);
    const seed = reseed();
    return { flip: (seed & 1) === 1, fx: [], prev: -1, px: NaN, ph: 0, tw: -1e9, tm: -1e9, c: (seed >> 1) % 5, X: NaN, Y: 0, qX: NaN, qY: 0, mX: NaN, mY: 0, bx0: NaN, by0: 0 };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s, st.flip), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { QS, MZ, TZ, PX, TRIP, LOOSE, IN, LAND, PECK, UP, ON } = PV; st.prev = t;
    /* ---- the quokka: in at a careful walk, a trip, some quick steps to stay under the tower, and off again rather faster ---- */
    const x1 = W * 0.44, V = (x1 + 130) / TRIP, since = t - TRIP, go = max(0, t - ON) / 1000, alarm = since >= 0 ? exp(-since * 0.0014) * seg(since, 0, 120) : 0;
    let qx = t < TRIP ? -130 + V * t : x1 + 36 * outE(seg(since, 0, 320)) - 30 * exp(-since * 0.0012) * sin(since * 0.0085 - 0.5) * seg(since, 0, 300), qy = -15 * hump(seg(since, 0, 300)), qsq = 0;
    qx += 275 * (go < 0.6 ? (go * go) / 1.2 : go - 0.3);
    const Q: QkO = { armN: -1.5, armF: -1.34, lean: -0.1 - 0.05 * alarm, head: -0.05 - 0.14 * alarm, look: 0.45, mouth: 0.12, ear: alarm * 0.8 };
    if (alarm > 0.22) { Q.open = 1.25; Q.mouth = 0.75; }
    const phew = hold(t, TRIP + 2150, TRIP + 2350, TRIP + 2750, TRIP + 2950); if (phew > 0.4) { Q.open = 0.1; Q.mouth = 0.35; } Q.lean = (Q.lean ?? 0) + phew * 0.05;
    const watch = hold(t, LAND - 300, LAND, PECK, PECK + 100), gasp = hold(t, PECK + 120, PECK + 260, UP + 500, UP + 800), after = hold(t, UP + 200, UP + 500, ON - 250, ON);
    Q.look = mix(Q.look ?? 0, 1, max(watch, gasp)); Q.head = (Q.head ?? 0) + 0.06 * watch - 0.2 * after; if (gasp > 0.4) { Q.open = 1.3; Q.mouth = 0.85; Q.ear = -0.6; }
    const [, gy, , gs] = travel(t, [[PECK + 130, 1, 340, 0, 0, 20], [st.tw, 1, 400, 0, 0, 30]], 0); qy += gy; qsq = gs;
    if (go > 0 || (t > ON - 300 && t <= ON)) { Q.happy = go < 0.9; Q.mouth = 0.8; }
    if (t - st.tw < 500) { Q.happy = true; Q.mouth = 1; }
    if (isNaN(st.px)) st.px = qx; const qv = abs(qx - st.px) / dt; st.ph += abs(qx - st.px) / 9; st.px = qx; Q.ph = st.ph; Q.step = cl(qv / 110);
    const leanNow = (Q.lean ?? 0) + sin(st.ph) * 0.05 * (Q.step ?? 0), [hx, hy] = quokHand(Q), X = qx + QS * (hx + PX), Y = qy + QS * (hy - 3);
    st.qX = qx; st.qY = qy; st.X = X; st.Y = Y;
    /** how far a tier leans, the higher ones later than the lower */
    const sway = (lag: number): number => 0.03 * sin(st.ph * 2 - lag) * (Q.step ?? 0) + (since >= 0 ? 0.15 * exp(-since * 0.0015) * sin(since * 0.0085 - lag * 0.9) * seg(since, 0, 140) : 0) + ring(t - lag * 70, st.tw, 0.013, 0.003) * 0.13 - 0.035 * min(1, go * 1.6);
    Q.top = () => put(s, CROWNS[st.c], 0, -max(0, ring(t, TRIP + 300, 0.03, 0.006)) * 6, 0.06 + ring(t, TRIP, 0.02, 0.004) * 0.25);
    Q.near = () => at(g, 0, 0, -(Q.armN + leanNow), () => at(g, PX, -3, 0, () => {
      put(s, PLAT);
      at(g, 0, -1, sway(0), () => { put(s, T1); at(g, 0, -32, sway(0.55), () => { put(s, T2); at(g, 0, -28, sway(1.1), () => {
        put(s, T3); g.strokeStyle = '#8a8f9c'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(8, -27); g.lineTo(17, -62); g.stroke(); fizz(g, t, 17.5, -64, 13 + 2 * sin(t / 90));
        if (t < LOOSE) put(s, BERRY, -3, -36, -0.1);
      }); }); }, TZ);
    }));
    // sparks drop from the sparkler as it goes
    if (floor(t / 130) !== floor(was / 130) && t > 250) fx(F, SPARK, X + QS * TZ * (17.5 + 125 * sway(0) + 93 * sway(0.55) + 64 * sway(1.1)), Y - QS * TZ * 124, 1, 70, GOLD, { fan: PI, life: 0.75, r: 4.6 });
    // the strawberry comes loose
    if (t >= LOOSE && isNaN(st.bx0)) { st.bx0 = X - 3 * QS * TZ; st.by0 = Y - 98 * QS * TZ; }
    const [bdx, bdy] = isNaN(st.bx0) ? [0, 0] : berryAt(t - LOOSE, -10 - st.by0, QS * TZ), bx = st.bx0 + bdx, by = st.by0 + bdy, bxEnd = st.bx0 + 84 * QS * TZ + 162;

    /* ---- the magpie: down beside the strawberry, a look at it, a look at the quokka, and away with it ---- */
    const mx0 = bxEnd + 54, took = t >= PECK + 150; let mxx = NaN, my = 0, mfly = 0, mface = -1, mtilt = 0, mhead = 0, msq = 0, mhop = 0;
    if (!isNaN(st.bx0) && t >= IN && t < UP + 1150) {
      if (t < LAND) { const u = seg(t, IN, LAND); mxx = mx0 + 430 * (1 - outE(u)); my = mix(-470, 0, io(u)) - 16 * hump(seg(u, 0.55, 1)); mfly = 1 - io(seg(u, 0.88, 1)); }
      else if (t < UP) { const side = io(seg(t, LAND + 480, LAND + 700)), pk = hump(seg(t, PECK, PECK + 320)), [, ty, , ts] = travel(t, [[st.tm, 1, 380, 0, 0, 26]], 0);
        mxx = mx0 - 18 * side; my = -9 * hump(seg(t, LAND + 480, LAND + 700)) + ty; msq = ring(t, LAND, 0.03, 0.008) * 0.14 + ts + 0.1 * hump(seg(t, UP - 180, UP)); mhop = t - st.tm < 380 ? 1 : 0;
        mhead = 0.36 * hold(t, LAND + 150, LAND + 330, LAND + 520, LAND + 660) - 0.3 * hold(t, LAND + 700, LAND + 850, PECK - 120, PECK) + 0.42 * pk - 0.12 * hold(t, PECK + 330, PECK + 420, UP, UP + 10); mtilt = 0.5 * pk; }
      else { const w = (t - UP) / 1150, e = seg(w, 0.08, 1); mxx = mx0 - 18 + 540 * inE(e); my = mix(0, -580, io(e)); mfly = io(seg(w, 0.04, 0.2)); }
      mface = -1 + 2 * io(seg(t, UP - 40, UP + 130)); if (abs(mface) < 0.06) mface = 0.06;
    }
    st.mX = mxx; st.mY = my;
    if (on(PECK + 150)) fx(F, SPARK, bx, by - 8, 5, 130, GOLD, { life: 0.5, r: 6 });
    if (on(TRIP)) fx(F, PUFF, qx + 16, -4, 5, 90, SAND, { fan: 1.4, life: 0.5, r: 8 });

    shade(g, qx, 36, -qy); if (!isNaN(mxx)) shade(g, mxx, 22, -my, 0.14);
    at(g, qx, qy, 0, () => quok(s, t, Q), QS * (1 + qsq), QS * (1 - qsq));
    if (!isNaN(st.bx0) && !took) { shade(g, bx, 9, -by - 10, 0.13); put(s, BERRY, bx, by, bdx / 9 - 0.1, QS); }
    if (!isNaN(mxx)) at(g, mxx, my, 0, () => magpie(s, { fly: mfly, flap: t / 40, tilt: mtilt, head: mhead, hop: mhop, held: took ? () => put(s, BERRY, 2, 1, 0.5, 0.9) : undefined }), MZ * mface * (1 + msq), MZ * (1 - msq));
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [fx0, fy] = toFloor(s, x, y, st.flip); if (isNaN(st.qX)) return false;
    if (!isNaN(st.mX) && t >= PV.LAND && t < PV.UP - 200 && t - st.tm > 400 && near(fx0, fy, st.mX, st.mY - 32, 52)) { st.tm = t; return true; }
    if (t - st.tw > 450 && (near(fx0, fy, st.qX, st.qY - 58, 66) || near(fx0, fy, st.X, st.Y - 84, 96))) {
      st.tw = t; s.sound('pop'); fx(st.fx, SPARK, st.X + 24, st.Y - 172, 14, 300, GOLD, { life: 0.9, r: 7 }); fx(st.fx, STAR, st.X + 24, st.Y - 172, 4, 280, GOLD, { fan: 0.9, life: 0.8, r: 6 }); return true;
    }
    return false;
  },
});

/* ================================================================== *
 * 5. Unwrapping
 *    A present hops the whole way along the foot of the page to the corner. Its bow unties itself, the ribbon slides off, it swells, and the paper bursts.
 *    What was in it springs out and does its one trick: a wind-up robot that walks, spins and bows; a toy trumpet that toots shapes; a beach ball the box heads like a seal;
 *    a kite that loops the loop on a string tied to the box, and tows it away.
 *    Touch the present: it bursts now. Touch the toy: the robot jumps, the trumpet toots, the ball wobbles, the kite shakes. Touch the box: it hops.
 * ================================================================== */
const UW = { X0: 58, IN: 3400, TIE: 3700, PEEL: 4300, SWELL: 4750, POP: 5000, MS: 11900 } as const;
const GIFT = part('gift', -46, -66, 92, 72, `<rect x="-40" y="-62" width="80" height="62" rx="4" fill="#3a86ff" stroke="#1f5fc4" stroke-width="1.600"/><rect x="22" y="-62" width="18" height="62" rx="4" fill="#1f5fc4" opacity=".4"/><g fill="#cfe4ff"><circle cx="-28" cy="-50" r="2.600"/><circle cx="-16" cy="-34" r="2.600"/><circle cx="-30" cy="-20" r="2.600"/><circle cx="-17" cy="-8" r="2.600"/><circle cx="16" cy="-52" r="2.600"/><circle cx="28" cy="-36" r="2.600"/><circle cx="15" cy="-22" r="2.600"/><circle cx="29" cy="-9" r="2.600"/></g><path d="M-40 -46 H40" stroke="#1f5fc4" stroke-opacity=".55" stroke-width="1.400"/><path d="M-34 -56 V-22" stroke="#fff" stroke-width="2.600" stroke-linecap="round" opacity=".7"/>`);
const GBOW = part('gbow', -34, -26, 68, 36, `<path d="M0 0 C-9 -22 -31 -22 -29 -7 C-28 3 -9 3 0 0Z" fill="#ffcb38" stroke="#b07600" stroke-width="1.500" stroke-linejoin="round"/><path d="M0 0 C9 -22 31 -22 29 -7 C28 3 9 3 0 0Z" fill="#ffcb38" stroke="#b07600" stroke-width="1.500" stroke-linejoin="round"/><path d="M-6 -4 C-12 -11 -20 -13 -24 -9" stroke="#fff3b0" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M6 -5 C11 -12 18 -14 23 -11" stroke="#fff3b0" stroke-width="2.200" fill="none" stroke-linecap="round"/><circle cx="0" cy="-1" r="5.600" fill="#f5b81c" stroke="#b07600" stroke-width="1.500"/>`);
const BOX_BACK = part('boxb', -40, -88, 80, 52, `<path d="M-33 -62 L-30 -85 L30 -85 L33 -62Z" fill="#b98a4e" stroke="#8a5a2b" stroke-width="1.500" stroke-linejoin="round"/><path d="M-38 -50 L-33 -63 L33 -63 L38 -50Z" fill="#6b4420"/>`);
const BOX_FRONT = part('boxf', -68, -74, 136, 80, `<path d="M-38 -50 L-33 -63 L-59 -71 L-64 -57Z" fill="#c1935a" stroke="#8a5a2b" stroke-width="1.500" stroke-linejoin="round"/><path d="M38 -50 L33 -63 L59 -71 L64 -57Z" fill="#c1935a" stroke="#8a5a2b" stroke-width="1.500" stroke-linejoin="round"/><rect x="-38" y="-50" width="76" height="50" rx="2.500" fill="#d2a468" stroke="#8a5a2b" stroke-width="1.600"/><rect x="24" y="-50" width="14" height="50" rx="2.500" fill="#a97a40" opacity=".45"/><rect x="-7" y="-50" width="14" height="50" fill="#ecd3a6" opacity=".75"/><path d="M-38 -50 H38 L35 -35 H-35Z" fill="#e2bd86" stroke="#8a5a2b" stroke-width="1.500" stroke-linejoin="round"/><path d="M-26 -14 c-4 -5 -11 0 -6 5 l6 5 l6 -5 c5 -5 -2 -10 -6 -5z" fill="#e63946"/>`);
/* a wind-up robot, about 70 tall, seen from the front: its feet at 0, 0 */
const RB_BODY = part('rbbody', -22, -40, 44, 44, `<rect x="-18" y="-36" width="36" height="34" rx="7" fill="#22b8a6" stroke="#0f7d70" stroke-width="1.600"/><rect x="7" y="-36" width="11" height="34" rx="6" fill="#0f7d70" opacity=".3"/><rect x="-11" y="-29" width="21" height="14" rx="3" fill="#e9fbf7" stroke="#0f7d70" stroke-width="1.200"/><circle cx="-5" cy="-22" r="3.400" fill="#ff4d5e"/><circle cx="4" cy="-22" r="2.300" fill="#ffd23f"/><path d="M-10 -9.500 H9 M-10 -5.500 H2" stroke="#0f7d70" stroke-width="2" stroke-linecap="round"/><path d="M-14 -32 V-12" stroke="#b9fff3" stroke-width="2" stroke-linecap="round" opacity=".7"/>`);
const RB_HEAD = part('rbhead', -21, -30, 42, 34, `<rect x="-4" y="-5" width="8" height="7" fill="#8a8f9c" stroke="#5c606b" stroke-width="1"/><circle cx="-17" cy="-14" r="3.200" fill="#8a8f9c" stroke="#5c606b" stroke-width="1.200"/><circle cx="17" cy="-14" r="3.200" fill="#8a8f9c" stroke="#5c606b" stroke-width="1.200"/><rect x="-16" y="-27" width="32" height="23" rx="8" fill="#2fd0bc" stroke="#0f7d70" stroke-width="1.600"/><rect x="-11.500" y="-22" width="23" height="12.500" rx="6" fill="#0c3b46"/><path d="M-5 -6.800 H5" stroke="#0f7d70" stroke-width="1.700" stroke-linecap="round"/><path d="M-11 -24 H-2" stroke="#b9fff3" stroke-width="1.600" stroke-linecap="round" opacity=".8"/>`);
const RB_ARM = part('rbarm', -8, -4, 16, 32, `<rect x="-3.500" y="-2" width="7" height="19" rx="3.500" fill="#8a8f9c" stroke="#5c606b" stroke-width="1.200"/><path d="M-4.500 18 a4.500 4.500 0 1 0 9 0" fill="none" stroke="#5c606b" stroke-width="3" stroke-linecap="round"/>`);
const RB_FOOT = part('rbfoot', -11, -12, 22, 20, `<rect x="-3" y="-10" width="6" height="10" fill="#8a8f9c" stroke="#5c606b" stroke-width="1"/><rect x="-9.500" y="-2" width="19" height="9" rx="4" fill="#5c606b" stroke="#3d404a" stroke-width="1.200"/>`);
interface RobO { ph: number; step: number; armL: number; armR: number; head: number; happy: boolean; bulb: number; key: number }
const robot = (s: Stage, o: RobO): void => {
  const g = s.g, a = sin(o.ph), st = o.step;
  put(s, RB_FOOT, -9, -7 - max(0, a) * 6 * st); put(s, RB_FOOT, 9, -7 - max(0, -a) * 6 * st);
  at(g, 0, -13 - abs(a) * 1.5 * st, a * 0.1 * st, () => {
    // the key in its side goes round
    g.strokeStyle = '#8a8f9c'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-18, -19); g.lineTo(-25, -19); g.stroke(); g.strokeStyle = '#ffc21a'; g.lineWidth = 3.2; g.beginPath(); g.ellipse(-31, -19, 6, 1.2 + 7 * abs(cos(o.key)), 0, 0, TAU); g.stroke();
    put(s, RB_ARM, -20, -30, o.armL); put(s, RB_ARM, 20, -30, o.armR); put(s, RB_BODY);
    at(g, 0, -37, o.head, () => {
      g.strokeStyle = '#5c606b'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -27); g.lineTo(0, -37); g.stroke();
      if (o.bulb > 0.05) { g.globalAlpha = 0.35 * o.bulb; g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, -40, 10, 0, TAU); g.fill(); g.globalAlpha = 1; }
      g.fillStyle = o.bulb > 0.5 ? '#ffe66b' : '#ff4d5e'; g.strokeStyle = '#a8172c'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, -40, 4.2, 0, TAU); g.fill(); g.stroke();
      put(s, RB_HEAD);
      if (o.happy) { g.strokeStyle = '#ffe66b'; g.lineWidth = 2.4; g.lineCap = 'round'; for (const x of [-5.5, 5.5]) { g.beginPath(); g.arc(x, -14, 3.4, PI * 1.1, PI * 1.9); g.stroke(); } }
      else { g.fillStyle = '#ffe66b'; for (const x of [-5.5, 5.5]) { g.beginPath(); g.arc(x, -15.7, 3.3, 0, TAU); g.fill(); } }
    });
  });
};
const TRUMPET = part('trumpet', -46, -24, 94, 48, `<path d="M-43 -4.500 L-36 -2 V2 L-43 4.500Z" fill="#e0e4ea" stroke="#8a8f9c" stroke-width="1.200" stroke-linejoin="round"/><rect x="-25" y="3" width="36" height="14" rx="7" fill="none" stroke="#b07600" stroke-width="6.400"/><rect x="-25" y="3" width="36" height="14" rx="7" fill="none" stroke="#ffcb38" stroke-width="4"/><path d="M-36 -3.200 H12 C24 -4 34 -10 40 -20 C44.500 -8 44.500 8 40 20 C34 10 24 4 12 3.200 H-36Z" fill="#ffcb38" stroke="#b07600" stroke-width="1.600" stroke-linejoin="round"/><ellipse cx="40.500" cy="0" rx="4.200" ry="20" fill="#e39a00" stroke="#b07600" stroke-width="1.400"/><ellipse cx="41" cy="0" rx="2" ry="14" fill="#7a4d00" opacity=".6"/><g fill="#ffe08a" stroke="#b07600" stroke-width="1.200"><rect x="-18" y="-8" width="6.400" height="20" rx="2"/><rect x="-9.700" y="-8" width="6.400" height="20" rx="2"/><rect x="-1.400" y="-8" width="6.400" height="20" rx="2"/></g><path d="M-31 -1.300 H9" stroke="#fff3b0" stroke-width="1.600" stroke-linecap="round"/>`);
const BALL = part('ball', -26, -26, 52, 52, `<circle r="23" fill="#fff"/><path d="M0 -23 C-14 -14 -14 14 0 23 C-30 22 -30 -22 0 -23Z" fill="#e63946"/><path d="M0 -23 C-14 -14 -14 14 0 23 C14 14 14 -14 0 -23Z" fill="#ffd23f"/><path d="M0 -23 C14 -14 14 14 0 23 C30 22 30 -22 0 -23Z" fill="#3a86ff"/><circle r="23" fill="none" stroke="#5b6475" stroke-width="1.500"/><circle cx="0" cy="-21" r="3.600" fill="#fff" stroke="#5b6475" stroke-width="1"/><circle cx="0" cy="21" r="3.600" fill="#fff" stroke="#5b6475" stroke-width="1"/><path d="M-15 -11 C-12 -15 -9 -17 -5 -18" stroke="#fff" stroke-width="2.600" fill="none" stroke-linecap="round" opacity=".85"/>`);
/** a shape out of the trumpet: 0 a star, 1 a heart, 2 a note, 3 a ring, 4 a triangle */
interface Shp { k: number; x: number; y: number; vx: number; vy: number; a: number; life: number; z: number; c: string; rot: number; vr: number }
const SHAPE_C = ['#ff4d5e', '#ffb300', '#1fae6a', '#2f8dff', '#b04dff', '#ff7ac0'];
const shape = (g: G, k: number, r: number, c: string): void => {
  g.fillStyle = c; g.strokeStyle = c; g.lineJoin = 'round';
  if (k === 0) { starPath(g, 0, 0, r * 1.15, 0); g.fill(); }
  else if (k === 1) { g.beginPath(); g.moveTo(0, r * 0.95); g.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.75, -r * 1.2, 0, -r * 0.4); g.bezierCurveTo(r * 0.75, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.95); g.fill(); }
  else if (k === 2) note(g, -r * 0.4, r * 0.7, r / 9.5, c, false);
  else if (k === 3) { g.lineWidth = r * 0.42; g.beginPath(); g.arc(0, 0, r * 0.78, 0, TAU); g.stroke(); }
  else { g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.95, r * 0.75); g.lineTo(-r * 0.95, r * 0.75); g.closePath(); g.fill(); }
};
/** the ball's hops out of the box, away, back, and twice off the box's head: how long, from x to x, from y to y, how high */
const BALL_G = -23, BALL_B = -68;
const ballArcs = (X0: number): readonly (readonly [number, number, number, number, number, number])[] => [[700, X0, X0 + 150, -40, BALL_G, 190], [640, X0 + 150, X0 + 290, BALL_G, BALL_G, 170], [580, X0 + 290, X0 + 400, BALL_G, BALL_G, 120], [560, X0 + 400, X0 + 290, BALL_G, BALL_G, 130],
  [560, X0 + 290, X0 + 165, BALL_G, BALL_G, 150], [540, X0 + 165, X0, BALL_G, BALL_B, 130], [860, X0, X0, BALL_B, BALL_B, 185], [680, X0, X0, BALL_B, BALL_B, 120], [300, X0, X0, BALL_B, -36, 22]];
/** where the ball is: x, y, its squash, which hop it is on, how far through it */
const ballAt = (tau: number, X0: number): [number, number, number, number, number] => {
  const arcs = ballArcs(X0); let q = tau;
  for (let i = 0; i < arcs.length; i++) { const [ms, x0, x1, y0, y1, h] = arcs[i]; if (q < ms) { const u = q / ms; return [mix(x0, x1, u), mix(y0, y1, u) - 4 * h * u * (1 - u), i ? 0.3 * (1 - cl(q / 100)) - 0.08 * hump(u) : -0.1 * hump(u), i, u]; } q -= ms; }
  return [X0, -36, 0.2 * (1 - cl(q / 120)), arcs.length, 0];
};
const KITE = part('kite', -26, -34, 52, 68, `<path d="M0 -30 L22 -4 L0 -4Z" fill="#ffd23f"/><path d="M0 -30 L-22 -4 L0 -4Z" fill="#e63946"/><path d="M-22 -4 L0 30 L0 -4Z" fill="#3a86ff"/><path d="M22 -4 L0 30 L0 -4Z" fill="#1fae6a"/><path d="M0 -30 V30 M-22 -4 H22" stroke="#7a4b12" stroke-width="1.600"/><path d="M0 -30 L22 -4 L0 30 L-22 -4Z" fill="none" stroke="#3b2a1a" stroke-width="1.600" stroke-linejoin="round"/><path d="M-13 -11 L-5 -20.500" stroke="#fff" stroke-opacity=".65" stroke-width="2.400" stroke-linecap="round"/><path d="M6 -19 L14 -9.500" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>`);
const KITE_C = ['#e63946', '#ffd23f', '#3a86ff', '#1fae6a'];
/** where the kite is: up out of the box, a lazy eight on its string, one loop, and away over the box */
const kiteAt = (tau: number, X0: number): [number, number] => {
  const hx = X0 + 150 + 42 * sin(tau / 520), hy = -190 + 14 * sin(tau / 260);
  if (tau < 700) { const u = cl(tau / 700); return [mix(X0, hx, outE(u)), mix(-40, hy, over(u))]; }
  const lu = seg(tau, 2300, 3600), th = TAU * io(lu), w = io(min(1, lu / 0.12, (1 - lu) / 0.12)), e = inE(seg(tau, 4300, 5300));
  return [mix(hx, X0 + 198 + 56 * sin(th), w) - (hx + 210) * e, mix(hy, -152 - 56 * cos(th), w) - 120 * e];
};
interface Unw { flip: boolean; fx: Fx[]; prev: number; toy: 0 | 1 | 2 | 3; pop: number; tt: number; tb: number; shapes: Shp[]; tx: number; ty: number; bx: number; by: number; ph: number; px: number; spin: number }
const unwrap = act<Unw>({
  id: 'xd-unwrap', kind: 'xmas', days: ['xmas'], modes: ['page'], ms: UW.MS, weight: 1.4, phone: false,
  start: (s) => {
    warm(s, [GIFT, GBOW, BOX_BACK, BOX_FRONT, RB_BODY, RB_HEAD, RB_ARM, RB_FOOT, TRUMPET, BALL, KITE]);
    const seed = reseed();
    return { flip: (seed & 1) === 1, fx: [], prev: -1, toy: ((seed >> 1) % 4) as 0 | 1 | 2 | 3, pop: UW.POP, tt: -1e9, tb: -1e9, shapes: [], tx: NaN, ty: 0, bx: NaN, by: 0, ph: 0, px: NaN, spin: 0 };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s, st.flip), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { X0, IN, TIE, PEEL, SWELL } = UW, POP = st.pop, tau = t - POP, open = tau >= 0, toy = st.toy; st.prev = t;
    const GO = POP + (toy === 0 ? 4700 : toy === 1 ? 4500 : toy === 2 ? 5700 : 4920);

    /* ---- the present, and then the box it was ---- */
    let [bx, by, air, sq] = travel(t, [[0, 8, 425, W + 90, X0, 46], [GO, 2, 420, X0, -130, 40]], W + 90), rot = air ? -0.11 * cos(air * PI) * (t < GO ? 1 : 1) : 0;
    if (!air) { const [, hy, , hs] = travel(t, [[st.tb, 1, 380, 0, 0, 30]], 0); by += hy; sq += hs; }
    for (let i = 1; i <= 8; i++) if (on(i * 425)) fx(F, PUFF, mix(W + 90, X0, i / 8), -3, 3, 60, SAND, { fan: 1.4, life: 0.4, r: 7 });
    if (!open) { const sw = io(seg(t, SWELL, SWELL + 250)); rot += ring(t, IN + 60, 0.05, 0.006) * 0.05 + (t > SWELL ? sin(t / 24) * 0.022 * sw : 0); sq += -0.09 * sw + 0.03 * sw * sin(t / 60); }
    else sq += ring(t, POP, 0.032, 0.007) * 0.2;
    // the ball comes down on the box, and the box sends it up again
    let bi = -1, bu = 0, ballX = 0, ballY = 0, ballSq = 0;
    if (open && toy === 2) { [ballX, ballY, ballSq, bi, bu] = ballAt(tau, X0); if (bi === 6 || bi === 7) { const k = hump(cl(bu / 0.24)); by -= 16 * k; sq -= 0.08 * k; } if (bi >= 5 && bi <= 8 && bu > 0.9) sq += 0.1 * seg(bu, 0.9, 1); if (bi >= 9) { sq += ring(t, POP + 5360, 0.03, 0.008) * 0.18; ballX = bx; ballY = by - 36; } }
    st.bx = bx; st.by = by;
    if (on(POP)) {
      fx(F, CONF, bx, by - 40, 34, 560, ['#3a86ff', '#7db8ff', '#1f5fc4', '#ffffff', '#ffcb38', '#cfe4ff'], { life: 1.5, r: 9, cap: 200 }); fx(F, STAR, bx, by - 50, 6, 460, GOLD, { life: 0.9, r: 8 }); fx(F, PUFF, bx, by - 34, 6, 160, ['#ffffff', '#e9f1ff'], { life: 0.6, r: 14 });
    }
    const box = (f: () => void): void => at(g, bx, by, rot, f, 1 + sq, 1 - sq);
    shade(g, bx, 46, -by, 0.17);
    if (!open) box(() => {
      put(s, GIFT);
      // the ribbon: down the front until the bow lets go, then it slides off into a heap
      const pe = t >= PEEL; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? '#ffcb38' : '#b07600'; g.lineWidth = pass ? 8 : 10.6; g.beginPath(); for (let i = 0; i <= 8; i++) { const u = pe ? io(seg(t, PEEL + i * 26, PEEL + 300 + i * 26)) : 0; g.lineTo(mix(0, -46 + 11.5 * i, u), mix(-62 + 7.75 * i, -4 - 3 * sin(i * 2.2), u * u)); } g.stroke(); }
      if (t < PEEL + 120) { const u = io(seg(t, TIE, PEEL)), gone = seg(t, PEEL, PEEL + 120), wig = sin(t / 55) * (1 - u) * seg(t, TIE, TIE + 150);
        g.strokeStyle = '#b07600'; g.lineWidth = 6.6; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, -63); g.quadraticCurveTo(d * (10 + 16 * u), -70 + wig * 3, d * (16 + 30 * u), -58 + 10 * u + wig * 2); g.stroke(); }
        g.strokeStyle = '#ffcb38'; g.lineWidth = 4.4; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, -63); g.quadraticCurveTo(d * (10 + 16 * u), -70 + wig * 3, d * (16 + 30 * u), -58 + 10 * u + wig * 2); g.stroke(); }
        const fl = air ? sin(air * PI) : 0, lnd = max(0, sq) * 0.9; g.globalAlpha = 1 - gone; put(s, GBOW, 0, -63 + wig, wig * 0.04 + (air ? 0.16 * cos(air * PI) : 0), (1 + 0.45 * u) * (1 - 0.1 * fl + lnd), (1 - 0.86 * u) * (1 + 0.22 * fl - lnd)); g.globalAlpha = 1; }
    });
    else { box(() => put(s, BOX_BACK)); if (toy === 2 && bi >= 8) { const z = 0.95; at(g, ballX, ballY, 0, () => put(s, BALL, 0, 0, st.spin), z * (1 + ballSq), z * (1 - ballSq)); } }

    /* ---- what was in it ---- */
    const TT = t - st.tt, poke = TT < 500 ? hump(TT / 500) : 0; let tx = NaN, ty = 0, front: (() => void) | null = null;
    if (open && toy === 0) {
      // the robot: a somersault out, a walk, a spin and a bow, and it walks out after the box
      const walk1 = io(seg(tau, 900, 2500)), back = max(0, tau - 4300) / 1000, spin = seg(tau, 2500, 3200), tada = hold(tau, 3200, 3400, 3950, 4200);
      let x = X0 + 120 + 175 * walk1 - 190 * (back < 0.4 ? (back * back) / 0.8 : back - 0.2), y = 0, r = 0, sx = 1, sy = 1;
      if (tau < 650) { const u = tau / 650; x = mix(X0, X0 + 120, u); y = mix(-44, 0, u) - 4 * 135 * u * (1 - u); r = TAU * io(u); } else { const l = ring(t, POP + 650, 0.034, 0.009) * 0.2; sx += l; sy -= l; }
      if (spin > 0 && spin < 1) { const c = cos(io(spin) * TAU * 2); sx *= abs(c) < 0.08 ? (c < 0 ? -0.08 : 0.08) : c; }
      const [, jy, , js] = travel(t, [[POP + 3250, 1, 420, 0, 0, 30], [st.tt, 1, 400, 0, 0, 38]], 0); y += jy; sx += js; sy -= js;
      if (isNaN(st.px)) st.px = x; const v = abs(x - st.px) / dt; if (tau >= 650) st.ph += abs(x - st.px) / 6.5; st.px = x;
      if (on(POP + 650)) fx(F, PUFF, x, -3, 4, 70, SAND, { fan: 1.4, life: 0.45, r: 7 });
      if (on(POP + 3250)) fx(F, SPARK, x, -92, 8, 200, GOLD, { life: 0.8, r: 7 });
      const wind = tau < 650 ? 1 : cl(v / 60), up = max(tada, poke), o: RobO = { ph: st.ph, step: tau < 650 ? 0 : cl(v / 60), armL: mix(sin(st.ph) * 0.5 * wind, 2.7, up) + (spin > 0 && spin < 1 ? 1.2 * hump(spin) : 0), armR: mix(-sin(st.ph) * 0.5 * wind, -2.7, up) - (spin > 0 && spin < 1 ? 1.2 * hump(spin) : 0),
        head: sin(t / 500) * 0.05 + 0.3 * hold(tau, 3500, 3650, 3900, 4050), happy: up > 0.3 || (tau > 3200 && tau < 4400), bulb: max(up, 0.5 + 0.5 * sin(t / 130) > 0.75 && tau > 700 ? 0.8 : 0, hump(seg(tau, 650, 900))), key: t / 110 };
      tx = x; ty = y - 40; front = () => { shade(g, x, 20, -y, 0.14); at(g, x, y - (tau < 650 ? 36 : 0), r, () => at(g, 0, tau < 650 ? 36 : 0, 0, () => robot(s, o)), 1.15 * sx, 1.15 * sy); };
    } else if (open && toy === 1) {
      // the trumpet: up out of the box, three toots, a loop, one long one, and away over the box
      const TZ = 1.2, u0 = seg(tau, 0, 600), toots = [900, 1450, 2000] as const, loop = io(seg(tau, 2500, 3150)), long = hold(tau, 3200, 3300, 4000, 4150), away = inE(seg(tau, 4500, 5700));
      let k = 0, which = -1; for (let i = 0; i < 3; i++) { const h = hump(seg(tau, toots[i], toots[i] + 280)); if (h > 0) { k = h; which = i; } if (on(POP + toots[i])) st.shapes.push({ k: i, x: 0, y: 0, vx: 170 + 24 * i, vy: -70 - 36 * i, a: 0, life: 1.5, z: 12 + 3 * i, c: SHAPE_C[(i * 2 + st.shapes.length) % 6], rot: -0.4, vr: 1.5 }); }
      k = max(k, long * (0.7 + 0.3 * sin(t / 30)), poke);
      const face = 1 - 2 * io(seg(tau, 4350, 4520)), x = mix(X0, X0 + 125, outE(u0)) - 10 * k * (which >= 0 ? 1 : 0.5) - 470 * away + (long > 0.3 ? sin(t / 17) * 1.4 : 0), y = mix(-40, -150, over(u0)) + sin(t / 310) * 5 - 22 * hump(seg(tau, 2500, 3150)) - 40 * away;
      const r = (-0.14 + sin(t / 430) * 0.05 - 0.1 * k) * (face < 0 ? -1 : 1) - TAU * loop * (1 - io(seg(tau, 3150, 3151)));
      const mx = x + cos(r) * 46 * TZ * face, my = y + sin(r) * 46 * TZ;
      for (let j = 0; j < 6; j++) if (on(POP + 3260 + j * 135)) st.shapes.push({ k: (j + 3) % 5, x: 0, y: 0, vx: 200 + 70 * (j % 3), vy: -150 + 75 * ((j * 3) % 4), a: 0, life: 1.6, z: 12 + (j % 3) * 2.5, c: SHAPE_C[j % 6], rot: 0, vr: j % 2 ? 2 : -2 });
      for (const p of st.shapes) if (p.a === 0 && p.x === 0) { p.x = mx; p.y = my; p.vx *= face; }
      tx = x; ty = y; front = () => {
        shade(g, x, 26, -y, 0.1);
        at(g, x, y, r, () => {
          // the three valves go down in turn
          for (let i = 0; i < 3; i++) { const d = which === i || (which < 0 && k > 0.2 && floor(t / 110) % 3 === i) ? 4.5 * min(1, k * 1.5) : 0, vx = -14.8 + 8.3 * i; g.strokeStyle = '#b07600'; g.lineWidth = 2; g.beginPath(); g.moveTo(vx, -8); g.lineTo(vx, -13 + d); g.stroke(); g.fillStyle = '#fffdf2'; g.strokeStyle = '#b9a67a'; g.lineWidth = 1; g.beginPath(); g.ellipse(vx, -14 + d, 3.3, 1.9, 0, 0, TAU); g.fill(); g.stroke(); }
          put(s, TRUMPET, 0, 0, 0, 1 + 0.07 * k, 1 + 0.15 * k);
        }, TZ * (abs(face) < 0.08 ? 0.08 : face), TZ);
      };
    } else if (open && toy === 2) {
      st.spin += ((ballX - (isNaN(st.px) ? ballX : st.px)) / 22) + (poke > 0 ? dt * 9 * poke : 0); st.px = ballX; tx = ballX; ty = ballY;
      for (let i = 1; i <= 5; i++) { let T = POP; for (let j = 0; j < i; j++) T += ballArcs(X0)[j][0]; if (on(T)) fx(F, PUFF, ballX, -3, 3, 60, SAND, { fan: 1.4, life: 0.4, r: 7 }); }
      if (on(POP + 3580)) fx(F, STAR, X0, -80, 5, 260, GOLD, { life: 0.7, r: 7 });
      if (on(POP + 4440)) fx(F, STAR, X0, -80, 3, 200, GOLD, { life: 0.6, r: 6 });
      if (bi < 8) front = () => { const z = 0.95, w = poke * sin(TT / 40) * 0.18; shade(g, ballX, 20, -ballY - 23, 0.14); at(g, ballX, ballY, 0, () => put(s, BALL, 0, 0, st.spin), z * (1 + ballSq + w), z * (1 - ballSq - w)); };
    }
    else if (open && toy === 3) {
      // the kite: its string is tied to the box, and its tail comes along a little behind it
      const KZ = 1.25, [kx, ky] = kiteAt(tau, X0), [k1x, k1y] = kiteAt(tau - 34, X0), mv = cl(hypot(kx - k1x, ky - k1y) / 34 / 0.22), lu = seg(tau, 2300, 3600), taut = seg(tau, 4500, 4950);
      const r = atan2(kx - k1x, -(ky - k1y)) * mv * 0.85 + sin(t / 400) * 0.09 * (1 - mv) + ring(t, st.tt, 0.03, 0.006) * 0.7;
      if (lu > 0 && lu < 1 && floor(t / 55) !== floor(was / 55)) fx(F, SPARK, kx, ky, 1, 40, GOLD, { life: 0.7, r: 5 });
      if (on(POP + 3600)) fx(F, STAR, kx, ky, 6, 240, GOLD, { life: 0.8, r: 7 });
      tx = kx; ty = ky; front = () => {
        const ax = bx + 20, ay = by - 58, x0 = kx - sin(r) * 30 * KZ, y0 = ky + cos(r) * 30 * KZ;
        g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(84,90,104,.85)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(kx, ky + 6); g.quadraticCurveTo((kx + ax) / 2 + 12 * (1 - taut), (ky + ay) / 2 + 40 * (1 - taut), ax, ay); g.stroke();
        // the tail, each bow a little later than the one before
        let px = x0, py = y0; g.strokeStyle = '#7a4b12'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0, y0);
        const pts: [number, number][] = []; for (let j = 1; j <= 4; j++) { const [qx, qy] = kiteAt(tau - 85 * j, X0), x = qx + sin(t / 260 + j) * 4, y = min(-5, qy + (30 + 15 * j) * KZ); g.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2); px = x; py = y; pts.push([x, y]); } g.lineTo(px, py); g.stroke();
        for (let j = 0; j < 4; j++) { g.fillStyle = KITE_C[j]; at(g, pts[j][0], pts[j][1], sin(t / 210 + j * 1.3) * 0.5 + (j ? atan2(pts[j][1] - pts[j - 1][1], pts[j][0] - pts[j - 1][0]) : PI / 2) + PI / 2, () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(-8, -5); g.lineTo(-8, 5); g.closePath(); g.moveTo(0, 0); g.lineTo(8, -5); g.lineTo(8, 5); g.closePath(); g.fill(); }); }
        at(g, kx, ky, r, () => put(s, KITE), KZ * (1 + 0.1 * poke), KZ * (1 + 0.1 * poke));
      };
    }
    st.tx = tx; st.ty = ty;
    // for the first moment it is still inside, behind the front of the box
    const inside = tau < 210; if (inside && front) front();
    if (open) box(() => put(s, BOX_FRONT));
    if (!inside && front) front();

    /* ---- the shapes a trumpet makes ---- */
    const P = st.shapes;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; if (p.x === 0 && p.y === 0) continue; p.a += dt; if (p.a >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
      const u = p.a / p.life, d = exp(-0.85 * dt); p.vx *= d; p.vy = p.vy * d - 22 * dt; p.x += p.vx * dt; p.y += p.vy * dt + sin(p.a * 7 + p.z) * 12 * dt; p.rot += p.vr * dt;
      g.globalAlpha = min(1, (1 - u) * 2.5); at(g, p.x, p.y, p.rot, () => shape(g, p.k, p.z * over(min(1, u * 5)), p.c));
    }
    g.globalAlpha = 1; drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [fx0, fy] = toFloor(s, x, y, st.flip); if (isNaN(st.bx)) return false;
    if (t < st.pop) { if (t > 600 && t < st.pop - 120 && near(fx0, fy, st.bx, st.by - 34, 70)) { st.pop = t + 60; s.sound('pop'); return true; } return false; }
    if (!isNaN(st.tx) && t - st.tt > 450 && near(fx0, fy, st.tx, st.ty, 62)) {
      st.tt = t; s.sound('pop');
      if (st.toy === 1) for (let j = 0; j < 3; j++) st.shapes.push({ k: (j * 2 + floor(t / 100)) % 5, x: st.tx + 50, y: st.ty - 8, vx: 190 + 70 * j, vy: -40 - 70 * j, a: 0.001, life: 1.4, z: 13, c: SHAPE_C[(j + floor(t / 100)) % 6], rot: 0, vr: j % 2 ? 2 : -2 });
      else fx(st.fx, STAR, st.tx, st.ty - 30, 6, 280, GOLD, { life: 0.8, r: 7 });
      return true;
    }
    if (t - st.tb > 400 && near(fx0, fy, st.bx, st.by - 30, 60)) { st.tb = t; return true; }
    return false;
  },
});

/* ================================================================== *
 * 6. The Christmas beetles
 *    Five Christmas beetles in a line along the foot of the page, each with something for the tree on its back: a bauble, a parcel, holly, a candy cane,
 *    and the smallest, last, with the star. The leader stops to look about; the rest run into one another; the star goes up in the air and the little one catches it.
 *    When they set off again it cannot keep up, so it opens its wings and flies over the lot of them, star and all, and is first out.
 *    Touch a beetle: it rolls right over in the air and lands on its feet.
 * ================================================================== */
const BT = { N: 5, V1: 0.19, V2: 0.25, H1: 4200, H2: 6600, GAP: 88, LAG: 112, MS: 14000 } as const;
const BEETLE = part('beetle', -26, -32, 56, 36, `<ellipse cx="-2" cy="-6.500" rx="20" ry="5" fill="#5a3a12"/><path d="M-22 -8 C-22 -22 -10 -29 2 -27 C8 -26 11 -20 11 -10 C4 -6 -14 -5 -22 -8Z" fill="#dda028" stroke="#7a4e10" stroke-width="1.500" stroke-linejoin="round"/><path d="M-21 -10.500 C-14 -7.500 2 -7.500 10.500 -11.500 C4 -6 -14 -5 -22 -8Z" fill="#9bcf3a" opacity=".6"/><path d="M-15 -19 C-10 -24 -3 -25.500 3 -23.500" stroke="#fff3b8" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M-17.500 -13 C-17 -15 -16 -16.500 -15 -17.500" stroke="#fff3b8" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/><path d="M-6 -27.600 C-8 -20 -9 -12 -9 -6.500" stroke="#7a4e10" stroke-width="1" opacity=".5" fill="none"/><path d="M9 -24.500 C16 -24.500 20.500 -18 20.500 -9 C16 -7 12 -7 9 -9Z" fill="#c9861a" stroke="#7a4e10" stroke-width="1.500" stroke-linejoin="round"/><path d="M11.500 -21 C14 -21.500 16 -20 17.500 -17.500" stroke="#f3cf7a" stroke-width="1.800" fill="none" stroke-linecap="round"/><path d="M19.500 -18.500 C25.500 -17.500 27.500 -12 26.500 -7 C23 -6 20.500 -6 19.500 -8Z" fill="#8a5a14" stroke="#5a3a12" stroke-width="1.300" stroke-linejoin="round"/><circle cx="22.800" cy="-13.500" r="3.700" fill="#fff" stroke="#5a3a12" stroke-width="1"/><circle cx="23.900" cy="-13.500" r="1.900" fill="#20130b"/><circle cx="24.500" cy="-14.300" r=".65" fill="#fff"/><path d="M22.300 -8.300 C23.600 -7.300 25 -7.600 26 -8.900" stroke="#3b2a1a" stroke-width="1" fill="none" stroke-linecap="round"/>`);
/** what they carry: each stands on 0, 0 */
const LOADS: readonly Part[] = [
  part('ldball', -13, -28, 26, 30, `<circle cx="0" cy="-11" r="10.500" fill="#e63946" stroke="#a8172c" stroke-width="1.300"/><path d="M-10 -9.500 C-3.500 -6.500 3.500 -6.500 10 -9.500" stroke="#ffd23f" stroke-width="2.200" fill="none"/><rect x="-3.200" y="-25" width="6.400" height="4.600" rx="1.200" fill="#ffd23f" stroke="#b98200" stroke-width="1"/><path d="M-5.500 -15 C-3.500 -18 0 -19.500 3 -18.500" stroke="#ffa9b0" stroke-width="2" fill="none" stroke-linecap="round"/>`),
  part('ldbox', -13, -29, 26, 31, `<rect x="-10.500" y="-18" width="21" height="18" rx="2" fill="#1fae6a" stroke="#14703c" stroke-width="1.300"/><rect x="5" y="-18" width="5.500" height="18" rx="2" fill="#14703c" opacity=".35"/><rect x="-2.200" y="-18" width="4.400" height="18" fill="#e63946"/><path d="M0 -18 C-5 -27 -11 -22.500 -7.500 -19.300 C-4.500 -17 -1 -17 0 -18 C1 -17 4.500 -17 7.500 -19.300 C11 -22.500 5 -27 0 -18Z" fill="#e63946" stroke="#a8172c" stroke-width="1" stroke-linejoin="round"/>`),
  part('ldholly', -19, -26, 38, 28, `<path d="M0 -2 C-4 -8 -11 -5.500 -13.500 -11.500 C-10 -12 -10 -16.500 -16.500 -19 C-10.500 -23 -4 -18.500 0 -10Z" fill="#1f9d57" stroke="#14703c" stroke-width="1.100" stroke-linejoin="round"/><path d="M0 -2 C4 -8 11 -5.500 13.500 -11.500 C10 -12 10 -16.500 16.500 -19 C10.500 -23 4 -18.500 0 -10Z" fill="#27b867" stroke="#14703c" stroke-width="1.100" stroke-linejoin="round"/><path d="M-2 -6 L-11 -16 M2 -6 L11 -16" stroke="#14703c" stroke-width=".9" opacity=".6"/><circle cx="0" cy="-4.200" r="3.300" fill="#e63946" stroke="#a8172c" stroke-width=".9"/><circle cx="-3.400" cy="-8.800" r="3" fill="#e63946" stroke="#a8172c" stroke-width=".9"/><circle cx="3.400" cy="-8.800" r="3" fill="#e63946" stroke="#a8172c" stroke-width=".9"/><circle cx="-.800" cy="-5.200" r=".9" fill="#ffb0b6"/>`),
  part('ldcane', -9, -31, 26, 33, `<path d="M-2 -1 V-17 C-2 -27.500 11 -27.500 11 -17" fill="none" stroke="#9aa6b6" stroke-width="7.600" stroke-linecap="round"/><path d="M-2 -1 V-17 C-2 -27.500 11 -27.500 11 -17" fill="none" stroke="#fff" stroke-width="5.800" stroke-linecap="round"/><path d="M-2 -1 V-17 C-2 -27.500 11 -27.500 11 -17" fill="none" stroke="#e63946" stroke-width="5.800" stroke-dasharray="4 5.500" stroke-dashoffset="2"/>`),
  part('ldstar', -16, -30, 32, 32, `<path d="M0 -28 L4.100 -18.600 L14.300 -17.600 L6.600 -10.800 L8.800 -.800 L0 -6 L-8.800 -.800 L-6.600 -10.800 L-14.300 -17.600 L-4.100 -18.600Z" fill="#ffd23f" stroke="#b98200" stroke-width="1.400" stroke-linejoin="round"/><path d="M-4 -17 L0 -24 L1.500 -19.500" stroke="#fff6c8" stroke-width="1.800" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
];
interface Btl { flip: boolean; fx: Fx[]; prev: number; tap: number[]; xs: number[]; ys: number[]; load: number[] }
/** how far the leader has come: in at a walk, slowing to a stop, and off again rather quicker */
const beetleRun = (t: number): number => {
  const { V1, V2, H1, H2 } = BT, tS = H1 - 250; if (t <= tS) return V1 * t;
  const u = min(t, H1) - tS, x = V1 * tS + V1 * (u - (u * u) / 500); if (t <= H2) return x;
  const d = t - H2; return x + V2 * (d < 300 ? (d * d) / 600 : d - 150);
};
const beetles = act<Btl>({
  id: 'xd-beetles', kind: 'xmas', days: ['xmas'], modes: ['page'], ms: BT.MS, phone: false,
  start: (s) => {
    warm(s, [BEETLE, ...LOADS]);
    // who carries what changes from one time to the next; the star is always the little one's
    const seed = reseed(), r = dice(seed), load = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = floor(r() * (i + 1)), a = load[i]; load[i] = load[j]; load[j] = a; } load.push(4);
    return { flip: (seed & 1) === 1, fx: [], prev: -1, tap: [-1e9, -1e9, -1e9, -1e9, -1e9], xs: [NaN, NaN, NaN, NaN, NaN], ys: [0, 0, 0, 0, 0], load };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s, st.flip), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { N, V1, H1, H2, GAP, LAG } = BT; st.prev = t;
    // they start out of sight, and stop about two fifths of the way along
    const x00 = min(-70, W * 0.4 - beetleRun(H1)), TF = H2 + LAG * (N - 1) + 1500, fl = t - TF; let overX = NaN;
    for (let i = N - 1; i >= 0; i--) {
      const small = i === N - 1, z = small ? 0.8 : i === 0 ? 1.22 : 1.1, d = LAG * i, tt = t - d, stop = H1 + d, go = H2 + d;
      let x = x00 + beetleRun(tt) - (GAP - V1 * LAG) * i;
      // the little one trudges after them, gives it up, and takes to the air
      const wing = small ? seg(fl, 0, 220) : 0, trudge = (T: number): number => { const q = T - go; return 0.1 * (q < 300 ? (q * q) / 600 : q - 150); };
      if (small && t > go) { x = x00 + beetleRun(H1) - (GAP - V1 * LAG) * i + trudge(min(t, TF)) + (fl > 0 ? 0.46 * (fl < 500 ? (fl * fl) / 1000 : fl - 250) : 0); if (fl > 0) overX = x; }
      const moving = tt < H1 || tt > H2, ph = (x / 5.2) * (1 / z), halted = t >= stop && t < go;
      // the bump as it runs into the one in front, a look up for the little one whose star is in the air, and a roll in the air when it is touched
      const bump = i ? ring(t, stop - 40, 0.03, 0.008) : 0, T = st.tap[i], tu = (t - T) / 560, roll = tu >= 0 && tu < 1 ? tu : -1, toss = small ? seg(t, stop, stop + 1050) : 0, flying = small && toss > 0 && toss < 1;
      const look = i === 0 && halted ? hold(t, stop + 200, stop + 450, go - 450, go - 150) : 0, rear = flying ? hump(seg(toss, 0.15, 0.95)) : 0;
      const alt = wing ? 150 * io(seg(fl, 0, 750)) + 9 * sin(fl / 170) * seg(fl, 300, 800) : 0, gaze = !small && !isNaN(overX) ? cl(1 - abs(overX - x) / 170) : 0;
      const y = (moving && !wing ? -abs(sin(ph)) * 1.3 : 0) - (roll >= 0 ? 38 * hump(roll) : 0) - max(0, ring(t, go - 60, 0.03, 0.01)) * 3 - alt, rot = (roll >= 0 ? TAU * io(roll) : 0) - rear * 0.2 + (i === 0 ? -look * 0.06 : 0) - 0.26 * io(seg(fl, 0, 420)) * (small ? 1 : 0) - gaze * 0.12;
      const sq = (small ? 0.14 * hump(seg(fl, -220, 0)) : 0) + bump * 0.16 + (roll >= 0 ? 0 : ring(t, T + 560, 0.034, 0.009) * 0.16) + (small && t >= stop + 1050 ? ring(t, stop + 1050, 0.034, 0.009) * 0.2 : 0);
      st.xs[i] = x; st.ys[i] = y;
      if (x < -80 || x > W + 80) continue;
      if (i && on(stop - 40)) fx(F, PUFF, x + 20 * z, -6, 3, 60, SAND, { fan: 1.3, life: 0.4, r: 6 });
      if (on(T + 560)) fx(F, PUFF, x, -3, 4, 70, SAND, { fan: 1.4, life: 0.4, r: 6 });
      if (small && on(TF)) fx(F, PUFF, x, -3, 5, 90, SAND, { fan: 1.4, life: 0.5, r: 7 });
      if (small && wing && floor(t / 90) !== floor(was / 90)) fx(F, SPARK, x - 16, y - 20, 1, 30, GOLD, { life: 0.6, r: 4.5 });
      if (small && on(stop + 1050)) fx(F, SPARK, x - 3, -44 * z, 7, 170, GOLD, { life: 0.7, r: 7 });
      shade(g, x, 22 * z, -y, 0.15);
      at(g, x, y, 0, () => at(g, 0, -13, rot, () => at(g, 0, 13, 0, () => {
        // six legs, three and three: the far ones first
        g.lineCap = 'round'; g.lineJoin = 'round';
        const legs = (far: boolean): void => { g.strokeStyle = far ? '#7a5a34' : '#4a2f0e'; g.lineWidth = far ? 2 : 2.5; g.beginPath(); for (let k = 0; k < 3; k++) { const hx = -11 + k * 11.5 + (far ? 3 : 0), p = ph + (k % 2 ? PI : 0) + (far ? PI : 0), air = roll >= 0 || wing > 0 || (rear > 0.3 && k === 2), sw = air ? sin(t / 45 + k * 2 + (far ? 1 : 0)) * 5 : moving ? sin(p) * 6 : 0, lift = air ? 3 : moving ? max(0, cos(p)) * 4 : 0, fx0 = hx + (k - 1) * 3 + sw, fy = -lift + (far ? -1.5 : 0); g.moveTo(hx, -7); g.lineTo((hx + fx0) / 2 + (k - 1) * 2.5, -11.5 - lift * 0.5); g.lineTo(fx0, fy); } g.stroke(); };
        legs(true);
        // the feelers: up when something is the matter
        const up = max(look, i ? max(0, bump) * 2 : 0, rear, roll >= 0 ? 1 : 0, gaze), tw = sin(t / 130 + i * 2) * 0.12 + (look ? sin(t / 210) * 0.5 * look : 0);
        g.strokeStyle = '#4a2f0e'; g.lineWidth = 1.5; g.fillStyle = '#4a2f0e'; for (const o of [0, 0.42]) { const a = -0.55 - 0.5 * up + tw + o, ex = 23.5 + cos(a) * 11, ey = -17 + sin(a) * 11; g.beginPath(); g.moveTo(23.5, -17); g.quadraticCurveTo(23.5 + cos(a - 0.5) * 6, -17 + sin(a - 0.5) * 6, ex, ey); g.stroke(); g.beginPath(); g.arc(ex, ey, 1.9, 0, TAU); g.fill(); }
        put(s, BEETLE); legs(false);
        // a glint runs along its shell now and then
        const gq = (t / 2300 + i * 0.37) % 1; if (gq < 0.26) { const gl = hump(gq / 0.26); g.fillStyle = '#fff'; g.globalAlpha = gl * 0.95; twinkle(g, -13 + gq * 46, -22 + abs(gq - 0.13) * 20, 6 * gl); g.globalAlpha = 1; }
        // what it carries rides on its back, a little behind every move it makes
        if (!flying) put(s, LOADS[st.load[i]], -5, -26.5 - (roll >= 0 ? 12 * hump(roll) : 0) - max(0, bump) * 5, ring(t, stop - 40, 0.021, 0.004) * 0.45 * (i ? 1 : 0.4) + (moving ? sin(ph * 2 + 1) * 0.06 : 0) + ring(t, T + 560, 0.025, 0.006) * 0.3 + (small ? ring(t, stop + 1050, 0.025, 0.005) * 0.35 : 0), small ? 1.2 : 1);
        // its wings, a blur behind it
        if (wing) { g.strokeStyle = 'rgba(60,90,140,.8)'; g.lineWidth = 1.3; for (const o of [0, 1]) { const wa = 0.55 + sin(t / 21 + o * 2.4) * 0.6; g.fillStyle = o ? 'rgba(240,248,255,.82)' : 'rgba(214,232,255,.7)'; g.globalAlpha = wing; g.beginPath(); g.ellipse(-8 - 17 * cos(wa), -22 - 17 * sin(wa), 19, 7, wa, 0, TAU); g.fill(); g.stroke(); } g.globalAlpha = 1; }
      }), z * (1 + sq), z * (1 - sq)));
      // the star in the air
      if (flying) { const sy = -26.5 * z - 4 * 120 * toss * (1 - toss); put(s, LOADS[st.load[i]], x - 5 * z + sin(toss * PI) * 10, sy, toss * TAU * 2, z * 1.2); if (floor(t / 70) !== floor(was / 70)) fx(F, SPARK, x - 5 * z, sy - 14, 1, 30, GOLD, { life: 0.5, r: 4.5 }); }
    }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [fx0, fy] = toFloor(s, x, y, st.flip);
    for (let i = 0; i < BT.N; i++) if (!isNaN(st.xs[i]) && t - st.tap[i] > 700 && near(fx0, fy, st.xs[i], st.ys[i] - 24, 44)) { st.tap[i] = t; s.sound('pop'); fx(st.fx, STAR, st.xs[i], -40, 4, 240, GOLD, { life: 0.7, r: 6 }); return true; }
    return false;
  },
});

/* ================================================================== *
 * 7. Out of the sky (over the screensaver's picture, by day)
 *    A small present comes down on a striped parachute through the right-hand side of the picture, swinging, and lands on the bottom edge.
 *    The parachute settles over it; the lid pops, and a toy rocket comes up out of the box, shakes, and corkscrews away up the right-hand side. The box hops off the edge.
 *    Every other time (by the seed) it is a star on a spring instead: up it comes, wobbling, turns right round, throws a handful of stars, and ducks back in before the box goes.
 *    It keeps clear of the faces in the middle, the clock and the date, the garland and the corner with the lantern; every drawing has a dark line round it, to read on any picture.
 *    Touch the parachute: it puffs and swings. Touch the box: it rattles. Touch the star: it bounces on its spring.
 * ================================================================== */
const SK = { LAND: 5600, POP: 7300, GO: 10500, MS: 12000, BZ: 1.15, L: 96, A: 74, H: 56 } as const;
const OUTL = '#2b1a10';
const SKBOX = part('skbox', -30, -44, 60, 48, `<rect x="-25" y="-38" width="50" height="38" rx="3" fill="#e63946" stroke="${OUTL}" stroke-width="2.200"/><rect x="11.500" y="-36.500" width="12.500" height="35" rx="2" fill="#a8172c" opacity=".55"/><rect x="-5.500" y="-37" width="11" height="36" fill="#fff"/><g fill="#ffd0d5"><circle cx="-16" cy="-27" r="2.200"/><circle cx="-14" cy="-10" r="2.200"/><circle cx="17" cy="-20" r="2"/></g><path d="M-20.500 -32 V-15" stroke="#ffa3ab" stroke-width="2.400" stroke-linecap="round"/>`);
const SKLID = part('sklid', -34, -36, 68, 40, `<rect x="-29" y="-12" width="58" height="13" rx="3" fill="#f04a5a" stroke="${OUTL}" stroke-width="2.200"/><rect x="-5.500" y="-11" width="11" height="11" fill="#fff"/><path d="M0 -13 C-8 -31 -25 -31 -23 -18.500 C-22 -11 -8 -11 0 -13Z" fill="#ffd23f" stroke="${OUTL}" stroke-width="2" stroke-linejoin="round"/><path d="M0 -13 C8 -31 25 -31 23 -18.500 C22 -11 8 -11 0 -13Z" fill="#ffd23f" stroke="${OUTL}" stroke-width="2" stroke-linejoin="round"/><circle cx="0" cy="-14" r="4.800" fill="#ffb800" stroke="${OUTL}" stroke-width="1.800"/>`);
/** a toy rocket, nose up, about its middle */
const ROCKET = part('rocket', -23, -40, 46, 70, `<path d="M-9 8 L-20 27 L-9 21Z" fill="#e63946" stroke="${OUTL}" stroke-width="2" stroke-linejoin="round"/><path d="M9 8 L20 27 L9 21Z" fill="#e63946" stroke="${OUTL}" stroke-width="2" stroke-linejoin="round"/><rect x="-6" y="19" width="12" height="7" rx="1.500" fill="#8a8f9c" stroke="${OUTL}" stroke-width="1.800"/><path d="M0 -37 C12 -25 13.500 -4 10.500 21 H-10.500 C-13.500 -4 -12 -25 0 -37Z" fill="#fff" stroke="${OUTL}" stroke-width="2.200" stroke-linejoin="round"/><path d="M0 -37 C6.500 -30.500 9.500 -24 11 -17 H-11 C-9.500 -24 -6.500 -30.500 0 -37Z" fill="#e63946" stroke="${OUTL}" stroke-width="2" stroke-linejoin="round"/><path d="M6 -16 C8.500 -6 8.500 8 7 19" stroke="#d9e2ee" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="0" cy="-4" r="6.200" fill="#7db8ff" stroke="${OUTL}" stroke-width="2"/><circle cx="-2" cy="-6" r="1.900" fill="#fff"/><path d="M-11 13 H11" stroke="#e63946" stroke-width="4"/><path d="M0 12 V24" stroke="#e63946" stroke-width="4.400" stroke-linecap="round"/><path d="M0 12 V24" stroke="${OUTL}" stroke-width="1" stroke-opacity=".35" stroke-linecap="round"/>`);
/** the parachute: a wide and h high, its skirt along y = 0, five gores red and white, a dark line round each */
const canopy = (g: G, a: number, h: number): void => {
  g.lineJoin = 'round'; g.lineWidth = 2; g.strokeStyle = OUTL;
  for (let i = 0; i < 5; i++) { const x0 = -a + (2 * a * i) / 5, x1 = x0 + (2 * a) / 5;
    g.beginPath(); g.moveTo(0, -h); g.quadraticCurveTo(x0 * 1.07, -h * 0.74, x0, 0); g.quadraticCurveTo((x0 + x1) / 2, -h * 0.17, x1, 0); g.quadraticCurveTo(x1 * 1.07, -h * 0.74, 0, -h); g.closePath(); g.fillStyle = i % 2 ? '#ffffff' : '#e63946'; g.fill(); g.stroke(); }
};
/** the rocket's way: up out of the box, a wait, across to the right-hand side, a corkscrew up it, and gone behind the garland */
const rocketAt = (tau: number, W: number, H: number, xL: number): [number, number] => {
  const hy = H - 112; if (tau < 500) return [xL, mix(H - 44, hy, over(cl(tau / 500)))];
  if (tau < 1200) return [xL + sin(tau / 37) * 1.6 * seg(tau, 700, 1200), hy + sin(tau / 29) * 1.6 * seg(tau, 700, 1200)];
  const xr = W * 0.825, y1 = H * 0.62, y2 = H * 0.17;
  if (tau < 2100) { const u = (tau - 1200) / 900; return [mix(xL, xr, io(u)), mix(hy, y1, u ** 1.35)]; }
  if (tau < 3700) { const v = (tau - 2100) / 1600; return [xr + 68 * sin(v * TAU * 1.5) * io(min(1, v * 3.2)), mix(y1, y2, v)]; }
  return [xr, y2 - 0.6 * (tau - 3700)];
};
interface Sky { fx: Fx[]; prev: number; tp: number; tb: number; tj: number; onSpring: boolean; cX: number; cY: number; bX: number; bY: number; jX: number; jY: number }
const sky = act<Sky>({
  id: 'xd-sky', kind: 'xmas', days: ['xmas'], modes: ['art'], ms: SK.MS, phone: false,
  start: (s) => { warm(s, [SKBOX, SKLID, ROCKET]); const seed = reseed(); return { fx: [], prev: -1, tp: -1e9, tb: -1e9, tj: -1e9, onSpring: (seed & 1) === 1, cX: NaN, cY: 0, bX: NaN, bY: 0, jX: NaN, jY: 0 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), k = s.k, W = s.w / k, H = s.h / k, was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { LAND, POP, GO, BZ, L, A } = SK; st.prev = t;
    g.scale(k, k);
    const u = seg(t, 0, LAND), xL = W * 0.64, floor0 = H - 6, tau = t - POP, open = tau >= 0, top = 38 * BZ;
    /* ---- the box: down on its strings, on the edge, and at last off it ---- */
    const swing = (0.2 * sin(t / 520) + ring(t, st.tp, 0.011, 0.0022) * 0.42) * (1 - io(seg(u, 0.88, 1)));
    // the parachute's own way down: along the right-hand side, then in to where it lands
    const px = W * (0.81 + 0.028 * sin(u * 5.2) * (1 - io(seg(u, 0.7, 1))) - 0.17 * io(seg(u, 0.64, 1))), py = mix(-70, floor0, u * (1.14 - 0.14 * u)) - top - L;
    const [, hy, hair, hs] = travel(t, [[st.tb, 1, 360, 0, 0, 22], [GO, 1, 480, 0, 64, 46]], 0), gone = inE(seg(t, GO + 480, GO + 980));
    let bx = t < LAND ? px + L * sin(swing) : xL, by = t < LAND ? py + L * cos(swing) + top : floor0, brot = t < LAND ? -swing : 0, bsq = t >= LAND ? ring(t, LAND, 0.034, 0.009) * 0.2 + hs : 0;
    if (t >= LAND) { bx += t >= GO ? travel(t, [[GO, 1, 480, 0, 64, 46]], 0)[0] : 0; by += (t >= GO || t - st.tb < 360 ? hy : 0) + 230 * gone; brot += ring(t, st.tb, 0.05, 0.007) * 0.16 + (t > POP - 750 && !open ? sin(t / 27) * 0.035 * seg(t, POP - 750, POP) : 0) + (open && !st.onSpring ? -0.07 * hold(tau, 1250, 1500, 2900, 3200) : 0) + (hair ? -0.1 * cos(hair * PI) : 0) + 0.5 * gone; }
    st.bX = bx; st.bY = by - 24 * BZ;
    if (on(LAND)) fx(F, STAR, xL, floor0 - 4, 4, 150, GOLD, { fan: 1.2, life: 0.5, r: 5 });

    /* ---- the rocket, behind the box while it is still coming out of it ---- */
    const [rx, ry] = open ? rocketAt(tau, W, H, xL) : [NaN, 0], [r1x, r1y] = open ? rocketAt(tau - 30, W, H, xL) : [0, 0], rgo = tau >= 1200;
    const rocket = (): void => {
      if (!open || st.onSpring || ry < -90) return; const rr = rgo ? atan2(rx - r1x, -(ry - r1y)) : sin(tau / 33) * 0.05 * seg(tau, 700, 1200), burn = seg(tau, 650, 1200), len = (rgo ? 30 : 13 * burn) + 6 * sin(t / 23) + 3 * sin(t / 9);
      at(g, rx, ry, rr, () => {
        if (burn > 0) { g.lineJoin = 'round'; g.fillStyle = '#ff9f1a'; g.strokeStyle = '#a8430a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-6, 26); g.quadraticCurveTo(-9, 26 + len * 0.55, 0, 26 + len); g.quadraticCurveTo(9, 26 + len * 0.55, 6, 26); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff3a8'; g.beginPath(); g.moveTo(-3, 26); g.quadraticCurveTo(-4.5, 26 + len * 0.35, 0, 26 + len * 0.6); g.quadraticCurveTo(4.5, 26 + len * 0.35, 3, 26); g.closePath(); g.fill(); }
        put(s, ROCKET);
      }, 1.12);
      if (rgo && floor(t / 75) !== floor(was / 75)) fx(F, STAR, rx - sin(rr) * 44, ry + cos(rr) * 44, 1, 46, GOLD, { life: 0.6, r: 5.5, cap: 60 });
    };
    if (tau < 300) rocket();
    if (on(POP)) { fx(F, CONF, xL, floor0 - top - 6, 14, 330, PAPER, { fan: 1, life: 1.2, r: 5.5 }); fx(F, STAR, xL, floor0 - top - 6, 6, 330, GOLD, { fan: 1, life: 0.8, r: 6.5 }); }
    if (!st.onSpring && on(POP + 1200)) fx(F, STAR, xL, floor0 - top - 24, 7, 260, GOLD, { dir: PI / 2, fan: 1.1, life: 0.6, r: 6 });
    if (st.onSpring && on(POP + 1900)) fx(F, STAR, xL, floor0 - top - 104, 9, 300, [...GOLD, '#ff4d5e', '#2f8dff', '#1fae6a'], { fan: 1.3, life: 0.9, r: 6.5 });

    if (by < H + 120) at(g, bx, by, brot, () => {
      if (st.onSpring && open) {
        // a star on a spring: up with a wobble, once right round, then down into the box again
        const duck = inE(seg(tau, 2750, 3150)), hgt = max(0, 46 * boing(tau, 0, 0.017, 0.0032) + ring(t, st.tj, 0.02, 0.004) * 12) * (1 - duck), lean = ring(t, POP, 0.0105, 0.002) * 0.28 + ring(t, st.tj, 0.012, 0.003) * 0.3, turn = TAU * io(seg(tau, 1300, 1900)), glad = tau > 1900 && tau < 2750;
        const x1 = sin(lean) * hgt, y1 = -36 - cos(lean) * hgt, sx = x1 + sin(lean) * 19, sy = y1 - cos(lean) * 19 + 44 * duck, zz = 1 - 0.5 * duck;
        st.jX = bx + sx * BZ; st.jY = by + sy * BZ;
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? '#dfe5ee' : OUTL; g.lineWidth = pass ? 2.6 : 5.4; g.beginPath(); g.moveTo(0, -30); for (let j = 1; j <= 7; j++) { const q = j / 8, w = (j % 2 ? 8 : -8) * (0.5 + 0.5 * min(1, hgt / 40)); g.lineTo(x1 * q + cos(lean) * w, mix(-30, y1, q) + sin(lean) * w); } g.lineTo(x1, y1); g.stroke(); }
        at(g, sx, sy, lean * 0.6 + turn, () => {
          g.lineJoin = 'round'; starPath(g, 0, 0, 25, 0, 0.52); g.fillStyle = '#ffd23f'; g.fill(); g.strokeStyle = OUTL; g.lineWidth = 2.2; g.stroke();
          g.fillStyle = '#ff9f7a'; g.globalAlpha = 0.7; g.beginPath(); g.arc(-8.5, 4.5, 3, 0, TAU); g.arc(8.5, 4.5, 3, 0, TAU); g.fill(); g.globalAlpha = 1;
          eye(g, -5.5, -1.5, 2.9, glad ? 1 : blink(t, 3), 0.3, glad); eye(g, 5.5, -1.5, 2.9, glad ? 1 : blink(t, 3), 0.3, glad); smile(g, 0, 5, 10, glad ? 0.8 : 0.25);
        }, zz);
      }
      put(s, SKBOX); if (open) { g.fillStyle = '#5a0f1c'; g.strokeStyle = OUTL; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, -38, 22, 3.4, 0, 0, TAU); g.fill(); g.stroke(); }
      // the lid: on, until it is blown off, turning over, and away below the edge
      const v = seg(tau, 0, 1150); if (v < 1) put(s, SKLID, 52 * v, -38 - 4 * 150 * v * (1 - v) + 330 * v * v, v * 5.2);
    }, BZ * (1 + bsq), BZ * (1 - bsq));
    if (tau >= 300) rocket();

    /* ---- the parachute: full on the way down, then settling over the box, then blown off with the lid ---- */
    const down = io(seg(t, LAND, LAND + 950)), off = seg(tau, 0, 950), puff = ring(t, st.tp, 0.03, 0.006) * 0.16 + 0.03 * sin(t / 240);
    if (off < 1) {
      const cx = (t < LAND ? px : xL + 5 * down) + 96 * outE(off), cy = (t < LAND ? py : mix(floor0 - top - L, floor0 - 22 * BZ, down)) - 80 * hump(off) + 330 * off * off, tilt = (t < LAND ? swing * 0.55 : 0.1 * down) + off * 1.4 + (t > POP - 750 && !open ? sin(t / 27) * 0.03 * seg(t, POP - 750, POP) : 0);
      const ax = A * (1 + puff) * mix(1, 0.74, down), ah = SK.H * (1 + puff * 0.6) * mix(1, 0.66, down) * (1 + 0.14 * hump(seg(t, LAND, LAND + 500)));
      st.cX = cx; st.cY = cy - ah * 0.5;
      // the strings, slack once it is down
      const line = 1 - seg(t, LAND + 150, LAND + 600); if (line > 0) { const hx = bx - sin(brot) * -top, hyy = by - top * cos(brot); g.strokeStyle = OUTL; g.globalAlpha = 0.85 * line; g.lineWidth = 1.3; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 5; i++) { const lx = (-ax + (2 * ax * i) / 5), c = cos(tilt), sn = sin(tilt); g.moveTo(cx + lx * c, cy + lx * sn); g.quadraticCurveTo((cx + lx * c + hx) / 2 + lx * 0.12 * down, (cy + lx * sn + hyy) / 2 + 26 * down, hx, hyy); } g.stroke(); g.globalAlpha = 1; }
      g.globalAlpha = 1 - seg(off, 0.75, 1); at(g, cx, cy, tilt, () => canopy(g, ax, ah)); g.globalAlpha = 1;
    } else st.cX = NaN;
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const k = s.k, X = x / k, Y = y / k;
    if (!isNaN(st.cX) && t < SK.POP && t - st.tp > 500 && (near(X, Y, st.cX, st.cY, 84) || (t < SK.LAND && near(X, Y, st.bX, st.bY, 50)))) { st.tp = t; s.sound('pop'); return true; }
    if (st.onSpring && !isNaN(st.jX) && t > SK.POP + 400 && t < SK.POP + 2700 && t - st.tj > 420 && near(X, Y, st.jX, st.jY, 46)) { st.tj = t; s.sound('pop'); return true; }
    if (!isNaN(st.bX) && t >= SK.LAND && t < SK.GO && t - st.tb > 420 && near(X, Y, st.bX, st.bY, 52)) { st.tb = t; s.sound('pop'); return true; }
    return false;
  },
});

export const ACTS: Act<any>[] = [been, carols, cracker, pavlova, unwrap, beetles, sky];
