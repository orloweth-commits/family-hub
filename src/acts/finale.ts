import type { Act, Stage } from './types';
import { quokka, roo, sleigh } from '../partydraw';

/* ------------------------------------------------------------------ *
 * Christmas and New Year: the two centre-stage finales of the big show.
 * `fin-tree`: a star falls, a tree grows from it, is dressed and lit, and the sleigh spirals round it.
 * `fin-year`: a sparkler writes the new year over a night harbour, and the fireworks build to a wall of golden rain.
 * Everything is a function of the act's age, so a frame at a given age is the same every time; a touch only notes when and where.
 * Still things are painted once on their own small canvases in `start`; a frame only places them.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
const { PI, sin, cos, abs, min, max, floor, ceil, exp, hypot, atan2, sqrt, round } = Math;
const TAU = PI * 2;
const cl = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
const seg = (t: number, a: number, b: number): number => cl((t - a) / (b - a));
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
const io = (x: number): number => x * x * (3 - 2 * x);
const outE = (x: number): number => 1 - (1 - x) ** 3;
/** past the mark and back to it */
const back = (x: number): number => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
/** a spring let go: 0, then 1 with a dying wobble */
const spring = (ms: number, f = 0.014, d = 0.0052): number => (ms <= 0 ? 0 : 1 - exp(-ms * d) * cos(ms * f));
/** a dying wobble about 0 */
const ring = (ms: number, f = 0.02, d = 0.004): number => (ms <= 0 ? 0 : exp(-ms * d) * sin(ms * f));
/** a value that has all but come to rest is at rest (a still thing is placed, not resampled) */
const rest = (v: number, at: number, e = 0.0015): number => (abs(v - at) < e ? at : v);
/** the same numbers every time */
const rng = (n: number) => (): number => { n = (n + 0x6d2b79f5) | 0; let x = Math.imul(n ^ (n >>> 15), 1 | n); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
/** a number from 0 to 1 for a whole number */
const hash = (n: number): number => { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };

/* ---------------- small canvases ---------------- */
/** a drawing kept on its own canvas: w x h units, its own 0, 0 at ox, oy */
interface Spr { c: HTMLCanvasElement; w: number; h: number; ox: number; oy: number }
const spr = (w: number, h: number, ox: number, oy: number, scale: number, draw: (g: G) => void): Spr => {
  const c = document.createElement('canvas'); c.width = max(1, min(4096, ceil(w * scale))); c.height = max(1, min(4096, ceil(h * scale)));
  const g = c.getContext('2d'); if (g) { g.scale(c.width / w, c.height / h); g.translate(ox, oy); draw(g); }
  return { c, w, h, ox, oy };
};
const put = (g: G, p: Spr, x: number, y: number, sx = 1, rot = 0, sy = sx): void => {
  if (sx === 0 || sy === 0) return;
  if (sx === 1 && sy === 1 && !rot) { g.drawImage(p.c, x - p.ox, y - p.oy, p.w, p.h); return; }
  g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(sx, sy); g.drawImage(p.c, -p.ox, -p.oy, p.w, p.h); g.restore();
};
const glow = (r: number, scale: number, stops: readonly (readonly [number, string])[]): Spr => spr(r * 2, r * 2, r, r, scale, (g) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); for (const [o, c] of stops) q.addColorStop(o, c); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); });
const starPath = (g: G, x: number, y: number, R: number, r: number, n = 5, rot = -PI / 2): void => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + (i * PI) / n, q = i % 2 ? r : R; g.lineTo(x + cos(a) * q, y + sin(a) * q); } g.closePath(); };
/** a four-point glint, 60 across */
const glint = (scale: number, c: string): Spr => spr(60, 60, 30, 30, scale, (g) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 14); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-15, -15, 30, 30); g.fillStyle = c; starPath(g, 0, 0, 29, 3.2, 4); g.fill(); });
const rrect = (g: G, x: number, y: number, w: number, h: number, r: number): void => { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); };
const BRIGHT = ['#ff4d5e', '#ffd23f', '#4cc3ff', '#3fe08a', '#ff8ad0', '#ff9f43'] as const;

/* ================================================================== *
 * fin-tree: the tree lights up
 * The tree's own 0, 0 is the ground under its trunk; one unit is `u` px (1 at 1920 x 1080).
 * ================================================================== */
interface Tier { b: number; H: number; W: number; n: number; fv: number }
/** the five skirts, from the ground up: where the hem is, how tall, half as wide, how many scallops, and how far down the one above hides it */
const TIERS: readonly Tier[] = [
  { b: -80, H: 200, W: 282, n: 7, fv: 0.49 }, { b: -182, H: 198, W: 232, n: 6, fv: 0.48 }, { b: -285, H: 183, W: 182, n: 5, fv: 0.49 },
  { b: -378, H: 168, W: 134, n: 4, fv: 0.476 }, { b: -466, H: 146, W: 90, n: 3, fv: 0 },
];
const TOP = -612, STAR_Y = -638;
/** a skirt's outline about the middle of its hem */
const tierPath = (g: G, T: Tier, dy = 0, grow = 0): void => {
  const lw = (2 * T.W) / T.n;
  g.beginPath(); g.moveTo(0, -T.H + dy); g.quadraticCurveTo(T.W * 0.34, -T.H * 0.38 + dy, T.W + grow, -18 + dy);
  for (let j = T.n - 1; j >= 0; j--) { const xr = -T.W + (j + 1) * lw, xl = xr - lw; g.quadraticCurveTo((xr + xl) / 2, 34 + dy, j === 0 ? -T.W - grow : xl, (j === 0 ? -18 : -6) + dy); }
  g.quadraticCurveTo(-T.W * 0.34, -T.H * 0.38 + dy, 0, -T.H + dy); g.closePath();
};
/** only the scalloped hem */
const hemPath = (g: G, T: Tier, dy = 0): void => {
  const lw = (2 * T.W) / T.n; g.beginPath(); g.moveTo(T.W, -18 + dy);
  for (let j = T.n - 1; j >= 0; j--) { const xr = -T.W + (j + 1) * lw, xl = xr - lw; g.quadraticCurveTo((xr + xl) / 2, 34 + dy, j === 0 ? -T.W : xl, (j === 0 ? -18 : -6) + dy); }
};
/** half the skirt's width at a height above its hem (y is 0 at the hem, -H at the tip) */
const hwAt = (T: Tier, y: number): number => {
  const A = -(0.24 * T.H + 18), B = 1.24 * T.H, C = -T.H - cl(y, -T.H, -18), t = cl((-B + sqrt(max(0, B * B - 4 * A * C))) / (2 * A));
  return 2 * t * (1 - t) * 0.34 * T.W + t * t * T.W;
};
const paintTier = (g: G, T: Tier, up: Tier | null, rnd: () => number): void => {
  const gr = g.createLinearGradient(-T.W, 0, T.W, 0); gr.addColorStop(0, '#3cc06c'); gr.addColorStop(0.45, '#24a055'); gr.addColorStop(1, '#147343');
  tierPath(g, T); g.fillStyle = gr; g.fill(); g.save(); g.clip();
  const sh = g.createLinearGradient(0, -T.H, 0, 24); sh.addColorStop(0, 'rgba(255,255,210,.2)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(3,40,32,.36)');
  g.fillStyle = sh; g.fillRect(-T.W - 20, -T.H - 10, T.W * 2 + 40, T.H + 60);
  /* tufts of needles: dark in the shade, pale where the light falls */
  g.lineCap = 'round'; g.lineWidth = 2.4;
  for (let y = -T.H * 0.8; y < 2; y += 23) {
    const hw = hwAt(T, y) - 10; if (hw < 12) continue;
    for (let x = -hw + rnd() * 18; x < hw; x += 26 + rnd() * 12) {
      const yy = y + rnd() * 10 - 5, pale = x < -hw * 0.2 && rnd() < 0.6;
      g.strokeStyle = pale ? 'rgba(200,255,205,.4)' : 'rgba(8,72,44,.5)'; g.beginPath(); g.moveTo(x - 7, yy - 2); g.quadraticCurveTo(x, yy + 7, x + 7, yy - 2); g.stroke();
    }
  }
  /* the shade under the skirt above */
  if (up) { g.save(); g.translate(0, up.b - T.b); tierPath(g, up, 20, 10); g.fillStyle = 'rgba(4,46,30,.45)'; g.fill(); g.restore(); }
  /* frost along the hem */
  hemPath(g, T); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = 'rgba(240,253,247,.96)'; g.lineWidth = 17; g.stroke(); g.strokeStyle = 'rgba(150,222,190,.9)'; g.lineWidth = 3; hemPath(g, T, -10); g.stroke();
  g.restore();
  tierPath(g, T); g.lineJoin = 'round'; g.strokeStyle = '#0c5a32'; g.lineWidth = 2.6; g.stroke();
};

/* ---------------- the trimmings ---------------- */
const BAUBLE = ['#e63946', '#ffb703', '#3a86ff', '#c44dff', '#ff5d8f', '#19c3b1'] as const;
const paintBauble = (g: G, c: string, r: number, band: number): void => {
  g.strokeStyle = '#d9b44a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 7); g.stroke();
  const cy = 11 + r, q = g.createRadialGradient(-r * 0.35, cy - r * 0.4, r * 0.1, 0, cy, r); q.addColorStop(0, '#fff'); q.addColorStop(0.22, c); q.addColorStop(1, 'rgba(0,0,0,.55)');
  g.fillStyle = c; g.beginPath(); g.arc(0, cy, r, 0, TAU); g.fill(); g.save(); g.clip();
  g.globalAlpha = 0.9; g.fillStyle = q; g.fillRect(-r, cy - r, r * 2, r * 2); g.globalAlpha = 1;
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.2; g.lineJoin = 'round'; g.beginPath();
  if (band === 0) { for (let i = -4; i <= 4; i++) g.lineTo(i * r * 0.26, cy + (i % 2 ? 3 : -3)); }
  else if (band === 1) { g.moveTo(-r, cy - 3); g.quadraticCurveTo(0, cy + 3, r, cy - 3); g.moveTo(-r, cy + 4); g.quadraticCurveTo(0, cy + 10, r, cy + 4); }
  else { for (let i = -2; i <= 2; i++) { g.moveTo(i * r * 0.4 + 1.6, cy + 1); g.arc(i * r * 0.4, cy + 1, 1.6, 0, TAU); } }
  g.stroke(); g.restore();
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(-r * 0.4, cy - r * 0.45, r * 0.2, r * 0.3, -0.6, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(30,10,30,.55)'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, cy, r, 0, TAU); g.stroke();
  g.fillStyle = '#ffd86b'; g.strokeStyle = '#9a7412'; g.lineWidth = 1.2; rrect(g, -4.5, 6, 9, 6.5, 2); g.fill(); g.stroke();
};
const paintCane = (g: G): void => {
  g.translate(-7, -5); g.lineCap = 'round'; g.lineJoin = 'round';
  const path = (): void => { g.beginPath(); g.moveTo(0, 48); g.lineTo(0, 12); g.arc(7, 12, 7, PI, 0); g.lineTo(14, 17); };
  path(); g.strokeStyle = '#a3212f'; g.lineWidth = 10.5; g.stroke(); path(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke();
  g.lineCap = 'butt'; g.setLineDash([5, 6.5]); path(); g.strokeStyle = '#e63946'; g.lineWidth = 8; g.stroke(); g.setLineDash([]);
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-2, 44); g.lineTo(-2, 14); g.stroke();
};
/** a wrapped box about the middle of its foot */
const paintBox = (g: G, w: number, h: number, c: string, rib: string, pat: number): void => {
  rrect(g, -w / 2, -h, w, h, min(7, w * 0.08)); g.fillStyle = c; g.fill(); g.save(); g.clip();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = w * 0.07;
  if (pat === 0) { for (let y = -h + 9; y < 0; y += 17) for (let x = -w / 2 + ((round((y + h) / 17) % 2) ? 8 : 16); x < w / 2; x += 17) { g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill(); } }
  else if (pat === 1) { g.beginPath(); for (let x = -w - h; x < w; x += 22) { g.moveTo(x, 0); g.lineTo(x + h, -h); } g.stroke(); }
  else if (pat === 2) { for (let y = -h + 12; y < 0; y += 20) for (let x = -w / 2 + ((round((y + h) / 20) % 2) ? 10 : 20); x < w / 2; x += 22) { starPath(g, x, y, 5, 2.2); g.fill(); } }
  const sh = g.createLinearGradient(-w / 2, 0, w / 2, 0); sh.addColorStop(0, 'rgba(255,255,255,.16)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,30,.3)'); g.fillStyle = sh; g.fillRect(-w / 2, -h, w, h);
  g.fillStyle = rib; g.fillRect(-w * 0.09, -h, w * 0.18, h); g.fillStyle = 'rgba(0,0,30,.18)'; g.fillRect(w * 0.05, -h, w * 0.04, h);
  g.restore(); rrect(g, -w / 2, -h, w, h, min(7, w * 0.08)); g.strokeStyle = 'rgba(20,10,40,.6)'; g.lineWidth = 2; g.stroke();
};
/** its lid and bow, about the middle of the lid's lower edge */
const paintLid = (g: G, w: number, h: number, c: string, rib: string, bow = true): void => {
  const lw = w + 12, lh = max(12, h * 0.2);
  rrect(g, -lw / 2, -lh, lw, lh, 4); g.fillStyle = c; g.fill(); g.save(); g.clip();
  g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-lw / 2, -lh, lw, lh * 0.4); g.fillStyle = 'rgba(0,0,30,.2)'; g.fillRect(-lw / 2, -lh * 0.25, lw, lh * 0.25);
  g.fillStyle = rib; g.fillRect(-w * 0.09, -lh, w * 0.18, lh); g.restore();
  rrect(g, -lw / 2, -lh, lw, lh, 4); g.strokeStyle = 'rgba(20,10,40,.6)'; g.lineWidth = 2; g.stroke();
  if (!bow) return;
  const b = min(26, w * 0.24); g.fillStyle = rib; g.strokeStyle = 'rgba(20,10,40,.5)'; g.lineWidth = 1.6; g.lineJoin = 'round';
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, -lh - 2); g.bezierCurveTo(d * b * 0.5, -lh - b * 1.2, d * b * 1.5, -lh - b * 1.1, d * b * 1.25, -lh - b * 0.25); g.bezierCurveTo(d * b * 1.1, -lh + 2, d * b * 0.4, -lh - 1, 0, -lh - 2); g.fill(); g.stroke(); }
  g.beginPath(); g.arc(0, -lh - 3, b * 0.26, 0, TAU); g.fill(); g.stroke();
};
/** the little toys that jump out of a present, each 64 x 64 */
const dino = (c: string, d: string, wing: boolean): string => `<path d="M16 42 Q4 44 2 29 Q10 38 21 34 Z" fill="${c}" stroke="${d}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M36 34 Q37 18 46 14 Q58 10 60 20 Q60 27 50 27 L46 27 Q47 38 41 44 Z" fill="${c}" stroke="${d}" stroke-width="1.6" stroke-linejoin="round"/>
  <rect x="21" y="46" width="8" height="12" rx="3.5" fill="${c}" stroke="${d}" stroke-width="1.6"/><rect x="34" y="46" width="8" height="12" rx="3.5" fill="${c}" stroke="${d}" stroke-width="1.6"/>
  <ellipse cx="30" cy="40" rx="16" ry="12" fill="${c}" stroke="${d}" stroke-width="1.6"/><ellipse cx="31" cy="44" rx="10" ry="6" fill="#fff" opacity=".45"/>
  <path d="M17 31 l4 -7 4 5 4 -8 4 8 4 -6 3 8z" fill="#ffb703" stroke="${d}" stroke-width="1.2" stroke-linejoin="round"/>
  ${wing ? `<path d="M27 34 Q26 12 44 9 Q37 18 40 31 Z" fill="#ffb703" stroke="${d}" stroke-width="1.6" stroke-linejoin="round"/><path d="M60 19 q9 -3 3 5 q-1 -3 -5 -1z" fill="#ff7a1a"/>` : ''}
  <circle cx="52" cy="18" r="3" fill="#fff"/><circle cx="53" cy="18" r="1.500" fill="#20130b"/><path d="M51 23.500 q4 1.500 6 -1.500" stroke="#20130b" stroke-width="1.400" fill="none" stroke-linecap="round"/>`;
const TOYS: readonly string[] = [
  dino('#4cc35f', '#1f6f33', false),
  `<path d="M5 22 H39 L35 41 H9 Z" fill="#ffd23f" stroke="#9a6b00" stroke-width="1.800" stroke-linejoin="round"/><rect x="38" y="20" width="20" height="22" rx="4" fill="#e63946" stroke="#7d1420" stroke-width="1.800"/><rect x="44" y="24" width="10" height="8" rx="2" fill="#cfeeff"/>
   <rect x="5" y="40" width="54" height="7" rx="3" fill="#3a3f4a"/><circle cx="17" cy="49" r="8" fill="#20232b"/><circle cx="17" cy="49" r="3.200" fill="#c9d2dc"/><circle cx="46" cy="49" r="8" fill="#20232b"/><circle cx="46" cy="49" r="3.200" fill="#c9d2dc"/>`,
  `<path d="M26 36 q0 13 12 13 h8 q11 0 11 -13" stroke="#d99a00" stroke-width="4.500" fill="none"/><path d="M4 20 Q13 31 23 31 L23 37 Q13 37 4 48 Z" fill="#ffd23f" stroke="#9a6b00" stroke-width="1.800" stroke-linejoin="round"/>
   <rect x="22" y="30" width="36" height="8" rx="4" fill="#ffd23f" stroke="#9a6b00" stroke-width="1.800"/><rect x="57" y="27" width="5" height="14" rx="2.500" fill="#ffe9a8" stroke="#9a6b00" stroke-width="1.400"/>
   ${[30, 38, 46].map((x) => `<rect x="${x}" y="19" width="6" height="24" rx="2.500" fill="#ffe27a" stroke="#9a6b00" stroke-width="1.400"/><rect x="${x - 1}" y="15" width="8" height="5" rx="2" fill="#fff" stroke="#9a6b00" stroke-width="1.200"/>`).join('')}`,
  `<circle cx="32" cy="32" r="25" fill="#d6f04a" stroke="#7f9a12" stroke-width="2"/><path d="M11 19 Q30 32 12 47 M53 17 Q34 32 52 47" stroke="#fff" stroke-width="3.400" fill="none" stroke-linecap="round"/><ellipse cx="24" cy="18" rx="7" ry="4" fill="#fff" opacity=".5" transform="rotate(-30 24 18)"/>`,
  `<path d="M14 51 H45" stroke="#3a86ff" stroke-width="7" stroke-linecap="round"/><path d="M47 50 L40 12" stroke="#c9d2dc" stroke-width="4.500" stroke-linecap="round"/><path d="M31 12 H49" stroke="#e63946" stroke-width="6.500" stroke-linecap="round"/>
   <circle cx="13" cy="53" r="8" fill="#20232b"/><circle cx="13" cy="53" r="3" fill="#ffd23f"/><circle cx="50" cy="53" r="8" fill="#20232b"/><circle cx="50" cy="53" r="3" fill="#ffd23f"/>`,
  `<path d="M5 16 L32 23 L59 16 V48 L32 56 L5 48 Z" fill="#3a86ff" stroke="#1b4fa8" stroke-width="2" stroke-linejoin="round"/><path d="M9 14 L32 20 V51 L9 44Z" fill="#fff"/><path d="M55 14 L32 20 V51 L55 44Z" fill="#f3efe2"/>
   <path d="M13 22 l15 4 M13 29 l15 4 M13 36 l15 4 M51 22 l-15 4 M51 29 l-15 4 M51 36 l-15 4" stroke="#9fb0c8" stroke-width="2" stroke-linecap="round"/><path d="M32 20 V51" stroke="#1b4fa8" stroke-width="2"/>`,
  `<path d="M4 25 H60" stroke="#e63946" stroke-width="5" stroke-linecap="round"/><rect x="6" y="24" width="23" height="18" rx="8" fill="#14202c" stroke="#e63946" stroke-width="2.500"/><rect x="35" y="24" width="23" height="18" rx="8" fill="#14202c" stroke="#e63946" stroke-width="2.500"/>
   <path d="M29 30 q3 -3 6 0" stroke="#e63946" stroke-width="3" fill="none"/><path d="M11 30 l6 -3 M40 30 l6 -3" stroke="#7fd0ff" stroke-width="2.400" stroke-linecap="round"/>`,
  dino('#e2574c', '#7d1420', true),
];
const QUOKKA = quokka.replace(/<ellipse cx="30" cy="116"[^>]*\/><ellipse cx="110" cy="116"[^>]*\/>/, '');
const ROOS = [roo('antlers', '#2f9e62'), roo('antlers', '#ffd23f'), roo('red')] as const, ROO_ID = ['fin-roo-a', 'fin-roo-b', 'fin-roo-c'] as const;

/* ---------------- the toy train ---------------- */
const wheel = (g: G, x: number, r: number): void => { g.fillStyle = '#20232b'; g.beginPath(); g.arc(x, -r, r, 0, TAU); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(x, -r, r * 0.42, 0, TAU); g.fill(); };
const paintEngine = (g: G): void => {
  g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,10,40,.6)'; g.lineWidth = 1.8;
  g.fillStyle = '#3a3f4a'; rrect(g, -44, -16, 92, 8, 3); g.fill();
  g.fillStyle = '#e63946'; rrect(g, -14, -42, 56, 28, 12); g.fill(); g.stroke();
  g.fillStyle = '#ffd23f'; g.fillRect(8, -42, 5, 28); g.fillRect(26, -42, 5, 28);
  g.fillStyle = '#2f9e62'; rrect(g, -44, -58, 32, 44, 5); g.fill(); g.stroke(); g.fillStyle = '#ffe9a8'; rrect(g, -38, -52, 18, 15, 3); g.fill();
  g.fillStyle = '#c1121f'; rrect(g, -48, -63, 40, 7, 3); g.fill(); g.stroke();
  g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(19, -42); g.lineTo(17, -58); g.lineTo(13, -64); g.lineTo(35, -64); g.lineTo(31, -58); g.lineTo(29, -42); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, -43, 6, PI, 0); g.fill(); g.stroke();
  g.fillStyle = '#ffb703'; g.beginPath(); g.moveTo(42, -22); g.lineTo(54, -8); g.lineTo(40, -8); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(42, -30, 4, 0, TAU); g.fill();
  wheel(g, -30, 10); wheel(g, 0, 8); wheel(g, 24, 8);
};
const paintWagon = (g: G, c: string, load: number): void => {
  g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,10,40,.6)'; g.lineWidth = 1.8;
  if (load === 0) { for (const [x, w, h, cc] of [[-14, 18, 16, '#ffd23f'], [6, 20, 20, '#e63946'], [-4, 14, 12, '#3fe08a']] as const) { g.fillStyle = cc; g.fillRect(x - w / 2, -34 - h + (cc === '#3fe08a' ? -12 : 0), w, h); g.fillStyle = '#fff'; g.fillRect(x - 1.5, -34 - h + (cc === '#3fe08a' ? -12 : 0), 3, h); } }
  else if (load === 1) { g.fillStyle = '#ffd23f'; for (const [x, y, r] of [[-12, -40, 8], [4, -43, 9], [15, -38, 7], [-2, -52, 7]] as const) { starPath(g, x, y, r, r * 0.45); g.fill(); g.stroke(); } }
  else { g.fillStyle = '#c1121f'; rrect(g, -24, -54, 48, 8, 3); g.fill(); g.stroke(); }
  g.fillStyle = c; rrect(g, -27, load === 2 ? -48 : -36, 54, load === 2 ? 36 : 24, 5); g.fill(); g.stroke();
  if (load === 2) { g.fillStyle = '#ffe9a8'; rrect(g, -18, -42, 14, 13, 3); g.fill(); rrect(g, 4, -42, 14, 13, 3); g.fill(); } else { g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-23, -31, 46, 4); }
  g.fillStyle = '#3a3f4a'; rrect(g, -30, -14, 60, 6, 3); g.fill(); wheel(g, -16, 8); wheel(g, 16, 8);
};

/* ---------------- what the act keeps ---------------- */
interface Light { x: number; y: number; c: number; o: number; i: number }
interface Orn { x: number; y: number; kind: number; c: number; at: number; ph: number; n: number }
interface Gift { x: number; y: number; w: number; h: number; at: number; body: Spr; lid: Spr; toy: number; pop: number }
interface TreeSt {
  w: number; h: number; u: number; cx: number; gy: number; sp: number; offR: number;
  tier: Spr[]; trunk: Spr; mound: Spr; bauble: Spr[]; cane: Spr; parcel: Spr[]; bulbOff: Spr; bulb: Spr[]; halo: Spr[]; aura: Spr; flash: Spr;
  starA: Spr; starB: Spr; gl: Spr; glG: Spr; mini: Spr[]; puff: Spr; engine: Spr; wagon: Spr[];
  lights: Light[][]; orns: Orn[][]; swagA: Float32Array[]; swagB: Float32Array[]; gifts: Gift[];
  pat: number; tapAt: number; tapX: number; starAt: number; leapAt: number; duckAt: number; rp: Float32Array; rOn: boolean; rnd: () => number;
}
const MS1 = 27000, FADE1 = MS1 - 1200;
const GROW0 = 1150, GROW_STEP = 370, GARL0 = 3000, ORN0 = 3700, LIT0 = 8000, PAT0 = 10200, IGNITE = 12000, GIFT0 = 12600, GIFT_STEP = 520;
const TRAIN0 = 13400, TRAIN1 = 25400, RIDE0 = 15000, RIDE1 = 24600, PEEK = 17600, FIN0 = 22000, FIN1 = 25300;
const RIG_LEAD = [0, 236, 370, 504] as const;
/** [x, y, w, h, colour, ribbon, pattern]: the two at the back first */
const GIFTS: readonly (readonly [number, number, number, number, string, string, number])[] = [
  [-356, 0, 118, 110, '#e63946', '#fff', 0], [372, 0, 140, 100, '#3a86ff', '#ffd23f', 1], [-446, 6, 84, 74, '#ffb703', '#e63946', 2], [484, 6, 80, 68, '#2fae5f', '#fff', 0],
  [-258, 12, 92, 62, '#8e4dff', '#ffd23f', 2], [268, 12, 96, 70, '#ff5d8f', '#fff', 1], [-152, 18, 62, 54, '#19c3b1', '#fff', 1], [166, 18, 60, 48, '#ff9f43', '#e63946', 0],
];

const buildTree = (s: Stage): Omit<TreeSt, 'pat' | 'tapAt' | 'tapX' | 'starAt' | 'leapAt' | 'duckAt' | 'rp' | 'rOn'> => {
  const tall = s.w < s.h * 0.85, sp = tall ? 0.5 : 1, dw = tall ? 590 : 1150;
  const u0 = min((s.w * 0.8) / dw, (s.h * 0.71) / 762), u = abs(u0 - 1) < 0.03 ? 1 : u0, q = u * s.dpr, rnd = rng(20261225);
  const cx = round(s.w / 2), gy = round(s.h * 0.15 + 698 * u + max(0, (s.h * 0.71 - 762 * u) * 0.5));
  const tier = TIERS.map((T, i) => spr(T.W * 2 + 28, T.H + 36, T.W + 14, T.H + 8, q, (g) => paintTier(g, T, TIERS[i + 1] ?? null, rnd)));
  const trunk = spr(80, 110, 40, 104, q, (g) => {
    const gr = g.createLinearGradient(-26, 0, 26, 0); gr.addColorStop(0, '#a8683a'); gr.addColorStop(0.5, '#8a4f28'); gr.addColorStop(1, '#5e3317');
    rrect(g, -25, -100, 50, 104, 8); g.fillStyle = gr; g.fill(); g.strokeStyle = '#3f210e'; g.lineWidth = 2.4; g.stroke();
    g.strokeStyle = 'rgba(50,25,10,.5)'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-9, -70); g.lineTo(-9, -30); g.moveTo(8, -52); g.lineTo(8, -12); g.stroke();
  });
  const mw = (tall ? 340 : 620), mound = spr(mw * 2 + 8, 112, mw + 4, 44, q, (g) => {
    const gr = g.createLinearGradient(0, -40, 0, 64); gr.addColorStop(0, '#f6fbff'); gr.addColorStop(0.5, '#cfe4fb'); gr.addColorStop(1, '#7fa9e0');
    g.beginPath(); g.ellipse(0, 14, mw, 50, 0, 0, TAU); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 14, mw - 2, 48, 0, PI * 1.05, PI * 1.95); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 40; i++) { const a = rnd() * TAU, r = sqrt(rnd()) * 0.9; starPath(g, cos(a) * mw * r, 14 + sin(a) * 44 * r, 3.5, 0.8, 4); g.fill(); }
  });
  const bauble = BAUBLE.flatMap((c, i) => [15, 19].map((r) => spr(r * 2 + 6, r * 2 + 18, r + 3, 2, q, (g) => paintBauble(g, c, r, i % 3))));
  const cane = spr(30, 58, 12, 8, q, paintCane);
  const parcel = (['#ff5d8f', '#3a86ff', '#ffb703'] as const).map((c, i) => spr(34, 42, 17, 2, q, (g) => { g.strokeStyle = '#d9b44a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 9); g.stroke(); g.translate(0, 38); paintBox(g, 26, 22, c, i === 1 ? '#ffd23f' : '#fff', 3); g.translate(0, -22); paintLid(g, 22, 22, c, i === 1 ? '#ffd23f' : '#fff'); }));
  const bulbShape = (g: G): void => { g.beginPath(); g.moveTo(-4.4, -2); g.quadraticCurveTo(-7, 6, 0, 11); g.quadraticCurveTo(7, 6, 4.4, -2); g.closePath(); };
  const sock = (g: G): void => { g.fillStyle = '#0b4a2a'; rrect(g, -4, -7, 8, 6, 2); g.fill(); };
  const bulbOff = spr(18, 22, 9, 9, q, (g) => { sock(g); bulbShape(g); g.fillStyle = '#4b6d70'; g.fill(); g.strokeStyle = 'rgba(8,40,30,.7)'; g.lineWidth = 1.2; g.stroke(); });
  const LIGHT = ['#ff4d5e', '#ffd23f', '#4cc3ff', '#3fe08a', '#ff8ad0'] as const;
  const bulb = LIGHT.map((c) => spr(18, 22, 9, 9, q, (g) => { sock(g); bulbShape(g); g.fillStyle = c; g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(-0.5, 3.5, 2.4, 3.6, 0, 0, TAU); g.fill(); }));
  const halo = LIGHT.map((c) => glow(36, q, [[0, c + 'ff'], [0.25, c + '99'], [0.6, c + '33'], [1, c + '00']]));
  const aura = glow(450, q, [[0, 'rgba(255,226,140,.62)'], [0.35, 'rgba(255,200,110,.3)'], [0.7, 'rgba(120,230,170,.12)'], [1, 'rgba(120,230,170,0)']]);
  const flash = glow(100, q * 0.4, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,246,200,.7)'], [1, 'rgba(255,236,150,0)']]);
  const face = (g: G, awake: boolean): void => {
    g.strokeStyle = '#5a3a00'; g.fillStyle = '#5a3a00'; g.lineWidth = 2.6; g.lineCap = 'round';
    if (awake) { g.beginPath(); g.arc(-9, 0, 3.4, 0, TAU); g.arc(9, 0, 3.4, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-8, -1.2, 1.2, 0, TAU); g.arc(10, -1.2, 1.2, 0, TAU); g.fill(); g.beginPath(); g.arc(0, 5, 7.5, 0.15 * PI, 0.85 * PI); g.stroke(); }
    else { g.beginPath(); g.arc(-9, -1, 4, 0.15 * PI, 0.85 * PI); g.stroke(); g.beginPath(); g.arc(9, -1, 4, 0.15 * PI, 0.85 * PI); g.stroke(); g.beginPath(); g.arc(0, 9, 2.2, 0, TAU); g.stroke(); }
    g.fillStyle = 'rgba(255,120,90,.5)'; g.beginPath(); g.arc(-16, 7, 4, 0, TAU); g.arc(16, 7, 4, 0, TAU); g.fill();
  };
  const topper = (awake: boolean): Spr => spr(104, 104, 52, 54, q, (g) => {
    const gr = g.createRadialGradient(-8, -12, 4, 0, 0, 46); if (awake) { gr.addColorStop(0, '#fffbd0'); gr.addColorStop(0.5, '#ffe14d'); gr.addColorStop(1, '#ffab0f'); } else { gr.addColorStop(0, '#f3e3a0'); gr.addColorStop(0.6, '#d9b64e'); gr.addColorStop(1, '#b08a2a'); }
    g.lineJoin = 'round'; starPath(g, 0, 0, 40, 21); g.strokeStyle = awake ? '#c97f00' : '#7d6218'; g.lineWidth = 11; g.stroke(); g.strokeStyle = awake ? '#ffe14d' : '#d9b64e'; g.lineWidth = 7; g.stroke(); g.fillStyle = gr; g.fill(); face(g, awake);
  });
  const gl = glint(q, '#fff'), glG = glint(q, '#ffe27a');
  const mini = (['#ffd23f', '#fff', '#ff8ad0', '#7fd6ff'] as const).map((c) => spr(30, 30, 15, 15, q, (g) => { g.lineJoin = 'round'; starPath(g, 0, 0, 11, 5); g.strokeStyle = c; g.lineWidth = 4; g.stroke(); g.fillStyle = c; g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(-2, -3, 2.2, 0, TAU); g.fill(); }));
  const puff = glow(20, q, [[0, 'rgba(255,255,255,.95)'], [0.5, 'rgba(240,248,255,.6)'], [1, 'rgba(240,248,255,0)']]);
  const engine = spr(112, 72, 52, 68, q, paintEngine), wagon = ([['#3a86ff', 0], ['#ffb703', 1], ['#e63946', 2]] as const).map(([c, l]) => spr(68, 62, 34, 58, q, (g) => paintWagon(g, c, l)));

  /* where everything hangs, each in its own skirt's units */
  const lights: Light[][] = [], orns: Orn[][] = [], swagA: Float32Array[] = [], swagB: Float32Array[] = []; let li = 0, oi = 0;
  const kinds = [[0, 1, 0, 2, 0, 1, 0], [0, 0, 1, 0, 2, 0], [0, 2, 0, 0, 1], [0, 0, 1, 0], [0, 0, 0]] as const, all: Orn[] = [];
  TIERS.forEach((T, ti) => {
    const row: Light[] = [], f0 = T.fv, rows = ti === 4 ? [0.34, 0.6, 0.83] : [0.2, 0.62];
    for (const rf of rows) {
      const f = f0 + rf * (1 - f0), y = -T.H * (1 - f), hw = hwAt(T, y) * 0.8, n = max(2, round((hw * 2) / 46));
      for (let i = 0; i < n; i++) { const x = n === 1 ? 0 : -hw + (i / (n - 1)) * hw * 2 + (rnd() - 0.5) * 8, yy = y + 12 * (1 - (x / (hw || 1)) ** 2) + (rnd() - 0.5) * 6; row.push({ x: round(x), y: round(yy), c: li % 5, o: cl((T.b + yy + 80) / (TOP + 80)), i: li++ }); }
    }
    lights.push(row);
    const swag = (dir: number): Float32Array => {
      const fa = 0.93, fb = max(f0 + 0.16, 0.6), ya = -T.H * (1 - fa), yb = -T.H * (1 - fb), xa = -dir * hwAt(T, ya) * 0.9, xb = dir * hwAt(T, yb) * 0.92, n = 28, out = new Float32Array((n + 1) * 2);
      const mx = (xa + xb) / 2, my = (ya + yb) / 2 + 30 + T.W * 0.08;
      for (let i = 0; i <= n; i++) { const t = i / n; out[i * 2] = (1 - t) * (1 - t) * xa + 2 * t * (1 - t) * mx + t * t * xb; out[i * 2 + 1] = (1 - t) * (1 - t) * ya + 2 * t * (1 - t) * my + t * t * yb; }
      return out;
    };
    swagA.push(swag(1)); swagB.push(swag(-1));
    const lw = (2 * T.W) / T.n, mine: Orn[] = [];
    for (let j = 0; j < T.n; j++) { const kind = kinds[ti][j], o: Orn = { x: -T.W + (j + 0.5) * lw, y: 9, kind, c: kind === 0 ? (oi * 5 + ti) % 12 : kind === 2 ? oi % 3 : 0, at: 0, ph: rnd() * TAU, n: oi++ }; mine.push(o); all.push(o); }
    orns.push(mine);
  });
  /* they pop on from the bottom to the top, a little out of order */
  all.map((o, i) => ({ o, k: i + (rnd() - 0.5) * 5 })).sort((a, b) => a.k - b.k).forEach((e, i) => { e.o.at = ORN0 + i * 172; });
  const gs = tall ? 0.8 : 1;
  const gifts: Gift[] = GIFTS.map(([x, y, w, h, c, r, p], i) => ({ x: x * sp, y, w: w * gs, h: h * gs, at: GIFT0 + i * GIFT_STEP, toy: i, pop: -1e9,
    body: spr(w * gs + 8, h * gs + 8, w * gs / 2 + 4, h * gs + 4, q, (g) => paintBox(g, w * gs, h * gs, c, r, p)), lid: spr(w * gs + 80, max(12, h * gs * 0.2) + 46, w * gs / 2 + 40, max(12, h * gs * 0.2) + 42, q, (g) => paintLid(g, w * gs, h * gs, c, r, i !== 1)) }));
  return { w: s.w, h: s.h, u, cx, gy, sp, offR: (s.w / 2 + 260) / u, tier, trunk, mound, bauble, cane, parcel, bulbOff, bulb, halo, aura, flash, starA: topper(false), starB: topper(true), gl, glG, mini, puff, engine, wagon, lights, orns, swagA, swagB, gifts, rnd };
};

/** how far a wheel has rolled: speed up from a to b, steady, slow down from c to d (in units of time at full speed) */
const travel = (t: number, a: number, b: number, c: number, d: number): number => {
  if (t <= a) return 0;
  const up = (x: number): number => (x <= a ? 0 : x >= b ? (b - a) / 2 : ((x - a) * (x - a)) / (2 * (b - a)));
  const down = (x: number): number => (x <= c ? 0 : x >= d ? (d - c) / 2 : (x - c) - ((x - c) * (x - c)) / (2 * (d - c)));
  return up(t) + max(0, min(t, c) - b) + down(t);
};
/** which way a thing on a ring faces (1 to the right), narrowing as it comes round the end and never edge on */
const turn = (z: number): number => { const v = sin(cl(z / 0.3, -1, 1) * PI / 2); return (v < 0 ? -1 : 1) * (0.3 + 0.7 * abs(v)); };
/** where the sleigh's road is at a time: x, y in the tree's units and z (1 nearest, -1 behind the tree) */
const ride = (tt: number, st: TreeSt, o: { x: number; y: number; z: number; f: number }): void => {
  const p = (tt - RIDE0) / (RIDE1 - RIDE0), th = -PI / 2 + 4.85 * PI * p, e = max(0, p - 0.8) / 0.2, sq = max(st.sp, 0.62);
  const R = mix(st.offR, 545 * sq, io(seg(p, -0.07, 0.2))) - 150 * sq * io(seg(p, 0.2, 0.8)) + 270 * e * e;
  o.x = R * sin(th); o.z = cos(th); o.f = turn(o.z);
  o.y = mix(-215, -500, io(seg(p, 0.04, 0.8))) - 310 * e * e + sin(tt / 420) * 9;
};
const P0 = { x: 0, y: 0, z: 0, f: 1 }, P1 = { x: 0, y: 0, z: 0, f: 1 };

const tree: Act<TreeSt> = {
  id: 'fin-tree', kind: 'xmas', modes: ['show'], stage: true, ms: MS1,
  start(s: Stage): TreeSt {
    s.pic('fin-sleigh', sleigh, 200, 150, 0, -12); s.pic('fin-quokka', QUOKKA, 140, 130, 0, -6);
    ROOS.forEach((r, i) => s.pic(ROO_ID[i], r, 124, 116, 0, -20)); TOYS.forEach((t, i) => s.pic(`fin-toy-${i}`, t, 64, 64));
    return { ...buildTree(s), pat: 0, tapAt: -1e9, tapX: 0, starAt: -1e9, leapAt: -1e9, duckAt: -1e9, rp: new Float32Array(8).fill(-1e6), rOn: false };
  },
  draw(s: Stage, age: number, st: TreeSt): void {
    if (st.w !== s.w || st.h !== s.h) Object.assign(st, buildTree(s));
    const g = s.g, fade = 1 - io(seg(age, FADE1, MS1)), A = (a: number): void => { g.globalAlpha = cl(a) * fade; };
    const { u, sp } = st; g.translate(st.cx, st.gy); g.scale(u, u);
    const fin = age > FIN0 && age < FIN1, calm = io(seg(age, FIN1 - 300, FIN1 + 500));

    /* how far each skirt has unfurled, and so how high the star rides */
    const sy: number[] = [], sx: number[] = [], rot: number[] = []; let tip = 0;
    for (let i = 0; i < 5; i++) {
      const T = TIERS[i], ms = age - (GROW0 + i * GROW_STEP), jl = ring(age - st.tapAt - i * 45, 0.028, 0.006), beat = fin ? abs(sin((age - FIN0) / 340 * PI)) : 0;
      sy.push(ms <= 0 ? 0 : rest(spring(ms, 0.017, 0.0058) * (1 + jl * 0.035 + beat * 0.012), 1)); sx.push(ms <= 0 ? 0 : rest(back(seg(ms, 30, 520)) * (1 + ring(ms - 380, 0.024, 0.006) * 0.05 - jl * 0.02), 1));
      rot.push(rest(ring(ms, 0.03, 0.0045) * 0.07 * (i % 2 ? -1 : 1) + jl * 0.02 * (st.tapX < 0 ? 1 : -1), 0, 0.0004));
      if (ms > 0) tip = min(tip, T.b * io(seg(ms, 0, 280)) - T.H * sy[i]);
    }
    const lit = seg(age, LIT0, LIT0 + 1900), awake = age >= IGNITE, ig = age - IGNITE;

    /* the warm air behind the tree, and the star's long rays */
    if (lit > 0) { A(lit * (0.62 + 0.14 * sin(age / 1100) + (fin ? 0.2 : 0))); put(g, st.aura, 0, -330); }
    const sTap = age - st.starAt, starY = tip - 26;
    if (awake) {
      const on = io(seg(ig, 0, 700)) * (1 - calm * 0.35), pulse = 1 + 0.3 * max(0, 1 - sTap / 700) + (fin ? 0.12 * sin(age / 110) : 0);
      const gr = g.createRadialGradient(0, starY, 20, 0, starY, 320 * pulse); gr.addColorStop(0, 'rgba(255,244,190,.8)'); gr.addColorStop(0.5, 'rgba(255,240,170,.3)'); gr.addColorStop(1, 'rgba(255,236,150,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = gr;
      for (let k = 0; k < 2; k++) { /* two fans of long thin rays, turning against each other */
        const a0 = k ? -age / 3900 + 0.26 : age / 5200, z = pulse * (k ? 0.72 : 1); A(on * (k ? 0.55 : 0.85)); g.beginPath();
        for (let i = 0; i < 12; i++) { const a = a0 + (i / 12) * TAU, L = (i % 2 ? 210 : 310) * z, c = cos(a), sn = sin(a); g.moveTo(c * 26 + sn * 11, starY + sn * 26 - c * 11); g.lineTo(c * L, starY + sn * L); g.lineTo(c * 26 - sn * 11, starY + sn * 26 + c * 11); g.closePath(); }
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }
    /* the ground */
    A(io(seg(age, 700, 1500))); put(g, st.mound, 0, 0, back(seg(age, 700, 1400)), 0, io(seg(age, 700, 1300)));

    /* ---- what goes round the far side: the track, the train, the sleigh ---- */
    const trainOn = age > TRAIN0, trk = io(seg(age, TRAIN0 - 500, TRAIN0 + 300)), trx = 505 * max(sp, 0.6), trY = 6, trRy = 44, tk = st.sp < 1 ? 1.05 : 1.28;
    const phi = PI + (travel(age, TRAIN0, TRAIN0 + 1100, TRAIN1 - 1500, TRAIN1) / 4115) * TAU;
    const track = (far: boolean): void => {
      if (trk <= 0) return; A(trk * 0.9); g.lineCap = 'butt';
      g.strokeStyle = '#7a5a3c'; g.lineWidth = 9; g.setLineDash([5, 9]); g.beginPath(); g.ellipse(0, trY, trx, trRy, 0, far ? PI : 0, far ? TAU : PI); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#c9d2dc'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(0, trY - 3, trx, trRy, 0, far ? PI : 0, far ? TAU : PI); g.stroke(); g.beginPath(); g.ellipse(0, trY + 3, trx, trRy, 0, far ? PI : 0, far ? TAU : PI); g.stroke();
    };
    const train = (far: boolean): void => {
      if (!trainOn) return;
      for (let i = 3; i >= 0; i--) {
        const a = phi - [0, 0.19, 0.345, 0.5][i] * tk * (478 / trx), z = cos(a); if ((z < 0) !== far) continue;
        const x = -trx * sin(a), y = trY + trRy * z, sc = (0.8 + 0.2 * z) * tk * back(seg(age, TRAIN0 + i * 90, TRAIN0 + 320 + i * 90)), f = -turn(z);
        A(1); put(g, i ? st.wagon[i - 1] : st.engine, x, y + sin(age / 55 + i * 2) * 0.9, sc * f, sin(age / 90 + i) * 0.012, sc);
      }
      /* steam from the funnel */
      for (let j = 0; j < 5; j++) {
        const k = floor(age / 230) - j, b = k * 230, ms = age - b; if (b < TRAIN0 + 300 || b > TRAIN1 - 700) continue;
        const a = PI + (travel(b, TRAIN0, TRAIN0 + 1100, TRAIN1 - 1500, TRAIN1) / 4115) * TAU, z = cos(a); if ((z < 0) !== far) continue;
        const q = ms / 1150, sc = (0.8 + 0.2 * z) * tk; A((1 - q) * 0.75); put(g, st.puff, -trx * sin(a) - sin(cl(z / 0.3, -1, 1) * PI / 2) * 24 * sc + (hash(k) - 0.5) * 8, trY + trRy * z - 66 * sc - q * 52, (0.5 + q * 1.3) * tk);
      }
    };
    /* the sleigh and its three kangaroos, each on the road a little ahead of the one behind */
    const rideOn = age > RIDE0 - 650 && age < RIDE1 + 1500, rk = 1.02 * (st.sp < 1 ? 0.8 : 1), lp = age - st.leapAt;
    const rig = (far: boolean): void => {
      if (!rideOn) return;
      /* gold dust left behind */
      for (let j = 0; j < 26; j++) {
        const k = floor(age / 42) - j, b = k * 42, ms = age - b; if (b < RIDE0 - 400 || b > RIDE1 + 900) continue;
        ride(b - 170, st, P0); if ((P0.z < 0) !== far) continue;
        const q = ms / 1100, sc = 0.95 + 0.3 * P0.z; A((1 - q) * (0.55 + 0.45 * sin(age / 70 + k * 2.1)) * (far ? 0.7 : 1));
        put(g, k % 3 ? st.glG : st.gl, P0.x + (hash(k) - 0.5) * 34, P0.y - 30 + (hash(k + 71) - 0.5) * 30 + q * q * 70, sc * (1 - q * 0.6) * (0.5 + 0.5 * hash(k + 9)), k);
      }
      for (let pass = 0; pass < 2; pass++) for (let i = 3; i >= 0; i--) {
        ride(age + RIG_LEAD[i], st, P0); if ((P0.z < 0) !== far) continue;
        ride(age + RIG_LEAD[i] + 30, st, P1);
        const sc = rk * (0.76 + 0.16 * (P0.z + 1)), f = P0.f, tilt = cl(atan2(P1.y - P0.y, abs(P1.x - P0.x) + 2), -0.7, 0.7) * 0.7;
        if (pass === 0) { /* the reins to the one behind */
          if (i === 0) continue; ride(age + RIG_LEAD[i - 1], st, P1);
          A(far ? 0.6 : 0.95); g.strokeStyle = '#ffd23f'; g.lineWidth = 2.4 * sc; g.lineCap = 'round'; g.beginPath(); g.moveTo(P0.x, P0.y - 34 * sc); g.quadraticCurveTo((P0.x + P1.x) / 2, (P0.y + P1.y) / 2 - 20 * sc, P1.x + (i === 1 ? P1.f * 62 * sc : 0), P1.y - (i === 1 ? 52 : 34) * sc); g.stroke();
          continue;
        }
        A(far ? 0.72 : 1);
        /* where a finger finds it: not while it is behind the tree */
        st.rp[i * 2] = far && abs(P0.x) < 300 ? -1e6 : st.cx + P0.x * u; st.rp[i * 2 + 1] = st.gy + (P0.y - 30 * sc) * u;
        if (i === 0) {
          const im = s.pic('fin-sleigh', sleigh, 200, 150, 0, -12); if (!im) continue;
          g.save(); g.translate(P0.x, P0.y - sin(seg(lp, 0, 600) * PI) * 12); g.rotate(tilt * (f < 0 ? -1 : 1)); g.scale(sc * f, sc); g.drawImage(im, -100, -112, 200, 150); g.restore();
        } else {
          const im = s.pic(ROO_ID[i - 1], ROOS[i - 1], 124, 116, 0, -20); if (!im) continue;
          const ph = age / 125 + i * 1.3, q = seg(lp - (i - 1) * 90, 0, 760), up = sin(q * PI), rs = sc * 0.84;
          g.save(); g.translate(P0.x, P0.y - 14 * sc - abs(sin(ph)) * 10 * sc - up * 78 * sc); g.rotate((tilt + sin(ph) * 0.1 - up * 0.42) * (f < 0 ? -1 : 1)); g.scale(rs * f, rs * (1 + up * 0.08)); g.drawImage(im, -62, -66, 124, 116); g.restore();
        }
      }
    };
    track(true); train(true); rig(true);

    /* ---- the tree ---- */
    if (age > GROW0 - 250) { A(1); put(g, st.trunk, 0, 0, back(seg(age, GROW0 - 250, GROW0 + 150)), 0, spring(age - GROW0 + 250, 0.02, 0.007)); }
    const beatMs = 340, pat = age < PAT0 ? 0 : (1 + floor((age - PAT0) / (beatMs * 8)) + st.pat) % 5, fl = age - st.tapAt;
    for (let i = 0; i < 5; i++) {
      if (sy[i] <= 0) continue; const T = TIERS[i];
      g.save(); g.translate(0, T.b); g.rotate(rot[i]); g.scale(sx[i], sy[i]); A(1); put(g, st.tier[i], 0, 0);
      /* the two garlands: gold beads one way, a candy ribbon the other */
      for (let w = 0; w < 2; w++) {
        const pts = w ? st.swagB[i] : st.swagA[i], t0 = GARL0 + (w ? 330 : 0) + i * 640, n = pts.length / 2 - 1, f = outE(seg(age, t0, t0 + 430)) * n; if (f <= 0) continue;
        const last = floor(f), fr = f - last, ex = last < n ? pts[last * 2] + (pts[last * 2 + 2] - pts[last * 2]) * fr : pts[n * 2], ey = last < n ? pts[last * 2 + 1] + (pts[last * 2 + 3] - pts[last * 2 + 1]) * fr : pts[n * 2 + 1];
        if (w) {
          g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let j = 1; j <= last; j++) g.lineTo(pts[j * 2], pts[j * 2 + 1]); g.lineTo(ex, ey);
          g.strokeStyle = '#8f1622'; g.lineWidth = 9; g.stroke(); g.strokeStyle = '#ff4d5e'; g.lineWidth = 6.4; g.stroke(); g.setLineDash([7, 9]); g.strokeStyle = '#fff'; g.lineWidth = 6.4; g.lineCap = 'butt'; g.stroke(); g.setLineDash([]);
        } else {
          g.fillStyle = '#9a6b00'; g.beginPath(); for (let j = 0; j <= last; j++) { g.moveTo(pts[j * 2] + 5.6, pts[j * 2 + 1]); g.arc(pts[j * 2], pts[j * 2 + 1], 5.6, 0, TAU); } g.fill();
          g.fillStyle = '#ffd23f'; g.beginPath(); for (let j = 0; j <= last; j++) { g.moveTo(pts[j * 2] + 4.2, pts[j * 2 + 1]); g.arc(pts[j * 2], pts[j * 2 + 1], 4.2, 0, TAU); } g.fill();
          g.fillStyle = '#fff6c8'; g.beginPath(); for (let j = 0; j <= last; j++) { g.moveTo(pts[j * 2] - 0.2, pts[j * 2 + 1] - 1.4); g.arc(pts[j * 2] - 1.4, pts[j * 2 + 1] - 1.4, 1.5, 0, TAU); } g.fill();
        }
        if (f < n) { A(1); put(g, st.gl, ex, ey, 0.9 + 0.3 * sin(age / 40), age / 200); }
      }
      /* the lights: a dark bulb, a lit one over it, and its halo */
      const ls = st.lights[i], bulbsIn = seg(age, 6500 + i * 160, 6900 + i * 160);
      if (bulbsIn > 0) {
        const br: number[] = [];
        for (const L of ls) {
          const on = seg(age, LIT0 + L.o * 1500, LIT0 + L.o * 1500 + 240); let b = 0;
          if (on > 0) {
            if (fin) b = hash(L.i * 131 + floor(age / 95) * 17) > 0.3 ? 1.25 : 0.45;
            else if (age >= FIN1) b = mix(0.9, 0.72 + 0.28 * sin(age / 420 + L.i * 1.9), calm);
            else if (pat === 0) b = 0.6 + 0.4 * sin(TAU * (L.o * 1.5 - age / 1100));
            else if (pat === 1) b = (L.i + floor(age / 170)) % 3 === 0 ? 1.1 : 0.16;
            else if (pat === 2) { const k = floor(age / beatMs) % 5; b = L.c === k || L.c === (k + 2) % 5 ? 1.1 : 0.14; }
            else if (pat === 3) b = hash(L.i * 131 + floor(age / 150) * 17) > 0.45 ? 1.1 : 0.16;
            else b = 0.2 + 0.9 * max(0, sin(TAU * ((L.x / 420) * (i % 2 ? -1 : 1) + L.o * 0.6 + age / 1300)));
            if (fl >= 0 && fl < 320) b = max(b, 1.4 - fl / 800);
            b *= on < 1 ? on * (1 + 0.8 * sin(on * PI)) : 1;
          }
          br.push(b); A(bulbsIn); put(g, st.bulbOff, L.x, L.y, back(bulbsIn)); if (b > 0.05) { A(0.5 + 0.5 * b); put(g, st.bulb[L.c], L.x, L.y); }
        }
        g.globalCompositeOperation = 'lighter';
        for (let j = 0; j < ls.length; j++) { const b = br[j]; if (b > 0.05) { A(min(1, b * 0.9)); put(g, st.halo[ls[j].c], ls[j].x, ls[j].y + 3); } }
        g.globalCompositeOperation = 'source-over';
      }
      /* what hangs from the hem: baubles, canes and tiny parcels, each popping on and swinging */
      for (const o of st.orns[i]) {
        const ms = age - o.at; if (ms <= 0) continue;
        const sc = back(seg(ms, 0, 300)) * (1 + ring(ms - 250, 0.03, 0.008) * 0.12), sw = ring(ms, 0.013, 0.0035) * 0.42 + sin(age / 900 + o.ph) * 0.05 + ring(age - st.tapAt - abs(o.x - st.tapX) * 0.7, 0.011, 0.0021) * 0.62 * (o.x < st.tapX ? -1 : 1) - rot[i] * 2;
        A(1); put(g, o.kind === 0 ? st.bauble[o.c] : o.kind === 1 ? st.cane : st.parcel[o.c], o.x, o.y, sc, sw);
        if (ms < 520) { A(sin(seg(ms, 60, 520) * PI)); put(g, st.gl, o.x + 6, o.y + 22, 1.5 * sin(seg(ms, 60, 520) * PI), ms / 260); }
        else { const slot = floor(age / 380), pick = floor(hash(slot) * 25); if (pick === o.n) { const q = (age % 380) / 380; A(sin(q * PI)); put(g, st.gl, o.x - 5 + sin(sw) * -20, o.y + 18, 0.9 * sin(q * PI), q * 2); } }
      }
      g.restore();
      /* a puff of snow as the skirt snaps open */
      const pm = age - (GROW0 + i * GROW_STEP) - 90;
      if (pm > 0 && pm < 1000) for (let j = 0; j < 14; j++) { const d = j % 2 ? 1 : -1, h1 = hash(i * 40 + j), h2 = hash(i * 17 + j * 7 + 3), q = pm / 1000, e = outE(q), x = d * (T.W * (0.5 + 0.5 * h1) + (40 + 130 * h2) * e), y = T.b - 30 * h1 - (30 + 110 * h1 * h2) * e + q * q * (90 + 80 * h2); if (j < 8) { A((1 - q) * (1 - q) * 0.6); put(g, st.puff, x, y, 0.5 + h2 * 0.7 + q * 0.9); } else { A((1 - q) * (0.6 + 0.4 * sin(pm / 50 + j))); put(g, st.gl, x * 1.06, y - 14, 0.75 - q * 0.4, j + q * 3); } }
    }

    /* ---- the star ---- */
    {
      const q = age / 900, landed = age - 900;
      if (age < 900) { /* falling, with a tail */
        for (let j = 13; j >= 1; j--) { const qq = q - j * 0.032; if (qq <= 0) continue; A((1 - j / 14) * 0.9); put(g, j % 3 ? st.glG : st.gl, mix(-420 * max(sp, 0.6), 0, qq) + (hash(j) - 0.5) * 14, mix(-st.gy / u - 60, -26, qq * qq) + (hash(j + 5) - 0.5) * 14, 1.2 - j * 0.07, j + age / 150); }
        A(1); put(g, st.starB, mix(-420 * max(sp, 0.6), 0, q), mix(-st.gy / u - 60, -26, q * q), 0.5, q * 9);
      } else {
        const w = exp(-landed / 95) * cos(landed / 42), grow = mix(0.5, 1, io(seg(age, GROW0, 3200)));
        const ant = seg(age, IGNITE - 800, IGNITE), spin = sTap >= 0 && sTap < 800 ? TAU * outE(sTap / 800) : 0;
        let sc = grow, sxx = 1 + 0.5 * w, syy = 1 - 0.45 * w, x = 0, r = sin(age / 800) * 0.06 + spin;
        if (awake) sc = mix(0.82, 1.16, spring(ig, 0.02, 0.0045)) + 0.045 * sin(age / 330) + (fin ? 0.06 * abs(sin(age / 170)) : 0); else if (ant > 0) { sc = 1 - 0.18 * io(ant); x = sin(age / 17) * 2.6 * ant; r = sin(age / 23) * 0.08 * ant; }
        if (landed < 420) { A(1 - landed / 420); g.globalCompositeOperation = 'lighter'; put(g, st.flash, 0, -26, 0.6 + landed / 160); g.globalCompositeOperation = 'source-over'; A((1 - landed / 420) * 0.9); g.strokeStyle = '#ffe9a8'; g.lineWidth = 5 * (1 - landed / 420); g.beginPath(); g.ellipse(0, -8, 150 * outE(landed / 420), 34 * outE(landed / 420), 0, 0, TAU); g.stroke(); }
        if (landed < 800) for (let j = 0; j < 14; j++) { const a = -PI * (0.08 + 0.84 * hash(j * 3 + 1)), v = 130 + 190 * hash(j * 7), qq = landed / 800; A(1 - qq); put(g, j % 2 ? st.glG : st.gl, cos(a) * v * outE(qq), -26 + sin(a) * v * outE(qq) + qq * qq * 120, 0.9 - qq * 0.5, j + qq * 4); }
        /* sparks gathering before it wakes, the burst as it does, and a ring when it is touched */
        if (ant > 0 && !awake) for (let j = 0; j < 10; j++) { const qq = (ant * 2.2 + j / 10) % 1, a = j * 2.4 + age / 900; A(qq * ant); put(g, st.glG, cos(a) * 150 * (1 - qq), starY + sin(a) * 150 * (1 - qq), 0.4 + 0.6 * qq, a); }
        if (awake && ig < 1100) { g.globalCompositeOperation = 'lighter'; A(1 - ig / 520); put(g, st.flash, 0, starY, 0.9 + ig / 190); g.globalCompositeOperation = 'source-over'; for (let k = 0; k < 2; k++) { const m = ig - k * 170; if (m <= 0 || m > 930) continue; const qq = m / 930; for (let j = 0; j < 18; j++) { const a = (j / 18) * TAU + k * 0.17; A((1 - qq) * (1 - qq * 0.3)); put(g, (j + k) % 2 ? st.gl : st.glG, cos(a) * (60 + 190 * outE(qq)) * (k ? 0.66 : 1), starY + sin(a) * (60 + 190 * outE(qq)) * (k ? 0.66 : 1), 1.25 - qq * 0.7, a + qq * 2); } } }
        if (sTap >= 0 && sTap < 1000) { const qq = sTap / 1000; for (let j = 0; j < 16; j++) { const a = (j / 16) * TAU + qq * 0.9; A(1 - qq); put(g, j % 2 ? st.gl : st.glG, cos(a) * (50 + 210 * outE(qq)), starY + sin(a) * (50 + 210 * outE(qq)), 1.3 - qq * 0.6, a * 2); } }
        A(1); put(g, awake ? st.starB : st.starA, x, starY, sc * sxx, r, sc * syy);
        if (awake) { const tw = floor(age / 300), qq = (age % 300) / 300, a = hash(tw) * TAU; A(sin(qq * PI)); put(g, st.gl, cos(a) * 58, starY + sin(a) * 58, 0.8 * sin(qq * PI), qq); }
      }
    }

    /* ---- under the tree: the quokka peeking, and the presents ---- */
    const drawGift = (p: Gift, i: number): void => {
      const ms = age - p.at; if (ms <= 0) return;
      const hop2 = fin ? seg(age - (FIN0 + 900 + i * 120), 0, 430) : 0, q = seg(ms, 0, 430), air = sin(q * PI) * 74 + sin(hop2 * PI) * 30, s0 = back(seg(ms, 0, 200)), pm = age - p.pop;
      let ys = 1 + 0.22 * sin(q * PI) + 0.1 * sin(hop2 * PI), xs = 1 - 0.12 * sin(q * PI);
      if (ms > 430 && ms < 1400) { const w = exp(-(ms - 430) / 130) * cos((ms - 430) / 48); ys -= 0.26 * w; xs += 0.2 * w; }
      if (pm >= 0 && pm < 2600) { const w = pm < 90 ? -0.16 * sin((pm / 90) * PI * 0.5) : ring(pm - 90, 0.034, 0.006) * 0.16 - 0.16 * exp(-(pm - 90) / 40); ys += w; xs -= w * 0.6; }
      if (ms < 500) for (let j = 0; j < 8; j++) { const a = -PI * (0.1 + 0.8 * hash(i * 31 + j)), qq = ms / 500; A(1 - qq); put(g, j % 2 ? st.glG : st.gl, p.x + cos(a) * (p.w * 0.5 + 60 * outE(qq)), p.y + sin(a) * 70 * outE(qq), 0.8 - qq * 0.4, j + qq * 3); }
      const y = p.y - air, up = pm < 0 || pm > 2400 ? 0 : outE(seg(pm, 90, 400)) * (1 - io(seg(pm, 1900, 2250))), land = pm > 2250 ? ring(pm - 2250, 0.04, 0.012) * 5 : 0, d = i % 2 ? 1 : -1;
      A(1); put(g, p.body, p.x, y, s0 * xs, 0, s0 * ys);
      if (up > 0.01) { /* the toy that jumps out, in a little light, and a spray of stars */
        const im = s.pic(`fin-toy-${p.toy}`, TOYS[p.toy], 64, 64), rise = back(seg(pm, 140, 520)) * (1 - io(seg(pm, 1650, 1950))), ty = y - p.h * ys - 44 - 76 * rise + sin(pm / 260) * 5, ts = rise * 1.7;
        if (rise > 0.02) { g.globalCompositeOperation = 'lighter'; A(0.55 * rise); put(g, st.flash, p.x, ty, 0.8 * rise); g.globalCompositeOperation = 'source-over'; if (im) { A(1); g.save(); g.translate(p.x, ty); g.rotate(sin(pm / 210) * 0.16); g.scale(ts, ts); g.drawImage(im, -32, -32, 64, 64); g.restore(); } }
        if (pm < 1000) for (let j = 0; j < 12; j++) { const a = -PI * (0.12 + 0.76 * hash(i * 53 + j * 5)), v = 150 + 210 * hash(i * 7 + j), qq = seg(pm, 90, 1000); A(1 - qq); put(g, st.mini[j % 4], p.x + cos(a) * v * outE(qq), y - p.h + sin(a) * v * outE(qq) + qq * qq * 150, 1.1 - qq * 0.4, a + qq * 6 * d); }
      }
      A(1); put(g, p.lid, p.x + d * p.w * 0.62 * up, y - p.h * ys * s0 - up * (p.h * 0.5 + 44) - land + (up > 0.9 ? sin(pm / 230) * 4 : 0), s0 * xs, d * 0.6 * up, s0);
    };
    const qk = age - PEEK, G1 = st.gifts[1], lidH = max(12, G1.h * 0.2);
    for (let i = 0; i < st.gifts.length; i++) {
      if (i === 1 && qk > 0) { /* the quokka comes up behind the blue box: a peek, a look, then all the way up */
        const im = s.pic('fin-quokka', QUOKKA, 140, 130, 0, -6), qs = 0.92 * (st.sp < 1 ? 0.8 : 1), dk = age - st.duckAt;
        let up = 0.42 * back(seg(qk, 0, 380)) + 0.58 * spring(qk - 1000, 0.019, 0.006); if (dk >= 0 && dk < 1400) up *= dk < 140 ? 1 - io(dk / 140) : spring(dk - 520, 0.02, 0.006);
        if (im) { A(1); g.save(); g.translate(G1.x, G1.y - G1.h - lidH + 12 + (1 - up) * 124 * qs + sin(age / 600) * 1.5); g.rotate(sin(age / 760) * 0.05 + (qk < 1000 ? 0.1 * sin(qk / 150) * seg(qk, 380, 500) : 0)); g.scale(qs, qs); g.drawImage(im, -70, -128, 140, 130); g.restore(); }
      }
      drawGift(st.gifts[i], i);
      if (i === 1 && qk > 1000) { /* its paws over the edge, and one that waves */
        const qs = 0.92 * (st.sp < 1 ? 0.8 : 1), dk = age - st.duckAt, there = spring(qk - 1000, 0.019, 0.006) * (dk >= 0 && dk < 1400 ? (dk < 140 ? 1 - io(dk / 140) : io(seg(dk, 560, 800))) : 1);
        const wave = (io(seg(qk, 1300, 1600)) * (1 - io(seg(qk, 3600, 3900))) + (fin ? io(seg(age, FIN0 + 300, FIN0 + 600)) : 0) * (1 - calm)) * there, top = G1.y - G1.h - lidH + 2;
        g.fillStyle = '#8a5a36'; g.strokeStyle = '#8a5a36'; g.lineCap = 'round'; A(there);
        g.beginPath(); g.ellipse(G1.x - 40 * qs, top, 13 * qs, 9 * qs, 0, 0, TAU); g.fill();
        const a = -PI / 2 + 0.55 + sin(age / 95) * 0.42 * wave, len = 50 * qs * wave, sxh = G1.x + 44 * qs, hx = sxh + cos(a) * len, hy = top - 2 + sin(a) * len;
        if (wave > 0.05) { g.lineWidth = 15 * qs; g.beginPath(); g.moveTo(sxh, top + 2); g.lineTo(hx, hy); g.stroke(); }
        g.beginPath(); g.ellipse(hx, hy, 13 * qs, (wave > 0.05 ? 12 : 9) * qs, 0, 0, TAU); g.fill(); if (wave > 0.3) { g.fillStyle = '#e9b7a0'; g.beginPath(); g.arc(hx, hy, 5.5 * qs, 0, TAU); g.fill(); }
      }
    }

    /* ---- what goes round the near side ---- */
    track(false); train(false); rig(false);
    st.rOn = rideOn && age > RIDE0 + 300 && age < RIDE1 + 500;

    /* ---- the end: stars fountain from the star ---- */
    if (age > FIN0 && age < FIN1 + 1700) for (let j = 0; j < 46; j++) {
      const k = floor((age - FIN0) / 38) - j, b = FIN0 + k * 38, ms = age - b; if (k < 0 || b > FIN1 - 500 || ms > 1700) continue;
      const a = -PI / 2 + (hash(k * 3) - 0.5) * 2.1, v = 380 + 300 * hash(k * 5 + 1), q = ms / 1000;
      A(min(1, (1.7 - q) * 2)); put(g, st.mini[k % 4], cos(a) * v * q, starY + sin(a) * v * q + 560 * q * q, (1.9 - q * 0.4) * (0.7 + 0.6 * hash(k * 11)), k + q * 5 * (k % 2 ? 1 : -1));
    }
    /* and sparkles burst in the dark either side */
    if (fin || (age >= FIN1 && age < FIN1 + 900)) for (let k = 0; k < 9; k++) {
      const ms = age - (FIN0 + 250 + k * 370); if (ms <= 0 || ms > 900) continue;
      const q = ms / 900, d = k % 2 ? 1 : -1, bx = d * (430 + 250 * hash(k * 3 + 2)) * max(sp, 0.55), by = -200 - 400 * hash(k * 7 + 5), R = (70 + 60 * hash(k)) * outE(q);
      for (let j = 0; j < 12; j++) { const a = (j / 12) * TAU + k; A((1 - q) * (0.7 + 0.3 * sin(ms / 40 + j))); put(g, j % 3 ? st.mini[(k + j) % 4] : st.gl, bx + cos(a) * R, by + sin(a) * R + q * q * 40, (1.5 - q * 0.6) * (j % 3 ? 1 : 0.9), a + q * 3); }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  },
  tap(s: Stage, x: number, y: number, age: number, st: TreeSt): boolean {
    const u = st.u, X = (x - st.cx) / u, Y = (y - st.gy) / u;
    if (age > 3300 && hypot(X, Y - STAR_Y) < 64) { st.starAt = age; s.dust(x, y, 16); s.sound('found'); return true; }
    if (st.rOn) for (let i = 0; i < 4; i++) if (hypot(x - st.rp[i * 2], y - st.rp[i * 2 + 1]) < (i ? 80 : 115) * u) { st.leapAt = age; s.dust(x, y, 12); s.sound('jingle'); return true; }
    for (let i = st.gifts.length - 1; i >= 0; i--) { const p = st.gifts[i]; if (age > p.at + 500 && abs(X - p.x) < p.w / 2 + 8 && Y < p.y + 8 && Y > p.y - p.h - 26) { if (age - p.pop > 2500) p.pop = age; s.dust(x, y, 8); s.sound('pop'); return true; } }
    const G1 = st.gifts[1]; if (age > PEEK + 1200 && abs(X - G1.x) < 70 && Y < G1.y - G1.h && Y > G1.y - G1.h - 110) { if (age - st.duckAt > 1400) st.duckAt = age; s.sound('pop'); return true; }
    if (age > 3400 && Y < -70 && Y > TOP && abs(X) < 295 * (Y - TOP + 30) / (-70 - TOP + 30)) { st.tapAt = age; st.tapX = X; st.pat++; s.dust(x, y, 10); s.sound('jingle'); return true; }
    return false;
  },
};

/* ================================================================== *
 * fin-year: the year in lights
 * Drawn in screen px. Every spark's place is worked out from when its shell burst, so nothing is kept from frame to frame.
 * ================================================================== */
/** the ten digits in a 100 x 160 box, as a pen would write them: M move, L line, Q curve, A cx cy rx ry from-angle to-angle (degrees) */
const DIGITS: readonly string[] = [
  'M50 6 A50 80 38 74 -90 -462', 'M22 42 L58 6 L58 154', 'M14 44 A50 44 36 38 180 400 L12 154 L90 154', 'M16 30 A48 44 36 38 200 450 A48 118 40 36 270 520',
  'M68 6 L10 108 L92 108 M68 6 L68 154', 'M84 6 L24 6 L18 72 A46 106 42 44 232 510', 'M80 12 Q22 30 12 108 A50 108 38 42 180 -180', 'M12 6 L90 6 L40 154',
  'M50 78 A50 42 32 36 90 -270 A50 116 38 38 -90 270', 'M88 50 A50 50 38 42 0 -360 Q90 118 42 154',
];
interface Dig { pts: Float32Array[]; cum: Float32Array[]; len: number[]; total: number; span: number }
const AIR = 46;
const parseDigit = (src: string): Dig => {
  const strokes: number[][] = []; let cur: number[] = [];
  for (const m of src.matchAll(/([MLAQ])([^MLAQ]*)/g)) {
    const v = m[2].trim().split(/\s+/).map(Number), x = cur[cur.length - 2] ?? 0, y = cur[cur.length - 1] ?? 0;
    if (m[1] === 'M') { cur = [v[0], v[1]]; strokes.push(cur); }
    else if (m[1] === 'L') { const n = max(1, round(hypot(v[0] - x, v[1] - y) / 9)); for (let i = 1; i <= n; i++) cur.push(x + ((v[0] - x) * i) / n, y + ((v[1] - y) * i) / n); }
    else if (m[1] === 'Q') { for (let i = 1; i <= 14; i++) { const t = i / 14; cur.push((1 - t) * (1 - t) * x + 2 * t * (1 - t) * v[0] + t * t * v[2], (1 - t) * (1 - t) * y + 2 * t * (1 - t) * v[1] + t * t * v[3]); } }
    else { const n = max(2, ceil(abs(v[5] - v[4]) / 7)); for (let i = 1; i <= n; i++) { const a = ((v[4] + ((v[5] - v[4]) * i) / n) * PI) / 180; cur.push(v[0] + v[2] * cos(a), v[1] + v[3] * sin(a)); } }
  }
  const pts = strokes.map((q) => new Float32Array(q)), cum = pts.map((q) => { const c = new Float32Array(q.length / 2); for (let i = 1; i < c.length; i++) c[i] = c[i - 1] + hypot(q[i * 2] - q[i * 2 - 2], q[i * 2 + 1] - q[i * 2 - 1]); return c; });
  const len = cum.map((c) => c[c.length - 1]), total = len.reduce((a, b) => a + b, 0);
  return { pts, cum, len, total, span: total + AIR * (pts.length - 1) };
};
const PEN = { x: 0, y: 0, drawn: 0, air: false };
/** where the pen is after `l` of its road (strokes, and hops through the air between them), and how much is drawn */
const penAt = (D: Dig, l: number): void => {
  let drawn = 0;
  for (let s = 0; s < D.pts.length; s++) {
    const L = D.len[s], q = D.pts[s], c = D.cum[s];
    if (l <= L) { let i = 1; while (i < c.length - 1 && c[i] < l) i++; const f = cl((l - c[i - 1]) / max(1e-6, c[i] - c[i - 1])); PEN.x = q[i * 2 - 2] + (q[i * 2] - q[i * 2 - 2]) * f; PEN.y = q[i * 2 - 1] + (q[i * 2 + 1] - q[i * 2 - 1]) * f; PEN.drawn = drawn + max(0, l); PEN.air = false; return; }
    l -= L; drawn += L;
    if (s < D.pts.length - 1 && l <= AIR) { const b = D.pts[s + 1], f = io(l / AIR); PEN.x = mix(q[q.length - 2], b[0], f); PEN.y = mix(q[q.length - 1], b[1], f) - sin(f * PI) * 20; PEN.drawn = drawn; PEN.air = true; return; }
    l -= AIR;
  }
  const q = D.pts[D.pts.length - 1]; PEN.x = q[q.length - 2]; PEN.y = q[q.length - 1]; PEN.drawn = D.total; PEN.air = false;
};
/** the digit's line as far as it is drawn, as a path */
const trace = (g: G, D: Dig, drawn: number, ox: number, oy: number, sc: number): void => {
  for (let s = 0; s < D.pts.length && drawn > 0; s++) {
    const q = D.pts[s], c = D.cum[s]; g.moveTo(ox + q[0] * sc, oy + q[1] * sc);
    for (let i = 1; i < c.length; i++) {
      if (c[i] <= drawn) { g.lineTo(ox + q[i * 2] * sc, oy + q[i * 2 + 1] * sc); continue; }
      const f = (drawn - c[i - 1]) / max(1e-6, c[i] - c[i - 1]); g.lineTo(ox + (q[i * 2 - 2] + (q[i * 2] - q[i * 2 - 2]) * f) * sc, oy + (q[i * 2 - 1] + (q[i * 2 + 1] - q[i * 2 - 1]) * f) * sc); break;
    }
    drawn -= D.len[s];
  }
};

/* ---------------- fireworks ---------------- */
/** one shell: when and where it bursts, its sparks (each a direction and its own beat), and how they fly: speed, drag, weight, life, tail */
interface Shell { t: number; x: number; y: number; n: number; v: number; drag: number; grav: number; life: number; trail: number; w: number; c: string; d: Float32Array; segs: number; rise: number; x0: number; size: number }
const FIRE = ['#ff6fa3', '#ffd23f', '#5cc8ff', '#7dffa8', '#ff9f43', '#c79bff', '#ff5d5d', '#fff3c4'] as const;
type Kind = 'chrys' | 'ring' | 'willow' | 'cross' | 'heart' | 'star' | 'peony';
const KINDS: readonly Kind[] = ['chrys', 'ring', 'willow', 'cross', 'heart', 'star'];
const shell = (t: number, x: number, y: number, n: number, v: number, drag: number, grav: number, life: number, trail: number, w: number, c: string, size: number, rise = 0, x0 = 0, segs = 1): Shell => ({ t, x, y, n, v, drag, grav, life, trail, w, c, d: new Float32Array(n * 2), segs, rise, x0, size });
/** a shell of a kind, and whatever comes with it (a heart of another colour, the second breaks of a crossette) */
const fire = (out: Shell[], kind: Kind, t: number, x: number, y: number, size: number, ci: number, k: number, rnd: () => number, rise: number): void => {
  const c = FIRE[ci % FIRE.length], c2 = FIRE[(ci + 3) % FIRE.length], z = size * k, x0 = (rnd() - 0.5) * 160 * k;
  const ball = (S: Shell, rim: number): void => { for (let i = 0; i < S.n; i++) { const a = rnd() * TAU, r = sqrt(1 - (rnd() * rim) ** 2) * (0.92 + rnd() * 0.16); S.d[i * 2] = cos(a) * r; S.d[i * 2 + 1] = sin(a) * r; } };
  if (kind === 'chrys') { const S = shell(t, x, y, 78, 800 * z, 2.6, 80 * k, 2000, 0.17, 3.4 * k, c, size, rise, x0); ball(S, 1); out.push(S); const I = shell(t, x, y, 22, 360 * z, 2.6, 60 * k, 1400, 0.12, 3 * k, FIRE[7], 0); ball(I, 1); out.push(I); }
  else if (kind === 'peony') { const S = shell(t, x, y, 50, 560 * z, 3, 80 * k, 1400, 0.13, 3.2 * k, c, size, rise, x0); ball(S, 1); out.push(S); }
  else if (kind === 'willow') { const S = shell(t, x, y, 60, 560 * z, 1.5, 200 * k, 3200, 0.44, 2.8 * k, '#ffcf6b', size, rise, x0, 3); ball(S, 0.9); out.push(S); }
  else if (kind === 'ring') {
    const S = shell(t, x, y, 44, 700 * z, 2.8, 40 * k, 1800, 0.1, 3.8 * k, c, size, rise, x0), tilt = (rnd() - 0.5) * 1.2;
    for (let i = 0; i < S.n; i++) { const a = (i / S.n) * TAU, px = cos(a), py = sin(a) * 0.42; S.d[i * 2] = px * cos(tilt) - py * sin(tilt); S.d[i * 2 + 1] = px * sin(tilt) + py * cos(tilt); }
    out.push(S); const I = shell(t, x, y, 12, 240 * z, 3, 60 * k, 1300, 0.1, 3.2 * k, c2, 0); ball(I, 1); out.push(I);
  } else if (kind === 'heart') {
    const S = shell(t, x, y, 54, 600 * z, 3, 26 * k, 2400, 0.06, 4.2 * k, ci % 2 ? '#ff5d5d' : '#ff6fa3', size, rise, x0);
    for (let i = 0; i < S.n; i++) { const a = (i / S.n) * TAU; S.d[i * 2] = (16 * sin(a) ** 3) / 17; S.d[i * 2 + 1] = -(13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 17; }
    out.push(S);
  } else if (kind === 'star') {
    const S = shell(t, x, y, 50, 620 * z, 3, 26 * k, 2200, 0.06, 4.2 * k, ci % 2 ? '#ffd23f' : '#fff3c4', size, rise, x0);
    for (let i = 0; i < S.n; i++) { const e = floor(i / 5), f = (i % 5) / 5, a0 = -PI / 2 + (e * PI) / 5, a1 = a0 + PI / 5, r0 = e % 2 ? 0.42 : 1, r1 = e % 2 ? 1 : 0.42; S.d[i * 2] = mix(cos(a0) * r0, cos(a1) * r1, f); S.d[i * 2 + 1] = mix(sin(a0) * r0, sin(a1) * r1, f); }
    out.push(S);
  } else {
    const S = shell(t, x, y, 6, 620 * z, 2.4, 50 * k, 540, 0.12, 5 * k, c, size, rise, x0), off = rnd() * TAU, tau = 0.52, a1 = (1 - exp(-2.4 * tau)) / 2.4;
    for (let i = 0; i < 6; i++) {
      const a = off + (i / 6) * TAU; S.d[i * 2] = cos(a); S.d[i * 2 + 1] = sin(a);
      const C = shell(t + 520, x + cos(a) * S.v * a1, y + sin(a) * S.v * a1 + (S.grav * (tau - a1)) / 2.4, 12, 400 * z, 3.2, 60 * k, 1200, 0.1, 3.2 * k, c2, 0);
      for (let j = 0; j < 12; j++) { const b = a + PI / 4 + (j % 4) * (PI / 2), r = 1 - floor(j / 4) * 0.33; C.d[j * 2] = cos(b) * r; C.d[j * 2 + 1] = sin(b) * r; }
      out.push(C);
    }
    out.push(S);
  }
};
const AS = [0, 0, 0, 0], GS = [0, 0, 0, 0];
/** a shell's sparks as they are now: short bright lines, thinning and winking out at the end. Returns how many it drew */
const sparks = (g: G, S: Shell, age: number, fade: number): number => {
  const ms = age - S.t; if (ms <= 0 || ms >= S.life) return 0;
  const tau = ms / 1000, q = ms / S.life, n = S.n, d = S.d, v = S.v, fr = floor(age / 48), out = q > 0.55 ? (q - 0.55) * 10 : 0;
  for (let s = 0; s <= S.segs; s++) { const t2 = max(0, tau - (S.trail * s) / S.segs), e = exp(-S.drag * t2); AS[s] = (1 - e) / S.drag; GS[s] = (S.grav * (t2 - AS[s])) / S.drag; }
  g.strokeStyle = S.c; g.lineWidth = S.w * (1 - 0.35 * q); g.globalAlpha = (1 - q * q * q) * fade; g.beginPath();
  for (let i = 0; i < n; i++) {
    if (out && (i * 7 + fr * 3) % 5 < out) continue; const ux = d[i * 2] * v, uy = d[i * 2 + 1] * v;
    g.moveTo(S.x + ux * AS[S.segs], S.y + uy * AS[S.segs] + GS[S.segs]); for (let s = S.segs - 1; s >= 0; s--) g.lineTo(S.x + ux * AS[s], S.y + uy * AS[s] + GS[s]);
  }
  g.stroke(); g.lineWidth = S.w * 2.6; g.globalAlpha = (1 - q) * 0.17 * fade; g.stroke();
  if (q < 0.7) { /* the hot heads */
    const a0 = AS[0], g0 = GS[0], aT = mix(AS[0], AS[1], 0.3 * S.segs), gT = mix(GS[0], GS[1], 0.3 * S.segs);
    g.strokeStyle = '#fff'; g.lineWidth = S.w * 0.6; g.globalAlpha = (1 - q / 0.7) * 0.9 * fade; g.beginPath();
    for (let i = 0; i < n; i++) { const ux = d[i * 2] * v, uy = d[i * 2 + 1] * v; g.moveTo(S.x + ux * aT, S.y + uy * aT + gT); g.lineTo(S.x + ux * a0, S.y + uy * a0 + g0); }
    g.stroke();
  }
  return n;
};

/* ---------------- the place ---------------- */
interface Lay { w: number; h: number; k: number; tall: boolean; ax0: number; ax1: number; ay0: number; ay1: number; gy: number; ds: number; dx: number[]; dy: number[]; rs: number; rx0: number; rx1: number }
const layout = (s: Stage): Lay => {
  const { w, h, k } = s, tall = w < h * 0.85, ax0 = w * 0.1, ax1 = w * 0.9, ay0 = h * 0.15, ay1 = h * 0.86, aw = ax1 - ax0, ah = ay1 - ay0, dx: number[] = [], dy: number[] = [];
  const d0 = tall ? min((aw * 0.84) / 226, (ah * 0.56) / 348) : min((aw * 0.64) / 466, (ah * 0.42) / 160), ds = d0 > 0.5 ? floor(d0 * 8) / 8 : d0;
  if (tall) { const x = w / 2 - 113 * ds, y = ay0 + ah * 0.37 - 174 * ds; for (let i = 0; i < 4; i++) { dx.push(round(x + (i % 2) * 126 * ds)); dy.push(round(y + floor(i / 2) * 188 * ds)); } }
  else { const x = w / 2 - 233 * ds, y = ay0 + ah * 0.4 - 80 * ds; for (let i = 0; i < 4; i++) { dx.push(round(x + i * 122 * ds)); dy.push(round(y)); } }
  return { w, h, k, tall, ax0, ax1, ay0, ay1, gy: ay1 - 15 * k, ds, dx, dy, rs: (tall ? 1.2 : 1.75) * k, rx0: -90 * k, rx1: tall ? w * 0.64 : w * 0.715 };
};
const SKY_H = 196;
/** how much bigger than its own measures the harbour is painted */
const skyK = (L: Lay): number => L.k * (L.tall ? 1.2 : 1.5);
/** the night harbour, painted once: far hills, a headland with a lighthouse, houses and pines, the water and its boats, the foreshore */
const paintHarbour = (g: G, L: Lay, rnd: () => number, wins: number[]): void => {
  const { w } = L, k = skyK(L), H = SKY_H * k, Y = (v: number): number => H - v * k;
  g.fillStyle = '#1c2f86'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= w + 40; x += 40) g.lineTo(x, Y(96 + 30 * sin(x / (150 * k) + 1) + 16 * sin(x / (61 * k) + 2))); g.lineTo(w, H); g.fill();
  /* the headland: high on the left under the lighthouse, low in the middle, rising again on the right */
  const hill = (x: number): number => 62 + 46 * exp(-(((x / w - 0.13) / 0.14) ** 2)) + 30 * exp(-(((x / w - 0.86) / 0.17) ** 2)) + 6 * sin(x / (90 * k)) + (L.tall ? 10 : 0);
  g.fillStyle = '#0a1340'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, Y(hill(x))); g.lineTo(w, H); g.fill();
  g.strokeStyle = 'rgba(70,100,210,.55)'; g.lineWidth = 1.6 * k; g.beginPath(); for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, Y(hill(x))); g.stroke(); g.fillStyle = '#0a1340';
  /* pines and round gums along the ridge */
  for (let i = 0, n = L.tall ? 7 : 16; i < n; i++) {
    const x = ((i + 0.2 + rnd() * 0.6) / n) * w, b = hill(x) - 3, z = (0.7 + rnd() * 0.6) * k; if (abs(x / w - 0.13) < 0.035) continue;
    if (i % 3) { g.beginPath(); for (let j = 0; j < 4; j++) { const yy = Y(b) - j * 13 * z, hw = (15 - j * 3.2) * z; g.moveTo(x - hw, yy); g.lineTo(x, yy - 22 * z); g.lineTo(x + hw, yy); } g.rect(x - 1.6 * z, Y(b) - 2, 3.2 * z, 6 * k); g.fill(); }
    else { g.beginPath(); g.arc(x, Y(b) - 22 * z, 13 * z, 0, TAU); g.arc(x - 10 * z, Y(b) - 15 * z, 9 * z, 0, TAU); g.arc(x + 11 * z, Y(b) - 16 * z, 10 * z, 0, TAU); g.rect(x - 1.6 * z, Y(b) - 12 * z, 3.2 * z, 14 * z); g.fill(); }
  }
  /* houses, each with a gable and a window or two to light later */
  for (let i = 0, n = L.tall ? 8 : 19; i < n; i++) {
    const x = ((i + 0.15 + rnd() * 0.7) / n) * w, hw = (13 + rnd() * 9) * k, hh = (15 + rnd() * 12) * k, b = Y(hill(x) - 5); if (abs(x / w - 0.13) < 0.045) continue;
    g.fillStyle = i % 2 ? '#0c1648' : '#0e1a52'; g.fillRect(x - hw, b - hh, hw * 2, hh + 8 * k); g.beginPath(); g.moveTo(x - hw - 3 * k, b - hh); g.lineTo(x, b - hh - hw * 0.8); g.lineTo(x + hw + 3 * k, b - hh); g.fill();
    for (let j = 0; j < 2; j++) if (rnd() < 0.85) wins.push(x + (j ? 0.22 : -0.66) * hw, b - hh * 0.74, 6.4 * k, 7.4 * k, rnd() * 30);
  }
  /* the lighthouse */
  { const x = w * 0.13, b = Y(hill(x) - 4), z = k * (L.tall ? 0.8 : 1); g.fillStyle = '#0e1a52'; g.beginPath(); g.moveTo(x - 9 * z, b); g.lineTo(x - 6 * z, b - 62 * z); g.lineTo(x + 6 * z, b - 62 * z); g.lineTo(x + 9 * z, b); g.fill(); g.fillRect(x - 9 * z, b - 66 * z, 18 * z, 4 * z); g.fillRect(x - 6 * z, b - 78 * z, 12 * z, 12 * z); g.beginPath(); g.moveTo(x - 8 * z, b - 78 * z); g.lineTo(x, b - 88 * z); g.lineTo(x + 8 * z, b - 78 * z); g.fill();
    g.fillStyle = '#1c2f7a'; g.fillRect(x - 7.5 * z, b - 26 * z, 15 * z, 7 * z); g.fillRect(x - 6.6 * z, b - 48 * z, 13.2 * z, 7 * z); wins.push(x - 4 * z, b - 76 * z, 8 * z, 8 * z, -1); }
  /* the water, with long pale ripples, and two boats at anchor */
  const wt = g.createLinearGradient(0, Y(52), 0, Y(14)); wt.addColorStop(0, '#183a96'); wt.addColorStop(1, '#0b1c56'); g.fillStyle = wt; g.fillRect(0, Y(52), w, 40 * k);
  g.strokeStyle = 'rgba(160,200,255,.3)'; g.lineWidth = 1.6 * k; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < (L.tall ? 12 : 34); i++) { const x = rnd() * w, y = Y(48 - rnd() * 30), l = (14 + rnd() * 40) * k; g.moveTo(x, y); g.lineTo(x + l, y); } g.stroke();
  for (const fx of L.tall ? [0.72] : [0.38, 0.8]) { const x = w * fx, y = Y(36), z = k; g.fillStyle = '#060c26'; g.beginPath(); g.moveTo(x - 24 * z, y - 6 * z); g.lineTo(x + 26 * z, y - 6 * z); g.lineTo(x + 18 * z, y + 3 * z); g.lineTo(x - 18 * z, y + 3 * z); g.fill(); g.fillRect(x - 1.2 * z, y - 46 * z, 2.4 * z, 40 * z); g.fillStyle = '#1b2a70'; g.beginPath(); g.moveTo(x + 3 * z, y - 44 * z); g.lineTo(x + 3 * z, y - 10 * z); g.lineTo(x + 22 * z, y - 10 * z); g.fill(); wins.push(x - 2 * z, y - 50 * z, 4 * z, 4 * z, -2); }
  /* the foreshore, with a rail */
  g.fillStyle = '#050a22'; g.fillRect(0, Y(15), w, 15 * k + 2); g.fillStyle = '#0c1648'; g.fillRect(0, Y(15), w, 2 * k);
  g.strokeStyle = '#050a22'; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(0, Y(26)); g.lineTo(w, Y(26)); for (let x = 20 * k; x < w; x += 46 * k) { g.moveTo(x, Y(27)); g.lineTo(x, Y(14)); } g.stroke();
};
const paintLantern = (g: G): void => {
  const q = g.createLinearGradient(-15, 0, 15, 0); q.addColorStop(0, '#ff8a3c'); q.addColorStop(0.5, '#ffd27a'); q.addColorStop(1, '#f2672a');
  g.beginPath(); g.moveTo(-10, -22); g.bezierCurveTo(-21, -12, -19, 14, -9, 22); g.lineTo(9, 22); g.bezierCurveTo(19, 14, 21, -12, 10, -22); g.closePath(); g.fillStyle = q; g.fill();
  g.strokeStyle = 'rgba(160,50,10,.55)'; g.lineWidth = 1.4; g.stroke(); g.beginPath(); g.moveTo(-5, -22); g.quadraticCurveTo(-10, 0, -4, 22); g.moveTo(5, -22); g.quadraticCurveTo(10, 0, 4, 22); g.stroke();
  g.fillStyle = '#7a2a12'; g.fillRect(-10, -25, 20, 4); g.fillRect(-9, 21, 18, 3.5); g.fillStyle = 'rgba(255,255,230,.75)'; g.beginPath(); g.ellipse(0, 6, 6, 9, 0, 0, TAU); g.fill();
};

interface YearSt {
  w: number; h: number; L: Lay; sky: Spr; beam: Spr; lamp: Spr; halo: Spr; flash: Spr; gl: Spr; glG: Spr; digs: Dig[]; core: Spr[]; neon: Spr[][]; shells: Shell[]; rain: Float32Array; wins: Float32Array; stars: Float32Array; lant: Float32Array;
  taps: Shell[]; nTap: number; shimAt: number; rnd: () => number;
}
const MS2 = 28000, FADE2 = MS2 - 1200, WRITE0 = 1500, WRITE_STEP = 1950, WRITE_MS = 1700, DONE = WRITE0 + 3 * WRITE_STEP + WRITE_MS, PEAK0 = 21600, PEAK1 = 25700, HOP0 = 700, HOP = 780, HOPS = 26;
const DCOL = ['#ffd23f', '#ff6fa3', '#5cc8ff', '#7dffa8', '#ff9f43', '#c79bff'] as const;
/** [when, kind, across, down (both as parts of the stage), size, colour] */
const SHOW: readonly (readonly [number, Kind, number, number, number, number])[] = [
  [4300, 'peony', 0.06, 0.52, 0.55, 2], [6400, 'peony', 0.95, 0.46, 0.55, 0], [8300, 'peony', 0.08, 0.3, 0.6, 4],
  [10400, 'chrys', 0.15, 0.22, 1, 0], [11500, 'ring', 0.86, 0.2, 1, 2], [12500, 'willow', 0.5, 0.05, 1, 1], [13500, 'cross', 0.11, 0.36, 1, 3], [14300, 'heart', 0.88, 0.3, 1, 0], [15100, 'star', 0.3, 0.06, 1, 1],
  [15900, 'chrys', 0.91, 0.16, 0.9, 4], [16250, 'chrys', 0.08, 0.16, 0.9, 5], [16900, 'ring', 0.68, 0.05, 1, 3], [17400, 'willow', 0.13, 0.12, 0.9, 1], [17650, 'willow', 0.87, 0.12, 0.9, 1],
  [18250, 'heart', 0.5, 0.05, 1.05, 1], [18750, 'star', 0.9, 0.38, 0.9, 0], [19100, 'cross', 0.1, 0.44, 0.9, 4], [19500, 'ring', 0.82, 0.12, 0.9, 0], [19900, 'chrys', 0.5, 0.08, 1.1, 1],
  [20300, 'peony', 0.08, 0.2, 0.75, 2], [20520, 'peony', 0.25, 0.07, 0.75, 0], [20740, 'peony', 0.42, 0.03, 0.75, 3], [20960, 'peony', 0.58, 0.03, 0.75, 4], [21180, 'peony', 0.75, 0.07, 0.75, 5], [21400, 'peony', 0.92, 0.2, 0.75, 6],
  [21800, 'chrys', 0.12, 0.2, 0.95, 1], [22060, 'ring', 0.88, 0.2, 0.95, 0], [22320, 'star', 0.3, 0.05, 0.95, 1], [22580, 'chrys', 0.7, 0.05, 0.95, 2], [22840, 'heart', 0.5, 0.04, 1, 0], [23100, 'willow', 0.07, 0.36, 0.9, 1], [23360, 'chrys', 0.93, 0.38, 0.9, 3],
  [23620, 'cross', 0.2, 0.1, 0.9, 5], [23880, 'ring', 0.8, 0.1, 0.95, 4], [24140, 'chrys', 0.4, 0.03, 1, 6], [24400, 'star', 0.6, 0.03, 0.95, 0], [24660, 'heart', 0.12, 0.3, 0.95, 1], [24920, 'chrys', 0.88, 0.3, 0.95, 2], [25180, 'ring', 0.5, 0.06, 1, 1],
  [25560, 'chrys', 0.2, 0.13, 1.25, 1], [25640, 'chrys', 0.8, 0.13, 1.25, 7], [25720, 'willow', 0.5, 0.04, 1.25, 1],
];
const PARTY = roo('party', '#ffd23f'), RAIN = 230;

const buildYear = (s: Stage): Omit<YearSt, 'taps' | 'nTap' | 'shimAt'> => {
  const L = layout(s), { w, k } = L, q = s.dpr, rnd = rng(20270101), wins: number[] = [];
  const sky = spr(w, SKY_H * skyK(L), 0, 0, q, (g) => paintHarbour(g, L, rnd, wins));
  const beam = spr(300, 80, 0, 40, q * k * 0.5, (g) => { const gr = g.createLinearGradient(0, 0, 300, 0); gr.addColorStop(0, 'rgba(255,244,200,.6)'); gr.addColorStop(1, 'rgba(255,244,200,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -2); g.lineTo(300, -34); g.lineTo(300, 34); g.lineTo(0, 2); g.closePath(); g.fill(); });
  const lamp = spr(46, 56, 23, 28, q * k * 1.2, paintLantern), halo = glow(round(78 * k * (L.tall ? 0.8 : 1)), q, [[0, 'rgba(255,190,90,.7)'], [0.4, 'rgba(255,150,60,.25)'], [1, 'rgba(255,150,60,0)']]);
  const flash = glow(100, q * k * 0.4, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,240,200,.6)'], [1, 'rgba(255,230,160,0)']]);
  const d = new Date(), year = d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear(), digs = String(year).padStart(4, '0').slice(-4).split('').map((c) => parseDigit(DIGITS[Number(c)] ?? DIGITS[0]));
  /* each finished digit, painted once: its white-hot line, and its glow in every colour it can turn */
  const neonLine = (g: G, D: Dig): void => { g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); trace(g, D, D.total, 0, 0, 1); };
  const core = digs.map((D) => spr(144, 204, 22, 22, q * L.ds, (g) => { neonLine(g, D); g.strokeStyle = '#fffbe9'; g.lineWidth = 5; g.stroke(); }));
  const neon = digs.map((D) => DCOL.map((c) => spr(144, 204, 22, 22, q * L.ds, (g) => { neonLine(g, D); g.globalCompositeOperation = 'lighter'; g.strokeStyle = c; g.lineWidth = 34; g.globalAlpha = 0.1; g.stroke(); g.lineWidth = 22; g.globalAlpha = 0.17; g.stroke(); g.lineWidth = 12.5; g.globalAlpha = 0.92; g.stroke(); })));
  const shells: Shell[] = [], aw = L.ax1 - L.ax0, ah = L.ay1 - L.ay0;
  for (const [t, kind, fx, fy, size, ci] of SHOW) fire(shells, kind, t, L.ax0 + fx * aw, L.ay0 + (L.tall ? fy * 1.5 + 0.04 : fy) * ah, size * (L.tall ? 0.8 : 1), ci, k, rnd, kind === 'peony' ? 620 : 900);
  shells.sort((a, b) => a.t - b.t);
  /* the wall of golden rain: where each drop falls, how long its fall takes, and where in its fall it starts */
  const rain = new Float32Array(RAIN * 3); for (let i = 0; i < RAIN; i++) { rain[i * 3] = (i + rnd()) / RAIN; rain[i * 3 + 1] = 1900 + rnd() * 1300; rain[i * 3 + 2] = rnd(); }
  const stars = new Float32Array(44 * 3); for (let i = 0; i < 44; i++) { stars[i * 3] = rnd() * w; stars[i * 3 + 1] = L.ay0 - 20 * k + rnd() * ah * 0.62; stars[i * 3 + 2] = rnd() * TAU; }
  const lant = new Float32Array(9 * 3); for (let i = 0; i < 9; i++) { const side = i % 3; lant[i * 3] = side === 0 ? 0.04 + rnd() * 0.2 : side === 1 ? 0.76 + rnd() * 0.2 : 0.26 + rnd() * 0.48; lant[i * 3 + 1] = 17000 + rnd() * 9000; lant[i * 3 + 2] = (i / 9 + rnd() * 0.08) % 1; }
  return { w: s.w, h: s.h, L, sky, beam, lamp, halo, flash, gl: glint(q * k, '#fff'), glG: glint(q * k, '#ffe27a'), digs, core, neon, shells, rain, wins: new Float32Array(wins), stars, lant, rnd };
};

const year: Act<YearSt> = {
  id: 'fin-year', kind: 'ny', modes: ['show'], stage: true, ms: MS2,
  start(s: Stage): YearSt { s.pic('fin-roo-p', PARTY, 124, 116, 0, -20); return { ...buildYear(s), taps: [], nTap: 0, shimAt: -1e9 }; },
  draw(s: Stage, age: number, st: YearSt): void {
    if (st.w !== s.w || st.h !== s.h) Object.assign(st, buildYear(s));
    const g = s.g, L = st.L, { w, k, ds } = L, fade = io(seg(age, 0, 900)) * (1 - io(seg(age, FADE2, MS2))), A = (a: number): void => { g.globalAlpha = cl(a) * fade; };
    const peak = age >= PEAK0 && age < PEAK1, ah = L.ay1 - L.ay0, sk = skyK(L), skyTop = round(L.ay1 + 6 * k - SKY_H * sk), up = (1 - outE(seg(age, 0, 1200))) * 90 * k;
    g.lineCap = 'round'; g.lineJoin = 'round';

    /* stars, and paper lanterns going up from behind the headland */
    g.fillStyle = '#fff'; for (let i = 0; i < 44; i++) { const tw = 0.5 + 0.5 * sin(age / (500 + (i % 7) * 90) + st.stars[i * 3 + 2]), r = (i % 5 ? 1.2 : 2) * k; A(0.2 + 0.7 * tw); if (i % 11 === 0) put(g, st.gl, st.stars[i * 3], st.stars[i * 3 + 1], 0.3 + 0.25 * tw); else g.fillRect(st.stars[i * 3] - r, st.stars[i * 3 + 1] - r, r * 2, r * 2); }
    for (let i = 0; i < 9; i++) {
      const p = ((age + 4000) / st.lant[i * 3 + 1] + st.lant[i * 3 + 2]) % 1, x = L.ax0 + st.lant[i * 3] * (L.ax1 - L.ax0) + sin(age / 1900 + i * 2.1) * 16 * k, y = skyTop + 120 * k - p * (ah * 0.92), z = (1 + (i % 3) * 0.2) * (L.tall ? 0.8 : 1.15), a = min(1, p * 9) * (1 - io(seg(p, 0.7, 1)));
      g.globalCompositeOperation = 'lighter'; A(a * (0.55 + 0.12 * sin(age / 170 + i * 3))); put(g, st.halo, round(x), round(y)); g.globalCompositeOperation = 'source-over'; A(a); put(g, st.lamp, x, y, k * z * 0.84, sin(age / 1300 + i) * 0.1);
    }

    /* the wall of golden rain, behind everything */
    let live = 0;
    if (age > PEAK0 && age < PEAK0 + 4700) {
      const ms = age - PEAK0, env = io(seg(ms, 0, 700)) * (1 - io(seg(ms, 3700, 4700))), top = L.ay0 - 50 * k, fall = ah * 0.93, tail = 46 * k, fr = floor(age / 60), R = st.rain;
      g.globalCompositeOperation = 'lighter';
      for (let pass = 0; pass < 3; pass++) {
        g.strokeStyle = pass === 2 ? '#fffbe6' : pass ? '#ffd76a' : '#ffb93a'; g.lineWidth = (pass === 2 ? 4.4 : pass ? 3 : 2.2) * k; A(env * (pass === 2 ? 1 : pass ? 0.75 : 0.4)); g.beginPath();
        for (let i = 0; i < RAIN; i++) {
          if (pass === 2 && (i * 5 + fr) % 3 === 0) continue; const p = (ms / R[i * 3 + 1] + R[i * 3 + 2]) % 1, x = L.ax0 - 30 * k + R[i * 3] * (L.ax1 - L.ax0 + 60 * k) + sin(p * 5 + i) * 6 * k, y = top + p * fall;
          g.moveTo(x, y - (pass === 2 ? 0 : pass ? tail * 0.4 : tail * 1.5) * (0.5 + p)); g.lineTo(x, y);
        }
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over'; live += RAIN;
    }

    /* the harbour, its windows coming on one by one, the lighthouse lamp turning */
    A(1); g.drawImage(st.sky.c, 0, skyTop + up, st.sky.w, st.sky.h);
    const W = st.wins; g.fillStyle = '#ffd98a';
    for (let i = 0; i < W.length; i += 5) {
      const ph = W[i + 4], x = W[i], y = W[i + 1] + skyTop + up;
      if (ph === -1) { const c = cos(age / 1500); g.globalCompositeOperation = 'lighter'; A(0.25 + 0.5 * abs(c)); put(g, st.beam, x + W[i + 2] / 2, y + W[i + 3] / 2, k * c * 1.2, -0.05, k * (0.5 + 0.5 * abs(c))); A(0.9); put(g, st.halo, x + W[i + 2] / 2, y + W[i + 3] / 2, 0.45 + 0.16 * abs(c)); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff3c4'; A(1); g.fillRect(x, y, W[i + 2], W[i + 3]); g.fillStyle = '#ffd98a'; continue; }
      if (ph === -2) { A(0.6 + 0.4 * sin(age / 400 + i)); g.fillRect(x, y, W[i + 2], W[i + 3]); continue; }
      const on = seg(age, 500 + ph * 70, 620 + ph * 70); if (on <= 0) continue;
      A(on * ((i / 5) % 4 === 0 ? 0.6 + 0.4 * sin(age / 330 + ph) : 0.92)); g.fillRect(x, y, W[i + 2], W[i + 3]);
    }

    /* the shells: each climbs on a wavering tail, then breaks */
    g.globalCompositeOperation = 'lighter';
    const fireAll = (list: Shell[], cap: number): void => {
      for (const S of list) {
        const ms = age - S.t; if (ms < -S.rise || ms >= S.life) continue;
        if (ms < 0) { /* climbing */
          const pr = 1 + ms / S.rise, at = (p: number, o: { x: number; y: number }): void => { const e = 1 - (1 - cl(p)) ** 2; o.x = S.x + S.x0 * (1 - e) + sin(p * 17 + S.x) * 3 * k * (1 - p); o.y = mix(L.ay1 - 60 * k, S.y, e); };
          g.strokeStyle = '#ffcf6b'; g.lineWidth = 2.6 * k; A(0.55); g.beginPath(); for (let j = 0; j <= 6; j++) { at(pr - 0.2 + j * (0.2 / 6), P0); if (j) g.lineTo(P0.x, P0.y); else g.moveTo(P0.x, P0.y); } g.stroke();
          g.strokeStyle = '#fff'; g.lineWidth = 3.4 * k; A(1); g.beginPath(); at(pr - 0.03, P0); g.moveTo(P0.x, P0.y); at(pr, P0); g.lineTo(P0.x, P0.y); g.stroke();
          A(0.8); put(g, st.gl, P0.x, P0.y, 0.5 + 0.2 * sin(age / 30), age / 90);
          continue;
        }
        if (live + S.n > cap) continue; live += sparks(g, S, age, fade);
        if (S.size > 0 && ms < 220) { A((1 - ms / 220) * 0.7); put(g, st.flash, S.x, S.y, k * S.size * (0.5 + ms / 180)); }
      }
    };
    fireAll(st.shells, 840);
    /* their light on the water */
    for (const S of st.shells) { const ms = age - S.t; if (ms < 0) break; if (S.size <= 0 || ms > 1100) continue; g.strokeStyle = S.c; g.lineWidth = 3 * k; A((1 - ms / 1100) * 0.7); g.beginPath(); for (let j = 0; j < 5; j++) { const yy = skyTop + (SKY_H - 46 + j * 6.5) * sk, hw = (54 - j * 6 + 10 * sin(age / 130 + j * 2)) * k * S.size; g.moveTo(S.x - hw, yy); g.lineTo(S.x + hw, yy); } g.stroke(); }
    g.globalCompositeOperation = 'source-over';

    /* ---- the year, written by a sparkler ---- */
    const shim = age - st.shimAt, pulse = peak ? exp(-((age - PEAK0) % 520) / 170) : 0, done = age - DONE;
    let hx = 0, hy = 0, writing = false;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const D = st.digs[i], t0 = WRITE0 + i * WRITE_STEP, pr = seg(age, t0, t0 + WRITE_MS); if (pr <= 0) continue;
      penAt(D, mix(pr, io(pr), 0.5) * D.span); const drawn = PEN.drawn;
      const sc = ds * (1 + 0.07 * pulse + (done > 0 ? ring(done - i * 70, 0.02, 0.006) * 0.1 : 0) + (shim >= 0 && shim < 1500 ? ring(shim - i * 60, 0.024, 0.005) * 0.08 : 0)), ox = L.dx[i] + 50 * (ds - sc), oy = L.dy[i] + 80 * (ds - sc);
      if (pr < 1) { writing = true; hx = L.dx[i] + PEN.x * ds; hy = L.dy[i] + PEN.y * ds; }
      const ci = peak ? i + floor((age - PEAK0) / 260) : shim >= 0 && shim < 1700 ? i + floor(shim / 95) : i, c = DCOL[ci % DCOL.length], hot = 1 + 0.5 * pulse + (done > 0 && done < 500 ? 1 - done / 500 : 0) + (shim >= 0 && shim < 1700 ? 0.5 : 0);
      if (pr < 1) { /* still being written: the line so far */
        g.beginPath(); trace(g, D, drawn, ox, oy, sc); g.strokeStyle = c;
        g.lineWidth = 34 * sc; A(0.07 * hot); g.stroke(); g.lineWidth = 22 * sc; A(0.12 * hot); g.stroke(); g.lineWidth = 12.5 * sc; A(0.66); g.stroke();
        g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#fffbe9'; g.lineWidth = 5 * sc; A(1); g.stroke(); g.globalCompositeOperation = 'lighter';
      } else { A(min(1, 0.72 * hot + 0.03 * sin(age / 260 + i))); put(g, st.neon[i][ci % DCOL.length], ox, oy, rest(sc, ds, 0.0008)); g.globalCompositeOperation = 'source-over'; A(1); put(g, st.core[i], ox, oy, rest(sc, ds, 0.0008)); g.globalCompositeOperation = 'lighter'; }
      /* glints that run along the finished line */
      if (pr >= 1) for (let j = 0; j < 2; j++) { const slot = floor(age / 210) + j * 17 + i * 5, q = ((age + j * 105) % 210) / 210; penAt(D, hash(slot) * D.span); if (!PEN.air) { A(sin(q * PI) * (0.7 + 0.3 * hot)); put(g, st.gl, ox + PEN.x * sc, oy + PEN.y * sc, (0.45 + 0.3 * hot) * sin(q * PI) * (L.tall ? 0.8 : 1.2), q * 2); } }
    }
    /* embers falling from where the sparkler has just been */
    if (age > WRITE0 && age < DONE + 800) {
      for (let pass = 0; pass < 2; pass++) {
        g.strokeStyle = pass ? '#fff' : '#ffb13d'; g.lineWidth = (pass ? 1.8 : 2.4) * k; A(pass ? 0.95 : 0.8); g.beginPath();
        for (let j = pass; j < 34; j += 1 + pass) {
          const n = floor(age / 22) - j, b = n * 22, ms = age - b, i = floor((b - WRITE0) / WRITE_STEP); if (i < 0 || i > 3 || ms > 700) continue;
          const pr = (b - WRITE0 - i * WRITE_STEP) / WRITE_MS; if (pr > 1) continue; penAt(st.digs[i], mix(pr, io(pr), 0.5) * st.digs[i].span);
          const a = hash(n * 3) * TAU, v = (40 + 230 * hash(n * 5 + 1)) * k, tau = ms / 1000, x = L.dx[i] + PEN.x * ds + cos(a) * v * tau, y = L.dy[i] + PEN.y * ds + sin(a) * v * tau + 420 * k * tau * tau;
          if ((n + floor(age / 40)) % 4 === 0 && ms > 300) continue; g.moveTo(x - cos(a) * v * 0.03, y - (sin(a) * v + 840 * k * tau) * 0.03); g.lineTo(x, y);
        }
        g.stroke();
      }
    }
    if (writing) { /* the spitting head */
      A(0.95); put(g, st.flash, hx, hy, k * (0.55 + 0.12 * sin(age / 23)));
      for (let c = 0; c < 2; c++) { g.strokeStyle = c ? '#fff' : '#ffd23f'; g.lineWidth = (c ? 1.6 : 2.6) * k; A(1); g.beginPath(); for (let j = 0; j < 9; j++) { const a = Math.random() * TAU, l = (16 + Math.random() * 36) * k; g.moveTo(hx + cos(a) * l * 0.3, hy + sin(a) * l * 0.3); g.lineTo(hx + cos(a) * l, hy + sin(a) * l); } g.stroke(); }
      A(1); put(g, st.gl, hx, hy, (1.1 + 0.3 * sin(age / 31)) * (L.tall ? 0.8 : 1.3), age / 120);
    }
    /* the last stroke lands: a ring of glints flies out from the middle of the year */
    if (done > 0 && done < 1000) { const q = done / 1000, mx = (L.dx[0] + L.dx[3] + 100 * ds) / 2, my = (L.dy[0] + L.dy[3] + 160 * ds) / 2, rx = (L.dx[3] - L.dx[0] + 100 * ds) * 0.62, ry = (L.dy[3] - L.dy[0] + 160 * ds) * 0.72; for (let j = 0; j < 22; j++) { const a = (j / 22) * TAU + 0.2; A(1 - q); put(g, j % 2 ? st.gl : st.glG, mx + cos(a) * rx * (0.7 + 0.5 * outE(q)), my + sin(a) * ry * (0.7 + 0.5 * outE(q)), (1.3 - q * 0.6) * (L.tall ? 0.8 : 1.3), a + q * 2); } }
    g.globalCompositeOperation = 'source-over';

    /* ---- the kangaroo: hops in along the foreshore, stops to look up now and then, and at the peak blows its party blower ---- */
    {
      const im = s.pic('fin-roo-p', PARTY, 124, 116, 0, -20), rs = L.rs, t = age - HOP0, c = min(HOPS, floor(t / HOP)), f = c >= HOPS ? 0 : cl(t / HOP - c), step = (L.rx1 - L.rx0) / (HOPS - floor(HOPS / 4)), hopping = c < HOPS && c % 4 !== 3;
      let x = L.rx0 + step * (c - floor(c / 4)), y = 0, rot = 0, sx = 1, sy = 1, blow = 0, wig = 0;
      if (t < 0) x = L.rx0;
      else if (hopping) {
        if (f < 0.2) { const a = sin((f / 0.2) * PI * 0.5); sy = 1 - 0.15 * a; sx = 1 + 0.09 * a; rot = -0.07 * a; }
        else if (f < 0.85) { const a = (f - 0.2) / 0.65; y = -4 * 62 * rs * a * (1 - a); x += step * a; rot = mix(-0.34, 0.27, a); sy = 1 + 0.09 * sin(a * PI); sx = 1 - 0.05 * sin(a * PI); }
        else { const a = (f - 0.85) / 0.15; x += step; sy = 1 - 0.17 * sin(a * PI); sx = 1 + 0.11 * sin(a * PI); rot = 0.27 * (1 - a) * (1 - a); }
      } else if (c < HOPS) { rot = -0.2 * sin(f * PI) ** 0.6; y = -abs(sin(f * TAU)) * 7 * rs * (f > 0.5 ? 1 : 0); }
      else { /* at the peak: lean back, blow, jump for joy, blow again */
        const pt = age - PEAK0 - 250;
        if (pt > -500 && pt < 3 * 1200) { const m = max(0, floor(pt / 1200)), q = pt - m * 1200; blow = q < 0 ? 0 : q < 170 ? back(q / 170) : q < 800 ? 1 : max(0, 1 - ((q - 800) / 220) ** 2); wig = q > 170 && q < 800 ? sin(q / 38) * 0.05 : 0; rot = -0.16 * io(seg(q, -400, 0)) * (q < 800 ? 1 : 1 - seg(q, 800, 1000)) + (q > 0 && q < 170 ? 0.1 * sin((q / 170) * PI) : 0); sy = 1 + (q > 0 && q < 800 ? 0.03 * sin(q / 45) : 0); if (q > 880) { const a = (q - 880) / 320; y = -4 * 46 * rs * a * (1 - a); rot += sin(a * PI) * -0.12; sy = 1 + 0.08 * sin(a * PI); } }
        else { const b = (age % 900) / 900; y = -abs(sin(b * PI)) * 5 * rs; rot = -0.05 + 0.03 * sin(age / 300); }
      }
      const gy = L.gy + up;
      if (hopping && f >= 0.85 && f < 0.99) { const a = (f - 0.85) / 0.15; g.fillStyle = '#9fb4e8'; for (let j = 0; j < 4; j++) { A((1 - a) * 0.5); g.beginPath(); g.arc(x - (20 + j * 14 * a) * rs * (j % 2 ? 1 : -0.6) - 26 * rs, gy - (3 + j * 5 * a) * rs, (5 - a * 2) * rs, 0, TAU); g.fill(); } }
      if (im) { A(1); g.save(); g.translate(x, gy + y); g.rotate(rot); g.scale(rs * sx, rs * sy); g.drawImage(im, -55, -113, 124, 116); g.restore(); }
      if (c >= HOPS && age > PEAK0 - 300 && age < PEAK0 + 250 + 3 * 1200) { /* the blower: a striped tube that shoots out straight and curls back up */
        const cr = cos(rot), sr = sin(rot), mxl = 59 * rs * sx, myl = -68 * rs * sy, mx = x + mxl * cr - myl * sr, my = gy + y + mxl * sr + myl * cr, a = -0.3 + rot + wig, len = 128 * rs, u = cl(blow, 0, 1.15), dxn = cos(a), dyn = sin(a), nx = dyn, ny = -dxn;
        const rc = max(5 * rs, ((1 - min(1, u)) * len) / 7.5), ex = mx + dxn * u * len, ey = my + dyn * u * len, cxx = ex + nx * rc, cyy = ey + ny * rc, th0 = atan2(-ny, -nx), tube = (): void => { g.beginPath(); g.moveTo(mx, my); g.lineTo(ex, ey); const rest = (1 - min(1, u)) * len; for (let j = 1; j <= 16 && rest > 1; j++) { const sl = (rest * j) / 16, r = rc * (1 - 0.55 * (j / 16)), th = th0 - sl / rc; g.lineTo(cxx + cos(th) * r, cyy + sin(th) * r); } };
        A(1); tube(); g.strokeStyle = '#b3204f'; g.lineWidth = 10.5 * rs; g.stroke(); g.strokeStyle = '#ff5d8f'; g.lineWidth = 8 * rs; g.stroke(); g.setLineDash([7 * rs, 9 * rs]); g.lineCap = 'butt'; g.strokeStyle = '#ffd23f'; g.stroke(); g.setLineDash([]); g.lineCap = 'round';
        g.fillStyle = '#fff'; g.beginPath(); g.arc(mx, my, 5 * rs, 0, TAU); g.fill();
        /* paper bits from its end at each toot */
        for (let m = 0; m < 3; m++) { const ms = age - (PEAK0 + 250 + m * 1200 + 150); if (ms <= 0 || ms > 1200) continue; const tau = ms / 1000, tx = mx + cos(-0.3) * len, ty = my + sin(-0.3) * len; for (let j = 0; j < 16; j++) { const b = -0.3 + (hash(m * 40 + j) - 0.5) * 1.5, v = (160 + 330 * hash(m * 9 + j * 3)) * k, px = tx + cos(b) * v * tau * (1 - 0.3 * tau), py = ty + sin(b) * v * tau + 430 * k * tau * tau; A(1 - (ms / 1200) ** 2); g.fillStyle = BRIGHT[(j + m) % 6]; g.save(); g.translate(px, py); g.rotate(tau * 9 + j); g.fillRect(-4 * k, -2.5 * k * cos(tau * 13 + j), 8 * k, 5 * k * cos(tau * 13 + j)); g.restore(); } }
      }
    }

    /* fireworks from a finger, over everything */
    if (st.taps.length) { g.globalCompositeOperation = 'lighter'; fireAll(st.taps, 900); g.globalCompositeOperation = 'source-over'; while (st.taps.length && age - st.taps[0].t > st.taps[0].life + 600) st.taps.shift(); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  },
  tap(s: Stage, x: number, y: number, age: number, st: YearSt): boolean {
    const L = st.L; if (x < L.ax0 || x > L.ax1 || y < L.ay0 || y > L.ay1) return false;
    if (age > WRITE0 + WRITE_MS && x > L.dx[0] - 14 * L.ds && x < L.dx[3] + 114 * L.ds && y > L.dy[0] - 14 * L.ds && y < L.dy[3] + 174 * L.ds) st.shimAt = age;
    if (st.taps.length > 21) st.taps.splice(0, st.taps.length - 21);
    fire(st.taps, st.shimAt === age ? 'peony' : KINDS[st.nTap % KINDS.length], age, x, y, st.shimAt === age ? 0.5 : 0.72, st.nTap * 3 + 1, L.k, st.rnd, 0); st.taps.sort((a, b) => a.t - b.t); st.nTap++;
    s.dust(x, y, 8); s.sound('pop'); return true;
  },
};

export const ACTS: Act<any>[] = [tree, year];
