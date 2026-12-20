/* ------------------------------------------------------------------ *
 * The health sheet (R1.5): everything the panel depends on, each with a tick or a plain word, in one place behind the PIN
 * (More, House info, the cog: Settings, Health). "Self-diagnosing", for a parent and for Claude.
 *
 * Two halves:
 *  - `readHealth()`: the few things that must be asked for (whether the internet answers, the newest nightly snapshot, the health
 *    log's lines from every screen, and whether a newer build is waiting). Each read has its own time limit and never throws.
 *  - `healthGroups()`: the rows themselves, from what Home Assistant's states already say, what this screen knows of itself
 *    (R1.2's house, R1.3's watchdog, R1.4's build) and those reads. Pure, so the tests can feed it anything.
 *
 * Nothing here changes anything: it only reads. A row is `ok` (a tick), `warn` (worth a look), `bad` (not working) or `wait`
 * (being checked, or waiting on something else). Colour is never the only cue: every row says what it means in words.
 * ------------------------------------------------------------------ */

import { TICK_FIELDS, TICK_SCRIPT } from './practice';
import { SPEND_FIELDS, SPEND_SCRIPT } from './spend';
import { houseUp, heardAt } from './house';
import { reachable } from './online';
import { agoWords, clockGap, forWords, isWall, screenId } from './trust';
import { lastReload, loadedFrom, buildShort, watchdog, WAIT_SAY, WHY_SAY, type Why } from './watchdog';
import { houseVoice, voiceCap, voiceInUse, voiceUsed } from './voice';
import { fmtTime, sameDay } from './dates';
import { accentOf, ownVoice, pickVoice } from './util';
import { kidEntities, type FamilyHubConfig, type Hass, type HassEntity } from './types';
import { camState, readMedia, seenDevice, type MediaRead } from './presence';
import { picsWords } from './picsnight';
import { picsHeld } from './pics';
import { autoStates, readAutos, type AutoKey, type HeldAutos } from './autos';
import { approveOn, askList } from './approve';
import { CUE_SCRIPT, cuesOn } from './cues';
import { artListOf } from './artlib';
import { notesListOf } from './notes';

export type Mark = 'ok' | 'warn' | 'bad' | 'wait';
export interface HealthRow { id: string; name: string; mark: Mark; words: string;
  /** (batch 25) names in the words that open the section of Settings holding their "Update it" */ links?: { key: AutoKey; name: string }[];
  /** (batch 25) the row's one write control (the note reminders, which have no section): drawn only on a screen that can save */ act?: { key: AutoKey; label: string } }
export interface HealthGroup { id: string; title: string; rows: HealthRow[] }
export interface LogLine { day: string; screen: string; words: string }
/** What had to be asked for. `undefined`: not answered yet; 'error': could not be read. */
export interface HealthReads { at: number; /** the wall's frame counts, newest first, at most nine (batch 18) */ frames?: string[] | 'error'; internet?: boolean; /** this screen's camera and microphone: found, and allowed (never opened by the sheet) */ media?: MediaRead; snap?: string | null | 'error'; log?: LogLine[] | 'error'; build?: string | 'error'; /** (batch 25) Home Assistant's copy of each automation the card writes; 'admin': this screen may not read them */ autos?: HeldAutos | 'error' | 'admin'; /** (batch 49, R-023) the helper that answers a spoken Ask question: the conversation agent of Ask's voice pipeline; null: no such pipeline */ pipe?: { engine: string } | null | 'error' }
/** What this screen knows of its calendars (the card's own record of when each was last read). */
export interface CalSeen { seen: Record<string, number>; since: number }

/** The two sites asked whether the internet answers: where a new build comes from, and the rain radar's. Either will do. */
export const NET_SITES = ['https://cdn.jsdelivr.net/', 'https://api.rainviewer.com/'];
/** A phone not heard from for this long is worth a look (an iPhone can be quiet for hours and still be fine). */
export const PHONE_QUIET_MS = 48 * 3_600_000;
/** The nightly snapshot runs at 2:15 am; after this time today's should be there. */
export const SNAP_DUE = 2 * 60 + 45;
const DAY_MS = 86_400_000;

const two = (n: number): string => String(n).padStart(2, '0');
const ymdOf = (d: Date): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const within = <T>(p: Promise<T>, ms: number): Promise<T> => new Promise<T>((ok, no) => { const t = window.setTimeout(() => no(new Error('slow')), ms); p.then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }); });
const stamp = (e: HassEntity | undefined): number => { const t = Date.parse(String(e?.last_updated ?? e?.last_changed ?? '')); return Number.isFinite(t) ? t : 0; };
const nameOf = (h: Hass, id: string): string => String(h.states[id]?.attributes?.friendly_name ?? id.split('.')[1] ?? id);
const gone = (e: HassEntity | undefined): boolean => !e || e.state === 'unavailable';
/** "today", "yesterday", or "Tue 18 Nov" */
export const dayWords = (d: Date, now: Date): string => {
  if (sameDay(d, now)) return 'today';
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (sameDay(d, y)) return 'yesterday';
  return `${d.toLocaleDateString('en-AU', { weekday: 'short' })} ${d.getDate()} ${d.toLocaleDateString('en-AU', { month: 'short' })}`;
};
const dateOf = (ymd: string): Date => { const [y, m, d] = ymd.split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
/** A line of the health log: "2026-11-17 ab12 reloaded at 03:00: the nightly fresh start" */
const LINE = /^(\d{4}-\d{2}-\d{2}) ([a-z0-9]{4}) ((?:reloaded|held back).*)$/;
export const parseLogLine = (summary: string): LogLine | null => { const m = LINE.exec(summary.trim()); return m ? { day: m[1], screen: m[2], words: m[3] } : null; };

/* ---------------- the frame count (batch 18 of the December review, from R-119) ---------------- */
// On the wall only: a press on the health sheet closes Settings, waits 3 s, counts frames for 5 s on whatever page shows, and writes one line
// to the health log. Its words start "frames at", so the reload rows never read it. Removed at the release candidate, once the readings round
// batch 11 are in the state document.
export interface FrameReading { n: number; gap: number; page: string; look: string; dark: boolean; calm: boolean; reduce: boolean; at: number }
export const FRAME_MS = 5000, FRAME_WAIT_MS = 3000, FRAME_KEEP = 9;
const FRAMES = /^(\d{4}-\d{2}-\d{2}) ([a-z0-9]{4}) (frames at .*)$/;
const hhmm = (d: Date): string => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const frameWords = (r: FrameReading): string => `frames at ${hhmm(new Date(r.at))}: ${r.n} in 5 s (${Math.round(r.n / (FRAME_MS / 1000))} a second), longest gap ${r.gap} ms, on ${r.page} (${r.look}, ${r.dark ? 'dark' : 'light'}${r.calm ? ', calm' : ''}${r.reduce ? ', reduced motion' : ''})`;
/** Counts frames for `ms` (and the longest gap between two); gives up a few seconds late if the page is hidden and draws nothing. */
export const countFrames = (ms = FRAME_MS): Promise<{ n: number; gap: number }> => new Promise((res) => {
  let n = 0, gap = 0, done = false; const start = performance.now(); let last = start;
  const end = (): void => { if (!done) { done = true; res({ n, gap: Math.round(gap) }); } };
  const step = (t: number): void => { if (done) return; n++; gap = Math.max(gap, t - last); last = t; if (t - start >= ms) end(); else requestAnimationFrame(step); };
  requestAnimationFrame(step); window.setTimeout(end, ms + 3000);
});
export async function writeFrames(hass: Hass, cfg: FamilyHubConfig, r: FrameReading): Promise<boolean> {
  const list = logList(cfg); if (!list) return false;
  await hass.callService('todo', 'add_item', { item: `${ymdOf(new Date(r.at))} ${screenId()} ${frameWords(r)}`, description: JSON.stringify({ v: 1, k: 'frames', ...r }) }, { entity_id: list });
  return true;
}

/* ---------------- what must be asked for ---------------- */

/** The list the health log is written to (as the watchdog writes it): `health.log`, else the use log. */
export const logList = (cfg: FamilyHubConfig): string | undefined => cfg.health?.log ?? cfg.health?.use_log;

/** Asks for everything at once; each part has its own limit and its own failure. */
export async function readHealth(hass: Hass | undefined, cfg: FamilyHubConfig, now = Date.now()): Promise<HealthReads> {
  const out: HealthReads = { at: now };
  const items = async (list: string): Promise<{ summary: string; description?: string | null }[]> =>
    (await within(hass!.callWS<{ items: { summary: string; description?: string | null }[] }>({ type: 'todo/item/list', entity_id: list }), 8000)).items ?? [];
  const jobs: Promise<void>[] = [];
  jobs.push(Promise.all(NET_SITES.map((u) => reachable(u, 6000))).then((r) => { out.internet = r.some(Boolean); }, () => { out.internet = false; }));
  const backup = cfg.health?.backup;
  if (backup) jobs.push((async () => {
    if (!hass || !houseUp()) { out.snap = 'error'; return; }
    try {
      const days = (await items(backup)).filter((i) => /^\d{4}-\d{2}-\d{2}$/.test(i.summary) && String(i.description ?? '').startsWith('snap ')).map((i) => i.summary).sort();
      out.snap = days.length ? days[days.length - 1] : null;
    } catch { out.snap = 'error'; }
  })());
  const log = logList(cfg);
  if (log) jobs.push((async () => {
    if (!hass || !houseUp()) { out.log = 'error'; return; }
    try {
      const from = ymdOf(new Date(now - 6 * DAY_MS));
      const all = await items(log);
      out.log = all.map((i) => parseLogLine(i.summary)).filter((l): l is LogLine => !!l && l.day >= from).reverse()
        .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0)).slice(0, 8);
      if (isWall()) out.frames = all.map((i) => FRAMES.exec(i.summary.trim())).filter((m): m is RegExpExecArray => !!m).map((m) => `${m[1]}, ${m[3]}`).reverse().slice(0, FRAME_KEEP);
    } catch { out.log = 'error'; if (isWall()) out.frames = 'error'; }
  })());
  jobs.push((async () => {
    if (!hass || !houseUp()) { out.autos = 'error'; return; }
    if (hass.user && !hass.user.is_admin) { out.autos = 'admin'; return; }
    try { out.autos = await within(readAutos(hass), 8000); } catch { out.autos = 'error'; }
  })());
  const pipe = cfg.chat?.agent ? cfg.chat.pipeline : undefined;
  if (pipe) jobs.push((async () => {
    if (!hass || !houseUp()) { out.pipe = 'error'; return; }
    try {
      const all = await within(hass.callWS<{ pipelines?: { id: string; conversation_engine?: string }[] }>({ type: 'assist_pipeline/pipeline/list' }), 8000);
      const mine = (all.pipelines ?? []).find((x) => x.id === pipe);
      out.pipe = mine ? { engine: String(mine.conversation_engine ?? '') } : null;
    } catch { out.pipe = 'error'; }
  })());
  jobs.push(within(readMedia(), 4000).then((m) => { out.media = m; }, () => { /* the rows say Checking… */ }));
  jobs.push((async () => {
    if (!houseUp()) { out.build = 'error'; return; }
    try { out.build = await within(watchdog.checkBuild(), 12_000); } catch { out.build = 'error'; }
  })());
  await Promise.all(jobs);
  return out;
}

/* ---------------- the rows ---------------- */

/** Every speaker the panel uses: those in the house map (and its zones), else the configured players; and each child's own.
 *  (With a map, the configured players are often the same speakers under their own integration's names: the map's are the ones played to.) */
export function speakersOf(cfg: FamilyHubConfig): string[] {
  const ids: string[] = [];
  for (const f of cfg.music_map ?? []) for (const r of f.rooms ?? []) { if (r.player) ids.push(r.player); for (const z of r.zones ?? []) if (z.player) ids.push(z.player); }
  if (!ids.length) ids.push(...(cfg.music_players ?? []));
  for (const k of cfg.kids ?? []) if (k.speaker) ids.push(k.speaker);
  return [...new Set(ids.filter((x) => typeof x === 'string' && x.startsWith('media_player.')))];
}

/** Every phone Home Assistant sends to for the panel, and what for. */
export function phonesOf(cfg: FamilyHubConfig): { service: string; uses: string[] }[] {
  const m = new Map<string, string[]>();
  const add = (list: string[] | undefined, what: string): void => { for (const s of list ?? []) if (typeof s === 'string' && s.startsWith('notify.')) { const u = m.get(s) ?? []; if (!u.includes(what)) u.push(what); m.set(s, u); } };
  add(cfg.digest?.notify, 'the evening digest');
  add(cfg.approve?.notify, 'approvals');
  add(cfg.emergency?.notify, 'the emergency alert');
  return [...m].map(([service, uses]) => ({ service, uses }));
}
const listWords = (a: string[]): string => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

/** When Home Assistant last heard from a phone's app: the newest of its device's entities (or, failing that, those named after it). */
export function phoneHeard(hass: Hass, service: string): { name: string; at: number } {
  const id = service.replace(/^notify\./, '').replace(/^mobile_app_/, '');
  const dev = Object.values(hass.devices ?? {}).find((d) => slug(String(d.name_by_user ?? d.name ?? '')) === id || slug(String(d.name ?? '')) === id);
  let at = 0;
  const ids = dev ? Object.values(hass.entities ?? {}).filter((e) => e.device_id === dev.id).map((e) => e.entity_id) : [];
  if (!ids.length) ids.push(...Object.keys(hass.states).filter((e) => e === `device_tracker.${id}` || e.startsWith(`sensor.${id}_`)));
  for (const e of ids) { const s = hass.states[e]; if (!gone(s)) at = Math.max(at, stamp(s)); }
  const tracker = hass.states[`device_tracker.${id}`];
  return { name: String(dev?.name_by_user ?? dev?.name ?? tracker?.attributes?.friendly_name ?? id), at };
}

export interface HealthInput {
  hass: Hass | undefined; cfg: FamilyHubConfig; reads: HealthReads | null; cals: CalSeen; version: string; now?: number;
  /** what this screen knows of itself; the tests pass their own */
  self?: { up?: boolean; heard?: number; screen?: string; wall?: boolean; loadedAt?: number; memory?: number; from?: ReturnType<typeof loadedFrom>;
    last?: { at: number; why: Why; note?: string } | null; wish?: string; wait?: string;
    cam?: ReturnType<typeof camState>; seenCam?: ReturnType<typeof seenDevice>; seenMic?: ReturnType<typeof seenDevice>; /** this screen's time zone */ zone?: string };
}

export function healthGroups(i: HealthInput): HealthGroup[] {
  const { hass, cfg, reads, cals, version } = i, now = i.now ?? Date.now(), today = new Date(now);
  const me = {
    up: houseUp(), heard: heardAt(), screen: screenId(), wall: isWall(),
    loadedAt: typeof performance !== 'undefined' && performance.timeOrigin ? performance.timeOrigin : now,
    memory: Number((typeof performance !== 'undefined' ? (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory?.usedJSHeapSize : 0) ?? 0),
    from: loadedFrom(), last: lastReload(), wish: watchdog.state.wish, wait: watchdog.state.wait,
    cam: camState(), seenCam: seenDevice('camera'), seenMic: seenDevice('microphone'),
    ...i.self,
  };
  const groups: HealthGroup[] = [];
  const away: HealthRow = { id: 'away', name: 'Not checked', mark: 'wait', words: 'Can’t be checked while Home Assistant isn’t answering.' };
  const ha = !!hass && me.up;

  // Home Assistant and the internet
  const downMin = Math.max(1, Math.round((now - me.heard) / 60_000));
  const ver = hass?.config?.version;
  groups.push({ id: 'house', title: 'Home Assistant and the internet', rows: [
    me.up ? { id: 'ha', name: 'Home Assistant', mark: 'ok', words: `Answering${ver ? ` (version ${ver})` : ''}.` }
      : { id: 'ha', name: 'Home Assistant', mark: 'bad', words: `Not answering since ${sameDay(new Date(me.heard), today) ? '' : `${dayWords(new Date(me.heard), today)} `}${fmtTime(new Date(me.heard))} (${forWords(downMin)}). The panel shows what it last had, and reconnects by itself.` },
    reads?.internet === undefined ? { id: 'net', name: 'The internet', mark: 'wait', words: 'Checking…' }
      : reads.internet ? { id: 'net', name: 'The internet', mark: 'ok', words: 'Answering.' }
        : { id: 'net', name: 'The internet', mark: 'bad', words: 'Not answering. The rain radar, the wind map, the house voice, Ask and new builds need it; the rest of the panel does not.' },
  ] });

  // the calendars, as this screen last read them
  const calRows: HealthRow[] = [];
  const limit = (cfg.health?.calendar_minutes ?? 30) * 60_000;
  for (const c of cfg.calendars ?? []) {
    const s = hass?.states[c.entity], name = c.name ?? (s?.attributes?.friendly_name as string | undefined) ?? 'A calendar', at = cals.seen[c.entity], id = `cal:${c.entity}`;
    if (!ha) continue;
    if (gone(s)) calRows.push({ id, name, mark: 'bad', words: 'Can’t be reached in Home Assistant.' });
    else if (at === undefined) calRows.push({ id, name, mark: now - cals.since > limit ? 'warn' : 'wait', words: 'Not read on this screen yet.' });
    else if (now - at > limit) calRows.push({ id, name, mark: 'warn', words: `Not read for ${forWords(Math.floor((now - at) / 60_000))}.` });
    else calRows.push({ id, name, mark: 'ok', words: `Read ${agoWords(Math.floor((now - at) / 60_000))}.` });
  }
  if (cfg.calendars?.length) groups.push({ id: 'cals', title: 'Calendars', rows: ha ? calRows : [away] });

  // the speakers
  // one row per speaker: the same speaker named twice (its own integration's name and Music Assistant's) is shown once
  const spk = speakersOf(cfg).filter((e, n, all) => !hass || all.findIndex((x) => nameOf(hass, x).toLowerCase() === nameOf(hass, e).toLowerCase()) === n);
  if (spk.length) groups.push({ id: 'speakers', title: 'Speakers', rows: !ha ? [away] : spk.map((e) => { const s = hass!.states[e], name = nameOf(hass!, e);
    return gone(s) ? { id: `spk:${e}`, name, mark: 'bad' as Mark, words: 'Can’t be reached.' } : { id: `spk:${e}`, name, mark: 'ok' as Mark, words: s!.state === 'playing' ? 'Answering, playing now.' : 'Answering.' }; }) });

  // the house voice
  const v = cfg.voice, hv = houseVoice();
  if (v?.tts) {
    const s = hass?.states[v.tts], who = voiceInUse(v)?.name, used = voiceUsed(), cap = voiceCap(), name = `The house voice${who ? ` (${who})` : ''}`;
    const rows: HealthRow[] = [];
    if (!ha) rows.push(away);
    else if (gone(s)) rows.push({ id: 'voice', name, mark: 'bad', words: 'Not available in Home Assistant: the screen’s own voice speaks instead.' });
    else rows.push({ id: 'voice', name, mark: 'ok', words: 'Ready. It is made on the internet: with the internet down, only lines said before can play.' });
    if (hv) rows.push(used >= cap ? { id: 'allowance', name: 'Today’s allowance', mark: 'warn', words: `Used up (${used.toLocaleString('en-AU')} of ${cap.toLocaleString('en-AU')} new characters): new lines are spoken in the screen’s own voice until midnight.` }
      : { id: 'allowance', name: 'Today’s allowance', mark: 'ok', words: `${used.toLocaleString('en-AU')} of ${cap.toLocaleString('en-AU')} new characters used.` });
    groups.push({ id: 'voice', title: 'The voice', rows });
  }

  // the phones Home Assistant sends to
  const ph = phonesOf(cfg);
  if (ph.length) groups.push({ id: 'phones', title: 'Phones', rows: !ha ? [away] : ph.map((p) => {
    const svc = p.service.replace(/^notify\./, ''), known = !!hass!.services?.notify?.[svc], heard = phoneHeard(hass!, p.service), id = `phone:${svc}`, what = listWords(p.uses);
    if (!known) return { id, name: heard.name, mark: 'bad' as Mark, words: `Home Assistant no longer knows this phone, so ${what} can’t reach it.` };
    if (!heard.at) return { id, name: heard.name, mark: 'ok' as Mark, words: `Home Assistant can send to it (${what}).` };
    const quiet = now - heard.at;
    return quiet > PHONE_QUIET_MS ? { id, name: heard.name, mark: 'warn' as Mark, words: `Not heard from for ${Math.floor(quiet / DAY_MS)} days: it may be off, or its Home Assistant app signed out. It gets ${what}.` }
      : { id, name: heard.name, mark: 'ok' as Mark, words: `Last heard from ${agoWords(Math.max(0, Math.floor(quiet / 60_000)))}. It gets ${what}.` };
  }) });

  // the nightly snapshot of points
  if (cfg.health?.backup) {
    const snap = reads?.snap, dueDay = new Date(today); if (today.getHours() * 60 + today.getMinutes() < SNAP_DUE) dueDay.setDate(dueDay.getDate() - 1);
    const due = ymdOf(dueDay);
    const row: HealthRow = snap === undefined ? { id: 'snap', name: 'The nightly snapshot', mark: 'wait', words: 'Checking…' }
      : snap === 'error' ? { id: 'snap', name: 'The nightly snapshot', mark: 'wait', words: ha ? 'Couldn’t be read just now.' : 'Can’t be read while Home Assistant isn’t answering.' }
        : snap === null ? { id: 'snap', name: 'The nightly snapshot', mark: 'bad', words: 'There isn’t one yet: the snapshot at 2:15 am has not run.' }
          : snap >= due ? { id: 'snap', name: 'The nightly snapshot', mark: 'ok', words: `Points and the jar copied ${dayWords(dateOf(snap), today) === 'today' ? 'last night' : dayWords(dateOf(snap), today)} (${snap}).` }
            : { id: 'snap', name: 'The nightly snapshot', mark: 'bad', words: `The newest is from ${dayWords(dateOf(snap), today)} (${snap}): the snapshot at 2:15 am has not run since.` };
    groups.push({ id: 'backup', title: 'Backups', rows: [row] });
  }

  // (batch 25, R-040) the automations the card writes, and the two installed by hand from what it gives: each compared with what the card
  // would write now. It reads and names; each name opens the section whose card holds "Update it" (the note reminders, with no section,
  // are written from the row). Nothing is updated by itself.
  { const row = autosRow(hass, cfg, reads?.autos, ha), tick = tickRow(hass, cfg, ha), spend = spendRow(hass, cfg, ha);
    // (batch 76) the night's pictures for new jobs, rewards and events: last night's count and requests
    const pw = picsWords(hass, cfg, picsHeld()), pics: HealthRow | null = pw ? { id: 'pics', name: 'Pictures', ...pw } : null;
    // (batch 49, R-127, R-023) what Home Assistant must hold for the panel's taps to work: each script it calls, each helper and list it
    // reads or writes, and that Ask's helper cannot control the house
    const rows = [row, scriptsRow(hass, cfg, ha), helpersRow(hass, cfg, ha), tick, spend, askRow(hass, cfg, reads?.pipe, ha), pics].filter((r): r is HealthRow => !!r);
    if (rows.length) groups.push({ id: 'autos', title: 'Scripts and automations', rows }); }

  // this screen
  const screen: HealthRow[] = [];
  const mb = me.memory > 0 ? `, using ${Math.round(me.memory / 1e6)} MB` : '';
  screen.push({ id: 'screen', name: 'This screen', mark: 'ok', words: `Called ${me.screen}${me.wall ? ', the wall panel' : ''}. This page loaded ${dayWords(new Date(me.loadedAt), today) === 'today' ? '' : `${dayWords(new Date(me.loadedAt), today)} `}at ${fmtTime(new Date(me.loadedAt))}${mb}.` });
  // (batch 49, R-131) who this screen is signed in as, and what a screen that is not an administrator cannot do
  const u = hass?.user;
  if (u) screen.push(u.is_admin ? { id: 'admin', name: 'Its sign-in', mark: 'ok', words: `Signed in as ${u.name}, an administrator: this screen can save Settings and write the automations.` }
    : { id: 'admin', name: 'Its sign-in', mark: me.wall ? 'warn' : 'ok', words: `Signed in as ${u.name}, who is not an administrator: this screen cannot save Settings and cannot write or check the automations.${me.wall ? ' The wall panel also chooses the night’s pictures and checks the nightly artwork, which need an administrator.' : ''}` });
  // (batch 49, R-011, R-021) this screen's clock against Home Assistant's time zone: every "is it today?" is asked of the screen's own clock
  { const zone = hass?.config?.time_zone, g = clockGap(zone, now, i.self?.zone);
    if (g && g.gap === 0) screen.push({ id: 'clock', name: 'Its clock', mark: 'ok', words: g.mine === zone ? `In Home Assistant’s time zone (${zone}).` : `In ${g.mine}: the same time as Home Assistant’s (${zone}).` });
    else if (g) { const m = Math.abs(g.gap), hrs = Math.floor(m / 60), far = `${hrs ? `${hrs} hour${hrs === 1 ? '' : 's'}` : ''}${hrs && m % 60 ? ' ' : ''}${m % 60 ? `${m % 60} min` : ''}`;
      screen.push({ id: 'clock', name: 'Its clock', mark: 'warn', words: `${far} ${g.gap > 0 ? 'ahead of' : 'behind'} Home Assistant’s (this screen is in ${g.mine}, the house in ${zone}): “today”, the medicine times, bin night and a new event’s time can be wrong on this screen. Set this device’s time zone to the house’s.` }); }
    else if (ha) screen.push({ id: 'clock', name: 'Its clock', mark: 'wait', words: 'Can’t be checked: Home Assistant has not said its time zone.' }); }
  const f = me.from;
  screen.push(f.where === 'jsdelivr' ? { id: 'build', name: 'This build', mark: 'warn', words: `${version} (${f.name}), loaded from jsDelivr: it needs the internet to start. A deploy copies it into Home Assistant.` }
    : { id: 'build', name: 'This build', mark: 'ok', words: `${version}${f.name ? ` (${f.name})` : ''}, loaded from ${f.where === 'house' ? 'Home Assistant' : 'its own address'}.` });
  const next = reads?.build;
  screen.push(next === undefined ? { id: 'next', name: 'A newer build', mark: 'wait', words: 'Checking…' }
    : next === 'error' ? { id: 'next', name: 'A newer build', mark: 'wait', words: ha ? 'Couldn’t be checked just now.' : 'Can’t be checked while Home Assistant isn’t answering.' }
      : next ? { id: 'next', name: 'A newer build', mark: 'wait', words: `Waiting (${buildShort(next)}): this screen takes it by itself at its next quiet moment.` }
        : { id: 'next', name: 'A newer build', mark: 'ok', words: 'None waiting: this is the build the dashboard names.' });
  const last = me.last;
  screen.push(!last ? { id: 'reload', name: 'Its last reload', mark: 'ok', words: 'It has not needed to reload itself.' }
    : { id: 'reload', name: 'Its last reload', mark: 'ok', words: `${dayWords(new Date(last.at), today).replace(/^./, (c) => c.toUpperCase())} at ${fmtTime(new Date(last.at))}: ${WHY_SAY[last.why] ?? last.why}.` });
  const wish = me.wish as Why | '', wait = me.wait;
  screen.push(wait === 'held back' && wish ? { id: 'watch', name: 'Its watchdog', mark: 'bad', words: `Held back a reload (${WHY_SAY[wish]}): it has reloaded too often today. A person should look.` }
    : wish ? { id: 'watch', name: 'Its watchdog', mark: 'wait', words: `Will reload (${WHY_SAY[wish]})${wait ? `, waiting ${WAIT_SAY[wait] ?? wait}` : ''}.` }
      : { id: 'watch', name: 'Its watchdog', mark: 'ok', words: 'Watching: nothing to do.' });
  screen.push(...mediaRows(cfg, reads?.media, me.cam, me.seenCam, me.seenMic, now, me.wall));
  screen.push(voiceRow(!!hv));
  // (batch 18) the wall's frame counts, newest first; the kill criterion in force is the touch bloom taking the wall under 50 a second
  if (me.wall && logList(cfg)) {
    const fr = reads?.frames, low = Array.isArray(fr) && fr.length > 0 && Number(/\((\d+) a second\)/.exec(fr[0])?.[1] ?? 99) < 50;
    screen.push(fr === undefined ? { id: 'frames', name: 'Frame count', mark: 'wait', words: 'Checking…' }
      : fr === 'error' ? { id: 'frames', name: 'Frame count', mark: 'wait', words: 'The health log couldn’t be read just now.' }
        : !fr.length ? { id: 'frames', name: 'Frame count', mark: 'ok', words: 'Not counted yet. Press “Count frames”, then leave the screen as it is (or tap, or draw) for eight seconds.' }
          : { id: 'frames', name: 'Frame count', mark: low ? 'warn' : 'ok', words: `${fr.join('; ')}.${low ? ' The newest is under 50 a second.' : ''}` });
  }
  groups.push({ id: 'screen', title: 'This screen', rows: screen });

  // the health log: what every screen has written this week
  if (logList(cfg)) {
    const log = reads?.log;
    const rows: HealthRow[] = log === undefined ? [{ id: 'log', name: 'Reloads', mark: 'wait', words: 'Checking…' }]
      : log === 'error' ? [{ id: 'log', name: 'Reloads', mark: 'wait', words: ha ? 'The health log couldn’t be read just now.' : 'Can’t be read while Home Assistant isn’t answering.' }]
        : !log.length ? [{ id: 'log', name: 'Reloads', mark: 'ok', words: 'No screen has reloaded itself this week.' }]
          : log.map((l, n) => {
            // one fault healed by a reload is the watchdog working; two on one screen in a day, or a reload held back, needs a person
            const held = l.words.startsWith('held back'), fault = (x: LogLine): boolean => x.words.startsWith('reloaded') && !/the nightly fresh start|a new build was ready/.test(x.words);
            const again = fault(l) && log.filter((x) => x.day === l.day && x.screen === l.screen && fault(x)).length > 1;
            return { id: `log:${n}`, name: `${dayWords(dateOf(l.day), today).replace(/^./, (c) => c.toUpperCase())}, ${l.screen === me.screen ? 'this screen' : `screen ${l.screen}`}`, mark: (held ? 'bad' : again ? 'warn' : 'ok') as Mark,
              words: `${l.words.replace(/^./, (c) => c.toUpperCase())}${again ? ' (more than once that day: worth a look)' : held ? ' (a person should look)' : ''}.` };
          });
    groups.push({ id: 'log', title: 'Every screen, this week', rows });
  }
  return groups;
}

const AUTO_ROW = 'Scripts and automations';
/** The row: null when the card writes nothing in this house and Home Assistant holds none of them. */
/** (batch 35, R-028) Whether a tick and its points are one act: the house's `script.fh_tick` (docs/home-assistant/fh_tick.yaml), there,
 *  available and taking every field the panel sends. Without it each tick is today's two calls. Shown only where children are set up. */
export function tickRow(hass: Hass | undefined, cfg: FamilyHubConfig, ha: boolean): HealthRow | null {
  if (!cfg.kids?.length) return null;
  const name = 'Ticks and points';
  if (!ha || !hass) return { id: 'tick', name, mark: 'wait', words: 'Can’t be checked while Home Assistant isn’t answering.' };
  const st = hass.states[`script.${TICK_SCRIPT}`], f = (hass.services?.script?.[TICK_SCRIPT] as { fields?: Record<string, unknown> } | undefined)?.fields;
  if (!st) return { id: 'tick', name, mark: 'warn', words: `Each tick is two calls, so a failed second one can leave a job ticked without its points. In Home Assistant: add the script ${TICK_SCRIPT} from the panel’s instructions (docs/home-assistant/${TICK_SCRIPT}.yaml).` };
  if (st.state === 'unavailable' || !f || !TICK_FIELDS.every((k) => k in f)) return { id: 'tick', name, mark: 'warn', words: `The script ${TICK_SCRIPT} is there but can’t be used, so each tick is two calls. In Home Assistant: paste the script again from the panel’s instructions (docs/home-assistant/${TICK_SCRIPT}.yaml).` };
  // a child whose points are kept in a helper of another name is not the script's (it reads input_number.<id>_points): his ticks stay two calls
  const other = cfg.kids.filter((k) => { const e = kidEntities(k); return e.points !== `input_number.${e.slug}_points`; }).map((k) => k.name);
  if (other.length) return { id: 'tick', name, mark: 'warn', words: `A tick and its points are one act (the script ${TICK_SCRIPT}), except for ${other.join(' and ')}: his points are kept in a helper the script does not read, so his ticks are two calls.` };
  return { id: 'tick', name, mark: 'ok', words: `A tick and its points are one act (the script ${TICK_SCRIPT}).` };
}
/** (batch 36, R-028) Whether a spend and its reward are one act: the house's `script.fh_spend` (docs/home-assistant/fh_spend.yaml),
 *  there, available and taking every field the panel sends. Without it each spend is two calls (the line on the rewards list first). */
export function spendRow(hass: Hass | undefined, cfg: FamilyHubConfig, ha: boolean): HealthRow | null {
  if (!cfg.kids?.length) return null;
  const name = 'Spending points';
  if (!ha || !hass) return { id: 'spend', name, mark: 'wait', words: 'Can’t be checked while Home Assistant isn’t answering.' };
  const st = hass.states[`script.${SPEND_SCRIPT}`], f = (hass.services?.script?.[SPEND_SCRIPT] as { fields?: Record<string, unknown> } | undefined)?.fields;
  if (!st) return { id: 'spend', name, mark: 'warn', words: `Each spend is two calls, so a failed second one can leave a reward owed without its points taken. In Home Assistant: add the script ${SPEND_SCRIPT} from the panel’s instructions (docs/home-assistant/${SPEND_SCRIPT}.yaml).` };
  if (st.state === 'unavailable' || !f || !SPEND_FIELDS.every((k) => k in f)) return { id: 'spend', name, mark: 'warn', words: `The script ${SPEND_SCRIPT} is there but can’t be used, so each spend is two calls. In Home Assistant: paste the script again from the panel’s instructions (docs/home-assistant/${SPEND_SCRIPT}.yaml).` };
  const other = cfg.kids.filter((k) => { const e = kidEntities(k); return e.points !== `input_number.${e.slug}_points`; }).map((k) => k.name);
  if (other.length) return { id: 'spend', name, mark: 'warn', words: `A spend and its reward are one act (the script ${SPEND_SCRIPT}), except for ${other.join(' and ')}: his points are kept in a helper the script does not read, so his spends are two calls.` };
  return { id: 'spend', name, mark: 'ok', words: `A spend and its reward are one act (the script ${SPEND_SCRIPT}).` };
}

export function autosRow(hass: Hass | undefined, cfg: FamilyHubConfig, held: HealthReads['autos'], ha: boolean): HealthRow | null {
  const name = AUTO_ROW, id = 'autos';
  if (!ha) return { id, name, mark: 'wait', words: 'Can’t be checked while Home Assistant isn’t answering.' };
  if (held === 'admin') return { id, name, mark: 'wait', words: 'Cannot be checked from this screen: Home Assistant shows them only to an administrator.' };
  if (held === undefined) return { id, name, mark: 'wait', words: 'Checking…' };
  if (held === 'error') return { id, name, mark: 'wait', words: 'Couldn’t be read just now.' };
  const all = autoStates(hass, cfg, held);
  if (!all.length) return null;
  const mine = all.filter((x) => x.def.home !== 'hand'), hand = all.filter((x) => x.def.home === 'hand');
  const off = mine.filter((x) => x.state !== 'same');
  const by = (b: string): string => (b ? `written by ${b}` : 'written by an earlier build');
  const odd = hand.filter((x) => x.state !== 'same' || x.off);
  const handWords = odd.length ? ` Installed by hand, so checked only: ${odd.map((x) => `${x.def.name} ${[x.state === 'missing' ? 'is not found under its own name' : x.state === 'changed' ? 'differs from what the card gives now' : '', x.off ? 'is switched off' : ''].filter(Boolean).join(' and ')}`).join('; ')}.` : '';
  // (batch 49, R-127) there, but switched off in Home Assistant: it does nothing until it is switched on again, whatever its text says
  const asleep = mine.filter((x) => x.state !== 'missing' && x.off);
  // a child's ask goes to the phones only while the approvals automation is there and on (approve.ts `askReady`)
  const noApprove = approveOn(cfg) && mine.some((x) => x.def.key === 'approve' && (x.state === 'missing' || x.off));
  const offWords = `${asleep.length ? ` Switched off in Home Assistant, so ${asleep.length === 1 ? 'it does' : 'they do'} nothing: ${asleep.map((x) => x.def.name).join('; ')}.` : ''}${noApprove ? ' Until Approve from a phone is there and on, a child’s ask is not sent to the phones: it asks for the PIN at the wall.' : ''}`;
  if (!off.length) return { id, name, mark: asleep.length ? 'warn' : 'ok', words: `${mine.length === 1 ? 'The one the card writes is' : `All ${mine.length} the card writes are`} as this build would write ${mine.length === 1 ? 'it' : 'them'}.${offWords}${handWords}` };
  const list = off.map((x) => `${x.def.name} (${x.state === 'missing' ? 'not set up yet' : by(x.by)})`).join('; ');
  const linked = off.filter((x) => x.def.home !== 'row' && x.def.home !== 'hand'), notes = off.find((x) => x.def.home === 'row');
  return { id, name, mark: 'warn',
    words: `${off.length === 1 ? 'Not as the card would write it now' : 'Not as the card would write them now'}: ${list}.${linked.length ? ` ${linked.length === 1 ? 'Its name opens' : 'Each name opens'} its card in Settings.` : ''}${notes ? ` ${notes.def.name} ${notes.state === 'missing' ? 'are set up' : 'are written'} from here.` : ''}${offWords}${handWords}`,
    links: linked.map((x) => ({ key: x.def.key, name: x.def.name })),
    ...(notes ? { act: { key: notes.def.key, label: notes.state === 'missing' ? 'Set it up' : 'Update it' } } : {}) };
}

/* ---------------- (batch 49, R-127, R-023) what Home Assistant must hold for a tap to work ---------------- */

const listed = (a: { id: string; what: string }[]): string => a.map((x) => `${x.id} (${x.what})`).join('; ');
const there = (hass: Hass, id: string): 'ok' | 'never' | 'unread' => { const s = hass.states[id]; return !s ? 'never' : s.state === 'unavailable' ? 'unread' : 'ok'; };

/** Each script the panel calls by name, with what it is for. `must`: something stops working without it; the others are used only when there. */
export function scriptsOf(hass: Hass | undefined, cfg: FamilyHubConfig): { id: string; what: string; must: boolean }[] {
  const out: { id: string; what: string; must: boolean }[] = [], add = (id: string | undefined, what: string, must = true): void => { if (id && id.startsWith('script.') && !out.some((x) => x.id === id)) out.push({ id, what, must }); };
  if (cfg.kids?.length) add('script.fh_add_points', 'the points for a tick, a spend and the end of term');
  if (hass?.states['timer.kitchen']) add('script.fh_timer_add', 'the kitchen timer’s start and its “+ minutes”');
  add(cfg.announce_script, 'the dinner call');
  if (cuesOn(cfg)) add(cfg.cues?.script ?? CUE_SCRIPT, 'the spoken cues');
  add(cfg.wall_exit, '“Leave the panel”');
  if (cfg.meds?.length) add('script.fh_med_record', 'one record of a dose, whichever screen writes it', false);
  if (cfg.music_player || cfg.music_players?.length || cfg.music_map?.length) add('script.fh_music_sleep', 'Music’s sleep fade', false);
  return out;
}
/** The scripts: there and answering. The two with a row of their own (a tick, a spend) are not repeated here. */
export function scriptsRow(hass: Hass | undefined, cfg: FamilyHubConfig, ha: boolean): HealthRow | null {
  const all = scriptsOf(hass, cfg), name = 'Scripts', id = 'scripts';
  if (!all.length) return null;
  if (!ha || !hass) return { id, name, mark: 'wait', words: 'Can’t be checked while Home Assistant isn’t answering.' };
  const gone = all.filter((x) => x.must && there(hass, x.id) === 'never'), dead = all.filter((x) => there(hass, x.id) === 'unread'), without = all.filter((x) => !x.must && there(hass, x.id) === 'never');
  const spare = without.length ? ` Not there, so the panel does without: ${listed(without)}.` : '';
  if (!gone.length && !dead.length) { const n = all.length - without.length; return { id, name, mark: 'ok', words: `${n === 1 ? 'The one the panel calls is' : `All ${n} the panel calls are`} there.${spare}` }; }
  const n = gone.length + dead.length;
  return { id, name, mark: 'bad', words: `${gone.length ? `Not in Home Assistant: ${listed(gone)}. ` : ''}${dead.length ? `There, but not answering: ${listed(dead)}. ` : ''}A tap that needs ${n === 1 ? 'it' : 'one of them'} fails until ${n === 1 ? 'it is' : 'they are'} back.${spare}` };
}

/** Each helper and list the panel reads or writes, with what it is for. A daily medicine's two helpers are marked (`med`): its reminder
 *  cannot show without them. */
export function helpersOf(cfg: FamilyHubConfig): { id: string; what: string; med?: boolean }[] {
  const out: { id: string; what: string; med?: boolean }[] = [], add = (id: string | undefined | false, what: string, med = false): void => { if (id && typeof id === 'string' && !out.some((x) => x.id === id)) out.push({ id, what, ...(med ? { med } : {}) }); };
  for (const k of cfg.kids ?? []) { const e = kidEntities(k), n = k.name;
    add(e.chores, `${n}’s jobs`); add(e.points, `${n}’s points`); add(e.lifetime, `${n}’s lifetime points`); add(e.streak, `${n}’s good days in a row`);
    add(e.avatar, `${n}’s character`); add(e.week, `${n}’s week`); add(e.goal, `${n}’s saving goal`); add(e.grow, `${n}’s practice count`); }
  if (cfg.kids?.length) { add('input_number.family_jar', 'the family jar'); add('todo.rewards_owed', 'rewards to hand over'); }
  add('timer.kitchen', 'the kitchen timer'); add('input_text.fh_panel_message', 'the dinner line and the timer’s alarm');
  add(cfg.groceries ?? 'todo.shopping_list', 'Groceries'); add(cfg.reminders, 'reminders'); add(notesListOf(cfg), 'Notes');
  if (approveOn(cfg)) add(askList(cfg), 'what is waiting for a parent');
  for (const m of cfg.meds ?? []) { add(`input_datetime.fh_med_${m.id}`, 'a daily medicine: when it was given', true); add(`input_text.fh_med_${m.id}_by`, 'a daily medicine: who gave it', true); }
  if (cfg.meds?.length) add(cfg.med_log, 'the medicine record');
  if (cfg.art) add(artListOf(cfg), 'the artwork’s record');
  add(cfg.voice?.count, 'the house voice’s count for today');
  add(cfg.health?.heartbeat, 'the wall panel’s heartbeat'); add(cfg.health?.backup, 'the nightly snapshot'); add(cfg.health?.log, 'the health log'); add(cfg.health?.use_log, 'the use counts');
  return out;
}
export function helpersRow(hass: Hass | undefined, cfg: FamilyHubConfig, ha: boolean): HealthRow | null {
  const all = helpersOf(cfg), name = 'Helpers and lists', id = 'helpers';
  if (!all.length) return null;
  if (!ha || !hass) return { id, name, mark: 'wait', words: 'Can’t be checked while Home Assistant isn’t answering.' };
  const never = all.filter((x) => there(hass, x.id) === 'never'), unread = all.filter((x) => there(hass, x.id) === 'unread');
  if (!never.length && !unread.length) return { id, name, mark: 'ok', words: `All ${all.length} answer.` };
  // a dose whose helpers are missing: two cases, never a silent one (the Medicine sheet says the same in its own row)
  const medNever = never.some((x) => x.med), medUnread = unread.some((x) => x.med);
  return { id, name, mark: 'warn', words: `${never.length ? `Not in Home Assistant: ${listed(never)}.` : ''}${never.length && unread.length ? ' ' : ''}${unread.length ? `There, but could not be read just now: ${listed(unread)}.` : ''}`
    + `${medNever ? ' Medicine reminders are not set up for a dose without its helpers: nothing shows for it at the top of the screen.' : ''}${medUnread ? ' A medicine that could not be read: ask a parent before giving.' : ''}`
    + ' What each is for does not work until Home Assistant has it.' };
}

/** (R-023) Ask's helper must not be able to control the house: a typed question goes to the configured helper, a spoken one to whatever
 *  helper Ask's voice pipeline names. Home Assistant marks a conversation helper that can control it (its first supported feature). */
const CONTROL = 1, BUILT_IN = /^(conversation\.home_assistant|homeassistant)$/;
export function askRow(hass: Hass | undefined, cfg: FamilyHubConfig, pipe: HealthReads['pipe'], ha: boolean): HealthRow | null {
  const agent = cfg.chat?.agent, name = 'Ask and the house', id = 'ask';
  if (!agent) return null;
  if (!ha || !hass) return { id, name, mark: 'wait', words: 'Can’t be checked while Home Assistant isn’t answering.' };
  const st = hass.states[agent];
  if (!st || st.state === 'unavailable') return { id, name, mark: 'bad', words: `Ask’s helper (${agent}) is ${st ? 'not answering' : 'not in Home Assistant'}, so Ask cannot answer.` };
  const controls = (e: string): boolean | null => (BUILT_IN.test(e) ? true : hass.states[e] ? (Number(hass.states[e].attributes.supported_features ?? 0) & CONTROL) === CONTROL : null);
  const fix = ' In Home Assistant: open that helper’s own settings and take away its control of Home Assistant.';
  if (controls(agent)) return { id, name, mark: 'warn', words: `Ask’s helper (${agent}) can control the house: a child’s question could switch things on or change the lists.${fix}` };
  if (!cfg.chat?.pipeline) return { id, name, mark: 'ok', words: 'Ask’s helper cannot control the house.' };
  if (pipe === undefined) return { id, name, mark: 'wait', words: 'Checking…' };
  if (pipe === 'error') return { id, name, mark: 'wait', words: 'Ask’s helper cannot control the house when a question is typed. Who answers a spoken one couldn’t be read just now.' };
  if (pipe === null) return { id, name, mark: 'warn', words: 'Ask’s helper cannot control the house when a question is typed. Its voice pipeline is not in Home Assistant, so a spoken question gets no answer.' };
  const spoken = pipe.engine === agent ? false : controls(pipe.engine);
  if (spoken) return { id, name, mark: 'warn', words: `A spoken question is answered by another helper (${pipe.engine}), which can control the house; a typed one is not. In Home Assistant: give Ask’s voice pipeline the helper that cannot.` };
  if (spoken === null) return { id, name, mark: 'warn', words: `Ask’s helper cannot control the house when a question is typed. A spoken one is answered by ${pipe.engine || 'a helper with no name'}, which could not be checked.` };
  return { id, name, mark: 'ok', words: 'Ask’s helper cannot control the house, typed or spoken.' };
}

/** (batch 49, R-011; the row of 0.38.28, moved here from the voice group) This screen's two voices: the browser's first choice (which may
 *  be made on the internet) and the best voice that lives on the screen itself, which is the one that speaks when the network is away.
 *  Australian or British is a tick; anything else, or none, is worth a look. Read from this screen, so shown while Home Assistant is away. */
export function voiceRow(house: boolean): HealthRow {
  const id = 'ownvoice', name = 'This screen’s own voice', role = house ? 'it speaks when the house voice can’t' : 'it does the speaking on this screen';
  const o = ownVoice(), acc = o ? accentOf(o.lang) : '', fine = (a: string): boolean => a === 'Australian' || a === 'British', short = (n: string): string => n.replace(/^Microsoft /, '');
  if (o === undefined) return { id, name, mark: 'warn', words: house ? 'This browser can’t speak: when the house voice can’t say something, nothing is said.' : 'This browser can’t speak: nothing is said aloud on this screen.' };
  if (o === null) return { id, name, mark: 'warn', words: `None in English on this screen: ${house ? 'when the house voice can’t say something, ' : ''}the browser chooses. Add the English (Australia) speech pack.` };
  if (o.local) return fine(acc) ? { id, name, mark: 'ok', words: `${short(o.name)} (${acc}): ${role}.${acc === 'British' ? ' No Australian voice on this screen.' : ''}` }
    : { id, name, mark: 'warn', words: `${short(o.name)} (${acc}): no Australian or British voice on this screen. Add the English (Australia) speech pack.` };
  // the first choice is made on the internet: with the network away the words are said by the best voice that lives on the screen
  let l: SpeechSynthesisVoice | null = null; try { l = pickVoice(speechSynthesis.getVoices().filter((x) => x.localService !== false)); } catch { /* none */ }
  const lacc = l ? accentOf(l.lang) : '', good = fine(acc) && !!l && fine(lacc);
  return { id, name, mark: good ? 'ok' : 'warn', words: `${short(o.name)} (${acc}, made on the internet): ${role}. With the network away ${l ? `${short(l.name)} (${lacc}), which lives on this screen, speaks instead` : 'no English voice lives on this screen, so the browser chooses'}.`
    + `${good ? '' : l && !fine(lacc) ? ' The voice on this screen is neither Australian nor British. Add the English (Australia) speech pack.' : !l ? ' Add the English (Australia) speech pack.' : ' No Australian or British voice comes first. Add the English (Australia) speech pack.'}` };
}

/** The sheet's summary: one line, and which rows it is about (so the problems are named at the top, wherever they sit below). */
export const healthSummary = (groups: HealthGroup[]): { mark: Mark; words: string; which: string } => {
  const all = groups.flatMap((g) => g.rows.map((r) => ({ ...r, g: g.title })));
  const bad = all.filter((r) => r.mark === 'bad'), warn = all.filter((r) => r.mark === 'warn'), wait = all.some((r) => r.mark === 'wait' && r.words === 'Checking…');
  const names = (rs: typeof all): string => { const n = rs.slice(0, 4).map((r) => (r.g === 'Every screen, this week' ? `the health log (${r.name.toLowerCase()})` : r.name === r.g || r.g === 'This screen' || r.g.startsWith('Home Assistant') ? r.name : `${r.name} (${r.g.toLowerCase()})`)); return `${n.join('; ')}${rs.length > 4 ? `; and ${rs.length - 4} more` : ''}`; };
  const which = [bad.length ? `Not working: ${names(bad)}.` : '', warn.length ? `Worth a look: ${names(warn)}.` : ''].filter(Boolean).join(' ');
  if (bad.length) return { mark: 'bad', words: `${bad.length === 1 ? 'One thing is' : `${bad.length} things are`} not working${warn.length ? `, and ${warn.length === 1 ? 'one is' : `${warn.length} are`} worth a look` : ''}.`, which };
  if (warn.length) return { mark: 'warn', words: `Everything is working. ${warn.length === 1 ? 'One thing is' : `${warn.length} things are`} worth a look.`, which };
  if (wait) return { mark: 'wait', words: 'Checking…', which };
  return { mark: 'ok', words: 'Everything the panel needs is answering.', which };
};

/** The rows as plain text (for Claude reading a real screen: `window.__fhHealth()`), one per line. */
export const healthText = (groups: HealthGroup[]): string =>
  groups.map((g) => `${g.title}\n${g.rows.map((r) => `  [${r.mark}] ${r.name}: ${r.words}`).join('\n')}`).join('\n');

/** This screen's camera (for camera wake) and microphone (for Ask's Tap to talk): what is there, whether the site may use it, and
 *  whether the camera is watching now. Something nothing uses is a tick whatever its state. */
export function mediaRows(cfg: FamilyHubConfig, m: MediaRead | undefined, cam: ReturnType<typeof camState>, seenCam: ReturnType<typeof seenDevice>, seenMic: ReturnType<typeof seenDevice>, now: number, wall = true): HealthRow[] {
  if (!m) return [{ id: 'camera', name: 'Its camera', mark: 'wait', words: 'Checking…' }, { id: 'mic', name: 'Its microphone', mark: 'wait', words: 'Checking…' }];
  const src = cfg.art?.presence ?? 'none', wake = src === 'camera';
  const notUsed = `${src === 'sensor' ? 'a sensor or a touch wakes' : 'a touch wakes'} the screensaver`;
  const camName = seenCam?.label ? ` (${seenCam.label})` : '';
  const camera: HealthRow = { id: 'camera', name: 'Its camera', mark: 'ok', words: '' };
  if (!wake) camera.words = m.camera.found ? `There${camName}, not used: ${notUsed}.` : `Not used: ${notUsed}.`;
  else if (!wall) camera.words = 'Not used on this screen: camera wake is for the screen marked as the wall panel only.';
  else if (cam.watching && now - cam.lookedAt < 10_000) camera.words = `Watching for people${camName}: a movement in front wakes the screensaver.`;
  else if (!m.secure || cam.fault === 'insecure') Object.assign(camera, { mark: 'bad', words: 'Can’t be used: the browser lends the camera only to a secure address (https). Until then only a touch wakes the screensaver.' });
  else if (!m.camera.found || cam.fault === 'nocamera') Object.assign(camera, { mark: 'bad', words: 'None found. Camera wake is on, so until one is plugged in only a touch wakes the screensaver.' });
  else if (m.camera.allowed === 'denied' || cam.fault === 'denied') Object.assign(camera, { mark: 'bad', words: 'Blocked for this site in the browser. Camera wake needs it: allow the camera in the browser’s site settings.' });
  else if (cam.fault === 'busy') Object.assign(camera, { mark: 'bad', words: 'Another app is using it, so it can’t watch. Close that app, or reload the page.' });
  else if (m.camera.allowed === 'prompt') Object.assign(camera, { mark: 'warn', words: 'Not allowed yet: the browser asks once, the first time it starts watching. Answer Allow on the screen.' });
  else Object.assign(camera, { mark: 'wait', words: 'Starting to watch…' });
  const ask = !!cfg.chat?.agent;
  const mic: HealthRow = { id: 'mic', name: 'Its microphone', mark: 'ok', words: '' };
  if (!ask) mic.words = 'Not used: Ask isn’t set up.';
  else if (!m.secure) Object.assign(mic, { mark: 'warn', words: 'Ask can only be typed here: the browser lends the microphone only to a secure address (https).' });
  else if (!m.microphone.found) Object.assign(mic, { mark: 'warn', words: 'None found: Ask can only be typed on this screen.' });
  else if (m.microphone.allowed === 'denied') Object.assign(mic, { mark: 'warn', words: 'Blocked for this site in the browser, so Ask’s Tap to talk can’t hear. Allow the microphone in the browser’s site settings.' });
  else if (m.microphone.allowed === 'prompt') Object.assign(mic, { mark: 'warn', words: 'Not allowed yet: the browser asks the first time someone taps Tap to talk. Tap it once and answer Allow, so a child isn’t asked.' });
  else mic.words = seenMic?.label ? `Ask hears through ${seenMic.label} (last used ${agoWords(Math.round((now - seenMic.at) / 60_000)).replace(/^just now$/, 'a moment ago')}).` : 'Ready for Ask’s Tap to talk; not used on this screen yet.';
  return [camera, mic];
}
