import { css, html, svg, type TemplateResult } from 'lit';
import type { Hass } from './types';

/* ------------------------------------------------------------------ *
 * (0.38.56) Family holidays. A trip of more than a day can be made a
 * family holiday: the panel counts the sleeps to it, dresses the days of
 * it on the calendar in its own theme (a reef for Ningaloo, snow for the
 * mountains…), and has a sheet of its own to count down with.
 *
 * Kept on the Family notes to-do list (any screen or phone can read and
 * write it, no admin needed), as a completed item, so it never shows on
 * the Notes board or in its count: "🏝️ Tidereef (family holiday)", its
 * record on the description's last line after "fh:".
 * ------------------------------------------------------------------ */

export type HolTheme = 'reef' | 'beach' | 'snow' | 'bush' | 'city';
export interface Holiday {
  uid?: string;
  title: string;
  /** the first and the last day, inclusive (yyyy-mm-dd) */
  start: string;
  end: string;
  theme: HolTheme;
  /** the calendar event it was made from, if any (same title, same first day) */
  event?: { title: string; day: string };
  at?: number;
}
/** id, name, the emoji that stands for it, the place words a title is matched against, its colours (sea or sky, deep, ink on it) */
export const HOL_THEMES: { id: HolTheme; name: string; emoji: string; words: RegExp; c1: string; c2: string; ink: string }[] = [
  { id: 'reef', name: 'Coral reef', emoji: '🐢', words: /ningaloo|exmouth|coral bay|reef|abrolhos|rottnest|snorkel|dive|great barrier|whitsunday|bali|fiji|maldives/i, c1: '#5fdbe8', c2: '#0b5c8e', ink: '#ffffff' },
  { id: 'beach', name: 'Beach', emoji: '🏖️', words: /beach|bay|coast|margaret river|dunsborough|busselton|esperance|broome|surf|island|lancelin|mandurah|bunker/i, c1: '#ffd27a', c2: '#2aa7d8', ink: '#0b2a3d' },
  { id: 'snow', name: 'Snow', emoji: '⛷️', words: /snow|ski|thredbo|perisher|falls creek|hotham|buller|japan|niseko|alps|queenstown/i, c1: '#e9f4ff', c2: '#6a8fd0', ink: '#14233f' },
  { id: 'bush', name: 'Bush camping', emoji: '🏕️', words: /camp|bush|national park|karijini|kalbarri|pemberton|valley|forest|farm|outback|caravan/i, c1: '#bfe39a', c2: '#2f6b3d', ink: '#ffffff' },
  { id: 'city', name: 'City trip', emoji: '🎡', words: /city|melbourne|sydney|adelaide|brisbane|hobart|canberra|singapore|london|tokyo|gold coast|theme park|disney/i, c1: '#ffc6e0', c2: '#5b3fd6', ink: '#ffffff' },
];
export const themeOf = (t: HolTheme | string | undefined): (typeof HOL_THEMES)[number] => HOL_THEMES.find((x) => x.id === t) ?? HOL_THEMES[0];
/** A first guess from the trip's name and place: Tidereef is a reef, Thredbo is snow. A beach if nothing matches. */
export const guessTheme = (title: string, place = ''): HolTheme => HOL_THEMES.find((x) => x.words.test(`${title} ${place}`))?.id ?? 'beach';

/* ---------------- days and sleeps ---------------- */
const pad = (n: number): string => String(n).padStart(2, '0');
export const ymdOf = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s: string): Date => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const dayOf = parseYmd;
const days = (a: Date, b: Date): number => Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime() - new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()) / 86_400_000);
export interface HolNow { phase: 'before' | 'during' | 'after'; sleeps: number; day: number; of: number; left: number }
/** Before it: the sleeps until the first day. During it: which day of how many, and the sleeps left before home. */
export const holNow = (h: Holiday, now: Date): HolNow => {
  const s = dayOf(h.start), e = dayOf(h.end), of = days(s, e) + 1, toStart = days(now, s), toEnd = days(now, e);
  if (toStart > 0) return { phase: 'before', sleeps: toStart, day: 0, of, left: of - 1 };
  if (toEnd >= 0) return { phase: 'during', sleeps: 0, day: of - toEnd, of, left: toEnd };
  return { phase: 'after', sleeps: 0, day: of, of, left: 0 };
};
export const holOn = (list: Holiday[], d: Date): Holiday | undefined => { const k = ymdOf(d); return list.find((h) => h.start <= k && k <= h.end); };
/** The holiday that matters now: one under way, else the next one within `ahead` days. */
export const holSoon = (list: Holiday[], now: Date, ahead = 60): Holiday | undefined => {
  const k = ymdOf(now);
  return list.find((h) => h.start <= k && k <= h.end) ?? [...list].filter((h) => h.start > k && days(now, dayOf(h.start)) <= ahead).sort((a, b) => a.start.localeCompare(b.start))[0];
};
/** "2 sleeps to Tidereef!", "Tomorrow: Tidereef!", "Day 3 of 9 in Tidereef" */
export const holWords = (h: Holiday, n: HolNow): string => n.phase === 'before' ? (n.sleeps === 1 ? `1 sleep to ${h.title}!` : `${n.sleeps} sleeps to ${h.title}!`) : n.phase === 'during' ? `Day ${n.day} of ${n.of} in ${h.title}` : `${h.title} is over`;

/* ---------------- the list ---------------- */
const MARK = '\nfh:';
interface RawItem { uid: string; summary: string; status: string; description?: string | null }
export const parseHoliday = (r: RawItem): Holiday | null => {
  const d = r.description ?? '', at = d.lastIndexOf(MARK); if (at < 0) return null;
  let m: Record<string, unknown>; try { m = JSON.parse(d.slice(at + MARK.length)); } catch { return null; }
  if (m.kind !== 'holiday' || typeof m.start !== 'string' || typeof m.end !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(m.start) || !/^\d{4}-\d\d-\d\d$/.test(m.end)) return null;
  const ev = m.event && typeof m.event === 'object' ? m.event as { title: string; day: string } : undefined;
  return { uid: r.uid, title: String(m.title ?? r.summary).slice(0, 60), start: m.start, end: m.end < m.start ? m.start : m.end, theme: themeOf(String(m.theme)).id, event: ev?.title ? ev : undefined, at: Number(m.at) || 0 };
};
export const loadHolidays = async (h: Hass, list: string): Promise<Holiday[] | null> => {
  try { const r = await h.callWS<{ items: RawItem[] }>({ type: 'todo/item/list', entity_id: list }); return (r.items ?? []).map(parseHoliday).filter((x): x is Holiday => !!x).sort((a, b) => a.start.localeCompare(b.start)); } catch { return null; }
};
const describeHol = (x: Holiday): string => {
  const t = themeOf(x.theme), words = `${t.emoji} A family holiday: ${x.title}, ${x.start} to ${x.end}. The Family Hub counts the sleeps and dresses the calendar for it.`;
  return `${words}${MARK}${JSON.stringify({ v: 1, kind: 'holiday', title: x.title, start: x.start, end: x.end, theme: x.theme, event: x.event ?? null, at: x.at ?? Date.now() })}`;
};
export const saveHoliday = async (h: Hass, list: string, x: Holiday): Promise<void> => {
  const body = { description: describeHol(x), due_date: x.start, status: 'completed' };
  const name = `${themeOf(x.theme).emoji} ${x.title} (family holiday)`;
  if (x.uid) await h.callService('todo', 'update_item', { item: x.uid, rename: name, ...body }, { entity_id: list });
  else { await h.callService('todo', 'add_item', { item: name, description: body.description, due_date: body.due_date }, { entity_id: list });
    // added as open, then ticked: Home Assistant's add_item takes no status, and a ticked item stays off the Notes count
    const r = await h.callWS<{ items: RawItem[] }>({ type: 'todo/item/list', entity_id: list }); const it = (r.items ?? []).find((i) => i.summary === name && i.status !== 'completed');
    if (it) await h.callService('todo', 'update_item', { item: it.uid, status: 'completed' }, { entity_id: list }); }
};
export const removeHoliday = async (h: Hass, list: string, uid: string): Promise<void> => { await h.callService('todo', 'remove_item', { item: [uid] }, { entity_id: list }); };

/* ---------------- the pictures ---------------- */
/** a fish facing right, its nose at 0,0; length about 40 */
const fish = (body: string, fin: string, stripes?: string): TemplateResult => svg`
  <path d="M-40 0 l-12 -10 v20 z" fill=${fin}/>
  <ellipse cx="-20" cy="0" rx="21" ry="11" fill=${body}/>
  ${stripes ? svg`<path d="M-30 -10 q4 10 0 20 M-17 -11 q5 11 0 22" stroke=${stripes} stroke-width="4" fill="none"/>` : ''}
  <path d="M-24 -10 q6 -8 12 -1" fill=${fin}/>
  <circle cx="-7" cy="-3" r="2.6" fill="#fff"/><circle cx="-6.4" cy="-3" r="1.4" fill="#10202c"/>`;
/** (batch 8, R-120) `delay` is negative: each swimmer starts part-way along its path, which is also where it stands still in calm mode and under
 *  reduced motion (paused), inside the picture rather than off its edge, and clear of the rail card's words and the sheet's number, unit and dates. */
const swim = (y: number, t: number, delay: number, k: number, art: TemplateResult, rev = false): TemplateResult =>
  svg`<g transform="translate(0 ${y})"><g class="hs-swim ${rev ? 'rev' : ''}" style="--t:${t}s;--dl:${delay}s"><g class="hs-bob" style="--dl:${(delay % 3).toFixed(1)}s"><g transform="scale(${rev ? -k : k} ${k})">${art}</g></g></g></g>`;
const bubbles = (xs: number[], base: number): TemplateResult => svg`${xs.map((x, i) => svg`<circle class="hs-bub" cx=${x} cy=${base} r=${2 + (i % 3) * 1.4} style="--dl:${(i * 0.9) % 5}s;--t:${4 + (i % 4)}s"/>`)}`;

/** Ningaloo: turquoise water, light from above, coral and weed on the sand, a turtle, clownfish, a blue tang, a manta and a whale shark going by. */
const reef = (wide: boolean): TemplateResult => svg`
  <defs><linearGradient id="hsSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9af3f6"/><stop offset=".3" stop-color="#2fcadf"/><stop offset=".75" stop-color="#1182bf"/><stop offset="1" stop-color="#0b4f86"/></linearGradient>
    <linearGradient id="hsSand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7b3"/><stop offset="1" stop-color="#e8c27f"/></linearGradient></defs>
  <rect width="600" height="240" fill="url(#hsSea)"/>
  <g class="hs-rays" fill="#fff"><path d="M70 0h46l70 240h-66z" opacity=".13"/><path d="M230 0h30l60 240h-50z" opacity=".1"/><path d="M380 0h52l50 240h-70z" opacity=".12"/><path d="M520 0h26l30 240h-40z" opacity=".09"/></g>
  <g class="hs-surf"><path d="M0 8 q25 -9 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 v-8 h-1200z" fill="#e6feff" opacity=".75"/></g>
  <g class="hs-whale" opacity=".8"><g transform="translate(0 70) scale(1.25)">
    <path d="M0 0 c30 -18 110 -20 150 -6 l26 -18 -6 26 8 22 -28 -14 c-40 12 -120 12 -150 -10 z" fill="#2b4c74"/>
    <path d="M60 -12 l12 -16 8 18 z" fill="#2b4c74"/><path d="M8 4 q40 10 120 2" stroke="#9fc1e0" stroke-width="2" fill="none" opacity=".6"/>
    ${[[24, -6], [40, -10], [56, -4], [72, -11], [88, -5], [104, -9], [120, -3], [36, 2], [64, 4], [96, 2]].map(([x, y]) => svg`<circle cx=${x} cy=${y} r="2.2" fill="#eaf4ff"/>`)}
    <circle cx="12" cy="-3" r="1.8" fill="#0b1626"/></g></g>
  <g class="hs-manta"><g transform="translate(0 46)"><g class="hs-flap"><path d="M0 0 c-10 -4 -26 -22 -44 -20 c14 8 20 22 22 30 c10 -4 16 -8 22 -10 c6 2 12 6 22 10 c2 -8 8 -22 22 -30 c-18 -2 -34 16 -44 20z" fill="#1d3557"/><path d="M0 10 v26" stroke="#1d3557" stroke-width="2"/></g></g></g>
  ${bubbles([60, 140, 205, 330, 410, 470, 540], 200)}
  <path d="M0 200 q90 -16 180 -4 t200 2 t220 -6 v48 h-600z" fill="url(#hsSand)"/>
  <path d="M30 222 q20 -4 40 0 M260 228 q24 -5 48 0 M470 224 q20 -4 40 0" stroke="#d8ae66" stroke-width="2" fill="none"/>
  <g class="hs-sway" style="--t:5s"><path d="M30 214 q-10 -22 4 -44 q12 -18 0 -40" stroke="#3fb86a" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M44 214 q8 -20 -2 -36" stroke="#2f9a56" stroke-width="6" stroke-linecap="round" fill="none"/></g>
  <g stroke="#ff6f91" stroke-width="7" stroke-linecap="round" fill="none"><path d="M96 210 c-2 -18 -10 -26 -14 -42 M96 210 c4 -20 12 -28 18 -46 M96 196 c-6 -8 -2 -18 -8 -26 M104 188 c6 -6 4 -14 10 -20"/></g>
  <g><path d="M150 212 c-8 -40 70 -40 60 0 z" fill="#b388ff"/><path d="M160 210 l12 -30 M180 210 v-34 M196 210 l-8 -30" stroke="#8e5cf0" stroke-width="2"/></g>
  <circle cx="240" cy="214" r="18" fill="#ffb4a2"/><path d="M228 208 q6 -6 12 0 t12 0 M228 216 q6 -6 12 0 t12 0" stroke="#e98c7a" stroke-width="2.5" fill="none"/>
  <g class="hs-sway" style="--t:3.6s"><g fill="#ff9f43">${[0, 1, 2, 3, 4, 5].map((i) => svg`<path d="M${300 + i * 7} 212 q${-6 + i * 2} -18 ${-2 + i * 1.5} -28" stroke="#ff9f43" stroke-width="5" stroke-linecap="round" fill="none"/>`)}</g><circle cx="318" cy="184" r="6" fill="#ffd166"/></g>
  <g stroke="#ffd166" stroke-width="8" stroke-linecap="round" fill="none"><path d="M380 212 v-30 M380 196 h-14 v-14 M380 190 h14 v-18"/></g>
  <g class="hs-sway" style="--t:6.2s"><path d="M450 214 q12 -24 -2 -48 q-10 -16 4 -36" stroke="#3fb86a" stroke-width="7" stroke-linecap="round" fill="none"/></g>
  <g><path d="M500 212 c0 -26 50 -26 50 0z" fill="#ff7aa2"/>${[0, 1, 2, 3, 4].map((i) => svg`<circle cx=${506 + i * 10} cy=${190 - (i % 2) * 4} r="4" fill="#ffc2d4"/>`)}</g>
  <g stroke="#ff6f91" stroke-width="6" stroke-linecap="round" fill="none"><path d="M572 212 c-2 -14 -8 -20 -10 -32 M572 212 c4 -16 10 -22 14 -36"/></g>
  ${swim(140, 26, -18, 1.15, svg`<path d="M-34 0 c0 -18 32 -22 44 -8 c4 6 4 12 0 16 c-12 14 -44 10 -44 -8z" fill="#5f8a3a"/><path d="M-26 -8 l8 -6 10 2 4 8 -6 8 -10 2 -8 -6z" fill="#7da850" opacity=".9"/><circle cx="18" cy="-2" r="7" fill="#7da850"/><circle cx="21" cy="-4" r="1.4" fill="#10202c"/>
    <g class="hs-paddle"><path d="M-4 8 c6 10 16 14 22 12 c-6 -6 -12 -10 -22 -12z" fill="#7da850"/></g><g class="hs-paddle b"><path d="M-6 -12 c8 -10 18 -12 24 -8 c-8 4 -14 8 -24 8z" fill="#7da850"/></g><path d="M-34 4 l-8 6" stroke="#7da850" stroke-width="4" stroke-linecap="round"/>`)}
  ${swim(110, 13, -8.3, 0.7, fish('#ff8a1f', '#ff8a1f', '#fff'))}
  ${swim(126, 15, -5.8, 0.62, fish('#ff8a1f', '#ff8a1f', '#fff'))}
  ${swim(90, 17, -10.2, 0.75, fish('#2463eb', '#ffd23f'), true)}
  ${wide ? swim(160, 19, -4.2, 0.5, fish('#ffd23f', '#ffd23f'), true) : ''}
  ${swim(60, 22, -12.6, 0.45, fish('#ff5d8f', '#ff5d8f', '#ffe0ea'))}`;

const beach = (): TemplateResult => svg`
  <defs><linearGradient id="hsSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd0ff"/><stop offset=".6" stop-color="#d9f3ff"/></linearGradient></defs>
  <rect width="600" height="240" fill="url(#hsSky)"/><circle class="hs-sun" cx="500" cy="54" r="30" fill="#ffd23f"/>
  <g class="hs-cloud"><path d="M90 50 q10 -20 30 -10 q14 -16 32 0 q20 0 18 16 h-90 q-6 -8 10 -6z" fill="#fff"/></g>
  <path d="M0 140 h600 v40 h-600z" fill="#1ea7d8"/><g class="hs-surf"><path d="M0 140 q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 v12 h-1200z" fill="#fff" opacity=".7"/></g>
  <path d="M0 176 q150 -16 300 -2 t300 -4 v70 h-600z" fill="#ffe0a3"/>
  <g class="hs-sway" style="--t:4.8s"><path d="M110 200 q-6 -60 18 -110" stroke="#8a5a2b" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M128 90 q-40 -10 -56 10 M128 90 q30 -24 56 -6 M128 90 q-20 -30 -40 -30 M128 90 q14 -30 40 -26 M128 90 q4 26 30 34" stroke="#3fb86a" stroke-width="8" stroke-linecap="round" fill="none"/></g>
  <g class="hs-bob"><circle cx="300" cy="196" r="16" fill="#fff"/><path d="M284 196 a16 16 0 0 1 16 -16 v16z" fill="#ff5d8f"/><path d="M316 196 a16 16 0 0 1 -16 16 v-16z" fill="#2463eb"/><path d="M300 180 a16 16 0 0 1 16 16 h-16z" fill="#ffd23f"/></g>
  <g class="hs-swim" style="--t:18s"><g transform="translate(0 212)"><ellipse cx="0" cy="0" rx="12" ry="8" fill="#ef4444"/><path d="M-10 -6 l-8 -8 M10 -6 l8 -8" stroke="#ef4444" stroke-width="3"/><circle cx="-4" cy="-8" r="2" fill="#10202c"/><circle cx="4" cy="-8" r="2" fill="#10202c"/></g></g>`;

const snow = (): TemplateResult => svg`
  <defs><linearGradient id="hsSnowSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb6ff"/><stop offset="1" stop-color="#e8f2ff"/></linearGradient></defs>
  <rect width="600" height="240" fill="url(#hsSnowSky)"/>
  <path d="M0 170 l120 -110 70 60 90 -90 120 120 80 -60 120 90 v100 h-600z" fill="#7d93c9"/><path d="M120 60 l-24 22 16 -4 8 12 10 -14 16 8z M280 30 l-30 30 18 -6 12 14 10 -16 20 8z M480 90 l-20 18 12 -2 8 8 6 -10 14 4z" fill="#fff"/>
  <path d="M0 200 q150 -30 300 -10 t300 -10 v60 h-600z" fill="#fff"/>
  <g class="hs-swim" style="--t:16s"><g transform="translate(0 182) rotate(8)"><path d="M-14 14 h34" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/><circle cx="2" cy="-14" r="5" fill="#ffd23f"/><path d="M2 -9 v14 l-6 8 M2 5 l8 8 M-6 -4 l16 4" stroke="#2463eb" stroke-width="4" stroke-linecap="round"/></g></g>
  ${Array.from({ length: 22 }, (_, i) => svg`<circle class="hs-snow" cx=${(i * 53) % 600} cy="-6" r=${1.6 + (i % 3)} fill="#fff" style="--dl:${(i * 0.7) % 8}s;--t:${7 + (i % 5)}s"/>`)}`;

const bush = (): TemplateResult => svg`
  <defs><linearGradient id="hsDusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2b5a"/><stop offset=".7" stop-color="#e98a4f"/></linearGradient></defs>
  <rect width="600" height="240" fill="url(#hsDusk)"/>${Array.from({ length: 16 }, (_, i) => svg`<circle class="hs-tw" cx=${(i * 71) % 600} cy=${10 + ((i * 37) % 70)} r="1.6" fill="#fff" style="--dl:${(i % 5) * 0.6}s"/>`)}
  <path d="M0 180 q100 -40 200 -10 t200 -20 t200 10 v80 h-600z" fill="#2f5d3a"/>
  ${[40, 90, 470, 540].map((x, i) => svg`<g class="hs-sway" style="--t:${5 + i}s"><path d="M${x} 200 v-60" stroke="#5a3b22" stroke-width="7"/><circle cx=${x} cy="128" r="26" fill="#3f8a4f"/><circle cx=${x - 14} cy="142" r="18" fill="#357a45"/></g>`)}
  <path d="M250 206 l50 -60 50 60z" fill="#ff9f43"/><path d="M300 146 l-14 60 h28z" fill="#e07a22"/>
  <g><path d="M380 210 l20 -8 l20 8" stroke="#5a3b22" stroke-width="6" stroke-linecap="round"/><path class="hs-fire" d="M400 204 c-10 -10 -4 -22 0 -30 c4 8 12 14 6 26 c4 -4 6 -10 4 -14 c8 8 4 18 -10 18z" fill="#ffb703"/></g>`;

const city = (): TemplateResult => svg`
  <defs><linearGradient id="hsCity" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb3d1"/><stop offset="1" stop-color="#7b5cff"/></linearGradient></defs>
  <rect width="600" height="240" fill="url(#hsCity)"/>
  ${[[20, 120], [70, 90], [120, 140], [170, 70], [230, 110], [290, 60], [350, 130], [400, 80], [460, 120], [520, 95], [570, 140]].map(([x, h]) => svg`<rect x=${x} y=${240 - h - 30} width="44" height=${h + 30} fill="#2a1f66"/>${Array.from({ length: Math.floor(h / 22) }, (_, j) => svg`<rect class="hs-tw" x=${x + 8 + (j % 2) * 18} y=${240 - h - 20 + j * 20} width="8" height="8" fill="#ffd23f" style="--dl:${(x + j) % 5 * 0.4}s"/>`)}`)}
  <g class="hs-turn" style="transform-origin:300px 120px"><circle cx="300" cy="120" r="70" fill="none" stroke="#fff" stroke-width="3"/>${Array.from({ length: 8 }, (_, i) => svg`<line x1="300" y1="120" x2=${300 + Math.cos((i * Math.PI) / 4) * 70} y2=${120 + Math.sin((i * Math.PI) / 4) * 70} stroke="#fff" stroke-width="2"/><circle cx=${300 + Math.cos((i * Math.PI) / 4) * 70} cy=${120 + Math.sin((i * Math.PI) / 4) * 70} r="8" fill=${['#ff5d8f', '#ffd23f', '#3fb86a', '#2463eb'][i % 4]}/>`)}</g>
  ${[[120, '#ff5d8f'], [430, '#ffd23f'], [520, '#3fb86a']].map(([x, c], i) => svg`<g class="hs-rise" style="--dl:${i * 2.2}s;--t:${9 + i * 2}s"><ellipse cx=${x} cy="250" rx="12" ry="15" fill=${c}/><path d="M${x} 265 q-4 10 2 20" stroke="#fff" fill="none"/></g>`)}`;

/** A theme's picture, sized by its box (cover): 'card' and 'sheet' are the whole scene; 'col' is the floor of a calendar day. */
export const holScene = (theme: HolTheme, kind: 'card' | 'sheet' | 'col' = 'card', part = 0): TemplateResult => {
  const inner = theme === 'reef' ? reef(kind !== 'card') : theme === 'snow' ? snow() : theme === 'bush' ? bush() : theme === 'city' ? city() : beach();
  // a calendar day shows its own stretch of the scene, the next day the next stretch: the days of the holiday make one picture across the week
  const vb = kind === 'col' ? `${(part % 4) * 150} 96 150 144` : '0 0 600 240';
  return html`<svg class="hs hs-${theme} hs-${kind}" viewBox=${vb} preserveAspectRatio=${kind === 'col' ? 'xMidYMax slice' : 'xMidYMid slice'} aria-hidden="true">${inner}</svg>`;
};

/** The holiday's motion and dress: on the card (the panel's styles), so every look gets it. */
export const holidayCss = css`
  .hs { display: block; width: 100%; height: 100%; }
  .hs * { transform-box: fill-box; }
  .hs .hs-swim { animation: hs-swim var(--t, 20s) linear var(--dl, 0s) infinite backwards; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); transform-box: view-box; }
  .hs .hs-swim.rev { animation-name: hs-swim-back; }
  @keyframes hs-swim { from { transform: translateX(-80px); } to { transform: translateX(690px); } }
  /* (batch 8, R-120) the shared reduce-motion rule cuts every animation to 1 ms, which drops each swimmer back to the drawing's unmoved place
     (the whale shark straight behind the big number). Here the scene gets what calm mode gives it: its own lengths (each loop's length as
     --hs-d, the same numbers as its rule above), paused, every delay as written. */
  @media (prefers-reduced-motion: reduce) {
    .hs * { animation-play-state: paused !important; animation-duration: var(--hs-d, 1ms) !important; }
    .hs .hs-swim { --hs-d: var(--t, 20s); } .hs .hs-whale { --hs-d: 46s; } .hs .hs-manta { --hs-d: 30s; } .hs .hs-cloud { --hs-d: 60s; }
    .hs .hs-turn { --hs-d: 24s; } .hs .hs-surf { --hs-d: 9s; } .hs .hs-rays { --hs-d: 7s; } .hs .hs-bob { --hs-d: 2.4s; } .hs .hs-flap, .hs .hs-tw { --hs-d: 2.2s; }
    .hs .hs-paddle { --hs-d: 1.6s; } .hs .hs-sun { --hs-d: 4s; } .hs .hs-fire { --hs-d: .5s; } .hs .hs-bub, .hs .hs-sway { --hs-d: var(--t, 5s); }
    .hs .hs-snow { --hs-d: var(--t, 8s); } .hs .hs-rise { --hs-d: var(--t, 10s); }
  }
  @keyframes hs-swim-back { from { transform: translateX(690px); } to { transform: translateX(-80px); } }
  .hs .hs-bob { animation: hs-bob 2.4s ease-in-out var(--dl, 0s) infinite alternate; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  @keyframes hs-bob { to { transform: translateY(calc(5px * var(--m-d, 1))); } }
  .hs .hs-bub { fill: rgba(255,255,255,.55); stroke: rgba(255,255,255,.9); stroke-width: .8; animation: hs-bub var(--t, 5s) ease-in var(--dl, 0s) infinite backwards; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  @keyframes hs-bub { from { transform: translateY(0); opacity: 0; } 15% { opacity: 1; } to { transform: translateY(-190px); opacity: 0; } }
  .hs .hs-sway { transform-origin: 50% 100%; animation: hs-sway var(--t, 5s) ease-in-out infinite alternate; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  @keyframes hs-sway { from { transform: skewX(calc(-6deg * var(--m-d, 1))); } to { transform: skewX(calc(6deg * var(--m-d, 1))); } }
  .hs .hs-surf { animation: hs-surf 9s linear infinite; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); transform-box: view-box; }
  @keyframes hs-surf { to { transform: translateX(-600px); } }
  .hs .hs-rays { animation: hs-rays 7s ease-in-out infinite alternate; transform-origin: 50% 0; animation-play-state: var(--motion, running); }
  @keyframes hs-rays { from { opacity: .55; transform: skewX(-3deg); } to { opacity: 1; transform: skewX(4deg); } }
  .hs .hs-whale { animation: hs-swim-back 46s linear -12s infinite; animation-play-state: var(--motion, running); transform-box: view-box; }
  .hs .hs-manta { animation: hs-swim 30s linear -20s infinite; animation-play-state: var(--motion, running); transform-box: view-box; }
  .hs .hs-flap { transform-origin: 50% 50%; animation: hs-flap 2.2s ease-in-out infinite alternate; animation-play-state: var(--motion, running); }
  @keyframes hs-flap { to { transform: scaleY(calc(1 - .45 * var(--m-d, 1))); } }
  .hs .hs-paddle { transform-origin: 0 0; animation: hs-paddle 1.6s ease-in-out infinite alternate; animation-play-state: var(--motion, running); }
  .hs .hs-paddle.b { animation-delay: -.8s; }
  @keyframes hs-paddle { to { transform: rotate(calc(18deg * var(--m-d, 1))); } }
  .hs .hs-sun { animation: hs-pulse 4s ease-in-out infinite alternate; transform-origin: 50% 50%; animation-play-state: var(--motion, running); }
  @keyframes hs-pulse { to { transform: scale(calc(1 + .08 * var(--m-d, 1))); } }
  .hs .hs-cloud { animation: hs-swim 60s linear -20s infinite; animation-play-state: var(--motion, running); transform-box: view-box; }
  .hs .hs-snow { animation: hs-snow var(--t, 8s) linear var(--dl, 0s) infinite backwards; animation-play-state: var(--motion, running); }
  @keyframes hs-snow { from { transform: translate(0, 0); } to { transform: translate(-30px, 260px); } }
  .hs .hs-tw { animation: hs-tw 2.2s ease-in-out var(--dl, 0s) infinite alternate; animation-play-state: var(--motion, running); }
  @keyframes hs-tw { from { opacity: .3; } to { opacity: 1; } }
  .hs .hs-fire { transform-origin: 50% 100%; animation: hs-fire .5s ease-in-out infinite alternate; animation-play-state: var(--motion, running); }
  @keyframes hs-fire { to { transform: scaleY(calc(1 - .2 * var(--m-d, 1))) skewX(4deg); } }
  .hs .hs-turn { transform-box: view-box; animation: hs-turnw 24s linear infinite; animation-play-state: var(--motion, running); }
  @keyframes hs-turnw { to { transform: rotate(360deg); } }
  .hs .hs-rise { animation: hs-rise var(--t, 10s) ease-in var(--dl, 0s) infinite backwards; animation-play-state: var(--motion, running); }
  @keyframes hs-rise { to { transform: translateY(-300px) translateX(20px); } }

  /* ---- the holiday on the panel: its card, chip, calendar days and sheet (each in the theme's colours: --h1 light, --h2 deep, --hink) ---- */
  .holcard, .holday, .holsheet { --hol-panel: rgba(4,30,60,.66); }
  .holbg { position: absolute; inset: 0; overflow: hidden; border-radius: inherit; pointer-events: none; }
  .holcard { position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; width: 100%; min-height: 128px; padding: 0; text-align: left; flex-shrink: 0; isolation: isolate; }
  /* the rail's cards are padded; this one is the scene edge to edge, and its words' panel reaches the card's edges */
  aside > .card.holcard { padding: 0; }
  /* (0.38.59) the words sit on a dark panel of their own, behind the block of words only (from about 16px above the first line to the
     card's left, right and bottom edges): white words read over the lightest scene, and the scene above them is left as it is drawn */
  .holcard .holfg, .holday .holfg { position: relative; z-index: 1; display: flex; align-items: flex-end; gap: 10px; width: 100%; padding: 16px 14px 12px; color: #fff; text-shadow: 0 2px 6px rgba(0,20,40,.45);
    background: var(--hol-panel); box-sizing: border-box; }
  .holnum { font-size: var(--fs-d3); font-weight: 900; line-height: .9; letter-spacing: -.02em; animation: hol-pop var(--m-5, 900ms) cubic-bezier(.2,1.6,.4,1) both, hol-breathe 3.2s ease-in-out 1s infinite alternate; animation-iteration-count: 1, var(--loops, infinite); animation-play-state: var(--motion, running); }
  @keyframes hol-pop { from { transform: scale(calc(1 - .6 * var(--m-d, 1))) rotate(calc(-12deg * var(--m-d, 1))); } }
  @keyframes hol-breathe { to { transform: scale(calc(1 + .06 * var(--m-d, 1))) rotate(calc(-2deg * var(--m-d, 1))); } }
  .holtx { display: flex; flex-direction: column; gap: 1px; min-width: 0; padding-bottom: 4px; }
  .holtag { font-size: var(--fs-1); font-weight: var(--w-heavy, 800); text-transform: uppercase; letter-spacing: .06em; opacity: .95; }
  .holname { font-size: var(--fs-4); font-weight: var(--w-heavy, 800); line-height: 1.1; overflow-wrap: anywhere; }
  .holsub { font-size: var(--fs-2); font-weight: var(--w-bold, 700); }
  /* the header chip: the deep colour, the emoji paddling */
  .cap.holcap { background: var(--h2) !important; color: #fff !important; box-shadow: 0 0 0 2px color-mix(in srgb, var(--h1) 70%, transparent) !important; gap: 6px; }
  .cap.holcap b { font-weight: 900; }
  .hce, .hse { display: inline-block; animation: hol-wig 2.6s ease-in-out infinite; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  @keyframes hol-wig { 0%, 70%, 100% { transform: none; } 78% { transform: rotate(calc(-14deg * var(--m-d, 1))) translateY(-2px); } 88% { transform: rotate(calc(12deg * var(--m-d, 1))); } }
  /* a holiday day in the week: the strip under the date, and the scene on the column's floor under the day's last event.
     (0.38.59) Every card stays as its look draws it: the scene and the wash are kept out from behind the words. The floor is the column's
     last item in the flow, as tall as the free room under the last card (never more than 46% of the column, and nothing on a full day);
     its auto top margin puts it on the column's foot. Its side and foot margins take it past any look's padding (6 to 10px), and the
     column clips it (clip, not hidden: nothing past the column's edge can be scrolled to, so a focus or a script never shifts the day; and
     with no scroller its least height is set again to 0, so a full day never makes the week taller). On a full day the column's gap and
     the foot's margin give the events 4px more room, never less. The scene covers the floor, so its scale falls with the room: never
     larger than before. The wash is gone from the week (the strip and the floor mark the day); the month keeps its own. */
  .col.holi { position: relative; isolation: isolate; overflow: clip; min-height: 0; }
  .col.holi > .holfloor { position: relative; order: 9; flex: 1 1 0; min-height: 0; max-height: 46%; margin: auto -12px -10px; pointer-events: none; opacity: .92;
    -webkit-mask-image: linear-gradient(transparent, #000 34%); mask-image: linear-gradient(transparent, #000 34%); overflow: hidden; }
  /* (batch 8) 7 px above and below, not 4: when the strip wraps onto two lines (a narrow column, long words) the emoji's glyph stood 0.1 px
     from its top; on one line the 40 px floor decides the height, as before */
  .holstrip { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; width: 100%; min-height: 40px; padding: 7px 10px; border-radius: 12px; flex-shrink: 0; color: #fff; font-size: var(--fs-2); font-weight: var(--w-heavy, 800); text-align: left;
    background: linear-gradient(100deg, color-mix(in srgb, var(--h2) 64%, #000), color-mix(in srgb, var(--h2) 72%, #000)); text-shadow: 0 1px 3px rgba(0,0,0,.35); box-shadow: 0 4px 10px -6px rgba(0,0,0,.45); }
  /* (0.38.59) the strip's deep colour, darkened, for every theme: its white words read at 4.5 to 1 at its lightest end (the beach's is the lightest) */
  .holstrip .hsw { flex: 1 1 0; min-width: 4em; }
  .holstrip .hss { flex-shrink: 0; margin-left: auto; padding: 2px 8px; border-radius: 999px; background: rgba(255,255,255,.94); color: color-mix(in srgb, var(--h2) 55%, #000); text-shadow: none; font-size: var(--fs-1); }
  .holstrip.first { box-shadow: 0 0 0 2px #fff8, 0 6px 14px -6px rgba(0,0,0,.5); }
  /* the month: the days of it washed in the sea, the emoji in the corner */
  .month .cell.holi { background-image: linear-gradient(180deg, color-mix(in srgb, var(--h1) 40%, transparent), color-mix(in srgb, var(--h2) 30%, transparent)) !important; box-shadow: inset 0 -5px 0 var(--h2) !important; }
  .mhol { margin-left: auto; margin-right: 4px; font-size: var(--fs-2); animation: hol-wig 3.4s ease-in-out infinite; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  /* a holiday day opened on its own */
  .holday { position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; width: 100%; min-height: 120px; padding: 0; border-radius: 18px; flex-shrink: 0; text-align: left; isolation: isolate; }
  .holday .holname { font-size: var(--fs-5); }
  .holday .holfg { flex-direction: column; align-items: flex-start; justify-content: flex-end; gap: 0; }
  /* in a trip's sheet */
  .holrow { position: relative; overflow: hidden; display: flex; align-items: center; gap: 12px; min-height: 96px; padding: 14px 16px; border-radius: 18px; color: #fff; text-shadow: 0 2px 6px rgba(0,20,40,.5); isolation: isolate; }
  .holrow .holfg { position: relative; z-index: 1; flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; font-size: var(--fs-3); }
  .holrow .holfg b { font-size: var(--fs-4); }
  .holrow > .pill { position: relative; z-index: 1; flex-shrink: 0; background: rgba(255,255,255,.92); color: #0b2a3d; text-shadow: none; }
  .holrow::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(4,30,60,.55), transparent 70%); z-index: 0; pointer-events: none; }
  .holmake { align-self: flex-start; height: 48px; padding: 0 18px; font-size: var(--fs-3); font-weight: var(--w-bold, 700); }
  .holpick { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 18px; background: var(--chip); }
  .holthemes { display: flex; flex-wrap: wrap; gap: 8px; }
  .holtheme { display: inline-flex; align-items: center; gap: 6px; min-height: 48px; padding: 0 16px; border-radius: 999px; font-size: var(--fs-2); font-weight: var(--w-heavy, 800); color: var(--hink);
    background: linear-gradient(100deg, var(--h1), var(--h2)); text-shadow: 0 1px 2px rgba(0,0,0,.25); }
  .holtheme[aria-checked='true'] { box-shadow: 0 0 0 3px var(--chip-strong, #fff), 0 0 0 6px var(--ink); transform: scale(1.04); }
  .holgo { display: flex; gap: 10px; justify-content: flex-end; }
  .holgo .lead, .holgo .pill { height: 52px; padding: 0 20px; }
  /* the countdown sheet */
  .sheet.holsheet { position: relative; overflow: hidden; width: min(980px, 96%); height: min(700px, 94%); max-height: none; padding: 0; isolation: isolate; color: #fff; }
  .holsheet > .holfg { position: relative; z-index: 1; height: 100%; display: flex; flex-direction: column; gap: 8px; padding: 20px 24px; box-sizing: border-box; text-shadow: 0 2px 8px rgba(0,20,40,.5); }
  /* (0.38.59) the words at the top sit on a dark band from the sheet's top to just under the dates line; the coral and the sand under it
     are left as drawn (the sheet clips the band's top and sides) */
  .holsheet .holdates { position: relative; }
  .holsheet .holdates::before { content: ''; position: absolute; z-index: -1; left: -60px; right: -60px; bottom: -12px; height: 2000px; background: var(--hol-panel); pointer-events: none; }
  .holtop { display: flex; align-items: center; justify-content: space-between; }
  .holtop .round { background: rgba(255,255,255,.9); color: #0b2a3d; text-shadow: none; }
  .holsheet .holname { margin: 0; font-size: var(--fs-d2); font-family: 'Bricolage Grotesque', sans-serif; line-height: 1; }
  .holcount { display: flex; align-items: baseline; gap: 14px; flex-wrap: wrap; }
  .holsheet .holnum { font-size: calc(var(--fs-d5) * 1.5); }
  .holunit { font-size: var(--fs-6); font-weight: var(--w-heavy, 800); }
  .holmoons { display: flex; flex-wrap: wrap; gap: 6px; font-size: var(--fs-5); }
  .holmoons .hm { animation: hol-pop var(--m-4, 400ms) cubic-bezier(.2,1.6,.4,1) calc(var(--i) * 70ms) both; animation-play-state: var(--motion, running); }
  .holmoons .hm:not(.done) { opacity: .9; }
  .holdates { font-size: var(--fs-3); font-weight: var(--w-bold, 700); }
  .holplan { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 10px 12px; border-radius: 18px; background: var(--hol-panel); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); max-width: 720px; }
  .holplan .holtag { width: 100%; }
  .holev { display: inline-flex; align-items: center; gap: 6px; max-width: 260px; padding: 4px 12px 4px 6px; border-radius: 999px; background: rgba(255,255,255,.9); color: #0b2a3d; text-shadow: none; font-size: var(--fs-2); font-weight: var(--w-bold, 700); }
  .holev .hw { color: #4a5a6a; font-weight: var(--w-semi, 600); }
  .holfoot { margin-top: auto; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .holfoot .pill { height: 48px; background: rgba(255,255,255,.9); color: #0b2a3d; text-shadow: none; }
  .holfoot .lead { height: 52px; padding: 0 24px; }
  .holthemes.sm { gap: 6px; } .holthemes.sm .holtheme { width: 48px; height: 48px; min-height: 0; padding: 0; justify-content: center; font-size: var(--fs-4); }
  :host([data-phone]) .sheet.holsheet { width: 100%; height: 100%; border-radius: 0; }
  :host([data-phone]) .holsheet .holnum { font-size: var(--fs-d5); }
`;
