/* (batch 73's companion, batch 74: the owner's ask of 18 Dec) A parent can lock the screen: now (for 30 minutes, an hour, or until a parent
 * opens it) or at set times (meals). A locked shared screen shows the clock and "The screen is resting", keeps the alert button, and opens to
 * a parent's PIN. A parent's own screen never locks. A lock made now is kept on this screen and, where the asks list exists, as one line there
 * (`lock {…}`), so every shared screen follows it and a parent's phone can set or lift it. */
import type { Hass } from './types';
import { ymd } from './util';
import { fmtTime } from './dates';

/** A set time: "17:30" to "18:15", every day unless `days` (0 = Sunday) names some; `name` is what the screen says ("Dinner"). */
export interface RestTime { start: string; end: string; name?: string; days?: number[] }
/** A lock made now: `until` 0 means until a parent opens it; -1 is a lift (kept so that it beats an older lock). `at` is when it was made:
 *  the newest wins between this screen's own and the list's (a stale read never undoes a newer act). */
/** `art` (0.39.13, the owner's ask of 24 Dec): locked to the screensaver. The pictures come up at once and stay up; a touch shows the resting screen for a moment. */
export interface RestLock { until: number; at: number; art?: boolean }
export const newest = (a: RestLock | null | undefined, b: RestLock | null | undefined): RestLock | null => (!a ? b ?? null : !b ? a : b.at >= a.at ? b : a);
export interface Rest { on: boolean; until: number; name: string; key: string; art?: boolean }

export const REST_KEY = 'fh-rest';
export const REST_OPEN_KEY = 'fh-rest-open';
export const REST_PREFIX = 'lock ';
export const REST_SUMMARY = 'Family Hub: the screen is resting';
export const REST_FOR = [30, 60, 0] as const;
/** what a lock made on this screen shows, as last chosen here: '' the resting screen, 'art' the screensaver */
export const REST_SHOW_KEY = 'fh-rest-show';
export const restShow = (): boolean => { try { return localStorage.getItem(REST_SHOW_KEY) === 'art'; } catch { return false; } };
export const keepShow = (art: boolean): void => { try { if (art) localStorage.setItem(REST_SHOW_KEY, 'art'); else localStorage.removeItem(REST_SHOW_KEY); } catch { /* storage unavailable */ } };
/** locked to the screensaver: the pictures come back this long after the last touch */
export const REST_ART_IDLE_MS = 15_000;

export const restMins = (hhmm: string): number => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm)); return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
const mins = restMins;
const ls = <T>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
export const keptLock = (): RestLock | null => { const l = ls<RestLock | null>(REST_KEY, null); return l && typeof l.at === 'number' ? l : null; };
export const keepLock = (l: RestLock | null): void => { try { if (l) localStorage.setItem(REST_KEY, JSON.stringify(l)); else localStorage.removeItem(REST_KEY); } catch { /* storage unavailable */ } };
/** A set time a parent opened, kept by its occurrence (day and start) on this screen: it stays open to that time's end. */
export const openedTime = (): string => ls<string>(REST_OPEN_KEY, '');
export const openTime = (key: string): void => { try { localStorage.setItem(REST_OPEN_KEY, JSON.stringify(key)); } catch { /* storage unavailable */ } };

/** The set time this moment falls in (a time past midnight belongs to the day it started), or null. */
export const timeNow = (times: RestTime[] | undefined, now: Date): { t: RestTime; key: string; end: number } | null => {
  const m = now.getHours() * 60 + now.getMinutes();
  for (const t of times ?? []) {
    const a = mins(t.start), b = mins(t.end); if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) continue;
    const day = new Date(now); if (b < a && m < b) day.setDate(day.getDate() - 1);
    const inIt = b > a ? m >= a && m < b : m >= a || m < b;
    if (!inIt || (t.days?.length && !t.days.includes(day.getDay()))) continue;
    const end = new Date(day); end.setHours(Math.floor(b / 60), b % 60, 0, 0); if (b < a) end.setDate(end.getDate() + 1);
    return { t, key: `${ymd(day)} ${t.start}`, end: end.getTime() };
  }
  return null;
};
/** Whether the screen rests now: a lock made now that has not run out, else a set time this screen has not opened. */
export const restNow = (lock: RestLock | null, times: RestTime[] | undefined, now: Date, opened = openedTime()): Rest => {
  const t = now.getTime();
  if (lock && lock.until !== -1 && (lock.until === 0 || lock.until > t)) return { on: true, until: lock.until, name: '', key: `now ${lock.at}`, art: lock.art === true };
  const s = timeNow(times, now);
  if (s && s.key !== opened) return { on: true, until: s.end, name: s.t.name ?? '', key: s.key };
  return { on: false, until: 0, name: '', key: '' };
};

/* ---------- the shared line on the asks list ---------- */
interface Item { uid?: string; summary?: string; description?: string | null; status?: string }
const items = async (hass: Hass, list: string): Promise<Item[]> => (await hass.callWS<{ items: Item[] }>({ type: 'todo/item/list', entity_id: list })).items ?? [];
export const restParse = (d: string | null | undefined): RestLock | null => {
  const s = String(d ?? ''); if (!s.startsWith(REST_PREFIX)) return null;
  try { const v = JSON.parse(s.slice(REST_PREFIX.length)) as RestLock; return typeof v.at === 'number' && typeof v.until === 'number' ? v : null; } catch { return null; }
};
/** The newest lock line on the list, or null. A line ticked off in Home Assistant's own to-do list counts as lifted. */
export const readLock = async (hass: Hass, list: string): Promise<RestLock | null> =>
  (await items(hass, list)).map((i) => { const l = restParse(i.description); return l && i.status === 'completed' ? { ...l, until: -1 } : l; }).filter((l): l is RestLock => !!l).sort((a, b) => b.at - a.at)[0] ?? null;
/** Writes the lock or its lift (until -1) as the one line there: every older lock line goes once the new one is in. */
export const writeLock = async (hass: Hass, list: string, l: RestLock): Promise<void> => {
  const old = (await items(hass, list)).filter((x) => restParse(x.description) && x.uid);
  await hass.callService('todo', 'add_item', { item: l.until === -1 ? 'Family Hub: the screen is open' : REST_SUMMARY, description: REST_PREFIX + JSON.stringify(l) }, { entity_id: list });
  for (const i of old) await hass.callService('todo', 'remove_item', { item: i.uid }, { entity_id: list });
};
/** The words for how long: "until 6:15 pm", or "until a parent opens it". */
export const restUntil = (until: number): string => until ? `until ${fmtTime(new Date(until))}` : 'until a parent opens it';
