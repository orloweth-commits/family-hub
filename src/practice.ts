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
export const told = (slug: string): Told | null => lsGet<Told | null>(toldKey(slug), null);
/** A fresh tick, as his page reads it (a fresh one may be taken back without a parent for a moment). */
export const markTicked = (uid: string, done: boolean): void => { const t = lsGet<Record<string, number>>('fh-ticks', {}); if (done) delete t[uid]; else t[uid] = Date.now(); lsSet('fh-ticks', t); };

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
 *  `checking` runs when SLOW_MS has passed with no answer: the job and the points are then read again before either is said.
 *  The card, not the script, puts the job back (its status only: a paid mark written meanwhile stays, so a repeat is not paid twice): after a call that rejects, after an answer
 *  that is missing or not ok, and after the re-read shows no payment. Throws TickRefused for a refusal, SlowError when even the re-read
 *  could not be made (nothing is put back then: it may still land), or the call's own error. */
export const tickAndPay = async (hass: Hass, e: { slug: string; chores: string; points?: string }, c: ParsedChore, done: boolean, saved?: () => void, checking?: () => void): Promise<void> => {
  const want: Chore['status'] = done ? 'needs_action' : 'completed', data = awardData(e.slug, c, done ? -1 : 1);
  const pe = e.points ?? `input_number.${e.slug}_points`, before = Number(hass.states[pe]?.state) || 0;
  const viaScript = tickScript(hass, e);
  const putBack = (): Promise<unknown> => inTime(hass.callService('todo', 'update_item', { item: c.uid, status: c.status }, { entity_id: e.chores })).catch(() => undefined);
  const act = viaScript
    ? (async (): Promise<void> => {
      const r = await hass.callWS<{ response?: TickAnswer }>({ type: 'call_service', domain: 'script', service: TICK_SCRIPT, return_response: true,
        service_data: { list: e.chores, item: c.uid, done: !done, kid: e.slug, points: Number(data?.points ?? 0), lifetime: data?.lifetime ?? true, jar: Number(data?.jar ?? 0), grow: Number(data?.grow ?? 0), reason: String(data?.reason ?? c.summary) } });
      const a = r?.response;
      if (!a?.ok) throw new TickRefused(a?.reason ?? 'none');
    })()
    : (async (): Promise<void> => {
      await hass.callService('todo', 'update_item', { item: c.uid, status: want }, { entity_id: e.chores });
      try { if (data) await hass.callService('script', 'fh_add_points', data); }
      catch { throw new TickRefused('not paid'); }
    })();
  const timer = new Promise<'slow'>((yes) => { window.setTimeout(() => yes('slow'), SLOW_MS); });
  try {
    if (await Promise.race([act.then(() => 'done' as const), timer]) === 'done') { saved?.(); return; }
  } catch (err) {
    // a refusal below zero changed nothing; any other refusal or failure may have left the job set: it is put back
    if (!(err instanceof TickRefused && err.reason === 'spent')) await putBack();
    throw err instanceof TickRefused ? err : new TickRefused(err instanceof SlowError ? 'slow' : 'failed');
  }
  // no answer in SLOW_MS: a wait, said as one, then the job and the points read again before saying either way
  act.catch(() => undefined); checking?.();
  let job: Chore | undefined, pts = before;
  try {
    const [items, st] = await inTime(Promise.all([
      hass.callWS<{ items: Chore[] }>({ type: 'todo/item/list', entity_id: e.chores }),
      hass.callApi<{ state: string }>('GET', `states/${pe}`).catch(() => null)]));
    job = items.items.find((x) => x.uid === c.uid); pts = Number(st?.state ?? before);
  } catch { throw new SlowError('no answer, and the job could not be read again'); }
  const marked = paidOn(job?.description) === houseDay();
  // with the script the job's own mark is the proof; with two calls, the points helper moved by the job's points
  // (a job worth nothing to pay is never marked: its status is the whole act)
  const paidNow = !data ? job?.status === want : viaScript
    ? (done ? job?.status === 'needs_action' && !marked : job?.status === 'completed' && marked)
    : job?.status === want && (!data || !Number(data.points) || (done ? pts <= before + Number(data.points) : pts >= before + Number(data.points)));
  if (paidNow) { saved?.(); return; }
  await putBack();
  throw new TickRefused('not paid');
};

/** Timers being ended now, by child: one end at a time for each, across a card made afresh (module state, not the card's). */
export const ending = new Set<string>();
/** Jobs whose tick is on its way now, from his page, the board or the card: none of them sends a second one meanwhile (a tap on the job
 *  in the second its timer ends would otherwise pay twice). */
export const paying = new Set<string>();
/** After a failed end, when to try again, by child (so a refused call is not sent every second). */
export const retryAt = new Map<string, number>();
