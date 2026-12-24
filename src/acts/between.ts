import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * The days between: Boxing Day (kind 'box') and the summer holidays, 27 to 30 December (kind 'hol').
 * Backyard cricket on a page and a match under lights for Boxing Day; new toys out on the loose and a day at the beach for the holidays.
 * Every character is a puppet of separate drawings, each about its own joint (0, 0); one unit is one px at 1920 x 1080.
 * A character's own 0, 0 is the ground between its feet, and it faces right.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
/** an act, with the type of what it keeps worked out from `start` */
const act = <S>(a: Act<S>): Act<S> => a;

/* ---------------- timing ---------------- */
const { PI, sin, cos, abs, min, max, floor, ceil, exp, sqrt, atan2, hypot } = Math, TAU = PI * 2;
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
const part = (id: string, x: number, y: number, w: number, h: number, svg: string): Part => ({ id: `bw-${id}`, x, y, w, h, svg });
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

/* ---------------- dust, sparks, drops and paper: throwaway bits, in the act's own units ---------------- */
const PUFF = 0, SPARK = 1, DROP = 2, CONF = 3, STAR = 4;
interface Fx { k: number; x: number; y: number; vx: number; vy: number; a: number; life: number; r: number; c: string; rot: number; vr: number }
const GOLD = ['#ffc21a', '#ffdf6b', '#ff9f1a', '#fff3b8'], PAPER = ['#ff4d5e', '#ffc21a', '#1fae6a', '#2f8dff', '#b04dff', '#ff7ac0', '#ffffff'], SAND = ['#e8d3a8', '#f3e4c3', '#d9c08f'];
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const fx = (to: Fx[], k: number, x: number, y: number, n: number, speed: number, cols: readonly string[], o: { dir?: number; fan?: number; life?: number; r?: number; cap?: number } = {}): void => {
  for (let i = 0; i < n && to.length < (o.cap ?? 150); i++) { const a = (o.dir ?? -PI / 2) + rnd(-1, 1) * (o.fan ?? PI), v = speed * rnd(0.35, 1);
    to.push({ k, x, y, vx: cos(a) * v, vy: sin(a) * v, a: 0, life: (o.life ?? 0.8) * rnd(0.7, 1.15), r: (o.r ?? 6) * rnd(0.7, 1.25), c: cols[floor(Math.random() * cols.length)], rot: rnd(0, TAU), vr: rnd(-8, 8) }); }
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
const shade = (g: G, x: number, w: number, up = 0, a = 0.16): void => { const f = 1 / (1 + up / 140); g.fillStyle = `rgba(40,30,60,${(a * f).toFixed(3)})`; g.beginPath(); g.ellipse(x, 1, w * (0.6 + 0.4 * f), 5 * f + 1.5, 0, 0, TAU); g.fill(); };

/* ================================================================== *
 * The cast
 * ================================================================== */
/* ---------------- a kangaroo on two feet, about 190 tall ---------------- */
const RE = '#7d4a26';
const R_TAIL = part('rtail', -100, -18, 116, 66, `<path d="M2 -12 C-18 -4 -36 14 -72 17 C-94 20 -94 34 -74 36 C-42 40 -4 34 10 12Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/>`);
const R_TH = part('rth', -24, -22, 48, 68, `<path d="M-17 -8 C-20 14 -8 34 3 39 C14 42 21 31 19 14 C18 -5 8 -17 -4 -17 C-10 -17 -16 -14 -17 -8Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/><path d="M-12 -6 C-14 10 -7 24 2 31" stroke="#c98d59" stroke-width="4" fill="none" stroke-linecap="round"/>`);
const R_SH = part('rsh', -16, -12, 62, 50, `<path d="M-8 -4 L-9 21 C-9 28 -5 31 2 31 L34 31 C42 31 42 22 33 21 L9 17 L8 -4 C6 -9 -6 -9 -8 -4Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M26 22 L28 30 M33 22 L35 30" stroke="${RE}" stroke-width="2"/>`);
const rBody = (id: string, c = '', d = '', trim = '#fff'): Part => part(`rbody${id}`, -44, -100, 88, 126, `<path d="M-30 4 C-37 -30 -20 -70 -4 -86 C6 -94 20 -90 22 -74 C26 -46 36 -20 29 4 C18 21 -20 21 -30 4Z" fill="#c07d49" stroke="${RE}" stroke-width="1.600"/><path d="M4 -20 C20 -20 29 -10 27 3 C20 16 4 16 0 6 C-2 -4 -2 -18 4 -20Z" fill="#efd3ad"/>${c ? `<path d="M-26 -30 C-20 -58 -10 -78 -4 -86 C6 -94 20 -90 22 -74 C24 -58 28 -44 30 -28 C14 -16 -12 -16 -26 -30Z" fill="${c}" stroke="${d}" stroke-width="1.600"/><path d="M-26 -30 C-20 -58 -10 -78 -4 -86 C-6 -62 -10 -40 -8 -22 C-16 -23 -22 -26 -26 -30Z" fill="${d}" opacity=".5"/><path d="M-24 -31 C-12 -20 14 -20 29 -29" stroke="${trim}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M1 -60 C9 -56 16 -56 23 -60" stroke="${trim}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".9"/>` : ''}`);
const R_HEAD = part('rhead', -26, -46, 92, 66, `<path d="M-15 2 C-20 -22 -6 -37 13 -35 C25 -33 34 -23 48 -19 C58 -16 57 -4 46 -2 L18 4 C8 13 -9 14 -15 2Z" fill="#c07d49" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M26 -12 C36 -18 48 -19 48 -19 C58 -16 57 -4 46 -2 L18 4 C16 -2 20 -9 26 -12Z" fill="#efd3ad"/><ellipse cx="52" cy="-15" rx="5.500" ry="4.500" fill="#2b1a10"/><circle cx="50.500" cy="-16.500" r="1.400" fill="#fff"/><path d="M30 -2 C36 1 42 -1 47 -5" stroke="#8f5630" stroke-width="2.400" fill="none" stroke-linecap="round"/><circle cx="20" cy="-6" r="5" fill="#f08a6a" opacity=".5"/>`);
const R_EAR = part('rear', -15, -48, 30, 54, `<path d="M-6 2 C-13 -18 -7 -36 1 -43 C10 -34 12 -14 7 2Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-3 -2 C-7 -18 -3 -30 1 -35 C6 -28 7 -14 4 -2Z" fill="#f3c3b0"/>`);
const R_ARM = part('rarm', -11, -11, 22, 44, `<path d="M-7.500 -3 C-8 10 -7 22 -5.500 27 C-1 31 5 30 6.500 26 L8 -2 C6 -9 -6 -9 -7.500 -3Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/>`);
const R_FORE = part('rfore', -10, -10, 20, 44, `<path d="M-6 -3 L-5.500 17 H5.500 L6 -3 C5 -8 -5 -8 -6 -3Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/><circle cx="0" cy="23" r="7.500" fill="#a8683a" stroke="${RE}" stroke-width="1.600"/>`);
const R_BARE = rBody('0'), R_GOLD = rBody('g', '#ffc21a', '#c98a00', '#1f8a4c');
/** the wide white hat of a summer's bowler */
const R_HATW = part('rhatw', -36, -32, 76, 44, `<path d="M-18 -2 C-19 -25 20 -27 22 -2Z" fill="#fbfbf3" stroke="#aab19c" stroke-width="1.600"/><path d="M-32 0 C-16 -9 26 -10 38 -1 C26 8 -18 9 -32 0Z" fill="#eff1e4" stroke="#aab19c" stroke-width="1.600"/><path d="M-17 -7 C-6 -11 12 -11 21 -7" stroke="#1f8a4c" stroke-width="3.600" fill="none"/>`);
interface RooO { ph?: number; step?: number; lg?: [number, number, number, number]; drop?: number; armN: [number, number]; armF: [number, number]; head?: number; body?: number; ear?: number; tail?: number;
  open?: number; happy?: boolean; mouth?: number; shirt?: Part; hat?: Part; hatR?: number; near?: () => void; far?: () => void }
/** where a hand is, in the kangaroo's own units */
const rooHand = (o: RooO, nearSide = true): [number, number] => {
  const [a, b] = nearSide ? o.armN : o.armF, sx = nearSide ? -4 : 14, sy = nearSide ? -70 : -72, ex = sx - 25 * sin(a), ey = sy + 25 * cos(a), hx = ex - 24 * sin(a + b), hy = ey + 24 * cos(a + b), r = o.body ?? 0;
  return [hx * cos(r) - hy * sin(r), -58 + (o.drop ?? 0) + hx * sin(r) + hy * cos(r)];
};
const rArm = (s: Stage, x: number, y: number, a: number, b: number, f?: () => void): void => at(s.g, x, y, a, () => { put(s, R_ARM); at(s.g, 0, 25, b, () => { if (f) at(s.g, 0, 24, 0, f); put(s, R_FORE); }); });
const kanga = (s: Stage, t: number, o: RooO): void => {
  const g = s.g, st = o.step ?? 0, ph = o.ph ?? 0, dy = o.drop ?? 0;
  const leg = (p: number, x: number, th?: number, sh?: number): void => { const l = max(0, sin(p)) * st, b = max(0, -sin(p)) * st; at(g, x, -62 + dy, th ?? -l * 1.05 + b * 0.3, () => { at(g, 8, 32, sh ?? l * 1.15 - b * 0.1, () => put(s, R_SH)); put(s, R_TH); }); };
  const br = (o.body ?? 0) + sin(ph * 2) * 0.025 * st;
  put(s, R_TAIL, -20, -58 + dy, (o.tail ?? 0) + sin(ph * 2 - 1) * 0.1 * st + 0.02); leg(ph + PI, 6, o.lg?.[2], o.lg?.[3]);
  at(g, 0, -58 + dy, br, () => {
    rArm(s, 14, -72, o.armF[0], o.armF[1], o.far); put(s, o.shirt ?? R_BARE);
    at(g, 7, -84, (o.head ?? 0) + sin(ph * 2 - 0.8) * 0.05 * st, () => {
      const f = (o.ear ?? 0) + sin(ph * 2 - 1.6) * 0.12 * st; put(s, R_EAR, -1, -28, -0.5 + f); put(s, R_EAR, 13, -31, 0.2 + f * 0.8, 0.95); put(s, R_HEAD);
      eye(g, 18, -20, 5, o.open ?? blink(t, 2), 0.3, o.happy); if (o.mouth) smile(g, 38, -4, 13, o.mouth); if (o.hat) put(s, o.hat, 3, -31, -0.1 + f * 0.25 + (o.hatR ?? 0), 0.92);
    });
  });
  leg(ph, -8, o.lg?.[0], o.lg?.[1]);
  at(g, 0, -58 + dy, br, () => rArm(s, -4, -70, o.armN[0], o.armN[1], o.near));
};
const ROO_ALL: readonly Part[] = [R_TAIL, R_TH, R_SH, R_HEAD, R_EAR, R_ARM, R_FORE, R_BARE];

/* ---------------- a quokka, about 105 tall, half turned to us ---------------- */
const QE = '#5f3b1f';
const Q_TAIL = part('qtail', -58, -26, 48, 30, `<path d="M-16 -18 C-34 -16 -51 -9 -54 -3 C-43 2 -28 0 -14 -6Z" fill="#8a5a36" stroke="${QE}" stroke-width="1.600" stroke-linejoin="round"/>`);
const Q_FOOT = part('qfoot', -14, -12, 36, 15, `<ellipse cx="4" cy="-5" rx="15" ry="5.500" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/>`);
const Q_BODY = part('qbody', -36, -64, 72, 70, `<path d="M-25 -2 C-33 -22 -27 -50 -2 -58 C24 -52 32 -24 26 -2 C14 5 -14 5 -25 -2Z" fill="#a9743f" stroke="${QE}" stroke-width="1.600"/><path d="M1 -46 C17 -42 23 -22 19 -6 C9 0 -7 0 -13 -6 C-17 -24 -11 -42 1 -46Z" fill="#e3c298"/>`);
const Q_HEAD = part('qhead', -38, -60, 80, 66, `<ellipse cx="2" cy="-26" rx="31" ry="27" fill="#a9743f" stroke="${QE}" stroke-width="1.600"/><ellipse cx="9" cy="-15" rx="21" ry="14.500" fill="#dbb587"/><ellipse cx="17" cy="-22" rx="6.500" ry="4.600" fill="#2b1a10"/><ellipse cx="15.500" cy="-23.500" rx="2" ry="1.200" fill="#fff" opacity=".8"/><circle cx="-10" cy="-13" r="5.500" fill="#ff8f7a" opacity=".55"/><circle cx="31" cy="-14" r="4.500" fill="#ff8f7a" opacity=".55"/>`);
const Q_EAR = part('qear', -14, -14, 28, 28, `<circle r="11.500" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/><circle cx="1" cy="1" r="6.500" fill="#e9b7a0"/>`);
const Q_ARM = part('qarm', -9, -8, 18, 42, `<path d="M-6 -2 C-7 10 -6 18 -4 23 C0 30 6 29 6.500 23 L7 -1 C5 -7 -5 -7 -6 -2Z" fill="#8a5a36" stroke="${QE}" stroke-width="1.600"/><circle cx="1" cy="25" r="6" fill="#a9743f" stroke="${QE}" stroke-width="1.400"/>`);
const Q_CROWN = part('qcrown', -26, -30, 52, 36, `<path d="M-21 0 C-22 -22 -10 -27 0 -27 C10 -27 22 -22 21 0Z" fill="#f7dc86" stroke="#b98a2e" stroke-width="1.600"/><path d="M-21 -9 C-8 -5 8 -5 21 -9 L21 -1 C8 3 -8 3 -21 -1Z" fill="#e63946"/>`);
const Q_BRIM = part('qbrim', -6, -12, 54, 28, `<path d="M0 -6 C14 -9 32 -6 43 2 C45 8 30 11 0 7Z" fill="#f3d06d" stroke="#b98a2e" stroke-width="1.600" stroke-linejoin="round"/><path d="M6 1 C18 0 30 1 38 4" stroke="#d6a94a" stroke-width="2" fill="none" stroke-linecap="round"/>`);
const Q_SHADES = part('qshades', -26, -12, 60, 24, `<path d="M-20 -5 H30" stroke="#14202c" stroke-width="3" stroke-linecap="round"/><rect x="-19" y="-6" width="21" height="15" rx="6.500" fill="#14202c"/><rect x="9" y="-6" width="20" height="14" rx="6.500" fill="#14202c"/><path d="M-14 -2 l6 0 M14 -2 l6 0" stroke="#7fd0ff" stroke-width="2.200" stroke-linecap="round"/>`);
interface QkO { ph?: number; step?: number; lean?: number; head?: number; open?: number; happy?: boolean; mouth?: number; look?: number; armN: number; armF: number; hat?: boolean; flop?: number; hatUp?: number; hatR?: number; shades?: boolean; ear?: number; near?: () => void; far?: () => void; tail?: number }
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
      if (o.shades) put(s, Q_SHADES, 3, -31); else { eye(g, -5 + lx * 2, -31, 4.8, op, 0.3 + lx * 0.3, o.happy); eye(g, 22 + lx * 2, -32, 4.4, op, 0.3 + lx * 0.3, o.happy); }
      smile(g, 16, -12, 17, o.mouth ?? 0);
      if (o.hat) at(g, 3, -46 - (o.hatUp ?? 0), -0.06 + (o.hatR ?? 0), () => { const f = o.flop ?? 0; put(s, Q_BRIM, -15, -1, PI - 0.1 - f, 1, -1); put(s, Q_BRIM, 15, -1, 0.1 + f); put(s, Q_CROWN); });
    });
  });
  put(s, Q_FOOT, -7 - a * 7 * st, 2 - max(0, a) * 7 * st, -max(0, a) * 0.3 * st);
  at(g, 0, -bob, (o.lean ?? 0) + a * 0.05 * st, () => at(g, -12, -43, o.armN, () => { if (o.near) at(g, 1, 25, 0, o.near); put(s, Q_ARM); }));
};
const QUOK_ALL: readonly Part[] = [Q_TAIL, Q_FOOT, Q_BODY, Q_HEAD, Q_EAR, Q_ARM, Q_CROWN, Q_BRIM, Q_SHADES];

/* ---------------- a magpie, about 60 tall ---------------- */
const ME = '#8795ad';
const M_TAIL = part('mtail', -56, -44, 42, 30, `<path d="M-18 -40 L-52 -24 L-48 -17 L-14 -27Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400" stroke-linejoin="round"/><path d="M-18 -40 L-30 -34.500 L-26 -23.500 L-14 -27Z" fill="#f6f7fb"/>`);
const M_BODY = part('mbody', -30, -56, 62, 48, `<path d="M-24 -30 C-22 -47 4 -53 19 -43 C29 -35 25 -17 9 -12 C-8 -8 -25 -15 -24 -30Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400"/><path d="M-24 -30 C-23 -39 -15 -45 -6 -48 C-11 -41 -15 -33 -15 -24 C-19 -25 -23 -27 -24 -30Z" fill="#f6f7fb"/><path d="M-8 -12 C2 -9 14 -12 20 -20 C12 -15 0 -14 -8 -12Z" fill="#3a4257"/>`);
const M_HEAD = part('mhead', -16, -24, 56, 34, `<path d="M15 -12 L37 -5 L15 0Z" fill="#dfe6ee" stroke="${ME}" stroke-width="1.200" stroke-linejoin="round"/><path d="M28 -8 L37 -5 L28 -2.500Z" fill="#39424f"/><circle cx="4" cy="-8" r="13.500" fill="#1d2230" stroke="${ME}" stroke-width="1.400"/><path d="M-9 -4 C-11 -12 -7 -19 -1 -21 C-5 -14 -5 -8 -3 -1 C-6 -1 -8 -2 -9 -4Z" fill="#f6f7fb"/><circle cx="9" cy="-11" r="4.200" fill="#d9662a"/><circle cx="9.800" cy="-11" r="2.200" fill="#160d06"/><circle cx="10.600" cy="-12" r=".9" fill="#fff"/>`);
const M_WING = part('mwing', -34, -10, 46, 34, `<path d="M4 -5 C-10 -7 -26 4 -31 18 C-15 20 0 13 7 2Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400" stroke-linejoin="round"/><path d="M-4 1 C-13 5 -20 10 -25 15 C-16 14 -8 10 -1 5Z" fill="#f6f7fb"/>`);
const M_FLAP = part('mflap', -26, -64, 42, 72, `<path d="M-8 3 C-19 -14 -21 -40 -11 -60 C-4 -56 2 -50 6 -40 C11 -26 11 -10 8 3Z" fill="#1d2230" stroke="${ME}" stroke-width="1.400" stroke-linejoin="round"/><path d="M-6 -4 C-11 -12 -12 -22 -9 -30 C-2 -24 2 -14 2 -4Z" fill="#f6f7fb"/><path d="M-9 -44 L-4 -36 M-3 -50 L1 -40" stroke="#454e63" stroke-width="1.600" stroke-linecap="round"/>`);
interface MagO { hop?: number; head?: number; fly?: number; flap?: number; tilt?: number; held?: () => void; legs?: number }
/** `fly` 0 on the ground to 1 on the wing; `flap` is the wingbeat's phase */
const magpie = (s: Stage, o: MagO): void => {
  const g = s.g, fly = o.fly ?? 0, hop = o.hop ?? 0, w = sin(o.flap ?? 0);
  g.strokeStyle = '#39424f'; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round';
  const tuck = fly * 8 + hop * 5, lg = o.legs ?? 0;
  g.beginPath(); for (const [x, d] of [[-3, -1], [8, 1]] as const) { const fx = x + lg * d * 6; g.moveTo(x, -16); g.lineTo(fx, -tuck); g.moveTo(fx - 5, -tuck); g.lineTo(fx + 7, -tuck); } g.stroke();
  at(g, 0, 0, (o.tilt ?? 0) - fly * 0.18, () => {
    if (fly > 0.3) put(s, M_FLAP, -2, -40, -0.75 + w * 1.25, 0.92);
    put(s, M_TAIL, 0, 0, fly * 0.2); put(s, M_BODY);
    at(g, 14, -40, o.head ?? 0, () => { if (o.held) at(g, 34, -5, 0, o.held); put(s, M_HEAD); });
    if (fly > 0.3) put(s, M_FLAP, 3, -37, -0.45 + w * 1.35); else put(s, M_WING, 4, -38, hop * -0.5);
  });
};
const MAG_ALL: readonly Part[] = [M_TAIL, M_BODY, M_HEAD, M_WING, M_FLAP];

/* ---------------- the kit of the backyard game ---------------- */
const BAT = part('bat', -13, -132, 26, 138, `<rect x="-3.500" y="-34" width="7" height="36" rx="3" fill="#e63946" stroke="#9c1f2b" stroke-width="1.400"/><path d="M-3.500 -26 h7 M-3.500 -18 h7 M-3.500 -10 h7" stroke="#9c1f2b" stroke-width="1.400"/><path d="M-9 -36 C-9 -42 9 -42 9 -36 L10.500 -122 C10.500 -130 -10.500 -130 -10.500 -122Z" fill="#f1d9a0" stroke="#a9853f" stroke-width="1.600"/><path d="M4 -42 L5.500 -124" stroke="#d9bd7c" stroke-width="5" stroke-linecap="round"/><path d="M-5 -46 L-6 -118" stroke="#fff3cf" stroke-width="2.400" stroke-linecap="round"/>`);
const BIN = part('bin', -36, -104, 76, 110, `<circle cx="-19" cy="-9" r="10" fill="#2b3444" stroke="#11151c" stroke-width="1.600"/><circle cx="-19" cy="-9" r="3.500" fill="#8795ad"/><path d="M-27 -98 L29 -98 L23 -5 C23 0 -17 0 -18 -5Z" fill="#2aa568" stroke="#17643d" stroke-width="1.800" stroke-linejoin="round"/><path d="M13 -96 L10 -3 C16 -2 22 -3 23 -5 L29 -98Z" fill="#1f8a55"/><path d="M-14 -86 L-11 -12 M-2 -86 L-1 -12" stroke="#55c98d" stroke-width="3.400" stroke-linecap="round"/><path d="M-30 -99 H32" stroke="#17643d" stroke-width="5" stroke-linecap="round"/>`);
const BIN_LID = part('binlid', -8, -18, 76, 26, `<path d="M-3 2 C-3 -12 60 -13 64 -2 L64 4 H-3Z" fill="#ffd23f" stroke="#b98a00" stroke-width="1.800" stroke-linejoin="round"/><path d="M4 -4 C20 -9 44 -9 58 -4" stroke="#fff3b0" stroke-width="2.600" fill="none" stroke-linecap="round"/><circle cx="-1" cy="1" r="4" fill="#b98a00"/>`);
const TBALL = part('tball', -13, -13, 26, 26, `<circle r="11" fill="#d7ee3a" stroke="#7f9d10" stroke-width="1.600"/><path d="M-9.500 -5 C-3 -3 -3 5 -8 8.500 M9.500 -5 C3 -3 3 5 8 8.500" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M-5 -7 C-2 -9 2 -9 5 -7" stroke="#fff" stroke-width="2.400" fill="none" stroke-linecap="round" opacity=".6"/>`);
/** the wheelie bin: `rot` about its wheel, `lid` open (0 shut, 1 thrown right back) */
const bin = (s: Stage, x: number, rot: number, lid: number, sq = 0): void => { const px = rot > 0 ? 23 : -19; at(s.g, x + px, 0, rot, () => at(s.g, -px, 0, 0, () => { put(s, BIN); put(s, BIN_LID, -29, -101, -lid * 2.3); }, 1 + sq, 1 - sq)); };
const ball = (s: Stage, x: number, y: number, rot: number, sq = 0, z = 1): void => at(s.g, x, y, 0, () => put(s, TBALL, 0, 0, rot), z * (1 + sq), z * (1 - sq));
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

/* ================================================================== *
 * 1. Backyard cricket along the foot of the screen (Boxing Day)
 *    The kangaroo bowls from the right, the quokka bats in the left corner with a bat far too big, the bin is the wicket.
 *    Three endings: a six (0), a catch by the magpie (1), the bin goes over (2). A touched ball rockets away (3).
 * ================================================================== */
const CK = { REL: 4300, BNC: 4950, HIT: 5450, BINT: 5570, QS: 1.05, RS: 0.92, MZ: 1.1, QH: 86, BH: 38, XC: 178, YC: -99, MS: 16000 } as const;
interface Crk { mode: 0 | 1 | 2 | 3; fx: Fx[]; prev: number; rock: number; rx: number; ry: number; ret: number; pick: number; tq: number; tr: number; tm: number; tb: number; bx: number; by: number; live: boolean;
  mx: number; my: number; mvx: number; mf: number; mph: number; mface: number; rx0: number; ry0: number; qx: number; qph: number }
type BallAt = [x: number, y: number, live: boolean, sq: number];
/** the ball coming back down, and running on */
const landing = (q: number, x0: number, top: number): BallAt => {
  if (q < 650) { const u = q / 650; return [x0, mix(top, -11, u * u), true, -0.25]; } q -= 650; let x = x0;
  for (const [ms, h, dx] of [[700, 230, 170], [520, 110, 120], [380, 44, 80]] as const) { if (q < ms) { const u = q / ms; return [x + dx * u, -11 - 4 * h * u * (1 - u), true, 0.32 * (1 - cl(q / 90))]; } q -= ms; x += dx; }
  return [x + 90 * outE(cl(q / 700)), -11, true, 0];
};
/** the ball at t: hidden (x is NaN) while it is in a hand, in a beak or away over the top */
const crkBall = (st: Crk, t: number, W: number, H: number): BallAt => {
  const top = -(H + 70), NO: BallAt = [NaN, 0, false, 0];
  if (t < CK.REL || t >= st.pick) return NO;
  if (st.rock >= 0 && t >= st.rock) { const u = (t - st.rock) / 420; if (u < 1) return [st.rx + 330 * u, mix(st.ry, top, u * (0.4 + 0.6 * u)), false, -0.25]; }
  if (t >= st.ret) return landing(t - st.ret, W * 0.6, top);
  if (st.rock >= 0 && t >= st.rock) return NO;
  if (t < CK.BNC) { const u = (t - CK.REL) / (CK.BNC - CK.REL); return [mix(W - 392, W * 0.44, u), mix(-168, -11, u * (0.35 + 0.65 * u)), true, 0]; }
  const two = st.mode === 2, end = two ? CK.BINT : CK.HIT;
  if (t < end) { const u = (t - CK.BNC) / (end - CK.BNC); return [mix(W * 0.44, two ? CK.BH + 32 : CK.XC, u), mix(-11, two ? -62 : CK.YC, u) - 4 * (two ? 26 : 34) * u * (1 - u), true, 0.3 * (1 - cl((t - CK.BNC) / 90))]; }
  if (st.mode === 0) { const u = (t - CK.HIT) / 1250; return u < 1 ? [mix(CK.XC, W * 0.5, u), mix(CK.YC, top, 1 - (1 - u) ** 2), true, -0.2 * (1 - u)] : NO; }
  if (st.mode === 1) { const u = (t - CK.HIT) / 2600; return [mix(CK.XC, W * 0.4, u ** 0.8), CK.YC * (1 - u) - 4 * H * 0.7 * u * (1 - u), true, 0]; }
  let q = t - CK.BINT, x = CK.BH + 32;
  for (const [ms, h, dx] of [[760, 150, 230], [480, 60, 100], [340, 22, 50]] as const) { if (q < ms) { const u = q / ms; return [x + dx * u, mix(h === 150 ? -62 : -11, -11, u) - 4 * h * u * (1 - u), true, h === 150 ? 0 : 0.28 * (1 - cl(q / 90))]; } q -= ms; x += dx; }
  return [x + 44 * outE(cl(q / 600)), -11, true, 0];
};
const cricket = act<Crk>({
  id: 'bx-cricket', kind: 'box', modes: ['page'], ms: CK.MS, weight: 1.4, phone: false,
  start: (s) => {
    warm(s, [...ROO_ALL, ...QUOK_ALL, ...MAG_ALL, BAT, BIN, BIN_LID, TBALL, R_GOLD, R_HATW]);
    const seed = floor(Math.random() * 1e9), mode = (seed % 3) as 0 | 1 | 2, W = s.w / s.k;
    return { mode, fx: [], prev: -1, rock: -1, rx: 0, ry: 0, ret: mode === 0 ? 9600 : Infinity, pick: mode === 0 ? 12700 : mode === 1 ? 7700 : 9700, tq: -1e9, tr: -1e9, tm: -1e9, tb: -1e9, bx: NaN, by: 0, live: false,
      mx: W * 0.8, my: -380, mvx: 0, mf: 1, mph: 0, mface: -1, rx0: W + 150, ry0: 0, qx: -150, qph: 0 };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W, H] = ground(s), was = st.prev, on = (T: number): boolean => was < T && t >= T, m = st.mode, F = st.fx; st.prev = t;
    const { REL, BNC, HIT, BINT, QS, RS, MZ, QH, BH } = CK, RM = W - 62, HM = W * 0.52, rocked = st.rock >= 0, fell = m === 2 && !(rocked && st.rock < BINT);
    const [bx, by, live, bsq] = crkBall(st, t, W, H), seen = !isNaN(bx); st.bx = bx; st.by = by; st.live = seen && live;
    /** amazed, when the ball has rocketed away */
    const am = rocked ? hold(t, st.rock, st.rock + 220, st.rock + 1500, st.rock + 1950) : 0, back = isFinite(st.ret) && t >= st.ret, duck = back ? hold(t, st.ret - 150, st.ret + 80, st.ret + 700, st.ret + 950) : 0;

    /* ---- the wicket ---- */
    let binX = t < 900 ? mix(-92, BH, outE(seg(t, 0, 800))) : BH, binR = -0.3 * (1 - io(seg(t, 780, 960))) + ring(t, 960, 0.03, 0.008) * 0.05, lid = 0.42 * (1 - io(seg(t, 1250, 1420))) + hump(seg(t, st.tb, st.tb + 520)) * 0.8;
    if (fell && t >= BINT) {
      binR = -0.2 * hump(seg(t, BINT, BINT + 300)) + (PI / 2) * inE(seg(t, 5900, 6500)) * (1 - io(seg(t, 9300, 9900))) - abs(ring(t, 6500, 0.03, 0.012)) * 0.09 * (t < 9300 ? 1 : 0) + ring(t, 9900, 0.03, 0.01) * -0.07;
      lid += hold(t, 6480, 6560, 6700, 7200) * 0.7 + (t > 6560 && t < 9300 ? 0.1 + abs(ring(t, 7200, 0.02, 0.006)) * 0.1 : 0) + hump(seg(t, 9300, 9900)) * 0.25;
      if (on(BINT + 150)) fx(F, STAR, 4, -86, 4, 190, GOLD, { dir: -0.6, fan: 1, life: 0.6, r: 7 });
      if (on(6500)) { fx(F, PUFF, 120, -6, 9, 150, SAND, { fan: 1.4, life: 0.8, r: 13 }); fx(F, STAR, 150, -30, 5, 260, GOLD, { life: 0.7, r: 7 }); }
      if (on(9900)) fx(F, PUFF, BH + 20, -100, 5, 90, SAND, { life: 0.5, r: 8 });
    }
    if (t > 14300) { const u = io(seg(t, 14300, 14500)); binR = -0.3 * u; binX = mix(BH, -120, inE(seg(t, 14450, 15300))); }
    if (on(880)) fx(F, PUFF, BH - 14, -4, 4, 70, SAND, { life: 0.5, r: 8 });

    /* ---- the batter ---- */
    const swing = !(rocked && st.rock < HIT - 130), tw = m === 0 ? seg(t, 5560, 6260) : fell ? seg(t, 5480, 6400) : 0, spin = cos(io(tw) * TAU * (fell ? 2 : 1));
    let qx = t < 900 ? mix(-150, -22, outE(seg(t, 0, 800))) : mix(-22, QH, io(seg(t, 950, 1500)));
    if (fell) qx = mix(mix(mix(qx, 222, outE(seg(t, 5560, 6400))), 132, io(seg(t, 9300, 9900))), QH, io(seg(t, 10300, 10700)));
    qx = mix(qx, -90, io(seg(t, 13800, 14500)));
    const qv = abs(qx - st.qx) / dt; st.qph += abs(qx - st.qx) / 9; st.qx = qx;
    let face = (1 - 2 * io(seg(t, 13700, 13850))) * (fell ? 1 - 2 * io(seg(t, 8500, 8650)) + 2 * io(seg(t, 10300, 10450)) : 1);
    let aN = -1.2, aF = NaN, bat = -0.45 + sin(t / 420) * 0.05, lean = sin(t / 380) * 0.025, head = 0, mouth = 0.15, happy = false, flop = 0.1 + sin(t / 330) * 0.06, hatUp = 0, hatR = 0, ear = 0, open: number | undefined, look = 0.3;
    let [, qy, , qsq] = travel(t, [[st.tq, 1, 460, 0, 0, 46]], 0);
    if (t < 950) { aN = -1.45; aF = -1.6; lean = 0.2; } else if (t < 1350) aF = 0.3;
    const held = t >= 1350;
    if (swing && t > REL + 150) {
      const b1 = io(seg(t, REL + 150, HIT - 190)), s1 = inE(seg(t, HIT - 130, HIT)), s2 = outE(seg(t, HIT, HIT + 130)), done = m === 1 || m === 3 ? io(seg(t, 5750, 6350)) : m === 0 ? io(seg(t, 9400, 9800)) : io(seg(t, 8300, 8700));
      bat = mix(mix(mix(mix(bat, -1.15, b1), 0.95, s1), 1.85, s2), bat, done); aN = mix(mix(mix(mix(aN, -1.3, b1), -1.5, s1), -1.3, s2), aN, done);
      lean = mix(lean + mix(mix(-0.13 * b1, 0.2, s1), 0, io(seg(t, HIT + 100, HIT + 500))), lean, done); qsq += 0.07 * b1 * (1 - s1) - 0.05 * hump(seg(t, HIT - 100, HIT + 120));
      if (m === 0 || fell) { const u = io(seg(t, 5560, 5720)); bat = mix(bat, 1.57, u * (1 - done)); }
    }
    if (m === 0 && t > HIT) {
      hatUp = 30 * hump(seg(t, HIT, HIT + 560)); flop += ring(t, HIT + 560, 0.03, 0.006) * 0.5 - 0.3 * hump(seg(t, HIT, HIT + 560));
      const up = io(seg(t, 6260, 6500)) * (1 - io(seg(t, 9400, 9800))); aN = mix(aN, -0.7, up); bat = mix(bat, 0.78 + sin(t / 108) * 0.2, up);
      const [, jy, ja, js] = travel(t, [[6500, 4, 680, 0, 0, 52]], 0); qy += jy; qsq += js; if (t > 6260 && t < 9500) { mouth = 1; happy = ja > 0; flop += ja ? -0.35 * sin(ja * PI) : 0; }
      for (let i = 1; i <= 4; i++) if (on(6500 + i * 680)) { fx(F, PUFF, qx, -4, 5, 80, SAND, { fan: 1.5, life: 0.5, r: 8 }); fx(F, STAR, qx + 10, -150, 3, 200, GOLD, { life: 0.7, r: 6 }); }
    }
    if (m === 1 && !rocked) {
      const worry = hold(t, 6300, 6600, 7700, 7900), slump = hold(t, 7750, 8200, 9300, 9900), doff = hold(t, 10000, 10300, 11000, 11400);
      if (worry + doff > 0) aF = mix(mix(0.4, -2.5 + sin(t / 60) * 0.06, worry), -2.75, doff); lean += slump * 0.17; head += slump * 0.3 - doff * 0.1; flop += slump * 0.6; ear = slump; mouth = worry ? 0 : mouth; if (worry > 0.5) open = 1.25;
      hatUp += doff * 17; hatR -= doff * 0.35; if (doff > 0.5) { happy = true; mouth = 0.6; }
    }
    if (fell) {
      const dz = hold(t, 6350, 6500, 7700, 8100), cane = hold(t, 6300, 6600, 8200, 8600);
      lean += dz * sin(t / 170) * 0.13; head += dz * sin(t / 230) * 0.12 + hump(seg(t, 7900, 8300)) * sin(t / 45) * 0.16; bat = mix(bat, 2.2, cane); aN = mix(aN, -0.75, cane); if (dz > 0.4) { open = 0.45; mouth = 0.5; }
      const [, jy, , js] = travel(t, [[8650, 1, 420, 0, 0, 40]], 0); qy += jy; qsq += js; if (t > 8650 && t < 9300) { open = 1.3; mouth = 1; }
      const push = hold(t, 9200, 9350, 9900, 10100); if (push) aF = mix(0.4, -1.5, push); lean += push * 0.16;
      const bow = hold(t, 11000, 11300, 11900, 12300); lean += bow * 0.3; head += bow * 0.25; hatUp += bow * 12; if (bow) aF = mix(0.4, -2.7, bow);
    }
    if (m === 3) { const shrug = hold(t, st.rock + 1700, st.rock + 2000, st.rock + 2600, st.rock + 2900); if (shrug) aF = mix(0.4, -0.9, shrug); ear = shrug * 0.6; qsq -= shrug * 0.03; }
    if (am) { head -= am * 0.36; mouth = mix(mouth, 1, am); hatR -= am * 0.4; if (am > 0.5) open = 1.3; }
    if (duck) { flop += duck * 0.5; qsq += duck * 0.08; head += duck * 0.2; }
    const wave = hold(t, 12900, 13100, 13500, 13700); if (wave) { aF = mix(0.4, -2.6 + sin(t / 85) * 0.35, wave); mouth = max(mouth, wave); happy = wave > 0.5; }
    if (seen && bx > qx + 30 && !am) head += cl(atan2(by + 80, bx - qx) * 0.42, -0.42, 0.12) * (1 - io(seg(t, 13600, 13800)));
    if (t - st.tq < 460) { happy = true; mouth = 1; flop += -0.3 * hump((t - st.tq) / 460); }
    face *= spin;
    if (isNaN(aF)) { const gx = -12 - 25 * sin(aN), gy = -43 + 25 * cos(aN); aF = atan2(17 - gx, gy + 45); }

    /* ---- the bowler ---- */
    const rLegs: Leg[] = [[200, 2, 550, W + 150, RM, 40], [2800, 4, 375, RM, W - 385, 34], [4300, 2, 450, W - 385, W - 470, 16], [5750, 4, 400, W - 470, RM, m === 2 ? 58 : 26], [13950, 2, 620, RM, W + 200, 46]];
    let [rx, ry, rair, rsq] = travel(t, rLegs, W + 150);
    for (const j of [m === 1 && !rocked ? travel(t, [[7760, 3, 560, 0, 0, 62]], 0) : null, t - st.tr < 700 ? travel(t, [[st.tr, 1, 500, 0, 0, 58]], 0) : null]) if (j && rair === 0) { ry += j[1]; rair = j[2]; rsq += j[3]; }
    const rface = -1 + 2 * io(seg(t, 13780, 13940)), R: RooO = { armN: [0.3, -0.9], armF: [-0.1, -0.7], shirt: R_GOLD, hat: R_HATW, mouth: 0 };
    const crouch = 0.5 * hold(t, 2500, 2700, 2800, 2900) + duck * 0.55, legs = rooLegs(rair, crouch + max(0, rsq) * 1.6); R.lg = legs.lg; R.drop = legs.drop; R.tail = legs.tail; R.ear = legs.ear; R.body = 0;
    const toss = seg(t, 1500, 2300), tossed = toss > 0.2 && toss < 0.95, tossY = tossed ? -150 * 4 * ((toss - 0.2) / 0.75) * (1 - (toss - 0.2) / 0.75) : 0;
    if (t < REL) { const lift = hold(t, 1450, 1650, 2250, 2450); R.armN = [mix(0.3, -1.35, lift) - hump(seg(t, 1600, 1800)) * 0.35, mix(-0.9, -0.5, lift)]; if (tossed) R.head = -0.4 * hump((toss - 0.2) / 0.75); }
    if (t > 2500 && t < 5200) {
      const run = seg(t, 2800, 3925), wind = seg(t, 3925, REL), thru = outE(seg(t, REL, 4650)), rest = io(seg(t, 4650, 5150));
      const a = t < 3925 ? mix(0.3, 0.95, io(seg(t, 2500, 2800))) : t < 4650 ? 0.95 + 2.45 * (wind * wind * 0.6 + wind * 0.4) + 2.4 * thru : mix(-0.48, 0.3, rest);
      R.armN = [a, t < 3925 ? mix(-0.9, -0.2, run) : t < 4650 ? 0 : mix(0, -0.9, rest)]; R.armF = [mix(mix(-0.1, -2.6, io(seg(t, 3700, 4100))), 0.7, io(seg(t, 4150, 4400))) * (1 - rest) + -0.1 * rest, -0.4];
      R.body = mix(mix(0.13 * run, -0.16, io(seg(t, 3925, 4150))), 0.32, io(seg(t, 4150, 4350))) * (1 - io(seg(t, 4500, 5100))); R.mouth = t > 3900 ? 1 : 0;
    }
    if (t >= 5200) {
      const watch = m === 2 && !rocked ? 0 : hold(t, 5450, 5700, m === 1 ? 7700 : 6800, m === 1 ? 7800 : 7100) * (1 - am);
      const cheer = (m === 2 && !rocked ? hold(t, 5600, 5800, 7400, 7700) : 0) + (m === 1 && !rocked ? hold(t, 7720, 7900, 9300, 9600) : 0);
      const clap = (m === 0 ? hold(t, 7000, 7300, 9200, 9500) : 0) + (back ? hold(t, st.pick, st.pick + 250, 13300, 13500) : 0) + (m === 1 && !rocked ? hold(t, 9700, 9900, 12500, 12800) : 0) + (fell && !rocked ? hold(t, 7800, 8100, 11000, 11300) * 0.6 : 0);
      const pat = fell && !rocked ? hold(t, 11600, 11850, 12600, 12850) : 0, bye = hold(t, 13000, 13200, 13650, 13850), scratch = m === 3 ? hold(t, st.rock + 1700, st.rock + 2000, st.rock + 3000, st.rock + 3300) : 0, c = sin(t / 62) * 0.28;
      let a0 = 0.3, a1 = -0.9, f0 = -0.1, f1 = -0.7;
      a0 = mix(a0, -0.5, watch); a1 = mix(a1, -0.5, watch); f0 = mix(f0, -0.7, watch); a0 = mix(a0, -1.25 + c, clap); a1 = mix(a1, -0.95, clap); f0 = mix(f0, -1.4 - c, clap); f1 = mix(f1, -0.85, clap);
      a0 = mix(a0, -3.5, cheer); a1 = mix(a1, 0.2, cheer); f0 = mix(f0, -2.55, cheer); f1 = mix(f1, -0.2, cheer); a0 = mix(a0, -0.85 + sin(t / 110) * 0.18, pat); a1 = mix(a1, -0.5, pat);
      f0 = mix(f0, -2.75 + sin(t / 85) * 0.32, bye); f1 = mix(f1, -0.25, bye); f0 = mix(f0, -2.7, scratch); f1 = mix(f1, -1.3 + sin(t / 70) * 0.25, scratch); a0 = mix(a0, -0.7, am); a1 = mix(a1, -0.4, am); f0 = mix(f0, -0.9, am);
      a0 = mix(a0, -2.9, duck); a1 = mix(a1, -1.5, duck); f0 = mix(f0, -2.8, duck); f1 = mix(f1, -1.4, duck);
      R.armN = [a0, a1]; R.armF = [f0, f1]; R.happy = cheer + clap + bye + pat > 0.5 || t - st.tr < 500; R.mouth = max(cheer, clap * 0.7, bye, am, watch * 0.8, t - st.tr < 500 ? 1 : 0); if (am > 0.5) R.open = 1.3; R.body = -0.1 * am + 0.06 * pat;
    }
    if (seen && bx < rx && t < 13700) R.head = (R.head ?? 0) + cl(atan2(by + 150, rx - bx) * 0.7, -0.62, 0.2); else if (am) R.head = -0.5 * am;
    for (const [t0, n, ms] of rLegs) for (let i = 1; i <= n; i++) if (on(t0 + i * ms)) fx(F, PUFF, travel(t0 + i * ms, rLegs, 0)[0], -4, 4, 70, SAND, { fan: 1.5, life: 0.45, r: 8 });
    st.rx0 = rx; st.ry0 = ry;

    /* ---- the fielder ---- */
    const restX = fell && !rocked ? CK.BH + 456 : W * 0.6 + 460;
    const by2 = (T: number, x: number, y: number): [number, number, number] => [x, y, hypot(x - st.mx, y - st.my) / max(0.04, (T - t) / 1000)];
    const target = (): [number, number, number] => {
      if (t < 1300) return by2(1300, HM, 0);
      if (back && t >= st.ret + 650) return t < st.pick ? [(seen ? bx : restX) - 50, 0, 520] : t < st.pick + 800 ? [st.mx, 0, 0] : [W + 150, -420, 600];
      if (m === 1 && !rocked) {
        if (t < 5600) return [HM + 80 * sin(t / 1100), 0, 110];
        if (t < 7200) return t < 6300 ? by2(6300, W * 0.4 - 60, 0) : t < 6800 ? by2(6800, W * 0.4 + 40, 0) : by2(7150, W * 0.4 + 6, 0);
        if (t < 7700) { const c = crkBall(st, 7699, W, H); return by2(7700, c[0] + 53, c[1] + 50); }
        return t < 8000 ? [st.mx, st.my, 0] : t < 8950 ? by2(8900, W * 0.42, 0) : t < 13400 ? [W * 0.42 + 120 * sin((t - 9000) / 1150), 0, 130] : [W + 150, -470, 660];
      }
      if (fell && !rocked && t >= 8600) return t < 9700 ? by2(9640, restX + 52, 0) : t < 9950 ? [st.mx, 0, 0] : t < 13900 ? [W - 196, t < 11100 ? -90 : 0, 820] : [W + 170, -260, 560];
      if (t > 13300) return [W + 150, -420, 600];
      return [HM + 80 * sin(t / 1100), 0, t > 5600 && m === 2 ? 190 : 110];
    };
    const [tx, ty, tv] = target(), ddx = tx - st.mx, ddy = ty - st.my, dd = hypot(ddx, ddy), stp = min(dd, tv * dt), mvx = dd > 0.01 ? (ddx / dd) * stp : 0, mvy = dd > 0.01 ? (ddy / dd) * stp : 0;
    const tapM = travel(t, [[st.tm, 1, 520, 0, 0, 70]], 0), startle = back ? travel(t, [[st.ret + 650, 1, 380, 0, 0, 44]], 0) : [0, 0, 0, 0];
    st.mx += mvx; st.my += mvy; st.mvx = mix(st.mvx, mvx / dt, min(1, dt * 12)); const airborne = st.my < -3 || ty < -3 || tapM[2] > 0 || startle[2] > 0; st.mf = mix(st.mf, airborne ? 1 : 0, min(1, dt * 11));
    const moving = abs(st.mvx) > 25 && !airborne; if (moving) st.mph += abs(mvx) / 13; if (abs(st.mvx) > 25) st.mface = st.mvx > 0 ? 1 : -1; else if (seen && abs(bx - st.mx) > 30) st.mface = bx > st.mx ? 1 : -1; else if (t < REL) st.mface = sin(t / 900) > 0 ? 1 : -1;
    const hasBall = t >= st.pick && (back || (m === 1 && !rocked) || (fell && !rocked)), peck = hump(seg(t, st.pick - 170, st.pick + 110)) * (m === 1 && !rocked ? 0 : 1), proud = hasBall ? io(seg(t, st.pick + 110, st.pick + 400)) : 0;
    let mhead = seen ? cl(atan2(by + 46 - st.my, abs(bx - st.mx) + 20) * 0.8, -0.85, 0.5) : am ? -0.7 * am : 0; mhead = mix(mhead, 0.95, peck); mhead = mix(mhead, -0.32 + sin(st.mph) * 0.1, proud);
    if (on(st.pick) && hasBall) { fx(F, SPARK, st.mx + st.mface * 52, st.my - 50, 12, 240, GOLD, { life: 0.7, r: 8 }); s.dust(st.mx * s.k, s.h + (st.my - 50) * s.k, 8); }
    if (on(1300)) fx(F, PUFF, HM, -3, 3, 50, SAND, { life: 0.4, r: 6 });

    /* ---- draw: the bin, the batter, the fielder, the bowler, the ball ---- */
    shade(g, binX, 34); if (!held) put(s, BAT, binX + 4, -64, 0.22 + binR);
    bin(s, binX, binR, lid, hump(seg(t, st.tb, st.tb + 300)) * 0.06);
    shade(g, qx, 34, -qy);
    const Q: QkO = { ph: st.qph, step: cl(qv / 70), lean, head, open, happy, mouth, look, armN: aN, armF: aF, hat: true, flop, hatUp, hatR, ear };
    if (held) Q.near = () => { const sw = seg(t, HIT - 110, HIT + 90); if (swing && sw > 0 && sw < 1) { const a1 = bat - aN - PI / 2, a0 = a1 - 0.85 * sin(sw * PI); g.fillStyle = 'rgba(255,240,190,.42)'; g.beginPath(); g.arc(0, 0, 126, a0, a1); g.arc(0, 0, 52, a1, a0, true); g.closePath(); g.fill(); } put(s, BAT, 0, 0, bat - aN); };
    at(g, qx, qy, 0, () => quok(s, t, Q), QS * face * (1 + qsq), QS * (1 - qsq));
    if (fell) { const dz = hold(t, 6350, 6500, 7700, 8100); if (dz > 0.05) { g.fillStyle = '#ffc21a'; g.strokeStyle = 'rgba(120,70,0,.5)'; g.lineWidth = 1.2; g.globalAlpha = dz; for (let i = 0; i < 3; i++) { const a = t / 190 + (i * TAU) / 3; starPath(g, qx + cos(a) * 40, -128 + sin(a) * 9 + qy, 7 + sin(a) * 1.5, a); g.fill(); g.stroke(); } g.globalAlpha = 1; } }
    shade(g, st.mx, 22, -st.my);
    at(g, st.mx, st.my + tapM[1] + startle[1] - (moving ? abs(sin(st.mph)) * 9 : 0), 0, () => magpie(s, { fly: st.mf, flap: t / 52, hop: moving ? abs(sin(st.mph)) : 0, legs: moving ? sin(st.mph * 2) : 0, head: mhead, tilt: -0.1 * proud + (moving ? 0.08 : 0), held: hasBall ? () => ball(s, 0, 0, 0, 0, 0.82) : undefined }), MZ * st.mface, MZ);
    shade(g, rx, 54, -ry);
    const hand = rooHand(R); if (t < REL) R.near = tossed ? undefined : () => ball(s, 0, 6, t / 300);
    at(g, rx, ry, 0, () => kanga(s, t, R), RS * rface * (1 + rsq), RS * (1 - rsq));
    if (t < REL && tossed) ball(s, rx - hand[0] * RS, ry + (hand[1] - 6) * RS + tossY, t / 60);
    if (seen) {
      const fast = (t >= HIT && m === 0 && t < HIT + 1250) || (rocked && t < st.rock + 420) || (back && t < st.ret + 650);
      if (fast) fx(F, SPARK, bx + rnd(-6, 6), by + rnd(-6, 6), 2, 60, GOLD, { life: 0.55, r: 6, cap: 130 });
      shade(g, bx, 9, -by, 0.2); ball(s, bx, by, bx / 13, bsq);
    }
    /* ---- the moments ---- */
    if (on(BNC) && !rocked) fx(F, PUFF, W * 0.44, -4, 5, 80, SAND, { fan: 1.3, life: 0.45, r: 7 });
    if (on(HIT) && swing && m !== 2 && seen) { fx(F, STAR, CK.XC, CK.YC, m === 0 ? 9 : 4, 330, GOLD, { life: 0.7, r: 8 }); fx(F, SPARK, CK.XC, CK.YC, m === 0 ? 14 : 6, 300, GOLD, { life: 0.6, r: 9 }); s.dust(CK.XC * s.k, s.h + CK.YC * s.k, m === 0 ? 14 : 6); }
    if (on(BINT) && fell) { fx(F, STAR, BH + 30, -62, 6, 260, GOLD, { life: 0.6, r: 7 }); fx(F, PUFF, BH + 30, -62, 4, 90, SAND, { life: 0.4, r: 8 }); }
    if (back) for (const [d, x] of [[650, 0], [1350, 170], [1870, 290]] as const) if (on(st.ret + d)) { fx(F, PUFF, W * 0.6 + x, -4, d === 650 ? 9 : 4, d === 650 ? 150 : 80, SAND, { fan: 1.4, life: 0.6, r: d === 650 ? 12 : 7 }); if (d === 650) fx(F, SPARK, W * 0.6, -10, 10, 280, GOLD, { life: 0.6, r: 8 }); }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y), F = st.fx;
    if (st.live && near(X, Y, st.bx, st.by, 86)) {
      const late = t >= st.ret; st.rock = t; st.rx = st.bx; st.ry = st.by; if (st.mode === 1 || (st.mode === 2 && t < CK.BINT)) st.mode = 3;
      st.ret = !late && t + 2400 <= 10300 ? max(9600, t + 2400) : Infinity; st.pick = isFinite(st.ret) ? st.ret + 3100 : Infinity;
      fx(F, SPARK, st.bx, st.by, 16, 380, GOLD, { life: 0.7, r: 10 }); fx(F, STAR, st.bx, st.by, 6, 300, GOLD, { life: 0.7, r: 8 }); s.dust(x, y, 14); s.sound('pop'); return true;
    }
    if (near(X, Y, CK.BH, -56, 62) && X < CK.BH + 16 && t > 1500 && t < 14200) { if (t - st.tb > 520) st.tb = t; fx(F, STAR, CK.BH + 10, -112, 5, 220, GOLD, { life: 0.6, r: 7 }); s.sound('pop'); return true; }
    if (near(X, Y, st.qx, -64, 78) && t > 1500 && t < 13700) { if (t - st.tq > 460) st.tq = t; fx(F, STAR, st.qx, -140, 4, 200, GOLD, { life: 0.6, r: 6 }); s.dust(x, y, 8); s.sound('jingle'); return true; }
    if (near(X, Y, st.rx0, st.ry0 - 96, 100) && t > 5200 && t < 13700) { if (t - st.tr > 500) st.tr = t; s.dust(x, y, 8); s.sound('jingle'); return true; }
    if (near(X, Y, st.mx, st.my - 34, 66)) { if (t - st.tm > 520) st.tm = t; fx(F, PUFF, st.mx, st.my - 30, 4, 90, ['#f6f7fb', '#c9d3df'], { life: 0.5, r: 5 }); s.dust(x, y, 8); s.sound('jingle'); return true; }
    if (near(X, Y, CK.BH, -56, 62) && t > 1500 && t < 14200) { if (t - st.tb > 520) st.tb = t; fx(F, STAR, CK.BH + 10, -112, 5, 220, GOLD, { life: 0.6, r: 7 }); s.sound('pop'); return true; }
    return false;
  }
});

/* ================================================================== *
 * 9. The Boxing Day match (centre stage): a floodlit backyard oval at dusk, the run-up, the hit, the ball past the moon
 * ================================================================== */
/** a canvas of w x h units, drawn once and kept (`q` under 1 for soft things that need no sharpness) */
const sheetOf = (s: Stage, w: number, h: number, q = 1): [HTMLCanvasElement, G | null] => { const c = document.createElement('canvas'), f = s.k * s.dpr * q; c.width = max(1, ceil(w * f)); c.height = max(1, ceil(h * f)); const g = c.getContext('2d'); if (g) g.setTransform(f, 0, 0, f, 0, 0); return [c, g]; };
/** the stage a centre act owns: x from -W / 2 to W / 2, y from -H at the top to 0 at the foot, in units */
const centre = (s: Stage): [number, number] => { s.g.translate(s.w * 0.5, s.h * 0.86); s.g.scale(s.k, s.k); return [(s.w * 0.8) / s.k, (s.h * 0.71) / s.k]; };
const toCentre = (s: Stage, x: number, y: number): [number, number] => [(x - s.w * 0.5) / s.k, (y - s.h * 0.86) / s.k];
/** the batter's backlift and swing about the hit at T: the bat's angle, the near arm, the lean and the squash */
const swingOf = (t: number, T: number, rest: number): [number, number, number, number] => {
  const b1 = io(seg(t, T - 1000, T - 190)), s1 = inE(seg(t, T - 130, T)), s2 = outE(seg(t, T, T + 130));
  return [mix(mix(mix(rest, -1.15, b1), 0.95, s1), 1.85, s2), mix(mix(mix(-1.2, -1.3, b1), -1.5, s1), -1.3, s2), mix(mix(-0.13 * b1, 0.2, s1), 0, io(seg(t, T + 100, T + 500))), 0.07 * b1 * (1 - s1) - 0.05 * hump(seg(t, T - 100, T + 120))];
};
/* the crowd: five kinds of head on a pair of shoulders, 64 x 70 about the foot of the shoulders */
const FAN_HEAD = [
  `<circle cx="-18" cy="-48" r="11" fill="#8593a3" stroke="#56627a" stroke-width="1.400"/><circle cx="-18" cy="-48" r="6" fill="#f6d9dc"/><circle cx="18" cy="-48" r="11" fill="#8593a3" stroke="#56627a" stroke-width="1.400"/><circle cx="18" cy="-48" r="6" fill="#f6d9dc"/><ellipse cx="0" cy="-36" rx="19" ry="17" fill="#a3afbd" stroke="#56627a" stroke-width="1.400"/><ellipse cx="0" cy="-33" rx="5.500" ry="7.500" fill="#2b2f38"/><circle cx="-9" cy="-40" r="2.600" fill="#1c1418"/><circle cx="9" cy="-40" r="2.600" fill="#1c1418"/><path d="M-6 -23 q6 4 12 0" stroke="#1c1418" stroke-width="1.800" fill="none" stroke-linecap="round"/>`,
  `<circle cx="-15" cy="-51" r="8" fill="#8a5a36" stroke="#5f3b1f" stroke-width="1.400"/><circle cx="15" cy="-51" r="8" fill="#8a5a36" stroke="#5f3b1f" stroke-width="1.400"/><ellipse cx="0" cy="-36" rx="18.500" ry="17" fill="#a9743f" stroke="#5f3b1f" stroke-width="1.400"/><ellipse cx="0" cy="-30" rx="11.500" ry="8.500" fill="#dbb587"/><ellipse cx="0" cy="-34" rx="4.200" ry="3" fill="#2b1a10"/><circle cx="-8" cy="-40" r="2.600" fill="#20130b"/><circle cx="8" cy="-40" r="2.600" fill="#20130b"/><path d="M-6 -28 q6 6 12 0" stroke="#20130b" stroke-width="1.800" fill="none" stroke-linecap="round"/>`,
  `<path d="M-9 -49 C-7 -63 7 -63 9 -49Z" fill="#ffe1ea" stroke="#c96a86" stroke-width="1.400"/><circle cx="0" cy="-36" r="16.500" fill="#f58fae" stroke="#c96a86" stroke-width="1.400"/><path d="M-5 -35 C-5 -28 5 -28 5 -35 L0 -24Z" fill="#efe7d3" stroke="#a89a78" stroke-width="1.200"/><circle cx="-8" cy="-40" r="2.600" fill="#20130b"/><circle cx="8" cy="-40" r="2.600" fill="#20130b"/>`,
  `<circle cx="-11" cy="-46" r="8" fill="#52c063" stroke="#2c7d3a" stroke-width="1.400"/><circle cx="11" cy="-46" r="8" fill="#52c063" stroke="#2c7d3a" stroke-width="1.400"/><ellipse cx="0" cy="-33" rx="20" ry="14" fill="#52c063" stroke="#2c7d3a" stroke-width="1.400"/><circle cx="-11" cy="-46" r="5" fill="#fff"/><circle cx="11" cy="-46" r="5" fill="#fff"/><circle cx="-10" cy="-46" r="2.400" fill="#20130b"/><circle cx="12" cy="-46" r="2.400" fill="#20130b"/><path d="M-12 -30 q12 9 24 0" stroke="#1d5a28" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  `<circle cx="-15" cy="-48" r="5.500" fill="#6f5f52"/><circle cx="15" cy="-48" r="5.500" fill="#6f5f52"/><ellipse cx="0" cy="-35" rx="20" ry="15.500" fill="#8f7b6a" stroke="#5a4b40" stroke-width="1.400"/><ellipse cx="0" cy="-31" rx="7.500" ry="5.500" fill="#4a3d35"/><circle cx="-9" cy="-39" r="2.300" fill="#20130b"/><circle cx="9" cy="-39" r="2.300" fill="#20130b"/><path d="M-5 -24 q5 3 10 0" stroke="#20130b" stroke-width="1.600" fill="none" stroke-linecap="round"/>`];
const FAN_ARM = ['#8593a3', '#8a5a36', '#9aa3ad', '#52c063', '#8f7b6a'], FAN_SHIRT = ['#ef3340', '#ffc21a', '#2f8dff', '#ff7ac0'];
const FANS: Part[] = FAN_HEAD.flatMap((h, i) => FAN_SHIRT.slice(0, 2).map((_, j) => part(`fan${i}${j}`, -32, -66, 64, 70, `<path d="M-24 2 C-24 -15 -13 -22 0 -22 C13 -22 24 -15 24 2Z" fill="${FAN_SHIRT[(i + j * 2) % 4]}" stroke="rgba(10,16,60,.5)" stroke-width="1.600"/>${h}`)));
interface Fan { x: number; y: number; z: number; p: Part; arm: string; ph: number; row: number }
const TS = { MS: 24000, REL: 6650, BNC: 7130, HIT: 7500, STAR: 10400, QZ: 1.7, RZ: 1.45, BZ: 1.5 } as const;
interface Tst { sky: HTMLCanvasElement; stands: HTMLCanvasElement; field: HTMLCanvasElement; tower: HTMLCanvasElement; glow: HTMLCanvasElement; cone: HTMLCanvasElement; fans: Fan[]; fx: Fx[]; rain: Fx[]; prev: number; waves: [number, number, number][];
  bx: number; by: number; tq: number; tr: number; tmoon: number; tball: number; qx: number; qph: number; rx: number; ry: number; W: number; H: number; next: number }
const standTop = (x: number, W: number, STH: number): number => STH * (0.24 + 0.16 * (x / (W * 0.47)) ** 2);
const paintMatch = (s: Stage, W: number, H: number, r: () => number): Pick<Tst, 'sky' | 'stands' | 'field' | 'tower' | 'glow' | 'cone'> => {
  const STH = H * 0.34, FH = H * 0.33, TH = H * 0.66;
  const [sky, a] = sheetOf(s, W, H, 0.5), [stands, b] = sheetOf(s, W, STH), [field, c] = sheetOf(s, W, FH), [tower, d] = sheetOf(s, 140, TH), [glow, e] = sheetOf(s, 200, 200, 0.5), [cone, f] = sheetOf(s, W * 0.5, H * 0.74, 0.5);
  if (a) { // the dusk behind the stands, and the first stars
    a.save(); a.translate(W / 2, H * 0.62); a.scale(1, 0.66); const gr = a.createRadialGradient(0, 0, 0, 0, 0, W * 0.56);
    gr.addColorStop(0, 'rgba(255,176,96,.9)'); gr.addColorStop(0.3, 'rgba(244,112,128,.62)'); gr.addColorStop(0.62, 'rgba(142,84,180,.34)'); gr.addColorStop(1, 'rgba(60,60,170,0)'); a.fillStyle = gr; a.beginPath(); a.arc(0, 0, W * 0.56, 0, TAU); a.fill(); a.restore();
    a.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H * 0.5; a.globalAlpha = 0.35 + r() * 0.5; a.beginPath(); a.arc(x, y, 1 + r() * 1.6, 0, TAU); a.fill(); } a.globalAlpha = 1;
  }
  if (b) { // gum trees at the ends, the stand, its rows and its bunting
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) { const rr = 34 + r() * 30, x = W / 2 + side * (W * 0.5 - rr - 4 - r() * W * 0.06), y = STH * (0.22 + r() * 0.4); b.fillStyle = i % 2 ? '#1d4a55' : '#255f5c'; b.beginPath(); b.arc(x, y, rr, 0, TAU); b.fill(); }
    b.beginPath(); b.moveTo(W * 0.03, STH); for (let i = 0; i <= 40; i++) { const x = W * (0.03 + 0.94 * (i / 40)); b.lineTo(x, standTop(x - W / 2, W, STH)); } b.lineTo(W * 0.97, STH); b.closePath();
    const gr = b.createLinearGradient(0, STH * 0.2, 0, STH); gr.addColorStop(0, '#34408f'); gr.addColorStop(1, '#1c2460'); b.fillStyle = gr; b.fill(); b.strokeStyle = '#0f1546'; b.lineWidth = 2; b.stroke();
    for (let row = 0; row < 3; row++) { b.beginPath(); for (let i = 0; i <= 40; i++) { const x = W * (0.045 + 0.91 * (i / 40)), y = standTop(x - W / 2, W, STH) + STH * (0.3 + 0.21 * row); if (i) b.lineTo(x, y); else b.moveTo(x, y); } b.strokeStyle = row % 2 ? '#4353ae' : '#3c4ba3'; b.lineWidth = 9; b.stroke(); }
    for (let i = 0; i < 44; i++) { const x = W * (0.04 + 0.92 * (i / 43)), y = standTop(x - W / 2, W, STH) - 1; b.fillStyle = PAPER[i % 6]; b.beginPath(); b.moveTo(x - 13, y); b.lineTo(x + 13, y); b.lineTo(x, y + 24); b.closePath(); b.fill(); }
    b.beginPath(); for (let i = 0; i <= 40; i++) { const x = W * (0.03 + 0.94 * (i / 40)), y = standTop(x - W / 2, W, STH); if (i) b.lineTo(x, y); else b.moveTo(x, y); } b.strokeStyle = '#fff6d6'; b.lineWidth = 3; b.stroke();
  }
  if (c) { // the picket fence round the back, the oval with its mown stripes, the pitch
    const cx = W / 2, cy = FH * 0.56, rx = W * 0.495, ry = FH * 0.43, top = (x: number): number => cy - ry * sqrt(max(0, 1 - ((x - cx) / rx) ** 2));
    c.fillStyle = '#f6f2e4'; c.strokeStyle = '#a9a48f'; c.lineWidth = 1.4;
    for (let x = cx - rx * 0.985; x <= cx + rx * 0.985; x += 21) { const y = top(x); c.beginPath(); c.moveTo(x - 6.5, y + 8); c.lineTo(x - 6.5, y - 25); c.lineTo(x, y - 33); c.lineTo(x + 6.5, y - 25); c.lineTo(x + 6.5, y + 8); c.closePath(); c.fill(); c.stroke(); }
    c.beginPath(); for (let x = cx - rx * 0.985; x <= cx + rx * 0.985; x += 21) c.lineTo(x, top(x) - 13); c.strokeStyle = '#d9d4bf'; c.lineWidth = 4; c.stroke();
    c.save(); c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.clip(); c.fillStyle = '#3d9f4b'; c.fillRect(0, 0, W, FH);
    c.fillStyle = '#4ab25a'; for (let i = -9; i < 9; i += 2) { c.beginPath(); c.moveTo(cx + i * 78, 0); c.lineTo(cx + (i + 1) * 78, 0); c.lineTo(cx + (i + 1) * 104, FH); c.lineTo(cx + i * 104, FH); c.closePath(); c.fill(); }
    const sh = c.createLinearGradient(0, cy - ry, 0, cy + ry); sh.addColorStop(0, 'rgba(8,40,60,.34)'); sh.addColorStop(0.45, 'rgba(8,40,60,0)'); sh.addColorStop(1, 'rgba(255,255,220,.1)'); c.fillStyle = sh; c.fillRect(0, 0, W, FH); c.restore();
    c.strokeStyle = '#2c8339'; c.lineWidth = 5; c.beginPath(); c.ellipse(cx, cy, rx - 2, ry - 2, 0, 0, TAU); c.stroke();
    c.setLineDash([16, 12]); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, cy, rx - 26, ry - 15, 0, 0, TAU); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#e6cd9c'; c.strokeStyle = '#bd9f66'; c.lineWidth = 2; rrect(c, cx - 620, cy - 12, 960, 34, 14); c.fill(); c.stroke();
    c.strokeStyle = '#fffdf2'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(cx - 520, cy - 10); c.lineTo(cx - 528, cy + 20); c.moveTo(cx + 262, cy - 10); c.lineTo(cx + 256, cy + 20); c.stroke();
  }
  if (d) { // one light tower: a lattice mast and its rack (the lamps are lit in the act)
    d.strokeStyle = '#8f9ac9'; d.lineCap = 'round'; d.lineWidth = 5; d.beginPath(); d.moveTo(42, TH); d.lineTo(63, TH * 0.2); d.moveTo(98, TH); d.lineTo(77, TH * 0.2); d.stroke();
    d.lineWidth = 2.6; d.beginPath(); for (let i = 0; i < 7; i++) { const u0 = i / 7, u1 = (i + 1) / 7, y0 = mix(TH, TH * 0.2, u0), y1 = mix(TH, TH * 0.2, u1), l0 = mix(42, 63, u0), r0 = mix(98, 77, u0), l1 = mix(42, 63, u1), r1 = mix(98, 77, u1); d.moveTo(l0, y0); d.lineTo(i % 2 ? l1 : r1, y1); d.moveTo(r0, y0); d.lineTo(i % 2 ? r1 : l1, y1); } d.stroke();
    d.fillStyle = '#2b3572'; d.strokeStyle = '#8f9ac9'; d.lineWidth = 3; rrect(d, 6, 4, 128, TH * 0.2 - 2, 12); d.fill(); d.stroke();
  }
  if (e) { const gr = e.createRadialGradient(100, 100, 0, 100, 100, 100); gr.addColorStop(0, 'rgba(255,246,200,1)'); gr.addColorStop(0.25, 'rgba(255,240,180,.55)'); gr.addColorStop(1, 'rgba(255,236,170,0)'); e.fillStyle = gr; e.fillRect(0, 0, 200, 200); }
  if (f) { const cw = W * 0.5, ch = H * 0.74, gr = f.createLinearGradient(0, 0, cw * 0.5, ch); gr.addColorStop(0, 'rgba(255,246,200,.3)'); gr.addColorStop(1, 'rgba(255,246,200,0)'); f.fillStyle = gr; f.beginPath(); f.moveTo(0, 0); f.lineTo(cw, ch * 0.78); f.lineTo(cw * 0.22, ch); f.closePath(); f.fill(); }
  return { sky, stands, field, tower, glow, cone };
};
const BURSTS: readonly (readonly [number, number, number])[] = [[11000, -0.3, -0.76], [11650, 0.02, -0.86], [12250, -0.13, -0.7], [13000, 0.36, -0.66], [13700, -0.4, -0.62], [14500, 0.1, -0.74], [15300, -0.22, -0.82], [17400, 0.3, -0.84], [18100, -0.34, -0.72], [18900, 0, -0.8], [19800, 0.4, -0.7], [20600, -0.16, -0.78]];
const match = act<Tst>({
  id: 'bx-test', kind: 'box', modes: ['show'], ms: TS.MS, stage: true, phone: false,
  start: (s) => {
    warm(s, [...ROO_ALL, ...QUOK_ALL, ...MAG_ALL, ...FANS, BAT, BIN, BIN_LID, TBALL, R_GOLD, R_HATW]);
    const W = (s.w * 0.8) / s.k, H = (s.h * 0.71) / s.k, r = dice(floor(Math.random() * 1e9)), STH = H * 0.34, fans: Fan[] = [];
    for (let row = 0; row < 3; row++) { const n = 13 + (row % 2), z = 1.02 + row * 0.1; for (let i = 0; i < n; i++) { const x = W * 0.86 * ((i + 0.5) / n - 0.5) + (r() - 0.5) * 14, k = floor(r() * 5); fans.push({ x, y: -H * 0.61 + standTop(x, W, STH) + STH * (0.3 + 0.21 * row) + 5, z, p: FANS[k * 2 + (r() < 0.5 ? 0 : 1)], arm: FAN_ARM[k], ph: r() * TAU, row }); } }
    return { ...paintMatch(s, W, H, r), fans, fx: [], rain: [], prev: -1, waves: [[10700, -W / 2, 1], [13400, -W / 2, 1], [17600, W / 2, -1], [20000, -W / 2, 1]], bx: NaN, by: 0, tq: -1e9, tr: -1e9, tmoon: -1e9, tball: -1e9, qx: 0, qph: 0, rx: 0, ry: 0, W, H, next: 0 };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W, H] = centre(s), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx; st.prev = t;
    const { REL, BNC, HIT, STAR, QZ, RZ, BZ, MS } = TS, fade = 1 - io(seg(t, MS - 330, MS - 110)), A = (a = 1): void => { g.globalAlpha = cl(a) * fade; };
    const GY = -H * 0.15, QX = -455, BX = -556, RX0 = W * 0.44, XC = QX + 87.7 * QZ, YC = GY - 94.7 * QZ, P1: [number, number] = [-70, -H * 0.9], P2: [number, number] = [W * 0.31, -H * 0.93], STH = H * 0.34, FH = H * 0.33, TH = H * 0.66;
    g.translate(ring(t, HIT, 0.085, 0.011) * 11, ring(t, HIT + 15, 0.11, 0.011) * 8);
    // the end: the picture closes to a ring round the two of them, and goes
    const iris = seg(t, MS - 1200, MS - 120); if (iris > 0) { g.beginPath(); g.arc(QX + 90, GY - 150, max(0.5, iris < 0.55 ? mix(W * 0.9, 230, io(iris / 0.55)) : iris < 0.75 ? 230 : mix(230, 0, inE((iris - 0.75) / 0.25))), 0, TAU); g.clip(); }

    /* ---- the ball ---- */
    let bx = NaN, by = 0, bz: number = BZ, bsq = 0;
    if (t >= REL && t < BNC) { const u = (t - REL) / (BNC - REL); bx = mix(248, -120, u); by = mix(GY - 254, GY - 16, u * (0.35 + 0.65 * u)); }
    else if (t >= BNC && t < HIT) { const u = (t - BNC) / (HIT - BNC); bx = mix(-120, XC, u); by = mix(GY - 16, YC, u) - 4 * 30 * u * (1 - u); bsq = 0.3 * (1 - cl((t - BNC) / 90)); }
    else if (t >= HIT && t < STAR) { const u = (t - HIT) / (STAR - HIT), p = 1 - (1 - u) ** 2.3, q = 1 - p; bx = q * q * XC + 2 * q * p * P1[0] + p * p * P2[0]; by = q * q * YC + 2 * q * p * P1[1] + p * p * P2[1]; bz = mix(BZ, 0.5, p); bsq = -0.22 * (1 - u) ** 3; }
    const star = t >= STAR, lookX = star ? P2[0] : bx, lookY = star ? P2[1] : by, seen = !isNaN(lookX) && t < STAR + 1400;

    /* ---- the sky, the moon ---- */
    A(io(seg(t, 0, 700))); g.drawImage(st.sky, -W / 2, -H, W, H);
    const mx = W * 0.19, my = mix(-H * 0.5, -H * 0.8, outE(seg(t, 900, 2400))), awe = hold(t, 8800, 9200, 10700, 11200), mwob = ring(t, st.tmoon, 0.03, 0.006) * 0.2 + ring(t, STAR, 0.02, 0.004) * 0.05;
    A(io(seg(t, 900, 1300)) * 0.75); g.drawImage(st.glow, mx - 150, my - 150, 300, 300); A(io(seg(t, 900, 1300)));
    at(g, mx, my, mwob, () => {
      g.fillStyle = '#fff3c4'; g.strokeStyle = '#d9c27a'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#f1dc9a'; for (const [x, y, r] of [[-30, -22, 11], [24, 30, 14], [34, -26, 7], [-20, 34, 6]] as const) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
      const ex = seen ? cl((lookX - mx) / 220, -1, 1) * 3.4 : 0, ey = seen ? cl((lookY - my) / 220, -1, 1) * 3.4 : 0, wide = awe > 0.4 || t - st.tmoon < 900;
      if (wide) { for (const d of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(d * 19, -6, 9, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(d * 19 + ex, -6 + ey, 4.6, 0, TAU); g.fill(); } g.fillStyle = '#7a1f2b'; g.beginPath(); g.ellipse(0, 22, 7 + awe * 2, 8 + awe * 4, 0, 0, TAU); g.fill(); }
      else { eye(g, -19, -6, 5.5, 0, 0.3, t > STAR); eye(g, 19, -6, 5.5, 0, 0.3, t > STAR); smile(g, 0, 16, 24, 0); }
      g.fillStyle = 'rgba(255,140,120,.4)'; g.beginPath(); g.arc(-34, 12, 8, 0, TAU); g.arc(34, 12, 8, 0, TAU); g.fill();
    });

    /* ---- the stand and its crowd ---- */
    const up1 = over(seg(t, 300, 1250)), cheer = hold(t, HIT, HIT + 200, 22000, 22800);
    g.save(); g.translate(0, (1 - up1) * STH * 1.05); A(1); g.drawImage(st.stands, -W / 2, -H * 0.61, W, STH);
    for (const w of st.waves) if (t > w[0] + 4200) w[0] = -1e9;
    for (const f of st.fans) {
      const pop = boing(t, 1500 + f.row * 230 + (f.x + W / 2) * 0.5, 0.022, 0.007); if (pop <= 0) continue;
      let lift = hump(seg(t, HIT, HIT + 520)) * 0.8;
      for (const [t0, x0, dir] of st.waves) { const d = dir ? (f.x - x0) * dir : abs(f.x - x0), q = (t - t0 - d * 1.55) / 520; if (q > 0 && q < 1) lift = max(lift, sin(q * PI)); }
      const bob = sin(t / (cheer > 0.5 ? 150 : 420) + f.ph) * (1.5 + cheer * 3.5), y = f.y - lift * 26 + bob;
      if (lift > 0.1) { g.strokeStyle = f.arm; g.lineWidth = 8 * f.z; g.lineCap = 'round'; g.beginPath(); g.moveTo(f.x - 19 * f.z, y - 14 * f.z); g.lineTo(f.x - (25 + 5 * lift) * f.z, y - (14 + 38 * lift) * f.z); g.moveTo(f.x + 19 * f.z, y - 14 * f.z); g.lineTo(f.x + (25 + 5 * lift) * f.z, y - (14 + 38 * lift) * f.z); g.stroke(); }
      put(s, f.p, f.x, y, sin(t / 500 + f.ph) * 0.05, f.z * pop * (1 - lift * 0.05), f.z * pop * (1 + lift * 0.1));
    }
    if (t > 4800 && t < 22300 && floor(t / (t > HIT && t < HIT + 1600 ? 40 : 130)) !== floor(was / (t > HIT && t < HIT + 1600 ? 40 : 130))) { const f = st.fans[floor(Math.random() * st.fans.length)]; fx(F, SPARK, f.x + rnd(-14, 14), f.y - 34, 1, 0, ['#ffffff'], { life: 0.3, r: 11, cap: 190 }); }
    g.restore();

    /* ---- the towers and their light ---- */
    const tw = over(seg(t, 750, 1600));
    for (const d of [-1, 1]) {
      const lit = t < 1750 + (d > 0 ? 260 : 0) ? 0 : min(1, 0.5 + boing(t, 1750 + (d > 0 ? 260 : 0), 0.05, 0.012) * 0.5) * (0.96 + sin(t / 47 + d) * 0.04);
      at(g, d * W * 0.44, -H * 0.29, d * (1 - tw) * 1.45, () => {
        A(io(seg(t, 700, 900))); g.drawImage(st.tower, -70, -TH, 140, TH);
        for (let i = 0; i < 6; i++) { g.fillStyle = lit ? '#fff9d8' : '#56609a'; g.beginPath(); g.arc(-42 + (i % 3) * 42, -TH + 30 + floor(i / 3) * 44, 15, 0, TAU); g.fill(); }
        if (lit) { A(lit * 0.9); g.drawImage(st.glow, -190, -TH - 130, 380, 380); A(lit); at(g, 0, -TH + 50, 0, () => g.drawImage(st.cone, 0, 0, W * 0.5, H * 0.74), -d, 1); }
      });
    }
    A(1);

    /* ---- the oval ---- */
    g.save(); g.translate(0, (1 - over(seg(t, 0, 850))) * FH * 1.15); g.drawImage(st.field, -W / 2, -FH, W, FH); g.restore();
    const bdrop = seg(t, 1800, 2200), bsq2 = ring(t, 2200, 0.035, 0.009) * 0.1; if (bdrop > 0) { at(g, 0, GY, 0, () => shade(g, BX, 48 * bdrop)); g.save(); g.translate(BX, GY - (1 - inE(bdrop)) * H * 0.9); g.scale(BZ, BZ); bin(s, 0, ring(t, 2200, 0.03, 0.008) * 0.05, hump(seg(t, 2200, 2700)) * 0.3, -bsq2); g.restore(); }
    if (on(2200)) fx(F, PUFF, BX, GY - 6, 8, 130, SAND, { fan: 1.4, life: 0.6, r: 12 });

    /* ---- the umpire ---- */
    const six = hold(t, 11200, 11500, 13800, 14100), toBin = seg(t, 19000, 20000), land = seg(t, 2900, 3700), ux = mix(mix(W / 2 + 80, 470, outE(land)), BX + 6, io(toBin)), uy = mix(mix(-H * 0.62, GY - 14, outE(land)), GY - 104 * BZ, io(toBin)) - hump(toBin) * 120;
    const ufly = t < 3700 ? 1 : toBin > 0 && toBin < 1 ? 1 : six * 0.45, uface = toBin > 0 && toBin < 1 ? -1 : seen && lookX > ux ? 1 : -1;
    if (t > 2900) { if (toBin <= 0 && t > 3700) at(g, 0, GY - 14, 0, () => shade(g, ux, 28)); at(g, ux, uy, 0, () => magpie(s, { fly: ufly, flap: six > 0.2 && (toBin <= 0 || toBin >= 1) ? 0.3 + sin(t / 110) * 0.22 : t / 52, head: seen ? cl(atan2(lookY + 60 - uy, abs(lookX - ux) + 40) * 0.8, -0.8, 0.4) : 0 }), 1.45 * uface, 1.45); }
    if (on(3700)) fx(F, PUFF, 470, GY - 16, 4, 70, SAND, { life: 0.4, r: 8 });

    /* ---- the batter ---- */
    const walk = io(seg(t, 2300, 3900)), qx = mix(-W / 2 - 110, QX, walk), heave = over(seg(t, 3950, 4450)), spinU = seg(t, HIT + 110, HIT + 820), spin = cos(io(spinU) * TAU);
    const qv = abs(qx - st.qx) / dt; st.qph += abs(qx - st.qx) / 15; st.qx = qx;
    const [sb, sa, sl, ssq] = swingOf(t, HIT, -0.45 + sin(t / 420) * 0.05), drag = t < 3950, done = io(seg(t, 10500, 10900));
    let bat = drag ? -1.82 + sin(st.qph) * 0.04 : t < HIT - 1000 ? mix(-1.82, -0.45, heave) : sb, aN = drag ? 0.5 : t < HIT - 1000 ? mix(0.5, -1.2, heave) : sa, aF = NaN, lean = (drag ? 0.12 : 0) + sl + sin(t / 380) * 0.02, head = 0, mouth = 0.15, happy = false, flop = 0.1 + sin(t / 330) * 0.06 + ring(t, 4450, 0.03, 0.006) * 0.4, hatUp = 0, hatR = 0, open: number | undefined;
    let [, qy, , qsq] = travel(t, [[st.tq, 1, 460, 0, 0, 40]], 0), qjx = 0; qsq += ssq + hump(seg(t, 3950, 4200)) * 0.07;
    if (t > HIT) {
      hatUp = 26 * hump(seg(t, HIT, HIT + 560)); flop += ring(t, HIT + 560, 0.03, 0.006) * 0.5; bat = mix(bat, 1.57, io(seg(t, HIT + 110, HIT + 270)));
      const cane = hold(t, HIT + 820, HIT + 1200, 10500, 10900); bat = mix(bat, 2.2, cane); aN = mix(aN, -0.75, cane); if (cane > 0.5) { mouth = 1; open = 1.25; }
      const up = done * (1 - io(seg(t, 14700, 15000))); aN = mix(aN, -0.7, up); bat = mix(bat, 0.78 + sin(t / 108) * 0.2, up);
      const [, jy, ja, js] = travel(t, [[11000, 5, 680, 0, 0, 46]], 0); qy += jy; qsq += js; if (t > 10700 && t < 14700) { mouth = 1; happy = ja > 0; flop -= ja ? 0.35 * sin(ja * PI) : 0; }
      for (let i = 1; i <= 5; i++) if (on(11000 + i * 680)) { fx(F, PUFF, qx, GY - 5, 5, 90, SAND, { fan: 1.5, life: 0.5, r: 10 }); fx(F, STAR, qx + 20, GY - 250, 3, 220, GOLD, { life: 0.7, r: 8 }); }
      const rest = io(seg(t, 14700, 15000)); bat = mix(bat, -0.45 + sin(t / 420) * 0.05, rest); aN = mix(aN, -1.2, rest);
      const bow = hold(t, 14900, 15300, 16000, 16400); lean += bow * 0.32; head += bow * 0.25; hatUp += bow * 14; if (bow) aF = mix(0.4, -2.7, bow);
      const [hx, hy, , hs] = travel(t, [[16820, 1, 500, 0, 26, 74], [17500, 1, 360, 26, 0, 18]], 0), five = hold(t, 16780, 16950, 17250, 17450); qy += hy; qsq += hs; qjx = hx; if (five) { aF = mix(0.4, -2.85, five); happy = true; mouth = 1; }
      const wave = hold(t, 18300, 18600, 22300, 22700); if (wave) { aF = mix(0.4, -2.6 + sin(t / 85) * 0.35, wave); mouth = max(mouth, 0.8 * wave); qy -= abs(sin(t / 190)) * 7 * wave; }
    }
    if (seen && lookX > qx + 30) head += cl(atan2(lookY - GY + 130, lookX - qx) * 0.42, -0.42, 0.12);
    if (t - st.tq < 460) { happy = true; mouth = 1; }
    if (isNaN(aF)) { const gx = -12 - 25 * sin(aN), gy = -43 + 25 * cos(aN); aF = atan2(17 - gx, gy + 45); }
    if (drag && walk > 0.02 && walk < 0.98 && floor(t / 90) !== floor(was / 90)) fx(F, PUFF, qx - 150 * QZ * 0.62, GY - 4, 1, 40, SAND, { life: 0.5, r: 8 });
    if (t > 2300) {
      g.save(); g.translate(0, GY); shade(g, qx, 56, -qy);
      const Q: QkO = { ph: st.qph, step: cl(qv / 70), lean, head, open, happy, mouth, armN: aN, armF: aF, hat: true, flop, hatUp, hatR };
      Q.near = () => { const sw = seg(t, HIT - 110, HIT + 90); if (sw > 0 && sw < 1) { const a1 = bat - aN - PI / 2, a0 = a1 - 0.85 * sin(sw * PI); g.fillStyle = 'rgba(255,240,190,.42)'; g.beginPath(); g.arc(0, 0, 126, a0, a1); g.arc(0, 0, 52, a1, a0, true); g.closePath(); g.fill(); } put(s, BAT, 0, 0, bat - aN); };
      at(g, qx + qjx, qy, 0, () => quok(s, t, Q), QZ * spin * (1 + qsq), QZ * (1 - qsq)); g.restore();
    }

    /* ---- the bowler ---- */
    const rLegs: Leg[] = [[2600, 3, 420, W / 2 + 160, RX0, 50], [4800, 4, 375, RX0, 330, 44], [6300, 1, 350, 330, 260, 58], [6650, 2, 450, 260, 170, 18], [14000, 4, 430, 170, -262, 42]];
    let [rx, ry, rair, rsq] = travel(t, rLegs, W / 2 + 160); const tj = travel(t, [[st.tr, 1, 500, 0, 0, 60]], 0); if (rair === 0 && t - st.tr < 700) { ry += tj[1]; rair = tj[2]; rsq += tj[3]; }
    const R: RooO = { armN: [0.3, -0.9], armF: [-0.1, -0.7], shirt: R_GOLD, hat: R_HATW, mouth: 0, body: 0 }, five = hold(t, 16700, 16950, 17250, 17500);
    const legs = rooLegs(rair, 0.55 * hold(t, 4400, 4650, 4800, 4900) + max(0, rsq) * 1.6 + five * 0.3); R.lg = legs.lg; R.drop = legs.drop; R.tail = legs.tail; R.ear = legs.ear;
    const toss = seg(t, 3900, 4600), tossed = toss > 0.2 && toss < 0.95, tossY = tossed ? -150 * 4 * ((toss - 0.2) / 0.75) * (1 - (toss - 0.2) / 0.75) : 0;
    if (t < 4700) { const lift = hold(t, 3850, 4050, 4550, 4750); R.armN = [mix(0.3, -1.35, lift) - hump(seg(t, 4000, 4200)) * 0.35, mix(-0.9, -0.5, lift)]; if (tossed) R.head = -0.4 * hump((toss - 0.2) / 0.75); }
    else if (t < 7500) {
      const run = seg(t, 4800, 6300), wind = seg(t, 6300, REL), thru = outE(seg(t, REL, 7000)), rest = io(seg(t, 7000, 7450));
      const a = t < 6300 ? mix(0.3, 0.95, io(seg(t, 4400, 4800))) : t < 7000 ? 0.95 + 2.45 * (wind * wind * 0.6 + wind * 0.4) + 2.4 * thru : mix(-0.48, 0.3, rest);
      R.armN = [a, t < 6300 ? mix(-0.9, -0.2, run) : t < 7000 ? 0 : mix(0, -0.9, rest)]; R.armF = [mix(mix(-0.1, -2.6, io(seg(t, 6100, 6450))), 0.7, io(seg(t, 6500, 6750))) * (1 - rest) - 0.1 * rest, -0.4];
      R.body = mix(mix(0.13 * run, -0.16, io(seg(t, 6300, 6500))), 0.32, io(seg(t, 6500, 6700))) * (1 - io(seg(t, 6850, 7400))); R.mouth = t > 6250 ? 1 : 0;
    } else {
      const watch = hold(t, HIT, HIT + 250, 10500, 10800), slump = hold(t, 10600, 10900, 11400, 11750), clap = hold(t, 11800, 12100, 13700, 13950), yay = hold(t, 17600, 17900, 19300, 19600), bye = hold(t, 19800, 20100, 22300, 22700), c = sin(t / 62) * 0.28;
      let a0 = 0.3, a1 = -0.9, f0 = -0.1, f1 = -0.7;
      a0 = mix(a0, -0.4, watch); a1 = mix(a1, -0.4, watch); a0 = mix(a0, 0.15, slump); a1 = mix(a1, -0.1, slump); a0 = mix(a0, -0.95 + c, clap); a1 = mix(a1, -0.8, clap); f0 = mix(f0, -1.1 - c, clap); f1 = mix(f1, -0.75, clap);
      a0 = mix(a0, -1.12, five); a1 = mix(a1, -0.2, five); a0 = mix(a0, -3.5, yay); a1 = mix(a1, 0.2, yay); f0 = mix(f0, -2.55, yay); f1 = mix(f1, -0.2, yay); f0 = mix(f0, -2.75 + sin(t / 85) * 0.32, bye); f1 = mix(f1, -0.25, bye);
      R.armN = [a0, a1]; R.armF = [f0, f1]; R.body = slump * 0.13 + five * 0.2; R.ear = (R.ear ?? 0) - slump * 0.5; R.head = slump * 0.22; R.happy = clap + five + yay + bye > 0.5 || t - st.tr < 500; R.mouth = max(watch * 0.9, clap * 0.7, five, yay, bye * 0.7); if (watch > 0.5 && t < HIT + 1500) R.open = 1.3;
    }
    if (seen && lookX < rx) R.head = (R.head ?? 0) + cl(atan2(lookY - GY + 240, rx - lookX) * 0.7, -0.62, 0.2);
    for (const [t0, n, ms] of rLegs) for (let i = 1; i <= n; i++) if (on(t0 + i * ms)) fx(F, PUFF, travel(t0 + i * ms, rLegs, 0)[0], GY - 5, 5, 100, SAND, { fan: 1.5, life: 0.5, r: 11 });
    st.rx = rx; st.ry = GY + ry * RZ;
    if (t > 2600) {
      g.save(); g.translate(0, GY); shade(g, rx, 84, -ry * RZ); const hand = rooHand(R); if (t < REL) R.near = tossed ? undefined : () => ball(s, 0, 6, t / 300);
      at(g, rx, ry * RZ, 0, () => kanga(s, t, R), -RZ * (1 + rsq), RZ * (1 - rsq));
      if (t < REL) { st.bx = rx - hand[0] * RZ; st.by = GY + ry * RZ + (hand[1] + 4) * RZ + tossY * 1.3; if (tossed) ball(s, st.bx, st.by - GY, t / 60, 0, 1.45); }
      g.restore();
    }
    if (on(17060)) { fx(F, STAR, -356, GY - 176, 7, 300, GOLD, { life: 0.7, r: 9 }); fx(F, SPARK, -356, GY - 176, 10, 260, GOLD, { life: 0.6, r: 9 }); }

    /* ---- the ball in the air, and the star it becomes ---- */
    if (!isNaN(bx)) {
      st.bx = bx; st.by = by; if (t >= HIT) fx(F, SPARK, bx + rnd(-8, 8), by + rnd(-8, 8), 2, 70, GOLD, { life: 0.7, r: 7 * bz, cap: 170 });
      g.save(); g.translate(0, GY); if (t < HIT) shade(g, bx, 16, GY - by, 0.2); ball(s, bx, by - GY, bx / 13, bsq, bz); g.restore();
    }
    if (star) {
      st.bx = P2[0]; st.by = P2[1]; const born = boing(t, STAR, 0.02, 0.005), tw2 = 1 + sin(t / 210) * 0.18 + hump(seg(t, st.tball, st.tball + 500)) * 0.8;
      A(0.85); g.drawImage(st.glow, P2[0] - 70 * born, P2[1] - 70 * born, 140 * born, 140 * born); A(1); g.fillStyle = '#fff8d0'; twinkle(g, P2[0], P2[1], 30 * born * tw2); g.fillStyle = '#fff'; twinkle(g, P2[0], P2[1], 13 * born * tw2);
    }
    if (on(BNC)) fx(F, PUFF, -120, GY - 6, 6, 100, SAND, { fan: 1.3, life: 0.5, r: 10 });
    if (on(HIT)) { fx(F, STAR, XC, YC, 12, 480, GOLD, { life: 0.8, r: 12 }); fx(F, SPARK, XC, YC, 18, 420, GOLD, { life: 0.7, r: 13 }); s.dust(s.w * 0.5 + XC * s.k, s.h * 0.86 + YC * s.k, 18); s.sound('pop'); }
    if (t >= HIT && t < HIT + 420) { const u = (t - HIT) / 420; g.strokeStyle = '#fff3b8'; for (const d of [0, 0.3]) { const q = u - d; if (q > 0) { A(1 - q); g.lineWidth = 7 * (1 - q); g.beginPath(); g.arc(XC, YC, 26 + q * 190, 0, TAU); g.stroke(); } } A(1); }
    if (on(STAR)) { fx(F, SPARK, P2[0], P2[1], 16, 240, GOLD, { life: 0.9, r: 10 }); s.sound('found'); }

    /* ---- confetti: rockets from behind the stand, and paper from the sky ---- */
    for (const [tb, fx0, fy0] of BURSTS) {
      const x = fx0 * W, y = fy0 * H, u = seg(t, tb - 420, tb);
      if (u > 0 && u < 1) { const yy = mix(-H * 0.5, y, outE(u)); g.strokeStyle = '#ffe9a8'; g.lineWidth = 4; g.lineCap = 'round'; A(0.9); g.beginPath(); g.moveTo(x, yy + 46 * (1 - u)); g.lineTo(x, yy); g.stroke(); A(1); g.fillStyle = '#fff'; twinkle(g, x, yy, 9); }
      if (on(tb)) { fx(F, CONF, x, y, 30, 520, PAPER, { life: 1.8, r: 9, cap: 170 }); fx(F, SPARK, x, y, 8, 380, GOLD, { life: 0.8, r: 9, cap: 170 }); }
    }
    if (t > 10900 && t < 21600 && t >= st.next) { st.next = t + 85; fx(st.rain, CONF, rnd(-W / 2, W / 2), -H * 0.98, 1, 60, PAPER, { dir: PI / 2, fan: 0.6, life: 3.6, r: 8, cap: 60 }); }
    drawFx(g, st.rain, dt, fade); drawFx(g, F, dt, fade);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toCentre(s, x, y), { W, H } = st, F = st.fx;
    if (!isNaN(st.bx) && near(X, Y, st.bx, st.by, 120)) { st.tball = t; fx(F, SPARK, st.bx, st.by, 18, 380, GOLD, { life: 0.8, r: 11, cap: 190 }); fx(F, STAR, st.bx, st.by, 7, 320, GOLD, { life: 0.8, r: 9, cap: 190 }); s.dust(x, y, 14); s.sound('pop'); return true; }
    if (near(X, Y, W * 0.19, -H * 0.8, 90)) { st.tmoon = t; fx(F, SPARK, W * 0.19, -H * 0.8, 10, 260, GOLD, { life: 0.8, r: 9, cap: 190 }); s.sound('found'); return true; }
    if (near(X, Y, st.qx, -H * 0.15 - 100, 120) && t > 3900) { if (t - st.tq > 460) st.tq = t; s.dust(x, y, 10); s.sound('jingle'); return true; }
    if (near(X, Y, st.rx, st.ry - 150, 140) && t > 7600) { if (t - st.tr > 500) st.tr = t; s.dust(x, y, 10); s.sound('jingle'); return true; }
    if (abs(X) < W * 0.47 && Y > -H * 0.64 && Y < -H * 0.3 && t > 2600) { st.waves.push([t, X, 0]); if (st.waves.length > 8) st.waves.shift(); s.dust(x, y, 8); s.sound('jingle'); return true; }
    return false;
  }
});

/* ================================================================== *
 * 4. New toys out on the loose along the foot (the holidays): a train of building bricks, a wind-up robot with a yo-yo,
 *    and a radio-controlled car with a quokka at the wheel. Nothing stands still: the page's buttons are only ever passed.
 * ================================================================== */
const brick = (x: number, y: number, w: number, h: number, c: string, d: string, studs = 0): string => `${Array.from({ length: studs }, (_, i) => `<rect x="${x + (w / studs) * (i + 0.5) - 6}" y="${y - 6}" width="12" height="8" rx="2.500" fill="${c}" stroke="${d}" stroke-width="1.400"/>`).join('')}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3.500" fill="${c}" stroke="${d}" stroke-width="1.600"/><path d="M${x + 4} ${y + 4.5} H${x + w - 4}" stroke="#fff" stroke-width="2.400" stroke-linecap="round" opacity=".45"/><rect x="${x + 1}" y="${y + h * 0.62}" width="${w - 2}" height="${h * 0.38 - 1}" rx="3" fill="${d}" opacity=".2"/>`;
const T_ENG = part('teng', -66, -100, 140, 104, `${brick(26, -84, 20, 24, '#3b4a63', '#1c2536')}<rect x="22" y="-91" width="28" height="9" rx="3" fill="#55678a" stroke="#1c2536" stroke-width="1.600"/>${brick(-8, -62, 62, 30, '#1fae6a', '#0d7444', 3)}${brick(-54, -78, 46, 46, '#2f8dff', '#1c56bd')}<rect x="-46" y="-70" width="28" height="21" rx="4" fill="#d7efff" stroke="#1c56bd" stroke-width="1.600"/><path d="M-42 -54 L-30 -66" stroke="#fff" stroke-width="3" stroke-linecap="round"/>${brick(-60, -89, 58, 11, '#ffc21a', '#c98a00', 2)}${brick(-58, -34, 118, 18, '#ef3340', '#a81526')}<path d="M60 -16 L72 -16 L60 -34Z" fill="#ffc21a" stroke="#c98a00" stroke-width="1.600" stroke-linejoin="round"/><circle cx="56" cy="-47" r="6.500" fill="#fff6c8" stroke="#c98a00" stroke-width="1.600"/>`);
const T_WAG = [
  part('twag0', -48, -72, 96, 76, `${brick(-30, -58, 36, 24, '#ffc21a', '#c98a00', 2)}${brick(6, -50, 28, 16, '#ff7ac0', '#c23f88', 2)}${brick(-42, -34, 84, 18, '#2f8dff', '#1c56bd')}`),
  part('twag1', -48, -92, 96, 96, `<rect x="-5" y="-44" width="10" height="12" fill="#7a4a22"/><path d="M0 -84 L18 -60 H10 L24 -42 H-24 L-10 -60 H-18Z" fill="#1f8a4c" stroke="#0d5c30" stroke-width="1.600" stroke-linejoin="round"/><circle cx="-8" cy="-50" r="3.200" fill="#ff5d5d"/><circle cx="8" cy="-52" r="3.200" fill="#ffd23f"/><circle cx="1" cy="-64" r="3.200" fill="#5cc8ff"/><path d="M0 -92 l2.600 5.200 5.800 .8 -4.200 4 1 5.800 -5.200 -2.800 -5.200 2.800 1 -5.800 -4.200 -4 5.800 -.8z" fill="#ffd23f" stroke="#c98a00" stroke-width="1"/>${brick(-42, -34, 84, 18, '#1fae6a', '#0d7444')}`),
  part('twag2', -48, -76, 96, 80, `<rect x="-22" y="-62" width="44" height="28" rx="3" fill="#b04dff" stroke="#7b1fb8" stroke-width="1.600"/><rect x="-5" y="-62" width="10" height="28" fill="#ffd23f"/><rect x="-22" y="-52" width="44" height="8" fill="#ffd23f"/><path d="M0 -62 c-12 -14 -14 0 0 0 c12 -14 14 0 0 0" fill="none" stroke="#ffd23f" stroke-width="3.400"/>${brick(-42, -34, 84, 18, '#ff8a1f', '#c96206')}`)];
const T_WHEEL = part('twheel', -17, -17, 34, 34, `<circle r="14.500" fill="#3b4a63" stroke="#11151c" stroke-width="1.800"/><path d="M-10 0 H10 M0 -10 V10" stroke="#9fb0c9" stroke-width="2.600" stroke-linecap="round"/><circle r="5" fill="#ffc21a" stroke="#c98a00" stroke-width="1.400"/>`);
const B_LEG = part('bleg', -11, -4, 28, 46, `<rect x="-7" y="-2" width="14" height="32" rx="3" fill="#9fb0c9" stroke="#4d5d70" stroke-width="1.600"/><path d="M-7 8 h14 M-7 16 h14" stroke="#4d5d70" stroke-width="1.400"/><rect x="-9" y="28" width="24" height="11" rx="4" fill="#5d6f84" stroke="#33415a" stroke-width="1.600"/>`);
const B_BODY = part('bbody', -32, -62, 64, 64, `<rect x="-28" y="-58" width="56" height="56" rx="9" fill="#35c2b0" stroke="#187a70" stroke-width="1.800"/><rect x="12" y="-56" width="14" height="52" rx="6" fill="#187a70" opacity=".25"/><rect x="-18" y="-48" width="34" height="24" rx="4" fill="#effcf9" stroke="#187a70" stroke-width="1.600"/><circle cx="-8" cy="-36" r="6.500" fill="#ef3340" stroke="#a81526" stroke-width="1.400"/><path d="M4 -42 h8 M4 -36 h8 M4 -30 h8" stroke="#187a70" stroke-width="2" stroke-linecap="round"/><path d="M-27 -14 H27" stroke="#ffc21a" stroke-width="5"/><circle cx="-20" cy="-52" r="2" fill="#187a70"/><circle cx="20" cy="-52" r="2" fill="#187a70"/>`);
const B_HEAD = part('bhead', -30, -44, 60, 46, `<rect x="-27" y="-30" width="6" height="14" rx="2" fill="#5d6f84"/><rect x="21" y="-30" width="6" height="14" rx="2" fill="#5d6f84"/><rect x="-22" y="-40" width="44" height="38" rx="8" fill="#8fe3d6" stroke="#187a70" stroke-width="1.800"/><circle cx="-2" cy="-24" r="8" fill="#fff7c2" stroke="#c98a00" stroke-width="1.600"/><circle cx="14" cy="-24" r="6.500" fill="#fff7c2" stroke="#c98a00" stroke-width="1.600"/><rect x="-4" y="-12" width="22" height="6" rx="2" fill="#187a70"/><path d="M2 -12 v6 M8 -12 v6 M13 -12 v6" stroke="#8fe3d6" stroke-width="1.600"/>`);
const B_ARM = part('barm', -9, -6, 22, 46, `<rect x="-5" y="-4" width="10" height="30" rx="5" fill="#9fb0c9" stroke="#4d5d70" stroke-width="1.600"/><path d="M-6 26 C-8 38 8 40 9 30" stroke="#5d6f84" stroke-width="5" fill="none" stroke-linecap="round"/>`);
const B_KEY = part('bkey', -30, -14, 34, 28, `<path d="M0 0 H-12" stroke="#c98a00" stroke-width="4" stroke-linecap="round"/><path d="M-12 0 C-14 -14 -27 -12 -26 -4 C-25 2 -16 1 -12 0 C-16 -1 -25 -2 -26 4 C-27 12 -14 14 -12 0Z" fill="#ffc21a" stroke="#c98a00" stroke-width="1.800" stroke-linejoin="round"/>`);
const YOYO = part('yoyo', -14, -14, 28, 28, `<circle r="12" fill="#ff5d8f" stroke="#b81c4d" stroke-width="1.800"/><circle r="7" fill="#ffd23f" stroke="#c98a00" stroke-width="1.200"/><path d="M0 -6 L1.800 -1.800 L6 -1.800 L2.600 1 L4 5.500 L0 2.800 L-4 5.500 L-2.600 1 L-6 -1.800 L-1.800 -1.800Z" fill="#ff5d8f"/>`);
const C_BODY = part('cbody', -84, -66, 168, 62, `<path d="M-78 -48 h20 v7 h-20z" fill="#ffc21a" stroke="#c98a00" stroke-width="1.600" stroke-linejoin="round"/><path d="M-70 -42 v8" stroke="#33415a" stroke-width="4"/><path d="M-74 -20 C-76 -34 -62 -38 -46 -38 L-10 -38 C-2 -38 4 -34 10 -30 L34 -30 C54 -30 70 -26 76 -17 L76 -10 L-74 -10Z" fill="#ef3340" stroke="#a81526" stroke-width="1.800" stroke-linejoin="round"/><path d="M-62 -24 H60" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".9"/><path d="M-62 -17 H66" stroke="#ffc21a" stroke-width="3" stroke-linecap="round"/><circle cx="70" cy="-19" r="5" fill="#fff6c8" stroke="#c98a00" stroke-width="1.400"/><rect x="66" y="-12" width="14" height="6" rx="3" fill="#33415a"/><rect x="-80" y="-12" width="12" height="6" rx="3" fill="#33415a"/>`);
const C_BAR = part('cbar', -44, -64, 48, 30, `<path d="M-38 -38 C-38 -62 -2 -62 -2 -38" stroke="#33415a" stroke-width="4.600" fill="none" stroke-linecap="round"/>`);
const C_WHEEL = part('cwheel', -20, -20, 40, 40, `<circle r="17" fill="#2b3444" stroke="#11151c" stroke-width="2"/><circle r="17" fill="none" stroke="#55678a" stroke-width="3.400" stroke-dasharray="5 5.680"/><circle r="8.500" fill="#ffc21a" stroke="#c98a00" stroke-width="1.600"/><circle cx="0" cy="-4.500" r="1.800" fill="#c98a00"/><circle cx="3.900" cy="2.200" r="1.800" fill="#c98a00"/><circle cx="-3.900" cy="2.200" r="1.800" fill="#c98a00"/>`);
const TOY_ALL: readonly Part[] = [T_ENG, ...T_WAG, T_WHEEL, B_LEG, B_BODY, B_HEAD, B_ARM, B_KEY, YOYO, C_BODY, C_BAR, C_WHEEL, Q_HEAD, Q_EAR];
type CarLeg = readonly [number, number, number, number, number];
const carLegs = (W: number): readonly CarLeg[] => [[1400, 3000, -190, W * 0.62, 1], [3500, 5000, W * 0.62, W * 0.14, -1], [5500, 7200, W * 0.14, W * 0.8, 1], [7200, 9400, W * 0.8, W * 0.9, 1], [9900, 11900, W * 0.9, W * 0.36, -1], [12400, 14400, W * 0.36, W + 270, 1]];
/** the car on its lap at its own time c: where, which way it faces (through 0 in a turn) and how hard it is turning */
const carAt = (c: number, W: number): [number, number, number] => {
  let px = -190, pd = 1, pe = 0;
  for (const [t0, t1, x0, x1, d] of carLegs(W)) {
    if (c < t0) { const u = seg(c, pe, t0); return pd === d ? [px, d, 0] : [px + pd * 34 * hump(u), pd * cos(PI * io(u)), hump(u)]; }
    if (c < t1) { const u = (c - t0) / (t1 - t0); return [mix(x0, x1, t1 === 14400 ? u * u * (1.6 - 0.6 * u) : io(u)), d, 0]; }
    px = x1; pd = d; pe = t1;
  }
  return [px, pd, 0];
};
interface Toys { fx: Fx[]; prev: number; carT: number; carX: number; carV: number; pitch: number; wrot: number; dn: number; wh: number; robX: number; robPh: number; rew: number; flag: number; fv: number; tRob: number; tTrain: number; tYo: number; face: number }
const TY = { MS: 15400, STALL: 5600, RV: 150 } as const;
const toys = act<Toys>({
  id: 'hl-toys', kind: 'hol', modes: ['page'], ms: TY.MS, weight: 1.3, phone: false,
  start: (s) => { warm(s, TOY_ALL); return { fx: [], prev: -1, carT: 0, carX: -190, carV: 0, pitch: 0, wrot: 0, dn: -1e9, wh: -1e9, robX: s.w / s.k + 80, robPh: 0, rew: 1e9, flag: 0, fv: 0, tRob: -1e9, tTrain: -1e9, tYo: -1e9, face: 1 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx; st.prev = t;
    /* ---- the brick train, behind ---- */
    const ex = -90 + 0.158 * t, toot = t - st.tTrain, PUFFS = ['#d5deea', '#e6ecf4', '#c3cfdf'];
    g.save(); g.translate(0, -7); g.scale(0.94, 0.94); const ex1 = ex / 0.94;
    for (let i = 3; i >= 0; i--) {
      const x = ex1 - (i ? 24 + i * 96 : 0), hop = travel(t, [[st.tTrain + i * 110, 1, 420, 0, 0, i ? 26 : 18]], 0), bob = sin(t / 170 - i * 0.9);
      if (x < -80 || x > W / 0.94 + 80) continue;
      shade(g, x, i ? 44 : 62, -hop[1]);
      if (i) { g.strokeStyle = '#33415a'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 40, -22); g.lineTo(x + 58, -22); g.stroke(); }
      at(g, x, hop[1] - abs(bob) * 2.2, bob * 0.018, () => { put(s, i ? T_WAG[i - 1] : T_ENG); for (const wx of i ? [-26, 26] : [-38, 0, 40]) put(s, T_WHEEL, wx, -15, (ex / 14.5) + i); }, 1 + hop[3], 1 - hop[3]);
    }
    g.restore();
    if (ex > -60 && ex < W + 40 && floor(t / 300) !== floor(was / 300)) fx(F, PUFF, ex + 34, -98, 1, 26, PUFFS, { dir: -PI / 2 - 0.7, fan: 0.25, life: 1.1, r: 8 });
    if (toot >= 0 && toot < 60 && on(st.tTrain)) fx(F, PUFF, ex + 34, -100, 7, 120, PUFFS, { dir: -PI / 2, fan: 0.7, life: 1, r: 11 });

    /* ---- the car's own clock: it stops for a doughnut and makes the time up afterwards ---- */
    const dn = (t - st.dn) / 950, spinning = dn >= 0 && dn < 1, wheelie = hump(seg(t, st.wh, st.wh + 760)) ** 0.6;
    if (!spinning) st.carT += dt * 1000 * (st.carT < t - 30 ? 1.4 : 1); st.carT = min(st.carT, t);
    const [cx, cf, turn] = carAt(st.carT, W), v = (cx - st.carX) / dt, acc = (v - st.carV) / dt; st.carV = v; st.wrot += (cx - st.carX) / 17; st.carX = cx;
    st.pitch = mix(st.pitch, cl(-acc * 0.00005 * Math.sign(cf || 1), -0.1, 0.1), min(1, dt * 9)); if (abs(cf) > 0.3) st.face = Math.sign(cf);
    const face = spinning ? st.face * cos(dn * TAU * 2) : cf, bye = hold(st.carT, 7500, 7800, 9000, 9300);

    /* ---- the wind-up robot and its yo-yo ---- */
    const stalled = t > TY.STALL + 600 && t < st.rew; if (stalled && (abs(cx - st.robX) < 60 || t > 8000)) st.rew = t;
    const rv = t < 300 ? 0 : t < TY.STALL ? 1 : t < st.rew ? 1 - io(seg(t, TY.STALL, TY.STALL + 600)) : mix(0, 1.9, io(seg(t, st.rew + 150, st.rew + 600))) * (1 - 0.47 * io(seg(t, st.rew + 900, st.rew + 3600))) * (t > 14600 && st.robX > -40 ? 1.7 : 1);
    st.robX -= TY.RV * rv * dt; st.robPh += rv * dt * 7.4;
    const droop = t > TY.STALL && t < st.rew + 400 ? io(seg(t, TY.STALL + 200, TY.STALL + 700)) * (1 - over(seg(t, st.rew, st.rew + 400))) : 0, spring = ring(t, st.rew, 0.03, 0.005), a = sin(st.robPh), tapR = t - st.tRob;
    if (st.robX > -90 && st.robX < W + 100) {
      const rx = st.robX, lift = abs(a) * 3 * min(1, rv), look = tapR >= 0 && tapR < 700 ? cos((tapR / 700) * TAU) : 1;
      shade(g, rx, 40);
      at(g, rx, -lift, droop * 0.2 + spring * 0.1, () => {
        put(s, B_LEG, -8, -40, -a * 0.42 * min(1, rv)); put(s, B_ARM, -4, -86, a * 0.5 * min(1, rv) + droop * 0.3);
        put(s, B_KEY, -27, -64, 0, 1, cos(st.robPh * 2.4 + (t > st.rew ? (t - st.rew) / 30 * exp(-(t - st.rew) / 400) : 0)));
        put(s, B_BODY, 0, -38); put(s, B_LEG, 8, -40, a * 0.42 * min(1, rv));
        at(g, 0, -96, droop * 0.25 + sin(st.robPh * 2) * 0.03, () => {
          const an = -0.25 * sin(st.robPh * 2 - 1) * min(1, rv) - spring * 0.9 + ring(t, st.tRob, 0.04, 0.006) * 0.7; g.strokeStyle = '#4d5d70'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-4, -38); g.quadraticCurveTo(-4 + an * 8, -50, -4 + an * 22, -60); g.stroke(); g.fillStyle = '#ef3340'; g.strokeStyle = '#a81526'; g.lineWidth = 1.6; g.beginPath(); g.arc(-4 + an * 22, -62, 6, 0, TAU); g.fill(); g.stroke();
          at(g, 0, 0, 0, () => { put(s, B_HEAD); const open = droop > 0.5 ? 0.25 : blink(t, 4); g.fillStyle = INK; g.beginPath(); g.ellipse(0, -24, 3.6, 3.6 * open, 0, 0, TAU); g.ellipse(15, -24, 3, 3 * open, 0, 0, TAU); g.fill(); }, look, 1);
        });
        // the yo-yo from the front claw: down, a sleep at the foot of the string, and up; round the world when it is touched
        const arm = -1.05 + a * 0.12 * min(1, rv) + droop * 0.7, hx = 4 + 36 * sin(-arm), hy = -86 + 36 * cos(arm), yq = (t / 1500) % 1, len = droop > 0.3 ? mix(16, 58, droop) : 14 + 44 * (yq < 0.3 ? outE(yq / 0.3) : yq < 0.55 ? 1 : 1 - io((yq - 0.55) / 0.45)), world = t - st.tYo, wa = world >= 0 && world < 700 ? io(world / 700) * TAU : 0;
        const yx = hx + sin(wa) * 52 * (wa ? 1 : 0) + (wa ? 0 : sin(t / 300) * 2), yy = wa ? hy + cos(wa) * 52 : hy + len;
        g.strokeStyle = '#6b7c93'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(hx, hy + 2); g.lineTo(yx, yy); g.stroke(); put(s, YOYO, yx, yy, t / (droop > 0.5 ? 400 : 45));
        put(s, B_ARM, 4, -86, arm);
      }, -1, 1);
      if (rv > 0.3 && floor(st.robPh / PI) !== floor((st.robPh - rv * dt * 7.4) / PI)) fx(F, PUFF, rx, -3, 1, 30, SAND, { life: 0.35, r: 5 });
    }
    if (on(st.rew) && st.rew < 1e8) { fx(F, STAR, st.robX, -150, 5, 220, GOLD, { life: 0.7, r: 7 }); fx(F, SPARK, st.robX + 28, -66, 6, 160, GOLD, { life: 0.5, r: 7 }); }

    /* ---- the car, in front ---- */
    if (cx > -180 && cx < W + 180) {
      st.fv += ((-v * 0.0009 - st.flag) * 90 - st.fv * 7) * dt; st.flag += st.fv * dt;
      const hop = travel(st.carT, [[7200, 1, 460, 0, 0, 34]], 0), dir = face >= 0 ? 1 : -1, wd = spinning ? 0 : wheelie;
      shade(g, cx, 76 * max(0.3, abs(face)), -hop[1]);
      at(g, cx, hop[1] + 2, 0, () => {
        at(g, -48, -17, -wd * 0.62 - st.pitch, () => {
          g.translate(48, 17 - abs(sin(t / 55)) * 0.8);
          const fl = cl(st.flag * dir, -0.9, 0.9); g.strokeStyle = '#33415a'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-58, -38); g.quadraticCurveTo(-60 - fl * 14, -66, -60 - fl * 34, -92); g.stroke();
          g.fillStyle = '#ff8a1f'; g.strokeStyle = '#c96206'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-60 - fl * 34, -92); g.lineTo(-60 - fl * 34 - 20, -86 + sin(t / 70) * 3); g.lineTo(-60 - fl * 30, -80); g.closePath(); g.fill(); g.stroke();
          put(s, C_BAR);
          // the driver: ears back in the wind, scarf streaming
          const sp = cl(abs(v) / 700), wv = t / 85; g.strokeStyle = '#ef3340'; g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-18, -42); g.quadraticCurveTo(-36, -46 + sin(wv) * 5 * sp, -52 - sp * 12, -40 + sin(wv + 1) * 8 * sp + (1 - sp) * 16); g.stroke();
          at(g, -20, -38, -0.05 - st.pitch + sin(t / 140) * 0.03, () => { const e = sp * 0.9; put(s, Q_EAR, -20 - e * 3, -46 + e * 4, 0); put(s, Q_EAR, 23 - e * 5, -48 + e * 2, 0); put(s, Q_HEAD); const joy = spinning || wd > 0.1 || bye > 0.5 || hop[2] > 0; eye(g, -5, -31, 4.8, blink(t, 5), 0.5, joy); eye(g, 22, -32, 4.4, blink(t, 5), 0.5, joy); smile(g, 16, -12, 17, joy ? 1 : 0.35); }, 0.78);
          if (bye > 0.02) { g.strokeStyle = '#8a5a36'; g.lineWidth = 9; g.beginPath(); g.moveTo(-8, -40); g.lineTo(-2 + sin(t / 90) * 7 * bye, -40 - 26 * bye); g.stroke(); g.fillStyle = '#a9743f'; g.beginPath(); g.arc(-2 + sin(t / 90) * 7 * bye, -42 - 26 * bye, 6, 0, TAU); g.fill(); }
          put(s, C_BODY); put(s, C_WHEEL, 48, -17, st.wrot * dir);
        });
        put(s, C_WHEEL, -48, -17, st.wrot * dir);
      }, face || 0.02, 1);
      // tyre dust: on a turn, on the doughnut, and off the line
      if (turn > 0.2 || spinning) fx(F, PUFF, cx + rnd(-50, 50), -6, 1, 110, SAND, { fan: 1.2, life: 0.6, r: 11, cap: 120 });
      else if (abs(acc) > 900 && abs(v) > 60 && floor(t / 70) !== floor(was / 70)) fx(F, PUFF, cx - dir * 62, -5, 1, 60, SAND, { dir: dir > 0 ? PI : 0, fan: 0.6, life: 0.45, r: 8, cap: 120 });
      if (spinning && floor(t / 120) !== floor(was / 120)) fx(F, STAR, cx, -70, 1, 240, GOLD, { life: 0.6, r: 7 });
    }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toFloor(s, x, y), F = st.fx;
    if (near(X, Y, st.carX, -50, 110)) {
      if (t - st.wh > 800 && t - st.dn > 1000) { st.wh = t; if (t < 12400) st.dn = t + 700; }
      fx(F, STAR, st.carX, -80, 6, 280, GOLD, { life: 0.7, r: 8 }); s.dust(x, y, 12); s.sound('pop'); return true;
    }
    if (near(X, Y, st.robX - 36, -28, 44)) { if (t - st.tYo > 700) st.tYo = t; s.dust(x, y, 8); s.sound('jingle'); return true; }
    if (near(X, Y, st.robX, -80, 80)) { if (t - st.tRob > 700) st.tRob = t; fx(F, SPARK, st.robX, -150, 7, 200, GOLD, { life: 0.6, r: 7 }); s.dust(x, y, 8); s.sound('jingle'); return true; }
    const ex = -90 + 0.158 * t; if (X > ex - 400 && X < ex + 80 && Y > -110) { if (t - st.tTrain > 900) st.tTrain = t; s.dust(x, y, 8); s.sound('jingle'); return true; }
    return false;
  }
});

/* ================================================================== *
 * 10. Summer holidays (centre stage): a paper-cut diorama that builds itself layer by layer and then comes alive
 * ================================================================== */
const SUN = part('sun', -70, -70, 140, 140, `<circle r="62" fill="#ffd23f" stroke="#e09a00" stroke-width="2"/><circle r="50" fill="#ffe27a"/><circle cx="-27" cy="15" r="9" fill="#ff9a6b" opacity=".6"/><circle cx="27" cy="15" r="9" fill="#ff9a6b" opacity=".6"/>`);
const SUN_RAYS = part('sunrays', -116, -116, 232, 232, Array.from({ length: 12 }, (_, i) => { const a = (i * PI) / 6, q = (r: number, d: number): string => `${(cos(a + d) * r).toFixed(1)} ${(sin(a + d) * r).toFixed(1)}`; return `<path d="M${q(73, -0.16)} L${q(i % 2 ? 98 : 112, 0)} L${q(73, 0.16)}Z" fill="${i % 2 ? '#ffc21a' : '#ffad1a'}" stroke="#e09a00" stroke-width="1.600" stroke-linejoin="round"/>`; }).join(''));
const CLOUD = part('cloud', -88, -42, 180, 78, `<path d="M-58 28 C-78 28 -78 0 -54 0 C-54 -22 -20 -28 -10 -10 C0 -32 40 -28 42 -2 C68 -6 82 28 56 28Z" fill="#14509a" opacity=".14"/><path d="M-62 22 C-82 22 -82 -6 -58 -6 C-58 -28 -24 -34 -14 -16 C-4 -38 36 -34 38 -8 C64 -12 78 22 52 22Z" fill="#fff" stroke="#bcd6ee" stroke-width="1.800" stroke-linejoin="round"/>`);
const UMB_X = [-150, -100, -50, 0, 50, 100, 150];
const UMB_TOP = part('umb', -160, -102, 320, 126, `${UMB_X.slice(0, 6).map((x, i) => `<path d="M0 -88 C${x * 0.7} -70 ${x} -30 ${x} 0 Q${x + 25} 15 ${x + 50} 0 C${x + 50} -30 ${(x + 50) * 0.7} -70 0 -88Z" fill="${i % 2 ? '#fffaf0' : '#ef3340'}" stroke="#a81526" stroke-width="1.600" stroke-linejoin="round"/>`).join('')}<circle cx="0" cy="-90" r="6.500" fill="#ffc21a" stroke="#c98a00" stroke-width="1.600"/>`);
const POT = part('pot', -40, -54, 80, 58, `<path d="M-30 -40 L30 -40 L24 0 L-24 0Z" fill="#e07a3c" stroke="#a8521f" stroke-width="1.800" stroke-linejoin="round"/><rect x="-35" y="-49" width="70" height="13" rx="4" fill="#ef8f52" stroke="#a8521f" stroke-width="1.800"/>`);
const XTREE = part('xtree', -78, -230, 156, 236, `<rect x="-8" y="-30" width="16" height="32" fill="#8a5a36" stroke="#5f3b1f" stroke-width="1.600"/><path d="M0 -150 L70 -34 Q52 -22 35 -34 Q17 -22 0 -34 Q-17 -22 -35 -34 Q-52 -22 -70 -34Z" fill="#1f8a4c" stroke="#0d5c30" stroke-width="1.800" stroke-linejoin="round"/><path d="M0 -190 L54 -96 Q40 -85 27 -96 Q13 -85 0 -96 Q-13 -85 -27 -96 Q-40 -85 -54 -96Z" fill="#27a35b" stroke="#0d5c30" stroke-width="1.800" stroke-linejoin="round"/><path d="M0 -224 L38 -150 Q25 -140 13 -150 Q0 -140 -13 -150 Q-25 -140 -38 -150Z" fill="#35b96a" stroke="#0d5c30" stroke-width="1.800" stroke-linejoin="round"/><path d="M-40 -62 q40 16 82 -2 M-30 -116 q30 12 62 -2" stroke="#ffe9a8" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="-34" cy="-52" r="7" fill="#ff5d5d"/><circle cx="6" cy="-48" r="7" fill="#5cc8ff"/><circle cx="42" cy="-54" r="7" fill="#ffd23f"/><circle cx="-22" cy="-108" r="6.500" fill="#ffd23f"/><circle cx="22" cy="-110" r="6.500" fill="#ff7ac0"/><circle cx="0" cy="-74" r="6" fill="#ff9f1a"/>`);
const TSTAR = part('tstar', -20, -20, 40, 40, `<path d="M0 -17 L5 -5.500 L17 -5 L7.500 3 L10.500 15 L0 8.500 L-10.500 15 L-7.500 3 L-17 -5 L-5 -5.500Z" fill="#ffd23f" stroke="#c98a00" stroke-width="1.600" stroke-linejoin="round"/>`);
const BSHADES = part('bshades', -50, -16, 100, 38, `<path d="M-44 -8 H44" stroke="#14202c" stroke-width="4" stroke-linecap="round"/><rect x="-42" y="-9" width="36" height="24" rx="10" fill="#14202c"/><rect x="6" y="-9" width="36" height="24" rx="10" fill="#14202c"/><path d="M-34 -2 l10 0 M14 -2 l10 0" stroke="#7fd0ff" stroke-width="3.400" stroke-linecap="round"/>`);
const BBALL = part('bball', -36, -36, 72, 72, `${['#ef3340', '#fffaf0', '#2f8dff', '#fffaf0', '#ffc21a', '#fffaf0'].map((c, i) => { const a = (i * PI) / 3, b = ((i + 1) * PI) / 3; return `<path d="M0 0 L${(cos(a) * 32).toFixed(1)} ${(sin(a) * 32).toFixed(1)} A32 32 0 0 1 ${(cos(b) * 32).toFixed(1)} ${(sin(b) * 32).toFixed(1)}Z" fill="${c}"/>`; }).join('')}<circle r="32" fill="none" stroke="#6b7c93" stroke-width="1.800"/><circle r="6.500" fill="#fff" stroke="#6b7c93" stroke-width="1.400"/><path d="M-22 -14 C-18 -22 -12 -26 -6 -28" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/>`);
const BUCKET = part('bucket', -38, -82, 76, 86, `<path d="M-26 -52 C-26 -78 26 -78 26 -52" fill="none" stroke="#a81526" stroke-width="4" stroke-linecap="round"/><path d="M-30 -52 L30 -52 L22 0 L-22 0Z" fill="#ffc21a" stroke="#c98a00" stroke-width="1.800" stroke-linejoin="round"/><path d="M14 -50 L10 -2 L22 0 L30 -52Z" fill="#c98a00" opacity=".25"/><rect x="-33" y="-58" width="66" height="11" rx="5" fill="#ef3340" stroke="#a81526" stroke-width="1.600"/><path d="M-2 -38 l3.500 7 7.500 1 -5.500 5.400 1.300 7.600 -6.800 -3.600 -6.800 3.600 1.300 -7.600 -5.500 -5.400 7.500 -1z" fill="#fff" opacity=".9"/>`);
const SPADE = part('spade', -14, -78, 28, 88, `<path d="M0 -66 V-22" stroke="#1c56bd" stroke-width="6" stroke-linecap="round"/><path d="M-8 -70 h16" stroke="#1c56bd" stroke-width="6" stroke-linecap="round"/><path d="M-11 -26 H11 L9 -4 C6 4 -6 4 -9 -4Z" fill="#2f8dff" stroke="#1c56bd" stroke-width="1.800" stroke-linejoin="round"/>`);
const BOAT = part('boat', -60, -100, 120, 114, `<path d="M0 -92 V-18" stroke="#7a4a22" stroke-width="4" stroke-linecap="round"/><path d="M4 -88 L46 -26 L4 -26Z" fill="#fff" stroke="#9fb2c6" stroke-width="1.800" stroke-linejoin="round"/><path d="M4 -50 L30 -50 L38 -38 L4 -38Z" fill="#2f8dff" opacity=".85"/><path d="M-4 -78 L-34 -28 L-4 -28Z" fill="#ffe9a8" stroke="#c98a00" stroke-width="1.800" stroke-linejoin="round"/><path d="M0 -94 l16 5 -16 5z" fill="#ef3340"/><path d="M-52 -18 H52 C46 2 30 8 0 8 C-30 8 -46 2 -52 -18Z" fill="#ef3340" stroke="#a81526" stroke-width="1.800" stroke-linejoin="round"/><path d="M-45 -10 H45" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`);
const KITE = part('kite', -44, -60, 88, 120, `<path d="M0 -56 L40 -8 L0 56 L-40 -8Z" fill="#ef3340"/><path d="M0 -56 L40 -8 L0 -8Z" fill="#ffc21a"/><path d="M0 -8 L-40 -8 L0 56Z" fill="#2f8dff"/><path d="M0 -8 L40 -8 L0 56Z" fill="#1fae6a"/><path d="M0 -56 V56 M-40 -8 H40" stroke="#fff" stroke-width="2.400" opacity=".75"/><path d="M0 -56 L40 -8 L0 56 L-40 -8Z" fill="none" stroke="#5a1620" stroke-width="1.800" stroke-linejoin="round"/>`);
const BOW = part('bow', -15, -10, 30, 20, `<path d="M0 0 L-12 -7 L-12 7Z M0 0 L12 -7 L12 7Z" fill="#ff7ac0" stroke="#c23f88" stroke-width="1.400" stroke-linejoin="round"/>`);
const DOLPHIN = part('dolphin', -90, -52, 178, 92, `<path d="M-56 2 L-86 -20 C-79 -7 -79 5 -86 20Z" fill="#4a7fad" stroke="#2f5f8a" stroke-width="1.800" stroke-linejoin="round"/><path d="M-4 -27 C2 -44 14 -49 23 -46 C16 -38 16 -30 19 -23Z" fill="#4a7fad" stroke="#2f5f8a" stroke-width="1.800" stroke-linejoin="round"/><path d="M-60 2 C-40 -26 10 -34 44 -18 C60 -10 74 -2 84 4 C72 6 62 8 54 12 C20 27 -30 22 -60 2Z" fill="#5d94c2" stroke="#2f5f8a" stroke-width="1.800" stroke-linejoin="round"/><path d="M-44 9 C-10 22 30 22 56 11 C40 13 0 15 -44 9Z" fill="#d7ecf8"/><path d="M16 10 C12 22 4 30 -6 32 C-2 24 0 16 2 8Z" fill="#4a7fad" stroke="#2f5f8a" stroke-width="1.600" stroke-linejoin="round"/><circle cx="54" cy="-6" r="3.400" fill="#14202c"/><circle cx="55" cy="-7" r="1.100" fill="#fff"/><path d="M62 5 C68 7 75 6 81 4" stroke="#2f5f8a" stroke-width="1.800" fill="none" stroke-linecap="round"/>`);
const CROWN = part('crown', -72, -96, 144, 100, `<path d="M-60 0 C-66 -30 -52 -52 -44 -64 C-42 -44 -34 -30 -26 -22 C-26 -52 -12 -76 0 -90 C12 -76 26 -52 26 -22 C34 -30 42 -44 44 -64 C52 -52 66 -30 60 0Z" fill="#f2fbff" stroke="#6bbbe8" stroke-width="2" stroke-linejoin="round"/><path d="M-40 0 C-42 -18 -34 -30 -30 -36 C-26 -22 -18 -10 -12 -6 C-10 -30 -4 -46 0 -56 C4 -46 10 -30 12 -6 C18 -10 26 -22 30 -36 C34 -30 42 -18 40 0Z" fill="#a8e0ff"/>`);
const SUM_ALL: readonly Part[] = [SUN, SUN_RAYS, CLOUD, UMB_TOP, POT, XTREE, TSTAR, BSHADES, BBALL, BUCKET, SPADE, BOAT, KITE, BOW, DOLPHIN, CROWN, ...ROO_ALL];
const SM = { MS: 26000, LEAP: 11650, SPL: 12500, UP: 13300 } as const, WATER = ['#f2fbff', '#bfe8ff', '#8fd3ff'];
interface Sum { card: HTMLCanvasElement; seas: HTMLCanvasElement[]; sand: HTMLCanvasElement; fx: Fx[]; prev: number; spin: number; tsun: number; tball: number; troo: number; ttree: number; tkite: number; boom: number; crowns: [number, number, number, number][]; W: number; H: number; rx: number; ry: number; kx: number; ky: number }
const paintSummer = (s: Stage, W: number, H: number, r: () => number): Pick<Sum, 'card' | 'seas' | 'sand'> => {
  const CW = W * 0.94, CH = H * 0.95, [card, a] = sheetOf(s, CW, CH), seas: HTMLCanvasElement[] = [], [sand, d] = sheetOf(s, W * 0.96, H * 0.36);
  if (a) { const gr = a.createLinearGradient(0, 0, 0, CH); gr.addColorStop(0, '#4fb4ff'); gr.addColorStop(0.42, '#a6defd'); gr.addColorStop(0.56, '#fff1c9'); gr.addColorStop(1, '#ffe1a6'); a.fillStyle = gr; rrect(a, 0, 0, CW, CH, 44); a.fill(); }
  // three bands of sea, each a strip of paper with a cut edge of little peaks
  for (const [h, bump, c1, c2, edge, foam] of [[H * 0.2, 44, '#2a86e8', '#1f6fd0', '#1657aa', 0], [H * 0.2, 56, '#3aa5f2', '#2a8de2', '#1c6fc4', 0.5], [H * 0.24, 70, '#62c9f7', '#3fb0ee', '#2590d0', 1]] as const) {
    const bw = W * 1.14, [cv, b] = sheetOf(s, bw, h); seas.push(cv); if (!b) continue;
    const edgePath = (dy: number): void => { b.beginPath(); b.moveTo(0, 12 + dy); for (let x = 0; x < bw; x += bump * 2) b.quadraticCurveTo(x + bump, 12 + dy + bump * 0.52, x + bump * 2, 12 + dy); };
    edgePath(-7); b.lineTo(bw, h); b.lineTo(0, h); b.closePath(); b.fillStyle = 'rgba(6,40,100,.2)'; b.fill();
    edgePath(0); b.lineTo(bw, h); b.lineTo(0, h); b.closePath(); const gr = b.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c1); gr.addColorStop(1, c2); b.fillStyle = gr; b.fill();
    edgePath(0); b.strokeStyle = edge; b.lineWidth = 2; b.stroke(); edgePath(7); b.strokeStyle = `rgba(255,255,255,${0.35 + foam * 0.5})`; b.lineWidth = 3 + foam * 3; b.stroke();
    b.strokeStyle = 'rgba(255,255,255,.4)'; b.lineWidth = 3; b.lineCap = 'round'; for (let i = 0; i < 16; i++) { const x = r() * bw, y = 50 + r() * (h - 70); b.beginPath(); b.moveTo(x, y); b.quadraticCurveTo(x + 14, y - 7, x + 28, y); b.stroke(); }
  }
  if (d) { // the sand: a low dune, speckled
    const w = W * 0.96, h = H * 0.36, top = (x: number): number => 40 + 13 * sin((x / w) * 6.4 + 1) + 6 * sin((x / w) * 15);
    const path = (dy: number): void => { d.beginPath(); d.moveTo(0, top(0) + dy); for (let x = 0; x <= w; x += 24) d.lineTo(x, top(x) + dy); d.lineTo(w, h); d.lineTo(0, h); d.closePath(); };
    path(-7); d.fillStyle = 'rgba(6,40,100,.18)'; d.fill(); path(0); const gr = d.createLinearGradient(0, 30, 0, h); gr.addColorStop(0, '#fbe6b0'); gr.addColorStop(1, '#eec98a'); d.fillStyle = gr; d.fill(); d.strokeStyle = '#cfa965'; d.lineWidth = 2; d.stroke();
    d.fillStyle = '#d9b676'; for (let i = 0; i < 90; i++) { const x = r() * w, y = top(x) + 14 + r() * (h - 70); d.beginPath(); d.arc(x, y, 1.2 + r() * 1.6, 0, TAU); d.fill(); }
    d.strokeStyle = 'rgba(255,255,255,.55)'; d.lineWidth = 4; d.beginPath(); for (let x = 0; x <= w; x += 24) d.lineTo(x, top(x) + 7); d.stroke();
  }
  return { card, seas, sand };
};
/** where the kite flies at t (it is asked for the past as well, so its tail can follow) */
const kiteAt = (t: number, W: number, H: number, loop: number): [number, number] => {
  const l = seg(t, loop, loop + 1300), a = io(l) * TAU, auto = seg(t, 19000, 20300), b = io(auto) * TAU;
  return [W * 0.07 + sin(t / 900) * 64 + sin(t / 370) * 14 + sin(a) * 110 + sin(b) * 110, -H * 0.82 + sin(t / 640) * 24 + cos(t / 410) * 9 + (1 - cos(a)) * 84 + (1 - cos(b)) * 84];
};
const summer = act<Sum>({
  id: 'hl-summer', kind: 'hol', modes: ['show'], ms: SM.MS, stage: true, phone: false,
  start: (s) => {
    warm(s, SUM_ALL); const W = (s.w * 0.8) / s.k, H = (s.h * 0.71) / s.k, r = dice(floor(Math.random() * 1e9));
    return { ...paintSummer(s, W, H, r), fx: [], prev: -1, spin: 0, tsun: -1e9, tball: -1e9, troo: -1e9, ttree: -1e9, tkite: -1e9, boom: -1e9, crowns: [], W, H, rx: 1e9, ry: 0, kx: 0, ky: 0 };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W, H] = centre(s), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx; st.prev = t;
    const { MS, LEAP, SPL, UP } = SM, OUT = MS - 1750, gone = (k: number): number => 1 - inE(seg(t, OUT + k * 90, OUT + k * 90 + 430)), pres = (a: number, d: number, k: number): number => over(seg(t, a, a + d)) * gone(k);
    const alive = io(seg(t, 2600, 4400)), fade = 1 - seg(t, MS - 330, MS - 90), A = (a = 1): void => { g.globalAlpha = cl(a) * fade; };
    const CX = -W * 0.47, CY = -H * 0.97, CW = W * 0.94, CH = H * 0.95, SEA = [-H * 0.54, -H * 0.46, -H * 0.38], SEAH = [H * 0.2, H * 0.2, H * 0.24], SY = -H * 0.2;
    g.translate(0, -(1 - over(seg(t, 0, 900))) * H * 1.25 - inE(seg(t, MS - 640, MS - 90)) * H * 1.25 + ring(t, st.boom, 0.06, 0.012) * 7); g.rotate(ring(t, 880, 0.018, 0.005) * 0.016);
    A(1); g.drawImage(st.card, CX, CY, CW, CH); g.save(); rrect(g, CX + 6, CY + 6, CW - 12, CH - 12, 38); g.clip();

    /* ---- the sun and two clouds ---- */
    const pSun = pres(700, 900, 8), sx = -W * 0.13, sy = mix(-H * 0.34, -H * 0.75, pSun), SZ = 1.36, tapS = t - st.tsun, burst = tapS >= 0 && tapS < 1300 ? hump(tapS / 1300) : 0, rays = boing(t, 1550, 0.02, 0.006) * gone(8); st.spin += dt * (0.3 + burst * 6);
    if (pSun > 0.01) {
      put(s, SUN_RAYS, sx, sy, st.spin, SZ * rays * (1 + burst * 0.5 + sin(t / 600) * 0.03)); put(s, SUN, sx, sy, sin(t / 1300) * 0.04, SZ * (1 + burst * 0.12 + ring(t, st.tsun, 0.03, 0.006) * 0.1));
      const wink = t > 21000 && t < 21350; eye(g, sx - 28, sy - 12, 8, wink ? 0 : blink(t, 3), 0.3, burst > 0.15); eye(g, sx + 28, sy - 12, 8, blink(t, 3), 0.3, burst > 0.15); smile(g, sx, sy + 16, 40, burst > 0.15 ? 1 : 0.15);
    }
    for (const [i, cx0, cy0, z] of [[0, -W * 0.35, -H * 0.86, 1.3], [1, W * 0.4, -H * 0.84, 1.05]] as const) { const p = boing(t, 3400 + i * 320, 0.02, 0.007) * gone(8); if (p > 0) put(s, CLOUD, cx0 + sin(t / 5200 + i * 2) * 26, cy0, 0, z * p); }

    /* ---- the far sea, the dolphins, the middle sea, the boat ---- */
    const band = (i: number): void => { const p = pres(1300 + i * 420, 850, 7 - i), x = (i % 2 ? 1 : -1) * (1 - p) * W * 1.16 + sin(t / (1500 + i * 260) + i * 2.1) * W * 0.02 * alive; g.drawImage(st.seas[i], -W * 0.57 + x, SEA[i] - 12 + sin(t / (800 + i * 170) + i) * 4 * alive, W * 1.14, SEAH[i]); };
    band(0);
    for (let d = 0; d < 3; d++) for (let j = 0; j < 3; j++) {
      const t0 = 14500 + d * 380 + j * 1150, u = (t - t0) / 950, z = 1.3 - d * 0.1, hgt = 150 - d * 14, xs = W * (0.44 - j * 0.27) - d * 62, xe = xs - W * 0.22;
      if (on(t0 + 70) || on(t0 + 890)) fx(F, DROP, on(t0 + 70) ? xs - 14 : xe + 14, SEA[1] + 6, 6, 230, WATER, { fan: 0.7, life: 0.6, r: 5, cap: 170 });
      if (u > 0 && u < 1) at(g, mix(xs, xe, u), SEA[1] + 44 - 4 * hgt * u * (1 - u), atan2(-4 * hgt * (1 - 2 * u), xe - xs) - PI, () => put(s, DOLPHIN), -z, z);
    }
    band(1);
    const pBoat = seg(t, 7800, 8900); if (pBoat > 0) put(s, BOAT, mix(W * 0.64, W * 0.13, outE(pBoat)) - max(0, t - 9000) * 0.009, SEA[1] + 10 + sin(t / 700) * 4, sin(t / 900) * 0.06, 1.4 * gone(5));

    /* ---- the kangaroo: in along the sand, a cannonball, and up again in the near sea ---- */
    const WXC = -W * 0.17, WX = WXC + sin(t / 1300) * 10, inSea = t >= SPL, tapR = t - st.troo, RZ = 1.35;
    const R: RooO = { armN: [0.3, -0.9], armF: [-0.1, -0.7], happy: true, mouth: 1 };
    const rooWet = (): void => {
      const rise = boing(t, UP, 0.018, 0.006), sink = inE(seg(t, OUT - 560, OUT - 120)), y = SEA[2] + 380 - rise * 236 + sink * 330 + sin(t / 520) * 5, wv = sin(t / 110) * 0.3, shake = hump(seg(t, UP + 150, UP + 750)), toss = hump(seg(t, 20000, 20600)) + (tapR >= 0 && tapR < 600 ? hump(tapR / 600) : 0);
      R.armN = [-2.5 + wv * 0.6 - toss * 0.8, -0.4]; R.armF = [-2.3 - wv * 0.5 - toss * 0.8, -0.3]; R.head = shake * sin(t / 40) * 0.14 - toss * 0.2; R.ear = shake * sin(t / 36) * 0.5; st.rx = WX; st.ry = y - 190;
      at(g, WX, y, sin(t / 700) * 0.04, () => kanga(s, t, R), RZ, RZ);
      if (shake > 0.2 && floor(t / 70) !== floor(was / 70)) fx(F, DROP, WX + 30, y - 250, 2, 260, WATER, { fan: 1.3, life: 0.5, r: 4, cap: 170 });
      if (on(20250) || (tapR >= 0 && on(st.troo + 250))) fx(F, DROP, WX + 10, SEA[2] + 4, 14, 420, WATER, { fan: 0.9, life: 0.8, r: 6, cap: 170 });
    };
    if (inSea && t >= UP - 60 && t < OUT - 60) rooWet(); if (on(OUT - 330)) { st.crowns.push([t, WXC, SEA[2] + 8, 1.2]); fx(F, DROP, WXC, SEA[2], 10, 380, WATER, { fan: 0.8, life: 0.8, r: 6, cap: 170 }); }
    band(2);
    /* ---- splashes and their rings, on the water ---- */
    for (let i = st.crowns.length - 1; i >= 0; i--) {
      const [t0, x, y, z] = st.crowns[i], u = (t - t0) / 800; if (u >= 1) { st.crowns.splice(i, 1); continue; } if (u < 0) continue;
      g.strokeStyle = '#fff'; g.lineWidth = 3; A(1 - u); g.beginPath(); g.ellipse(x, y + 4, (30 + u * 130) * z, (7 + u * 22) * z, 0, 0, TAU); g.stroke(); A(1);
      put(s, CROWN, x, y + 6, 0, z * (0.7 + u * 0.5), z * (u < 0.3 ? over(u / 0.3) : 1 - inE((u - 0.3) / 0.7)));
    }

    /* ---- the sand and what stands on it ---- */
    const pSand = pres(2600, 950, 4); g.drawImage(st.sand, -W * 0.48, -H * 0.335 + (1 - pSand) * H * 0.5, W * 0.96, H * 0.36);
    const UX = W * 0.27, pPole = pres(3900, 450, 3), open = over(seg(t, 4300, 4780)) * gone(3), top = mix(-H * 0.25, -H * 0.6, pPole);
    if (pPole > 0.01) { g.lineCap = 'round'; g.strokeStyle = '#7d8ea3'; g.lineWidth = 9; g.beginPath(); g.moveTo(UX, -H * 0.24); g.lineTo(UX, top); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); if (open > 0.01) put(s, UMB_TOP, UX, top + 10, ring(t, 4780, 0.02, 0.006) * 0.07 + sin(t / 1100) * 0.014, 1.32 * open, 1.32 * min(1.05, 0.25 + open * 0.8)); }
    const TX = -W * 0.36, TYY = -H * 0.19, TZ = 1.3, potIn = travel(t, [[4700, 2, 300, -W * 0.56, TX, 34]], -W * 0.56), grow = boing(t, 5300, 0.022, 0.007) * gone(2), tw = t - st.ttree, jig = ring(t, st.ttree, 0.03, 0.006) * 0.09 + sin(t / 900) * 0.012;
    if (t > 4700) {
      at(g, potIn[0], TYY + potIn[1], jig * 0.4, () => {
        if (grow > 0.01) at(g, 0, -40, jig, () => { put(s, XTREE, 0, 0, 0, 0.6 + 0.4 * grow, grow); put(s, TSTAR, 0, -226 * grow, t / 1500, boing(t, 5750, 0.024, 0.007) * grow * (1 + hump(seg(tw, 0, 500)) * 0.5));
          const dr = seg(t, 5900, 6350); if (dr > 0) put(s, BSHADES, 0, mix(-420, -168, inE(dr)) + abs(ring(t, 6350, 0.03, 0.01)) * -14, (1 - outE(dr)) * -2.4 + ring(t, st.ttree, 0.04, 0.007) * 0.3, 0.9 * gone(2)); });
        put(s, POT, 0, 0, 0, 1 + potIn[3], 1 - potIn[3]);
      }, TZ * gone(2));
      if (grow > 0.9 && floor(t / 420) !== floor(was / 420)) fx(F, SPARK, TX + rnd(-66, 66), TYY - 80 - rnd(0, 200), 1, 0, ['#fff', '#fff3b8'], { life: 0.45, r: 8, cap: 170 });
    }
    // the beach ball bounces in from the left, and sits rocking
    const BXH = -W * 0.1, BY = -H * 0.11 - 46, BZ = 1.5; let bq = t - 6300, bxx = -W * 0.56, byy = 0, bsq = 0;
    for (const [ms, h, dx] of [[430, 120, 0.2], [340, 64, 0.14], [260, 26, 0.09]] as const) { if (bq < 0) break; const u = min(1, bq / ms); bxx += W * dx * u; byy = u < 1 ? -4 * h * u * (1 - u) : 0; bsq = u < 1 ? 0.25 * (1 - cl(bq / 90)) : 0; bq -= ms; }
    if (bq > 0) bxx += (BXH - (-W * 0.56 + W * 0.43)) * outE(cl(bq / 500)); const bj = travel(t, [[st.tball, 2, 440, 0, 0, 110]], 0);
    if (t > 6300) at(g, bxx, BY + byy + bj[1], 0, () => put(s, BBALL, 0, 0, bxx / 48 + sin(t / 1400) * 0.1 * alive), BZ * gone(1) * (1 + bsq + bj[3]), BZ * gone(1) * (1 - bsq - bj[3]));
    const KX = W * 0.405, KY = -H * 0.065, KZ = 1.45, kd = seg(t, 7100, 7480), ksq = ring(t, 7480, 0.035, 0.009) * 0.14;
    if (kd > 0) { put(s, SPADE, KX - 62, KY + 2, -0.34 + ring(t, 7700, 0.03, 0.008) * 0.2, KZ * boing(t, 7650, 0.024, 0.008) * gone(1)); at(g, KX, mix(-H * 1.05, KY, inE(kd)), 0, () => put(s, BUCKET), KZ * gone(1) * (1 - ksq), KZ * gone(1) * (1 + ksq)); }
    if (on(7480)) fx(F, PUFF, KX, KY - 4, 8, 120, SAND, { fan: 1.4, life: 0.6, r: 11 });

    /* ---- the kangaroo on the sand, and in the air ---- */
    if (t > 10000 && t < SPL) {
      const [hx, hy, air, sq] = travel(t, [[10000, 3, 430, W * 0.62, W * 0.05, 48]], W * 0.62), cr = hold(t, 11300, 11520, LEAP, LEAP + 60), u = seg(t, LEAP, SPL);
      if (u <= 0) { const L = rooLegs(air, cr * 0.75 + max(0, sq) * 1.6); R.lg = L.lg; R.drop = L.drop; R.tail = L.tail; R.ear = L.ear; R.armN = [mix(0.3, 0.9, cr), -0.6]; R.armF = [mix(-0.1, 0.7, cr), -0.5]; R.body = cr * 0.14; st.rx = hx; st.ry = SY + hy * RZ - 120; g.save(); g.translate(0, SY); shade(g, hx, 76, -hy * RZ, 0.14); g.restore(); at(g, hx, SY + hy * RZ, 0, () => kanga(s, t, R), -RZ * (1 + sq), RZ * (1 - sq)); }
      else { // the cannonball: a stretch off the sand, then tucked up and turning over
        const tuck = io(seg(u, 0.08, 0.3)), x = mix(W * 0.05, WXC, u), y = mix(SY, SEA[2] + 70, u) - 4 * H * 0.4 * u * (1 - u), z = mix(RZ, RZ * 0.94, u);
        R.lg = [mix(0.4, -1.5, tuck), mix(0.1, 1.9, tuck), mix(0.5, -1.4, tuck), mix(0.1, 1.9, tuck)]; R.armN = [mix(-2.9, -1.3, tuck), mix(-0.1, -1.9, tuck)]; R.armF = [mix(-2.7, -1.1, tuck), mix(-0.1, -1.8, tuck)]; R.head = tuck * 0.3; R.body = tuck * 0.2; R.tail = -0.5 * tuck; R.ear = 0.4; st.rx = x; st.ry = y - 120;
        at(g, x, y - 84 * z, -io(seg(u, 0.1, 1)) * TAU * 1.25, () => at(g, 0, 84, 0, () => kanga(s, t, R)), -z, z);
      }
      for (let i = 1; i <= 3; i++) if (on(10000 + i * 430)) fx(F, PUFF, mix(W * 0.62, W * 0.05, i / 3), SY - 4, 6, 110, SAND, { fan: 1.5, life: 0.5, r: 12 });
    }
    if (on(SPL)) { st.crowns.push([t, WXC, SEA[2] + 8, 2.5]); st.boom = t; fx(F, DROP, WXC, SEA[2], 30, 760, WATER, { fan: 0.75, life: 1.2, r: 9, cap: 170 }); s.dust(s.w * 0.5 + WXC * s.k, s.h * 0.86 + SEA[2] * s.k, 12); s.sound('pop'); }
    if (on(UP)) { st.crowns.push([t, WXC, SEA[2] + 8, 1.3]); fx(F, DROP, WXC, SEA[2], 12, 420, WATER, { fan: 0.8, life: 0.8, r: 6, cap: 170 }); }

    /* ---- the kite, its string from the bucket and its tail of bows ---- */
    const ku = outE(seg(t, 8700, 9900)) * (1 - inE(seg(t, OUT, OUT + 480)));
    if (t > 8700 && ku > 0.005) {
      const hx = KX - 4, hy = KY - 108, K = (dt0: number): [number, number] => { const [x, y] = kiteAt(t - dt0, W, H, st.tkite); return [mix(hx, x, ku), mix(hy, y, ku)]; }, [kx, ky] = K(0), [px] = K(140), rot = 0.2 + cl((kx - px) * 0.006, -0.5, 0.5);
      st.kx = kx; st.ky = ky; g.lineCap = 'round'; g.strokeStyle = 'rgba(70,60,50,.75)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo(mix(hx, kx, 0.55) + 40 * ku, mix(hy, ky, 0.45) + 110 * ku, kx, ky + 10); g.stroke();
      g.strokeStyle = '#ff7ac0'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); const tail: [number, number][] = []; for (let i = 0; i <= 5; i++) { const [x, y] = K(i * 105); tail.push([x - sin(rot) * 76 * ku + sin(t / 240 + i) * 5 * i * 0.4, y + (76 + i * 34) * ku]); g.lineTo(tail[i][0], tail[i][1]); } g.stroke();
      for (let i = 1; i <= 5; i++) put(s, BOW, tail[i][0], tail[i][1], atan2(tail[i][1] - tail[i - 1][1], tail[i][0] - tail[i - 1][0]) + PI / 2, 1.3 * ku);
      put(s, KITE, kx, ky, rot, 1.35 * min(1, ku * 1.6));
    }
    drawFx(g, F, dt, fade); A(1); g.restore();
    g.strokeStyle = '#fff6e0'; g.lineWidth = 14; rrect(g, CX + 7, CY + 7, CW - 14, CH - 14, 38); g.stroke(); g.strokeStyle = '#d7c391'; g.lineWidth = 2; rrect(g, CX, CY, CW, CH, 44); g.stroke(); rrect(g, CX + 14, CY + 14, CW - 28, CH - 28, 32); g.stroke();
    g.globalAlpha = 1;
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toCentre(s, x, y), { W, H } = st, F = st.fx; if (t < 1500 || t > SM.MS - 1800 || abs(X) > W * 0.47 || Y < -H * 0.97 || Y > -H * 0.02) return false;
    if (near(X, Y, -W * 0.13, -H * 0.75, 150)) { st.tsun = t; fx(F, SPARK, -W * 0.13, -H * 0.75, 16, 480, GOLD, { life: 0.9, r: 11, cap: 190 }); s.dust(x, y, 12); s.sound('found'); return true; }
    if (t > 9900 && near(X, Y, st.kx, st.ky, 110)) { if (t - st.tkite > 1300) st.tkite = t; s.dust(x, y, 8); s.sound('jingle'); return true; }
    if (near(X, Y, st.rx, st.ry, 130) && t > SM.UP + 600) { if (t - st.troo > 600) st.troo = t; s.dust(x, y, 8); s.sound('jingle'); return true; }
    if (t > 7300 && near(X, Y, -W * 0.1, -H * 0.11 - 46, 84)) { if (t - st.tball > 900) st.tball = t; s.dust(x, y, 8); s.sound('pop'); return true; }
    if (t > 6400 && near(X, Y, -W * 0.36, -H * 0.19 - 190, 150)) { st.ttree = t; fx(F, SPARK, -W * 0.36, -H * 0.19 - 190, 12, 340, GOLD, { life: 0.8, r: 9, cap: 190 }); s.sound('jingle'); return true; }
    if (t > 3000 && Y > -H * 0.56 && Y < -H * 0.29) { st.crowns.push([t, X, max(Y, -H * 0.52), 1.2]); if (st.crowns.length > 6) st.crowns.shift(); fx(F, DROP, X, Y, 12, 420, WATER, { fan: 0.8, life: 0.8, r: 6, cap: 190 }); s.dust(x, y, 8); s.sound('pop'); return true; }
    return false;
  }
});

export const ACTS: Act<any>[] = [cricket, match, toys, summer];
