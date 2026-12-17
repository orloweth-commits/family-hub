import { addDays, startOfDay } from './dates';

/* ------------------------------------------------------------------ *
 * A reward with a weekly limit (`weekly: 1`): how often it has been had
 * since Monday. The count comes from the rewards list in Home Assistant
 * (every reward spent is written there with its date), so every screen
 * agrees; this screen's own note covers a list that is missing or that a
 * parent has cleared.
 * ------------------------------------------------------------------ */

/** Monday 00:00 of the week `d` is in. */
export const weekStart = (d = new Date()): number => { const s = startOfDay(d); return addDays(s, -((s.getDay() + 6) % 7)).getTime(); };
/** The day a weekly limit starts again. */
export const backDay = (_d = new Date()): string => 'Monday';

interface Note { n: string; t: number }
const key = (slug: string): string => `fh-spent-${slug}`;
const notes = (slug: string): Note[] => { try { const l = JSON.parse(localStorage.getItem(key(slug)) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
/** Remember, on this screen, that a limited reward was spent just now. */
export const noteSpend = (slug: string, name: string, now = Date.now()): void => {
  try { localStorage.setItem(key(slug), JSON.stringify([...notes(slug).filter((x) => x.t >= weekStart(new Date(now))), { n: name, t: now }])); } catch { /* storage unavailable */ }
};
/** (batch 34) A spend undone: this screen's newest note of it this week goes, so a weekly reward can be had again. */
export const unnoteSpend = (slug: string, name: string, now = Date.now()): void => {
  try { const l = notes(slug), i = l.map((x) => x.n).lastIndexOf(name); if (i >= 0 && l[i].t >= weekStart(new Date(now))) { l.splice(i, 1); localStorage.setItem(key(slug), JSON.stringify(l)); } } catch { /* storage unavailable */ }
};
/** The date a rewards-list line was written on: its description starts with it, as "14/11/2026 · 50 pts". */
const lineDate = (description: string): number => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(description.trim()); return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime() : NaN; };
/** How many times each reward has been had this week: the larger of what the list says and what this screen noted. */
export const spentThisWeek = (slug: string, lines: { name: string; description: string }[], now = new Date()): Record<string, number> => {
  const from = weekStart(now), a: Record<string, number> = {}, b: Record<string, number> = {};
  for (const l of lines) if (lineDate(l.description) >= from) a[l.name] = (a[l.name] ?? 0) + 1;
  for (const n of notes(slug)) if (n.t >= from) b[n.n] = (b[n.n] ?? 0) + 1;
  const out: Record<string, number> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = Math.max(a[k] ?? 0, b[k] ?? 0);
  return out;
};

/** (batch 41, R-058) What a tick really adds to a picture-mode child's stars, worked out from his points before the tick and the job's own
 *  points, never read back afterwards: 'whole' when his count of whole stars goes up; 'half' when the job is worth exactly half a star and
 *  the count does not go up; '' for anything else (a part of a star, or a job worth no points). */
export const starsAdded = (before: number, pts: number, star: number): 'whole' | 'half' | '' => {
  if (!(pts > 0) || !(star > 0)) return '';
  if (Math.floor((before + pts) / star) > Math.floor(before / star)) return 'whole';
  return pts * 2 === star ? 'half' : '';
};
/** His points as this screen knows them, for `starsAdded()`: Home Assistant's, or, while Home Assistant still shows the value a tick here
 *  started from (its own update not yet arrived), that value plus what this screen has added since. Shared by his page and the board. */
const ahead: Record<string, { from: number; to: number; at: number }> = {};
/** (batch 16) a record stands only for the few seconds Home Assistant takes to answer: later, a balance that has come back to the same
 *  value (a spend, then the job's points) is Home Assistant's own, not an update still on its way */
const AHEAD_MS = 8000;
export const pointsNow = (id: string, ha: number): number => { const a = ahead[id]; return a && a.from === ha && Date.now() - a.at < AHEAD_MS ? a.to : ha; };
export const pointsAdded = (id: string, ha: number, to: number): void => { ahead[id] = { from: ha, to, at: Date.now() }; };
/** (batch 16, R-027) Would taking this tick back take his balance below zero? Then the points it paid have been spent, and an un-tick
 *  would mint them: the next tick pays again (the live points script floors at zero). One rule for his page and the morning board. */
export const untickSpent = (before: number, pts: number): boolean => pts > 0 && before - pts < 0;
/** What he is told when it is; spoken on a picture-mode page. */
export const SPENT_SAY = 'Those points are spent. Ask a parent.', SPENT_SAY_PIC = 'Those stars are spent. Ask a parent.';
