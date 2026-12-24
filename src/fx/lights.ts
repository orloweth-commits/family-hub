// The string along the top edge: glass bulbs on a twisted flex (or paper pennants, or little ringed orbs, or amber bulbs on the dark look).
// Everything is painted once into sprites; a frame draws the flex as one image and each lamp as two or three.
export interface LightsOpts { w: number; k: number; top: number; dpr: number; kind: 'bulb' | 'flag' | 'orb' | 'amber'; colours: readonly string[]; dark: boolean }

const HV = [0, 1, 2, 1, 0], PER = 5, SLOT = 25_000, MELT = 3_200, TOUCHES = 4, MAX = 400, TAU2 = Math.PI * 2;
const fin = (v: number, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const cl = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
type Ctx = CanvasRenderingContext2D; type RGB = [number, number, number];
function cv(w: number, h: number): [HTMLCanvasElement, Ctx] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = Math.max(2, Math.ceil(w)); c.height = Math.max(2, Math.ceil(h));
  const g = c.getContext('2d'); return g ? [c, g] : null;
}
function rgb(col: string, g: Ctx): RGB {
  let s = String(col || '').trim(); const hex = (h: string): RGB | null => { if (/^#[0-9a-f]{3}$/i.test(h)) h = `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`; return /^#[0-9a-f]{6}/i.test(h) ? [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] : null; };
  let v = hex(s); if (v) return v;
  try { g.fillStyle = '#ffd23f'; g.fillStyle = s; s = String(g.fillStyle); v = hex(s); if (v) return v; const m = s.match(/[\d.]+/g); if (m && m.length >= 3) return [+m[0], +m[1], +m[2]]; } catch { /* not a colour */ }
  return [255, 210, 63];
}
/** a colour moved towards white (f above 0) or black (f below 0), with an alpha */
const tone = (c: RGB, f: number, a = 1): string => { const to = f > 0 ? 255 : 0, u = f < 0 ? -f : f; return `rgba(${Math.round(c[0] + (to - c[0]) * u)},${Math.round(c[1] + (to - c[1]) * u)},${Math.round(c[2] + (to - c[2]) * u)},${a})`; };
function halo(g: Ctx, x: number, y: number, r: number, c: RGB, a: number): void {
  const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, tone(c, 0.1, a)); q.addColorStop(0.38, tone(c, 0, a * 0.42)); q.addColorStop(0.7, tone(c, 0, a * 0.12)); q.addColorStop(1, tone(c, 0, 0));
  g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU2); g.fill();
}
/** the glass of a bulb, hanging from 0,0 (u = one k in sprite px) */
function glass(g: Ctx, u: number): void { g.beginPath(); g.moveTo(-2.3 * u, 4.4 * u); g.bezierCurveTo(-5.5 * u, 7 * u, -4.9 * u, 12.6 * u, 0, 16.4 * u); g.bezierCurveTo(4.9 * u, 12.6 * u, 5.5 * u, 7 * u, 2.3 * u, 4.4 * u); g.closePath(); }

/** what hangs at one colour: the thing itself, and its light at each of the three heights a lamp hangs at in a span (the light includes the faint glow it throws on the edge above); up = k from the top of that picture to the middle of the light */
interface Lamp { body: HTMLCanvasElement; glow: HTMLCanvasElement[] | null; up: number[] }
/** how far below the edge each of the three heights hangs, in k (the flex drops 14) */
const HANG = [4.04, 10.76, 13], DROP = 14, GW = 34;

export class Lights {
  private _w = 0; private _k = 1; private _top = 0; private _dpr = 1; private _kind: LightsOpts['kind'] = 'bulb'; private _dark = false; private _key = '';
  private _n = 0; private _bx = new Float32Array(MAX); private _by = new Float32Array(MAX); private _sd = new Float32Array(MAX); private _ci = new Uint8Array(MAX); private _nc = 1;
  private _lamps: Lamp[] = []; private _flex: HTMLCanvasElement | null = null; private _full: HTMLCanvasElement | null = null; private _flexH = 0; private _fullH = 0;
  private _tx = new Float64Array(TOUCHES); private _tt = new Float64Array(TOUCHES).fill(-2); private _tn = 0;

  constructor(o: LightsOpts) { this.resize(o); }

  /** how far below `top` it reaches, in CSS px */
  get height(): number { return 40 * this._k; }

  resize(o: LightsOpts): void {
    try {
      const w = Math.max(0, fin(o?.w, 0)), k = cl(fin(o?.k, 1), 0.2, 6), top = fin(o?.top, 0), dpr = cl(fin(o?.dpr, 1), 0.5, 4), kind = o?.kind === 'flag' || o?.kind === 'orb' || o?.kind === 'amber' ? o.kind : 'bulb';
      const cols = o?.colours && o.colours.length ? o.colours.slice(0, 12) : ['#ff5a66', '#ffd23f', '#5fe39a', '#ffffff'];
      this._w = w; this._k = k; this._top = top; this._dpr = dpr; this._kind = kind; this._dark = !!o?.dark; this._nc = cols.length;
      // where each lamp hangs: five to a span, the flex sagging between clips
      const span = 176 * k, spans = w > 4 ? Math.max(2, Math.round(w / span)) : 0, sp = spans ? w / spans : 0, drop = DROP * k, n = Math.min(MAX, spans * PER);
      for (let i = 0; i < n; i++) { const s = (i / PER) | 0, u = ((i % PER) + 0.5) / PER; this._bx[i] = (s + u) * sp; this._by[i] = 4 * u * (1 - u) * drop - 1; this._ci[i] = i % cols.length; this._sd[i] = (Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1; if (this._sd[i] < 0) this._sd[i] += 1; }
      this._n = n;
      const key = `${kind}|${this._dark}|${k.toFixed(3)}|${dpr}|${cols.join()}`, q = k * Math.min(3, dpr);
      if (key !== this._key) { this._key = key; this._lamps = this._paint(cols, q); }
      // the flex alone, and the flex with every lamp hanging unlit on it: on a quiet frame the second is one image and each lamp only adds its light
      this._flexH = drop + 8 * k; this._fullH = drop + 22 * k;
      this._flex = n && this._lamps.length ? this._string(spans, sp, drop, this._flexH, false) : null; this._full = this._flex && kind !== 'flag' ? this._string(spans, sp, drop, this._fullH, true) : null;
    } catch { this._n = 0; }
  }

  /** a touch near the string: a wave of light runs both ways from x, and the nearest lamps swing. Give y too and a touch lower than the string is left alone (false) */
  touch(x: number, y?: number): boolean {
    if (!Number.isFinite(x) || !this._n || x < -40 * this._k || x > this._w + 40 * this._k) return false;
    if (y !== undefined && !(Number.isFinite(y) && y <= this._top + 46 * this._k)) return false;
    this._tx[this._tn] = x; this._tt[this._tn] = -1; this._tn = (this._tn + 1) % TOUCHES; return true;
  }

  /** t in ms; still = true draws them lit and unmoving (calm mode) */
  draw(g: CanvasRenderingContext2D, t: number, still?: boolean): void {
    const n = this._n, L = this._lamps; if (!g || !n || !L.length) return; t = Math.abs(fin(t, 0));
    g.save();
    try {
      const k = this._k, top = this._top, kind = this._kind, ga = g.globalAlpha, bx = this._bx, by = this._by, sd = this._sd, ci = this._ci, nc = this._nc, tx = this._tx, tt = this._tt;
      // the touches still ringing
      let live = 0; for (let j = 0; j < TOUCHES; j++) { if (tt[j] === -1) tt[j] = t; if (tt[j] >= 0 && (still || t - tt[j] > 3_400 || t < tt[j])) tt[j] = -2; if (tt[j] >= 0) live++; }
      const flagK = kind === 'flag', calm = !flagK && !live && !!this._full;
      if (calm) g.drawImage(this._full!, 0, top - 3 * k, this._w, this._fullH); else if (this._flex) g.drawImage(this._flex, 0, top - 3 * k, this._w, this._flexH);
      const slot = (t / SLOT) | 0, into = t - slot * SLOT, p0 = slot % 4, p1 = (p0 + 1) % 4, mw = into > SLOT - MELT ? (into - (SLOT - MELT)) / MELT : 0, melt = mw * mw * (3 - 2 * mw), flag = kind === 'flag';
      const q = this._k * Math.min(3, this._dpr), bw = L[0].body.width / q, bh = L[0].body.height / q, cy = (kind === 'orb' ? 9 : 10.4) * k;
      for (let i = 0; i < n; i++) {
        const x = bx[i], y = top + by[i], lamp = L[ci[i]], s = sd[i]; let a = 0, b = 1, lift = 0;
        if (!still) {
          a = flag ? Math.sin(t / 520 + i * 1.3) * 0.15 + Math.sin(t / 233 + i * 2.1) * 0.045 : Math.sin(t / 1150 + i * 0.9) * 0.028 + Math.sin(t / 470 + i * 2.3) * 0.012;
          if (!flag) { b = this._lev(p0, i, ci[i], nc, t, s); if (melt > 0) b += (this._lev(p1, i, ci[i], nc, t, s) - b) * melt; }
          if (live) for (let j = 0; j < TOUCHES; j++) {
            if (tt[j] < 0) continue; const age = (t - tt[j]) / 1000, d = x - tx[j], ad = d < 0 ? -d : d, far = (ad - age * 1150 * k) / (64 * k);
            if (far > -3 && far < 3) lift = Math.max(lift, Math.exp(-far * far) * Math.max(0, 1 - age / 2.6));
            if (ad < 170 * k) { const ph = age * 8.5 - ad / (70 * k); if (ph > 0) { const f = 1 - ad / (170 * k); a += (d < 0 ? -1 : 1) * 0.42 * f * f * Math.exp(-age * 1.25) * Math.sin(ph); } }
          }
          if (flag) a += lift * 0.3 * Math.sin(t / 60 + i); else b += (1 - b) * lift;
        }
        // a hair of swing is drawn as a hair of shift; only a lamp that has been knocked is really turned
        const turn = flag || a > 0.07 || a < -0.07; let ox = x + (flag ? 0 : a * 9 * k), oy = y, c = 1, sn = 0;
        if (turn) { c = Math.cos(a); sn = Math.sin(a); g.transform(c, sn, -sn, c, x, y); ox = 0; oy = 0; }
        if (flag) { const sq = still ? 1 : 0.9 + 0.1 * Math.cos(t / 410 + i * 1.7); g.globalAlpha = ga; g.drawImage(lamp.body, (-bw / 2) * sq, -1.2 * k, bw * sq, bh); }
        else {
          if (!calm) { g.globalAlpha = ga; g.drawImage(lamp.body, (turn ? 0 : x) - bw / 2, oy - 1 * k, bw, bh); }
          if (lamp.glow) { const v = HV[i % PER], gs = 1 + lift * 0.28, up = lamp.up[v] * k; g.globalAlpha = ga * b; g.drawImage(lamp.glow[v], ox - (GW / 2) * k * gs, oy + cy - up * gs, GW * k * gs, (up + (GW / 2) * k) * gs); }
        }
        if (turn) g.transform(c, -sn, sn, c, -(c * x + sn * y), sn * x - c * y);
      }
    } catch { /* never stop the page for the trim */ }
    g.restore();
  }

  /** how bright lamp i is under pattern p, a fifth to 1: 0 a slow wave along the string, 1 colour by colour, 2 a gentle twinkle, 3 a chase */
  private _lev(p: number, i: number, c: number, nc: number, t: number, s: number): number {
    let v: number;
    if (p === 0) v = 0.5 + 0.5 * Math.sin(t / 640 - i * 0.48);
    else if (p === 1) { const ph = (t / 1500) % nc; let d = c - ph; if (d < 0) d = -d; if (d > nc / 2) d = nc - d; v = d < 1.15 ? 1 - d / 1.15 : 0; }
    else if (p === 2) v = cl(0.56 + 0.3 * Math.sin(t / (640 + s * 900) + s * 40) + 0.16 * Math.sin(t / (210 + s * 160) + s * 90), 0, 1);
    else { let u = (i - t / 340) % 3; if (u < 0) u += 3; if (u > 1.5) u = 3 - u; v = u < 1.2 ? 1 - u / 1.2 : 0; }
    return 0.2 + 0.8 * v * v * (3 - 2 * v);
  }

  /** the flex (or twine) and its clips, painted once */
  private _string(spans: number, sp: number, drop: number, hh: number, lamps: boolean): HTMLCanvasElement | null {
    const k = this._k, w = this._w, kind = this._kind, dark = this._dark, q = Math.min(this._k * Math.min(3, this._dpr), 8000 / Math.max(1, w)), m = cv(w * q, hh * q); if (!m) return null; const [c, g] = m;
    g.scale(q, q); g.translate(0, 3 * k); g.lineCap = 'round';
    const run = (dy: number): void => { g.beginPath(); for (let i = 0; i < spans; i++) { g.moveTo(i * sp, -1 + dy); g.quadraticCurveTo((i + 0.5) * sp, 2 * drop + dy, (i + 1) * sp, -1 + dy); } };
    if (kind === 'orb') { run(0); g.strokeStyle = 'rgba(125,211,252,.62)'; g.lineWidth = 1.3 * k; g.stroke(); run(0); g.strokeStyle = 'rgba(224,246,255,.5)'; g.lineWidth = 0.5 * k; g.stroke(); }
    else if (kind === 'amber') { run(0); g.strokeStyle = 'rgba(255,176,46,.5)'; g.lineWidth = 1.5 * k; g.stroke(); g.setLineDash([2.2 * k, 3 * k]); run(0); g.strokeStyle = 'rgba(255,227,173,.4)'; g.lineWidth = 0.7 * k; g.stroke(); g.setLineDash([]); }
    else {
      const twine = kind === 'flag';
      if (!dark) { run(0.9 * k); g.strokeStyle = 'rgba(20,40,70,.16)'; g.lineWidth = 2.2 * k; g.stroke(); }
      run(0); g.strokeStyle = twine ? (dark ? '#a8763f' : '#8a5a2b') : dark ? '#1b6a3b' : '#14532d'; g.lineWidth = (twine ? 1.7 : 2.1) * k; g.stroke();
      // the twist: a paler strand showing every few px
      g.setLineDash([2 * k, 2.8 * k]); run(-0.25 * k); g.strokeStyle = twine ? (dark ? '#dcb07a' : '#c39a63') : dark ? '#4fbf7f' : '#2f9159'; g.lineWidth = 0.85 * k; g.stroke(); g.setLineDash([]);
    }
    // a clip at each end of a span
    if (kind === 'bulb' || kind === 'flag') for (let i = 0; i <= spans; i++) { const x = i * sp; g.fillStyle = dark ? '#c9d3df' : '#eef2f6'; g.strokeStyle = 'rgba(40,60,90,.45)'; g.lineWidth = 0.6 * k; g.beginPath(); g.rect(x - 2.6 * k, -3 * k, 5.2 * k, 3.6 * k); g.fill(); g.stroke(); g.fillStyle = 'rgba(40,60,90,.35)'; g.fillRect(x - 2.6 * k, 0.1 * k, 5.2 * k, 0.6 * k); }
    if (lamps) { const L = this._lamps, u = k * Math.min(3, this._dpr), bw = L[0].body.width / u, bh = L[0].body.height / u; for (let i = 0; i < this._n; i++) g.drawImage(L[this._ci[i]].body, this._bx[i] - bw / 2, this._by[i] - 1 * k, bw, bh); }
    return c;
  }

  /** each colour's lamp: what hangs there, its light, and the faint glow it throws on the edge above */
  private _paint(cols: readonly string[], q: number): Lamp[] {
    const out: Lamp[] = [], kind = this._kind, dark = this._dark;
    for (const col of cols) {
      const lamp = kind === 'flag' ? this._flag(col, q) : kind === 'orb' ? this._orb(col, q, dark) : this._bulb(col, q, dark, kind === 'amber');
      if (!lamp) return []; out.push(lamp);
    }
    return out;
  }

  private _bulb(col: string, u: number, dark: boolean, amber: boolean): Lamp | null {
    const a = cv(14 * u, 19 * u); if (!a) return null;
    const [bc, g] = a; let c = rgb(col, g); const pale = Math.min(c[0], c[1], c[2]) > 212, lightC: RGB = pale ? [255, 226, 150] : c; if (pale) c = [255, 247, 224];
    const rim = pale && !dark ? 'rgba(38,98,170,.55)' : tone(c, -0.45, 0.6);
    // unlit: coloured glass with a window of light on it, in a little socket
    g.translate(7 * u, 1 * u);
    const sock = (x: Ctx): void => { x.fillStyle = amber ? '#3a2a12' : dark ? '#1b6a3b' : '#14532d'; x.beginPath(); x.rect(-2.5 * u, 0, 5 * u, 4.6 * u); x.fill(); x.fillStyle = amber ? 'rgba(255,214,140,.45)' : 'rgba(140,230,170,.42)'; x.fillRect(-1.9 * u, 0.3 * u, 1.1 * u, 4 * u); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(-2.9 * u, 3.5 * u, 5.8 * u, 1.3 * u); x.fillStyle = amber ? '#6b4a1c' : dark ? '#2a8a52' : '#1f6f40'; x.fillRect(-2.9 * u, 3.3 * u, 5.8 * u, 0.7 * u); };
    const shine = (x: Ctx, s: number): void => { x.save(); x.translate(-1.7 * u, 8.2 * u); x.rotate(0.38); x.fillStyle = `rgba(255,255,255,${0.78 * s})`; x.beginPath(); x.ellipse(0, 0, 0.85 * u, 2.1 * u, 0, 0, TAU2); x.fill(); x.restore(); x.fillStyle = `rgba(255,255,255,${0.3 * s})`; x.beginPath(); x.arc(1.9 * u, 12.6 * u, 0.6 * u, 0, TAU2); x.fill(); };
    let q = g.createRadialGradient(-1.1 * u, 8.6 * u, 0.4 * u, 0, 10.2 * u, 7 * u); q.addColorStop(0, tone(c, 0.3)); q.addColorStop(0.5, tone(c, -0.06)); q.addColorStop(1, tone(c, pale ? -0.22 : -0.42));
    glass(g, u); g.fillStyle = q; g.fill(); g.strokeStyle = rim; g.lineWidth = 0.55 * u; g.stroke(); shine(g, 0.9); sock(g);
    // lit, once for each height a lamp hangs at: the glow it throws on the edge above, its halo, and the glass burning from the middle
    const glow: HTMLCanvasElement[] = [], up: number[] = [];
    for (const hang of HANG) {
      const top = 10.4 + hang + 1, m = cv(GW * u, (top + GW / 2) * u); if (!m) return null; const [gc, h] = m;
      h.save(); h.translate((GW / 2) * u, 0); h.scale(1, 0.5); halo(h, 0, 0, (GW / 2) * u, lightC, dark ? 0.5 : 0.42); h.restore();
      h.translate((GW / 2) * u, top * u); halo(h, 0, 0, 14.5 * u, lightC, dark ? 0.62 : 0.5); h.translate(0, -10.4 * u);
      q = h.createRadialGradient(0, 10 * u, 0.3 * u, 0, 10.2 * u, 6.6 * u); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.26, tone(c, 0.72)); q.addColorStop(0.66, tone(c, 0.14)); q.addColorStop(1, tone(c, pale ? -0.1 : -0.16));
      glass(h, u); h.fillStyle = q; h.fill(); h.strokeStyle = pale && !dark ? 'rgba(38,98,170,.4)' : tone(c, -0.3, 0.45); h.lineWidth = 0.45 * u; h.stroke(); shine(h, 0.7);
      glow.push(gc); up.push(top);
    }
    return { body: bc, glow, up };
  }

  private _flag(col: string, u: number): Lamp | null {
    const a = cv(22 * u, 22 * u); if (!a) return null; const [bc, g] = a, c = rgb(col, g), pale = Math.min(c[0], c[1], c[2]) > 232;
    g.translate(11 * u, 1.2 * u); const tri = (): void => { g.beginPath(); g.moveTo(-10 * u, -1 * u); g.lineTo(10 * u, -1 * u); g.lineTo(0, 19 * u); g.closePath(); };
    tri(); g.fillStyle = tone(c, pale ? -0.03 : 0); g.fill();
    const q = g.createLinearGradient(-10 * u, 0, 10 * u, 6 * u); q.addColorStop(0, 'rgba(255,255,255,.3)'); q.addColorStop(0.46, 'rgba(255,255,255,0)'); q.addColorStop(0.54, 'rgba(0,0,20,.06)'); q.addColorStop(1, 'rgba(0,0,20,.2)'); g.fillStyle = q; g.fill();
    g.save(); tri(); g.clip(); g.fillStyle = 'rgba(0,0,20,.16)'; g.fillRect(-10 * u, -1 * u, 20 * u, 2.6 * u); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-10 * u, 1.6 * u, 20 * u, 0.5 * u); g.restore();
    tri(); g.strokeStyle = pale ? 'rgba(38,98,170,.5)' : 'rgba(0,0,20,.24)'; g.lineWidth = Math.max(1, 0.45 * u); g.lineJoin = 'round'; g.stroke();
    return { body: bc, glow: null, up: [] };
  }

  private _orb(col: string, u: number, dark: boolean): Lamp | null {
    const a = cv(28 * u, 20 * u), b = cv(GW * u, GW * u); if (!a || !b) return null; const [bc, g] = a, [gc, h] = b, c = rgb(col, g), pale = Math.min(c[0], c[1], c[2]) > 212;
    g.translate(14 * u, 1 * u);
    const ring = (x: Ctx, from: number, to: number, al: number): void => { x.strokeStyle = tone(c, 0.35, al); x.lineWidth = 1.15 * u; x.beginPath(); x.ellipse(0, 9 * u, 9.5 * u, 3 * u, -0.4, from, to); x.stroke(); };
    const ballAt = (x: Ctx, lit: boolean): void => { const q = x.createRadialGradient(-1.6 * u, 7.2 * u, 0.3 * u, 0, 9 * u, 5.4 * u); q.addColorStop(0, lit ? 'rgba(255,255,255,1)' : tone(c, 0.55)); q.addColorStop(0.45, tone(c, lit ? 0.35 : 0)); q.addColorStop(1, tone(c, lit ? 0 : -0.45)); x.fillStyle = q; x.beginPath(); x.arc(0, 9 * u, 5.2 * u, 0, TAU2); x.fill(); if (pale && !dark) { x.strokeStyle = 'rgba(38,98,170,.5)'; x.lineWidth = 0.4 * u; x.stroke(); } };
    g.strokeStyle = 'rgba(125,211,252,.6)'; g.lineWidth = 0.7 * u; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 4 * u); g.stroke();
    ring(g, Math.PI, TAU2, 0.5); ballAt(g, false); ring(g, 0, Math.PI, 0.85);
    h.translate((GW / 2) * u, (GW / 2) * u); halo(h, 0, 0, 14.5 * u, c, dark ? 0.6 : 0.46); h.translate(0, -9 * u); ballAt(h, true); ring(h, 0, Math.PI, 1);
    return { body: bc, glow: [gc, gc, gc], up: [GW / 2, GW / 2, GW / 2] };
  }
}
