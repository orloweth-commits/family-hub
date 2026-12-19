/* ------------------------------------------------------------------ *
 * (batch 76) Pictures for what is new, each night: the part every page reads.
 *
 * A job, routine or practice item keeps its picture on its own line (`@icon:<emoji>`, as Settings' job editor writes it). A reward or an
 * event has no line of its own that every screen reads, so their pictures are kept in one completed line on the asks list:
 *   pics {"v":1,"p":{"r:ice cream trip":"🍦","e:swimming carnival":"🏊"},"night":"2026-12-19","by":"ab12","n":2,"calls":1,"tried":{}}
 * The card reads that line when the list changes (`setPics`); `picOf()` answers from it. A parent's own picture always wins: these are
 * read only after a reward's `icon` and before the keyword tables.
 * Nothing here calls Home Assistant (picsnight.ts does, at night, on the wall).
 * ------------------------------------------------------------------ */

export const PICS_PREFIX = 'pics ';
/** the line's own name on the asks list */
export const PICS_NAME = 'Family Hub pictures';
/** at most this many reward and event pictures are kept; the oldest go first */
export const PICS_KEEP = 200;

export interface PicsLine {
  v: 1;
  /** key to emoji: `r:<reward name>` and `e:<event title>`, both lower case */
  p: Record<string, string>;
  /** the house day the last run was for, the screen that claimed it and when */
  night?: string; by?: string; at?: number;
  /** last night's run: pictures given and requests made (0 or 1) */
  n?: number; calls?: number; /** last night's request had no answer (or no usable one) */ fail?: boolean; /** nights in a row with answers but none usable */ fails?: number;
  /** keys (jobs too: `j:<list>:<uid>`) whose answers were refused, and how many times */
  tried?: Record<string, number>;
}

export const picsParse = (description: string | null | undefined): PicsLine | null => {
  const m = /^pics (\{.*\})\s*$/s.exec(String(description ?? ''));
  if (!m) return null;
  try {
    const r = JSON.parse(m[1]) as PicsLine;
    if (!r || r.v !== 1 || typeof r.p !== 'object' || !r.p) return null;
    const p: Record<string, string> = {};
    for (const [k, e] of Object.entries(r.p)) if (typeof k === 'string' && typeof e === 'string' && oneEmoji(e)) p[k] = e;
    return { ...r, p, tried: r.tried && typeof r.tried === 'object' ? r.tried : {} };
  } catch { return null; }
};
/** The line as written: the newest PICS_KEEP pictures (an object keeps the order they were added in). */
export const picsText = (l: PicsLine, live?: Set<string>): string => {
  // (batch 76's review) what is no longer live (a reward or an event of the next days) goes first, then the oldest
  let keys = Object.keys(l.p);
  if (live && keys.length > PICS_KEEP) keys = [...keys.filter((k) => !live.has(k)), ...keys.filter((k) => live.has(k))];
  const p: Record<string, string> = {};
  for (const k of keys.slice(Math.max(0, keys.length - PICS_KEEP))) p[k] = l.p[k];
  const tried: Record<string, number> = {};
  for (const [k, n] of Object.entries(l.tried ?? {}).slice(-PICS_KEEP * 2)) tried[k] = n;
  return PICS_PREFIX + JSON.stringify({ ...l, p, tried });
};

/** The fallbacks every page already draws: an answer that is one of these is no picture at all. */
const OLD = new Set(['⭐', '📅', '🎁', '©', '®', '™']);
/** (batch 76's review) never on a child's page, whatever a title said: rude, weapons, drink, drugs, needles, death */
const BLOCKED = /🖕|🍆|🍑|💦|🔫|🔪|🗡|⚔|💣|🧨|🍺|🍻|🍷|🍸|🍹|🥃|🍾|🚬|💊|💉|🩸|💀|☠|⚰|🪦|👅|💋|🔞/u;
const ONE = /^(?:(?:\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})*)(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})*)*|\p{Regional_Indicator}{2})$/u;
/** One emoji (with its joiners and skin tone), and not one of the old fallbacks: else null. */
export const oneEmoji = (s: unknown): string | null => {
  const t = String(s ?? '').trim();
  if (!t || t.length > 16 || !ONE.test(t)) return null;
  return OLD.has(t.replace(/\uFE0F/g, '')) || BLOCKED.test(t) ? null : t;
};

export const rewardKey = (name: string): string => `r:${name.trim().toLowerCase().slice(0, 80)}`;
export const eventKey = (title: string): string => `e:${title.trim().toLowerCase().slice(0, 80)}`;

let known: Record<string, string> = {};
let held: PicsLine | null | undefined;
/** what the card read from the asks list: the line, null when there is none (undefined: not read yet) */
export const setPics = (l: PicsLine | null | undefined): void => { held = l; known = { ...(l?.p ?? {}) }; };
export const picsHeld = (): PicsLine | null | undefined => held;
export const picOf = (key: string): string | undefined => known[key];

/**
 * A job's description with its picture added: `@icon:<emoji>` after what is there and before a paid mark (batch 35's mark stays last).
 * A line that is only a number ("10") becomes "+10 @icon:…", so it still reads as 10 points here and in the approvals automation.
 * Null when the line already has a picture.
 */
export const withIcon = (description: string | null | undefined, e: string): string | null => {
  const d = String(description ?? '');
  if (/@icon[:=]/.test(d)) return null;
  const paid = /\s*@paid:\S*/.exec(d)?.[0].trim() ?? '';
  let b = d.replace(/\s*@paid:\S*/g, '').trim();
  if (/^\d+$/.test(b)) b = `+${b}`;
  return [b, `@icon:${e}`, paid].filter(Boolean).join(' ');
};
