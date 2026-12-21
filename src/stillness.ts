/**
 * (batch 57, R-118) Stillness at rest.
 *
 * The card's own rule (`.fh.idle *` in styles.ts) pauses what is drawn in the card's own shadow root once nobody has touched the panel for a
 * minute. Every page and the scenery are components with shadow roots of their own, and a rule in one root never reaches into another,
 * so their endless movement (a record turning, a sun breathing, the scenery's drift) ran on all night under the screensaver.
 *
 * One fix: the card walks every shadow root under it and pauses the animations themselves. Paused, not hidden: an animation on a hidden
 * element still reads "running" and still costs the screen its work.
 *  - idle (a minute untouched): every ENDLESS animation is paused. A finite one (a page arriving, a toast, "Time to go!", a timer's end) is
 *    let run to its end, and so is anything the card raised by itself with its inline `LIVE` mark (batch 30b).
 *  - under the screensaver, once its fade-in has ended: everything outside the screensaver's own layer (`.artm`) is paused.
 *  - a touch: everything this paused plays again, in the same render, before the screensaver's leaving layer has gone.
 * Neither browser's `document.getAnimations()` nor `getAnimations({ subtree: true })` crosses a shadow root (Chrome and WebKit, 21 Dec):
 * each root's own `getAnimations()` is asked.
 */
export type Stillness = '' | 'endless' | 'all';

/** the card's inline mark for what it raised by itself and lets run on an untouched panel (`LIVE` in family-hub.ts) */
const liveOn = (el: Element | null): boolean => {
  for (let n = el as HTMLElement | null; n; n = n.parentElement) if (n.style?.animationPlayState === 'running') return true;
  return false;
};
const endless = (a: Animation): boolean => { try { return a.effect?.getComputedTiming().iterations === Infinity; } catch { return false; } };
const targetOf = (a: Animation): Element | null => ((a.effect as KeyframeEffect | null)?.target ?? null) as Element | null;

/** Every running animation under `root` (shadow roots inside included) that this mode pauses. The screensaver's layer is never touched. */
export const toStill = (root: ShadowRoot, mode: Stillness): Animation[] => {
  if (!mode) return [];
  const out: Animation[] = [], roots: ShadowRoot[] = [root];
  for (let r = roots.pop(); r; r = roots.pop()) {
    for (const a of r.getAnimations()) {
      if (a.playState !== 'running') continue;
      const el = targetOf(a);
      if (!el || el.closest('.artm')) continue;
      if (mode === 'endless' && (!endless(a) || liveOn(el))) continue;
      out.push(a);
    }
    for (const e of r.querySelectorAll('*')) if (e.shadowRoot && !e.closest('.artm')) roots.push(e.shadowRoot);
  }
  return out;
};

/** What the card paused, so that a touch plays exactly that again (an animation paused by a style rule is left to its rule). */
export class Stilled {
  private _set = new Set<Animation>(); private _mode: Stillness = ''; private _at = 0;
  /** the mode now; `again` walks the roots again even if one was walked in the last few seconds (a page or a sheet has just been drawn) */
  apply(root: ShadowRoot | null, mode: Stillness, now: number, again = false): void {
    if (mode !== this._mode) { this.release(); this._mode = mode; again = true; }
    if (!mode || !root) return;
    if (!again && now - this._at < STILL_LOOK_MS) return;
    this._at = now;
    for (const a of toStill(root, mode)) { try { a.pause(); this._set.add(a); } catch { /* gone */ } }
  }
  release(): void {
    for (const a of this._set) { try { if (a.playState === 'paused' && targetOf(a)?.isConnected) a.play(); } catch { /* gone */ } }
    this._set.clear(); this._mode = '';
  }
  get mode(): Stillness { return this._mode; }
}
/** while still, the roots are walked again this often (and after every render), for an endless animation that began since */
export const STILL_LOOK_MS = 5_000;
