import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * Christmas Day and Boxing Day: find the elf.
 * One of Santa's elves has stayed behind and hides all day. Now and then he peeks out from an edge of the screen (or from behind the row of buttons at the foot):
 * the tip of his hat and its bell, a wiggle, his eyes, a look each way, and down again. Touch him while any of him shows and he is found:
 * out he springs, turns right over in the air, bows and scampers off, and a gold star joins the day's row.
 * The third find, the fifth and every tenth have something of their own. He draws nothing at all while he hides.
 * He is a puppet of separate drawings; one unit is one px at 1920 x 1080 (times Z), 0, 0 is the ground between his feet, and his ground is the edge he hides behind.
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
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const num = (v: unknown): v is number => typeof v === 'number' && isFinite(v);

/* ---------------- drawing ---------------- */
/** every save is counted, so that a slip in the middle of a frame can be put right and never leaves the canvas out of step */
let depth = 0;
const sv = (g: G): void => { g.save(); depth++; };
const rs = (g: G): void => { g.restore(); depth--; };
interface Part { id: string; x: number; y: number; w: number; h: number; svg: string }
const part = (id: string, x: number, y: number, w: number, h: number, svg: string): Part => ({ id: `hd-${id}`, x, y, w, h, svg });
const put = (s: Stage, p: Part, x = 0, y = 0, r = 0, sx = 1, sy = sx): void => {
  const i = s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); if (!i) return;
  const g = s.g; sv(g); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); g.drawImage(i, p.x, p.y, p.w, p.h); rs(g);
};
const warm = (s: Stage, ps: readonly Part[]): void => { for (const p of ps) s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); };
/** everything `f` draws hangs from a joint at x, y */
const at = (g: G, x: number, y: number, r: number, f: () => void, sx = 1, sy = sx): void => { sv(g); g.translate(x, y); if (r) g.rotate(r); if (sx !== 1 || sy !== 1) g.scale(sx, sy); f(); rs(g); };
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
const starPath = (g: G, x: number, y: number, r: number, rot = 0, inner = 0.5): void => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - PI / 2 + (i * PI) / 5, l = i % 2 ? r * inner : r; g.lineTo(x + cos(a) * l, y + sin(a) * l); } g.closePath(); };
/** a gold star of the tally: a light rim, so it reads on a dark page and a light one */
const goldStar = (g: G, x: number, y: number, r: number, rot: number): void => {
  if (r < 0.5) return; g.lineJoin = 'round'; starPath(g, x, y, r, rot); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = max(3, r * 0.5); g.stroke(); g.fillStyle = '#ffd23f'; g.fill(); g.strokeStyle = '#8a5a00'; g.lineWidth = max(1.3, r * 0.15); g.stroke();
  g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(x - r * 0.2, y - r * 0.2, r * 0.17, 0, TAU); g.fill();
};

/* ---------------- sparks and stars: throwaway bits, in screen px over k ---------------- */
const SPARK = 0, STAR = 1;
interface Fx { k: number; x: number; y: number; vx: number; vy: number; a: number; life: number; r: number; c: string; rot: number; vr: number }
const GOLD = ['#ffc21a', '#ffdf6b', '#ff9f1a', '#fff3b8'], BRIGHT = ['#ffd23f', '#ffd23f', '#ff6fb1', '#7fd6ff', '#9be37a', '#fff3b8'];
const fx = (to: Fx[], k: number, x: number, y: number, n: number, speed: number, cols: readonly string[], o: { dir?: number; fan?: number; life?: number; r?: number; cap?: number } = {}): void => {
  for (let i = 0; i < n && to.length < (o.cap ?? 150); i++) { const a = (o.dir ?? -PI / 2) + rnd(-1, 1) * (o.fan ?? PI), v = speed * rnd(0.35, 1);
    to.push({ k, x, y, vx: cos(a) * v, vy: sin(a) * v, a: 0, life: (o.life ?? 0.8) * rnd(0.7, 1.15), r: (o.r ?? 6) * rnd(0.7, 1.25), c: cols[floor(Math.random() * cols.length)] ?? '#ffd23f', rot: rnd(0, TAU), vr: rnd(-6, 6) }); }
};
const drawFx = (g: G, list: Fx[], dt: number): void => {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]; p.a += dt; if (p.a >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
    const u = p.a / p.life;
    if (p.k === SPARK) { const d = exp(-2.4 * dt); p.vx *= d; p.vy = p.vy * d + 240 * dt; } else { const d = exp(-0.9 * dt); p.vx *= d; p.vy = p.vy * d + 560 * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; g.fillStyle = p.c;
    if (p.k === SPARK) { g.globalAlpha = min(1, (1 - u) * 2.2); twinkle(g, p.x, p.y, p.r * (1.15 - u * 0.6)); }
    else { g.globalAlpha = min(1, (1 - u) * 3); starPath(g, p.x, p.y, p.r, p.rot); g.fill(); g.strokeStyle = 'rgba(120,70,0,.5)'; g.lineWidth = 1.2; g.stroke(); }
  }
  g.globalAlpha = 1;
};

/* ---------------- a place clear of everything on the page that can be pressed (as play.ts has it) ---------------- */
const PRESS = 'button, a, input, textarea, select, [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"], [role="slider"], .tap';
/** would a press at x, y (the layer's px) do something on the page under it? The page gets every touch as well as the act. null: it cannot be told */
const pressAt = (s: Stage, x: number, y: number): boolean | null => {
  try {
    const host = (s.g.canvas.getRootNode() as ShadowRoot).host as Element | undefined, top = (host?.getRootNode() ?? null) as Document | ShadowRoot | null; if (!host || !top || typeof top.elementFromPoint !== 'function') return null;
    const r = host.getBoundingClientRect(), cx = r.left + x, cy = r.top + y, card = (top as ShadowRoot).host ?? null; let e: Element | null = top.elementFromPoint(cx, cy);
    for (let i = 0; e?.shadowRoot && i < 6; i++) { const inner: Element | null = e.shadowRoot.elementFromPoint(cx, cy); if (!inner || inner === e) break; e = inner; }
    for (let i = 0; e && e !== card && i < 60; i++) { if (e.matches(PRESS)) return true; e = e.parentElement ?? ((e.getRootNode() as ShadowRoot).host as Element | undefined) ?? null; }
    return false;
  } catch { return null; }
};
/** nothing to press anywhere under the box */
const boxClear = (s: Stage, x0: number, y0: number, x1: number, y1: number, step = 32): boolean => {
  const nx = max(2, Math.ceil((x1 - x0) / (step * s.k)) + 1), ny = max(2, Math.ceil((y1 - y0) / (step * s.k)) + 1);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (pressAt(s, x0 + ((x1 - x0) * i) / (nx - 1), y0 + ((y1 - y0) * j) / (ny - 1))) return false;
  return true;
};

/* ================================================================== *
 * The cast: the elf who hides (in green), and the six who come for the grand wave, each in a suit of their own
 * ================================================================== */
const SK1 = '#f7c9a4', SK2 = '#b8794f', RIM = 'stroke="#fff" stroke-opacity=".55" stroke-linejoin="round" fill="none"';
/** a suit: its colour, the dark and the light of it, and the hat band's colour and dark */
const SUIT: readonly (readonly [string, string, string, string, string])[] = [
  ['#1fae6a', '#0d7444', '#55d596', '#e63946', '#9c1f2b'], ['#e63946', '#9c1f2b', '#ff8f99', '#ffd23f', '#a8720c'], ['#3f8cff', '#1c56bd', '#9cc4ff', '#ffd23f', '#a8720c'], ['#b04dff', '#7b1fb8', '#d9a8ff', '#ffd23f', '#a8720c'],
  ['#ff9f1a', '#b96a00', '#ffd08a', '#e63946', '#9c1f2b'], ['#19b7b0', '#0c7d78', '#8fe6e1', '#e63946', '#9c1f2b'], ['#ff6fb1', '#c23a80', '#ffc0dd', '#ffd23f', '#a8720c'],
];
/** the tunic, on the ground between his feet: a zigzag hem, a belt and a collar */
const TUNIC = 'M-15 -55 C-22 -44 -25 -30 -26 -19 l5.200 5 5.200 -5 5.200 5 5.200 -5 5.200 5 5.200 -5 5.200 5 5.200 -5 5.200 5 5.200 -5 C25 -30 22 -44 15 -55 C6 -59 -6 -59 -15 -55Z';
const BODY = SUIT.map(([c, d, , b, bd], i) => part(`body${i}`, -30, -63, 60, 53, `<path d="${TUNIC}" ${RIM} stroke-width="5"/><path d="${TUNIC}" fill="${c}" stroke="${d}" stroke-width="1.800" stroke-linejoin="round"/><path d="M-23.800 -34 C-10 -30 10 -30 23.800 -34 L24.800 -27.500 C10 -23.500 -10 -23.500 -24.800 -27.500Z" fill="#2b2730"/><rect x="-5" y="-32.500" width="10" height="8.400" rx="1.600" fill="#ffd23f" stroke="#a8720c" stroke-width="1.200"/><rect x="-2" y="-30" width="4" height="3.400" fill="#2b2730"/><path d="M-17 -55 L-9.500 -43.500 L0 -52 L9.500 -43.500 L17 -55 C8 -60 -8 -60 -17 -55Z" fill="${b}" stroke="${bd}" stroke-width="1.500" stroke-linejoin="round"/><circle cx="0" cy="-41" r="2.700" fill="#ffd23f" stroke="#a8720c" stroke-width="1"/>`));
const HAT_D = 'M-28 -18 C-25 -40 -11 -56 10 -60 C13 -48 21 -34 28 -18 C12 -26 -12 -26 -28 -18Z';
const HAT = SUIT.map(([c, d, l, b, bd], i) => part(`hat${i}`, -36, -64, 72, 56, `<path d="${HAT_D}" ${RIM} stroke-width="5"/><path d="${HAT_D}" fill="${c}" stroke="${d}" stroke-width="1.800" stroke-linejoin="round"/><path d="M-17 -34 C-12 -44 -4 -51 4 -54" stroke="${l}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M-31 -20 C-15 -29 15 -29 31 -20 L32 -10 C15 -19 -15 -19 -32 -10Z" fill="${b}" stroke="${bd}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-22 -19 l5 5 5 -7 6 6 6 -6 6 6 6 -7 5 6" stroke="#fff" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/>`));
const TIP_D = 'M-3 6 C3 -8 20 -9 26 4 C28 9 24 13 20 11 C15 3 7 3 3 10Z';
const TIP = SUIT.map(([c, d], i) => part(`tip${i}`, -10, -14, 46, 38, `<path d="${TIP_D}" ${RIM} stroke-width="5"/><circle cx="23" cy="13" r="7.600" fill="#fff" opacity=".55"/><path d="${TIP_D}" fill="${c}" stroke="${d}" stroke-width="1.800" stroke-linejoin="round"/><circle cx="23" cy="13" r="6" fill="#ffd23f" stroke="#a8720c" stroke-width="1.400"/><path d="M19 14 H27" stroke="#a8720c" stroke-width="1.400" stroke-linecap="round"/><circle cx="21.500" cy="10.500" r="1.500" fill="#fff8d6"/>`));
const HEAD = part('head', -50, -36, 100, 62, `<ellipse cx="0" cy="-5" rx="29.500" ry="27.500" ${RIM} stroke-width="3"/><path d="M-25 -9 C-37 -20 -44 -21 -46 -18 C-43 -6 -36 1 -25 3Z" ${RIM} stroke-width="5"/><path d="M25 -9 C37 -20 44 -21 46 -18 C43 -6 36 1 25 3Z" ${RIM} stroke-width="5"/><path d="M-25 -9 C-37 -20 -44 -21 -46 -18 C-43 -6 -36 1 -25 3Z" fill="${SK1}" stroke="${SK2}" stroke-width="1.600" stroke-linejoin="round"/><path d="M25 -9 C37 -20 44 -21 46 -18 C43 -6 36 1 25 3Z" fill="${SK1}" stroke="${SK2}" stroke-width="1.600" stroke-linejoin="round"/><path d="M-29 -11 C-36 -15 -40 -16 -42 -15" stroke="#eaa989" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M29 -11 C36 -15 40 -16 42 -15" stroke="#eaa989" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-5" rx="28" ry="26" fill="${SK1}" stroke="${SK2}" stroke-width="1.600"/><path d="M-22 -19 C-14 -13 -6 -22 0 -15 C6 -22 14 -13 22 -19 L20 -30 L-20 -30Z" fill="#c8763a"/><circle cx="-17" cy="5" r="6" fill="#ff8f7a" opacity=".5"/><circle cx="17" cy="5" r="6" fill="#ff8f7a" opacity=".5"/><ellipse cx="0" cy="1" rx="4.400" ry="3.600" fill="#f0a57f"/>`);
const HAND = part('hand', -11, -11, 22, 22, `<circle r="8.500" fill="${SK1}" stroke="${SK2}" stroke-width="1.600"/><path d="M-5 -3 C-2 -6 3 -6 6 -3" stroke="#fde3cc" stroke-width="2" fill="none" stroke-linecap="round"/>`);
/** a curly-toed shoe with a bell, about its ankle, pointing right */
const SHOE = part('shoe', -11, -14, 34, 22, `<path d="M-7 4 C-9 -3 -4 -7 1 -6 C6 -5 9 -1 13 -1 C16 -1 17 -4 16 -7 C20 -5 21 2 16 4Z" fill="#e63946" stroke="#8f1426" stroke-width="1.600" stroke-linejoin="round"/><path d="M-4 -3 C-1 -4.500 2 -3.500 4 -2" stroke="#ff8f99" stroke-width="1.800" fill="none" stroke-linecap="round"/><circle cx="16.500" cy="-8.500" r="3" fill="#ffd23f" stroke="#a8720c" stroke-width="1"/>`);
/** a candy cane for a hobby horse: its foot at 0, 0, the crook to the right, with an eye and a ribbon */
const CANE_D = 'M0 0 V-78 C0 -99 27 -99 27 -76';
const CANE = part('cane', -14, -104, 50, 112, `<path d="${CANE_D}" fill="none" stroke="#8a97a8" stroke-width="11" stroke-linecap="round"/><path d="${CANE_D}" fill="none" stroke="#fff" stroke-width="8.600" stroke-linecap="round"/><path d="${CANE_D}" fill="none" stroke="#e63946" stroke-width="8.600" stroke-dasharray="6 7.500" stroke-dashoffset="3"/><circle cx="21.500" cy="-89" r="2.300" fill="#20130b"/><circle cx="22.200" cy="-89.800" r=".8" fill="#fff"/><path d="M0 -66 C-12 -75 -15 -60 -1 -63 C-13 -57 -9 -48 0 -62Z M0 -66 C12 -75 15 -60 1 -63 C13 -57 9 -48 0 -62Z" fill="#1fae6a" stroke="#0d7444" stroke-width="1.200" stroke-linejoin="round"/><circle cx="0" cy="-64" r="3" fill="#ffd23f" stroke="#a8720c" stroke-width="1"/>`);
const BAUB = ([['#ef3340', '#a81526'], ['#ffb91a', '#c97d00'], ['#3f8cff', '#1c56bd']] as const).map(([c, d], i) => part(`baub${i}`, -13, -16, 26, 30, `<circle r="11.600" fill="#fff" opacity=".5"/><rect x="-3.200" y="-14.500" width="6.400" height="5" rx="1.200" fill="#ffd23f" stroke="#a8720c" stroke-width="1"/><circle r="10" fill="${c}" stroke="${d}" stroke-width="1.500"/><path d="M-9.300 2 C-3 5 3 5 9.300 2" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/><path d="M-6 -3 C-4.500 -6 -2 -7.500 1 -7.500" stroke="#fff" stroke-width="2.400" fill="none" stroke-linecap="round" opacity=".85"/>`));
const ALL: readonly Part[] = [...BODY, ...HAT, ...TIP, HEAD, HAND, SHOE, CANE, ...BAUB];

/** his size, where his head hangs above his feet, and his shoulders */
const Z = 1.12, HO = -70, SHX = 17, SHY = -50;
type P2 = readonly [number, number];
interface ElfO {
  /** which suit */ c?: number;
  /** his hands, from the ground between his feet (none given: by his sides) */ hl?: P2; hr?: P2;
  /** false: no arms, or no legs */ arms?: boolean; legs?: boolean;
  /** the phase of a run, and which way (1: to his own right of the screen) */ run?: number; dir?: number;
  tilt?: number; look?: number; lookY?: number; open?: number; happy?: boolean; wink?: boolean; mouth?: number; oh?: boolean;
  /** the hat's tip, the hat lifted off his head, the hat's own turn, and the tip to the other side */ tip?: number; hatUp?: number; hatR?: number; flip?: boolean;
  bow?: number; /** his arms before his face whatever their height */ front?: boolean;
  /** something he holds: drawn over his tunic and under his arms, from his hips */ held?: () => void;
}
const elf = (s: Stage, t: number, o: ElfO): void => {
  const g = s.g, c = o.c ?? 0, su = SUIT[c] ?? SUIT[0], bow = o.bow ?? 0, d = o.dir ?? 1, look = o.look ?? 0;
  if (o.legs !== false) for (let i = 0; i < 2; i++) {
    const sd = i ? 1 : -1, run = o.run !== undefined, ph = (o.run ?? 0) + i * PI, fx0 = run ? sd * 5 + sin(ph) * 12 * d : sd * 9, fy = -4 - (run ? max(0, cos(ph)) * 9 : 0);
    g.lineCap = 'round'; g.beginPath(); g.moveTo(sd * 7, -22); g.lineTo(fx0, fy); g.strokeStyle = '#8f1426'; g.lineWidth = 9.4; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 6.6; g.stroke();
    g.lineCap = 'butt'; g.setLineDash([3.4, 4.2]); g.strokeStyle = '#e63946'; g.stroke(); g.setLineDash([]);
    put(s, SHOE, fx0, fy, 0, run ? d : sd, 1);
  }
  const hands: readonly P2[] = [o.hl ?? [-25, -27], o.hr ?? [25, -27]];
  const arm = (i: number): void => {
    const sd = i ? 1 : -1, hx = hands[i][0], hy = hands[i][1] + 20, sx = sd * SHX, sy = SHY + 20, mx = (sx + hx) / 2 + sd * 5, my = (sy + hy) / 2 + 5;
    g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(mx, my, hx, hy); g.strokeStyle = su[1]; g.lineWidth = 11.4; g.stroke(); g.strokeStyle = su[0]; g.lineWidth = 8.2; g.stroke();
    g.fillStyle = '#fff'; g.strokeStyle = '#b3c1d1'; g.lineWidth = 1.2; g.beginPath(); g.arc(mix(mx, hx, 0.78), mix(my, hy, 0.78), 5.8, 0, TAU); g.fill(); g.stroke();
    put(s, HAND, hx, hy, 0, 0.82);
  };
  const high = (i: number): boolean => o.front === true || hands[i][1] < -50;
  at(g, 0, -20, 0, () => {
    put(s, BODY[c] ?? BODY[0], 0, 20); if (o.held) o.held();
    if (o.arms !== false) for (let i = 0; i < 2; i++) if (!high(i)) arm(i);
    at(g, look * 2.2, HO + 20 + 15 * bow, o.tilt ?? 0, () => {
      put(s, HEAD); const bl = (o.open ?? 1) * blink(t, 4 + c), hp = o.happy === true || bow > 0.5, ly = o.lookY ?? 0;
      eye(g, -10 + look * 1.8, -8 + ly, 4.4, bl, 0.3 + look * 0.3, hp); eye(g, 10 + look * 1.8, -8 + ly, 4.4, o.wink ? 0.1 : bl, 0.3 + look * 0.3, hp);
      if (o.oh) { g.fillStyle = '#7a1f2b'; g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 11.5, 3.4, 4, 0, 0, TAU); g.fill(); g.stroke(); } else smile(g, 0, 9, 15, o.mouth ?? 0.2);
      at(g, 0, -(o.hatUp ?? 0), o.hatR ?? 0, () => { put(s, TIP[c] ?? TIP[0], 9, -57, (o.tip ?? 0) + bow * 0.9); put(s, HAT[c] ?? HAT[0]); }, o.flip ? -1 : 1, 1);
    });
    if (o.arms !== false) for (let i = 0; i < 2; i++) if (high(i)) arm(i);
  }, 1, 1 - 0.26 * bow);
};

/* ================================================================== *
 * Where he hides
 * ================================================================== */
/** a hiding place: 0 the foot of the screen, 1 the left edge, 2 the right edge, 3 the top (upside down), 4 behind the row of buttons at the foot of the page (a gap on the page).
 *  x, y is the point on the edge he comes out of, `rot` turns his own "up" to point into the screen; at the sides he leans in, head up, by `lean` */
interface Spot { kind: number; id: number; x: number; y: number; rot: number; lean: number }
const LEAN = 0.3, TANL = Math.tan(LEAN);
/** how far he leans just now: all of a side place's lean while he peeks, none once he stands on the edge */
let lean = 0;
const DOCK = 150;
const places = (s: Stage): Spot[] => {
  const { w, h, k } = s, out: Spot[] = [], jx = (i: number): number => cl(w * (0.08 + 0.12 * i + rnd(-0.03, 0.03)), 96 * k, w - 96 * k), jy = (i: number): number => cl(h * (0.22 + 0.13 * i + rnd(-0.03, 0.03)), 190 * k, h - (DOCK + 100) * k);
  for (let i = 0; i < 8; i++) out.push({ kind: 0, id: i, x: jx(i), y: h, rot: 0, lean: 0 }, { kind: 3, id: 48 + i, x: jx(i), y: 0, rot: PI, lean: 0 }, { kind: 4, id: 64 + i, x: jx(i), y: h - DOCK * k, rot: 0, lean: 0 });
  for (let i = 0; i < 5; i++) out.push({ kind: 1, id: 16 + i, x: 0, y: jy(i), rot: PI / 2, lean: -LEAN }, { kind: 2, id: 32 + i, x: w, y: jy(i), rot: -PI / 2, lean: LEAN });
  for (let i = out.length - 1; i > 0; i--) { const j = floor(Math.random() * (i + 1)), a = out[i]; out[i] = out[j]; out[j] = a; }
  return out;
};
/** all of the screen his head, hat and waving hand can show over at a place, with a margin */
const boxOf = (s: Stage, sp: Spot): [number, number, number, number] => {
  const a = 76 * s.k, b = 126 * s.k, e = 2 * s.k, up = 26 * s.k, { x, y } = sp; let r: [number, number, number, number];
  if (sp.kind === 1) r = [x, y - a - up, x + b, y + a]; else if (sp.kind === 2) r = [x - b, y - a - up, x, y + a]; else if (sp.kind === 3) r = [x - a, y, x + a, y + b]; else r = [x - a, y - b, x + a, y - e];
  return [max(1, r[0]), max(1, r[1]), min(s.w - 1, r[2]), min(s.h - 1, r[3])];
};
/** nothing under him there can be pressed. Where the page cannot be asked, only the screen's left, right and top edges count as clear */
const clearAt = (s: Stage, sp: Spot): boolean => {
  // at the screen's left and right edges he may lean in over the page: a touch on him is his alone there (`owns`), so nothing under him is pressed
  if (sp.kind === 1 || sp.kind === 2) return true;
  const [x0, y0, x1, y1] = boxOf(s, sp), mid = pressAt(s, (x0 + x1) / 2, (y0 + y1) / 2);
  if (mid === null) return sp.kind === 3;
  return !mid && boxClear(s, x0, y0, x1, y1, 30);
};
/** for the bench: `gap` the wait before each peek (ms), `place` the kind of hiding place to keep to (0 to 4), `n` the tally to start from, `wave` to make him wave.
 *  While it is there he writes back where his head is (`at`, screen px) and what he is doing (`phase`: 0 hidden, 1 peeking, 2 found) */
interface Hook { gap?: number; place?: number; n?: number; wave?: boolean; at?: [number, number]; phase?: number }
const hookOf = (): Hook | null => { try { const h = (globalThis as { __fhHide?: unknown }).__fhHide; return h && typeof h === 'object' ? (h as Hook) : null; } catch { return null; } };

/* ---------------- the day's tally ---------------- */
const KEY = 'fh-elf';
let mem = { d: '', n: 0 };
const today = (): string => { try { const d = new Date(), p = (v: number): string => (v < 10 ? '0' : '') + v; return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; } catch { return ''; } };
/** how many he has been found today: a new day starts from nought */
const tally = (): number => {
  const d = today();
  try { const raw = localStorage.getItem(KEY); if (raw) { const o = JSON.parse(raw) as { d?: unknown; n?: unknown } | null; if (o && o.d === d && num(o.n) && o.n >= 0) { mem = { d, n: floor(o.n) }; return mem.n; } } } catch { /* no storage: the count is kept here */ }
  if (mem.d !== d) mem = { d, n: 0 };
  return mem.n;
};
const keep = (n: number): void => { mem = { d: today(), n }; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* kept in memory */ } };

/* ================================================================== *
 * The game
 * ================================================================== */
interface Hide {
  /** 0 hidden, 1 peeking, 2 found */ phase: number; next: number; t0: number; prev: number;
  sp: Spot | null; last: number; lastKind: number; dur: number; wave: boolean;
  n: number; lastFind: number; missed: number; fx: Fx[];
  /** found: where his feet were, which treat, which way he runs and spins, the six who come, where the stars go */
  y0: number; mile: number; dir: number; spin: number; help: { x: number; c: number }[]; sx: number; sy: number; inset: number;
  /** the bell on his hat: its swing and how fast, and where his head was */ ta: number; tv: number; py: number;
}
/** the wait before the next peek */
const gap = (st: Hide, age: number, first = false): number => { const h = hookOf(); if (h && num(h.gap)) return max(0, h.gap); return first ? rnd(12000, 25000) : age - st.lastFind < 180000 ? rnd(15000, 35000) : rnd(45000, 110000); };
const pick = (s: Stage, st: Hide): Spot | null => {
  try {
    const h = hookOf(), only = h && num(h.place) ? floor(h.place) : -1, all = places(s), ok = (sp: Spot): boolean => sp.id !== st.last && clearAt(s, sp);
    if (only >= 0) return all.find((sp) => sp.kind === only && ok(sp)) ?? null;
    return all.find((sp) => sp.kind !== st.lastKind && ok(sp)) ?? all.find((sp) => sp.kind === st.lastKind && ok(sp)) ?? null;
  } catch { return null; }
};
/** a point of his own (units from the place he came out of) on the screen, in px */
const toScr = (s: Stage, sp: Spot, lx: number, ly: number): [number, number] => { const c = cos(sp.rot + lean), sn = sin(sp.rot + lean), z = s.k * Z; return [sp.x + (lx * c - ly * sn) * z, sp.y + (lx * sn + ly * c) * z]; };
/** the same for the sparks, which are in px over k */
const toK = (s: Stage, sp: Spot, lx: number, ly: number): [number, number] => { const [x, y] = toScr(s, sp, lx, ly); return [x / s.k, y / s.k]; };
/** which way is his "up" on the screen */
const upOf = (sp: Spot): number => sp.rot + lean - PI / 2;
/** his own ground: the edge he hides behind. Behind the row of buttons he is cut off at its top */
const frame = (s: Stage, sp: Spot): void => { const g = s.g; g.translate(sp.x, sp.y); g.rotate(sp.rot + lean); if (sp.kind === 4) { g.beginPath(); g.rect(-s.w - s.h, -s.w - s.h, 2 * (s.w + s.h), s.w + s.h); g.clip(); } g.scale(s.k * Z, s.k * Z); };

/** how far up his head is while he peeks (0 at the edge, minus above it): a first try that comes to nothing, the tip, the eyes, a little more, a start and down */
const peekY = (pt: number, D: number, big: boolean): number => {
  const DK = D - 640, y = mix(mix(mix(82 - 20 * hump(seg(pt, 0, 300)), 34, over(seg(pt, 340, 780))), -8, over(seg(pt, 1540, 1900))) + 6 * hump(seg(pt, 1380, 1580)), big ? -25 : -16, over(seg(pt, 4000, 4360)));
  return mix(y - 8 * hump(seg(pt, DK, DK + 230)), 86, inE(seg(pt, DK + 190, DK + 560)));
};
/** the bell lags behind his head and swings on after it stops */
const bell = (st: Hide, y: number, dt: number): void => { const vy = cl((y - st.py) / dt, -900, 900); st.py = y; st.tv += (-170 * st.ta - 7.5 * st.tv - vy * 0.12) * dt; st.ta = cl(st.ta + st.tv * dt, -1.4, 1.4); };
/** the tip hangs the way the screen's "down" is: straight out when he is upside down, to the other side at the right edge */
const tipOf = (st: Hide, sp: Spot): number => st.ta + (sp.kind === 3 ? -1.7 : 0);

const peek = (s: Stage, st: Hide, sp: Spot, pt: number, was: number, dt: number): void => {
  const g = s.g, D = st.dur, big = st.wave, hy = peekY(pt, D, big), feet = hy - HO, DK = D - 640, on = (T: number): boolean => was < T && pt >= T;
  bell(st, hy, dt); if (on(880)) { st.tv += 10; const [bx, by] = toK(s, sp, 30, hy - 46); fx(st.fx, SPARK, bx, by, 4, 90, GOLD, { life: 0.5, r: 4.5 }); } if (on(1040)) st.tv -= 9;
  const look = -hold(pt, 2100, 2320, 2760, 2980) + hold(pt, 3060, 3280, 3700, 3920), ha = over(seg(pt, 1480, 1820)) * (1 - io(seg(pt, DK + 120, DK + 330))), gy = 9 - 17 * ha - feet, sl = sp.kind === 1 ? 41 * TANL : sp.kind === 2 ? -41 * TANL : 0;
  let hr: P2 = [41, gy + sl], mouth = 0.2, wink = false, tilt = 0.04 * sin(pt / 700) + look * 0.05, lookY = 0;
  if (big) { const wv = hold(pt, 4280, 4580, 5950, 6250); hr = [mix(41, 50 + 6 * sin(pt / 80), wv), mix(gy + sl, -48 - 3 * cos(pt / 80) - feet, wv)]; mouth = 0.2 + 0.6 * wv; tilt -= 0.1 * wv; }
  else { const ch = hold(pt, 4300, 4480, 5050, 5350); wink = pt > 4500 && pt < 4850; mouth = 0.2 + 0.45 * ch; tilt += 0.1 * ch; }
  if (pt > 1900 && pt < 2100) lookY = -1;
  sv(g); frame(s, sp);
  at(g, look * 3, feet + sin(pt / 520) * 1.1 * seg(pt, 1900, 2300), 0, () => elf(s, s.t, { hl: [-41, gy - sl], hr, arms: ha > 0.03, front: true, tilt, look, lookY, wink, mouth, open: pt > DK ? 1.3 : pt > 1540 && pt < 2050 ? 1.25 : 1,
    tip: tipOf(st, sp), hatR: ring(pt, 880, 0.032, 0.0045) * 0.2, hatUp: 7 * hump(seg(pt, DK + 190, DK + 560)), flip: sp.kind === 2 }));
  rs(g);
  const h = hookOf(); if (h) { h.at = toScr(s, sp, 0, min(hy - 5, -16)); }
};

/** the six who come up along the edge for the grand wave: only where nothing under them can be pressed */
const helpers = (s: Stage, sp: Spot): { x: number; c: number }[] => {
  const out: { x: number; c: number }[] = [];
  try {
    for (let j = 1; j <= 8 && out.length < 6; j++) for (const sd of [-1, 1]) {
      if (out.length >= 6) break; const lx = sd * j * 98, [x, y] = toScr(s, sp, lx, 0);
      if (sp.kind === 1 || sp.kind === 2 ? y < 150 * s.k || y > s.h - (DOCK + 90) * s.k : x < 80 * s.k || x > s.w - 80 * s.k) continue;
      if (clearAt(s, { kind: sp.kind, id: -1, x, y, rot: sp.rot, lean: 0 })) out.push({ x: lx, c: 1 + (out.length % 6) });
    }
  } catch { /* fewer come */ }
  return out.sort((a, b) => a.x - b.x);
};
/** how high the wave is at x along the edge: three passes, one way and back, and then everyone at once */
const waveAt = (gt: number, x: number): number => {
  let w = hold(gt, 4850, 5050, 5350, 5520);
  for (let p = 0; p < 3; p++) { const u = (gt - 800 - p * 1350) / 1250; if (u < -0.2 || u > 1.2) continue; const c = (p % 2 ? 1 - u : u) * 1700 - 850, d = abs(x - c) / 235; if (d < 1) w = max(w, cos((d * PI) / 2) ** 2); }
  return w;
};

const T1 = 1250, TALLY = 760;
/** found: out he springs. Gives true when it is all over */
const found = (s: Stage, st: Hide, sp: Spot, ft: number, was: number): boolean => {
  const g = s.g, m = st.mile, d = st.dir, F = st.fx, on = (T: number): boolean => was < T && ft >= T;
  const TM = m === 3 ? 3000 : m === 10 ? 6100 : 0, TB = T1 + TM, TE = TB + 820, XD = m === 5 ? 2450 : 1000, END = max(TE + XD, TALLY + 3500) + 60;
  if (ft >= END) return true;
  let fy = 0, fx0 = 0, rot = 0, sq = 0, mouth = 0.35, happy = false, look = 0, lookY = 0, bow = 0, tilt = 0, run: number | undefined, oh = false, open = 1, tipX = 0;
  let hl: P2 = [-25, -27], hr: P2 = [25, -27], held: (() => void) | undefined, after: (() => void) | undefined;
  const up = (w: number, wig = 0): void => { hl = [mix(hl[0], -39 - wig, w), mix(hl[1], -86, w)]; hr = [mix(hr[0], 39 + wig, w), mix(hr[1], -86, w)]; };
  if (ft < T1) {
    /* a dip, and out: right over in the air, arms up, and down on the edge with a squash */
    const a = hump(seg(ft, 0, 170)), u = seg(ft, 150, 700);
    fy = mix(st.y0 + 9 * a, 0, outE(min(1, u * 1.7))) - 64 * hump(u); rot = st.spin * TAU * io(seg(ft, 240, 690));
    sq = 0.2 * a - 0.2 * hump(seg(ft, 150, 430)) + 0.26 * hump(seg(ft, 690, 880)) + 0.1 * ring(ft, 880, 0.03, 0.008);
    hl = [-41, -8 - fy]; hr = [41, -8 - fy]; up(io(seg(ft, 110, 330)), sin(ft / 45) * 3 * seg(ft, 700, 800)); mouth = 0.9; happy = ft > 640; open = 1.3; tipX = ring(ft, 700, 0.03, 0.005) * 0.7 - 0.5 * hump(u);
    if (on(170)) { const [x, y] = toK(s, sp, 0, -6); fx(F, SPARK, x, y, 14, 300, GOLD, { dir: upOf(sp), fan: 1.1, life: 0.8, r: 7 }); }
    if (on(700)) for (const sd of [-1, 1]) { const [x, y] = toK(s, sp, sd * 16, -3); fx(F, SPARK, x, y, 5, 170, GOLD, { dir: upOf(sp) + sd * 1.1, fan: 0.5, life: 0.55, r: 5.5 }); }
  } else if (ft < TB && m === 3) {
    /* the third: three baubles, round and round over his hat */
    const jt = ft - T1, inn = over(seg(jt, 0, 340)), out = seg(jt, 2560, 2900), P = 960;
    hl = [-31, -52 + 5 * sin((jt / P) * TAU * 1.5)]; hr = [31, -52 - 5 * sin((jt / P) * TAU * 1.5)]; lookY = -2.2 * (1 - out); look = sin((jt / P) * TAU) * 0.6 * (1 - out); oh = out <= 0; mouth = 0.8; happy = out > 0.3; fy = -abs(sin(jt / 150)) * 2.2; tilt = 0.05 * sin(jt / 240);
    if (out > 0.5) up(io(seg(out, 0.5, 0.9)));
    after = () => { for (let i = 0; i < 3; i++) { const ph = (jt / P + i / 3) % 1, back = ph >= 0.5, u = (ph % 0.5) * 2, x = mix(-31, 31, u) * (back ? -1 : 1), y = -60 - 92 * 4 * u * (1 - u) - 60 * outE(out);
      put(s, BAUB[i], x, y, ph * TAU * 2, inn * (1 - 0.5 * out)); if (on(T1 + 2900 - 34)) { const [kx, ky] = toK(s, sp, x, y + fy); fx(F, STAR, kx, ky, 6, 260, BRIGHT, { life: 0.9, r: 7 }); fx(F, SPARK, kx, ky, 5, 200, GOLD, { life: 0.6, r: 6 }); } } };
    if (jt > 2900 - 34) after = undefined;
  } else if (ft < TB && m === 10) {
    /* the tenth: six more along the edge, and the wave */
    const gt = ft - T1, w = waveAt(gt, 0); up(io(w), sin(ft / 50) * 2 * w); fy = -16 * w; happy = w > 0.4; mouth = 0.4 + 0.5 * w; tipX = -0.4 * w; look = (1 - w) * 0.6 * sin(gt / 400);
    if (gt > 500 && gt < 5500 && st.help.length) for (let i = 0, n = 1.35 * s.dt * 30 /* (one or two a frame at 30 a second: 1.35) */, m = floor(n) + (Math.random() < n % 1 ? 1 : 0); i < m; i++) { const hp = st.help[floor(Math.random() * st.help.length)] ?? { x: 0 }, [x, y] = toK(s, sp, hp.x + rnd(-40, 40), -70); fx(F, STAR, x, y, 1, 460, BRIGHT, { dir: upOf(sp), fan: 0.75, life: 1.2, r: 9.5, cap: 110 }); }
    if (on(T1 + 4900)) for (const hp of st.help) { const [x, y] = toK(s, sp, hp.x, -90); fx(F, SPARK, x, y, 5, 260, GOLD, { life: 0.8, r: 7, cap: 150 }); }
  } else if (ft < TE) {
    const bt = ft - TB; bow = hold(bt, 0, 280, 540, 820); hl = [mix(-25, -5, bow), mix(-27, -37, bow)]; hr = [mix(25, 45, bow), mix(-27, -42, bow)]; mouth = 0.5; happy = true;
  } else if (m === 5) {
    /* the fifth: off on a candy-cane hobby horse, along the edge and over it */
    const et = ft - TE, mount = over(seg(et, 0, 380)), ga = seg(et, 700, 2050), v = seg(et, 2050, 2450), going = ga > 0 && ga < 1 ? 1 : 0, hp = ga * PI * 5;
    fx0 = d * (330 * ga ** 1.25 + 70 * v); fy = -15 * hump(seg(et, 140, 420)) - 18 * abs(sin(hp)) * going - 46 * hump(min(1, v * 1.4)) + 210 * inE(v);
    rot = -d * 0.3 * hump(seg(et, 380, 720)) + d * 0.1 * cos(hp * 2) * going + d * 0.55 * v; run = ga > 0 ? et / 42 : undefined; look = d * seg(et, 300, 500); mouth = 0.85; happy = going > 0; tipX = -d * 0.5 * going;
    const hx = d * 20 * mount; hl = [mix(-25, hx - 7, cl(mount)), mix(-27, -40, cl(mount))]; hr = [mix(25, hx + 7, cl(mount)), mix(-27, -40, cl(mount))];
    held = () => at(g, -d * 27, 25 + 110 * (1 - mount), 0, () => put(s, CANE, 0, 0, 0.8 + 0.06 * sin(hp * 2) * going), d, 1);
    if (going && floor(hp / PI) !== floor((seg(was - TE, 700, 2050) * PI * 5) / PI)) { const [x, y] = toK(s, sp, fx0, -3); fx(F, SPARK, x, y, 5, 150, GOLD, { dir: upOf(sp), fan: 1.2, life: 0.5, r: 5 }); }
  } else {
    /* a crouch, a scamper along the edge, a hop and over it head first */
    const et = ft - TE, r = io(seg(et, 130, 650)), v = seg(et, 630, 1000), going = r > 0 && v <= 0 ? 1 : 0;
    sq = 0.15 * hump(seg(et, 0, 170)); fx0 = d * (104 * r + 34 * v); run = et / 36; fy = -abs(sin(et / 72)) * 3 * going - 28 * hump(min(1, v * 1.5)) + 185 * inE(v); rot = d * (0.16 * hump(seg(et, 130, 700)) + 2.2 * io(v));
    hl = [-22 + d * 9 * sin(run), -35]; hr = [22 - d * 9 * sin(run), -35]; look = d; mouth = 0.7; happy = true; tipX = -d * 0.45 * seg(et, 130, 300);
    if (v > 0) up(io(v));
    if (on(TE + 640)) { const [x, y] = toK(s, sp, fx0, -4); fx(F, SPARK, x, y, 6, 160, GOLD, { dir: upOf(sp), fan: 1, life: 0.5, r: 5 }); }
  }
  bell(st, fy, cl(s.dt, 0.001, 0.05));
  sv(g); frame(s, sp);
  if (m === 10 && ft >= T1 && ft < TB) {
    const gt = ft - T1;
    for (let i = 0; i < st.help.length; i++) {
      const hp = st.help[i], far = abs(hp.x) / 98, inn = over(seg(gt - far * 70, 0, 430)), dn = inE(seg(gt - 5560 - far * 50, 0, 400)), w = waveAt(gt, hp.x), y = mix(150, 30, inn) - 15 * w + 125 * dn, rest = -4 - y;
      if (y > 148) continue;
      at(g, hp.x, y, 0.05 * sin(gt / 300 + i * 2), () => elf(s, s.t + i * 431, { c: hp.c, legs: false, front: true, hl: [mix(-33, -39, w), mix(rest, -86, io(w))], hr: [mix(33, 39, w), mix(rest, -86, io(w))], mouth: 0.3 + 0.6 * w, happy: w > 0.45, look: (1 - w) * 0.7 * (hp.x > 0 ? -1 : 1),
        tip: ring(gt, far * 70 + 430, 0.03, 0.005) * 0.6 - 0.45 * w + (sp.kind === 3 ? -1.7 : 0), flip: sp.kind === 2 }));
    }
  }
  if (fy < 180) at(g, fx0, fy - 48, rot, () => at(g, 0, 48, 0, () => { elf(s, s.t, { hl, hr, run, dir: d, tilt, look, lookY, mouth, happy, oh, open, bow, held, tip: tipOf(st, sp) + tipX, flip: sp.kind === 2 }); if (after) after(); }, 1 + sq, 1 - sq));
  rs(g);
  return false;
};

/** the row of stars won today: up to ten in a row, and past ten one big star for each ten */
const stars = (s: Stage, st: Hide, ta: number, was: number): void => {
  if (ta < 0 || ta > 3500) return;
  const g = s.g, k = s.k, n = st.n, B = n > 10 ? min(12, floor(n / 10)) : 0, S = n > 10 ? n % 10 : n, tot = B + S; if (tot < 1) return;
  const W0 = B * 42 + S * 28, z = k * min(1, 540 / W0), W = W0 * z, cx = cl(st.sx, W / 2 + st.inset * k, s.w - W / 2 - st.inset * k), cy = cl(st.sy, 30 * k, s.h - 30 * k), a0 = g.globalAlpha;
  g.globalAlpha = a0 * (1 - seg(ta, 3000, 3450)); let x = cx - W / 2;
  for (let i = 0; i < tot; i++) {
    const big = i < B, pitch = (big ? 42 : 28) * z, r = (big ? 18 : 11.5) * z, last = i === tot - 1, dl = last ? min(420, tot * 45) + 170 : min(420, i * 45), u = seg(ta, dl, dl + (last ? 430 : 260)); x += pitch / 2;
    if (u > 0) { const y = cy + sin(s.t / 330 + i * 1.3) * 1.6 * k - (last ? 30 * k * (1 - outE(u)) : 0); goldStar(g, x, y, r * over(u) * (last ? 1 + 0.25 * hump(seg(ta, dl + 430, dl + 800)) : 1), last ? (1 - outE(u)) * -2.4 : 0);
      if (last && was < dl + 400 && ta >= dl + 400) fx(st.fx, SPARK, x / k, y / k, 8, 170, GOLD, { life: 0.6, r: 6 }); }
    x += pitch / 2;
  }
  g.globalAlpha = a0;
};

const play = (s: Stage, age: number, st: Hide): void => {
  const g = s.g, dt = cl(s.dt, 0.001, 0.05), h = hookOf();
  if (st.phase === 0) {
    const sp = pick(s, st); if (h) h.phase = 0;
    if (!sp) { st.next = age + max(4000, gap(st, age) * 0.5); return; }
    const wave = st.missed >= 2 || h?.wave === true;
    st.sp = sp; st.last = sp.id; st.lastKind = sp.kind; st.phase = 1; st.t0 = age; st.prev = -1; st.wave = wave; st.dur = wave ? rnd(7700, 9000) : rnd(6000, 7600); st.ta = 0; st.tv = 0; st.py = 82; st.fx.length = 0;
  }
  const sp = st.sp; if (!sp) { st.phase = 0; st.next = age + 5000; return; }
  const t = age - st.t0, was = st.prev; st.prev = t; lean = st.phase === 1 ? sp.lean : sp.lean * (1 - io(seg(t, 0, 260)));
  if (st.phase === 1) {
    if (t >= st.dur) { st.phase = 0; st.missed++; st.next = age + gap(st, age); st.fx.length = 0; if (h) h.phase = 0; return; }
    peek(s, st, sp, t, was, dt); if (h) h.phase = 1;
  } else {
    if (found(s, st, sp, t, was)) { st.phase = 0; st.next = age + gap(st, age); st.fx.length = 0; if (h) h.phase = 0; return; }
    stars(s, st, t - TALLY, was - TALLY); if (h) h.phase = 2;
  }
  if (st.fx.length) { sv(g); g.scale(s.k, s.k); drawFx(g, st.fx, dt); rs(g); }
};

const HIDE = act<Hide>({
  id: 'xd-hide', modes: ['page'], kind: 'xmas', days: ['xmas', 'box'], ms: Infinity, phone: false,
  start: (s) => {
    warm(s, ALL); let n = 0;
    try { const h = hookOf(); if (h && num(h.n)) keep(max(0, floor(h.n))); n = tally(); } catch { n = 0; }
    const st: Hide = { phase: 0, next: 0, t0: 0, prev: -1, sp: null, last: -1, lastKind: -1, dur: 7000, wave: false, n, lastFind: -1e9, missed: 0, fx: [], y0: 0, mile: 0, dir: 1, spin: 1, help: [], sx: 0, sy: 0, inset: 18, ta: 0, tv: 0, py: 82 };
    st.next = gap(st, 0, true); return st;
  },
  draw(s, age, st) {
    if (st.phase === 0 && age < st.next) return;
    const g = s.g, a0 = g.globalAlpha; depth = 0;
    try { play(s, age, st); } catch { while (depth > 0) rs(g); st.phase = 0; st.fx.length = 0; st.next = age + 60000; }
    g.globalAlpha = a0;
  },
  /** while he peeks, a touch on him is his alone (the same circle as a find) */
  /** he is out (peeking, or found and off on his run): the layer draws at its quick rate while he is */
  lively: (_s, _age, st) => st.phase !== 0,
  owns(s, x, y, age, st) {
    try {
      const sp = st.sp; if (st.phase !== 1 || !sp) return false;
      const pt = age - st.t0, hy = peekY(pt, st.dur, st.wave); if (pt < 0 || pt >= st.dur || hy > 64) return false;
      const keepLean = lean; lean = sp.lean; const [hx, hs] = toScr(s, sp, 0, min(hy - 5, -16)); lean = keepLean;
      return (x - hx) ** 2 + (y - hs) ** 2 <= (70 * s.k) ** 2;
    } catch { return false; }
  },
  tap(s, x, y, age, st) {
    try {
      const sp = st.sp; if (st.phase !== 1 || !sp) return false;
      const pt = age - st.t0, hy = peekY(pt, st.dur, st.wave); if (pt < 0 || pt >= st.dur || hy > 64) return false; lean = sp.lean;
      const [hx, hs] = toScr(s, sp, 0, min(hy - 5, -16)), k = s.k; if ((x - hx) ** 2 + (y - hs) ** 2 > (70 * k) ** 2) return false;
      const n = tally() + 1; keep(n); lean = 0;
      st.n = n; st.phase = 2; st.t0 = age; st.prev = -1; st.y0 = hy - HO; st.py = st.y0; st.lastFind = age; st.missed = 0; st.mile = n % 10 === 0 ? 10 : n === 3 ? 3 : n === 5 ? 5 : 0;
      /* he runs away from the middle of the edge; the stars go beyond his head (above him, at the sides) */
      const along = (sp.x - s.w / 2) * cos(sp.rot) + (sp.y - s.h / 2) * sin(sp.rot); st.dir = along > 0 ? 1 : along < 0 ? -1 : Math.random() < 0.5 ? -1 : 1; st.spin = Math.random() < 0.5 ? -1 : 1; if (st.mile === 5) st.dir = -st.dir;
      st.inset = 18; if (sp.kind === 1 || sp.kind === 2) { st.sx = sp.kind === 1 ? 0 : s.w; st.sy = sp.y - 112 * k; if (st.mile === 10) { st.sy = sp.y; st.inset = 196; } } else { const [ux, uy] = toScr(s, sp, 0, st.mile === 3 ? -226 : -196); st.sx = ux; st.sy = uy; }
      st.help = st.mile === 10 ? helpers(s, sp) : [];
      try { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; s.dust(hx + cos(a) * 60 * k, hs + sin(a) * 60 * k, 2); } } catch { /* no dust */ }
      s.sound('found');
      return true;
    } catch { return false; }
  },
});

export const ACTS: Act<any>[] = [HIDE];
