import { DARK_MODES, getDarkMode, setDarkMode, type DarkMode } from './dark';
import { fmtTime } from './dates';
import { healthGroups, healthSummary, healthText, readHealth, type CalSeen, type HealthReads, type HealthRow, type Mark } from './health';
import { voiceInUse, voiceList } from './voice';
import { LitElement, html, css, nothing, svg, type PropertyValues, type TemplateResult } from 'lit';
import { styles } from './styles';
import { LOOKS, LOOK_KEY, LookController } from './looks';
import { THEMES } from './themes';
import { icon } from './icons';
import { keyboard, keysCss, typeKey } from './keys';
import { isWall, setWall } from './trust';
import { ownDevice, pinTyped, restEnds, restLine, setOwnDevice } from './pin';
import { APPROVE_ID, JOBS_FROM, approveEntity, approveOn, askList, haApprove, jobsFrom, signOffSet, syncApprove } from './approve';
import { TERM_ID, haTerm, syncTerm, termEnds, termEntity, termRate } from './term';
import { CUES_ID, CUE_LEAVE, cueBlock, cuesEntity, haCues, ownRoom, ownSpeakers, sameCues, syncCues, warmCues } from './cues';
import { DIGEST_ID, DIGEST_TIME, digestEntity, digestOn, haDigest, sameDigest, syncDigest, timeWords } from './digest';
import { BINS, isBin, askByChild, askFor, kidEntities, slotVar, type ColourSlot, type FamilyHubConfig, type Hass, type KidConfig, type MedConfig, type MomentConfig, type RewardConfig, type SignOffSet } from './types';
import { picFor } from './kid';
import { byWeek, FAIL_SHOW, getShape, inTime, medDays, readMs, sfx, SlowError, SLOW_SAY, type Chore } from './util';
import { backlightOk, isPin, isTime, weakPin, WEAK_PIN } from './validate';
import { ART_DEFAULTS, artListOf, deleteArt, loadArt, markArt, monthSpend, type ArtConfig, type ArtItem } from './artlib';
import { mediaHass, painter } from './media';
import { MORE_MAX, nextRunDay, nightlyAutomation, nightlyEntity, nightlyMissing, NIGHTLY_ID, paintMore, pinsOf, syncNightly, type NightStatus } from './nightly';
import { AUTOS, sameAuto, stamped, syncNotes, type AutoKey } from './autos';
import { CameraWatch, cameraFault, threshold, type CamFault } from './presence';
import { decodeLook } from './avatar';
import { checkAccess, choreForm, choreItem, clone, dashPath, draftErrors, getNote, history, medId, noPin, onePic, paneWanted, pinForget, pinMark, resumeSoon, same, saveCard, setNote, StaleError, wantPane,
  hm, type Access, type Blocked, type Cfg, type ChoreForm, type Version } from './settings-store';

/* ------------------------------------------------------------------ *
 * Settings: the parents' page, behind its own row on the More sheet (until 0.39.24, the cog on the house-info sheet).
 * A list of sections on the left (a row of tabs on a phone), one pane on the
 * right, and one Save per pane. What it edits is the card's own configuration,
 * saved back into the dashboard that hosts the card (settings-store.ts); job
 * lists are Home Assistant to-do lists and are changed there straight away.
 * Children are edited one at a time and never shown side by side.
 * ------------------------------------------------------------------ */

type PaneId = 'children' | 'rewards' | 'morning' | 'medicines' | 'house' | 'screen' | 'music' | 'pictures' | 'people' | 'info' | 'pin' | 'health' | 'advanced';
/** (29 Nov, the owner: "a logical and more ergonomic layout ... easier to use for both parents") grouped by what a parent comes to do */
const PANES: { id: PaneId; name: string; sub: string; ic: string; group: string }[] = [
  { id: 'children', name: 'Children', sub: 'Each child’s bedtime, page, Ask and jobs', ic: 'kid', group: 'Family' },
  { id: 'rewards', name: 'Rewards', sub: 'What points buy, the family jar and the style studio', ic: 'star', group: 'Family' },
  { id: 'morning', name: 'Mornings', sub: 'School mornings, leaving times and school days', ic: 'sun', group: 'Family' },
  { id: 'medicines', name: 'Medicines', sub: 'Daily medicines and who gives them', ic: 'pill', group: 'Family' },
  { id: 'house', name: 'Household', sub: 'Night and quiet hours, bins, All off, words and the shopping', ic: 'home', group: 'Home' },
  { id: 'screen', name: 'Screen', sub: 'The screensaver, waking, brightness and the look', ic: 'dial', group: 'Home' },
  { id: 'music', name: 'Sound and music', sub: 'The house voice, music moments, views and calls', ic: 'music', group: 'Home' },
  { id: 'pictures', name: 'Artwork', sub: 'The painter, the children’s characters and every picture', ic: 'palette', group: 'Home' },
  { id: 'people', name: 'Phones and alerts', sub: 'The alert button, the evening digest and approvals', ic: 'bell', group: 'Safety' },
  { id: 'info', name: 'House info', sub: 'For babysitters and visitors', ic: 'info', group: 'Safety' },
  { id: 'pin', name: 'PIN', sub: 'The parent PIN and what it guards', ic: 'lock', group: 'Safety' },
  { id: 'health', name: 'Health', sub: 'Whether everything the panel needs is answering', ic: 'health', group: 'System' },
  { id: 'advanced', name: 'Advanced', sub: 'What is wired up, and earlier versions', ic: 'cog', group: 'System' }
];
const KID_IC = svg`<path d="M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 20c.5-4 3.300-6 7-6s6.5 2 7 6"></path>`;
/** a pulse line, for Health */
const HEALTH_IC = svg`<path d="M3 12.5h4l2.5-6 4 11 2.5-5H21"></path>`;
const paneIcon = (ic: string, size = 22): TemplateResult => ic === 'kid' || ic === 'health' ? html`<svg class="i" aria-hidden="true" viewBox="0 0 24 24" style="--s:${size}px">${ic === 'kid' ? KID_IC : HEALTH_IC}</svg>` : icon(ic, size);
/** each group on the health sheet carries a drawing in its heading, as every other card in Settings does */
const HEALTH_GROUP_IC: Record<string, string> = { autos: 'cog', house: 'home', cals: 'calendar', speakers: 'music', voice: 'megaphone', phones: 'bell', backup: 'repeat', screen: 'dial', log: 'list' };
/** Panes that save nothing, and stay open to read on a screen that cannot save (or before a PIN is set). */
const READ_ONLY_PANES: PaneId[] = ['health', 'advanced'];
/** (batch 25) every card's status line for a copy that is no longer what the card would write: most presses follow a new build */
const CHANGED = 'The settings or the panel’s version have changed since it was written.';
const MARK_IC: Record<Mark, string> = { ok: 'check', warn: 'alert', bad: 'alert', wait: 'timer' };
const MARK_SAY: Record<Mark, string> = { ok: 'Working', warn: 'Worth a look', bad: 'Not working', wait: 'Checking or waiting' };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], WEEK = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri']] as const;
const ROW = 44, HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const pad = (n: number): string => String(n).padStart(2, '0');
/** "19:30" as a family says it: 7:30 pm. */
const t12 = (t: string | undefined): string => { if (!isTime(t)) return t ? String(t) : 'Not set'; const [h, m] = String(t).split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`; };
const when = (iso: string): string => { const d = new Date(iso), n = new Date(), day = d.toDateString() === n.toDateString() ? 'Today' : d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' }); return `${day}, ${d.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }).toLowerCase()}`; };
const cut = (s: string, n = 80): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
/** The parts of the card configuration that are wiring: shown in Advanced, changed in YAML. (batch 56, R-103) Only keys that no control in
 *  Settings writes: the Music views and the two "Back to Music" keys left this list when they gained controls, and a rule in the settings suite reads this file for the next one. */
const WIRING: [string, string][] = [['weather', 'Weather'], ['weather_page', 'Weather page'], ['calendars', 'Calendars'], ['add_calendar', 'Calendar for new events'], ['people', 'People and who is home'], ['reminders', 'Reminders list'], ['groceries', 'Shopping list'],
  ['grocery_recipients', 'Who the shopping list is sent to'], ['music_player', 'Main speaker'], ['music_players', 'Speakers'], ['music_map', 'Music house map'], ['music_hide', 'Speakers left out'], ['music_lock', 'Only speakers on the map'], ['radio', 'Radio stations'],
  ['radio_source', 'Radio source'], ['announce_script', 'Dinner announcement script'], ['med_log', 'Record of other medicines'], ['photos', 'Photo frame'], ['photo_minutes', 'Minutes per photo'], ['idle_seconds', 'Seconds until the panel goes home'],
  ['chat', 'Ask and its voice'], ['voice', 'The house voice'], ['bring_rules', 'What to bring, by calendar'], ['home_hide', 'Hidden on the Home page'], ['call_language', 'Call language'], ['call_voice', 'Call voice'], ['scale', 'Screen scale']];
/** (batch 56) what still sounds with the sounds turned down: a practice timer's end can be silent since it is ended by the card (batch 30a), so "timers" was too wide */
const SOUND_ALWAYS = 'The kitchen timer and alarms always sound.';
const BLOCKED: Record<Blocked, [string, string]> = {
  admin: ['You can look, but not change anything here', 'Changing settings needs a Home Assistant administrator. This screen is signed in as someone who is not one. Open the panel on a phone or computer signed in as an administrator, or change the card in the dashboard editor.'],
  yaml: ['This dashboard is kept in a YAML file', 'Home Assistant will not let a card save into a YAML dashboard, so these settings can only be read here. Change them in the YAML file, under the Family Hub card.'],
  nocard: ['This card could not be found in the dashboard', 'Settings saves into the dashboard that shows the card, and no Family Hub card was found there (a dashboard that builds itself, or a card kept somewhere else). Change the card where it is written.'],
  many: ['There is more than one Family Hub card here', 'This dashboard has several Family Hub cards and Settings cannot tell which one this is. Change the card in the dashboard editor.'],
  offline: ['Home Assistant did not answer', 'The dashboard could not be read, so nothing can be saved for now. Close Settings and try again in a moment.']
};

interface TimeAsk { title: string; get: () => string; set: (v: string) => void }
interface Field { get: () => string; set: (v: string) => void; digits?: boolean }
interface JobEdit { entity: string; uid: string | null; form: ChoreForm; was?: ChoreForm }

export class FhSettings extends LitElement {
  readonly lookCtl = new LookController(this);
  static styles = [styles, keysCss, css`
    :host { position: absolute; inset: 0; z-index: 30; display: flex; align-items: stretch; justify-content: center; padding: 16px; background: var(--scrim, rgba(6,16,28,.52)); /* a look that blurs its sheets' backdrop (Obsidian's .scrim) blurs this one too: backlog 144 */ -webkit-backdrop-filter: var(--scrim-filter, none); backdrop-filter: var(--scrim-filter, none); animation: scrimin var(--m-2, 160ms) var(--e-out, ease) backwards; }
    :host([data-closing]) { animation: fhout var(--m-2, 160ms) var(--e-in, ease-in) forwards; pointer-events: none; }
    :host([data-phone]) { position: fixed; padding: calc(8px + var(--sat, 0px)) 6px calc(8px + var(--sab, 0px)); }
    .sheet.sbox, :host([data-phone]) .sheet.sbox { width: min(1240px, 100%); height: 100%; max-height: none; padding: 0; gap: 0; overflow: visible; display: grid; grid-template-columns: 264px minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; }
    .shd { grid-column: 1 / -1; display: flex; align-items: center; gap: 14px; padding: 16px 18px 12px 24px; }
    .shd h2 { display: flex; align-items: center; gap: 10px; }
    .shd .muted { font-size: var(--fs-2); font-weight: var(--w-semi, 600); }
    .shd .xbtn { margin-left: auto; width: 52px; height: 52px; flex-shrink: 0; }
    /* the list of sections */
    /* the list closes up before it scrolls (0.38.43): no gaps; each button asks for 46 px but gives back 2 down to 44, and each
       group label asks for room above it but gives that back down to its own line. On a short screen (the Mac Chrome at 1728 × 1028
       was 11 px over) the whole list fits; past about 60 px short it scrolls as before, every button still 44 px */
    .snav { grid-row: 2 / 4; display: flex; flex-direction: column; gap: 0; padding: 2px 12px 8px 16px; overflow-y: auto; scrollbar-width: none; min-height: 0; }
    .snav::-webkit-scrollbar { display: none; }
    .snav .sgrp { box-sizing: border-box; flex: 0 1 calc(1em + 9px); min-height: calc(1em + 4px); display: flex; align-items: flex-end; padding: 0 12px 4px; font-size: var(--fs-1); line-height: 1; font-weight: var(--w-heavy, 800); letter-spacing: .08em; text-transform: uppercase; color: var(--ink3); }
    .snav .sgrp:first-child { flex-basis: calc(1em + 4px); }
    .snav button { flex: 0 1 46px; display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 2px 12px; border-radius: 16px; text-align: left; font-size: var(--fs-3); font-weight: var(--w-semi, 600); color: var(--ink); }
    .snav button > span { flex: 1; min-width: 0; }
    .snav button[aria-current='page'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); font-weight: var(--w-heavy, 800); }
    .snav button[aria-disabled='true'] { opacity: .5; }
    /* the list scrolls, so its buttons carry the focus ring inside their own edge */
    .snav button:focus-visible:focus-visible { outline-offset: -3px; box-shadow: inset 0 0 0 5px var(--ring-halo, #fff); }
    .snav .sdot { width: 10px; height: 10px; border-radius: 50%; background: var(--accent); flex-shrink: 0; animation: spop var(--m-3, 240ms) var(--e-spring, ease) backwards; }
    @keyframes spop { from { transform: scale(calc(1 - var(--m-d, 1))); opacity: 0; } }
    /* the pane */
    .spane { min-width: 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 4px 24px 40px 12px; /* what runs on under the footer fades out over its last 36 px; at the end only the padding is there (backlog 142) */ -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 36px), transparent); mask-image: linear-gradient(to bottom, #000 calc(100% - 36px), transparent); display: flex; flex-direction: column; gap: 14px; border: 0; margin: 0; animation: pgfade var(--m-2, 160ms) var(--e-out, ease) backwards, pgmove var(--m-3, 240ms) var(--e-out, ease) backwards; }
    .spane > * { flex-shrink: 0; }
    .spane > .seg { align-self: flex-start; max-width: 100%; }
    /* a choice of several, with words too long for one line on a phone: the choices wrap, and each keeps its words whole */
    :host([data-phone]) .seg, :host([data-shape='tall']) .seg { flex-wrap: wrap; }
    :host([data-phone]) .seg button, :host([data-shape='tall']) .seg button { flex: 1 1 auto; height: auto; min-height: 44px; padding: 6px 12px; line-height: 1.15; }
    .spane:focus { outline: none; }
    .sintro { font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); line-height: 1.4; max-width: 70ch; }
    .scard { border-radius: 20px; background: var(--chip-soft, rgba(255,255,255,.3)); padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
    .scard > h3 { margin: 0; font-size: var(--fs-3); font-weight: var(--w-heavy, 800); display: flex; align-items: center; gap: 2px 8px; flex-wrap: wrap; }
    .scard > h3 > span.muted { font-size: var(--fs-2); font-weight: var(--w-semi, 600); }
    .shint { font-size: var(--fs-2); font-weight: 500; color: var(--ink2); line-height: 1.35; }
    .srow { display: flex; align-items: center; justify-content: space-between; gap: 12px 20px; min-height: 52px; flex-wrap: wrap; }
    .srow > .slabel { flex: 1 1 220px; min-width: 0; display: flex; flex-direction: column; line-height: 1.25; font-size: var(--fs-3); font-weight: var(--w-bold, 700); }
    .srow > .slabel > span { font-size: var(--fs-2); font-weight: 500; color: var(--ink2); }
    .srow > .sctl { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; min-width: 0; max-width: 100%; }
    /* how a thing written into Home Assistant stands: its own band, a mark (green on, amber to do, grey off; the words say it too) and its buttons */
    .sstat { justify-content: flex-start; gap: 10px 14px; padding: 10px 12px 10px 16px; border-radius: 16px; background: var(--chip); }
    .sstat > .slabel { font-size: var(--fs-2); }
    .sstat > .sctl { margin-left: auto; }
    .sstat .sdotk { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; background: var(--ink3, var(--ink2)); }
    .sstat[data-stat='ok'] .sdotk { background: var(--ok); }
    .sstat[data-stat='warn'] .sdotk { background: var(--warn, #d97706); }
    .sstat .pill { background: var(--chip-strong); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--ink2) 40%, transparent); }
    .srow.wide > .sctl { flex: 1 1 320px; justify-content: stretch; }
    .srow.wide > .sctl > .sin { flex: 1; }
    .srow.wide > .sctl > .sin.pic { flex: 0 0 60px; }
    .srow + .srow, .sitem + .sitem { border-top: 1px solid color-mix(in srgb, var(--ink2) 18%, transparent); padding-top: 10px; }
    /* text boxes */
    .sin { height: 48px; min-width: 0; width: 240px; max-width: 100%; border-radius: 14px; border: 0; padding: 0 14px; font: inherit; font-size: var(--fs-3); font-weight: var(--w-semi, 600); color: var(--ink); background: var(--chip-strong); box-shadow: var(--field-edge, inset 0 0 0 2px color-mix(in srgb, var(--ink2) 48%, transparent)); text-overflow: ellipsis; }
    .sin.on { box-shadow: inset 0 0 0 3px var(--primary); }
    .sin.short { width: 96px; text-align: center; } .sin.pic { width: 60px; text-align: center; padding: 0 4px; font-size: var(--fs-4); } .sin.long { width: 100%; }
    .sin[type='date'] { width: 176px; }
    .sin[aria-invalid='true'] { box-shadow: inset 0 0 0 3px var(--danger, #c62828); }
    /* chips that choose, the time button, steppers, switches */
    .schips { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .schips > button, .stime { min-height: 44px; padding: 0 14px; border-radius: 999px; background: var(--chip-strong); box-shadow: inset 0 0 0 1.5px var(--ink3); font-size: var(--fs-2); font-weight: var(--w-semi, 600); display: inline-flex; align-items: center; gap: 8px; }
    .schips > button[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); font-weight: var(--w-heavy, 800); }
    /* in the dark only the chosen chip wears a ring: the others keep a hairline, and a colour dot keeps a pale edge so teal shows on teal */
    :host([data-dark]) .schips > button:not([aria-pressed='true']), :host([data-dark]) .stime { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink3) 45%, transparent); }
    :host([data-dark]) .schips > button .sw6 { box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.6); }
    .schips > button .sw6 { width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; box-shadow: inset 0 0 0 1.5px rgba(0,0,0,.25); }
    .stime { font-size: var(--fs-3); font-weight: var(--w-bold, 700); font-variant-numeric: tabular-nums; min-width: 116px; justify-content: center; }
    .sstep { display: inline-flex; align-items: center; gap: 4px; border-radius: 999px; background: var(--chip-strong); box-shadow: inset 0 0 0 1.5px var(--ink3); padding: 2px; }
    .sstep button { width: 44px; height: 44px; border-radius: 50%; font-size: var(--fs-5); font-weight: var(--w-bold, 700); line-height: 1; display: inline-flex; align-items: center; justify-content: center; }
    .sstep output { min-width: 64px; text-align: center; font-size: var(--fs-3); font-weight: var(--w-bold, 700); font-variant-numeric: tabular-nums; white-space: nowrap; padding: 0 2px; }
    .sswitch { min-width: 56px; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; }
    .sswitch > i { width: 50px; height: 30px; border-radius: 15px; background: var(--track); box-shadow: inset 0 0 0 1.5px var(--ink3); position: relative; flex-shrink: 0; transition: background-color var(--m-2, 160ms); }
    .sswitch > i::after { content: ''; position: absolute; top: 4px; left: 4px; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.4), 0 0 0 1px rgba(0,0,0,.25); transition: transform var(--mt-2, 160ms) var(--e-spring, ease); }
    .sswitch[aria-checked='true'] > i { background: var(--ok); box-shadow: none; }
    .sswitch[aria-checked='true'] > i::after { transform: translateX(20px); }
    :host([data-dark]) .sswitch > i::after { background: var(--ink2); }
    :host([data-dark]) .sswitch[aria-checked='true'] > i::after { background: var(--on-ok, #0b2414); }
    .srange { display: inline-flex; align-items: center; gap: 12px; min-height: 44px; }
    .srange input { width: 220px; max-width: 46vw; height: 44px; margin: 0; accent-color: var(--primary); background: transparent; }
    .srange output { min-width: 52px; text-align: right; font-size: var(--fs-3); font-weight: var(--w-bold, 700); font-variant-numeric: tabular-nums; }
    /* lists that are edited a row at a time */
    .sitem { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-height: 52px; }
    .sitem > .sgrow { flex: 1 1 120px; min-width: 0; }
    .sitem > .sin.sgrow { width: auto; }
    .sitem .sname { font-size: var(--fs-3); font-weight: var(--w-bold, 700); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sico { width: 44px; height: 44px; border-radius: 50%; background: var(--chip-strong); box-shadow: inset 0 0 0 1.5px var(--ink3); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: var(--fs-4); line-height: 1; }
    .sico.bad { color: var(--danger, #c62828); }
    .stag { display: inline-flex; align-items: center; height: 28px; padding: 0 10px; border-radius: 999px; background: var(--chip-strong); font-size: var(--fs-2); font-weight: var(--w-bold, 700); white-space: nowrap; }
    .sjob { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; padding: 4px 6px 4px 10px; border-radius: 14px; background: var(--chip); text-align: left; }
    .sjob .sgo { display: flex; margin-left: auto; color: var(--ink2); opacity: .7; flex-shrink: 0; }
    .sjob .spic { width: 32px; text-align: center; font-size: var(--fs-4); line-height: 1; flex-shrink: 0; }
    .sjobs { display: flex; flex-direction: column; gap: 6px; }
    .sjobs > .label { margin-top: 6px; }
    .sform { border-radius: 18px; padding: 12px 14px; background: var(--chip-strong); box-shadow: inset 0 0 0 2.5px var(--primary); display: flex; flex-direction: column; gap: 8px; animation: fadeIn var(--m-3, 240ms) var(--e-out, ease); }
    .sform .srow { min-height: 48px; }
    .sbtns { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; justify-content: flex-end; }
    .pill.danger { color: var(--danger, #c62828); }
    .snote { border-radius: 16px; padding: 12px 14px; background: color-mix(in srgb, var(--accent) 16%, var(--chip-strong)); color: var(--ink); font-size: var(--fs-2); font-weight: var(--w-semi, 600); line-height: 1.4; display: flex; flex-direction: column; gap: 8px; }
    .snote b { font-weight: var(--w-heavy, 800); }
    /* Pictures: a child's character, the camera's test picture, and the grid of every picture */
    .spic { width: 64px; height: 64px; border-radius: 16px; overflow: hidden; background: var(--chip-strong); display: inline-flex; align-items: center; justify-content: center; font-size: var(--fs-5); font-weight: var(--w-bold, 700); flex-shrink: 0; }
    .spic fh-pic { width: 100%; height: 100%; }
    .sitem .sin.sgrow { width: 100%; box-sizing: border-box; }
    .scam { position: relative; width: min(100%, 320px); aspect-ratio: 4 / 3; border-radius: 16px; overflow: hidden; background: #111; }
    .scam video { width: 100%; height: 100%; object-fit: cover; display: block; transform: scaleX(-1); }
    .scam .sarea { position: absolute; inset: var(--m, 10%); border: 2px dashed #fff; border-radius: 6px; box-shadow: 0 0 0 999px rgba(0,0,0,.45); pointer-events: none; }
    .scam .smeter { position: absolute; left: 8px; right: 8px; bottom: 8px; padding: 6px 10px; border-radius: 10px; background: rgba(0,0,0,.7); color: #fff; font-size: var(--fs-2); font-weight: var(--w-bold, 700); }
    .scam .smeter[data-on='true'] { background: #15803d; }
    .slib { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 12px; }
    .sart { display: flex; flex-direction: column; gap: 6px; border-radius: 16px; background: var(--chip); padding: 8px; min-width: 0; }
    .sart fh-pic { width: 100%; aspect-ratio: 16 / 10; border-radius: 10px; }
    .sart[data-hidden] fh-pic { opacity: .35; filter: grayscale(1); }
    .scap { display: flex; flex-direction: column; font-size: var(--fs-2); font-weight: var(--w-bold, 700); min-width: 0; overflow-wrap: anywhere; } .scap small { font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); }
    .sacts { display: flex; gap: 6px; justify-content: flex-end; } .sacts .sico[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); }
    .sacts .sico[data-sure='true'] { width: auto; padding: 0 12px; border-radius: 999px; font-size: var(--fs-2); font-weight: var(--w-heavy, 800); }
    .snote code, .sadv code { font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; font-size: var(--fs-2); overflow-wrap: anywhere; }
    .snote.ro { background: color-mix(in srgb, var(--ink2) 14%, var(--chip-strong)); }
    .spick { max-height: 232px; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 6px; padding: 3px; margin: -3px; }
    /* a tile has room for a name on two lines and the room it is in; a longer name ends in “…” (search finds it by any word) */
    .spick button { min-height: 64px; padding: 6px 12px; border-radius: 14px; background: var(--chip); text-align: left; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px; font-size: var(--fs-2); font-weight: var(--w-semi, 600); min-width: 0; }
    .spick button > span:not(.sbox2) { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.2; overflow-wrap: anywhere; }
    .spick button small { font-size: var(--fs-1); font-weight: 500; color: var(--ink2); overflow-wrap: anywhere; }
    .spick button b { font-weight: inherit; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
    .spick button small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .spick button[aria-pressed='true'] small { color: inherit; }
    .spick button[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); font-weight: var(--w-heavy, 800); }
    .sbox2 { width: 22px; height: 22px; border-radius: 7px; box-shadow: inset 0 0 0 2px var(--ink2); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    [aria-pressed='true'] > .sbox2 { background: var(--primary); color: var(--on-primary); box-shadow: none; }
    .sadv { display: grid; grid-template-columns: minmax(150px, 240px) minmax(0, 1fr); gap: 6px 16px; font-size: var(--fs-2); }
    .sadv > b { font-weight: var(--w-bold, 700); } .sadv > span { color: var(--ink2); font-weight: 500; overflow-wrap: anywhere; }
    /* Health: a mark, a name and a plain word per row; the mark's colour is never the only cue */
    .hsum { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; border-radius: 20px; padding: 12px 16px; background: var(--chip-soft, rgba(255,255,255,.3)); }
    .hsum b { display: block; font-size: var(--fs-3); font-weight: var(--w-heavy, 800); }
    .hsum .sgrow { flex: 1 1 260px; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .hsum .hwhich { font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink); overflow-wrap: anywhere; }
    .hrows { display: grid; grid-template-columns: 28px minmax(150px, 260px) minmax(0, 1fr); gap: 8px 12px; align-items: start; font-size: var(--fs-2); }
    .hrow { display: contents; }
    .hrow > b { font-weight: var(--w-bold, 700); padding-top: 3px; overflow-wrap: anywhere; }
    .hrow > span { color: var(--ink2); font-weight: 500; line-height: 1.35; padding-top: 3px; overflow-wrap: anywhere; }
    /* (batch 25) a name in the automations row that opens its section: underlined, so the colour is not the only cue; 44 px to press */
    .hrow .hlink { font: inherit; font-weight: var(--w-semi, 600); color: var(--ink); background: none; border: 0; padding: 0 2px; margin: 0; min-height: 44px; display: inline-flex; align-items: center; vertical-align: middle; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; border-radius: 6px; }
    .hrow .hlink:focus-visible { outline: 3px solid var(--primary); outline-offset: 2px; }
    .hmark { display: inline-flex; align-items: center; justify-content: center; line-height: 0; color: var(--ink3); }
    .hmark[data-mark='ok'] { color: var(--ok); } .hmark[data-mark='warn'] { color: var(--warn, var(--accent)); } .hmark[data-mark='bad'] { color: var(--danger, #c62828); }
    /* the foot: where the pane stands, and its one Save */
    .sft { grid-column: 2; display: flex; align-items: center; gap: 12px; padding: 12px 24px 16px 12px; border-top: 1px solid color-mix(in srgb, var(--ink2) 20%, transparent); min-height: 82px; }
    .sft .sstate { flex: 1; min-width: 0; font-size: var(--fs-2); font-weight: var(--w-semi, 600); line-height: 1.3; display: flex; align-items: center; gap: 10px; }
    .sft .sstate.bad { color: var(--danger, #c62828); font-weight: var(--w-bold, 700); }
    .sft .lead { min-width: 132px; }
    .sft .lead[disabled] { background: var(--chip-strong); color: var(--ink2); opacity: 1; box-shadow: inset 0 0 0 1.5px var(--ink3) !important; }
    /* nothing to save: Save rests, plainly not a button to press beside "All saved" (backlog 142) */
    .sft .lead[disabled]:not([data-busy]) { opacity: .5; }
    .sft .sdot { width: 12px; height: 12px; border-radius: 50%; background: var(--accent); flex-shrink: 0; }
    /* the keyboard sits under the pane on a touch panel */
    .skeys { grid-column: 1 / -1; padding: 10px 16px 14px; border-top: 1px solid color-mix(in srgb, var(--ink2) 20%, transparent); display: flex; gap: 10px; align-items: flex-end; justify-content: center; animation: fadeIn var(--m-3, 240ms) var(--e-out, ease); }
    .skeys .keys { flex: 1; max-width: 900px; }
    .skeys .keys .key { flex: 1 1 0; width: auto; min-width: 0; height: 48px; }
    .skeys .keys .key.wide { flex: 1.5 1 0; } .skeys .keys .key.space { flex: 0 1 62%; }
    .skeys .sdig { display: grid; grid-template-columns: repeat(3, 72px); gap: 8px; }
    .skeys .sdig .key { width: 72px; height: 52px; }
    /* the time dial: the same two drums as the add-event sheet */
    .sveil { position: absolute; inset: 0; z-index: 5; border-radius: inherit; background: rgba(0,0,0,.28); animation: scrimin var(--m-2, 160ms) var(--e-out, ease) backwards; }
    .sdial { position: absolute; z-index: 6; left: 50%; top: 50%; translate: -50% -50%; width: 340px; max-width: 94%; border-radius: 26px; padding: 16px 18px 18px; display: flex; flex-direction: column; gap: 14px; align-items: center; background: var(--sheet-bg, var(--chip-strong)); color: var(--ink); box-shadow: 0 20px 50px rgba(0,0,0,.35); -webkit-backdrop-filter: blur(22px); backdrop-filter: blur(22px); animation: sheet var(--m-3, 240ms) var(--e-spring, ease) backwards; }
    .sdial h3 { margin: 0; font-size: var(--fs-3); font-weight: var(--w-heavy, 800); align-self: flex-start; }
    .sdial .sdrow { display: flex; align-items: center; gap: 12px; }
    .drums { position: relative; display: flex; align-items: center; gap: 2px; height: ${ROW * 3}px; border-radius: 16px; background: var(--chip-strong); padding: 0 8px; box-shadow: inset 0 2px 8px rgba(0,0,0,.14), inset 0 0 0 1.5px var(--ink3); }
    .drums::before { content: ''; position: absolute; left: 6px; right: 6px; top: ${ROW}px; height: ${ROW}px; border-radius: 10px; background: color-mix(in srgb, var(--primary) 16%, transparent); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--primary) 55%, transparent); pointer-events: none; }
    .drum { position: relative; width: 64px; height: 100%; overflow-y: scroll; scroll-snap-type: y mandatory; scrollbar-width: none; overscroll-behavior: contain; touch-action: pan-y; -webkit-mask-image: linear-gradient(transparent, #000 30%, #000 70%, transparent); mask-image: linear-gradient(transparent, #000 30%, #000 70%, transparent); outline: none; }
    .drum::-webkit-scrollbar { display: none; }
    .drum:focus-visible { box-shadow: inset 0 0 0 3px var(--primary); border-radius: 10px; outline: none; }
    .drum i { display: flex; align-items: center; justify-content: center; height: ${ROW}px; scroll-snap-align: center; font-style: normal; font-size: var(--fs-6); font-weight: var(--w-heavy, 800); font-variant-numeric: tabular-nums; color: var(--ink2); }
    .drum i[data-on] { color: var(--ink); }
    .drum::before, .drum::after { content: ''; display: block; height: ${ROW}px; }
    .scolon { font-size: var(--fs-6); font-weight: 800; padding-bottom: 4px; }
    .sampm { display: flex; flex-direction: column; gap: 6px; }
    .sampm button { width: 64px; height: 48px; border-radius: 12px; background: var(--chip-strong); box-shadow: inset 0 0 0 1.5px var(--ink3); font-size: var(--fs-3); font-weight: var(--w-bold, 700); }
    .sampm button[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); font-weight: var(--w-heavy, 800); }
    .sdial .lead { align-self: stretch; }
    :host(:not(family-hub-card)) .sbox .toast { z-index: 8; bottom: 96px; }
    /* while the on-screen keyboard is up the foot steps aside, so the field being typed in stays in view (Done brings it back) */
    .sbox[data-kb] .sft, .sbox[data-kb] .shd .muted { display: none; }
    /* a narrower tablet: a slimmer list */
    :host([data-n2]) .sheet.sbox { grid-template-columns: 216px minmax(0, 1fr); }
    :host([data-n2]) .snav button { padding: 6px 10px; gap: 10px; font-size: var(--fs-2); }
    /* a portrait tablet and a phone: the sections become a row of tabs across the top */
    :host([data-shape='tall']) .sheet.sbox, :host([data-phone]) .sheet.sbox { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto minmax(0, 1fr) auto; }
    :host([data-shape='tall']) .snav, :host([data-phone]) .snav { grid-row: auto; flex-direction: row; overflow-x: auto; overflow-y: hidden; padding: 4px 12px 10px; gap: 6px; scroll-snap-type: x proximity; }
    :host([data-shape='tall']) .snav button, :host([data-phone]) .snav button { flex: 0 0 auto; min-height: 48px; padding: 0 14px; border-radius: 999px; background: var(--chip); scroll-snap-align: center; white-space: nowrap; gap: 8px; }
    :host([data-shape='tall']) .snav button[aria-current='page'], :host([data-phone]) .snav button[aria-current='page'] { background: var(--sel-bg); }
    :host([data-shape='tall']) .snav .sgrp, :host([data-phone]) .snav .sgrp { display: none; }
    :host([data-shape='tall']) .spane, :host([data-phone]) .spane { padding: 4px 14px 36px; }
    :host([data-shape='tall']) .sft, :host([data-phone]) .sft { grid-column: 1; padding: 10px 14px 12px; }
    :host([data-phone]) .shd { padding: 12px 10px 8px 16px; gap: 8px; }
    :host([data-phone]) .shd .muted { display: none; }
    :host([data-phone]) .sft { flex-wrap: wrap; min-height: 0; }
    :host([data-phone]) .sft .sstate { flex: 1 1 100%; }
    :host([data-phone]) .sft .lead, :host([data-phone]) .sft .pill { flex: 1; }
    :host([data-phone]) .srow > .sctl { justify-content: flex-start; }
    :host([data-phone]) .sin { width: 100%; } :host([data-phone]) .sin.short { width: 96px; } :host([data-phone]) .sin.pic { width: 60px; }
    :host([data-phone]) .hrows { grid-template-columns: 28px minmax(0, 1fr); } :host([data-phone]) .hrow > span { grid-column: 2; }
    :host([data-phone]) .sadv { grid-template-columns: 1fr; gap: 0 0; } :host([data-phone]) .sadv > span { margin-bottom: 8px; }
    :host([data-phone]) .skeys { display: none; }
    :host([data-phone]) .sjob .sname { white-space: normal; }
    :host([data-phone]) .sitem > .sin.sfull { flex-basis: 100%; }
    /* where a row of controls will not fit beside its name, the name takes the first line whole instead of being cut */
    :host([data-n2]) .sitem > .sin.sfull2, :host([data-shape='tall']) .sitem > .sin.sfull2, :host([data-phone]) .sitem > .sin.sfull2 { flex-basis: calc(100% - 68px); }
  `];
  static properties = { hass: { attribute: false }, config: { attribute: false }, forceKeys: { type: Boolean }, cals: { attribute: false }, version: { type: String }, _hreads: { state: true }, _mdays: { state: true }, _pane: { state: true }, _draft: { state: true }, _access: { state: true }, _busy: { state: true }, _err: { state: true }, _ask: { state: true }, _jobAsk: { state: true },
    _kid: { state: true }, _ktab: { state: true }, _rwLive: { state: true }, _time: { state: true }, _kb: { state: true }, _caps: { state: true }, _lists: { state: true }, _job: { state: true }, _pin: { state: true }, _find: { state: true }, _tick: { state: true }, _sure: { state: true }, _hist: { state: true }, _open: { state: true }, _lib: { state: true }, _libBusy: { state: true }, _cam: { state: true }, _camTick: { state: true }, _zap: { state: true }, _libShow: { state: true }, _night: { state: true } };
  hass?: Hass;
  config!: Cfg;
  /** show the on-screen keyboard whatever the pointer is (the preview and the tests) */
  forceKeys = false;
  /** the card's record of when each calendar was last read on this screen, and the build's version (Health) */
  cals: CalSeen = { seen: {}, since: Date.now() };
  version = '';
  /** Health: what had to be asked for, and whether it is being asked now */
  private _hreads: HealthReads | null = null;
  private _hbusy = false;
  private _pane: PaneId = 'children';
  private _draft!: Cfg;
  private _access: Access | null = null;
  private _busy = '';
  private _err = '';
  /** leaving with unsaved changes: what to do once they are saved or thrown away */
  private _ask: (() => void) | null = null;
  /** leaving with a job form half filled: what to do once it is added or thrown away */
  private _jobAsk: (() => void) | null = null;
  private _kid = 0;
  private _ktab: 'about' | 'jobs' = 'about';
  /** Rewards: the child (by position) whose live list is being looked at while a drafted one waits; -1 shows the draft */
  private _rwLive = -1;
  /** (batch 23, R-102) a reward just removed: its place keeps "Removed · Undo" for eight seconds, so a second tap on the bin removes nothing more */
  private _rwGone: { kid: number; key: string; n: number; r: RewardConfig; until: number; h: number } | null = null;
  private _time: TimeAsk | null = null;
  private _kb = '';
  private _caps = true;
  private _lists: Record<string, Chore[] | 'fail' | undefined> = {};
  private _job: JobEdit | null = null;
  private _pin = { cur: '', next: '', again: '' };
  private _find = '';
  private _tick = 0;
  /** a second tap needed: 'restore:<time>', 'test' */
  private _sure = '';
  private _hist: Version[] = [];
  /** the moment being edited (the others stay folded to one line) */
  private _open = -1;
  private _fields = new Map<string, Field>();
  private _spin: Record<string, number> = {};
  private _closed = false;
  private _noteT = 0;
  private _from: Cfg | null = null;

  /* ---------------- life ---------------- */

  connectedCallback(): void {
    super.connectedCallback();
    const want = paneWanted() as PaneId; if (PANES.some((p) => p.id === want)) this._pane = want;
    this._hist = history();
    window.addEventListener('keydown', this._keys, true);
    this._noteT = window.setInterval(() => { this._tick++; if (this._pane === 'health' && !this._hbusy && (!this._hreads || Date.now() - this._hreads.at > 60_000)) void this._healthRead(); if (this._pane === 'medicines' && !this._mbusy && Date.now() - this._mAt > 60_000) void this._medDaysRead(); }, 1000);
    pinMark();
  }
  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._keys, true); clearInterval(this._noteT); this._camStop();
    // closed by a parent (its own close): Settings' own minute starts now. Taken away by the dashboard drawing itself
    // again (the card left the page with Settings still inside it): Settings comes back on the same pane. (batch 53, N15) closed by the
    // panel itself (going home, the screensaver: the card dropped Settings and stayed): its minute ends, so More's Settings row asks again
    const redrawn = !this._closed && this.getRootNode() instanceof ShadowRoot;
    if (this._closed || redrawn) pinMark(); else pinForget();
    wantPane(this._closed ? '' : this._pane); if (redrawn) resumeSoon();
  }
  protected willUpdate(ch: PropertyValues): void {
    if (ch.has('config') && this.config) {
      // a new configuration arrives after a save, or from the dashboard: the draft follows it unless there are edits here
      if (!this._draft || !this._from || same(this._draft, this._from)) this._draft = clone(this.config);
      this._from = this.config;
      if (this._kid >= (this.config.kids ?? []).length) this._kid = 0;
    }
    if ((ch.has('hass') || ch.has('config')) && this.hass && !this._access && !this._checking) void this._check();
    if (!this.config?.parent_pin && this._access?.ok && this._pane !== 'pin' && !READ_ONLY_PANES.includes(this._pane)) this._pane = 'pin';
  }
  private _checking = false;
  private async _check(): Promise<void> {
    this._checking = true;
    this._access = await checkAccess(this.hass, this.config);
    this._checking = false;
  }
  protected firstUpdated(): void { this.renderRoot.querySelector<HTMLElement>('.snav button[aria-current="page"]')?.focus({ preventScroll: true, focusVisible: false } as FocusOptions); /* the focus is there for a keyboard, without a ring on first open (backlog 142) */ }
  protected updated(ch: PropertyValues): void {
    // a pane chosen another way (from a script, or Settings coming back on the pane it was on) takes the focus from the section that had it, so no ring is left on "Children"
    if (ch.has('_pane')) { const a = (this.renderRoot as ShadowRoot).activeElement as HTMLElement | null; if (a?.closest('.snav') && a.getAttribute('aria-current') !== 'page') this.renderRoot.querySelector<HTMLElement>('.snav button[aria-current="page"]')?.focus({ preventScroll: true, focusVisible: false } as FocusOptions); }
    if (ch.has('_pane')) { const p = this.renderRoot.querySelector<HTMLElement>('.spane'); if (p) p.scrollTop = 0; this.renderRoot.querySelector<HTMLElement>('.snav button[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    // (phone review, 30 Nov) on a phone the sections are a strip across the top: the one open sits in the middle of it, never cut at the edge
    if (ch.has('_pane') && this.hasAttribute('data-phone')) { const centre = (): void => { const nav = this.renderRoot.querySelector<HTMLElement>('.snav'), b = nav?.querySelector<HTMLElement>('button[aria-current="page"]'); if (!nav || !b) return; const n = nav.getBoundingClientRect(), r = b.getBoundingClientRect(), z = n.width / (nav.offsetWidth || n.width) || 1; nav.scrollLeft += (r.left + r.width / 2 - (n.left + n.width / 2)) / z; }; centre(); requestAnimationFrame(centre); window.setTimeout(centre, 300); }
    if (ch.has('_time') && this._time) this.renderRoot.querySelector<HTMLElement>('.drum')?.focus({ preventScroll: true });
    if (ch.has('_jobAsk') && this._jobAsk) this.renderRoot.querySelector<HTMLElement>('.sft [data-act="job-stay"]')?.focus({ preventScroll: true });
    if (ch.has('_ask') && this._ask) this.renderRoot.querySelector<HTMLElement>('.sft [data-act="stay"]')?.focus({ preventScroll: true });
    if (ch.has('_kb') && this._kb) this.renderRoot.querySelector<HTMLElement>(`[data-f="${this._kb}"]`)?.scrollIntoView({ block: 'nearest' });
    // keep each drum resting on its value (unless a finger is spinning it)
    if (this._time) { const [h, m] = this._hmOf(); for (const [which, list, v] of [['h', HOURS, h % 12 || 12], ['m', this._mins(m), m]] as const) {
      const el = this.renderRoot.querySelector<HTMLElement>(`.drum[data-d='${which}']`); if (!el || this._spin[which]) continue;
      const top = (list as number[]).indexOf(v) * ROW; if (Math.abs(el.scrollTop - top) > 1) el.scrollTo({ top, behavior: el.dataset.set ? 'smooth' : 'auto' }); el.dataset.set = '1'; } }
    this._wantLists();
  }

  /* ---------------- where things stand ---------------- */

  private get _ro(): boolean { return !this._access?.ok; }
  private get _pinDirty(): boolean { return !!(this._pin.cur || this._pin.next || this._pin.again); }
  private get _dirty(): boolean { return !!this._draft && (!same(this._draft, this.config) || this._pinDirty); }
  private get _osk(): boolean { return this.forceKeys || (getShape() !== 'phone' && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches); }
  private _edit(fn: (d: Cfg) => void): void { const d = clone(this._draft); fn(d); this._draft = d; this._err = ''; this._awake(); }
  /** Typing on a real keyboard counts as using the panel (the card watches for touches to know it is not idle). */
  private _awake(): void { this.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true })); }
  private _say(msg: string, o: { bad?: boolean; undo?: { back: Cfg; from: Cfg } | null; ms?: number } = {}): void { setNote({ msg, bad: o.bad, undo: o.undo ?? null, until: Date.now() + (o.ms ?? (o.undo ? 12_000 : readMs(msg))) }); if (o.bad) sfx('error'); this._tick++; }

  /* ---------------- leaving, saving, undoing ---------------- */

  /** A job form with something typed in it that is not yet in Home Assistant. */
  private get _jobDirty(): boolean { const j = this._job; return !!j && !this._ro && (j.was ? !same(j.form, j.was) : !!(j.form.name.trim() || j.form.pic)); }
  private _guardJob(run: () => void): void { if (this._jobDirty) { this._jobAsk = run; sfx('locked'); } else run(); }
  private _guard(run: () => void): void { this._guardJob(() => { if (this._dirty && !this._ro) { this._ask = run; sfx('locked'); } else run(); }); }
  private _go(p: PaneId): void {
    if (p === this._pane) return;
    if (!this.config.parent_pin && !this._ro && !READ_ONLY_PANES.includes(p) && p !== 'pin') { this._say('Set a parent PIN first: Settings is for parents.'); return; }
    // (batch 25) each section reads Home Assistant's copies afresh when it opens, so a card never shows an older read than the health row's
    this._guard(() => { this._pane = p; this._job = null; this._err = ''; this._kb = ''; this._sure = ''; this._find = ''; this._open = -1; this._dgHeld = this._apHeld = this._cuHeld = this._tmHeld = this._ntHeld = undefined; sfx('nav'); });
  }
  private _close(): void { this._guard(() => { this._closed = true; this.dispatchEvent(new CustomEvent('close')); }); }
  private _discard(): void { this._draft = clone(this.config); this._pin = { cur: '', next: '', again: '' }; this._err = ''; }
  /** The draft with the PIN fields applied, or a sentence saying what is wrong with them. */
  private _next(): Cfg | string {
    const next = clone(this._draft), p = this._pin;
    // a colour that is not a bin here (blue or purple, from the older list of five) goes with the save
    if (next.bins) for (const k of ['always', 'alternate'] as const) if (next.bins[k]) next.bins[k] = next.bins[k]!.filter(isBin);
    const  has = this.config.parent_pin !== undefined && this.config.parent_pin !== null && String(this.config.parent_pin) !== '';
    if (this._pinDirty) {
      // (batch 53) the current PIN typed here counts as a pad's would: wrong ones join the shared count, and the pad's rest holds here too
      // an empty box is not a try; a wrong one is cleared, so a second press of Save is not a second try of the same typo
      if (has) { const r = restEnds(); if (r) return restLine(r, Date.now(), false);
        if (!p.cur) return 'Type the current PIN first.';
        if (p.cur !== String(this.config.parent_pin)) { const until = pinTyped(false); this._pin = { ...p, cur: '' }; return until ? restLine(until, Date.now(), false) : 'That is not the current PIN.'; }
        pinTyped(true); }
      if (!isPin(p.next)) return 'A PIN is 4 to 8 digits.';
      if (weakPin(p.next)) return WEAK_PIN; // (batch 53, R-022) refused as a new PIN only: one already saved is never refused
      if (p.next !== p.again) return 'The two new PINs are not the same.';
      next.parent_pin = p.next;
    }
    const errs = draftErrors(next, this.hass?.states, this.config); if (errs.length) { const e = errs.find((x) => x.pane === this._pane) ?? errs[0]; return e.pane === this._pane ? e.msg : `${e.msg} (Fix this under ${PANES.find((x) => x.id === e.pane)?.name ?? 'Advanced'}.)`; }
    return next;
  }
  /** The PIN section's own settings: the PIN, the minutes unlocked, the moving keys, the PIN for medicine and for Ask after bedtime. */
  private static _pinKeys = (c: Cfg): unknown[] => [String(c.parent_pin ?? ''), c.pin_minutes ?? 5, c.pin_shuffle !== false, c.meds_pin !== false, c.chat?.pin_after_bedtime !== false];
  private _gating = false;
  /** A write that changes the PIN section asks for the PIN as it stands, every time, whichever button or section it comes from (the strict
   *  pad: the unlock window does not pass it, and its PIN opens none). Resolves false if the pad is cancelled. A new PIN typed with the right
   *  Current PIN is not asked for twice. */
  private _pinGate(from: Cfg, next: Cfg, typed = false): Promise<boolean> {
    const a = FhSettings._pinKeys(from), b = FhSettings._pinKeys(next), moved = a.map((x, i) => x !== b[i]);
    const pins = moved.some(Boolean) && !(typed && moved.every((m, i) => !m || i === 0));
    if (!from.parent_pin || (!pins && !FhSettings._medsMoved(from, next))) return Promise.resolve(true);
    return this._strict(!pins ? 'Change the daily medicines?' : FhSettings._medsMoved(from, next) ? 'Change the PIN settings and medicines?' : 'Change the PIN settings?');
  }
  /** (batch 23) A write that removes a daily medicine, or moves its time or changes whose it is, asks the strict pad too: the chip, the row
   *  and the digest's line would otherwise go without a word to anybody. Retyping its name does not ask. */
  private static _medsMoved(from: Cfg, next: Cfg): boolean {
    // whose it is, by the child's place in the list: renaming a child rewrites the name on his medicine, and is not a change of child
    const after = new Map((next.meds ?? []).map((m) => [m.id, m]));
    const kid = (c: Cfg, who: string | undefined): string => { const i = (c.kids ?? []).findIndex((k) => k.name === who); return i < 0 ? `name:${who ?? ''}` : `kid:${i}`; };
    return (from.meds ?? []).some((m) => { const n = after.get(m.id); return !n || hm(n.time) !== hm(m.time) || kid(next, n.who) !== kid(from, m.who); });
  }
  /** Asks the card for its strict pad over Settings: true once the right PIN is typed, false if the pad is cancelled. */
  private _strict(reason: string): Promise<boolean> {
    if (!this.config.parent_pin) return Promise.resolve(true);
    if (this._gating) return Promise.resolve(false); // one pad at a time
    this._gating = true;
    return new Promise<boolean>((res) => this.dispatchEvent(new CustomEvent('pin', { detail: { reason, sheet: 'settings', strict: true, run: () => res(true), cancel: () => res(false) } })))
      .finally(() => { this._gating = false; });
  }
  private async _save(then?: () => void): Promise<void> {
    if (this._busy || this._ro || !this.hass || this._gating) return;
    const next = this._next();
    if (typeof next === 'string') { this._err = next; this._ask = null; sfx('error'); return; }
    const from = this.config, what = PANES.find((p) => p.id === this._pane)?.name ?? 'Settings';
    if (!(await this._pinGate(from, next, this._pinDirty))) return; // cancelled: the draft stays, unsaved, on its section
    if (this._busy) return;
    this._busy = 'save'; this._err = '';
    try {
      await saveCard(this.hass, from, next, what);
      this._adopt(from, next);
      sfx('set'); this._say(`Saved: ${what}.`, { undo: { back: from, from: next } });
      this._ask = null; then?.();
    } catch (e) { this._ask = null; this._failed(e, 'Nothing was saved. Your changes are still here.'); }
    this._busy = '';
  }
  private _failed(e: unknown, tail: string): void {
    if (e instanceof StaleError) { this._access = { ...(this._access ?? { ok: true }), latest: e.latest }; this._err = 'This card was changed on another screen, so nothing was saved here.'; }
    else if (e instanceof Error && /^Family Hub: /.test(e.message)) this._err = `That cannot be saved: ${e.message.replace(/^Family Hub: /, '')}. ${tail}`; // the card's own rules refused it (an earlier version made before them, say)
    else this._err = e instanceof SlowError ? `${SLOW_SAY} ${tail}` : `That did not save: Home Assistant did not answer. ${tail}`;
    sfx('error');
  }
  /** The running card takes the new configuration at once; this screen's own choices of look and sound follow what was just set. */
  private _adopt(from: Cfg, next: Cfg): void {
    try {
      const ls = localStorage;
      if (from.look !== next.look) { if (next.look) ls.setItem(LOOK_KEY, next.look); else ls.removeItem(LOOK_KEY); }
      if (from.theme !== next.theme) { if (next.theme) ls.setItem('family-hub-theme', next.theme); else ls.removeItem('family-hub-theme'); }
      if (from.sounds !== next.sounds) ls.removeItem('family-hub-sounds');
      const key = (n: string): string => `family-hub-kid-${n.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
      (next.kids ?? []).forEach((k, i) => { const was = (from.kids ?? [])[i]; if (!was) return;
        const saved = JSON.parse(ls.getItem(key(was.name)) || '{}') as Record<string, unknown>;
        for (const [cfg, pref] of [['look_id', 'look'], ['font', 'font'], ['calm', 'calm'], ['sound_level', 'sound'], ['focus', 'focus']] as const) if (was[cfg] !== k[cfg]) delete saved[pref];
        if (was.name !== k.name) ls.removeItem(key(was.name));
        if (Object.keys(saved).length) ls.setItem(key(k.name), JSON.stringify(saved)); else ls.removeItem(key(k.name)); });
    } catch { /* storage unavailable */ }
    this._draft = clone(next); this._from = next; this._pin = { cur: '', next: '', again: '' }; this._hist = history(); this._sure = '';
    this._access = { ...(this._access ?? { ok: true }), latest: undefined, previous: { t: new Date().toISOString(), what: 'Kept in the dashboard', config: noPin(from), from: 'dashboard' } };
    wantPane(this._pane); resumeSoon();
    this.dispatchEvent(new CustomEvent('fh-config', { detail: next, bubbles: true, composed: true }));
    // the evening digest is an automation written from these settings: a save that changes what it would say rewrites it
    if (JSON.stringify(haDigest(from)) !== JSON.stringify(haDigest(next))) void this._digestSync(next, true);
    if (JSON.stringify(haApprove(from)) !== JSON.stringify(haApprove(next))) void this._approveSync(next, true);
    // the spoken cues are an automation too: a save that changes who is spoken to, where or when rewrites it (or switches it off)
    if (JSON.stringify(haCues(from)) !== JSON.stringify(haCues(next))) void this._cuesSync(next, true);
    // so is end-of-term points into the jar (term.ts): off unless a rate is set
    if (JSON.stringify(haTerm(from)) !== JSON.stringify(haTerm(next))) void this._termSync(next, true);
    // and the nightly artwork (nightly.ts), which reads the private words and the calendars' words (batch 3): a save that changes what it would say
    // rewrites it, only if it is there, and never switches it on or off
    { const H = mediaHass() ?? this.hass; if (H && nightlyEntity(H) && !nightlyMissing(H, next) && JSON.stringify(nightlyAutomation(H, from)) !== JSON.stringify(nightlyAutomation(H, next))) void this._nightSync(next); }
  }
  /** Rewrites the nightly artwork's automation after a save. Whether it is on is left as it was: if Home Assistant brings it back on, it is switched off again. */
  private async _nightSync(cfg: Cfg): Promise<void> {
    const H = mediaHass() ?? this.hass, ent = nightlyEntity(H);
    if (!this.hass || !H || !ent) return;
    const wasOff = H.states[ent]?.state === 'off';
    try {
      const body = stamped(nightlyAutomation(H, cfg)); await this.hass.callApi('POST', `config/automation/config/${NIGHTLY_ID}`, body); this._ntHeld = body;
      if (wasOff) { await new Promise((r) => window.setTimeout(r, 1500)); const now = mediaHass() ?? this.hass, e2 = nightlyEntity(now); if (e2 && now.states[e2]?.state === 'on') await this.hass.callService('automation', 'turn_off', { stop_actions: false }, { entity_id: e2 }); }
    } catch { this._say('Saved, but Home Assistant would not rewrite the nightly artwork: Artwork says so until it is written.', { bad: true }); }
  }
  /* ---------------- end of term (term.ts): a status line and its "Update it", as the other cards have (batch 25) ---------------- */
  private _tmHeld: Record<string, unknown> | null | undefined; private _tmBusy = false;
  private async _termLoad(): Promise<void> {
    if (!this.hass) return;
    try { this._tmHeld = await this.hass.callApi<Record<string, unknown>>('GET', `config/automation/config/${TERM_ID}`) ?? null; } catch { this._tmHeld = null; }
    this._tick++;
  }
  private async _termSync(cfg: Cfg, quiet = false): Promise<void> {
    if (!this.hass || this._tmBusy) return; this._tmBusy = true; this._tick++;
    try {
      const did = await syncTerm(mediaHass() ?? this.hass, cfg);
      this._tmHeld = haTerm(cfg);
      if (!quiet) this._say(did === 'made' ? 'Set up. It runs at 4 pm on the last day of a term.' : did === 'updated' ? 'End of term has been updated.' : did === 'off' ? 'End of term is switched off.' : 'Switch it on first.');
    } catch { this._say(quiet ? 'Saved, but Home Assistant would not set up the end-of-term change: Rewards says so until it is written.' : 'Home Assistant would not set up the end-of-term change. It needs an administrator.', { bad: true }); }
    finally { this._tmBusy = false; this._tick++; }
  }
  /** How the end-of-term automation stands, once a rate is saved: the same line and button the spoken cues have. */
  private _termStat(): TemplateResult | typeof nothing {
    const H = mediaHass() ?? this.hass, ent = termEntity(H), want = haTerm(this.config);
    if (!want || this._dirty) return nothing;
    if (this._tmHeld === undefined && ent) { this._tmHeld = null; void this._termLoad(); }
    const on = !!ent && H?.states[ent]?.state === 'on', stale = !!ent && !!this._tmHeld && !sameAuto(this._tmHeld, want);
    const btn = html`<button class="pill tap" data-act="term-sync" ?disabled=${this._tmBusy} @click=${() => void this._termSync(this.config)}>${ent ? 'Update it' : 'Set it up'}</button>`;
    return html`<div class="srow sstat" data-card="term" data-stat=${!ent || stale ? 'warn' : on ? 'ok' : 'off'}><i class="sdotk" aria-hidden="true"></i><span class="slabel" data-term="state">${!ent ? 'Not set up in Home Assistant yet.' : !on ? 'Switched off in Home Assistant.' : stale ? `On, but t${CHANGED.slice(1)}` : 'On.'}</span>
      <span class="sctl">${!ent || !on || stale ? btn : nothing}</span></div>`;
  }
  /* ---------------- the nightly artwork's copy (batch 25): its status line shows only when it is no longer what the card would write ---------------- */
  private _ntHeld: Record<string, unknown> | null | undefined;
  private async _nightLoad(): Promise<void> {
    if (!this.hass) return;
    try { this._ntHeld = await this.hass.callApi<Record<string, unknown>>('GET', `config/automation/config/${NIGHTLY_ID}`) ?? null; } catch { this._ntHeld = null; }
    this._tick++;
  }
  private _nightStat(ent: string): TemplateResult | typeof nothing {
    if (this._dirty) return nothing;
    if (this._ntHeld === undefined) { this._ntHeld = null; void this._nightLoad(); }
    const held = this._ntHeld, H = mediaHass() ?? this.hass;
    if (!held || sameAuto(held, nightlyAutomation(H, this.config, pinsOf(held)))) return nothing;
    return html`<div data-card="nightly">${this._stat('warn', CHANGED, '', html`<button class="pill tap" data-act="night-update" ?disabled=${!!this._libBusy || !!nightlyMissing(this.hass, this.config)} @click=${() => void this._setUpNightly(ent)}>Update it</button>`)}</div>`;
  }
  /* ---------------- spoken cues (cues.ts) ---------------- */
  /** what Home Assistant holds for the cues: undefined before asking, null when it has none or will not say */
  private _cuHeld: Record<string, unknown> | null | undefined; private _cuBusy = false;
  private async _cuesLoad(): Promise<void> {
    if (!this.hass) return;
    try { this._cuHeld = await this.hass.callApi<Record<string, unknown>>('GET', `config/automation/config/${CUES_ID}`) ?? null; } catch { this._cuHeld = null; }
    this._tick++;
  }
  private async _cuesSync(cfg: Cfg, quiet = false): Promise<void> {
    if (!this.hass || this._cuBusy) return; this._cuBusy = true; this._tick++;
    try {
      const did = await syncCues(mediaHass() ?? this.hass, cfg);
      this._cuHeld = haCues(cfg);
      // (a line the voice has never said is not ready when a speaker asks for it: make each one now)
      const cold = did === 'made' || did === 'updated' ? await warmCues(cfg) : [];
      if (cold.length) { this._say('Saved, but the house voice could not make the cue lines just now (its daily allowance, or the voice service). The first cue may be silent; it will be made the next time this screen loads.', { bad: true }); return; }
      if (!quiet) this._say(did === 'made' ? 'Set up. The next cue is spoken at its time.' : did === 'updated' ? 'The spoken cues have been updated.' : did === 'off' ? 'The spoken cues are switched off.' : 'Switch a child’s cues on first.');
    } catch { this._say(quiet ? 'Saved, but Home Assistant would not set up the spoken cues. Under Children, press “Set it up”.' : 'Home Assistant would not set up the spoken cues. It needs an administrator.', { bad: true }); }
    finally { this._cuBusy = false; this._tick++; }
  }
  /** One child's cues: off until switched on, on his own speaker only. */
  private _cuesCard(k: KidConfig, i: number): TemplateResult {
    const d = this._draft, H = mediaHass() ?? this.hass, c = k.cues ?? {}, own = ownRoom(d, k), choices = ownSpeakers(d, k, H);
    const set = (fn: (x: NonNullable<KidConfig['cues']>) => void): void => this._edit((x) => { const kk = x.kids![i]; kk.cues = kk.cues ?? {}; fn(kk.cues); });
    const nameOf = (e: string): string => String(H?.states[e]?.attributes.friendly_name ?? e.split('.')[1]);
    const ent = cuesEntity(H), saved = this.config.kids?.[i]?.cues?.on === true, want = haCues(this.config);
    if (this._cuHeld === undefined && ent) { this._cuHeld = null; void this._cuesLoad(); }
    const lv = k.leave_by ?? d.morning?.leave_by ?? '08:15', [lh, lm] = lv.split(':').map(Number), lmin = lh * 60 + lm - CUE_LEAVE, bed = (k.bedtime ?? '20:00').split(':').map(Number), wmin = bed[0] * 60 + bed[1] - 60;
    const hhmm = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const block = c.on ? cueBlock(d, k) : '';
    return html`<div class="scard" data-card="cues"><h3>${icon('megaphone', 20)}Spoken cues${own ? html` <span class="muted">on ${k.name}’s own speaker</span>` : nothing}</h3>
      ${!own ? html`<span class="shint" data-cue="none">${k.name} has no room of his own on the Music map, so there are no spoken cues for him: a cue is only ever spoken on a child’s own speaker, never in a shared room.</span>` : html`
        ${this._row('Say them aloud', 'A short line in the house voice at the key moments, so he needn’t come to the panel.', this._sw('Spoken cues', c.on === true, () => set((x) => { if (x.on) delete x.on; else { x.on = true; if (!x.speaker || !choices.includes(x.speaker)) x.speaker = choices[0]; } })))}
        ${c.on ? html`
          ${choices.length > 1 ? this._row('Speaker', 'This speaker has more than one name in Home Assistant. Choose the one announcements use.', html`<div class="schips" role="group" aria-label="Speaker">${choices.map((e) => html`<button class="tap" data-spk=${e} aria-pressed=${String(c.speaker === e)} @click=${() => set((x) => { x.speaker = e; })}>${nameOf(e)}${choices.filter((o) => nameOf(o) === nameOf(e)).length > 1 ? html` <span class="muted">${e.split('.')[1]}</span>` : nothing}</button>`)}</div>`) : nothing}
          ${this._row('When the school morning starts', `“Good morning, ${k.name}. Time to start your morning jobs.” At ${t12(d.morning?.start ?? '06:30')} on a school day.`, this._sw('Morning start', c.morning !== false, () => set((x) => { if (x.morning === false) delete x.morning; else x.morning = false; })))}
          ${this._row(`${CUE_LEAVE} minutes before leaving`, `“${k.name}, ten minutes until it is time to leave.” At ${t12(hhmm(lmin))} on a school day.`, this._sw('Before leaving', c.leave !== false, () => set((x) => { if (x.leave === false) delete x.leave; else x.leave = false; })))}
          ${this._row('When wind-down starts', `“${k.name}, it is wind-down time. One hour until bed.” At ${t12(hhmm(wmin))}, later on Friday and Saturday.`, this._sw('Wind-down start', c.wind !== false, () => set((x) => { if (x.wind === false) delete x.wind; else x.wind = false; })))}
          ${block ? html`<span class="shint" data-cue="block" style="color:var(--warn, #b45309)">${block}</span>` : nothing}` : nothing}
        <span class="shint">Only on ${own ? nameOf(c.speaker && choices.includes(c.speaker) ? c.speaker : choices[0] ?? own) : 'his own speaker'}, never in a shared room and never after his bedtime. Nothing is said while that speaker is playing. Each cue counts towards the house voice’s daily allowance. “Start with me” on his page needs none of this: it is always there.</span>
        ${saved && !block ? html`<div class="srow sstat" data-stat=${!ent ? 'warn' : H?.states[ent]?.state !== 'on' ? 'off' : this._cuHeld && !sameCues(this._cuHeld, want) ? 'warn' : 'ok'}><i class="sdotk" aria-hidden="true"></i><span class="slabel" data-cue="state">${!ent ? 'Not set up in Home Assistant yet.' : H?.states[ent]?.state !== 'on' ? 'Switched off in Home Assistant.' : this._cuHeld && !sameCues(this._cuHeld, want) ? `On, but t${CHANGED.slice(1)}` : 'On.'}</span>
          <span class="sctl">${!ent || H?.states[ent]?.state !== 'on' || (this._cuHeld && !sameCues(this._cuHeld, want)) ? html`<button class="pill tap" data-act="cu-sync" ?disabled=${this._cuBusy} @click=${() => void this._cuesSync(this.config)}>${ent ? 'Update it' : 'Set it up'}</button>` : nothing}</span></div>` : nothing}`}
    </div>`;
  }
  /* ---------------- the evening digest (digest.ts) ---------------- */
  /** what Home Assistant holds for the digest: undefined before asking, null when it has none or will not say */
  private _dgHeld: Record<string, unknown> | null | undefined; private _dgBusy = '';
  private async _digestLoad(): Promise<void> {
    if (!this.hass) return;
    try { this._dgHeld = await this.hass.callApi<Record<string, unknown>>('GET', `config/automation/config/${DIGEST_ID}`) ?? null; } catch { this._dgHeld = null; }
    this._tick++;
  }
  /** Write the digest's automation from a saved configuration. After a save it is quiet unless it fails. */
  private async _digestSync(cfg: Cfg, quiet = false): Promise<void> {
    if (!this.hass || this._dgBusy) return; this._dgBusy = 'sync'; this._tick++;
    try {
      const did = await syncDigest(mediaHass() ?? this.hass, cfg);
      this._dgHeld = haDigest(cfg);
      if (!quiet) this._say(did === 'made' ? `Set up. The first one comes at ${timeWords(cfg.digest?.time)}.` : did === 'updated' ? 'The evening digest has been updated.' : did === 'off' ? 'The evening digest is switched off.' : 'Choose a phone first.');
    } catch { this._say(quiet ? 'Saved, but Home Assistant would not take the evening digest. Under Phones and alerts, press “Set it up”.' : 'Home Assistant would not save the evening digest. It needs an administrator.', { bad: true }); }
    finally { this._dgBusy = ''; this._tick++; }
  }
  private async _digestNow(ent: string): Promise<void> {
    if (!this.hass || this._dgBusy) return; this._dgBusy = 'now'; this._tick++;
    try { await inTime(this.hass.callService('automation', 'trigger', { skip_condition: true }, { entity_id: ent })); this._say('Sent. It should be on the phone in a few seconds.'); }
    catch { this._say('Home Assistant did not send it. Try again.', { bad: true }); }
    finally { this._dgBusy = ''; this._tick++; }
  }
  /* ---------------- approve from a phone (approve.ts) ---------------- */
  private _apHeld: Record<string, unknown> | null | undefined; private _apBusy = false;
  private async _approveLoad(): Promise<void> {
    if (!this.hass) return;
    try { this._apHeld = await this.hass.callApi<Record<string, unknown>>('GET', `config/automation/config/${APPROVE_ID}`) ?? null; } catch { this._apHeld = null; }
    this._tick++;
  }
  private async _approveSync(cfg: Cfg, quiet = false): Promise<void> {
    if (!this.hass || this._apBusy) return; this._apBusy = true; this._tick++;
    try {
      const did = await syncApprove(mediaHass() ?? this.hass, cfg);
      this._apHeld = haApprove(cfg);
      if (!quiet) this._say(did === 'made' ? 'Set up. The next big reward a child asks for comes to the phone.' : did === 'updated' ? 'Approving from a phone has been updated.' : did === 'off' ? 'Approving from a phone is switched off.' : 'Choose a phone first.');
    } catch { this._say(quiet ? 'Saved, but Home Assistant would not set up approving from a phone. Under Phones and alerts, press “Set it up”.' : 'Home Assistant would not set it up. It needs an administrator.', { bad: true }); }
    finally { this._apBusy = false; this._tick++; }
  }
  private _approveCard(svcs: string[]): TemplateResult {
    const d = this._draft, to = d.approve?.notify ?? [], H = mediaHass() ?? this.hass, S = H?.states ?? {}, ent = approveEntity(H), saved = approveOn(this.config), want = haApprove(this.config);
    if (this._apHeld === undefined && ent) { this._apHeld = null; void this._approveLoad(); }
    const setA = (fn: (g: NonNullable<Cfg['approve']>) => void): void => this._edit((x) => { x.approve = x.approve ?? {}; fn(x.approve); if (!x.approve.notify?.length) delete x.approve.notify; if (!Object.keys(x.approve).length) delete x.approve; });
    const stale = !!ent && !!this._apHeld && !!want && !sameDigest(this._apHeld, want), noList = saved && !S[askList(this.config)];
    return html`<div class="scard" data-card="approve"><h3>${icon('bell', 20)}Approve from a phone</h3>
        <span class="shint">When a child asks for a reward that needs a parent, these phones get Approve and Not yet buttons. The wall’s PIN still works too.</span>
        <span class="label">Phones that are asked</span>
        <div class="spick" role="group" aria-label="Phones that are asked to approve">${[...new Set([...svcs, ...to])].map((id) => html`<button class="tap" data-ap=${id} aria-pressed=${String(to.includes(id))} @click=${() => setA((x) => { const l = x.notify ?? []; x.notify = l.includes(id) ? l.filter((n) => n !== id) : [...l, id]; })}><span class="sbox2" aria-hidden="true">${to.includes(id) ? icon('check', 16) : nothing}</span><span><b>${id.replace(/^notify\.(mobile_app_)?/, '').replace(/_/g, ' ')}</b><small>${svcs.includes(id) ? id : 'Not found in Home Assistant'}</small></span></button>`)}</div>
        <span class="shint" data-ap-who>List only a parent’s own phone. Anyone who can unlock a listed phone can approve. ${to.length ? `${to.length} ${to.length === 1 ? 'phone is' : 'phones are'} listed.` : 'No phone is listed.'}</span>
        ${to.length ? this._row('Jobs that wait for a parent', 'Jobs worth this many points or more wait for a parent’s yes before they count.', this._step('Points from which a job waits for a parent', d.approve?.jobs_from ?? JOBS_FROM, (v) => setA((x) => { if (v === JOBS_FROM) delete x.jobs_from; else x.jobs_from = v; }), { min: 0, max: 100, step: 5, say: (v) => (v ? `${v} points and over` : 'No job waits') })) : nothing}
        ${this._dirty ? (to.length || saved ? html`<span class="shint" data-ap-state="unsaved">Save, and Home Assistant ${to.length ? 'is set up to hear the answer' : 'stops asking'}.</span>` : nothing)
          : !saved ? (ent && S[ent]?.state === 'on' ? this._stat('warn', 'No phone is chosen, but Home Assistant is still listening', '', html`<button class="pill tap" data-act="ap-sync" ?disabled=${this._apBusy} @click=${() => void this._approveSync(this.config)}>Switch it off</button>`) : nothing)
          : !ent || noList ? this._stat('warn', 'Not set up in Home Assistant yet', 'This makes one automation, “Family Hub: approve from a phone”, and one list, “Family Hub asks”.', html`<button class="pill tap" data-act="ap-sync" ?disabled=${this._apBusy} @click=${() => void this._approveSync(this.config)}>Set it up</button>`)
          : this._stat(S[ent].state === 'on' ? (stale ? 'warn' : 'ok') : 'off', S[ent].state === 'on' ? 'On' : 'Switched off in Home Assistant', `${S[ent].attributes.last_triggered ? `Last answered ${new Date(String(S[ent].attributes.last_triggered)).toLocaleString('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.` : 'Nothing answered yet.'}${stale ? ` ${CHANGED}` : ''}`,
              html`${S[ent].state === 'on' ? nothing : html`<button class="pill tap" data-act="ap-on" ?disabled=${this._apBusy} @click=${() => { void Promise.resolve(this.hass?.callService('automation', 'turn_on', {}, { entity_id: ent })).then(() => window.setTimeout(() => this.requestUpdate(), 600)); }}>Switch it on</button>`}
                ${stale ? html`<button class="pill tap" data-act="ap-sync" ?disabled=${this._apBusy} @click=${() => void this._approveSync(this.config)}>Update it</button>` : nothing}`)}
      </div>`;
  }
  private _digestCard(svcs: string[]): TemplateResult {
    const d = this._draft, to = d.digest?.notify ?? [], S = (mediaHass() ?? this.hass)?.states ?? {}, ent = digestEntity(mediaHass() ?? this.hass), saved = digestOn(this.config), want = haDigest(this.config);
    if (this._dgHeld === undefined && ent) { this._dgHeld = null; void this._digestLoad(); }
    const setD = (fn: (g: NonNullable<Cfg['digest']>) => void): void => this._edit((x) => { x.digest = x.digest ?? {}; fn(x.digest); if (!x.digest.notify?.length) delete x.digest.notify; if (!Object.keys(x.digest).length) delete x.digest; });
    const last = ent && S[ent]?.attributes.last_triggered ? new Date(String(S[ent].attributes.last_triggered)).toLocaleString('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '';
    const stale = !!ent && !!this._dgHeld && !!want && !sameDigest(this._dgHeld, want);
    return html`<div class="scard" data-card="digest"><h3>${icon('moon', 20)}The evening digest</h3>
        <span class="shint">One message a night: tomorrow’s events and leaving times, bins, a medicine not recorded, rewards waiting and anything the panel is unsure of.</span>
        <span class="label">Phones it goes to</span>
        <div class="spick" role="group" aria-label="Phones the evening digest goes to">${[...new Set([...svcs, ...to])].map((id) => html`<button class="tap" data-dg=${id} aria-pressed=${String(to.includes(id))} @click=${() => setD((x) => { const l = x.notify ?? []; x.notify = l.includes(id) ? l.filter((n) => n !== id) : [...l, id]; })}><span class="sbox2" aria-hidden="true">${to.includes(id) ? icon('check', 16) : nothing}</span><span><b>${id.replace(/^notify\.(mobile_app_)?/, '').replace(/_/g, ' ')}</b><small>${svcs.includes(id) ? id : 'Not found in Home Assistant'}</small></span></button>`)}</div>
        ${svcs.length || to.length ? nothing : html`<span class="shint">No phones yet: install the Home Assistant app on a phone and sign in, and it appears here.</span>`}
        ${to.length ? this._row('It is sent at', '', this._tm('The evening digest is sent at', () => this._draft.digest?.time, (v) => setD((x) => { if (v === DIGEST_TIME) delete x.time; else x.time = v; }), DIGEST_TIME)) : nothing}
        ${this._dirty ? (to.length || saved ? html`<span class="shint" data-dg-state="unsaved">Save, and Home Assistant ${to.length ? 'is told what to send and when' : 'stops sending it'}.</span>` : nothing)
          : !saved ? (ent && S[ent]?.state === 'on' ? this._stat('warn', 'No phone is chosen, but Home Assistant is still set to send it', '', html`<button class="pill tap" data-act="dg-sync" ?disabled=${!!this._dgBusy} @click=${() => void this._digestSync(this.config)}>Switch it off</button>`) : nothing)
          : !ent ? this._stat('warn', 'Not set up in Home Assistant yet', 'This makes one automation, “Family Hub: evening digest”.', html`<button class="pill tap" data-act="dg-sync" ?disabled=${!!this._dgBusy} @click=${() => void this._digestSync(this.config)}>Set it up</button>`)
          : html`${this._stat(S[ent].state === 'on' ? (stale ? 'warn' : 'ok') : 'off', S[ent].state === 'on' ? `On: every night at ${timeWords(this.config.digest?.time)}` : 'Switched off in Home Assistant', `${last ? `Last sent ${last}.` : 'Not sent yet.'}${stale ? ` ${CHANGED}` : ''}`,
              html`${S[ent].state === 'on' ? nothing : html`<button class="pill tap" data-act="dg-on" ?disabled=${!!this._dgBusy} @click=${() => { void Promise.resolve(this.hass?.callService('automation', 'turn_on', {}, { entity_id: ent })).then(() => window.setTimeout(() => this.requestUpdate(), 600)); }}>Switch it on</button>`}
                ${stale ? html`<button class="pill tap" data-act="dg-sync" ?disabled=${!!this._dgBusy} @click=${() => void this._digestSync(this.config)}>Update it</button>` : nothing}
                <button class="pill tap" data-act="dg-now" ?disabled=${!!this._dgBusy} @click=${() => void this._digestNow(ent)}>${this._dgBusy === 'now' ? 'Sending…' : 'Send one now'}</button>`)}`}
      </div>`;
  }
  private async _put(back: Cfg, said: string, asked?: () => void): Promise<void> {
    if (this._busy || !this.hass || this._gating) return;
    const from = this.config;
    if (!(await this._pinGate(from, back))) return; // cancelled: nothing changes, and the toast's Undo is still there
    if (this._busy) return;
    asked?.();
    this._busy = 'undo';
    try { await saveCard(this.hass, from, back, 'Before an undo'); this._adopt(from, back); this._say(said); }
    catch (e) { this._failed(e, 'Nothing was changed.'); this._say(this._err, { bad: true }); }
    this._busy = '';
  }
  private _undo(): void { const n = getNote(); if (!n?.undo) return; const { back } = n.undo; void this._put(back, 'Put back as it was.', () => { setNote(null); sfx('undo'); }); }
  /** An earlier version comes back whole, except the PIN: earlier versions are kept without it, so the PIN stays as it is now. */
  private _restore(v: Version): void { const back = { ...clone(v.config), ...(this.config.parent_pin !== undefined ? { parent_pin: this.config.parent_pin } : {}) } as Cfg; this._sure = ''; this._guard(() => void this._put(back, `Restored the version from ${when(v.t)}.`)); }
  private _loadLatest(): void { const l = this._access?.latest; if (!l) return; this._from = null; this._access = { ...this._access!, latest: undefined }; this._err = ''; this._pin = { cur: '', next: '', again: '' }; this.dispatchEvent(new CustomEvent('fh-config', { detail: l, bubbles: true, composed: true })); this._draft = clone(l); this._say('Loaded what the dashboard has now.'); }

  private _keys = (e: KeyboardEvent): void => {
    if (this._gating) return; // the card's PIN pad is up over Settings: its keys (Escape too) are the pad's
    if (!e.ctrlKey && !e.metaKey && !e.altKey) this._awake();
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (this._time) this._time = null; else if (this._kb) { this._kb = ''; } else if (this._ask) this._ask = null; else if (this._job) this._job = null; else this._close();
    } else if (e.key === 'Tab') { // focus stays in Settings while it is open (in the time dial while that is open)
      const root = this._time ? this.renderRoot.querySelector('.sdial') : this.renderRoot;
      const all = [...(root?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [tabindex="0"]') ?? [])].filter((x) => x.offsetParent !== null && !x.closest('.skeys') && !x.closest('fieldset[disabled]'));
      const at = all.indexOf((this.renderRoot as ShadowRoot).activeElement as HTMLElement);
      if (all.length && (at < 0 || (e.shiftKey ? at === 0 : at === all.length - 1))) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
    } else if (e.key === 's' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void this._save(); }
  };

  /* ---------------- the controls every pane is built from ---------------- */

  /** How something written into Home Assistant stands (the digest, approvals, a child's cues): a band with a mark, the words, and what can be done */
  private _stat(kind: 'ok' | 'warn' | 'off', label: string, hint: string, ctl: TemplateResult | typeof nothing): TemplateResult {
    return html`<div class="srow sstat" data-stat=${kind}><i class="sdotk" aria-hidden="true"></i><span class="slabel">${label}${hint ? html`<span>${hint}</span>` : nothing}</span><span class="sctl">${ctl}</span></div>`;
  }
  private _row(label: string, hint: string, ctl: TemplateResult | typeof nothing, wide = false): TemplateResult {
    return html`<div class="srow ${wide ? 'wide' : ''}"><span class="slabel">${label}${hint ? html`<span>${hint}</span>` : nothing}</span><span class="sctl">${ctl}</span></div>`;
  }
  private _txt(id: string, label: string, value: string, set: (v: string) => void, o: { ph?: string; cls?: string; digits?: boolean; secret?: boolean; bad?: boolean; max?: number; pic?: boolean } = {}): TemplateResult {
    this._fields.set(id, { get: () => value, set, digits: o.digits });
    const osk = this._osk;
    return html`<input class="sin ${o.cls ?? ''} ${this._kb === id ? 'on' : ''}" data-f=${id} type=${o.secret ? 'password' : 'text'} autocomplete=${o.secret ? 'new-password' : 'off'} autocapitalize=${o.pic || o.digits ? 'off' : 'sentences'} spellcheck="false" maxlength=${o.max ?? 120}
      inputmode=${osk ? 'none' : o.digits ? 'numeric' : 'text'} aria-label=${label} aria-invalid=${o.bad ? 'true' : 'false'} placeholder=${o.ph ?? ''} .value=${value}
      @focus=${() => { if (osk) { this._kb = id; this._caps = !value.length; } }} @input=${(e: Event) => { const el = e.target as HTMLInputElement; const v = o.digits ? el.value.replace(/\D/g, '') : o.pic ? onePic(el.value) : el.value; if (v !== el.value) el.value = v; set(v); }}>`;
  }
  /** (batch 74) set times when the shared screens rest (meals): a name, a start and an end each; a parent's PIN opens one early on a screen */
  private _restCard(): TemplateResult {
    const times = this._draft.screen_lock?.times ?? [];
    const setT = (fn: (l: NonNullable<NonNullable<Cfg['screen_lock']>['times']>) => void): void => this._edit((x) => { const l = [...(x.screen_lock?.times ?? [])].map((t) => ({ ...t })); fn(l); if (l.length) x.screen_lock = { ...(x.screen_lock ?? {}), times: l }; else delete x.screen_lock; });
    return html`<div class="scard" data-card="rest"><h3>${icon('lock', 20)}Screen rests</h3>
      <span class="shint">At these times the shared screens rest: the children can’t use them, the alert button still works, and a parent opens one with the PIN. A parent can also lock the screen now from More.</span>
      ${times.map((t, n) => this._row(t.name || `Time ${n + 1}`, '', html`<span class="schips">${this._txt(`rest.${n}.name`, 'Name', t.name ?? '', (v) => setT((l) => { if (v) l[n].name = v; else delete l[n].name; }), { ph: 'e.g. Dinner', max: 20 })}
        ${this._tm(`${t.name || 'Rest'} starts`, () => this._draft.screen_lock?.times?.[n]?.start, (v) => setT((l) => { l[n].start = v; }), '17:30')}
        ${this._tm(`${t.name || 'Rest'} ends`, () => this._draft.screen_lock?.times?.[n]?.end, (v) => setT((l) => { l[n].end = v; }), '18:15')}
        <button class="pill tap" data-act="rest-remove" aria-label=${`Remove ${t.name || `time ${n + 1}`}`} @click=${() => setT((l) => { l.splice(n, 1); })}>Remove</button></span>`, true))}
      ${times.length < 6 ? html`<button class="pill tap" data-act="rest-add" @click=${() => setT((l) => { l.push({ start: '17:30', end: '18:15', name: 'Dinner' }); })}>Add a time</button>` : nothing}
    </div>`;
  }
  private _tm(title: string, get: () => string | undefined, set: (v: string) => void, fallback = ''): TemplateResult {
    const v = get() ?? fallback;
    return html`<button class="stime tap" aria-haspopup="dialog" aria-label=${`${title}: ${t12(v)}. Change`} aria-invalid=${v && !isTime(v) ? 'true' : 'false'} @click=${() => { this._kb = ''; this._time = { title, get: () => get() ?? fallback, set }; }}>${t12(v)}</button>`;
  }
  private _sw(label: string, on: boolean, flip: () => void): TemplateResult {
    return html`<button class="sswitch tap" role="switch" aria-checked=${String(on)} aria-label=${label} @click=${flip}><i aria-hidden="true"></i></button>`;
  }
  private _seg<T extends string | number | boolean>(label: string, value: T | undefined, opts: [T, string][], set: (v: T) => void): TemplateResult {
    return html`<div class="seg" role="group" aria-label=${label}>${opts.map(([v, n]) => html`<button class="tap" aria-pressed=${String(value === v)} @click=${() => { if (value !== v) set(v); }}>${n}</button>`)}</div>`;
  }
  private _step(label: string, value: number, set: (v: number) => void, o: { min?: number; max?: number; step?: number; unit?: string; say?: (v: number) => string } = {}): TemplateResult {
    const min = o.min ?? 0, max = o.max ?? 999, st = o.step ?? 1, go = (d: number): void => { const v = Math.max(min, Math.min(max, value + d)); if (v !== value) { sfx('step'); set(v); } };
    const text = o.say ? o.say(value) : `${value}${o.unit ? ` ${o.unit}` : ''}`;
    return html`<span class="sstep" role="group" aria-label=${label}><button class="tap" data-hush aria-label=${`${label}: less`} ?disabled=${value <= min} @click=${() => go(-st)}>−</button><output aria-live="polite">${text}</output><button class="tap" data-hush aria-label=${`${label}: more`} ?disabled=${value >= max} @click=${() => go(st)}>+</button></span>`;
  }
  private _range(label: string, value: number, set: (v: number) => void): TemplateResult {
    return html`<span class="srange"><input type="range" min="0" max="100" step="5" aria-label=${label} aria-valuetext=${`${value} per cent`} .value=${String(value)} @input=${(e: Event) => { sfx('slide'); set(Number((e.target as HTMLInputElement).value)); }}><output>${value}%</output></span>`;
  }
  private _del(label: string, run: (e?: Event) => void): TemplateResult { return html`<button class="sico tap bad" aria-label=${label} @click=${run}>${icon('bin', 20)}</button>`; }
  private _move(label: string, i: number, n: number, run: (to: number) => void): TemplateResult {
    return html`<button class="sico tap" aria-label=${`Move ${label} up`} ?disabled=${i === 0} @click=${() => run(i - 1)}><svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="--s:20px"><path d="M6 15l6-6 6 6"></path></svg></button>
      <button class="sico tap" aria-label=${`Move ${label} down`} ?disabled=${i >= n - 1} @click=${() => run(i + 1)}><svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="--s:20px"><path d="M6 9l6 6 6-6"></path></svg></button>`;
  }
  /** A short list of words (names, things to bring): each can be changed or removed, and one more added. */
  private _strs(id: string, what: string, list: string[], set: (l: string[]) => void, ph = ''): TemplateResult {
    return html`${list.map((s, i) => html`<div class="sitem">${this._txt(`${id}.${i}`, `${what} ${i + 1}`, s, (v) => set(list.map((x, j) => (j === i ? v : x))), { cls: 'sgrow' })}${this._del(`Remove ${s || what}`, () => set(list.filter((_, j) => j !== i)))}</div>`)}
      <div><button class="pill tap" @click=${() => { set([...list, '']); this._focusSoon(`${id}.${list.length}`); }}>${icon('plus', 18)}Add ${what}</button></div>`;
  }
  private _focusSoon(id: string): void { void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(`[data-f="${id}"]`)?.focus()); }
  private _kidChips(label: string): TemplateResult {
    const kids = this._draft.kids ?? [];
    return html`<div class="schips" role="group" aria-label=${label}>${kids.map((k, i) => html`<button class="tap" aria-pressed=${String(this._kid === i)} @click=${() => { if (this._kid !== i) this._guardJob(() => { this._kid = i; this._job = null; }); }}><i class="sw6" style="background:${slotVar(k.colour)}" aria-hidden="true"></i>${k.name || `Child ${i + 1}`}</button>`)}</div>`;
  }
  private _name(id: string): string { const s = this.hass?.states[id]; return (s?.attributes.friendly_name as string | undefined) ?? id; }

  /* ---------------- the time dial ---------------- */

  /** A drum a key or a tap has just set: its scroll is the roll to that value, not a choice, until it rests there (backlog 152). A finger on it takes over at once. */
  private _want: Record<string, number> = {};
  private _wantRow(which: 'h' | 'm'): number { const [h, m] = this._hmOf(); return which === 'h' ? HOURS.indexOf(h % 12 || 12) : this._mins(m).indexOf(m); }
  private _pick(which: 'h' | 'm', i: number): void { clearTimeout(this._spin[which]); this._spin[which] = 0; this._want[which] = Date.now(); this._drumTo(which, i); }
  private _rolled(which: 'h' | 'm', el: HTMLElement): void {
    const w = this._want[which];
    if (w) { if (Math.abs(el.scrollTop - this._wantRow(which) * ROW) <= 1 || Date.now() - w > 2000) this._want[which] = 0; if (Date.now() - w <= 2000) return; }
    clearTimeout(this._spin[which]); this._spin[which] = window.setTimeout(() => { this._spin[which] = 0; this._drumTo(which, Math.round(el.scrollTop / ROW)); }, 90);
  }
  private _hmOf(): [number, number] { const v = this._time?.get() ?? ''; const [h, m] = isTime(v) ? v.split(':').map(Number) : [7, 0]; return [h, m]; }
  private _mins(m: number): number[] { const l = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]; return l.includes(m) ? l : [...l, m].sort((a, b) => a - b); }
  private _setTime(h: number, m: number): void { const [h0, m0] = this._hmOf(); if (h === h0 && m === m0) return; sfx('step'); this._time?.set(`${pad(h)}:${pad(m)}`); this.requestUpdate(); }
  private _drumTo(which: 'h' | 'm', i: number): void {
    const [h, m] = this._hmOf(), pm = h >= 12;
    if (which === 'h') { const v = HOURS[Math.max(0, Math.min(11, i))]; this._setTime((v % 12) + (pm ? 12 : 0), m); } else { const l = this._mins(m); this._setTime(h, l[Math.max(0, Math.min(l.length - 1, i))]); }
  }
  private _drum(which: 'h' | 'm'): TemplateResult {
    const [h, m] = this._hmOf(), list = which === 'h' ? HOURS : this._mins(m), v = which === 'h' ? h % 12 || 12 : m, at = list.indexOf(v);
    return html`<div class="drum" data-d=${which} tabindex="0" role="spinbutton" aria-label=${which === 'h' ? 'Hour' : 'Minutes'} aria-valuenow=${v} aria-valuetext=${which === 'h' ? `${v} ${h < 12 ? 'am' : 'pm'}` : `${pad(v)} minutes`} aria-valuemin=${list[0]} aria-valuemax=${list[list.length - 1]}
      @scroll=${(e: Event) => this._rolled(which, e.currentTarget as HTMLElement)} @pointerdown=${() => { this._want[which] = 0; }} @wheel=${() => { this._want[which] = 0; }}
      @keydown=${(e: KeyboardEvent) => { const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : e.key === 'PageUp' ? -3 : e.key === 'PageDown' ? 3 : 0;
        if (d) { e.preventDefault(); this._pick(which, Math.abs(d) === 1 ? (at + d + list.length) % list.length : at + d); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); this._pick(which, e.key === 'Home' ? 0 : list.length - 1); } else if (e.key === 'Enter') { e.preventDefault(); this._time = null; } }}>
      ${list.map((n, i) => html`<i ?data-on=${n === v} @click=${() => this._pick(which, i)}>${which === 'h' ? n : pad(n)}</i>`)}</div>`;
  }
  private _dial(): TemplateResult {
    const t = this._time!, [h, m] = this._hmOf(), pm = h >= 12;
    return html`<div class="sveil" @click=${() => { this._time = null; }}></div>
      <div class="sdial" role="dialog" aria-modal="true" aria-label=${t.title}>
        <h3>${t.title}</h3>
        <div class="sdrow"><div class="drums">${this._drum('h')}<span class="scolon" aria-hidden="true">:</span>${this._drum('m')}</div>
          <div class="sampm" role="group" aria-label="Morning or afternoon"><button class="tap" aria-pressed=${String(!pm)} @click=${() => this._setTime(h % 12, m)}>am</button><button class="tap" aria-pressed=${String(pm)} @click=${() => this._setTime((h % 12) + 12, m)}>pm</button></div></div>
        <button class="lead tap" data-act="time-done" @click=${() => { this._time = null; }}>Done: ${t12(t.get())}</button>
      </div>`;
  }

  /* ---------------- jobs (Home Assistant to-do lists) ---------------- */

  private _listFor = '';
  private _wantLists(): void {
    const k = (this._draft?.kids ?? [])[this._kid], show = k && ((this._pane === 'children' && this._ktab === 'jobs') || this._pane === 'morning');
    const id = show ? kidEntities(this.config.kids?.[this._kid] ?? k).chores : '';
    if (id && id !== this._listFor) { this._listFor = id; void this._loadList(id); } else if (!id) this._listFor = '';
  }
  private async _loadList(id: string): Promise<void> {
    if (!this.hass?.states[id]) { this._lists = { ...this._lists, [id]: 'fail' }; return; }
    try { const r = await inTime(this.hass.callWS<{ items: Chore[] }>({ type: 'todo/item/list', entity_id: id })); this._lists = { ...this._lists, [id]: (r.items ?? []).filter((x) => x && typeof x.summary === 'string') }; }
    catch { this._lists = { ...this._lists, [id]: 'fail' }; }
  }
  private async _jobCall(id: string, run: () => Promise<unknown>, ok: string, undo?: () => Promise<unknown>): Promise<boolean> {
    if (this._busy) return false;
    this._busy = 'job';
    try { await inTime(run()); await this._loadList(id); this._busy = ''; setNote(null); this._say(ok); if (undo) { this._jobUndo = undo; this._jobUndoId = id; } else this._jobUndo = null; return true; }
    catch (e) { this._busy = ''; this._say(e instanceof SlowError ? `${SLOW_SAY} The list was not changed.` : FAIL_SHOW.save, { bad: true }); return false; }
  }
  private _jobUndo: (() => Promise<unknown>) | null = null; private _jobUndoId = '';
  private async _saveJob(): Promise<void> {
    const j = this._job; if (!j || !this.hass) return;
    if (!j.form.name.trim()) { this._say('Give the job a name first.', { bad: true }); return; }
    const it = choreItem(j.form), h = this.hass;
    const ok = await this._jobCall(j.entity, () => j.uid ? h.callService('todo', 'update_item', { item: j.uid, rename: it.summary, description: it.description }, { entity_id: j.entity }) : h.callService('todo', 'add_item', { item: it.summary, description: it.description }, { entity_id: j.entity }), j.uid ? `Changed: ${it.summary}.` : `Added: ${it.summary}.`);
    if (ok) this._job = null;
  }
  private async _removeJob(entity: string, c: Chore): Promise<void> {
    const h = this.hass!;
    const ok = await this._jobCall(entity, () => h.callService('todo', 'remove_item', { item: c.uid }, { entity_id: entity }), `Removed: ${c.summary}.`, () => h.callService('todo', 'add_item', { item: c.summary, description: c.description ?? '' }, { entity_id: entity }));
    if (ok) this._job = null;
  }
  private async _moveJob(entity: string, list: Chore[], i: number, to: number): Promise<void> {
    const h = this.hass!, uid = list[i].uid, order = list.filter((_, j) => j !== i); order.splice(to, 0, list[i]);
    const prev = order[to - 1]?.uid;
    await this._jobCall(entity, () => h.callWS({ type: 'todo/item/move', entity_id: entity, uid, ...(prev ? { previous_uid: prev } : {}) }), 'Moved.');
  }
  /** (batch 78, the owner's ask) per child and per section, which ticks that earn wait for a parent's yes (`sign_off` as `{ routine,
   *  practice, jobs }`, written only when a switch is changed; all off leaves none, the old `big`). Big jobs always wait. */
  private _signOffCard(k: KidConfig, set: (fn: (k: KidConfig) => void) => void): TemplateResult {
    const from = this._draft.approve?.jobs_from ?? JOBS_FROM, s = signOffSet(k.sign_off), all = s.routine && s.practice && s.jobs;
    const put = (p: Partial<SignOffSet>): void => set((x) => { const n = { ...signOffSet(x.sign_off), ...p }; if (!n.routine && !n.practice && !n.jobs) delete x.sign_off; else x.sign_off = n; });
    return html`<div class="scard" data-card="signoff"><h3>Ticks that wait for a parent <span class="muted">the tick and its points come with a yes</span></h3>
      ${this._row('Everything that earns', 'Every routine step worth points, every practice and every family job.', this._sw('Everything that earns', all, () => put({ routine: !all, practice: !all, jobs: !all })))}
      ${this._row('Routines', 'Routine steps worth points.', this._sw('Routines', s.routine, () => put({ routine: !s.routine })))}
      ${this._row('Practice', 'Every practice (each adds to his growing count), ticked by hand or when its timer ends.', this._sw('Practice', s.practice, () => put({ practice: !s.practice })))}
      ${this._row('Family jobs', 'Every family job (each adds a marble to the jar).', this._sw('Family jobs', s.jobs, () => put({ jobs: !s.jobs })))}
      <span class="shint" data-bigjobs>A tick that waits asks a parent’s phone; with no phone set up, the switches above wait for the PIN here. ${from > 0 ? `Big jobs (worth ${from} points or more, set under Phones and alerts) also wait while a phone is set up.` : 'Big jobs: none, as set under Phones and alerts.'} A job’s own “Waits for a parent” choice wins over all of these.</span>
    </div>`;
  }
  /** The job list of the child being edited. `only` keeps it to the morning routine, exactly what the Out the door board shows (the Mornings pane). */
  private _jobs(k: KidConfig, only?: 'am'): TemplateResult {
    const entity = kidEntities(this.config.kids?.[this._kid] ?? k).chores, raw = this._lists[entity], st = this.hass?.states[entity];
    if (raw === 'fail') return html`<div class="snote ro" role="note"><span><b>${k.name}’s job list could not be read.</b> Home Assistant has ${st ? 'not answered for' : 'no to-do list called'} <code>${entity}</code>. ${st ? 'Try again in a moment.' : 'In Home Assistant: make a to-do list with that name (Settings, Devices and services, Helpers, To-do list), then come back.'}</span></div>`;
    if (!raw) return html`<span class="shint" role="status">Reading ${k.name}’s list…</span>`;
    const list = raw as Chore[], feats = Number(st?.attributes.supported_features ?? 0), canMove = (feats & 8) === 8, ro = this._ro, phone = getShape() === 'phone';
    const SLOTS: [ChoreForm['slot'], string][] = [['am', 'Morning'], ['after', 'After school'], ['bed', 'Bedtime'], ['any', 'Any time']], LANE: Record<string, string> = { routine: 'Routine', job: 'Job', grow: 'Practice' };
    const onBoard = (f: ChoreForm): boolean => f.lane === 'routine' && f.slot === 'am';
    const items = list.map((c, i) => ({ c, i, f: choreForm(c) })), shown = only ? items.filter((x) => onBoard(x.f)) : items;
    // the list is shown a part of the day at a time, so a job moves among the jobs it is shown with: moving past the end of its part would change nothing on screen
    const groups = only ? [shown] : SLOTS.map(([s]) => shown.filter((x) => x.f.slot === s));
    const placeOf = (uid: string): { g: typeof shown; at: number } => { for (const g of groups) { const at = g.findIndex((x) => x.c.uid === uid); if (at >= 0) return { g, at }; } return { g: [], at: -1 }; };
    const moveTo = (uid: string, to: number): void => { const { g, at } = placeOf(uid), x = g[at], y = g[to]; if (x && y) void this._moveJob(entity, list, x.i, y.i); };
    const form = (j: JobEdit): TemplateResult => { const f = j.form, set = (p: Partial<ChoreForm>): void => { this._job = { ...j, form: { ...f, ...p } }; };
      const kindSay = f.lane === 'routine' ? 'A step in his day, like brushing teeth. Points are optional.' : f.lane === 'job' ? 'Earns points and a marble in the jar.' : 'Earns its points and a growth mark, never a marble.';
      // (batch 70) the day rule, said plainly
      const WEEK: [number, string][] = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday']];
      const ruleSay = f.rule === 'school' ? 'Only on school days: not at weekends, in the holidays or on public holidays.' : f.rule === 'days' ? `Only on ${WEEK.filter(([n]) => f.days.includes(n)).map(([, w]) => w).join(', ').replace(/, ([^,]*)$/, ' and $1')}${f.term ? ', and only on school days: not in the holidays or on public holidays' : ''}.` : f.rule === 'weekly' ? `Once a week: shows from ${WEEK.find(([n]) => n === f.from)?.[1]} until it is done, then again from the next Monday.${f.pts ? '' : ' Give it points: the week counts it done only once it has paid.'}` : '';
      const whenSay = f.slot !== 'am' ? '' : onBoard(f) ? 'Also shows on the morning board.' : 'Shows on his page, not on the morning board: only routines go there.';
      const place = j.uid ? placeOf(j.uid) : null;
      return html`<div class="sform" role="group" aria-label=${j.uid ? `Change ${f.name}` : 'New job'}>
        ${this._row('Name', '', html`${this._txt('job.pic', 'Picture (an emoji)', f.pic, (v) => set({ pic: v }), { cls: 'pic', ph: '🙂', pic: true, max: 16 })}${this._txt('job.name', 'Job name', f.name, (v) => set({ name: v }), { ph: only ? 'e.g. Shoes on' : 'e.g. Feed the fish' })}`, true)}
        ${only ? nothing : this._row('Kind', kindSay, this._seg('Kind', f.lane, [['routine', 'Routine'], ['job', 'Job'], ['grow', 'Practice']], (v) => set({ lane: v })))}
        ${only ? nothing : this._row('When', whenSay, this._seg('When', f.slot, SLOTS, (v) => set({ slot: v })))}
        ${only ? nothing : this._row('Which days', ruleSay, html`${this._seg('Which days', f.rule, [['every', 'Every day'], ['school', 'School days'], ['days', 'On these days'], ['weekly', 'Once a week, from …']], (v) => set({ rule: v, days: v === 'days' && !f.days.length ? [1] : f.days }))}
          ${f.rule === 'days' ? html`<div class="seg" role="group" aria-label="On these days" data-days>${WEEK.map(([n, w]) => html`<button class="tap" aria-pressed=${String(f.days.includes(n))} aria-label=${w} @click=${() => { const d = f.days.includes(n) ? f.days.filter((x) => x !== n) : [...f.days, n].sort(byWeek); if (d.length) set({ days: d }); }}>${w.slice(0, 3)}</button>`)}</div>
            <div class="seg" role="group" aria-label="In the holidays too?" data-term><button class="tap" aria-pressed=${String(!f.term)} @click=${() => set({ term: false })}>All year</button><button class="tap" aria-pressed=${String(!!f.term)} @click=${() => set({ term: true })}>Not in the holidays</button></div>` : nothing}
          ${f.rule === 'weekly' ? html`<div data-from>${this._seg('Once a week, from', f.from, WEEK.map(([n, w]) => [n, w.slice(0, 3)] as [number, string]), (v) => set({ from: v }))}</div>` : nothing}`)}
        ${only || f.lane === 'routine' ? nothing : this._row('Before the routine', 'On: it never waits for his routine, for a job at a set time, like setting the table. Off: it waits while “Routine first” is on.', this._sw('Before the routine', f.open, () => set({ open: !f.open })))}
        ${this._row('Waits for a parent', f.ask === 'always' ? 'Every tick of it waits for a parent’s yes, worth points or not.' : f.ask === 'never' ? `${k.name} can tick it and earn without a yes${f.lane !== 'grow' && f.pts >= jobsFrom(this._draft.approve) ? ', though it is a big job' : ''}.` : `As ${k.name}’s “Ticks that wait for a parent”, and big jobs.`, this._seg('Waits for a parent', f.ask, [['auto', 'As his setting'], ['always', 'Always'], ['never', 'Never']], (v) => set({ ask: v })))}
        ${this._row('Points', only ? 'Optional: most morning steps have none.' : '', this._step('Points', f.pts, (v) => set({ pts: v }), { max: 500, step: 5 }))}
        ${this._row('Timer', 'A timed job shows a start button.', this._step('Timer minutes', f.minutes, (v) => set({ minutes: v, song: v ? f.song : false }), { max: 120, step: 5, say: (v) => (v ? `${v} min` : 'None') }))}
        ${f.minutes ? this._row('Music while the timer runs', 'The music stops when time is up.', this._sw('Music while the timer runs', f.song, () => set({ song: !f.song }))) : nothing}
        ${j.uid && canMove && phone && place && place.at >= 0 ? html`<div class="sbtns" style="justify-content:flex-start"><button class="pill tap" ?disabled=${place.at <= 0 || !!this._busy} @click=${() => moveTo(j.uid!, place.at - 1)}>Move up</button><button class="pill tap" ?disabled=${place.at >= place.g.length - 1 || !!this._busy} @click=${() => moveTo(j.uid!, place.at + 1)}>Move down</button></div>` : nothing}
        <div class="sbtns">${j.uid ? html`<button class="pill tap danger" data-act="job-remove" ?disabled=${!!this._busy} @click=${() => { const c = list.find((x) => x.uid === j.uid); if (c) void this._removeJob(entity, c); }}>${icon('bin', 18)}Remove</button>` : nothing}
          <span style="flex:1"></span><button class="pill tap" data-act="job-cancel" @click=${() => { this._job = null; }}>Cancel</button>
          <button class="pill tap primary" data-act="job-save" ?data-busy=${this._busy === 'job'} ?disabled=${!!this._busy} @click=${() => void this._saveJob()}>${j.uid ? 'Save this job' : only ? 'Add this step' : 'Add this job'}</button></div></div>`; };
    const rowOf = (x: (typeof shown)[number], at: number, g: typeof shown): TemplateResult => { const { c, f } = x;
      if (this._job?.uid === c.uid && this._job.entity === entity) return form(this._job);
      return html`<div class="sitem" style="border:0;padding:0"><button class="sjob tap sgrow" ?disabled=${ro} aria-label=${`Change ${f.name}`} @click=${() => this._guardJob(() => { this._job = { entity, uid: c.uid, form: f, was: f }; })}>
        <span class="spic" aria-hidden="true">${f.pic || picFor(f.name)}</span><span class="sname sgrow">${f.name}</span>${f.pic ? nothing : html`<span class="stag" data-guess>Picture: a guess</span>`}
        ${f.minutes ? html`<span class="stag">${f.minutes} min${f.song ? ' ♪' : ''}</span>` : nothing}${only ? nothing : html`<span class="stag">${LANE[f.lane]}</span>`}${f.rule === 'every' ? nothing : html`<span class="stag" data-rule>${f.rule === 'school' ? 'School days' : f.rule === 'weekly' ? 'Weekly' : [...f.days].sort(byWeek).map((n) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][n]).join(' ') + (f.term ? ' · school days' : '')}</span>`}${f.open && f.lane !== 'routine' && !only ? html`<span class="stag" data-open>Any time</span>` : nothing}${f.ask === 'always' ? html`<span class="stag" data-ask>Asks a parent</span>` : f.ask === 'never' ? html`<span class="stag" data-noask>Never asks</span>` : nothing}${f.pts ? html`<span class="stag">+${f.pts}</span>` : nothing}${ro ? nothing : html`<span class="sgo" aria-hidden="true">${icon('right', 18)}</span>`}</button>
        ${canMove && !ro && !phone ? this._move(f.name, at, g.length, (to) => moveTo(c.uid, to)) : nothing}</div>`; };
    const adding = this._job && this._job.uid === null && this._job.entity === entity ? form(this._job) : nothing;
    const newJob = (): void => { this._job = { entity, uid: null, form: { name: '', lane: only ? 'routine' : 'job', slot: only ?? 'any', pts: only ? 0 : 10, minutes: 0, pic: '', song: false, rule: 'every', days: [], from: 6, open: false, ask: 'auto', rest: '' } }; this._focusSoon('job.name'); };
    return html`<div class="sjobs">
      ${ro ? nothing : html`<span class="shint">${only ? 'These steps show on the morning board, in this order. ' : ''}${shown.length ? `Tap ${only ? 'one' : 'a job'} to change or remove it. ` : ''}Changes here are saved straight away: no need to press Save.</span>`}
      ${this._job?.entity === entity || ro ? nothing : html`<div class="sbtns" style="justify-content:flex-start"><button class="pill tap" data-act="job-add" @click=${newJob}>${icon('plus', 18)}${only ? 'Add a morning step' : 'Add a job or routine'}</button>
        ${this._jobUndo && this._jobUndoId === entity ? html`<button class="pill tap" data-act="job-undo" @click=${() => { const u = this._jobUndo!; this._jobUndo = null; sfx('undo'); void this._jobCall(entity, u, 'Put back.'); }}>Put the removed job back</button>` : nothing}</div>`}
      ${adding}
      ${only ? shown.map((x, at) => rowOf(x, at, shown)) : SLOTS.map(([, n], gi) => { const g = groups[gi]; return g.length ? html`<span class="label">${n}</span>${g.map((x, at) => rowOf(x, at, g))}` : nothing; })}
      ${shown.length ? nothing : html`<span class="shint">${only ? 'No morning steps yet.' : 'Nothing here yet.'}</span>`}</div>`;
  }

  /* ---------------- panes ---------------- */

  private _children(): TemplateResult {
    const d = this._draft, kids = d.kids ?? [], k = kids[this._kid];
    if (!k) return html`<p class="sintro">There are no children on this panel yet. A child needs helpers in Home Assistant (a job list and points), so the first one is added in YAML. See the README.</p>`;
    const i = this._kid, set = (fn: (k: KidConfig) => void): void => this._edit((x) => fn(x.kids![i])), orig = this.config.kids?.[i];
    const renamed = !!orig && orig.name !== k.name;
    const about = html`
      <div class="scard"><h3>About ${k.name || 'this child'}</h3>
        ${this._row('Name', renamed ? `Jobs, points and history stay with the helpers made for ${orig!.name}. Calendars, medicines and bedrooms that name ${orig!.name} are renamed too.` : '', this._txt(`kid.${i}.name`, 'Name', k.name, (v) => this._rename(i, v), { max: 24 }), true)}
        ${this._row('Colour', 'Used for this child everywhere on the panel.', html`<div class="schips" role="group" aria-label="Colour">${([1, 2, 3, 4, 5] as ColourSlot[]).map((c) => html`<button class="tap" aria-pressed=${String(k.colour === c)} aria-label=${`Colour ${c}`} @click=${() => set((x) => { x.colour = c; })}><i class="sw6" style="background:${slotVar(c)};width:24px;height:24px" aria-hidden="true"></i></button>`)}</div>`)}
        ${this._row('Reading', 'Pictures: big pictures, stars and read-aloud, for a child who can’t read yet. Words: his jobs in words, each with a small picture beside it.', this._seg('Reading', k.mode === 'picture' ? 'picture' : 'text', [['picture', 'Pictures'], ['text', 'Words']], (v) => set((x) => { x.mode = v; })))}
        ${(k.mode ?? 'mixed') === 'picture' ? this._row('Points for one star', 'Stars are shown instead of numbers.', this._step('Points for one star', k.star ?? 10, (v) => set((x) => { x.star = v; }), { min: 1, max: 100, step: 1 })) : nothing}
        ${this._row('Character size', 'How tall the character on the page is drawn.', this._seg('Character size', k.age ?? 'mid', [['kid', 'Little'], ['mid', 'Middle'], ['teen', 'Big']], (v) => set((x) => { x.age = v; })))}
      </div>
      <div class="scard"><h3>Bedtime</h3>
        ${this._row('School nights', 'Wind-down starts an hour before; bedroom music stops at bedtime.', this._tm(`${k.name}’s bedtime`, () => this._draft.kids?.[i]?.bedtime, (v) => set((x) => { x.bedtime = v; }), '20:00'))}
        ${this._row('Friday and Saturday nights', 'How much later bedtime is. This is the same for every child.', this._step('Later on Friday and Saturday', d.bedtime_weekend_extra ?? 30, (v) => this._edit((x) => { x.bedtime_weekend_extra = v; }), { max: 120, step: 15, say: (v) => (v ? `+${v} min` : 'Same time') }))}
      </div>
      ${this._cuesCard(k, i)}
      <div class="scard"><h3>${k.name}’s page <span class="muted">what it starts with</span></h3>
        ${this._row('Look', '', html`<div class="schips" role="group" aria-label="Look">${[['', 'Same as the panel'], ...LOOKS.filter((l) => !l.parentsOnly).map((l) => [l.id, l.name])].map(([id, n]) => html`<button class="tap" aria-pressed=${String((k.look_id ?? '') === id)} @click=${() => set((x) => { if (id) x.look_id = id as KidConfig['look_id']; else delete x.look_id; })}>${n}</button>`)}</div>`)}
        ${this._row('Calm mode', 'No looping motion, tilted cards or travelling pieces.', this._sw('Calm mode', k.calm ?? false, () => set((x) => { if (x.calm) delete x.calm; else x.calm = true; })))}
        ${this._row('Sounds', SOUND_ALWAYS, this._seg('Sounds', k.sound_level ?? 'full', [['off', 'Off'], ['soft', 'Soft'], ['full', 'On']], (v) => set((x) => { x.sound_level = v; })))}
        ${this._row('One job at a time', 'Shows Now and Next, with “Show all” one tap away. Off shows the whole day on one page.', this._sw('One job at a time', k.focus ?? k.mode === 'picture', () => set((x) => { x.focus = !(x.focus ?? x.mode === 'picture'); })))}
        ${this._row('Routine first', 'Practice and family jobs wait until this part of the day’s routine is done. A parent can open them for the day.', this._sw('Routine first', k.routine_first !== false, () => set((x) => { if (x.routine_first === false) delete x.routine_first; else x.routine_first = false; })))}
        ${this._row('Older mode', 'Plainer words, his week open first, no ranks in his studio and no pictures on the morning board. His “Talk to a parent” never shows on the wall.', this._sw('Older mode', !!k.older, () => set((x) => { if (x.older) delete x.older; else x.older = true; })))}
        ${this._row('Time together', 'A promise shown on the page, never for sale. Leave empty for none.', this._txt(`kid.${i}.special`, 'Time together', k.special_time ?? '', (v) => set((x) => { if (v) x.special_time = v; else delete x.special_time; }), { ph: 'e.g. Saturday 10:00 am with Dad' }), true)}
        <span class="shint">${k.name} can still change his own character in the style studio, without the PIN. Saving here also resets these four choices on this screen.</span>
      </div>
      ${this._signOffCard(k, set)}
      <div class="scard" data-card="ask"><h3>Ask <span class="muted">questions answered by an AI</span></h3>
        ${this._row('What Ask is for ' + (k.name || 'this child'), 'Pictures only: six things to tap, no typing and no talking. Full: typing, talking and the pictures.', this._seg('Ask', askFor(k).mode, [['off', 'Off'], ['pictures', 'Pictures only'], ['full', 'Full']], (v) => set((x) => { x.ask = v; })))}
        ${askFor(k).mode === 'off' ? nothing : this._row('Ask time a day', 'Counted while Ask is open. When it runs out, Ask says so kindly until tomorrow.', this._step('Ask time a day', askFor(k).minutes, (v) => set((x) => { x.ask_minutes = v; }), { max: 120, step: 5, say: (v) => (v ? `${v} min` : 'No limit') }))}
        <span class="shint">${askByChild(d.kids) ? 'Ask is set by child: opened from a shared page, it first asks who is asking. A parent gets in with the PIN.' : 'Until you set this for one child, Ask opens the same way for everyone. Once it is set, a shared page first asks who is asking, and a parent gets in with the PIN.'}</span>
      </div>`;
    return html`<p class="sintro">One child at a time. Pick who, then change what you need.</p>
      ${this._kidChips('Which child')}
      ${this._seg('Part', this._ktab, [['about', 'About'], ['jobs', 'Jobs and routines']], (v) => this._guardJob(() => { this._ktab = v; this._job = null; }))}
      ${this._ktab === 'about' ? about : html`<div class="scard"><h3>${k.name}’s jobs and routines</h3>${this._jobs(k)}</div>`}`;
  }
  /** A new name keeps the child's helpers (through `id`) and follows him where the configuration names him. */
  private _rename(i: number, v: string): void {
    this._edit((d) => { const k = d.kids![i], was = k.name, first = this.config.kids?.[i]?.name ?? was;
      k.name = v;
      const slug = (n: string): string => n.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      if (v !== first && !k.id) k.id = slug(first); else if (k.id && slug(v) === k.id && !this.config.kids?.[i]?.id) delete k.id;
      if (!was || !v) return;
      for (const m of d.meds ?? []) if (m.who === was) m.who = v;
      for (const p of d.people ?? []) if (p.name === was) p.name = v;
      for (const c of d.calendars ?? []) if (c.name === was) c.name = v;
      for (const f of d.music_map ?? []) for (const r of f.rooms ?? []) if (r.kids) r.kids = r.kids.map((n) => (n === was ? v : n));
      for (const r of d.bring_rules ?? []) if (r.kid === was) r.kid = v; });
  }

  private _rewards(): TemplateResult {
    const d = this._draft, kids = d.kids ?? [], k = kids[this._kid], i = this._kid;
    const DEFAULTS: RewardConfig[] = [{ name: 'Pick the family movie', cost: 100 }, { name: 'Choose Friday dinner', cost: 80 }];
    // a drafted list sits beside the live one: the child's page shows the live list until the draft is put live (and saved)
    const hasDraft = !!k?.rewards_draft, draft = hasDraft && this._rwLive !== i, key = draft ? 'rewards_draft' : 'rewards';
    const list = k?.[key], set = (fn: (l: RewardConfig[]) => void): void => this._edit((x) => { const kk = x.kids![i]; kk[key] = kk[key] ?? clone(DEFAULTS); fn(kk[key]!); });
    const jar = d.jar ?? {};
    // the row of a reward just removed: the words where the bin was, Undo at the start of the row, so a second tap on the bin lands on words
    const g = this._rwGone, gone = g && g.kid === i && g.key === key && Date.now() < g.until && this._dirty ? g : null;
    const goneRow = gone ? html`<div class="sitem" data-gone role="status" style=${`min-height:${gone.h}px`}><button class="pill tap" data-act="reward-undo" @click=${() => { set((l) => { l.splice(Math.min(gone.n, l.length), 0, gone.r); }); this._rwGone = null; }}>${icon('undo', 18)}Undo</button><span class="sgrow muted">Removed: ${gone.r.name || 'a reward'}</span></div>` : nothing;
    return html`<p class="sintro">Each child has his own list.</p>
      ${k ? html`${this._kidChips('Whose rewards')}
      ${hasDraft ? html`<div class="scard" data-card="rewards-draft"><h3>A drafted list is waiting <span class="muted">not live yet</span></h3>
        <span class="shint">${k.name} still sees the live list. Change the draft as you like, then put it live and save.</span>
        ${this._seg('Which list', draft ? 'draft' : 'live', [['draft', `Draft (${k.rewards_draft!.length})`], ['live', `Live now (${(k.rewards ?? DEFAULTS).length})`]], (v) => { this._rwLive = v === 'live' ? i : -1; })}
        <div style="display:flex;flex-wrap:wrap;gap:10px"><button class="pill tap primary" data-act="draft-live" @click=${() => { this._edit((x) => { const kk = x.kids![i]; kk.rewards = kk.rewards_draft; delete kk.rewards_draft; }); this._rwLive = -1; }}>${icon('check', 18)}Put this draft live</button>
          <button class="pill tap" data-act="draft-drop" @click=${() => { this._edit((x) => { delete x.kids![i].rewards_draft; }); this._rwLive = -1; }}>Discard the draft</button></div>
      </div>` : nothing}
      <div class="scard" data-list=${draft ? 'draft' : 'live'}><h3>${k.name}’s ${draft ? 'drafted rewards' : 'rewards'} ${list ? nothing : html`<span class="muted">the two starter rewards, until you change them</span>`}</h3>
        ${(list ?? DEFAULTS).map((r, n, all) => html`${gone?.n === n ? goneRow : nothing}<div class="sitem" data-reward=${n}>
          ${this._txt(`rw.${i}.${n}.icon`, `Picture for ${r.name || 'this reward'} (an emoji)`, r.icon ?? '', (v) => set((l) => { if (v) l[n].icon = v; else delete l[n].icon; }), { cls: 'pic', ph: '🎁', pic: true, max: 16 })}
          ${this._txt(`rw.${i}.${n}.name`, `Reward ${n + 1} name`, r.name, (v) => set((l) => { l[n].name = v; }), { cls: 'sgrow sfull2', ph: 'Name of the reward', bad: !r.name.trim() })}
          ${this._step(`Cost of ${r.name || 'this reward'}`, r.cost, (v) => set((l) => { l[n].cost = v; }), { max: 5000, step: 5, unit: 'pts' })}
          <span class="schips"><button class="tap" aria-pressed=${String(r.approve ?? r.cost >= 60)} aria-label=${`${r.name || 'This reward'} needs a parent`} @click=${() => set((l) => { l[n].approve = !(l[n].approve ?? l[n].cost >= 60); })}><span class="sbox2" aria-hidden="true">${(r.approve ?? r.cost >= 60) ? icon('check', 16) : nothing}</span>Needs a parent</button>
            <button class="tap" data-act="weekly" aria-pressed=${String(!!r.weekly)} aria-label=${`${r.name || 'This reward'} can be had once a week`} @click=${() => set((l) => { if (l[n].weekly) delete l[n].weekly; else l[n].weekly = 1; })}><span class="sbox2" aria-hidden="true">${r.weekly ? icon('check', 16) : nothing}</span>${r.weekly && r.weekly > 1 ? `${r.weekly} a week` : 'Once a week'}</button></span>
          ${this._move(r.name || 'reward', n, all.length, (to) => set((l) => { const [x] = l.splice(n, 1); l.splice(to, 0, x); }))}
          ${this._del(`Remove ${r.name || 'this reward'}`, (e?: Event) => { const h = Math.round((e?.currentTarget as HTMLElement | null)?.closest('.sitem')?.getBoundingClientRect().height ?? 52); set((l) => { l.splice(n, 1); }); this._rwGone = { kid: i, key, n, r: clone(r), until: Date.now() + 8000, h }; window.setTimeout(() => this.requestUpdate(), 8050); })}</div>`)}
        ${gone && gone.n >= (list ?? DEFAULTS).length ? goneRow : nothing}
        <div><button class="pill tap" data-act="reward-add" @click=${() => { const n = (list ?? DEFAULTS).length; set((l) => { l.push({ name: '', cost: 50 }); }); this._focusSoon(`rw.${i}.${n}.name`); }}>${icon('plus', 18)}Add a reward</button></div>
        <span class="shint">Ticked: asks for the PIN before it is spent. “Once a week”: then “Back Monday”. A reward named like “DJ” makes him tonight’s DJ on Music.</span>
      </div>` : nothing}
      <div class="scard"><h3>${icon('jar', 20)}Family jar <span class="muted">shared by everyone</span></h3>
        ${this._row('Marbles to fill the jar', 'Every family job a child ticks adds one marble.', this._step('Marbles to fill the jar', jar.target ?? 120 /* the card's own default (batch 56: it read 200 here) */, (v) => this._edit((x) => { x.jar = { ...(x.jar ?? {}), target: v }; }), { min: 10, max: 5000, step: 10, unit: 'marbles' }))}
        ${this._row('What a full jar earns', '', this._txt('jar.reward', 'What a full jar earns', jar.reward ?? '', (v) => this._edit((x) => { x.jar = { ...(x.jar ?? {}), reward: v }; if (!v) delete x.jar!.reward; }), { ph: 'e.g. Family movie night' }), true)}
        ${this._row('End of term: points into the jar', termEnds(d).length ? (termRate(d) ? `At 4 pm on the last day of each term, every ${termRate(d)} unspent points become one marble. What is left over stays his.` : 'Off: points carry over from term to term. Switched on, unspent points become marbles for the family jar on the last day of each term.') : 'Needs the school terms (Mornings) to know the last day.', html`${this._sw('End of term: points into the jar', termRate(d) > 0, () => this._edit((x) => { const jr = { ...(x.jar ?? {}) } as Record<string, unknown>; if (jr.term_points) delete jr.term_points; else jr.term_points = 10; x.jar = jr as typeof x.jar; }))}${termRate(d) ? this._step('Points for one marble', termRate(d), (v) => this._edit((x) => { x.jar = { ...(x.jar ?? {}), term_points: Math.max(1, v) } as typeof x.jar; }), { min: 5, max: 100, step: 5, unit: 'points' }) : nothing}`)}
        ${this._termStat()}
      </div>
      <div class="scard" data-card="studio"><h3>${icon('palette', 20)}Style studio <span class="muted">the same for every child</span></h3>
        ${this._row('Opens once the day’s jobs are done', d.studio_after_jobs === false ? 'Off: each child can open his studio any time (it still shuts for the night at wind-down).' : 'Until then the button shows a padlock and how many jobs are left. It shuts for the night at wind-down either way.', this._sw('Style studio opens once the day’s jobs are done', d.studio_after_jobs !== false, () => this._edit((x) => { if (x.studio_after_jobs === false) delete x.studio_after_jobs; else x.studio_after_jobs = false; })))}
      </div>`;
  }

  private _morning(): TemplateResult {
    const d = this._draft, m = d.morning ?? {}, kids = d.kids ?? [], k = kids[this._kid], i = this._kid;
    const setM = (fn: (m: NonNullable<Cfg['morning']>) => void): void => this._edit((x) => { x.morning = x.morning ?? {}; fn(x.morning); });
    const terms = d.school_terms ?? [], hols = d.public_holidays ?? [];
    const date = (id: string, label: string, v: string, set: (v: string) => void): TemplateResult => html`<input class="sin" type="date" data-f=${id} aria-label=${label} .value=${v} @input=${(e: Event) => set((e.target as HTMLInputElement).value)}>`;
    return html`<p class="sintro">The morning board takes over the panel on school mornings.</p>
      <div class="scard"><h3>School mornings</h3>
        ${this._row('The board shows from', '', html`${this._tm('Morning board starts', () => this._draft.morning?.start, (v) => setM((x) => { x.start = v; }), '06:30')}<span class="muted">to</span>${this._tm('Morning board ends', () => this._draft.morning?.end, (v) => setM((x) => { x.end = v; }), '08:45')}`)}
        ${this._row('Everyone leaves at', 'Unless a child has his own time below.', this._tm('Leaving time', () => this._draft.morning?.leave_by, (v) => setM((x) => { x.leave_by = v; }), '08:15'))}
        ${this._row('Travel time', 'Leave this long before a child’s first morning event.', this._step('Travel time', m.travel ?? 15, (v) => setM((x) => { x.travel = v; }), { max: 90, step: 5, unit: 'min' }))}
      </div>
      ${k ? html`<div class="scard"><h3>One child’s morning</h3>
        ${this._kidChips('Whose morning')}
        ${this._row(`${k.name} leaves at`, '', html`<div class="schips"><button class="tap" aria-pressed=${String(!k.leave_by)} @click=${() => this._edit((x) => { delete x.kids![i].leave_by; })}>With everyone (${t12(m.leave_by ?? '08:15')})</button></div>
          ${this._tm(`${k.name} leaves at`, () => this._draft.kids?.[i]?.leave_by, (v) => this._edit((x) => { x.kids![i].leave_by = v; }), m.leave_by ?? '08:15')}`)}
        <span class="label">Morning routine</span>
        ${this._jobs(k, 'am')}
        ${this._ro ? nothing : html`<div><button class="pill tap" data-act="all-jobs" @click=${() => this._guardJob(() => { this._ktab = 'jobs'; this._go('children'); })}>All of ${k.name}’s jobs and routines${icon('right', 18)}</button></div>`}
        <span class="label">Things to bring, by day</span>
        ${WEEK.map(([key, name]) => { const list = k.bring?.[key] ?? [];
          return this._row(name, '', html`${list.map((s, n) => html`<span class="sitem" style="border:0;padding:0;min-height:0">${this._txt(`bring.${i}.${key}.${n}`, `${name}: thing ${n + 1}`, s, (v) => this._edit((x) => { x.kids![i].bring![key][n] = v; }), { cls: 'sgrow', ph: 'e.g. Library bag' })}${this._del(`Remove ${s || 'this'}`, () => this._edit((x) => { const b = x.kids![i].bring!; b[key].splice(n, 1); if (!b[key].length) delete b[key]; if (!Object.keys(b).length) delete x.kids![i].bring; }))}</span>`)}
            <button class="pill tap" aria-label=${`Add something to bring on ${name}`} @click=${() => { this._edit((x) => { const kk = x.kids![i]; kk.bring = kk.bring ?? {}; (kk.bring[key] = kk.bring[key] ?? []).push(''); }); this._focusSoon(`bring.${i}.${key}.${list.length}`); }}>${icon('plus', 18)}Add</button>`, true); })}
      </div>` : nothing}
      <div class="scard"><h3>School days</h3>
        <span class="shint">Weekdays inside a term, except public holidays. No terms: every weekday counts.</span>
        ${terms.map(([a, b], n) => html`<div class="sitem"><span class="sname">Term ${n + 1}</span><span class="sgrow"></span>${date(`term.${n}.a`, `Term ${n + 1} first day`, a, (v) => this._edit((x) => { x.school_terms![n][0] = v; }))}<span class="muted">to</span>${date(`term.${n}.b`, `Term ${n + 1} last day`, b, (v) => this._edit((x) => { x.school_terms![n][1] = v; }))}
          ${this._del(`Remove term ${n + 1}`, () => this._edit((x) => { x.school_terms!.splice(n, 1); if (!x.school_terms!.length) delete x.school_terms; }))}</div>`)}
        <div><button class="pill tap" @click=${() => this._edit((x) => { const y = new Date().getFullYear(); (x.school_terms = x.school_terms ?? []).push([`${y}-02-01`, `${y}-04-10`]); })}>${icon('plus', 18)}Add a term</button></div>
        <span class="label">Public holidays and days off for everyone</span>
        ${hols.map((h, n) => html`<div class="sitem"><span class="sgrow"></span>${date(`hol.${n}`, `Holiday ${n + 1}`, h, (v) => this._edit((x) => { x.public_holidays![n] = v; }))}${this._del('Remove this holiday', () => this._edit((x) => { x.public_holidays!.splice(n, 1); if (!x.public_holidays!.length) delete x.public_holidays; }))}</div>`)}
        <div><button class="pill tap" @click=${() => this._edit((x) => { const t = new Date(); (x.public_holidays = x.public_holidays ?? []).push(`${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`); })}>${icon('plus', 18)}Add a holiday</button></div>
      </div>`;
  }

  /** (W5, R-008) how often each saved medicine was recorded, read from Home Assistant's history while Medicines is open (at most once a minute) */
  private _mdays: Record<string, { on: number; of: number }> = {}; private _mbusy = false; private _mAt = 0;
  private async _medDaysRead(): Promise<void> {
    const ids = (this.config.meds ?? []).map((m) => `input_datetime.fh_med_${m.id}`).filter((id) => this.hass?.states[id]);
    this._mAt = Date.now(); if (!ids.length || !this.hass) return;
    this._mbusy = true;
    try {
      const now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 12);
      const r = await inTime(this.hass.callWS<Record<string, { s?: string; lu?: number }[]>>({ type: 'history/history_during_period', start_time: start.toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false }));
      this._mdays = Object.fromEntries(ids.map((id) => [id, medDays(r?.[id] ?? [], now)]));
    } catch { this._mdays = {}; /* no history to read: the line is left out, nothing is guessed */ }
    finally { this._mbusy = false; }
  }
  private _helpers(m: MedConfig): [string, string] { return [`input_datetime.fh_med_${m.id}`, `input_text.fh_med_${m.id}_by`]; }
  private async _makeHelpers(m: MedConfig): Promise<void> {
    if (this._busy || !this.hass) return;
    const [dt, tx] = this._helpers(m), S = this.hass.states;
    this._busy = `mk:${m.id}`;
    try {
      // Home Assistant names a helper's entity after the name it is given, so the name is the id the card looks for
      if (!S[dt]) { const r = await inTime(this.hass.callWS<{ id?: string }>({ type: 'input_datetime/create', name: `fh_med_${m.id}`, has_date: true, has_time: true, icon: 'mdi:pill' })); if (r?.id && r.id !== `fh_med_${m.id}`) throw new Error('name taken'); }
      if (!S[tx]) { const r = await inTime(this.hass.callWS<{ id?: string }>({ type: 'input_text/create', name: `fh_med_${m.id}_by`, max: 100, icon: 'mdi:account-check' })); if (r?.id && r.id !== `fh_med_${m.id}_by`) throw new Error('name taken'); }
      this._say(`Made the helpers for ${m.label}. It can be recorded now.`);
    } catch (e) { this._say(e instanceof SlowError ? `${SLOW_SAY} The helpers were not made.` : 'The helpers could not be made from here. Make the two listed in Home Assistant by hand.', { bad: true }); }
    this._busy = '';
  }
  private _medicines(): TemplateResult {
    const d = this._draft, meds = d.meds ?? [], kids = d.kids ?? [], extras = d.med_extras ?? ['Paracetamol', 'Ibuprofen'], S = this.hass?.states ?? {};
    const set = (fn: (l: MedConfig[]) => void): void => this._edit((x) => { fn(x.meds = x.meds ?? []); });
    const saved = new Set((this.config.meds ?? []).map((m) => m.id));
    return html`<p class="sintro">Each shows on the Medicine sheet when it is due, and records who gave it. Only a name and a time: never an amount.</p>
      <div class="scard"><h3>Daily medicines</h3>
        ${meds.map((m, n) => { const [dt, tx] = this._helpers(m), miss = [dt, tx].filter((id) => !S[id]), isNew = !saved.has(m.id);
          return html`<div class="sitem" data-med=${n} style="align-items:flex-start">
            <div class="sgrow" style="display:flex;flex-direction:column;gap:8px">
              <div class="sitem" style="border:0;padding:0">${this._txt(`med.${n}.label`, `Medicine ${n + 1} name`, m.label, (v) => set((l) => { l[n].label = v; }), { cls: 'sgrow sfull', ph: 'Name shown on the panel', bad: !m.label.trim() })}
                ${this._tm(`Time for ${m.label || 'this medicine'}`, () => this._draft.meds?.[n]?.time, (v) => set((l) => { l[n].time = v; }), '07:00')}${this._del(`Remove ${m.label || 'this medicine'}`, () => set((l) => { l.splice(n, 1); }))}</div>
              <div class="schips" role="group" aria-label=${`Who ${m.label || 'this medicine'} is for`}>${[...kids.map((k) => k.name), ''].map((who) => html`<button class="tap" aria-pressed=${String((m.who ?? '') === who)} @click=${() => set((l) => { if (who) l[n].who = who; else delete l[n].who; })}>${who || 'Anyone'}</button>`)}</div>
              ${isNew ? html`<span class="shint" role="note">New. After you save, it needs two helpers in Home Assistant before it can be recorded; Settings will offer to make them.</span>`
                : miss.length ? html`<div class="snote" role="note"><span><b>Not ready yet.</b> Home Assistant needs ${miss.length === 2 ? 'two helpers' : 'one more helper'} for this medicine, or it cannot be recorded:</span>
                  ${miss.map((id) => html`<span><code>${id}</code> ${id.startsWith('input_datetime') ? '(a date and time helper)' : '(a text helper)'}</span>`)}
                  <div class="sbtns" style="justify-content:flex-start"><button class="pill tap" data-act="med-helpers" ?data-busy=${this._busy === `mk:${m.id}`} ?disabled=${!!this._busy} @click=${() => void this._makeHelpers(m)}>Make ${miss.length === 2 ? 'them' : 'it'} now</button><span class="shint">Or make ${miss.length === 2 ? 'them' : 'it'} by hand. In Home Assistant: Settings, Devices and services, Helpers.</span></div></div>`
                : html`<span class="shint">${icon('check', 16)} Ready: its helpers are in Home Assistant.</span>
                  ${((c) => c?.of ? html`<span class="shint" data-meddays>Recorded on ${c.on} of the last ${c.of} ${Number(m.time.slice(0, 2)) < 12 ? (c.of === 1 ? 'morning' : 'mornings') : (c.of === 1 ? 'day' : 'days')}${c.of < 12 ? ' (all that Home Assistant’s history holds for it)' : ''}, not counting today. Today’s record can be put right on the Medicine sheet, with Change.</span>` : nothing)(this._mdays[dt])}`}
            </div></div>`; })}
        ${meds.length ? nothing : html`<span class="shint">No daily medicines yet.</span>`}
        <div><button class="pill tap" data-act="med-add" @click=${() => { const who = kids[0]?.name ?? ''; set((l) => { l.push({ id: medId(who, `med ${l.length + 1}`, l.map((x) => x.id)), label: '', time: '07:00', ...(who ? { who } : {}) }); }); this._focusSoon(`med.${meds.length}.label`); }}>${icon('plus', 18)}Add a medicine</button></div>
      </div>
      <div class="scard"><h3>Something else given</h3>
        <span class="shint">The names offered when a parent records another medicine. Names only.</span>
        ${this._strs('extra', 'medicine name', extras, (l) => this._edit((x) => { x.med_extras = l; }))}
      </div>`;
  }

  private _pinPane(): TemplateResult {
    const d = this._draft, has = !!this.config.parent_pin, p = this._pin, set = (k: 'cur' | 'next' | 'again') => (v: string): void => { this._pin = { ...p, [k]: v.slice(0, 8) }; this._err = ''; };
    const o = { digits: true, secret: true, cls: 'short', max: 8 } as const;
    return html`
      ${has ? html`<p class="sintro">The parent PIN opens Settings and guards the parents’ jobs on the panel.</p>` : html`<div class="snote" role="note"><span><b>First, set a parent PIN.</b> Settings is for parents, and the PIN is what keeps it that way. Choose 4 to 8 digits, then press Set the PIN. The other sections open once it is set.</span></div>`}
      <div class="scard"><h3>${has ? 'Change the PIN' : 'Set a parent PIN'}</h3>
        ${has ? this._row('Current PIN', '', this._txt('pin.cur', 'Current PIN', p.cur, set('cur'), o)) : nothing}
        ${this._row('New PIN', '4 to 8 digits: not a run, a repeat or a year.', this._txt('pin.next', 'New PIN', p.next, set('next'), { ...o, bad: !!p.next && (!isPin(p.next) || weakPin(p.next)) }))}
        ${this._row('New PIN again', '', this._txt('pin.again', 'New PIN again', p.again, set('again'), { ...o, bad: !!p.again && p.again !== p.next }))}
        <span class="shint">Kept in the card’s configuration: anyone who can edit the dashboard can read it.</span>
        ${has && weakPin(this.config.parent_pin) ? html`<span class="shint" data-weakpin>The PIN in use is easy to guess (a run, a repeat or a year). It still works; choose another here when you can.</span>` : nothing}
      </div>
      ${has ? html`<div class="scard"><h3>What the PIN guards</h3>
        ${this._row('Stays unlocked after the PIN', (d.pin_minutes ?? 5) ? `One right PIN unlocks the parent controls on that screen for ${d.pin_minutes ?? 5} minute${(d.pin_minutes ?? 5) === 1 ? '' : 's'}. ${d.meds_pin !== false ? 'Medicine, locks and doors, the settings on this page' : 'Locks and doors, the settings on this page'} and the “This screen only” switches in Settings, Screen ask every time, except on a parent’s own phone or tablet. An open padlock in the header shows the minutes left; a tap on it locks again, and so do the screensaver and the panel going home by itself. A PIN typed on a child’s page answers that one question and unlocks nothing else.` : 'Off: the PIN is asked for every time.', this._step('Minutes the panel stays unlocked after the PIN', d.pin_minutes ?? 5, (v) => this._edit((x) => { if (v === 5) delete x.pin_minutes; else x.pin_minutes = v; }), { min: 0, max: 15, step: 1, unit: 'min', say: (v) => (v ? `${v} min` : 'Every time') }))}
        ${this._row('Numbers move on the PIN pad', 'A new order each time, so nobody can learn the PIN by watching.', this._sw('Numbers move on the PIN pad', d.pin_shuffle !== false, () => this._edit((x) => { if (x.pin_shuffle === false) delete x.pin_shuffle; else x.pin_shuffle = false; })))}
        ${this._row('Recording medicine', 'Ask for the PIN before a medicine is recorded or a record is removed, even while unlocked.', this._sw('PIN for recording medicine', d.meds_pin !== false, () => this._edit((x) => { if (x.meds_pin === false) delete x.meds_pin; else x.meds_pin = false; })))}
        ${d.chat?.agent ? this._row(`${d.chat.name || 'Ask'} after bedtime`, `After any child’s bedtime and in quiet hours, ${d.chat.name || 'Ask'} opens only with the PIN.`, this._sw('PIN for Ask after bedtime', d.chat.pin_after_bedtime !== false, () => this._edit((x) => { if (x.chat!.pin_after_bedtime === false) delete x.chat!.pin_after_bedtime; else x.chat!.pin_after_bedtime = false; }))) : nothing}
        <span class="shint">Behind the PIN, and open for those minutes after one right PIN: Settings, the look, a child’s settings, unticking an old job, and rewards marked “Needs a parent”. The PIN is asked every time for locks and doors, except on a parent’s own phone or tablet.</span>
      </div>` : nothing}`;
  }

  /** Pick things Home Assistant knows about, by their own names. */
  private _picker(id: string, what: string, chosen: string[], domains: string[], set: (l: string[]) => void, keep: (e: string) => boolean = () => true): TemplateResult {
    const S = this.hass?.states ?? {}, E = this.hass?.entities ?? {}, A = this.hass?.areas ?? {}, q = this._find.trim().toLowerCase();
    const all = Object.keys(S).filter((e) => domains.includes(e.split('.')[0]) && !E[e]?.hidden && keep(e)).map((e) => ({ id: e, name: this._name(e), area: A[E[e]?.area_id ?? '']?.name ?? '' }));
    // what is chosen always shows, so it can be seen and unticked, even where it is no longer offered (an input_number backlight from before batch 23)
    for (const e of chosen) if (!S[e]) all.push({ id: e, name: e, area: 'Not found in Home Assistant' }); else if (!all.some((x) => x.id === e)) all.push({ id: e, name: this._name(e), area: A[E[e]?.area_id ?? '']?.name ?? '' });
    const on = (e: string): boolean => chosen.includes(e);
    const shown = all.filter((x) => !q || `${x.name} ${x.area} ${x.id} ${x.id.replace(/[._]/g, ' ')}`.toLowerCase().includes(q)).sort((a, b) => Number(on(b.id)) - Number(on(a.id)) || a.name.localeCompare(b.name));
    return html`<div class="sitem" style="border:0;padding:0"><span style="line-height:0;color:var(--ink2)">${icon('search', 22)}</span>${this._txt(`${id}.find`, `Search ${what}`, this._find, (v) => { this._find = v; }, { cls: 'sgrow', ph: `Search ${what}` })}<span class="stag" role="status">${chosen.length} chosen</span></div>
      <div class="spick" role="group" aria-label=${what}>${shown.map((x) => html`<button class="tap" data-e=${x.id} aria-pressed=${String(on(x.id))} @click=${() => set(on(x.id) ? chosen.filter((e) => e !== x.id) : [...chosen, x.id])}><span class="sbox2" aria-hidden="true">${on(x.id) ? icon('check', 16) : nothing}</span><span><b>${x.name}</b>${x.area ? html`<small>${x.area}</small>` : nothing}</span></button>`)}</div>
      ${shown.length ? nothing : html`<span class="shint">Nothing matches “${this._find}”.</span>`}`;
  }
  private _house(part: 'home' | 'screen' | 'sound'): TemplateResult {
    const d = this._draft, night = d.night, q = d.quiet ?? {}, bins = d.bins, look = d.look ?? 'glass';
    const setBins = (fn: (b: NonNullable<Cfg['bins']>) => void): void => this._edit((x) => { x.bins = x.bins ?? { day: 1 }; fn(x.bins); });
    const names = Object.keys(BINS), notBins = [...new Set([...(bins?.always ?? []), ...(bins?.alternate ?? [])].map((s) => s.toLowerCase()).filter((s) => !isBin(s)))];
    const hc = d.health, cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
    // (batch 56, R-103) the night look also follows the children's bedtimes, whatever the Night screen switch says: its hint says from when to when, read from the draft
    const beds = (d.kids ?? []).map((k) => hm(k.bedtime ?? '20:00')), wake = Math.max(5 * 60, hm(q.end ?? '06:30')), mm = (n: number): string => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
    const nightAlso = beds.length ? ` Whatever is set here, it is also so from the earliest bedtime (${timeWords(mm(Math.min(...beds)))}) until quiet hours end (${timeWords(mm(wake))}).` : '';
    // the setting says what it means: the night the bins go out, with the morning they are collected spelt out beside it
    const binSay = (day: number): string => `Out on ${DAYS[day]} night, collected ${DAYS[(day + 1) % 7]} morning.`;
    const binChips = (label: string, list: string[], set: (l: string[]) => void): TemplateResult => html`<div class="schips" role="group" aria-label=${label}>${names.map((n) => html`<button class="tap" aria-pressed=${String(list.map((s) => s.toLowerCase()).includes(n))} @click=${() => set(list.map((s) => s.toLowerCase()).includes(n) ? list.filter((s) => s.toLowerCase() !== n) : [...list, n])}><i class="sw6" style="background:${BINS[n].col}" aria-hidden="true"></i>${cap(n)}<span class="muted" style="font-weight:500">${BINS[n].what}</span></button>`)}</div>`;
    const vc = d.voice, voices = voiceList(vc), using = voiceInUse(vc);
    return html`
      ${part === 'sound' && voices.length ? html`<div class="scard" data-voice><h3>${icon('megaphone', 20)}The house voice</h3>
        ${this._row('Voice', 'Everything the house says aloud: read-aloud, Ask, Call a room, the dinner call and the timer.', this._seg<string>('The house voice', using?.name, voices.map((v) => [v.name, v.name] as [string, string]), (v) => this._edit((x) => { if (x.voice) x.voice.use = v; })))}
        <span class="shint">${using?.files ? `${using.name} has recordings of the ready messages and the dinner call, and they are used.` : `${using?.name ?? 'This voice'} has no recordings, so the ready messages and the dinner call are spoken fresh each time (the first time each day counts towards the daily allowance).`} The other voices’ recordings are kept. A new voice is added to the list under Advanced.</span>
      </div>` : nothing}
      ${part === 'home' ? html`<div class="scard" data-card="night"><h3>${icon('moon', 20)}Night and quiet hours</h3>
        ${this._row('Night screen', `Between these times the screensaver is dimmer and warmer, and the screen at its lowest.${nightAlso}`, html`${this._sw('Night screen', !!night, () => this._edit((x) => { if (x.night) delete x.night; else x.night = { start: '21:00', end: '06:00' }; }))}
          ${night ? html`${this._tm('Night screen starts', () => this._draft.night?.start, (v) => this._edit((x) => { x.night!.start = v; }))}<span class="muted">to</span>${this._tm('Night screen ends', () => this._draft.night?.end, (v) => this._edit((x) => { x.night!.end = v; }))}` : nothing}`)}
        ${this._row('Quiet hours', 'The lights and Ask count as “after bedtime”.', html`${this._tm('Quiet hours start', () => this._draft.quiet?.start, (v) => this._edit((x) => { x.quiet = { ...(x.quiet ?? {}), start: v }; }), '20:00')}<span class="muted">to</span>${this._tm('Quiet hours end', () => this._draft.quiet?.end, (v) => this._edit((x) => { x.quiet = { ...(x.quiet ?? {}), end: v }; }), '06:30')}`)}
        <span class="shint">${q.start || q.end ? '' : 'Quiet hours are 8:00 pm to 6:30 am until you change them.'}</span>
        ${this._row('Silent in quiet hours', `No touch sounds in quiet hours. ${SOUND_ALWAYS}`, this._sw('Silent in quiet hours', q.mute === true, () => this._edit((x) => { const m = x.quiet?.mute === true; x.quiet = { ...(x.quiet ?? {}) }; if (m) delete x.quiet.mute; else x.quiet.mute = true; if (!Object.keys(x.quiet).length) delete x.quiet; })))}
      </div>` : nothing}
      ${part === 'screen' ? html`<div class="scard"><h3>${icon('palette', 20)}Look and feel <span class="muted">what a screen starts with</span></h3>
        ${this._row('Look', '', html`<div class="schips" role="group" aria-label="Look">${LOOKS.map((l) => html`<button class="tap" aria-pressed=${String(look === l.id)} @click=${() => this._edit((x) => { x.look = l.id; })}>${l.name}</button>`)}</div>`)}
        ${LOOKS.find((l) => l.id === look)?.themed ? this._row('Background', '', html`<div class="schips" role="group" aria-label="Background">${THEMES.map((t) => html`<button class="tap" aria-pressed=${String((d.theme ?? 'sea') === t.id)} @click=${() => this._edit((x) => { x.theme = t.id; })}>${t.name}</button>`)}</div>`) : nothing}
        ${this._row('Touch sounds', SOUND_ALWAYS, this._seg('Touch sounds', d.sounds === false ? 'off' : d.sounds === 'quiet' ? 'soft' : 'on', [['off', 'Off'], ['soft', 'Soft'], ['on', 'On']], (v) => this._edit((x) => { if (v === 'on') delete x.sounds; else x.sounds = v === 'off' ? false : 'quiet'; })))}
        ${this._row('Life behind the page', 'Twinkling stars, glints on the water, now and then a visitor.', this._sw('Life behind the page', d.ambient !== false, () => this._edit((x) => { if (x.ambient === false) delete x.ambient; else x.ambient = false; })))}
        ${this._row('Christmas and New Year', 'Lights, falling snow and a show with music on Christmas Eve, Christmas Day, New Year’s Eve and New Year’s Day.', this._sw('Christmas and New Year', d.party !== false, () => this._edit((x) => { if (x.party === false) delete x.party; else x.party = false; })))}
        ${this._row('Calm mode', 'No looping motion and no tilt.', this._seg('Calm mode', d.calm === true ? 'all' : 'kids', [['kids', 'Each child chooses'], ['all', 'Everywhere']], (v) => this._edit((x) => { if (v === 'kids') delete x.calm; else x.calm = true; })))}
        <span class="shint">A screen can still pick its own with the palette button.</span>
      </div>` : nothing}
      ${part === 'home' ? html`<div class="scard"><h3>${icon('bin', 20)}Bin night</h3>
        ${this._row('Show bin night', 'On the planner, the screensaver and House info, the evening they go out.', this._sw('Show bin night', !!bins, () => this._edit((x) => { if (x.bins) delete x.bins; else x.bins = { day: 1, always: ['green'], alternate: ['yellow', 'red'] }; })))}
        ${bins ? html`
          ${this._row('Bins go out on', `The night before the truck comes. ${binSay(bins.day)}`, html`<div class="schips" role="group" aria-label="Night the bins go out">${DAYS.map((n, i) => html`<button class="tap" aria-pressed=${String(bins.day === i)} @click=${() => setBins((b) => { b.day = i; })}>${n.slice(0, 3)}</button>`)}</div>`)}
          ${this._row('Every week', '', binChips('Bins every week', bins.always ?? [], (l) => setBins((b) => { b.always = l; })))}
          ${this._row('Taking turns', (bins.alternate ?? []).filter(isBin).length > 1 ? `In this order: ${(bins.alternate ?? []).filter(isBin).join(', then ')}.` : 'Bins that go out week about.', binChips('Bins taking turns', bins.alternate ?? [], (l) => setBins((b) => { b.alternate = l; })))}
          ${(bins.alternate ?? []).length > 1 ? this._row(`A week the ${bins.alternate![0]} bin went out`, 'Any week it went out: the turns are counted from there.', html`<input class="sin" type="date" aria-label="A week the first bin went out" .value=${bins.anchor ?? ''} @input=${(e: Event) => setBins((b) => { b.anchor = (e.target as HTMLInputElement).value; })}>`) : nothing}
          ${notBins.length ? html`<span class="shint" data-act="bin-extra">${notBins.map(cap).join(' and ')}: not a bin here. ${notBins.length > 1 ? 'They go' : 'It goes'} when you save.</span>` : nothing}` : nothing}
      </div>
      <div class="scard"><h3>${icon('bulbOff', 20)}All off leaves these on</h3>
        <span class="shint">A night light or a fish tank that “All off” on the dock should never switch off.</span>
        ${this._picker('keep', 'lights and switches', d.keep_on ?? [], ['light', 'switch'], (l) => this._edit((x) => { if (l.length) x.keep_on = l; else delete x.keep_on; }))}
      </div>` : nothing}
      ${part === 'screen' ? html`<div class="scard" data-screen><h3>${icon('dial', 20)}This screen only <span class="muted">kept on this screen, not saved for the others</span></h3>
        ${this._row('Light and dark', 'For the Glass look. Auto follows sunset and sunrise, and a dim room.', this._seg<DarkMode>('Light and dark', getDarkMode(), DARK_MODES, (v) => { setDarkMode(v); sfx('set'); this.requestUpdate(); }))}
        ${this.config.parent_pin && !isWall() ? this._row('A parent’s own phone or tablet', 'No PIN here: the phone’s own lock keeps children out. Never for the wall or a children’s tablet.', this._sw('This screen is a parent’s own: no PIN here', ownDevice(), () => void this._strict('Change this screen?').then((y) => { if (!y) return; setOwnDevice(!ownDevice()); sfx('set'); this.requestUpdate(); }))) : nothing}
        ${!hc?.heartbeat ? nothing : this._row('This is the wall panel', 'The wall panel tells Home Assistant it is running, and is the only screen that uses its camera.', this._sw('This screen is the wall panel', isWall(), () => void this._strict('Change this screen?').then((y) => { if (!y) return; setWall(!isWall()); sfx('set'); this.requestUpdate(); })))}
      </div>` : nothing}
      ${part === 'home' ? html`<div class="scard"><h3>${icon('list', 20)}Words and lists</h3>
        ${this._row('The family is called', 'Used in the greeting, as in “Good morning, everyone”.', this._txt('fam', 'What the family is called', d.family_name ?? '', (v) => this._edit((x) => { if (v) x.family_name = v; else delete x.family_name; }), { ph: 'everyone' }), true)}
        <span class="label">Private words</span><span class="shint">A calendar event with one of these words shows only as a discreet chip.</span>
        ${this._strs('priv', 'private word', d.private ?? [], (l) => this._edit((x) => { if (l.length) x.private = l; else delete x.private; }))}
        <span class="label">The usual shopping</span><span class="shint">One-tap suggestions on the shopping page.</span>
        ${this._strs('usual', 'usual item', d.grocery_usuals ?? [], (l) => this._edit((x) => { if (l.length) x.grocery_usuals = l; else delete x.grocery_usuals; }))}
      </div>` : nothing}`;
  }

  /* ---------------- Pictures: the screensaver, who is there, the painted characters, the record ---------------- */
  private _lib: ArtItem[] | null | undefined;
  private _libBusy = ''; private _zap = ''; private _libShow: 'art' | 'look' = 'art';
  private _cam: CameraWatch | null = null; private _camTick = 0; private _camT?: number; private _camSeen = 0;
  private _night: NightStatus | null = null;
  /** (batch 79) One night of twelve pictures, each from the children's likes (on the record's "_settings" line); a second press puts that night back to three. */
  private _moreRow(cost: number): TemplateResult {
    const set = !!this._night?.more && this._night.on === nextRunDay(), when = set ? 'tonight' : 'at the next 2 am';
    return this._row(`Paint ${MORE_MAX} tonight from their likes`, set
      ? `Set: ${this._night!.more} pictures ${when}, each made from what the children like (about US$${((this._night!.more ?? MORE_MAX) * cost).toFixed(2)}). The night after goes back to three.`
      : `Once: ${MORE_MAX} pictures at the next 2 am, each from one or two of the likes written for each child, about US$${(MORE_MAX * cost).toFixed(2)}. Then three a night again.`,
      html`<button class="pill tap" data-act="night-more" aria-pressed=${String(set)} ?disabled=${!!this._libBusy} @click=${() => void this._paintMore(set ? 3 : MORE_MAX)}>${set ? 'Back to three' : `Paint ${MORE_MAX} tonight`}</button>`);
  }
  private async _paintMore(n: number): Promise<void> {
    this._libBusy = 'more';
    try { const r = await paintMore(this.hass, this.config, n); if (r) this._night = r; this._say(n > 3 ? `${n} pictures will be painted at 2 am from the children’s likes.` : 'Back to three pictures tonight.'); }
    catch { this._say(FAIL_SHOW.save, { bad: true }); }
    finally { this._libBusy = ''; }
  }
  private async _loadLib(): Promise<void> { this._lib = await loadArt(this.hass, artListOf(this._draft)); this._night = await syncNightly(this.hass, this.config); }
  /** Write (or rewrite) the nightly automation in Home Assistant from the saved configuration. A new one is left switched off. */
  private async _setUpNightly(existing?: string): Promise<void> {
    if (!this.hass || this._libBusy) return; this._libBusy = 'night';
    try {
      const body = stamped(nightlyAutomation(this.hass, this.config)); await this.hass.callApi('POST', `config/automation/config/${NIGHTLY_ID}`, body); this._ntHeld = body;
      if (!existing) { await new Promise((r) => window.setTimeout(r, 1500)); const now = mediaHass() ?? this.hass, id = Object.keys(now.states).find((e) => e.startsWith('automation.') && /family hub.*art/i.test(String(now.states[e].attributes.friendly_name ?? ''))); if (id) await this.hass.callService('automation', 'turn_off', { stop_actions: false }, { entity_id: id }); }
      this._say(existing ? 'The nightly artwork has been updated.' : 'Set up. Switch it on when you are ready.');
    } catch { this._say('Home Assistant would not save the automation. Try again.'); }
    finally { this._libBusy = ''; }
  }
  private _camStop(): void { clearInterval(this._camT); this._cam?.stop(); this._cam = null; }
  private async _camTest(): Promise<void> {
    if (this._cam) { this._camStop(); return; }
    const cam = this._cam = new CameraWatch(() => ({ sensitivity: this._draft.art?.camera_sensitivity, margin: this._draft.art?.camera_margin }), () => { this._camSeen = Date.now(); }, () => { this._camTick++; });
    await cam.start();
    if (cam.fault) { this._cam = null; this._camFault = cam.fault; return; }
    this._camFault = '';
    this._camT = window.setInterval(() => { this._camTick++; }, 250);
    void this.updateComplete.then(() => { const box = this.renderRoot.querySelector('.scam'); if (box && cam.video) { cam.video.setAttribute('aria-hidden', 'true'); box.prepend(cam.video); } });
  }
  private _camFault: CamFault = '';
  /** Make the to-do list that records the pictures (Home Assistant's own "Local to-do" list). */
  private async _makeList(): Promise<void> {
    if (!this.hass || this._libBusy) return; this._libBusy = 'list';
    try {
      const f = await this.hass.callApi<{ flow_id: string }>('POST', 'config/config_entries/flow', { handler: 'local_todo', show_advanced_options: false });
      await this.hass.callApi('POST', `config/config_entries/flow/${f.flow_id}`, { todo_list_name: 'Family Hub art' });
      this._say('The picture list is made.'); window.setTimeout(() => void this._loadLib(), 1500);
    } catch { this._say('Home Assistant would not make the list. In Home Assistant: make a Local to-do list called “Family Hub art” (Settings, Devices and services, Helpers).'); }
    finally { this._libBusy = ''; }
  }
  private _pictures(part: 'screen' | 'art'): TemplateResult {
    // the newest states (this pane shows a sensor and an automation as they are now)
    const d = this._draft, a: ArtConfig = d.art ?? {}, S = (mediaHass() ?? this.hass)?.states ?? {};
    const set = (fn: (x: ArtConfig) => void): void => this._edit((c) => { const n = { ...(c.art ?? {}) }; fn(n); if (Object.keys(n).length) c.art = n; else delete c.art; });
    const idle = a.idle_minutes ?? ART_DEFAULTS.idle, every = a.interval_minutes ?? ART_DEFAULTS.interval, src = a.presence ?? 'none';
    const list = artListOf(d), hasList = !!S[list], paint = painter(this.hass, a.painter);
    if (this._lib === undefined && hasList) { this._lib = null; void this._loadLib(); }
    const lib = this._lib ?? [], spend = monthSpend(lib, a.cost ?? ART_DEFAULTS.cost), cap = a.cap ?? ART_DEFAULTS.cap;
    const nightly = Object.keys(S).find((e) => e.startsWith('automation.') && /family hub.*art/i.test(String(S[e].attributes.friendly_name ?? '')));
    const youngest = (d.kids ?? []).map((k) => k.bedtime ?? '20:00').sort()[0];
    const fault: Record<string, TemplateResult> = {
      insecure: html`<b>This screen cannot use its camera yet,</b> because the page is not a secure one (its address starts with http). Either open Home Assistant over https, or, on the kiosk PC, set the Edge policies <i>OverrideSecurityRestrictionsOnInsecureOrigin</i> and <i>VideoCaptureAllowedUrls</i> to this address. Until then the panel wakes by touch.`,
      nocamera: html`<b>No camera was found on this screen.</b> The panel wakes by touch.`,
      denied: html`<b>The browser has not allowed the camera.</b> Allow it for this address in the browser’s site settings, then test again.`,
      busy: html`<b>The camera could not be opened.</b> Something else may be using it.`
    };
    const camFault = this._camFault || (src === 'camera' ? cameraFault() : '');
    const shown = lib.filter((i) => i.kind === this._libShow).sort((x, y) => (x.d < y.d ? 1 : x.d > y.d ? -1 : 0));
    const act = async (it: ArtItem, what: 'fav' | 'hide' | 'del'): Promise<void> => {
      if (!this.hass || this._libBusy) return;
      if (what === 'del' && this._zap !== it.uid) { this._zap = it.uid; return; }
      this._libBusy = it.uid; this._zap = '';
      const ok = what === 'del' ? await deleteArt(this.hass, list, it) : await markArt(this.hass, list, it, what === 'fav' ? { fav: !it.fav } : { hidden: !it.hidden });
      this._libBusy = ''; if (!ok) this._say('Home Assistant did not answer. Try again.'); await this._loadLib();
    };
    if (part === 'screen') return html`
      <div class="scard"><h3>${icon('moon', 20)}Screensaver</h3>
        <p class="sintro">With nobody using it, the panel fades into artwork and a clock. The touch that wakes it presses nothing else.</p>
        ${this._row('Show the artwork after', 'With no touch, and nobody near.', this._seg('Show the artwork after', idle, [[0, 'Never'], [1, '1 min'], [3, '3 min'], [5, '5 min'], [10, '10 min'], [15, '15 min']], (v) => set((x) => { x.idle_minutes = v; })))}
        ${idle ? this._row('Each picture stays', '', this._seg('Each picture stays', every, [[1, '1 min'], [3, '3 min'], [5, '5 min'], [10, '10 min'], [30, '30 min']], (v) => set((x) => { x.interval_minutes = v; }))) : nothing}
        ${idle ? this._row('The pictures', 'An upright screen always frames them.', this._seg('How the pictures show', a.frame ?? 'full', [['full', 'Fill the screen'], ['mat', 'Framed on a mat']], (v) => set((x) => { if (v === 'full') delete x.frame; else x.frame = v; }))) : nothing}
        <span class="shint">${youngest ? `From ${t12(youngest)} (the earliest bedtime) until morning, the pictures are dimmed and warm, with a dim clock.` : ''} It never comes up over a timer, an alarm, a call, an open sheet or the keyboard.</span>
      </div>
      <div class="scard"><h3>${icon('home', 20)}Wake when someone walks up</h3>
        ${this._row('The panel knows someone is there from', '', this._seg('Presence source', src, [['none', 'Touch only'], ['sensor', 'A sensor'], ['camera', 'This screen’s camera']], (v) => { this._camStop(); set((x) => { if (v === 'none') { delete x.presence; } else x.presence = v; }); }))}
        ${src === 'sensor' ? html`<span class="shint">Any occupancy, motion or presence sensor in Home Assistant.</span>
          ${this._picker('presence', 'sensors', a.presence_entity ? [a.presence_entity] : [], ['binary_sensor'], (l) => set((x) => { const pick = l.filter((e) => e !== a.presence_entity).pop() ?? (l.includes(a.presence_entity ?? '') ? a.presence_entity : undefined); if (pick) x.presence_entity = pick; else delete x.presence_entity; }))}
          ${a.presence_entity && S[a.presence_entity] ? html`<span class="stag" role="status">Right now: ${S[a.presence_entity].state === 'on' ? 'someone is there' : 'nobody there'}</span>` : nothing}` : nothing}
        ${src === 'camera' ? html`
          <span class="shint">Only the wall panel uses its camera, never a phone or tablet. It looks for movement twice a second; nothing is recorded or sent. The camera light stays on.</span>
          ${camFault ? html`<div class="snote" role="note"><span>${fault[camFault]}</span></div>` : nothing}
          ${this._row('How little movement counts', 'Higher notices smaller movements.', this._step('Camera sensitivity', a.camera_sensitivity ?? ART_DEFAULTS.sensitivity, (v) => set((x) => { x.camera_sensitivity = v; }), { min: 1, max: 10 }))}
          ${this._row('Ignore the edges', 'So a doorway or a window at the side does not wake it.', this._step('Ignore the edges', a.camera_margin ?? ART_DEFAULTS.margin, (v) => set((x) => { x.camera_margin = v; }), { min: 0, max: 40, step: 5, unit: '%' }))}
          ${this._row('Try it', 'Shows what the camera sees, on this screen only.', html`<button class="pill tap" data-act="cam-test" @click=${() => void this._camTest()}>${this._cam ? 'Stop' : 'Test the camera'}</button>`)}
          ${this._cam ? html`<div class="scam" style="--m:${a.camera_margin ?? ART_DEFAULTS.margin}%"><i class="sarea" aria-hidden="true"></i><span class="smeter" role="status" data-on=${String(Date.now() - this._camSeen < 1500)}>${Date.now() - this._camSeen < 1500 ? 'Movement seen' : 'Still'} · ${(this._cam.level * 100).toFixed(1)}% (wakes at ${(threshold(a.camera_sensitivity) * 100).toFixed(1)}%)</span></div>` : nothing}` : nothing}
      </div>
      <div class="scard"><h3>${icon('bulb', 20)}Screen brightness <span class="muted">optional</span></h3>
        <span class="shint">The light or number that sets this screen’s backlight, if there is one. The screen is never switched off.</span>
        ${this._picker('backlight', 'lights and numbers', a.backlight ? [a.backlight] : [], ['light', 'number'], (l) => set((x) => { const pick = l.filter((e) => e !== a.backlight).pop(); if (pick) x.backlight = pick; else delete x.backlight; }), (e) => backlightOk(e, this._draft, true))}
        ${a.backlight ? html`${this._row('While the artwork shows', '', this._step('Brightness with the artwork', a.backlight_art ?? ART_DEFAULTS.dimArt, (v) => set((x) => { x.backlight_art = v; }), { min: 5, max: 100, step: 5, unit: '%' }))}
          ${this._row('At night', '', this._step('Brightness at night', a.backlight_night ?? ART_DEFAULTS.dimNight, (v) => set((x) => { x.backlight_night = v; }), { min: 1, max: 100, step: 1, unit: '%' }))}` : nothing}
      </div>`;
    return html`
      <div class="scard"><h3>${icon('palette', 20)}The painter</h3>
        ${paint ? html`<span class="shint">Pictures are painted by <b>${this._name(paint)}</b>, in Home Assistant. The key stays there.</span>` : html`<div class="snote" role="note"><span><b>No painter yet.</b> Add an AI Task entity that can make images (for example through the OpenAI integration) in Home Assistant.</span></div>`}
        ${hasList ? nothing : html`<div class="snote" role="note"><span><b>The picture list is missing.</b> Every picture is noted in a to-do list called “${list}”, so its cost can be counted and you can remove any of them.</span><button class="pill tap" data-act="make-list" ?disabled=${!!this._libBusy} @click=${() => void this._makeList()}>Make the list</button></div>`}
        ${this._row('Stop at', `This month: ${spend.n} picture${spend.n === 1 ? '' : 's'}, about US$${spend.usd.toFixed(2)}.`, this._step('Monthly limit', cap, (v) => set((x) => { x.cap = v; }), { min: 0, max: 200, step: 5, say: (v) => `US$${v} a month` }))}
        ${this._row('A picture is reckoned at', 'An estimate: check it against your OpenAI bill.', this._step('Cost of one picture', Math.round((a.cost ?? ART_DEFAULTS.cost) * 100), (v) => set((x) => { x.cost = v / 100; }), { min: 1, max: 200, step: 1, say: (v) => `US$${(v / 100).toFixed(2)}` }))}
        ${this._row('New looks a day, each child', 'In the style studio. Looks made before are free.', this._step('New looks a day', a.looks_per_day ?? ART_DEFAULTS.looks, (v) => set((x) => { x.looks_per_day = v; }), { min: 0, max: 10 }))}
        ${nightly ? html`${this._row('Three new artworks every night', `At 2 am, about US$${(3 * (a.cost ?? ART_DEFAULTS.cost)).toFixed(2)} a night. ${S[nightly].attributes.last_triggered ? `Last ran ${new Date(String(S[nightly].attributes.last_triggered)).toLocaleString('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.` : 'Has not run yet.'}${this._night?.d ? ` ${this._night.made ?? 0} painted on ${this._night.d}. ${this._night.note ?? ''}` : ''}`, this._sw('Nightly artwork', S[nightly].state === 'on', () => { void Promise.resolve(this.hass?.callService('automation', S[nightly].state === 'on' ? 'turn_off' : 'turn_on', {}, { entity_id: nightly })).then(() => window.setTimeout(() => this.requestUpdate(), 600)); }))}
          ${this._nightStat(nightly)}`
          : this._row('Three new artworks every night', nightlyMissing(this.hass, this.config) || `Painted in Home Assistant at 2 am from the saved character sheets, about US$${(3 * (a.cost ?? ART_DEFAULTS.cost)).toFixed(2)} a night. It is set up switched off.`, html`<button class="pill tap" data-act="night-setup" ?disabled=${!!this._libBusy || !!nightlyMissing(this.hass, this.config)} @click=${() => void this._setUpNightly()}>Set it up</button>`)}
        ${nightly ? this._moreRow(a.cost ?? ART_DEFAULTS.cost) : nothing}
        ${paint ? this._row('Pictures for new jobs and events', 'One small request a night, only when something is new. A picture you choose always wins.', this._sw('Pictures for new jobs and events', a.pictures !== false, () => set((x) => { if (x.pictures === false) delete x.pictures; else x.pictures = false; }))) : nothing}
        ${nightly ? this._row('The artwork is painted', '', this._seg('Artwork style', a.style ?? 'look', [['look', 'In the panel’s look'], ['house', 'In the house style']], (v) => set((x) => { if (v === 'look') delete x.style; else x.style = v; }))) : nothing}
      </div>
      <div class="scard"><h3>${paneIcon('kid', 20)}The children’s characters</h3>
        <span class="shint">A character sheet gives a child his painted character and studio looks. The sheet and words stay in Home Assistant.</span>
        ${(d.kids ?? []).map((k, i) => html`<div class="sitem" style="align-items:flex-start;flex-wrap:wrap">
          <span class="spic">${decodeLook(S[kidEntities(k).avatar]?.state, k.look ? decodeLook(k.look) : {}).img ? html`<fh-pic .media=${decodeLook(S[kidEntities(k).avatar]?.state, k.look ? decodeLook(k.look) : {}).img}></fh-pic>` : k.name[0]}</span>
          <span style="flex:1;min-width:220px;display:flex;flex-direction:column;gap:6px"><b>${k.name}</b>
            ${this._txt(`sheet.${i}`, `${k.name}’s character sheet, a file in Home Assistant’s media`, k.sheet ?? '', (v) => this._edit((c) => { const x = c.kids![i]; if (v.trim()) x.sheet = v.trim(); else delete x.sheet; }), { ph: 'Character sheet file, e.g. sheet.png', cls: 'sgrow', pic: true })}
            ${this._txt(`about.${i}`, `A few words about ${k.name} for the painter`, k.about ?? '', (v) => this._edit((c) => { const x = c.kids![i]; if (v) x.about = v; else delete x.about; }), { ph: 'A few words for the painter: age, hair, eyes, build', cls: 'sgrow', max: 400 })}
            ${this._txt(`likes.${i}`, `What ${k.name} likes, for the nightly artwork`, k.likes ?? '', (v) => this._edit((c) => { const x = c.kids![i]; if (v) x.likes = v; else delete x.likes; }), { ph: 'What he likes: swimming, dragons, trucks…', cls: 'sgrow', max: 200 })}</span></div>`)}
      </div>
      <div class="scard"><h3>Every picture <span class="muted">${lib.length}</span></h3>
        ${this._seg('Which pictures', this._libShow, [['art', `Artwork (${lib.filter((i) => i.kind === 'art').length})`], ['look', `Looks (${lib.filter((i) => i.kind === 'look').length})`]], (v) => { this._libShow = v; this._zap = ''; })}
        ${shown.length ? html`<div class="slib" role="list">${shown.slice(0, 60).map((it) => html`<div class="sart" role="listitem" ?data-hidden=${it.hidden}>
          <fh-pic .media=${it.file} .label=${`${it.theme ?? (it.kind === 'look' ? 'A look' : 'Artwork')}, ${it.who.join(' and ')}`}></fh-pic>
          <span class="scap">${it.theme ?? it.who.join(', ')}<small>${it.d}${it.who.length && it.theme ? ` · ${it.who.join(', ')}` : ''}</small></span>
          <span class="sacts">${it.kind === 'art' ? html`<button class="sico tap" aria-pressed=${String(!!it.fav)} aria-label=${it.fav ? 'A favourite. Tap to undo' : 'Make it a favourite'} @click=${() => void act(it, 'fav')}>${icon('star', 20)}</button>
            <button class="sico tap" aria-pressed=${String(it.hidden)} aria-label=${it.hidden ? 'Hidden. Tap to show it again' : 'Hide it from the screensaver'} @click=${() => void act(it, 'hide')}>${icon('moon', 20)}</button>` : nothing}
            <button class="sico tap bad" data-sure=${String(this._zap === it.uid)} aria-label=${this._zap === it.uid ? 'Tap again to delete it for good' : 'Delete'} @click=${() => void act(it, 'del')}>${this._zap === it.uid ? 'Sure?' : icon('bin', 20)}</button></span></div>`)}</div>`
          : html`<span class="shint">${hasList ? (this._libShow === 'art' ? 'No artwork yet. The screensaver shows the clock on the panel’s own wallpaper until there is some.' : 'No looks have been painted yet.') : ''}</span>`}
      </div>`;
  }

  private _speakers(): string[] {
    const d = this._draft, ids = new Set<string>(d.music_players ?? []);
    for (const f of d.music_map ?? []) for (const r of f.rooms ?? []) { if (r.player) ids.add(r.player); for (const z of r.zones ?? []) ids.add(z.player); }
    if (!ids.size) for (const e of Object.keys(this.hass?.states ?? {})) if (e.startsWith('media_player.') && (this.hass?.entities?.[e] as { platform?: string } | undefined)?.platform === 'music_assistant') ids.add(e);
    for (const m of d.music_moments ?? []) if (Array.isArray(m.rooms)) m.rooms.forEach((r) => ids.add(r));
    return [...ids];
  }
  private _music(): TemplateResult {
    const d = this._draft, DEFAULTS: MomentConfig[] = [{ name: 'Dinner', find: 'dinner' }, { name: 'Dance', find: 'dance hits' }, { name: 'Tidy-up', find: 'motivation' }, { name: 'Wind down', find: 'sleep sounds' }];
    const list = d.music_moments, shown = list?.length ? list : DEFAULTS, spk = this._speakers();
    const set = (fn: (l: MomentConfig[]) => void): void => this._edit((x) => { if (!x.music_moments?.length) x.music_moments = clone(DEFAULTS); fn(x.music_moments); });
    return html`<p class="sintro">A moment is one press on the mixing desk that plays something for an occasion.${(d.music_views ?? []).includes('desk') ? '' : ' The pads are on the Desk view: switch it on under “Ways to see the rooms”.'}</p>
      <div class="scard"><h3>Moments ${list?.length ? nothing : html`<span class="muted">the four starters, until you change them</span>`}</h3>
        ${shown.slice(0, 4).map((m, n, all) => { const where = m.rooms === 'all' ? 'all' : Array.isArray(m.rooms) && m.rooms.length ? 'some' : 'focus', rooms = Array.isArray(m.rooms) ? m.rooms : [], open = this._open === n;
          const sum = [m.find || (m.uri ? 'One exact thing' : 'Nothing to play yet'), where === 'all' ? 'every room' : where === 'some' ? rooms.map((r) => this._name(r)).join(' and ') : 'the room in focus', m.volume === undefined ? '' : `${m.volume}%`].filter(Boolean).join(' · ');
          if (!open) return html`<div class="sitem" data-moment=${n}><button class="sjob tap sgrow" aria-expanded="false" aria-label=${`Change ${m.name || 'this moment'}`} @click=${() => { this._open = n; }}><span class="spic" aria-hidden="true">${m.icon || '🎵'}</span><span class="sgrow" style="display:flex;flex-direction:column;min-width:0;line-height:1.3"><span class="sname">${m.name || 'New moment'}</span><span class="shint" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sum}</span></span></button>
            ${this._move(m.name || 'moment', n, all.length, (to) => set((l) => { const [x] = l.splice(n, 1); l.splice(to, 0, x); }))}</div>`;
          return html`<div class="sform" data-moment=${n} role="group" aria-label=${m.name || 'New moment'}>
            ${this._row('Name', '', html`${this._txt(`mo.${n}.icon`, `Picture for ${m.name || 'this moment'} (an emoji)`, m.icon ?? '', (v) => set((l) => { if (v) l[n].icon = v; else delete l[n].icon; }), { cls: 'pic', ph: '🎵', pic: true, max: 16 })}${this._txt(`mo.${n}.name`, `Moment ${n + 1} name`, m.name, (v) => set((l) => { l[n].name = v; }), { ph: 'Name', bad: !m.name.trim() })}`, true)}
            ${this._row('What to play', m.uri && !m.find ? 'This moment plays one exact thing, set in YAML. Typing here searches for something instead.' : 'Searched for in your music.', this._txt(`mo.${n}.find`, `What ${m.name || 'this moment'} plays`, m.find ?? '', (v) => set((l) => { l[n].find = v; if (v) delete l[n].uri; }), { ph: m.uri ? cut(m.uri, 30) : 'e.g. dinner jazz' }), true)}
            ${this._row('Kind', '', this._seg<string>(`Kind of music for ${m.name}`, m.kind ?? 'playlist', [['playlist', 'Playlist'], ['album', 'Album'], ['artist', 'Artist'], ['radio', 'Radio']], (v) => set((l) => { if (v === 'playlist') delete l[n].kind; else l[n].kind = v; })))}
            ${this._row('Where', where === 'focus' ? 'Plays in the room chosen on the Music page.' : '', this._seg<string>(`Where ${m.name} plays`, where, [['focus', 'Room in focus'], ['all', 'Every room'], ['some', 'Chosen rooms']], (v) => set((l) => { if (v === 'focus') delete l[n].rooms; else if (v === 'all') l[n].rooms = 'all'; else l[n].rooms = spk.slice(0, 1); })))}
            ${where === 'some' ? html`<div class="schips" role="group" aria-label=${`Rooms for ${m.name}`}>${spk.map((id) => html`<button class="tap" aria-pressed=${String(rooms.includes(id))} @click=${() => set((l) => { const r = Array.isArray(l[n].rooms) ? (l[n].rooms as string[]) : []; l[n].rooms = r.includes(id) ? r.filter((x) => x !== id) : [...r, id]; })}>${this._name(id)}</button>`)}</div>` : nothing}
            ${this._row('Volume', m.volume === undefined ? 'Left as the room already is.' : 'Set when the moment starts.', html`<div class="schips"><button class="tap" aria-pressed=${String(m.volume === undefined)} aria-label=${`Leave the volume as it is for ${m.name}`} @click=${() => set((l) => { if (l[n].volume === undefined) l[n].volume = 30; else delete l[n].volume; })}>As it is</button></div>
              ${m.volume === undefined ? nothing : this._range(`Volume for ${m.name}`, m.volume, (v) => set((l) => { l[n].volume = v; }))}`)}
            ${this._row('Shuffle', '', this._sw(`Shuffle ${m.name}`, !!m.shuffle, () => set((l) => { if (l[n].shuffle) delete l[n].shuffle; else l[n].shuffle = true; })))}
            <div class="sbtns"><button class="pill tap danger" data-act="moment-remove" @click=${() => { set((l) => { l.splice(n, 1); }); this._open = -1; }}>${icon('bin', 18)}Remove</button><span style="flex:1"></span><button class="pill tap" data-act="moment-close" @click=${() => { this._open = -1; }}>Close</button></div>
          </div>`; })}
        ${shown.length < 4 ? html`<div><button class="pill tap" data-act="moment-add" @click=${() => { const n = shown.length; set((l) => { l.push({ name: '', find: '' }); }); this._open = n; this._focusSoon(`mo.${n}.name`); }}>${icon('plus', 18)}Add a moment</button></div>` : html`<span class="shint">The desk has room for four moments.</span>`}
        <span class="shint">A pad changed on a screen’s own Music page keeps its music there.</span>
      </div>
      <div class="scard" data-views><h3>Ways to see the rooms</h3>
        <span class="shint">House is always offered; these are added to its view button.</span>
        ${(() => { /* a list naming House or Scene is the whole list (Scene off: House and the others); otherwise it holds only the others and Scene is on, as it always was */
          const sceneOn = (v: string[] | undefined): boolean => !(v ?? []).some((x) => x === 'house' || x === 'scene') || (v ?? []).includes('scene');
          const write = (x: FamilyHubConfig, scene: boolean, on: Set<string>): void => { const next = ['dial', 'desk', 'cables', 'list'].filter((v) => on.has(v)); if (!scene) x.music_views = ['house', ...next]; else if (next.length) x.music_views = next; else delete x.music_views; };
          return ([['scene', 'Scene', 'The theme comes alive: boats or planets, sailed to play together.'], ['dial', 'Dial', 'One big knob and a tuner.'], ['desk', 'Desk', 'Faders, a jog wheel and the four moment pads.'], ['cables', 'Crate', 'Records, a turntable and cables.'], ['list', 'List', 'Plain tiles.']] as const).map(([id, name, about]) =>
            this._row(name, about, this._sw(`${name} view`, id === 'scene' ? sceneOn(d.music_views) : (d.music_views ?? []).includes(id), () => this._edit((x) => { const on = new Set(x.music_views ?? []), scene = sceneOn(x.music_views); if (id === 'scene') { write(x, !scene, on); return; } if (on.has(id)) on.delete(id); else on.add(id); write(x, scene, on); })))); })()}
      </div>
      <div class="scard" data-musichome><h3>Back to Music while it plays</h3>
        <span class="shint">${(d.music_home ?? []).length ? 'When one of these is playing music, an untouched panel goes to the Music page. Music anywhere else leaves it on the planner.' : 'Any speaker playing music brings an untouched panel to the Music page. Choose speakers to narrow it.'}</span>
        <div class="schips" role="group" aria-label="Speakers that bring the panel to Music">${spk.map((id) => html`<button class="tap" aria-pressed=${String((d.music_home ?? []).includes(id))} @click=${() => this._edit((x) => { const on = new Set(x.music_home ?? []); if (on.has(id)) on.delete(id); else on.add(id); if (on.size) x.music_home = [...on]; else delete x.music_home; })}>${this._name(id)}</button>`)}</div>
        ${this._row('After', 'How long untouched before it goes there.', this._step('Back to Music after', d.music_home_seconds ?? 15, (v) => this._edit((x) => { if (v === 15) delete x.music_home_seconds; else x.music_home_seconds = v; }), { min: 5, max: 120, step: 5, unit: 's' }))}
        <span class="shint" data-plannerhome>${(d.idle_seconds ?? 30) > 0 ? `Back to the planner is ${d.idle_seconds ?? 30} s, set in the card’s YAML (see Advanced)` : 'The panel does not go back to the planner by itself: that is set in the card’s YAML (see Advanced)'}</span>
      </div>
      <div class="scard"><h3>Timers and calls</h3>
        ${this._row('Sleep timer', 'How long the Music page’s sleep timer runs.', this._step('Sleep timer', d.music_sleep_minutes ?? 30, (v) => this._edit((x) => { x.music_sleep_minutes = v; }), { min: 5, max: 180, step: 5, unit: 'min' }))}
        ${this._row('Call volume', 'How loudly “Call a room” speaks.', this._range('Call volume', d.call_volume ?? 70, (v) => this._edit((x) => { x.call_volume = v; })))}
        ${this._row('Tidy-up music', 'The song or playlist for timed jobs with music.', this._txt('tidy', 'Tidy-up music', d.tidy_song ?? '', (v) => this._edit((x) => { if (v) x.tidy_song = v; else delete x.tidy_song; }), { ph: 'e.g. Housework Hits' }), true)}
      </div>`;
  }

  /** The babysitter page as two plain lists, however it was written (lines such as "Dad: 0400 000 000" are contacts). */
  private _sitter(): { contacts: { name: string; phone: string }[]; notes: string[] } {
    const b = this._draft.babysitter ?? {}, phone = /^(.{1,40}?):\s*(\+?[\d ()-]{8,})$/;
    return { contacts: [...(b.contacts ?? []), ...(b.lines ?? []).map((l) => phone.exec(l)).filter((m): m is RegExpExecArray => !!m).map((m) => ({ name: m[1], phone: m[2].trim() }))], notes: [...(b.lines ?? []).filter((l) => !phone.test(l)), ...(b.notes ?? [])] };
  }
  private _setSitter(fn: (s: { contacts: { name: string; phone: string }[]; notes: string[] }) => void): void {
    const s = this._sitter(); fn(s);
    this._edit((x) => { const b = (x.babysitter = x.babysitter ?? {}); delete b.lines; if (s.contacts.length) b.contacts = s.contacts; else delete b.contacts; if (s.notes.length) b.notes = s.notes; else delete b.notes; });
  }
  private async _testAlert(): Promise<void> {
    const e = this._draft.emergency; if (!e?.notify?.length || !this.hass || this._busy) return;
    this._busy = 'test'; this._sure = '';
    const res = await Promise.allSettled(e.notify.map((svc) => { const [dom, s] = svc.includes('.') ? svc.split('.') : ['notify', svc]; return inTime(this.hass!.callService(dom, s, { title: 'Family Hub test', message: 'This is only a test of the alert button on the family panel. Nothing is wrong.' })); }));
    const bad = res.filter((r) => r.status === 'rejected').length;
    this._busy = '';
    this._say(bad ? `${bad} of ${res.length} phones did not get the test. Check the names below.` : `Test sent to ${res.length} phone${res.length === 1 ? '' : 's'}.`, { bad: !!bad });
  }
  private _people(part: 'parents' | 'info' | 'phones' | 'ask'): TemplateResult {
    const d = this._draft, b = d.babysitter ?? {}, e = d.emergency, s = this._sitter();
    const svcs = Object.keys(this.hass?.services?.notify ?? {}).filter((n) => !['notify', 'persistent_notification', 'send_message'].includes(n)).map((n) => `notify.${n}`), to = e?.notify ?? [];
    const setE = (fn: (e: NonNullable<Cfg['emergency']>) => void): void => this._edit((x) => { x.emergency = x.emergency ?? { notify: [] }; fn(x.emergency); if (!x.emergency.notify.length && !x.emergency.who && !x.emergency.message) delete x.emergency; });
    const setB = (fn: (b: NonNullable<Cfg['babysitter']>) => void): void => this._edit((x) => { fn(x.babysitter = x.babysitter ?? {}); });
    if (part === 'parents') return html`<div class="scard"><h3>${paneIcon('kid', 20)}Who gives medicines</h3>
        <span class="shint">Offered by name when a dose is recorded.</span>
        ${this._strs('parent', 'parent', d.parents ?? [], (l) => this._edit((x) => { x.parents = l; }))}
      </div>`;
    if (part === 'info') return html`
      <div class="scard"><h3>${icon('info', 20)}House info <span class="muted">for babysitters and visitors</span></h3>
        ${this._row('Title', '', this._txt('sit.title', 'Title of House info', b.title ?? '', (v) => setB((x) => { if (v) x.title = v; else delete x.title; }), { ph: 'House info' }), true)}
        ${this._row('Address', 'Read out to emergency services: “You are at …”.', this._txt('sit.addr', 'Address', b.address ?? '', (v) => setB((x) => { if (v) x.address = v; else delete x.address; }), { ph: 'Street address' }), true)}
        <span class="label">Who to ring</span>
        ${s.contacts.map((c, n) => html`<div class="sitem">${this._txt(`sit.c.${n}.name`, `Contact ${n + 1} name`, c.name, (v) => this._setSitter((x) => { x.contacts[n].name = v; }), { cls: 'sgrow', ph: 'Name' })}${this._txt(`sit.c.${n}.phone`, `Contact ${n + 1} number`, c.phone, (v) => this._setSitter((x) => { x.contacts[n].phone = v; }), { cls: 'sgrow', ph: 'Phone number' })}${this._del(`Remove ${c.name || 'this contact'}`, () => this._setSitter((x) => { x.contacts.splice(n, 1); }))}</div>`)}
        <div><button class="pill tap" @click=${() => { this._setSitter((x) => { x.contacts.push({ name: '', phone: '' }); }); this._focusSoon(`sit.c.${s.contacts.length}.name`); }}>${icon('plus', 18)}Add a contact</button></div>
        <span class="label">Wi-Fi for visitors</span>
        ${this._row('Network', '', this._txt('sit.wifi', 'Wi-Fi network', b.wifi?.name ?? '', (v) => setB((x) => { if (v) x.wifi = { ...(x.wifi ?? {}), name: v }; else delete x.wifi; })), true)}
        ${b.wifi ? this._row('Password', 'Hidden behind the PIN on House info.', this._txt('sit.wifipw', 'Wi-Fi password', b.wifi.password ?? '', (v) => setB((x) => { if (v) x.wifi!.password = v; else delete x.wifi!.password; })), true) : nothing}
        <span class="label">Good to know</span>
        ${this._strs('sit.note', 'note', s.notes, (l) => this._setSitter((x) => { x.notes = l; }))}
      </div>`;
    if (part === 'phones') return html`
      <div class="scard"><h3>${icon('alert', 20)}The alert button</h3>
        <span class="shint">The red hold-to-send button on House info. It sounds even on silent.</span>
        ${this._row('It says “Alert …”', '', this._txt('sos.who', 'Who the alert button names', e?.who ?? '', (v) => setE((x) => { if (v) x.who = v; else delete x.who; }), { ph: 'the parents' }), true)}
        <span class="label">Phones to alert</span>
        <div class="spick" role="group" aria-label="Phones to alert">${[...new Set([...svcs, ...to])].map((id) => html`<button class="tap" aria-pressed=${String(to.includes(id))} @click=${() => setE((x) => { x.notify = x.notify.includes(id) ? x.notify.filter((n) => n !== id) : [...x.notify, id]; })}><span class="sbox2" aria-hidden="true">${to.includes(id) ? icon('check', 16) : nothing}</span><span><b>${id.replace(/^notify\.(mobile_app_)?/, '').replace(/_/g, ' ')}</b><small>${svcs.includes(id) ? id : 'Not found in Home Assistant'}</small></span></button>`)}</div>
        ${svcs.length || to.length ? nothing : html`<span class="shint">No phones yet: install the Home Assistant app on a phone and sign in, and it appears here.</span>`}
        ${to.length ? this._sure === 'test'
          ? html`<div class="snote" role="alertdialog" aria-label="Send a test alert"><span><b>Send a test to ${to.length} phone${to.length === 1 ? '' : 's'} now?</b> It is an ordinary message that says it is only a test.</span><div class="sbtns" style="justify-content:flex-start"><button class="pill tap primary" data-act="test-send" ?disabled=${!!this._busy} @click=${() => void this._testAlert()}>Send the test</button><button class="pill tap" @click=${() => { this._sure = ''; }}>Cancel</button></div></div>`
          : html`<div><button class="pill tap" data-act="test" ?disabled=${!!this._busy || this._dirty} @click=${() => { this._sure = 'test'; }}>Send a test…</button>${this._dirty ? html` <span class="shint">Save first.</span>` : nothing}</div>` : nothing}
      </div>
      ${this._digestCard(svcs)}
      ${this._approveCard(svcs)}`;
    return html`
      <div class="scard"><h3>${icon('ask', 20)}Ask and the internet</h3>
        ${d.chat?.agent ? this._row('Ask’s name', 'The name on the speech-bubble button.', this._txt('chat.name', 'What Ask is called', d.chat.name ?? '', (v) => this._edit((x) => { if (v) x.chat!.name = v; else delete x.chat!.name; }), { ph: 'Ask' }), true) : html`<span class="shint">Ask (the children’s AI helper) is not set up. It is added in YAML, with a conversation agent from Home Assistant.</span>`}
        ${d.chat?.agent ? html`<span class="shint">What it may talk about is set on its agent in Home Assistant; after-bedtime PIN is under PIN.</span>` : nothing}
        ${this._row('Look up places', 'Suggest addresses from the internet while adding an event.', this._sw('Look up places on the internet', d.address_search !== false, () => this._edit((x) => { if (x.address_search === false) delete x.address_search; else x.address_search = false; })))}
      </div>`;
  }

  /* ---------------- Health (R1.5): read only ---------------- */

  private async _healthRead(): Promise<void> {
    if (this._hbusy) return;
    this._hbusy = true; this._tick++;
    try { this._hreads = await readHealth(this.hass, this.config); } finally { this._hbusy = false; this._tick++; }
  }
  private _health(): TemplateResult {
    const groups = healthGroups({ hass: this.hass, cfg: this.config, reads: this._hreads, cals: this.cals, version: this.version });
    const sum = healthSummary(groups);
    (window as Window & { __fhHealth?: () => string }).__fhHealth = () => healthText(healthGroups({ hass: this.hass, cfg: this.config, reads: this._hreads, cals: this.cals, version: this.version }));
    const mark = (m: Mark, size = 22): TemplateResult => html`<span class="hmark" data-mark=${m} role="img" aria-label=${MARK_SAY[m]}>${icon(MARK_IC[m], size)}</span>`;
    const when = this._hreads ? fmtTime(new Date(this._hreads.at)) : '';
    return html`<div class="hsum" data-mark=${sum.mark} role="status">${mark(sum.mark, 28)}<span class="sgrow"><b>${sum.words}</b>${sum.which ? html`<span class="hwhich">${sum.which}</span>` : nothing}<span class="shint">${this._hbusy ? 'Checking now…' : when ? `Checked at ${when}. Everything else is as this screen sees it now.` : 'Checking now…'}</span></span>
        <button class="pill tap" data-act="health-again" ?disabled=${this._hbusy} @click=${() => { sfx('tap'); void this._healthRead(); }}>Check again</button></div>
      ${groups.map((g) => html`<div class="scard" data-group=${g.id}><h3>${HEALTH_GROUP_IC[g.id] ? icon(HEALTH_GROUP_IC[g.id], 20) : nothing}${g.title}</h3>
        <div class="hrows">${g.rows.map((r) => html`<div class="hrow" data-row=${r.id} data-mark=${r.mark}>${mark(r.mark)}<b>${r.name}</b><span>${this._hwords(r)}</span></div>`)}</div></div>`)}
      <span class="shint">Read only. A screen that has stopped altogether can’t report itself: the wall’s restart and Home Assistant’s notices cover that.</span>`;
  }

  /** A row's words; (batch 25) each name it links is a button that opens the section holding that automation's "Update it", and the
   *  note reminders' own button follows, only on a screen that can save. */
  private _hwords(r: HealthRow): TemplateResult | string {
    if (!r.links?.length && !r.act) return r.words;
    const parts: (string | TemplateResult)[] = []; let rest = r.words;
    for (const l of r.links ?? []) {
      const at = rest.indexOf(l.name); if (at < 0) continue;
      parts.push(rest.slice(0, at), html`<button class="hlink tap" data-auto=${l.key} @click=${() => this._autoGo(l.key)}>${l.name}</button>`); rest = rest.slice(at + l.name.length);
    }
    parts.push(rest);
    return html`${parts}${r.act && !this._ro ? html` <button class="pill tap" data-act="auto-sync" data-auto=${r.act.key} ?disabled=${this._autoBusy} @click=${() => void this._notesSync()}>${r.act.label}</button>` : nothing}`;
  }
  /** Opens the section whose card holds the named automation's "Update it": the spoken cues on a child whose cues are on. */
  private _autoGo(key: AutoKey): void {
    const home = AUTOS.find((a) => a.key === key)?.home;
    if (key === 'cues') { const i = (this.config.kids ?? []).findIndex((k) => k.cues?.on); if (i >= 0) { this._kid = i; this._ktab = 'about'; } }
    if (home === 'people' || home === 'children' || home === 'pictures' || home === 'rewards') this._go(home);
  }
  private _autoBusy = false;
  private async _notesSync(): Promise<void> {
    if (!this.hass || this._autoBusy || this._ro) return; this._autoBusy = true; this._tick++;
    try { const did = await syncNotes(mediaHass() ?? this.hass, this.config); this._say(did === 'made' ? 'Set up. A note’s reminder now goes to the phones at its time.' : did === 'updated' ? 'The note reminders have been updated.' : 'No phone is set for reminders.'); }
    catch { this._say('Home Assistant would not save the note reminders. It needs an administrator.', { bad: true }); }
    finally { this._autoBusy = false; this._tick++; void this._healthRead(); }
  }

  private _advanced(): TemplateResult {
    const c = this.config as unknown as Record<string, unknown>, a = this._access, kids = this.config.kids ?? [];
    const say = (v: unknown): string => v === undefined ? 'Not set' : typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v)
      : Array.isArray(v) ? (v.length ? cut(v.map((x) => (typeof x === 'string' ? x : (x as { entity?: string; name?: string })?.entity ?? (x as { name?: string })?.name ?? '…')).join(', '), 160) : 'None') : cut(Object.entries(v as Record<string, unknown>).filter(([k]) => !/password|pin/i.test(k)).map(([k, x]) => `${k}: ${typeof x === 'object' ? '…' : String(x)}`).join(', '), 160);
    const versions = [...this._hist, ...(a?.previous && !this._hist.some((h) => same(h.config, a.previous!.config)) ? [a.previous] : [])];
    const path = this.hass ? dashPath(this.hass) : null;
    return html`<p class="sintro">The calendars, lists, speakers and scripts the panel uses. Changed in the card’s YAML, not here.</p>
      <div class="scard"><h3>Where this is saved</h3>
        <div class="sadv"><b>Dashboard</b><span>${path ?? 'The default dashboard'}</span><b>You are</b><span>${this.hass?.user?.name ?? 'Unknown'}${this.hass?.user?.is_admin ? ' (administrator)' : ' (not an administrator)'}</span><b>Settings can save</b><span>${a ? (a.ok ? 'Yes' : `No: ${BLOCKED[a.why ?? 'offline'][0].toLowerCase()}`) : 'Checking…'}</span></div>
      </div>
      <div class="scard"><h3>Restore an earlier version</h3>
        <span class="shint">The last five saves on this screen, and the one before the latest change in the dashboard. Restoring never changes the PIN.</span>
        ${versions.map((v) => { const id = `restore:${v.from}:${v.t}`; return html`<div class="sitem" data-version=${v.t}><span class="sgrow" style="display:flex;flex-direction:column;line-height:1.3"><span class="sname">${when(v.t)}</span><span class="shint">${v.from === 'dashboard' ? 'Kept in the dashboard: the card before the latest change' : `Before a change to ${v.what}`}</span></span>
          ${this._sure === id ? html`<button class="pill tap primary" data-act="restore-yes" ?disabled=${!!this._busy || this._ro} @click=${() => this._restore(v)}>Yes, restore it</button><button class="pill tap" @click=${() => { this._sure = ''; }}>Cancel</button>` : html`<button class="pill tap" data-act="restore" ?disabled=${!!this._busy || this._ro} @click=${() => { this._sure = id; }}>Restore…</button>`}</div>`; })}
        ${versions.length ? nothing : html`<span class="shint">Nothing has been changed from Settings yet.</span>`}
      </div>
      <div class="scard"><h3>Wired up in YAML</h3>
        <div class="sadv">${WIRING.filter(([k]) => c[k] !== undefined).map(([k, n]) => html`<b>${n}</b><span><code>${k}</code>: ${say(c[k])}</span>`)}
          ${kids.map((k) => { const e = kidEntities(k); return html`<b>${k.name}’s helpers</b><span>${[e.chores, e.points, e.lifetime, e.streak, e.avatar, e.calendar].map((id) => html`<code>${id}</code>${this.hass?.states[id] ? '' : ' (missing)'} `)}</span>`; })}</div>
        <span class="shint">Adding or removing a child, a calendar or a speaker is also done in YAML: each needs entities in Home Assistant first.</span>
      </div>`;
  }

  /* ---------------- the page ---------------- */

  private _foot(): TemplateResult {
    const ro = this._ro, a = this._access, busy = this._busy === 'save' || this._busy === 'undo', noPin = !this.config.parent_pin;
    if (!a) return html`<div class="sft"><span class="sstate" role="status">Checking that this screen can save…</span></div>`;
    if (ro) return html`<div class="sft"><span class="sstate" role="status">${icon('lock', 20)}<span>Read only: ${BLOCKED[a.why ?? 'offline'][0].toLowerCase()}.</span></span><button class="lead tap" data-act="done" @click=${() => this._close()}>Close</button></div>`;
    if (a.latest) return html`<div class="sft"><span class="sstate bad" role="alert">This card was changed on another screen. Load what the dashboard has now; changes not saved here will be lost.</span><button class="lead tap" data-act="latest" @click=${() => this._loadLatest()}>Load the latest</button></div>`;
    if (this._jobAsk) { const j = this._job, run = this._jobAsk;
      return html`<div class="sft" role="alertdialog" aria-label="Job not saved"><span class="sstate"><i class="sdot" aria-hidden="true"></i><span><b>${j?.uid ? 'This job’s changes are not saved.' : 'This job is not added yet.'}</b> ${j?.uid ? 'Save them' : 'Add it'} before leaving?</span></span>
      <button class="pill tap" data-act="job-stay" @click=${() => { this._jobAsk = null; }}>Keep editing</button><button class="pill tap danger" data-act="job-drop" @click=${() => { this._jobAsk = null; this._job = null; run(); }}>Throw it away</button>
      <button class="lead tap" data-act="job-finish" ?data-busy=${this._busy === 'job'} ?disabled=${!!this._busy} @click=${async () => { this._jobAsk = null; await this._saveJob(); if (!this._job) run(); }}>${j?.uid ? 'Save it' : 'Add it'}</button></div>`; }
    if (this._ask) return html`<div class="sft" role="alertdialog" aria-label="Unsaved changes"><span class="sstate"><i class="sdot" aria-hidden="true"></i><span><b>You have unsaved changes.</b> Save them before leaving?</span></span>
      <button class="pill tap" data-act="stay" @click=${() => { this._ask = null; }}>Keep editing</button><button class="pill tap danger" data-act="discard" @click=${() => { const run = this._ask!; this._ask = null; this._discard(); run(); }}>Discard</button>
      <button class="lead tap" data-act="save" ?data-busy=${busy} ?disabled=${busy} @click=${() => { const run = this._ask!; void this._save(run); }}>${busy ? 'Saving…' : 'Save'}</button></div>`;
    const dirty = this._dirty;
    return html`<div class="sft"><span class="sstate ${this._err ? 'bad' : ''}" role=${this._err ? 'alert' : 'status'}>${this._err ? this._err : this._jobDirty ? html`<i class="sdot" aria-hidden="true"></i>${this._job?.uid ? 'Not saved yet: press Save this job above, or Cancel.' : 'Not added yet: press the Add button above, or Cancel.'}` : dirty ? html`<i class="sdot" aria-hidden="true"></i>Unsaved changes` : READ_ONLY_PANES.includes(this._pane) ? 'Nothing to save on this page.' : html`${icon('check', 20)}All saved`}</span>
      ${dirty ? html`<button class="pill tap" data-act="discard" ?disabled=${busy} @click=${() => this._discard()}>Discard</button>` : nothing}
      ${READ_ONLY_PANES.includes(this._pane) && !dirty ? html`<button class="lead tap" data-act="done" @click=${() => this._close()}>Done</button>` : html`<button class="lead tap" data-act="save" ?data-busy=${busy} aria-busy=${busy ? 'true' : 'false'} ?disabled=${!dirty || busy} @click=${() => void this._save()}>${busy ? 'Saving…' : noPin ? 'Set the PIN' : 'Save'}</button>`}</div>`;
  }
  private _keysView(): TemplateResult | typeof nothing {
    const f = this._fields.get(this._kb); if (!this._kb || !f || !this._osk) return nothing;
    const type = (k: string): void => { const cur = this._fields.get(this._kb); if (!cur) return; const [t, caps] = typeKey(cur.get(), k, this._caps); cur.set(cur.digits ? t.replace(/\D/g, '') : t); this._caps = caps; this.requestUpdate(); };
    const done = html`<button class="pill tap" data-act="keys-done" style="height:48px" @click=${() => { this._kb = ''; }}>Done</button>`;
    if (f.digits) return html`<div class="skeys" @pointerdown=${(e: Event) => e.preventDefault()}><div class="sdig" role="group" aria-label="Number keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) => k ? html`<button class="key" aria-label=${k === 'del' ? 'Delete' : k} @click=${() => { sfx(k === 'del' ? 'del' : 'pin'); type(k); }}>${k === 'del' ? icon('backspace', 24) : k}</button>` : html`<span></span>`)}</div>${done}</div>`;
    return html`<div class="skeys" @pointerdown=${(e: Event) => e.preventDefault()}>${keyboard(type, this._caps, () => { this._caps = !this._caps; }, true, true, true)}${done}</div>`;
  }
  render() {
    if (!this._draft) return nothing;
    this._fields.clear();
    const p = PANES.find((x) => x.id === this._pane)!, ro = this._ro, a = this._access, locked = !this.config.parent_pin && !ro;
    const body = this._pane === 'children' ? this._children() : this._pane === 'rewards' ? this._rewards() : this._pane === 'morning' ? this._morning() : this._pane === 'medicines' ? html`${this._medicines()}${this._people('parents')}` : this._pane === 'pin' ? this._pinPane() : this._pane === 'house' ? html`${this._house('home')}${this._people('ask')}` : this._pane === 'screen' ? html`${this._pictures('screen')}${this._house('screen')}${this._restCard()}` : this._pane === 'pictures' ? this._pictures('art') : this._pane === 'music' ? html`${this._house('sound')}${this._music()}` : this._pane === 'people' ? this._people('phones') : this._pane === 'info' ? this._people('info') : this._pane === 'health' ? this._health() : this._advanced();
    const note = getNote(); void this._tick;
    const dirty = this._dirty;
    return html`<div class="glass sheet sbox" ?data-kb=${!!this._kb && this._osk && this._fields.size > 0} role="dialog" aria-modal="true" aria-label="Settings" @click=${(e: Event) => e.stopPropagation()}>
      <div class="shd"><div style="min-width:0"><h2 class="t-head"><span style="color:var(--accent);line-height:0">${icon('cog', 26)}</span>Settings</h2><span class="muted">For parents. ${p.sub}.</span></div>
        <button class="round tap xbtn" aria-label="Close settings" @click=${() => this._close()}>${icon('close', 20)}</button></div>
      <nav class="snav" aria-label="Sections">${PANES.map((x, n) => { const off = locked && x.id !== 'pin' && !READ_ONLY_PANES.includes(x.id);
        return html`${n === 0 || PANES[n - 1].group !== x.group ? html`<span class="sgrp" aria-hidden="true">${x.group}</span>` : nothing}<button class="tap" data-pane=${x.id} aria-current=${x.id === this._pane ? 'page' : 'false'} aria-disabled=${off ? 'true' : 'false'} aria-label=${`${x.name}${off ? ' (set a PIN first)' : x.id === this._pane && dirty ? ', unsaved changes' : ''}`} @click=${() => this._go(x.id)}>${paneIcon(x.ic)}<span>${x.name}</span>${x.id === this._pane && dirty && !ro ? html`<i class="sdot" aria-hidden="true"></i>` : nothing}</button>`; })}</nav>
      <fieldset class="spane" data-pane=${this._pane} aria-label=${p.name} ?disabled=${(ro && !READ_ONLY_PANES.includes(this._pane)) || this._busy === 'save' || this._busy === 'undo'}>
        ${ro && a ? html`<div class="snote ro" role="note"><span><b>${BLOCKED[a.why ?? 'offline'][0]}.</b> ${BLOCKED[a.why ?? 'offline'][1]}</span></div>` : nothing}
        ${body}
      </fieldset>
      ${this._foot()}
      ${this._keysView()}
      ${this._time ? this._dial() : nothing}
      ${note ? html`<div class="toast" role="status" data-bad=${note.bad ? '1' : nothing}><span>${note.msg}</span>${note.undo && !this._ro ? html`<button class="tap" data-act="undo" ?disabled=${!!this._busy} @click=${() => this._undo()}>Undo</button>` : nothing}</div>` : nothing}
    </div>`;
  }
}
if (!customElements.get('fh-settings')) customElements.define('fh-settings', FhSettings);
