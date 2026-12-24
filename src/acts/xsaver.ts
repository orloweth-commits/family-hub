import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * Christmas Day, over the screensaver's picture: small stories for the wall to tell while the house is busy with its presents.
 * A kangaroo from the sleigh's team on its holiday, a balloon made of a bauble with a parcel to hand over, a magpie blowing bubbles, a new kite,
 * and a toy box whose wind-up mouse and tin robot get out.
 * They keep to the right-hand side of the picture and to its bottom edge: clear of the faces in the middle, the clock and the date, the garland and the lantern's corner.
 * Every drawing has a dark line or a light rim round it, to read on any picture; nothing dims or tints the picture.
 * Every character is a puppet of separate drawings, each about its own joint (0, 0); one unit is one px at 1920 x 1080.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
/** an act, with the type of what it keeps worked out from `start` */
const act = <S>(a: Act<S>): Act<S> => a;

/* ---------------- timing ---------------- */
const { PI, sin, cos, abs, min, max, floor, exp, atan2, hypot, acos } = Math, TAU = PI * 2;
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
const dtOf = (s: Stage): number => cl(s.dt, 0.001, 0.05);

/* ---------------- drawing ---------------- */
interface Part { id: string; x: number; y: number; w: number; h: number; svg: string }
const part = (id: string, x: number, y: number, w: number, h: number, svg: string): Part => ({ id: `xs-${id}`, x, y, w, h, svg });
const put = (s: Stage, p: Part, x = 0, y = 0, r = 0, sx = 1, sy = sx): void => {
  const i = s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); if (!i) return;
  const g = s.g; g.save(); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); g.drawImage(i, p.x, p.y, p.w, p.h); g.restore();
};
const warm = (s: Stage, ps: readonly Part[]): void => { for (const p of ps) s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); };
/** everything `f` draws hangs from a joint at x, y */
const at = (g: G, x: number, y: number, r: number, f: () => void, sx = 1, sy = sx): void => { g.save(); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); f(); g.restore(); };
const near = (x: number, y: number, cx: number, cy: number, r: number): boolean => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
const turned = (x: number, y: number, r: number): [number, number] => [x * cos(r) - y * sin(r), x * sin(r) + y * cos(r)];
const INK = '#20130b', OUTL = '#2b1a10';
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
const twinkle = (g: G, x: number, y: number, r: number): void => { g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.closePath(); };
const starPath = (g: G, x: number, y: number, r: number, rot = 0, inner = 0.48): void => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - PI / 2 + (i * PI) / 5, l = i % 2 ? r * inner : r; g.lineTo(x + cos(a) * l, y + sin(a) * l); } g.closePath(); };
/** a line with a dark line round it: a string, a ribbon, a straw */
const cord = (g: G, c: string, w: number, f: () => void, rim = 1.6): void => { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = OUTL; g.lineWidth = w + rim * 2; g.beginPath(); f(); g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); f(); g.stroke(); };

/* ---------------- sparks, drops, paper and stars: throwaway bits, in the act's own units, each with a dark line round it ---------------- */
const SPARK = 1, DROP = 2, CONF = 3, STAR = 4;
interface Fx { k: number; x: number; y: number; vx: number; vy: number; a: number; life: number; r: number; c: string; rot: number; vr: number }
const GOLD = ['#ffc21a', '#ffdf6b', '#ff9f1a', '#fff3b8'], PAPER = ['#ff4d5e', '#ffc21a', '#1fae6a', '#2f8dff', '#b04dff', '#ff7ac0'], SOAP = ['#bfe9ff', '#ffffff', '#d9c8ff', '#c8ffe6'];
/** the acts' own dice for the throwaway bits: seeded in `start` from the one number an act asks the browser for, so a frame never asks for another */
let rs = 0x2f6e2b1;
const rand = (): number => { rs = (rs + 0x6d2b79f5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const reseed = (): number => { const seed = floor(Math.random() * 1e9); rs = seed | 0; return seed; };
const rnd = (a: number, b: number): number => a + rand() * (b - a);
const fx = (to: Fx[], k: number, x: number, y: number, n: number, speed: number, cols: readonly string[], o: { dir?: number; fan?: number; life?: number; r?: number; cap?: number } = {}): void => {
  for (let i = 0; i < n && to.length < (o.cap ?? 90); i++) { const a = (o.dir ?? -PI / 2) + rnd(-1, 1) * (o.fan ?? PI), v = speed * rnd(0.35, 1);
    to.push({ k, x, y, vx: cos(a) * v, vy: sin(a) * v, a: 0, life: (o.life ?? 0.8) * rnd(0.7, 1.15), r: (o.r ?? 6) * rnd(0.7, 1.25), c: cols[floor(rand() * cols.length)], rot: rnd(0, TAU), vr: rnd(-8, 8) }); }
};
const drawFx = (g: G, list: Fx[], dt: number): void => {
  g.lineJoin = 'round'; g.strokeStyle = OUTL; g.lineWidth = 1.3;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]; p.a += dt; if (p.a >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
    const u = p.a / p.life;
    if (p.k === SPARK) { const d = exp(-2.4 * dt); p.vx *= d; p.vy = p.vy * d + 240 * dt; }
    else if (p.k === DROP) p.vy += 1300 * dt;
    else if (p.k === CONF) { const d = exp(-1.7 * dt); p.vx = p.vx * d + sin(p.a * 5 + p.rot) * 60 * dt; p.vy = p.vy * d + 330 * dt; }
    else p.vy += 700 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; g.fillStyle = p.c; g.globalAlpha = min(1, (1 - u) * 3);
    if (p.k === SPARK) { twinkle(g, p.x, p.y, p.r * (1.25 - u * 0.6)); g.fill(); g.stroke(); }
    else if (p.k === DROP) { const a = atan2(p.vy, p.vx); g.beginPath(); g.ellipse(p.x, p.y, p.r * 1.35, p.r * 0.8, a, 0, TAU); g.fill(); g.stroke(); }
    else if (p.k === CONF) { const c = cos(p.rot), sn = sin(p.rot), f = cos(p.a * 9 + p.vr), w = p.r, h = p.r * 0.6 * f; g.beginPath(); g.moveTo(p.x - c * w + sn * h, p.y - sn * w - c * h); g.lineTo(p.x + c * w + sn * h, p.y + sn * w - c * h); g.lineTo(p.x + c * w - sn * h, p.y + sn * w + c * h); g.lineTo(p.x - c * w - sn * h, p.y - sn * w + c * h); g.closePath(); g.fill(); g.stroke(); }
    else { starPath(g, p.x, p.y, p.r, p.rot); g.fill(); g.stroke(); }
  }
  g.globalAlpha = 1;
};
/** the two angles of an arm (two bones, hanging straight down at 0, 0) whose hand reaches dx, dy from its shoulder, and where the hand gets to */
const reach = (dx: number, dy: number, l1 = 25, l2 = 24): [number, number, number, number] => {
  const d = cl(hypot(dx, dy), abs(l1 - l2) + 0.5, l1 + l2 - 0.5), phi = atan2(dy, dx), th1 = phi + acos(cl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const ex = cos(th1) * l1, ey = sin(th1) * l1, hx = cos(phi) * d, hy = sin(phi) * d;
  return [th1 - PI / 2, atan2(hy - ey, hx - ex) - th1, hx, hy];
};

/* ================================================================== *
 * The cast
 * ================================================================== */
/* ---------------- a kangaroo, about 190 tall on its feet, in the red collar of the sleigh's team (its bell hangs separately, to swing) ---------------- */
const RE = '#4a2a14';
const R_TAIL = part('rtail', -100, -18, 116, 66, `<path d="M2 -12 C-18 -4 -36 14 -72 17 C-94 20 -94 34 -74 36 C-42 40 -4 34 10 12Z" fill="#a8683a" stroke="${RE}" stroke-width="2.100" stroke-linejoin="round"/>`);
const R_TH = part('rth', -24, -22, 48, 68, `<path d="M-17 -8 C-20 14 -8 34 3 39 C14 42 21 31 19 14 C18 -5 8 -17 -4 -17 C-10 -17 -16 -14 -17 -8Z" fill="#b57341" stroke="${RE}" stroke-width="2.100"/><path d="M-12 -6 C-14 10 -7 24 2 31" stroke="#c98d59" stroke-width="4" fill="none" stroke-linecap="round"/>`);
const R_SH = part('rsh', -16, -12, 62, 50, `<path d="M-8 -4 L-9 21 C-9 28 -5 31 2 31 L34 31 C42 31 42 22 33 21 L9 17 L8 -4 C6 -9 -6 -9 -8 -4Z" fill="#a8683a" stroke="${RE}" stroke-width="2.100" stroke-linejoin="round"/><path d="M26 22 L28 30 M33 22 L35 30" stroke="${RE}" stroke-width="2"/>`);
const R_BODY = part('rbody', -44, -100, 88, 126, `<path d="M-30 4 C-37 -30 -20 -70 -4 -86 C6 -94 20 -90 22 -74 C26 -46 36 -20 29 4 C18 21 -20 21 -30 4Z" fill="#c07d49" stroke="${RE}" stroke-width="2.100"/><path d="M4 -20 C20 -20 29 -10 27 3 C20 16 4 16 0 6 C-2 -4 -2 -18 4 -20Z" fill="#efd3ad"/><path d="M-9 -76 C0 -68 13 -67 24 -71" stroke="${RE}" stroke-width="9.500" fill="none" stroke-linecap="round"/><path d="M-9 -76 C0 -68 13 -67 24 -71" stroke="#d7263d" stroke-width="6.500" fill="none" stroke-linecap="round"/><path d="M-8 -78 C0 -71 12 -70 23 -73.500" stroke="#ff7a85" stroke-width="1.600" fill="none" stroke-linecap="round"/>`);
const R_HEAD = part('rhead', -26, -46, 92, 66, `<path d="M-15 2 C-20 -22 -6 -37 13 -35 C25 -33 34 -23 48 -19 C58 -16 57 -4 46 -2 L18 4 C8 13 -9 14 -15 2Z" fill="#c07d49" stroke="${RE}" stroke-width="2.100" stroke-linejoin="round"/><path d="M26 -12 C36 -18 48 -19 48 -19 C58 -16 57 -4 46 -2 L18 4 C16 -2 20 -9 26 -12Z" fill="#efd3ad"/><ellipse cx="52" cy="-15" rx="5.500" ry="4.500" fill="#2b1a10"/><circle cx="50.500" cy="-16.500" r="1.400" fill="#fff"/><path d="M30 -2 C36 1 42 -1 47 -5" stroke="#8f5630" stroke-width="2.400" fill="none" stroke-linecap="round"/><circle cx="20" cy="-6" r="5" fill="#f08a6a" opacity=".5"/>`);
const R_EAR = part('rear', -15, -48, 30, 54, `<path d="M-6 2 C-13 -18 -7 -36 1 -43 C10 -34 12 -14 7 2Z" fill="#a8683a" stroke="${RE}" stroke-width="2.100" stroke-linejoin="round"/><path d="M-3 -2 C-7 -18 -3 -30 1 -35 C6 -28 7 -14 4 -2Z" fill="#f3c3b0"/>`);
const R_ARM = part('rarm', -11, -11, 22, 44, `<path d="M-7.500 -3 C-8 10 -7 22 -5.500 27 C-1 31 5 30 6.500 26 L8 -2 C6 -9 -6 -9 -7.500 -3Z" fill="#b57341" stroke="${RE}" stroke-width="2.100"/>`);
const R_FORE = part('rfore', -10, -10, 20, 44, `<path d="M-6 -3 L-5.500 17 H5.500 L6 -3 C5 -8 -5 -8 -6 -3Z" fill="#b57341" stroke="${RE}" stroke-width="2.100"/><circle cx="0" cy="23" r="7.500" fill="#a8683a" stroke="${RE}" stroke-width="2.100"/>`);
const ROO_ALL: readonly Part[] = [R_TAIL, R_TH, R_SH, R_HEAD, R_EAR, R_ARM, R_FORE, R_BODY];
interface RooO { lg: [number, number, number, number]; drop?: number; armN: [number, number]; armF: [number, number]; head: number; body: number; ear: number; tail: number; open?: number; happy?: boolean; mouth?: number;
  /** drawn on the chest, at the eye, on top of the head, at the far foot's toes, just before the near leg and just before the near arm */
  chest?: () => void; face?: () => void; top?: () => void; toe?: () => void; mid?: () => void; held?: () => void }
const rArm = (s: Stage, x: number, y: number, a: number, b: number): void => at(s.g, x, y, a, () => { put(s, R_ARM); at(s.g, 0, 25, b, () => put(s, R_FORE)); });
const roo = (s: Stage, t: number, o: RooO): void => {
  const g = s.g, dy = o.drop ?? 0;
  const leg = (x: number, th: number, sh: number, f?: () => void): void => at(g, x, -62 + dy, th, () => { at(g, 8, 32, sh, () => { put(s, R_SH); if (f) at(g, 36, 24, 0, f); }); put(s, R_TH); });
  put(s, R_TAIL, -20, -58 + dy, o.tail); leg(6, o.lg[2], o.lg[3], o.toe);
  at(g, 0, -58 + dy, o.body, () => {
    rArm(s, 14, -72, o.armF[0], o.armF[1]); put(s, R_BODY); if (o.chest) o.chest();
    at(g, 7, -84, o.head, () => {
      put(s, R_EAR, -1, -28, -0.5 + o.ear); put(s, R_EAR, 13, -31, 0.2 + o.ear * 0.8, 0.95); put(s, R_HEAD); if (o.top) at(g, 3, -31, 0, o.top);
      eye(g, 18, -20, 5.4, o.open ?? blink(t, 2), 0.45, o.happy); if (o.mouth) smile(g, 38, -4, 13, o.mouth); if (o.face) at(g, 18, -20, 0, o.face);
    });
  });
  if (o.mid) o.mid(); leg(-8, o.lg[0], o.lg[1]); if (o.held) o.held();
  at(g, 0, -58 + dy, o.body, () => rArm(s, -4, -70, o.armN[0], o.armN[1]));
};

/* ================================================================== *
 * 1. On holiday
 *    One of the kangaroos that pulled the sleigh comes up at the bottom edge on a deck chair: the work is done. Felt antlers askew, sunglasses, a thong dangling from one toe.
 *    It takes a long sip through the straw (the paper umbrella twirls), sighs, and sinks into the canvas. Then the bell on its collar gives one last ring by itself:
 *    the ears go up, the sunglasses slip, the thong falls off. It looks at the bell over the glasses, pushes them back, lifts its glass to the house and sinks away;
 *    the thong, left behind, is fetched a moment later.
 *    Touch it: it lowers the sunglasses and winks.
 * ================================================================== */
const HK = { SIP: 2600, SIGH: 5300, RING: 7300, OUT: 10700, MS: 12700, Z: 0.78, HX: 2, HY: -66 } as const;
const BELL = part('bell', -11, -3, 22, 27, `<path d="M0 0 V6" stroke="${OUTL}" stroke-width="2.200" stroke-linecap="round"/><circle cx="0" cy="13.500" r="8.300" fill="#ffd23f" stroke="${OUTL}" stroke-width="2"/><path d="M-5 15 H5 M0 15 V20" stroke="#8a5a00" stroke-width="1.900" stroke-linecap="round"/><circle cx="-3" cy="10.300" r="1.900" fill="#fff8d0"/>`);
const ANTLERS = part('antlers', -30, -44, 60, 54, `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-19 6 C-11 -5 11 -5 19 6" stroke="${OUTL}" stroke-width="8"/><path d="M-19 6 C-11 -5 11 -5 19 6" stroke="#d7263d" stroke-width="4.600"/><g stroke="${OUTL}" stroke-width="9.400"><path d="M-8 -2 C-10 -13 -14 -21 -12 -35 M-11 -16 C-18 -18 -22 -24 -22 -31 M-11.500 -25 C-6 -27 -3 -31 -2 -36"/><path d="M8 -2 C10 -13 14 -21 12 -35 M11 -16 C18 -18 22 -24 22 -31 M11.500 -25 C6 -27 3 -31 2 -36"/></g><g stroke="#d9a05c" stroke-width="5.400"><path d="M-8 -2 C-10 -13 -14 -21 -12 -35 M-11 -16 C-18 -18 -22 -24 -22 -31 M-11.500 -25 C-6 -27 -3 -31 -2 -36"/><path d="M8 -2 C10 -13 14 -21 12 -35 M11 -16 C18 -18 22 -24 22 -31 M11.500 -25 C6 -27 3 -31 2 -36"/></g><path d="M-9.500 -8 C-11 -14 -13 -20 -12.500 -30 M9.500 -8 C11 -14 13 -20 12.500 -30" stroke="#f1c98e" stroke-width="1.600"/></g>`);
/** sunglasses, about the eye: one lens, the arm back to the ear */
const SHADES = part('shades', -36, -14, 58, 28, `<path d="M-10 -5 L-31 -9" stroke="${OUTL}" stroke-width="3.400" stroke-linecap="round"/><path d="M11 -5.500 L18 -6.500" stroke="${OUTL}" stroke-width="3" stroke-linecap="round"/><path d="M-11.500 -8 H11.500 C14 -8 14 -3 12.500 1.500 C10 9.500 -6.500 10.500 -10.500 3.500 C-12.500 0 -14 -8 -11.500 -8Z" fill="#16203a" stroke="${OUTL}" stroke-width="2.200" stroke-linejoin="round"/><path d="M-12 -7.800 H12" stroke="#ff4d5e" stroke-width="2.600" stroke-linecap="round"/><path d="M-7 -3 L-2.500 4 M-1.500 -3.500 L1 .5" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".85"/>`);
/** a thong, hanging by its strap */
const THONG = part('thong', -8, -4, 34, 22, `<path d="M0 0 C1 6 7 9 13 11" stroke="${OUTL}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M0 0 C1 6 7 9 13 11" stroke="#ffd23f" stroke-width="2.400" fill="none" stroke-linecap="round"/><rect x="-4" y="9.500" width="27" height="5.600" rx="2.800" fill="#2f8dff" stroke="${OUTL}" stroke-width="1.900"/>`);
const CH_BACK = part('chairb', -92, -136, 172, 144, `<g stroke-linecap="round" fill="none"><path d="M53 -4 L-75 -127 M-57 -4 L69 -60" stroke="${OUTL}" stroke-width="8.600"/><path d="M53 -4 L-75 -127 M-57 -4 L69 -60" stroke="#a9783f" stroke-width="5"/><path d="M-80 -120 Q-30 -16 61 -57" stroke="${OUTL}" stroke-width="15.500"/><path d="M-80 -120 Q-30 -16 61 -57" stroke="#fff" stroke-width="11.500"/><path d="M-80 -120 Q-30 -16 61 -57" stroke="#e63946" stroke-width="11.500" stroke-dasharray="13 13" stroke-linecap="butt"/></g>`);
const CH_FRONT = part('chairf', -92, -136, 172, 144, `<g stroke-linecap="round" fill="none"><path d="M46 0 L-82 -123 M-64 0 L62 -56" stroke="${OUTL}" stroke-width="9.400"/><path d="M46 0 L-82 -123 M-64 0 L62 -56" stroke="#e0b070" stroke-width="5.600"/><path d="M44 -3.500 L-80 -122.500 M-62 -2.500 L60 -57" stroke="#f6dcae" stroke-width="1.500"/></g><circle cx="11" cy="-33.500" r="3.400" fill="#9aa0ad" stroke="${OUTL}" stroke-width="1.600"/>`);
/** the drink, about where it is held: how full, how far round the umbrella has turned, and where the straw's end is (in its own units) */
const drink = (g: G, level: number, spin: number, sx: number, sy: number): void => {
  const yl = mix(21, -15, level), wl = mix(8, 11, (22 - yl) / 38) - 1.3;
  g.lineJoin = 'round'; g.lineCap = 'round';
  // the umbrella's stick and the slice of orange, behind the glass
  cord(g, '#f3d6a4', 1.6, () => { g.moveTo(4, -8); g.lineTo(13, -33); }, 1.2);
  g.fillStyle = 'rgba(255,255,255,.62)'; g.strokeStyle = OUTL; g.lineWidth = 2; g.beginPath(); g.moveTo(-11, -16); g.lineTo(-8, 21); g.quadraticCurveTo(0, 24.5, 8, 21); g.lineTo(11, -16); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ff9f1a'; g.beginPath(); g.moveTo(-wl, yl); g.lineTo(-6.6, 20); g.quadraticCurveTo(0, 22.6, 6.6, 20); g.lineTo(wl, yl); g.closePath(); g.fill();
  g.strokeStyle = '#ffd98a'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-wl + 1, yl + 0.8); g.lineTo(wl - 1, yl + 0.8); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(-5.5, min(14, yl + 3), 5, 5); g.fillRect(1.5, min(15.5, yl + 6.5), 4.4, 4.4);
  // the straw, with its bend, to wherever the mouth is
  cord(g, '#fff', 2.5, () => { g.moveTo(1.5, 17); g.lineTo(-3.5, -22); g.lineTo(sx, sy); }, 1.3);
  g.strokeStyle = '#e63946'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-2.9, -17); g.lineTo(-3.2, -19.6); g.moveTo(-2, -10.5); g.lineTo(-2.3, -13); g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(-7.6, -11); g.lineTo(-5.9, 12); g.stroke(); g.globalAlpha = 1;
  // the orange slice on the rim, and the umbrella, which turns
  g.fillStyle = '#ffb347'; g.strokeStyle = OUTL; g.lineWidth = 1.7; g.beginPath(); g.arc(10.5, -16, 6.6, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = '#fff0cf'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(6.5, -16); g.lineTo(14.5, -16); g.moveTo(10.5, -20); g.lineTo(10.5, -12); g.stroke();
  at(g, 13, -33, 0.32, () => { const c = cos(spin), w = 15;
    g.strokeStyle = OUTL; g.lineWidth = 1.7; g.fillStyle = '#ff4d8d'; g.beginPath(); g.moveTo(-w, 3); g.quadraticCurveTo(0, -15, w, 3); g.quadraticCurveTo(0, -1.5, -w, 3); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffd23f'; for (let i = 0; i < 2; i++) { const a = (i ? -1 : 1) * w * 0.62 * c, b = a + w * 0.36 * (i ? -1 : 1) * abs(c) - 2 * sin(spin); g.beginPath(); g.moveTo(0, -6.2); g.quadraticCurveTo(a * 0.6, -4, a, 1.2); g.lineTo(b, 0.4); g.quadraticCurveTo(b * 0.6, -4, 0, -6.2); g.fill(); }
    g.fillStyle = OUTL; g.beginPath(); g.arc(0, -7, 1.7, 0, TAU); g.fill(); });
};
/** a puff of breath: three rounds, white with a dark line */
const puff = (g: G, x: number, y: number, r: number, a: number): void => {
  g.globalAlpha = a; g.fillStyle = '#fff'; g.strokeStyle = OUTL; g.lineWidth = 1.7; g.beginPath(); g.arc(x - r * 0.8, y + r * 0.15, r * 0.62, 0, TAU); g.arc(x + r * 0.75, y + r * 0.2, r * 0.55, 0, TAU); g.arc(x, y - r * 0.2, r * 0.8, 0, TAU); g.stroke(); g.fill(); g.globalAlpha = 1;
};
interface Hol { fx: Fx[]; prev: number; tw: number; X: number; Y: number; dx: number; dy: number }
const holiday = act<Hol>({
  id: 'xs-holiday', kind: 'xmas', days: ['xmas'], modes: ['art'], ms: HK.MS, weight: 1.2, phone: false,
  start: (s) => { warm(s, [...ROO_ALL, BELL, ANTLERS, SHADES, THONG, CH_BACK, CH_FRONT]); reseed(); return { fx: [], prev: -1, tw: -1e9, X: NaN, Y: 0, dx: NaN, dy: 0 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), k = s.k, W = s.w / k, H = s.h / k, was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { SIP, SIGH, RING, OUT, Z, HX, HY } = HK; st.prev = t;
    g.scale(k, k);
    const x0 = W * 0.635, y0 = H - 5, w = t - st.tw;
    // up from below the edge and past its mark; at the end a small lift, then down
    const sink = 260 * (1 - over(seg(t, 150, 1050))) - 14 * hump(seg(t, OUT + 200, OUT + 650)) + 280 * inE(seg(t, OUT + 600, OUT + 1450));
    const land = ring(t, 1050, 0.03, 0.007) * 0.07;
    const sip = hold(t, SIP, SIP + 600, SIP + 2150, SIP + 2700), drinking = t > SIP + 600 && t < SIP + 2150, level = 0.84 - 0.52 * seg(t, SIP + 650, SIP + 2150);
    const breath = hump(seg(t, SIGH, SIGH + 750)), ease = hold(t, SIGH + 700, SIGH + 1500, RING - 100, RING + 150), start = hump(seg(t, RING, RING + 420));
    const lookAt = hold(t, RING + 350, RING + 700, RING + 1750, RING + 2100), push = hump(seg(t, RING + 1900, RING + 2500)), cheers = hold(t, OUT - 800, OUT - 400, OUT + 800, OUT + 1200);
    const wink = hold(w, 0, 260, 1250, 1560), slip = max(wink, 0.75 * hold(t, RING + 60, RING + 240, RING + 1950, RING + 2250));
    // the puppet's angles
    const body = -0.62 + 0.012 * sin(t / 900) + 0.035 * breath - 0.03 * ease, dy = 3.5 * ease - 2.5 * breath - 5 * start;
    const head = 0.52 + 0.36 * sip - 0.2 * ease + 0.3 * lookAt + 0.1 * wink + (drinking ? 0.012 * sin(t / 85) : 0) + 0.02 * sin(t / 1300) - 0.1 * start;
    const flick = hump(seg((t + 900) % 3300, 0, 300)) * 0.3, ear = ring(t, 950, 0.02, 0.004) * 0.5 + flick - 0.32 * ease + 0.5 * start + 0.3 * hump(seg(w, 0, 500)) + ring(t, RING + 420, 0.022, 0.005) * 0.25;
    const wig = (0.06 + 0.07 * ease + 0.1 * wink) * sin(t / (230 - 60 * wink)), lg: [number, number, number, number] = [-1.2 - 0.25 * start - 0.3 * cheers, 0.72 + wig - 0.3 * start + 0.42 * cheers * sin(t / 80), -1.03 - 0.3 * start, 0.5 - wig * 0.8 - 0.25 * start];
    const tail = -0.86 + 0.07 * sin(t / 800) + ring(t, 1050, 0.014, 0.003) * 0.18 + 0.12 * start;
    // the near hand: resting with the glass on its middle, up to the mouth to sip, up higher to say goodbye
    const mouthB = turned(46, -3, head), mb: [number, number] = [7 + mouthB[0], -84 + mouthB[1]], off = turned(4, 25, -body);
    const tx = mix(mix(22, mb[0] + off[0], sip), 28, cheers) + 3 * start, ty = mix(mix(-30, mb[1] + off[1], sip), -40, cheers) - 6 * start + 1.5 * sin(t / 900);
    const armN = reach(tx + 4, ty + 70), hb: [number, number] = [-4 + armN[2], -70 + armN[3]], handP = turned(hb[0], hb[1], body), mouthP = turned(mb[0], mb[1], body);
    const hx = handP[0], hy = handP[1] - 58 + dy, mx = mouthP[0], my = mouthP[1] - 58 + dy, tilt = 0.05 * sin(t / 700) - 0.1 * sip + 0.24 * cheers;
    // the straw's end: at rest a little way off, at a sip in the mouth
    const se = turned(mx - hx, my - hy, -tilt), sx = mix(-10, se[0], io(seg(sip, 0.6, 1))), sy = mix(-30, se[1], io(seg(sip, 0.6, 1)));
    const spin = t / 900 + 5 * io(seg(t, SIP + 500, SIP + 2300)) + 7 * outE(seg(w, 0, 1300));
    const swing = sin(t / 700) * 0.05 + ring(t, 1050, 0.02, 0.004) * 0.5 + ring(t, RING, 0.03, 0.0026) * 1.05 + ring(t, st.tw, 0.03, 0.004) * 0.8;
    // the far foot's toes, for the thong: in the puppet's own units
    const shT = turned(36, 24, lg[3]), thT = turned(8 + shT[0], 32 + shT[1], lg[2]), toeX = 6 + thT[0], toeY = -62 + dy + thT[1], DROPT = RING + 230, px = HX, py = HY + 58;
    const gx = x0, gy = y0 + sink;
    st.X = gx - 12 * Z; st.Y = gy - 92 * Z;
    if (on(RING)) fx(F, STAR, gx + (px + 18) * Z, gy + (py - 118) * Z, 5, 210, GOLD, { fan: 1.5, life: 0.75, r: 6 });

    at(g, gx, gy, 0, () => {
      put(s, CH_BACK);
      at(g, px, py, 0, () => roo(s, t, {
        lg, drop: dy, armN: [armN[0], armN[1]], armF: [2.75 + 0.05 * sin(t / 600), -2.1], head, body, ear, tail, open: w > 560 && w < 900 ? 0 : w < 1500 ? 1 : blink(t, 2), happy: w > 560 && w < 900, mouth: 0.12 + 0.5 * ease + 0.55 * wink + 0.5 * cheers,
        chest: () => { put(s, BELL, 21, -69, swing - body);
          // the bell ringing: little marks either side of it
          const m = seg(t, RING, RING + 1300); if (m > 0 && m < 1) { g.strokeStyle = OUTL; g.lineWidth = 2.2; g.lineCap = 'round'; g.globalAlpha = 1 - m; const q = 12 + 9 * outE(m), [bx, by] = turned(0, 14, swing - body), cx = 21 + bx, cy = -69 + by; g.beginPath(); g.arc(cx, cy, q, -0.5 - body, 0.5 - body); g.stroke(); g.beginPath(); g.arc(cx, cy, q, PI - 0.5 - body, PI + 0.5 - body); g.stroke(); g.beginPath(); g.arc(cx, cy, q + 6, -0.35 - body, 0.35 - body); g.stroke(); g.beginPath(); g.arc(cx, cy, q + 6, PI - 0.35 - body, PI + 0.35 - body); g.stroke(); g.globalAlpha = 1; } },
        top: () => put(s, ANTLERS, 0, 1, 0.34 + ring(t, 950, 0.017, 0.003) * 0.45 - 0.3 * start + ring(t, RING + 420, 0.018, 0.004) * 0.4 + ring(t, st.tw, 0.02, 0.004) * 0.3 - 0.12 * ease),
        face: () => { put(s, SHADES, 10 * slip - 2.5 * push, 11.5 * slip - 3 * push, 0.34 * slip);
          // a glint on the lens as it arrives, and again when the glasses go back up
          const gl = hump(seg(t, 1250, 1800)) + hump(seg(w, 1500, 1950)); if (gl > 0.02) { g.fillStyle = '#fff'; g.strokeStyle = OUTL; g.lineWidth = 1.2; g.lineJoin = 'round'; at(g, -4, -3, t / 260, () => { twinkle(g, 0, 0, 9 * gl); g.fill(); g.stroke(); }); } },
        toe: () => { if (t < DROPT) put(s, THONG, -1, -2, -(lg[2] + lg[3]) + 0.25 * sin(t / 330) + ring(t, 1050, 0.018, 0.003) * 0.6); },
        mid: () => put(s, CH_FRONT, -px, -py),
        held: () => at(g, hx, hy, tilt, () => drink(g, level, spin, sx, sy)),
      }));
      // the sigh: three small puffs from the mouth
      for (let i = 0; i < 3; i++) { const a = t - (SIGH + 760 + i * 260); if (a > 0 && a < 1500) puff(g, px + mx + 16 + a * 0.028 + 4 * sin(a / 210 + i), py + my + 2 - a * 0.03, 5 + a * 0.005 + i, 1 - seg(a, 800, 1500)); }
    }, Z * (1 - land), Z * (1 + land));
    // the thong, once it has dropped: down to the floor, over once, a small bounce; it stays when the chair goes, and is fetched after
    if (on(DROPT)) { st.dx = gx + (px + toeX) * Z; st.dy = gy + (py + toeY) * Z; }
    if (t >= DROPT && !isNaN(st.dx)) { const a = t - DROPT, fall = min(1, a / 340), b = a > 340 ? 13 * hump(seg(a, 340, 640)) : 0, gone = t - (OUT + 1500);
      put(s, THONG, st.dx + 20 * seg(a, 0, 640), mix(st.dy, y0 - 15 * Z, fall * fall) - b + (gone > 0 ? -7 * hump(seg(gone, 0, 180)) + 70 * inE(seg(gone, 150, 420)) : 0), TAU * fall + (gone > 0 ? ring(t, OUT + 1500, 0.05, 0.01) * 0.3 : 0), Z); }
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const k = s.k; if (isNaN(st.X) || t < 900 || t > HK.OUT + 500 || t - st.tw < 1700 || !near(x / k, y / k, st.X, st.Y, 100)) return false;
    st.tw = t; s.sound('jingle'); fx(st.fx, STAR, st.X + 30, st.Y - 50, 4, 190, GOLD, { life: 0.7, r: 5.5 }); return true;
  },
});

/* ---------------- a quokka, about 105 tall, half turned to us ---------------- */
const QE = '#402511';
const Q_TAIL = part('qtail', -58, -26, 48, 30, `<path d="M-16 -18 C-34 -16 -51 -9 -54 -3 C-43 2 -28 0 -14 -6Z" fill="#8a5a36" stroke="${QE}" stroke-width="2" stroke-linejoin="round"/>`);
const Q_FOOT = part('qfoot', -14, -12, 36, 15, `<ellipse cx="4" cy="-5" rx="15" ry="5.500" fill="#8a5a36" stroke="${QE}" stroke-width="2"/>`);
const Q_BODY = part('qbody', -36, -64, 72, 70, `<path d="M-25 -2 C-33 -22 -27 -50 -2 -58 C24 -52 32 -24 26 -2 C14 5 -14 5 -25 -2Z" fill="#a9743f" stroke="${QE}" stroke-width="2"/><path d="M1 -46 C17 -42 23 -22 19 -6 C9 0 -7 0 -13 -6 C-17 -24 -11 -42 1 -46Z" fill="#e3c298"/>`);
const Q_HEAD = part('qhead', -38, -60, 80, 66, `<ellipse cx="2" cy="-26" rx="31" ry="27" fill="#a9743f" stroke="${QE}" stroke-width="2"/><ellipse cx="9" cy="-15" rx="21" ry="14.500" fill="#dbb587"/><ellipse cx="17" cy="-22" rx="6.500" ry="4.600" fill="#2b1a10"/><ellipse cx="15.500" cy="-23.500" rx="2" ry="1.200" fill="#fff" opacity=".8"/><circle cx="-10" cy="-13" r="5.500" fill="#ff8f7a" opacity=".55"/><circle cx="31" cy="-14" r="4.500" fill="#ff8f7a" opacity=".55"/>`);
const Q_EAR = part('qear', -14, -14, 28, 28, `<circle r="11.500" fill="#8a5a36" stroke="${QE}" stroke-width="2"/><circle cx="1" cy="1" r="6.500" fill="#e9b7a0"/>`);
const Q_ARM = part('qarm', -9, -8, 18, 42, `<path d="M-6 -2 C-7 10 -6 18 -4 23 C0 30 6 29 6.500 23 L7 -1 C5 -7 -5 -7 -6 -2Z" fill="#8a5a36" stroke="${QE}" stroke-width="2"/><circle cx="1" cy="25" r="6" fill="#a9743f" stroke="${QE}" stroke-width="1.700"/>`);
const QUOK_ALL: readonly Part[] = [Q_TAIL, Q_FOOT, Q_BODY, Q_HEAD, Q_EAR, Q_ARM];
interface QkO { ph?: number; step?: number; lean?: number; head?: number; open?: number; happy?: boolean; mouth?: number; look?: number; armN: number; armF: number; ear?: number; tail?: number; bust?: boolean; feet?: number; long?: number; near?: () => void }
/** where the near hand is, in the quokka's own units */
const quokHand = (o: QkO): [number, number] => { const a = sin(o.ph ?? 0), st = o.step ?? 0, [hx, hy] = turned(1, 25, o.armN), [x, y] = turned(hx - 12, hy - 43, (o.lean ?? 0) + a * 0.05 * st); return [x, y - abs(a) * 3 * st]; };
/** `bust`: no tail or feet (it is standing in something); `feet`: how far the feet kick, for when it is off the ground; `long`: its arms stretched, for a wave that has to be seen past its head */
const quok = (s: Stage, t: number, o: QkO): void => {
  const g = s.g, st = o.step ?? 0, ph = o.ph ?? 0, a = sin(ph), bob = abs(a) * 3 * st, k = o.feet ?? 0;
  if (!o.bust) { put(s, Q_TAIL, 0, -bob * 0.5, (o.tail ?? 0) + a * 0.12 * st); put(s, Q_FOOT, 13 + a * 7 * st, 1 - max(0, -a) * 7 * st + k * 2, -max(0, -a) * 0.3 * st + k * (0.5 + 0.35 * sin(t / 70))); }
  at(g, 0, -bob, (o.lean ?? 0) + a * 0.05 * st, () => {
    at(g, 17, -45, o.armF, () => put(s, Q_ARM), 1, o.long ?? 1);
    put(s, Q_BODY);
    at(g, 1, -52, o.head ?? 0, () => {
      const e = o.ear ?? 0; put(s, Q_EAR, -20, -46 + e * 3, -e * 0.5); put(s, Q_EAR, 23, -48 + e * 3, e * 0.5); put(s, Q_HEAD);
      const op = o.open ?? blink(t, 5), lx = o.look ?? 0;
      eye(g, -5 + lx * 2, -31, 4.8, op, 0.3 + lx * 0.3, o.happy); eye(g, 22 + lx * 2, -32, 4.4, op, 0.3 + lx * 0.3, o.happy);
      smile(g, 16, -12, 17, o.mouth ?? 0);
    });
  });
  if (!o.bust) put(s, Q_FOOT, -7 - a * 7 * st, 2 - max(0, a) * 7 * st + k * 2, -max(0, a) * 0.3 * st + k * (0.6 + 0.35 * sin(t / 70 + 2)));
  at(g, 0, -bob, (o.lean ?? 0) + a * 0.05 * st, () => at(g, -12, -43, o.armN, () => { if (o.near) at(g, 1, 25, 0, o.near); put(s, Q_ARM); }, 1, o.long ?? 1));
};

/* ---------------- a magpie, about 60 tall, with a light rim ---------------- */
const ME = '#9aa7bd';
const M_TAIL = part('mtail', -56, -44, 42, 30, `<path d="M-18 -40 L-52 -24 L-48 -17 L-14 -27Z" fill="#1d2230" stroke="${ME}" stroke-width="1.700" stroke-linejoin="round"/><path d="M-18 -40 L-30 -34.500 L-26 -23.500 L-14 -27Z" fill="#f6f7fb"/>`);
const M_BODY = part('mbody', -30, -56, 62, 48, `<path d="M-24 -30 C-22 -47 4 -53 19 -43 C29 -35 25 -17 9 -12 C-8 -8 -25 -15 -24 -30Z" fill="#1d2230" stroke="${ME}" stroke-width="1.700"/><path d="M-24 -30 C-23 -39 -15 -45 -6 -48 C-11 -41 -15 -33 -15 -24 C-19 -25 -23 -27 -24 -30Z" fill="#f6f7fb"/><path d="M-8 -12 C2 -9 14 -12 20 -20 C12 -15 0 -14 -8 -12Z" fill="#3a4257"/>`);
const M_HEAD = part('mhead', -16, -24, 56, 34, `<path d="M15 -12 L37 -5 L15 0Z" fill="#dfe6ee" stroke="#39424f" stroke-width="1.500" stroke-linejoin="round"/><path d="M28 -8 L37 -5 L28 -2.500Z" fill="#39424f"/><circle cx="4" cy="-8" r="13.500" fill="#1d2230" stroke="${ME}" stroke-width="1.700"/><path d="M-9 -4 C-11 -12 -7 -19 -1 -21 C-5 -14 -5 -8 -3 -1 C-6 -1 -8 -2 -9 -4Z" fill="#f6f7fb"/><circle cx="9" cy="-11" r="4.200" fill="#d9662a"/><circle cx="9.800" cy="-11" r="2.200" fill="#160d06"/><circle cx="10.600" cy="-12" r=".9" fill="#fff"/>`);
const M_WING = part('mwing', -34, -10, 46, 34, `<path d="M4 -5 C-10 -7 -26 4 -31 18 C-15 20 0 13 7 2Z" fill="#1d2230" stroke="${ME}" stroke-width="1.700" stroke-linejoin="round"/><path d="M-4 1 C-13 5 -20 10 -25 15 C-16 14 -8 10 -1 5Z" fill="#f6f7fb"/>`);
const M_FLAP = part('mflap', -26, -64, 42, 72, `<path d="M-8 3 C-19 -14 -21 -40 -11 -60 C-4 -56 2 -50 6 -40 C11 -26 11 -10 8 3Z" fill="#1d2230" stroke="${ME}" stroke-width="1.700" stroke-linejoin="round"/><path d="M-6 -4 C-11 -12 -12 -22 -9 -30 C-2 -24 2 -14 2 -4Z" fill="#f6f7fb"/><path d="M-9 -44 L-4 -36 M-3 -50 L1 -40" stroke="#454e63" stroke-width="1.600" stroke-linecap="round"/>`);
const MAG_ALL: readonly Part[] = [M_TAIL, M_BODY, M_HEAD, M_WING, M_FLAP];
interface MagO { hop?: number; head?: number; fly?: number; flap?: number; tilt?: number; held?: () => void; legs?: number; dangle?: number }
/** `fly` 0 on its feet to 1 on the wing; `flap` is the wingbeat's phase; `dangle`: its legs hanging and paddling, when something carries it */
const magpie = (s: Stage, o: MagO): void => {
  const g = s.g, fly = o.fly ?? 0, hop = o.hop ?? 0, w = sin(o.flap ?? 0), dg = o.dangle ?? 0;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const tuck = fly * 8 + hop * 5 - dg * 5, lg = o.legs ?? 0;
  for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? '#39424f' : ME; g.lineWidth = pass ? 2.6 : 4.6; g.beginPath(); for (const [x, d] of [[-3, -1], [8, 1]] as const) { const fx0 = x + lg * d * 6 + dg * d * 3 * sin((o.flap ?? 0) * 0.6 + d); g.moveTo(x, -16); g.lineTo(fx0, -tuck); g.moveTo(fx0 - 5, -tuck); g.lineTo(fx0 + 7, -tuck + dg * 3); } g.stroke(); }
  at(g, 0, 0, (o.tilt ?? 0) - fly * 0.18, () => {
    if (fly > 0.3) put(s, M_FLAP, -2, -40, -0.75 + w * 1.25, 0.92);
    put(s, M_TAIL, 0, 0, fly * 0.2); put(s, M_BODY);
    at(g, 14, -40, o.head ?? 0, () => { if (o.held) at(g, 34, -5, 0, o.held); put(s, M_HEAD); });
    if (fly > 0.3) put(s, M_FLAP, 3, -37, -0.45 + w * 1.35); else put(s, M_WING, 4, -38, hop * -0.5);
  });
};

/* ================================================================== *
 * 2. Special delivery
 *    A hot-air balloon made of a great red bauble comes up from the bottom edge into the right-hand side of the picture, a quokka in its basket, waving.
 *    It stops, ducks down, and lets a small present down over the side on a ribbon, where it bobs. A magpie flies in from the right, hovers, takes the bow in its beak
 *    and carries the present away, its ribbon streaming; the balloon, lighter, bobs up, the quokka waves it off, and then the balloon goes on up behind the garland.
 *    Touch the balloon: it wobbles like a jelly and the quokka ducks. Touch the present: it spins on its ribbon. Touch the magpie: it jumps in the air.
 * ================================================================== */
const BL = { UP: 4000, DUCK: 4050, DOWN: 4900, IN: 5300, GRAB: 7050, LIFT: 9700, MS: 13000, L: 104, QZ: 0.66, MZ: 0.8 } as const;
const BAUBLE = part('bauble', -66, -90, 132, 156, `<defs><radialGradient id="b" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#ff7482"/><stop offset=".5" stop-color="#e02b3f"/><stop offset="1" stop-color="#9c1426"/></radialGradient></defs><path d="M-5.500 -72 C-6 -86 6 -86 5.500 -72" stroke="${OUTL}" stroke-width="6" fill="none"/><path d="M-5.500 -72 C-6 -86 6 -86 5.500 -72" stroke="#ffd23f" stroke-width="2.600" fill="none"/><rect x="-10" y="-74" width="20" height="17" rx="3" fill="#ffd23f" stroke="${OUTL}" stroke-width="2.200"/><path d="M-5 -71 V-60 M0 -71 V-60 M5 -71 V-60" stroke="#c98f00" stroke-width="1.500"/><circle r="60" fill="url(#b)" stroke="${OUTL}" stroke-width="2.600"/><path d="M-59.300 -6 Q0 14 59.300 -6 L57 16 Q0 40 -57 16Z" fill="#fff8e8"/><path d="M-55 6 L-41 17 L-27 11 L-13 23 L0 15 L13 23 L27 11 L41 17 L55 6" stroke="#1fae6a" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/><g fill="#ffd23f" stroke="#a8172c" stroke-width="1"><circle cx="10" cy="-33" r="4.600"/><circle cx="38" cy="-25" r="4.200"/><circle cx="-18" cy="-29" r="4.400"/><circle cx="-30" cy="39" r="4.200"/><circle cx="0" cy="47" r="4.600"/><circle cx="30" cy="39" r="4.200"/></g><path d="M-45 -21 C-41 -37 -29 -47 -15 -51" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".8"/><circle cx="-47" cy="-8" r="3" fill="#fff" opacity=".8"/>`);
const BASKET = part('basket', -38, -10, 76, 58, `<path d="M-30 0 L-25 38 C-24 43.500 24 43.500 25 38 L30 0Z" fill="#d9a05c" stroke="${OUTL}" stroke-width="2.200" stroke-linejoin="round"/><path d="M-27.500 13 H27.500 M-26 25 H26 M-18 3 L-16 40 M-6 3 L-5 41 M6 3 L5 41 M18 3 L16 40" stroke="#a8743a" stroke-width="2" fill="none"/><rect x="-33" y="-5.500" width="66" height="9.500" rx="4.700" fill="#f0c48a" stroke="${OUTL}" stroke-width="2.200"/><path d="M0 21 L-11 14 V28Z M0 21 L11 14 V28Z" fill="#e63946" stroke="${OUTL}" stroke-width="1.600" stroke-linejoin="round"/><circle cx="0" cy="21" r="3.500" fill="#ffd23f" stroke="${OUTL}" stroke-width="1.400"/>`);
/** a small present, hanging from the knot of its bow */
const PRES = part('pres', -19, -7, 38, 43, `<rect x="-14.500" y="8" width="29" height="24" rx="2.500" fill="#2f8dff" stroke="${OUTL}" stroke-width="2.100"/><rect x="7" y="9.500" width="6" height="21" rx="1.500" fill="#1565c9" opacity=".6"/><g fill="#cfe6ff"><circle cx="-9" cy="14" r="1.700"/><circle cx="-8" cy="26" r="1.700"/><circle cx="9" cy="24" r="1.500"/></g><rect x="-3.700" y="8.500" width="7.400" height="23" fill="#ffd23f"/><path d="M-13.500 19.500 H13.500" stroke="#ffd23f" stroke-width="5"/><path d="M0 7 C-5 -4 -17 -3 -15 4.500 C-14 10 -5 9.500 0 7Z M0 7 C5 -4 17 -3 15 4.500 C14 10 5 9.500 0 7Z" fill="#ffd23f" stroke="${OUTL}" stroke-width="1.700" stroke-linejoin="round"/><circle cx="0" cy="6.500" r="3.300" fill="#ffb800" stroke="${OUTL}" stroke-width="1.500"/>`);
/** where the balloon (the middle of its bauble) is */
const balAt = (t: number, W: number, H: number): [number, number] => {
  const u = seg(t, 0, BL.UP), e = 1 - (1 - u) ** 2.3, v = seg(t, BL.LIFT, BL.MS - 150);
  return [mix(W * 0.752, W * 0.795, io(u)) + 16 * sin(u * 6.5) * (1 - u) + 7 * sin(t / 1900) * u + 24 * sin(v * 5) * v,
    mix(H + 110, H * 0.36, e) + 5 * sin(t / 780) * u + 10 * hump(seg(t, BL.LIFT - 450, BL.LIFT + 100)) - 14 * boing(t, BL.GRAB, 0.011, 0.004) - 900 * v * v * (0.6 + 0.4 * v)];
};
interface Bal { fx: Fx[]; prev: number; tb: number; tp: number; tm: number; hx: number; hy: number; bX: number; bY: number; pX: number; pY: number; mX: number; mY: number }
const balloon = act<Bal>({
  id: 'xs-balloon', kind: 'xmas', days: ['xmas'], modes: ['art'], ms: BL.MS, weight: 1.2, phone: false,
  start: (s) => { warm(s, [...QUOK_ALL, ...MAG_ALL, BAUBLE, BASKET, PRES]); reseed(); return { fx: [], prev: -1, tb: -1e9, tp: -1e9, tm: -1e9, hx: NaN, hy: 0, bX: NaN, bY: 0, pX: NaN, pY: 0, mX: NaN, mY: 0 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), k = s.k, W = s.w / k, H = s.h / k, was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { UP, DUCK, DOWN, IN, GRAB, LIFT, L, QZ, MZ } = BL; st.prev = t;
    g.scale(k, k);
    const [bx, by] = balAt(t, W, H), vx = (bx - balAt(t - 120, W, H)[0]) / 120, vy = (by - balAt(t - 120, W, H)[1]) / 120;
    // the basket hangs behind the bauble's way; a touch sets the lot wobbling
    const phi = cl(-vx * 3.4, -0.3, 0.3) + 0.03 * sin(t / 640) + ring(t, st.tb, 0.012, 0.003) * 0.13 + ring(t, GRAB, 0.01, 0.0026) * 0.07, jelly = ring(t, st.tb, 0.032, 0.006) * 0.11 + 0.012 * sin(t / 500);
    st.bX = bx; st.bY = by + 30;
    const [rx, ry] = turned(33, L - 3, phi), ax = bx + rx, ay = by + ry;
    // the present: down on its ribbon from the basket's side, then in the magpie's beak
    const len = 4 + 88 * io(seg(t, DOWN, DOWN + 850)) + 11 * ring(t, DOWN + 850, 0.014, 0.0028) + 5 * ring(t, st.tp, 0.02, 0.004), psi = cl(-vx * 5, -0.5, 0.5) + 0.07 * sin(t / 560) + ring(t, st.tp, 0.011, 0.0025) * 0.75 + ring(t, DOWN + 300, 0.008, 0.002) * 0.16;
    const hx0 = ax + len * sin(psi), hy0 = ay + len * cos(psi);
    // the magpie: in from the right in a swoop to the bow, a moment under the weight, round, and away to the right
    if (on(GRAB) || (t >= GRAB && isNaN(st.hx))) { st.hx = hx0 + 31.4; st.hy = hy0 + 34.4; fx(F, STAR, hx0, hy0, 5, 200, GOLD, { life: 0.7, r: 5.5 }); }
    const u = seg(t, IN, GRAB - 120), go = seg(t, GRAB + 520, GRAB + 2700), jump = 26 * hump(seg(t - st.tm, 0, 420));
    const mgx = t < GRAB ? mix(W + 90, hx0 + 31.4, outE(u)) : st.hx + (W + 150 - st.hx) * (0.25 * go + 0.75 * go * go), mgy = (t < GRAB ? mix(H * 0.5, hy0 + 34.4, io(u)) + 52 * hump(u) * (1 - u) : st.hy + 12 * hump(seg(t, GRAB, GRAB + 520)) - 90 * io(go) + 9 * sin(go * 9)) + 3.5 * sin(t / 150) - jump;
    const face = t < GRAB + 250 ? -1 : -cos(PI * io(seg(t, GRAB + 250, GRAB + 560))), mvx = t < GRAB ? -1 + u : go * 1.4;
    const bkx = mgx + face * 31.4, bky = mgy - 42.4, psi2 = cl(-face * go * 0.5, -0.6, 0.6) + ring(t, GRAB, 0.012, 0.003) * 0.4 + ring(t, st.tp, 0.011, 0.0025) * 0.6;
    const held = t >= GRAB, ptx = held ? bkx + 8 * sin(psi2) : hx0, pty = held ? bky + 8 * cos(psi2) : hy0, prot = held ? -psi2 : -psi, seen = t > DUCK + 420;
    st.pX = seen && ptx < W + 30 ? ptx : NaN; st.pY = pty + 18; st.mX = t > IN + 300 && mgx < W + 20 ? mgx : NaN; st.mY = mgy - 30;

    /* ---- the bauble, the strings, the quokka and its basket ---- */
    if (by > -280) {
      at(g, bx, by, phi * 0.5, () => put(s, BAUBLE), 1 + jelly, 1 - jelly);
      at(g, bx, by, phi, () => {
        cord(g, '#f6dcae', 1.5, () => { for (const [x0, y0, x1] of [[-40, 44, -30], [-17, 57, -11], [17, 57, 11], [40, 44, 30]] as const) { g.moveTo(x0, y0); g.lineTo(x1, L - 3); } }, 1.1);
        // two little baubles under the basket, for ballast: they swing late
        for (const [x, c, ph] of [[-21, '#ffd23f', 0], [20, '#1fae6a', 1.3]] as const) { const a = -phi * 1.6 + 0.2 * sin(t / 420 + ph) + cl(vx * 6, -0.5, 0.5) + ring(t, st.tb, 0.016, 0.003) * 0.5, ex = x + 17 * sin(a), ey = L + 40 + 17 * cos(a);
          cord(g, '#f6dcae', 1.3, () => { g.moveTo(x, L + 39); g.lineTo(ex, ey); }, 1); g.fillStyle = c; g.strokeStyle = OUTL; g.lineWidth = 1.8; g.beginPath(); g.arc(ex, ey + 6, 6.6, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex - 2, ey + 4, 1.7, 0, TAU); g.fill(); }
        const wave = hold(t, 1300, 1700, 3500, 3900) + hold(t, GRAB + 500, GRAB + 850, GRAB + 2300, GRAB + 2700), whee = seg(t, LIFT - 250, LIFT + 200), tapped = hump(seg(t - st.tb, 0, 620));
        const duck = hold(t, DUCK, DUCK + 300, DUCK + 480, DUCK + 800) + 0.8 * tapped, lower = hold(t, DOWN - 150, DOWN + 300, GRAB - 100, GRAB + 400), glad = t - st.tb < 900 || whee > 0.5;
        g.save(); g.beginPath(); g.rect(-80, L - 170, 160, 208); g.clip();
        at(g, 3 + 5 * lower, L + 22 + 50 * duck - 3 * whee, 0, () => quok(s, t, { bust: true, lean: 0.14 * lower - 0.06 * whee, head: 0.2 * lower - 0.1 * whee + 0.06 * sin(t / 700), look: lower + (t > GRAB ? 1 - seg(t, GRAB + 2500, GRAB + 2900) : 0) * (1 - lower), happy: glad, mouth: 0.25 + 0.5 * wave + 0.7 * whee,
          ear: cl(vy * 5, -0.7, 0.9) + 0.3 * sin(t / 140) * wave + ring(t, DUCK + 800, 0.02, 0.004) * 0.5, armN: mix(0.25, 2.2 + 0.4 * sin(t / 100), max(wave, whee)), armF: mix(-0.3, -2.2 - 0.4 * sin(t / 100 + 1), whee), long: 1 + 0.45 * max(wave, whee) }), QZ);
        g.restore();
        put(s, BASKET, 0, L);
      });
    }
    /* ---- the present and its ribbon ---- */
    if (on(LIFT + 250)) { const [cxx, cyy] = turned(0, L - 14, phi); fx(F, CONF, bx + cxx, by + cyy, 14, 300, PAPER, { fan: 1.2, life: 1.5, r: 5 }); fx(F, STAR, bx + cxx, by + cyy, 5, 260, GOLD, { fan: 1.2, life: 0.9, r: 5.5 }); }
    if (seen && ptx < W + 60) {
      if (!held) cord(g, '#e63946', 2.6, () => { g.moveTo(ax, ay); g.quadraticCurveTo((ax + hx0) / 2 - sin(psi) * 5, (ay + hy0) / 2, hx0, hy0); }, 1.3);
      else { const out = io(seg(t, GRAB, GRAB + 440)), n = mix(len, 64, out), ang = -PI / 2 - (PI - 0.4 - 0.3 * go) * out, dx = cos(ang), dy = sin(ang); // let go: it swings over and down, and streams behind the present
        cord(g, '#e63946', 2.6, () => { g.moveTo(ptx, pty); for (let j = 1; j <= 6; j++) { const q = j / 6, wv = 6 * q * sin(t / 70 - q * 5) * out, bend = 10 * sin(out * PI) * q * q; g.lineTo(ptx + dx * n * q - dy * wv, pty + dy * n * q + dx * wv + bend); } }, 1.3); }
      put(s, PRES, ptx, pty, prot);
    }
    /* ---- the magpie ---- */
    if (t > IN && mgx < W + 110) at(g, mgx, mgy, 0, () => magpie(s, { fly: 1, flap: t / (t < GRAB + 520 ? 50 : 62), tilt: -0.1 * mvx * (t < GRAB ? 1 : 0) - 0.12 * go, head: t < GRAB ? 0.25 * (1 - u) : 0.1 }), face * MZ, MZ);
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const k = s.k, X = x / k, Y = y / k;
    if (!isNaN(st.pX) && t - st.tp > 500 && near(X, Y, st.pX, st.pY, 42)) { st.tp = t; s.sound('jingle'); fx(st.fx, STAR, st.pX, st.pY, 5, 200, GOLD, { life: 0.7, r: 5.5 }); return true; }
    if (!isNaN(st.mX) && t - st.tm > 600 && near(X, Y, st.mX, st.mY, 48)) { st.tm = t; s.sound('pop'); fx(st.fx, SPARK, st.mX, st.mY, 5, 170, ['#fff', '#ffe98a'], { life: 0.6, r: 6 }); return true; }
    if (!isNaN(st.bX) && t - st.tb > 700 && (near(X, Y, st.bX, st.bY - 30, 74) || near(X, Y, st.bX, st.bY + 90, 56))) { st.tb = t; s.sound('found'); fx(st.fx, STAR, st.bX, st.bY - 30, 6, 260, GOLD, { life: 0.8, r: 6 }); return true; }
    return false;
  },
});

/* ================================================================== *
 * 3. Bubbles
 *    A small red pail of soapy water comes up at the bottom edge and a magpie hops up beside it with a bubble wand in its beak.
 *    It dips the wand and swings its head: bubbles stream off and wander up the right-hand side of the picture, each with a small rainbow in it, and pop one by one.
 *    Again; and then a third dip, lifted slowly, and one bubble grows and grows until it floats off with the wand, and the magpie on the end of the wand, legs paddling.
 *    It pops. The magpie hangs there a moment, drops, lands with a bump, shakes the soap off, and hops away after its pail.
 *    Touch a bubble: it pops, with sparkles (the great one too, which sets the magpie down early). Touch the magpie: it hops.
 * ================================================================== */
const BB = { D1: 1300, D2: 3500, D3: 5700, GROW: 6350, LIFT: 8200, POP: 9750, OUT: 11300, MS: 12600, N: 14, Z: 1.15, R: 54, POTX: 75 } as const;
const POT = part('pot', -26, -46, 52, 52, `<g fill="#fff" stroke="${OUTL}" stroke-width="1.700"><circle cx="-9" cy="-33" r="5.200"/><circle cx="11" cy="-33" r="4.600"/><circle cx="2" cy="-36" r="6.200"/></g><path d="M-19 -26 L-15 -2 C-14 2.500 14 2.500 15 -2 L19 -26Z" fill="#e63946" stroke="${OUTL}" stroke-width="2.200" stroke-linejoin="round"/><path d="M8 -25 H17.500 L14 -2 C13.500 0 9 .800 6 1Z" fill="#a8172c" opacity=".5"/><path d="M-15.500 -13 H16" stroke="#fff" stroke-width="3.400" opacity=".92"/><path d="M-13 -21 L-11 -5" stroke="#ff9aa5" stroke-width="2.400" stroke-linecap="round"/><rect x="-22" y="-31" width="44" height="8.500" rx="4.200" fill="#fff" stroke="${OUTL}" stroke-width="2"/>`);
/** a soap bubble: a dark line and a light one round it, a small rainbow inside, two glints. `wob` squashes it */
const RAINBOW = ['#ff5d7a', '#ffd23f', '#4fd1ff'] as const;
const bubble = (g: G, x: number, y: number, r: number, wob: number): void => {
  const rx = r * (1 + wob), ry = r * (1 - wob), lw = max(2, r * 0.06);
  g.lineCap = 'round'; g.globalAlpha = 0.7; g.strokeStyle = OUTL; g.lineWidth = lw + 2.6; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.stroke();
  g.globalAlpha = 1; g.strokeStyle = '#effbff'; g.lineWidth = lw; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.stroke();
  g.lineWidth = max(1.9, r * 0.085); for (let j = 0; j < 3; j++) { g.strokeStyle = RAINBOW[j]; g.beginPath(); g.arc(x, y, r * (0.8 - j * 0.115) - (r < 22 ? j * 0.6 : 0), PI * 1.04, PI * 1.46); g.stroke(); }
  g.strokeStyle = '#fff'; g.lineWidth = max(1.3, r * 0.07); g.beginPath(); g.arc(x, y, r * 0.76, 0.3, 0.95); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - r * 0.2, y - r * 0.5, r * 0.17, r * 0.09, -0.5, 0, TAU); g.fill();
};
/** a bubble that has just burst: a ring of short strokes, opening */
const burst = (g: G, x: number, y: number, r: number, u: number): void => {
  g.lineCap = 'round'; g.globalAlpha = 1 - u; for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? '#effbff' : OUTL; g.lineWidth = pass ? 2 : 4; g.beginPath(); for (let j = 0; j < 8; j++) { const a = j * (TAU / 8) + 0.3, r0 = r * (0.85 + 0.5 * u), r1 = r0 + 3 + r * 0.22; g.moveTo(x + cos(a) * r0, y + sin(a) * r0); g.lineTo(x + cos(a) * r1, y + sin(a) * r1); } g.stroke(); }
  g.globalAlpha = 1;
};
interface Bub { fx: Fx[]; prev: number; big: number; d4: number; th: number; bx: number[]; by: number[]; pop: number[]; cx: number[]; cy: number[]; par: number[][]; mX: number; mY: number; gX: number; gY: number; gR: number }
const bubbles = act<Bub>({
  id: 'xs-bubbles', kind: 'xmas', days: ['xmas'], modes: ['art'], ms: BB.MS, weight: 1.2, phone: false,
  start: (s) => {
    warm(s, [...MAG_ALL, POT]); reseed(); const W = s.w / s.k, par: number[][] = [], pop: number[] = [], nan: number[] = [];
    // each small bubble: when it is born, how big, how long it lasts, the lane it wanders to, how fast up, how wide and quick its wander, where in the wander it starts
    // (the last four wait for an encore: if the great bubble is burst while it is still growing, the magpie dips once more)
    for (let i = 0; i < BB.N; i++) { const b = i >= 10 ? 1e9 : (i < 5 ? BB.D1 : BB.D2) + 560 + 72 * (i % 5); par.push([b, rnd(12, 25), rnd(3300, 6100), W * rnd(0.75, 0.9), rnd(70, 135), rnd(8, 20), rnd(2.1, 3.7), rnd(0, TAU)]); pop.push(b + par[i][2]); nan.push(NaN); }
    return { fx: [], prev: -1, big: 1e9, d4: 1e9, th: -1e9, bx: [...nan], by: [...nan], pop, cx: [...nan], cy: [...nan], par, mX: NaN, mY: 0, gX: NaN, gY: 0, gR: 0 };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), k = s.k, W = s.w / k, H = s.h / k, was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { D1, D2, D3, GROW, LIFT, POP, OUT, N, Z, R, POTX } = BB; st.prev = t;
    g.scale(k, k);
    const x0 = W * 0.652, y0 = H - 6, popT = min(POP, st.big), tau = t - popT;
    // how high the great bubble has carried it; after the pop a moment hanging, then the drop
    const liftAt = (T: number): number => 98 * io(seg(T, LIFT, LIFT + 1450)), h0 = popT > LIFT ? liftAt(popT) : 0, fallT = 150 + Math.sqrt((2 * h0) / 0.0022), landT = popT + fallT;
    const up = t < popT ? liftAt(t) + (t > LIFT ? 3 * sin(t / 170) * seg(t, LIFT, LIFT + 500) : 0) : tau < 150 ? h0 + 2 * sin(tau / 12) : max(0, h0 - 0.0011 * (tau - 150) ** 2);
    // in over the edge with a hop, and out the same way
    const uin = seg(t, 250, 900), jin = t < 900 ? 110 * (1 - uin) - 62 * sin(uin * PI) : 0, uo = seg(t, OUT + 220, OUT + 900), jout = t > OUT + 220 ? -46 * sin(min(1, uo * 1.6) * PI * 0.5) * (1 - seg(uo, 0.62, 1)) + 190 * inE(seg(uo, 0.45, 1)) : 0;
    const startle = h0 === 0 && tau >= 0 ? hump(seg(tau, 0, 340)) : 0, hop = hump(seg(t - st.th, 0, 360)), hang = t < popT ? io(seg(t, LIFT, LIFT + 420)) : 1 - seg(tau, 0, 180);
    const mx = x0 + 0.3 * up + 30 * io(uo) + 30 * hang * (t >= LIFT ? 1 : 0), my = y0 + jin + jout - up - 16 * startle - 20 * hop;
    const air = t < 900 ? 1 - seg(t, 800, 900) : up > 0.5 || t < landT && tau >= 0 && h0 > 0 ? 1 : uo > 0 ? seg(uo, 0, 0.15) : 0;
    const crouch = hump(seg(t, OUT, OUT + 260)) * 0.14 + (h0 > 0 ? ring(t, landT, 0.03, 0.008) * 0.13 : 0) + ring(t, 900, 0.03, 0.008) * 0.1;
    // the head: down into the pail, up and back in a swing, three times; the third time it comes up slowly and stays
    let hr = -0.12 + 0.07 * sin(t / 640), tl = 0;
    for (const D of [D1, D2, st.d4]) { const a = io(seg(t, D, D + 300)), b = io(seg(t, D + 480, D + 950)), c = io(seg(t, D + 1050, D + 1600)); hr += (0.4 - hr) * a * (1 - b) + (-0.74 - hr) * b * (1 - c); tl += 0.1 * a * (1 - b) - 0.1 * b * (1 - c); }
    { const a = io(seg(t, D3, D3 + 300)), b = io(seg(t, D3 + 520, D3 + 1000)), grow = seg(t, GROW, LIFT); hr += (0.4 - hr) * a * (1 - b) + (-0.16 - 0.12 * grow - hr) * b * (1 - io(seg(t, landT, landT + 300))); tl += 0.1 * a * (1 - b) - 0.07 * grow * (t < popT ? 1 : 0); }
    hr += -0.34 * hang * (t >= LIFT ? 1 : 0) + ring(t, (h0 > 0 ? landT : popT) + 160, 0.05, 0.0042) * 0.55 * (tau >= 0 ? 1 : 0) - 0.3 * hop + 0.25 * seg(uo, 0.3, 0.7);
    tl += -0.42 * hang * (t >= LIFT ? 1 : 0) + (tau >= 150 && t < landT ? 0.12 : 0) + 0.5 * seg(uo, 0.4, 0.9);
    const fly = cl(air), te = tl - 0.18 * fly, hd = turned(60, -8, hr), rg = turned(14 + hd[0], -40 + hd[1], te), rgx = mx + rg[0] * Z, rgy = my + rg[1] * Z;
    st.mX = t > 900 && t < OUT + 400 ? mx + 6 : NaN; st.mY = my - 36;

    /* ---- the small bubbles ---- */
    for (let i = 0; i < N; i++) {
      const p = st.par[i]; if (on(p[0])) { st.bx[i] = rgx; st.by[i] = rgy; }
      st.cx[i] = NaN; if (isNaN(st.bx[i]) || t < p[0]) continue;
      const a = (t - p[0]) / 1000, x = st.bx[i] + (p[3] - st.bx[i]) * (1 - exp(-a / 1.15)) + p[5] * sin(a * p[6] + p[7]) * min(1, a * 1.4), y = st.by[i] - p[4] * (a - 0.5 * (1 - exp(-a / 0.5))), r = p[1] * (0.35 + 0.65 * outE(seg(a, 0, 0.3)));
      if (t < st.pop[i] && y < H * 0.2) st.pop[i] = t;
      if (was < st.pop[i] && t >= st.pop[i]) { fx(F, DROP, x, y, 4, 150, SOAP, { life: 0.45, r: 2.6 }); fx(F, SPARK, x, y, 3, 90, ['#fff', '#ffe98a', '#bfe9ff'], { life: 0.6, r: 5 }); }
      if (t >= st.pop[i]) { const u = (t - st.pop[i]) / 230; if (u < 1) burst(g, x, y, r, u); continue; }
      st.cx[i] = x; st.cy[i] = y; bubble(g, x, y, r, 0.06 * sin(a * 5.3 + p[7]));
    }

    /* ---- the pail, behind the wand; the magpie; the pail's front ---- */
    const potUp = 70 * (1 - over(seg(t, 0, 480))) + 80 * inE(seg(t, OUT + 760, OUT + 1250)) - 9 * hump(seg(t, OUT + 560, OUT + 800)), potX = x0 + POTX * Z, potR = ring(t, 480, 0.03, 0.007) * 0.1 + ring(t, OUT + 560, 0.04, 0.008) * 0.12;
    if (my < H + 120) at(g, mx, my, 0, () => magpie(s, { fly, flap: t / (tau >= 0 && t < landT ? 38 : 56), tilt: tl, head: hr, dangle: hang * (t >= LIFT ? 1 : 0), hop: startle + hop + (t > LIFT - 600 && t < LIFT ? 0.5 * hump(seg(t, LIFT - 600, LIFT)) : 0),
      held: () => { cord(g, '#ff7ac0', 2.6, () => { g.moveTo(-4, 0.5); g.lineTo(17, -2); }, 1.3); g.strokeStyle = OUTL; g.lineWidth = 5.2; g.beginPath(); g.arc(26, -3, 8.4, 0, TAU); g.stroke(); g.strokeStyle = '#7ad7ff'; g.lineWidth = 2.4; g.beginPath(); g.arc(26, -3, 8.4, 0, TAU); g.stroke(); } }), Z * (1 + crouch), Z * (1 - crouch));
    if (potUp < 78) put(s, POT, potX, y0 + potUp, potR, 1.05);

    /* ---- the great bubble: grown on the wand, off with it, and gone ---- */
    const grow = seg(t, GROW, LIFT), bigR = R * (1 - (1 - grow) ** 2.2) * (1 + 0.025 * sin(t / 95) * (1 - 0.5 * grow)), tip = io(seg(t, LIFT - 200, LIFT + 500)), dxn = mix(0.86, 0.34, tip), dyn = mix(-0.42, -0.94, tip), dn = hypot(dxn, dyn);
    const gx = rgx + (dxn / dn) * (bigR + 4), gy = rgy + (dyn / dn) * (bigR + 4);
    if (on(popT)) { fx(F, DROP, gx, gy, 14, 330, SOAP, { life: 0.6, r: 3.6 }); fx(F, SPARK, gx, gy, 9, 230, ['#fff', '#ffe98a', '#bfe9ff', '#ffc9de'], { life: 0.8, r: 7 }); }
    if (h0 > 0 && on(landT)) fx(F, DROP, mx, y0 - 8, 6, 190, SOAP, { fan: 1.2, life: 0.45, r: 2.8 });
    if (on((h0 > 0 ? landT : popT) + 260)) fx(F, DROP, mx + 24 * Z, my - 48 * Z, 8, 230, SOAP, { fan: 1.4, life: 0.5, r: 2.8 });
    st.gX = NaN; if (t > GROW + 60 && t < popT && bigR > 3) { st.gX = gx; st.gY = gy; st.gR = bigR; bubble(g, gx, gy, bigR, 0.035 * sin(t / 130) + 0.05 * hump(seg(t, LIFT - 150, LIFT + 450))); }
    else if (tau >= 0 && tau < 260) burst(g, gx, gy, R, tau / 260);
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const k = s.k, X = x / k, Y = y / k;
    if (!isNaN(st.gX) && st.gR > 14 && t < st.big && near(X, Y, st.gX, st.gY, st.gR + 12)) {
      st.big = t; s.sound('pop');
      if (t < BB.LIFT) { st.d4 = t + 900; for (let i = 10; i < BB.N; i++) { st.par[i][0] = st.d4 + 560 + 72 * (i - 10); st.pop[i] = st.par[i][0] + st.par[i][2]; } }
      return true;
    }
    let best = -1, bd = 1e9; for (let i = 0; i < BB.N; i++) { if (isNaN(st.cx[i])) continue; const d = hypot(X - st.cx[i], Y - st.cy[i]) - st.par[i][1]; if (d < 26 && d < bd) { bd = d; best = i; } }
    if (best >= 0) { st.pop[best] = t; s.sound('pop'); return true; }
    if (!isNaN(st.mX) && t - st.th > 600 && t < BB.LIFT - 100 && near(X, Y, st.mX, st.mY, 52)) { st.th = t; s.sound('found'); fx(st.fx, STAR, st.mX, st.mY - 20, 4, 180, GOLD, { life: 0.6, r: 5 }); return true; }
    return false;
  },
});

/* ================================================================== *
 * 4. The new kite
 *    A quokka jumps up onto the bottom edge with its Christmas present held high: a kite. It runs, lets go, and the kite climbs into the right-hand side of the picture
 *    and flies a figure of eight there, its tail of bows trailing after it. Then a gust: the kite leaps, the string goes tight, the quokka digs its heels in,
 *    and is carried off its feet, kicking, ears flying, before it is set down again with a bump. The kite loops the loop for joy; the quokka waves,
 *    hops down off the edge, and the kite is pulled down after it, the last bow last.
 *    Touch the kite: it loops the loop. Touch the quokka: it jumps.
 * ================================================================== */
const KT = { RUN: 1100, REL: 1250, FIG: 3300, GUST: 6800, UP: 7400, DOWN: 9000, LOOP: 9350, OUT: 10900, MS: 12900, Z: 0.95, A: 92, B: 70, X0: 0.535, X1: 0.7 } as const;
const KITE = part('kite', -33, -46, 66, 92, `<g stroke="${OUTL}" stroke-width="1.300" stroke-linejoin="round"><path d="M0 -40 L-28 -6 L0 -6Z" fill="#e63946"/><path d="M0 -40 L28 -6 L0 -6Z" fill="#ffd23f"/><path d="M-28 -6 L0 40 L0 -6Z" fill="#1fae6a"/><path d="M28 -6 L0 40 L0 -6Z" fill="#2f8dff"/></g><path d="M0 -40 L28 -6 L0 40 L-28 -6Z" fill="none" stroke="${OUTL}" stroke-width="2.600" stroke-linejoin="round"/><path d="M-5 -30 L-20 -11" stroke="#ff9aa5" stroke-width="2.600" stroke-linecap="round"/><path d="M0 -13.500 l2.200 4.600 5 .700 -3.600 3.500 .850 5 -4.450 -2.350 -4.450 2.350 .850 -5 -3.600 -3.500 5 -.700z" fill="#fff" stroke="${OUTL}" stroke-width="1.400" stroke-linejoin="round"/>`);
const BOWS = ['#ff4d5e', '#ffd23f', '#1fae6a', '#2f8dff', '#ff7ac0', '#ffffff'] as const;
/** where the quokka's feet are along the edge */
const kiteQx = (t: number, W: number): number => W * (KT.X0 + (KT.X1 - KT.X0) * io(seg(t, KT.RUN, KT.FIG)));
/** how far round a loop the kite is at t: the one it does for joy, and one for a touch at `tk` */
const kiteLoop = (t: number, tk: number): number => TAU * (io(seg(t, KT.LOOP, KT.LOOP + 1050)) + io(seg(t, tk, tk + 950)));
/** where the kite (its middle) is: held up, up along a curve as the string pays out, a figure of eight, the gust, a loop, and down after the quokka */
const kitePos = (t: number, W: number, H: number, tk: number): [number, number] => {
  const { REL, FIG, GUST, OUT, A, B } = KT, cx = W * 0.815, cy = H * 0.43; let x = cx, y = cy;
  if (t < FIG) { const q = seg(t, REL, FIG), u = (q + io(q)) / 2, ax = W * KT.X0 - 30, ay = H - 114, bx = W * 0.715, by = H * 0.83; x = (1 - u) ** 2 * ax + 2 * u * (1 - u) * bx + u * u * cx; y = (1 - u) ** 2 * ay + 2 * u * (1 - u) * by + u * u * cy; }
  else if (t < GUST) { const th = (TAU * (t - FIG)) / (GUST - FIG); x = cx + A * sin(th); y = cy - B * sin(2 * th); }
  const gu = hold(t, GUST, GUST + 620, 8450, 9250); x += 22 * gu + 2 * sin(t / 47) * gu; y -= 150 * gu + 12 * ring(t, GUST + 620, 0.02, 0.004);
  for (const T of [KT.LOOP, tk]) { const ph = TAU * io(seg(t, T, T + (T === tk ? 950 : 1050))); if (ph > 0 && ph < TAU) { x += 48 * sin(ph); y -= 48 * (1 - cos(ph)); } }
  if (t > OUT + 300) { x = mix(x, W * 0.722, io(seg(t, OUT + 300, OUT + 1500))); y = mix(y, H + 150, inE(seg(t, OUT + 300, OUT + 1800))); }
  return [x, y];
};
/** which way up it is: banked into its way across, right round in a loop, nose down at the end */
const kiteRot = (t: number, W: number, H: number, tk: number): number => (t < KT.REL ? 0.3 * (1 - seg(t, KT.REL - 150, KT.REL)) : 0) + cl(((kitePos(t + 40, W, H, tk)[0] - kitePos(t - 40, W, H, tk)[0]) / 80) * 4.4, -0.85, 0.85) * seg(t, KT.REL, KT.REL + 400)
  + kiteLoop(t, tk) + 0.07 * sin(t / 43) * hold(t, KT.GUST, KT.GUST + 620, 8450, 9250) + 0.05 * sin(t / 310) + 2.7 * io(seg(t, KT.OUT + 300, KT.OUT + 1000));
interface Kit { fx: Fx[]; prev: number; tk: number; tq: number; kX: number; kY: number; qX: number; qY: number }
const kite = act<Kit>({
  id: 'xs-kite', kind: 'xmas', days: ['xmas'], modes: ['art'], ms: KT.MS, weight: 1.2, phone: false,
  start: (s) => { warm(s, [...QUOK_ALL, KITE]); reseed(); return { fx: [], prev: -1, tk: -1e9, tq: -1e9, kX: NaN, kY: 0, qX: NaN, qY: 0 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), k = s.k, W = s.w / k, H = s.h / k, was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { RUN, REL, FIG, GUST, UP, DOWN, LOOP, OUT, Z, A } = KT, tk = st.tk; st.prev = t;
    g.scale(k, k);
    const y0 = H - 6, cx = W * 0.815;
    /* ---- the quokka: where it is and how it stands ---- */
    const uin = seg(t, 150, 760), jin = t < 760 ? 130 * (1 - uin) - 64 * sin(uin * PI) : 0, uo = seg(t, OUT + 260, OUT + 940), jout = t > OUT + 260 ? -46 * sin(min(1, uo * 1.6) * PI * 0.5) * (1 - seg(uo, 0.62, 1)) + 200 * inE(seg(uo, 0.45, 1)) : 0;
    const rq = seg(t, RUN, FIG), runs = cl(7 * rq * (1 - rq)), flying = seg(t, FIG - 400, FIG) * (1 - seg(t, OUT, OUT + 300)), brace = seg(t, GUST + 120, UP) * (1 - seg(t, UP, UP + 300));
    const kick = hold(t, UP + 40, UP + 320, DOWN - 320, DOWN - 40), upq = 80 * hold(t, UP, UP + 600, DOWN - 560, DOWN) + 5 * sin(t / 170) * kick, hopq = 30 * hump(seg(t - st.tq, 0, 420)) + 16 * hump(seg(t, DOWN + 420, DOWN + 760));
    const [kx, ky] = kitePos(t, W, H, tk), rot = kiteRot(t, W, H, tk), kxn = cl((kx - cx) / A, -1.3, 1.3);
    const qx = kiteQx(t, W) + 16 * brace + (14 + 16 * sin((t - UP) / 330)) * kick, qy = y0 + jin + jout - upq - hopq;
    const ph = ((kiteQx(t, W) - W * KT.X0) / 10) * (t < FIG ? 1 : 0) + (t >= FIG ? t / 140 : 0), step = max(runs, 0.22 * flying * (1 - kick));
    const lean = 0.17 * runs - flying * (0.09 + 0.09 * kxn) - 0.24 * brace - 0.3 * kick + 0.2 * sin((t - UP) / 330) * kick + 0.12 * seg(uo, 0.4, 1) - 0.1 * hump(seg(t, 760, RUN + 100));
    const land = ring(t, DOWN, 0.03, 0.008) * 0.13 + ring(t, 760, 0.03, 0.008) * 0.1 + hump(seg(t, OUT, OUT + 280)) * 0.1, glad = (t > DOWN + 150 && t < OUT + 200) || t - st.tq < 700, wave = hold(t, DOWN + 500, DOWN + 800, OUT - 100, OUT + 200);
    const o: QkO = { ph, step, lean, head: -0.16 * flying - 0.12 * kick + 0.1 * runs + 0.14 * wave, look: t < FIG ? 0.6 : kxn * 0.8 * (1 - wave), happy: glad, mouth: 0.3 + 0.75 * max(kick, brace) + 0.4 * (glad ? 1 : 0) + 0.2 * runs,
      ear: 0.35 * sin(ph * 2) * runs + kick * (0.7 + 0.3 * sin(t / 85)) + 0.5 * brace + ring(t, DOWN, 0.022, 0.004) * 0.5 - 0.4 * hump(uin), tail: -0.3 * runs + 0.5 * kick + 0.2 * sin(t / 300) * flying, feet: kick + (t < 760 ? hump(uin) : 0) + hump(seg(t - st.tq, 0, 420)) * 0.6,
      armN: mix(2.6, -1.25 - 0.55 * max(kick, brace) + 0.06 * sin(t / 200), io(seg(t, REL, REL + 380))), armF: mix(mix(0.5, -0.95, seg(t, REL, REL + 380)), -2.45 + 0.4 * sin(t / 95), wave) };
    const hl = quokHand(o), hx = qx + hl[0] * Z, hy = qy + hl[1] * Z;
    st.qX = t > 760 && t < OUT + 300 ? qx : NaN; st.qY = qy - 52; st.kX = t > REL && ky < H ? kx : NaN; st.kY = ky;

    /* ---- the kite's tail: six bows, each where the kite's foot was a moment ago, and a little lower ---- */
    const tipX = kx - sin(rot) * 46, tipY = ky + cos(rot) * 46, bx: number[] = [], by: number[] = [];
    for (let j = 0; j < 6; j++) { const tj = t - 46 * (j + 1), [px, py] = kitePos(tj, W, H, tk), r = kiteRot(tj, W, H, tk), d = j + 1; bx.push(px - sin(r) * 46 + 3.5 * sin(t / 210 - j * 0.9) * d * 0.45 - 1.5 * d); by.push(py + cos(r) * 46 + 17 * d + (t < 760 ? jin - (tj < 760 ? 130 * (1 - seg(tj, 150, 760)) - 64 * sin(seg(tj, 150, 760) * PI) : 0) : 0)); }
    const kyy = ky + (t < 760 ? jin : 0), tyy = tipY + (t < 760 ? jin : 0);
    if (kyy < H + 190) {
      cord(g, '#fff', 1.5, () => { g.moveTo(tipX, tyy); for (let j = 0; j < 6; j++) g.lineTo(bx[j], by[j]); }, 1.1);
      g.strokeStyle = OUTL; g.lineWidth = 1.4; g.lineJoin = 'round';
      for (let j = 0; j < 6; j++) { const a = atan2(by[j] - (j ? by[j - 1] : tyy), bx[j] - (j ? bx[j - 1] : tipX)) + 0.35 * sin(t / 120 + j * 1.7), c = cos(a + PI / 2) * 11, sn = sin(a + PI / 2) * 11, ux = cos(a) * 5.8, uy = sin(a) * 5.8;
        g.fillStyle = BOWS[j]; g.beginPath(); g.moveTo(bx[j], by[j]); g.lineTo(bx[j] + c + ux, by[j] + sn + uy); g.lineTo(bx[j] + c - ux, by[j] + sn - uy); g.closePath(); g.moveTo(bx[j], by[j]); g.lineTo(bx[j] - c + ux, by[j] - sn + uy); g.lineTo(bx[j] - c - ux, by[j] - sn - uy); g.closePath(); g.fill(); g.stroke(); }
      put(s, KITE, kx, kyy, rot, 1.15 * (1 + 0.04 * sin(t / 60) * hold(t, GUST, GUST + 620, 8450, 9250)), 1.15);
    }
    /* ---- the string from the quokka's hands, behind it (slack at first, tight in the gust), and the quokka ---- */
    if (t > REL && kyy < H + 60) { const tight = max(kick, brace, seg(t, OUT + 300, OUT + 700)), sag = (16 + 0.06 * hypot(kx - hx, ky - hy)) * (1 - 0.92 * tight) * seg(t, REL, REL + 500);
      cord(g, '#fff', 1.5, () => { g.moveTo(hx, hy); g.quadraticCurveTo((hx + kx) / 2 + sag * 0.5, (hy + ky) / 2 + sag, kx, ky - 4); }, 1.1); }
    if (qy < H + 150) at(g, qx, qy, 0, () => quok(s, t, o), Z * (1 + land), Z * (1 - land));
    if (on(UP)) fx(F, STAR, qx, y0 - 6, 5, 190, GOLD, { fan: 1.3, life: 0.6, r: 5.5 });
    if (on(DOWN)) fx(F, STAR, qx, y0 - 4, 5, 170, GOLD, { fan: 1.3, life: 0.55, r: 5 });
    if (t > LOOP && t < LOOP + 1050 && floor(t / 110) !== floor(was / 110)) fx(F, STAR, tipX, tipY, 1, 50, GOLD, { life: 0.6, r: 5, cap: 40 });
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const k = s.k, X = x / k, Y = y / k;
    if (!isNaN(st.kX) && t - st.tk > 1100 && t > KT.FIG - 600 && t < KT.OUT && !(t > KT.LOOP - 900 && t < KT.LOOP + 1050) && near(X, Y, st.kX, st.kY, 62)) { st.tk = t; s.sound('found'); fx(st.fx, STAR, st.kX, st.kY, 6, 230, GOLD, { life: 0.8, r: 6 }); return true; }
    if (!isNaN(st.qX) && t - st.tq > 700 && (t < KT.GUST || t > KT.DOWN + 100) && near(X, Y, st.qX, st.qY, 62)) { st.tq = t; s.sound('pop'); fx(st.fx, STAR, st.qX, st.qY + 40, 4, 170, GOLD, { fan: 1.3, life: 0.5, r: 5 }); return true; }
    return false;
  },
});

/* ================================================================== *
 * 5. Out of the toy box
 *    A green present comes up at the bottom edge and its lid flies open. A wind-up mouse leaps out and whizzes off along the edge; a tin robot climbs out and waddles after it.
 *    The mouse turns at the end of the edge, revs, and comes back flat out: they bump. The robot's head spins round and round with stars about it; the mouse is thrown on its back,
 *    wheels whirring, and rocks itself over. The robot totters home with the mouse now at its heels, jumps into the box, the mouse after it, and the lid snaps shut;
 *    the box goes on shaking for a moment (the chase is not over) and sinks away.
 *    Touch the robot: its head spins. Touch the mouse: it pops a wheelie. Touch the box: it rattles.
 * ================================================================== */
const TY = { LID: 800, MOUT: 1000, ROUT: 1750, BUMP: 4500, HOME: 7100, RIN: 8900, MIN: 9950, SHUT: 10450, SINK: 11500, MS: 12300, RZ: 0.86, MZ: 0.92, XB: 0.535, BX: 0.635, XE: 0.758 } as const;
const T_BOX = part('tbox', -42, -54, 84, 58, `<rect x="-38" y="-50" width="76" height="50" rx="3" fill="#1fae6a" stroke="${OUTL}" stroke-width="2.200"/><rect x="24" y="-48.500" width="12.500" height="47" rx="2" fill="#12804c" opacity=".55"/><g fill="#d8ffe9"><circle cx="-27" cy="-38" r="2.400"/><circle cx="-24" cy="-13" r="2.400"/><circle cx="19" cy="-30" r="2.200"/><circle cx="16" cy="-10" r="2"/><circle cx="-14" cy="-26" r="1.800"/></g><rect x="-7" y="-49" width="14" height="48" fill="#e63946"/><rect x="2.500" y="-49" width="4.500" height="48" fill="#a8172c" opacity=".55"/><path d="M-32 -44 V-22" stroke="#8be0b3" stroke-width="2.600" stroke-linecap="round"/>`);
/** the lid, about its hinge at the box's top left */
const T_LID = part('tlid', -8, -40, 96, 46, `<rect x="-4" y="-14" width="84" height="15" rx="3.500" fill="#27c27a" stroke="${OUTL}" stroke-width="2.200"/><rect x="31" y="-13" width="14" height="13" fill="#e63946"/><path d="M38 -14 C29 -33 11 -33 13 -20 C14 -12 29 -12 38 -14Z M38 -14 C47 -33 65 -33 63 -20 C62 -12 47 -12 38 -14Z" fill="#e63946" stroke="${OUTL}" stroke-width="1.900" stroke-linejoin="round"/><circle cx="38" cy="-15" r="5" fill="#ffd23f" stroke="${OUTL}" stroke-width="1.700"/><path d="M1 -10 H22" stroke="#8be0b3" stroke-width="2.400" stroke-linecap="round"/>`);
const T_LEG = part('tleg', -10, -3, 26, 30, `<rect x="-5" y="0" width="10" height="19" fill="#9aa0ad" stroke="${OUTL}" stroke-width="2"/><path d="M-5 6 H5 M-5 12 H5" stroke="${OUTL}" stroke-width="1.200" opacity=".55"/><rect x="-7.500" y="16.500" width="20" height="8" rx="3.500" fill="#e63946" stroke="${OUTL}" stroke-width="2"/>`);
const T_ARM = part('tarm', -9, -5, 18, 40, `<rect x="-4" y="-1" width="8" height="21" rx="2" fill="#9aa0ad" stroke="${OUTL}" stroke-width="2"/><path d="M-5.500 30 C-8 22 -3 19 0 19 C3 19 8 22 5.500 30" fill="none" stroke="${OUTL}" stroke-width="6.400" stroke-linecap="round"/><path d="M-5.500 30 C-8 22 -3 19 0 19 C3 19 8 22 5.500 30" fill="none" stroke="#e63946" stroke-width="3" stroke-linecap="round"/>`);
const T_BODY = part('ttin', -24, -70, 48, 50, `<rect x="-5" y="-68" width="10" height="8" fill="#9aa0ad" stroke="${OUTL}" stroke-width="2"/><rect x="-20" y="-62" width="40" height="40" rx="5" fill="#3fb6c9" stroke="${OUTL}" stroke-width="2.200"/><rect x="10" y="-60" width="8.500" height="36" rx="3" fill="#2a8ea0" opacity=".55"/><rect x="-13" y="-55" width="26" height="19" rx="3" fill="#fff3c4" stroke="${OUTL}" stroke-width="1.700"/><circle cx="-5.500" cy="-45.500" r="4.600" fill="#e63946" stroke="${OUTL}" stroke-width="1.400"/><circle cx="-6.800" cy="-47" r="1.400" fill="#fff"/><path d="M3 -50 H9 M3 -45.500 H9 M3 -41 H9" stroke="${OUTL}" stroke-width="1.700" stroke-linecap="round"/><path d="M-19 -30 H19" stroke="#ffd23f" stroke-width="4.400"/><path d="M-19 -32.800 H19 M-19 -27.200 H19" stroke="${OUTL}" stroke-width="1.100"/><g fill="#eaffff"><circle cx="-16" cy="-58" r="1.500"/><circle cx="-16" cy="-25" r="1.500"/><circle cx="16" cy="-25" r="1.500"/></g>`);
/** the robot's head, about its middle, so that it can spin */
const T_HEAD = part('thead', -24, -18, 48, 36, `<rect x="-21.500" y="-5" width="6" height="10" rx="2" fill="#e63946" stroke="${OUTL}" stroke-width="1.700"/><rect x="15.500" y="-5" width="6" height="10" rx="2" fill="#e63946" stroke="${OUTL}" stroke-width="1.700"/><rect x="-17" y="-14" width="34" height="28" rx="6" fill="#d5dae3" stroke="${OUTL}" stroke-width="2.200"/><rect x="9" y="-12" width="6" height="24" rx="3" fill="#9aa0ad" opacity=".5"/><circle cx="-6.500" cy="-3.500" r="6" fill="#fff" stroke="${OUTL}" stroke-width="1.700"/><circle cx="7.500" cy="-3.500" r="6" fill="#fff" stroke="${OUTL}" stroke-width="1.700"/><circle cx="-5" cy="-3.500" r="2.800" fill="${INK}"/><circle cx="9" cy="-3.500" r="2.800" fill="${INK}"/><circle cx="-4" cy="-4.600" r="1" fill="#fff"/><circle cx="10" cy="-4.600" r="1" fill="#fff"/><rect x="-8" y="6" width="17" height="5.500" rx="1.500" fill="#3a3540" stroke="${OUTL}" stroke-width="1.300"/><path d="M-3.700 6.500 V11 M.500 6.500 V11 M4.700 6.500 V11" stroke="#d5dae3" stroke-width="1.300"/><path d="M-13 -10 H-3" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`);
/** the wind-up mouse, about its middle; its wheels and key are separate */
const T_MOUSE = part('tmouse', -30, -30, 68, 46, `<circle cx="6" cy="-13" r="8.500" fill="#aab1c0" stroke="${OUTL}" stroke-width="2"/><circle cx="6.500" cy="-12.500" r="4.600" fill="#ffb3c0"/><path d="M-26 9 C-27 -9 -5 -17 12 -9 C22 -4 30 3 32 8 C30 12 24 13 18 13 H-20 C-24 13 -26 11 -26 9Z" fill="#c3c9d6" stroke="${OUTL}" stroke-width="2.100" stroke-linejoin="round"/><path d="M-22 5 C-18 -6 -6 -11 6 -8" stroke="#eef1f6" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M-22 8.500 H22" stroke="#e63946" stroke-width="3"/><circle cx="18.500" cy="-.500" r="2.900" fill="${INK}"/><circle cx="19.400" cy="-1.500" r="1" fill="#fff"/><path d="M27 6 L37 2 M27 8 L37.500 9.500" stroke="${OUTL}" stroke-width="1.300" stroke-linecap="round"/><circle cx="32.500" cy="7.500" r="3" fill="#ff7a8f" stroke="${OUTL}" stroke-width="1.500"/><path d="M12 -19 C16 -22 21 -20 21 -15 C21 -10 15 -8 12 -11Z" fill="#c3c9d6" stroke="${OUTL}" stroke-width="2" stroke-linejoin="round"/><path d="M14.500 -17 C17 -18.500 19 -17 18.800 -15 C18.500 -12.500 16 -11.500 14.500 -12.500Z" fill="#ffb3c0"/>`);
const T_WHEEL = part('twheel', -8, -8, 16, 16, `<circle r="6.300" fill="#3a3540" stroke="${OUTL}" stroke-width="1.800"/><circle r="2.400" fill="#ffd23f"/><path d="M0 -5.500 V-3 M0 5.500 V3 M-5.500 0 H-3 M5.500 0 H3" stroke="#d5dae3" stroke-width="1.500" stroke-linecap="round"/>`);
const TOYS: readonly Part[] = [T_BOX, T_LID, T_LEG, T_ARM, T_BODY, T_HEAD, T_MOUSE, T_WHEEL];
/** a wind-up key on its stem, turning (seen edge on, then flat on): `up` stands on a back, otherwise it sticks out behind */
const windKey = (g: G, x: number, y: number, ph: number, up: boolean): void => {
  const c = abs(cos(ph)), cx = up ? x : x - 16, cy = up ? y - 16 : y;
  cord(g, '#9aa0ad', 2.6, () => { g.moveTo(x, y); g.lineTo(up ? x : x - 9, up ? y - 9 : y); }, 1.2);
  g.fillStyle = '#ffd23f'; g.strokeStyle = OUTL; g.lineWidth = 1.8; g.beginPath(); if (up) g.ellipse(cx, cy, 1.8 + 8 * c, 7.5, 0, 0, TAU); else g.ellipse(cx, cy, 7.5, 1.8 + 8 * c, 0, 0, TAU); g.fill(); g.stroke();
  if (c > 0.45) { g.fillStyle = '#a87400'; g.beginPath(); if (up) g.ellipse(cx, cy, 3.4 * c, 3, 0, 0, TAU); else g.ellipse(cx, cy, 3, 3.4 * c, 0, 0, TAU); g.fill(); }
};
/** the tin robot, feet at 0, 0, facing right: `walk` 0 to 1 and its phase, how far round the head is, the arms thrown up, how far the aerial leans */
const robot = (s: Stage, o: { walk: number; ph: number; spin: number; arms: number; ant: number; key: number }): void => {
  const g = s.g, a = sin(o.ph) * o.walk;
  put(s, T_LEG, -10, -24 - max(0, a) * 5, a * 0.2); put(s, T_LEG, 10, -24 - max(0, -a) * 5, -a * 0.2);
  windKey(g, -20, -43, o.key, false);
  put(s, T_ARM, 23, -55, -a * 0.5 - o.arms * (2.5 + 0.3 * sin(o.ph * 2.3)));
  put(s, T_BODY);
  put(s, T_ARM, -23, -55, a * 0.5 + o.arms * (2.5 + 0.3 * sin(o.ph * 2.3 + 1)));
  at(g, 0, -82, o.spin, () => { const tx = sin(o.ant) * 15, ty = -14 - cos(o.ant) * 14; cord(g, '#9aa0ad', 2, () => { g.moveTo(0, -13); g.quadraticCurveTo(tx * 0.2, -22, tx, ty); }, 1.2); g.fillStyle = '#e63946'; g.strokeStyle = OUTL; g.lineWidth = 1.8; g.beginPath(); g.arc(tx, ty, 4.6, 0, TAU); g.fill(); g.stroke(); put(s, T_HEAD); });
};
/** the mouse, about its middle (the floor is 19 below), facing right */
const toyMouse = (s: Stage, o: { wheel: number; key: number; tail: number }): void => {
  const g = s.g;
  cord(g, '#ff9aa5', 2.2, () => { g.moveTo(-24, 8); for (let i = 1; i <= 5; i++) g.lineTo(-24 - i * 5.5, 8 + sin(o.tail + i * 1.2) * 4 * (i / 5) - i * 0.8); }, 1.2);
  windKey(g, -7, -13, o.key, true); put(s, T_MOUSE); put(s, T_WHEEL, -13, 13, o.wheel); put(s, T_WHEEL, 14, 13, o.wheel);
};
interface Toy { fx: Fx[]; prev: number; tr: number; tm: number; tb: number; rX: number; rY: number; mX: number; mY: number; bX: number; bY: number }
const toys = act<Toy>({
  id: 'xs-toys', kind: 'xmas', days: ['xmas'], modes: ['art'], ms: TY.MS, weight: 1.2, phone: false,
  start: (s) => { warm(s, TOYS); reseed(); return { fx: [], prev: -1, tr: -1e9, tm: -1e9, tb: -1e9, rX: NaN, rY: 0, mX: NaN, mY: 0, bX: NaN, bY: 0 }; },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), k = s.k, W = s.w / k, H = s.h / k, was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, { LID, MOUT, ROUT, BUMP, HOME, RIN, MIN, SHUT, SINK, RZ, MZ } = TY; st.prev = t;
    g.scale(k, k);
    const y0 = H - 6, xb = W * TY.XB, BX = W * TY.BX, xE = W * TY.XE, tb = t - BUMP;
    /* ---- the box ---- */
    const sinkB = 80 * (1 - over(seg(t, 0, 560))) + 90 * inE(seg(t, SINK + 150, SINK + 750)) - 8 * hump(seg(t, SINK, SINK + 260));
    const rattle = ring(t, st.tb, 0.05, 0.006) * 0.1 + (t > SHUT + 250 && t < SINK ? 0.07 * sin(t / 37) * hump(seg(t, SHUT + 250, SINK)) : 0) + ring(t, RIN + 520, 0.04, 0.008) * 0.06 + ring(t, MIN + 430, 0.04, 0.008) * 0.05;
    const lid = t < SHUT ? -2.05 * boing(t, LID, 0.02, 0.006) : -2.05 * (1 - outE(seg(t, SHUT, SHUT + 200))), sqB = ring(t, 560, 0.03, 0.008) * 0.07 + ring(t, SHUT + 200, 0.04, 0.008) * 0.08;
    st.bX = sinkB < 40 ? xb : NaN; st.bY = y0 - 28;

    /* ---- the mouse: where it is, which way it faces, which way up ---- */
    let mx = xb, my = y0 + 24, mrot = 0, mdir = 1, mIn = true, mspd = 0, mhop = 0;
    if (t >= MOUT && t < MOUT + 450) { const u = (t - MOUT) / 450; mx = mix(xb, xb + 84, u); my = y0 + 24 * (1 - u) - 112 * sin(u * PI); mrot = mix(-0.7, 0.35, u); mIn = u < 0.3; mspd = 1; }
    else if (t >= MOUT + 450 && t < BUMP) { const go = io(seg(t, 1600, 3300)), back = inE(seg(t, 3900, BUMP)); mx = mix(mix(xb + 84, xE, go), BX + 36, back); my = y0; mIn = false;
      mdir = cos(PI * io(seg(t, 3420, 3680))); mrot = ring(t, MOUT + 450, 0.04, 0.009) * 0.2 + 0.38 * hold(t, 3680, 3800, 3900, 4050) + 0.16 * hump(seg(t, 3250, 3450)); mspd = t < 1600 ? 0.15 : t < 3350 ? 1 : t < 3700 ? 0.1 : 1.6; }
    else if (t >= BUMP && t < MIN) { mIn = false; mdir = -1; const u = seg(tb, 0, 520), u2 = seg(tb, 1500, 1950), crawl = io(seg(t, HOME + 300, RIN - 150)), dash = io(seg(t, RIN + 550, MIN - 80));
      mx = mix(mix(BX + 36 + 92 * outE(u), xb + 196, crawl), xb + 84, dash); my = y0 - 62 * sin(u * PI) - 44 * sin(u2 * PI) - 13 * io(u) * (1 - io(u2)); mrot = -(PI * io(u) * (1 - io(u2)) + (tb > 520 && tb < 1500 ? 0.13 * sin(tb / 85) * (0.4 + seg(tb, 1000, 1500)) : 0)) + ring(t, BUMP + 1950, 0.04, 0.009) * 0.15;
      mspd = tb < 1950 ? 2.2 : t < HOME + 300 ? 0.12 : t < RIN + 550 ? 0.5 : 1.5; }
    else if (t >= MIN) { const u = seg(t, MIN, MIN + 430); mdir = -1; mx = mix(xb + 84, xb, u); my = y0 - 100 * sin(u * PI) + 26 * inE(u); mrot = mix(0.5, -0.5, u); mIn = u > 0.72; mspd = 1; }
    { const u = seg(t - st.tm, 0, 460); if (u > 0 && u < 1 && !mIn) { mhop = 26 * sin(u * PI); mrot -= 0.55 * sin(u * PI) * (mdir < 0 ? -1 : 1) * (tb > 0 && tb < 1950 ? 0 : 1); } }
    /* ---- the robot ---- */
    let rx = xb, ry = y0 + 62, rdir = 1, rIn = true, walk = 0, rtilt = 0;
    if (t >= ROUT && t < ROUT + 600) { const u = (t - ROUT) / 600; rx = mix(xb, xb + 70, io(u)); ry = y0 + 62 * (1 - outE(min(1, u * 1.7))) - 96 * sin(u * PI) * (0.35 + 0.65 * u); rIn = u < 0.34; rtilt = 0.2 * sin(u * PI); }
    else if (t >= ROUT + 600 && t < BUMP) { rx = mix(xb + 70, BX - 30, seg(t, ROUT + 750, BUMP)); ry = y0; rIn = false; walk = seg(t, ROUT + 700, ROUT + 900); rtilt = ring(t, ROUT + 600, 0.04, 0.008) * 0.12 + 0.06 * sin(t / 95) * walk; }
    else if (t >= BUMP && t < RIN) { rIn = false; ry = y0; const hm = seg(t, HOME, RIN - 100); rx = mix(BX - 30 - 14 * outE(seg(tb, 0, 300)), xb + 74, hm); rdir = cos(PI * io(seg(t, HOME - 380, HOME - 80))); walk = hm > 0 && hm < 1 ? 1 : 0; rtilt = -ring(t, BUMP, 0.021, 0.0035) * 0.3 * rdir + (walk ? 0.13 * sin(t / 170) : 0); }
    else if (t >= RIN) { const u = seg(t, RIN, RIN + 560); rdir = -1; rx = mix(xb + 74, xb, io(u)); ry = y0 - 104 * sin(u * PI) + 66 * inE(u); rIn = u > 0.7; rtilt = -0.25 * sin(u * PI); }
    const dizzy = hold(tb, 0, 150, 2100, 2500), spin = TAU * 3 * outE(seg(tb, 0, 2150)) + ring(t, BUMP + 2150, 0.03, 0.005) * 0.35 + TAU * outE(seg(t - st.tr, 0, 800)) + 0.06 * sin(t / 300);
    const ant = ring(t, BUMP, 0.03, 0.0022) * 0.9 + ring(t, st.tr, 0.03, 0.004) * 0.8 + ring(t, ROUT + 600, 0.03, 0.005) * 0.6 + 0.2 * sin(t / 95) * walk, arms = dizzy * 0.9 + hump(seg(t, ROUT, ROUT + 600)) * 0.7 + (t >= RIN ? hump(seg(t, RIN, RIN + 560)) : 0) * 0.9;
    st.rX = !rIn && t > ROUT + 600 && t < RIN ? rx : NaN; st.rY = ry - 50 * RZ; st.mX = !mIn && t > MOUT + 450 && t < MIN ? mx : NaN; st.mY = my - 19 * MZ - mhop;
    if (on(BUMP)) { fx(F, STAR, BX + 4, y0 - 40, 8, 300, GOLD, { life: 0.8, r: 7 }); fx(F, SPARK, BX + 4, y0 - 40, 5, 220, ['#fff', '#ffe98a'], { life: 0.6, r: 7 }); }
    if (on(LID)) fx(F, CONF, xb, y0 - 54, 10, 300, PAPER, { fan: 0.9, life: 1.1, r: 5 });
    if (on(SHUT + 200)) fx(F, STAR, xb, y0 - 60, 4, 170, GOLD, { fan: 1.4, life: 0.5, r: 5 });

    // going flat out: three streaks of speed behind it
    const fast = !mIn && my > y0 - 2 ? max(hump(seg(t, 1750, 3300)) * 0.8, hump(seg(t, 3950, BUMP + 60)), hump(seg(t, RIN + 600, MIN))) : 0;
    const drawMouse = (): void => { at(g, mx, my - 19 * MZ - mhop, mrot, () => toyMouse(s, { wheel: (t / 1000) * 22 * mspd, key: t / (mspd > 1.4 ? 60 : 130), tail: t / 90 }), mdir * MZ, MZ);
      if (fast > 0.25) { const sd = mdir < 0 ? 1 : -1; g.globalAlpha = min(1, fast * 1.4); cord(g, '#fff', 2, () => { for (let i = 0; i < 3; i++) { const yy = my - (8 + i * 11) * MZ, x1 = mx + sd * (44 + 5 * i + 6 * sin(t / 60 + i * 2)) * MZ; g.moveTo(x1, yy); g.lineTo(x1 + sd * (14 + 16 * fast + 6 * sin(t / 45 + i)) * MZ, yy); } }, 1.1); g.globalAlpha = 1; } };
    const drawRobot = (): void => { at(g, rx, ry, rtilt, () => robot(s, { walk, ph: t / 95, spin, arms, ant, key: dizzy > 0.3 ? 2.1 : t / 160 }), rdir * RZ, RZ);
      // dizzy: three stars going round its head
      if (dizzy > 0.02) { g.lineJoin = 'round'; g.strokeStyle = OUTL; g.lineWidth = 1.3; g.fillStyle = '#ffd23f'; g.globalAlpha = dizzy; for (let i = 0; i < 3; i++) { const a = t / 150 + (i * TAU) / 3; starPath(g, rx + cos(a) * 30 * RZ, ry - 104 * RZ + sin(a) * 9 * RZ, 5.5 + 1.5 * sin(a), a); g.fill(); g.stroke(); } g.globalAlpha = 1; } };
    if (sinkB < 86) {
      const by = y0 + sinkB;
      at(g, xb, by, rattle, () => { put(s, T_LID, -38, -50, lid); if (lid < -0.3) { g.fillStyle = '#0d3d26'; g.strokeStyle = OUTL; g.lineWidth = 1.8; g.beginPath(); g.ellipse(0, -50, 35, 4.5, 0, 0, TAU); g.fill(); g.stroke(); } }, 1 + sqB, 1 - sqB);
      // a toy still in the box (or on its way in or out of it) shows only above the box's foot
      g.save(); g.beginPath(); g.rect(xb - 220, -40, 440, by + 37); g.clip(); if (rIn && t >= ROUT && t < SHUT) drawRobot(); if (mIn && t >= MOUT && t < SHUT) drawMouse(); g.restore();
      at(g, xb, by, rattle, () => { put(s, T_BOX); if (lid > -0.3) put(s, T_LID, -38, -50, lid); }, 1 + sqB, 1 - sqB);
    }
    if (!rIn) drawRobot(); if (!mIn) drawMouse();
    drawFx(g, F, dt);
  },
  tap(s, x, y, t, st) {
    const k = s.k, X = x / k, Y = y / k;
    if (!isNaN(st.mX) && t - st.tm > 600 && near(X, Y, st.mX, st.mY, 46)) { st.tm = t; s.sound('found'); fx(st.fx, STAR, st.mX, st.mY, 4, 180, GOLD, { life: 0.6, r: 5 }); return true; }
    if (!isNaN(st.rX) && t - st.tr > 900 && (t < TY.BUMP || t > TY.BUMP + 2300) && near(X, Y, st.rX, st.rY, 54)) { st.tr = t; s.sound('pop'); fx(st.fx, STAR, st.rX, st.rY - 40, 4, 180, GOLD, { life: 0.6, r: 5 }); return true; }
    if (!isNaN(st.bX) && t - st.tb > 600 && near(X, Y, st.bX, st.bY, 50)) { st.tb = t; s.sound('jingle'); return true; }
    return false;
  },
});

export const ACTS: Act<any>[] = [holiday, balloon, bubbles, kite, toys];
