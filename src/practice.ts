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
// Tick-and-pay is one function (`tickAndPay`), used by his page, the morning board and the card. Since batch 35 (R-028) it is one act:
// one Home Assistant script (`script.fh_tick`, docs/home-assistant/fh_tick.yaml) ticks the job and pays for it, and answers.
import { houseDay, inTime, paidOn, SlowError, SLOW_MS, type Chore, type ParsedChore } from './util';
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
const minsWords = (mins: number): string => `${mins} minute${mins === 1 ? '' : 's'}`;
/** A practice timer's end, ticked and paid. */
export const practiceDoneLine = (mins: number): string => `Practice done – ${minsWords(mins)}. Sounding good!`;
/** (batch 78) A practice whose end waits for a parent: asked on the phones (or on the list with no phone reached), or (none set up, or the
 *  ask could not be sent) for a parent to tick here. */
export const practiceWaitLine = (mins: number, how: 'asked' | 'nophone' | 'pin'): string => `Practice done – ${minsWords(mins)}. ${how === 'asked' ? 'Waiting for a parent to say yes.' : how === 'nophone' ? 'It is on the list, but no phone took the message. Find a parent.' : 'A parent ticks this one.'}`;
export const told = (slug: string): Told | null => lsGet<Told | null>(toldKey(slug), null);
/** A fresh tick, as his page reads it (a fresh one may be taken back without a parent for a moment). */
export const markTicked = (uid: string, done: boolean): void => { const t = lsGet<Record<string, number>>('fh-ticks', {}); if (done) delete t[uid]; else t[uid] = Date.now(); keepTicks(t); };
/** (batch 46, R-132) The record of this browser's fresh ticks, written without what is over a day old: nothing reads a tick that old
 *  (a take-back is free for ten minutes; the board's Undo arrow is for today's), and the record no longer grows for ever. */
export const TICK_KEPT_MS = 24 * 3600_000;
export const keepTicks = (t: Record<string, number>): void => { const from = Date.now() - TICK_KEPT_MS; lsSet('fh-ticks', Object.fromEntries(Object.entries(t).filter(([, at]) => typeof at === 'number' && at >= from))); };
/** (batch 46, R-132) "All done" is said once a day for each part of the day: one record a child (`fh-alldone-<slug>`: today and the parts
 *  said), shared by his page and the morning board. It was one key a child, a day and a part, never removed: those are cleared here. */
type DoneRec = { day?: string; slots?: string[] } | null;
const doneKey = (slug: string): string => `fh-alldone-${slug}`;
export const allDoneSaid = (slug: string, slot: string): boolean => { const r = lsGet<DoneRec>(doneKey(slug), null); return !!r && typeof r === 'object' && r.day === new Date().toDateString() && Array.isArray(r.slots) && r.slots.includes(slot); };
export const keepAllDone = (slug: string, slot: string): void => {
  const day = new Date().toDateString(), r = lsGet<DoneRec>(doneKey(slug), null), had = r && typeof r === 'object' && r.day === day && Array.isArray(r.slots) ? r.slots : [];
  lsSet(doneKey(slug), { day, slots: [...new Set([...had, slot])] });
  // the older builds' dated keys ("fh-alldone-<slug>-<Mon Nov 09 2026>-am"; a slug has no space)
  try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith('fh-alldone-') && k.includes(' ')) localStorage.removeItem(k); } } catch { /* storage blocked */ }
};

/** The points script's data for a tick (sign 1) or a take-back (sign −1): his points, his lifetime, a marble for a family job, the growing
 *  count for practice and reading. Nothing to send for a routine worth no points. */
export const awardData = (slug: string, c: ParsedChore, sign: 1 | -1): Record<string, unknown> | null => {
  if (!c.pts && c.lane !== 'job' && c.lane !== 'grow') return null;
  return { kid: slug, points: sign * c.pts, lifetime: true, jar: c.lane === 'job' ? sign : 0, grow: c.lane === 'grow' ? sign : 0, reason: `${sign > 0 ? '' : 'un-ticked '}${c.summary}` };
};

/** (batch 35) The house's one-act script, and the fields the card sends it. It is used only when it is there, its state is not
 *  unavailable, its service lists every one of these fields and the child's points are the helper the script works from
 *  (`input_number.<child>_points`, as `script.fh_add_points` does); otherwise the card makes today's two calls. */
export const TICK_SCRIPT = 'fh_tick';
export const TICK_FIELDS = ['list', 'item', 'done', 'kid', 'points', 'lifetime', 'jar', 'grow', 'reason'] as const;
export const tickScript = (hass: Hass, e: { slug: string; points?: string }): boolean => {
  const st = hass.states[`script.${TICK_SCRIPT}`], f = (hass.services?.script?.[TICK_SCRIPT] as { fields?: Record<string, unknown> } | undefined)?.fields;
  return !!st && st.state !== 'unavailable' && !!f && TICK_FIELDS.every((k) => k in f) && (!e.points || e.points === `input_number.${e.slug}_points`);
};
/** The script's answer (section 4's contract): ok or not, and a reason key. */
export interface TickAnswer { ok?: boolean; reason?: string }
/** A tick or take-back that was not done, said from the script's answer (or from what the card read): the job has been put back.
 *  `reason`: `spent` (a take-back refused below zero), `not paid`, `missing` (the job is not on the list), `none` (no answer), … */
export class TickRefused extends Error { constructor(readonly reason: string) { super(`not done: ${reason}`); } }

/** Tick (or take back, `done` true) one job and pay for it, as one act. `saved` runs once the whole act is known to have happened.
 *  `checking` runs when SLOW_MS has passed with no answer: a wait, said as one. The card then waits up to SLOW_MS more for the answer,
 *  and decides from it; with none, or after a call that rejected without saying what happened, it reads the job and the points again.
 *  The card, not the script, puts the job back (its status only), and only when it knows nothing was paid: an answer that says so
 *  ("not paid", "missing"), or a re-read showing the points where they were and no mark. When the re-read cannot tell, or cannot be
 *  made, nothing is put back and SlowError is thrown: it may still land. Resolves 'done', or 'already' when the house had done it
 *  already (nothing was paid now). Throws TickRefused for a refusal ('spent': nothing was changed) or a put-back. */
export const tickAndPay = async (hass: Hass, e: { slug: string; chores: string; points?: string }, c: ParsedChore, done: boolean, saved?: () => void, checking?: () => void): Promise<'done' | 'already'> => {
  const want: Chore['status'] = done ? 'needs_action' : 'completed', data = awardData(e.slug, c, done ? -1 : 1);
  const pe = e.points ?? `input_number.${e.slug}_points`, before = Number(hass.states[pe]?.state), n = Number(data?.points ?? 0);
  const viaScript = tickScript(hass, e);
  const putBack = async (reason: string): Promise<never> => {
    await inTime(hass.callService('todo', 'update_item', { item: c.uid, status: c.status }, { entity_id: e.chores })).catch(() => undefined);
    throw new TickRefused(reason);
  };
  // the act, as one promise: what the house answered, or the call's own error
  const act: Promise<TickAnswer> = viaScript
    ? hass.callWS<{ response?: TickAnswer }>({ type: 'call_service', domain: 'script', service: TICK_SCRIPT, return_response: true,
      service_data: { list: e.chores, item: c.uid, done: !done, kid: e.slug, points: n, lifetime: data?.lifetime ?? true, jar: Number(data?.jar ?? 0), grow: Number(data?.grow ?? 0), reason: String(data?.reason ?? c.summary) } })
      .then((r) => r?.response ?? { ok: false, reason: 'none' })
    : (async (): Promise<TickAnswer> => {
      await hass.callService('todo', 'update_item', { item: c.uid, status: want }, { entity_id: e.chores });
      if (data) await hass.callService('script', 'fh_add_points', data);
      return { ok: true, reason: 'done' };
    })();
  const wait = (ms: number): Promise<'late'> => new Promise((yes) => { window.setTimeout(() => yes('late'), ms); });
  let ans: TickAnswer | 'late' | 'lost';
  try { ans = await Promise.race([act, wait(SLOW_MS)]); } catch { ans = 'lost'; }
  if (ans === 'late') {
    checking?.();
    try { ans = await Promise.race([act, wait(SLOW_MS)]); } catch { ans = 'lost'; }
  }
  if (ans !== 'late' && ans !== 'lost') {
    // the house said what happened
    if (ans.ok) { saved?.(); return ans.reason === 'already' ? 'already' : 'done'; }
    if (ans.reason === 'spent') throw new TickRefused('spent');
    if (ans.reason === 'not paid' || ans.reason === 'missing') return putBack(ans.reason);
  }
  // no answer, an answer the card does not know, or a call that rejected (a lost connection, a restart, a refused value part-way): the
  // job and the points are read again, and the card decides only from what they show
  act.catch(() => undefined);
  let job: Chore | undefined, pts = NaN;
  try {
    const [items, st] = await inTime(Promise.all([
      hass.callWS<{ items: Chore[] }>({ type: 'todo/item/list', entity_id: e.chores }),
      hass.callApi<{ state: string }>('GET', `states/${pe}`)]));
    job = items.items.find((x) => x.uid === c.uid); pts = Number(st?.state);
  } catch { throw new SlowError('no answer, and the job could not be read again'); }
  const marked = paidOn(job?.description) === houseDay(), moved = Number.isFinite(pts) && Number.isFinite(before) ? pts - before : NaN;
  // paid: the mark (a tick by the script), or the points moved by exactly the job's (floored at zero), or nothing to pay and the job as asked
  const paid = job?.status === want && (!data || !n ? true : (!done && viaScript && marked) || moved === Math.max(0, before + n) - before);
  if (paid) { saved?.(); return 'done'; }
  // nothing moved and no mark: nothing was paid, so the job is put back
  if (moved === 0 && !(!done && marked)) return putBack('not paid');
  throw new SlowError('the job and the points do not say whether it went through');
};

/** Timers being ended now, by child: one end at a time for each, across a card made afresh (module state, not the card's). */
export const ending = new Set<string>();
/** Jobs whose tick is on its way now, from his page, the board or the card: none of them sends a second one meanwhile (a tap on the job
 *  in the second its timer ends would otherwise pay twice). */
export const paying = new Set<string>();
/** (batch 35) How many times an end has been put back, by job: tried again five times at most. */
export const endTries = new Map<string, number>();
/** After a failed end, when to try again, by child (so a refused call is not sent every second). */
export const retryAt = new Map<string, number>();
