import { LitElement, html, css } from 'lit';
import { styles } from './styles';
import { LookController } from './looks';
import { icon } from './icons';
import { sfx } from './sound';
import { say, houseDay } from './util';
import { fmtTime } from './dates';

/** Parent PIN pad. Fires `ok` when the right PIN is entered, `cancel` when dismissed. */
/** (batch 53, R-022) Wrong tries are counted across every pad on the panel, and kept in this browser's storage so that a reload clears
 *  nothing. Three wrong PINs rest the pad, each rest longer than the last: 1 minute, then 2, then 5 at most (`REST_LADDER`). A right PIN,
 *  and the house day's turn at 3 am, clear the count and the ladder. (batch 15, R-050) a pad opened for a picture-mode child (his Undo
 *  arrow's hold, a big reward, his cog, Ask's "For parents" pill) keeps its wrong PINs out of the shared rest, so his play never locks a
 *  parent out, and counts them on their own in the same entry, on the same ladder: after three, the openers on his page open no pad. */
export const REST_KEY = 'fh-pin-rest';
export const REST_LADDER = [60_000, 120_000, 300_000];
const REST_MAX = REST_LADDER[REST_LADDER.length - 1];
type Count = { misses: number; until: number; step: number };
type Rests = { day: string; shared: Count; kid: Count };
const zero = (): Count => ({ misses: 0, until: 0, step: 0 });
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const countOf = (c: unknown): Count => { const o = (c ?? {}) as Partial<Count>; return { misses: Math.floor(num(o.misses)), until: num(o.until), step: Math.floor(num(o.step)) }; };
/** where the count lives when this browser's storage cannot be used (it throws, or it is full and the last write failed: the panel's Doodle
 *  keeps unsent drawings there): memory, as before batch 53, so a full storage never stops the count */
let MEM: Rests = { day: '', shared: zero(), kid: zero() };
let MEM_ONLY = false;
const readRests = (): Rests => {
  const day = houseDay();
  let r: Partial<Rests> | null = MEM;
  if (!MEM_ONLY) try { const raw = localStorage.getItem(REST_KEY); r = raw ? JSON.parse(raw) as Partial<Rests> : null; } catch { r = MEM; }
  // the nightly fresh start: a count from an earlier house day is gone (a tablet whose date is moved loses its count too: accepted)
  if (!r || r.day !== day) return { day, shared: zero(), kid: zero() };
  const out = { day, shared: countOf(r.shared), kid: countOf(r.kid) }, cap = Date.now() + REST_MAX;
  // a rest never ends more than five minutes from now, even after the clock steps back: the end is brought in and kept there
  if (out.shared.until > cap || out.kid.until > cap) { out.shared.until = Math.min(out.shared.until, cap); out.kid.until = Math.min(out.kid.until, cap); keepRests(out); }
  return out;
};
const keepRests = (r: Rests): void => {
  MEM = r;
  const none = (c: Count): boolean => !c.misses && !c.until && !c.step;
  try { if (none(r.shared) && none(r.kid)) localStorage.removeItem(REST_KEY); else localStorage.setItem(REST_KEY, JSON.stringify(r)); MEM_ONLY = false; } catch { MEM_ONLY = true; /* full or unavailable: memory keeps it */ }
};
/** One wrong PIN on a shared pad or on his: the end of the rest it starts, or 0 when it starts none. */
const miss = (who: 'shared' | 'kid'): number => {
  const r = readRests(), c = r[who]; c.misses += 1; let until = 0;
  if (c.misses >= 3) { until = Date.now() + REST_LADDER[Math.min(c.step, REST_LADDER.length - 1)]; c.misses = 0; c.until = until; c.step += 1; }
  keepRests(r); return until;
};
/** A right PIN on any pad: both counts and the ladder start again. */
const allClear = (): void => keepRests({ day: houseDay(), shared: zero(), kid: zero() });
/** When a rest ends (0: not resting). Never more than five minutes from now, whatever is stored (readRests brings a later end in). */
export const restEnds = (who: 'shared' | 'kid' = 'shared'): number => { const u = readRests()[who].until; return u > Date.now() ? u : 0; };
/** What a pad opened for a picture-mode child says (once, when the tap that opened it said nothing), and what an opener says while resting. */
export const KID_SAY = 'This one is for a parent.';
/** A pad opened for a picture-mode child closes this long after it opens, unless the PIN is right, whatever keys are pressed meanwhile. */
export const KID_PAD_MS = 10_000;
/** The openers on a picture-mode child's page are resting: three wrong PINs were typed on his pads, and his rest has not ended. */
export const kidRest = (): boolean => restEnds('kid') > 0;
/** A PIN typed somewhere other than a pad (Settings' "Current PIN", batch 53): counted as a pad's would be. A wrong one returns the end of
 *  the rest it starts (0 when it starts none); a right one clears the count. */
export const pinTyped = (right: boolean): number => { if (right) { allClear(); return 0; } return miss('shared'); };
/** What a resting pad says: when it opens again, as a clock time and as the minutes and seconds left (batch 53). */
export const restLine = (until: number, now = Date.now(), help = true): string => {
  const s = Math.max(0, Math.ceil((until - now) / 1000));
  return `Too many tries.${help ? ' Ask a parent to help.' : ''} It opens again in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}, at ${fmtTime(new Date(until))}.`;
};
/** A press outside a pad is not heard by whatever it landed on: the click that follows it is swallowed here (one listener, set once). */
let SWALLOW = false;
if (typeof window !== 'undefined' && !(window as unknown as { __fhPadSwallow?: boolean }).__fhPadSwallow) {
  (window as unknown as { __fhPadSwallow?: boolean }).__fhPadSwallow = true;
  window.addEventListener('pointerdown', () => { SWALLOW = false; }, true);
  window.addEventListener('pointercancel', () => { SWALLOW = false; }, true); // a press that became a scroll has no click to swallow
  window.addEventListener('click', (e) => { if (SWALLOW) { SWALLOW = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
}
/** A press outside the pad in its first moments (the second tap of a double tap) is swallowed, not taken as a cancel. */
const OUTSIDE_QUIET_MS = 400;
/** Whether the digits take a new order each time a pad opens (the card sets this from `pin_shuffle`; on unless that is false). */
let SHUFFLE = true;
export const setPinShuffle = (on: boolean): void => { SHUFFLE = on; };

/* ---------- a parent stays unlocked for a few minutes (0.38.32, asked for on 25 Nov: the parents enter the PIN a lot) ----------
 * One right PIN on any pad unlocks every parent control on this screen for `pin_minutes` (default 5; 0 asks every time): a pad
 * opened meanwhile passes at once, unseen. The card shows an open padlock with the minutes left in the header (a tap locks again)
 * and locks when the screensaver comes up or the panel goes home by itself (W1). A pad on a child's page opens no window (`once`, W1). "A parent's own device" (Settings, This screen; kept in this browser, never on the wall
 * panel) is unlocked for good: a parent's phone has its own lock. Wrong tries still count and rest the pad as before. */
const UNLOCK = { until: 0, minutes: 5 };
const OWN_KEY = 'fh-parent-device';
const unlockSubs = new Set<() => void>();
const told = (): void => unlockSubs.forEach((f) => f());
/** Minutes a right PIN keeps this screen unlocked (the card sets it from `pin_minutes`). */
export const setUnlockMinutes = (n: number): void => { UNLOCK.minutes = Math.max(0, Math.min(60, Math.round(n))); if (!UNLOCK.minutes && UNLOCK.until) { UNLOCK.until = 0; told(); } };
const wallHere = (): boolean => { try { return JSON.parse(localStorage.getItem('fh-wall') || 'false') === true; } catch { return false; } };
/** This screen is a parent's own phone or tablet (never the wall panel, whatever is stored). */
export const ownDevice = (): boolean => { try { return localStorage.getItem(OWN_KEY) === '1' && !wallHere(); } catch { return false; } };
export const setOwnDevice = (on: boolean): void => { try { if (on) localStorage.setItem(OWN_KEY, '1'); else localStorage.removeItem(OWN_KEY); } catch { /* storage unavailable */ } told(); };
/** Whether a pad would pass at once on this screen now. */
export const parentUnlocked = (): boolean => ownDevice() || Date.now() < UNLOCK.until;
/** Milliseconds left in the window (0 when locked; a parent's own device has no window: 0). */
export const unlockLeft = (): number => Math.max(0, UNLOCK.until - Date.now());
/** Starts (or restarts) the window, as a right PIN does. */
export const unlockNow = (): void => { if (UNLOCK.minutes > 0) { UNLOCK.until = Date.now() + UNLOCK.minutes * 60_000; told(); } };
/** Ends the window at once (the header's padlock, the screensaver). */
export const lockNow = (): void => { if (UNLOCK.until) { UNLOCK.until = 0; told(); } };
export const onUnlock = (f: () => void): (() => void) => { unlockSubs.add(f); return () => unlockSubs.delete(f); };
/** (batch 53, R-022) the row of dots shows only the digits typed so far: never the PIN's length before a digit is typed */
const typedSay = (n: number): string => (n ? `${n} digit${n === 1 ? '' : 's'} entered` : 'No digits entered');
const ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
/** The ten digits for one opening of the pad: shuffled, and never left in the usual order. */
const deal = (): string[] => {
  if (!SHUFFLE) return ORDER;
  for (;;) { const d = [...ORDER]; for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } if (d.some((x, i) => x !== ORDER[i])) return d; }
};

export class FhPin extends LitElement {
  readonly lookCtl = new LookController(this);
  static styles = [styles, css`
    :host([data-phone]) { position: fixed !important; padding-top: calc(12px + var(--sat, 0px)); padding-bottom: calc(12px + var(--sab, 0px)); }
    /* unlocked: the pad passes at once and is never seen (0.38.32) */
    :host([data-pass]) { display: none !important; }
    :host { position: absolute; inset: 0; z-index: 35; display: flex; align-items: center; justify-content: center; padding: 12px; background: var(--scrim, rgba(6,16,28,.52)); }
    .pad { border-radius: 32px; padding: 20px 28px 24px; display: flex; flex-direction: column; align-items: center; gap: 14px; width: 340px; max-width: 100%; max-height: 100%; overflow: visible; animation: sheet var(--m-3, 240ms) var(--e-spring, ease) backwards; }
    :host { animation: scrimin var(--m-2, 160ms) var(--e-out, ease) backwards; }
    :host([data-closing]) { animation: fhout var(--m-2, 160ms) var(--e-in, ease-in) forwards; pointer-events: none; }
    .dots { display: flex; gap: 14px; height: 20px; min-width: 16px; }
    /* (batch 53, R-022) a dot is drawn at the frame after its key, with no fade */
    .dots span { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--ink2); }
    .dots span.on { background: var(--ink); border-color: var(--ink); }
    .grid { display: grid; grid-template-columns: repeat(3, 76px); gap: 12px; }
    .grid button { height: 76px; border-radius: 50%; background: var(--chip-strong); font-size: var(--fs-5); font-weight: var(--w-semi, 600); display: flex; align-items: center; justify-content: center; }
    .what { font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); align-self: flex-start; margin-top: -8px; }
    @media (max-height: 640px) { .grid { grid-template-columns: repeat(3, 64px); gap: 8px; } .grid button { height: 64px; } .pad { gap: 10px; } }
    /* the pad fits the space it is given (a page's own pad has only that page's height, and the line that says why can run to four lines): smaller keys first, then the words beside the keys */
    :host { container-type: size; }
    @container (max-height: 700px) { .grid { grid-template-columns: repeat(3, 64px); gap: 8px; } .grid button { height: 64px; } .pad { gap: 10px; padding: 16px 28px 18px; } }
    @container (max-height: 540px) and (min-width: 700px) {
      .pad { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto auto auto 1fr; column-gap: 28px; align-items: start; justify-items: start; width: 640px; }
      .grid { grid-column: 2; grid-row: 1 / 5; } .note { text-align: left; }
    }
    @container (max-height: 400px) { .grid { grid-template-columns: repeat(3, 56px); gap: 6px; } .grid button { height: 56px; font-size: var(--fs-5); } }
    /* (batch 15) every pad leaves by a back arrow at its foot, 72 px: below the reach line on the wall, and within a small child's reach */
    .back { width: 72px; height: 72px; flex-shrink: 0; border-radius: 50%; background: var(--chip-strong); color: var(--ink); display: flex; align-items: center; justify-content: center; }
    @container (max-height: 540px) and (min-width: 700px) { .pad { grid-template-rows: auto auto auto 1fr auto; } .grid { grid-row: 1 / 6; } .note { grid-row: 4; } .back { grid-column: 1; grid-row: 5; align-self: end; } }
    .bad { animation: shake var(--m-4, 400ms); }
    .note { min-height: 20px; font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--danger, #c62a22); text-align: center; }
    .grid button[disabled] { opacity: .4; }
    /* (batch 53, R-022) a pressed key shows nothing: no dimming, no shift, no glow and no bloom (the card draws none inside .pad[data-nofx]),
       so whoever watches cannot learn the PIN from which key moved. Each look's own press rules are answered here */
    .grid button, .back { transition: none !important; }
    .grid button:active, .back:active { opacity: 1 !important; transform: none !important; }
    :host(:not([data-look="sports"])) .grid button:active, :host(:not([data-look="sports"])) .back:active { box-shadow: none !important; }
    :host([data-look="sports"]) .grid button:active { background: var(--panel2) !important; box-shadow: inset 0 0 0 1.5px var(--line), inset 0 -3.5px 0 var(--ink3) !important; }
    @keyframes shake { 20%, 60% { transform: translateX(calc(-10px * var(--m-d, 1))); } 40%, 80% { transform: translateX(calc(10px * var(--m-d, 1))); } }
  `];
  static properties = { pin: {}, reason: {}, strict: { type: Boolean }, once: { type: Boolean }, kid: { type: Boolean }, quiet: { type: Boolean }, _typed: { state: true }, _bad: { state: true }, _note: { state: true }, _wait: { state: true } };
  pin = '';
  reason = 'Parents only';
  /** A strict pad (batch 1 of the full review): it always shows, even inside the unlock window, and a right PIN opens no window
   *  (one already open is left as it is). It still passes on a parent's own phone or tablet, which has its own lock. For medicine,
   *  the PIN's own settings and the "This screen only" switches, so none of them is ever a tap away for whoever holds the open window. */
  strict = false;
  /** (W1, R-015) a pad on a child's page answers its one question: inside a parent's open window it passes unseen as any pad does, but a
   *  right PIN typed here opens no window, so a PIN given for one reward does not leave five minutes of a parent's controls on his page */
  once = false;
  /** (batch 15) opened for a picture-mode child: closes at KID_PAD_MS and at the first wrong PIN; its wrong PINs are counted on their own */
  kid = false;
  /** (batch 15) opened by a hold (his Undo arrow): the pad says nothing as it opens */
  quiet = false;
  private _opened = 0;
  /** the card this pad belongs to: presses elsewhere on the page (Home Assistant's own sidebar, another card) are none of its business */
  private _card: Element | null = null;
  private _kidT = 0;
  private _typed = '';
  private _bad = false;
  private _note = '';
  private _wait = 0;
  /** when the shared rest ends (0: not resting) */
  private _restTo = 0;
  private _from: HTMLElement | null = null;
  private _tick = 0;
  private _digits: string[] = ORDER;

  private _pass = false;
  connectedCallback(): void {
    super.connectedCallback();
    if (this.strict ? ownDevice() : parentUnlocked()) { this._pass = true; this.setAttribute('data-pass', ''); window.setTimeout(() => { if (this.isConnected) this.dispatchEvent(new CustomEvent('ok')); }, 0); return; }
    // remember what had focus, so it can go back there when the pad closes
    let a: Element | null = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
    this._from = a as HTMLElement | null;
    this._digits = deal();
    this._restTo = restEnds(); this._wait = this._restTo ? Math.ceil((this._restTo - Date.now()) / 1000) : 0;
    this._opened = Date.now();
    { let n: Node | null = this; while (n && (n as Element).localName !== 'family-hub-card') n = (n.getRootNode() as ShadowRoot).host ?? null; this._card = (n as Element | null) ?? null; }
    window.addEventListener('pointerdown', this._outside, true);
    if (this.kid) {
      this._kidT = window.setTimeout(() => this._leave('cancel'), KID_PAD_MS);
      // a silent tap opened it: one line says whose it is (a hold, or a tap that already spoke, says nothing more)
      if (!this.quiet) say(KID_SAY);
    }
    // the rest is read from the stored count each second: a rest started on this screen's other pads, or ended by a right PIN on one, shows here too
    this._tick = window.setInterval(() => { this._restTo = restEnds(); this._wait = this._restTo ? Math.ceil((this._restTo - Date.now()) / 1000) : 0; if (!this._wait && this._note.startsWith('Too many')) this._note = ''; }, 1000);
    // typed digits, Backspace and Escape work wherever focus happens to be while the pad is open
    window.addEventListener('keydown', this._keys, true);
  }
  disconnectedCallback(): void { super.disconnectedCallback(); if (this._pass) return; clearInterval(this._tick); clearTimeout(this._kidT); window.removeEventListener('keydown', this._keys, true); window.removeEventListener('pointerdown', this._outside, true); const f = this._from; if (f?.isConnected) window.setTimeout(() => f.focus({ preventScroll: true }), 0); }
  firstUpdated(): void { if (this._pass) return; (this.renderRoot.querySelector('.grid button') as HTMLElement | null)?.focus({ preventScroll: true }); }

  private _key(k: string): void {
    if (this._wait) return;
    if (k === 'del') { if (this._typed) sfx('del'); this._typed = this._typed.slice(0, -1); return; }
    if (this._bad) return;
    // every digit sounds the same, so the PIN cannot be learnt by ear
    this._typed += k; this._note = ''; if (this._typed.length < this.pin.length) sfx('pin');
    if (this._typed.length >= this.pin.length) {
      if (this._typed === this.pin) { allClear(); clearTimeout(this._kidT); sfx('pinok'); if (!this.strict && !this.once) unlockNow(); this._leave('ok'); }
      else if (this.kid) {
        // (batch 15) his pad: counted on its own, never in the shared rest; it closes at the first wrong PIN
        miss('kid'); this._bad = true; sfx('pinno'); this._note = 'Not that one.';
        setTimeout(() => { this._bad = false; this._typed = ''; this._leave('cancel'); }, 420);
      } else {
        this._bad = true; sfx('pinno');
        // three wrong tries: the pad rests, each rest longer than the last (1, 2, then 5 minutes), so it cannot be guessed by mashing or by reloading
        const until = miss('shared');
        if (until) { this._restTo = until; this._wait = Math.ceil((until - Date.now()) / 1000); this._note = 'Too many tries. Ask a parent to help.'; } else this._note = 'Not that one. Try again.';
        setTimeout(() => { this._bad = false; this._typed = ''; }, 420);
      }
    }
  }
  /** The pad fades out (--m-2) before it tells its owner the answer, so it never just vanishes. */
  private _leave(ev: 'ok' | 'cancel'): void {
    if (this.hasAttribute('data-closing')) return;
    this.setAttribute('data-closing', '');
    window.setTimeout(() => { this.removeAttribute('data-closing'); this.dispatchEvent(new CustomEvent(ev)); }, 160);
  }
  /** (batch 15) a press outside the pad cancels it, except in its first moments and once a digit is typed; either way the press is
   *  used up here, so what it landed on (a dock button, a job) does not hear it */
  private _outside = (e: PointerEvent): void => {
    const pad = this.renderRoot.querySelector('.pad'), path = e.composedPath();
    if (!pad || path.includes(pad)) return;
    // only presses on this card count; and never a press on any pad's own box, the timer's alarm (it sits above every pad) or a toast's button
    if (this._card && !path.includes(this._card)) return;
    if (path.some((n) => n instanceof Element && (n.classList.contains('alarm') || n.classList.contains('toasts') || (n.classList.contains('pad') && (n.getRootNode() as ShadowRoot).host?.localName === 'fh-pin')))) return;
    // the press still reaches the card (it counts as a touch for going home and the screensaver); only its click is swallowed
    e.preventDefault(); SWALLOW = true;
    if (Date.now() - this._opened < OUTSIDE_QUIET_MS || this._typed) return;
    this._leave('cancel');
  };
  /** Close as if Cancel was pressed (the card's Escape key). */
  cancel(): void { this._leave('cancel'); }
  private _keys = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') this._leave('cancel');
    else if (/^[0-9]$/.test(e.key)) this._key(e.key);
    else if (e.key === 'Backspace') this._key('del');
    else if (e.key === 'Tab') { // focus stays on the pad while it is open
      const all = [...this.renderRoot.querySelectorAll<HTMLElement>('button:not([disabled])')], at = all.indexOf(this.renderRoot.querySelector(':focus') as HTMLElement);
      all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
    } else return;
    e.preventDefault(); e.stopPropagation();
  };
  render() {
    if (this._pass) return html``;
    return html`<div class="glass sheet pad ${this._bad ? 'bad' : ''}" data-nofx role="dialog" aria-modal="true" aria-label=${`${this.reason} Enter the parent PIN.`} @click=${(e: Event) => e.stopPropagation()}>
      <div style="display:flex;width:100%;align-items:center;gap:10px"><span style="line-height:0;color:var(--accent)">${icon('lock', 24)}</span><h2 class="t-sub" style="flex:1">${this.reason}</h2></div>
      <span class="what">Enter the parent PIN to go on.</span>
      <div class="dots" role="img" aria-label=${typedSay(this._typed.length)}>${Array.from({ length: this._typed.length }, () => html`<span class="on"></span>`)}</div>
      <div class="note" role="alert">${this._wait ? restLine(this._restTo) : this._note}</div>
      <div class="grid">
        ${[...this._digits.slice(0, 9), '', this._digits[9], 'del'].map((k) => k ? html`<button class="tap" ?disabled=${!!this._wait} aria-label=${k === 'del' ? 'Delete' : k} @click=${() => this._key(k)}>${k === 'del' ? icon('backspace', 28) : k}</button>` : html`<span></span>`)}
      </div>
      <button class="back tap" data-act="pin-cancel" aria-label="Cancel" @click=${() => this._leave('cancel')}>${icon('back', 36)}</button>
    </div>`;
  }
}
if (!customElements.get('fh-pin')) customElements.define('fh-pin', FhPin);
