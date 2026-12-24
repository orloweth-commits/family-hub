/**
 * Fireworks for New Year: rising shells, a flash at the break, and stars that each have their own speed, feel gravity
 * and air drag, cool from white-hot through their colour to an ember, and trail a tapering tail drawn from their own
 * short history (the canvas is cleared every frame, so nothing is left behind as paint).
 * Self-contained and silent. All state lives in typed arrays made once; nothing is allocated per frame.
 */
export type Burst = 'peony' | 'chrysanthemum' | 'willow' | 'palm' | 'ring' | 'crossette' | 'crackle' | 'strobe' | 'heart' | 'star';
export interface FireOpts { w: number; h: number; k: number; dpr: number; light: boolean; phone: boolean }
type ShellOpts = { x?: number; ty?: number; kind?: Burst; colours?: readonly string[]; big?: number };

const KINDS: readonly Burst[] = ['peony', 'chrysanthemum', 'willow', 'palm', 'ring', 'crossette', 'crackle', 'strobe', 'heart', 'star'];
const WEIGHT: readonly number[] = [3, 3, 2, 2, 2, 2, 2, 1.5, 1.1, 1.1];
/** harmonious pairs: gold and red, cyan and violet, green and gold, pink and white, all gold */
const PAIRS: readonly (readonly [string, string])[] = [['#ffd23f', '#ff3b4e'], ['#38e1ff', '#b78bff'], ['#5dff8f', '#ffd23f'], ['#ff7ac8', '#ffffff'], ['#ffd23f', '#ffb02e']];
/** the same colours for a white page: deeper and richer, since light paint on white vanishes */
const LIGHT: Readonly<Record<string, string>> = { '#ffffff': '#7b5cf0', '#ff5a1f': '#d9480f', '#ffd23f': '#f59f00', '#ff3b4e': '#e3122a', '#38e1ff': '#0aa5d8', '#b78bff': '#8a3ffc', '#5dff8f': '#12a150', '#ff7ac8': '#f0247f', '#ffb02e': '#e8590c' };

const N = 1500, RESERVE = 100, HIST = 14, MAXSH = 40, MAXFL = 40, MAXEV = 420, MAXCOL = 40, LEVELS = 4, TAU = Math.PI * 2;
const WHITE = 0, EMBER = 1, GOLD = 2;
const F_GLIT = 1, F_STROBE = 2, F_SPLIT = 4, F_POP = 8, F_EMIT = 16, F_SHIFT = 32, F_PIN = 64, F_COOL = 128;
const LV: readonly number[] = [0.16, 0.38, 0.62, 0.9];

// a small seeded generator: one Math.random() seeds a whole firework, so its children look the same at any frame rate
let _s = 1;
const seed = (v: number): void => { _s = (v | 0) || 1; };
const rr = (): number => { _s = (Math.imul(_s, 1664525) + 1013904223) | 0; return (_s >>> 8) / 16777216; };
const rb = (a: number, b: number): number => a + (b - a) * rr();
const fresh = (): number => (Math.random() * 4294967296) | 0;
/** a steady 0..1 from a star's own number and a tick of its age (what blinks does so by time, not by frame) */
const hash = (a: number, b: number): number => { let h = Math.imul(a ^ Math.imul(b + 1, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

function lightOf(c: string): string {
  const known = LIGHT[c.toLowerCase()]; if (known) return known;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim()); if (!m) return c;
  const s = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; let r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 0.2 * mx || mx < 40) return '#7b5cf0';
  r = Math.max(0, mx - (mx - r) * 1.5); g = Math.max(0, mx - (mx - g) * 1.5); b = Math.max(0, mx - (mx - b) * 1.5);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; if (lum > 0.6) { const f = 0.6 / lum; r *= f; g *= f; b *= f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function sprite(col: string, core: number, soft = false): HTMLCanvasElement | null {
  try {
    if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); if (!g) return null;
    let gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (soft) { gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.3, 'rgba(255,255,255,.6)'); gr.addColorStop(0.62, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    else { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,.96)'); gr.addColorStop(0.4, 'rgba(255,255,255,.48)'); gr.addColorStop(0.7, 'rgba(255,255,255,.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffffff'; g.fillStyle = col; g.fillRect(0, 0, 64, 64);
    if (core > 0) { g.globalCompositeOperation = 'lighter'; gr = g.createRadialGradient(32, 32, 0, 32, 32, 9); gr.addColorStop(0, `rgba(255,255,255,${core})`); gr.addColorStop(0.5, `rgba(255,255,255,${core * 0.5})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
    return c;
  } catch { return null; }
}

export class Fireworks {
  private w = 0; private h = 0; private k = 1; private dpr = 1; private light = false; private phone = false; private ok = false; private limit = 1400; private base = 270;
  // the sparks (stars, tail sparks, the comet at the head of a rising shell)
  private readonly px = new Float32Array(N); private readonly py = new Float32Array(N); private readonly vx = new Float32Array(N); private readonly vy = new Float32Array(N);
  private readonly qx = new Float32Array(N); private readonly qy = new Float32Array(N);
  private readonly age = new Float32Array(N); private readonly life = new Float32Array(N); private readonly drag = new Float32Array(N); private readonly grav = new Float32Array(N);
  private readonly size = new Float32Array(N); private readonly aux = new Float32Array(N); private readonly gain = new Float32Array(N); private readonly fade = new Float32Array(N);
  private readonly hAcc = new Float32Array(N); private readonly hDt = new Float32Array(N); private readonly al = new Float32Array(N);
  private readonly ca = new Uint8Array(N); private readonly cb = new Uint8Array(N); private readonly fl = new Uint16Array(N); private readonly on = new Uint8Array(N); private readonly born = new Uint8Array(N);
  private readonly hl = new Uint8Array(N); private readonly hn = new Uint8Array(N); private readonly hh = new Uint8Array(N); private readonly sd = new Int32Array(N);
  private readonly hist = new Float32Array(N * HIST * 2); private readonly free = new Int16Array(N); private nFree = 0; private hi = 0; private n = 0; private spawned = false;
  // what the next sparks made are given (set before a break, put back after)
  private pGain = 1; private pFade = 0.67; private pAux = 0;
  // rising shells
  private readonly sOn = new Uint8Array(MAXSH); private readonly sX0 = new Float32Array(MAXSH); private readonly sX = new Float32Array(MAXSH); private readonly sY0 = new Float32Array(MAXSH); private readonly sY = new Float32Array(MAXSH);
  private readonly sAge = new Float32Array(MAXSH); private readonly sDur = new Float32Array(MAXSH); private readonly sWait = new Float32Array(MAXSH); private readonly sPh = new Float32Array(MAXSH); private readonly sAmp = new Float32Array(MAXSH);
  private readonly sBig = new Float32Array(MAXSH); private readonly sAcc = new Float32Array(MAXSH); private readonly sKind = new Uint8Array(MAXSH); private readonly sCa = new Uint8Array(MAXSH); private readonly sCb = new Uint8Array(MAXSH);
  private readonly sSeed = new Int32Array(MAXSH); private readonly sComet = new Int16Array(MAXSH); private nSh = 0;
  // flashes
  private readonly fX = new Float32Array(MAXFL); private readonly fY = new Float32Array(MAXFL); private readonly fAge = new Float32Array(MAXFL); private readonly fDur = new Float32Array(MAXFL); private readonly fR = new Float32Array(MAXFL); private readonly fC = new Uint8Array(MAXFL); private nFl = 0;
  // the running order of a display
  private readonly bT = new Float32Array(MAXEV); private readonly bX = new Float32Array(MAXEV); private readonly bY = new Float32Array(MAXEV); private readonly bB = new Float32Array(MAXEV); private readonly bK = new Int8Array(MAXEV); private readonly bP = new Int8Array(MAXEV);
  private bn = 0; private bi = 0; private bt = 0;
  // colours and their glow sprites
  private readonly cols: string[] = []; private readonly lcols: string[] = []; private readonly spr: (HTMLCanvasElement | null)[] = []; private readonly colIx = new Map<string, number>(); private soft: HTMLCanvasElement | null = null;
  // drawing: sparks sorted into buckets of one colour and one strength, so a whole bucket is one path and one fill
  private readonly bHead = new Int16Array(MAXCOL * LEVELS); private readonly bNext = new Int16Array(N);
  private readonly tx = new Float32Array(HIST + 3); private readonly ty = new Float32Array(HIST + 3); private readonly nx = new Float32Array(HIST + 3); private readonly ny = new Float32Array(HIST + 3);
  private lastKind = -1; private lastPair = -1; private lastX = 0.5; private readonly out: ShellOpts = {};

  constructor(o: FireOpts) {
    for (let i = 0; i < N; i++) this.free[i] = N - 1 - i; this.nFree = N;
    this._col('#ffffff'); this._col('#ff5a1f'); this._col('#ffd23f'); this.soft = sprite('#ffffff', 0, true);
    this.resize(o);
  }
  resize(o: FireOpts): void {
    try {
      const w = fin(o?.w) ? o.w : 0, h = fin(o?.h) ? o.h : 0; this.w = Math.max(0, w); this.h = Math.max(0, h); this.ok = this.w >= 8 && this.h >= 8;
      this.k = fin(o?.k) && o.k > 0 ? clamp(o.k, 0.3, 3) : 1; this.dpr = fin(o?.dpr) && o.dpr > 0 ? clamp(o.dpr, 0.5, 4) : 1; this.light = !!o?.light; this.phone = !!o?.phone;
      this.base = Math.max(40, Math.min(this.h * 0.25, this.w * 0.3)); // the reach of a full-sized break: a quarter of the screen's height
      this.limit = this.phone ? 500 : Math.round(clamp((1400 * this.w * this.h) / (1920 * 1080), 600, N - RESERVE));
    } catch { this.ok = false; }
  }
  get busy(): boolean { return this.n > 0 || this.nSh > 0 || this.nFl > 0 || this.bi < this.bn; }
  get count(): number { return this.n; }
  clear(): void {
    this.on.fill(0); this.born.fill(0); for (let i = 0; i < N; i++) this.free[i] = N - 1 - i; this.nFree = N; this.hi = 0; this.n = 0;
    this.sOn.fill(0); this.nSh = 0; this.nFl = 0; this.bn = 0; this.bi = 0; this.bt = 0;
  }
  launch(o?: ShellOpts): void { try { this._launch(o, 0); } catch { /* a firework never breaks the page */ } }
  burstAt(x: number, y: number, o?: { kind?: Burst; colours?: readonly string[]; big?: number }): void {
    try {
      if (!this.ok || !fin(x) || !fin(y)) return; seed(fresh());
      const ki = this._kind(o?.kind), big = fin(o?.big) ? clamp(o.big, 0.25, 2.5) : 1; this._pair(ki, o?.colours);
      this._break(clamp(x, -50, this.w + 50), clamp(y, -50, this.h + 50), ki, this.pa, this.pb, big, _s);
    } catch { /* never throws */ }
  }
  /**
   * A display. Shells are sent up for `ms` less the second or so a shell takes to climb, so the last of them break at about
   * `ms`; the sparks of the finale then take three seconds or so to burn out (`busy` says when it is all over).
   * Ones and twos, a pause, a volley, and round again; then a finale that quickens through the last fifth and ends with a wall of them at once.
   */
  barrage(ms: number, o?: { density?: number }): void {
    try {
      if (!this.ok) return; const len = fin(ms) ? clamp(ms, 600, 900_000) : 12_000, den = clamp(fin(o?.density) ? o.density : 1, 0.2, 3) * (this.phone ? 0.6 : 1);
      seed(fresh()); this.bn = 0; this.bi = 0; this.bt = 0;
      const rise = 1150, end = Math.max(200, len - rise), finale = Math.max(0, len * 0.8 - rise);
      let t = 0, ph = 0;
      while (t < finale - 350 && this.bn < MAXEV - 60) {
        const step = ph++ % 6;
        if (step === 0 || step === 1) { this._ev(t, rb(0.14, 0.86), rb(0.14, 0.38), -1, -1, 1); t += rb(620, 940) / den; }
        else if (step === 2) { const x = rb(0.18, 0.4), y = rb(0.16, 0.32), kd = this._pickAny(), p = Math.floor(rr() * PAIRS.length); this._ev(t, x, y, kd, p, 1); this._ev(t + 150, 1 - x, y, kd, p, 1); t += rb(820, 1100) / den; }
        else if (step === 3) t += rb(650, 1000) / den;
        else if (step === 4) { const nn = Math.round(rb(3.6, 5.4) * Math.sqrt(den)), kd = this._pickAny(), p = Math.floor(rr() * PAIRS.length), dir = rr() < 0.5, y = rb(0.16, 0.3); for (let i = 0; i < nn; i++) { const u = nn > 1 ? i / (nn - 1) : 0.5; this._ev(t + i * 115, 0.16 + 0.68 * (dir ? u : 1 - u), y + 0.06 * Math.sin(u * Math.PI), kd, p, 0.9); } t += nn * 115 + rb(950, 1350) / den; }
        else { this._ev(t, rb(0.36, 0.64), rb(0.12, 0.2), rr() < 0.5 ? 2 : 1, -1, 1.35); t += rb(900, 1250) / den; }
      }
      t = Math.max(t, finale); let gap = 300 / den;
      while (t < end - 260 && this.bn < MAXEV - 12) { this._ev(t, rb(0.07, 0.93), rb(0.12, 0.4), -1, -1, rb(0.9, 1.25)); gap = Math.max(95 / den, gap * 0.9); t += gap * rb(0.8, 1.2); }
      const wall = this.phone ? 4 : 7; for (let i = 0; i < wall; i++) this._ev(end + i * 14, 0.1 + (0.8 * i) / (wall - 1), i % 2 ? 0.3 : 0.16, i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 0, i % 3 === 0 ? 4 : -1, 1.3);
    } catch { /* never throws */ }
  }

  step(dt: number, t: number): void {
    void t;
    try {
      if (!fin(dt) || dt <= 0) return; if (dt > 0.1) dt = 0.1;
      if (this.spawned) { this.spawned = false; this.born.fill(0, 0, this.hi); } // what was made between frames moves with this one
      // the running order
      if (this.bi < this.bn) { this.bt += dt * 1000; while (this.bi < this.bn && this.bT[this.bi] <= this.bt) { const i = this.bi++, o = this.out; o.x = this.bX[i] * this.w; o.ty = this.bY[i] * this.h; o.kind = this.bK[i] >= 0 ? KINDS[this.bK[i]] : undefined; o.colours = this.bP[i] >= 0 ? PAIRS[this.bP[i]] : undefined; o.big = this.bB[i]; this._launch(o, (this.bt - this.bT[i]) / 1000, true); } }
      if (this.nSh) this._shells(dt);
      for (let i = 0; i < this.nFl; i++) { this.fAge[i] += dt; if (this.fAge[i] >= this.fDur[i]) { const l = --this.nFl; this.fX[i] = this.fX[l]; this.fY[i] = this.fY[l]; this.fAge[i] = this.fAge[l]; this.fDur[i] = this.fDur[l]; this.fR[i] = this.fR[l]; this.fC[i] = this.fC[l]; i--; } }
      if (this.n) this._sparks(dt);
    } catch { /* never throws */ }
  }

  draw(g: CanvasRenderingContext2D): void {
    if (!this.ok || !g || (this.n === 0 && this.nFl === 0)) return;
    g.save();
    try { if (this.light) this._drawLight(g); else this._drawDark(g); } catch { /* never throws */ }
    g.restore();
  }

  // ---- colours ----
  private _col(c: string): number {
    if (typeof c !== 'string' || !c) return GOLD; const have = this.colIx.get(c); if (have !== undefined) return have;
    if (this.cols.length >= MAXCOL) return GOLD + (c.length % (MAXCOL - GOLD));
    const i = this.cols.length; this.cols.push(c); this.lcols.push(lightOf(c)); this.spr.push(sprite(c, i === WHITE ? 1 : i === EMBER ? 0 : 0.34)); this.colIx.set(c, i); return i;
  }
  private pa = GOLD; private pb = GOLD;
  /** the two colours of a break into pa and pb */
  private _pair(ki: number, colours?: readonly string[]): void {
    if (colours && colours.length) { const a = Math.floor(rr() * colours.length) % colours.length, b = colours.length > 1 ? (a + 1 + Math.floor(rr() * (colours.length - 1))) % colours.length : a; this.pa = this._col(colours[a]); this.pb = this._col(colours[b]); return; }
    let p = ki === 2 ? 4 : ki === 8 ? (rr() < 0.6 ? 3 : 0) : Math.floor(rr() * PAIRS.length); if (ki !== 2 && ki !== 8 && p === this.lastPair) p = (p + 1 + Math.floor(rr() * (PAIRS.length - 1))) % PAIRS.length; this.lastPair = p;
    const flip = ki === 8 ? p === 0 : ki !== 2 && p !== 3 && rr() < 0.5; this.pa = this._col(PAIRS[p][flip ? 1 : 0]); this.pb = this._col(PAIRS[p][flip ? 0 : 1]);
  }
  private _pickAny(): number { let tot = 0; for (let i = 0; i < WEIGHT.length; i++) tot += WEIGHT[i]; let r = rr() * tot; for (let i = 0; i < WEIGHT.length; i++) { r -= WEIGHT[i]; if (r <= 0) return i; } return 0; }
  /** the kind asked for, or a pleasing one that is not the one before */
  private _kind(kind?: Burst): number {
    let ki = kind ? KINDS.indexOf(kind) : -1;
    if (ki < 0) { ki = this._pickAny(); for (let tries = 0; ki === this.lastKind && tries < 8; tries++) ki = this._pickAny(); if (ki === this.lastKind) ki = (ki + 1) % KINDS.length; }
    this.lastKind = ki; return ki;
  }

  // ---- making things ----
  private _ev(t: number, x: number, y: number, kind: number, pair: number, big: number): void { if (this.bn >= MAXEV) return; const i = this.bn++; this.bT[i] = t; this.bX[i] = x; this.bY[i] = y; this.bK[i] = kind; this.bP[i] = pair; this.bB[i] = big; }
  private _add(x: number, y: number, vx: number, vy: number, life: number, size: number, ca: number, cb: number, flags: number, hl: number, hDt: number, drag: number, grav: number, force = false): number {
    if (this.nFree === 0 || (!force && this.n >= this.limit)) return -1;
    const i = this.free[--this.nFree]; if (i >= this.hi) this.hi = i + 1; this.n++; this.on[i] = 1; this.born[i] = 1; this.spawned = true;
    this.px[i] = x; this.py[i] = y; this.qx[i] = x; this.qy[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.age[i] = 0; this.life[i] = this.light && !force ? life * 0.8 : life; this.size[i] = size; this.ca[i] = ca; this.cb[i] = cb; this.fl[i] = flags;
    this.drag[i] = drag; this.grav[i] = grav; this.gain[i] = this.pGain; this.fade[i] = this.pFade; this.aux[i] = this.pAux; this.sd[i] = (_s ^ 0x5bd1e995) + i; rr();
    hl = hl > HIST ? HIST : hl; this.hl[i] = hl; this.hDt[i] = hDt > 0.005 ? hDt : 0.03; this.hAcc[i] = 0; this.hh[i] = 0; this.hn[i] = hl ? 1 : 0; if (hl) { const b = i * HIST * 2; this.hist[b] = x; this.hist[b + 1] = y; }
    return i;
  }
  private _kill(i: number): void { if (!this.on[i]) return; this.on[i] = 0; this.n--; this.free[this.nFree++] = i; while (this.hi > 0 && !this.on[this.hi - 1]) this.hi--; }
  private _flash(x: number, y: number, r: number, c: number): void { if (this.nFl >= MAXFL) return; const i = this.nFl++; this.fX[i] = x; this.fY[i] = y; this.fAge[i] = 0; this.fDur[i] = 0.17; this.fR[i] = r; this.fC[i] = c; }

  private _launch(o: ShellOpts | undefined, lead: number, plan = false): void {
    if (!this.ok) return; let s = -1; for (let i = 0; i < MAXSH; i++) if (!this.sOn[i]) { s = i; break; } if (s < 0) return;
    seed(fresh()); const W = this.w, H = this.h, k = this.k, ki = this._kind(o?.kind);
    let xf = rb(0.1, 0.9); if (Math.abs(xf - this.lastX) < 0.16) xf = xf < 0.5 ? xf + 0.3 : xf - 0.3;
    const x = fin(o?.x) ? clamp(o.x, 0, W) : xf * W; this.lastX = x / W;
    const big = fin(o?.big) ? clamp(o.big, 0.25, 2.5) : 1, given = fin(o?.ty), floor = Math.min(0.4 * H, 0.82 * this.base * Math.min(big, 1.2)); // a height left to chance keeps most of the break on the screen
    let ty = given ? clamp(o!.ty!, 0.03 * H, 0.92 * H) : rb(0.12, 0.4) * H; if ((!given || plan) && ty < floor) ty = floor + rb(0, 0.04) * H; this._pair(ki, o?.colours);
    const y0 = H + 14 * k; this.sOn[s] = 1; this.nSh++; this.sX[s] = x; this.sX0[s] = x + rb(-0.05, 0.05) * W; this.sY0[s] = y0; this.sY[s] = ty; this.sAge[s] = fin(lead) && lead > 0 ? Math.min(lead, 0.2) : 0;
    this.sDur[s] = 0.82 + (0.46 * (y0 - ty)) / H + rb(-0.05, 0.05); this.sWait[s] = rb(0.09, 0.16); this.sPh[s] = rb(0, TAU); this.sAmp[s] = rb(3, 6.5) * k; this.sBig[s] = big; this.sAcc[s] = 0; this.sKind[s] = ki; this.sCa[s] = this.pa; this.sCb[s] = this.pb; this.sSeed[s] = _s;
    this.pGain = 1; this.pFade = 0; this.pAux = 0;
    this.sComet[s] = this._add(this.sX0[s], y0, 0, 0, 1e9, 3.3 * k * Math.pow(big, 0.3), GOLD, GOLD, F_PIN | F_COOL, 10, 0.03, 2, 60 * k, true);
    this.pFade = 0.67;
  }

  private _shells(dt: number): void {
    const k = this.k;
    for (let s = 0; s < MAXSH; s++) {
      if (!this.sOn[s]) continue; const a0 = this.sAge[s], a = a0 + dt, dur = this.sDur[s]; this.sAge[s] = a; const u = a / dur, c = this.sComet[s];
      if (c >= 0) {
        if (u < 0.93) {
          // fast off the ground, slowing to nothing at the top; the wobble dies away as it climbs
          const e = 1 - Math.pow(1 - u, 2.3), x = this.sX0[s] + (this.sX[s] - this.sX0[s]) * u + Math.sin(this.sPh[s] + a * 13) * this.sAmp[s] * (1 - u), y = this.sY0[s] + (this.sY[s] - this.sY0[s]) * e, ox = this.px[c], oy = this.py[c];
          this.qx[c] = ox; this.qy[c] = oy; this.px[c] = x; this.py[c] = y; this.vx[c] = (x - ox) / dt; this.vy[c] = (y - oy) / dt;
          // the tail: fine gold sparks shed behind it
          if (this.n < this.limit) { let acc = this.sAcc[s] + dt * (this.phone ? 34 : 62); if (acc >= 1) { seed(this.sSeed[s]); this.pGain = 0.8; this.pFade = 0.1; while (acc >= 1) { acc -= 1; const f = rr(); this._add(ox + (x - ox) * f + rb(-1.5, 1.5) * k, oy + (y - oy) * f, rb(-26, 26) * k, rb(10, 90) * k, rb(0.22, 0.6), rb(1.3, 2.1) * k, GOLD, GOLD, F_COOL, 0, 0, 2.2, 170 * k); } this.sSeed[s] = _s; this.pGain = 1; this.pFade = 0.67; } this.sAcc[s] = acc; }
        } else { this.fl[c] &= ~F_PIN; this.age[c] = 0; this.life[c] = 0.16; this.fade[c] = 0; this.vx[c] *= 0.5; this.vy[c] *= 0.5; this.sComet[s] = -1; }
      }
      if (a >= dur + this.sWait[s]) { this.sOn[s] = 0; this.nSh--; this._break(this.sX[s], this.sY[s], this.sKind[s], this.sCa[s], this.sCb[s], this.sBig[s], this.sSeed[s] ^ 0x2545f491); }
    }
  }

  /** stars thrown evenly over a ball (seen from the side, so they crowd at its rim as a real shell's do) */
  private _ball(x: number, y: number, n: number, R: number, jit: number, l0: number, l1: number, size: number, ca: number, cb: number, flags: number, hl: number, hDt: number, drag: number, grav: number): void {
    const rot = rb(0, TAU), tilt = rb(0, TAU), ct = Math.cos(tilt), st = Math.sin(tilt), v0 = R * drag;
    for (let i = 0; i < n; i++) { const z = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - z * z), a = i * 2.399963 + rot, v = v0 * rb(1 - jit, 1 + jit); if (this._add(x, y, r * Math.cos(a) * v, (r * Math.sin(a) * ct - z * st) * v, rb(l0, l1), size * rb(0.88, 1.12), ca, cb, flags, hl, hDt, drag, grav) < 0) return; }
  }

  private _break(x: number, y: number, ki: number, ca: number, cb: number, big: number, sv: number): void {
    seed(sv);
    const k = this.k, room = this.limit - this.n, sc = (this.phone ? 0.6 : 1) * clamp(1.3 - this.n / this.limit, 0.3, 1) * clamp(room / 150, 0, 1) * Math.min(1.5, Math.pow(big, 1.1));
    const R = this.base * big * rb(0.9, 1.1), z = k * Math.pow(big, 0.35), G = this.base / 235;
    this._flash(x, y, R, ca); if (room < 10) return;
    const cnt = (n: number): number => Math.max(6, Math.round(n * sc));
    this.pGain = 1; this.pFade = 0.67; this.pAux = 0;
    switch (ki) {
      case 0: { // peony: a full round ball of plain stars, often with a heart of another colour
        const two = rr() < 0.5, shift = !two && rr() < 0.4;
        this._ball(x, y, cnt(two ? 112 : 132), R, 0.05, 1.6, 2.2, 3.9 * z, ca, shift ? cb : ca, F_GLIT | (shift ? F_SHIFT : 0), 0, 0, 2.6, 62 * G);
        if (two) this._ball(x, y, cnt(36), R * 0.42, 0.07, 1.4, 1.9, 3.6 * z, cb, cb, F_GLIT, 0, 0, 2.6, 62 * G); break; }
      case 1: { // chrysanthemum: the same ball, every star drawing a long tail
        const two = rr() < 0.4; this._ball(x, y, cnt(96), R * 1.04, 0.05, 1.9, 2.5, 3.4 * z, ca, ca, F_GLIT, 11, 0.045, 2.3, 70 * G);
        if (two) this._ball(x, y, cnt(28), R * 0.4, 0.07, 1.4, 1.9, 3.6 * z, cb, cb, F_GLIT, 0, 0, 2.6, 62 * G); break; }
      case 2: // willow: slow gold that droops and hangs like branches
        this._ball(x, y, cnt(84), R * 1.14, 0.14, 3.5, 4.5, 2.9 * z, ca, ca, F_GLIT, HIST, 0.085, 1.45, 112 * G); break;
      case 3: { // palm: a few thick arms that rise and arc over, shedding fronds
        const arms = this.phone ? 6 : 8, v0 = R * 2.5; this.pFade = 0.75;
        for (let i = 0; i < arms; i++) { const a = -Math.PI / 2 + ((i + rb(0.25, 0.75)) / arms - 0.5) * 2.6, v = v0 * rb(0.86, 1.1); this.pAux = rr(); this._add(x, y, Math.cos(a) * v, Math.sin(a) * v, rb(2.4, 2.9), 6 * z, ca, ca, F_EMIT, 13, 0.05, 1.45, 250 * G); }
        this.pAux = 0; this.pFade = 0.5; this._ball(x, y, cnt(24), R * 0.2, 0.3, 0.6, 1.0, 3.2 * z, cb, cb, 0, 0, 0, 2.8, 62 * G); break; }
      case 4: { // ring: one or two flat rings, tilted
        const tilt = Math.cos(rb(0.85, 1.22)), phi = rb(0, Math.PI), second = rr(), n1 = cnt(56), life = rb(1.8, 2.1), drag = 2.6, cp = Math.cos(phi), sp = Math.sin(phi);
        const ring = (n: number, rad: number, c: number, c2: number, s2: number, sq: number): void => { const v0 = rad * drag; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, X = Math.cos(a), Y = Math.sin(a) * sq; this._add(x, y, (X * c2 - Y * s2) * v0, (X * s2 + Y * c2) * v0, life * rb(0.97, 1.03), 3.5 * z, c, c, 0, 3, 0.03, drag, 48 * G); } };
        ring(n1, R, ca, cp, sp, tilt);
        if (second < 0.4) ring(cnt(36), R * 0.56, cb, cp, sp, tilt); else if (second < 0.72) ring(cnt(48), R * 0.94, cb, -sp, cp, tilt * 0.8);
        else { this.pFade = 0.5; this._ball(x, y, cnt(14), R * 0.1, 0.4, 0.9, 1.3, 3.2 * z, cb, cb, F_GLIT, 0, 0, 2.6, 48 * G); } break; }
      case 5: // crossette: a few strong stars, each splitting into a cross of four part-way out
        for (let i = 0, n = cnt(20); i < n; i++) { const a = (i / n) * TAU + rb(-0.12, 0.12), r = i % 3 === 2 ? 0.55 : 1, v = R * 0.8 * 2.2 * r * rb(0.94, 1.06); this.pAux = rb(0.44, 0.56); this._add(x, y, Math.cos(a) * v, Math.sin(a) * v, 1.3, 4.2 * z, ca, cb, F_SPLIT, 6, 0.035, 2.2, 60 * G); }
        this.pAux = 0; break;
      case 6: // crackle: a small bright heart, then a cloud of tiny popping sparks
        this._ball(x, y, cnt(40), R * 0.5, 0.08, 1.2, 1.7, 3.4 * z, ca, ca, F_GLIT, 0, 0, 2.6, 62 * G);
        this.pGain = 0.5; this.pFade = 0.9; this._ball(x, y, cnt(110), R * 1.02, 0.34, 1.0, 2.2, 1.9 * k, GOLD, GOLD, F_POP | F_COOL, 0, 0, 2.5, 55 * G); break;
      case 7: // strobe: stars that hang and blink white
        this.pFade = 0.8; this._ball(x, y, cnt(72), R * 0.9, 0.28, 2.6, 3.4, 3.6 * z, ca, ca, F_STROBE | F_COOL, 0, 0, 3.0, 36 * G); break;
      default: { // heart and star: an outline facing us, every star at one drag so the shape holds as it grows
        const drag = 2.6, life = rb(2.0, 2.3), n = cnt(ki === 8 ? 70 : 80), rot = rb(-0.16, 0.16), cr = Math.cos(rot), sr = Math.sin(rot); this.pFade = 0.7;
        for (let pass = 0; pass < 2; pass++) { const m = pass ? Math.round(n * 0.5) : n, sc2 = pass ? 0.52 : 1, c = pass ? cb : ca;
          for (let i = 0; i < m; i++) { let X: number, Y: number;
            if (ki === 8) { const a = (i / m) * TAU, s = Math.sin(a); X = s * s * s; Y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 - 0.12; }
            else { const per = m / 10, e = Math.min(9, Math.floor(i / per)), f = i / per - e, a0 = -Math.PI / 2 + (e * Math.PI) / 5, a1 = a0 + Math.PI / 5, r0 = e % 2 ? 0.42 : 1.08, r1 = e % 2 ? 1.08 : 0.42; X = Math.cos(a0) * r0 * (1 - f) + Math.cos(a1) * r1 * f; Y = Math.sin(a0) * r0 * (1 - f) + Math.sin(a1) * r1 * f; }
            const v = R * 0.95 * sc2 * drag; this._add(x, y, (X * cr - Y * sr) * v, (X * sr + Y * cr) * v, life * (pass ? 0.9 : 1), (pass ? 3.0 : 3.6) * z, c, c, 0, 2, 0.03, drag, 42 * G); } } } }
    this.pGain = 1; this.pFade = 0.67; this.pAux = 0;
  }

  // ---- moving ----
  private _sparks(dt: number): void {
    const { px, py, vx, vy, qx, qy, age, life, drag, grav, fl, on, born, hl, hn, hh, hAcc, hDt, hist, aux } = this, k = this.k, top = this.hi;
    for (let i = 0; i < top; i++) {
      if (!on[i]) continue; if (born[i]) continue;
      const f = fl[i], a = (age[i] += dt);
      if (a >= life[i]) { if (f & F_POP) this._pop(i); this._kill(i); continue; }
      let ox: number, oy: number;
      if (f & F_PIN) { ox = qx[i]; oy = qy[i]; }
      else {
        ox = px[i]; oy = py[i]; const d = drag[i], gr = grav[i];
        // drag and gravity solved exactly over the step, so the path is the same at any frame rate
        if (d > 0.01) { const e = Math.exp(-d * dt), q = (1 - e) / d, vt = gr / d; px[i] = ox + vx[i] * q; py[i] = oy + (vy[i] - vt) * q + vt * dt; vx[i] *= e; vy[i] = vt + (vy[i] - vt) * e; }
        else { px[i] = ox + vx[i] * dt; py[i] = oy + vy[i] * dt + 0.5 * gr * dt * dt; vy[i] += gr * dt; }
      }
      const L = hl[i];
      if (L) { // the tail: where the star was, every so often (placed along the step, not at its end)
        let acc = hAcc[i] + dt; const hd = hDt[i];
        if (acc >= hd) { const b = i * HIST * 2, x = px[i], y = py[i]; let head = hh[i], cnt = hn[i]; while (acc >= hd) { acc -= hd; const u = 1 - acc / dt, uu = u < 0 ? 0 : u; head = head + 1 >= L ? 0 : head + 1; if (cnt < L) cnt++; hist[b + head * 2] = ox + (x - ox) * uu; hist[b + head * 2 + 1] = oy + (y - oy) * uu; } hh[i] = head; hn[i] = cnt; }
        hAcc[i] = acc;
      }
      if (f & F_SPLIT && a >= aux[i]) { // a crossette breaks into four at right angles
        seed(this.sd[i]); const a0 = Math.atan2(vy[i], vx[i]) + Math.PI / 4 + rb(-0.2, 0.2), sp = this.base * 1.25 * (this.size[i] / (4.2 * k)), sz = this.size[i] * 0.78; this.pGain = 1; this.pFade = 0.55;
        for (let j = 0; j < 4; j++) { const an = a0 + (j * Math.PI) / 2, c = this._add(px[i], py[i], vx[i] * 0.3 + Math.cos(an) * sp, vy[i] * 0.3 + Math.sin(an) * sp, rb(0.8, 1.1), sz, this.cb[i], this.cb[i], F_GLIT, 8, 0.032, 2.7, 75 * k); if (c >= 0) this.age[c] = Math.min(0.05, a - aux[i]); }
        this.pFade = 0.67; fl[i] = f & ~F_SPLIT; age[i] = 0; life[i] = 0.1; this.fade[i] = 0; fl[i] |= F_COOL;
      }
      if (f & F_EMIT && this.n < this.limit) { // a palm arm sheds fronds
        let acc = aux[i] + dt * (this.phone ? 16 : 40) * (a < life[i] * 0.8 ? 1 : 0);
        if (acc >= 1) { seed(this.sd[i]); this.pGain = 0.75; this.pFade = 0.15; while (acc >= 1) { acc -= 1; const u = rr(); this._add(ox + (px[i] - ox) * u, oy + (py[i] - oy) * u, vx[i] * 0.12 + rb(-20, 20) * k, vy[i] * 0.12 + rb(-12, 26) * k, rb(0.5, 1.15), rb(1.5, 2.3) * k, this.ca[i], this.ca[i], F_COOL | F_GLIT, 0, 0, 2.4, 130 * k); } this.sd[i] = _s; this.pGain = 1; this.pFade = 0.67; }
        aux[i] = acc;
      }
    }
    if (this.spawned) { this.spawned = false; born.fill(0, 0, this.hi); }
  }
  /** a crackle star goes off: a wink of white and a few tiny sparks */
  private _pop(i: number): void {
    seed(this.sd[i]); const k = this.k, x = this.px[i], y = this.py[i]; this.pGain = 1; this.pFade = 0; this.pAux = 0;
    this._add(x, y, 0, 0, 0.12, 6.5 * k, WHITE, WHITE, F_COOL, 0, 0, 2, 0);
    this.pFade = 0.3; for (let j = 0, n = this.n > this.limit * 0.8 ? 3 : 6; j < n; j++) { const a = rb(0, TAU), v = rb(60, 260) * k; this._add(x, y, Math.cos(a) * v, Math.sin(a) * v, rb(0.22, 0.6), rb(1.5, 2.3) * k, rr() < 0.5 ? WHITE : GOLD, GOLD, F_COOL, 0, 0, 3.2, 90 * k); }
    this.pFade = 0.67;
  }

  // ---- drawing ----
  /** how bright each spark is now, into `al`; and into buckets of one colour and one strength go the sparks with tails and the fine sparks (all of them when `all`) */
  private _sort(tails: number, all: boolean): void {
    const { age, life, fade, gain, fl, on, al, hl, hn, size, bHead, bNext } = this, top = this.hi, fine = 2.4 * this.k; bHead.fill(-1);
    for (let i = 0; i < top; i++) {
      if (!on[i]) continue; const f = fl[i], u = age[i] / life[i], fa = fade[i]; let a = u < fa ? 1 : (1 - u) / (1 - fa); a = a * (2 - a) * gain[i];
      if (f & F_STROBE) a *= hash(this.sd[i], Math.floor(age[i] * 11)) < 0.42 ? 1 : all ? 0 : 0.07;
      else if (f & F_GLIT && u > 0.67) a *= hash(this.sd[i], Math.floor(age[i] * 24)) < 0.5 ? 1.15 : 0.22;
      al[i] = a;
      const tail = hl[i] && hn[i], dot = size[i] < fine; if (!all && !tail && !dot) continue; const ta = all || dot ? a : a * tails; if (ta < 0.05) continue;
      const lv = ta >= 0.78 ? 3 : ta >= 0.5 ? 2 : ta >= 0.27 ? 1 : 0, c = f & F_SHIFT && u > 0.47 ? this.cb[i] : this.ca[i], b = c * LEVELS + lv; bNext[i] = bHead[b]; bHead[b] = i;
    }
  }
  /** one spark's tail as a tapering sliver, added to the path in hand: from the star back through its history to a point, in a few straight runs (a long drooping tail gets `sLong` of them, a shorter one `sMid`, a streak one) */
  private _tail(g: CanvasRenderingContext2D, i: number, half: number, sLong: number, sMid: number): void {
    const L = this.hl[i], cnt = this.hn[i]; if (!L || !cnt) return; const X = this.tx, Y = this.ty, NX = this.nx, NY = this.ny, hist = this.hist, b = i * HIST * 2, head = this.hh[i], stride = Math.ceil(cnt / (L >= 12 ? sLong : L >= 6 ? sMid : 1));
    X[0] = this.px[i]; Y[0] = this.py[i]; let m = 1;
    for (let j = stride - 1; ; j += stride) { if (j >= cnt - 1) j = cnt - 1; let ix = head - j; if (ix < 0) ix += L; X[m] = hist[b + ix * 2]; Y[m] = hist[b + ix * 2 + 1]; m++; if (j >= cnt - 1) break; }
    if (cnt === L) { // the far end draws in smoothly as the oldest place is about to be forgotten
      const u = clamp(this.hAcc[i] / this.hDt[i], 0, 1); let tx = X[0], ty = Y[0]; if (cnt > 1) { let ix = head - (cnt - 2); if (ix < 0) ix += L; tx = hist[b + ix * 2]; ty = hist[b + ix * 2 + 1]; } X[m - 1] += (tx - X[m - 1]) * u; Y[m - 1] += (ty - Y[m - 1]) * u; }
    let nx = 0, ny = 0; const last = m - 1;
    for (let j = 0; j < last; j++) { const p = j ? j - 1 : 0, dx = X[p] - X[j + 1], dy = Y[p] - Y[j + 1], l = Math.sqrt(dx * dx + dy * dy); if (l > 0.01) { nx = -dy / l; ny = dx / l; } const wd = half * (1 - j / last); NX[j] = nx * wd; NY[j] = ny * wd; }
    g.moveTo(X[0] + NX[0], Y[0] + NY[0]); for (let j = 1; j < last; j++) g.lineTo(X[j] + NX[j], Y[j] + NY[j]); g.lineTo(X[last], Y[last]); for (let j = last - 1; j >= 0; j--) g.lineTo(X[j] - NX[j], Y[j] - NY[j]);
  }

  /** on a dark screen: light added to light, a soft glow under every star so that where they crowd they bloom */
  private _drawDark(g: CanvasRenderingContext2D): void {
    const { px, py, age, life, size, fl, on, al, hl, spr, cols, bHead, bNext } = this, top = this.hi, full = this.n > 900, many = this.n > 600, sLong = full ? 4 : 7, sMid = full ? 1 : 2, thin = 0.7 / this.dpr, fine = 2.4 * this.k;
    g.globalCompositeOperation = 'lighter';
    const white = spr[WHITE], ember = spr[EMBER], fg = this.nFl > 3 ? Math.sqrt(3 / this.nFl) : 1; // a crowd of breaks (or of fingers) at once: each flash a little gentler, so the screen never whites out
    for (let i = 0; i < this.nFl; i++) { // the flash: a wide soft disc of white on the air round the break, a hard white heart, and a wash of the shell's colour
      const p = this.fAge[i] / this.fDur[i], q = 1 - p, R = this.fR[i], x = this.fX[i], y = this.fY[i], halo = spr[this.fC[i]], soft = this.soft;
      if (halo) { const r = R * (1.3 + 0.4 * p); g.globalAlpha = 0.5 * q * fg; g.drawImage(halo, x - r, y - r, r * 2, r * 2); }
      if (soft) { const r = R * (0.72 + 0.3 * p); g.globalAlpha = 0.8 * q * Math.sqrt(q) * fg; g.drawImage(soft, x - r, y - r, r * 2, r * 2); }
      if (white) { const r = R * (0.2 + 0.2 * p); g.globalAlpha = q * q; g.drawImage(white, x - r, y - r, r * 2, r * 2); }
    }
    // tails, and the fine sparks (a shell's own tail, a palm's fronds, crackle) as plain specks: a whole bucket is one path and one fill
    this._sort(0.78, false);
    for (let b = 0; b < bHead.length; b++) { let i = bHead[b]; if (i < 0) continue; g.fillStyle = cols[(b / LEVELS) | 0]; g.globalAlpha = LV[b % LEVELS]; g.beginPath(); for (; i >= 0; i = bNext[i]) { const z = size[i]; if (hl[i]) this._tail(g, i, Math.max(z * 0.6, thin), sLong, sMid); if (z < fine) g.rect(px[i] - z * 0.7, py[i] - z * 0.7, z * 1.4, z * 1.4); } g.fill(); }
    // the stars themselves: a glow sprite each
    for (let i = 0; i < top; i++) {
      if (!on[i] || size[i] < fine) continue; let a = al[i]; if (a < 0.03) continue; const f = fl[i], u = age[i] / life[i], x = px[i], y = py[i]; let r = size[i] * 3 * (1 - 0.25 * u), c = this.ca[i];
      if (f & F_STROBE) { if (a > 0.2) { r *= 1.5; c = WHITE; } }
      else if (f & F_GLIT && u > 0.67 && a > 0.5 * this.gain[i]) c = WHITE;
      else if (f & F_SHIFT) { const s = (u - 0.42) / 0.1; if (s >= 1) c = this.cb[i]; else if (s > 0) { const o = spr[this.cb[i]]; if (o) { g.globalAlpha = a * s; g.drawImage(o, x - r, y - r, r * 2, r * 2); } a *= 1 - s; } }
      if (!(f & F_COOL)) {
        const hot = 1 - u * 5; // white-hot for its first fifth (when the sky is crowded, white and then colour rather than one laid over the other)
        if (hot > 0 && white) { if (many) { if (hot > 0.45) { c = WHITE; r *= 1.1; } } else { const rh = r * 1.15; g.globalAlpha = hot * a; g.drawImage(white, x - rh, y - rh, rh * 2, rh * 2); } }
        const e = (u - 0.84) / 0.13; // and an ember at the very end
        if (e > 0.5 && c !== WHITE && ember) { c = EMBER; a *= 0.85; }
      }
      const s = spr[c]; g.globalAlpha = a > 1 ? 1 : a;
      if (s) g.drawImage(s, x - r, y - r, r * 2, r * 2); else { g.fillStyle = cols[c]; g.fillRect(x - 1.5, y - 1.5, 3, 3); }
    }
  }

  /** on a white page: ordinary paint in rich colour with a darker line down the middle, no glow and no white heat */
  private _drawLight(g: CanvasRenderingContext2D): void {
    const { px, py, size, hl, bHead, bNext, lcols } = this, full = this.n > 900, sLong = full ? 4 : 7, sMid = full ? 1 : 2, fine = 2.4 * this.k;
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < this.nFl; i++) { const p = this.fAge[i] / this.fDur[i], r = this.fR[i] * (0.2 + 0.35 * p); g.globalAlpha = 0.2 * (1 - p) * (1 - p); g.fillStyle = lcols[this.fC[i]]; g.beginPath(); g.arc(this.fX[i], this.fY[i], r, 0, TAU); g.fill(); }
    this._sort(1, true);
    for (let b = 0; b < bHead.length; b++) { let i = bHead[b]; if (i < 0) continue; g.fillStyle = lcols[(b / LEVELS) | 0]; g.globalAlpha = LV[b % LEVELS]; g.beginPath();
      for (; i >= 0; i = bNext[i]) { const z = size[i]; if (z < fine) { g.rect(px[i] - z, py[i] - z, z * 2, z * 2); continue; } const r = z * (hl[i] ? 0.8 : 1.15); this._tail(g, i, r, sLong, sMid); g.moveTo(px[i] + r, py[i]); g.arc(px[i], py[i], r, 0, TAU); } g.fill(); }
    if (full) return; // the darker middle is a nicety: left off when the page is thick with sparks
    g.fillStyle = '#1c1035';
    for (let lv = 1; lv < LEVELS; lv++) { let any = false; g.globalAlpha = LV[lv] * 0.34; g.beginPath(); for (let b = lv; b < bHead.length; b += LEVELS) for (let i = bHead[b]; i >= 0; i = bNext[i]) { const z = size[i]; if (z < fine) continue; const r = z * (hl[i] ? 0.34 : 0.5); any = true; this._tail(g, i, r, sLong, sMid); g.moveTo(px[i] + r, py[i]); g.arc(px[i], py[i], r, 0, TAU); } if (any) g.fill(); }
  }
}
