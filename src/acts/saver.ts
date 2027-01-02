import { quokka, roo, sleigh, tree } from '../partydraw';
import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * The screensaver at Christmas and New Year: a department-store window. A garland that stays (`sv-window`) and performances that come and go
 * round the painting, which is the star: the frame keeps to the top edge, the two top corners, a slim run down each side and one corner at
 * the foot; a performance keeps to an edge or a corner, clear of the middle of the picture and of the clock at the bottom left.
 * Nothing here darkens the picture by day. Each act scales the canvas by s.k first and then works in design units, W x H of them
 * (1920 x 1080 at k = 1). Still things are drawn once on their own canvas; a frame only moves them.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
type Pt = readonly [number, number];
type Key = readonly [at: number, value: number];
interface Part { id: string; b: readonly [number, number, number, number]; svg: string; z: number }
const TAU = Math.PI * 2, UP = Math.PI / 2;
const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
const seg = (t: number, a: number, b: number): number => clamp((t - a) / (b - a));
const smooth = (x: number): number => x * x * (3 - 2 * x);
const outBack = (x: number): number => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const outBounce = (x: number): number => (x < 0.36 ? 7.6 * x * x : x < 0.73 ? 7.6 * (x - 0.545) ** 2 + 0.75 : x < 0.91 ? 7.6 * (x - 0.818) ** 2 + 0.94 : 7.6 * (x - 0.955) ** 2 + 0.985);
/** a wobble that dies away: `u` seconds since the knock */
const ring = (u: number, hz: number, die: number): number => (u <= 0 ? 0 : Math.sin(u * hz * TAU) * Math.exp(-u * die));
/** a value through its key poses, eased between each pair */
const key = (t: number, ks: readonly Key[]): number => {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) return ks[i - 1][1] + (ks[i][1] - ks[i - 1][1]) * smooth(seg(t, ks[i - 1][0], ks[i][0]));
  return ks[ks.length - 1][1];
};
/** the same numbers every time, so a show can be drawn at any moment */
const rng = (n: number) => (): number => { n = (n + 0x6d2b79f5) | 0; let x = Math.imul(n ^ (n >>> 15), 1 | n); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
/** an eyelid: 1 open, 0 shut, a blink every few seconds */
const lid = (t: number, off = 0): number => { const p = (t + off) % 3100; return p < 150 ? Math.abs(p - 75) / 75 : 1; };
/** a drawing: `z` is how large it is shown (1: as drawn), so that it is kept sharp enough and its outline stays fine */
const P = (id: string, b: Part['b'], svg: string, z = 1): Part => ({ id: `sv-${id}`, b, svg, z });
const img = (s: Stage, p: Part): CanvasImageSource | null => s.pic(p.id, p.svg, p.b[2], p.b[3], p.b[0], p.b[1]);

/* ---------------- an ink line round every drawing, so that it reads over a bright, busy painting ---------------- */
const INK = 'rgba(22,30,62,.62)';
interface Inked { c: HTMLCanvasElement; m: number }
interface Inking extends Inked { g: G; i: CanvasImageSource; w: number; h: number; pad: number; o: number; step: number }
const inked = new Map<string, Inked>(), inking = new Map<string, Inking>(), BUDGET = 900_000;
let builtAt = -1, spent = 0;
/** the drawing with its outline, made once: eight copies of it pushed outwards and inked, and the drawing itself on top. Only so many pixels are
 *  copied in one frame (`cap`), so a big drawing takes several frames and no frame is held up */
const art = (s: Stage, p: Part, cap = BUDGET): Inked | null => {
  const R = Math.round(clamp(s.k * Math.min(1.5, s.dpr) * p.z, 0.5, 2.5) * 8) / 8, id = `${p.id}@${R}`, have = inked.get(id); if (have) return have;
  const i = img(s, p); if (!i) return null;
  if (s.t !== builtAt) { builtAt = s.t; spent = 0; }
  let j = inking.get(id);
  if (!j) { if (spent >= cap) return null; const o = Math.max(1, 1.9 * s.k * Math.min(1.5, s.dpr)), pad = Math.ceil(o) + 2, w = Math.ceil(p.b[2] * R), h = Math.ceil(p.b[3] * R), c = document.createElement('canvas'); c.width = w + pad * 2; c.height = h + pad * 2; const g = c.getContext('2d'); if (!g) return null; j = { c, g, i, w, h, pad, o, step: 0, m: pad / R }; inking.set(id, j); }
  const px = j.w * j.h, g = j.g;
  for (; j.step < 8; j.step++) { if (spent > 0 && spent + px > cap) return null; spent += px; g.drawImage(j.i, j.pad + Math.cos(j.step * TAU / 8) * j.o, j.pad + Math.sin(j.step * TAU / 8) * j.o, j.w, j.h); }
  if (spent > 0 && spent + px * 2 > cap) return null; spent += px * 2;
  g.globalCompositeOperation = 'source-in'; g.fillStyle = INK; g.fillRect(0, 0, j.c.width, j.c.height); g.globalCompositeOperation = 'source-over'; g.drawImage(j.i, j.pad, j.pad, j.w, j.h);
  if (inked.size > 600) inked.clear();
  const out = { c: j.c, m: j.m }; inking.delete(id); inked.set(id, out); return out;
};
/** what an act makes before it begins, one thing a frame: true once there is nothing left to make */
type Todo = (() => void)[];
const made = (todo: Todo): boolean => { const f = todo.shift(); if (f) f(); return !f; };
/** all of them asked for, and all of them here: an act waits for its whole cast */
const ready = (s: Stage, ps: readonly Part[]): boolean => { let ok = true; for (const p of ps) if (!art(s, p)) ok = false; return ok; };
/** a part, about its own joint (0, 0 of its drawing) */
const put = (s: Stage, p: Part, x = 0, y = 0, rot = 0, sx = 1, sy = sx): void => { const a = art(s, p); if (!a) return; const { g } = s; g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (sx !== 1 || sy !== 1) g.scale(sx, sy); g.drawImage(a.c, p.b[0] - a.m, p.b[1] - a.m, p.b[2] + a.m * 2, p.b[3] + a.m * 2); g.restore(); };
/** a drawing kept on its own canvas, w x h design units */
interface Still { c: HTMLCanvasElement; w: number; h: number }
const still = (w: number, h: number, scale: number, draw: (g: G) => void): Still => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * scale)); c.height = Math.max(1, Math.ceil(h * scale)); const g = c.getContext('2d'); if (g) { g.scale(scale, scale); draw(g); } return { c, w, h }; };
const mid = (g: G, a: Still, x: number, y: number, k = 1, alpha = 1): void => { if (alpha <= 0.004 || k <= 0) return; g.globalAlpha = Math.min(1, alpha); g.drawImage(a.c, x - (a.w * k) / 2, y - (a.h * k) / 2, a.w * k, a.h * k); };
const glow = (scale: number, r: number, stops: readonly (readonly [number, string])[]): Still => still(r * 2, r * 2, scale, (g) => { const q = g.createRadialGradient(r, r, 0, r, r, r); for (const [o, c] of stops) q.addColorStop(o, c); g.fillStyle = q; g.fillRect(0, 0, r * 2, r * 2); });
const starPath = (g: G, x: number, y: number, R: number, r: number, n = 5, rot = -UP): void => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, q = i % 2 ? r : R; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };
/** a four-point glint, 60 across: white with a warm rim, so that it shows on a white cloud as well as on a dark tree */
const glint = (scale: number, c = '#fffdf2', rim = 'rgba(176,104,0,.8)'): Still => still(60, 60, scale, (g) => { const q = g.createRadialGradient(30, 30, 0, 30, 30, 17); q.addColorStop(0, 'rgba(255,244,190,.95)'); q.addColorStop(0.5, 'rgba(255,214,110,.4)'); q.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = q; g.fillRect(0, 0, 60, 60); starPath(g, 30, 30, 28, 3.6, 4); g.lineJoin = 'round'; g.strokeStyle = rim; g.lineWidth = 2.2; g.stroke(); g.fillStyle = c; g.fill(); });
/** a small gold star with a dark rim, 40 across */
const goldStar = (scale: number, c = '#ffd23f', rim = '#9a5c00'): Still => still(40, 40, scale, (g) => { starPath(g, 20, 21, 17, 7.4); g.lineJoin = 'round'; g.strokeStyle = rim; g.lineWidth = 3; g.stroke(); g.fillStyle = c; g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(16, 16, 3, 0, TAU); g.fill(); });
/** a snowflake with a blue rim, 36 across */
const snowflake = (scale: number): Still => still(36, 36, scale, (g) => { g.translate(18, 18); g.lineCap = 'round'; for (const [w, c] of [[5.4, 'rgba(40,92,160,.7)'], [2.6, '#fff']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, x = Math.cos(a), y = Math.sin(a); g.moveTo(0, 0); g.lineTo(x * 14, y * 14); g.moveTo(x * 8, y * 8); g.lineTo(x * 12 - y * 5, y * 12 + x * 5); g.moveTo(x * 8, y * 8); g.lineTo(x * 12 + y * 5, y * 12 - x * 5); } g.stroke(); } });
/** a shower of sparkles from one place: `n` of them at `u` (0 to 1) of their life, thrown `r` wide, falling `fall` */
const shower = (g: G, a: Still, x: number, y: number, u: number, n: number, seed: number, r: number, fall: number, k = 1): void => {
  if (u <= 0 || u >= 1) return; const q = rng(seed);
  for (let i = 0; i < n; i++) { const an = q() * TAU, sp = 0.3 + q() * 0.7, late = q() * 0.3, sz = 0.45 + q() * 0.75, v = clamp((u - late) / (1 - late)); if (v <= 0) continue; const d = 1 - (1 - v) ** 2.6; mid(g, a, x + Math.cos(an) * r * sp * d, y + Math.sin(an) * r * sp * d * 0.8 + fall * v * v, k * sz * Math.sin(Math.min(1, v * 1.15) * Math.PI) ** 0.5, 1); }
  g.globalAlpha = 1;
};
/** two bones: where the elbow goes */
const elbow = (sx: number, sy: number, tx: number, ty: number, a: number, b: number, side: 1 | -1): Pt => { const d = clamp(Math.hypot(tx - sx, ty - sy), Math.abs(a - b) + 1, a + b - 1), q = Math.atan2(ty - sy, tx - sx) + side * Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)); return [sx + Math.cos(q) * a, sy + Math.sin(q) * a]; };
/** one round eye that looks about: `open` 0 to 1, wide above 1 */
const eye = (g: G, x: number, y: number, r: number, lx: number, ly: number, open: number, skin: string, iris = '#3b2414'): void => {
  const o = Math.max(0.06, open);
  if (o < 0.16) { g.strokeStyle = '#3b2414'; g.lineWidth = r * 0.24; g.lineCap = 'round'; g.beginPath(); g.arc(x, y - r * 0.2, r * 0.8, 0.35, Math.PI - 0.35); g.stroke(); return; }
  g.save(); g.beginPath(); g.ellipse(x, y, r * 0.88, r * 1.05 * Math.max(1, o), 0, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = 'rgba(60,36,20,.5)'; g.lineWidth = r * 0.1; g.stroke(); g.clip();
  const px = x + lx * r * 0.42, py = y + ly * r * 0.42; g.fillStyle = iris; g.beginPath(); g.arc(px, py, r * 0.56, 0, TAU); g.fill(); g.fillStyle = '#140b06'; g.beginPath(); g.arc(px, py, r * 0.34, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px + r * 0.2, py - r * 0.22, r * 0.17, 0, TAU); g.fill();
  if (o < 1) { g.fillStyle = skin; g.fillRect(x - r * 1.2, y - r * 1.4, r * 2.4, r * 2.3 * (1 - o)); }
  g.restore();
};
const cry = (done: Set<string>, at: boolean, id: string, fn: () => void): void => { if (at && !done.has(id)) { done.add(id); fn(); } };
const BRIGHT = ['#ff4d5e', '#ffd23f', '#3fd07f', '#4cc3ff', '#ff8ad0', '#ff9f43'] as const;
/** a performance's own clock: it starts when the whole cast is here. A cast that is slow to come costs a little of the entrance, never the ending */
interface Clock { from: number | null; done: Set<string> }
const clock = (): Clock => ({ from: null, done: new Set() });
const since = (c: Clock, age: number): number => age - Math.min((c.from ??= age), 600);
/* what the acts tell the window: a knock (the baubles swing and the lights flare), and "the corner at the foot, please" (its lantern steps aside) */
const KNOCK = { at: -1e9, amp: 0 }, CORNER = { until: -1e9 };
const knock = (s: Stage, amp: number): void => { KNOCK.at = s.t; KNOCK.amp = amp; };
const corner = (s: Stage): void => { CORNER.until = s.t + 500; };

/* ================================================================== *
 * The window: garland, baubles, bows and lights
 * ================================================================== */
const bowLoops = (c: string, d: string, l: string): string => `
  <path d="M0 0 C-30 -46 -92 -50 -96 -14 C-98 22 -34 26 0 4Z" fill="${c}"/><path d="M0 0 C30 -46 92 -50 96 -14 C98 22 34 26 0 4Z" fill="${c}"/>
  <path d="M-8 0 C-32 -24 -70 -30 -76 -12 C-74 6 -34 12 -8 0Z" fill="${d}"/><path d="M8 0 C32 -24 70 -30 76 -12 C74 6 34 12 8 0Z" fill="${d}"/>
  <path d="M-20 -22 C-44 -42 -78 -42 -87 -24 M20 -22 C44 -42 78 -42 87 -24" stroke="${l}" stroke-width="5" fill="none" stroke-linecap="round"/>
  <rect x="-19" y="-19" width="38" height="36" rx="13" fill="${c}"/><path d="M-9 -12 q9 -5 18 0" stroke="${l}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
const bowTail = (c: string, d: string): string => `<path d="M-14 0 C-24 36 -44 62 -38 112 L-22 98 L-6 116 C-10 74 6 44 12 4Z" fill="${c}"/><path d="M-6 0 C-4 40 -26 70 -22 98 L-6 116 C-10 74 6 44 12 4Z" fill="${d}"/>`;
const BOW = P('bow', [-102, -56, 204, 90], bowLoops('#d7263d', '#9d1328', '#ff7d8a')), TAIL = P('tail', [-50, -4, 70, 124], bowTail('#d7263d', '#b31a30'));
const BOWG = P('bow-g', [-102, -56, 204, 90], bowLoops('#f0b92e', '#b57f10', '#fff0b8')), TAILG = P('tail-g', [-50, -4, 70, 124], bowTail('#f0b92e', '#cf9517'));
const CONE = P('cone', [-26, -8, 52, 76], `<path d="M0 -4 C22 0 28 26 18 46 C12 58 4 64 0 66 C-4 64 -12 58 -18 46 C-28 26 -22 0 0 -4Z" fill="#6b4022"/>${[6, 18, 30, 42, 53].map((y, i) => [-14, 0, 14].map((x) => `<path d="M${(x + (i % 2 ? 6 : -1)) * (1 - i * 0.14) - 8} ${y - 5} q8 15 16 0 q-8 -7 -16 0z" fill="${i % 2 ? '#a06a3c' : '#8b5830'}" stroke="#57331a" stroke-width="1.500"/>`).join('')).join('')}<path d="M-13 2 q13 -9 26 0" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/>`);
const CANE = P('cane', [-30, -34, 60, 112], `<path d="M-14 70 V0 A15 15 0 0 1 16 0 V8" fill="none" stroke="#b8c6d3" stroke-width="17" stroke-linecap="round"/><path d="M-14 70 V0 A15 15 0 0 1 16 0 V8" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/><path d="M-14 70 V0 A15 15 0 0 1 16 0 V8" fill="none" stroke="#e02b41" stroke-width="14" stroke-dasharray="9 10"/><path d="M-18 66 V0" stroke="#fff" stroke-width="2.500" opacity=".7"/>`);
const HOLLY = P('holly', [-46, -32, 92, 66], `<path d="M0 0 Q-10 -20 -20 -15 Q-26 -26 -34 -18 Q-46 -18 -42 -4 Q-46 8 -33 9 Q-26 20 -18 11 Q-8 14 0 0Z M0 0 Q10 -20 20 -15 Q26 -26 34 -18 Q46 -18 42 -4 Q46 8 33 9 Q26 20 18 11 Q8 14 0 0Z" fill="#1c7a40" stroke="#0d4d27" stroke-width="2"/><path d="M-4 -2 L-36 -5 M4 -2 L36 -5" stroke="#7bd39a" stroke-width="2.500"/><g fill="#e3203a" stroke="#9d1328" stroke-width="1.500"><circle cx="-9" cy="4" r="9"/><circle cx="9" cy="5" r="9"/><circle cx="0" cy="-8" r="9"/></g><g fill="#fff" opacity=".85"><circle cx="-12" cy="1" r="2.500"/><circle cx="6" cy="2" r="2.500"/><circle cx="-3" cy="-11" r="2.500"/></g>`);
/** the bottom right corner: a drift of snow with a lantern and presents; at New Year, balloons */
const DRIFT = P('drift', [0, 0, 330, 250], `
  <defs><radialGradient id="a" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#fff3b8"/><stop offset=".6" stop-color="#ffc34d"/><stop offset="1" stop-color="#f08a24"/></radialGradient></defs>
  <g transform="translate(232 128)"><rect x="-44" y="-20" width="88" height="86" rx="8" fill="#2a9d8f"/><rect x="-9" y="-20" width="18" height="86" fill="#ffd23f"/><rect x="-50" y="-30" width="100" height="22" rx="6" fill="#33b5a5"/><rect x="-10" y="-30" width="20" height="22" fill="#ffe27a"/><path d="M0 -30 C-34 -66 -50 -34 0 -30 C34 -66 50 -34 0 -30" fill="none" stroke="#ffd23f" stroke-width="9"/></g>
  <g transform="translate(118 58)"><path d="M-16 -16 a16 18 0 0 1 32 0" fill="none" stroke="#3a4654" stroke-width="6"/><path d="M-34 6 L-18 -18 H18 L34 6Z" fill="#46566a"/><rect x="-30" y="6" width="60" height="92" rx="4" fill="url(#a)"/><path d="M-30 6 V98 M30 6 V98 M0 6 V98" stroke="#3a4654" stroke-width="7"/><path d="M-30 50 H30" stroke="#3a4654" stroke-width="4"/><rect x="-40" y="94" width="80" height="16" rx="5" fill="#46566a"/><path d="M-38 6 Q-20 -16 0 -20 Q20 -16 38 6 Q24 0 14 6 Q2 -2 -10 6 Q-24 0 -38 6Z" fill="#fff"/></g>
  <path d="M0 250 C40 214 72 170 130 168 C176 168 190 190 226 184 C268 178 296 150 330 146 V250Z" fill="#cfe2f4"/><path d="M14 250 C60 222 84 184 136 182 C180 182 196 204 232 198 C272 192 300 170 330 166 V250Z" fill="#fff"/>`);
const balloon = (x: number, y: number, r: number, c: string, d: string): string => `<path d="M${x} ${y + r * 1.2} Q${(x + 215) / 2} ${(y + 260) / 2 + 30} 215 262" stroke="#f4f0ff" stroke-width="2.500" fill="none"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.2}" fill="${c}"/><path d="M${x + r * 0.5} ${y - r * 0.9} A${r} ${r * 1.2} 0 0 1 ${x - r * 0.3} ${y + r * 1.12} A${r * 1.1} ${r * 1.2} 0 0 0 ${x + r * 0.5} ${y - r * 0.9}Z" fill="${d}" opacity=".6"/><ellipse cx="${x - r * 0.38}" cy="${y - r * 0.5}" rx="${r * 0.2}" ry="${r * 0.32}" fill="#fff" opacity=".75" transform="rotate(24 ${x - r * 0.38} ${y - r * 0.5})"/><path d="M${x - 7} ${y + r * 1.2 + 7} h14 l-7 -10z" fill="${d}"/>`;
const BALLOONS = P('balloons', [0, 0, 330, 270], balloon(110, 96, 48, '#7c3aed', '#4c1d95') + balloon(272, 78, 50, '#ff5d8f', '#b3245a') + balloon(190, 66, 54, '#ffd23f', '#c98f0c') + balloon(236, 146, 42, '#4cc3ff', '#1c7fb8'));
for (const p of [BOW, TAIL, BOWG, TAILG, CONE, CANE, HOLLY]) p.z = 0.62;
DRIFT.z = BALLOONS.z = 0.72;

interface Hung { x: number; y: number; r: number; kind: number; ph: number; len: number; n: number; over: boolean; hit?: number }
interface Bulb { x: number; y: number; c: number; n: number }
interface Strip { a: Still; x: number; y: number; fx: number; fy: number }
interface Bow { x: number; y: number; z: number; ph: number }
interface Win { ny: boolean; todo: Todo; phase: number; strips: Strip[] | null; from: number; bulbs: Bulb[]; hung: Hung[]; bows: Bow[]; balls: Still[][]; lamps: Still[]; cols: readonly string[]; bow: Still | null; glint: Still; lantern: Still; duck: number; warm: number; tries: number; rip: { n: number; at: number }; flare: number }

/** a sprig of pine: a stem with needles both ways (`f`: how big) */
const sprig = (g: G, r: () => number, x: number, y: number, a: number, len: number, c: string, snow: boolean, f = 1): void => {
  g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = c; g.lineCap = 'round'; g.lineWidth = 2.6 * Math.sqrt(f); g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0);
  for (let i = 3; i < len; i += 4.2 * Math.sqrt(f)) { const n = (19 - (i / len) * 9) * (0.8 + r() * 0.4) * f; g.moveTo(i, 0); g.lineTo(i + n * 0.74, -n * 0.72); g.moveTo(i, 0); g.lineTo(i + n * 0.74, n * 0.72); } g.stroke();
  if (snow) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3.4 * Math.sqrt(f); g.beginPath(); for (let i = len * 0.45; i < len; i += 5) { const n = 11 * (0.6 + r() * 0.6) * f; g.moveTo(i + 3, -2); g.lineTo(i + 3 + n * 0.7, -2 - n * 0.6); } g.stroke(); }
  g.restore();
};
const GREENS = [['#0c4a2a', '#0f5a33'], ['#17803f', '#1c8c49'], ['#35ab60', '#5cc47c']], GOLDS = [['#7d5a14', '#5b6478'], ['#c99722', '#9aa7bd'], ['#ffd75e', '#eef3ff']];
/** a length of garland along a curve, slim but lush */
const garland = (g: G, r: () => number, at: (u: number) => Pt, len: number, ny: boolean, f: number, only = -1): void => {
  const pal = ny ? GOLDS : GREENS, dir = (u: number): number => { const [a, b] = at(Math.max(0, u - 0.01)), [c, d] = at(Math.min(1, u + 0.01)); return Math.atan2(d - b, c - a); };
  pal.forEach((cs, layer) => { if (only >= 0 && layer !== only) return; const step = [8, 10, 16][layer]; for (let d = 0, i = 0; d < len; d += step, i++) { const u = d / len, [x, y] = at(u), a = dir(u) + (i % 2 ? 1 : -1) * (0.35 + r() * (layer ? 0.65 : 0.95)); sprig(g, r, x + (r() - 0.5) * 12 * f, y + (r() - 0.5) * 12 * f, a, [48, 42, 34][layer] * f * (0.8 + r() * 0.4), cs[r() > 0.5 ? 1 : 0], layer === 2 && r() < 0.42, f); } });
};
/** a bauble from every side, on its thread: the pattern goes round the ball, 16 pictures to one step of it (92 x 164, the ball's middle at 46, 118) */
const THREAD = 60;
const ballFrames = (scale: number, base: string, dark: string, ink: string, kind: number): Still[] => Array.from({ length: 16 }, (_, f) => still(92, 104 + THREAD, scale, (g) => {
  const R = 40, cx = 46, cy = 58 + THREAD; g.strokeStyle = '#8a6a12'; g.lineWidth = 4.4; g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, cy - R - 12); g.stroke(); g.strokeStyle = '#ffe08a'; g.lineWidth = 2.4; g.stroke();
  g.fillStyle = INK; g.fillRect(cx - 11, cy - R - 11, 22, 15); g.beginPath(); g.arc(cx, cy, R + 2.8, 0, TAU); g.fill();
  g.fillStyle = '#d9a520'; g.fillRect(cx - 9, cy - R - 9, 18, 13); g.strokeStyle = '#ffe08a'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy - R - 11, 5, 0, TAU); g.stroke(); g.fillStyle = '#ffe08a'; g.fillRect(cx - 9, cy - R - 9, 5, 13);
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = base; g.fill(); g.clip();
  const turn = (f / 16) * (TAU / 6);
  for (let i = -3; i <= 3; i++) for (const [la, z, odd] of [[0, 1, 0], [0.62, 0.6, 0.5], [-0.62, 0.6, 0.5]] as const) { const lo = turn + (i + odd) * (TAU / 6), cl = Math.cos(lo); if (cl < 0.03) continue; g.save(); g.translate(cx + Math.sin(lo) * Math.cos(la) * R, cy + Math.sin(la) * R); g.scale(cl, 1); g.fillStyle = ink; if (kind === 0) starPath(g, 0, 0, 13 * z, 5.6 * z); else if (kind === 1) starPath(g, 0, 0, 15 * z, 6 * z, 4); else { g.beginPath(); g.arc(0, 0, 8.5 * z, 0, TAU); } g.fill(); g.restore(); }
  if (kind === 2) { g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, cy - 13, R, 5, 0, 0, Math.PI); g.moveTo(cx + R, cy + 13); g.ellipse(cx, cy + 13, R, 5, 0, 0, Math.PI); g.stroke(); }
  g.fillStyle = dark; g.globalAlpha = 0.5; g.beginPath(); g.arc(cx, cy, R + 1, 0, TAU); g.arc(cx - 11, cy - 12, R + 3, 0, TAU, true); g.fill('evenodd'); g.globalAlpha = 1; g.restore();
  g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(cx - 15, cy - 18, 11, 7, -0.7, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(cx + 20, cy + 20, 8, 3.5, -0.8, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.6; g.beginPath(); g.arc(cx, cy, R - 0.8, 0, TAU); g.stroke();
}));
/** a bauble on its thread, hung from x, y: `len` of thread shows above the cap */
const ball = (g: G, a: Still, x: number, y: number, rot: number, k: number, len: number): void => { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(a.c, -46 * k, len - (THREAD + 4) * k, 92 * k, (104 + THREAD) * k); g.restore(); };
/** frost ferns, growing from a place: each short line with the time it appears (0 to 1) */
interface Rime { t: number; x0: number; y0: number; x1: number; y1: number; w: number }
const fern = (out: Rime[], r: () => number, x: number, y: number, a: number, len: number, t0: number, t1: number, depth = 0): void => {
  const n = depth === 2 ? 1 : Math.max(3, Math.round(len / (depth ? 7 : 15))), bend = (r() - 0.5) * (depth ? 0.05 : 0.09);
  for (let i = 0; i < n; i++) { const st = len / n, nx = x + Math.cos(a) * st, ny = y + Math.sin(a) * st, t = t0 + ((t1 - t0) * i) / n, left = 1 - i / n; out.push({ t, x0: x, y0: y, x1: nx, y1: ny, w: (depth === 0 ? 3.6 : depth === 1 ? 2.1 : 1.3) * (0.4 + left * 0.6) }); x = nx; y = ny; a += bend;
    if (depth < 2 && i > 0) for (const sd of [-1, 1]) { const l = len * (depth ? 0.3 : 0.4) * (left * 0.85 + 0.12) * (0.75 + r() * 0.4); if (l > 6) fern(out, r, x, y, a + sd * (0.95 + r() * 0.15), l, t, Math.min(1, t + (t1 - t0) * 0.35), depth + 1); } }
};

/** the frame is made once the small drawings are here, a piece a frame: three strips of garland with their dark bulbs, and where everything hangs */
const hang = (s: Stage, st: Win, W: number, H: number): Todo => {
  const r = rng(24), q = s.k * Math.min(1.5, s.dpr), f = 0.66, strips: Strip[] = [], todo: Todo = []; let count = 0, hn = 0;
  const stamp = (g: G, p: Part, x: number, y: number, rot: number, k: number): void => { const a = art(s, p); if (!a) return; g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k); g.drawImage(a.c, p.b[0] - a.m, p.b[1] - a.m, p.b[2] + a.m * 2, p.b[3] + a.m * 2); g.restore(); };
  /** the wire, the small things tucked into the green, and the bulbs (dark: a lit one is drawn over it) */
  const trim = (g: G, at: (u: number) => Pt, len: number, side: number): void => {
    const n = Math.max(2, Math.round(len / 62)); g.strokeStyle = st.ny ? '#5b4310' : '#0a3a20'; g.lineWidth = 2.2; g.beginPath();
    for (let i = 0; i <= n * 8; i++) { const u = i / (n * 8), [x, y] = at(u), o = Math.sin(u * n * Math.PI) * 10; g.lineTo(x + (side ? o : 0), y + (side ? 0 : o)); } g.stroke();
    const bits = st.ny ? [CONE] : [CONE, HOLLY, CANE, HOLLY], m = Math.max(2, Math.round(len / 170));
    for (let i = 0; i < m; i++) { const u = (i + 0.8) / (m + 0.6), [x, y] = at(u), p = bits[i % bits.length]; stamp(g, p, x + (side ? (i % 2 ? 7 : -5) : 0), y + (p === CONE ? 0 : -3), (r() - 0.5) * 0.7 + (p === CANE ? 0.3 : 0), p === HOLLY ? 0.66 : 0.6); }
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, [x, y] = at(u), o = i % 2 ? -10 : 10, bx = x + (side ? o : 0), by = y + (side ? 0 : o), c = count % 5; st.bulbs.push({ x: bx, y: by, c, n: count++ });
      g.fillStyle = '#16232b'; g.beginPath(); g.ellipse(bx, by, 6.4, 8.4, 0, 0, TAU); g.fill(); g.globalAlpha = 0.55; g.fillStyle = st.cols[c]; g.beginPath(); g.ellipse(bx, by, 5, 7, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
  };
  /** one strip: its three layers of green and its trim, each in a frame of its own */
  const strip = (x: number, y: number, w: number, h: number, fx: number, fy: number, at: (u: number) => Pt, len: number, side: number, first?: (g: G) => void, last?: (g: G) => void): void => {
    const a = still(w, h, q, (g) => { g.translate(-x, -y); }), g = a.c.getContext('2d'); if (!g) return;
    for (let layer = 0; layer < 3; layer++) todo.push(() => { if (!layer) first?.(g); garland(g, r, at, len, st.ny, f, layer); });
    todo.push(() => { trim(g, at, len, side); last?.(g); strips.push({ a, x, y, fx, fy }); });
  };
  // along the top, in shallow swags, with a fan of pine in each corner
  const n = Math.max(2, Math.round(W / 480)), topAt = (u: number): Pt => { const v = (u * n) % 1; return [-16 + (W + 32) * u, 13 + 104 * v * (1 - v)]; };
  strip(0, -24, W, 132, 0, -150, topAt, W * 1.02, 0, (g) => { for (const right of [false, true]) for (let i = 0; i < 18; i++) { const a = 0.1 + (i / 17) * 1.4; sprig(g, r, right ? W - 4 : 4, 6, right ? Math.PI - a : a, (58 + r() * 34) * f * (1.25 - Math.abs(a - 0.8) * 0.3), (st.ny ? GOLDS : GREENS)[i % 3][i % 2], false, f); } },
    (g) => { if (!st.ny) { stamp(g, HOLLY, 52, 44, 0.5, 0.74); stamp(g, HOLLY, W - 52, 44, -0.5, 0.74); } });
  for (let i = 0; i < n; i++) { const us = i === 0 || i === n - 1 ? [0.36, 0.68] : [0.25, 0.5, 0.75]; for (const v of us) { const [x, y] = topAt((i + (i === n - 1 ? 1 - v : v)) / n); st.hung.push({ x, y: y + 6, r: v === 0.5 ? 0.66 : 0.58, kind: hn % 4, ph: r() * 6, len: v === 0.5 ? 16 : 8, n: hn++, over: false }); } }
  for (let i = 1; i < n; i++) st.bows.push({ x: (W * i) / n, y: 12, z: i * 2 === n ? 0.62 : 0.54, ph: i * 1.7 });
  for (const right of [false, true]) st.hung.push({ x: right ? W - 108 : 108, y: 58, r: 0.8, kind: hn % 4, ph: r() * 6, len: 26, n: hn++, over: true });
  // a slim run down each side: the left one stops well above the clock
  for (const right of [false, true]) { const L = right ? H - 252 : Math.min(H * 0.56, H - 470), bx = right ? W - 24 : 24, d = right ? -1 : 1, at = (u: number): Pt => [bx + Math.sin(u * 7.5) * 7 * d, 58 + (L - 58) * u], x0 = right ? W - 92 : -8;
    strip(x0, 0, 100, L + 24, -d * 130, 0, at, L - 58, d);
    for (const u of right ? [0.24, 0.5, 0.78] : [0.34, 0.72]) { const [x, y] = at(u); st.hung.push({ x: x + d * 36, y: y - 8, r: 0.5, kind: hn % 4, ph: r() * 6, len: 8, n: hn++, over: true }); }
    st.bows.push({ x: bx + d * 8, y: L - 2, z: 0.5, ph: right ? 4 : 2.6 }); }
  const B = st.ny ? BOWG : BOW, T = st.ny ? TAILG : TAIL;
  todo.push(() => { st.bow = still(210, 190, q * 0.66, (g) => { stamp(g, T, 97, 66, 0.14, 1); g.save(); g.translate(113, 66); g.scale(-1, 1); stamp(g, T, 0, 0, 0.14, 1); g.restore(); stamp(g, B, 105, 58, 0, 1); }); st.strips = strips; });
  return todo;
};

const windowAct: Act<Win> = { id: 'sv-window', modes: ['art'], kind: 'both', ms: Infinity,
  start(s) {
    const q = s.k * Math.min(1.5, s.dpr), ny = s.fest.startsWith('ny'); ready(s, [BOW, TAIL, BOWG, TAILG, CONE, CANE, HOLLY, ny ? BALLOONS : DRIFT]);
    const kinds = ny ? [['#f0b92e', '#7d5a14', '#fff6d6'], ['#dfe6f2', '#66718a', '#7c3aed'], ['#3b2a8f', '#120b3d', '#ffd23f'], ['#ff5d8f', '#8d1748', '#ffffff']] : [['#e02b41', '#6b0718', '#ffd98a'], ['#f2b526', '#8a5a08', '#ffffff'], ['#1c6fd0', '#0a2a66', '#dff3ff'], ['#23a05a', '#0a4a26', '#ffe08a']];
    const cols = ny ? ['#ffd23f', '#ffffff', '#ffb02e', '#c9b6ff', '#ffe9a8'] : BRIGHT.slice(0, 5);
    const st: Win = { ny, todo: [], phase: 0, strips: null, from: 0, bulbs: [], hung: [], bows: [], cols, bow: null, duck: 0, warm: 0, tries: 0, rip: { n: 0, at: -1e9 }, flare: -1e9, glint: glint(q), lantern: glow(q * 0.5, 92, [[0, 'rgba(255,214,120,.78)'], [0.4, 'rgba(255,170,60,.3)'], [1, 'rgba(255,150,40,0)']]), balls: [],
      lamps: cols.map((c) => still(64, 64, q, (g) => { const o = g.createRadialGradient(32, 32, 3, 32, 32, 32); o.addColorStop(0, `${c}f2`); o.addColorStop(0.34, `${c}70`); o.addColorStop(1, `${c}00`); g.fillStyle = o; g.fillRect(0, 0, 64, 64); g.fillStyle = c; g.beginPath(); g.ellipse(32, 32, 6, 8, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.86)'; g.beginPath(); g.ellipse(31.4, 31, 3.2, 4.8, 0, 0, TAU); g.fill(); })) };
    kinds.forEach(([a, b, c], i) => st.todo.push(() => { st.balls[i] = ballFrames(q * 0.8, a, b, c, i % 3); }));
    return st;
  },
  draw(s, age, st) {
    const { g } = s, W = s.w / s.k, H = s.h / s.k, C = st.ny ? BALLOONS : DRIFT;
    if (st.phase < 2) { if (!made(st.todo)) return; if (!st.phase) { if (!ready(s, [st.ny ? BOWG : BOW, st.ny ? TAILG : TAIL, CONE, CANE, HOLLY, C])) return; st.todo = hang(s, st, W, H); st.phase = 1; return; } st.phase = 2; st.from = age; }
    const a = age - st.from, t = age / 1000, ku = (s.t - KNOCK.at) / 1000, kn = ku >= 0 && ku < 4 ? KNOCK.amp * Math.exp(-ku * 1.3) : 0, bow = st.bow;
    g.scale(s.k, s.k);
    // nothing rests on the same pixels all day: the whole frame wanders a few pixels, very slowly
    g.translate(Math.sin(t / 53) * 3 + Math.sin(t / 17) * 1.2, Math.cos(t / 41) * 2.6);
    // the baubles along the top first: their threads go up behind the garland (those in the corners and down the sides hang in front of it)
    const hangAll = (over: boolean): void => { for (const h of st.hung) { const born = seg(a, 500 + h.n * 55, 1500 + h.n * 55); if (born <= 0 || h.over !== over) continue;
      const hu = h.hit === undefined ? 9 : (s.t - h.hit) / 1000, hk = hu >= 0 && hu < 4.5 ? Math.exp(-hu * 1.35) : 0; // (0.39.13) a touched bauble swings on its own
      const sw = Math.sin(t * 1.15 + h.ph) * 0.055 + Math.sin(t * 0.47 + h.ph * 2) * 0.03 + (1 - born) * Math.sin(a / 110 + h.ph) * 0.4 + kn * Math.sin(ku * 7 + h.ph) * 0.3 + hk * Math.sin(hu * 8.5) * 0.62, fr = st.balls[h.kind], i = ((Math.floor(t * 4.4 + h.ph * 9 + Math.sin(t * 0.4 + h.ph) * 10) % 16) + 16) % 16;
      ball(g, fr[i], h.x, h.y - (1 - outBounce(born)) * 170, sw, h.r, h.len);
      const gl = (t * 0.19 + h.ph) % 3; if (gl < 0.2 && born >= 1) { const z = Math.sin((gl / 0.2) * Math.PI), dy = h.len + 42 * h.r; mid(g, st.glint, h.x - 12 * h.r - Math.sin(sw) * dy, h.y + Math.cos(sw) * dy, z * (0.5 + h.r * 0.6), 1); g.globalAlpha = 1; } } };
    hangAll(false); const strips = st.strips; if (!strips) return;
    for (const [i, p] of strips.entries()) { const e = i ? outBack(seg(a, 250, 1350)) : outBounce(seg(a, 0, 1300)); g.drawImage(p.a.c, p.x + p.fx * (1 - e), p.y + p.fy * (1 - e), p.a.w, p.a.h); }
    hangAll(true);
    // the lights: three slow patterns, one melting into the next (a wave along the garland, colour by colour, each to its own time)
    const sc = (t / 28) % 3, s0 = Math.floor(sc), mix = smooth(seg(sc - s0, 0.86, 1)), flash = kn * (0.5 + 0.5 * Math.sin(ku * 14)), ru = (s.t - st.rip.at) / 1000;
    const pat = (k: number, b: Bulb): number => (k === 0 ? Math.sin(t * 0.9 - b.n * 0.4) : k === 1 ? Math.sin(t * 0.75 + b.c * (TAU / 5)) : Math.sin(t * (0.5 + ((b.n * 7) % 5) * 0.13) + b.n * 2.4)) * 0.5 + 0.5;
    for (const b of st.bulbs) { const born = seg(a, 1500 + b.n * 26, 1800 + b.n * 26); if (born <= 0) continue; let on = mix > 0 ? pat(s0, b) * (1 - mix) + pat((s0 + 1) % 3, b) * mix : pat(s0, b); on = Math.max(0.1 + 0.9 * on * on, flash); if (ru < 2.6) { const w = ru * 22 - Math.abs(b.n - st.rip.n); if (w > 0 && w < 7) on = Math.max(on, 1 - w / 7); } if (on * born > 0.06) mid(g, st.lamps[b.c], b.x, b.y, 0.8 + on * 0.26, born * on); }
    g.globalAlpha = 1;
    // now and then a line of glints runs round the lights
    const run = ((t % 47) - 42) / 3.4; if (run > 0 && run < 1) { for (const b of st.bulbs) { const d = 1 - Math.abs(b.n / st.bulbs.length - run) * 12; if (d > 0) mid(g, st.glint, b.x, b.y - 3, d * 0.8, 1); } g.globalAlpha = 1; }
    if (bow) for (const [i, b] of st.bows.entries()) { const e = outBack(seg(a, 1250 + i * 140, 1750 + i * 140)); if (e <= 0) continue; g.save(); g.translate(b.x, b.y); g.rotate(Math.sin(t * 0.85 + b.ph) * 0.035 + kn * Math.sin(ku * 6 + b.ph) * 0.12); g.scale(b.z * e * (1 + Math.sin(t * 1.3 + b.ph) * 0.012), b.z * e * (1 - Math.sin(t * 1.3 + b.ph) * 0.012)); g.drawImage(bow.c, -105, -58, 210, 190); g.restore(); }
    // the corner at the foot: a lantern in the snow (balloons at New Year), which steps aside for a performance
    st.duck += ((s.t < CORNER.until ? 1 : 0) - st.duck) * Math.min(1, s.dt * 4.5);
    const up = (1 - outBack(seg(a, 700, 1900))) * 250 + smooth(clamp(st.duck)) * 240;
    const fu = (s.t - st.flare) / 1000, fl = fu >= 0 && fu < 1.6 ? Math.exp(-fu * 2.4) : 0; // (0.39.13) touched, the corner hops and its lantern flares
    if (up < 236) { const x = W - 244, y = H - 186 + up + (st.ny ? Math.sin(t * 0.8) * 4 : 0) - fl * 16 * Math.abs(Math.sin(fu * 9)); put(s, C, x, y, (st.ny ? Math.sin(t * 0.6) * 0.02 : 0) + fl * Math.sin(fu * 18) * 0.03, 0.72); if (!st.ny) { mid(g, st.lantern, x + 85, y + 78, (1 + 0.05 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23)) * (1 + fl * 0.6), Math.min(1, 0.78 + 0.12 * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 17) + fl * 0.3)); g.globalAlpha = 1; } }
    // between whiles, the casts of the performances are made ready, one drawing at a time
    if (!s.phone && a > 2600) { const list = st.ny ? CAST_NY : CAST_XMAS; if (st.warm < list.length && (art(s, list[st.warm], 90_000) || ++st.tries > 240)) { st.warm++; st.tries = 0; } }
  },
  /** (0.39.13) A touch reaches the garland only on a screen locked to the screensaver (any other touch wakes the panel): a bauble swings on its own,
   *  a lamp sends a wave of light both ways along the string, a bow or the greenery shakes the whole garland, and the corner at the foot hops. */
  tap(s, x, y, _age, st) {
    if (st.phase < 2) return false; const X = x / s.k, Y = y / s.k, W = s.w / s.k, H = s.h / s.k;
    let best: Hung | null = null, bd = Infinity;
    for (const h of st.hung) { const d = (X - h.x) ** 2 + (Y - (h.y + h.len + 30 * h.r)) ** 2; if (d < (38 * h.r + 18) ** 2 && d < bd) { bd = d; best = h; } }
    if (best) { best.hit = s.t; s.dust(x, y, 8); s.sound('jingle'); return true; }
    for (const b of st.bulbs) if ((X - b.x) ** 2 + (Y - b.y) ** 2 < 26 * 26) { st.rip = { n: b.n, at: s.t }; s.dust(x, y, 5); s.sound('found'); return true; }
    if (X > W - 250 && Y > H - 190 && st.duck < 0.5) { st.flare = s.t; s.dust(x, y, 10); s.sound('pop'); return true; }
    for (const b of st.bows) if ((X - b.x) ** 2 + (Y - (b.y + 30 * b.z)) ** 2 < (74 * b.z) ** 2) { knock(s, 0.9); s.dust(x, y, 8); s.sound('jingle'); return true; }
    if (Y < 118 || X < 84 || X > W - 84) { knock(s, 0.5); s.dust(x, y, 4); s.sound('jingle'); return true; }
    return false;
  } };

/* ================================================================== *
 * The toy steam train
 * ================================================================== */
const santaHat = (x: number, y: number, k: number, rot = 0): string => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><path d="M-30 0 C-30 -40 0 -58 40 -40 C26 -36 28 -18 30 0Z" fill="#d7263d"/><path d="M4 -44 C20 -48 32 -44 40 -40 C26 -36 28 -18 30 0 H16 C18 -20 16 -36 4 -44Z" fill="#b31a30"/><rect x="-37" y="-8" width="74" height="17" rx="8.500" fill="#fff"/><circle cx="43" cy="-38" r="11" fill="#fff"/></g>`;
const box = (x: number, y: number, w: number, h: number, c: string, d: string, r: string): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${c}"/><rect x="${x + w * 0.74}" y="${y}" width="${w * 0.26}" height="${h}" rx="5" fill="${d}"/><rect x="${x + w * 0.4}" y="${y}" width="${w * 0.2}" height="${h}" fill="${r}"/><rect x="${x - 4}" y="${y - 6}" width="${w + 8}" height="15" rx="4" fill="${c}"/><rect x="${x + w * 0.4}" y="${y - 6}" width="${w * 0.2}" height="15" fill="${r}"/><path d="M${x + w / 2} ${y - 5} c-${w * 0.36} -${w * 0.4} -${w * 0.46} 2 0 0 c${w * 0.36} -${w * 0.4} ${w * 0.46} 2 0 0" fill="none" stroke="${r}" stroke-width="6"/>`;
const LOCO_IN = P('loco-in', [10, -258, 126, 190], '<rect x="16" y="-250" width="114" height="176" fill="#3a2012"/><rect x="34" y="-236" width="76" height="72" fill="#8a4a20"/><circle cx="72" cy="-176" r="38" fill="#ffb347" opacity=".45"/>');
const LOCO = P('loco', [-16, -306, 430, 300], `
  <path d="M334 -76 L404 -16 H322 V-76Z" fill="#c98f0c"/><path d="M338 -70 L394 -18 M334 -52 L372 -18 M330 -34 L350 -18" stroke="#ffe08a" stroke-width="6"/>
  <rect x="0" y="-84" width="346" height="24" rx="5" fill="#8d1226"/><rect x="0" y="-84" width="346" height="7" fill="#ffd23f"/>
  <rect x="120" y="-194" width="206" height="112" rx="12" fill="#d7263d"/><rect x="120" y="-122" width="206" height="40" rx="12" fill="#a81730"/><rect x="128" y="-186" width="180" height="13" rx="6.500" fill="#ff7d8a"/>
  <rect x="160" y="-196" width="10" height="116" fill="#ffd23f"/><rect x="246" y="-196" width="10" height="116" fill="#ffd23f"/>
  <rect x="308" y="-200" width="34" height="124" rx="10" fill="#2b3440"/><rect x="314" y="-200" width="8" height="124" fill="#5a6878"/><circle cx="346" cy="-138" r="8" fill="#ffd23f"/>
  <path d="M268 -194 L274 -246 H262 L252 -276 H322 L312 -246 H300 L306 -194Z" fill="#2b3440"/><rect x="246" y="-286" width="82" height="15" rx="7.500" fill="#ffd23f"/><path d="M264 -268 L272 -248 M280 -240 L277 -200" stroke="#6b7b8d" stroke-width="6" stroke-linecap="round"/>
  <path d="M182 -194 C182 -232 236 -232 236 -194Z" fill="#ffd23f"/><path d="M212 -222 C234 -220 236 -206 236 -194 H216Z" fill="#c98f0c"/><path d="M178 -196 h62" stroke="#c98f0c" stroke-width="7" stroke-linecap="round"/>
  <path d="M6 -262 H140 V-70 H6Z M36 -238 V-162 H108 V-238Z" fill-rule="evenodd" fill="#1c7a45"/><path d="M118 -262 H140 V-70 H118Z" fill="#125832"/><rect x="32" y="-242" width="80" height="84" rx="6" fill="none" stroke="#ffd23f" stroke-width="7"/>
  <circle cx="72" cy="-116" r="27" fill="none" stroke="#5cc47c" stroke-width="13"/><circle cx="72" cy="-116" r="27" fill="none" stroke="#1f9d57" stroke-width="13" stroke-dasharray="6 5"/><g fill="#ff4d5e"><circle cx="50" cy="-130" r="5"/><circle cx="92" cy="-126" r="5"/><circle cx="54" cy="-98" r="5"/></g><path d="M72 -90 l-17 -10 v20z M72 -90 l17 -10 v20z" fill="#e02b41"/>
  <path d="M-10 -264 C20 -292 126 -292 156 -264 L150 -250 H-4Z" fill="#d7263d"/><path d="M-12 -266 C18 -302 130 -302 158 -266 C146 -258 140 -272 126 -264 C112 -256 104 -272 88 -266 C70 -258 60 -274 42 -266 C26 -258 10 -274 -12 -266Z" fill="#fff"/>
  <path d="M342 -196 h26 l8 -9 v40 l-8 -9 h-26z" fill="#ffd23f"/><ellipse cx="377" cy="-185" rx="7" ry="20" fill="#fff8d8"/>
  <rect x="262" y="-70" width="62" height="34" rx="8" fill="#ffd23f"/><rect x="262" y="-52" width="62" height="16" rx="8" fill="#c98f0c"/>`);
const KOALA = P('koala', [-46, -72, 92, 90], '<circle cx="-30" cy="-46" r="17" fill="#8c98a6"/><circle cx="30" cy="-46" r="17" fill="#8c98a6"/><circle cx="-30" cy="-45" r="9" fill="#f3d3d6"/><circle cx="30" cy="-45" r="9" fill="#f3d3d6"/><ellipse cx="0" cy="8" rx="32" ry="20" fill="#2a5fb0"/><ellipse cx="0" cy="-28" rx="33" ry="30" fill="#a3afbc"/><ellipse cx="0" cy="-21" rx="9" ry="13" fill="#2b2430"/><circle cx="-15" cy="-31" r="4.500" fill="#20130b"/><circle cx="15" cy="-31" r="4.500" fill="#20130b"/><circle cx="-13.500" cy="-32.500" r="1.600" fill="#fff"/><circle cx="16.500" cy="-32.500" r="1.600" fill="#fff"/><path d="M-11 -7 q11 9 22 0" stroke="#2b2430" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M-28 -46 C-28 -70 28 -70 28 -46Z" fill="#2a5fb0"/><path d="M-30 -46 H38" stroke="#1a3f7a" stroke-width="7" stroke-linecap="round"/><path d="M-14 4 L14 14 M-14 14 L14 4" stroke="#e02b41" stroke-width="7" stroke-linecap="round"/>');
const PAW = P('paw', [-12, -66, 24, 74], '<path d="M0 0 V-46" stroke="#2a5fb0" stroke-width="16" stroke-linecap="round"/><circle cx="0" cy="-52" r="11" fill="#a3afbc"/>');
const car = (id: string, c: string, d: string): Part => P(`car-${id}`, [-6, -122, 212, 106], `<rect x="4" y="-46" width="192" height="16" rx="5" fill="#4a2c18"/><path d="M0 -108 H200 L190 -38 H10Z" fill="${c}"/><path d="M0 -108 H200 L195 -74 H5Z" fill="#fff" opacity=".16"/><path d="M12 -54 H188 L190 -38 H10Z" fill="${d}"/><path d="M8 -58 H192" stroke="#ffd23f" stroke-width="5"/>${[30, 65, 100, 135, 170].map((x) => `<path d="M${x} -98 l4 8 9 1 -7 6 2 9 -8 -4 -8 4 2 -9 -7 -6 9 -1z" fill="#ffd23f"/>`).join('')}<path d="M-4 -114 H204 q4 10 -8 10 q-10 14 -22 1 q-14 12 -26 0 q-12 10 -24 -1 q-16 14 -28 0 q-12 10 -24 0 q-14 12 -26 0 q-12 12 -24 1 q-14 8 -22 -1 q-6 -2 0 -10z" fill="#fff"/>`);
const CARS = [car('a', '#1c7a45', '#0f5230'), car('b', '#2a6fd0', '#184a94'), car('c', '#7c3aed', '#5220ab'), car('d', '#e02b41', '#a3142a'), car('e', '#f08a24', '#b85f0c')];
const LOAD = P('load', [-96, -150, 192, 160], box(-88, -56, 74, 64, '#e63946', '#b31a30', '#fff') + box(6, -48, 78, 56, '#ffd23f', '#d9a520', '#e63946') + box(-50, -110, 66, 52, '#3a86ff', '#2461c4', '#ffd23f')), LOAD2 = P('load2', [-34, -66, 68, 76], box(-24, -32, 48, 40, '#ff8ad0', '#d45aa4', '#fff'));
const DINO = P('dino', [-84, -150, 170, 170], '<path d="M-52 -96 l-24 -6 12 24 -22 4 18 20 -18 12 22 14z" fill="#ff9f43"/><path d="M-62 20 C-70 -60 -56 -140 -12 -146 C28 -148 34 -108 34 -70 C36 -34 52 -4 48 20Z" fill="#3fae5a"/><path d="M-6 20 C-8 -40 4 -84 26 -94 C36 -66 52 -10 48 20Z" fill="#c9efb0"/><g fill="#2b8a45"><circle cx="-38" cy="-84" r="8"/><circle cx="-44" cy="-48" r="10"/><circle cx="-24" cy="-22" r="7"/></g><path d="M-40 -110 C-10 -90 20 -90 34 -100 L36 -82 C10 -72 -20 -76 -46 -92Z" fill="#e02b41"/><path d="M-34 -96 l-16 44 18 6 12 -44z" fill="#e02b41"/><path d="M-46 -58 l18 6" stroke="#fff" stroke-width="5"/>');
const DHEAD = P('dhead', [-60, -124, 170, 138], `<path d="M-34 12 C-52 -40 -34 -76 14 -74 C44 -73 60 -62 82 -58 C108 -54 106 -22 84 -18 L22 -8 C12 14 -20 26 -34 12Z" fill="#46bd63"/><path d="M84 -18 L22 -8 L18 -16 L96 -30 C94 -24 90 -20 84 -18Z" fill="#2b8a45"/><path d="M36 -12 l5 10 6 -12z M54 -15 l5 10 6 -12z M71 -18 l5 9 5 -11z" fill="#fff"/><circle cx="88" cy="-46" r="4" fill="#1f6b35"/><circle cx="40" cy="-30" r="9" fill="#ff8f7a" opacity=".5"/>${santaHat(-6, -68, 0.86, -12)}`);
const DJAW = P('djaw', [-20, -12, 110, 40], '<path d="M-10 -4 L70 -8 C84 -4 80 16 60 16 L10 20 C-6 20 -14 8 -10 -4Z" fill="#3fae5a"/><path d="M8 -4 L64 -7 C66 4 50 8 30 8 C18 8 10 4 8 -4Z" fill="#c2355a"/>');
const ROOB = P('roob', [-56, -128, 110, 146], '<path d="M-46 18 C-54 -40 -34 -112 -4 -120 C18 -122 26 -94 30 -60 C34 -30 42 -6 40 18Z" fill="#c07d49"/><path d="M0 18 C-6 -30 4 -78 20 -90 C30 -60 42 -10 40 18Z" fill="#efd3ad"/><path d="M-22 -110 q20 14 42 2 l6 16 q-26 16 -52 0z" fill="#2f9e62"/><path d="M-16 -98 l-20 40 17 7 16 -40z" fill="#2f9e62"/>');
const ROOH = P('rooh', [-50, -106, 250, 126], `<ellipse cx="-20" cy="-66" rx="10" ry="30" transform="rotate(-26 -20 -66)" fill="#a8683a"/><ellipse cx="-20" cy="-64" rx="5" ry="21" transform="rotate(-26 -20 -64)" fill="#f3c3b0"/><path d="M-26 -6 C-32 -44 4 -56 26 -38 L62 -22 C78 -14 74 8 56 8 L12 10 C-8 14 -24 8 -26 -6Z" fill="#c07d49"/><path d="M30 -14 L62 -20 C78 -14 74 8 56 8 L26 8Z" fill="#efd3ad"/><circle cx="26" cy="2" r="9" fill="#ff8f7a" opacity=".5"/><circle cx="69" cy="-13" r="7" fill="#2b1a10"/>
  <path d="M66 2 H150" stroke="#d9a520" stroke-width="10" stroke-linecap="round"/><path d="M140 -8 C162 -8 172 -20 184 -34 C196 -20 196 24 184 38 C172 24 162 12 140 12Z" fill="#ffd23f"/><ellipse cx="185" cy="2" rx="8" ry="35" fill="#a87708"/><path d="M92 2 q-10 26 18 26 h22 q22 0 14 -26" stroke="#ffd23f" stroke-width="8" fill="none"/><path d="M104 -16 v18 M118 -16 v18 M132 -16 v18" stroke="#ffe99a" stroke-width="8" stroke-linecap="round"/><path d="M68 -2 H146" stroke="#fff3c4" stroke-width="3" stroke-linecap="round"/>${santaHat(-2, -42, 0.68, -18)}`);
const SNOWB = P('snowb', [-66, -108, 132, 126], '<circle cx="0" cy="-38" r="60" fill="#d5e5f4"/><circle cx="-6" cy="-43" r="54" fill="#fff"/><circle cx="4" cy="-52" r="5.500" fill="#2b3440"/><circle cx="6" cy="-28" r="5.500" fill="#2b3440"/><path d="M-36 -86 C-14 -72 20 -72 38 -88 L42 -72 C18 -56 -16 -58 -40 -70Z" fill="#2a9d8f"/><path d="M22 -78 l16 44 -18 6 -14 -44z" fill="#2a9d8f"/><path d="M16 -46 l20 -7" stroke="#ffd23f" stroke-width="5"/>');
const SNOWH = P('snowh', [-44, -82, 100, 90], '<circle cx="0" cy="-36" r="41" fill="#d5e5f4"/><circle cx="-4" cy="-39" r="37" fill="#fff"/><circle cx="-10" cy="-46" r="5" fill="#1c2530"/><circle cx="16" cy="-46" r="5" fill="#1c2530"/><path d="M4 -36 L48 -28 L6 -25Z" fill="#ff8a2b"/><path d="M-14 -20 q16 15 32 1" stroke="#1c2530" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="-22" cy="-30" r="7" fill="#ff9db0" opacity=".7"/>');
const TOPHAT = P('tophat', [-44, -62, 88, 74], '<path d="M-26 0 L-30 -56 H30 L26 0Z" fill="#2b3440"/><path d="M12 -56 H30 L26 0 H12Z" fill="#1a212a"/><rect x="-28" y="-18" width="55" height="13" fill="#e02b41"/><ellipse cx="0" cy="1" rx="42" ry="8" fill="#2b3440"/><path d="M-30 -56 q14 -9 26 -2 q16 -7 34 2 q-12 8 -24 3 q-18 7 -36 -3z" fill="#fff"/>');
const TWIG = P('twig', [-8, -72, 44, 80], '<path d="M0 0 L6 -62 M4 -40 L24 -54 M5 -50 L-4 -62" stroke="#7a4a22" stroke-width="7" stroke-linecap="round" fill="none"/>');
const pup = (id: string, c: string, patch: string, m: string): Part => P(`pup-${id}`, [-52, -112, 116, 122], `<ellipse cx="0" cy="0" rx="36" ry="24" fill="${c}"/><path d="M-26 -10 q26 14 52 0 l2 -9 h-56z" fill="#e02b41"/><circle cx="0" cy="-3" r="7" fill="#ffd23f"/><ellipse cx="0" cy="-42" rx="40" ry="36" fill="${c}"/><ellipse cx="17" cy="-50" rx="16" ry="19" fill="${patch}"/><ellipse cx="0" cy="-26" rx="22" ry="17" fill="${m}"/><ellipse cx="0" cy="-36" rx="9" ry="7" fill="#20130b"/><path d="M0 -30 v6 M-11 -23 q11 8 22 0" stroke="#20130b" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M-6 -18 h13 v9 q-6 8 -13 0z" fill="#ff7d92"/>${santaHat(0, -72, 0.84)}`);
const PUPS = [pup('a', '#e9b76a', '#d79c4a', '#fff1d8'), pup('b', '#f4ece2', '#8a5a36', '#ffffff')], EARS = [P('ear-a', [-14, -6, 28, 54], '<path d="M0 -4 C16 4 16 40 2 46 C-12 40 -14 8 0 -4Z" fill="#c98a3a"/>'), P('ear-b', [-14, -6, 28, 54], '<path d="M0 -4 C16 4 16 40 2 46 C-12 40 -14 8 0 -4Z" fill="#6d4526"/>')];
const CREW = [LOCO_IN, LOCO, KOALA, PAW, ...CARS, LOAD, LOAD2, DINO, DHEAD, DJAW, ROOB, ROOH, SNOWB, SNOWH, TOPHAT, TWIG, ...PUPS, ...EARS];
for (const p of CREW) p.z = 0.62;
const wheel = (scale: number, R: number, n: number): Still => still(R * 2 + 8, R * 2 + 8, scale, (g) => { g.translate(R + 4, R + 4); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, R + 3, 0, TAU); g.fill(); g.fillStyle = '#2b3440'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.fillStyle = '#e8b52c'; g.beginPath(); g.arc(0, 0, R * 0.84, 0, TAU); g.fill(); g.fillStyle = '#7a1022'; g.beginPath(); g.arc(0, 0, R * 0.68, 0, TAU); g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = R * 0.13; g.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.moveTo(0, 0); g.lineTo(Math.cos(a) * R * 0.76, Math.sin(a) * R * 0.76); } g.stroke(); g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(0, 0, R * 0.24, 0, TAU); g.fill(); });
/** the snow tunnel the train comes out of, 300 x 274: its foot at 74, 270, the middle of its mouth 182 along */
const tunnel = (s: Stage, scale: number): Still => still(300, 274, scale, (g) => { g.translate(74, 270); g.lineJoin = 'round';
  const body = new Path2D('M-72 0 C-46 -46 -24 -110 6 -186 C30 -238 68 -262 112 -262 C164 -262 200 -232 208 -170 L216 0Z'), mouth = new Path2D('M150 0 L150 -154 A32 76 0 0 1 214 -154 L214 0Z'), arch = new Path2D('M150 0 L150 -154 A32 76 0 0 1 214 -154 L214 0');
  g.strokeStyle = INK; g.lineWidth = 6; g.stroke(body); const o = g.createLinearGradient(0, -262, 0, 0); o.addColorStop(0, '#ffffff'); o.addColorStop(1, '#c9def2'); g.fillStyle = o; g.fill(body);
  g.fillStyle = 'rgba(150,190,228,.45)'; for (const [x, y, w, h] of [[34, -46, 52, 15], [70, -120, 40, 12], [112, -206, 46, 12], [20, -8, 40, 9]] as const) { g.beginPath(); g.ellipse(x, y, w, h, -0.2, 0, TAU); g.fill(); }
  g.fillStyle = '#fff'; for (const [x, y, r] of [[52, -170, 20], [96, -238, 24], [150, -244, 18], [22, -84, 17]] as const) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  const d = g.createLinearGradient(150, 0, 214, 0); d.addColorStop(0, '#160d24'); d.addColorStop(1, '#3a2752'); g.fillStyle = d; g.fill(mouth);
  g.lineCap = 'butt'; g.strokeStyle = INK; g.lineWidth = 20; g.stroke(arch); g.strokeStyle = '#fff'; g.lineWidth = 14; g.stroke(arch); g.strokeStyle = '#e02b41'; g.setLineDash([13, 13]); g.stroke(arch); g.setLineDash([]);
  const stamp = (p: Part, x: number, y: number, k: number): void => { const a = art(s, p); if (!a) return; g.save(); g.translate(x, y); g.scale(k, k); g.drawImage(a.c, p.b[0] - a.m, p.b[1] - a.m, p.b[2] + a.m * 2, p.b[3] + a.m * 2); g.restore(); };
  stamp(FIR, -22, -52, 0.62); stamp(FIR, 30, -168, 0.8); stamp(HOLLY, 182, -236, 0.7); });
interface Train { big: Still; small: Still; puff: Still; rail: Still | null; hill: Still | null; note: Still[]; glint: Still; flake: Still; lamp: Still; c: Clock }
const TRAIN_MS = 20000, TRAIN_Z = 0.6;
const train: Act<Train> = { id: 'sv-train', modes: ['art'], kind: 'xmas', ms: TRAIN_MS, weight: 1.4, phone: false,
  start(s) {
    const q = s.k * Math.min(1.5, s.dpr); ready(s, CREW);
    return { c: clock(), rail: null, hill: null, big: wheel(q * 0.62, 47, 8), small: wheel(q * 0.62, 25, 6), glint: glint(q), flake: snowflake(q), lamp: glow(q * 0.5, 110, [[0, 'rgba(255,236,170,.95)'], [0.4, 'rgba(255,200,90,.5)'], [1, 'rgba(255,180,60,0)']]),
      puff: still(120, 120, q * 0.7, (g) => { g.lineJoin = 'round'; starPath(g, 60, 63, 38, 21); g.strokeStyle = 'rgba(70,110,160,.7)'; g.lineWidth = 35; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 28; g.stroke(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = 'rgba(178,208,235,.8)'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(60, 62, 34, 0.5, 1.7); g.stroke(); }),
      note: ['#ffd23f', '#ff8ad0', '#4cc3ff'].map((c) => still(50, 60, q * 0.62, (g) => { for (const [w, k] of [[10, '#1b2a44'], [4, c]] as const) { g.strokeStyle = k; g.fillStyle = k; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(24, 44); g.lineTo(24, 10); g.quadraticCurveTo(38, 14, 40, 26); g.stroke(); g.beginPath(); g.ellipse(17, 45, 7, 5.5, -0.4, 0, TAU); g.fill(); g.stroke(); } })) };
  },
  draw(s, age, st) {
    if (!ready(s, CREW) || !ready(s, [HOLLY, FIR])) return; const { g } = s, W = s.w / s.k, H = s.h / s.k, z = TRAIN_Z, base = H - 27, q = s.k * Math.min(1.5, s.dpr);
    // the tunnel stands just clear of the words at the foot; the train runs from its mouth to the right-hand edge
    const x0 = Math.max(W * 0.565, W - 900), xm = x0 + 182, rw = W - xm + 30;
    if (!st.hill) { st.hill = tunnel(s, q); return; }
    if (!st.rail) { st.rail = still(rw, 34, q, (c) => { c.fillStyle = '#dfeaf6'; c.fillRect(0, 13, rw, 21); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 34); c.lineTo(0, 13); for (let x = 0; x < rw; x += 60) c.quadraticCurveTo(x + 30, x % 120 ? 7 : 16, x + 60, 13); c.lineTo(rw, 34); c.fill(); c.fillStyle = INK; c.fillRect(0, 1, rw, 12); c.fillStyle = '#7a4a22'; for (let x = 8; x < rw; x += 44) c.fillRect(x, 9, 24, 10); c.fillStyle = '#5a6878'; c.fillRect(0, 3, rw, 8); c.fillStyle = '#c6d3e0'; c.fillRect(0, 3, rw, 3); }); return; }
    const hill = st.hill, rail = st.rail, t = since(st.c, age), sec = t / 1000; g.scale(s.k, s.k); if (t > 300 && t < TRAIN_MS - 700) corner(s);
    const OUT = 18100, F1 = xm + (430 + 224 * 1.92) * z, FEND = W + 1560 * z + 40;
    const frontAt = (ms: number): number => (ms < 7250 ? key(ms, [[2300, xm - 30], [5150, F1 + 12], [5500, F1], [6950, F1], [7250, F1 - 7]]) : F1 - 7 + (FEND - F1 + 7) * seg(ms, 7250, OUT) ** 1.7);
    const at = (ms: number): number => frontAt(ms) - 430 * z, X = at(t) + (t > 2300 ? Math.sin(t / 178) * 1.4 : 0), run = (X + 2000) / z + smooth(seg(t, 6950, 7800)) * 190;
    const toots = [5750, 6200, 12400, 12850], toot = toots.reduce((m, o) => Math.max(m, t > o && t < o + 380 ? Math.sin(seg(t, o, o + 380) * Math.PI) : 0), 0), brake = ring((t - 5150) / 1000, 3.2, 5.5);
    cry(st.c.done, t > 1500, 'w', () => s.sound('jingle')); cry(st.c.done, t > 5750, 'a', () => { s.sound('pop'); knock(s, 0.7); }); cry(st.c.done, t > 12400, 'b', () => { s.sound('found'); knock(s, 0.9); });
    // the rails and the tunnel come up out of the snow, and go back into it
    const lay = outBack(seg(t, 0, 700)) * (1 - smooth(seg(t, TRAIN_MS - 1200, TRAIN_MS - 500))), rumble = t > 1300 && t < 2500 ? Math.sin(t / 23) * 1.6 * seg(t, 1300, 2300) : 0, phew = ring((t - OUT - 100) / 1000, 2.4, 4);
    g.drawImage(rail.c, xm - 12, H - 30 + (1 - Math.min(1, lay)) * 46, rw, 34);
    if (lay > 0.01) { g.save(); g.translate(x0 + 92 + rumble, H + 4); g.scale(1 + (1 - lay) * 0.25 - phew * 0.05, lay * (1 + phew * 0.06)); g.drawImage(hill.c, -166, -270, 300, 274); g.restore(); }
    shower(g, st.flake, x0 + 90, H - 40, seg(t, 80, 1300), 14, 3, 190, -40, 1.1); shower(g, st.flake, x0 + 90, H - 60, seg(t, TRAIN_MS - 1300, TRAIN_MS - 100), 18, 4, 220, 60, 1.1);
    // something is coming: a lamp in the dark, and steam rolling out of the mouth
    const lampOn = seg(t, 900, 1500) * (1 - seg(t, 2250, 2500)); if (lampOn > 0) { mid(g, st.lamp, xm + 6, base - 92, 0.5 + lampOn * 0.5 + Math.sin(t / 60) * 0.05, lampOn * (0.7 + 0.3 * Math.sin(t / 90))); g.globalAlpha = 1; }
    for (let i = 0; i < 7; i++) { const e = 1250 + i * 150, u = (t - e) / 1500; if (u <= 0 || u >= 1) continue; g.save(); g.translate(xm + 14 + u * 120 + Math.sin(i * 2.3) * 18, base - 110 - u * 150 - Math.sin(i * 1.7) * 26); g.rotate(i + u * 1.5); mid(g, st.puff, 0, 0, 0.25 + 0.6 * Math.sqrt(u), 0.95 * (1 - u) ** 0.8); g.restore(); }
    // steam: star-shaped puffs, each let go where the chimney was (bigger for a toot, and a volley when it sets off)
    for (let i = Math.max(0, Math.floor((t - 2400) / 230)); i * 230 < t; i++) { const e = i * 230, u = (t - e) / 2400, x = at(e) + 287 * z; if (e < 2350 || u > 1 || x < xm + 20 || x > W + 60) continue; const big = toots.some((o) => e > o - 60 && e < o + 400) || (e > 7150 && e < 8300) ? 1.4 : 1; g.save(); g.translate(x - 26 * u - 18 * u * u + Math.sin(i * 2.1 + u * 4) * 10, base - 296 * z - 120 * Math.sqrt(u) * big); g.rotate(i + u * 1.6); mid(g, st.puff, 0, 0, (0.16 + 0.56 * Math.sqrt(u)) * big, 0.95 * (1 - u) ** 0.8); g.restore(); }
    g.globalAlpha = 1; g.save(); g.beginPath(); g.rect(xm, 0, W - xm + 80, H + 40); g.clip(); g.translate(X, base); g.scale(z, z);
    const wh = (a: Still, x: number, R: number): void => { g.save(); g.translate(x, -R); g.rotate(run / R); g.drawImage(a.c, -a.w / 2, -a.h / 2, a.w, a.h); g.restore(); };
    // the carriages, first to last, so the trumpet's bell comes over the one in front: each bumps the next when the engine brakes, and is tugged off again
    for (let i = 0; i < 5; i++) { const cx = -224 * (i + 1) + ring((t - 5200 - i * 80) / 1000, 3, 6) * 9 - ring((t - 7250 - i * 120) / 1000, 2.4, 5) * 7; if (X + cx * z > W + 40 || X + (cx + 232) * z < xm - 10) continue; const j = Math.sin(run / 34 + i * 1.3), hop = -Math.abs(j) * 3.4; g.save(); g.translate(cx, 0); g.fillStyle = '#3a4654'; g.fillRect(192, -46, 40, 8); g.save(); g.translate(100, hop - 104); g.rotate(j * 0.012 + brake * 0.02);
      if (i === 0) { put(s, LOAD, 0, 0, j * 0.02, 1, 1 + j * 0.02); const b = Math.abs(Math.sin(run / 62 + sec * 2)); put(s, LOAD2, 48, -56 - b * 26, Math.sin(run / 62 + sec * 2) * 0.16, 1 + (b < 0.15 ? 0.12 : 0), 1 - (b < 0.15 ? 0.14 : 0)); }
      if (i === 1) { const a = Math.sin(sec * 2.4) * 0.07, roar = Math.max(toot, seg(t % 4200, 2500, 2800) - seg(t % 4200, 3300, 3500)); g.save(); g.rotate(a); put(s, DINO, 0, 0, 0, 1, 1 + Math.sin(sec * 4.8) * 0.015); g.translate(-4, -122); g.rotate(-a * 0.6 - roar * 0.22 + Math.sin(sec * 2.4 - 0.6) * 0.07); put(s, DJAW, 8, -6, 0.04 + roar * 0.42); put(s, DHEAD); eye(g, 22, -50, 13, 0.6, -0.1, roar > 0.5 ? 1.3 : lid(t, 700), '#46bd63'); g.restore(); }
      if (i === 2) { const blow = Math.max(0, Math.sin(sec * 2.1)), a = Math.sin(sec * 2.1 - 0.5) * 0.06; g.save(); g.rotate(a); put(s, ROOB, -14, 0, 0, 1 + blow * 0.03, 1 - blow * 0.02); g.translate(-10, -112); g.rotate(-0.1 - blow * 0.24); put(s, ROOH, 0, 0, 0, 1 + blow * 0.05, 1 - blow * 0.03); eye(g, 14, -24, 9.5, 0.5, 0, blow > 0.55 ? 0 : lid(t, 1500), '#c07d49'); g.restore();
        g.lineCap = 'round'; g.lineJoin = 'round'; const hy = -120 - blow * 28; for (const [w, c] of [[21, INK], [16, '#a8683a']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(2, -76); g.lineTo(52, -58); g.lineTo(102, hy + 22); g.stroke(); }
        for (let n = 0; n < 4; n++) { const u = ((sec * 0.55 + n / 4) % 1); g.save(); g.translate(186 + u * 34 + Math.sin(u * 7 + n) * 12, -150 - u * 150); g.rotate(Math.sin(u * 8 + n) * 0.3); mid(g, st.note[n % 3], 0, 0, 0.6 + u * 0.8, Math.sin(u * Math.PI) * 1.3); g.restore(); } g.globalAlpha = 1; }
      if (i === 3) { const k = 1 + Math.sin(run / 34) * 0.035, wv = Math.sin(sec * 5.5) * 0.35, up = Math.max(0, Math.sin(sec * 1.5)) ** 8; put(s, TWIG, -52, -58, -0.95 - wv * 0.4, -1, 1); put(s, SNOWB, 0, 0, 0, 2 - k, k); put(s, TWIG, 52, -58, 0.7 + wv); g.save(); g.translate(0, -86 * k); g.rotate(Math.sin(sec * 2.7) * 0.11); put(s, SNOWH); put(s, TOPHAT, -2, -70 - up * 48, -0.1 + up * 0.5); g.restore(); }
      if (i === 4) for (const n of [0, 1]) { const b = Math.abs(Math.sin(sec * 3.1 + n * 1.3)), v = Math.cos(sec * 3.1 + n * 1.3) * Math.sign(Math.sin(sec * 3.1 + n * 1.3)); g.save(); g.translate(n ? 46 : -46, 8 - b * 26); g.rotate(Math.sin(sec * 2.2 + n * 2) * 0.12); g.scale(1 + (b < 0.2 ? 0.06 : 0), 1 - (b < 0.2 ? 0.08 : 0)); put(s, PUPS[n]); put(s, EARS[n], 36, -62, -0.3 + v * 0.7); put(s, EARS[n], -36, -62, 0.3 - v * 0.7); const o = lid(t, n * 900); eye(g, -16, -51, 9, 0.2, 0, o, n ? '#f4ece2' : '#e9b76a'); eye(g, 16, -51, 9, 0.2, 0, o, n ? '#8a5a36' : '#d79c4a'); g.restore(); }
      g.restore(); g.save(); g.translate(0, hop); put(s, CARS[i]); g.restore(); wh(st.small, 46, 25); wh(st.small, 154, 25);
      // the last carriage carries a red lamp
      if (i === 4) { g.fillStyle = INK; g.beginPath(); g.arc(-4, -70 + hop, 10, 0, TAU); g.fill(); g.fillStyle = Math.floor(sec * 2.5) % 2 ? '#ff4d5e' : '#ffd0d4'; g.beginPath(); g.arc(-4, -70 + hop, 7, 0, TAU); g.fill(); }
      g.restore(); }
    // the engine: it squashes as it brakes, and stretches for the toot
    const j = -Math.abs(Math.sin(run / 40)) * 2.6; g.save(); g.translate(0, j); g.scale(1 - toot * 0.03 - brake * 0.035, 1 + toot * 0.07 + brake * 0.03);
    put(s, LOCO_IN); put(s, KOALA, 70, -160, Math.sin(sec * 3) * 0.07); put(s, PAW, 100, -166, 0.7 + Math.sin(sec * 8) * 0.4); put(s, LOCO); g.restore();
    wh(st.big, 78, 47); wh(st.big, 196, 47); wh(st.small, 294, 25);
    const a = run / 47, cx = Math.cos(a) * 25, cy = Math.sin(a) * 25; g.lineCap = 'round'; for (const [w, c] of [[15, '#3a4654'], [9, '#eef3f8']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(78 + cx, -47 + cy); g.lineTo(196 + cx, -47 + cy); g.moveTo(196 + cx, -47 + cy); g.lineTo(272, -52); g.stroke(); } g.fillStyle = '#e02b41'; for (const x of [78, 196]) { g.beginPath(); g.arc(x + cx, -47 + cy, 6, 0, TAU); g.fill(); }
    // the lamps along the boiler
    for (let i = 0; i < 6; i++) { g.fillStyle = (Math.floor(sec * 3) + i) % 2 ? BRIGHT[i] : '#fff6d0'; g.beginPath(); g.arc(134 + i * 34, -150 + (i % 2) * 11 + j, 7.5, 0, TAU); g.fill(); }
    g.restore();
    // sparks from the wheels as it brakes; a spray of snow as it sets off; a twinkle where it has gone
    const fx = frontAt(t); shower(g, st.glint, fx - 250 * z, base - 8, seg(t, 5080, 5900), 12, 11, 90, 30, 0.6); shower(g, st.flake, fx - 300 * z, base - 10, seg(t, 7200, 8200), 12, 12, 110, 20, 0.8);
    shower(g, st.glint, W - 60, base - 90, seg(t, OUT - 500, OUT + 900), 16, 13, 170, 50, 0.9);
  } };

/* ================================================================== *
 * Santa looks in
 * ================================================================== */
const SBODY = P('s-body', [-280, 90, 640, 930], '<path d="M-70 110 C-190 130 -236 230 -240 420 L-262 1020 H360 L300 420 C270 230 200 130 70 110Z" fill="#d7263d"/><path d="M130 130 C230 160 280 260 300 420 L360 1020 H190 C220 700 220 400 130 130Z" fill="#a81730"/><path d="M-34 200 L-44 1020 H56 L40 200Z" fill="#fff"/><path d="M20 200 L30 1020 H56 L40 200Z" fill="#dce6ef"/><path d="M-140 150 C-150 110 -100 100 -70 112 C-30 96 40 96 74 112 C110 98 156 112 146 152 C150 190 100 200 70 190 C30 206 -36 206 -70 190 C-104 202 -150 188 -140 150Z" fill="#fff"/>');
const SHEAD = P('s-head', [-136, -110, 272, 220], '<ellipse cx="-108" cy="8" rx="20" ry="25" fill="#eab28c"/><ellipse cx="108" cy="8" rx="20" ry="25" fill="#eab28c"/><ellipse cx="0" cy="0" rx="108" ry="104" fill="#f8cdab"/><circle cx="-68" cy="38" r="24" fill="#ff8f7a" opacity=".55"/><circle cx="68" cy="38" r="24" fill="#ff8f7a" opacity=".55"/><path d="M-108 -40 C-104 -10 -104 20 -98 44 L-84 40 C-92 10 -90 -20 -92 -46Z M108 -40 C104 -10 104 20 98 44 L84 40 C92 10 90 -20 92 -46Z" fill="#fff"/>');
const SBEARD = P('s-beard', [-140, -20, 280, 300], '<path d="M-110 4 C-140 100 -116 196 -50 226 C-28 236 -12 250 0 272 C12 250 30 236 52 226 C118 196 140 100 110 4 C96 52 60 66 0 66 C-60 66 -96 52 -110 4Z" fill="#fff"/><path d="M-84 110 C-78 160 -56 190 -30 204 M-40 130 C-38 176 -18 204 0 228 M84 110 C80 160 58 190 32 204 M40 130 C38 176 20 204 4 224" stroke="#d3dfea" stroke-width="7" stroke-linecap="round" fill="none"/>');
const STASH = P('s-tash', [-104, 30, 208, 78], '<path d="M0 54 C-20 34 -74 40 -98 90 C-70 86 -30 100 0 78 C30 100 70 86 98 90 C74 40 20 34 0 54Z" fill="#fff" stroke="#cdd9e5" stroke-width="4" stroke-linejoin="round"/>');
const SNOSE = P('s-nose', [-94, 6, 188, 62], '<ellipse cx="0" cy="36" rx="29" ry="24" fill="#f0957c"/><ellipse cx="-9" cy="28" rx="9" ry="6" fill="#ffd3c4"/>');
const SBROW = P('s-brow', [-36, -18, 72, 34], '<path d="M-28 8 C-16 -12 14 -14 30 4 C14 2 -8 4 -28 8Z" fill="#9fb2c6" stroke="#9fb2c6" stroke-width="16" stroke-linejoin="round"/><path d="M-28 8 C-16 -12 14 -14 30 4 C14 2 -8 4 -28 8Z" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round"/><path d="M-22 10 C-8 4 12 4 24 7" stroke="#cdd9e5" stroke-width="4" fill="none" stroke-linecap="round"/>');
const SHAT = P('s-hat', [-136, -224, 272, 200], '<path d="M-106 -56 C-108 -170 -40 -220 30 -210 C92 -200 112 -130 106 -56Z" fill="#d7263d"/><path d="M40 -209 C92 -196 112 -130 106 -56 H62 C74 -120 70 -176 40 -209Z" fill="#a81730"/><path d="M-120 -62 C-138 -84 -112 -106 -92 -96 C-76 -112 -48 -110 -38 -99 C-20 -112 12 -112 24 -100 C44 -112 72 -110 82 -97 C108 -106 138 -84 122 -62 C130 -36 100 -28 84 -38 C64 -26 40 -28 26 -38 C10 -28 -18 -28 -32 -38 C-50 -26 -74 -28 -86 -38 C-108 -28 -132 -38 -120 -62Z" fill="#fff"/><path d="M-98 -46 C-60 -34 60 -34 100 -46" stroke="#d3dfea" stroke-width="7" fill="none" stroke-linecap="round"/>');
const STIP = P('s-tip', [-62, -44, 240, 230], '<path d="M-56 14 C-30 -40 50 -44 96 20 C122 58 134 92 134 128 L92 138 C84 96 50 58 -10 50Z" fill="#d7263d"/><path d="M96 20 C122 58 134 92 134 128 L112 134 C108 90 90 50 62 24Z" fill="#a81730"/><circle cx="116" cy="148" r="35" fill="#dce6ef"/><circle cx="112" cy="144" r="31" fill="#fff"/>');
const SSPEC = P('s-spec', [-118, -40, 236, 84], '<path d="M-84 -18 L-114 -8 M84 -18 L114 -8" stroke="#14202c" stroke-width="9" stroke-linecap="round"/><path d="M-90 -30 H90 C96 -30 96 -18 92 -10 C88 24 66 34 48 34 C24 34 14 14 10 -8 H-10 C-14 14 -24 34 -48 34 C-66 34 -88 24 -92 -10 C-96 -18 -96 -30 -90 -30Z" fill="#14202c"/><path d="M-78 -18 L-52 18 M-62 -20 L-38 14 M22 -18 L48 18 M38 -20 L62 14" stroke="#4cc3ff" stroke-width="6" stroke-linecap="round" opacity=".75"/><path d="M-88 -27 H88" stroke="#5a6f86" stroke-width="4" stroke-linecap="round"/>');
const SARM = P('s-arm', [-62, -336, 124, 392], '<path d="M-48 0 C-50 60 50 60 48 0 L42 -160 H-42Z" fill="#d7263d"/><path d="M14 40 C40 36 50 20 48 0 L42 -160 H18Z" fill="#a81730"/><path d="M-20 -230 C-60 -238 -64 -278 -46 -286 C-32 -290 -24 -274 -18 -262Z" fill="#1c7a45"/><rect x="-42" y="-268" width="84" height="84" rx="34" fill="#23955a"/><rect x="-17" y="-330" width="34" height="100" rx="17" fill="#23955a"/><path d="M-6 -318 V-262" stroke="#5cc47c" stroke-width="6" stroke-linecap="round"/><path d="M18 -246 q18 4 20 -8 M16 -226 q20 6 25 -6 M14 -206 q18 6 24 -6" stroke="#125832" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="-56" y="-200" width="112" height="50" rx="24" fill="#fff"/><path d="M-40 -162 H40" stroke="#d3dfea" stroke-width="7" stroke-linecap="round"/>');
const SGRIP = P('s-grip', [-104, -64, 260, 128], '<rect x="30" y="-52" width="130" height="104" fill="#d7263d"/><rect x="10" y="-60" width="46" height="120" rx="22" fill="#fff"/><path d="M20 -44 H-52 C-100 -44 -100 -8 -66 -8 C-104 -6 -100 40 -54 42 H20Z" fill="#23955a"/><path d="M-66 -8 H-20 M-60 18 H-24" stroke="#125832" stroke-width="6" stroke-linecap="round"/><path d="M-70 -30 H-34" stroke="#5cc47c" stroke-width="7" stroke-linecap="round"/>');
const SWAVE = P('s-wave', [-74, -338, 148, 394], '<path d="M-48 0 C-50 60 50 60 48 0 L42 -160 H-42Z" fill="#d7263d"/><path d="M14 40 C40 36 50 20 48 0 L42 -160 H18Z" fill="#a81730"/><path d="M-30 -222 C-68 -226 -72 -266 -58 -276 C-44 -282 -32 -268 -26 -254Z" fill="#1c7a45"/><path d="M-44 -194 C-54 -262 -46 -326 0 -330 C46 -326 54 -262 44 -194Z" fill="#23955a"/><path d="M-22 -304 C-32 -282 -32 -250 -30 -228" stroke="#5cc47c" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="-56" y="-200" width="112" height="50" rx="24" fill="#fff"/><path d="M-40 -162 H40" stroke="#d3dfea" stroke-width="7" stroke-linecap="round"/>');
const SANTAS = [SBODY, SHEAD, SBEARD, STASH, SNOSE, SBROW, SHAT, STIP, SSPEC, SARM, SWAVE, SGRIP];
interface Santa { c: Clock; glint: Still; star: Still }
const SANTA_MS = 20000;
/* He takes hold of the frame, peeps, comes right in, looks both ways, lowers his sunglasses, sees who is there, waves, puts a finger to his
 * lips and winks, pushes the sunglasses back, ducks away in a shower of stars, and peeps in once more before he goes. */
const santa: Act<Santa> = { id: 'sv-santa', modes: ['art'], kind: 'xmas', ms: SANTA_MS, weight: 1.6,
  start(s) { const q = s.k * Math.min(1.5, s.dpr); ready(s, SANTAS); return { c: clock(), glint: glint(q * 1.6), star: goldStar(q) }; },
  draw(s, age, st) {
    if (!ready(s, SANTAS)) return; const { g } = s, W = s.w / s.k, H = s.h / s.k, t = since(st.c, age), done = st.c.done; g.scale(s.k, s.k); if (t > 200 && t < SANTA_MS - 500) corner(s);
    const kx = (q: number): number => key(q, [[700, 560], [1500, 235], [2500, 245], [2800, 300], [3500, -18], [3800, 0], [16150, 0], [16500, -46], [16950, 640], [17350, 640], [17700, 222], [18150, 238], [18380, 700]]), x = kx(t), drag = clamp((kx(t - 130) - x) / 150, -1.1, 1.1);
    // the wave: the mitten goes side to side, and the rest of him rocks with it
    const wav = seg(t, 10450, 10700) * (1 - seg(t, 11900, 12150)), wv = wav * Math.sin(((t - 10450) / 1000) * TAU * 3.1), open = t > 9950 && t < 12450;
    const lean = -0.17 + key(t, [[700, -0.1], [1500, -0.14], [2800, -0.02], [3500, -0.1], [3900, 0], [4600, -0.06], [5400, 0.09], [6300, 0], [9500, 0], [9900, 0.05], [12300, 0.03], [16150, 0.02], [16500, -0.12], [16950, 0.25], [17350, -0.12]]) + Math.sin(t / 900) * 0.012 + wv * 0.012;
    // which way he faces (-1 to 1), and where his eyes go
    const turn = key(t, [[3900, -0.2], [4300, -1], [4900, -1], [5300, 1], [5900, 1], [6300, -0.15], [7500, -0.15], [7750, -0.5], [8300, -0.5], [8600, 0.5], [9100, 0.5], [9400, -0.2]]), look = key(t, [[1500, 0], [1750, -1], [2350, -1], [2650, 0], [7350, 0], [7600, -1], [8250, -1], [8450, 1], [9050, 1], [9300, -0.25]]);
    const slip = key(t, [[7000, 0], [7350, 1.06], [7450, 1], [15150, 1], [15450, -0.12], [15550, 0]]), take = key(t, [[9200, 0], [9330, -0.5], [9480, 1], [9800, 0.15], [10100, 0]]), wink = t > 13800 && t < 14300 ? 0 : 1, hush = seg(t, 13050, 13350) - seg(t, 14700, 14900), grin = Math.max(seg(t, 9400, 9600) - seg(t, 12500, 13000), seg(t, 15500, 15700));
    // the hand: up to the sunglasses and down; up to wave; up to his lips, then the sunglasses back
    const hx = key(t, [[6250, -232], [6900, -44], [7000, -44], [7350, -46], [7900, -236], [10000, -236], [10450, -272], [12000, -272], [12300, -236], [12600, -232], [13050, -4], [14900, -4], [15150, -50], [15450, -50], [15800, -120], [16300, -232]]) + wv * 42 + (hush > 0.5 ? Math.sin(t / 90) * 2.5 : 0);
    const hy = key(t, [[6250, 690], [6550, 440], [6900, 14], [7000, 10], [7350, 56], [7900, 660], [10000, 690], [10200, 300], [10450, -116], [12000, -116], [12300, 690], [12600, 690], [12750, 440], [13050, 84], [14900, 84], [15150, 54], [15450, 2], [15800, 200], [16300, 690]]) - Math.abs(wv) * 10;
    cry(done, t > 3300, 'in', () => { s.sound('jingle'); knock(s, 0.6); }); cry(done, t > 15520, 'g', () => s.sound('found'));
    cry(done, t > 16880, 'off', () => { s.dust((W - 130) * s.k, H * 0.3 * s.k, 14); s.dust((W - 90) * s.k, H * 0.56 * s.k, 14); knock(s, 1); });
    // the mitten on the edge of the window: it pats before he comes in, and again as he goes
    const grip = key(t, [[100, 190], [420, -12], [560, 0], [18750, 0], [18950, -14], [19150, 200]]), pat = Math.max(0, Math.sin((t - 2550) / 62)) * (t > 2550 && t < 3000 ? 1 : 0) + Math.max(0, Math.sin((t - 18300) / 58)) * (t > 18300 && t < 18750 ? 1 : 0);
    g.save(); g.translate(W - 230 + x, H * 0.5); g.rotate(lean); const sq = 1 + take * 0.07; g.translate(0, 300); g.scale(2 - sq, sq); g.translate(0, -300);
    put(s, SBODY, 0, 0, 0, 1 + Math.sin(t / 700) * 0.006, 1);
    g.save(); g.translate(0, 110); g.rotate(turn * 0.05 + wv * 0.03 + key(t, [[12600, 0], [13050, 0.1], [13750, 0.1], [13850, 0.17], [14300, 0.1], [14900, 0]])); g.translate(0, -110); const f = turn * 15;
    put(s, STIP, 62, -196, drag * 0.7 + Math.sin(t / 640) * 0.04 - lean * 0.5 - wv * 0.22 + ring((t - 9480) / 1000, 3, 4) * 0.3); put(s, SHEAD);
    const op = (t > 9180 && t < 9330 ? 0.2 : lid(t, 400)) * (1 + Math.max(0, take) * 0.45); eye(g, -41 + f, -6, 24, look, -0.05 + take * -0.2, op, '#f8cdab', '#3a78b8'); eye(g, 41 + f, -6, 24, look, -0.05 + take * -0.2, op * wink, '#f8cdab', '#3a78b8');
    put(s, SBEARD, f * 0.3, 0, drag * 0.08 + wv * 0.015); g.fillStyle = '#8d1226'; g.beginPath(); if (hush > 0.5) g.ellipse(f * 0.7, 98, 13, 12, 0, 0, TAU); else g.ellipse(f * 0.7, 88, 24 + grin * 12, 10 + grin * 14, 0, 0, Math.PI); g.fill();
    put(s, STASH, f * 0.8, -grin * 4, Math.sin(t / 180) * 0.012, 1 + grin * 0.05 - hush * 0.12, 1); put(s, SHAT, f * 0.25, -20);
    const by = -48 - Math.max(0, take) * 20 - (slip > 0.5 ? 7 : 0) - wav * 6; put(s, SBROW, -44 + f, by - (look < 0 ? 5 : 0), -0.08); put(s, SBROW, 44 + f, by - (look > 0 ? 5 : 0) + (wink ? 0 : 12), 0.08, -1, 1);
    put(s, SSPEC, f * 1.15, -8 + slip * 41, slip * 0.03 * Math.sin(t / 200), 1 - Math.abs(turn) * 0.03, 1); put(s, SNOSE, f * 1.35); if (slip < 0.5) put(s, SSPEC, f * 1.15, -8 + slip * 41, 0, 1 - Math.abs(turn) * 0.03, 1);
    for (const [a, b, gx] of [[15520, 16150, 62], [17720, 18300, -62]] as const) { const gl = seg(t, a, b); if (gl > 0 && gl < 1) { g.save(); g.translate(gx + f, -26); g.rotate(gl * 1.6); mid(g, st.glint, 0, 0, Math.sin(gl * Math.PI) * 2.4, 1); g.restore(); g.globalAlpha = 1; } }
    g.restore();
    // the arm: shoulder, elbow and mitten (the open mitten for the wave, the pointing one for the sunglasses and the hush)
    const [ex, ey] = elbow(-172, 246, hx, hy, 150, 326, 1), ax = Math.atan2(hy - ey, hx - ex) + UP, upper = (w: number, c: string, dx: number): void => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-172 + dx, 246 + dx); g.lineTo(ex, ey); g.stroke(); };
    g.lineCap = 'round'; upper(111, INK, 0); put(s, open ? SWAVE : SARM, ex, ey, ax); upper(104, '#a81730', 0); upper(92, '#d7263d', -2);
    g.restore(); put(s, SGRIP, W - 10 + grip - pat * 10, H * 0.27, -0.1 + pat * 0.12, 0.92);
    // a hush: little stars off his finger
    if (hush > 0) { for (let i = 0; i < 5; i++) { const u = ((t - 13250) / 1300 - i * 0.2) % 1; if (t < 13250 + i * 260 || u < 0) continue; mid(g, st.glint, W - 300 - u * 150, H * 0.5 + 70 - u * 90 + Math.sin(u * 8 + i) * 16, 0.5 + u * 0.5, Math.sin(u * Math.PI) * hush); } g.globalAlpha = 1; }
    // a few stars off the mitten as it waves; a shower of them where he ducked away; a last twinkle when he has gone
    if (wav > 0) { for (let i = 0; i < 6; i++) { const u = ((t - 10500) / 900 + i / 6) % 1; mid(g, st.star, W - 230 + hx + Math.cos(i * 2.2) * (30 + u * 80), H * 0.5 + hy - 20 + Math.sin(i * 2.2) * (30 + u * 70) + u * u * 40, 0.4 + u * 0.5, Math.sin(u * Math.PI) * wav); } g.globalAlpha = 1; }
    shower(g, st.star, W - 150, H * 0.42, seg(t, 16820, 18350), 34, 21, 400, 300, 1.1); shower(g, st.glint, W - 110, H * 0.36, seg(t, 16900, 18200), 22, 22, 330, 220, 1.2); shower(g, st.glint, W - 50, H * 0.3, seg(t, 18450, 19350), 12, 23, 170, 90, 1);
  } };

/* ================================================================== *
 * Two elves and one bauble
 * ================================================================== */
interface Coat { id: string; c: string; d: string; hat: string; hd: string; sock: string; hair: string }
const elfParts = (k: Coat): Record<'body' | 'head' | 'hat' | 'tip' | 'shoe', Part> => ({
  body: P(`elf-${k.id}-b`, [-50, -96, 100, 136], `<path d="M-34 6 C-42 -40 -30 -88 0 -90 C30 -88 42 -40 34 6 L48 28 L28 22 L16 38 L0 23 L-16 38 L-28 22 L-48 28Z" fill="${k.c}"/><path d="M10 -89 C32 -82 41 -38 34 6 L48 28 L28 22 L20 32 C24 -10 24 -56 10 -89Z" fill="${k.d}"/><rect x="-38" y="-16" width="76" height="15" rx="4" fill="#4a2c18"/><rect x="-12" y="-20" width="24" height="23" rx="5" fill="none" stroke="#ffd23f" stroke-width="6"/><path d="M-30 -84 L-18 -66 L-8 -80 L0 -62 L8 -80 L18 -66 L30 -84 C14 -96 -14 -96 -30 -84Z" fill="#fff"/><circle cx="0" cy="-42" r="5" fill="#ffd23f"/>`),
  head: P(`elf-${k.id}-h`, [-84, -106, 168, 112], `<path d="M-40 -46 C-60 -64 -78 -66 -82 -60 C-78 -40 -62 -26 -40 -28Z M40 -46 C60 -64 78 -66 82 -60 C78 -40 62 -26 40 -28Z" fill="#eab28c"/><ellipse cx="0" cy="-46" rx="49" ry="47" fill="#f8cdab"/><path d="M-48 -56 C-50 -90 -20 -102 0 -100 C20 -102 50 -90 48 -56 C40 -70 30 -72 22 -66 C14 -76 0 -76 -8 -66 C-20 -76 -40 -70 -48 -56Z" fill="${k.hair}"/><circle cx="-30" cy="-28" r="10" fill="#ff8f7a" opacity=".6"/><circle cx="30" cy="-28" r="10" fill="#ff8f7a" opacity=".6"/><ellipse cx="0" cy="-34" rx="8" ry="6.500" fill="#ec9a7e"/>`),
  hat: P(`elf-${k.id}-t`, [-60, -76, 120, 92], `<path d="M-46 0 C-42 -50 -20 -72 6 -70 C34 -66 44 -40 46 0Z" fill="${k.hat}"/><path d="M12 -69 C36 -62 44 -36 46 0 H26 C30 -30 26 -54 12 -69Z" fill="${k.hd}"/><path d="M-54 6 L-42 -10 L-28 6 L-14 -10 L0 6 L14 -10 L28 6 L42 -10 L54 6 C30 16 -30 16 -54 6Z" fill="#ffd23f"/>`),
  tip: P(`elf-${k.id}-p`, [-26, -30, 100, 100], `<path d="M-20 6 C-8 -28 36 -24 54 14 C58 24 60 36 58 46 L44 48 C40 28 22 16 -4 18Z" fill="${k.hat}"/><circle cx="52" cy="54" r="12" fill="#ffd23f"/><circle cx="48" cy="50" r="4" fill="#fff6d0"/>`),
  shoe: P(`elf-${k.id}-s`, [-18, -16, 62, 34], `<path d="M-14 12 C-16 -10 6 -14 12 -4 C20 2 30 0 32 -8 C44 -10 42 12 26 12Z" fill="#8a4a20"/><path d="M-14 12 H26" stroke="#4a2c18" stroke-width="5" stroke-linecap="round"/><circle cx="36" cy="-9" r="5.500" fill="#ffd23f"/><rect x="-14" y="-14" width="24" height="9" rx="4.500" fill="${k.c}"/>`)
});
const ELF1 = { ...elfParts({ id: '1', c: '#23955a', d: '#125832', hat: '#e02b41', hd: '#a3142a', sock: '#e02b41', hair: '#e8892f' }), sock: '#e02b41', sleeve: '#23955a' }, ELF2 = { ...elfParts({ id: '2', c: '#e02b41', d: '#a3142a', hat: '#23955a', hd: '#125832', sock: '#23955a', hair: '#5a3218' }), sock: '#23955a', sleeve: '#e02b41' };
type ElfArt = typeof ELF1;
interface Pose { x: number; y: number; rot: number; sq: number; hl: Pt; hr: Pt; fl: Pt; fr: Pt; head: number; tip: number; look: Pt; open: number; mouth: 'o' | 'grin' | 'tongue' | 'smile' }
const ELF_K = 0.98;
/** one elf in a pose, about its hips; hands and feet are given in its own units and the elbows and knees follow */
const elf = (s: Stage, a: ElfArt, p: Pose): void => {
  const { g } = s; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(ELF_K * (2 - p.sq), ELF_K * p.sq); g.lineCap = 'round'; g.lineJoin = 'round';
  const limb = (sx: number, sy: number, to: Pt, l: number, side: 1 | -1, w: number, c: string, stripe: boolean): void => { const [ex, ey] = elbow(sx, sy, to[0], to[1], l, l, side); g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(ex, ey, to[0], to[1]); g.strokeStyle = INK; g.lineWidth = w + 4.6; g.stroke(); g.strokeStyle = stripe ? '#fff' : c; g.lineWidth = w; g.stroke(); if (stripe) { g.strokeStyle = c; g.lineCap = 'butt'; g.setLineDash([8, 8]); g.stroke(); g.setLineDash([]); g.lineCap = 'round'; } };
  limb(-15, 8, p.fl, 35, 1, 15, a.sock, true); limb(15, 8, p.fr, 35, -1, 15, a.sock, true); put(s, a.shoe, p.fl[0], p.fl[1], 0, -1, 1); put(s, a.shoe, p.fr[0], p.fr[1]); put(s, a.body);
  const o = (h: Pt, sd: 1 | -1): void => { limb(30 * sd, -68, h, 52, sd, 19, a.sleeve, false); g.fillStyle = INK; g.beginPath(); g.arc(h[0], h[1], 15.2, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(h[0], h[1], 13, 0, TAU); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(h[0], h[1], 10, 0, TAU); g.fill(); };
  g.save(); g.translate(0, -82); g.rotate(p.head); put(s, a.tip, 14, -136, p.tip); put(s, a.head); put(s, a.hat, 0, -78); const lx = p.look[0] * 5; eye(g, -18 + lx, -50, 13, p.look[0], p.look[1], p.open, '#f8cdab', '#2f7d4c'); eye(g, 18 + lx, -50, 13, p.look[0], p.look[1], p.open, '#f8cdab', '#2f7d4c');
  g.fillStyle = '#7a1022'; g.strokeStyle = '#7a1022'; g.lineWidth = 3.5; g.beginPath(); if (p.mouth === 'o') { g.ellipse(lx, -15, 8, 10, 0, 0, TAU); g.fill(); } else if (p.mouth === 'grin') { g.ellipse(lx, -21, 16, 14, 0, 0, Math.PI); g.fill(); } else { g.arc(lx, -26, 12, 0.35, Math.PI - 0.35); g.stroke(); if (p.mouth === 'tongue') { g.fillStyle = '#ff7d92'; g.beginPath(); g.arc(lx + 9, -13, 6, 0, TAU); g.fill(); } } g.restore();
  o(p.hl, -1); o(p.hr, 1); g.restore();
};
const local = (p: { x: number; y: number; rot: number }, x: number, y: number): Pt => { const dx = (x - p.x) / ELF_K, dy = (y - p.y) / ELF_K, c = Math.cos(-p.rot), q = Math.sin(-p.rot); return [dx * c - dy * q, dx * q + dy * c]; };
interface Elves { ball: Still[]; glint: Still; star: Still; flake: Still; halo: Still; ribbon: Still; c: Clock; todo: Todo }
const ELF_ALL = [ELF1, ELF2].flatMap((e) => [e.body, e.head, e.hat, e.tip, e.shoe]), ELVES_MS = 16600;
/* Two elves and one bauble, down the right-hand side: one on a swing hangs it on a hook, it slips off, bounces off the other's hat and his toe,
 * he catches it and throws it back, and this time it stays and lights up. */
const elves: Act<Elves> = { id: 'sv-elves', modes: ['art'], kind: 'xmas', ms: ELVES_MS, weight: 1.3, phone: false,
  start(s) { const q = s.k * Math.min(1.5, s.dpr); ready(s, ELF_ALL); const st = { c: clock(), todo: [], glint: glint(q * 1.3), star: goldStar(q), flake: snowflake(q) } as unknown as Elves;
    st.todo.push(() => { st.ball = ballFrames(q, '#8a4bf0', '#3a1287', '#ffe08a', 0); }, () => { st.halo = glow(q * 0.5, 110, [[0, 'rgba(255,236,160,.9)'], [0.45, 'rgba(255,210,90,.35)'], [1, 'rgba(255,200,60,0)']]); st.ribbon = still(16, 1300, q, (g) => { g.fillStyle = INK; g.fillRect(0, 0, 16, 1300); g.fillStyle = '#fff'; g.fillRect(1.6, 0, 12.8, 1300); g.fillStyle = '#e02b41'; for (let y = -20; y < 1300; y += 30) { g.beginPath(); g.moveTo(1.6, y + 14); g.lineTo(14.4, y); g.lineTo(14.4, y + 14); g.lineTo(1.6, y + 28); g.fill(); } }); });
    return st; },
  draw(s, age, st) {
    if (!made(st.todo) || !ready(s, ELF_ALL)) return; const { g } = s, W = s.w / s.k, H = s.h / s.k, t = since(st.c, age), done = st.c.done, E = 0.78; g.scale(s.k, s.k); if (t > 300 && t < ELVES_MS - 800) corner(s);
    const A = W - 238, hookX = A - 124, lift = key(t, [[0, -640], [1500, 26], [1800, -10], [2000, 0], [13300, 0], [13600, 26], [15300, -640]]), hookY = 236 + lift, y1 = 372 + lift, sway = Math.sin(t / 620) * 0.035 * (t < 2600 ? 1.6 : 1) + key(t, [[2500, 0], [3300, -0.16], [4100, -0.16], [4300, 0.12], [4700, -0.08], [5200, 0], [9300, 0], [9500, 0.14], [9900, 0], [10300, -0.16], [10900, -0.16], [11300, 0]]);
    const x1 = A + Math.sin(sway) * -y1 * 0.35, ground = H - 14, G2 = 94 * E, x2f = (q: number): number => key(q, [[600, W + 190], [2700, A - 46], [4450, A - 46], [4950, hookX + 3], [5250, hookX + 3], [5850, hookX - 124], [6150, hookX - 124], [6800, hookX - 5], [8300, hookX - 5], [13000, hookX - 5], [13250, hookX - 26], [15300, W + 210]]), x2 = x2f(t), v2 = (x2f(t + 30) - x2f(t - 30)) / 60, running = Math.abs(v2) > 0.08;
    // the bauble: in hand, on the hook, off the hook, off a head, off a toe, caught, thrown back, on the hook for good
    const arc = (a: number, b: number, X0: number, Y0: number, X1: number, Y1: number, up: number): Pt => { const u = seg(t, a, b); return [X0 + (X1 - X0) * u, Y0 + (Y1 - Y0) * u - up * 4 * u * (1 - u)]; };
    const inHand: Pt = [x1 - 58, y1 - 52], onHook: Pt = [hookX, hookY + 12], headY = ground - 330 * E, toeY = ground - 74 * E, lapY = ground - 142 * E;
    const crouch = key(t, [[4900, 0], [5000, 1], [5250, 0], [6750, 0], [6900, 1], [7300, 0.2], [7900, 0], [8250, 1], [8500, -0.7], [8800, 0], [11200, 0]]), lap: Pt = [x2, lapY + crouch * 24 - key(t, [[7900, 0], [8250, -8], [8500, 132]])];
    const bp: Pt = t < 3000 ? inHand : t < 3500 ? arc(3000, 3500, inHand[0], inHand[1], onHook[0], onHook[1], 20) : t < 4250 ? onHook : t < 4980 ? [hookX, onHook[1] + (headY - onHook[1]) * seg(t, 4250, 4980) ** 2] : t < 5880 ? arc(4980, 5880, hookX, headY, hookX - 124, toeY, 230) : t < 6860 ? arc(5880, 6860, hookX - 124, toeY, hookX - 5, lapY + 16, 330) : t < 8480 ? lap : t < 9400 ? arc(8480, 9400, hookX - 5, lapY - 132, inHand[0], inHand[1], 32) : t < 10350 ? inHand : t < 10850 ? arc(10350, 10850, inHand[0], inHand[1], onHook[0], onHook[1], 20) : onHook;
    const falling = t > 4250 && t < 6860, lit = seg(t, 10900, 11300), hung = (t > 3500 && t < 4250) || t > 10850, hop = t > 11200 && t < 13000 ? Math.abs(Math.sin((t - 11200) / 230)) : 0, BK = 0.95, bc = 62 * BK;
    cry(done, t > 4980, 'b1', () => s.sound('pop')); cry(done, t > 5880, 'b2', () => s.sound('pop')); cry(done, t > 10950, 'lit', () => { s.sound('found'); knock(s, 0.8); s.dust(hookX * s.k, (hookY + 70) * s.k, 14); });
    const strip = (xa: number, ya: number, xb: number, yb: number): void => { const l = Math.hypot(xb - xa, yb - ya); g.save(); g.translate(xa, ya); g.rotate(-Math.atan2(xb - xa, yb - ya)); g.drawImage(st.ribbon.c, 0, 0, st.ribbon.c.width, (l / 1300) * st.ribbon.c.height, -7, 0, 14, l); g.restore(); };
    // both ribbons come down from the garland
    strip(hookX, -30, hookX, hookY); g.lineCap = 'round'; for (const [w, c] of [[9, INK], [5, '#d9a520']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(hookX, hookY + 9, 9, -UP, Math.PI * 0.8); g.stroke(); }
    strip(A - 4, -30, x1 - 40, y1 + 5); strip(A + 4, -30, x1 + 42, y1 + 5); for (const [w, c] of [[21, INK], [16, '#a3142a'], [11, '#e02b41']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x1 - 40, y1 + 5); g.quadraticCurveTo(x1, y1 + 38, x1 + 42, y1 + 5); g.stroke(); }
    const toBall = (p: { x: number; y: number; rot: number }, dx = 0, dy = bc): Pt => local(p, bp[0] + dx, bp[1] + dy), gaze = (p: { x: number; y: number }): Pt => { const dx = bp[0] - p.x, dy = bp[1] - (p.y - 133), d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
    if (lit) { mid(g, st.halo, bp[0], bp[1] + bc, 1 + Math.sin(t / 260) * 0.08, lit); g.globalAlpha = 1; }
    // the elf below
    const p2 = { x: x2, y: ground - G2 + crouch * 20 - hop * 58, rot: clamp(v2 * 0.16, -0.2, 0.2) }, ph = t / 62, swing = (o: number): Pt => [Math.cos(ph + o) * 34, 66 - Math.max(0, Math.sin(ph + o)) * 28];
    const stand = (sd: number): Pt => [sd * 24, (ground - 8 - p2.y - hop * 31) / ELF_K - 4], kick = seg(t, 5700, 5880) - seg(t, 5950, 6150), hold = t > 6860 && t < 8480, cheer = hop > 0 || (t > 11200 && t < 13000), bye = t > 13000 && t < 13500;
    const upArm = (sd: number): Pt => [sd * (92 + Math.sin(t / 70) * 7), -134 + Math.sin(t / 90 + sd) * 9], reach = t > 4300 && t < 6860;
    elf(s, ELF2, { ...p2, sq: 1 - crouch * 0.09 + hop * 0.03, fl: running ? swing(0) : kick > 0.2 ? [-24 - kick * 44, 62 - kick * 22] : stand(-1), fr: running ? swing(Math.PI) : stand(1), hl: hold ? toBall(p2, -37) : reach ? [-84, -128 + Math.sin(t / 60) * 12] : cheer ? upArm(-1) : t > 8480 && t < 8900 ? [-78, -140] : running ? [-46 + Math.cos(ph) * 14, -34] : [-46, -20], hr: hold ? toBall(p2, 37) : reach ? [84, -128 - Math.sin(t / 60) * 12] : cheer ? upArm(1) : bye ? [88 + Math.sin(t / 50) * 16, -140] : t > 8480 && t < 8900 ? [78, -140] : running ? [46 + Math.cos(ph) * 14, -34] : t > 7000 && t < 8480 ? [46, -20] : [48, -16],
      head: clamp(-p2.rot * 0.4 + (bp[0] < x2 ? -0.05 : 0.05), -0.2, 0.2), tip: clamp(-v2 * 0.4, -0.9, 0.9) + crouch * -0.4 + Math.sin(t / 300) * 0.05 + hop * 0.5 + ring((t - 4980) / 1000, 4, 5) * 0.7, look: t > 13100 ? [0.9, 0] : hold ? [0, t > 7900 ? -0.8 : 0.6] : gaze({ x: x2, y: p2.y }), open: falling ? 1.25 : hold && t < 7700 ? 0 : lid(t, 200), mouth: falling ? 'o' : hold ? 'smile' : t > 9400 ? 'grin' : 'smile' });
    // the elf on the swing
    const p1 = { x: x1, y: y1, rot: sway }, busy = (t > 2600 && t < 3600) || (t > 10200 && t < 10900), oops = t > 4300 && t < 6900, has = t < 3520 || (t > 9330 && t < 10860), sw = Math.sin(t / 240), ta = t > 13400;
    elf(s, ELF1, { ...p1, sq: 1 + Math.sin(t / 500) * 0.012, fl: [-26 + sw * 6, 62 + (oops ? Math.sin(t / 50) * 8 : 0)], fr: [26 + sw * 6, 64 - (oops ? Math.sin(t / 50) * 8 : 0)], hl: has ? toBall(p1, 0, 22) : oops ? [-52, -118 + Math.sin(t / 45) * 16] : ta ? [-88 + Math.sin(t / 55) * 16, -142] : t > 8700 && t < 9330 ? [-66, -76] : cheer ? upArm(-1) : [-44, -96], hr: has && t > 9330 && t < 9900 ? toBall(p1, 30, bc) : oops ? [54, -118 - Math.sin(t / 45) * 16] : cheer ? upArm(1) : [44, -98],
      head: (busy ? -0.16 : oops ? -0.1 : 0) + Math.sin(t / 700) * 0.03, tip: Math.sin(t / 400) * 0.08 + key(t, [[4250, 0], [4400, -0.9], [4900, 0.2], [5300, 0]]) - lift * 0.0012, look: t > 13300 ? [-0.5, 0.6] : t > 11200 ? [-0.3, 0.7] : gaze(p1), open: oops ? 1.35 : lid(t, 1900), mouth: oops ? 'o' : busy ? 'tongue' : t > 9400 ? 'grin' : 'smile' });
    // the bauble in front of both, with a few stars behind it when it flies
    const fly = (t > 4980 && t < 6860) || (t > 8480 && t < 9400); if (fly) { for (let n = 1; n < 5; n++) { const u = n / 5; mid(g, st.star, bp[0] + Math.sin(t / 40 + n * 2) * 8, bp[1] + bc + n * 9 * (t > 8480 ? 1 : -0.4) + Math.cos(t / 50 + n) * 8, 0.62 - u * 0.4, 0.9 - u * 0.7); } g.globalAlpha = 1; }
    const near = hung ? Math.sin(t / 130) * 0.16 * (1 - seg(t, t > 10850 ? 10850 : 3500, t > 10850 ? 12400 : 4200)) : 0, sp = falling || (t > 8480 && t < 9400) ? (t / 260) : 0, hit = Math.max(0, 1 - Math.abs(t - 4990) / 90, 1 - Math.abs(t - 5890) / 90), i = Math.floor(t / 90) % 16, bf = st.ball[i].c, top = (THREAD / (104 + THREAD)) * bf.height;
    g.save(); g.translate(bp[0], bp[1]); g.rotate(near); g.translate(0, bc); g.rotate(sp); g.scale(BK * (1 + hit * 0.16), BK * (1 - hit * 0.25)); g.drawImage(bf, 0, top, bf.width, bf.height - top, -46, -58, 92, 104); g.restore();
    if (lit) { for (let n = 0; n < 5; n++) { const u = (t / 900 + n * 0.37) % 1; g.save(); g.translate(bp[0] + Math.cos(n * 2.4) * 56, bp[1] + bc + Math.sin(n * 2.4) * 52); g.rotate(u); mid(g, st.glint, 0, 0, Math.sin(u * Math.PI) * 1.1, lit); g.restore(); } g.globalAlpha = 1; }
    shower(g, st.star, hookX, hookY + 60, seg(t, 10900, 12300), 20, 31, 150, 120, 0.9);
    // stars round a bumped head; a puff of snow where he lands and where he runs off
    if (t > 5000 && t < 5700) { for (let n = 0; n < 4; n++) { const a = t / 130 + n * 1.57; mid(g, st.star, x2 + Math.cos(a) * 60, ground - 262 + Math.sin(a) * 13, 0.8, 1 - seg(t, 5450, 5700)); } g.globalAlpha = 1; }
    shower(g, st.flake, hookX - 124, ground - 6, seg(t, 5880, 6700), 8, 32, 70, -10, 0.7); shower(g, st.flake, hookX - 5, ground - 6, seg(t, 13250, 14200), 10, 33, 90, -16, 0.8);
  } };

/* ================================================================== *
 * The village in a bauble
 * ================================================================== */
const house = (id: string, c: string, d: string, roof: string, tall: number): Part => P(`home-${id}`, [-52, -132, 104, 136], `<rect x="-36" y="${-tall}" width="72" height="${tall}" rx="3" fill="${c}"/><rect x="12" y="${-tall}" width="24" height="${tall}" fill="${d}"/><rect x="16" y="${-tall - 38}" width="13" height="30" fill="#8a4a30"/><path d="M-46 ${-tall + 4} L0 ${-tall - 42} L46 ${-tall + 4}Z" fill="${roof}"/><path d="M-50 ${-tall + 4} L0 ${-tall - 48} L50 ${-tall + 4} Q40 ${-tall + 12} 34 ${-tall} Q24 ${-tall + 4} 20 ${-tall - 12} Q8 ${-tall - 12} 0 ${-tall - 26} Q-10 ${-tall - 10} -20 ${-tall - 12} Q-24 ${-tall + 6} -34 ${-tall} Q-40 ${-tall + 12} -50 ${-tall + 4}Z" fill="#fff"/><rect x="-10" y="-30" width="20" height="30" rx="9" fill="#6b3a1c"/><circle cx="0" cy="-36" r="6" fill="none" stroke="#2f9e62" stroke-width="4"/>`);
const HOMES = [house('a', '#e8574a', '#b83a30', '#7a2f28', 62), house('b', '#f2b544', '#c98a20', '#8a4a20', 76), house('c', '#5aa9e6', '#3a7db8', '#2b4a78', 58), house('d', '#7dc98a', '#4f9c60', '#2f5e40', 70), house('e', '#d99ad8', '#a968ac', '#6a3a78', 64)];
const PANES = P('panes', [-40, -76, 80, 80], '<g fill="#ffe27a" stroke="#fff6d0" stroke-width="2"><rect x="-29" y="-54" width="15" height="17" rx="2"/><rect x="14" y="-54" width="15" height="17" rx="2"/><rect x="-29" y="-28" width="13" height="14" rx="2"/><rect x="16" y="-28" width="13" height="14" rx="2"/></g>');
const FIR = P('fir', [-34, -92, 68, 96], '<rect x="-5" y="-12" width="10" height="14" fill="#7a4a22"/><path d="M0 -88 L18 -60 H10 L26 -34 H16 L32 -8 H-32 L-16 -34 H-26 L-10 -60 H-18Z" fill="#1f8a4c"/><path d="M0 -88 L18 -60 L6 -66 L0 -58 L-8 -66 L-18 -60Z M-26 -34 L-14 -52 L-4 -40 L6 -50 L14 -42 L26 -34 L12 -36 L2 -30 L-10 -38Z" fill="#fff"/>'), BIGTREE = P('bigtree', [-4, -20, 98, 150], tree), SLED = P('sled', [-6, -14, 212, 154], sleigh), HOP = P('hop', [-6, -20, 132, 124], roo('red', '#2f9e62'));
const VILLAGE = [...HOMES, PANES, FIR, BIGTREE, SLED, HOP, BOW, TAIL];
for (const p of [...HOMES, PANES, FIR]) p.z = 0.62; BIGTREE.z = 1.08; SLED.z = HOP.z = 0.42;
interface Globe { day: Still; night: Still; glass: Still; glint: Still; star: Still; halo: Still; ground: Still; snow: { a: number; d: number; y: number; v: number; r: number }[]; c: Clock; todo: Todo }
const GLOBE_MS = 19500;
/* A snow globe on a ribbon, in the top left-hand corner: day turns to night inside it, the windows light, a shake sets the snow whirling and the
 * village turning like a roundabout, and the sleigh goes once round the tree. */
const globe: Act<Globe> = { id: 'sv-globe', modes: ['art'], kind: 'xmas', ms: GLOBE_MS, weight: 1.2,
  start(s) {
    const q = s.k * Math.min(1.5, s.dpr) * 0.72, r = rng(5), R = 236, sky = (a: string, b: string, c: string, stars: boolean): Still => still(480, 480, q * 0.8, (g) => { g.beginPath(); g.arc(240, 240, R, 0, TAU); g.clip(); const o = g.createLinearGradient(0, 0, 0, 480); o.addColorStop(0, a); o.addColorStop(0.62, b); o.addColorStop(1, c); g.fillStyle = o; g.fillRect(0, 0, 480, 480); if (stars) { g.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { g.globalAlpha = 0.4 + r() * 0.6; g.beginPath(); g.arc(r() * 480, r() * 290, 0.9 + r() * 1.7, 0, TAU); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(338, 122, 32, 0, TAU); g.fill(); g.fillStyle = '#eadfb4'; g.beginPath(); g.arc(330, 114, 6, 0, TAU); g.arc(348, 132, 8, 0, TAU); g.fill(); } });
    ready(s, VILLAGE);
    const st = { c: clock(), todo: [], glint: glint(q * 1.6), star: goldStar(q * 1.4), snow: Array.from({ length: 64 }, () => ({ a: r() * TAU, d: Math.sqrt(r()) * 205, y: r(), v: 0.6 + r() * 0.8, r: 2.6 + r() * 3.6 })) } as unknown as Globe;
    st.todo.push(() => { st.day = sky('#7cc8f4', '#d8f0ff', '#ffffff', false); }, () => { st.night = sky('#0a1a4a', '#2c4fa0', '#8fb4e6', true); }, () => { st.halo = glow(q * 0.4, 300, [[0, 'rgba(255,240,190,.5)'], [0.72, 'rgba(255,226,150,.4)'], [1, 'rgba(255,220,140,0)']]);
      st.ground = still(480, 480, q, (g) => { g.beginPath(); g.arc(240, 240, R, 0, TAU); g.clip(); g.fillStyle = '#cfe0f2'; g.beginPath(); g.ellipse(240, 336, 240, 62, 0, 0, TAU); g.fill(); g.fillRect(0, 336, 480, 200); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(240, 346, 236, 58, 0, 0, TAU); g.fill(); g.fillStyle = '#eaf3fc'; g.fillRect(0, 380, 480, 100); }); }, () => {
      st.glass = still(520, 600, q, (g) => { g.translate(260, 330); const o = g.createRadialGradient(-50, -60, 120, 0, 0, R + 4); o.addColorStop(0, 'rgba(255,255,255,0)'); o.addColorStop(0.8, 'rgba(210,235,255,.1)'); o.addColorStop(1, 'rgba(190,225,255,.62)'); g.fillStyle = o; g.beginPath(); g.arc(0, 0, R + 2, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 15; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke(); g.fillStyle = 'rgba(255,255,255,.62)'; g.beginPath(); g.moveTo(-186, -76); g.quadraticCurveTo(-150, -170, -60, -198); g.quadraticCurveTo(-128, -146, -158, -66); g.fill(); g.beginPath(); g.ellipse(-178, -30, 11, 19, 0.2, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, R - 24, 0.35, 1.05); g.stroke();
        g.lineJoin = 'round'; g.beginPath(); g.moveTo(-62, -226); g.lineTo(-54, -276); g.lineTo(54, -276); g.lineTo(62, -226); g.quadraticCurveTo(0, -250, -62, -226); g.closePath(); g.strokeStyle = INK; g.lineWidth = 7; g.stroke(); g.fillStyle = '#d9a520'; g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(-62, -226); g.lineTo(-54, -276); g.lineTo(18, -276); g.lineTo(20, -238); g.quadraticCurveTo(-24, -242, -62, -226); g.fill(); g.strokeStyle = '#a87708'; g.lineWidth = 4; g.beginPath(); for (let i = -40; i <= 40; i += 20) { g.moveTo(i, -274); g.lineTo(i * 1.1, -240); } g.stroke(); g.strokeStyle = INK; g.lineWidth = 15; g.beginPath(); g.arc(0, -290, 17, 0, TAU); g.stroke(); g.strokeStyle = '#ffd23f'; g.lineWidth = 9; g.stroke(); }); });
    return st;
  },
  draw(s, age, st) {
    if (!made(st.todo) || !ready(s, VILLAGE)) return; const { g } = s, W = s.w / s.k, H = s.h / s.k, ms = since(st.c, age), t = ms / 1000, R = 236, G = s.phone ? 0.6 : 0.66, done = st.c.done; g.scale(s.k, s.k);
    const X = s.phone ? W / 2 : Math.min(W * 0.132, 254), rest = s.phone ? H * 0.3 : Math.min(H * 0.385, 420);
    const cy = key(ms, [[0, -330], [1500, rest + 40], [2000, rest - 16], [2450, rest + 6], [2800, rest], [16700, rest], [17050, rest + 34], [18800, -330]]);
    const swing = Math.sin(t * 1.5) * 0.045 * (0.4 + Math.exp(-t / 5) * 1.4) + (ms > 7200 ? Math.sin((ms - 7200) / 170) * 0.09 * Math.exp(-(ms - 7200) / 1100) : 0), dark = seg(ms, 5200, 7600), spin = t * 0.34 + key(ms, [[7200, 0], [8600, 3.4], [10200, 4.6]]), gust = seg(ms, 7200, 7500) * (1 - seg(ms, 9500, 12000));
    cry(done, ms > 1600, 'j', () => s.sound('jingle')); cry(done, ms > 7200, 'f', () => { s.sound('found'); knock(s, 0.6); });
    // the ribbon to the garland, and the whole thing swings on it
    g.save(); g.translate(X, -40); g.rotate(swing); const y = cy + 40; g.fillStyle = INK; g.fillRect(-11, -300, 22, y + 300 - 296 * G); g.fillStyle = '#a3142a'; g.fillRect(-9, -300, 18, y + 300 - 296 * G); g.fillStyle = '#e02b41'; g.fillRect(-9, -300, 12, y + 300 - 296 * G); g.fillStyle = '#ff7d8a'; g.fillRect(-7, -300, 2.5, y + 300 - 296 * G);
    g.translate(0, y); g.scale(G, G); mid(g, st.halo, 0, 0, 1.03, 0.28 + dark * 0.42); g.globalAlpha = 1;
    g.save(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip(); mid(g, st.day, 0, 0, 1, 1); mid(g, st.night, 0, 0, 1, dark); g.globalAlpha = 1;
    // the sleigh goes round behind the houses, then in front
    const fly = (ms - 8800) / 1050, fz = Math.sin(fly), fx = -Math.cos(fly) * 178, sleighOn = ms > 8800 && ms < 8800 + 1050 * TAU, ride = (): void => { const k = 0.5 + fz * 0.15; g.save(); g.translate(fx, -96 + fz * 34 + Math.sin(t * 3) * 5); g.scale(fz < 0 ? -k : k, k); put(s, HOP, 96, -58 + Math.sin(t * 9) * 8, Math.sin(t * 9) * 0.12); g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.beginPath(); g.moveTo(74, -12); g.quadraticCurveTo(110, 12, 140, -10); g.stroke(); put(s, SLED, -100, -70); g.restore(); };
    if (sleighOn && fz < 0) ride(); g.drawImage(st.ground.c, -240, -240, 480, 480);
    const things = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU + spin; return { i, x: Math.cos(a) * 172, z: Math.sin(a) }; }); things.push({ i: 99, x: 0, z: 0.02 }); things.sort((a, b) => a.z - b.z);
    for (const o of things) { const k = 0.84 + o.z * 0.26, gy = 106 + o.z * 46; if (o.i === 99) { put(s, BIGTREE, -45 * 1.5, gy - 126 * 1.5, 0, 1.5); for (let i = 0; i < 9; i++) mid(g, st.glint, [-10, 14, -22, 8, 30, -30, 0, 22, 44][i], gy - [140, 134, 104, 98, 92, 54, 58, 48, 40][i], 0.5 + 0.35 * Math.sin(t * 5 + i * 2), 0.35 + dark * 0.65); mid(g, st.glint, 0, gy - 186, 1.1 + Math.sin(t * 4) * 0.25, 1); g.globalAlpha = 1; continue; }
      if (o.i % 2) put(s, FIR, o.x, gy, 0, k * (o.i % 4 === 1 ? 0.95 : 0.75)); else { put(s, HOMES[(o.i / 2) % 5], o.x, gy, 0, k * 0.88); g.globalAlpha = 0.25 + dark * 0.75; put(s, PANES, o.x, gy, 0, k * 0.88); g.globalAlpha = 1; } }
    if (sleighOn && fz >= 0) ride();
    g.fillStyle = '#fff'; g.strokeStyle = 'rgba(60,100,160,.5)'; g.lineWidth = 1.4; for (const f of st.snow) { const v = (f.y + t * 0.09 * f.v) % 1, a = f.a + t * 0.25 + gust * t * 2.6, fy = -220 + v * 380 + Math.sin(f.a * 7 + t * 3) * 90 * gust; g.beginPath(); g.arc(Math.cos(a) * f.d, fy, f.r, 0, TAU); g.fill(); g.stroke(); }
    g.restore(); g.globalAlpha = 1; g.drawImage(st.glass.c, -260, -330, 520, 600); put(s, TAIL, -8, -306, 0.4 + swing * 2, 0.8); put(s, TAIL, 8, -306, -0.4 + swing * 2, -0.8, 0.8); put(s, BOW, 0, -310, 0, 0.92);
    const gl = (t % 3.4) / 0.9; if (gl < 1) { g.save(); g.translate(-128, -150); g.rotate(gl); mid(g, st.glint, 0, 0, Math.sin(gl * Math.PI) * 2.2, 1); g.restore(); g.globalAlpha = 1; }
    g.restore();
    // stars shaken out of it when the lights come on
    shower(g, st.star, X, rest, seg(ms, 7200, 8700), 22, 41, 340 * G, 70, 1);
  } };

/* ================================================================== *
 * Lights in the sky, and a tree made of stars
 * ================================================================== */
interface Speck { a: number; u: number; r: number; c: number; sx: number; sy: number; lag: number; sz: number; vx: number; vy: number; tw: number }
interface Aurora { tex: Still[]; sky: Still; beat: number; star: Still; dots: Still[]; glint: Still; specks: Speck[]; riders: { u: number; b: number; ph: number }[]; c: Clock; todo: Todo }
const AURORA_MS = 19600;
/* Three ribbons of coloured light fold slowly across the top of the picture (light colours, laid on thinly: nothing is darkened, and they keep above
 * the faces); stars fall out of them and wind themselves into a tree down the right-hand side, a big star lands on top, and the tree spins itself
 * into a burst of stars. */
const aurora: Act<Aurora> = { id: 'sv-aurora', modes: ['art'], kind: 'xmas', ms: AURORA_MS, weight: 1.1,
  start(s) {
    const q = s.k * Math.min(1.5, s.dpr), r = rng(77), W = s.w / s.k;
    const specks = Array.from({ length: 270 }, (_, i): Speck => { const spi = i < 190, u = spi ? ((i + 1) / 190) ** 0.8 : 0.2 + 0.8 * Math.sqrt(r()), da = r() * TAU, dr = 0.3 + 0.7 * r(); return { a: spi ? u * TAU * 6 : r() * TAU, u, r: spi ? 1 : 0.2 + 0.62 * r(), c: spi ? (i % 5 === 0 ? 1 + (Math.floor(i / 5) % 4) : 0) : i % 7 === 0 ? 1 + (i % 4) : 0, sx: W * (0.62 + 0.38 * r()), sy: 110 + r() * 110, lag: (1 - u) * 1700 + r() * 500, sz: spi ? 0.46 + r() * 0.24 : 0.3 + r() * 0.2, vx: Math.cos(da) * dr, vy: Math.sin(da) * dr, tw: r() * 6 }; });
    const st = { c: clock(), todo: [], beat: 0, tex: [], specks, glint: glint(q * 1.5), star: goldStar(q), riders: Array.from({ length: 18 }, () => ({ u: r(), b: Math.floor(r() * 3), ph: r() * 6 })), sky: still(W / 4, 84, q * 0.9, () => undefined),
      dots: ['#ff4d5e', '#4cc3ff', '#ff8ad0', '#3fd07f'].map((c) => still(30, 30, q, (g) => { g.fillStyle = INK; g.beginPath(); g.arc(15, 15, 12.5, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(15, 15, 10, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(11.5, 11, 3.4, 0, TAU); g.fill(); })) } as Aurora;
    // each ribbon: rays of light, faint above and brightest along the lower edge
    [['46,255,150', '214,255,236'], ['70,214,255', '224,247,255'], ['232,150,255', '252,230,255']].forEach(([c, e], n) => st.todo.push(() => { st.tex[n] = still(256, 128, 1, (g) => { for (let x = 0; x < 256; x += 2) { const m = clamp(0.56 + 0.28 * Math.sin((x / 256) * TAU * 3 + n) + 0.22 * Math.sin((x / 256) * TAU * 11 + n * 2.3), 0.16, 1), top = 20 + 18 * Math.sin((x / 256) * TAU * 5 + n * 1.7), o = g.createLinearGradient(0, top, 0, 128); o.addColorStop(0, `rgba(${c},0)`); o.addColorStop(0.5, `rgba(${c},${(0.4 * m).toFixed(3)})`); o.addColorStop(0.87, `rgba(${c},${(0.78 * m).toFixed(3)})`); o.addColorStop(0.95, `rgba(${e},${(0.96 * m).toFixed(3)})`); o.addColorStop(1, `rgba(${e},0)`); g.fillStyle = o; g.fillRect(x, 0, 2.3, 128); } }); }));
    return st;
  },
  draw(s, age, st) {
    if (!made(st.todo)) return; const { g } = s, W = s.w / s.k, H = s.h / s.k, ms = since(st.c, age), t = ms / 1000, done = st.c.done; g.scale(s.k, s.k);
    const pop = (ms - 14000) / 1000, on = smooth(seg(ms, 0, 1800)) * (1 - smooth(seg(ms, 16300, 19200))) * (1 + ring(pop, 1.2, 1.6) * 0.25), SL = 5, n = Math.ceil(W / 4 / SL) + 1;
    const edge = (b: number, u: number): number => 146 + b * 28 + (Math.sin(u * 5 + t * 0.5 + b * 2.1) + 0.5 * Math.sin(u * 11 - t * 0.7 + b)) * 26;
    // the ribbons are drawn a quarter of the size, in upright slices, every other frame, and laid over the top of the picture enlarged: soft, and cheap
    const sky = st.sky.c.getContext('2d'); if (sky && (st.beat = (st.beat + 1) % 2) === 1 && on > 0.01) { sky.clearRect(0, 0, W / 4, 84);
      for (let b = 0; b < 3; b++) { const tx = st.tex[b].c; for (let i = 0; i < n; i++) { const u = i / n, y = edge(b, u) / 4, h = 42 + 8.5 * Math.sin(u * 13 + t * 1.1 + b * 4), a = (0.8 + 0.2 * Math.sin(u * 19 + t * 1.6 + b * 3)) * Math.sin(Math.PI * clamp(u * 1.02)) ** 0.4; if (a < 0.03) continue; sky.globalAlpha = Math.min(1, a); sky.drawImage(tx, (((i * 2.5 + t * 5 + b * 85) % 250) + 250) % 250, 0, 2.5, 128, i * SL - 2.5, y - h, SL + 0.4, h); } } }
    if (on > 0.01) { g.globalAlpha = Math.min(1, on); g.drawImage(st.sky.c, 0, 0, W, 336); g.globalAlpha = 1; }
    // stars ride the lower edges of the ribbons
    for (const p of st.riders) { const u = (p.u + t * 0.012 * (p.b + 1)) % 1; mid(g, st.star, u * W, edge(p.b, u) - 12, 0.42 + 0.2 * Math.sin(t * 3 + p.ph), on * (0.55 + 0.45 * Math.sin(t * 2.2 + p.ph))); }
    g.globalAlpha = 1;
    const cx = s.phone ? W / 2 : W - 292, top = H * 0.27, th = Math.min(H * 0.46, 520), wide = s.phone ? 110 : 156, sum = smooth(seg(ms, 13200, 13950)), turn = t * 0.75 + sum * 6;
    cry(done, ms > 3200, 's', () => s.sound('jingle')); cry(done, ms > 14000, 'p', () => { s.sound('found'); knock(s, 0.9); s.dust(cx * s.k, (top + th * 0.4) * s.k, 16); });
    for (const p of st.specks) {
      const a = p.a + turn, rad = wide * p.u * p.r * (1 - sum * 0.9), tx = cx + Math.cos(a) * rad, ty = top + th * p.u * (1 - sum * 0.22) + Math.sin(a) * 14 * p.u, z = Math.sin(a), sp = p.c ? st.dots[p.c - 1] : st.star;
      if (pop <= 0) { const e = seg(ms, 2600 + p.lag, 5400 + p.lag); if (e <= 0) continue; const m = smooth(e), sw = (1 - m) * 150 * Math.sin(e * Math.PI), q = e * 8 + p.a * 0.12; mid(g, sp, p.sx + (tx - p.sx) * m + Math.cos(q) * sw, p.sy + (ty - p.sy) * m + Math.sin(q) * sw * 0.5, p.sz * (p.c ? 1.15 : 1) * (0.86 + z * 0.2) * (e < 1 ? 1.2 : 1), (e < 1 ? 1 : 0.72 + 0.28 * Math.sin(t * 4 + p.tw)) * (z < 0 ? 0.62 : 1)); }
      else { const d = 1 - Math.exp(-pop * 2.8), al = 1 - seg(pop, 0.9 + p.sz, 2 + p.sz); if (al > 0) mid(g, sp, tx + p.vx * d * 330, ty + p.vy * d * 300 - d * 150 + pop * pop * 70, p.sz * (1.2 + d * 0.5), al); }
    }
    g.globalAlpha = 1;
    // the star on top, last to arrive: it lands with a bounce and a ring of glints
    const land = seg(ms, 7300, 7900); if (land > 0 && pop <= 0) { const k = outBack(land) * (1 - sum * 0.4 + Math.sin(t * 5) * 0.05), y = top - 24 - (1 - land) ** 2 * 300 + sum * th * 0.1; g.save(); g.translate(cx, y); g.rotate(Math.sin(t * 1.6) * 0.16 + (1 - land) * 3); g.scale(k, k); starPath(g, 0, 0, 44, 19); g.lineJoin = 'round'; g.strokeStyle = '#9a5c00'; g.lineWidth = 9; g.stroke(); g.fillStyle = '#ffd23f'; g.fill(); g.strokeStyle = '#fff3b8'; g.lineWidth = 3; g.stroke(); g.rotate(t); mid(g, st.glint, 0, 0, 1.7 + Math.sin(t * 6) * 0.3, 0.9); g.restore(); g.globalAlpha = 1; shower(g, st.glint, cx, top - 24, seg(ms, 7850, 8900), 10, 51, 120, 40, 0.8); }
    shower(g, st.glint, cx, top + th * 0.4, seg(ms, 14000, 15600), 26, 52, 380, 120, 1.1);
  } };

/* ================================================================== *
 * Frost on the glass, and a face drawn in it
 * ================================================================== */
const QUOKKA = P('quokka', [0, -16, 140, 140], quokka);
QUOKKA.z = 1.9;
interface Frost { glass: Still | null; lines: Rime[]; n: number; fog: Still; glint: Still; puff: Still; c: Clock }
/** the face, as the paw draws it: an eye, an eye, a smile (each stroke starts where the pen is put down) */
const FACE: { p: Pt; down: boolean }[] = [...Array.from({ length: 9 }, (_, i) => ({ p: [-74 + Math.sin((i / 8) * TAU) * 9, -58 - Math.cos((i / 8) * TAU) * 17] as Pt, down: i > 0 })), ...Array.from({ length: 9 }, (_, i) => ({ p: [74 + Math.sin((i / 8) * TAU) * 9, -58 - Math.cos((i / 8) * TAU) * 17] as Pt, down: i > 0 })), ...Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (0.93 - (i / 24) * 0.86); return { p: [Math.cos(a) * 118, 8 + Math.sin(a) * 96] as Pt, down: i > 0 }; })];
const faceAt = (u: number): Pt => { const f = clamp(u) * (FACE.length - 1), i = Math.min(FACE.length - 2, Math.floor(f)), a = FACE[i].p, b = FACE[i + 1].p, k = f - i; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
const FROST_MS = 17000;
/* Frost creeps in along the right-hand side and the foot of the glass; a quokka pops up, breathes on the pane and draws a smiling face in the mist
 * with a candy cane; then it all thaws and runs away. */
const frost: Act<Frost> = { id: 'sv-frost', modes: ['art'], kind: 'xmas', ms: FROST_MS,
  start(s) {
    const W = s.w / s.k, H = s.h / s.k, r = rng(12), lines: Rime[] = [], q = s.k * Math.min(1.5, s.dpr);
    if (!s.phone) { for (let x = W * 0.59; x < W - 40; x += 105 + r() * 50) fern(lines, r, x, H, -UP + (r() - 0.5) * 0.8, x > W - 420 ? 180 + r() * 150 : 110 + r() * 80, 0, 1); for (let y = 150; y < H * 0.52; y += 130 + r() * 50) fern(lines, r, 0, y, (r() - 0.6) * 0.7, 140 + r() * 100, 0, 1); }
    for (let y = 150; y < H - 60; y += 120 + r() * 60) fern(lines, r, W, y, Math.PI + (r() - 0.4) * 0.9, (s.phone ? 100 : 160) + r() * 170, 0, 1);
    ready(s, [QUOKKA]);
    return { c: clock(), lines, n: 0, glass: null, glint: glint(q * 1.2), puff: glow(q * 0.5, 40, [[0, 'rgba(255,255,255,.95)'], [0.6, 'rgba(236,246,255,.6)'], [1, 'rgba(226,240,252,0)']]),
      fog: still(480, 460, q * 0.74, (g) => { const o = g.createRadialGradient(240, 230, 60, 240, 230, 228); o.addColorStop(0, 'rgba(238,247,255,.95)'); o.addColorStop(0.72, 'rgba(230,242,253,.88)'); o.addColorStop(0.9, 'rgba(160,196,232,.5)'); o.addColorStop(1, 'rgba(150,190,230,0)'); g.fillStyle = o; g.fillRect(0, 0, 480, 460); }) };
  },
  draw(s, age, st) {
    const { g } = s, W = s.w / s.k, H = s.h / s.k; if (!ready(s, [QUOKKA])) return;
    // the ferns are drawn once, a few hundred lines a frame, before anything is shown: after that the frost only creeps over what is already there
    const glass = (st.glass ??= still(W, H, s.k * 0.8, (c) => { c.lineCap = 'round'; })), fg = glass.c.getContext('2d');
    if (st.n < st.lines.length) { if (!fg) return; const from = st.n; st.n = Math.min(st.lines.length, st.n + 900); for (const [ink, more] of [['rgba(40,84,140,.42)', 2.4], ['rgba(244,251,255,.95)', 0]] as const) for (const [lo, hi, w] of [[0, 1.05, 1.1], [1.05, 1.9, 1.7], [1.9, 9, 3.1]] as const) { fg.strokeStyle = ink; fg.lineWidth = w + more; fg.beginPath(); for (let i = from; i < st.n; i++) { const l = st.lines[i]; if (l.w >= lo && l.w < hi) { fg.moveTo(l.x0, l.y0); fg.lineTo(l.x1, l.y1); } } fg.stroke(); } return; }
    const t = since(st.c, age), done = st.c.done; g.scale(s.k, s.k); if (t > 2800 && t < 14200) corner(s);
    const grown = smooth(seg(t, 100, 3800)) * (1 - smooth(seg(t, 12600, 15600))), fade = smooth(seg(t, 100, 5400)) * (1 - smooth(seg(t, 14000, 16400))), fw = glass.c.width / W, fh = glass.c.height / H;
    // only the edges of the glass are copied, and only as far as the frost has crept
    const wipe = (x: number, y: number, w: number, h: number): void => { if (w > 1 && h > 1) g.drawImage(glass.c, x * fw, y * fh, w * fw, h * fh, x, y, w, h); };
    if (grown > 0.01) { g.globalAlpha = fade; const rw = 440 * grown, bh = 320 * grown; wipe(W - rw, 0, rw, H); if (!s.phone) { wipe(W * 0.56, H - bh, W - 440 - W * 0.56, bh); wipe(0, 100, 300 * grown, H * 0.6 - 100); } g.globalAlpha = 1; }
    const X = s.phone ? W / 2 : W - 300, FK = 0.74, Y = H - 480, hah = seg(t, 5000, 6200), away = seg(t, 13300, 15800), thaw = seg(t, 12600, 16100);
    // the quokka that does the drawing
    const q = key(t, [[3300, 330], [3900, -16], [4100, 0], [4500, 0], [4850, -26], [5000, 18], [5900, 10], [6300, 0], [9700, 0], [9850, 22], [10050, -44], [10300, 0], [10450, 14], [10650, -30], [10900, 0], [12300, 0], [12600, -24], [13200, 340]]), puff = seg(t, 4500, 4850) - seg(t, 5000, 5300);
    const pen = seg(t, 6700, 9400), [fx, fy] = faceAt(pen), up = seg(t, 6250, 6700) * (1 - seg(t, 9450, 9750)), hx = X + 120 + (fx * FK - 120) * smooth(up), hy = H - 60 + q + (Y + fy * FK - H + 60 - q) * smooth(up);
    cry(done, t > 3350, 'up', () => s.sound('pop')); cry(done, t > 9750, 'ta', () => { s.sound('found'); knock(s, 0.6); });
    // breath on the glass, then the lines a paw leaves in it
    if (hah > 0) { const k = 0.35 + 0.65 * smooth(hah), wob = t > 10300 && t < 12600 ? Math.sin((t - 10300) / 190) * 0.05 : 0, al = Math.min(1, hah * 1.6) * (1 - smooth(away)); g.save(); g.translate(X, Y + away * 70); g.rotate(wob); mid(g, st.fog, 0, 0, k * FK, al);
      const m = pen * (FACE.length - 1); if (m > 0) { g.scale(FK, FK); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < FACE.length - 1 && i < m; i++) { const a = FACE[i], b = FACE[i + 1]; if (!b.down) continue; const e = Math.min(1, m - i); g.moveTo(a.p[0], a.p[1]); g.lineTo(a.p[0] + (b.p[0] - a.p[0]) * e, a.p[1] + (b.p[1] - a.p[1]) * e); } g.globalAlpha = al; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 33; g.stroke(); g.strokeStyle = 'rgba(22,58,104,.82)'; g.lineWidth = 26; g.stroke(); }
      g.restore(); g.globalAlpha = 1; }
    // a huff of breath on its way to the glass
    for (let i = 0; i < 5; i++) { const u = seg(t, 4820 + i * 70, 5500 + i * 70); if (u > 0 && u < 1) mid(g, st.puff, X + 10 + Math.sin(i * 2.4) * 40 * u, H - 150 - u * (H - 150 - Y - 60), 0.5 + u * 1.6, (1 - u) * 0.9); } g.globalAlpha = 1;
    // the drips run down from the face as it goes
    if (away > 0) { g.fillStyle = 'rgba(224,241,254,.92)'; g.strokeStyle = 'rgba(36,80,134,.6)'; g.lineWidth = 2; for (let i = 0; i < 11; i++) { const u = seg(away, i * 0.04, 0.55 + (i % 4) * 0.12), x = X - 120 + i * 24, y = Y + 50 + ((i * 37) % 50) + u * u * 360, r = 7 + (i % 3) * 2.5; if (u <= 0 || u >= 1) continue; g.globalAlpha = 1 - u; g.beginPath(); g.moveTo(x, y - r * 2.6); g.quadraticCurveTo(x + r, y - r * 0.4, x + r, y); g.arc(x, y, r, 0, Math.PI); g.quadraticCurveTo(x - r, y - r * 0.4, x, y - r * 2.6); g.fill(); g.stroke(); } g.globalAlpha = 1; }
    // glints along the ferns, where the frost has reached
    if (thaw < 0.2 && grown > 0.3) { for (let i = 0; i < 10; i++) { const l = st.lines[(i * 911 + Math.floor(t / 1100 + i * 0.3) * 377) % st.lines.length]; if (!l || l.x1 < W - 440 * grown) continue; mid(g, st.glint, l.x1, l.y1, Math.sin(((t / 1100 + i * 0.3) % 1) * Math.PI) * 0.8, 1); } g.globalAlpha = 1; }
    // a candy cane for a pencil: the paw holds it halfway
    if (up > 0) { const xa = X + 66, ya = H - 40 + q, mx = xa + (hx - xa) * 0.42 + 28, my = ya + (hy - ya) * 0.44, a = Math.atan2(hy - my, hx - mx), l = Math.hypot(hx - mx, hy - my); g.lineCap = 'round';
      for (const [w, c] of [[50, INK], [45, '#7d4f2b'], [37, '#a8713f']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(xa, ya); g.quadraticCurveTo(xa + 60, ya - 34, mx, my); g.stroke(); }
      g.save(); g.translate(mx, my); g.rotate(a); const cane = (): void => { g.beginPath(); g.moveTo(l, 0); g.lineTo(-48, 0); g.arc(-48, 20, 20, -UP, -UP - 2.9, true); g.stroke(); }; g.strokeStyle = INK; g.lineWidth = 21; cane(); g.strokeStyle = '#fff'; g.lineWidth = 16; cane(); g.strokeStyle = '#e02b41'; g.lineCap = 'butt'; g.setLineDash([12, 12]); cane(); g.setLineDash([]); g.restore();
      g.fillStyle = INK; g.beginPath(); g.ellipse(mx, my, 29, 26, a, 0, TAU); g.fill(); g.fillStyle = '#8a5a36'; g.beginPath(); g.ellipse(mx, my, 26, 23, a, 0, TAU); g.fill(); g.strokeStyle = '#6b4226'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); for (const d of [-8, 2, 12]) { g.moveTo(mx + d - 3, my - 13); g.lineTo(mx + d - 5, my + 2); } g.stroke(); }
    g.save(); g.translate(X, H + 26 + q); g.rotate(Math.sin(t / 420) * 0.03 + (up > 0.5 ? fx * 0.0007 : 0)); g.scale((1 + puff * 0.13) * 1.9, (1 - puff * 0.05) * 1.9); put(s, QUOKKA, -70, -122); if (lid(t, 900) < 0.6) { g.fillStyle = '#a8713f'; for (const e of [-19, 19]) { g.beginPath(); g.arc(e, -46, 9, 0, TAU); g.fill(); } g.strokeStyle = '#20130b'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.arc(-19, -48, 7, 0.4, 2.7); g.moveTo(26, -45); g.arc(19, -48, 7, 0.4, 2.7); g.stroke(); } g.restore();
    shower(g, st.glint, X, Y, seg(t, 9750, 11000), 14, 61, 230, 30, 1); shower(g, st.puff, X, H - 20, seg(t, 3350, 4100), 8, 62, 150, -30, 0.5); shower(g, st.puff, X, H - 20, seg(t, 13100, 13900), 8, 63, 150, -30, 0.5);
  } };

/* ================================================================== *
 * New Year: the clock tower at midnight
 * ================================================================== */
const TOWER = P('tower', [-190, -800, 380, 810], `<path d="M-112 0 V-470 H112 V0Z" fill="#4a2f9c"/><path d="M50 0 V-470 H112 V0Z" fill="#35207a"/><path d="M-150 -470 H150 V-500 H-150Z M-134 -40 H134 V0 H-134Z M-124 -262 H124 V-242 H-124Z" fill="#ffd23f"/><path d="M-138 -700 H138 V-500 H-138Z" fill="#5b3ab8"/><path d="M80 -700 H138 V-500 H80Z" fill="#42288e"/><path d="M-160 -700 H160 L0 -796Z" fill="#c2256e"/><path d="M0 -796 L160 -700 H70Z" fill="#8d1748"/><rect x="-160" y="-712" width="320" height="18" rx="6" fill="#ffd23f"/><circle cx="0" cy="-600" r="90" fill="#ffd23f"/><circle cx="0" cy="-600" r="78" fill="#fffbe8"/>${Array.from({ length: 12 }, (_, i) => `<rect x="-${i % 3 ? 3 : 5}" y="-672" width="${i % 3 ? 6 : 10}" height="${i % 3 ? 12 : 18}" rx="3" fill="#35207a" transform="rotate(${i * 30} 0 -600)"/>`).join('')}<path d="M-56 -270 V-390 A56 56 0 0 1 56 -390 V-270Z" fill="#1a1046"/><path d="M-56 -270 V-390 A56 56 0 0 1 56 -390 V-270" fill="none" stroke="#ffd23f" stroke-width="8"/><g fill="#ffe27a"><path d="M-74 -70 V-190 a20 20 0 0 1 40 0 V-70Z M-20 -70 V-190 a20 20 0 0 1 40 0 V-70Z M34 -70 V-190 a20 20 0 0 1 40 0 V-70Z"/></g>`);
const BELL = P('bell', [-46, -8, 92, 104], '<circle cx="0" cy="74" r="12" fill="#a87708"/><path d="M0 0 C-26 4 -28 36 -34 58 L-42 72 H42 L34 58 C28 36 26 4 0 0Z" fill="#ffd23f"/><path d="M8 1 C26 8 28 36 34 58 L42 72 H18 C20 40 18 14 8 1Z" fill="#d9a520"/>'), PARTYROO = P('partyroo', [-6, -20, 132, 124], roo('party', '#ff5d8f'));
PARTYROO.z = 1.8;
interface Bang { x: number; y: number; at: number; c: number; n: number; r: number; kind: number }
interface Midnight { dots: Still[]; flash: Still; shells: Bang[]; glint: Still; star: Still; c: Clock }
const SPARK = ['#ffd23f', '#ff5d8f', '#4cc3ff', '#b58cff', '#5dffa0', '#ffffff'] as const, MIDNIGHT_MS = 19500;
/* The clock tower comes up in the right-hand corner, its hands hurry round to twelve, and it strikes: twelve strokes of the bell, a rocket from its roof
 * for each, bursting across the top of the picture (bright cores, dark rims: no darkness is laid over the painting), and two kangaroos dancing at its foot. */
const midnight: Act<Midnight> = { id: 'sv-midnight', modes: ['art'], kind: 'ny', ms: MIDNIGHT_MS, weight: 1.4,
  start(s) { const q = s.k * Math.min(1.5, s.dpr), r = rng(2027), W = s.w / s.k, H = s.h / s.k; ready(s, [TOWER, BELL, PARTYROO]);
    // most of them burst over the two top corners, a few over the middle, all of them high; three big ones together to finish
    const shells = Array.from({ length: 19 }, (_, i): Bang => ({ x: W * (i % 4 === 3 ? 0.4 + 0.18 * r() : i % 2 ? 0.6 + 0.28 * r() : 0.07 + 0.3 * r()), y: H * (0.115 + r() * 0.07), at: 6350 + i * 440 + r() * 140, c: i % 5, n: i % 3 === 2 ? 30 : 44, r: 96 + r() * 40, kind: i % 3 }));
    for (const [i, x] of [0.22, 0.5, 0.74].entries()) shells.push({ x: W * x, y: H * (0.17 - (i % 2) * 0.025), at: 14850 + i * 130, c: [0, 1, 2][i], n: 56, r: 158, kind: i === 1 ? 1 : 0 });
    return { c: clock(), glint: glint(q * 1.3), star: goldStar(q), shells, flash: glow(q * 0.4, 150, [[0, 'rgba(255,255,255,.95)'], [0.35, 'rgba(255,250,220,.55)'], [1, 'rgba(255,244,200,0)']]),
      // a spark: white-hot in the middle, its colour round that, and a thin dark rim so that it shows against a bright sky
      dots: SPARK.map((c) => still(28, 28, q, (g) => { g.fillStyle = 'rgba(34,14,64,.66)'; g.beginPath(); g.arc(14, 14, 11.2, 0, TAU); g.fill(); const o = g.createRadialGradient(14, 14, 0, 14, 14, 9.2); o.addColorStop(0, '#fff'); o.addColorStop(0.22, '#fff'); o.addColorStop(0.6, c); o.addColorStop(1, c); g.fillStyle = c === '#ffffff' ? '#fffbe8' : o; g.beginPath(); g.arc(14, 14, 9.2, 0, TAU); g.fill(); })) }; },
  draw(s, age, st) {
    if (!ready(s, [TOWER, BELL, PARTYROO])) return; const { g } = s, W = s.w / s.k, H = s.h / s.k, t = since(st.c, age), done = st.c.done; g.scale(s.k, s.k); if (t > 200 && t < MIDNIGHT_MS - 600) corner(s);
    const X = s.phone ? W / 2 : W - 262, k = Math.min(1, (H * 0.8) / 800), rise = key(t, [[600, 830], [2300, -26], [2700, 10], [3000, 0], [16600, 0], [17000, -30], [18700, 850]]), roofY = H + rise - 790 * k;
    const strikes = t > 6000 && t < 15600, beat = strikes ? ((t - 6000) % 800) / 800 : 1, strike = strikes ? Math.exp(-beat * 800 / 130) : 0;
    cry(done, t > 6000, 'm', () => s.sound('found')); for (let i = 0; i < 12; i++) cry(done, t > 6000 + i * 800, `k${i}`, () => { knock(s, 0.55); if (i % 3 === 1) s.sound('pop'); });
    // the rockets go up from the roof in an arc, and burst
    g.lineCap = 'round';
    for (const b of st.shells) { const e = (t - b.at) / 1000, life = b.kind === 2 ? 2.3 : 2;
      if (e > -0.9 && e < 0) { for (let j = 0; j < 7; j++) { const u = (e + 0.9) / 0.9 - j * 0.03; if (u <= 0) break; const v = 1 - (1 - u) ** 1.6; mid(g, st.dots[j ? b.c : 5], X + (b.x - X) * v, roofY + (b.y - roofY) * v - Math.sin(v * Math.PI) * 110, 0.9 - j * 0.1, 1 - j * 0.13); } g.globalAlpha = 1; }
      else if (e >= 0 && e < life) {
        const al = 1 - seg(e, life - 1.1, life), at = (i: number, z: number): Pt => { const d = 1 - Math.exp(-Math.max(0, z) * 3.4), a = b.kind === 1 ? (i / b.n) * TAU * 2 : b.kind === 2 ? (i / b.n) * TAU : i * 2.39996, q = b.kind === 1 ? (i < b.n / 2 ? 1 : 0.55) : b.kind === 2 ? 0.62 + 0.38 * (((i * 7) % 5) / 4) : Math.sqrt((i + 0.5) / b.n); return [b.x + Math.cos(a) * b.r * d * q, b.y + Math.sin(a) * b.r * d * q + z * z * (b.kind === 2 ? 56 : 24)]; };
        if (e < 0.2) { mid(g, st.flash, b.x, b.y, (0.5 + e * 4) * (b.r / 150), 1 - e * 5); g.globalAlpha = 1; }
        // each spark with its tail: two strokes for a whole shell (a dark one under a bright one), then the heads
        const back = b.kind === 2 ? 0.14 + e * 0.2 : 0.09 + e * 0.16; g.beginPath(); for (let i = 0; i < b.n; i++) { const p = at(i, e - back), o = at(i, e); g.moveTo(p[0], p[1]); g.lineTo(o[0], o[1]); }
        g.globalAlpha = al * 0.5; g.strokeStyle = 'rgba(34,14,64,.8)'; g.lineWidth = 7.6; g.stroke(); g.globalAlpha = al; g.strokeStyle = SPARK[b.c]; g.lineWidth = 4.2; g.stroke();
        for (let i = 0; i < b.n; i++) { const [x, y] = at(i, e), tw = 0.8 + 0.3 * Math.sin(i * 3 + t / 60); if (i % 4) mid(g, st.dots[b.c], x, y, (1 - e * 0.2) * tw * (b.r > 150 ? 0.8 : 0.64), al); else mid(g, st.glint, x, y, tw * (b.r > 150 ? 0.7 : 0.56), al); }
        g.globalAlpha = 1; if (b.r > 150) shower(g, st.glint, b.x, b.y, seg(e, 0.5, 2), 16, 70 + b.c, b.r * 1.1, 50, 0.8);
      } }
    g.globalAlpha = 1;
    g.save(); g.translate(X, H + rise); g.scale(k * (1 + strike * 0.035), k * (1 - strike * 0.03)); put(s, TOWER);
    // the hands hurry to midnight, tremble, and strike
    const m = key(t, [[2400, -5.6], [5600, -0.12]]) + (t > 5600 && t < 6000 ? Math.sin(t / 25) * 0.03 : 0), hand = t > 6000 ? outBack(seg(t, 6000, 6250)) * 0.12 - 0.12 : m; g.lineCap = 'round'; g.strokeStyle = '#35207a'; g.lineWidth = 11; g.save(); g.translate(0, -600); g.save(); g.rotate(hand / 12); g.beginPath(); g.moveTo(0, 10); g.lineTo(0, -38); g.stroke(); g.restore(); g.rotate(hand); g.strokeStyle = '#c2256e'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, -60); g.stroke(); g.restore(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, -600, 9, 0, TAU); g.fill();
    // each stroke of the bell sends a gold ring out from the clock's face
    if (strikes && beat < 0.7) { g.globalAlpha = (1 - beat / 0.7) * 0.9; g.strokeStyle = '#7a4a00'; g.lineWidth = 9; g.beginPath(); g.arc(0, -600, 96 + beat * 150, 0, TAU); g.stroke(); g.strokeStyle = '#ffe27a'; g.lineWidth = 5; g.stroke(); g.globalAlpha = 1; }
    const rung = strikes ? Math.sin(((t - 6000) / 800) * Math.PI) * 0.5 : Math.sin(t / 700) * 0.03; put(s, BELL, 0, -424, rung, 0.98);
    for (let i = 0; i < 7; i++) mid(g, st.glint, -150 + i * 50, -486, 0.55 + 0.35 * Math.sin(t / 200 + i * 2), 0.9); g.globalAlpha = 1; g.restore();
    // two kangaroos in party hats hop in from the right, dance at the foot of the tower in time with the bell, and hop off again
    if (!s.phone) for (const i of [0, 1]) { const home = X - 150 + i * 210, x = key(t, [[6200 + i * 500, W + 200], [7800 + i * 500, home], [15700 + i * 300, home], [17300 + i * 300, W + 220]]), away = t > 15700 + i * 300, moving = x !== home, h = (((t + i * 400) % (moving ? 560 : 800)) / (moving ? 560 : 800)), y = Math.sin(h * Math.PI); if (x > W + 190) continue;
      g.save(); g.translate(x, H - 116 - y * (moving ? 84 : 104)); g.rotate((h - 0.5) * (away ? 0.4 : -0.4)); const sq = y < 0.18 ? 0.86 : 1.05; g.scale((away ? 1.8 : -1.8) * (2 - sq), 1.8 * sq); put(s, PARTYROO, -60, -50); g.restore(); if (!moving) shower(g, st.star, x, H - 30, h, 5, 80 + i, 80, -30, 0.6); }
  } };

/* ================================================================== *
 * The night before: very dim, very slow
 * ================================================================== */
interface Night { star: Still; stars: { x: number; y: number; r: number; ph: number; sp: number }[] }
const NSLED = P('n-sled', [-6, -40, 470, 184], `${sleigh}<path d="M172 62 Q240 80 300 40 M290 50 Q340 60 400 22" stroke="#ffd23f" stroke-width="4" fill="none"/><g transform="translate(212 6)">${roo('antlers', '#2f9e62')}</g><g transform="translate(330 -14)">${roo('red')}</g>`);
const night: Act<Night> = { id: 'sv-night', modes: ['night'], kind: 'xmas', ms: 60000,
  start(s) { const r = rng(1224), q = s.k * Math.min(2, s.dpr), W = s.w / s.k, H = s.h / s.k; NSLED.z = 0.3; ready(s, [NSLED]); return { star: still(28, 28, q, (g) => { const o = g.createRadialGradient(14, 14, 0, 14, 14, 14); o.addColorStop(0, 'rgba(255,226,170,1)'); o.addColorStop(0.18, 'rgba(255,206,130,.75)'); o.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = o; g.fillRect(0, 0, 28, 28); }), stars: Array.from({ length: 44 }, () => ({ x: r() * W, y: r() ** 1.4 * H * 0.6, r: 0.3 + r() * 0.4, ph: r() * 6, sp: 0.25 + r() * 0.4 })) }; },
  draw(s, age, st) {
    const { g } = s, W = s.w / s.k, H = s.h / s.k, t = age / 1000, on = smooth(seg(age, 0, 5000)) * (1 - smooth(seg(age, 54000, 59500))); g.scale(s.k, s.k);
    for (const p of st.stars) mid(g, st.star, p.x, p.y, p.r, on * (0.17 + 0.13 * Math.sin(t * p.sp + p.ph)));
    // the sleigh, far away, taking most of a minute to go by
    const path = (u: number): Pt => [-140 + (W + 280) * u, H * 0.3 - Math.sin(u * Math.PI) * H * 0.14 + Math.sin(u * 9) * 8], u = seg(age, 9000, 51000), [x, y] = path(u), [x2, y2] = path(u + 0.004);
    if (u > 0 && u < 1) { for (let i = 1; i < 34; i++) { const v = u - i * 0.0052; if (v <= 0) break; const [a, b] = path(v); mid(g, st.star, a + Math.sin(i * 3.1) * 3, b + 6 + i * 0.35 + Math.cos(i * 5) * 4, 0.42 - i * 0.008, on * 0.26 * (1 - i / 34) * (0.8 + 0.2 * Math.sin(t * 1.4 + i))); } g.globalAlpha = on * 0.34; g.save(); g.translate(x, y); g.rotate(Math.atan2(y2 - y, x2 - x)); put(s, NSLED, -52, -16, 0, 0.23); g.restore(); }
    // now and then, a soft glint
    for (let i = 0; i < 3; i++) { const v = (t - 7 - i * 17) / 3.5; if (v > 0 && v < 1) { const p = st.stars[(i * 13 + 5) % 44]; mid(g, st.star, p.x, p.y, 0.8 + Math.sin(v * Math.PI) * 0.9, on * 0.34 * Math.sin(v * Math.PI)); } }
  } };

/* the casts, for the window to make ready between whiles */
const CAST_XMAS: Part[] = [...CREW, ...SANTAS, ...ELF_ALL, ...VILLAGE, QUOKKA], CAST_NY: Part[] = [TOWER, BELL, PARTYROO];
export const ACTS: Act<any>[] = [windowAct, train, santa, elves, globe, aurora, frost, midnight, night];
