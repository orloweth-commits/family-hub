// (batch 36 of the December review's plan, R-028 and N7) A spend and its reward are one act.
//
// A reward spent on a child's page is two writes: his points go down, and a line goes on the rewards list (what a parent owes him). Until
// now they were two calls with nothing joining them, points first: a slow or failed second call left the points gone and nothing owed.
// When the house has `script.fh_spend` (docs/home-assistant/fh_spend.yaml) one run does both and answers; otherwise the card makes the two
// calls itself, the line first, so a failure leaves the points where they were.
//
// Every press has an id, kept as the line's last word ("D/M/YYYY · N pts · <id>": the date first, which every screen counts a weekly limit
// from). A repeat of the same press spends nothing more, and a re-read after a slow answer finds the line by it.
import { inTime, SlowError, SLOW_MS, houseDay } from './util';
import type { Hass } from './types';

export const SPEND_SCRIPT = 'fh_spend';
export const SPEND_FIELDS = ['list', 'item', 'name', 'kid', 'cost', 'id', 'note', 'undo'] as const;
/** The house's one-act script, used only when it is there, its state is not unavailable, its service lists every field above, the
 *  child's points are the helper it works from (`input_number.<child>_points`) and the rewards list is there; otherwise two calls. */
export const spendScript = (hass: Hass, e: { slug: string; points?: string }, owed: string): boolean => {
  const st = hass.states[`script.${SPEND_SCRIPT}`], f = (hass.services?.script?.[SPEND_SCRIPT] as { fields?: Record<string, unknown> } | undefined)?.fields;
  return !!st && st.state !== 'unavailable' && !!f && SPEND_FIELDS.every((k) => k in f) && !!hass.states[owed] && (!e.points || e.points === `input_number.${e.slug}_points`);
};
/** An id made for one press: a letter, then six letters and digits (never read as a number, never a pattern). */
export const newPressId = (): string => 's' + Math.random().toString(36).slice(2, 8).padEnd(6, '0');
/** The rewards list's line: the date first, as D/M/YYYY in this screen's time zone (the house's), then the points, a note, the press. */
export const owedText = (cost: number, id: string, note = '', d = new Date()): string => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} · ${cost} pts${note ? ` · ${note}` : ''} · ${id}`;
/** The press a line carries, if any: its last word. */
const pressOf = (description: string | null | undefined): string => /(?:^|\s)([A-Za-z0-9]+)\s*$/.exec(String(description ?? ''))?.[1] ?? '';

export interface SpendAnswer { ok?: boolean; reason?: string }
/** A spend that was not done, said from the script's answer or from what the card read: nothing was spent.
 *  `reason`: `short` (not enough points now), `no line`, `not paid`, `missing`, … */
export class SpendRefused extends Error { constructor(readonly reason: string) { super(`not spent: ${reason}`); } }

/** Spend `cost` of the child's points on a reward and write it on the rewards list, as one act. `item` is the line's words ("<name>:
 *  <reward>"), `note` words kept on it. `checking` runs when SLOW_MS has passed with no answer (a wait, said as one); the card then waits
 *  up to SLOW_MS more, and with no answer reads the list and the points again. Resolves 'done' (or 'already': that press was spent
 *  already). Throws SpendRefused when the house said it was not done, or SlowError when it cannot tell (it may still land). */
export const spendAndOwe = async (hass: Hass, e: { slug: string; points: string }, owed: string, r: { name: string; cost: number }, item: string, note = '', checking?: () => void, got?: { id?: string }): Promise<'done' | 'already'> => {
  // (the review) a press whose outcome is not yet known keeps its id: a second press of the same reward is the same press, so a slow
  // run that lands and the second press cannot both spend
  // (its points as they were before that first press: the re-read compares with them)
  const key = `${e.slug}|${r.name}`, h = unsettled.get(key), held = h && Date.now() - h.at < UNSETTLED_MS ? h : null;
  const id = held?.id ?? newPressId(), before = held?.before ?? Number(hass.states[e.points]?.state);
  unsettled.set(key, held ?? { id, at: Date.now(), before });
  if (got) got.id = id; // (batch 34) the press's id: its Undo names it
  try { const out = await spendOnce(hass, e, owed, r, item, note, id, before, checking); unsettled.delete(key); return out; }
  catch (err) { if (err instanceof SpendRefused) unsettled.delete(key); throw err; }
};
/** Presses whose outcome is not known yet (a SlowError), by child and reward: their id, and when the first was made. */
const unsettled = new Map<string, { id: string; at: number; before: number }>();
const UNSETTLED_MS = 10 * 60_000;
const spendOnce = async (hass: Hass, e: { slug: string; points: string }, owed: string, r: { name: string; cost: number }, item: string, note: string, id: string, before: number, checking?: () => void): Promise<'done' | 'already'> => {
  const act: Promise<SpendAnswer> = spendScript(hass, e, owed)
    ? hass.callWS<{ response?: SpendAnswer }>({ type: 'call_service', domain: 'script', service: SPEND_SCRIPT, return_response: true,
      service_data: { list: owed, item, name: r.name, kid: e.slug, cost: r.cost, id, ...(note ? { note } : {}) } })
      .then((x) => x?.response ?? { ok: false, reason: 'none' })
    : (async (): Promise<SpendAnswer> => {
      // the two calls, the line first: a failure after it leaves something owed and the points where they were, never the points gone
      // and nothing owed. A refused points call takes the line off again.
      // (a press already on the list, from an earlier try whose outcome was not known: nothing is written or taken again; the re-read decides)
      try { const got = await hass.callWS<{ items: { description?: string | null }[] }>({ type: 'todo/item/list', entity_id: owed }); if (got.items.some((x) => pressOf(x.description) === id)) return { ok: false, reason: 'unsure' }; } catch { /* written below as usual */ }
      try { await hass.callService('todo', 'add_item', { item, description: owedText(r.cost, id, note) }, { entity_id: owed }); } catch { return { ok: false, reason: 'no line' }; }
      try { await hass.callService('script', 'fh_add_points', { kid: e.slug, points: -r.cost, lifetime: false, reason: `reward: ${r.name}` }); }
      catch {
        // (the review) a call refused by a lost connection may still have run: the line comes off only if his points have not moved
        try {
          const st = await hass.callApi<{ state: string }>('GET', `states/${e.points}`);
          if (!(Number.isFinite(before) && Number(st?.state) === before)) return { ok: false, reason: 'unsure' };
          const got = await hass.callWS<{ items: { uid: string; description?: string | null }[] }>({ type: 'todo/item/list', entity_id: owed });
          const mine = got.items.find((x) => pressOf(x.description) === id);
          if (mine) await hass.callService('todo', 'remove_item', { item: mine.uid }, { entity_id: owed });
          return { ok: false, reason: 'not paid' };
        } catch { return { ok: false, reason: 'unsure' }; }
      }
      return { ok: true, reason: 'done' };
    })();
  const wait = (ms: number): Promise<'late'> => new Promise((yes) => { window.setTimeout(() => yes('late'), ms); });
  let ans: SpendAnswer | 'late' | 'lost';
  try { ans = await Promise.race([act, wait(SLOW_MS)]); } catch { ans = 'lost'; }
  if (ans === 'late') {
    checking?.();
    try { ans = await Promise.race([act, wait(SLOW_MS)]); } catch { ans = 'lost'; }
  }
  if (ans !== 'late' && ans !== 'lost') {
    if (ans.ok) return ans.reason === 'already' ? 'already' : 'done';
    if (ans.reason && ['short', 'no line', 'not paid', 'missing'].includes(ans.reason)) throw new SpendRefused(ans.reason);
  }
  // no answer (or one the card does not know): the list and the points are read again, and the card decides only from what they show
  act.catch(() => undefined);
  let owes = false, pts = NaN;
  try {
    const [items, st] = await inTime(Promise.all([
      hass.callWS<{ items: { uid: string; status: string; description?: string | null }[] }>({ type: 'todo/item/list', entity_id: owed }),
      hass.callApi<{ state: string }>('GET', `states/${e.points}`)]));
    owes = items.items.some((x) => pressOf(x.description) === id); pts = Number(st?.state);
  } catch { throw new SlowError('no answer, and the list could not be read again'); }
  // owed, and his points moved (by the cost, or with another tick landed meanwhile: not an exact sum, as the script judges it)
  if (owes && Number.isFinite(before) && Number.isFinite(pts) && (r.cost === 0 || pts !== before)) return 'done';
  // anything else may still be on its way (a queued run not yet started, a line written whose points are coming): said as a wait
  throw new SlowError('the list and the points do not say whether it went through');
};

// ---- (batch 34 of the December review's plan, R-030) whose points, and an Undo --------------------------------------------------------
// A spend that needed no parent leaves a line on his page, under his points, for as long as its line on the rewards list is open: "<reward>
// is yours · Undo". The spends are kept on this screen (the screen that made them), by child, until the house's day turns (3 am).

/** One spend made on this screen: the press's id (the line's last word), the reward, its cost, and the house day it was made. */
export interface KeptSpend { id: string; name: string; cost: number; t: number; day: string }
const keptKey = (slug: string): string => `fh-undo-${slug}`;
/** This screen's spends for a child, today's only (the nightly fresh start lets the rest go). */
export const keptSpends = (slug: string, now = new Date()): KeptSpend[] => {
  try { const l = JSON.parse(localStorage.getItem(keptKey(slug)) || '[]'); return Array.isArray(l) ? l.filter((x: KeptSpend) => x && typeof x.id === 'string' && x.day === houseDay(now)) : []; } catch { return []; }
};
const putKept = (slug: string, l: KeptSpend[]): void => { try { if (l.length) localStorage.setItem(keptKey(slug), JSON.stringify(l)); else localStorage.removeItem(keptKey(slug)); } catch { /* storage unavailable */ } };
export const keepSpend = (slug: string, x: Omit<KeptSpend, 'day'>, now = new Date()): void => { putKept(slug, [...keptSpends(slug, now).filter((y) => y.id !== x.id), { ...x, day: houseDay(now) }]); };
export const dropSpend = (slug: string, id: string): void => { putKept(slug, keptSpends(slug).filter((y) => y.id !== id)); };
/** Keep only the spends whose lines are open on the list just read (a parent who ticked a line off has handed the reward over). */
// (`since`: when that read was asked for; a spend kept after it is not judged by it)
export const pruneSpends = (slug: string, open: Set<string>, since: number): void => { const l = keptSpends(slug), gone = (y: KeptSpend): boolean => !open.has(y.id) && y.t < since; if (l.some(gone)) putKept(slug, l.filter((y) => !gone(y))); };
/** The press ids of the open lines on a rewards list read just now. */
export const openPresses = (items: { status: string; description?: string | null }[]): Set<string> => new Set(items.filter((x) => x.status === 'needs_action').map((x) => pressOf(x.description)).filter(Boolean));

/** Undo one spend: the line comes off the rewards list only while it is still open, and the points go back only after that (the house's
 *  `script.fh_spend` with `undo`, or the same two steps from the card). Resolves 'done'. Throws SpendRefused: `gone` (the line is not open:
 *  handed over, or undone already; nothing changed), `full` (the points would not fit back; nothing changed), `not paid` (the line is off,
 *  the points did not come back); or SlowError when it cannot tell. `checking` as for a spend. */
/** (batch 34's review) The visit's free Undo, on a page that never goes home (a phone, a parent's screen), lasts this long at most. */
export const FREE_UNDO_MS = 3 * 60_000;
export const undoSpend = async (hass: Hass, e: { slug: string; points: string }, owed: string, r: { name: string; cost: number; t?: number }, item: string, id: string, checking?: () => void): Promise<'done'> => {
  const before = Number(hass.states[e.points]?.state);
  const act: Promise<SpendAnswer> = spendScript(hass, e, owed)
    ? hass.callWS<{ response?: SpendAnswer }>({ type: 'call_service', domain: 'script', service: SPEND_SCRIPT, return_response: true,
      service_data: { list: owed, item, name: r.name, kid: e.slug, cost: r.cost, id, undo: true } })
      .then((x) => x?.response ?? { ok: false, reason: 'none' })
    : (async (): Promise<SpendAnswer> => {
      const got = await hass.callWS<{ items: { uid: string; status: string; description?: string | null }[] }>({ type: 'todo/item/list', entity_id: owed });
      const mine = got.items.find((x) => x.status === 'needs_action' && pressOf(x.description) === id);
      if (!mine) return { ok: false, reason: 'gone' };
      const max = Number((hass.states[e.points]?.attributes as { max?: unknown } | undefined)?.max);
      if (Number.isFinite(max) && Number.isFinite(before) && before + r.cost > max) return { ok: false, reason: 'full' };
      try { await hass.callService('todo', 'remove_item', { item: mine.uid }, { entity_id: owed }); } catch { return { ok: false, reason: 'unsure' }; }
      try { await hass.callService('script', 'fh_add_points', { kid: e.slug, points: r.cost, lifetime: false, reason: `undo reward: ${r.name}` }); }
      catch {
        // a call refused by a lost connection may still have run: "not paid" only when his points have not moved
        try { const st = await hass.callApi<{ state: string }>('GET', `states/${e.points}`); return { ok: false, reason: Number.isFinite(before) && Number(st?.state) === before ? 'not paid' : 'unsure' }; }
        catch { return { ok: false, reason: 'unsure' }; }
      }
      return { ok: true, reason: 'done' };
    })();
  const wait = (ms: number): Promise<'late'> => new Promise((yes) => { window.setTimeout(() => yes('late'), ms); });
  let ans: SpendAnswer | 'late' | 'lost';
  try { ans = await Promise.race([act, wait(SLOW_MS)]); } catch { ans = 'lost'; }
  if (ans === 'late') { checking?.(); try { ans = await Promise.race([act, wait(SLOW_MS)]); } catch { ans = 'lost'; } }
  if (ans !== 'late' && ans !== 'lost') {
    if (ans.ok) return 'done';
    if (ans.reason === 'not paid') {
      // (the review) the line is off and his points did not come back: the line is put back as it was (the date of the spend, its press),
      // so the reward stays owed and its Undo stays; nothing is lost without a trace
      try { await hass.callService('todo', 'add_item', { item, description: owedText(r.cost, id, '', r.t ? new Date(r.t) : new Date()) }, { entity_id: owed }); } catch { /* the failure below says to ask a parent */ }
      throw new SpendRefused('not paid');
    }
    if (ans.reason && ['gone', 'full', 'missing'].includes(ans.reason)) throw new SpendRefused(ans.reason);
  }
  act.catch(() => undefined);
  // no answer: the card decides only from what the list and the points show now
  let open = true, pts = NaN;
  try {
    const [items, st] = await inTime(Promise.all([
      hass.callWS<{ items: { status: string; description?: string | null }[] }>({ type: 'todo/item/list', entity_id: owed }),
      hass.callApi<{ state: string }>('GET', `states/${e.points}`)]));
    open = openPresses(items.items).has(id); pts = Number(st?.state);
  } catch { throw new SlowError('no answer, and the list could not be read again'); }
  if (!open && Number.isFinite(before) && Number.isFinite(pts) && (r.cost === 0 || pts !== before)) return 'done';
  throw new SlowError('the list and the points do not say whether the undo went through');
};
