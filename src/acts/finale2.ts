import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * Christmas morning, the toys wake up (centre stage, Christmas Day): `fin-morning`.
 * A pop-up book opens on a room at summer dawn: a window with a gum tree outside, a tree in a pot, stockings on a string, a pile of presents.
 * The presents open by themselves, one by one: a brick train on a loop of track round the tree, a wind-up robot, a kite, a toy trumpet,
 * a spinning top and a teddy in pyjamas. The smallest present shakes, everyone turns to look, and out comes a fountain of stars with a
 * tiny kangaroo in antlers on top of it. All the toys parade once round the tree, the tree's star showers gold, and the book closes.
 * Small jokes on the way: the smallest present lands on the trumpet's box (which toots) and tumbles off; the robot runs down as the
 * parade forms and the joey winds its key; the teddy falls asleep on the track and the engine scoops him up; the top ends up dizzy.
 * Everything is a function of the act's age and the time since the last frame, so it plays the same at 30 and at 60 frames a second.
 * Every character is a puppet of separate drawings about its own joints; one unit is one px at 1920 x 1080.
 * Wide, still things are painted once in `start` on their own canvases; a frame only places them.
 * ------------------------------------------------------------------ */
type G = CanvasRenderingContext2D;
const act = <S>(a: Act<S>): Act<S> => a;

/* ---------------- timing ---------------- */
const { PI, sin, cos, abs, min, max, floor, ceil, exp, hypot, round } = Math, TAU = PI * 2;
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
/** away at a steady pace with a gentle start and stop */
const tz = (u: number, a = 0.15): number => { u = cl(u); return u < a ? (u * u) / (2 * a * (1 - a)) : u > 1 - a ? 1 - ((1 - u) * (1 - u)) / (2 * a * (1 - a)) : (u - a / 2) / (1 - a); };
const blink = (t: number, seed = 0): number => { const m = (t + seed * 811) % (2700 + seed * 97); return m < 170 ? abs(m - 85) / 85 : 1; };
/** a small seeded generator (mulberry32): the act's own dice */
type Dice = () => number;
const dice = (seed: number): Dice => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const dtOf = (s: Stage): number => cl(s.dt, 0.001, 0.05);

/* ---------------- drawing ---------------- */
interface Part { id: string; x: number; y: number; w: number; h: number; svg: string }
const part = (id: string, x: number, y: number, w: number, h: number, svg: string): Part => ({ id: `fm-${id}`, x, y, w, h, svg });
const put = (s: Stage, p: Part, x = 0, y = 0, r = 0, sx = 1, sy = sx): void => {
  const i = s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); if (!i) return;
  const g = s.g; g.save(); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); g.drawImage(i, p.x, p.y, p.w, p.h); g.restore();
};
const warm = (s: Stage, ps: readonly Part[]): void => { for (const p of ps) s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); };
/** everything `f` draws hangs from a joint at x, y */
const at = (g: G, x: number, y: number, r: number, f: () => void, sx = 1, sy = sx): void => { g.save(); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); f(); g.restore(); };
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
const rrect = (g: G, x: number, y: number, w: number, h: number, r: number): void => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const starPath = (g: G, x: number, y: number, r: number, rot = 0, inner = 0.48): void => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - PI / 2 + (i * PI) / 5, l = i % 2 ? r * inner : r; g.lineTo(x + cos(a) * l, y + sin(a) * l); } g.closePath(); };
const heart = (g: G, x: number, y: number, r: number): void => { g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.8, y - r * 1.35, x, y - r * 0.45); g.bezierCurveTo(x + r * 0.8, y - r * 1.35, x + r * 1.7, y - r * 0.1, x, y + r); g.fill(); };

/* ---------------- puffs, sparks, paper, stars and the trumpet's shapes: throwaway bits, in the act's own units ---------------- */
const PUFF = 0, SPARK = 1, CONF = 2, STAR = 3, SHAPE = 4;
interface Fx { k: number; x: number; y: number; vx: number; vy: number; a: number; life: number; r: number; c: string; rot: number; vr: number }
const GOLD = ['#ffc21a', '#ffdf6b', '#ff9f1a', '#fff3b8'], PAPER = ['#ff4d5e', '#ffc21a', '#1fae6a', '#2f8dff', '#b04dff', '#ff7ac0'], DUST = ['#f3e4c3', '#e8d3a8', '#fff6e0'], STEAM = ['#ffffff', '#eef4ff'];
const fx = (R: Dice, to: Fx[], k: number, x: number, y: number, n: number, speed: number, cols: readonly string[], o: { dir?: number; fan?: number; life?: number; r?: number; cap?: number } = {}): void => {
  for (let i = 0; i < n && to.length < (o.cap ?? 150); i++) { const a = (o.dir ?? -PI / 2) + (R() * 2 - 1) * (o.fan ?? PI), v = speed * (0.35 + R() * 0.65);
    to.push({ k, x, y, vx: cos(a) * v, vy: sin(a) * v, a: 0, life: (o.life ?? 0.8) * (0.7 + R() * 0.45), r: (o.r ?? 6) * (0.7 + R() * 0.55), c: cols[floor(R() * cols.length) % cols.length], rot: R() * TAU, vr: R() * 16 - 8 }); }
};
const drawFx = (g: G, list: Fx[], dt: number, fade = 1): void => {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]; p.a += dt; if (p.a >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
    const u = p.a / p.life;
    if (p.k === PUFF) { const d = exp(-3.4 * dt); p.vx *= d; p.vy = p.vy * d - 16 * dt; }
    else if (p.k === SPARK) { const d = exp(-2.4 * dt); p.vx *= d; p.vy = p.vy * d + 240 * dt; }
    else if (p.k === CONF) { const d = exp(-2.1 * dt), ph = p.a * 6.2 + p.vr; p.vx = p.vx * d + cos(ph) * 520 * dt; p.vy = p.vy * d + (300 + 330 * abs(sin(ph))) * dt; }
    else if (p.k === SHAPE) { const d = exp(-1.5 * dt); p.vx = p.vx * d + sin(p.a * 4 + p.vr) * 40 * dt; p.vy = p.vy * d - 36 * dt; }
    else p.vy += 900 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt * (p.k === SHAPE ? 0.2 : 1); g.fillStyle = p.c;
    if (p.k === PUFF) { g.globalAlpha = (1 - u) * 0.7 * fade; g.beginPath(); g.arc(p.x, p.y, p.r * (0.55 + u * 1.1), 0, TAU); g.fill(); }
    else if (p.k === SPARK) { g.globalAlpha = min(1, (1 - u) * 2.2) * fade; twinkle(g, p.x, p.y, p.r * (1.15 - u * 0.6)); }
    else if (p.k === CONF) { g.globalAlpha = min(1, (1 - u) * 3) * fade; const ph = p.a * 6.2 + p.vr, an = 0.8 * sin(ph) + (p.vr > 0 ? 0.3 : -0.3), c = cos(an), sn = sin(an), w = p.r, h = p.r * 0.62 * (0.3 + 0.7 * abs(cos(ph))); g.beginPath(); g.moveTo(p.x - c * w + sn * h, p.y - sn * w - c * h); g.lineTo(p.x + c * w + sn * h, p.y + sn * w - c * h); g.lineTo(p.x + c * w - sn * h, p.y + sn * w + c * h); g.lineTo(p.x - c * w - sn * h, p.y - sn * w + c * h); g.closePath(); g.fill(); }
    else if (p.k === SHAPE) {
      g.globalAlpha = min(1, (1 - u) * 2.4) * fade; const r = p.r * min(1, 0.4 + u * 3), kind = floor(((p.vr + 8) / 16) * 4) % 4;
      if (kind === 0) { g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill(); } else if (kind === 1) { starPath(g, p.x, p.y, r * 1.25, p.rot); g.fill(); } else if (kind === 2) heart(g, p.x, p.y, r);
      else { const c = cos(p.rot) * r, sn = sin(p.rot) * r; g.beginPath(); g.moveTo(p.x - c + sn, p.y - sn - c); g.lineTo(p.x + c + sn, p.y + sn - c); g.lineTo(p.x + c - sn, p.y + sn + c); g.lineTo(p.x - c - sn, p.y - sn + c); g.closePath(); g.fill(); }
      g.fillStyle = '#fff'; g.globalAlpha *= 0.55; g.beginPath(); g.arc(p.x - r * 0.3, p.y - r * 0.3, r * 0.22, 0, TAU); g.fill();
    }
    else { g.globalAlpha = min(1, (1 - u) * 3) * fade; starPath(g, p.x, p.y, p.r, p.rot); g.fill(); g.strokeStyle = 'rgba(150,90,0,.5)'; g.lineWidth = 1.2; g.stroke(); }
  }
  g.globalAlpha = 1;
};
/** a canvas of w x h units, drawn once and kept (`q` under 1 for soft things that need no sharpness) */
const sheetOf = (s: Stage, w: number, h: number, q = 1): [HTMLCanvasElement, G | null] => { const c = document.createElement('canvas'), f = s.k * s.dpr * q; c.width = max(1, ceil(w * f)); c.height = max(1, ceil(h * f)); const g = c.getContext('2d'); if (g) g.setTransform(f, 0, 0, f, 0, 0); return [c, g]; };
/** the stage a centre act owns: x from -W / 2 to W / 2, y from -H at the top to 0 at the foot, in units */
const centre = (s: Stage): [number, number] => { s.g.translate(s.w * 0.5, s.h * 0.86); s.g.scale(s.k, s.k); return [(s.w * 0.8) / s.k, (s.h * 0.71) / s.k]; };
const toCentre = (s: Stage, x: number, y: number): [number, number] => [(x - s.w * 0.5) / s.k, (y - s.h * 0.86) / s.k];

/* ================================================================== *
 * The cast
 * ================================================================== */
/* ---------------- the presents: a box and its lid ---------------- */
interface Gift { body: Part; lid: Part; cols: string[] }
const gift = (i: number, w: number, h: number, c: string, d: string, rb: string, rd: string, dots: boolean): Gift => {
  const x = -w / 2, lw = w + 16, lx = -lw / 2; let deco = '';
  if (dots) { for (let yy = 16, row = 0; yy < h - 6; yy += 22, row++) for (let xx = 14 + (row % 2 ? 11 : 0); xx < w - 8; xx += 22) deco += `<circle cx="${(x + xx).toFixed(1)}" cy="${-h + yy}" r="3.6" fill="#fff" opacity=".55"/>`; }
  else for (let xx = 12; xx < w - 4; xx += 18) deco += `<path d="M${(x + xx).toFixed(1)} ${-h + 3} v${h - 6}" stroke="#fff" stroke-width="5" opacity=".28"/>`;
  return {
    body: part(`gb${i}`, x - 4, -h - 4, w + 8, h + 8, `<rect x="${x}" y="${-h}" width="${w}" height="${h}" rx="7" fill="${c}" stroke="${d}" stroke-width="2"/>${deco}<rect x="${w / 2 - 16}" y="${-h + 1}" width="15" height="${h - 2}" rx="5" fill="#000" opacity=".1"/><rect x="-10" y="${-h}" width="20" height="${h}" fill="${rb}" stroke="${rd}" stroke-width="1.6"/>`),
    lid: part(`gl${i}`, lx - 4, -54, lw + 8, 60, `<path d="M0 -22 C-10 -44 -34 -50 -32 -30 C-31 -20 -14 -20 0 -22Z M0 -22 C10 -44 34 -50 32 -30 C31 -20 14 -20 0 -22Z" fill="${rb}" stroke="${rd}" stroke-width="1.8" stroke-linejoin="round"/><rect x="${lx}" y="-24" width="${lw}" height="26" rx="7" fill="${c}" stroke="${d}" stroke-width="2"/><rect x="${lx + 3}" y="-6" width="${lw - 6}" height="6" rx="3" fill="#000" opacity=".12"/><rect x="-10" y="-24" width="20" height="26" fill="${rb}" stroke="${rd}" stroke-width="1.6"/><circle cx="0" cy="-24" r="7" fill="${rb}" stroke="${rd}" stroke-width="1.8"/>`),
    cols: [c, rb, '#ffffff', d]
  };
};
/** where each present stands (the foot of its box, in units at 1536 x 767), and how big: the train's, the robot's, the kite's, the trumpet's, the top's, the teddy's, and the smallest */
const BOXES: readonly (readonly [number, number, number, number])[] = [[330, -200, 190, 78], [60, -160, 104, 150], [530, -185, 170, 56], [215, -84, 104, 80], [430, -165, 92, 92], [610, -110, 128, 140], [310, -44, 58, 48]];
const GIFTS: Gift[] = [
  gift(0, 190, 78, '#ef3340', '#a81526', '#ffd23f', '#c98a00', true), gift(1, 104, 150, '#19b5a5', '#0d7d72', '#fffaf0', '#b9c6cf', false), gift(2, 170, 56, '#8e5bef', '#5b33b0', '#ff8ad0', '#c24f97', true),
  gift(3, 104, 80, '#ffc83d', '#c98a00', '#ef3340', '#a81526', false), gift(4, 92, 92, '#2f8dff', '#1c56bd', '#ffd23f', '#c98a00', true), gift(5, 128, 140, '#27a35b', '#0d5c30', '#ef3340', '#a81526', false),
  gift(6, 58, 48, '#ff7ac0', '#c23f88', '#ffd23f', '#c98a00', true)];
/** how long after its lid goes each box stays before it bursts into paper */
const POPD = [1950, 1500, 1300, 1500, 1500, 2400, 1750];

/* ---------------- the tree in its pot, 440 tall, and what hangs on it ---------------- */
const tier = (apex: number, hem: number, hw: number, n: number, c: string): string => {
  let d = `M0 ${apex} L${hw} ${hem}`; const sw = (hw * 2) / n;
  for (let i = 0; i < n; i++) d += ` Q${(hw - sw * (i + 0.5)).toFixed(1)} ${hem + 17} ${(hw - sw * (i + 1)).toFixed(1)} ${hem}`;
  return `<path d="${d}Z" fill="${c}" stroke="#0b5a2f" stroke-width="2" stroke-linejoin="round"/>`;
};
/** the strings of lights: each a curve from one side to the other */
const SWAGS: readonly (readonly [number, number, number, number, number, number, number])[] = [[-150, -136, 0, -66, 150, -142, 6], [-114, -224, 0, -166, 114, -230, 4], [-76, -308, 0, -262, 76, -312, 3], [-40, -374, 0, -350, 40, -376, 2]];
const LIGHTS: [number, number][] = SWAGS.flatMap(([x0, y0, x1, y1, x2, y2, n]) => Array.from({ length: n }, (_, j): [number, number] => { const u = (j + 0.5) / n, q = 1 - u; return [q * q * x0 + 2 * q * u * x1 + u * u * x2, q * q * y0 + 2 * q * u * y1 + u * u * y2]; }));
const LIGHT_C = ['#ff5d5d', '#ffd23f', '#5cc8ff', '#ff8ad0', '#7dff9b'];
const BAUBLES: readonly (readonly [number, number, number, string])[] = [[-122, -100, 11, '#ff5d5d'], [-44, -112, 12, '#5cc8ff'], [52, -104, 11, '#ffd23f'], [126, -100, 10, '#ff8ad0'], [-92, -190, 10, '#ffd23f'], [-6, -200, 11, '#ff5d5d'], [82, -194, 10, '#b58cff'], [-52, -278, 9, '#5cc8ff'], [34, -284, 10, '#ff9f1a'], [-6, -352, 9, '#ff5d5d']];
const TREE = part('tree', -200, -446, 400, 450, [
  `<rect x="-13" y="-96" width="26" height="48" fill="#8a5a36" stroke="#5f3b1f" stroke-width="1.8"/><path d="M-44 -50 L44 -50 L35 0 L-35 0Z" fill="#d9483b" stroke="#8f2219" stroke-width="2" stroke-linejoin="round"/><path d="M20 -48 L15 -2 L35 0 L44 -50Z" fill="#8f2219" opacity=".25"/><rect x="-51" y="-62" width="102" height="17" rx="6" fill="#ef6a50" stroke="#8f2219" stroke-width="2"/><path d="M0 -36 l4 8 9 1 -6.500 6.300 1.500 9 -8 -4.300 -8 4.300 1.500 -9 -6.500 -6.300 9 -1z" fill="#ffd23f"/>`,
  tier(-262, -78, 184, 7, '#167a43'), tier(-336, -170, 146, 6, '#1f9150'), tier(-396, -258, 106, 5, '#2aa860'), tier(-440, -338, 66, 3, '#3bbd72'),
  ...SWAGS.map(([x0, y0, x1, y1, x2, y2]) => `<path d="M${x0} ${y0} Q${x1} ${y1} ${x2} ${y2}" stroke="#ffe9a8" stroke-width="3.400" fill="none" stroke-linecap="round" opacity=".9"/>`),
  ...BAUBLES.map(([x, y, r, c]) => `<path d="M${x} ${y - r - 6} v6" stroke="#ffe9a8" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="rgba(0,0,0,.28)" stroke-width="1.400"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.3}" fill="#fff" opacity=".8"/>`)
].join(''));
const sock = (i: number, c: string, d: string, a: string): Part => part(`sock${i}`, -24, -8, 66, 100, `<path d="M0 -6 v8" stroke="#8a5a36" stroke-width="3" stroke-linecap="round"/><path d="M-14 10 L-14 56 C-14 74 0 84 14 84 L24 84 C37 84 39 66 27 61 L14 55 L14 10Z" fill="${c}" stroke="${d}" stroke-width="1.800" stroke-linejoin="round"/><path d="M-13 31 h26 M-13 43 h26" stroke="${a}" stroke-width="5"/><path d="M20 83 L24 83 C36 83 38 67 27 62 C22 67 20 76 20 83Z" fill="${a}"/><rect x="-18" y="0" width="36" height="17" rx="7" fill="#fffaf0" stroke="#c9bfa8" stroke-width="1.600"/>`);
const SOCKS: Part[] = [sock(0, '#ef3340', '#a81526', '#fffaf0'), sock(1, '#27a35b', '#0d5c30', '#ffd23f'), sock(2, '#2f8dff', '#1c56bd', '#fffaf0'), sock(3, '#ffc21a', '#c98a00', '#ef3340'), sock(4, '#b04dff', '#7426b8', '#ffd23f')];
const SOCK_X = [-668, -606, -544, -482, -420];

/* ---------------- the brick train: an engine and two wagons, facing right ---------------- */
const stud = (x: number, y: number, c: string, d: string): string => `<rect x="${x}" y="${y}" width="13" height="8" rx="2" fill="${c}" stroke="${d}" stroke-width="1.400"/>`;
const ENGINE = part('engine', -64, -110, 134, 114, `<path d="M50 -26 L67 -6 L50 -6Z" fill="#7d8ea3" stroke="#4a5a70" stroke-width="1.600" stroke-linejoin="round"/><rect x="-56" y="-34" width="110" height="14" rx="4" fill="#9c1f2b" stroke="#6b0f1a" stroke-width="1.600"/>${stud(-10, -75, '#ef3340', '#a81526')}${stud(8, -75, '#ef3340', '#a81526')}<rect x="-18" y="-68" width="70" height="36" rx="6" fill="#ef3340" stroke="#a81526" stroke-width="2"/><rect x="-12" y="-63" width="58" height="7" rx="3.500" fill="#fff" opacity=".28"/><rect x="24" y="-94" width="18" height="28" fill="#ffc21a" stroke="#c98a00" stroke-width="1.800"/><rect x="19" y="-103" width="28" height="11" rx="4" fill="#ffd95e" stroke="#c98a00" stroke-width="1.800"/><rect x="-54" y="-92" width="40" height="60" rx="5" fill="#2f8dff" stroke="#1c56bd" stroke-width="2"/><rect x="-46" y="-82" width="24" height="24" rx="4" fill="#d8f0ff" stroke="#1c56bd" stroke-width="1.600"/>${stud(-50, -107, '#ffc21a', '#c98a00')}${stud(-30, -107, '#ffc21a', '#c98a00')}<rect x="-60" y="-101" width="52" height="11" rx="4" fill="#ffc21a" stroke="#c98a00" stroke-width="1.800"/><circle cx="52" cy="-50" r="6.500" fill="#fff3b0" stroke="#c98a00" stroke-width="1.600"/>`);
const wagon = (i: number, c: string, d: string, cargo: string): Part => part(`wagon${i}`, -48, -92, 112, 96, `<path d="M42 -22 h18" stroke="#4a5a70" stroke-width="4" stroke-linecap="round"/>${cargo}<rect x="-44" y="-30" width="88" height="12" rx="4" fill="#4a5a70" stroke="#2b3444" stroke-width="1.600"/><rect x="-40" y="-58" width="80" height="30" rx="5" fill="${c}" stroke="${d}" stroke-width="2"/><rect x="-34" y="-53" width="68" height="6" rx="3" fill="#fff" opacity=".3"/>`);
const WAGONS: Part[] = [
  wagon(1, '#1fae6a', '#11733f', `<rect x="-32" y="-82" width="26" height="26" rx="3" fill="#ffd23f" stroke="#c98a00" stroke-width="1.600"/><path d="M-4 -56 L9 -86 L22 -56Z" fill="#2f8dff" stroke="#1c56bd" stroke-width="1.600" stroke-linejoin="round"/><circle cx="26" cy="-66" r="11" fill="#ff5d73" stroke="#b3243a" stroke-width="1.600"/>`),
  wagon(2, '#b04dff', '#7426b8', `<circle cx="-20" cy="-66" r="12" fill="#5cc8ff" stroke="#2590d0" stroke-width="1.600"/><circle cx="4" cy="-72" r="13" fill="#ffd23f" stroke="#c98a00" stroke-width="1.600"/><circle cx="24" cy="-64" r="11" fill="#ff8ad0" stroke="#c24f97" stroke-width="1.600"/>`)];
const END_WH = `<rect x="-35" y="-26" width="9" height="26" rx="3" fill="#2b3444"/><rect x="26" y="-26" width="9" height="26" rx="3" fill="#2b3444"/>`;
/** the engine coming straight at us, and going straight away */
const ENGINE_F = part('enginef', -40, -110, 80, 114, `${END_WH}<rect x="-27" y="-94" width="54" height="62" rx="5" fill="#2f8dff" stroke="#1c56bd" stroke-width="2"/><rect x="-32" y="-103" width="64" height="11" rx="4" fill="#ffc21a" stroke="#c98a00" stroke-width="1.800"/><rect x="-8" y="-98" width="16" height="24" fill="#ffc21a" stroke="#c98a00" stroke-width="1.800"/><rect x="-12" y="-107" width="24" height="10" rx="4" fill="#ffd95e" stroke="#c98a00" stroke-width="1.800"/><circle cx="0" cy="-52" r="25" fill="#ef3340" stroke="#a81526" stroke-width="2"/><path d="M-17 -65 C-10 -73 10 -73 17 -65" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".3"/><rect x="-33" y="-34" width="66" height="13" rx="4" fill="#9c1f2b" stroke="#6b0f1a" stroke-width="1.600"/><path d="M-24 -21 L24 -21 L15 -4 L-15 -4Z" fill="#7d8ea3" stroke="#4a5a70" stroke-width="1.600" stroke-linejoin="round"/><circle cx="-24" cy="-27.500" r="4.500" fill="#fff3b0" stroke="#c98a00" stroke-width="1.400"/><circle cx="24" cy="-27.500" r="4.500" fill="#fff3b0" stroke="#c98a00" stroke-width="1.400"/>`);
const ENGINE_B = part('engineb', -40, -110, 80, 114, `${END_WH}<rect x="-27" y="-94" width="54" height="62" rx="5" fill="#2f8dff" stroke="#1c56bd" stroke-width="2"/><rect x="-16" y="-84" width="32" height="24" rx="4" fill="#d8f0ff" stroke="#1c56bd" stroke-width="1.600"/><rect x="-32" y="-103" width="64" height="11" rx="4" fill="#ffc21a" stroke="#c98a00" stroke-width="1.800"/><rect x="-33" y="-34" width="66" height="13" rx="4" fill="#9c1f2b" stroke="#6b0f1a" stroke-width="1.600"/><circle cx="0" cy="-27.500" r="4" fill="#4a5a70"/>`);
const wagonE = (i: number, c: string, d: string, cargo: string): Part => part(`wagone${i}`, -40, -92, 80, 96, `${END_WH}${cargo}<rect x="-30" y="-30" width="60" height="12" rx="4" fill="#4a5a70" stroke="#2b3444" stroke-width="1.600"/><rect x="-27" y="-58" width="54" height="30" rx="5" fill="${c}" stroke="${d}" stroke-width="2"/><rect x="-22" y="-53" width="44" height="6" rx="3" fill="#fff" opacity=".3"/>`);
const WAGON_E: Part[] = [wagonE(1, '#1fae6a', '#11733f', `<rect x="-22" y="-82" width="24" height="26" rx="3" fill="#ffd23f" stroke="#c98a00" stroke-width="1.600"/><circle cx="12" cy="-66" r="11" fill="#ff5d73" stroke="#b3243a" stroke-width="1.600"/>`), wagonE(2, '#b04dff', '#7426b8', `<circle cx="-10" cy="-68" r="12" fill="#5cc8ff" stroke="#2590d0" stroke-width="1.600"/><circle cx="11" cy="-70" r="13" fill="#ffd23f" stroke="#c98a00" stroke-width="1.600"/>`)];
const WHEEL = part('wheel', -15, -15, 30, 30, `<circle r="13" fill="#2b3444" stroke="#11151c" stroke-width="1.600"/><circle r="8.500" fill="#ffd23f"/><path d="M-8 0 H8 M0 -8 V8" stroke="#c98a00" stroke-width="2.400"/><circle r="2.600" fill="#2b3444"/>`);

/* ---------------- a wind-up robot, about 165 tall to its head, seen from the front ---------------- */
const RB_LEG = part('rbleg', -15, -2, 32, 44, `<rect x="-9" y="0" width="18" height="30" rx="4" fill="#aab8cc" stroke="#5a6b88" stroke-width="1.800"/><path d="M-9 10 h18 M-9 20 h18" stroke="#5a6b88" stroke-width="1.400"/><rect x="-13" y="26" width="28" height="14" rx="6" fill="#ef3340" stroke="#a81526" stroke-width="1.800"/>`);
const RB_BODY = part('rbbody', -38, -76, 76, 80, `<rect x="-34" y="-72" width="68" height="72" rx="12" fill="#35c3bd" stroke="#16807f" stroke-width="2"/><rect x="-31" y="-68" width="12" height="64" rx="6" fill="#fff" opacity=".22"/><rect x="-22" y="-60" width="44" height="32" rx="7" fill="#eafcff" stroke="#16807f" stroke-width="1.800"/><circle cx="-14" cy="-14" r="6" fill="#ffd23f" stroke="#c98a00" stroke-width="1.600"/><circle cx="4" cy="-14" r="6" fill="#ff7ac0" stroke="#c23f88" stroke-width="1.600"/><path d="M17 -18 h9 M17 -10 h9" stroke="#16807f" stroke-width="2.400" stroke-linecap="round"/>`);
const RB_HEAD = part('rbhead', -42, -62, 84, 68, `<rect x="-9" y="-10" width="18" height="14" fill="#aab8cc" stroke="#5a6b88" stroke-width="1.600"/><circle cx="-33" cy="-32" r="7" fill="#aab8cc" stroke="#5a6b88" stroke-width="1.600"/><circle cx="33" cy="-32" r="7" fill="#aab8cc" stroke="#5a6b88" stroke-width="1.600"/><rect x="-30" y="-58" width="60" height="50" rx="12" fill="#ffd23f" stroke="#c98a00" stroke-width="2"/><rect x="-26" y="-55" width="52" height="9" rx="4.500" fill="#fff" opacity=".35"/><rect x="-14" y="-21" width="28" height="8" rx="3" fill="#fffaf0" stroke="#c98a00" stroke-width="1.400"/><path d="M-7 -21 v8 M0 -21 v8 M7 -21 v8" stroke="#c98a00" stroke-width="1.400"/>`);
const RB_ARM = part('rbarm', -12, -6, 24, 56, `<rect x="-7" y="-4" width="14" height="38" rx="7" fill="#aab8cc" stroke="#5a6b88" stroke-width="1.800"/><path d="M-9 38 C-9 28 9 28 9 38 L9 47 L4 47 L4 40 L-4 40 L-4 47 L-9 47Z" fill="#ef3340" stroke="#a81526" stroke-width="1.600" stroke-linejoin="round"/>`);
const RB_KEY = part('rbkey', -38, -22, 42, 44, `<path d="M0 0 H-20" stroke="#c98a00" stroke-width="5" stroke-linecap="round"/><path d="M-20 -1 L-33 -17 Q-22 -23 -11 -17Z M-20 1 L-33 17 Q-22 23 -11 17Z" fill="#ffc21a" stroke="#c98a00" stroke-width="1.800" stroke-linejoin="round"/>`);
interface RbO { ph: number; step: number; armL: number; armR: number; head: number; lx: number; lit: number; key: number; ant: number; wide?: boolean; lean?: number; lid?: number; neck?: number }
/** `armL`, `armR`: how far each arm is raised (0 hangs, about 2.7 is straight up) */
const robot = (s: Stage, o: RbO): void => {
  const g = s.g, a = sin(o.ph), w = o.step;
  put(s, RB_KEY, -33, -78, 0, 1, cos(o.key));
  for (const d of [-1, 1]) { const l = max(0, d * a) * w; put(s, RB_LEG, d * 16, -40 - l * 13, d * l * 0.14); }
  at(g, 0, -38 - abs(a) * 3 * w, a * 0.055 * w + (o.lean ?? 0), () => {
    put(s, RB_ARM, -40, -62, o.armL + a * 0.5 * w); put(s, RB_ARM, 40, -62, -o.armR + a * 0.5 * w, -1, 1); put(s, RB_BODY);
    g.fillStyle = o.lit > 0.5 ? '#ff3d67' : '#c4496a'; heart(g, 0, -44, 8 + o.lit * 2.5);
    const nk = o.neck ?? 0; if (nk > 1) { g.strokeStyle = '#7d8ea3'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -70); g.lineTo(0, -74 - nk); g.stroke(); }
    at(g, 0, -70 - nk, o.head - a * 0.04 * w, () => {
      g.strokeStyle = '#7d8ea3'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -56); g.quadraticCurveTo(o.ant * 10, -68, o.ant * 18, -78); g.stroke(); g.fillStyle = '#ff4d5e'; g.beginPath(); g.arc(o.ant * 18, -82, 6.5, 0, TAU); g.fill();
      put(s, RB_HEAD);
      for (const d of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(d * 13, -36, 9.5, 0, TAU); g.fill(); g.strokeStyle = '#c98a00'; g.lineWidth = 1.4; g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(d * 13 + o.lx * 3.6, -36, o.wide ? 3.2 : 4.8, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(d * 13 + o.lx * 3.6 + 1.4, -37.6, 1.3, 0, TAU); g.fill(); if (o.lid) { g.fillStyle = '#f0bd1a'; g.fillRect(d * 13 - 10.5, -46.5, 21, 20 * min(1, o.lid)); } }
    });
  });
};

/* ---------------- a teddy in striped pyjamas and a nightcap, about 155 tall, seen from the front ---------------- */
const TD_LEG = part('tdleg', -14, -4, 34, 44, `<rect x="-11" y="-2" width="22" height="26" rx="6" fill="#7cc4ff" stroke="#2d6fb0" stroke-width="1.800"/><path d="M-4 -1 v24 M4 -1 v24" stroke="#fff" stroke-width="3" opacity=".7"/><ellipse cx="3" cy="28" rx="15" ry="9" fill="#c98a4b" stroke="#8a5a2b" stroke-width="1.800"/><ellipse cx="5" cy="29" rx="7" ry="4" fill="#f2d6ad"/>`);
const TD_BODY = part('tdbody', -36, -70, 72, 80, `<path d="M-28 0 C-34 -24 -28 -52 -14 -62 C-4 -68 4 -68 14 -62 C28 -52 34 -24 28 0 C16 8 -16 8 -28 0Z" fill="#7cc4ff" stroke="#2d6fb0" stroke-width="2"/><path d="M-17 -56 V2 M-6 -64 V5 M6 -64 V5 M17 -56 V2" stroke="#fff" stroke-width="4" opacity=".7"/><circle cx="0" cy="-44" r="3.400" fill="#ffd23f" stroke="#c98a00" stroke-width="1"/><circle cx="0" cy="-28" r="3.400" fill="#ffd23f" stroke="#c98a00" stroke-width="1"/><circle cx="0" cy="-12" r="3.400" fill="#ffd23f" stroke="#c98a00" stroke-width="1"/>`);
const TD_ARM = part('tdarm', -13, -8, 26, 52, `<rect x="-9" y="-5" width="18" height="30" rx="8" fill="#7cc4ff" stroke="#2d6fb0" stroke-width="1.800"/><path d="M-3 -3 v26 M4 -3 v26" stroke="#fff" stroke-width="3" opacity=".7"/><circle cx="0" cy="31" r="10" fill="#c98a4b" stroke="#8a5a2b" stroke-width="1.800"/>`);
const TD_HEAD = part('tdhead', -40, -66, 80, 70, `<circle cx="-25" cy="-50" r="12" fill="#b9783f" stroke="#8a5a2b" stroke-width="1.800"/><circle cx="-25" cy="-50" r="6" fill="#f2c9a0"/><circle cx="25" cy="-50" r="12" fill="#b9783f" stroke="#8a5a2b" stroke-width="1.800"/><circle cx="25" cy="-50" r="6" fill="#f2c9a0"/><ellipse cx="0" cy="-28" rx="33" ry="29" fill="#c98a4b" stroke="#8a5a2b" stroke-width="2"/><ellipse cx="0" cy="-17" rx="15" ry="11.500" fill="#f2d6ad"/><ellipse cx="0" cy="-23" rx="5.500" ry="4" fill="#3a2314"/><circle cx="-21" cy="-18" r="5.500" fill="#ff8f7a" opacity=".5"/><circle cx="21" cy="-18" r="5.500" fill="#ff8f7a" opacity=".5"/>`);
const TD_CAP = part('tdcap', -34, -42, 90, 66, `<path d="M-26 2 C-24 -22 -6 -38 14 -34 C34 -30 44 -12 46 6 L38 8 C34 -4 26 -12 16 -12 C22 -6 26 0 26 4Z" fill="#ef3340" stroke="#a81526" stroke-width="1.800" stroke-linejoin="round"/><rect x="-30" y="-4" width="60" height="12" rx="6" fill="#fffaf0" stroke="#c9bfa8" stroke-width="1.600"/><circle cx="43" cy="12" r="8.500" fill="#fffaf0" stroke="#c9bfa8" stroke-width="1.600"/>`);
interface TdO { ph: number; step: number; armL: number; armR: number; head: number; open: number; happy?: boolean; yawn: number; lx: number; cap: number; capUp?: number }
const teddy = (s: Stage, o: TdO): void => {
  const g = s.g, a = sin(o.ph), w = o.step;
  for (const d of [-1, 1]) { const l = max(0, d * a) * w; put(s, TD_LEG, d * 15, -34 - l * 10, -d * l * 0.25, d, 1); }
  at(g, 0, -30 - abs(a) * 3 * w, a * 0.07 * w, () => {
    put(s, TD_ARM, -27, -52, o.armL); put(s, TD_ARM, 27, -52, -o.armR, -1, 1); put(s, TD_BODY);
    at(g, 0, -60, o.head, () => {
      put(s, TD_HEAD); eye(g, -12, -34, 4.8, o.open, 0.3 + o.lx * 0.3, o.happy); eye(g, 12, -34, 4.8, o.open, 0.3 + o.lx * 0.3, o.happy);
      if (o.yawn > 0.15) { g.fillStyle = '#7a1f2b'; g.beginPath(); g.ellipse(0, -9, 4 + o.yawn * 2, 2 + o.yawn * 6, 0, 0, TAU); g.fill(); } else smile(g, 0, -13, 12, o.happy ? 0.5 : 0);
      put(s, TD_CAP, 0, -52 - (o.capUp ?? 0), o.cap + (o.capUp ?? 0) * 0.07);
    });
  });
};

/* ---------------- a kangaroo on two feet, about 190 tall, facing right, with antlers and a red nose ---------------- */
const RE = '#7d4a26';
const J_TAIL = part('jtail', -100, -18, 116, 66, `<path d="M2 -12 C-18 -4 -36 14 -72 17 C-94 20 -94 34 -74 36 C-42 40 -4 34 10 12Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/>`);
const J_TH = part('jth', -24, -22, 48, 68, `<path d="M-17 -8 C-20 14 -8 34 3 39 C14 42 21 31 19 14 C18 -5 8 -17 -4 -17 C-10 -17 -16 -14 -17 -8Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/><path d="M-12 -6 C-14 10 -7 24 2 31" stroke="#c98d59" stroke-width="4" fill="none" stroke-linecap="round"/>`);
const J_SH = part('jsh', -16, -12, 62, 50, `<path d="M-8 -4 L-9 21 C-9 28 -5 31 2 31 L34 31 C42 31 42 22 33 21 L9 17 L8 -4 C6 -9 -6 -9 -8 -4Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M26 22 L28 30 M33 22 L35 30" stroke="${RE}" stroke-width="2"/>`);
const J_BODY = part('jbody', -44, -100, 88, 126, `<path d="M-30 4 C-37 -30 -20 -70 -4 -86 C6 -94 20 -90 22 -74 C26 -46 36 -20 29 4 C18 21 -20 21 -30 4Z" fill="#c07d49" stroke="${RE}" stroke-width="1.600"/><path d="M4 -20 C20 -20 29 -10 27 3 C20 16 4 16 0 6 C-2 -4 -2 -18 4 -20Z" fill="#efd3ad"/><path d="M-6 -66 C4 -58 16 -58 24 -64" stroke="#ef3340" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="10" cy="-55" r="6" fill="#ffd23f" stroke="#c98a00" stroke-width="1.400"/>`);
const J_HEAD = part('jhead', -26, -46, 92, 66, `<path d="M-15 2 C-20 -22 -6 -37 13 -35 C25 -33 34 -23 48 -19 C58 -16 57 -4 46 -2 L18 4 C8 13 -9 14 -15 2Z" fill="#c07d49" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M26 -12 C36 -18 48 -19 48 -19 C58 -16 57 -4 46 -2 L18 4 C16 -2 20 -9 26 -12Z" fill="#efd3ad"/><circle cx="52" cy="-14" r="7.500" fill="#ff3b3b" stroke="#b3151f" stroke-width="1.400"/><circle cx="50" cy="-16.500" r="2.200" fill="#fff"/><path d="M30 -2 C36 1 42 -1 47 -5" stroke="#8f5630" stroke-width="2.400" fill="none" stroke-linecap="round"/><circle cx="20" cy="-6" r="5" fill="#f08a6a" opacity=".5"/>`);
const J_EAR = part('jear', -15, -48, 30, 54, `<path d="M-6 2 C-13 -18 -7 -36 1 -43 C10 -34 12 -14 7 2Z" fill="#a8683a" stroke="${RE}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-3 -2 C-7 -18 -3 -30 1 -35 C6 -28 7 -14 4 -2Z" fill="#f3c3b0"/>`);
const J_ARM = part('jarm', -11, -11, 22, 44, `<path d="M-7.500 -3 C-8 10 -7 22 -5.500 27 C-1 31 5 30 6.500 26 L8 -2 C6 -9 -6 -9 -7.500 -3Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/>`);
const J_FORE = part('jfore', -10, -10, 20, 44, `<path d="M-6 -3 L-5.500 17 H5.500 L6 -3 C5 -8 -5 -8 -6 -3Z" fill="#b57341" stroke="${RE}" stroke-width="1.600"/><circle cx="0" cy="23" r="7.500" fill="#a8683a" stroke="${RE}" stroke-width="1.600"/>`);
const ANT_D = 'M0 0 C-2 -14 -6 -26 -12 -38 M-3 -13 L-18 -17 M-7 -25 L6 -36 M-11 -35 L-22 -42';
const J_ANT = part('jant', -28, -48, 40, 52, `<path d="${ANT_D}" stroke="#7a4a1f" stroke-width="7.500" stroke-linecap="round" fill="none"/><path d="${ANT_D}" stroke="#f1d29a" stroke-width="4" stroke-linecap="round" fill="none"/>`);
interface RooO { lg?: [number, number, number, number]; drop?: number; armN: [number, number]; armF: [number, number]; head?: number; body?: number; ear?: number; tail?: number; open?: number; happy?: boolean; mouth?: number; nose?: number }
const jArm = (s: Stage, x: number, y: number, a: number, b: number): void => at(s.g, x, y, a, () => { put(s, J_ARM); at(s.g, 0, 25, b, () => put(s, J_FORE)); });
const joey = (s: Stage, t: number, o: RooO): void => {
  const g = s.g, dy = o.drop ?? 0, c = o.lg ?? [0, 0, 0, 0];
  const leg = (x: number, th: number, sh: number): void => at(g, x, -62 + dy, th, () => { at(g, 8, 32, sh, () => put(s, J_SH)); put(s, J_TH); });
  put(s, J_TAIL, -20, -58 + dy, (o.tail ?? 0) + 0.02); leg(6, c[2], c[3]);
  at(g, 0, -58 + dy, o.body ?? 0, () => {
    jArm(s, 14, -72, o.armF[0], o.armF[1]); put(s, J_BODY);
    at(g, 7, -84, o.head ?? 0, () => {
      const f = o.ear ?? 0; put(s, J_ANT, 1, -31, -0.3 + f * 0.3, 1.15); put(s, J_ANT, 12, -33, 0.42 + f * 0.3, -1.15, 1.15); put(s, J_EAR, -1, -28, -0.5 + f); put(s, J_EAR, 13, -31, 0.2 + f * 0.8, 0.95); put(s, J_HEAD);
      eye(g, 18, -20, 5.4, o.open ?? blink(t, 2), 0.3, o.happy); if (o.mouth) smile(g, 37, -3, 13, o.mouth); if (o.nose) { g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(52, -14, 7.5 * (1 + o.nose * 1.5), 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(50, -17, 2.2 + o.nose * 2, 0, TAU); g.fill(); }
    });
  });
  leg(-8, c[0], c[1]);
  at(g, 0, -58 + dy, o.body ?? 0, () => jArm(s, -4, -70, o.armN[0], o.armN[1]));
};
/** a kangaroo's legs for a hop (`air` 0 to 1 through it) or a crouch of `c` radians, and how far the hips drop */
const rooLegs = (air: number, c = 0): { lg: [number, number, number, number]; drop: number; tail: number; ear: number } => {
  if (air > 0) { const th = 0.5 * cos(air * PI) - 0.2, sh = sin(air * PI) * 0.9 + 0.1; return { lg: [th, sh, th + 0.12, sh], drop: 0, tail: -0.28 * sin(air * PI), ear: 0.4 * sin(air * PI) }; }
  return { lg: [-c, c, -c, c], drop: 32 * (1 - cos(c)) + 8 * sin(c), tail: c * 0.2, ear: -c * 0.2 };
};

/* ---------------- the trumpet, the top and the kite ---------------- */
const TRUMPET = part('trumpet', -72, -64, 138, 74, `<path d="M-30 -22 C-38 5 16 5 12 -22" stroke="#e0a800" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="-50" y="-35" width="72" height="13" rx="6" fill="#ffc21a" stroke="#b97f00" stroke-width="1.800"/><path d="M18 -38 C32 -38 42 -48 54 -58 L54 2 C42 -8 32 -18 18 -19Z" fill="#ffc21a" stroke="#b97f00" stroke-width="1.800" stroke-linejoin="round"/><ellipse cx="54" cy="-28" rx="7" ry="30" fill="#ffe27a" stroke="#b97f00" stroke-width="1.800"/><rect x="-25" y="-44" width="11" height="38" rx="4" fill="#ffd95e" stroke="#b97f00" stroke-width="1.600"/><rect x="-11" y="-44" width="11" height="38" rx="4" fill="#ffd95e" stroke="#b97f00" stroke-width="1.600"/><rect x="3" y="-44" width="11" height="38" rx="4" fill="#ffd95e" stroke="#b97f00" stroke-width="1.600"/><rect x="-60" y="-32" width="12" height="7" fill="#c9d3df" stroke="#7d8ea3" stroke-width="1.400"/><rect x="-67" y="-37" width="8" height="17" rx="3" fill="#dfe6ee" stroke="#7d8ea3" stroke-width="1.400"/><path d="M-44 -31 H-30" stroke="#fff3c4" stroke-width="3" stroke-linecap="round" opacity=".9"/>`);
const TOP = part('top', -44, -96, 88, 100, `<rect x="-4.500" y="-84" width="9" height="24" rx="3" fill="#ef3340" stroke="#a81526" stroke-width="1.600"/><circle cx="0" cy="-87" r="7" fill="#ffd23f" stroke="#c98a00" stroke-width="1.600"/><path d="M-40 -52 C-40 -66 40 -66 40 -52 C40 -30 12 -10 0 0 C-12 -10 -40 -30 -40 -52Z" fill="#2f8dff" stroke="#1c56bd" stroke-width="2" stroke-linejoin="round"/><path d="M-40 -52 C-20 -44 20 -44 40 -52 C40 -46 38 -42 36 -38 C20 -29 -20 -29 -36 -38 C-38 -42 -40 -46 -40 -52Z" fill="#ffd23f" stroke="#c98a00" stroke-width="1.400"/><ellipse cx="0" cy="-57" rx="36" ry="6.500" fill="#ff5d73" stroke="#b3243a" stroke-width="1.400"/><path d="M-24 -24 C-12 -14 12 -14 24 -24" stroke="#8fd0ff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>`);
const KITE = part('kite', -44, -62, 88, 124, `<path d="M0 -58 L40 -10 L0 58 L-40 -10Z" fill="#ff5d9e"/><path d="M0 -58 L40 -10 L0 -10Z" fill="#ffd23f"/><path d="M0 -10 L-40 -10 L0 58Z" fill="#2ec4b6"/><path d="M0 -10 L40 -10 L0 58Z" fill="#ff9f1a"/><path d="M0 -58 V58 M-40 -10 H40" stroke="#fff" stroke-width="2.400" opacity=".8"/><path d="M0 -58 L40 -10 L0 58 L-40 -10Z" fill="none" stroke="#7a2a50" stroke-width="2" stroke-linejoin="round"/><circle cx="-11" cy="-27" r="3.600" fill="#20130b"/><circle cx="11" cy="-27" r="3.600" fill="#20130b"/><path d="M-8 -18 q8 7 16 0" stroke="#20130b" stroke-width="2.400" fill="none" stroke-linecap="round"/>`);
const ALL: readonly Part[] = [...GIFTS.flatMap((q) => [q.body, q.lid]), TREE, ...SOCKS, ENGINE, ...WAGONS, WHEEL, ENGINE_F, ENGINE_B, ...WAGON_E, RB_LEG, RB_BODY, RB_HEAD, RB_ARM, RB_KEY, TD_LEG, TD_BODY, TD_ARM, TD_HEAD, TD_CAP, J_TAIL, J_TH, J_SH, J_BODY, J_HEAD, J_EAR, J_ARM, J_FORE, J_ANT, TRUMPET, TOP, KITE];

/* ================================================================== *
 * The room, painted once: the open book and its page, the window's two skies and what stands in front of them, the light on the floor
 * ================================================================== */
interface Room { card: HTMLCanvasElement; dawn: HTMLCanvasElement; day: HTMLCanvasElement; win: HTMLCanvasElement; beam: HTMLCanvasElement; glow: HTMLCanvasElement; shade: HTMLCanvasElement; arc: Float32Array }
/** the cover shows this far round the page; the window's pane */
const CM = 13, PW = 250, PH = 300, TZ = 1.12;
const geo = (W: number, H: number) => ({ CW: W * 0.96, CH: H * 0.948, CX: -W * 0.48, CY: -H * 0.97, FL: -H * 0.33, TX: -W * 0.1, TY: -H * 0.2, WX: W * 0.27 - PW / 2, WY: -H * 0.875, ux: W / 1536, uy: H / 767 });
/** round the loop by the length of its path on the screen: 257 angles for equal steps of length, and the whole length last */
const arcTable = (RX: number, RY: number): Float32Array => {
  const N = 720, cum = new Float32Array(N + 1), out = new Float32Array(258); let px = RX, py = 0;
  for (let i = 1; i <= N; i++) { const a = (i / N) * TAU, x = RX * cos(a), y = RY * sin(a); cum[i] = cum[i - 1] + hypot(x - px, y - py); px = x; py = y; }
  for (let k = 0, j = 0; k <= 256; k++) { const want = (k / 256) * cum[N]; while (j < N - 1 && cum[j + 1] < want) j++; const d = cum[j + 1] - cum[j]; out[k] = ((j + (d > 0 ? cl((want - cum[j]) / d) : 0)) / N) * TAU; }
  out[257] = max(1, cum[N]); return out;
};
const paintRoom = (s: Stage, W: number, H: number, r: Dice): Room => {
  const { CW, CH, CX, CY, FL, ux } = geo(W, H), BOT = CY + CH;
  const [card, a] = sheetOf(s, CW + CM * 2, CH + CM * 2), [dawn, b] = sheetOf(s, PW, PH, 0.5), [day, c] = sheetOf(s, PW, PH, 0.5), [win, d] = sheetOf(s, PW + 120, PH + 100), [beam, e] = sheetOf(s, PW + 340, BOT - FL, 0.5), [glow, f] = sheetOf(s, 200, 200, 0.5), [shade, sh] = sheetOf(s, 128, 40, 0.5);
  if (a) {
    a.translate(CM - CX, CM - CY);
    // the book's cover, the edges of its pages, and the page
    a.fillStyle = '#8f1d33'; rrect(a, CX - CM, CY - CM, CW + CM * 2, CH + CM * 2, 30); a.fill(); a.strokeStyle = '#ffd98a'; a.lineWidth = 2; rrect(a, CX - CM + 4, CY - CM + 4, CW + CM * 2 - 8, CH + CM * 2 - 8, 26); a.stroke();
    a.fillStyle = '#fff8e8'; rrect(a, CX - 5, CY - 5, CW + 10, CH + 10, 25); a.fill();
    a.save(); rrect(a, CX, CY, CW, CH, 22); a.clip();
    let gr = a.createLinearGradient(0, CY, 0, FL); gr.addColorStop(0, '#fde9c8'); gr.addColorStop(1, '#f8d2a6'); a.fillStyle = gr; a.fillRect(CX, CY, CW, FL - CY);
    a.fillStyle = 'rgba(255,255,255,.24)'; for (let x = CX + 20; x < CX + CW; x += 68) a.fillRect(x, CY, 30, FL - CY);
    a.fillStyle = 'rgba(232,120,90,.28)'; for (let x = CX + 54, i = 0; x < CX + CW; x += 68, i++) for (let y = CY + 96 + (i % 2) * 44; y < FL - 40; y += 88) twinkle(a, x, y, 7);
    // the floor: boards running away from us
    gr = a.createLinearGradient(0, FL, 0, BOT); gr.addColorStop(0, '#c58a52'); gr.addColorStop(1, '#e2aa6c'); a.fillStyle = gr; a.fillRect(CX, FL, CW, BOT - FL);
    a.strokeStyle = 'rgba(110,62,26,.36)'; a.lineWidth = 2; let y0 = FL;
    for (let i = 1; i <= 6; i++) { const y1 = FL + (BOT - FL) * (i / 6) ** 1.35; a.beginPath(); a.moveTo(CX, y1); a.lineTo(CX + CW, y1); a.stroke(); for (let x = CX + r() * 200; x < CX + CW; x += 170 + r() * 190) { a.beginPath(); a.moveTo(x, y0); a.lineTo(x, y1); a.stroke(); } y0 = y1; }
    a.fillStyle = 'rgba(70,36,10,.2)'; a.fillRect(CX, FL, CW, 9); a.fillStyle = '#fff6e6'; a.fillRect(CX, FL - 20, CW, 22); a.fillStyle = 'rgba(170,120,70,.5)'; a.fillRect(CX, FL - 21, CW, 2);
    // the rug
    const rx = W * 0.2, ry = -H * 0.135;
    for (const [dx, dy, col] of [[396, 84, 'rgba(70,36,10,.22)'], [390, 80, '#b3243a'], [374, 71, '#f6e3c0'], [358, 63, '#d8455a'], [250, 41, '#f6e3c0'], [236, 35, '#e2606f']] as const) { a.fillStyle = col; a.beginPath(); a.ellipse(rx, ry + (dx === 396 ? 5 : 0), dx, dy, 0, 0, TAU); a.fill(); }
    a.fillStyle = '#ffd98a'; for (let i = 0; i < 22; i++) { const th = (i / 22) * TAU; a.beginPath(); a.ellipse(rx + cos(th) * 304, ry + sin(th) * 52, 7, 4.4, 0, 0, TAU); a.fill(); }
    // paper chains along the top of the wall
    for (let j = 0; j < 5; j++) { const x0 = CX + (CW * j) / 5, x1 = CX + (CW * (j + 1)) / 5;
      for (let i = 0; i < 10; i++) { const u = (i + 0.5) / 10, x = mix(x0, x1, u), y = CY + 26 + 30 * 4 * u * (1 - u), sl = (30 * 4 * (1 - 2 * u)) / (x1 - x0); a.strokeStyle = PAPER[(j * 10 + i) % 6]; a.lineWidth = 7; a.beginPath(); a.ellipse(x, y, 18, 10, Math.atan(sl) + (i % 2 ? 0.55 : -0.55), 0, TAU); a.stroke(); } }
    // the string the stockings hang from
    a.strokeStyle = '#a8683a'; a.lineWidth = 3; a.beginPath(); a.moveTo(-706 * ux, -H * 0.8); a.quadraticCurveTo(-544 * ux, -H * 0.8 + 30, -382 * ux, -H * 0.8); a.stroke();
    a.fillStyle = '#8a5a36'; for (const x of [-706, -382]) { a.beginPath(); a.arc(x * ux, -H * 0.8, 6, 0, TAU); a.fill(); }
    // the fold down the middle of the book
    gr = a.createLinearGradient(-46, 0, 46, 0); gr.addColorStop(0, 'rgba(110,60,20,0)'); gr.addColorStop(0.5, 'rgba(110,60,20,.2)'); gr.addColorStop(1, 'rgba(110,60,20,0)'); a.fillStyle = gr; a.fillRect(-46, CY, 92, CH);
    a.restore();
    a.strokeStyle = '#fffaf0'; a.lineWidth = 9; rrect(a, CX + 4.5, CY + 4.5, CW - 9, CH - 9, 19); a.stroke(); a.strokeStyle = '#d9b98a'; a.lineWidth = 2; rrect(a, CX, CY, CW, CH, 22); a.stroke(); rrect(a, CX + 10, CY + 10, CW - 20, CH - 20, 15); a.stroke();
  }
  if (b) { const gr = b.createLinearGradient(0, 0, 0, PH); gr.addColorStop(0, '#6f63cf'); gr.addColorStop(0.4, '#f08aa0'); gr.addColorStop(0.72, '#ffc37a'); gr.addColorStop(1, '#ffe9b0'); b.fillStyle = gr; b.fillRect(0, 0, PW, PH); b.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { b.globalAlpha = 0.4 + r() * 0.5; b.beginPath(); b.arc(r() * PW, r() * PH * 0.36, 1.4 + r() * 1.4, 0, TAU); b.fill(); } b.globalAlpha = 1; }
  if (c) { const gr = c.createLinearGradient(0, 0, 0, PH); gr.addColorStop(0, '#3aa4ff'); gr.addColorStop(0.7, '#a9e0ff'); gr.addColorStop(1, '#e8f8ff'); c.fillStyle = gr; c.fillRect(0, 0, PW, PH); c.fillStyle = 'rgba(255,255,255,.92)'; for (const [x, y, z] of [[52, 58, 1], [176, 104, 0.8]] as const) { c.beginPath(); c.ellipse(x, y, 34 * z, 13 * z, 0, 0, TAU); c.ellipse(x - 16 * z, y - 10 * z, 17 * z, 12 * z, 0, 0, TAU); c.ellipse(x + 12 * z, y - 13 * z, 20 * z, 15 * z, 0, 0, TAU); c.fill(); } }
  if (d) {
    d.translate(60, 50); d.save(); d.beginPath(); d.rect(0, 0, PW, PH); d.clip();
    // the sea, a golden hill, and the gum tree with its Christmas blossom
    d.fillStyle = '#3f93cf'; d.fillRect(0, PH - 70, PW, 30); d.strokeStyle = 'rgba(255,255,255,.7)'; d.lineWidth = 2; d.beginPath(); for (let i = 0; i < 5; i++) { d.moveTo(14 + i * 50, PH - 60 + (i % 2) * 8); d.lineTo(36 + i * 50, PH - 60 + (i % 2) * 8); } d.stroke();
    d.fillStyle = '#d9b860'; d.beginPath(); d.moveTo(0, PH - 38); d.quadraticCurveTo(PW * 0.3, PH - 66, PW * 0.62, PH - 44); d.quadraticCurveTo(PW * 0.84, PH - 30, PW, PH - 50); d.lineTo(PW, PH); d.lineTo(0, PH); d.closePath(); d.fill(); d.strokeStyle = '#b28f3c'; d.lineWidth = 2; d.stroke();
    d.lineCap = 'round'; d.strokeStyle = '#b7a48f'; d.lineWidth = 21; const trunk = (): void => { d.beginPath(); d.moveTo(PW * 0.8, PH + 6); d.bezierCurveTo(PW * 0.74, PH * 0.7, PW * 0.84, PH * 0.5, PW * 0.68, PH * 0.26); d.stroke(); d.beginPath(); d.moveTo(PW * 0.79, PH * 0.56); d.quadraticCurveTo(PW * 0.96, PH * 0.42, PW * 1.02, PH * 0.2); d.stroke(); d.beginPath(); d.moveTo(PW * 0.75, PH * 0.42); d.quadraticCurveTo(PW * 0.52, PH * 0.34, PW * 0.42, PH * 0.16); d.stroke(); };
    trunk(); d.strokeStyle = '#f3ebdf'; d.lineWidth = 16; trunk();
    for (const [cx, cy, n] of [[PW * 0.66, PH * 0.2, 13], [PW * 0.98, PH * 0.2, 9], [PW * 0.42, PH * 0.15, 11], [PW * 0.84, PH * 0.07, 9]] as const) {
      for (let i = 0; i < n; i++) { const x = cx + (r() - 0.5) * 78, y = cy + (r() - 0.3) * 62; d.fillStyle = ['#5f8f63', '#7aa873', '#4f7d58', '#8fb884'][i % 4]; d.beginPath(); d.ellipse(x, y, 5.5, 21, (r() - 0.5) * 0.9, 0, TAU); d.fill(); }
      for (let i = 0; i < 3; i++) { const x = cx + (r() - 0.5) * 60, y = cy + (r() - 0.4) * 44; d.fillStyle = '#ff4d5e'; d.beginPath(); d.arc(x, y, 8, 0, TAU); d.fill(); d.fillStyle = '#ffd98a'; d.beginPath(); d.arc(x, y, 2.6, 0, TAU); d.fill(); }
    }
    d.restore();
    // the frame, its bars and its sill; the rod and the curtains
    d.strokeStyle = '#c9a877'; d.lineWidth = 22; d.strokeRect(-8, -8, PW + 16, PH + 16); d.strokeStyle = '#fffaf0'; d.lineWidth = 18; d.strokeRect(-8, -8, PW + 16, PH + 16);
    d.strokeStyle = '#c9a877'; d.lineWidth = 11; d.beginPath(); d.moveTo(PW / 2, 0); d.lineTo(PW / 2, PH); d.moveTo(0, PH * 0.46); d.lineTo(PW, PH * 0.46); d.stroke(); d.strokeStyle = '#fffaf0'; d.lineWidth = 8; d.stroke();
    d.fillStyle = '#fffaf0'; d.strokeStyle = '#c9a877'; d.lineWidth = 2; rrect(d, -32, PH + 14, PW + 64, 18, 6); d.fill(); d.stroke();
    for (const m of [1, -1]) {
      d.save(); d.translate(PW / 2, 0); d.scale(m, 1); d.translate(-PW / 2, 0);
      d.fillStyle = '#e8455a'; d.strokeStyle = '#a81526'; d.lineWidth = 2; d.beginPath(); d.moveTo(-50, -30); d.lineTo(44, -30); d.bezierCurveTo(34, 60, 4, 130, -22, PH * 0.6); d.bezierCurveTo(-8, PH * 0.78, -12, PH, -16, PH + 12); d.lineTo(-50, PH + 12); d.closePath(); d.fill(); d.stroke();
      d.fillStyle = 'rgba(255,255,255,.7)'; for (const [x, y] of [[-34, 0], [-6, 22], [-38, 50], [-12, 78], [-40, 110], [-22, 146], [-40, 190], [-30, 236], [-42, 280], [20, -8], [16, 44]] as const) { d.beginPath(); d.arc(x, y, 4.4, 0, TAU); d.fill(); }
      d.fillStyle = '#ffd23f'; d.strokeStyle = '#c98a00'; rrect(d, -40, PH * 0.6 - 8, 26, 14, 6); d.fill(); d.stroke(); d.restore();
    }
    d.strokeStyle = '#8a5a36'; d.lineWidth = 7; d.lineCap = 'round'; d.beginPath(); d.moveTo(-54, -32); d.lineTo(PW + 54, -32); d.stroke(); d.fillStyle = '#ffc21a'; for (const x of [-56, PW + 56]) { d.beginPath(); d.arc(x, -32, 8, 0, TAU); d.fill(); }
  }
  if (e) { // the window's light on the floor, with the shadow of its bars
    const bh = BOT - FL, x0 = 300, sk = 250; e.beginPath(); e.moveTo(x0, 0); e.lineTo(x0 + PW, 0); e.lineTo(x0 + PW - sk * 0.72, bh); e.lineTo(x0 - sk, bh); e.closePath();
    e.lineJoin = 'round'; e.strokeStyle = 'rgba(255,240,180,.09)'; e.lineWidth = 34; e.stroke(); e.lineWidth = 18; e.stroke();
    const gr = e.createLinearGradient(0, 0, 0, bh); gr.addColorStop(0, 'rgba(255,238,170,.7)'); gr.addColorStop(1, 'rgba(255,238,170,.26)'); e.fillStyle = gr; e.fill();
    e.globalCompositeOperation = 'destination-out'; e.strokeStyle = '#000'; e.lineWidth = 11; e.beginPath(); e.moveTo(x0 + PW / 2, 0); e.lineTo(x0 + PW / 2 - sk * 0.86, bh); e.moveTo(x0 - sk * 0.5, bh * 0.5); e.lineTo(x0 + PW - sk * 0.36, bh * 0.5); e.stroke(); e.globalCompositeOperation = 'source-over';
  }
  if (f) { const gr = f.createRadialGradient(100, 100, 0, 100, 100, 100); gr.addColorStop(0, 'rgba(255,246,200,1)'); gr.addColorStop(0.25, 'rgba(255,238,170,.55)'); gr.addColorStop(1, 'rgba(255,232,160,0)'); f.fillStyle = gr; f.fillRect(0, 0, 200, 200); }
  if (sh) { sh.translate(64, 20); sh.scale(1, 0.3125); const gr = sh.createRadialGradient(0, 0, 0, 0, 0, 64); gr.addColorStop(0, 'rgba(60,28,6,.42)'); gr.addColorStop(0.5, 'rgba(60,28,6,.2)'); gr.addColorStop(1, 'rgba(60,28,6,0)'); sh.fillStyle = gr; sh.fillRect(-64, -64, 128, 128); }
  return { card, dawn, day, win, beam, glow, shade, arc: arcTable(W * 0.28, H * 0.1) };
};

/* ================================================================== *
 * The act
 * ================================================================== */
const XM = { MS: 29300, LOOK: 14700, BOOM: 17100, LAND: 19000, BOW: 19150, PAR: 20000, LAP0: 21800, LAP1: 25600, FLARE: 26150, FOLD: 27800 } as const;
/** when each lid goes by itself */
const OPEN = [3300, 5200, 7000, 8700, 10300, 11800];
/** the train's place in the parade (its engine), and the others' behind it */
const SLOT_TOP = 0.46, SLOT_E = 0.37, SLOT_R = 0.17, SLOT_J = 0.095, SLOT_T = 0.045, HU = 0.085;
/** the robot runs down as the parade forms, and the joey winds it up again */
const RD0 = XM.PAR + 700, WD0 = XM.PAR + 1000, WD1 = XM.PAR + 1550;
type Item = [number, () => void];
interface Morn extends Room { r: Dice; fx: Fx[]; list: Item[]; prev: number; W: number; H: number; sw: number; sh: number; open: number[]; tt: number[]; pos: Float32Array; tstar: number; ttree: number; tsock: number; tsur: number; tsun: number; toot: number; kx: number; ky: number; spin: number; tail: Float32Array }
const turn = (f: number): number => (f < 0 ? -1 : 1) * cl(abs(f) * 1.7, 0.3, 1);
const morning = act<Morn>({
  id: 'fin-morning', kind: 'xmas', days: ['xmas'], modes: ['show'], ms: XM.MS, stage: true, phone: false,
  start: (s) => {
    warm(s, ALL); const W = (s.w * 0.8) / s.k, H = (s.h * 0.71) / s.k, r = dice(floor(Math.random() * 1e9));
    return { ...paintRoom(s, W, H, r), r, fx: [], list: [], prev: -1, W, H, sw: s.w, sh: s.h, open: [...OPEN], tt: [-1e9, -1e9, -1e9, -1e9, -1e9, -1e9, -1e9], pos: new Float32Array(21), tstar: -1e9, ttree: -1e9, tsock: -1e9, tsur: -1e9, tsun: -1e9, toot: -1e9, kx: NaN, ky: 0, spin: 0, tail: new Float32Array(8).fill(NaN) };
  },
  draw(s, t, st) {
    const g = s.g, dt = dtOf(s), [W, H] = centre(s), was = st.prev, on = (T: number): boolean => was < T && t >= T, F = st.fx, R = st.r; st.prev = t;
    if (st.sw !== s.w || st.sh !== s.h) { Object.assign(st, paintRoom(s, W, H, R)); st.tail.fill(NaN); st.sw = s.w; st.sh = s.h; st.W = W; st.H = H; }
    const { MS, LOOK, BOOM, LAND, BOW, PAR, LAP0, LAP1, FLARE, FOLD } = XM, { CW, CH, CX, CY, FL, TX, TY, WX, WY, ux, uy } = geo(W, H);
    const fade = io(seg(t, 0, 180)) * (1 - seg(t, MS - 200, MS - 30)), A = (a = 1): void => { g.globalAlpha = cl(a) * fade; };
    const gone = (k: number): number => 1 - inE(seg(t, FOLD + k * 55, FOLD + k * 55 + 340)), beat = (p: number, a: number, b: number): boolean => t > a && t < b && floor((t - a) / p) !== floor((was - a) / p), ticks = (p: number, a: number, b: number): number => (t <= a || was >= b ? 0 : max(0, floor((min(t, b) - a) / p) - floor((max(was, a) - a) / p)));
    const bk = over(seg(t, 40, 820)), book = (bk > 1 ? 1 + (bk - 1) * 0.2 : bk) * (1 - inE(seg(t, MS - 960, MS - 360))), L = st.list, SH: number[] = [], GP: number[] = []; L.length = 0; const add = (y: number, f: () => void): void => { L.push([y, f]); };
    for (let i = 0; i < 21; i += 3) st.pos[i + 2] = 0;

    if (book > 0.004) {
      g.save(); g.translate(0, -H * 0.5); g.rotate(ring(t, 780, 0.02, 0.006) * 0.012); g.scale(book, 0.93 + 0.07 * min(1, book)); g.translate(ring(t, BOOM, 0.085, 0.011) * 9, H * 0.5 + ring(t, BOOM + 15, 0.11, 0.011) * 6);
      A(1); g.drawImage(st.card, CX - CM, CY - CM, CW + CM * 2, CH + CM * 2); g.beginPath(); g.rect(CX + 5, CY + 5, CW - 10, CH - 10); g.clip();

      /* ---- the window: dawn turns to day, and the sun comes up behind the hill ---- */
      const pw = over(seg(t, 650, 1250)) * gone(9), morn = io(seg(t, 1200, 17500));
      if (pw > 0.01) {
        g.save(); g.translate(WX + PW / 2, WY + PH + 32); g.rotate(ring(t, 1250, 0.02, 0.006) * 0.02); g.scale(0.8 + 0.2 * min(1, pw), pw); g.translate(-PW / 2, -PH - 32);
        g.save(); g.beginPath(); g.rect(0, 0, PW, PH); g.clip(); g.drawImage(st.dawn, 0, 0, PW, PH); A(morn); g.drawImage(st.day, 0, 0, PW, PH);
        const su = outE(seg(t, 900, 20000)), sx = mix(PW * 0.2, PW * 0.3, su), sy = mix(PH - 30, PH * 0.27, su), sb = 1 + ring(t, st.tsun, 0.03, 0.006) * 0.3 + sin(t / 700) * 0.03;
        A(0.95); g.drawImage(st.glow, sx - 84 * sb, sy - 84 * sb, 168 * sb, 168 * sb); A(1); g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(sx, sy, 28 * sb, 0, TAU); g.fill(); g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(sx, sy, 23 * sb, 0, TAU); g.fill();
        g.strokeStyle = '#3b3550'; g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round';
        for (const [t0, y0, dir] of [[5200, 0.2, 1], [5650, 0.29, 1], [15800, 0.16, -1]] as const) { const u = (t - t0) / 5200; if (u <= 0 || u >= 1) continue; const bx = dir > 0 ? u * (PW + 40) - 20 : PW + 20 - u * (PW + 40), by = PH * y0 + sin(u * 9) * 8, f = sin(t / 95 + t0) * 6; g.beginPath(); g.moveTo(bx - 10, by - 3 - f); g.quadraticCurveTo(bx - 4, by - 5, bx, by); g.quadraticCurveTo(bx + 4, by - 5, bx + 10, by - 3 - f); g.stroke(); }
        if (t - st.tsun < 1400 || (t > FLARE && t < FOLD)) { eye(g, sx - 8, sy - 3, 3.4, 1, 0.3, true); eye(g, sx + 8, sy - 3, 3.4, 0, 0.3, t - st.tsun >= 1400); smile(g, sx, sy + 5, 12, 0.6); }
        g.restore(); g.drawImage(st.win, -60, -50, PW + 120, PH + 100); g.restore();
        A(morn * 0.9 * gone(9) * seg(t, 1250, 2400)); g.drawImage(st.beam, WX - 300, FL, PW + 340, CY + CH - FL);
        g.fillStyle = '#fffbe6'; for (let i = 0; i < 12; i++) { const v = (t / (7600 + i * 640) + i * 0.377) % 1; A(hump(v) * (0.4 + 0.35 * sin(t / 420 + i * 1.3)) * morn * gone(9)); g.beginPath(); g.arc(WX + PW * ((i * 0.618) % 1) - v * 230 + sin(t / 1700 + i * 2.1) * 14, mix(WY + PH * 0.55, CY + CH - 24, v) + cos(t / 1300 + i) * 8, 1.7 + (i % 3) * 0.8, 0, TAU); g.fill(); } A(1);
      }

      /* ---- the stockings on their string ---- */
      for (let i = 0; i < 5; i++) { const p = boing(t, 1350 + i * 110, 0.02, 0.007) * gone(8); if (p <= 0) continue; if (on(FLARE + 300 + i * 110)) fx(R, F, STAR, SOCK_X[i] * ux, -H * 0.8 + 12, 3, 280, GOLD, { fan: 0.6, life: 0.9, r: 7, cap: 215 }); const u = (SOCK_X[i] + 706) / 324; put(s, SOCKS[i], SOCK_X[i] * ux, -H * 0.8 + 60 * u * (1 - u) + 4, sin(t / 900 + i * 1.3) * 0.045 + ring(t, 1350 + i * 110, 0.012, 0.003) * 0.3 + ring(t, st.tsock + i * 70, 0.014, 0.0028) * 0.5 + sin(t / 150 + i * 1.1) * 0.17 * hold(t, LAP0, LAP0 + 400, LAP1 - 300, LAP1 + 100), 1, p); }

      /* ---- the loop of track, the lap of the parade, and the way everyone joins it ---- */
      const LX = TX, LY = TY + 6, RX = W * 0.28, RY = H * 0.1, SX = BOXES[6][0] * ux, SY = BOXES[6][1] * uy, PL = st.arc[257];
      /** how far round the loop (0 at its right end, on along the front, 1 once round) to an angle: by the length of the path on the screen, a little slower through each end */
      const thOf = (u: number): number => { const n = floor(u), w = u - n, v = (w - 0.024 * sin(w * 4 * PI)) * 256, k = cl(floor(v), 0, 255); return n * TAU + mix(st.arc[k], st.arc[k + 1], v - k); };
      /** a place on the loop: x, y, size, which way it faces (1 right, -1 left, near 0 end on), towards us (over 0) or away, and the lean into the bend */
      const lp = (u: number): [number, number, number, number, number, number] => { const th = thOf(u), sn = sin(th), c = cos(th); return [LX + RX * c, LY + RY * sn, 0.9 + 0.08 * sn, -sn, c, -0.13 * c * max(0, 1 - abs(sn) * 1.5)]; };
      const lapU = tz(seg(t, LAP0, LAP1), 0.14), lapOn = t > LAP0 && t < LAP1;
      const look = hold(t, LOOK, LOOK + 300, BOW + 450, BOW + 750), startle = hump(seg(t, BOOM + 30, BOOM + 460)), cheer = hump(seg(t, BOW + 300, BOW + 720)), party = hold(t, FLARE - 150, FLARE + 250, FOLD - 100, FOLD + 100);
      /** from its own place to its slot on the loop, once round, and off to its place for the end. phase: 0 its own, 1 hopping on, 2 on the loop, 3 off it; the last is its lean */
      const route = (x: number, y: number, slot: number, ex: number, ey: number, d: number): [number, number, number, number, number, number] => {
        const a = seg(t, PAR + d, PAR + d + 620), b = seg(t, LAP1 + d * 0.7, LAP1 + d * 0.7 + 520); if (a <= 0) return [x, y, 1, 0, 0, 0];
        const p = lp(slot + lapU); if (b <= 0) { const u = io(a); return [mix(x, p[0], u), mix(y, p[1], u) - hump(a) * 84, mix(1, p[2], u), p[3], a < 1 ? 1 : 2, lapOn ? p[5] : 0]; }
        const u = io(b); return [mix(p[0], ex, u), mix(p[1], ey, u) - hump(b) * 60, mix(p[2], 1, u), p[3], 3, 0];
      };
      if (beat(95, LAP0 - 200, LAP1 - 500)) fx(R, F, CONF, CX + 30 + R() * (CW - 60), CY + 44, 1, 70, PAPER, { dir: PI / 2, fan: 0.6, life: 3.4, r: 7, cap: 130 });
      const trick = (i: number): number => { const q = (t - st.tt[i]) / 720; return q > 0 && q < 1 ? q : 0; };
      /** something still inside its box shows only above the box's foot */
      const boxed = (bx: number, by: number, f: () => void): (() => void) => () => { g.save(); g.beginPath(); g.rect(bx - 320, by - 1100, 640, 1099); g.clip(); f(); g.restore(); };
      /** out of its box in one hop: up over the rim first, still behind the box's front (the third is true), then forward and down */
      const hopOut = (u: number, bx: number, by: number, bh: number, ex: number, ey: number): [number, number, boolean] => { const y0 = by - bh * 0.8, hh = max(64, ((ey - y0) * 0.352 + bh * 0.2 + 12) / 0.951); return [mix(bx, ex, io(u)), mix(y0, ey, io(u)) - hump(u) * hh, u < 0.4]; };
      const o0 = st.open[0], T0 = o0 + 250, TS = LOOK + 550, DWU = 114 / PL, laps = max(1, round((TS - T0) / 5600 - 0.3)), uE = -HU + (HU + laps + SLOT_E) * tz(seg(t, T0, TS), 0.07) + lapU, rolling = (t > T0 && t < TS - 300) || lapOn;
      const rev = t > T0 ? (uE >= 0.85 ? TAU : cl(thOf(max(0, uE)) + 1.3, 0, TAU)) : 0;
      if (rev > 0) {
        g.save(); g.translate(LX, LY); A(gone(6)); g.strokeStyle = '#8a5a36'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath();
        for (let i = 0; i < 46; i++) { const a = ((i + 0.5) / 46) * TAU; if (a > rev) break; const c = cos(a), sn = sin(a); g.moveTo((RX - 14) * c, (RY - 10) * sn); g.lineTo((RX + 14) * c, (RY + 10) * sn); } g.stroke();
        g.strokeStyle = '#7d8ea3'; g.lineWidth = 3.4; for (const d of [-8, 8]) { g.beginPath(); g.ellipse(0, 0, RX + d, RY + d * 0.62, 0, 0, rev); g.stroke(); } A(1); g.restore();
      }

      /* ---- the presents ---- */
      for (let i = 0; i < 7; i++) {
        const B = BOXES[i], bx = B[0] * ux, by = B[1] * uy, bw = B[2], bh = B[3], o = i < 6 ? st.open[i] : BOOM, pop = o + POPD[i], t0 = i === 6 ? 2295 : 1700 + i * 170, tA = 2675, tB = tA + 520, fall = seg(t, t0, t0 + 380), G = GIFTS[i];
        if (on(i === 6 ? tB : t0 + 380)) fx(R, F, PUFF, bx, by - 4, 5, 110, DUST, { fan: 1.5, life: 0.5, r: 10 });
        if (i === 3 && on(tA)) fx(R, F, SHAPE, bx + 24, by - bh - 34, 2, 210, PAPER, { dir: -0.9, fan: 0.5, life: 1.1, r: 10 });
        if (on(o)) { fx(R, F, CONF, bx, by - bh, 16, 460, G.cols, { fan: 1, life: 1.1, r: 7, cap: 190 }); fx(R, F, SPARK, bx, by - bh, 9, 320, GOLD, { life: 0.6, r: 9, cap: 190 }); }
        if (on(pop)) { fx(R, F, CONF, bx, by - bh * 0.5, 20, 420, G.cols, { life: 1.2, r: 8, cap: 200 }); fx(R, F, PUFF, bx, by - bh * 0.4, 5, 150, DUST, { life: 0.5, r: 13, cap: 200 }); }
        if (on(o + 760)) fx(R, F, PUFF, bx + (i % 2 ? -150 : 150) * (i === 6 ? 0.3 : 1), by - 6, 4, 90, DUST, { fan: 1.5, life: 0.45, r: 9, cap: 200 });
        if (fall <= 0 || t >= pop) continue;
        // the smallest one lands on the trumpet's box, which toots, and tumbles off it to its own place
        let ox = 0, oy = -(1 - inE(fall)) * H * 0.8, orot = 0; if (i === 6 && t < tB) { const B3 = BOXES[3], ax = B3[0] * ux - bx, ay = B3[1] * uy - B3[3] - by, v = seg(t, tA, tB); ox = ax * (1 - v); oy = t < tA ? ay + oy : ay * (1 - v * v) - hump(v) * 90; orot = v * TAU; }
        SH.push(bx + ox, by, bw * 0.58 * fall, max(0, -oy) * 0.4);
        let wr = t < o ? seg(t, o - 650, o - 60) : 0, lidUp = 0;
        if (i === 6 && t < o) { wr = max(hold(t, LOOK, LOOK + 120, LOOK + 520, LOOK + 640), 1.7 * hold(t, LOOK + 1100, LOOK + 1200, LOOK + 1650, LOOK + 1760), 0.6 * hump(seg(t, 6100, 6500)), 0.6 * hump(seg(t, 10900, 11300)), hump(seg(t, st.tsur, st.tsur + 520))); lidUp = hump(seg(t, LOOK + 1300, LOOK + 1580)) * 24 + hump(seg(t, LOOK + 1880, LOOK + 2060)) * 9 + hump(seg(t, st.tsur + 80, st.tsur + 360)) * 12; }
        const gk = gone(4), dy = oy, sq = ring(t, i === 6 ? tB : t0 + 380, 0.035, 0.009) * 0.13 + ring(t, o, 0.04, 0.01) * 0.08 + (i === 3 ? ring(t, tA, 0.04, 0.012) * 0.22 : 0), rot = sin(t / 34) * 0.085 * wr, hop = -abs(sin(t / 105)) * 9 * wr, cr = inE(seg(t, pop - 240, pop));
        if (t >= o && t < pop - 240) add(by - 1, () => { g.fillStyle = '#3a1c44'; g.fillRect(bx - bw / 2 + 4, by - bh - 8, bw - 8, 14); });
        add(by, () => at(g, bx + ox, by + dy + hop, rot + orot, () => { put(s, G.body); if (t < o) put(s, G.lid, 0, -bh + 5 - lidUp, lidUp * 0.012); }, 1 + sq + cr * 0.25, gk * (1 - sq - cr * 0.7)));
        if (t >= o && t < o + 760) { const u = (t - o) / 760, dir = (i % 2 ? -1 : 1) * (i === 6 ? 0.3 : 1), hgt = i === 6 ? 560 : 250; add(by + 1, () => put(s, G.lid, bx + dir * 150 * u, mix(by - bh + 5, by - 2, u) - 4 * hgt * u * (1 - u), dir * u * TAU * 1.25, 1 - inE(seg(u, 0.82, 1)))); }
      }
      if (on(LOOK + 1900)) fx(R, F, STAR, SX, SY - 50, 1, 330, GOLD, { fan: 0.3, life: 0.9, r: 9 });

      /* ---- the tree, its lights and its star ---- */
      const pTree = boing(t, 1000, 0.016, 0.0105) * gone(7), flare = hold(t, FLARE, FLARE + 350, FOLD - 250, FOLD + 50), tflare = hump(seg(t, st.tstar, st.tstar + 900)), SYY = TY - 452 * TZ;
      if (pTree > 0.3) SH.push(TX, TY, 120 * min(1, pTree), 0);
      if (pTree > 0.004) add(TY, () => at(g, TX, TY, ring(t, st.ttree, 0.03, 0.006) * 0.05 + ring(t, 1250, 0.018, 0.005) * 0.04 + sin(t / 1100) * 0.006 + sin(t / 300) * 0.012 * flare, () => {
        put(s, TREE, 0, 0, 0, TZ * (0.6 + 0.4 * min(1, pTree)), TZ * pTree);
        if (pTree > 0.9 && gone(7) > 0.98) { const fl = t - st.ttree < 900 || flare > 0.3; for (let i = 0; i < LIGHTS.length; i++) { const lit = fl ? sin(t / 70 + i * 2.4) > -0.3 : lapOn ? (floor(t / 120) + i) % 3 !== 0 : sin(t / 330 + i * 1.9) > -0.25, x = LIGHTS[i][0] * TZ, y = LIGHTS[i][1] * TZ; g.fillStyle = lit ? LIGHT_C[i % 5] : '#0f5a33'; g.beginPath(); g.arc(x, y, lit ? 6.5 : 4.5, 0, TAU); g.fill(); if (lit) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 1.6, y - 1.8, 2, 0, TAU); g.fill(); } } }
        const sz = boing(t, 1750, 0.024, 0.007) * gone(7), big = flare * 0.9 + tflare * 0.6; if (sz > 0.01) at(g, 0, -452 * TZ * pTree, sin(t / 700) * 0.14 + ring(t, st.tstar, 0.03, 0.005) * 0.5, () => {
          A((0.55 + big * 0.45) * sz); const gr = 80 + big * 190 + sin(t / 90) * 12 * big; g.drawImage(st.glow, -gr, -gr, gr * 2, gr * 2);
          if (big > 0.02) { g.fillStyle = '#fff6c8'; A(0.8 * big); at(g, 0, 0, t / 520, () => twinkle(g, 0, 0, 90 + big * 120)); at(g, 0, 0, -t / 700 + 0.8, () => twinkle(g, 0, 0, 60 + big * 90)); }
          A(1); g.fillStyle = '#ffd23f'; g.strokeStyle = '#c98a00'; g.lineWidth = 2; starPath(g, 0, 0, 34 * sz * (1 + big * 0.35 + sin(t / 300) * 0.04), 0, 0.5); g.fill(); g.stroke(); g.fillStyle = '#fff3b8'; starPath(g, -2, -3, 15 * sz, 0, 0.5); g.fill();
        });
      }, 1, 1 + abs(sin(t / 150)) * 0.022 * flare - ring(t, st.ttree, 0.03, 0.006) * 0.07));
      for (let n = ticks(33.3, FLARE + 180, FOLD - 500); n > 0; n--) fx(R, F, STAR, TX, SYY, 3, 620, GOLD, { fan: 1.75, life: 1.7, r: 8.5, cap: 210 });
      if (on(FLARE)) { fx(R, F, SPARK, TX, SYY, 20, 520, GOLD, { life: 0.9, r: 12, cap: 210 }); fx(R, F, CONF, TX, SYY, 26, 620, PAPER, { fan: 1.6, life: 2, r: 8, cap: 210 }); }
      if (on(st.tstar + 20)) { fx(R, F, STAR, TX, SYY, 18, 520, GOLD, { fan: 1.7, life: 1.4, r: 8.5, cap: 210 }); fx(R, F, SPARK, TX, SYY, 12, 380, GOLD, { life: 0.8, r: 10, cap: 210 }); }

      /* ---- the train: side on along the straights, end on round the bends ---- */
      let W1: [number, number, number, number] = [0, 0, 1, -1], EP: [number, number, number, number] = [0, 0, 1, -1];
      for (let i = 0; i < 3 && t > T0; i++) {
        const u = uE - i * DWU, B = BOXES[0]; if (u < -HU) continue;
        let x: number, y: number, z: number, face = 1, key: number, behind = false, end = 0, lean = 0;
        if (u < 0) { const v = 1 + u / HU, e = lp(0), h = hopOut(v, B[0] * ux, B[1] * uy, B[3], e[0], e[1]); x = h[0]; y = h[1]; z = mix(0.45, e[2], v); end = 1; behind = h[2]; key = B[1] * uy + (behind ? -0.5 : 0.5); }
        else { const p = lp(u); x = p[0]; y = p[1]; z = p[2]; key = y; lean = rolling ? p[5] : 0; if (abs(p[3]) < 0.42) end = p[4] > 0 ? 1 : -1; else face = (p[3] < 0 ? -1 : 1) * cl(abs(p[3]) * 1.3, 0.72, 1); }
        const qd = (t - st.tt[0] - i * 110) / 720, q = qd > 0 && qd < 1 ? qd : 0, wrot = (uE * PL) / 13, gk = gone(2), bob = rolling ? sin(t / 60 + i * 2) * 1.2 : 0, k = i, dirX = end ? 0 : face < 0 ? -1 : 1;
        if (i === 0) { EP = [x, y, z, dirX]; st.pos[0] = x; st.pos[1] = y - 52 * z; st.pos[2] = u >= 0 ? 92 : 0; if ((rolling && u >= 0 && beat(250, T0, MS)) || (party > 0.5 && beat(330, FLARE, FOLD)) || beat(110, LAP0 - 350, LAP0) || on(st.tt[0] + 20) || on(st.tt[0] + 200) || on(st.tt[0] + 380)) fx(R, F, PUFF, x + dirX * 33 * z * abs(face), y - 106 * z, q ? 3 : 1, 70, STEAM, { fan: 0.5, life: 1, r: 10, cap: 170 }); }
        if (i === 1) W1 = [x, y, z, dirX || -1];
        if (u >= 0) SH.push(x, y, (end ? 36 : 58 * abs(face)) * z, 0); if (i === 0 && u >= 0) GP.push(x + dirX * 22 * z, y - 122 * z);
        const happy = party > 0.5 || q > 0, wide = look > 0.5 && t < BOOM + 600, op = wide ? 1.25 : blink(t, 4);
        const car = (): void => at(g, x, y + bob - hump(q) * 26, lean, () => {
          if (end) { put(s, k === 0 ? (end > 0 ? ENGINE_F : ENGINE_B) : WAGON_E[k - 1]); if (k === 0 && end > 0) { eye(g, -9, -57, 4.8, op, 0, happy); eye(g, 9, -57, 4.8, op, 0, happy); smile(g, 0, -46, 14, wide ? 0 : 0.6); } return; }
          at(g, -36, 0, -hump(q) * 0.3, () => at(g, 36, 0, 0, () => {
            put(s, k === 0 ? ENGINE : WAGONS[k - 1]); put(s, WHEEL, -30, -13, wrot); put(s, WHEEL, 28, -13, wrot);
            if (k === 0) { const cx = cos(wrot) * 7.5, cy = sin(wrot) * 7.5; g.strokeStyle = '#dfe6ee'; g.lineWidth = 4.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-30 + cx, -13 + cy); g.lineTo(28 + cx, -13 + cy); g.stroke(); g.fillStyle = '#5a6b88'; g.beginPath(); g.arc(-30 + cx, -13 + cy, 2.8, 0, TAU); g.fill(); g.beginPath(); g.arc(28 + cx, -13 + cy, 2.8, 0, TAU); g.fill();
              eye(g, 16, -52, 4.6, op, 0.4, happy); eye(g, 34, -52, 4.6, op, 0.4, happy); smile(g, 26, -42, 12, wide ? 0 : rolling || party > 0.5 ? 0.6 : 0.1); }
          }));
        }, z * (end ? 1 : face), z * gk);
        add(key, behind ? boxed(B[0] * ux, B[1] * uy, car) : car);
      }

      /* ---- the robot, and the hand the kite's string is in ---- */
      let hand: [number, number] | null = null, droopK = 0;
      { const o = st.open[1], B = BOXES[1], bx = B[0] * ux, by = B[1] * uy, bh = B[3];
        if (t > o) {
          const tm = min(t, LOOK), Pax = 70 * ux, Pay = -100 * uy, M1 = 110 * ux, M0 = -120 * ux, My = -34 * uy, d1 = hypot(M1 - Pax, My - Pay), LL = M1 - M0;
          const up = seg(t, o + 60, o + 520), out = seg(t, o + 700, o + 1150), walked = max(0, tm - (o + 1200)) * 0.085, inbox = out <= 0;
          let x = bx, y = by, face = 1, step = 0, key = by - 0.5, z = 1, behind = inbox;
          if (inbox) y = mix(by + 215, by - bh * 0.8, outE(up));
          else if (out < 1) { const h = hopOut(out, bx, by, bh, Pax, Pay); x = h[0]; y = h[1]; behind = h[2]; key = by + (behind ? -0.5 : 0.5); }
          else if (walked < d1) { const u = walked / d1; x = mix(Pax, M1, u); y = mix(Pay, My, u); step = 1; key = y; }
          else { const w2 = (walked - d1) % (2 * LL), a = w2 % LL; x = w2 < LL ? M1 - a : M0 + a; y = My; face = (w2 < LL ? -1 : 1) * min(1, 0.25 + min(a, LL - a) / 14); step = 1; key = y; }
          if (t >= LOOK) { step = 0; face = mix(face, x < SX ? 1 : -1, io(seg(t, LOOK, LOOK + 260))); }
          const rt = route(x, y, SLOT_R, 60 * ux, -36 * uy, 60), onL = rt[4] === 1 || rt[4] === 2, rd = hold(t, RD0, RD0 + 300, WD1 - 60, WD1 + 120), wnd = t > WD0 && t < WD1; droopK = rd;
          if (rt[4]) { x = rt[0]; y = rt[1]; z = rt[2]; key = y; face = rt[4] === 3 ? 1 : rt[3] < 0 ? -1 : 1; step = lapOn || (t > PAR + 680 && t < LAP0) ? 1 : 0; }
          const q = trick(1), kiteUp = t > st.open[2] + 900, hopY = -startle * 30 - cheer * 26 - abs(sin(t / 150)) * 13 * party - hump(q) * 64 - hump(seg(t, WD1, WD1 + 380)) * 46, f = onL ? face : turn(face), ph = walked / 13 + (lapOn ? (t - LAP0) / 85 : 0) + 11 * (1 - exp(-max(0, t - (PAR + 680)) / 260)), wave = party * (2.5 + sin(t / 90) * 0.4);
          const O: RbO = { ph, step, armL: max(startle * 2.6, wave, hump(q) * 2.7, look * 0.5) * (1 - rd), armR: kiteUp ? mix(2.75, 0.2, rd) : max(startle * 2.6, hump(q) * 2.7), head: look * 0.1 * (x < SX ? 1 : -1) + sin(t / 800) * 0.03 + io(q) * TAU + rd * 0.42, lean: rd * 0.24, lid: rd * 0.62, neck: hump(q) * 26, lx: look > 0.3 ? (x < SX ? f : -f) : sin(t / 1300), lit: rd > 0.4 ? 0 : sin(t / 260) > 0 || startle > 0.2 || (t > WD1 && t < WD1 + 500) ? 1 : 0, key: wnd ? -(t - WD0) / 36 : rd > 0.3 ? 2.2 : t / 130, ant: rd * 0.9 + ring(t, WD1, 0.03, 0.004) + ring(t, o + 520, 0.03, 0.005) + ring(t, BOOM, 0.03, 0.004) + sin(ph) * 0.3 * step + ring(t, st.tt[1], 0.03, 0.004), wide: startle > 0.2 || (look > 0.5 && t > LOOK + 1000) };
          const RZ = 0.96, body = (): void => at(g, x, y + hopY, rt[5], () => robot(s, O), RZ * z * f, RZ * z * gone(1));
          if (on(WD1)) fx(R, F, STAR, x, y - 170, 9, 340, GOLD, { life: 0.8, r: 8, cap: 215 }); if (beat(110, WD0, WD1)) fx(R, F, SPARK, x + 42 * z, y - 80 * z, 1, 90, ['#ffffff', '#ffe9a8'], { life: 0.3, r: 7, cap: 215 });
          add(key, behind ? boxed(bx, by, body) : body); st.pos[3] = x; st.pos[4] = y - 90; st.pos[5] = up > 0.6 ? 88 : 0;
          if (out >= 1) hand = [x + f * z * RZ * 55, y + hopY - z * RZ * 138];
          if (!behind) { SH.push(x, y, 46 * z, -hopY); GP.push(x, y - 196 * z); }
        }
      }

      /* ---- the trumpet ---- */
      { const o = st.open[3], B = BOXES[3], bx = B[0] * ux, by = B[1] * uy, bh = B[3];
        if (t > o) {
          const up = seg(t, o + 60, o + 520), popT = o + POPD[3], inbox = t < popT, ride = seg(t, PAR + 120, PAR + 840), q = trick(3);
          let x = bx, y = inbox ? mix(by + 90, by - bh * 0.62, over(up)) : mix(by - bh * 0.62, by, inE(seg(t, popT, popT + 240))), z = 1, key = inbox ? by - 0.5 : by, face = 1;
          if (ride > 0) { const u = io(ride); x = mix(x, W1[0], u); y = mix(y, W1[1] - 54 * W1[2], u) - hump(ride) * 170; z = mix(1, W1[2], u); key = W1[1] + 0.4; face = ride < 1 ? -1 : W1[3] < 0 ? -1 : 1; }
          const fl = hump(seg(t, st.toot, st.toot + 300)), droop = look * (1 - seg(t, BOOM, BOOM + 200)), tilt = -0.5 + droop * 0.75 - fl * 0.12 - startle * 0.5 - io(q) * TAU, sq = ring(t, popT + 240, 0.04, 0.01) * 0.14 - fl * 0.08, TRZ = 0.95;
          const hopY = -startle * 34 - cheer * 30 - hump(q) * 70 - (inbox || ride > 0 ? 0 : abs(sin((t - o) / 950 * PI)) * 8) - abs(sin(t / 150 + 1)) * 10 * party;
          if (beat(950, o + 900, LOOK - 150) || on(BOW + 330) || beat(640, LAP0, LAP1) || beat(470, FLARE, FOLD - 250) || on(st.tt[3] + 30)) { st.toot = t; const a = -0.5, mx = x + face * z * TRZ * (56 * cos(a) + 28 * sin(a)), my = y + hopY + z * TRZ * (56 * sin(a) - 28 * cos(a)); fx(R, F, SHAPE, mx, my, q ? 11 : 3, 230, PAPER, { dir: face > 0 ? -0.85 : -PI + 0.85, fan: 0.55, life: 1.6, r: 12, cap: 190 }); }
          if (on(LOOK + 260)) fx(R, F, SHAPE, x + 40, y - 40, 1, 40, PAPER, { life: 0.8, r: 7 });
          const body = (): void => at(g, x - face * fl * 5, y + hopY, 0, () => { g.rotate(tilt); put(s, TRUMPET, 0, 0, 0, 1 + fl * 0.1);
            for (let i = 0; i < 3; i++) { const pr = fl > 0.05 ? max(0, sin(t / 70 + i * 2.1)) : 0, vx = -19.5 + i * 14; g.fillStyle = '#b97f00'; g.fillRect(vx - 1.5, -51 + pr * 5, 3, 8 - pr * 5); g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(vx, -52 + pr * 5, 5.5, 3, 0, 0, TAU); g.fill(); g.strokeStyle = '#b97f00'; g.lineWidth = 1.2; g.stroke(); } }, TRZ * z * face * (1 + sq), TRZ * z * (1 - sq) * gone(1));
          if (!inbox && ride <= 0) { SH.push(x, y, 44, -hopY); GP.push(x + 26, y - 92); }
          add(key, inbox ? boxed(bx, by, body) : body); st.pos[9] = x; st.pos[10] = y - 34; st.pos[11] = up > 0.6 ? 72 : 0;
        }
      }

      /* ---- the spinning top ---- */
      { const o = st.open[4], B = BOXES[4], bx = B[0] * ux, by = B[1] * uy, bh = B[3];
        if (t > o) {
          const up = seg(t, o + 60, o + 480), out = seg(t, o + 620, o + 1080), tm = min(t, LOOK + 300), ph = max(0, tm - (o + 1080)) / 760, Cx = 430 * ux, Cy = -128 * uy, inbox = out <= 0, q = trick(4);
          let x = bx, y = by, key = by - 0.5, z = 1, behind = inbox;
          if (inbox) y = mix(by + 110, by - bh * 0.8, outE(up)); else if (out < 1) { const h = hopOut(out, bx, by, bh, Cx, Cy); x = h[0]; y = h[1]; behind = h[2]; key = by + (behind ? -0.5 : 0.5); } else { const w = io(seg(t, LOOK, LOOK + 600)); x = mix(Cx + 112 * ux * sin(ph), 468 * ux, w); y = mix(Cy + 22 * uy * sin(ph * 2), -118 * uy, w); key = y; }
          const rt = route(x, y, SLOT_TOP, -600 * ux, -44 * uy, 180); if (rt[4]) { x = rt[0]; y = rt[1]; z = rt[2]; key = y; }
          const dz = max(hold(t, LAP1 + 650, LAP1 + 750, LAP1 + 1500, LAP1 + 1800), hold(t, st.tt[4] + 650, st.tt[4] + 720, st.tt[4] + 1500, st.tt[4] + 1750)), joy = party > 0.5 || q > 0; st.spin += dt * (24 - look * 15 + (q ? 30 : 0) + party * 10) * (1 - dz * 0.8);
          const tilt = sin(t / 170) * (0.09 + look * 0.2) + sin(t / 61) * 0.02 + sin(t / 95) * 0.3 * dz + rt[5], hopY = -startle * 44 - cheer * 30 - hump(q) * 130 - abs(sin(t / 150 + 2)) * 12 * party * (1 - dz) - hump(seg(lapU, 0.55, 0.625)) * 120, TPZ = 0.92;
          const body = (): void => at(g, x, y + hopY, tilt, () => { put(s, TOP); g.fillStyle = '#ef3340';
            for (let i = 0; i < 5; i++) { const a = st.spin + (i * TAU) / 5, c = cos(a); if (c <= 0.05) continue; const dx = sin(a) * 34; g.beginPath(); g.ellipse(dx, -38.5 - 8 * (dx / 38) ** 2, 4.6 * c, 4.6, 0, 0, TAU); g.fill(); }
            if (dz > 0.3) { // dizzy: two eyes going round, and stars about its handle
              for (const d of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(d * 11, -22, 7.5, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); for (let k = 0; k <= 12; k++) { const a = k * 0.85 + (t / 70) * d, r = k * 0.52; g.lineTo(d * 11 + cos(a) * r, -22 + sin(a) * r); } g.stroke(); }
              g.fillStyle = '#ffd23f'; for (let j = 0; j < 3; j++) { const a = t / 170 + (j * TAU) / 3; starPath(g, cos(a) * 28, -106 + sin(a) * 7, 7, a); g.fill(); }
            } else { eye(g, -11, -22, 3.6, blink(t, 8), 0.3, joy); eye(g, 11, -22, 3.6, blink(t, 8), 0.3, joy); } }, TPZ * z, TPZ * z * gone(1));
          if (!behind) { SH.push(x, y, 26 * z, -hopY); GP.push(x, y - 104 * z); }
          add(key, behind ? boxed(bx, by, body) : body); st.pos[12] = x; st.pos[13] = y - 44; st.pos[14] = up > 0.6 ? 70 : 0;
          if (!inbox && hopY > -4 && beat(150, o, FOLD)) fx(R, F, SPARK, x, y - 2, 1, 60, ['#ffffff', '#ffe9a8'], { life: 0.35, r: 6, cap: 150 });
        }
      }

      /* ---- the teddy ---- */
      { const o = st.open[5], B = BOXES[5], bx = B[0] * ux, by = B[1] * uy, bh = B[3];
        if (t > o) {
          const up = seg(t, o + 100, o + 800), yw = hold(t, PAR + 900, PAR + 1150, PAR + 1500, PAR + 1720), str = max(hold(t, o + 900, o + 1250, o + 1700, o + 1950), yw), out = seg(t, o + POPD[5] - 470, o + POPD[5] - 30), Sx = 600 * ux, Sy = -70 * uy, inbox = out <= 0, q = trick(5);
          let x = bx, y = by, key = by - 0.5, z = 1, face = 1, step = 0, ph = 0, behind = inbox;
          if (inbox) y = mix(by + 215, by - bh * 0.8, io(up)); else if (out < 1) { const h = hopOut(out, bx, by, bh, Sx, Sy); x = h[0]; y = h[1]; behind = h[2]; key = by + (behind ? -0.5 : 0.5); } else { x = Sx; y = Sy; key = y; }
          // he walks to the track, yawns, falls asleep standing on it, and the engine scoops him up as it comes round
          const ja = seg(t, PAR + 150, PAR + 770), sl = lp(SLOT_T), scU = 1 + SLOT_T - SLOT_E - 0.012, sc = seg(lapU, scU, scU + 0.05), riding = sc > 0, slp = riding ? 0 : io(seg(t, PAR + 1560, PAR + 1860));
          if (ja > 0) { const u2 = io(ja); x = mix(x, sl[0], u2); y = mix(y, sl[1], u2) - hump(ja) * 84; z = mix(1, sl[2], u2); key = sl[1]; }
          if (riding) { const u3 = io(sc); x = mix(sl[0], EP[0] + EP[3] * 22 * EP[2], u3); y = mix(sl[1], EP[1] - 68 * EP[2], u3) - hump(sc) * 64; z = mix(sl[2], EP[2] * 0.86, u3); key = EP[1] + 0.3; face = EP[3] < 0 ? -1 : 1; }
          if (tz(seg(was, LAP0, LAP1), 0.14) < scU && lapU >= scU) { fx(R, F, STAR, sl[0], sl[1] - 90, 9, 340, GOLD, { life: 0.8, r: 8, cap: 215 }); fx(R, F, PUFF, sl[0], sl[1] - 10, 5, 130, DUST, { fan: 1.5, life: 0.5, r: 11, cap: 215 }); }
          if (slp > 0.9 && beat(520, PAR + 1860, LAP1)) fx(R, F, PUFF, x + 12, y - 132, 1, 36, ['#dff3ff', '#ffffff'], { fan: 0.35, life: 1.4, r: 7, cap: 215 });
          const awake = seg(t, o + 1950, o + 2200), wav = out >= 1 && t < LOOK ? 1 : party, hopY = -startle * 36 - cheer * 34 - hump(q) * 66 - abs(sin(t / 150 + 3)) * 14 * party - (step ? abs(sin(ph)) * 10 : 0), TDZ = 0.95;
          const O: TdO = { ph, step, armL: max(sc * (2.45 + sin(t / 85) * 0.3), str * 2.75 + str * sin(t / 90) * 0.08, startle * 2.5, cheer * 2.6, hump(q) * 2.7, party * (2.5 - sin(t / 95) * 0.35), 0.22), armR: max(sc * (2.45 - sin(t / 85) * 0.3), str * 2.6, startle * 2.5, cheer * 2.6, hump(q) * 2.7, wav * (2.45 + sin(t / 95) * 0.38), 0.22), head: -str * 0.16 + look * 0.1 * (x < SX ? 1 : -1) - party * 0.08 + sin(t / 900) * 0.03 + slp * (0.2 + sin(t / 600) * 0.07), open: slp > 0.3 || yw > 0.3 ? 0 : sc > 0 && sc < 1 ? 1.25 : awake < 1 ? awake * 0.9 : startle > 0.2 ? 1.25 : blink(t, 6), happy: (wav > 0.5 || cheer > 0.3 || q > 0 || sc >= 1) && awake >= 1 && slp < 0.3, yawn: str, lx: look > 0.3 ? (x < SX ? -1 : 1) * face : 0, cap: -str * 0.25 + ring(t, o + 800, 0.02, 0.005) * 0.3 + hopY * 0.006 + slp * 0.4, capUp: hump(q) * 64 };
          const body = (): void => at(g, x, y + hopY, sin(ph) * 0.07 * step + slp * sin(t / 700) * 0.05, () => teddy(s, O), TDZ * z * face * (1 - str * 0.03), TDZ * z * (1 + str * 0.07) * gone(1));
          if (!behind) { if (!riding) SH.push(x, y, 42 * z, -hopY); GP.push(x, y - 196 * z); }
          add(key, behind ? boxed(bx, by, body) : body); st.pos[15] = x; st.pos[16] = y - 84; st.pos[17] = up > 0.6 ? 86 : 0;
        }
      }

      /* ---- the smallest present: a fountain of stars, and who rides up on it ---- */
      if (t > BOOM) {
        const top = SY - 50, JH = H * 0.46, Jx = 395 * ux, Jy = -40 * uy, JZ = 0.72, rise = outE(seg(t, BOOM, BOOM + 520)), down = seg(t, BOOM + 1350, LAND), fount = hold(t, BOOM, BOOM + 150, BOOM + 1250, BOOM + 1600), q = trick(6);
        for (let n = ticks(33.3, BOOM + 40, BOOM + 1560); n > 0; n--) { fx(R, F, STAR, SX + (R() - 0.5) * 16, top, 3, 990 * (0.6 + 0.4 * fount), GOLD, { fan: 0.16, life: 1.3, r: 9.5, cap: 215 }); fx(R, F, SPARK, SX, top, 2, 640, ['#ffffff', '#fff3b8', '#ffdf6b'], { fan: 0.34, life: 0.9, r: 9, cap: 215 }); }
        if (on(BOOM + 20)) { fx(R, F, CONF, SX, top, 26, 620, PAPER, { fan: 1.3, life: 1.8, r: 8, cap: 215 }); fx(R, F, STAR, SX, top, 12, 520, GOLD, { fan: 1.3, life: 1.2, r: 10, cap: 215 }); }
        let x = SX + sin(t / 210) * 9, y = top - rise * JH + sin(t / 120) * 7, rot = 0, air = 0.5, face = -1, z = 1, key = 1e6, cr = 0;
        if (down > 0 && down < 1) { x = mix(SX, Jx, down); y = mix(top - JH, Jy, inE(down)) - hump(down) * 30; rot = io(down) * TAU; key = 1e6; } else if (down >= 1) { x = Jx; y = Jy; air = 0; key = y; cr = max(0, ring(t, LAND, 0.03, 0.008)) * 0.5; }
        const bow = hold(t, BOW, BOW + 280, BOW + 600, BOW + 820), rt = route(x, y, SLOT_J, 260 * ux, -40 * uy, 0), wind = hold(t, WD0 - 260, WD0, WD1, WD1 + 220);
        if (rt[4]) { x = rt[0] - 58 * wind * ux; y = rt[1]; z = rt[2]; key = y; rot = rt[5]; face = rt[4] === 3 ? -1 : cl(rt[3] * 3, -1, 1); if (rt[4] === 1 || rt[4] === 3) air = 0.5; else if (lapOn) { air = max(0.001, ((t - LAP0) / 400) % 1); y -= sin(air * PI) * 40; } }
        const gy = t < LAND ? NaN : rt[4] ? key : Jy;
        const pj = party > 0.5 ? ((t - FLARE) / 520) % 1 : 0; if (pj > 0 && rt[4] === 3) { air = max(0.001, pj); y -= sin(pj * PI) * 46; }
        if (q) { air = max(0.001, q); y -= hump(q) * 90; rot = -io(q) * TAU; }
        const Lg = rooLegs(air, cr + bow * 0.12), up2 = t < LAND ? 1 : max(party, cheer);
        const O: RooO = { lg: Lg.lg, drop: Lg.drop, tail: Lg.tail, ear: Lg.ear + sin(t / 140) * 0.06, armN: [mix(mix(0.3, -2.7 + sin(t / 80) * 0.3, up2), -0.5, bow), mix(mix(-0.9, -0.25, up2), -1.7, bow)], armF: [mix(mix(-0.1, -2.4 - sin(t / 80) * 0.3, up2), 1.5, bow), mix(mix(-0.7, -0.25, up2), -0.2, bow)], body: bow * 0.36, head: bow * 0.42 - party * 0.2, happy: t < LAND || bow > 0.4 || party > 0.5 || q > 0, mouth: bow > 0.4 ? 0.3 : 1 };
        if (wind > 0) { O.armN = [mix(O.armN[0], -1.15 + sin(t / 52) * 0.42, wind), mix(O.armN[1], -0.75 + cos(t / 52) * 0.45, wind)]; O.body = (O.body ?? 0) + wind * 0.15; if (wind > 0.5) { O.happy = false; O.mouth = 0.25; } } O.nose = q ? hump(q) : 0;
        const xx = x, yy = y, zz = z * JZ; add(key, () => at(g, xx, yy - 62 * zz, rot, () => at(g, 0, 62 * zz, 0, () => joey(s, t, O), zz * face, zz * gone(0))));
        st.pos[18] = x; st.pos[19] = y - 62; st.pos[20] = 80; if (!isNaN(gy)) SH.push(x, gy, 40 * z, max(0, gy - y));
        if (on(LAND)) fx(R, F, PUFF, Jx, Jy - 4, 6, 120, DUST, { fan: 1.5, life: 0.5, r: 10, cap: 215 });
        if (on(BOW + 330)) fx(R, F, STAR, Jx - 20, Jy - 150, 8, 320, GOLD, { life: 0.8, r: 8, cap: 215 });
      }
      { const fount = hold(t, BOOM, BOOM + 150, BOOM + 1250, BOOM + 1600); if (fount > 0.01) add(SY - 0.5, () => { A(0.6 * fount); g.drawImage(st.glow, SX - 100, SY - 60 - H * 0.58, 200, H * 0.64); A(1); }); }

      /* ---- everything on the floor, from the back to the front ---- */
      for (let i = 0; i < SH.length; i += 4) { const f = 1 / (1 + SH[i + 3] / 110), w = SH[i + 2] * (1 + 0.6 * f), h = 14 * f + 9; A(gone(1) * (0.3 + 0.7 * f)); g.drawImage(st.shade, SH[i] - w, SH[i + 1] + 3 - h / 2, w * 2, h); }
      L.sort((p, q) => p[0] - q[0]); A(1); for (let i = 0; i < L.length; i++) L[i][1]();
      for (const [t0, n] of [[FLARE, 2], [st.tstar, 1]] as const) { const u = (t - t0) / 950; if (u <= 0 || u >= 1.3) continue; g.strokeStyle = '#fff3b8'; for (let i = 0; i < n; i++) { const q = u - i * 0.3; if (q > 0 && q < 1) { A((1 - q) * 0.9); g.lineWidth = 9 * (1 - q) + 1; g.beginPath(); g.arc(TX, SYY, 34 + q * 340, 0, TAU); g.stroke(); } } A(1); }
      { const u = seg(t, LOOK + 80, LOOK + 700); if (u > 0 && u < 1) { A(hump(u)); g.strokeStyle = '#ff7a1f'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < GP.length; i += 2) for (const a of [-0.6, 0, 0.6]) { const c = sin(a), d = -cos(a), r0 = 8 + u * 12, r1 = 24 + u * 18; g.moveTo(GP[i] + c * r0, GP[i + 1] + d * r0); g.lineTo(GP[i] + c * r1, GP[i + 1] + d * r1); } g.stroke(); A(1); } }

      /* ---- the kite, its string and its tail ---- */
      { const o = st.open[2], B = BOXES[2], bx = B[0] * ux, by = B[1] * uy - B[3];
        if (t > o + 80) {
          const unf = over(seg(t, o + 80, o + 650)), fly = io(seg(t, o + 500, o + 2000)), fq = seg(t, FLARE + 150, FLARE + 1200), q = trick(2) || (fq < 1 ? fq : 0), gh = hand ? io(seg(t, st.open[1] + 1150, st.open[1] + 1750)) : 0, hx = hand ? mix(bx, hand[0], gh) : bx, hy = hand ? mix(by + B[3] - 6, hand[1], gh) : by + B[3] - 6, KZ = 1.12;
          const tx = cl(hx + (lapOn || t > LAP1 ? 120 : 170) * ux, -W * 0.4, W * 0.4) + sin(t / 900) * 40 + sin(t / 370) * 9, ty = -H * 0.78 + sin(t / 640) * 20 + cos(t / 410) * 8 + look * (1 - startle) * 60 - startle * 30 + droopK * 110;
          if (isNaN(st.kx)) { st.kx = tx; st.ky = ty; } const f = 1 - exp(-dt * 2.4), lag = tx - st.kx; st.kx += lag * f; st.ky += (ty - st.ky) * f;
          const kx = mix(bx, st.kx, fly) + sin(q * TAU) * 80, ky = mix(by - 30, st.ky, fly) + (1 - cos(q * TAU)) * 54 - hump(seg(t, o + 80, o + 500)) * 30, rot = 0.14 + cl(lag * 0.005, -0.5, 0.5) + (1 - min(1, unf)) * -1.3 + sin(t / 500) * 0.05 + io(q) * TAU, gk = gone(1);
          const tx0 = kx - sin(rot) * 64 * KZ, ty0 = ky + cos(rot) * 64 * KZ; A(gk);
          g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(80,60,40,.8)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo(mix(hx, tx0, 0.5) + 30 * fly, mix(hy, ty0, 0.35) + 90 * fly, tx0, ty0); g.stroke();
          // the tail: each bow follows the one before it, a little late
          const T = st.tail, hang = 27 * min(1, unf); if (isNaN(T[0])) for (let i = 0; i < 4; i++) { T[i * 2] = tx0; T[i * 2 + 1] = ty0 + (i + 1) * hang; }
          for (let i = 0, px = tx0, py = ty0; i < 4; i++) { const k = 1 - exp(-dt * (15 - i * 2.5)); T[i * 2] += (px - T[i * 2]) * k; T[i * 2 + 1] += (py + hang - T[i * 2 + 1]) * k; px = T[i * 2]; py = T[i * 2 + 1]; }
          g.strokeStyle = '#ff5d9e'; g.lineWidth = 3; g.beginPath(); g.moveTo(tx0, ty0); for (let i = 0; i < 4; i++) g.lineTo(T[i * 2] + sin(t / 230 + i * 1.3) * 3 * (i + 1) * fly, T[i * 2 + 1]); g.stroke();
          for (let i = 0; i < 4; i++) { const x = T[i * 2] + sin(t / 230 + i * 1.3) * 3 * (i + 1) * fly, y = T[i * 2 + 1]; g.fillStyle = PAPER[(i + 1) % 6]; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 11, y - 7); g.lineTo(x - 11, y + 7); g.closePath(); g.moveTo(x, y); g.lineTo(x + 11, y - 7); g.lineTo(x + 11, y + 7); g.closePath(); g.fill(); }
          put(s, KITE, kx, ky, rot, KZ * min(1, unf) * gk, KZ * gk); if (q) at(g, kx, ky, rot, () => { g.fillStyle = '#ff5d7e'; g.beginPath(); g.ellipse(0, -8 * KZ, 5 * KZ, 1 + 7 * KZ * hump(q), 0, 0, TAU); g.fill(); }); A(1); st.pos[6] = kx; st.pos[7] = ky; st.pos[8] = 84;
        }
      }
      drawFx(g, F, dt, fade); g.restore();
    }
    /* ---- the book is shut: one last twinkle where it was ---- */
    const tw = hold(t, MS - 640, MS - 400, MS - 260, MS - 40);
    if (tw > 0) { A(tw); g.drawImage(st.glow, -110 * tw, -H * 0.5 - 110 * tw, 220 * tw, 220 * tw); g.fillStyle = '#fff6c8'; at(g, 0, -H * 0.5, t / 600, () => twinkle(g, 0, 0, 70 * tw)); g.fillStyle = '#fff'; twinkle(g, 0, -H * 0.5, 30 * tw); }
    g.globalAlpha = 1;
  },
  tap(s, x, y, t, st) {
    const [X, Y] = toCentre(s, x, y), { W, H } = st, { CW, CH, CX, CY, TX, TY, WX, WY, ux, uy } = geo(W, H), F = st.fx, R = st.r;
    if (t < 900 || t > XM.FOLD || X < CX || X > CX + CW || Y < CY || Y > CY + CH) return false;
    for (const i of [6, 5, 3, 4, 1, 0, 2]) {
      const r = st.pos[i * 3 + 2], px = st.pos[i * 3], py = st.pos[i * 3 + 1]; if (r <= 0 || !near(X, Y, px, py, r)) continue;
      if (t - st.tt[i] > 720) st.tt[i] = t; fx(R, F, SPARK, px, py, 10, 320, GOLD, { life: 0.6, r: 9, cap: 215 }); s.dust(x, y, 8); s.sound(i === 3 || i === 0 ? 'pop' : 'jingle'); return true;
    }
    for (const i of [6, 3, 5, 1, 4, 2, 0]) {
      const B = BOXES[i], o = i < 6 ? st.open[i] : XM.BOOM; if (t < 1700 + i * 170 + 420 || t >= o) continue;
      if (abs(X - B[0] * ux) > B[2] / 2 + 18 || Y < B[1] * uy - B[3] - 44 || Y > B[1] * uy + 14) continue;
      if (i < 6) { if (t < o - 700) st.open[i] = t + 560; s.sound('pop'); } else { if (t - st.tsur > 520) st.tsur = t; fx(R, F, STAR, B[0] * ux, B[1] * uy - B[3], 2, 300, GOLD, { fan: 0.5, life: 0.8, r: 8, cap: 215 }); s.sound('jingle'); }
      s.dust(x, y, 8); return true;
    }
    if (near(X, Y, TX, TY - 452 * TZ, 74)) { if (t - st.tstar > 400) st.tstar = t; s.dust(x, y, 14); s.sound('found'); return true; }
    if (Y < TY && Y > TY - 440 * TZ && abs(X - TX) < 34 + (Y - (TY - 440 * TZ)) * 0.42) { st.ttree = t; fx(R, F, SPARK, X, Y, 8, 260, GOLD, { life: 0.6, r: 9, cap: 215 }); s.sound('jingle'); return true; }
    if (X > -720 * ux && X < -372 * ux && Y > -H * 0.83 && Y < -H * 0.63) { st.tsock = t; fx(R, F, STAR, X, -H * 0.8 + 14, 3, 300, GOLD, { fan: 0.6, life: 0.9, r: 8, cap: 215 }); s.dust(x, y, 8); s.sound('jingle'); return true; }
    if (X > WX - 10 && X < WX + PW + 10 && Y > WY - 10 && Y < WY + PH + 10) { st.tsun = t; s.dust(x, y, 10); s.sound('found'); return true; }
    return false;
  }
});

export const ACTS: Act<any>[] = [morning];
