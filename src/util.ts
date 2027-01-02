import type { Hass } from './types';
import { DOWN_SAY, houseUp, onHouse } from './house';

/* ------------------------------------------------------------------ *
 * Shared helpers: chore lanes, time windows, change detection, sound, speech.
 * ------------------------------------------------------------------ */

export type Lane = 'routine' | 'job' | 'grow';
export type Slot = 'am' | 'after' | 'bed' | 'any';
export interface Chore { uid: string; summary: string; status: 'needs_action' | 'completed'; description?: string }
export interface ParsedChore extends Chore { lane: Lane; slot: Slot; pts: number; minutes: number; /** (batch 70) the day rule: `@days:mon,thu` (weekdays, 0 = Sunday), `@school`, `@weekly[:sat]` (the weekday it starts showing, Monday when none) */ days: number[]; school: boolean; weekly: number | null; /** shown done because it was paid this house week (its tick was reset at night) */ weekDone?: boolean; /** a picture chosen for this job: an emoji at the start of its name, or @icon:🦷 in its description */ pic?: string; /** @song: a timed job that plays music until its time is up */ song?: boolean; /** (batch 72) `@open`: never waits for the routine (a job that happens at a set moment: setting the table, the bins) */ open?: boolean; /** (batch 78) `@ask` (true): its tick always waits for a parent; `@noask` (false): never, a big job too; none: as his setting */ ask?: boolean }

const LEAD_PIC = /^\s*((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s+(?=\S)/u;
/** (batch 35, R-028) A job's "paid" mark on its own line, after a space: `@paid:YYYY-MM-DD`, written by `script.fh_tick` once its payment
 *  is confirmed and cleared whenever the script sets the job. It holds no "+" and is never the whole description. The day is the house's:
 *  it turns at 3 am, as the nightly reset does, so a tick after midnight still belongs to the evening before. Yesterday's mark, left by
 *  a nightly reset that knows nothing of it, never counts. */
export const DAY_TURNS_H = 3;
export const houseDay = (d = new Date()): string => ymd(new Date(d.getTime() - DAY_TURNS_H * 3_600_000));
export const unmarked = (d: string | null | undefined): string => String(d ?? '').replace(/\s*@paid:\S*/g, '').trim();
export const paidOn = (d: string | null | undefined): string => /@paid:(\d{4}-\d{2}-\d{2})/.exec(String(d ?? ''))?.[1] ?? '';
/** Description tokens: "+10 @job @after", "@routine @am", "@grow @bed". Untagged items with points are jobs. A bare number is its points
 *  (read without any paid mark). */
export const parseChore = (c: Chore): ParsedChore => {
  const d = unmarked(c.description);
  const m = /\+(\d+)/.exec(d) ?? /^(\d+)$/.exec(d.trim());
  const pts = m ? Number(m[1]) : 0;
  const lane: Lane = /@grow/.test(d) ? 'grow' : /@routine/.test(d) ? 'routine' : /@job/.test(d) || pts ? 'job' : 'routine';
  const slot: Slot = /@am/.test(d) ? 'am' : /@after/.test(d) ? 'after' : /@bed/.test(d) ? 'bed' : 'any';
  const mins = /(\d+)\s*min/i.exec(`${c.summary} ${d}`);
  const lead = LEAD_PIC.exec(c.summary), tagged = /@icon[:=]\s*(\S+)/.exec(d);
  const r = dayRule(d);
  // (batch 70) practice pays its points too (its +N); it still adds no marble to the jar (practice.ts' tickData)
  return { ...c, summary: lead ? c.summary.slice(lead[0].length) : c.summary, pic: tagged?.[1] ?? lead?.[1], song: /@song/.test(d), open: /(?:^|\s)@open(?=\s|$)/i.test(d), ask: askTag(d), lane, slot, pts, minutes: mins ? Number(mins[1]) : 0, ...r };
};

/** (batch 78) An item's own choice: `@ask` true, `@noask` false, neither undefined (`@noask` wins if both were typed). */
export const askTag = (d: string): boolean | undefined => /(?:^|\s)@noask(?=\s|$)/i.test(d) ? false : /(?:^|\s)@ask(?=\s|$)/i.test(d) ? true : undefined;

/* ---------------- (batch 70) day rules ---------------- */

export const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const dayOf = (w: string): number => WEEKDAYS.indexOf(w.slice(0, 3).toLowerCase() as typeof WEEKDAYS[number]);
/** Reads a description's day rule. `@weekly` wins over the others. `@days` and `@school` may stand together (0.39.27): those weekdays, and
 *  only when they are school days (music practice on Mondays and Wednesdays in term, not in the holidays). */
export const dayRule = (d: string): { days: number[]; school: boolean; weekly: number | null } => {
  // a tag stands on its own: at the start or after a space, and ends at a space or the end ("@school-run" and "k@school.wa…" are not tags)
  const w = /(?:^|\s)@weekly(?::([a-z]+))?(?=\s|$)/i.exec(d), ds = /(?:^|\s)@days:([a-z]+(?:\s*,\s*[a-z]+)*)(?=\s|$)/i.exec(d);
  // a weekday not understood reads as Monday, the week's first day (the rule then shows all week, never hides the job)
  const weekly = w ? (w[1] && dayOf(w[1]) >= 0 ? dayOf(w[1]) : 1) : null;
  const school = weekly === null && /(?:^|\s)@school(?=\s|$)/i.test(d);
  const days = weekly === null && ds ? [...new Set(ds[1].split(/\s*,\s*/).map(dayOf).filter((n) => n >= 0))].sort(byWeek) : [];
  return { weekly, school, days: days.length === 7 ? [] : days };
};
/** Monday first, Sunday last: the house's week. */
export const byWeek = (a: number, b: number): number => ((a + 6) % 7) - ((b + 6) % 7);
/** The tags for a rule, as a description carries them ("" for every day). */
export const ruleTags = (r: { days?: number[]; school?: boolean; weekly?: number | null }): string =>
  r.weekly !== null && r.weekly !== undefined ? (r.weekly === 1 ? '@weekly' : `@weekly:${WEEKDAYS[r.weekly]}`) : [r.days?.length && r.days.length < 7 ? `@days:${r.days.map((n) => WEEKDAYS[n]).join(',')}` : '', r.school ? '@school' : ''].filter(Boolean).join(' ');
/** The school calendar the day rules read: the card's terms and public holidays (set with its configuration). */
let schoolCal: { terms: [string, string][]; holidays: string[] } = { terms: [], holidays: [] };
export const setSchoolCal = (terms: [string, string][] | undefined, holidays: string[] | undefined): void => { schoolCal = { terms: terms ?? [], holidays: holidays ?? [] }; };
export const schoolCalKey = (): string => JSON.stringify(schoolCal);
/** The house's day as a date at noon (it turns at 3 am, as the nightly reset does). */
const houseDate = (d: Date): Date => { const [y, m, dd] = houseDay(d).split('-').map(Number); return new Date(y, m - 1, dd, 12); };
/** The first house day of the house week (Monday) as YYYY-MM-DD: the week turns on Monday at 3 am. */
export const houseWeek = (d = new Date()): string => { const h = houseDate(d); h.setDate(h.getDate() - ((h.getDay() + 6) % 7)); return ymd(h); };
/** Is this item for today? 'show', 'hide' (not his day, or `@off`), or 'done' (a weekly item paid this week, whatever its tick says). */
export const dueToday = (c: Pick<ParsedChore, 'days' | 'school' | 'weekly' | 'description'>, d = new Date()): 'show' | 'hide' | 'done' => {
  const h = houseDate(d), wd = h.getDay();
  // `@off`: kept on the list but shown on no day (a job a parent has stopped without deleting it)
  if (/(?:^|\s)@off(?=\s|$)/i.test(unmarked(c.description))) return 'hide';
  if (c.weekly !== null && c.weekly !== undefined) {
    const paid = paidOn(c.description);
    if (paid && paid >= houseWeek(d)) return 'done';
    // Monday is the week's first day: a rule from Saturday shows on Saturday and Sunday
    return (wd + 6) % 7 >= (c.weekly + 6) % 7 ? 'show' : 'hide';
  }
  if (c.school && !isSchoolDay(h, schoolCal.terms, schoolCal.holidays)) return 'hide';
  if (c.days?.length) return c.days.includes(wd) ? 'show' : 'hide'; // with `@school` too: his days, on school days only
  return 'show';
};
/** A child's list as it stands today: items not for today left out, weekly items done this week shown as done. */
export const todayList = <T extends ParsedChore>(cs: T[], d = new Date()): T[] => cs.flatMap((c) => { const v = dueToday(c, d); return v === 'hide' ? [] : v === 'done' && c.status !== 'completed' ? [{ ...c, status: 'completed' as const, weekDone: true }] : [c]; });

export const hm = (s: string | undefined): number => { const [h, m] = String(s ?? '').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const minsNow = (d = new Date()): number => d.getHours() * 60 + d.getMinutes();

/** Current part of the day for a child, given their bedtime ("19:30"). */
export const daySlot = (bedtime = '20:00', d = new Date()): Slot => {
  const n = minsNow(d);
  if (n < 12 * 60) return 'am';
  if (n >= hm(bedtime) - 60) return 'bed';
  return 'after';
};
/** Fri and Sat nights get an extra half hour, or whatever the family has set (the card's `bedtime_weekend_extra`). */
let weekendExtra = 30;
export const setWeekendExtra = (mins: number | undefined): void => { weekendExtra = Number.isFinite(mins) ? Math.max(0, Math.min(180, Number(mins))) : 30; };
export const bedtimeFor = (base: string | undefined, d = new Date()): string => {
  const b = hm(base ?? '20:00') + ([5, 6].includes(d.getDay()) ? weekendExtra : 0);
  return `${Math.floor(b / 60)}:${String(b % 60).padStart(2, '0')}`;
};
export const windDown = (bedtime: string | undefined, d = new Date()): boolean => {
  const n = minsNow(d), b = hm(bedtimeFor(bedtime, d));
  return n >= b - 60 || n < 5 * 60;
};

/** Did any of these entities change between two hass objects? */
export const changed = (a: Hass | undefined, b: Hass | undefined, ids: Iterable<string>): boolean => {
  if (!a || !b) return true;
  for (const id of ids) if (a.states[id] !== b.states[id]) return true;
  return false;
};

/** Shortest label that tells each name apart: "W", "H", and "Ju" / "Ja" when two start alike. */
export const shortNames = (names: string[]): Record<string, string> => {
  const out: Record<string, string> = {}, uniq = [...new Set(names.filter(Boolean))];
  for (const n of uniq) {
    let len = 1;
    while (len < Math.min(3, n.length) && uniq.some((o) => o !== n && o.slice(0, len).toLowerCase() === n.slice(0, len).toLowerCase())) len++;
    out[n] = n[0].toUpperCase() + n.slice(1, len).toLowerCase();
  }
  return out;
};

/* ---------------- fitting the screen ---------------- */

/** How the panel is arranged: wide (landscape tablets and wall displays), tall (portrait tablets), phone. */
export type Shape = 'wide' | 'tall' | 'phone';
let shape: Shape = 'wide';
const shapeSubs = new Set<() => void>();
export const getShape = (): Shape => shape;
export const setShape = (s: Shape): void => { if (s !== shape) { shape = s; shapeSubs.forEach((f) => f()); } };
/** How much narrower than the design canvas a tablet is: 0 (wide enough), 1 (under 1240 px), 2 (under 1100 px), 3 (under 900 px). Components carry data-n1…data-n3, cumulatively. */
let narrow = 0;
export const getNarrow = (): number => narrow;
export const setNarrow = (n: number): void => { if (n !== narrow) { narrow = n; shapeSubs.forEach((f) => f()); } };
export const onShape = (f: () => void): (() => void) => { shapeSubs.add(f); return () => shapeSubs.delete(f); };

/**
 * Tightens a box in steps until its contents fit: data-fit="1", "2", "3". What each step means is up to the
 * box's own CSS (smaller rows, then a second column…). Only if the last step still overflows does it scroll.
 */
export const fitBox = (el: Element, max = 3): void => {
  const e = el as HTMLElement;
  e.removeAttribute('data-fit');
  for (let i = 1; i <= max && (e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2); i++) e.setAttribute('data-fit', String(i));
};
/** Runs fitBox on every [data-fits] box (and refreshes scroll cues) after each render and whenever the component is resized. */
export class FitController {
  private _ro?: ResizeObserver;
  constructor(private host: HTMLElement & { addController(c: unknown): void; renderRoot: ParentNode }) { host.addController(this); }
  hostConnected(): void { if (typeof ResizeObserver !== 'undefined') { this._ro = new ResizeObserver(() => this.run()); this._ro.observe(this.host); } }
  hostDisconnected(): void { this._ro?.disconnect(); }
  hostUpdated(): void { this.run(); }
  run(): void {
    const root = this.host.renderRoot;
    if (!root?.querySelectorAll) return;
    root.querySelectorAll('[data-fits]').forEach((e) => fitBox(e));
    root.querySelectorAll('.scrolly').forEach(scrollCue);
  }
}

/** Marks a scrolling box with data-more while there is more below, so it can fade its bottom edge. */
export const scrollCue = (x: Event | Element): void => {
  const el = (x instanceof Event ? x.currentTarget : x) as HTMLElement | null;
  if (el) el.toggleAttribute('data-more', el.scrollHeight - el.scrollTop - el.clientHeight > 6);
};

export const pinOk = (pin: unknown, typed: string): boolean => pin !== undefined && pin !== null && String(pin) === typed;

/** WA-style school-day check from configured terms and public holidays. */
export const ymd = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const isSchoolDay = (d: Date, terms: [string, string][] = [], holidays: string[] = []): boolean => {
  const day = d.getDay(); if (day === 0 || day === 6) return false;
  const s = ymd(d);
  if (holidays.includes(s)) return false;
  return !terms.length || terms.some(([a, b]) => s >= a && s <= b);
};

export const isQuiet = (d = new Date(), start = '19:30', end = '07:00'): boolean => {
  const n = minsNow(d), a = hm(start), b = hm(end);
  return a <= b ? n >= a && n < b : n >= a || n < b;
};
/**
 * "After bedtime": the one test for everything that is a parent's call at night (Ask, music in the whole house, calling a room).
 * True in the household's quiet hours, and from any child's bedtime until the quiet hours end (never before 5 am).
 */
export const afterBedtime = (kids: { bedtime?: string }[] = [], quiet: { start?: string; end?: string } = {}, d = new Date()): boolean => {
  const n = minsNow(d), wake = Math.max(5 * 60, hm(quiet.end ?? '06:30'));
  return isQuiet(d, quiet.start ?? '20:00', quiet.end ?? '06:30') || kids.some((k) => n >= hm(bedtimeFor(k.bedtime, d)) || n < wake);
};

/* ---------------- sound: the palettes live in sound.ts; this keeps the old imports working ---------------- */
import { isMuted } from './sound';
import { houseVoice, voiceAllowed, voiceSpent, voiceUrl } from './voice';
export { sfx, sfxAsked, setVolume, setMuted, setSounds, setSoundLook, setSoundTheme, setSampleSource, type Sfx } from './sound';

/* ---------------- speech: the house voice when one is set (voice.ts), otherwise the screen's own, Australian English where available ---------------- */
let voice: SpeechSynthesisVoice | null | undefined;
/** `by` is the read-aloud button that was pressed: it shows that it is speaking (data-speaking) until the words end or something else is read. */
let speaker: Element | null = null;
let saying = 0, sound: HTMLAudioElement | null = null;
const stopSound = (): void => { try { sound?.pause(); } catch { /* not playing */ } sound = null; };
/** A voice's language, written one way ('en_AU' on some systems, 'en-AU' on others). */
const langOf = (v: SpeechSynthesisVoice): string => String(v.lang || '').replace('_', '-').toLowerCase();
/** The best voice among `vs`: Australian English, then British, then New Zealand, then any other English but American, and an
 *  American voice only when the screen has no other English at all (the health sheet says so). */
export const pickVoice = (vs: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null => vs.find((v) => langOf(v) === 'en-au') ?? vs.find((v) => langOf(v).startsWith('en-gb'))
  ?? vs.find((v) => langOf(v) === 'en-nz') ?? vs.find((v) => /^en(-|$)/.test(langOf(v)) && !langOf(v).startsWith('en-us')) ?? vs.find((v) => /^en(-|$)/.test(langOf(v))) ?? null;
/** What kind of English a voice speaks, for people: Australian, British, American, or just English. */
export const accentOf = (lang: string): string => { const l = lang.replace('_', '-').toLowerCase(); return l === 'en-au' ? 'Australian' : l.startsWith('en-gb') ? 'British' : l === 'en-nz' ? 'New Zealand' : l.startsWith('en-us') ? 'American' : l.startsWith('en') ? 'English' : lang; };
// a browser loads its voices in stages (its own first, the internet's later, or none until asked): choose again whenever the list
// changes, so an early pick from a part of the list is never kept for good
try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.addEventListener('voiceschanged', () => { voice = undefined; }); } catch { /* speech unavailable */ }
/** The voice this screen falls back to, as it would choose it now: null when the screen has no English voice of its own, undefined when it cannot speak at all. */
export const ownVoice = (): { name: string; lang: string; local: boolean } | null | undefined => {
  try { if (typeof speechSynthesis === 'undefined') return undefined; const v = pickVoice(speechSynthesis.getVoices()); return v ? { name: v.name, lang: v.lang, local: v.localService !== false } : null; } catch { return undefined; }
};
/** The screen's own voice: what everything falls back to. Some of a browser's voices are made on the internet (Edge's natural
 *  voices, Chrome's Google voices): when one of those fails, the words are said again in a voice that lives on the screen. */
const sayOwn = (text: string, by?: Element | null, local = false, done?: () => void): void => {
  if (!('speechSynthesis' in window)) { if (speaker === by) { by?.removeAttribute('data-speaking'); speaker = null; } done?.(); return; }
  try {
    if (voice === undefined) {
      const vs = speechSynthesis.getVoices();
      voice = pickVoice(vs);
      if (!vs.length) voice = undefined;
    }
    // `local`: only a voice that lives on the screen (Home Assistant away, or an internet voice that failed); with none in English, the best there is
    const v = local && voice && voice.localService === false ? pickVoice(speechSynthesis.getVoices().filter((x) => x.localService !== false)) ?? voice : voice;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (v) u.voice = v;
    u.lang = v?.lang ?? 'en-AU'; u.rate = 0.95; u.pitch = 1.1;
    const end = (): void => { if (by && speaker === by) { by.removeAttribute('data-speaking'); speaker = null; } done?.(); };
    let again = false;
    // a voice from the internet that cannot be reached fails at once ('network', 'synthesis-failed'): once, in a voice on the screen
    u.onerror = (e: SpeechSynthesisErrorEvent) => { if (!local && !again && v && v.localService === false && e.error !== 'interrupted' && e.error !== 'canceled') { again = true; heard('on-screen'); sayOwn(text, by, true, done); } else end(); };
    u.onend = end;
    if (by) { speaker = by; by.setAttribute('data-speaking', ''); window.setTimeout(end, saidFor(text)); }
    heard(v && v.localService === false ? 'internet' : 'on-screen', v?.name);
    speechSynthesis.speak(u);
  } catch { done?.(); /* speech unavailable */ }
};
/** How long a line counts as being said, from when it was handed over: the voice does not reliably report its end. */
const saidFor = (text: string): number => Math.max(4000, text.length * 110);
/** One line handed to a voice (the kept log the tests read; nothing in it is played). `path`: `house` (Home Assistant's sound),
 *  `internet` or `on-screen` (the screen's own voices), `repeat` (refused: the same line was being said), `muted`. */
export interface SaidLine { at: number; text: string; path: 'house' | 'internet' | 'on-screen' | 'repeat' | 'muted'; voice?: string; touch: boolean; cut: boolean; end?: number }
const said: SaidLine[] = [];
try { (globalThis as { __fhSaid?: SaidLine[] }).__fhSaid = said; } catch { /* no window */ }
/** The kept log of what was handed to a voice, newest last (at most 200 lines). */
export const saidLog = (): readonly SaidLine[] => said;
let line: SaidLine | null = null, lineUntil = 0;
let touchedAt = -Infinity;
try { for (const ev of ['pointerdown', 'keydown'] as const) globalThis.addEventListener?.(ev, () => { touchedAt = Date.now(); }, { capture: true, passive: true }); } catch { /* no window */ }
const keep = (l: SaidLine): SaidLine => { said.push(l); if (said.length > 200) said.splice(0, said.length - 200); return l; };
/** The voice that is speaking the current line (its path changes when it falls back). */
const heard = (path: SaidLine['path'], voice?: string): void => { if (line) { line.path = path; if (voice) line.voice = voice; } };
const beingSaid = (now: number): boolean => !!line && line.end === undefined && now < lineUntil;
/**
 * Says something aloud on this screen. With a house voice set it is spoken in that voice, through Home Assistant; if that
 * voice is over its daily allowance, slow or failing, the screen's own voice says it instead, so nothing is ever left unsaid.
 * While Home Assistant is known to be away it is not asked: the best voice that lives on the screen says it at once (batch 14a).
 * A line that is being said is not started again by another tap, and the same line is not said twice within 3 seconds; a line
 * counts as being said for at most `saidFor()` from when it was handed over, whatever the voice reports.
 */
export const say = (said: string, by?: Element | null): void => {
  // (batch 41, R-057) a voice is never handed a picture: emoji are taken out here, whoever calls, and the spaces they leave closed up
  const text = noEmoji(said); if (!text) return;
  const now = Date.now(), touch = now - touchedAt < 1000;
  // (a line nobody tapped for, such as a second child's tick on the board, is held back only while it is still being said)
  if (line && line.text === text && (beingSaid(now) || (touch && now - line.at < 3000))) {
    // a repeat: the control still shows that the press was taken
    keep({ at: now, text, path: 'repeat', touch, cut: false });
    if (by && speaker !== by) { by.setAttribute('data-speaking', ''); window.setTimeout(() => { if (speaker !== by) by.removeAttribute('data-speaking'); }, beingSaid(now) ? Math.max(300, lineUntil - now) : 300); }
    return;
  }
  if (line && beingSaid(now)) { line.cut = true; line.end = now; }
  speaker?.removeAttribute('data-speaking'); speaker = null;
  const n = ++saying; stopSound();
  if (isMuted()) { keep({ at: now, text, path: 'muted', touch, cut: false }); line = null; return; }
  const mine = keep({ at: now, text, path: 'on-screen', touch, cut: false });
  line = mine; lineUntil = now + saidFor(text);
  const over = (): void => { if (mine.end === undefined) mine.end = Date.now(); };
  if (!houseUp()) { sayOwn(text, by, true, over); return; }
  if (!houseVoice() || !voiceAllowed(text)) { sayOwn(text, by, false, over); return; }
  heard('house'); lineUntil = now + 6000 + saidFor(text);
  try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch { /* speech unavailable */ }
  if (by) { speaker = by; by.setAttribute('data-speaking', ''); }
  const end = (): void => { if (by && speaker === by) { by.removeAttribute('data-speaking'); speaker = null; } over(); };
  const own = (): void => { if (n !== saying) return; sound = null; lineUntil = Date.now() + saidFor(text); sayOwn(text, by, !houseUp(), over); };
  void voiceUrl(text, houseVoice(), 6000).then((u) => {
    if (n !== saying) return;
    if (!u.url) { own(); return; }
    try {
      const a = new Audio(u.url); sound = a;
      a.addEventListener('playing', () => { voiceSpent(text); if (n === saying) lineUntil = Date.now() + saidFor(text); }, { once: true });
      a.addEventListener('ended', () => { if (sound === a) { sound = null; end(); } });
      a.addEventListener('error', () => { if (sound === a) own(); });
      a.play().catch(() => { if (sound === a) own(); });
    } catch { own(); }
  });
};

/** (batch 41, R-057) the words of a line without its pictures: emoji (with their joiners and variation marks) out, spaces closed up */
export const noEmoji = (t: string): string => t.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u200D\uFE0F\u20E3]/gu, '').replace(/\s+([.,!?…:;])/g, '$1').replace(/\s{2,}/g, ' ').trim();
/** What a picture-mode child hears when something fails: one short line that ends on what he can do (batch 14a). Spoken only on
 *  his page; the printed words are batch 31's. */
export const FAIL_SAY = {
  away: 'That didn’t work. Try again soon, or ask a parent.',
  save: 'That didn’t work. Try again, or ask a parent.',
  spend: 'That didn’t work. Your stars are safe. Ask a parent.',
  send: 'That didn’t send. Ask a parent.',
  // (batch 31, the break-it review) a call given up may still land: said without an outcome; a tick that saved without its stars;
  // a Studio with nowhere to keep his look
  slow: 'I’m not sure that worked. Ask a parent.',
  points: 'That worked, but your stars may not have. Ask a parent.',
  setup: 'I can’t keep your look yet. Ask a parent.',
  // (batch 34, R-030) an Undo of a spend that did not go through; one that cannot be undone now (handed over, or undone on another screen)
  undo: 'That didn’t undo. Ask a parent.',
  gone: 'That can’t be undone now. Ask a parent.',
} as const;
/** Speak a failure on a picture-mode child's page (and his Studio); nothing on a reader's. While Home Assistant is away a save or a
 *  send says so; the others keep their own lines (a spend says his stars are safe; a call given up claims nothing). */
export const sayFailed = (kind: keyof typeof FAIL_SAY, picMode: boolean): void => { if (picMode) say((kind === 'save' || kind === 'send') && !houseUp() ? FAIL_SAY.away : FAIL_SAY[kind]); };
/** (batch 31, R-135) The card's reading time for a line of words, on every page: 450 ms a word, never under 4.5 seconds. */
export const READ_FLOOR_MS = 4500;
/** (batch 55; the plan's rule "a way back lasts") a line that offers an Undo stays at least this long */
export const UNDO_SHOW_MS = 8000;
export const READ_WORD_MS = 450;
export const readMs = (m: string): number => Math.max(READ_FLOOR_MS, m.trim().split(/\s+/).length * READ_WORD_MS);
const lineTimers = new WeakMap<object, number>();
/** (batch 31) A page's one line of words, on the card's reading time: `put` shows it now and clears it when it has been read
 *  ('' clears it at once). The pages hold no timer of their own for it. */
export const showLine = (host: object, put: (m: string) => void, m: string, ms = readMs(m)): void => {
  window.clearTimeout(lineTimers.get(host)); lineTimers.delete(host); put(m);
  if (m) lineTimers.set(host, window.setTimeout(() => { lineTimers.delete(host); put(''); }, ms));
};
/** (batch 31, R-135) What a failure shows, on a child's page, in his Studio and in Doodle: a key, never the page's own sentence.
 *  Each says what did not happen and what to do. Spoken (picture mode only) as FAIL_SAY above: a tick is said as a save.
 *  The break-it review's keys: `slow`, a call given up after SLOW_MS, which may still land, so it claims no outcome and does not invite
 *  a second spend; `points`, a tick that saved whose points may not have, which does not invite a second tick; `setup`, the Studio with
 *  no helper to keep a look in (the helper's name is for a parent, in the console, never on a child's screen); `full` and `down`,
 *  Doodle's own two (its fridge on this panel is full; a parent's take-down that Home Assistant refused), never spoken. */
export const FAIL_SHOW = {
  save: 'That didn’t save. Try again.',
  tick: 'That tick didn’t save, so it is not ticked.',
  spend: 'That didn’t go through. No points were spent.',
  send: 'That didn’t send. Try again, or ask a parent.',
  slow: 'Not sure that went through. Look again in a minute.',
  points: 'That saved, but the points may not have. Ask a parent.',
  setup: 'Looks can’t be saved here yet. Ask a parent.',
  full: 'The fridge is full. Clear a few doodles first.',
  down: 'Some drawings could not be taken down. Sign in to Home Assistant as an administrator and try again.',
  undo: 'That didn’t undo. Ask a parent.',
  gone: 'That can’t be undone now. Ask a parent.',
} as const;
/** In picture mode his points are stars. */
const FAIL_SHOW_PIC: Partial<Record<keyof typeof FAIL_SHOW, string>> = {
  spend: 'That didn’t go through. No stars were spent.',
  points: 'That saved, but the stars may not have. Ask a parent.',
};
/** (batch 35, R-028) A wait, not a failure: a tick with no answer after SLOW_MS. The page reads the job and the points again before it
 *  says either way (practice.ts, `tickAndPay`). Spoken on a picture-mode page as its own short line. */
export const CHECKING_SHOW = 'Not sure that went through. Checking…';
export const CHECKING_SAY = 'Just a moment. I’m checking.';
/** `away`: Home Assistant is not answering, so nothing was tried; it shows the card's own words for that (house.ts). */
export type FailKey = keyof typeof FAIL_SHOW | 'away';
export const failShown = (k: FailKey, picMode = false): string => k === 'away' ? SLOW_SAY : (picMode && FAIL_SHOW_PIC[k]) || FAIL_SHOW[k];
/** Show a failure on a page's line (and, `speak` unless false, say it on a picture-mode page). Returns the sentence shown. */
export const failLine = (host: object, put: (m: string) => void, k: FailKey, picMode: boolean, speak = true): string => {
  const m = failShown(k, picMode); showLine(host, put, m);
  const as = k === 'tick' ? 'save' : k;
  if (speak && as in FAIL_SAY) sayFailed(as as keyof typeof FAIL_SAY, picMode);
  return m;
};
/** (batch 31, the break-it review) A tap that closed a toast: the rest of a double tap, within TOAST_SWALLOW_MS, is swallowed, so it
 *  never presses what was under the toast. `root`: the shadow root the toast is drawn in. */
export const TOAST_SWALLOW_MS = 400;
const shutAt = new WeakMap<EventTarget, number>();
export const toastShut = (root: EventTarget): void => {
  if (!shutAt.has(root)) for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']) root.addEventListener(t, (e) => { if (Date.now() - (shutAt.get(root) ?? -Infinity) < TOAST_SWALLOW_MS) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); } }, true);
  shutAt.set(root, Date.now());
};
/** (batch 14b, R-053) What a picture-mode child hears when one of his jobs is ticked, on his own page and on the morning board alike.
 *  The end of his block is joined to the tick's line: two lines handed together cut each other off before a word was heard.
 *  Wind-down keeps calm: no star there. */
export const ALL_DONE_SAY: Record<Exclude<Slot, 'any'>, (name: string) => string> = {
  am: (n) => `You did your whole morning, ${n}!`,
  after: (n) => `All done, ${n}!`,
  bed: (n) => `All ready for bed, ${n}. Sleep well!`,
};
/** (batch 41, R-058) `star` is what the tick really added (`starsAdded()` in rewards.ts): a whole star more, exactly half a star that
 *  completes none, or nothing to say (a part of a star, no points, or wind-down) */
export const doneSay = (job: string, star: 'whole' | 'half' | '', end?: Exclude<Slot, 'any'> | null, name = ''): string =>
  [`${job.trim()}. Done!`, star === 'whole' ? 'Here’s a star!' : star === 'half' ? 'Half a star!' : '', end ? ALL_DONE_SAY[end](name) : ''].filter(Boolean).join(' ');
/** A job that goes to a parent's phone (his page and the board): what he hears once the ask is sent, or when no phone took it. */
export const askedSay = (job: string, sent: boolean): string => sent ? `${job.trim()}. I have asked a parent to check.` : 'Find a parent.';
/** (batch 14b, R-038's default part) His tap on the family jar: no count, and no promise of a marble (question 16a is unanswered). */
export const JAR_SAY = 'This is the family jar. When it is full, we all get the treat.';
/** (batch 72) a picture-mode child's tap on a job that waits for his routine */
export const FIRST_SAY = 'First, your routine. Then jobs!';
/** (batch 72) a reading child's line over his practice and jobs while this part of the day's routine has steps left */
export const firstWords = (n: number): string => `First your routine: ${n} to go`;

/** Stops whatever `say` is reading out. */
export const hush = (): void => { if (line && beingSaid(Date.now())) { line.cut = true; line.end = Date.now(); } line = null; saying++; stopSound(); speaker?.removeAttribute('data-speaking'); speaker = null; try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch { /* speech unavailable */ } };

/** Read a JSON panel message from input_text.fh_panel_message. */
export interface PanelMsg { t: string; ttl?: number; ts?: number; alarm?: number; parent?: number }
export const panelMsg = (hass: Hass | undefined): PanelMsg | null => {
  const s = hass?.states['input_text.fh_panel_message']?.state;
  if (!s || !s.startsWith('{')) return null;
  try {
    const m = JSON.parse(s) as PanelMsg;
    if (m.ts && m.ttl && Date.now() / 1000 > m.ts + m.ttl) return null;
    return m;
  } catch { return null; }
};

/* ---------------- per-child settings: card config sets the defaults, a parent can change them on the panel ---------------- */
export interface KidPrefs {
  /** 'panel' follows whatever the panel is set to */
  look: string;
  font: 'print' | 'hand';
  calm: boolean;
  sound: 'full' | 'soft' | 'off';
  /** one job at a time: Now / Next / Later */
  focus: boolean;
}
const prefKey = (name: string): string => `family-hub-kid-${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
export const kidPrefs = (k: { name: string; mode?: string; look_id?: string; font?: 'print' | 'hand'; calm?: boolean; sound_level?: 'full' | 'soft' | 'off'; focus?: boolean }): KidPrefs => {
  const base: KidPrefs = { look: k.look_id ?? 'panel', font: k.font ?? 'print', calm: k.calm ?? false, sound: k.sound_level ?? 'full', focus: k.focus ?? k.mode === 'picture' };
  try { return { ...base, ...(JSON.parse(localStorage.getItem(prefKey(k.name)) || '{}') as Partial<KidPrefs>) }; } catch { return base; }
};
export const saveKidPrefs = (name: string, patch: Partial<KidPrefs>): void => {
  try { localStorage.setItem(prefKey(name), JSON.stringify({ ...(JSON.parse(localStorage.getItem(prefKey(name)) || '{}') as Partial<KidPrefs>), ...patch })); } catch { /* storage unavailable */ }
};

// ---------- motion and feedback helpers ----------
const lingering = new WeakMap<object, Record<string, { last: unknown; until: number }>>();
/** Lets something fade out before it leaves: while `v` is set it is returned as is; for `ms` after it clears, the last value
 *  is returned with `true` (render it with data-closing), then the host renders again without it. Call it from render(). */
export function linger<T>(host: { requestUpdate(): void }, key: string, v: T, ms = 160): [T, boolean] {
  const m = lingering.get(host) ?? {}; lingering.set(host, m);
  const e = m[key] ?? (m[key] = { last: v, until: 0 });
  if (v) { e.last = v; e.until = 0; return [v, false]; }
  if (!e.last) return [v, false];
  if (!e.until) { e.until = Date.now() + ms; window.setTimeout(() => { if (e.until) { e.last = v; e.until = 0; host.requestUpdate(); } }, ms); }
  return [e.last as T, true];
}
/** A call that Home Assistant never answers is given up after twelve seconds, so nothing on the panel waits for ever. */
export const SLOW_MS = 12_000;
/** The words for a call that was given up (SlowError). While Home Assistant cannot be reached at all they say that instead (house.ts):
 *  an exported `let`, so every page that shows it reads the words of the moment. */
export let SLOW_SAY = 'Home Assistant is slow. Try again.';
const SLOW_WORDS = SLOW_SAY;
onHouse((isUp) => { SLOW_SAY = isUp ? SLOW_WORDS : DOWN_SAY; });
export class SlowError extends Error {}
/** A call that failed while the house was not answering is reported as one given up (so the page says why), never as refused. */
export const inTime = <T>(p: Promise<T> | T, ms = SLOW_MS): Promise<T> => new Promise<T>((yes, no) => { const t = window.setTimeout(() => no(new SlowError('no answer')), ms); Promise.resolve(p).then((v) => { clearTimeout(t); yes(v); }, (e) => { clearTimeout(t); no(houseUp() ? e : new SlowError('Home Assistant is not answering')); }); });
let slowLast = false;
/** True when the `watched` call that has just resolved false gave up waiting (rather than being refused). */
export const wasSlow = (): boolean => slowLast;
/** One call to Home Assistant from a control: after 250 ms without an answer the control shows it is waiting (data-busy, aria-busy)
 *  until the answer comes. Resolves true when the call worked and false when it did not; it never throws, and never shows the error's own words. */
export async function watched(el: Element | null | undefined, p: Promise<unknown> | undefined): Promise<boolean> {
  const t = el ? window.setTimeout(() => { el.setAttribute('data-busy', ''); el.setAttribute('aria-busy', 'true'); }, 250) : 0;
  try { if (!p) throw new Error('not connected'); await inTime(p); slowLast = false; return true; } catch (e) { slowLast = e instanceof SlowError; return false; }
  finally { clearTimeout(t); el?.removeAttribute('data-busy'); el?.removeAttribute('aria-busy'); }
}
/** (batch 12) The rule for a job just ticked, shared by a child's page and the morning board.
 *  TICK_HOLD_MS: a picture-mode child's ticked job stays in the Now place this long (the board: on his card).
 *  TICK_SETTLE_MS: the Now card is deaf this long after a tick, and a picture-mode child's next job listens only once
 *  the Now place has gone this long with no press (each press dropped before then starts it again). */
export const TICK_HOLD_MS = 5000, TICK_SETTLE_MS = 1500;
/** (batch 13, R-051) The youngest's reach line on the wall: a y on a 1080-high wall panel, his shoulder height less the height of
 *  the screen's bottom edge (on a step, if he uses one). What he must press goes below it. Not a keep-out line: his stretched arm
 *  reaches the whole screen. UNMEASURED: 540 is the plan's default until the owner's measurement (question 19) changes this number.
 *  NOW_TALL and NOW_MIN are the Now card's height on the wall, in screen pixels: as tall as the room under the line allows, up to
 *  NOW_TALL, and never under NOW_MIN (41 mm). */
export const REACH_Y = 540, REACH_OF = 1080, NOW_TALL = 275, NOW_MIN = 150;
/** The reach line on this screen, in screen pixels from the top (the wall's line, scaled to this screen's height). */
export const reachLine = (): number => (window.innerHeight * REACH_Y) / REACH_OF;
/** A motion token of the panel in milliseconds (--m-1 … --m-5), and whether things may travel (calm mode and reduce-motion say no). */
export const motion = (el: Element, token = '--m-3'): { ms: number; travel: boolean } => {
  const cs = getComputedStyle(el), raw = cs.getPropertyValue(token).trim(), n = parseFloat(raw) || 0;
  return { ms: /ms$/.test(raw) ? n : n * 1000, travel: cs.getPropertyValue('--m-d').trim() !== '0' && !matchMedia('(prefers-reduced-motion: reduce)').matches };
};
/** Where the keyed children of a list are now, to hand to `flip` after the next render. */
export const places = (root: ParentNode, sel: string): Map<string, DOMRect> => new Map([...root.querySelectorAll<HTMLElement>(sel)].map((e) => [e.dataset.key ?? '', e.getBoundingClientRect()]));
/** Rows that changed place since `before` travel there over --m-3 instead of jumping (nothing moves in calm mode). */
export const flip = (root: ParentNode, sel: string, before: Map<string, DOMRect>): void => {
  for (const e of root.querySelectorAll<HTMLElement>(sel)) {
    const was = before.get(e.dataset.key ?? ''); if (!was) continue;
    const now = e.getBoundingClientRect(), dx = was.left - now.left, dy = was.top - now.top; if (Math.abs(dx) < 2 && Math.abs(dy) < 2) continue;
    const m = motion(e); if (!m.travel) continue;
    e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: m.ms, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
};

/** (W5, R-008) How often a daily medicine was recorded, from its date-and-time helper's history (oldest first; `s` is the stamp as Home
 *  Assistant writes it, `lu` when it changed, in seconds). The days counted are the whole days before today that the history reaches,
 *  at most `span`. A day counts when the last change made that day left a stamp of that same day: a record taken back does not count,
 *  and a helper never set (midnight) is not a record. */
export const medDays = (rows: { s?: string; lu?: number }[], now: Date, span = 12): { on: number; of: number } => {
  const key = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const first = rows[0]?.lu; if (!rows.length || !first) return { on: 0, of: 0 };
  const rec = new Map<string, boolean>();
  // a row that is not a stamp (the helper unavailable for a moment) says nothing about the day
  for (const r of rows) { const st = r.s ?? ''; if (!r.lu || !/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(st)) continue; const day = key(new Date(r.lu * 1000)); rec.set(day, st.slice(0, 10) === day && !st.endsWith(' 00:00:00')); }
  let on = 0, of = 0;
  for (let n = 1; n <= span; n++) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - n); if (d.getTime() / 1000 < first - 1) break; of++; if (rec.get(key(d))) on++; }
  return { on, of };
};
