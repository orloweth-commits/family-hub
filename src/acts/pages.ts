import type { Act, Stage } from './types';
import { quokka, roo, sleigh } from '../partydraw';

/* ------------------------------------------------------------------ *
 * Christmas and New Year: the acts that play round the edges of a page in use (and some in the big show).
 * Every character is a puppet: its parts are separate drawings, each with its joint at 0, 0, turned about that joint.
 * A character's own 0, 0 is the ground between its feet, it faces right, and one unit is one px at k = 1.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
/** a part: its id, its box (x, y, w, h about the joint) and its drawing */
type Bit = readonly [id: string, x: number, y: number, w: number, h: number, svg: string];

/* ---------------- timing ---------------- */
const TAU = Math.PI * 2, { sin, cos, abs, max, min, floor, exp, PI } = Math;
const cl = (x: number, a = 0, b = 1): number => max(a, min(b, x));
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
const blink = (t: number, seed = 0): number => { const m = (t + seed * 811) % 2900; return m < 170 ? abs(m - 85) / 85 : 1; };

/* ---------------- drawing ---------------- */
const put = (s: Stage, b: Bit, x = 0, y = 0, r = 0, sx = 1, sy = sx): void => {
  const i = s.pic(b[0], b[5], b[3], b[4], b[1], b[2]); if (!i) return;
  const g = s.g; g.save(); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); g.drawImage(i, b[1], b[2], b[3], b[4]); g.restore();
};
/** everything `f` draws hangs from a joint at x, y */
const at = (g: G, x: number, y: number, r: number, f: () => void, sx = 1, sy = sx): void => { g.save(); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); f(); g.restore(); };
const warm = (s: Stage, bits: readonly Bit[]): void => { for (const b of bits) s.pic(b[0], b[5], b[3], b[4], b[1], b[2]); };
const INK = '#20130b';
/** a dark eye with a glint, or a lash line when shut (`happy`: curved up) */
const eye = (g: G, x: number, y: number, r: number, open = 1, lx = 0.3, happy = false): void => {
  if (open < 0.22 || happy) { g.strokeStyle = INK; g.lineWidth = max(1.6, r * 0.5); g.lineCap = 'round'; g.beginPath(); if (happy) g.arc(x, y + r * 0.6, r * 1.1, PI * 1.12, PI * 1.88); else g.arc(x, y - r * 0.5, r * 1.1, PI * 0.14, PI * 0.86); g.stroke(); return; }
  g.fillStyle = INK; g.beginPath(); g.ellipse(x, y, r, r * open, 0, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x + r * lx, y - r * 0.35 * open, r * 0.36, 0, TAU); g.fill();
};
/** a big round white eye that can look about: lx, ly from -1 to 1 */
const goggle = (g: G, x: number, y: number, r: number, open = 1, lx = 0, ly = 0): void => {
  g.fillStyle = '#fff'; g.strokeStyle = 'rgba(32,19,11,.55)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y, r, max(0.6, r * open), 0, 0, TAU); g.fill(); g.stroke();
  if (open > 0.3) { g.fillStyle = INK; g.beginPath(); g.ellipse(x + lx * r * 0.42, y + ly * r * 0.42, r * 0.52, r * 0.52 * min(1, open), 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + lx * r * 0.42 + r * 0.16, y + ly * r * 0.42 - r * 0.18, r * 0.17, 0, TAU); g.fill(); }
};
/** a smile (o from 0, closed, to 1, wide open) */
const smile = (g: G, x: number, y: number, w: number, o = 0): void => {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = max(1.6, w * 0.13); g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x, y + w * 0.42, x + w / 2, y);
  if (o > 0.05) { g.quadraticCurveTo(x, y + w * (0.42 + o * 1.25), x - w / 2, y); g.fillStyle = '#7a1f2b'; g.fill(); } g.stroke();
};
const note = (g: G, x: number, y: number, z: number, c: string, two: boolean): void => {
  g.fillStyle = g.strokeStyle = c; g.lineWidth = 2.6 * z; g.lineCap = 'round'; g.beginPath(); g.ellipse(x, y, 5 * z, 3.8 * z, -0.4, 0, TAU); if (two) g.ellipse(x + 15 * z, y - 3 * z, 5 * z, 3.8 * z, -0.4, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(x + 4.4 * z, y - 1); g.lineTo(x + 4.4 * z, y - 19 * z); if (two) { g.lineTo(x + 19.4 * z, y - 22 * z); g.lineTo(x + 19.4 * z, y - 4 * z); } else g.quadraticCurveTo(x + 13 * z, y - 15 * z, x + 11 * z, y - 9 * z); g.stroke();
};
const NOTES = ['#e63946', '#1f9d57', '#3a86ff', '#e08a00'];
/** notes puffing out of a bell at x, y */
const notes = (g: G, t: number, x: number, y: number, seed: number): void => { for (let j = 0; j < 2; j++) { const q = t / 1500 + j / 2 + seed * 0.31, u = q % 1, n = floor(q); g.globalAlpha = min(1, u * 6) * (1 - inE(u)); note(g, x + u * 26 + sin(u * 7 + seed) * 5, y - u * 52, 0.5 + 0.6 * outE(min(1, u * 3)), NOTES[(n + seed * 3 + j) % 4], (n + j) % 2 === 0); } g.globalAlpha = 1; };
/** a sparkler's fizz */
const fizz = (g: G, t: number, x: number, y: number, r: number): void => {
  const f = floor(t / 64); g.lineCap = 'round';
  for (let c = 0; c < 2; c++) { g.strokeStyle = c ? '#ffd23f' : '#ff9f1c'; g.lineWidth = c ? 1.8 : 2.8; g.beginPath(); for (let i = 0; i < 9; i++) { const a = ((f * 37 + i * 101 + c * 53) % 360) / 57.3, l = r * (0.45 + ((f * 13 + i * 29 + c * 7) % 10) / 16); g.moveTo(x + cos(a) * l * 0.3, y + sin(a) * l * 0.3); g.lineTo(x + cos(a) * l, y + sin(a) * l); } g.stroke(); }
  g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(x, y, r * 0.2, 0, TAU); g.fill();
};

/* ---------------- parts that several share ---------------- */
const HAT: Bit = ['pg-hat', -26, -36, 52, 46, `<path d="M-19 1 C-19 -22 -5 -34 9 -31 C18 -28 20 -12 19 1Z" fill="#d7263d"/><path d="M-19 1 C-19 -14 -13 -24 -5 -29 C-10 -18 -9 -8 -8 1Z" fill="#b51d32"/><rect x="-23" y="-5" width="46" height="11.500" rx="5.700" fill="#fff" stroke="#aebfd6" stroke-width="1.400"/>`];
const TIP: Bit = ['pg-tip', -12, -14, 46, 42, `<path d="M-10 -2 C-3 -12 13 -11 21 8 L13 13 C9 6 2 8 -8 9Z" fill="#c42035"/><circle cx="18" cy="15" r="8" fill="#fff" stroke="#aebfd6" stroke-width="1.400"/>`];
/** Santa's hat, its end swinging by `sw` */
const santaHat = (s: Stage, x: number, y: number, r: number, z: number, sw: number): void => at(s.g, x, y, r, () => { put(s, HAT); put(s, TIP, 9, -25, sw); }, z);
const PARTY = (c: string, d: string): Bit => [`pg-party${c.slice(1)}`, -18, -46, 36, 52, `<path d="M-15 3 L0 -36 L15 3 Q0 8 -15 3Z" fill="${c}"/><path d="M-10 -9 L6 -21 M-13 1 L11 -9" stroke="${d}" stroke-width="4" stroke-linecap="round"/><circle cx="0" cy="-37" r="6.500" fill="${d}"/>`];
const PARTY1 = PARTY('#7c3aed', '#ffd23f'), PARTY2 = PARTY('#ff5d8f', '#fff3b0'), PARTY3 = PARTY('#1fa9d6', '#ffd23f');
const box = (x: number, y: number, w: number, h: number, c: string, r: string): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${c}"/><rect x="${x + w * 0.72}" y="${y}" width="${w * 0.28}" height="${h}" rx="3" fill="#000" opacity=".13"/><rect x="${x + w * 0.41}" y="${y}" width="${w * 0.18}" height="${h}" fill="${r}"/><rect x="${x}" y="${y + h * 0.38}" width="${w}" height="${h * 0.15}" fill="${r}"/><path d="M${x + w / 2} ${y} c-${w * 0.42} -${w * 0.4} -${w * 0.44} 0 0 0 c${w * 0.42} -${w * 0.4} ${w * 0.44} 0 0 0" fill="${r}" fill-opacity=".35" stroke="${r}" stroke-width="${max(2, w * 0.09)}"/>`;
const SLEEVE = (c: string): Bit => [`pg-slv${c.slice(1)}`, -10, -10, 20, 42, `<path d="M-7.500 -3 C-8 10 -7 22 -5.500 27 C-1 31 5 30 6.500 26 L8 -2 C6 -9 -6 -9 -7.500 -3Z" fill="${c}"/><path d="M3 -6 C6 -4 8 -2 8 -2 L6.500 26 L2 29Z" fill="#000" opacity=".12"/>`];
const CUFF = (c: string, hand: string): Bit => [`pg-cuf${c.slice(1)}${hand.slice(1)}`, -10, -8, 20, 42, `<path d="M-6.500 -3 L-6 15 H6 L6.500 -3 C5 -8 -5 -8 -6.500 -3Z" fill="${c}"/><rect x="-7.500" y="13" width="15" height="6" rx="2" fill="#ffd23f"/><circle cx="0" cy="24" r="7.500" fill="${hand}" stroke="#000" stroke-opacity=".16"/>`];
/** an arm in two: a at the shoulder and b at the elbow (0 hangs, minus lifts to the front). `f` draws in the hand */
const arm = (s: Stage, up: Bit, lo: Bit, x: number, y: number, a: number, b: number, f?: () => void): void => at(s.g, x, y, a, () => { put(s, up); at(s.g, 0, 25, b, () => { if (f) at(s.g, 0, 24, 0, f); put(s, lo); }); });
const WHITE = '#ffffff', RED = '#d7263d', RSLV = SLEEVE(RED), RCUF = CUFF(RED, WHITE);

/* ---------------- a penguin ---------------- */
const PEN_B: Bit = ['pg-pen', -44, -116, 88, 116, `<path d="M0 -112 C30 -112 36 -84 38 -52 C40 -18 26 -5 0 -5 C-26 -5 -40 -18 -38 -52 C-36 -84 -30 -112 0 -112Z" fill="#2c3d5b" stroke="#8aa3c7" stroke-width="2.400"/><path d="M-30 -84 C-34 -60 -36 -30 -24 -14 C-36 -24 -38 -40 -36 -56Z" fill="#1d2a42"/><path d="M8 -74 C27 -74 33 -56 33 -40 C33 -17 22 -9 6 -9 C-12 -9 -21 -20 -21 -40 C-21 -58 -10 -74 8 -74Z" fill="#fff"/><path d="M-10 -16 C2 -8 22 -10 30 -26 C29 -14 20 -9 6 -9 C-1 -9 -6 -11 -10 -16Z" fill="#dbe6f3"/><ellipse cx="0" cy="-86" rx="13" ry="14" fill="#fff"/><ellipse cx="21" cy="-86" rx="12" ry="14" fill="#fff"/><circle cx="-7" cy="-74" r="5" fill="#ff9aa8" opacity=".75"/><circle cx="30" cy="-74" r="4" fill="#ff9aa8" opacity=".75"/>`];
const PEN_BK: Bit = ['pg-penbk', -4, -12, 34, 26, `<path d="M0 -8 C10 -11 24 -5 27 0 C20 5 8 6 0 4Z" fill="#ff9f1c"/><path d="M0 1 C9 3 18 2 27 0 C20 5 8 7 0 4Z" fill="#d97a06"/>`];
const PEN_W: Bit = ['pg-penw', -14, -8, 28, 56, `<path d="M-8 -4 C-15 14 -12 36 -3 44 C7 36 10 14 8 -3 C5 -9 -6 -9 -8 -4Z" fill="#22314c" stroke="#8aa3c7" stroke-width="1.800"/>`];
const PEN_F: Bit = ['pg-penf', -14, -12, 34, 16, `<path d="M-10 0 C-12 -8 2 -11 9 -7 C18 -5 20 0 15 2 L-7 2Z" fill="#ff9f1c"/><path d="M2 -2 L4 2 M9 -3 L10 2" stroke="#d97a06" stroke-width="1.600"/>`];
const STICK: Bit = ['pg-stick', -4, -4, 8, 36, `<path d="M0 0 V26" stroke="#c98a4b" stroke-width="3.600" stroke-linecap="round"/><circle cx="0" cy="27" r="4" fill="#ffe3b0" stroke="#a86a30"/>`];
const DRUM: Bit = ['pg-drum', -28, -20, 56, 42, `<path d="M-23 -11 V12 C-23 20 23 20 23 12 V-11Z" fill="#e63946"/><path d="M-21 -6 L-11 12 L0 -4 L11 12 L21 -6" stroke="#fff" stroke-width="2.600" fill="none"/><path d="M-24 11 C-22 20 22 20 24 11" stroke="#ffd23f" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-11" rx="24" ry="7.500" fill="#fff8ea" stroke="#ffc21a" stroke-width="4"/>`];
const SCARF = (c: string, d: string): Bit => [`pg-scf${c.slice(1)}`, -34, -12, 68, 50, `<path d="M-28 -4 C-10 6 14 6 30 -4 L30 5 C14 15 -10 15 -28 5Z" fill="${c}"/><path d="M-20 4 L-30 30 L-17 34 L-9 8Z" fill="${c}"/><path d="M-27 22 L-14 26" stroke="${d}" stroke-width="4"/><path d="M-8 3 V12 M10 3 V12 M22 0 V9" stroke="${d}" stroke-width="4"/>`];
const SCF_G = SCARF('#1f9d57', '#ffffff'), SCF_R = SCARF('#e63946', '#ffd23f'), SCF_B = SCARF('#3a86ff', '#ffd23f');
interface Pen { ph: number; drum?: boolean; wings?: [number, number]; hat?: 'santa' | Bit; scarf?: Bit; look?: number; open?: number; mouth?: number; feet?: number; held?: () => void }
const penguin = (s: Stage, t: number, o: Pen): void => {
  const g = s.g, a = sin(o.ph), f = o.feet ?? 1, hit = (p: number): number => max(0, sin(p)) ** 2;
  put(s, PEN_F, -13, -max(0, a) * 11 * f, -max(0, a) * 0.35 * f); put(s, PEN_F, 15, -max(0, -a) * 11 * f, -max(0, -a) * 0.35 * f);
  at(g, 0, 0, a * 0.11 * f, () => {
    const wl = o.drum ? -1.15 + hit(o.ph * 2) * 0.5 : (o.wings?.[0] ?? 0.5 + a * 0.3), wr = o.drum ? -0.85 + hit(o.ph * 2 + PI) * 0.5 : (o.wings?.[1] ?? 0.5 - a * 0.3);
    at(g, 30, -66, o.drum ? wr : -wr, () => { if (o.drum) put(s, STICK, -1, 38, -0.75); put(s, PEN_W, 0, 0, 0, -1, 1); });
    put(s, PEN_B, 0, 0, 0, 1 - abs(a) * 0.02 * f, 1 + abs(a) * 0.03 * f);
    const e = o.open ?? blink(t, o.ph); goggle(g, 3, -88, 7.5, e, o.look ?? 0.6); goggle(g, 21, -88, 7, e, o.look ?? 0.6);
    const m = o.mouth ?? 0; if (m) put(s, PEN_BK, 8, -74, 0.25 * m, 0.8, 0.8); put(s, PEN_BK, 8, -77, -0.3 * m);
    if (o.scarf) put(s, o.scarf, 3, -66, a * 0.05);
    if (o.hat === 'santa') santaHat(s, 3, -104, 0.06, 0.92, 0.2 - sin(o.ph - 0.9) * 0.5); else if (o.hat) put(s, o.hat, 4, -106, 0.08 - a * 0.06, 1.05);
    if (o.drum) { g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.beginPath(); g.moveTo(-24, -70); g.lineTo(0, -34); g.moveTo(34, -66); g.lineTo(38, -34); g.stroke(); put(s, DRUM, 18, -26, 0.05, 1, 1 - hit(o.ph * 2) * 0.05); }
    at(g, -28, -66, wl, () => { if (o.drum) put(s, STICK, 0, 40, -0.85); if (o.held) at(g, -2, 42, 0, o.held); put(s, PEN_W); });
  });
};
const PEN_ALL: readonly Bit[] = [PEN_B, PEN_BK, PEN_W, PEN_F, STICK, DRUM, HAT, TIP];

/* ---------------- a kangaroo on two feet ---------------- */
const R_TAIL: Bit = ['pg-rtail', -98, -16, 112, 62, `<path d="M2 -12 C-18 -4 -36 14 -72 17 C-94 20 -94 34 -74 36 C-42 40 -4 34 10 12Z" fill="#a8683a"/>`];
const R_TH: Bit = ['pg-rth', -22, -20, 44, 64, `<path d="M-17 -8 C-20 14 -8 34 3 39 C14 42 21 31 19 14 C18 -5 8 -17 -4 -17 C-10 -17 -16 -14 -17 -8Z" fill="#b57341"/><path d="M-12 -6 C-14 10 -7 24 2 31" stroke="#c98d59" stroke-width="4" fill="none" stroke-linecap="round"/>`];
const R_SH: Bit = ['pg-rsh', -14, -10, 58, 46, `<path d="M-8 -4 L-9 21 C-9 28 -5 31 2 31 L34 31 C42 31 42 22 33 21 L9 17 L8 -4 C6 -9 -6 -9 -8 -4Z" fill="#a8683a"/><path d="M26 22 L28 30 M33 22 L35 30" stroke="#7d4a26" stroke-width="2"/>`];
const R_BODY: Bit = ['pg-rbody', -42, -96, 84, 118, `<path d="M-30 4 C-37 -30 -20 -70 -4 -86 C6 -94 20 -90 22 -74 C26 -46 36 -20 29 4 C18 21 -20 21 -30 4Z" fill="#c07d49"/><path d="M4 -20 C20 -20 29 -10 27 3 C20 16 4 16 0 6 C-2 -4 -2 -18 4 -20Z" fill="#efd3ad"/><path d="M-26 -30 C-20 -58 -10 -78 -4 -86 C6 -94 20 -90 22 -74 C24 -58 28 -44 30 -28 C14 -16 -12 -16 -26 -30Z" fill="#d7263d"/><path d="M-26 -30 C-20 -58 -10 -78 -4 -86 C-6 -62 -10 -40 -8 -22 C-16 -23 -22 -26 -26 -30Z" fill="#b51d32"/><path d="M2 -66 H20 M2 -54 H23 M1 -42 H26" stroke="#ffd23f" stroke-width="3.600" stroke-linecap="round"/><path d="M-26 -30 C-12 -17 14 -17 30 -28" stroke="#ffd23f" stroke-width="5" fill="none"/>`];
const R_HEAD: Bit = ['pg-rhead', -24, -44, 88, 62, `<path d="M-15 2 C-20 -22 -6 -37 13 -35 C25 -33 34 -23 48 -19 C58 -16 57 -4 46 -2 L18 4 C8 13 -9 14 -15 2Z" fill="#c07d49"/><path d="M26 -12 C36 -18 48 -19 48 -19 C58 -16 57 -4 46 -2 L18 4 C16 -2 20 -9 26 -12Z" fill="#efd3ad"/><ellipse cx="52" cy="-15" rx="5.500" ry="4.500" fill="#2b1a10"/><circle cx="50.500" cy="-16.500" r="1.400" fill="#fff"/><path d="M30 -2 C36 1 42 -1 47 -5" stroke="#8f5630" stroke-width="2.400" fill="none" stroke-linecap="round"/><circle cx="20" cy="-6" r="5" fill="#f08a6a" opacity=".5"/>`];
const R_EAR: Bit = ['pg-rear', -13, -46, 26, 50, `<path d="M-6 2 C-13 -18 -7 -36 1 -43 C10 -34 12 -14 7 2Z" fill="#a8683a"/><path d="M-3 -2 C-7 -18 -3 -30 1 -35 C6 -28 7 -14 4 -2Z" fill="#f3c3b0"/>`];
const SHAKO: Bit = ['pg-shako', -26, -62, 56, 70, `<path d="M2 -36 C-8 -44 -6 -58 4 -60 C16 -58 16 -44 8 -36Z" fill="#fff" stroke="#aebfd6" stroke-width="1.400"/><path d="M-16 0 L-19 -34 C-10 -40 14 -40 22 -34 L18 0Z" fill="#1f7a48"/><path d="M-19 -34 C-10 -40 14 -40 22 -34 C14 -29 -10 -29 -19 -34Z" fill="#2fb06a"/><path d="M-17 -5 C-6 1 10 1 19 -5 L18 3 C8 8 -8 8 -16 3Z" fill="#ffd23f"/><path d="M2 -27 l2.900 5.800 6.400 .9 -4.700 4.600 1.200 6.400 -5.800 -3 -5.800 3 1.200 -6.400 -4.700 -4.600 6.400 -.9z" fill="#ffd23f"/><path d="M12 4 C20 2 27 4 29 8 C22 11 14 11 9 8Z" fill="#14532d"/>`];
const MACE: Bit = ['pg-mace', -14, -62, 28, 116, `<path d="M0 -40 V46" stroke="#a5651f" stroke-width="6" stroke-linecap="round"/><path d="M-3 -30 L3 -20 M-3 -14 L3 -4 M-3 2 L3 12 M-3 18 L3 28" stroke="#ffe08a" stroke-width="3"/><circle cx="0" cy="-47" r="11" fill="#ffd23f" stroke="#c98a00" stroke-width="2"/><path d="M-10 -47 H10 M0 -57 V-37" stroke="#c98a00" stroke-width="1.800"/><circle cx="-4" cy="-51" r="2.600" fill="#fff"/><circle cx="0" cy="48" r="5" fill="#ffd23f"/>`];
interface Roo { ph: number; step?: number; arms: [number, number, number, number]; hat: Bit; head?: number; body?: number; near?: () => void; far?: () => void; happy?: boolean; mouth?: number }
const kanga = (s: Stage, t: number, o: Roo): void => {
  const g = s.g, st = o.step ?? 1, leg = (p: number, x: number): void => { const l = max(0, sin(p)) * st, b = max(0, -sin(p)) * st; at(g, x, -62 - 0, -l * 1.05 + b * 0.3, () => { at(g, 8, 32, l * 1.15 - b * 0.1, () => put(s, R_SH)); put(s, R_TH); }); };
  put(s, R_TAIL, -20, -58, sin(o.ph * 2 - 1) * 0.1 + 0.02); leg(o.ph + PI, 6);
  at(g, 0, -58, (o.body ?? 0) + sin(o.ph * 2) * 0.025 * st, () => {
    arm(s, RSLV, RCUF, 14, -72, o.arms[2], o.arms[3], o.far);
    put(s, R_BODY);
    at(g, 7, -84, (o.head ?? 0) + sin(o.ph * 2 - 0.8) * 0.05, () => {
      const f = sin(o.ph * 2 - 1.6) * 0.12; put(s, R_EAR, -1, -28, -0.5 + f); put(s, R_EAR, 13, -31, 0.2 + f * 0.8, 0.95); put(s, R_HEAD);
      eye(g, 18, -20, 5, blink(t, 2), 0.3, o.happy); if (o.mouth) smile(g, 38, -4, 13, o.mouth); put(s, o.hat, 3, -31, -0.1 + f * 0.25, 0.92);
    });
  });
  leg(o.ph, -8);
  at(g, 0, -58, (o.body ?? 0) + sin(o.ph * 2) * 0.025 * st, () => arm(s, RSLV, RCUF, -4, -70, o.arms[0], o.arms[1], o.near));
};
const ROO_ALL: readonly Bit[] = [R_TAIL, R_TH, R_SH, R_BODY, R_HEAD, R_EAR, RSLV, RCUF];

/* ---------------- the band: a koala, a platypus and an echidna in coats ---------------- */
const BOOT: Bit = ['pg-boot', -12, -8, 32, 38, `<path d="M-7.500 -4 L-7.500 27 L15 27 C18 19 9 17 7.500 13 L7.500 -4Z" fill="#2c3d5b" stroke="#8aa3c7" stroke-width="1.600"/>`];
const COAT = (c: string): Bit => [`pg-coat${c.slice(1)}`, -30, -54, 60, 66, `<path d="M-25 3 C-28 -20 -21 -46 0 -48 C21 -46 28 -20 25 3 C14 10 -14 10 -25 3Z" fill="${c}"/><path d="M-25 3 C-28 -20 -21 -46 0 -48 C-12 -36 -14 -14 -12 7 C-18 6 -22 5 -25 3Z" fill="#000" opacity=".15"/><path d="M-15 -40 L18 2 M17 -40 L-14 4" stroke="#fff" stroke-width="5"/><circle cx="2" cy="-19" r="5" fill="#ffd23f" stroke="#c98a00"/><path d="M-25 1 C-12 9 12 9 25 1" stroke="#ffd23f" stroke-width="4" fill="none"/>`];
const K_HEAD: Bit = ['pg-khead', -36, -54, 72, 60, `<path d="M-31 -24 C-31 -44 -16 -52 0 -52 C16 -52 31 -44 31 -24 C31 -6 16 3 0 3 C-16 3 -31 -6 -31 -24Z" fill="#9aa7b5"/><path d="M-20 -8 C-12 1 12 1 20 -8 C16 2 8 3 0 3 C-8 3 -16 2 -20 -8Z" fill="#e8edf2"/><path d="M-9 -23 C-9 -36 9 -36 9 -23 C9 -13 5 -9 0 -9 C-5 -9 -9 -13 -9 -23Z" fill="#2b2f38"/><ellipse cx="-3" cy="-27" rx="2.600" ry="4" fill="#fff" opacity=".5"/><circle cx="-22" cy="-14" r="5" fill="#ff9aa8" opacity=".6"/><circle cx="22" cy="-14" r="5" fill="#ff9aa8" opacity=".6"/>`];
const K_EAR: Bit = ['pg-kear', -24, -28, 44, 44, `<path d="M4 8 C-12 14 -23 2 -21 -11 C-19 -25 -4 -29 6 -22 C16 -16 16 2 4 8Z" fill="#8593a3"/><path d="M1 3 C-9 6 -16 -1 -14 -10 C-12 -18 -3 -20 3 -15 C9 -11 9 0 1 3Z" fill="#f6d9dc"/><path d="M-14 -4 l-6 3 M-10 2 l-4 6 M-3 5 l-1 6" stroke="#e8edf2" stroke-width="3" stroke-linecap="round"/>`];
const koalaHead = (s: Stage, t: number, o: { open: number; ear: number; mouth?: number; happy?: boolean; look?: number }): void => {
  const g = s.g; put(s, K_EAR, -23, -38, -o.ear); put(s, K_EAR, 23, -38, o.ear, -1, 1); put(s, K_HEAD);
  if (o.open > 1.05) { goggle(g, -14, -31, 5 * o.open, 1, o.look ?? 0); goggle(g, 14, -31, 5 * o.open, 1, o.look ?? 0); } else { eye(g, -14 + (o.look ?? 0) * 2, -30, 4.6, o.open, 0.3 + (o.look ?? 0) * 0.3, o.happy); eye(g, 14 + (o.look ?? 0) * 2, -30, 4.6, o.open, 0.3 + (o.look ?? 0) * 0.3, o.happy); }
  if (o.mouth !== undefined) smile(g, 0, -6, 13, o.mouth);
};
const PL_HEAD: Bit = ['pg-plhead', -32, -52, 92, 60, `<path d="M-28 -20 C-28 -40 -14 -49 2 -49 C20 -48 28 -36 27 -22 C26 -6 14 3 -2 3 C-18 3 -28 -4 -28 -20Z" fill="#8a5a3b"/><path d="M14 -27 C32 -33 53 -28 55 -19 C56 -9 32 -3 13 -8Z" fill="#5c6b80"/><path d="M14 -16 C28 -12 44 -12 55 -19 C56 -9 32 -3 13 -8Z" fill="#46536a"/><circle cx="46" cy="-23" r="1.600" fill="#2b3444"/><path d="M-20 -6 C-12 2 6 2 14 -5" stroke="#b98560" stroke-width="5" stroke-linecap="round" fill="none"/>`];
const E_HEAD: Bit = ['pg-ehead', -46, -68, 100, 90, `<path d="M-30 18 L-42 8 L-32 2 L-45 -10 L-33 -14 L-43 -28 L-30 -29 L-35 -45 L-21 -41 L-20 -58 L-8 -48 L0 -64 L7 -48 L18 -56 L17 -38 L20 -10 L0 14Z" fill="#54412f"/><path d="M-33 -14 L-43 -28 M-30 -29 L-35 -45 M-20 -40 L-20 -56 M-6 -46 L0 -62 M-32 2 L-44 -10" stroke="#f0d9a8" stroke-width="3" stroke-linecap="round"/><path d="M-12 -22 C-10 -38 8 -42 18 -32 C26 -24 40 -20 48 -16 C52 -13 50 -8 46 -8 C34 -8 24 0 10 2 C-4 3 -14 -8 -12 -22Z" fill="#d6a574"/><ellipse cx="48" cy="-13" rx="4" ry="3.600" fill="#2b1a10"/><circle cx="12" cy="-10" r="4.600" fill="#f08a6a" opacity=".55"/>`];
const TRUMPET: Bit = ['pg-trump', -6, -22, 80, 44, `<path d="M0 0 H52" stroke="#b97f00" stroke-width="7" stroke-linecap="round"/><path d="M0 -1 H52" stroke="#ffd23f" stroke-width="4.600" stroke-linecap="round"/><rect x="14" y="-9" width="28" height="18" rx="9" fill="none" stroke="#b97f00" stroke-width="5.400"/><rect x="14" y="-9" width="28" height="18" rx="9" fill="none" stroke="#ffd23f" stroke-width="3"/><path d="M20 -14 V8 M28 -14 V8 M36 -14 V8" stroke="#e0a400" stroke-width="5" stroke-linecap="round"/><path d="M48 -3 C56 -5 62 -10 66 -18 C71 -12 71 12 66 18 C62 10 56 5 48 3Z" fill="#ffd23f" stroke="#b97f00" stroke-width="1.800"/>`];
const CLARI: Bit = ['pg-clari', -6, -14, 78, 28, `<path d="M0 0 H56" stroke="#8aa3c7" stroke-width="9" stroke-linecap="round"/><path d="M0 0 H56" stroke="#1e2836" stroke-width="6.600" stroke-linecap="round"/><path d="M54 -4 C62 -5 66 -9 69 -11 V11 C66 9 62 5 54 4Z" fill="#1e2836" stroke="#8aa3c7" stroke-width="1.600"/><path d="M14 -4 V4 M24 -4 V4 M34 -4 V4 M44 -4 V4" stroke="#e8eef6" stroke-width="3" stroke-linecap="round"/>`];
const TUBA_B: Bit = ['pg-tubab', -46, -46, 92, 84, `<path d="M-30 30 C-44 -4 -30 -34 -8 -40" stroke="#b97f00" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M-30 30 C-44 -4 -30 -34 -8 -40" stroke="#ffc21a" stroke-width="9" fill="none" stroke-linecap="round"/>`];
const TUBA_F: Bit = ['pg-tubaf', -40, -40, 80, 76, `<path d="M-30 -18 C-34 14 -10 32 10 26 C32 18 32 -10 18 -26" stroke="#b97f00" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M-30 -18 C-34 14 -10 32 10 26 C32 18 32 -10 18 -26" stroke="#ffd23f" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M-26 0 C-22 16 -8 26 4 24" stroke="#fff3b0" stroke-width="3" fill="none" stroke-linecap="round"/>`];
const BELL: Bit = ['pg-bell', -10, -36, 50, 72, `<path d="M-6 -7 C6 -9 14 -18 18 -32 C36 -26 36 26 18 32 C14 18 6 9 -6 7Z" fill="#ffc21a" stroke="#b97f00" stroke-width="2"/><ellipse cx="21" cy="0" rx="12" ry="32" fill="#ffe08a" stroke="#b97f00" stroke-width="2.400"/><ellipse cx="22" cy="0" rx="6.500" ry="20" fill="#a86a00"/>`];
const COAT_B = COAT('#2563c9'), COAT_G = COAT('#1f8a4c'), COAT_R = COAT('#d7263d');
const S_B = SLEEVE('#1d4fa3'), S_G = SLEEVE('#17703c'), S_R = SLEEVE('#b51d32');
type Player = 'koala' | 'platypus' | 'echidna';
const PL: Record<Player, { coat: Bit; slv: Bit; cuf: Bit }> = { koala: { coat: COAT_B, slv: S_B, cuf: CUFF('#1d4fa3', '#8593a3') }, platypus: { coat: COAT_G, slv: S_G, cuf: CUFF('#17703c', '#8a5a3b') }, echidna: { coat: COAT_R, slv: S_R, cuf: CUFF('#b51d32', '#d6a574') } };
const player = (s: Stage, t: number, who: Player, ph: number): void => {
  const g = s.g, p = PL[who], a = sin(ph), toot = max(0, sin(ph * 2)) ** 2, l = max(0, a), l2 = max(0, -a);
  put(s, BOOT, 9, -27 - l2 * 9, -l2 * 0.5); put(s, BOOT, -9, -27 - l * 9, -l * 0.5);
  at(g, 0, -27 - abs(a) * 4, a * 0.06, () => {
    if (who === 'echidna') { put(s, TUBA_B, -2, -58); put(s, BELL, -8, -98, -0.12 + toot * 0.05, 1 + toot * 0.1); }
    put(s, p.coat, 0, 0, 0, 1 + toot * 0.05, 1 - toot * 0.03);
    at(g, 0, -45, -0.08 + a * 0.06 - toot * 0.05, () => {
      if (who === 'koala') { koalaHead(s, t, { open: blink(t, 1), ear: a * 0.14 }); at(g, 6, -5, -0.16 - toot * 0.16, () => put(s, TRUMPET, 0, 0, 0, 1 + toot * 0.07, 1)); }
      else if (who === 'platypus') { put(s, PL_HEAD); santaHat(s, -4, -43, -0.12, 0.86, 0.1 - a * 0.4); goggle(g, 6, -33, 6, blink(t, 3), 0.6); at(g, 46, -12, 0.75 + a * 0.12, () => put(s, CLARI)); }
      else { put(s, E_HEAD); eye(g, 12, -23, 4.4, blink(t, 4), 0.3); }
    });
    if (who === 'echidna') { put(s, TUBA_F, 0, -26, 0, 1 + toot * 0.04); arm(s, p.slv, p.cuf, -14, -36, -0.5, -1.2); }
    else if (who === 'koala') arm(s, p.slv, p.cuf, -14, -36, -0.55 - toot * 0.12, -1.75); else arm(s, p.slv, p.cuf, -10, -36, -0.6, -1.5 + a * 0.12);
  });
  if (who === 'koala') notes(g, t, 72, -88, 1); else if (who === 'echidna') notes(g, t, 22, -112, 2); else notes(g, t, 84, -38, 3);
};
const BAND_ALL: readonly Bit[] = [BOOT, K_HEAD, K_EAR, PL_HEAD, E_HEAD, TRUMPET, CLARI, TUBA_B, TUBA_F, BELL, ...Object.values(PL).flatMap((p) => [p.coat, p.slv, p.cuf])];

/* ---------------- an emu dressed as a Christmas tree ---------------- */
const tinsel = (pts: readonly [number, number][], c: string, c2: string, r: number): string => pts.map(([x, y], i) => `<path d="${Array.from({ length: 9 }, (_, j) => { const a = (j / 9) * 6.283 + i, R = r * (j % 2 ? 1 : 0.72); return `M${x} ${y} L${(x + Math.cos(a) * R).toFixed(1)} ${(y + Math.sin(a) * R).toFixed(1)}`; }).join(' ')}" stroke="${i % 2 ? c : c2}" stroke-width="2.600" stroke-linecap="round"/>`).join('');
const swag = (x0: number, y0: number, x1: number, y1: number, d: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [+(x0 + (x1 - x0) * u).toFixed(1), +(y0 + (y1 - y0) * u + 4 * d * u * (1 - u)).toFixed(1)]; });
const bob = (x: number, y: number, c: string, r = 5.5): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.3}" fill="#fff" opacity=".85"/>`;
const EM_BODY: Bit = ['pg-embody', -66, -44, 118, 92, `<path d="M-58 14 C-66 -6 -46 -34 -8 -36 C26 -38 46 -20 44 0 C42 22 18 34 -10 34 L-16 44 L-22 33 L-32 42 L-34 29 L-48 36 L-46 23 L-62 26Z" fill="#7a6350"/><path d="M-44 0 q-8 8 -8 18 M-28 -12 q-10 14 -8 30 M-8 -18 q-8 18 -4 36 M12 -18 q-4 16 0 32 M28 -10 q-2 10 0 20" stroke="#5e4a3a" stroke-width="4" stroke-linecap="round" fill="none"/>${tinsel(swag(-54, -4, 38, -16, 14, 15), '#ffd23f', '#ff9f1c', 8)}${tinsel(swag(-46, 18, 40, 6, 12, 13), '#2fb06a', '#7dffa8', 7)}${bob(-36, 8, '#e63946')}${bob(-10, 14, '#3a86ff')}${bob(18, 9, '#e63946')}${bob(-22, 32, '#ffd23f')}${bob(8, 32, '#ff5d8f')}`];
const EM_NECK: Bit = ['pg-emneck', -20, -76, 44, 92, `<path d="M-15 8 C-10 -18 -8 -44 0 -68 L14 -66 C12 -44 14 -16 14 8 C6 16 -10 16 -15 8Z" fill="#8fb0c9"/><path d="M-15 8 C-12 -8 -10 -18 -8 -28 C-2 -20 8 -20 14 -14 L14 8 C6 16 -10 16 -15 8Z" fill="#7a6350"/>${tinsel(swag(-11, -22, 15, -30, 4, 4), '#e63946', '#ff8a94', 7)}${tinsel(swag(-6, -46, 14, -52, 3, 3), '#ffd23f', '#ff9f1c', 6)}`];
const EM_HEAD: Bit = ['pg-emhead', -28, -42, 78, 60, `<path d="M-10 -16 L-24 -28 L-11 -26 L-16 -40 L-3 -29 L3 -41 L8 -27 L18 -34 L14 -18Z" fill="#2f2620"/><ellipse cx="4" cy="-9" rx="18" ry="16" fill="#8fb0c9"/><path d="M16 -15 C28 -16 42 -10 46 -3 C36 3 24 4 15 2Z" fill="#3f3a3a"/><path d="M16 -4 C26 -3 36 -3 46 -3 C36 3 24 4 15 2Z" fill="#5c5555"/>`];
const EM_TH: Bit = ['pg-emth', -14, -12, 28, 52, `<path d="M-12 -4 C-12 12 -6 30 -3 38 L5 38 C9 28 13 10 12 -4 C10 -14 -10 -14 -12 -4Z" fill="#6b5545"/>`];
const EM_SH: Bit = ['pg-emsh', -14, -6, 44, 54, `<path d="M0 0 L-2 40" stroke="#8d7f70" stroke-width="7" stroke-linecap="round"/><path d="M-4 42 H22 M-2 41 L14 35" stroke="#8d7f70" stroke-width="6" stroke-linecap="round"/>`];
const emu = (s: Stage, t: number, ph: number): void => {
  const g = s.g, b = abs(sin(ph)), leg = (p: number, x: number): void => { const l = max(0, sin(p)), q = max(0, -sin(p)); at(g, x, -82 - b * 3, -l * 0.95 + q * 0.35, () => { at(g, 1, 36, l * 1.35 - q * 0.05, () => put(s, EM_SH)); put(s, EM_TH); }); };
  leg(ph + PI, 6);
  at(g, 0, -104 - b * 5, sin(ph * 2) * 0.03, () => {
    const th = sin(ph * 2 - 0.4); at(g, 32, -14, 0.24 + th * 0.17, () => { put(s, EM_NECK); at(g, 7, -66, -0.24 - th * 0.17 + sin(t / 900) * 0.12, () => { put(s, EM_HEAD); goggle(g, 0, -13, 7.5, blink(t, 5), sin(t / 700)); goggle(g, 14, -14, 7, blink(t, 5), sin(t / 700)); g.strokeStyle = INK; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-6, -19); g.lineTo(-9, -24); g.moveTo(-1, -21); g.lineTo(-2, -26); g.moveTo(17, -21); g.lineTo(19, -26); g.stroke(); put(s, STAR, 4, -38, 0.1 - th * 0.14, 0.62); }); });
    put(s, EM_BODY, 0, 0, 0, 1, 1 + b * 0.03);
  });
  leg(ph, -10);
};
const STAR: Bit = ['pg-star', -30, -32, 60, 60, `<path d="M0 -28 L8 -9 L28 -8 L13 5 L18 25 L0 14 L-18 25 L-13 5 L-28 -8 L-8 -9Z" fill="#ffd23f" stroke="#d99a00" stroke-width="2.600" stroke-linejoin="round"/><path d="M0 -20 L4 -6 L-6 -5Z" fill="#fff6c8"/>`];
const EMU_ALL: readonly Bit[] = [EM_BODY, EM_NECK, EM_HEAD, EM_TH, EM_SH, STAR];

/* ---------------- a wombat and its cart ---------------- */
const W_BODY: Bit = ['pg-wbody', -66, -80, 128, 74, `<path d="M-60 -34 C-62 -62 -40 -76 -8 -76 C28 -76 54 -64 56 -40 C58 -18 42 -10 0 -10 C-42 -10 -58 -14 -60 -34Z" fill="#8f7766"/><path d="M-58 -26 C-50 -16 -20 -16 0 -16 C30 -16 50 -18 56 -34 C56 -16 40 -10 0 -10 C-40 -10 -56 -14 -58 -26Z" fill="#755f50"/><path d="M-6 -77 C4 -56 4 -30 -2 -10 L12 -10 C18 -30 18 -56 8 -76Z" fill="#d7263d"/><circle cx="9" cy="-42" r="6" fill="#ffd23f" stroke="#c98a00"/>`];
const W_LEG: Bit = ['pg-wleg', -14, -10, 30, 34, `<path d="M-11 -6 L-10 16 C-10 21 13 21 13 15 L10 -6Z" fill="#6b5648"/><path d="M4 14 v5 M9 14 v5" stroke="#4a3a30" stroke-width="2"/>`];
const W_HEAD: Bit = ['pg-whead', -26, -44, 66, 66, `<path d="M-14 -26 C-22 -42 -4 -42 -1 -30Z M12 -30 C16 -43 32 -38 26 -24Z" fill="#6b5648"/><path d="M-20 -8 C-20 -28 -6 -34 10 -33 C28 -32 36 -20 36 -4 C36 12 24 18 8 18 C-12 18 -20 8 -20 -8Z" fill="#9c8472"/><path d="M10 0 C10 -9 32 -9 33 0 C33 8 26 10 21 10 C16 10 10 7 10 0Z" fill="#3b2d26"/><ellipse cx="17" cy="-2" rx="2.600" ry="1.800" fill="#fff" opacity=".6"/><circle cx="0" cy="4" r="5" fill="#ff9a8a" opacity=".55"/>`];
const ANTLER: Bit = ['pg-antler', -36, -40, 72, 44, `<g stroke="#8a5628" stroke-width="5" stroke-linecap="round" fill="none"><path d="M-10 0 C-12 -14 -20 -22 -28 -28 M-15 -12 C-22 -10 -26 -12 -30 -14 M-20 -21 C-19 -28 -20 -32 -21 -35"/><path d="M10 0 C12 -14 20 -22 28 -28 M15 -12 C22 -10 26 -12 30 -14 M20 -21 C19 -28 20 -32 21 -35"/></g><path d="M-18 2 C-8 -6 8 -6 18 2" stroke="#e63946" stroke-width="5" fill="none" stroke-linecap="round"/>`];
const CART: Bit = ['pg-cart', -84, -150, 168, 136, `${box(-62, -98, 46, 42, '#2a9d8f', '#ffd23f')}${box(-12, -112, 50, 56, '#3a86ff', '#ffffff')}${box(42, -88, 30, 32, '#ffd23f', '#e63946')}<path d="M-78 -62 H78 L70 -24 C40 -16 -40 -16 -70 -24Z" fill="#d7263d"/><path d="M-78 -62 H78 L76 -52 H-76Z" fill="#ffd23f"/><path d="M-68 -34 C-40 -26 40 -26 68 -34" stroke="#fff" stroke-width="4" fill="none"/>`];
const WHEEL: Bit = ['pg-wheel', -24, -24, 48, 48, `<circle r="19" fill="#fff3d0" stroke="#7a4a22" stroke-width="6"/><path d="M-17 0 H17 M0 -17 V17 M-12 -12 L12 12 M12 -12 L-12 12" stroke="#a86a30" stroke-width="3.600"/><circle r="5" fill="#ffd23f" stroke="#7a4a22" stroke-width="2"/>`];
const QUO: Bit = ['pg-quokka', -14, -22, 168, 146, quokka];
const wombat = (s: Stage, t: number, ph: number): void => {
  const g = s.g, b = sin(ph * 2) * 2; [[-34, 0], [34, PI], [-44, PI], [24, 0]].forEach(([x, p]) => { const l = max(0, sin(ph + p)); put(s, W_LEG, x, -20 - l * 8, -l * 0.55 + max(0, -sin(ph + p)) * 0.3); });
  put(s, W_BODY, 0, b, sin(ph) * 0.02); at(g, 50, -52 + b * 1.4, 0.06 + sin(ph * 2 - 0.7) * 0.06, () => { put(s, ANTLER, 5, -31, sin(ph * 2 - 1.4) * 0.09); put(s, W_HEAD); eye(g, -1, -11, 4.4, blink(t, 6)); eye(g, 22, -13, 4.4, blink(t, 6)); smile(g, 21, 11, 11); });
};
const cart = (s: Stage, t: number, roll: number, jolt: number): void => {
  const b = abs(sin(roll * 2.3)) * 2.5 + jolt * 9, tilt = -jolt * 0.12;
  at(s.g, 0, -b, tilt, () => { put(s, QUO, -46, -186 - jolt * 30 + sin(t / 260) * 3, sin(t / 380) * 0.07, 0.62); put(s, CART, 0, 0, 0, 1, 1); });
  put(s, WHEEL, -44, -22, roll); put(s, WHEEL, 44, -22, roll);
};
const WOM_ALL: readonly Bit[] = [W_BODY, W_LEG, W_HEAD, ANTLER, CART, WHEEL, QUO];


/* ---------------- stagecraft that every act shares ---------------- */
/** what an act keeps: which way round it plays, the last touch (when and where, in its own space) and the age at which its drawings were all in */
interface Dir { flip: boolean; hit: number; hx: number; hy: number; t0: number }
const dir = (): Dir => ({ flip: Math.random() < 0.5, hit: -1e9, hx: 0, hy: 0, t0: -1 });
/** an act waits (a little over a second at most) until every drawing it uses has loaded, so nothing is seen half drawn. Gives the act's own clock, or -1 while it waits */
const cue = (s: Stage, st: { t0: number }, age: number, bits: readonly Bit[]): number => {
  if (st.t0 < 0) { if (age < 1300 && !bits.every((b) => s.pic(b[0], b[5], b[3], b[4], b[1], b[2]))) return -1; st.t0 = age; }
  return age - st.t0;
};
/** the floor's own space: units of k, 0 at the left (or mirrored) and at the floor. Gives the width in those units */
let FK = 1, FUP = 9, FFLIP = false;
const floorOf = (s: Stage, flip: boolean, z = 1, up = 9): number => { const g = s.g, k = s.k * z; FK = k; FUP = up; FFLIP = flip; if (flip) { g.translate(s.w, 0); g.scale(-1, 1); } g.translate(0, s.h - up * s.k); g.scale(k, k); return s.w / k; };
/** gold dust at a place in the floor's space */
const gold = (s: Stage, X: number, Y: number, n: number): void => s.dust(FFLIP ? s.w - X * FK : X * FK, s.h - FUP * s.k + Y * FK, n);
/** for trails: once every 64 ms, which is every other frame at 30 frames a second (and every fourth at 60) */
const beat = (t: number, s: Stage): boolean => t % 64 < s.dt * 1000;
/** half the width of 'now' in ms: a moment that is caught once, whatever the frame rate (17 at 30 frames a second) */
const half = (s: Stage): number => s.dt * 510;
/** from 0 to 1 over the `ms` after `a`, and -1 outside */
const since = (t: number, a: number, ms: number): number => (t >= a && t < a + ms ? (t - a) / ms : -1);
/** a jump over u from 0 to 1: a crouch, up and over, and a squash on landing. LEAP[0] is the height (0 to 1), LEAP[1] the stretch (minus: squashed) */
const LEAP = [0, 0];
const leap = (u: number): number[] => {
  if (u <= 0 || u >= 1) { LEAP[0] = LEAP[1] = 0; } else if (u < 0.16) { LEAP[0] = 0; LEAP[1] = -sin((u / 0.16) * PI) * 0.17; } else if (u < 0.8) { const v = (u - 0.16) / 0.64; LEAP[0] = sin(v * PI); LEAP[1] = cos(v * PI) ** 2 * 0.11; } else { LEAP[0] = 0; LEAP[1] = -sin(((u - 0.8) / 0.2) * PI) * 0.15; }
  return LEAP;
};
/** a puff of snow kicked up at x, y as u goes from 0 to 1 */
const puff = (g: G, x: number, y: number, u: number, r = 1): void => {
  if (u <= 0 || u >= 1) return; const a = g.globalAlpha, d = outE(u); g.fillStyle = '#fff'; g.strokeStyle = '#a9bfda'; g.lineWidth = 1.6; g.globalAlpha = a * (1 - u * u);
  for (let i = 0; i < 5; i++) { const q = i / 2 - 1; g.beginPath(); g.arc(x + q * (14 + 30 * d) * r, y - 3 - (1 - q * q * 0.6) * 20 * d * r, (3.5 + (1 - abs(q)) * 6) * (1 - u * 0.45) * r, 0, TAU); g.fill(); g.stroke(); }
  g.globalAlpha = a;
};
/** a four-pointed glint of light */
const glint = (g: G, x: number, y: number, r: number, c = '#fffbe0'): void => { if (r < 0.4) return; g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); };
/** a ring of rays thrown out from x, y as u goes from 0 to 1 */
const flash = (g: G, x: number, y: number, u: number, r: number, c = '#ffd23f', n = 10): void => {
  if (u <= 0 || u >= 1) return; const a = g.globalAlpha, d = outE(u); g.globalAlpha = a * (1 - u); g.strokeStyle = c; g.lineWidth = max(1.5, r * 0.09 * (1 - u)); g.lineCap = 'round'; g.beginPath();
  for (let i = 0; i < n; i++) { const q = (i / n) * TAU + 0.3; g.moveTo(x + cos(q) * r * (0.25 + d * 0.45), y + sin(q) * r * (0.25 + d * 0.45)); g.lineTo(x + cos(q) * r * (0.45 + d * 0.6), y + sin(q) * r * (0.45 + d * 0.6)); }
  g.stroke(); g.globalAlpha = a;
};
/* ================================================================== *
 * 1. The grand parade across the foot of the screen
 * ================================================================== */
const PLEN = 1420, PARADE_MS = 11_000, PARADE_Z = 0.7;
const PARADE_ALL: readonly Bit[] = [...PEN_ALL, SCF_G, SCF_R, SCF_B, ...ROO_ALL, SHAKO, MACE, ...BAND_ALL, ...EMU_ALL, ...WOM_ALL];
const parade: Act<Dir> = {
  id: 'parade', modes: ['page', 'show'], kind: 'xmas', ms: 11_600, weight: 1.3,
  start: (s) => { warm(s, PARADE_ALL); return dir(); },
  draw: (s, age, st) => {
    const t = cue(s, st, age, PARADE_ALL); if (t < 0 || t > PARADE_MS) return; if (t < 33) s.sound('jingle');
    // (smaller, lower and quicker than it was: along the dock the children's faces stay in view over the marchers' heads, and no place is covered for long)
    const g = s.g, W = floorOf(s, st.flip, s.mode === 'show' ? 0.95 : PARADE_Z, s.mode === 'show' ? 9 : 1), x = -110 + (t / PARADE_MS) * (W + PLEN + 230), ph = t / 130;
    // a touch sends a wave of jumps down the line from the finger: a crouch, up, and a puff of snow where each one lands
    const on = (dx: number, f: () => void, hop = 0, z = 1): void => {
      const X = x - dx; if (X < -170 || X > W + 170) return;
      const u = (t - st.hit - abs(X - st.hx) * 0.45) / 720, l = leap(u), up = l[0] * 58, q = l[1];
      at(g, X, -hop - up, 0, f, z * (1 - q * 0.7), z * (1 + q)); if (u > 0.8 && u < 1.5) puff(g, X, 0, (u - 0.8) / 0.7, 0.8);
    };
    // the straggler: looks about, sees it is alone, and catches up on its belly
    const p = (x - 1300) / W, lag = io(seg(p, 0.16, 0.36)) * 250 * (1 - io(seg(p, 0.42, 0.64))), slide = hold(p, 0.4, 0.44, 0.64, 0.69), bump = p > 0.64 ? ring(p * 4000, 0.64 * 4000, 0.02, 0.009) : 0, stuck = p > 0.18 && p < 0.4, crouch = seg(p, 0.385, 0.4);
    on(1300 + lag, () => {
      if (slide > 0.02) { at(g, -40 * slide, -42 * slide, slide * 1.42, () => at(g, 0, 0, 0, () => penguin(s, t, { ph: t / 60, wings: [1.7 + sin(t / 60) * 0.5, 1.7], hat: 'santa', scarf: SCF_B, open: 1, mouth: 1, feet: 0.8 }))); g.strokeStyle = 'rgba(120,160,210,.85)'; g.lineWidth = 3.4; g.lineCap = 'round'; g.globalAlpha = slide; g.beginPath(); for (let i = 0; i < 3; i++) { const q = (t / 7 + i * 31) % 60; g.moveTo(-40 - q, -12 - i * 15); g.lineTo(-72 - q, -12 - i * 15); } g.stroke(); g.globalAlpha = 1; puff(g, -66, 0, (t / 380) % 1, 0.7); }
      else { at(g, 0, 0, 0, () => penguin(s, t, stuck ? { ph: 0, feet: 0, look: sin(t / 260), wings: p > 0.36 ? [2.2 + sin(t / 50) * 0.3, 2.2 - sin(t / 50) * 0.3] : [0.4, 0.4], hat: 'santa', scarf: SCF_B, open: p > 0.36 ? 1.25 : 1, mouth: p > 0.36 ? 1 : 0 } : { ph: ph * 1.15, hat: 'santa', scarf: SCF_B }), 1 + crouch * 0.12, 1 - crouch * 0.16); if (p > 0.355 && p < 0.4) flash(g, 6, -150, seg(p, 0.355, 0.395), 44, '#ff9f1c', 8); }
    });
    const wx = 985; on(wx + 158, () => { g.strokeStyle = '#a5651f'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(74, -44); g.quadraticCurveTo(100, -30, 126, -42 + sin(ph * 2) * 3); g.stroke(); puff(g, -82, 0, (t / 520) % 1, 0.55); cart(s, t, x / 20, abs(bump)); });
    if (beat(t, s) && x - wx - 158 > 0 && x - wx - 158 < W) gold(s, x - wx - 204 + sin(t / 90) * 16, -168, 1);
    on(wx, () => wombat(s, t, ph)); on(800, () => emu(s, t, ph * 0.9), 0, 0.92);
    on(655, () => player(s, t, 'echidna', ph), 0, 1.1); on(545, () => player(s, t, 'platypus', ph + 0.2), 0, 1.1); on(430, () => player(s, t, 'koala', ph + 0.4), 0, 1.1);
    [330, 240, 150].forEach((dx, i) => on(dx, () => penguin(s, t, { ph: ph + i * 0.25, drum: true, hat: 'santa', scarf: i % 2 ? SCF_G : SCF_R }), abs(sin(ph + i * 0.25)) * 4, 0.96));
    // the drum major winds up, throws the mace (it leaves a trail of gold), and catches it with a flash
    const c = t % 4200, up = seg(c, 1500, 2700), air = up > 0 && up < 1, pump = sin(ph) * 0.35, wind = hold(c, 1150, 1450, 1500, 1600), a = air ? mix(-2.75, -2.3, up) : c > 2700 && c < 3000 ? -2.3 + (c - 2700) / 400 : -1.55 + pump + wind * 0.9, my = -186 - sin(up * PI) * 96;
    on(20, () => { puff(g, -14, 0, (ph / PI) % 1, 0.6); kanga(s, t, { ph, arms: [a, air ? -0.1 : -0.9 + wind * 0.4, 0.3 - pump * 0.8, -1.3], hat: SHAKO, head: air ? -0.32 * sin(up * PI) : wind * 0.1, body: -0.05 + wind * 0.06, near: air ? undefined : () => put(s, MACE, 0, 4, 1.9 + pump, 0.95), mouth: air ? 0.7 : 0 }); if (air) put(s, MACE, 24 + up * 6, my, up * TAU * 3 + 0.4, 0.95); if (c > 2700 && c < 3100) flash(g, 30, -176, (c - 2700) / 400, 46); }, abs(sin(ph)) * 5, 0.86);
    if (air && beat(t, s) && x > 0 && x < W) gold(s, x - 20 + (24 + up * 6) * 0.86, my * 0.86, 2);
  },
  tap: (s, x, y, age, st) => {
    const t = age - st.t0; if (st.t0 < 0 || y < s.h - 170 * s.k || t - st.hit < 900) return false;
    const k = s.k * (s.mode === 'show' ? 0.95 : PARADE_Z), W = s.w / k, X = (st.flip ? s.w - x : x) / k, lead = -110 + (t / PARADE_MS) * (W + PLEN + 230); if (X > lead + 90 || X < lead - PLEN - 90) return false;
    st.hit = t; st.hx = X; s.dust(x, y - 30 * s.k, 22); s.sound('found'); return true;
  }
};

/* ================================================================== *
 * 2. Elves abseil from the lights. One gets in a tangle, and the others haul it up
 * ================================================================== */
const EL_BODY = (c: string, d: string): Bit => [`pg-elb${c.slice(1)}`, -26, -8, 52, 58, `<path d="M-13 0 C-18 14 -20 28 -23 36 L-15 34 L-11 43 L-4 36 L0 45 L5 36 L12 43 L15 34 L23 36 C20 28 18 14 13 0 C8 -5 -8 -5 -13 0Z" fill="${c}"/><path d="M-13 0 C-18 14 -20 28 -23 36 L-15 34 L-12 41 C-12 26 -10 10 -5 -3 C-9 -3 -11 -2 -13 0Z" fill="#000" opacity=".13"/><path d="M-19 22 C-8 27 8 27 19 22 L20 28 C8 33 -8 33 -20 28Z" fill="#3a2413"/><rect x="-5.500" y="22" width="11" height="9" rx="2" fill="none" stroke="#ffd23f" stroke-width="3"/><path d="M-13 -1 L-8 7 L-3 1 L0 9 L4 1 L8 7 L13 -1 C8 -7 -8 -7 -13 -1Z" fill="${d}"/>`];
const EL_ARM = (c: string): Bit => [`pg-ela${c.slice(1)}`, -10, -8, 20, 56, `<path d="M-6 -2 C-7 12 -7 22 -6.500 30 H6.500 C7 22 7 12 6 -2 C4 -7 -4 -7 -6 -2Z" fill="${c}"/><rect x="-7.500" y="27" width="15" height="6" rx="3" fill="#fff" stroke="#aebfd6"/><circle cx="0" cy="38" r="6.500" fill="#f6c7a4"/>`];
const EL_LEG = (c: string): Bit => [`pg-ell${c.slice(1)}`, -12, -6, 36, 58, `<path d="M-5.500 -3 V32 H5.500 V-3Z" fill="#fff" stroke="#aebfd6" stroke-width=".8"/><path d="M-5.500 3 H5.500 M-5.500 12 H5.500 M-5.500 21 H5.500 M-5.500 29 H5.500" stroke="#e63946" stroke-width="4.400"/><path d="M-8 32 H7 C12 40 18 42 21 34 C24 42 18 49 8 48 H-5 C-10 46 -9 38 -8 32Z" fill="${c}"/><circle cx="21" cy="34" r="3.600" fill="#ffd23f"/>`];
const EL_HEAD: Bit = ['pg-elh', -38, -48, 76, 52, `<path d="M-20 -22 L-37 -31 C-36 -18 -29 -11 -19 -12Z M20 -22 L37 -31 C36 -18 29 -11 19 -12Z" fill="#f6c7a4"/><path d="M-23 -21 L-32 -26 C-31 -19 -27 -15 -22 -16Z M23 -21 L32 -26 C31 -19 27 -15 22 -16Z" fill="#e59a7d"/><circle cx="0" cy="-20" r="22" fill="#f6c7a4"/><path d="M-22 -22 C-20 -34 -10 -40 0 -40 C10 -40 20 -34 22 -22 C16 -30 10 -31 5 -27 C0 -33 -10 -33 -13 -26 C-17 -28 -20 -26 -22 -22Z" fill="#c8682a"/><circle cx="-12" cy="-10" r="4.600" fill="#ff8f7a" opacity=".65"/><circle cx="12" cy="-10" r="4.600" fill="#ff8f7a" opacity=".65"/><circle cx="0" cy="-14" r="3.600" fill="#ec9c80"/>`];
const EL_BACK: Bit = ['pg-elk', -38, -48, 76, 52, `<path d="M-20 -22 L-37 -31 C-36 -18 -29 -11 -19 -12Z M20 -22 L37 -31 C36 -18 29 -11 19 -12Z" fill="#e9b290"/><path d="M-22 -20 C-22 -34 -12 -42 0 -42 C12 -42 22 -34 22 -20 C22 -6 14 3 8 0 L4 4 L0 0 L-5 4 L-8 0 C-15 2 -22 -7 -22 -20Z" fill="#c8682a"/>`];
const EL_HAT = (c: string, d: string): Bit => [`pg-elt${c.slice(1)}`, -26, -46, 52, 56, `<path d="M-20 1 C-17 -20 -10 -34 2 -42 C12 -34 18 -18 20 1Z" fill="${c}"/><path d="M-24 -3 L-16 8 L-9 -1 L0 9 L9 -1 L16 8 L24 -3 C12 -10 -12 -10 -24 -3Z" fill="${d}"/>`];
const EL_END = (c: string): Bit => [`pg-ele${c.slice(1)}`, -10, -8, 40, 34, `<path d="M-7 1 C-2 -9 12 -8 18 9 L11 12 C8 5 2 6 -4 7Z" fill="${c}"/><circle cx="16" cy="15" r="6" fill="#ffd23f" stroke="#c98a00" stroke-width="1.400"/><path d="M13 17 H19" stroke="#8a5a00" stroke-width="1.600"/>`];
interface ElfKit { body: Bit; arm: Bit; leg: Bit; hat: Bit; end: Bit; band: string }
const elfKit = (c: string, d: string, sh: string, band: string): ElfKit => ({ body: EL_BODY(c, d), arm: EL_ARM(c), leg: EL_LEG(sh), hat: EL_HAT(c, d), end: EL_END(c), band });
const ELVES: readonly ElfKit[] = [elfKit('#1f8a4c', '#ffd23f', '#e63946', '#e63946'), elfKit('#d7263d', '#ffffff', '#1f8a4c', '#1f9d57'), elfKit('#2f7fd6', '#ffd23f', '#7c3aed', '#e08a00')];
interface Elf { la: number; ra: number; ll: number; rl: number; look?: number; open?: number; mouth?: number; happy?: boolean; back?: boolean; dizzy?: boolean; tip?: number; head?: number }
/** an elf, 0, 0 at the neck: arms and legs hang at 0 */
const elf = (s: Stage, t: number, k: ElfKit, o: Elf): void => {
  const g = s.g; put(s, k.leg, -8, 34, o.ll, -1, 1); put(s, k.leg, 8, 34, o.rl);
  if (o.back) { put(s, k.arm, -13, 5, o.la); put(s, k.arm, 13, 5, o.ra); } put(s, k.body);
  at(g, 0, 0, o.head ?? 0, () => {
    put(s, k.end, 2, -76, o.tip ?? 0); put(s, o.back ? EL_BACK : EL_HEAD);
    if (!o.back) { const l = o.look ?? 0; if (o.dizzy) { g.strokeStyle = INK; g.lineWidth = 1.8; for (const x of [-8, 8]) { g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i * 0.9 + t / 90; g.lineTo(x + cos(a) * i * 0.42, -20 + sin(a) * i * 0.42); } g.stroke(); } } else if ((o.open ?? 1) > 1.05) { goggle(g, -8, -21, 6.4, 1, l); goggle(g, 8, -21, 6.4, 1, l); } else { eye(g, -8 + l * 2, -20, 4, o.open ?? blink(t, k.band.length + k.hat[0].charCodeAt(6)), 0.3, o.happy); eye(g, 8 + l * 2, -20, 4, o.open ?? blink(t, k.band.length + k.hat[0].charCodeAt(6)), 0.3, o.happy); } smile(g, 0, -8, 10, o.mouth ?? 0); }
    put(s, k.hat, 0, -34);
  });
  if (!o.back) { put(s, k.arm, -13, 5, o.la); put(s, k.arm, 13, 5, o.ra); }
};
const ELF_ALL: readonly Bit[] = [EL_HEAD, EL_BACK, ...ELVES.flatMap((k) => [k.body, k.arm, k.leg, k.hat, k.end])];
/** a satin ribbon from the top edge to x, y, and its loose end below */
const ribbon = (g: G, x0: number, x: number, y: number, c: string, t: number, tail = 60): void => {
  g.lineCap = 'round'; for (const [w, q] of [[7, 'rgba(255,255,255,.75)'], [5, c]] as const) { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(x0, -14); g.lineTo(x, y); if (tail) for (let i = 1; i <= 10; i++) g.lineTo(x + sin(t / 230 - i * 0.75) * i * 1.1, y + (i / 10) * tail); g.stroke(); }
};
const ABSEIL_ALL: readonly Bit[] = [...ELF_ALL, STAR], BOUNDS = [900, 1600, 2300];
const abseil: Act<Dir> = {
  id: 'abseil', modes: ['page', 'show'], kind: 'xmas', ms: 15_500,
  start: (s) => { warm(s, ABSEIL_ALL); return dir(); },
  draw: (s, age, st) => {
    const t = cue(s, st, age, ABSEIL_ALL); if (t < 0 || t > 15_000) return;
    // (always on the right, in the header's gap: mirrored, they would hang over the clock)
    const g = s.g, z = s.phone ? 0.95 : 1.1, k = s.k * z; g.scale(k, k);
    const W = s.w / k, xs = s.phone ? [0.17, 0.5, 0.83].map((u) => u * W) : [W - 560, W - 420, W - 280], tw = since(t, st.hit, 800), wave = t - st.hit < 1700, spin = tw < 0 ? 0 : io(tw) * TAU, sx = cos(spin), far = sx < 0;
    // the two who can: down in bounds, a look at their friend, up hand over hand, then two pairs of hands and a tug
    for (const i of [0, 2]) {
      const a = t - i * 260, deep = i ? 62 : 44; let y = -170 + 170 * outE(seg(a, 0, 600)), hop = 0; for (const b of BOUNDS) { y += (deep / 3) * outE(seg(a, b, b + 480)) + ring(a, b + 430, 0.03, 0.011) * 5; hop = max(hop, sin(seg(a, b, b + 480) * PI)); } y += ring(a, 480, 0.013, 0.004) * 12;
      const look = seg(t, 5000, 5250), climb = seg(t, 7600, 9300), shock = t > 5150 && t < 6300, reach = climb * 6 % 1; y -= (y + 190) * (climb - sin(climb * 6 * TAU) / (6 * TAU) * 0.9);
      if (climb < 1) { const sw = sin(t / 520 + i) * 0.05 + (tw < 0 ? ring(t, st.hit + 800, 0.012, 0.004) * 0.12 : 0), X = xs[i] + sin(t / 520 + i) * 5; ribbon(g, xs[i], X, y + 20, ELVES[i].band, t + i * 900, 96);
        const u = ((t + i * 700) % 1900) / 1900; glint(g, mix(xs[i], X, u), mix(-10, y + 14, u), sin(u * PI) * 7);
        at(g, X, y + 52, sw + hop * 0.12, () => at(g, far ? 17 : -17, 0, 0, () => elf(s, t, ELVES[i], { la: wave ? 2.5 + sin(t / 80) * 0.4 : climb ? -0.9 - reach * 1.6 : shock ? 2.1 : hop ? 1.1 : 0.5 + sin(t / 400) * 0.1, ra: climb ? -2.4 - (1 - reach) * 0.6 : -2.75, ll: 0.15 + hop * 0.9 + (climb ? reach * 0.6 : 0), rl: -0.15 - hop * 0.7 - (climb ? (1 - reach) * 0.6 : 0), look: look * (i ? -1 : 1), open: shock ? 1.2 : undefined, mouth: wave ? 1 : shock ? 0.9 : hop, happy: wave, back: far, tip: -hop * 0.9 + sin(t / 300) * 0.1 + (tw < 0 ? 0 : sin(tw * PI) * 1.1) })), max(0.14, abs(sx)), 1 + hop * 0.03);
        if (shock) flash(g, X - 17, y - 44, seg(t, 5150, 5600), 40, '#ff9f1c', 7); }
      if (t > 9500) { const peek = over(seg(t, 9500, 10_000)) * (1 - inE(seg(t, 14_150 + i * 60, 14_700 + i * 60))), tug = max(0, sin(seg(t, 10_700, 13_400) * 3 * TAU - 0.6)), cheer = hold(t, 13_500, 13_750, 14_100, 14_300), X = xs[1] + (i ? 66 : -66);
        at(g, X, -96 + peek * 104 - tug * 14 + cheer * 10, PI + (i ? 1 : -1) * -0.12 + tug * (i ? 0.12 : -0.12), () => { put(s, EL_HEAD); eye(g, -8, -18, 4, tug > 0.4 ? 0 : 1, i ? -0.4 : 0.4, cheer > 0.5); eye(g, 8, -18, 4, tug > 0.4 ? 0 : 1, i ? -0.4 : 0.4, cheer > 0.5); smile(g, 0, -7, 10, max(tug * 0.9, cheer)); put(s, ELVES[i].hat, 0, -34); put(s, ELVES[i].arm, i ? 15 : -15, 0, cheer > 0.02 ? (i ? 1 : -1) * (2.5 + sin(t / 70) * 0.45) * cheer + (i ? -2.35 : 2.35) * (1 - cheer) : i ? -2.35 + tug * 0.5 : 2.35 - tug * 0.5); }); }
    }
    // the one who cannot: down in a rush, and the ribbon gets it by the ankle
    const fall = seg(t, 1500, 4000), stop = 34, up = seg(t, 10_700, 13_400), step = up * 3, haul = (floor(step) + outE(cl((step % 1) * 1.6))) / 3, y = t < 4000 ? -190 + (stop + 224) * inE(cl(fall * 1.05 - 0.05)) : stop + ring(t, 4000, 0.014, 0.0022) * 46 - haul * 262;
    if (t > 1500 && t < 13_500) {
      const flip = io(seg(t, 3700, 4250)), whirl = outE(seg(t, 4300, 9600)) * TAU * 6 + sin(t / 700) * 0.35 * seg(t, 9200, 9900) + spin, c = t > 4300 ? cos(whirl) : sx, back = c < 0, wx = abs(c) < 0.16 ? 0.16 : abs(c), dz = t > 6300 && t < 10_300, X = xs[1] + sin(t / 610) * 7 * flip;
      ribbon(g, xs[1], X, y, ELVES[1].band, t, flip < 0.5 ? 70 : 0);
      at(g, X, y, sin(t / 610 + 0.6) * 0.09 * flip, () => { const flail = sin(t / 65) * (t < 6300 ? 0.55 : 0.08); at(g, 0, 0, PI * flip, () => at(g, -17 * (1 - flip) - 9 * flip, 32 * (1 - flip) - 74 * flip, 0, () => elf(s, t, ELVES[1], { la: flip > 0.5 ? PI - 0.5 + flail + (up > 0 && up < 1 ? sin(t / 90) * 0.5 : 0) : 0.9, ra: flip > 0.5 ? PI + 0.5 + flail : -2.75, ll: flip > 0.5 ? 0.9 + sin(t / 300) * 0.25 : 0.7, rl: flip > 0.5 ? 0 : -0.8, open: t < 6300 && t > 3400 ? 1.2 : undefined, mouth: t < 6300 ? 0.95 : wave ? 1 : dz ? 0.1 : 0.7, dizzy: dz && !wave, back, happy: t > 10_600 || wave, tip: flip * 0.4 + sin(t / 260) * 0.2, head: flip * sin(t / 400) * 0.1 })), wx, 1);
        if (flip > 0.5) { g.strokeStyle = ELVES[1].band; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 3, 11, 4.500, 0.2, 0, TAU); g.ellipse(-1, 11, 10, 4, -0.2, 0, TAU); g.stroke(); at(g, 11, 2, 0.5 + sin(t / 300) * 0.2, () => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(16, -14, 26, 2, 0, 0); g.bezierCurveTo(10, 14, 24, 18, 26, 26); g.stroke(); }); } });
      if (t > 3950 && t < 4500) flash(g, X, y + 6, seg(t, 3950, 4500), 54, '#fff', 9);
      if (dz) for (let i = 0; i < 4; i++) { const a = t / 260 + (i / 4) * TAU; put(s, STAR, X + cos(a) * 40, y + 136 + sin(a) * 10, a, 0.26); }
    }
    // home and dry: the third face looks down between the other two, a wave all round, and away
    if (t > 13_400) { const peek = over(seg(t, 13_400, 13_800)) * (1 - inE(seg(t, 14_180, 14_720))), cheer = hold(t, 13_600, 13_800, 14_100, 14_300);
      at(g, xs[1], -100 + peek * 112, PI + sin(t / 150) * 0.1 * cheer, () => { put(s, EL_HEAD); eye(g, -8, -18, 4, 1, 0, true); eye(g, 8, -18, 4, 1, 0, true); smile(g, 0, -7, 10, 0.3 + cheer * 0.7); put(s, ELVES[1].hat, 0, -34); put(s, ELVES[1].arm, -15, 0, -(2.5 + sin(t / 70 + 1) * 0.45)); put(s, ELVES[1].arm, 15, 0, 2.5 + sin(t / 70) * 0.45); });
      if (beat(t, s) && t > 13_650 && t < 14_150) s.dust(xs[1] * k + sin(t) * 90 * k, 70 * k, 2); }
    if (t > 5000 && t < 5040 || t > 13_620 && t < 13_660) s.sound('jingle');
  },
  tap: (s, x, y, age, st) => { const t = age - st.t0, k = s.k * 1.1; if (st.t0 < 0 || t - st.hit < 800 || y > 300 * s.k || (!s.phone && (x < s.w - 650 * k || x > s.w - 190 * k))) return false; st.hit = t; s.dust(x, y, 18); s.sound('jingle'); return true; }
};

/* ================================================================== *
 * 3. A snowman rolls itself together, bows, and sneezes its nose off
 * ================================================================== */
const BALL: Bit = ['pg-ball', -54, -54, 108, 108, `<circle r="50" fill="#f7fbff" stroke="#8fb0d6" stroke-width="3"/><path d="M-34 32 C-10 46 36 36 44 -14 C54 20 30 50 0 49 C-16 48 -28 42 -34 32Z" fill="#c9dcf1"/><path d="M-32 -18 q6 -14 18 -19 M-22 6 q5 4 11 3 M14 -26 q6 1 8 6 M10 18 q7 2 12 -3" stroke="#b4cbe6" stroke-width="3" stroke-linecap="round" fill="none"/>`];
const CARROT: Bit = ['pg-carrot', -8, -12, 54, 24, `<path d="M-3 -9 C10 -11 30 -5 43 2 C28 7 10 11 -3 9 C-7 4 -7 -4 -3 -9Z" fill="#ff8a1f"/><path d="M8 -8 L10 -2 M18 -6 L19 0 M12 8 L13 4 M25 5 L26 2" stroke="#d9650a" stroke-width="2" stroke-linecap="round"/>`];
const TWIG: Bit = ['pg-twig', -8, -34, 84, 60, `<path d="M0 0 C18 -2 34 2 50 -4 M48 -4 L66 -20 M50 -4 L70 -6 M49 -3 L64 8 M26 0 L34 -12" stroke="#7a4a22" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M2 -2 C18 -4 34 0 48 -6" stroke="#a5713f" stroke-width="2" fill="none"/>`];
const TOPPER: Bit = ['pg-topper', -44, -62, 88, 74, `<ellipse cx="0" cy="0" rx="40" ry="9" fill="#2b3444" stroke="#7d90ad" stroke-width="2"/><path d="M-25 -1 L-28 -48 C-14 -56 14 -56 28 -48 L25 -1 C12 5 -12 5 -25 -1Z" fill="#2b3444" stroke="#7d90ad" stroke-width="2"/><path d="M-26 -16 C-12 -9 12 -9 26 -16 L25 -2 C12 4 -12 4 -25 -2Z" fill="#d7263d"/><path d="M12 -14 q8 -14 18 -8 q-4 9 -13 10 q8 4 5 10 q-10 0 -10 -12z" fill="#2fb06a"/><circle cx="13" cy="-10" r="4" fill="#ffd23f"/>`];
const SNOW_ALL: readonly Bit[] = [BALL, CARROT, TWIG, TOPPER, SCF_R];
/** where the snowman's bottom ball is, in the floor's units: it rolls in, rolls on slowly the whole time (a sneeze knocks it back), and at the end is off */
const snowX = (t: number, W: number): number => { const X0 = min(215, W * 0.2), e = max(0, t - 12_700) / 1000, kick = t >= 8000 ? (1 - exp(-(t - 8000) / 70)) * exp(-(t - 8000) / 520) * 64 : 0; return X0 + ((W * 0.7 - X0) / 11_000) * max(0, t - 900) - kick + 112 * e * e; };
const snowman: Act<Dir> = {
  id: 'snowman', modes: ['page', 'show'], kind: 'xmas', ms: 15_600,
  start: (s) => { warm(s, SNOW_ALL); return dir(); },
  draw: (s, age, st) => {
    const t = cue(s, st, age, SNOW_ALL); if (t < 0 || t > 15_100) return;
    const g = s.g, W = floorOf(s, st.flip, s.phone ? 0.82 : 0.9), X = snowX(t, W), X0 = min(215, W * 0.2);
    // a touch: a crouch, a jump with both arms up, and its hat turns a somersault
    const hopU = since(t, st.hit, 800), lp = leap(hopU), lift = lp[0] * 66, sq = lp[1], cheer = hopU < 0 ? 0 : sin(hopU * PI), hatU = since(t, st.hit + 110, 760);
    const bow = hold(t, 5000, 5500, 5900, 6400), windA = t > 6900 && t < 8000 ? (floor((t - 6900) / 370) + io(cl((((t - 6900) % 370) / 370) * 2))) / 3 : 0, snz = t >= 8000 ? exp(-(t - 8000) / 260) : 0, brace = hold(t, 12_250, 12_600, 12_700, 12_950), away = io(seg(t, 12_700, 13_300));
    const lean = bow * 0.42 - windA * 0.3 + snz * 0.75 + away * 0.28 - brace * 0.2 + sin(t / 420) * 0.014;
    // a ball that rolls in beside the bottom one, crouches, and hops up to its place: [x, y, turn, radius, squash]
    const ball = (a: number, b: number, r: number, y1: number, jump: number): number[] => { const u = seg(t, a, b), j = seg(t, b + 110, b + 110 + jump), r0 = r * mix(0.45, 1, u); return [mix(mix(-150 - X, -118, outE(u)), 0, j), -r0 - (y1 - r) * j - sin(j * PI) * 74, (outE(u) * (X0 + 90)) / r + j * 1.4, r0, t > b && j <= 0 ? sin(seg(t, b, b + 110) * PI) * 0.16 : j > 0 && j < 1 ? -sin(j * PI) * 0.08 : 0]; };
    const A0 = seg(t, 0, 1300), xa = mix(-150 - X, 0, outE(A0)), ra = 60 * mix(0.45, 1, A0), B = ball(1100, 2300, 45, 156, 420), C = ball(2400, 3300, 35, 226, 460), land = ring(t, 2830, 0.02, 0.008) * 0.12, land2 = ring(t, 3870, 0.02, 0.008) * 0.12;
    const b1 = (b: number[], q: number, x = b[0], y = b[1]): void => put(s, BALL, x, y, b[2], (b[3] / 50) * (1 - q), (b[3] / 50) * (1 + q));
    at(g, X, -lift, 0, () => {
      if (t > 500 && t < 12_700) puff(g, xa - 50, lift, (t / 640) % 1, 0.5); if (away > 0) puff(g, -60, lift, (t / 260) % 1, 0.95);
      if (hopU > 0.8) puff(g, 0, 0, (hopU - 0.8) / 0.2 * 0.6, 1.1); else if (t - st.hit >= 800 && t - st.hit < 1100) puff(g, 0, 0, 0.6 + (t - st.hit - 800) / 750, 1.1);
      put(s, BALL, xa, -ra, (X + xa + 150) / 60, (ra / 50) * (1 + land), (ra / 50) * (1 - land));
      if (t < 2830) b1(B, -B[4]);
      else at(g, 0, -96, lean * 0.45, () => at(g, 0, 96, 0, () => {
        const wv = max(hold(t, 10_600, 10_900, 11_900, 12_200), away), arm1 = boing(t, 4250, 0.02, 0.006), grab = hold(t, 8600, 9000, 9900, 10_100), pop = seg(t, 9450, 9800);
        const la = -0.35 - bow * 0.2 + windA * 0.8 - snz * 0.9 - wv * 0.2 + cheer * 1.25 + away * 0.5, near = mix(mix(mix(-0.35 + snz * 0.6 + bow * 1.1, -0.55 - sin(pop * PI) * 0.3, grab), -0.85 + sin(t / 95) * 0.3, wv), -1.25, cheer);
        if (arm1) at(g, -38, -164, la, () => put(s, TWIG), -arm1, arm1);
        b1(B, -land2); g.fillStyle = '#2b3444'; if (t > 4250) for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(14 - i * i, -172 + i * 21, 4.6 * min(1, boing(t, 4250 + i * 120)), 0, TAU); g.fill(); }
        if (t >= 3870) at(g, 0, -196, lean * 0.7 + cheer * sin(hopU * TAU) * 0.08, () => {
          b1([0, 0, 0, C[3]], land2, 0, -30); if (t > 4000) put(s, SCF_R, 2, 0, away * 0.25 + sin(t / 130) * away * 0.06, boing(t, 4000, 0.02, 0.007) * 0.98);
          const e = seg(t, 4100, 4250) * blink(t, 7), puzzled = t > 8350 && t < 9700, tight = t > 7600 && t < 8250, glad = wv > 0.5 || cheer > 0.2;
          if (t > 4100) { if (tight) { g.strokeStyle = INK; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-9, -44); g.lineTo(-1, -40); g.lineTo(-9, -36); g.moveTo(23, -44); g.lineTo(15, -40); g.lineTo(23, -36); g.stroke(); } else { eye(g, -6 + (puzzled ? 3 : 0), -42, 5, e, 0.4, glad); eye(g, 20 + (puzzled ? 3 : 0), -42, 5, e, 0.4, glad); }
            if (windA > 0 || snz > 0.3) { g.fillStyle = '#7a1f2b'; g.beginPath(); g.ellipse(8, -14, 5 + windA * 3, 3 + windA * 7 + snz * 5, 0, 0, TAU); g.fill(); } else if (puzzled) { g.fillStyle = '#7a1f2b'; g.beginPath(); g.ellipse(9, -15, 4, 3.4, 0, 0, TAU); g.fill(); } else smile(g, 7, -17, 20, max(wv * 0.8, cheer)); g.fillStyle = 'rgba(255,120,130,.5)'; g.beginPath(); g.ellipse(-13, -24, 5, 4, 0, 0, TAU); g.ellipse(27, -24, 5, 4, 0, 0, TAU); g.fill(); }
          const nose = t < 8000 ? boing(t, 4550) : boing(t, 9800, 0.02, 0.006), gone = t > 8000 && t < 9800; if (gone) { g.fillStyle = '#c9dcf1'; g.beginPath(); g.ellipse(9, -30, 5, 5, 0, 0, TAU); g.fill(); } else if (nose) at(g, 9, -28, windA * -0.5, () => put(s, CARROT, 0, 0, sin(t / 50) * windA * 0.12), nose * 0.84);
          if (t > 9800 && t < 10_250) flash(g, 30, -28, seg(t, 9800, 10_250), 34, '#ff9f1c', 8);
          const drop = seg(t, 3950, 4300), hy = -57 - (1 - inE(drop)) * 330, tip = bow * 0.5, hu = hatU < 0 ? 0 : hatU, sit = ring(t, 4300, 0.022, 0.008); if (t > 3950) at(g, -2 + bow * 6, hy - snz * 46 - windA * 3 - sin(hu * PI) * 58 - away * 5, -0.08 - tip + snz * 0.5 - io(hu) * TAU - away * 0.22, () => put(s, TOPPER, 0, 0, 0, 1 + sit * 0.2, 1 - sit * 0.25), 0.92);
          if (t > 4300 && t < 4700) { const u = seg(t, 4300, 4700); glint(g, -34 - u * 14, -70 - u * 10, sin(u * PI) * 9); glint(g, 36 + u * 14, -76 - u * 8, sin(u * PI) * 8); }
        });
        if (arm1) at(g, 36, -166, near, () => { put(s, TWIG); if (t > 9000 && t < 9800) put(s, CARROT, 52, -8, 0.4 - pop * 1.6); }, arm1);
      }));
      if (t >= 2400 && t < 3870) b1(C, -C[4]);
      puff(g, 0, -118, seg(t, 2830, 3250), 0.7); puff(g, 0, -200, seg(t, 3870, 4250), 0.55);
      // the nose: out, round and back to the hand, like a boomerang, with gold behind it
      if (t > 8000 && t < 9000) { const u = (t - 8000) / 1000, far = min(430, W * 0.52), cx = mix(34, 82, u) + sin(u * PI) * far, cy = -214 + u * 26 - sin(u * TAU) * 62; put(s, CARROT, cx, cy, u * TAU * 4); if (beat(t, s)) gold(s, X + cx, cy, 2); }
      if (t > 8000 && t < 8900) { const u = (t - 8000) / 900; g.strokeStyle = '#8fb0d6'; g.fillStyle = '#fff'; g.lineWidth = 2; g.globalAlpha = 1 - inE(u); for (let i = 0; i < 12; i++) { const a = -0.42 + i * 0.075, d = (90 + ((i * 47) % 80)) * outE(u); g.beginPath(); g.arc(34 + cos(a) * d, -206 + sin(a) * d + u * u * 70, 3 + (i % 3) * 2, 0, TAU); g.fill(); g.stroke(); } g.globalAlpha = 1; }
    }, 1 - sq * 0.7, 1 + sq);
    if (abs(t - 8000) < half(s)) s.sound('pop');
  },
  tap: (s, x, y, age, st) => {
    const t = age - st.t0, k = s.k * (s.phone ? 0.82 : 0.9); if (st.t0 < 0 || t < 1300 || t > 13_300 || t - st.hit < 800 || y < s.h - 330 * k || abs((st.flip ? s.w - x : x) / k - snowX(t, s.w / k)) > 125) return false;
    st.hit = t; s.dust(x, y, 18); s.sound('jingle'); return true;
  }
};

/* ================================================================== *
 * 4. The sleigh loops the loop, and the presents come down on parachutes
 * ================================================================== */
const SLEIGH: Bit = ['pg-sleigh', -14, -22, 214, 162, sleigh], ROO_L: Bit = ['pg-roolead', -14, -22, 134, 122, roo('red', '#2f9e62')], ROO_A: Bit = ['pg-rooa', -14, -22, 134, 122, roo('antlers')];
const CHUTE = (a: string, b: string): Bit => [`pg-chute${a.slice(1)}`, -48, -104, 96, 82, `<path d="M-42 -58 L-3 -24 M42 -58 L3 -24 M-15 -54 L-1 -24 M15 -54 L1 -24" stroke="#5b6b85" stroke-width="1.800"/><path d="M-44 -56 C-44 -88 -22 -102 0 -102 C22 -102 44 -88 44 -56 C36 -63 23 -63 15 -56 C8 -62 -8 -62 -15 -56 C-23 -63 -36 -63 -44 -56Z" fill="${a}"/><path d="M-15 -56 C-17 -80 -8 -98 0 -102 C8 -98 17 -80 15 -56 C8 -62 -8 -62 -15 -56Z" fill="${b}"/><path d="M-36 -74 C-30 -88 -20 -94 -12 -97" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/>`];
const GIFT = (i: number, c: string, r: string): Bit => [`pg-gift${i}`, -26, -36, 52, 64, box(-19, -16, 38, 36, c, r)];
const CHUTES = [CHUTE('#e63946', '#ffffff'), CHUTE('#1f9d57', '#ffd23f'), CHUTE('#3a86ff', '#ffffff')], GIFTS = [GIFT(0, '#2a9d8f', '#ffd23f'), GIFT(1, '#e63946', '#ffffff'), GIFT(2, '#7c3aed', '#ffd23f')];
const LOOP_ALL: readonly Bit[] = [SLEIGH, ROO_L, ROO_A, ...CHUTES, ...GIFTS];
interface Drop { vx: number; ph: number; hit: number; len: number }
interface LoopSt { flip: boolean; t0: number; top: number; drops: Drop[]; px: number[] }
const loop: Act<LoopSt> = {
  id: 'loop', modes: ['page', 'show'], kind: 'xmas', ms: 13_800,
  // (on a wide screen the loop is always on the right: mirrored, it would be flown over the clock)
  start: (s) => { warm(s, LOOP_ALL); return { flip: s.phone && Math.random() < 0.5, t0: -1, top: -1, px: [], drops: Array.from({ length: s.phone ? 4 : 7 }, (_, i) => ({ vx: [60, -130, 205, -35, 120, -225, 300][i], ph: i * 1.7, hit: -1, len: 4300 + ((i * 3) % 7) * 115 })) }; },
  draw: (s, age, st) => {
    const t = cue(s, st, age, LOOP_ALL); if (t < 0 || t > 13_300) return; if (t < 33) s.sound('jingle');
    const g = s.g, { w: W, h: H, k } = s; if (st.flip) { g.translate(W, 0); g.scale(-1, 1); }
    const z = k * 0.86, R = min(H * 0.15, W * 0.3), cx = s.phone ? W * 0.5 : W * 0.78, yl = H * 0.385, y0 = H * 0.16, S1 = cx + 620 * z, C = TAU * R, S2 = W - cx + 640 * z;
    const pos = (d: number): [number, number] => { if (d < S1) { const u = cl(1 - (S1 - d) / (cx * 0.62)); return [cx - (S1 - d), mix(y0 + sin(d / (130 * k)) * 9 * k, yl, io(u))]; } if (d < S1 + C) { const a = (d - S1) / R; return [cx + sin(a) * R, yl - R + cos(a) * R]; } const e = d - S1 - C; return [cx + e, yl - io(cl(e / (W - cx + 260 * k))) * H * 0.3]; };
    const d0 = (cl(t / 6900) - 0.045 * sin(cl(t / 6900) * TAU)) * (S1 + C + S2);
    const ride = (b: Bit, back: number, lift: number, rock: number): void => { const d = d0 - back * z, p = pos(d), q = pos(d + 4), a = Math.atan2(q[1] - p[1], q[0] - p[0]); if (p[0] < -200 * z || p[0] > W + 200 * z) return; at(g, p[0], p[1], a, () => put(s, b, -b[3] / 2 - b[1], -b[4] - b[2] - lift, 0), z); if (rock && beat(t, s)) { const x = p[0] - cos(a) * 90 * z, y = p[1] - sin(a) * 90 * z; s.dust(st.flip ? W - x : x, y, 2); } };
    if (t < 7300) {
      // the air it has come through: a ribbon of light that thins out behind the sleigh
      g.lineCap = 'round'; for (let j = 0; j < 12; j++) { const d = d0 - (585 + j * 36) * z; if (d < 0) break; const p = pos(d), q = pos(d - 36 * z); if (p[0] > W + 60 || q[0] < -60) continue; const a = Math.atan2(p[1] - q[1], p[0] - q[0]), u = 46 * z; g.globalAlpha = 0.6 * (1 - j / 12); g.strokeStyle = j % 2 ? '#fff6c8' : '#ffd23f'; g.lineWidth = (7 - j * 0.45) * k; g.beginPath(); g.moveTo(p[0] + sin(a) * u, p[1] - cos(a) * u); g.lineTo(q[0] + sin(a) * u, q[1] - cos(a) * u); g.stroke(); } g.globalAlpha = 1;
      g.strokeStyle = '#d9a520'; g.lineWidth = 2.6 * k; g.beginPath(); for (let i = 0; i <= 14; i++) { const d = d0 - (390 - i * 26) * z, p = pos(d), q = pos(d + 4), a = Math.atan2(q[1] - p[1], q[0] - p[0]), u = (52 + sin(i * 0.22 * PI) * 5) * z; g.lineTo(p[0] + sin(a) * u, p[1] - cos(a) * u); } if (d0 > 0 && pos(d0 - 390 * z)[0] < W) g.stroke();
      ride(SLEIGH, 465, sin(t / 240) * 3, 1); ride(ROO_A, 290, max(0, sin(t / 105)) * 13, 0); ride(ROO_A, 165, max(0, sin(t / 105 + 1.7)) * 13, 0); ride(ROO_L, 40, max(0, sin(t / 105 + 3.2)) * 13, 0);
    }
    // upside down at the top of the loop, the presents fall out one by one: a tumble, a parachute that snaps open, a slow way down,
    // a soft landing in the snow at the foot of the screen, and each one is gone in a ring of stars
    const topAt = S1 + C * 0.36 + 465 * z; if (st.top < 0 && d0 >= topAt) st.top = t;
    st.drops.forEach((q, i) => {
      const a = st.top < 0 ? -1 : t - st.top - i * 150; st.px[i * 2] = -999; if (a < 0) return;
      const p = pos(topAt - 465 * z + i * 26 * z), wait = 620 + i * 60, e = a - wait, dn = min(a, wait) / 1000, y1 = p[1] + 60 * z + 495 * k * dn * dn, yF = H - 38 * k, fl = e / q.len, la = e - q.len, landed = la >= 0;
      const pop = q.hit > 0 ? cl((t - q.hit) / 420) : 0, gone = la > 560 ? cl((la - 560) / 300) : 0; if (pop >= 1 || gone >= 1) return;
      const sw = landed || e < 0 ? 0 : sin(e / 520 + q.ph) * 0.24 * min(1, e / 500) * min(1, (1 - fl) * 6), x = p[0] + (s.phone ? 0.58 : 0.72) * q.vx * k * outE(cl(a / 2600)) * 1.35 - sw * 60 * k;
      const y = e < 0 ? y1 : landed ? yF : y1 + 110 * k * (1 - exp(-e / 180)) + (yF - y1 - 110 * k) * fl, sx = st.flip ? W - x : x;
      const open = e < 0 ? 0 : boing(e, 0, 0.014, 0.005), fold = landed ? outE(cl(la / 380)) : 0, thud = landed ? ring(la, 0, 0.03, 0.01) * 0.2 : 0, r0 = ((wait / 110 + i + PI) % TAU) - PI, rot = e < 0 ? a / 110 + i : sw + r0 * (1 - outE(cl(e / 260)));
      st.px[i * 2] = sx; st.px[i * 2 + 1] = y; g.globalAlpha = (1 - inE(pop)) * (1 - gone);
      at(g, x, y, rot, () => {
        if (open && fold < 1) at(g, 0, -pop * pop * 260, fold * (i % 2 ? 0.9 : -0.9), () => put(s, CHUTES[i % 3]), open * (1 - fold * 0.2), open * (1 + sin(e / 260) * 0.03) * (1 - fold * 0.85));
        put(s, GIFTS[(i + 1) % 3], 0, 0, open ? -sw * 0.6 : 0, 1 + thud + gone * 0.5, 1 - thud + gone * 0.5);
      }, k * 1.02 * (1 + pop * 0.6));
      g.globalAlpha = 1;
      if (pop > 0) flash(g, x, y, pop, 84 * k, '#ffd23f', 12); if (gone > 0) flash(g, x, y, gone, 60 * k, '#fff6c8', 10);
      if (landed && la < 420) at(g, x, yF + 22 * k, 0, () => puff(g, 0, 0, la / 420, 1), k);
      if (abs(la - 575) < half(s)) s.dust(sx, y, 10); if (i === 0 && abs(e) < half(s)) s.sound('pop');
    });
  },
  tap: (s, x, y, age, st) => { const t = age - st.t0; if (st.t0 < 0) return false; for (let i = 0; i < st.drops.length; i++) { const q = st.drops[i]; if (q.hit < 0 && st.px[i * 2] > -900 && Math.hypot(x - st.px[i * 2], y - st.px[i * 2 + 1] + 30 * s.k) < 70 * s.k) { q.hit = t; s.dust(x, y, 28); s.sound('found'); return true; } } return false; }
};

/* ================================================================== *
 * 5. A koala asleep in a stocking
 * ================================================================== */
const SOCK: Bit = ['pg-sock', -62, -12, 136, 192, `<path d="M-42 8 L-36 92 C-38 116 -34 140 -6 146 L34 150 C62 152 72 132 60 114 C50 100 36 98 37 84 L42 8Z" fill="#d7263d"/><path d="M-42 8 L-36 92 C-38 116 -34 140 -6 146 C-18 126 -22 100 -22 80 L-26 8Z" fill="#b51d32"/><path d="M34 150 C62 152 72 132 60 114 C54 106 46 103 41 98 C30 112 26 134 34 150Z" fill="#1f9d57"/><path d="M-37 100 C-37 120 -34 141 -6 146 C-4 124 -14 104 -37 100Z" fill="#1f9d57"/><g stroke="#fff" stroke-width="3.400" stroke-linecap="round"><path d="M4 52 v28 M-8 59 l24 14 M16 59 l-24 14"/></g><path d="M-26 44 h.1 M26 46 h.1 M-20 88 h.1 M20 92 h.1 M8 118 h.1" stroke="#ffd23f" stroke-width="7" stroke-linecap="round"/><rect x="-52" y="-6" width="104" height="30" rx="15" fill="#fff" stroke="#aebfd6" stroke-width="2"/><path d="M-36 6 q5 6 10 0 M-14 12 q5 6 10 0 M10 6 q5 6 10 0 M30 12 q5 6 10 0" stroke="#cfdcec" stroke-width="2.600" fill="none" stroke-linecap="round"/>`];
const K_PAW: Bit = ['pg-kpaw', -14, -10, 28, 62, `<path d="M-8 -2 C-10 14 -10 28 -9 36 H9 C10 28 10 14 8 -2 C6 -9 -6 -9 -8 -2Z" fill="#8593a3"/><circle cx="0" cy="40" r="10.500" fill="#8593a3"/><circle cx="0" cy="42" r="5" fill="#f6d9dc"/><circle cx="-7" cy="36" r="2.200" fill="#f6d9dc"/><circle cx="0" cy="33" r="2.200" fill="#f6d9dc"/><circle cx="7" cy="36" r="2.200" fill="#f6d9dc"/>`];
const KOALA_ALL: readonly Bit[] = [SOCK, K_PAW, K_HEAD, K_EAR, HAT, TIP];
const koala: Act<Dir> = {
  id: 'koala', modes: ['page', 'show'], kind: 'xmas', ms: 14_900,
  start: (s) => { warm(s, KOALA_ALL); return dir(); },
  draw: (s, age, st) => {
    const t = cue(s, st, age, KOALA_ALL); if (t < 0 || t > 14_500) return;
    // (always in the header's gap on the right, on a short ribbon: mirrored, it would hang over the clock)
    const g = s.g, k = s.k * (s.phone ? 0.98 : 1); g.scale(k, k); const X = s.phone ? s.w / k - 88 : (s.w / k) * 0.81;
    const len = -250 + 346 * boing(t, 0, 0.0075, 0.0032) + hold(t, 13_000, 13_350, 13_400, 13_500) * 22 - inE(seg(t, 13_400, 14_300)) * 390, wake = t > 5000, jump = sin(seg(t, 5000, 5500) * PI);
    // a touch: the stocking swings, and whoever is in it sits bolt upright, eyes like saucers
    const sc = since(t, st.hit, 1200), startle = sc < 0 ? 0 : outE(cl(sc * 5)) * (1 - io(seg(sc, 0.62, 1))), swing = ring(t, st.hit, 0.0105, 0.0026) * 0.36;
    const sway = sin(t / 760) * 0.055 * (1 + ring(t, 5000, 0.006, 0.001) * 0.6) + swing, wave = hold(t, 7300, 7700, 10_400, 10_800), yawn = hold(t, 11_000, 11_500, 12_200, 12_600) * (1 - startle), doze = wake ? seg(t, 11_900, 12_900) : 1, br = sin(t / 620 - 0.6), rise = (wake ? mix(26, 15, doze) + jump * 20 : 15) + startle * 13;
    at(g, X, -10, sway, () => {
      g.strokeStyle = '#1f9d57'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-44, len + 12); g.quadraticCurveTo(-34, len - 52, 0, len - 70); g.quadraticCurveTo(34, len - 52, 44, len + 12); g.moveTo(0, -20); g.lineTo(0, len - 70); g.stroke();
      g.fillStyle = '#e63946'; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(0, len - 70); g.quadraticCurveTo(q * 26, len - 94, q * 26, len - 68); g.quadraticCurveTo(q * 20, len - 56, 0, len - 70); g.fill(); }
      at(g, 0, len + 14 - rise, -swing * 0.5, () => {
        const tilt = (wake ? sin(seg(t, 5900, 7100) * TAU) * 0.16 * (1 - doze) + 0.2 * doze + wave * sin(t / 240) * 0.07 : 0.2 + br * 0.03) * (1 - startle);
        if (wave > 0.02 || yawn > 0.02) at(g, -32, 2, 0, () => put(s, K_PAW, 0, 0, max(yawn * 2.45, wave * (2.6 + sin(t / 105) * 0.42)), 1));
        at(g, 0, 0, tilt, () => {
          const op = max(startle * 1.3, !wake ? 0 : t < 6100 ? 1.3 : (1 - doze) * blink(t, 8) * (1 - yawn * 0.9)); koalaHead(s, t, { open: op, ear: (wake ? -0.25 * jump + ring(t, 5000, 0.02, 0.003) * 0.4 + doze * 0.35 : 0.35 + br * 0.05) - startle * 0.55 + ring(t, st.hit, 0.03, 0.005) * 0.25, mouth: startle > 0.3 ? 0.5 : yawn > 0.1 ? yawn * 1.5 : wave * 0.9, happy: wave > 0.6 && op > 0.5 && startle < 0.1, look: wake && t < 7200 ? sin(seg(t, 5900, 7100) * TAU) : 0 });
          santaHat(s, 1, -48 - jump * 16 - startle * 12 - (wake ? ring(t, 5400, 0.02, 0.006) * 4 : 0) - ring(t, st.hit + 200, 0.024, 0.006) * 5, 0.1 + jump * 0.14 + startle * 0.1, 1.02, 0.35 - tilt * 2 + sin(t / 400) * 0.1 - swing * 2.4);
          if (wake && t < 5450) flash(g, 22, 0, seg(t, 5000, 5450), 52, '#4d93c8', 9); if (sc >= 0 && sc < 0.3) flash(g, 0, -30, sc / 0.3, 70, '#ffd23f', 11);
        }, 1, 1 + (wake ? 0 : br * 0.012));
      });
      const sq = ring(t, 420, 0.014, 0.004) * 0.05; at(g, 0, len, 0, () => { put(s, SOCK, 0, 0, 0, 1 - sq, 1 + sq); for (const q of [-1, 1]) if (!(q < 0 && (wave > 0.02 || yawn > 0.02))) put(s, K_PAW, q * 31, -10 - rise * 0.35, q * -0.1, 0.8, 0.62); });
      // the bubble at its nose grows and shrinks with each breath, and pops
      if (!wake && t > 1300 && startle < 0.05 && t - st.hit > 1700) at(g, 0, len + 14 - rise, 0.2 + br * 0.03, () => { const q = (0.55 + 0.45 * br) * min(1, (t - max(1300, st.hit + 1700)) / 600) * (1 + seg(t, 4100, 5000) * 0.9), R = 4 + q * 15; g.globalAlpha = 0.82; g.fillStyle = '#c5e8ff'; g.strokeStyle = '#4d93c8'; g.lineWidth = 2; g.beginPath(); g.arc(7 + R * 0.75, -13 + R * 0.6, R, 0, TAU); g.fill(); g.stroke(); g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(7 + R * 0.45, -13 + R * 0.25, R * 0.2, R * 0.3, 0.6, 0, TAU); g.fill(); });
    });
    if (abs(t - 5000) < half(s)) s.sound('pop');
  },
  tap: (s, x, y, age, st) => { const t = age - st.t0, k = s.k * (s.phone ? 0.98 : 1), X = s.phone ? s.w - 88 * k : s.w * 0.81; if (st.t0 < 0 || t < 600 || t > 13_300 || t - st.hit < 700 || y > 300 * k || abs(x - X) > 110 * k) return false; st.hit = t; s.dust(x, y, 16); s.sound('jingle'); return true; }
};

/* ================================================================== *
 * 6. A gingerbread man and a puppy: chased one way, and carried home the other
 * ================================================================== */
const GB = '#c47a3a', ICE = '#fff8ee';
const G_BODY: Bit = ['pg-gbody', -32, -100, 64, 108, `<path d="M-15 4 C-24 -2 -24 -22 -19 -42 C-34 -52 -34 -96 0 -96 C34 -96 34 -52 19 -42 C24 -22 24 -2 15 4 C6 8 -6 8 -15 4Z" fill="${GB}" stroke="#8d4f1e" stroke-width="3"/><path d="M-10 -44 h20" stroke="#8d4f1e" stroke-width="2" opacity=".35"/><path d="M-22 -84 q5 -5 9 0 t9 0 t9 0 t9 0 t8 1" stroke="${ICE}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M0 -38 L-14 -46 V-30Z M0 -38 L14 -46 V-30Z" fill="#d7263d"/><circle cx="0" cy="-38" r="4" fill="#ffd23f"/><circle cx="0" cy="-22" r="4.400" fill="#1f9d57"/><circle cx="0" cy="-8" r="4.400" fill="#d7263d"/><circle cx="-17" cy="-60" r="4.500" fill="#ff7a6a" opacity=".6"/><circle cx="18" cy="-60" r="4.500" fill="#ff7a6a" opacity=".6"/>`];
const G_LIMB: Bit = ['pg-glimb', -14, -12, 28, 52, `<path d="M-9 -4 C-10 8 -11 18 -11 25 C-11 39 11 39 11 25 C11 18 10 8 9 -4 C6 -11 -6 -11 -9 -4Z" fill="${GB}" stroke="#8d4f1e" stroke-width="3"/><path d="M-8 20 q4 -4 8 0 t8 0" stroke="${ICE}" stroke-width="3.600" fill="none" stroke-linecap="round"/>`];
const ginger = (s: Stage, t: number, o: { ph: number; run: number; ride?: boolean; look?: number; open?: number; mouth: number; wave?: number }): void => {
  const g = s.g, a = sin(o.ph) * o.run, b = cos(o.ph) * o.run;
  if (o.ride) { put(s, G_LIMB, 6, -2, -0.9); put(s, G_LIMB, 18, -40, -1.5 + sin(t / 90) * 0.1); } else { put(s, G_LIMB, 8, 0, -a * 1.1 - 0.1); put(s, G_LIMB, 18, -40, a * 1.2 - 1.2 + b * 0.2); }
  put(s, G_BODY); const l = o.look ?? 0.6; goggle(g, -7 + l * 3, -70, 6.6, o.open ?? 1, l); goggle(g, 9 + l * 3, -70, 6.6, o.open ?? 1, l); smile(g, 2 + l * 3, -59, 14, o.mouth);
  if (o.ride) { put(s, G_LIMB, -6, -1, 0.35); put(s, G_LIMB, -18, -40, 2.7 + sin(t / 85) * 0.4); } else { put(s, G_LIMB, -8, 0, a * 1.1 - 0.1); put(s, G_LIMB, -18, -40, 1.3 - a * 1.2); }
};
const P_BODY: Bit = ['pg-pbody', -52, -34, 104, 62, `<path d="M-46 -4 C-46 -24 -26 -30 0 -30 C28 -32 46 -22 46 -4 C46 14 28 22 0 20 C-28 22 -46 14 -46 -4Z" fill="#e9a94f"/><path d="M-38 10 C-20 22 24 22 40 10 C28 24 -26 26 -38 10Z" fill="#fff3dd"/><path d="M-14 -29 C-24 -14 -14 6 6 4 C24 2 24 -20 14 -30Z" fill="#fff3dd"/>`];
const P_LEG: Bit = ['pg-pleg', -10, -8, 28, 44, `<path d="M-7 -3 L-6 24 C-7 33 14 33 13 26 C12 21 7 21 6 19 L7 -3 C5 -8 -5 -8 -7 -3Z" fill="#d9943a"/><path d="M-6 24 C-7 33 14 33 13 26 C12 21 7 21 6 19Z" fill="#fff3dd"/>`];
const P_HEAD: Bit = ['pg-phead', -34, -46, 82, 66, `<path d="M-26 -14 C-26 -36 -10 -42 6 -40 C22 -38 28 -26 30 -18 C42 -18 46 -8 42 0 C38 10 20 14 6 14 C-14 16 -26 4 -26 -14Z" fill="#e9a94f"/><path d="M10 -40 C22 -38 28 -26 30 -18 C42 -18 46 -8 42 0 C38 10 20 14 8 12 C2 -4 2 -24 10 -40Z" fill="#fff3dd"/><ellipse cx="40" cy="-13" rx="6.500" ry="5.500" fill="#2b1a10"/><circle cx="38" cy="-15" r="1.700" fill="#fff"/>`];
const P_EAR: Bit = ['pg-pear', -14, -8, 28, 46, `<path d="M-8 -3 C-14 14 -12 30 0 33 C11 30 12 12 7 -3 C3 -8 -5 -8 -8 -3Z" fill="#b87326"/>`];
const P_TAIL: Bit = ['pg-ptail', -42, -36, 48, 46, `<path d="M2 6 C-16 6 -34 -8 -36 -28 C-26 -26 -10 -20 4 -6Z" fill="#e9a94f"/><path d="M-22 -10 C-30 -16 -36 -24 -36 -28 C-28 -27 -20 -23 -13 -18Z" fill="#fff3dd"/>`];
const puppy = (s: Stage, t: number, ph: number, o: { mouth: number; load?: () => void; happy?: boolean }): void => {
  const g = s.g, a = sin(ph), up = max(0, cos(ph)) * 13, leg = (x: number, q: number): void => put(s, P_LEG, x, -30, sin(ph + q) * 0.95);
  at(g, 0, -up, -a * 0.11, () => {
    leg(-26, 0.5); leg(32, PI + 0.4); put(s, P_TAIL, -42, -52, sin(t / 45) * 0.4); put(s, P_BODY, 0, -46, 0, 1 + a * 0.05, 1 - a * 0.05); leg(-32, 0); leg(26, PI);
    if (o.load) at(g, -6, -74, a * 0.12, o.load);
    at(g, 40, -72, a * 0.13 - 0.04, () => {
      put(s, P_EAR, 12, -32, -0.7 - cos(ph - 0.7) * 0.5, 0.9); g.fillStyle = '#7a1f2b'; g.beginPath(); g.ellipse(24, 7, 10, 3 + o.mouth * 8, 0.12, 0, TAU); g.fill(); g.fillStyle = '#ff7f96'; g.beginPath(); g.ellipse(16 - o.mouth * 4, 12 + a * 3, 12, 5, 0.45 + a * 0.3, 0, TAU); g.fill();
      put(s, P_HEAD); eye(g, 2, -18, 4.8, blink(t, 9), 0.3, o.happy); eye(g, 21, -20, 4.8, blink(t, 9), 0.3, o.happy); put(s, P_EAR, -16, -30, 0.7 + cos(ph - 0.7) * 0.55); santaHat(s, 1, -36, -0.12, 0.94, 0.2 - cos(ph - 1) * 0.6);
    });
  });
};
const CHASE_ALL: readonly Bit[] = [G_BODY, G_LIMB, P_BODY, P_LEG, P_HEAD, P_EAR, P_TAIL, HAT, TIP];
const chase: Act<Dir> = {
  id: 'gingerbread', modes: ['page', 'show'], kind: 'xmas', ms: 12_900,
  start: (s) => { warm(s, CHASE_ALL); return dir(); },
  draw: (s, age, st) => {
    const t = cue(s, st, age, CHASE_ALL); if (t < 0 || t > 12_400) return;
    const g = s.g, W = floorOf(s, st.flip, s.phone ? 0.95 : 1.12), trail = (x: number, seed: number): void => { g.fillStyle = '#fff'; g.strokeStyle = '#a9bfda'; g.lineWidth = 1.8; for (let i = 0; i < 3; i++) { const u = (t / 420 + i / 3 + seed) % 1; g.globalAlpha = (1 - u) * 0.9; g.beginPath(); g.arc(x - u * 52, -5 - u * 15, 4 + u * 9, 0, TAU); g.fill(); g.stroke(); } g.globalAlpha = 1; };
    // a touch: the biscuit turns a somersault, and the puppy jumps for joy a moment after
    const u1 = since(t, st.hit, 760), l1 = leap(u1), up1 = l1[0] * 96, q1 = l1[1], turn = u1 < 0.16 ? 0 : -io(cl((u1 - 0.16) / 0.64)) * TAU, u2 = since(t, st.hit + 140, 700), l2 = leap(u2), up2 = l2[0] * 58, q2 = l2[1], yap = u2 < 0 ? 0 : sin(u2 * PI);
    if (t < 6600) {
      // the chase: a stop to catch its breath in the middle, a look behind, and off with its legs spinning
      const u = t / 1000, m = min(W * 0.56, W - 170), go = (q: number): number => q < 2.2 ? mix(-90, m, 1 - (1 - q / 2.2) ** 1.6) : q < 3.75 ? m : q < 4.15 ? m - sin(((q - 3.75) / 0.4) * PI) * 16 : m + (q - 4.15) ** 1.7 * 330, x = go(u), stop = u > 2.1 && u < 3.7, spin = u > 3.55 && u < 4.4, ph = spin ? t / 32 : t / 62, saw = u > 3.05;
      const px = u < 4.15 ? -230 + inE(seg(u, 1.2, 4.3)) * (m + 40) + seg(u, 0.4, 4.2) * 50 : -230 + inE((4.15 - 1.2) / 3.1) * (m + 40) + 49 + (u - 4.15) * 760;
      if (x < W + 100) { if (!stop) trail(x - 20, 0.2); if (spin) puff(g, x - 10, 0, (t / 240) % 1, 0.8);
        at(g, x, -30 - up1 - (stop ? 0 : abs(cos(ph)) * 11) - (saw && u < 3.5 ? sin(seg(u, 3.05, 3.45) * PI) * 30 : 0), stop ? (saw ? -0.08 : 0.16) : spin ? -0.16 : 0.13, () => at(g, 0, -50, turn, () => at(g, 0, 50, 0, () => ginger(s, t, u1 >= 0 ? { ph: t / 40, run: 0.5, look: 0.2, open: 1.15, mouth: 1.2 } : stop ? { ph: t / 260, run: 0.16, look: saw ? -1 : u > 2.75 ? mix(0.6, -1, seg(u, 2.75, 2.95)) : 0.3, open: saw ? 1.2 : 0.75, mouth: saw ? 1.2 : 0.4 + sin(t / 110) * 0.2 } : { ph, run: 1, look: u > 4.2 ? -0.8 : 0.7, mouth: 0.8 }))), 1 - q1 * 0.7, (1 + q1) * (stop && !saw ? 1 + sin(t / 110) * 0.025 : 1));
        // out of breath: beads of sweat fly off; then it sees who is behind it
        if (stop && !saw && u1 < 0) { g.fillStyle = '#8fd0ff'; g.strokeStyle = '#4d93c8'; g.lineWidth = 1.4; for (let i = 0; i < 3; i++) { const v = (t / 520 + i / 3) % 1, a = -2.2 + i * 0.55; g.globalAlpha = 1 - v; g.beginPath(); g.ellipse(x + cos(a) * (30 + v * 26), -112 + sin(a) * (20 + v * 22) + v * v * 26, 3.4, 5, a + PI / 2, 0, TAU); g.fill(); g.stroke(); } g.globalAlpha = 1; }
        if (saw && u < 3.6) flash(g, x - 4, -150, seg(u, 3.05, 3.55), 46, '#ff9f1c', 8); if (u > 4.15 && beat(t, s)) gold(s, x - 34, -62, 1); }
      const pp = min(px, x - 185); if (pp < W + 150) { trail(pp - 40, 0.6); at(g, pp, -up2, 0, () => puppy(s, t, t / 82, { mouth: max(0.6, yap), happy: yap > 0.3 }), 1 - q2 * 0.7, 1 + q2); if (u2 > 0.8) puff(g, pp, 0, (u2 - 0.8) / 0.4, 0.9); }
    } else {
      const u = seg(t, 6900, 12_300), x = W + 130 - u * (W + 280); if (beat(t, s) && x > 0 && x < W) gold(s, x + 74, -48 - sin(t / 70) * 14, 1);
      g.save(); g.translate(x, 0); g.scale(-1, 1); trail(-48, 0.4); if (u2 > 0.8) puff(g, 0, 0, (u2 - 0.8) / 0.4, 0.9);
      at(g, 0, -up2, 0, () => puppy(s, t, t / 92, { mouth: max(0.9, yap), happy: true, load: () => at(g, 0, -6 - max(0, cos(t / 92 - 0.6)) * 9 - up1 * 0.5, 0, () => at(g, 0, -50, turn, () => at(g, 0, 50, 0, () => ginger(s, t, { ph: 0, run: 0, ride: turn === 0, look: 0.5, open: u1 >= 0 ? 1.15 : blink(t, 10), mouth: 1.1 }))), 0.86) }), 1 - q2 * 0.7, 1 + q2); g.restore();
    }
  },
  tap: (s, x, y, age, st) => { const t = age - st.t0; if (st.t0 < 0 || y < s.h - 230 * s.k || t - st.hit < 850) return false; st.hit = t; s.dust(x, y - 20 * s.k, 16); s.sound('jingle'); return true; }
};

/* ================================================================== *
 * 7. A galah on a rolling bauble
 * ================================================================== */
const GLOBE: Bit = ['pg-globe', -78, -78, 156, 156, `<circle r="72" fill="#d7263d"/><path d="M-70 -17 Q0 5 70 -17 L70 17 Q0 39 -70 17Z" fill="#1f9d57"/><path d="M-70 -17 Q0 5 70 -17 M-70 17 Q0 39 70 17" stroke="#ffd23f" stroke-width="6" fill="none"/><path d="M-54 2 l10 -8 10 12 -10 10z M-14 11 l12 -10 12 10 -12 12z M34 6 l10 -12 10 8 -10 12z" fill="#ffd23f"/><g stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M0 -60 v26 M-11 -54 l22 14 M11 -54 l-22 14"/></g><path transform="translate(1 -8)" d="M-34 48 l4 7 8 1 -6 6 2 8 -8 -4 -7 4 1 -8 -6 -6 8 -1z M22 46 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" fill="#ffd23f"/><circle r="72" fill="none" stroke="#8d1526" stroke-width="3"/><rect x="-13" y="-79" width="26" height="12" rx="3" fill="#ffd23f" stroke="#c98a00" stroke-width="2"/>`];
const GLOSS: Bit = ['pg-gloss', -76, -76, 152, 152, `<path d="M50 -52 C82 -16 76 46 22 68 C-14 82 -56 62 -68 26 C-34 62 48 46 50 -52Z" fill="#000" opacity=".17"/><ellipse cx="-30" cy="-36" rx="17" ry="25" transform="rotate(40 -30 -36)" fill="#fff" opacity=".55"/><circle cx="-50" cy="-8" r="5" fill="#fff" opacity=".6"/>`];
const GA_BODY: Bit = ['pg-gabody', -52, -84, 92, 88, `<path d="M-24 -20 L-50 2 L-40 3 L-14 -6Z" fill="#8893a5"/><path d="M-26 -22 C-26 -50 -14 -62 4 -62 C24 -62 30 -44 26 -26 C22 -8 10 -2 -4 -3 C-18 -4 -26 -10 -26 -22Z" fill="#ec6f8e"/><path d="M-14 -56 C-16 -72 -4 -80 10 -78 C26 -76 32 -64 29 -54 C26 -42 10 -40 0 -44 C-8 -46 -13 -50 -14 -56Z" fill="#ec6f8e"/><path d="M26 -68 C37 -68 40 -57 33 -49 C32 -54 28 -56 24 -56Z" fill="#fff1d6" stroke="#b9a583" stroke-width="1.400"/><path d="M-12 -62 C-10 -76 2 -82 14 -78 C20 -76 25 -73 27 -68 C14 -70 -2 -70 -12 -62Z" fill="#ffd3dd"/>`];
const GA_CREST: Bit = ['pg-gacrest', -22, -28, 36, 34, `<path d="M8 2 C4 -12 -4 -20 -14 -25 C-14 -14 -11 -8 -6 -3 C-12 -7 -16 -8 -20 -8 C-17 0 -8 6 4 5Z" fill="#ffd3dd" stroke="#f29ab0" stroke-width="1.600"/>`];
const GA_WING: Bit = ['pg-gawing', -16, -10, 34, 66, `<path d="M-10 -4 C-18 18 -10 44 4 53 C4 46 8 46 10 40 C10 34 14 32 14 24 C16 10 14 0 9 -5 C4 -10 -7 -10 -10 -4Z" fill="#9aa5b7"/><path d="M-6 12 C-6 28 0 42 4 53 C4 46 8 46 10 40 C10 34 14 32 14 24 C8 28 -2 22 -6 12Z" fill="#78849a"/>`];
const GA_LEG: Bit = ['pg-galeg', -8, -4, 24, 28, `<path d="M0 0 V17 M-5 19 H12 M0 17 L9 13" stroke="#6b7486" stroke-width="5" stroke-linecap="round" fill="none"/>`];
const GALAH_ALL: readonly Bit[] = [GLOBE, GLOSS, GA_BODY, GA_CREST, GA_WING, GA_LEG, SCF_G], GALAH_MS = 11_500, BUMP = 5200;
/** where the bauble is, in the floor's units */
const galahX = (t: number, W: number): number => { const u = t / GALAH_MS; return -110 + (W + 240) * (u + 0.028 * sin(u * TAU * 2)); };
/** three feathers let go at x, floating down as e (seconds) goes on */
const feathers = (g: G, e: number, x: number): void => { if (e <= 0 || e > 4.2) return; for (let i = 0; i < 3; i++) { const fx = x + (i - 1) * 46 + sin(e * 2.6 + i * 2) * 26, fy = -230 - sin(min(1, e * 1.6) * PI * 0.5) * 34 + e * (54 + i * 9); if (fy < 14) { g.globalAlpha = 1 - seg(fy, -26, 10); at(g, fx, fy, sin(e * 2.6 + i * 2 + 1) * 0.9 + 0.6, () => { g.fillStyle = i % 2 ? '#9aa5b7' : '#ec6f8e'; g.beginPath(); g.ellipse(0, 0, 11, 4.5, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-14, 0); g.lineTo(9, 0); g.stroke(); }); g.globalAlpha = 1; } } };
const galah: Act<Dir> = {
  id: 'galah', modes: ['page', 'show'], kind: 'xmas', ms: 12_000,
  start: (s) => { warm(s, GALAH_ALL); return dir(); },
  draw: (s, age, st) => {
    const t = cue(s, st, age, GALAH_ALL); if (t < 0 || t > GALAH_MS) return;
    const g = s.g, W = floorOf(s, st.flip, s.phone ? 0.8 : 0.96, 6), x = galahX(t, W), roll = x / 72, bx = galahX(BUMP, W) + 62;
    // a touch: the bauble bounces, and the bird goes up, right over in a loop, and comes down in a flurry of feathers
    const tu = since(t, st.hit, 900), loopU = tu < 0 ? 0 : io(cl(tu * 1.15)), tb = tu < 0 ? 0 : abs(sin(cl(tu * 1.6) * PI)) * 26;
    const fly = seg(t, BUMP, BUMP + 1500), up = sin(fly * PI) * 74 + (tu < 0 ? 0 : sin(tu * PI) * 92), air = up > 3, bb = (t > BUMP - 40 ? abs(sin(cl((t - BUMP + 40) / 620) * PI)) * 34 + abs(sin(seg(t, BUMP + 580, BUMP + 900) * PI)) * 10 : 0) + tb, squash = (bb < 6 && (t > BUMP + 560 && t < BUMP + 720 || tu > 0.6 && tu < 0.78) ? 0.1 : 0);
    // on its toes: a wobble that grows till it nearly tips off, and a save
    const nerve = hold(t, 7600, 8300, 8900, 9300), off = sin(t / 330) * 0.1 - nerve * 0.36 + sin(t / 120) * nerve * 0.07, flap = air ? sin(t / 38) : sin(t / 60) * (0.18 + nerve * 0.9);
    // the lump of snow it does not see coming
    if (t < BUMP + 500) { const flat = seg(t, BUMP - 60, BUMP + 120); g.fillStyle = '#fff'; g.strokeStyle = '#a9bfda'; g.lineWidth = 2; g.globalAlpha = seg(t, 600, 1200) * (1 - seg(t, BUMP + 200, BUMP + 500)); g.beginPath(); g.ellipse(bx, 4, 30 + flat * 16, 20 * (1 - flat * 0.75), 0, PI, TAU); g.fill(); g.stroke(); g.globalAlpha = 1; } puff(g, bx, 0, seg(t, BUMP - 40, BUMP + 520), 1.3);
    puff(g, x - 66, 0, (t / 460) % 1, 0.6);
    at(g, x, -72 - bb, 0, () => {
      at(g, 0, 0, 0, () => put(s, GLOBE, 0, 0, roll), 1 + squash, 1 - squash); put(s, GLOSS); glint(g, -34, -40, (0.5 + 0.5 * sin(t / 170)) * 12); glint(g, 30, 22, max(0, sin(t / 230 + 2)) * 8);
      at(g, 0, 0, off, () => at(g, 0, -70 - up, -off * 0.6 + (air ? sin(fly * TAU) * 0.18 : 0.06), () => at(g, 0, -40, -loopU * TAU, () => at(g, 0, 40, 0, () => {
        const ph = t / 58, l = air ? 0.5 : 0; put(s, GA_WING, 8, -44, -(1.5 + flap * 0.9)); for (const q of [0, PI]) put(s, GA_LEG, q ? 6 : -4, -20 - (air ? 0 : max(0, sin(ph + q)) * 7), air ? l + sin(t / 45 + q) * 0.5 : sin(ph + q) * 0.75, 1);
        at(g, 0, -16, 0, () => { put(s, GA_CREST, 4, -62, -0.5 + (air || nerve > 0.4 ? 0.85 : 0.15) + sin(t / 130) * 0.14, 1.15); put(s, GA_BODY, 0, 0, 0, 1, 1 + sin(ph * 2) * 0.03); goggle(g, 14, -62, 6.4, air || nerve > 0.4 ? 1.2 : blink(t, 11), nerve > 0.4 ? -0.2 : 0.7, nerve > 0.4 || air ? 0.7 : 0); put(s, SCF_G, 6, -44, 0.1, 0.72); }, 1.12);
        put(s, GA_WING, -14, -50, 1.5 + flap * 0.9, 1.1);
      })), 1.12));
    });
    feathers(g, (t - BUMP) / 1000, galahX(BUMP, W)); if (st.hit > 0) feathers(g, (t - st.hit - 150) / 1000, st.hx);
    if (tu > 0 && tu < 0.5) flash(g, x, -150, tu * 2, 80, '#ffd23f', 12);
    if (abs(t - BUMP) < half(s)) s.sound('pop');
  },
  tap: (s, x, y, age, st) => { const t = age - st.t0, k = s.k * (s.phone ? 0.8 : 0.96), X = galahX(t, s.w / k); if (st.t0 < 0 || y < s.h - 300 * k || t - st.hit < 900 || t > BUMP - 950 && t < BUMP + 1500 || abs((st.flip ? s.w - x : x) / k - X) > 150) return false; st.hit = t; st.hx = X; s.dust(x, y, 16); s.sound('pop'); return true; }
};

/* ================================================================== *
 * 8. The show's sky: northern lights, and two shooting stars that write a tree each
 * ================================================================== */
interface Sky { strip: HTMLCanvasElement[]; tree: Float32Array; n: number }
const HUES = [['120,255,190', '60,190,255'], ['90,235,255', '160,110,255'], ['190,255,150', '255,120,210']];
const aurora: Act<Sky> = {
  id: 'aurora', modes: ['show'], kind: 'xmas', ms: 15_500, weight: 1.2,
  start: (s) => {
    warm(s, [STAR]); const n = 240, tree = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = i / (n - 1), a = v * TAU * 5.5; tree[i * 3] = sin(a) * (0.03 + 0.97 * v); tree[i * 3 + 1] = v + cos(a) * 0.05 * v; tree[i * 3 + 2] = cos(a); }
    return { n, tree, strip: HUES.map(([a, b]) => { const c = document.createElement('canvas'); c.width = 2; c.height = 128; const q = c.getContext('2d'); if (q) { const f = q.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, `rgba(${b},0)`); f.addColorStop(0.45, `rgba(${b},.34)`); f.addColorStop(0.86, `rgba(${a},.72)`); f.addColorStop(1, `rgba(${a},0)`); q.fillStyle = f; q.fillRect(0, 0, 2, 128); } return c; }) };
  },
  draw: (s, t, st) => {
    const { g, w: W, h: H, k } = s, fade = hold(t, 0, 1800, 13_300, 15_400), cols = s.phone ? 48 : 104, cw = W / cols, px = (i: number): number => floor(i * cw * s.dpr) / s.dpr;
    g.globalCompositeOperation = 'lighter';
    st.strip.forEach((c, j) => { for (let i = 0; i < cols; i++) { const u = i / cols, q = t / 1000, y = H * (0.3 + j * 0.055) + sin(u * 5.2 + q * 0.55 + j * 2.1) * H * 0.075 + sin(u * 12 - q * 0.8 + j) * H * 0.022, l = H * (0.27 + 0.07 * sin(u * 9 + q * 0.9 + j * 1.3)) , a = 0.62 + 0.38 * sin(u * 23 + q * 1.7 + j * 1.9) * sin(u * 7 - q * 0.6 + j); g.globalAlpha = max(0, fade * a * 0.62); g.drawImage(c, px(i), y - l, px(i + 1) - px(i), l); } });
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.lineCap = 'round';
    const trees = s.phone ? [[0.5, 0.71, 0.21]] : [[0.13, 0.42, 0.46], [0.87, 0.42, 0.46]];
    trees.forEach(([cx, ty, th], j) => {
      const a = t - 900 - j * 260, X = cx * W, Y = ty * H, h = th * H, r = h * 0.4, side = j ? -1 : 1, pt = (i: number): [number, number] => [X + st.tree[i * 3] * r * side, Y + st.tree[i * 3 + 1] * h];
      if (a < 0) return; const enter = seg(a, 0, 1100), draw = io(seg(a, 1100, 5600)), gone = seg(a, 10_600, 13_000), head = floor(draw * (st.n - 1)), tail = floor(gone * (st.n - 1));
      if (enter < 1) { const e = inE(enter) * 0.5 + enter * 0.5, sx = X - side * W * 0.5, sy = -H * 0.08, px = mix(sx, X, e), py = mix(sy, Y, e) - sin(e * PI) * H * 0.05, bx = mix(sx, X, max(0, e - 0.16)), by = mix(sy, Y, max(0, e - 0.16)) - sin(max(0, e - 0.16) * PI) * H * 0.05; for (const [w, c] of [[9, 'rgba(255,210,63,.3)'], [3.4, '#fff3b0']] as const) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); g.moveTo(bx, by); g.lineTo(px, py); g.stroke(); } put(s, STAR, px, py, a / 160, 0.7 * k); return; }
      // the far side of each turn is dim and the near side bright
      for (const [w, c, near] of [[4, 'rgba(255,200,80,.42)', 0], [14, 'rgba(125,255,170,.2)', 1], [5.4, '#ffe27a', 1], [2, '#fffbe6', 1]] as const) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); let on = false; for (let i = tail; i <= head; i++) { if ((st.tree[i * 3 + 2] >= -0.08) === (near === 1)) { const [x, y] = pt(i); if (on) g.lineTo(x, y); else g.moveTo(x, y); on = true; } else on = false; } g.stroke(); }
      for (let i = 14; i <= head; i += 11) if (i >= tail && st.tree[i * 3 + 2] > -0.3) { const [x, y] = pt(i), z = max(0, over(cl((head - i) / 14 + (draw >= 1 ? 1 : 0)))), tw = 0.6 + 0.4 * sin(t / 230 + i); g.fillStyle = ['#ff5d6c', '#5cc8ff', '#ffd23f', '#ff9ed2', '#7dffa8'][(i / 11 | 0) % 5]; g.globalAlpha = 0.28 * tw; g.beginPath(); g.arc(x, y, 13 * k * z, 0, TAU); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, (4.4 + tw * 2) * k * max(0, z), 0, TAU); g.fill(); }
      const [x, y] = pt(head); if (draw < 1) { put(s, STAR, x, y, a / 140, 0.6 * k); if (beat(t, s)) s.dust(x, y, 2); }
      const top = boing(a, 5600, 0.014, 0.004) * (1 - over(gone) * (gone > 0 ? 1 : 0)); if (top > 0.02) { g.globalAlpha = 0.25; g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(X, Y - 10 * k, (44 + sin(t / 260) * 6) * k * top, 0, TAU); g.fill(); g.globalAlpha = 1; put(s, STAR, X, Y - 10 * k, sin(t / 500) * 0.2, 1.25 * k * top); }
      if (gone > 0 && gone < 1 && beat(t, s)) { const [ex, ey] = pt(tail); s.dust(ex, ey, 3); } if (abs(a - 5600) < half(s) && !j) s.sound('found');
    });
  }
};

/* ================================================================== *
 * 9. New Year: a mirror ball comes down, and the animals dance with sparklers
 * ================================================================== */
const MIRROR: Bit = ['pg-mirror', -66, -80, 132, 146, `<rect x="-9" y="-78" width="18" height="18" rx="4" fill="#ffd23f" stroke="#b97f00" stroke-width="2"/><circle r="62" fill="#5d6b91"/>${Array.from({ length: 9 }, (_, j) => { const y0 = -58 + j * 13, w = Math.sqrt(max(0, 61 * 61 - (y0 + 6) ** 2)), n = max(3, Math.round(w / 6.5)); return Array.from({ length: n }, (_, i) => { const a = -PI / 2 + (i / n) * PI, b = -PI / 2 + ((i + 1) / n) * PI, x = Math.sin(a) * w, x2 = Math.sin(b) * w; return `<rect x="${(x + 0.8).toFixed(1)}" y="${y0}" width="${max(0.6, x2 - x - 1.6).toFixed(1)}" height="11" rx="1.500" fill="${['#dfe8ff', '#a9b8e0', '#ffc6e2', '#8ea0d0', '#bff0ff', '#fff3b0', '#c9b6ff'][(i * 3 + j * 5) % 7]}"/>`; }).join(''); }).join('')}<circle r="62" fill="none" stroke="#3a4468" stroke-width="3"/><ellipse cx="-22" cy="-26" rx="12" ry="19" transform="rotate(40 -22 -26)" fill="#fff" opacity=".5"/>`];
const DISCO = ['#ff5d8f', '#ffd23f', '#5cc8ff', '#a78bfa', '#5fe39a', '#ff9f43'];
const DISCO_ALL: readonly Bit[] = [MIRROR, PARTY1, PARTY2, PARTY3, ...PEN_ALL, ...ROO_ALL, SCF_R, SCF_B, ...BAND_ALL];
interface DiscoSt extends Dir { beams: HTMLCanvasElement[] }
/** one beam of coloured light, drawn once: brightest by the ball, thinning out to nothing (it points along +x from 0, 50) */
const beamOf = (c: string): HTMLCanvasElement => { const e = document.createElement('canvas'); e.width = 340; e.height = 100; const q = e.getContext('2d'); if (q) { q.fillStyle = c; q.globalAlpha = 0.075; for (let j = 0; j < 9; j++) { const r = 340 * (0.36 + j * 0.08); q.beginPath(); q.moveTo(50, 50); q.arc(0, 50, r, -0.13, 0.13); q.closePath(); q.fill(); } } return e; };
const disco: Act<DiscoSt> = {
  id: 'mirrorball', modes: ['page', 'show'], kind: 'ny', ms: 15_300, weight: 1.3,
  start: (s) => { warm(s, DISCO_ALL); return { ...dir(), beams: DISCO.map(beamOf) }; },
  draw: (s, age, st) => {
    const t = cue(s, st, age, DISCO_ALL); if (t < 0 || t > 14_800) return;
    // (the ball always hangs in the header's gap on the right: mirrored, it would come down beside the clock)
    const { g, k } = s, on = hold(t, 900, 1900, 13_000, 13_900), bx = s.w * (s.phone ? 0.5 : 0.76), Z = k * (s.phone ? 0.8 : 1), by = (-110 + 196 * boing(t, 0, 0.008, 0.0034) - inE(seg(t, 13_500, 14_600)) * 230) * Z;
    const tu = since(t, st.hit, 800), lp = leap(tu), jump = lp[0] * 64, jq = lp[1], tw0 = tu < 0.16 ? 1 : cos(io(cl((tu - 0.16) / 0.64)) * TAU), twirl = abs(tw0) < 0.14 ? (tw0 < 0 ? -0.14 : 0.14) : tw0, knock = ring(t, st.hit, 0.012, 0.003);
    // spots of light sweep round the edges
    for (let i = 0; i < (s.phone ? 14 : 30); i++) { const a = (i / 30) * TAU * 2.3 + t / 1500, top = i % 3 === 0, x = s.w * (0.5 + 0.6 * sin(a)), y = top ? s.h * (0.03 + ((i * 7) % 10) * 0.011) : s.h * (0.86 + ((i * 5) % 9) * 0.013); g.globalAlpha = on * 0.42 * (0.45 + 0.55 * cos(a) ** 2); g.fillStyle = DISCO[i % 6]; g.beginPath(); g.ellipse(x, y, (17 + (i % 4) * 6) * k * (0.5 + 0.5 * abs(cos(a))), (12 + (i % 3) * 4) * k, 0.2, 0, TAU); g.fill(); }
    // six beams turn about the ball (each one a picture made beforehand)
    g.globalAlpha = on; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + t / 1900 + knock * 0.5, r = ((300 + sin(t / 400 + i) * 40) / 340) * Z; g.save(); g.translate(bx, by); g.rotate(a); g.scale(r, r); g.drawImage(st.beams[i], 0, -50); g.restore(); }
    g.globalAlpha = 1; g.strokeStyle = '#8b95b5'; g.lineWidth = 5 * Z; g.beginPath(); g.moveTo(bx, -10); g.lineTo(bx, by - 74 * Z); g.stroke(); put(s, MIRROR, bx, by, sin(t / 800) * 0.04 + knock * 0.22, Z * (1 + (tu < 0 ? 0 : sin(tu * PI) * 0.08)));
    // the tiles flash as it turns
    for (let i = 0; i < 6; i++) { const u = (t / 900 + i * 0.37) % 1, a = i * 2.2 + floor(t / 900 + i * 0.37); glint(g, bx + cos(a) * 44 * Z, by + sin(a) * 40 * Z, sin(u * PI) * 15 * Z, '#fff'); }
    if (tu >= 0) { flash(g, st.hx, st.hy, tu, 110 * k, '#fff3b0', 14); flash(g, bx, by, tu, 150 * Z, '#ffd23f', 16); }
    // a conga line with sparklers, all the way across the foot of the screen: nobody stands still over the dock
    const W = floorOf(s, st.flip, s.phone ? 0.86 : 1), B = t / 250, step = abs(sin(B)), gap = s.phone ? 150 : 190, lead = -150 + ((t - 1300) / 11_600) * (W + 300 + gap * 2) + sin(B * 2) * 14;
    const who = (i: number, f: (b: number) => void): void => { const X = lead - i * gap; if (t < 1300 || X < -170 || X > W + 170) return; at(g, X, -step * 9 - jump, sin(B + i) * 0.05, () => f(B + i * 0.4), (1 + (1 - step) * 0.03) * twirl * (1 - jq * 0.7), (1 - (1 - step) * 0.05) * (1 + jq)); if (tu > 0.8) puff(g, X, 0, (tu - 0.8) / 0.2 * 0.5, 0.8); };
    who(0, (b) => kanga(s, t, { ph: b, step: 0.6, body: sin(b) * 0.12, head: -sin(b) * 0.16, arms: [-2.5 + sin(b) * 0.35, -0.5 + cos(b) * 0.4, -2 - sin(b) * 0.5, -0.8], hat: PARTY1, happy: sin(b / 4) > 0.2 || tu >= 0, mouth: 0.8, near: () => sparkler(s, t, 0) }));
    who(1, (b) => { put(s, BOOT, 10, -27 - max(0, sin(b)) * 14, -max(0, sin(b)) * 0.6, 1.1); put(s, BOOT, -10, -27 - max(0, -sin(b)) * 14, -max(0, -sin(b)) * 0.6, 1.1); at(g, 0, -28, sin(b) * 0.14, () => { const p = PL.koala; arm(s, p.slv, p.cuf, 14, -38, -2.4 - cos(b) * 0.3, -0.4, () => sparkler(s, t, 0)); put(s, p.coat); at(g, 0, -45, -sin(b) * 0.2, () => { koalaHead(s, t, { open: blink(t, 1), ear: sin(b * 2 - 0.8) * 0.2, mouth: 0.9, happy: sin(b / 4 + 2) > 0.2 || tu >= 0, look: sin(b / 3) }); put(s, PARTY3, 0, -50, 0, 1.05); }); arm(s, p.slv, p.cuf, -14, -38, 2.4 + sin(b) * 0.4, 0.4); }, 1.15); });
    who(2, (b) => penguin(s, t, { ph: b, wings: [2.35 + sin(b) * 0.4, 2.3 - sin(b) * 0.4], hat: PARTY2, scarf: SCF_B, mouth: 0.5 + sin(b * 2) * 0.4, look: sin(b / 2), held: () => sparkler(s, t, 0.6) }));
    if (beat(t, s) && lead > 0 && lead < W) gold(s, lead + 34, -214 - step * 9, 1);
    if (abs(t - 1900) < half(s)) s.sound('pop');
  },
  tap: (s, x, y, age, st) => { const t = age - st.t0; if (st.t0 < 0 || t < 1500 || t > 13_400 || t - st.hit < 800) return false; const low = y > s.h - 240 * s.k, ball = y < 175 * s.k && abs(x - s.w * (s.phone ? 0.5 : 0.76)) < 95 * s.k; if (!low && !ball) return false; st.hit = t; st.hx = x; st.hy = y; s.dust(x, y, 22); s.sound('pop'); return true; }
};
/** a sparkler in a hand, pointing up at 0 */
const sparkler = (s: Stage, t: number, r: number): void => at(s.g, 0, 0, r + PI, () => { const g = s.g; g.strokeStyle = '#8b95b5'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -34); g.stroke(); fizz(g, t, 0, -38, 24); });

export const ACTS: Act<any>[] = [parade, abseil, snowman, loop, koala, chase, galah, aurora, disco];
