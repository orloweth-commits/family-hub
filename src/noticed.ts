import type { Hass } from './types';

/* ------------------------------------------------------------------ *
 * "I noticed" (F3, the parents' loop): praise from a person, not from
 * the machine. A parent leaves a short note; it waits on the child's
 * page until he taps Thanks, then folds to one quiet line.
 *
 *   a parent writes    his page's settings (behind the PIN), "Leave a note": one tap on a ready line, or a few words
 *   it is kept         one line on the asks list (approve.ts), `note {…}`: no new list, and nothing Home Assistant runs
 *                      reads it (the bell, the digest and the approvals automation only read lines that start `ask `)
 *   the child sees it  a card over his page on a later visit (batch 16, R-033: never on the visit that wrote it, never on a parent's own
 *                      screen); Later or a tap outside keeps it for the next visit; Thanks marks the line seen in its own text, and the
 *                      card folds to one quiet line, "A parent noticed: …", until the end of the next day, when the line is taken off
 *
 * A note gives no points and counts nothing.
 * ------------------------------------------------------------------ */

export const NOTE_PREFIX = 'note ';
export const NOTE_MAX = 140;
/** One note. `id` always starts with a letter, so Home Assistant never reads it as a number. */
export interface Note { v: 1; id: string; kid: string; who: string; text: string; t: number; uid?: string; seen?: number }
/** (batch 16, R-033) the quiet line a note folds to once he has said thanks */
export const NOTE_FOLD = 'A parent noticed:';
/* Notes written on this screen wait until it has gone home or locked: the parent who wrote one has walked away by then. Kept for the page's life only. */
const HELD = new Set<string>();
export const noteHeld = (id: string): boolean => HELD.has(id);
export const releaseNotes = (): void => { HELD.clear(); };
/** (batch 33) an answer given on this screen (the bell) is held the same way: the parent who gave it is still standing here. */
export const holdNote = (id: string): void => { HELD.add(id); };
/* What this screen has already spoken, once for each note (rule 6): kept across the child's page being made afresh. */
const SAID = new Set<string>();
export const noteSaidHere = (id: string): boolean => { if (SAID.has(id)) return true; SAID.add(id); return false; };
/** Midnight at the start of the day before today: a note seen before it is taken off the list (the end of the next day has passed). */
export const foldUntil = (now = Date.now()): number => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 1); return d.getTime(); };
/** Ready lines: what was seen, not a mark out of ten. A parent's own words do more; these are for one tap. */
export const NOTICED: string[] = [
  'I noticed you got ready without being asked.',
  'I noticed how hard you tried today.',
  'I noticed you helped without being asked.',
  'I noticed you kept going when it was hard.',
  'I noticed how kind you were to your brother.',
  'Thank you for your help today.'
];
export const noteClean = (text: string): string => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);
export const noteParse = (description: string | null | undefined): Note | null => {
  const m = /^note (\{.*\})\s*$/s.exec(String(description ?? ''));
  if (!m) return null;
  try { const n = JSON.parse(m[1]) as Note; return n && n.v === 1 && typeof n.id === 'string' && typeof n.kid === 'string' && typeof n.text === 'string' && !!noteClean(n.text) ? { ...n, text: noteClean(n.text) } : null; } catch { return null; }
};
/** Notes can be kept: the list is there. (It is made with "Approve from a phone"; notes need no phone.) */
export const notesReady = (hass: Hass | undefined, list: string | undefined): boolean => !!list && !!hass?.states[list];
/** A parent leaves a note for one child. Resolves to false when there was nothing to say. */
export const leaveNote = async (hass: Hass, list: string, kid: { slug: string; name: string }, text: string): Promise<boolean> => {
  const t = noteClean(text); if (!t) return false;
  const n: Note = { v: 1, id: 'n' + Math.random().toString(36).slice(2, 8).padEnd(6, '0'), kid: kid.slug, who: kid.name, text: t, t: Date.now() };
  await hass.callService('todo', 'add_item', { item: `${kid.name}: a note from a parent`, description: NOTE_PREFIX + JSON.stringify(n) }, { entity_id: list });
  HELD.add(n.id);
  return true;
};
/** (batch 16, R-033) Thanks marks the line seen in its own text; the line stays, so every screen draws the quiet line from the list. */
export const seeNote = (hass: Hass, list: string, n: Note, at = Date.now()): Promise<unknown> => {
  const { uid, ...rec } = n;
  return hass.callService('todo', 'update_item', { item: uid, description: NOTE_PREFIX + JSON.stringify({ ...rec, seen: at }) }, { entity_id: list });
};
/** The notes for one child, oldest first (seen ones too: their `seen` says when). */
export const notesFor = async (hass: Hass, list: string, slug: string): Promise<Note[]> => {
  const res = await hass.callWS<{ items: { uid?: string; status: string; description?: string | null }[] }>({ type: 'todo/item/list', entity_id: list });
  const out: Note[] = [];
  const old = foldUntil();
  for (const i of res.items) {
    if (i.status !== 'needs_action') continue; const n = noteParse(i.description); if (!n || n.kid !== slug) continue;
    // seen before yesterday: the quiet line has had its day; the line is taken off the list
    if (n.seen && n.seen < old) { if (i.uid) hass.callService('todo', 'remove_item', { item: i.uid }, { entity_id: list }).catch(() => undefined); continue; }
    out.push({ ...n, uid: i.uid });
  }
  return out.sort((a, b) => a.t - b.t);
};
