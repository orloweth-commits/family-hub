import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * Christmas Eve alone (days: ['xeve']): small surprises for the last evening before the day.
 * A plate left out and a quokka who cannot quite help itself; a letter that folds itself into a paper plane and flies to the star;
 * five stockings pegged on the wire of lights, one of them occupied; three kangaroos at sleigh practice; an elf with one small present.
 * A character is a puppet of separate drawings, each about its own joint (0, 0); one unit is one px at 1920 x 1080.
 * Every dice throw comes from the act's own seed (made in start), so nothing here calls Math.random while drawing.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
/** an act, with the type of what it keeps worked out from `start` */
const act = <S>(a: Act<S>): Act<S> => a;

/* ---------------- timing ---------------- */
const { PI, sin, cos, abs, min, max, floor, exp, atan2 } = Math, TAU = PI * 2;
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
/** one hop on the spot from t0: how high (minus is up) and the squash */
const hop = (t: number, t0: number, ms = 420, h = 40): [number, number] => {
  const q = (t - t0) / ms; if (q < 0 || t0 < 0) return [0, 0]; if (q >= 1) return [0, 0.14 * exp((-(q - 1) * ms) / 110)];
  const a = cl((q - 0.18) / 0.82); return [-h * sin(a * PI), q < 0.18 ? sin((q / 0.18) * PI) * 0.12 : -sin(a * PI) * 0.07];
};

/* ---------------- drawing ---------------- */
interface Part { id: string; x: number; y: number; w: number; h: number; svg: string }
const part = (id: string, x: number, y: number, w: number, h: number, svg: string): Part => ({ id: `ev-${id}`, x, y, w, h, svg });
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

/* ---------------- puffs, sparks and crumbs: throwaway bits, in the act's own units ---------------- */
const PUFF = 0, SPARK = 1, CRUMB = 2;
interface Fx { k: number; x: number; y: number; vx: number; vy: number; a: number; life: number; r: number; c: string; rot: number; vr: number }
const GOLD = ['#ffc21a', '#ffdf6b', '#ff9f1a', '#fff3b8'], BISCUIT = ['#d99a52', '#c58440', '#e8b877', '#4a2a14'], MIST = ['#ffffff', '#eef3f8'];
const fx = (to: Fx[], R: () => number, k: number, x: number, y: number, n: number, speed: number, cols: readonly string[], o: { dir?: number; fan?: number; life?: number; r?: number; cap?: number } = {}): void => {
  for (let i = 0; i < n && to.length < (o.cap ?? 120); i++) { const a = (o.dir ?? -PI / 2) + (R() * 2 - 1) * (o.fan ?? PI), v = speed * (0.35 + 0.65 * R());
    to.push({ k, x, y, vx: cos(a) * v, vy: sin(a) * v, a: 0, life: (o.life ?? 0.8) * (0.7 + 0.45 * R()), r: (o.r ?? 6) * (0.7 + 0.55 * R()), c: cols[floor(R() * cols.length) % cols.length], rot: R() * TAU, vr: R() * 16 - 8 }); }
};
/** `floorY`: crumbs come to rest on it */
const drawFx = (g: G, list: Fx[], dt: number, floorY = 1e9): void => {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]; p.a += dt; if (p.a >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
    const u = p.a / p.life;
    if (p.k === PUFF) { const d = exp(-3.4 * dt); p.vx *= d; p.vy = p.vy * d - 16 * dt; }
    else if (p.k === SPARK) { const d = exp(-2.4 * dt); p.vx *= d; p.vy = p.vy * d + 200 * dt; }
    else { p.vy += 1100 * dt; if (p.y >= floorY && p.vy > 0) { p.y = floorY; p.vy = 0; p.vx *= 0.6; p.vr = 0; } }
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; g.fillStyle = p.c;
    if (p.k === PUFF) { g.globalAlpha = (1 - u) * 0.6; g.beginPath(); g.arc(p.x, p.y, p.r * (0.55 + u * 1.1), 0, TAU); g.fill(); }
    else if (p.k === SPARK) { g.globalAlpha = min(1, (1 - u) * 2.2); twinkle(g, p.x, p.y, p.r * (1.15 - u * 0.6)); }
    else { g.globalAlpha = min(1, (1 - u) * 3); g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * 0.7, p.rot, 0, TAU); g.fill(); }
  }
  g.globalAlpha = 1;
};
/** a soft shadow on the floor */
const shade = (g: G, x: number, w: number, up = 0, a = 0.16): void => { const f = 1 / (1 + up / 140); g.fillStyle = `rgba(40,30,60,${(a * f).toFixed(3)})`; g.beginPath(); g.ellipse(x, 1, w * (0.6 + 0.4 * f), 5 * f + 1.5, 0, 0, TAU); g.fill(); };

/* ================================================================== *
 * The cast
 * ================================================================== */
/* ---------------- a quokka, about 105 tall, half turned to us, in a red hat for the night ---------------- */
const QE = '#5f3b1f';
const Q_TAIL = part('qtail', -58, -26, 48, 30, `<path d="M-16 -18 C-34 -16 -51 -9 -54 -3 C-43 2 -28 0 -14 -6Z" fill="#8a5a36" stroke="${QE}" stroke-width="1.600" stroke-linejoin="round"/>`);
const Q_FOOT = part('qfoot', -14, -12, 36, 15, `<ellipse cx="4" cy="-5" rx="15" ry="5.500" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/>`);
const Q_BODY = part('qbody', -36, -64, 72, 70, `<path d="M-25 -2 C-33 -22 -27 -50 -2 -58 C24 -52 32 -24 26 -2 C14 5 -14 5 -25 -2Z" fill="#a9743f" stroke="${QE}" stroke-width="1.600"/><path d="M1 -46 C17 -42 23 -22 19 -6 C9 0 -7 0 -13 -6 C-17 -24 -11 -42 1 -46Z" fill="#e3c298"/>`);
const Q_HEAD = part('qhead', -38, -60, 80, 66, `<ellipse cx="2" cy="-26" rx="31" ry="27" fill="#a9743f" stroke="${QE}" stroke-width="1.600"/><ellipse cx="9" cy="-15" rx="21" ry="14.500" fill="#dbb587"/><ellipse cx="17" cy="-22" rx="6.500" ry="4.600" fill="#2b1a10"/><ellipse cx="15.500" cy="-23.500" rx="2" ry="1.200" fill="#fff" opacity=".8"/><circle cx="-10" cy="-13" r="5.500" fill="#ff8f7a" opacity=".55"/><circle cx="31" cy="-14" r="4.500" fill="#ff8f7a" opacity=".55"/>`);
const Q_EAR = part('qear', -14, -14, 28, 28, `<circle r="11.500" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/><circle cx="1" cy="1" r="6.500" fill="#e9b7a0"/>`);
const Q_ARM = part('qarm', -9, -8, 18, 42, `<path d="M-6 -2 C-7 10 -6 18 -4 23 C0 30 6 29 6.500 23 L7 -1 C5 -7 -5 -7 -6 -2Z" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/><circle cx="1" cy="25" r="6" fill="#a9743f" stroke="${QE}" stroke-width="1.400"/>`);
const Q_HAT = part('qhat', -40, -36, 66, 44, `<path d="M19 -4 C18 -20 6 -31 -8 -29 C-20 -27 -29 -19 -31 -9 L-25 -8 C-23 -15 -17 -19 -11 -18 C-15 -14 -17 -9 -18 -4 C-8 -9 8 -9 19 -4Z" fill="#e63946" stroke="#9c1f2b" stroke-width="1.600" stroke-linejoin="round"/><path d="M8 -24 C13 -20 16 -14 17 -8" stroke="#ff7a85" stroke-width="2.600" fill="none" stroke-linecap="round"/><circle cx="-29" cy="-6" r="6.500" fill="#fff" stroke="#b9c6d6" stroke-width="1.400"/><path d="M-21 -6 C-10 -13 10 -13 21 -6 C24 -2 23 3 20 4 C8 -3 -8 -3 -20 4 C-23 3 -24 -2 -21 -6Z" fill="#fff" stroke="#b9c6d6" stroke-width="1.400" stroke-linejoin="round"/>`);
interface QkO { ph?: number; step?: number; lean?: number; head?: number; open?: number; happy?: boolean; mouth?: number; look?: number; armN: number; armF: number; hatR?: number; ear?: number; near?: () => void; tail?: number; brow?: number }
const quok = (s: Stage, t: number, o: QkO): void => {
  const g = s.g, st = o.step ?? 0, ph = o.ph ?? 0, a = sin(ph), bob = abs(a) * 3 * st;
  put(s, Q_TAIL, 0, -bob * 0.5, (o.tail ?? 0) + a * 0.12 * st);
  put(s, Q_FOOT, 13 + a * 7 * st, 1 - max(0, -a) * 7 * st, -max(0, -a) * 0.3 * st);
  at(g, 0, -bob, (o.lean ?? 0) + a * 0.05 * st, () => {
    put(s, Q_ARM, 17, -45, o.armF);
    put(s, Q_BODY);
    at(g, 1, -52, o.head ?? 0, () => {
      const e = o.ear ?? 0; put(s, Q_EAR, -20, -46 + e * 3, -e * 0.5); put(s, Q_EAR, 23, -48 + e * 3, e * 0.5); put(s, Q_HEAD);
      const op = o.open ?? blink(t, 5), lx = o.look ?? 0;
      eye(g, -5 + lx * 2, -31, 4.8, op, 0.3 + lx * 0.3, o.happy); eye(g, 22 + lx * 2, -32, 4.4, op, 0.3 + lx * 0.3, o.happy);
      if (o.brow) { const b = o.brow; g.strokeStyle = INK; g.lineWidth = 2; g.lineCap = 'round'; g.globalAlpha = min(1, b * 2); g.beginPath(); g.moveTo(-11, -38.5 + b); g.lineTo(-2, -39.5 - b * 2.5); g.moveTo(18, -40.5 - b * 2.5); g.lineTo(27, -39.5 + b); g.stroke(); g.globalAlpha = 1; }
      smile(g, 16, -12, 17, o.mouth ?? 0);
      put(s, Q_HAT, 2, -47, -0.1 + (o.hatR ?? 0));
    });
  });
  put(s, Q_FOOT, -7 - a * 7 * st, 2 - max(0, a) * 7 * st, -max(0, a) * 0.3 * st);
  at(g, 0, -bob, (o.lean ?? 0) + a * 0.05 * st, () => at(g, -12, -43, o.armN, () => { if (o.near) at(g, 1, 25, 0, o.near); put(s, Q_ARM); }));
};
/** where the near paw is in the quokka's own units, standing still */
const qPaw = (lean: number, arm: number): [number, number] => { const x = -12 + cos(arm) - 25 * sin(arm), y = -43 + sin(arm) + 25 * cos(arm); return [x * cos(lean) - y * sin(lean), x * sin(lean) + y * cos(lean)]; };
const QUOK_ALL: readonly Part[] = [Q_TAIL, Q_FOOT, Q_BODY, Q_HEAD, Q_EAR, Q_ARM, Q_HAT];

/* ---------------- what was left out for the night's visitor ---------------- */
const TABLE = part('table', -92, -36, 184, 40, `<rect x="-72" y="-24" width="11" height="25" rx="3" fill="#9a6a3c" stroke="${QE}" stroke-width="1.600"/><rect x="61" y="-24" width="11" height="25" rx="3" fill="#9a6a3c" stroke="${QE}" stroke-width="1.600"/><rect x="-88" y="-31" width="176" height="9" rx="4" fill="#c58d52" stroke="${QE}" stroke-width="1.600"/><path d="M-64 -33 H64 V-16 q-8 9 -16 0 q-8 9 -16 0 q-8 9 -16 0 q-8 9 -16 0 q-8 9 -16 0 q-8 9 -16 0 q-8 9 -16 0 q-8 9 -16 0Z" fill="#e63946" stroke="#9c1f2b" stroke-width="1.600" stroke-linejoin="round"/><path d="M-48 -32 V-13 M-16 -32 V-13 M16 -32 V-13 M48 -32 V-13" stroke="#fff" stroke-width="6" opacity=".5"/><path d="M-63 -25 H63" stroke="#fff" stroke-width="3.500" opacity=".4"/>`);
const MILK = part('milk', -15, -46, 30, 48, `<path d="M-11.500 -43 L-9.500 -3 C-9.500 1 9.500 1 9.500 -3 L11.500 -43Z" fill="#e8f3fb" fill-opacity=".75" stroke="#7d9bb5" stroke-width="1.600" stroke-linejoin="round"/><path d="M-10.700 -31 L-9.300 -4 C-9 -1 9 -1 9.300 -4 L10.700 -31Z" fill="#fff"/><path d="M5.500 -29 L4.800 -5" stroke="#d5e1ec" stroke-width="3.400" stroke-linecap="round"/><ellipse cx="0" cy="-31" rx="10.700" ry="2.600" fill="#f6f9fc" stroke="#c9d6e2" stroke-width="1"/><ellipse cx="0" cy="-43" rx="11.500" ry="2.600" fill="none" stroke="#7d9bb5" stroke-width="1.400"/><path d="M-7.500 -39 L-6.500 -34" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>`);
const PLATE = part('plate', -34, -10, 68, 15, `<ellipse cx="0" cy="-3" rx="32" ry="6" fill="#f7f9fc" stroke="#8fa5bb" stroke-width="1.600"/><ellipse cx="0" cy="-3.600" rx="21" ry="3.200" fill="#e3ebf3"/>`);
const CHIPS = `<circle cx="-4" cy="-2" r="2.600" fill="#4a2a14"/><circle cx="-7" cy="5.500" r="2" fill="#4a2a14"/><circle cx="-1.500" cy="7" r="1.800" fill="#4a2a14"/><circle cx="-6" cy="-7.500" r="1.700" fill="#4a2a14"/>`;
const COOKIE = part('cookie', -14, -14, 28, 28, `<circle r="12" fill="#d99a52" stroke="#8a5a2b" stroke-width="1.600"/><path d="M-8 -5.500 C-5 -9.500 2 -10.500 6.500 -8" stroke="#f0c486" stroke-width="2.400" fill="none" stroke-linecap="round"/>${CHIPS}<circle cx="5" cy="-3.500" r="2.300" fill="#4a2a14"/><circle cx="4.500" cy="5" r="2.500" fill="#4a2a14"/>`);
const HALF = part('half', -14, -14, 28, 28, `<path d="M1 -12 A12 12 0 0 0 2 11.800 Q-2.500 9 2.500 6 Q-1.500 3 3 0 Q-1.500 -3 2.500 -6 Q-2 -9 1 -12Z" fill="#d99a52" stroke="#8a5a2b" stroke-width="1.600" stroke-linejoin="round"/><path d="M-8 -5.500 C-6 -8.500 -3 -10 -1 -10.300" stroke="#f0c486" stroke-width="2.400" fill="none" stroke-linecap="round"/>${CHIPS}`);
const CARROT = part('carrot', -42, -13, 68, 26, `<path d="M-19 -2 C-28 -11 -35 -10 -39 -6 C-33 -5 -27 -3 -21 0 C-31 0 -37 3 -39 8 C-31 9 -24 6 -19 2Z" fill="#3fae5a" stroke="#1f7a3a" stroke-width="1.400" stroke-linejoin="round"/><path d="M-18 -7.500 C-4 -9.500 14 -4 23 0 C14 4 -4 9.500 -18 7.500 C-22.500 4 -22.500 -4 -18 -7.500Z" fill="#f58a1f" stroke="#b85a0a" stroke-width="1.600" stroke-linejoin="round"/><path d="M-9 -7 v4.500 M-1 -1 v5.500 M8 -4 v3.500" stroke="#c96a10" stroke-width="1.600" stroke-linecap="round"/><path d="M-15 -4 C-8 -6 0 -5 8 -2.500" stroke="#ffb45e" stroke-width="2" fill="none" stroke-linecap="round"/>`);

/* ================================================================== *
 * 1. One for the quokka (a bottom corner of a page)
 *    Milk, three biscuits and a carrot wait on a low table. A quokka tiptoes past, smells them, turns back, takes ONE,
 *    bites, is sorry, and puts the half back before scampering off. Touch the plate: crumbs. Touch the glass: it rocks and
 *    a few drops jump out. Touch the quokka: it jumps.
 * ================================================================== */
const CO = { QS: 1.12, STOP: 212, IN0: 700, STEPS: 7, SMS: 330, TURN: 3250, SNIFF: 3700, PEEK: 4900, REACH: 5600, GRAB: 6100, BITE: 6950, SORRY: 8400, BACK: 9500, DOWN: 10150, GO: 10950, GSTEPS: 7, GMS: 200, FOLD: 13300, MS: 14000,
  /** the pose of the reach: lean and near arm */ RL: 0.42, RA: -1.62 } as const;
/** where the top biscuit lies: exactly where the reaching paw comes down */
const CO_PAW = qPaw(CO.RL, CO.RA), CO_CX = CO.STOP - CO_PAW[0] * CO.QS, CO_CY = CO_PAW[1] * CO.QS, CO_TX = CO_CX - 62, CO_TOP = CO_CY + 9;
interface Ck { R: () => number; fx: Fx[]; prev: number; flip: boolean; hop: number; jig: number; milk: number; qx: number }
const cookies = act<Ck>({
  id: 'ev-cookies', kind: 'xmas', days: ['xeve'], modes: ['page'], ms: CO.MS, weight: 1.3, phone: false,
  start: (s) => { warm(s, [...QUOK_ALL, TABLE, MILK, PLATE, COOKIE, HALF, CARROT]); const seed = floor(Math.random() * 1e9); return { R: dice(seed), fx: [], prev: -1, flip: seed % 2 === 1, hop: -1, jig: -1e9, milk: -1e9, qx: -200 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s); ground(s, st.flip); const was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, R = st.R; st.prev = t;
    const { QS, STOP, IN0, STEPS, SMS, TURN, SNIFF, PEEK, REACH, GRAB, BITE, SORRY, BACK, DOWN, GO, GSTEPS, GMS, FOLD } = CO;
    const held = t >= GRAB && t < DOWN, bitten = t >= BITE;

    /* ---- the table and what is on it ---- */
    const z = boing(t, 80, 0.015, 0.006) * (1 + 0.07 * hump(seg(t, FOLD - 220, FOLD))) * (1 - inE(seg(t, FOLD, CO.MS - 120))), jig = ring(t, st.jig, 0.03, 0.006), dy = CO_TOP + 31;
    const still = (): void => {
      if (z <= 0.01) return;
      at(g, CO_TX, 0, 0, () => {
        put(s, TABLE, 0, dy);
        at(g, -58, CO_TOP - 1, ring(t, 420, 0.02, 0.005) * 0.05 + ring(t, st.milk, 0.028, 0.005) * 0.14, () => put(s, MILK), 1, 1 + ring(t, 420, 0.024, 0.006) * 0.05 + abs(ring(t, st.milk, 0.028, 0.006)) * 0.06);
        put(s, CARROT, 2, CO_TOP - 9 - abs(jig) * 3, 0.06 + ring(t, 520, 0.02, 0.006) * 0.12 + jig * 0.1);
        put(s, PLATE, 44, CO_TOP + 1);
        put(s, COOKIE, 25, CO_TOP - 9 - abs(jig) * 5, -0.3 + jig * 0.3, 1, 0.56); put(s, COOKIE, 45, CO_TOP - 10 - abs(jig) * 7, 0.5 - jig * 0.3, 1, 0.56);
        if (!held) { const pat = t >= DOWN ? abs(ring(t, DOWN, 0.03, 0.01)) * 0.25 : 0; put(s, bitten ? HALF : COOKIE, 62, CO_CY - abs(jig) * 9, (bitten ? 0.25 : 0.15) + jig * 0.4, 1 + pat, 0.6 - pat * 0.5); }
      }, z, z);
      if (t > 500 && t < 1500) { g.fillStyle = '#fff'; g.globalAlpha = hump(seg(t, 500, 1300)); twinkle(g, CO_TX - 66, CO_TOP - 44, 9 * hump(seg(t, 500, 1300))); g.globalAlpha = 1; }
    };

    /* ---- the quokka (it passes behind the table) ---- */
    if (z > 0.01) shade(g, CO_TX, 92 * z, 0, 0.13);
    const walkIn = cl((t - IN0) / SMS, 0, STEPS), wi = floor(walkIn), wu = io(cl((walkIn - wi) / 0.78)), walkOut = cl((t - GO) / GMS, 0, GSTEPS), wo = floor(walkOut), ou = io(walkOut - wo);
    let qx = mix(-78, STOP, (wi + wu) / STEPS), ph = PI * (wi + wu), step = t > IN0 && walkIn < STEPS ? 1.25 : 0, face = 1 - 2 * io(seg(t, TURN, TURN + 200));
    if (t >= GO) { qx = mix(STOP, -96, (wo + ou) / GSTEPS); ph = PI * (wo + ou); step = walkOut < GSTEPS ? 1.5 : 0; }
    st.qx = qx;
    const sneaking = step > 0 && t < GO, tip = sneaking ? hump((walkIn - wi) / 0.78) : 0;
    let lean = sneaking ? -0.14 + 0.07 * tip : 0, armN = sneaking ? -1.05 + 0.3 * sin(ph) : 0.12, armF = sneaking ? -1.25 - 0.3 * sin(ph) : -0.1, head = 0, mouth = 0.1, happy = false, look = sneaking ? sin(t / 300) : 0.3, ear = 0, brow = 0, open: number | undefined, sq = 0, hatR = sneaking ? -tip * 0.12 : 0;
    let [qy, hsq] = hop(t, st.hop); sq += hsq; qy -= tip * 8; if (sneaking) sq -= tip * 0.05;
    /* the smell reaches it as it passes: a look back over the shoulder, then it stops dead */
    const whiff = hold(t, IN0 + SMS * 4.3, IN0 + SMS * 5, TURN, TURN + 200); if (whiff > 0) { head += -0.16 * whiff; look = mix(look, -1, whiff); ear -= 0.8 * whiff; }
    if (t >= IN0 + SMS * STEPS && t < GO) {
      const stopped = t - (IN0 + SMS * STEPS); sq += ring(stopped, 0, 0.03, 0.008) * 0.06; hatR += ring(stopped, 0, 0.025, 0.006) * 0.25;
      /* the turn: a squash through the middle of it */
      sq += hump(seg(t, TURN, TURN + 300)) * 0.08; hatR += ring(t, TURN + 300, 0.025, 0.006) * 0.3;
      /* sniffing: nose out, three little sniffs */
      const sn = hold(t, SNIFF, SNIFF + 300, PEEK - 150, PEEK + 100), sniff = sn * abs(sin((t - SNIFF) / 190 * PI)); lean += 0.2 * sn + 0.05 * sniff; head += -0.1 * sn - 0.1 * sniff; ear -= 0.7 * sn; look = mix(look, 0.9, sn);
      for (const T of [SNIFF + 290, SNIFF + 670, SNIFF + 1050]) if (on(T)) fx(F, R, PUFF, qx + face * QS * 46, -78 * QS, 2, 34, MIST, { dir: face > 0 ? -0.3 : PI + 0.3, fan: 0.5, life: 0.45, r: 4 });
      /* is anybody looking? */
      const pk = seg(t, PEEK, REACH); if (pk > 0 && pk < 1) { look = sin(pk * TAU * 1.5) * -1.1; head += sin(pk * TAU * 1.5) * -0.12; open = 1.2; }
      /* the reach, the lift, the bite */
      const reach = io(seg(t, REACH, GRAB)) * (1 - io(seg(t, GRAB + 80, GRAB + 520))), lift = io(seg(t, GRAB + 80, GRAB + 560)) * (1 - io(seg(t, DOWN + 330, DOWN + 700)));
      const wind = hold(t, BITE - 300, BITE - 90, BITE - 60, BITE + 10), chomp = hold(t, BITE - 60, BITE + 10, BITE + 120, BITE + 320), chew = hold(t, BITE + 150, BITE + 350, SORRY - 250, SORRY);
      const again = io(seg(t, BACK + 120, DOWN)) * (1 - io(seg(t, DOWN + 330, DOWN + 700))), pat = t >= DOWN && t < DOWN + 360 ? abs(sin(((t - DOWN) / 180) * PI)) : 0;
      lean = mix(lean, CO.RL, max(reach, again)); armN = mix(mix(mix(armN, CO.RA, reach), -2.02 + 0.12 * sin(t / 240), lift), CO.RA - 0.28 * pat, again);
      armF = mix(armF, -0.55, max(reach, again) * 0.8);
      if (t >= REACH && t < GRAB + 100) { look = 1; open = 1.15; ear -= 0.5; }
      head += -0.14 * wind + 0.2 * chomp; mouth = max(mouth, wind, chomp * 0.3);
      if (chew > 0) { happy = chew > 0.5; mouth = mix(mouth, 0.12 + 0.2 * abs(sin(t / 95)), chew); head += sin(t / 190) * 0.06 * chew; sq += sin(t / 95) * 0.025 * chew; hatR += sin(t / 190 - 0.8) * 0.1 * chew; }
      if (on(BITE)) { fx(F, R, CRUMB, qx + face * QS * 22, -66 * QS, 9, 150, BISCUIT, { dir: -PI / 2 - face * 0.5, fan: 1.1, life: 1.3, r: 2.4 }); s.sound('pop'); }
      /* sorry: it stops chewing, looks at the plate, at us, and its ears go down */
      const sorry = hold(t, SORRY, SORRY + 300, DOWN + 150, DOWN + 500);
      if (sorry > 0) { const u = seg(t, SORRY, BACK); brow = sorry * (1 - io(seg(t, DOWN - 100, DOWN + 200))); ear += 1.5 * sorry; head += 0.13 * sorry; mouth = mix(mouth, 0, sorry); look = mix(look, u < 0.45 ? 1 : u < 0.9 ? -0.9 : 1, sorry); if (t < BACK) open = 1.2; sq += hump(seg(t, SORRY, SORRY + 260)) * 0.07; hatR += 0.12 * sorry; }
      if (on(DOWN)) { fx(F, R, SPARK, CO_CX - 2, CO_CY - 10, 7, 150, GOLD, { life: 0.7, r: 6 }); s.sound('found'); }
      /* better: a nod, and a smile before it goes */
      const proud = hold(t, DOWN + 420, DOWN + 600, GO - 80, GO + 100); if (proud > 0) { happy = proud > 0.5; mouth = mix(mouth, 0.45, proud); head += sin(seg(t, DOWN + 450, GO - 100) * TAU) * 0.1 * proud; ear -= 0.3 * proud; }
    }
    if (t >= GO) { lean = 0.16; armN = -0.5 + 0.7 * sin(ph); armF = -0.5 - 0.7 * sin(ph); happy = true; mouth = 0.5; hatR = -0.2 + 0.1 * sin(ph * 2); qy -= abs(sin(ph)) * 7; }
    if (st.hop >= 0 && t - st.hop < 700) { open = 1.3; mouth = max(mouth, 0.7 * (1 - seg(t, st.hop + 300, st.hop + 700))); happy = false; ear -= 1; }
    if (qx > -90 && t > IN0 - 100) {
      shade(g, qx, 34 * QS, -qy);
      const inPaw = held ? (): void => put(s, bitten ? HALF : COOKIE, 1, 7, 0.4, 0.86) : undefined;
      at(g, qx, qy, 0, () => quok(s, t, { ph, step, lean, head, open, happy, mouth, look, armN, armF, hatR, ear, brow, near: inPaw, tail: sin(t / 260) * 0.08 }), face * QS * (1 + sq), QS * (1 - sq));
      still();
      /* a drop of worry beside its head */
      const w = seg(t, SORRY + 150, SORRY + 1000); if (w > 0 && w < 1) { const wx = qx - face * QS * 36, wy = -92 * QS + 16 * inE(w); g.globalAlpha = min(1, (1 - w) * 3) * min(1, w * 6); g.fillStyle = '#6fc3ff'; g.beginPath(); g.moveTo(wx, wy - 8); g.quadraticCurveTo(wx + 6, wy + 2, wx, wy + 4); g.quadraticCurveTo(wx - 6, wy + 2, wx, wy - 8); g.fill(); g.globalAlpha = 1; }
    }
    else still();
    drawFx(g, F, dt, -1);
  },
  tap(s, x, y, t, st) {
    const [fx0, fy0] = toFloor(s, x, y, st.flip); if (t > CO.FOLD) return false;
    if (near(fx0, fy0, st.qx, -58 * CO.QS, 68) && t > CO.IN0 && t < CO.GO + CO.GSTEPS * CO.GMS) { st.hop = t; fx(st.fx, st.R, SPARK, st.qx, -110 * CO.QS, 6, 170, GOLD, { life: 0.6, r: 6 }); s.sound('pop'); return true; }
    if (near(fx0, fy0, CO_TX - 58, CO_TOP - 24, 40)) { st.milk = t; fx(st.fx, st.R, CRUMB, CO_TX - 58, CO_TOP - 46, 6, 150, MIST, { fan: 0.7, life: 0.9, r: 2.6 }); s.sound('pop'); return true; }
    if (near(fx0, fy0, CO_TX + 30, CO_TOP - 8, 74)) {
      st.jig = t; fx(st.fx, st.R, CRUMB, CO_TX + 46, CO_TOP - 12, 12, 210, BISCUIT, { fan: 1.2, life: 1.4, r: 2.6 }); s.sound('pop');
      if (t > CO.IN0 + CO.SMS * CO.STEPS && t < CO.GO && !(t > CO.GRAB - 500 && t < CO.BITE + 300)) st.hop = t;
      return true;
    }
    return false;
  },
});

/* ================================================================== *
 * 2. The letter that flies itself (along the top of a page, or over a picture)
 *    A letter pops up, folds its corners, folds in half, opens its wings, leans back and goes: a dip, one loop, and away
 *    to the star, which answers. Touch the plane: it rolls. Touch the star: it flares.
 * ================================================================== */
const PL = { F1: 800, F2: 1400, OPEN: 1950, ANT: 2400, GO: 2850, LOOP: 3650, EXIT: 4950, HOME: 6500, FADE: 8700, MS: 9500, R: 52, SX: 476, SY: -24, LZ: 1.2, PZ: 1.4 } as const;
const TRAIL = ['#ffc21a', '#ffb000', '#ff9f1a', '#ffd84d', '#fff3b8'];
const cub = (a: number, b: number, c: number, d: number, u: number): number => { const v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d; };
const dcub = (a: number, b: number, c: number, d: number, u: number): number => { const v = 1 - u; return 3 * v * v * (b - a) + 6 * v * u * (c - b) + 3 * u * u * (d - c); };
/** the plane on its way, about where the letter was: x, y, heading, size, how solid */
const planeAt = (t: number): [number, number, number, number, number] => {
  const { ANT, GO, LOOP, EXIT, HOME, R, SX, SY } = PL, bx = 196, by = 96;
  if (t < GO) { const p = io(seg(t, ANT, GO - 120)); return [-24 * p, 3 * p, -0.24 * p, 1, 1]; }
  if (t < LOOP) { const u = seg(t, GO, LOOP) ** 1.45, xs = [-24, 62, bx - 74, bx] as const, ys = [3, -18, by, by] as const; return [cub(...xs, u), cub(...ys, u), atan2(dcub(...ys, u), dcub(...xs, u)), 1, 1]; }
  if (t < EXIT) { const l = seg(t, LOOP, EXIT), th = PI / 2 - TAU * (l + 0.055 * sin(TAU * l)); return [bx + R * cos(th), by - R + R * sin(th), atan2(-cos(th), sin(th)), 1, 1]; }
  const e = seg(t, EXIT, HOME), u = (1 - (1 - e) ** 1.8) * 0.999, xs = [bx, bx + 96, SX - 96, SX] as const, ys = [by, by, SY + 62, SY] as const;
  return [cub(...xs, u), cub(...ys, u), atan2(dcub(...ys, u), dcub(...xs, u)), mix(1, 0.24, e ** 1.5), 1 - seg(t, HOME - 200, HOME)];
};
/** the folded plane, nose to the right at 0, 0 */
const plane = (g: G, t: number, sy = 1): void => {
  const f = sin(t / 85) * 1.1; g.lineJoin = 'round'; g.lineWidth = 1.5; g.strokeStyle = '#7d93aa';
  const tri = (c: string, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void => { g.fillStyle = c; g.beginPath(); g.moveTo(x1, y1 * sy); g.lineTo(x2, y2 * sy); g.lineTo(x3, y3 * sy); g.closePath(); g.fill(); g.stroke(); };
  tri('#e4ecf4', 28, 0, -26, -13 + f, -17, 0); tri('#bfcddb', 28, 0, -15, 1, -13, 11); tri('#ffffff', 28, 0, -17, 0, -28, 7 - f);
  g.fillStyle = '#e63946'; g.beginPath(); const hx = -12, hy = 3.2 * sy, r = 2.6; g.moveTo(hx, hy + r * 0.9 * sy); g.bezierCurveTo(hx - r * 1.6, hy - r * 0.2 * sy, hx - r * 0.7, hy - r * 1.3 * sy, hx, hy - r * 0.4 * sy); g.bezierCurveTo(hx + r * 0.7, hy - r * 1.3 * sy, hx + r * 1.6, hy - r * 0.2 * sy, hx, hy + r * 0.9 * sy); g.fill();
};
const heart = (g: G, x: number, y: number, r: number): void => { g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.9, y - r * 0.3, x - r * 0.8, y - r * 1.5, x, y - r * 0.45); g.bezierCurveTo(x + r * 0.8, y - r * 1.5, x + r * 1.9, y - r * 0.3, x, y + r); g.fill(); };
/** the sheet, about its middle: `c1`, `c2` how far each top corner has folded in (0 to 1) */
const sheet = (g: G, c1: number, c2: number, ink = 1): void => {
  const a = 30, b = 40; g.lineJoin = 'round'; g.lineWidth = 1.5; g.strokeStyle = '#8fa3b8';
  g.fillStyle = '#fffdf6'; g.beginPath(); g.moveTo(c1 > 0 ? 0 : -a, -b); g.lineTo(c2 > 0 ? 0 : a, -b); if (c2 > 0) g.lineTo(a, -b + a); g.lineTo(a, b); g.lineTo(-a, b); if (c1 > 0) g.lineTo(-a, -b + a); g.closePath(); g.fill(); g.stroke();
  /* what a small hand drew for the reader: a tree, a star, a heart and two wavy lines (no writing) */
  if (ink > 0.02) { const al = g.globalAlpha; g.globalAlpha = al * ink;
  g.fillStyle = '#2f9e58'; g.beginPath(); g.moveTo(-12, 2); g.lineTo(-4, 18); g.lineTo(-20, 18); g.closePath(); g.fill(); g.fillStyle = '#8a5a2b'; g.fillRect(-13.5, 18, 3, 5);
  g.fillStyle = '#ffc21a'; twinkle(g, -12, -1, 5); g.fillStyle = '#e63946'; heart(g, 12, 12, 6);
  g.strokeStyle = '#9fb4cc'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); for (const y of [29, 34]) { g.moveTo(-20, y); g.bezierCurveTo(-10, y - 4, -4, y + 4, 4, y); g.bezierCurveTo(10, y - 3, 14, y + 3, 20, y); } g.stroke(); g.globalAlpha = al; }
  g.strokeStyle = '#8fa3b8'; g.lineWidth = 1.5;
  for (const [c, d] of [[c1, -1], [c2, 1]] as const) if (c > 0) { const px = mix(d * a, 0, c), py = mix(-b, -b + a, c); g.fillStyle = c < 0.5 ? '#fffdf6' : '#e3eaf2'; g.beginPath(); g.moveTo(0, -b); g.lineTo(d * a, -b + a); g.lineTo(px, py); g.closePath(); g.fill(); g.stroke(); }
};
interface Pl { prev: number; R: () => number; tw: { x: number; y: number; b: number; r: number; c: string }[]; roll: number; flare: number; wig: number; px: number; py: number; ox: number }
const letter = act<Pl>({
  id: 'ev-letter', kind: 'xmas', days: ['xeve'], modes: ['page', 'art'], ms: PL.MS, phone: false,
  start: (s) => ({ prev: -1, R: dice(floor(Math.random() * 1e9)), tw: [], roll: -1e9, flare: -1e9, wig: -1e9, px: 0, py: 0, ox: (s.w / s.k) * 0.588 }),
  draw(s, t, st) {
    const g = s.g, { F1, F2, OPEN, GO, HOME, FADE, SX, SY } = PL, R = st.R, was = st.prev; st.prev = t; g.scale(s.k, s.k); g.translate(st.ox, 84);
    /* ---- the star it is for ---- */
    const sa = boing(t, 900, 0.012, 0.005) * (1 - io(seg(t, FADE, PL.MS - 100)));
    if (sa > 0.01) {
      const home = t >= HOME ? exp(-(t - HOME) * 0.0022) : 0, fl = max(0, exp(-(t - st.flare) * 0.004)) * (t >= st.flare ? 1 : 0), pulse = 1 + 0.1 * sin(t / 210) + 0.06 * sin(t / 83) + 0.9 * home * abs(cos((t - HOME) * 0.006)) + 0.7 * fl, r = 15 * sa * pulse;
      const halo = g.createRadialGradient(SX, SY, 0, SX, SY, r * 2.6); halo.addColorStop(0, 'rgba(255,226,120,.75)'); halo.addColorStop(0.45, 'rgba(255,205,70,.28)'); halo.addColorStop(1, 'rgba(255,205,70,0)');
      g.fillStyle = halo; g.beginPath(); g.arc(SX, SY, r * 2.6, 0, TAU); g.fill();
      at(g, SX, SY, PI / 4 + sin(t / 900) * 0.1, () => { g.fillStyle = '#ffdf6b'; twinkle(g, 0, 0, r * 0.72); });
      at(g, SX, SY, sin(t / 900) * 0.1, () => { g.fillStyle = '#ffc21a'; g.strokeStyle = '#d98f00'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -r * 1.75); g.quadraticCurveTo(r * 0.14, -r * 0.14, r * 1.3, 0); g.quadraticCurveTo(r * 0.14, r * 0.14, 0, r * 1.75); g.quadraticCurveTo(-r * 0.14, r * 0.14, -r * 1.3, 0); g.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r * 1.75); g.fill(); g.stroke(); g.fillStyle = '#fffbe6'; twinkle(g, 0, 0, r * 0.55); });
    }
    /* ---- the dust it leaves ---- */
    const tw = st.tw; g.fillStyle = '#ffc21a';
    for (let i = tw.length - 1; i >= 0; i--) { const p = tw[i], u = (t - p.b) / 950; if (u >= 1) { tw[i] = tw[tw.length - 1]; tw.pop(); continue; } g.globalAlpha = min(1, (1 - u) * 1.6); g.fillStyle = p.c; twinkle(g, p.x, p.y + u * 16, p.r * (1 - u * 0.6) * (0.75 + 0.25 * sin(t / 60 + p.b))); }
    g.globalAlpha = 1;
    /* ---- the letter, then the plane ---- */
    if (t < OPEN + 120) {
      const pop = boing(t, 60, 0.013, 0.008), c1 = io(seg(t, F1, F1 + 420)), c2 = io(seg(t, F1 + 170, F1 + 590)), half = io(seg(t, F2, F2 + 520)), wig = ring(t, st.wig, 0.03, 0.006) * 0.25;
      const a = 1 - seg(t, OPEN, OPEN + 120); g.globalAlpha = a;
      at(g, 0, -6 * hump(seg(t, F2, F2 + 520)) + sin(t / 400) * 2 * (1 - half), mix(-0.5, 0.06, outE(seg(t, 0, 500))) + sin(t / 520) * 0.04 * (1 - half) + wig + (PI / 2 - 0.06) * half, () => sheet(g, c1, c2, 1 - seg(half, 0.1, 0.5)), PL.LZ * pop * mix(1, 0.07, half), PL.LZ * pop * mix(1, 0.86, half));
      g.globalAlpha = 1;
    }
    if (t >= OPEN - 40 && t < HOME) {
      const [x, y, ang, z, al] = planeAt(t), open = t < OPEN + 500 ? mix(0.08, 1, over(seg(t, OPEN - 40, OPEN + 420))) : 1, ro = seg(t, st.roll, st.roll + 620), spin = ro > 0 && ro < 1 ? cos(io(ro) * TAU) : 1;
      st.px = x; st.py = y; g.globalAlpha = al * seg(t, OPEN - 40, OPEN + 60);
      at(g, x, y, ang, () => plane(g, t, open * spin), z * PL.PZ, z * PL.PZ); g.globalAlpha = 1;
      if (t >= GO && tw.length < 70) { const n = z > 0.5 ? 2 : 1; for (let i = 0; i < n; i++) tw.push({ x: x - cos(ang) * 30 * z + (R() - 0.5) * 14, y: y - sin(ang) * 30 * z + (R() - 0.5) * 14, b: t - R() * 30, r: (4 + R() * 6.5) * mix(0.5, 1, z), c: TRAIL[floor(R() * 5) % 5] }); }
    }
    if (was < HOME && t >= HOME) { s.sound('found'); for (let i = 0; i < 12; i++) { const a = R() * TAU, d = 12 + R() * 34; tw.push({ x: SX + cos(a) * d, y: SY + sin(a) * d, b: t + R() * 200 - 100, r: 4 + R() * 6, c: i % 3 ? GOLD[i % 4] : '#ffffff' }); } }
  },
  tap(s, x, y, t, st) {
    const tx = x / s.k - st.ox, ty = y / s.k - 84;
    if (t > 900 && t < PL.FADE && near(tx, ty, PL.SX, PL.SY, 60)) { st.flare = t; for (let i = 0; i < 8; i++) { const a = st.R() * TAU, d = 16 + st.R() * 30; st.tw.push({ x: PL.SX + cos(a) * d, y: PL.SY + sin(a) * d, b: t, r: 4 + st.R() * 5, c: GOLD[i % 4] }); } s.sound('jingle'); return true; }
    if (t < PL.OPEN && near(tx, ty, 0, 0, 62)) { st.wig = t; s.sound('pop'); return true; }
    if (t >= PL.OPEN && t < PL.HOME - 300 && near(tx, ty, st.px, st.py, 78)) { st.roll = t; for (let i = 0; i < 8; i++) { const a = st.R() * TAU, d = 10 + st.R() * 26; st.tw.push({ x: st.px + cos(a) * d, y: st.py + sin(a) * d, b: t, r: 4 + st.R() * 5, c: GOLD[i % 4] }); } s.sound('pop'); return true; }
    return false;
  },
});

/* ================================================================== *
 * 3. Five stockings on the wire of lights (the top of a page)
 *    Each comes down and is pegged on, swings and settles. One of them wriggles: a ringtail's tail curls out, feels about
 *    and goes back in, and then two eyes look over the rim. Touch a stocking: it swings. Touch the full one: the eyes again.
 * ================================================================== */
const SOCK_D = 'M-12 12 L-12 40 C-12 52 -6 58 4 60 L18 62 C30 63 32 49 22 45 C16 43 12 39 12 33 L12 12Z';
const sock = (id: string, main: string, dark: string, deco: string): Part => part(`sock${id}`, -19, -3, 54, 70, `<path d="${SOCK_D}" fill="${main}"/>${deco}<path d="M19 62 C30 63 32 49 22 45 C25 50 24 58 19 62Z M-12 41 C-12 51 -7 57 1 59.500 C-2 53 -6 46 -12 41Z" fill="#fff" opacity=".92"/><path d="${SOCK_D}" fill="none" stroke="${dark}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-8 17 L-8 37" stroke="#fff" stroke-width="2.400" stroke-linecap="round" opacity=".35"/><path d="M-16 4 C-16 -2 16 -2 16 4 L16 11 C16 17 -16 17 -16 11Z" fill="#fff" stroke="#b3c1d1" stroke-width="1.400"/><path d="M-10 11.500 H10" stroke="#dfe7ef" stroke-width="2.600" stroke-linecap="round"/>`);
const SOCKS: readonly Part[] = [
  sock('0', '#e63946', '#9c1f2b', `<g fill="#fff"><circle cx="-4" cy="22" r="2.300"/><circle cx="5" cy="29" r="2.300"/><circle cx="-5" cy="37" r="2.300"/><circle cx="6" cy="48" r="2.300"/><circle cx="14" cy="55" r="2"/><circle cx="-2" cy="52" r="2"/></g>`),
  sock('1', '#2aa568', '#17643d', `<g fill="#ffd23f"><path d="M0 18 q0 5 5 5 q-5 0 -5 5 q0 -5 -5 -5 q5 0 5 -5Z"/><path d="M-4 33 q0 4 4 4 q-4 0 -4 4 q0 -4 -4 -4 q4 0 4 -4Z"/><path d="M10 46 q0 4.500 4.500 4.500 q-4.500 0 -4.500 4.500 q0 -4.500 -4.500 -4.500 q4.500 0 4.500 -4.500Z"/></g>`),
  sock('2', '#fff7f0', '#b9a596', `<g fill="#e63946"><rect x="-12" y="19" width="24" height="6"/><rect x="-12" y="31" width="24" height="6"/><path d="M-11 44 L13 40 L16 44 L-9 50Z"/><path d="M0 59 L5 52 L11 53 L7 61Z"/></g>`),
  sock('3', '#3a86ff', '#1f56b3', `<g fill="none" stroke="#fff" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"><path d="M-9 25 l4.500 -5 4.500 5 4.500 -5 4.500 5"/><path d="M-9 37 l4.500 -5 4.500 5 4.500 -5 4.500 5"/></g><circle cx="9" cy="52" r="2.400" fill="#fff"/><circle cx="-1" cy="50" r="2" fill="#fff"/>`),
  sock('4', '#f2b632', '#a8720c', `<path d="M0 36 C-12 28 -6.500 19 0 25.500 C6.500 19 12 28 0 36Z" fill="#e63946"/><circle cx="8" cy="51" r="2.300" fill="#e63946"/><circle cx="-3" cy="46" r="1.800" fill="#e63946"/>`),
];
const PEG = part('peg', -6, -11, 12, 24, `<rect x="-4" y="-9" width="8" height="20" rx="2.500" fill="#e0b97e" stroke="#8a5a2b" stroke-width="1.400"/><path d="M-4 0 H4" stroke="#8a5a2b" stroke-width="1.600"/><path d="M-1.500 -6 V-2.500" stroke="#f8e2b8" stroke-width="1.600" stroke-linecap="round"/>`);
const POSS = part('poss', -30, -34, 60, 52, `<path d="M-15 -8 C-26 -13 -28 -25 -23 -31 C-14 -29 -7 -21 -7 -12Z" fill="#8d8a96" stroke="#4d4a55" stroke-width="1.500" stroke-linejoin="round"/><path d="M-15.500 -12 C-22 -16 -23.500 -22 -21.500 -26.500 C-16 -24 -12 -19 -11.500 -13.500Z" fill="#f2b6b0"/><path d="M15 -8 C26 -13 28 -25 23 -31 C14 -29 7 -21 7 -12Z" fill="#8d8a96" stroke="#4d4a55" stroke-width="1.500" stroke-linejoin="round"/><path d="M15.500 -12 C22 -16 23.500 -22 21.500 -26.500 C16 -24 12 -19 11.500 -13.500Z" fill="#f2b6b0"/><ellipse cx="0" cy="0" rx="18" ry="15.500" fill="#a3a0ac" stroke="#4d4a55" stroke-width="1.500"/><path d="M-3.500 -15 C-2 -9 2 -9 3.500 -15" fill="#77747f"/><ellipse cx="-7.500" cy="-1.500" rx="6.600" ry="6.200" fill="#efedf1"/><ellipse cx="7.500" cy="-1.500" rx="6.600" ry="6.200" fill="#efedf1"/><ellipse cx="0" cy="7" rx="9" ry="7" fill="#efedf1"/><ellipse cx="0" cy="6" rx="3.400" ry="2.500" fill="#e98a8a"/>`);
const SK = { GAP: 104, CT: 30, IN0: 300, INS: 400, WR: 5200, TAIL: 6100, TIN: 8500, PEEK: 9300, DUCK: 10700, OUT: 11400, OUTS: 170, MS: 13000 } as const;
interface Sk { prev: number; P: number; tap: number[]; peek: number; xs: number[]; ys: number[] }
/** how far the wire of lights hangs below the top at x (screen px): the same loops as the lights themselves */
const wireY = (s: Stage, x: number): number => { const n = max(2, Math.round(s.w / (176 * s.k))), sp = s.w / n, u = (((x / sp) % 1) + 1) % 1; return -1 + 4 * u * (1 - u) * 20 * s.k; };
const stockings = act<Sk>({
  id: 'ev-stockings', kind: 'xmas', days: ['xeve'], modes: ['page'], ms: SK.MS, phone: false,
  start: (s) => {
    warm(s, [...SOCKS, PEG, POSS]); const seed = floor(Math.random() * 1e9), W = s.w / s.k, xs: number[] = [], ys: number[] = [];
    for (let i = 0; i < 5; i++) { const x = W * 0.711 + (i - 2) * SK.GAP; xs.push(x); ys.push(wireY(s, x * s.k) / s.k); }
    return { prev: -1, P: 1 + (seed % 3), tap: [-1e9, -1e9, -1e9, -1e9, -1e9], peek: -1e9, xs, ys };
  },
  draw(s, t, st) {
    const g = s.g, { CT, IN0, INS, WR, TAIL, TIN, PEEK, DUCK, OUT, OUTS } = SK, was = st.prev, on = (T: number): boolean => was < T && t >= T; st.prev = t; g.scale(s.k, s.k);
    if (on(IN0 + 330)) s.sound('jingle'); if (on(PEEK + 120)) s.sound('found');
    for (let i = 0; i < 5; i++) {
      const T = IN0 + i * INS, L = OUT + i * OUTS; if (t < T) continue; const go = inE(seg(t, L + 160, L + 540)); if (go >= 1) continue;
      const come = outE(seg(t, T, T + 360)), yoff = -125 * (1 - come) + 7 * hump(seg(t, L, L + 230)) - 135 * go, land = ring(t, T + 330, 0.03, 0.009);
      let ang = 0.42 * ring(t, T + 300, 0.0105, 0.0021) + 0.5 * ring(t, st.tap[i], 0.0105, 0.0024) + 0.045 * sin(t / 640 - i * 0.9) * seg(t, T + 500, T + 1700) + 0.1 * hump(seg(t, L, L + 230)) * (i % 2 ? 1 : -1);
      for (let j = i + 1; j < 5; j++) ang += (0.07 / (j - i)) * ring(t, IN0 + j * INS + 340, 0.0105, 0.003);
      let sx = 1 - land * 0.07, sy = 1 + land * 0.11, pk = 0, tail = 0;
      if (i === st.P) {
        const tp = st.peek, w = hold(t, WR, WR + 200, TAIL + 100, TAIL + 350) + hold(t, TIN - 100, TIN + 150, PEEK - 250, PEEK) * 0.8 + hold(t, DUCK, DUCK + 150, DUCK + 500, DUCK + 800) * 0.7 + hold(t, tp, tp + 80, tp + 200, tp + 420) * 0.8;
        ang += w * 0.1 * sin(t / 52); sx *= 1.05 + w * 0.08 * sin(t / 66) + 0.012 * sin(t / 700); sy *= 1 - w * 0.05 * sin(t / 66);
        tail = io(seg(t, TAIL, TAIL + 650)) * (1 - io(seg(t, TIN, TIN + 420)));
        pk = max(over(seg(t, PEEK, PEEK + 320)) * (1 - io(seg(t, DUCK, DUCK + 240))), t < OUT ? over(seg(t, tp + 60, tp + 300)) * (1 - io(seg(t, tp + 1000, tp + 1240))) : 0);
      }
      at(g, st.xs[i], st.ys[i] + yoff, ang, () => {
        g.strokeStyle = '#d9a514'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 5); g.quadraticCurveTo(-6, CT * 0.55, -3, CT + 3); g.moveTo(0, 5); g.quadraticCurveTo(6, CT * 0.55, 3, CT + 3); g.stroke();
        if (pk > 0.02) {
          g.save(); g.beginPath(); g.rect(-44, -70, 88, 70 + CT + 6); g.clip();
          const lk = sin(seg(t, PEEK + 350, DUCK) * TAU * 1.2), bl = blink(t, 3) * (t > PEEK + 800 && t < PEEK + 960 ? 0.1 : 1);
          at(g, 0, CT + 16 - 23 * pk, lk * 0.08, () => { put(s, POSS); eye(g, -7.5 + lk * 1.5, -2, 4.6, bl * 1.1, 0.3 + lk * 0.3); eye(g, 7.5 + lk * 1.5, -2, 4.6, bl * 1.1, 0.3 + lk * 0.3); });
          g.restore();
        }
        if (tail > 0.02) {
          /* the tail: out of the top, over to the side and curled at its tip */
          const n = 10, l = (52 * tail) / n, px: number[] = [7], py: number[] = [CT + 4]; let a = -PI / 2 + 0.5 + 0.28 * sin(t / 330);
          for (let j = 1; j <= n; j++) { a += (0.05 + 0.062 * j) * (0.75 + 0.45 * sin(t / 410 + 1)) + sin(t / 210 - j * 0.55) * 0.07; px.push(px[j - 1] + cos(a) * l); py.push(py[j - 1] + sin(a) * l); }
          g.lineJoin = 'round'; g.lineCap = 'round';
          const line = (c: string, w: number, from: number): void => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(px[from], py[from]); for (let j = from + 1; j <= n; j++) g.lineTo(px[j], py[j]); g.stroke(); };
          line('#4d4a55', 9, 0); line('#8d8a96', 6.2, 0); line('#f6f2ea', 6.2, 7);
        }
        put(s, SOCKS[i], 0, CT, 0, sx, sy);
      });
      const pz = over(seg(t, T + 300, T + 500)) * (1 - seg(t, L + 120, L + 220)); if (pz > 0.02) put(s, PEG, st.xs[i], st.ys[i] + 1, 0.06 * sin(i * 2.1), pz);
    }
  },
  tap(s, x, y, t, st) {
    const tx = x / s.k, ty = y / s.k;
    for (let i = 0; i < 5; i++) {
      if (t < SK.IN0 + i * SK.INS + 300 || t > SK.OUT + i * SK.OUTS || !near(tx, ty, st.xs[i] + 5, st.ys[i] + SK.CT + 30, 48)) continue;
      st.tap[i] = t; s.sound('jingle'); s.dust(x, y, 4);
      if (i === st.P && (t < SK.PEEK - 1300 || t > SK.DUCK + 240) && t - st.peek > 1300) st.peek = t;
      return true;
    }
    return false;
  },
});

/* ================================================================== *
 * 4. Sleigh practice (along the foot of a page)
 *    Three kangaroos in felt antlers hop in, warm up (a reach, a toe touch that the small one overdoes, two squats),
 *    the leader's nose lights, and then: hop, hop, and away, with stardust behind. Touch one: bells, and a jump or a roll.
 * ================================================================== */
const RE = '#7d4a26';
const R_TAIL = part('rtail', -100, -18, 116, 66, `<path d="M2 -12 C-18 -4 -36 14 -72 17 C-94 20 -94 34 -74 36 C-42 40 -4 34 10 12Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/>`);
const R_TH = part('rth', -24, -22, 48, 68, `<path d="M-17 -8 C-20 14 -8 34 3 39 C14 42 21 31 19 14 C18 -5 8 -17 -4 -17 C-10 -17 -16 -14 -17 -8Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/><path d="M-12 -6 C-14 10 -7 24 2 31" stroke="#c98d59" stroke-width="4" fill="none" stroke-linecap="round"/>`);
const R_SH = part('rsh', -16, -12, 62, 50, `<path d="M-8 -4 L-9 21 C-9 28 -5 31 2 31 L34 31 C42 31 42 22 33 21 L9 17 L8 -4 C6 -9 -6 -9 -8 -4Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M26 22 L28 30 M33 22 L35 30" stroke="${RE}" stroke-width="2"/>`);
/** the body, in a red harness with a bell */
const R_BODY = part('rbody', -44, -100, 88, 126, `<path d="M-30 4 C-37 -30 -20 -70 -4 -86 C6 -94 20 -90 22 -74 C26 -46 36 -20 29 4 C18 21 -20 21 -30 4Z" fill="#c07d49" stroke="${RE}" stroke-width="1.600"/><path d="M4 -20 C20 -20 29 -10 27 3 C20 16 4 16 0 6 C-2 -4 -2 -18 4 -20Z" fill="#efd3ad"/><path d="M-21 -62 C-10 -52 12 -51 25 -58" stroke="#9c1f2b" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M-21 -62 C-10 -52 12 -51 25 -58" stroke="#e63946" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="8" cy="-47" r="6.500" fill="#ffd23f" stroke="#a8720c" stroke-width="1.500"/><path d="M3 -46 H13 M8 -46 V-41.500" stroke="#a8720c" stroke-width="1.500" stroke-linecap="round"/><circle cx="6" cy="-49.500" r="1.600" fill="#fff8d6"/>`);
const R_HEAD = part('rhead', -26, -46, 92, 66, `<path d="M-15 2 C-20 -22 -6 -37 13 -35 C25 -33 34 -23 48 -19 C58 -16 57 -4 46 -2 L18 4 C8 13 -9 14 -15 2Z" fill="#c07d49" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M26 -12 C36 -18 48 -19 48 -19 C58 -16 57 -4 46 -2 L18 4 C16 -2 20 -9 26 -12Z" fill="#efd3ad"/><ellipse cx="52" cy="-15" rx="5.500" ry="4.500" fill="#2b1a10"/><circle cx="50.500" cy="-16.500" r="1.400" fill="#fff"/><path d="M30 -2 C36 1 42 -1 47 -5" stroke="#8f5630" stroke-width="2.400" fill="none" stroke-linecap="round"/><circle cx="20" cy="-6" r="5" fill="#f08a6a" opacity=".5"/>`);
const R_EAR = part('rear', -15, -48, 30, 54, `<path d="M-6 2 C-13 -18 -7 -36 1 -43 C10 -34 12 -14 7 2Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-3 -2 C-7 -18 -3 -30 1 -35 C6 -28 7 -14 4 -2Z" fill="#f3c3b0"/>`);
const R_ARM = part('rarm', -11, -11, 22, 44, `<path d="M-7.500 -3 C-8 10 -7 22 -5.500 27 C-1 31 5 30 6.500 26 L8 -2 C6 -9 -6 -9 -7.500 -3Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/>`);
const R_FORE = part('rfore', -10, -10, 20, 44, `<path d="M-6 -3 L-5.500 17 H5.500 L6 -3 C5 -8 -5 -8 -6 -3Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/><circle cx="0" cy="23" r="7.500" fill="#a8683a" stroke="${RE}" stroke-width="1.600"/>`);
/** felt antlers on a red band */
const ANT_D = 'M-7 -2 C-10 -11 -11 -19 -9 -28 M-10 -13 L-18 -19 M-10 -21 L-16 -29 M11 -3 C14 -12 16 -20 15 -29 M14 -14 L22 -19 M15 -22 L22 -29';
const R_ANT = part('rant', -26, -38, 56, 48, `<path d="${ANT_D}" stroke="#6b3f17" stroke-width="7.500" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="${ANT_D}" stroke="#c4904e" stroke-width="4.400" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M-15 2 C-8 -6 12 -7 18 0" stroke="#9c1f2b" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M-15 2 C-8 -6 12 -7 18 0" stroke="#e63946" stroke-width="4.400" stroke-linecap="round" fill="none"/>`);
interface RooO { lg?: [number, number, number, number]; drop?: number; armN: [number, number]; armF: [number, number]; head?: number; body?: number; ear?: number; tail?: number; open?: number; happy?: boolean; mouth?: number; nose?: number; ant?: number }
const rArm = (s: Stage, x: number, y: number, a: number, b: number): void => at(s.g, x, y, a, () => { put(s, R_ARM); put(s, R_FORE, 0, 25, b); });
const kanga = (s: Stage, t: number, o: RooO): void => {
  const g = s.g, dy = o.drop ?? 0, br = o.body ?? 0;
  const leg = (x: number, th: number, sh: number): void => at(g, x, -62 + dy, th, () => { put(s, R_SH, 8, 32, sh); put(s, R_TH); });
  put(s, R_TAIL, -20, -58 + dy, (o.tail ?? 0) + 0.02); leg(6, o.lg?.[2] ?? 0, o.lg?.[3] ?? 0);
  at(g, 0, -58 + dy, br, () => {
    rArm(s, 14, -72, o.armF[0], o.armF[1]); put(s, R_BODY);
    at(g, 7, -84, o.head ?? 0, () => {
      const f = o.ear ?? 0; put(s, R_EAR, -1, -28, -0.5 + f); put(s, R_EAR, 13, -31, 0.2 + f * 0.8, 0.95); put(s, R_HEAD);
      eye(g, 18, -20, 5, o.open ?? blink(t, 2), 0.3, o.happy); if (o.mouth) smile(g, 38, -4, 13, o.mouth);
      put(s, R_ANT, 4, -32, -0.12 + f * 0.2 + (o.ant ?? 0), 0.95);
      if (o.nose !== undefined) { const n = o.nose; g.fillStyle = '#ff5a4d'; g.globalAlpha = 0.16 + 0.3 * n; g.beginPath(); g.arc(52, -15, 10 + 9 * n, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillStyle = '#e8241c'; g.strokeStyle = '#8f1010'; g.lineWidth = 1.4; g.beginPath(); g.arc(52, -15, 7, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.globalAlpha = 0.6 + 0.4 * n; g.beginPath(); g.arc(50, -17.5, 2.2, 0, TAU); g.fill(); g.globalAlpha = 1; }
    });
  });
  leg(-8, o.lg?.[0] ?? 0, o.lg?.[1] ?? 0);
  at(g, 0, -58 + dy, br, () => rArm(s, -4, -70, o.armN[0], o.armN[1]));
};
const ROO_ALL: readonly Part[] = [R_TAIL, R_TH, R_SH, R_BODY, R_HEAD, R_EAR, R_ARM, R_FORE, R_ANT];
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
const PR = { Z: [0.82, 0.76, 0.66], MK: [725, 545, 365], UP: 2600, TOE: 3700, SQ: 4850, NOSE: 6150, GO: 6400, MS: 11000 } as const;
interface Pr { R: () => number; fx: Fx[]; prev: number; flip: boolean; hop: number[]; at: [number, number, boolean][] }
const practice = act<Pr>({
  id: 'ev-practice', kind: 'xmas', days: ['xeve'], modes: ['page'], ms: PR.MS, weight: 1.2, phone: false,
  start: (s) => { warm(s, ROO_ALL); const seed = floor(Math.random() * 1e9); return { R: dice(seed), fx: [], prev: -1, flip: seed % 2 === 1, hop: [-1, -1, -1], at: [[-999, 0, false], [-999, 0, false], [-999, 0, false]] }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s, st.flip), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, R = st.R; st.prev = t;
    const { Z, MK, UP, TOE, SQ, NOSE, GO } = PR;
    if (on(NOSE)) s.sound('pop');
    for (let i = 2; i >= 0; i--) {
      const z = Z[i], late = i * 150 + (i === 2 ? 170 : 0), tt = t - late, go = GO + i * 210, off = go + 1000 + 190, mk = MK[i], small = i === 2;
      const legs: Leg[] = [[250 + i * 230, 4, 400, -170, mk, 54], [5900 + late, 2, 230, mk, mk, 15], [go, 2, 500, mk, mk + 290, 66]];
      let [x, y, air, sq] = travel(t, legs, -170);
      let lg: [number, number, number, number], drop = 0, tail = 0, ear = 0, body = 0, head = 0, rot = 0, mouth = 0.12, happy = false, open: number | undefined, ant = 0;
      let armN: [number, number] = [0.3, -1.0], armF: [number, number] = [0.2, -0.9];
      const crouch = (c: number): void => { lg = [-c, c, -c, c]; drop = 32 * (1 - cos(c)) + 8 * sin(c); tail = c * 0.2; ear = -c * 0.2; };
      lg = [0, 0, 0, 0];
      if (air > 0) { const th = 0.5 * cos(air * PI) - 0.2, sh = sin(air * PI) * 0.9 + 0.1; lg = [th, sh, th + 0.12, sh]; tail = -0.28 * sin(air * PI); ear = 0.4 * sin(air * PI); armN = [0.3 - 0.5 * sin(air * PI), -1.0]; ant = -0.15 * sin(air * PI); }
      const flying = t >= off;
      if (!flying && t > 2300) {
        /* the warm-up: reach up, touch the toes, two squats; each a beat behind the one in front */
        const up = hold(tt, UP, UP + 250, UP + 900, UP + 1150), c1 = io(seg(tt, UP, UP + 1000)), c2 = io(seg(tt, UP + 180, UP + 1180)), toe = hold(tt, TOE, TOE + 350, TOE + 800, TOE + 1100), s1 = hump(seg(tt, SQ, SQ + 500)), s2 = hump(seg(tt, SQ + 500, SQ + 1000)), sqt = max(s1, s2);
        const tip = small ? hump(seg(tt, TOE + 380, TOE + 820)) : 0, back = small ? ring(tt, TOE + 1000, 0.022, 0.006) * 0.12 : 0;
        body = -0.1 * up + sin(c1 * TAU) * 0.05 + 0.4 * toe + 0.3 * tip - back + 0.06 * sqt; head = -0.12 * up + 0.22 * toe; ear += 0.25 * up - 0.3 * toe + ring(tt, TOE + 1050, 0.03, 0.006) * 0.3;
        /* one big backwards circle of each arm, the far one a little behind */
        armN = [mix(mix(armN[0], -0.85, toe), -1.45, sqt) + TAU * c1, mix(mix(armN[1], -0.1, max(up, toe)), -0.15, sqt)]; armF = [mix(mix(armF[0], -0.7, toe), -1.3, sqt) + TAU * c2, mix(armF[1], -0.1, max(up, toe, sqt))];
        if (small && tip > 0.05) { armN = [-0.85 + sin(t / 55) * 0.9 * tip, -0.1]; armF = [-0.7 - sin(t / 55) * 0.9 * tip, -0.1]; open = 1.3; mouth = 0.6 * tip; }
        if (air === 0 && t < go) { crouch(0.22 * toe + 0.8 * sqt); if (up > 0.5) happy = true; }
        /* the nose lights: everyone looks up and gets set */
        const ready = hold(t, NOSE, NOSE + 200, go - 60, go + 80); if (ready > 0) { head -= 0.08 * ready; ear += 0.3 * ready; if (i === 0) armN = [mix(armN[0], -1.55, ready), mix(armN[1], -0.05, ready)]; mouth = max(mouth, 0.4 * ready); }
        /* the last crouch before the off */
        const set = seg(t, off - 190, off); if (set > 0 && air === 0) { crouch(0.85 * sin(set * PI * 0.5)); armN = [0.9 * set, -0.6]; armF = [0.8 * set, -0.6]; body += 0.14 * set; }
      }
      const [jy, jsq] = hop(t, flying ? -1 : st.hop[i], 420, 46); y += jy; sq += jsq; if (jy < 0) { open = 1.3; ear += 0.5; mouth = 0.6; }
      if (flying) {
        const ta = t - off, lift = io(seg(ta, 0, 320)); x = mk + 290 + 0.6 * ta; y = -(0.1 * ta + 0.00009 * ta * ta) + sin(ta / 170 + i) * 5 * lift;
        rot = -0.5 * (1 - lift) * hump(seg(ta, 0, 320)) + 0.3 * io(seg(ta, 100, 700)) + (small ? sin(ta / 95) * 0.16 * exp(-ta / 1400) : 0); const ro = seg(t, st.hop[i], st.hop[i] + 560); if (st.hop[i] >= off && ro < 1) rot += TAU * io(ro);
        lg = [mix(-0.5, 0.85, lift), mix(0.9, 0.3, lift), mix(-0.4, 1.0, lift), mix(0.9, 0.25, lift)]; tail = 0.3 * lift + sin(ta / 130) * 0.06; ear = 0.55; body = 0.16 * lift; head = -0.1 * lift; happy = true; mouth = 0.8; sq = -0.1 * (1 - lift); ant = 0.12;
        armN = small ? [-1.5 + sin(ta / 60) * 0.7 * exp(-ta / 1400), -0.1] : [-1.5, -0.1]; armF = small ? [-1.3 - sin(ta / 60) * 0.7 * exp(-ta / 1400), -0.1] : [-1.3, -0.1];
        if (x < W + 220) fx(F, R, SPARK, x - 58 * z, y - 34 * z, 2, 70, GOLD, { dir: PI, fan: 1.1, life: 1.0, r: 6.5, cap: 200 });
        if (on(off)) { fx(F, R, PUFF, x - 10, -6, 6, 120, MIST, { fan: 1.3, life: 0.6, r: 10 }); fx(F, R, SPARK, x, -30, 8, 220, GOLD, { life: 0.8, r: 7 }); if (i === 0) s.sound('jingle'); }
      }
      st.at[i] = [x, y - 80 * z, flying];
      if (x < -160 || x > W + 220) continue;
      if (!flying) shade(g, x, 46 * z, -y, 0.14);
      const nose = i === 0 ? 0.3 + 0.12 * sin(t / 280) + (t >= NOSE ? 0.75 * exp(-(t - NOSE) * 0.0016) * (0.6 + 0.4 * cos((t - NOSE) / 70)) : 0) + (flying ? 0.4 : 0) : undefined;
      at(g, x, y - 58 * z, rot, () => at(g, 0, 58 * z, 0, () => kanga(s, t, { lg, drop, armN, armF, head, body, ear, tail, open, happy, mouth, nose, ant }), z * (1 + sq), z * (1 - sq)));
    }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [tx, ty] = toFloor(s, x, y, st.flip);
    for (let i = 0; i < 3; i++) {
      const [ax, ay, flying] = st.at[i]; if (!near(tx, ty, ax, ay, 84 * PR.Z[i] + 14) || (st.hop[i] >= 0 && t - st.hop[i] < 600)) continue;
      st.hop[i] = t; fx(st.fx, st.R, SPARK, ax, ay - (flying ? 0 : 60), 8, 200, GOLD, { life: 0.7, r: 6.5 }); s.sound('jingle'); return true;
    }
    return false;
  },
});

/* ================================================================== *
 * 5. Not until morning (the bottom edge, right of the middle: a page, or over a picture)
 *    A hat's tip, then two eyes, then an elf looks over the bottom edge, lifts a small present onto it, slides it along,
 *    pats it, puts a finger to his lips and ducks. The present gives one shake by itself, and a hand takes it back down.
 *    Touch him: he ducks and his hat is left sitting on the edge. Touch the present: it rattles.
 * ================================================================== */
const SK1 = '#f7c9a4', SK2 = '#b8794f', EG = '#1fae6a', EGD = '#0d7444';
const E_BODY = part('ebody', -40, -2, 80, 70, `<path d="M-35 66 C-35 24 -21 6 0 6 C21 6 35 24 35 66Z" fill="${EG}" stroke="${EGD}" stroke-width="1.800"/><path d="M-20 9 L-11 23 L0 12 L11 23 L20 9 C9 2 -9 2 -20 9Z" fill="#e63946" stroke="#9c1f2b" stroke-width="1.600" stroke-linejoin="round"/><circle cx="0" cy="36" r="3.600" fill="#ffd23f" stroke="#a8720c" stroke-width="1.200"/><circle cx="0" cy="52" r="3.600" fill="#ffd23f" stroke="#a8720c" stroke-width="1.200"/>`);
const E_HEAD = part('ehead', -48, -36, 96, 62, `<path d="M-25 -9 C-37 -20 -44 -21 -46 -18 C-43 -6 -36 1 -25 3Z" fill="${SK1}" stroke="${SK2}" stroke-width="1.600" stroke-linejoin="round"/><path d="M25 -9 C37 -20 44 -21 46 -18 C43 -6 36 1 25 3Z" fill="${SK1}" stroke="${SK2}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-29 -11 C-36 -15 -40 -16 -42 -15" stroke="#eaa989" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M29 -11 C36 -15 40 -16 42 -15" stroke="#eaa989" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-5" rx="28" ry="26" fill="${SK1}" stroke="${SK2}" stroke-width="1.600"/><path d="M-22 -19 C-14 -13 -6 -22 0 -15 C6 -22 14 -13 22 -19 L20 -30 L-20 -30Z" fill="#c8763a"/><circle cx="-17" cy="5" r="6" fill="#ff8f7a" opacity=".5"/><circle cx="17" cy="5" r="6" fill="#ff8f7a" opacity=".5"/><ellipse cx="0" cy="1" rx="4.400" ry="3.600" fill="#f0a57f"/>`);
const E_HAT = part('ehat', -36, -64, 72, 56, `<path d="M-28 -18 C-25 -40 -11 -56 10 -60 C13 -48 21 -34 28 -18 C12 -26 -12 -26 -28 -18Z" fill="${EG}" stroke="${EGD}" stroke-width="1.800" stroke-linejoin="round"/><path d="M-17 -34 C-12 -44 -4 -51 4 -54" stroke="#55d596" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M-31 -20 C-15 -29 15 -29 31 -20 L32 -10 C15 -19 -15 -19 -32 -10Z" fill="#e63946" stroke="#9c1f2b" stroke-width="1.600" stroke-linejoin="round"/><path d="M-22 -19 l5 5 5 -7 6 6 6 -6 6 6 6 -7 5 6" stroke="#fff" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/>`);
const E_TIP = part('etip', -8, -12, 40, 34, `<path d="M-3 6 C3 -8 20 -9 26 4 C28 9 24 13 20 11 C15 3 7 3 3 10Z" fill="${EG}" stroke="${EGD}" stroke-width="1.800" stroke-linejoin="round"/><circle cx="23" cy="13" r="6" fill="#ffd23f" stroke="#a8720c" stroke-width="1.400"/><path d="M19 14 H27" stroke="#a8720c" stroke-width="1.400" stroke-linecap="round"/><circle cx="21.500" cy="10.500" r="1.500" fill="#fff8d6"/>`);
const E_HAND = part('ehand', -11, -11, 22, 22, `<circle r="8.500" fill="${SK1}" stroke="${SK2}" stroke-width="1.600"/><path d="M-5 -3 C-2 -6 3 -6 6 -3" stroke="#fde3cc" stroke-width="2" fill="none" stroke-linecap="round"/>`);
const E_SHH = part('eshh', -11, -30, 22, 42, `<rect x="-3.600" y="-23" width="7.200" height="20" rx="3.600" fill="${SK1}" stroke="${SK2}" stroke-width="1.600"/><circle r="8.500" fill="${SK1}" stroke="${SK2}" stroke-width="1.600"/><path d="M-3.500 -1 h7 M-2.500 3.500 h5" stroke="${SK2}" stroke-width="1.300" stroke-linecap="round"/>`);
const E_CUFF = part('ecuff', -10, -4, 20, 50, `<rect x="-7" y="4" width="14" height="42" rx="4" fill="${EG}" stroke="${EGD}" stroke-width="1.600"/><rect x="-9" y="-2" width="18" height="9" rx="4" fill="#fff" stroke="#b3c1d1" stroke-width="1.300"/>`);
const GIFT = part('gift', -28, -56, 56, 58, `<rect x="-20" y="-33" width="40" height="33" rx="3" fill="#e63946" stroke="#9c1f2b" stroke-width="1.600"/><g fill="#fff" opacity=".85"><circle cx="-13" cy="-22" r="1.800"/><circle cx="-12" cy="-8" r="1.800"/><circle cx="12" cy="-22" r="1.800"/><circle cx="13" cy="-8" r="1.800"/><circle cx="-8" cy="-15" r="1.500"/><circle cx="9" cy="-15" r="1.500"/></g><rect x="-4.500" y="-33" width="9" height="33" fill="#ffd23f" stroke="#a8720c" stroke-width="1.200"/><rect x="-23" y="-39" width="46" height="10" rx="3" fill="#f25562" stroke="#9c1f2b" stroke-width="1.600"/><rect x="-4.500" y="-39" width="9" height="10" fill="#ffd23f" stroke="#a8720c" stroke-width="1.200"/><path d="M0 -39 C-6 -54 -22 -52 -19 -43 C-17 -38 -8 -38 0 -39Z M0 -39 C6 -54 22 -52 19 -43 C17 -38 8 -38 0 -39Z" fill="#ffd23f" stroke="#a8720c" stroke-width="1.400" stroke-linejoin="round"/><circle cx="0" cy="-40" r="3.600" fill="#ffbf1f" stroke="#a8720c" stroke-width="1.200"/>`);
const ELF_ALL: readonly Part[] = [E_BODY, E_HEAD, E_HAT, E_TIP, E_HAND, E_SHH, E_CUFF, GIFT];
const EL = { PEEK: 300, EYES: 1150, UP: 1950, GIFT: 2600, SLIDE: 3150, PAT: 3750, SHH: 4400, DUCK: 6000, SHAKE: 7200, TAKE: 8300, MS: 9600, Z: 1.12 } as const;
interface El { R: () => number; fx: Fx[]; prev: number; duck: number; rat: number; x: number; gx: number; gy: number; hy: number }
const elf = act<El>({
  id: 'ev-elf', kind: 'xmas', days: ['xeve'], modes: ['page', 'art'], ms: EL.MS, phone: false,
  start: (s) => { warm(s, ELF_ALL); return { R: dice(floor(Math.random() * 1e9)), fx: [], prev: -1, duck: -1e9, rat: -1e9, x: (s.w / s.k) * 0.785, gx: 0, gy: 99, hy: 99 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s); ground(s, false, 0); const was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, R = st.R; st.prev = t;
    const { PEEK, EYES, UP, GIFT: GT, SLIDE, PAT, SHH, DUCK, SHAKE, TAKE, Z } = EL, X = st.x, tp = st.duck;
    /* ---- how far up he is: the tip, the eyes, the shoulders; and down again ---- */
    const r1 = io(seg(t, PEEK, PEEK + 520)), r2 = over(seg(t, EYES, EYES + 380)), r3 = over(seg(t, UP, UP + 420)), anti = hump(seg(t, DUCK, DUCK + 220)), down = inE(seg(t, DUCK + 180, DUCK + 540));
    const dk = hold(t, tp, tp + 130, tp + 950, tp + 1350), hy0 = mix(mix(mix(mix(92, 44, r1), -8, r2), -58, r3) - 9 * anti, 96, down), hy = hy0 + 150 * dk;
    const hatY = min(hy, max(17, hy0)) - (dk > 0 ? 14 * hump(seg(t, tp + 60, tp + 400)) : 0), hatR = dk > 0 ? ring(t, tp + 130, 0.024, 0.004) * 0.22 * dk : 0;
    const tipR = ring(t, PEEK + 520, 0.02, 0.004) * 0.5 + ring(t, EYES + 380, 0.02, 0.005) * 0.45 + ring(t, UP + 420, 0.02, 0.005) * 0.45 + ring(t, tp + 130, 0.022, 0.004) * 0.8 + sin(t / 420) * 0.05 - 0.5 * down;
    st.hy = hy;
    /* ---- the present ---- */
    const gr = over(seg(t, GT, GT + 420)), gd = inE(seg(t, TAKE + 430, TAKE + 800)), [jy, jsq] = hop(t, SHAKE, 360, 20), pu = seg(t, PAT, PAT + 460), pat = pu > 0 && pu < 1 ? abs(sin(pu * TAU)) : 0;
    const gx = X + 56 + 54 * outE(seg(t, SLIDE, SLIDE + 480)), gy = mix(74, 0, gr) + jy - 6 * hump(seg(t, TAKE + 300, TAKE + 430)) + 84 * gd;
    const gRot = ring(t, SLIDE + 400, 0.03, 0.007) * 0.09 + ring(t, SHAKE, 0.045, 0.006) * 0.13 + ring(t, st.rat, 0.045, 0.005) * 0.17 - 0.12 * (1 - gr);
    st.gx = gx; st.gy = t >= GT + 250 && t < TAKE + 430 ? gy : 99;
    if (on(GT + 380)) s.sound('pop'); if (on(SHAKE)) { s.sound('jingle'); fx(F, R, SPARK, gx, -50, 7, 170, GOLD, { life: 0.7, r: 6 }); }
    /* ---- him ---- */
    if (hy < 95 || hatY < 95) {
      const lookAt = sin(seg(t, EYES + 250, UP) * TAU) * (t < UP ? 1 : 0) + hold(t, GT - 200, GT + 100, SHH - 150, SHH + 150), tilt = 0.05 * sin(t / 760) + 0.09 * hold(t, GT, GT + 300, SHH - 200, SHH + 100) - 0.06 * hold(t, SHH + 200, SHH + 500, DUCK - 300, DUCK);
      const shy = hold(t, SHH + 250, SHH + 450, DUCK - 450, DUCK - 250), wink = t > SHH + 800 && t < SHH + 1080 ? 0.1 : 1;
      if (hy < 60) at(g, X, hy + 14 * Z, tilt * 0.4, () => put(s, E_BODY), Z);
      if (hy < 95) at(g, X, hy, tilt, () => {
        put(s, E_HEAD); const bl = dk > 0.05 ? 1.3 : blink(t, 4);
        eye(g, -10 + lookAt * 1.8, -8, 4.4, bl, 0.3 + lookAt * 0.3); eye(g, 10 + lookAt * 1.8, -8, 4.4, bl * wink, 0.3 + lookAt * 0.3);
        if (shy > 0.5) { g.fillStyle = '#7a1f2b'; g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 11, 3.2, 3.6, 0, 0, TAU); g.fill(); g.stroke(); } else smile(g, 0, 9, 15, dk > 0.05 ? 0.7 : 0.25 * r3);
      }, Z);
      at(g, X, hatY, tilt + hatR, () => { put(s, E_TIP, 9, -57, tipR); put(s, E_HAT); }, Z);
    }
    /* ---- his hands, and the present between them ---- */
    const ha = over(seg(t, EYES - 80, EYES + 260)), rest = 9 - 13 * ha + 80 * down + 70 * dk, hid = hy > 70 && t > DUCK;
    if (!hid && ha > 0.02) { put(s, E_CUFF, X - 41, rest + 3, 0, Z); put(s, E_HAND, X - 41, rest, 0, Z); }
    let hx = X + 41, hh = rest, shh = false, busy = false;
    if (t >= GT - 320 && t < DUCK - 150) {
      hh = mix(rest, 40, io(seg(t, GT - 320, GT - 60)));
      if (t >= GT) { hx = gx - 25; hh = gy - 24; busy = true; }
      if (t >= PAT) { const k1 = io(seg(t, PAT, PAT + 130)); hx = mix(gx - 25, gx - 3, k1); hh = mix(-24, -52 - 13 * pat, k1); }
      if (t >= PAT + 460) { const u2 = io(seg(t, PAT + 460, SHH + 220)); hx = mix(gx - 3, X + 2, u2); hh = mix(-52, hy + 31 * Z, u2) - 22 * hump(u2); shh = u2 > 0.6; }
      if (t >= DUCK - 480) { const u3 = io(seg(t, DUCK - 480, DUCK - 180)); hx = mix(X + 2, X + 41, u3); hh = mix(hy + 31 * Z, rest, u3); shh = u3 < 0.35; }
      hh += 70 * dk;
    }
    if (st.gy < 98 || (t >= GT && t < GT + 250) || (t >= TAKE + 430 && gd < 1)) { if (gy < 20) shade(g, gx, 26, 0, 0.1); at(g, gx, gy, gRot, () => put(s, GIFT), 1 + 0.07 * pat + jsq, 1 - 0.09 * pat - jsq); }
    if (!hid && ha > 0.02) {
      /* the sleeve runs from the hand back to his shoulder */
      const sx = X + 27 * Z, sy = hy + 36 * Z, far = Math.hypot(sx - hx, sy - hh), u = busy ? seg(t, GT, GT + 200) * (1 - seg(t, DUCK - 300, DUCK - 180)) : 0;
      put(s, E_CUFF, hx, hh + 3 * (1 - u), u * atan2(-(sx - hx), sy - hh), Z, Z * mix(1, cl(far / 46 / Z, 0.5, 2.2), u)); put(s, shh ? E_SHH : E_HAND, hx, hh, 0, Z);
    }
    /* the hand that takes it back */
    if (t >= TAKE && gd < 1) { const tu = over(seg(t, TAKE, TAKE + 300)), ty = mix(50, -24, tu) + 84 * gd - 6 * hump(seg(t, TAKE + 300, TAKE + 430)); put(s, E_CUFF, gx - 26, ty + 3, -0.5, Z); put(s, E_HAND, gx - 26, ty, 0, Z); }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [tx, ty] = toFloor(s, x, y, false, 0);
    if (st.gy < 98 && near(tx, ty, st.gx, st.gy - 24, 50)) { st.rat = t; fx(st.fx, st.R, SPARK, st.gx, st.gy - 48, 7, 180, GOLD, { life: 0.7, r: 6 }); s.sound('jingle'); return true; }
    if (t > EL.EYES && t < EL.DUCK && t - st.duck > 1500 && near(tx, ty, st.x, st.hy - 14, 76)) { st.duck = t; fx(st.fx, st.R, SPARK, st.x, st.hy - 40, 6, 170, GOLD, { life: 0.6, r: 6 }); s.sound('pop'); return true; }
    return false;
  },
});

export const ACTS: Act<any>[] = [cookies, letter, stockings, practice, elf];
