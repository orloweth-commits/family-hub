/**
 * (0.38.53) The Doodle page's kit: its colours, its pens and how each one lays paint down, its papers, and its stamps.
 * Pure drawing functions (a context in, pixels out), so the pad, Watch it and the little previews on the buttons all
 * draw with exactly the same code, and a stroke redrawn by undo lands where it was (every "random" is seeded).
 */

/** a steady "random" for a stroke's n-th piece */
export const rnd = (n: number, k: number): number => { const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

/** Twenty colours across the top of the easel: the paintbox, then three skin tones for drawing people. */
export const COLOURS: [string, string][] = [
  ['#1d1d1f', 'Black'], ['#8e8e93', 'Grey'], ['#ffffff', 'White'], ['#e63946', 'Red'], ['#ff70a6', 'Pink'], ['#ffb3c6', 'Light pink'],
  ['#f77f00', 'Orange'], ['#fcbf49', 'Yellow'], ['#fff275', 'Lemon'], ['#80ed99', 'Mint'], ['#38b000', 'Green'], ['#2d6a4f', 'Forest green'],
  ['#2a9d8f', 'Teal'], ['#4cc9f0', 'Sky blue'], ['#118ab2', 'Blue'], ['#3a0ca3', 'Navy'], ['#7b2cbf', 'Purple'], ['#c8a2ff', 'Lavender'],
  ['#8d5a3b', 'Brown'], ['#f1c27d', 'Peach'],
];

export type PenId = 'marker' | 'crayon' | 'paint' | 'spray' | 'ribbon' | 'dots' | 'bubbles' | 'fur' | 'confetti' | 'rainbow' | 'glow' | 'sparkle';
/** The pens, in the order they sit on the rail: [id, spoken name, uses the chosen colour]. */
export const PENS: [PenId, string, boolean][] = [
  ['marker', 'Felt pen', true], ['crayon', 'Crayon', true], ['paint', 'Paintbrush', true], ['spray', 'Spray can', true],
  ['ribbon', 'Ribbon pen', true], ['dots', 'Dotty pen', true], ['bubbles', 'Bubble pen', true], ['fur', 'Fluffy pen', true],
  ['confetti', 'Confetti pen', false], ['rainbow', 'Rainbow', false], ['glow', 'Glow pen', false], ['sparkle', 'Sparkle pen', false],
];

/** the glow pen's colours, one per stroke in turn: neon that sings on the dark papers and still reads on white */
export const GLOWS = ['#ff2bd6', '#00e5ff', '#7cff4f', '#ffd600', '#ff7a00', '#a46bff'];
/** the sparkle pen's stars: gold first, then the bright ones (no white: it vanishes on paper) */
export const SPARKS = ['#f5b301', '#ff4fa3', '#22c3ee', '#8b5cf6', '#f97316'];
const CONFETTI = ['#e63946', '#f77f00', '#fcbf49', '#38b000', '#4cc9f0', '#7b2cbf', '#ff70a6'];

export interface PenStroke { pen?: PenId; ink: string; size: number; erase: boolean; hue: number; seed?: number; acc?: number; count?: number }

/** How far apart a spaced pen puts its marks (device pixels); 0 for a pen that draws a continuous line. */
const spacing = (st: PenStroke, dpr: number): number => {
  switch (st.pen) {
    case 'dots': return st.size * dpr * 1.9 + 3 * dpr;
    case 'bubbles': return st.size * dpr * 1.6 + 10 * dpr;
    case 'fur': return 2.2 * dpr;
    case 'paint': return Math.max(1.5 * dpr, st.size * dpr * 0.16);
    case 'confetti': return st.size * dpr * 0.9 + 6 * dpr;
    default: return 0;
  }
};

/**
 * Where along a segment a spaced pen puts its marks: [fraction along, the mark's number in the stroke].
 * Keeps a running distance on the stroke; the first piece (n = 1) starts it again, so a redraw places every mark the same.
 */
export const ticks = (st: PenStroke, ax: number, ay: number, bx: number, by: number, n: number, dpr: number): [number, number][] => {
  const gap = spacing(st, dpr); if (!gap || st.erase) return [];
  if (n === 1) { st.acc = 0; st.count = 0; return [[0, 0]]; }
  const len = Math.hypot(bx - ax, by - ay), out: [number, number][] = [];
  // acc: how far the pen has gone since its last mark; what is left over carries into the next piece
  let d = gap - (st.acc ?? 0);
  if (d > len) { st.acc = (st.acc ?? 0) + len; return out; }
  while (d <= len) { st.count = (st.count ?? 0) + 1; out.push([len ? d / len : 0, st.count]); d += gap; }
  st.acc = len - (d - gap);
  return out;
};

const line = (ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number): void => { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx + 0.01, by); ctx.stroke(); };
const star = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, pts = 4, inner = 0.28): void => {
  ctx.beginPath(); for (let i = 0; i < pts * 2; i++) { const a = (i * Math.PI) / pts - Math.PI / 2, rr = i % 2 ? r * inner : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
};

/**
 * One piece of a stroke, a to b, in its pen. `n` counts the stroke's pieces from 1; `marks` are where a spaced pen puts its
 * marks along this piece (from `ticks`, worked out once for the stroke so a mirrored copy gets the very same marks).
 * Returns the rainbow's hue, so the next stroke carries on from it.
 */
export const paintSeg = (ctx: CanvasRenderingContext2D, st: PenStroke, ax: number, ay: number, bx: number, by: number, pressure: number, n: number, marks: [number, number][], dpr: number): number | undefined => {
  const p = pressure > 0 && pressure !== 0.5 ? 0.6 + pressure : 1, seed = st.seed ?? 0;
  ctx.save();
  ctx.globalCompositeOperation = st.erase ? 'destination-out' : 'source-over';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const lw = (st.erase ? st.size * 2.4 : st.size) * dpr * p;
  ctx.lineWidth = lw; ctx.strokeStyle = st.ink; ctx.fillStyle = st.ink;
  const at = (t: number): [number, number] => [ax + (bx - ax) * t, ay + (by - ay) * t];
  let hue: number | undefined;
  if (st.erase) { ctx.strokeStyle = '#000'; line(ctx, ax, ay, bx, by); ctx.restore(); return undefined; }
  switch (st.pen ?? 'marker') {
    case 'glow': {
      // neon: a soft glow in the stroke's colour, then a bright core
      const col = GLOWS[st.hue % GLOWS.length];
      ctx.shadowColor = col; ctx.shadowBlur = Math.max(8, lw * 1.3); ctx.strokeStyle = col; line(ctx, ax, ay, bx, by);
      ctx.shadowBlur = 0; ctx.lineWidth = Math.max(1.5, lw * 0.38); ctx.strokeStyle = 'rgba(255,255,255,.92)'; line(ctx, ax, ay, bx, by);
      break; }
    case 'sparkle': {
      // a thin gold trail, and every few pieces a little four-point star beside it
      ctx.lineWidth = Math.max(1.5, lw * 0.3); ctx.strokeStyle = '#e8a800'; line(ctx, ax, ay, bx, by);
      if (n % 3 === 1) {
        const r = (st.size * 0.55 + 4) * dpr * (0.6 + rnd(n, 1) * 0.8), off = st.size * dpr * 1.4;
        ctx.fillStyle = SPARKS[Math.floor(rnd(n, 4) * SPARKS.length)];
        star(ctx, bx + (rnd(n, 2) - 0.5) * off * 2, by + (rnd(n, 3) - 0.5) * off * 2, r);
      }
      break; }
    case 'rainbow': {
      const h = (st.hue + n * 4) % 360; hue = h; ctx.strokeStyle = `hsl(${h} 90% 55%)`; line(ctx, ax, ay, bx, by); break; }
    case 'crayon': {
      // wax: three thin passes, each a little off the line, so the paper shows through
      ctx.globalAlpha = 0.55; ctx.lineWidth = Math.max(1.2, lw * 0.42);
      for (let k = 0; k < 3; k++) { const ox = (rnd(n + seed, 10 + k) - 0.5) * lw * 0.7, oy = (rnd(n + seed, 20 + k) - 0.5) * lw * 0.7; line(ctx, ax + ox, ay + oy, bx + ox, by + oy); }
      ctx.globalAlpha = 0.35; const len = Math.hypot(bx - ax, by - ay), grains = Math.ceil(len / (2 * dpr)) + 1;
      for (let i = 0; i < grains; i++) { const [x, y] = at(rnd(n * 7 + i, 30)); const r = lw * 0.55; ctx.fillRect(x + (rnd(n * 7 + i, 31) - 0.5) * r * 2, y + (rnd(n * 7 + i, 32) - 0.5) * r * 2, dpr * 1.2, dpr * 1.2); }
      break; }
    case 'paint':
      // a wet brush: soft round dabs close together, see-through, so the colour pools where strokes cross
      for (const [t] of marks) {
        const [x, y] = at(t), r = lw * 0.95 + dpr, g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, st.ink); g.addColorStop(0.55, st.ink); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.09; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'spray': {
      const len = Math.hypot(bx - ax, by - ay), count = Math.min(90, Math.ceil((len / (2.5 * dpr) + 1) * (3 + st.size / 3))), R = lw * 1.6 + 4 * dpr;
      for (let i = 0; i < count; i++) {
        const k = n * 131 + i + seed, a = rnd(k, 7) * Math.PI * 2, r = Math.sqrt(rnd(k, 8)) * R, [x, y] = at(rnd(k, 9));
        const d = dpr * (0.8 + rnd(k, 6) * 0.9); ctx.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, d, d);
      }
      break; }
    case 'ribbon': {
      // a calligraphy nib held at an angle: thick one way, thin the other
      const v = lw * 0.85, vx = Math.cos(-Math.PI / 4) * v, vy = Math.sin(-Math.PI / 4) * v;
      ctx.beginPath(); ctx.moveTo(ax + vx, ay + vy); ctx.lineTo(bx + vx, by + vy); ctx.lineTo(bx - vx, by - vy); ctx.lineTo(ax - vx, ay - vy); ctx.closePath(); ctx.fill();
      ctx.lineWidth = dpr; line(ctx, ax + vx, ay + vy, ax - vx, ay - vy);
      break; }
    case 'dots':
      for (const [t] of marks) { const [x, y] = at(t); ctx.beginPath(); ctx.arc(x, y, Math.max(1.5 * dpr, lw * 0.6), 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'bubbles':
      for (const [t, i] of marks) {
        const [x, y] = at(t), k = i + seed * 3, r = (st.size * 0.7 + 6) * dpr * (0.5 + rnd(k, 40) * 0.9), ox = (rnd(k, 41) - 0.5) * r * 1.6, oy = (rnd(k, 42) - 0.5) * r * 1.6;
        ctx.lineWidth = Math.max(1.5 * dpr, r * 0.14); ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.18; ctx.fill();
        ctx.globalAlpha = 0.95; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(1, r * 0.12); ctx.beginPath(); ctx.arc(x + ox, y + oy, r * 0.62, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke(); ctx.strokeStyle = st.ink;
      }
      break;
    case 'fur': {
      // short hairs leaning off the line, every way: grass, fur, a hedgehog
      const dir = Math.atan2(by - ay, bx - ax);
      ctx.lineWidth = Math.max(1, dpr * (0.8 + st.size / 14));
      for (const [t, i] of marks) {
        const [x, y] = at(t), k = i + seed * 5, a = dir + (rnd(k, 50) > 0.5 ? 1 : -1) * (Math.PI / 2) + (rnd(k, 51) - 0.5) * 0.9, l = (st.size * 1.1 + 5) * dpr * (0.5 + rnd(k, 52) * 0.7);
        line(ctx, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l);
      }
      break; }
    case 'confetti':
      for (const [t, i] of marks) {
        const [x, y] = at(t), k = i + seed * 7, s = (st.size * 0.5 + 4) * dpr * (0.6 + rnd(k, 60) * 0.8);
        ctx.save(); ctx.translate(x + (rnd(k, 61) - 0.5) * lw * 2, y + (rnd(k, 62) - 0.5) * lw * 2); ctx.rotate(rnd(k, 63) * Math.PI);
        ctx.fillStyle = CONFETTI[Math.floor(rnd(k, 64) * CONFETTI.length)];
        if (rnd(k, 65) > 0.7) { ctx.beginPath(); ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2); ctx.fill(); } else ctx.fillRect(-s / 2, -s / 5, s, s / 2.5);
        ctx.restore();
      }
      break;
    default: line(ctx, ax, ay, bx, by);
  }
  ctx.restore();
  return hue;
};

/** The paint pot's colour for a pen that has none of its own choosing. */
export const potInk = (pen: PenId, ink: string, n: number): string => {
  if (pen === 'rainbow' || pen === 'confetti') return ['#e63946', '#f77f00', '#fcbf49', '#2a9d8f', '#118ab2', '#7b2cbf'][n % 6];
  if (pen === 'glow') return GLOWS[n % GLOWS.length];
  if (pen === 'sparkle') return SPARKS[0];
  return ink;
};

export type PaperId = 'paper' | 'chalk' | 'night' | 'space' | 'sea' | 'sky' | 'sunset' | 'dots' | 'squares' | 'lined' | 'kraft' | 'black';
/** The papers: [id, name, dark (white chalk to start, light outlines), base colour]. */
export const PAPERS: [PaperId, string, boolean, string][] = [
  ['paper', 'White paper', false, '#fffdf7'], ['chalk', 'Chalkboard', true, '#23332b'], ['dots', 'Dotty paper', false, '#fffdf7'], ['squares', 'Squared paper', false, '#fbfdff'],
  ['lined', 'Lined paper', false, '#fffef9'], ['kraft', 'Brown paper', false, '#c9a37b'], ['sky', 'Sunny day', false, '#bfe6f7'], ['sea', 'Under the sea', true, '#0a6fb0'],
  ['night', 'Night sky', true, '#12284f'], ['space', 'Outer space', true, '#05060f'], ['sunset', 'Sunset', true, '#7a2d8f'], ['black', 'Black', true, '#0b0b0f'],
];
export const paperOf = (id: string): [PaperId, string, boolean, string] => PAPERS.find((p) => p[0] === id) ?? PAPERS[0];

/** Draw a paper to fill w by h (device pixels). Everything placed on it is seeded, so it looks the same each time. */
export const drawPaper = (ctx: CanvasRenderingContext2D, w: number, h: number, id: string): void => {
  const [, , , base] = paperOf(id), s = Math.max(0.5, Math.min(w, h) / 600);
  ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, w, h); ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  const grad = (stops: [number, string][], y0 = 0, y1 = h): void => { const g = ctx.createLinearGradient(0, y0, 0, y1); for (const [o, c] of stops) g.addColorStop(o, c); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); };
  const stars = (n: number, max: number): void => { for (let i = 0; i < n; i++) { const x = rnd(i, 1) * w, y = rnd(i, 2) * h, r = (0.5 + rnd(i, 3) * max) * s; ctx.globalAlpha = 0.45 + rnd(i, 4) * 0.55; ctx.fillStyle = rnd(i, 5) > 0.85 ? '#ffe9a8' : '#ffffff'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; };
  const circle = (x: number, y: number, r: number, fill: string | CanvasGradient): void => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  switch (id) {
    case 'chalk': for (let i = 0; i < 14; i++) { const g = ctx.createRadialGradient(rnd(i, 7) * w, rnd(i, 8) * h, 0, rnd(i, 7) * w, rnd(i, 8) * h, 160 * s); g.addColorStop(0, 'rgba(255,255,255,.045)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); } break;
    case 'dots': ctx.fillStyle = '#d3cdbf'; for (let y = 22 * s; y < h; y += 28 * s) for (let x = 22 * s; x < w; x += 28 * s) { ctx.beginPath(); ctx.arc(x, y, 1.8 * s, 0, Math.PI * 2); ctx.fill(); } break;
    case 'squares': for (let i = 0, x = 0; x < w; x += 24 * s, i++) { ctx.fillStyle = i % 5 ? '#d9e8f5' : '#b5d0ea'; ctx.fillRect(x, 0, Math.max(1, s), h); }
      for (let i = 0, y = 0; y < h; y += 24 * s, i++) { ctx.fillStyle = i % 5 ? '#d9e8f5' : '#b5d0ea'; ctx.fillRect(0, y, w, Math.max(1, s)); } break;
    case 'lined': ctx.fillStyle = '#bcd4ea'; for (let y = 60 * s; y < h; y += 36 * s) ctx.fillRect(0, y, w, Math.max(1, 1.4 * s)); ctx.fillStyle = '#f28b82'; ctx.fillRect(72 * s, 0, Math.max(1, 1.6 * s), h); break;
    case 'kraft': for (let i = 0; i < 900; i++) { const x = rnd(i, 11) * w, y = rnd(i, 12) * h, a = rnd(i, 13) * Math.PI, l = (4 + rnd(i, 14) * 10) * s; ctx.strokeStyle = rnd(i, 15) > 0.5 ? 'rgba(90,60,30,.16)' : 'rgba(255,240,220,.14)'; ctx.lineWidth = Math.max(1, s); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); } break;
    case 'sky': {
      grad([[0, '#7cc6f2'], [0.7, '#dff3fc']]);
      const sx = w * 0.12, sy = h * 0.18, glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 120 * s); glow.addColorStop(0, 'rgba(255,230,120,.8)'); glow.addColorStop(1, 'rgba(255,230,120,0)'); ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      circle(sx, sy, 48 * s, '#ffd166');
      for (const [cx, cy, k] of [[0.62, 0.16, 1], [0.84, 0.3, 0.75], [0.38, 0.34, 0.6]] as const) { ctx.globalAlpha = 0.95; for (const [dx, dy, r] of [[-40, 6, 30], [0, -10, 40], [40, 6, 30], [0, 14, 30]]) circle(w * cx + dx * s * k, h * cy + dy * s * k, r * s * k, '#ffffff'); ctx.globalAlpha = 1; }
      ctx.fillStyle = '#8fd16f'; ctx.beginPath(); ctx.moveTo(0, h * 0.82); ctx.quadraticCurveTo(w * 0.3, h * 0.72, w * 0.6, h * 0.82); ctx.quadraticCurveTo(w * 0.8, h * 0.88, w, h * 0.78); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
      ctx.fillStyle = '#68b34a'; ctx.beginPath(); ctx.moveTo(0, h * 0.9); ctx.quadraticCurveTo(w * 0.5, h * 0.82, w, h * 0.92); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
      break; }
    case 'sea': {
      grad([[0, '#48cae4'], [0.55, '#0a6fb0'], [1, '#03396c']]);
      ctx.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); const x = (0.1 + i * 0.2) * w; ctx.moveTo(x, 0); ctx.lineTo(x + 60 * s, 0); ctx.lineTo(x + 180 * s, h * 0.7); ctx.lineTo(x + 100 * s, h * 0.7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = Math.max(1, 1.5 * s); for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.arc(rnd(i, 21) * w, rnd(i, 22) * h * 0.75, (3 + rnd(i, 23) * 8) * s, 0, Math.PI * 2); ctx.stroke(); }
      for (let i = 0; i < 7; i++) {
        const x = (0.05 + rnd(i, 24) * 0.9) * w, t = h * (0.16 + rnd(i, 25) * 0.22), sway = (14 + rnd(i, 26) * 10) * s;
        ctx.strokeStyle = i % 2 ? '#2d9a5b' : '#3fbf6e'; ctx.lineWidth = (8 + rnd(i, 27) * 6) * s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, h); for (let k = 1; k <= 4; k++) ctx.quadraticCurveTo(x + (k % 2 ? sway : -sway) * 2, h - (t * (k - 0.5)) / 4, x, h - (t * k) / 4); ctx.stroke();
      }
      ctx.fillStyle = '#f2d398'; ctx.beginPath(); ctx.moveTo(0, h * 0.9); ctx.quadraticCurveTo(w * 0.35, h * 0.84, w * 0.7, h * 0.9); ctx.quadraticCurveTo(w * 0.88, h * 0.93, w, h * 0.88); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
      break; }
    case 'night': {
      grad([[0, '#0b1d3a'], [1, '#26467f']]); stars(160, 1.4);
      const mx = w * 0.86, my = h * 0.18, r = 46 * s, g = ctx.createRadialGradient(mx, my, 0, mx, my, r * 2.4); g.addColorStop(0, 'rgba(255,246,194,.35)'); g.addColorStop(1, 'rgba(255,246,194,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      circle(mx, my, r, '#fff6c2'); circle(mx + r * 0.42, my - r * 0.22, r * 0.9, '#0f2245');
      ctx.fillStyle = '#081428'; ctx.beginPath(); ctx.moveTo(0, h * 0.9); for (let i = 0; i <= 12; i++) ctx.lineTo((i / 12) * w, h * (0.86 + rnd(i, 30) * 0.06)); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
      break; }
    case 'space': {
      stars(260, 1.6);
      const px = w * 0.16, py = h * 0.78, pr = 70 * s, g = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr); g.addColorStop(0, '#ffcf8a'); g.addColorStop(1, '#d9601f');
      ctx.strokeStyle = 'rgba(255,220,170,.75)'; ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.ellipse(px, py, pr * 1.7, pr * 0.45, -0.3, Math.PI, Math.PI * 2); ctx.stroke();
      circle(px, py, pr, g);
      ctx.beginPath(); ctx.ellipse(px, py, pr * 1.7, pr * 0.45, -0.3, 0, Math.PI); ctx.stroke();
      const qx = w * 0.82, qy = h * 0.22, q = ctx.createRadialGradient(qx - 8 * s, qy - 8 * s, 2, qx, qy, 26 * s); q.addColorStop(0, '#9be7ff'); q.addColorStop(1, '#3a56d4'); circle(qx, qy, 26 * s, q);
      break; }
    case 'sunset': {
      grad([[0, '#3a0ca3'], [0.45, '#b5179e'], [0.72, '#f77f00'], [1, '#ffd166']]);
      const sx = w * 0.5, sy = h * 0.78, g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 110 * s); g.addColorStop(0, '#fff1a8'); g.addColorStop(0.55, '#ffd166'); g.addColorStop(1, 'rgba(255,209,102,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(40,10,70,.82)'; ctx.fillRect(0, h * 0.82, w, h * 0.18);
      ctx.fillStyle = 'rgba(255,214,120,.55)'; for (let i = 0; i < 7; i++) ctx.fillRect(sx - (60 - i * 7) * s, h * (0.84 + i * 0.022), (120 - i * 14) * s, Math.max(1, 2 * s));
      stars(30, 1);
      break; }
    default: break;
  }
  ctx.restore();
};

/** Stamps: [what is stamped, its spoken name]. 'clarinet' has no emoji, so it is drawn. The family's own first, then the rest. */
export const STAMPS: [string, string][] = [
  ['🦖', 'Dinosaur'], ['🐉', 'Dragon'], ['🚚', 'Truck'], ['⭐', 'Star'], ['❤️', 'Heart'], ['🌈', 'Rainbow'], ['🚀', 'Rocket'],
  ['🏄', 'Surfer'], ['🎺', 'Trumpet'], ['clarinet', 'Clarinet'], ['🛴', 'Scooter'], ['🎾', 'Tennis ball'], ['🏊', 'Swimmer'], ['📖', 'Book'], ['😎', 'Sunnies'],
  ['🦕', 'Long-neck dinosaur'], ['🦈', 'Shark'], ['🐙', 'Octopus'], ['🐠', 'Fish'], ['🐢', 'Turtle'], ['🦄', 'Unicorn'], ['🐶', 'Puppy'], ['🐱', 'Kitten'],
  ['🦘', 'Kangaroo'], ['🐨', 'Koala'], ['🦋', 'Butterfly'], ['🐝', 'Bee'], ['🌸', 'Flower'], ['🌻', 'Sunflower'], ['🌳', 'Tree'], ['🍄', 'Mushroom'],
  ['☀️', 'Sun'], ['🌙', 'Moon'], ['☁️', 'Cloud'], ['⚡', 'Lightning'], ['🪐', 'Planet'], ['👽', 'Alien'], ['🛸', 'Flying saucer'],
  ['🚒', 'Fire engine'], ['🚜', 'Tractor'], ['🚂', 'Train'], ['🚁', 'Helicopter'], ['🏰', 'Castle'], ['👑', 'Crown'], ['🏴‍☠️', 'Pirate flag'],
  ['⚽', 'Football'], ['🏏', 'Cricket'], ['🎈', 'Balloon'], ['🎂', 'Birthday cake'], ['🍕', 'Pizza'], ['🍦', 'Ice cream'], ['🍉', 'Watermelon'],
];
