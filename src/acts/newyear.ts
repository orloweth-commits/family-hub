import type { Act, Stage } from './types';
import type { Land, V3 } from './tracker';
import { vec, dot, wrap, clamp, smooth, makeLand, trace, SHAPES, CITIES, SEA, HOME, geom, spark, sheet, still } from './tracker';

/* ------------------------------------------------------------------ *
 * New Year around the world: the Santa globe's sibling. Midnight sweeps round the Earth as a ribbon of light, from Kiritimati
 * (6 pm in Perth on New Year's Eve) to the last islands (8 pm on New Year's Day), lighting a lantern in each place as it goes.
 * `yearAt` is the whole story, from the clock alone; NYGLOBE draws it. No words are drawn here: the page shows `line` and `sub`.
 * ------------------------------------------------------------------ */

const { PI, sin, cos, abs, min, max, sqrt, atan2, asin, exp, round, floor, ceil, hypot } = Math;
const TAU = PI * 2, RAD = PI / 180, HOUR = 3.6e6;

/* ---------------- the night the year turns ---------------- */
export interface YearNow {
  phase: 'before' | 'rolling' | 'home' | 'done';
  year: number;
  lon: number;
  count: number; total: number;
  latest: string; next: string; nextMin: number;
  line: string; sub: string;
}

/** hours ahead of UTC on 31 December and 1 January (daylight saving counted where it is on then), where its lantern hangs, its name
 *  as a sentence says it, and 1 when it is 'on' it, not 'in' it. From east to west; the first of each hour is the one a sentence names */
type Place = readonly [off: number, lon: number, lat: number, name: string, on?: 1];
const PLACES: readonly Place[] = [
  [14, -157.4, 1.9, 'Kiritimati', 1],
  [13, 174.8, -41.3, 'New Zealand'], [13, -171.8, -13.8, 'Samoa'],
  [12, 178.4, -18.1, 'Fiji'],
  [11, 151.2, -33.9, 'eastern Australia'],
  [10.5, 138.6, -34.9, 'Adelaide'],
  [10, 153, -27.5, 'Queensland'], [10, 147.2, -9.4, 'Papua New Guinea'],
  [9.5, 130.8, -12.5, 'Darwin'],
  [9, 139.7, 35.7, 'Japan'],
  [8, 116.4, 39.9, 'China'], [8, 103.8, 1.3, 'Singapore'], [8, 115.2, -8.6, 'Bali'],
  [7, 100.5, 13.8, 'Thailand'],
  [6, 90.4, 23.8, 'Bangladesh'],
  [5.5, 78, 21, 'India'],
  [5, 67, 24.9, 'Pakistan'],
  [4, 55.3, 25.2, 'Dubai'],
  [3, 37.6, 55.8, 'Moscow'], [3, 36.8, -1.3, 'Kenya'],
  [2, 31.2, 30, 'Egypt'], [2, 28, -26.2, 'South Africa'],
  [1, 2.5, 46.8, 'France'], [1, 12.5, 41.9, 'Italy'],
  [0, -1.5, 52.6, 'Britain'],
  [-1, -25.7, 37.7, 'the Azores'],
  [-3, -43.2, -22.9, 'Brazil'], [-3, -58.4, -34.6, 'Argentina'],
  [-4, -59.6, 13.1, 'Barbados'],
  [-5, -74, 40.7, 'New York'], [-5, -77, -12, 'Peru'],
  [-6, -87.6, 41.9, 'Chicago'], [-6, -99.1, 19.4, 'Mexico City'],
  [-7, -105, 39.7, 'the Rocky Mountains'],
  [-8, -118.2, 34, 'Los Angeles'],
  [-9, -149.9, 61.2, 'Alaska'],
  [-10, -157.9, 21.3, 'Hawaii'],
  [-11, -177.4, 28.2, 'Midway Island', 1],
  [-12, -176.5, 0.2, 'Baker Island', 1],
];
const NP = PLACES.length, OFF0 = PLACES[0][0], OFF1 = PLACES[NP - 1][0];
/** the meridian where the very first midnight falls (210 east, the same as 150 west) and how far the line then travels */
const LAM0 = OFF0 * 15, SWEEP = (OFF0 - OFF1) * 15;

interface Tally {
  phase: YearNow['phase']; year: number;
  /** 00:00 UTC on 1 January; the first and the last midnight on Earth; the house's own */
  base: number; tFirst: number; tLast: number; tHome: number;
  /** the line's meridian, not wrapped: 210 at the first midnight, down to -180 at the last */
  lam: number;
  count: number; iLatest: number; iNext: number; tNext: number;
}
/** everything the picture needs, in numbers. `tz` is the house's getTimezoneOffset (minutes behind UTC) */
const tally = (ms: number, tz: number): Tally => {
  const y0 = new Date(ms).getUTCFullYear(), b0 = Date.UTC(y0, 0, 1);
  /* until five days after the last island has turned, the year is this one; after that, the next */
  const year = ms < b0 + (132 - OFF1) * HOUR ? y0 : y0 + 1, base = year === y0 ? b0 : Date.UTC(year, 0, 1);
  const tFirst = base - OFF0 * HOUR, tLast = base - OFF1 * HOUR, tHome = base + tz * 60000;
  let count = 0; while (count < NP && base - PLACES[count][0] * HOUR <= ms) count++;
  let iLatest = count - 1; while (iLatest > 0 && PLACES[iLatest - 1][0] === PLACES[iLatest][0]) iLatest--;
  const iNext = count < NP ? count : -1, tNext = iNext < 0 ? 0 : base - PLACES[iNext][0] * HOUR;
  const phase = ms < tFirst ? 'before' : ms >= tLast ? 'done' : ms >= tHome ? 'home' : 'rolling';
  const lam = LAM0 - clamp((ms - tFirst) / HOUR, 0, OFF0 - OFF1) * 15;
  return { phase, year, base, tFirst, tLast, tHome, lam, count, iLatest, iNext, tNext };
};
/** "in 3 hours", "in 1 hour 12 minutes", "in 9 minutes", "in a minute" */
const dur = (ms: number): string => {
  const m = max(1, ceil(ms / 60000 - 1e-9));
  if (m === 1) return 'in a minute';
  if (m < 60) return `in ${m} minutes`;
  if (m >= 2160) return `in ${round(m / 1440)} days`;
  if (m >= 360) return `in ${round(m / 60)} hours`;
  const h = floor(m / 60), r = m % 60, hs = h === 1 ? '1 hour' : `${h} hours`;
  return r === 0 ? `in ${hs}` : `in ${hs} ${r === 1 ? '1 minute' : `${r} minutes`}`;
};
const at = (i: number): string => `${PLACES[i][4] ? 'on' : 'in'} ${PLACES[i][3]}`;

export const yearAt = (now: Date): YearNow => {
  const ms = now.getTime(), T = tally(ms, now.getTimezoneOffset()), y = T.year;
  const latest = T.iLatest >= 0 ? PLACES[T.iLatest][3] : '', next = T.iNext >= 0 ? PLACES[T.iNext][3] : '';
  const nextMin = T.iNext >= 0 ? max(1, ceil((T.tNext - ms) / 60000 - 1e-9)) : 0;
  const lon = T.phase === 'before' ? wrap(LAM0) : T.phase === 'done' ? 180 : wrap(T.lam);
  let line: string, sub: string;
  if (T.phase === 'before') { line = `The first place on Earth turns to ${y} ${dur(T.tFirst - ms)}.`; sub = `It starts far out in the Pacific, ${at(0)}.`; }
  else if (T.phase === 'done') { line = `The whole world is in ${y} now.`; sub = 'Happy New Year, everyone!'; }
  else if (T.phase === 'home') { line = `Happy New Year! It is ${y} here.`; sub = `Midnight is on its way to ${next} now.`; }
  else {
    line = `It is already ${y} ${at(max(0, T.iLatest))}!`;
    /* when the house turns next (with the next place or before it), say so */
    sub = T.tHome <= T.tNext ? `Next: us, here at home, ${dur(T.tHome - ms)}.` : `Next: ${next}, ${dur(T.tNext - ms)}.`;
  }
  return { phase: T.phase, year: y, lon, count: T.count, total: NP, latest, next, nextMin, line, sub };
};

/* ---------------- the picture ---------------- */
const COLS = ['#ffd23f', '#ff7eb6', '#6fe3ff', '#ffffff', '#b7f36b', '#c9a2ff', '#ff9d4d'] as const, NC = COLS.length;
/** a steady pretend-random number from two numbers, 0 to 1 */
const hash = (a: number, b: number): number => { const x = sin(a * 127.1 + b * 311.7) * 43758.5453; return x - floor(x); };
const mod360 = (d: number): number => ((d % 360) + 360) % 360;
/** 5 x 7 lamps for each digit, a row in each number */
const DIGITS: readonly (readonly number[])[] = [
  [14, 17, 19, 21, 25, 17, 14], [4, 12, 4, 4, 4, 4, 14], [14, 17, 1, 2, 4, 8, 31], [31, 2, 4, 2, 1, 17, 14], [2, 6, 10, 18, 31, 2, 2],
  [31, 16, 30, 1, 1, 17, 14], [6, 8, 16, 30, 17, 17, 14], [31, 1, 2, 4, 8, 8, 8], [14, 17, 17, 14, 17, 17, 14], [14, 17, 17, 15, 1, 2, 12],
];

interface NSt {
  land: Land[]; lights: Float32Array; stars: Float32Array; glit: Float32Array; trail: Float32Array; pv: Float32Array;
  px: Float32Array; py: Float32Array; pz: Float32Array; tapAt: Float64Array; homeTap: number; hx: number; hy: number; hr: number;
  bg: HTMLCanvasElement | null; fg: HTMLCanvasElement | null; sR: number; q: number; cv: HTMLCanvasElement | null; cg: CanvasRenderingContext2D | null;
  /** the centre the globe eases to follow, and the one last painted (with its basis, the line's place and when) */
  lon: number; lat: number; rLon: number; rLat: number; rR: number; rT: number; rLam: number; rNight: number; E: V3; N: V3; C: V3;
  spin: number; spinV: number; seed: number;
  lampOff: HTMLCanvasElement | null; lampOn: HTMLCanvasElement | null; lampU: number;
  banOn: HTMLCanvasElement | null; banOff: HTMLCanvasElement | null; banKey: string; bx: number; by: number; bw: number; banTap: number;
  ovBase: number; ovT: number;
}

/** a point of the world on the screen, left in PX, PY (px from the globe's centre) and PZ (above 0: on the near side) */
let PX = 0, PY = 0, PZ = 0;
const prj = (lon: number, lat: number, E: V3, N: V3, C: V3, R: number): void => {
  const c = cos(lat * RAD), X = c * cos(lon * RAD), Y = c * sin(lon * RAD), Z = sin(lat * RAD);
  PX = (X * E[0] + Y * E[1] + Z * E[2]) * R; PY = -(X * N[0] + Y * N[1] + Z * N[2]) * R; PZ = X * C[0] + Y * C[1] + Z * C[2];
};

/** the clock: `globalThis.__fhYearNow` (a Date or ms) when it is set, and then it runs on from that moment; else the real one */
const clock = (s: Stage, st: NSt): number => {
  const o = (globalThis as any).__fhYearNow, b = o == null ? NaN : +o;
  if (!isFinite(b)) { st.ovBase = NaN; return Date.now(); }
  if (b !== st.ovBase) { st.ovBase = b; st.ovT = s.t; }
  return b + (s.t - st.ovT);
};

/** adds to the path the part of the near side where n points (half the world, seen from the centre C): the rim on that side and
 *  the half ellipse a great circle makes. Always drawn the same way round, so two of them fill as one shape */
const hemi = (g: CanvasRenderingContext2D, n: V3, E: V3, N: V3, C: V3, R: number): void => {
  const nx = dot(n, E), ny = dot(n, N), nz = dot(n, C), h = hypot(nx, ny);
  if (h < 1e-5) { if (nz > 0) { g.moveTo(R, 0); g.arc(0, 0, R, 0, TAU); g.closePath(); } return; }
  g.save(); g.rotate(atan2(-ny, nx));
  g.moveTo(0, -R); g.arc(0, 0, R, -PI / 2, PI / 2);
  if (nz >= 0) g.ellipse(0, 0, nz * R, R, 0, PI / 2, PI * 1.5); else g.ellipse(0, 0, -nz * R, R, 0, PI / 2, -PI / 2, true);
  g.closePath(); g.restore();
};
/** fills, each over the last in one colour, the slices of the world that start at the meridian a and reach w degrees east of it
 *  (or west of it), inside the clip of the globe. The narrow ones share one clip, which is what makes a dozen layers cheap */
const slices = (g: CanvasRenderingContext2D, a: number, ws: readonly number[], west: boolean, E: V3, N: V3, C: V3, R: number, fill: string): void => {
  const sg = west ? -1 : 1, nA: V3 = [-sg * sin(a * RAD), sg * cos(a * RAD), 0]; let cut = false;
  g.fillStyle = fill;
  for (let pass = 0; pass < 2; pass++) for (const w of ws) {
    if (w <= 0.01 || (pass ? w > 180 : w <= 180)) continue;
    if (w >= 359.99) { g.fillRect(-R - 2, -R - 2, R * 2 + 4, R * 2 + 4); continue; }
    const b = (a + sg * w) * RAD, nB: V3 = [sg * sin(b), -sg * cos(b), 0];
    if (pass && !cut) { cut = true; g.save(); g.beginPath(); hemi(g, nA, E, N, C, R); g.clip(); }
    g.beginPath(); if (!pass) hemi(g, nA, E, N, C, R); hemi(g, nB, E, N, C, R); g.fill('nonzero');
  }
  if (cut) g.restore();
};
/** how far behind the line each layer of its golden wake reaches, in degrees (fewer layers while the globe is turning fast) */
const WAKE = [1.5, 3.5, 6, 9, 12.5, 16.5, 21] as const, WAKE_Q = [4, 14] as const;
/** the part that turns, into its own canvas: the faint lines, the land, and the two sides of midnight (asleep in night blue to the
 *  west of the line, awake with a golden wake to the east of it). `q` is its sharpness: half while it is turning fast */
const paint = (st: NSt, s: Stage, R: number, lon: number, lat: number, lam: number, night: number, q: number): void => {
  const H = R + 2, px = max(2, ceil(H * 2 * s.dpr * q));
  if (!st.cv) [st.cv, st.cg] = sheet(px);
  const g = st.cg; if (!g || !st.cv) return;
  if (st.cv.width !== px) st.cv.width = st.cv.height = px;
  const C = vec(lon, lat), E: V3 = [-sin(lon * RAD), cos(lon * RAD), 0], N: V3 = [-sin(lat * RAD) * cos(lon * RAD), -sin(lat * RAD) * sin(lon * RAD), cos(lat * RAD)];
  st.E = E; st.N = N; st.C = C; st.rLon = lon; st.rLat = lat; st.rR = R; st.rT = s.t; st.rLam = lam; st.rNight = night; st.q = q;
  const k = s.k, f = px / (H * 2);
  g.setTransform(f, 0, 0, f, 0, 0); g.clearRect(0, 0, H * 2, H * 2); g.translate(H, H);
  g.save(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip();
  g.beginPath();
  for (let a = -180; a < 180; a += 30) { let on = false; for (let b = -80; b <= 80; b += 8) { const v = vec(a, b); if (dot(v, C) > 0) { const x = dot(v, E) * R, y = -dot(v, N) * R; if (on) g.lineTo(x, y); else g.moveTo(x, y); on = true; } else on = false; } }
  for (let b = -60; b <= 60; b += 30) { let on = false; for (let a = -180; a <= 180; a += 8) { const v = vec(a, b); if (dot(v, C) > 0) { const x = dot(v, E) * R, y = -dot(v, N) * R; if (on) g.lineTo(x, y); else g.moveTo(x, y); on = true; } else on = false; } }
  g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = max(1, 1.2 * k); g.stroke();
  g.lineJoin = 'round'; g.lineWidth = 1.6 * k;
  for (const L of st.land) {
    g.beginPath(); const how = trace(g, L, E, N, C, R); if (!how) continue;
    g.fillStyle = L.fill; g.globalAlpha = L.edge || L.fill === SEA ? 1 : 0.86; g.fill(how === 2 ? 'evenodd' : 'nonzero'); g.globalAlpha = 1;
    if (L.edge && q === 1) { g.strokeStyle = L.edge; g.stroke(); }
  }
  /* the two sides. The far edge of the new year, out in the Pacific where the real date line zigzags, is left soft (two layers of
     night, which end at 180 and at 202 east), and so is the wake */
  const swept = LAM0 - lam, far = (T: number): number => clamp(T - lam, 0, 360);
  slices(g, lam, q < 1 ? [360 - far(191)] : [360 - far(180), 360 - far(202)], true, E, N, C, R, `rgba(8,16,70,${(q < 1 ? night : 1 - sqrt(1 - night)).toFixed(3)})`);
  g.globalCompositeOperation = 'screen';
  slices(g, lam, [far(191)], false, E, N, C, R, 'rgba(255,186,60,.12)');
  if (swept > 0 && swept < SWEEP) slices(g, lam, (q < 1 ? WAKE_Q : WAKE).map((w) => min(w, swept)), false, E, N, C, R, q < 1 ? 'rgba(255,214,120,.17)' : 'rgba(255,214,120,.054)');
  g.globalCompositeOperation = 'source-over';
  g.restore();
};

/** a paper lantern, made once for a size: dark and waiting, or lit */
const lamp = (u: number, dpr: number, lit: boolean): HTMLCanvasElement | null => {
  const c = document.createElement('canvas'), W = u * 7, H = u * 8; c.width = max(2, ceil(W * dpr)); c.height = max(2, ceil(H * dpr));
  const g = c.getContext('2d'); if (!g) return null;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(W / 2, H / 2);
  if (lit) { const gr = g.createRadialGradient(0, 0, u * 0.4, 0, 0, u * 3.4); gr.addColorStop(0, 'rgba(255,200,90,.7)'); gr.addColorStop(0.45, 'rgba(255,170,60,.22)'); gr.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, u * 3.4, 0, TAU); g.fill(); }
  g.lineCap = 'round'; g.strokeStyle = lit ? '#ffe9a8' : '#8f9dd2'; g.lineWidth = max(1, u * 0.16);
  g.beginPath(); g.moveTo(0, -u * 1.55); g.lineTo(0, -u * 2.25); g.moveTo(0, u * 1.55); g.lineTo(0, u * 2.2); g.stroke();
  if (lit) { const gr = g.createRadialGradient(0, -u * 0.1, u * 0.1, 0, 0, u * 1.35); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.45, '#ffc93c'); gr.addColorStop(1, '#f2503f'); g.fillStyle = gr; } else g.fillStyle = '#34406f';
  g.beginPath(); g.ellipse(0, 0, u * 1.12, u * 1.32, 0, 0, TAU); g.fill();
  g.strokeStyle = lit ? 'rgba(190,50,30,.55)' : 'rgba(150,165,220,.55)'; g.lineWidth = max(0.8, u * 0.13);
  g.beginPath(); g.ellipse(0, 0, u * 0.5, u * 1.3, 0, 0, TAU); g.moveTo(-u * 1.1, 0); g.lineTo(u * 1.1, 0); g.stroke();
  g.strokeStyle = lit ? '#b8321f' : '#c3cef7'; g.lineWidth = max(1, u * 0.2); g.beginPath(); g.ellipse(0, 0, u * 1.12, u * 1.32, 0, 0, TAU); g.stroke();
  g.fillStyle = lit ? '#ffd23f' : '#6f7db4'; g.fillRect(-u * 0.55, -u * 1.62, u * 1.1, u * 0.36); g.fillRect(-u * 0.55, u * 1.26, u * 1.1, u * 0.36);
  if (lit) { g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, u * 2.35, u * 0.24, 0, TAU); g.fill(); }
  return c;
};
/** the year in lamps, made once for a year and a size: lit, or waiting. `cell` is the step from lamp to lamp */
const banner = (year: number, cell: number, dpr: number, lit: boolean): HTMLCanvasElement | null => {
  const ds = String(year), cols = ds.length * 6 - 1, pad = cell * 1.7, W = cols * cell + pad * 2, H = 7 * cell + pad * 2;
  const c = document.createElement('canvas'); c.width = max(2, ceil(W * dpr)); c.height = max(2, ceil(H * dpr));
  const g = c.getContext('2d'); if (!g) return null;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const r = H / 2; g.fillStyle = lit ? 'rgba(8,12,48,.62)' : 'rgba(8,12,48,.42)'; g.beginPath(); g.arc(r, r, r, PI / 2, PI * 1.5); g.arc(W - r, r, r, -PI / 2, PI / 2); g.closePath(); g.fill();
  g.strokeStyle = lit ? 'rgba(255,214,110,.75)' : 'rgba(170,185,240,.4)'; g.lineWidth = max(1, cell * 0.22); g.stroke();
  for (let j = 0; j < ds.length; j++) {
    const rows = DIGITS[ds.charCodeAt(j) - 48]; if (!rows) continue;
    for (let rw = 0; rw < 7; rw++) for (let q = 0; q < 5; q++) {
      if (!((rows[rw] >> (4 - q)) & 1)) continue;
      const x = pad + (j * 6 + q + 0.5) * cell, y = pad + (rw + 0.5) * cell;
      if (lit) { g.globalAlpha = 0.3; g.fillStyle = COLS[j % 3]; g.beginPath(); g.arc(x, y, cell * 0.95, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillStyle = '#fff8d6'; g.beginPath(); g.arc(x, y, cell * 0.42, 0, TAU); g.fill(); }
      else { g.fillStyle = 'rgba(165,182,240,.6)'; g.beginPath(); g.arc(x, y, cell * 0.33, 0, TAU); g.fill(); }
    }
  }
  return c;
};
/** the rays of one firework at e (0 to 1 through its life): n of them flying out from x, y to r and sinking a little */
const rays = (g: CanvasRenderingContext2D, x: number, y: number, r: number, e: number, n: number, rot: number, dots = false): void => {
  const o = 1 - (1 - e) * (1 - e) * (1 - e), r1 = r * o, r0 = r1 * (0.5 + 0.42 * e), drop = e * e * r * 0.28;
  g.beginPath();
  if (dots) { /* a ring of dots, and a smaller ring inside it */
    for (let i = 0; i < n; i++) {
      const a = rot + (i * TAU) / n, c = cos(a), sn = sin(a), a2 = a + PI / n, x1 = x + c * r1, y1 = y + sn * r1 + drop, x2 = x + cos(a2) * r1 * 0.58, y2 = y + sin(a2) * r1 * 0.58 + drop;
      g.moveTo(x1, y1); g.lineTo(x1 + 0.01, y1); g.moveTo(x2, y2); g.lineTo(x2 + 0.01, y2);
    }
    g.stroke(); return;
  }
  for (let i = 0; i < n; i++) {
    const a = rot + (i * TAU) / n, c = cos(a), sn = sin(a), tx = x + c * r1 * 1.16, ty = y + sn * r1 * 1.16 + drop;
    g.moveTo(x + c * r0, y + sn * r0 + drop); g.lineTo(x + c * r1, y + sn * r1 + drop); g.moveTo(tx, ty); g.lineTo(tx + 0.01, ty);
  }
  g.stroke();
};

export const NYGLOBE: Act<any> = {
  id: 'ny-globe', modes: ['show'], kind: 'ny', days: ['nye', 'nyd'], ms: Infinity, phone: false,
  start(): NSt {
    const lights: number[] = []; for (let i = 0; i < CITIES.length; i += 2) lights.push(...vec(CITIES[i], CITIES[i + 1]));
    /* the same stars as the Santa globe: angle, distance, size, their own beat */
    const stars: number[] = []; let seed = 7; const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) stars.push(rnd() * TAU, 1.1 + rnd() * rnd() * 1.7, 0.6 + rnd() * 1.6, rnd() * TAU);
    /* glitter all over the world: x, y, z, its longitude, where the new year's far edge is for it (180 to 210), its beat */
    const glit: number[] = [];
    for (let i = 0; i < 760; i++) { const lon = rnd() * 360 - 180, lat = asin(rnd() * 2 - 1) / RAD, v = vec(lon, lat); glit.push(v[0], v[1], v[2], lon, 180 + rnd() * 30, 260 + rnd() * 520, rnd() * TAU); }
    /* sparks the line leaves behind: latitude, how long each lives, when, how far east it drifts */
    const trail: number[] = []; for (let i = 0; i < 44; i++) trail.push((rnd() - 0.5) * 170, 1700 + rnd() * 1700, rnd(), 4 + rnd() * 10);
    const pv: number[] = []; for (const p of PLACES) pv.push(...vec(p[1], p[2]));
    return { land: SHAPES.map((sh, i) => makeLand(sh, i === 1)), lights: new Float32Array(lights), stars: new Float32Array(stars), glit: new Float32Array(glit), trail: new Float32Array(trail), pv: new Float32Array(pv),
      px: new Float32Array(NP), py: new Float32Array(NP), pz: new Float32Array(NP).fill(-1), tapAt: new Float64Array(NP).fill(-1e9), homeTap: -1e9, hx: -1e9, hy: -1e9, hr: 0,
      bg: null, fg: null, sR: 0, q: 1, cv: null, cg: null, lon: NaN, lat: 0, rLon: 0, rLat: 0, rR: 0, rT: -1e9, rLam: 1e9, rNight: 0, E: [0, 1, 0], N: [0, 0, 1], C: [1, 0, 0],
      spin: 0, spinV: 0, seed: floor(Math.random() * 1e5), lampOff: null, lampOn: null, lampU: 0, banOn: null, banOff: null, banKey: '', bx: -1e9, by: 0, bw: 0, banTap: -1e9, ovBase: NaN, ovT: 0 };
  },
  draw(s: Stage, age: number, st: NSt): void {
    const g = s.g, a0 = g.globalAlpha, c0 = g.globalCompositeOperation; let sv = 0;
    try {
      const k = s.k, t = s.t, ms = clock(s, st), D = new Date(ms), T = tally(ms, D.getTimezoneOffset()), { R, cx, cy } = geom(s);
      const home = s.home ?? HOME, vH = vec(home.lon, home.lat), dt = s.dt > 0 ? min(0.05, s.dt) : 0;
      const lam = T.lam, swept = LAM0 - lam, before = T.phase === 'before', done = T.phase === 'done', roll = !before && !done;
      const sH = ms - T.tHome, homeOn = sH >= 0, sFirst = ms - T.tFirst, sLast = ms - T.tLast;

      /* the globe turns to keep the line in view, with the house when it can; when all is done it comes home */
      const vL = vec(lam, 0), wL = done ? 0 : roll ? 0.6 : 0.5, wH = 1 - wL, tour = done ? (age / 9000) % 5 : 0;
      const mx = vL[0] * wL + vH[0] * wH, my = vL[1] * wL + vH[1] * wH, mz = (vL[2] * wL + vH[2] * wH) * (done ? 0.6 : 1), ml = hypot(mx, my, mz) || 1;
      /* (when the whole world has turned it goes on a tour: a fifth of the way round every nine seconds, to see every place cheering) */
      const tLon = (hypot(mx, my) < 1e-6 ? home.lon : atan2(my, mx) / RAD) + 72 * (floor(tour) + smooth((tour - floor(tour) - 0.7) / 0.3)), tLat = clamp(asin(clamp(mz / ml, -1, 1)) / RAD, -35, 35);
      if (isNaN(st.lon)) { st.lon = tLon; st.lat = tLat; st.spin = -16; }
      const ease = 1 - exp(-dt / (done ? 0.3 : 1.3)); st.lon += wrap(tLon - st.lon) * ease; st.lat += (tLat - st.lat) * ease;
      st.spinV += (-st.spin * 14 - st.spinV * 5.2) * dt; st.spin += st.spinV * dt;
      const vLon = st.lon + st.spin, vLat = st.lat;
      if (st.sR !== R) still(st as any, s, R);
      const turned = hypot(wrap(vLon - st.rLon) * cos(vLat * RAD), vLat - st.rLat), since = t - st.rT;
      /* how deep the night is on the waiting side: it deepens through the last hour before the first midnight */
      const night = before ? 0.35 + 0.14 * clamp(1 - (T.tFirst - ms) / HOUR) : 0.49;
      if (!st.cv || st.rR !== R) paint(st, s, R, vLon, vLat, lam, night, 1);
      else if (turned > 0.25) { if (since > 300 && abs(st.spinV) < 20) paint(st, s, R, vLon, vLat, lam, night, 1); else if (since >= 60) paint(st, s, R, vLon, vLat, lam, night, 0.5); }
      else if ((st.q < 1 && since > 200) || abs(lam - st.rLam) > 0.06 || abs(night - st.rNight) > 0.004) paint(st, s, R, vLon, vLat, lam, night, 1);
      const { E, N, C } = st;
      const inA = smooth(age / 600), A = (a: number): void => { g.globalAlpha = a0 * inA * clamp(a); };
      const glow = (on: boolean): void => { g.globalCompositeOperation = on ? 'lighter' : c0; };
      g.translate(cx, cy); const sc = 0.94 + 0.06 * inA; g.scale(sc, sc);

      /* stars */
      const ss = st.stars; g.fillStyle = '#fff';
      for (let i = 0; i < ss.length; i += 4) {
        const x = cos(ss[i]) * ss[i + 1] * R * 1.3, y = sin(ss[i]) * ss[i + 1] * R, tw = 0.5 + 0.5 * sin(t / (520 + (i % 7) * 90) + ss[i + 3]), r = ss[i + 2] * k;
        A(0.25 + 0.75 * tw); if (i % 24 === 0) { g.fillStyle = '#ffe9a8'; spark(g, x, y, r * (3.2 + 2 * tw)); g.fillStyle = '#fff'; } else g.fillRect(x - r, y - r, r * 2, r * 2);
      }

      /* a shooting star now and then */
      const sq = t / 7300 + st.seed * 0.37, sn = floor(sq), sf = (sq - sn) / 0.1;
      if (sf < 1) {
        const h1 = hash(sn, 1.3), dx = (h1 < 0.5 ? 1 : -1) * R * 0.95, dy = R * 0.36, x = (h1 - 0.5) * R * 4.6 + dx * sf, y = -R * (0.35 + 0.7 * hash(sn, 2.7)) + dy * sf, a = sin(sf * PI);
        g.strokeStyle = '#fff'; g.lineCap = 'round';
        for (let j = 0; j < 3; j++) { A(a * (0.55 - j * 0.16)); g.lineWidth = (2.6 - j * 0.7) * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x - dx * 0.06 * (j + 1), y - dy * 0.06 * (j + 1)); g.stroke(); }
        A(a); spark(g, x, y, 6 * k);
      }

      /* the year in lamps, going round the world low down like a little moon: lit over the side that is in the new year */
      const cell = max(3.6 * k, R * 0.0155), bKey = `${T.year}:${round(cell * 100)}:${s.dpr}`;
      if (st.banKey !== bKey) { st.banKey = bKey; st.banOn = banner(T.year, cell, s.dpr, true); st.banOff = banner(T.year, cell, s.dpr, false); }
      const cheer = homeOn && sH < 7500 ? smooth(sH / 500) * (1 - smooth((sH - 6000) / 1500)) : 0;   /* at the house's own midnight it swells up in front of everything */
      const bPh = 2.45 - (age / 27000) * TAU, bS = sin(bPh), bX = cos(bPh) * R * 1.42 * (1 - cheer), bY = R * 0.8 + bS * R * 0.11 * (1 - cheer) + sin(t / 900) * 3 * k, bTap = t - st.banTap, bJig = bTap >= 0 && bTap < 900 ? sin((bTap / 900) * PI) : 0, bSc = (0.84 + 0.16 * bS) * (1 + cheer * (1.25 + 0.07 * sin(t / 130)) + 0.45 * bJig), bFront = bS > 0 || cheer > 0.02;
      prj(lam, 0, E, N, C, R); const bF = smooth(0.5 + bS * 4), bLit = before ? 0 : done || swept >= 345 ? 1 : max(cheer, bJig, (1 - bF) * (swept >= 180 ? 1 : 0) + bF * smooth(0.5 + (bX - (PZ > 0 ? PX : PX < 0 ? -R : R)) / (50 * k)));
      const sign = (): void => {
        const on = st.banOn, off = st.banOff; if (!on || !off) return;
        const w = (on.width / s.dpr) * bSc, h = (on.height / s.dpr) * bSc, dim = bFront ? 1 : 0.7; st.bx = bFront ? bX : -1e9; st.by = bY; st.bw = w;
        if (bLit < 1) { A(dim * (1 - bLit) * (before ? 0.75 + 0.25 * sin(t / 700) : 1)); g.drawImage(off, bX - w / 2, bY - h / 2, w, h); }
        if (bLit > 0) {
          A(dim * bLit); g.drawImage(on, bX - w / 2, bY - h / 2, w, h);
          g.fillStyle = '#fff'; for (let i = 0, m = 2 + round(max(cheer, bJig) * 6); i < m; i++) { const q = t / 420 + i / m, n = floor(q), f = q - n; A(dim * bLit * sin(f * PI)); spark(g, bX + (hash(n, i) - 0.5) * w * 0.86, bY + (hash(i, n) - 0.5) * h * 0.6, 6 * k * bSc); }
        }
      };
      if (!bFront) sign();

      /* the globe */
      const P = ceil(R * 1.5), H = R + 2; A(1);
      if (st.bg) g.drawImage(st.bg, -P, -P, P * 2, P * 2);
      if (st.cv) g.drawImage(st.cv, -H, -H, H * 2, H * 2);
      if (st.fg) g.drawImage(st.fg, -P, -P, P * 2, P * 2);

      /* town lights where it is night */
      const uh = D.getUTCHours() + D.getUTCMinutes() / 60 + D.getUTCSeconds() / 3600, sun = vec((12 - uh) * 15, -23.4);
      const li = st.lights; g.fillStyle = '#ffdf8e';
      for (let i = 0; i < li.length; i += 3) {
        const X = li[i], Y = li[i + 1], Z = li[i + 2], z = X * C[0] + Y * C[1] + Z * C[2]; if (z < 0.06) continue;
        const dark = -(X * sun[0] + Y * sun[1] + Z * sun[2]) - 0.03; if (dark <= 0) continue;
        const x = (X * E[0] + Y * E[1] + Z * E[2]) * R, y = -(X * N[0] + Y * N[1] + Z * N[2]) * R, a = clamp(dark / 0.14) * clamp(z * 4) * (0.62 + 0.38 * sin(t / 380 + i * 1.7));
        A(a * 0.28); g.beginPath(); g.arc(x, y, 4.2 * k, 0, TAU); g.fill(); A(a); g.beginPath(); g.arc(x, y, 1.7 * k, 0, TAU); g.fill();
      }

      /* gold glitter over the side of the world that is already in the new year */
      glow(true);
      if (!before) {
        const gl = st.glit; g.fillStyle = '#ffe9a8';
        for (let i = 0; i < gl.length; i += 7) {
          const X = gl[i], Y = gl[i + 1], Z = gl[i + 2], z = X * C[0] + Y * C[1] + Z * C[2]; if (z < 0.05) continue;
          const gw = gl[i + 4] - lam; if (gw < 360 && mod360(gl[i + 3] - lam) > gw) continue;
          const tw = sin(t / gl[i + 5] + gl[i + 6]); if (tw < 0.1) continue;
          const x = (X * E[0] + Y * E[1] + Z * E[2]) * R, y = -(X * N[0] + Y * N[1] + Z * N[2]) * R, a = (tw - 0.1) / 0.9, r = (1 + 1.6 * a) * k;
          A(a * clamp(z * 3)); spark(g, x, y, r * (i % 3 ? 2.3 : 3.8));
        }
      }

      /* the midnight line: a ribbon of light from pole to pole */
      const ribbon = (L: number, al: number, ext: number): void => {
        g.beginPath(); let on = false;
        for (let b = -ext; ; b += 3) { const bb = min(b, ext); prj(L, bb, E, N, C, R); if (PZ > 0.012) { if (on) g.lineTo(PX, PY); else g.moveTo(PX, PY); on = true; } else on = false; if (bb >= ext) break; }
        g.lineCap = 'round';
        A(al * 0.1); g.strokeStyle = '#ffc533'; g.lineWidth = 30 * k; g.stroke();
        A(al * 0.2); g.lineWidth = 14 * k; g.stroke();
        A(al * 0.55); g.strokeStyle = '#ffe08a'; g.lineWidth = 6 * k; g.stroke();
        A(al * 0.95); g.strokeStyle = '#fff'; g.lineWidth = 2.2 * k; g.stroke();
      };
      if (roll || (done && sLast < 3000)) {
        const ext = 89 * smooth(sFirst / 2600), al = (done ? 1 - smooth(sLast / 3000) : 1) * (0.86 + 0.14 * sin(t / 210));
        if (ext > 1) {
          ribbon(lam, al, ext);
          /* beads of light run along it, and it sheds sparks into the new year behind it */
          g.fillStyle = '#fff';
          for (let i = 0; i < 6; i++) { const f = (t / 2800 + i / 6) % 1; prj(lam, (f * 2 - 1) * ext, E, N, C, R); if (PZ > 0.03) { A(al * sin(f * PI) * clamp(PZ * 5)); spark(g, PX, PY, (7 + 3 * sin(t / 170 + i)) * k); } }
          const tr = st.trail;
          for (let i = 0; i < tr.length; i += 4) {
            const q = (t / tr[i + 1] + tr[i + 2]) % 1, b = tr[i]; if (abs(b) > ext) continue;
            prj(lam + min(swept, q * tr[i + 3]), b + q * 3 * (i % 8 < 4 ? 1 : -1), E, N, C, R); if (PZ < 0.03) continue;
            A(al * (1 - q) * (1 - q) * clamp(PZ * 4)); g.fillStyle = i % 12 ? '#ffd23f' : '#fff'; spark(g, PX, PY, ((1 - q) * 5 + 1.6) * k);
          }
        }
      } else if (before) {
        /* not yet: a drum-roll of sparkle where the first midnight will fall, more and quicker as it nears */
        const hrs = (T.tFirst - ms) / HOUR, I = clamp(1 - hrs / 6, 0.12, 1), near = clamp(1 - hrs * 6), n = round(8 + 26 * I + 22 * near), beat = 1500 - 950 * I - 250 * near;
        if (near > 0) ribbon(LAM0, near * 0.3 * (0.55 + 0.45 * sin(t / (320 - 200 * near))), 89);
        for (let i = 0; i < n; i++) {
          const q = t / beat + hash(i, 9) * 7, nn = floor(q), f = q - nn;
          prj(LAM0 + (hash(i + nn, 2) - 0.5) * (11 - 8 * I), (hash(i, nn) - 0.5) * 172, E, N, C, R); if (PZ < 0.04) continue;
          A(sin(f * PI) * (0.3 + 0.7 * I) * clamp(PZ * 4)); g.fillStyle = (i + nn) % 3 ? '#ffe08a' : '#fff'; spark(g, PX, PY, (2.6 + 4.4 * hash(nn, i)) * k * (0.75 + 0.5 * I));
        }
      }
      glow(false);

      /* the lanterns: dark and waiting to the west of the line, lit once their own midnight has struck */
      const u = max(6.4 * k, R * 0.025);
      if (st.lampU !== u * s.dpr) { st.lampU = u * s.dpr; st.lampOff = lamp(u, s.dpr, false); st.lampOn = lamp(u, s.dpr, true); }
      const pv = st.pv, lw = u * 7, lh = u * 8, nearHome = cos(2.6 * RAD);
      for (let i = 0; i < NP; i++) {
        const X = pv[i * 3], Y = pv[i * 3 + 1], Z = pv[i * 3 + 2], z = X * C[0] + Y * C[1] + Z * C[2];
        st.px[i] = (X * E[0] + Y * E[1] + Z * E[2]) * R; st.py[i] = -(X * N[0] + Y * N[1] + Z * N[2]) * R;
        st.pz[i] = X * vH[0] + Y * vH[1] + Z * vH[2] > nearHome ? -1 : z;   /* the house stands in for a place right beside it */
      }
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < NP; i++) {
        const z = st.pz[i]; if (z < 0.03) continue;
        const sm = ms - (T.base - PLACES[i][0] * HOUR), tp = t - st.tapAt[i], lit = max(sm < 0 ? 0 : smooth((sm - 450) / 450), tp >= 0 && tp < 1400 ? sin((tp / 1400) * PI) : 0); if (pass ? lit <= 0 : lit >= 1) continue;   /* (a waiting one winks alight when it is touched) */
        const im = pass ? st.lampOn : st.lampOff; if (!im) continue;
        const x = st.px[i], y = st.py[i] - u * 0.5 + sin(t / 800 + i * 1.9) * 1.1 * k; let f = (0.7 + 0.3 * z) * (pass ? 1 + 0.05 * sin(t / 330 + i * 2.1) + 0.5 * sin(clamp((sm - 450) / 900) * PI) : 1);
        if (!pass && sm < 0 && T.iNext >= 0 && PLACES[i][0] === PLACES[T.iNext][0]) { /* next to turn: it fidgets, and a ring beats round it, more as its minute nears */
          const hurry = clamp(1 + sm / 600000), p = (t / (1500 - 700 * hurry)) % 1; f *= 1 + (0.1 + 0.16 * hurry) * abs(sin(t / (430 - 250 * hurry)));
          A(clamp(z * 5) * (1 - p) * (0.45 + 0.45 * hurry)); g.strokeStyle = '#fff3c4'; g.lineWidth = 1.8 * k; g.beginPath(); g.arc(x, y, u * (1.7 + 2.4 * p), 0, TAU); g.stroke();
        }
        A(clamp(z * 5) * (pass ? lit : (1 - lit) * (0.86 + 0.14 * sin(t / 600 + i)))); g.drawImage(im, x - (lw * f) / 2, y - (lh * f) / 2, lw * f, lh * f);
      }

      /* the house: a glow, rings going out, a little house with a lit window; a party hat once its own midnight has struck */
      prj(home.lon, home.lat, E, N, C, R); const hX = PX, hY = PY, hZ = PZ, hu = max(9 * k, R * 0.04);
      st.hx = hZ > 0.05 ? hX : -1e9; st.hy = hY; st.hr = hu * 2.6;
      if (hZ > 0.05) {
        const x = hX, y = hY, near = clamp(hZ * 5), beat = homeOn ? 1500 : sH > -60000 ? 620 : sH > -HOUR / 2 ? 1200 : 1900;
        const gr = g.createRadialGradient(x, y, 0, x, y, hu * 3.2); gr.addColorStop(0, 'rgba(255,224,130,.75)'); gr.addColorStop(1, 'rgba(255,224,130,0)');
        A(near * (0.75 + 0.25 * sin(t / 500))); g.fillStyle = gr; g.beginPath(); g.arc(x, y, hu * 3.2, 0, TAU); g.fill();
        g.strokeStyle = '#ffeeb8'; g.lineWidth = 2.4 * k;
        for (let i = 0; i < 2; i++) { const p = (t / beat + i * 0.5) % 1; A(near * (1 - p) * 0.85); g.beginPath(); g.arc(x, y, hu * (1.2 + 3 * p), 0, TAU); g.stroke(); }
        if (sH < 0 && sH > -60000) { /* the last minute: a ring winds up round the house */
          const a = -PI / 2 + (1 + sH / 60000) * TAU; A(near * 0.3); g.lineWidth = 3.4 * k; g.beginPath(); g.arc(x, y, hu * 2.5, 0, TAU); g.stroke();
          A(near); g.strokeStyle = '#ffd23f'; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, hu * 2.5, -PI / 2, a); g.stroke(); g.fillStyle = '#fff'; spark(g, x + cos(a) * hu * 2.5, y + sin(a) * hu * 2.5, (8 + 3 * sin(t / 90)) * k);
        }
        const hop = sin(clamp((t - st.homeTap) / 520) * PI) * hu * 0.9 + (sH < 0 && sH > -10000 ? abs(sin((sH / 1000) * PI)) ** 3 * hu * 0.4 : 0);
        A(near); g.save(); sv++; g.translate(x, y - hu * 0.35 - hop);
        g.fillStyle = '#0b1440'; g.beginPath(); g.moveTo(-hu * 1.5, -hu * 0.05); g.lineTo(0, -hu * 1.5); g.lineTo(hu * 1.5, -hu * 0.05); g.lineTo(hu * 1.12, -hu * 0.05); g.lineTo(hu * 1.12, hu * 1.12); g.lineTo(-hu * 1.12, hu * 1.12); g.lineTo(-hu * 1.12, -hu * 0.05); g.closePath(); g.fill();
        g.fillStyle = '#fff3d6'; g.fillRect(-hu, -hu * 0.2, hu * 2, hu * 1.2);
        g.fillStyle = '#8a4a2a'; g.fillRect(hu * 0.45, -hu * 1.25, hu * 0.36, hu * 0.7);
        g.fillStyle = '#e63946'; g.beginPath(); g.moveTo(-hu * 1.3, -hu * 0.12); g.lineTo(0, -hu * 1.3); g.lineTo(hu * 1.3, -hu * 0.12); g.closePath(); g.fill();
        g.fillStyle = '#ffc233'; g.fillRect(-hu * 0.68, hu * 0.08, hu * 0.62, hu * 0.56);
        g.fillStyle = '#9a5a34'; g.fillRect(hu * 0.22, hu * 0.12, hu * 0.46, hu * 0.88);
        if (homeOn) {
          const pop = smooth(sH / 500); g.translate(0, -hu * 1.22); g.rotate(-0.16 + 0.05 * sin(t / 450)); g.scale(pop, pop);
          g.fillStyle = '#7c3aed'; g.beginPath(); g.moveTo(-hu * 0.46, 0); g.lineTo(0, -hu * 1.15); g.lineTo(hu * 0.46, 0); g.closePath(); g.fill();
          g.fillStyle = '#ffd23f'; g.fillRect(-hu * 0.46, -hu * 0.14, hu * 0.92, hu * 0.16); g.beginPath(); g.arc(0, -hu * 1.2, hu * 0.2, 0, TAU); g.fill();
        }
        g.restore(); sv--;
      }

      /* fireworks. One burst: a ring of long rays and a ring of short ones */
      glow(true); g.lineCap = 'round';
      const boom = (x: number, y: number, r: number, e: number, n: number, col: string, rot: number, al: number): void => {
        if (e <= 0 || e >= 1) return;
        A(al * (1 - e) ** 1.3); g.strokeStyle = col; g.lineWidth = max(1.3 * k, r * 0.05); rays(g, x, y, r, e, n, rot);
        g.strokeStyle = '#fff'; g.lineWidth = max(1 * k, r * 0.03); rays(g, x, y, r * 0.55, e, n, rot + PI / n);
      };
      /* the flourish when a lantern lights (or is touched): rings going out and a volley of big bursts */
      const party = (x: number, y: number, sm: number, f: number, id: number, al: number): void => {
        for (let j = 0; j < 2; j++) { const p = (sm - j * 380) / 1500; if (p > 0 && p < 1) { A(al * (1 - p) * 0.9); g.strokeStyle = j ? '#fff' : '#ffd23f'; g.lineWidth = (3.4 - 2.4 * p) * k; g.beginPath(); g.arc(x, y, (8 + 80 * (1 - (1 - p) * (1 - p))) * k * f, 0, TAU); g.stroke(); } }
        for (let j = 0; j < 5; j++) { const h1 = hash(id, j * 3.1), h2 = hash(id + 9, j * 1.7); boom(x + (j ? (h1 - 0.5) * 76 * k * f : 0), y - (j ? 18 + h2 * 44 : 26) * k * f, (j ? 30 + h1 * 22 : 52) * k * f, (sm - j * 520) / 1700, j ? 14 : 18, COLS[(id + j * 2) % NC], h2 * TAU, al); }
      };
      /* the small fireworks that keep going off over a place in the new year: a rocket up, then a burst */
      const pops = (x: number, y: number, i: number, size: number, al: number): void => {
        const q = (t + st.seed) / (1500 + ((i * 53) % 9) * 140) + i * 0.37, n = floor(q), f = q - n, h1 = hash(i, n), h2 = hash(n, i + 3.3);
        const bx = x + (h1 - 0.5) * 30 * k * size, by = y - (20 + 16 * h2) * k * size;
        if (f < 0.16) { const p = f / 0.16, p0 = max(0, p - 0.45); A(al * 0.85); g.strokeStyle = '#fff3c4'; g.lineWidth = 1.3 * k; g.beginPath(); g.moveTo(x + (bx - x) * p0, y + (by - y) * p0); g.lineTo(x + (bx - x) * p, y + (by - y) * p); g.stroke(); }
        else { const e = (f - 0.16) / 0.84, dots = h2 > 0.6; A(al * (1 - e * e)); g.strokeStyle = COLS[floor(h1 * NC + i) % NC]; g.lineWidth = (dots ? 3 : 2) * k; rays(g, bx, by, (14 + 6 * h2) * k * size, e, dots ? 11 : 9, h2 * TAU, dots); }
      };
      for (let i = 0; i < NP; i++) {
        const z = st.pz[i]; if (z < 0.03) continue;
        const x = st.px[i], y = st.py[i], al = clamp(z * 4), sm = ms - (T.base - PLACES[i][0] * HOUR), tp = t - st.tapAt[i];
        if (sm >= 0 && sm < 700) { /* a spark leaps from the line to the lantern */
          const p = smooth(sm / 600); g.fillStyle = '#fff';
          for (let j = 0; j < 6; j++) { prj(lam + wrap(PLACES[i][1] - lam) * clamp(p - j * 0.05), PLACES[i][2], E, N, C, R); if (PZ > 0.02) { A(al * (1 - j / 6)); spark(g, PX, PY, (10 - j) * k); } }
        }
        if (sm >= 500 && sm < 5200) party(x, y - u, sm - 500, 1, i, al);
        if (sm >= 3600) { const sz = (done ? 1.15 : 1) + 0.8 * clamp(1 - sm / HOUR) * clamp((sm - 3600) / 1500), a = al * clamp((sm - 3600) / 800); pops(x, y - u * 1.6, i, sz, a); pops(x, y - u * 1.6, i + 61, sz * 0.78, a); }
        if (tp >= 0 && tp < 3900) party(x, y - u, tp, 0.72, i + floor(st.tapAt[i]) % 97, al);
      }
      if (hZ > 0.05) {
        const al = clamp(hZ * 4), tp = t - st.homeTap;
        if (homeOn) { if (sH < 6000) party(hX, hY - hu, sH, 1.7, 77, al); const a = al * clamp((sH - 3000) / 1500); if (a > 0) { pops(hX - hu, hY - hu * 2, 101, 1.7, a); pops(hX + hu, hY - hu * 2.2, 202, 1.4, a); } }
        if (tp >= 0 && tp < 3900) party(hX, hY - hu, tp, 0.9, floor(st.homeTap) % 89, al);
      }

      /* midnight at the house: the whole picture cheers */
      if (homeOn && sH < 9500) {
        const f = 1 - sH / 1300; if (f > 0) { A(0.5 * f * f); g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); }
        for (let j = 0; j < 3; j++) { const p = (sH - j * 420) / 2300; if (p > 0 && p < 1) { A((1 - p) * 0.8); g.strokeStyle = j === 1 ? '#fff' : '#ffd23f'; g.lineWidth = (6 - 5 * p) * k; g.beginPath(); g.arc(0, 0, R * (1.03 + 0.5 * (1 - (1 - p) * (1 - p))), 0, TAU); g.stroke(); } }
        for (let j = 0; j < 14; j++) { const sd = j % 2 ? 1 : -1; boom(sd * R * (1.45 + 0.55 * hash(j, 4)), (hash(j, 6) - 0.5) * R * 1.5, (68 + 50 * hash(j, 8)) * k, (sH - 250 - j * 470) / 2000, 22, COLS[j % NC], j, 1); }
        for (let j = 0; j < 48; j++) { const p = (sH - hash(j, 1) * 6200) / 2900; if (p > 0 && p < 1) { A(sin(p * PI) * 0.9); g.fillStyle = COLS[j % 3]; spark(g, (hash(j, 2) - 0.5) * R * 4 + sin(p * 6 + j) * 14 * k, -R * 1.05 + p * R * 2.3, (4 + 5 * hash(j, 3)) * k); } }
      }
      glow(false);

      /* a string of beads round the globe: one for each place, gold once it has turned */
      const Rb = R + 16 * k, n = T.count, a1 = TAU / NP;
      if (n < NP) { A(0.5); g.strokeStyle = '#cfd9ff'; g.lineWidth = 1.5 * k; g.beginPath(); for (let i = n; i < NP; i++) { const a = -PI / 2 + (i + 0.5) * a1, x = cos(a) * Rb, y = sin(a) * Rb; g.moveTo(x + 3.4 * k, y); g.arc(x, y, 3.4 * k, 0, TAU); } g.stroke(); }
      if (n > 0) {
        A(0.3); g.fillStyle = '#ffc533'; g.beginPath(); for (let i = 0; i < n; i++) { const a = -PI / 2 + (i + 0.5) * a1, x = cos(a) * Rb, y = sin(a) * Rb; g.moveTo(x + 7.5 * k, y); g.arc(x, y, 7.5 * k, 0, TAU); } g.fill();
        A(1); g.fillStyle = '#ffd95a'; g.beginPath(); for (let i = 0; i < n; i++) { const a = -PI / 2 + (i + 0.5) * a1, x = cos(a) * Rb, y = sin(a) * Rb; g.moveTo(x + 4.4 * k, y); g.arc(x, y, 4.4 * k, 0, TAU); } g.fill();
        /* a glint runs along the gold ones, and the newest beats */
        const run = (t / 85) % (n + 14), ri = floor(run); g.fillStyle = '#fff';
        if (ri < n) { const a = -PI / 2 + (ri + 0.5) * a1; A(sin((run - ri) * PI)); spark(g, cos(a) * Rb, sin(a) * Rb, 8 * k); }
        const fresh = clamp(1 - (ms - (T.base - PLACES[n - 1][0] * HOUR)) / 600000);
        for (let i = T.iLatest; i >= 0 && i < n; i++) { const a = -PI / 2 + (i + 0.5) * a1; A((0.35 + 0.4 * fresh) * (0.5 + 0.5 * sin(t / 240))); spark(g, cos(a) * Rb, sin(a) * Rb, (7 + 6 * fresh) * k); }
      }
      if (n < NP) { /* the next one blinks, and before any has turned a faint glint goes round the empty string */
        const a = -PI / 2 + (n + 0.5) * a1, b = sin(t / 330); g.fillStyle = '#fff'; A(0.25 + 0.6 * b * b); g.beginPath(); g.arc(cos(a) * Rb, sin(a) * Rb, 2 * k, 0, TAU); g.fill();
        if (before) { const run = (t / 110) % (NP + 10), ri = floor(run); if (ri < NP) { const a2 = -PI / 2 + (ri + 0.5) * a1; A(0.5 * sin((run - ri) * PI)); spark(g, cos(a2) * Rb, sin(a2) * Rb, 6 * k); } }
      }

      if (bFront) sign();
    } catch (e) { (globalThis as any).__fhYearErr = e; /* a picture never stops the show; the last trouble is kept there for whoever looks */ }
    while (sv-- > 0) g.restore();
    g.globalAlpha = a0; g.globalCompositeOperation = c0;
  },
  tap(s: Stage, x: number, y: number, _age: number, st: NSt): boolean {
    try {
      const { R, cx, cy } = geom(s), dx = x - cx, dy = y - cy;
      let best = -1, bd = max(38 * s.k, R * 0.11);
      for (let i = 0; i < NP; i++) { if (st.pz[i] < 0.03) continue; const d = hypot(dx - st.px[i], dy - st.py[i]); if (d < bd) { bd = d; best = i; } }
      if (abs(dx - st.bx) < st.bw * 0.6 && abs(dy - st.by) < st.bw * 0.3) { st.banTap = s.t; s.dust(x, y, 12); s.sound('jingle'); return true; }   /* the year in lamps: it jumps and lights up */
      if (hypot(dx - st.hx, dy - st.hy) < min(bd, st.hr)) { st.homeTap = s.t; s.dust(x, y, 14); s.sound('found'); return true; }
      if (best >= 0) { st.tapAt[best] = s.t; s.dust(x, y, 8); s.sound('pop'); return true; }
      if (hypot(dx, dy) < R) { st.spinV += (dx < 0 ? -1 : 1) * 170; return true; }
    } catch { /* nothing */ }
    return false;
  },
};
export const ACTS = [NYGLOBE];
