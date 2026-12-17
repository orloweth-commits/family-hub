/**
 * (batch 38 of the December review's plan, R-097) A press outside a sheet that holds unsent words does not close it: the sheet shakes its
 * head once, so the press is answered, and stays. Its X still closes it. `data-nudge` stays on the sheet for `NUDGE_MS` (tests read it).
 * Under calm or reduced motion (`--m-d: 0`) the sheet dims for a moment instead of moving.
 */
import { sfx } from './util';

export const NUDGE_MS = 600;
const timers = new WeakMap<HTMLElement, number>();

export function nudge(el: Element | null | undefined): void {
  if (!(el instanceof HTMLElement)) return;
  sfx('locked');
  clearTimeout(timers.get(el));
  el.setAttribute('data-nudge', '');
  timers.set(el, window.setTimeout(() => { el.removeAttribute('data-nudge'); timers.delete(el); }, NUDGE_MS));
  const d = parseFloat(getComputedStyle(el).getPropertyValue('--m-d'));
  const k = Number.isFinite(d) ? d : 1;
  try {
    el.animate(k > 0
      ? [{ transform: 'translateX(0)' }, { transform: `translateX(${-8 * k}px)` }, { transform: `translateX(${8 * k}px)` }, { transform: `translateX(${-4 * k}px)` }, { transform: 'translateX(0)' }]
      : [{ opacity: 1 }, { opacity: 0.8 }, { opacity: 1 }], { duration: 360, easing: 'ease-out' });
  } catch { /* no Web Animations: the attribute and the sound still answer */ }
}

/** A page or sheet component that can say whether it holds words not yet sent or saved. */
export interface HoldsWords { wordsHeld?: () => boolean }
