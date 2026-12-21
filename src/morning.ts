import { askReady, newAskId, openAsks, sendAsk, waitWhy } from './approve';
import { LitElement, html, css, unsafeCSS, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { styles } from './styles';
import { LookController, getLook, lookArt } from './looks';
import { confetti, fxCss } from './fx';
import { avatarCss, decodeLook, renderAvatar } from './avatar';
import { addDays, fmtTime, sameDay, startOfDay, whenOn } from './dates';
import { pointsAdded, pointsNow, starsAdded, untickSpent, SPENT_SAY, SPENT_SAY_PIC } from './rewards';
import { isPrivate, kidEntities, slotVar, type BringRule, type CalEvent, type Hass, type KidConfig } from './types';
import { todayList, changed, FitController, hm, inTime, minsNow, parseChore, say, sayFailed, doneSay, askedSay, sfx, SlowError, SLOW_SAY, TICK_HOLD_MS, TICK_SETTLE_MS, CHECKING_SHOW, CHECKING_SAY, type Chore, type ParsedChore } from './util';
import { followList, houseUp } from './house';
import { allDoneSaid, keepAllDone, markTicked, paying, tickAndPay, TickRefused } from './practice';
import { picFor, UNDO_MS, UNDO_HOLD_MS } from './kid';
import { KID_SAY, kidRest, ownDevice } from './pin';
import { spark } from './sparks';
import { icon } from './icons';
import { BRING_HEAD, HAT_LINE, bringCss, bringTile, tileOf } from './bring';
import { tipOfThing } from './weather';

const DOW = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/** Is this event on that day? The planner's own rule, so an event that began yesterday and is still running (a camp) shows here too. */
const onDay = (ev: CalEvent, d: Date): boolean => { const s = startOfDay(d), e = addDays(s, 1); return ev.start < e && ev.end > s && !(ev.allDay && ev.end.getTime() === s.getTime()); };
const tickSvg = html`<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M5 12.500l4.500 4.500L19 7.500"></path></svg>`;
/** A job ticked on the board stays on its card, shown as done, for this long; a press on it is taken and dropped (batch 27, R-045: the way
 *  back is the Undo arrow in the column's head). In a picture-mode column the next job listens once its place has gone the second time with
 *  no press (batch 12's rule). The two are shared with a child's page. */
const HOLD_MS = TICK_HOLD_MS, QUIET_MS = TICK_SETTLE_MS;
/** (batch 27) the words of the board's way back, shown under the job and spoken in a picture-mode column */
export const HOLD_SAY = 'Hold to undo that.', ASK_SAY = 'Ask a parent to change that.';
/** when this browser ticked each job (`fh-ticks`, kept by `markTicked` in practice.ts and read by a child's page too) */
const readTicks = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem('fh-ticks') || '{}') as Record<string, number>; } catch { return {}; } };
const isAm = (c: ParsedChore): boolean => c.lane === 'routine' && c.slot === 'am';

/** A count of minutes in words, for the clock's spoken name. */
const minWords = (m: number): string => `${m} minute${m === 1 ? '' : 's'}`;
const NUM = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
/** A time of day in the words people say: "half past seven", "ten to eight". Other minutes are said plainly: "42 minutes past seven". */
export const clockWords = (mins: number): string => {
  const h = Math.floor(mins / 60) % 24, m = ((mins % 60) + 60) % 60, hr = NUM[h % 12], nx = NUM[(h + 1) % 12];
  if (m === 0) return `${hr} o’clock`;
  if (m === 15) return `quarter past ${hr}`; if (m === 30) return `half past ${hr}`; if (m === 45) return `quarter to ${nx}`;
  const W: Record<number, string> = { 5: 'five', 10: 'ten', 20: 'twenty', 25: 'twenty-five' };
  if (W[m]) return `${W[m]} past ${hr}`; if (W[60 - m]) return `${W[60 - m]} to ${nx}`;
  return `${m} minutes past ${hr}`;
};
/** A child's own events today: his calendar, or family events that name him. A private one (batch 10, N6: a private word in its title, place
 *  or notes) on his own calendar keeps its time under the one word "Private", with no place or notes, and is marked `priv`: it still moves his
 *  leaving time, and nothing is brought or worn for it. A private family event that names him is left out, as before. */
export const ownEvents = (k: KidConfig, events: CalEvent[], now: Date, privateWords: string[] = []): CalEvent[] => {
  return events.filter((ev) => onDay(ev, now) && (ev.who === k.name || namesKid(ev.title, k.name)))
    .flatMap((ev) => !isPrivate(privateWords, ev) ? [ev] : ev.who === k.name ? [{ ...ev, title: 'Private', location: undefined, description: undefined, priv: true }] : []);
};
/** (batch 26, R-047) Does a title name this child, as a whole word? "Maxine's party" does not name Max. Letters and digits make a word; anything
 *  else parts them, in the card and the evening digest alike (`wordsOf` there does the same in the template). */
const wordsOf = (s: string): string => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
export const namesKid = (title: string, name: string): boolean => { const n = wordsOf(name).trim(); return !!n && wordsOf(title).includes(` ${n} `); };
/** What a child brings or wears today: his weekday's list, the rules his events match, and (UV 3 or more) a hat and sunscreen, in Weather's
 *  words. (batch 29, R-048) Shared by the morning board and his own page in the window, so the two say the same things. */
export const bringFor = (k: KidConfig, evs: CalEvent[], now: Date, rules: BringRule[], uv: number): string[] => {
  const out = new Set<string>(k.bring?.[DOW[now.getDay()]] ?? []);
  // family events only count when they mention this child by name
  const text = evs.filter((e) => !e.priv && (e.who === k.name || namesKid(e.title, k.name))).map((e) => e.title.toLowerCase()).join(' | ');
  for (const r of rules) {
    if (r.kid && r.kid !== k.name) continue;
    // a rule a parent typed that is not a pattern is skipped, never the page (this runs in the card's own drawing too)
    try { if (new RegExp(r.match, 'i').test(text)) out.add(r.item); } catch { /* skipped */ }
  }
  // (batch 29) on a UV day the sun is one tile, "Hat", drawn with Weather's hat and sunscreen: a hat or sunscreen already on his list joins
  // it, so neither half is lost (one short word: a second line under the picture cost the wall's cards their roomy fit)
  if (uv >= 3) { for (const x of [...out]) if (tipOfThing(x) === 'sun') out.delete(x); out.add('Hat'); }
  return [...out];
};
const minsOf = (d: Date): number => d.getHours() * 60 + d.getMinutes();
/** Leave time in minutes since midnight: his first own event before 10am less the travel time, else his usual time.
 *  (batch 26, R-047) An event pulls his time earlier only while it is the reason for leaving: when it is still running at his usual time, or
 *  when it has not yet ended. So an early event holds his time only until it ends: training from 6:00 to 7:00 makes him "Left" until 7:00, then
 *  he counts to his usual time again. (The plan's rule counted an event that starts once the morning window opens; on a screen, which knows
 *  the time, "not yet ended" covers that and also training that began a minute before the window. The evening digest, which has no "now",
 *  keeps the window's opening time.) */
export const leaveOf = (k: KidConfig, events: CalEvent[], now: Date, leaveBy: string, travel: number, privateWords: string[] = []): { at: number; why: string } => {
  const usual = hm(k.leave_by ?? leaveBy), nowM = minsNow(now);
  const counts = (e: CalEvent): boolean => { const end = sameDay(e.end, now) ? minsOf(e.end) : 24 * 60; return end > usual || end > nowM; };
  const first = ownEvents(k, events, now, privateWords).filter((e) => !e.allDay && sameDay(e.start, now) && e.start.getHours() < 10 && counts(e)).sort((a, b) => a.start.getTime() - b.start.getTime())[0];
  // An early activity pulls the leave time earlier; anything after the usual time happens once they're already out.
  const early = first ? minsOf(first.start) - travel : Infinity;
  return early < usual ? { at: early, why: first!.title } : { at: usual, why: 'school' };
};
/** The next time anyone leaves (within five minutes past counts, for "Time to go!"), who, and minutes left (-99 when everyone has gone).
 *  The morning board's big clock and (since 0.38.49) the small clock on every other page both read this. (batch 26) `first` is everyone who
 *  leaves at that time; `all` is true when that is every child (then no names are needed). */
export const nextLeave = (kids: KidConfig[], events: CalEvent[], now: Date, leaveBy: string, travel: number, privateWords: string[] = []) => {
  const nowM = minsNow(now), legs = kids.map((k) => ({ k, ...leaveOf(k, events, now, leaveBy, travel, privateWords) }));
  const next = legs.filter((l) => l.at - nowM > -5).sort((a, b) => a.at - b.at)[0];
  // (batch 26) everyone whose time is the next one, or has already come and is still inside the five minutes: two times a minute or two apart
  // are one "Time to go"
  const first = next ? legs.filter((l) => l.at - nowM > -5 && l.at <= Math.max(next.at, nowM)) : [];
  const all = first.length === legs.length;
  const who = !next ? '' : all ? 'everyone leaves' : first.length > 1 ? `${first.map((l) => l.k.name).join(' & ')} leave` : `${first[0].k.name} leaves`;
  return { legs, next, left: next ? next.at - nowM : -99, who, first, all };
};
/** (batch 26) Names in a list a child reads: "Riley and Charlie", "A, B and C". */
export const andNames = (names: string[]): string => names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
/**
 * The morning board (batch 55: it was headed "Out the door"): the school-morning board, the one screen the morning can be run from.
 * Each child's card carries his current morning job as one big button he can tick from here (the next one follows), what is on
 * today and what to bring. The jobs still to do are shown once, for the family, as small faces: one face a child, with how many when more than one (batch 5: a face for each job read as a child twice). No card
 * has a bar, a score or a count of jobs. Time is shown once: one clock that empties towards the next time anyone leaves. A card
 * says a time only when its child leaves at a different one: since batch 26 his own minutes ("40 min · leave 7:50 am").
 */
export class FhMorning extends LitElement {
  readonly lookCtl = new LookController(this);
  readonly fit = new FitController(this);
  static styles = [styles, bringCss, css`
    :host { display: flex; flex-direction: column; gap: 14px; flex: 1; min-height: 0; position: relative; }
    .board { border-radius: 26px; padding: 12px 20px; display: flex; align-items: center; gap: 18px; }
    .team { flex: 1.4; display: flex; flex-direction: column; gap: 4px; align-items: center; }
    /* the jobs still to do, as faces: one a child with jobs left, with how many when more than one */
    .faces { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px 6px; min-height: 36px; }
    .faces .fc { position: relative; display: inline-flex; line-height: 0; border-radius: 50%; }
    .faces .fc b { position: absolute; right: -8px; bottom: -4px; min-width: 22px; height: 22px; padding: 0 5px; border-radius: 11px; background: var(--chip-strong); box-shadow: 0 0 0 1.5px var(--ink3); font-size: var(--fs-1); line-height: 22px; font-weight: var(--w-heavy, 800); text-align: center; }
    .faces .fc[data-n] { margin-right: 8px; }
    .label { font-size: var(--fs-2); }
    /* the one clock for the whole family: a face that empties as leaving time comes (for someone who cannot read), the minutes left, and the time on the clock in words and numerals */
    .goclock { display: flex; align-items: center; gap: 16px; justify-content: flex-end; flex: 1.2; min-width: 0; }
    .goclock .face { position: relative; flex-shrink: 0; line-height: 0; border-radius: 50%; }
    .goclock .face > b { position: absolute; right: -6px; bottom: -6px; width: 40px; height: 40px; border-radius: 50%; background: var(--chip-strong); box-shadow: 0 0 0 2px var(--ink3); display: flex; align-items: center; justify-content: center; font-size: var(--fs-4); line-height: 1; }
    .goclock.soon .face { box-shadow: 0 0 0 4px var(--accent); }
    .goclock .words { display: flex; flex-direction: column; gap: 4px; text-align: right; min-width: 0; }
    .goclock .at { font-size: var(--fs-4); font-weight: var(--w-bold, 700); } .goclock .at b { font-weight: var(--w-heavy, 800); white-space: nowrap; }
    .goclock .who { font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); }
    .leave { font-family: 'Bricolage Grotesque', sans-serif; font-size: var(--fs-d1); font-weight: var(--w-heavy, 800); line-height: 1; font-variant-numeric: tabular-nums; white-space: nowrap; }
    :host([data-n3]) .leave, :host([data-phone]) .leave { font-size: var(--fs-6); }
    /* the words (not the countdown) may take two lines and never run off the card */
    .leave.say { font-size: var(--fs-6); white-space: normal; text-wrap: balance; } :host([data-n3]) .leave.say, :host([data-phone]) .leave.say { font-size: var(--fs-5); }
    :host([data-phone]) .goclock .words { text-align: left; }
    .leave.go { animation: hop var(--m-5, 900ms) cubic-bezier(.3,1.5,.5,1) 3; }
    @keyframes hop { 40% { transform: translateY(calc(-10px * var(--m-d, 1))) rotate(calc(-2deg * var(--m-d, 1))); } 70% { transform: rotate(calc(1deg * var(--m-d, 1))); } }
    .kcols { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 14px; }
    :host([data-shape='tall']) .board { flex-wrap: wrap; }
    :host([data-phone]) .kcols { grid-template-columns: 1fr; }
    /* a tablet narrower than the canvas: the columns keep their pictures at full size and the board scrolls */
    :host([data-n3]) { overflow-y: auto; gap: 12px; scrollbar-width: none; }
    :host([data-n3]) .kcols { flex: 1 0 auto; gap: 10px; }
    :host([data-n3]) .kcol { padding: 12px; overflow: visible; }
    :host([data-n3]) .board { padding: 10px 14px; gap: 12px; }
    :host([data-phone]) { flex: none; }
    :host([data-phone]) .kcols { flex: none; }
    :host([data-phone]) .board > div { flex: 1 1 100% !important; justify-content: flex-start !important; }
    .kcol { border-radius: 26px; padding: 16px; display: flex; flex-direction: column; gap: 10px; min-height: 0; overflow: hidden; text-align: left; border-top: 6px solid var(--kid); }
    .khead { display: flex; align-items: center; gap: 12px; text-align: left; border-radius: 18px; min-height: 60px; min-width: 0; }
    .khead h2 { font-size: var(--fs-5); font-weight: var(--w-heavy, 800); flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .khead .go { flex-shrink: 0; line-height: 0; color: var(--ink2); }
    /* his current morning job: one big button, a picture, the words and a circle to tick. It is the only thing on the board a child presses in the morning */
    /* in the dark a child's colour is lifted wherever it is drawn as a line (the bar over his column, the ring round his job), so teal still shows on a teal panel */
    :host([data-dark]) .kcol { border-top-color: color-mix(in srgb, var(--kid) 58%, #fff); }
    :host([data-dark]) .jobbtn { background: color-mix(in oklab, var(--kid) 46%, var(--ring-halo)); background: oklch(from var(--kid) calc(l * .62) calc(c * .6) h); box-shadow: inset 0 0 0 2.5px color-mix(in srgb, var(--kid) 58%, #fff); }
    /* (4e, backlog 116) above: the child's own hue taken down in lightness, not mixed into the panel (an orange went brown, a teal sank into Reef's teal). Below: what to bring sits on the theme's own tone with a hairline of the accent, not amber mixed into blue */
    :host([data-dark]) .tile, :host([data-dark]) .bring span { background: var(--chip-strong); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--accent) 55%, transparent); }
    .jobbtn { display: flex; align-items: center; gap: 12px; min-height: 96px; padding: 10px 14px; border-radius: 22px; text-align: left; background: color-mix(in srgb, var(--kid) 16%, var(--chip)); box-shadow: inset 0 0 0 2.5px var(--kid); flex-shrink: 0; }
    .jobbtn .jpic { font-size: var(--fs-d2); line-height: 1; flex-shrink: 0; }
    .jobbtn .jtx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .jobbtn .jname { font-size: var(--fs-5); font-weight: var(--w-bold, 700); line-height: 1.15; overflow-wrap: anywhere; }
    .jobbtn .jundo { font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); }
    .jobbtn .check { width: 52px; height: 52px; border-radius: 50%; border: 3px solid var(--ink2); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--on-ok, #fff); box-sizing: border-box; }
    .jobbtn.done { background: color-mix(in srgb, var(--ok) 16%, var(--chip)); box-shadow: inset 0 0 0 2.5px var(--ok); }
    .jobbtn.done .check { background: var(--ok); border-color: var(--ok); }
    .jobbtn.done .jname { text-decoration: line-through; text-decoration-thickness: 2px; }
    .jobbtn.done .jpic { filter: grayscale(1); opacity: .6; }
    .jobbtn[aria-busy] { opacity: .7; }
    /* a card that is too short for everything tightens in steps, so the pictures of what to bring are never cut: the "Today" heading goes, then the job and the pictures shrink a little, then the day's events go (they are on the planner and on his page) */
    .kcol[data-fit] { gap: 8px; } .kcol[data-fit] > .label { display: none; } .kcol[data-fit] .klow { padding-top: 0; gap: 8px; }
    .kcol[data-fit='2'] .jobbtn, .kcol[data-fit='3'] .jobbtn { min-height: 80px; padding-top: 6px; padding-bottom: 6px; } .kcol[data-fit='2'] .jpic, .kcol[data-fit='3'] .jpic { font-size: var(--fs-d1); }
    .kcol[data-fit='2'] .tile, .kcol[data-fit='3'] .tile { min-height: 72px; } .kcol[data-fit='2'] .te, .kcol[data-fit='3'] .te { font-size: var(--fs-6); }
    .kcol[data-fit='3'] { padding: 10px 12px; overflow-y: auto; scrollbar-width: none; } .kcol[data-fit='3'] .mev2, .kcol[data-fit='3'] > .muted { display: none; }
    /* (batch 26) a later leaver's own minutes step down with the card on a short screen */
    .kcol[data-fit='2'] .lchip .lmins, .kcol[data-fit='3'] .lchip .lmins { font-size: var(--fs-4); }
    .kcol[data-fit='3'] .tile { min-height: 60px; min-width: 64px; padding: 4px; } .kcol[data-fit='3'] .te { font-size: var(--fs-5); } .kcol[data-fit='3'] .khead { min-height: 52px; }
    .jmsg { font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--danger); }
    .jmsg.say { color: var(--ink2); }
    /* (batch 27, R-045) the column's head: his name (it opens his page) and, once a morning job of his is ticked, the way back beside it */
    .khrow { display: flex; align-items: center; gap: 10px; min-width: 0; min-height: 60px; }
    /* (the row may be squeezed to 52 px on the tightest card, as the name's button alone was; never while it holds the 72 px arrow) */
    .kcol[data-fit='3'] .khrow { min-height: 52px; } .khrow:has(.undoarr) { flex-shrink: 0; }
    .khrow .khead { flex: 1; }
    /* the way back: a 72 px arrow with Home's hold ring and the words a hold needs, above the youngest's reach. No callout, no selection, no menu under a long press */
    .undoarr { display: flex; flex-direction: column; align-items: center; flex-shrink: 0; }
    .undo { position: relative; width: 72px; height: 72px; border-radius: 50%; background: var(--chip); color: var(--ink); display: flex; align-items: center; justify-content: center;
      -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; touch-action: none; flex-shrink: 0; }
    .undo .uring { position: absolute; inset: 0; width: 72px; height: 72px; transform: rotate(-90deg); pointer-events: none; }
    .undo .uring circle { fill: none; stroke-width: 5; }
    .undo .uring .trk { stroke: var(--track); }
    .undo .uring .arc { stroke: var(--accent); stroke-linecap: round; stroke-dasharray: 1; }
    .undo:not([data-holding]) .uring .arc { stroke-dashoffset: 1 !important; }
    .uwords { font-size: var(--fs-1); font-weight: var(--w-semi, 600); color: var(--ink2); white-space: nowrap; -webkit-user-select: none; user-select: none; }
    /* a short card keeps the head to the arrow's height: the words go beside it */
    /* (only on a card wide enough that his name keeps its room: a narrow card keeps the words under the arrow) */
    .kcol { container-type: inline-size; }
    @container (min-width: 360px) {
      .kcol[data-fit='2'] .undoarr, .kcol[data-fit='3'] .undoarr { flex-direction: row-reverse; gap: 6px; }
      .kcol[data-fit='2'] .uwords, .kcol[data-fit='3'] .uwords { white-space: normal; max-width: 4.5em; text-align: right; line-height: 1.1; } }
    /* and on the shortest card (1312 x 668) the arrow's extra height is taken from the gaps, the job and the pictures, a little each */
    .kcol[data-fit='3']:has(.undoarr) { gap: 5px; } .kcol[data-fit='3']:has(.undoarr) .lchip { padding-top: 4px; padding-bottom: 4px; } .kcol[data-fit='3']:has(.undoarr) .jobbtn { min-height: 76px; }
    .kcol[data-fit='3']:has(.undoarr) .tile { min-height: 54px; } .kcol[data-fit='3']:has(.undoarr) .klow { gap: 5px; }
    /* the kept box: his morning's last job, done, headed with the morning's words; a press reads it and takes nothing back */
    .jobbtn.kept { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
    .jobbtn.kept .khd { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-4); font-weight: var(--w-heavy, 800); line-height: 1.15; }
    .jobbtn.kept .khd svg { color: var(--ok); flex-shrink: 0; width: 26px; height: 26px; }
    .jobbtn.kept .jsmall { font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); overflow-wrap: anywhere; }
    .jobbtn.done { -webkit-touch-callout: none; }
    .jobbtn.kept .jpic { filter: none; opacity: 1; }
    [data-nope] .check { animation: nope var(--m-4, 400ms) ease; }
    @keyframes nope { 20%, 60% { transform: translateX(calc(-5px * var(--m-d, 1))); } 40%, 80% { transform: translateX(calc(5px * var(--m-d, 1))); } }
    :host([data-n3]) .jobbtn, :host([data-phone]) .jobbtn { min-height: 76px; gap: 10px; padding: 8px 10px; }
    :host([data-n3]) .jobbtn .jpic, :host([data-phone]) .jobbtn .jpic { font-size: var(--fs-6); }
    :host([data-n3]) .jobbtn .jname, :host([data-phone]) .jobbtn .jname { font-size: var(--fs-4); }
    :host([data-n3]) .jobbtn .check, :host([data-phone]) .jobbtn .check { width: 44px; height: 44px; }
    /* the one line about jobs on this board, pooled for the whole family */
    .nextstep { padding: 6px 14px; border-radius: 999px; background: var(--chip); font-size: var(--fs-2); font-weight: var(--w-bold, 700); text-align: center; }
    .nextstep.set { background: color-mix(in srgb, var(--ok) 20%, var(--chip)); }
    .bring { display: flex; flex-wrap: wrap; gap: 8px; }
    .bring span { padding: 7px 12px; border-radius: 12px; background: color-mix(in srgb, var(--accent) 18%, var(--chip)); font-size: var(--fs-2); font-weight: var(--w-bold, 700); }
    /* a card says a time only when its child does not leave with the clock above: how much later, in plain words, then the time */
    .lchip { font-size: var(--fs-2); font-weight: var(--w-heavy, 800); padding: 8px 12px; border-radius: 12px; background: var(--chip); display: flex; flex-wrap: wrap; gap: 2px 8px; align-items: baseline; }
    /* the time follows the chip's own ink (Sports draws the chip as a black scoreboard: the second ink there was dark on black, batch 5) */
    /* (batch 26, R-041) a later leaver's own minutes, at the card heading's size, in place of "You leave 20 minutes later" */
    .lchip .lmins { font-size: var(--fs-5); line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .lchip:has(.lmins) { align-items: center; line-height: 1.1; }
    /* (batch 26) whose the big clock is, as faces, in place of the small "who" line, when the children leave at different times */
    .goclock .lvfaces { display: inline-flex; gap: 6px; vertical-align: middle; margin-left: 12px; line-height: 0; }
    .lchip .lt { font-weight: var(--w-semi, 600); color: color-mix(in srgb, currentColor 78%, transparent); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* what the whole family has on is said once, across the top, not in every column */
    .fam { border-radius: 22px; padding: 8px 16px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; flex-shrink: 0; }
    .fam .fev { display: inline-flex; align-items: baseline; gap: 8px; padding: 7px 14px; border-radius: 999px; background: var(--chip); font-size: var(--fs-2); font-weight: var(--w-bold, 700); }
    .fam .fev .mt { color: var(--ink2); font-weight: var(--w-semi, 600); white-space: nowrap; }
    /* the lower half of each column is for someone who cannot read yet: a picture for each thing to bring or wear. (The time left is on the one clock above, never in a column.) */
    .klow { margin-top: auto; display: flex; flex-direction: column; gap: 10px; padding-top: 8px; }
    .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 8px; }
    /* (batch 29, R-048) the heading over what to bring, on the screen (it was only spoken): one short line across the tiles' row */
    /* beside the tiles, in their own row, so it costs the card no height: two tracks wide, its words on up to two lines */
    .tiles > .bhead { grid-column: span 2; align-self: center; line-height: 1.15; }
    .tile { min-width: 76px; min-height: 84px; border-radius: 18px; background: color-mix(in srgb, var(--accent) 18%, var(--chip)); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 6px 4px; }
    .tile .te { font-size: var(--fs-d1); line-height: 1.1; }
    .tile .tl { font-size: var(--fs-2); font-weight: var(--w-bold, 700); line-height: 1.15; text-align: center; overflow-wrap: anywhere; }
    .mev2 { display: flex; gap: 10px; font-size: var(--fs-2); font-weight: var(--w-semi, 600); }
    .mev2 .mt { width: 76px; color: var(--ink2); flex-shrink: 0; }
    ${unsafeCSS(avatarCss)}
    ${unsafeCSS(fxCss)}
  `];
  static properties = { hass: { attribute: false }, kids: { attribute: false }, dinner: {}, events: { attribute: false }, leaveBy: {}, asks: { attribute: false }, rules: { attribute: false },
    privateWords: { attribute: false }, uv: { type: Number }, warning: {}, termLabel: {}, travel: { type: Number }, pin: {}, _items: { state: true }, _now: { state: true }, _cheer: { state: true }, _just: { state: true }, _msg: { state: true },
    _uhOn: { state: true }, _pinAsk: { state: true } };
  hass?: Hass;
  kids: KidConfig[] = [];
  events: CalEvent[] = [];
  leaveBy = '08:15';
  /** approve from a phone (approve.ts): a job worth enough points asks a parent here too */
  asks?: { notify?: string[]; list?: string; jobs_from?: number };
  /** tonight's dinner (dinner.ts), '' when none is set */
  dinner = '';
  rules: BringRule[] = [];
  privateWords: string[] = [];
  uv = 0;
  /** a Bureau warning in force (its short title), '' when none: it takes the UV's place on the line under the title (second review, item 3) */
  warning = '';
  termLabel = '';
  travel = 15;
  /** (batch 27) the parent PIN: a picture-mode column's Undo arrow opens his pad (batch 15's) with it; '' when none is set */
  pin = '';
  private _items: Record<string, ParsedChore[]> = {};
  private _now = new Date();
  /** bumps when the whole team finishes, to set off the celebration */
  private _cheer = 0;
  private _wasReady = true;
  /** the job each child has just ticked here: it stays on his card, done, for a few seconds so a slip can be taken back */
  private _just: Record<string, { uid: string; at: number }> = {};
  private _justT: Record<string, number> = {};
  /** a line under a child's job when a tick could not be saved */
  private _msg: Record<string, string> = {};
  /** (batch 27) a line under the job that is the board answering, not a failure ("Hold to undo that.") */
  private _said: Record<string, string> = {};
  private _answerT: Record<string, number> = {};
  /** (batch 27, R-045) the Undo arrow's hold, one a column: when it began, which pointer, and which job the arrow named when it began. Its
   *  ring is drawn straight onto the arrow (no render of the board twenty times a second); `_uhOn` only marks whose arrows are held */
  private _uh: Record<string, { at: number; id: number; uid: string; t: number; tick: number }> = {};
  private _uhOn: Record<string, boolean> = {};
  private _uhSwallow: Record<string, boolean> = {}; private _uhKey = '';
  /** a press on the kept box answered at its lift: its click is swallowed */
  private _keptSwallow: Record<string, boolean> = {};
  private _pinAsk: { reason: string; run: () => void } | null = null;
  /** (batch 27, batch 12's rule) in a picture-mode column the job that came in after a held one, and when; and his last press there that was dropped */
  private _gate: Record<string, { uid: string; at: number }> = {};
  private _dropAt: Record<string, number> = {};
  private _busy = new Set<string>();
  /** ticks on their way to Home Assistant: the list it sends meanwhile does not undo them */
  private _pending = new Map<string, Chore['status']>();
  private _unsubs: (() => void)[] = [];
  private _t?: number;

  /** a font that arrives after the first drawing changes how tall a card's words are: the cards are fitted again */
  private _refit = (): void => { this.fit.run(); };
  connectedCallback(): void { super.connectedCallback(); this._t = window.setInterval(() => { this._now = new Date(); }, 15_000); this._sub(); try { document.fonts?.addEventListener('loadingdone', this._refit); } catch { /* no font events here */ } }
  disconnectedCallback(): void { super.disconnectedCallback(); clearInterval(this._t); try { document.fonts?.removeEventListener('loadingdone', this._refit); } catch { /* no font events here */ } Object.values(this._justT).forEach((t) => clearTimeout(t)); Object.values(this._answerT).forEach((t) => clearTimeout(t));
    // (batch 27) nothing held over a visit: the held job, the gate, an open pad, a hold and its answers start afresh
    for (const k of Object.keys(this._uh)) this._uhStop(k); this._just = {}; this._justT = {}; this._gate = {}; this._dropAt = {}; this._pinAsk = null; this._msg = {}; this._said = {}; this._uhSwallow = {}; this._keptSwallow = {}; this._unsubs.forEach((u) => u()); this._unsubs = []; this._subKey = ''; }
  protected shouldUpdate(ch: PropertyValues): boolean {
    if (ch.size === 1 && ch.has('hass')) return changed(ch.get('hass') as Hass | undefined, this.hass, this.kids.map((k) => kidEntities(k).avatar));
    return true;
  }
  /** Follows each child's job list. The lists are kept by entity, so a child renamed in Settings keeps his jobs; when the children change, the lists are followed afresh. */
  private _subKey = '';
  private async _sub(): Promise<void> {
    if (!this.hass?.connection) { setTimeout(() => this._sub(), 500); return; }
    const ids = this.kids.map((k) => kidEntities(k).chores), key = ids.join('|');
    if (key === this._subKey) return;
    this._subKey = key; this._unsubs.forEach((u) => u()); this._unsubs = [];
    // each list followed live; while Home Assistant is away the board keeps the jobs as they were last read (house.ts)
    if (!this.isConnected) { this._subKey = ''; return; }
    for (const id of ids) this._unsubs.push(followList<Chore>(this.hass.connection, id, (items) => { this._items = { ...this._items, [id]: items.map(parseChore).map((c) => this._pending.has(c.uid) ? { ...c, status: this._pending.get(c.uid)! } : c) }; }));
  }
  /** (batch 70) today's list: items not for today left out, weekly items paid this week done (judged at each read, so the day turning counts) */
  private _list(k: KidConfig): ParsedChore[] { return todayList(this._items[kidEntities(k).chores] ?? []); }
  protected willUpdate(ch: PropertyValues): void { if (ch.has('kids') && this._subKey) void this._sub(); }

  private _bring(k: KidConfig, evs: CalEvent[]): string[] { return bringFor(k, evs, this._now, this.rules, this.uv); }

  /** A child's own events today (their calendar, or family events that name them). */
  private _own(k: KidConfig): CalEvent[] { return ownEvents(k, this.events, this._now, this.privateWords); }
  /** Leave time in minutes since midnight: first own event before 10am minus travel, else the default. */
  private _leave(k: KidConfig): { at: number; why: string } { return leaveOf(k, this.events, this._now, this.leaveBy, this.travel, this.privateWords); }

  /** A child's morning job for his card: the one he has just ticked (for a few seconds), else the first not done yet. (batch 27) `last` is
   *  his last ticked morning job (the latest this browser ticked today, else the last done in his list's order): the kept box once all are
   *  done. `undo` is the latest this browser ticked today: what the column's Undo arrow takes back. A job ticked on another screen (a phone)
   *  has no tick time here, so the board draws no arrow for it: the arrow could only say "Ask a parent". */
  private _job(k: KidConfig, ticks: Record<string, number> = readTicks()): { c?: ParsedChore; total: number; last?: ParsedChore; undo?: ParsedChore } {
    const am = this._list(k).filter(isAm), j = this._just[k.name], done = am.filter((c) => c.status === 'completed'), day = startOfDay(new Date()).getTime();
    const undo = done.filter((c) => (ticks[c.uid] ?? 0) >= day).sort((a, b) => ticks[b.uid] - ticks[a.uid])[0];
    return { c: (j && am.find((c) => c.uid === j.uid && c.status === 'completed')) ?? am.find((c) => c.status !== 'completed'), total: am.length, last: undo ?? done[done.length - 1], undo };
  }
  /** (batch 12's rule, on the board since batch 27) is a press on this job dropped? A done job always (the way back is the arrow); in a
   *  picture-mode column the job that came in after a held one, until its place has gone QUIET_MS with no press. The card asks this at the
   *  moment of a touch, to draw the soft bloom. */
  isDeaf(uid: string | null | undefined): boolean {
    if (!uid) return false;
    for (const k of this.kids) {
      const c = this._list(k).find((x) => x.uid === uid); if (!c) continue;
      if (c.status === 'completed') return !this.renderRoot.querySelector(`.kept[data-uid="${CSS.escape(uid)}"]`);
      const g = this._gate[k.name];
      return k.mode === 'picture' && !!g && g.uid === uid && Date.now() - Math.max(g.at, this._dropAt[k.name] ?? 0) < QUIET_MS;
    }
    return false;
  }
  private _nope(el: Element | null): void { if (!el) return; el.removeAttribute('data-nope'); void (el as HTMLElement).offsetWidth; el.setAttribute('data-nope', ''); window.setTimeout(() => el.removeAttribute('data-nope'), 450); }
  /** (batch 27) a line under a child's job for a few seconds: the board answering ("Hold to undo that."), spoken in a picture-mode column */
  private _answer(k: KidConfig, m: string, by?: Element): void {
    clearTimeout(this._answerT[k.name]); this._msg = { ...this._msg, [k.name]: m }; this._said = { ...this._said, [k.name]: m };
    this._answerT[k.name] = window.setTimeout(() => { if (this._msg[k.name] === m) this._msg = { ...this._msg, [k.name]: '' }; }, 4000);
    if (k.mode === 'picture') say(m, by);
  }
  private _setStatus(k: KidConfig, uid: string, status: Chore['status']): void { const id = kidEntities(k).chores; this._items = { ...this._items, [id]: (this._items[id] ?? []).map((x) => x.uid === uid ? { ...x, status } : x) }; }
  private _unhold(kid: string, uid?: string): void { if (uid && this._just[kid]?.uid !== uid) return; clearTimeout(this._justT[kid]); const { [kid]: _gone, ...rest } = this._just; this._just = rest; }
  /** the held job's few seconds are over: the next job comes in; in a picture-mode column it listens once its place is quiet (batch 12's rule) */
  private _release(k: KidConfig, uid: string): void {
    if (this._just[k.name]?.uid !== uid) return;
    this._unhold(k.name, uid);
    const next = this._list(k).find((c) => isAm(c) && c.status !== 'completed');
    if (k.mode === 'picture' && next) this._gate = { ...this._gate, [k.name]: { uid: next.uid, at: Date.now() } };
  }
  /** Ticks a child's morning job from the board, exactly as his own page does: the list in Home Assistant, then his points. (batch 27) A
   *  press on a done job, or on a job still waiting for its quiet, is taken and dropped: a tick is taken back only by the Undo arrow. */
  private async _tick(k: KidConfig, c: ParsedChore, ev: Event): Promise<void> {
    if (!this.hass) return;
    const el = ev.currentTarget as HTMLElement, done = c.status === 'completed', pic = k.mode === 'picture';
    if (done || this.isDeaf(c.uid)) { if (pic) this._dropAt = { ...this._dropAt, [k.name]: Date.now() }; this._nope(el); return; }
    if (this._busy.has(c.uid) || paying.has(c.uid)) return;
    await this._save(k, c, el);
  }
  /** a tick, or (done) the Undo arrow's take-back */
  private async _save(k: KidConfig, c: ParsedChore, el: HTMLElement): Promise<void> {
    if (!this.hass || this._busy.has(c.uid) || paying.has(c.uid)) return;
    const done = c.status === 'completed', pic = k.mode === 'picture';
    // (batch 14b, R-053) a picture-mode child hears on the board what his own page says to him, from the same lines in util.ts
    if (!houseUp()) { sfx('error'); this._msg = { ...this._msg, [k.name]: SLOW_SAY }; window.setTimeout(() => { this._msg = { ...this._msg, [k.name]: '' }; }, 5000); sayFailed('away', pic); return; } // (Home Assistant is not answering: nothing is ticked that could not be kept)
    // a job worth enough points waits for a parent, as on his own page: the tick and the points come with the yes
    // (batch 73) by his `sign_off`; with no phones set up, a job his setting holds for a parent is not ticked here: the board has no pad for it
    // (batch 78) a section switch or the item's own @ask (not a big job alone) is what waits with no phones
    const why = waitWhy(c, k.sign_off, this.asks);
    if (!done && !ownDevice() && !askReady(this.hass, this.asks) && why && why !== 'big') {
      sfx('error'); this._msg = { ...this._msg, [k.name]: 'A parent ticks this one.' }; window.setTimeout(() => { this._msg = { ...this._msg, [k.name]: '' }; }, 4000); if (pic) say(`${c.summary}. Ask a parent.`); return; }
    if (!done && !ownDevice() && askReady(this.hass, this.asks) && why) {
      const e = kidEntities(k), tell = (m: string): void => { this._msg = { ...this._msg, [k.name]: m }; window.setTimeout(() => { this._msg = { ...this._msg, [k.name]: '' }; }, 4000); };
      this._busy.add(c.uid);
      try {
        if ((await openAsks(this.hass, this.asks!.list ?? 'todo.family_hub_asks')).some((a) => a.k === 'job' && a.uid === c.uid)) { tell('Asked. Waiting for a parent'); return; }
        const n = await inTime(sendAsk(this.hass, this.asks!, { v: 1, id: newAskId(), k: 'job', kid: e.slug, who: k.name, name: c.summary, cost: c.pts, t: Date.now(), list: e.chores, uid: c.uid }));
        sfx('tap'); tell(n ? 'Asked a parent to check' : 'It is on the list, but no phone took the message. Find a parent.'); if (pic) say(askedSay(c.summary, !!n));
      } catch (err) { tell(err instanceof SlowError ? SLOW_SAY : 'That did not send – find a parent'); sayFailed('send', pic); }
      finally { this._busy.delete(c.uid); }
      return;
    }
    // (batch 16, R-027) a take-back that would take his balance below zero is not done: the points have been spent. The board has no pad of its
    // own: a parent takes it back from his page, where the same rule offers the PIN
    if (done && untickSpent(pointsNow(kidEntities(k).points, Number(this.hass.states[kidEntities(k).points]?.state) || 0), c.pts)) {
      const m = pic ? SPENT_SAY_PIC : SPENT_SAY; sfx('error'); this._msg = { ...this._msg, [k.name]: m }; window.setTimeout(() => { this._msg = { ...this._msg, [k.name]: '' }; }, 4000); if (pic) say(m); return; }
    this._busy.add(c.uid); paying.add(c.uid);
    const to: Chore['status'] = done ? 'needs_action' : 'completed', e = kidEntities(k);
    // (batch 41, R-058) the stars a tick adds are worked out from his points before it
    const ha0 = Number(this.hass.states[e.points]?.state) || 0, before = pointsNow(e.points, ha0);
    this._pending.set(c.uid, to); this._setStatus(k, c.uid, to);
    if (this._msg[k.name]) this._msg = { ...this._msg, [k.name]: '' };
    if (done) { this._unhold(k.name); const { [k.name]: _g, ...rest } = this._gate; this._gate = rest; }
    else { clearTimeout(this._justT[k.name]); this._just = { ...this._just, [k.name]: { uid: c.uid, at: Date.now() } }; this._justT[k.name] = window.setTimeout(() => this._release(k, c.uid), HOLD_MS); spark('tick', el.querySelector('.check') ?? el); }
    sfx(done ? 'untick' : 'tick');
    const slow = window.setTimeout(() => { el.setAttribute('aria-busy', 'true'); }, 250);
    try {
      // (batch 30a) the same tick-and-pay as his page and the card (practice.ts): a family job adds its marble and a growing job its count here too
      // (batch 27) the tick's time is kept as the list takes it, before the points: the column's Undo arrow and his page read it
      // (batch 35, R-028) one act; no answer in 12 s is a wait, said in his column, then the job and his points are read again
      const r = await tickAndPay(this.hass, e, c, done, () => { this._pending.delete(c.uid); markTicked(c.uid, done); this.requestUpdate(); },
        () => { this._msg = { ...this._msg, [k.name]: CHECKING_SHOW }; if (pic) say(CHECKING_SAY); });
      if (this._msg[k.name] === CHECKING_SHOW) this._msg = { ...this._msg, [k.name]: '' };
      // (batch 35) the house had done it already: nothing was paid now
      if (r !== 'already' && c.pts) pointsAdded(e.points, ha0, before + (done ? -1 : 1) * c.pts);
      // his last morning job says the morning's end with it, as one line
      // (only once every morning job is saved, not just shown ticked, and once a day, by the same key as his own page)
      if (!done && pic) { const am = this._list(k).filter(isAm);
        let end = am.length > 0 && am.every((x) => x.status === 'completed' && !this._pending.has(x.uid));
        if (end && allDoneSaid(e.slug, 'am')) end = false; if (end) keepAllDone(e.slug, 'am'); // (batch 46) his page's one record for today
        say(doneSay(c.summary, r === 'already' ? '' : starsAdded(before, c.pts, k.star ?? 10), end ? 'am' : null, k.name)); }
    } catch (err) {
      console.warn('Family Hub: chore update failed', err);
      // (batch 35) a take-back the house refused: its points are spent (batch 16's words; the board has no pad)
      const spent = err instanceof TickRefused && err.reason === 'spent';
      if (this._pending.delete(c.uid)) { this._setStatus(k, c.uid, c.status); this._unhold(k.name, c.uid); if (!spent) sayFailed('save', pic); }
      if (spent && pic) say(SPENT_SAY_PIC);
      this._msg = { ...this._msg, [k.name]: spent ? (pic ? SPENT_SAY_PIC : SPENT_SAY) : err instanceof SlowError ? SLOW_SAY : 'Couldn’t save that one – try again' };
      window.setTimeout(() => { this._msg = { ...this._msg, [k.name]: '' }; }, 4000);
    } finally { this._busy.delete(c.uid); paying.delete(c.uid); clearTimeout(slow); el.removeAttribute('aria-busy');
      // (batch 27) a take-back from the arrow: if the arrow has gone with it, focus goes to his job (never to the page's body)
      if (done && !el.isConnected) void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(`.kcol[data-kid="${CSS.escape(k.name)}"] [data-part="job"]`)?.focus({ preventScroll: true })); }
  }
  /** (batch 27, R-045) the column's way back, in its head: "Undo <job>", with Home's ring and "Hold to undo". A tap answers "Hold to undo
   *  that." and sends nothing; a hold of 1.5 s (or Enter or Space) takes his last tick back, only inside ten minutes of it (his page's own
   *  UNDO_MS) and before his leaving time, and never below zero (batch 16's check, in `_save`). Otherwise the hold answers "Ask a parent to
   *  change that." and opens no pad. A picture-mode column's hold opens his pad (batch 15's). The ring is drawn from the hold's own clock, so
   *  reduced motion (four steps) never shortens it. */
  private _undoArrow(k: KidConfig, c: ParsedChore, i: number): TemplateResult {
    const wid = `uw-${i}`;
    // a press that lifts before the hold is done is answered at its lift (a long press on a touch screen gives no click), and its click swallowed;
    // a click with no press before it (a screen reader's) is answered as a tap
    return html`<span class="undoarr">
      <button class="undo tap" data-act="undo-hold" data-uid-undo=${c.uid} aria-label=${`Undo ${c.summary}`} aria-describedby=${wid} ?data-holding=${!!this._uhOn[k.name]}
        @pointerdown=${(e: PointerEvent) => this._uhStart(k, e)}
        @pointerup=${(e: PointerEvent) => { if (this._uh[k.name]?.id === e.pointerId) { this._uhStop(k.name); this._uhSwallow = { ...this._uhSwallow, [k.name]: true }; this._answer(k, HOLD_SAY, e.currentTarget as Element); } }}
        @pointerleave=${(e: PointerEvent) => { if (this._uh[k.name]?.id === e.pointerId) this._uhStop(k.name); }} @pointercancel=${(e: PointerEvent) => { if (this._uh[k.name]?.id === e.pointerId) this._uhStop(k.name); }}
        @contextmenu=${(e: Event) => e.preventDefault()}
        @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) this._uhKey = k.name; } }}
        @keyup=${(e: KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && this._uhKey === k.name) { e.preventDefault(); this._uhKey = ''; this._uhFire(k, (e.currentTarget as HTMLElement).dataset.uidUndo ?? ''); } }}
        @click=${(e: Event) => { if (this._uhSwallow[k.name]) { this._uhSwallow = { ...this._uhSwallow, [k.name]: false }; return; } this._answer(k, HOLD_SAY, e.currentTarget as Element); }}>
        <svg class="uring" viewBox="0 0 72 72" aria-hidden="true"><circle class="trk" cx="36" cy="36" r="32"></circle><circle class="arc" cx="36" cy="36" r="32" pathLength="1" style="stroke-dashoffset:1"></circle></svg>
        ${icon('undo', 32)}</button>
      <span class="uwords" id=${wid}>Hold to undo</span></span>`;
  }
  private _uhStart(k: KidConfig, e: PointerEvent): void {
    if (e.button > 0 || this._uh[k.name]) return;
    const btn = e.currentTarget as HTMLElement, arc = btn.querySelector<SVGElement>('.uring .arc'), uid = btn.dataset.uidUndo ?? '';
    this._uhSwallow = { ...this._uhSwallow, [k.name]: false };
    const at = Date.now(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = window.setInterval(() => { const f = Math.min(1, (Date.now() - at) / UNDO_HOLD_MS); arc?.style.setProperty('stroke-dashoffset', String(1 - (calm ? Math.floor(f * 4) / 4 : f))); }, 50);
    this._uh = { ...this._uh, [k.name]: { at, id: e.pointerId, uid, tick, t: window.setTimeout(() => this._uhFire(k, uid, true), UNDO_HOLD_MS) } };
    this._uhOn = { ...this._uhOn, [k.name]: true };
  }
  /** ends one column's hold (only that column's) and empties its ring */
  private _uhStop(kid: string): void {
    const h = this._uh[kid]; if (!h) return;
    clearTimeout(h.t); clearInterval(h.tick); const { [kid]: _h, ...rest } = this._uh; this._uh = rest; this._uhOn = { ...this._uhOn, [kid]: false };
    this.renderRoot.querySelector<SVGElement>(`.kcol[data-kid="${CSS.escape(kid)}"] .uring .arc`)?.style.setProperty('stroke-dashoffset', '1');
  }
  /** the hold is done (or Enter or Space) on the arrow that named `uid`: the click that ends a hold is swallowed. If his last tick is no
   *  longer that job (the list changed under the finger), nothing is taken back */
  private _uhFire(k: KidConfig, uid: string, held = false): void {
    this._uhStop(k.name);
    if (held) this._uhSwallow = { ...this._uhSwallow, [k.name]: true };
    const c = this._job(k).undo, el = this.renderRoot.querySelector<HTMLElement>(`.kcol[data-kid="${CSS.escape(k.name)}"] [data-act="undo-hold"]`);
    if (!c || !el || c.uid !== uid) return;
    const at = readTicks()[c.uid], now = new Date();
    if (at == null || Date.now() - at > UNDO_MS || minsNow(now) >= leaveOf(k, this.events, now, this.leaveBy, this.travel, this.privateWords).at) { this._answer(k, ASK_SAY, el); return; }
    const run = (): void => { const x = this._list(k).find((y) => y.uid === c.uid); if (x?.status === 'completed') void this._save(k, x, el); };
    if (k.mode === 'picture' && this.pin) { if (kidRest()) { say(KID_SAY, el); return; } this._pinAsk = { reason: 'Take a tick back?', run }; return; }
    run();
  }
  /** (batch 27) a press of any length on the kept box reads his last job aloud in a picture-mode column, and takes nothing back */
  private _keptTap(k: KidConfig, c: ParsedChore, el: Element): void {
    sfx('tap');
    if (k.mode === 'picture') say(`${c.summary.trim().replace(/[.!?…]+$/, '')}. Done!`, el);
  }
  /** (batch 27) the cheer counts the same children as the tally: those whose leaving time has not passed. A child leaving (his jobs leaving
   *  the count with him) is not a cheer; only a tick that finishes the count of those still here is */
  private _hereKey = '';
  protected updated(): void {
    const nowM = minsNow(this._now), { legs } = nextLeave(this.kids, this.events, this._now, this.leaveBy, this.travel, this.privateWords);
    const here = this.kids.filter((k) => nowM < (legs.find((l) => l.k === k)?.at ?? Infinity)), key = here.map((k) => k.name).join('|');
    let done = 0, total = 0;
    for (const k of here) for (const c of this._list(k)) if (isAm(c)) { total++; if (c.status === 'completed') done++; }
    const ready = total > 0 && done === total;
    if (ready && !this._wasReady && key === this._hereKey) { this._cheer++; sfx('done'); }
    if (Object.keys(this._items).length) { this._wasReady = ready; this._hereKey = key; }
  }

  render(): TemplateResult | typeof nothing {
    if (!this.hass) return nothing;
    const nowM = minsNow(this._now);
    const { legs, next, left, who, first, all } = nextLeave(this.kids, this.events, this._now, this.leaveBy, this.travel, this.privateWords);
    // (batch 26, R-041) when the children leave at different times the big clock says whose it is: the leavers' faces beside the number (the
    // small "who" line goes), and "Time to go, <name>!" at the time
    const spread = new Set(legs.map((l) => l.at)).size > 1, names = all ? '' : andNames(first.map((l) => l.k.name));
    const t12 = (m: number): string => fmtTime(new Date(new Date(this._now).setHours(Math.floor(m / 60), m % 60, 0, 0)));
    const today = this._now;
    // (batch 27, R-044) a child whose leaving time has passed leaves the tally (his jobs too); when everyone's has, it is not drawn
    const ticks = readTicks(), out = (k: KidConfig): boolean => nowM >= (legs.find((l) => l.k === k)?.at ?? Infinity);
    const here = this.kids.filter((k) => !out(k));
    const team = here.reduce((t, k) => { for (const c of this._list(k)) if (isAm(c)) { t.total++; if (c.status === 'completed') t.done++; } return t; }, { done: 0, total: 0 });
    const ready = team.total > 0 && team.done === team.total;
    const lookOf = (k: KidConfig) => decodeLook(this.hass!.states[kidEntities(k).avatar]?.state, k.look ? decodeLook(k.look) : {});
    const face = (k: KidConfig): TemplateResult => renderAvatar(lookOf(k), { size: 36, crop: 'head', still: true, age: k.age, ring: slotVar(k.colour), name: k.name });
    // whose the jobs to go are: a face for each one, in the children's own order
    const togo = here.map((k) => ({ k, n: this._list(k).filter((c) => isAm(c) && c.status !== 'completed').length })).filter((g) => g.n > 0);
    // what the whole family has on (the family calendar, not naming one child) is said once across the top
    const fam = this.events.filter((ev) => onDay(ev, today) && ev.colour === 'family' && !isPrivate(this.privateWords, ev) && !this.kids.some((k) => ev.who === k.name || namesKid(ev.title, k.name)))
      .map((ev, i) => ({ ev, i, k: whenOn(ev, today).sort })).sort((x, y) => x.k - y.k || x.i - y.i).map((x) => x.ev);
    return html`
      <section class="glass board">
        <div style="flex:1"><h1 class="t-title">Morning board</h1>
          <span class="muted" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">${this.termLabel}${this.warning ? html` · <b class="mwarn" data-part="warn">${icon('alert', 18)}${this.warning}</b>` : this.uv >= 3 ? ` · UV ${Math.round(this.uv)} – hats and sunscreen` : ''}${this.dinner ? html` · <span data-part="dinner">Dinner tonight: ${this.dinner}</span>` : nothing}</span></div>
        ${here.length && team.total ? html`<div class="team" data-part="team" role="img" aria-label=${ready ? 'Morning jobs: all done' : `Morning jobs to go: ${togo.map((g) => `${g.k.name} ${g.n}`).join(', ')}`}>
          ${ready ? nothing : html`<div class="faces" aria-hidden="true">${togo.map((g) => g.n > 1
            ? html`<span class="fc" data-who=${g.k.name} data-n=${g.n}>${face(g.k)}<b>${g.n}</b></span>`
            : html`<span class="fc" data-who=${g.k.name}>${face(g.k)}</span>`)}</div>`}
          <span class="nextstep ${ready ? 'set' : ''}">${ready ? 'Morning jobs: all done. Go team! 🎉' : `Morning jobs: ${team.total - team.done} to go between us`}</span></div>` : nothing}
        <div class="goclock ${left > 0 && left <= 10 ? 'soon' : ''}" data-part="goclock" role="timer" aria-label=${left > 0 ? `Time to leave: ${minWords(left)} until ${who} at ${t12(next!.at)}` : left > -5 ? `Time to go${names ? `, ${names}` : ''}` : 'Everyone has left'}>
          <span class="face" aria-hidden="true">${lookArt(getLook(), 'timer', { frac: left > 0 ? Math.min(1, left / 60) : 0, size: 96 })}<b>${left > -5 ? '🚪' : '👋'}</b></span>
          <div class="words"><div class="leave ${left <= 0 && left > -5 ? 'go' : ''} ${left > 0 ? '' : 'say'}">${left > 0 ? `${left} min` : left > -5 ? `Time to go${names ? `, ${names}` : ''}!` : 'Have a great day'}${next && left > -5 && spread ? html`<span class="lvfaces" data-part="leaver" aria-hidden="true">${first.map((l) => html`<span data-who=${l.k.name}>${renderAvatar(lookOf(l.k), { size: 40, crop: 'head', still: true, age: l.k.age, ring: slotVar(l.k.colour), name: l.k.name })}</span>`)}</span>` : nothing}</div>
            ${next && left > 0 ? html`<span class="at">Leave at <b>${t12(next.at)}</b></span>${spread ? nothing : html`<span class="who">${clockWords(next.at)} · ${who}</span>`}` : nothing}</div></div>
      </section>
      ${fam.length ? html`<section class="glass fam" aria-label="Everyone today"><span class="label">Everyone today</span>${fam.slice(0, 4).map((ev) => html`<span class="fev"><span class="mt">${whenOn(ev, today).label}</span><span>${ev.title}</span></span>`)}</section>` : nothing}
      <div class="kcols" style="--n:${this.kids.length}">
        ${this.kids.map((k, i) => {
          const look = lookOf(k);
          const evs = this._own(k);
          const bring = this._bring(k, evs);
          const lv = legs.find((l) => l.k === k)!, kl = lv.at - nowM, gone = kl <= -5, differs = !gone && !!next && !first.includes(lv);
          const job = this._job(k, ticks), c = job.c, done = c?.status === 'completed', msg = this._msg[k.name], gonePast = out(k), last = job.last, undo = job.undo;
          return html`<section class="glass kcol" data-fits data-kid=${k.name} style="--kid:${slotVar(k.colour)}" aria-label=${k.name}>
            <div class="khrow"><button class="khead tap" data-act="open" aria-label=${`${k.name}: ${gone ? 'has left' : `leaves at ${t12(lv.at)}`}${bring.length ? `. Bring and wear: ${bring.map((x) => tileOf(x)[1]).join(', ')}` : ''}. Opens ${k.name}’s page`} @click=${() => this.dispatchEvent(new CustomEvent('open-kid', { detail: k.name }))}>
              ${renderAvatar(look, { size: 60, crop: 'head', jump: this._cheer, age: k.age, ring: slotVar(k.colour), name: k.name })}<h2>${k.name}</h2><span class="go" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"></path></svg></span></button>
              ${undo ? this._undoArrow(k, undo, i) : nothing}</div>
            ${c ? html`<button class="jobbtn big tap ${done ? 'done' : ''}" data-part="job" data-uid=${c.uid} aria-pressed=${done ? 'true' : 'false'} aria-label=${done ? `${k.name}: ${c.summary}, done` : gonePast ? `${k.name}: ${c.summary}. Tap when it is done` : `${k.name}, now: ${c.summary}. Tap when it is done`} @click=${(ev: Event) => { void this._tick(k, c, ev); }}>
                ${k.older ? nothing : html`<span class="jpic" aria-hidden="true">${picFor(c)}</span>`}
                <span class="jtx">${done ? html`<span class="label">Done</span>` : gonePast ? nothing : html`<span class="label">Now</span>`}<span class="jname">${c.summary}</span></span>
                <span class="check" aria-hidden="true">${done ? tickSvg : nothing}</span></button>`
              : job.total && last ? html`<button class="jobbtn big tap done kept" data-part="job" data-kept data-uid=${last.uid} aria-label=${`${k.name}: morning jobs done. The last one: ${last.summary}`}
                  @pointerup=${(ev: PointerEvent) => { if (ev.button > 0) return; this._keptSwallow = { ...this._keptSwallow, [k.name]: true }; this._keptTap(k, last, ev.currentTarget as Element); }}
                  @click=${(ev: Event) => { if (this._keptSwallow[k.name]) { this._keptSwallow = { ...this._keptSwallow, [k.name]: false }; return; } this._keptTap(k, last, ev.currentTarget as Element); }} @contextmenu=${(ev: Event) => ev.preventDefault()}>
                ${k.older ? nothing : html`<span class="jpic" aria-hidden="true">${picFor(last)}</span>`}
                <span class="jtx"><span class="khd">${tickSvg}Morning jobs done</span><span class="jsmall">${last.summary}</span></span>
                <span class="check" aria-hidden="true">${tickSvg}</span></button>` : nothing}
            ${msg ? html`<span class="jmsg ${this._said[k.name] === msg ? 'say' : ''}" role="status">${msg}</span>` : nothing}
            <span class="label">Today</span>
            ${evs.length ? evs.slice(0, 3).map((ev) => html`<div class="mev2"><span class="mt">${whenOn(ev, today).label}</span><span>${ev.title}</span></div>`)
              : html`<span class="muted" style="font-size:var(--fs-2)">Just school today</span>`}
            <div class="klow">
              ${gone ? html`<div class="lchip" data-part="leaves"><span>Left</span></div>`
                : differs ? html`<div class="lchip" data-part="leaves"><span class="lmins">${kl > 0 ? `${kl} min` : 'Time to go!'}</span><span class="lt">leave ${t12(lv.at)}${lv.why !== 'school' ? ` · ${lv.why}` : ''}</span></div>` : nothing}
              ${bring.length ? html`<div class="tiles" data-part="bring" role="group" aria-labelledby=${`bring-${i}`}><span class="label bhead" id=${`bring-${i}`} data-bringhead>${BRING_HEAD}</span>${bring.map((x) => bringTile(x, this.uv >= 3 ? (e: Event) => { sfx('tap'); this._answer(k, HAT_LINE, e.currentTarget as Element); } : undefined))}</div>` : nothing}
            </div>
          </section>`;
        })}
      </div>
      ${this._cheer ? keyed(this._cheer, confetti(this._cheer)) : nothing}
      ${this._pinAsk ? ((a) => keyed(a, html`<fh-pin .pin=${this.pin} reason=${a.reason} .strict=${true} .kid=${true} .quiet=${true} @ok=${() => { if (this._pinAsk !== a) return; this._pinAsk = null; a.run(); }} @cancel=${() => { if (this._pinAsk === a) this._pinAsk = null; }}></fh-pin>`))(this._pinAsk) : nothing}`;
  }
}
if (!customElements.get('fh-morning')) customElements.define('fh-morning', FhMorning);
