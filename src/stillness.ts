/**
 * (batch 57, R-118) Stillness at rest.
 *
 * The card's own rule (`.fh.idle *` in styles.ts) pauses what is drawn in the card's own shadow root once nobody has touched the panel for a
 * minute. Every page and the scenery are components with shadow roots of their own, and a rule in one root never reaches into another,
 * so their endless movement (a record turning, a sun breathing, the scenery's drift) ran on all night under the screensaver.
 *
 * One fix: the card walks every shadow root under it and hands each one a small style sheet of its own while the panel is still. Paused,
 * not hidden: an animation on a hidden element still reads "running" and still costs the screen its work.
 *  - idle (a minute untouched): the element of every ENDLESS animation is marked `data-fh-still`, and the root's sheet pauses what is
 *    marked. A finite one (a page arriving, a toast, "Time to go!", a timer's end) is let run to its end, and so is anything the card
 *    raised by itself with its inline `LIVE` mark (batch 30b: an inline `!important` wins over the sheet's).
 *  - under the screensaver, once its fade-in has ended: the sheet pauses everything outside the screensaver's own layer (`.artm`).
 *  - a touch: the sheets and the marks go in the same render, before the screensaver's leaving layer has gone.
 * A CSS animation is never paused or played by script: once `pause()` or `play()` is called on one, the page's own `animation-play-state`
 * rules stop reaching it for good (calm mode, reduced motion, Music's "only while playing"; seen in Chrome and WebKit, 21 Dec, in the
 * break-it review). Only animations made by script (`element.animate`) and CSS transitions (no `animation-play-state` rules them) are paused
 * and played.
 * Neither browser's `document.getAnimations()` nor `getAnimations({ subtree: true })` crosses a shadow root: each root's own is asked.
 */
export type Stillness = '' | 'endless' | 'all';

const MARK = 'data-fh-still';
let sheets: { endless: CSSStyleSheet; all: CSSStyleSheet } | null = null;
const sheetFor = (mode: 'endless' | 'all'): CSSStyleSheet => {
  if (!sheets) {
    const make = (css: string): CSSStyleSheet => { const s = new CSSStyleSheet(); s.replaceSync(css); return s; };
    const pause = '{ animation-play-state: paused !important; }';
    sheets = {
      endless: make(`[${MARK}], [${MARK}]::before, [${MARK}]::after ${pause}`),
      // (the screensaver's layer and everything in it keep moving: they are what is meant to move then)
      all: make(`:not(.artm, .artm *), :not(.artm, .artm *)::before, :not(.artm, .artm *)::after ${pause}`),
    };
  }
  return sheets[mode];
};

/** the card's inline mark for what it raised by itself and lets run on an untouched panel (`LIVE` in family-hub.ts) */
const liveOn = (el: Element | null): boolean => {
  for (let n = el as HTMLElement | null; n; n = n.parentElement) if (n.style?.animationPlayState === 'running') return true;
  return false;
};
const endless = (a: Animation): boolean => { try { return a.effect?.getComputedTiming().iterations === Infinity; } catch { return false; } };
const targetOf = (a: Animation): Element | null => ((a.effect as KeyframeEffect | null)?.target ?? null) as Element | null;
/** a CSS animation, which the sheets pause; a transition is not ruled by `animation-play-state`, so it is paused by script like one made by script */
const byCss = (a: Animation): boolean => typeof CSSAnimation !== 'undefined' && a instanceof CSSAnimation;

/** Every shadow root under `root`, `root` included, outside the screensaver's layer. */
export const rootsUnder = (root: ShadowRoot): ShadowRoot[] => {
  const out: ShadowRoot[] = [], todo: ShadowRoot[] = [root];
  for (let r = todo.pop(); r; r = todo.pop()) { out.push(r); for (const e of r.querySelectorAll('*')) if (e.shadowRoot && !e.closest('.artm')) todo.push(e.shadowRoot); }
  return out;
};

/** What the card made still, so that a touch gives back exactly that (a mark, a sheet, a script animation) and nothing else. */
export class Stilled {
  private _roots = new Set<ShadowRoot>(); private _marked = new Set<Element>(); private _script = new Set<Animation>();
  private _mode: Stillness = ''; private _at = 0;
  /** the mode now; `again` walks the roots again even if one was walked in the last few seconds (a page or a sheet has just been drawn) */
  apply(root: ShadowRoot | null, mode: Stillness, now: number, again = false): void {
    if (mode !== this._mode) { this.release(); this._mode = mode; again = true; }
    if (!mode || !root) return;
    if (!again && now - this._at < STILL_LOOK_MS) return;
    this._at = now;
    const sheet = sheetFor(mode);
    for (const r of rootsUnder(root)) {
      if (!this._roots.has(r) || !r.adoptedStyleSheets.includes(sheet)) { r.adoptedStyleSheets = [...r.adoptedStyleSheets.filter((s) => s !== sheet), sheet]; this._roots.add(r); }
      for (const a of r.getAnimations()) {
        if (a.playState !== 'running') continue;
        const el = targetOf(a);
        if (!el || el.closest('.artm')) continue;
        if (mode === 'endless' && (!endless(a) || liveOn(el))) continue;
        if (byCss(a)) { if (mode === 'endless') { el.setAttribute(MARK, ''); this._marked.add(el); } }
        else { try { a.pause(); this._script.add(a); } catch { /* gone */ } }
      }
    }
  }
  release(): void {
    const own = sheets ? [sheets.endless, sheets.all] : [];
    for (const r of this._roots) { try { if (r.adoptedStyleSheets.some((s) => own.includes(s))) r.adoptedStyleSheets = r.adoptedStyleSheets.filter((s) => !own.includes(s)); } catch { /* gone */ } }
    for (const el of this._marked) el.removeAttribute(MARK);
    for (const a of this._script) { try { if (a.playState === 'paused' && targetOf(a)?.isConnected) a.play(); } catch { /* gone */ } }
    this._roots.clear(); this._marked.clear(); this._script.clear(); this._mode = '';
  }
  get mode(): Stillness { return this._mode; }
}
/** while still, the roots are walked again this often (and after a render that changes the page, the child, the view or a sheet) */
export const STILL_LOOK_MS = 5_000;
