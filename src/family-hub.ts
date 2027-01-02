import { LitElement, html, css, unsafeCSS, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { THEMES, hasDark, themeById, themeStyle, type ThemeId } from './themes';
import { AUTO_HOLD_MS, DARK_FADE_MS, DARK_MODES, autoDark, getDarkMode, initDarkMode, onDarkMode, setDarkMode, setGlassDark, type DarkMode } from './dark';
import { styles } from './styles';
import { LOOKS, LOOK_KEY, LOOK_OPTS_KEY, LookController, getLook, lookArt, lookById, lookPreview, setLook, type DialArc, type LookId, type LookOption } from './looks';
import './ambient';
import { spark } from './sparks';
import { FhParty, crackerAt, festBanner, festFloor, festHead, festOn, festSub, nearMidnight, oursClock, oursLeft, partyCss, santaAt, santaNight, yearAt, type Fest } from './party';
import { playTune } from './sound';
import { TUNE_GAIN, tune } from './partyart';
import { OnePress } from './onepress';
import './groceries';
import './kid';
import './home';
import './music';
import { activeWarnings, sunUp, warnSensor } from './weather';
import './doodle';
import { NOTES_LIST, loadNotes, notesFor, notesListOf, notesNotifyOf, summaryOf, type Note, type NoteDraft } from './notes';
import { AUTOS, autoWant, setStampVersion } from './autos';
import { andNames, bringFor, leaveOf, namesKid, nextLeave, ownEvents } from './morning';
import { art, moonAge, type ArtData } from './art';
import './addevent';
import { setPinShuffle, setUnlockMinutes, unlockLeft, lockNow, onUnlock, ownDevice, setOwnDevice, kidRest, KID_SAY, parentUnlocked } from './pin';
import { REST_ART_IDLE_MS, REST_FOR, keepLock, keepShow, keptLock, newest, openTime, readLock, restNow, restShow, restUntil, timeNow, writeLock, type Rest, type RestLock } from './rest';
import './chat';
import { AI_NOTE } from './chat';
import './settings';
import { configError } from './validate';
import { forgetAllMedia, isTvSound, mediaUrl, setMediaHass } from './media';
import { ArtMode, ART_IN_MS, artCss, artNight, artView, brightTarget } from './artmode';
import { Stilled, type Stillness } from './stillness';
import { artListOf, artOf } from './artlib';
import { syncNightly } from './nightly';
import { pinFresh, pinForget, resumeNow } from './settings-store';
import { houseDay, say, setWeekendExtra } from './util';
import { picsParse, setPics } from './pics';
import { picsDue, picsOn, runPics, type PicsRun } from './picsnight';
import { forgetLines, houseVoice, lineReady, setVoice, voiceSync } from './voice';
import { loadFonts } from './fonts';
import { Watchdog, watchdog, QUIET_MS, type WatchHost } from './watchdog';
import { JAR, JAR_RULE, jarAdded, jarBase, jarPic } from './jar';
import { DOWN_MORE, DOWN_SHOW_MS, asAt, downFor, downLine, followList, houseUp, keep, keepRange, kept, keptRange, noteKept, onHouse, setHouse } from './house';
import { keyboard, keysCss, typeKey } from './keys';
import { F_NEXT, F_PREV, OUTSIDE, PHONE_SAYS, can, findRoom, fromPhone, isMusic, kidSpeaker, maOf, play, roomNow, rooms, sleepIn, twinsOf, type RoomNow } from './ma';
import { avatarCss, decodeLook, renderAvatar } from './avatar';
import { icon, solid, weatherIcon } from './icons';
import { haDigest } from './digest';
import { cueBlock, cueLines, haCues, ownRoom, warmCuesOnce } from './cues';
import { haTerm, termEnds, termOn, termWords } from './term';
import { HOL_THEMES, guessTheme, holNow, parseYmd, holOn, holScene, holSoon, holWords, holidayCss, loadHolidays, removeHoliday, saveHoliday, themeOf, type Holiday, type HolTheme } from './holiday';
import { DINNER_MAX, dinnerClean, dinnersReady, loadDinners, setDinner, toBuy, ymdOf, type Dinner } from './dinner';
import { NOTE_MAX, NOTICED, holdNote, leaveNote, noteClean, notesReady, releaseNotes } from './noticed';
import { answerAsk, approveOn, askList, askPhones, askParse, askReady, ASK_LIST, haApprove, newAskId, openAsks, sendAsk, signOffSet, waitWhy, type Ask } from './approve';
import { BEAT_MS, USE_FLUSH_MS, UseLog, agoWords, calHealth, calWarning, haTrust, isWall, restoreCalls, snapParse, snapText, snapshotOf, useTotals, type HaTrust } from './trust';
import { BINS, isBin, isPrivate, askByChild, askFor, calShows, kidEntities, num, slotVar, type CalEvent, type CalendarConfig, type ColourSlot, type FamilyHubConfig, type Hass, type KidConfig, type PersonConfig } from './types';
import {
  addDays, fmtClock, fmtDow, fmtLongDate, fmtRange, fmtShortDate, fmtTime, greeting, inWindow,
  sameDay, startOfDay, startOfMonthGrid, startOfWeek, fmtSpan, whenOn } from './dates';
import { nudge, type HoldsWords } from './nudge';
import { FAIL_SHOW, dueToday, setSchoolCal, afterBedtime, bedtimeFor, changed, FitController, readMs, toastShut, hm, isQuiet, parseChore, windDown, isSchoolDay, kidPrefs, minsNow, panelMsg, saveKidPrefs, scrollCue, getNarrow, getShape, linger, watched, wasSlow, inTime, SlowError, SLOW_SAY, setMuted, setNarrow, setShape, setSampleSource, setSounds, setSoundTheme, setVolume, sfx, sfxAsked, shortNames, ymd, type Chore, type KidPrefs, type ParsedChore, type Shape } from './util';
import { LATE_MS, SOFT, SOUND_LEVEL, ending, endTries, keepTimer, keptTimer, markTicked, paying, practiceDoneLine, practiceWaitLine, retryAt, tell, tickAndPay, TickRefused, type Practice } from './practice';

/** The picture for a day with nothing on: a kite in the sun. */
const FREE_DAY = html`<svg viewBox="0 0 160 110" width="160" height="110" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="120" cy="32" r="14"></circle><path d="M120 6v6M120 52v6M94 32h6M140 32h6M102 14l4 4M134 46l4 4M102 50l4-4M134 18l4-4"></path>
  <path d="M28 60l24-30 16 24-28 14zM52 30l-12 38M28 60l40-6"></path><path d="M40 68c3 9-9 11-5 20s14 5 19 12"></path>
  <path d="M6 102c16-8 30-8 46 0s30 8 46 0 30-8 56 0" stroke-width="2.5"></path></svg>`;

type View = 'day' | 'week' | 'month';
type Page = 'planner' | 'groceries' | 'kid' | 'doodle' | 'music' | 'home' | 'morning' | 'weather' | 'notes';
/** a daily dose's header chip is amber for this many minutes after its time (second review, item 1) */
const MED_WARM = 120;
/** (2 Dec) untouched this long, the panel goes back to the planner (`idle_seconds` changes it; 0 never) */
const HOME_AFTER_S = 30;
/** ...but not while someone is part-way through something (Settings, a new event, Ask, a drawing): then the old three minutes */
const MIDWAY_MS = 3 * 60_000;
/** (batch 30b, N4) What the panel raises by itself (a toast, a chip turning red) runs on an untouched panel: that element alone is let out of
 *  the idle pause (`.fh.idle *` in styles.ts), as the alarm is. The idle flag and the last touch are not written: the week keeps its rest
 *  layout, and going home and the screensaver keep their clocks. */
const LIVE = 'animation-play-state: running !important';
/** the end of a dose's part of the day, in minutes: noon for a morning dose, 5 pm for an afternoon one, midnight for an evening one */
const medPartEnd = (t: number): number => (t < 720 ? 720 : t < 1020 ? 1020 : 1440);
/** (batch 24b) a dose's two helpers as Home Assistant has them: recorded today (when, by whom), or null. A helper never set reads as midnight with nobody's name: not a dose. */
const medToday = (ts: number, rawBy: string): { at: Date; by: string } | null => {
  const by = ['unknown', 'unavailable'].includes(rawBy) ? '' : rawBy, at = ts ? new Date(ts * 1000) : null;
  if (!at || (!by && at.getHours() === 0 && at.getMinutes() === 0 && at.getSeconds() === 0)) return null;
  return sameDay(at, new Date()) ? { at, by } : null;
};
/** (W5's review) how long an open correction waits untouched before it closes and asks for the PIN again */
const MED_FIX_MS = 60_000;
/** (W5, R-008) a dose's stamp from one of the last five days, for the row's "Last recorded" line (a helper never set is not a dose) */
const medEarlier = (ts: number, rawBy: string, now: Date): { at: Date; by: string } | null => {
  const by = ['unknown', 'unavailable'].includes(rawBy) ? '' : rawBy, at = ts ? new Date(ts * 1000) : null;
  if (!at || (!by && at.getHours() === 0 && at.getMinutes() === 0 && at.getSeconds() === 0)) return null;
  return !sameDay(at, now) && at < now && now.getTime() - at.getTime() < 6 * 86_400_000 ? { at, by } : null; // under six days: a weekday names one day only
};
/** (batch 55, R-137; the rest of R-135) a failed save, tick or send on the shared pages says batch 31's sentence, on the shared reading time */
const SAVE_FAILED = FAIL_SHOW.save, TICK_FAILED = FAIL_SHOW.tick;
/** (batch 55, R-137) House info's one line about the camera, shown only where the wall's camera wakes the screen. True to presence.ts:
 *  a tiny picture compared with the last and thrown away; nothing is kept, uploaded or sent. */
export const CAMERA_LINE = 'The screen’s camera only notices movement, to wake the screen. It keeps no pictures and sends none anywhere.';
const medPart = (t: number): string => (t < 720 ? 'Morning' : t < 1020 ? 'Afternoon' : 'Evening');
/** the bell's three kinds of row, in the order they are shown, each with what its buttons do */
const WAIT_KINDS: { k: 'reward' | 'job' | 'chat'; ic: string; title: string; say: string }[] = [
  { k: 'reward', ic: 'star', title: 'Rewards asked for', say: 'Approve takes the points. Not yet changes nothing.' },
  { k: 'job', ic: 'check', title: 'Jobs said done', say: 'Approve ticks the job and gives its points. Not yet leaves it unticked.' },
  { k: 'chat', ic: 'ask', title: 'Asked for a chat', say: 'Seen takes it off the list and tells him a parent has seen it.' }
];
/** the dinner line's mark in the Reminders card: a plate seen from above, with a fork and a knife */
const PLATE = html`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="6.2"></circle><circle cx="12" cy="12" r="3.4" opacity=".55"></circle><path d="M3 6.5v4.2M3 8.6h0M4.6 6.5v3.4a1.6 1.6 0 0 1-3.2 0V6.5M3 10.6v7M21.2 6.5c-1.4.8-1.8 2.6-1.8 4.6h1.8v6.5"></path></svg>`;
/** How long the clock is held, on the wall panel, before the parents' wall sheet is offered (behind the PIN). */
const WALL_HOLD_MS = 5000;
/** (batch 44, R-012) after an alert reached a phone, the button rests this long: a second hold sends nothing */
const SOS_REST_MS = 60_000;
type Sheet = 'own' | 'rest' | '' | 'holiday' | 'dinner' | 'noticed' | 'waiting' | 'more' | 'themes' | 'kidprefs' | 'meds' | 'add' | 'sitter' | 'timer' | 'chat' | 'event' | 'settings' | 'wall';
const VERSION = '0.39.27';
/** locked to the screensaver: how long "Tap here to open it" shows after a touch */
const LOCK_PEEK_MS = 8_000;
setStampVersion(VERSION);
/** (batch 31) a failure a child's page handed on when it went (kid.ts `_handOn`) */
type Lost = { kid: string; id: string; m: string; list?: string; uid?: string; want?: string };
/** Settings opens only on the deployed build (batch 3): how long it waits for the dashboard's answer, and the note a reload for it leaves. */
const SETTINGS_BUILD_WAIT = 4000, SETTINGS_AFTER = 'fh-settings-after';
/** (batch 18, R-105) the one thing that still closes by itself on a phone or a parent's own screen: an open Medicine sheet, after 30 s untouched. */
const MEDS_CLOSE_MS = 30_000;
/** (batch 61, R-098) after a sheet opens or closes, and after a page change the panel made itself, a touch that goes down this soon is taken
 *  and dropped: the second tap of a double tap, or a press already on its way, lands on what arrived. A page change counts as the panel's own
 *  when no press went down for SELF_MOVE_MS before it. */
const SHEET_SETTLE_MS = 350, PAGE_SETTLE_MS = 700, SELF_MOVE_MS = 1000;
const THEME_KEY = 'family-hub-theme';
const SOUNDS_KEY = 'family-hub-sounds';
const COND: Record<string, string> = {
  'clear-night': 'Clear', cloudy: 'Cloudy', exceptional: 'Wild weather', fog: 'Foggy', hail: 'Hail', lightning: 'Storms', 'lightning-rainy': 'Storms',
  partlycloudy: 'Partly cloudy', pouring: 'Pouring', rainy: 'Rain', snowy: 'Snow', 'snowy-rainy': 'Sleet', sunny: 'Sunny', windy: 'Windy', 'windy-variant': 'Windy'
};
const CHILD_TAGS = 'fh-kid,fh-home,fh-music,fh-groceries,fh-doodle,fh-morning,fh-weather,fh-add-event,fh-chat';


/** (Christmas and New Year) when the show last played on this screen; how long after a touch it starts; how soon a waking touch may start it again; how often a touch may ring the bells */
const PARTY_KEY = 'fh-party', PARTY_WAIT_MS = 900, PARTY_AGAIN_MS = 3 * 3_600_000, PARTY_FX = 0.15 /* (0.39.8) a touched decoration's sound, against the tune's level: very soft */, PARTY_UP_H = 7 /* no tune by itself before 7 am, however early the quiet hours end */;

export class FamilyHubCard extends LitElement {
  readonly fitCtl = new FitController(this as never);
  readonly lookCtl = new LookController(this);
  static styles = [styles, keysCss, css`${unsafeCSS(avatarCss)}`, css`${unsafeCSS(artCss)}`, holidayCss, partyCss];
  static properties = {
    hass: { attribute: false },
    _config: { state: true }, _notesDraft: { state: true }, _evNotes: { state: true }, _holidays: { state: true }, _holPick: { state: true }, _holBusy: { state: true }, _holOpen: { state: true }, _view: { state: true }, _anchor: { state: true }, _events: { state: true }, _soon: { state: true },
    _medLog: { state: true }, _medAsk: { state: true }, _medFix: { state: true }, _medAlready: { state: true }, _mx: { state: true }, _theme: { state: true }, _dkMode: { state: true }, _dk: { state: true }, _dkFade: { state: true }, _look: { state: true }, _opts: { state: true }, _snd: { state: true }, _prefTick: { state: true }, _sheet: { state: true }, _evOpen: { state: true }, _evAsk: { state: true }, _evBusy: { state: true }, _editEv: { state: true }, _editScope: { state: true }, _now: { state: true }, _toast: { state: true }, _lost: { state: true }, _wx: { state: true },
    _reminders: { state: true }, _remTk: { state: true }, _bump: { state: true }, _wantsChat: { state: true }, _remJust: { state: true }, _nightManual: { state: true }, _page: { state: true }, _kid: { state: true },
    _waiting: { state: true }, _photo: { state: true }, _calError: { state: true }, _idle: { state: true }, _toastAct: { state: true }, _dinner: { state: true }, _off: { state: true }, _alarm: { state: true }, _timerDone: { state: true }, _pinAsk: { state: true }, _rest: { state: true }, _asker: { state: true }, _wifiUntil: { state: true }, _calTick: { state: true },
    _remState: { state: true }, _remShow: { state: true }, _mLines: { state: true }, _evKey: { state: true }, _compact: { state: true }, _top: { state: true }, _bot: { state: true }
  };

  hass?: Hass;
  private _config!: FamilyHubConfig;
  private _view: View = 'week';
  private _anchor: Date = new Date();
  private _events: CalEvent[] = [];
  /** today + next two days, for the capsule, morning mode and night screen */
  private _soon: CalEvent[] = [];
  /** (0.38.52) Notes: the draft an event's "Add a packing list" hands the page, and the notes the event sheet shows */
  private _notesDraft: NoteDraft | null = null;
  private _evNotes: Note[] = [];
  /** (0.38.56) family holidays: the ones made on the panel (kept on the notes list) and any written into the card's config */
  private _holidays: Holiday[] = [];
  private _holKey = '';
  /** the theme being chosen in an event's sheet ('' when not choosing), a save under way, the holiday whose sheet is open */
  private _holPick: HolTheme | '' = '';
  private _holBusy = false;
  private _holOpen: Holiday | null = null;
  private get _hols(): Holiday[] { return [...this._holidays, ...(this._config?.holidays ?? []).map((h) => ({ title: h.title, start: h.start, end: h.end, theme: themeOf(h.theme ?? guessTheme(h.title)).id }))]; }
  private _theme: ThemeId = 'sea';
  /** Dark mode for Glass (dark.ts): this screen's choice, whether dark is worn now, and whether the slow fade between the two is running. */
  private _dkMode: DarkMode = 'light'; private _dk = false; private _dkFade = false;
  private _dkAuto = false; private _dkWishAt = 0; private _dkSettled = false; private _dkByHand = false; private _fingerDown = false; private _dkFadeTimer?: number; private _offDkMode?: () => void;
  private _look: LookId = 'glass';
  /** look options the family has switched on, e.g. { hand: true } */
  private _opts: Record<string, boolean> = {};
  /** touch sounds on this screen: on, quiet (soft) or off; starts from the card's `sounds` setting */
  private _snd: 'on' | 'quiet' | 'off' = 'on';
  private _sfxOn = false;
  private _recOn = false;
  private _prefTick = 0;

  /** The child whose page is open, and his settings (config defaults + what a parent changed on the panel). */
  private get _kidOn(): KidConfig | undefined { return this._page === 'kid' ? this._config?.kids?.[this._kid] : undefined; }
  private get _kp(): KidPrefs | undefined { const k = this._kidOn; return k ? kidPrefs(k) : undefined; }
  /** The look on screen right now: a child's own look on his page, otherwise the panel's. */
  // A child's page wears his own look, unless the panel is in a parents' look (Obsidian, switched on by hand for an evening): then every page wears it.
  // A parents' look is never a child's own, whatever his saved settings say.
  private get _lk(): LookId { const p = this._kp, own = p && p.look !== 'panel' ? lookById(p.look) : null; return own && !own.parentsOnly && !lookById(this._look).parentsOnly ? own.id : this._look; }
  private _optOn(o: LookOption): boolean { return this._kp && o.id === 'hand' ? this._kp.font === 'hand' : !!this._opts[o.id]; }
  private _setKidPref(patch: Partial<KidPrefs>): void {
    const k = this._kidOn; if (!k) return;
    saveKidPrefs(k.name, patch); this._prefTick++; sfx('tap');
  }
  /** Looks and settings are for parents when a PIN is set. */
  private _openLooks(): void {
    const k = this._kidOn, open = (): void => { this._sheet = k ? 'kidprefs' : 'themes'; };
    if (!this._config.parent_pin) { open(); return; }
    // (batch 15, R-050) from a picture-mode child's page: his pad (ten seconds, its own count); resting after three wrong PINs there
    if (k && this._picKid && kidRest()) { say(KID_SAY); return; }
    this._pinAsk = { reason: k ? `Change ${k.name}’s settings?` : 'Change the look?', run: open, kid: !!k && this._picKid };
  }
  protected willUpdate(ch: PropertyValues): void {
    // (0.38.56) the family holidays: read the notes list again when it changes, and when the day does
    if (this.hass && this._config && this._config.notes !== false) { const l = this.hass.states[this._notesList], key = `${!!l}|${(l as { last_updated?: string } | undefined)?.last_updated ?? ''}|${ymdOf(this._now)}`;
      if (key !== this._holKey) { this._holKey = key; if (l) void loadHolidays(this.hass, this._notesList).then((x) => { if (x) this._holidays = x; }); } }
    // the bell: read the asks list again whenever Home Assistant says it has changed
    if (this.hass && this._config) { const a = this._asksCfg(), l = a ? this.hass.states[a.list] : undefined, key = `${!!a}|${l?.state ?? ''}|${(l as { last_updated?: string } | undefined)?.last_updated ?? ''}`; if (key !== this._waitSeen) { this._waitSeen = key; void this._loadWaiting(); } }
    // the dinner line is kept on the same list: read it again when the list changes, and when the day does
    if (this.hass && this._config) { const id = askList(this._config), l = this.hass.states[id], key = `${!!l}|${l?.state ?? ''}|${(l as { last_updated?: string } | undefined)?.last_updated ?? ''}|${ymdOf(this._now)}`; if (key !== this._dnSeen) { this._dnSeen = key; void this._loadDinners(); void this._loadPics(); } }
    // Music opened straight from a child's page is still that child's: his calm setting goes with him. Any other page ends it.
    // Home opened straight from a child's page is his: his own bedroom is his to switch (home.ts). Any other page ends it.
    // (a child's dock is his face and Home, which leads back to the shared pages: so "from his page" means the Home page is opened within two minutes of leaving it, as Doodle has it)
    if (ch.has('_page')) { if (ch.get('_page') === 'kid') { this._leftKid = this._config?.kids?.[this._kid]?.name ?? ''; this._leftKidAt = Date.now(); } if (this._page !== 'home') this._homeKid = ''; else this._homeKid = Date.now() - this._leftKidAt < 120_000 ? this._leftKid : ''; }
    if (ch.has('_page')) { if (this._page !== 'music') this._musicKid = ''; else if (ch.get('_page') === 'kid') this._musicKid = this._config?.kids?.[this._kid]?.name ?? ''; }
    // a child who cannot read yet gets Doodle's tools along the bottom. Since his page's dock is only his face and Home, "from his page" means Doodle is the first place he goes after Home, within two minutes of leaving it
    if (ch.has('_page')) { if (ch.get('_page') === 'kid' && this._config?.kids?.[this._kid]?.mode === 'picture') { this._leftPicKid = Date.now(); this._picHops = 0; } else this._picHops++; }
    if (ch.has('_page') && this._page === 'doodle') this._doodleLow = this._picHops <= 1 && Date.now() - this._leftPicKid < 120_000;
    // remember what opened a sheet, so focus can go back to it when the sheet closes
    // (a sheet that opens after the PIN pad goes back to whatever opened the pad)
    // the PIN pad never opens over a sheet that did not ask for it
    // a request that is replaced before it was answered hears a cancel, so whatever waits on it (Settings) is never left waiting
    // (batch 61, R-098) a sheet that opened or closed, or a page the panel changed by itself, settles before a touch is heard there again;
    // a finger already down when the panel changed the page by itself loses its click too
    if (this.hasUpdated && (ch.has('_sheet') || ch.has('_page'))) { const t = Date.now(), self = ch.has('_page') && t - this._handAt > SELF_MOVE_MS;
      this._settleUntil = Math.max(this._settleUntil, t + (self ? PAGE_SETTLE_MS : ch.has('_sheet') ? SHEET_SETTLE_MS : 0)); if (self && this._fingerDown && this._byFinger) this._dropped = true; }
    if (ch.has('_pinAsk')) { const was = ch.get('_pinAsk') as typeof this._pinAsk; if (was && was !== this._pinAsk) was.cancel?.(); }
    if (ch.has('_pinAsk') && this._pinAsk && this._sheet && this._pinAsk.sheet !== this._sheet) { const no = this._pinAsk.cancel; this._pinAsk = null; no?.(); this._say('Close this first, then try again.'); }
    // (0.39.24) asked by a row of a sheet that closes in the same breath (More's Settings and Looks): the row is about to go, so the way back is
    // where that sheet was opened from, or closing what the PIN opened would leave the keyboard nowhere
    if (ch.has('_pinAsk') && this._pinAsk && !ch.get('_pinAsk')) this._pinFrom = ch.has('_sheet') && !this._sheet && ch.get('_sheet') && this._opener?.isConnected ? this._opener : this._focused();
    if (ch.has('_sheet') && this._sheet && !ch.get('_sheet')) { const f = this._focused(), inPad = !!f && ((f.getRootNode() as ShadowRoot).host?.localName === 'fh-pin'); this._opener = f && !inPad ? f : this._pinFrom; }
    if (this._sheet !== 'meds') { this._medPass = 0; if (this._medAsk) this._medAsk = null; if (this._medAlready) this._medAlready = null; if (this._medFix) this._medFix = null; /* (W5) a sheet closed on "Change" changes nothing */ /* (batch 24) a sheet closed on the question records nothing */ }
    if (!this._config) return;
    if (this._lk !== getLook()) setLook(this._lk);
    if (ch.has('hass') || ch.has('_dkMode')) this._dkEval();
    setGlassDark(this._darkNow, this._dkFade);
    setVolume(this._kp ? { full: 1, soft: 0.35, off: 0 }[this._kp.sound] : 1);
    setSoundTheme(this._kidOn?.theme ?? this._theme);
    // a look's recorded sounds come from Home Assistant's local media (fhsfx-<file>.mp3); the preview names its own
    if (!this._recOn && this.hass && !(globalThis as { __fhSfxFiles?: unknown }).__fhSfxFiles) { this._recOn = true;
      setSampleSource(async (f) => { try { const u = await mediaUrl(`fhsfx-${f}.mp3`); if (!u) return null; const r = await fetch(u); return r.ok ? await r.arrayBuffer() : null; } catch { return null; } }); }
    // a sheet says that it opened or closed (not the one the page loads with)
    if (this._sfxOn && ch.has('_sheet') && !ch.get('_sheet') !== !this._sheet) sfx(this._sheet ? 'open' : 'close');
    this._sfxOn = true;
  }
  private _sheet: Sheet = '';
  private _now = new Date();
  private _toast = '';
  /** a toast may carry one action (Undo, Try again) */
  private _toastAct: { label: string; run: () => void } | null = null;
  private _opener: HTMLElement | null = null;
  private _pinFrom: HTMLElement | null = null;
  /** reminders: loaded, could not be loaded, or the list is not in Home Assistant */
  private _remState: 'ok' | 'failed' | 'missing' = 'ok';
  /** how many reminders fit the card (the rest are counted in "+N more") */
  private _remShow = 99;
  /** how many event lines fit a month cell */
  private _mLines = 1;
  /** which range the events on screen belong to: an empty state is only shown once that range has loaded */
  private _evKey = '';
  /** the screen is smaller than the design canvas: the frame tightens (it is never scaled down) */
  private _compact = false;
  /** where sheets may sit: below the header, above the dock */
  private _top = 110;
  private _bot = 122;
  private _wx: { max?: number; min?: number; uv?: number; rain?: number } = {};
  private _reminders: { uid: string; summary: string }[] = [];
  /** reminders ticked a moment ago: they stay a few seconds so a slip can be tapped back */
  private _remTk: Record<string, number> = {};
  /** reminders whose call to Home Assistant is still out, those waiting on it to leave, and a count per row so the latest touch wins */
  private _remOut = new Set<string>(); private _remDue = new Set<string>(); private _remSeq: Record<string, number> = {};
  /** the control last pressed, so a slow answer from Home Assistant can be shown on it */
  private _pressEl: Element | null = null; private _pressAt = 0;
  /** set for a moment when time is added to the kitchen timer: the digits roll and the ring sweeps */
  private _bump = 0;
  private _remJust = '';
  private _nightManual = false;
  private _page: Page = 'planner';
  private _kid = 0;
  private _photo = '';
  private _musicFocus = '';
  /** the child whose page Music was opened from (his calm setting applies there), or '' */
  /** children who share a bedroom, as the Music map has them (one list for as long as the configuration stands) */
  private _shFor?: FamilyHubConfig; private _sh: string[][] = [];
  private _sharers(): string[][] { if (this._shFor !== this._config) { this._shFor = this._config; this._sh = (this._config?.music_map ?? []).flatMap((f) => f.rooms ?? []).map((r) => r.kids ?? []).filter((k) => k.length > 1); } return this._sh; }
  private _musicKid = ''; private _homeKid = ''; private _leftKid = ''; private _leftKidAt = 0;
  private _photos: string[] = [];
  private _photoIdx = 0;
  private _photoTimer?: number;
  private _lastTouch = Date.now();
  private _idle = false;
  /** (batch 57, R-118) what the idle pause and the screensaver have paused in every component; `_under`: the screensaver is up and its fade-in has ended */
  private _still = new Stilled();
  private _under = false;
  private _calError = false;
  /** when the oldest calendar row on screen was read, when some are kept copies (Home Assistant was not answering); 0 when all are fresh */
  private _calKept = 0;
  /** (batch 9, R-068) the calendars the last week read could not read (their names), and when every calendar last answered in one read */
  private _calMissed: string[] = []; private _calFull = 0;
  /** trust guards (trust.ts): when each calendar last answered, when this screen last stamped the heartbeat, and today's opens and taps */
  private _calSeen: Record<string, number> = {}; private _calSince = Date.now(); private _calTick = 0;
  /** the same record for the health sheet (R1.5): one object, so Settings is not drawn again for it */
  private _calsRef: { seen: Record<string, number>; since: number } | null = null;
  private _calsFor(): { seen: Record<string, number>; since: number } { if (!this._calsRef || this._calsRef.seen !== this._calSeen) this._calsRef = { seen: this._calSeen, since: this._calSince }; return this._calsRef; }
  private _beatAt = 0; private _use = new UseLog(); private _useAt = Date.now() - USE_FLUSH_MS + 60_000;
  private _wifiUntil = 0;
  private _vis = (): void => { if (document.visibilityState === 'hidden') void this._use.flush(this.hass, this._config?.health?.use_log); };
  /** What Home Assistant needs for the trust guards (the snapshot automation, the restore script, the panel watch), built from this configuration. Used when the card is set up; nothing on screen calls it. */
  trustSetup(): HaTrust { return haTrust(this._config); }
  /** The evening digest's automation for Home Assistant (digest.ts), built from this configuration; null when no phone is named. Settings writes it on a save. */
  digestSetup(): Record<string, unknown> | null { return haDigest(this._config); }
  /** the automation that speaks the cues (cues.ts), built from this configuration; null when no child's cues are on */
  cuesSetup(): Record<string, unknown> | null { return haCues(this._config); }
  static cues = { haCues, cueBlock, ownRoom, cueLines };
  /** the end-of-term automation (term.ts), built from this configuration; null when it is off */
  termSetup(): Record<string, unknown> | null { return haTerm(this._config); }
  /** (batch 25) Every automation the card writes, as it would write it now, by id (none for one it writes nothing for): for the tests, and for
   *  Claude reading a real screen. Nothing is written. */
  automationsNow(): Record<string, Record<string, unknown>> { return Object.fromEntries(AUTOS.filter((a) => a.home !== 'hand').flatMap((a) => { const w = autoWant(a.key, this.hass, this._config); return w ? [[a.id, w]] : []; })); }
  static term = { haTerm, termWords };
  /** The snapshot record and the use counts in TypeScript, for the tests and the restore drill: `customElements.get('family-hub-card').trust`. */
  /** the brightness the screen should have for a given sun and room light (artmode.ts), for the tests and for calibrating at the wall */
  static bright = brightTarget;
  static trust = { snapshotOf, snapText, snapParse, restoreCalls, useTotals, haTrust };
  /** the digest's automation for any configuration, for the tests: `customElements.get('family-hub-card').digest` */
  static digest = { haDigest };
  /** the automation that hears a phone's Approve or Not yet (approve.ts), built from this configuration; null when no phone is named */
  approveSetup(): Record<string, unknown> | null { return haApprove(this._config); }
  static approve = { haApprove, askParse, waitWhy, signOffSet };
  /* ---------------- approvals: what the children's pages need, and the bell (approve.ts) ---------------- */
  private _asksFor?: FamilyHubConfig; private _asksObj?: { notify: string[]; list: string; jobs_from?: number };
  /** one object for as long as the configuration stands, so a child's page is not redrawn for it */
  /** (batch 40) the terms' last days for a child's page, while end of term is on: one array per configuration, so his page is not redrawn for it */
  private _termEndsFor?: unknown; private _termEndsVal?: string[];
  private _termEnds(): string[] | undefined { const c = this._config; if (this._termEndsFor !== c) { this._termEndsFor = c; this._termEndsVal = termOn(c) ? termEnds(c) : undefined; } return this._termEndsVal; }
  private _asksCfg(): { notify: string[]; list: string; jobs_from?: number } | undefined {
    const c = this._config;
    if (this._asksFor !== c) { this._asksFor = c; this._asksObj = approveOn(c) ? { notify: askPhones(c), list: askList(c), jobs_from: c.approve?.jobs_from } : undefined; }
    return this._asksObj;
  }
  /** everything waiting for a parent, for the bell in the header */
  private _waiting: Ask[] = []; private _waitSeen = ''; private _waitBusy = '';
  private async _loadWaiting(): Promise<void> {
    const a = this._asksCfg();
    if (!this.hass || !askReady(this.hass, a)) { if (this._waiting.length) this._waiting = []; return; }
    try { this._waiting = await openAsks(this.hass, a!.list); } catch { /* left as it was */ }
    if (!this._waiting.length && this._sheet === 'waiting') this._sheet = '';
  }
  private _openWaiting(): void {
    const open = (): void => { this._sheet = 'waiting'; };
    if (this._config.parent_pin) this._pinAsk = { reason: 'Parents: what is waiting?', run: open }; else open();
  }
  private async _answer(a: Ask, yes: boolean): Promise<void> {
    if (!this.hass || this._waitBusy) return;
    this._waitBusy = a.id; this.requestUpdate();
    try { await inTime(answerAsk(this.hass, a.id, yes)); holdNote(a.id); /* (batch 33) his card waits until this screen has gone home or locked */ this._waiting = this._waiting.filter((x) => x.id !== a.id); this._say(a.k === 'chat' ? `Seen: ${a.who}.` : `${yes ? 'Approved' : 'Not yet'}: ${a.who}, ${a.name}.`); if (!this._waiting.length) this._sheet = ''; }
    catch (err) { this._say(err instanceof SlowError ? SLOW_SAY : 'Home Assistant did not take that. It needs an administrator’s screen.'); }
    finally { this._waitBusy = ''; this.requestUpdate(); }
  }
  /** a child's face for a row, as the dock draws it (a letter in a look with no faces) */
  private _faceOf(who: string, slug: string, size: number): TemplateResult {
    const k = (this._config.kids ?? []).find((x) => kidEntities(x).slug === slug || x.name === who);
    const raw = k ? this.hass?.states[kidEntities(k).avatar]?.state : undefined, look = k && (raw || k.look) ? decodeLook(raw, k.look ? decodeLook(k.look) : {}) : null;
    return html`<span class="avatar wface" aria-hidden="true" style="width:${size}px;height:${size}px;background:${k ? slotVar(k.colour) : 'var(--chip-strong)'}">${look && k ? renderAvatar(look, { size, crop: 'head', still: true, label: k.name, age: k.age, ring: slotVar(k.colour) }) : (k?.name ?? who).slice(0, 1)}</span>`;
  }
  /**
   * The bell's sheet: what is waiting, grouped by kind, each kind with its own line on what the buttons do.
   * A child's request for a chat stays off the wall (second review, item 2; the eldest's page promises "Nothing shows on the wall"): on a shared
   * screen it is one line, "1 private message, on your phone", with no name, face or Seen; a phone-sized screen (a parent's own) shows the rows.
   */
  private _waitingBody(): TemplateResult {
    const W = this._waiting, own = getShape() === 'phone', chats = W.filter((a) => a.k === 'chat').length;
    const groups = WAIT_KINDS.map((g) => ({ ...g, rows: W.filter((a) => a.k === g.k && (own || g.k !== 'chat')).sort((x, y) => x.t - y.t) })).filter((g) => g.rows.length);
    return html`${this._sheetHead('Waiting for a parent', W.length ? 'Each one waits here and on a parent’s phone until it is answered.' : '', 'bell')}
      <div class="waitlist">${groups.map((g) => html`<section class="waitgrp" data-kind=${g.k} aria-label=${g.title}>
        <div class="wgh"><span class="wgi" aria-hidden="true">${icon(g.ic, 20)}</span><span class="wgt"><b>${g.title}</b><span>${g.say}</span></span></div>
        ${g.rows.map((a) => html`<div class="waitrow" data-ask=${a.id}>
          ${this._faceOf(a.who, a.kid, 44)}
          <span class="wt"><b>${a.who}</b><span>${a.k === 'chat' ? a.name : a.k === 'job' ? html`says “${a.name}” is done<i class="wpts">${a.cost} points</i>` : html`would like “${a.name}”<i class="wpts">${a.cost} points</i>`}</span></span>
          <span class="wbtns">${a.k === 'chat' ? html`<button class="pill tap primary" data-act="wait-seen" ?disabled=${!!this._waitBusy} @click=${() => void this._answer(a, true)}>Seen</button>`
            : html`<button class="pill tap" data-act="wait-no" ?disabled=${!!this._waitBusy} @click=${() => void this._answer(a, false)}>Not yet</button>
            <button class="pill tap primary" data-act="wait-ok" ?disabled=${!!this._waitBusy} @click=${() => void this._answer(a, true)}>Approve</button>`}</span></div>`)}
      </section>`)}${!own && chats ? html`<section class="waitgrp" data-kind="private" aria-label="Private messages">
        <div class="wgh"><span class="wgi" aria-hidden="true">${icon('lock', 20)}</span><span class="wgt"><b>${chats} private message${chats === 1 ? '' : 's'}, on your phone</b><span>Who sent it, and Seen, are on a parent’s phone, not the wall.</span></span></div>
      </section>` : nothing}
        ${W.length ? nothing : html`<span class="muted">Nothing is waiting.</span>`}</div>`;
  }
  /* ---------------- the dinner line: one line a day, feeding the shopping list (dinner.ts) ---------------- */
  private _dinners: Record<string, Dinner> = {}; private _dnSeen = '';
  private _dn: { day: string; text: string; buy: string; field: 'text' | 'buy'; caps: boolean; busy: boolean; ok: boolean } = { day: '', text: '', buy: '', field: 'text', caps: true, busy: false, ok: false };
  /** (batch 76) the pictures chosen at night for rewards and events: one completed line on the asks list (pics.ts) */
  private async _loadPics(): Promise<void> {
    const list = askList(this._config);
    if (!this.hass?.states[list]) { setPics(null); return; }
    try { const r = await this.hass.callWS<{ items: { description?: string | null }[] }>({ type: 'todo/item/list', entity_id: list }); setPics(r.items.map((i) => picsParse(i.description)).find(Boolean) ?? null); this.requestUpdate(); } catch { /* left as it was */ }
  }
  private _picsBusy = false; private _picsNightDone = '';
  /** (batch 76) once a night, on the wall panel signed in as an administrator, under the screensaver, from 1 to 2:30 am: the one small
   *  request for pictures (picsnight.ts). Runs from the minute's timer; a test calls it with the page's clock where it wants it. */
  private async _picsNight(): Promise<PicsRun | null> {
    const h = this.hass, c = this._config, now = new Date();
    if (!h || !c || this._picsBusy || !h.user?.is_admin || !isWall() || !this._art.on || !picsDue(now) || !picsOn(h, c) || this._picsNightDone === houseDay(now)) return null;
    this._picsBusy = true;
    try { const r = await runPics(h, c, now); this._picsNightDone = houseDay(now); void this._loadPics(); return r; }
    catch { return null; } finally { this._picsBusy = false; }
  }
  private async _loadDinners(): Promise<void> {
    const list = askList(this._config);
    if (!this.hass || !dinnersReady(this.hass, list)) { if (Object.keys(this._dinners).length) { this._dinners = {}; this.requestUpdate(); } return; }
    try { this._dinners = await loadDinners(this.hass, list, this._now); this.requestUpdate(); } catch { /* left as it was */ }
  }
  /** Tonight's dinner, or '' when none is set (or there is nowhere to keep one). */
  private get _dinnerTonight(): string { return this._dinners[ymdOf(this._now)]?.text ?? ''; }
  private _dinnerEdit(day: string): void {
    const open = (): void => { this._dn = { day, text: this._dinners[day]?.text ?? '', buy: '', field: 'text', caps: !(this._dinners[day]?.text), busy: false, ok: true }; this.requestUpdate(); };
    // (planning dinners is a parent's job: one PIN opens the week for changing, until the sheet is closed)
    if (this._config.parent_pin && !this._dn.ok) this._pinAsk = { reason: 'Change the dinners?', run: open, sheet: 'dinner' }; else open();
  }
  private async _dinnerSave(): Promise<void> {
    const d = this._dn, list = askList(this._config), shop = this._config.groceries ?? 'todo.shopping_list';
    if (!this.hass || d.busy || !d.day) return;
    this._dn = { ...d, busy: true }; this.requestUpdate();
    try {
      await inTime(setDinner(this.hass, list, d.day, d.text, this._dinners[d.day]));
      const want = dinnerClean(d.text) ? toBuy(d.buy) : []; let added = 0;
      if (want.length && this.hass.states[shop]) {
        const have = (await this.hass.callWS<{ items: { summary: string; status: string }[] }>({ type: 'todo/item/list', entity_id: shop })).items.filter((i) => i.status === 'needs_action').map((i) => i.summary.toLowerCase());
        for (const w of want) if (!have.includes(w.toLowerCase())) { await this.hass.callService('todo', 'add_item', { item: w }, { entity_id: shop }); added++; }
      }
      this._dn = { ...this._dn, day: '', text: '', buy: '', busy: false };
      this._say(!dinnerClean(d.text) ? 'Dinner cleared.' : added ? `Dinner set. ${added} thing${added === 1 ? '' : 's'} added to the shopping list.` : 'Dinner set.');
    } catch (err) { this._dn = { ...this._dn, busy: false }; this._say(err instanceof SlowError ? SLOW_SAY : SAVE_FAILED); }
    this.requestUpdate();
  }
  private _dinnerBody(): TemplateResult {
    const d = this._dn, set = (p: Partial<typeof d>): void => { this._dn = { ...this._dn, ...p }; this.requestUpdate(); };
    const days = Array.from({ length: 7 }, (_, i) => new Date(this._now.getFullYear(), this._now.getMonth(), this._now.getDate() + i));
    const name = (x: Date, i: number): string => (i === 0 ? 'Tonight' : i === 1 ? 'Tomorrow' : x.toLocaleDateString('en-AU', { weekday: 'long' }));
    const editing = days.find((x) => ymdOf(x) === d.day), val = d.field === 'text' ? d.text : d.buy;
    return html`${this._sheetHead('Dinners this week', 'One line a day. Tap a day to set it.')}
      ${editing ? html`<div class="dinedit" style="display:flex;flex-direction:column;gap:10px">
          <span class="label">${name(editing, days.indexOf(editing))}</span>
          <input class="field" data-act="dn-text" style="height:48px;font-size:var(--fs-3)${d.field === 'text' ? ';box-shadow:inset 0 0 0 2px var(--accent)' : ''}" inputmode="none" maxlength=${DINNER_MAX} aria-label="What is for dinner" placeholder="What’s for dinner?" .value=${d.text} @pointerdown=${() => set({ field: 'text' })} @input=${(e: Event) => set({ text: (e.target as HTMLInputElement).value })}>
          <input class="field" data-act="dn-buy" style="height:48px;font-size:var(--fs-3)${d.field === 'buy' ? ';box-shadow:inset 0 0 0 2px var(--accent)' : ''}" inputmode="none" maxlength="120" aria-label="What to buy for it" placeholder="To buy for it (optional): mince, tortillas" .value=${d.buy} @pointerdown=${() => set({ field: 'buy', caps: false })} @input=${(e: Event) => set({ buy: (e.target as HTMLInputElement).value })}>
          ${keyboard((k) => { const [t, caps] = typeKey(val, k, d.caps); set(d.field === 'text' ? { text: t.slice(0, DINNER_MAX), caps } : { buy: t.slice(0, 120), caps: false }); }, d.caps, () => set({ caps: !d.caps }), true, false, true)}
          <div style="display:flex;gap:8px;justify-content:flex-end"><button class="pill tap" data-act="dn-back" style="height:48px;padding:0 18px" @click=${() => set({ day: '' })}>Back</button>
            <button class="pill tap primary" data-act="dn-save" style="height:48px;padding:0 22px" ?disabled=${d.busy} @click=${() => void this._dinnerSave()}>${dinnerClean(d.text) ? 'Save' : this._dinners[d.day] ? 'Clear it' : 'Save'}</button></div></div>`
        : html`<div class="dinlist" style="display:flex;flex-direction:column;gap:6px">${days.map((x, i) => { const k = ymdOf(x), has = this._dinners[k]?.text; return html`<button class="setrow tap" data-day=${k} style="text-align:left;width:100%;min-height:52px" @click=${() => this._dinnerEdit(k)}>
            <span class="setlabel"><b>${name(x, i)}</b><span class=${has ? '' : 'muted'} data-dinner>${has ?? 'Not set'}</span></span>${icon('pencil', 20)}</button>`; })}</div>`}`;
  }
  /* ---------------- "I noticed": a parent leaves a note on a child's page (noticed.ts) ---------------- */
  private _nt: { text: string; caps: boolean; busy: boolean } = { text: '', caps: true, busy: false };
  private async _leaveNote(text: string): Promise<void> {
    const k = this._kidOn, list = askList(this._config);
    if (!k || !this.hass || this._nt.busy || !noteClean(text)) return;
    this._nt = { ...this._nt, busy: true }; this.requestUpdate();
    try { await inTime(leaveNote(this.hass, list, { slug: kidEntities(k).slug, name: k.name }, text)); this._nt = { text: '', caps: true, busy: false }; this._sheet = ''; this._say(`Left on ${k.name}’s page. It opens on his next visit, once this screen has been left.`); }
    catch (err) { this._nt = { ...this._nt, busy: false }; this._say(err instanceof SlowError ? SLOW_SAY : SAVE_FAILED); }
    this.requestUpdate();
  }
  private _noticedBody(): TemplateResult {
    const k = this._kidOn, n = this._nt, set = (p: Partial<typeof n>): void => { this._nt = { ...this._nt, ...p }; this.requestUpdate(); };
    if (!k) return html``;
    return html`${this._sheetHead(`A note for ${k.name}`, `It opens on ${k.name}’s page once this screen has been left, and folds to one line when he taps Thanks. It gives no points.`, 'note')}
      <div class="noticed">
        <div class="nsays" role="group" aria-label="Ready notes: tap one to leave it">${NOTICED.map((t) => html`<button class="nsay tap" data-act="note-say" ?disabled=${n.busy} @click=${() => void this._leaveNote(t)}><span class="nq" aria-hidden="true"></span><span>${t}</span></button>`)}</div>
        <span class="label">Or in your own words</span>
        <div class="nown"><input class="field" data-act="note-text" inputmode="none" maxlength=${NOTE_MAX} aria-label="Your note" placeholder="I noticed…" .value=${n.text} @input=${(e: Event) => set({ text: (e.target as HTMLInputElement).value })}>
          <button class="pill tap primary" data-act="note-send" ?disabled=${n.busy || !noteClean(n.text)} @click=${() => void this._leaveNote(n.text)}>Leave it</button></div>
        ${keyboard((key) => { const [t, caps] = typeKey(n.text, key, n.caps); set({ text: t.slice(0, NOTE_MAX), caps }); }, n.caps, () => set({ caps: !n.caps }), true, false, true)}
      </div>`;
  }
  private _dinner: { at: number; timer?: number } | null = null;
  private _dinnerCooldown = 0;
  private _alarm = 0;
  private _alarmSeen = 0;
  /** What the PIN pad is asked for. `strict` pads always show and open no unlock window (pin.ts); `cancel` hears a pad that was dismissed. */
  /** kid: (batch 15) opened for a picture-mode child, from his cog or his Ask's "For parents" pill */
  /* ---------- (batch 74) the screen rests: a parent's lock, now or at set times ---------- */
  private _rest: Rest = { on: false, until: 0, name: '', key: '' };
  /** (0.39.13) the lock sheet's choice: a lock made here shows the screensaver, not the resting screen (kept on this screen) */
  private _restArt = restShow();
  /** locked to the screensaver now */
  private _restPics(): boolean { return this._rest.on && this._rest.art === true; }
  /** the newest lock line on the asks list (null: none, or not read yet) and when it was last read */
  private _restLine: RestLock | null = null; private _restRead = 0; private _restSeen = ''; private _restMin = -1;
  private _restList(): string | null { const l = askList(this._config); return this.hass?.states[l] ? l : null; }
  /** the lock made now: the newer of this screen's own act and the list's line (a lift is kept too, so a stale read never undoes it) */
  private _restLock(): RestLock | null { return newest(keptLock(), this._restLine); }
  private _restTick(now: Date): void {
    const list = this._restList();
    if (list && this.hass) { const seen = `${this.hass.states[list]?.last_updated ?? ''}|${this.hass.states[list]?.state ?? ''}`;
      if (seen !== this._restSeen || Date.now() - this._restRead > 30_000) { this._restSeen = seen; this._restRead = Date.now(); void inTime(readLock(this.hass, list)).then((l) => { this._restLine = l; this._restEval(new Date()); }).catch(() => undefined); } }
    this._restEval(now);
  }
  private _restEval(now: Date): void {
    // a parent's own screen never rests; nor does a panel with no PIN, where nothing could keep it shut
    const r = ownDevice() || !this._config?.parent_pin ? { on: false, until: 0, name: '', key: '' } : restNow(this._restLock(), this._config?.screen_lock?.times, now);
    if (r.on && !this._rest.on) { // it starts: a question being asked ends and the parent's window closes; an open sheet is hidden underneath, not lost (typed words are kept)
      const a = this._pinAsk; this._pinAsk = null; a?.cancel?.(); lockNow(); (this.shadowRoot?.activeElement as HTMLElement | null)?.blur?.(); }
    const pics = r.on && r.art === true && !(this._rest.on && this._rest.art === true && this._rest.key === r.key); // a lock to the screensaver begins here
    if (r.on !== this._rest.on || r.key !== this._rest.key || r.until !== this._rest.until || r.name !== this._rest.name || !!r.art !== !!this._rest.art) this._rest = r;
    // (0.39.13) locked to the screensaver: the pictures come up at once (the person who locked it is given 15 s to walk off, as More › Night gives)
    if (pics && !this._art.on && !this._artBlocked()) { this._art.camQuietUntil = Date.now() + 15_000; this._art.enter(this._eventsOn(now, this._soon).map((e) => e.title)); }
    else if (r.on && now.getMinutes() !== this._restMin) this.requestUpdate(); // its clock
    this._restMin = now.getMinutes();
  }
  /** Writes a lock or a lift where every screen reads it; says so when it could not. */
  private _restShare(l: RestLock): void {
    keepLock(l); const list = this._restList();
    if (list && this.hass) void inTime(writeLock(this.hass, list, l)).then(() => { this._restLine = newest(this._restLine, l); }).catch(() => this._say(ownDevice() ? 'The panel could not be told. Try again.' : 'The other screens could not be told. This one has changed.'));
  }
  /** A parent locks the shared screens now, for `m` minutes (0: until a parent opens it). On a shared screen the PIN is asked first. */
  private _restStart(m: number): void {
    const go = (): void => { const l: RestLock = { until: m ? Date.now() + m * 60_000 : 0, at: Date.now(), ...(this._restArt ? { art: true } : {}) }; this._restShare(l);
      this._sheet = ''; sfx('tap'); this._restEval(new Date()); if (ownDevice()) this._say(`The panel is locked ${restUntil(l.until)}.`); };
    if (!parentUnlocked()) this._pinAsk = { reason: 'Lock the screen?', sheet: 'rest', run: go }; else go();
  }
  /** A parent opens it: a lock made now is lifted everywhere, and a set time this screen is in stays open on it to its end. */
  private _restOpen(): void {
    const go = (): void => { const l = this._restLock();
      if (l && l.until !== -1) this._restShare({ until: -1, at: Math.max(Date.now(), l.at + 1) });
      const s = timeNow(this._config.screen_lock?.times, new Date()); if (s) openTime(s.key);
      this._lastTouch = Date.now(); sfx('tap'); this._restEval(new Date()); if (ownDevice()) { this._sheet = ''; this._say('The panel is open.'); } };
    if (!ownDevice()) this._pinAsk = { reason: 'Open the screen?', strict: true, sheet: this._sheet || undefined, run: go }; else go();
  }
  private _restView(): TemplateResult {
    const r = this._rest, clk = fmtClock(new Date()), e = this._config.emergency;
    return html`<div class="restv" role="dialog" aria-modal="true" aria-label="The screen is resting" data-rest
      @click=${(ev: Event) => { if (!(ev.target as Element).closest?.('button')) nudge(ev.currentTarget as HTMLElement); }}>
      <div class="rclock display" aria-hidden="true">${clk.hm}<small>${clk.ampm}</small></div>
      <div class="rline" role="status"><span class="rlock" aria-hidden="true">${icon('lock', 40)}</span><b>${r.name ? `${r.name}. ` : ''}The screen is resting</b><span data-until>${restUntil(r.until)}</span></div>
      <div class="rbtns">
        ${e?.notify?.length ? html`<button class="sosbtn tap" data-s=${this._sos} ?data-sosrest=${this._sosResting()} ?data-hush=${this._sosResting()} aria-disabled=${this._sosResting() ? 'true' : 'false'} aria-label=${this._sosResting() ? `Alert sent at ${fmtTime(new Date(this._sosAt))}. It can be sent again in a minute.` : `Hold to alert ${e.who ?? 'the parents'}`}
          @pointerdown=${() => this._sosDown()} @pointerup=${() => this._sosUp()} @pointerleave=${() => this._sosUp()} @pointercancel=${() => this._sosUp()}
          @keydown=${(ev: KeyboardEvent) => { if ((ev.key === 'Enter' || ev.key === ' ') && !ev.repeat) this._sosDown(); }} @keyup=${() => this._sosUp()} @contextmenu=${(ev: Event) => ev.preventDefault()}>
          <i aria-hidden="true"></i><span aria-hidden="true" style="line-height:0">${icon('alert', 26)}</span><span><b>${this._sos === 'sending' ? 'Sending…' : this._sos === 'sent' ? 'Alert sent' : `Alert ${e.who ?? 'the parents'}`}</b><small>${this._sosResting() ? this._sosSmall('') : this._sosNote || 'Hold to send an alert'}</small></span></button>` : nothing}
        <button class="pill tap" data-act="rest-open" @click=${() => this._restOpen()}>${icon('lock', 20)}A parent opens it</button>
      </div></div>`;
  }
  private _restBody(): TemplateResult {
    const own = ownDevice(), on = restNow(this._restLock(), [], new Date(), '').on;
    if (!this._config.parent_pin) return html`${this._sheetHead('Lock the screen', '', 'lock')}<span class="muted" data-rest-none>A lock needs a parent PIN, or anyone could open it. Set one in Settings, PIN.</span>`;
    if (own && !this._restList()) return html`${this._sheetHead('Lock the panel', '', 'lock')}<span class="muted" data-rest-none>Locking the panel from a phone needs approving from a phone set up. Set it up in Settings, Phones and alerts.</span>`;
    const say = (m: number): string => (m ? (m < 60 ? `${m} minutes` : '1 hour') : 'Until a parent opens it');
    return html`${this._sheetHead(own ? 'Lock the panel' : 'Lock the screen', own ? 'The shared screens rest. The alert button still works.' : 'The children can’t use it. The alert button still works.', 'lock')}
      <div class="setrow" data-rest-show><span class="setlabel"><b>While it is locked</b><span class="muted">${this._restArt ? (this._fest ? 'The pictures stay up, and the decorations can be played with. A touch shows where to open it.' : 'The pictures stay up. A touch shows where to open it.') : 'The clock and “The screen is resting”.'}</span></span>
        <div class="seg" role="group" aria-label="While it is locked">${([[false, 'Resting screen'], [true, 'Screensaver']] as const).map(([v, l]) => html`<button class="tap" data-rest-show-set=${v ? 'art' : 'rest'} aria-pressed=${String(this._restArt === v)} @click=${() => { this._restArt = v; keepShow(v); this.requestUpdate(); }}>${l}</button>`)}</div></div>
      <div class="moregrid" role="group" aria-label="How long">${REST_FOR.map((m) => html`<button class="morebtn tap" data-rest-for=${m} @click=${() => this._restStart(m)}>${art('lock', 36)}<span><b>${say(m)}</b><span class="muted">${m ? `Opens by itself at ${fmtTime(new Date(Date.now() + m * 60_000))}` : 'A parent opens it with the PIN'}</span></span></button>`)}</div>
      ${own && on ? html`<button class="pill tap" data-act="rest-lift" @click=${() => this._restOpen()}>Open the panel now</button>` : nothing}
      <span class="muted">Set times, such as meals, are in Settings, Screen.</span>`;
  }
  private _pinAsk: { reason: string; run: () => void; sheet?: string; strict?: boolean; cancel?: () => void; kid?: boolean } | null = null;
  /** (batch 15) a picture-mode child's page is on screen: a pad opened from it is his */
  /** calm: everywhere when the house says so; otherwise a child's page (and Music opened from it) follows his own choice, and the shared pages move.
   *  A child's page is animated until calm is chosen (the owner, 14 Nov 2026). */
  private get _calmNow(): boolean {
    const kp = this._kp, mk = this._page === 'music' && this._musicKid ? this._config.kids?.find((k) => k.name === this._musicKid) : undefined;
    return this._config.calm === true || (kp ? !!kp.calm : mk ? !!kidPrefs(mk).calm : false);
  }
  private get _picKid(): boolean { return this._page === 'kid' && this._kidOn?.mode === 'picture'; }
  /** who the open Ask sheet is for: a child's name; '' for a parent (or anyone, when Ask is not set by child); null while it is still asking who */
  private _asker: string | null = '';
  private _tick?: number;
  private _poll?: number;
  private _fetchedKey = '';
  private _fetchGen = 0;
  private _dayKey = '';
  private _toastTimer?: number;

  setConfig(config: FamilyHubConfig): void {
    // the rules live in validate.ts, where Settings applies the same ones before it saves
    const bad = configError(config); if (bad) throw new Error(bad);
    if (this._page === 'kid' && !(config.kids ?? [])[this._kid]) this._page = 'planner';
    setWeekendExtra(config.bedtime_weekend_extra);
    setSchoolCal(config.school_terms, config.public_holidays); // (batch 70) the day rule @school reads the card's own term days
    setVoice(config.voice, () => this.hass); forgetLines(); this._voiceSynced = false; this._cuesWarmed = false;
    setPinShuffle(config.pin_shuffle !== false); setUnlockMinutes(config.pin_minutes ?? 5);
    this._config = config;
    let snd: string | null = null;
    try { snd = localStorage.getItem(SOUNDS_KEY); } catch { /* storage unavailable */ }
    this._snd = snd === 'on' || snd === 'quiet' || snd === 'off' ? snd : config.sounds === false ? 'off' : config.sounds === 'quiet' ? 'quiet' : 'on';
    setSounds(this._snd === 'off' ? false : this._snd === 'quiet' ? 'quiet' : true);
    let saved: string | null = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch { /* storage unavailable */ }
    this._theme = themeById(saved || config.theme || 'sea').id;
    { const m = initDarkMode(config.dark); if (m !== this._dkMode) this._dkByHand = true; this._dkMode = m; this._dkEval(); }
    let look: string | null = null;
    try { look = localStorage.getItem(LOOK_KEY); } catch { /* storage unavailable */ }
    this._look = lookById(look || config.look).id;
    setLook(this._look);
    try { this._opts = JSON.parse(localStorage.getItem(LOOK_OPTS_KEY) || '{}') ?? {}; } catch { this._opts = {}; }
    if (this._morningWindow()) this._page = 'morning';
    this._onResize();
  }
  getCardSize(): number { return 12; }
  static getStubConfig(): FamilyHubConfig { return { type: 'custom:family-hub-card', family_name: 'everyone', theme: 'sea' }; }

  /** (29 Nov) on the wall panel a long press opens no browser menu ("Open in new window" and the like); text boxes keep theirs */
  private _noMenu = (e: Event): void => {
    if (!isWall()) return;
    const t = e.composedPath()[0] as Element | undefined;
    if (t?.closest?.('input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
  };
  connectedCallback(): void {
    this._lostWatch(); // (batch 31) kept failures' lists, followed again
    this.addEventListener('contextmenu', this._noMenu);
    super.connectedCallback();
    this.addEventListener('click', this._swallow, true); window.addEventListener('pointerup', this._wakeUp, true); window.addEventListener('pointercancel', this._wakeUp, true);
    this.addEventListener('click', this._tapMark, true); this.addEventListener('click', this._tapSfx);
    loadFonts('Inter', 'Bricolage Grotesque');
    // (0.38.52) a note's reminder on a phone opens the Notes page (?fhpage=notes)
    try { if (new URLSearchParams(location.search).get('fhpage') === 'notes') this._page = 'notes'; } catch { /* no location */ }
    this._tick = window.setInterval(() => this._onTick(), 1000);
    this._unlockOff = onUnlock(() => { const m = Math.ceil(unlockLeft() / 60_000); if (m && !this._lockMins) this._lastTouch = Date.now(); /* (W1's review) a window that opens is a touch: a PIN typed on a keyboard is stopped by the pad before the card hears it, and going home must not lock a window the moment it opens */ this._lockMins = m; if (!unlockLeft()) releaseNotes(); this.requestUpdate(); });
    // Settings was open when the dashboard drew the card again (it does after a save): it comes back open, on the same pane
    if (resumeNow()) this._sheet = 'settings';
    this._poll = window.setInterval(() => { this._fetchedKey = ''; this._refresh(); this._loadSoon(); }, 5 * 60_000);
    // Home Assistant away and back (house.ts): the line comes and goes, and everything is read afresh when it answers again, with no reload
    this._pinger = window.setInterval(() => { void this._ping(); void this._picsNight(); }, 60_000);
    this._offHouse = onHouse((isUp) => this._houseChanged(isUp));
    // a stuck or strange screen heals itself (R1.3, watchdog.ts); just after one of its reloads the screensaver comes straight back
    watchdog.attach(this._watchHost);
    { const r = Watchdog.resume(); if (r?.art) { this._lastTouch = Date.now() - QUIET_MS; if (r.manual) this._nightManual = true; this._art.enter([]); } }
    // (batch 3) reloaded because Settings was asked for on another build: it is asked for again, PIN and all, on this one
    try { const at = Number(sessionStorage.getItem(SETTINGS_AFTER)); sessionStorage.removeItem(SETTINGS_AFTER); if (at && Date.now() - at < 60_000) window.setTimeout(() => this._openSettings(), 0); } catch { /* no storage */ }
    this.addEventListener('pointerdown', this._touched, { capture: true }); this.addEventListener('pointermove', this._dust, { passive: true });
    this._offDkMode = onDarkMode(() => { this._dkMode = getDarkMode(); this._dkByHand = true; this._dkEval(); });
    document.addEventListener('visibilitychange', this._vis);
    window.addEventListener('keydown', this._keys);
    (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready.then(() => { if (this.isConnected) this._fitFrame(); });
    window.addEventListener('resize', this._onResize); this._onResize();
    this._ro = new ResizeObserver(() => this._onResize()); this._ro.observe(this);
  }
  /**
   * Fit the screen. The panel is designed on a fixed canvas (1280×800 wide, 900×1280 tall). A bigger screen scales it up.
   * A screen as wide as the canvas but shorter (a laptop inside Home Assistant) is never scaled down (controls would fall
   * under 44 px and words under their size): the frame goes compact instead: a 56 px header without the greeting,
   * 12 px gutters and a narrower right rail. Phones are never scaled down either.
   */
  private _onResize = (): void => {
    const fixed = Number(this._config?.scale);
    // what stands above the card: Home Assistant's header, unless Kiosk Mode hides it, which leaves --header-height at 56 px
    // (29 Nov, seen on the Planar with kiosk mode on: a 56 px white band under the dock). Measured from where the card really starts.
    const head = this._headNow();
    this.style.setProperty('--fh-head', `${head}px`);
    const w = this.getBoundingClientRect().width || window.innerWidth;
    const hgt = window.innerHeight - head;
    // a phone is narrower than any tablet: it gets its own arrangement and scrolls like a normal phone page
    // (a phone on its side is short rather than narrow: it must not get the wall layout shrunk to fit)
    const shape: Shape = w < 600 || (window.innerHeight < 500 && w < 1000) ? 'phone' : hgt > w * 1.15 ? 'tall' : 'wide';
    if (shape === 'phone' && getShape() !== 'phone' && this._view === 'week') { this._view = 'day'; this._viewWas = 'week'; }
    else if (shape !== 'phone' && getShape() === 'phone' && this._viewWas) { if (this._view === 'day') this._view = this._viewWas; this._viewWas = ''; }
    setShape(shape);
    const [dw, dh] = shape === 'tall' ? [900, 1280] : [1280, 800];
    // wide enough for the canvas (a laptop, the wall): never below 1, a short screen goes compact. Narrower than the canvas (a tablet):
    // the pages do not yet reflow to a narrower canvas, so the width alone sets the scale, and a short screen still goes compact.
    // never below 1 at any size: a screen smaller than the canvas (a tablet, a laptop inside Home Assistant) keeps every control and word at its
    // size; the frame goes compact and the pages reflow by width (data-n1 under 1240 px, data-n2 under 1100 px, data-n3 under 900 px).
    const wz = w / dw, hz = hgt / dh;
    const z = fixed > 0 ? Math.max(1, fixed) : shape === 'phone' ? Math.min(1.25, Math.max(1, w / 430)) : Math.min(1.6, Math.max(1, Math.min(wz, hz)));
    const compact = shape !== 'phone' && (w / z < dw - 4 || hgt / z < dh - 4);
    setNarrow(shape === 'phone' ? 0 : w / z < 900 ? 3 : w / z < 1100 ? 2 : w / z < 1240 ? 1 : 0);
    if (Math.abs(z - this._z) > 0.01 || compact !== this._compact) { this._z = Math.round(z * 100) / 100; this._compact = compact; this.requestUpdate(); }
    else if (this.hasUpdated) this._fitFrame();
  };
  /** the height above the card in the page: its own top (scrolled back), or Home Assistant's --header-height when the card is not laid out yet */
  private _headNow(): number {
    const r = this.getBoundingClientRect();
    const top = Math.round(r.top + (window.scrollY || 0));
    if (r.height > 0 && top >= 0 && top < 200) return top;
    return parseFloat(getComputedStyle(this).getPropertyValue('--header-height')) || 0;
  }
  private _headWas = -1;
  private _z = 1;
  private _viewWas: '' | 'week' = '';
  private _ro?: ResizeObserver;
  disconnectedCallback(): void {
    this._still.release(); // (batch 57) nothing is left still when the card is taken off the page
    this.removeEventListener('contextmenu', this._noMenu);
    super.disconnectedCallback(); this._unlockOff?.();
    this.removeEventListener('click', this._swallow, true); window.removeEventListener('pointerup', this._wakeUp, true); window.removeEventListener('pointercancel', this._wakeUp, true); this._art.dispose();
    this.removeEventListener('click', this._tapMark, true); this.removeEventListener('click', this._tapSfx);
    window.removeEventListener('resize', this._onResize); this._ro?.disconnect(); window.removeEventListener('keydown', this._keys);
    for (const un of this._lostSubs.values()) un(); this._lostSubs.clear();
    clearInterval(this._tick); clearInterval(this._poll); clearInterval(this._photoTimer); clearInterval(this._alarmRep); this._alarmRep = 0; // (batch 48b) a card that is gone asks for no further round
    clearTimeout(this._partyT); clearTimeout(this._toastTimer); clearTimeout(this._dinner?.timer); clearTimeout(this._off?.timer);
    this._photoTimer = undefined; this._photos = [];
    this.removeEventListener('pointerdown', this._touched, { capture: true }); this.removeEventListener('pointermove', this._dust);
    document.removeEventListener('visibilitychange', this._vis);
    this._offDkMode?.(); clearTimeout(this._dkFadeTimer);
    clearInterval(this._pinger); this._offHouse?.(); this._offHouse = undefined; this._houseT.forEach((t) => clearTimeout(t)); this._houseT = [];
    watchdog.detach(this._watchHost);
  }
  /* ---------------- the watchdog (R1.3, watchdog.ts): what it is told about this card ---------------- */
  private _watchHost: WatchHost = {
    // nobody touching, and nothing that a reload would cut off: the same things that keep the screensaver away (a timer, typing, a call, a sheet, the PIN)
    quiet: () => Date.now() - this._lastTouch >= QUIET_MS && !this._fingerDown && !this._held('reload'),
    art: () => ({ on: this._art.on, night: this._art.on && this._isNight(), manual: this._nightManual }),
    hass: () => this.hass,
    log: () => this._config?.health?.log ?? this._config?.health?.use_log,
    screen: () => this._use.screen,
    poke: () => this.requestUpdate(),
  };
  /* ---------------- Home Assistant out of reach (R1.2, house.ts) ---------------- */
  private _pinger?: number; private _offHouse?: () => void; private _houseT: number[] = [];
  private _wasConn = true; private _pingMiss = 0; private _kickAt = 0;
  /** Whether the house is answering, from Home Assistant's own word on the websocket and this card's ping. */
  private _houseEval(): void {
    const c = this.hass?.connected;
    if (c === false) { this._wasConn = false; this._pingMiss = 0; setHouse(false); return; }
    if (!this._wasConn) { this._wasConn = true; this._pingMiss = 0; } // a new socket: the ping starts again from nothing
    if (this._pingMiss < 2) setHouse(true);
  }
  /** Once a minute, while the screen is shown: a socket can stay "open" to a computer that has gone (asleep, unplugged) and never say so.
   *  Two pings unanswered in a row count as the house gone, and the socket is dropped so Home Assistant's library makes a new one (at most every two minutes). */
  private async _ping(): Promise<void> {
    const h = this.hass, conn = h?.connection;
    if (!h || !conn?.ping || h.connected === false || document.hidden) return;
    try { await inTime(conn.ping(), 10_000); this._pingMiss = 0; this._houseEval(); }
    catch {
      if (++this._pingMiss < 2) return;
      setHouse(false);
      if (Date.now() - this._kickAt > 120_000) { this._kickAt = Date.now(); try { conn.reconnect?.(true); } catch { /* the library will try by itself */ } }
    }
  }
  private _houseChanged(isUp: boolean): void {
    this._houseT.forEach((t) => clearTimeout(t)); this._houseT = [];
    if (!isUp) { this._houseT.push(window.setTimeout(() => this.requestUpdate(), DOWN_SHOW_MS + 50)); this.requestUpdate(); return; }
    // back: everything that was read once is read again now, and again a little later (just after a restart Home Assistant may still be loading its calendars)
    forgetAllMedia(); // (batch 50, R-130) a picture's address signed before a restart may be refused now: each is asked for afresh
    const again = (): void => { if (!this.isConnected) return; this._fetchedKey = ''; this._refresh(); void this._loadSoon(); this._waitSeen = ''; this._dnSeen = ''; this.requestUpdate(); };
    again(); this._houseT.push(window.setTimeout(again, 60_000), window.setTimeout(again, 3 * 60_000));
  }
  /** The one plain line while Home Assistant is away, in place of the header's chips (on every page, a child's included). */
  private _houseLine(): TemplateResult | null {
    if (houseUp() || downFor() < DOWN_SHOW_MS) return null;
    const at = new Date(asAt()), when = sameDay(at, new Date()) ? fmtTime(at) : `${fmtDow(at)} ${fmtTime(at)}`;
    return html`<div class="capsule" aria-live="polite"><button class="cap tap house" data-kind="house" data-p="0" @click=${() => this._say(DOWN_MORE, 9000)}>${icon('alert', 20)}<span>${downLine(when)}</span></button></div>`;
  }
  /* ---------------- Christmas and New Year (party.ts): the four days, and nothing on any other ---------------- */
  /** today's celebration, or null: another day, or `party: false` in the card's settings */
  private get _fest(): Fest | null { return this._config?.party === false ? null : festOn(this._now); }
  private get _party(): FhParty | null { return this._fest ? this.renderRoot?.querySelector('fh-party') as FhParty | null : null; }
  /** (0.39.2) fairy dust behind a sliding finger: not where a finger draws, types or turns something */
  private _dust = (pe: PointerEvent): void => { if (!this._fest || !this._fingerDown || pe.pointerType === 'mouse' || pe.composedPath().some((n) => n instanceof Element && n.matches('canvas, input, textarea, .keys, .kb, .tray, .drum, .artm, fh-pin'))) return; this._party?.dust(pe.clientX, pe.clientY); };
  private _jingleAt = 0; private _partyT = 0; private _playedAt = 0;
  /** What a tune may do now. By itself (`auto`) only on a shared screen, by day, with no music on: never from a phone in a pocket, nor before
   *  the house is up on Christmas morning. A press on the banner always plays, softly in quiet hours. */
  private _partySound(auto: boolean): '' | 'soft' | 'full' {
    const quiet = isQuiet(new Date(), this._config.quiet?.start ?? '20:00', this._config.quiet?.end ?? '06:30');
    return !auto ? (quiet ? 'soft' : 'full') : quiet || new Date().getHours() < PARTY_UP_H || getShape() === 'phone' || ownDevice() || this._musicPlaying() ? '' : 'full';
  }
  /** (0.39.13) a touch given to the celebration alone, over a screen locked to the screensaver: what it lands on answers, with its own small sound */
  private _partyPlay(x: number, y: number): void {
    const pt = this._party; if (!pt || pt.showing) return; const found = pt.burst(x, y, 10);
    if (!pt.claimed && found) playTune('found', tune('found'), TUNE_GAIN * PARTY_FX, isQuiet(new Date(), this._config.quiet?.start ?? '20:00', this._config.quiet?.end ?? '06:30') ? 0.35 : 1);
  }
  /** locked to the screensaver: after a touch, where to open it shows for a few seconds */
  private _lockPeekAt = 0; private _lockPeekT = 0;
  private _lockPeek(): void { this._lockPeekAt = Date.now(); this.requestUpdate(); clearTimeout(this._lockPeekT); this._lockPeekT = window.setTimeout(() => this.requestUpdate(), LOCK_PEEK_MS + 60); }
  private _lockPill(): TemplateResult | typeof nothing {
    if (!this._restPics() || !this._art.on || Date.now() - this._lockPeekAt >= LOCK_PEEK_MS) return nothing;
    return html`<button class="lockpill tap" data-act="lock-show" style=${LIVE} @click=${() => { this._lockPeekAt = 0; this._lastTouch = Date.now(); this._art.wake(); }}>${icon('lock', 22)}<span>Locked. Tap here to open it</span></button>`;
  }
  /** something is up that the show must not cover, or somebody is in the middle of something */
  private _partyBusy(): boolean { return !!(this._sheet || this._pinAsk || this._alarm || this._dinner || this._off || this._rest.on) || this._morningHold() || document.visibilityState !== 'visible' || !!this._focused()?.matches('input, textarea, select'); }
  /** The first touch of each of the four days, and a touch that wakes the screensaver three hours or more after the last show, starts it. The
   *  touch itself does what it always does; if that opens something, the show waits for another. */
  private _partyWake(woke: boolean): void {
    if (this._party?.showing || this._calmNow) return;
    let was: { d?: string; at?: number } = {}; try { was = JSON.parse(localStorage.getItem(PARTY_KEY) ?? '{}') as typeof was; } catch { /* storage unavailable */ }
    const at = Math.max(Number(was.at) || 0, this._playedAt); if ((was.d === ymd(new Date()) || (this._playedAt && sameDay(new Date(this._playedAt), new Date()))) && !(woke && Date.now() - at > PARTY_AGAIN_MS)) return;
    clearTimeout(this._partyT); this._partyT = window.setTimeout(() => { if (this._fest && !this._partyBusy() && !this._fingerDown && !this._art.on) this._partyShow(true); }, PARTY_WAIT_MS);
  }
  private _partyShow(auto = false): void {
    const f = this._fest, p = this._party; if (!f || !p) return;
    clearTimeout(this._partyT); // (a press on the banner is a first touch too: ended early, the show does not start again)
    this._playedAt = Date.now(); try { localStorage.setItem(PARTY_KEY, JSON.stringify({ d: ymd(new Date()), at: this._playedAt })); } catch { /* storage unavailable */ }
    p.show(f.title, festSub(f, new Date()), this._partySound(auto));
  }
  /** midnight: the year turns with the page (or the picture) on screen; heard only where somebody has touched it in the last quarter-hour */
  private _partyMidnight = (): void => {
    this._now = new Date(); this._playedAt = Date.now();
    void this.updateComplete.then(() => { const f = this._fest, p = this._party; if (!f || !p || this._partyBusy()) return; p.show(f.title, festSub(f, this._now), Date.now() - this._lastTouch < 15 * 60_000 && getShape() !== 'phone' && !ownDevice() ? 'soft' : '', 'midnight'); });
  };
  /** where the house is, for the globe on Christmas Eve (Home Assistant's own place; kept, so the layer is not told again every second) */
  private _homeMemo: { lon: number; lat: number } | null = null;
  private _homeAt(): { lon: number; lat: number } | null {
    const c = this.hass?.config as { longitude?: unknown; latitude?: unknown } | undefined, lon = Number(c?.longitude), lat = Number(c?.latitude);
    if (!c || !Number.isFinite(lon) || !Number.isFinite(lat) || (lon === 0 && lat === 0)) return null;
    if (this._homeMemo?.lon !== lon || this._homeMemo?.lat !== lat) this._homeMemo = { lon, lat };
    return this._homeMemo;
  }
  /** an act's own small sound (a bauble rung, a present opened): only where a tune would play by itself, and never over another */
  private _partyAct = (e: Event): void => {
    const id = (e as CustomEvent<string>).detail; if (id !== 'found' && id !== 'jingle' && id !== 'pop') return;
    if (this._partySound(true) !== 'full' || Date.now() - this._jingleAt < 900) return; this._jingleAt = Date.now(); playTune(id, tune(id), TUNE_GAIN * PARTY_FX);
  };
  private _partyLayer(calm: boolean): TemplateResult | typeof nothing {
    const f = this._fest; if (!f) return nothing;
    return html`<fh-party .fest=${f.id} .look=${this._lk} .calm=${calm} .dark=${this._darkNow} .phone=${getShape() === 'phone'} .art=${this._art.on} .night=${this._isNight() && !nearMidnight(this._now)} .hush=${santaNight(this._now)}
      .hold=${!!(this._pinAsk || this._alarm || this._dinner || this._off) || (this._restPics() && this._art.on ? false : !!this._sheet || this._rest.on) /* (0.39.13) over a screen locked to the screensaver the celebration plays on */ || this._morningHold(this._now) || (this._idle && (getShape() === 'phone' || ownDevice())) /* a phone left lying does not run its battery down */} .home=${this._homeAt()} @midnight=${this._partyMidnight} @party-sound=${this._partyAct} @acts-came=${() => this.requestUpdate()}></fh-party>`;
  }
  /** across the top of the planner, on the day itself: a tap plays the show again */
  private _festBan(): TemplateResult | typeof nothing {
    const f = this._fest; if (!f) return nothing;
    return html`<button class="fpban tap" data-hush data-act="party" data-fest=${f.id} aria-label=${`${festHead(f, this._now)} ${festSub(f, this._now)} ${f.id === 'xeve' ? 'Where is Santa?' : f.id === 'nye' ? 'Where is midnight?' : 'Play the show'}`} @click=${() => this._partyShow()}>
      <span class="fpbg" aria-hidden="true">${festBanner(f)}</span><span class="fpem" aria-hidden="true">${f.emoji}</span>
      <span class="fpw"><b class="fpt" style="font-variant-numeric:tabular-nums">${festHead(f, this._now)}</b><span class="fps2">${festSub(f, this._now)}</span></span>
      <span class="fpgo" aria-hidden="true">${solid('play', 20)}<span>${f.id === 'xeve' ? 'Where is Santa?' : f.id === 'nye' ? 'Where is midnight?' : 'Play the show'}</span></span></button>`;
  }
  /** on every other page, a child's too: the day in the header, after everything the header needs to say */
  private _festChip(): TemplateResult | typeof nothing {
    const f = this._fest; if (!f || this._page === 'planner') return nothing;
    return html`<button class="cap tap fpcap" data-hush data-kind="party" data-kind2=${f.kind} data-p="7" data-act="party" aria-label=${`${f.title} Play the show`} @click=${() => this._partyShow()}><span class="fce" aria-hidden="true">${f.emoji}</span><span style="white-space:nowrap;font-variant-numeric:tabular-nums">${festHead(f, this._now, true)}</span></button>`;
  }
  /** a festive day in the week: its strip under the date (any year, any week) */
  private _festStrip(f: Fest, today: boolean): TemplateResult {
    return html`<button class="holstrip fest tap" style=${`--h1:${f.c1};--h2:${f.c2};--hink:${f.ink}`} data-act="fest-strip" aria-label=${f.strip} @click=${(e: MouseEvent) => { if (today) { this._partyShow(); return; } const b = (e.currentTarget as Element).getBoundingClientRect(); this._party?.burst(b.left + b.width / 2, b.top, 16); }}><span class="hse" aria-hidden="true">${f.emoji}</span><span class="hsw fpsw">${f.strip}</span></button>`;
  }
  private _touched = (ev?: Event): void => {
    this._fingerDown = true;
    this._lastTouch = Date.now(); if (this._idle) this._idle = false;
    this._use.tap(this._sheet ? `s-${this._sheet}` : this._page);
    if (this._page === 'music') this._musicAt = Date.now();
    // the touch that wakes the panel from its artwork does only that: whatever lies under the finger is not pressed
    if (this._fest) this._partyWake(this._art.on);
    if (this._art.on) {
      // (0.39.13) locked to the screensaver: a touch plays with the celebration's decorations and shows where the lock is; it never wakes the page.
      // A touch on the show is the show's own (it ends it, or spins the globe); a press on the pill is the pill's
      if (this._restPics()) { const p = ev as PointerEvent | undefined, pill = !!p?.composedPath().some((n) => n instanceof Element && n.matches('.lockpill'));
        if (pill) { this._dropped = false; return; }
        if (p && !this._party?.showing) { p.stopPropagation(); if (p.isPrimary !== false) this._dropped = true; this._partyPlay(p.clientX, p.clientY); }
        this._lockPeek(); return; }
      this._wakeDown = true; this._art.wake(); return; }
    // (batch 61, R-098) a touch that goes down while what is under it has only just arrived is dropped whole, however late it lifts:
    // nothing under it hears it go down, its click is swallowed (`_swallow`), it draws the soft bloom and asks for no sound
    const pe = ev as PointerEvent | undefined;
    // (a second finger never changes what the first finger's press is)
    // (0.39.13) a touch on the hide-and-seek elf is his alone: he is found, and whatever lies under him is not pressed
    const grab = !!pe && pe.isPrimary !== false && !this._sheet && !this._pinAsk && !!this._party?.grabs(pe.clientX, pe.clientY); if (grab) this._party!.burst(pe!.clientX, pe!.clientY, 10);
    const drop = !!pe && (grab || this._settling(pe)); if (!pe || pe.isPrimary) { this._dropped = drop; this._byFinger = pe?.pointerType === 'touch' || pe?.pointerType === 'pen'; } this._handAt = Date.now();
    if (drop) pe!.stopPropagation();
    this._touchFx(ev);
  };
  /** when a press last went down or came up (a long press on the dock is still a person's move), whether it is a finger's, and the window */
  private _handAt = 0; private _byFinger = false; private _settleUntil = 0; private _dropped = false;
  /** Only a finger or a pen is held back (a double tap is a child's; a mouse's double click is a deliberate adult's). Never the timer's
   *  alarm or House info's alert hold, which must always be heard, nor where a finger draws, types or turns a drum (a gesture, not a tap).
   *  A PIN pad keeps its own guard (its first 400 ms) and is not a sheet. */
  private _settling(pe: PointerEvent): boolean {
    if ((pe.pointerType !== 'touch' && pe.pointerType !== 'pen') || Date.now() >= this._settleUntil) return false;
    return !pe.composedPath().some((n) => n instanceof Element && n.matches('.alarm, .alarm *, .sosbtn, canvas, input, textarea, [contenteditable], .keys, .kb, .tray, .drum'));
  }
  /** (28 Nov, the owner on the Planar: "things happening when the screen is touched") every touch blooms where the finger is, in the look's own hand;
   *  softer where it lands on nothing, so the touch still shows it was felt. Not where a finger draws or types, nor with a mouse. A dock place hops. */
  private _touchFx(ev?: Event): void {
    const pe = ev as PointerEvent | undefined;
    if (!pe || typeof pe.clientX !== 'number' || pe.pointerType === 'mouse' || !pe.isPrimary) return;
    const path = pe.composedPath() as Element[];
    const hit = (sel: string): Element | undefined => path.find((n) => n instanceof Element && n.matches(sel));
    if (hit('canvas, input, textarea, [contenteditable], .keys, .kb, .tray, .drum, .artm, [data-nofx]')) return;
    const press = hit('button, [role="button"], [role="switch"], [role="checkbox"], [role="tab"], a, .tap');
    const lk = this._lk, kid = this._kidOn, variant = lk === 'obsidian' ? 'obsidian' : lk === 'fridge' || lk === 'orbit' || lk === 'sports' ? lk : `glass:${themeById(kid?.theme ?? this._theme).id}`;
    // (batch 12) a press a child's page will drop draws the soft bloom: asked at the moment of the touch
    // (batch 27) and a press the morning board will drop
    const kidPage = hit('fh-kid, fh-morning') as (Element & { isDeaf?: (uid: string | null) => boolean }) | undefined, deaf = !!kidPage?.isDeaf?.(hit('[data-uid]')?.getAttribute('data-uid') ?? null);
    spark('touch', { x: pe.clientX, y: pe.clientY }, { variant, soft: !press || deaf || this._dropped || !!hit('[data-sosrest]') /* (batch 44) the alert button resting: the press is dropped */ || !!hit('[data-wait]') /* (batch 48a) a control whose request is still out: the press is dropped */ });
    // (Christmas and New Year) and a few flakes or bits of confetti with it; three sleigh bells (or a popper) now and then, on a shared screen
    const pt = this._party; if (pt && !this._dropped && !pt.showing) { const found = pt.burst(pe.clientX, pe.clientY, press ? 10 : 6); if (pt.claimed) { /* the act it landed on makes its own sound */ } else if (found) playTune('found', tune('found'), TUNE_GAIN * PARTY_FX, isQuiet(new Date(), this._config.quiet?.start ?? '20:00', this._config.quiet?.end ?? '06:30') ? 0.35 : 1); /* (0.39.8) an ordinary press no longer jingles: only a decoration that was touched answers, and very softly */ }
    // a place in the dock hops as it is chosen
    const dock = hit('nav.dock .item');
    const pic = this._dropped ? null : dock?.querySelector('svg'); // (batch 61) a dropped press chooses nothing, so nothing hops
    if (pic && parseFloat(getComputedStyle(dock as Element).getPropertyValue('--m-d') || '1') !== 0 && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      try { pic.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-7px) scale(1.12)', offset: 0.35 }, { transform: 'translateY(1px) scale(.97)', offset: 0.7 }, { transform: 'translateY(0) scale(1)' }], { duration: 420, easing: 'ease-out', composite: 'add' }); } catch { /* an engine without additive animations: it stays still */ }
  }
  /** The screensaver (artmode.ts). Presence counts as a touch. */
  private _art = new ArtMode(this, () => this._config, () => { this._lastTouch = Date.now(); if (this._idle) this._idle = false; });
  private _nightKey = '';
  private _musicAt = 0; private _wakeDown = false; private _swallowUntil = 0;
  private _wakeUp = (): void => { this._fingerDown = false; this._handAt = Date.now(); if (this._wakeDown) { this._wakeDown = false; this._swallowUntil = Date.now() + 120; } };
  private _swallow = (e: Event): void => {
    // (batch 61) a dropped touch's own click (a key's click, detail 0, is never one)
    const drop = this._dropped && (e as MouseEvent).detail > 0; if (drop) this._dropped = false;
    if (drop || this._wakeDown || Date.now() < this._swallowUntil) { e.stopImmediatePropagation(); e.preventDefault(); }
  };
  /** True while the artwork must not come up (or must give way): the `art` column of `_holds` (batch 21). */
  /** (0.39.13) locked to the screensaver, only what must be seen keeps the pictures down (a timer, a call, the alarm, the PIN pad, a school morning): a sheet waiting underneath does not */
  private _artBlocked(): boolean { return this._restPics() ? this._morningHold() || this._timerLeft() !== null || !!this._dinner || !!this._off || !!this._alarm || !!this._pinAsk : this._held('art'); }
  /** A line or two for the artwork's clock: when to leave, what is next, the bins, the weather. Never the whole planner. */
  private _artLines(): string[] {
    const c = this._config, now = this._now, t = now.getTime(), out: string[] = [];
    if (this._morningWindow(now)) {
      const mins = minsNow(now), leave = [...new Set((c.kids ?? []).map((k) => hm(k.leave_by ?? c.morning?.leave_by ?? '08:15')))].filter((m) => m > mins && m - mins <= 90).sort((a, b) => a - b)[0];
      if (leave !== undefined) out.push(leave - mins === 1 ? 'Leave in 1 minute' : `Leave in ${leave - mins} minutes`);
    }
    // (0.39.4) Christmas Eve, once he has set off: where Santa is, first
    if (this._fest?.id === 'xeve') { const sa = santaAt(now); if (sa.phase === 'away') out.push(`🎅 ${sa.line}`); }
    // (0.39.13) Christmas Day and Boxing Day: a cracker joke, its question for a minute and then its answer; the sleeps to a holiday wait those two days, so the next event keeps the second line
    const joke = this._fest?.id === 'xmas' || this._fest?.id === 'box'; if (joke) out.push(`🎉 ${crackerAt(now)}`);
    if (this._fest?.id === 'nye' && oursLeft(now) > 0) out.push(`🎆 Our New Year in ${oursClock(oursLeft(now))}`); /* (0.39.18) the family's countdown, over the picture too */
    if (this._fest?.id === 'nye' || this._fest?.id === 'nyd') { const ya = yearAt(now); if (ya.phase === 'rolling') out.push(`🎆 ${ya.line}`); else if (ya.phase === 'home') out.push(`🎆 ${ya.sub}`); /* once it is the new year here: where midnight is heading now */ }
    // (0.38.56) a family holiday from three weeks out: the sleeps to it, or the day of it
    if (!joke) { const h = holSoon(this._hols, now, 21); if (h) out.push(`${themeOf(h.theme).emoji} ${holWords(h, holNow(h, now))}`); }
    const next = this._soon.find((e) => !e.allDay && e.start.getTime() > t && e.start.getTime() - t < 18 * 3_600_000 && !this._private(e));
    if (next) { const mins = Math.round((next.start.getTime() - t) / 60000); out.push(mins <= 45 ? `${next.title} in ${mins} min` : `${sameDay(next.start, now) ? '' : 'Tomorrow: '}${next.title} at ${fmtTime(next.start)}`); }
    const bn = this._bins(now);
    if (bn && bn.bins.length && (sameDay(bn.night, now) || sameDay(bn.night, addDays(now, 1)))) out.push(`${sameDay(bn.night, now) ? 'Bins out tonight' : 'Bins out tomorrow night'}: ${bn.bins.join(' and ')}`);
    const w = this.hass?.states[c.weather ?? ''];
    // after dark "Sunny" is wrong: "Clear", as the header says (batch 5); seen on the screensaver at 10:40 pm in the preview, 28 Nov
    if (w) { const temp = Number(w.attributes.temperature), max = this._wx.max, dark = !this._sunUp(); out.push([dark && w.state === 'sunny' ? 'Clear' : COND[w.state] ?? '', Number.isFinite(temp) ? `${Math.round(temp)}°` : '', max !== undefined && now.getHours() < 15 && !dark ? `top of ${Math.round(max)}°` : ''].filter(Boolean).join(' · ')); }
    return out.filter(Boolean).slice(0, 2);
  }

  /** the header's padlock: minutes left in a parent's unlock (0.38.32), redrawn when the minute changes */
  private _lockMins = 0; private _unlockOff?: () => void;
  /** (28 Nov) a page's cards arrive one after another, a few tens of milliseconds apart, as the page rises: the eye reads them in order.
   *  Web Animations with `fill: backwards`, so nothing keeps a transform once it has arrived and a press is answered meanwhile; none in calm mode. */
  private _cascade(): void {
    try {
      if (this._calmMotion()) return;
      const b = this.renderRoot.querySelector<HTMLElement>('.fh > .body'); if (!b) return;
      const roots: ParentNode[] = [...b.children].map((c) => (c as HTMLElement).shadowRoot ?? c);
      const vw = innerWidth * innerHeight, seen: Element[] = [];
      for (const r of roots) for (const n of (r as ParentNode).querySelectorAll?.('.glass, .card, section') ?? []) {
        const box = n.getBoundingClientRect(); if (box.width * box.height < vw * 0.015 || box.height < 40 || seen.some((p) => p.contains(n))) continue;
        seen.push(n); if (seen.length >= 6) break;
      }
      const els = (seen.length ? seen : [...b.children]).sort((a, c) => { const p = a.getBoundingClientRect(), q = c.getBoundingClientRect(); return Math.round(p.left / 40) - Math.round(q.left / 40) || p.top - q.top; });
      els.forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 30 + i * 35, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    } catch { /* an older engine: the page simply appears */ }
  }
  private _calmMotion(): boolean {
    const f = this.renderRoot.querySelector<HTMLElement>('.fh');
    return !f || parseFloat(getComputedStyle(f).getPropertyValue('--m-d') || '1') === 0 || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }
  /** (28 Nov) a little life while someone is about: every 20 seconds one place in the dock gives a small wiggle, as a toy on a shelf would.
   *  Not while idle, under the screensaver or a sheet, or in calm mode; never the place you are on. (batch 29, R-121) Not on the morning
   *  board, not anywhere in the school morning's hold, and not on a child's page while a job waits for him or his timer runs: something
   *  moving at the edge of the eye pulls a child off the one job in front of him. */
  private _wiggleAt = 0;
  private _wiggle(now: number): void {
    if (now - this._wiggleAt < 20_000) return; this._wiggleAt = now;
    if (this._idle || this._art.on || this._sheet || document.visibilityState !== 'visible' || Date.now() - this._lastTouch > 90_000 || this._calmMotion()) return;
    if (this._page === 'morning' || this._morningHold() || this._kidBusy()) return;
    const items = [...this.renderRoot.querySelectorAll<HTMLElement>('nav.dock .item:not([aria-current="page"]) svg')]; if (!items.length) return;
    const pic = items[Math.floor(Math.random() * items.length)];
    try { pic.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-9deg) translateY(-2px)', offset: 0.2 }, { transform: 'rotate(7deg)', offset: 0.45 }, { transform: 'rotate(-4deg)', offset: 0.7 }, { transform: 'rotate(0deg)' }], { duration: 700, easing: 'ease-in-out', composite: 'add' }); } catch { /* still */ }
  }
  /** (2 Dec, the owner: "return the screen to the main planner view after 30 seconds of inactivity unless already in screensaver mode")
   *  (4 Dec) while music plays on one of the `music_home` speakers (the kitchen's and the lounge room's on the live card), home is the Music page,
   *  reached after `music_home_seconds` (15) untouched; music anywhere else changes nothing.
   *  Looked at every second. After `idle_seconds` (30 by default) untouched, the panel goes back to the planner's week on today (the morning
   *  board on a school morning, as Planner's place in the dock is then), closing any sheet; not while the screensaver is up. Something a person
   *  is part-way through (Settings, adding an event, Ask, the PIN pad, a half-written note, a drawing not yet saved) keeps the old three minutes. */
  /** (batch 29, R-121) a child's page with a job waiting for him (its Now) or one of his timers running */
  private _kidBusy(): boolean {
    if (this._page !== 'kid') return false;
    const el = this.renderRoot.querySelector('fh-kid') as (HTMLElement & { _nowUid?: string; _practice?: Practice | null }) | null;
    const k = this._kidOn;
    return !!el?._nowUid || !!(el?._practice && el._practice.end > Date.now()) || (!!k && this._timers(true).some((x) => x.k === k));
  }
  private _goHome(idleFor: number, idle: number): void {
    // (batch 16, R-033) a note written on this screen opens once the screen has gone home or the screensaver has come up: the parent has walked away
    if (this._art.on) { releaseNotes(); pinForget(); /* (W1's review) the screensaver ends Settings' own minute as it ends the window */ }
    // (batch 38's review) words held in a box keep the page three minutes, the screensaver's own wait: under the screensaver they then go
    // home with the page, so a box's words have an end and are not shown to the next person to wake the panel
    if (this._fingerDown || (this._art.on && !(idleFor > MIDWAY_MS && this._wordsHeld()))) return;
    // (batch 18 of the December review's plan, R-105) the owner's asks of 2 to 4 Dec were for the wall: a phone-sized screen, and a screen marked
    // a parent's own, never go home by themselves. One thing still closes there: an open Medicine sheet, whose record was read when it opened,
    // so a sheet left for hours would show an old record that looks live
    if (getShape() === 'phone' || ownDevice()) { if (this._sheet === 'meds' && idleFor > MEDS_CLOSE_MS) this._sheet = ''; return; }
    if (idle <= 0) return;
    // (batch 16) left untouched the plain wait, the screen counts as gone home even when it is already on its home page
    if (idleFor > idle) releaseNotes();
    // (3 Dec, the owner: "the screen should default back to the music screen whenever music is playing instead of the planner screen")
    // while any of the Music page's speakers plays, home is the Music page; once it stops, the panel waits 30 s more, then the planner
    // (batch 29, R-042; question 4a's default) on a school morning, while the window is open, home is the morning board whatever is
    // playing: music in the kitchen does not take the wall away from the one screen the morning is run from. Music keeps its 15 s at every
    // other hour
    const morning = this._morningWindow();
    const music = !morning && this._musicPlaying();
    if (music) this._musicHeld = Date.now();
    const home: Page = morning ? 'morning' : music ? 'music' : 'planner';
    // (W1, R-016) a panel already on its home page has gone home once the plain wait has passed untouched (three minutes while something holds it)
    if (this._page === home && !this._sheet && (home === 'music' || (this._view === 'week' && sameDay(this._anchor, new Date())))) { if (idleFor > (this._midWay() ? Math.max(idle, MIDWAY_MS) : idle)) this._homeLock(); return; }
    const quiet = Math.min(idleFor, music ? Infinity : Date.now() - this._musicHeld);
    // (4 Dec, the owner: "only auto switch to the music page after 15 seconds if the kitchen and/or lounge room Sonos are playing music")
    // (R-006) the page is never changed under an open sheet before the plain wait: More keeps its 30 s even while music plays; House info keeps three minutes
    const wait = music && !this._sheet ? Math.max(1, this._config?.music_home_seconds ?? 15) * 1000 : music ? Math.max(idle, (this._config?.music_home_seconds ?? 15) * 1000) : idle;
    if (quiet <= (this._midWay() ? Math.max(wait, MIDWAY_MS) : wait)) return;
    { const a = this._pinAsk; if (a) { this._pinAsk = null; a.cancel?.(); } } // (W1's review) a pad left unanswered does not follow the panel home: asked on a child's page, it would have stood over the planner
    releaseNotes(); if (idleFor > idle) this._homeLock(); /* (W1) the quick hop to Music while it plays (15 s) is not yet "gone home": the lock waits for the plain wait, above */
    if (home === 'music') { this._page = 'music'; this._sheet = ''; return; }
    this._page = home; this._sheet = ''; this._view = 'week'; this._anchor = new Date();
  }
  private _musicHeld = 0;
  /** (W1, R-016) going home locks: the parent's window ends and so does Settings' own minute (the panel's own closes start none: batch 53's N15),
   *  so the wall a parent walked away from is not left open for whoever comes next. A sheet the panel closes on the way loses its unsaved changes, as before */
  private _homeLock(): void { if (unlockLeft() > 0) lockNow(); pinForget(); }
  /** Something is playing on one of the speakers that bring the panel to Music (`music_home`; without it, any of the Music page's own speakers: its room list, the configured players, the main player), the TV's sound aside. */
  private _musicPlaying(): boolean {
    const h = this.hass; if (!h) return false;
    const home = this._config?.music_home ?? [];
    const ids = home.length ? home : [...rooms(h, this._config?.music_players ?? []).map((p) => p.entity_id), ...(this._config?.music_players ?? []), this._config?.music_player ?? ''];
    // the TV's sound through the lounge's Sonos is not music: the panel should not jump to Music every time the TV is on
    // (batch 77) a room is asked what it really plays (roomNow): music started on the speaker itself counts, the TV's sound and a film never do
    return ids.some((id) => { const x = id ? roomNow(h, id)?.show : undefined; return !!x && x.state === 'playing' && isMusic(x); });
  }
  /** (batch 77) What the main player's room is really playing (roomNow): what the rail, the header's chip and the dock show, and where their Pause goes. */
  private _np(): RoomNow | undefined { const id = this._config?.music_player; return id && this.hass ? roomNow(this.hass, id) : undefined; }
  /**
   * (batch 21, the plan's section 6 item 2) What holds the panel: one table, three columns, each case ticked for each.
   * `home`: going home waits three minutes untouched (`_midWay`) rather than the plain wait. `art`: the screensaver does not come up, and gives
   * way if it is up (`_artBlocked`). `reload`: the watchdog does not reload the page for a fault, the nightly fresh start or a new build (its
   * quiet test, which also wants three untouched minutes). The columns differ on purpose and are not merged: were they one list, More and a
   * kitchen timer would hold the page three minutes, or the screensaver would cover a running timer. Later batches add rows here (30b, 38, W1).
   * Nothing kept ever holds a reload: a drawing left on another page, a timer's end time.
   */
  private _holds: readonly { what: string; home: boolean; art: boolean; reload: boolean; on: () => boolean }[] = [
    // a school morning, from the board's start to the window's end: the morning board stays in sight (the second review's cut, item 4; to the window's end since 0.38.30)
    { what: 'the school-morning hold', home: false, art: true, reload: true, on: () => this._morningHold() },
    { what: 'a running kitchen timer', home: false, art: true, reload: true, on: () => this._timerLeft() !== null },
    { what: 'the dinner call counting down', home: false, art: true, reload: true, on: () => !!this._dinner },
    { what: 'All off counting down', home: false, art: true, reload: true, on: () => !!this._off },
    { what: 'the alarm sounding', home: false, art: true, reload: true, on: () => !!this._alarm },
    // (R-006) House info, the page made for a stranger reading slowly (an address read out to 000), keeps the three minutes too
    { what: 'Settings, Add event, Ask, the wall\'s hidden sheet, House info', home: true, art: true, reload: true, on: () => ['settings', 'add', 'chat', 'wall', 'sitter'].includes(this._sheet) },
    { what: 'any other open sheet (More, Medicine, Looks…)', home: false, art: true, reload: true, on: () => !!this._sheet },
    { what: 'the PIN pad', home: true, art: true, reload: true, on: () => !!this._pinAsk },
    { what: 'a half-written note', home: true, art: false, reload: false, on: () => this._sheet === 'noticed' && !!this._nt.text.trim() },
    // (batch 38, R-097; question 3b's default) a box with words typed and not yet sent keeps the panel three minutes, as a half-written note
    // does: Groceries, Music's search and Call a room's message, a note on Notes, a dinner plan. Going home only: nothing is stored, and the
    // screensaver and a reload are not held (Settings' unsaved changes still go at three minutes, as before: section 9.2)
    { what: 'words typed and not yet sent', home: true, art: false, reload: false, on: () => this._wordsHeld() },
    { what: 'typing in a box', home: false, art: true, reload: true, on: () => { const f = this._focused(); return !!f && (f.matches('input, textarea, select') || f.isContentEditable); } },
    // someone choosing music is given longer, but only while something is actually playing
    { what: 'choosing music while something plays (ten minutes)', home: false, art: true, reload: true, on: () => this._page === 'music' && Date.now() - this._musicAt < 10 * 60_000 && Object.values(this.hass?.states ?? {}).some((x) => x.entity_id.startsWith('media_player.') && x.state === 'playing') },
    // (batch 30b's review) an open page's practice holds to a minute past its end, not for as long as Home Assistant stays away to end it
    { what: 'a call, practice, the Style Studio painting, a pad on the page', home: false, art: true, reload: true, on: () => { const page = this.renderRoot.querySelector('fh-music, fh-kid, fh-doodle') as (HTMLElement & { _calling?: boolean; _practice?: Practice | null; _studio?: boolean }) | null; return !!(page?._calling || (page?._practice && page._practice.end > Date.now() - LATE_MS) || page?.shadowRoot?.querySelector('fh-studio [aria-busy="true"], fh-pin')); } },
    // (batch 21, R-087) "part-way through" has an end: an unsaved drawing holds for three minutes after the last touch, then nothing
    // (a scribble walked away from must not hold back a new build for good; a reload after that loses it, as batch 21b holds)
    // More › Night is asked for by a person, so a drawing does not cancel it (the drawing stays on the easel under it)
    // (batch 30b, R-055) a child's timer running (practice, "Start with me" or a song job's), on any page: its end is news, so the
    // screensaver waits for it, and for its end (a minute at most past it, while Home Assistant is away). Going home is not held (the chip
    // goes with the header), and a reload is not: what is kept is only an end time. More › Night is asked for by a person: it is not cancelled
    { what: 'a child\'s timer running', home: false, art: true, reload: false, on: () => !this._nightManual && this._timers(true, LATE_MS).length > 0 },
    { what: 'an unsaved drawing touched in the last three minutes', home: true, art: true, reload: true, on: () => { const d = this._drawingShown(); return !!d && d._blank === false && Date.now() - this._lastTouch < MIDWAY_MS && !this._nightManual; } },
  ];
  /** (batch 38's review) the Notes editor sits over the page, not over the dock: while it holds unsent words a press on the dock nudges it
   *  (the same as a press outside it), rather than taking the page and its words away. Its Cancel or X still closes it */
  private _notesHold(): boolean {
    if (this._page !== 'notes') return false;
    const n = this.renderRoot.querySelector('fh-notes') as (HTMLElement & HoldsWords & { nudgeEditor?: () => void }) | null;
    if (!n?.wordsHeld?.()) return false;
    n.nudgeEditor?.(); return true;
  }
  /** (batch 38) a page's box (Groceries, Music, Notes) or the dinner plan holds words not yet sent or saved */
  private _wordsHeld(): boolean {
    if (this._sheet === 'dinner' && this._dinnerWords()) return true;
    return !!(this.renderRoot.querySelector('fh-groceries, fh-music, fh-notes') as (HTMLElement & HoldsWords) | null)?.wordsHeld?.();
  }
  /** the dinner being edited differs from what is kept for that day (what it opened with does not count) */
  private _dinnerWords(): boolean { const d = this._dn; return !!d.day && (d.text.trim() !== (this._dinners[d.day]?.text ?? '').trim() || !!d.buy.trim()); }
  /** (batch 38, R-097) a sheet whose box holds words not yet sent: Add event, Ask, the note for a child, the dinner plan */
  private _sheetWords(s: Sheet): boolean {
    if (s === 'add' || s === 'chat') return !!(this.renderRoot.querySelector(s === 'add' ? 'fh-add-event' : 'fh-chat') as (HTMLElement & HoldsWords) | null)?.wordsHeld?.();
    if (s === 'noticed') return !!this._nt.text.trim();
    if (s === 'dinner') return this._dinnerWords();
    return false;
  }
  /** (batch 38) a press outside a sheet closes it, unless the sheet holds unsent words: then it nudges, so the press is answered, and stays. Its X still closes it */
  private _closeOutside(s: Sheet, close: () => void): void {
    if (!this._sheetWords(s)) { close(); return; }
    const add = s === 'add' ? this.renderRoot.querySelector('fh-add-event') as (HTMLElement & { shutList?: () => void }) | null : null;
    add?.shutList?.();
    nudge(add ? add.shadowRoot?.querySelector('.box') : this.renderRoot.querySelector('.scrim > .sheet'));
  }
  private _held(col: 'home' | 'art' | 'reload'): boolean { return this._holds.some((h) => h[col] && h.on()); }
  private _midWay(): boolean { return this._held('home'); }
  /** (batch 57, R-118) under the screensaver (its fade-in over) everything outside it is still; idle, every endless animation; else nothing */
  private _stillMode(): Stillness { return this._art.on && this._under ? 'all' : this._idle ? 'endless' : ''; }
  private _onTick(): void {
    const now = new Date(), timerOn = this._timerLeft() !== null;
    this._wiggle(now.getTime());
    // Kiosk Mode (or anything else) can take Home Assistant's header away after the card has sized itself: look again every few seconds
    if (now.getSeconds() % 5 === 0) { const hd = this._headNow(); if (hd !== this._headWas) { this._headWas = hd; this._onResize(); } }
    { const m = Math.ceil(unlockLeft() / 60_000); if (m && this._art.on) lockNow(); /* the screensaver locks a parent's unlock (0.38.32) */ else if (m !== this._lockMins) { if (!m) releaseNotes(); /* (batch 16) a parent's window that ends by itself */ this._lockMins = m; this.requestUpdate(); } }
    if (this._config) this._dkEval();
    if (this._config) this._restTick(now);
    if (this._config) {
      const was = this._art.on;
      const night = this._isNight();
      this._art.tick(Date.now() - this._lastTouch, this._artBlocked(), this._eventsOn(now, this._soon).map((e) => e.title), night, this._restPics() ? REST_ART_IDLE_MS : 0);
      if (this._art.on !== was) this._now = now;
      { const under = this._art.on && Date.now() - this._art.since >= ART_IN_MS; if (under !== this._under) { this._under = under; this.requestUpdate(); } }
      // "Night" lasts until the panel is next woken
      if (!this._art.on && this._nightManual) this._nightManual = false;
      this._art.backlight(this._art.on ? (night ? 'night' : 'art') : 'hub', now.getTime());
    }
    // second-by-second only while something is counting down; otherwise every 15 s
    // (batch 30b) a practice chip counts down each second too, where it can show (his own page draws its own countdown)
    if (timerOn || this._dinner || this._off || now.getSeconds() % 15 === 0 || (this._fest?.id === 'nye' && oursLeft(now) > 0) /* (0.39.18) the family's countdown to 9 pm ticks each second */ || (this._page !== 'kid' && (this._pShown || this._timers().length > 0))) this._now = now;
    const idleFor = Date.now() - this._lastTouch;
    const idle = (this._config?.idle_seconds ?? HOME_AFTER_S) * 1000;
    this._endTimers();
    this._goHome(idleFor, idle);
    // (batch 57) still at rest: the roots are walked again at most every 5 s (STILL_LOOK_MS), whatever the 15 s below
    this._still.apply(this.renderRoot as ShadowRoot, this._stillMode(), Date.now());
    if (now.getSeconds() % 15) return;
    { const hc = this._config?.health, t = Date.now();
      // the wall panel tells Home Assistant it is alive; other screens stay quiet, so a phone can't make a dead panel look well
      if (hc?.heartbeat && this.hass?.states[hc.heartbeat] && isWall() && t - this._beatAt >= BEAT_MS) { this._beatAt = t; Promise.resolve(this.hass.callService('input_datetime', 'set_datetime', { timestamp: Math.floor(t / 1000) }, { entity_id: hc.heartbeat })).catch(() => { this._beatAt = t - BEAT_MS + 60_000; }); }
      if (hc?.use_log && t - this._useAt >= USE_FLUSH_MS) { this._useAt = t; void this._use.flush(this.hass, hc.use_log); }
      if (now.getSeconds() === 0) this._calTick++; }
    setMuted(this._config?.quiet?.mute === true && isQuiet(now, this._config?.quiet?.start ?? '20:00', this._config?.quiet?.end ?? '06:30'));
    if (!this._idle && idleFor > 60_000) this._idle = true;
    const d = ymd(now);
    if (d !== this._dayKey) { this._dayKey = d; if (idleFor > idle) this._anchor = new Date(); this._fetchedKey = ''; this._refresh(); this._loadSoon(); }
  }

  /** Pass fresh hass to the open page without re-rendering the whole card. */
  protected shouldUpdate(ch: PropertyValues): boolean {
    if (ch.has('hass')) setMediaHass(this.hass);
    // whether Home Assistant is answering is read from every new hass, even one that changes nothing on screen (the line and the pages follow from it)
    if (ch.has('hass')) { const was = houseUp(); this._houseEval(); if (houseUp() !== was) return true; }
    if (ch.size === 1 && ch.has('hass') && this._config) {
      const old = ch.get('hass') as Hass | undefined;
      this.renderRoot?.querySelectorAll(CHILD_TAGS).forEach((el) => { (el as any).hass = this.hass; });
      return changed(old, this.hass, this._watch());
    }
    return true;
  }
  private _watch(): string[] {
    const c = this._config;
    // (the asks list: the bell, and the dinner line kept on it, must not wait for the next minute's tick)
    const h = this.hass, ma = c.music_player && h ? maOf(h, c.music_player) : undefined, room = ma && h ? [ma, ...twinsOf(h, ma)] : [];
    return [askList(c), c.weather, this._warnId(), c.music_player, ...room, c.reminders, 'timer.kitchen', 'input_text.fh_panel_message', 'input_number.family_jar',
      ...(c.people ?? []).map((p) => p.entity), ...(c.kids ?? []).map((k) => kidEntities(k).avatar),
      ...(c.meds ?? []).flatMap((m) => [`input_datetime.fh_med_${m.id}`, `input_text.fh_med_${m.id}_by`])].filter((x): x is string => !!x);
  }

  /** A pressed header or dock button plays its drawing's little movement once (data-just). A dock place that is about to open plays its arrival instead (see updated). Only one button moves at a time. */
  private _moveT = 0;
  private _move(el: Element | null, attr: 'data-just' | 'data-arrive', ms: number): void {
    if (!el) return;
    this.renderRoot.querySelectorAll('[data-just], [data-arrive]').forEach((x) => { if (x.matches('.dock .item, .right > .hb')) { x.removeAttribute('data-just'); x.removeAttribute('data-arrive'); } });
    void (el as HTMLElement).offsetWidth; el.setAttribute(attr, ''); clearTimeout(this._moveT); this._moveT = window.setTimeout(() => el.removeAttribute(attr), ms);
  }
  private _btnJust = (e: Event): void => {
    const b = (e.target as Element | null)?.closest?.('.dock .item, .right > .hb'); if (!b || b.matches('.kidbtn')) return;
    if (b.hasAttribute('data-arrive') || (b.matches('.dock .item[aria-current]') && b.getAttribute('aria-current') !== 'page')) return; // it has just become the page (the page is drawn before this runs), or is about to: its arrival plays
    this._move(b, 'data-just', 700);
  };
  /** the voice in use has been copied to Home Assistant's side since the settings last changed (voice.ts, voiceSync) */
  private _voiceSynced = false; private _cuesWarmed = false;
  protected updated(ch: PropertyValues): void {
    // (batch 57, R-118) still at rest, in every component; a touch plays it all again in this same render
    this._still.apply(this.renderRoot as ShadowRoot, this._stillMode(), Date.now(), ['_page', '_kid', '_view', '_sheet', '_idle'].some((k) => ch.has(k)));
    // (batch 43) the record is read whenever the Medicine sheet opens, however it was opened; a question left from an earlier opening goes
    if (ch.has('_sheet') && this._sheet === 'meds' && ch.get('_sheet') !== 'meds') { this._medDup = null; void this._loadMedLog(); }
    watchdog.drawn();
    if (!this._voiceSynced && this.hass?.states && this._config?.voice?.sync) { this._voiceSynced = true; void voiceSync(this.hass, this._config.chat?.pipeline); }
    // the spoken cues: have Home Assistant make each line in the house voice before a speaker ever asks for it (cues.ts, warmCues)
    if (!this._cuesWarmed && this.hass?.states && this._config) { this._cuesWarmed = true; void warmCuesOnce(this._config); }
    if (ch.has('_page') && ch.get('_page') !== undefined && this._page !== 'kid') this._move(this.renderRoot.querySelector('.dock .item[aria-current="page"]:not(.kidbtn)'), 'data-arrive', 900);
    if (ch.has('hass')) this._watchJar();
    if (ch.has('_page')) this._use.open(this._page);
    if (ch.has('_page') && ch.get('_page') !== undefined && !this._idle && !this._art.on && Date.now() - this._handAt < 2_000) this._party?.pop();
    if (ch.has('_sheet')) { if (this._sheet) this._use.open(`s-${this._sheet}`); if (this._sheet !== 'sitter' && this._wifiUntil) this._wifiUntil = 0; }
    // the nightly artwork reads its limit and its style from the record: keep that line in step with the card's configuration
    // (batch 50, R-104: never this screen's look or a child's own, which a pick or his page standing open would have written for every screen)
    if (this.hass && this._config) { const key = `${JSON.stringify(this._config.art ?? {})}|${this._config.look ?? ''}|${!!this.hass.states[artListOf(this._config)]}|${(this._config.kids ?? []).map((k) => `${k.name}:${k.likes ?? ''}`).join('|')}`; if (key !== this._nightKey) { this._nightKey = key; void syncNightly(this.hass, this._config); } }
    if (ch.has('hass') || ch.has('_view') || ch.has('_anchor') || this._span !== this._spanWas) { this._spanWas = this._span; this._refresh(); }
    if (ch.has('hass')) this._checkAlarm();
    const root = this.renderRoot.querySelector('.fh');
    if (root) for (const o of lookById(this._lk).options ?? []) root.toggleAttribute(`data-opt-${o.id}`, this._optOn(o));
    if (this._page === 'planner' && this._view === 'week') this._measureWeek();
    this._fitFrame();
    this.renderRoot.querySelectorAll('.scrolly').forEach(scrollCue);
    { const d = this.renderRoot.querySelector<HTMLElement>('nav.dock'); d?.toggleAttribute('data-more', d.scrollWidth - d.scrollLeft - d.clientWidth > 6); }
    // one entrance for a change of page or planner view (waking from the night screen is not a change of page)
    // (N13) a page that arrives while the panel is idle, or under the screensaver, gets no entrance: the idle pause (.fh.idle *) would hold it at
    // opacity 0 until a touch. Neither the idle mark nor the last touch is written, so going home and the screensaver keep their clocks
    const quietly = this._idle || this._art.on;
    if (ch.has('_page') || ch.has('_kid') || ch.has('_view')) { const b = this.renderRoot.querySelector<HTMLElement>('.fh > .body'); if (b) { b.removeAttribute('data-in'); if (!quietly) { void b.offsetWidth; b.setAttribute('data-in', ''); } } }
    if (!quietly && ((ch.has('_page') && ch.get('_page') !== undefined) || (ch.has('_kid') && ch.get('_kid') !== undefined))) requestAnimationFrame(() => this._cascade());
    // what lies behind an open sheet or the PIN pad is out of reach of the keyboard and of a screen reader
    { const behind = !!this._sheet || !!this._pinAsk || this._art.on; this.renderRoot.querySelectorAll<HTMLElement>('.fh > header, .fh > .body, .fh > nav.dock').forEach((x) => { x.inert = behind; }); }
    // the PIN pad has gone and a sheet is open: focus goes into the sheet, not back to the header behind it
    if (ch.has('_pinAsk') && !this._pinAsk && this._sheet && !ch.has('_sheet') && this._sheet !== 'add') this._focusSheet();
    if (ch.has('_sheet')) {
      if (this._sheet) { if (this._sheet !== 'add') this._focusSheet(); }
      else if (ch.get('_sheet')) { const o = this._opener; this._opener = null; if (o?.isConnected) o.focus({ preventScroll: true }); }
    }
  }

  /** Focus goes into the sheet that has just opened. The Ask sheet puts it in the question field, except on a touch screen, where a focused field could raise the system keyboard. */
  private _focusSheet(): void {
    const sheet = this.renderRoot.querySelector<HTMLElement>('.scrim > .sheet'); if (!sheet) return;
    const chat = sheet.querySelector('fh-chat') as (HTMLElement & { focusField?: () => void; updateComplete?: Promise<unknown> }) | null;
    sheet.focus({ preventScroll: true });
    if (chat?.focusField && !window.matchMedia('(pointer: coarse)').matches) void chat.updateComplete?.then(() => { if (this._sheet === 'chat' && !this._pinAsk) chat.focusField!(); });
  }
  /** The element that has focus, looking through shadow roots. */
  private _focused(): HTMLElement | null {
    let a: Element | null = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
    return a instanceof HTMLElement && a !== document.body ? a : null;
  }
  /** Escape closes whatever is on top (the PIN pad, then the dinner countdown, then a sheet); Tab stays inside an open sheet. */
  private _keys = (e: KeyboardEvent): void => {
    // a key is a touch: it keeps the screensaver away, and brings the panel back from it
    this._lastTouch = Date.now(); if (this._idle) this._idle = false; if (this._art.on) this._art.wake();
    if (e.key === 'Escape' && !e.defaultPrevented) {
      if (this._pinAsk) { const pad = this.renderRoot.querySelector('fh-pin') as (HTMLElement & { cancel?: () => void }) | null; if (pad?.cancel) pad.cancel(); else this._pinAsk = null; } else if (this._dinner) this._dinnerCancel(); else if (this._off) this._offCancel(); else if (this._sheet) this._sheet = ''; else return;
      e.preventDefault();
    } else if (e.key === 'Tab' && this._sheet && this._sheet !== 'add' && !this._pinAsk) {
      const sheet = this.renderRoot.querySelector<HTMLElement>('.scrim > .sheet'); if (!sheet) return;
      // the stops are gathered through nested shadow roots (the Ask sheet's controls live inside fh-chat), in the order they are drawn
      const all: HTMLElement[] = [], walk = (root: ParentNode): void => { root.querySelectorAll<HTMLElement>('*').forEach((x) => { if (x.matches('button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]') && x.offsetParent !== null) all.push(x); if (x.shadowRoot) walk(x.shadowRoot); }); };
      walk(sheet);
      const now = this._focused(), at = now ? all.indexOf(now) : -1;
      if (!all.length) return;
      const lost = at < 0 && now !== sheet;
      if (lost || (e.shiftKey ? at <= 0 : at === all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
    }
  };

  /**
   * After each render and resize, measure what cannot be known from CSS alone:
   * the header row (which chips fit), where sheets may sit, how many reminders and month lines fit.
   */
  private _fitFrame(): void {
    const root = this.renderRoot, fh = root.querySelector<HTMLElement>('.fh'), hd = root.querySelector<HTMLElement>('header');
    if (!fh || !hd) return;
    this._fitHeader(hd);
    if (getShape() !== 'phone') {
      const dock = root.querySelector<HTMLElement>('nav.dock'), body = root.querySelector<HTMLElement>('.fh > .body'), row = parseFloat(getComputedStyle(fh).rowGap) || 16;
      // where the bars are joined to the page (the Glass frame) a sheet needs only a small step in from them, not a whole row gap
      const gap = body && body.offsetTop - (hd.offsetTop + hd.offsetHeight) < 2 ? 8 : row;
      const top = Math.round(hd.offsetTop + hd.offsetHeight + gap), bot = dock ? Math.round(fh.clientHeight - dock.offsetTop + gap) : this._bot;
      if (Math.abs(top - this._top) > 1) this._top = top;
      if (Math.abs(bot - this._bot) > 1) this._bot = bot;
    }
    const list = root.querySelector<HTMLElement>('.remlist');
    if (list) {
      const total = this._reminders.length; let show = total;
      // rows are 44 px; the list's 6 px of padding at the top (room for a focus ring) is counted, and its "+N more" sits in the card's heading, not under the rows (129)
      const pad = parseFloat(getComputedStyle(list).paddingTop) || 0;
      if (getShape() !== 'phone' && total * 44 + pad > list.clientHeight + 1) show = Math.max(1, Math.floor((list.clientHeight + 1 - pad) / 44));
      if (show !== this._remShow) this._remShow = show;
    }
    const cell = root.querySelector<HTMLElement>('.month .cell');
    if (cell) {
      // counted from the cell's outer height, so every look shows the same number of lines in the same cell
      const n = Math.max(0, Math.floor((cell.offsetHeight - 12 - 20) / 21));
      if (n !== this._mLines) this._mLines = n;
    }
  }
  /**
   * One header row. Chips are whole or absent, never cut: when the row is too full the weather chip loses its badge, then its
   * second line; then lesser chips (the next event, bins, a message) go; then who-is-home; then the weather chip.
   * A medication or timer chip is the last thing to go. The round pill button hides while a medication chip is showing.
   */
  private _fitHeader(hd: HTMLElement): void {
    const cap = hd.querySelector<HTMLElement>('.capsule'); if (!cap) return;
    const chips = [...cap.querySelectorAll<HTMLElement>('.cap')], med = chips.find((c) => c.dataset.kind === 'med');
    const wide = getShape() === 'wide', phone = getShape() === 'phone';
    const over = (): boolean => cap.scrollWidth > cap.clientWidth + 1 || hd.scrollWidth > hd.clientWidth + 1;
    const run = (medChip: boolean): void => {
      for (const c of chips) c.hidden = false;
      cap.removeAttribute('data-one'); hd.removeAttribute('data-fit'); hd.toggleAttribute('data-medchip', medChip);
      if (phone) return;
      const steps: string[] = [], step = (s: string): void => { if (over()) { steps.push(s); hd.setAttribute('data-fit', steps.join(' ')); } };
      const drop = (min: number, keep: number): void => { for (let i = chips.length - 1; i >= 0 && over(); i--) if (Number(chips[i].dataset.p) >= min && chips.filter((c) => !c.hidden).length > keep) chips[i].hidden = true; };
      if (wide) { step('nobadge'); step('slim'); }
      drop(3, 0);
      if (wide) { step('nowho'); step('nowx'); }
      drop(0, 1);
      if (over()) cap.setAttribute('data-one', '');
      // a chip that went may have left room: give the weather chip back what still fits
      while (steps.length) { const s = steps.pop()!; hd.setAttribute('data-fit', steps.join(' ')); if (over()) { steps.push(s); break; } }
      if (steps.length) hd.setAttribute('data-fit', steps.join(' ')); else hd.removeAttribute('data-fit');
    };
    run(!!med);
    if (med?.hidden) run(false);
  }

  /** Short labels for everyone on the panel, kept distinct ("Ju" and "Ja" rather than two "J"s). */
  private get _short(): Record<string, string> {
    const c = this._config;
    return shortNames([...(c.people ?? []).map((p) => p.name), ...(c.kids ?? []).map((k) => k.name),
      ...(c.calendars ?? []).map((x) => x.name ?? this.hass?.states[x.entity]?.attributes.friendly_name ?? x.entity)]);
  }
  /** The person chip: their colour and their initial, so colour is never the only cue. */
  private _chip(who: string, colour: ColourSlot | undefined, sm = false): TemplateResult {
    return html`<span class="init ${sm ? 'sm' : ''}" style="--c:${slotVar(colour)}" role="img" aria-label=${who}>${this._short[who] ?? (who[0] ?? '').toUpperCase()}</span>`;
  }

  /** Hide event cards that don't fully fit a day column and count them into "+N more". */
  /** per day: how many cards the fit hid that are over (`e`, "2 earlier") and that are still to come (`m`, "+2 more") (batch 8) */
  private _clip: Record<string, { e: number; m: number }> = {};
  private static _pen: CanvasRenderingContext2D | null | undefined;
  private _measureWeek(): void {
    const next: Record<string, { e: number; m: number }> = {};
    this.renderRoot.querySelectorAll<HTMLElement>('.week > .col').forEach((col) => {
      const box = col.querySelector<HTMLElement>('.evs'); if (!box) return;
      const evs = [...box.querySelectorAll<HTMLElement>(':scope > .ev')];
      for (const ev of evs) ev.style.display = '';
      col.removeAttribute('data-tight'); col.removeAttribute('data-wrap');
      // bin night shares the day's heading with the private-reminder lock: where both do not fit, the mark keeps only its bin, and on a
      // screen narrower than the wall it gives way (the header and House info still say which bins go out)
      const dh = col.querySelector<HTMLElement>('.dayhead'); col.removeAttribute('data-bin');
      if (dh?.querySelector('.binmk') && dh.scrollWidth > dh.clientWidth + 1) { col.setAttribute('data-bin', 'small'); if (dh.scrollWidth > dh.clientWidth + 1) col.setAttribute('data-bin', 'none'); }
      // only a word that is longer than its column may be hyphenated; everything else wraps between words
      const pen = (FamilyHubCard._pen ??= document.createElement('canvas').getContext('2d'));
      if (pen) for (const n of box.querySelectorAll<HTMLElement>('.ev .n')) { n.removeAttribute('data-hy'); /* measured at its full size: a marked title is set smaller */ const f = getComputedStyle(n); pen.font = `${f.fontWeight} ${f.fontSize} ${f.fontFamily}`; n.toggleAttribute('data-hy', Math.max(0, ...(n.textContent ?? '').split(/[\s\u2011-]+/).map((w) => pen.measureText(w).width)) > n.clientWidth); }
      // the room for events is measured, not guessed: the column, less its padding and its heading
      // (batch 8, N1) and, on a holiday day, the strip drawn between the heading and the events
      const cs = getComputedStyle(col), gap = parseFloat(cs.rowGap) || 0, eg = parseFloat(getComputedStyle(box).rowGap) || 0, head = col.querySelector<HTMLElement>('.dayhead'), strips = [...col.querySelectorAll<HTMLElement>(':scope > .holstrip')]; // (a trip's day may be Christmas too: two strips)
      const avail = col.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (head ? head.offsetHeight + gap : 0) - strips.reduce((n, x) => n + x.offsetHeight + gap, 0);
      let hs = evs.map((e) => e.offsetHeight);
      const on = evs.map(() => true);
      const total = (): number => { let t = 0, k = 0; on.forEach((o, i) => { if (o) { t += hs[i]; k++; } }); return t + Math.max(0, k - 1) * eg; };
      // a full day first drops the "where" lines; then finished events make room, oldest first; then the latest ones go
      if (total() > avail + 1) { col.setAttribute('data-tight', ''); hs = evs.map((e) => e.offsetHeight); }
      // a day with room to spare lets each "where" run to a second line instead of cutting it short
      else if (box.querySelector('.loc')) { col.setAttribute('data-wrap', ''); const was = hs; hs = evs.map((e) => e.offsetHeight); if (total() > avail + 1) { col.removeAttribute('data-wrap'); hs = was; } }
      if (total() > avail + 1) {
        const room = avail - 30 - gap; // the "+N more" pill sits directly under the last event shown
        for (let i = 0; i < evs.length && total() > room + 1; i++) if (evs[i].classList.contains('past')) on[i] = false;
        for (let i = evs.length - 1; i >= 0 && total() > room + 1; i--) on[i] = false;
        // a tall card may have gone and left room that a smaller one fills: nothing is hidden while it would fit; but (batch 8) a finished
        // card is never drawn while one still to come is hidden
        const past = (i: number): boolean => evs[i].classList.contains('past'), comingHidden = (): boolean => evs.some((_, j) => !on[j] && !past(j));
        for (let i = evs.length - 1; i >= 0; i--) if (!on[i] && !(past(i) && comingHidden())) { on[i] = true; if (total() > room + 1) on[i] = false; }
      }
      evs.forEach((ev, i) => { ev.style.display = on[i] ? '' : 'none'; });
      const e = on.filter((o, i) => !o && evs[i].classList.contains('past')).length, m = on.filter((o) => !o).length - e;
      if (e + m) next[box.dataset.day!] = { e, m };
    });
    // (batch 8) "13 earlier · +2 more" is the pill's longest form: where a narrow column (the iPad's) cannot hold it, its arrow gives way
    // first, then its size steps down to the strip's small size; its words stay whole
    this.renderRoot.querySelectorAll<HTMLElement>('.week > .col .more').forEach((more) => {
      const pill = more.querySelector<HTMLElement>('.mpill'), arrow = pill?.querySelector<SVGElement>('svg'); if (!pill || !arrow) return;
      const over = (): boolean => pill.scrollWidth > more.clientWidth + 0.5;
      arrow.style.display = ''; pill.style.fontSize = ''; pill.style.paddingInline = '';
      if (over()) arrow.style.display = 'none';
      if (over()) { pill.style.fontSize = 'var(--fs-1)'; pill.style.paddingInline = '8px'; }
    });
    if (JSON.stringify(next) !== JSON.stringify(this._clip)) { this._clip = next; this.requestUpdate(); }
  }

  // ---------- data ----------
  private _range(): [Date, Date] {
    if (this._view === 'day') { const s = startOfDay(this._anchor); return [s, addDays(s, 1)]; }
    if (this._view === 'month') { const s = startOfMonthGrid(this._anchor); return [s, addDays(s, 42)]; }
    const n = this._span, s = n < 7 ? startOfDay(this._anchor) : startOfWeek(this._anchor); return [s, addDays(s, n)];
  }
  /** How many days the week view shows: all seven where they fit, five or three on a narrower tablet (then starting from the chosen day, not from Monday). */
  private get _span(): number {
    const n = getNarrow(), s = getShape();
    return s === 'phone' ? 7 : s === 'tall' ? (n >= 3 ? 5 : 7) : n >= 3 ? 3 : n >= 2 ? 5 : 7;
  }
  private _spanWas = 7;
  /** Doodle was opened from the page of a child who cannot read: its colours and brushes run along the bottom edge, where he can reach */
  private _doodleLow = false;
  /** (batch 21) the one Doodle easel, kept while the page is left, so an unsaved drawing is there on return */
  private _doodle?: HTMLElement;
  /** the kept easel's drawing, when Doodle is the page shown (a drawing left on another page holds nothing) */
  private _drawingShown(): { _blank?: boolean } | null { return this._page === 'doodle' && this._doodle?.isConnected ? this._doodle as unknown as { _blank?: boolean } : null; }
  private _leftPicKid = 0; private _picHops = 9;
  private _refresh(): void {
    if (!this.hass || !this._config) return;
    const [a, b] = this._range();
    const key = `${this._view}|${a.toISOString()}`;
    if (key === this._fetchedKey) return;
    const first = !this._fetchedKey && !this._dayKey;
    this._fetchedKey = key;
    // (batch 9, R-068) a range not drawn yet shows what this screen last read for it at once; the read then replaces it
    if (this._evKey !== key) { const kept = this._keptEvents(a, b); if (kept.length) { this._events = kept; this._evKey = key; } }
    this._loadEvents(a, b).then((ev) => { if (ev && !(this._calError && this._events.length && this._evKey === key)) { this._events = ev; this._evKey = key; } }); // a failed poll keeps the last good week on screen
    this._loadWeather();
    this._loadReminders();
    if (first || !this._soon.length) this._loadSoon();
    if (this._config.photos && !this._photos.length && !this._photoTimer) this._loadPhotos();
  }
  private async _loadSoon(): Promise<void> {
    const a = startOfDay(new Date());
    const ev = await this._loadEvents(a, addDays(a, 3), true);
    if (ev) this._soon = ev;
  }

  private async _loadPhotos(): Promise<void> {
    const h = this.hass!, root = this._config.photos!;
    this._photoTimer = window.setInterval(() => this._nextPhoto(), (this._config.photo_minutes ?? 10) * 60_000);
    try {
      const r = await h.callWS<{ children: { media_content_id: string; media_class: string }[] }>({ type: 'media_source/browse_media', media_content_id: root });
      this._photos = r.children.filter((c) => c.media_class === 'image').map((c) => c.media_content_id);
      for (let i = this._photos.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this._photos[i], this._photos[j]] = [this._photos[j], this._photos[i]]; }
      this._nextPhoto();
    } catch (e) { console.warn('Family Hub: photo folder not found', root, e); }
  }
  private async _nextPhoto(): Promise<void> {
    if (!this._photos.length || !this.hass) return;
    const id = this._photos[this._photoIdx++ % this._photos.length];
    try {
      const r = await this.hass.callWS<{ url: string }>({ type: 'media_source/resolve_media', media_content_id: id });
      const img = new Image();
      img.onload = () => { this._photo = r.url; };
      img.src = r.url;
    } catch { /* skip */ }
  }

  private async _loadEvents(a: Date, b: Date, soon = false): Promise<CalEvent[] | null> {
    const cals = this._config.calendars ?? [];
    if (!cals.length || !this.hass) return [];
    const gen = soon ? 0 : ++this._fetchGen;
    const out: CalEvent[] = [];
    let failed = 0, keptAt = 0;
    const missed: string[] = [];
    await Promise.all(cals.map(async (c) => {
      const name = c.name ?? this.hass!.states[c.entity]?.attributes.friendly_name ?? c.entity;
      try {
        // a calendar that cannot be read just now shows the rows it last had for these days (house.ts), so a poll while Home Assistant is away keeps the week
        // (batch 9, R-068) and one that does not answer at all is given up after the 12 seconds every other call has, so it cannot hold the week back
        let rows: any[] | null = null;
        try { rows = await inTime(this.hass!.callApi<any[]>('GET', `calendars/${c.entity}?start=${encodeURIComponent(a.toISOString())}&end=${encodeURIComponent(b.toISOString())}`)); this._calSeen[c.entity] = Date.now(); keepRange(c.entity, soon ? 'soon' : this._view, a, b, rows ?? []); }
        catch (e) { missed.push(String(name)); const k = keptRange(c.entity, ['soon', 'day', 'week', 'month'], a, b); if (!k) throw e; rows = k.rows; keptAt = keptAt ? Math.min(keptAt, k.at) : k.at; noteKept(k.at); console.warn('Family Hub: calendar fetch failed, showing what was kept', c.entity, e); }
        this._calRows(c, rows ?? [], a, b, out);
      } catch (e) { failed++; console.warn('Family Hub: calendar fetch failed', c.entity, e); }
    }));
    this._calError = failed === cals.length; this._calTick++;
    if (!soon) { this._calKept = this._calError ? 0 : keptAt; this._calMissed = cals.map((c) => String(c.name ?? this.hass!.states[c.entity]?.attributes.friendly_name ?? c.entity)).filter((n) => missed.includes(n)); if (!missed.length) this._calFull = Date.now(); }
    if (!soon && gen !== this._fetchGen) return null; // a newer request won
    out.sort((x, y) => Number(y.allDay) - Number(x.allDay) || x.start.getTime() - y.start.getTime());
    return out;
  }

  /** (batch 9, R-068) the week as this screen last read it, from the kept rows alone, drawn at once on a fresh page while the calendars are asked */
  private _keptEvents(a: Date, b: Date): CalEvent[] {
    const out: CalEvent[] = [];
    for (const c of this._config.calendars ?? []) { const k = keptRange(c.entity, ['soon', 'day', 'week', 'month'], a, b); if (k) this._calRows(c, k.rows as any[], a, b, out); }
    out.sort((x, y) => Number(y.allDay) - Number(x.allDay) || x.start.getTime() - y.start.getTime());
    return out;
  }

  /** one calendar's rows for [a, b) as the planner's events, into `out` */
  private _calRows(c: CalendarConfig, rows: any[], a: Date, b: Date, out: CalEvent[]): void {
        const who = c.name ?? this.hass!.states[c.entity]?.attributes.friendly_name ?? c.entity;
        for (const r of rows ?? []) {
          if (!calShows(c, String(r?.summary ?? ''))) continue;
          // one odd row (no start, no end) must not lose the rest of that calendar
          const allDay = !!r?.start?.date, sv = allDay ? `${r.start.date}T00:00:00` : r?.start?.dateTime;
          const start = new Date(sv); if (!sv || isNaN(start.getTime())) continue;
          const ev = allDay ? (r.end?.date ? `${r.end.date}T00:00:00` : '') : r.end?.dateTime;
          let end = new Date(ev); if (!ev || isNaN(end.getTime())) end = new Date(start.getTime() + (allDay ? 86_400_000 : 3_600_000));
          if (start >= b || end <= a) continue; // (a kept row from a wider stretch of days)
          out.push({ title: String(r.summary ?? '').trim() || '(busy)', start, end, allDay, colour: c.colour, who, location: String(r.location ?? '').trim() || undefined, description: String(r.description ?? '').trim() || undefined, entity: c.entity, uid: r.uid ? String(r.uid) : undefined, recurrenceId: r.recurrence_id ? String(r.recurrence_id) : undefined, repeats: !!(r.rrule || r.recurrence_id), rrule: r.rrule ? String(r.rrule) : undefined });
        }
  }

  private async _loadWeather(): Promise<void> {
    const w = this._config.weather;
    if (!w || !this.hass?.states[w]) return;
    try {
      const res = await this.hass.callWS<any>({ type: 'call_service', domain: 'weather', service: 'get_forecasts', service_data: { type: 'daily' }, target: { entity_id: w }, return_response: true });
      const f = res?.response?.[w]?.forecast?.[0];
      this._wx = { max: f?.temperature, min: f?.templow, uv: f?.uv_index, rain: f?.precipitation };
      keep('wx-top', { day: ymd(new Date()), wx: this._wx });
    } catch { const k = kept<{ day: string; wx: FamilyHubCard['_wx'] }>('wx-top'); this._wx = k && k.v.day === ymd(new Date()) ? k.v.wx : {}; if (k && k.v.day === ymd(new Date())) noteKept(k.at); } // today's top and rain, as last read, while the house is away
  }
  /** Ticking a reminder completes it in its to-do list straight away. It stays, struck through, for four seconds; tapping it again in that time puts it back. */
  private _tickReminder(r: { uid: string; summary: string }): void {
    const t = this._config.reminders; if (!t || !this.hass) return;
    // a second tap while the first is still on its way to Home Assistant is not sent
    if (this._remOut.has(r.uid)) return;
    if (!houseUp()) { sfx('error'); this._say(SLOW_SAY); return; } // (Home Assistant is not answering: the reminder stays as it is)
    const undo = r.uid in this._remTk;
    clearTimeout(this._remTk[r.uid]);
    const drop = (): void => { const { [r.uid]: _, ...rest } = this._remTk; this._remTk = rest; };
    const leave = (): void => { drop(); this._remDue.delete(r.uid); this._reminders = this._reminders.filter((x) => x.uid !== r.uid); void this._loadReminders(); };
    // the row leaves four seconds after the tick, but never before Home Assistant has answered
    if (undo) drop();
    else this._remTk = { ...this._remTk, [r.uid]: window.setTimeout(() => { if (this._remOut.has(r.uid)) this._remDue.add(r.uid); else leave(); }, 4000) };
    sfx(undo ? 'untick' : 'tick');
    const row = [...this.renderRoot.querySelectorAll('button.rem')].find((b) => b.textContent?.trim() === r.summary);
    if (!undo) { const el = row?.querySelector('.check'); if (el) spark('tick', el); }
    this._remJust = r.uid; window.setTimeout(() => { if (this._remJust === r.uid) this._remJust = ''; }, 700);
    const n = (this._remSeq[r.uid] = (this._remSeq[r.uid] ?? 0) + 1); this._remOut.add(r.uid);
    void watched(row, this.hass.callService('todo', 'update_item', { item: r.uid, status: undo ? 'needs_action' : 'completed' }, { entity_id: t })).then((ok) => {
      if (this._remSeq[r.uid] !== n) return; // a later touch on the same row has taken over
      this._remOut.delete(r.uid);
      if (ok) { if (this._remDue.has(r.uid)) leave(); return; }
      // it did not work: the row goes back to how it was, and a calm line says so
      clearTimeout(this._remTk[r.uid]); this._remDue.delete(r.uid);
      if (undo) void this._loadReminders(); else drop();
      sfx('error');
      this._say(wasSlow() ? SLOW_SAY : undo ? SAVE_FAILED : TICK_FAILED);
    });
    // the toast carries Undo for eight seconds, longer than the row stays
    if (!undo) this._say(`Done: ${r.summary}`, 8000, { label: 'Undo', run: () => this._untickReminder(r) });
  }
  /** Undo from the toast: while the row is still there it is the same as tapping it again; after it has left, the reminder is put back in its list. */
  private _untickReminder(r: { uid: string; summary: string }): void {
    const t = this._config.reminders; if (!t || !this.hass) return;
    if (this._remOut.has(r.uid)) { window.setTimeout(() => this._untickReminder(r), 300); return; } // the tick is still on its way: Undo follows it
    if (r.uid in this._remTk) { this._tickReminder(r); return; }
    void watched(null, this.hass.callService('todo', 'update_item', { item: r.uid, status: 'needs_action' }, { entity_id: t })).then((ok) => { void this._loadReminders(); this._say(ok ? `Back on the list: ${r.summary}` : SAVE_FAILED); });
  }
  private async _loadReminders(): Promise<void> {
    const t = this._config.reminders;
    if (!t || !this.hass?.states[t]) { this._reminders = []; this._remState = t ? 'missing' : 'ok'; return; }
    try {
      const res = await this.hass.callWS<{ items: { uid: string; summary: string; status: string }[] }>({ type: 'todo/item/list', entity_id: t });
      this._reminders = res.items.filter((i) => i.status === 'needs_action' || i.uid in this._remTk); this._remState = 'ok';
      keep(`rem:${t}`, this._reminders);
    } catch { const k = kept<{ uid: string; summary: string; status: string }[]>(`rem:${t}`); if (k) { this._reminders = k.v; this._remState = 'ok'; noteKept(k.at); } else { this._reminders = []; this._remState = 'failed'; } }
  }

  /** (batch 10, R-017) private by its title, its place or its notes */
  private _private(e: CalEvent): boolean { return isPrivate(this._config.private, e); }
  private _eventsOn(d: Date, list = this._events): CalEvent[] {
    const s = startOfDay(d), e = addDays(s, 1);
    // (0.39.4) on a festive day its own strip says what day it is: a calendar's all-day entry of the same name (a public holidays calendar's) is not shown beside it
    const fold = (x: string): string => x.toLowerCase().replace(/[’']/g, '').replace(/\s*\(.*\)\s*$/, '').trim(), strip = this._config.party === false ? '' : fold(festOn(s)?.strip ?? '');
    if (strip) list = list.filter((ev) => !(ev.allDay && fold(ev.title) === strip));
    // sorted by where each event really begins that day: all-day first, then what runs on from yesterday, then by start time
    return list.filter((ev) => ev.start < e && ev.end > s && !(ev.allDay && ev.end.getTime() === s.getTime())).map((ev, i) => ({ ev, i, k: whenOn(ev, s).sort })).sort((x, y) => x.k - y.k || x.i - y.i).map((x) => x.ev);
  }
  /** The event whose details are open, and the day it was opened from. */
  private _evOpen: { ev: CalEvent; day: Date } | null = null;
  private _evAsk: '' | 'delete' | 'edit' = '';
  private _editScope: '' | 'one' | 'future' = '';
  private _evBusy = false;
  private _editEv: CalEvent | null = null;
  private _openEvent(ev: CalEvent, day: Date): void { if (this._private(ev) && !ownDevice()) return; /* (batch 10, R-020) a parent's own screen opens a private event as any other; a shared one opens nothing */ sfx('tap'); this._evAsk = ''; this._evBusy = false; this._evOpen = { ev, day: startOfDay(day) }; this._sheet = 'event';
    // (0.38.52) the notes and lists that belong to this event (a packing list for a trip)
    this._evNotes = []; if (this._notesOn && this.hass) void loadNotes(this.hass, this._notesList).then((all) => { if (all && this._evOpen?.ev === ev) this._evNotes = notesFor(all, ev); }); }
  /** What the calendar an event lives in lets this screen do with it: delete needs the calendar's "delete", a change needs "update" or (remove and add again) "delete" and "create". For one of a repeating series it asks which: just this one, this and all later ones, or (to delete) all of them. */
  private _evCan(ev: CalEvent): { del: boolean; edit: boolean } {
    const f = Number(this.hass?.states[ev.entity ?? '']?.attributes.supported_features ?? 0), ok = !!ev.uid && !!ev.entity;
    return { del: ok && !!(f & 2), edit: ok && (!ev.repeats || !!ev.recurrenceId) && (!!(f & 4) || (f & 3) === 3) };
  }
  /** Changing or deleting an event is a parent's job: with a PIN set, it is asked first. */
  private _evGuard(reason: string, run: () => void): void { if (this._config.parent_pin) this._pinAsk = { reason, sheet: 'event', run }; else run(); }
  private async _deleteEvent(scope: 'one' | 'future' | 'all'): Promise<void> {
    const o = this._evOpen; if (!o || !o.ev.uid || !o.ev.entity || !this.hass || this._evBusy) return;
    const ev = o.ev; this._evBusy = true;
    const msg: Record<string, unknown> = { type: 'calendar/event/delete', entity_id: ev.entity, uid: ev.uid };
    if (ev.recurrenceId && scope !== 'all') { msg.recurrence_id = ev.recurrenceId; if (scope === 'future') msg.recurrence_range = 'THISANDFUTURE'; }
    try {
      await inTime(this.hass.callWS(msg), 15_000);
      this._evBusy = false; this._evAsk = ''; if (this._sheet === 'event') this._sheet = '';
      this._say(`Deleted: ${ev.title}${ev.repeats ? { all: ' (all of them)', one: ' (just this one)', future: ' (this and later ones)' }[scope] : ''}`);
      this._fetchedKey = ''; this._refresh(); void this._loadSoon();
    } catch { this._evBusy = false; sfx('error'); this._say(`${ev.title} was not deleted. Try again.`); }
  }
  /** What a screen reader hears for an event: "Dentist, Tuesday 5:00 pm, Charlie". */
  private _evName(ev: CalEvent, day: Date): string {
    return `${ev.title}, ${day.toLocaleDateString('en-AU', { weekday: 'long' })} ${whenOn(ev, day).label}, ${ev.who}${ev.location ? `, at ${ev.location}` : ''}`;
  }
  private _eventBody(): TemplateResult | typeof nothing {
    const o = this._evOpen; if (!o) return nothing;
    const { ev, day } = o, part = whenOn(ev, day).label;
    // the calendar's notes are shown as plain text: line breaks kept, any markup taken out, nothing run as HTML
    const notes = (ev.description ?? '').replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, '\n').replace(/<(p|div|li)(\s[^>]*)?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '’').replace(/&amp;/g, '&').replace(/[ \t]{2,}/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    const row = (ic: TemplateResult, body: unknown, cls = '') => html`<div class="evrow ${cls}"><span class="evic" aria-hidden="true">${ic}</span><span class="evtx">${body}</span></div>`;
    return html`<div class="shead"><h2 class="t-head evtitle" id="evt">${ev.title}</h2></div>
      <div class="evd" style="--c:${slotVar(ev.colour)}">
        ${row(icon('calendar', 22), fmtLongDate(day), 'evday')}
        ${row(icon('timer', 22), html`${fmtSpan(ev)}${/^(Day|until|continues)/.test(part) ? html`<span class="muted evpart"> · ${part === 'continues' ? 'continues all day' : part.replace(/^Day/, 'day')}</span>` : nothing}`, 'evwhen')}
        ${row(this._chip(ev.who, ev.colour), ev.who, 'evwho2')}
        ${ev.location ? row(icon('pin', 22), ev.location, 'evplace') : nothing}
        ${notes ? html`<div class="evnotebox"><span class="label" id="evnl">Notes</span><p class="evnotes scrolly" aria-labelledby="evnl" tabindex="0" @scroll=${scrollCue}>${notes}</p></div>` : nothing}
        ${this._notesOn ? html`<div class="evlists" role="group" aria-label="Lists and notes for this"><span class="label">Lists and notes</span>
          ${this._evNotes.map((n) => { const left = n.items.filter((i) => !i.d).length; return html`<button class="pill tap evlist" data-act="ev-note" @click=${() => { this._sheet = ''; this._page = 'notes'; }}>${icon('note', 18)}${summaryOf(n)}${n.items.length ? html`<span class="muted"> · ${left ? `${left} to go` : 'all done'}</span>` : nothing}</button>`; })}
          <button class="pill tap evlist" data-act="ev-pack" @click=${() => { this._notesDraft = { kind: 'list', title: `Pack for ${ev.title}`, event: { title: ev.title, day: ymd(ev.start) } }; this._sheet = ''; this._page = 'notes'; }}>${icon('plus', 18)}Add a packing list</button></div>` : nothing}
        ${this._holRow(ev)}
      </div>
      ${this._evFoot(ev)}`;
  }
  private _evFoot(ev: CalEvent): TemplateResult {
    const can = this._evCan(ev), busy = this._evBusy, series = !!(ev.repeats && ev.recurrenceId);
    const edit = (scope: '' | 'one' | 'future'): void => { this._evAsk = ''; this._editScope = scope; this._editEv = ev; this._sheet = 'add'; };
    if (this._evAsk === 'edit') return html`<div class="sfoot evask rep" role="group" aria-label="Change which?">
        <span class="muted evq">This one repeats. Change just this one, or this and all later ones?</span>
        <button class="pill tap" data-act="ev-keep" @click=${() => { this._evAsk = ''; }}>Cancel</button>
        <button class="pill tap" data-act="ev-edit-one" @click=${() => edit('one')}>Just this one</button>
        <button class="pill tap" data-act="ev-edit-future" @click=${() => edit('future')}>This and later ones</button></div>`;
    // (batch 9, R-102) "Keep it" takes Close's place (the last, filled button), so a hand going back to where Close was keeps the event; the red Delete stands left of it
    if (this._evAsk === 'delete') return html`<div class="sfoot evask ${ev.repeats ? 'rep' : ''}" role="group" aria-label="Delete this event?">
        <span class="muted evq">${ev.repeats ? 'This one repeats. Which should be deleted?' : 'Delete this event? It comes off everyone’s calendar.'}</span>
        ${series ? html`<button class="pill tap evdel" data-act="ev-del-one" ?disabled=${busy} @click=${() => void this._deleteEvent('one')}>Just this one</button>
          <button class="pill tap evdel" data-act="ev-del-future" ?disabled=${busy} @click=${() => void this._deleteEvent('future')}>This and later ones</button>` : nothing}
        <button class="pill tap evgo" data-act="ev-del-all" ?disabled=${busy} aria-busy=${String(busy)} @click=${() => void this._deleteEvent('all')}>${busy ? 'Deleting…' : ev.repeats ? 'All of them' : 'Delete'}</button>
        <button class="lead tap" data-act="ev-keep" ?disabled=${busy} @click=${() => { this._evAsk = ''; }}>Keep it</button></div>`;
    return html`<div class="sfoot"><span class="muted">${!can.del && !can.edit ? 'This calendar can only be changed in its own app.' : ev.repeats ? 'This one repeats.' : ''}</span>
        ${can.del ? html`<button class="pill tap evdel" data-act="ev-delete" @click=${() => this._evGuard('Delete this event?', () => { this._evAsk = 'delete'; })}>${icon('bin', 20)}Delete</button>` : nothing}
        ${can.edit ? html`<button class="pill tap" data-act="ev-edit" @click=${() => this._evGuard('Change this event?', () => { if (series) this._evAsk = 'edit'; else edit(''); })}>${icon('pencil', 20)}Change</button>` : nothing}
        <button class="lead tap" data-act="ev-close" @click=${() => { this._sheet = ''; }}>Close</button></div>`;
  }
  /* ---------------- (0.38.56) family holidays ---------------- */
  private _holVars(h: Holiday): string { const t = themeOf(h.theme); return `--h1:${t.c1};--h2:${t.c2};--hink:${t.ink}`; }
  /** the trip's own event (shown as the holiday strip on its days, not as a card on each) */
  private _isHolEvent(e: CalEvent, h: Holiday): boolean { return e.title === (h.event?.title ?? h.title) && ((e.end.getTime() - e.start.getTime()) / 86_400_000 >= 1.5 || ymd(e.start) === (h.event?.day ?? h.start)); }
  private _holShow(h: Holiday): void { sfx('open'); this._holOpen = h; this._sheet = 'holiday'; }
  /** the strip under a holiday day's date: the trip's name on its first day, which day it is on the others, home on the last */
  private _holStrip(h: Holiday, d: Date): TemplateResult {
    const t = themeOf(h.theme), k = ymd(d), n = holNow(h, d), now = holNow(h, this._now);
    const words = k === h.start ? h.title : k === h.end ? 'Home day' : `Day ${n.day}`;
    const sub = k === h.start && now.phase === 'before' ? `${now.sleeps} ${now.sleeps === 1 ? 'sleep' : 'sleeps'}!` : '';
    return html`<button class="holstrip tap ${k === h.start ? 'first' : ''} ${k === h.end ? 'last' : ''}" data-act="hol-strip" aria-label=${`${h.title}, a family holiday: ${holWords(h, now)}`} @click=${() => this._holShow(h)}>
      <span class="hse" aria-hidden="true">${k === h.end ? '🏠' : t.emoji}</span><span class="hsw ell">${words}</span>${sub ? html`<span class="hss">${sub}</span>` : nothing}</button>`;
  }
  /** a day of the holiday, opened on its own: the scene across the top of the day */
  private _holBanner(h: Holiday, d: Date): TemplateResult {
    const n = holNow(h, d), t = themeOf(h.theme);
    return html`<button class="holday tap" style=${this._holVars(h)} data-act="hol-day" aria-label=${`${h.title}: day ${n.day} of ${n.of}. Open the countdown`} @click=${() => this._holShow(h)}>
      <span class="holbg" aria-hidden="true">${holScene(h.theme, 'card')}</span>
      <span class="holfg"><span class="holtag">${t.emoji} Family holiday</span><b class="holname">${h.title}</b><span class="holsub">${sameDay(d, parseYmd(h.end)) ? 'Home day' : `Day ${n.day} of ${n.of}`}</span></span></button>`;
  }
  /** the planner's card: the sleeps to go (or the day of it), over the theme's scene */
  private _holCard(): TemplateResult | typeof nothing {
    const h = holSoon(this._hols, this._now, 60); if (!h) return nothing;
    const n = holNow(h, this._now), t = themeOf(h.theme), big = n.phase === 'before' ? n.sleeps : n.day;
    return html`<button class="glass card holcard tap" style=${this._holVars(h)} data-act="hol-card" aria-label=${`${holWords(h, n)} Open the countdown`} @click=${() => this._holShow(h)}>
      <span class="holbg" aria-hidden="true">${holScene(h.theme, 'card')}</span>
      <span class="holfg"><span class="holnum" aria-hidden="true">${big}</span><span class="holtx"><span class="holtag">${t.emoji} ${n.phase === 'before' ? (n.sleeps === 1 ? 'sleep to' : 'sleeps to') : `day of ${n.of} in`}</span><b class="holname">${h.title}</b></span></span></button>`;
  }
  /** the header's chip off the planner (and on a child's page), from three weeks before and all through it */
  private _holChip(): TemplateResult | null {
    const h = holSoon(this._hols, this._now, 21); if (!h) return null;
    const n = holNow(h, this._now), t = themeOf(h.theme);
    return html`<button class="cap tap holcap" data-kind="holiday" data-p="2" style=${this._holVars(h)} aria-label=${`${holWords(h, n)} Open the countdown`} @click=${() => this._holShow(h)}>
      <span class="hce" aria-hidden="true">${t.emoji}</span><span class="ell">${n.phase === 'before' ? html`<b>${n.sleeps}</b> ${n.sleeps === 1 ? 'sleep' : 'sleeps'} to ${h.title}` : html`${h.title} · day <b>${n.day}</b>`}</span></button>`;
  }
  /** in a trip's sheet (more than a day long): make it a family holiday, or see that it is one */
  private _holRow(ev: CalEvent): TemplateResult | typeof nothing {
    // a holiday made from this event (its first day's event, even a one-day one standing for the whole trip), or a trip of more than a day that could be one
    const start = ymd(ev.start), have = this._hols.find((h) => (h.event && h.event.title === ev.title && h.event.day === start) || (h.title === ev.title && h.start === start));
    if (!have && (ev.end.getTime() - ev.start.getTime()) / 86_400_000 < 1.5) return nothing;
    if (have) { const n = holNow(have, this._now), t = themeOf(have.theme);
      return html`<div class="holrow is" style=${this._holVars(have)}><span class="holbg" aria-hidden="true">${holScene(have.theme, 'card')}</span>
        <span class="holfg"><b>${t.emoji} A family holiday!</b><span>${holWords(have, n)}</span></span>
        <button class="pill tap" data-act="hol-open" @click=${() => this._holShow(have)}>Count down</button></div>`; }
    if (!this._notesOn) return nothing;
    if (!this._holPick) return html`<button class="pill tap holmake" data-act="hol-make" @click=${() => { sfx('tap'); this._holPick = guessTheme(ev.title, ev.location); }}>🏝️ Make it a family holiday</button>`;
    const last = ev.allDay ? new Date(ev.end.getTime() - 86_400_000) : ev.end;
    const save = async (): Promise<void> => {
      if (!this.hass || this._holBusy) return; this._holBusy = true;
      const h: Holiday = { title: ev.title.replace(/\s*\((family )?holiday\)\s*$/i, '').slice(0, 60), start, end: ymd(last < ev.start ? ev.start : last), theme: this._holPick || 'beach', event: { title: ev.title, day: start } };
      try { await inTime(saveHoliday(this.hass, this._notesList, h), 15_000); sfx('done'); this._holPick = ''; this._holKey = ''; const x = await loadHolidays(this.hass, this._notesList); if (x) this._holidays = x; this._say(`${themeOf(h.theme).emoji} ${h.title} is a family holiday!`); }
      catch { sfx('error'); this._say(SAVE_FAILED); }
      this._holBusy = false;
    };
    return html`<div class="holpick" role="radiogroup" aria-label="The holiday's look"><span class="label">Its look</span>
      <div class="holthemes">${HOL_THEMES.map((t) => html`<button class="holtheme tap" role="radio" aria-checked=${String(this._holPick === t.id)} style="--h1:${t.c1};--h2:${t.c2};--hink:${t.ink}" @click=${() => { this._holPick = t.id; }}><span aria-hidden="true">${t.emoji}</span>${t.name}</button>`)}</div>
      <div class="holgo"><button class="pill tap" data-act="hol-cancel" @click=${() => { this._holPick = ''; }}>Not now</button><button class="lead tap" data-act="hol-save" ?disabled=${this._holBusy} @click=${() => void save()}>${this._holBusy ? 'Saving…' : 'Make it a holiday'}</button></div></div>`;
  }
  /** the countdown: the theme's scene filling the sheet, the sleeps in big numbers, a moon for each, what is planned while away */
  private _holSheet(out: boolean, close: () => void): TemplateResult | typeof nothing {
    const h0 = this._holOpen; if (!h0) return nothing;
    const h = this._hols.find((x) => (x.uid && x.uid === h0.uid) || (x.title === h0.title && x.start === h0.start)) ?? h0;
    const n = holNow(h, this._now), t = themeOf(h.theme), s = parseYmd(h.start), e = parseYmd(h.end);
    const plan = this._soon.filter((x) => x.start < addDays(e, 1) && x.end > s && !this._isHolEvent(x, h) && !this._private(x)).slice(0, 6);
    const dots = n.phase === 'before' ? Array.from({ length: Math.min(n.sleeps, 21) }, (_, i) => html`<span class="hm" style="--i:${i}">🌙</span>`)
      : Array.from({ length: Math.min(n.of, 21) }, (_, i) => html`<span class="hm ${i < n.day ? 'done' : ''}" style="--i:${i}">${i < n.day - 1 ? '⭐' : i === n.day - 1 ? t.emoji : '○'}</span>`);
    const notHol = (): void => { const run = async (): Promise<void> => { if (!h.uid || !this.hass) return; try { await inTime(removeHoliday(this.hass, this._notesList, h.uid), 15_000); this._holidays = this._holidays.filter((x) => x.uid !== h.uid); this._sheet = ''; this._say(`${h.title} is an ordinary trip again`); } catch { sfx('error'); this._say('That didn’t change: Home Assistant did not answer.', 8000); } };
      if (this._config.parent_pin) this._pinAsk = { reason: `Stop ${h.title} being a family holiday?`, sheet: 'holiday', run: () => void run() }; else void run(); };
    const look = async (th: HolTheme): Promise<void> => { if (!h.uid || !this.hass || th === h.theme) return; try { await inTime(saveHoliday(this.hass, this._notesList, { ...h, theme: th }), 15_000); sfx('on'); const x = await loadHolidays(this.hass, this._notesList); if (x) this._holidays = x; } catch { sfx('error'); } };
    return html`<div class="scrim" ?data-closing=${out} @click=${(ev: Event) => { if (ev.target === ev.currentTarget) close(); }}>
      <section class="glass sheet holsheet" tabindex="-1" role="dialog" aria-modal="true" aria-label=${`${h.title}, a family holiday`} style=${this._holVars(h)} data-sheet="holiday">
        <div class="holbg" aria-hidden="true">${holScene(h.theme, 'sheet')}</div>
        <div class="holfg">
          <div class="holtop"><span class="holtag">${t.emoji} Family holiday</span><button class="round tap" aria-label="Close" @click=${close}>${icon('close', 22)}</button></div>
          <h2 class="holname">${h.title}</h2>
          <div class="holcount" aria-live="polite">${n.phase === 'before' ? html`<span class="holnum">${n.sleeps}</span><span class="holunit">${n.sleeps === 1 ? 'sleep to go!' : 'sleeps to go!'}</span>`
            : n.phase === 'during' ? html`<span class="holunit">Day</span><span class="holnum">${n.day}</span><span class="holunit">of ${n.of}${n.left ? ` · ${n.left} ${n.left === 1 ? 'sleep' : 'sleeps'} left` : ' · home today'}</span>` : html`<span class="holunit">All done. What a trip!</span>`}</div>
          <div class="holmoons" aria-hidden="true">${dots}</div>
          <span class="holdates">${fmtShortDate(s)} to ${fmtShortDate(e)} · ${n.of} days</span>
          ${plan.length ? html`<div class="holplan"><span class="holtag">While we’re there</span>${plan.map((x) => html`<span class="holev">${this._chip(x.who, x.colour, true)}<span class="ell">${x.title}</span><span class="hw">${fmtDow(x.start)}</span></span>`)}</div>` : nothing}
          <div class="holfoot">${h.uid ? html`<div class="holthemes sm" role="radiogroup" aria-label="The holiday's look">${HOL_THEMES.map((x) => html`<button class="holtheme tap" role="radio" aria-checked=${String(h.theme === x.id)} aria-label=${x.name} style="--h1:${x.c1};--h2:${x.c2};--hink:${x.ink}" @click=${() => void look(x.id)}>${x.emoji}</button>`)}</div>
            <button class="pill tap" data-act="hol-off" @click=${notHol}>Not a holiday</button>` : nothing}<span style="flex:1"></span><button class="lead tap" @click=${close}>Close</button></div>
        </div>
      </section></div>`;
  }
  private _morningWindow(d = new Date()): boolean {
    const c = this._config, m = c?.morning;
    if (!m || !c.kids?.length) return false;
    return isSchoolDay(d, c.school_terms, c.public_holidays) && inWindow(d, m.start ?? '06:30', m.end ?? '08:45');
  }
  /**
   * The school morning: no screensaver and no Ask, so the morning board is what the kitchen sees (0.38.26). Since 0.38.30 (the owner's answer
   * to question 35) it lasts the whole morning window, to the board's end (8:30 on the live config), not only to the last child's leaving time.
   */
  private _morningHold(d = new Date()): boolean {
    return this._morningWindow(d);
  }
  /** (batch 28, R-043) his leaving time today, in minutes since midnight, while the school morning's window is open (else -1): his page
   *  offers Now from the morning routine, and after it only a job that fits before he leaves. The board's own rule (`leaveOf`). */
  private _kidLeaveAt(k: KidConfig): number {
    const c = this._config;
    return this._morningWindow() ? leaveOf(k, this._soon, new Date(), c.morning?.leave_by ?? '08:15', c.morning?.travel ?? 15, c.private ?? []).at : -1;
  }
  /** (batch 29, R-048) what he brings and wears today, by the morning board's own rule, while the school morning's window is open (else none) */
  private _kidBring(k: KidConfig): string[] {
    const c = this._config, now = new Date();
    const list = this._morningWindow(now) ? bringFor(k, ownEvents(k, this._soon, now, c.private ?? []), now, c.bring_rules ?? [], this._wx.uv ?? 0) : [];
    // the same list keeps the same array, so his page is not drawn again for nothing every second
    const was = this._bringWas.get(k.name);
    if (was && was.join('|') === list.join('|')) return was;
    this._bringWas.set(k.name, list); return list;
  }
  private _bringWas = new Map<string, string[]>();
  private _termLabel(d = new Date()): string {
    const s = ymd(d), terms = this._config.school_terms ?? [];
    const i = terms.findIndex(([a, b]) => s >= a && s <= b);
    if (i < 0) return isSchoolDay(d, terms, this._config.public_holidays) ? 'School day' : 'Holidays';
    const start = new Date(`${terms[i][0]}T00:00:00`);
    const wk = Math.floor((startOfWeek(d).getTime() - startOfWeek(start).getTime()) / (7 * 86_400_000)) + 1;
    const m = start.getMonth(); // WA terms start Feb, Apr, Jul, Oct
    return `Term ${m <= 2 ? 1 : m <= 5 ? 2 : m <= 8 ? 3 : 4}, week ${wk}`;
  }

  // ---------- timer, alarm, meds ----------
  private _timerLeft(): number | null {
    const t = this.hass?.states['timer.kitchen'];
    if (!t) return null;
    if (t.state === 'active' && t.attributes.finishes_at) { const left = new Date(t.attributes.finishes_at).getTime() - Date.now(); return left < -60_000 ? null : Math.max(0, left); }
    if (t.state === 'paused' && t.attributes.remaining) { const [h, m, s] = String(t.attributes.remaining).split(':').map(Number); return ((h * 60 + m) * 60 + s) * 1000; }
    return null;
  }
  /** Share of the timer still to run (falls back to a 10-minute scale). */
  private _timerFrac(left: number | null): number {
    if (left === null) return 0;
    const d = String(this.hass?.states['timer.kitchen']?.attributes.duration ?? ''), [h, m, s] = d.split(':').map(Number);
    const total = d && Number.isFinite(s) ? ((h * 60 + m) * 60 + s) * 1000 : 600_000;
    return left / Math.max(total, left, 1);
  }
  private _jarWas: number | null = null;
  /** A marble drops into the jar when its count goes up while someone is looking. */
  private _watchJar(): void {
    const v = Number(this.hass?.states['input_number.family_jar']?.state); if (!Number.isFinite(v)) return;
    if (this._jarWas !== null && v > this._jarWas) { const j = this.renderRoot.querySelector('.jarpic'); if (j) { spark('marble', j); sfx('jar'); } }
    this._jarWas = v;
  }
  /** Ask Home Assistant to do something. Resolves true when it did; when it did not, says so and resolves false. It never throws. */
  private async _call(domain: string, service: string, data?: Record<string, unknown>, target?: Record<string, unknown>, el: Element | null = Date.now() - this._pressAt < 1200 ? this._pressEl : null): Promise<boolean> {
    // the control that asked shows it is waiting (data-busy) when the answer takes more than 250 ms
    const ok = await watched(el?.isConnected ? el : null, this.hass?.callService(domain, service, data, target));
    if (!ok) { sfx('error'); this._say(wasSlow() ? SLOW_SAY : 'That did not work. Try again in a moment.'); } // (batch 48b, R-122) a failure is heard as well as read
    return ok;
  }
  protected firstUpdated(): void {
    const note = (e: Event): void => { const el = (e.composedPath() as EventTarget[]).find((n): n is Element => n instanceof Element && n.matches('button, [role=button], [role=switch]')); if (el && (el.getRootNode() as ShadowRoot).host === this) { this._pressEl = el; this._pressAt = Date.now(); } };
    for (const t of ['pointerdown', 'keydown', 'click']) this.renderRoot.addEventListener(t, note, true);
    // a child asked for a parent from their page: remembered until this page is closed, shown on the shared pages only
    this.addEventListener('fh-lost', (e) => { const l = (e as CustomEvent<Lost>).detail; if (l?.m && l.kid) this._keep(l); }); // (batch 31) a child's page that went
    this.addEventListener('fh-kid-wants-chat', (e) => { const name = String((e as CustomEvent<{ name?: string }>).detail?.name ?? '').trim(); if (name && !this._wantsChat.includes(name)) this._wantsChat = [...this._wantsChat, name]; });
  }
  /** children who tapped "Chat with a parent" this session and have not been answered yet */
  private _wantsChat: string[] = [];
  private _addTimer(min: number): void {
    // (batch 48b, R-122) the press has the card's own tap; the timer's start sound waits for the answer, so a refused start is never heard as a start
    const was = this._timerLeft() !== null;
    void this._call('script', 'fh_timer_add', { minutes: min }).then((ok) => { const t = this.renderRoot.querySelector('.timerrow'); if (ok && !was) sfx('timer'); if (ok && t) spark(was ? 'add' : 'rocket', t);
      // the new time arrives with a small roll of the digits and a quick sweep of the ring
      if (ok) { const b = Date.now(); this._bump = b; window.setTimeout(() => { if (this._bump === b) this._bump = 0; }, 450); } });
  }
  /** The timer's digits: when time has just been added they roll up 12 px into place (--m-2). */
  private _roll(txt: string): TemplateResult | string { return this._bump ? keyed(this._bump, html`<span class="troll">${txt}</span>`) as TemplateResult : txt; }
  private _cancelling = false;
  /** Cancel the kitchen timer. A slip can be undone: the toast puts the time that was left back on. */
  private async _cancelTimer(): Promise<void> {
    const left = this._timerLeft(); if (left === null || this._cancelling) return;
    this._cancelling = true; // one Cancel at a time
    try { if (!(await this._call('timer', 'cancel', { entity_id: 'timer.kitchen' }))) return; } finally { this._cancelling = false; }
    if (this._sheet === 'timer') this._sheet = '';
    const s = Math.max(1, Math.round(left / 1000)), p2 = (n: number): string => String(n).padStart(2, '0');
    const duration = `${p2(Math.floor(s / 3600))}:${p2(Math.floor((s % 3600) / 60))}:${p2(s % 60)}`;
    sfx('untick');
    this._say('Timer cancelled', 8000, { label: 'Undo', run: () => { void this._call('timer', 'start', { entity_id: 'timer.kitchen', duration }).then((ok) => { if (ok) this._say('Timer back on'); }); } });
  }
  /** (batch 48b, R-125) the alarm's repeat, kept hold of so that it can be ended: by a tap here, by the message being cleared on any
   *  screen, by its last round, and when the card goes */
  private _alarmRep = 0;
  /** the kitchen timer whose alarm ran every round here with nobody stopping it (the message's own time, in ms): the timer card's quiet
   *  line, "Kitchen timer finished at 5:42 pm", for the rest of that day or until a timer runs again */
  private _timerDone = 0;
  private _alarmEnd(): void { clearInterval(this._alarmRep); this._alarmRep = 0; this._alarm = 0; }
  private _checkAlarm(): void {
    const m = panelMsg(this.hass);
    // the alarm sounding here was stopped on another screen (its message cleared or replaced): no further round is asked for on this one
    if (this._alarm && (!m?.alarm || m.ts !== this._alarm)) this._alarmEnd();
    if (this._timerDone && this._timerLeft() !== null) this._timerDone = 0; // a timer runs again: the quiet line goes
    if (m?.alarm && m.ts && m.ts !== this._alarmSeen && Date.now() / 1000 - m.ts < 120) {
      this._alarmEnd(); this._timerDone = 0;
      this._alarmSeen = m.ts; this._alarm = m.ts; sfx('alarm');
      let n = 0; const ts = m.ts;
      this._alarmRep = window.setInterval(() => { if (!this._alarm) { this._alarmEnd(); return; } if (++n > 12) { this._alarmEnd(); this._timerDone = ts * 1000; return; } sfx('alarm'); }, 5000);
    }
  }
  /**
   * Where a daily medicine stands. A helper that has never been set reads as midnight today, given by "unknown": that is not a dose.
   * The header's chip (second review, item 1): `soon` in the hour before the time (plain), `warm` for two hours after it (amber), then `quiet`
   * ("…dose not recorded: check before giving", plain) until the end of that part of the day (noon for a morning dose, 5 pm for an
   * afternoon one, midnight for an evening one), then nothing on the header: the 7:30 pm digest names it. The sheet still says Overdue all day.
   */
  private _medStatus(id: string, time: string): { given: Date | null; by: string; due: boolean; late: boolean; soon: boolean; warm: boolean; quiet: boolean; past: boolean; missing: boolean; never: boolean; unread: boolean } {
    const st = this.hass?.states[`input_datetime.fh_med_${id}`];
    // (batch 49, R-127) a dose whose helper is missing: two cases, never a silent one. `never`: the helper has never existed, so there is
    // nothing to remind with (no chip; the sheet and Health say so). `unread`: it is there but cannot be read now, so the last good answer
    // this screen had stands (the chip keeps it) and the sheet says to ask a parent before giving.
    const never = !!this.hass && !st, unread = !!st && st.state === 'unavailable';
    let stamp = st?.attributes.timestamp as number | undefined, raw = this.hass?.states[`input_text.fh_med_${id}_by`]?.state ?? '';
    if (st && !unread) this._medKept.set(id, { ts: stamp, by: raw });
    else if (unread) { const k = this._medKept.get(id); stamp = k?.ts; raw = k?.by ?? ''; }
    const by = ['unknown', 'unavailable'].includes(raw) ? '' : raw;
    const ts = stamp ? new Date(stamp * 1000) : null;
    const neverSet = !!ts && !by && ts.getHours() === 0 && ts.getMinutes() === 0 && ts.getSeconds() === 0;
    const given = ts && !neverSet && sameDay(ts, new Date()) ? ts : null;
    // (batch 24, R-005) the plain header line lasts at least two hours after the amber ones, whatever the dose's time (a 10:30 am dose had none)
    const n = minsNow(this._now), t = hm(time), off = Math.max(t + MED_WARM + 120, medPartEnd(t));
    return { given, by, due: !given && n >= t - 60, late: !given && n > t + 45, soon: !given && n >= t - 60 && n < t, warm: !given && n >= t && n < t + MED_WARM,
      quiet: !given && n >= t + MED_WARM && n < off, past: !given && n >= t + MED_WARM, missing: !st || unread, never, unread };
  }
  /** (batch 49) Each daily medicine's last good reading on this screen, for while its helper cannot be read (in memory: nothing is stored). */
  private _medKept = new Map<string, { ts: number | undefined; by: string }>();
  /** Recording or taking back a dose, adding to or removing from the record, and "Later" are a parent's job, and always ask: the strict pad,
   *  which the unlock window does not pass and whose PIN opens no window (meds_pin: false turns this off). One PIN covers the action it was
   *  asked for and that dose's own Undo; anything else on the sheet passes for 30 seconds after the PIN, and never once the sheet has closed. */
  private _medPass = 0;
  private _medGuard(reason: string, run: () => void): void {
    if (Date.now() < this._medPass || !this._config.parent_pin || this._config.meds_pin === false) { run(); return; }
    this._pinAsk = { reason, sheet: 'meds', strict: true, run: () => { this._medPass = Date.now() + 30_000; run(); } };
  }
  /** "Later": the header chip is put away until this time (this screen only). The sheet and the round pill button stay. */
  private _medLater = ((): number => { try { return Number(localStorage.getItem('family-hub-med-later')) || 0; } catch { return 0; } })();
  private _medSnooze(mins: number): void {
    this._medLater = mins ? Date.now() + mins * 60_000 : 0;
    try { if (mins) localStorage.setItem('family-hub-med-later', String(this._medLater)); else localStorage.removeItem('family-hub-med-later'); } catch { /* ignore */ }
    if (mins) { this._sheet = ''; this._say(`Medicine reminder back at ${fmtTime(new Date(this._medLater))}`); } else this.requestUpdate();
  }
  private _medBusy = ''; private _medBy = '';
  /** (batch 24b) a dose another screen already recorded today: its card says so, with Close only */
  private _medAlready: { id: string; at: Date; by: string } | null = null;
  /** (batch 24, R-002) between midnight and a dose's due hour a tap on "Given by" first asks which day's dose it is: the question, then the
   *  strict pad, then the write. Today's records now, as any tick does; yesterday's leaves the dose's stamp alone (today's stays open) and
   *  writes one line to the medicine record, "<day>'s dose, recorded late", at the time of the tap. */
  private _medAsk: { id: string; by: string } | null = null;
  /** (W5, R-004) a recorded dose being put right, after the PIN: how many minutes earlier than the record says */
  private _medFix: { id: string; ago: number; ts: number; busy?: boolean } | null = null;
  /** (W5's review) the open correction belongs to the record it was opened on (`ts`) and closes a minute after its last touch, so it is
   *  never found open by whoever comes next, and never comes back on a later record of the same dose */
  private _medFixT = 0;
  private _medFixKeep(): void { clearTimeout(this._medFixT); this._medFixT = window.setTimeout(() => { if (this._medFix && !this._medFix.busy) this._medFix = null; }, MED_FIX_MS); }
  /** (W5) what a dose's helpers said before this screen recorded it today, so "Not given after all" can put exactly that back */
  private _medWas = new Map<string, { day: number; ts: number; by: string }>();
  private _medTap(id: string, time: string, by: string): void {
    if (minsNow(new Date()) < hm(time) - 60) { sfx('tap'); this._medAsk = { id, by }; return; }
    this._medGuard('Record this medicine?', () => { void this._giveMed(id, by); });
  }
  /** The question, in the dose's own card: the hour and the day, then two answers that each name their day and where it lies from now. */
  private _medQuestion(time: string): TemplateResult {
    const now = new Date(), day = now.toLocaleDateString('en-AU', { weekday: 'long' }), yday = addDays(now, -1).toLocaleDateString('en-AU', { weekday: 'long' });
    const [h, mi] = time.split(':').map(Number), at = fmtTime(new Date(new Date(now).setHours(h, mi, 0, 0))), part = h < 12 ? 'this morning' : h < 17 ? 'this afternoon' : 'tonight';
    return html`<div class="medask" role="group" aria-label="Which dose is this?" style="display:flex;flex-direction:column;gap:8px">
      <span class="mq1" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">It is ${fmtTime(now)} on ${day}.</span><b style="font-size:var(--fs-3)">Which dose is this?</b>
      <button class="pill tap" data-act="med-today" style="min-height:52px;padding:6px 18px;font-size:var(--fs-2);text-align:left;white-space:normal;justify-content:flex-start" @click=${() => this._medAnswer(true)}>${day}’s: it is due at ${at} ${part}</button>
      <button class="pill tap" data-act="med-yesterday" style="min-height:52px;padding:6px 18px;font-size:var(--fs-2);text-align:left;white-space:normal;justify-content:flex-start" @click=${() => this._medAnswer(false)}>${yday}’s: it was due at ${at} yesterday</button>
      <button class="pill tap ghost" data-act="med-ask-cancel" style="height:48px;padding:0 18px;font-size:var(--fs-2);align-self:flex-start" @click=${() => { this._medAsk = null; }}>Not now</button></div>`;
  }
  private _medAnswer(today: boolean): void {
    const q = this._medAsk; if (!q) return; this._medAsk = null;
    const now = new Date(), day = now.toLocaleDateString('en-AU', { weekday: 'long' }), yday = addDays(now, -1).toLocaleDateString('en-AU', { weekday: 'long' });
    if (today) { this._medGuard('Record this medicine?', () => { void this._giveMed(q.id, q.by, day); }); return; }
    const c = this._config, list = c.med_log && this.hass?.states[c.med_log] ? c.med_log : '';
    if (!list) { this._say(`Nothing was written: there is no medicine record set up to note ${yday}’s dose in. ${day}’s is still to give.`, 9000); return; }
    this._medGuard(`Note ${yday}’s dose as recorded late?`, () => { void this._lateMed(q.id, q.by, list, yday, day); });
  }
  private async _lateMed(id: string, by: string, list: string, yday: string, day: string): Promise<void> {
    const d = (this._config.meds ?? []).find((m) => m.id === id), line = `${new Date().toISOString()}|${d?.who ?? ''}|${d?.label ?? 'Medicine'}: ${yday}’s dose, recorded late|${by}`;
    try { await inTime(this.hass!.callService('todo', 'add_item', { item: line }, { entity_id: list })); sfx('tick'); this._say(`Noted for ${yday}, recorded late. ${day}’s is still to give.`, 10_000); await this._loadMedLog(); }
    catch (e) { this._say(e instanceof SlowError ? `${SLOW_SAY} Nothing was written.` : 'That was not written: Home Assistant did not answer. Please try again.', 7000); }
  }
  private async _giveMed(id: string, by: string, day = ''): Promise<void> {
    const h = this.hass!;
    if (this._medBusy) return;
    this._medBusy = id; this._medBy = by; this.requestUpdate();
    // what the helpers said before, so a slip can be taken back
    // (batch 24b) what the helpers said before is taken from the fresh read below, not this screen's copy, so Undo or a clean-up puts back what Home Assistant had
    const was: { ts?: number; by: string } = { ts: h.states[`input_datetime.fh_med_${id}`]?.attributes.timestamp as number | undefined, by: h.states[`input_text.fh_med_${id}_by`]?.state ?? '' };
    const midnight = Math.floor(startOfDay(new Date()).getTime() / 1000); let oldBy = ['unavailable', ''].includes(was.by) ? 'unknown' : was.by;
    let viaScript = false;
    let step = 0, tried = false;
    try {
      // (batch 24b, R-003) one record a day, whichever screen writes it. After the PIN and just before the write, the two helpers are read
      // fresh from Home Assistant (this screen's copy is stale on a phone just woken): if today is already recorded, nothing is written.
      // A read that fails or does not answer writes nothing (a tap is refused, not queued).
      const fresh = await inTime(Promise.all([h.callApi<{ state: string; attributes: Record<string, unknown> }>('GET', `states/input_datetime.fh_med_${id}`), h.callApi<{ state: string }>('GET', `states/input_text.fh_med_${id}_by`)]));
      was.ts = Number(fresh[0]?.attributes?.timestamp ?? 0) || undefined; was.by = fresh[1]?.state ?? ''; oldBy = ['unavailable', ''].includes(was.by) ? 'unknown' : was.by;
      const already = medToday(Number(fresh[0]?.attributes?.timestamp ?? 0), fresh[1]?.state ?? '');
      if (already) { this._medAlready = { id, ...already }; return; }
      // with the house's script, the record is one call that refuses the same way, whatever screen or build calls it; its answer decides
      if (h.states['script.fh_med_record']) {
        viaScript = true;
        const r = await inTime(h.callWS<{ response?: { ok?: boolean; reason?: string; by?: string; at?: number } }>({ type: 'call_service', domain: 'script', service: 'fh_med_record', service_data: { dose: id, by }, return_response: true }));
        const ans = r?.response;
        if (!ans?.ok) { if (ans?.reason === 'already' && ans.at) this._medAlready = { id, at: new Date(ans.at * 1000), by: ans.by ?? '' }; else { sfx('error'); this._say('That was not recorded: Home Assistant did not say it was. Please try again.', 7000); } return; }
        step = 2;
      } else {
      tried = true;
      // the name is written before the time: the row only reads as given once the time is in, so a slow link can never show the time beside the person who gave it yesterday
      await inTime(h.callService('input_text', 'set_value', { entity_id: `input_text.fh_med_${id}_by`, value: by })); step = 1;
      await inTime(h.callService('input_datetime', 'set_datetime', { entity_id: `input_datetime.fh_med_${id}`, timestamp: Math.floor(Date.now() / 1000) })); step = 2;
      }
      h.callService('persistent_notification', 'dismiss', { notification_id: `fh_meds_${id.split('_').pop()}` }).catch(() => undefined);
      sfx('tick');
      const d = (this._config.meds ?? []).find((m) => m.id === id);
      this._medWas.set(id, { day: midnight, ts: was.ts ?? midnight, by: oldBy });
      this._say(day ? `Recorded for ${day}` : `Recorded${d?.who ? ` for ${d.who}` : ''}: ${d?.label ?? 'dose'}, given by ${by}`, 10_000, { label: 'Undo', run: () => void this._ungiveMed(id, was) }); // covered by the PIN that recorded it
    } catch (e) {
      // half a record is no record: whatever was written is put back, so the row is not left ticked or under the wrong name
      if (tried) h.callService('input_text', 'set_value', { entity_id: `input_text.fh_med_${id}_by`, value: oldBy }).catch(() => undefined); // (batch 24b) a read that failed wrote nothing, so nothing is put back
      if (step === 1) h.callService('input_datetime', 'set_datetime', { entity_id: `input_datetime.fh_med_${id}`, timestamp: was.ts ?? midnight }).catch(() => undefined);
      sfx('error'); // (batch 48b, R-122) the medicine sheet's failure is heard as well as read
      // (batch 24b) the house's script runs queued: a call that timed out or failed may still have recorded, so the row is to be checked, not retried blind
      if (viaScript) this._say(e instanceof SlowError ? 'Home Assistant is slow: this may still be recorded. Check the row before trying again.' : 'Home Assistant did not say whether it was recorded. Check the row before trying again.', 9000);
      else this._say(e instanceof SlowError ? `${SLOW_SAY} Nothing was recorded.` : 'That was not recorded: Home Assistant did not answer. Please try again.', 7000);
    } finally { this._medBusy = ''; this._medBy = ''; this.requestUpdate(); }
  }

  /** Undo of "Given by": today's record for that medicine is cleared by putting both helpers back to what they said before. */
  private async _ungiveMed(id: string, was: { ts?: number; by: string }): Promise<void> {
    const h = this.hass!, midnight = Math.floor(startOfDay(new Date()).getTime() / 1000);
    try {
      // (W5's review) back to "never set" (midnight), the name goes first: midnight under today's giver would read as given
      await this._medSet(id, was.ts ?? midnight, ['unavailable', ''].includes(was.by) ? 'unknown' : was.by, (was.ts ?? midnight) >= midnight);
      sfx('untick'); this._say('Record taken back. Nothing is recorded for today.');
    } catch { this._say('That was not taken back: Home Assistant did not answer. Please try again.', 7000); }
  }

  /** (W5, R-004) A recorded dose can be put right at the wall. "Change" always asks for the PIN: the strict pad, which neither the
   *  unlock window nor the 30 seconds after another PIN on this sheet passes (meds_pin: false, or no PIN at all, asks nothing, as for
   *  recording). Then two answers in the dose's own card: "Given earlier", with the sheet's own stepper, and "Not given after all". */
  private _medChangeAsk(id: string): void {
    const open = (): void => { const at = medToday(Number(this.hass?.states[`input_datetime.fh_med_${id}`]?.attributes.timestamp ?? 0), this.hass?.states[`input_text.fh_med_${id}_by`]?.state ?? ''); if (!at) return; this._medFix = { id, ago: 0, ts: at.at.getTime() }; this._medFixKeep(); };
    if (!this._config.parent_pin || this._config.meds_pin === false) { sfx('tap'); open(); return; }
    this._pinAsk = { reason: 'Change this medicine record?', sheet: 'meds', strict: true, run: open };
  }
  private _medChange(id: string, given: Date, by: string): TemplateResult {
    const f = this._medFix?.id === id && this._medFix.ts === given.getTime() ? this._medFix : null;
    if (!f) return html`<button class="pill tap ghost" data-act="med-change" style="height:48px;padding:0 16px;font-size:var(--fs-2);align-self:flex-start" aria-label="Change this record: parents only" @click=${() => this._medChangeAsk(id)}><span>Change</span></button>`;
    // never before today began: a stamp of yesterday would read as "not given today"
    const most = Math.max(0, Math.floor((given.getTime() - startOfDay(given).getTime()) / 60000) - 1);
    const step = (n: number): void => { this._medFix = { ...f, ago: Math.max(0, Math.min(most, f.ago + n)) }; this._medFixKeep(); }, at = new Date(given.getTime() - f.ago * 60000);
    const big = 'height:52px;padding:0 18px;font-size:var(--fs-2)';
    return html`<div class="medfix" role="group" aria-label="Change this record" style="display:flex;flex-direction:column;gap:8px">
      <b style="font-size:var(--fs-3)">Recorded at ${fmtTime(given)}${by ? ` by ${by}` : ''}. What should it say?</b>
      <div class="mrow" style="align-items:center">
        <button class="tap mchip" aria-label="Thirty minutes earlier" data-act="fix-30" ?disabled=${f.ago >= most} @click=${() => step(30)}>− 30 min</button>
        <button class="tap mchip" aria-label="Five minutes earlier" data-act="fix-5" ?disabled=${f.ago >= most} @click=${() => step(5)}>− 5 min</button>
        <b class="display" data-fixat style="font-size:var(--fs-5);min-width:104px;text-align:center;font-variant-numeric:tabular-nums" aria-live="polite">${fmtTime(at)}</b>
        <button class="tap mchip" aria-label="Five minutes later" ?disabled=${f.ago === 0} @click=${() => step(-5)}>+ 5 min</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="pill tap primary" data-act="fix-earlier" style=${big} ?disabled=${!f.ago || !!f.busy} @click=${() => void this._medFixSave(false)}>${f.ago ? `Given earlier, at ${fmtTime(at)}` : 'Given earlier'}</button>
        <button class="pill tap" data-act="fix-not" style=${big} ?disabled=${!!f.busy} @click=${() => void this._medFixSave(true)}>Not given after all</button>
        <button class="pill tap ghost" data-act="fix-leave" style=${big} ?disabled=${!!f.busy} @click=${() => { this._medFix = null; }}>Leave it</button>
      </div></div>`;
  }
  /** What a dose's helpers said before today's record: this screen's own note if it made the record, else Home Assistant's history as
   *  today began, else "never set" (midnight, nobody's name), which every reader takes as no dose. */
  private async _medBefore(id: string): Promise<{ ts: number; by: string }> {
    const midnight = Math.floor(startOfDay(new Date()).getTime() / 1000), k = this._medWas.get(id), dt = `input_datetime.fh_med_${id}`, bt = `input_text.fh_med_${id}_by`;
    if (k && k.day === midnight && k.ts <= midnight) return { ts: k.ts, by: k.by };
    try {
      const r = await inTime(this.hass!.callWS<Record<string, { s?: string; a?: { timestamp?: number } }[]>>({ type: 'history/history_during_period', start_time: new Date(midnight * 1000).toISOString(), entity_ids: [dt, bt], minimal_response: true, significant_changes_only: false }));
      const first = r?.[dt]?.[0], who = r?.[bt]?.[0]?.s ?? '';
      const t = Number(first?.a?.timestamp ?? 0) || (/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(first?.s ?? '') ? Math.floor(new Date(first!.s!.replace(' ', 'T')).getTime() / 1000) : 0);
      if (t && t < midnight) return { ts: t, by: ['', 'unavailable'].includes(who) ? 'unknown' : who };
    } catch { /* no history to ask: the helper goes back to "never set" */ }
    return { ts: midnight, by: 'unknown' };
  }
  /** Both helpers put to a stamp and a name. The row reads as given only from its time, and midnight under a name reads as given too, so
   *  the order is chosen so that no moment between the two writes reads as a dose that was not given: going back to "never set" the name
   *  goes first; otherwise the time does. A name that does not go through is sent once more. (W5's review) */
  private async _medSet(id: string, ts: number, by: string, nameFirst: boolean): Promise<void> {
    const h = this.hass!, time = (): Promise<unknown> => inTime(h.callService('input_datetime', 'set_datetime', { entity_id: `input_datetime.fh_med_${id}`, timestamp: ts }));
    const name = async (): Promise<void> => { const go = (): Promise<unknown> => inTime(h.callService('input_text', 'set_value', { entity_id: `input_text.fh_med_${id}_by`, value: by })); try { await go(); } catch { await go(); } };
    if (nameFirst) { await name(); await time(); } else { await time(); await name(); }
  }
  /** Undo of a correction, on its own toast and under the PIN that made it: the record as it stood (name first: it reads as given from its time). */
  private async _medPutBack(id: string, ts: number, by: string): Promise<void> {
    try { await this._medSet(id, ts, by, true); sfx('tick'); this._say(`Put back: given at ${fmtTime(new Date(ts * 1000))}.`, 6000); }
    catch { sfx('error'); this._say('That was not put back: Home Assistant did not answer. Read the row before trying again.', 9000); }
  }
  private async _medFixSave(not: boolean): Promise<void> {
    const f = this._medFix, h = this.hass; if (!f || f.busy || !h) return;
    const id = f.id, dt = `input_datetime.fh_med_${id}`, bt = `input_text.fh_med_${id}_by`;
    const shown = medToday(Number(h.states[dt]?.attributes.timestamp ?? 0), h.states[bt]?.state ?? '');
    if (!shown || shown.at.getTime() !== f.ts) { this._medFix = null; return; }
    this._medFix = { ...f, busy: true };
    try {
      // as a record does (batch 24b): the helpers are read fresh, and only the record this card showed is changed
      const fresh = await inTime(Promise.all([h.callApi<{ state: string; attributes: Record<string, unknown> }>('GET', `states/${dt}`), h.callApi<{ state: string }>('GET', `states/${bt}`)]));
      const ts = Number(fresh[0]?.attributes?.timestamp ?? 0), now = medToday(ts, fresh[1]?.state ?? '');
      if (!now || Math.abs(now.at.getTime() - shown.at.getTime()) > 1000) { this._medFix = null; sfx('error'); this._say('That record has changed on another screen, or cannot be read just now. Nothing was changed here: read the row again.', 9000); return; }
      const byNow = fresh[1]?.state ?? '', back = (): void => void this._medPutBack(id, ts, byNow);
      if (not) {
        const was = await this._medBefore(id);
        await this._medSet(id, was.ts, was.by, was.ts >= Math.floor(startOfDay(new Date()).getTime() / 1000));
        this._medWas.delete(id); sfx('untick'); this._say('Record taken back. Nothing is recorded for today.', 10_000, { label: 'Undo', run: back });
      } else {
        const to = Math.max(Math.floor(startOfDay(new Date()).getTime() / 1000) + 60, ts - f.ago * 60);
        await inTime(h.callService('input_datetime', 'set_datetime', { entity_id: dt, timestamp: to }));
        sfx('tick'); this._say(`Changed: given at ${fmtTime(new Date(to * 1000))}.`, 10_000, { label: 'Undo', run: back });
      }
      this._medFix = null;
    } catch (e) {
      sfx('error'); this._say(e instanceof SlowError ? 'Home Assistant is slow: this may still have changed. Read the row before trying again.' : 'Home Assistant did not say whether it changed. Read the row before trying again.', 9000);
      if (this._medFix) this._medFix = { ...this._medFix, busy: false };
    }
  }

  /* ----- other medicine given (paracetamol and the like): a plain record, newest first ----- */
  private _medLog: { at: Date; who: string; what: string; by: string; uid?: string }[] = [];
  private _mx: { what: string; other: string; who: string; ago: number; by: string; caps: boolean } = { what: '', other: '', who: '', ago: 0, by: '', caps: true };
  private static MED_KEY = 'family-hub-med-log';
  /** (batch 43, R-009) how the record was last read: 'ok', 'fail' (the list is there but did not answer: nothing about it is said as known),
   *  or 'local' (kept in this browser only) */
  private _medRead: '' | 'ok' | 'fail' | 'local' = '';
  /** (batch 43, R-007) the duplicate question: the same medicine for the same child in the last 24 hours, from a fresh read after the PIN */
  private _medDup: { what: string; at: Date; by: string } | null = null;
  private async _loadMedLog(): Promise<boolean> {
    const parse = (t: string, uid?: string) => { const [at, who, what, by] = t.split('|'); const d = new Date(at); return Number.isNaN(d.getTime()) || !what ? null : { at: d, who, what, by: by ?? '', uid }; };
    const id = this._config.med_log;
    let rows: (ReturnType<typeof parse>)[] = [], read: typeof this._medRead = 'ok';
    if (id && this.hass?.states[id]) {
      try { rows = (await this.hass.callWS<{ items: { uid: string; summary: string }[] }>({ type: 'todo/item/list', entity_id: id })).items.map((i) => parse(i.summary, i.uid)); } catch { read = 'fail'; }
    } else {
      read = 'local';
      try { rows = (JSON.parse(localStorage.getItem(FamilyHubCard.MED_KEY) ?? '[]') as string[]).map((t) => parse(t)); } catch { /* */ }
    }
    this._medRead = read;
    this._medLog = rows.filter((r): r is NonNullable<typeof r> => !!r).sort((x, y) => y.at.getTime() - x.at.getTime());
    this.requestUpdate();
    return read !== 'fail';
  }
  /** (batch 43, R-007) a child's record lines of any medicine in the last 24 hours, newest first */
  private _medHis(who: string, now = Date.now()): { at: Date; who: string; what: string; by: string; uid?: string }[] {
    return this._medLog.filter((r) => r.who === who && now - r.at.getTime() < 24 * 3_600_000 && r.at.getTime() <= now + 60_000 && !/recorded late/.test(r.what));
  }
  private static sameMed = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();
  private async _logMed(again = false): Promise<void> {
    const m = this._mx, what = (m.what === 'other' ? m.other : m.what).trim();
    if (!what || !m.who) { this._say(!what ? 'Choose the medicine first.' : 'Choose who it was for.'); return; }
    this._medDup = null;
    // (batch 43, R-007) the record is read again after the PIN, immediately before the write: a second screen may have added a line while
    // this sheet stood open. The same medicine for the same child in the last 24 hours asks first (a duplicate check, not advice)
    if (!again && await this._loadMedLog()) {
      const dup = this._medHis(m.who).find((r) => FamilyHubCard.sameMed(r.what, what));
      if (dup) { this._medDup = { what: dup.what, at: dup.at, by: dup.by }; this.requestUpdate(); return; }
    }
    const at = new Date(Date.now() - m.ago * 60000), line = `${at.toISOString()}|${m.who}|${what}|${m.by}`;
    const id = this._config.med_log;
    try {
      if (id && this.hass?.states[id]) await inTime(this.hass.callService('todo', 'add_item', { item: line }, { entity_id: id }));
      else { const all = JSON.parse(localStorage.getItem(FamilyHubCard.MED_KEY) ?? '[]') as string[]; localStorage.setItem(FamilyHubCard.MED_KEY, JSON.stringify([line, ...all].slice(0, 60))); }
      sfx('tick'); this._say(`Logged: ${what} for ${m.who} at ${fmtTime(at)}`);
      this._mx = { what: '', other: '', who: '', ago: 0, by: m.by, caps: true };
      await this._loadMedLog(); this.requestUpdate(); await this.updateComplete;
      // the new line is brought into view (the record can be longer than the sheet)
      { const iso = at.toISOString(), row = [...this.renderRoot.querySelectorAll<HTMLElement>('.sheet .irow[data-at]')].find((x) => x.dataset.at === iso); row?.scrollIntoView({ block: 'nearest', behavior: this.renderRoot.querySelector('.fh[data-calm]') ? 'auto' : 'smooth' }); }
    } catch (e) { this._say(e instanceof SlowError ? SLOW_SAY : SAVE_FAILED); }
  }
  private async _unlogMed(r: { at: Date; who: string; what: string; by: string; uid?: string }): Promise<void> {
    const id = this._config.med_log;
    try {
      if (r.uid && id) await this.hass!.callService('todo', 'remove_item', { item: r.uid }, { entity_id: id });
      else { const line = `${r.at.toISOString()}|${r.who}|${r.what}|${r.by}`; localStorage.setItem(FamilyHubCard.MED_KEY, JSON.stringify((JSON.parse(localStorage.getItem(FamilyHubCard.MED_KEY) ?? '[]') as string[]).filter((t) => t !== line))); }
      await this._loadMedLog(); this._say('Removed from the record');
    } catch { this._say('That could not be removed.'); }
  }

  /** Which bins go out on the bin night of the week `d` falls in: the weekly ones, plus whichever of the alternating ones has its turn. */
  private _bins(d: Date): { night: Date; bins: string[] } | null {
    const b = this._config.bins;
    if (!b) return null;
    // only the bins this household has: a colour saved from an older list (blue, purple) is not read out
    const night = addDays(d, (b.day - d.getDay() + 7) % 7), alt = (b.alternate ?? []).filter(isBin);
    let turn: string[] = [];
    if (alt.length) {
      const a0 = b.anchor ? new Date(`${b.anchor}T00:00:00`) : new Date(2026, 0, 5);
      const weeks = Math.round((new Date(night.getFullYear(), night.getMonth(), night.getDate()).getTime() - a0.getTime()) / (7 * 86400000));
      turn = [alt[((weeks % alt.length) + alt.length) % alt.length]];
    }
    return { night, bins: [...(b.always ?? []).filter(isBin), ...turn] };
  }
  private _binDots(bins: string[]): TemplateResult {
    return html`${bins.map((n) => html`<i class="bin" style="background:${BINS[n.toLowerCase()]?.col ?? 'var(--ink2)'}" aria-hidden="true"></i>`)}`;
  }

  // ---------- actions ----------
  /** Toasts stay long enough for a slow reader: the card's reading time (readMs: at least 4.5 s, longer for longer messages), and at
   *  least 5 s when they carry an action. When one goes, a kept failure (below) shows again. */
  private _say(msg: string, ms = readMs(msg), act: { label: string; run: () => void } | null = null): void {
    this._toast = msg; this._toastAct = act;
    clearTimeout(this._toastTimer);
    this._toastTimer = window.setTimeout(() => { this._toast = ''; this._toastAct = null; }, act ? Math.max(5000, ms) : ms);
  }
  /** (batch 31, R-135) failures handed on by a child's page that has gone (a tick, a save or a send that was lost), one for each child and
   *  thing, oldest first: each stays until it is pressed, and shows under the ordinary toasts, on the shared pages only (never over a
   *  child's page). It names the child. A job's is dropped once its list reads what was asked (ticked on his page, the board, a phone). */
  private _lost: Lost[] = [];
  private _lostSubs = new Map<string, () => void>();
  private _keep(l: Lost): void {
    this._lost = [...this._lost.filter((x) => !(x.kid === l.kid && x.id === l.id)), l]; this._lostWatch();
  }
  private _lostDrop(drop: (l: Lost) => boolean): void { const n = this._lost.length; this._lost = this._lost.filter((l) => !drop(l)); if (this._lost.length !== n) this._lostWatch(); }
  /** each list a kept job is on is followed while it is kept, and no longer */
  private _lostWatch(): void {
    const lists = new Set(this._lost.filter((l) => l.list && l.uid).map((l) => l.list!));
    for (const [id, un] of this._lostSubs) if (!lists.has(id)) { un(); this._lostSubs.delete(id); }
    const conn = this.hass?.connection; if (!conn || !this.isConnected) return; // (a page handing on as the card itself goes: followed again when it is back)
    for (const id of lists) if (!this._lostSubs.has(id)) this._lostSubs.set(id, followList<{ uid?: string; status?: string }>(conn, id, (items, at) => {
      if (at !== null) return; // a kept copy is no proof either way
      this._lostDrop((l) => l.list === id && !!l.uid && (() => { const it = items.find((x) => x?.uid === l.uid); return !it || it.status === l.want; })()); }));
  }
  /** (batch 31, R-091) a tap on a toast closes it: an ordinary one first, then a kept failure (and the next kept one shows) */
  private _toastOff(): void {
    clearTimeout(this._toastTimer); toastShut(this.renderRoot);
    if (this._toast) { this._toast = ''; this._toastAct = null; return; }
    const l = this._lostShown(); if (l) this._lostDrop((x) => x === l);
  }
  /** the kept failure the toast shows now, if any: none while a child's page is open */
  private _lostShown(): Lost | undefined { return this._page === 'kid' ? undefined : this._lost[0]; }
  /** What this screen should wear: the choice itself, or for Auto the sun and, where there is a reading, the room's light. */
  private _dkWant(): boolean {
    if (this._dkMode !== 'auto') return this._dkMode === 'dark';
    const st = this.hass?.states, id = this._config?.room_light ?? this._config?.art?.backlight_room, lux = id && st?.[id] ? Number(st[id].state) : NaN;
    this._dkAuto = autoDark({ sun: st?.['sun.sun']?.state, lux: Number.isFinite(lux) ? lux : undefined, hour: new Date().getHours(), was: this._dkAuto });
    return this._dkAuto;
  }
  /** Light or dark, decided. A choice made by hand is worn at once. Auto waits until its wish has stood for half a minute (a shadow over
   *  the sensor, a light flicked on and off) and never changes while a finger is down; then one slow fade. The first answer after loading has no fade. */
  private _dkEval(): void {
    const want = this._dkWant(), hand = this._dkByHand; this._dkByHand = false;
    if (!this._dkSettled) { if (this.hass?.states) this._dkSettled = true; this._dkWear(want, hand); return; }
    if (want === this._dk) { this._dkWishAt = 0; return; }
    if (hand) { this._dkWear(want, true); return; }
    const t = Date.now(); if (!this._dkWishAt) this._dkWishAt = t;
    if (t - this._dkWishAt < AUTO_HOLD_MS || this._fingerDown) return;
    this._dkWear(want, true);
  }
  private _dkWear(v: boolean, fade: boolean): void {
    this._dkWishAt = 0;
    if (v === this._dk) return;
    this._dk = v; clearTimeout(this._dkFadeTimer);
    this._dkFade = fade;
    if (fade) this._dkFadeTimer = window.setTimeout(() => { this._dkFade = false; }, DARK_FADE_MS + 200);
  }
  /** Is dark glass on the screen now? Only the Glass look has it, and only a theme with a dark version (Space is dark already). On a child's page it is his theme that is asked. */
  private get _darkNow(): boolean {
    const kid = this._page === 'kid' ? this._config?.kids?.[this._kid] : undefined;
    return this._dk && !!lookById(this._lk).themed && hasDark(themeById(kid?.theme ?? this._theme));
  }
  private _setDark(m: DarkMode): void { if (m === this._dkMode) return; sfx('look'); setDarkMode(m); }
  private _setTheme(id: ThemeId): void {
    this._theme = id; setSoundTheme(id); sfx('look');
    try { localStorage.setItem(THEME_KEY, id); } catch { /* ignore */ }
  }
  private _setLook(id: LookId): void {
    this._look = id; setLook(id); sfx('look');
    try { localStorage.setItem(LOOK_KEY, id); } catch { /* ignore */ }
  }
  private _toggleOpt(id: string): void {
    this._opts = { ...this._opts, [id]: !this._opts[id] }; sfx(this._opts[id] ? 'on' : 'off');
    try { localStorage.setItem(LOOK_OPTS_KEY, JSON.stringify(this._opts)); } catch { /* ignore */ }
  }
  private _setSounds(m: 'on' | 'quiet' | 'off'): void {
    this._snd = m; setSounds(m === 'off' ? false : m === 'quiet' ? 'quiet' : true); sfx('tap');
    try { localStorage.setItem(SOUNDS_KEY, m); } catch { /* ignore */ }
  }
  /** Any plain button says "tap" (a switch says on or off) unless its own handler has already asked for a sound. A part of the page that is keeping quiet marks itself `data-hush`. */
  private _asksAt = 0;
  private _tapWhat: 'tap' | 'on' | 'off' | '' = '';
  /** On the way down, before any handler has run: what this press is (a switch is read before it flips). */
  private _tapMark = (e: Event): void => {
    this._asksAt = sfxAsked(); this._tapWhat = '';
    let b: HTMLElement | null = null;
    for (const n of e.composedPath()) { if (!(n instanceof HTMLElement)) continue; if (n.hasAttribute('data-hush') || n.hasAttribute('data-wait') /* (batch 48a) a press on a control whose request is still out is dropped: no sound */) return; if (!b && (n.classList.contains('tap') || n.getAttribute('role') === 'switch')) b = n; if (n === this) break; }
    if (b) this._tapWhat = b.getAttribute('role') === 'switch' ? (b.getAttribute('aria-checked') === 'true' ? 'off' : 'on') : 'tap';
  };
  /** On the way back up, after the handlers and the re-draw they asked for: a sheet that opened, a tick, a page change have spoken by now. */
  private _tapSfx = (): void => { const at = this._asksAt, s = this._tapWhat; if (s) window.setTimeout(() => { if (sfxAsked() === at) sfx(s); }, 0); };
  private _shift(dir: number): void {
    const a = this._anchor;
    this._anchor = this._view === 'day' ? addDays(a, dir) : this._view === 'week' ? addDays(a, this._span * dir) : new Date(a.getFullYear(), a.getMonth() + dir, 1);
  }
  /** One light scene at a time: further taps wait until Home Assistant has answered. (All on left the dock in 0.38.26; All off is the first of Home's Scenes.) */
  private _sceneBusy = false;
  /**
   * What "All off" leaves alone: everything named in `keep_on`, anything inside a group named there, and any group that has one of
   * those inside it (switching the group off would switch its kept member off with it; its other members are still switched off one by one).
   */
  private _kept(): Set<string> {
    const S = this.hass?.states ?? {}, kept = new Set<string>();
    const inside = (id: string): string[] => { const m = S[id]?.attributes.entity_id; return Array.isArray(m) ? m.filter((x): x is string => typeof x === 'string') : []; };
    const add = (id: string): void => { if (kept.has(id)) return; kept.add(id); inside(id).forEach(add); };
    (this._config.keep_on ?? []).forEach(add);
    // the panel's own backlight, when it is a light (art.backlight): All off never darkens the screen it was pressed on (161)
    const bl = this._panelLight(); if (bl) add(bl);
    if (!kept.size) return kept;
    // groups that hold something kept, however deep
    for (let grew = true; grew;) { grew = false; for (const id of Object.keys(S)) if (!kept.has(id) && inside(id).some((m) => kept.has(m))) { kept.add(id); grew = true; } }
    return kept;
  }
  /** The panel's own backlight when it is a `light.` (`art.backlight`): never switched by All off, nor counted as a light on (backlog 161). */
  private _panelLight(): string | undefined { const id = this._config?.art?.backlight; return id?.startsWith('light.') ? id : undefined; }
  private _off: { at: number; timer?: number } | null = null;
  private _offCancel(say = true): void { if (!this._off) return; clearTimeout(this._off.timer); this._off = null; if (say) this._say('Cancelled. The lights stay on.'); }
  private async _allOff(go = false): Promise<void> {
    if (this._sceneBusy) return;
    // the backlight is the screen, not a light of the house: not switched, not counted as kept (a group holding it is kept, by _kept)
    const bl = this._panelLight(), lit = Object.values(this.hass?.states ?? {}).filter((s) => s.entity_id.startsWith('light.') && s.state === 'on' && s.entity_id !== bl), kept = this._kept();
    const on = lit.filter((s) => !kept.has(s.entity_id)).map((s) => s.entity_id);
    // how many things stay on: the lights themselves, not the groups that only hold them
    const stay = lit.filter((s) => kept.has(s.entity_id)), leaves = stay.filter((s) => !Array.isArray(s.attributes.entity_id)), n = (leaves.length || stay.length);
    const keptSay = n ? ` (${n} thing${n === 1 ? '' : 's'} kept on)` : '';
    if (!on.length) { this._offCancel(false); this._say(n ? `Nothing else to turn off${keptSay}` : 'Everything’s already off'); return; }
    // one tap must not black out the house: a three-second wait with Cancel, as Dinner has (all_off_wait: 0 goes at once)
    const wait = Math.max(0, Number(this._config.all_off_wait ?? 3)) * 1000;
    if (!go && wait) { if (this._off) return; sfx('tap'); this._off = { at: Date.now() + wait, timer: window.setTimeout(() => { this._off = null; void this._allOff(true); }, wait) }; return; }
    this._sceneBusy = true;
    // Home's All off scene shows it is waiting (inside fh-home, so the card's own note of the pressed control cannot find it)
    const ok = await this._call('light', 'turn_off', { entity_id: on }, undefined, this.renderRoot.querySelector('fh-home')?.shadowRoot?.querySelector('[data-act="alloff"]') ?? null);
    this._sceneBusy = false;
    if (!ok) return;
    sfx('untick');
    this._say(n ? `All off${keptSay}` : 'Lights off', 10_000, { label: 'Undo', run: () => { void this._call('light', 'turn_on', { entity_id: on }).then((ok2) => { if (ok2) this._say('Back on'); }); } });
  }
  /** (batch 30a, R-055) Every child's kept timer ends here, whichever page is open, at the second it is due (practice.ts says what each
   *  kind does). A timer due while Home Assistant is away waits for it; a failed end is tried again in 30 s. */
  private _endTimers(): void {
    if (!this.hass || !this._config) return;
    for (const k of this._config.kids ?? []) {
      const slug = kidEntities(k).slug, p = keptTimer(slug), t = Date.now();
      if (!p || t < p.end || ending.has(slug) || t < (retryAt.get(slug) ?? 0) || !houseUp()) continue;
      ending.add(slug);
      // two tabs of one browser share the store: only one of them ends a timer (where the browser has locks)
      const go = (): Promise<void> => this._endTimer(k, p);
      const run = navigator.locks ? navigator.locks.request(`fh-practice-${slug}`, { ifAvailable: true }, (l) => (l ? go() : undefined)) : go();
      void Promise.resolve(run).catch(() => undefined).finally(() => ending.delete(slug));
    }
  }
  private async _endTimer(k: KidConfig, p: Practice): Promise<void> {
    const h = this.hass!, e = kidEntities(k), late = Date.now() - p.end > LATE_MS;
    // a timer from another day (a phone left with it running overnight) ticks nothing today: it is let go
    if (new Date(p.end).toDateString() !== new Date().toDateString()) { if (keptTimer(e.slug)?.end === p.end) keepTimer(e.slug, null); return; }
    // the same job being ticked now from his page or the board: that tick is the one; look again in a moment
    if (paying.has(p.uid)) { retryAt.set(e.slug, Date.now() + 2000); return; }
    paying.add(p.uid);
    try {
      // what his list says now: ticked on another screen meanwhile, a practice is not ticked again
      let c: ParsedChore | undefined, read = true;
      try { c = (await inTime(h.callWS<{ items: Chore[] }>({ type: 'todo/item/list', entity_id: e.chores }))).items.map(parseChore).find((x) => x.uid === p.uid); }
      catch { read = false; }
      const kind = p.wedge ? 'wedge' : p.song || c?.song ? 'song' : 'practice';
      if (kind === 'practice' && !read) { retryAt.set(e.slug, Date.now() + 30_000); return; }
      // stopped, or started afresh, while the list was being read: that timer is no longer this one
      const still = keptTimer(e.slug); if (!still || still.uid !== p.uid || still.end !== p.end) return;
      keepTimer(e.slug, null); retryAt.delete(e.slug);
      // (batch 70) a practice that is no longer today's (its day rule) or already done this week is not ticked or paid by its timer
      if (c && dueToday(c) !== 'show') return;
      let ticked = false, asked: 'asked' | 'nophone' | 'pin' | '' = '';
      // (batch 78, the owner's ask) a practice that waits for a parent (his Practice switch, or its own @ask) is not paid by its end: the
      // end asks the parents' phones (once: an open ask for it is not sent again) and the job stays unticked until the yes. With no phones
      // set up it is left for a parent to tick (his page asks for the PIN); with no PIN set either nothing guards it (batch 73's rule), so
      // it is paid as before. A parent's own screen is a parent's yes. A send that fails is tried again in 30 s, five times at most, as a
      // refused tick is; after the fifth it is left for a parent to tick, and his page says so
      const why = kind === 'practice' && c && c.status !== 'completed' && !ownDevice() ? waitWhy(c, k.sign_off, this._config.approve) : null;
      if (why && c) {
        const a = this._config.approve, phone = askReady(h, a);
        if (phone) {
          try {
            const open = await inTime(openAsks(h, a!.list ?? ASK_LIST));
            const n = open.some((x) => x.k === 'job' && x.uid === c.uid) ? 1 : await inTime(sendAsk(h, a!, { v: 1, id: newAskId(), k: 'job', kid: e.slug, who: k.name, name: c.summary, cost: c.pts, t: Date.now(), list: e.chores, uid: c.uid }));
            endTries.delete(p.uid); asked = n ? 'asked' : 'nophone';
          } catch {
            const n = (endTries.get(p.uid) ?? 0) + 1; endTries.set(p.uid, n);
            if (n < 5) { if (!keptTimer(e.slug)) keepTimer(e.slug, p); retryAt.set(e.slug, Date.now() + 30_000); return; }
            endTries.delete(p.uid); asked = 'pin';
          }
        } else if (why !== 'big' && this._config.parent_pin) asked = 'pin';
      }
      if (!asked && kind === 'practice' && c && c.status !== 'completed') {
        // (batch 35, R-028) one act: ticked and paid, or put back (the card, not the script, puts it back). Not done: the timer is kept
        // (unless a new one has been started meanwhile) and the end tried again in 30 s; a repeat that finds it done and paid does nothing
        // A put-back (nothing was paid) is tried again in 30 s, five times at most; an end that may still land (SlowError) is not tried
        // again: his list will show it either way
        try { await tickAndPay(h, e, c, false); endTries.delete(p.uid); }
        catch (err) {
          const n = (endTries.get(p.uid) ?? 0) + 1; endTries.set(p.uid, n);
          if (err instanceof TickRefused && n < 5) { if (!keptTimer(e.slug)) keepTimer(e.slug, p); retryAt.set(e.slug, Date.now() + 30_000); }
          return;
        }
        ticked = true; markTicked(c.uid, false);
      }
      // a song's end is the music stopping: the pause is sent (not when found late: something else may be playing there by then), and nothing is added to it
      if (kind === 'song') { if (!late) this._tidySong(k, 0); }
      else if ((kind === 'wedge' || ticked || asked) && !late) this._endSound(k);
      const page = this.renderRoot.querySelector('fh-kid') as (HTMLElement & { kid?: KidConfig; timerEnded?: (x: { kind: 'practice' | 'wedge' | 'song'; uid: string; mins: number; ticked: boolean; asked?: 'asked' | 'nophone' | 'pin' | '' }) => void }) | null;
      if (page?.kid?.name === k.name && page.timerEnded) { if (!(late && kind === 'wedge')) page.timerEnded({ kind, uid: p.uid, mins: p.mins, ticked, asked }); return; }
      // his page is shut: the starter's line is the card's toast (spoken only where his cues are on, as on his page; nothing when found late);
      // the rest waits for his page
      if (kind === 'wedge') { if (!late) { const m = c && c.status !== 'completed' ? 'Two minutes done. You’ve started: keep going!' : 'Two minutes done. Nice start.'; this._say(m); if (k.cues?.on) say(m); } }
      else if (kind === 'song') tell(e.slug, { msg: 'Time’s up! All done? Tick it off.', at: Date.now(), uid: p.uid });
      else if (ticked) tell(e.slug, { msg: practiceDoneLine(p.mins), at: Date.now(), ticked: true });
      else if (asked) tell(e.slug, { msg: practiceWaitLine(p.mins, asked), at: Date.now(), uid: p.uid });
    } finally { paying.delete(p.uid); }
  }
  /** One sound of the "done" class at that child's own level, whichever page is open: Soft at most in wind-down and in quiet hours, none
   *  where "Silent in quiet hours" is on (read here, not from the 15-second `setMuted`), none with his Sounds Off. */
  private _endSound(k: KidConfig): void {
    const c = this._config, now = new Date(), base = SOUND_LEVEL[kidPrefs(k).sound] ?? 1;
    const quiet = isQuiet(now, c.quiet?.start ?? '20:00', c.quiet?.end ?? '06:30');
    if (quiet && c.quiet?.mute === true) return;
    sfx('done', { level: windDown(k.bedtime, now) || quiet ? Math.min(base, SOFT) : base });
  }
  /** A timed job tagged @song: play the tidy-up song on the child's speaker for that long, then fade it out. */
  private _tidySong(k: KidConfig, minutes: number): void {
    const h = this.hass, list = h ? rooms(h, this._config.music_players ?? []) : [];
    const room = h && (kidSpeaker(h, k, list) ?? findRoom(h, list, this._config.music_player) ?? list[0]);
    if (!h || !room) return;
    if (!minutes) { void this._call('media_player', 'media_pause', { entity_id: room.entity_id }); return; }
    const song = k.tidy_song ?? this._config.tidy_song;
    if (!song) { this._say('Set tidy_song in the card settings to add music to this job'); return; }
    play(h, room.entity_id, song, 'play').then(() => sleepIn(h, room.entity_id, minutes)).catch(() => this._say(`${room.attributes.friendly_name} couldn’t play the tidy-up song`));
  }

  private _dinnerStart(): void {
    if (Date.now() < this._dinnerCooldown) { this._say('Already called – give them a minute'); return; }
    sfx('tap');
    const timer = window.setTimeout(() => { void this._dinnerGo(); }, 3000);
    this._dinner = { at: Date.now() + 3000, timer };
  }
  private _dinnerCancel(): void { clearTimeout(this._dinner?.timer); this._dinner = null; this._say('Cancelled'); }
  private async _dinnerGo(): Promise<void> {
    this._dinner = null;
    const s = this._config.announce_script;
    if (!s || !this.hass) { this._say('Set announce_script in the card settings'); return; }
    // With a house voice the script is told which recording to play (fh_file), or '' when the file is not there, so that it speaks the line instead.
    // A script that does not know these variables ignores them.
    const variables = this._config.voice ? { variables: { fh_line: 'dinner', fh_file: await lineReady('dinner'), fh_voice: houseVoice()?.voice ?? '' } } : {};
    if (!(await this._call('script', 'turn_on', { entity_id: s, ...variables }, undefined, this.renderRoot.querySelector('nav [data-nav="dinner"]')))) return;
    this._dinnerCooldown = Date.now() + 60_000;
    sfx('done');
    this._say('Calling everyone for dinner');
  }
  /** (batch 48a, R-107) the flips whose request is still out: a second press on one is taken and dropped (onepress.ts) */
  private _once = new OnePress(this);
  private _media(service: string): void {
    const m = this._config.music_player; if (!m) return;
    // (batch 77) to the copy that is playing: Music Assistant's, or the speaker's own for music started elsewhere (one press at a time is still the room's)
    const to = this._np()?.to ?? m;
    // Play or Pause flips a state, so a second press while the first is out would undo it: one request at a time.
    // Next and previous are pressed again on purpose and are never held back
    if (service === 'media_play_pause') void this._once.run(`${service} ${m}`, () => this._call('media_player', service, { entity_id: to }, undefined, null));
    else void this._call('media_player', service, { entity_id: to });
  }
  /** Ask, the children's chat. After any child's bedtime, and in quiet hours, it is for parents to open. */
  private _chatLate(now = new Date()): boolean {
    const c = this._config;
    return afterBedtime(c.kids, c.quiet, now);
  }
  private _openChat(): void {
    const c = this._config, kid = this._kidOn, rules = askByChild(c.kids);
    // Ask set by child: on his own page it is his Ask; anywhere else the sheet first asks who is asking. Not set by child: it opens for anyone, as it always did.
    const open = (): void => { this._asker = !rules ? '' : kid && askFor(kid).mode !== 'off' ? kid.name : null; this._sheet = 'chat'; };
    if (!c.chat?.agent) return;
    // (batch 28, R-046) the school morning's hold: no Ask anywhere, a child's page included (question 35's ruling)
    if (this._morningHold()) return;
    if (c.chat.pin_after_bedtime === false || !this._chatLate()) open();
    // (batch 41) from a picture-mode child's page the pad is his, as every pad opened there is (batch 15): it says so, once
    else if (c.parent_pin) { if (kid && this._picKid && kidRest()) { say(KID_SAY); return; } this._pinAsk = { reason: 'Chat after bedtime?', run: open, kid: !!kid && this._picKid }; }
    else this._say(`${c.chat.name || 'Ask'} is asleep now. Come back in the morning.`);
  }
  private _openKid(name: string): void {
    const i = (this._config.kids ?? []).findIndex((k) => k.name === name);
    if (i >= 0) { this._kid = i; this._page = 'kid'; }
  }

  // ---------- render ----------
  render(): TemplateResult | typeof nothing {
    if (!this._config) return nothing;
    const kid = this._page === 'kid' ? this._config.kids?.[this._kid] : undefined;
    const theme = themeById(kid?.theme ?? this._theme);
    const look = lookById(this._lk);
    // themed looks take their tokens from the photo theme; the others define theirs in the look stylesheet
    const dark = this._darkNow;
    const skin = look.themed ? `${themeStyle(theme, dark, this._photo)};` : '';
    const hr = this._now.getHours(), todKey = hr >= 21 || hr < 6 ? 'night' : hr >= 18 ? 'eve' : 'day';
    const calm = this._calmNow;
    const h = this._now.getHours();
    // (in the dark the photo is already dimmed by the theme's own layer: the tint of the hour would only muddy it)
    const tod = this._darkNow ? 'transparent' : h < 5 || h >= 21 ? 'rgba(10,20,60,.28)' : h < 7 ? 'rgba(255,170,150,.16)' : h >= 17 && h < 19 ? 'rgba(255,150,60,.14)' : h >= 19 ? 'rgba(30,40,110,.2)' : 'transparent';
    const rainy = /rain|pour|storm|lightning/.test(this.hass?.states[this._config.weather ?? '']?.state ?? '');
    // (batch 29, R-121) the scenery waits while a sheet or the alarm is up, and through the school morning's hold, when no visitor is planned
    const amHold = this._morningHold(this._now), scenesHeld = !!(this._sheet || this._alarm || amHold);
    // things that fade out before they leave: the sheet, the toast, the PIN pad's question and the screensaver
    const [sheet, sheetOut] = linger(this, 'sheet', this._sheet), [toast, toastOut] = linger(this, 'toast', this._toast ? { msg: this._toast, act: this._toastAct } : ((l) => l ? { msg: `${l.kid}: ${l.m}`, act: null } : null)(this._lostShown())), [artUp, artOut] = linger(this, 'art', this._art.on, 250);
    return html`
      <div lang="en-AU" ?data-resting=${this._rest.on} class="fh ${this._idle ? 'idle' : ''} ${rainy ? 'rainy' : ''}" data-tod=${todKey} data-dow=${this._now.getDay()} ?data-calm=${calm} ?data-compact=${this._compact} ?data-dark=${dark} ?data-dkfade=${this._dkFade} style=${`${skin}--tod:${tod};--z:${this._z};--top:${this._top}px;--bot:${this._bot}px`}>
        ${this._config.ambient === false || this._photo ? nothing : html`<fh-ambient .look=${this._lk} .theme=${theme.id} .tod=${todKey} .calm=${calm} .hold=${scenesHeld} .quiet=${amHold || (this._art.on && this._under)} .demo=${this._config.ambient_demo ?? ''} ?dark=${dark}></fh-ambient><fh-ambient front ?dark=${dark} .look=${this._lk} .theme=${theme.id} .tod=${todKey} .calm=${calm} .hold=${scenesHeld} .quiet=${amHold || (this._art.on && this._under)} .demo=${this._config.ambient_demo ?? ''}></fh-ambient>`}
        ${look.themed && hasDark(theme) ? html`<div class="dkdim" aria-hidden="true"></div>` : nothing}
        ${this._header()}
        <div class="body">${this._body()}</div>
        ${this._dock()}
        ${getShape() === 'phone' ? html`<div class="notchbg" aria-hidden="true"></div>` : nothing}
        ${this._sheetView(sheet, sheetOut)}
        ${this._dinner ? this._dinnerView() : nothing}
        ${this._off ? this._offView() : nothing}
        <div class="toasts" role="status" aria-live="polite">${toast ? html`<div class="toast" style=${LIVE} ?data-closing=${toastOut} @click=${(e: Event) => { if (!(e.target as Element).closest?.('button')) this._toastOff(); }}><span>${toast.msg}</span>${toast.act ? html`<button class="tap" @click=${(e: Event) => { e.stopPropagation(); const a = this._toastAct; this._toastOff(); sfx('undo'); a?.run(); }}>${toast.act.label}</button>` : nothing}</div>` : nothing}</div>
        ${this._rest.on ? this._restView() : nothing}
        ${this._partyLayer(calm)}
        ${artUp ? this._artView(artOut, calm, theme.id, todKey) : nothing}
        ${this._lockPill()}
        ${this._alarm ? this._alarmView() : nothing}
        ${this._pinAsk ? ((a) => keyed(a, html`<fh-pin .pin=${String(this._config.parent_pin ?? '')} reason=${a.reason} .strict=${!!a.strict} .once=${this._page === 'kid' /* (W1, R-015) asked from a child's page (his cog, Ask after bedtime, More there): it opens no window */} .kid=${!!a.kid} @ok=${() => { if (this._pinAsk !== a) return; this._pinAsk = null; a.run(); }} @cancel=${() => { if (this._pinAsk !== a) return; this._pinAsk = null; a.cancel?.(); }}></fh-pin>`))(this._pinAsk) : nothing /* one pad for each request, so an answer is never given to the next */}
      </div>`;
  }

  private _body(): TemplateResult {
    const c = this._config;
    const fam = (c.calendars ?? []).filter((x) => x.colour === 'family').map((x) => x.entity);
    switch (this._page) {
      case 'groceries':
        return html`<fh-groceries .hass=${this.hass} .entity=${c.groceries ?? 'todo.shopping_list'} .usuals=${c.grocery_usuals ?? ['Milk', 'Bread', 'Eggs', 'Bananas', 'Cheese', 'Coffee']} .recipients=${c.grocery_recipients ?? []} .pipeline=${c.chat?.pipeline ?? ''}></fh-groceries>`;
      case 'kid': {
        const k = c.kids?.[this._kid];
        if (!k) break;
        const quiet = isQuiet(this._now, c.quiet?.start ?? '20:00', c.quiet?.end ?? '06:30');
        return html`<fh-kid .hass=${this.hass} .kid=${k} .art=${c.art ?? {}} .familyCalendars=${fam} .calRules=${c.calendars ?? []} .pin=${String(c.parent_pin ?? '')} .owed=${'todo.rewards_owed'} .asks=${this._asksCfg()} .notes=${askList(c)} .morning=${this._morningWindow()} .leaveAt=${this._kidLeaveAt(k)} .bring=${this._kidBring(k)}
          .jarTarget=${c.jar?.target ?? 120} .jarReward=${c.jar?.reward ?? 'a family treat'} .privateWords=${c.private ?? []} .quiet=${quiet} .oneAtATime=${kidPrefs(k).focus} .routineFirst=${k.routine_first !== false} .signOff=${k.sign_off ?? 'big'} .studioWait=${c.studio_after_jobs !== false} .nightStart=${c.night?.start ?? '21:00'} .termEnds=${this._termEnds()} .ask=${!!c.chat?.agent && !this._morningHold() && (!askByChild(c.kids) || askFor(k).mode !== 'off')} @ask=${() => this._openChat()} @song=${(e: CustomEvent<{ minutes: number }>) => this._tidySong(k, e.detail.minutes)}></fh-kid>`;
      }
      case 'home': return html`<fh-home .hass=${this.hass} .pin=${String(c.parent_pin ?? '')} .kids=${c.kids ?? []} .me=${this._homeKid} .bedrooms=${c.home_bedrooms ?? {}} .sharers=${this._sharers()} .hide=${c.home_hide ?? []} .hideScripts=${c.announce_script ? [c.announce_script] : []} .panelLight=${this._panelLight() ?? ''}
        @say=${(e: CustomEvent<string>) => this._say(e.detail)} @alloff=${() => void this._allOff()} @music=${(e: CustomEvent<string>) => { this._musicFocus = e.detail; this._page = 'music'; }}></fh-home>`;
      case 'music': return html`<fh-music .hass=${this.hass} .players=${c.music_players ?? []} .stations=${c.radio ?? []} .source=${c.radio_source ?? 'media-source://radio_browser/country/AU'} .preferred=${this._musicFocus || (c.music_player ?? '')}
        .kids=${c.kids ?? []} .people=${c.people ?? []} .pin=${String(c.parent_pin ?? '')} .quiet=${c.quiet ?? {}} .sleepMinutes=${c.music_sleep_minutes ?? 30} .map=${c.music_map ?? []} .hide=${c.music_hide ?? []} .moments=${c.music_moments ?? []} .lock=${c.music_lock !== false} .views=${c.music_views ?? []} .callVolume=${c.call_volume ?? 70} .callLanguage=${c.call_language ?? 'en-AU'} .callVoice=${c.call_voice ?? ''} .theme=${this._theme}></fh-music>`;
      case 'notes': return html`<fh-notes .hass=${this.hass} .entity=${this._notesList} .people=${this._notesPeople()} .pin=${String(c.parent_pin ?? '')} .events=${this._soon} .notify=${this._notesNotify()} .draft=${this._notesDraft} @draft-taken=${() => { this._notesDraft = null; }}></fh-notes>`;
      case 'weather': return html`<fh-weather .hass=${this.hass} .entity=${c.weather ?? ''} .page=${c.weather_page ?? {}} .theme=${this._theme}></fh-weather>`;
      case 'doodle': {
        // (batch 21, R-087) one easel for the card's life: leaving Doodle (the dock, going home, the screensaver) takes it off the page,
        // and coming back puts the same one back, drawing and paper and all. Kept in memory only, never written anywhere: a reload starts afresh
        const d = (this._doodle ??= document.createElement('fh-doodle')) as HTMLElement & { hass?: Hass; artists: string[]; kids: KidConfig[]; pin: string; low: boolean };
        d.hass = this.hass; d.artists = (c.kids ?? []).map((k) => k.name); d.kids = c.kids ?? []; d.pin = String(c.parent_pin ?? '');
        // the route decides the layout, as before: a drawing kept from the other layout is shown whole (doodle.ts)
        d.low = this._doodleLow;
        return html`${d}`;
      }
      case 'morning': return html`<fh-morning .hass=${this.hass} .kids=${c.kids ?? []} .dinner=${this._dinnerTonight} .events=${this._soon} .asks=${this._asksCfg()} .leaveBy=${c.morning?.leave_by ?? '08:15'} .rules=${c.bring_rules ?? []}
        .privateWords=${c.private ?? []} .uv=${this._wx.uv ?? 0} .warning=${this._warning()} .termLabel=${this._termLabel()} .travel=${c.morning?.travel ?? 15} .pin=${String(c.parent_pin ?? '')} @open-kid=${(e: CustomEvent<string>) => this._openKid(e.detail)}></fh-morning>`;
      default: break;
    }
    return html`${this._planner()}${this._aside()}`;
  }

  private _artView(closing: boolean, calm: boolean, theme: string, tod: string): TemplateResult {
    const now = this._now, clk = fmtClock(now), night = this._isNight();
    const arcs = this._arcs(this._eventsOn(now, this._soon)).map((x) => (night ? { ...x, colour: 'rgba(255,178,107,.7)' } : x));
    return artView(this._art, { now, hm: clk.hm, ampm: clk.ampm, date: this._fest ? `${night && santaNight(now) ? 'Shhh… Santa is on his way' : this._fest.greet} · ${fmtLongDate(now)}` : fmtLongDate(now), art: lookArt(this._lk, 'night', { now, arcs, size: 190 }), lines: closing ? [] : this._artLines(), night, closing, calm, look: this._lk, theme, tod, frame: artOf(this._config).frame,
      onWake: (e: Event) => { if (e.type === 'keydown') { e.preventDefault(); this._lastTouch = Date.now(); this._art.wake(); } } });
  }
  /** Night: a parent chose "Night" after dark, or it is the night window, or a child's bedtime has passed. The screensaver then shows its pictures dimmer and warmer, and the screen is at its lowest. */
  private _isNight(): boolean {
    const n = this._config.night;
    // (0.39.4, the owner, 24 Dec: "ensure that pressing 'More / Night' doesn't dim the screen in the day time when it displays artwork") a parent's
    // "Night" brings the pictures up at once, and they are dimmed only once the sun is down
    return (this._nightManual && !this._sunUp()) || (!!n && inWindow(this._now, n.start, n.end)) || artNight(this._config.kids, this._config.quiet, this._now);
  }

  /**
   * One fixed row of at most two chips, so the header never changes height. One order for all of them (second review, item 3):
   * a running kitchen timer, then a dose while it matters (amber, or due within the hour), then the next event, then the rest
   * (bins after 4 pm, a dose not recorded, a message, a dose given, the music). A Bureau warning has no chip of its own: it takes the weather chip.
   */
  private _capsule(): TemplateResult {
    this._pShown = false;
    const line = this._houseLine(); if (line) return line;
    const c = this._config, chips: [number, TemplateResult][] = [];
    const left = this._timerLeft();
    // the planner already shows the timer in its side card, so only repeat it there in the last minute
    const tc = left !== null && (this._page !== 'planner' || left < 60000) ? this._timerChip(left) : null;
    if (tc) chips.push([1, tc]);
    // (batch 30b, R-055) a running practice timer: below the leaving clock, the kitchen timer, a chat asked for and a medicine chip (rank 2:
    // amber, or due within the hour), above the holiday, the next event and the rest
    const pc = this._practiceChip(); if (pc) chips.push([2.2, pc]);
    const msg = panelMsg(this.hass);
    if (msg && !msg.alarm) chips.push([4, html`<span class="cap" data-kind="msg" data-p="4"><span class="ell">${msg.t}</span></span>`]);
    {
      // (batch 49, R-127) a dose whose helper has never existed raises no chip: no tap could clear it (the sheet and Health say it is not set up)
      const all = (c.meds ?? []).map((m) => ({ m, s: this._medStatus(m.id, m.time) })).filter((x) => !x.s.never);
      const warm = all.filter((x) => x.s.warm), soon = all.filter((x) => x.s.soon), quiet = all.filter((x) => x.s.quiet), done = all.filter((x) => x.s.given);
      const open = () => { this._sheet = 'meds'; };
      // a shared wall: the chip says how many, never who (names are inside the sheet). "Later" in the sheet puts it away for half an hour.
      const away = Date.now() < this._medLater;
      if (warm.length && !away) {
        const word = warm.some((x) => x.s.late) ? 'overdue' : 'due';
        chips.push([2, html`<button class="cap tap" data-warm data-kind="med" data-p="2" aria-label=${`Medicine: ${warm.length} ${word}`} @click=${open}>${art('pill', 22)}<span style="white-space:nowrap">${warm.length} ${word}</span></button>`]);
      } else if (soon.length && !away) {
        chips.push([2, html`<button class="cap tap" data-kind="med" data-p="2" aria-label=${`Medicine: ${soon.length} due`} @click=${open}>${art('pill', 22)}<span style="white-space:nowrap">${soon.length} due</span></button>`]);
      } else if (quiet.length && !away) {
        const part = medPart(hm(quiet[0].m.time)), what = `${quiet.length === 1 ? `${part} dose` : `${quiet.length} ${part.toLowerCase()} doses`} not recorded`;
        // two short lines rather than one long one: the header is the tightest row on the panel
        chips.push([3.5, html`<button class="cap tap" data-kind="med" data-quiet data-p="3" aria-label=${`Medicine: ${what}: check before giving`} @click=${open}>${art('pill', 22)}<span class="mq"><b>${what}</b><span>Check before giving</span></span></button>`]);
      }
      else if (!warm.length && !soon.length && !quiet.length && done.length && this._now.getHours() < 12) chips.push([5, html`<button class="cap tap ok" data-kind="med" data-p="5" aria-label=${`Medication given${done.length === 1 ? ` at ${fmtTime(done[0].s.given!)}` : `: ${done.length}`}`} @click=${open}>${art('pill', 22)}${icon('check', 18)}<span>${done.length === 1 ? fmtTime(done[0].s.given!) : `${done.length} given`}</span></button>`]);
    }
    // a child tapped "Chat with a parent" and the phones could not be reached (the old way): shown to the parents on the shared pages (never on a child's page, never an older child's), until one of them taps it away
    if (this._page !== 'kid') for (const n of this._wantsChat) chips.push([1.5, html`<button class="cap tap" data-kind="chat" data-p="1" aria-label=${`${n} would like a chat. Tap to dismiss`} @click=${() => { this._wantsChat = this._wantsChat.filter((x) => x !== n); }}>${icon('ask', 20)}<span>${n} would like a chat</span></button>`]);
    const bn = this._bins(this._now);
    if (bn && sameDay(bn.night, this._now) && bn.bins.length) { const p = this._now.getHours() >= 16 ? 3.2 : 5; chips.push([p, html`<span class="cap" data-kind="bin" data-p=${p < 4 ? 3 : 5} role="img" aria-label=${`Bin night: ${bn.bins.join(' and ')} bins go out tonight`}>${icon('bin', 20)}<span>Bins tonight</span>${this._binDots(bn.bins)}<span>${bn.bins.join(' + ')}</span></span>`]); }
    const now = Date.now();
    // (batch 29, R-049) the morning board's header leaves out the next event: its own clock is the one countdown there
    const next = this._page === 'morning' ? undefined : this._soon.find((e) => !e.allDay && e.start.getTime() > now && e.start.getTime() - now < 12 * 3_600_000 && !this._private(e));
    if (next) {
      const mins = Math.round((next.start.getTime() - now) / 60000);
      // (batch 26, R-062's header line) under a minute it is "now", never "in 0 min"
      const when = next.start.getTime() - now < 60_000 ? 'now' : mins < 60 ? `in ${mins} min` : `${sameDay(next.start, new Date()) ? '' : 'Tomorrow '}${fmtTime(next.start)}`;
      chips.push([3, html`<button class="cap evcap tap" data-kind="next" data-p="3" aria-label=${`Next: ${this._evName(next, next.start)}`} @click=${() => this._openEvent(next, next.start)}>${this._chip(next.who, next.colour)}<span class="ell">${next.title}</span><span style="white-space:nowrap">· ${when}</span></button>`]);
    }
    const m = this._np()?.show;
    if (m?.state === 'playing' && !isTvSound(m) && this._page !== 'music' && this._page !== 'planner') chips.push([6, html`<button class="cap tap" data-kind="music" data-p="6" aria-label=${`Playing: ${m.attributes.media_title ?? 'music'}. Open Music`} @click=${() => { this._page = 'music'; }}>${icon('music', 20)}<span class="ell">${m.attributes.media_title ?? 'Playing'}</span></button>`]);
    // the header says two things at most, the first two in the one order; _fitHeader then takes out whole chips that do not fit the row
    // a school morning's leaving clock comes first and is never one of the two: the timer and a dose keep their places beside it (0.38.49)
    { const hc = this._page !== 'planner' || getShape() === 'phone' ? this._holChip() : null; if (hc) chips.push([2.6, hc]); }
    const go = this._leaveChip();
    const top = chips.sort((x, y) => x[0] - y[0]).slice(0, 2);
    // (batch 30b) beside a practice chip the kitchen timer's chip carries its word ("Kitchen 5:04"): two countdowns, told apart. Not on a
    // phone, whose header has no room to spare
    // (batch 29, R-049) wherever a practice chip can show: while any child's practice runs, whether or not its chip made the two
    const word = !!tc && !!pc && getShape() !== 'phone';
    return html`<div class="capsule" aria-live="polite">${go ?? nothing}${top.map((x) => (word && x[1] === tc ? this._timerChip(left!, true) : x[1]))}${this._festChip()}</div>`;
  }
  /** The kitchen timer's chip: red and breathing in its last minute. */
  private _timerChip(left: number, word = false): TemplateResult {
    const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000), hot = left < 60000;
    // (batch 30b, N4) its last minute's ring is news the panel raises by itself: it runs on an untouched panel too
    return html`<button class="cap tap ${hot ? 'hot' : ''}" style=${hot ? LIVE : ''} data-kind="timer" data-p="1" aria-label="Kitchen timer, ${mm} minutes ${ss} seconds left" @click=${() => { this._sheet = 'timer'; }}>${art('stopwatch', 24)}${word ? html`<span>Kitchen</span>` : nothing}<b>${mm}:${String(ss).padStart(2, '0')}</b></button>`;
  }
  /** (batch 30b, R-055) The children's timers running now, the soonest first: practice timers only, or (`all`) "Start with me" and a song
   *  job's too. One a child. `grace`: a timer up to that long past its end (waiting for Home Assistant to end it) still counts. A timer past
   *  that is not running, so nothing kept holds for good (one left from yesterday is long past its end). */
  private _timers(all = false, grace = 0): { k: KidConfig; p: Practice }[] {
    const t = Date.now();
    return (this._config?.kids ?? []).map((k) => ({ k, p: keptTimer(kidEntities(k).slug) }))
      .filter((x): x is { k: KidConfig; p: Practice } => !!x.p && x.p.end > t - grace && (all || (!x.p.wedge && !x.p.song)))
      .sort((a, b) => a.p.end - b.p.end);
  }
  /** the practice chip was drawn on the last render: the tick keeps the header counting until it has gone (no "0:00" left standing) */
  private _pShown = false;
  /** (batch 30b, R-055) A running practice timer's chip: the child's face and his countdown (the sooner of two). It takes a rank, below the
   *  leaving clock, the kitchen timer and the amber medicine chip, and gives way when two higher chips show (the two-chip rule): his own
   *  page still draws it. "Start with me" takes none: two minutes, and its end is heard and shown. A tap opens his page. */
  private _practiceChip(): TemplateResult | null {
    const x = this._timers()[0]; this._pShown = !!x; if (!x) return null;
    const { k, p } = x, left = Math.max(0, p.end - Date.now()), mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
    const slug = kidEntities(k).slug, raw = this.hass?.states[kidEntities(k).avatar]?.state, look = raw || k.look ? decodeLook(raw, k.look ? decodeLook(k.look) : {}) : null;
    const i = (this._config.kids ?? []).indexOf(k);
    return html`<button class="cap tap" data-kind="practice" data-p="2" data-slug=${slug} aria-label=${`${k.name}’s practice, ${mm} minute${mm === 1 ? '' : 's'} ${ss} second${ss === 1 ? '' : 's'} left. Open ${k.name}’s page`} @click=${() => { sfx('nav'); this._kid = i; this._page = 'kid'; }}>
      <span aria-hidden="true" style="width:32px;height:32px;margin-left:-8px;flex-shrink:0;border-radius:50%;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;font-weight:var(--w-heavy, 800);background:${look ? slotVar(k.colour) : 'transparent'}">${look ? renderAvatar(look, { size: 32, crop: 'head', still: true, label: k.name, age: k.age, ring: slotVar(k.colour) }) : this._chip(k.name, k.colour)}</span><b aria-hidden="true">${mm}:${String(ss).padStart(2, '0')}</b></button>`;
  }
  /** The warnings sensor (weather.ts finds it as the Weather page does); looked for again at most once a minute while there is none. */
  private _warnIdV = ''; private _warnIdAt = 0; private _warnIdFor?: object;
  private _warnId(): string {
    const c = this._config;
    if (!c?.weather || c.weather_page === false || !this.hass) return '';
    if (this._warnIdFor !== c || (!this._warnIdV && Date.now() - this._warnIdAt > 60_000)) { this._warnIdFor = c; this._warnIdAt = Date.now(); this._warnIdV = warnSensor(this.hass, c.weather, c.weather_page); }
    return this._warnIdV;
  }
  /** The Bureau warning in force now, if any: its short title (the first, when there are several). */
  private _warning(): string {
    const w = activeWarnings(this.hass, this._warnId())[0];
    return w ? (w.short_title ?? w.title ?? 'Weather warning') : '';
  }

  /** On a child's page: the kitchen timer while it runs (second review, item 3: it outranks the next event), then only his own next event.
   *  (batch 29, R-049) The shared rule: the leaving clock, then at most two by rank (the kitchen timer 1, the holiday 2.6, his next event 3).
   *  The kitchen timer says whose it is ("Kitchen 5:04"), so it is not read as his own practice timer (not on a phone: no room). */
  private _kidCapsule(k: KidConfig): TemplateResult {
    const line = this._houseLine(); if (line) return line;
    const now = Date.now(), ranked: [number, TemplateResult][] = [], left = this._timerLeft();
    const go = this._leaveChip();
    if (left !== null) ranked.push([1, this._timerChip(left, getShape() !== 'phone')]);
    { const hc = this._holChip(); if (hc) ranked.push([2.6, hc]); }
    const next = this._soon.find((e) => !e.allDay && e.start.getTime() > now && e.start.getTime() - now < 12 * 3_600_000 && !this._private(e) && (e.who === k.name || namesKid(e.title, k.name)));
    if (next) {
      const mins = Math.round((next.start.getTime() - now) / 60000);
      // (batch 26, R-062's header line) under a minute it is "now", never "in 0 min"
      const when = next.start.getTime() - now < 60_000 ? 'now' : mins < 60 ? `in ${mins} min` : `${sameDay(next.start, new Date()) ? '' : 'Tomorrow '}${fmtTime(next.start)}`;
      ranked.push([3, html`<button class="cap evcap tap" data-kind="next" data-p="3" aria-label=${`Next: ${this._evName(next, next.start)}`} @click=${() => this._openEvent(next, next.start)}>${this._chip(k.name, k.colour)}<span class="ell">Next: ${next.title}</span><span style="white-space:nowrap">· ${when}</span></button>`]);
    }
    const chips = ranked.sort((x, y) => x[0] - y[0]).slice(0, 2).map((x) => x[1]);
    return html`<div class="capsule" aria-live="polite">${go ?? nothing}${chips}${this._festChip()}</div>`;
  }
  /**
   * (3 Dec, the owner: "If it's the morning, the 'time until we leave' graphic should be visible somewhere on every screen") on a school
   * morning, every page but the morning board (which has the big one) carries the same leaving clock, small, first in the header's row:
   * the look's own timer face emptying towards the next time anyone leaves, the minutes, and the time. A tap opens the morning board.
   * It goes five minutes after the last child has left.
   */
  private _leaveChip(): TemplateResult | null {
    const c = this._config, now = this._now;
    if (this._page === 'morning' || !this._morningWindow(now) || !c.kids?.length) return null;
    const lv = nextLeave(c.kids, this._soon, now, c.morning?.leave_by ?? '08:15', c.morning?.travel ?? 15, c.private ?? []);
    // (batch 26, R-041) on a child's own page the clock is his: it counts to his own leaving time and turns red only at it. On a shared page it
    // names who it is for, unless that is everyone ("Riley: 19 min", "Riley & Charlie: 14 min"; two long names give both faces and no names)
    const kid = this._kidOn, own = kid ? lv.legs.find((l) => l.k === kid) : undefined;
    const at0 = own ? own.at : lv.next?.at, left = own ? own.at - minsNow(now) : lv.left;
    if (at0 === undefined || left <= -5) return null;
    const group = own ? [] : lv.all ? [] : lv.first.map((l) => l.k), long = group.length > 1 && group.map((k) => k.name).join(' & ').length > 20;
    const at = fmtTime(new Date(new Date(now).setHours(Math.floor(at0 / 60), at0 % 60, 0, 0)));
    const tag = group.length && !long ? `${group.map((k) => k.name).join(' & ')}: ` : '';
    const words = left > 0 ? `${tag}${left} min` : `Time to go${group.length && !long ? `, ${andNames(group.map((k) => k.name))}` : ''}!`;
    const faces = long ? html`<span class="lvf" aria-hidden="true" style="display:inline-flex;gap:2px;line-height:0">${group.map((k) => this._faceOf(k.name, kidEntities(k).slug, 26))}</span>` : nothing;
    const whom = own ? 'you leave' : lv.all ? 'everyone leaves' : `${andNames(group.map((k) => k.name))} ${group.length > 1 ? 'leave' : 'leaves'}`;
    // (batch 26) the red pulses three times and holds still: once a red spell, not again on a minute's redraw or on coming back to the page
    // (`--loops` is what every pulse's count reads; calm mode leaves it at 0, so nothing moves there)
    // (the spell is one leaving time on one day, whichever page shows it; measured on the clock itself, as `_now` moves only every 15 s)
    const hot = left <= 0, spell = `${now.toDateString()} ${at0}`, t = Date.now();
    if (hot && !this._leaveSpells.has(spell)) { this._leaveSpells.clear(); this._leaveSpells.set(spell, t); }
    const fresh = hot && t - (this._leaveSpells.get(spell) ?? 0) < 6000;
    const style = hot ? `${LIVE};--loops:${fresh && !this._calmNow ? 3 : 0}` : '';
    return html`<button class="cap tap leavecap ${hot ? 'hot' : ''}" style=${style} data-kind="leave" data-p="0" aria-label=${left > 0 ? `Time to leave: ${left} minute${left === 1 ? '' : 's'} until ${whom} at ${at}. Open the morning board` : `${own || lv.all || !group.length ? 'Time to go' : `Time to go, ${andNames(group.map((k) => k.name))}`}. Open the morning board`} @click=${() => { this._page = 'morning'; }}>
      <span class="lface" aria-hidden="true">${lookArt(this._lk, 'timer', { frac: left > 0 ? Math.min(1, left / 60) : 0, size: 34 })}</span>${faces}<b style="white-space:nowrap">${words}</b>${left > 0 ? html`<span class="muted" style="white-space:nowrap">· leave ${at}</span>` : nothing}</button>`;
  }
  /** (batch 26) when each red spell of the leaving clock began, so it pulses once a spell */
  private _leaveSpells = new Map<string, number>();

  private _header(): TemplateResult {
    const c = this._config, h = this.hass, now = this._now, clk = fmtClock(now);
    const w = c.weather ? h?.states[c.weather] : undefined;
    const temp = w?.attributes.temperature;
    const kid = this._kidOn, night = !this._sunUp();
    // after dark the day's UV and top are past: leave them out (the moon is already drawn)
    const wx = night ? { ...this._wx, uv: undefined, max: undefined } : this._wx;
    // who-is-home only knows about people Home Assistant tracks
    const tracked = (c.people ?? []).filter((p) => p.entity);
    // a Bureau warning in force takes the weather chip (second review, item 3): its words in place of the sky, no UV or Hot badge
    const warn = w && !kid ? this._warning() : '';
    return html`
      <header>
        <div class="clock" @pointerdown=${(e: PointerEvent) => this._wallDown(e)} @pointermove=${(e: PointerEvent) => this._wallMove(e)} @pointerup=${() => this._wallUp()} @pointercancel=${() => this._wallUp()} @pointerleave=${() => this._wallUp()}>
          ${lookArt(this._lk, 'clock', { now, arcs: this._arcs(this._eventsOn(now, this._soon)) })}
          <span style="font-size:var(--fs-3);font-weight:var(--w-semi, 600)" class="muted greet">${this._fest?.greet ?? greeting(now)}${kid ? `, ${kid.name}` : c.family_name ? `, ${c.family_name}` : ''}</span>
          <span style="display:flex;align-items:baseline;gap:10px"><span class="display hm">${clk.hm}</span><span class="muted" style="font-size:var(--fs-3);font-weight:var(--w-semi, 600)">${clk.ampm} · ${fmtShortDate(now)}</span></span>
        </div>
        ${kid ? this._kidCapsule(kid) : this._capsule()}
        <div class="right" @click=${this._btnJust}>
          ${w && !kid ? html`
            ${warn ? html`<button class="glass weather tap" data-warn aria-label=${`Weather warning: ${warn}. Open Weather`} @click=${() => { if (c.weather_page !== false) this._page = 'weather'; }}>
              <span class="wwi" aria-hidden="true">${icon('alert', 30)}</span>
              <span style="display:flex;flex-direction:column;line-height:1.15;min-width:0">
                <b class="wwt">${warn}</b>
                <span class="muted wsub" style="font-size:var(--fs-1);font-weight:var(--w-semi, 600)">${temp !== undefined ? `${Math.round(temp)}° · ` : ''}${night && w.state === 'sunny' ? 'Clear' : COND[w.state] ?? w.state}</span>
              </span>
            </button>` : html`
            <button class="glass weather tap" aria-label="Weather" @click=${() => { if (c.weather_page !== false) this._page = 'weather'; }}>
              ${art('cloud', 34, this._artData(false))}
              <span style="display:flex;flex-direction:column;line-height:1.15">
                <span style="font-weight:var(--w-bold, 700);font-size:var(--fs-4)">${temp !== undefined ? `${Math.round(temp)}°` : '–'}${wx.max !== undefined ? html`<span class="muted wtop" style="font-size:var(--fs-1);font-weight:var(--w-semi, 600)"> · top ${Math.round(wx.max)}°</span>` : nothing}</span>
                <span class="muted wsub" style="font-size:var(--fs-1);font-weight:var(--w-semi, 600)">${night && w.state === 'sunny' ? 'Clear' : COND[w.state] ?? (['unavailable', 'unknown', ''].includes(w.state) ? 'No weather' : w.state)}${wx.rain ? ` · ${wx.rain} mm` : ''}</span>
              </span>
              ${lookArt(this._lk, 'wx', { wx: { state: w.state, uv: wx.uv, rain: wx.rain, max: wx.max } })}
              ${(wx.uv ?? 0) >= 3 ? html`<span class="badge" title="UV ${wx.uv}">${art('uv', 17)}UV ${Math.round(wx.uv!)}</span>` : nothing}
              ${(wx.max ?? 0) >= 35 ? html`<span class="badge hot">${icon('thermo', 14)}Hot</span>` : nothing}
            </button>`}` : nothing}
          ${c.parent_pin && this._lockMins > 0 && !ownDevice() ? html`<button class="glass tap round hb" data-act="lock" aria-label=${`Unlocked for parents, ${this._lockMins} minute${this._lockMins === 1 ? '' : 's'} left. Lock now`} @click=${() => { lockNow(); pinForget(); this._say('Locked. The PIN is needed again.'); }}>${art('unlock', 26)}<span class="rl" aria-hidden="true">${this._lockMins} min</span></button>` : nothing /* a parent's unlock, 0.38.32: a tap locks again, and (batch 53, N15) ends Settings' own minute too */}
          ${c.parent_pin && ownDevice() ? html`<button class="glass tap round hb own" data-act="own-pin" aria-label="No PIN on this screen. Tap to change." aria-haspopup="dialog" @click=${(e: Event) => { (e.currentTarget as HTMLElement).focus({ preventScroll: true }); this._sheet = 'own'; }}>${art('unlock', 22)}</button>` : nothing /* (batch 53, R-014) a screen marked a parent's own says so: the only sign of a setting that switches the PIN off. The window's padlock never shows here */}
          ${this._waiting.length && !this._kidOn ? html`<button class="glass tap round hb" data-act="bell" aria-haspopup="dialog" aria-label=${`${this._waiting.length} waiting for a parent`} @click=${() => this._openWaiting()}>${art('bell', 26)}<span class="rl" aria-hidden="true">${this._waiting.length} waiting</span></button>` : nothing}
          ${c.chat?.agent && !this._morningHold(this._now) && !(this._kidOn && askByChild(c.kids) && askFor(this._kidOn).mode === 'off') ? html`<button class="glass tap round hb" data-act="ask" aria-label="Ask a question" @click=${() => this._openChat()}>${art('ask', 24)}<span class="rl" aria-hidden="true">Ask</span></button>` : nothing}
          ${kid ? html`<button class="glass tap round hb" data-act="looks" aria-label=${`${kid.name}’s settings`} @click=${() => this._openLooks()}>${icon('cog')}<span class="rl" aria-hidden="true">Settings</span></button>`
            : html`<button class="glass tap round hb" data-act="more" aria-label="More: looks, ${c.meds?.length || c.med_log ? 'medicine, ' : ''}house info, night${tracked.length && this._whoShown() ? ' and who is home' : ''}" aria-haspopup="dialog" @click=${() => { this._sheet = 'more'; }}>${art('more', 26)}<span class="rl" aria-hidden="true">More</span></button>`}
        </div>
      </header>`;
  }

  private _planner(): TemplateResult {
    const v = this._view, [a, b] = this._range();
    const head = v === 'week' ? ['This week', fmtRange(a, addDays(b, -1))] : v === 'day' ? [sameDay(a, new Date()) ? 'Today' : fmtDow(a), fmtLongDate(a)] : [this._anchor.toLocaleDateString('en-AU', { month: 'long' }), String(this._anchor.getFullYear())];
    if (v === 'week' && this._span < 7) head[0] = sameDay(a, new Date()) ? `Next ${this._span} days` : `${this._span} days`;
    else if (v === 'week' && !sameDay(startOfWeek(new Date()), a)) head[0] = 'Week of';
    const cals = this._config.calendars ?? [];
    return html`
      <section class="glass planner" aria-label="Family planner">
        <div class="bar">
          <div style="display:flex;flex-direction:column;line-height:1.15;min-width:190px">
            <h1 class="t-title">${head[0]}</h1>
            <span class="muted" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">${head[1]}</span>
          </div>
          <button class="round tap" aria-label="Previous" @click=${() => this._shift(-1)}>${icon('left', 20)}</button>
          <button class="round tap" aria-label="Next" @click=${() => this._shift(1)}>${icon('right', 20)}</button>
          <button class="pill tap" @click=${() => { this._anchor = new Date(); }}>Today</button>
          ${cals.length ? html`<button class="tap lead" data-act="add" @click=${() => { this._editEv = null; this._sheet = 'add'; }}>${icon('plus', 22)}Add</button>` : nothing}
          <span style="flex:1"></span>
          <div class="seg" role="group" aria-label="View">
            ${(['day', 'week', 'month'] as View[]).map((x) => html`<button class="tap" aria-pressed=${String(v === x)} @click=${() => { this._view = x; }}>${x[0].toUpperCase() + x.slice(1)}</button>`)}
          </div>
        </div>
        ${this._festBan()}
        ${cals.length ? html`<div class="legend">${cals.map((c) => { const n = c.name ?? this.hass?.states[c.entity]?.attributes.friendly_name ?? c.entity; return html`<span style="display:flex;align-items:center;gap:6px">${this._chip(n, c.colour)}${n}</span>`; })}${this._calNote()}</div>` : nothing}
        ${!cals.length ? html`<div class="empty"><span style="color:var(--accent)">${icon('calendar', 40)}</span><h2 class="t-sub">Connect your calendars</h2><span>Add Google Calendar in Home Assistant, then list the calendars in this card's settings.</span></div>`
          // a load that failed is not an empty week: say so, and offer to try again
          : this._calError ? html`<div class="empty calfail" role="alert"><span class="pic">${icon('calendar', 44)}</span><h2 class="t-sub">Can’t reach the calendars.</h2>
            <button class="pill tap" style="height:52px;padding:0 24px;font-size:var(--fs-3)" @click=${() => { this._fetchedKey = ''; this._refresh(); void this._loadSoon(); }}>Try again</button></div>`
          : v === 'week' ? this._week(a) : v === 'day' ? this._day(a) : this._month()}
      </section>`;
  }

  /** The planner's quiet word on how fresh the calendars are, or the plain warning when one has stopped answering. No warning at night: nobody can act on it then. */
  private _calNote(): TemplateResult | typeof nothing {
    const cals = this._config.calendars ?? [];
    if (!cals.length || this._calError || !houseUp()) return nothing;
    const h = calHealth(this.hass, cals, this._calSeen, this._calSince, Date.now(), this._config.health?.calendar_minutes ?? 30), warn = this._isNight() ? '' : calWarning(h);
    if (warn) return html`<span class="calnote" data-warn role="status">${icon('alert', 18)}<span>${warn}</span><button class="pill tap" data-act="cal-retry" @click=${() => { this._fetchedKey = ''; this._refresh(); void this._loadSoon(); }}>Try again</button></span>`;
    // (batch 8, R-114) it takes a tap: its hit area is 44 px high, by padding that the negative margin gives back, so the words stay as they are
    // (batch 9, R-068) a calendar the last read missed is named, with the time of the oldest reading on screen (its kept rows), never "just now"
    if (this._calMissed.length) { const at = this._calKept || this._calFull, who = this._calMissed.length < 2 ? this._calMissed[0] : `${this._calMissed.slice(0, -1).join(', ')} and ${this._calMissed[this._calMissed.length - 1]}`;
      return html`<span class="calnote" data-act="cal-age" style="padding-block:12.5px;margin-block:-12.5px;min-height:44px;box-sizing:border-box">${at ? `Updated ${sameDay(new Date(at), new Date()) ? fmtTime(new Date(at)) : `${fmtDow(new Date(at))} ${fmtTime(new Date(at))}`} · ` : ''}${who} calendar${this._calMissed.length > 1 ? 's' : ''} not read</span>`; }
    return h.age === null ? nothing : html`<span class="calnote" data-act="cal-age" style="padding-block:12.5px;margin-block:-12.5px;min-height:44px;box-sizing:border-box">Updated ${agoWords(h.age)}</span>`;
  }
  private _wifiAsk(): void {
    // (batch 44) the strict pad: an ordinary pad here would open five minutes of parent controls as the parents walk out
    this._pinAsk = { reason: 'Show the Wi-Fi password?', sheet: 'sitter', strict: true, run: () => { this._wifiUntil = Date.now() + 120_000; window.setTimeout(() => { if (this._wifiUntil && Date.now() >= this._wifiUntil) this._wifiUntil = 0; }, 120_200); } };
  }

  private _arcs(evs: CalEvent[]): DialArc[] {
    return evs.filter((e) => !this._private(e)).map((e) => ({ start: e.start, end: e.end, allDay: e.allDay, colour: slotVar(e.colour) }));
  }

  /** 'past' once an event has finished today, 'next' for the next thing coming up. */
  private _evState(e: CalEvent): string {
    const now = Date.now();
    if (!e.allDay && e.end.getTime() < now) return 'past';
    const next = this._soon.find((x) => !x.allDay && x.start.getTime() > now && x.start.getTime() - now < 12 * 3_600_000 && !this._private(x));
    return next && next.title === e.title && next.start.getTime() === e.start.getTime() ? 'next' : '';
  }

  private _evCard(e: CalEvent, d: Date): TemplateResult {
    const when = whenOn(e, d).label;
    // (batch 10, R-020) on a parent's own screen the padlock opens the event; on a shared one it is the padlock and its time, and nothing more
    if (this._private(e)) return ownDevice() ? html`<button class="ev priv tap" aria-label=${`Private event${e.allDay ? '' : ` at ${when}`}. Open it`} @click=${() => this._openEvent(e, d)}><span class="t">${e.allDay ? '' : when}</span>${art('lock', 18)}</button>`
      : html`<div class="ev priv" role="img" aria-label="Private reminder"><span class="t">${e.allDay ? '' : when}</span>${art('lock', 18)}</div>`;
    return html`<button class="ev tap ${this._evState(e)}" style="--c:${slotVar(e.colour)}" aria-label=${this._evName(e, d)} @click=${() => this._openEvent(e, d)}>
      <span class="t">${when}</span>
      <span class="n content">${e.title.replace(/(\S)-(\S)/g, '$1\u2011$2')}</span>
      <span class="w">${e.who}</span>
      ${e.location ? html`<span class="loc">${icon('pin', 14)}<span class="ell">${e.location}</span></span>` : nothing}
    </button>`;
  }

  private _week(a: Date): TemplateResult {
    const today = new Date();
    const days = Array.from({ length: this._span }, (_, i) => addDays(a, i));
    // nobody has touched the panel for a minute: today takes more of the week and the other days step back, for a glance from across the room
    const rest = this._idle && days.some((d) => sameDay(d, today)) && !this._sheet;
    const cols = days.map((d) => (sameDay(d, today) ? (rest ? '2.3fr' : '1.4fr') : '1fr')).join(' ');
    const none = this._evKey === this._fetchedKey && !this._events.length;
    return html`<div class="weekwrap"><div class="week" ?data-rest=${rest} style="grid-template-columns:${cols}">
      ${days.map((d) => {
        const evs = this._eventsOn(d), isToday = sameDay(d, today);
        const pub = evs.filter((e) => !this._private(e)), priv = evs.filter((e) => this._private(e));
        const key = ymd(d), clip = this._clip[key], hidden = clip ? clip.e + clip.m : 0, bn = this._bins(d), binNight = !!bn && sameDay(bn.night, d) && bn.bins.length > 0;
        // (0.38.56) a day of a family holiday wears its theme: the scene on the column's floor, a strip under the date, and the trip itself in the strip rather than as a card each day
        // (0.39.5: a festive day with no strip of its own, the holiday days from the 27th to the 30th, is an ordinary column)
        const hol = holOn(this._hols, d), fest0 = this._config.party === false ? null : festOn(d), fest = fest0?.strip ? fest0 : null, shown = hol ? pub.filter((e) => !this._isHolEvent(e, hol)) : pub;
        return html`<div class="col ${isToday ? 'today' : ''} ${hol || fest ? 'holi' : ''}" data-fest=${fest?.id ?? nothing} style=${hol ? this._holVars(hol) : fest ? `--h1:${fest.c1};--h2:${fest.c2};--hink:${fest.ink}` : ''}>
          ${hol ? html`<div class="holfloor" aria-hidden="true">${holScene(hol.theme, 'col', holNow(hol, d).day - 1)}</div>` : fest ? html`<div class="holfloor" aria-hidden="true">${festFloor(fest)}</div>` : nothing}
          <div class="dayhead"><span class="muted" style="font-size:var(--fs-2);font-weight:var(--w-bold, 700)">${fmtDow(d)}</span><span class="num">${d.getDate()}</span>${lookArt(this._lk, 'day', { now: d, arcs: this._arcs(pub) })}${priv.length ? (ownDevice() ? html`<button class="pchip tap" aria-label=${`Private event${priv.length > 1 ? 's' : ''}. Open the day`} title="Private" @click=${() => { this._anchor = d; this._view = 'day'; }}>${art('lock', 17)}</button>` : html`<span class="pchip" role="img" aria-label="Private reminder" title="Private reminder">${art('lock', 17)}</span>`) : nothing}${binNight ? html`<span class="binmk" data-act="bin-night" role="img" aria-label=${`Bin night: the ${bn!.bins.join(' and ')} bin${bn!.bins.length > 1 ? 's go' : ' goes'} out`} title="Bin night">${icon('bin', 16)}${this._binDots(bn!.bins)}</span>` : nothing}</div>
          ${hol ? this._holStrip(hol, d) : nothing}${fest ? this._festStrip(fest, isToday) : nothing}
          <div class="evs" data-day=${key}>${shown.map((e) => this._evCard(e, d))}${!shown.length && !hol && !none && startOfDay(d) >= startOfDay(today) ? html`<span class="freeday muted" style="display:block;text-align:center;padding:14px 4px;font-size:var(--fs-2);font-weight:var(--w-semi, 600);opacity:.75">Nothing on</span>` : nothing /* (28 Nov) an empty day to come says so, rather than reading as not loaded */}</div>
          ${hidden ? (() => { // (batch 8, R-067) the pill says what it hides: "2 earlier" when that is over, "+2 more" when it is still to come, both when both; a day gone by keeps "+N more"
            const gone = startOfDay(d) < startOfDay(today), words = gone || !clip!.e ? `+${hidden} more` : clip!.m ? `${clip!.e} earlier · +${clip!.m} more` : `${clip!.e} earlier`;
            const say = gone || !clip!.e ? `${hidden} more` : clip!.m ? `${clip!.e} earlier and ${clip!.m} more` : `${clip!.e} earlier`;
            return html`<button class="more tap" aria-label="${say} on ${fmtLongDate(d)}. Open the day" @click=${() => { this._anchor = d; this._view = 'day'; }}><span class="mpill">${words}${icon('right', 16)}</span></button>`; })() : nothing}
        </div>`;
      })}
    </div>${none ? html`<div class="quiet"><span>${this._span < 7 ? 'Nothing planned' : 'Nothing planned this week'}</span></div>` : nothing}</div>`;
  }

  private _day(a: Date): TemplateResult {
    const dh = holOn(this._hols, a), evs = this._eventsOn(a).filter((e) => !dh || !this._isHolEvent(e, dh)), today = sameDay(a, new Date());
    const list = html`<div class="daylist scrolly" data-fits @scroll=${scrollCue}>
      ${dh ? this._holBanner(dh, a) : nothing}
      ${evs.length ? evs.map((e) => this._private(e) ? (ownDevice() ? html`<button class="dayrow tap priv" aria-label=${`Private event, ${whenOn(e, a).label}. Open it`} @click=${() => this._openEvent(e, a)}><span style="width:90px;font-size:var(--fs-3);font-weight:var(--w-semi, 600)" class="muted">${whenOn(e, a).label}</span><span class="muted" style="font-size:var(--fs-3);display:inline-flex;align-items:center;gap:8px">${art('lock', 20)}Private</span></button>` : html`<div class="dayrow priv"><span style="width:90px;font-size:var(--fs-3);font-weight:var(--w-semi, 600)" class="muted">${whenOn(e, a).label}</span><span class="muted" style="font-size:var(--fs-3);display:inline-flex;align-items:center;gap:8px">${art('lock', 20)}Private</span></div>`) : html`
        <button class="dayrow tap ${this._evState(e)}" style="--c:${slotVar(e.colour)}" aria-label=${this._evName(e, a)} @click=${() => this._openEvent(e, a)}>
          <span style="width:90px;font-size:var(--fs-3);font-weight:var(--w-bold, 700)" class="muted dwhen">${whenOn(e, a).label}</span>
          <span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px"><span class="content" style="font-size:var(--fs-4);font-weight:var(--w-bold, 700)">${e.title}</span>
          <span class="muted evwho" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600);display:flex;align-items:center;gap:6px">${this._chip(e.who, e.colour, true)}${e.who}</span>
          ${e.location ? html`<span class="muted loc">${icon('pin', 16)}<span class="ell">${e.location}</span></span>` : nothing}</span>
        </button>`) : this._evKey !== this._fetchedKey ? nothing : html`<div class="empty freeday"><span class="pic">${FREE_DAY}</span><h2 class="t-sub">Nothing on.</h2><span style="font-size:var(--fs-3)">A free day!</span></div>`}
    </div>`;
    // a look may picture the whole day (a clock, a strip…); the list then sits beside it
    const pic = lookArt(this._lk, 'dayview', { arcs: this._arcs(evs), now: today ? this._now : undefined, size: 340 });
    return pic === nothing ? list : html`<div class="dayview"><div class="dayart">${pic}</div>${list}</div>`;
  }

  private _month(): TemplateResult {
    const s = startOfMonthGrid(this._anchor), m = this._anchor.getMonth(), today = new Date();
    return html`<div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:6px">
      <div class="mhead">${Array.from({ length: 7 }, (_, i) => html`<span>${fmtDow(addDays(s, i))}</span>`)}</div>
      <div class="month">
        ${Array.from({ length: 42 }, (_, i) => addDays(s, i)).map((d) => {
          // (batch 10, R-020) a day with a private event shows a padlock and counts it, and is never "nothing on"
          const all = this._eventsOn(d), evs = all.filter((e) => !this._private(e)), np = all.length - evs.length, isToday = sameDay(d, today);
          const hol = holOn(this._hols, d), fest = this._config.party === false ? null : festOn(d);
          return html`<button class="cell tap ${d.getMonth() !== m ? 'out' : ''} ${isToday ? 'today' : ''} ${hol || fest ? 'holi' : ''}" style="text-align:left;${hol ? this._holVars(hol) : fest ? `--h1:${fest.c1};--h2:${fest.c2}` : ''}" aria-label="${fmtLongDate(d)}${isToday ? ', today' : ''}, ${all.length ? `${all.length} event${all.length > 1 ? 's' : ''}${np ? `, ${np === all.length ? (np > 1 ? 'all private' : 'private') : `${np} private`}` : ''}` : 'nothing on'}" @click=${(e: Event) => { const line = (e.target as Element).closest?.('.mev[data-i]'), hit = line ? evs[Number(line.getAttribute('data-i'))] : undefined; if (hit) this._openEvent(hit, d); else { this._anchor = d; this._view = 'day'; } }}>
            <span class="mtop"><span>${d.getDate()}</span>${hol ? html`<span class="mhol" aria-hidden="true">${themeOf(hol.theme).emoji}</span>` : nothing}${fest ? html`<span class="mhol" aria-hidden="true">${fest.emoji}</span>` : nothing}${np ? html`<span class="mlock" aria-hidden="true" style="display:inline-flex;align-items:center;margin-left:auto;margin-right:2px;color:var(--ink2)">${art('lock', 16)}</span>` : nothing}${evs.length > this._mLines ? html`<span class="mmore">+${evs.length - this._mLines}</span>` : nothing}</span>
            ${evs.slice(0, this._mLines).map((e, k) => html`<span class="mev ${k < this._mLines - Math.min(evs.length, this._mLines) ? 'two' : ''}" data-i=${k} title=${this._evName(e, d)}>${this._chip(e.who, e.colour, true)}<span class="ell">${e.title}</span></span>`)}
          </button>`;
        })}
      </div>
    </div>`;
  }

  private _aside(): TemplateResult {
    const c = this._config, np = this._np(), m = np?.show, out = !!np?.outside;
    const playing = m?.state === 'playing', title = m?.attributes.media_title ?? (out && fromPhone(m) ? PHONE_SAYS : undefined), skip = (bit: number): boolean => !out || can(m, bit);
    const left = this._timerLeft();
    const mm = left !== null ? Math.floor(left / 60000) : 0, ss = left !== null ? Math.floor((left % 60000) / 1000) : 0;
    const jar = num(this.hass, 'input_number.family_jar'), target = c.jar?.target ?? 120;
    const timerOk = !!this.hass?.states['timer.kitchen'], cut = Math.max(0, this._reminders.length - this._remShow);
    return html`<aside>
      ${this._holCard()}
      ${m && playing && isTvSound(m) ? html`<section class="glass card np tvsound" aria-label=${`TV sound, ${m.attributes.friendly_name ?? ''}`}>
        ${/* (batch 9, R-081) the TV's sound is not music: one plain line and its volume, no track buttons */ nothing}
        <div class="np-main" style="display:flex;align-items:center;gap:10px">${icon('tv', 22)}<span class="np-tv" style="font-size:var(--fs-2);font-weight:var(--w-bold, 700);line-height:1.2;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">TV · ${m.attributes.friendly_name ?? 'Speaker'}</span></div>
        <label class="ctl" style="gap:10px;min-height:44px">${icon('volume', 20)}<input type="range" class="np-vol" min="0" max="100" step="2" aria-label=${`Volume, ${m.attributes.friendly_name ?? 'TV sound'}`} .value=${String(Math.round(Number(m.attributes.volume_level ?? 0) * 100))} style="flex:1;min-width:0;height:44px;accent-color:var(--accent)" @change=${(e: Event) => { const v = Number((e.target as HTMLInputElement).value) / 100; void this._call('media_player', 'volume_set', { entity_id: c.music_player, volume_level: v }); }}></label>
      </section>` : m ? html`<section class="glass card np ${playing ? 'playing' : ''}" aria-label=${`${playing ? 'Now playing' : 'Music'}, ${m.attributes.friendly_name ?? ''}`}>
        <div class="np-main" style="display:flex;align-items:center;gap:10px">
          <div class="art" style=${m.attributes.entity_picture ? `--pic:url(${m.attributes.entity_picture})` : ''}></div>
          <div class="np-row" style="display:flex;flex-direction:column;gap:1px;min-width:0;flex:1">
            <span style="font-size:var(--fs-2);font-weight:var(--w-bold, 700);line-height:1.2;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere">${title ?? (m.state === 'off' ? 'Off' : 'Nothing playing')}</span>
            <span class="muted" ?data-outside=${out} style="font-size:var(--fs-1);line-height:1.25;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;overflow-wrap:anywhere">${[m.attributes.media_artist, out ? OUTSIDE : m.attributes.friendly_name].filter(Boolean).join(' · ')}</span>
          </div>
        </div>
        <div class="ctl">
          <button class="tap" aria-label="Previous track" ?disabled=${!skip(F_PREV)} @click=${() => this._media('media_previous_track')}>${solid('prev')}</button>
          <button class="tap round" style="width:48px;height:48px" aria-label=${playing ? 'Pause' : 'Play'} ?data-wait=${this._once.has(`media_play_pause ${c.music_player}`)} ?data-busy=${this._once.shown(`media_play_pause ${c.music_player}`)} aria-busy=${this._once.shown(`media_play_pause ${c.music_player}`) ? 'true' : nothing} @click=${() => this._media('media_play_pause')}>${solid(playing ? 'pause' : 'play', 20)}</button>
          <button class="tap" aria-label="Next track" ?disabled=${!skip(F_NEXT)} @click=${() => this._media('media_next_track')}>${solid('next')}</button>
        </div>
      </section>` : nothing}

      <section class="glass card tmr" aria-label="Kitchen timer">
        ${!timerOk ? html`<span class="label">Kitchen timer</span><span class="muted" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">Kitchen timer is not set up</span>` : html`
        <span class="label">Kitchen timer</span>
        <div class="timerrow ${left !== null ? 'on' : ''}" ?data-bump=${!!this._bump}>${lookArt(this._lk, 'timer', { frac: this._timerFrac(left) })}<button class="tap display tread" data-act="timer" aria-label=${left !== null ? `Kitchen timer, ${mm} minutes ${ss} seconds left. Open the timer` : 'Kitchen timer, not running. Open the timer'} @click=${() => { this._sheet = 'timer'; }}>${this._roll(left !== null ? `${mm}:${String(ss).padStart(2, '0')}` : '0:00')}</button>
          ${left !== null ? html`<button class="tap tcancel" aria-label="Cancel the kitchen timer" @click=${() => { void this._cancelTimer(); }}>Cancel</button>` : nothing}</div>
        <div class="grid3">${[1, 5, 10].map((n) => html`<button class="tap quick" aria-label=${`Add ${n} minute${n > 1 ? 's' : ''}`} @click=${() => this._addTimer(n)}>+${n} min</button>`)}</div>
        ${left !== null ? nothing : this._timerDoneLine() ?? html`<span class="muted hint" style="font-size:var(--fs-1);white-space:nowrap">Tap +1, +5 or +10 to start</span>`}`}
      </section>

      ${this.hass?.states[JAR] ? this._jarCard(jar, target) : nothing}

      <section class="glass card rems" aria-label="Reminders">
        <div class="remhead"><span class="label">Reminders</span>${cut && this._remState === 'ok' ? html`<span class="remmore">+${cut} more</span>` : nothing}</div>
        ${dinnersReady(this.hass, askList(c)) ? html`<button class="rem tap dinline" data-act="dinner" aria-label=${this._dinnerTonight ? `Dinner tonight: ${this._dinnerTonight}. Tap for the week` : 'No dinner set for tonight. Tap to plan the week'} @click=${() => { this._dn = { ...this._dn, day: '', ok: false }; this._sheet = 'dinner'; }}>
          <span class="dinmark" aria-hidden="true">${PLATE}</span><span class="content">${this._dinnerTonight ? html`Dinner: <b>${this._dinnerTonight}</b>` : html`<span class="muted">Dinner tonight?</span>`}</span><span class="dingo" aria-hidden="true">${icon('right', 18)}</span></button>` : nothing}
        ${this._remState !== 'ok' ? html`<span class="muted remfail" role="alert" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600);line-height:1.3">${this._remState === 'missing' ? 'The reminders list is not in Home Assistant. Check the card settings.' : 'Can’t load the reminders.'}</span>
          ${this._remState === 'failed' ? html`<button class="pill tap" style="align-self:flex-start" @click=${() => { void this._loadReminders(); }}>Try again</button>` : nothing}`
          : html`<div class="remlist">${this._remList(cut)}</div>`}
      </section>
    </aside>`;
  }
  /**
   * The family jar on the rail (4d; the second review's cut, item 7): the jar that fills and one line, how many marbles to go
   * (the treat's name is too long for the rail: it is on each child's page). Today's family total, the rule and the treat are behind a tap,
   * in a passing message, so the rail keeps its rows for Reminders.
   */
  private _jarCard(jar: number, target: number): TemplateResult {
    const added = jarAdded(jar, jarBase(this.hass, ymd(this._now), () => this.requestUpdate())), full = jar >= target, left = target - jar;
    const reward = this._config.jar?.reward;
    const line = full ? `Full! Time for ${reward ?? 'the treat'} 🎉` : `${left} marble${left === 1 ? '' : 's'} to go`;
    const why = `${added ? `${added} added today. ` : ''}${JAR_RULE} Routines and practice add none.${reward && !full ? ` When it is full: ${reward}.` : ''}`;
    return html`<button class="glass card jar tap" data-act="jar-open" aria-label=${`Family jar: ${full ? 'full' : `${left} marble${left === 1 ? '' : 's'} to go, ${jar} of ${target}`}. How it fills`} @click=${() => { sfx('tap'); this._say(why); }}>
      <span class="jarpic" style="line-height:0">${jarPic(jar / target, 30, 37)}</span>
      <span class="jargo">${line}</span><span class="jari" aria-hidden="true">${icon('info', 18)}</span></button>`;
  }
  private _remList(cut: number): TemplateResult {
    const c = this._config;
    return html`${this._reminders.length ? this._reminders.slice(0, this._remShow).map((r) => { const done = r.uid in this._remTk; return html`<button class="rem tap ${done ? 'done' : ''}" ?data-just=${this._remJust === r.uid} aria-pressed=${String(done)} @click=${() => this._tickReminder(r)}><span class="ring check">${done ? html`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"></path></svg>` : nothing}</span><span class="content"><span class="strike">${r.summary}</span></span></button>`; })
          : html`<span class="muted" style="font-size:var(--fs-2);line-height:1.3">${c.reminders ? 'Nothing to remember' : 'Pick a to-do list for reminders in the card settings.'}</span>`}
`;
  }

  /** What the dock's drawings show of this house, now: only things the card already knows. */
  /** the sun is up (from `sun.sun` when it says so either way, else 6 am to 7 pm; batch 47): after dark the top bar says "Clear", not "Sunny", and leaves out the UV and the day's top */
  private _sunUp(): boolean {
    const st = this.hass?.states ?? {}, now = this._now;
    return sunUp(st['sun.sun']?.state, now);
  }

  private _artData(playing: boolean): ArtData {
    const c = this._config, st = this.hass?.states ?? {}, now = this._now, mins = now.getHours() * 60 + now.getMinutes();
    const w = c.weather ? st[c.weather] : undefined, mpS = this._np()?.show;
    const sunUp = this._sunUp();
    const pic = playing ? (mpS?.attributes.entity_picture as string | undefined) : undefined;
    const g = c.groceries ? Number(st[c.groceries]?.state) : NaN;
    const m0 = hm(c.morning?.start ?? '06:30'), m1 = hm(c.morning?.end ?? '08:45');
    return { day: now.getDate(), dow: now.toLocaleDateString('en-AU', { weekday: 'short' }), cond: w?.state, dark: !sunUp, playing,
      cover: pic ? (/^(https?:|data:)/.test(pic) ? pic : this.hass?.hassUrl ? this.hass.hassUrl(pic) : pic) : undefined,
      count: Number.isFinite(g) ? g : undefined, notes: Number(st[this._notesList]?.state) || 0, lit: Object.values(st).filter((s) => s.entity_id.startsWith('light.') && s.state === 'on' && s.entity_id !== this._panelLight()).length,
      frac: (mins - m0) / Math.max(1, m1 - m0), moon: moonAge(now), south: (this.hass?.config?.latitude ?? -32) < 0 };
  }
  private _dock(): TemplateResult {
    const playing = this._np()?.show.state === 'playing';
    const live = this._artData(playing);
    const item = (ic: string, label: string, on: () => void, current = false, nav = ic) =>
      html`<button class="item tap" data-nav=${nav} aria-current=${current ? 'page' : 'false'} ?data-playing=${ic === 'music' && playing} @click=${() => { if (this._notesHold()) return; sfx('nav'); on(); }}>${art(ic, 26, live)}<span class="lb" data-t=${label}>${label}</span></button>`;
    const kids = this._config.kids ?? [];
    // on a child's page the dock is his face and the way home: nothing else to look at or press
    if (this._page === 'kid' && kids[this._kid]) { const k = kids[this._kid], e = kidEntities(k), raw = this.hass?.states[e.avatar]?.state, look = raw || k.look ? decodeLook(raw, k.look ? decodeLook(k.look) : {}) : null;
      return html`<nav class="glass dock" data-kid aria-label="Main" @click=${this._btnJust}>
        <button class="item kidbtn tap" style="--kidc:${slotVar(k.colour)}" aria-current="page"><span class="avatar" style="width:44px;height:44px;background:${slotVar(k.colour)}">${look ? renderAvatar(look, { size: 44, crop: 'head', still: true, label: k.name, age: k.age, ring: slotVar(k.colour) }) : k.name[0]}</span><span class="lb kn" data-t=${k.name}>${k.name}</span></button>
        <span class="sep" aria-hidden="true"></span>
        ${/* (batch 55, R-137) the main dock's own rule in the same slot: "Morning" with the sun while the window is open, else "Planner" */ this._morningWindow() ? item('sun', 'Morning', () => { this._page = 'morning'; }, false, 'home') : item('calendar', 'Planner', () => { this._page = 'planner'; }, false, 'home')}
      </nav>`; }
    return html`<nav class="glass dock" aria-label="Main" @click=${this._btnJust} @scroll=${(e: Event) => { const d = e.currentTarget as HTMLElement; d.toggleAttribute('data-more', d.scrollWidth - d.scrollLeft - d.clientWidth > 6); }}>
      ${kids.map((k, i) => {
        const e = kidEntities(k), raw = this.hass?.states[e.avatar]?.state;
        const look = raw || k.look ? decodeLook(raw, k.look ? decodeLook(k.look) : {}) : null;
        const on = this._page === 'kid' && this._kid === i;
        return html`<button class="item kidbtn tap" style="--kidc:${slotVar(k.colour)}" aria-current=${on ? 'page' : 'false'} @click=${() => { sfx('nav'); this._kid = i; this._page = 'kid'; }}>
          <span class="avatar" style="width:44px;height:44px;background:${slotVar(k.colour)}">${look ? renderAvatar(look, { size: 44, crop: 'head', still: true, label: k.name, age: k.age, ring: slotVar(k.colour) }) : k.name[0]}</span><span class="lb kn" data-t=${k.name}>${k.name}</span></button>`;
      })}
      ${kids.length ? html`<span class="sep" aria-hidden="true"></span>` : nothing}
      ${this._morningWindow() ? item('sun', 'Morning', () => { this._page = 'morning'; }, this._page === 'morning') : item('calendar', 'Planner', () => { this._page = 'planner'; }, this._page === 'planner')}
      ${item('cart', 'Groceries', () => { this._page = 'groceries'; }, this._page === 'groceries')}
      ${getShape() === 'phone' ? this._dockMore(item) : html`${this._notesOn ? item('note', 'Notes', () => { this._page = 'notes'; }, this._page === 'notes') : nothing}
      ${item('pencil', 'Doodle', () => { this._page = 'doodle'; }, this._page === 'doodle')}
      ${item('music', 'Music', () => { this._page = 'music'; }, this._page === 'music')}
      ${this._config.weather && this._config.weather_page !== false ? item('cloud', 'Weather', () => { this._page = 'weather'; }, this._page === 'weather') : nothing}
      ${item('home', 'Home', () => { this._page = 'home'; }, this._page === 'home')}
      <span class="sep wide" aria-hidden="true"></span>
      ${this._config.announce_script ? html`<button class="item tap ${Date.now() < this._dinnerCooldown ? 'called' : ''}" data-nav="dinner" @click=${() => this._dinnerStart()}>${art('megaphone', 26)}${Date.now() < this._dinnerCooldown ? 'Called ✓' : 'Dinner'}</button>` : nothing}`}
    </nav>`;
  }
  /** The places a phone's dock has no room for (phone review 2, 30 Nov): Doodle, Music, Weather, Home and the dinner call, in the More sheet with
   *  looks, medicine, house info and night. The dock's last place is "More", or the page from there that is open, so the dock still says where you are. */
  /** (0.38.52) the Notes page: on unless notes: false; its list, and who can write one (the parents, then the children) */
  private get _notesOn(): boolean { return this._config.notes !== false && !!this.hass?.states[this._notesList]; }
  private get _notesList(): string { return notesListOf(this._config) || NOTES_LIST; }
  private _notesNotify(): string[] { return notesNotifyOf(this._config); }
  private _notesPeople(): { name: string; colour: ColourSlot }[] {
    const c = this._config, ppl = c.people ?? [];
    const parents = (c.parents ?? []).map((name, i) => ({ name, colour: ppl.find((p) => p.name === name)?.colour ?? (i % 2 ? 4 : 'family') as ColourSlot }));
    return [...parents, ...(c.kids ?? []).map((k) => ({ name: k.name, colour: k.colour }))];
  }
  private _phonePlaces(): { id: Page; ic: string; label: string }[] {
    return [...(this._notesOn ? [{ id: 'notes' as Page, ic: 'note', label: 'Notes' }] : []), { id: 'doodle', ic: 'pencil', label: 'Doodle' }, { id: 'music', ic: 'music', label: 'Music' },
      ...(this._config.weather && this._config.weather_page !== false ? [{ id: 'weather' as Page, ic: 'cloud', label: 'Weather' }] : []), { id: 'home', ic: 'home', label: 'Home' }];
  }
  private _dockMore(item: (ic: string, label: string, on: () => void, current?: boolean, nav?: string) => TemplateResult): TemplateResult {
    const here = this._phonePlaces().find((p) => p.id === this._page);
    return item(here?.ic ?? 'more', here?.label ?? 'More', () => { this._sheet = 'more'; }, !!here, 'more');
  }

  private _dinnerView(): TemplateResult {
    const n = Math.max(1, Math.ceil(((this._dinner?.at ?? 0) - Date.now()) / 1000));
    // A tap anywhere on the countdown cancels it, not only on the button: a
    // call set off by mistake should be easy to stop with a hurried finger.
    return html`<div class="scrim" data-dinnerwait @click=${() => this._dinnerCancel()}><section class="glass sheet" data-w="s" style="width:min(520px,100%);align-items:center;text-align:center" role="alertdialog" aria-modal="true" aria-label="Calling dinner">
      <span style="color:var(--accent);line-height:0">${icon('megaphone', 56)}</span><h2 class="t-head">Calling everyone in ${n}…</h2>
      <span class="muted">${isQuiet(this._now, '19:30', '07:00') ? 'Quiet hours: kitchen and lounge only' : 'Lounge, kitchen and bedrooms'}</span>
      <button class="pill tap" style="height:60px;padding:0 28px;font-size:var(--fs-3)" @click=${(e: Event) => { e.stopPropagation(); this._dinnerCancel(); }}>Cancel</button><span class="muted" style="font-size:var(--fs-1)">Or tap anywhere</span></section></div>`;
  }

  private _offView(): TemplateResult {
    const n = Math.max(1, Math.ceil(((this._off?.at ?? 0) - Date.now()) / 1000));
    return html`<div class="scrim" @click=${() => this._offCancel()}><section class="glass sheet" data-w="s" data-offwait style="width:min(520px,100%);align-items:center;text-align:center" role="alertdialog" aria-modal="true" aria-label="Turning the lights off">
      <span style="color:var(--accent);line-height:0">${icon('bulbOff', 56)}</span><h2 class="t-head">Lights off in ${n}…</h2>
      <span class="muted">Every light in the house${(this._config.keep_on ?? []).length ? ', except the ones kept on' : ''}</span>
      <button class="pill tap" style="height:60px;padding:0 28px;font-size:var(--fs-3)" @click=${(e: Event) => { e.stopPropagation(); this._offCancel(); }}>Cancel</button><span class="muted" style="font-size:var(--fs-1)">Or tap anywhere</span></section></div>`;
  }

  /** (batch 48b, R-125) After an alarm nobody stopped: one quiet line in the hint's place on the timer's card, today only. */
  private _timerDoneLine(): TemplateResult | null {
    const at = this._timerDone ? new Date(this._timerDone) : null; if (!at || !sameDay(at, this._now)) return null;
    return html`<span class="muted hint" data-timerdone role="status" style="font-size:var(--fs-1)">Kitchen timer finished at ${fmtTime(at)}</span>`;
  }
  private _alarmView(): TemplateResult {
    return html`<button class="alarm" style=${LIVE} @click=${() => { this._alarmEnd(); void this._call('input_text', 'set_value', { entity_id: 'input_text.fh_panel_message', value: '' }); }}>
      <span style="line-height:0">${icon('timer', 96)}</span><span class="display" style="font-size:var(--fs-d3);font-weight:var(--w-heavy, 800);text-align:center;padding:0 40px">${panelMsg(this.hass)?.t || 'Timer’s done!'}</span><span style="font-size:var(--fs-4);font-weight:var(--w-semi, 600)">Tap to stop</span></button>`;
  }

  /** Settings is for parents: the PIN is asked every time, except within a minute of the last time it was given for Settings. With no PIN yet, Settings opens on its first step: setting one.
   *  (batch 3) Settings writes automations from whatever build this screen runs, so it opens only on the build the dashboard names: on another, the
   *  screen says so and reloads, and Settings is asked for again on the build it comes back on (with the PIN again). Home Assistant away, or the
   *  dashboard not read in time: it opens as before. */
  private _openSettings(): void {
    const open = (): void => { void this._onDeployedBuild().then((yes) => { if (yes) this._sheet = 'settings'; }); };
    if (this._config.parent_pin && !pinFresh()) this._pinAsk = { reason: 'Open Settings?', run: open }; else open(); // asked from More, which has closed: the pad stands over the page, as Looks' does
  }
  private async _onDeployedBuild(): Promise<boolean> {
    if (!houseUp()) return true;
    let t = 0;
    const other = await Promise.race([watchdog.checkBuild(), new Promise<string>((r) => { t = window.setTimeout(() => r(''), SETTINGS_BUILD_WAIT); })]).catch(() => '').finally(() => clearTimeout(t));
    if (!other) return true;
    this._say('This screen is on another version. Reloading.');
    try { sessionStorage.setItem(SETTINGS_AFTER, String(Date.now())); } catch { /* the parent taps Settings again */ }
    window.setTimeout(() => watchdog.reloadNow('for Settings'), 1500);
    return false;
  }
  private _sheetView(s: Sheet, out: boolean): TemplateResult | typeof nothing {
    if (!s) return nothing;
    const close = () => { this._sheet = ''; };
    if (s === 'settings') return html`<fh-settings .hass=${this.hass} .config=${this._config} .cals=${this._calsFor()} .version=${VERSION} ?data-closing=${out} @close=${close} @fh-config=${(e: CustomEvent<FamilyHubConfig>) => this.setConfig(e.detail)}
      @pin=${(e: CustomEvent<{ reason: string; run: () => void; cancel?: () => void; strict?: boolean; sheet?: string }>) => { this._pinAsk = { ...e.detail }; }}></fh-settings>`;
    if (s === 'add') return html`<fh-add-event .hass=${this.hass} .calendars=${this._config.calendars ?? []} .defaultCal=${this._config.add_calendar ?? ''} .edit=${this._editEv} .scope=${this._editEv ? this._editScope : ''} .places=${this._config.address_search !== false}
      ?data-closing=${out} @click=${() => this._closeOutside('add', close)} @close=${close} @saved=${(e: CustomEvent<string>) => { const was = this._editEv; if (this._sheet === 'add') close(); this._say(was ? (e.detail.startsWith('!') ? `The new one was added, but the old “${was.title}” could not be removed. Please delete it by hand.` : `Changed: ${e.detail}`) : `Added: ${e.detail}`, was && e.detail.startsWith('!') ? 10000 : undefined); this._fetchedKey = ''; this._refresh(); void this._loadSoon(); }}
      @failed=${() => this._say(SAVE_FAILED)}></fh-add-event>`;
    if (s === 'chat') { const ch = this._config.chat, hv = houseVoice(), name = ch?.name || 'Ask', kids = this._config.kids ?? [];
      if (!ch?.agent) return nothing;
      const who = this._asker, kid = who ? kids.find((k) => k.name === who) : undefined, rule = kid ? askFor(kid) : undefined, pics = rule?.mode === 'pictures';
      // Ask speaks in the house voice as resolved (voice.voices and voice.use give the voice in use: the raw config's voice.voice is empty then,
      // and ElevenLabs given no voice speaks in its own default, an American one, 22 Nov), unless `chat.tts` gives Ask a voice of its own
      // set by child and opened from a shared page: first, who is asking? Each child then gets his own kind of Ask and his own time; a parent goes through the PIN
      const pick = who === null ? html`<div class="askwho" role="group" aria-label="Who is asking?">
          ${kids.filter((k) => askFor(k).mode !== 'off').map((k) => { const e = kidEntities(k), raw = this.hass?.states[e.avatar]?.state, look = raw || k.look ? decodeLook(raw, k.look ? decodeLook(k.look) : {}) : null;
            return html`<button class="whobtn tap" data-who=${e.slug} style="--kidc:${slotVar(k.colour)}" @click=${() => { sfx('tap'); this._asker = k.name; }}>
              <span class="avatar" style="width:104px;height:104px;background:${slotVar(k.colour)};font-size:var(--fs-d1)">${look ? renderAvatar(look, { size: 104, crop: 'head', still: true, label: k.name, age: k.age, ring: slotVar(k.colour) }) : k.name[0]}</span><span class="wn">${k.name}</span></button>`; })}
          <button class="whobtn tap" data-who="parent" @click=${() => { const run = (): void => { this._asker = ''; }; sfx('tap'); if (this._config.parent_pin) this._pinAsk = { reason: 'Ask as a parent?', run, sheet: 'chat' }; else run(); }}>
            <span class="avatar" style="width:104px;height:104px;background:var(--chip-strong);color:var(--ink)">${icon('lock', 40)}</span><span class="wn">A parent</span></button>
        </div>` : nothing;
      return html`<div class="scrim" ?data-closing=${out} @click=${(e: Event) => { if (e.target === e.currentTarget) this._closeOutside('chat', close); }}>
        <section class="glass sheet chatsheet" tabindex="-1" role="dialog" aria-modal="true" aria-label=${name} ?data-who=${who === null}>${this._sheetHead(name, who === null ? 'Who is asking?' : pics ? 'Tap a picture.' : 'Ask a question, or tap a picture.')}
          <p class="ainote">${AI_NOTE}</p>
          ${who === null ? pick : keyed(who, html`<fh-chat .hass=${this.hass} ?low=${pics || (this._page === 'kid' && this._kidOn?.mode === 'picture')} .agent=${ch.agent} .pipeline=${ch.pipeline ?? ''} .tts=${ch.tts ?? hv?.tts ?? ''} .ttsVoice=${ch.tts ? ch.tts_voice ?? '' : hv?.voice ?? ''} .ttsLanguage=${ch.tts ? ch.tts_language ?? '' : hv?.language ?? ''} .helper=${name} .pin=${!!this._config.parent_pin}
            .mode=${pics ? 'pictures' : 'full'} .who=${kid ? kidEntities(kid).slug : ''} .minutes=${rule?.minutes ?? 0} @close=${close} @pin=${(e: CustomEvent<{ reason: string; run: () => void }>) => { const kp = pics || this._picKid; if (kp && kidRest()) { say(KID_SAY); return; } this._pinAsk = { ...e.detail, sheet: 'chat', kid: kp }; }}></fh-chat>`)}</section></div>`; }
    if (s === 'holiday') return this._holSheet(out, close);
    const body = s === 'own' ? this._ownBody() : s === 'rest' ? this._restBody() : s === 'dinner' ? this._dinnerBody() : s === 'noticed' ? this._noticedBody() : s === 'waiting' ? this._waitingBody() : s === 'more' ? this._moreBody() : s === 'wall' ? this._wallBody() : s === 'event' ? this._eventBody() : s === 'themes' ? this._themeBody() : s === 'kidprefs' ? this._kidPrefsBody() : s === 'meds' ? this._medsBody() : s === 'timer' ? this._timerBody() : this._sitterBody();
    return html`<div class="scrim" ?data-closing=${out} @click=${(e: Event) => { if (e.target === e.currentTarget) this._closeOutside(s, close); }}>
      <section class="glass sheet scrolly" tabindex="-1" role="dialog" aria-modal="true" aria-label=${{ own: 'No PIN on this screen', rest: 'Lock the screen', dinner: 'Dinners this week', noticed: 'Leave a note', waiting: 'Waiting for a parent', more: 'More', wall: 'The wall panel', themes: 'Pick a look', kidprefs: 'Settings', meds: 'Medicine', timer: 'Kitchen timer', sitter: 'House info', event: this._evOpen ? `${this._evOpen.ev.title}, details` : 'Event' }[s] ?? 'Panel'}
        data-sheet=${s} data-w=${s === 'themes' || s === 'sitter' ? 'l' : s === 'timer' || s === 'event' || s === 'more' || s === 'wall' || s === 'own' ? 's' : 'm'} @scroll=${scrollCue}>${body}</section></div>`;
  }
  /* (29 Nov, the owner: "a hidden way for me to shut down the app and revert to windows") on the wall panel only: hold the clock for 5 s, then the PIN.
     Nothing shows while it is held, so a child cannot find it by watching; a press shorter than 5 s, or one that moves, does nothing. */
  private _wallHoldT?: number; private _wallAt?: { x: number; y: number };
  private _wallDown(e: PointerEvent): void {
    if (!isWall() || !e.isPrimary) return;
    clearTimeout(this._wallHoldT); this._wallAt = { x: e.clientX, y: e.clientY };
    this._wallHoldT = window.setTimeout(() => { this._wallAt = undefined; this._wallOpen(); }, WALL_HOLD_MS);
  }
  private _wallMove(e: PointerEvent): void { if (this._wallAt && Math.hypot(e.clientX - this._wallAt.x, e.clientY - this._wallAt.y) > 24) this._wallUp(); }
  private _wallUp(): void { clearTimeout(this._wallHoldT); this._wallHoldT = undefined; this._wallAt = undefined; }
  private _wallOpen(): void {
    const open = (): void => { this._sheet = 'wall'; };
    // (batch 53, R-014) the strict pad: the way out of the panel to Windows is never a tap away for whoever holds the open window
    if (this._config.parent_pin) this._pinAsk = { reason: 'The wall panel', strict: true, run: open }; else open();
  }
  /** (batch 53, R-014) the question behind the padlock on a screen marked a parent's own. "Ask for the PIN again" takes the mark off; "Leave it",
   *  the X, Escape and a tap outside all leave it as it is. The switch itself stays in Settings, Screen, and only there. */
  private _ownBody(): TemplateResult {
    const off = (): void => { setOwnDevice(false); this._sheet = ''; sfx('set'); this._say('This screen asks for the PIN again.'); };
    return html`${this._sheetHead('No PIN on this screen', 'A parent’s own phone or tablet', 'lock')}
      <p class="ownq" data-own style="margin:4px 0 16px;font-size:var(--fs-3);font-weight:var(--w-semi, 600)">This screen will ask for the PIN again. You can turn this back on in Settings, Screen.</p>
      <div class="moregrid">
        <button class="morebtn tap" data-act="own-off" @click=${off}>${art('lock', 36)}<span><b>Ask for the PIN again</b></span></button>
        <button class="morebtn tap" data-act="own-keep" @click=${() => { this._sheet = ''; }}>${art('unlock', 36)}<span><b>Leave it</b></span></button>
      </div>`;
  }
  /** What a parent can do to the wall panel itself: leave it for Windows (through Home Assistant, `wall_exit`), or reload it. */
  private _wallBody(): TemplateResult {
    const exit = this._config.wall_exit, ready = !!exit && !!this.hass?.states[exit];
    const leave = (): void => {
      if (!ready) { this._say('Leaving the panel isn’t set up yet: it needs HASS.Agent on this PC and a script in Home Assistant (wall_exit).'); return; }
      this._sheet = ''; sfx('tap');
      void Promise.resolve(this.hass!.callService(exit!.split('.')[0], exit!.startsWith('script.') ? 'turn_on' : 'press', {}, { entity_id: exit! }))
        .then(() => this._say('Leaving the panel. Sign in to Windows as yourself; restart the PC to come back.'), () => this._say('Home Assistant didn’t answer. Try again, or use the keyboard: Ctrl + Alt + Del, then Sign out.'));
    };
    return html`${this._sheetHead('The wall panel', 'For parents', 'lock')}
      <div class="moregrid">
        <button class="morebtn tap" data-act="wall-leave" @click=${leave}>${art('lock', 36)}<span><b>Leave the panel</b><span class="muted">${ready ? 'Back to Windows, to sign in as yourself' : 'Not set up yet'}</span></span></button>
        <button class="morebtn tap" data-act="wall-reload" @click=${() => { this._sheet = ''; location.reload(); }}>${art('more', 36)}<span><b>Reload the panel</b><span class="muted">Start this screen afresh</span></span></button>
      </div>`;
  }
  /** "More": what left the header to keep it calm. Looks, medicine, house info and night as big named buttons, and who is home. */
  private _moreBody(): TemplateResult {
    const c = this._config, h = this.hass, tracked = (c.people ?? []).filter((p) => p.entity);
    const go = (act: string, ic: string, label: string, sub: string, run: () => void): TemplateResult =>
      html`<button class="morebtn tap" data-act=${act} @click=${run}>${art(ic, 36, { moon: moonAge(this._now), south: (this.hass?.config?.latitude ?? -32) < 0 })}<span><b>${label}</b><span class="muted">${sub}</span></span></button>`;
    const phone = getShape() === 'phone', dinner = !!c.announce_script, called = Date.now() < this._dinnerCooldown;
    return html`${this._sheetHead('More', '', '')}
      ${phone ? html`<div class="placegrid" role="group" aria-label="Go to">
        ${this._phonePlaces().map((p) => html`<button class="placebtn tap" data-nav=${p.id} aria-current=${this._page === p.id ? 'page' : 'false'} @click=${() => { sfx('nav'); this._sheet = ''; this._page = p.id; }}>${art(p.ic, 32, this._artData(false))}<span>${p.label}</span></button>`)}
        ${dinner ? html`<button class="placebtn tap ${called ? 'called' : ''}" data-nav="dinner" @click=${() => { this._sheet = ''; this._dinnerStart(); }}>${art('megaphone', 32)}<span>${called ? 'Called ✓' : 'Dinner'}</span></button>` : nothing}
      </div>` : nothing}
      <div class="moregrid">
        ${go('looks', 'palette', 'Looks', 'Change how the panel looks', () => { this._sheet = ''; this._openLooks(); })}
        ${c.meds?.length || c.med_log ? go('meds', 'pill', 'Medicine', 'Given today, and the record', () => { this._sheet = 'meds'; }) : nothing}
        ${go('info', 'info', 'House info', 'For babysitters and visitors', () => { this._sheet = 'sitter'; })}
        ${go('rest', 'lock', ownDevice() ? 'Lock the panel' : 'Lock the screen', 'For a while, or until a parent opens it', () => { this._sheet = 'rest'; })}
        ${go('night', 'moon', 'Night', this._sunUp() ? 'Show the pictures now' : 'Dim the screen now', () => { this._sheet = ''; this._nightManual = true; this._art.camQuietUntil = Date.now() + 15_000; this._art.enter(this._eventsOn(this._now, this._soon).map((e) => e.title)); })}
        ${/* (question 35, answered 31 Dec) Settings has a door of its own, behind the PIN as before; the cog has left House info */ nothing}
        ${go('settings', 'cog', 'Settings', 'For parents', () => { this._sheet = ''; this._openSettings(); })}
      </div>
      ${tracked.length && this._whoShown() ? html`<button class="glass presence tap" style="align-self:flex-start" aria-label=${`Who is home. ${this._whoHome()}`} @click=${() => this._say(this._whoHome())}>
        <span class="phome" aria-hidden="true">${icon('home', 18)}</span>${tracked.map((p) => this._face(p, h?.states[p.entity!]?.state === 'home'))}</button>` : nothing}`;
  }
  private _sheetHead(title: string, sub = '', ic = '', extra: TemplateResult | typeof nothing = nothing): TemplateResult {
    return html`<div class="shead">
      <div style="flex:1;min-width:0"><h2 class="t-head">${ic ? html`<span style="color:var(--accent);line-height:0">${icon(ic, 26)}</span>` : nothing}${title}</h2>${sub ? html`<span class="muted">${sub}</span>` : nothing}</div>
      ${extra}
      <button class="round tap xbtn" aria-label="Close" @click=${() => { this._sheet = ''; }}>${icon('close', 20)}</button></div>`;
  }
  private _themeBody(): TemplateResult {
    return html`${this._sheetHead('Pick a look', 'For this screen only. Other screens and the nightly pictures are not changed.', 'palette')}
      <div class="themes looks">
        ${LOOKS.map((l) => html`<button class="tcard tap" aria-pressed=${String(l.id === this._look)} @click=${() => this._setLook(l.id)}>
          ${lookPreview(l, 96, themeStyle(themeById(this._theme), this._dk), this._dk && hasDark(themeById(this._theme)))}
          <span style="font-size:var(--fs-3);font-weight:var(--w-bold, 700)">${l.name}</span><span class="muted" style="font-size:var(--fs-1)">${l.tagline}</span>
        </button>`)}
      </div>
      ${(lookById(this._look).options ?? []).map((o) => this._optRow(o, !!this._opts[o.id], () => this._toggleOpt(o.id)))}
      <div class="setpair">
        <div class="setrow"><span class="setlabel"><b>Sounds</b><span class="muted">${this._look === 'obsidian' ? 'Obsidian is soft and sparing: nothing for keys or scrolling. Timers always sound.' : 'Taps, ticks and keys from this screen. Timers always sound.'}</span></span>
        <div class="seg" role="group" aria-label="Sounds" data-set="sounds">${([['off', 'Off'], ['quiet', 'Soft'], ['on', 'On']] as const).map(([v, l]) => html`<button class="tap" aria-pressed=${String(this._snd === v)} @click=${() => this._setSounds(v)}>${l}</button>`)}</div></div>
        ${!lookById(this._look).themed ? nothing : html`<div class="setrow"><span class="setlabel"><b>Light and dark</b><span class="muted">${this._theme === 'space' ? 'The Space Mission background is always dark. The other backgrounds follow this.' : this._dkMode === 'auto' ? 'Dark from sunset to sunrise, and in a dim room.' : 'For this screen. Auto follows the sun and the room.'}</span></span>
        <div class="seg" role="group" aria-label="Light and dark" data-set="dark">${DARK_MODES.map(([v, l]) => html`<button class="tap" aria-pressed=${String(this._dkMode === v)} @click=${() => this._setDark(v)}>${l}</button>`)}</div></div>`}
      </div>
      ${!lookById(this._look).themed ? nothing : html`      <span class="label">Background</span>
      <div class="themes">
        ${THEMES.map((t) => html`<button class="tcard tap" aria-pressed=${String(t.id === this._theme)} @click=${() => this._setTheme(t.id)}>
          <span class="tprev" ?data-dark=${this._dk && hasDark(t)} style=${themeStyle(t, this._dk)}>${[1, 2, 3, 4, 5].map((n) => html`<span style="background:var(--p-${n})"></span>`)}</span>
          <span style="font-size:var(--fs-3);font-weight:var(--w-bold, 700)">${t.name}</span><span class="muted" style="font-size:var(--fs-1)">${t.tagline}</span>
        </button>`)}
      </div>`}
      <div style="display:flex;justify-content:space-between;align-items:center">
        ${!lookById(this._look).themed ? html`<span></span>` : html`<button class="pill tap" style="height:52px;padding:0 22px;font-size:var(--fs-3)" @click=${() => { const o = THEMES.filter((t) => t.id !== this._theme); this._setTheme(o[Math.floor(Math.random() * o.length)].id); }}>${icon('shuffle', 20)}Surprise me</button>`}
        <span class="muted" style="font-size:var(--fs-1)">Family Hub v${VERSION}</span>
      </div>`;
  }
  /** A look's switch: a two-way toggle when it names both sides (Print | Handwriting), otherwise an on/off switch. */
  private _optRow(o: LookOption, on: boolean, flip: () => void): TemplateResult {
    if (o.off && o.on) return html`<div class="setrow"><span class="setlabel"><b>${o.label}</b>${o.hint ? html`<span class="muted">${o.hint}</span>` : nothing}</span>
      <div class="seg" role="group" aria-label=${o.label}>
        <button class="tap" aria-pressed=${String(!on)} @click=${() => { if (on) flip(); }}>${o.off}</button>
        <button class="tap" aria-pressed=${String(on)} style=${o.onStyle ?? ''} @click=${() => { if (!on) flip(); }}>${o.on}</button></div></div>`;
    return this._switchRow(o.label, o.hint ?? '', on, flip);
  }
  private _switchRow(label: string, hint: string, on: boolean, flip: () => void): TemplateResult {
    return html`<div class="setrow"><span class="setlabel"><b>${label}</b>${hint ? html`<span class="muted">${hint}</span>` : nothing}</span>
      <button class="tap opt" role="switch" aria-checked=${String(on)} aria-label=${label} @click=${flip}><span class="sw" aria-hidden="true"></span></button></div>`;
  }
  private _kidPrefsBody(): TemplateResult {
    const k = this._kidOn, p = this._kp;
    if (!k || !p) return html``;
    void this._prefTick;
    const eff = lookById(this._lk), hand = eff.options?.find((o) => o.id === 'hand');
    const looks: [string, string, string][] = [['panel', 'Same as the panel', `Follows the family’s choice (${lookById(this._look).name})`], ...LOOKS.filter((l) => !l.parentsOnly).map((l): [string, string, string] => [l.id, l.name, l.tagline])];
    // ("I noticed": a parent's note for his page starts here, in the sheet's head, so the rows below keep their room)
    const note = notesReady(this.hass, askList(this._config)) ? html`<button class="pill tap" data-act="note-open" style="height:48px;padding:0 18px;flex-shrink:0" aria-label=${`Leave a note for ${k.name}: I noticed…`} @click=${() => { this._nt = { text: '', caps: true, busy: false }; this._sheet = 'noticed'; }}>Leave a note</button>` : nothing;
    return html`${this._sheetHead(`${k.name}’s settings`, `Only for ${k.name}’s page.`, '', note)}
      <div class="themes kidlooks">
        ${looks.map(([id, name, tag]) => html`<button class="tcard tap" aria-pressed=${String(p.look === id)} @click=${() => this._setKidPref({ look: id })}>
          ${id === 'panel' ? html`<span class="tprev" style="height:84px;background:var(--chip);align-items:center;justify-content:center">${icon('home', 30)}</span>` : lookPreview(lookById(id), 84, themeStyle(themeById(this._theme), this._dk), this._dk && hasDark(themeById(this._theme)))}
          <span style="font-size:var(--fs-3);font-weight:var(--w-bold, 700)">${name}</span><span class="muted" style="font-size:var(--fs-1)">${tag}</span></button>`)}
      </div>
      ${hand ? this._optRow(hand, p.font === 'hand', () => this._setKidPref({ font: p.font === 'hand' ? 'print' : 'hand' })) : nothing}
      ${this._switchRow('One job at a time', 'Shows Now and Next, with “Show all” one tap away. Off shows the whole day on one page.', p.focus, () => this._setKidPref({ focus: !p.focus }))}
      ${this._switchRow('Calm mode', 'No looping motion or tilted cards.', p.calm, () => this._setKidPref({ calm: !p.calm }))}
      <div class="setrow"><span class="setlabel"><b>Days off</b><span class="muted">A sick day or a holiday never counts against ${k.name}’s week.</span></span>
        <button class="pill tap" data-act="days-off" @click=${() => { this._sheet = ''; (this.renderRoot.querySelector('fh-kid') as (HTMLElement & { openDays?: () => void }) | null)?.openDays?.(); }}>Mark days off</button></div>
      <div class="setrow"><span class="setlabel"><b>Sounds</b><span class="muted">Timers and alarms always sound.</span></span>
        <div class="seg" role="group" aria-label="Sounds">${(['full', 'soft', 'off'] as const).map((v) => html`<button class="tap" aria-pressed=${String(p.sound === v)} @click=${() => this._setKidPref({ sound: v })}>${v[0].toUpperCase() + v.slice(1)}</button>`)}</div></div>`;
  }
  private _medsBody(): TemplateResult {
    const c = this._config, parents = c.parents ?? (c.people ?? []).map((p) => p.name), kids = (c.kids ?? []).map((k) => k.name);
    const m = this._mx, extras = c.med_extras ?? ['Paracetamol', 'Ibuprofen'], now = this._now;
    const set = (patch: Partial<typeof m>) => { this._mx = { ...m, ...patch }; };
    const at = new Date(now.getTime() - m.ago * 60000);
    const recent = this._medLog.filter((r) => now.getTime() - r.at.getTime() < 48 * 3_600_000);
    const since = (d: Date) => { const mins = Math.max(0, Math.round((now.getTime() - d.getTime()) / 60000)); return mins < 60 ? `${mins} min ago` : mins < 48 * 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min ago` : ''; };
    const t12 = (hhmm: string) => { const [h, mi] = hhmm.split(':').map(Number); return `${h % 12 || 12}:${String(mi).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
    const pick = (on: boolean, label: string, go: () => void) => html`<button class="tap mchip" aria-pressed=${String(on)} @click=${go}>${label}</button>`;
    const local = !(c.med_log && this.hass?.states[c.med_log]);
    // "Later" puts the reminder chip at the top of the screen away for half an hour (a parent's call, like recording a dose)
    // (batch 43, R-009) only while a reminder shows (the header's chip: the hour before, the amber hours, the plain line after them)
    const due = (c.meds ?? []).some((d) => { const s = this._medStatus(d.id, d.time); return !s.given && !s.never && (s.soon || s.warm || s.quiet); }), away = Date.now() < this._medLater;
    const later = !due ? nothing : away ? html`<button class="pill tap ghost" data-act="med-back" style="height:48px;padding:0 16px;font-size:var(--fs-2);flex-shrink:0" aria-label=${`The reminder is put away until ${fmtTime(new Date(this._medLater))}. Show it now`} @click=${() => this._medSnooze(0)}><span><span class="lt30">Back at ${fmtTime(new Date(this._medLater))} · </span>show now</span></button>`
      : html`<button class="pill tap ghost" data-act="med-later" style="height:48px;padding:0 16px;font-size:var(--fs-2);flex-shrink:0" aria-label="Remind in 30 min: put the reminder away for half an hour" @click=${() => this._medGuard('Remind us about the medicine later?', () => this._medSnooze(30))}><span>Remind in 30 min</span></button>`;
    return html`${this._sheetHead('Medicine', 'Kept off the kids’ pages and the night screen.', 'pill', later)}
      <div class="med2">
        <div class="icol">
          <span class="label">Every day</span>
          ${(c.meds ?? []).map((d) => {
            const s = this._medStatus(d.id, d.time), medOpen = ownDevice() || Date.now() < this._medPass;
            // (W5, R-008) until today's is recorded, the row says when the last one was: yesterday's line, read from the same two helpers
            const last = s.unread || s.missing ? null : medEarlier(Number(this.hass?.states[`input_datetime.fh_med_${d.id}`]?.attributes.timestamp ?? 0), this.hass?.states[`input_text.fh_med_${d.id}_by`]?.state ?? '', now);
            return html`<div class="card" style="background:var(--chip);border-radius:18px;gap:8px">
              <div style="display:flex;align-items:center;gap:10px"><span style="line-height:0;color:var(--ink2)">${icon('pill', 24)}</span>
                <span style="flex:1;display:flex;flex-direction:column;min-width:0"><b style="font-size:var(--fs-3)">${d.who ? `${d.who} – ` : ''}${d.label}</b><span class="muted">Due ${t12(d.time)}${last && !s.given ? html`<span data-medprev> · last recorded ${last.at.toLocaleDateString('en-AU', { weekday: 'short' })} ${fmtTime(last.at)}${last.by ? ` by ${last.by}` : ''}</span>` : nothing}</span></span>
                ${this._medBusy === d.id ? html`<b style="font-size:var(--fs-2);color:var(--ink2)" role="status" data-saving>Saving… · ${this._medBy}</b>`
                : html`<b class="mstate" ?data-late=${!s.given && !s.missing && !!s.late && !s.past} style="font-size:var(--fs-2);color:${s.given ? 'var(--ok)' : s.late && !s.past ? 'var(--danger, #dc2626)' : 'var(--ink2)'}">${s.unread ? 'Could not be read' : s.given ? `✓ ${fmtTime(s.given)}${s.by ? ` · ${s.by}` : ''}` : s.missing ? 'Not set up' : s.past ? 'Not recorded' : s.late ? 'Overdue' : 'Not yet'}</b>`}</div>
              ${s.unread ? html`<span class="mnote" role="alert" data-medunread style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">${s.given ? `Last read on this screen: given at ${fmtTime(s.given)}${s.by ? ` by ${s.by}` : ''}. Just now it` : 'It'} could not be read: ask a parent before giving.</span>`
                : s.missing ? html`<span class="muted" role="note" data-mednever>Medicine reminders are not set up for this one, so it cannot be recorded here. A parent can finish setting it up in Settings, under Medicines.</span>`
                : this._medAlready?.id === d.id && sameDay(this._medAlready.at, this._now) && !s.given ? html`<div class="medalready" role="alert" style="display:flex;flex-direction:column;gap:8px"><b style="font-size:var(--fs-3)">Already recorded today at ${fmtTime(this._medAlready.at)}${this._medAlready.by ? ` by ${this._medAlready.by}` : ''}. Nothing was changed.</b>
                  <button class="pill tap" data-act="med-already-close" style="height:52px;padding:0 22px;font-size:var(--fs-2);align-self:flex-start" @click=${() => { this._medAlready = null; this._sheet = ''; }}>Close</button></div>`
                : this._medAsk?.id === d.id ? this._medQuestion(d.time) : s.given && this._medBusy !== d.id ? this._medChange(d.id, s.given, s.by) : html`
                ${/* (batch 24, R-005) after the two amber hours: on a locked shared screen the row asks for care, with quiet buttons; on a parent's own
                   screen, or in the 30 seconds after a PIN typed on this sheet, it asks to record it. The general unlock window changes nothing here. */ nothing}
                ${s.past ? html`<span class="mnote" role="note" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">${medOpen ? 'Not recorded today. If you gave it, record it now.' : 'Not recorded today. It may have been given: ask a parent before giving.'}</span>` : nothing}
                <div style="display:flex;gap:8px;flex-wrap:wrap">${parents.map((p) => html`<button class="pill tap ${s.late && (!s.past || medOpen) ? 'primary' : 'ghost'}" data-act="given" style="height:52px;padding:0 18px;font-size:var(--fs-2)" ?disabled=${this._medBusy === d.id} @click=${() => this._medTap(d.id, d.time, p)}>Given by ${p}</button>`)}</div>`}
            </div>`;
          })}
          <span class="label">${local ? 'Kept on this screen only' : 'Given in the last two days'}</span>
          ${recent.length ? recent.map((r) => html`<div class="irow" data-at=${r.at.toISOString()}><span style="min-width:0"><b>${r.who}</b> · ${r.what}<br><small class="muted">${/recorded late/.test(r.what) ? 'noted ' : ''}${r.at.toLocaleDateString('en-AU', { weekday: 'short' })} ${fmtTime(r.at)}${r.by ? ` · ${r.by}` : ''} · ${since(r.at)}</small></span>
            <button class="tap" style="width:44px;height:44px;border-radius:50%;flex-shrink:0" aria-label=${`Remove ${r.what} for ${r.who} from the record`} @click=${() => this._medGuard('Remove this from the record?', () => { void this._unlogMed(r); })}>${icon('close', 16)}</button></div>`)
            : this._medRead === 'fail' ? html`<div class="mread" role="alert" data-medfail><span class="iline"><b>The record could not be read. Ask a parent before giving anything.</b></span>
              <button class="pill tap" data-act="med-retry" style="height:48px;padding:0 18px;align-self:flex-start" @click=${() => { void this._loadMedLog(); }}>Try again</button></div>`
            : html`<span class="iline muted">Nothing else is recorded.</span>`}
        </div>
        <div class="icol">
          <span class="label">Something else given</span>
          <div class="mrow">${extras.map((x) => pick(m.what === x, x, () => set({ what: x })))}${pick(m.what === 'other', 'Other…', () => set({ what: 'other' }))}</div>
          ${m.what === 'other' ? html`<input class="field" style="height:48px;font-size:var(--fs-3)" inputmode="none" aria-label="Which medicine" placeholder="Which medicine?" .value=${m.other} @input=${(e: Event) => set({ other: (e.target as HTMLInputElement).value })}>
            ${keyboard((k) => { const [t, caps] = typeKey(m.other, k, m.caps); set({ other: t, caps }); }, m.caps, () => set({ caps: !m.caps }), true)}` : nothing}
          <span class="label">For</span>
          <div class="mrow">${kids.map((k) => pick(m.who === k, k, () => set({ who: k })))}</div>
          <span class="label">When</span>
          <div class="mrow" style="align-items:center">
            <button class="tap mchip" aria-label="Thirty minutes earlier" data-act="med-30" @click=${() => set({ ago: Math.min(24 * 60, m.ago + 30) })}>− 30 min</button>
            <button class="tap mchip" aria-label="Five minutes earlier" @click=${() => set({ ago: Math.min(24 * 60, m.ago + 5) })}>− 5 min</button>
            <b class="display" style="font-size:var(--fs-5);min-width:104px;text-align:center;font-variant-numeric:tabular-nums" aria-live="polite">${m.ago ? fmtTime(at) : 'Now'}</b>
            <button class="tap mchip" aria-label="Five minutes later" ?disabled=${m.ago === 0} @click=${() => set({ ago: Math.max(0, m.ago - 5) })}>+ 5 min</button>
            ${m.ago ? html`<span class="muted" style="font-size:var(--fs-1);font-weight:var(--w-semi, 600)">${m.ago} min ago</span>` : nothing}
          </div>
          ${parents.length ? html`<span class="label">Given by</span><div class="mrow">${parents.map((p) => pick(m.by === p, p, () => set({ by: p })))}</div>` : nothing}
          ${this._medLastBlock(m.who, (m.what === 'other' ? m.other : m.what).trim(), local, since)}
        </div>
      </div>
      <div class="sfoot">
        <span class="muted">A record only: it shows what was given and when. Follow the label or your doctor for doses and how long to wait.${local ? html` <span role="note" data-medlocal>“Something else given” is kept on this screen only. No other screen or phone will show it until a shared list is connected to the panel.</span>` : nothing}</span>
        ${this._medDup ? html`<div class="mdup" role="group" aria-label="Already in the record" data-meddup>
            <b>${this._medDup.what} was recorded ${since(this._medDup.at) || fmtTime(this._medDup.at)}${this._medDup.by ? ` by ${this._medDup.by}` : ''}. Add another line?</b>
            <span class="mdupb"><button class="pill tap" data-act="med-dup-no" style="height:56px;padding:0 20px" @click=${() => { this._medDup = null; this.requestUpdate(); }}>Don’t add</button>
            <button class="tap lead" data-act="med-dup-yes" style="height:56px;padding:0 22px;border-radius:999px;font-weight:var(--w-bold, 700)" @click=${() => this._medGuard('Add to the medicine record?', () => { void this._logMed(true); })}>Add another line</button></span></div>`
        : html`<button class="tap ${(m.what === 'other' ? m.other.trim() : m.what) ? 'lead' : 'ghost'}" data-act="log" style="height:60px;padding:0 26px;font-size:var(--fs-3);border-radius:999px;font-weight:var(--w-bold, 700);display:inline-flex;align-items:center;flex-shrink:0" @click=${() => this._medGuard('Add to the medicine record?', () => { void this._logMed(); })}>Add to the record</button>`}
      </div>`;
  }
  /** (batch 43, R-007) facts, not advice: once a child is chosen, his last three record lines of any medicine in the last 24 hours, so the
   *  sheet never reads as "none given" by saying nothing; once a medicine is chosen too, its last time and (for the same name only) how many */
  private _medLastBlock(who: string, what: string, local: boolean, since: (d: Date) => string): TemplateResult | typeof nothing {
    if (!who) return nothing;
    if (this._medRead === 'fail') return html`<div class="mlast" data-medlast role="status"><span><b>The record could not be read</b>, so what ${who} was last given is not shown here. Ask a parent before giving anything.</span></div>`;
    const his = this._medHis(who, this._now.getTime()), same = what ? his.filter((r) => FamilyHubCard.sameMed(r.what, what)) : [];
    const here = local ? ' on this screen' : '';
    return html`<div class="mlast" data-medlast role="status">
      ${same.length ? html`<b data-medsame>Last ${same[0].what} for ${who}: ${fmtTime(same[0].at)}, ${since(same[0].at)} · ${same.length} in the last 24 hours${here}</b>` : nothing}
      ${his.length ? html`<span class="muted">For ${who} in the last 24 hours${here}:</span>
        ${his.slice(0, 3).map((r) => html`<span class="mline">${r.what} · ${fmtTime(r.at)} · ${since(r.at)}${r.by ? ` · ${r.by}` : ''}</span>`)}`
      : html`<span class="muted">Nothing is recorded for ${who} in the last 24 hours${here}.</span>`}
    </div>`;
  }
  private _timerBody(): TemplateResult {
    const on = this._timerLeft() !== null, left = this._timerLeft() ?? 0, mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
    if (!this.hass?.states['timer.kitchen']) return html`${this._sheetHead('Kitchen timer', '', 'timer')}<span class="muted" style="font-size:var(--fs-3);font-weight:var(--w-semi, 600)">Kitchen timer is not set up</span>
      <span class="muted">Add a timer helper called <b>timer.kitchen</b> in Home Assistant and it will appear here.</span>`;
    return html`${this._sheetHead('Kitchen timer', on ? 'Beeps everywhere when it finishes.' : 'Tap +1, +5 or +10 to start', 'timer')}
      <div ?data-bump=${!!this._bump} style="display:flex;align-items:center;justify-content:center;gap:24px"><span style="line-height:0">${lookArt(this._lk, 'timer', { frac: this._timerFrac(this._timerLeft()), size: 130 })}</span>
      <span class="display" role="timer" aria-label=${`${mm} minutes ${ss} seconds left`} style="font-size:var(--fs-d5);line-height:1;font-weight:var(--w-bold, 700);text-align:center;font-variant-numeric:tabular-nums">${this._roll(`${mm}:${String(ss).padStart(2, '0')}`)}</span></div>
      <div class="grid3" style="gap:12px">${[1, 5, 10].map((n) => html`<button class="tap ${n === 5 ? 'lead' : 'quick'}" data-act="plus" style="height:60px;font-size:var(--fs-3);white-space:nowrap;${n === 5 ? '' : 'border-radius:999px;font-weight:var(--w-bold, 700)'}" aria-label=${`Add ${n} minute${n > 1 ? 's' : ''}`} @click=${() => this._addTimer(n)}>+${n} min</button>`)}</div>
      <button class="pill tap" style="height:52px;justify-content:center;font-size:var(--fs-3);background:transparent" aria-label="Cancel the kitchen timer" ?disabled=${!on} @click=${() => { void this._cancelTimer(); }}>Cancel</button>`;
  }
  /** In words, who is home and who is away. */
  /** Who is home, as a face: a child's own avatar, or the picture Home Assistant holds for the person. With no picture, the name (never a lone initial: that is a code). */
  private _face(p: PersonConfig, home: boolean): TemplateResult {
    const c = this._config, ki = (c.kids ?? []).findIndex((k) => k.name === p.name), k = ki >= 0 ? c.kids![ki] : undefined;
    const raw = k ? this.hass?.states[kidEntities(k).avatar]?.state : '', look = k && (raw || k.look) ? decodeLook(raw, k.look ? decodeLook(k.look) : {}) : null;
    const pic = String(this.hass?.states[p.entity!]?.attributes.entity_picture ?? '');
    if (look) return html`<span class="pface ${home ? '' : 'away'}" aria-hidden="true" style="--c:${slotVar(p.colour)}">${renderAvatar(look, { size: 36, crop: 'head', still: true, label: p.name, age: k!.age, ring: slotVar(p.colour) })}</span>`;
    if (pic) return html`<span class="pface ${home ? '' : 'away'}" aria-hidden="true" style="--c:${slotVar(p.colour)}"><img src=${pic} alt="" draggable="false" @error=${(e: Event) => { (e.target as HTMLElement).hidden = true; }}></span>`;
    return html`<span class="pname ${home ? '' : 'away'}" aria-hidden="true" style="--c:${slotVar(p.colour)}">${p.name.split(' ')[0]}${home ? '' : ' · out'}</span>`;
  }
  /** (batch 44, question 29b's default) "Who is home" is shown only when every listed parent is tracked: with one parent untracked it
   *  would tell a visitor an adult is away, or say "home" of one parent and nothing of the other. The parents are `parents` when it is
   *  set, else every person who is not one of the children. One rule for House info, More and the More button's name. */
  private _whoShown(): boolean {
    const c = this._config, ppl = c.people ?? [], kids = new Set((c.kids ?? []).map((k) => k.name));
    const parents = c.parents?.length ? c.parents : ppl.filter((p) => !kids.has(p.name)).map((p) => p.name);
    return parents.length > 0 && parents.every((n) => ppl.some((p) => p.name === n && !!p.entity));
  }
  private _whoHome(): string {
    // only people Home Assistant tracks are spoken for: someone without a person entity is neither home nor away
    const ppl = (this._config.people ?? []).filter((p) => p.entity).map((p) => ({ name: p.name, st: this.hass?.states[p.entity!]?.state }));
    const here = ppl.filter((p) => p.st === 'home').map((p) => p.name), out = ppl.filter((p) => p.st === 'not_home').map((p) => p.name);
    const lost = ppl.filter((p) => !p.st || p.st === 'unavailable' || p.st === 'unknown').map((p) => p.name);
    // any other state is the name of a zone: "Sam is at School"
    const at = ppl.filter((p) => p.st && !['home', 'not_home', 'unavailable', 'unknown'].includes(p.st)).map((p) => `${p.name} is at ${p.st}`);
    const join = (n: string[]) => n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0];
    if (!ppl.length) return 'Nobody is being followed.';
    return [here.length ? `${join(here)} ${here.length > 1 ? 'are' : 'is'} home` : '', ...at, out.length ? `${join(out)} ${out.length > 1 ? 'are' : 'is'} away` : '', lost.length ? `${join(lost)}: not known` : ''].filter(Boolean).join(' · ') + '.';
  }
  private _sosT = 0;
  private _sos: '' | 'hold' | 'sending' | 'sent' | 'failed' = '';
  private _sosNote = '';
  /** (batch 44, R-012) when an alert last reached a phone: for the next minute the button rests (a second hold sends nothing) */
  private _sosAt = 0;
  private _sosRestT = 0;
  /** True for the minute after an alert reached at least one phone. */
  private _sosResting(): boolean { return this._sos === 'sent' && Date.now() - this._sosAt < SOS_REST_MS; }
  /** The alert button's second line: while it rests, when it was sent and the 000 line. */
  private _sosSmall(normal: string): string {
    return this._sosResting() ? `Sent at ${fmtTime(new Date(this._sosAt))}. If it is serious, call 000.` : this._sos === 'sent' ? 'Hold again to send another' : normal;
  }
  /** Hold for a second and a half: long enough that a small hand leaning on the glass does not send it. */
  private _sosDown(): void {
    if (this._sos === 'sending' || this._sosResting()) return;
    this._sos = 'hold'; this.requestUpdate();
    clearTimeout(this._sosT);
    this._sosT = window.setTimeout(() => this._sosSend(), 1500);
  }
  private _sosUp(): void { if (this._sos === 'hold') { clearTimeout(this._sosT); this._sos = ''; this._sosNote = 'Keep holding until the bar is full.'; this.requestUpdate(); } }
  private async _sosSend(): Promise<void> {
    const e = this._config.emergency, to = e?.notify ?? [];
    this._sos = 'sending'; this._sosNote = ''; this.requestUpdate();
    const at = fmtTime(new Date());
    const results = await Promise.allSettled(to.map((svc) => {
      const [domain, service] = svc.includes('.') ? svc.split('.') : ['notify', svc];
      return this.hass!.callService(domain, service, {
        title: '🚨 Emergency at home',
        message: e?.message ?? `The emergency button on the family panel was pressed at ${at}. Call home now.`,
        // loud even on silent or Do Not Disturb: iPhone (critical alert) and Android (alarm channel)
        data: { push: { sound: { name: 'default', critical: 1, volume: 1 }, 'interruption-level': 'critical' }, ttl: 0, priority: 'high', channel: 'alarm_stream', tag: 'fh-emergency' }
      });
    }));
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    this._sos = ok ? 'sent' : 'failed';
    this._sosNote = ok === to.length ? `Sent to ${ok === 1 ? 'one phone' : `${ok} phones`} at ${at}. If it is serious, call 000 now.` : ok ? `Sent to ${ok} of ${to.length} phones. Ring them as well.` : 'It could not be sent. Ring them on the numbers below.';
    // (batch 44, R-012) a phone reached: the button rests a minute, so a second hold cannot send a second alarm to the same phones.
    // None reached: it is live at once, and the panel itself sounds the alarm (the one class no switch silences), never the quiet knock.
    // Some reached: no chime (the note says to ring them as well).
    clearTimeout(this._sosRestT);
    if (ok) { this._sosAt = Date.now(); this._sosRestT = window.setTimeout(() => { if (this._sos === 'sent' && !this._sosResting()) { this._sos = ''; this.requestUpdate(); } }, SOS_REST_MS + 50); }
    if (ok === to.length) sfx('done'); else if (!ok) sfx('alarm');
    this.requestUpdate();
  }
  private _sitterBody(): TemplateResult {
    const c = this._config, b = c.babysitter ?? {}, e = c.emergency, now = this._now;
    // a line such as "Dad: 0400 000 000" is a contact; anything else is a note
    const phone = /^(.{1,40}?):\s*(\+?[\d ()-]{8,})$/;
    const contacts = [...(b.contacts ?? []), ...(b.lines ?? []).map((l) => phone.exec(l)).filter((m): m is RegExpExecArray => !!m).map((m) => ({ name: m[1], phone: m[2].trim() }))];
    const notes = [...(b.lines ?? []).filter((l) => !phone.test(l)), ...(b.notes ?? [])];
    const beds = (c.kids ?? []).filter((k) => k.bedtime).map((k) => ({ name: k.name, at: bedtimeFor(k.bedtime, now) }));
    const tonight = this._eventsOn(now, this._soon).filter((x) => !x.allDay && x.end > now && !this._private(x)).slice(0, 4);
    const t12 = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
    const h3 = (t: string) => html`<span class="label">${t}</span>`;
    const bins = this._bins(now), tracked = (c.people ?? []).some((p) => p.entity) && this._whoShown();
    // the sections flow into columns that the browser keeps level (styles: .info2)
    const secs: TemplateResult[] = [];
    // (batch 44, R-025) the wall cannot ring anyone: there the numbers are plain text to read and dial on a phone (no link that opens an app)
    const num = (p: { phone: string }) => html`<span class="display" style="font-size:var(--fs-4);font-variant-numeric:tabular-nums">${p.phone}</span>`;
    if (contacts.length) secs.push(html`${h3('Who to ring')}${contacts.map((p) => isWall() ? html`<div class="irow" data-ring><b>${p.name}</b>${num(p)}</div>`
      : html`<a class="irow tap" href=${`tel:${p.phone.replace(/[^\d+]/g, '')}`} aria-label=${`Ring ${p.name} on ${p.phone}`}><b>${p.name}</b>${num(p)}</a>`)}`);
    if (beds.length) secs.push(html`${h3('Bedtimes tonight')}${beds.map((k) => html`<div class="irow"><b>${k.name}</b><span>${t12(k.at)}</span></div>`)}`);
    if (tonight.length) secs.push(html`${h3('Still on today')}${tonight.map((x) => html`<div class="irow"><b class="ell">${x.title}</b><span style="white-space:nowrap">${whenOn(x, now).label}</span></div>`)}`);
    if (bins) secs.push(html`${h3('Bin night')}<div class="irow"><b>${sameDay(bins.night, now) ? 'Tonight' : `${bins.night.toLocaleDateString('en-AU', { weekday: 'long' })} night, ${bins.night.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }).replace(' ', '\u00a0')}`}</b><span style="display:inline-flex;align-items:center;gap:6px">${this._binDots(bins.bins)}${bins.bins.join('\u00a0+ ')}</span></div>`);
    if (b.wifi) secs.push(html`${h3('Wi-Fi')}<div class="irow"><span>Network</span><b>${b.wifi.name}</b></div>${b.wifi.password ? html`<div class="irow" data-act="wifi-pw" style="align-items:center"><span>Password</span>${!c.parent_pin || Date.now() < this._wifiUntil ? html`<b>${b.wifi.password}</b>` : html`<span style="display:inline-flex;align-items:center;gap:12px;min-width:0"><b data-wifiask>ask a parent</b><button class="pill tap" data-act="wifi-show" aria-label="Show the Wi-Fi password. Needs the parents’ PIN" @click=${() => this._wifiAsk()}>${icon('lock', 16)}Show</button></span>`}</div>` : nothing}`);
    if (tracked) secs.push(html`${h3('Who is home')}<div class="iline">${this._whoHome()}</div>`);
    if (notes.length) secs.push(html`${h3('Good to know')}${notes.map((l) => html`<div class="iline">${l}</div>`)}`);
    // (batch 55, R-137) one line about the camera, where the screen's camera wakes it: what it does, in a visitor's words (presence.ts)
    if (c.art?.presence === 'camera') secs.push(html`${h3('The camera')}<div class="iline" data-camline>${CAMERA_LINE}</div>`);
    return html`${this._sheetHead(b.title ?? 'House info', 'For babysitters and visitors', 'info')}
      <div class="sos">
        <div class="sos000"><b>In an emergency call 000</b><span>Ambulance, fire or police. Poisons Information: 13 11 26.</span>
          ${b.address ? html`<span class="sosaddr">You are at <b>${b.address}</b></span>` : nothing}</div>
        ${e?.notify?.length ? html`<button class="sosbtn tap" data-s=${this._sos} ?data-sosrest=${this._sosResting()} ?data-hush=${this._sosResting()} aria-disabled=${this._sosResting() ? 'true' : 'false'} aria-label=${this._sosResting() ? `Alert sent at ${fmtTime(new Date(this._sosAt))}. It can be sent again in a minute.` : `Hold to alert ${e.who ?? 'the parents'}`} aria-describedby="sosnote"
          @pointerdown=${() => this._sosDown()} @pointerup=${() => this._sosUp()} @pointerleave=${() => this._sosUp()} @pointercancel=${() => this._sosUp()}
          @keydown=${(ev: KeyboardEvent) => { if ((ev.key === 'Enter' || ev.key === ' ') && !ev.repeat) this._sosDown(); }} @keyup=${() => this._sosUp()} @contextmenu=${(ev: Event) => ev.preventDefault()}>
          <i aria-hidden="true"></i><span aria-hidden="true" style="line-height:0">${icon('alert', 30)}</span>
          <span><b>${this._sos === 'sending' ? 'Sending…' : this._sos === 'sent' ? 'Alert sent' : `Alert ${e.who ?? 'the parents'}`}</b><small>${this._sosSmall('Hold to send an alert to their phones')}</small></span></button>` : nothing}
      </div>
      <span id="sosnote" role="status" class="sosnote">${this._sosNote}</span>
      <div class="info2">${secs.map((x) => html`<div class="icol">${x}</div>`)}</div>`;
  }

}

if (!customElements.get('family-hub-card')) customElements.define('family-hub-card', FamilyHubCard);
const w = window as unknown as { customCards?: unknown[] };
w.customCards = w.customCards || [];
w.customCards.push({ type: 'family-hub-card', name: 'Family Hub', description: 'Glassy, themeable family planner for wall panels.', preview: false });
console.info(`%c FAMILY-HUB %c v${VERSION} `, 'background:#0b5fa5;color:#fff;border-radius:3px 0 0 3px;padding:2px 6px', 'background:#ffd166;color:#0b2236;border-radius:0 3px 3px 0;padding:2px 6px');
