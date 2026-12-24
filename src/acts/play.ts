import type { Act, Stage } from './types';

/* ------------------------------------------------------------------ *
 * Things to touch: baubles with a surprise inside, a present that will not sit still, a bonbon, an elf playing hide and seek,
 * a cockatoo after the fairy lights, and (New Year) balloons inside balloons.
 * What can be touched hangs in the header's gap or keeps to the screen's two edges, since the page under it gets the touch as well.
 * Every drawing is made about its own joint (0, 0), in units of 1 px at 1920 x 1080; `at` puts it in place, `k` sizes it.
 * ------------------------------------------------------------------ */

type G = CanvasRenderingContext2D;
interface Part { id: string; x: number; y: number; w: number; h: number; svg: string }
const part = (id: string, x: number, y: number, w: number, h: number, svg: string): Part => ({ id: `pl-${id}`, x, y, w, h, svg });
const put = (s: Stage, p: Part): void => { const i = s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); if (i) s.g.drawImage(i, p.x, p.y, p.w, p.h); };
/** ask for the drawings early, so that a surprise is ready when it is wanted */
const warm = (s: Stage, ps: Part[]): void => { for (const p of ps) s.pic(p.id, p.svg, p.w, p.h, p.x, p.y); };
const at = (g: G, x: number, y: number, rot: number, sx: number, sy: number, fn: () => void): void => { g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(sx, sy); fn(); g.restore(); };

const TAU = Math.PI * 2, { sin, cos, min, max, abs, PI } = Math;
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
/** a chance that was `p` a frame at 30 frames a second, whatever the frame rate is now (the same number a second) */
const odds = (p: number, dt: number): boolean => Math.random() < p * dt * 30;
const cl = (v: number, a = 0, b = 1): number => min(b, max(a, v));
const smooth = (v: number): number => { const c = cl(v); return c * c * (3 - 2 * c); };
const back = (v: number): number => { const c = cl(v) - 1; return 1 + 2.4 * c * c * c + 1.4 * c * c; };
const near = (x: number, y: number, cx: number, cy: number, r: number): boolean => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
const dtOf = (s: Stage): number => cl(s.dt, 0.001, 0.045);
/** a spring: where it is, and how fast it goes */
interface Sp { p: number; v: number }
const spring = (o: Sp, to: number, stiff: number, damp: number, dt: number): void => { o.v += ((to - o.p) * stiff - o.v * damp) * dt; o.p += o.v * dt; };
/** a pendulum of length `l` (units): real gravity, a little drag */
const pend = (o: Sp, l: number, drag: number, dt: number): void => { o.v += (-(2300 / l) * sin(o.p) - o.v * drag) * dt; o.p += o.v * dt; };
/** 0 above the screen, 1 in place: in with a bounce over `a` ms, out over the last `b` ms */
const hang = (age: number, ms: number, a = 1100, b = 900): number => age < ms - b ? back(age / a) : 1 - smooth((age - (ms - b)) / (b - 60)) * 1.05;
/** eyes: 1 open, 0 shut, now and then a blink */
const blink = (t: number, seed: number): number => { const p = (t + seed * 1731) % (2700 + seed * 410); return p < 150 ? abs(p - 75) / 75 : 1; };

/* ---------------- bits: glitter, streamers, stars and paper crowns ---------------- */
type BitKind = 'strip' | 'star' | 'dot' | 'crown';
interface Bit { x: number; y: number; vx: number; vy: number; a: number; life: number; r: number; vr: number; c: string; kind: BitKind; z: number }
const PARTY = ['#ff4d5e', '#ffc21a', '#1fae6a', '#2f8dff', '#b04dff', '#ff7ac0'];
const GOLD = ['#ffc21a', '#ffdf6b', '#ff9f1a'];
const starPath = (g: G, r: number, inner = 0.48): void => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, l = i % 2 ? r * inner : r; g.lineTo(cos(a) * l, sin(a) * l); } g.closePath(); };
const burst = (s: Stage, to: Bit[], x: number, y: number, n: number, speed: number, cols: readonly string[], kinds: readonly BitKind[], o: { dir?: number; fan?: number; life?: number } = {}): void => {
  for (let i = 0; i < n && to.length < 78; i++) { const a = (o.dir ?? 0) + rnd(-1, 1) * (o.fan ?? PI), v = speed * s.k * rnd(0.35, 1);
    to.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, a: 0, life: rnd(0.7, 1.15) * (o.life ?? 1.5), r: rnd(0, TAU), vr: rnd(-9, 9), c: pick(cols), kind: pick(kinds), z: rnd(0.75, 1.3) * s.k }); }
};
const drawBits = (s: Stage, bits: Bit[], dt: number, fade = 1): void => {
  const g = s.g, m = g.getTransform(), u = m.a; g.save();
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i]; b.a += dt; if (b.a >= b.life) { bits.splice(i, 1); continue; }
    const slow = b.kind === 'crown' ? 2.6 : b.kind === 'strip' ? 1.9 : 1.2, drag = Math.exp(-slow * dt);
    b.vx *= drag; b.vy = b.vy * drag + (b.kind === 'dot' ? 420 : 640) * s.k * dt; b.x += b.vx * dt + (b.kind === 'crown' ? sin(b.a * 4 + b.r) * 40 * s.k * dt : 0); b.y += b.vy * dt; b.r += b.vr * dt * (b.kind === 'crown' ? 0.12 : 1);
    g.globalAlpha = min(1, (b.life - b.a) * 3) * fade; g.fillStyle = b.c;
    if (b.kind === 'dot') { g.beginPath(); g.arc(b.x, b.y, 3.4 * b.z, 0, TAU); g.fill(); continue; }
    const c = b.kind === 'crown' ? cos(sin(b.a * 3 + b.vr) * 0.4) : cos(b.r), sn = b.kind === 'crown' ? sin(sin(b.a * 3 + b.vr) * 0.4) : sin(b.r);
    if (b.kind === 'strip') { const f = cos(b.a * 11 + b.vr); g.setTransform(c * b.z * u, sn * b.z * u, -sn * f * b.z * u, c * f * b.z * u, b.x * u + m.e, b.y * u + m.f); g.fillRect(-6, -3.5, 12, 7); }
    else { g.setTransform(c * b.z * u, sn * b.z * u, -sn * b.z * u, c * b.z * u, b.x * u + m.e, b.y * u + m.f); g.strokeStyle = 'rgba(90,40,0,.35)'; g.lineWidth = 1.2; g.lineJoin = 'round';
      if (b.kind === 'star') starPath(g, 9); else { g.beginPath(); g.moveTo(-19, 9); g.lineTo(-22, -12); g.lineTo(-10, -3); g.lineTo(0, -16); g.lineTo(10, -3); g.lineTo(22, -12); g.lineTo(19, 9); g.closePath(); }
      g.fill(); g.stroke(); if (b.kind === 'crown') { g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(-19, 3, 38, 3); } }
  }
  g.restore();
};

/* ---------------- faces, strings and small things drawn by hand ---------------- */
/** two eyes that look about and blink, `gap` either side of the middle */
const eyes = (g: G, gap: number, y: number, r: number, open: number, lx = 0, ly = 0, ink = '#2b1a10'): void => {
  for (const d of [-1, 1]) { const x = d * gap + lx * r * 0.45, yy = y + ly * r * 0.45;
    if (open < 0.25) { g.strokeStyle = ink; g.lineWidth = r * 0.6; g.lineCap = 'round'; g.beginPath(); g.arc(d * gap, y - r * 0.3, r * 0.95, 0.35, PI - 0.35); g.stroke(); continue; }
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, yy, r, r * 1.15 * open, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + r * 0.32 + lx * r * 0.2, yy - r * 0.4 * open, r * 0.36, 0, TAU); g.fill(); }
};
/** a mouth: `o` 0 a smile, 1 wide open and laughing */
const mouth = (g: G, y: number, w: number, o: number, ink = '#2b1a10'): void => {
  g.strokeStyle = ink; g.fillStyle = '#7a1f2b'; g.lineWidth = w * 0.2; g.lineCap = 'round'; g.lineJoin = 'round';
  if (o < 0.15) { g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y + w * 1.1, w, y); g.stroke(); return; }
  g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y - w * 0.1, w, y); g.bezierCurveTo(w, y + w * 1.7 * o, -w, y + w * 1.7 * o, -w, y); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ff7d8a'; g.beginPath(); g.ellipse(0, y + w * 0.95 * o, w * 0.5, w * 0.3 * o, 0, 0, TAU); g.fill();
};
/** a cord that shows on light pages and dark */
const cord = (g: G, pts: readonly [number, number][], w = 2.6, dark = '#a8730b', light = '#ffe08a'): void => {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => { if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.strokeStyle = dark; g.lineWidth = w; g.stroke(); g.strokeStyle = light; g.lineWidth = w * 0.42; g.stroke();
};

/* ---------------- shared characters ---------------- */
const santaHat = (x: number, y: number, z: number, r = 0): string => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${z})"><path d="M-17 0 C-15 -22 2 -31 24 -19 C17 -16 16 -9 17 0Z" fill="#e02c41"/><path d="M4 -24 C13 -26 19 -23 24 -19 C17 -16 16 -9 17 0 L8 0 C10 -10 10 -18 4 -24Z" fill="#b81c30"/><rect x="-21" y="-5" width="42" height="10" rx="5" fill="#fff" stroke="#c3d0dd" stroke-width="1.4"/><circle cx="25" cy="-17" r="6" fill="#fff" stroke="#c3d0dd" stroke-width="1.4"/></g>`;
const CHICK = part('chick', -28, -46, 56, 74, `<path d="M-7 18 v7 m-4 0 h7 M7 18 v7 m-3 0 h7" stroke="#e07a10" stroke-width="3" stroke-linecap="round"/><circle r="20" fill="#ffd338" stroke="#d99a08" stroke-width="2"/><path d="M-13 7 a14 12 0 0 0 26 0 a17 14 0 0 0 -26 0z" fill="#fff0b0"/><circle cx="-13" cy="3" r="4" fill="#ff9a6b" opacity=".6"/><circle cx="13" cy="3" r="4" fill="#ff9a6b" opacity=".6"/><path d="M-5 0 L5 0 L0 7Z" fill="#ff8a1f" stroke="#c96206" stroke-width="1.4" stroke-linejoin="round"/>${santaHat(0, -15, 0.72, -5)}`);
const CHICK_WING = part('chickwing', -3, -9, 26, 20, '<path d="M0 -5 C10 -9 20 -5 21 2 C17 3 16 5 13 5 C11 8 8 8 6 7 C2 7 -1 3 0 -5Z" fill="#ffbf1a" stroke="#d99a08" stroke-width="2" stroke-linejoin="round"/>');
const chick = (s: Stage, x: number, y: number, z: number, rot: number, flap: number): void => at(s.g, x, y, rot, z, z, () => {
  at(s.g, 15, -2, -flap, 1, 1, () => put(s, CHICK_WING)); at(s.g, -15, -2, flap, -1, 1, () => put(s, CHICK_WING)); put(s, CHICK); eyes(s.g, 7.5, -5, 3.2, blink(s.t, 2)); });

const STAR = part('star', -40, -40, 80, 80, '<path d="M0 -31 L9 -11 L31 -9 L14 6 L19 28 L0 16 L-19 28 L-14 6 L-31 -9 L-9 -11Z" fill="#ffd02e" stroke="#e09a00" stroke-width="9" stroke-linejoin="round"/><path d="M0 -31 L9 -11 L31 -9 L14 6 L19 28 L0 16 L-19 28 L-14 6 L-31 -9 L-9 -11Z" fill="#ffd02e" stroke="#ffd02e" stroke-width="5" stroke-linejoin="round"/><path d="M-2 -27 L-9 -9 L-26 -7" stroke="#fff3b8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="-14" cy="4" r="4" fill="#ff8d5c" opacity=".6"/><circle cx="14" cy="4" r="4" fill="#ff8d5c" opacity=".6"/>');
const star = (s: Stage, x: number, y: number, z: number, rot: number, q: number, laugh: number): void => at(s.g, x, y, rot, z * (1 + q), z * (1 - q), () => { put(s, STAR); eyes(s.g, 7.5, -3, 3.4, blink(s.t, 3)); mouth(s.g, 4, 5, laugh); });

const SNOW = part('snowman', -50, -38, 100, 150, `<path d="M-40 0 L-6 62 M-14 4 L-3 62 M14 4 L3 62 M40 0 L6 62" stroke="#7d8ea3" stroke-width="1.8"/>
  <path d="M-46 4 C-46 -46 46 -46 46 4 q-7.700 -8 -15.300 0 q-7.700 -8 -15.300 0 q-7.700 -8 -15.300 0 q-7.700 -8 -15.300 0 q-7.700 -8 -15.300 0 q-7.700 -8 -15.300 0Z" fill="#fff" stroke="#9fb2c6" stroke-width="2"/><path d="M-46 4 C-46 -28 -26 -34 0 -34 C-18 -28 -30 -16 -30.700 4 q-7.700 -8 -15.300 0Z M-15.300 4 C-15 -18 -8 -30 0 -34 C8 -30 15 -18 15.300 4 q-7.700 -8 -15.300 0 q-7.700 -8 -15.300 0Z M46 4 C46 -28 26 -34 0 -34 C18 -28 30 -16 30.700 4 q7.700 -8 15.300 0Z" fill="#e8354a"/>
  <path d="M-13 84 L-27 74 M13 84 L26 72" stroke="#7a4a22" stroke-width="3" stroke-linecap="round"/><circle cy="92" r="17" fill="#fff" stroke="#9fb2c6" stroke-width="2"/><circle cy="68" r="12.500" fill="#fff" stroke="#9fb2c6" stroke-width="2"/><circle cy="89" r="2" fill="#2b3a4a"/><circle cy="97" r="2" fill="#2b3a4a"/>
  <path d="M-11 76 q11 7 22 0 l1 5 q-12 7 -24 0z" fill="#1fae6a"/><path d="M6 80 l6 13 6 -3 -6 -12z" fill="#178a53"/><path d="M0 68 l12 3 -12 2z" fill="#ff8a1f"/><circle cx="-4.500" cy="64.500" r="2" fill="#2b3a4a"/><circle cx="4.500" cy="64.500" r="2" fill="#2b3a4a"/><path d="M-10 58 h20 M-7 58 v-10 h14 v10z" fill="#33415a" stroke="#33415a" stroke-width="3" stroke-linejoin="round"/>`);


/* ---------------- waiting for the drawings, and a place clear of everything on the page that can be pressed ---------------- */
/** an act waits (a little over a second at most) until its drawings have loaded, so nothing is seen half drawn. Gives the act's own clock, or -1 while it waits */
const cue = (s: Stage, st: { t0: number }, age: number, ps: readonly Part[]): number => { if (st.t0 < 0) { if (age < 1300 && !ps.every((p) => s.pic(p.id, p.svg, p.w, p.h, p.x, p.y))) return -1; st.t0 = age; } return age - st.t0; };
/** the same stage with everything a little smaller (a cramped header) */
const small = (s: Stage, z: number): Stage => (z === 1 ? s : Object.assign(Object.create(s) as Stage, { k: s.k * z }));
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
/** a place along the top for something `w` wide and `h` deep, right of the clock: the middle of the clear stretch nearest to `want`, or null where the header leaves none.
 *  `least`: where none is clear, the place that covers the least of what can be pressed */
const perch = (s: Stage, want: number, w: number, h: number, least = false): number | null => {
  if (pressAt(s, want, h * 0.5) === null) return want;
  const step = 24 * s.k, x0 = s.w * 0.25, n = Math.floor((s.w - 6 * s.k - x0) / step) + 1, free: boolean[] = [];
  for (let i = 0; i < n; i++) { const x = x0 + i * step; free.push(!pressAt(s, x, h * 0.36) && !pressAt(s, x, h * 0.66) && !pressAt(s, x, h * 0.96)); }
  let best: number | null = null, fewest = least ? 1e9 : 0; const half = Math.ceil(w / 2 / step);
  for (let i = half; i < n - half; i++) { let bad = 0; for (let j = i - half; j <= i + half; j++) if (!free[j]) bad++; const x = x0 + i * step; if (bad < fewest || (bad === fewest && (best === null || abs(x - want) < abs(best - want)))) { best = x; fewest = bad; } }
  return best;
};
/** where one thing `w` wide (at full size) hangs, and how big: full size where the header has room, smaller where it is cramped, and at the last in the corner by the page's own buttons */
const hangAt = (s: Stage, want: number, w: number, h = 156): [number, number] => {
  for (const z of [1, 0.8, 0.64]) { const x = perch(s, want, w * z * s.k, h * z * s.k); if (x !== null) return [x, z]; }
  return [perch(s, s.w * 0.836, w * 0.64 * s.k, h * 0.64 * s.k, true) ?? s.w * 0.836, 0.64];
};
/* ================= 1. baubles ================= */
const BAUB: [string, string, string, string][] = [['#ef3340', '#a81526', '#ffe08a', 'z'], ['#1fae6a', '#0d7444', '#fff', 'd'], ['#ffb91a', '#c97d00', '#fff', 's'], ['#3f8cff', '#1c56bd', '#fff', 'z'], ['#c04dff', '#7b1fb8', '#ffe08a', 'd']];
const BAUBLES = BAUB.map(([c, dk, p, kind], i) => part(`baub${i}`, -40, -8, 80, 86, `<defs><clipPath id="c"><circle cy="42" r="31"/></clipPath></defs><circle cy="42" r="32" fill="${c}" stroke="${dk}" stroke-width="2.500"/>
  <g clip-path="url(#c)"><path d="M8 8 C38 22 34 66 -8 76 L40 80 L40 6Z" fill="${dk}" opacity=".35"/>${kind === 'z' ? `<path d="M-34 27 l8.500 -8 8.500 8 8.500 -8 8.500 8 8.500 -8 8.500 8 8.500 -8 8.500 8" stroke="${p}" stroke-width="4.500" fill="none" stroke-linejoin="round"/><path d="M-34 68 q34 8 68 0" stroke="${p}" stroke-width="4" fill="none"/>` : kind === 'd' ? `<path d="M-34 28 q34 -9 68 0" stroke="${p}" stroke-width="3.500" fill="none"/>${[-20, -7, 7, 20].map((x) => `<circle cx="${x}" cy="${17 + abs(x) * 0.13}" r="2.800" fill="${p}"/>`).join('')}<path d="M-34 67 q34 9 68 0" stroke="${p}" stroke-width="3.500" fill="none"/>` : `<path d="M-14 14 l2.500 5 5.500 .8 -4 4 1 5.500 -5 -2.600 -5 2.600 1 -5.500 -4 -4 5.500 -.8z M12 14 l2.500 5 5.500 .8 -4 4 1 5.500 -5 -2.600 -5 2.600 1 -5.500 -4 -4 5.500 -.8z" fill="${p}"/><path d="M-34 68 q34 8 68 0" stroke="${p}" stroke-width="4" fill="none"/>`}</g>
  <path d="M-22 30 C-18 20 -12 17 -8 16" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75" fill="none"/><circle cx="-17" cy="53" r="4.500" fill="#fff" opacity=".3"/><circle cx="17" cy="53" r="4.500" fill="#fff" opacity=".3"/>
  <circle cy="1" r="5" fill="none" stroke="#b8860b" stroke-width="3"/><rect x="-9" y="5" width="18" height="9" rx="2.500" fill="#ffd34d" stroke="#b8860b" stroke-width="1.800"/>`));
type Friend = { kind: 0 | 1 | 2; x: number; y: number; vx: number; vy: number; a: number; q: Sp; rot: number; hops: number; dur: number; y0: number };
interface Baub { x: number; l: number; c: number; th: Sp; q: Sp; hits: number; gone: boolean; awake: number; twist: Sp; ping: number }
interface BaubSt { t0: number; b: Baub[]; bits: Bit[]; pals: Friend[]; nudge: number; order: (0 | 1 | 2)[]; self: number; win: number }
const BAUB_ALL: Part[] = [...BAUBLES, CHICK, CHICK_WING, STAR, SNOW];
const BAUB_MS = 21000;
const baubPos = (s: Stage, o: Baub, up: number): [number, number] => { const r = (o.l + 48) * s.k; return [o.x + sin(o.th.p) * r, up * s.k + cos(o.th.p) * r]; };
const baubUp = (age: number, i: number): number => -190 * (1 - hang(age - i * 170, BAUB_MS - 300, 1200));
const hatch = (s: Stage, st: BaubSt, o: Baub, age: number, up: number): void => {
  const [x, y] = baubPos(s, o, up); o.gone = true; burst(s, st.bits, x, y, 26, 520, [BAUB[o.c][0], '#ffd23f', '#fff3b8', BAUB[o.c][1]], ['dot', 'star', 'strip']);
  const kind = st.order[st.b.filter((b) => b.gone).length % 3], left = (BAUB_MS - age) / 1000 - 0.4;
  st.pals.push({ kind, x, y, vx: kind === 1 ? rnd(150, 230) * s.k : 0, vy: kind === 1 ? -420 * s.k : 0, a: 0, q: { p: -0.6, v: 0 }, rot: 0, hops: 0, dur: min(kind === 2 ? 7 : 4.2, left), y0: y });
};
const baubles: Act<BaubSt> = {
  id: 'pl-baubles', modes: ['page'], kind: 'xmas', ms: BAUB_MS + 500, weight: 1.3, phone: false,
  start: (s) => { warm(s, BAUB_ALL); const cs = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5), o0 = Math.floor(rnd(0, 3)), k = s.k;
    // four in a row where the header has the room, closer together or fewer where it has not: never over something of the page's that can be pressed
    let n = 2, gap = 104 * k, mid: number | null = null; for (const [m, d] of [[4, 126], [4, 104], [3, 126], [3, 104], [2, 126], [2, 104]]) { mid = perch(s, s.w * 0.692, ((m - 1) * d + 150) * k, 150 * k); if (mid !== null) { n = m; gap = d * k; break; } }
    const xs = (mid ?? perch(s, s.w * 0.836, 200 * k, 150 * k, true) ?? s.w * 0.836) - ((n - 1) * gap) / 2;
    return { t0: -1, b: [14, 40, 20, 44].slice(0, n).map((l, i) => ({ x: xs + i * gap, l, c: cs[i], th: { p: rnd(-0.35, 0.35), v: 0 }, q: { p: 0, v: 0 }, hits: 0, gone: false, awake: 0, twist: { p: 0, v: 0 }, ping: 0 })), bits: [], pals: [], nudge: 2400, order: [o0, (o0 + 1) % 3, (o0 + 2) % 3] as (0 | 1 | 2)[], self: 11500, win: 0 }; },
  draw(s, now, st) {
    const age = cue(s, st, now, BAUB_ALL); if (age < 0 || age > BAUB_MS) return;
    const { g, k } = s, dt = dtOf(s);
    // left alone, one gives its neighbour a nudge now and then, and a little later one hatches by itself
    if (age > st.nudge) { st.nudge = age + rnd(1900, 3200); const o = pick(st.b); o.th.v += pick([-1, 1]) * rnd(2.2, 3.4); o.awake = max(o.awake, 0.7); }
    if (age > st.self) { st.self = 1e9; const i = st.b.findIndex((o) => !o.gone); if (i >= 0 && st.b.every((o) => !o.gone)) { st.b[i].hits = 2; st.b[i].awake = 2; st.self = -1; } }
    if (st.self === -1 && age > 13200) { st.self = 1e9; const i = st.b.findIndex((o) => o.hits === 2 && !o.gone); if (i >= 0) hatch(s, st, st.b[i], age, baubUp(age, i)); }
    for (let i = 0; i < st.b.length; i++) {
      const o = st.b[i]; pend(o.th, o.l + 42, 0.75, dt); spring(o.q, 0, 420, 9, dt); spring(o.twist, 0, 60, 2.2, dt); o.awake = max(0, o.awake - dt);
      // neighbours that meet: a clink, and the swing is handed on
      const n = st.b[i + 1]; if (n && !o.gone && !n.gone) { const [ax, ay] = baubPos(s, o, baubUp(age, i)), [bx, by] = baubPos(s, n, baubUp(age, i + 1)); if (near(ax, ay, bx, by, 74 * k) && o.th.v > n.th.v) { const v = o.th.v; o.th.v = n.th.v * 0.9; n.th.v = v * 0.9; o.q.v += 2; n.q.v += 2; o.awake = n.awake = 1; } }
    }
    st.b.forEach((o, i) => {
      const up = baubUp(age, i); if (up < -186) return;
      if (o.gone) { // the bare cord is drawn up after its bauble
        const l = o.l * max(0, 1 - o.twist.p); o.twist.p = min(1, o.twist.p + dt * 1.6); o.twist.v = 0; if (l > 9) cord(g, [[o.x, -8], [o.x + sin(o.th.p) * l * k, up * k + cos(o.th.p) * l * k]], 3 * k); return; }
      const ex = o.x + sin(o.th.p) * o.l * k, ey = up * k + cos(o.th.p) * o.l * k, shake = o.hits === 2 ? sin(s.t / 21) * 0.045 : 0;
      cord(g, [[o.x, min(-8, up * k)], [ex, ey]], 3 * k);
      if (o.ping > 0) { o.ping -= dt; const u = 1 - max(0, o.ping) / 0.42, [px, py] = baubPos(s, o, up); g.strokeStyle = '#fff3b8'; g.lineWidth = 7 * k * (1 - u); g.globalAlpha = 1 - u; g.beginPath(); g.arc(px, py, (34 + 54 * u) * k, 0, TAU); g.stroke(); g.globalAlpha = 1; }
      at(g, ex, ey, -o.th.p * 1.15 + shake, k * 1.15 * (1 + o.q.p * 0.5 + (o.hits === 2 ? 0.05 + sin(s.t / 90) * 0.04 : 0)), k * 1.15 * (1 - o.q.p * 0.5 + (o.hits === 2 ? 0.05 + sin(s.t / 90) * 0.04 : 0)), () => {
        if (o.hits === 2) { g.globalAlpha = 0.32; g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, 42, 40, 0, TAU); g.fill(); g.globalAlpha = 1; }
        put(s, BAUBLES[o.c]); const wide = o.awake > 0; g.save(); g.translate(0, 45); eyes(g, 11, 0, wide ? 4.8 : 4, wide ? blink(s.t, i + 1) : 0, cl(-o.th.v * 0.3, -1, 1), o.hits === 2 ? 0.7 : 0, '#23131a'); mouth(g, 8, wide ? 6.5 : 5, wide ? cl(o.awake * 0.8) : 0, '#23131a'); g.restore();
        if (o.hits === 2) { g.strokeStyle = '#fffbe0'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(24, 22); g.lineTo(15, 27); g.lineTo(21, 33); g.lineTo(12, 36); g.moveTo(-28, 52); g.lineTo(-20, 57); g.lineTo(-23, 63); g.stroke(); }
      });
    });
    for (let i = st.pals.length - 1; i >= 0; i--) { const p = st.pals[i]; p.a += dt; const f = p.a / p.dur; if (f >= 1) { st.pals.splice(i, 1); continue; } spring(p.q, 0, 210, 11, dt); const z = k * 1.25 * min(1, 0.35 + p.a * 4);
      if (p.kind === 0) { // the chick: a surprised drop, then flapping off in loops
        const e = smooth(p.a / 0.9), x = p.x + (s.w + 90 * k - p.x) * f * f * e + sin(p.a * 2.6) * 46 * k * (1 - f), y = p.y0 + 95 * k * sin(min(1, p.a / 0.9) * PI) + (sin(p.a * 3.1) * 34 - 30 * f) * k * e; chick(s, x, y, z * 1.25, sin(p.a * 2.6) * 0.22, sin(p.a * 34) * 0.85); if (odds(0.2, dt) && st.bits.length < 60) burst(s, st.bits, x, y, 1, 60, GOLD, ['dot'], { life: 0.8 }); }
      else if (p.kind === 1) { // the star: down to the foot of the screen, and away in bounces
        p.vy += 1500 * k * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vx * dt / (34 * k) * 0.6; const floor = s.h - 34 * k; if (p.y > floor && p.vy > 0) { p.y = floor; p.vy *= -0.66; p.vx = max(p.vx, (s.w + 80 * k - p.x) / max(0.5, p.dur - p.a - 0.15)); p.q.v = 5.5; burst(s, st.bits, p.x, s.h - 6 * k, 5, 260, GOLD, ['star', 'dot'], { dir: -PI / 2, fan: 1.1, life: 0.9 }); }
        star(s, p.x, p.y, z * 1.1, p.rot, cl(p.q.p, -0.3, 0.35), 0.8); }
      else { const sw = sin(p.a * 2.1) * 0.3, open = back(p.a * 2.2); at(g, p.x + sin(p.a * 2.1 + 0.6) * 60 * k * min(1, p.a), p.y0 + (s.h + 120 * k - p.y0) * (0.12 * f + 0.88 * f * f * (1.5 - 0.5 * f)) - 24 * k, sw, z * open, z * (0.6 + 0.4 * open), () => put(s, SNOW)); } }
    if (!st.win && st.b.every((o) => o.gone)) st.win = age;
    if (st.win && age - st.win < 1500 && age < BAUB_MS - 2200 && odds(0.6, dt)) burst(s, st.bits, rnd(st.b[0].x - 40 * k, st.b[st.b.length - 1].x + 40 * k), -10, 2, 120, PARTY, ['star', 'strip', 'dot'], { dir: PI / 2, fan: 0.7 });
    drawBits(s, st.bits, dt, cl((BAUB_MS - age - 60) / 400));
  },
  tap(s, x, y, now, st) {
    const age = now - st.t0; if (st.t0 < 0 || age > BAUB_MS - 3600) return false;
    for (let i = 0; i < st.b.length; i++) { const o = st.b[i]; if (o.gone) continue; const up = baubUp(age, i), [cx, cy] = baubPos(s, o, up); if (!near(x, y, cx, cy, 58 * s.k)) continue;
      o.hits++; o.awake = 1.8; o.th.v += (x > cx ? -1 : 1) * rnd(5, 6.5); o.q.v += 6; o.ping = 0.42;
      if (o.hits >= 3) { hatch(s, st, o, age, up); for (const n of st.b) if (n !== o && !n.gone) { n.th.v += n.x > o.x ? 2.6 : -2.6; n.awake = 1.4; } s.sound(st.b.every((b) => b.gone) ? 'found' : 'pop'); } else { burst(s, st.bits, cx, cy, 10 + 8 * o.hits, 420, [...GOLD, BAUB[o.c][0]], ['star', 'dot', 'star'], { life: 1 }); for (const n of st.b) if (n !== o && !n.gone) { n.th.v += n.x > o.x ? 1.1 : -1.1; n.awake = max(n.awake, 0.9); } s.sound('jingle'); }
      return true; }
    return false;
  }
};

/* ================= 2. the present ================= */
const BOX = part('box', -62, -4, 124, 68, '<path d="M-52 0 H52 L48 56 Q48 60 44 60 H-44 Q-48 60 -48 56Z" fill="#2f8dff" stroke="#1a56b0" stroke-width="2.500" stroke-linejoin="round"/><path d="M20 0 H52 L48 56 Q48 60 44 60 H18Z" fill="#1a56b0" opacity=".28"/><g fill="#fff" opacity=".9"><circle cx="-34" cy="16" r="3.600"/><circle cx="-26" cy="42" r="3.600"/><circle cx="33" cy="14" r="3.600"/><circle cx="28" cy="40" r="3.600"/></g><path d="M-10 0 H10 L9.500 60 H-9.500Z" fill="#ff4d5e"/><path d="M-10 0 L-9.500 60" stroke="#ff9aa4" stroke-width="2.500"/><path d="M-51 0 H51 V7 H-50Z" fill="#0d3a80" opacity=".35"/>');
const LID = part('lid', -66, -34, 132, 50, '<path d="M0 -8 C-10 -32 -38 -34 -34 -18 C-32 -8 -12 -7 0 -8 C10 -32 38 -34 34 -18 C32 -8 12 -7 0 -8Z" fill="#ff4d5e" stroke="#b81c30" stroke-width="2.500" stroke-linejoin="round"/><path d="M-26 -19 Q-14 -18 -4 -10 M26 -19 Q14 -18 4 -10" stroke="#b81c30" stroke-width="2.500" fill="none" stroke-linecap="round"/><rect x="-59" y="-8" width="118" height="20" rx="4" fill="#58a6ff" stroke="#1a56b0" stroke-width="2.500"/><rect x="-11" y="-8" width="22" height="20" fill="#ff4d5e"/><path d="M-54 -4 H-15" stroke="#fff" stroke-width="2.500" opacity=".5" stroke-linecap="round"/><circle cy="-10" r="7.500" fill="#ff6b79" stroke="#b81c30" stroke-width="2.500"/>');
/** heads that spring out, sitting on (0, 0): faces are drawn on after */
const WOMBAT = part('wombat', -50, -86, 100, 92, `<path d="M-34 -44 C-42 -56 -36 -64 -27 -60 L-18 -54Z M34 -44 C42 -56 36 -64 27 -60 L18 -54Z" fill="#8b7f7c" stroke="#4b4140" stroke-width="2.400" stroke-linejoin="round"/><path d="M-31 -49 C-35 -55 -32 -58 -27 -56Z M31 -49 C35 -55 32 -58 27 -56Z" fill="#f0b3a8"/>
  <path d="M-43 -24 C-44 -46 -28 -58 0 -58 C28 -58 44 -46 43 -24 C42 -6 26 2 0 2 C-26 2 -42 -6 -43 -24Z" fill="#a09390" stroke="#4b4140" stroke-width="2.500"/><path d="M-26 -14 C-26 -30 -14 -34 0 -34 C14 -34 26 -30 26 -14 C24 -3 12 0 0 0 C-12 0 -24 -3 -26 -14Z" fill="#cfc4bf"/><path d="M-15 -32 Q0 -38 15 -32 Q18 -20 9 -17 Q0 -20 -9 -17 Q-18 -20 -15 -32Z" fill="#3a2c2e"/><path d="M-9 -31 q6 -3 12 -1.500" stroke="#9b8a8a" stroke-width="2.600" stroke-linecap="round" fill="none"/><circle cx="-7" cy="-23" r="2" fill="#1c1214"/><circle cx="7" cy="-23" r="2" fill="#1c1214"/><circle cx="-33" cy="-20" r="5" fill="#ff8f7a" opacity=".6"/><circle cx="33" cy="-20" r="5" fill="#ff8f7a" opacity=".6"/><path d="M-20 -1 Q0 8 20 -1 L19 4 Q0 12 -19 4Z" fill="#ef3340"/>${santaHat(2, -56, 0.9, 6)}`);
const PUP = part('pup', -42, -88, 84, 94, `<path d="M-30 -30 C-32 -56 -18 -65 0 -65 C18 -65 32 -56 30 -30 C30 -8 18 2 0 2 C-18 2 -30 -8 -30 -30Z" fill="#fbeedb" stroke="#a9835a" stroke-width="2.500"/><path d="M3 -65 C20 -64 32 -54 30 -34 C22 -28 10 -30 8 -42 C7 -50 6 -58 3 -65Z" fill="#d6985a"/><ellipse cy="-19" rx="16" ry="12.500" fill="#fff"/><path d="M-6.500 -29 h13 q1 7 -6.500 8.500 q-7.500 -1.500 -6.500 -8.500z" fill="#2b1a14"/><circle cx="-21" cy="-20" r="4.500" fill="#ff8f7a" opacity=".5"/><circle cx="21" cy="-20" r="4.500" fill="#ff8f7a" opacity=".5"/><path d="M-17 -2 Q0 8 17 -2 L16 3 Q0 12 -16 3Z" fill="#1fae6a"/>${santaHat(-3, -61, 0.86, -8)}`);
const PUP_EAR = part('pupear', -16, -5, 32, 46, '<path d="M-6 0 C6 -5 14 6 13 20 C12 34 2 39 -5 34 C-13 27 -14 6 -6 0Z" fill="#b87b40" stroke="#7d5126" stroke-width="2.500"/>');
const PAW = part('paw', -14, -11, 28, 24, '<ellipse rx="11" ry="9" fill="#a09390" stroke="#4b4140" stroke-width="2.200"/><path d="M-4 3 v4 M0 4 v4 M4 3 v4" stroke="#4b4140" stroke-width="1.800" stroke-linecap="round"/>');
const PAW2 = part('paw2', -14, -11, 28, 24, '<ellipse rx="11" ry="9" fill="#fff" stroke="#a9835a" stroke-width="2.200"/><path d="M-4 3 v4 M0 4 v4 M4 3 v4" stroke="#a9835a" stroke-width="1.800" stroke-linecap="round"/>');
const KITE = part('kite', -40, -50, 80, 104, '<path d="M0 -44 L32 -8 L0 46 L-32 -8Z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round"/><path d="M0 -44 L32 -8 L0 -8Z" fill="#ff4d5e"/><path d="M0 -44 L-32 -8 L0 -8Z" fill="#ffc21a"/><path d="M-32 -8 L0 46 L0 -8Z" fill="#1fae6a"/><path d="M32 -8 L0 46 L0 -8Z" fill="#2f8dff"/><path d="M0 -44 L32 -8 L0 46 L-32 -8Z M0 -44 V46 M-32 -8 H32" fill="none" stroke="#33415a" stroke-width="2.400" stroke-linejoin="round"/>');
interface GiftSt { t0: number; z: number; x: number; th: Sp; wob: Sp; up: Sp; want: number; cur: number; next: number; opened: number; taps: number; bits: Bit[]; lid: { x: number; y: number; vx: number; vy: number; r: number } | null; kite: { t: number; x: number; y: number; tail: [number, number][] } | null; jig: number; hop: Sp; laugh: number }
const GIFT_MS = 21000, RIM = 84;
const openGift = (s: Stage, st: GiftSt, age: number): void => { st.opened = age; st.want = 1; st.lid = { x: st.x, y: (RIM - 8) * s.k, vx: rnd(230, 330) * s.k * pick([-1, 1]), vy: -430 * s.k, r: 0 }; st.wob.v += 7; st.laugh = 2; burst(s, st.bits, st.x, RIM * s.k, 34, 640, PARTY, ['strip', 'star', 'dot'], { dir: -PI / 2, fan: 1.2, life: 1.7 }); };
const GIFT_ALL: Part[] = [BOX, LID, WOMBAT, PUP, PUP_EAR, PAW, PAW2, STAR, KITE];
const present: Act<GiftSt> = {
  id: 'pl-present', modes: ['page'], kind: 'xmas', ms: GIFT_MS + 500, weight: 1.3, phone: false,
  start: (s) => { warm(s, GIFT_ALL); const c = Math.floor(rnd(0, 3)), [x, z] = hangAt(s, s.w * rnd(0.66, 0.78), 190); return { t0: -1, z, x, th: { p: 0.2, v: 0 }, wob: { p: 0, v: 0 }, up: { p: 0, v: 0 }, want: 0, cur: c, next: c, opened: 0, taps: 0, bits: [], lid: null, kite: null, jig: 1800, hop: { p: 0, v: 0 }, laugh: 0 }; },
  draw(s0, now, st) {
    const age = cue(s0, st, now, GIFT_ALL); if (age < 0 || age > GIFT_MS) return;
    const s = small(s0, st.z), { g, k } = s, dt = dtOf(s), y0 = -230 * (1 - hang(age, GIFT_MS - 300, 1300, 1100));
    if (!st.opened && age > 9000) openGift(s, st, age);
    // something in there wants to come out: a crouch, a hop, a rattle
    if (!st.opened && age > st.jig) { st.jig = age + rnd(1100, 1700); st.wob.v += 5; st.hop.v = -190; st.th.v += rnd(-1.6, 1.6); }
    if (age > GIFT_MS - 2300) st.want = 0;
    pend(st.th, 150, 0.9, dt); spring(st.wob, 0, 480, 8, dt); spring(st.hop, 0, 260, 9, dt); st.laugh = max(0, st.laugh - dt);
    if (st.want && st.cur !== st.next) { spring(st.up, -0.15, 500, 26, dt); if (st.up.p < 0.06) { st.cur = st.next; st.up.v = 4; st.wob.v += 5; } } else spring(st.up, st.want, st.want ? 170 : 90, st.want ? 7.5 : 17, dt);
    const up = max(0, st.up.p);
    g.save(); g.translate(st.x, (y0 - 20) * k); g.rotate(st.th.p * 0.5); g.scale(k, k); g.translate(0, 20 + st.hop.p * 0.1); const rat = st.opened ? 0 : sin(s.t / 26) * cl(abs(st.wob.v) * 0.02, 0, 0.09);
    // two ribbons hold the box, and leave the middle free
    cord(g, [[-34, -30], [-49, RIM + 6]], 6, '#b81c30', '#ff8a95'); cord(g, [[34, -30], [49, RIM + 6]], 6, '#b81c30', '#ff8a95');
    g.translate(0, RIM); g.rotate(rat); const q = cl(st.wob.p, -0.3, 0.3);
    if (st.opened) { g.fillStyle = '#0c2f68'; g.beginPath(); g.ellipse(0, 1, 50, 7, 0, 0, TAU); g.fill(); }
    if (up > 0.03) { // the one who springs out, stretched by its own speed
      const st2 = cl(st.up.v * 0.035, -0.22, 0.25), y = 62 - up * 68, lean = sin(s.t / 330) * 0.1 - st.th.v * 0.05;
      g.save(); g.beginPath(); g.rect(-90, -260, 180, 262); g.clip();
      g.strokeStyle = '#5d6f86'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 28; i++) { const f = i / 28; g.lineTo(sin(f * TAU * 3.5) * 13, 30 + (y - 30) * f); } g.stroke(); g.strokeStyle = '#dbe6f2'; g.lineWidth = 2.6; g.stroke();
      at(g, 0, y, lean, 0.88 * (1 - st2), 0.88 * (1 + st2), () => {
        if (st.cur === 0) { put(s, WOMBAT); g.translate(0, -40); eyes(g, 23, 0, 4.6, blink(s.t, 1), sin(s.t / 900)); mouth(g, 26, 7, cl(st.laugh, 0, 0.8)); }
        else if (st.cur === 1) { const flap = cl(st.up.v * 0.16, -0.5, 1.7) + sin(s.t / 170) * 0.12; at(g, -27, -52, 0.25 + flap, 1, 1, () => put(s, PUP_EAR)); at(g, 27, -52, -0.25 - flap, -1, 1, () => put(s, PUP_EAR)); put(s, PUP); g.translate(0, -39); eyes(g, 12, 0, 4.8, blink(s.t, 2), sin(s.t / 800)); mouth(g, 20, 6.5, max(0.55, cl(st.laugh))); }
        else { const r = sin(s.t / 260) * 0.16; at(g, 0, -34, r, 1.12, 1.12, () => { put(s, STAR); eyes(g, 8, -4, 3.8, blink(s.t, 3), sin(s.t / 700)); mouth(g, 4, 5.5, max(0.4, cl(st.laugh))); }); if (st.want && up > 0.7 && odds(0.45, dt) && st.bits.length < 60) burst(s, st.bits, st.x, (RIM + y0) * k, 2, 760, GOLD, ['star', 'star', 'dot'], { dir: -PI / 2, fan: 0.65, life: 1.5 }); }
      });
      g.restore();
    }
    at(g, 0, 58, 0, 1 + q * 0.5, 1 - q * 0.5, () => { g.translate(0, -58); put(s, BOX); if (!st.opened) { const lift = max(0, st.wob.p) * 26; at(g, 0, -4 - lift, sin(s.t / 60) * lift * 0.012, 1, 1, () => put(s, LID)); if (lift > 4) { g.fillStyle = '#12284d'; g.fillRect(-48, 5 - lift, 96, lift - 2); g.fillStyle = '#fff'; for (const d of [-9, 9]) { g.beginPath(); g.arc(d, 5 - lift / 2, min(5, lift * 0.42), 0, TAU); g.fill(); } g.fillStyle = '#12284d'; for (const d of [-8, 10]) { g.beginPath(); g.arc(d, 5 - lift / 2, min(2.6, lift * 0.22), 0, TAU); g.fill(); } } } });
    if (up > 0.6 && st.cur < 2) for (const d of [-1, 1]) { const wave = d > 0 && st.laugh > 0 ? -12 - abs(sin(s.t / 90)) * 16 : 0; at(g, d * 34, 1 + (1 - min(1, up)) * 20 + wave, 0, 1, 1, () => put(s, st.cur ? PAW2 : PAW)); }
    g.restore();
    if (st.lid) { const l = st.lid; l.vy += 1500 * k * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.r += dt * 7 * Math.sign(l.vx); if (l.y > s.h + 100 * k) st.lid = null; else at(g, l.x, l.y, l.r, k, k, () => put(s, LID)); }
    if (st.kite) { // the kite: up on the wind, a loop, and out over the side with its tail behind it
      const o = st.kite; o.t += dt; const f = o.t / 4.4; if (f >= 1) st.kite = null; else {
        const px = o.x, py = o.y; o.x = st.x + (sin(f * 6.6) * 230 * (1 - f * 0.4)) * k + f ** 3 * (s.w + 260 * k - st.x); o.y = (70 + sin(f * PI) * 200 + sin(f * 10) * 46) * k; const a = Math.atan2(o.y - py, o.x - px || 1), lean = cl(cos(a) * 0.45, -0.5, 0.5) + sin(s.t / 210) * 0.08;
        let [lx, ly] = [o.x - sin(lean) * 52 * k, o.y + cos(lean) * 52 * k]; g.strokeStyle = '#33415a'; g.lineWidth = 2.4 * k; g.beginPath(); g.moveTo(lx, ly); for (const p of o.tail) { p[1] += 60 * k * dt; const dx = p[0] - lx, dy = p[1] - ly, d = Math.hypot(dx, dy) || 1, r = min(d, 17 * k); p[0] = lx + dx / d * r; p[1] = ly + dy / d * r; [lx, ly] = p; g.lineTo(lx, ly); } g.stroke();
        o.tail.forEach((p, i) => { if (i % 2) at(g, p[0], p[1], sin(s.t / 160 + i) * 0.6, k, k, () => { g.fillStyle = PARTY[i % 6]; g.beginPath(); g.moveTo(0, 0); g.lineTo(-11, -7); g.lineTo(-11, 7); g.closePath(); g.moveTo(0, 0); g.lineTo(11, -7); g.lineTo(11, 7); g.closePath(); g.fill(); }); });
        at(g, o.x, o.y, lean, k * 1.15 * back(o.t * 2), k * 1.15 * back(o.t * 2), () => { put(s, KITE); g.translate(0, -6); eyes(g, 9, 0, 3.8, blink(s.t, 4)); mouth(g, 8, 5.5, 0.7); }); } }
    drawBits(s, st.bits, dt, cl((GIFT_MS - age - 60) / 400));
  },
  tap(s0, x, y, now, st) {
    const s = small(s0, st.z), age = now - st.t0, cx = st.x, cy = 88 * s.k; if (st.t0 < 0 || age < 700 || age > GIFT_MS - 3300 || abs(x - cx) > 78 * s.k || abs(y - cy) > 72 * s.k) return false;
    st.th.v += (x > cx ? -1 : 1) * 2.6; st.taps++;
    if (!st.opened) { openGift(s, st, age); s.sound('found'); return true; }
    // it ducks, and somebody else comes up; the third time a kite gets away as well
    st.next = (st.cur + 1) % 3; st.laugh = 1.8; st.wob.v += 6; burst(s, st.bits, cx, RIM * s.k, 20, 560, PARTY, ['star', 'strip'], { dir: -PI / 2, fan: 1.1 });
    if (st.taps % 4 === 0 && !st.kite && age < GIFT_MS - 5200) { st.kite = { t: 0, x: cx, y: cy, tail: Array.from({ length: 11 }, () => [cx, cy] as [number, number]) }; s.sound('found'); } else s.sound('pop');
    return true;
  }
};

/* ================= 3. the bonbon ================= */
const HALF = part('half', -132, -40, 140, 80, `<path d="M-70 -12 L-128 -30 L-120 -20 L-128 -10 L-120 0 L-128 10 L-120 20 L-128 30 L-70 12Z" fill="#1fae6a" stroke="#0d7444" stroke-width="2.500" stroke-linejoin="round"/><path d="M-74 -6 L-112 -14 M-74 0 H-112 M-74 6 L-112 14" stroke="#0d7444" stroke-width="2" stroke-linecap="round" opacity=".6"/>
  <path d="M-70 -12 C-62 -28 -56 -29 -48 -29 H0 L-6 -20 L2 -10 L-5 0 L2 10 L-6 20 L0 29 H-48 C-56 29 -62 28 -70 12Z" fill="#ef3340" stroke="#a81526" stroke-width="2.500" stroke-linejoin="round"/><path d="M-46 -28 H-32 V28 H-46Z" fill="#ffd23f"/><path d="M-39 -10 l3 6 6.500 1 -4.700 4.600 1.100 6.400 -5.900 -3 -5.900 3 1.100 -6.400 -4.700 -4.600 6.500 -1z" fill="#ef3340"/><path d="M-57 12 C-54 27 -50 28 -48 28 H-2 L-6 20 L-2 15Z" fill="#7d0f1c" opacity=".28"/><path d="M-26 -20 H-9" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/><rect x="-76" y="-13" width="9" height="26" rx="4" fill="#ffd23f" stroke="#b8860b" stroke-width="2"/>`);
const MOUSE = part('mouse', -30, -62, 60, 66, '<path d="M-14 0 C-18 -20 -8 -28 0 -28 C8 -28 18 -20 14 0Z" fill="#a9b4c4" stroke="#66738a" stroke-width="2"/><ellipse cy="-7" rx="8" ry="8" fill="#e9eef5"/><circle cx="-15" cy="-42" r="9" fill="#a9b4c4" stroke="#66738a" stroke-width="2"/><circle cx="15" cy="-42" r="9" fill="#a9b4c4" stroke="#66738a" stroke-width="2"/><circle cx="-15" cy="-42" r="5" fill="#ffb8c0"/><circle cx="15" cy="-42" r="5" fill="#ffb8c0"/><ellipse cy="-31" rx="15" ry="13" fill="#b9c3d1" stroke="#66738a" stroke-width="2"/><circle cy="-27" r="2.800" fill="#ff7d8a"/><path d="M-12 -40 L-14 -54 L-6 -48 L0 -57 L6 -48 L14 -54 L12 -40 Q0 -45 -12 -40Z" fill="#ffc21a" stroke="#c97d00" stroke-width="1.800" stroke-linejoin="round"/>');
const ARM = part('mousearm', -4, -4, 24, 10, '<path d="M0 0 H14" stroke="#66738a" stroke-width="7" stroke-linecap="round"/><path d="M0 0 H14" stroke="#b9c3d1" stroke-width="4" stroke-linecap="round"/>');
interface CrackSt { t0: number; z: number; toss: number; x: number; th: Sp; pull: Sp; go: number; snap: number; l: Sp; r: Sp; bits: Bit[]; mouse: Sp; cheer: number; jig: number; taps: number; touched: boolean }
const CRACK_MS = 18000;
const CRACK_ALL: Part[] = [HALF, MOUSE, ARM];
const bonbon: Act<CrackSt> = {
  id: 'pl-bonbon', modes: ['page'], kind: 'xmas', ms: CRACK_MS + 500, phone: false,
  start: (s) => { warm(s, CRACK_ALL); const [x, z] = hangAt(s, s.w * rnd(0.68, 0.755), 330, 164); return { t0: -1, z, toss: 0, x, th: { p: 0.12, v: 0 }, pull: { p: 0, v: 0 }, go: 0, snap: 0, l: { p: 0, v: 0 }, r: { p: 0, v: 0 }, bits: [], mouse: { p: 0, v: 0 }, cheer: 0, jig: 2000, taps: 0, touched: false }; },
  draw(s0, now, st) {
    const age = cue(s0, st, now, CRACK_ALL); if (age < 0 || age > CRACK_MS) return;
    const s = small(s0, st.z), { g, k } = s, dt = dtOf(s), y = 66 - 200 * (1 - hang(age, CRACK_MS - 300, 1200)); if (!st.go && age > 8200) st.go = age;
    if (!st.go && age > st.jig) { st.jig = age + rnd(1300, 2000); st.th.v += pick([-1, 1]) * 1.8; st.pull.v += 3.2; }
    spring(st.th, 0, 40, 1.9, dt); st.cheer = max(0, st.cheer - dt);
    // it is pulled: a squeeze first, then longer and longer, trembling, and SNAP
    const f = st.go ? (age - st.go) / 900 : 0; if (!st.snap) spring(st.pull, st.go ? (f < 0.22 ? -0.5 : 0.3 + f * 0.9) : 0, 230, 14, dt);
    if (st.go && !st.snap && f >= 1) { st.snap = age; st.l.v = -8; st.r.v = 8; const lift = st.touched ? 1 : 0.8; burst(s, st.bits, st.x, y * k, 8, 620, PARTY, ['crown'], { dir: -PI / 2, fan: 1.3, life: 3 }); burst(s, st.bits, st.x, y * k, Math.round(46 * lift), 800, PARTY, ['strip', 'strip', 'star', 'dot'], { life: 1.9 }); if (st.touched) s.sound('pop'); }
    const pull = max(-0.3, st.pull.p), tr = st.go && !st.snap ? sin(s.t / 16) * max(0, f - 0.25) * 3.2 : 0;
    if (!st.snap) {
      g.save(); g.translate(st.x, y * k); g.rotate(st.th.p); g.scale(k, k); const e = pull * 34, sy = 1 - pull * 0.2;
      for (const d of [-1, 1]) { cord(g, [[d * (72 + e), -y - 24], [d * (72 + e), 0]], 3.4); at(g, d * e * 0.55 + tr * d, tr * 0.5, 0, -d * (1 + pull * 0.24), sy, () => put(s, HALF)); }
      // paper stretched over the middle, showing light through as it goes
      g.fillStyle = '#ef3340'; g.fillRect(-10 - e * 0.55, -28 * sy, 20 + e * 1.1, 56 * sy); if (pull > 0.3) { g.fillStyle = '#fff2b0'; g.globalAlpha = cl((pull - 0.3) * 1.3); starPath(g, 25 * cl(pull)); g.fill(); g.globalAlpha = 1; }
      at(g, 0, 0, 0, 1 - pull * 0.1, sy, () => { eyes(g, 10, -5, 4.6, st.go ? (f < 0.22 ? 0 : 1.15) : blink(s.t, 2), sin(s.t / 700)); mouth(g, 5, 6, st.go && f > 0.22 ? 0.8 : 0); }); g.restore();
    } else {
      // each half swings down on its own ribbon; paper still trickles out
      pend(st.l, 95, 0.9, dt); pend(st.r, 95, 0.9, dt); const old = age - st.snap; spring(st.mouse, old > 900 ? 1 : 0, 150, 9, dt);
      // left to itself, the mouse throws a pinch of paper now and then, and sets its half swinging
      if (old > 2600 && age > st.toss && age < CRACK_MS - 3200) { st.toss = age + rnd(1900, 2700); st.cheer = 1.2; st.l.v += pick([-1, 1]) * 3.4; burst(s, st.bits, st.x - 92 * k, (y + 40) * k, 12, 460, PARTY, ['strip', 'star', 'dot'], { dir: -PI / 2, fan: 1.1, life: 1.5 }); }
      for (const d of [-1, 1]) { const o = d < 0 ? st.l : st.r, nx = st.x + d * 92 * k, ny = (y - 14) * k, fall = smooth(old / 520), a = -d * 1.4 * fall + o.p * 0.8; cord(g, [[nx, -12], [nx, ny]], 3.4 * k);
        at(g, nx, ny, a, k * -d, k, () => { g.translate(72, 0); put(s, HALF); });
        if (d < 0 && st.mouse.p > 0.02) { const m = st.mouse.p, hop = abs(sin(s.t / 130)) * (st.cheer > 0 ? 9 : 0); at(g, nx, ny + (4 - hop) * k, sin(s.t / 400) * 0.05, k * 0.86 * m, k * 0.86 * m, () => { at(g, 11, -20, -0.9 + sin(s.t / 95) * 0.45, 1, 1, () => put(s, ARM)); at(g, -11, -20, st.cheer > 0 ? 0.9 - sin(s.t / 95) * 0.45 : -0.6, -1, 1, () => put(s, ARM)); put(s, MOUSE); eyes(g, 6, -34, 2.7, blink(s.t, 1)); mouth(g, -23.500, 3.6, st.cheer > 0 ? 0.8 : 0); }); }
        if (old < 2600 && odds(0.22, dt) && st.bits.length < 60) burst(s, st.bits, nx + d * -14 * k, ny + 70 * k, 1, 90, PARTY, ['strip', 'star'], { dir: PI / 2, fan: 0.6 }); }
    }
    drawBits(s, st.bits, dt, cl((CRACK_MS - age - 60) / 400));
  },
  tap(s0, x, y, now, st) {
    const s = small(s0, st.z), age = now - st.t0; if (st.t0 < 0 || age < 700 || age > CRACK_MS - 3000 || y > 158 * s.k || abs(x - st.x) > 150 * s.k) return false;
    if (!st.go) { st.go = age; st.touched = true; st.th.v += x < st.x ? 1.2 : -1.2; burst(s, st.bits, x, y, 10, 360, GOLD, ['star', 'dot'], { life: 0.8 }); s.sound('jingle'); return true; } if (!st.snap) return false;
    const d = x < st.x ? -1 : 1, o = d < 0 ? st.l : st.r; st.taps++; o.v += pick([-1, 1]) * 7; st.cheer = 1.5; const crown = st.taps % 3 === 0;
    burst(s, st.bits, st.x + d * 88 * s.k, 112 * s.k, crown ? 5 : 16, 430, PARTY, crown ? ['crown'] : ['strip', 'star', 'dot'], { dir: PI / 2, fan: 1.4, life: crown ? 2.6 : 1.4 }); s.sound(crown ? 'found' : 'pop'); return true;
  }
};

/* ================= 4. the elf's hide and seek ================= */
const E_HEAD = part('elfhead', -48, -58, 96, 66, '<path d="M-22 -24 C-34 -36 -44 -36 -46 -34 C-44 -20 -34 -14 -22 -15Z M22 -24 C34 -36 44 -36 46 -34 C44 -20 34 -14 22 -15Z" fill="#f4bd95" stroke="#b9784e" stroke-width="2" stroke-linejoin="round"/><circle cy="-20" r="25" fill="#ffd0a8" stroke="#b9784e" stroke-width="2"/><path d="M-24 -28 C-20 -18 -12 -26 -8 -30 C-2 -22 8 -24 12 -30 C16 -24 22 -22 25 -26 L22 -42 H-22Z" fill="#c4531d"/><circle cx="-15" cy="-12" r="4.500" fill="#ff8f7a" opacity=".6"/><circle cx="15" cy="-12" r="4.500" fill="#ff8f7a" opacity=".6"/><ellipse cy="-15" rx="3.600" ry="3" fill="#f0a37c"/>');
const E_HAT = part('elfhat', -34, -34, 70, 50, '<path d="M-24 4 C-22 -18 -8 -30 8 -30 C20 -26 26 -12 25 4Z" fill="#1fae6a" stroke="#0d7444" stroke-width="2"/><path d="M-28 0 l7 9 7 -7 7 8 7 -8 7 8 7 -8 7 7 7 -9 q-28 -9 -56 0z" fill="#ef3340" stroke="#a81526" stroke-width="1.800" stroke-linejoin="round"/>');
const E_TIP = part('elftip', -14, -12, 50, 34, '<path d="M-9 -7 C8 -14 22 -8 28 8 L22 11 C14 4 4 6 -6 8Z" fill="#1fae6a" stroke="#0d7444" stroke-width="2" stroke-linejoin="round"/><circle cx="26" cy="12" r="6.500" fill="#ffd23f" stroke="#b8860b" stroke-width="2"/><path d="M23 13 h6" stroke="#8a6200" stroke-width="1.800" stroke-linecap="round"/>');
const E_BODY = part('elfbody', -26, -46, 52, 58, '<path d="M-13 -40 Q0 -45 13 -40 L20 2 l-6 7 -5 -6 -5 7 -4 -7 -4 7 -5 -7 -5 6 -6 -7Z" fill="#1fae6a" stroke="#0d7444" stroke-width="2" stroke-linejoin="round"/><path d="M-17 -15 L17 -15 L18.500 -7 L-18.500 -7Z" fill="#5b3418"/><rect x="-6" y="-17" width="12" height="12" rx="2" fill="#ffd23f" stroke="#b8860b" stroke-width="1.800"/><path d="M-15 -41 l5 9 5 -7 5 8 5 -8 5 7 5 -9 q-15 -7 -30 0z" fill="#ef3340" stroke="#a81526" stroke-width="1.600" stroke-linejoin="round"/>');
const E_ARM = part('elfarm', -8, -8, 46, 18, '<path d="M0 0 H22" stroke="#0d7444" stroke-width="14" stroke-linecap="round"/><path d="M0 0 H22" stroke="#26bf77" stroke-width="10" stroke-linecap="round"/><path d="M20 -7 V7" stroke="#ef3340" stroke-width="5" stroke-linecap="round"/><circle cx="28" r="7" fill="#ffd0a8" stroke="#b9784e" stroke-width="2"/>');
const E_LEG = part('elfleg', -10, -6, 38, 50, '<path d="M0 0 V28" stroke="#a81526" stroke-width="12" stroke-linecap="butt"/><path d="M0 0 V28" stroke="#fff" stroke-width="9"/><path d="M-4.500 5 H4.500 M-4.500 13 H4.500 M-4.500 21 H4.500" stroke="#ef3340" stroke-width="4"/><path d="M-7 27 H6 C12 28 18 32 23 24 C27 34 20 41 10 41 H-3 Q-8 41 -7 27Z" fill="#ffc21a" stroke="#a8730b" stroke-width="2" stroke-linejoin="round"/>');
const ELF = [E_HEAD, E_HAT, E_TIP, E_BODY, E_ARM, E_LEG];
interface Pose { armL: number; armR: number; legL: number; legR: number; bend: number; head: number; tip: number; open: number; laugh: number; look: number; /** tucked up out of sight, where he leans in */ tucked?: boolean }
/** the whole elf about its hips; arms are measured from straight out, down is positive */
const elf = (s: Stage, p: Pose): void => { const g = s.g;
  if (!p.tucked) { at(g, -7, 2, p.legL, -1, 1, () => put(s, E_LEG)); at(g, 7, 2, p.legR, 1, 1, () => put(s, E_LEG)); }
  g.save(); g.rotate(p.bend); at(g, -12, -34, -p.armL, -1, 1, () => put(s, E_ARM)); put(s, E_BODY); at(g, 12, -34, p.armR, 1, 1, () => put(s, E_ARM));
  g.translate(0, -38); g.rotate(p.head); put(s, E_HEAD); g.translate(0, -18); eyes(g, 9.5, 0, 4.2, p.open, p.look); mouth(g, 9, 6, p.laugh); g.translate(0, -19); at(g, 8, -24, p.tip, 1, 1, () => put(s, E_TIP)); put(s, E_HAT); g.restore(); };
interface Hide { side: 0 | 1 | 2; at: number; from: number }
interface ElfSt { t0: number; bx: number; now: Hide; found: number; peep: Sp; tip: Sp; bits: Bit[]; roll: { x: number; y: number; vx: number; vy: number; a: number; r: number; w: number; z: number } | null; bow: number; last: number; sank: boolean }
const ELF_MS = 22000, PEEK = 2700;
/** a new place to hide: a few tries for one where his head covers nothing of the page's that can be pressed (the page gets the touch as well); failing that, the corner by the page's own buttons */
const spot = (s: Stage, not: number, from: number): Hide => {
  for (let i = 0; i < 12; i++) { const side = pick(([0, 1, 2] as const).filter((x) => x !== not || i > 7)), h: Hide = { side, from, at: side === 2 ? s.w * rnd(0.3, 0.9) : s.h * rnd(0.22, 0.86) }, l = lair(s, h, 1), r = 60 * s.k; if (boxClear(s, l.hx - r, max(2, l.hy - r), l.hx + r, l.hy + r, 48)) return h; }
  return { side: 2, from, at: s.w * 0.836 };
};
/** where the hips are, which way up, and where the head comes to */
const lair = (s: Stage, h: Hide, p: number): { x: number; y: number; r: number; m: number; hx: number; hy: number; z: number } => { const k = s.k, z = 1.3 * k, d = h.side === 1 ? -1 : 1;
  if (h.side === 2) { const y = (p * 118 - 132) * k; return { x: h.at, y, r: PI, m: 1, hx: h.at, hy: y + 58 * z, z: 1.18 * k }; }
  const x = (h.side ? s.w : 0) + d * (p * 116 - 126) * k; return { x, y: h.at, r: 0.62 * d, m: d, hx: x + d * sin(0.62) * 58 * z, hy: h.at - cos(0.62) * 58 * z, z }; };
const ELF_ALL: Part[] = [...ELF, STAR];
const hideSeek: Act<ElfSt> = {
  id: 'pl-elf', modes: ['page'], kind: 'xmas', ms: ELF_MS + 500, weight: 1.4, phone: false,
  start: (s) => { warm(s, ELF_ALL); return { t0: -1, bx: s.w * 0.713, now: spot(s, -1, 300), found: 0, peep: { p: 0, v: 0 }, tip: { p: 0, v: 0 }, bits: [], roll: null, bow: 0, last: 0, sank: false }; },
  draw(s, now, st) {
    const age = cue(s, st, now, ELF_ALL); if (age < 0 || age > ELF_MS) return;
    const { g, k } = s, dt = dtOf(s), a = age - st.now.from, lastCall = age > ELF_MS - 5200;
    if (st.roll) { // found: head over heels, with sparkles behind
      const r = st.roll; r.a += dt; r.vy += 1350 * k * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.r += r.w * dt; if (odds(0.8, dt)) burst(s, st.bits, r.x, r.y, 2, 90, GOLD, ['star', 'dot'], { life: 1.1 });
      at(g, r.x, r.y, r.r, r.z, r.z, () => { g.translate(0, 28); elf(s, { armL: -0.9 + sin(r.a * 20) * 0.5, armR: -0.9 - sin(r.a * 20) * 0.5, legL: 0.6 + sin(r.a * 17) * 0.5, legR: -0.6 + sin(r.a * 17) * 0.5, bend: 0, head: sin(r.a * 9) * 0.15, tip: sin(r.a * 15) * 0.7 - 0.6, open: 1.15, laugh: 1, look: 0 }); });
      if (r.y > s.h + 150 * k) { st.roll = null; if (st.found >= 3 && age < ELF_MS - 5000) { st.bow = age; st.bx = perch(s, s.w * 0.713, 190 * k, 150 * k) ?? s.w * 0.836; } else st.now = spot(s, st.now.side, age + 260); }
    } else if (st.bow) { // three times found: down on a star he comes, and takes his bow
      const b = age - st.bow, inn = hang(b, 5000, 900, 800), x = st.bx, y = (96 - 210 * (1 - inn)) * k, sway = sin(b / 520) * 0.05;
      if (b < 5000) { const bw = smooth((b - 1250) / 420) - smooth((b - 2250) / 380), cheer = b > 2600 && b < 4100 ? 1 : 0, hop = cheer * abs(sin(b / 135)) * 9; spring(st.tip, bw * 0.9 - cheer * sin(b / 135) * 0.7, 90, 6, dt); const jump = cheer * abs(sin(b / 135));
        g.save(); g.translate(x, y); g.rotate(sway); cord(g, [[-34 * k, -y - 20], [-34 * k, 34 * k]], 3 * k); cord(g, [[34 * k, -y - 20], [34 * k, 34 * k]], 3 * k); at(g, 0, 32 * k, 0, k * 1.5, k * 0.42, () => put(s, STAR));
        at(g, 0, (1 - hop) * k, 0, k * 0.82, k * 0.82 * (1 + jump * 0.04), () => elf(s, { armL: bw > 0.05 ? 0.9 - bw * 0.2 : -0.7 * cheer - sin(b / 95) * 0.3 * cheer + 0.7 * (1 - cheer), armR: bw > 0.05 ? 0.7 + bw * 1.7 : -0.7 * cheer + sin(b / 95) * 0.3 * cheer + 0.7 * (1 - cheer), legL: 0.05 + jump * 0.35, legR: -0.05 - jump * 0.35, bend: bw * 0.85, head: bw * 0.35 + (cheer ? sin(b / 180) * 0.12 : 0), tip: st.tip.p, open: bw > 0.4 ? 0 : blink(s.t, 1), laugh: cheer ? 1 : 0.4, look: 0 })); g.restore();
        if (cheer && odds(0.55, dt) && st.bits.length < 56) burst(s, st.bits, x + rnd(-150, 150) * k, 4, 2, 200, PARTY, ['strip', 'star'], { dir: PI / 2, fan: 1 }); }
      if (bwOnce(st, b)) burst(s, st.bits, x, 70 * k, 34, 560, PARTY, ['strip', 'star', 'dot'], { dir: -PI / 2, fan: 1.5, life: 1.6 });
    } else if (!(lastCall && a <= 0) && a > 0 && age < ELF_MS - 250) { // hiding, and not very well
      const out = a > PEEK || age > ELF_MS - 1300, giggle = a > 1150 && a < 2300 ? 1 : 0, target = out ? 0 : a < 620 ? 0.42 : 1; spring(st.peep, target, 190, out ? 26 : 13, dt); spring(st.tip, giggle * sin(s.t / 50) * 0.4 - st.peep.v * 0.16, 120, 7, dt);
      const l = lair(s, st.now, max(0, st.peep.p)), sh = giggle * sin(s.t / 26) * 2.2 * k;
      if (st.peep.p > 0.01) at(g, l.x + sh * 0.5, l.y + sh, l.r, l.z * l.m, l.z, () => elf(s, { armL: 0.5, armR: giggle ? -0.15 : a < 700 ? 1 : -0.9 + sin(s.t / 105) * 0.4, legL: 0.1, legR: -0.1, bend: 0, head: sin(s.t / 420) * 0.09 + giggle * sin(s.t / 26) * 0.03 - (a < 700 ? 0.12 : 0), tip: st.tip.p + (st.now.side === 2 ? -0.4 : 0.1), open: giggle ? 0 : blink(s.t, 2), laugh: giggle ? 0.9 : a < 700 ? 0 : 0.35, look: a < 700 ? 0.9 : a < 1100 ? -0.6 : 0.4, tucked: true }));
      if (out && a > PEEK + 420) { if (!lastCall) st.now = spot(s, st.now.side, age + rnd(120, 420)); else st.now.from = 1e9; }
    }
    drawBits(s, st.bits, dt, cl((ELF_MS - age - 60) / 400));
  },
  tap(s, x, y, now, st) {
    const age = now - st.t0, a = age - st.now.from; if (st.t0 < 0) return false; if (st.bow) { const b = age - st.bow; if (b > 700 && b < 3600 && near(x, y, st.bx, 66 * s.k, 74 * s.k)) { burst(s, st.bits, x, y, 16, 440, PARTY, ['star', 'strip']); s.sound('jingle'); return true; } return false; }
    if (st.roll || a < 250 || st.peep.p < 0.25 || age > ELF_MS - 3000) return false; const l = lair(s, st.now, st.peep.p); if (!near(x, y, l.hx, l.hy, 66 * s.k)) return false;
    st.found++; const side = st.now.side, d = side === 1 ? -1 : side === 0 ? 1 : pick([-1, 1]); st.roll = { x: l.hx, y: l.hy, vx: d * rnd(210, 300) * s.k, vy: (side === 2 ? -120 : -560) * s.k, a: 0, r: l.r, w: d * rnd(7, 9), z: l.z }; st.peep = { p: 0, v: 0 };
    burst(s, st.bits, l.hx, l.hy, 12 + st.found * 8, 480, GOLD, ['star', 'dot', 'star']); s.sound(st.found >= 3 ? 'found' : 'jingle'); return true;
  }
};
/** once, as he comes up from his bow */
const bwOnce = (st: ElfSt, b: number): boolean => { if (!st.sank && b > 2650) { st.sank = true; return true; } return false; };

/* ================= 5. the cockatoo and the fairy lights ================= */
const C_BODY = part('cockbody', -34, -76, 92, 92, '<path d="M14 -18 L44 4 L38 7 L42 12 L32 11 L30 14 L2 -4Z" fill="#eef3f8" stroke="#8fa3b8" stroke-width="2.200" stroke-linejoin="round"/><path d="M-12 -70 C4 -76 20 -56 26 -34 C30 -16 16 0 -2 0 C-22 -1 -28 -18 -25 -36 C-23 -50 -22 -64 -12 -70Z" fill="#fff" stroke="#8fa3b8" stroke-width="2.200"/><path d="M-20 -34 q5 5 10 0 M-18 -20 q5 5 10 0 M-6 -28 q5 5 10 0 M-6 -12 q5 5 10 0" stroke="#cbd7e3" stroke-width="2.200" fill="none" stroke-linecap="round"/>');
const C_WING = part('cockwing', -12, -12, 40, 72, '<path d="M-6 -6 C8 -12 22 2 24 20 C26 36 22 48 16 56 L12 48 L8 53 L4 44 L-1 47 C-8 34 -14 8 -6 -6Z" fill="#fff" stroke="#8fa3b8" stroke-width="2.200" stroke-linejoin="round"/><path d="M14 8 C18 20 18 32 15 42 M6 6 C9 18 10 28 8 38" stroke="#ffe27a" stroke-width="3" fill="none" stroke-linecap="round"/>');
const C_HEAD = part('cockhead', -36, -44, 64, 62, '<path d="M-16 -12 C-16 -28 -4 -34 6 -31 C18 -27 22 -14 18 0 C14 12 -6 12 -12 4Z" fill="#fff" stroke="#8fa3b8" stroke-width="2.200"/><circle cx="3" cy="-8" r="5" fill="#ffe27a" opacity=".9"/><path d="M-12 -21 C-24 -22 -32 -12 -28 2 C-24 -3 -20 -5 -13 -4 C-10 -9 -9 -16 -12 -21Z" fill="#3d4656" stroke="#222a36" stroke-width="2" stroke-linejoin="round"/><path d="M-22 -16 q-5 4 -5 10" stroke="#8792a5" stroke-width="2.200" fill="none" stroke-linecap="round"/>');
const C_JAW = part('cockjaw', -14, -5, 20, 16, '<path d="M0 -3 C-6 -3 -10 0 -10 3 C-6 8 1 8 4 3Z" fill="#3d4656" stroke="#222a36" stroke-width="2" stroke-linejoin="round"/>');
const C_PLUME = part('cockplume', -8, -40, 24, 44, '<path d="M0 2 C-6 -12 -4 -28 10 -37 C9 -24 9 -10 4 2Z" fill="#ffd21f" stroke="#c99700" stroke-width="2" stroke-linejoin="round"/>');
const C_FOOT = part('cockfoot', -9, -9, 18, 18, '<path d="M-5 -6 V4 M0 -7 V5 M5 -6 V4" stroke="#4a5464" stroke-width="4.200" stroke-linecap="round"/>');
const COCK = [C_BODY, C_WING, C_HEAD, C_JAW, C_PLUME, C_FOOT];
const BULBS = ['#ff3b4e', '#ffb91a', '#22c27a', '#3f9bff', '#c45dff'];
/** a fairy light, hanging from its cap at (0, 0) */
const bulb = (g: G, c: string, glow: number): void => { g.save(); g.fillStyle = c; g.globalAlpha = 0.16 * glow; g.beginPath(); g.arc(0, 15, 27, 0, TAU); g.fill(); g.globalAlpha = 0.24 * glow; g.beginPath(); g.arc(0, 15, 19, 0, TAU); g.fill(); g.globalAlpha = 1;
  g.strokeStyle = 'rgba(40,20,30,.45)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-5, 4); g.bezierCurveTo(-15, 14, -9, 24, 0, 30); g.bezierCurveTo(9, 24, 15, 14, 5, 4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-4, 13, 2.4, 5, 0.3, 0, TAU); g.fill(); g.fillStyle = '#2d5a43'; g.fillRect(-5.500, -3, 11, 9); g.restore(); };
interface Drop { x: number; y: number; vx: number; vy: number; r: number; c: string; hops: number }
interface CockSt { t0: number; z: number; flap: number; x: number; phase: 'come' | 'steal' | 'dance' | 'oops' | 'loop' | 'go'; from: number; c: number; has: boolean; left: boolean; crest: Sp; head: Sp; neck: Sp; sq: Sp; sw: Sp; drops: Drop[]; bits: Bit[]; hits: number }
const COCK_MS = 21000;
const cockatoo: Act<CockSt> = {
  id: 'pl-cockatoo', modes: ['page'], kind: 'xmas', ms: COCK_MS + 500, weight: 1.3, phone: false,
  start: (s) => { warm(s, COCK); const [x, z] = hangAt(s, s.w * rnd(0.665, 0.77), 236, 160); return { t0: -1, z, flap: 0, x, phase: 'come', from: 700, c: Math.floor(rnd(0, 5)), has: false, left: true, crest: { p: 0, v: 0 }, head: { p: 0, v: 0 }, neck: { p: 0, v: 0 }, sq: { p: 0, v: 0 }, sw: { p: 0, v: 0 }, drops: [], bits: [], hits: 0 }; },
  draw(s0, now, st) {
    const age = cue(s0, st, now, COCK); if (age < 0 || age > COCK_MS) return;
    const s = small(s0, st.z), { g, k } = s, dt = dtOf(s), a = age - st.from, bar = 138 - 232 * (1 - hang(age, COCK_MS - 200, 1100, 900)), go = (p: CockSt['phase']): void => { st.phase = p; st.from = age; };
    if (age > COCK_MS - 3000 && st.phase !== 'go' && st.phase !== 'loop') go('go');
    let crest = 0.12, head = 0, neck = 0, fly = 0, x = 0, y = 0, turn = 0, wing = 0, jaw = 0, look = 0;
    if (st.phase === 'come') { const f = cl(a / 1500), e = 1 - (1 - f) ** 2; x = (s.w + 130 * k - st.x) / k * (1 - e); y = -sin(f * PI) * -34 - (1 - e) * 10; fly = f < 1 ? 1 : 0; crest = 0.6; if (f >= 1) { st.sq.v = 6; st.sw.v += 1.6; go('steal'); } }
    else if (st.phase === 'steal') { // a look this way, a look that way, then up on tiptoe for a tug
      if (a < 1300) { look = a < 650 ? -1 : 1; head = a < 650 ? 0.18 : -0.12; crest = 0.05; neck = -3; } else { const r = smooth((a - 1300) / 350), tug = a > 1700 ? abs(sin((a - 1700) / 130)) : 0; neck = 25 * r - tug * 7; head = 0.8 * r; x = -3 * r; crest = 0.3 + tug * 0.4; y = -5 * r; jaw = 0.35 * r; if (a > 2550) { st.left = false; st.has = true; st.sq.v = 5; burst(s, st.bits, st.x - 40 * k, 24 * k, 10, 300, GOLD, ['star', 'dot'], { life: 0.8 }); go('dance'); } } }
    else if (st.phase === 'dance') { const b = a / 1000 * PI * 2.1; crest = 0.75 + 0.25 * sin(b * 2); head = sin(b) * 0.3; neck = 4 + sin(b * 2) * 5; x = sin(b / 2) * 7; y = -abs(sin(b)) * 5; wing = max(0, sin(b)) * 0.5; look = sin(b / 2); }
    else if (st.phase === 'oops') { crest = a < 700 ? 1.15 : 0.1; jaw = a < 600 ? 0.8 : 0; head = a < 600 ? -0.1 : -0.42; neck = a < 600 ? 7 : -4; wing = a < 650 ? 0.9 + sin(a / 40) * 0.4 : 0; look = a < 700 ? -1 : sin(a / 260); if (a > 1500) { if (st.hits >= 3) go('loop'); else { st.c = (st.c + 1 + Math.floor(rnd(0, 3))) % 5; st.left = true; go('steal'); st.from = age - 700; } } }
    else if (st.phase === 'loop') { // no more bulbs: he shows off instead, twice round the bar
      const f = cl((a - 300) / 1900); turn = -(f * f * (3 - 2 * f)) * TAU * 2 + (a < 300 ? sin(a / 300 * PI) * 0.3 : 0); crest = 1; wing = f < 1 ? 1.1 : 1.3 + sin(s.t / 60) * 0.5; jaw = 0.6; if (f < 1 && odds(0.5, dt)) burst(s, st.bits, st.x, bar * k, 1, 330, PARTY, ['star', 'strip']); if (f >= 1 && a < 2240) burst(s, st.bits, st.x, 50 * k, Math.round(24 * dt * 30) /* (24 a frame at 30 a second) */, 560, PARTY, ['star', 'strip', 'dot'], { dir: -PI / 2, fan: 1.4 }); if (a > 3300) { if (age > COCK_MS - 5200) go('go'); else { st.left = true; st.hits = 0; st.c = (st.c + 2) % 5; go('steal'); } } }
    else { const f = a / 1500; if (f < 0.2) { y = 6 * sin(f / 0.2 * PI); neck = -6; } else { fly = 1; const e = (f - 0.2) / 0.8; x = -e * e * 760; y = -e * e * 210 - sin(min(1, e * 2) * PI) * 6; } crest = 0.8; }
    if (st.flap > 0) { st.flap -= dt; wing = max(wing, 0.9 + sin(s.t / 40) * 0.45); crest = 1.1; jaw = max(jaw, 0.7); y -= abs(sin(st.flap * 14)) * 7; }
    spring(st.crest, crest, 150, 10, dt); spring(st.head, head, 190, 14, dt); spring(st.neck, neck, 210, 14, dt); spring(st.sq, 0, 300, 10, dt); pend(st.sw, 126, 0.8, dt);
    // his swing: a stick of peppermint rock on two cords
    const sx = st.x + sin(st.sw.p) * 40 * k, by = bar * k;
    for (const d of [-1, 1]) cord(g, [[st.x + d * 66 * k, -14], [sx + d * 66 * k, by]], 3 * k);
    if (by > -40 * k) { g.lineCap = 'round'; g.strokeStyle = '#b3152a'; g.lineWidth = 12 * k; g.beginPath(); g.moveTo(sx - 74 * k, by); g.lineTo(sx + 74 * k, by); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 8.500 * k; g.stroke(); g.strokeStyle = '#ef3340'; g.lineWidth = 6 * k; g.lineCap = 'butt'; g.beginPath(); for (let i = -4; i <= 4; i++) { g.moveTo(sx + (i * 16 - 4) * k, by + 4 * k); g.lineTo(sx + (i * 16 + 4) * k, by - 4 * k); } g.stroke(); }
    // the light he is after, on a loop of green wire
    const inn = hang(age - 200, COCK_MS - 400, 900, 700), wy = (12 - 100 * (1 - inn)) * k; g.strokeStyle = '#1d6b45'; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(st.x - 84 * k, wy - 8 * k); g.quadraticCurveTo(st.x - 40 * k, wy + 9 * k, st.x + 4 * k, wy - 8 * k); g.stroke();
    if (st.left) { const j = st.phase === 'steal' && a > 1700 ? sin(s.t / 24) * 0.25 : sin(s.t / 500) * 0.08; at(g, st.x - 40 * k, wy + 3 * k, j, k * 0.85, k * 0.85, () => bulb(g, BULBS[st.c], 0.8 + sin(s.t / 200) * 0.2)); }
    if (!(st.phase === 'come' && a <= 0) && !(st.phase === 'go' && a > 1560)) { const q = cl(st.sq.p, -0.2, 0.25), fl = sin(s.t / 42);
      at(g, sx + x * k, by + (y - 3) * k, turn + fly * (st.phase === 'go' ? -0.5 : -0.35), k * 1.1 * (1 + q), k * 1.1 * (1 - q), () => {
        if (fly || wing) at(g, 8, -52, fly ? -1.9 + fl * 0.95 : -wing * 1.5, 0.92, 0.92, () => put(s, C_WING)); put(s, C_BODY); for (const d of [-9, 7]) at(g, d, 2, fly ? 0.7 : 0, 1, 1, () => put(s, C_FOOT));
        g.save(); g.translate(-7 - st.neck.p * 0.15, -62 - st.neck.p); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(1, 8, 13, 14 + max(0, st.neck.p) * 0.6, 0, 0, TAU); g.fill(); g.rotate(st.head.p);
        for (let i = 4; i >= 0; i--) at(g, 4 + i * 2.6, -25 + i * 3.4, -0.75 + i * 0.2 + 0.75 * (1 - st.crest.p) + st.crest.p * i * 0.17, 1 - i * 0.07, 1 - i * 0.08, () => put(s, C_PLUME));
        at(g, -13, 0, -jaw, 1, 1, () => put(s, C_JAW)); put(s, C_HEAD); const op = blink(s.t, 2); g.fillStyle = '#1c2430'; g.beginPath(); g.ellipse(-2 + look * 1.2, -16, 4.2, 4.6 * max(0.15, op), 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-3 + look * 2, -17.500, 1.6, 0, TAU); g.fill();
        if (st.has) at(g, -25, 1, 0.25 - st.head.p - turn + sin(s.t / 170) * 0.2, 0.95, 0.95, () => bulb(g, BULBS[st.c], 1)); g.restore();
        at(g, 12, -54, fly ? -1.5 - fl * 0.95 : -wing - 0.06, 1, 1, () => put(s, C_WING)); }); }
    for (let i = st.drops.length - 1; i >= 0; i--) { const d = st.drops[i]; d.vy += 1400 * k * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.r += dt * 6 * Math.sign(d.vx); if (d.y > s.h - 26 * k && d.vy > 0) { d.hops++; d.vy *= -0.5; d.y = s.h - 26 * k; if (d.hops > 2) { burst(s, st.bits, d.x, d.y, 24, 520, [d.c, ...GOLD], ['star', 'dot'], { dir: -PI / 2, fan: 1.3, life: 1.2 }); st.drops.splice(i, 1); continue; } } at(g, d.x, d.y, d.r, k * 1.15, k * 1.15, () => { g.translate(0, -15); bulb(g, d.c, 1); }); }
    drawBits(s, st.bits, dt, cl((COCK_MS - age - 60) / 400));
  },
  tap(s0, x, y, now, st) {
    const s = small(s0, st.z), age = now - st.t0; if (st.t0 < 0 || age > COCK_MS - 4600 || st.phase === 'come' || st.phase === 'go' || !near(x, y, st.x - 6 * s.k, 76 * s.k, 84 * s.k)) return false;
    st.sw.v += x > st.x ? -2.2 : 2.2; st.crest.v += 8; st.sq.v += 3;
    if (st.has) { st.has = false; st.hits++; st.drops.push({ x: st.x - 40 * s.k, y: 60 * s.k, vx: rnd(-150, -60) * s.k, vy: -160 * s.k, r: 0, c: BULBS[st.c], hops: 0 }); st.phase = 'oops'; st.from = age; burst(s, st.bits, x, y, 12, 420, ['#fff3b8', ...GOLD], ['star', 'dot'], { life: 1 }); s.sound(st.hits >= 3 ? 'found' : 'pop'); }
    else { st.flap = 0.65; burst(s, st.bits, x, y, 14, 380, ['#fff', '#ffe27a', ...GOLD], ['star', 'dot'], { life: 0.9 }); s.sound('jingle'); }
    return true;
  }
};

/* ================= 6. New Year: balloons inside balloons ================= */
const BCOL: [string, string][] = [['#ff4d8d', '#b81c58'], ['#8a4dff', '#5520b8'], ['#ffb91a', '#b87600'], ['#19b8c9', '#0b7480'], ['#ff6b3d', '#b83a12']];
const BALLOON = BCOL.map(([c, dk], i) => part(`balloon${i}`, -44, -98, 88, 104, `<path d="M-6 1 L0 -8 L6 1Z" fill="${dk}" stroke="${dk}" stroke-width="2" stroke-linejoin="round"/><path d="M0 -7 C-20 -14 -38 -34 -38 -56 C-38 -80 -22 -94 0 -94 C22 -94 38 -80 38 -56 C38 -34 20 -14 0 -7Z" fill="${c}" stroke="${dk}" stroke-width="2.500"/><path d="M20 -86 C42 -66 34 -28 0 -9 C20 -15 37 -35 37 -56 C37 -70 31 -81 20 -86Z" fill="${dk}" opacity=".35"/><path d="M-27 -62 C-26 -74 -20 -81 -12 -84" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".75" fill="none"/><circle cx="-18" cy="-45" r="5" fill="#fff" opacity=".3"/><circle cx="18" cy="-45" r="5" fill="#fff" opacity=".3"/>`));
interface Ball { side: number; y: number; from: number; c: number; lvl: number; q: Sp; seed: number; wow: number; gone: boolean; fly: number; up: number }
interface BallSt { t0: number; b: Ball[]; bits: Bit[]; pops: number }
const BALL_MS = 21000, SIZE = [1.06, 0.8, 0.58];
const ballAt = (s: Stage, o: Ball, age: number): [number, number] => { const z = SIZE[min(2, o.lvl)], x = (36 + sin(age / 900 + o.seed) * 7) * s.k; return [o.side ? s.w - x : x, o.y - 52 * z * s.k]; };
const BALL_ALL: Part[] = [...BALLOON, STAR];
const balloons: Act<BallSt> = {
  id: 'pl-balloons', modes: ['page'], kind: 'ny', ms: BALL_MS + 500, weight: 1.4, phone: false,
  start: (s) => { warm(s, BALL_ALL); const f = Math.random() < 0.5 ? 0 : 1; return { t0: -1, b: Array.from({ length: 8 }, (_, i) => ({ side: (i + f) % 2, y: s.h + 130 * s.k, from: 200 + i * 1250, c: (i * 2 + f) % 5, lvl: 0, q: { p: 0, v: 0 }, seed: i * 1.9, wow: 0, gone: false, fly: 0, up: 0 })), bits: [], pops: 0 }; },
  draw(s, now, st) {
    const age = cue(s, st, now, BALL_ALL); if (age < 0 || age > BALL_MS) return;
    const { g, k } = s, dt = dtOf(s), rise = (s.h + 330 * k) / 10.2;
    for (const o of st.b) { if (age < o.from || o.gone) continue; spring(o.q, 0, 260, 7, dt); o.wow = max(0, o.wow - dt); if (o.wow < 0.5) o.y -= rise * dt; const [cx, cy] = ballAt(s, o, age), tilt = cos(age / 900 + o.seed) * 0.12 * (o.side ? -1 : 1);
      if (o.lvl > 2) { // the last thing inside: a star, that spins a moment and shoots up
        o.fly += dt; o.up += (o.fly > 0.55 ? 1700 : 0) * k * dt; o.y -= o.up * dt; star(s, cx, cy, k * 1.3 * back(o.fly * 3), o.fly * 7 * smooth(1 - o.fly), o.fly > 0.4 && o.fly < 0.6 ? 0.2 : -min(0.2, o.up / 6000), 0.9); if (o.fly > 0.55 && odds(0.7, dt)) burst(s, st.bits, cx, cy + 30 * k, 1, 80, GOLD, ['star', 'dot'], { life: 0.8 }); if (cy < -80 * k) o.gone = true; continue; }
      if (o.y < -120 * k) { o.gone = true; continue; }
      const z = SIZE[o.lvl] * k, bx = cx, q = cl(o.q.p, -0.3, 0.3); g.strokeStyle = '#7d8ea3'; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(bx, o.y); for (let i = 1; i <= 8; i++) g.lineTo(bx + sin(i * 0.8 - age / 210 + o.seed) * i * 1.1 * k, o.y + i * 10 * k); g.stroke();
      at(g, bx, o.y, tilt, z * (1 + q), z * (1 - q), () => { put(s, BALLOON[o.c]); g.translate(0, -56); const w = o.wow > 0; eyes(g, 12, 0, w ? 6.4 : 5.2, blink(s.t, 1 + (o.seed % 3)), o.side ? -0.6 : 0.6); mouth(g, 11, 7.5, w ? 1 : 0.3 + 0.2 * sin(s.t / 400 + o.seed)); });
    }
    drawBits(s, st.bits, dt, cl((BALL_MS - age - 60) / 400));
  },
  tap(s, x, y, now, st) {
    const age = now - st.t0; if (st.t0 < 0) return false;
    for (const o of st.b) { if (o.gone || o.lvl > 2 || age < o.from || age > BALL_MS - 1800) continue; const [cx, cy] = ballAt(s, o, age); if (!near(x, y, cx, cy, 56 * s.k)) continue;
      const dir = o.side ? PI : 0; burst(s, st.bits, cx, cy, 22, 620, [BCOL[o.c][0], ...PARTY], ['strip', 'strip', 'star', 'dot'], { dir, fan: 1.7, life: 1.4 }); st.pops++; const z0 = SIZE[o.lvl]; o.lvl++; o.c = (o.c + 1) % 5; o.q.v = -7; o.wow = 1.1; if (o.lvl < 3) o.y -= 52 * (z0 - SIZE[o.lvl]) * s.k;
      s.sound(o.lvl > 2 ? 'found' : 'pop'); return true; }
    return false;
  }
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ACTS: Act<any>[] = [baubles, present, bonbon, hideSeek, cockatoo, balloons];
