import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * Christmas week, for the smallest in the house: short gags with dinosaurs, a dragon and trucks along the foot of a page.
 * Each has a set-up, a beat where nothing happens, and a pay-off; then it clears off. No words anywhere.
 * Every character is a puppet of separate drawings, each about its own joint (0, 0); one unit is one px at 1920 x 1080.
 * A character's own 0, 0 is the ground between its feet, and it faces right.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
const act = <S>(a: Act<S>): Act<S> => a;

/* ---------------- timing ---------------- */
const { PI, sin, cos, abs, min, max, floor, exp } = Math, TAU = PI * 2;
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
/** a walk that starts gently and then keeps its pace */
const pace = (e: number): number => (e < 0.25 ? 2 * e * e : e - 0.125) / 0.875;
const rot2 = (x: number, y: number, a: number): [number, number] => { const c = cos(a), sn = sin(a); return [x * c - y * sn, x * sn + y * c]; };

/* ---------------- drawing ---------------- */
interface Part { id: string; x: number; y: number; w: number; h: number; svg: string }
const part = (id: string, x: number, y: number, w: number, h: number, svg: string): Part => ({ id: `fy-${id}`, x, y, w, h, svg });
const put = (s: Stage, p: Part, x = 0, y = 0, r = 0, sx = 1, sy = sx): void => {
  const i = s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); if (!i) return;
  const g = s.g; g.save(); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); g.drawImage(i, p.x, p.y, p.w, p.h); g.restore();
};
const warm = (s: Stage, ps: readonly Part[]): void => { for (const p of ps) s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); };
/** everything `f` draws hangs from a joint at x, y */
const at = (g: G, x: number, y: number, r: number, f: () => void, sx = 1, sy = sx): void => { g.save(); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); f(); g.restore(); };
/** the act's floor: x from 0 at the left (or mirrored), y 0 at the foot of the screen and minus going up */
const ground = (s: Stage, flip = false, up = 6): [number, number] => { const g = s.g; if (flip) { g.translate(s.w, 0); g.scale(-1, 1); } g.translate(0, s.h - up * s.k); g.scale(s.k, s.k); return [s.w / s.k, s.h / s.k]; };
const toFloor = (s: Stage, x: number, y: number, flip = false, up = 6): [number, number] => [(flip ? s.w - x : x) / s.k, (y - (s.h - up * s.k)) / s.k];
const near = (x: number, y: number, cx: number, cy: number, r: number): boolean => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
const INK = '#20130b';
/** a round white eye with a pupil that looks somewhere; shut or happy, a line */
const eye = (g: G, x: number, y: number, r: number, open = 1, lx = 0, ly = 0, happy = false, line = INK): void => {
  if (open < 0.2 || happy) { g.strokeStyle = line; g.lineWidth = max(2.2, r * 0.36); g.lineCap = 'round'; g.beginPath(); if (happy) g.arc(x, y + r * 0.5, r * 0.9, PI * 1.12, PI * 1.88); else g.arc(x, y - r * 0.6, r * 0.9, PI * 0.14, PI * 0.86); g.stroke(); return; }
  const ry = r * min(1.25, open);
  g.fillStyle = '#fff'; g.strokeStyle = line; g.lineWidth = max(1.8, r * 0.22); g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); g.fill(); g.stroke();
  const px = x + lx * r * 0.42, py = y + ly * ry * 0.42; g.fillStyle = INK; g.beginPath(); g.arc(px, py, r * 0.48, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(px + r * 0.16, py - r * 0.18, r * 0.16, 0, TAU); g.fill();
};
/** a four-pointed twinkle */
const twinkle = (g: G, x: number, y: number, r: number): void => { g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); };
const starPath = (g: G, x: number, y: number, r: number, rot = 0, inner = 0.5): void => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - PI / 2 + (i * PI) / 5, l = i % 2 ? r * inner : r; g.lineTo(x + cos(a) * l, y + sin(a) * l); } g.closePath(); };
const goldStar = (g: G, x: number, y: number, r: number, rot = 0): void => { starPath(g, x, y, r, rot); g.fillStyle = '#ffd23f'; g.fill(); g.strokeStyle = '#8a5a00'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(x - r * 0.16, y - r * 0.18, r * 0.2, 0, TAU); g.fill(); };
/** a note of music (z: its size; `two`: a pair on a beam) */
const note = (g: G, x: number, y: number, z: number, c: string, two: boolean): void => {
  g.fillStyle = g.strokeStyle = c; g.lineWidth = 2.6 * z; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.ellipse(x, y, 5 * z, 3.8 * z, -0.4, 0, TAU); if (two) g.ellipse(x + 15 * z, y - 3 * z, 5 * z, 3.8 * z, -0.4, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(x + 4.4 * z, y - 1); g.lineTo(x + 4.4 * z, y - 19 * z); if (two) { g.lineTo(x + 19.4 * z, y - 22 * z); g.lineTo(x + 19.4 * z, y - 4 * z); } else g.quadraticCurveTo(x + 13 * z, y - 15 * z, x + 11 * z, y - 9 * z); g.stroke();
};

/* ---------------- dust, sparks and paper: throwaway bits, in the act's own units ---------------- */
const PUFF = 0, SPARK = 1, CONF = 3, STAR = 4;
interface Fx { k: number; x: number; y: number; vx: number; vy: number; a: number; life: number; r: number; c: string; rot: number; vr: number }
const GOLD = ['#ffc21a', '#ffdf6b', '#ff9f1a', '#fff3b8'], PAPER = ['#ff4d5e', '#ffc21a', '#1fae6a', '#2f8dff', '#b04dff', '#ff7ac0', '#ffffff'], DUST = ['#e8d3a8', '#f3e4c3', '#d9c08f'], SOOT = ['#3a3540', '#5a5560', '#2a2630'], LEAF = ['#2f9e4f', '#43c466', '#1f7a3a'], SNOW = ['#ffffff', '#eaf4ff', '#d5e6f7'];
/** the acts' own dice for the throwaway bits: seeded in `start` from the one number an act asks the browser for */
let rs = 0x2f6e2b1;
const rand = (): number => { rs = (rs + 0x6d2b79f5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const reseed = (): number => { const seed = floor(Math.random() * 1e9); rs = seed | 0; return seed; };
const rnd = (a: number, b: number): number => a + rand() * (b - a);
const fx = (to: Fx[], k: number, x: number, y: number, n: number, speed: number, cols: readonly string[], o: { dir?: number; fan?: number; life?: number; r?: number; cap?: number } = {}): void => {
  for (let i = 0; i < n && to.length < (o.cap ?? 150); i++) { const a = (o.dir ?? -PI / 2) + rnd(-1, 1) * (o.fan ?? PI), v = speed * rnd(0.35, 1);
    to.push({ k, x, y, vx: cos(a) * v, vy: sin(a) * v, a: 0, life: (o.life ?? 0.8) * rnd(0.7, 1.15), r: (o.r ?? 6) * rnd(0.7, 1.25), c: cols[floor(rand() * cols.length)], rot: rnd(0, TAU), vr: rnd(-8, 8) }); }
};
const drawFx = (g: G, list: Fx[], dt: number): void => {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]; p.a += dt; if (p.a >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
    const u = p.a / p.life;
    if (p.k === PUFF) { const d = exp(-3.4 * dt); p.vx *= d; p.vy = p.vy * d - 16 * dt; }
    else if (p.k === SPARK) { const d = exp(-2.4 * dt); p.vx *= d; p.vy = p.vy * d + 240 * dt; }
    else if (p.k === CONF) { const d = exp(-1.7 * dt); p.vx = p.vx * d + sin(p.a * 5 + p.rot) * 60 * dt; p.vy = p.vy * d + 330 * dt; }
    else p.vy += 900 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; g.fillStyle = p.c;
    if (p.k === PUFF) { g.globalAlpha = (1 - u) * 0.6; g.beginPath(); g.arc(p.x, p.y, p.r * (0.55 + u * 1.1), 0, TAU); g.fill(); }
    else if (p.k === SPARK) { g.globalAlpha = min(1, (1 - u) * 2.2); twinkle(g, p.x, p.y, p.r * (1.15 - u * 0.6)); }
    else if (p.k === CONF) { g.globalAlpha = min(1, (1 - u) * 3); const c = cos(p.rot), sn = sin(p.rot), f = cos(p.a * 9 + p.vr), w = p.r, h = p.r * 0.6 * f; g.beginPath(); g.moveTo(p.x - c * w + sn * h, p.y - sn * w - c * h); g.lineTo(p.x + c * w + sn * h, p.y + sn * w - c * h); g.lineTo(p.x + c * w - sn * h, p.y + sn * w + c * h); g.lineTo(p.x - c * w - sn * h, p.y - sn * w + c * h); g.closePath(); g.fill(); }
    else { g.globalAlpha = min(1, (1 - u) * 3); starPath(g, p.x, p.y, p.r, p.rot); g.fill(); }
  }
  g.globalAlpha = 1;
};
/** a soft shadow on the floor under something at height `up` */
const shade = (g: G, x: number, w: number, up = 0, a = 0.17): void => { const f = 1 / (1 + max(0, up) / 140); g.fillStyle = `rgba(40,30,60,${(a * f).toFixed(3)})`; g.beginPath(); g.ellipse(x, 1, w * (0.6 + 0.4 * f), 5 * f + 1.5, 0, 0, TAU); g.fill(); };

/* ================================================================== *
 * 1. The T-rex and the star
 *    A T-rex in a Santa hat brings the star to a small Christmas tree. His arms are far too short: he stretches, he hops, he throws it up
 *    (it comes down on his head). He glares at his little arms. Then he has an idea: he picks the whole tree up in his jaws, turns it upside down,
 *    pokes its top into the star on the ground, and stands it up again. A tiny proud clap with his tiny hands.
 *    Touch him: a great silent roar that blows the needles off the tree for a second. Touch the tree: it jingles.
 * ================================================================== */
const RG = '#63c24c', RD = '#3f9a36', RB = '#e8f4a8', RO = '#173d1c';
const R_TAIL = part('rtail', -136, -36, 144, 68, `<path d="M0 -26 C-40 -30 -90 -10 -130 14 C-92 20 -40 24 0 24Z" fill="${RG}" stroke="${RO}" stroke-width="3" stroke-linejoin="round"/><path d="M-28 -25 l-5 11 M-54 -18 l-5 10 M-80 -8 l-4 8" stroke="${RD}" stroke-width="4" stroke-linecap="round"/>`);
const R_BODY = part('rbody', -46, -104, 108, 134, `<path d="M-34 -34 C-40 -4 -22 22 8 22 C40 22 56 -6 54 -40 C52 -70 40 -92 22 -96 C0 -98 -28 -70 -34 -34Z" fill="${RG}" stroke="${RO}" stroke-width="3"/><path d="M8 19 C36 19 52 -6 50 -40 C49 -58 45 -72 39 -82 C30 -50 24 -10 8 19Z" fill="${RB}"/><path d="M-22 -52 l-7 9 M-12 -68 l-7 8 M0 -82 l-6 7" stroke="${RD}" stroke-width="4" stroke-linecap="round"/>`);
const R_HEAD = part('rhead', -34, -54, 132, 80, `<path d="M-20 6 C-30 -22 -12 -46 16 -46 C34 -46 44 -40 58 -34 C76 -30 92 -24 92 -8 C92 2 86 8 78 8 L-4 10 C-12 10 -18 10 -20 6Z" fill="${RG}" stroke="${RO}" stroke-width="3" stroke-linejoin="round"/><path d="M22 8.500 l5 9 5 -9Z M37 8.500 l5 9 5 -9Z M52 8.300 l5 9 5 -9Z M66 8 l4.500 8 4.500 -8Z" fill="#fff" stroke="${RO}" stroke-width="1.500" stroke-linejoin="round"/><circle cx="82" cy="-14" r="2.600" fill="${RO}"/><path d="M-8 -36 l-6 8 M4 -43 l-5 7" stroke="${RD}" stroke-width="4" stroke-linecap="round"/>`);
const R_JAW = part('rjaw', -16, -16, 104, 42, `<path d="M-8 -4 L74 -3 C82 -3 84 4 79 9 C62 19 20 21 -2 15 C-10 12 -12 2 -8 -4Z" fill="${RG}" stroke="${RO}" stroke-width="3" stroke-linejoin="round"/><path d="M26 -3.500 l5 -8 5 8Z M42 -3.500 l5 -8 5 8Z M58 -3.300 l4.500 -7 4.500 7Z" fill="#fff" stroke="${RO}" stroke-width="1.500" stroke-linejoin="round"/><path d="M4 12 C24 16 56 15 74 9" stroke="${RB}" stroke-width="5" fill="none" stroke-linecap="round"/>`);
const legSvg = (c: string): string => `<path d="M-16 -8 C-22 -28 16 -30 20 -6 C23 10 14 26 9 36 L11 56 L31 59 C38 61 38 70 31 70 L-10 70 C-15 70 -15 62 -10 57 L-8 36 C-17 24 -14 6 -16 -8Z" fill="${c}" stroke="${RO}" stroke-width="3" stroke-linejoin="round"/><path d="M22 69 l3 -7 M30 68.500 l3 -6" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`;
const R_LEG = part('rleg', -26, -34, 70, 110, legSvg(RG)), R_LEGF = part('rlegf', -26, -34, 70, 110, legSvg(RD));
const R_ARM = part('rarm', -12, -12, 30, 46, `<path d="M-6 -3 C-6 -9 6 -9 6 -3 L7 15 C7 21 -3 21 -4 15Z" fill="${RG}" stroke="${RO}" stroke-width="3" stroke-linejoin="round"/><path d="M-1 18 l-4 9 M4 18 l3 10" stroke="${RO}" stroke-width="3.400" stroke-linecap="round"/>`);
const R_HAT = part('rhat', -50, -52, 80, 62, `<path d="M19 -6 C16 -30 2 -44 -12 -40 C-22 -36 -30 -24 -36 -12 C-28 -18 -24 -16 -20 -6Z" fill="#e63946" stroke="#7c1220" stroke-width="2.600" stroke-linejoin="round"/><circle cx="-38" cy="-9" r="8.500" fill="#fff" stroke="#8795ad" stroke-width="2"/><rect x="-24" y="-10" width="48" height="14" rx="7" fill="#fff" stroke="#8795ad" stroke-width="2"/>`);
const T_BARE = part('tbare', -52, -180, 104, 186, `<path d="M-3 -40 L-44 -24 M3 -40 L44 -24 M-3 -85 L-34 -70 M3 -85 L34 -70 M-2 -125 L-22 -112 M2 -125 L22 -112" stroke="#4a2c10" stroke-width="7.500" stroke-linecap="round"/><path d="M-3 -40 L-44 -24 M3 -40 L44 -24 M-3 -85 L-34 -70 M3 -85 L34 -70 M-2 -125 L-22 -112 M2 -125 L22 -112" stroke="#8a5a2b" stroke-width="3.500" stroke-linecap="round"/><path d="M-7 -6 L-4 -150 L0 -172 L4 -150 L7 -6Z" fill="#8a5a2b" stroke="#4a2c10" stroke-width="2.600" stroke-linejoin="round"/><path d="M-21 0 L-25 -24 L25 -24 L21 0Z" fill="#d7263d" stroke="#7c1220" stroke-width="2.600" stroke-linejoin="round"/><rect x="-28" y="-29" width="56" height="9" rx="4" fill="#ef5a6b" stroke="#7c1220" stroke-width="2.400"/>`);
const tierSvg = (d: string, c: string, b: string): string => `<path d="${d}" fill="${c}" stroke="#14532d" stroke-width="3" stroke-linejoin="round"/>${b}`;
const bauble = (x: number, y: number, r: number, c: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#3b1d0a" stroke-width="1.600"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.28}" fill="#fff" opacity=".8"/>`;
const TIERS: readonly Part[] = [
  part('tier1', -64, -106, 128, 92, tierSvg('M0 -100 L-58 -26 C-40 -20 -20 -30 0 -22 C20 -30 40 -20 58 -26Z', '#2f9e4f', bauble(-28, -38, 6.5, '#e63946') + bauble(22, -42, 6.5, '#ffd23f'))),
  part('tier2', -50, -148, 100, 86, tierSvg('M0 -142 L-44 -74 C-30 -68 -14 -78 0 -70 C14 -78 30 -68 44 -74Z', '#37b25a', bauble(14, -86, 6, '#4aa3ff') + bauble(-16, -92, 5.5, '#e63946'))),
  part('tier3', -36, -184, 72, 80, tierSvg('M0 -178 L-30 -116 C-20 -110 -10 -120 0 -112 C10 -120 20 -110 30 -116Z', '#43c466', bauble(-5, -128, 5, '#ffd23f'))),
];
const REX_ALL: readonly Part[] = [R_TAIL, R_BODY, R_HEAD, R_JAW, R_LEG, R_LEGF, R_ARM, R_HAT, T_BARE, ...TIERS];
const HIP = 72, NX = 30, NY = -66, SHX = 40, SHY = -44;
interface RexO { lean?: number; head?: number; jaw?: number; armA?: number; armB?: number; ph?: number; step?: number; bob?: number; sy?: number; tail?: number; look?: readonly [number, number]; open?: number; happy?: boolean; brow?: number; hatR?: number; sq?: number; mid?: () => void }
/** where a point of his head (in the head's own units) is, in his own units */
const rexAt = (o: RexO, hx: number, hy: number): [number, number] => { const [a, b] = rot2(hx, hy, o.head ?? 0), [c, d] = rot2(NX + a, NY + b, o.lean ?? 0), sy = o.sy ?? 1; return [c * (2 - sy), (d - HIP - (o.bob ?? 0)) * sy]; };
const rexHand = (o: RexO): [number, number] => { const [a, b] = rot2(1, 29, o.armA ?? 0), [c, d] = rot2(SHX + a, SHY + b, o.lean ?? 0), sy = o.sy ?? 1; return [c * (2 - sy), (d - HIP - (o.bob ?? 0)) * sy]; };
const rex = (s: Stage, t: number, o: RexO): void => {
  const g = s.g, sy = o.sy ?? 1, ph = o.ph ?? 0, st = o.step ?? 0, lean = o.lean ?? 0, hy = -HIP - (o.bob ?? 0), sq = o.sq ?? 0, j = o.jaw ?? 0;
  const body = (f: () => void): void => at(g, 0, hy, lean, f), head = (f: () => void): void => at(g, NX, NY, o.head ?? 0, f, 1 + sq * 0.14, 1 - sq * 0.26);
  g.save(); g.scale(2 - sy, sy);
  put(s, R_LEGF, 10, hy, sin(ph + PI) * 0.45 * st);
  body(() => {
    put(s, R_TAIL, -28, -16, o.tail ?? 0); put(s, R_ARM, SHX - 9, SHY - 3, o.armB ?? o.armA ?? 0, 1.2); put(s, R_BODY);
    head(() => { if (j > 0.05) { const [lx, ly] = rot2(82, 0, j); g.fillStyle = '#8f1d2c'; g.beginPath(); g.moveTo(-6, 6); g.lineTo(80, 4); g.lineTo(-6 + lx, 8 + ly); g.closePath(); g.fill(); } put(s, R_JAW, -6, 8, j); });
  });
  put(s, R_LEG, -6, hy, sin(ph) * 0.45 * st);
  g.restore();
  if (o.mid) o.mid();
  g.save(); g.scale(2 - sy, sy);
  body(() => {
    head(() => {
      put(s, R_HEAD); const [lx, ly] = o.look ?? [0.6, 0];
      eye(g, 24, -24, 10.5, o.open ?? blink(t, 3), lx, ly, o.happy, RO);
      const b = o.brow ?? 0; if (b > 0.05) { g.globalAlpha = min(1, b); g.strokeStyle = RO; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(11, -41); g.lineTo(38, -32); g.stroke(); g.globalAlpha = 1; }
      put(s, R_HAT, 8, -43, -0.1 + (o.hatR ?? 0));
    });
    put(s, R_ARM, SHX, SHY, o.armA ?? 0, 1.25);
  });
  g.restore();
};
const RX = { X: 250, D: 92, D2: 18, IN: 1400, ST: 1500, HOP: 2400, WIND: 3400, TOSS: 3750, BONK: 4450, LAND: 4950, GLARE: 5100, IDEA: 6500, LUNGE: 6900, BITE: 7300, FLIP: 8000, POKE: 8300, UPR: 9100, FREE: 9400, EXIT: 10600, POP: 12300, MS: 13200 } as const;
const [BMX, BMY] = rexAt({ lean: 0.5, head: 0.35 }, 66, 10), [PMX, PMY] = rexAt({ lean: 0.06, head: 0 }, 66, 10), [T0X, T0Y] = rexHand({ armA: -2.9 }), [T1X, T1Y] = rexAt({}, 14, -50);
/** where the tree stands, how high he bites it, how big it is (so that its top meets the star when it is upside down), and where the star falls */
const TREE_X = RX.X + RX.D + BMX, GRIP = -BMY, TREE_Z = (GRIP - PMY - 16) / 184, STAR_X = RX.X + RX.D2 + PMX;
interface Rex { flip: boolean; fx: Fx[]; prev: number; px: number; ph: number; roar: number; big: boolean; jing: number; bx: number; hx: number; hy: number }
const rexAct = act<Rex>({
  id: 'fy-rex', kind: 'xmas', modes: ['page'], ms: RX.MS, phone: false,
  start: (s) => { warm(s, REX_ALL); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, px: NaN, ph: 0, roar: -1e9, big: false, jing: -1e9, bx: NaN, hx: 0, hy: 0 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s); ground(s, st.flip); const was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { X, D, D2, ST, HOP, WIND, TOSS, BONK, LAND, GLARE, IDEA, LUNGE, BITE, FLIP, POKE, UPR, FREE, EXIT, POP } = RX; st.prev = t;
    /* ---- how much of each pose ---- */
    const reach = hold(t, ST, ST + 350, ST + 700, ST + 880);
    let hopY = 0, land = 0; for (let j = 0; j < 3; j++) { const a = HOP + j * 310, u = seg(t, a, a + 280); if (u > 0 && u < 1) hopY = (30 + j * 7) * sin(u * PI); land += ring(t, a + 280, 0.035, 0.012); }
    const hopping = hold(t, HOP - 90, HOP + 30, HOP + 900, HOP + 1000), wind = hold(t, WIND, WIND + 280, TOSS - 20, TOSS + 80), watch = hold(t, TOSS, TOSS + 140, BONK - 20, BONK + 40);
    const bonk = t >= BONK ? exp(-(t - BONK) * 0.006) * abs(cos((t - BONK) * 0.012)) : 0, dizzy = hold(t, BONK, BONK + 60, GLARE, GLARE + 220);
    const glare = hold(t, GLARE, GLARE + 280, IDEA - 30, IDEA + 60), wig = hold(t, GLARE + 250, GLARE + 380, GLARE + 760, GLARE + 880), idea = hold(t, IDEA, IDEA + 120, LUNGE - 40, LUNGE + 100);
    const bite = hold(t, LUNGE, BITE - 40, BITE + 150, BITE + 520) + hold(t, POKE + 350, UPR - 60, UPR + 80, FREE), lift = hold(t, BITE + 150, BITE + 520, FLIP - 50, FLIP + 200) + hold(t, POKE + 80, POKE + 350, POKE + 400, UPR - 150), poke = hold(t, FLIP - 50, FLIP + 250, POKE + 60, POKE + 300);
    const busy = t >= LUNGE - 60 && t < FREE + 320, clap = hold(t, FREE + 250, FREE + 420, EXIT - 200, EXIT), gone = seg(t, EXIT + 180, POP + 100), face = cos(PI * io(seg(t, EXIT, EXIT + 300)));
    const r = t - st.roar, big = st.big, ant = hold(r, 0, 110, 120, 210), ro = hold(r, 130, 230, 950, 1200), roB = big ? ro : 0, antB = big ? ant : 0;
    /* ---- where he is ---- */
    const dx = D * io(seg(t, LUNGE, BITE - 60)) + (D2 - D) * io(seg(t, BITE + 200, FLIP - 50)) + (D - D2) * io(seg(t, POKE + 250, UPR - 100)) - D * io(seg(t, FREE - 80, FREE + 300));
    const x = mix(-200, X, io(seg(t, 0, RX.IN))) + dx - (X + 240) * pace(gone);
    if (isNaN(st.px)) st.px = x; const v = abs(x - st.px) / dt; st.ph += (x - st.px) * face / 21; st.px = x; const step = cl(v / 90);
    const O: RexO = { ph: st.ph, step };
    O.bob = hopY - 6 * abs(sin(st.ph)) * step + (clap > 0.5 ? 5 * abs(sin(t / 95)) : 0);
    O.sy = 1 + sin(t / 430) * 0.008 + 0.13 * reach - 0.13 * wind + 0.1 * hump(seg(t, TOSS, TOSS + 260)) + land * 0.05 + (hopY > 0 ? 0.05 : 0) + 0.05 * roB - 0.05 * antB + (reach > 0.9 ? sin(t / 23) * 0.006 : 0);
    O.lean = 0.5 * bite - 0.14 * lift + 0.06 * poke - 0.1 * reach + 0.22 * wind - 0.16 * watch + 0.12 * glare - 0.06 * idea - 0.2 * antB + 0.3 * roB + 0.05 * step * face;
    O.head = 0.35 * bite - 0.3 * lift - 0.34 * reach - 0.22 * hopping + 0.22 * wind - 0.5 * watch + 0.52 * glare - 0.3 * idea + 0.1 * bonk - 0.32 * antB - 0.08 * roB + (roB > 0.3 ? sin(r / 26) * 0.05 : 0) - 0.12 * clap;
    O.sq = bonk * hold(t, BONK, BONK + 40, BONK + 500, BONK + 800);
    O.jaw = max(0.05 + 0.12 * reach + 0.32 * watch + 0.3 * idea + 0.3 * clap * (0.6 + 0.4 * sin(t / 95)), 0.78 * hold(t, LUNGE + 80, BITE - 150, BITE - 50, BITE + 30) + 0.2 * (t >= BITE && t < UPR + 40 ? 1 : 0) + 0.6 * hold(t, UPR + 40, UPR + 140, UPR + 260, UPR + 420), roB);
    let arm = t < TOSS ? -1 - 1.7 * max(reach, hopping) + 0.8 * wind : -2.9 * (1 - seg(t, BONK, BONK + 160));
    if (t >= BONK) arm = mix(0.15, -0.72 + sin(t / 52) * 0.42, wig) - 0.8 * idea + 0.3 * cl(bite + lift + poke) - 2.3 * max(roB, ro * 0.4);
    O.armA = clap > 0 ? mix(arm, -1.3 + 0.42 * sin(t / 47), clap) : arm; O.armB = clap > 0 ? mix(arm, -1.3 - 0.42 * sin(t / 47), clap) : arm + (wig > 0 ? sin(t / 52 + 1.6) * 0.4 * wig : 0);
    O.tail = sin(t / 330) * 0.05 + sin(st.ph) * 0.1 * step + ring(t, RX.IN, 0.012, 0.004) * 0.18 - 0.28 * idea + clap * sin(t / 75) * 0.24 - 0.3 * max(ro, ant) + 0.2 * glare + land * 0.1;
    O.hatR = ring(t, RX.IN, 0.02, 0.005) * 0.3 + ring(t, BONK, 0.03, 0.005) * 0.5 - hopY / 110 + land * 0.2 + 0.25 * roB + sin(st.ph * 2) * 0.05 * step;
    O.look = glare > 0.4 ? [0.3, 1] : watch > 0.3 || reach > 0.3 || hopping > 0.3 ? [0.4, -1] : busy ? [0.8, 0.6] : t < TOSS ? [0.8, -0.3] : [0.7, 0.1];
    O.brow = max(glare, roB, 0.7 * reach);
    O.open = roB > 0.3 || (t >= BONK && t < BONK + 480) ? 0 : idea > 0.4 || (watch > 0.3 && t > BONK - 260) ? 1.25 : glare > 0.5 ? min(0.72, blink(t + 900, 1)) : undefined;
    O.happy = clap > 0.5 || (r > 0 && r < 1300 && !big && busy);
    const [mx, my] = rexAt(O, 66, 10), [hx, hy] = rexAt(O, 14, -50), [ax, ay] = rexHand(O), wx = (u: number): number => x + u * face;
    st.bx = x; st.hx = wx(hx * 0.6 + 20); st.hy = hy + 20;

    /* ---- the tree: on the ground, or in his jaws about the place he bit it ---- */
    const held = t >= BITE && t < UPR + 60, ta = PI * (io(seg(t, BITE + 250, FLIP + 100)) - io(seg(t, POKE + 150, UPR - 120))) + (held ? ring(t, BITE, 0.03, 0.006) * 0.07 : 0);
    const tz = TREE_Z * cl(over(seg(t, 80, 480)), 0, 2) * (1 - inE(seg(t, POP, POP + 330))), starOn = t >= POKE;
    const tx = held ? wx(mx) - GRIP * sin(ta) : TREE_X, ty = held ? my + GRIP * cos(ta) : 0, tr = held ? ta : ring(t, UPR + 60, 0.03, 0.006) * 0.07 + ring(t, st.jing, 0.04, 0.005) * 0.06 + (ro > 0.2 && big ? 0.05 + sin(r / 30) * 0.015 : 0);
    const blown = big && r > 0 && r < 2000;
    const theTree = (): void => { if (tz <= 0.01) return; at(g, tx, ty, tr, () => {
      put(s, T_BARE);
      for (let j = 0; j < 3; j++) { let bx = 0, by = 0, br = ring(t, st.jing + j * 40, 0.045, 0.005) * 0.05;
        if (blown) { const tb = r - 170 - j * 50, out = outE(seg(tb, 0, 240)), back = seg(tb, 820 + j * 140, 1150 + j * 140), stay = out * (1 - io(back)); bx = (140 + j * 34) * stay; by = -(26 + j * 16) * stay - 46 * hump(back) + sin(tb / 90 + j) * 4 * stay; br += 0.5 * stay - ring(r, 1320 + j * 140, 0.04, 0.008) * 0.12; }
        put(s, TIERS[j], bx, by, br); }
      if (starOn) goldStar(g, 0, -186, 21 * (1 + 0.5 * hump(seg(t, POKE, POKE + 260))), ring(t, POKE, 0.03, 0.006) * 0.3);
    }, tz); };
    if (!held) { if (tz > 0.3) shade(g, TREE_X, 44 * tz); theTree(); }
    if (!starOn && t >= LAND) shade(g, STAR_X, 17);
    /* ---- himself ---- */
    shade(g, x, 66, O.bob);
    if (held) O.mid = () => at(g, -x, 0, 0, theTree);
    at(g, x, 0, 0, () => rex(s, t, O), face, 1);
    /* ---- the star: carried, thrown, on his head, on the floor ---- */
    if (!starOn) {
      let sx = wx(ax + 6), sy = ay - 6, sr = sin(st.ph) * 0.1 * step, z = 1;
      if (t >= TOSS && t < BONK) { const u = seg(t, TOSS, BONK); sx = X + mix(T0X, T1X, u); sy = mix(T0Y, T1Y - 16, u) - 4 * 165 * u * (1 - u); sr = u * TAU * 1.5; }
      else if (t >= BONK && t < LAND) { const u = seg(t, BONK, LAND); sx = mix(X + T1X, STAR_X, u); sy = mix(T1Y - 16, -17, u) - 4 * 62 * u * (1 - u); sr = u * TAU; }
      else if (t >= LAND) { const u = seg(t, LAND, LAND + 460); sx = STAR_X; sy = -17 - 26 * abs(sin(u * TAU)) * (1 - u); sr = ring(t, LAND, 0.025, 0.007) * 0.5; z = 1 + 0.12 * hump(seg(t, POKE - 90, POKE)); }
      goldStar(g, sx, sy, 21 * z, sr);
    }
    /* ---- what flies about ---- */
    if (dizzy > 0.02) { g.globalAlpha = dizzy; for (let j = 0; j < 3; j++) { const a = t / 120 + (j * TAU) / 3; g.fillStyle = GOLD[j]; starPath(g, wx(hx) + cos(a) * 40, hy - 14 + sin(a) * 10, 8, a); g.fill(); g.strokeStyle = '#8a5a00'; g.lineWidth = 1.4; g.stroke(); } g.globalAlpha = 1; }
    if (idea > 0.02) { const z = cl(over(seg(t, IDEA, IDEA + 230)), 0, 2) * (1 - seg(t, LUNGE - 150, LUNGE + 60)); g.fillStyle = '#ffb300'; twinkle(g, wx(hx + 18), hy - 46, 30 * z); g.fillStyle = '#fff6c8'; twinkle(g, wx(hx + 18), hy - 46, 17 * z); g.fillStyle = '#ffd23f'; twinkle(g, wx(hx + 46), hy - 74, 11 * z); twinkle(g, wx(hx - 8), hy - 76, 9 * z); }
    if (ro > 0.15 && big) { g.strokeStyle = '#ff7a1a'; g.lineCap = 'round'; for (let j = 0; j < 3; j++) { const u = ((r - 140) / 420 + j / 3) % 1, d = face >= 0 ? 0 : PI; g.globalAlpha = (1 - u) * ro; g.lineWidth = 7 - 3 * u; g.beginPath(); g.arc(wx(mx - 20), my, 46 + u * 130, d - 0.5, d + 0.5); g.stroke(); } g.globalAlpha = 1; }
    if (wig > 0.3 && floor(t / 90) % 2 === 0) { g.globalAlpha = wig; g.strokeStyle = RO; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); for (let j = 0; j < 3; j++) { const a = -0.5 + j * 0.55; g.moveTo(wx(ax + 6 + cos(a) * 15), ay + 4 + sin(a) * 15); g.lineTo(wx(ax + 6 + cos(a) * 25), ay + 4 + sin(a) * 25); } g.stroke(); g.globalAlpha = 1; }
    if (on(BONK)) fx(F, STAR, X + T1X, T1Y - 10, 6, 300, GOLD, { life: 0.6, r: 7 });
    if (on(LAND)) fx(F, PUFF, STAR_X, -4, 4, 70, DUST, { life: 0.5, r: 8 });
    if (on(GLARE + 1000)) fx(F, PUFF, wx(mx + 22), my - 22, 2, 40, ['#ffffff', '#dfe9f2'], { dir: 0.4, fan: 0.4, life: 0.7, r: 7 });
    if (on(BITE)) fx(F, CONF, TREE_X, -GRIP, 9, 240, LEAF, { life: 0.8, r: 4.5 });
    if (on(BITE + 520)) fx(F, PUFF, tx, ty, 5, 70, ['#8a5a2b', '#6b4220', '#a9773f'], { dir: PI / 2, fan: 0.7, life: 0.6, r: 6 });
    if (on(POKE)) { fx(F, SPARK, STAR_X, -20, 12, 300, GOLD, { life: 0.7, r: 8 }); fx(F, STAR, STAR_X, -20, 5, 260, GOLD, { life: 0.5, r: 6 }); }
    if (on(UPR + 60)) fx(F, PUFF, TREE_X, -4, 6, 110, DUST, { dir: -PI / 2, fan: 1.5, life: 0.6, r: 9 });
    if (clap > 0.6 && floor(t / 148) !== floor(was / 148)) fx(F, SPARK, wx(ax + 8), ay, 2, 120, GOLD, { life: 0.4, r: 5, cap: 60 });
    if (big && on(st.roar + 180) && !held && t < POP) fx(F, CONF, TREE_X, -90, 22, 520, LEAF, { dir: face >= 0 ? -0.25 : PI + 0.25, fan: 0.55, life: 1, r: 4.5 });
    if (on(POP + 250)) { fx(F, SPARK, TREE_X, -90, 14, 320, GOLD, { life: 0.7, r: 8 }); fx(F, STAR, TREE_X, -150, 7, 300, GOLD, { life: 0.6, r: 7 }); }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    if (isNaN(st.bx)) return false; const [X, Y] = toFloor(s, x, y, st.flip);
    if (near(X, Y, st.bx, -80, 95) || near(X, Y, st.hx, st.hy, 75)) { if (t - st.roar > 1500) { st.roar = t; st.big = !(t >= RX.LUNGE - 300 && t < RX.FREE + 320) && !(t >= RX.TOSS - 400 && t < RX.LAND) && t > RX.IN; } s.sound('pop'); return true; }
    if (t < RX.POP && !(t >= RX.BITE - 100 && t < RX.UPR + 100) && near(X, Y, TREE_X, -85, 80)) { st.jing = t; s.sound('jingle'); return true; }
    return false;
  },
});

/* ================================================================== *
 * 2. The present truck
 *    A dump truck with antlers and a red nose lamp reverses in along the foot of the page, a kangaroo in a bright vest waving it back with two paddles.
 *    It stops, raises its tray: one tiny present slides out. Nothing else. The kangaroo waves for more; the truck shakes its tray,
 *    and the whole load comes down on the kangaroo. Only the paddles stick out, still waving it back. The truck gives a guilty little bounce and sneaks off;
 *    the kangaroo's head comes up through the pile wearing a present as a hat.
 *    Touch the truck: its tray flaps and it pulls a wheelie. Touch the pile: the presents jump. Touch the kangaroo: it hops.
 * ================================================================== */
const TKO = '#141821', KO = '#4a2c10', KF = '#c98d4a';
const TK_BODY = part('tkbody', -134, -160, 296, 128, `<rect x="-128" y="-56" width="262" height="18" rx="5" fill="#3a4152" stroke="${TKO}" stroke-width="3"/><path d="M48 -56 L48 -140 C48 -150 54 -154 62 -154 L104 -154 C112 -154 116 -150 120 -142 L132 -104 L140 -100 C146 -98 150 -92 150 -86 L150 -56Z" fill="#ffc21a" stroke="${TKO}" stroke-width="3" stroke-linejoin="round"/><path d="M60 -143 L102 -143 C108 -143 110 -141 112 -135 L122 -105 L60 -105Z" fill="#eaf6ff" stroke="${TKO}" stroke-width="2.600" stroke-linejoin="round"/><path d="M52 -68 H148" stroke="#e08a00" stroke-width="5"/><rect x="138" y="-68" width="18" height="15" rx="4" fill="#9aa6b8" stroke="${TKO}" stroke-width="2.600"/><rect x="-128" y="-64" width="18" height="12" rx="3" fill="#6b7386" stroke="${TKO}" stroke-width="2.400"/>`);
const TK_TRAY = part('tktray', -16, -80, 194, 86, `<path d="M-4 0 L-10 -58 L150 -58 L156 -74 L172 -74 L172 -62 L166 -62 L160 0Z" fill="#e63946" stroke="${TKO}" stroke-width="3" stroke-linejoin="round"/><path d="M-3 -15 H161" stroke="#1f9d57" stroke-width="8"/><path d="M30 -50 V-24 M68 -50 V-24 M106 -50 V-24 M142 -50 V-24" stroke="#a8172c" stroke-width="4" stroke-linecap="round"/><path d="M-4 -50 H148" stroke="#ff8f99" stroke-width="3.500" stroke-linecap="round"/>`);
const TK_WHEEL = part('tkwheel', -30, -30, 60, 60, `<circle r="27" fill="#2a2d36" stroke="#0e1016" stroke-width="3"/><circle r="12.500" fill="#c5ccd8" stroke="#0e1016" stroke-width="2.400"/><path d="M0 -13 V-24 M0 13 V24 M-13 0 H-24 M13 0 H24" stroke="#555b69" stroke-width="5" stroke-linecap="round"/><circle r="4" fill="#6b7386"/>`);
const TK_ANT = part('tkant', -32, -46, 58, 52, `<path d="M0 0 C-2 -14 -10 -22 -20 -28 M-8 -18 C-14 -16 -20 -18 -24 -14 M-3 -10 C4 -18 6 -28 4 -38 M3 -22 C10 -24 14 -30 16 -36" fill="none" stroke="${KO}" stroke-width="8.500" stroke-linecap="round"/><path d="M0 0 C-2 -14 -10 -22 -20 -28 M-8 -18 C-14 -16 -20 -18 -24 -14 M-3 -10 C4 -18 6 -28 4 -38 M3 -22 C10 -24 14 -30 16 -36" fill="none" stroke="#b98447" stroke-width="4.500" stroke-linecap="round"/>`);
const K_TAIL = part('ktail', -108, -18, 118, 50, `<path d="M-2 -12 C-36 -4 -70 16 -102 16 C-76 28 -34 26 4 14Z" fill="${KF}" stroke="${KO}" stroke-width="3" stroke-linejoin="round"/>`);
const K_BODY = part('kbody', -42, -126, 96, 134, `<path d="M-24 -14 C-38 -46 -24 -96 6 -116 C24 -122 36 -106 32 -84 C30 -58 34 -34 18 -12Z" fill="${KF}" stroke="${KO}" stroke-width="3" stroke-linejoin="round"/><path d="M14 -16 C28 -36 26 -60 28 -84 C29 -96 26 -106 20 -110 C12 -84 6 -50 14 -16Z" fill="#f1d9a8"/><path d="M-19 -72 C-6 -64 18 -66 32 -76 L33 -100 C20 -92 0 -92 -10 -100Z" fill="#ff8a1f" stroke="${KO}" stroke-width="2.400" stroke-linejoin="round"/><path d="M-15 -83 C-2 -77 18 -79 32 -87" stroke="#fff6a8" stroke-width="5" fill="none"/><ellipse cx="-4" cy="-30" rx="22" ry="27" transform="rotate(-20 -4 -30)" fill="#bb7f3e" stroke="${KO}" stroke-width="3"/><path d="M-16 -10 L40 -8 C48 -8 48 2 40 2 L-16 2 C-22 2 -22 -8 -16 -10Z" fill="#a86e33" stroke="${KO}" stroke-width="3" stroke-linejoin="round"/>`);
const K_HEAD = part('khead', -26, -78, 88, 94, `<path d="M-6 -26 C-18 -52 -10 -72 -2 -70 C6 -56 6 -40 4 -26Z" fill="${KF}" stroke="${KO}" stroke-width="3" stroke-linejoin="round"/><path d="M8 -28 C4 -54 14 -72 22 -68 C24 -52 20 -38 16 -26Z" fill="${KF}" stroke="${KO}" stroke-width="3" stroke-linejoin="round"/><path d="M11 -32 C10 -48 15 -60 19 -60 C20 -50 18 -40 15 -32Z" fill="#f4b6a6"/><path d="M-14 2 C-20 -16 -8 -32 10 -32 C24 -32 36 -24 50 -16 C56 -12 56 -2 50 2 C40 8 20 10 4 10 C-4 10 -12 8 -14 2Z" fill="${KF}" stroke="${KO}" stroke-width="3" stroke-linejoin="round"/><path d="M30 -19 C42 -15 53 -11 51 -4 C47 3 36 7 24 7 C22 -2 24 -12 30 -19Z" fill="#f1d9a8"/><ellipse cx="51" cy="-11" rx="5.500" ry="4.500" fill="#3b1d0a"/>`);
const K_ARM = part('karm', -10, -13, 22, 56, `<path d="M-6 -3 C-6 -10 7 -10 7 -3 L5 32 C5 39 -5 39 -5 32Z" fill="${KF}" stroke="${KO}" stroke-width="3" stroke-linejoin="round"/>`);
const TRUCK_ALL: readonly Part[] = [TK_BODY, TK_TRAY, TK_WHEEL, TK_ANT, K_TAIL, K_BODY, K_HEAD, K_ARM];
const GIFTS: readonly (readonly [string, string])[] = [['#e63946', '#ffd23f'], ['#2f8dff', '#ffffff'], ['#1fae6a', '#e63946'], ['#ffc21a', '#e63946'], ['#b04dff', '#ffd23f'], ['#ff7ac0', '#ffffff']];
/** a wrapped present about its middle */
const gift = (g: G, x: number, y: number, w: number, h: number, r: number, c: number, z = 1): void => {
  if (z <= 0.02) return; const k = GIFTS[c % GIFTS.length];
  g.save(); g.translate(x, y); if (r) g.rotate(r); if (z !== 1) g.scale(z, z);
  g.fillStyle = k[0]; g.strokeStyle = INK; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.fill();
  g.fillStyle = k[1]; g.fillRect(-w * 0.09, -h / 2, w * 0.18, h); g.fillRect(-w / 2, -h * 0.1, w, h * 0.2); g.stroke();
  const b = w * 0.12; g.beginPath(); g.arc(-b * 1.05, -h / 2 - b * 0.6, b, 0, TAU); g.moveTo(b * 2.05, -h / 2 - b * 0.6); g.arc(b * 1.05, -h / 2 - b * 0.6, b, 0, TAU); g.fill(); g.stroke();
  g.restore();
};
/** the load showing over the tray's rim, in the tray's own units */
const LOAD: readonly (readonly [number, number, number, number, number, number])[] = [[22, -72, 40, 34, 0.1, 0], [60, -76, 44, 40, -0.12, 1], [100, -72, 40, 34, 0.08, 2], [133, -73, 34, 36, -0.1, 3], [42, -101, 36, 30, -0.2, 4], [82, -108, 40, 32, 0.15, 5], [114, -101, 34, 30, -0.05, 0]];
interface TkO { x: number; roll: number; tray?: number; bob?: number; wheelie?: number; look?: readonly [number, number]; open?: number; lamp?: boolean; ant?: number; glum?: boolean; load?: number; sweat?: number }
const truck = (s: Stage, t: number, o: TkO): void => {
  const g = s.g, bob = o.bob ?? 0, tr = o.tray ?? 0;
  at(g, o.x, 0, 0, () => {
    at(g, -72, 0, -(o.wheelie ?? 0), () => {
      at(g, 72, -bob, 0, () => {
        if (tr > 0.03) { const [px, py] = rot2(96, -4, -tr); g.lineCap = 'round'; g.strokeStyle = TKO; g.lineWidth = 10; g.beginPath(); g.moveTo(-8, -50); g.lineTo(-120 + px, -56 + py); g.stroke(); g.strokeStyle = '#c5ccd8'; g.lineWidth = 4.5; g.stroke(); }
        at(g, -120, -56, -tr, () => { const n = floor((o.load ?? 0) * LOAD.length + 0.5); for (let i = 0; i < n; i++) { const b = LOAD[i]; gift(g, b[0], b[1], b[2], b[3], b[4], b[5]); } put(s, TK_TRAY); });
        put(s, TK_BODY);
        const a = o.ant ?? 0; put(s, TK_ANT, 70, -153, -0.3 + a); put(s, TK_ANT, 98, -153, 0.3 + a * 1.2, -1, 1);
        const [lx, ly] = o.look ?? [0, 0], op = o.open ?? blink(t, 4); eye(g, 78, -124, 10.5, op, lx, ly, false, TKO); eye(g, 101, -124, 10.5, op, lx, ly, false, TKO);
        g.strokeStyle = TKO; g.lineWidth = 3.2; g.lineCap = 'round'; g.beginPath(); if (o.glum) g.arc(104, -80, 9, PI * 1.2, PI * 1.8); else g.arc(104, -94, 9, PI * 0.15, PI * 0.85); g.stroke();
        if ((o.sweat ?? 0) > 0) { const u = o.sweat ?? 0, dy = -150 + u * 34; g.globalAlpha = sin(u * PI); g.fillStyle = '#8fd3ff'; g.strokeStyle = '#2f7fc4'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(54, dy - 9); g.quadraticCurveTo(61, dy + 2, 54, dy + 5); g.quadraticCurveTo(47, dy + 2, 54, dy - 9); g.fill(); g.stroke(); g.globalAlpha = 1; }
        if (o.lamp) { g.fillStyle = 'rgba(255,70,60,.28)'; g.beginPath(); g.arc(151, -92, 25, 0, TAU); g.fill(); }
        g.fillStyle = o.lamp ? '#ff4136' : '#b3202e'; g.strokeStyle = TKO; g.lineWidth = 2.8; g.beginPath(); g.arc(151, -92, 11.5, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.globalAlpha = o.lamp ? 0.9 : 0.5; g.beginPath(); g.arc(147.5, -96, 3.4, 0, TAU); g.fill(); g.globalAlpha = 1;
      });
      put(s, TK_WHEEL, 164, -27, o.roll);
    });
    put(s, TK_WHEEL, -72, -27, o.roll);
  });
};
interface RooO { sy?: number; lean?: number; head?: number; armA?: number; armB?: number; look?: readonly [number, number]; open?: number; gape?: number; tail?: number; hat?: boolean }
/** `what`: 1 its body and tail, 2 its arms and paddles, 4 its head (so a pile of presents can go between them) */
const roo = (s: Stage, t: number, o: RooO, what = 7): void => {
  const g = s.g, sy = o.sy ?? 1;
  const arm = (x: number, y: number, a: number): void => at(g, x, y, a, () => {
    g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 30); g.lineTo(0, 60); g.stroke(); g.strokeStyle = '#f1d9a8'; g.lineWidth = 3.2; g.stroke();
    g.fillStyle = '#ff5a1f'; g.strokeStyle = INK; g.lineWidth = 2.8; g.beginPath(); g.arc(0, 76, 18, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 76, 8, 0, TAU); g.fill();
    put(s, K_ARM);
  });
  g.save(); g.scale(2 - sy, sy);
  if (what & 1) put(s, K_TAIL, -14, -22, o.tail ?? 0);
  at(g, 0, 0, o.lean ?? 0, () => {
    if (what & 2) arm(22, -94, o.armB ?? 0);
    if (what & 1) put(s, K_BODY);
    if (what & 4) at(g, 16, -112, o.head ?? 0, () => {
      put(s, K_HEAD); const [lx, ly] = o.look ?? [0.6, 0]; eye(g, 16, -16, 7.5, o.open ?? blink(t, 2), lx, ly, false, KO);
      const m = o.gape ?? 0; g.strokeStyle = KO; g.lineWidth = 2.6; g.lineCap = 'round'; if (m > 0.2) { g.fillStyle = '#7a1f2b'; g.beginPath(); g.ellipse(40, 3, 5, 6 * m, 0, 0, TAU); g.fill(); g.stroke(); } else { g.beginPath(); g.arc(37, -3, 8, PI * 0.2, PI * 0.75); g.stroke(); }
      if (o.hat) gift(g, 6, -45, 36, 30, -0.16, 2);
    });
    if (what & 2) arm(10, -92, o.armA ?? 0);
  });
  g.restore();
};
const TK = { KX: 300, TX: 590, IN: 2500, UP: 2700, TINY: 3300, WAVE: 4900, SH: 5000, AVAL: 5500, BUR: 6350, DOWN: 6900, SHIFTY: 7400, GUILT: 7700, SNEAK: 8000, HEAD: 8600, CLEAR: 10000, HOP: 10700, MS: 12200 } as const;
interface Bx { x: number; y: number; w: number; h: number; r: number; c: number; d: number; T: number; H: number; sp: number; row: number; j: number }
interface Trk { flip: boolean; fx: Fx[]; prev: number; bx: Bx[]; tw: number; tj: number; th: number; tx: number }
const truckAct = act<Trk>({
  id: 'fy-truck', kind: 'xmas', modes: ['page'], ms: TK.MS, phone: false,
  start: (s) => {
    warm(s, TRUCK_ALL); const seed = reseed(), bx: Bx[] = [], rows = [8, 7, 5, 3]; let j = 0;
    for (let i = 0; i < rows.length; i++) for (let q = 0; q < rows[i]; q++) { const w = rnd(38, 48), h = rnd(32, 42);
      bx.push({ x: TK.KX + (q - (rows[i] - 1) / 2) * 41 + rnd(-5, 5), y: -h / 2 - i * 35 - rnd(0, 3), w, h, r: rnd(-0.2, 0.2), c: floor(rnd(0, 6)), d: i * 170 + rnd(0, 250), T: rnd(420, 560), H: rnd(50, 120), sp: rnd(-5, 5), row: i, j: j++ }); }
    return { flip: (seed & 1) === 1, fx: [], prev: -1, bx, tw: -1e9, tj: -1e9, th: -1e9, tx: NaN };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W] = ground(s, st.flip), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { KX, TX, IN, UP, TINY, WAVE, SH, AVAL, BUR, DOWN, SHIFTY, GUILT, SNEAK, HEAD, CLEAR, HOP } = TK; st.prev = t;
    /* ---- the truck ---- */
    let creep = 0, lurch = 0; for (let j = 0; j < 3; j++) { const u = seg(t, SNEAK + j * 330, SNEAK + j * 330 + 210); creep += io(u); lurch += hump(u); }
    const away = seg(t, SNEAK + 1000, SNEAK + 2500), x = mix(W + 300, TX, 1 - (1 - seg(t, 0, IN)) ** 2.2) + creep * 24 + (W + 330 - TX) * away * away, r = t - st.tw, flap = hold(r, 0, 120, 320, 640);
    const O: TkO = { x, roll: x / 27 }; st.tx = x;
    O.tray = 0.8 * io(seg(t, UP, UP + 900)) * (1 - io(seg(t, DOWN, DOWN + 500))) + (t > UP && t < UP + 900 ? sin(t / 28) * 0.008 : 0) + (ring(t, SH, 0.045, 0.011) + ring(t, SH + 250, 0.045, 0.011)) * 0.13 + 0.24 * flap * abs(sin(r / 60));
    O.bob = ring(t, IN, 0.022, 0.006) * 5 + (ring(t, SH, 0.05, 0.012) + ring(t, SH + 250, 0.05, 0.012)) * 4 + 5 * hold(t, AVAL + 300, AVAL + 900, DOWN, DOWN + 500) + 14 * hump(seg(t, GUILT, GUILT + 260)) + ring(t, GUILT + 260, 0.04, 0.01) * 3 + (t > AVAL && t < AVAL + 900 ? sin(t / 22) * 1.3 : 0) + lurch * 3;
    O.wheelie = 0.2 * hump(seg(r, 0, 560)) + ring(r, 560, 0.04, 0.012) * 0.03 + lurch * 0.02;
    O.lamp = t < IN && floor(t / 240) % 2 === 0;
    O.ant = ring(t, IN, 0.02, 0.004) * 0.3 + ring(t, GUILT + 200, 0.03, 0.005) * 0.3 + ring(r, 100, 0.03, 0.006) * 0.4 + 0.3 * seg(t, AVAL + 900, DOWN) * (1 - seg(t, SNEAK + 1000, SNEAK + 1400)) + ring(t, SH, 0.04, 0.008) * 0.2;
    O.look = t < IN ? [-1, 0.2] : t < TINY + 300 ? [-0.9, -0.6] : t < WAVE ? [-1, 0.9] : t < AVAL ? [-1, 0] : t < SHIFTY ? [-1, 0.5] : t < SNEAK ? [sin((t - SHIFTY) / 95), 0.1] : [-0.9, 0.3];
    O.open = t > AVAL + 250 && t < SHIFTY ? 1.25 : undefined; O.glum = t > AVAL + 300; O.load = 1 - seg(t, AVAL, AVAL + 550); O.sweat = seg(t, DOWN - 200, SHIFTY + 250) < 1 ? seg(t, DOWN - 200, SHIFTY + 250) : 0;
    /* ---- the kangaroo ---- */
    const hin = seg(t, 0, 800), hout = seg(t, HOP, HOP + 1300), th = t - st.th, kx = mix(-130, KX, hin) - (KX + 160) * hout, ky = -34 * abs(sin(hin * TAU)) - 42 * abs(sin(hout * PI * 3)) - 30 * hump(seg(th, 0, 380));
    const split = t >= BUR - 100 && t < CLEAR + 500, beck = -PI - 0.2 + 0.5 * sin(t / 125), w1 = hold(t, 800, 1000, IN - 150, IN) + hold(t, WAVE, WAVE + 200, HEAD - 150, HEAD), w2 = hold(t, IN - 150, IN, IN + 350, IN + 650), w3 = hold(t, HEAD - 150, HEAD + 100, CLEAR + 300, CLEAR + 700), shock = hold(t, AVAL + 150, AVAL + 280, BUR, BUR + 100);
    const K: RooO = { hat: t >= HEAD };
    K.sy = 1 + sin(t / 410) * 0.008 - 0.2 * seg(t, AVAL + 420, AVAL + 800) + 0.48 * io(seg(t, BUR + 150, BUR + 450)) - 0.28 * io(seg(t, CLEAR + 300, CLEAR + 650)) + ring(t, CLEAR + 650, 0.03, 0.008) * 0.06 + ring(t, 800, 0.03, 0.009) * 0.06 + (ky < -2 ? 0.06 : 0) + ring(th, 380, 0.03, 0.01) * 0.05;
    K.armA = -0.25 + (beck - 0.3 + 0.25) * w1 + (-PI - 0.28 + 0.25) * w2 + (-PI - 0.95 + 0.25 + ring(t, HEAD, 0.02, 0.004) * 0.3) * w3;
    K.armB = -0.15 + (beck + 0.6 + 0.3 * cos(t / 125) + 0.15) * w1 + (-PI + 0.3 + 0.15) * w2 + (-PI + 0.9 + 0.15 - ring(t, HEAD, 0.02, 0.004) * 0.3) * w3;
    K.head = -0.08 - 0.25 * hold(t, UP + 200, UP + 600, TINY + 350, TINY + 600) + 0.42 * hold(t, TINY + 500, TINY + 800, WAVE - 100, WAVE + 150) - 0.3 * shock + (t >= HEAD ? ring(t, HEAD, 0.025, 0.005) * 0.25 - 0.1 * seg(t, HEAD + 900, HEAD + 1200) : 0);
    K.look = t < TINY + 400 ? [0.8, -0.4] : t < WAVE ? [0.9, 0.9] : t < HEAD ? [0.9, -0.2] : t < HEAD + 900 ? [0, -0.9] : [0.9, 0.1];
    K.open = shock > 0.3 ? 1.3 : t >= HEAD && t < HEAD + 1300 ? (floor((t - HEAD) / 330) % 2 ? 0 : 1.1) : undefined; K.gape = shock > 0.3 ? 1 : 0; K.tail = sin(t / 300) * 0.06 + (ky < -2 ? -0.25 : 0);
    const pop = cl(over(seg(t, HEAD, HEAD + 300)), 0, 1.3), popUp = (78 * (1 - pop) - 36 * pop) * (1 - io(seg(t, CLEAR + 100, CLEAR + 450)));
    const kroo = (what: number, dy = 0): void => at(g, kx, ky + dy, 0, () => roo(s, t, K, what));
    shade(g, x, 150, 0, 0.2); if (!split || t > CLEAR + 200) shade(g, kx, 48, -ky);
    if (!split) kroo(7); else kroo(1);
    /* ---- the one small present ---- */
    if (t >= TINY && t < CLEAR + 200) {
      let px: number, py: number, pr = 0; const a = t - TINY;
      if (a < 430) { const [qx, qy] = rot2(mix(92, 2, inE(a / 430)), -10, -(O.tray ?? 0)); px = x - 120 + qx; py = -56 - (O.bob ?? 0) + qy; pr = -(O.tray ?? 0); }
      else if (a < 700) { const u = (a - 430) / 270; px = mix(x - 124, x - 150, u); py = mix(-62, -9, u * u); pr = -0.8 - u * 3; }
      else { const u = seg(a, 700, 1300); px = mix(x - 150, TX - 196, outE(u)); py = -9 - 28 * abs(sin(u * TAU)) * (1 - u); pr = -3.8 - outE(u) * 2.48; }
      gift(g, px, py, 18, 16, pr, 3, 1 - seg(t, CLEAR, CLEAR + 200));
    }
    /* ---- the load: out of the tray, through the air and onto the kangaroo ---- */
    const sx0 = TX - 128, box = (b: Bx): void => {
      const a = t - AVAL - b.d; if (a < 0) return; const gone = seg(t, CLEAR + b.j * 36, CLEAR + b.j * 36 + 170); if (gone >= 1) return;
      const u = cl(a / b.T), jump = hump(seg(t - st.tj - (b.j % 7) * 28, 0, 430)) * (24 + (b.j % 5) * 10);
      gift(g, mix(sx0, b.x, u), mix(-72, b.y, u) - 4 * b.H * u * (1 - u) - (u >= 1 ? abs(ring(a, b.T, 0.03, 0.012)) * 7 + jump : 0), b.w, b.h, b.r + (1 - u) * b.sp + (jump > 0 ? sin(t / 60 + b.j) * 0.1 : 0), b.c, (1 - gone) * (1 + 0.3 * hump(gone)));
      if (on(CLEAR + b.j * 36) && b.j % 2 === 0) fx(F, SPARK, b.x, b.y, 2, 150, GOLD, { life: 0.45, r: 6 });
    };
    if (t >= AVAL) {
      const B = st.bx; for (const b of B) if (b.row < 2) box(b);
      if (split && t >= HEAD) kroo(4, popUp);
      for (const b of B) if (b.row === 2) box(b);
      if (split) kroo(2);
      for (const b of B) if (b.row === 3) box(b);
      if (floor(t / 130) !== floor(was / 130) && t < AVAL + 1000) fx(F, PUFF, KX + rnd(-130, 130), -6, 2, 90, DUST, { dir: -PI / 2, fan: 1.3, life: 0.6, r: 10, cap: 60 });
    }
    if (on(TINY + 700)) fx(F, PUFF, x - 150, -4, 2, 40, DUST, { life: 0.4, r: 5 });
    truck(s, t, O);
    if (t > AVAL - 40 && t < AVAL + 650 && floor(t / 60) !== floor(was / 60)) fx(F, PUFF, sx0, -64, 1, 80, DUST, { dir: PI, fan: 0.6, life: 0.4, r: 8, cap: 80 });
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    if (isNaN(st.tx)) return false; const [X, Y] = toFloor(s, x, y, st.flip);
    if (abs(X - st.tx) < 150 && Y > -175 && Y < 10) { if (t - st.tw > 700) st.tw = t; s.sound('pop'); return true; }
    if (abs(X - TK.KX) < 160 && Y > -200 && Y < 10) {
      if (t >= TK.BUR - 200 && t < TK.CLEAR) { if (t - st.tj > 600) st.tj = t; s.sound('jingle'); return true; }
      if (t > 800 && (t < TK.AVAL || (t > TK.CLEAR + 700 && t < TK.HOP)) && abs(X - TK.KX) < 70) { if (t - st.th > 500) st.th = t; s.sound('pop'); return true; }
    }
    return false;
  },
});

/* ================================================================== *
 * 3. The dragon and the pudding
 *    A quokka in a chef's hat carries the Christmas pudding in, sets it down and points at it with a wooden spoon: a small dragon in a paper crown is to light it.
 *    A big breath in, cheeks out... and a hiccup: one tiny puff of smoke. Nobody moves. The second try is a great whoosh of flame;
 *    when it clears the pudding burns with a neat blue flame, and the quokka is black with soot, only its eyes blinking, its hat alight like a candle.
 *    The dragon looks the other way and whistles. Touch the dragon: a sneeze of sparks. Touch the quokka: it shakes the soot off in a cloud.
 * ================================================================== */
const DB = '#39b5c4', DO = '#0f4a57', DBL = '#fff1c4';
const D_TAIL = part('dtail', -96, -48, 104, 66, `<path d="M2 -12 C-34 -14 -58 -2 -76 -22 L-90 -12 L-88 -42 L-60 -36 L-70 -28 C-58 -14 -34 -8 2 12Z" fill="${DB}" stroke="${DO}" stroke-width="3" stroke-linejoin="round"/>`);
const D_BODY = part('dbody', -52, -102, 106, 110, `<path d="M-34 -8 C-48 -44 -30 -92 4 -96 C34 -94 48 -50 36 -8 C16 -2 -14 -2 -34 -8Z" fill="${DB}" stroke="${DO}" stroke-width="3"/><path d="M2 -86 C24 -80 36 -44 28 -10 C14 -6 0 -8 -6 -12 C-14 -40 -10 -70 2 -86Z" fill="${DBL}"/><path d="M-6 -62 C4 -58 18 -58 28 -62 M-8 -44 C4 -40 20 -40 31 -44 M-7 -26 C4 -22 18 -22 30 -26" stroke="#e8c98a" stroke-width="2.400" fill="none"/><ellipse cx="-12" cy="-4" rx="17" ry="7" fill="${DB}" stroke="${DO}" stroke-width="3"/><ellipse cx="20" cy="-4" rx="17" ry="7" fill="${DB}" stroke="${DO}" stroke-width="3"/><path d="M22 -64 C34 -62 42 -52 40 -44 C30 -44 22 -50 18 -58Z" fill="${DB}" stroke="${DO}" stroke-width="2.600" stroke-linejoin="round"/>`);
const D_WING = part('dwing', -58, -46, 64, 52, `<path d="M0 0 C-10 -24 -30 -40 -52 -40 C-46 -32 -46 -26 -50 -18 C-40 -20 -34 -16 -32 -8 C-24 -12 -16 -8 -12 0Z" fill="#ffa63d" stroke="#8a4a00" stroke-width="2.600" stroke-linejoin="round"/>`);
const D_HEAD = part('dhead', -34, -86, 110, 92, `<path d="M-12 -54 L-22 -76 L-2 -60Z M6 -58 L6 -80 L20 -60Z" fill="${DBL}" stroke="${DO}" stroke-width="2.600" stroke-linejoin="round"/><path d="M-26 -22 C-28 -48 -6 -62 16 -58 C30 -56 38 -48 44 -40 C58 -40 70 -32 70 -20 C70 -8 60 -2 46 -2 L4 0 C-14 0 -24 -8 -26 -22Z" fill="${DB}" stroke="${DO}" stroke-width="3" stroke-linejoin="round"/><ellipse cx="62" cy="-26" rx="2.600" ry="3.400" fill="${DO}"/><circle cx="28" cy="-14" r="7" fill="#ff8fb3" opacity=".55"/>`);
const D_JAW = part('djaw', -10, -12, 74, 30, `<path d="M-4 -4 L54 -6 C60 -4 60 4 54 7 C38 13 10 13 -2 7Z" fill="${DB}" stroke="${DO}" stroke-width="3" stroke-linejoin="round"/>`);
const D_CROWN = part('dcrown', -27, -26, 54, 34, `<path d="M-22 2 L-23 -17 L-15 -7 L-8 -21 L0 -8 L8 -21 L15 -7 L23 -17 L22 2 C8 6 -8 6 -22 2Z" fill="#ff5d8f" stroke="#a81f4d" stroke-width="2" stroke-linejoin="round"/><path d="M-21 -3 C-8 1 8 1 21 -3" stroke="#fff" stroke-opacity=".6" stroke-width="2.400" fill="none" stroke-linecap="round"/>`);
const quokSkin = (id: string, f: string, b: string, o: string, apron: string): { body: Part; head: Part; arm: Part; hat: Part } => ({
  body: part(`qbody${id}`, -66, -88, 104, 96, `<path d="M-24 -22 C-40 -18 -52 -8 -60 -4 C-50 0 -36 -2 -24 -6Z" fill="${f}" stroke="${o}" stroke-width="3" stroke-linejoin="round"/><path d="M-26 -6 C-36 -40 -24 -78 0 -82 C22 -80 32 -50 26 -6 C10 -2 -10 -2 -26 -6Z" fill="${f}" stroke="${o}" stroke-width="3"/><ellipse cx="6" cy="-38" rx="16" ry="27" fill="${b}"/>${apron}<ellipse cx="-8" cy="-3" rx="14" ry="5.500" fill="${f}" stroke="${o}" stroke-width="2.600"/><ellipse cx="15" cy="-3" rx="14" ry="5.500" fill="${f}" stroke="${o}" stroke-width="2.600"/>`),
  head: part(`qhead${id}`, -34, -64, 78, 78, `<circle cx="-16" cy="-44" r="10.500" fill="${f}" stroke="${o}" stroke-width="3"/><circle cx="14" cy="-49" r="9.500" fill="${f}" stroke="${o}" stroke-width="3"/><path d="M-28 -18 C-28 -40 -8 -50 8 -48 C28 -46 38 -30 36 -14 C34 0 18 8 2 8 C-16 8 -28 -2 -28 -18Z" fill="${f}" stroke="${o}" stroke-width="3"/><ellipse cx="24" cy="-8" rx="13" ry="10" fill="${b}"/><ellipse cx="33" cy="-15" rx="6" ry="5" fill="#1c1210"/>`),
  arm: part(`qarm${id}`, -9, -11, 18, 45, `<path d="M-5 -2 C-5 -8 5 -8 5 -2 L4 24 C4 30 -4 30 -4 24Z" fill="${f}" stroke="${o}" stroke-width="2.600" stroke-linejoin="round"/>`),
  hat: part(`qhat${id}`, -38, -58, 78, 64, `<path d="M-20 0 L-20 -16 C-34 -22 -30 -44 -12 -40 C-8 -54 14 -54 16 -40 C32 -44 36 -22 20 -16 L20 0Z" fill="${id ? '#4a4550' : '#fff'}" stroke="${id ? '#0f0d12' : '#8795ad'}" stroke-width="2.600" stroke-linejoin="round"/><path d="M-19 -7 H19" stroke="${id ? '#2b2730' : '#d5dde8'}" stroke-width="3"/>`),
});
const QN = quokSkin('', '#a9773f', '#e2c08a', '#4a2c10', `<path d="M-10 -62 C0 -58 14 -58 24 -62 L27 -16 C14 -10 -2 -10 -13 -16Z" fill="#fff" stroke="#8795ad" stroke-width="2" stroke-linejoin="round"/>`), QS = quokSkin('s', '#2b2730', '#2b2730', '#0f0d12', '');
const PUD = part('pud', -58, -82, 116, 90, `<ellipse cx="0" cy="-5" rx="52" ry="8" fill="#fdfdfb" stroke="#8795ad" stroke-width="2.400"/><path d="M-38 -8 C-40 -44 -22 -62 0 -62 C22 -62 40 -44 38 -8 C20 -3 -20 -3 -38 -8Z" fill="#5a3418" stroke="#2a1608" stroke-width="3"/><g fill="#33190a"><circle cx="-22" cy="-20" r="2.600"/><circle cx="-6" cy="-14" r="2.200"/><circle cx="14" cy="-22" r="2.600"/><circle cx="26" cy="-14" r="2"/></g><path d="M-30 -42 C-22 -60 22 -60 30 -42 C30 -32 24 -30 22 -38 C18 -28 12 -28 10 -36 C6 -24 -2 -24 -4 -36 C-8 -28 -16 -28 -18 -38 C-22 -30 -30 -32 -30 -42Z" fill="#fffdf5" stroke="#b9ad9a" stroke-width="2" stroke-linejoin="round"/><path d="M-2 -62 C-12 -74 -22 -70 -24 -64 C-16 -62 -8 -60 -2 -62Z M2 -62 C12 -74 22 -70 24 -64 C16 -62 8 -60 2 -62Z" fill="#1f9d57" stroke="#14532d" stroke-width="1.800" stroke-linejoin="round"/><circle cx="-3" cy="-66" r="4.500" fill="#e63946" stroke="#7c1220" stroke-width="1.400"/><circle cx="4" cy="-67" r="4.500" fill="#e63946" stroke="#7c1220" stroke-width="1.400"/>`);
const DRAGON_ALL: readonly Part[] = [D_TAIL, D_BODY, D_WING, D_HEAD, D_JAW, D_CROWN, QN.body, QN.head, QN.arm, QN.hat, QS.body, QS.head, QS.arm, QS.hat, PUD];
interface DrO { lean?: number; head?: number; jaw?: number; puff?: number; wing?: number; tail?: number; look?: readonly [number, number]; open?: number; happy?: boolean; crown?: number; sy?: number; pucker?: boolean }
const dragonMouth = (o: DrO): [number, number] => { const [a, b] = rot2(68, -8, o.head ?? 0), [c, d] = rot2(8 + a, -86 + b, o.lean ?? 0), sy = o.sy ?? 1; return [c * (2 - sy), d * sy]; };
const dragon = (s: Stage, t: number, o: DrO): void => {
  const g = s.g, sy = o.sy ?? 1, pf = o.puff ?? 0, j = o.jaw ?? 0;
  g.save(); g.scale(2 - sy, sy);
  at(g, 0, 0, o.lean ?? 0, () => {
    put(s, D_TAIL, -30, -18, o.tail ?? 0); put(s, D_WING, -18, -72, o.wing ?? 0); put(s, D_BODY, 0, 0, 0, 1 + pf * 0.17, 1 + pf * 0.05);
    at(g, 8, -86 - pf * 3, o.head ?? 0, () => {
      if (j > 0.05) { const [lx, ly] = rot2(58, 0, j); g.fillStyle = '#8f1d2c'; g.beginPath(); g.moveTo(6, -6); g.lineTo(64, -6); g.lineTo(6 + lx, -4 + ly); g.closePath(); g.fill(); }
      put(s, D_JAW, 6, -4, j); put(s, D_HEAD, 0, 0, 0, 1 + pf * 0.1, 1 + pf * 0.04);
      const [lx, ly] = o.look ?? [0.6, 0]; eye(g, 22, -34, 10.5, o.open ?? blink(t, 5), lx, ly, o.happy, DO);
      if (o.pucker) { g.fillStyle = DO; g.beginPath(); g.ellipse(70, -10, 3.6, 4.8, 0, 0, TAU); g.fill(); }
      put(s, D_CROWN, 4, -58, -0.12 + (o.crown ?? 0), 0.95);
    });
  });
  g.restore();
};
/** a candle's flame about its foot */
const candle = (g: G, x: number, y: number, z: number, t: number): void => {
  for (let p = 0; p < 2; p++) { const k = p ? z * 0.52 : z, w = sin(t / 60 + p) * 0.3 * k, h = k * (2.2 + 0.25 * sin(t / 37)); g.fillStyle = p ? '#fff3a8' : '#ff8a1f'; g.beginPath(); g.moveTo(x - 0.6 * k, y - 0.2 * k); g.quadraticCurveTo(x - 0.95 * k, y - k, x + w, y - h); g.quadraticCurveTo(x + 0.95 * k, y - k, x + 0.6 * k, y - 0.2 * k); g.quadraticCurveTo(x, y + 0.5 * k, x - 0.6 * k, y - 0.2 * k); g.fill(); if (!p) { g.strokeStyle = '#a8430a'; g.lineWidth = 1.8; g.stroke(); } }
};
interface QkO { sooty?: boolean; lean?: number; head?: number; arm?: number; arm2?: number; look?: readonly [number, number]; open?: number; sy?: number; ph?: number; step?: number; droop?: number; flame?: number; hatR?: number; gape?: number }
const quokka = (s: Stage, t: number, o: QkO): void => {
  const g = s.g, k = o.sooty ? QS : QN, sy = o.sy ?? 1, st = o.step ?? 0, ph = o.ph ?? 0, line = o.sooty ? '#0f0d12' : '#4a2c10';
  g.save(); g.scale(2 - sy, sy);
  at(g, 0, -3 * abs(sin(ph)) * st, (o.lean ?? 0) + sin(ph) * 0.07 * st, () => {
    put(s, k.arm, 12, -58, o.arm2 ?? -0.3); put(s, k.body);
    at(g, 2, -78, o.head ?? 0, () => {
      put(s, k.head); const [lx, ly] = o.look ?? [0.6, 0], op = o.open ?? blink(t, 1);
      eye(g, 8, -27, 6.8, op, lx, ly, false, line); eye(g, 25, -29, 6.2, op, lx, ly, false, line);
      g.strokeStyle = o.sooty ? '#6b6570' : '#4a2c10'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath();
      if ((o.gape ?? 0) > 0.2) { g.fillStyle = '#7a1f2b'; g.ellipse(24, -3, 5, 6 * (o.gape ?? 0), 0, 0, TAU); g.fill(); } else if (o.sooty) { g.moveTo(18, -3); g.lineTo(29, -3); } else g.arc(23, -10, 9, PI * 0.15, PI * 0.8);
      g.stroke();
      put(s, k.hat, 0, -43, -0.08 + (o.hatR ?? 0));
      if ((o.flame ?? 0) > 0.03) at(g, 0, -43, -0.08 + (o.hatR ?? 0), () => candle(g, 0, -50, 12 * (o.flame ?? 0), t));
    });
    at(g, 4, -58, o.arm ?? 0, () => {
      const d = (o.droop ?? 0) * 1.5, ex = sin(d) * 40, ey = 24 + cos(d) * 40; g.lineCap = 'round'; g.strokeStyle = o.sooty ? '#0f0d12' : '#6b4220'; g.lineWidth = 7.5; g.beginPath(); g.moveTo(0, 22); g.quadraticCurveTo(0, 46, ex, ey); g.stroke(); g.strokeStyle = o.sooty ? '#3a3540' : '#d9a25e'; g.lineWidth = 3.6; g.stroke();
      g.fillStyle = o.sooty ? '#3a3540' : '#d9a25e'; g.strokeStyle = o.sooty ? '#0f0d12' : '#6b4220'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(ex + sin(d) * 9, ey + cos(d) * 9, 8.5, 11.5, -d, 0, TAU); g.fill(); g.stroke();
      put(s, k.arm);
    });
  });
  g.restore();
};
/** the dragon's fire from x, y: `a0` to `a1` is the part of its length that is alight (0 at the mouth) */
const blaze = (g: G, x: number, y: number, len: number, t: number, a0: number, a1: number): void => {
  if (a1 <= a0) return;
  for (let p = 0; p < 4; p++) { const grow = [1, 1, 0.66, 0.34][p], reach = [1, 1, 0.86, 0.62][p]; g.fillStyle = ['#c9380f', '#ff8a1f', '#ffd23f', '#fff6c8'][p]; g.beginPath();
    for (let i = 0; i <= 9; i++) { const u = mix(a0, a1, i / 9) * reach, rr = (12 + 78 * u ** 0.8) * grow * (0.9 + 0.1 * sin(t / 33 + i * 1.9 + p)) + (p ? 0 : 3.5), px = x + len * u, py = y + 14 * u + sin(t / 45 + u * 7) * 9 * u; g.moveTo(px + rr, py); g.arc(px, py, rr, 0, TAU); }
    g.fill(); }
};
const DG = { DX: 170, PX: 370, QX: 525, QIN: 2000, DIN: 2400, POINT: 2500, IN1: 3000, HIC: 4000, TAP2: 4650, IN2: 5200, FIRE: 6000, OUT: 7100, WHIS: 7900, EXIT: 9400, MS: 12300 } as const;
const D_SET = (DG.QIN * (DG.PX - 50 + 110)) / (DG.QX + 110), D_LIFT = DG.EXIT + 420;
interface Drg { flip: boolean; fx: Fx[]; prev: number; qph: number; qpx: number; sn: number; clean: number; qh: number; dx: number; qx: number }
const dragonAct = act<Drg>({
  id: 'fy-dragon', kind: 'xmas', modes: ['page'], ms: DG.MS, phone: false,
  start: (s) => { warm(s, DRAGON_ALL); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, qph: 0, qpx: NaN, sn: -1e9, clean: 1e9, qh: -1e9, dx: NaN, qx: NaN }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s); ground(s, st.flip); const was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { DX, PX, QX, QIN, DIN, POINT, IN1, HIC, TAP2, IN2, FIRE, OUT, WHIS, EXIT } = DG; st.prev = t;
    const fire = hold(t, FIRE, FIRE + 120, OUT - 250, OUT), sooty = t >= FIRE + 300 && t < st.clean + 220, cl2 = t - st.clean, sn = t - st.sn, qh = t - st.qh;
    /* ---- the quokka ---- */
    const qout = seg(t, EXIT, EXIT + 2700), qx = mix(-110, QX, seg(t, 0, QIN)) - (QX + 130) * pace(qout), qface = cos(PI * io(seg(t, QIN, QIN + 260)));
    if (isNaN(st.qpx)) st.qpx = qx; const qv = abs(qx - st.qpx) / dt; st.qph += abs(qx - st.qpx) / 11; st.qpx = qx; st.qx = qx;
    const carry = t < D_SET ? 1 : t >= D_LIFT ? io(seg(t, D_LIFT, D_LIFT + 220)) : 0, point = hold(t, POINT, POINT + 200, IN1 - 100, IN1 + 200) + hold(t, TAP2, TAP2 + 150, TAP2 + 500, TAP2 + 700), stun = hold(t, FIRE + 100, FIRE + 250, EXIT - 100, EXIT + 150);
    const Q: QkO = { sooty, ph: st.qph, step: cl(qv / 80) };
    Q.arm = -1.25 * carry + point * (-0.95 + 0.22 * sin(t / 70)) - 1.0 * stun + (cl2 > 0 && cl2 < 500 ? sin(cl2 / 30) * 0.4 : 0); Q.arm2 = -0.3 - 0.95 * carry;
    Q.droop = io(seg(t, OUT + 300, OUT + 1100)) * (t < st.clean ? 1 : 1 - seg(cl2, 100, 400));
    Q.flame = t >= FIRE + 300 && t < st.clean ? 1 + 0.1 * sin(t / 90) : 0;
    Q.head = -0.12 * point + 0.1 * hold(t, HIC + 200, HIC + 400, TAP2, TAP2 + 100) + (cl2 > 0 && cl2 < 520 ? sin(cl2 / 28) * 0.3 : 0) - 0.2 * hump(seg(qh, 0, 380));
    Q.lean = (cl2 > 0 && cl2 < 520 ? sin(cl2 / 28 + 1) * 0.14 : 0) - 0.08 * stun * (1 - seg(t, OUT, OUT + 400));
    Q.look = t < QIN ? [0.7, 0.2] : t < FIRE ? [0.9, t > HIC + 150 && t < HIC + 900 ? -0.6 : 0.2] : t < WHIS + 700 ? [0.2, 0] : [1, -0.1];
    Q.open = t >= FIRE && t < OUT ? 1.2 : sooty ? ((t > OUT + 500 && t < OUT + 640) || (t > OUT + 1150 && t < OUT + 1290) || (t > WHIS + 900 && t < WHIS + 1040) ? 0 : 1.15) : undefined;
    Q.hatR = ring(t, QIN, 0.02, 0.005) * 0.2 + ring(qh, 380, 0.03, 0.006) * 0.3 - 0.3 * hump(seg(qh, 0, 380)); Q.sy = 1 + sin(t / 390) * 0.008 + ring(qh, 380, 0.03, 0.01) * 0.06 + (cl2 > 0 ? ring(cl2, 520, 0.03, 0.008) * 0.05 : 0);
    const qy = -28 * hump(seg(qh, 0, 380));
    /* ---- the dragon ---- */
    const din = seg(t, 1300, DIN), dout = seg(t, EXIT + 300, EXIT + 1700), dface = cos(PI * io(seg(t, EXIT + 80, EXIT + 330))), dx = mix(-130, DX, io(din)) - (DX + 150) * pace(dout) - 16 * fire;
    const trot = (din > 0 && din < 1 ? abs(sin(din * PI * 4)) : 0) + (dout > 0 && dout < 1 ? abs(sin(dout * PI * 5)) : 0), in1 = hold(t, IN1, IN1 + 800, HIC - 20, HIC + 70), in2 = hold(t, IN2, IN2 + 650, FIRE - 20, FIRE + 90), hic = hump(seg(t, HIC, HIC + 260)), oops = hold(t, OUT + 150, OUT + 350, WHIS - 100, WHIS + 150), whis = hold(t, WHIS, WHIS + 300, EXIT - 100, EXIT + 100), shy = hold(t, HIC + 350, HIC + 600, IN2 - 150, IN2 + 50), ach = hold(sn, 0, 140, 150, 230), choo = hold(sn, 160, 230, 420, 700);
    const D: DrO = {};
    D.puff = in1 + 1.3 * in2 - 0.2 * hic + 0.06 * sin(t / 450); D.sy = 1 + 0.05 * in1 + 0.09 * in2 - 0.07 * hic + ring(t, DIN, 0.03, 0.009) * 0.05 + 0.04 * ach - 0.05 * choo + (in1 + in2 > 0.95 ? sin(t / 21) * 0.006 : 0);
    D.lean = -0.2 * in1 - 0.3 * in2 + 0.14 * hic - 0.1 * fire + 0.07 * sin(t / 260) * whis - 0.15 * ach + 0.2 * choo + (fire > 0.5 ? sin(t / 24) * 0.012 : 0);
    D.head = -0.3 * in1 - 0.4 * in2 + 0.2 * hic + 0.12 * fire + 0.16 * hump(seg(t, POINT + 250, POINT + 600)) - 0.55 * whis + 0.12 * shy - 0.35 * ach + 0.3 * choo;
    D.jaw = max(0.55 * hold(t, IN1, IN1 + 200, IN1 + 650, IN1 + 780) + 0.6 * hold(t, IN2, IN2 + 150, IN2 + 520, IN2 + 640), 0.4 * hump(seg(t, HIC, HIC + 200)), 0.75 * fire, 0.25 * oops, 0.5 * choo, 0.04);
    D.wing = sin(t / 260) * 0.08 - 0.6 * (in1 + in2) + 0.5 * fire + trot * sin(t / 40) * 0.5 + 0.3 * hic - 0.5 * choo; D.tail = sin(t / 300) * 0.1 + 0.3 * (in1 + in2) - 0.3 * fire + whis * sin(t / 170) * 0.3 + 0.3 * choo;
    D.crown = ring(t, DIN, 0.02, 0.005) * 0.25 - 0.5 * fire - 0.3 * oops - 0.25 * whis + ring(t, HIC, 0.03, 0.006) * 0.3 + 0.4 * choo;
    D.open = in1 + in2 > 0.6 || fire > 0.3 || choo > 0.3 ? 0 : hic > 0.1 || oops > 0.4 ? 1.3 : undefined;
    D.look = whis > 0.4 ? [-0.9, -0.8] : oops > 0.3 ? [1, 0.1] : shy > 0.4 ? [0.9, 0.5] : t > HIC && t < HIC + 600 ? [0.8, -0.6] : [0.8, 0.1];
    D.pucker = whis > 0.6; D.happy = dout > 0 && dout < 1 ? false : t > POINT && t < IN1 - 100;
    const dy = -16 * trot - 12 * hic - 22 * hump(seg(sn, 150, 520)), [mx, my] = dragonMouth(D), mwx = dx + mx * dface, mwy = dy + my; st.dx = dx;
    /* ---- the pudding: carried, on the floor, alight ---- */
    const lit = t >= FIRE + 300, px = t < D_SET ? qx + 50 : t >= D_LIFT ? qx - 50 : PX, py = t < D_SET ? -36 : t >= D_LIFT ? -36 * io(seg(t, D_LIFT, D_LIFT + 220)) : -36 * (1 - outE(seg(t, D_SET, D_SET + 200)));
    const pud = (): void => at(g, px, py, 0, () => {
      put(s, PUD, 0, 0, 0, 1 + ring(t, D_SET + 200, 0.04, 0.012) * 0.06, 1 - ring(t, D_SET + 200, 0.04, 0.012) * 0.08);
      if (lit) for (let p = 0; p < 2; p++) { g.fillStyle = p ? 'rgba(200,232,255,.85)' : 'rgba(64,132,255,.78)'; g.beginPath(); for (let i = 0; i < 7; i++) { const a = PI * (1.12 + i * 0.127), bx = cos(a) * 37, by = -12 + sin(a) * 50, h = (17 + 6 * sin(t / 70 + i * 1.7)) * (p ? 0.5 : 1), w = p ? 4 : 8, sw = sin(t / 90 + i) * 3; g.moveTo(bx - w, by); g.quadraticCurveTo(bx - w * 0.8, by - h * 0.6, bx + sw, by - h); g.quadraticCurveTo(bx + w * 0.8, by - h * 0.6, bx + w, by); g.closePath(); } g.fill(); }
    });
    shade(g, px, 44, -py); shade(g, qx, 34, -qy); shade(g, dx, 46, -dy);
    at(g, qx, qy, 0, () => quokka(s, t, Q), qface, 1);
    if (t >= D_SET && t < D_LIFT) pud();
    at(g, dx, dy, 0, () => dragon(s, t, D), dface, 1);
    if (t < D_SET || t >= D_LIFT) pud();
    /* ---- breath, hiccup, fire, whistling ---- */
    if (t > HIC && t < HIC + 1500) { const u = seg(t, HIC + 60, HIC + 1500), cx = mwx + 22 + 34 * u + sin(u * 6) * 6, cy = mwy - 8 - 64 * u, z = 7 + 7 * u; g.globalAlpha = (1 - u) * 0.85; g.fillStyle = '#8f8a98'; g.beginPath(); g.arc(cx, cy, z, 0, TAU); g.arc(cx + z * 0.9, cy + z * 0.25, z * 0.7, 0, TAU); g.arc(cx - z * 0.8, cy + z * 0.3, z * 0.62, 0, TAU); g.fill(); g.globalAlpha = 1; }
    if (t >= FIRE && t < OUT) blaze(g, mwx, mwy + 4, 560, t, inE(seg(t, OUT - 330, OUT)), outE(seg(t, FIRE, FIRE + 200)));
    if (whis > 0.5) for (let j = 0; j < 3; j++) { const u = ((t - WHIS) / 1500 + j / 3) % 1; g.globalAlpha = sin(u * PI) * whis; at(g, mwx + 16 + sin(u * 5 + j * 2) * 12 - u * 22, mwy - 18 - u * 84, sin(u * 4 + j) * 0.2, () => note(g, 0, 0, 1 + 0.15 * j, ['#e63946', '#2f8dff', '#1fae6a'][j], j === 1), st.flip ? -1 : 1, 1); } g.globalAlpha = 1;
    if ((in1 > 0.1 && t < HIC - 150) || (in2 > 0.1 && t < FIRE - 120)) { if (floor(t / 80) !== floor(was / 80)) fx(F, PUFF, mwx + rnd(70, 110), mwy + rnd(-34, 30), 1, 260, ['#ffffff', '#dfeaf4'], { dir: PI, fan: 0.25, life: 0.32, r: 5, cap: 40 }); }
    if (on(D_SET + 200)) fx(F, PUFF, PX, -4, 4, 70, DUST, { life: 0.5, r: 7 });
    if (t > OUT - 300 && t < OUT + 250 && floor(t / 55) !== floor(was / 55)) fx(F, PUFF, rnd(PX - 40, QX + 60), rnd(-130, -20), 2, 60, SOOT, { life: 1, r: 17, cap: 120 });
    if (sooty && t > OUT + 200 && floor(t / 420) !== floor(was / 420)) fx(F, PUFF, qx + rnd(-8, 8), qy - 190, 1, 26, ['#8f8a98', '#b9b3c4'], { life: 0.9, r: 5, cap: 60 });
    if (on(st.clean + 10)) fx(F, PUFF, qx, -80, 16, 230, SOOT, { life: 0.9, r: 14 });
    if (on(st.clean + 180)) fx(F, PUFF, qx, -60, 10, 160, SOOT, { life: 0.8, r: 12 });
    if (on(st.sn + 170)) { fx(F, SPARK, mwx, mwy - 16, 16, 460, GOLD, { dir: dface >= 0 ? 0 : PI, fan: 0.5, life: 0.6, r: 7 }); fx(F, STAR, mwx, mwy - 16, 5, 380, ['#ff8a1f', '#ffd23f'], { dir: dface >= 0 ? -0.2 : PI + 0.2, fan: 0.4, life: 0.5, r: 6 }); }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    if (isNaN(st.dx)) return false; const [X, Y] = toFloor(s, x, y, st.flip);
    if (near(X, Y, st.dx + 10, -85, 95)) { if (t - st.sn > 800 && !(t >= DG.IN2 - 300 && t < DG.OUT)) st.sn = t; s.sound('pop'); return true; }
    if (near(X, Y, st.qx, -85, 90)) {
      if (t >= DG.FIRE + 300 && t < st.clean && t >= DG.OUT) { st.clean = t; s.sound('found'); return true; }
      if (t - st.qh > 500 && !(t >= DG.FIRE && t < DG.OUT)) st.qh = t; s.sound('pop'); return true;
    }
    return false;
  },
});

/* ================================================================== *
 * 4. The snowman builder
 *    A little excavator builds a snowman from a heap of snow, ever so carefully: a scoop for the body and two pats, a scoop for the middle and one pat,
 *    a scoop for the head... and one pat far too hard. Flat. It looks at the mess. Then it scoops the lot up, tips it over itself, and is the snowman:
 *    two coal eyes and a carrot on its cab, its bucket arm waving.
 *    Touch it: the bucket waves, and once it is a snowman the carrot falls off (and hops back on).
 * ================================================================== */
const XO = '#141821', ICE = '#5f82ad';
const X_TRACK = part('xtrack', -76, -40, 152, 44, `<rect x="-72" y="-36" width="144" height="36" rx="18" fill="#2a2d36" stroke="#0e1016" stroke-width="3"/><g fill="#6b7386" stroke="#0e1016" stroke-width="2"><circle cx="-52" cy="-18" r="10"/><circle cx="-18" cy="-18" r="8"/><circle cx="18" cy="-18" r="8"/><circle cx="52" cy="-18" r="10"/></g>`);
const X_BODY = part('xbody', -68, -146, 130, 106, `<rect x="-54" y="-58" width="108" height="14" rx="5" fill="#3a4152" stroke="${XO}" stroke-width="3"/><rect x="-52" y="-114" width="9" height="20" rx="3" fill="#6b7386" stroke="${XO}" stroke-width="2.400"/><path d="M-62 -56 L-62 -88 C-62 -96 -56 -100 -48 -100 L-10 -100 L-10 -56Z" fill="#ff9f1a" stroke="${XO}" stroke-width="3" stroke-linejoin="round"/><path d="M-54 -78 H-22 M-54 -68 H-22" stroke="#c96f00" stroke-width="3.500" stroke-linecap="round"/><path d="M-14 -56 L-14 -130 C-14 -138 -8 -142 0 -142 L34 -142 C42 -142 46 -138 48 -130 L56 -56Z" fill="#ffc21a" stroke="${XO}" stroke-width="3" stroke-linejoin="round"/><path d="M-4 -132 L36 -132 C40 -132 41 -130 42 -126 L47 -88 L-4 -88Z" fill="#eaf6ff" stroke="${XO}" stroke-width="2.600" stroke-linejoin="round"/>`);
const X_BUCKET = part('xbucket', -10, -10, 84, 54, `<path d="M-3 0 L6 34 L46 34 L60 0Z" fill="#4a5163" stroke="${XO}" stroke-width="3" stroke-linejoin="round"/><path d="M5 9 H51" stroke="#7a8296" stroke-width="4" stroke-linecap="round"/><path d="M60 0 l9 -3 M57 8 l9 -1" stroke="#c5ccd8" stroke-width="4.500" stroke-linecap="round"/>`);
const DIG_ALL: readonly Part[] = [X_TRACK, X_BODY, X_BUCKET];
const XPX = 40, XPY = -80, XL1 = 118, XL2 = 104;
/** the boom's and the stick's angles that put the bucket's pin at x, y (in the digger's own units) */
const ik = (x: number, y: number, sgn = -1): [number, number] => { const dx = x - XPX, dy = y - XPY, d0 = Math.hypot(dx, dy) || 1, d = cl(d0, abs(XL1 - XL2) + 2, XL1 + XL2 - 2), a = Math.atan2(dy, dx), b = Math.acos(cl((XL1 * XL1 + d * d - XL2 * XL2) / (2 * XL1 * d), -1, 1)), th1 = a + sgn * b, ex = XL1 * cos(th1), ey = XL1 * sin(th1); return [th1, Math.atan2((dy * d) / d0 - ey, (dx * d) / d0 - ex)]; };
const SNX = 228, HPX = 134;
/** the arm's poses in time: when, the angles, the bucket's tilt, and whether it comes down hard */
const XK: readonly (readonly [number, number, number, number, number])[] = ((): [number, number, number, number, number][] => {
  const k = (t: number, x: number, y: number, r: number, hard = 0, sgn = -1): [number, number, number, number, number] => { const [a, b] = ik(x, y, sgn); return [t, a, b, r, hard]; };
  const dig = (t: number): [number, number, number, number, number][] => [k(t, 100, -46, 0.75), k(t + 150, 98, -62, 0.05)];
  return [k(0, 92, -96, 0), k(1200, 92, -96, 0), ...dig(1500), k(2050, 205, -100, 0), k(2250, 205, -100, 1.5), k(2400, 198, -120, 0), k(2500, 198, -98, 0), k(2620, 198, -120, 0), k(2740, 198, -98, 0), k(2860, 198, -122, 0),
    ...dig(3150), k(3650, 205, -150, 0), k(3850, 205, -150, 1.5), k(4000, 198, -166, 0), k(4130, 198, -146, 0), k(4260, 198, -168, 0),
    ...dig(4500), k(5000, 203, -190, 0), k(5200, 203, -190, 1.5), k(5450, 150, -172, 0), k(5850, 186, -214, 0), k(6000, 186, -216, 0), k(6110, 198, -50, 0, 1), k(6700, 198, -50, 0), k(7100, 160, -128, 0), k(7600, 160, -128, 0),
    k(7850, 236, -46, 0.85), k(8250, 150, -64, -0.1), k(8850, -4, -200, -0.15, 0, 1), k(9000, -4, -202, -0.15, 0, 1), k(9250, -4, -200, -2.3, 0, 1), k(9600, -4, -200, -2.3, 0, 1), k(9950, 120, -176, -0.5)];
})();
const XT = { X: 190, IN: 1200, B1: 2200, B2: 3800, B3: 5150, SPLAT: 6110, IDEA: 7500, SWEEP: 7850, DUMP: 9120, COAT: 9450, EXIT: 11300, MS: 13500 } as const;
const snowball = (g: G, x: number, y: number, rx: number, ry: number): void => { g.fillStyle = '#fff'; g.strokeStyle = ICE; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = '#d5e6f7'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.ellipse(x, y, rx * 0.72, ry * 0.72, 0, 0.25, 1.3); g.stroke(); };
const coal = (g: G, x: number, y: number, r: number): void => { if (r <= 0.2) return; g.fillStyle = '#1c1a20'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, TAU); g.fill(); };
const carrot = (g: G, x: number, y: number, r: number, z: number): void => { if (z <= 0.02) return; g.save(); g.translate(x, y); g.rotate(r); g.scale(z, z); g.fillStyle = '#f58a1f'; g.strokeStyle = '#a8500a'; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -7); g.lineTo(40, 2); g.lineTo(0, 8); g.closePath(); g.fill(); g.stroke(); g.restore(); };
interface Dig { flip: boolean; fx: Fx[]; prev: number; px: number; roll: number; tw: number; tc: number; dx: number }
const digAct = act<Dig>({
  id: 'fy-digger', kind: 'xmas', modes: ['page'], ms: XT.MS, phone: false,
  start: (s) => { warm(s, DIG_ALL); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, px: NaN, roll: 0, tw: -1e9, tc: -1e9, dx: NaN }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s); ground(s, st.flip); const was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { X, IN, B1, B2, B3, SPLAT, IDEA, SWEEP, DUMP, COAT, EXIT } = XT; st.prev = t;
    const out = seg(t, EXIT, EXIT + 2000), x = mix(-190, X, io(seg(t, 0, IN))) - (X + 220) * pace(out), tw = t - st.tw, snowy = t >= COAT;
    if (isNaN(st.px)) st.px = x; st.roll += x - st.px; const moving = abs(x - st.px) / dt > 20; st.px = x; st.dx = x;
    /* ---- the arm ---- */
    let i = 0; while (i < XK.length - 2 && t >= XK[i + 1][0]) i++;
    const A = XK[i], B = XK[min(i + 1, XK.length - 1)], u0 = seg(t, A[0], B[0]), u = B[4] ? inE(u0) : io(u0), wave = snowy ? 1 : 0, wv = hold(tw, 0, 120, 700, 1000);
    const th1 = mix(A[1], B[1], u) + (t > 5850 && t < 6000 ? sin(t / 17) * 0.012 : 0) + ring(t, SPLAT, 0.05, 0.008) * 0.03 + wave * sin(t / 210) * 0.1 * seg(t, 9950, 10200) - 0.12 * wv * (snowy ? 0 : 1);
    const th2 = mix(A[2], B[2], u) + wave * sin(t / 105) * 0.3 * seg(t, 9950, 10200) + wv * sin(tw / 55) * 0.3, br = mix(A[3], B[3], u) + wv * sin(tw / 40) * 0.5 + wave * sin(t / 105 + 1) * 0.25 * seg(t, 9950, 10200);
    const ex = XPX + XL1 * cos(th1), ey = XPY + XL1 * sin(th1), bx = ex + XL2 * cos(th2), by = ey + XL2 * sin(th2);
    /* ---- the snow: the heap, the three balls, and what is left of them ---- */
    const heap = cl(over(seg(t, 60, 460)), 0, 1.3) * (1 - 0.28 * io(seg(t, 1500, 1680)) - 0.3 * io(seg(t, 3150, 3330)) - 0.42 * io(seg(t, 4500, 4680)));
    const n = t >= B3 ? 3 : t >= B2 ? 2 : t >= B1 ? 1 : 0, full = [0, 72, 118, 150][n], level = abs(br) < 0.3 && abs(bx + 29 - SNX) < 46;
    const H = t >= SPLAT ? 15 : level ? min(full, -(by + 34)) : full, f = full ? max(0.09, H / full) : 1, gone = io(seg(t, SWEEP + 60, SWEEP + 400)), load = hold(t, 1560, 1650, B1 - 60, B1) + hold(t, 3210, 3300, B2 - 60, B2) + hold(t, 4560, 4650, B3 - 60, B3), big = hold(t, SWEEP + 100, SWEEP + 400, DUMP - 40, DUMP + 120);
    const wxs = X + SNX;
    if (heap > 0.02) { shade(g, X + HPX, 46 * heap); g.fillStyle = '#fff'; g.strokeStyle = ICE; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(X + HPX - 48 * heap, 0); g.bezierCurveTo(X + HPX - 40 * heap, -40 * heap, X + HPX + 20 * heap, -52 * heap, X + HPX + 46 * heap, 0); g.closePath(); g.fill(); g.stroke(); }
    if (n > 0 && gone < 1) {
      shade(g, wxs, 40 + 30 * (1 - f));
      const R = [36, 27, 19], CY = [-36, -92, -132], T0 = [B1, B2, B3], wide = 1 + (1 - f) * 0.85, z = 1 - gone;
      for (let j = 0; j < n; j++) { const fall = seg(t, T0[j], T0[j] + 170), sq = ring(t, T0[j] + 170, 0.045, 0.012) * 0.12, cx = mix(wxs - 16, wxs, fall) - gone * 40, cy = (mix(CY[j] - 44, CY[j], fall * fall)) * f;
        snowball(g, cx, cy * z - 3 * gone, R[j] * wide * (1 + sq) * mix(0.7, 1, fall) * z, max(3, R[j] * f * (1 + (1 - f) * 0.7) * (1 - sq) * mix(0.7, 1, fall)) * z); }
      if (t >= SPLAT) for (let j = 0; j < 6; j++) { const a = seg(t, SPLAT, SPLAT + 300 + j * 30), lx = wxs + (j - 2.5) * 34 * outE(a) + (j % 2 ? 9 : -6); snowball(g, lx - gone * (lx - wxs + 40), -6 - 30 * hump(a) * (1 + (j % 3) * 0.3), (7 + (j % 3) * 2) * z, (6 + (j % 3) * 1.6) * z); }
    }
    /* ---- the digger ---- */
    const coat = cl(over(seg(t, DUMP + 130, COAT + 120)), 0, 1.25), idea = hold(t, IDEA, IDEA + 120, SWEEP - 80, SWEEP + 60), shockd = hold(t, SPLAT, SPLAT + 60, 6900, 7150), care = (t > 1500 && t < 5450 ? 1 : 0), proud = hold(t, 5200, 5350, 5900, 6000);
    const lean = ring(t, SPLAT, 0.035, 0.007) * 0.07 + ring(t, IN, 0.025, 0.006) * 0.04 + 0.03 * (ring(t, 2500, 0.05, 0.012) + ring(t, 2740, 0.05, 0.012) + ring(t, 4130, 0.05, 0.012)) + 0.05 * hump(seg(t, 5850, 6110)) * -1 + ring(tw, 0, 0.04, 0.008) * 0.05 + (snowy ? sin(t / 210) * 0.03 : 0);
    const hop = 14 * hump(seg(tw, 0, 300)) + 8 * hump(seg(t, IDEA, IDEA + 240)) + (snowy && out <= 0 ? 4 * abs(sin(t / 210)) : 0) + (moving ? abs(sin(st.roll / 9)) * 1.6 : 0);
    shade(g, x, 84, hop, 0.2);
    at(g, x, -hop, 0, () => {
      put(s, X_TRACK); g.strokeStyle = '#555b69'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); const off = ((st.roll % 16) + 16) % 16; for (let q = -64 + off; q <= 60; q += 16) { g.moveTo(q, -36); g.lineTo(q + 4, -36); g.moveTo(-q, 0); g.lineTo(-q - 4, 0); } g.stroke();
      at(g, 0, -50, lean, () => at(g, 0, 50, 0, () => {
        put(s, X_BODY);
        if (coat < 0.6) { const look: readonly [number, number] = t < IN ? [0.8, 0] : shockd > 0.3 ? [0.9, 0.6] : t >= SPLAT && t < IDEA ? [0.9, 0.9] : [cl((bx - 20) / 150, -1, 1), cl((by + 110) / 90, -1, 1)], op = shockd > 0.4 || idea > 0.4 ? 1.25 : t >= SPLAT && t < IDEA ? ((t > 7080 && t < 7210) || (t > 7330 && t < 7460) ? 0 : 1) : undefined;
          eye(g, 11, -110, 10, op ?? blink(t, 6), look[0], look[1], proud > 0.5, XO); eye(g, 32, -110, 10, op ?? blink(t, 6), look[0], look[1], proud > 0.5, XO);
          g.strokeStyle = XO; g.lineWidth = 3.2; g.lineCap = 'round'; g.beginPath(); if (shockd > 0.3) { g.fillStyle = '#7a1f2b'; g.ellipse(22, -70, 6, 7, 0, 0, TAU); g.fill(); } else if (t >= SPLAT + 800 && t < IDEA) g.arc(22, -62, 9, PI * 1.2, PI * 1.8); else g.arc(22, -76, 9, PI * 0.15, PI * 0.85); g.stroke();
          if (care && proud < 0.3 && shockd <= 0) { g.fillStyle = '#ff7a9a'; g.strokeStyle = '#a8324f'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(29, -66, 4.5, 5.5, 0.3, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = XO; g.lineWidth = 3.6; g.beginPath(); g.moveTo(3, -125); g.lineTo(18, -122); g.moveTo(40, -124); g.lineTo(26, -122); g.stroke(); }
        }
        if (coat > 0.02) { g.fillStyle = '#fff'; g.strokeStyle = ICE; g.lineWidth = 3; g.beginPath(); g.ellipse(-4, -64, 68 * coat, 48 * coat, 0, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = '#d5e6f7'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.ellipse(-4, -64, 52 * coat, 35 * coat, 0, 0.3, 1.3); g.stroke(); }
        /* the arm: boom, stick, and the bucket with whatever is in it */
        const limb = (x0: number, y0: number, x1: number, y1: number, w: number, c: string): void => { g.lineCap = 'round'; g.strokeStyle = XO; g.lineWidth = w + 6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
        limb(XPX + 4, XPY + 14, mix(XPX, ex, 0.55), mix(XPY, ey, 0.55), 4, '#c5ccd8'); limb(XPX, XPY, ex, ey, 13, '#ffb41f'); limb(ex, ey, bx, by, 10, '#ffc94d');
        g.fillStyle = '#6b7386'; g.strokeStyle = XO; g.lineWidth = 2.4; g.beginPath(); g.arc(ex, ey, 6.5, 0, TAU); g.moveTo(XPX + 7, XPY); g.arc(XPX, XPY, 7, 0, TAU); g.fill(); g.stroke();
        at(g, bx, by, br, () => { const l = max(load, big * 1.5); if (l > 0.03) snowball(g, 28, 4 - 4 * big, 25 * min(1, l) + 7 * big, 17 * min(1, l) + 12 * big); put(s, X_BUCKET); });
        if (coat > 0.02) {
          g.fillStyle = '#fff'; g.strokeStyle = ICE; g.lineWidth = 3; g.beginPath(); g.arc(18, -122, 44 * coat, 0, TAU); g.fill(); g.stroke();
          const pe = cl(over(seg(t, COAT, COAT + 220)), 0, 1.3), pc = cl(over(seg(t, COAT + 260, COAT + 480)), 0, 1.3), tc = t - st.tc, fell = tc >= 0 && tc < 2300;
          coal(g, 6, -130, 6 * pe); coal(g, 32, -131, 6 * pe); for (let q = 0; q < 4; q++) coal(g, 4 + q * 10, -100 + [0, 4, 4, 0][q], 3 * pe); coal(g, -10, -78, 5 * pe); coal(g, -8, -56, 5 * pe);
          if (!fell) carrot(g, 20, -116, 0.1 + ring(t, COAT + 480, 0.03, 0.006) * 0.3, pc);
          else { const d = seg(tc, 0, 520), back = seg(tc, 1700, 2150), cx = mix(mix(20, 74, d), 20, io(back)), cy = mix(mix(-116, -8 - hop * -1, d * d) - 24 * abs(sin(seg(tc, 520, 900) * PI)) * (1 - seg(tc, 520, 900)), -116, io(back)) - 60 * hump(back); carrot(g, cx, cy, mix(0.1 + d * 2.6, 0.1 + TAU, back), 1); }
        }
      }));
    });
    /* ---- puffs ---- */
    for (const T of [B1, B2, B3]) if (on(T + 170)) fx(F, PUFF, wxs, -8 - (T === B1 ? 0 : T === B2 ? 60 : 110), 4, 80, SNOW, { life: 0.5, r: 8 });
    if (on(SPLAT)) { fx(F, PUFF, wxs, -10, 18, 330, SNOW, { dir: -PI / 2, fan: 1.6, life: 0.8, r: 14 }); fx(F, SPARK, wxs, -14, 8, 300, SNOW, { dir: -PI / 2, fan: 1.4, life: 0.6, r: 6 }); }
    if (on(DUMP + 60)) fx(F, PUFF, x + 10, -150, 20, 240, SNOW, { life: 0.9, r: 15 });
    if (on(COAT) || on(COAT + 260)) fx(F, SPARK, x + 20, -124, 6, 220, GOLD, { life: 0.5, r: 6 });
    if (on(st.tc + 10)) fx(F, PUFF, x + (st.flip ? 30 : 30), -118, 3, 60, SNOW, { life: 0.4, r: 6 });
    if (idea > 0.05) { const z = cl(over(seg(t, IDEA, IDEA + 220)), 0, 2) * (1 - seg(t, SWEEP - 120, SWEEP + 40)); g.fillStyle = '#ffb300'; twinkle(g, x + 22, -178, 28 * z); g.fillStyle = '#fff6c8'; twinkle(g, x + 22, -178, 15 * z); }
    if (moving && floor(t / 170) !== floor(was / 170)) fx(F, PUFF, x - 48, -118 - hop, 1, 50, ['#b9b3c4', '#d9d4e0'], { dir: -PI / 2, fan: 0.4, life: 0.6, r: 6, cap: 40 });
    if (snowy && moving && floor(t / 120) !== floor(was / 120)) fx(F, PUFF, x + rnd(-50, 60), -rnd(10, 60), 1, 40, SNOW, { dir: 0, fan: 0.5, life: 0.6, r: 7, cap: 60 });
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    if (isNaN(st.dx)) return false; const [X, Y] = toFloor(s, x, y, st.flip);
    if (near(X, Y, st.dx + 10, -85, 115)) { if (t - st.tw > 900 && !(t > 5700 && t < 6800) && !(t > XT.SWEEP - 100 && t < XT.COAT)) st.tw = t; if (t >= XT.COAT + 500 && t - st.tc > 2300) { st.tc = t; s.sound('pop'); } else s.sound('jingle'); return true; }
    return false;
  },
});

/* ================================================================== *
 * 5. Carols
 *    Three small feathered dinosaurs in scarves stand in a row with their song books, and a pterodactyl conducts them from a perch.
 *    They open their mouths for a sweet carol... and the smallest lets out an enormous roar: the conductor is blown off its perch and the others' scarves stand straight out.
 *    Silence; one feather comes down. The small one hides behind its book. The conductor climbs back, and they try again, very, very quietly.
 *    Touch a singer: it roars, and the others jump. Touch the conductor: it hops.
 * ================================================================== */
const RO2 = '#2a1a12', PT = '#7d8fb3', PTO = '#1f2a44';
const rapSkin = (id: string, c: string, b: string, f: string): { body: Part; head: Part; jaw: Part } => ({
  body: part(`rpb${id}`, -100, -108, 144, 112, `<path d="M-20 -50 C-50 -58 -74 -74 -94 -102 C-70 -62 -48 -38 -22 -30Z" fill="${c}" stroke="${RO2}" stroke-width="3" stroke-linejoin="round"/><path d="M-94 -102 L-76 -92 L-84 -84 L-66 -80 L-72 -70Z" fill="${f}" stroke="${RO2}" stroke-width="2.400" stroke-linejoin="round"/><path d="M-8 -30 L-12 -12 L-4 -3 L10 -3 M8 -28 L10 -12 L16 -3 L30 -3" fill="none" stroke="${RO2}" stroke-width="8.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M-8 -30 L-12 -12 L-4 -3 L10 -3 M8 -28 L10 -12 L16 -3 L30 -3" fill="none" stroke="#f0b44a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M-30 -44 C-30 -70 10 -78 26 -62 C36 -50 30 -30 12 -26 C-6 -22 -28 -26 -30 -44Z" fill="${c}" stroke="${RO2}" stroke-width="3"/><path d="M-6 -27 C8 -26 26 -34 29 -50 C20 -40 6 -32 -6 -27Z" fill="${b}"/><path d="M10 -54 C22 -52 32 -44 32 -34 L25 -40 L26 -30 L19 -38 L18 -28 C12 -36 9 -46 10 -54Z" fill="${f}" stroke="${RO2}" stroke-width="2.400" stroke-linejoin="round"/>`),
  head: part(`rph${id}`, -20, -66, 86, 80, `<path d="M4 -38 L-14 -54 L0 -45 L-6 -62 L10 -46Z" fill="${f}" stroke="${RO2}" stroke-width="2.400" stroke-linejoin="round"/><path d="M-8 8 C-10 -10 -4 -30 6 -38 C14 -46 30 -46 40 -40 C52 -36 60 -30 58 -22 C56 -16 44 -16 30 -16 C22 -14 16 -6 12 8Z" fill="${c}" stroke="${RO2}" stroke-width="3" stroke-linejoin="round"/><circle cx="53" cy="-25" r="1.800" fill="${RO2}"/>`),
  jaw: part(`rpj${id}`, -6, -8, 44, 20, `<path d="M-2 -2 L30 -4 C34 -2 34 3 30 5 C20 9 6 8 -2 4Z" fill="${c}" stroke="${RO2}" stroke-width="3" stroke-linejoin="round"/>`),
});
const RAPS = [rapSkin('a', '#e8643c', '#ffd9a8', '#2f8dff'), rapSkin('b', '#8a5cd6', '#e6d4ff', '#ffd23f'), rapSkin('c', '#f2b21a', '#fff3c4', '#e63946')], SCARF = ['#e63946', '#1f9d57', '#2f8dff'];
const P_BODY = part('ptb', -24, -52, 48, 60, `<path d="M-6 -4 L-8 5 M6 -4 L6 5" stroke="${PTO}" stroke-width="3.400" stroke-linecap="round"/><path d="M-14 -4 C-20 -24 -10 -44 4 -46 C16 -44 20 -22 12 -4Z" fill="${PT}" stroke="${PTO}" stroke-width="3" stroke-linejoin="round"/><path d="M2 -8 C12 -18 12 -34 6 -42 C0 -30 -2 -18 2 -8Z" fill="#dfe6f5"/>`);
const P_HEAD = part('pth', -40, -40, 100, 50, `<path d="M2 -18 L-34 -34 L-6 -6Z" fill="#e63946" stroke="${PTO}" stroke-width="2.600" stroke-linejoin="round"/><path d="M-6 0 C-10 -12 -2 -22 10 -22 L54 -9 L12 -1 C6 1 -2 2 -6 0Z" fill="${PT}" stroke="${PTO}" stroke-width="3" stroke-linejoin="round"/><path d="M22 -13 L54 -9 L22 -5Z" fill="#f0b44a" stroke="${PTO}" stroke-width="2" stroke-linejoin="round"/>`);
const P_WING = part('ptw', -50, -58, 58, 66, `<path d="M0 0 L-10 -40 L-40 -52 C-34 -40 -36 -30 -44 -22 C-32 -22 -26 -14 -28 -4 C-18 -10 -8 -6 0 0Z" fill="#a9b7d6" stroke="${PTO}" stroke-width="2.600" stroke-linejoin="round"/><path d="M0 0 L-10 -40" stroke="${PTO}" stroke-width="2.400"/>`);
const CHOIR_ALL: readonly Part[] = [...RAPS.flatMap((r) => [r.body, r.head, r.jaw]), P_BODY, P_HEAD, P_WING];
interface RpO { lean?: number; head?: number; jaw?: number; big?: number; look?: readonly [number, number]; open?: number; blow?: number; puff?: number; hide?: number; lift?: number }
const raptor = (s: Stage, t: number, k: number, o: RpO): void => {
  const g = s.g, P = RAPS[k], bl = o.blow ?? 0, ab = abs(bl), sg = bl < 0 ? -1 : 1, j = o.jaw ?? 0, hd = o.hide ?? 0;
  at(g, 0, 0, o.lean ?? 0, () => {
    put(s, P.body, 0, 0, 0, 1 + (o.puff ?? 0) * 0.14, 1 + (o.puff ?? 0) * 0.06);
    const ex = mix(8 + sin(t / 300 + k) * 2, 20 + sg * 52, ab), ey = mix(-28, -64 + sin(t / 34 + k) * 4, ab);
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = RO2; g.lineWidth = 12; g.beginPath(); g.moveTo(18, -58); g.quadraticCurveTo(mix(8, 20 + sg * 26, ab), mix(-46, -62, ab), ex, ey); g.stroke(); g.strokeStyle = SCARF[k]; g.lineWidth = 7; g.stroke();
    at(g, 20, -64, o.head ?? 0, () => {
      if (j > 0.05) { const [lx, ly] = rot2(32, 0, j); g.fillStyle = '#8f1d2c'; g.beginPath(); g.moveTo(24, -18); g.lineTo(56, -18); g.lineTo(26 + lx, -18 + ly); g.closePath(); g.fill(); }
      put(s, P.jaw, 26, -18, j); put(s, P.head); const [lx, ly] = o.look ?? [0.7, 0]; eye(g, 30, -32, 7, o.open ?? blink(t, k + 2), lx, ly, false, RO2);
      if (hd > 0.3) { g.fillStyle = 'rgba(255,90,120,.5)'; g.beginPath(); g.arc(20, -22, 6, 0, TAU); g.fill(); }
    }, 1 + (o.big ?? 0) * 0.75);
    g.strokeStyle = RO2; g.lineWidth = 13; g.beginPath(); g.moveTo(11, -60); g.lineTo(27, -55); g.stroke(); g.strokeStyle = SCARF[k]; g.lineWidth = 8; g.stroke();
    at(g, mix(40, 66, hd), mix(-44, -84, hd) - (o.lift ?? 0) * 8, -0.25 + 0.15 * hd, () => { g.fillStyle = '#c62f3c'; g.strokeStyle = RO2; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath(); g.rect(-13, -10, 26, 20); g.fill(); g.stroke(); g.fillStyle = '#fff6dc'; g.fillRect(-10, -12, 20, 3); g.fillStyle = '#ffd23f'; starPath(g, 0, 0, 6); g.fill(); });
  });
};
interface PtO { head?: number; wingA?: number; wingB?: number; open?: number; look?: readonly [number, number] }
const ptero = (s: Stage, t: number, o: PtO): void => {
  const g = s.g; put(s, P_WING, -2, -36, o.wingB ?? -0.4); put(s, P_BODY);
  at(g, 4, -44, o.head ?? 0, () => { put(s, P_HEAD); const [lx, ly] = o.look ?? [0.7, 0.2]; eye(g, 9, -13, 5.2, o.open ?? blink(t, 7), lx, ly, false, PTO); });
  g.fillStyle = '#e63946'; g.strokeStyle = PTO; g.lineWidth = 1.8; g.lineJoin = 'round'; g.beginPath(); g.moveTo(8, -38); g.lineTo(-1, -44); g.lineTo(-1, -32); g.closePath(); g.moveTo(8, -38); g.lineTo(17, -44); g.lineTo(17, -32); g.closePath(); g.fill(); g.stroke();
  at(g, 6, -34, o.wingA ?? 0, () => { g.lineCap = 'round'; g.strokeStyle = PTO; g.lineWidth = 5; g.beginPath(); g.moveTo(-10, -40); g.lineTo(-20, -72); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.stroke(); put(s, P_WING); }, -1, 1);
};
const CH = { X: [128, 276, 404], Z: [1.3, 1.1, 0.82], PX: 560, PH: 108, IN: 1500, SING: 2200, ROAR: 3400, HUSH: 4500, HIDE: 4750, BACK: 6100, AGAIN: 7300, BOW: 9100, EXIT: 9800, MS: 12200 } as const;
interface Chr { flip: boolean; fx: Fx[]; prev: number; tr: number[]; tc: number; ok: boolean }
const choirAct = act<Chr>({
  id: 'fy-raptors', kind: 'xmas', modes: ['page'], ms: CH.MS, phone: false,
  start: (s) => { warm(s, CHOIR_ALL); const seed = reseed(); return { flip: (seed & 1) === 1, fx: [], prev: -1, tr: [-1e9, -1e9, -1e9], tc: -1e9, ok: false }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s); ground(s, st.flip); const was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { X, Z, PX, PH, IN, SING, ROAR, HUSH, HIDE, BACK, AGAIN, BOW, EXIT } = CH; st.prev = t; st.ok = true;
    const roar = hold(t, ROAR, ROAR + 90, HUSH - 150, HUSH), gulp = hold(t, SING + 100, ROAR - 200, ROAR - 40, ROAR + 40), sing1 = hold(t, SING, SING + 200, ROAR - 60, ROAR + 30), sing2 = hold(t, AGAIN, AGAIN + 300, BOW - 200, BOW), hush = hold(t, HUSH, HUSH + 150, AGAIN - 300, AGAIN), hide = hold(t, HIDE, HIDE + 180, AGAIN - 250, AGAIN + 100), bow = hump(seg(t, BOW, BOW + 650)), ready = hold(t, IN, IN + 200, SING - 100, SING + 100);
    const mouthX = X[2] + Z[2] * 70, mouthY = -Z[2] * 86;
    /* ---- the perch and its conductor ---- */
    const up = cl(over(seg(t, 150, 600)), 0, 1.2) * (1 - inE(seg(t, EXIT + 900, EXIT + 1400))), wob = ring(t, ROAR + 60, 0.03, 0.004) * 0.12, tcr = t - st.tc;
    if (up > 0.02) { shade(g, PX, 26); at(g, PX, 0, wob, () => { g.lineCap = 'round'; g.strokeStyle = '#4a2c10'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, -2); g.lineTo(0, -PH * up); g.moveTo(-24, -PH * up); g.lineTo(24, -PH * up); g.moveTo(-16, -2); g.lineTo(16, -2); g.stroke(); g.strokeStyle = '#a9773f'; g.lineWidth = 6.5; g.stroke(); }); }
    const bl = seg(t, ROAR + 60, ROAR + 640), lying = t >= ROAR + 640 && t < BACK, bk = seg(t, BACK, BACK + 560);
    let cx: number = PX, cy = -PH * up - 6, cr = 0;
    if (t >= ROAR + 60 && t < BACK) { cx = PX + 150 * outE(bl); cy = mix(-PH - 6, -14, bl * bl) - 70 * sin(bl * PI); cr = bl < 1 ? -bl * TAU * 1.5 : -1.35; }
    else if (t >= BACK && bk < 1) { cx = mix(PX + 150, PX, io(bk)); cy = mix(-14, -PH - 6, io(bk)) - 60 * sin(bk * PI); cr = -1.35 * (1 - outE(bk)); }
    cy -= 16 * hump(seg(tcr, 0, 320)) * (lying ? 0 : 1);
    const C: PtO = {}; const beat = sin(t / 165);
    C.wingA = lying ? -1.9 : -0.25 * ready + sing1 * beat * 0.55 + sing2 * beat * 0.16 - 1.2 * roar * (bl > 0 ? 1 : 0) + 0.5 * hump(seg(t, IN + 150, IN + 400)) + 0.5 * hump(seg(t, IN + 400, IN + 650)) + bow * 0.6 + ring(tcr, 0, 0.04, 0.006) * 0.5;
    C.wingB = lying ? 1.2 : -0.4 - 0.3 * ready - sing1 * beat * 0.3 - sing2 * beat * 0.1 + 0.9 * roar;
    C.head = lying ? 0.2 : sing1 * sin(t / 330) * 0.1 + 0.3 * bow + (t >= BACK + 560 && t < AGAIN ? 0.12 : 0) + 0.1 * sing2;
    C.open = lying ? 0 : roar > 0.2 ? 1.4 : undefined; C.look = t >= BACK && t < BOW ? [1, 0.5] : [0.8, 0.3];
    if (up > 0.5 || t < EXIT) { if (t >= ROAR + 60 && t < BACK + 560) shade(g, cx, 22, -cy); at(g, cx, cy, cr, () => ptero(s, t, C), -(up > 0 ? min(1, up) : 1), min(1, max(up, 0.01))); }
    if (lying) { g.globalAlpha = cl((BACK - t) / 200); for (let j = 0; j < 3; j++) { const a = t / 130 + (j * TAU) / 3; g.fillStyle = GOLD[j]; starPath(g, cx - 10 + cos(a) * 26, cy - 34 + sin(a) * 7, 6, a); g.fill(); } g.globalAlpha = 1; }
    /* ---- the three singers ---- */
    const tr = st.tr, mini = (i: number): number => hold(t - tr[i], 0, 80, 520, 720);
    for (let i = 0; i < 3; i++) {
      const inn = seg(t, i * 90, IN - 200 + i * 90), outt = seg(t, EXIT + (2 - i) * 120, EXIT + 1800 + (2 - i) * 120), face = cos(PI * io(seg(t, EXIT - 250 + (2 - i) * 120, EXIT + (2 - i) * 120))), m = mini(i);
      let jump = 0, shove = 0; for (let q = 0; q < 3; q++) if (q !== i) { jump = max(jump, hump(seg(t - tr[q] - 70, 0, 380))); shove += mini(q) * (i < q ? -1 : 1); }
      const x = X[i] - 460 * (1 - io(inn)) - 500 * pace(outt), y = -13 * abs(sin(inn * PI * 5)) * (inn < 1 ? 1 : 0) - 15 * abs(sin(outt * PI * 6)) * (outt > 0 && outt < 1 ? 1 : 0) - 26 * jump - (i < 2 ? 20 * hump(seg(t, ROAR + 20, ROAR + 330)) : 0);
      const O: RpO = {}, sway = sin(t / 400 + i * 1.3), la = 0.5 + 0.5 * sin(t / 150 + i * 2);
      if (i < 2) {
        O.jaw = 0.38 * sing1 * (0.45 + 0.55 * la) + 0.13 * sing2 * (0.4 + 0.6 * la) + 0.25 * roar + m; O.head = -0.14 * sing1 + sway * 0.06 * sing1 + 0.12 * sing2 - 0.22 * roar + 0.5 * bow - 0.2 * m; O.lean = sway * 0.04 * sing1 - 0.2 * roar + 0.3 * bow + 0.05 * sing2 + 0.2 * m;
        O.blow = cl(-roar * (1 - seg(t, HUSH - 150, HUSH)) + shove, -1, 1); O.open = roar > 0.2 || jump > 0.1 ? 1.35 : hush > 0.5 ? 0.62 : m > 0.3 ? 0 : undefined; O.look = hush > 0.3 ? [1, 0.5] : gulp > 0.6 ? [1, 0.3] : [0.8, -0.1]; O.lift = sing1 + sing2 * 0.4; O.big = m * 0.6;
      } else {
        O.puff = 1.3 * gulp; O.jaw = 0.3 * sing1 * (1 - gulp) * la + roar + 0.1 * sing2 * la + m; O.big = max(roar, m * 0.6); O.lean = -0.3 * gulp + 0.3 * roar + 0.3 * bow + 0.08 * sing2 + 0.2 * m; O.head = -0.42 * gulp + 0.05 * roar + (roar > 0.5 ? sin(t / 22) * 0.04 : 0) + 0.2 * hide + 0.5 * bow + 0.12 * sing2 - 0.2 * m;
        O.open = gulp > 0.5 || roar > 0.3 || m > 0.3 ? 0 : hush > 0.3 || jump > 0.1 ? 1.35 : undefined; O.look = hide > 0.5 ? [floor(t / 420) % 2 ? -1 : 1, 0.1] : [0.8, -0.1]; O.hide = hide; O.lift = sing1 * (1 - gulp) + sing2 * 0.4; O.blow = cl(shove, -1, 1);
      }
      shade(g, x, 40 * Z[i], -y);
      at(g, x, y, 0, () => raptor(s, t, i, O), Z[i] * face, Z[i]);
      /* its notes: sweet ones, and then very small ones */
      const mx = x + Z[i] * 74, my = y - Z[i] * 88, vol = i < 2 ? sing1 : sing1 * (1 - gulp);
      if (vol > 0.2 || sing2 > 0.2) for (let q = 0; q < 2; q++) { const big = vol > 0.2, u = ((t - SING) / (big ? 1300 : 1000) + q / 2 + i * 0.31) % 1, z = big ? 1 : 0.5; g.globalAlpha = sin(u * PI) * (big ? vol : sing2); at(g, mx + (10 + u * 26 + sin(u * 6 + i) * 8) * z, my - u * (big ? 86 : 44), sin(u * 5 + q) * 0.2, () => note(g, 0, 0, z * (1 + 0.12 * q), ['#e63946', '#2f8dff', '#1fae6a'][(i + q) % 3], q === 1), st.flip ? -1 : 1, 1); }
      g.globalAlpha = 1;
      if (m > 0.15) { g.strokeStyle = '#ff7a1a'; g.lineCap = 'round'; const u = seg(t - tr[i], 60, 520); g.globalAlpha = (1 - u) * 0.9; g.lineWidth = 6 - 3 * u; g.beginPath(); g.arc(mx, my, 30 + u * 90, -0.7, 0.7); g.moveTo(mx + cos(0.6) * (20 + u * 60), my + sin(0.6) * (20 + u * 60)); g.arc(mx, my, 20 + u * 60, 0.6, -0.6, true); g.stroke(); g.globalAlpha = 1; }
    }
    /* ---- the roar itself, and the feather that comes down afterwards ---- */
    if (roar > 0.05) {
      g.strokeStyle = '#ff7a1a'; g.lineCap = 'round';
      for (let q = 0; q < 3; q++) { const u = ((t - ROAR) / 520 + q / 3) % 1; g.globalAlpha = (1 - u) * roar; g.lineWidth = 9 - 5 * u; g.beginPath(); g.arc(mouthX, mouthY, 62 + u * 160, 0, TAU); g.stroke(); }
      g.globalAlpha = roar; g.strokeStyle = RO2; g.lineWidth = 4.5; g.beginPath(); const k = floor(t / 70) % 2; for (let q = 0; q < 10; q++) { const a = (q / 10) * TAU + k * 0.3, r0 = 78 + (q % 2) * 14, r1 = r0 + 26 + k * 10; g.moveTo(mouthX + cos(a) * r0, mouthY + sin(a) * r0 * 0.8); g.lineTo(mouthX + cos(a) * r1, mouthY + sin(a) * r1 * 0.8); } g.stroke(); g.globalAlpha = 1;
    }
    if (t > HUSH - 200 && t < BACK + 300) { const u = seg(t, HUSH - 200, BACK + 100); g.globalAlpha = 1 - seg(t, BACK + 100, BACK + 300); at(g, PX + 40 + sin(u * 10) * 26, mix(-210, -7, u), sin(u * 10 + 1) * 0.7, () => { g.fillStyle = '#e63946'; g.strokeStyle = PTO; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, 13, 4.5, 0, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-15, 0); g.lineTo(11, 0); g.stroke(); }); g.globalAlpha = 1; }
    if (on(ROAR)) fx(F, CONF, mouthX + 30, mouthY, 14, 520, PAPER, { dir: 0, fan: 1.2, life: 1, r: 5 });
    if (on(ROAR + 80)) fx(F, CONF, PX, -PH - 30, 5, 260, ['#e63946', '#a9b7d6', '#7d8fb3'], { dir: -0.6, fan: 0.8, life: 1.2, r: 6 });
    if (on(ROAR + 640)) fx(F, PUFF, PX + 150, -6, 6, 110, DUST, { dir: -PI / 2, fan: 1.4, life: 0.6, r: 9 });
    if (on(EXIT + 1300)) fx(F, SPARK, PX, -PH * 0.6, 8, 220, GOLD, { life: 0.6, r: 7 });
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    if (!st.ok || t < CH.IN || t > CH.EXIT) return false; const [X, Y] = toFloor(s, x, y, st.flip);
    for (let i = 2; i >= 0; i--) if (near(X, Y, CH.X[i] + 12 * CH.Z[i], -62 * CH.Z[i], 62 * CH.Z[i] + 16)) { if (t - st.tr[i] > 800 && !(t > CH.ROAR - 400 && t < CH.HUSH + 200)) st.tr[i] = t; s.sound('pop'); return true; }
    if (near(X, Y, CH.PX, -CH.PH - 30, 60) && !(t > CH.ROAR - 100 && t < CH.BACK + 600)) { st.tc = t; s.sound('jingle'); return true; }
    return false;
  },
});

export const ACTS: Act<any>[] = [rexAct, truckAct, dragonAct, digAct, choirAct];
