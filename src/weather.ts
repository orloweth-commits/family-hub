import { keep, kept, noteKept, onHouse } from './house';
import { LitElement, html, svg, css, nothing, type TemplateResult, type PropertyValues } from 'lit';
import { styles } from './styles';
import { LookController, getLook, verdictTile, type Verdict } from './looks';
import { glassDark } from './dark';
import type { Hass, HassEntity } from './types';
import { FitController, changed, motion, sfx, say } from './util';
import { icon } from './icons';
import './radar';
import { reachable, forgetReach, NO_INTERNET } from './online';

/** This screen's choice of map size on a dry day ('big' or 'small'). */
const MAP_KEY = 'fh-wx-map';

/** What the page reads besides the weather entity. Every part is optional and found by itself where it can be. */
export interface WeatherPageConfig {
  /** an hourly weather entity, when the daily one does not give hours itself */
  hourly?: string;
  /** prefix of the observation sensors, e.g. `mytown` for sensor.mytown_temp_feels_like (Bureau of Meteorology integration) */
  observations?: string;
  /** prefix of the forecast sensors, e.g. `mysuburb` for sensor.mysuburb_uv_max_index_0 */
  forecast?: string;
  /** the warnings sensor */
  warnings?: string;
  /** rain radar (RainViewer pictures over a map, loaded from the internet); false leaves it out */
  radar?: boolean;
  /** wind map (Windy, loaded from the internet); false leaves it out */
  wind?: boolean;
  /** radar zoom to start at: 4 (half the country) to 7 (the city and its surrounds); 6 unless set */
  zoom?: number;
}

interface Day { datetime: string; condition?: string; temperature?: number; templow?: number; precipitation?: number; precipitation_probability?: number; uv_index?: number }
interface Hour extends Day { wind_speed?: number; wind_bearing?: number | string; wind_gust_speed?: number; humidity?: number }

const COND: Record<string, string> = {
  'clear-night': 'Clear night', cloudy: 'Cloudy', exceptional: 'Wild weather', fog: 'Foggy', hail: 'Hail', lightning: 'Storms', 'lightning-rainy': 'Storms and rain',
  partlycloudy: 'Partly cloudy', pouring: 'Heavy rain', rainy: 'Rain', snowy: 'Snow', 'snowy-rainy': 'Sleet', sunny: 'Sunny', windy: 'Windy', 'windy-variant': 'Windy'
};
/** A Bureau warning as the warnings sensor lists it. */
export interface Warning { short_title?: string; title?: string; phase?: string; expiry_time?: string }
/** The Bureau's forecast sensors' prefix (`sensor.<prefix>_uv_max_index_0`), found by itself unless the page names it. */
export function forecastPrefix(hass: Hass | undefined, entity: string, page: WeatherPageConfig | false | undefined): string {
  if (page && page.forecast) return page.forecast;
  const own = entity.split('.')[1] ?? '';
  if (hass?.states[`sensor.${own}_short_text_0`] || hass?.states[`sensor.${own}_extended_text_0`]) return own;
  const id = Object.keys(hass?.states ?? {}).find((k) => k.startsWith('sensor.') && /_(extended_text|uv_max_index|rain_chance)_0$/.test(k));
  return id ? id.slice(7).replace(/_(extended_text|uv_max_index|rain_chance)_0$/, '') : '';
}
/** The warnings sensor, found by itself unless the page names it ('' when there is none). */
export function warnSensor(hass: Hass | undefined, entity: string, page: WeatherPageConfig | false | undefined): string {
  if (page && page.warnings) return page.warnings;
  const guess = `sensor.${forecastPrefix(hass, entity, page)}_warnings`;
  return hass?.states[guess] ? guess : Object.keys(hass?.states ?? {}).find((k) => k.startsWith('sensor.') && k.endsWith('_warnings') && Array.isArray(hass!.states[k].attributes.warnings)) ?? '';
}
/** The warnings in force now: never a cancelled one, never one past its expiry. The header, the morning board and the Weather page all read these. */
export function activeWarnings(hass: Hass | undefined, id: string, now = Date.now()): Warning[] {
  const list = hass?.states[id]?.attributes.warnings;
  return (Array.isArray(list) ? list as Warning[] : []).filter((x) => x && x.phase !== 'cancelled' && (!x.expiry_time || new Date(x.expiry_time).getTime() > now));
}

const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const WORDS: Record<string, string> = { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west' };
const deg = (b: unknown): number | undefined => typeof b === 'number' ? b : typeof b === 'string' && POINTS.includes(b.toUpperCase()) ? POINTS.indexOf(b.toUpperCase()) * 22.5 : undefined;
const point = (b: unknown): string => typeof b === 'string' ? b.toUpperCase() : typeof b === 'number' ? POINTS[Math.round(b / 22.5) % 16] : '';
const from = (b: unknown): string => { const p = point(b); return WORDS[p] ?? p; };
const num = (e: HassEntity | undefined): number | undefined => { const n = Number(e?.state); return e && e.state !== '' && Number.isFinite(n) ? n : undefined; };
const txt = (e: HassEntity | undefined): string | undefined => e && !['unknown', 'unavailable', ''].includes(e.state) ? e.state : undefined;
const clock = (iso: string | undefined): string => {
  const d = iso ? new Date(iso) : undefined;
  if (!d || Number.isNaN(d.getTime())) return '';
  const h = d.getHours(), m = d.getMinutes();
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};
const hourLabel = (d: Date): string => { const h = d.getHours(); return h === 0 ? '12 am' : h === 12 ? '12 pm' : `${h % 12} ${h < 12 ? 'am' : 'pm'}`; };
/** cold is blue, mild is green-gold, hot is red: one scale for every temperature on the page */
const tcol = (t: number): string => `hsl(${Math.round(Math.max(5, Math.min(210, 210 - ((t - 5) / 30) * 205)))} 78% 54%)`;
const uvWord = (n: number): string => n >= 11 ? 'Extreme' : n >= 8 ? 'Very high' : n >= 6 ? 'High' : n >= 3 ? 'Moderate' : 'Low';

/* ---- the sky, drawn: one picture per kind of weather, on a 64 × 64 square ---- */
const CLOUD = 'M18 46a10 10 0 0 1 1.6-19.9A14 14 0 0 1 46.5 24 9.5 9.5 0 0 1 46 46z';
const sun = (x = 32, y = 32, r = 11) => svg`<g class="sun" style="transform-origin:${x}px ${y}px"><g class="rays">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => svg`<path d="M${x} ${y - r - 4}v-6" transform="rotate(${a} ${x} ${y})"></path>`)}</g><circle class="disc" cx=${x} cy=${y} r=${r}></circle></g>`;
const moon = (x = 32, y = 32, s = 1) => svg`<g transform="translate(${x - 32 * s} ${y - 32 * s}) scale(${s})"><path class="moon" d="M44 38.5A15 15 0 1 1 26.5 19a12 12 0 0 0 17.5 19.500z"></path><path class="star s1" d="M46 14l1.3 3.2 3.2 1.3-3.2 1.300L46 23l-1.3-3.2-3.2-1.3 3.2-1.300z"></path><path class="star s2" d="M52 30l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"></path></g>`;
const cloud = (cls = '', t = '') => svg`<path class="cloud ${cls}" d=${CLOUD} transform=${t}></path>`;
const drops = (n: number) => svg`<g class="drops">${Array.from({ length: n }, (_, i) => svg`<path class="drop" style="animation-delay:${-(i * 0.37) % 1.2}s" d="M${32 - (n - 1) * 5 + i * 10} 50l-2.5 7"></path>`)}</g>`;
const bolt = svg`<path class="bolt" d="M34 44l-7 10h6l-3 9 10-12h-6l4-7z"></path>`;
const glyph = (cond = ''): TemplateResult => {
  switch (cond) {
    case 'sunny': return sun();
    case 'clear-night': return moon();
    case 'partlycloudy': return svg`${sun(22, 22, 9)}${cloud('drift', 'translate(4 6)')}`;
    case 'cloudy': return svg`${cloud('back', 'translate(10 -8) scale(.8)')}${cloud('drift', 'translate(-2 4)')}`;
    case 'rainy': return svg`${cloud('', 'translate(0 -8)')}${drops(3)}`;
    case 'pouring': return svg`${cloud('dark', 'translate(0 -8)')}${drops(5)}`;
    case 'lightning': return svg`${cloud('dark', 'translate(0 -10)')}${bolt}`;
    case 'lightning-rainy': return svg`${cloud('dark', 'translate(0 -10)')}${bolt}${drops(2)}`;
    case 'hail': case 'snowy': case 'snowy-rainy': return svg`${cloud('', 'translate(0 -8)')}<g class="drops">${[20, 32, 44].map((x, i) => svg`<circle class="flake" style="animation-delay:${-i * 0.4}s" cx=${x} cy="52" r="2.2"></circle>`)}</g>`;
    case 'fog': return svg`${cloud('', 'translate(0 -12) scale(.95)')}<g class="gusts"><path d="M12 46h40M18 53h34M14 60h30"></path></g>`;
    case 'windy': case 'windy-variant': case 'exceptional': return svg`<g class="gusts"><path d="M8 24h30a6 6 0 1 0-6-6M8 34h42a6 6 0 1 1-6 6M8 44h22a5 5 0 1 1-5 5"></path></g>`;
    default: return cloud();
  }
};
const sky = (cond: string | undefined, size: number): TemplateResult => html`<svg class="sky" viewBox="0 0 64 64" width=${size} height=${size} role="img" aria-label=${COND[cond ?? ''] ?? cond ?? ''}>${glyph(cond)}</svg>`;

/* ---- what to wear and take, drawn: a child who cannot read yet still gets the advice ---- */
type TipId = 'sun' | 'rain' | 'jumper' | 'water' | 'inside' | 'blanket' | 'sleep' | 'outside';
const TIP_WORDS: Record<TipId, string> = { sun: 'Hat and sunscreen', rain: 'Raincoat', jumper: 'Jumper', water: 'Water bottle', inside: 'Stay inside', blanket: 'Extra blanket', sleep: 'Sleep well', outside: 'Play outside' };
/** (batch 47, R-095) an extra blanket is advised only when the night's forecast low is under this many degrees; a mild night says "Sleep well" */
export const BLANKET_UNDER = 12;
/** (batch 47, R-095) the sun is up: Home Assistant's sun when its state is one of its two real ones, else the clock (6 am to 7 pm). An unavailable sun at midday is not night */
export const sunUp = (sun: string | undefined, now: Date): boolean => sun === 'above_horizon' ? true : sun === 'below_horizon' ? false : now.getHours() >= 6 && now.getHours() < 19;
const TIP_ART: Record<TipId, TemplateResult> = {
  sun: svg`<ellipse cx="26" cy="38" rx="23" ry="6.500" fill="#f4c95d" stroke="#8a5a00" stroke-width="2.500"></ellipse><path d="M12 37c0-11 6-18 14-18s14 7 14 18z" fill="#ffe08a" stroke="#8a5a00" stroke-width="2.500" stroke-linejoin="round"></path><path d="M12.500 33.500h27" stroke="#d1495b" stroke-width="4"></path>
    <rect x="43" y="30" width="15" height="27" rx="4" fill="#fff" stroke="#8a5a00" stroke-width="2.500"></rect><rect x="46" y="23" width="9" height="7" rx="2" fill="#f77f00" stroke="#8a5a00" stroke-width="2.500"></rect><circle cx="50.500" cy="43.500" r="4" fill="#ffc533"></circle>`,
  rain: svg`<path d="M22 12c3 4 17 4 20 0l12 9-5 9-5-3v29H20V27l-5 3-5-9z" fill="#ffd23f" stroke="#7a5200" stroke-width="2.500" stroke-linejoin="round"></path><path d="M22 12c1 8 5 12 10 12s9-4 10-12" fill="#f4b400" stroke="#7a5200" stroke-width="2.500" stroke-linejoin="round"></path><path d="M32 24v32" stroke="#7a5200" stroke-width="2.500"></path><circle cx="35.500" cy="33" r="1.800" fill="#7a5200"></circle><circle cx="35.500" cy="43" r="1.800" fill="#7a5200"></circle>
    <path d="M7 40l-2 6M57 38l-2 6M9 52l-2 6" stroke="#3b9ae1" stroke-width="3" stroke-linecap="round"></path>`,
  jumper: svg`<path d="M23 12h18l14 8-3 30h-8l1-18-2 24H21l-2-24 1 18h-8L9 20z" fill="#2a9d8f" stroke="#12423c" stroke-width="2.500" stroke-linejoin="round"></path><path d="M23 12c2 5 16 5 18 0" fill="none" stroke="#12423c" stroke-width="2.500"></path><path d="M21 50h22M21 30l5 4 6-4 6 4 5-4" fill="none" stroke="#e9f5f3" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"></path>`,
  water: svg`<rect x="25" y="6" width="14" height="8" rx="2.500" fill="#118ab2" stroke="#0b3954" stroke-width="2.500"></rect><path d="M22 14h20l3 8v32a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4V22z" fill="#bfe9ff" stroke="#0b3954" stroke-width="2.500" stroke-linejoin="round"></path><path d="M19.500 34c5-3 8 3 12.500 0s8 3 12.500 0V54a4 4 0 0 1-4 4H23.500a4 4 0 0 1-4-4z" fill="#3b9ae1"></path><path d="M19 22h26" stroke="#0b3954" stroke-width="2.500"></path>`,
  inside: svg`<path d="M8 30L32 10l24 20" fill="none" stroke="#5c3d2e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></path><path d="M14 28v28h36V28L32 13z" fill="#ffe8c2" stroke="#5c3d2e" stroke-width="2.500" stroke-linejoin="round"></path><path d="M34 28l-8 12h6l-3 10 10-13h-6l4-9z" fill="#ffd21f" stroke="#b27f00" stroke-width="1.500" stroke-linejoin="round"></path>`,
  blanket: svg`<path d="M6 22v32M6 44h52v10M58 44v-8a6 6 0 0 0-6-6H24v14" fill="none" stroke="#5c3d2e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="15" cy="34" r="5.500" fill="#ffd9b8" stroke="#5c3d2e" stroke-width="2.500"></circle><path d="M24 32h28a4 4 0 0 1 4 4v8H24z" fill="#7b8cde" stroke="#39428a" stroke-width="2.500" stroke-linejoin="round"></path><path d="M46 8a8 8 0 1 0 8 10 7 7 0 0 1-8-10z" fill="#f4dc7a" stroke="#8a6d00" stroke-width="1.500"></path>`,
  sleep: svg`<path d="M40 10a22 22 0 1 0 14 38 18 18 0 0 1-14-38z" fill="#ffe08a" stroke="#8a5a00" stroke-width="2.500" stroke-linejoin="round"></path><path d="M14 14l1.800 4.200 4.200 1.800-4.200 1.800-1.800 4.200-1.800-4.200-4.200-1.800 4.200-1.800zM52 8l1.200 2.800 2.800 1.200-2.800 1.200-1.200 2.800-1.200-2.800-2.800-1.200 2.800-1.200z" fill="#7b8cde" stroke="#39428a" stroke-width="1.500" stroke-linejoin="round"></path>`,
  outside: svg`<circle cx="46" cy="18" r="9" fill="#ffc533"></circle><circle cx="26" cy="40" r="17" fill="#ef476f" stroke="#7d1535" stroke-width="2.500"></circle><path d="M12 31c9 2 17 2 28-1M11 47c10-3 20-3 30 1M26 23v34" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round"></path>`
};
const tipPic = (id: TipId, size = 64): TemplateResult => html`<svg viewBox="0 0 64 64" width=${size} height=${size} aria-hidden="true">${TIP_ART[id]}</svg>`;
/** (batch 29, R-048) Weather's own drawings are the pictures for the same things on the morning board and a child's page: one instruction,
 *  one picture. A thing to bring or wear that Weather also advises (a hat or sunscreen, a raincoat, a jumper, a water bottle) is drawn so. */
export const tipOfThing = (text: string): TipId | undefined =>
  /\b(hats?|sun ?hat|sunscreen|sun ?cream)\b/i.test(text) && !/\bswim/i.test(text) ? 'sun' : /\b(raincoat|rain ?coat|rain ?jacket|umbrella)\b/i.test(text) ? 'rain'
    : /\b(jumper|jacket|hoodie|coat)\b/i.test(text) ? 'jumper' : /\b(water|drink) ?bottle\b/i.test(text) ? 'water' : undefined;
/** Weather's drawing for one of its advice pictures, sized by the text around it (1em) unless a size is given */
export const tipArt = (id: TipId, size?: number): TemplateResult => html`<svg class="tipart" viewBox="0 0 64 64" width=${size ?? '1em'} height=${size ?? '1em'} aria-hidden="true" data-tip=${id}>${TIP_ART[id]}</svg>`;
export type { TipId };
const speakerIcon = svg`<svg class="i" viewBox="0 0 24 24" style="--s:26px" aria-hidden="true"><path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z"></path><path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"></path></svg>`;

/** How each look and world talks about the weather. */
const TITLES: Record<string, [string, string, string, string]> = {
  glass: ['Right now', 'The next hours', 'The week ahead', 'From above'],
  fridge: ['Today', 'Later on', 'This week', 'Rain and wind'],
  orbit: ['Weather now', 'Next 24 hours', 'Seven-day outlook', 'Rain radar and wind'],
  sports: ['Pitch report', 'The next hours', 'The week ahead', 'Rain radar and wind']
};


/** Weather: what it is doing now, the next hours, the week, and the rain and wind seen from above. */
export class FhWeather extends LitElement {
  readonly lookCtl = new LookController(this);
  readonly fitCtl = new FitController(this as never);
  static styles = [styles, css`
    :host { display: grid; flex: 1; min-height: 0; gap: 16px; grid-template-columns: 330px minmax(0, 1fr) 300px; grid-template-rows: minmax(0, 1fr) auto; }
    section { border-radius: 28px; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; min-width: 0; min-height: 0; }
    h2 { font-size: var(--fs-4); font-weight: var(--w-heavy, 800); }
    .wnow { grid-area: 1 / 1 / 3 / 2; overflow: auto; }
    .wmaps { grid-area: 1 / 2; padding: 12px; }
    .wweek { grid-area: 1 / 3 / 3 / 4; }
    .whours { grid-area: 2 / 2; padding-bottom: 10px; }
    :host([data-shape='tall']) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: max-content max-content 380px; overflow-y: auto; }
    :host([data-shape='tall']) .wnow { overflow: visible; }
    :host([data-shape='tall']) .wnow { grid-area: 1 / 1; }
    :host([data-shape='tall']) .wweek { grid-area: 1 / 2; }
    :host([data-shape='tall']) .whours { grid-area: 2 / 1 / 3 / 3; }
    :host([data-shape='tall']) .wmaps { grid-area: 3 / 1 / 4 / 3; }
    /* tablets narrower than the canvas: narrower side columns; under 900 px the portrait arrangement, and the page scrolls */
    :host([data-shape='wide'][data-n1]) { grid-template-columns: 290px minmax(0, 1fr) 264px; }
    :host([data-shape='wide'][data-n2]) { grid-template-columns: 252px minmax(0, 1fr) 252px; gap: 12px; }
    :host([data-shape='wide'][data-n2]) section { padding: 14px; }
    :host([data-shape='wide'][data-n3]) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: max-content max-content 380px; overflow-y: auto; }
    :host([data-shape='wide'][data-n3]) .wnow { overflow: visible; grid-area: 1 / 1; }
    :host([data-shape='wide'][data-n3]) .wweek { grid-area: 1 / 2; }
    :host([data-shape='wide'][data-n3]) .whours { grid-area: 2 / 1 / 3 / 3; }
    :host([data-shape='wide'][data-n3]) .wmaps { grid-area: 3 / 1 / 4 / 3; }
    /* a dry day (0.38.3): the radar has nothing to show, so it is a small card and the hours and the week have the room; it is large only while rain is about, or when asked for */
    :host([data-dry][data-shape='wide']:not([data-n3])) { grid-template-rows: auto minmax(0, 1fr); }
    :host([data-dry][data-shape='wide']:not([data-n3])) .whours { grid-area: 1 / 2; }
    :host([data-dry][data-shape='wide']:not([data-n3])) .wweek { grid-area: 2 / 2; }
    :host([data-dry][data-shape='wide']:not([data-n3])) .wmaps { grid-area: 1 / 3 / 3 / 4; }
    :host([data-dry][data-shape='wide']:not([data-n3])) .days { flex-direction: row; justify-content: stretch; gap: 8px; overflow: visible; }
    :host([data-dry][data-shape='wide']:not([data-n3])) .wday { flex: 1 1 0; min-width: 0; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 6px; padding: 14px 4px 10px; text-align: center; }
    :host([data-dry][data-shape='wide']:not([data-n3])) .wday > .sky { width: 58px; height: 58px; }
    :host([data-dry][data-shape='wide']:not([data-n3])) .wday .rng { align-self: stretch; grid-template-columns: 1fr 1fr; grid-template-areas: 'hi lo' 'track track' 'wet wet'; grid-template-rows: auto auto 20px; gap: 6px 8px; padding: 0 6px; font-size: var(--fs-3); }
    :host([data-dry][data-shape='wide']:not([data-n3])) .wday .rng > span:nth-child(3) { grid-area: hi; text-align: right; }
    :host([data-dry][data-shape='wide']:not([data-n3])) .wday .lo { grid-area: lo; text-align: left; }
    :host([data-dry][data-shape='wide']:not([data-n3])) .wday .track { grid-area: track; }
    :host([data-dry][data-shape='wide']:not([data-n3])) .wday .wet { grid-area: wet; margin-top: 0; white-space: nowrap; }
    /* a day's column is too narrow for the millimetres as well: the chance is what decides the raincoat */
    :host([data-dry][data-shape='wide']:not([data-n3])) .wday .wet .mm { display: none; }
    /* (the full check, 0.38.23) a day narrower than "27° 14°" with its padding (a tablet, 1280 x 800: 54 to 67 px) shows the top over the low, so both stay in its tile; the wall's days are wider and keep the two side by side */
    :host([data-dry][data-shape='wide']:not([data-n3])) .wday { container-type: inline-size; }
    @container (max-width: 72px) {
      :host([data-dry][data-shape='wide']:not([data-n3])) .wday .rng { grid-template-columns: 1fr; grid-template-areas: 'hi' 'lo' 'track' 'wet'; grid-template-rows: auto auto auto 20px; gap: 2px; padding: 0; }
      :host([data-dry][data-shape='wide']:not([data-n3])) .wday .rng > span:nth-child(3), :host([data-dry][data-shape='wide']:not([data-n3])) .wday .lo { text-align: center; }
      :host([data-dry][data-shape='wide']:not([data-n3])) .wday .track { margin-top: 4px; }
    }
    .mapsize { height: 44px; padding: 0 16px; flex-shrink: 0; font-size: var(--fs-2); white-space: nowrap; }
    .dryline { font-size: var(--fs-2); font-weight: var(--w-semi, 600); padding: 0 6px; }
    :host([data-phone]) { display: flex; flex-direction: column; flex: none; }
    :host([data-phone]) .wmaps { height: 420px; }
    :host([data-phone]) section { border-radius: 22px; }

    /* now */
    .top { display: flex; align-items: center; gap: 12px; }
    .wtemp { font-size: var(--fs-d3); line-height: .95; font-weight: var(--w-heavy, 800); font-variant-numeric: tabular-nums; letter-spacing: -.03em; }
    .wtemp sup { font-size: .45em; vertical-align: top; position: relative; top: .1em; }
    .cond { font-size: var(--fs-3); font-weight: var(--w-bold, 700); }
    /* advice a child can act on: up to three pictures of what to wear or take, and a button that says it aloud */
    .wtip { display: flex; gap: 8px; align-items: center; padding: 8px 8px 8px 10px; border-radius: 16px; background: var(--chip); }
    .tips { flex: 1; min-width: 0; display: flex; gap: 6px; justify-content: space-around; }
    .tipone { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; font-family: 'Inter', system-ui, sans-serif; font-size: var(--fs-2); font-weight: var(--w-bold, 700); line-height: 1.15; }
    .tipone svg { width: 64px; height: 64px; flex-shrink: 0; }
    .speak { width: 52px; height: 52px; /* token */ border-radius: 50%; background: var(--chip-strong); box-shadow: inset 0 0 0 2px var(--ink2); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .said { font-size: var(--fs-2); line-height: 1.4; color: var(--ink2); font-weight: var(--w-semi, 600); margin: 0; }
    .facts { display: grid; grid-template-columns: repeat(6, 1fr); gap: 0 12px; }
    .wfact { grid-column: span 2; }
    .wfact.half { grid-column: span 3; }
    /* facts are readings, not controls: plain figures on ruled lines, with no filled or outlined tile to tap */
    .wfact { border-bottom: 1px solid color-mix(in srgb, var(--ink) 14%, transparent); padding: 6px 2px; display: flex; flex-direction: column; gap: 1px; min-width: 0; }
    .wfact.wide { grid-column: span 6; flex-direction: row; align-items: center; gap: 12px; }
    .wfact.stack { flex-direction: column; align-items: flex-start; gap: 1px; }
    .wfact b { font-size: var(--fs-3); font-weight: var(--w-bold, 700); line-height: 1.2; overflow-wrap: break-word; }
    .wfact small { font-size: var(--fs-2); color: var(--ink2); font-weight: var(--w-semi, 600); line-height: 1.25; }
    /* the card tightens in steps until it fits: the Bureau's paragraph goes first, then the least urgent readings */
    .wnow[data-fit] { gap: 8px; }
    .wnow[data-fit] .said { display: none; }
    .wnow[data-fit='2'] .tipone svg, .wnow[data-fit='3'] .tipone svg { width: 40px; height: 40px; }
    .wnow[data-fit='2'] .wtip, .wnow[data-fit='3'] .wtip { padding: 4px 6px 4px 10px; }
    .wnow[data-fit='2'] .tipone, .wnow[data-fit='3'] .tipone { flex-direction: row; justify-content: center; gap: 6px; }
    .wnow[data-fit='3'] .x3 { display: none; }
    .wnow[data-fit='2'] .wtemp, .wnow[data-fit='3'] .wtemp { font-size: var(--fs-d2); }
    .wnow[data-fit='3'] { gap: 6px; padding-top: 12px; padding-bottom: 12px; }
    .wwarn { display: flex; gap: 10px; align-items: center; padding: 10px 12px; border-radius: 16px; background: var(--danger, #dc2626); color: #fff; font-size: var(--fs-2); font-weight: var(--w-bold, 700); line-height: 1.25; }
    .wcomp { flex-shrink: 0; }
    .wcomp .ring { fill: none; stroke: var(--ink2); stroke-width: 1.5; opacity: .5; }
    .wcomp text { font-size: var(--fs-2); font-weight: 800; fill: var(--ink2); text-anchor: middle; dominant-baseline: central; }
    .wcomp .needle { fill: var(--accent); transform-origin: 32px 32px; }
    .wcomp .sway { transform-origin: 32px 32px; animation: sway 3.600s ease-in-out infinite; animation-play-state: var(--motion, running); }
    @keyframes sway { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(6deg); } }

    /* hours */
    .hscroll { overflow-x: auto; overflow-y: hidden; scrollbar-width: none; }
    .hscroll::-webkit-scrollbar { display: none; }
    .hscroll:focus-visible { outline: 3px solid var(--ink); outline-offset: 3px; border-radius: 8px; }
    /* whole hours only: the columns are sized to the strip, and an edge with more beyond it fades */
    /* More and Less sit beside the card's name, as the hours card's arrows do: the readings below keep the room (4d: humidity stays when More is open, 94) */
    .nhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; margin: -8px 0 -6px; flex-shrink: 0; }
    .nhead h2 { flex: 0 1 auto; min-width: 0; }
    .nhead .wmore { height: 44px; padding: 0 16px; flex-shrink: 0; }
    .hhead { display: flex; align-items: center; gap: 8px; min-height: 44px; margin: -8px 0 -6px; }
    .hhead h2 { flex: 0 1 auto; min-width: 0; }
    .hhead button { width: 44px; height: 44px; border-radius: 50%; background: var(--chip); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .hchart { display: block; }
    .hchart text { font-size: var(--fs-2); font-weight: 600; fill: var(--ink2); text-anchor: middle; }
    .hchart .wind { font-size: var(--fs-2); }
    /* a wind figure carries its unit under it, so a row that turns from rain to wind still says which it is (batch 5) */
    .hchart .wunit { font-size: var(--fs-1); fill: var(--ink2); }
    /* the unit is said once, here, so the hours below carry the number alone */
    .hkey { flex: 1 1 0; min-width: 0; font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .hchart .tv { font-size: var(--fs-2); font-weight: 800; fill: var(--ink); }
    .hchart .line { fill: none; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
    .hchart .area { opacity: .16; }
    .hchart .rainbar { fill: #3b9ae1; }
    .hchart .raintxt { fill: color-mix(in srgb, #2b84c8 50%, var(--ink)); font-size: var(--fs-2); font-weight: 700; }
    .hchart .day { font-size: var(--fs-2); font-weight: 800; letter-spacing: .04em; text-transform: uppercase; fill: var(--ink); }
    .hchart .split { stroke: var(--ink2); stroke-width: 1; stroke-dasharray: 2 4; opacity: .5; }

    /* week */
    .days { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 4px; overflow: auto; }
    .wday { display: grid; grid-template-columns: 52px 40px 1fr; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 14px; min-height: 52px; }
    .wday.today { background: var(--chip); }
    /* in the dark today is a ring, as on the planner's week, not a lighter fill (4d: backlog 113) */
    :host([data-dark]) .wday.today { background: var(--chip-soft); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--primary) 62%, transparent); }
    .wday .dn { font-size: var(--fs-3); font-weight: var(--w-bold, 700); }
    .wday .dn small { display: block; font-size: var(--fs-2); color: var(--ink2); font-weight: var(--w-semi, 600); }
    .wday .rng { display: grid; grid-template-columns: 30px 1fr 30px; align-items: center; gap: 6px; font-size: var(--fs-2); font-weight: var(--w-bold, 700); font-variant-numeric: tabular-nums; }
    .wday .lo { color: var(--ink2); text-align: right; }
    .wday .wet { grid-column: 1 / -1; font-size: var(--fs-2); font-weight: 700; color: var(--wet, color-mix(in srgb, #2b84c8 50%, var(--ink))); margin-top: -2px; }
    .track { height: 8px; border-radius: 4px; background: var(--track); position: relative; }
    .wbar { position: absolute; top: 0; bottom: 0; border-radius: 4px; min-width: 8px; }

    /* maps */
    .mhead { display: flex; align-items: center; gap: 10px; padding: 2px 6px 0; }
    .mhead h2 { flex: 1; }
    .mhead .seg button { font-size: var(--fs-2); }
    .mhead .seg button[aria-pressed='false'] { color: var(--ink); }
    .mbox { flex: 1; min-height: 0; border-radius: 18px; overflow: hidden; position: relative; background: var(--chip-soft); }
    .mbox iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
    .none { margin: auto; padding: 20px; text-align: center; color: var(--ink2); font-weight: var(--w-semi, 600); font-size: var(--fs-2); line-height: 1.4; max-width: 340px; }
    .credit { font-size: var(--fs-2); color: var(--ink2); padding: 0 6px; }
    .off { grid-column: 1 / -1; align-items: center; justify-content: center; text-align: center; gap: 8px; }
    .off p { margin: 0; font-size: var(--fs-3); line-height: 1.4; max-width: 520px; }
    .off .retry { height: 52px; padding: 0 22px; border-radius: 999px; background: var(--chip-strong); box-shadow: inset 0 0 0 2px var(--ink2); font-size: var(--fs-3); font-weight: var(--w-bold, 700); margin-top: 6px; }

    /* the drawn sky */
    .sky { flex-shrink: 0; overflow: visible; }
    .sky .disc { fill: #ffc533; }
    .sky .rays { stroke: #ffb300; stroke-width: 3.5; stroke-linecap: round; fill: none; transform-origin: inherit; transform-box: view-box; animation: spin 40s linear infinite; animation-play-state: var(--motion, running); }
    .sky .sun { transform-box: view-box; }
    .sky .moon { fill: #f4dc7a; stroke: rgba(90, 70, 10, .35); stroke-width: 1.5; }
    .sky .star { fill: #ffe27a; animation: twk 3.200s ease-in-out infinite; animation-play-state: var(--motion, running); }
    .sky .s2 { animation-delay: -1.500s; }
    .sky .cloud { fill: #fff; stroke: rgba(40, 60, 90, .22); stroke-width: 1.5; }
    .sky .cloud.back { fill: #dfe7ef; }
    .sky .cloud.dark { fill: #aab6c4; }
    .sky .drift { animation: drift 9s ease-in-out infinite; animation-play-state: var(--motion, running); }
    .sky .drop { stroke: #3b9ae1; stroke-width: 3; stroke-linecap: round; fill: none; animation: fall 1.200s linear infinite; animation-play-state: var(--motion, running); }
    .sky .flake { fill: #bfe3ff; stroke: #7fb7e0; animation: fall 1.800s linear infinite; animation-play-state: var(--motion, running); }
    .sky .bolt { fill: #ffd21f; stroke: #e0a800; stroke-width: 1; stroke-linejoin: round; animation: flash 4s steps(1) infinite; animation-play-state: var(--motion, running); }
    .sky .gusts { fill: none; stroke: var(--ink2); stroke-width: 3.5; stroke-linecap: round; animation: drift 5s ease-in-out infinite; animation-play-state: var(--motion, running); }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes twk { 50% { opacity: .25; } }
    @keyframes drift { 0%, 100% { translate: -1.500px 0; } 50% { translate: 2.500px 0; } }
    @keyframes fall { 0% { translate: 1px -4px; opacity: 0; } 25% { opacity: 1; } 100% { translate: -2px 7px; opacity: 0; } }
    @keyframes flash { 0%, 100% { opacity: 1; } 6% { opacity: .2; } 9% { opacity: 1; } 12% { opacity: .2; } 16% { opacity: 1; } }
  `];

  static properties = { hass: { attribute: false }, entity: {}, page: { attribute: false }, theme: {}, _moreL: { state: true }, _moreR: { state: true }, _days: { state: true }, _hours: { state: true }, _map: { state: true }, _big: { state: true }, _more: { state: true }, _failed: { state: true }, _hw: { state: true }, _windOk: { state: true } };
  /** width of one hour's column, so the strip always shows whole hours */
  private _hw = 58;
  private _ro?: ResizeObserver;
  private _moreL = false;
  private _moreR = false;
  hass?: Hass;
  entity = '';
  page: WeatherPageConfig = {};
  theme = '';
  private _days: Day[] = [];
  private _hours: Hour[] = [];
  private _map: 'radar' | 'wind' = 'radar';
  /** humidity, fire danger and sunrise: shown when More is tapped */
  private _more = false;
  /** the map's size on a dry day, when someone on this screen has chosen it (kept in this browser, 4d: backlog 110); while rain is about the map is large whatever was chosen */
  private _big?: boolean = (() => { try { const v = localStorage.getItem(MAP_KEY); return v === 'big' ? true : v === 'small' ? false : undefined; } catch { return undefined; } })();
  /** Rain about: it is raining or storming, a warning is current, or the next six hours bring a real chance of it. With no hours to go by, the day's own chance decides. */
  private _rainAbout(): boolean {
    const WET = /rain|pour|lightning|hail|snow/, st = this.hass?.states[this.entity]?.state ?? '';
    if (WET.test(st)) return true;
    if (activeWarnings(this.hass, this._warnId).length) return true;
    const now = Date.now(), soon = this._hours.filter((h) => { const t = new Date(h.datetime).getTime(); return t >= now - 30 * 60000 && t <= now + 6 * 3600000; });
    if (soon.length) return soon.some((h) => (h.precipitation_probability ?? 0) >= 40 || WET.test(h.condition ?? ''));
    return (num(this._f('rain_chance')) ?? this._today()?.precipitation_probability ?? 0) >= 60;
  }
  /** whether the map is the large piece of the page now */
  private get _mapLarge(): boolean { return this._rainAbout() || this._big === true; }
  private _chooseMap(big: boolean): void { this._big = big; try { localStorage.setItem(MAP_KEY, big ? 'big' : 'small'); } catch { /* not kept: this visit only */ } }
  private _failed = false;
  /** whether the wind map's site answers: undefined until asked. The map is a page from the internet; without it the frame would show the browser's own error */
  private _windOk?: boolean;
  private _windBusy = false;
  private _windAsk?: number;
  private _timer?: number;
  private _loadedFor = '';

  connectedCallback(): void {
    super.connectedCallback();
    this._timer = window.setInterval(() => this._load(), 10 * 60000);
    this._offHouse = onHouse((isUp) => { if (isUp) window.setTimeout(() => { if (this.isConnected) void this._load(); }, 2000); });
    if (typeof ResizeObserver !== 'undefined') { this._ro = new ResizeObserver(() => this._measure()); this._ro.observe(this); }
  }
  private _offHouse?: () => void;
  disconnectedCallback(): void { super.disconnectedCallback(); clearInterval(this._timer); this._offHouse?.(); clearTimeout(this._windAsk); this._windAsk = undefined; this._ro?.disconnect(); }
  protected updated(): void { this.toggleAttribute('data-dry', !!this.entity && !this._mapLarge); this._measure(); }
  /** Size the hour columns so a whole number of them fills the strip, and mark the edges that have more beyond them. */
  private _measure(): void {
    const el = this.renderRoot.querySelector('.hscroll') as HTMLElement | null;
    if (!el || !el.clientWidth) return;
    const w = el.clientWidth / Math.max(1, Math.floor(el.clientWidth / 58));
    if (Math.abs(w - this._hw) > 0.05) { this._hw = w; return; }
    const r = el.scrollWidth - el.scrollLeft - el.clientWidth > 4, l = el.scrollLeft > 4;
    el.toggleAttribute('data-more-r', r); el.toggleAttribute('data-more-l', l);
    if (r !== this._moreR || l !== this._moreL) { this._moreR = r; this._moreL = l; }
  }
  private _snapTimer?: number;
  /** After a swipe the strip settles on a whole hour. */
  private _hscrolled(e: Event): void {
    const el = e.currentTarget as HTMLElement;
    this._measure();
    clearTimeout(this._snapTimer);
    this._snapTimer = window.setTimeout(() => { const to = Math.min(el.scrollWidth - el.clientWidth, Math.round(el.scrollLeft / this._hw) * this._hw); if (Math.abs(to - el.scrollLeft) > 1) el.scrollTo({ left: to, behavior: 'smooth' }); }, 140);
  }

  /** The Bureau's sensors, found by what they are called unless the config names them. */
  private get _obs(): string {
    if (this.page.observations) return this.page.observations;
    const id = Object.keys(this.hass?.states ?? {}).find((k) => k.startsWith('sensor.') && k.endsWith('_temp_feels_like'));
    return id ? id.slice(7, -16) : '';
  }
  private get _fc(): string { return forecastPrefix(this.hass, this.entity, this.page); }
  private get _warnId(): string { return warnSensor(this.hass, this.entity, this.page); }
  private get _hourlyId(): string {
    if (this.page.hourly) return this.page.hourly;
    const guess = `${this.entity}_hourly`;
    return this.hass?.states[guess] ? guess : this.entity;
  }
  private _o(key: string): HassEntity | undefined { return this._obs ? this.hass?.states[`sensor.${this._obs}_${key}`] : undefined; }
  private _f(key: string): HassEntity | undefined { return this._fc ? this.hass?.states[`sensor.${this._fc}_${key}_0`] : undefined; }
  private _ids(): string[] {
    const o = this._obs, f = this._fc;
    return [this.entity, this._hourlyId, this._warnId,
      ...['temp', 'temp_feels_like', 'humidity', 'wind_speed_kilometre', 'wind_direction', 'gust_speed_kilometre', 'rain_since_9am'].map((k) => `sensor.${o}_${k}`),
      ...['extended_text', 'uv_max_index', 'uv_start_time', 'uv_end_time', 'rain_chance', 'rain_amount_range', 'fire_danger'].map((k) => `sensor.${f}_${k}_0`)];
  }

  protected shouldUpdate(ch: PropertyValues): boolean {
    if (ch.size === 1 && ch.has('hass')) {
      return changed(ch.get('hass') as Hass | undefined, this.hass, this._ids());
    }
    return true;
  }
  protected willUpdate(): void {
    if (this.hass && this.entity && this._loadedFor !== this.entity) { this._loadedFor = this.entity; this._load(); }
  }

  private async _forecast(id: string, type: 'daily' | 'hourly'): Promise<Day[]> {
    const res = await this.hass!.callWS<any>({ type: 'call_service', domain: 'weather', service: 'get_forecasts', service_data: { type }, target: { entity_id: id }, return_response: true });
    return res?.response?.[id]?.forecast ?? [];
  }
  private async _load(): Promise<void> {
    if (!this.hass || !this.entity) return;
    const [d, h] = await Promise.allSettled([this._forecast(this.entity, 'daily'), this._forecast(this._hourlyId, 'hourly')]);
    // what was read is kept (house.ts); while Home Assistant is away the page shows the forecast it last had, the hours already past left out
    if (d.status === 'fulfilled' && d.value.length) { this._days = d.value; keep(`wx:${this.entity}:daily`, d.value); }
    else if (!this._days.length) { const k = kept<Day[]>(`wx:${this.entity}:daily`); if (k) { this._days = k.v; noteKept(k.at); } }
    if (h.status === 'fulfilled') { this._hours = h.value; keep(`wx:${this._hourlyId}:hourly`, h.value); }
    else if (!this._hours.length) { const k = kept<Day[]>(`wx:${this._hourlyId}:hourly`); if (k) { const now = Date.now() - 3_600_000; this._hours = k.v.filter((x) => new Date(x.datetime).getTime() >= now); noteKept(k.at); } }
    this._failed = d.status === 'rejected' && !this._days.length;
  }

  /* ---------------- what to say ---------------- */

  private _today(): Day | undefined {
    const key = new Date().toDateString();
    return this._days.find((d) => new Date(d.datetime).toDateString() === key) ?? this._days[0];
  }
  private _uv(): { max?: number; from: string; to: string } {
    const hours = this._hours.filter((h) => new Date(h.datetime).toDateString() === new Date().toDateString());
    const sensor = num(this._f('uv_max_index'));
    const max = sensor ?? this._today()?.uv_index ?? (hours.length ? Math.max(...hours.map((h) => h.uv_index ?? 0)) : undefined);
    return { max, from: clock(txt(this._f('uv_start_time'))), to: clock(txt(this._f('uv_end_time'))) };
  }
  /** Up to three things to wear or take today, most important first, with the sentence that is read aloud for each. */
  private _tips(): { id: TipId; say: string }[] {
    const t = this._today(), uv = this._uv(), now = new Date(), out: { id: TipId; say: string }[] = [];
    const chance = num(this._f('rain_chance')) ?? t?.precipitation_probability ?? 0;
    const top = t?.temperature, temp = num(this._o('temp')) ?? this.hass?.states[this.entity]?.attributes.temperature;
    const state = this.hass?.states[this.entity]?.state ?? '';
    const night = now.getHours() >= 19 || now.getHours() < 5;
    if (/lightning/.test(state)) out.push({ id: 'inside', say: 'Storms about. Stay inside until the thunder has gone.' });
    if (/rain|pour/.test(state)) out.push({ id: 'rain', say: 'It is raining. Raincoat or umbrella if you go out.' });
    else if (!night && chance >= 60) out.push({ id: 'rain', say: 'Rain is likely today. Pack a raincoat.' });
    if (!night && (uv.max ?? 0) >= 3 && !/lightning|rain|pour/.test(state)) out.push({ id: 'sun', say: `The sun is strong today. Hat and sunscreen${uv.from && uv.to ? ` from ${uv.from} to ${uv.to}` : ''}.` });
    if (!night && top !== undefined && top >= 30) out.push({ id: 'water', say: `A hot day, up to ${Math.round(top)} degrees. Take your water bottle.` });
    if (temp !== undefined && temp < 14) out.push({ id: 'jumper', say: 'It is chilly. Put a jumper on.' });
    if (night && !out.length && t?.templow !== undefined && t.templow < BLANKET_UNDER) out.push({ id: 'blanket', say: 'A cold night coming. Extra blanket.' });
    if (!out.length) out.push(night ? { id: 'sleep', say: 'A calm night. Sleep well.' } : { id: 'outside', say: 'A good day to be outside.' });
    return out.slice(0, 3);
  }
  /** Home Ground's verdict tile sums up the same advice the page already gives: wet weather first, then sun and heat. */
  private _verdict(tips: { id: TipId }[]): Verdict { return tips.some((t) => t.id === 'inside' || t.id === 'rain') ? 'wet' : tips.some((t) => t.id === 'sun' || t.id === 'water') ? 'hat' : 'on'; }
  /* ---------------- drawing ---------------- */

  private _titles(): [string, string, string, string] { return TITLES[getLook()] ?? TITLES.glass; }

  private _compass(bearing: unknown): TemplateResult {
    const d = deg(bearing);
    return html`<svg class="wcomp" viewBox="0 -8 64 72" width="56" height="63" aria-hidden="true">
      ${svg`<circle class="ring" cx="32" cy="32" r="24"></circle>
        <text x="32" y="-1">N</text>
        ${d === undefined ? nothing : svg`<g class="sway"><path class="needle" transform="rotate(${d + 180} 32 32)" d="M32 13l6.5 16h-4.500v19h-4v-19h-4.500z"></path></g>`}`}
    </svg>`;
  }

  private _now(): TemplateResult {
    const w = this.hass?.states[this.entity], a = w?.attributes ?? {}, t = this._today();
    const temp = num(this._o('temp')) ?? a.temperature, feels = num(this._o('temp_feels_like')) ?? a.apparent_temperature;
    const wind = num(this._o('wind_speed_kilometre')) ?? a.wind_speed, gust = num(this._o('gust_speed_kilometre')) ?? a.wind_gust_speed;
    const dir = txt(this._o('wind_direction')) ?? a.wind_bearing, hum = num(this._o('humidity')) ?? a.humidity;
    const since = num(this._o('rain_since_9am')), chance = num(this._f('rain_chance')) ?? t?.precipitation_probability;
    const range = txt(this._f('rain_amount_range')), uv = this._uv(), fire = txt(this._f('fire_danger'));
    const rise = clock(txt(this._f('astronomical_sunrise_time'))), set = clock(txt(this._f('astronomical_sunset_time')));
    const said = txt(this._f('extended_text'));
    const warns = activeWarnings(this.hass, this._warnId);
    const fact = (big: unknown, small: string, cls = '') => html`<div class="wfact ${cls}"><b>${big}</b><small>${small}</small></div>`;
    const tips = this._tips(), night = new Date().getHours() >= 19 || new Date().getHours() < 5;
    // three thirds when they fit; with the fire danger (a long word that must not be cut) the small readings pair up in halves
    // humidity, the fire danger and sunrise sit behind More: they are a parent's readings, and the card is the wordiest on the panel
    const more = this._more, hasMore = hum !== undefined || !!fire || !!(rise && set);
    const small = [chance !== undefined, since !== undefined, more && hum !== undefined, more && !!fire].filter(Boolean).length, half = small === 4 || small === 2 ? 'half' : '';
    return html`<section class="glass wnow scrolly" data-fits>
      <div class="nhead"><h2>${this._titles()[0]}</h2>${hasMore ? html`<button class="pill tap wmore" data-act="wmore" aria-expanded=${String(more)} @click=${() => { sfx('tap'); this._more = !this._more; }}>${more ? 'Less' : 'More'}</button>` : nothing}</div>
      ${getLook() === 'sports' ? verdictTile(this._verdict(tips), true) : nothing}
      ${warns.map((x) => html`<div class="wwarn" role="alert"><span aria-hidden="true">⚠️</span><span>${x.short_title ?? x.title}</span></div>`)}
      ${/* what to wear and bring comes first: it is the line a child needs (UX review 5.9) */ nothing}
      <div class="wtip" role="group" aria-label="What to wear and bring today" data-first>
        <div class="tips">${tips.map((x) => html`<span class="tipone">${tipPic(x.id)}<span>${TIP_WORDS[x.id]}</span></span>`)}</div>
        <button class="speak tap" aria-label="Read the advice aloud" @click=${(e: Event) => { sfx('tap'); say(tips.map((x) => x.say).join(' '), e.currentTarget as Element); }}>${speakerIcon}</button>
      </div>
      <div class="top">
        ${sky(w?.state, 72)}
        <div>
          <div class="wtemp display">${temp !== undefined ? html`${Math.round(temp)}<sup>°</sup>` : '–'}</div>
          <div class="cond">${COND[w?.state ?? ''] ?? w?.state ?? ''}</div>
        </div>
      </div>
      <div class="muted" style="font-size:var(--fs-2);font-weight:var(--w-semi, 600)">
        ${feels !== undefined ? html`Feels like ${Math.round(feels)}°` : nothing}${t?.temperature !== undefined ? html`${feels !== undefined ? ' · ' : ''}Top ${Math.round(t.temperature)}°` : nothing}${t?.templow !== undefined && t.templow !== t.temperature ? html` · Low ${Math.round(t.templow)}°` : nothing}
      </div>
      <div class="facts">
        ${wind !== undefined ? html`<div class="wfact wide">${this._compass(dir)}<span style="display:flex;flex-direction:column;min-width:0"><b>${Math.round(wind)} km/h</b><small>Wind${dir !== undefined ? ` from the ${from(dir)}` : ''}${gust !== undefined ? ` · gusts\u00a0${Math.round(gust)}` : ''}</small></span></div>` : nothing}
        ${chance !== undefined ? fact(`${Math.round(chance)}%`, range && range !== '0' ? `Rain · ${range} mm` : 'Chance of rain', half) : nothing}
        ${since !== undefined ? fact(`${since} mm`, 'Since 9 am', `${half} x3`) : nothing}
        ${more && hum !== undefined ? fact(`${Math.round(hum)}%`, 'Humidity', half) : nothing}
        ${more && fire ? fact(fire, 'Fire danger', half) : nothing}
        ${uv.max !== undefined ? fact(`UV ${Math.round(uv.max)} · ${uvWord(uv.max)}`, uv.max >= 3 ? (uv.from && uv.to ? `Cover up ${uv.from} to ${uv.to}` : night ? 'Cover up in the daytime' : 'Cover up today') : 'No sun protection needed', 'wide stack') : nothing}
        ${more && rise && set ? fact(html`${rise} <span class="muted" style="font-weight:var(--w-semi, 600)">to</span> ${set}`, 'Sunrise to sunset', 'wide stack x2') : nothing}
      </div>
      ${said ? html`<p class="said">${said}</p>` : nothing}
    </section>`;
  }

  private _hoursChart(): TemplateResult {
    const now = Date.now() - 30 * 60000;
    const hs = this._hours.filter((h) => new Date(h.datetime).getTime() >= now).slice(0, 24);
    if (hs.length < 2) return html`<section class="glass whours"><h2>${this._titles()[1]}</h2><p class="muted" style="font-size:var(--fs-2);margin:0">Hour-by-hour weather is not available from this forecast.</p></section>`;
    // the first column says "Now": it shows the reading now, as "Right now" and the top bar do, not the forecast's hour (batch 5)
    const cur = Number(this.hass?.states[this.entity ?? '']?.attributes.temperature);
    if (Number.isFinite(cur)) hs[0] = { ...hs[0], temperature: cur };
    const W = this._hw, H = 158, n = hs.length, temps = hs.map((h) => h.temperature ?? 0);
    const lo = Math.min(...temps), hi = Math.max(...temps), y = (t: number) => 98 - ((t - lo) / Math.max(1, hi - lo)) * 24;
    const x = (i: number) => i * W + W / 2;
    const pts = hs.map((h, i) => `${x(i)} ${y(h.temperature ?? lo)}`);
    const step = (dir: number): void => { const el = this.renderRoot.querySelector<HTMLElement>('.hscroll'); if (el) el.scrollTo({ left: Math.round((el.scrollLeft + dir * el.clientWidth) / this._hw) * this._hw, behavior: motion(this).travel ? 'smooth' : 'auto' }); };
    return html`<section class="glass whours">
      <div class="hhead"><h2>${this._titles()[1]}</h2><span class="hkey">Chance of rain (%), or the wind when it is dry (km/h)</span>
        <button class="tap" data-act="earlier" aria-label="Earlier hours" ?disabled=${!this._moreL} @click=${() => step(-1)}>${icon('left', 20)}</button>
        <button class="tap" data-act="later" aria-label="Later hours" ?disabled=${!this._moreR} @click=${() => step(1)}>${icon('right', 20)}</button></div>
      <div class="hscroll" tabindex="0" role="img" @scroll=${this._hscrolled} aria-label=${`Next ${n} hours: ${hs.filter((_, i) => i % 3 === 0).map((h) => `${hourLabel(new Date(h.datetime))} ${Math.round(h.temperature ?? 0)} degrees`).join(', ')}`}>
        <svg class="hchart" width=${n * W} height=${H} viewBox="0 0 ${n * W} ${H}">
          ${svg`<defs><linearGradient id="tg" gradientUnits="userSpaceOnUse" x1="0" x2=${n * W} y1="0" y2="0">${hs.map((h, i) => svg`<stop offset=${i / (n - 1)} stop-color=${tcol(h.temperature ?? lo)}></stop>`)}</linearGradient></defs>
          <path class="area" fill="url(#tg)" d="M${x(0)} 122L${pts.join('L')}L${x(n - 1)} 122z"></path>
          <path class="line" stroke="url(#tg)" d="M${pts.join('L')}"></path>
          ${hs.map((h, i) => {
            const d = new Date(h.datetime), p = h.precipitation_probability ?? 0, newDay = i > 0 && d.getHours() === 0;
            return svg`
              ${newDay ? svg`<path class="split" d="M${i * W} 18V${H - 4}"></path><text class="day" x=${i * W + 4} y="12.5" style="text-anchor:start">${d.toLocaleDateString('en-AU', { weekday: 'short' })}</text>` : nothing}
              <text x=${x(i)} y=${newDay ? 26 : 13}>${i === 0 ? 'Now' : hourLabel(d)}</text>
              <svg class="sky" x=${x(i) - 15} y="30" width="30" height="30" viewBox="0 0 64 64">${glyph(h.condition)}</svg>
              <circle cx=${x(i)} cy=${y(h.temperature ?? lo)} r="3.5" fill=${tcol(h.temperature ?? lo)}></circle>
              <text class="tv" x=${x(i)} y=${y(h.temperature ?? lo) - 9}>${Math.round(h.temperature ?? 0)}°</text>
              ${p >= 10 ? svg`<rect class="rainbar" x=${x(i) - 13} y=${150 - (p / 100) * 14} width="26" height=${(p / 100) * 14 + 2} rx="2"></rect><text class="raintxt" x=${x(i)} y="133">${Math.round(p)}%</text>` : h.wind_speed !== undefined ? svg`<text class="wind" x=${x(i)} y="139">${Math.round(h.wind_speed)}</text><text class="wunit" x=${x(i)} y="153">km/h</text>` : nothing}`;
          })}`}
        </svg>
      </div>
    </section>`;
  }

  private _week(): TemplateResult {
    const days = this._days.slice(0, 7), today = new Date().toDateString();
    const lows = days.map((d) => d.templow ?? d.temperature ?? 0), highs = days.map((d) => d.temperature ?? 0);
    const lo = Math.min(...lows), hi = Math.max(...highs), span = Math.max(1, hi - lo);
    return html`<section class="glass wweek">
      <h2>${this._titles()[2]}</h2>
      ${!days.length ? html`<p class="muted" style="font-size:var(--fs-2);margin:0">${this._failed ? 'The forecast could not be loaded. It will try again shortly.' : 'Loading the forecast…'}</p>` : html`
      <div class="days" role="list">
        ${days.map((d, i) => {
          const dt = new Date(d.datetime), isToday = dt.toDateString() === today, p = d.precipitation_probability ?? 0;
          const l = d.templow ?? d.temperature ?? lo, h = d.temperature ?? hi, same = d.templow === undefined || d.templow === d.temperature;
          const name = isToday ? 'Today' : dt.toLocaleDateString('en-AU', { weekday: 'short' });
          return html`<div class="wday ${isToday ? 'today' : ''}" role="listitem" aria-label=${`${isToday ? 'Today' : dt.toLocaleDateString('en-AU', { weekday: 'long' })}: ${COND[d.condition ?? ''] ?? ''}, ${same ? '' : `${Math.round(l)} to `}${Math.round(h)} degrees${p >= 30 ? `, ${Math.round(p)} percent chance of rain` : ''}`}>
            <span class="dn">${name}<small>${dt.getDate()} ${dt.toLocaleDateString('en-AU', { month: 'short' })}</small></span>
            ${sky(i === 0 && d.condition === 'clear-night' ? 'clear-night' : d.condition, 38)}
            <span class="rng">
              <span class="lo">${same ? '' : `${Math.round(l)}°`}</span>
              <span class="track"><span class="wbar" style="left:${same ? ((h - lo) / span) * 100 - 4 : ((l - lo) / span) * 100}%;right:${100 - ((h - lo) / span) * 100}%;background:linear-gradient(90deg, ${tcol(l)}, ${tcol(h)})"></span></span>
              <span>${Math.round(h)}°</span>
              ${p >= 30 ? html`<span class="wet">💧 ${Math.round(p)}%${d.precipitation ? html`<span class="mm"> · ${d.precipitation} mm</span>` : ''}</span>` : nothing}
            </span>
          </div>`;
        })}
      </div>`}
    </section>`;
  }

  /** Home Ground goes dark under lights (from 6 pm until 6 am), and the radar map goes with it. */
  private get _eve(): boolean { const h = new Date().getHours(); return h >= 18 || h < 6; }
  private get _dark(): boolean { return getLook() === 'orbit' || getLook() === 'obsidian' || (getLook() === 'sports' && this._eve) || (getLook() === 'glass' && (this.theme === 'space' || glassDark())); }
  private _windUrl(): string {
    // rounded to a tenth of a degree (about 10 km): enough to centre the map, without sending the address of the house
    const lat = Math.round((this.hass?.config?.latitude ?? -31.95) * 10) / 10, lon = Math.round((this.hass?.config?.longitude ?? 115.86) * 10) / 10;
    const q = new URLSearchParams({ lat: String(lat), lon: String(lon), detailLat: String(lat), detailLon: String(lon), zoom: '6', level: 'surface', overlay: 'wind', product: 'ecmwf', menu: '', message: 'true', marker: '', calendar: 'now', pressure: '', type: 'map', location: 'coordinates', detail: '', metricWind: 'km/h', metricTemp: '°C', radarRange: '-1' });
    return `https://embed.windy.com/embed2.html?${q}`;
  }
  /** Asks whether the wind map's site answers; when it does not, asks again in three minutes while the map is wanted. */
  private _askWind(): void {
    if (this._windBusy || this._windAsk !== undefined) return;
    this._windBusy = true;
    void reachable(this._windUrl()).then((ok) => {
      this._windBusy = false; this._windOk = ok;
      if (!ok && this.isConnected) this._windAsk = window.setTimeout(() => { this._windAsk = undefined; forgetReach(); if (this.isConnected) this._askWind(); }, 3 * 60000);
    });
  }
  private _wind(): TemplateResult {
    if (this._windOk !== true) this._askWind();
    return this._windOk === true ? html`<iframe title="Wind map" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin" src=${this._windUrl()}></iframe>` /* (batch 44, R-025) no pop-ups, no new windows, no top navigation from the map */
      : this._windOk === false ? html`<p class="none" role="status" data-nonet>${NO_INTERNET('The wind map')}</p>` : html`<p class="none" aria-hidden="true"></p>`;
  }
  private _maps(): TemplateResult | typeof nothing {
    const wantRadar = this.page.radar !== false, wantWind = this.page.wind !== false;
    if (!wantRadar && !wantWind) return nothing;
    const lat = this.hass?.config?.latitude, lon = this.hass?.config?.longitude;
    const large = this._mapLarge, rain = this._rainAbout();
    // small, it is the rain radar alone (the wind map is a tap away, with the larger map)
    const tab = !wantRadar ? 'wind' : !wantWind || !large ? 'radar' : this._map;
    const size = rain ? nothing : html`<button class="pill tap mapsize" data-act="mapsize" aria-pressed=${String(large)} @click=${() => { sfx('tap'); this._chooseMap(!large); }}>${large ? 'Smaller map' : 'Bigger map'}</button>`;
    const btn = (id: 'radar' | 'wind', label: string) => html`<button class="tap" aria-pressed=${tab === id} @click=${() => { sfx('tap'); this._map = id; if (id === 'wind') this._askWind(); }}>${label}</button>`;
    return html`<section class="glass wmaps" data-size=${large ? 'large' : 'small'}>
      <div class="mhead"><h2>${large ? this._titles()[3] : tab === 'radar' ? 'Rain radar' : 'Wind'}</h2>${large && wantRadar && wantWind ? html`<div class="seg" role="group" aria-label="Which map">${btn('radar', 'Rain radar')}${btn('wind', 'Wind')}</div>` : nothing}${size}</div>
      ${large ? nothing : html`<span class="muted dryline" data-dryline>No rain about for the next few hours.</span>`}
      <div class="mbox">
        ${tab === 'radar'
          ? lat !== undefined && lon !== undefined ? html`<fh-radar .lat=${lat} .lon=${lon} .zoom=${this.page.zoom ?? 6} ?dark=${this._dark}></fh-radar>` : html`<p class="none">The radar needs to know where home is: a parent sets the house’s location.</p>`
          : this._wind()}
      </div>
      <span class="credit">${tab === 'radar' ? 'Radar: RainViewer · Map: Esri and its data providers' : 'Wind: Windy.com'}</span>
    </section>`;
  }

  protected render(): TemplateResult {
    if (!this.entity) return html`<section class="glass off"><h2>Weather</h2><p class="muted">Add a weather entity to the card (<code>weather: weather.your_town</code>) to see the forecast here.</p></section>`;
    // a weather entity that is set up but missing or not answering is a passing fault, not a set-up job
    const st = this.hass?.states[this.entity];
    if (!st || st.state === 'unavailable' || st.state === 'unknown') return html`<section class="glass off" role="status">${sky('cloudy', 72)}<h2>Weather is not available right now</h2>
      <p class="muted">The forecast can’t be reached at the moment. It will come back here by itself.</p>
      <button class="retry tap" @click=${() => { this._loadedFor = ''; this.requestUpdate(); }}>Try again</button></section>`;
    return html`${this._now()}${this._maps()}${this._week()}${this._hoursChart()}`;
  }
}
customElements.define('fh-weather', FhWeather);
