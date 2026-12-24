// What falls through the air over every page: snow with depth, wind and eddies, and at New Year paper confetti that tumbles.
// One Air per canvas. step() moves it, draw() paints it: the far specks as one path and one fill, everything else with drawImage from sprites made once.
// Nothing is allocated per frame, and everything moves by dt, so it looks the same at 30 and at 60 frames a second.
export interface AirOpts { w: number; h: number; k: number; dpr: number; dark: boolean; kind: 'snow' | 'confetti'; colours?: readonly string[] }

const CAP_FAR = 300, CAP_MID = 230, CAP_NEAR = 40, CAP = CAP_FAR + CAP_MID + CAP_NEAR;
const L0 = [0, CAP_FAR, CAP_FAR + CAP_MID], L1 = [CAP_FAR, CAP_FAR + CAP_MID, CAP];
/** how much of the wind each depth shows, and of a finger's eddy */
const WF = [0.3, 0.68, 1], EF = [0.4, 0.9, 1];
/** seconds for a flake to pick up the speed of the air round it */
const TAU = [0.55, 0.32, 0.22];
const FALLING = 1, LANDED = 2;
const LANDS = 1, TURNS = 2, EXTRA = 4;
const EDDIES = 6, LEDGES = 32, TAU2 = Math.PI * 2;
// snow sprites
const S_DISC = 0, S_CRY = 3, S_BOKEH = 6;
const NY = ['#ffd23f', '#dfe6ee', '#ff6fb1', '#4da3ff', '#a97bff'];
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const fin = (v: number, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const cl = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

type Ctx = CanvasRenderingContext2D;
function cv(w: number, h: number): [HTMLCanvasElement, Ctx] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = Math.max(2, Math.ceil(w)); c.height = Math.max(2, Math.ceil(h));
  const g = c.getContext('2d'); return g ? [c, g] : null;
}
const SHADE = '70,110,170';
function ball(g: Ctx, x: number, y: number, r: number, stops: readonly [number, string][]): void {
  const q = g.createRadialGradient(x, y, 0, x, y, r); for (const [o, c] of stops) q.addColorStop(o, c);
  g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU2); g.fill();
}
/** a soft flake of one or more lobes; on a light page it is a white core over a clear cool blue-grey underside, as snow has in daylight */
function flake(px: number, soft: number, light: boolean, lobes: readonly [number, number, number][]): HTMLCanvasElement | null {
  const m = cv(px, px); if (!m) return null; const [c, g] = m, h = px / 2, R = h - 1;
  if (light) for (const [x, y, s] of lobes) ball(g, h + x * R, h + (y + 0.1) * R, R * s * 0.9, [[0, `rgba(${SHADE},.54)`], [0.5, `rgba(${SHADE},.45)`], [1, `rgba(${SHADE},0)`]]);
  for (const [x, y, s] of lobes) ball(g, h + x * R, h + (y - (light ? 0.2 : 0)) * R, R * s * (light ? 0.6 : 1), light ? [[0, 'rgba(255,255,255,.92)'], [0.4, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']] : [[0, 'rgba(255,255,255,1)'], [soft, 'rgba(255,255,255,.92)'], [1, 'rgba(214,232,255,0)']]);
  return c;
}
/** a near flake, out of focus: a round, very soft disc with no rim, fading smoothly to nothing; its strength is baked in */
function bokeh(px: number, light: boolean, wide: boolean): HTMLCanvasElement | null {
  const m = cv(px, px); if (!m) return null; const [c, g] = m, h = px / 2, R = h - 1, a = wide ? 0.52 : 0.4, b = wide ? 0.8 : 0.72;
  if (light) { ball(g, h, h, R, [[0, `rgba(${SHADE},.2)`], [a, `rgba(${SHADE},.17)`], [b, `rgba(${SHADE},.07)`], [1, `rgba(${SHADE},0)`]]); ball(g, h, h - R * 0.04, R * 0.46, [[0, 'rgba(255,255,255,.5)'], [0.5, 'rgba(255,255,255,.22)'], [1, 'rgba(255,255,255,0)']]); }
  else ball(g, h, h, R, [[0, 'rgba(255,255,255,.28)'], [a, 'rgba(255,255,255,.22)'], [b, 'rgba(255,255,255,.08)'], [1, 'rgba(255,255,255,0)']]);
  return c;
}
/** a six-armed crystal, three makes */
function crystal(px: number, make: number, light: boolean): HTMLCanvasElement | null {
  const m = cv(px, px); if (!m) return null; const [c, g] = m, h = px / 2, R = h - 2, lw = Math.max(1, px * 0.052);
  ball(g, h, h, R * 0.95, light ? [[0, `rgba(${SHADE},.3)`], [0.5, `rgba(${SHADE},.14)`], [1, `rgba(${SHADE},0)`]] : [[0, 'rgba(255,255,255,.34)'], [0.5, 'rgba(255,255,255,.13)'], [1, 'rgba(255,255,255,0)']]);
  const arms = (): void => {
    g.beginPath();
    for (let a = 0; a < 6; a++) {
      const t = (a * Math.PI) / 3, cx = Math.cos(t), sy = Math.sin(t), len = make === 2 ? 0.8 : 0.93;
      g.moveTo(h, h); g.lineTo(h + cx * R * len, h + sy * R * len);
      const twig = (at: number, l: number): void => { for (const s of [-1, 1]) { const b = t + (s * Math.PI) / 3; g.moveTo(h + cx * R * at, h + sy * R * at); g.lineTo(h + cx * R * at + Math.cos(b) * R * l, h + sy * R * at + Math.sin(b) * R * l); } };
      if (make === 0) { twig(0.42, 0.3); twig(0.68, 0.2); } else if (make === 1) { twig(0.6, 0.27); const n = t + Math.PI / 3; g.moveTo(h + cx * R * 0.32, h + sy * R * 0.32); g.lineTo(h + Math.cos(n) * R * 0.32, h + Math.sin(n) * R * 0.32); } else twig(0.48, 0.34);
    }
  };
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (light) { arms(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = lw * 3; g.stroke(); arms(); g.strokeStyle = 'rgba(70,108,168,.92)'; g.lineWidth = lw * 1.15; g.stroke(); g.save(); g.translate(-lw * 0.2, -lw * 0.25); arms(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = lw * 0.36; g.stroke(); g.restore(); }
  else { arms(); g.strokeStyle = 'rgba(190,215,255,.3)'; g.lineWidth = lw * 2.6; g.stroke(); arms(); g.strokeStyle = 'rgba(255,255,255,.98)'; g.lineWidth = lw; g.stroke(); }
  return c;
}
/** a piece of paper: kind 0 a rectangle, 1 a disc; the back is paler */
function paper(w: number, h: number, col: string, kind: number, back: boolean, light: boolean): HTMLCanvasElement | null {
  const m = cv(w + 2, h + 2); if (!m) return null; const [c, g] = m;
  const shape = (): void => { g.beginPath(); if (kind) g.ellipse(1 + w / 2, 1 + h / 2, w / 2, h / 2, 0, 0, TAU2); else { const r = Math.min(w, h) * 0.12; g.moveTo(1 + r, 1); g.arcTo(1 + w, 1, 1 + w, 1 + h, r); g.arcTo(1 + w, 1 + h, 1, 1 + h, r); g.arcTo(1, 1 + h, 1, 1, r); g.arcTo(1, 1, 1 + w, 1, r); g.closePath(); } };
  shape(); try { g.fillStyle = col; } catch { g.fillStyle = '#ffd23f'; } g.fill();
  if (back) { g.fillStyle = 'rgba(255,255,255,.52)'; g.fill(); } else { const q = g.createLinearGradient(0, 0, w * 0.3, h + 2); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(0.45, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,30,.2)'); g.fillStyle = q; g.fill(); }
  if (light) { g.strokeStyle = 'rgba(20,40,80,.2)'; g.lineWidth = 1; g.stroke(); }
  return c;
}
/** a curled streamer: a ribbon in a wave, the turns that face away paler */
function streamer(w: number, h: number, col: string, alt: boolean, light: boolean): HTMLCanvasElement | null {
  const m = cv(w, h); if (!m) return null; const [c, g] = m, lw = h * 0.3, x0 = lw, x1 = w - lw, mid = h / 2, amp = h / 2 - lw * 0.7, turns = 1.5;
  const run = (a: number, b: number): void => { g.beginPath(); for (let i = 0; i <= 14; i++) { const u = a + ((b - a) * i) / 14, x = x0 + (x1 - x0) * u, y = mid + Math.sin(u * turns * TAU2 + (alt ? Math.PI : 0)) * amp; if (i) g.lineTo(x, y); else g.moveTo(x, y); } };
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (light) { run(0, 1); g.strokeStyle = 'rgba(20,40,80,.22)'; g.lineWidth = lw + 1.6; g.stroke(); }
  run(0, 1); try { g.strokeStyle = col; } catch { g.strokeStyle = '#ffd23f'; } g.lineWidth = lw; g.stroke();
  g.lineCap = 'butt'; g.strokeStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < turns * 2; i++) if (i % 2) { run(i / (turns * 2), (i + 1) / (turns * 2)); g.stroke(); }
  return c;
}
/** the flash of light off a piece of paper turned full to the lamp */
function glint(w: number, h: number, kind: number): HTMLCanvasElement | null {
  const m = cv(w + 2, h + 2); if (!m) return null; const [c, g] = m, q = g.createLinearGradient(0, 0, w, h);
  q.addColorStop(0.15, 'rgba(255,255,255,.1)'); q.addColorStop(0.5, 'rgba(255,255,255,1)'); q.addColorStop(0.85, 'rgba(255,255,255,.1)'); g.fillStyle = q;
  g.beginPath(); if (kind) g.ellipse(1 + w / 2, 1 + h / 2, w / 2, h / 2, 0, 0, TAU2); else g.rect(1, 1, w, h); g.fill();
  return c;
}

export class Air {
  /** how much falls: 0 none, about 0.35 a page's usual scattering, 1 a proper fall (the show) */
  density = 0.35;
  /** the whole fall's strength, 0 to 1 (the night's faint fall is about 0.3) */
  alpha = 1;
  /** 1 usual; the night's slow fall is 0.5 */
  speed = 1;

  private _w = 1; private _h = 1; private _k = 1; private _dpr = 1; private _dark = false; private _snow = true; private _cols: readonly string[] = NY; private _key = '';
  // each thing in the air, by slot: far ones first, then the middle, then the near, so drawing in order is back to front
  private _x = new Float32Array(CAP); private _y = new Float32Array(CAP); private _dx = new Float32Array(CAP);
  private _ux = new Float32Array(CAP); private _uy = new Float32Array(CAP);
  private _ph = new Float32Array(CAP); private _fr = new Float32Array(CAP); private _sw = new Float32Array(CAP);
  private _fall = new Float32Array(CAP); private _sz = new Float32Array(CAP); private _a = new Float32Array(CAP);
  private _rot = new Float32Array(CAP); private _vr = new Float32Array(CAP); private _spin = new Float32Array(CAP); private _vs = new Float32Array(CAP);
  private _age = new Float32Array(CAP); private _ttl = new Float32Array(CAP); private _seed = new Float32Array(CAP);
  private _sp = new Uint8Array(CAP); private _st = new Uint8Array(CAP); private _fl = new Uint8Array(CAP);
  private _cur = new Int32Array(L0); private _bud = new Float32Array(3); private _fill = new Uint8Array(3); private _live = new Int32Array(3); private _rel = new Float32Array(3);
  private _n = 0;
  // the eddies a finger leaves: each a pair of whirls turning opposite ways, as behind anything drawn through air
  private _ex = new Float32Array(EDDIES); private _ey = new Float32Array(EDDIES); private _evx = new Float32Array(EDDIES); private _evy = new Float32Array(EDDIES);
  private _er = new Float32Array(EDDIES); private _eage = new Float32Array(EDDIES); private _elife = new Float32Array(EDDIES);
  private _ecx = new Float32Array(EDDIES); private _ecy = new Float32Array(EDDIES); private _eom = new Float32Array(EDDIES); private _eR = new Float32Array(EDDIES);
  private _eLast = -1;
  // where snow may land
  private _lx = new Float32Array(LEDGES); private _ly = new Float32Array(LEDGES); private _lw = new Float32Array(LEDGES); private _ln = 0;
  // the wind
  private _p1 = rnd(0, TAU2); private _p2 = rnd(0, TAU2); private _gT0 = -1; private _gDir = 1; private _gStr = 0; private _gNext = 0; private _gAsk = 0; private _t = 0;
  private _spr: HTMLCanvasElement[] = []; private _nc = 0;

  constructor(o: AirOpts) { this.resize(o); }

  /** things in the air now (falling, or lying a moment where they landed) */
  get count(): number { return this._n; }

  /** the screen or the look changed: what is falling keeps its place */
  resize(o: AirOpts): void {
    try {
      const w = Math.max(1, fin(o?.w, 1)), h = Math.max(1, fin(o?.h, 1)), k = cl(fin(o?.k, 1), 0.2, 6), dpr = cl(fin(o?.dpr, 1), 0.5, 4), snow = o?.kind !== 'confetti';
      const cols = !snow && o?.colours && o.colours.length ? o.colours.slice(0, 8) : NY, sx = w / this._w, sy = h / this._h, st = this._st;
      if (snow !== this._snow) { st.fill(0); this._n = 0; this._bud.fill(0); }
      else if (sx !== 1 || sy !== 1) for (let i = 0; i < CAP; i++) { if (st[i] === LANDED) st[i] = 0; else if (st[i]) { this._x[i] *= sx; this._dx[i] *= sx; this._y[i] *= sy; } }
      this._w = w; this._h = h; this._k = k; this._dpr = dpr; this._dark = !!o?.dark; this._snow = snow; this._cols = cols;
      const key = `${snow}|${this._dark}|${k.toFixed(3)}|${dpr}|${snow ? '' : cols.join()}`;
      if (key !== this._key) { if (!snow && this._key) { st.fill(0); this._n = 0; } this._key = key; this._paint(); } // (paper of other colours: start the fall again rather than recolour it in the air)
    } catch { /* an odd size: keep what there was */ }
  }

  /** a finger moved here at this velocity (px/s): it leaves an eddy that carries the flakes along and curls them round */
  stir(x: number, y: number, vx: number, vy: number, r?: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const k = this._k, max = 1700 * k; vx = fin(vx, 0); vy = fin(vy, 0); let v = Math.hypot(vx, vy); if (v < 24 * k) return;
    if (v > max) { vx *= max / v; vy *= max / v; v = max; }
    const R = cl(fin(r as number, 0) || 90 * k, 24 * k, 260 * k); let i = this._eLast;
    // the same sweep of the finger feeds the eddy it has just left, a new sweep leaves a new one
    if (i >= 0 && this._elife[i] > 0 && this._eage[i] < 0.07 && Math.hypot(x - this._ex[i], y - this._ey[i]) < R * 0.7) { this._evx[i] += (vx - this._evx[i]) * 0.5; this._evy[i] += (vy - this._evy[i]) * 0.5; this._ex[i] = x; this._ey[i] = y; return; }
    i = (i + 1) % EDDIES; this._eLast = i;
    this._ex[i] = x; this._ey[i] = y; this._evx[i] = vx; this._evy[i] = vy; this._er[i] = R; this._eage[i] = 0; this._elife[i] = 1.25 + Math.min(0.6, v / (2400 * k));
  }

  /** a finger pressed here: a handful thrown up and out */
  puff(x: number, y: number, n?: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !this._spr.length) return;
    const k = this._k, m = cl(Math.round(fin(n as number, 10)), 0, 40);
    for (let j = 0; j < m; j++) {
      const i = this._make(j % 4 === 3 ? 0 : 1, x + rnd(-7, 7) * k, y + rnd(-7, 7) * k); if (i < 0) return;
      const a = -Math.PI / 2 + rnd(-1.15, 1.15), v = rnd(380, 820) * k * (i < CAP_FAR ? 0.7 : 1);
      this._ux[i] = Math.cos(a) * v; this._uy[i] = Math.sin(a) * v; this._fl[i] = (this._fl[i] & ~LANDS) | EXTRA | (Math.random() < 0.4 ? LANDS : 0);
      this._age[i] = 0.5; this._ttl[i] = 0.5 + rnd(2.6, 4.6); this._dx[i] = this._x[i]; this._n++;
    }
  }

  /** tops of panels (layer px) where snow may land */
  ledges(rects: readonly { x: number; y: number; w: number }[]): void {
    let n = 0;
    if (rects && rects.length) for (let i = 0; i < rects.length && n < LEDGES; i++) { const r = rects[i]; if (!r || !Number.isFinite(r.x) || !Number.isFinite(r.y) || !(r.w > 0)) continue; this._lx[n] = r.x; this._ly[n] = r.y; this._lw[n] = r.w; n++; }
    this._ln = n;
  }

  /** a gust now (the wind brings its own every 20 to 50 seconds); dir below 0 blows it to the left */
  gust(dir?: number): void { this._gAsk = dir && dir < 0 ? -1 : dir && dir > 0 ? 1 : Math.random() < 0.5 ? -1 : 1; }

  /** dt in seconds, t in ms */
  step(dt: number, t: number): void {
    if (!(dt > 0) || !Number.isFinite(t)) return; if (dt > 0.1) dt = 0.1;
    const W = this._w, H = this._h, k = this._k, snow = this._snow, sp = cl(fin(this.speed, 1), 0, 4), sdt = dt * sp, ws = 0.35 + 0.65 * Math.min(1.5, sp);
    const st = this._st, X = this._x, Y = this._y, DX = this._dx, UX = this._ux, UY = this._uy, PH = this._ph, AGE = this._age, TTL = this._ttl, FL = this._fl, SZ = this._sz, SW = this._sw;
    // the breeze: slow, never quite still; and the gusts that cross the screen
    if (t < this._t - 2000 || t > this._t + 120_000) { this._gT0 = -1; this._gNext = 0; } this._t = t;
    const br = (Math.sin(t * 0.00011 + this._p1) * 0.62 + Math.sin(t * 0.00029 + this._p2) * 0.38) * 30 * k * ws;
    if (!(this._gNext > 0)) this._gNext = t + rnd(9_000, 20_000);
    if (this._gAsk || (this._gT0 < 0 && t >= this._gNext)) { this._gDir = this._gAsk || (br !== 0 && Math.random() < 0.8 ? Math.sign(br) : Math.random() < 0.5 ? -1 : 1); this._gAsk = 0; this._gT0 = t; this._gStr = rnd(250, 380) * k * ws; }
    const rise = 0.14 * W + 60 * k, tail = 0.4 * W + 80 * k; let gOn = false, gFront = 0; const gDir = this._gDir, gStr = this._gStr;
    if (this._gT0 >= 0) { gFront = ((t - this._gT0) / 1000) * (0.55 * W + 200 * k); if (gFront > W + rise + 3.4 * tail) { this._gT0 = -1; this._gNext = t + rnd(20_000, 50_000); } else gOn = true; }
    // the eddies fade and drift on the way they were pushed
    let eOn = 0; const ex = this._ex, ey = this._ey, ecx = this._ecx, ecy = this._ecy, eom = this._eom, eR = this._eR;
    for (let e = 0; e < EDDIES; e++) {
      if (!(this._elife[e] > 0)) continue; const age = (this._eage[e] += dt), life = this._elife[e]; if (age >= life) { this._elife[e] = 0; continue; }
      const s = (1 - age / life) ** 2, vx = this._evx[e], vy = this._evy[e], v = Math.hypot(vx, vy) || 1, c = this._er[e] * 0.55;
      ex[e] += vx * 0.3 * s * dt; ey[e] += vy * 0.3 * s * dt; ecx[e] = (-vy / v) * c; ecy[e] = (vx / v) * c; eom[e] = ((v * 0.74 * s) / (2 * c)) * (age < 0.05 ? age / 0.05 : 1); eR[e] = this._er[e] * 2.1; eOn++;
    }
    for (let L = 0; L < 3; L++) { this._rel[L] = 1 - Math.exp(-dt / TAU[L]); this._live[L] = 0; }
    const ln = this._ln, lx = this._lx, ly = this._ly, lw = this._lw; let n = 0;
    for (let L = 0; L < 3; L++) {
      const wf = WF[L], ef = EF[L], rel = this._rel[L], end = L1[L]; let live = 0;
      for (let i = L0[L]; i < end; i++) {
        const s = st[i]; if (!s) continue;
        const age = (AGE[i] += dt);
        if (s === LANDED) { if (age >= TTL[i]) st[i] = 0; else n++; continue; }
        if (age >= TTL[i]) { st[i] = 0; continue; }
        const x = X[i], y = Y[i], sd = this._seed[i];
        // the air here: breeze, gust, eddies
        let ax = br * wf, ay = 0;
        if (gOn) { const b = gFront - (gDir > 0 ? x : W - x); if (b > 0) { const e = b < rise ? (b / rise) * (b / rise) * (3 - (2 * b) / rise) : Math.exp(-(b - rise) / tail), g = gStr * e * wf; ax += gDir * g * (0.85 + 0.3 * Math.sin(x * 0.011 + t * 0.006 + sd * 3)); ay += g * (0.2 + 0.22 * Math.sin(x * 0.017 - t * 0.005 + sd * 6)); } }
        if (eOn) for (let e = 0; e < EDDIES; e++) {
          if (!(this._elife[e] > 0)) continue; const R = eR[e], ddx = DX[i] - ex[e], ddy = y - ey[e]; if (ddx > R || ddx < -R || ddy > R || ddy < -R) continue;
          const R2 = R * R, om = eom[e] * ef; let rx = ddx - ecx[e], ry = ddy - ecy[e], q = 1 - (rx * rx + ry * ry) / R2;
          if (q > 0) { q *= q * om; ax -= ry * q; ay += rx * q; }
          rx = ddx + ecx[e]; ry = ddy + ecy[e]; q = 1 - (rx * rx + ry * ry) / R2;
          if (q > 0) { q *= q * om; ax += ry * q; ay -= rx * q; }
        }
        const ux = (UX[i] += (ax - UX[i]) * rel), uy = (UY[i] += (ay - UY[i]) * rel);
        const ph = (PH[i] += this._fr[i] * sdt); let fall = this._fall[i] * k;
        if (!snow) { const c = Math.cos((this._spin[i] += this._vs[i] * sdt)); fall *= 0.72 + 0.5 * (1 - (c < 0 ? -c : c)); }
        this._rot[i] += this._vr[i] * sdt + ux * 0.0016 * dt;
        const nx = x + ux * dt, ny = y + fall * sdt + uy * dt, m = (SZ[i] + SW[i]) * k + 10, fx = nx + SW[i] * k * (Math.sin(ph) + 0.35 * Math.sin(ph * 2.3 + sd * TAU2));
        X[i] = nx; Y[i] = ny; DX[i] = fx;
        if (ny - m > H || ny + m < -H) { st[i] = 0; continue; }
        if (nx < -m - 60 * k) X[i] = nx + W + 2 * m + 120 * k; else if (nx > W + m + 60 * k) X[i] = nx - W - 2 * m - 120 * k;
        if (FL[i] & LANDS && ny > y) {
          let at = ny >= H - 1 ? H : -1;
          if (at < 0) for (let j = 0; j < ln; j++) { const yy = ly[j]; if (y < yy && ny >= yy && fx > lx[j] + 5 * k && fx < lx[j] + lw[j] - 5 * k) { if ((sd * 7.3 + j * 0.37) % 1 < 0.6) at = yy; break; } }
          if (at >= 0) { st[i] = LANDED; X[i] = fx; Y[i] = at; AGE[i] = 0; TTL[i] = 1.1 + sd * 1.3; n++; continue; }
        }
        n++; if (!(FL[i] & EXTRA)) live++;
      }
      this._live[L] = live;
    }
    this._n = n;
    // keep each depth at its number: new ones come in at the top (or, when a fall is just starting, fade in all over), spare ones fade away
    // (at 1920 x 1080: density 0.35 is about 45 far, 52 middle, 4 near; density 1 about 129, 125 and 6, 260 in all; paper is bigger, so a little less of it)
    const den = cl(fin(this.density, 0), 0, 3), area = cl((W / k) * (H / k) / 2_073_600, 0.03, 2.4) * (snow ? 1 : 0.72);
    for (let L = 0; L < 3; L++) {
      const many = !(den > 0) ? 0 : L === 0 ? 129 * den * area : L === 1 ? 125 * Math.pow(den, 0.84) * area : Math.max(2, (3 + 3 * Math.min(1, den)) * area);
      const want = Math.min(L1[L] - L0[L] - (L === 2 ? 4 : 44), Math.round(many)); let live = this._live[L];
      if (live < want) {
        if (live < want * 0.5) this._fill[L] = 1; const fresh = this._fill[L] === 1; this._bud[L] = Math.min(8, this._bud[L] + dt * (fresh ? Math.max(20, want * 2.5) : Math.max(5, want * 1.5)));
        while (this._bud[L] >= 1 && live < want) { this._bud[L]--; const i = this._make(L, rnd(-0.03, 1.03) * W, 0); if (i < 0) break; const m = (SZ[i] + SW[i]) * k + 8; Y[i] = fresh ? rnd(-m, H * 0.96) : -m; DX[i] = X[i]; if (!fresh) AGE[i] = 0.5; live++; this._n++; }
      } else { this._fill[L] = 0; if (live > want + 2) { let spare = live - want; for (let i = L0[L]; i < L1[L] && spare > 0; i++) if (st[i] === FALLING && !(FL[i] & EXTRA)) { FL[i] |= EXTRA; TTL[i] = Math.max(0.6, AGE[i]) + rnd(0.5, 1.6); spare--; } } }
    }
  }

  /** the context is already scaled to CSS px */
  draw(g: CanvasRenderingContext2D): void {
    const S = this._spr, A = cl(fin(this.alpha, 1), 0, 1); if (!g || !this._n || !S.length || !(A > 0)) return;
    const k = this._k, st = this._st, X = this._dx, Y = this._y, SZ = this._sz, AGE = this._age, TTL = this._ttl, SP = this._sp, FL = this._fl, dark = this._dark;
    g.save();
    try {
      const ga = g.globalAlpha * A;
      if (this._snow) {
        // the far field first: tiny specks, all in one path and one fill (on a light page a cool blue-grey, so they read as depth)
        let far = false; g.beginPath();
        for (let i = 0; i < CAP_FAR; i++) { if (st[i] !== FALLING) continue; const age = AGE[i], left = TTL[i] - age; let r = SZ[i] * k * 0.3; if (age < 0.5) r *= age * 2; if (left < 0.6) r *= left / 0.6; if (!(r > 0.12)) continue; const x = X[i], y = Y[i]; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU2); far = true; }
        if (far) { g.globalAlpha = ga * (dark ? 0.72 : 0.5); g.fillStyle = dark ? '#ffffff' : `rgb(${SHADE})`; g.fill(); }
        for (let i = 0; i < CAP; i++) {
        const s = st[i]; if (!s || (s === FALLING && i < CAP_FAR)) continue; const d = SZ[i] * k, age = AGE[i], ttl = TTL[i];
        if (s === LANDED) { // a tiny mound: the top of a soft flake, sitting on the edge and sinking as it melts
          const u = age / ttl, w = d * (i < CAP_FAR ? 2 : 1.7) + 2 * k, h = (d * 0.55 + 1 * k) * (1 - 0.45 * u), m = S[S_DISC]; g.globalAlpha = ga * Math.min(1, this._a[i] + 0.3) * (1 - u * u); g.drawImage(m, 0, 0, m.width, m.height * 0.62, this._x[i] - w / 2, Y[i] - h, w, h); continue; }
        let al = this._a[i]; if (age < 0.5) al *= age * 2; if (ttl - age < 0.6) al *= (ttl - age) / 0.6; if (!(al > 0.004)) continue;
        const x = X[i], y = Y[i], img = S[SP[i]];
        if (FL[i] & TURNS) { // a crystal, slowly turning
          const r = this._rot[i], c = Math.cos(r), n = Math.sin(r); g.globalAlpha = ga * al;
          g.transform(c, n, -n, c, x, y); g.drawImage(img, -d / 2, -d / 2, d, d); g.transform(c, -n, n, c, -(c * x + n * y), n * x - c * y); continue;
        }
        if (i >= CAP_FAR + CAP_MID) { g.globalAlpha = ga * al; g.drawImage(img, x - d / 2, y - d / 2, d, d); continue; } // near and out of focus: round and very soft
        // an ordinary flake: it tumbles a little as it sways, and on a dark page glints now and then
        const tw = 0.1 * Math.sin(this._ph[i] * 1.7 + this._seed[i] * 9), w = d * (1 + tw), h = d * (1 - tw);
        if (dark) { const gl = Math.sin(this._ph[i] * 0.83 + this._seed[i] * 50); if (gl > 0.965) al = Math.min(1, al * (1 + (gl - 0.965) * 20)); }
        g.globalAlpha = ga * al; g.drawImage(img, x - w / 2, y - h / 2, w, h);
      } }
      else { const G = this._nc * 6; for (let i = 0; i < CAP; i++) {
        const s = st[i]; if (!s) continue; const d = SZ[i] * k, age = AGE[i], ttl = TTL[i], sp = SP[i], kind = sp % 6; let al = this._a[i], c = Math.cos(this._spin[i]), r = this._rot[i], x = X[i];
        if (s === LANDED) { const u = age / ttl; al *= 1 - u * u; c = 0.2; r = (this._seed[i] - 0.5) * 0.24; x = this._x[i]; }
        else { if (age < 0.5) al *= age * 2; if (ttl - age < 0.6) al *= (ttl - age) / 0.6; }
        if (!(al > 0.004)) continue;
        const back = c < 0, ac = Math.max(0.07, back ? -c : c), w = kind === 4 ? d * 2.5 : kind === 2 ? d * 0.82 : d, h = kind === 4 ? d * 0.8 * (0.45 + 0.55 * ac) : kind === 2 ? d * 0.82 * ac : d * 0.62 * ac, y = s === LANDED ? Y[i] - h / 2 : Y[i];
        const cr = Math.cos(r), nr = Math.sin(r); g.globalAlpha = ga * al;
        g.transform(cr, nr, -nr, cr, x, y); g.drawImage(S[sp + (back ? 1 : 0)], -w / 2, -h / 2, w, h);
        if (kind < 4 && !back && c > 0.9 && s === FALLING) { g.globalAlpha = ga * al * (c - 0.9) * 8.5; g.drawImage(S[G + (kind ? 1 : 0)], -w / 2, -h / 2, w, h); }
        g.transform(cr, -nr, nr, cr, -(cr * x + nr * y), nr * x - cr * y);
      } }
    } catch { /* a drawing that failed must not stop the page */ }
    g.restore();
  }

  /** one new thing at this depth; the caller places it and counts it. -1 when that depth is full */
  private _make(L: number, x: number, y: number): number {
    const a = L0[L], b = L1[L], st = this._st; let i = this._cur[L], f = -1;
    for (let n = b - a; n > 0; n--, i++) { if (i >= b) i = a; if (!st[i]) { f = i; break; } }
    if (f < 0) return -1; this._cur[L] = f + 1; i = f;
    const u = Math.random(), R = Math.random(), dark = this._dark; let sz: number, fall: number, sw: number, fr: number, al: number, sp: number, vr = 0, fl = 0;
    if (this._snow) {
      if (L === 0) { sz = dark ? 3.4 + u * 3 : 4.4 + u * 2.4; fall = 15 + u * 17 + rnd(0, 4); sw = rnd(3, 9); fr = rnd(0.5, 1.1); al = dark ? 0.72 : 0.5; sp = S_DISC; if (R < 0.2) fl = LANDS; }
      else if (L === 1) { const cry = R < 1 / 6; sz = cry ? 14 + u * 6 : dark ? 7.5 + u * 7.5 : 8 + u * 6.5; fall = 46 + u * 42 + rnd(0, 10); sw = rnd(9, 26); fr = rnd(0.7, 1.6); al = dark ? rnd(0.88, 1) : rnd(0.85, 1); sp = cry ? S_CRY + ((R * 997) % 3 | 0) : S_DISC + ((R * 997) % 3 | 0); if (cry) { fl = TURNS; vr = rnd(0.25, 0.9) * (R * 31 % 1 < 0.5 ? -1 : 1); } if (Math.random() < 1 / 3) fl |= LANDS; }
      else { sz = 22 + u * 18; fall = 340 + u * 170 + rnd(0, 30); sw = rnd(14, 38); fr = rnd(0.8, 1.7); al = rnd(0.82, 1); sp = S_BOKEH + (R * 997 % 2 | 0); }
    } else {
      const col = (Math.random() * this._nc) | 0, kind = L > 0 && R < 0.16 ? 4 : R < 0.42 ? 2 : 0; sp = col * 6 + kind; vr = rnd(0.4, 2.2) * (Math.random() < 0.5 ? -1 : 1);
      if (L === 0) { sz = 8 + u * 4; fall = 50 + u * 30; sw = rnd(8, 18); fr = rnd(1, 1.9); al = 0.82; if (R > 0.8) fl = LANDS; }
      else if (L === 1) { sz = 13 + u * 8; fall = 92 + u * 62; sw = rnd(16, 38); fr = rnd(1.2, 2.4); al = 1; if (Math.random() < 1 / 3) fl = LANDS; }
      else { sz = 27 + u * 13; fall = 270 + u * 130; sw = rnd(24, 52); fr = rnd(1.4, 2.6); al = 0.94; }
      this._vs[i] = rnd(3.2, 8.5) * (Math.random() < 0.5 ? -1 : 1) * (kind === 4 ? 0.5 : 1);
    }
    this._x[i] = x; this._y[i] = y; this._dx[i] = x; this._ux[i] = 0; this._uy[i] = 0; this._ph[i] = rnd(0, TAU2); this._fr[i] = fr; this._sw[i] = sw; this._fall[i] = fall; this._sz[i] = sz; this._a[i] = al;
    this._rot[i] = rnd(0, TAU2); this._vr[i] = vr; this._spin[i] = rnd(0, TAU2); this._age[i] = 0; this._ttl[i] = Infinity; this._seed[i] = Math.random(); this._sp[i] = sp; this._fl[i] = fl; st[i] = FALLING;
    return i;
  }

  /** make the sprites, once for this look and size */
  private _paint(): void {
    const q = this._k * Math.min(3, this._dpr), light = !this._dark, out: (HTMLCanvasElement | null)[] = [];
    try {
      if (this._snow) {
        out.push(flake(16 * q + 2, 0.5, light, [[0, 0, 1]]),
          flake(17 * q + 2, 0.42, light, [[-0.2, 0.1, 0.74], [0.22, -0.06, 0.72], [0.02, 0.16, 0.68]]), flake(17 * q + 2, 0.42, light, [[-0.16, -0.14, 0.7], [0.16, 0.12, 0.78], [0.24, -0.2, 0.5]]),
          crystal(26 * q, 0, light), crystal(26 * q, 1, light), crystal(26 * q, 2, light), bokeh(44 * q, light, true), bokeh(44 * q, light, false));
        this._nc = 0;
      } else {
        const cols = this._cols; this._nc = cols.length;
        for (const c of cols) out.push(paper(36 * q, 22 * q, c, 0, false, light), paper(36 * q, 22 * q, c, 0, true, light), paper(30 * q, 30 * q, c, 1, false, light), paper(30 * q, 30 * q, c, 1, true, light), streamer(90 * q, 28 * q, c, false, light), streamer(90 * q, 28 * q, c, true, light));
        out.push(glint(36 * q, 22 * q, 0), glint(30 * q, 30 * q, 1));
      }
    } catch { out.length = 0; }
    this._spr = out.length && out.every((c) => !!c) ? (out as HTMLCanvasElement[]) : [];
  }
}
