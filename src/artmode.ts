import { html, nothing, type TemplateResult } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import type { FamilyHubConfig, Hass } from './types';
import { ART_DEFAULTS, adoptArt, artListOf, artOf, loadArt, pickArt, seasonArt, showableArt, type ArtItem } from './artlib';
import { forgetMedia, mediaUrl } from './media';
import { checkWaiting } from './artcheck';
import { CameraWatch, type CamFault } from './presence';
import { isWall } from './trust';
import { hm, minsNow, bedtimeFor, getShape } from './util';
/** Whether a picture's address loads in full (the screensaver shows nothing half-fetched). */
const loads = (url: string): Promise<boolean> => new Promise<boolean>((yes) => { const im = new Image(); im.onload = () => yes(true); im.onerror = () => yes(false); im.src = url; });

/* ------------------------------------------------------------------ *
 * Art mode: the panel's screensaver. After a while with nobody using it
 * the page fades (slowly) into tonight's artwork with a clock; a touch,
 * or someone walking up, brings the hub straight back. At night the
 * same pictures stay up, dimmer and warmer, and the screen is at its lowest.
 *
 * The screen itself never sleeps: art mode is a state of the page, so a
 * kiosk never loses its display. Dimming the backlight is optional, and
 * only through an entity Home Assistant already has.
 * ------------------------------------------------------------------ */

/** From the earliest bedtime among the children until the household's morning (the end of quiet hours, never before 5 am): the artwork is at its night level. */
export const artNight = (kids: { bedtime?: string }[] = [], quiet: { start?: string; end?: string } = {}, d = new Date()): boolean => {
  if (!kids.length) return false;
  const n = minsNow(d), wake = Math.max(5 * 60, hm(quiet.end ?? '06:30'));
  return n < wake || kids.some((k) => n >= hm(bedtimeFor(k.bedtime, d)));
};

/** Where the clock sits (0 to 1 across, 0 to 1 down): a slow wander that takes hours to repeat, so no pixel rests. */
export const drift = (d: Date): [number, number] => {
  const t = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  return [0.5 + 0.5 * Math.sin(t / 9), 0.5 + 0.5 * Math.cos(t / 14)];
};

interface Shown { url: string; n: number; file: string }
export interface ArtHost { hass?: Hass; requestUpdate(): void }

/** how long the panel waits at night when the screensaver has been switched off by day: the night level still needs it */
const NIGHT_IDLE_MS = 3 * 60_000;
/** (batch 57) the screensaver's slow fade-in (`afade`, 2.5 s in artCss), with a frame to spare: after it, what lies under the layer is still */
export const ART_IN_MS = 2_600;
/** the screen's brightness follows the light no faster than this, and by no more than this many points at a time */
export const BRIGHT_EVERY_MS = 60_000, BRIGHT_STEP = 6;
export interface BrightIn { /** the sun's height above the horizon, degrees (below it is negative); undefined when Home Assistant has no sun */ elevation?: number; /** the room's light in lux, when there is a reading */ lux?: number; floor?: number; ceiling?: number }
/**
 * How bright the screen should be while the hub is in use, 1 to 100: a curve on the sun's height for this house (the floor from
 * six degrees below the horizon, the ceiling from thirty above), moved up or down by as much as twenty points by the room's own light
 * when there is a reading (a dark room at noon, lamps on after dusk). With neither a sun nor a reading it is the ceiling, as before.
 */
export const brightTarget = (i: BrightIn): number => {
  const lo = Math.max(1, Math.min(100, i.floor ?? ART_DEFAULTS.brightFloor)), hi = Math.max(lo, Math.min(100, i.ceiling ?? 100));
  const hasSun = Number.isFinite(i.elevation), hasLux = Number.isFinite(i.lux) && (i.lux as number) >= 0;
  if (!hasSun && !hasLux) return hi;
  const sun = hasSun ? Math.max(0, Math.min(1, ((i.elevation as number) + 6) / 36)) : 0.5;
  // lux is felt on a log scale: about 1 lux is a dark room, 30 a lamp-lit one, 1000 a bright day indoors
  const room = hasLux ? Math.max(0, Math.min(1, Math.log10((i.lux as number) + 1) / 3)) : sun;
  // the sun leads; the room moves it. With no sun to go by, the room's light is all there is
  return Math.round(Math.max(lo, Math.min(hi, lo + (hi - lo) * (hasSun ? sun : room) + (hasSun && hasLux ? (room - 0.5) * 40 : 0))));
};

export class ArtMode {
  /** the artwork is up */
  on = false;
  /** it came up by itself this many ms ago (0 = it is not up) */
  since = 0;
  cur: Shown | null = null; prev: Shown | null = null;
  items: ArtItem[] = [];
  /** why the camera cannot watch, if it cannot */
  camFault: CamFault = '';
  private _pool: ArtItem[] = []; private _seen = new Set<string>(); private _n = 0; private _shownAt = 0; private _loadedAt = 0; private _loading = false;
  private _cam: CameraWatch | null = null; private _level = -1; private _hub = -1; private _hubAt = 0; private _state = '';
  constructor(private host: ArtHost, private cfg: () => FamilyHubConfig | undefined, private touched: () => void) {}

  private get a() { return artOf(this.cfg()); }
  get idleMs(): number { const m = Number(this.a.idle_minutes ?? ART_DEFAULTS.idle); return Number.isFinite(m) && m > 0 ? m * 60_000 : 0; }
  get intervalMs(): number { const m = Number(this.a.interval_minutes ?? ART_DEFAULTS.interval); return Math.max(0.25, Number.isFinite(m) && m > 0 ? m : ART_DEFAULTS.interval) * 60_000; }

  /**
   * Once a second. `idleFor` is how long since the last touch or presence; `blocked` is true while something must not be covered
   * (a timer, an alarm, a call, a sheet, a keyboard, a music session); `todays` are today's event titles, for choosing pictures.
   */
  tick(idleFor: number, blocked: boolean, todays: string[] = [], night = false, quick = 0): void {
    // (0.39.13) `quick`: the screen is locked to the screensaver. It comes up after this many ms whatever the setting, and somebody walking past does not wake it
    this._shut = quick > 0;
    if (!quick && this._presence()) return;
    if (this.on && blocked) { this.wake(); return; }
    const idle = quick || this.idleMs || (night ? NIGHT_IDLE_MS : 0);
    if (!this.on && idle && idleFor >= idle && !blocked && !document.hidden) this.enter(todays);
    if (this.on && Date.now() - this._shownAt >= this.intervalMs) void this._next();
    if (this.on && Date.now() - this._loadedAt > 10 * 60_000) void this._load(todays);
  }
  enter(todays: string[] = []): void {
    if (this.on) return;
    this.on = true; this.since = Date.now(); this._shownAt = Date.now();
    void this._load(todays).then(() => { if (this.on && !this.cur) void this._next(); });
    this.host.requestUpdate();
  }
  wake(): void {
    if (!this.on) return;
    this.on = false; this.since = 0; this.prev = null;
    this.host.requestUpdate();
    // (2 Dec) the next time it comes up it opens on a fresh picture, drawn at random now, once the quick fade-out is over
    window.setTimeout(() => { if (!this.on) void this._prepare(); }, 1500);
  }

  /** Someone is there: a sensor says so, or the camera saw movement. Either counts as a touch, and wakes the panel. */
  /** Until this time the camera's movement is ignored: More › Night gives the person who chose it 15 s to walk off (the owner, 29 Nov). */
  camQuietUntil = 0;
  /** (0.39.17) locked to the screensaver: a camera already watching goes on looking, and what it sees wakes nothing until the lock ends */
  private _shut = false;
  private _presence(): boolean {
    const a = this.a, src = a.presence ?? 'none'; let here = false;
    if (src === 'sensor' && a.presence_entity) {
      const st = this.host.hass?.states[a.presence_entity]?.state ?? '';
      if (st === 'on') { here = true; this.touched(); if (this.on) this.wake(); }
    }
    // the camera is the wall panel's alone: a phone or tablet showing the same dashboard never opens its own (0.38.37)
    if (src === 'camera' && isWall()) {
      if (!this._cam) {
        this._cam = new CameraWatch(() => ({ sensitivity: this.a.camera_sensitivity, margin: this.a.camera_margin }), () => { if (this._shut || Date.now() < this.camQuietUntil) return; this.touched(); if (this.on) this.wake(); }, () => { this.camFault = this._cam?.fault ?? ''; });
        void this._cam.start();
      }
    } else if (this._cam) { this._cam.stop(); this._cam = null; this.camFault = ''; }
    return here;
  }

  private async _load(todays: string[]): Promise<void> {
    if (this._loading) return; this._loading = true;
    try {
      const items = await loadArt(this.host.hass, artListOf(this.cfg()));
      this._loadedAt = Date.now();
      if (items) void adoptArt(this.host.hass, artListOf(this.cfg()), items).then((n) => { if (n) this._loadedAt = 0; });
      // (0.38.57) new pictures waiting for their likeness check are checked here, on an admin screen, and shown once kept
      const cf = this.cfg(); if (items && cf) void checkWaiting(this.host.hass, cf, items).then((n) => { if (n) this._loadedAt = 0; }).catch(() => undefined);
      if (items) { this.items = items; this._pool = seasonArt(showableArt(items)); }
      void todays; // (2 Dec) the order is random now: today's events no longer choose it
    } finally { this._loading = false; }
  }
  /** The next picture, drawn at random (2 Dec): found, fetched and ready before it is shown, so the cross-fade never shows half a picture. One that cannot be fetched, even at a fresh address, is skipped. */
  private async _next(): Promise<void> {
    this._shownAt = Date.now();
    const s = await this._fetch();
    if (!s || !this.on || s.file === this.cur?.file) return;
    this.prev = this.cur; this.cur = { url: s.url, n: ++this._n, file: s.file }; this._shownAt = Date.now();
    this.host.requestUpdate();
  }
  /** While the screensaver is down: the picture it will open on next time, drawn at random and fetched ahead. */
  private async _prepare(): Promise<void> {
    if (!this._pool.length) return;
    const s = await this._fetch();
    if (s && !this.on && s.file !== this.cur?.file) { this.prev = null; this.cur = { url: s.url, n: ++this._n, file: s.file }; }
  }
  private async _fetch(): Promise<{ url: string; file: string } | null> {
    for (let tries = 0; tries < Math.min(6, this._pool.length); tries++) {
      const it = pickArt(this._pool, this._seen, this.cur?.file); if (!it) return null;
      this._seen.add(it.file);
      if (it.file === this.cur?.file) return null;
      let url = await mediaUrl(it.file, this.host.hass);
      let ok = !!url && await loads(url);
      // (batch 50, R-130) a kept address that will not load (Home Assistant signed it before a restart) is forgotten and asked for once more
      if (!ok && url) { forgetMedia(it.file); url = await mediaUrl(it.file, this.host.hass); ok = !!url && await loads(url); }
      if (!ok) continue;
      return { url, file: it.file };
    }
    return null;
  }

  /**
   * The screen's brightness, when the family has named an entity for it. While the hub is in use it follows the sun and the room
   * (brightTarget), creeping there a few points a minute so nobody sees it move; the artwork is a share of that, and night is the
   * lowest. Going to the artwork, to night or back to the hub is done at once. Does nothing at all when the entity is not there
   * (the kiosk PC that provides it may not be installed yet).
   */
  backlight(state: 'hub' | 'art' | 'night', t = Date.now()): void {
    const a = this.a, id = a.backlight, h = this.host.hass, st = id ? h?.states[id] : undefined;
    if (!id || !h || !st || st.state === 'unavailable') { if (!id) { this._level = -1; this._hub = -1; this._state = ''; } return; }
    const sun = Number(h.states['sun.sun']?.attributes.elevation), room = a.backlight_room ? Number(h.states[a.backlight_room]?.state) : NaN;
    const want = a.backlight_auto === false ? Math.max(1, Math.min(100, a.backlight_max ?? 100)) : brightTarget({ elevation: h.states['sun.sun'] ? sun : undefined, lux: Number.isFinite(room) ? room : undefined, floor: a.backlight_min, ceiling: a.backlight_max });
    // the light outside and in the room changes slowly: follow it slowly. The first reading is taken as it is.
    if (this._hub < 0) { this._hub = want; this._hubAt = t; }
    else if (want !== this._hub && t - this._hubAt >= BRIGHT_EVERY_MS) { this._hub += Math.max(-BRIGHT_STEP, Math.min(BRIGHT_STEP, want - this._hub)); this._hubAt = t; }
    const art = Math.round((this._hub * Math.max(1, Math.min(100, a.backlight_art ?? ART_DEFAULTS.dimArt))) / 100), night = Math.min(art, Math.max(1, Math.min(100, a.backlight_night ?? ART_DEFAULTS.dimNight)));
    const pct = Math.max(1, Math.min(100, state === 'hub' ? this._hub : state === 'art' ? art : night));
    if (pct === this._level && state === this._state) return;
    this._state = state;
    if (pct === this._level) return;
    this._level = pct;
    const dom = id.split('.')[0];
    try {
      if (dom === 'light') void Promise.resolve(h.callService('light', 'turn_on', { brightness_pct: pct }, { entity_id: id })).catch(() => {});
      else if (dom === 'number' || dom === 'input_number') { const lo = Number(st.attributes.min ?? 0), hi = Number(st.attributes.max ?? 100); void Promise.resolve(h.callService(dom, 'set_value', { value: Math.round(lo + ((hi - lo) * pct) / 100) }, { entity_id: id })).catch(() => {}); }
    } catch { /* never let the backlight stop the panel */ }
  }
  dispose(): void { this._cam?.stop(); this._cam = null; }
}

export interface ArtView {
  now: Date; hm: string; ampm: string; date: string;
  /** the look's own clock drawing, if it has one */
  art: unknown;
  lines: string[]; night: boolean; closing: boolean; calm: boolean;
  look: string; theme: string; tod: string;
  /** 'full' (the default): the picture fills the screen and the time sits over it; 'mat': the picture whole on a mat */
  frame?: 'full' | 'mat';
  onWake: (e: Event) => void;
}
/** The artwork, its clock and a line or two of news. Drawn by the card, inside its frame, so every look can dress it. */
export const artView = (m: ArtMode, v: ArtView): TemplateResult => {
  const [fx, fy] = drift(v.now), at = `left:${(fx * 100).toFixed(2)}%;top:${(fy * 100).toFixed(2)}%;transform:translate(${(-fx * 100).toFixed(2)}%, ${(-fy * 100).toFixed(2)}%)`;
  // a picture is still: it arrives by a slow cross-fade over the one before, and never zooms or pans
  const pic = (s: Shown, out: boolean): TemplateResult => html`<img class="aimg" alt="" draggable="false" ?data-out=${out} src=${s.url}>`;
  const pics = m.cur;
  // With pictures the screen is a framed picture, not a television (the owner, 14 Nov: "like a Samsung Frame: dulled down to read as art"):
  // the picture whole, at its own 3:2, in a mat; matte and muted under a faint paper grain; the time a small caption on the mat with one line under it.
  // The caption moves a few pixels over the quarter hour, so no pixel shows the same thing all day.
  // (28 Nov, the owner, on the Planar) by default the picture fills the screen, a 16:9 picture with the time and the next thing over it, legible on a soft shade.
  // The painter's pictures are 3:2: filling 16:9 cuts about an eighth, mostly from the bottom, where nobody's head is (object-position 50% 30%).
  // An upright screen keeps the mat: a group picture cut to portrait loses the people at its sides.
  const full = v.frame !== 'mat' && getShape() !== 'phone' && getShape() !== 'tall';
  if (pics && full) return html`<div class="artm" role="button" tabindex="0" aria-label="Screensaver. Touch to use the panel" ?data-night=${v.night} ?data-closing=${v.closing} data-full
      @pointerdown=${v.onWake} @keydown=${v.onWake}>
    ${m.prev ? keyed(m.prev.n, pic(m.prev, true)) : nothing}${keyed(m.cur!.n, pic(m.cur!, false))}
    <span class="ashade" aria-hidden="true"></span>
    <div class="acap afull" style="transform:translateX(${((fx - 0.5) * 24).toFixed(1)}px)">
      <span class="aline1"><span class="atime"><span class="display big">${v.hm}</span><span class="aampm">${v.ampm}</span></span></span>
      <span class="adate">${v.date}</span>
      ${v.lines.slice(0, 2).map((l) => html`<span class="ainfo" ?data-wrap=${/^(🎅|🎉|🎆)/u.test(l)}>${l}</span>`)}</div>
  </div>`;
  if (pics) return html`<div class="artm" role="button" tabindex="0" aria-label="Screensaver. Touch to use the panel" ?data-night=${v.night} ?data-closing=${v.closing} data-mat
      @pointerdown=${v.onWake} @keydown=${v.onWake}>
    <div class="amatcol">
      <div class="aframe">${m.prev ? keyed(m.prev.n, pic(m.prev, true)) : nothing}${keyed(m.cur!.n, pic(m.cur!, false))}</div>
      <div class="acap" style="transform:translateX(${((fx - 0.5) * 16).toFixed(1)}px)">
        <span class="aline1"><span class="atime"><span class="display big">${v.hm}</span><span class="aampm">${v.ampm}</span></span><span class="adate">${v.date}</span></span>
        ${v.lines.slice(0, 1).map((l) => html`<span class="ainfo">${l}</span>`)}</div>
    </div>
    <span class="agrain" aria-hidden="true"></span>
    <span class="amould" aria-hidden="true"></span>
  </div>`;
  return html`<div class="artm" role="button" tabindex="0" aria-label="Screensaver. Touch to use the panel" ?data-night=${v.night} ?data-closing=${v.closing} data-bare
      @pointerdown=${v.onWake} @keydown=${v.onWake}>
    ${v.night ? nothing : html`<fh-ambient .look=${v.look} .theme=${v.theme} .tod=${v.tod} .calm=${v.calm}></fh-ambient>`}
    <div class="adrift"><div class="aplate" style=${at}>
      ${v.art && v.art !== nothing ? html`<span class="nart">${v.art}</span>` : nothing}
      <div class="awords"><span class="atime"><span class="display big">${v.hm}</span><span class="aampm">${v.ampm}</span></span>
        <span class="adate">${v.date}</span>
        ${v.lines.map((l) => html`<span class="ainfo">${l}</span>`)}</div>
    </div></div>
  </div>`;
};

export const artCss = `
  .artm { position: absolute; inset: 0; z-index: 38; overflow: hidden; isolation: isolate; background: #0b0d12; color: #fff; cursor: pointer; animation: afade 2.5s linear backwards; touch-action: none;
    --ink: #fff; --ink2: rgba(255,255,255,.82); --ink3: rgba(255,255,255,.6); --paper: transparent; --track: rgba(255,255,255,.26); --accent: #fff; --danger: #fff; --ground: transparent; }
  .artm:focus-visible { outline: none; }
  /* back to the hub: fast, and the layer keeps taking the touch until it has gone, so the touch that wakes the panel never reaches what is under it */
  .artm[data-closing] { animation: fhout var(--m-3, 240ms) var(--e-in, ease-in) forwards; }
  @keyframes afade { from { opacity: 0; } }
  /* the hub pauses its own movement once nobody has touched it for a minute (.fh.idle); the artwork comes up after that, and is the one thing meant to move then:
     without this its fade-in stayed on its first frame, so the layer was there (and took the first touch) but could not be seen */
  .fh.idle .artm, .fh.idle .artm *, .fh.idle .artm::after { animation-play-state: running !important; }
  /* no artwork yet (or none that can be fetched): the look's own wallpaper and the life behind the page, with the clock */
  .artm[data-bare]:not([data-night]) { background: inherit; }
  .artm[data-bare]:not([data-night])::after { content: ''; position: absolute; inset: 0; z-index: 0; background: rgba(8,10,16,.18); pointer-events: none; }
  .adrift { z-index: 1; }
  .artm fh-ambient { z-index: 0; }
  /* the painter's pictures are 3:2 and the screen is 16:9: what is cut comes mostly from the bottom, because heads are near the top */
  .aimg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 30%; animation: afade 2.5s linear backwards; will-change: opacity; }
  .ashade { position: absolute; inset: 0; background: radial-gradient(120% 90% at 50% 40%, transparent 55%, rgba(0,0,0,.34)); pointer-events: none; }
  .adrift { position: absolute; inset: 44px 52px; pointer-events: none; }
  .aplate { position: absolute; display: flex; align-items: center; gap: 28px; padding: 24px 34px 26px; border-radius: 40px; max-width: 100%;
    background: rgba(12,14,20,.42); -webkit-backdrop-filter: blur(22px) saturate(1.2); backdrop-filter: blur(22px) saturate(1.2); border: 1px solid rgba(255,255,255,.16); box-shadow: 0 18px 50px rgba(0,0,0,.28);
    transition: left calc(15s * var(--m-d, 1)) linear, top calc(15s * var(--m-d, 1)) linear, transform calc(15s * var(--m-d, 1)) linear; }
  .aplate .nart { line-height: 0; flex-shrink: 0; }
  .awords { display: flex; flex-direction: column; min-width: 0; }
  .atime { display: flex; align-items: baseline; gap: 12px; white-space: nowrap; }
  .atime .big { font-size: 148px; font-weight: 500; line-height: .92; font-variant-numeric: tabular-nums; letter-spacing: -.03em; }
  .aampm { font-size: var(--fs-d1); font-weight: 600; opacity: .85; }
  .adate { font-size: var(--fs-6); font-weight: 600; margin-top: 8px; opacity: .92; }
  .ainfo { font-size: var(--fs-5); font-weight: 600; margin-top: 10px; opacity: .95; max-width: 20em; text-wrap: balance; }
  .ainfo + .ainfo { margin-top: 4px; opacity: .8; }
  /* night: the same pictures, dimmer and warmer, never a black screen; the clock and its lines in dim amber */
  .artm[data-night] { background: #000; --ink: #ffb26b; --ink2: rgba(255,178,107,.75); --ink3: rgba(255,178,107,.5); --track: rgba(255,178,107,.2); --accent: #ffb26b; --danger: #ffb26b; --ground: #000; color: #ffb26b; }
  .artm[data-night] .aimg { filter: brightness(.5) sepia(.45) saturate(.75); }
  .artm[data-night] .aplate { background: rgba(0,0,0,.5); -webkit-backdrop-filter: none; backdrop-filter: none; border-color: transparent; box-shadow: none; opacity: .8; }
  /* with no picture to show at night there is only the clock, on black */
  .artm[data-night][data-bare] .aplate { background: none; opacity: .72; }
  .artm[data-night] .atime .big { font-weight: 300; }
  /* ---- the picture as art: a mat, a matte picture, a caption (the polish block, batch 1) ---- */
  /* (29 Nov, the owner: "a black/dark matte, to seamlessly blend into the Planar's bezel ... a smart, elegant, modern frame")
     a deep charcoal mat in every look, falling to the bezel's black at the screen's edges, lit faintly from above as a gallery wall is */
  .artm[data-mat] { background: radial-gradient(90% 85% at 50% 38%, #1a1a1d 0%, #111113 50%, #070708 82%, #020203 100%); color: #d8d2c6; --ink: #d8d2c6; --fw: clamp(16px, 2.7vh, 34px); }
  :host([data-phone]) .artm[data-mat] { --fw: 12px; }
  /* (the looks' old --mat and --mat-lip are no longer read: one frame in every look) */
  .amatcol { position: absolute; top: 6.5%; bottom: 0; left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; pointer-events: none; }
  /* the window: the picture's own shape, so nothing of it is cut; a pale lip where the mat is cut, and the shadow the mat throws on the picture */
  .aframe { position: relative; flex: none; height: 83%; aspect-ratio: 3 / 2; overflow: hidden; background: #0b0b0c;
    /* outward: a hairline where the mat is cut, a bevelled lip that catches the light at its top and left and falls away at its bottom and
       right, a fine champagne fillet, and the soft shadow of a picture that stands a little proud of the mat */
    box-shadow: 0 0 0 1px rgba(0,0,0,.7), 0 0 0 7px #222226, -1px -1px 0 7px rgba(255,255,255,.1), 1px 1px 0 7px rgba(0,0,0,.55),
      0 0 0 8px rgba(201,178,130,.3), 0 18px 46px 10px rgba(0,0,0,.55); }
  .aframe::after { content: ''; position: absolute; inset: 0; box-shadow: inset 0 2px 8px rgba(0,0,0,.42), inset 0 0 1px rgba(0,0,0,.6); pointer-events: none; }
  /* (24 Dec, the owner: "The artwork is really dim in the daytime - make it much brighter during the day, and only dim it at night time") by day
     the picture is as it was painted, a touch under full; the matte print (14 Nov) is for the night alone, further down */
  .artm[data-mat] .aimg { filter: brightness(.96) saturate(1.02); }
  /* (4e, backlog 114) the dark mat is cut with a bevel, as a real one is: the lip catches the light along its top and left and falls into shade along its bottom and right */
  /* the caption is a gallery label: the time light and quiet, the date in small spaced capitals, warm grey on the charcoal */
  .artm[data-mat] .acap .atime .big { font-weight: 300; letter-spacing: .01em; }
  .artm[data-mat] .acap .aampm { font-weight: 400; opacity: .6; }
  .artm[data-mat] .acap .adate { text-transform: uppercase; letter-spacing: .13em; font-weight: 500; opacity: .62; }
  .artm[data-mat] .acap .ainfo { opacity: .58; font-weight: 400; }
  .artm[data-mat] .agrain { opacity: .05; mix-blend-mode: screen; }
  /* (29 Nov, the owner: "look like an actual picture frame ... subtle but realistic") a slim black moulding at the screen's edges, its four
     sides catching the light from above differently and meeting in mitres; a fine bead along its face, a rebate lip where it holds the
     mat, the shadow it throws onto the mat (deepest along the top), and the faintest reflection on the glass across the whole */
  .amould { position: absolute; inset: 0; pointer-events: none; z-index: 2; box-sizing: border-box;
    border: var(--fw) solid; border-color: #141416 #0f0f11 #08080a #0c0c0e;
    outline: 1px solid rgba(255,255,255,.045); outline-offset: calc(var(--fw) * -.42); }
  .amould::before { content: ''; position: absolute; inset: 0;
    box-shadow: 0 0 0 1px rgba(255,255,255,.07), 0 0 0 2px #050506, inset 0 14px 22px -8px rgba(0,0,0,.75), inset 10px 0 18px -10px rgba(0,0,0,.55),
      inset -6px 0 14px -10px rgba(0,0,0,.45), inset 0 -4px 10px -6px rgba(0,0,0,.4); }
  .amould::after { content: ''; position: absolute; inset: 0;
    background: linear-gradient(118deg, rgba(255,255,255,.028) 0%, rgba(255,255,255,0) 34%, rgba(255,255,255,0) 58%, rgba(255,255,255,.016) 66%, rgba(255,255,255,0) 74%); }
  :host(:not([data-phone]):not([data-shape='tall'])) .artm[data-mat] .amatcol { top: calc(7.5% + 6px); bottom: var(--fw); }
  .artm[data-mat][data-night] .amould { border-color: #070707 #060606 #040404 #050505; outline-color: rgba(255,178,107,.025); }
  .artm[data-mat][data-night] .amould::after { display: none; }
  /* paper: one fine grain over mat and picture alike */
  .agrain { position: absolute; inset: 0; pointer-events: none; opacity: .16; mix-blend-mode: multiply; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' seed='7'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)'/%3E%3C/svg%3E"); }
  .acap { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 2px; padding: 0 2px; transition: transform calc(15s * var(--m-d, 1)) linear; }
  .acap .aline1 { display: flex; align-items: baseline; gap: 14px; white-space: nowrap; }
  .acap .atime { gap: 6px; }
  .acap .atime .big { font-size: var(--fs-d1); font-weight: 500; line-height: 1; letter-spacing: -.01em; }
  .acap .aampm { font-size: var(--fs-4); font-weight: 600; opacity: .8; }
  .acap .adate { font-size: var(--fs-4); font-weight: 500; margin-top: 0; opacity: .8; }
  .acap .ainfo { font-size: var(--fs-3); font-weight: 500; margin-top: 0; opacity: .72; max-width: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  /* (backlog 147, seen on the Planar 28 Nov) on a landscape wall screen the mat's caption is read from across the kitchen: a step or two larger.
     The mat leaves about 170 px under the window at 1080, and this needs about 100 */
  @media (min-height: 900px) and (min-width: 1500px) {
    :host(:not([data-phone]):not([data-shape='tall'])) .artm[data-mat] .acap .atime .big { font-size: var(--fs-d3); }
    :host(:not([data-phone]):not([data-shape='tall'])) .artm[data-mat] .acap .aampm, :host(:not([data-phone]):not([data-shape='tall'])) .artm[data-mat] .acap .adate { font-size: var(--fs-5); }
    :host(:not([data-phone]):not([data-shape='tall'])) .artm[data-mat] .acap .ainfo { font-size: var(--fs-5); opacity: .8; }
  }
  /* ---- the picture filling the screen (28 Nov, the default): the time and what is next over a soft shade at the foot, legible from across the kitchen ---- */
  /* (29 Nov, the owner: "very bright on the Planar") by day the picture is a matte print, as the mat's was (14 Nov: "like a Samsung Frame: dulled down to
     read as art"): about a fifth darker, less saturated, softer, with the corners falling away, so a white sky does not glare across a sunny kitchen.
     The screen's own brightness (art.backlight, hardware week) is the stronger lever once it is set.
     (24 Dec, the owner: "The artwork is really dim in the daytime - make it much brighter during the day, and only dim it at night time") That
     ruling is replaced for the day: the picture is shown as it was painted, with no darkened corners or side, and only the
     shade the words need at the foot. The low, warm print is for the night alone (from the earliest bedtime: artNight) */
  /* (the same day, 3:55 pm: "the bright daylight mode is slightly too bright and the night mode is slightly too dim": a touch under full by day, and the night's print lifted from .36 to .46) */
  .artm[data-full] .aimg { filter: brightness(.96) saturate(1.03); }
  .artm[data-full] .ashade { background: linear-gradient(to top, rgba(4,6,10,.64) 0%, rgba(4,6,10,.4) 13%, rgba(4,6,10,.12) 26%, transparent 36%); }
  .acap.afull { position: absolute; left: 64px; bottom: 52px; right: 64px; z-index: 2; display: flex; flex-direction: column; gap: 4px; color: #fff; text-shadow: 0 2px 18px rgba(0,0,0,.6), 0 1px 3px rgba(0,0,0,.55); pointer-events: none; transition: transform calc(15s * var(--m-d, 1)) linear; }
  .acap.afull .atime { gap: 10px; }
  .acap.afull .atime .big { font-size: var(--fs-d5); font-weight: 500; line-height: .95; letter-spacing: -.02em; }
  .acap.afull .aampm { font-size: var(--fs-6); font-weight: 600; opacity: .9; }
  .acap.afull .adate { font-size: var(--fs-6); font-weight: 600; margin-top: 2px; opacity: .95; }
  .acap.afull .ainfo { font-size: var(--fs-5); font-weight: 600; margin-top: 6px; opacity: .95; max-width: 32em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .acap.afull .ainfo + .ainfo { margin-top: 0; opacity: .8; }
  /* (0.39.4) where Santa is, on Christmas Eve: a long line that may run to two, clear of the little globe on the right */
  .acap.afull .ainfo[data-wrap] { white-space: normal; max-width: min(40em, 74%); text-wrap: balance; }
  /* at night the picture is a low, warm print and the words dim amber, the shade deeper */
  .artm[data-full][data-night] .aimg { filter: brightness(.46) sepia(.42) saturate(.72) contrast(.92); }
  .artm[data-full][data-night] .ashade { background: linear-gradient(to top, rgba(0,0,0,.8), rgba(0,0,0,.4) 30%, transparent 52%); }
  .artm[data-full][data-night] .acap.afull { color: rgba(255,178,107,.82); text-shadow: none; }
  /* night: the room is dark, so the mat is too; the picture is a low, warm print and the caption dim amber */
  .artm[data-mat][data-night] { background: var(--mat-night, #050505); color: rgba(255,178,107,.6); --mat-lip: #0d0c0b; }
  .artm[data-mat][data-night] .aimg { filter: brightness(.46) sepia(.42) saturate(.72) contrast(.92); }
  .artm[data-mat][data-night] .agrain { opacity: .08; mix-blend-mode: screen; }
  .artm[data-mat][data-night] .aframe { box-shadow: 0 0 0 1px rgba(0,0,0,.8), 0 0 0 7px #0d0c0b, 0 0 0 8px rgba(255,178,107,.07); }
  .artm[data-mat][data-night] .acap .adate, .artm[data-mat][data-night] .acap .ainfo { opacity: .8; }
  /* upright screens: the window is as wide as the mat allows, and the caption sits under it */
  :host([data-shape='tall']) .amatcol, :host([data-phone]) .amatcol { left: calc(var(--fw, 0px) + 4%); right: calc(var(--fw, 0px) + 4%); transform: none; top: calc(var(--fw, 0px) + 6%); bottom: auto; }
  :host([data-shape='tall']) .aframe, :host([data-phone]) .aframe { height: auto; width: 100%; }
  :host([data-shape='tall']) .acap, :host([data-phone]) .acap { flex: none; padding-top: 22px; }
  :host([data-phone]) .acap .aline1 { flex-wrap: wrap; gap: 4px 10px; } :host([data-phone]) .acap .atime .big { font-size: var(--fs-6); } :host([data-phone]) .acap .ainfo { white-space: normal; }
  :host([data-phone]) .artm { position: fixed; }
  :host([data-phone]) .adrift { inset: 24px 18px; }
  :host([data-phone]) .aplate { flex-direction: column; align-items: flex-start; gap: 12px; padding: 18px 20px; border-radius: 28px; }
  :host([data-phone]) .aplate .nart { display: none; }
  :host([data-phone]) .atime .big { font-size: var(--fs-d5); } :host([data-phone]) .aampm { font-size: var(--fs-5); }
  :host([data-phone]) .adate { font-size: var(--fs-4); } :host([data-phone]) .ainfo { font-size: var(--fs-3); }
`;
