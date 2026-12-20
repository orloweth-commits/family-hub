import { LitElement, html, svg, css, unsafeCSS, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { styles } from './styles';
import { LookController, getLook, lookArt } from './looks';
import { icon } from './icons';
import { avatarCss, decodeLook, renderAvatar, unlocksBetween, growBetween, applyItem, type Look, type Unlock } from './avatar';
import { confetti, fxCss } from './fx';
import { addDays, fmtDow, fmtTime, sameDay, startOfDay } from './dates';
import { spendAndOwe, undoSpend, FREE_UNDO_MS, keepSpend, keptSpends, dropSpend, pruneSpends, openPresses, SpendRefused, type KeptSpend } from './spend';
import { spentThisWeek, noteSpend, unnoteSpend, backDay, starsAdded, pointsNow, pointsAdded, untickSpent, SPENT_SAY, SPENT_SAY_PIC } from './rewards';
import { calShows, isPrivate, kidEntities, num, slotVar, type CalendarConfig, type Hass, type KidConfig, type RewardConfig, type SignOff } from './types';
import { spark } from './sparks';
import { houseDay, schoolCalKey, todayList, bedtimeFor, hm, changed, linger, watched, inTime, SlowError, daySlot, FitController, minsNow, parseChore, say, say as sayLine, scrollCue, sfx, windDown, motion, ymd, fitBox, reachLine, NOW_TALL, NOW_MIN, TICK_HOLD_MS, TICK_SETTLE_MS, doneSay, askedSay, ALL_DONE_SAY, JAR_SAY, FIRST_SAY, firstWords, showLine, readMs, failLine, failShown, toastShut, CHECKING_SHOW, CHECKING_SAY, type FailKey, type Chore, type ParsedChore, type Sfx, type Slot } from './util';
import { followList, houseUp, keep, kept } from './house';
import { allDoneSaid, keepAllDone, keepTicks, keepTimer, keptTimer, paying, practiceDoneLine, practiceWaitLine, tell, told, tickAndPay, TickRefused, type Practice } from './practice';
import { JAR, JAR_RULE, jarAdded, jarBase, jarPic } from './jar';
import './studio';
import { catalogueOf, itemEmoji, WARDROBE } from './wardrobe';
import type { ArtConfig } from './artlib';
import { KID_SAY, kidRest, onUnlock, ownDevice, parentUnlocked, unlockLeft } from './pin';
import { answerToldHere, askParse, askReady, newAskId, openAsks, sendAsk, takeBackAsk, waitWhy, type Answer, type Ask, type Verdict } from './approve';
/** a line of the asks list, as Home Assistant gives it */
type AskItem = { uid?: string; summary: string; status: string; description?: string | null };
import { BRING_HEAD, bringCss, bringTile, tileOf } from './bring';
import { NOTE_FOLD, foldUntil, noteHeld, noteSaidHere, notesFor, notesReady, seeNote, type Note } from './noticed';
import { eventKey, picOf, rewardKey } from './pics';
import { seeTerm, termFold, termFolds, termFor, termParse, termShows, termWeekLine, termWords, type TermRec } from './term';

/** (batch 10, N6) `priv`: one of his own calendar's events that is private, shown as "Private" with its day and time only, never tapped */
interface KEvent { title: string; start: Date; end?: Date; allDay: boolean; family: boolean; priv?: boolean }

/** Picture-mode icons for common jobs (first keyword match wins). */
const PICS: [RegExp, string][] = [
  [/teeth|tooth/i, '🪥'], [/hair|comb/i, '💇'], [/hands|soap/i, '🧼'], [/toilet|wee\b/i, '🚽'], [/pyjama|pjs/i, '🩳'], [/dress|clothes|uniform/i, '👕'],
  [/jumper|jacket|coat/i, '🧥'], [/lunch/i, '🥪'], [/drink bottle|water bottle|bottle/i, '🥤'], [/bowl|breakfast|dish(?!washer)|plate|sink/i, '🥣'], [/toy|lego/i, '🧸'],
  [/shoe|sock/i, '👟'], [/hat|sunscreen/i, '🧢'], [/story|book|read|library/i, '📚'], [/make (my |your )?bed|\bbed\b/i, '🛏️'], [/bath|shower|wash/i, '🛁'],
  [/dishwasher/i, '🍽️'], [/table/i, '🍽️'], [/bag|pack/i, '🎒'], [/trumpet/i, '🎺'], [/piano|keyboard/i, '🎹'], [/guitar/i, '🎸'], [/clarinet|practice|music/i, '🎵'],
  [/homework|school|spelling|maths/i, '✏️'], [/tidy|clean|room/i, '🧹'], [/scooter|bike/i, '🛴'], [/swim/i, '🏊'], [/soccer|footy|training|sport/i, '⚽'],
  [/dog|cat|pet|feed/i, '🐾'], [/plant|garden|water/i, '🪴'], [/bin|rubbish|recycling/i, '🗑️'], [/light/i, '💡']
];
/** (batch 13) how many are left, said to a child who cannot read */
const NUM_WORDS: Record<number, string> = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten' };
/** A job's picture: the one chosen for it, else the first keyword match. */
export const picFor = (s: string | { summary: string; pic?: string }): string => (typeof s === 'string' ? undefined : s.pic) ?? jobKeyword(typeof s === 'string' ? s : s.summary) ?? '⭐';
/** (batch 76) the keyword table's picture for a job, if any (a job with none gets a picture chosen at night) */
export const jobKeyword = (summary: string): string | undefined => PICS.find(([re]) => re.test(summary))?.[1];
/** Pictures for what is coming up, for a child who cannot read (first keyword match wins). */
const EVENT_PICS: [RegExp, string][] = [
  [/birthday|party/i, '🎂'], [/swim|pool/i, '🏊'], [/soccer|footy|football/i, '⚽'], [/tennis/i, '🎾'], [/cricket/i, '🏏'], [/dentist|tooth/i, '🦷'], [/doctor|check-up|\bgp\b/i, '🩺'],
  [/library|book|story/i, '📚'], [/music|band|trumpet|clarinet|piano|concert|choir/i, '🎵'], [/dance/i, '💃'], [/nan\b|nanna|grandma|grandad|granny|pop\b/i, '👵'], [/pizza/i, '🍕'], [/dinner|lunch|breakfast|picnic/i, '🍽️'],
  [/camp|holiday|trip/i, '🏕️'], [/movie|film|cinema/i, '🎬'], [/zoo|excursion|bus/i, '🚌'], [/beach/i, '🏖️'], [/park|scooter|play/i, '🛴'], [/hair/i, '💇'], [/christmas/i, '🎄'], [/easter/i, '🐣'],
  [/kindy|school|assembly|orientation|class/i, '🏫'], [/\bbins?\b|rubbish|recycling/i, '🗑️'], [/sport|training|carnival|gym/i, '🏅'], [/paint|art|craft/i, '🎨']
];
/** (batch 76) an event's picture: one chosen at night for its title, else the keyword table, else the calendar */
export const eventPic = (title: string): string => picOf(eventKey(title)) ?? eventKeyword(title) ?? '📅';
export const eventKeyword = (title: string): string | undefined => EVENT_PICS.find(([re]) => re.test(title))?.[1];
const t12 = (s: string): string => { const m = hm(s), h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const SLOT_NAME: Record<Slot, string> = { am: 'Morning', after: 'After school', bed: 'Bedtime', any: 'Any time' };
/** (batch 71) the day board's parts, in the day's order, and the picture on each one's line */
const BOARD_PARTS: Slot[] = ['am', 'after', 'bed'];
/** (batch 75, R-064) a child's one name for asking for a parent, by day and in wind-down */
export const TALK = 'Talk to a parent';
/** (batch 75) how long a face's follow-up question stays open untouched */
export const FEEL_OPEN_MS = 20_000;
/** (batch 75) a reading child's Studio button while his jobs come first: no count (the day ring is the page's one count) */
export const STUDIO_AFTER = 'Studio after your jobs';
/** (batch 42, R-061) a tap on that locked button: the jobs that count are ringed, and this line says so. In the morning window it says when */
export const STUDIO_FIRST = 'These come first, then the Studio.';
export const STUDIO_PM = 'The Studio opens this afternoon.';
/** (batch 42) how long the jobs that count stay ringed */
export const RING_MS = 3000;
/** (batch 42, R-061) a tap on "Asked": the line and its Undo stand at least this long (section 4: a way back lasts 8 s) */
export const ASK_UNDO_MS = 8000;
/** (batch 42, R-061) what "N to go" says: a job of today's that covers it, else the one that gets him closest */
export const coverWords = (gap: number, left: { summary: string; pts: number }[]): string => {
  const pay = left.filter((c) => c.pts > 0);
  if (!pay.length) return 'Today’s jobs are done: more tomorrow.';
  const fit = pay.filter((c) => c.pts >= gap).sort((x, y) => x.pts - y.pts)[0];
  if (fit) return `${fit.summary} would do it: +${fit.pts}.`;
  const big = [...pay].sort((x, y) => y.pts - x.pts)[0];
  return `${big.summary} gets you closer: +${big.pts}.`;
};
const PART_PIC: Record<Slot, string> = { am: '☀️', after: '🎒', bed: '🌙', any: '🕐' };
const FEELINGS: [string, string][] = [['😄', 'great'], ['🙂', 'good'], ['😐', 'okay'], ['😟', 'worried'], ['😢', 'sad']];
/** Pre-readers get three big faces and hear the question. */
const FEELINGS_3: [string, string][] = [['😄', 'happy'], ['😐', 'okay'], ['😢', 'sad']];
const FEEL_KIND = (f: string): 'up' | 'mid' | 'down' => (['great', 'good', 'happy'].includes(f) ? 'up' : f === 'okay' ? 'mid' : 'down');
/** how long a tick can be taken back without a parent (the morning board's Undo arrow keeps the same ten minutes: batch 27) */
export const UNDO_MS = 10 * 60_000;
/** (batch 15) how long a parent holds the Undo arrow, or a done job in a parent's list (and the board's arrow: batch 27) */
export const UNDO_HOLD_MS = 1500;
/** (batch 28, R-043) on a school morning, after his routine, a job is offered only if its minutes and this spare fit before he leaves */
export const FIT_SPARE_MIN = 5;
/** (batch 28) a job that gives no minutes counts as this many */
export const NO_MINUTES_AS = 10;

export const DEFAULT_REWARDS: RewardConfig[] = [{ name: 'Pick the family movie', cost: 100 }, { name: 'Choose Friday dinner', cost: 80 }];

/** Pictures for rewards that have none of their own: each row gets a different one, so a non-reader can tell them apart. */
const REWARD_PICS = ['🎬', '🍕', '🎈', '🍦', '🧩', '🚲', '🎨', '⚽'];
/* drawn, so they keep their shape and contrast in every look: a star (filled or empty), a tick, a cross, a speaker and a ticked list */
const STAR_D = 'M12 2.800l2.850 5.900 6.450.900-4.700 4.550 1.150 6.450L12 17.500l-5.750 3.100 1.150-6.450L2.700 9.600l6.450-.900z';
const starSvg = (on: boolean, s = 20): TemplateResult => html`<svg class="sstar ${on ? 'lit' : ''}" viewBox="0 0 24 24" width=${s} height=${s} aria-hidden="true"><path d=${STAR_D}></path></svg>`;
/** (batch 41, R-057) a word-only control on a picture-mode child's page: a picture as large as his faces (it takes the faces' own size),
 *  with its word under it. The button carries the class `pwb`. */
const pw = (pic: string | TemplateResult, word: string | TemplateResult): TemplateResult => html`<span class="pw"><span class="pwi" aria-hidden="true">${pic}</span><span class="pww">${word}</span></span>`;
/** (batch 41, R-058) the product's own calendar page, with today's number on it */
const calSvg = (d: Date): TemplateResult => html`<svg class="calpic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="3" fill="#fff" stroke="#46505c" stroke-width="1.6"></rect><path d="M3 9.5V7.5a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2z" fill="#e5484d" stroke="#46505c" stroke-width="1.6" stroke-linejoin="round"></path><path d="M8 3v3M16 3v3" stroke="#46505c" stroke-width="1.8" stroke-linecap="round"></path><text x="12" y="18.6" text-anchor="middle" font-size="9" font-weight="800" fill="#1f2933" font-family="system-ui, sans-serif">${d.getDate()}</text></svg>`;
/** (batch 41, R-057) more cards to come: the picture on his bar */
const moreSvg = html`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke-linejoin="round"><rect x="7.5" y="3" width="13" height="13" rx="2.5" fill="#dfe7f0" stroke="#46505c" stroke-width="1.5"></rect><rect x="5.5" y="5.5" width="13" height="13" rx="2.5" fill="#eef3f8" stroke="#46505c" stroke-width="1.5"></rect><rect x="3.5" y="8" width="13" height="13" rx="2.5" fill="#fff" stroke="#46505c" stroke-width="1.5"></rect></svg>`;
const heartSvg = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="#ef476f" stroke="#8a1c3a" stroke-width="1.2"></path></svg>`;
/** (batch 41, R-058) part of a star: the empty star with its left `f` (0 to 1) filled, as half a star is drawn */
const partStar = (f: number, s = 20): TemplateResult => html`<svg class="sstar part" data-part=${String(Math.round(f * 100) / 100)} viewBox="0 0 24 24" width=${s} height=${s} aria-hidden="true"><path d=${STAR_D}></path><svg class="sstar lit" x="0" y="0" width=${24 * f} height="24" viewBox="0 0 ${24 * f} 24"><path d=${STAR_D}></path></svg></svg>`;
/** (batch 41, R-058) what a job is worth, drawn: its whole stars, then the part of one that is left */
const worthStars = (pts: number, st: number, s: number): TemplateResult[] => { const w = Math.floor(pts / st), f = (pts - w * st) / st;
  return [...Array.from({ length: w }, () => starSvg(true, s)), ...(f > 0 ? [partStar(f, s)] : [])]; };
const worthWords = (pts: number, st: number): string => { const w = Math.floor(pts / st), f = (pts - w * st) / st;
  return [w ? `${w} star${w === 1 ? '' : 's'}` : '', f ? (f === 0.5 ? (w ? 'and a half' : 'Half a star') : (w ? 'and part of one' : 'Part of a star')) : ''].filter(Boolean).join(' '); };
const tickSvg = (s = 16): TemplateResult => html`<svg viewBox="0 0 24 24" width=${s} height=${s} fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M5 12.500l4.500 4.500L19 7.500"></path></svg>`;
/** (batch 32) a spend or ask question nobody answers closes after this long (it covers the youngest's tab bar) */
const SPEND_OPEN_MS = 20_000;
/** (batch 32) the youngest's pager arrows: a plain arrow, pointing the way the tiles move in */
const pageArrow = (d: 1 | -1): TemplateResult => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${d > 0 ? 'M5 12h13M12 6l6 6-6 6' : 'M19 12H6M12 6l-6 6 6 6'}></path></svg>`;
const crossSvg = html`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>`;
const speakerSvg = (s = 26): TemplateResult => html`<svg viewBox="0 0 24 24" width=${s} height=${s} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" fill="currentColor"></path><path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"></path></svg>`;
const listSvg = html`<svg viewBox="0 0 48 48" width="56" height="56" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="5" width="32" height="38" rx="5" fill="#fff" stroke="#3d4a5c" stroke-width="2.500"></rect><path d="M14 16l3 3 5-6M14 27l3 3 5-6" stroke="#15803d" stroke-width="3.500"></path><path d="M27 17h8M27 28h8M15 37h20" stroke="#3d4a5c" stroke-width="2.500"></path></svg>`;

const lsGet = <T>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v) as T; } catch { return d; } };
/** "Start with me": minutes on the clock to get a job going */
const WEDGE_MIN = 2;
/** What the feelings card asks next, shown and (for a child who cannot read) spoken. */
const FEEL_ASK: Record<'up' | 'mid' | 'down', string> = { up: 'Lovely! Want to tell someone about it?', mid: 'Thanks for telling me. Anything you need?', down: 'Thanks for telling me. That sounds hard. A hug or a chat might help.' };
const lsSet = (k: string, v: unknown): void => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

export class FhKid extends LitElement {
  readonly lookCtl = new LookController(this);
  readonly fitCtl = new FitController(this as never);
  static styles = [styles, bringCss, css`
    :host { display: flex; gap: 16px; flex: 1; min-height: 0; position: relative; }
    .hero { width: 330px; flex-shrink: 0; border-radius: 28px; padding: 16px 18px; display: flex; flex-direction: column; align-items: center; gap: 10px; position: relative; overflow: hidden; }
    /* a short screen (a laptop inside Home Assistant): the hero card closes its gaps a little, so the studio button at its foot is never cut by the card's edge */
    @media (max-height: 700px) { :host([data-shape='wide']:not([data-n3])) .hero { gap: 6px; padding-top: 10px; padding-bottom: 10px; } }
    .hero::before { content: ''; position: absolute; inset: -40% -20% auto; height: 70%; background: radial-gradient(closest-side, color-mix(in srgb, var(--kid) 45%, transparent), transparent); pointer-events: none; }
    .name { font-size: var(--fs-6); font-weight: var(--w-heavy, 800); line-height: 1; min-width: 0; overflow-wrap: anywhere; text-align: center; text-wrap: balance; }
    .rank { padding: 6px 12px; border-radius: 999px; background: var(--kid); color: #fff; font-size: var(--fs-2); font-weight: var(--w-heavy, 800); letter-spacing: .02em; }
    .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; }
    .stat { border-radius: 18px; background: var(--chip); padding: 10px 12px; display: flex; flex-direction: column; gap: 4px; position: relative; }
    .stat b { font-family: 'Bricolage Grotesque', sans-serif; font-size: var(--fs-5); font-weight: var(--w-heavy, 800); line-height: 1; font-variant-numeric: tabular-nums; }
    .stat span { font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); }
    /* good days: one filled dot for each day earned, and nothing drawn for the days that were not */
    .dots { display: flex; gap: 5px; min-height: 14px; }
    .dots i { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--ink2); }
    .dots i.g { background: var(--ok); border-color: var(--ok); }
    .daybtns { display: grid; grid-template-columns: repeat(7, 76px); gap: 10px; }
    .daybtns button { height: 84px; border-radius: 18px; background: var(--chip); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: var(--fs-2); font-weight: var(--w-bold, 700); }
    .daybtns button[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); }
    .daybtns button span { font-size: var(--fs-2); font-weight: var(--w-semi, 600); }
    .nextup { width: 100%; display: flex; align-items: center; gap: 10px; border-radius: 18px; background: var(--chip); padding: 8px 12px 8px 8px; }
    .jobs { flex: 1; min-width: 0; border-radius: 28px; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; }
    .list { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 8px; padding-right: 2px; }
    /* a long list tightens before it scrolls: closer rows, then two columns */
    .list[data-fit] { gap: 5px; }
    .list[data-fit] .sec { margin-top: 1px; }
    .list[data-fit] .job { min-height: 46px; padding-top: 4px; padding-bottom: 4px; }
    .list[data-fit] .job .box { width: 28px; height: 28px; }
    .list[data-fit] .job .t { font-size: var(--fs-3); }
    .list[data-fit] .pic { min-height: 148px; }
    .list[data-fit] .pic .e { font-size: var(--fs-d4); }
    .list[data-fit='2'], .list[data-fit='3'] { display: grid; grid-template-columns: 1fr 1fr; column-gap: 10px; align-content: start; }
    .list[data-fit='2'] > :not(.job), .list[data-fit='3'] > :not(.job), .list[data-fit='2'] > .job:has(.play), .list[data-fit='3'] > .job:has(.play) { grid-column: 1 / -1; }
    :host([data-shape='tall']) { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: auto minmax(0, 1fr); }
    :host([data-shape='tall']) .hero { width: auto; grid-column: 1; grid-row: 1; }
    :host([data-shape='tall']) .side { width: auto; grid-column: 2; grid-row: 1; max-height: 560px; }
    :host([data-shape='tall']) .jobs { grid-column: 1 / -1; grid-row: 2; }
    /* tablets narrower than the canvas: the side columns narrow first; under 900 px the jobs come first at full width and the page scrolls */
    :host([data-shape='wide'][data-n1]) .hero { width: 290px; }
    :host([data-shape='wide'][data-n1]) .side { width: 272px; }
    :host([data-shape='wide'][data-n2]) .hero { width: 256px; padding: 14px 12px; }
    :host([data-shape='wide'][data-n2]) .side { width: 256px; }
    :host([data-shape='wide'][data-n2]) .side > .card { padding: 12px; }
    :host([data-n1]) .feel button, :host([data-n1]) .side .round { flex-shrink: 0; min-width: 44px; }
    :host([data-shape='wide'][data-n3]) { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: minmax(max-content, 1fr) max-content; overflow-y: auto; gap: 12px; scrollbar-width: none; }
    :host([data-shape='wide'][data-n3]) .jobs { grid-column: 1 / -1; grid-row: 1; }
    :host([data-shape='wide'][data-n3]) .hero { width: auto; grid-column: 1; grid-row: 2; }
    :host([data-shape='wide'][data-n3]) .side { width: auto; grid-column: 2; grid-row: 2; max-height: none; overflow: visible; }
    :host([data-shape='wide'][data-n3]) .list, :host([data-shape='wide'][data-n3]) .focus { overflow: visible; flex: none; }
    :host([data-shape='wide'][data-n3]) .side > .tabcard { overflow: visible; }
    /* portrait and shorter than its canvas: the jobs keep a usable height (the side column scrolls inside itself), and the page scrolls a little if it must */
    :host([data-shape='tall'][data-n3]:not([data-phone])) { grid-template-rows: max-content minmax(auto, 1fr); overflow-y: auto; gap: 12px; scrollbar-width: none; }
    :host([data-shape='tall'][data-n3]:not([data-phone])) .jobs { min-height: 400px; }
    /* one job at a time is never cut off: the card grows to hold Now, Next and "Show all" (a look's Now card may be taller), and the page scrolls */
    :host([data-shape='tall'][data-n3]:not([data-phone])) .jobs:has(> .focus) { min-height: max-content; }
    :host([data-shape='tall'][data-n3]:not([data-phone])) .focus { flex: none; overflow: visible; }
    :host([data-shape='tall'][data-n3]:not([data-phone])) .side { max-height: 440px; }
    :host([data-phone]) { display: flex; flex-direction: column; gap: 12px; flex: none; }
    :host([data-phone]) .jobs { order: 1; flex: none; }
    :host([data-phone]) .hero { order: 2; }
    :host([data-phone]) .side { order: 3; max-height: none; overflow: visible; }
    :host([data-phone]) .list, :host([data-phone]) .focus { overflow: visible; flex: none; display: flex !important; }
    :host([data-phone]) .picwrap { min-height: 230px; flex: none; }
    :host([data-phone]) .celebrate { position: fixed; border-radius: 0; }
    :host([data-phone]) .daybtns { grid-template-columns: repeat(4, 1fr); }
    .sec { display: flex; align-items: baseline; gap: 8px; margin-top: 6px; }
    .sec h2 { font-size: var(--fs-3); font-weight: var(--w-heavy, 800); }
    .sec span { font-size: var(--fs-2); color: var(--ink2); font-weight: var(--w-semi, 600); }
    /* (phone review) on a phone a heading keeps to one line and its note goes underneath when the two do not fit side by side */
    :host([data-phone]) .sec { flex-wrap: wrap; row-gap: 0; } :host([data-phone]) .sec h2 { white-space: nowrap; }
    .job { display: flex; align-items: center; gap: 14px; padding: 10px 14px; min-height: 54px; flex-shrink: 0; border-radius: 18px; background: var(--chip); text-align: left; width: 100%; position: relative; }
    /* the touch is answered on the way down, before Home Assistant or even the click: the tile lights and the check pops */
    .job[data-just], .pic[data-just] { background: var(--chip-strong); }
    .pic[data-just] .e { transform: scale(.94); }
    /* a tap the double-tap guard swallowed still gets an answer: the check shakes its head */
    [data-nope] .check, [data-nope] .tick, [data-nope] .fbox { animation: nope var(--m-4, 400ms) ease; }
    @keyframes nope { 20%, 60% { transform: translateX(calc(-5px * var(--m-d, 1))); } 40%, 80% { transform: translateX(calc(5px * var(--m-d, 1))); } }
    .job .box { width: 34px; height: 34px; border-radius: 50%; border: 2.5px solid var(--ink2); flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: var(--on-ok, #fff); font-weight: var(--w-heavy, 800); transition: background-color var(--m-2, 160ms) ease, border-color var(--m-2, 160ms) ease, transform var(--mt-3, 240ms) var(--e-spring, ease); }
    /* a tap anywhere on the row ticks the job (the row listens; the button inside keeps it reachable by keyboard and screen reader) */
    .job { cursor: pointer; }
    .job > .hit { display: flex; align-items: center; gap: 14px; flex: 1; min-width: 0; text-align: left; min-height: 44px; }
    .job.now { box-shadow: inset 0 0 0 2.5px var(--kid); }
    .pic.now { box-shadow: 0 0 0 4px var(--kid); }
    /* the ring round the job he is on is his colour, which is deep: on a dark row it is lifted so it still reads as a ring */
    :host([data-dark]) .job.now { box-shadow: inset 0 0 0 2.5px color-mix(in srgb, var(--kid) 55%, #fff); } :host([data-dark]) .pic.now { box-shadow: 0 0 0 4px color-mix(in srgb, var(--kid) 55%, #fff); }
    .focus { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; overflow: hidden; padding: 6px; margin: -6px; }
    .focus .label { font-size: var(--fs-2); margin-top: 4px; }
    /* a short panel: Now and Next shrink in steps (fitBox) before anything is cut off */
    .focus[data-fit] { gap: 6px; --fit: 1; }
    .focus[data-fit] .label { margin-top: 0; }
    .focus[data-fit] .picwrap { min-height: 132px; }
    .focus[data-fit] .pic.big { flex-direction: row; gap: 18px; padding: 8px 96px 8px 18px; }
    .focus[data-fit] .pic.big .e { font-size: var(--fs-d5); line-height: 1.1; }
    .focus[data-fit] .pic.small { flex-basis: 76px; padding-top: 4px; padding-bottom: 4px; }
    .focus[data-fit] .pic.small .e { font-size: var(--fs-d2); line-height: 1.1; }
    .focus[data-fit='2'] .job.big, .focus[data-fit='3'] .job.big { min-height: 72px; padding-top: 10px; padding-bottom: 10px; }
    .label { font-size: var(--fs-2); }
    .pill { font-size: var(--fs-2); }
    /* (batch 37, R-032) wind-down: the day's family jobs in one quiet line under the bedtime routine, a list of its own */
    .famline { flex: none; max-height: 40%; overflow: auto; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding-top: 10px; border-top: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); }
    .famline .fl { flex-basis: 100%; font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); }
    .famline .fjob { gap: 8px; max-width: 100%; min-width: 0; } .famline .fjob > span:not(.fbox) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; } .famline .fjob[aria-pressed='true'] { color: var(--ink2); } .famline .fjob .fbox { display: inline-flex; width: 20px; height: 20px; border-radius: 6px; align-items: center; justify-content: center; border: 2px solid color-mix(in srgb, var(--ink) 30%, transparent); }
    .job.big { min-height: 96px; padding: 16px 18px; }
    .job.big .box { width: 52px; height: 52px; font-size: var(--fs-5); }
    .job.big .t { font-size: var(--fs-5); font-weight: var(--w-bold, 700); }
    .job.soonjob { opacity: .82; }
    /* (batch 71) a reading child's day board: Routines (this part of the day open, the others one line each), Practice and Jobs, side by side.
       Rows about 48 px, words at --fs-2 (15 px at the wall). Each column scrolls inside itself only when it must, and says how many more */
    :host([data-board][data-shape='wide']:not([data-n1]):not([data-n2]):not([data-n3])) .hero { width: 272px; }
    .jobs.daybd { container-type: inline-size; }
    .board { flex: 1; min-height: 0; display: grid; grid-template-columns: var(--bt, minmax(0, 1fr)); grid-template-rows: minmax(0, 1fr); gap: 10px; }
    .bcol { display: flex; flex-direction: column; gap: 6px; min-height: 0; min-width: 0; }
    .bcol > .bh { font-size: var(--fs-3); font-weight: var(--w-heavy, 800); padding: 0 2px; }
    .bcol > .bh .sec { margin: 0; flex-wrap: wrap; row-gap: 0; }
    .bcol > .bh .sec h2 { font-size: var(--fs-3); }
    .bcol > .bh .sec span { font-size: var(--fs-1); }
    .blist { flex: 1 1 auto; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 6px; padding: 2px; margin: -2px; scrollbar-width: none; }
    .board .job { min-height: 48px; padding: 4px 8px 4px 10px; gap: 8px; border-radius: 14px; }
    .board .job > .hit { gap: 10px; min-height: 44px; }
    .board .job .box { width: 26px; height: 26px; border-width: 2px; }
    .board .job .t { font-size: var(--fs-2); font-weight: var(--w-semi, 600); line-height: 1.2; overflow-wrap: break-word; }
    .board .job .hit > span[aria-hidden='true'] { font-size: var(--fs-3) !important; }
    .board .job .plus { font-size: var(--fs-1); padding: 2px 8px; }
    .board .job .play { font-size: var(--fs-1); min-height: 44px; padding: 0 10px; }
    .board .job .play.wedge { white-space: nowrap; }
    /* a narrow column: the timer or "Start with me" goes under the words rather than over them */
    .board .job { flex-wrap: wrap; row-gap: 2px; }
    .board .job > .hit { flex: 1 1 0; min-width: 0; }
    .board .job:has(> .play) > .hit { flex-basis: calc(100% - 70px); }
    .board .job > .play, .board .job > .plus { flex: none; }
    .board .job > .play { margin-left: auto; }
    .bpart { display: flex; flex-direction: column; gap: 6px; }
    .bpart > h3 { font-size: var(--fs-2); font-weight: var(--w-heavy, 800); color: var(--ink2); padding: 2px 2px 0; display: flex; gap: 6px; }
    .fold { min-height: 46px; display: flex; align-items: center; gap: 8px; padding: 4px 12px; border-radius: 14px; background: color-mix(in srgb, var(--chip) 60%, transparent); font-size: var(--fs-2); font-weight: var(--w-bold, 700); text-align: left; width: 100%; flex-shrink: 0; color: var(--ink2); }
    .fold b { color: var(--ink); font-weight: var(--w-heavy, 800); }
    .fold .chev { margin-left: auto; opacity: .7; }
    /* (batch 75) a part of the day that is over: quieter (no fill, a thin line, no heavy name), below what is still to come */
    .fold[data-past] { background: transparent; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--ink2) 30%, transparent); font-weight: var(--w-semi, 600); }
    .fold[data-past] b { color: var(--ink2); font-weight: var(--w-bold, 700); }
    .bmore { font-size: var(--fs-1); font-weight: var(--w-bold, 700); color: var(--ink2); text-align: center; min-height: 0; }
    .bmore:empty { display: none; }
    .bnone { font-size: var(--fs-2); color: var(--ink2); padding: 8px 4px; }
    /* the iPad: two columns, Routines then Practice over Jobs; a phone: one column, in the wall's order, and the page scrolls */
    @container (max-width: 600px) {
      .board { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
      .bcol[data-col='routines'] { grid-column: 1; grid-row: 1 / -1; }
      .bcol[data-col='practice'] { grid-column: 2; grid-row: 1; max-height: 300px; }
      .board:not(:has(.bcol[data-col='jobs'])) .bcol[data-col='practice'] { grid-row: 1 / -1; max-height: none; }
      .bcol[data-col='jobs'] { grid-column: 2; grid-row: 2; }
      .board:not(:has(.bcol[data-col='practice'])) .bcol[data-col='jobs'] { grid-row: 1 / -1; }
    }
    @container (max-width: 420px) {
      .board { display: flex; flex-direction: column; }
      .bcol { flex: none; } .blist { overflow: visible; flex: none; }
    }
    :host([data-phone]) .board { display: flex !important; flex-direction: column; flex: none; }
    :host([data-phone]) .bcol { flex: none; } :host([data-phone]) .blist { overflow: visible; flex: none; }
    /* (batch 71) the youngest's strip: every picture of this part of the day, his jobs after a line; a done one greyed with its tick. A tap says it */
    .strip { display: flex; flex-wrap: wrap; gap: 8px; flex: none; padding: 4px 2px; align-items: stretch; }
    .strip .spic { position: relative; min-width: 72px; min-height: 72px; width: 72px; border-radius: 18px; background: var(--chip); display: flex; align-items: center; justify-content: center; flex: none; }
    .strip .spic .e { font-size: var(--fs-d1); line-height: 1; }
    .strip .spic[data-done] .e { opacity: .35; filter: grayscale(1); }
    .strip .spic .stick { position: absolute; right: 4px; bottom: 4px; width: 26px; height: 26px; border-radius: 50%; background: var(--ok); color: var(--on-ok, #fff); display: flex; align-items: center; justify-content: center; }
    .strip .spic.now { box-shadow: inset 0 0 0 3px var(--kid); }
    .strip .sdiv { width: 3px; border-radius: 2px; background: var(--track); flex: none; margin: 8px 2px; }
    /* (batch 72) first the routine, then the jobs: a job that waits is dimmed (its words in the second ink, never faded below it), with one line and a padlock */
    .job.row[data-locked] { background: color-mix(in srgb, var(--chip) 45%, transparent); box-shadow: none; }
    .job.row[data-locked] .t { color: var(--ink2); }
    .job.row[data-locked] .box { border-style: dashed; border-color: var(--ink2); }
    .job.row[data-locked] .plus, .job.row[data-locked] .play { color: var(--ink2); border-color: var(--ink2); }
    .bfirst { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; line-height: 1.2; flex: none; padding: 4px 10px; min-height: 44px; border-radius: 14px; font-size: var(--fs-2); font-weight: var(--w-bold, 700); background: color-mix(in srgb, var(--chip-strong, var(--chip)) 85%, transparent); }
    .bfirst .bflock { display: inline-flex; color: var(--ink2); flex: none; }
    .bfirst .bft { flex: 1 1 0; min-width: 8em; text-wrap: balance; }
    .bfirst .pill { min-height: 44px; font-size: var(--fs-1); flex: none; margin-left: auto; }
    .bfirst[data-nudge], .bcol[data-col='routines'][data-nudge] { animation: firstnod var(--m-4, 400ms) var(--e-out, ease) 1; box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 55%, transparent); border-radius: 14px; }
    @keyframes firstnod { 35% { transform: translateY(calc(-5px * var(--m-d, 1))); } 70% { transform: translateY(calc(2px * var(--m-d, 1))); } }
    .bcol[data-opening] > .bh, .strip .spic[data-opening] { animation: firstopen var(--m-5, 600ms) var(--e-out, ease) 1; }
    @keyframes firstopen { 40% { transform: scale(calc(1 + .06 * var(--m-d, 1))); } }
    .strip .spic[data-locked] .e { opacity: .45; }
    .strip .spic .slock { position: absolute; right: 4px; bottom: 4px; width: 26px; height: 26px; border-radius: 50%; background: var(--chip-strong, var(--track)); color: var(--ink); display: flex; align-items: center; justify-content: center; }
    /* the current picture job, with its "read it to me" button in the lower corner where a small child can reach it */
    .picwrap { position: relative; display: flex; flex: 4 1 0; min-height: 204px; max-height: 300px; }
    .picwrap > .pic { flex: 1; width: 100%; min-height: 0; }
    .readme { position: absolute; right: 14px; bottom: 14px; width: 72px; height: 72px; border-radius: 50%; background: var(--chip-strong); color: var(--ink); box-shadow: inset 0 0 0 2.500px var(--ink2), 0 4px 10px rgba(0,0,0,.14); display: flex; align-items: center; justify-content: center; z-index: 1; }
    .readrow { display: flex; justify-content: flex-end; }
    /* (batch 13, R-051) the youngest's Now and Next sit side by side under his reach line, on the page's foot: Now large on the left,
       Next small on the right with the bar under it. Now's height is set from the line (--now-h, _fitReach) and is the same with
       three, two and one job left. The band above them is out of his easy reach and holds nothing to press */
    .focus.reach { justify-content: flex-end; }
    .focus.reach .rgap { flex: 1 1 0; min-height: 0; }
    .nowrow { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); column-gap: 14px; flex: none; }
    .nowcol, .nextcol { display: flex; flex-direction: column; gap: 6px; min-width: 0; min-height: 0; }
    .nowcol { justify-content: flex-end; }
    /* Home Ground's Now card lays its picture beside its words and its "I did it!" button: in a narrow Now column (an iPad, a small
       laptop) it stacks them, as on a phone, with the picture a step smaller so the card keeps its height */
    .nowcol { container-type: inline-size; }
    @container (max-width: 370px) {
      :host([data-look='sports']) .focus.reach .pic.big { grid-template-columns: minmax(0, 1fr); justify-items: center; align-content: center; padding: 10px 12px 12px; text-align: center; row-gap: 4px; }
      :host([data-look='sports']) .focus.reach .pic.big .e { grid-area: auto; font-size: var(--fs-d3) !important; }
      :host([data-look='sports']) .focus.reach .pic.big .pt { grid-area: auto; text-align: center; font-size: var(--fs-4); }
      :host([data-look='sports']) .focus.reach .pic.big .stars { grid-area: auto; justify-content: center; }
      :host([data-look='sports']) .focus.reach .pic.big::after { grid-area: auto; justify-self: stretch; margin: 4px 84px 0 0; height: 52px; }
    }
    .focus.reach .label { margin-top: 0; }
    :host(:not([data-phone]):not([data-shape='tall']):not([data-n3])) .focus.reach .picwrap { flex: none; height: var(--now-h, 204px); min-height: 0; max-height: none; }
    :host(:is([data-phone], [data-shape='tall'], [data-n3])) .focus.reach .picwrap { flex: none; }
    /* the picture takes what the card's height leaves after its name, its stars and its padding, so nothing sits outside the card by day */
    :host(:not([data-phone]):not([data-shape='tall']):not([data-n3])) .focus.reach .pic.big .e { font-size: clamp(64px, calc(var(--now-h, 204px) - 108px), 124px); line-height: 1; }
    /* Obsidian's Jost sets a taller line under the name: its picture gives back another 12 px */
    :host([data-look='obsidian']:not([data-phone]):not([data-shape='tall']):not([data-n3])) .focus.reach .pic.big .e { font-size: clamp(56px, calc(var(--now-h, 204px) - 120px), 112px); }
    .focus.reach .nextcol .pic.small { flex: 1 1 0; min-height: 72px; flex-direction: column; justify-content: center; gap: 4px; padding: 8px 12px; }
    .focus.reach .nextcol .pic.small .e { font-size: var(--fs-d3); line-height: 1; }
    :host([data-look='obsidian']) .focus.reach .nextcol .pic.small .e { font-size: var(--fs-d2); }
    .focus.reach .nextcol .pic.small .pt { font-size: var(--fs-4); text-align: center; }
    .focus.reach .nonext { flex: 1 1 0; }
    .focus.reach .nextcol button.later { flex: none; min-height: 72px; flex-direction: column; justify-content: center; align-items: stretch; gap: 2px; }
    .focus.reach .nextcol button.later[data-act='later-count'] { align-items: center; text-align: center; }
    /* a phone, an upright screen and a narrow one: Now over Next, as before */
    :host(:is([data-phone], [data-shape='tall'], [data-n3])) .focus.reach .rgap { display: none; }
    :host(:is([data-phone], [data-shape='tall'], [data-n3])) .nowrow { display: flex; flex-direction: column; gap: 10px; }
    :host(:is([data-phone], [data-shape='tall'], [data-n3])) .focus.reach .nextcol .pic.small { flex: 0 0 112px; flex-direction: row; justify-content: flex-start; gap: 16px; padding: 10px 20px; }
    :host(:is([data-phone], [data-shape='tall'], [data-n3])) .focus.reach .nextcol .pic.small .pt { text-align: left; }
    :host(:is([data-phone], [data-shape='tall'], [data-n3])) .focus.reach .nonext { display: none; }
    /* a tap on Next points at Now: Next nods, and Now's ring pulses once (calm mode: the ring only) */
    .pic[data-nudge] .e { animation: nextnod var(--m-4, 400ms) ease; }
    @keyframes nextnod { 30% { transform: translateX(calc(-8px * var(--m-d, 1))); } 70% { transform: translateX(calc(4px * var(--m-d, 1))); } }
    .pic.big[data-point] { animation: nowpoint var(--m-5, 900ms) ease; }
    @keyframes nowpoint { 0%, 100% { box-shadow: 0 0 0 4px var(--kid); } 40% { box-shadow: 0 0 0 4px var(--kid), inset 0 0 0 8px var(--kid); } }
    /* (batch 13, R-056) on a picture-mode child's page every button he can press is at least 72 px: the tabs, the bar, the jar, the
       chat pill and the read-the-question buttons take the page's own floor */
    :host([data-pic]) .tab { height: 72px; }
    :host([data-pic]) button.later { min-height: 72px; }
    :host([data-pic]) .jar { min-height: 72px; }
    :host([data-pic]) .feelcard .pill, :host([data-pic]) .wchat .pill { height: 72px !important; }
    :host([data-pic]) .round[data-act='readq'] { width: 72px; height: 72px; flex-shrink: 0; }
    /* (batch 41, R-057) on the youngest's page a word-only control has a picture as large as his faces (their own size token), its word under it */
    .pw { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-width: 0; line-height: 1.1; text-align: center; }
    .pwi { font-size: var(--fs-d1); line-height: 1; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .pwi svg { width: 1em; height: 1em; }
    .pww { font-size: var(--fs-2); font-weight: var(--w-bold, 700); }
    :host([data-pic]) button.pwb { height: auto !important; min-height: 72px; padding-top: 6px; padding-bottom: 6px; justify-content: center; }
    :host([data-pic]) .tab.pwb { flex-direction: column; }
    :host([data-pic]) .rw.ask button.pwb { padding-left: 10px; padding-right: 10px; }
    :host([data-pic]) .feelcard button.pwb { flex: 1 1 0; min-width: 72px; padding-left: 2px; padding-right: 2px; border-radius: 22px !important; }
    :host([data-pic]) .feelcard .pww { white-space: nowrap; font-size: var(--fs-1); letter-spacing: -.01em; }
    .bstars { display: inline-flex; gap: 2px; }
    :host([data-pic]) .notecard [data-act='note-thanks'], :host([data-pic]) .notecard [data-act='note-later'] { height: auto; min-height: 72px; }
    :host([data-pic]) .rw { min-height: 72px; } :host([data-pic]) .rw button { height: 72px; }
    /* (batch 15, R-050) the Undo arrow: 72 px, at the top of his page (above the reach line on the wall), with Home's hold ring and the
       words that say a hold is needed. No callout, no selection, no menu under a long press */
    .undoarr { display: flex; flex-direction: column; align-items: center; flex-shrink: 0; }
    :host([data-pic]) .jobs > div:first-child { min-height: 72px; }
    .undo { position: relative; width: 72px; height: 72px; border-radius: 50%; background: var(--chip); color: var(--ink); display: flex; align-items: center; justify-content: center;
      -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; touch-action: none; }
    .undo .uring { position: absolute; inset: 0; width: 72px; height: 72px; transform: rotate(-90deg); pointer-events: none; }
    .undo .uring circle { fill: none; stroke-width: 5; }
    .undo .uring .trk { stroke: var(--track); }
    .undo .uring .arc { stroke: var(--accent); stroke-linecap: round; stroke-dasharray: 1; }
    .undo:not([data-holding]) .uring .arc { stroke-dashoffset: 1 !important; }
    .uwords { margin-top: 2px; font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); white-space: nowrap; -webkit-user-select: none; user-select: none; }
    .pic.done { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
    .pic[data-holding] { outline: 4px dashed var(--accent); outline-offset: 3px; }
    /* the feelings card keeps its height on the wall (its padding gives the speaker's extra 28 px back), so the two tabs above it stay in the lower half */
    :host([data-pic]:not([data-phone])) .side.low > .feelcard { padding-top: 8px; padding-bottom: 8px; gap: 4px; }
    /* wind-down on a short panel: the column's last step gives back the 72 px chat pill's room from the cards' padding */
    :host([data-pic]) .side[data-fit='3'] > .card:not(.jarcard) { padding-top: 6px; padding-bottom: 6px; }
    .readrow .readme { position: static; }
    .pic.big .e { font-size: 124px; line-height: 1; } :host([data-phone]) .pic.big .e { margin-top: 6px; }
    .pic.big .pt { font-size: var(--fs-5); }
    .pic.small { min-height: 0; flex: 0 0 112px; flex-direction: row; justify-content: flex-start; gap: 16px; padding: 10px 76px 10px 20px; opacity: .85; }
    .pic.small .e { font-size: var(--fs-d4); }
    .pic.small .pt { font-size: var(--fs-4); }
    /* (batch 29, R-048) a school morning: what to bring and wear, the morning board's tiles in one short row under his jobs */
    .bring { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 10px; margin-top: 10px; flex-shrink: 0; }
    .bring .tile { min-width: 64px; min-height: 64px; padding: 4px 8px; border-radius: 14px; display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; background: color-mix(in srgb, var(--accent) 18%, var(--chip)); }
    .bring .te { font-size: var(--fs-6); line-height: 1.1; } .bring .tl { font-size: var(--fs-1); font-weight: var(--w-bold, 700); line-height: 1.1; text-align: center; }
    :host([data-dark]) .bring .tile { background: var(--chip-strong); }
    /* a short screen keeps Now, Next and "Later today" whole: the board's column shows the same things */
    @media (max-height: 760px) { .bring { display: none; } }
    /* (batch 28, R-043) a school morning with his routine done: a tick and the leaving time; the rest of the day under "Later today" */
    .amdone { display: flex; align-items: center; gap: 14px; padding: 18px 20px; border-radius: 18px; background: color-mix(in srgb, var(--ok) 14%, transparent); }
    .amdone .amtick, .amsay .amtick { display: inline-grid; place-items: center; flex: none; color: var(--ok); }
    .amsay { display: flex; flex-direction: column; align-items: center; min-height: 72px; min-width: 72px; padding: 8px 18px; border-radius: 22px; font-size: var(--fs-4); font-weight: var(--w-heavy, 800); }
    .allset { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; }
    .allset .big-e { font-size: var(--fs-d4); animation: hooray var(--m-5, 900ms) cubic-bezier(.3,1.6,.5,1) both; }
    @keyframes hooray { from { transform: scale(calc(1 - .7 * var(--m-d, 1))) rotate(calc(-20deg * var(--m-d, 1))); opacity: 0; } }
    button.later { width: 100%; min-height: 48px; align-items: center; text-align: left; font-size: var(--fs-2); }
    /* all done, in pictures: the child's own character celebrating, and one big button to look back at the day */
    .party { position: relative; display: flex; align-items: center; justify-content: center; line-height: 0; }
    .party .burstart { position: absolute; inset: -18px -70px; width: calc(100% + 140px); height: calc(100% + 36px); }
    .seedone { display: flex; align-items: center; gap: 14px; min-height: 96px; padding: 12px 28px 12px 18px; border-radius: 26px; background: var(--chip-strong); box-shadow: inset 0 0 0 2.500px var(--ink2); font-size: var(--fs-4); font-weight: var(--w-heavy, 800); }
    .feel.three { justify-content: space-around; }
    .feel.three button { font-size: var(--fs-d1); width: 72px; height: 72px; }
    .job.done .box { background: var(--ok); border-color: var(--ok); transform: scale(1.08); }
    .job.done .t { color: var(--ink-done, var(--ink3)); text-decoration: line-through; }
    .job .t { flex: 1; font-size: var(--fs-3); font-weight: var(--w-semi, 600); }
    .plus { font-size: var(--fs-2); font-weight: var(--w-heavy, 800); padding: 5px 10px; border-radius: 999px; background: color-mix(in srgb, var(--kid) 22%, transparent); white-space: nowrap; }
    /* (batch 42, R-061) "Asked" is a button (its line offers Undo); the locked Studio button rings the jobs that count; the line's Undo */
    button.askchip { border: 0; color: inherit; font-family: inherit; cursor: pointer; min-height: 44px; min-width: 44px; display: inline-flex; align-items: center; justify-content: center; }
    .board .job button.askchip { padding: 2px 10px; }
    .job.row[data-ring], .fold[data-ring] { box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 70%, transparent); border-radius: 14px; animation: firstnod var(--m-4, 400ms) var(--e-out, ease) 1; }
    .toast .tundo { flex: none; min-height: 44px; padding: 0 18px; border: 0; border-radius: 22px; background: rgba(255, 255, 255, .2); color: #fff; font: inherit; font-weight: var(--w-bold, 700); cursor: pointer; }
    .grow { background: color-mix(in srgb, var(--ok) 18%, transparent); }
    /* one filled button on the page: the timer of the job to do now. Any other timer is an outlined one. */
    .play { height: 44px; /* token */ padding: 0 16px; border-radius: 999px; background: var(--chip-strong); color: var(--ink); box-shadow: inset 0 0 0 2px var(--primary); font-weight: var(--w-bold, 700); font-size: var(--fs-2); display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
    .now .play:not(.going) { background: var(--primary); color: var(--on-primary); box-shadow: none; }
    /* "Start with me" leads to the tick, it does not compete with it: a quiet button outlined in the action colour, never a second filled one on the row */
    .now .play.wedge:not(.going) { background: var(--chip-strong); color: var(--ink); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--primary) 75%, transparent); }
    .play.wedge .wpl { color: var(--primary); }
    .play.going { height: auto; min-height: 44px; padding: 4px 14px 4px 4px; background: var(--chip-strong); color: var(--ink); font-variant-numeric: tabular-nums; font-size: var(--fs-3); }
    /* (the second review's cut, item 9) on a phone a row with a timer button gives the job's words the whole width and the button a line of its own under them: beside them it covered the title */
    :host([data-phone]) .job:has(> .play) { flex-wrap: wrap; row-gap: 8px; }
    :host([data-phone]) .job:has(> .play) > .hit { flex: 1 1 100%; }
    :host([data-phone]) .job:has(> .play) > .play { margin-left: auto; }
    .later { padding: 10px 14px; border-radius: 16px; background: var(--chip-soft); font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); display: flex; justify-content: space-between; }
    .pics { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 12px; align-content: start; }
    .pic { border-radius: 24px; background: var(--chip); padding: 14px 10px; display: flex; flex-direction: column; align-items: center; gap: 6px; position: relative; min-height: 190px; justify-content: center; }
    .pic .pt { font-size: var(--fs-3); font-weight: var(--w-bold, 700); text-align: center; }
    .pic .e { font-size: var(--fs-d5); line-height: 1.1; transition: transform var(--mt-3, 240ms) cubic-bezier(.2,1.6,.4,1); }
    .pic.done { background: color-mix(in srgb, var(--ok) 25%, var(--chip)); }
    .pic.done .e { transform: scale(.85) rotate(-8deg); opacity: .6; }
    .pic .tick { position: absolute; top: 12px; right: 12px; width: 52px; height: 52px; box-sizing: border-box; border-radius: 50%; background: var(--ok); color: var(--on-ok, #fff); display: flex; align-items: center; justify-content: center; font-size: var(--fs-4); font-weight: var(--w-heavy, 800); animation: avPop var(--m-4, 400ms) cubic-bezier(.2,1.4,.4,1); }
    /* (the second review's cut, item 8) not done yet: the morning board's hollow circle, 3 px of the second ink, nothing inside */
    .pic .tick[data-off] { background: transparent; border: 3px solid var(--ink2); animation: none; }
    .pic.small .tick { width: 44px; height: 44px; top: 50%; right: 16px; translate: 0 -50%; }
    .pic.big .tick { width: 64px; height: 64px; top: 16px; right: 16px; } .pic.big .tick[data-off] { border-width: 3.5px; }
    .pics .pic .tick { width: 44px; height: 44px; top: 10px; right: 10px; }
    .stars { display: inline-flex; flex-wrap: wrap; justify-content: center; gap: 2px; line-height: 0; }
    .sstar path { fill: none; stroke: var(--ink2); stroke-width: 1.800; stroke-linejoin: round; }
    .sstar.lit path { fill: #f5b301; stroke: #8a5a00; stroke-width: 1.500; }
    .avph { display: block; width: 186px; max-width: 100%; aspect-ratio: 200 / 240; border-radius: 22px; background: var(--chip-soft); }
    .lowrow { display: flex; gap: 8px; width: 100%; flex-shrink: 0; z-index: 1; }
    /* (batch 75) a reading child's "Talk to a parent", over his Studio button */
    .talkrow { margin-top: auto; width: 100%; flex-shrink: 0; z-index: 1; display: flex; }
    .talkrow .talk { flex: 1 1 0; min-width: 0; height: 48px !important; font-size: var(--fs-2) !important; gap: 8px; }
    .askbtn { flex: 1 1 0; min-width: 0; min-height: 72px; flex-shrink: 0; border-radius: 22px; background: var(--chip-strong); color: var(--ink); box-shadow: inset 0 0 0 2.5px var(--ink2); display: flex; align-items: center; justify-content: center; gap: 12px; font-size: var(--fs-4); font-weight: var(--w-heavy, 800); z-index: 1; }
    .studio { box-shadow: inset 0 0 0 2px var(--ink2); background: var(--chip-strong); }
    /* (4e, backlog 118) in the dark the ways on (his studio, a reward he can have) keep an edge of the second ink, a step quieter than the one thing to do now */
    :host([data-dark]) .studio { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--ink2) 70%, transparent); } :host([data-dark]) .rw .cost:not(.notyet) { box-shadow: inset 0 0 0 1.5px var(--ink2); }
    /* the card holds his picture, his name and the way into his studio: nothing to count, so the picture takes the room */
    .avbtn { position: relative; flex: 0 1 300px; min-height: 110px; display: flex; justify-content: center; }
    .avbtn .avwrap, .avbtn svg { height: 100% !important; width: auto !important; max-height: 300px; }
    .starjar { display: grid; grid-template-columns: repeat(5, 24px); gap: 2px 3px; line-height: 0; }
    .side { width: 300px; flex-shrink: 0; display: flex; flex-direction: column; gap: 12px; min-height: 0; overflow-y: auto; scrollbar-width: none; border-radius: 24px; }
    .side::-webkit-scrollbar { display: none; }
    .side > .card { flex-shrink: 0; }
    /* wind-down: four cards share the column. It tightens in steps (fitBox) so "Talk to a parent" at the bottom is never cut off; only after the last step does it scroll */
    .side[data-fit] > .card { gap: 8px; padding-top: 12px; padding-bottom: 12px; }
    .side[data-fit] .wbed { display: none; }
    .side[data-fit='2'], .side[data-fit='3'] { gap: 8px; }
    .side[data-fit='2'] > .card, .side[data-fit='3'] > .card { gap: 6px; padding-top: 10px; padding-bottom: 10px; }
    .side[data-fit='2'] .wq, .side[data-fit='3'] .wq { display: none; }
    .side[data-fit='3'] .wk:nth-of-type(n+5) { display: none; }
    /* a small child's controls sit low: the jar card above them takes up the spare height, so there is no empty band between the cards */
    .side.low > .card:first-child { flex: 1 0 auto; justify-content: center; }
    /* the youngest reaches the lower half of a wall panel only: his feelings card sits at the very bottom of the column, and the two tab buttons come down to meet it, under their list */
    :host(:not([data-phone]):not([data-shape='tall'])) .side.low > .feelcard { order: 3; }
    :host(:not([data-phone]):not([data-shape='tall'])) .side.low > .tabcard { order: 2; justify-content: flex-end; }
    :host(:not([data-phone]):not([data-shape='tall'])) .side.low > .tabcard > :is(.tabs, .tabrow) { order: 9; }
    /* the older boys' column reaches the bottom of the page: the tab card takes the spare height */
    :host(:not([data-phone]):not([data-shape='tall'])) .side:not(.low) > .tabcard { flex-grow: 1; }
    .side > .tabcard { flex: 0 1 auto; min-height: 180px; overflow-y: auto; scrollbar-width: none; gap: 8px; }
    /* (0.38.55) upright: the side column has the height (the jobs card below has room to spare), so Coming up shows its pictures whole rather than cut at the card's foot */
    :host([data-shape='tall']:not([data-phone])) .side > .tabcard { flex-shrink: 0; }
    /* the list under the tabs scrolls inside its own box (from its first row, with the fade that says there is more), so the two tabs never leave the card */
    .tabcard > :is(.tabs, .tabrow) { flex-shrink: 0; }
    .tabbody { display: flex; flex-direction: column; gap: 8px; flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; padding: 6px; margin: -6px; }
    .tabbody::-webkit-scrollbar { display: none; }
    :host([data-shape='wide'][data-n3]) .tabbody, :host([data-phone]) .tabbody { overflow: visible; }
    /* (batch 32, R-034) the rewards tab: the points line stays above the list, the list takes the rest of the card's height and rests on whole
       rows (it snaps to each row's top), and the spend or ask question is a sheet of its own under the list: the rows never move or grow */
    .tabcard[data-rw] > .rwhead { flex-shrink: 0; display: flex; flex-direction: column; gap: 8px; }
    .tabcard[data-rw] > .rwlist { flex: 1 1 auto; scroll-snap-type: y mandatory; scroll-padding-block: 6px; }
    .rwlist > * { scroll-snap-align: start; }
    /* four whole rows in the wall's card: a reward's cost stays beside its name (the name takes a second line), and the tab is a little tighter */
    .tabcard > .rwlist { gap: 6px; }
    .rwlist > .rw { flex-wrap: nowrap; min-height: 48px; }
    .rwlist > .rw .n { flex: 1 1 0; }
    .rwlist > .rw .cost { flex-shrink: 0; }
    :host(:not([data-pic])) .side > .tabcard[data-rw] { gap: 6px; padding-top: 12px; padding-bottom: 12px; }
    .rw[data-asking] { outline: 3px solid var(--accent); outline-offset: -3px; }
    :host([data-phone]) .side > .tabcard[data-rw] { overflow: visible; }
    :host([data-phone]) .tabcard > .rwq { bottom: calc(92px + var(--sab, 0px)); } /* above the phone's dock, as its toasts are */
    /* (its colours are each look's, as the question's were in the row; frosted, so where it sticks over rows on a phone they do not show through) */
    .tabcard > .rwq { flex-shrink: 0; position: sticky; bottom: 0; z-index: 2; -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); box-shadow: var(--sel-ring), 0 10px 28px -14px rgba(0, 0, 0, .45); animation: rwqin var(--m-3, 240ms) var(--e-out, ease) 1; }
    .tabcard > .rw.ask.rwq .q { flex: 1 1 0; min-width: 62%; }
    .tabcard[data-q] > .rwlist { -webkit-mask-image: none; mask-image: none; }
    @keyframes rwqin { from { opacity: 0; transform: translateY(calc(10px * var(--m-d, 1))); } }
    /* the youngest's rewards: picture tiles, one at a time, paged sideways (a swipe, or the arrows at the ends of his tab bar) */
    .rwpager { display: flex; gap: 12px; flex-shrink: 0; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scroll-padding-inline: 6px; overscroll-behavior-x: contain; scrollbar-width: none; padding: 6px; margin: -6px; }
    .rwpager::-webkit-scrollbar { display: none; }
    .rwpager > * { flex: 0 0 100%; scroll-snap-align: start; scroll-snap-stop: always; }
    .rwpager .rw .stars { max-width: none; flex-wrap: wrap; }
    .tabcard > .tabrow { display: flex; gap: 8px; align-items: stretch; flex-shrink: 0; }
    .tabrow > .tabs { flex: 1 1 0; min-width: 0; }
    .tabrow > .tabs { padding: 3px; gap: 4px; }
    .tabrow .tab.pwb { padding-left: 2px; padding-right: 2px; }
    .tabrow .pww { white-space: nowrap; font-size: var(--fs-1); letter-spacing: -.01em; }
    :host([data-pic]) button.pgarrow { flex: 0 0 72px; width: 72px; min-width: 72px; min-height: 72px; padding: 0; border-radius: 22px; background: var(--chip); color: var(--ink); display: flex; align-items: center; justify-content: center; }
    /* while his question is open it takes the tile's and the bar's place, so the card keeps its height and Yes and Not now sit low */
    :host([data-pic]) .tabcard[data-q] > :is(.rwpager, .tabrow, .tabs) { display: none; }
    /* a reward: the whole row is the button. Its cost is an outlined chip, and spending always takes a second, deliberate tap. */
    /* a long reward name keeps a readable line: what it costs drops under it instead of squeezing it */
    .rw { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; width: 100%; min-height: 56px; padding: 6px 8px 6px 10px; flex-shrink: 0; border-radius: 14px; background: var(--chip); text-align: left; }
    .rw .n { flex: 1 1 96px; min-width: 0; overflow-wrap: anywhere; font-size: var(--fs-2); font-weight: var(--w-semi, 600); line-height: 1.2; display: flex; flex-direction: column; gap: 4px; }
    .rw .rpic { font-size: var(--fs-5); flex-shrink: 0; }
    .rw.picrow .rpic { font-size: var(--fs-d1); }
    .rw .stars { max-width: 100px; }
    .rw .cost { min-height: 32px; padding: 0 12px; border-radius: 999px; display: inline-flex; align-items: center; font-size: var(--fs-2); font-weight: var(--w-bold, 700); white-space: nowrap; box-shadow: inset 0 0 0 2px var(--ink); }
    /* "80 to go" is a status, not something to press: a flat tile with no outline */
    .rw .cost.notyet { box-shadow: none; background: var(--track); color: var(--ink); font-weight: var(--w-semi, 600); }
    .owedline { display: flex; align-items: center; gap: 8px; flex-shrink: 0; min-height: 44px; padding: 6px 12px; border-radius: 14px; font-size: var(--fs-2); font-weight: var(--w-semi, 600); line-height: 1.25; color: var(--ink); box-shadow: inset 0 0 0 2px var(--line, color-mix(in srgb, var(--ink) 30%, transparent)); overflow-wrap: anywhere; }
    .rw.ask[data-held] { pointer-events: none; }
    @keyframes lockwig { 0%, 100% { rotate: 0deg; } 25% { rotate: calc(-16deg * var(--m-d, 1)); } 60% { rotate: calc(12deg * var(--m-d, 1)); } 82% { rotate: calc(-6deg * var(--m-d, 1)); } }
    .studio[data-nudge] svg { transform-origin: 50% 20%; animation: lockwig var(--m-4, 400ms) var(--e-out, ease) 1; }
    .rw.ask { flex-wrap: wrap; box-shadow: var(--sel-ring); background: var(--sel-bg); color: var(--sel-ink); } .rw.ask button { color: var(--ink); } .rw.ask .q .muted { color: inherit; /* the row's own selected ink: the muted ink vanished on the pale selected fill in Space */ }
    .rw.ask .q { flex: 1 1 100%; font-size: var(--fs-3); font-weight: var(--w-bold, 700); line-height: 1.25; }
    .rw button { flex: 1; height: 52px; /* token */ padding: 0 12px; border-radius: 999px; font-size: var(--fs-3); font-weight: var(--w-bold, 700); background: var(--chip-strong); box-shadow: inset 0 0 0 2.500px var(--ink); white-space: nowrap; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
    .rw button.save { background: var(--chip); box-shadow: inset 0 0 0 1.500px var(--ink2); color: var(--ink); }
    /* (the second review's cut, item 7) the jar card is one line, how far to the treat; the whole card is the button that opens how it fills */
    .jarcard { gap: 8px; }
    /* the card keeps the height it had (the jar's 42 px drawing sets the row); the button reaches 8 px out into the card's padding, so the whole card is easy to hit */
    .jar { display: flex; align-items: center; gap: 12px; box-sizing: border-box; width: calc(100% + 16px); min-height: 42px; margin: -8px; padding: 8px; text-align: left; border-radius: 16px; }
    .jar .jargo { flex: 1; min-width: 0; font-size: var(--fs-2); font-weight: var(--w-bold, 700); line-height: 1.25; }
    .jar .jari { flex-shrink: 0; line-height: 0; color: var(--ink2); }
    .jarwhy { margin: 0; box-sizing: border-box; font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); line-height: 1.35; }
    .jarwhy b { font-weight: var(--w-bold, 700); color: var(--ink); }
    /* (batch 32, R-114) the jar's rule line under Family jobs and today's count in the open jar: 44 px each, by padding. Neither is pressed, so
       the padding is given back by a margin (the layout stays as it was) and a press there reaches what is under it */
    [data-act='jar-rule'], .jarwhy b[data-act='jar-today'] { display: inline-block; box-sizing: border-box; min-height: 44px; padding: 12px 0; margin: -12px 0; pointer-events: none; }
    /* a marble: the small glass ball that flies from a ticked family job into the jar */
    .marble { display: inline-block; width: 14px; height: 14px; border-radius: 50%; flex-shrink: 0; background: radial-gradient(circle at 34% 30%, rgba(255,255,255,.85) 0 14%, transparent 42%), var(--accent); box-shadow: inset 0 -2px 3px rgba(0,0,0,.22); }
    .marble.fly { position: fixed; left: 0; top: 0; width: 16px; height: 16px; z-index: 60; pointer-events: none; }
    .wk { display: flex; gap: 10px; font-size: var(--fs-2); align-items: baseline; min-width: 0; }
    .wk > span:last-child { min-width: 0; overflow-wrap: anywhere; } .wk > span:last-child > span:last-child { min-width: 0; }
    .wk .init { min-width: 22px; height: 22px; font-size: var(--fs-2); }
    .wk .d { width: 78px; flex-shrink: 0; font-weight: var(--w-bold, 700); color: var(--ink2); font-size: var(--fs-2); }
    .bedclock { display: inline-flex; align-items: center; gap: 8px; line-height: 0; }
    .bedclock b { display: flex; flex-direction: column; align-items: center; font-size: var(--fs-4); font-weight: var(--w-heavy, 800); line-height: 1; font-variant-numeric: tabular-nums; }
    .bedclock b span { font-size: var(--fs-2); font-weight: var(--w-bold, 700); color: var(--ink2); margin-top: 2px; }
    .ring { position: relative; width: 52px; height: 52px; }
    .ring svg { transform: rotate(-90deg); }
    .ring b { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: var(--fs-2); font-weight: var(--w-heavy, 800); }
    .feel { display: flex; justify-content: space-between; }
    .tabs { display: flex; gap: 6px; padding: 4px; border-radius: 999px; background: var(--chip-soft); }
    :host([data-n1]) .tab, :host([data-n2]) .tab, :host([data-n3]) .tab { font-size: var(--fs-2); letter-spacing: -.01em; }
    .tab { flex: 1; min-width: 0; height: 44px; /* token */ border-radius: 999px; font-size: var(--fs-2); font-weight: var(--w-bold, 700); color: var(--ink); }
    /* the page's messages sit at the top here, clear of the buttons a child is reaching for */
    :host(:not([data-phone])) .toast { bottom: auto; top: 4px; }
    .tab[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); font-weight: var(--w-heavy, 800); }
    .feel button { font-size: var(--fs-6); width: 46px; height: 46px; border-radius: 50%; }
    .feel button:active { background: var(--chip-strong); }
    .celebrate { position: absolute; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,.35); border-radius: 28px; }
    .cbox { border-radius: 32px; padding: 26px 30px; display: flex; flex-direction: column; align-items: center; gap: 16px; max-width: 720px; animation: sheet var(--m-4, 400ms) cubic-bezier(.2,1.3,.3,1) both; }
    /* a note from a parent is a card from a person, not a prize: a little tilted, a strip of tape across its top, the words left-aligned and large, Thanks at its foot */
    /* dim and soften the page under a note, so its words do not read through beside the card (batch 5: the job under it read as text over text, most in the dark looks) */
    .notescrim { background: rgba(0,0,0,.58); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }
    /* the card is the page's own halo colour (white by day, the theme's deepest shade in the dark) with a breath of ink and a warm wash from the corner: paper, not glass */
    .notecard { position: relative; align-items: stretch; gap: 14px; width: min(640px, calc(100% - 48px)); padding: 34px 36px 24px; border-radius: 18px; transform: rotate(calc(-1.2deg * var(--m-d, 1)));
      background: linear-gradient(170deg, color-mix(in srgb, var(--accent) 10%, transparent), transparent 55%), color-mix(in srgb, var(--ink) 5%, var(--ring-halo, #fff)); -webkit-backdrop-filter: none; backdrop-filter: none;
      box-shadow: 0 24px 60px -12px rgba(0,0,0,.45), inset 0 0 0 1px color-mix(in srgb, var(--ink) 12%, transparent); animation: noteIn var(--mt-4, 400ms) cubic-bezier(.2,1.3,.3,1) backwards; }
    @keyframes noteIn { from { opacity: 0; transform: translateY(calc(24px * var(--m-d, 1))) rotate(calc(-5deg * var(--m-d, 1))); } }
    .notecard::before { content: ''; position: absolute; top: -13px; left: 50%; width: 132px; height: 28px; margin-left: -66px; border-radius: 3px; transform: rotate(calc(2.5deg * var(--m-d, 1))); background: color-mix(in srgb, var(--accent) 34%, var(--chip-strong)); box-shadow: 0 2px 6px rgba(0,0,0,.12); opacity: .92; }
    .notecard .nfrom { display: inline-flex; align-items: center; gap: 8px; font-size: var(--fs-2); font-weight: var(--w-bold, 700); color: var(--accent); }
    .notecard .nwords { margin: 0; text-align: left; line-height: 1.2; overflow-wrap: break-word; }
    .notecard .nfoot { display: flex; align-items: center; justify-content: flex-end; gap: 12px; flex-wrap: wrap; padding-top: 4px; }
    /* (batch 16, R-033) a reading boy's card sits high, its buttons above the youngest's reach line; the youngest's own sits low, in his reach */
    :host(:not([data-phone])) .notescrim:not([data-pic]) { align-items: flex-start; padding-top: 28px; }
    :host(:not([data-phone])) .notescrim[data-pic] { align-items: flex-end; padding-bottom: 28px; }
    .notecard [data-act='note-later'] { height: 52px; padding: 0 22px; font-size: var(--fs-3); }
    .termline { margin: 0; font-size: var(--fs-2); line-height: 1.3; font-weight: var(--w-semi, 600); }
    .noteline { margin: 2px 0 0; max-width: 100%; font-size: var(--fs-2); line-height: 1.25; text-align: center; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; z-index: 1; }
    .notecard [data-act='note-thanks'] { height: 52px; padding: 0 26px; font-size: var(--fs-3); }
    /* (batch 33, R-029) a parent's answer is a card of the same kind: its own button, and on the youngest's page a read-again button, both 72 px and low */
    .notecard [data-act='term-ok'] { height: 52px; padding: 0 26px; font-size: var(--fs-3); } .notecard [data-act='term-later'] { height: 52px; padding: 0 22px; font-size: var(--fs-3); }
    .notecard [data-act='answer-ok'] { height: 52px; padding: 0 26px; font-size: var(--fs-3); } .notecard [data-act='answer-later'] { height: 52px; padding: 0 22px; font-size: var(--fs-3); }
    .pic .pnotyet { position: absolute; top: 6px; left: 8px; font-size: var(--fs-d1); line-height: 1; pointer-events: none; }
    .job .t .njline { display: block; margin-top: 2px; font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); white-space: normal; line-height: 1.2; }
    /* (batch 34, R-030) the spends with an Undo: one line under his points, a visual 20 px: the line and each Undo are 44 px tall, pulled up over the
       points line (not a control), their words at the foot; several side by side, sliding, the next peeking in */
    .undoline { display: flex; align-items: flex-end; gap: 14px; height: 44px; margin-top: -32px; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x proximity; scrollbar-width: none; font-size: var(--fs-2); font-weight: var(--w-semi, 600); line-height: 20px; color: var(--ink2); }
    :host(:not([data-pic])) .side > .tabcard[data-rw]:has(.undoline) { padding-top: 6px; }
    .undoline::-webkit-scrollbar { display: none; }
    .undoline[data-more] { mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); }
    .undo1 { flex: 0 0 auto; display: inline-flex; align-items: flex-end; height: 44px; gap: 6px; padding-left: 6px; scroll-snap-align: start; white-space: nowrap; }
    .undo1 .uw { overflow: hidden; text-overflow: ellipsis; max-width: 190px; }
    .undo1 .ubtn { position: relative; min-width: 56px; height: 44px; padding: 24px 10px 0; line-height: 20px; border: 0; border-radius: 11px; background: none; color: var(--accent-ink, var(--accent, var(--ink))); font: inherit; font-weight: var(--w-bold, 700); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
        .undo1 .ubtn[disabled] { opacity: .55; cursor: default; }
    .qface { display: inline-flex; vertical-align: middle; margin-right: 6px; width: 30px; height: 30px; border-radius: 50%; overflow: hidden; }
    .undotile { gap: 12px; padding: 6px; }
    .undotile > button { flex: 1 1 0; min-width: 0; min-height: 72px; border: 0; background: none; color: inherit; cursor: pointer; white-space: normal; overflow-wrap: anywhere; }
    .undotile > button[data-act="spend-undo"] { flex: 0 0 88px; }
    button.noteline.tap { border: 0; background: none; color: inherit; cursor: pointer; } .owedline.tap { width: 100%; border: 0; text-align: left; cursor: pointer; }
    :host([data-pic]) .round[data-act='answer-read'], :host([data-pic]) .round[data-act='term-read'] { width: 72px; height: 72px; flex-shrink: 0; }
    .rw .n .notyetline { display: block; font-size: var(--fs-2); font-weight: var(--w-semi, 600); white-space: normal; line-height: 1.2; }
    :host([data-phone]) .notecard { transform: none; padding: 28px 22px 20px; }
    .unl { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; }
    .unl > div { display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: var(--fs-2); font-weight: var(--w-bold, 700); animation: avPop var(--m-5, 900ms) cubic-bezier(.2,1.4,.4,1) both; }
    @keyframes avPop { from { opacity: 0; transform: scale(calc(1 - .6 * var(--m-d, 1))); } }
    /* points live where they are spent: one line at the top of the rewards */
    .ptsline { display: flex; align-items: baseline; gap: 8px; flex-shrink: 0; padding: 2px 6px; font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); }
    .ptsline b { font-family: 'Bricolage Grotesque', sans-serif; font-size: var(--fs-5); font-weight: var(--w-heavy, 800); line-height: 1; color: var(--ink); font-variant-numeric: tabular-nums; }
    .tabbody > .stat { flex-shrink: 0; }
    /* coming up, for a child who cannot read: three pictures side by side, each with one moon for every sleep until it. A tap reads it out */
    .soon { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; flex-shrink: 0; }
    .soonpic { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 4px; min-width: 0; min-height: 112px; padding: 8px 8px; border-radius: 18px; background: var(--chip); text-align: center; }
    .soonpic .e { font-size: var(--fs-d1); line-height: 1.1; }
    /* the words are for a parent glancing over his shoulder: they wrap in full and are never cut (a long one makes its picture taller, and the card scrolls);
       only the part before a dash is shown ("Bins out – recycling week" is "Bins out": the tile is narrow, batch 5), and the tap reads the whole title */
    .soonpic .pt { font-size: var(--fs-2); font-weight: var(--w-bold, 700); line-height: 1.15; max-width: 100%; text-wrap: balance; }
    /* a word wider than the tile ("FaceTime" in a narrow window) takes the step below rather than breaking inside it; only a word too long for that breaks (backlog 145) */
    .soonpic .pt[data-fit] { font-size: var(--fs-1); }
    .soonpic .pt[data-fit='2'] { overflow-wrap: break-word; }
    .soonpic .moons { display: flex; flex-wrap: wrap; justify-content: center; gap: 1px; max-width: 64px; font-size: var(--fs-2); line-height: 1.1; margin-top: auto; }
    .soonpic .sl { font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); white-space: nowrap; }
    .wind { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; color: var(--ink2); }
    ${unsafeCSS(avatarCss)}
    ${unsafeCSS(fxCss)}
  `];

  private _nowUid = '';
  /** (batch 12, R-052) the job just ticked in the Now place, held there: a picture-mode child's for TICK_HOLD_MS, a reader's for TICK_SETTLE_MS. A press on it is taken and dropped */
  private _hold: { uid: string; at: number } | null = null;
  private _holdT = 0;
  /** the job that came into the Now place after a held one, and when; a picture-mode child's listens once the place has gone TICK_SETTLE_MS with no press, a reader's after the page's rise */
  private _gate: { uid: string; at: number; ms: number; quiet: boolean } | null = null;
  /** the last press dropped on the Now place */
  private _dropAt = 0;
  /** the job shown in the Next place, and the last tick or dropped press there: the Next place is a second spot to tap, and keeps the same rule */
  private _nextUid = '';
  private _nextAt = 0;
  /** a picture-mode child's last job: "all done" waits until its hold ends */
  private _doneAfterHold = '';
  /** (batch 14b) the block whose end was already said with its last tick's line */
  private _saidAll = '';
  static properties = {
    hass: { attribute: false }, kid: { attribute: false }, art: { attribute: false }, familyCalendars: { attribute: false }, calRules: { attribute: false }, pin: {}, owed: {}, asks: { attribute: false }, notes: {}, morning: { type: Boolean }, leaveAt: { type: Number }, bring: { attribute: false }, _notes: { state: true }, _noteDone: { state: true }, _asked: { state: true }, jarTarget: { type: Number }, jarReward: {},
    privateWords: { attribute: false }, quiet: { type: Boolean }, ask: { type: Boolean }, oneAtATime: { type: Boolean }, routineFirst: { type: Boolean }, signOff: {}, _opening: { state: true }, studioWait: { type: Boolean }, nightStart: {}, termEnds: { attribute: false }, _term: { state: true }, _showAll: { state: true }, _tabPicked: { state: true }, _hold: { state: true },
    _chores: { state: true }, _noList: { state: true }, _openPick: { state: true }, _events: { state: true }, _saving: { state: true }, _jump: { state: true }, _bursts: { state: true }, _confetti: { state: true },
    _studio: { state: true }, _celebrate: { state: true }, _pinAsk: { state: true }, _uhFrac: { state: true }, _visit: { state: true }, _jh: { state: true }, _msg: { state: true }, _msgAct: { state: true }, _ring: { state: true }, _practice: { state: true }, _now: { state: true }, _feel: { state: true }, _tab: { state: true }, _days: { state: true },
    _drawn: { state: true }, _spend: { state: true }, _held: { state: true }, _owed: { state: true }, _lines: { state: true }, _spentN: { state: true }, _jarBase: { state: true }, _jarOpen: { state: true }
  };

  hass?: Hass;
  kid!: KidConfig;
  /** the card's `art` option: the studio of a painted character needs it */
  art: ArtConfig = {};
  familyCalendars: string[] = [];
  /** the card's calendars, for each one's own `only` / `hide` words */
  calRules: CalendarConfig[] = [];
  pin = '';
  owed = 'todo.rewards_owed';
  /** approve from a phone (approve.ts): the phones and the list of what is waiting; without it a big reward asks for the PIN here, as before */
  asks?: { notify?: string[]; list?: string; jobs_from?: number };
  /** "I noticed" (noticed.ts): the list a parent's notes are kept on; empty when there is none */
  notes = '';
  /** (batch 16, R-033) the school morning's window is open: a note waits as its quiet line */
  morning = false;
  /** (batch 28, R-043) his leaving time today in minutes since midnight while the school morning's window is open, else -1 (from the card) */
  leaveAt = -1;
  /** (batch 29, R-048) what he brings and wears today, from the card (the morning board's own list), in the school morning's window; else empty */
  bring: string[] = [];
  jarTarget = 120;
  jarReward = 'a family treat';
  privateWords: string[] = [];
  quiet = false;
  /** the helper is set up: a picture-mode child gets an "Ask" button on his own page */
  ask = false;
  /** one job at a time: Now / Next / Later, and "first jobs, then studio" */
  oneAtATime = false;
  /** (batch 72) "First the routine, then the jobs" (the card's `routine_first`, default on): his practice and family jobs wait while the part
   *  of the day he is in has routine steps left */
  routineFirst = true;
  /** (batch 73) the card's `sign_off` for this child: which ticks wait for a parent (approve.ts' `waitWhy`; batch 78's object form too) */
  signOff: SignOff = 'big';
  /** (batch 72) the routine's last tick has just opened his practice and jobs: the lock lifts (1.4 s), with the tick's own sound */
  private _opening = '';
  private _openingT?: number;
  private _firstT?: number;
  /** (batch 42) the jobs the locked Studio button rang, by uid, for RING_MS */
  private _ring = new Set<string>();
  private _ringT?: number;
  /** (batch 42) an ask the page's line offers to take back (its id), and that line's words: another line takes the offer away */
  private _msgAct = '';
  private _actMsg = '';
  private _undoingAsk = false;
  /** the style studio waits for the day's jobs (the card's `studio_after_jobs`, one rule for every child: 0.38.31) */
  studioWait = true;
  /** (batch 17, R-059) when the night screen starts (the card's `night.start`, "21:00" when none is set): a child's page says "Night time." from then, not from his bedtime */
  nightStart = '21:00';
  /** (batch 40, R-031) the school terms' last days (YYYY-MM-DD), passed only while end of term is on: the week-ahead line on a reader's Rewards tab */
  termEnds?: string[];
  private _showAll = false;
  /** (batch 71) the part of the day he opened on the day board (a tap on its folded line), kept only while the part it was opened in lasts */
  private _openPick: { at: Slot; s: Slot; day: string } | null = null;
  private _tabPicked = false;
  private _chores: ParsedChore[] = [];
  /** (batch 70) his whole list as read, before the day rules; `_chores` is today's */
  private _all: ParsedChore[] = [];
  private _dueKey = '';
  private _events: KEvent[] = [];
  private _jump = 0;
  private _bursts: { id: number; text: string | TemplateResult }[] = [];
  /** bumped when the jar's midnight reading comes in (jar.ts), so the card can say how many marbles the family has added today: one family total, never whose */
  private _jarBase = 0;
  /** the jar card's explanation is open (the second review's cut, item 7: one line, the rest behind a tap); it closes by itself */
  private _jarOpen = false;
  private _jarShut = 0;
  private _confetti = 0;
  private _studio = false;
  private _lookSaid = false;
  private _celebrate: Unlock[] | null = null;
  /** kid: opened for a picture-mode child (batch 15); quiet: opened by a hold, so it says nothing; strict: its PIN opens no window */
  private _pinAsk: { reason: string; run: () => void; kid?: boolean; quiet?: boolean; strict?: boolean } | null = null;
  /** (batch 15, R-050) his Undo arrow: when a hold began on it (0: none), how far its ring has filled, and a click to swallow after a hold */
  private _uhAt = 0;
  private _uhFrac = 0;
  private _uhT = 0;
  private _uhTick = 0;
  private _uhSwallow = false;
  /** (batch 15) a parent typed the PIN from his Undo arrow: his list stays open for this visit, and a hold on a done job takes it back */
  private _visit = false;
  /** (batch 15) a hold on a done job in a parent's list: which job, and its timer */
  private _jh = '';
  private _jhT = 0;
  /** (batch 15) the job a hold has just taken back: the click that ends the hold is not a tap on it */
  private _jhSkip = '';
  /** (batch 15) the parent's list ends a minute after its last use, so it is not left open for him */
  private _visitT = 0;
  /** (batch 15) Enter or Space went down on the Undo arrow: the pad opens when it comes up, so a held key cannot type into the pad */
  private _uhKey = false;
  private _days = false;
  /** false for the first frame of a visit: the avatar and the other heavy drawings wait, so the page answers a touch at once */
  private _drawn = false;
  /** the reward being asked about ("Spend 50 points?") */
  private _spend = '';
  /** the reward whose "Yes" was just tapped: its row keeps its place for a moment, so a second tap cannot land on the row below */
  private _held = '';
  private _heldAt = 0;
  /** rewards this child has spent on that still wait for a parent */
  private _owed: string[] = [];
  private _owedSeen = '';
  /** his lines in the rewards list (each carries its date), for rewards with a weekly limit; and a count that redraws the rows when this screen notes a spend */
  private _lines: { name: string; description: string }[] = [];
  private _spentN = 0;
  /** (batch 34, R-030) the press ids of his open lines on the rewards list, as last read; the spends made on this page in this visit (their
   *  Undo is free); the Undos on their way (a second tap sends nothing) */
  private _openP = new Set<string>();
  private _madeHere = new Map<string, number>();
  private _undoing = new Set<string>();
  private _undoAt = 0;
  private async _loadOwed(): Promise<void> {
    const id = this.owed, name = this.kid.name;
    if (!id || !this.hass?.states[id]) return;
    try {
      const since = Date.now();
      const res = await this.hass.callWS<{ items: { summary: string; status: string; description?: string | null }[] }>({ type: 'todo/item/list', entity_id: id });
      if (name !== this.kid.name) return;
      this._lines = res.items.filter((i) => i.summary.startsWith(`${name}: `)).map((i) => ({ name: i.summary.slice(name.length + 2), description: i.description ?? '' }));
      // (batch 34) which of his lines are still open, by their presses: a spend's Undo shows only while its line is open
      this._openP = openPresses(res.items.filter((i) => i.summary.startsWith(`${name}: `))); pruneSpends(this._e.slug, this._openP, since);
      const mine = res.items.filter((i) => i.status === 'needs_action' && i.summary.startsWith(`${name}: `)).map((i) => i.summary.slice(name.length + 2));
      this._owed = [...new Set(mine)].filter((n) => this._needsAdult(n));
    } catch { /* the line is simply left as it was */ }
  }
  /** notes a parent has left for him ("I noticed", noticed.ts), oldest first: one card a visit until he taps Thanks (batch 16), then its quiet line */
  private _notes: Note[] = []; private _notesSeen = '';
  private async _loadNotes(): Promise<void> {
    const name = this.kid.name;
    if (!notesReady(this.hass, this.notes)) { if (this._notes.length) this._notes = []; return; }
    try { const got = await notesFor(this.hass!, this.notes, this._e.slug); if (name !== this.kid.name) return; this._notes = got; }
    catch (e) { console.warn('Family Hub: notes not read', e); }
    // (batch 40, R-031) what end of term did with his points: the automation's line, on the same list as the notes
    try { const t = await termFor(this.hass!, this.notes!, this._e.slug); if (name !== this.kid.name) return; this._takeTerm(t); }
    catch (e) { console.warn('Family Hub: end of term not read', e); }
  }
  /** (batch 40, R-031) his end-of-term line, if any */
  private _term?: TermRec;
  /** A fresh read of his line; a press on this screen not yet read back keeps its mark. */
  private _takeTerm(t: TermRec | undefined): void { this._term = t && this._term?.id === t.id && this._term.seen && !t.seen ? { ...t, seen: this._term.seen } : t; }
  /** The end-of-term card, after any note and answer (one card a visit), by the same rule: never on a parent's own screen, none in the
   *  school morning's window, not over something he is in the middle of, and gone once its own button has been pressed on any screen. */
  private _cardTerm(): TermRec | undefined {
    const t = this._term;
    if (!t || t.seen || !termShows(t, this._now.getTime()) || this._noteDone || this.morning || ownDevice() || this._cardNote() || this._cardAnswer()) return undefined;
    if (this._spend || this._practice || this._jarOpen || this._days || this._pinAsk || this._feel) return undefined;
    return t;
  }
  private _termWords(t: TermRec): string { return termWords(t, this._picMode, this._star); }
  /** His press on the card's own button: the line is marked seen in its own text, so it does not come back here or on any screen. */
  private async _termSeen(t: TermRec): Promise<void> {
    this._noteDone = true; const at = Date.now();
    this._term = { ...t, seen: at }; this._sound('coin'); this._jump++;
    if (this._picMode) say('Got it!');
    if (!t.uid || !this.notes) return;
    try { await inTime(seeTerm(this.hass!, this.notes, t, at)); }
    catch (err) { if (this._term?.id === t.id) this._term = { ...t, seen: undefined }; this._failed(err instanceof SlowError ? 'slow' : 'save'); }
  }
  private _termCard(t: TermRec): TemplateResult {
    const words = this._termWords(t);
    return html`<div class="celebrate notescrim" data-termcard=${t.id} ?data-pic=${this._picMode} @click=${(e: Event) => { if (e.target === e.currentTarget) this._noteLater(false); }}>
      <div class="glass cbox notecard" role="dialog" aria-label="End of term" @click=${(e: Event) => { if (this._picMode && !(e.target as Element).closest('button')) say(words, e.currentTarget as Element); }}>
        <span class="nfrom">${jarPic(1, 18, 22, 'jt')} End of term</span>
        <p class="t-title nwords" data-words>${words}</p>
        <div class="nfoot">
          ${this._picMode ? html`<button class="round tap" data-act="term-read" style="font-size:var(--fs-4)" aria-label="Read it again" @click=${(e: Event) => say(words, e.currentTarget as Element)}><span class="pwi">${speakerSvg(36)}</span></button>` : nothing}
          <button class="pill tap ${this._picMode ? 'pwb' : ''}" data-act="term-later" @click=${() => this._noteLater(true)}>${this._picMode ? pw('⏳', 'Later') : 'Later'}</button>
          <button class="pill tap primary ${this._picMode ? 'pwb' : ''}" data-act="term-ok" @click=${() => { void this._termSeen(t); }}>${this._picMode ? pw('👍', 'Got it') : 'Got it'}</button></div>
      </div></div>`;
  }
  /** (batch 16, R-033) a card has been used or passed on this visit: one card a visit, and none again until he comes back */
  private _noteDone = false;
  private _heldVisit = new Set<string>();
  /** The note that opens as a card now, if any: not one this screen wrote (until it has gone home or locked), never on a parent's own
   *  screen, none in the school morning's window, and one a visit. */
  private _cardNote(): Note | undefined {
    if (this._noteDone || this.morning || ownDevice()) return undefined;
    // a note held at any point of this visit stays held to its end, even if the screen locks meanwhile
    for (const n of this._notes) if (noteHeld(n.id)) this._heldVisit.add(n.id);
    return this._notes.find((n) => !n.seen && !this._heldVisit.has(n.id));
  }
  /** The quiet line: the newest note he has thanked (to the end of the next day), or, in the morning window, the one that waits */
  private _foldNote(): Note | undefined {
    const seen = this._notes.filter((n) => n.seen && n.seen >= foldUntil()).sort((a, b) => (b.seen ?? 0) - (a.seen ?? 0))[0];
    return this.morning ? this._notes.find((n) => !n.seen && !noteHeld(n.id)) ?? seen : seen;
  }
  private _noteThanks(n: Note): void {
    this._noteDone = true; const at = Date.now();
    this._notes = this._notes.map((x) => x.id === n.id ? { ...x, seen: at } : x); this._sound('coin'); this._jump++;
    if (n.uid && this.notes) seeNote(this.hass!, this.notes, n, at).catch(() => undefined);
    if (this._picMode) say('Thanks!'); // (batch 41, R-057) his tap is heard
  }
  /** Later, or a tap beside the card: it closes for this visit and is back on the next. Nothing is written. */
  private _noteLater(spoken: boolean): void { this._noteDone = true; if (spoken && this._picMode) say('Later.'); }
  /** One note a visit, over his page, in a parent's words. It gives no points and counts nothing. */
  private _noticedCard(n: Note): TemplateResult {
    return html`<div class="celebrate notescrim" data-noticed ?data-pic=${this._picMode} @click=${(e: Event) => { if (e.target === e.currentTarget) this._noteLater(false); }}>
      <div class="glass cbox notecard" role="dialog" aria-label="A note from a parent" @click=${(e: Event) => { if (this._picMode && !(e.target as Element).closest('button')) say(n.text, e.currentTarget as Element); }}>
        <span class="nfrom"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="currentColor"></path></svg>A note from a parent</span>
        <p class="t-title nwords" data-note=${n.id}>${n.text}</p>
        <div class="nfoot">
          ${this._picMode ? html`<button class="round tap" data-act="readq" style="font-size:var(--fs-4)" aria-label="Read the note" @click=${(e: Event) => say(n.text, e.currentTarget as Element)}><span class="pwi">${speakerSvg(36)}</span></button>` : nothing}
          <button class="pill tap ${this._picMode ? 'pwb' : ''}" data-act="note-later" @click=${() => this._noteLater(true)}>${this._picMode ? pw('⏳', 'Later') : 'Later'}</button>
          <button class="pill tap primary ${this._picMode ? 'pwb' : ''}" data-act="note-thanks" @click=${() => this._noteThanks(n)}>${this._picMode ? pw(heartSvg, 'Thanks!') : 'Thanks!'}</button></div>
      </div></div>`;
  }
  /** what he has asked a parent's phone for and not yet heard about */
  private _asked: Ask[] = [];
  private _asksSeen = ''; private _asking = false;
  private get _askOn(): boolean { return askReady(this.hass, this.asks); }
  /** (batch 33, R-029) a parent's answers to him, from the asks list: each is a card on his page until its own button is pressed here,
   *  then (a yes) one quiet line to the end of the next day. The line stays on the list, so every screen draws them from it. */
  private _answers: Answer[] = [];
  private _askedPast = new Set<string>();
  /** Reads the asks list once (the page's first look, and after a write); the list is also followed live (`_followAsks`). */
  private async _loadAsks(): Promise<void> {
    const id = this.asks?.list ?? 'todo.family_hub_asks', name = this.kid.name;
    if (!this._askOn) { this._asked = []; this._answers = []; return; }
    try {
      const res = await this.hass!.callWS<{ items: AskItem[] }>({ type: 'todo/item/list', entity_id: id });
      if (name !== this.kid.name) return;
      this._takeAsks(res.items);
    } catch (e) { console.warn('Family Hub: asks not read', e); }
  }
  /** His open asks stay on his page; his answers stay as cards (and quiet lines) until their time is over. A "Not yet" or a yes that could
   *  not be done is over once the same thing is asked again (here, on the morning board or by a parent's tick) or the job is ticked. */
  private _takeAsks(items: AskItem[], live = true): void {
    const id = this.asks?.list ?? 'todo.family_hub_asks', slug = this._e.slug;
    const open: Ask[] = [], got: Answer[] = [], all: Ask[] = [], old = foldUntil(), today = startOfDay(new Date()).getTime();
    // (a kept copy, read while Home Assistant is away, removes nothing)
    const drop = (uid?: string): void => { if (uid && live) this.hass!.callService('todo', 'remove_item', { item: uid }, { entity_id: id }).catch(() => undefined); };
    const mineOf = items.map((i) => ({ i, p: askParse(i.description) })).filter((x) => !!x.p && x.p.ask.kid === slug) as { i: AskItem; p: { ask: Ask; verdict?: Verdict } }[];
    for (const { p } of mineOf) all.push(p.ask);
    const later = (a: Ask): boolean => all.some((x) => x.id !== a.id && x.k === a.k && x.t > a.t && (a.k === 'job' ? x.uid === a.uid : x.name === a.name));
    for (const { i, p } of mineOf) {
      if (!p.verdict && i.status === 'needs_action') { open.push(p.ask); continue; }
      if (!p.verdict) continue;
      // a yes seen before yesterday has had its quiet line; a "Not yet" seen before today has had its row; a "Not yet" asked past is done
      const seen = p.ask.seen, refused = p.verdict !== 'ok';
      const past = refused && (this._askedPast.has(p.ask.id) || later(p.ask) || (p.ask.k === 'job' && this._chores.some((c) => c.uid === p.ask.uid && c.status === 'completed')));
      if (past || (!!seen && (refused ? seen < today : seen < old))) { drop(i.uid); continue; }
      // (a press on this screen not yet read back from the list keeps its mark)
      const mine = this._answers.find((a) => a.ask.id === p.ask.id);
      got.push({ ask: mine?.ask.seen && !seen ? { ...p.ask, seen: mine.ask.seen } : p.ask, v: p.verdict, uid: i.uid });
    }
    this._asked = open; this._answers = got.sort((a, b) => a.ask.t - b.ask.t);
    // (batch 40's review) his end-of-term line, from the same list: a "Got it" pressed on another screen ends the card here too
    let t: TermRec | undefined;
    for (const i of items) { const r = termParse(i.description); if (r && r.kid === slug && (!t || r.d > t.d || (r.d === t.d && r.t > t.t))) t = { ...r, uid: i.uid }; }
    this._takeTerm(t);
  }
  /** (batch 33's review) the asks list is followed live: a "Got it" pressed on another screen changes only a line's text, which moves no state */
  private _asksSub?: () => void; private _asksSubFor = ''; private _asksGen = 0;
  private _followAsks(): void {
    const id = this.asks?.list ?? 'todo.family_hub_asks', key = this.isConnected && this._askOn && this.hass?.connection ? `${this.kid.name}|${id}` : ''; // (batch 46) not for a page that has gone
    if (key === this._asksSubFor) return;
    this._asksSub?.(); this._asksSub = undefined; this._asksSubFor = key;
    if (!key) return;
    const gen = ++this._asksGen, name = this.kid.name;
    this._asksSub = followList<AskItem>(this.hass!.connection!, id, (items, at) => { if (gen === this._asksGen && name === this.kid?.name) this._takeAsks(items, at === null); });
  }
  /** What the answer says, on its card (and, for a yes, on its quiet line). */
  private _answerWords(a: Answer): string {
    const { ask, v } = a, u = this._picMode ? 'stars' : 'points';
    if (ask.k === 'chat') return 'A parent has seen your note.';
    if (v === 'ok') return `A parent said yes: ${ask.name}.`;
    // (a yes Home Assistant could not do for a job: the job had gone from his list, or was already ticked: said as it is)
    if (ask.k === 'job') return v === 'no' ? `Not yet for ${ask.name}. Have another go, then tick it again.` : this._chores.some((c) => c.uid === ask.uid && c.status === 'completed') ? `${ask.name} is already ticked.` : `${ask.name} is not on your list any more.`;
    return v === 'no' ? `Not yet for ${ask.name}. Your ${u} are safe.` : `Not enough ${u} for ${ask.name} now. Nothing was spent.`;
  }
  /** The answer that opens as a card now, if any: after any note, never on a parent's own screen, none in the school morning's window, one card a visit. */
  private _cardAnswer(): Answer | undefined {
    if (this._noteDone || this.morning || ownDevice() || this._cardNote()) return undefined;
    // (batch 33's review) not over something he is in the middle of: a spend or ask in a row, a running timer, the jar, the days sheet, a pad, a feeling
    if (this._spend || this._practice || this._jarOpen || this._days || this._pinAsk || this._feel) return undefined;
    // (batch 16's rule) not on the screen that gave it (a parent at the bell), until that screen has gone home or locked
    for (const a of this._answers) if (noteHeld(a.ask.id)) this._heldVisit.add(a.ask.id);
    return this._answers.find((a) => !a.ask.seen && !this._heldVisit.has(a.ask.id));
  }
  /** The quiet line: the newest yes he has seen (to the end of the next day), or, in the morning window, a yes that waits. A "Not yet" never folds. */
  private _foldAnswer(): Answer | undefined {
    const yes = this._answers.filter((a) => a.v === 'ok' && a.ask.k !== 'chat'), old = foldUntil();
    const seen = yes.filter((a) => a.ask.seen && a.ask.seen >= old).sort((a, b) => (b.ask.seen ?? 0) - (a.ask.seen ?? 0))[0];
    return this.morning ? [...yes].reverse().find((a) => !a.ask.seen && !noteHeld(a.ask.id)) ?? seen : seen;
  }
  /** A reward a parent has said "Not yet" to, until he asks again (its row carries it). */
  private _notYet(name: string): boolean { return this._answers.some((a) => a.ask.k === 'reward' && a.v === 'no' && a.ask.name === name); }
  /** A job a parent has said "Not yet" to, still unticked and not asked again: its row keeps the words. */
  private _jobNotYet(c: ParsedChore): boolean { return c.status !== 'completed' && !this._jobAsked(c) && this._answers.some((a) => a.ask.k === 'job' && a.v === 'no' && a.ask.uid === c.uid); }
  /** The card came up on this screen: the sound, the burst and the spoken line come once for each answer here (kept by its id). */
  private _answerUp(a: Answer): void {
    // (batch 33's review) a card drawn on a screen no one can see is not counted as told
    if (document.visibilityState === 'hidden' || answerToldHere(a.ask.id)) return;
    const { ask, v } = a;
    if (v === 'ok' && ask.k === 'reward') {
      const r = (this.kid.rewards ?? DEFAULT_REWARDS).find((x) => x.name === ask.name);
      if (r?.weekly) { noteSpend(this._e.slug, ask.name); this._spentN++; }
      this._confetti++; this._jump++; this._sound('unlock');
      if (r && (r.dj ?? /\bdj\b|dinner music/i.test(r.name))) lsSet('fh-dj', { kid: this.kid.name, day: new Date().toDateString() });
      if (this._picMode) say(`Yes! ${ask.name}!`);
      return;
    }
    // (batch 33's review) no one-tap undo is opened by showing a yes: a parent ticked that job, perhaps hours ago, so taking it back needs the PIN
    if (v === 'ok' && ask.k === 'job') { if (!this._wind) this._jump++; this._sound(this._wind ? 'tick' : 'coin'); }
    else if (v === 'ok') this._sound('tap');
    // a "Not yet" (or a yes that could not be done) comes with no sound and no burst
    if (this._picMode) say(this._answerWords(a));
  }
  /** His press on the card's own button: it does not come back, here or on any screen (the line is marked seen in its own text). */
  private async _answerSeen(a: Answer): Promise<void> {
    this._noteDone = true; const at = Date.now(), id = this.asks?.list ?? 'todo.family_hub_asks';
    const mark = (seen?: number): void => { this._answers = this._answers.map((x) => x.ask.id === a.ask.id ? { ...x, ask: { ...x.ask, seen } } : x); };
    mark(at);
    if (this._picMode) say('Got it!');
    if (!a.uid) return;
    // (batch 33's review) a press that did not save is said, and the card comes back on his next visit (it was not seen anywhere else)
    try { await inTime(this.hass!.callService('todo', 'update_item', { item: a.uid, description: `${a.v} ${JSON.stringify({ ...a.ask, seen: at })}` }, { entity_id: id })); }
    catch (err) { mark(undefined); this._failed(err instanceof SlowError ? 'slow' : 'save'); }
  }
  /** He asks again (or ticks the job again): the "Not yet" it answered is done with, here and on the list. A removal that fails is tried
   *  again by the next read of the list (a later ask of the same thing ends it). */
  private _clearNotYet(match: (x: Ask) => boolean): void {
    const id = this.asks?.list ?? 'todo.family_hub_asks', gone = this._answers.filter((a) => a.v !== 'ok' && match(a.ask));
    if (!gone.length) return;
    this._answers = this._answers.filter((a) => !gone.includes(a)); for (const a of gone) this._askedPast.add(a.ask.id);
    for (const a of gone) if (a.uid) this.hass!.callService('todo', 'remove_item', { item: a.uid }, { entity_id: id }).catch(() => undefined);
  }
  /** One answer a visit, over his page, as the note card is. Its own button folds it; a tap beside it keeps it for the next visit. */
  private _answerCard(a: Answer): TemplateResult {
    const words = this._answerWords(a);
    return html`<div class="celebrate notescrim" data-answered=${a.ask.id} ?data-pic=${this._picMode} @click=${(e: Event) => { if (e.target === e.currentTarget) this._noteLater(false); }}>
      <div class="glass cbox notecard" role="dialog" aria-label="A parent answered" @click=${(e: Event) => { if (this._picMode && !(e.target as Element).closest('button')) say(words, e.currentTarget as Element); }}>
        <span class="nfrom">${a.v === 'ok' ? '🎉' : '💬'} A parent answered</span>
        <p class="t-title nwords" data-words>${words}</p>
        <div class="nfoot">
          ${this._picMode ? html`<button class="round tap" data-act="answer-read" style="font-size:var(--fs-4)" aria-label="Read it again" @click=${(e: Event) => say(words, e.currentTarget as Element)}><span class="pwi">${speakerSvg(36)}</span></button>` : nothing}
          <button class="pill tap ${this._picMode ? 'pwb' : ''}" data-act="answer-later" @click=${() => this._noteLater(true)}>${this._picMode ? pw('⏳', 'Later') : 'Later'}</button>
          <button class="pill tap primary ${this._picMode ? 'pwb' : ''}" data-act="answer-ok" @click=${() => { void this._answerSeen(a); }}>${this._picMode ? pw('👍', 'Got it') : 'Got it'}</button></div>
      </div></div>`;
  }
  /** Sends one reward to the parents' phones. Nothing is spent until one of them says yes. */
  private async _askFor(r: RewardConfig): Promise<void> {
    this._spend = '';
    if (this._asking || !this.hass || !this._askOn) return;
    if (this._asked.some((a) => a.k === 'reward' && a.name === r.name)) { this._say(`Asked. Waiting for a parent: ${r.name}.`); return; }
    const have = this._have(), ask: Ask = { v: 1, id: newAskId(), k: 'reward', kid: this._e.slug, who: this.kid.name, name: r.name, cost: r.cost, t: Date.now() };
    this._asking = true; this._asked = [...this._asked, ask]; this._clearNotYet((x) => x.k === 'reward' && x.name === r.name);
    try {
      const n = await inTime(sendAsk(this.hass, this.asks!, ask, have));
      this._lost.delete('send');
      this._sound('tap');
      const m = n ? `Asked! A parent will answer on their phone.` : `It is on the list, but no phone took the message. Find a parent.`;
      if (this._picMode) say(n ? `${r.name}. I have asked a parent.` : 'Find a parent.'); this._say(m);
    } catch (err) { this._asked = this._asked.filter((a) => a.id !== ask.id); this._failed(err instanceof SlowError ? 'slow' : 'send', { id: 'send' }); }
    finally { this._asking = false; }
  }
  /** A job worth enough points waits for a parent (approve.jobs_from, 15 unless set): ticking it asks; the tick and the points come with the yes. */
  /** (batch 73) by his `sign_off`: big jobs (approve.jobs_from, 15 unless set), every family job, or every job and routine step. With no phones
   *  set up only the wider settings wait (for the PIN here); a parent's own screen is a parent's yes. */
  /** (batch 78) also a section switch (routines, practice, family jobs: items that earn) or the item's own @ask; @noask never waits */
  private _jobWaits(c: ParsedChore): boolean { const w = waitWhy(c, this.signOff, this.asks); return !ownDevice() && !!w && (this._askOn || w !== 'big'); }
  private _jobAsked(c: ParsedChore): boolean { return this._asked.some((a) => a.k === 'job' && a.uid === c.uid); }
  private async _askJob(c: ParsedChore): Promise<void> {
    if (this._asking || !this.hass) return;
    // (batch 78's review) an ask another screen, or the card's timer end, has already sent: not sent again (as the morning board does)
    this._asking = true;
    try { const open = (await inTime(openAsks(this.hass, this.asks!.list ?? 'todo.family_hub_asks'))).find((a) => a.k === 'job' && a.uid === c.uid);
      if (open) { if (!this._jobAsked(c)) this._asked = [...this._asked, open]; this._asking = false; this._say(`Asked. Waiting for a parent: ${c.summary}.`); if (this._picMode) say(askedSay(c.summary, true)); return; } }
    catch { /* not read: ask as before (the automation and fh_tick pay a job once whatever) */ }
    const ask: Ask = { v: 1, id: newAskId(), k: 'job', kid: this._e.slug, who: this.kid.name, name: c.summary, cost: c.pts, t: Date.now(), list: this._e.chores, uid: c.uid };
    this._asking = true; this._asked = [...this._asked, ask]; this._clearNotYet((x) => x.k === 'job' && x.uid === c.uid);
    try {
      const n = await inTime(sendAsk(this.hass, this.asks!, ask));
      this._lost.delete('send');
      this._sound('tap');
      const m = n ? `Asked a parent to check: ${c.summary}.` : 'It is on the list, but no phone took the message. Find a parent.';
      if (this._picMode) say(askedSay(c.summary, !!n)); this._say(m);
      // (batch 73) Now moves on at once: the card that comes in under his finger is deaf for the quiet, as after a held tick
      const next = this._block().todo[0]?.uid; this._gate = next ? { uid: next, at: Date.now(), ms: TICK_SETTLE_MS, quiet: this._picMode } : null;
      this._maybeAllDone();
    } catch (err) { this._asked = this._asked.filter((a) => a.id !== ask.id); this._failed(err instanceof SlowError ? 'slow' : 'send', { id: 'send' }); }
    finally { this._asking = false; }
  }
  /** A parent standing there ticks a waiting job with the PIN: the ask is taken off the list and the tick goes through as usual. */
  private _tickHere(c: ParsedChore): void {
    const a = this._asked.find((x) => x.k === 'job' && x.uid === c.uid), id = this.asks?.list ?? 'todo.family_hub_asks';
    if (a) { this._asked = this._asked.filter((x) => x.id !== a.id);
      void this.hass!.callWS<{ items: { uid?: string; description?: string | null }[] }>({ type: 'todo/item/list', entity_id: id }).then((r) => { const it = r.items.find((i) => (i.description ?? '').includes(`"id":"${a.id}"`)); if (it?.uid) return this.hass!.callService('todo', 'remove_item', { item: it.uid }, { entity_id: id }); return undefined; }).catch(() => undefined); }
    void this._doToggle(c, false, lsGet<Record<string, number>>('fh-ticks', {}));
  }
  private _needsAdult(name: string): boolean { const r = (this.kid.rewards ?? DEFAULT_REWARDS).find((x) => x.name === name); return !r || (r.approve ?? r.cost >= 60); }
  private _msg = '';
  /** his running timer, as kept under his name (batch 30a: the card ends it; this page starts it, stops it and draws it) */
  private _practice: Practice | null = null;
  private _now = new Date();
  private _feel = '';
  private _tab: 'rewards' | 'week' = 'rewards';
  private _unsub?: () => void;
  private _subFor = '';
  private _subGen = 0;
  private _evFor = '';
  private _busy = new Set<string>();
  /** ticks (and unticks) whose call to Home Assistant is still out: a list that arrives meanwhile, from an earlier call, must not take them back */
  private _pending = new Map<string, Chore['status']>();
  private _withPending(list: ParsedChore[]): ParsedChore[] { return this._pending.size ? list.map((x) => { const st = this._pending.get(x.uid); return st && x.status !== st ? { ...x, status: st } : x; }) : list; }
  private _tick?: number;

  connectedCallback(): void {
    super.connectedCallback();
    const root = this.getRootNode(); this._card = root instanceof ShadowRoot ? root.host : null; // (batch 31) where a lost failure is handed
    this._tick = window.setInterval(() => { this._now = new Date(); this._syncPractice(); }, 1000);
    document.addEventListener('visibilitychange', this._seenAgain); // (batch 33's review) an answer's card drawn while hidden is told once the screen is seen
    // (batch 13) a parent's unlock opens the youngest's "Show all"; the page's size moves his Now card to stay under the reach line
    this._unlockOff = onUnlock(() => this.requestUpdate());
    if (typeof ResizeObserver !== 'undefined') { this._reachRo = new ResizeObserver(() => this._fitReach()); this._reachRo.observe(this); }
  }
  private _unlockOff?: () => void;
  private _seenAgain = (): void => { if (document.visibilityState === 'visible') this.requestUpdate(); };
  private _lapseT?: number;
  private _showAllByParent = false;
  private _nudgeT?: number;
  private _reachRo?: ResizeObserver;
  disconnectedCallback(): void {
    // (batch 31) a failure he has not put right outlives the page: the card keeps it until it is pressed
    if (this.kid) this._handOn(this.kid); showLine(this, this._put, '');
    this._madeHere.clear(); // (batch 34) the page is left: its spends' Undo now asks for the PIN
    super.disconnectedCallback(); this._unlockOff?.(); this._unlockOff = undefined; this._reachRo?.disconnect(); this._reachRo = undefined; clearTimeout(this._lapseT); clearTimeout(this._nudgeT); clearTimeout(this._firstT); clearTimeout(this._ringT); this._ring = new Set(); clearTimeout(this._openingT); this._opening = ''; this._unsub?.(); this._unsub = undefined; this._subFor = ''; clearInterval(this._tick); clearTimeout(this._jarShut); clearTimeout(this._holdT); this._hold = null; this._gate = null; this._doneAfterHold = ''; this._saidAll = ''; this._visit = false; this._uhStop(); clearTimeout(this._jhT); clearTimeout(this._visitT); this._jh = ''; this._noteDone = false; this._heldVisit.clear(); this._asksSub?.(); this._asksSub = undefined; this._asksSubFor = ''; document.removeEventListener('visibilitychange', this._seenAgain); }

  private get _e() { return kidEntities(this.kid); }
  private get _star(): number { return this.kid.star ?? 10; }
  private get _picMode(): boolean { return this.kid.mode === 'picture'; }
  private get _life(): number { return num(this.hass, this._e.lifetime); }
  private get _grow(): number { return num(this.hass, this._e.grow); }
  private _lookCache: [string, Look] | null = null;
  private get _look(): Look {
    const raw = this.hass?.states[this._e.avatar]?.state ?? '';
    // keyed by child as well: the same page element is reused when you switch between children
    const key = `${this.kid.name}|${raw}`;
    if (this._lookCache?.[0] !== key) this._lookCache = [key, decodeLook(raw, this.kid.look ? decodeLook(this.kid.look) : {})];
    return this._lookCache[1];
  }
  private get _wind(): boolean { return windDown(this.kid.bedtime, this._now); }
  /** After midnight and before 5 am: the page is still quiet, but last night's bedtime (its clock, its jobs) is over and the morning's jobs have not begun. */
  private get _night(): boolean { return minsNow(this._now) < 5 * 60; }
  /** (batch 17, R-059) half an hour after his bedtime, before midnight: no count and no "bed at", the bedtime jobs still tickable */
  private get _late(): boolean { const n = minsNow(this._now); return n >= 5 * 60 && n >= hm(bedtimeFor(this.kid.bedtime, this._now)) + 30; }
  /** the night words, late in the evening: from the night screen's own start, or once his bedtime jobs are all ticked */
  private _nightWords(left: number): boolean { const ns = hm(this.nightStart || '21:00'); return this._late && (!left || (ns >= 12 * 60 && minsNow(this._now) >= ns)); }

  protected shouldUpdate(ch: PropertyValues): boolean {
    if (ch.size === 1 && ch.has('hass') && this.kid) {
      const e = this._e;
      return changed(ch.get('hass') as Hass | undefined, this.hass, [e.points, e.lifetime, e.week, e.goal, e.grow, e.avatar, 'input_number.family_jar', this.owed, this.asks?.list ?? 'todo.family_hub_asks', this.notes]); // (the two lists: an answer from a phone, or a reward written by Home Assistant, shows at once)
    }
    if (ch.size === 1 && ch.has('_now')) return this._now.getSeconds() === 0 || !!this._practice;
    return true;
  }

  /** Coming up's picture tiles: a title whose longest word is wider than the tile goes a step smaller, and breaks inside the word only if it still does not fit. */
  private _fitSoon(): void {
    for (const pt of this.renderRoot.querySelectorAll<HTMLElement>('.soonpic .pt')) {
      const key = `${pt.textContent}|${pt.parentElement?.clientWidth ?? 0}`; if (pt.dataset.fitFor === key) continue;
      pt.removeAttribute('data-fit'); if (pt.scrollWidth > pt.clientWidth + 1) { pt.dataset.fit = '1'; if (pt.scrollWidth > pt.clientWidth + 1) pt.dataset.fit = '2'; }
      pt.dataset.fitFor = key;
    }
  }
  protected updated(ch: PropertyValues): void {
    if (!this.hass || !this.kid) return;
    // (batch 71) the day board narrows his card at the wall, and a column that must scroll says how many more
    { const on = !!this.renderRoot.querySelector('.board'); this.toggleAttribute('data-board', on); if (on) requestAnimationFrame(() => this._boardMore()); }
    // (batch 16, R-033) a child who cannot read hears his note once on this screen, when its card comes up
    { const n = this._picMode && !this._studio && !this._pinAsk && !this._days && this.renderRoot.querySelector('[data-noticed]') ? this._cardNote() : undefined; if (n && !noteSaidHere(n.id)) say(n.text); }
    // (batch 33, R-029) a parent's answer: its sound, burst and spoken line once on this screen, when its card comes up
    { const a = !this._studio && !this._pinAsk && !this._days && this.renderRoot.querySelector('[data-answered]') ? this._cardAnswer() : undefined; if (a) this._answerUp(a); }
    // (batch 40, R-031) the end-of-term card is heard once on this screen (a child who cannot read), when it comes up on a page someone can see
    { const t = this._picMode && !this._studio && !this._pinAsk && !this._days && document.visibilityState !== 'hidden' && this.renderRoot.querySelector('[data-termcard]') ? this._cardTerm() : undefined; if (t && !noteSaidHere(t.id)) say(this._termWords(t)); }
    // a question that opens in a row ("Ask a parent?", "Spend 50 points?") is brought wholly into view: at the wall's size its last button was under the card's bottom edge
    // (batch 32) the question is a sheet under the list: the row it is about is brought into the list's view first, then the sheet into the page's
    if (ch.has('_spend') && this._spend) { const row = this.renderRoot.querySelector<HTMLElement>('.rwlist .rw[data-asking]'), l = row?.parentElement;
      // (the list rests on rows' tops: the row is brought to the top of the list when it is not wholly in view)
      if (row && l) { const a = row.offsetTop - l.offsetTop, b = a + row.offsetHeight; if (a < l.scrollTop || b > l.scrollTop + l.clientHeight) l.scrollTop = Math.max(0, a - 6); }
      this.renderRoot.querySelector<HTMLElement>('.rw.ask')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    // (batch 32) the question takes the focus as it opens and gives it back to its row or tile as it closes; one nobody answers closes
    // after a while (on the youngest's page it covers his tab bar)
    if (ch.has('_spend')) {
      const was = (ch.get('_spend') as string | undefined) ?? '', root = this.renderRoot as ShadowRoot;
      clearTimeout(this._spendT);
      if (this._spend) { if (!was) root.querySelector<HTMLElement>('.rwq button:not([disabled])')?.focus({ preventScroll: true });
        this._spendT = window.setTimeout(() => { if (!this._saving && !this._held) this._spend = ''; }, SPEND_OPEN_MS); }
      else if (was && (!root.activeElement || !root.activeElement.isConnected)) [...root.querySelectorAll<HTMLElement>('[data-key]')].find((x) => x.dataset.key === `r:${was}` && x.offsetParent)?.focus({ preventScroll: true });
    }
    // (batch 32) his pager is back (after a question, a tab, a new page): it shows the tile he was on, not the first
    { const { pg, t } = this._tiles();
      if (pg && t.length && pg.offsetParent && !this._rwSliding) { const i = this._rwIndex(); if (this._pagerAt() !== i) pg.scrollLeft = t[i].offsetLeft - t[0].offsetLeft; } }
    this._fitSoon();
    // near bedtime and in quiet hours his page keeps quiet: plain buttons make no sound either
    this.toggleAttribute('data-hush', !!this.quiet || !!this._wind);
    // (batch 13, R-056) a picture-mode child's page: every button he can press is at least 72 px
    this._fitReach();
    // a parent's window that runs out tells no one: look again when it ends
    clearTimeout(this._lapseT); if (this._picMode && unlockLeft() > 0) this._lapseT = window.setTimeout(() => this.requestUpdate(), unlockLeft() + 50);
    const e = this._e;
    // (batch 46, R-132) only a page that is on the screen follows a list: an update that lands after the page has gone (a tick's answer)
    // used to follow his list again, and nothing ever let it go
    if (this.isConnected && this._subFor !== e.chores && this.hass.connection) {
      this._unsub?.(); this._unsub = undefined; this._subFor = e.chores; this._chores = []; this._all = [];
      const gen = ++this._subGen, list = e.chores;
      // followed live; while Home Assistant is away his jobs stay as they were last read (house.ts)
      this._unsub = followList<Chore>(this.hass.connection, list, (items) => { if (gen === this._subGen) { this._noList = false; this._all = items.map(parseChore); this._dueKey = `${houseDay()}|${schoolCalKey()}`; this._chores = this._withPending(todayList(this._all)); } }, () => { if (gen === this._subGen) { this._all = []; this._chores = []; this._noList = true; } });
      this._practice = keptTimer(e.slug);
    }
    if (this._evFor !== this.kid.name) { this._evFor = this.kid.name; this._openPick = null; this._opening = ''; this._rwKey = ''; this._tab = 'rewards'; this._tabPicked = false; this._showAll = false; this._feel = ''; this._days = false; this._spend = ''; this._held = ''; this._owed = []; this._owedSeen = ''; this._asked = []; this._answers = []; this._asksSeen = ''; this._notes = []; this._notesSeen = ''; this._term = undefined; this._noteDone = false; this._heldVisit.clear(); this._lines = []; this._lookSaid = false; clearTimeout(this._holdT); this._hold = null; this._gate = null; this._doneAfterHold = ''; this._saidAll = ''; this._nextAt = 0; this._visit = false; this._uhStop(); this._loadWeek(); }
    { const key = `${this.kid.name}|${this.hass.states[this.owed]?.state ?? ''}`; if (key !== this._owedSeen) { this._owedSeen = key; void this._loadOwed(); } }
    this._followAsks();
    { const l = this.hass.states[this.asks?.list ?? 'todo.family_hub_asks'], key = `${this.kid.name}|${this._askOn}|${l?.state ?? ''}|${(l as { last_updated?: string } | undefined)?.last_updated ?? ''}`; if (key !== this._asksSeen) { this._asksSeen = key; void this._loadAsks(); } }
    { const l = this.notes ? this.hass.states[this.notes] : undefined, key = `${this.kid.name}|${!!l}|${l?.state ?? ''}|${(l as { last_updated?: string } | undefined)?.last_updated ?? ''}`; if (key !== this._notesSeen) { this._notesSeen = key; void this._loadNotes(); } }
    if (!this._drawn && !this._drawWait) { this._drawWait = true; const go = (): void => { this._drawWait = false; this._drawn = true; };
      if ('requestIdleCallback' in window) (window as any).requestIdleCallback(go, { timeout: 200 }); else requestAnimationFrame(() => requestAnimationFrame(go)); }
    if (ch.has('hass')) this._checkUnlocks();
    this.renderRoot.querySelectorAll('.scrolly').forEach(scrollCue);
  }

  private _drawWait = false;
  protected willUpdate(ch: PropertyValues): void {
    // (batch 70) the day rules are judged on the house day: when it turns (3 am) or the school calendar changes, the list is read again
    if (this._all.length && this._dueKey !== `${houseDay()}|${schoolCalKey()}`) { this._dueKey = `${houseDay()}|${schoolCalKey()}`; this._chores = this._withPending(todayList(this._all)); }
    // (batch 13) set before FitController measures this draw: the 72 px floor changes what fits
    if (this.kid) this.toggleAttribute('data-pic', this._picMode);
    // (batch 13, R-051) his "Show all" is a parent's: it closes when the parent's window ends (a list he cannot leave strands him), and a
    // list opened from "See what I did" closes once there are jobs to do again
    if (this.kid && this._picMode && this._showAll && this.oneAtATime && !parentUnlocked() && !this._visit && (this._showAllByParent || this._block().todo.length)) { this._showAll = false; this._showAllByParent = false; }
    if (this._visit && !this._showAll) this._visit = false;
    if (ch.has('kid') && ch.get('kid') && (ch.get('kid') as KidConfig).name !== this.kid?.name) {
      this._drawn = false;
      // (batch 31, the break-it review) the dock turned this page to another child: the last child's failures go to the card (his jobs are
      // still the ones read), and his line is not left on the new child's page
      this._handOn(ch.get('kid') as KidConfig); showLine(this, this._put, '');
      // (batch 33's review) the last child's answers, asks and notes are not drawn for a moment on this child's page
      this._answers = []; this._asked = []; this._notes = []; this._noteDone = false; this._heldVisit.clear();
      // (batch 34) a spend's free Undo belongs to the visit that made it: another child's page is another visit
      this._madeHere.clear(); this._openP = new Set();
    } }
  /** Pointer-down on a job: the tile answers now (data-just), whatever the click does a moment later. */
  private _press(e: Event): void { const el = e.currentTarget as HTMLElement; el.setAttribute('data-just', ''); window.setTimeout(() => el.removeAttribute('data-just'), 700); }
  private _nope(uid: string): void { const el = this.renderRoot.querySelector(`[data-uid="${CSS.escape(uid)}"]`); if (!el) return; el.removeAttribute('data-nope'); void (el as HTMLElement).offsetWidth; el.setAttribute('data-nope', ''); window.setTimeout(() => el.removeAttribute('data-nope'), 450); }

  /* ---------------- unlock celebrations (high-water marks, never replay) ---------------- */
  private _checkUnlocks(): void {
    if (this._celebrate || !this.hass?.states[this._e.lifetime]) return;
    const life = this._life, grow = this._grow, slug = this._e.slug;
    const seen = lsGet<number | null>(`family-hub-seen-${slug}`, null), seenG = lsGet<number | null>(`family-hub-seen-grow-${slug}`, null);
    if (seen === null || seenG === null) { lsSet(`family-hub-seen-${slug}`, Math.max(seen ?? 0, life)); lsSet(`family-hub-seen-grow-${slug}`, Math.max(seenG ?? 0, grow)); return; }
    const cats = catalogueOf(!!this.kid.sheet), fresh = [...unlocksBetween(seen, life, cats), ...growBetween(seenG, grow, cats)];
    if (fresh.length) {
      const f = this.kid.favourites ?? [];
      this._celebrate = [...fresh].sort((a, b) => Number(f.includes(b.id)) - Number(f.includes(a.id)));
      this._confetti++;
      this._sound('unlock');
      if (this._picMode) say(`Wow ${this.kid.name}! You unlocked ${fresh[0].label}!`);
    }
  }
  private _closeCelebrate(open: boolean): void {
    const slug = this._e.slug;
    lsSet(`family-hub-seen-${slug}`, Math.max(lsGet(`family-hub-seen-${slug}`, 0), this._life));
    lsSet(`family-hub-seen-grow-${slug}`, Math.max(lsGet(`family-hub-seen-grow-${slug}`, 0), this._grow));
    this._celebrate = null;
    if (open && !this._wind) this._studio = true;
  }

  private async _loadWeek(): Promise<void> {
    if (!this.hass) return;
    const a = startOfDay(new Date()), b = addDays(a, 8), kid = this.kid.name;
    const cals = [{ id: this._e.calendar, family: false }, ...this.familyCalendars.map((id) => ({ id, family: true }))].filter((c) => this.hass!.states[c.id]);
    const out: KEvent[] = [];
    await Promise.all(cals.map(async (c) => {
      try {
        const rows = await this.hass!.callApi<any[]>('GET', `calendars/${c.id}?start=${encodeURIComponent(a.toISOString())}&end=${encodeURIComponent(b.toISOString())}`);
        for (const r of rows) {
          const title: string = String(r.summary ?? '').trim() || '(busy)';
          // (batch 10, N6) private by its title, place or notes: on his own calendar it stays as "Private" and its time; a family one is left out
          const priv = isPrivate(this.privateWords, { title, location: String(r.location ?? ''), description: String(r.description ?? '') });
          if (priv && c.family) continue;
          const rule = this.calRules.find((x) => x.entity === c.id); if (!priv && rule && !calShows(rule, title)) continue;
          out.push({ title: priv ? 'Private' : title, priv, start: r.start?.date ? new Date(`${r.start.date}T00:00:00`) : new Date(r.start.dateTime), end: r.end?.dateTime ? new Date(r.end.dateTime) : r.end?.date ? new Date(`${r.end.date}T00:00:00`) : undefined, allDay: !!r.start?.date, family: c.family }); // (batch 42) an all-day event's end is the day after its last
        }
      } catch { /* ignore */ }
    }));
    if (kid !== this.kid.name) return;
    out.sort((x, y) => x.start.getTime() - y.start.getTime());
    this._events = out;
  }

  /* ---------------- the jar ---------------- */
  /** A marble leaves the ticked family job and lands in the jar. In calm mode nothing travels: the jar just takes its marble. */
  private _flyMarble(row: Element | null): void {
    const jar = this.renderRoot.querySelector('.jar svg'), from = row?.querySelector('.check') ?? row;
    if (!jar || !from) return;
    const m = motion(this, '--m-5');
    if (!m.travel || !m.ms) { spark('marble', jar); return; }
    const a = from.getBoundingClientRect(), b = jar.getBoundingClientRect(), dot = document.createElement('i');
    dot.className = 'marble fly'; dot.setAttribute('aria-hidden', 'true');
    (this.renderRoot as ShadowRoot).appendChild(dot);
    // wherever "fixed" is measured from here (a glass panel above can move it), the marble starts on the row and ends on the jar
    // (and the card is zoomed to fill the screen: the measured screen pixels are divided by the zoom before they become the marble's own)
    const o = dot.getBoundingClientRect(), z = o.width / (dot.offsetWidth || 16) || 1;
    const x0 = (a.left + a.width / 2 - o.left) / z - 8, y0 = (a.top + a.height / 2 - o.top) / z - 8, x1 = (b.left + b.width / 2 - o.left) / z - 8, y1 = (b.top + 6 - o.top) / z - 8;
    const lift = Math.min(y0, y1) - 46;
    const fly = dot.animate([{ transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 1 }, { transform: `translate(${(x0 + x1) / 2}px, ${lift}px) scale(1.25)`, opacity: 1, offset: 0.5 }, { transform: `translate(${x1}px, ${y1}px) scale(.9)`, opacity: 1 }], { duration: m.ms * 0.8, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' });
    const land = (): void => { dot.remove(); if (jar.isConnected) spark('marble', jar); };
    fly.onfinish = land; fly.oncancel = land;
  }

  /* ---------------- ticking ---------------- */
  private _sound(s: Sfx): void { if (!this.quiet && !this._wind) sfx(s); else if (s === 'tick') sfx('tap'); }
  /** (batch 16, R-027) his balance as the page shows it and spends it: never under zero */
  private _have(): number { return Math.max(0, num(this.hass, this._e.points)); }
  /** (batch 16, R-027) a take-back that would go below zero is not done: he is told, and a parent may still do it through a strict pad
   *  (it opens no window and does not pass inside one), shown at once in place of any other pad. Its PIN is the parent's way through. */
  private _spent(c: ParsedChore): void {
    // the job as it is when the PIN is typed: taken back on another screen meanwhile, it is not taken back twice
    const again = (): void => { const now = this._chores.find((x) => x.uid === c.uid); if (now?.status === 'completed') this._toggle(now, true, true); };
    // a parent's own screen: the strict pad would pass unseen, so the parent is not told to ask a parent first
    if (ownDevice()) { again(); return; }
    const m = this._picMode ? SPENT_SAY_PIC : SPENT_SAY;
    this._nope(c.uid); this._say(m); if (this._picMode) say(m);
    if (!this.pin) return;
    if (this._picMode && kidRest()) return;
    this._pinAsk = { reason: m, run: again, strict: true, kid: this._picMode, quiet: true };
  }

  /** (batch 12, R-052) one tap, one job: a press on the Now place while it is held or not yet listening is taken and dropped (no sound, no answer: the card's touch still blooms). */
  private _dropped(c: ParsedChore): boolean {
    if (this._deaf(c.uid)) {
      const now = Date.now();
      if (this._focusOn() && c.uid === this._nextUid && this._hold?.uid !== c.uid && this._gate?.uid !== c.uid) { if (this._picMode) this._nextAt = now; }
      else this._dropAt = now;
      return true;
    }
    if (this._gate?.uid === c.uid) this._gate = null;
    return false;
  }
  private _focusOn(): boolean { return this.oneAtATime && !this._showAll; }
  /** Would a press on this job be dropped now? (Also asked by the card, so its touch draws the soft bloom.) */
  isDeaf(uid: string | null | undefined): boolean {
    if (!uid) return false;
    const c = this._chores.find((x) => x.uid === uid), now = Date.now();
    // (batch 15, R-050) a picture-mode child's done job is never taken back by a press, of any length, and never opens a pad: a parent
    // takes a tick back by holding the Undo arrow (or, in a parent's list, by holding the job). Batch 12's five seconds are inside this
    if (this._picMode && c?.status === 'completed') return true;
    if (!this._focusOn()) return false;
    if (this._hold?.uid === uid) return true;
    const g = this._gate;
    if (g && g.uid === uid) return now - (g.quiet ? Math.max(g.at, this._dropAt) : g.at) < g.ms;
    if (uid === this._nextUid) return !this._picMode && now - this._nextAt < TICK_SETTLE_MS; // (batch 13) a picture-mode child's Next only reads: a press on it is answered
    return false;
  }
  private _deaf(uid: string): boolean { return this.isDeaf(uid); }
  /** a tick from the Now place holds the job there; when the hold ends the next job comes in, and listens by the rule above */
  private _holdNow(uid: string): void {
    const ms = this._picMode ? TICK_HOLD_MS : TICK_SETTLE_MS;
    clearTimeout(this._holdT); this._gate = null;
    this._hold = { uid, at: Date.now() };
    this._holdT = window.setTimeout(() => this._release(uid), ms);
  }
  private _release(uid: string): void {
    if (this._hold?.uid !== uid) return;
    this._hold = null;
    const next = this._block().todo[0]?.uid;
    const host = this.renderRoot.querySelector('.focus') ?? this;
    // a reader's next job is deaf for the page's rise (none in calm mode); a picture-mode child's waits for the quiet
    this._gate = next ? { uid: next, at: Date.now(), ms: this._picMode ? TICK_SETTLE_MS : motion(host, '--m-4').travel ? 400 : 0, quiet: this._picMode } : null;
    if (this._doneAfterHold === uid) { this._doneAfterHold = ''; this._maybeAllDone(); }
  }
  private _letGo(uid: string): void { if (this._doneAfterHold === uid) this._doneAfterHold = ''; if (this._hold?.uid !== uid) return; clearTimeout(this._holdT); this._hold = null; }

  /** viaPin: a parent's PIN (or his list's visit) let this through; spentOk: a strict PIN typed for this very take-back (batch 16) */
  private _toggle(c: ParsedChore, viaPin = false, spentOk = false): void {
    if (!this.hass) return;
    if (!viaPin && this._dropped(c)) return;
    // (batch 72) first the routine, then the jobs: a job that waits answers with the routine nudged, and opens nothing
    if (!viaPin && this._locked(c)) { this._firstNudge(c); return; }
    // (batch 30a) the card may be ticking this very job as its timer ends: one tick, never two
    if (this._busy.has(c.uid) || paying.has(c.uid)) { this._nope(c.uid); return; }
    // Home Assistant is not answering: the tick is not shown as done (it could not be kept), and he is told why
    if (!houseUp()) { this._nope(c.uid); this._sound('error'); this._failed('away'); return; }
    // (batch 70) a weekly job paid this week is done until the week turns: it cannot be ticked again, or taken back once the night has passed
    if (c.weekDone) { this._nope(c.uid); return; }
    const done = c.status === 'completed';
    const ticks = lsGet<Record<string, number>>('fh-ticks', {});
    if (done && Date.now() - (ticks[c.uid] ?? 0) < 2000) { this._nope(c.uid); return; } // double-tap guard: a fresh tick can't be undone by the same flurry, but the tap still gets an answer
    if (done && !viaPin && this._picMode) { this._nope(c.uid); return; }
    // (batch 16, R-027) looked at before any pad opens. A parent who has just typed a strict PIN (this take-back's own pad, or the Undo
    // arrow's pad that opened his list) is not told to ask a parent and asked again
    if (done && !spentOk && !(this._picMode && this._visit && !!this.pin) && untickSpent(pointsNow(this._e.points, num(this.hass, this._e.points)), c.pts)) { this._spent(c); return; }
    if (done && !viaPin && Date.now() - (ticks[c.uid] ?? 0) > UNDO_MS) {
      if (this.pin) this._pinAsk = { reason: `Untick “${c.summary}”?`, run: () => this._toggle(c, true) };
      else this._say('Need to change that? Ask a parent.');
      return;
    }
    if (!done && !viaPin && this._jobWaits(c)) {
      // asked already: a second tap is for a parent who is standing there
      if (this._jobAsked(c)) { if (this.pin && this._picMode && kidRest()) { say(KID_SAY); return; } if (this.pin) this._pinAsk = { reason: `A parent is here: tick “${c.summary}”?`, run: () => this._tickHere(c), kid: this._picMode, strict: waitWhy(c, this.signOff, this.asks) !== 'big' }; else { const a = this._asked.find((x) => x.k === 'job' && x.uid === c.uid); if (a && !this._picMode) this._sayAsked(a); else this._say(`Asked. Waiting for a parent: ${c.summary}.`); } return; }
      // (batch 73) no phones to ask: a parent ticks it here with the PIN (his own pad in picture mode); with no PIN set nothing guards it
      // (the review) a strict pad: a parent's open window does not let him tick his own waiting jobs
      if (!this._askOn) { if (this.pin) { if (this._picMode && kidRest()) { say(KID_SAY); return; } this._pinAsk = { reason: `A parent ticks “${c.summary}”.`, strict: true, run: () => { const cur = this._chores.find((x) => x.uid === c.uid); if (cur && cur.status !== 'completed') void this._doToggle(cur, false, lsGet<Record<string, number>>('fh-ticks', {})); }, kid: this._picMode }; return; } }
      else { void this._askJob(c); return; }
    }
    this._doToggle(c, done, ticks);
  }

  private async _doToggle(c: ParsedChore, done: boolean, ticks: Record<string, number>): Promise<void> {
    this._busy.add(c.uid); paying.add(c.uid);
    if (!done) this._clearNotYet((x) => x.k === 'job' && x.uid === c.uid); // (batch 33's review) ticked after all (a parent's PIN, his list): its "Not yet" is done with
    const rowOf = (): Element | null => this.renderRoot.querySelector(`[data-uid="${CSS.escape(c.uid)}"]`);
    const slow = window.setTimeout(() => { const r = rowOf(); r?.setAttribute('data-busy', ''); r?.setAttribute('aria-busy', 'true'); }, 250);
    const to: Chore['status'] = done ? 'needs_action' : 'completed';
    this._pending.set(c.uid, to);
    // (batch 41, R-058) the stars a tick adds are worked out from his points before it and the job's own points, never read back afterwards
    const ha0 = num(this.hass, this._e.points), before = pointsNow(this._e.points, ha0);
    let adds = done || this._wind ? '' : starsAdded(before, c.pts, this._star);
    // (batch 37, R-032) a family job ticked in wind-down's quiet line: the plain tap only, no spark, burst or flying marble
    const hush = this._wind && c.lane === 'job';
    if (!done && this._focusOn() && c.uid === this._nowUid) this._holdNow(c.uid);
    else if (!done && this._focusOn() && c.uid === this._nextUid) this._nextAt = Date.now();
    // (batch 72) the routine's last tick of this part opens his practice and jobs: the tick's own sound and sparks, then the lock lifts, never a second sound
    const opens = !done && c.lane === 'routine' ? [...new Set(this._chores.filter((x) => this._locked(x)).map((x) => x.lane === 'grow' ? 'practice' : 'jobs'))] : [];
    this._chores = this._chores.map((x) => x.uid === c.uid ? { ...x, status: to } : x);
    if (opens.length && !this._firstLeft()) this._opened(opens);
    // the sound and the spark answer the touch, not Home Assistant
    if (!done && !hush) { const row = this.renderRoot.querySelector(`[data-uid="${CSS.escape(c.uid)}"]`), at = row?.querySelector('.check') ?? row;
      if (at) { spark('tick', at); const words = c.summary.toLowerCase();
        if (c.pts && !this._picMode && !this._wind) spark('points', at, { text: `+${c.pts}` });
        if (row && /trumpet|clarinet|piano|practice|music/.test(words)) spark('tada', row, { variant: /clarinet/.test(words) ? 'clarinet' : undefined });
        else if (row && /read|book|library/.test(words)) spark('book', row); }
      if (c.lane === 'job') this._flyMarble(row); }
    this._sound(done ? 'untick' : hush ? 'tick' : c.lane === 'job' ? 'coin' : 'tick');
    try {
      // (batch 30a) one tick-and-pay for his page, the morning board and the card (practice.ts); once the list has it, Home Assistant's list is the truth for this job
      // (batch 35, R-028) one act: ticked and paid together, or put back. No answer in 12 s is a wait, said as one, then read again
      const r = await tickAndPay(this.hass!, this._e, c, done, () => { this._pending.delete(c.uid); }, () => { this._say(CHECKING_SHOW); if (this._picMode) say(CHECKING_SAY); });
      if (this._msg === CHECKING_SHOW) this._say(''); // (the wait is over: said either way, here by saying nothing more)
      // (batch 35) the house had done it already: nothing was paid now, so no points are counted ahead and no stars are claimed
      if (r === 'already') adds = '';
      else if (c.pts) pointsAdded(this._e.points, ha0, before + (done ? -1 : 1) * c.pts);
      this._lost.delete(c.uid); // (batch 31) put right: nothing to hand on
      if (done) { delete ticks[c.uid]; keepTicks(ticks); return; }
      ticks[c.uid] = Date.now(); keepTicks(ticks);
      if (!hush) this._jump++;
      const id = Date.now();
      // (batch 41, R-058) a picture-mode child sees the stars this tick really added: each whole star more, or the part of one
      const st = this._star, more = Math.floor((before + c.pts) / st) - Math.floor(before / st);
      const text = c.lane === 'grow' && !(c.pts && !this._wind && !this._picMode) ? '🌱' : c.pts && !this._wind ? (this._picMode ? html`<span class="bstars" data-adds=${adds || 'part'}>${adds === 'whole' ? Array.from({ length: more }, () => starSvg(true, 40)) : partStar(Math.min(1, c.pts / st), 40)}</span>` : `+${c.pts}`) : '✓';
      if ((this._picMode || !c.pts) && !hush) { this._bursts = [...this._bursts, { id, text }]; setTimeout(() => { this._bursts = this._bursts.filter((b) => b.id !== id); }, 1300); }
      // (batch 14b) the last job of his block says its own line and the block's end as one, so neither cuts the other off
      if (this._picMode) { const end = this._endsBlock(); this._saidAll = end?.key ?? ''; say(doneSay(c.summary, adds, end?.slot, this.kid.name)); }
      // a picture-mode child's party waits for his ticked card to go (batch 12)
      if (this._picMode && this._hold?.uid === c.uid) this._doneAfterHold = c.uid; else if (!hush) this._maybeAllDone();
    } catch (err) {
      console.warn('Family Hub: chore update failed', err);
      // only this job goes back to how it was: the others ticked meanwhile keep their ticks
      const undone = this._pending.delete(c.uid);
      if (undone) { this._chores = this._chores.map((x) => x.uid === c.uid ? { ...x, status: c.status } : x); this._letGo(c.uid); }
      // (batch 31) a tick that did not save says it is not ticked; an untick says it did not save; one given up (it may still land)
      // claims neither. The tick itself saved and only its points failed: its own line, which does not invite a second tick, said in
      // picture mode; it does not outlive the page (nothing he can put right)
      // (batch 35) a take-back the house refused (its points are spent) says so as the page itself would, with the strict pad
      if (err instanceof TickRefused && err.reason === 'spent') { this._spent(this._chores.find((x) => x.uid === c.uid) ?? c); return; }
      if (undone) this._failed(err instanceof SlowError ? 'slow' : done ? 'save' : 'tick', { id: c.uid, uid: c.uid, want: to }); else this._failed('points');
    } finally { this._busy.delete(c.uid); paying.delete(c.uid); clearTimeout(slow); const r = rowOf(); r?.removeAttribute('data-busy'); r?.removeAttribute('aria-busy'); }
  }

  /** Is this part of his day finished, and not yet celebrated today? (Asked at the tick, so its spoken line can carry the end too.) */
  private _endsBlock(): { slot: Exclude<Slot, 'any'>; key: string } | null {
    const slot = daySlot(bedtimeFor(this.kid.bedtime, this._now), this._now) as Exclude<Slot, 'any'>;
    const now = this._chores.filter((c) => c.lane === 'routine' && (c.slot === slot));
    const jobs = this._chores.filter((c) => c.lane === 'job');
    const set = now.length ? now : jobs;
    if (!set.length || set.some((c) => c.status !== 'completed' && !this._jobAsked(c))) return null; // (batch 73) an asked job is his part done
    // (batch 14b) a tick still on its way to Home Assistant may yet fail: the block's end waits for the last save
    if (this._pending.size) return null;
    // "that's everything" is only true when nothing on the page is left to do: one part finished with other jobs waiting stays quiet
    if (this._block().dayTodo.length) return null;
    const key = `fh-alldone-${this._e.slug}-${new Date().toDateString()}-${slot}`;
    return allDoneSaid(this._e.slug, slot) ? null : { slot, key }; // (batch 46) one record a child, for today (practice.ts); `key` only names this end
  }
  private _maybeAllDone(): void {
    const end = this._endsBlock(), said = this._saidAll; this._saidAll = '';
    if (!end) return;
    const { slot, key } = end;
    keepAllDone(this._e.slug, slot);
    const n = this.kid.name;
    const card = this.renderRoot.querySelector('.jobs');
    if (!this._wind) { if (card) { spark('done', card); window.setTimeout(() => spark(slot === 'bed' ? 'moon' : 'stomp', card), 700); } else this._confetti++; this._sound(((this.kid.sound as Sfx) ?? 'done')); setTimeout(() => this._sound('done'), 700); }
    // (batch 14b) already said with the last tick's line: said again here it would cut that line off
    if (this._picMode && said !== key) say(ALL_DONE_SAY[slot](n));
    this._say(slot === 'bed' ? `All set for bed, ${n}. Sleep well.` : [`All done, ${n}. You stuck with it today.`, `That’s everything, ${n}. Nice and steady.`, `Legend effort, ${n}.`][Math.floor(Math.random() * 3)]);
  }

  /* ---------------- practice timer ---------------- */
  private _startPractice(c: ParsedChore): void {
    if (this._locked(c)) { this._firstNudge(c); return; } // (batch 72) a practice that waits for his routine does not start its timer either
    this._practice = { uid: c.uid, end: Date.now() + c.minutes * 60_000, mins: c.minutes, ...(c.song ? { song: true } : {}) };
    keepTimer(this._e.slug, this._practice);
    this._sound('tap');
    this._say(c.song ? `${c.minutes} minutes of music. Go!` : `${c.minutes} minutes on the clock. You’ve got this.`);
    if (c.song) this._song(c.minutes);
  }
  /** "Start with me" (F4): starting is harder than doing. Two minutes, visible on the job he is on now, and a sound at the end. It ticks nothing and gives nothing.
   *  A child whose spoken cues are on hears it start and end, on the screen he is standing at. */
  private _startWedge(c: ParsedChore): void {
    if (this._locked(c)) { this._firstNudge(c); return; }
    this._practice = { uid: c.uid, end: Date.now() + WEDGE_MIN * 60_000, mins: WEDGE_MIN, wedge: true };
    keepTimer(this._e.slug, this._practice);
    this._sound('tap');
    const m = `Two minutes. Let’s start: ${c.summary}.`;
    this._say(m); if (this.kid.cues?.on) say(m);
  }
  /** A timed job tagged @song plays music for as long as its timer runs: when the music stops, time is up. */
  private _song(minutes: number): void { this.dispatchEvent(new CustomEvent('song', { detail: { minutes }, bubbles: true, composed: true })); }
  private _stopPractice(): void {
    // (batch 30a) a timer whose time is up is the card's to end (it may be waiting for Home Assistant): a tap on its 0:00 does not throw the practice away
    if (this._practice && Date.now() >= this._practice.end) return;
    if (this._chores.find((x) => x.uid === this._practice?.uid)?.song) this._song(0);
    this._practice = null; keepTimer(this._e.slug, null);
  }
  /** (batch 30a, R-055) Each second: the timer drawn is the one kept under his name (the card ends timers, on any page, and clears it), and
   *  what the card had to tell him while his page was shut is told now that it is open (the same day only). The page ends nothing itself. */
  private _syncPractice(): void {
    if (!this.kid) return;
    const slug = this._e.slug, p = keptTimer(slug), q = this._practice;
    if ((p?.uid ?? '') !== (q?.uid ?? '') || (p?.end ?? 0) !== (q?.end ?? 0)) this._practice = p;
    if (!this._chores.length || this._noList) return;
    const t = told(slug); if (!t) return;
    tell(slug, null);
    if (new Date(t.at).toDateString() !== new Date().toDateString()) return;
    if (t.uid && this._chores.find((x) => x.uid === t.uid)?.status === 'completed') return;
    this._say(t.msg);
    if (t.ticked) this._maybeAllDone();
  }
  /** (batch 30a, R-055) The card has ended one of his timers while this page shows him: it has already ticked and paid a practice and
   *  asked for the sound; the page says so in its own words (his cues speak the starter's line, as before). */
  timerEnded(e: { kind: 'practice' | 'wedge' | 'song'; uid: string; mins: number; ticked: boolean; asked?: 'asked' | 'nophone' | 'pin' | '' }): void {
    this._practice = null;
    const c = this._chores.find((x) => x.uid === e.uid);
    if (e.kind === 'wedge') { const m = c && c.status !== 'completed' ? 'Two minutes done. You’ve started: keep going!' : 'Two minutes done. Nice start.'; this._say(m); if (this.kid.cues?.on) say(m); return; }
    if (e.kind === 'song') { this._say('Time’s up! All done? Tick it off.'); return; }
    // (batch 78) his practice waits for a parent: asked on the phones (his row shows ⏳ once the asks list is read again), or a parent ticks it here
    if (e.asked) { this._say(practiceWaitLine(e.mins, e.asked)); if (this._picMode) say(e.asked === 'asked' ? askedSay(c?.summary ?? 'Practice', true) : 'Find a parent.'); if (e.asked !== 'pin') void this._loadAsks(); return; }
    if (!e.ticked) return;
    this._chores = this._chores.map((x) => x.uid === e.uid ? { ...x, status: 'completed' } : x);
    const row = this.renderRoot.querySelector(`[data-uid="${CSS.escape(e.uid)}"]`);
    if (row) { spark('tick', row.querySelector('.check') ?? row); const w = (c?.summary ?? '').toLowerCase(); if (/trumpet|clarinet|piano|practice|music/.test(w)) spark('tada', row, { variant: /clarinet/.test(w) ? 'clarinet' : undefined }); }
    this._say(practiceDoneLine(e.mins));
    this._maybeAllDone();
  }

  /* ---------------- rewards ---------------- */
  /** What a reward costs, in the child's own words: "50 points" or "5 stars". */
  private _costWords(r: RewardConfig): string { const n = Math.max(1, Math.round(r.cost / this._star)); return this._picMode ? `${n} star${n === 1 ? '' : 's'}` : `${r.cost} points`; }
  /** First tap on a reward: never spends. It says where the child stands, or asks "Spend 50 points?" in the row (or for the PIN, for the big ones). */
  private _rewardTap(r: RewardConfig): void {
    if (Date.now() - this._heldAt < 600) return; // a second tap straight after "Yes" is not a choice
    if (this._saving || this._held) return; // (batch 32) one question at a time: not while another reward's points are on their way
    const have = this._have();
    // (batch 33's review) on the youngest's page a row that carries a parent's "Not yet" says it first, in the same one line
    const say = (m: string, by?: Element): void => sayLine(this._picMode && this._notYet(r.name) ? `A parent said not yet. Your stars are safe. ${m}` : m, by);
    // (batch 42, R-061) "⏳ Asked" answers first, whatever his points now: a reader's line offers Undo
    const asked = this._asked.find((a) => a.k === 'reward' && a.name === r.name);
    if (asked && !this._picMode) { this._sound('tap'); this._sayAsked(asked); return; }
    if (this._capped(r)) {
      // a limit is a rule of the game, said kindly: nothing red, and when it comes back
      const m = `You’ve had ${r.name} this week. It comes back on ${backDay(this._now)}.`;
      this._sound('locked'); if (this._picMode) say(m); this._say(m);
      return;
    }
    if (have < r.cost) {
      this._sound('locked');
      if (this._picMode) say(`${r.name}. Not yet! ${Math.ceil((r.cost - have) / this._star)} more stars.`);
      // (batch 42, R-061) a reader's "N to go" names a job of today's that covers it
      this._say(this._picMode ? `Saving up: ${Math.ceil((r.cost - have) / this._star)} more stars. You’ll get there.` : `Saving up: ${r.cost - have} to go. ${coverWords(r.cost - have, this._chores.filter((c) => c.status !== 'completed' && !this._jobAsked(c)))}`);
      return;
    }
    this._sound('tap');
    // a big reward: with approvals on, the row offers to ask a parent's phone (or the PIN, if one is standing here); otherwise the PIN, as before
    if ((r.approve ?? r.cost >= 60) && this._askOn) {
      if (this._asked.some((a) => a.k === 'reward' && a.name === r.name)) { const m = `Asked. Waiting for a parent: ${r.name}.`; if (this._picMode) say(m); this._say(m); return; }
      this._spend = r.name; if (this._picMode) say(`${r.name}. Ask a parent? Yes, or not now.`); return;
    }
    if ((r.approve ?? r.cost >= 60) && this.pin) { if (this._picMode && kidRest()) { say(KID_SAY); return; } if (this._picMode) say(`${r.name}. Ask a parent.`); void this._redeem(r, false, true); return; }
    this._spend = r.name;
    if (this._picMode) say(`${r.name}. ${this._spendQ(r)} Yes, or not now.`);
  }
  /** (batch 34, R-030) the spend question names whose points they are: "Spend 50 of Riley’s points?" ("… stars?" on a picture-mode page) */
  private _spendQ(r: RewardConfig): string { const n = Math.max(1, Math.round(r.cost / this._star)); return `Spend ${this._picMode ? n : r.cost} of ${this.kid.name}’s ${this._picMode ? (n === 1 ? 'star' : 'stars') : (r.cost === 1 ? 'point' : 'points')}?`; }
  /** A reward with a weekly limit that has been had as often as the limit allows this week. */
  private _capped(r: RewardConfig): boolean { return !!r.weekly && r.weekly > 0 && (spentThisWeek(this._e.slug, this._lines, this._now)[r.name] ?? 0) >= r.weekly; }
  private _redeeming = false;
  /** the reward whose points are on their way to Home Assistant: its row says "Saving…" until the answer comes */
  private _saving = '';
  /** `said`: the tap that asked for the PIN has already spoken (the pad opened for a picture-mode child then says nothing more) */
  private async _redeem(r: RewardConfig, checked = false, said = false): Promise<void> {
    const have = this._have();
    this._spend = '';
    if (have < r.cost || this._redeeming || this._undoing.size || this._capped(r)) return;
    const needs = r.approve ?? r.cost >= 60;
    if (needs && this.pin && !checked) {
      if (this._picMode && kidRest()) { say(KID_SAY); return; }
      this._pinAsk = { reason: `${this.kid.name}: ${r.name}?`, run: () => { void this._redeem(r, true); }, kid: this._picMode, quiet: said }; return;
    }
    // one spend at a time, and no celebration until Home Assistant has taken the points and written what is owed
    this._redeeming = true; this._saving = r.name; let undo = false;
    // (batch 34's review) the dock can turn this page to a brother while the spend is on its way: what is kept is the spender's
    const who = this.kid.name, e0 = this._e;
    try {
      const ha0 = num(this.hass, this._e.points), was = pointsNow(this._e.points, ha0), item = `${this.kid.name}: ${r.name}`, note = needs && !this.pin ? 'needs a parent OK' : '';
      const got: { id?: string } = {};
      if (this.owed && this.hass!.states[this.owed]) {
        // (batch 36, R-028) one act: the points and the line together (the house's script, or two calls with the line first); after
        // SLOW_MS a wait, then a re-read of both before saying either way
        await spendAndOwe(this.hass!, this._e, this.owed, r, item, note, () => { this._say(CHECKING_SHOW); if (this._picMode) say(CHECKING_SAY); }, got);
        if (this._msg === CHECKING_SHOW) this._say('');
        // (batch 34, R-030) a spend that needed no parent can be undone from his page while its line is open: free in this visit, then a
        // parent's (the strict pad). It is kept on this screen until the house's day turns.
        if (!needs && got.id) { keepSpend(e0.slug, { id: got.id, name: r.name, cost: r.cost, t: Date.now() }); if (this.kid.name === who) { this._madeHere.set(got.id, Date.now()); this._openP = new Set([...this._openP, got.id]); } undo = true; }
      } else await inTime(this.hass!.callService('script', 'fh_add_points', { kid: this._e.slug, points: -r.cost, lifetime: false, reason: `reward: ${r.name}` })); // (no rewards list: only the points, as before)
      pointsAdded(e0.points, ha0, was - r.cost); // (batch 16) a take-back straight after a spend reads the spent balance
    } catch (err) { this._failed(err instanceof SlowError ? 'slow' : 'spend'); return; } finally { this._saving = ''; window.setTimeout(() => { this._redeeming = false; }, 1500); }
    void this._loadOwed(); // (the line is read back: a weekly limit counts it on this screen at once)
    if (r.weekly) { noteSpend(e0.slug, r.name); this._spentN++; }
    this._clearNotYet((x) => x.k === 'reward' && x.name === r.name); // (batch 33's review) bought after all: the "Not yet" and its card are done with
    this._confetti++; this._jump++; this._sound('unlock');
    // a DJ reward hands tonight's jukebox to this child (the Music page reads this)
    if (r.dj ?? /\bdj\b|dinner music/i.test(r.name)) lsSet('fh-dj', { kid: this.kid.name, day: new Date().toDateString() });
    if (this._picMode) say(`Yay! ${r.name}!`);
    // (batch 33, R-036) what is his now, and what is left, in his page's own unit (batch 34: a spend with an Undo says it in its line under
    // his points instead, "<reward> is yours · Undo": one in, one out)
    if (!undo) { const left = Math.max(0, have - r.cost), n = this._picMode ? Math.floor(left / this._star) : left, u = this._picMode ? (n === 1 ? 'star' : 'stars') : (n === 1 ? 'point' : 'points');
      this._say(`${r.name} is yours. ${n} ${u} left.`); }
    if (needs && !this._owed.includes(r.name)) this._owed = [...this._owed, r.name];
  }

  /** (batch 34, R-030) his spends made on this screen today whose lines are still open, newest first */
  private _undos(): KeptSpend[] { return this.owed ? keptSpends(this._e.slug, this._now).filter((x) => this._openP.has(x.id)).reverse() : []; }
  /** An Undo pressed: free in the visit that made the spend (and, where a page never goes home, a phone, a parent's screen, for its first
   *  three minutes at most); after it a parent's, through the strict pad (no window opens on a child's page) */
  private _undoTap(x: KeptSpend): void {
    if (this._undoing.has(x.id) || Date.now() - this._undoAt < 400 || this._pinAsk) return; // two quick taps send one call
    // (the review) not while a spend is on its way (each judges by whether his points moved), and only a record still kept today
    if (this._redeeming || this._saving || !keptSpends(this._e.slug).some((y) => y.id === x.id)) return;
    this._undoAt = Date.now(); this._sound('tap');
    const made = this._madeHere.get(x.id);
    if ((made !== undefined && Date.now() - made < FREE_UNDO_MS) || !this.pin) { void this._undo(x); return; }
    if (this._picMode && kidRest()) { say(KID_SAY); return; }
    // (the tap said nothing: on a picture-mode page the pad says "This one is for a parent." once)
    this._pinAsk = { reason: `Undo ${this.kid.name}’s ${x.name}?`, run: () => { void this._undo(x); }, strict: true, kid: this._picMode };
  }
  /** The line comes off the rewards list only while it is open, and the points go back after (the house's script, or the card's two steps). */
  private async _undo(x: KeptSpend): Promise<void> {
    if (this._undoing.has(x.id) || !this.hass || !this.owed) return;
    this._undoing.add(x.id); this._spentN++;
    const e0 = this._e, slug = e0.slug, ha0 = num(this.hass, e0.points), was = pointsNow(e0.points, ha0);
    try {
      await undoSpend(this.hass, e0, this.owed, x, `${this.kid.name}: ${x.name}`, x.id, () => { this._say(CHECKING_SHOW); if (this._picMode) say(CHECKING_SAY); });
      if (this._msg === CHECKING_SHOW) this._say('');
      pointsAdded(e0.points, ha0, was + x.cost);
      dropSpend(slug, x.id); this._madeHere.delete(x.id); unnoteSpend(slug, x.name); this._openP.delete(x.id);
      const n = Math.max(1, Math.round(x.cost / this._star)), m = `Undone. ${this._picMode ? `${n} star${n === 1 ? '' : 's'}` : `${x.cost} points`} back.`;
      this._say(m); if (this._picMode) say(m);
      // (the review) the pressed Undo is gone: the focus goes to his points
      void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>('.rwhead .ptsline, .rwhead .stat')?.focus({ preventScroll: true }));
    } catch (err) {
      // `gone`: handed over, or undone on another screen: the line is not drawn again. (`not paid`: the card has put the line back, so the
      // Undo stays.)
      if (err instanceof SpendRefused && err.reason === 'gone') { dropSpend(slug, x.id); this._openP.delete(x.id); }
      this._failed(err instanceof SlowError ? 'slow' : err instanceof SpendRefused && err.reason === 'gone' ? 'gone' : 'undo');
    } finally { this._undoing.delete(x.id); this._spentN++; void this._loadOwed(); }
  }

  /** (batch 75) a face's question closes by itself after 20 s untouched, so it never stands on a shared wall (or holds a card back) for long */
  private _feelT = 0;
  private _feelPick(f: string): void {
    this._feel = f; this._sound('tap');
    clearTimeout(this._feelT); this._feelT = window.setTimeout(() => { if (this._feel === f) this._feel = ''; }, FEEL_OPEN_MS);
    // a child who cannot read hears the follow-up question that the card now shows
    if (this._picMode) say(FEEL_ASK[FEEL_KIND(f)]);
  }
  private _feelReply(kind: 'hug' | 'chat' | 'ok' | 'share', name = ''): void {
    const n = this.kid.name;
    if (kind === 'chat' || kind === 'share') {
      const words = this._feel ? `${n} is feeling ${this._feel} and would like ${kind === 'share' ? 'to tell a parent about it' : 'a chat later'}.` : `${n} would like a chat with a parent${this._wind ? ' before bed' : ''}.`;
      void this._chatNote(kind, words, this._feel);
    }
    const msg = kind === 'hug' ? 'Go find a parent for a big hug 🤗' : kind === 'ok' ? 'Good to know. Thanks for sharing.' : this.kid.older ? 'Sent. Nothing shows on the wall.' : 'I’ve left a note for a parent.';
    this._say(msg); if (this._picMode) say(name ? `${name}. ${msg}` : msg); // (batch 41) his line starts with the name of what he pressed
    this._feel = '';
  }

  /** The note is real. With approvals set up it goes to the parents' phones and waits on the bell (one line on the asks list, behind the PIN: the bell's count is all that shows, so an older child's stays private).
   *  Without them, or if that fails: a notification in Home Assistant and, unless he is in older mode, a chip on the shared pages. Nothing here promises that someone is on the way. */
  private async _chatNote(kind: 'chat' | 'share', words: string, feeling: string): Promise<void> {
    const n = this.kid.name, title = kind === 'share' ? 'has something good to share' : 'would like a chat';
    if (this.hass && this._askOn) {
      if (this._asked.some((a) => a.k === 'chat')) return; // one note waits already: a second tap sends nothing more
      const ask: Ask = { v: 1, id: newAskId(), k: 'chat', kid: this._e.slug, who: n, name: title, cost: 0, t: Date.now() };
      this._asked = [...this._asked, ask];
      try { await inTime(sendAsk(this.hass, this.asks!, ask, 0, words)); return; }
      catch { this._asked = this._asked.filter((a) => a.id !== ask.id); /* the old way, below */ }
    }
    Promise.resolve(this.hass?.callService('persistent_notification', 'create', { title: `${n} ${title}`, message: words, notification_id: `fh_chat_${this._e.slug}` })).catch(() => { /* the event below still reaches the card */ });
    if (!this.kid.older) this.dispatchEvent(new CustomEvent('fh-kid-wants-chat', { bubbles: true, composed: true, detail: { name: n, kind, feeling } }));
  }

  /** Days off are a parent's call: the sheet (one big button per day) opens from the child's settings, which sit behind the PIN. */
  openDays(): void { this._days = true; }
  /** (batch 36, R-028) said only once Home Assistant has taken it; a failure says so, and the button shows what is really stored */
  // (the review) a second press while the first is on its way builds on the first, not on the week Home Assistant has not yet sent back
  private _weekAhead: { w: string; n: number } | null = null;
  private _dayOff(i: number): void {
    const w = (this._weekAhead?.w ?? this.hass?.states[this._e.week]?.state ?? '-------').padEnd(7, '-').slice(0, 7);
    const n = w[i] === 'O' ? '-' : 'O', v = w.slice(0, i) + n + w.slice(i + 1);
    this._weekAhead = { w: v, n: (this._weekAhead?.n ?? 0) + 1 };
    const done = (): void => { if (this._weekAhead && --this._weekAhead.n <= 0) this._weekAhead = null; };
    inTime(this.hass!.callService('input_text', 'set_value', { entity_id: this._e.week, value: v }))
      .then(() => { done(); this._say(n === 'O' ? 'Marked as a day off.' : 'Day off removed.'); }, (err) => { this._weekAhead = null; this._failed(err instanceof SlowError ? 'slow' : 'save'); });
  }
  private _daysSheet(): TemplateResult {
    const w = (this.hass?.states[this._e.week]?.state ?? '-------').padEnd(7, '-').slice(0, 7);
    return html`<div class="celebrate" @click=${(e: Event) => { if (e.target === e.currentTarget) this._days = false; }}>
      <div class="glass cbox" role="dialog" aria-modal="true" aria-label="Days off">
        <h2 class="t-head">Days off this week</h2>
        <span class="muted" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600);text-align:center">A day off never counts against ${this.kid.name}’s week.</span>
        <div class="daybtns">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => html`<button class="tap" aria-pressed=${String(w[i] === 'O')} @click=${() => this._dayOff(i)}>${d}<span>${w[i] === 'O' ? 'Day off' : w[i] === 'G' ? 'Good day' : '–'}</span></button>`)}</div>
        <button class="pill tap primary" style="height:52px;padding:0 28px;font-size:var(--fs-3)" @click=${() => { this._days = false; }}>Done</button>
      </div></div>`;
  }

  /** (batch 31, R-135) Something failed: its key's sentence on his line, and on a picture-mode page one spoken line that ends on what he
   *  can do (batch 14a; never spoken on a reader's page). A failure where something he did was lost (a tick, a save, a send) outlives the
   *  page: when the page goes, the card keeps it until it is pressed. `job`: the job a failed tick or un-tick was for, and the state it
   *  was asked for (a later tick of it that saves, or the list reading that state when the page goes, takes the failure back). */
  private _failed(k: FailKey, keep?: { id: string; uid?: string; want?: Chore['status'] }): void {
    // (batch 46, R-132) after the page has gone the failure is not shown or spoken here (no timer is left running): it goes straight to the card
    const m = this.isConnected ? failLine(this, this._put, k, this._picMode) : failShown(k, this._picMode);
    if (keep) { this._lost.set(keep.id, { ...keep, m }); if (!this.isConnected && this.kid) { this._handOn(this.kid); this._lost.delete(keep.id); } }
  }
  /** (batch 31) his line, on the card's reading time: the page holds no timer of its own for it */
  private _say(m: string): void { showLine(this, this._put, this.isConnected ? m : ''); } // (batch 46, R-132) a page that has gone starts no timer for a line nobody can read
  private _put = (m: string): void => { this._msg = m; if (m !== this._actMsg) { this._msgAct = ''; this._actMsg = ''; } };
  /** (batch 42, R-061) "Asked" answers a tap: the line says whom it waits for and offers Undo, for at least ASK_UNDO_MS */
  private _sayAsked(a: Ask): void {
    const m = `Asked. Waiting for a parent: ${a.name}.`;
    this._actMsg = m; showLine(this, this._put, m, Math.max(ASK_UNDO_MS, readMs(m))); this._msgAct = a.id;
  }
  /** (batch 42, R-061) Undo on an ask: its open line comes off the list and the notice off the phones; nothing was spent or ticked */
  private async _undoAsk(id: string): Promise<void> {
    const a = this._asked.find((x) => x.id === id);
    if (!a || !this.hass || this._undoingAsk) return;
    this._undoingAsk = true; this._msgAct = ''; this._actMsg = '';
    try {
      const r = await inTime(takeBackAsk(this.hass, this.asks ?? {}, id));
      if (r === 'gone') { this._failed('gone'); return; }
      this._asked = this._asked.filter((x) => x.id !== id); this._sound('tap'); this._say(`Undone. Not asked any more: ${a.name}.`);
    } catch (err) { this._failed(err instanceof SlowError ? 'slow' : 'undo'); }
    finally { this._undoingAsk = false; }
  }
  /** (batch 42, R-061) the locked Studio button rings the jobs that count (and a folded part of the day that holds one), for RING_MS */
  private _ringJobs(uids: string[]): void {
    this._ring = new Set(uids); clearTimeout(this._ringT);
    this._ringT = window.setTimeout(() => { this._ring = new Set(); }, RING_MS);
    void this.updateComplete.then(() => { for (const l of this.renderRoot.querySelectorAll<HTMLElement>('.blist, .list')) l.querySelector<HTMLElement>('[data-ring]')?.scrollIntoView({ block: 'nearest', behavior: motion(this, '--m-4').travel ? 'smooth' : 'auto' }); });
  }
  /** (batch 31) the failures he has not put right, one for each thing (a job by its uid, 'send', 'look' for the Studio's), handed to
   *  the card when the page goes or the dock turns it to another child. A later save of the same thing takes its own back, no other */
  private _lost = new Map<string, { id: string; m: string; uid?: string; want?: Chore['status'] }>();
  private _card: Element | null = null;
  /** One put right meanwhile, on this screen or another, as the list now reads, is not handed on: its words would no longer be true.
   *  `k`: the child they were his (the page may already show another) */
  private _handOn(k: KidConfig): void {
    const list = kidEntities(k).chores;
    for (const l of this._lost.values()) {
      const now = l.uid ? this._chores.find((x) => x.uid === l.uid) : undefined;
      if (now && now.status === l.want) continue;
      this._card?.dispatchEvent(new CustomEvent('fh-lost', { detail: { kid: k.name, list, ...l } }));
    }
    this._lost.clear();
  }

  /** The little picture of something to unlock: the drawn avatar wearing it, or (a painted character) the thing's own picture. */
  private _itemPic(look: Look, u: Unlock, size: number, crop: 'head' | 'full'): TemplateResult {
    if (this.kid.sheet) return html`<span aria-hidden="true" style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:${crop === 'head' ? '50%' : '22%'};background:${u.swatch ? u.id : 'var(--chip-strong)'};font-size:${Math.round(size * 0.56)}px;line-height:1">${u.swatch ? '' : itemEmoji(u.cat, u.id)}</span>`;
    return renderAvatar(applyItem(look, u.cat, u.id, u.swatch), { size, crop, still: true, age: this.kid.age });
  }

  /* ---------------- render ---------------- */
  render(): TemplateResult | typeof nothing {
    if (!this.kid || !this.hass) return nothing;
    const [msg, msgOut] = linger(this, 'msg', this._msg);
    if (this._studio) return html`<fh-studio .hass=${this.hass} .kid=${this.kid} .art=${this.art} .look=${this._look} .life=${this._life} .grow=${this._grow} @close=${() => { this._studio = false; this._jump++; }} @fh-lost=${(e: CustomEvent<string>) => { if (e.detail) this._lost.set('look', { id: 'look', m: e.detail }); else this._lost.delete('look'); }}></fh-studio>`;
    const e = this._e, h = this.hass;
    const missing = !h.states[e.points] || !h.states[e.chores], note = this._cardNote(), answer = note ? undefined : this._cardAnswer(), term = note || answer ? undefined : this._cardTerm();
    return html`<div style="display:contents;--kid:${slotVar(this.kid.colour)}">
      ${this._hero()}
      ${missing ? html`<section class="glass jobs"><div class="empty"><h2 class="t-sub">Set up ${this.kid.name}’s page</h2>
        <span>Create <b>${e.chores}</b> and <b>${e.points}</b> in Home Assistant.</span></div></section>` : this._jobs()}
      <div class="side scrolly ${this._picMode && !this._wind ? 'low' : ''}" ?data-fits=${this._wind} @scroll=${scrollCue}>${this._wind ? html`${this._windCard()}<section class="glass card">${this._weekBody()}</section>${this._windChat()}${this._jar()}`
        // a small child's own controls sit low on a wall panel: his stars and what is coming up go under the feelings card, the jar (nothing to press) goes on top
        // (batch 75) every reading child has the same side column: the feelings faces (older mode's own card is gone); "Talk to a parent" is on his own card
        : this._picMode ? html`${this._jar()}${this._feelCard()}${this._tabs()}` : html`${this._tabs()}${this._jar()}${this._feelCard()}`}</div>
      ${this._bursts.map((b) => html`<span class="burst" style="left:150px;top:260px">${b.text}</span>`)}
      ${this._confetti && !this._wind ? keyed(this._confetti, confetti(this._confetti)) : nothing}
      ${this._celebrate ? this._celebration() : note ? this._noticedCard(note) : answer ? this._answerCard(answer) : term ? this._termCard(term) : nothing}
      ${this._days ? this._daysSheet() : nothing}
      ${this._pinAsk ? html`<fh-pin .pin=${String(this.pin)} reason=${this._pinAsk.reason} .strict=${!!this._pinAsk.strict} .kid=${!!this._pinAsk.kid} .quiet=${!!this._pinAsk.quiet} @ok=${() => { const r = this._pinAsk!.run; this._pinAsk = null; r(); }} @cancel=${() => { this._pinAsk = null; }}></fh-pin>` : nothing}
      <div class="says" role="status" aria-live="polite">${msg ? html`<div class="toast" ?data-closing=${msgOut} @click=${() => { this._say(''); toastShut(this.renderRoot); }}>${msg}${this._msgAct && msg === this._actMsg && this._asked.some((a) => a.id === this._msgAct) ? html`<button class="tundo tap" data-act="ask-undo" @click=${(e: Event) => { e.stopPropagation(); void this._undoAsk(this._msgAct); }}>Undo</button>` : nothing}</div>` : nothing}</div>
    </div>`;
  }

  /** His card: his picture, his name and the way into his studio. Nothing is counted here: the page keeps two measures only, today's ring (on the jobs card) and the family jar.
   *  Points are with the rewards, where they are spent; rank and the next unlock are in the studio, where they pay off. */
  private _hero(): TemplateResult {
    const e = this._e, h = this.hass!, look = this._look, pts = this._have(), fold = this._foldNote();
    return html`<section class="glass hero" aria-label="${this.kid.name}’s avatar">
      <button class="tap avbtn" aria-label="Make ${this.kid.name} jump" @click=${() => { this._jump++; this._sound((this.kid.sound as Sfx) ?? 'tap'); if (this._picMode) say(`Hi ${this.kid.name}! You have ${Math.floor(pts / this._star)} stars.`); }}>
        ${this._drawn ? renderAvatar(look, { size: 186, jump: this._jump, label: `${this.kid.name}’s avatar`, age: this.kid.age, ring: slotVar(this.kid.colour) }) : html`<span class="avph"></span>`}</button>
      <div style="display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 10px;max-width:100%;z-index:1"><h1 class="name" style="--nl:${Math.max(1, this.kid.name.length)}">${this.kid.name}</h1></div>
      ${fold && !(this._picMode && this._cardNote()) ? html`<p class="noteline muted" data-noteline=${fold.id}>${NOTE_FOLD} ${fold.text}</p>` : nothing}
      ${(() => { const a = this._foldAnswer(); if (!a || this._cardAnswer()) return nothing; const w = this._answerWords(a);
        // (batch 33's review) on the youngest's page the quiet line is a picture with its words, and a tap says them
        return this._picMode ? html`<button class="noteline tap pwb" data-answerline=${a.ask.id} @click=${(e: Event) => say(w, e.currentTarget as Element)}>${pw('🎉', w)}</button>` : html`<p class="noteline muted" data-answerline=${a.ask.id}>${w}</p>`; })()}
      ${(() => { const t = this._term; if (!t || !termFolds(t) || fold || this._foldAnswer()) return nothing; const w = termFold(t);
        // (batch 40) the quiet line after his press, to the end of the next day; on the youngest's page a picture that says it
        return this._picMode ? html`<button class="noteline tap pwb" data-termline=${t.id} @click=${(e: Event) => say(w, e.currentTarget as Element)}>${pw(jarPic(1, 40, 50, 'jq'), w)}</button>` : html`<p class="noteline muted" data-termline=${t.id}>${w}</p>`; })()}
      ${this._wind ? html`<div class="nextup"><span style="font-size:var(--fs-2);font-weight:var(--w-bold, 700);padding:6px">🌙 ${this._picMode ? 'My look' : 'Studio'} opens ${this.studioWait ? 'after tomorrow’s jobs' : 'in the morning'}</span></div>` : nothing}
      ${this.kid.special_time && !this._picMode ? html`<span class="muted" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">💛 Your time: ${this.kid.special_time}</span>` : nothing}
      ${this._wind && this._picMode && this.ask ? html`<div class="lowrow" style="margin-top:auto"><button class="askbtn tap" data-act="ask" aria-label="Ask a question" @click=${() => { this._sound('tap'); this.dispatchEvent(new CustomEvent('ask', { bubbles: true, composed: true })); }}><span class="pwi">${icon('ask', 40)}</span><span>Ask</span></button></div>` : nothing /* in the evening the studio is shut, but his Ask button stays where he can reach it */}
      ${this._wind ? nothing : (() => {
        const left = this._block().dayTodo.length, wait = this.studioWait && left > 0; // one rule for every child, not his "one job at a time" (0.38.31)
        // (batch 28, R-043) in the school morning's window the lock says when it opens, never a count of jobs (a count pulls him to tick a practice unplayed)
        const amShut = wait && this._block().am != null;
        // a child who cannot read reaches the helper from his own page: one big picture button, low enough for a four-year-old at the wall
        const askOn = this._picMode && this.ask;
        // (batch 75) a reading child's button says it plainly, with no count and no line over it: the day ring is the page's one count
        const line = wait && !amShut && this._picMode;
        // (batch 75, R-064) a reading child's "Talk to a parent" sits on his own card, over the Studio button: the side column keeps its room
        // for the rewards list (four whole rows), and his picture gives way on a short panel
        const talk = !this._picMode;
        return html`${talk ? html`<div class="talkrow">${this._talkBtn('talk')}</div>` : nothing}${line ? html`<span class="muted" style="font-size:var(--fs-2);font-weight:var(--w-bold, 700);margin-top:auto">First jobs, then my look</span>` : nothing}
          <div class="lowrow" style=${line || talk ? '' : 'margin-top:auto'}>${askOn ? html`<button class="askbtn tap" data-act="ask" aria-label="Ask a question" @click=${() => { this._sound('tap'); this.dispatchEvent(new CustomEvent('ask', { bubbles: true, composed: true })); }}><span class="pwi">${icon('ask', 40)}</span><span>Ask</span></button>` : nothing}
          <button class="pill tap studio ${this._picMode ? 'pwb' : ''}" ?data-locked=${wait} aria-label=${amShut ? `${this._picMode ? 'My look' : 'Style studio'}: opens this afternoon` : wait ? (this._picMode ? `My look: ${left} job${left === 1 ? '' : 's'} to go first` : STUDIO_AFTER) : nothing} style="height:${askOn || this._picMode ? 72 : 52}px;flex:1 1 0;min-width:0;justify-content:center;font-size:var(--fs-3);flex-shrink:0" @click=${(e: Event) => {
            // the words above the button are a promise, so the button keeps it: jobs first. Nothing pops up; a child who cannot read hears it once.
            // not yet: the padlock gives a small wiggle and, for a child who cannot read, the reason is spoken. Nothing red, no error message.
            if (wait) { this._sound('locked'); const b = e.currentTarget as HTMLElement; b.removeAttribute('data-nudge'); void b.offsetWidth; b.setAttribute('data-nudge', ''); if (this._picMode) say(amShut ? 'My look opens this afternoon.' : left === 1 ? 'One more job, then your look.' : `${left} jobs to go.`);
              // (batch 42, R-061) a reader's tap rings the jobs that count, and one line says so (in the morning window, when it opens)
              else if (amShut) this._say(STUDIO_PM); else { this._ringJobs(this._block().dayTodo.map((c) => c.uid)); this._say(STUDIO_FIRST); }
              return; }
            this._studio = true; this._sound('tap'); if (this._picMode) say('My look!'); }}>${this._picMode ? pw(icon(wait ? 'lock' : 'palette', 20), amShut ? 'My look this afternoon' : wait ? `${left} job${left === 1 ? '' : 's'} to go` : 'My look') : amShut ? html`${icon('lock', 20)}Studio this afternoon` : wait ? html`${icon('lock', 20)}${STUDIO_AFTER}` : html`${icon('palette', 20)}Style studio`}</button></div>`;
      })()}
    </section>`;
  }

  /** What is on for this part of the day. */
  private _block() {
    const bt = bedtimeFor(this.kid.bedtime, this._now);
    const slot = daySlot(bt, this._now);
    const list = this._chores;
    const routineNow = this._night ? [] : list.filter((c) => c.lane === 'routine' && (c.slot === slot || (c.slot === 'any' && !this._wind)));
    // (batch 71) on the day board every job and practice of today is on the page, so they all count (the studio's lock, the end of a part, the ring)
    const bd = this._boardOn;
    const jobs = this._wind ? [] : list.filter((c) => c.lane === 'job' && (bd || c.slot === 'any' || c.slot === slot || (slot === 'after' && c.slot === 'am')));
    const grow = bd ? list.filter((c) => c.lane === 'grow') : this._night ? [] : this._wind ? list.filter((c) => c.lane === 'grow' && c.slot === 'bed') : list.filter((c) => c.lane === 'grow' && c.slot !== 'bed' || (c.lane === 'grow' && slot === 'bed'));
    const later = list.filter((c) => c.lane === 'routine' && c.status !== 'completed' && c.slot !== slot && c.slot !== 'any' && ((slot === 'am') || (slot === 'after' && c.slot === 'bed')));
    // picture mode shows the routine, then (batch 73) his family jobs of this part of the day (at wind-down those of bedtime: a plate to the
    // bench), so he can tick them himself and a parent says yes; practice stays off his page
    const picJobs = this._night ? [] : this._wind ? list.filter((c) => c.lane === 'job' && c.slot === 'bed') : jobs;
    const visible = this._picMode ? [...routineNow, ...picJobs] : [...routineNow, ...jobs, ...grow];
    // (batch 73) a job already asked about is done from his side (it waits for a parent's yes, marked ⏳): Now, the count and the Studio's
    // lock move on, and it is ticked when the yes comes
    const todo = visible.filter((c) => c.status !== 'completed' && !this._jobAsked(c));
    const base = { bt, slot, routineNow, jobs, grow, later, visible, todo, done: visible.length - todo.length, total: visible.length, dayTodo: todo, am: null as number | null, after: [] as ParsedChore[] };
    // (batch 28, R-043) a school morning before he leaves: Now, Next, the count and the heading are the morning routine's; family jobs and
    // practice wait under "Later today" (still tickable there), and once the routine is done only a job that fits before he leaves is offered
    const am = slot === 'am' ? this._amLeft : null;
    if (am == null) return base;
    const after = this._picMode ? [] : list.filter((c) => jobs.includes(c) || grow.includes(c));
    const rTodo = routineNow.filter((c) => c.status !== 'completed' && !this._jobAsked(c));
    const amTodo = rTodo.length ? rTodo : after.filter((c) => c.status !== 'completed' && this._fits(c, am));
    return { ...base, visible: routineNow, todo: amTodo, done: routineNow.length - rTodo.length, total: routineNow.length, am, after };
  }
  /** (batch 28, R-043) minutes until he leaves (0 once his time has come), on a school morning in the window; else null. The card knows the school
   *  days and his leaving time (`leaveAt`); a weekend or a holiday sends -1, so the page is as it always was. */
  private get _amLeft(): number | null {
    if (!this.morning || this.leaveAt < 0 || this._night || this._wind) return null;
    // (the break-it review) from his leaving time to the window's end nothing fits: the page says it is time to go, as the board does
    return Math.max(0, this.leaveAt - (this._now.getHours() * 60 + this._now.getMinutes()));
  }
  /** (batch 28) a job fits when its minutes (ten when it gives none) and five more fit before he leaves; a job whose timer runs stays, however little time is left */
  private _fits(c: ParsedChore, left: number): boolean {
    return this._practice?.uid === c.uid || (c.minutes || NO_MINUTES_AS) + FIT_SPARE_MIN <= left;
  }
  /** (batch 28, R-043) a timer's start (or "Start with me") on a school morning only where it fits before he leaves; a routine job keeps its own */
  private _mayStart(c: ParsedChore): boolean {
    const am = this._now.getHours() < 12 ? this._amLeft : null;
    return am == null || c.lane === 'routine' || this._fits(c, am);
  }
  /** (batch 28) "Leave at 7:50 am.", or "Time to go!" once his time has come */
  private _amLeaveWords(): string {
    const m = this.leaveAt;
    return this._amLeft === 0 ? 'Time to go!' : `Leave at ${t12(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`)}.`;
  }
  /** (batch 28) "Morning jobs done. Leave at 7:50 am." (just the leaving words for a child with no morning routine) */
  private _amDoneWords(hasRoutine = true): string { return hasRoutine ? `Morning jobs done. ${this._amLeaveWords()}` : this._amLeaveWords(); }

  /** his job list could not be read and nothing was kept (Home Assistant away, a list never read on this screen): said plainly, never "All done" */
  private _noList = false;
  private _jobs(): TemplateResult {
    if (this._noList && !this._chores.length) return html`<section class="glass jobs" aria-label="Jobs">
      <div style="display:flex;align-items:center;gap:14px"><div style="flex:1"><h1 class="t-title">Today</h1></div></div>
      <div class="list"><div class="wind" data-act="nolist" role="status"><span style="color:var(--ink2)">${icon('alert', 44)}</span><span>Your jobs can’t be read just now. They will come back by themselves.</span></div></div></section>`;
    const { bt, slot, routineNow, jobs, grow, later, visible, todo, done, total, am, after } = this._block();
    // the one thing to do now: the first job that is not ticked yet
    // (batch 12) the job held in the Now place; one gone from the list while held lets the next one in by the same rule
    const held = this._hold ? this._chores.find((x) => x.uid === this._hold!.uid && x.status === 'completed') : undefined;
    if (this._hold && !held) { const u = this._hold.uid; queueMicrotask(() => { clearTimeout(this._holdT); this._release(u); }); }
    this._nowUid = held?.uid ?? todo[0]?.uid ?? '';
    const left = total - done;
    const C = 2 * Math.PI * 22, frac = total ? done / total : 0;
    // (batch 17, R-059) late in the evening the page counts nothing and names no bedtime: the jobs stay, and the night words wait for the night screen's start or his last tick
    const late = this._late, nightWords = this._nightWords(left), sleepWell = this.kid.older ? 'Sleep well 🌙' : 'See you in the morning 🌙';
    const sub = this._night ? 'Morning jobs start when you get up 🌙' : late ? (left ? (nightWords ? `Night time. ${sleepWell}` : 'Finish these, then sleep well 🌙') : `Night time. ${sleepWell}`)
      : this._wind ? (left ? `Bedtime jobs: ${left} left · bed at ${t12(bt)}` : 'All set for bed. Sleep well 🌙')
      // (batch 28, R-043) a school morning: the routine's count only; once it is done, the leaving time
      // (the words once, where they are read: the big card holds them when no job is offered, and a picture-mode page has its picture instead)
      : am != null ? (left ? `${left} left this morning` : this._picMode || (this.oneAtATime && !this._showAll && !todo.length) ? '' : this._amDoneWords(total > 0))
      // (batch 17, R-062) once the greeting says evening, the count does not say afternoon
      : left ? `${left} left ${slot === 'am' ? 'this morning' : slot === 'after' ? (this._now.getHours() >= 17 ? 'today' : 'this afternoon') : 'tonight'}` : later.length ? 'All done for now 🎉' : 'All done – fresh start tomorrow';
    const one = this.oneAtATime && !this._showAll, plain = !!this.kid.older;
    const board = this._boardOn;
    const toBed = this._night ? 0 : Math.min(60, hm(bt) - minsNow(this._now));
    return html`<section class="glass jobs ${board ? 'daybd' : ''}" aria-label="Jobs">
      <div style="display:flex;align-items:center;gap:14px">
        <div style=${board ? 'flex:1;display:flex;align-items:baseline;gap:4px 14px;flex-wrap:wrap' : 'flex:1'}><h1 class="t-title">${this._night ? 'Night time' : late ? (left ? 'Bedtime jobs' : 'Night time') : this._wind ? 'Wind down' : this._picMode ? (slot === 'am' ? 'My morning' : slot === 'bed' ? 'My bedtime' : 'My jobs') : 'Today'}</h1>
          <span class="muted" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)" ?data-amdone=${am != null && !left && !!sub}>${sub}</span></div>
        ${this.oneAtATime && this._showAll ? html`<button class="pill tap ${this._picMode ? 'pwb' : ''}" data-act="one-at-a-time" @click=${() => { this._showAll = false; if (this._picMode) say('One at a time.'); }}>${this._picMode ? pw('☝️', 'One at a time') : 'One at a time'}</button>` : nothing}

        ${this._wind && toBed > 0 ? html`<span class="bedclock" role="img" aria-label="${toBed} minutes until bed">${lookArt(getLook(), 'timer', { frac: toBed / 60, size: 52 })}<b>${toBed}<span>min</span></b></span>` : nothing}
        ${this._night || late ? nothing : html`<div class="ring" role="img" aria-label="${done} of ${total} done"><svg width="52" height="52" viewBox="0 0 52 52"><circle cx="26" cy="26" r="22" fill="none" stroke="var(--track)" stroke-width="6"></circle>
          <circle cx="26" cy="26" r="22" fill="none" stroke="var(--ok)" stroke-width="6" stroke-linecap="round" stroke-dasharray=${C} stroke-dashoffset=${C * (1 - frac)} style="transition:stroke-dashoffset var(--mt-5, 900ms) cubic-bezier(.2,.8,.2,1)"></circle></svg><b>${done}/${total}</b></div>`}
        ${this._picMode && visible.some((c) => c.status === 'completed') && !parentUnlocked() && !this._visit ? this._undoArrow() : nothing}
      </div>
      ${lookArt(getLook(), 'steps', { done, total })}
      ${board ? this._board(slot) : one ? this._focusList(todo, done, later.length, held, am, after, total > 0) : html`<div class="list scrolly" data-fits @scroll=${scrollCue}>
        ${this._picMode ? html`<div class="pics">${visible.map((c) => this._pic(c))}</div>${visible.length ? html`<div class="readrow">${this._reader()}</div>` : nothing}`
          : html`
            ${routineNow.length ? html`<div class="sec"><h2>${SLOT_NAME[slot]} routine</h2>${plain ? nothing : html`<span>just what we do</span>`}</div>${routineNow.map((c) => this._row(c))}` : nothing}
            ${am != null ? (after.length ? html`<div class="sec" data-latertoday><h2>Later today</h2></div>${after.map((c) => this._row(c))}` : nothing) : html`
            ${[...jobs, ...grow].some((c) => this._locked(c)) ? this._firstLine(this._firstLeft()) : nothing}
            ${jobs.length ? html`<div class="sec"><h2>Family jobs</h2><span data-act="jar-rule">each one adds a marble to the jar</span></div>${jobs.map((c) => this._row(c))}` : nothing}
            ${grow.length ? html`<div class="sec"><h2>${plain ? 'Practice and reading' : 'Growing'}</h2>${plain ? nothing : html`<span>for you – surprises along the way</span>`}</div>${grow.map((c) => this._row(c))}` : nothing}`}`}
        ${later.length && !this._wind && am == null ? html`<div class="later"><span>Later: ${SLOT_NAME[later[0].slot]} (${later.length})</span><span>${later.map((c) => this._picMode ? picFor(c) : '').join(' ')}</span></div>` : nothing}
        ${!visible.length && !(am != null && after.length) ? html`<div class="wind"><span style="font-size:var(--fs-d1)">${this._night ? '🌙' : '🌤️'}</span><span>${this._night ? `Sleep time. ${this.kid.older ? 'Sleep well.' : 'See you in the morning.'}` : 'Nothing right now. Enjoy!'}</span></div>` : nothing}
      </div>`}
      ${!board && one && [...jobs, ...grow].some((c) => this._locked(c)) && (!this._picMode || parentUnlocked()) ? this._firstLine(this._firstLeft()) : nothing}
      ${this._famLine(left)}
      ${this._bringRow(am)}
    </section>`;
  }

  /** (batch 71) the day board: a reading child with one job at a time off (a parent's choice, and since 0.38.100 a reader's default) from the morning, outside the school morning's
   *  window, until wind-down. The window (batch 28), wind-down (batches 17, 37) and the night keep their own page */
  private get _boardOn(): boolean { return !this._picMode && !this.oneAtATime && !this._wind && !this._night && !this._late && this._amLeft == null; }
  /** (batch 72) "First the routine, then the jobs": is the rule in force now? Not in the school morning's window (batch 28's "Later today"
   *  orders that page), late or at night, or on a parent's own screen; not once a parent has opened his jobs for the day here. In wind-down a bedtime practice waits for the
   *  bedtime routine, and batch 37's family-jobs line never does */
  private get _firstOn(): boolean { return this.routineFirst && !ownDevice() && !this._night && !this._late && this._amLeft == null && lsGet<string>(this._openKey, '') !== houseDay(this._now); }
  private get _openKey(): string { return `fh-jobs-open-${this._e.slug}`; }
  /** (batch 72) the routine steps left in the part of the day he is in while the rule is in force (0 when nothing waits). Only this part
   *  counts: a missed earlier part never locks a later one. A step already sent to a parent does not count (it waits on the parent, not him) */
  private _firstLeft(): number { return this._firstOn ? this._block().routineNow.filter((c) => c.status !== 'completed' && !this._jobAsked(c)).length : 0; }
  /** (batch 72) does this job wait for his routine? Practice and family jobs only; never a done one, an `@open` one (a job that happens at a set
   *  moment), the one whose timer runs, one a parent sent back ("Not yet: have another go") or one already asked about */
  private _locked(c: ParsedChore): boolean {
    return (c.lane === 'grow' || (c.lane === 'job' && !this._wind)) && c.status !== 'completed' && !c.open && this._practice?.uid !== c.uid && !this._jobNotYet(c) && !this._jobAsked(c) && this._firstLeft() > 0;
  }
  /** (batch 72) a tap on a job that waits: the locked sound, the routine nudged (his Now on a picture-mode page), and his line spoken there */
  private _firstNudge(c: ParsedChore, by?: Element): void {
    this._sound('locked'); this._nope(c.uid);
    // (the break-it review) the part he is in opens again (he may have opened another), and its first step left comes into view (a phone, the iPad)
    if (this._openPick) { this._openPick = null; }
    void this.updateComplete.then(() => { const r = this.renderRoot.querySelector<HTMLElement>('.bcol[data-col="routines"] .bpart .job:not(.done), .focus .now'); r?.scrollIntoView({ block: 'nearest', behavior: motion(this, '--m-4').travel ? 'smooth' : 'auto' }); });
    const els = [...this.renderRoot.querySelectorAll<HTMLElement>(this._picMode ? '.focus .pic.big' : '.bcol[data-col="routines"], [data-first], .focus .job.now')];
    for (const el of els) { el.removeAttribute('data-nudge'); void el.offsetWidth; el.setAttribute('data-nudge', ''); }
    clearTimeout(this._firstT); this._firstT = window.setTimeout(() => { for (const el of els) el.removeAttribute('data-nudge'); }, 900);
    if (this._picMode) say(FIRST_SAY, by);
  }
  /** (batch 72) the lock lifts: the opened columns (his strip's jobs) spring once, with the sparks; the sound was the tick's */
  private _opened(lanes: string[]): void {
    this._opening = lanes.join(); clearTimeout(this._openingT);
    this._openingT = window.setTimeout(() => { this._opening = ''; }, 1400);
    void this.updateComplete.then(() => { for (const h of this.renderRoot.querySelectorAll<HTMLElement>('.bcol[data-opening] > .bh, .strip .spic[data-opening]')) spark('tick', h); });
  }
  /** (batch 72) a parent's way through: his jobs open on this screen until the house day turns (3 am) */
  private _openJobs(): void {
    if (!parentUnlocked()) return;
    lsSet(this._openKey, houseDay(this._now)); this._sound('unlock'); this._say(`${this.kid.name}’s jobs are open on this screen today.`); this.requestUpdate();
  }
  /** (batch 72) the one line over what waits: a padlock, "First your routine: 2 to go", and a parent's "Open jobs today" */
  private _firstLine(n: number): TemplateResult {
    return html`<div class="bfirst" data-first role="note"><span class="bflock" aria-hidden="true">${icon('lock', 18)}</span><span class="bft" id="bfirst-words">${firstWords(n)}</span>${parentUnlocked() ? html`<button class="pill tap" data-act="open-jobs" @click=${() => this._openJobs()}>Open jobs today</button>` : nothing}</div>`;
  }
  /** (batch 71) Routines, Practice and Jobs side by side. Routines: the part of the day he is in, open, every step a row; the other parts one
   *  line each ("Morning · done", "Bedtime · 3 to do"), and a tap opens one (batch 42's "the bedtime line unfolds its jobs", folded in).
   *  Practice and Jobs: every item for today (batch 70's day rules), with points and timers. A column scrolls inside itself only when it
   *  must, and its foot says how many more */
  private _board(slot: Slot): TemplateResult {
    const list = this._chores, cur: Slot = slot === 'any' ? 'after' : slot;
    const parts = BOARD_PARTS.map((s) => ({ s, items: list.filter((c) => c.lane === 'routine' && (c.slot === s || (c.slot === 'any' && s === cur))) })).filter((p) => p.items.length);
    const day = this._now.toDateString(), pick = this._openPick && this._openPick.at === cur && this._openPick.day === day ? this._openPick.s : cur;
    // with no routine in the part he is in, the next part that has one opens (else the last), never an earlier one that is done
    const ahead = parts.filter((p) => BOARD_PARTS.indexOf(p.s) >= BOARD_PARTS.indexOf(cur));
    const open = parts.some((p) => p.s === pick) ? pick : (ahead[0] ?? parts[parts.length - 1])?.s;
    // (batch 75) every reading child's board has the same pictures: the part of the day's, beside its name (older mode no longer takes them away)
    const pic = (s: Slot): TemplateResult => html`<span aria-hidden="true">${PART_PIC[s]}</span>`;
    const grow = list.filter((c) => c.lane === 'grow'), jobs = list.filter((c) => c.lane === 'job');
    const leftOf = (xs: ParsedChore[]): number => xs.filter((c) => c.status !== 'completed').length;
    // (batch 75) a part of the day that is over is not "to do" any more: what was left of it is "not done", said quietly, below the rest
    const past = (s: Slot): boolean => BOARD_PARTS.indexOf(s) < BOARD_PARTS.indexOf(cur);
    const partWords = (s: Slot, n: number): string => `${SLOT_NAME[s]} · ${n ? `${n} ${past(s) ? 'not done' : 'to do'}` : 'done'}`;
    // the part he is in first, then what comes later today, then what is over (the routines' order of the day, from where he is)
    const order = [...parts.filter((p) => !past(p.s)), ...parts.filter((p) => past(p.s))];
    // (batch 72) a column whose jobs wait for the routine is dimmed; the first such column carries the one line
    const firstN = this._firstLeft(), lockG = firstN > 0 && grow.some((c) => this._locked(c)), lockJ = firstN > 0 && jobs.some((c) => this._locked(c));
    const col = (id: string, head: TemplateResult, body: TemplateResult, lock = false, line = false): TemplateResult => html`<div class="bcol" data-col=${id} ?data-locked=${lock} ?data-opening=${this._opening.split(',').includes(id)}><div class="bh" role="heading" aria-level="2">${head}</div>
      ${line ? this._firstLine(firstN) : nothing}<div class="blist" @scroll=${(e: Event) => { scrollCue(e); this._boardMore(); }}>${body}</div><span class="bmore" aria-hidden="true"></span></div>`;
    const routines = parts.length ? html`${order.map((p) => p.s === open
      ? html`<div class="bpart" data-part=${p.s} id="bpart-${p.s}" ?data-past=${past(p.s)}><h3>${pic(p.s)}${partWords(p.s, leftOf(p.items))}</h3>${p.items.map((c) => this._row(c))}</div>`
      : html`<button class="fold tap" data-fold=${p.s} ?data-past=${past(p.s)} ?data-ring=${p.items.some((c) => this._ring.has(c.uid))} aria-expanded="false" @click=${() => { this._openPick = { at: cur, s: p.s, day }; this._sound('tap');
        // (batch 75) a part that is over opens below the rest: bring its heading into view
        void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(`#bpart-${p.s}`)?.scrollIntoView({ block: 'nearest', behavior: motion(this, '--m-4').travel ? 'smooth' : 'auto' })); }}>${pic(p.s)}<span><b>${SLOT_NAME[p.s]}</b> · ${partWords(p.s, leftOf(p.items)).split(' · ')[1]}</span><span class="chev" aria-hidden="true">▸</span></button>`)}`
      : html`<span class="bnone">No routine today.</span>`;
    const n = 1 + (grow.length ? 1 : 0) + (jobs.length ? 1 : 0);
    // Routines a little wider: its rows are the longest
    // (batch 75) Practice holds one or two short rows: a narrower column, so Family jobs' names wrap less (all three still fit the wall)
    const bt = n === 3 ? 'minmax(0, 1.2fr) minmax(0, 0.8fr) minmax(0, 1.2fr)' : n === 2 ? 'minmax(0, 1.15fr) minmax(0, 1fr)' : 'minmax(0, 1fr)';
    // (`data-fit`: each look's own tighter rows for a long list, as the list's second step uses)
    return html`<div class="board" data-board data-fit style="--bt:${bt}">
      ${col('routines', html`Routines`, routines)}
      ${grow.length ? col('practice', html`Practice`, html`${grow.map((c) => this._row(c))}`, lockG, lockG) : nothing}
      ${jobs.length ? col('jobs', html`<span class="sec"><h2>Family jobs</h2><span data-act="jar-rule">each one adds a marble to the jar</span></span>`, html`${jobs.map((c) => this._row(c))}`, lockJ, lockJ && !lockG) : nothing}
    </div>`;
  }
  /** (batch 71) a column that must scroll says how many of its rows are below its edge */
  private _boardMore(): void {
    for (const l of this.renderRoot.querySelectorAll<HTMLElement>('.board .blist')) {
      const foot = l.parentElement?.querySelector<HTMLElement>('.bmore'); if (!foot) continue;
      const b = l.getBoundingClientRect(), rows = [...l.querySelectorAll<HTMLElement>('.job, .fold')];
      const k = l.scrollHeight - l.clientHeight > 2 ? rows.filter((r) => r.getBoundingClientRect().bottom > b.bottom + 2).length : 0;
      const t = k ? `${k} more ↓` : ''; if (foot.textContent !== t) foot.textContent = t;
    }
  }
  /** (batch 71) the youngest's strip, above Now and Next: every picture of this part of the day (his jobs after a line), a done one greyed with
   *  its tick, so he can see how many are left. A tap says its name (and "Done!" when it is); it ticks nothing: Now does that */
  private _strip(): TemplateResult | typeof nothing {
    const { routineNow } = this._block(), jobs = this._amLeft != null || this._night ? [] : this._chores.filter((c) => c.lane === 'job' && (!this._wind || c.slot === 'bed'));
    if (routineNow.length + jobs.length < 2) return nothing;
    // (batch 72) a job that waits for his routine has a padlock, and a tap says his line ("First, your routine. Then jobs!") in place of its name
    const b = (c: ParsedChore): TemplateResult => { const d = c.status === 'completed', lk = this._locked(c);
      return html`<button class="spic tap ${c.uid === this._nowUid ? 'now' : ''}" data-strip=${c.uid} ?data-done=${d} ?data-locked=${lk} ?data-opening=${c.lane !== 'routine' && this._opening.split(',').includes(c.lane === 'grow' ? 'practice' : 'jobs')} aria-label=${`${c.summary}${d ? ', done' : this._jobAsked(c) ? ', waiting for a parent' : lk ? ', after your routine' : ''}`} ?data-asked=${!d && this._jobAsked(c)} @pointerdown=${this._press}
        @click=${(e: Event) => { if (lk) { this._firstNudge(c, e.currentTarget as Element); return; } this._sound('tap'); say(d ? `${c.summary}. Done!` : this._jobAsked(c) ? askedSay(c.summary, true) : `${c.summary}.`, e.currentTarget as Element); }}><span class="e" aria-hidden="true">${picFor(c)}</span>${d ? html`<span class="stick" aria-hidden="true">${tickSvg(16)}</span>` : this._jobAsked(c) ? html`<span class="slock" data-wait aria-hidden="true">⏳</span>` : lk ? html`<span class="slock" aria-hidden="true">${icon('lock', 16)}</span>` : nothing}</button>`; };
    return html`<div class="strip" role="group" aria-label=${jobs.length ? 'Now, and today’s jobs' : 'Now'}>${routineNow.map(b)}${jobs.length && routineNow.length ? html`<span class="sdiv" aria-hidden="true"></span>` : nothing}${jobs.map(b)}</div>`;
  }

  /** (batch 29, R-048) a school morning, in the window: the morning board's tiles of what to bring and wear, under the same heading. A reading
   *  child's page only: the youngest's page keeps his routine alone, and his column of the board shows him the same pictures and says them. */
  private _bringRow(am: number | null): TemplateResult | typeof nothing {
    if (am == null || this._picMode || !this.bring.length) return nothing;
    return html`<div class="bring" data-bring role="group" aria-label=${`${BRING_HEAD}: ${this.bring.map((x) => tileOf(x)[1]).join(', ')}`}><span class="label" aria-hidden="true">${BRING_HEAD}</span>${this.bring.map((x) => bringTile(x))}</div>`;
  }

  /** (batch 37, R-032) wind-down: the day's family jobs, still to tick, in one quiet line of their own under the bedtime routine. They never join the
   *  routine's list, so the bedtime count, the ring, Now and "All set for bed" stay the routine's alone. A tick made here stays shown, and can be
   *  taken back with one tap, for the same ten minutes as any other. Wind-down keeps no score, so it shows no points. Not on a picture-mode page (his page shows his routine only), after midnight,
   *  or once the night words start. */
  private _famLine(left: number): TemplateResult | typeof nothing {
    if (!this._wind || this._night || this._picMode || this._nightWords(left)) return nothing;
    const ticks = lsGet<Record<string, number>>('fh-ticks', {}), now = Date.now();
    const fam = this._chores.filter((c) => c.lane === 'job' && (c.status !== 'completed' || now - (ticks[c.uid] ?? 0) < UNDO_MS));
    if (!fam.length) return nothing;
    return html`<div class="famline" data-act="famline" role="group" aria-labelledby="famline-h"><span class="fl" id="famline-h">Did one of these today? Tap it.</span>
      ${fam.map((c) => { const d = c.status === 'completed';
        return html`<button class="pill tap fjob" data-uid=${c.uid} data-fam aria-pressed=${String(d)} @pointerdown=${this._press} @click=${() => this._toggle(c)}>
          <span class="fbox" aria-hidden="true">${d ? tickSvg(14) : nothing}</span><span>${c.summary}</span>${!d && this._jobAsked(c) ? html`<span class="ask" data-asked role="status">⏳ Asked</span>` : nothing}</button>`; })}</div>`;
  }

  /** One job at a time: Now, Next, and the rest tucked away. */
  private _focusList(todo: ParsedChore[], done: number, laterToday: number, held?: ParsedChore, am: number | null = null, after: ParsedChore[] = [], hasRoutine = true): TemplateResult {
    // (batch 12) a job just ticked stays in the Now place, ticked, until its hold ends
    const [now, next, ...rest] = held ? [held, ...todo] : todo;
    if (next?.uid !== this._nextUid) { this._nextUid = next?.uid ?? ''; }
    // (batch 28, R-043) a school morning with his routine done and nothing that fits before he leaves: done, the leaving time, and the rest
    // of the day under "Later today" (each still tickable; a timer's start only where it fits)
    if (!now && am != null && !this._picMode && (done || !hasRoutine)) return html`<div class="focus" data-fits><div class="amdone" data-amdone role="status"><span class="amtick" aria-hidden="true">${tickSvg(40)}</span><h2 class="t-head">${this._amDoneWords(hasRoutine)}</h2></div>
      ${after.length ? html`<div class="sec" data-latertoday><h2>Later today</h2></div><div class="list scrolly" @scroll=${scrollCue}>${after.map((c) => this._row(c))}</div>` : nothing}</div>`;
    // a child who cannot read gets a picture, not an empty card: his own character celebrating, and one big button to look back
    if (!now && this._picMode && done && !this._wind) return html`<div class="focus"><div class="allset">
      <div class="party"><svg class="burstart" viewBox="0 0 340 276" aria-hidden="true">${[[40, 60, 30, '#f5b301'], [300, 50, 26, '#ef476f'], [20, 170, 22, '#06d6a0'], [318, 180, 28, '#f5b301'], [80, 240, 18, '#118ab2'], [262, 244, 20, '#ef476f'], [170, 14, 20, '#06d6a0']].map(([x, y, s, c]) => svg`<path transform="translate(${x} ${y}) scale(${(s as number) / 24}) translate(-12 -12)" d="M12 2.800l2.850 5.900 6.450.900-4.700 4.550 1.150 6.450L12 17.500l-5.750 3.100 1.150-6.450L2.700 9.600l6.450-.900z" fill=${c} stroke="rgba(0,0,0,.25)" stroke-width="1"></path>`)}</svg>
        ${this._drawn ? renderAvatar(this._look, { size: 180, jump: this._jump, label: `${this.kid.name} celebrating: all done`, age: this.kid.age }) : html`<span class="avph"></span>`}</div>
      ${am != null ? html`<button class="amsay tap pwb" data-amdone @click=${(e: Event) => { this._sound('tap'); say('Morning jobs done!', e.currentTarget as Element); }}>${pw(html`<span class="amtick">${tickSvg(44)}</span>`, 'Morning jobs done!')}</button>` : html`<h2 class="t-head">All done!</h2>`}
      <button class="seedone tap" @click=${() => { this._showAll = true; this._sound('tap'); say('Here is everything you did.'); }}>${listSvg}<span>See what I did</span></button></div></div>`;
    if (!now) return html`<div class="focus">${this._picMode ? this._strip() : nothing}<div class="allset"><span class="big-e">${this._wind ? '🌙' : '🎉'}</span>
      <h2 class="t-head">${this._night ? 'Sleep time' : this._wind ? 'All set for bed' : done ? 'All done!' : 'Nothing right now'}</h2>
      <span class="muted" style="font-size:var(--fs-3);font-weight:var(--w-semi, 600)">${this._night ? (this.kid.older ? 'Sleep well.' : 'See you in the morning.') : this._wind ? 'Sleep well.' : done ? (laterToday ? 'More later. Enjoy your free time!' : 'Great work today.') : 'Enjoy!'}</span>
      ${done ? html`<button class="pill tap ${this._picMode ? 'pwb' : ''}" @click=${() => { this._showAll = true; if (this._picMode) say('Here is everything you did.'); }}>${this._picMode ? pw(listSvg, 'See what I did') : 'See what I did'}</button>` : nothing}</div></div>`;
    const more = rest.length;
    if (this._picMode) return this._reachFocus(now, next, more, done, held);
    return html`<div class="focus" data-fits>
      <span class="label">Now</span>
      ${this._picMode ? html`<div class="picwrap">${this._pic(now, 'big')}${this._reader()}</div>` : this._row(now, true)}
      ${next ? html`<span class="label">Next</span>${this._picMode ? this._pic(next, 'small') : this._row(next, false, true)}` : nothing}
      <span style="flex:1"></span>
      ${more || done ? html`<button class="later tap" @click=${() => { this._showAll = true; this._sound('tap'); }}>
        <span>${more ? `Later: ${more} more` : next ? 'One more after this' : held ? '' : 'That’s the last one!'}${done ? `${more || !held || next ? ' · ' : ''}${done} done ✓` : ''}</span><span>Show all</span></button>` : nothing}
    </div>`;
  }

  /** (batch 13, R-051) the youngest's Now and Next, side by side under his reach line: Now large on the left with "Read my jobs" in its
   *  corner, Next small on the right with the bar under it. Now keeps one box with three, two and one job left. Next only reads (a tap
   *  says what comes after); on a locked shared screen the bar opens nothing and says how many are left. A parent's own screen, or a
   *  parent's unlock, keeps "Show all". */
  private _reachFocus(now: ParsedChore, next: ParsedChore | undefined, more: number, done: number, held?: ParsedChore): TemplateResult {
    const open = parentUnlocked(), after = (next ? 1 : 0) + more;
    // the bar's words say what its tap says: how many come after the job in the Now place
    const lead = after ? `${after} more after this` : held ? '' : 'That’s the last one!';
    const words = html`${lead}${done ? `${lead ? ' · ' : ''}${done} done ✓` : ''}`;
    return html`<div class="focus reach" data-fits>
      ${this._strip()}<span class="rgap"></span>
      <div class="nowrow">
        <div class="nowcol"><span class="label">Now</span><div class="picwrap">${this._pic(now, 'big')}${this._reader()}</div></div>
        <div class="nextcol">
          ${next ? html`<span class="label">Next</span>${this._pic(next, 'small', true)}` : html`<span class="label" aria-hidden="true">&nbsp;</span><span class="nonext"></span>`}
          ${more || done ? (open ? html`<button class="later tap pwb" @click=${() => { this._showAll = true; this._showAllByParent = true; this._sound('tap'); say('Here are all your jobs.'); }}>${pw(moreSvg, html`${words} · Show all`)}</button>`
            : html`<button class="later tap pwb" data-act="later-count" @pointerdown=${this._press} @click=${(e: Event) => this._laterTap(after, !!held && !next, e.currentTarget as Element)}>${pw(moreSvg, words)}</button>`) : nothing}
        </div>
      </div>
    </div>`;
  }
  /** (batch 15, R-050) the Undo arrow: on a locked shared screen, at the top of a picture-mode child's page whenever a job of his is
   *  ticked. A tap prints "Hold to undo." and sends nothing; a hold of 1.5 s (or Enter or Space) opens a pad for a parent, which says
   *  nothing as it opens; the right PIN opens his list for this visit. The ring is drawn from the hold's own clock, so reduced motion
   *  (four steps) never shortens it. */
  private _undoArrow(): TemplateResult {
    const f = this._uhFrac;
    return html`<span class="undoarr">
      <button class="undo tap" data-act="undo-hold" aria-label="Undo" aria-describedby="undo-words" ?data-holding=${!!this._uhAt}
        @pointerdown=${(e: PointerEvent) => this._uhStart(e)} @pointerup=${() => this._uhStop()} @pointerleave=${() => this._uhStop()} @pointercancel=${() => this._uhStop()}
        @contextmenu=${(e: Event) => e.preventDefault()} @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) this._uhKey = true; } }}
        @keyup=${(e: KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && this._uhKey) { e.preventDefault(); this._uhKey = false; this._uhSwallow = true; this._uhFire(); } }}
        @click=${() => { if (this._uhSwallow) { this._uhSwallow = false; return; } this._say('Hold to undo.'); }}>
        <svg class="uring" viewBox="0 0 72 72" aria-hidden="true"><circle class="trk" cx="36" cy="36" r="32"></circle><circle class="arc" cx="36" cy="36" r="32" pathLength="1" style="stroke-dashoffset:${1 - f}"></circle></svg>
        ${icon('undo', 32)}</button>
      <span class="uwords" id="undo-words">Hold to undo</span></span>`;
  }
  private _uhStart(e: PointerEvent): void {
    if (e.button > 0) return;
    this._uhSwallow = false; this._uhStop();
    this._uhAt = Date.now(); this._uhFrac = 0;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._uhTick = window.setInterval(() => { const f = Math.min(1, (Date.now() - this._uhAt) / UNDO_HOLD_MS); this._uhFrac = calm ? Math.floor(f * 4) / 4 : f; }, 50);
    this._uhT = window.setTimeout(() => this._uhFire(), UNDO_HOLD_MS);
  }
  private _uhStop(): void { clearTimeout(this._uhT); clearInterval(this._uhTick); this._uhAt = 0; this._uhFrac = 0; }
  /** the hold is done (or Enter or Space): the pad for a parent, which says nothing; the click that ends the hold is swallowed */
  private _uhFire(): void {
    const held = !!this._uhAt; this._uhStop();
    if (held) this._uhSwallow = true;
    const open = (): void => { this._visit = true; this._showAll = true; this._showAllByParent = true; this._visitUse();
      // focus goes to the first done job in his list (the arrow it came from is gone)
      void this.updateComplete.then(() => (this.renderRoot.querySelector('.pics .pic.done') as HTMLElement | null)?.focus({ preventScroll: true })); };
    if (!this.pin) { open(); return; } // no PIN set in this house: the hold alone opens his list, as a tap took a tick back before
    if (kidRest()) { say(KID_SAY); return; }
    this._pinAsk = { reason: 'Take a tick back?', run: open, kid: true, quiet: true, strict: true };
  }
  /** (batch 15) a hold on a done job in a parent's list: 1.5 s, then it is taken back with no pad. Nowhere else does a hold mean anything */
  private _jobHold(c: ParsedChore): void {
    clearTimeout(this._jhT); this._jh = '';
    if (!(this._visit || parentUnlocked())) return;
    this._jh = c.uid; this._visitUse();
    this._jhT = window.setTimeout(() => { this._jh = ''; this._jhSkip = c.uid; this._toggle(c, true); this._visitUse(); }, UNDO_HOLD_MS);
  }
  /** the parent's list is in use: it stays open a minute from now */
  private _visitUse(): void { clearTimeout(this._visitT); if (this._visit) this._visitT = window.setTimeout(() => { if (this._visit) { this._visit = false; this._showAll = false; this._showAllByParent = false; } }, 60_000); }
  private _jobHoldEnd(): void { clearTimeout(this._jhT); this._jh = ''; }
  /** (batch 13) on a locked shared screen the youngest's bar says how many jobs come after the one in the Now place, and opens nothing */
  private _laterTap(after: number, wasLast: boolean, by: Element): void {
    this._sound('tap');
    say(after ? `${NUM_WORDS[after] ?? after} more after this.` : wasLast ? 'That was the last one!' : 'That’s the last one!', by);
  }
  /** (batch 13) a tap on the youngest's Next card ticks nothing: it says what comes after, and points at the Now card */
  private _nextTap(c: ParsedChore, by: Element): void {
    this._sound('tap');
    say(`After that, ${c.summary.trim().replace(/[.!?…]+$/, '')}.`, by);
    clearTimeout(this._nudgeT);
    by.removeAttribute('data-nudge'); void (by as HTMLElement).offsetWidth; by.setAttribute('data-nudge', '');
    const now = this.renderRoot.querySelector('.focus .pic.big');
    now?.removeAttribute('data-point'); void (now as HTMLElement | null)?.offsetWidth; now?.setAttribute('data-point', '');
    this._nudgeT = window.setTimeout(() => { by.removeAttribute('data-nudge'); now?.removeAttribute('data-point'); }, 900);
  }
  /** (batch 13, R-051) the Now card sits on the page's foot and stays wholly under the reach line: as tall as the room under the line
   *  allows, up to NOW_TALL screen pixels and never under NOW_MIN. Below a line at about y 750 nothing fits under it, and Now keeps the
   *  lowest slot the page has. A phone, an upright screen and a narrow one stack Now over Next as before. */
  private _fitReach(): void {
    const f = this.renderRoot.querySelector<HTMLElement>('.focus.reach');
    if (!f) return;
    const stack = this.hasAttribute('data-phone') || this.getAttribute('data-shape') === 'tall' || this.hasAttribute('data-n3');
    if (stack) { if (f.style.getPropertyValue('--now-h')) { f.style.removeProperty('--now-h'); fitBox(f); } return; }
    const b = f.getBoundingClientRect();
    if (!b.height || !f.offsetWidth) return;
    const z = b.width / f.offsetWidth, label = f.querySelector<HTMLElement>('.nowcol > .label');
    const gap = parseFloat(getComputedStyle(f).rowGap) || 0;
    const strip = f.querySelector<HTMLElement>('.strip'); // (batch 71) the strip above takes its height from the room Now has
    const foot = b.bottom - 6 * z, room = b.height - (12 + gap + (label ? label.offsetHeight + 6 : 0) + (strip ? strip.offsetHeight + gap : 0)) * z;
    const h = Math.min(room, Math.max(NOW_MIN, Math.min(NOW_TALL, foot - reachLine())));
    const v = `${Math.max(0, h / z).toFixed(2)}px`;
    if (f.style.getPropertyValue('--now-h') !== v) { f.style.setProperty('--now-h', v); fitBox(f); }
  }

  private _row(c: ParsedChore, big = false, soon = false): TemplateResult {
    const d = c.status === 'completed', p = this._practice?.uid === c.uid ? this._practice : null;
    const left = p ? Math.max(0, p.end - this._now.getTime()) : 0, lk = this._locked(c);
    // (batch 75) every reading child's job has its small picture beside its name (quicker to find): older mode and "Words" no longer take it away
    return html`<div class="job row ${d ? 'done' : ''} ${c.uid === this._nowUid ? 'now' : ''} ${big ? 'big' : ''} ${soon ? 'soonjob' : ''}" data-uid=${c.uid} ?data-locked=${lk} ?data-ring=${this._ring.has(c.uid)} style="padding-right:10px" @pointerdown=${this._press} @click=${() => this._toggle(c)}>
      <button class="tap hit" aria-pressed=${String(d)} aria-disabled=${lk ? 'true' : nothing} aria-describedby=${lk ? 'bfirst-words' : nothing}>
        <span class="box check">${d ? tickSvg(big ? 26 : 18) : nothing}</span>
        <span class="jpic" style="font-size:${big ? 40 : 28}px" aria-hidden="true">${picFor(c)}</span>
        <span class="t content">${c.summary}${this._jobNotYet(c) ? html`<span class="njline" data-notyet>Not yet for ${c.summary}. Have another go, then tick it again.</span>` : nothing}</span></button>
      ${d ? nothing : p ? html`<button class="play tap going" ?data-wedge=${!!p.wedge} aria-label="Stop the timer, ${Math.max(1, Math.round(left / 60000))} minutes left" @click=${(e: Event) => { e.stopPropagation(); this._stopPractice(); }}>${lookArt(getLook(), 'timer', { frac: left / (p.mins * 60_000), size: big ? 56 : 36 })}<span>${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}</span></button>`
        : (c.lane === 'grow' || c.song) && c.minutes && this._mayStart(c) ? html`<button class="play tap" aria-disabled=${lk ? 'true' : nothing} aria-describedby=${lk ? 'bfirst-words' : nothing} aria-label="Start ${c.minutes} minute timer" @pointerdown=${(e: Event) => e.stopPropagation()} @click=${(e: Event) => { e.stopPropagation(); this._startPractice(c); }}>▶ ${c.minutes} min</button>`
        // "Start with me": only on the job he is on now, only while no other timer is running, and in the same place a timed job has its timer
        : c.uid === this._nowUid && !this._practice && !this._night && this._mayStart(c) ? html`<button class="play wedge tap" data-act="wedge" aria-label="Start with me: two minutes on ${c.summary}" @pointerdown=${(e: Event) => e.stopPropagation()} @click=${(e: Event) => { e.stopPropagation(); this._startWedge(c); }}><span class="wpl" aria-hidden="true">▶</span>Start with me</button>` : nothing}
      ${!d && this._jobAsked(c) ? (() => { const a = this._asked.find((x) => x.k === 'job' && x.uid === c.uid)!;
        // (batch 42, R-061) "Asked" is a button: the line says whom it waits for, with Undo (the rest of the row is still a parent's, with the PIN)
        return html`<button class="plus askchip tap" data-asked data-act="asked" aria-label=${`Asked a parent: ${c.summary}`} @pointerdown=${(e: Event) => e.stopPropagation()} @click=${(e: Event) => { e.stopPropagation(); this._sound('tap'); this._sayAsked(a); }}>⏳ Asked</button>`; })() : nothing}
      ${c.lane === 'job' ? (c.pts ? html`<span class="plus">+${c.pts}</span>` : nothing) : c.lane === 'grow' && c.pts && !this._picMode ? html`<span class="plus">+${c.pts}</span>` : c.lane === 'grow' && (d || !c.minutes) ? html`<span class="plus grow">🌱</span>` : nothing}
    </div>`;
  }

  /** `reads`: (batch 13) the youngest's Next card, which ticks nothing: a picture with no circle to press, and a tap says what comes after */
  private _pic(c: ParsedChore, size: '' | 'big' | 'small' = '', reads = false): TemplateResult {
    const d = c.status === 'completed';
    if (reads) return html`<button class="pic tap ${size}" data-uid=${c.uid} data-reads aria-label=${`Next: ${c.summary}`} @pointerdown=${this._press} @click=${(e: Event) => this._nextTap(c, e.currentTarget as Element)}>
      <span class="e" aria-hidden="true">${picFor(c)}</span><span class="pt" aria-hidden="true">${c.summary}</span></button>`;
    // (batch 15) in a parent's list (his Undo arrow's PIN, or a parent's window) a hold on a done job takes it back, with no second pad
    const jh = d && this._picMode ? { down: (e: Event) => { this._jhSkip = ''; this._press(e); this._jobHold(c); }, up: () => this._jobHoldEnd() } : null;
    return html`<button class="pic tap ${d ? 'done' : ''} ${c.uid === this._nowUid ? 'now' : ''} ${size}" data-uid=${c.uid} aria-pressed=${String(d)} ?data-holding=${this._jh === c.uid}
      @pointerdown=${jh ? jh.down : this._press} @pointerup=${jh ? jh.up : nothing} @pointerleave=${jh ? jh.up : nothing} @pointercancel=${jh ? jh.up : nothing} @contextmenu=${jh ? (e: Event) => e.preventDefault() : nothing}
      @click=${() => { if (this._jhSkip === c.uid) { this._jhSkip = ''; return; } this._toggle(c); }}>
      <span class="e" aria-hidden="true">${picFor(c)}</span><span class="pt">${c.summary}</span>${this._jobNotYet(c) ? html`<span class="pnotyet" data-notyet aria-label="Not yet for ${c.summary}. Have another go, then tick it again.">🔁</span>` : nothing}
      ${c.pts && size !== 'small' && !this._wind ? html`<span class="stars" role="img" aria-label=${worthWords(c.pts, this._star)}>${worthStars(c.pts, this._star, size === 'big' ? 26 : 20)}</span>` : nothing}${!d && this._jobAsked(c) ? html`<span class="tick" data-asked role="status" aria-label="Asked a parent">⏳</span>`
        // (the second review's cut, item 8) the large hollow circle his card on the morning board has: what to press to say "done". The whole card is still the button
        : html`<span class="tick" ?data-off=${!d} aria-hidden="true">${d ? tickSvg(size === 'small' ? 22 : 28) : nothing}</span>`}</button>`;
  }
  /** "Read my jobs", for a child who cannot: 72 px, in the lower corner of the job he is looking at. */
  private _reader(): TemplateResult {
    return html`<button class="readme tap" aria-label="Read my jobs" @click=${(e: Event) => { const by = e.currentTarget as Element, left = this._block().todo.map((c) => c.summary); this._sound('tap'); say(left.length ? left.join('. Then, ') + '.' : 'All done! Great job!', by); }}>${this._picMode ? html`<span class="pwi">${speakerSvg(36)}</span>` : speakerSvg(36)}</button>`;
  }

  /** (batch 32, R-034) the rewards tab: the points line stays fixed above the list, the list takes the rest of the card's height and snaps
   *  to whole rows, and the spend or ask question is its own small sheet under the list (on the youngest's page it takes the place of the
   *  tile and the tab bar until it is answered). On the youngest's page the rewards are picture tiles, one at a time, paged sideways by the
   *  two arrows at the ends of his tab bar (`_tabs()`): the tab bar is the lowest row the card has, so the arrows are under the reach line. */
  private _rewards(): TemplateResult {
    const have = this._have(), list = this.kid.rewards ?? DEFAULT_REWARDS, st = this._star, again = this._life > 0;
    // what he has to spend is said here, where it is spent (and nowhere else on the page)
    // (batch 41, R-058) his own stars are a purse of stars saved: the page's one jar is the family's
    const purse = this._picMode ? html`<div class="stat" data-act="purse" style="width:100%;align-items:center;flex-direction:row;gap:12px"><span style="font-size:var(--fs-d1)" aria-hidden="true">👛</span>
        <span style="display:flex;flex-direction:column;gap:2px">${(() => { const n = Math.floor(have / st); return n > 10 ? html`<b style="display:inline-flex;align-items:center;gap:6px;font-size:var(--fs-6)">${starSvg(true, 30)} ${n}</b>` : n ? html`<span class="starjar">${Array.from({ length: n }, () => starSvg(true, 24))}</span>` : starSvg(false, 28); })()}
        <span>${Math.floor(have / st) || !again ? `${Math.floor(have / st)} star${Math.floor(have / st) === 1 ? '' : 's'} saved` : '0 stars · saving again'}</span></span></div>`
      // (batch 17, R-036) a child who has earned before and has nothing now is saving again, not starting
      : html`<div class="ptsline" role="group" tabindex="-1" aria-label=${have ? `${have} points to spend` : again ? '0 points, saving again' : 'No points to spend yet'}>${have ? html`<b>${have}</b><span>${have === 1 ? 'point' : 'points'} to spend</span>` : html`<span>${again ? '0 points · saving again' : this.kid.older ? 'No points to spend yet' : '✨ Ready to start'}</span>`}</div>`;
    const lines = (() => {
      // (batch 33's review) on the youngest's page each of these lines is a picture with its words, and a tap says them
      // (batch 32) there each is a tile of its own in his pager, before the rewards
      const line = (attr: 'owed' | 'asks', pic: string, words: string): TemplateResult => this._picMode
        ? html`<button class="owedline tap pwb" data-key=${attr} data-say=${`${words}.`} ?data-owed=${attr === 'owed'} ?data-asks=${attr === 'asks'} @click=${(e: Event) => say(`${words}.`, e.currentTarget as Element)}>${pw(pic, words)}</button>`
        : html`<div class="owedline" ?data-owed=${attr === 'owed'} ?data-asks=${attr === 'asks'} role="status"><span aria-hidden="true">${pic}</span><span>${words}</span></div>`;
      const asked = this._asked.filter((a) => a.k === 'reward').map((a) => a.name);
      return html`${this._owed.length ? line('owed', '🎁', `Yours. A parent will sort it out: ${this._owed.join(', ')}`) : nothing}${asked.length ? line('asks', '⏳', `Waiting for a parent: ${asked.join(', ')}`) : nothing}`; })();
    let q: TemplateResult | typeof nothing = nothing;
    this._rwQOpen = false;
    const rows = list.map((r, i) => {
      const ok = have >= r.cost, pic = r.icon ?? picOf(rewardKey(r.name)) ?? (this._picMode ? REWARD_PICS[i % REWARD_PICS.length] : '🎁'), words = this._costWords(r);
      const total = Math.max(1, Math.round(r.cost / st)), got = Math.min(total, Math.floor(have / st));
      const saving = this._saving === r.name, held = this._held === r.name || saving, capped = this._capped(r), back = backDay(this._now);
      const asked = this._asked.some((a) => a.k === 'reward' && a.name === r.name), notYet = !asked && this._notYet(r.name);
      // (batch 41, R-057) on his page Yes and Not now are pictures with their words, and Not now is heard
      const pb = this._picMode ? 'pwb' : '', notNow = (): void => { this._spend = ''; this._sound('tap'); if (this._picMode) say('Not now.'); };
      // (batch 32) the question is its own sheet: the row stays as it was, in its place, and is marked as the one being asked about
      let asking = false;
      if (q === nothing && this._spend === r.name && ok && !held && (r.approve ?? r.cost >= 60) && this._askOn) { asking = true; q = html`<div class="rw ask rwq ${this._picMode ? 'picrow' : ''}" data-ask role="group" aria-label="Ask a parent for ${r.name}?">
          <span class="rpic" aria-hidden="true">${pic}</span><span class="q">Ask a parent?<br><span class="muted" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">${r.name} · ${words}</span></span>
          <button class="tap ${pb}" data-act="ask-send" @click=${() => { this._heldAt = Date.now(); void this._askFor(r); }}>${this._picMode ? pw(tickSvg(18), 'Ask') : html`${tickSvg(18)}Ask`}</button>${this.pin ? html`<button class="tap save ${pb}" data-act="ask-here" aria-label="A parent is here: use the PIN" @click=${() => { this._spend = ''; void this._redeem(r); }}>${this._picMode ? pw(icon('lock', 20), 'PIN') : 'PIN'}</button>` : nothing}<button class="tap save ${pb}" data-act="ask-no" @click=${notNow}>${this._picMode ? pw(crossSvg, 'Not now') : html`${crossSvg}Not now`}</button></div>`; }
      else if (q === nothing && ((this._spend === r.name && ok) || held)) { asking = true; const sq = this._spendQ(r); q = html`<div class="rw ask rwq ${this._picMode ? 'picrow' : ''}" role="group" aria-label="${sq.slice(0, -1)} on ${r.name}?" ?data-held=${held} aria-busy=${saving ? 'true' : nothing}>
          <span class="rpic" aria-hidden="true">${pic}</span><span class="q"><span class="qface" aria-hidden="true">${this._drawn ? renderAvatar(this._look, { size: 30, still: true, age: this.kid.age }) : nothing}</span>${sq}<br><span class="muted" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">${r.name}</span></span>
          <button class="tap ${pb}" data-act="spend-yes" ?disabled=${held} @click=${() => { this._held = r.name; this._heldAt = Date.now(); window.setTimeout(() => { if (this._held === r.name) this._held = ''; }, 600); void this._redeem(r); }}>${saving ? 'Saving…' : this._picMode ? pw(tickSvg(18), 'Yes') : html`${tickSvg(18)}Yes`}</button><button class="tap save ${pb}" data-act="spend-no" ?disabled=${held} @click=${notNow}>${this._picMode ? pw(crossSvg, 'Not now') : html`${crossSvg}Not now`}</button></div>`; }
      // for a child who cannot read: a different picture on every row, and the cost as stars: filled for the ones already saved, empty for the ones still to earn
      return html`<button class="rw tap ${this._picMode ? 'picrow' : ''}" data-key=${`r:${r.name}`} data-say=${`${r.name}.`} ?data-asking=${asking} ?data-capped=${capped} aria-label="${r.name}: ${asked ? 'asked, waiting for a parent' : notYet ? `a parent said not yet, ${ok ? `spend ${words}` : this._picMode ? `${got} of ${total} stars saved` : `${r.cost - have} points to go`}` : capped ? `had this week. Back on ${back}` : ok ? `spend ${words}` : this._picMode ? `${got} of ${total} stars saved` : `${r.cost - have} points to go`}" @click=${() => this._rewardTap(r)}>
          <span class="rpic" aria-hidden="true">${pic}</span>
          <span class="n">${r.name}${this._picMode ? html`<span class="stars" style="justify-content:flex-start" aria-hidden="true">${total > 12 ? html`${starSvg(ok, 20)}<b style="font-size:var(--fs-2);line-height:20px;margin-left:4px">${got} / ${total}</b>` : Array.from({ length: total }, (_, k) => starSvg(k < got, 18))}</span>` : nothing}${notYet ? html`<span class="muted notyetline" data-notyet>A parent said not yet. Your ${this._picMode ? 'stars' : 'points'} are safe.</span>` : nothing}</span>
          ${asked ? html`<span class="cost notyet" data-asked style="margin-left:auto">⏳ Asked</span>` : capped ? html`<span class="cost notyet" style="margin-left:auto">Back ${back}</span>` : this._picMode ? nothing : html`<span class="cost ${ok ? '' : 'notyet'}" style="margin-left:auto">${ok ? `Spend ${r.cost}` : `${r.cost - have} to go`}</span>`}</button>`;
    });
    this._rwQOpen = q !== nothing;
    // (batch 34, R-030) a spend made on this screen with its line still open: "<reward> is yours · Undo", under his points (one line high: the
    // list keeps its four whole rows; several spends sit side by side and the line slides). On the youngest's page each is a tile first.
    const undos = this._undos(), uk = (x: KeptSpend): boolean => this._undoing.has(x.id);
    const undoTiles = this._picMode ? undos.map((x) => html`<div class="owedline undotile" data-key=${`u:${x.id}`} data-undo=${x.id} data-say=${`${x.name} is yours. Undo?`} role="group">
        <button class="tap pwb uwords" data-say=${`${x.name} is yours.`} @click=${(e: Event) => say(`${x.name} is yours.`, e.currentTarget as Element)}>${pw('🎁', `${x.name} is yours`)}</button>
        <button class="tap pwb" data-act="spend-undo" aria-label="Undo ${x.name}" ?disabled=${uk(x)} @click=${() => this._undoTap(x)}>${pw(icon('undo', 32), 'Undo')}</button></div>`) : nothing;
    const undoLine = !this._picMode && undos.length ? html`<div class="undoline" role="status" aria-label="Spent on this screen today" ?data-more=${undos.length > 1}>${undos.map((x) => html`<span class="undo1" data-undo=${x.id}><span class="uw">${x.name} is yours</span><span aria-hidden="true">·</span><button class="tap ubtn" data-act="spend-undo" aria-label="Undo ${x.name}" ?disabled=${uk(x)} @click=${() => this._undoTap(x)}>Undo</button></span>`)}</div>` : nothing;
    // (batch 40, R-031) the week before a term's last day, to 4 pm on it: one plain line with the date and the hour (not on the youngest's page)
    const wk = !this._picMode ? termWeekLine(this.termEnds, this._now) : null;
    const termLine = wk && this._term?.d !== wk.d ? html`<p class="termline muted" data-termweek=${wk.d} role="note">${wk.words}</p>` : nothing;
    return html`<div class="rwhead">${purse}${undoLine}${termLine}</div>${this._picMode
      ? html`<div class="rwpager" data-act="rw-pager" @scroll=${(e: Event) => this._pagerScrolled(e.currentTarget as HTMLElement)} @scrollend=${() => this._pagerEnded()}>${undoTiles}${lines}${rows}</div>`
      : html`<div class="tabbody scrolly rwlist" @scroll=${scrollCue}>${lines}${rows}</div>`}${q}`;
  }
  private _spendT = 0;
  /** (batch 32) set by `_rewards()` as it draws: a question sheet is open (the tab card then marks it, `data-q`) */
  private _rwQOpen = false;
  /** (batch 32) how many tiles the youngest's reward pager holds: his waiting lines, then one for each reward */
  private _rwTiles(): number { return (this.kid.rewards ?? DEFAULT_REWARDS).length + this._undos().length + (this._owed.length ? 1 : 0) + (this._asked.some((a) => a.k === 'reward') ? 1 : 0); }
  /** (batch 32) the tile his pager is on, by its key (a reward's name, or his owed or asked line): a line that comes or goes before it
   *  moves every tile along, so the place is kept by what the tile is, not where it stands */
  private _rwKey = '';
  /** an arrow's slide is under way: the pager's own scroll events wait for its end */
  private _rwSliding = false;
  private _rwSlideT = 0;
  private _tiles(): { pg: HTMLElement | null; t: HTMLElement[] } { const pg = this.renderRoot.querySelector<HTMLElement>('.rwpager'); return { pg, t: pg ? [...pg.children] as HTMLElement[] : [] }; }
  /** the tile nearest the pager's scroll now */
  private _pagerAt(): number {
    const { pg, t } = this._tiles();
    if (!pg || !t.length) return 0;
    let best = 0; t.forEach((x, i) => { if (Math.abs(x.offsetLeft - t[0].offsetLeft - pg.scrollLeft) < Math.abs(t[best].offsetLeft - t[0].offsetLeft - pg.scrollLeft)) best = i; });
    return best;
  }
  /** the tile he is on, by its key (the first when the key is gone) */
  private _rwIndex(): number { const { t } = this._tiles(), i = t.findIndex((x) => x.dataset.key === this._rwKey); return i < 0 ? 0 : i; }
  private _pagerScrolled(pg = this._tiles().pg): void {
    if (!pg?.offsetParent || this._rwSliding) return;
    this._rwKey = this._tiles().t[this._pagerAt()]?.dataset.key ?? '';
  }
  /** a scroll has come to rest: an arrow's slide ends only on its own tile (a late end from the slide before it is not this one's) */
  private _pagerEnded(): void {
    if (!this._rwSliding) { this._pagerScrolled(); return; }
    if (this._pagerAt() === this._rwIndex()) { this._rwSliding = false; clearTimeout(this._rwSlideT); }
  }
  /** (batch 32) the arrow: the next tile, round from the last to the first, and its name said */
  private _rwPage(by: Element): void {
    const { pg, t } = this._tiles();
    if (!pg || !t.length) return;
    const i = (this._rwIndex() + 1) % t.length;
    this._rwKey = t[i].dataset.key ?? ''; this._rwSliding = true;
    // a slide cut short (or one a busy panel never runs) still ends on the tile: after 700 ms it is put there
    // (exactly there: a slow slide still under way is stopped on its tile, so its last scroll events cannot name the tile it left)
    clearTimeout(this._rwSlideT); this._rwSlideT = window.setTimeout(() => { const { pg: g, t: u } = this._tiles(), j = this._rwIndex(); if (g && u[j]) { const x = u[j].offsetLeft - u[0].offsetLeft; if (Math.abs(g.scrollLeft - x) > 1) g.scrollLeft = x; } this._rwSliding = false; }, 700);
    // from the last tile back to the first is a jump, not a long slide back past every tile
    pg.scrollTo({ left: t[i].offsetLeft - t[0].offsetLeft, behavior: motion(pg).travel && i > 0 ? 'smooth' : 'auto' });
    this._sound('tap');
    say(t[i].dataset.say ?? '', by);
  }

  private _tabs(): TemplateResult {
    const older = !!this.kid.older, wait = this.oneAtATime && !this._tabPicked && this._block().dayTodo.length > 0;
    // (the second review's cut, item 9) every child's two buttons read in one order, his week then rewards; older mode also opens on his week
    // (batch 41) on the youngest's page each tab is a picture with its word under it: a star, and the product's calendar with today's number
    const t0 = wait || (older && !this._tabPicked) ? 'week' : this._tab, arrows = this._picMode && t0 === 'rewards' && this._rwTiles() > 1;
    const t = t0, tab = (id: 'rewards' | 'week', label: string, pic?: TemplateResult, spoken = label) => html`<button class="tab tap ${pic ? 'pwb' : ''}" data-tab=${id} aria-pressed=${String(t === id)} @click=${() => { if (this._tab !== id) this._rwKey = ''; this._tab = id; this._tabPicked = true; this._sound('tap'); if (this._picMode) say(spoken); }}>${pic ? pw(pic, label) : label}</button>`;
    // (batch 33) the Rewards tab carries his number: points, or stars on the youngest's page. On a reading child's tab the number takes the gift's
    // place: "🎁 Rewards · 120" left the words a pixel from the tab's edge at the wall's size
    // (batch 32) beside the pager's arrows his two tabs are their pictures alone (the bar is too narrow for their words, which stay their names)
    const have = this._have(), stars = Math.floor(have / this._star), isRw = t === 'rewards';
    const rw = this._picMode ? tab('rewards', `My stars · ${stars}`, starSvg(true, 24), 'My stars') : tab('rewards', `Rewards · ${have}`), wk = this._picMode ? tab('week', 'Coming up', calSvg(this._now)) : tab('week', older ? 'My week' : '📅 My week');
    const body = isRw ? this._rewards() : html`<div class="tabbody scrolly" @scroll=${scrollCue}>${this._weekBody()}</div>`, asking = isRw && this._rwQOpen;
    // (batch 32) on the youngest's My stars the bar's two ends are the pager's arrows: pictures, 72 px, each saying the tile it brings
    // one arrow (the bar has room for one beside two 72 px tabs): the next tile, round from the last to the first; a swipe goes either way
    const bar = arrows ? html`<div class="tabrow"><div class="tabs">${wk}${rw}</div><button class="pgarrow tap pwb" data-act="rw-next" aria-label="Next reward" @click=${(e: Event) => this._rwPage(e.currentTarget as Element)}><span class="pwi">${pageArrow(1)}</span></button></div>` : html`<div class="tabs">${wk}${rw}</div>`;
    return html`<section class="glass card tabcard" aria-label=${isRw ? 'Rewards' : 'Week'} ?data-rw=${isRw} ?data-q=${asking}>
      ${bar}
      ${body}</section>`;
  }

  private _windCard(): TemplateResult {
    // (batch 17, R-060) the shut card keeps his total, in his page's own unit, with the reason
    const have = this._have(), n = this._picMode ? Math.floor(have / this._star) : have, unit = this._picMode ? (n === 1 ? 'star' : 'stars') : (n === 1 ? 'point' : 'points');
    return html`<section class="glass card" data-act="rewards-shut"><span class="label">Rewards</span><span style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">${n} ${unit}. Rewards open again in the morning. 🌙</span>
      ${this._night || this._late ? nothing : html`<span class="muted wbed" style="font-size:var(--fs-2)">Bedtime ${t12(bedtimeFor(this.kid.bedtime, this._now))}</span>`}</section>`;
  }

  private _jar(): TemplateResult {
    const t = this.jarTarget || 120, j = this.hass?.states[JAR];
    if (!j) return html``;
    // (batch 32, R-039) while the jar's helper is away (unavailable, unknown) it keeps its last good reading on this screen, as every reading
    // does; never read here, it shows nothing rather than an empty jar
    const live = j.state.trim() === '' ? NaN : Number(j.state);
    if (Number.isFinite(live) && kept<number>('jar-now')?.v !== live) keep('jar-now', live);
    const n = Number.isFinite(live) ? live : kept<number>('jar-now')?.v;
    if (n === undefined) return html``;
    // one family total since midnight: never whose marbles they were
    const added = jarAdded(n, jarBase(this.hass, ymd(this._now), () => { this._jarBase++; }));
    // (the second review's cut, item 7) one line: how far to the treat. How the jar fills, and today's count, are behind a tap, so the rule is not read out four times a page
    const line = n >= t ? `Full! Time for ${this.jarReward}` : `${t - n} marble${t - n === 1 ? '' : 's'} to ${this.jarReward}`;
    const none = `${this.kid.older ? 'Routines and practice' : 'Routines and growing'} add none.`, today = added > 0 && !this._wind ? `${added} added today.` : '';
    const open = this._jarOpen;
    return html`<section class="glass card jarcard" aria-label="Family jar" ?data-open=${open}>
      <button class="jar tap" data-act="jar-open" aria-expanded=${String(open)} aria-label=${`Family jar: ${line}. ${open ? 'Close' : 'How it fills'}`} @click=${(e: Event) => this._jarTap(e.currentTarget as Element)}>
        ${this._picMode ? html`<span class="pwi jarpic">${jarPic(n / t)}</span>` : jarPic(n / t)}<span class="jargo">${line}</span><span class="jari" aria-hidden="true">${icon(open ? 'close' : 'info', 20)}</span></button>
      ${open ? html`<p class="jarwhy" data-act="jar-why">${today ? html`<b data-act="jar-today">${today}</b> ` : nothing}${JAR_RULE} ${none}</p>` : nothing}
    </section>`;
  }
  /** A tap on the jar opens how it fills (and the youngest hears his own line: no count, no promise of a marble); a second tap, or 12 seconds, closes it. */
  private _jarTap(el: Element): void {
    this._jarOpen = !this._jarOpen; this._sound('tap');
    clearTimeout(this._jarShut);
    if (this._jarOpen) this._jarShut = window.setTimeout(() => { this._jarOpen = false; }, 12_000);
    // (batch 41, R-057) his tap is heard whether it opens or closes the jar
    if (this._picMode) say(JAR_SAY, el);
  }

  private _feelCard(): TemplateResult {
    const faces = this._picMode ? FEELINGS_3 : FEELINGS, kind = this._feel ? FEEL_KIND(this._feel) : 'mid';
    const big = this._picMode ? 'height:56px;font-size:var(--fs-3)' : '';
    const ask = FEEL_ASK[kind];
    // (batch 41, R-057) on his page each answer is a picture as large as the faces, with its word under it, and says its name
    const reply = (k: 'hug' | 'chat' | 'ok' | 'share', e: string, w: string, reads: string): TemplateResult => html`<button class="pill tap ${this._picMode ? 'pwb' : ''}" data-reply=${k} style=${big} @click=${() => this._feelReply(k, w)}>${this._picMode ? pw(e, w) : reads}</button>`;
    return html`<section class="glass card feelcard" aria-label="How are you feeling">
      ${this._feel ? html`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">${ask}</span>
            ${this._picMode ? html`<button class="round tap" style="font-size:var(--fs-4);flex-shrink:0" data-act="readq" aria-label="Read the question" @click=${(e: Event) => say(ask, e.currentTarget as Element)}><span class="pwi">${speakerSvg(36)}</span></button>` : nothing}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${kind === 'up'
          ? html`${reply('share', '📝', 'Leave a note', '💬 Leave a note')}${reply('ok', '👍', 'All good', '👍 All good')}`
          : html`${reply('hug', '🤗', 'Hug', '🤗 Hug')}${reply('chat', '💬', 'Chat later', '💬 Chat later')}${reply('ok', '🙂', 'I’m OK', 'I’m OK')}`}</div>`
        : html`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span class="label">How are you feeling?</span>
            ${this._picMode ? html`<button class="round tap" style="font-size:var(--fs-4)" data-act="readq" aria-label="Read the question" @click=${(e: Event) => say('How are you feeling?', e.currentTarget as Element)}><span class="pwi">${speakerSvg(36)}</span></button>` : nothing}</div>
          <div class="feel ${this._picMode ? 'three' : ''}">${faces.map(([e, w]) => html`<button class="tap" aria-label=${w} @click=${() => this._feelPick(w)}>${e}</button>`)}</div>`}
    </section>`;
  }

  /** (batch 75, R-064) "Talk to a parent": one name and one picture for a child's request, on a reading child's own card by day and alone in wind-down. It sends
   *  the chat request with no feeling picked first; the speech bubble is not the header's Ask (the helper). An older child's stays off the wall */
  private _talkBtn(act: 'talk' | 'wind-chat'): TemplateResult {
    return html`<button class="pill tap talk ${this._picMode ? 'pwb' : ''}" data-act=${act} style="height:52px;justify-content:center;font-size:var(--fs-3)" @click=${() => { this._feel = ''; this._feelReply('chat', TALK); }}>${this._picMode ? pw('💬', TALK) : html`<span aria-hidden="true">💬</span>${TALK}`}</button>`;
  }
  /** Worries often come up at bedtime: a quiet way to ask for a parent during wind-down. */
  private _windChat(): TemplateResult {
    return html`<section class="glass card wchat" aria-label="Something on your mind?"><span class="wq" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">Something on your mind?</span>
      ${this._talkBtn('wind-chat')}</section>`;
  }

  private _weekBody(): TemplateResult {
    // a timed event leaves the list when it finishes (when it has no end, an hour after it starts); an all-day one stays to the end of its
    // last day (batch 42, R-063: an event of several days is still on the list on its second day)
    const today = new Date(), t0 = startOfDay(today), DAY = 86_400_000;
    const over = (e: KEvent): number => (e.end && !isNaN(e.end.getTime()) ? e.end.getTime() : e.start.getTime() + (e.allDay ? DAY : 3_600_000));
    // a running event is shown on today, not on the day it began
    const on = (e: KEvent): Date => (e.start < t0 ? t0 : e.start);
    const live = this._events.filter((e) => over(e) > (e.allDay ? t0.getTime() : today.getTime())).sort((x, y) => on(x).getTime() - on(y).getTime());
    // (batch 42, R-063) his own events first, through to Sunday; then the family's (and anything of his after Sunday), each in time order
    const monday = addDays(t0, ((7 - t0.getDay()) % 7) + 1), mine = live.filter((e) => !e.family && on(e) < monday);
    const evs = [...mine, ...live.filter((e) => !mine.includes(e))].slice(0, 5);
    // "day 2 of 3" while an all-day event of several days runs
    const dayOf = (e: KEvent): string => { if (!e.allDay || !e.end) return ''; const n = Math.round((startOfDay(e.end).getTime() - startOfDay(e.start).getTime()) / DAY), i = Math.round((t0.getTime() - startOfDay(e.start).getTime()) / DAY) + 1;
      return n > 1 && i >= 1 && i <= n ? `day ${i} of ${n}` : ''; };
    const label = (d: Date): string => {
      if (sameDay(d, today)) return 'Today';
      const n = Math.round((startOfDay(d).getTime() - startOfDay(today).getTime()) / 86_400_000);
      return n === 1 ? 'Tomorrow' : fmtDow(d);
    };
    if (this._picMode) {
      // three pictures, each with its sleeps as moons: a tap reads it out
      const sleeps = (d: Date): number => Math.max(0, Math.round((startOfDay(d).getTime() - t0.getTime()) / DAY));
      const words = (n: number): string => (n === 0 ? 'Today' : `${n} sleep${n > 1 ? 's' : ''}`);
      return html`${this._wind ? html`<span class="label">Coming up</span>` : nothing}
        ${evs.length ? html`<div class="soon">${evs.slice(0, 3).map((e) => { const n = sleeps(e.start); if (e.priv) return html`<span class="soonpic" role="img" aria-label="Private: ${words(n)}${e.allDay ? '' : `, ${fmtTime(e.start)}`}"><span class="e" aria-hidden="true">🔒</span><span class="pt">Private</span>
          <span class="moons" aria-hidden="true">${n === 0 ? '☀️' : n <= 7 ? Array.from({ length: n }, () => html`<span>🌙</span>`) : '🌙'}</span><span class="sl">${words(n)}</span></span>`; return html`<button class="soonpic tap" aria-label="${e.title}: ${words(n)}" @click=${(x: Event) => { this._sound('tap'); say(`${e.title}. ${n === 0 ? 'Today!' : words(n) + '.'}`, x.currentTarget as Element); }}>
          <span class="e" aria-hidden="true">${eventPic(e.title)}</span><span class="pt">${e.title.split(/\s[–—-]\s/)[0]}</span>
          <span class="moons" aria-hidden="true">${n === 0 ? '☀️' : n <= 7 ? Array.from({ length: n }, () => html`<span>🌙</span>`) : '🌙'}</span><span class="sl">${words(n)}</span></button>`; })}</div>`
          : html`<span class="muted" style="font-size:var(--fs-2)">Nothing on this week.</span>`}`;
    }
    return html`${this._wind ? html`<span class="label">${`${this.kid.name}’s week`}</span>` : nothing}
      ${evs.length ? evs.map((e, i) => html`<div class="wk"><span class="d">${i && label(on(evs[i - 1])) === label(on(e)) ? '' : label(on(e))}</span>
        <span style="flex:1;font-weight:var(--w-semi, 600);display:flex;gap:6px;align-items:baseline"><span class="init sm" style="--c:${e.family ? 'var(--p-family)' : 'var(--kid)'};align-self:center" role="img" aria-label=${e.family ? 'Family' : this.kid.name}>${e.family ? 'F' : this.kid.name[0]}</span>
          <span>${e.title}${e.allDay ? (dayOf(e) ? html` <span class="muted" style="font-weight:500" data-dayof>· ${dayOf(e)}</span>` : '') : e.start < t0 ? '' : html` <span class="muted" style="font-weight:500">· ${fmtTime(e.start)}</span>`}</span></span></div>`)
        : html`<span class="muted" style="font-size:var(--fs-2)">Nothing on this week.</span>`}`;
  }

  private _celebration(): TemplateResult {
    const items = this._celebrate!, look = this._look;
    return html`<div class="celebrate" @click=${(e: Event) => { if (e.target === e.currentTarget) this._closeCelebrate(false); }}>
      <div class="glass cbox" role="dialog" aria-label="New unlocks">
        <span class="rank" style="font-size:var(--fs-2)">${items.some((u) => GROW_IDS.has(u.id)) ? 'SURPRISE!' : `NEW UNLOCK${items.length > 1 ? 'S' : ''}`}</span>
        <h1 class="t-hero" style="text-align:center">${this.kid.name}, you unlocked ${items.length > 1 ? `${items.length} things` : items[0].label}!</h1>
        <div class="unl">${items.slice(0, 8).map((u, i) => html`<div style="animation-delay:${0.15 + i * 0.12}s">
          ${this._itemPic(look, u, 96, u.cat.crop)}${u.label}</div>`)}</div>
        <div style="display:flex;gap:12px"><button class="pill tap" style="height:52px;padding:0 20px" @click=${() => this._closeCelebrate(false)}>Later</button>
          ${this._wind ? nothing : html`<button class="pill tap primary" style="height:52px;padding:0 22px;font-size:var(--fs-3)" @click=${() => this._closeCelebrate(true)}>${icon('star', 18)}Try it on</button>`}</div>
      </div>
    </div>`;
  }
}
import { GROW_UNLOCKS, growUnlocks } from './avatar';
const GROW_IDS = new Set([...GROW_UNLOCKS, ...growUnlocks(WARDROBE)].map((u) => u.id));
if (!customElements.get('fh-kid')) customElements.define('fh-kid', FhKid);
