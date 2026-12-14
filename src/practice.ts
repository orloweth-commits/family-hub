// (batch 30a of the December review's plan, R-055) A child's timer is the card's, not his page's.
//
// A timer is kept in this browser under the child's own name (`fh-practice-<slug>`, the name it has always had), so two children's can run
// at once and a reload keeps them. His page starts and stops it and draws its countdown; the card reads every child's kept timer each second
// and is the only thing that ends one, whichever page is open (see `_endTimers()` in family-hub.ts).
//
// Three kinds share the store, and only one of them ticks:
//   a practice timer  the job is ticked once and paid once; one sound of the "done" class (the timed tick itself is silent)
//   "Start with me"   (`wedge`) ticks nothing and pays nothing; one sound of the "done" class and its line
//   a song job        (`@song`) ticks nothing and adds no sound: the music stopping is the end; the pause is still sent
//
// Tick-and-pay is one function (`tickAndPay`), used by his page, the morning board and the card (batch 35 changes that one function).
import { inTime, type ParsedChore } from './util';
import type { Hass } from './types';

export interface Practice { uid: string; end: number; mins: number; /** "Start with me": two minutes to get going; it ticks nothing */ wedge?: boolean; /** a job tagged @song: ticks nothing */ song?: boolean }
export const practiceKey = (slug: string): string => `fh-practice-${slug}`;
/** what the card has to tell his page the next time it opens (a timer that ended while it was shut) */
export const toldKey = (slug: string): string => `fh-practice-told-${slug}`;
export interface Told { msg: string; at: number; /** a practice the card ticked: his page looks again whether his day is done */ ticked?: boolean; /** a song job's: not told once that job is ticked */ uid?: string }
/** An end found later than this (Home Assistant away across it, a screen opened long after) still ticks a practice, and asks for no sound. */
export const LATE_MS = 60_000;
/** The "Soft" level of a child's own Sounds (full 1, soft 0.35, off 0), and the most an end asks for in wind-down or quiet hours. */
export const SOFT = 0.35;
export const SOUND_LEVEL = { full: 1, soft: SOFT, off: 0 } as const;

const lsGet = <T>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v) as T; } catch { return d; } };
const lsSet = (k: string, v: unknown): void => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };
export const keptTimer = (slug: string): Practice | null => { const p = lsGet<Practice | null>(practiceKey(slug), null); return p && typeof p.end === 'number' && typeof p.uid === 'string' ? p : null; };
export const keepTimer = (slug: string, p: Practice | null): void => lsSet(practiceKey(slug), p);
export const tell = (slug: string, t: Told | null): void => lsSet(toldKey(slug), t);
export const told = (slug: string): Told | null => lsGet<Told | null>(toldKey(slug), null);
/** A fresh tick, as his page reads it (a fresh one may be taken back without a parent for a moment). */
export const markTicked = (uid: string, done: boolean): void => { const t = lsGet<Record<string, number>>('fh-ticks', {}); if (done) delete t[uid]; else t[uid] = Date.now(); lsSet('fh-ticks', t); };

/** The points script's data for a tick (sign 1) or a take-back (sign −1): his points, his lifetime, a marble for a family job, the growing
 *  count for practice and reading. Nothing to send for a routine worth no points. */
export const awardData = (slug: string, c: ParsedChore, sign: 1 | -1): Record<string, unknown> | null => {
  if (!c.pts && c.lane !== 'job' && c.lane !== 'grow') return null;
  return { kid: slug, points: sign * c.pts, lifetime: true, jar: c.lane === 'job' ? sign : 0, grow: c.lane === 'grow' ? sign : 0, reason: `${sign > 0 ? '' : 'un-ticked '}${c.summary}` };
};

/** Tick (or take back) one job and pay for it: the list in Home Assistant, then the points script. `saved` runs once the list has it
 *  (the tick stands from there even if the points call then fails). Throws as `inTime` does. */
export const tickAndPay = async (hass: Hass, e: { slug: string; chores: string }, c: ParsedChore, done: boolean, saved?: () => void): Promise<void> => {
  await inTime(hass.callService('todo', 'update_item', { item: c.uid, status: done ? 'needs_action' : 'completed' }, { entity_id: e.chores }));
  saved?.();
  const data = awardData(e.slug, c, done ? -1 : 1);
  if (data) await inTime(hass.callService('script', 'fh_add_points', data));
};

/** Timers being ended now, by child: one end at a time for each, across a card made afresh (module state, not the card's). */
export const ending = new Set<string>();
/** Jobs whose tick is on its way now, from his page, the board or the card: none of them sends a second one meanwhile (a tap on the job
 *  in the second its timer ends would otherwise pay twice). */
export const paying = new Set<string>();
/** After a failed end, when to try again, by child (so a refused call is not sent every second). */
export const retryAt = new Map<string, number>();
