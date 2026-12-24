import { quokka, roo, sleigh, tree } from '../partyart';
import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * The screensaver at Christmas and New Year: a department-store window. A garland that stays (`sv-window`) and performances that come and go
 * over the painting. Each act scales the canvas by s.k first and then works in design units, W x H of them (1920 x 1080 at k = 1).
 * Still things are drawn once on their own canvas in `start`; a frame only moves them.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
type Pt = readonly [number, number];
type Key = readonly [at: number, value: number];
interface Part { id: string; b: readonly [number, number, number, number]; svg: string }
const TAU = Math.PI * 2, UP = Math.PI / 2;
const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
const seg = (t: number, a: number, b: number): number => clamp((t - a) / (b - a));
const smooth = (x: number): number => x * x * (3 - 2 * x);
const outBack = (x: number): number => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const outBounce = (x: number): number => (x < 0.36 ? 7.6 * x * x : x < 0.73 ? 7.6 * (x - 0.545) ** 2 + 0.75 : x < 0.91 ? 7.6 * (x - 0.818) ** 2 + 0.94 : 7.6 * (x - 0.955) ** 2 + 0.985);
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
const P = (id: string, b: Part['b'], svg: string): Part => ({ id: `sv-${id}`, b, svg });
const img = (s: Stage, p: Part): CanvasImageSource | null => s.pic(p.id, p.svg, p.b[2], p.b[3], p.b[0], p.b[1]);
/** all of them asked for, and all of them here: an act waits for its whole cast */
const ready = (s: Stage, ps: readonly Part[]): boolean => ps.map((p) => img(s, p)).every(Boolean);
/** a part, about its own joint (0, 0 of its drawing) */
const put = (s: Stage, p: Part, x = 0, y = 0, rot = 0, sx = 1, sy = sx): void => { const i = img(s, p); if (!i) return; const { g } = s; g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (sx !== 1 || sy !== 1) g.scale(sx, sy); g.drawImage(i, p.b[0], p.b[1], p.b[2], p.b[3]); g.restore(); };
/** a drawing kept on its own canvas, w x h design units */
interface Still { c: HTMLCanvasElement; w: number; h: number }
const still = (w: number, h: number, scale: number, draw: (g: G) => void): Still => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * scale)); c.height = Math.max(1, Math.ceil(h * scale)); const g = c.getContext('2d'); if (g) { g.scale(scale, scale); draw(g); } return { c, w, h }; };
const mid = (g: G, a: Still, x: number, y: number, k = 1, alpha = 1): void => { if (alpha <= 0.004 || k <= 0) return; g.globalAlpha = Math.min(1, alpha); g.drawImage(a.c, x - (a.w * k) / 2, y - (a.h * k) / 2, a.w * k, a.h * k); };
const glow = (scale: number, r: number, stops: readonly (readonly [number, string])[]): Still => still(r * 2, r * 2, scale, (g) => { const q = g.createRadialGradient(r, r, 0, r, r, r); for (const [o, c] of stops) q.addColorStop(o, c); g.fillStyle = q; g.fillRect(0, 0, r * 2, r * 2); });
const starPath = (g: G, x: number, y: number, R: number, r: number, n = 5, rot = -UP): void => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, q = i % 2 ? r : R; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };
/** a four-point glint, 60 across */
const glint = (scale: number, c = '#fff'): Still => still(60, 60, scale, (g) => { const q = g.createRadialGradient(30, 30, 0, 30, 30, 15); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 60, 60); g.fillStyle = c; starPath(g, 30, 30, 29, 3.4, 4); g.fill(); });
/** two bones: where the elbow goes */
const elbow = (sx: number, sy: number, tx: number, ty: number, a: number, b: number, side: 1 | -1): Pt => { const d = clamp(Math.hypot(tx - sx, ty - sy), Math.abs(a - b) + 1, a + b - 1), q = Math.atan2(ty - sy, tx - sx) + side * Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)); return [sx + Math.cos(q) * a, sy + Math.sin(q) * a]; };
/** one round eye that looks about: `open` 0 to 1, wide above 1 */
const eye = (g: G, x: number, y: number, r: number, lx: number, ly: number, open: number, skin: string, iris = '#3b2414'): void => {
  const o = Math.max(0.06, open);
  if (o < 0.16) { g.strokeStyle = '#3b2414'; g.lineWidth = r * 0.24; g.lineCap = 'round'; g.beginPath(); g.arc(x, y - r * 0.2, r * 0.8, 0.35, Math.PI - 0.35); g.stroke(); return; }
  g.save(); g.beginPath(); g.ellipse(x, y, r * 0.88, r * 1.05 * Math.max(1, o), 0, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.clip();
  const px = x + lx * r * 0.42, py = y + ly * r * 0.42; g.fillStyle = iris; g.beginPath(); g.arc(px, py, r * 0.56, 0, TAU); g.fill(); g.fillStyle = '#140b06'; g.beginPath(); g.arc(px, py, r * 0.34, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px + r * 0.2, py - r * 0.22, r * 0.17, 0, TAU); g.fill();
  if (o < 1) { g.fillStyle = skin; g.fillRect(x - r * 1.2, y - r * 1.4, r * 2.4, r * 2.3 * (1 - o)); }
  g.restore();
};
const cry = (s: Stage, done: Set<string>, at: boolean, id: string, fn: () => void): void => { if (at && !done.has(id)) { done.add(id); fn(); } };
const BRIGHT = ['#ff4d5e', '#ffd23f', '#3fd07f', '#4cc3ff', '#ff8ad0', '#ff9f43'] as const;
/** the dark that comes over a bright painting, so that lights can shine */
const dusk = (s: Stage, W: number, H: number, a: number): void => { if (a <= 0) return; s.g.globalAlpha = a; s.g.fillStyle = '#081230'; s.g.fillRect(0, 0, W, H); s.g.globalAlpha = 1; };

/* ================================================================== *
 * The window: garland, baubles, bows, lights and frost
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

interface Hung { x: number; y: number; r: number; kind: number; ph: number; len: number }
interface Bulb { x: number; y: number; c: number; n: number }
interface Swag { a: Still; ox: number; oy: number; hx: number; hy: number; bulbs: Bulb[]; hung: Hung[]; side: boolean; ph: number }
interface Win { swags: Swag[] | null; balls: Still[][]; bulbs: Still[]; glint: Still; lantern: Still; frost: Still; ny: boolean; bows: [number, number, number][] }

/** a sprig of pine: a stem with needles both ways */
const sprig = (g: G, r: () => number, x: number, y: number, a: number, len: number, c: string, snow: boolean): void => {
  g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = c; g.lineCap = 'round'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0);
  for (let i = 3; i < len; i += 4.2) { const n = (19 - (i / len) * 9) * (0.8 + r() * 0.4); g.moveTo(i, 0); g.lineTo(i + n * 0.74, -n * 0.72); g.moveTo(i, 0); g.lineTo(i + n * 0.74, n * 0.72); } g.stroke();
  if (snow) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3.4; g.beginPath(); for (let i = len * 0.45; i < len; i += 5) { const n = 11 * (0.6 + r() * 0.6); g.moveTo(i + 3, -2); g.lineTo(i + 3 + n * 0.7, -2 - n * 0.6); } g.stroke(); }
  g.restore();
};
const GREENS = [['#0c4a2a', '#0f5a33'], ['#17803f', '#1c8c49'], ['#35ab60', '#5cc47c']], GOLDS = [['#7d5a14', '#5b6478'], ['#c99722', '#9aa7bd'], ['#ffd75e', '#eef3ff']];
/** a length of garland along a curve, thick enough to be lush, with its small things baked in */
const garland = (g: G, r: () => number, at: (u: number) => Pt, len: number, ny: boolean): void => {
  const pal = ny ? GOLDS : GREENS, dir = (u: number): number => { const [a, b] = at(Math.max(0, u - 0.01)), [c, d] = at(Math.min(1, u + 0.01)); return Math.atan2(d - b, c - a); };
  pal.forEach((cs, layer) => { const step = [10, 13, 21][layer]; for (let d = 0, i = 0; d < len; d += step, i++) { const u = d / len, [x, y] = at(u), a = dir(u) + (i % 2 ? 1 : -1) * (0.35 + r() * (layer ? 0.65 : 0.95)); sprig(g, r, x + (r() - 0.5) * 14, y + (r() - 0.5) * 14, a, (layer === 0 ? 48 : layer === 1 ? 42 : 34) * (0.8 + r() * 0.4), cs[r() > 0.5 ? 1 : 0], layer === 2 && r() < 0.42); } });
};
/** a bauble from every side: the pattern goes round the ball, 16 pictures to one step of it */
const ballFrames = (scale: number, base: string, dark: string, ink: string, kind: number): Still[] => Array.from({ length: 16 }, (_, f) => still(92, 104, scale, (g) => {
  const R = 40, cx = 46, cy = 58; g.fillStyle = '#d9a520'; g.fillRect(cx - 9, cy - R - 9, 18, 13); g.strokeStyle = '#ffe08a'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy - R - 11, 5, 0, TAU); g.stroke(); g.fillStyle = '#ffe08a'; g.fillRect(cx - 9, cy - R - 9, 5, 13);
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = base; g.fill(); g.clip();
  const turn = (f / 16) * (TAU / 6);
  for (let i = -3; i <= 3; i++) for (const [la, z, odd] of [[0, 1, 0], [0.62, 0.6, 0.5], [-0.62, 0.6, 0.5]] as const) { const lo = turn + (i + odd) * (TAU / 6), cl = Math.cos(lo); if (cl < 0.03) continue; g.save(); g.translate(cx + Math.sin(lo) * Math.cos(la) * R, cy + Math.sin(la) * R); g.scale(cl, 1); g.fillStyle = ink; if (kind === 0) starPath(g, 0, 0, 13 * z, 5.6 * z); else if (kind === 1) starPath(g, 0, 0, 15 * z, 6 * z, 4); else { g.beginPath(); g.arc(0, 0, 8.5 * z, 0, TAU); } g.fill(); g.restore(); }
  if (kind === 2) { g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, cy - 13, R, 5, 0, 0, Math.PI); g.moveTo(cx + R, cy + 13); g.ellipse(cx, cy + 13, R, 5, 0, 0, Math.PI); g.stroke(); }
  g.fillStyle = dark; g.globalAlpha = 0.5; g.beginPath(); g.arc(cx, cy, R + 1, 0, TAU); g.arc(cx - 11, cy - 12, R + 3, 0, TAU, true); g.fill('evenodd'); g.globalAlpha = 1; g.restore();
  g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(cx - 15, cy - 18, 11, 7, -0.7, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(cx + 20, cy + 20, 8, 3.5, -0.8, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.6; g.beginPath(); g.arc(cx, cy, R - 0.8, 0, TAU); g.stroke();
}));
/** frost ferns, growing from a place: each short line with the time it appears (0 to 1) */
interface Rime { t: number; x0: number; y0: number; x1: number; y1: number; w: number }
const fern = (out: Rime[], r: () => number, x: number, y: number, a: number, len: number, t0: number, t1: number, depth = 0): void => {
  const n = depth === 2 ? 1 : Math.max(3, Math.round(len / (depth ? 7 : 15))), bend = (r() - 0.5) * (depth ? 0.05 : 0.09);
  for (let i = 0; i < n; i++) { const st = len / n, nx = x + Math.cos(a) * st, ny = y + Math.sin(a) * st, t = t0 + ((t1 - t0) * i) / n, left = 1 - i / n; out.push({ t, x0: x, y0: y, x1: nx, y1: ny, w: (depth === 0 ? 3.6 : depth === 1 ? 2.1 : 1.3) * (0.4 + left * 0.6) }); x = nx; y = ny; a += bend;
    if (depth < 2 && i > 0) for (const sd of [-1, 1]) { const l = len * (depth ? 0.3 : 0.4) * (left * 0.85 + 0.12) * (0.75 + r() * 0.4); if (l > 6) fern(out, r, x, y, a + sd * (0.95 + r() * 0.15), l, t, Math.min(1, t + (t1 - t0) * 0.35), depth + 1); } }
};
const rime = (g: G, q: Rime): void => { g.strokeStyle = 'rgba(48,92,140,.22)'; g.lineWidth = q.w + 2.2; g.beginPath(); g.moveTo(q.x0, q.y0); g.lineTo(q.x1, q.y1); g.stroke(); g.strokeStyle = 'rgba(240,250,255,.86)'; g.lineWidth = q.w; g.beginPath(); g.moveTo(q.x0, q.y0); g.lineTo(q.x1, q.y1); g.stroke(); };

const hang = (s: Stage, st: Win, W: number, H: number): Swag[] => {
  const r = rng(24), q = s.k * Math.min(2, s.dpr), pic = (g: G, p: Part, x: number, y: number, rot: number, k = 1): void => { const i = img(s, p); if (!i) return; g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k); g.drawImage(i, p.b[0], p.b[1], p.b[2], p.b[3]); g.restore(); };
  let count = 0;
  const make = (x0: number, y0: number, w: number, h: number, hx: number, at: (u: number) => Pt, len: number, side: boolean, hung: Hung[]): Swag => {
    const bulbs: Bulb[] = [], a = still(w, h, q, (g) => { g.translate(-x0, -y0); garland(g, r, at, len, st.ny);
      g.strokeStyle = st.ny ? '#5b4310' : '#0a3a20'; g.lineWidth = 3; g.beginPath(); const n = Math.round(len / 58);
      for (let i = 0; i <= n * 8; i++) { const u = i / (n * 8), [x, y] = at(u), o = Math.sin(u * n * Math.PI) * 17; g.lineTo(x + (side ? o : 0), y + (side ? 0 : o)); } g.stroke();
      for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, [x, y] = at(u), o = i % 2 ? -17 : 17; bulbs.push({ x: x + (side ? o : 0), y: y + (side ? 0 : o), c: count % 5, n: count++ }); }
      const bits = st.ny ? [CONE] : [CONE, HOLLY, CANE, HOLLY], m = Math.max(2, Math.round(len / 150));
      for (let i = 0; i < m; i++) { const u = (i + 0.8) / (m + 0.6), [x, y] = at(u), p = bits[i % bits.length]; pic(g, p, x + (side ? (i % 2 ? 14 : -10) : 0), y + (p === CONE ? 2 : -4), (r() - 0.5) * 0.7 + (p === CANE ? 0.3 : 0), p === HOLLY ? 0.95 : 0.88); } });
    return { a, ox: x0, oy: y0, hx, hy: 0, bulbs, hung, side, ph: r() * 6 };
  };
  const xs = [-30, W * 0.17, W * 0.5, W * 0.83, W + 30], out: Swag[] = []; let kind = 0;
  for (let i = 0; i < 4; i++) { const a = xs[i], b = xs[i + 1], sag = i === 0 || i === 3 ? 58 : 84, at = (u: number): Pt => [a + (b - a) * u, 12 + sag * 4 * u * (1 - u)], us = i === 0 || i === 3 ? [0.52] : [0.24, 0.5, 0.76];
    out.push(make(a - 70, -60, b - a + 140, sag + 190, (a + b) / 2, at, (b - a) * 1.03, false, us.map((u, j): Hung => { const [x, y] = at(u); return { x, y: y + 10, r: [1.02, 1.16, 1.02][us.length === 1 ? 1 : j], kind: kind++ % 4, ph: r() * 6, len: us.length > 1 && j === 1 ? 34 : 18 }; }))); }
  for (const right of [false, true]) { const L = right ? H - 330 : H - 440, bx = right ? W - 26 : 26, at = (u: number): Pt => [bx + Math.sin(u * 7.5) * 11 * (right ? -1 : 1), -10 + L * u], us = right ? [0.4, 0.68] : [0.46, 0.8];
    out.push(make(right ? W - 130 : -90, -70, 220, L + 170, bx, at, L, true, us.map((u, j): Hung => { const [x, y] = at(u); return { x: x + (right ? -34 : 34), y, r: j ? 0.86 : 1, kind: kind++ % 4, ph: r() * 6, len: 16 }; })));
    st.bows.push([right ? W - 38 : 38, L - 6, 0.82]); }
  return out;
};

const windowAct: Act<Win> = { id: 'sv-window', modes: ['art'], kind: 'both', ms: Infinity,
  start(s) {
    const q = s.k * Math.min(2, s.dpr), W = s.w / s.k, H = s.h / s.k, ny = s.fest.startsWith('ny'), r = rng(9), lines: Rime[] = [];
    // the frost: the two top corners and all down the right hand corner; the caption's corner stays clear
    for (const [x, y, a, l] of [[W, H, -2.5, 300], [W, H, -2.0, 340], [W, H, -2.85, 250], [W, H - 190, -2.7, 190], [W - 240, H, -1.8, 170], [W, H - 380, -2.8, 150], [W, 60, 2.3, 250], [W, 200, 2.6, 180], [0, 60, 0.8, 250], [0, 200, 0.5, 180], [W - 420, H, -1.4, 100]] as const) fern(lines, r, x, y, a, l, 0, 1);
    ready(s, [BOW, TAIL, BOWG, TAILG, CONE, CANE, HOLLY, DRIFT, BALLOONS]);
    const cols = ny ? [['#f0b92e', '#7d5a14', '#fff6d6'], ['#dfe6f2', '#66718a', '#7c3aed'], ['#3b2a8f', '#120b3d', '#ffd23f'], ['#ff5d8f', '#8d1748', '#ffffff']] : [['#e02b41', '#6b0718', '#ffd98a'], ['#f2b526', '#8a5a08', '#ffffff'], ['#1c6fd0', '#0a2a66', '#dff3ff'], ['#23a05a', '#0a4a26', '#ffe08a']];
    return { ny, swags: null, bows: [[W * 0.17, 42, 0.95], [W * 0.5, 46, 1.08], [W * 0.83, 42, 0.95]], glint: glint(q), lantern: glow(q * 0.5, 130, [[0, 'rgba(255,214,120,.75)'], [0.4, 'rgba(255,170,60,.28)'], [1, 'rgba(255,150,40,0)']]),
      balls: cols.map(([a, b, c], i) => ballFrames(q * 1.16, a, b, c, i % 3)),
      bulbs: (ny ? ['#ffd23f', '#ffffff', '#ffb02e', '#c9b6ff', '#ffe9a8'] : BRIGHT.slice(0, 5)).map((c) => still(92, 92, q, (g) => { const o = g.createRadialGradient(46, 46, 4, 46, 46, 46); o.addColorStop(0, `${c}ee`); o.addColorStop(0.35, `${c}66`); o.addColorStop(1, `${c}00`); g.fillStyle = o; g.fillRect(0, 0, 92, 92); g.fillStyle = c; g.beginPath(); g.ellipse(46, 48, 10, 13, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.82)'; g.beginPath(); g.ellipse(45, 46, 5, 7.5, 0, 0, TAU); g.fill(); })),
      frost: still(W, H, s.k * 0.8, (g) => { g.lineCap = 'round'; for (const [x, y, R] of [[W, H, 330], [W, 0, 270], [0, 0, 270]] as const) { const o = g.createRadialGradient(x, y, 0, x, y, R); o.addColorStop(0, 'rgba(236,247,255,.62)'); o.addColorStop(1, 'rgba(236,247,255,0)'); g.fillStyle = o; g.fillRect(x - R, y - R, R * 2, R * 2); } for (const l of lines) rime(g, l); }) };
  },
  draw(s, age, st) {
    const { g } = s, W = s.w / s.k, H = s.h / s.k, t = age / 1000, B = st.ny ? BOWG : BOW, T = st.ny ? TAILG : TAIL, C = st.ny ? BALLOONS : DRIFT;
    if (!st.swags) { if (!ready(s, [B, T, CONE, CANE, HOLLY, C])) return; st.swags = hang(s, st, W, H); }
    g.scale(s.k, s.k);
    const cool = seg(age, 400, 5000), f = st.frost, fw = f.c.width / W, fh = f.c.height / H;
    // only the corners of the frost are copied: the middle of the glass is empty
    g.globalAlpha = cool * (0.86 + 0.1 * Math.sin(t * 0.5)); for (const [x, y, w, h] of [[0, 0, 420, 420], [W - 420, 0, 420, 420], [W - 620, H - 620, 620, 620]] as const) g.drawImage(f.c, x * fw, y * fh, w * fw, h * fh, x, y, w, h);
    g.globalAlpha = 1; const up = (1 - outBack(seg(age, 500, 1700))) * 270; put(s, C, W - 318, H - 248 + up + (st.ny ? Math.sin(t * 0.8) * 5 : 0));
    if (!st.ny) mid(g, st.lantern, W - 200, H - 138 + up, 1 + 0.05 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23), 0.8 + 0.12 * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 17));
    const drop = (1 - outBounce(seg(age, 0, 1500))) * -320, scene = Math.floor(t / 9) % 4, sweep = ((t % 21) - 15) / 3;
    for (const w of st.swags) {
      const sw = Math.sin(t * 0.7 + w.ph) + 0.5 * Math.sin(t * 1.13 + w.ph * 2);
      g.save(); g.translate(w.hx, drop); if (w.side) g.transform(1, 0, sw * 0.011, 1, 0, 0); else g.transform(1, 0, sw * 0.02, 1 + sw * 0.022, 0, 0); g.translate(-w.hx, 0); g.globalAlpha = 1; g.drawImage(w.a.c, w.ox, w.oy, w.a.w, w.a.h);
      for (const b of w.bulbs) { const born = seg(age, 1600 + b.n * 26, 1900 + b.n * 26), on = scene === 0 ? 0.62 + 0.38 * Math.sin(t * 2.2 + b.n * 2.4) : scene === 1 ? (Math.floor(t * 3.2 + b.n) % 3 === 0 ? 1 : 0.42) : scene === 2 ? 0.6 + 0.4 * Math.sin(t * 3.4 - b.n * 0.55) : 0.7 + 0.3 * Math.sin(t * 1.6); mid(g, st.bulbs[b.c], b.x, b.y, 0.92 + on * 0.2, born * (0.34 + 0.66 * on)); }
      for (const h of w.hung) { const a = Math.sin(t * 1.25 + h.ph) * 0.07 + sw * 0.02, fr = st.balls[h.kind], i = ((Math.floor(t * 5.2 + h.ph * 9 + Math.sin(t * 0.4 + h.ph) * 14) % 16) + 16) % 16; g.save(); g.translate(h.x, h.y); g.rotate(a); g.globalAlpha = 1; g.strokeStyle = '#ffe08a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, -16); g.lineTo(0, h.len); g.stroke(); g.scale(h.r, h.r); g.drawImage(fr[i].c, -46, h.len / h.r - 2, 92, 104);
        const gl = (t * 0.31 + h.ph) % 2, z = gl < 0.22 ? Math.sin((gl / 0.22) * Math.PI) : 0; if (z) { g.translate(-15, h.len / h.r + 38); g.rotate(gl * 3); mid(g, st.glint, 0, 0, z * 1.15, 1); } g.restore(); }
      if (sweep > 0 && sweep < 1) for (const b of w.bulbs) { const d = 1 - Math.abs(b.x / W - sweep * 1.2 + 0.1) * 9; if (d > 0) mid(g, st.glint, b.x, b.y - 8, d * 1.3, 1); }
      g.restore();
    }
    g.globalAlpha = 1; st.bows.forEach(([x, y, z], i) => { const a = Math.sin(t * 0.9 + i * 1.7); g.save(); g.translate(x, y + drop); g.scale(z, z); put(s, T, -8, 8, 0.12 + a * 0.05); put(s, T, 8, 8, -0.12 + Math.sin(t * 0.9 + i * 1.7 - 0.5) * 0.05, -1, 1); put(s, B, 0, 0, a * 0.02); g.restore(); });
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
const wheel = (scale: number, R: number, n: number): Still => still(R * 2 + 4, R * 2 + 4, scale, (g) => { g.translate(R + 2, R + 2); g.fillStyle = '#2b3440'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.fillStyle = '#e8b52c'; g.beginPath(); g.arc(0, 0, R * 0.84, 0, TAU); g.fill(); g.fillStyle = '#7a1022'; g.beginPath(); g.arc(0, 0, R * 0.68, 0, TAU); g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = R * 0.13; g.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.moveTo(0, 0); g.lineTo(Math.cos(a) * R * 0.76, Math.sin(a) * R * 0.76); } g.stroke(); g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(0, 0, R * 0.24, 0, TAU); g.fill(); });
interface Train { big: Still; small: Still; puff: Still; rail: Still; note: Still[]; done: Set<string> }
const TRAIN_MS = 19500;
const train: Act<Train> = { id: 'sv-train', modes: ['art'], kind: 'xmas', ms: TRAIN_MS, weight: 1.4, phone: false,
  start(s) {
    const q = s.k * Math.min(2, s.dpr), W = s.w / s.k; ready(s, CREW);
    return { done: new Set(), big: wheel(q, 47, 8), small: wheel(q, 25, 6),
      puff: still(120, 120, q, (g) => { g.lineJoin = 'round'; starPath(g, 60, 63, 38, 21); g.strokeStyle = 'rgba(110,150,190,.55)'; g.lineWidth = 34; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 28; g.stroke(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = 'rgba(178,208,235,.8)'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(60, 62, 34, 0.5, 1.7); g.stroke(); }),
      rail: still(W, 34, q, (g) => { g.fillStyle = '#dfeaf6'; g.fillRect(0, 13, W, 21); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 34); g.lineTo(0, 13); for (let x = 0; x < W; x += 60) g.quadraticCurveTo(x + 30, x % 120 ? 7 : 16, x + 60, 13); g.lineTo(W, 34); g.fill(); g.fillStyle = '#7a4a22'; for (let x = 8; x < W; x += 44) g.fillRect(x, 9, 24, 10); g.fillStyle = '#5a6878'; g.fillRect(0, 3, W, 8); g.fillStyle = '#c6d3e0'; g.fillRect(0, 3, W, 3); }),
      note: ['#ffd23f', '#ff8ad0', '#4cc3ff'].map((c) => still(50, 60, q, (g) => { for (const [w, k] of [[10, '#1b2a44'], [4, c]] as const) { g.strokeStyle = k; g.fillStyle = k; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(24, 44); g.lineTo(24, 10); g.quadraticCurveTo(38, 14, 40, 26); g.stroke(); g.beginPath(); g.ellipse(17, 45, 7, 5.5, -0.4, 0, TAU); g.fill(); g.stroke(); } })) };
  },
  draw(s, age, st) {
    const { g } = s, W = s.w / s.k, H = s.h / s.k, base = H - 27, z = 1.06, full = 1540 * z; if (!ready(s, CREW)) return;
    g.scale(s.k, s.k); const t = age / 1000, lay = smooth(seg(age, 0, 800)) * (1 - smooth(seg(age, TRAIN_MS - 700, TRAIN_MS - 50)));
    // the back of the engine; the carriages follow it
    const at = (ms: number): number => -430 * z + (W + full - 40) * seg(ms, 500, TRAIN_MS - 700) + Math.sin(ms / 178) * 2.4, X = at(age), run = (X + 2000) / z;
    g.drawImage(st.rail.c, 0, H - 30 + (1 - lay) * 40, W, 34);
    const toots = [3300, 3750, 10800, 11250], toot = toots.reduce((m, q) => Math.max(m, age > q && age < q + 380 ? Math.sin(seg(age, q, q + 380) * Math.PI) : 0), 0);
    cry(s, st.done, age > 3300, 'a', () => s.sound('jingle')); cry(s, st.done, age > 10800, 'b', () => s.sound('found'));
    // steam: star-shaped puffs, each let go where the chimney was
    for (let i = Math.max(0, Math.floor((age - 2600) / 230)); i * 230 < age; i++) { const e = i * 230, u = (age - e) / 2600, x = at(e) + 287 * z; if (u > 1 || x < -60 || x > W + 90) continue; const big = toots.some((q) => e > q - 60 && e < q + 400) ? 1.35 : 1; g.save(); g.translate(x - 40 * u - 30 * u * u + Math.sin(i * 2.1 + u * 4) * 16, base - 292 * z - 175 * Math.sqrt(u) * big); g.rotate(i + u * 1.6); mid(g, st.puff, 0, 0, (0.22 + 0.85 * Math.sqrt(u)) * big, 0.95 * (1 - u) ** 0.8); g.restore(); }
    g.globalAlpha = 1; g.save(); g.translate(X, base); g.scale(z, z);
    const wh = (a: Still, x: number, R: number): void => { g.save(); g.translate(x, -R); g.rotate(run / R); g.drawImage(a.c, -a.w / 2, -a.h / 2, a.w, a.h); g.restore(); };
    // the carriages, first to last, so the trumpet's bell comes over the one in front
    for (let i = 0; i < 5; i++) { const cx = -224 * (i + 1); if (X / z + cx > W / z + 40 || X / z + cx < -330) continue; const j = Math.sin(run / 34 + i * 1.3), hop = -Math.abs(j) * 3.4; g.save(); g.translate(cx, 0); g.fillStyle = '#3a4654'; g.fillRect(192, -46, 40, 8); g.save(); g.translate(100, hop - 104); g.rotate(j * 0.012);
      if (i === 0) { put(s, LOAD, 0, 0, j * 0.02, 1, 1 + j * 0.02); const b = Math.abs(Math.sin(run / 62)); put(s, LOAD2, 48, -56 - b * 26, Math.sin(run / 62) * 0.16, 1 + (b < 0.15 ? 0.12 : 0), 1 - (b < 0.15 ? 0.14 : 0)); }
      if (i === 1) { const a = Math.sin(t * 2.4) * 0.07, roar = Math.max(toot, seg(age % 4200, 2500, 2800) - seg(age % 4200, 3300, 3500)); g.save(); g.rotate(a); put(s, DINO, 0, 0, 0, 1, 1 + Math.sin(t * 4.8) * 0.015); g.translate(-4, -122); g.rotate(-a * 0.6 - roar * 0.22 + Math.sin(t * 2.4 - 0.6) * 0.07); put(s, DJAW, 8, -6, 0.04 + roar * 0.42); put(s, DHEAD); eye(g, 22, -50, 13, 0.6, -0.1, lid(age, 700), '#46bd63'); g.restore(); }
      if (i === 2) { const blow = Math.max(0, Math.sin(t * 2.1)), a = Math.sin(t * 2.1 - 0.5) * 0.06; g.save(); g.rotate(a); put(s, ROOB, -14, 0, 0, 1 + blow * 0.03, 1 - blow * 0.02); g.translate(-10, -112); g.rotate(-0.1 - blow * 0.24); put(s, ROOH, 0, 0, 0, 1 + blow * 0.05, 1 - blow * 0.03); eye(g, 14, -24, 9.5, 0.5, 0, blow > 0.55 ? 0 : lid(age, 1500), '#c07d49'); g.restore();
        g.strokeStyle = '#a8683a'; g.lineWidth = 16; g.lineCap = 'round'; g.lineJoin = 'round'; const hy = -120 - blow * 28; g.beginPath(); g.moveTo(2, -76); g.lineTo(52, -58); g.lineTo(102, hy + 22); g.stroke();
        for (let n = 0; n < 4; n++) { const u = ((t * 0.55 + n / 4) % 1); g.save(); g.translate(186 + u * 34 + Math.sin(u * 7 + n) * 12, -150 - u * 150); g.rotate(Math.sin(u * 8 + n) * 0.3); mid(g, st.note[n % 3], 0, 0, 0.6 + u * 0.8, Math.sin(u * Math.PI) * 1.3); g.restore(); } g.globalAlpha = 1; }
      if (i === 3) { const q = 1 + Math.sin(run / 34) * 0.035, wv = Math.sin(t * 5.5) * 0.35, up = Math.max(0, Math.sin(t * 1.5)) ** 8; put(s, TWIG, -52, -58, -0.95 - wv * 0.4, -1, 1); put(s, SNOWB, 0, 0, 0, 2 - q, q); put(s, TWIG, 52, -58, 0.7 + wv); g.save(); g.translate(0, -86 * q); g.rotate(Math.sin(t * 2.7) * 0.11); put(s, SNOWH); put(s, TOPHAT, -2, -70 - up * 48, -0.1 + up * 0.5); g.restore(); }
      if (i === 4) for (const n of [0, 1]) { const b = Math.abs(Math.sin(t * 3.1 + n * 1.3)), v = Math.cos(t * 3.1 + n * 1.3) * Math.sign(Math.sin(t * 3.1 + n * 1.3)); g.save(); g.translate(n ? 46 : -46, 8 - b * 26); g.rotate(Math.sin(t * 2.2 + n * 2) * 0.12); g.scale(1 + (b < 0.2 ? 0.06 : 0), 1 - (b < 0.2 ? 0.08 : 0)); put(s, PUPS[n]); put(s, EARS[n], 36, -62, -0.3 + v * 0.7); put(s, EARS[n], -36, -62, 0.3 - v * 0.7); const o = lid(age, n * 900); eye(g, -16, -51, 9, 0.2, 0, o, n ? '#f4ece2' : '#e9b76a'); eye(g, 16, -51, 9, 0.2, 0, o, n ? '#8a5a36' : '#d79c4a'); g.restore(); }
      g.restore(); g.save(); g.translate(0, hop); put(s, CARS[i]); g.restore(); wh(st.small, 46, 25); wh(st.small, 154, 25); g.restore(); }
    // the engine: it gathers itself, then stretches for the toot
    const j = -Math.abs(Math.sin(run / 40)) * 2.6; g.save(); g.translate(0, j); g.scale(1 - toot * 0.03, 1 + toot * 0.07);
    put(s, LOCO_IN); put(s, KOALA, 70, -160, Math.sin(t * 3) * 0.07); put(s, PAW, 100, -166, 0.7 + Math.sin(t * 8) * 0.4); put(s, LOCO); g.restore();
    wh(st.big, 78, 47); wh(st.big, 196, 47); wh(st.small, 294, 25);
    const a = run / 47, cx = Math.cos(a) * 25, cy = Math.sin(a) * 25; g.lineCap = 'round'; for (const [w, c] of [[15, '#3a4654'], [9, '#eef3f8']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(78 + cx, -47 + cy); g.lineTo(196 + cx, -47 + cy); g.moveTo(196 + cx, -47 + cy); g.lineTo(272, -52); g.stroke(); } g.fillStyle = '#e02b41'; for (const x of [78, 196]) { g.beginPath(); g.arc(x + cx, -47 + cy, 6, 0, TAU); g.fill(); }
    // the lamps along the boiler
    for (let i = 0; i < 6; i++) { g.fillStyle = (Math.floor(t * 3) + i) % 2 ? BRIGHT[i] : '#fff6d0'; g.beginPath(); g.arc(134 + i * 34, -150 + (i % 2) * 11 + j, 7.5, 0, TAU); g.fill(); }
    g.restore();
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
const SANTAS = [SBODY, SHEAD, SBEARD, STASH, SNOSE, SBROW, SHAT, STIP, SSPEC, SARM, SGRIP];
const santa: Act<{ done: Set<string>; glint: Still }> = { id: 'sv-santa', modes: ['art'], kind: 'xmas', ms: 16500, weight: 1.6,
  start(s) { ready(s, SANTAS); return { done: new Set(), glint: glint(s.k * Math.min(2, s.dpr) * 2) }; },
  draw(s, age, st) {
    if (!ready(s, SANTAS)) return; const { g } = s, W = s.w / s.k, H = s.h / s.k, t = age; g.scale(s.k, s.k);
    const kx = (q: number): number => key(q, [[700, 560], [1500, 235], [2500, 245], [2800, 300], [3500, -18], [3800, 0], [9450, 0], [13100, 0], [13400, -46], [13850, 640], [14450, 640], [14800, 300], [15250, 320], [15400, 700]]), x = kx(t), drag = clamp((kx(t - 130) - x) / 150, -1.1, 1.1);
    const lean = -0.17 + key(t, [[700, -0.1], [1500, -0.14], [2800, -0.02], [3500, -0.1], [3900, 0], [4600, -0.06], [5400, 0.09], [6300, 0], [9500, 0], [9900, 0.05], [13100, 0.02], [13400, -0.12], [13850, 0.25], [14450, -0.12]]) + Math.sin(t / 900) * 0.012;
    // which way he faces (-1 to 1), and where his eyes go
    const turn = key(t, [[3900, -0.2], [4300, -1], [4900, -1], [5300, 1], [5900, 1], [6300, -0.15], [7500, -0.15], [7750, -0.5], [8300, -0.5], [8600, 0.5], [9100, 0.5], [9400, -0.2]]), look = key(t, [[7350, 0], [7600, -1], [8250, -1], [8450, 1], [9050, 1], [9300, -0.25]]);
    const slip = key(t, [[7000, 0], [7350, 1.06], [7450, 1], [12050, 1], [12350, -0.12], [12450, 0]]), take = key(t, [[9200, 0], [9330, -0.5], [9480, 1], [9800, 0.15], [10100, 0]]), wink = t > 11250 && t < 11750 ? 0 : 1, hush = seg(t, 9950, 10250) - seg(t, 11900, 12050), grin = Math.max(seg(t, 9400, 9600) - hush, seg(t, 12400, 12600));
    // the hand: up to the sunglasses, down, up to his lips, then the sunglasses back
    const hx = key(t, [[6250, -232], [6900, -44], [7000, -44], [7350, -46], [7900, -236], [9500, -232], [9950, -4], [11800, -4], [12050, -50], [12350, -50], [12700, -120], [13200, -232]]) + (hush > 0.5 ? Math.sin(t / 90) * 2.5 : 0), hy = key(t, [[6250, 690], [6550, 440], [6900, 14], [7000, 10], [7350, 56], [7900, 660], [9500, 690], [9650, 440], [9950, 84], [11800, 84], [12050, 54], [12350, 2], [12700, 200], [13200, 690]]);
    cry(s, st.done, t > 3300, 'in', () => s.sound('jingle')); cry(s, st.done, t > 12420, 'g', () => s.sound('found'));
    // the mitten on the edge of the window
    const grip = key(t, [[100, 190], [420, -12], [560, 0], [13900, 0], [14150, -14], [14350, 200]]), pat = Math.max(0, Math.sin((t - 2550) / 62)) * (t > 2550 && t < 3000 ? 1 : 0);
    g.save(); g.translate(W - 230 + x, H * 0.5); g.rotate(lean); const sq = 1 + take * 0.07; g.translate(0, 300); g.scale(2 - sq, sq); g.translate(0, -300);
    put(s, SBODY, 0, 0, 0, 1 + Math.sin(t / 700) * 0.006, 1);
    g.save(); g.translate(0, 110); g.rotate(turn * 0.05 + key(t, [[9500, 0], [9950, 0.1], [11200, 0.1], [11300, 0.17], [11750, 0.1], [12100, 0]])); g.translate(0, -110); const f = turn * 15;
    put(s, STIP, 62, -196, drag * 0.7 + Math.sin(t / 640) * 0.04 - lean * 0.5); put(s, SHEAD);
    const op = (t > 9180 && t < 9330 ? 0.2 : lid(t, 400)) * (1 + Math.max(0, take) * 0.45); eye(g, -41 + f, -6, 24, look, -0.05 + take * -0.2, op, '#f8cdab', '#3a78b8'); eye(g, 41 + f, -6, 24, look, -0.05 + take * -0.2, op * wink, '#f8cdab', '#3a78b8');
    put(s, SBEARD, f * 0.3, 0, drag * 0.08); g.fillStyle = '#8d1226'; g.beginPath(); if (hush > 0.5) g.ellipse(f * 0.7, 98, 13, 12, 0, 0, TAU); else g.ellipse(f * 0.7, 88, 24 + grin * 12, 10 + grin * 14, 0, 0, Math.PI); g.fill();
    put(s, STASH, f * 0.8, -grin * 4, Math.sin(t / 180) * 0.012, 1 + grin * 0.05 - hush * 0.12, 1); put(s, SHAT, f * 0.25, -20);
    const by = -48 - Math.max(0, take) * 20 - (slip > 0.5 ? 7 : 0); put(s, SBROW, -44 + f, by - (look < 0 ? 5 : 0), -0.08); put(s, SBROW, 44 + f, by - (look > 0 ? 5 : 0) + (wink ? 0 : 12), 0.08, -1, 1);
    put(s, SSPEC, f * 1.15, -8 + slip * 41, slip * 0.03 * Math.sin(t / 200), 1 - Math.abs(turn) * 0.03, 1); put(s, SNOSE, f * 1.35); if (slip < 0.5) put(s, SSPEC, f * 1.15, -8 + slip * 41, 0, 1 - Math.abs(turn) * 0.03, 1);
    const gl = seg(t, 12420, 13050); if (gl > 0 && gl < 1) { g.save(); g.translate(62 + f, -26); g.rotate(gl * 1.6); mid(g, st.glint, 0, 0, Math.sin(gl * Math.PI) * 2.6, 1); g.restore(); g.globalAlpha = 1; }
    g.restore();
    // the arm: shoulder, elbow and mitten
    const [ex, ey] = elbow(-172, 246, hx, hy, 150, 326, 1), ax = Math.atan2(hy - ey, hx - ex) + UP; g.lineCap = 'round'; g.strokeStyle = '#a81730'; g.lineWidth = 104; g.beginPath(); g.moveTo(-172, 246); g.lineTo(ex, ey); g.stroke(); g.strokeStyle = '#d7263d'; g.lineWidth = 92; g.beginPath(); g.moveTo(-174, 244); g.lineTo(ex, ey); g.stroke(); put(s, SARM, ex, ey, ax);
    g.restore(); put(s, SGRIP, W - 10 + grip - pat * 10, H * 0.27, -0.1 + pat * 0.12, 0.92);
    // a hush: three little stars off his finger
    if (hush > 0) for (let i = 0; i < 5; i++) { const u = ((t - 10150) / 1300 - i * 0.2) % 1; if (t < 10150 + i * 260 || u < 0) continue; mid(g, st.glint, W - 300 - u * 170, H * 0.5 + 70 - u * 90 + Math.sin(u * 8 + i) * 16, 0.5 + u * 0.5, Math.sin(u * Math.PI) * hush); }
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
const ELF_K = 1.28;
/** one elf in a pose, about its hips; hands and feet are given in its own units and the elbows and knees follow */
const elf = (s: Stage, a: ElfArt, p: Pose): void => {
  const { g } = s; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(ELF_K * (2 - p.sq), ELF_K * p.sq); g.lineCap = 'round'; g.lineJoin = 'round';
  const limb = (sx: number, sy: number, to: Pt, l: number, side: 1 | -1, w: number, c: string, stripe: boolean): void => { const [ex, ey] = elbow(sx, sy, to[0], to[1], l, l, side); g.strokeStyle = stripe ? '#fff' : c; g.lineWidth = w; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(ex, ey, to[0], to[1]); g.stroke(); if (stripe) { g.strokeStyle = c; g.lineCap = 'butt'; g.setLineDash([8, 8]); g.stroke(); g.setLineDash([]); g.lineCap = 'round'; } };
  limb(-15, 8, p.fl, 35, 1, 15, a.sock, true); limb(15, 8, p.fr, 35, -1, 15, a.sock, true); put(s, a.shoe, p.fl[0], p.fl[1], 0, -1, 1); put(s, a.shoe, p.fr[0], p.fr[1]); put(s, a.body);
  const o = (h: Pt, sd: 1 | -1): void => { limb(30 * sd, -68, h, 52, sd, 19, a.sleeve, false); g.fillStyle = '#fff'; g.beginPath(); g.arc(h[0], h[1], 13, 0, TAU); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(h[0], h[1], 10, 0, TAU); g.fill(); };
  g.save(); g.translate(0, -82); g.rotate(p.head); put(s, a.tip, 14, -136, p.tip); put(s, a.head); put(s, a.hat, 0, -78); const lx = p.look[0] * 5; eye(g, -18 + lx, -50, 13, p.look[0], p.look[1], p.open, '#f8cdab', '#2f7d4c'); eye(g, 18 + lx, -50, 13, p.look[0], p.look[1], p.open, '#f8cdab', '#2f7d4c');
  g.fillStyle = '#7a1022'; g.strokeStyle = '#7a1022'; g.lineWidth = 3.5; g.beginPath(); if (p.mouth === 'o') { g.ellipse(lx, -15, 8, 10, 0, 0, TAU); g.fill(); } else if (p.mouth === 'grin') { g.ellipse(lx, -21, 16, 14, 0, 0, Math.PI); g.fill(); } else { g.arc(lx, -26, 12, 0.35, Math.PI - 0.35); g.stroke(); if (p.mouth === 'tongue') { g.fillStyle = '#ff7d92'; g.beginPath(); g.arc(lx + 9, -13, 6, 0, TAU); g.fill(); } } g.restore();
  o(p.hl, -1); o(p.hr, 1); g.restore();
};
const local = (p: { x: number; y: number; rot: number }, x: number, y: number): Pt => { const dx = (x - p.x) / ELF_K, dy = (y - p.y) / ELF_K, c = Math.cos(-p.rot), q = Math.sin(-p.rot); return [dx * c - dy * q, dx * q + dy * c]; };
interface Elves { ball: Still[]; glint: Still; halo: Still; ribbon: Still; done: Set<string> }
const ELF_ALL = [ELF1, ELF2].flatMap((e) => [e.body, e.head, e.hat, e.tip, e.shoe]);
const elves: Act<Elves> = { id: 'sv-elves', modes: ['art'], kind: 'xmas', ms: 16000, weight: 1.3, phone: false,
  start(s) { const q = s.k * Math.min(2, s.dpr); ready(s, ELF_ALL); return { done: new Set(), ball: ballFrames(q * 1.3, '#8a4bf0', '#3a1287', '#ffe08a', 0), glint: glint(q * 1.6), halo: glow(q * 0.5, 130, [[0, 'rgba(255,236,160,.9)'], [0.45, 'rgba(255,210,90,.35)'], [1, 'rgba(255,200,60,0)']]), ribbon: still(16, 1300, q, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 1300); g.fillStyle = '#e02b41'; for (let y = -20; y < 1300; y += 30) { g.beginPath(); g.moveTo(0, y + 14); g.lineTo(16, y); g.lineTo(16, y + 14); g.lineTo(0, y + 28); g.fill(); } g.fillStyle = 'rgba(20,10,30,.28)'; g.fillRect(0, 0, 1.5, 1300); g.fillRect(12.5, 0, 3.5, 1300); }) }; },
  draw(s, age, st) {
    if (!ready(s, ELF_ALL)) return; const { g } = s, W = s.w / s.k, H = s.h / s.k, t = age; g.scale(s.k, s.k);
    const A = W * 0.815, hookX = A - 150, lift = key(t, [[0, -640], [1500, 26], [1800, -10], [2000, 0], [13300, 0], [13600, 26], [15300, -640]]), hookY = 292 + lift, y1 = 452 + lift, sway = Math.sin(t / 620) * 0.035 * (t < 2600 ? 1.6 : 1) + key(t, [[2500, 0], [3300, -0.16], [4100, -0.16], [4300, 0.12], [4700, -0.08], [5200, 0], [9300, 0], [9500, 0.14], [9900, 0], [10300, -0.16], [10900, -0.16], [11300, 0]]);
    const x1 = A + Math.sin(sway) * -y1 * 0.35, ground = H - 14, G2 = 94, x2f = (q: number): number => key(q, [[600, W + 190], [2700, A - 60], [4450, A - 60], [4950, hookX + 4], [5250, hookX + 4], [5850, hookX - 176], [6150, hookX - 176], [6800, hookX - 6], [8300, hookX - 6], [13000, hookX - 6], [13250, hookX - 34], [15300, W + 210]]), x2 = x2f(t), v2 = (x2f(t + 30) - x2f(t - 30)) / 60, running = Math.abs(v2) > 0.08;
    // the bauble: in hand, on the hook, off the hook, off a head, off a toe, caught, thrown back, on the hook for good
    const arc = (a: number, b: number, X0: number, Y0: number, X1: number, Y1: number, up: number): Pt => { const u = seg(t, a, b); return [X0 + (X1 - X0) * u, Y0 + (Y1 - Y0) * u - up * 4 * u * (1 - u)]; };
    const inHand: Pt = [x1 - 74, y1 - 66], onHook: Pt = [hookX, hookY + 16], headY = ground - 330, toeY = ground - 74, lapY = ground - 142;
    const crouch = key(t, [[4900, 0], [5000, 1], [5250, 0], [6750, 0], [6900, 1], [7300, 0.2], [7900, 0], [8250, 1], [8500, -0.7], [8800, 0], [11200, 0]]) , lap: Pt = [x2, lapY + crouch * 30 - key(t, [[7900, 0], [8250, -10], [8500, 170]])];
    const bp: Pt = t < 3000 ? inHand : t < 3500 ? arc(3000, 3500, inHand[0], inHand[1], onHook[0], onHook[1], 24) : t < 4250 ? onHook : t < 4980 ? [hookX, onHook[1] + (headY - onHook[1]) * seg(t, 4250, 4980) ** 2] : t < 5880 ? arc(4980, 5880, hookX, headY, hookX - 176, toeY, 300) : t < 6860 ? arc(5880, 6860, hookX - 176, toeY, hookX - 6, lapY + 20, 420) : t < 8480 ? lap : t < 9400 ? arc(8480, 9400, hookX - 6, lapY - 170, inHand[0], inHand[1], 40) : t < 10350 ? inHand : t < 10850 ? arc(10350, 10850, inHand[0], inHand[1], onHook[0], onHook[1], 24) : onHook;
    const falling = t > 4250 && t < 6860, lit = seg(t, 10900, 11300), hung = (t > 3500 && t < 4250) || t > 10850, hop = t > 11200 && t < 13000 ? Math.abs(Math.sin((t - 11200) / 230)) : 0;
    cry(s, st.done, t > 4980, 'b1', () => s.sound('pop')); cry(s, st.done, t > 5880, 'b2', () => s.sound('pop')); cry(s, st.done, t > 10950, 'lit', () => { s.sound('found'); s.dust(hookX * s.k, (hookY + 80) * s.k, 14); });
    const strip = (x0: number, y0: number, xb: number, yb: number, k = 1): void => { const l = Math.hypot(xb - x0, yb - y0); g.save(); g.translate(x0, y0); g.rotate(-Math.atan2(xb - x0, yb - y0)); g.drawImage(st.ribbon.c, 0, 0, st.ribbon.c.width, (l / 1300) * st.ribbon.c.height, -8 * k, 0, 16 * k, l); g.restore(); };
    // both ribbons come down from the garland
    strip(hookX, -30, hookX, hookY); g.strokeStyle = '#d9a520'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(hookX, hookY + 10, 10, -UP, Math.PI * 0.8); g.stroke();
    strip(A - 4, -30, x1 - 50, y1 + 6); strip(A + 4, -30, x1 + 52, y1 + 6); g.strokeStyle = '#a3142a'; g.lineWidth = 20; g.beginPath(); g.moveTo(x1 - 50, y1 + 6); g.quadraticCurveTo(x1, y1 + 46, x1 + 52, y1 + 6); g.stroke(); g.strokeStyle = '#e02b41'; g.lineWidth = 14; g.stroke();
    const toBall = (p: { x: number; y: number; rot: number }, dx = 0, dy = 60): Pt => local(p, bp[0] + dx, bp[1] + dy), gaze = (p: { x: number; y: number }): Pt => { const dx = bp[0] - p.x, dy = bp[1] - (p.y - 170), d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
    if (lit) mid(g, st.halo, bp[0], bp[1] + 62, 1 + Math.sin(t / 260) * 0.08, lit); g.globalAlpha = 1;
    // the elf below
    const p2 = { x: x2, y: ground - G2 + crouch * 26 - hop * 74, rot: clamp(v2 * 0.16, -0.2, 0.2) }, ph = t / 62, swing = (o: number): Pt => [Math.cos(ph + o) * 34, 66 - Math.max(0, Math.sin(ph + o)) * 28];
    const stand = (sd: number): Pt => [sd * 24, (ground - 8 - p2.y - hop * 40) / ELF_K - 4], kick = seg(t, 5700, 5880) - seg(t, 5950, 6150), hold = t > 6860 && t < 8480, cheer = hop > 0 || (t > 11200 && t < 13000);
    const upArm = (sd: number): Pt => [sd * (92 + Math.sin(t / 70) * 7), -134 + Math.sin(t / 90 + sd) * 9], reach = t > 4300 && t < 6860;
    elf(s, ELF2, { ...p2, sq: 1 - crouch * 0.09 + hop * 0.03, fl: running ? swing(0) : kick > 0.2 ? [-24 - kick * 44, 62 - kick * 22] : stand(-1), fr: running ? swing(Math.PI) : stand(1), hl: hold ? toBall(p2, -48) : reach ? [-84, -128 + Math.sin(t / 60) * 12] : cheer ? upArm(-1) : t > 8480 && t < 8900 ? [-78, -140] : running ? [-46 + Math.cos(ph) * 14, -34] : [-46, -20], hr: hold ? toBall(p2, 48) : reach ? [84, -128 - Math.sin(t / 60) * 12] : cheer ? upArm(1) : t > 8480 && t < 8900 ? [78, -140] : running ? [46 + Math.cos(ph) * 14, -34] : t > 7000 && t < 8480 ? [46, -20] : [48, -16],
      head: clamp(-p2.rot * 0.4 + (bp[0] < x2 ? -0.05 : 0.05), -0.2, 0.2), tip: clamp(-v2 * 0.4, -0.9, 0.9) + crouch * -0.4 + Math.sin(t / 300) * 0.05 + hop * 0.5, look: t > 13100 ? [0.9, 0] : hold ? [0, t > 7900 ? -0.8 : 0.6] : gaze({ x: x2, y: p2.y }), open: falling ? 1.25 : hold && t < 7700 ? 0 : lid(t, 200), mouth: falling ? 'o' : hold ? 'smile' : t > 9400 ? 'grin' : 'smile' });
    // the elf on the swing
    const p1 = { x: x1, y: y1, rot: sway }, busy = (t > 2600 && t < 3600) || (t > 10200 && t < 10900), oops = t > 4300 && t < 6900, has = t < 3520 || (t > 9330 && t < 10860), sw = Math.sin(t / 240);
    elf(s, ELF1, { ...p1, sq: 1 + Math.sin(t / 500) * 0.012, fl: [-26 + sw * 6, 62 + (oops ? Math.sin(t / 50) * 8 : 0)], fr: [26 + sw * 6, 64 - (oops ? Math.sin(t / 50) * 8 : 0)], hl: has ? toBall(p1, 0, 28) : oops ? [-52, -118 + Math.sin(t / 45) * 16] : t > 8700 && t < 9330 ? [-66, -76] : cheer ? upArm(-1) : [-44, -96], hr: has && t > 9330 && t < 9900 ? toBall(p1, 40, 60) : oops ? [54, -118 - Math.sin(t / 45) * 16] : cheer ? upArm(1) : [44, -98],
      head: (busy ? -0.16 : oops ? -0.1 : 0) + Math.sin(t / 700) * 0.03, tip: Math.sin(t / 400) * 0.08 + key(t, [[4250, 0], [4400, -0.9], [4900, 0.2], [5300, 0]]), look: t > 13300 ? [0, -0.9] : t > 11200 ? [-0.3, 0.7] : gaze(p1), open: oops ? 1.35 : lid(t, 1900), mouth: oops ? 'o' : busy ? 'tongue' : t > 9400 ? 'grin' : 'smile' });
    // the bauble in front of both
    const near = hung ? Math.sin(t / 130) * 0.16 * (1 - seg(t, t > 10850 ? 10850 : 3500, t > 10850 ? 12400 : 4200)) : 0, sp = falling || (t > 8480 && t < 9400) ? (t / 260) : 0, hit = Math.max(0, 1 - Math.abs(t - 4990) / 90, 1 - Math.abs(t - 5890) / 90), i = Math.floor(t / 90) % 16;
    g.save(); g.translate(bp[0], bp[1]); g.rotate(near); g.translate(0, 62); g.rotate(sp); g.scale(1.22 + hit * 0.2, 1.22 - hit * 0.3); g.drawImage(st.ball[i].c, -46, -58, 92, 104); g.restore();
    if (lit) for (let n = 0; n < 5; n++) { const u = (t / 900 + n * 0.37) % 1; g.save(); g.translate(bp[0] + Math.cos(n * 2.4) * 70, bp[1] + 62 + Math.sin(n * 2.4) * 66); g.rotate(u); mid(g, st.glint, 0, 0, Math.sin(u * Math.PI) * 1.2, lit); g.restore(); }
    // stars round a bumped head
    if (t > 5000 && t < 5700) for (let n = 0; n < 4; n++) { const a = t / 130 + n * 1.57; mid(g, st.glint, x2 + Math.cos(a) * 76, ground - 330 + Math.sin(a) * 16, 0.9, 1 - seg(t, 5450, 5700)); }
  } };

/* ================================================================== *
 * The village in a bauble
 * ================================================================== */
const house = (id: string, c: string, d: string, roof: string, tall: number): Part => P(`home-${id}`, [-52, -132, 104, 136], `<rect x="-36" y="${-tall}" width="72" height="${tall}" rx="3" fill="${c}"/><rect x="12" y="${-tall}" width="24" height="${tall}" fill="${d}"/><rect x="16" y="${-tall - 38}" width="13" height="30" fill="#8a4a30"/><path d="M-46 ${-tall + 4} L0 ${-tall - 42} L46 ${-tall + 4}Z" fill="${roof}"/><path d="M-50 ${-tall + 4} L0 ${-tall - 48} L50 ${-tall + 4} Q40 ${-tall + 12} 34 ${-tall} Q24 ${-tall + 4} 20 ${-tall - 12} Q8 ${-tall - 12} 0 ${-tall - 26} Q-10 ${-tall - 10} -20 ${-tall - 12} Q-24 ${-tall + 6} -34 ${-tall} Q-40 ${-tall + 12} -50 ${-tall + 4}Z" fill="#fff"/><rect x="-10" y="-30" width="20" height="30" rx="9" fill="#6b3a1c"/><circle cx="0" cy="-36" r="6" fill="none" stroke="#2f9e62" stroke-width="4"/>`);
const HOMES = [house('a', '#e8574a', '#b83a30', '#7a2f28', 62), house('b', '#f2b544', '#c98a20', '#8a4a20', 76), house('c', '#5aa9e6', '#3a7db8', '#2b4a78', 58), house('d', '#7dc98a', '#4f9c60', '#2f5e40', 70), house('e', '#d99ad8', '#a968ac', '#6a3a78', 64)];
const PANES = P('panes', [-40, -76, 80, 80], '<g fill="#ffe27a" stroke="#fff6d0" stroke-width="2"><rect x="-29" y="-54" width="15" height="17" rx="2"/><rect x="14" y="-54" width="15" height="17" rx="2"/><rect x="-29" y="-28" width="13" height="14" rx="2"/><rect x="16" y="-28" width="13" height="14" rx="2"/></g>');
const FIR = P('fir', [-34, -92, 68, 96], '<rect x="-5" y="-12" width="10" height="14" fill="#7a4a22"/><path d="M0 -88 L18 -60 H10 L26 -34 H16 L32 -8 H-32 L-16 -34 H-26 L-10 -60 H-18Z" fill="#1f8a4c"/><path d="M0 -88 L18 -60 L6 -66 L0 -58 L-8 -66 L-18 -60Z M-26 -34 L-14 -52 L-4 -40 L6 -50 L14 -42 L26 -34 L12 -36 L2 -30 L-10 -38Z" fill="#fff"/>'), BIGTREE = P('bigtree', [-4, -20, 98, 150], tree), SLED = P('sled', [-6, -14, 212, 154], sleigh), HOP = P('hop', [-6, -20, 132, 124], roo('red', '#2f9e62'));
const VILLAGE = [...HOMES, PANES, FIR, BIGTREE, SLED, HOP, BOW, TAIL];
interface Globe { day: Still; night: Still; glass: Still; glint: Still; halo: Still; ground: Still; snow: { a: number; d: number; y: number; v: number; r: number }[]; done: Set<string> }
const globe: Act<Globe> = { id: 'sv-globe', modes: ['art'], kind: 'xmas', ms: 19000, weight: 1.2,
  start(s) {
    const q = s.k * Math.min(2, s.dpr), r = rng(5), R = 236, sky = (a: string, b: string, c: string, stars: boolean): Still => still(480, 480, q * 0.7, (g) => { g.beginPath(); g.arc(240, 240, R, 0, TAU); g.clip(); const o = g.createLinearGradient(0, 0, 0, 480); o.addColorStop(0, a); o.addColorStop(0.62, b); o.addColorStop(1, c); g.fillStyle = o; g.fillRect(0, 0, 480, 480); if (stars) { g.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { g.globalAlpha = 0.4 + r() * 0.6; g.beginPath(); g.arc(r() * 480, r() * 290, 0.9 + r() * 1.7, 0, TAU); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(338, 122, 32, 0, TAU); g.fill(); g.fillStyle = '#eadfb4'; g.beginPath(); g.arc(330, 114, 6, 0, TAU); g.arc(348, 132, 8, 0, TAU); g.fill(); } });
    ready(s, VILLAGE);
    return { done: new Set(), day: sky('#7cc8f4', '#d8f0ff', '#ffffff', false), night: sky('#0a1a4a', '#2c4fa0', '#8fb4e6', true), glint: glint(q * 1.6), halo: glow(q * 0.4, 330, [[0, 'rgba(255,240,190,.5)'], [0.7, 'rgba(255,226,150,.42)'], [1, 'rgba(255,220,140,0)']]),
      ground: still(480, 480, q, (g) => { g.beginPath(); g.arc(240, 240, R, 0, TAU); g.clip(); g.fillStyle = '#cfe0f2'; g.beginPath(); g.ellipse(240, 336, 240, 62, 0, 0, TAU); g.fill(); g.fillRect(0, 336, 480, 200); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(240, 346, 236, 58, 0, 0, TAU); g.fill(); g.fillStyle = '#eaf3fc'; g.fillRect(0, 380, 480, 100); }),
      glass: still(520, 600, q, (g) => { g.translate(260, 330); const o = g.createRadialGradient(-50, -60, 120, 0, 0, R + 4); o.addColorStop(0, 'rgba(255,255,255,0)'); o.addColorStop(0.8, 'rgba(210,235,255,.1)'); o.addColorStop(1, 'rgba(190,225,255,.62)'); g.fillStyle = o; g.beginPath(); g.arc(0, 0, R + 2, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke(); g.strokeStyle = 'rgba(60,100,150,.5)'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, R + 6, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,255,255,.62)'; g.beginPath(); g.moveTo(-186, -76); g.quadraticCurveTo(-150, -170, -60, -198); g.quadraticCurveTo(-128, -146, -158, -66); g.fill(); g.beginPath(); g.ellipse(-178, -30, 11, 19, 0.2, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, R - 24, 0.35, 1.05); g.stroke();
        g.fillStyle = '#d9a520'; g.beginPath(); g.moveTo(-62, -226); g.lineTo(-54, -276); g.lineTo(54, -276); g.lineTo(62, -226); g.quadraticCurveTo(0, -250, -62, -226); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(-62, -226); g.lineTo(-54, -276); g.lineTo(18, -276); g.lineTo(20, -238); g.quadraticCurveTo(-24, -242, -62, -226); g.fill(); g.strokeStyle = '#a87708'; g.lineWidth = 4; g.beginPath(); for (let i = -40; i <= 40; i += 20) { g.moveTo(i, -274); g.lineTo(i * 1.1, -240); } g.stroke(); g.strokeStyle = '#ffd23f'; g.lineWidth = 9; g.beginPath(); g.arc(0, -290, 17, 0, TAU); g.stroke(); }),
      snow: Array.from({ length: 74 }, () => ({ a: r() * TAU, d: Math.sqrt(r()) * 205, y: r(), v: 0.6 + r() * 0.8, r: 2 + r() * 3.4 })) };
  },
  draw(s, age, st) {
    if (!ready(s, VILLAGE)) return; const { g } = s, W = s.w / s.k, H = s.h / s.k, t = age / 1000, R = 236; g.scale(s.k, s.k);
    const cyAt = (q: number): number => key(q, [[0, -400], [1500, H * 0.52 + 46], [2000, H * 0.52 - 20], [2450, H * 0.52 + 8], [2800, H * 0.52], [16500, H * 0.52], [16850, H * 0.52 + 40], [18800, -400]]), cy = cyAt(age), X = s.phone ? W / 2 : W * 0.755;
    const swing = Math.sin(t * 1.5) * 0.045 * (0.4 + Math.exp(-t / 5) * 1.4) + (age > 7200 ? Math.sin((age - 7200) / 170) * 0.09 * Math.exp(-(age - 7200) / 1100) : 0), dark = seg(age, 5200, 7600), spin = t * 0.34 + key(age, [[7200, 0], [8600, 3.4], [10200, 4.6]]), gust = seg(age, 7200, 7500) * (1 - seg(age, 9500, 12000));
    cry(s, st.done, age > 1600, 'j', () => s.sound('jingle')); cry(s, st.done, age > 7200, 'f', () => s.sound('found'));
    // the ribbon to the garland, and the whole thing swings on it
    g.translate(X, -40); g.rotate(swing); const y = cy + 40; g.fillStyle = '#a3142a'; g.fillRect(-13, -300, 26, y - 8); g.fillStyle = '#e02b41'; g.fillRect(-13, -300, 17, y - 8); g.fillStyle = '#ff7d8a'; g.fillRect(-11, -300, 3, y - 8);
    g.translate(0, y); g.scale(1.16, 1.16); mid(g, st.halo, 0, 0, 1.03, 0.5 + dark * 0.5); g.globalAlpha = 1;
    g.save(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip(); mid(g, st.day, 0, 0, 1, 1); mid(g, st.night, 0, 0, 1, dark); g.globalAlpha = 1;
    // the sleigh goes round behind the houses, then in front
    const fly = (age - 8800) / 1050, fz = Math.sin(fly), fx = -Math.cos(fly) * 178, sleighOn = age > 8800 && age < 8800 + 1050 * TAU * 1.0, ride = (): void => { const k = 0.5 + fz * 0.15; g.save(); g.translate(fx, -96 + fz * 34 + Math.sin(t * 3) * 5); g.scale(fz < 0 ? -k : k, k); put(s, HOP, 96, -58 + Math.sin(t * 9) * 8, Math.sin(t * 9) * 0.12); g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.beginPath(); g.moveTo(74, -12); g.quadraticCurveTo(110, 12, 140, -10); g.stroke(); put(s, SLED, -100, -70); g.restore(); };
    if (sleighOn && fz < 0) ride(); g.drawImage(st.ground.c, -240, -240, 480, 480);
    const things = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU + spin; return { i, x: Math.cos(a) * 172, z: Math.sin(a) }; }); things.push({ i: 99, x: 0, z: 0.02 }); things.sort((a, b) => a.z - b.z);
    for (const o of things) { const k = 0.84 + o.z * 0.26, gy = 106 + o.z * 46; if (o.i === 99) { put(s, BIGTREE, -45 * 1.5, gy - 126 * 1.5, 0, 1.5); for (let i = 0; i < 9; i++) mid(g, st.glint, [-10, 14, -22, 8, 30, -30, 0, 22, 44][i], gy - [140, 134, 104, 98, 92, 54, 58, 48, 40][i], 0.5 + 0.35 * Math.sin(t * 5 + i * 2), 0.35 + dark * 0.65); mid(g, st.glint, 0, gy - 186, 1.1 + Math.sin(t * 4) * 0.25, 1); g.globalAlpha = 1; continue; }
      if (o.i % 2) put(s, FIR, o.x, gy, 0, k * (o.i % 4 === 1 ? 0.95 : 0.75)); else { put(s, HOMES[(o.i / 2) % 5], o.x, gy, 0, k * 0.88); g.globalAlpha = 0.25 + dark * 0.75; put(s, PANES, o.x, gy, 0, k * 0.88); g.globalAlpha = 1; } }
    if (sleighOn && fz >= 0) ride();
    g.fillStyle = '#fff'; g.strokeStyle = 'rgba(80,120,170,.35)'; g.lineWidth = 1; for (const f of st.snow) { const v = (f.y + t * 0.09 * f.v) % 1, a = f.a + t * 0.25 + gust * t * 2.6, fy = -220 + v * 380 + Math.sin(f.a * 7 + t * 3) * 90 * gust; g.beginPath(); g.arc(Math.cos(a) * f.d, fy, f.r, 0, TAU); g.fill(); g.stroke(); }
    g.restore(); g.globalAlpha = 1; g.drawImage(st.glass.c, -260, -330, 520, 600); put(s, TAIL, -8, -306, 0.4 + swing * 2, 0.8); put(s, TAIL, 8, -306, -0.4 + swing * 2, -0.8, 0.8); put(s, BOW, 0, -310, 0, 0.92);
    const gl = (t % 3.4) / 0.9; if (gl < 1) { g.save(); g.translate(-128, -150); g.rotate(gl); mid(g, st.glint, 0, 0, Math.sin(gl * Math.PI) * 2.2, 1); g.restore(); }
  } };

/* ================================================================== *
 * Northern lights, and a tree made of stars
 * ================================================================== */
interface Speck { a: number; u: number; r: number; c: number; sx: number; sy: number; lag: number; sz: number; vx: number; vy: number; tw: number; spi: boolean }
interface Aurora { veil: Still[]; dots: Still[]; glint: Still; flake: Still; halo: Still; specks: Speck[]; done: Set<string> }
const aurora: Act<Aurora> = { id: 'sv-aurora', modes: ['art'], kind: 'xmas', ms: 20000, weight: 1.1,
  start(s) {
    const q = s.k * Math.min(2, s.dpr), r = rng(77), W = s.w / s.k, H = s.h / s.k;
    const specks = Array.from({ length: 450 }, (_, i): Speck => { const da = r() * TAU, dr = 0.15 + 0.95 * Math.sqrt(r()); const spi = i < 250, u = spi ? (i / 250) ** 0.8 : Math.sqrt(r()), side = i % 5, from = r() * 0.5; return { spi, a: spi ? u * TAU * 5.5 : r() * TAU, u, r: spi ? 1 : 0.5 + 0.5 * r(), c: spi ? (i % 8 === 0 ? 1 + (Math.floor(i / 8) % 5) : 0) : 6, sx: side % 2 ? W + 80 + from * 300 : -80 - from * 300, sy: H * (0.05 + (side / 5) * 0.5) + from * 60, lag: (side / 5) * 1500 + from * 900 + u * 500, sz: spi ? 0.56 + r() * 0.22 : 0.4 + r() * 0.5, vx: Math.cos(da) * dr, vy: 0.5 + Math.sin(da) * dr * 0.5, tw: r() * 6 }; });
    return { done: new Set(), specks, glint: glint(q * 1.8), halo: glow(q * 0.25, 460, [[0, 'rgba(120,255,190,.42)'], [0.5, 'rgba(90,220,190,.16)'], [1, 'rgba(80,200,220,0)']]),
      veil: ['84,255,170', '80,210,255', '205,120,255'].map((c) => still(80, 420, q * 0.5, (g) => { const o = g.createLinearGradient(0, 0, 0, 420); o.addColorStop(0, `rgba(${c},0)`); o.addColorStop(0.55, `rgba(${c},.3)`); o.addColorStop(0.9, `rgba(${c},.95)`); o.addColorStop(1, `rgba(${c},0)`); g.fillStyle = o; g.fillRect(0, 0, 80, 420); const e = g.createLinearGradient(0, 0, 80, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.5, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = e; g.fillRect(0, 0, 80, 420); })),
      dots: ['#fff0a8', '#ff5d6e', '#5cc8ff', '#ff9ed2', '#ffb347', '#ffffff', '#4be08c'].map((c) => still(44, 44, q, (g) => { const o = g.createRadialGradient(22, 22, 0, 22, 22, 22); o.addColorStop(0, '#fff'); o.addColorStop(0.2, c); o.addColorStop(0.42, `${c}77`); o.addColorStop(1, `${c}00`); g.fillStyle = o; g.fillRect(0, 0, 44, 44); })),
      flake: still(36, 36, q, (g) => { g.translate(18, 18); g.lineCap = 'round'; for (const [w, c] of [[5, 'rgba(70,120,180,.4)'], [2.6, '#fff']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, x = Math.cos(a), y = Math.sin(a); g.moveTo(0, 0); g.lineTo(x * 14, y * 14); g.moveTo(x * 8, y * 8); g.lineTo(x * 12 - y * 5, y * 12 + x * 5); g.moveTo(x * 8, y * 8); g.lineTo(x * 12 + y * 5, y * 12 - x * 5); } g.stroke(); } }) };
  },
  draw(s, age, st) {
    const { g } = s, W = s.w / s.k, H = s.h / s.k, t = age / 1000; g.scale(s.k, s.k); const on = smooth(seg(age, 0, 1800)) * (1 - smooth(seg(age, 16400, 19300))); dusk(s, W, H, on * 0.66);
    // three curtains of light, folding slowly
    const n = Math.ceil(W / 40) + 2; g.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++) for (let i = 0; i < n; i++) { const u = i / n, f = Math.sin(u * 5 + t * 0.5 + b * 2.1) + 0.5 * Math.sin(u * 11 - t * 0.7 + b), h = 250 + 90 * Math.sin(u * 17 + t * 1.3 + b * 4) + 50 * f, y = 250 + b * 60 + f * 62, a = on * (0.3 + 0.26 * Math.sin(u * 23 + t * 1.9 + b * 3)) * Math.sin(Math.PI * clamp(u * 1.02)) ** 0.5 * (b === 2 ? 0.8 : 1); if (a > 0.02) { g.globalAlpha = Math.min(1, a * 1.9); g.drawImage(st.veil[(b + (u + t * 0.03 > 0.62 ? 1 : 0)) % 3].c, i * 40 - 80, y - h, 80, h); } }
    const cx = W / 2, top = H * 0.17, th = H * 0.69, wide = Math.min(H * 0.36, W * 0.42), sum = smooth(seg(age, 13500, 14150)), gone = seg(age, 14150, 14250), pop = (age - 14200) / 1000, turn = t * 0.75 + sum * 5;
    cry(s, st.done, age > 3200, 's', () => s.sound('jingle')); cry(s, st.done, age > 14200, 'p', () => s.sound('found'));
    mid(g, st.halo, cx, H * 0.52, 1.15 - sum * 0.6, seg(age, 6500, 9000) * (1 - gone)); g.globalCompositeOperation = 'source-over';
    for (const p of st.specks) {
      const e = seg(age, 2600 + p.lag, 5900 + p.lag), a = p.a + turn, tx = cx + Math.cos(a) * wide * p.u * p.r * (1 - sum * 0.94), ty = top + th * p.u * (1 - sum * 0.3) + Math.sin(a) * 26 * p.u, z = Math.sin(a);
      if (pop <= 0) { if (e <= 0) continue; const m = smooth(e), sw = (1 - m) * 430 * Math.sin(e * Math.PI), q = e * 8 + p.a * 0.12, x = p.sx + (tx - p.sx) * m + Math.cos(q) * sw, y = p.sy + (ty - p.sy) * m + Math.sin(q) * sw * 0.55, tw = 0.62 + 0.38 * Math.sin(t * 4 + p.tw); mid(g, st.dots[p.c], x, y, p.sz * (p.c > 0 && p.c < 6 ? 2.1 : 1.3) * (0.82 + z * 0.24) * (e < 1 ? 1.25 : 1), (e < 1 ? 1 : tw) * (z < 0 ? 0.55 : 1)); }
      else { const d = 1 - Math.exp(-pop * 2.6), x = tx + p.vx * d * W * 0.36 + Math.sin(pop * 1.7 + p.tw) * 22 * d, y = ty - (0.5 - p.vy) * d * H * 1.0 + pop * pop * 17 + pop * 24, al = 1 - seg(pop, 2.4 + p.vy * 1.6, 4.4 + p.vy * 1.2); if (al > 0) mid(g, pop < 0.3 ? st.dots[p.c] : st.flake, x, y, pop < 0.3 ? 1 : 0.25 + p.sz * 1.35, al); }
    }
    // the star on top, last to arrive
    const star = seg(age, 8300, 8900); if (star > 0 && gone < 1) { const k = outBack(star) * (1 - sum * 0.5 + Math.sin(t * 5) * 0.05); g.globalAlpha = 1; g.save(); g.translate(cx, top - 26 + sum * th * 0.15); mid(g, st.dots[0], 0, 0, 5.5 * k, 0.9); g.globalAlpha = 1; g.rotate(Math.sin(t * 1.6) * 0.16); g.scale(k, k); starPath(g, 0, 0, 50, 22); g.fillStyle = '#ffd23f'; g.fill(); g.strokeStyle = '#fff8d8'; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke(); g.rotate(t); mid(g, st.glint, 0, 0, 2.2 + Math.sin(t * 6) * 0.4, 0.8); g.restore(); }
    if (pop > 0 && pop < 0.7) { mid(g, st.dots[5], cx, H * 0.48, 7 + pop * 46, (1 - pop / 0.7) * 0.9); }
  } };

/* ================================================================== *
 * Frost on the glass, and a face drawn in it
 * ================================================================== */
const QUOKKA = P('quokka', [0, -16, 140, 140], quokka);
interface Frost { glass: Still; lines: Rime[]; n: number; fog: Still; pen: number; drops: { x: number; y: number; r: number; at: number; v: number }[]; glint: Still; beat: number; done: Set<string> }
/** the face, as the paw draws it: an eye, an eye, a smile (each stroke starts where the pen is put down) */
const FACE: { p: Pt; down: boolean }[] = [...Array.from({ length: 9 }, (_, i) => ({ p: [-74 + Math.sin((i / 8) * TAU) * 9, -58 - Math.cos((i / 8) * TAU) * 17] as Pt, down: i > 0 })), ...Array.from({ length: 9 }, (_, i) => ({ p: [74 + Math.sin((i / 8) * TAU) * 9, -58 - Math.cos((i / 8) * TAU) * 17] as Pt, down: i > 0 })), ...Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (0.93 - (i / 24) * 0.86); return { p: [Math.cos(a) * 118, 8 + Math.sin(a) * 96] as Pt, down: i > 0 }; })];
const faceAt = (u: number): Pt => { const f = clamp(u) * (FACE.length - 1), i = Math.min(FACE.length - 2, Math.floor(f)), a = FACE[i].p, b = FACE[i + 1].p, k = f - i; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
const frost: Act<Frost> = { id: 'sv-frost', modes: ['art'], kind: 'xmas', ms: 17000,
  start(s) {
    const W = s.w / s.k, H = s.h / s.k, r = rng(12), lines: Rime[] = [], cap = s.phone ? 0 : 700;
    for (let x = cap + 40; x < W - 60; x += 125 + r() * 60) fern(lines, r, x, H, -UP + (r() - 0.5) * 0.9, 180 + r() * 240, r() * 0.25, 0.8 + r() * 0.2);
    for (let y = 130; y < H - 60; y += 130 + r() * 60) { fern(lines, r, W, y, Math.PI + (r() - 0.4) * 0.9, 190 + r() * 220, r() * 0.3, 0.8 + r() * 0.2); if (y < H - 430) fern(lines, r, 0, y, (r() - 0.6) * 0.7, 200 + r() * 150, r() * 0.3, 0.8 + r() * 0.2); }
    for (let x = 120; x < W; x += 250 + r() * 80) fern(lines, r, x, 0, UP + (r() - 0.5) * 0.7, 170 + r() * 120, 0.1 + r() * 0.3, 0.8 + r() * 0.2);
    lines.sort((a, b) => a.t - b.t); ready(s, [QUOKKA]);
    return { done: new Set(), lines, n: 0, pen: 0, beat: 0, glint: glint(s.k * Math.min(2, s.dpr) * 1.4), glass: still(W, H, s.k * 0.8, (g) => { g.lineCap = 'round'; }), drops: Array.from({ length: 90 }, () => { const e = r(); return { x: e < 0.36 ? cap + r() * (W - cap) : e < 0.7 ? W - r() * 330 : r() * 330, y: e < 0.36 ? H - r() * 380 : r() * H * 0.9, r: 60 + r() * 80, at: r(), v: 0.6 + r() }; }),
      fog: still(480, 460, s.k * Math.min(2, s.dpr), (g) => { const o = g.createRadialGradient(240, 230, 60, 240, 230, 228); o.addColorStop(0, 'rgba(232,244,253,.95)'); o.addColorStop(0.72, 'rgba(226,240,252,.86)'); o.addColorStop(1, 'rgba(222,238,252,0)'); g.fillStyle = o; g.fillRect(0, 0, 480, 460); }) };
  },
  draw(s, age, st) {
    const { g } = s, W = s.w / s.k, H = s.h / s.k, t = age; g.scale(s.k, s.k); const fg = st.glass.c.getContext('2d'), pg = st.fog.c.getContext('2d'); if (!fg || !pg) return;
    const grown = seg(t, 100, 6200); 
    // the new lines of this moment, every fourth frame (each change costs a copy of the glass), a stroke for each of three widths
    st.beat = (st.beat + 1) % 4; if (!st.beat && st.n < st.lines.length && st.lines[st.n].t <= grown * 1.02) { const from = st.n; while (st.n < st.lines.length && st.lines[st.n].t <= grown * 1.02) st.n++; for (const [ink, more] of [['rgba(48,92,140,.24)', 2.2], ['rgba(240,250,255,.88)', 0]] as const) for (const [lo, hi, w] of [[0, 1.05, 0.95], [1.05, 1.9, 1.5], [1.9, 9, 3]] as const) { fg.strokeStyle = ink; fg.lineWidth = w + more; fg.beginPath(); for (let i = from; i < st.n; i++) { const l = st.lines[i]; if (l.w >= lo && l.w < hi) { fg.moveTo(l.x0, l.y0); fg.lineTo(l.x1, l.y1); } } fg.stroke(); } }
    // the thaw: holes that open, a few more each frame
    const thaw = seg(t, 12600, 16100); if (thaw > 0 && thaw < 1 && st.beat % 2) { fg.globalCompositeOperation = 'destination-out'; fg.fillStyle = `rgba(0,0,0,${0.12 + thaw * 0.2})`; for (const d of st.drops) { const u = seg(thaw, d.at * 0.55, d.at * 0.55 + 0.42); if (u > 0 && u < 1) { fg.beginPath(); fg.arc(d.x, d.y + u * 70, d.r * (0.4 + u), 0, TAU); fg.fill(); } } fg.globalCompositeOperation = 'source-over'; }
    const X = s.phone ? W / 2 : W * 0.735, Y = H - 520, hah = seg(t, 5000, 6200), away = seg(t, 13300, 15800);
    // the quokka that does the drawing
    const q = key(t, [[3300, 330], [3900, -16], [4100, 0], [4500, 0], [4850, -26], [5000, 18], [5900, 10], [6300, 0], [9700, 0], [9850, 22], [10050, -44], [10300, 0], [10450, 14], [10650, -30], [10900, 0], [12300, 0], [12600, -24], [13200, 340]]), puff = seg(t, 4500, 4850) - seg(t, 5000, 5300);
    const pen = seg(t, 6700, 9400), [fx, fy] = faceAt(pen), up = seg(t, 6250, 6700) * (1 - seg(t, 9450, 9750)), hx = X + 150 + (X + fx - X - 150) * smooth(up), hy = H - 60 + q + (Y + fy - H + 60 - q) * smooth(up);
    g.globalAlpha = 1 - smooth(seg(t, 15300, 16800)); g.drawImage(st.glass.c, 0, 0, W, H);
    // breath on the glass, then the clear lines a paw leaves in it
    const px = st.fog.c.width / 480; for (const m = Math.floor(pen * (FACE.length - 1)); st.pen < m; st.pen++) { const a = FACE[st.pen], b = FACE[st.pen + 1]; if (!b.down) continue; pg.save(); pg.setTransform(px, 0, 0, px, 0, 0); pg.lineCap = 'round'; pg.beginPath(); pg.moveTo(240 + a.p[0], 230 + a.p[1]); pg.lineTo(240 + b.p[0], 230 + b.p[1]); pg.globalCompositeOperation = 'destination-out'; pg.lineWidth = 30; pg.strokeStyle = '#000'; pg.stroke(); pg.globalCompositeOperation = 'source-over'; pg.lineWidth = 28; pg.strokeStyle = 'rgba(22,58,104,.78)'; pg.stroke(); pg.restore(); }
    if (hah > 0) { const k = 0.35 + 0.65 * smooth(hah), wob = t > 10300 && t < 12600 ? Math.sin((t - 10300) / 190) * 0.05 : 0; g.save(); g.translate(X, Y + away * 70); g.rotate(wob); mid(g, st.fog, 0, 0, k, Math.min(1, hah * 1.6) * (1 - smooth(away))); g.restore(); }
    // the drips run down from the face as it goes
    if (away > 0) { g.fillStyle = 'rgba(214,236,252,.85)'; g.strokeStyle = 'rgba(40,84,130,.45)'; g.lineWidth = 2; for (let i = 0; i < 11; i++) { const u = seg(away, i * 0.04, 0.55 + (i % 4) * 0.12), x = X - 150 + i * 30, y = Y + 60 + ((i * 37) % 60) + u * u * 420, r = 8 + (i % 3) * 3; if (u <= 0 || u >= 1) continue; g.globalAlpha = 1 - u; g.beginPath(); g.moveTo(x, y - r * 2.6); g.quadraticCurveTo(x + r, y - r * 0.4, x + r, y); g.arc(x, y, r, 0, Math.PI); g.quadraticCurveTo(x - r, y - r * 0.4, x, y - r * 2.6); g.fill(); g.stroke(); } }
    // glints along the ferns
    for (let i = 0; i < 12; i++) { const l = st.lines[(i * 911 + Math.floor(t / 1100 + i * 0.3) * 377) % Math.max(1, st.n)]; if (!l || thaw > 0.2) break; mid(g, st.glint, l.x1, l.y1, Math.sin(((t / 1100 + i * 0.3) % 1) * Math.PI) * 0.85, 1); }
    // a candy cane for a pencil: the paw holds it halfway
    if (up > 0) { g.globalAlpha = 1; const x0 = X + 76, y0 = H - 40 + q, mx = x0 + (hx - x0) * 0.42 + 34, my = y0 + (hy - y0) * 0.44, a = Math.atan2(hy - my, hx - mx), l = Math.hypot(hx - mx, hy - my); g.lineCap = 'round';
      g.strokeStyle = '#7d4f2b'; g.lineWidth = 54; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + 74, y0 - 40, mx, my); g.stroke(); g.strokeStyle = '#a8713f'; g.lineWidth = 46; g.stroke();
      g.save(); g.translate(mx, my); g.rotate(a); const cane = (): void => { g.beginPath(); g.moveTo(l, 0); g.lineTo(-58, 0); g.arc(-58, 24, 24, -UP, -UP - 2.9, true); g.stroke(); }; g.strokeStyle = 'rgba(40,20,40,.35)'; g.lineWidth = 24; cane(); g.strokeStyle = '#fff'; g.lineWidth = 20; cane(); g.strokeStyle = '#e02b41'; g.lineCap = 'butt'; g.setLineDash([14, 14]); cane(); g.setLineDash([]); g.restore();
      g.fillStyle = '#8a5a36'; g.beginPath(); g.ellipse(mx, my, 32, 28, a, 0, TAU); g.fill(); g.strokeStyle = '#6b4226'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); for (const d of [-10, 2, 14]) { g.moveTo(mx + d - 4, my - 16); g.lineTo(mx + d - 6, my + 2); } g.stroke(); }
    if (ready(s, [QUOKKA])) { g.save(); g.globalAlpha = 1; g.translate(X, H + 26 + q); g.rotate(Math.sin(t / 420) * 0.03 + (up > 0.5 ? fx * 0.0007 : 0)); g.scale((1 + puff * 0.13) * 2.3, (1 - puff * 0.05) * 2.3); put(s, QUOKKA, -70, -122); if (lid(t, 900) < 0.6) { g.fillStyle = '#a8713f'; for (const e of [-19, 19]) { g.beginPath(); g.arc(e, -46, 9, 0, TAU); g.fill(); } g.strokeStyle = '#20130b'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.arc(-19, -48, 7, 0.4, 2.7); g.moveTo(26, -45); g.arc(19, -48, 7, 0.4, 2.7); g.stroke(); } g.restore(); }
    cry(s, st.done, t > 9750, 'ta', () => s.sound('found'));
  } };

/* ================================================================== *
 * New Year: the clock tower at midnight
 * ================================================================== */
const TOWER = P('tower', [-190, -800, 380, 810], `<path d="M-112 0 V-470 H112 V0Z" fill="#4a2f9c"/><path d="M50 0 V-470 H112 V0Z" fill="#35207a"/><path d="M-150 -470 H150 V-500 H-150Z M-134 -40 H134 V0 H-134Z M-124 -262 H124 V-242 H-124Z" fill="#ffd23f"/><path d="M-138 -700 H138 V-500 H-138Z" fill="#5b3ab8"/><path d="M80 -700 H138 V-500 H80Z" fill="#42288e"/><path d="M-160 -700 H160 L0 -796Z" fill="#c2256e"/><path d="M0 -796 L160 -700 H70Z" fill="#8d1748"/><rect x="-160" y="-712" width="320" height="18" rx="6" fill="#ffd23f"/><circle cx="0" cy="-600" r="90" fill="#ffd23f"/><circle cx="0" cy="-600" r="78" fill="#fffbe8"/>${Array.from({ length: 12 }, (_, i) => `<rect x="-${i % 3 ? 3 : 5}" y="-672" width="${i % 3 ? 6 : 10}" height="${i % 3 ? 12 : 18}" rx="3" fill="#35207a" transform="rotate(${i * 30} 0 -600)"/>`).join('')}<path d="M-56 -270 V-390 A56 56 0 0 1 56 -390 V-270Z" fill="#1a1046"/><path d="M-56 -270 V-390 A56 56 0 0 1 56 -390 V-270" fill="none" stroke="#ffd23f" stroke-width="8"/><g fill="#ffe27a"><path d="M-74 -70 V-190 a20 20 0 0 1 40 0 V-70Z M-20 -70 V-190 a20 20 0 0 1 40 0 V-70Z M34 -70 V-190 a20 20 0 0 1 40 0 V-70Z"/></g>`);
const BELL = P('bell', [-46, -8, 92, 104], '<circle cx="0" cy="74" r="12" fill="#a87708"/><path d="M0 0 C-26 4 -28 36 -34 58 L-42 72 H42 L34 58 C28 36 26 4 0 0Z" fill="#ffd23f"/><path d="M8 1 C26 8 28 36 34 58 L42 72 H18 C20 40 18 14 8 1Z" fill="#d9a520"/>'), PARTYROO = P('partyroo', [-6, -20, 132, 124], roo('party', '#ff5d8f'));
interface Bang { x: number; y: number; at: number; c: number; n: number; r: number; ring: boolean }
interface Midnight { dots: Still[]; shells: Bang[]; glint: Still; done: Set<string> }
const SPARK = ['#ffd23f', '#ff5d8f', '#5cc8ff', '#a78bfa', '#7dffa8', '#ffffff'] as const;
const midnight: Act<Midnight> = { id: 'sv-midnight', modes: ['art'], kind: 'ny', ms: 19000, weight: 1.4,
  start(s) { const q = s.k * Math.min(2, s.dpr), r = rng(2027), W = s.w / s.k, H = s.h / s.k; ready(s, [TOWER, BELL, PARTYROO]);
    return { done: new Set(), glint: glint(q * 1.6), shells: Array.from({ length: 22 }, (_, i): Bang => ({ x: W * (0.1 + 0.8 * ((i * 0.382 + 0.12) % 1)), y: H * (0.14 + r() * 0.34), at: 6300 + i * 430 + r() * 160, c: i % 5, n: 54, r: 210 + r() * 140, ring: i % 3 === 1 })), dots: SPARK.map((c) => still(40, 40, q, (g) => { const o = g.createRadialGradient(20, 20, 0, 20, 20, 20); o.addColorStop(0, '#fff'); o.addColorStop(0.25, c); o.addColorStop(0.45, `${c}88`); o.addColorStop(1, `${c}00`); g.fillStyle = o; g.fillRect(0, 0, 40, 40); })) }; },
  draw(s, age, st) {
    if (!ready(s, [TOWER, BELL, PARTYROO])) return; const { g } = s, W = s.w / s.k, H = s.h / s.k, t = age; g.scale(s.k, s.k); dusk(s, W, H, 0.62 * smooth(seg(t, 0, 1500)) * (1 - smooth(seg(t, 16600, 18900))));
    for (const b of st.shells) { const e = (t - b.at) / 1000; if (e > -0.8 && e < 0) { const u = (e + 0.8) / 0.8; for (let j = 0; j < 6; j++) mid(g, st.dots[b.c], b.x, H - (H - b.y) * Math.sin(u * UP) + j * 15, 0.9 - j * 0.12, 1 - j * 0.16); } else if (e >= 0 && e < 2.1) {
      const al = 1 - seg(e, 0.9, 2.1), at = (i: number, z: number): Pt => { const d = 1 - Math.exp(-Math.max(0, z) * 3.4), a = b.ring ? (i / b.n) * TAU * 2 : i * 2.39996, q = b.ring ? (i < b.n / 2 ? 1 : 0.55) : Math.sqrt((i + 0.5) / b.n); return [b.x + Math.cos(a) * b.r * d * q, b.y + Math.sin(a) * b.r * d * q + z * z * 40]; };
      if (e < 0.16) mid(g, st.dots[5], b.x, b.y, 7 * (1 - e * 5), 0.9);
      // each spark with its tail: a stroke for a whole shell, then the bright heads
      g.globalAlpha = al * 0.75; g.strokeStyle = SPARK[b.c]; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < b.n; i++) { const p = at(i, e - 0.05 - e * 0.16), q = at(i, e); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } g.stroke();
      for (let i = 0; i < b.n; i++) { const [x, y] = at(i, e); mid(g, st.dots[i % 4 ? b.c : 5], x, y, (1 - e * 0.22) * (0.85 + 0.3 * Math.sin(i * 3 + t / 60)), al); }
    } }
    g.globalAlpha = 1; const rise = key(t, [[600, 830], [2300, -26], [2700, 10], [3000, 0], [16500, 0], [16900, -30], [18700, 850]]), strike = t > 6000 && t < 15600 ? Math.exp(-((t - 6000) % 800) / 130) : 0, X = s.phone ? W / 2 : W * 0.79, k = Math.min(1, (H * 0.86) / 800);
    cry(s, st.done, t > 6000, 'm', () => s.sound('found')); cry(s, st.done, t > 9000, 'n', () => s.sound('pop')); g.save(); g.translate(X, H + rise); g.scale(k * (1 + strike * 0.035), k * (1 - strike * 0.03)); put(s, TOWER);
    // the hands hurry to midnight, tremble, and strike
    const m = key(t, [[2400, -5.6], [5600, -0.12]]) + (t > 5600 && t < 6000 ? Math.sin(t / 25) * 0.03 : 0), hand = t > 6000 ? outBack(seg(t, 6000, 6250)) * 0.12 - 0.12 : m; g.lineCap = 'round'; g.strokeStyle = '#35207a'; g.lineWidth = 11; g.save(); g.translate(0, -600); g.save(); g.rotate(hand / 12); g.beginPath(); g.moveTo(0, 10); g.lineTo(0, -38); g.stroke(); g.restore(); g.rotate(hand); g.strokeStyle = '#c2256e'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, -60); g.stroke(); g.restore(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, -600, 9, 0, TAU); g.fill();
    const rung = t > 6000 && t < 15600 ? Math.sin(((t - 6000) / 800) * Math.PI) * 0.5 : Math.sin(t / 700) * 0.03; put(s, BELL, 0, -424, rung, 0.98);
    for (let i = 0; i < 7; i++) mid(g, st.glint, -150 + i * 50, -486, 0.55 + 0.35 * Math.sin(t / 200 + i * 2), 0.9); g.globalAlpha = 1; g.restore();
    // two kangaroos in party hats leap past the foot of it
    for (const i of [0, 1]) { const x = -200 + (W + 500) * seg(t, 6400 + i * 900, 14600 + i * 900), h = ((t + i * 260) % 760) / 760, y = Math.sin(h * Math.PI); if (x < -190 || x > W + 60) continue; g.save(); g.translate(x, H - 120 - y * 120); g.rotate((h - 0.5) * 0.5); const q = y < 0.18 ? 0.88 : 1.04; g.scale(1.9 * (2 - q), 1.9 * q); put(s, PARTYROO, -60, -50); g.restore(); }
  } };

/* ================================================================== *
 * The night before: very dim, very slow
 * ================================================================== */
interface Night { star: Still; stars: { x: number; y: number; r: number; ph: number; sp: number }[] }
const NSLED = P('n-sled', [-6, -40, 470, 184], `${sleigh}<path d="M172 62 Q240 80 300 40 M290 50 Q340 60 400 22" stroke="#ffd23f" stroke-width="4" fill="none"/><g transform="translate(212 6)">${roo('antlers', '#2f9e62')}</g><g transform="translate(330 -14)">${roo('red')}</g>`);
const night: Act<Night> = { id: 'sv-night', modes: ['night'], kind: 'xmas', ms: 60000,
  start(s) { const r = rng(1224), q = s.k * Math.min(2, s.dpr), W = s.w / s.k, H = s.h / s.k; ready(s, [NSLED]); return { star: still(28, 28, q, (g) => { const o = g.createRadialGradient(14, 14, 0, 14, 14, 14); o.addColorStop(0, 'rgba(255,226,170,1)'); o.addColorStop(0.18, 'rgba(255,206,130,.75)'); o.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = o; g.fillRect(0, 0, 28, 28); }), stars: Array.from({ length: 44 }, () => ({ x: r() * W, y: r() ** 1.4 * H * 0.6, r: 0.3 + r() * 0.4, ph: r() * 6, sp: 0.25 + r() * 0.4 })) }; },
  draw(s, age, st) {
    const { g } = s, W = s.w / s.k, H = s.h / s.k, t = age / 1000, on = smooth(seg(age, 0, 5000)) * (1 - smooth(seg(age, 54000, 59500))); g.scale(s.k, s.k);
    for (const p of st.stars) mid(g, st.star, p.x, p.y, p.r, on * (0.17 + 0.13 * Math.sin(t * p.sp + p.ph)));
    // the sleigh, far away, taking most of a minute to go by
    const path = (u: number): Pt => [-140 + (W + 280) * u, H * 0.3 - Math.sin(u * Math.PI) * H * 0.14 + Math.sin(u * 9) * 8], u = seg(age, 9000, 51000), [x, y] = path(u), [x2, y2] = path(u + 0.004);
    if (u > 0 && u < 1) { for (let i = 1; i < 34; i++) { const v = u - i * 0.0052; if (v <= 0) break; const [a, b] = path(v); mid(g, st.star, a + Math.sin(i * 3.1) * 3, b + 6 + i * 0.35 + Math.cos(i * 5) * 4, 0.42 - i * 0.008, on * 0.26 * (1 - i / 34) * (0.8 + 0.2 * Math.sin(t * 1.4 + i))); } g.globalAlpha = on * 0.34; g.save(); g.translate(x, y); g.rotate(Math.atan2(y2 - y, x2 - x)); put(s, NSLED, -52, -16, 0, 0.23); g.restore(); }
    // now and then, a soft glint
    for (let i = 0; i < 3; i++) { const v = (t - 7 - i * 17) / 3.5; if (v > 0 && v < 1) { const p = st.stars[(i * 13 + 5) % 44]; mid(g, st.star, p.x, p.y, 0.8 + Math.sin(v * Math.PI) * 0.9, on * 0.34 * Math.sin(v * Math.PI)); } }
  } };

export const ACTS: Act<any>[] = [windowAct, train, santa, elves, globe, aurora, frost, midnight, night];
