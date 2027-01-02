import type { Act, Stage } from './types';
import { roo, sleigh } from '../partydraw';

/* ------------------------------------------------------------------ *
 * Where is Santa? A storybook globe that turns under the sleigh on Christmas Eve.
 * `santaAt` is the whole story, from the clock alone; TRACKER draws it. No words are drawn here: the page shows `line` and `sub`.
 * ------------------------------------------------------------------ */

const { PI, sin, cos, abs, min, max, sqrt, atan2, asin, acos, exp, round, floor, ceil, hypot } = Math;
const TAU = PI * 2, RAD = PI / 180;
export type V3 = readonly [number, number, number];
export const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
export const smooth = (x: number): number => { const c = clamp(x); return c * c * (3 - 2 * c); };
/** a difference of longitudes the short way round, -180 to 180 */
export const wrap = (d: number): number => ((d % 360) + 540) % 360 - 180;
export const vec = (lon: number, lat: number): V3 => { const c = cos(lat * RAD); return [c * cos(lon * RAD), c * sin(lon * RAD), sin(lat * RAD)]; };
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** along the great circle from a to b */
const slerp = (a: V3, b: V3, f: number): V3 => {
  const th = acos(clamp(dot(a, b), -1, 1)); if (th < 1e-4) return a;
  const sn = sin(th), p = sin((1 - f) * th) / sn, q = sin(f * th) / sn;
  if (!isFinite(p) || !isFinite(q)) return a;
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
};

/* ---------------- Santa's night ---------------- */
export interface SantaNow { phase: 'pole' | 'away' | 'here' | 'done'; lon: number; lat: number; place: string; line: string; sub: string }

/** hours after 00:00 UTC on 24 December when it is midnight there, where the sleigh is then, the place, and how the line says it */
type Stop = readonly [h: number, lon: number, lat: number, place: string, verb: 0 | 1 | 2];
const VERB = ['over', 'delivering presents in', 'flying over'] as const;
const STOPS: readonly Stop[] = [
  [9, -157.4, 90, 'the North Pole', 0],
  [10, -157.4, 1.9, 'Kiritimati and the first islands of the Pacific', 2],
  [11, 174.8, -41, 'New Zealand, Tonga and Samoa', 1],
  [12, 178, -18, 'Fiji', 0],
  [13, 149, -35, 'Sydney, Melbourne and Hobart', 1],
  [13.5, 138.6, -35, 'Adelaide', 0],
  [14, 150, -20, 'Queensland and Papua New Guinea', 1],
  [14.5, 132.5, -20, 'Darwin and the red centre', 2],
  [15, 137, 36, 'Japan and Korea', 1],
  [16, 118, -25, 'Western Australia, China and the Philippines', 0],
  [17, 104, 8, 'Thailand, Vietnam and Indonesia', 1],
  [18, 88, 26, 'Bangladesh and the Himalayas', 2],
  [18.5, 78, 18, 'India and Sri Lanka', 1],
  [19, 70, 25, 'Pakistan and the Maldives', 0],
  [20, 55, 20, 'Dubai, Oman and Mauritius', 1],
  [21, 40, -5, 'East Africa and Madagascar', 2],
  [22, 27, 20, 'Egypt, South Africa, Greece and Finland', 1],
  [23, 10, 47, 'Italy, France, Germany and Spain', 1],
  [24, -4, 45, 'Britain, Ireland, Portugal and West Africa', 0],
  [25, -26, 30, 'the Azores and Cape Verde', 2],
  [26, -36, 12, 'Greenland and the middle of the Atlantic', 2],
  [27, -52, -18, 'Brazil, Argentina and Chile', 1],
  [28, -65, 20, "Canada's east coast, the Caribbean and Venezuela", 0],
  [29, -76, 35, 'New York, Toronto, Peru and Colombia', 1],
  [30, -95, 30, 'Chicago, Texas, Mexico and Central America', 1],
  [31, -108, 42, 'the Rocky Mountains', 2],
  [32, -121, 42, 'California, Vancouver and Seattle', 1],
  [33, -150, 62, 'Alaska', 0],
  [34, -157, 21, 'Hawaii', 1],
  [35.5, -157, 90, 'the North Pole', 0],
];
const LAST = STOPS.length - 1, HOME_H = 35.5;

/** the two clocks: Santa's (hours after 00:00 UTC on the 24th) and the house's (hours until its own midnight) */
const tick = (now: Date): { h: number; toMid: number } => {
  const y = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  return { h: (now.getTime() - Date.UTC(y, 11, 24)) / 3.6e6, toMid: (new Date(y, 11, 25).getTime() - now.getTime()) / 3.6e6 };
};
/** where the sleigh is at Santa's hour: he lingers at each stop and dashes between */
const route = (h: number): { lon: number; lat: number; i: number } => {
  if (h <= STOPS[0][0]) return { lon: STOPS[0][1], lat: 90, i: 0 };
  if (h >= HOME_H) return { lon: STOPS[LAST][1], lat: 90, i: LAST };
  let i = 0; while (h >= STOPS[i + 1][0]) i++;
  const a = STOPS[i], b = STOPS[i + 1], f = smooth((h - a[0]) / (b[0] - a[0]));
  return { lon: wrap(a[1] + wrap(b[1] - a[1]) * f), lat: a[2] + (b[2] - a[2]) * f, i };
};

export const santaAt = (now: Date): SantaNow => {
  const { h, toMid } = tick(now), r = route(h), place = STOPS[r.i][3];
  if (toMid <= -5 || h >= HOME_H) return { phase: 'done', lon: STOPS[LAST][1], lat: 90, place: 'the North Pole', line: 'Santa has been!', sub: 'He is back at the North Pole, fast asleep.' };
  if (toMid <= 0.5) return { phase: 'here', lon: r.lon, lat: r.lat, place, line: 'Shhh… Santa is very close.', sub: 'Eyes shut. Listen for the bells.' };
  if (h < 9) {
    const m = (9 - h) * 60;
    return { phase: 'pole', lon: STOPS[0][1], lat: 90, place: 'the North Pole', line: 'Santa is at the North Pole, packing the sleigh.',
      sub: m < 5 ? 'He sets off very soon.' : m < 90 ? `He sets off in ${round(m)} minutes.` : `He sets off in ${round(m / 60)} hours.` };
  }
  const line = r.i === 0 ? 'Santa has left the North Pole!' : h >= 34.4 ? 'Santa is flying home to the North Pole!' : `Santa is ${VERB[STOPS[r.i][4]]} ${place}!`;
  const sub = toMid < 1.5 ? 'He is nearly here. Into bed, quick!' : `About ${round(toMid)} hours until he gets to us. He only comes when everyone is asleep!`;
  return { phase: 'away', lon: r.lon, lat: r.lat, place, line, sub };
};

/* ---------------- the map ---------------- */
/** land as lon, lat pairs; every edge is cut into short steps on the sphere when the act starts */
export const GREEN = '#86c96a', GREEN2 = '#74bd6b', EDGE = '#4c9a58', SAND = '#e8c277', RED = '#e3a05c', SNOW = '#f5fbff', SNOWE = '#bcd9ee', TUNDRA = '#b4dca6', SEA = '#2f8fd0';
type Shape = readonly [fill: string, edge: string, shore: 0 | 1, ll: readonly number[]];
export const SHAPES: readonly Shape[] = [
  /* the sea ice round the North Pole */
  [SNOW, '', 0, [0, 81.5, 20, 82.5, 40, 82, 60, 82.5, 80, 81.5, 100, 80, 120, 78.5, 140, 77.5, 160, 75.5, 180, 74.5, -160, 74, -140, 74.5, -120, 76.5, -100, 79, -80, 81, -60, 83, -40, 84, -20, 82.5]],
  /* Europe and Asia */
  [GREEN, EDGE, 1, [-9, 37, -6, 36.2, -2, 36.8, 0.2, 38.8, -0.3, 39.5, 3.2, 41.9, 3.5, 43.3, 6.5, 43.1, 8.8, 44.4, 10.5, 42.9, 12.5, 41.4, 15.6, 40, 15.7, 38, 17.1, 39, 16.6, 40.3, 18.4, 40.1, 16, 41.9, 13.6, 43.6, 12.3, 45.3, 13.7, 45.6, 15, 44.5, 16.5, 43.5, 19.3, 41.8, 19.4, 40.3, 21.3, 37.8, 22.5, 36.5, 23.2, 37.9, 24, 38.2, 22.9, 40.5, 26, 40.8, 26.2, 40, 26.2, 38.5, 27.3, 37, 28.2, 36.7, 30.6, 36.8, 32.5, 36.1, 36, 36.8, 35.9, 35, 35, 32.8, 34.3, 31.3, 32.6, 31.1, 32.6, 29.9, 34.9, 29.5, 38.5, 24, 39.2, 21.5, 42.7, 16.5, 43.3, 12.7, 45, 12.8, 52, 16.5, 55, 17.3, 58.6, 20.4, 59.8, 22.5, 56.6, 24.5, 56.4, 26.3, 54.5, 24.2, 51.6, 24.2, 51.5, 26, 50.2, 26.5, 48.5, 28.5, 48.2, 30, 50.5, 29.3, 53, 26.8, 56.5, 27, 57.5, 25.6, 61.5, 25.2, 66.7, 25.3, 68.5, 23.5, 69, 22.3, 70.5, 20.8, 72.6, 21.5, 72.8, 19, 74, 14.8, 76.3, 9.5, 77.5, 8.1, 79.9, 10.3, 80.3, 13.2, 81, 15.8, 85, 19.5, 87, 21.5, 89, 21.8, 91.8, 22.4, 94.3, 18.5, 94.5, 16, 97.6, 16.5, 98.5, 12, 98.3, 8, 100.3, 6, 103.5, 1.4, 103.4, 4.5, 101, 6.8, 100, 9.5, 99.3, 11.5, 100.5, 13.5, 102.5, 12, 104.9, 9, 106.8, 10.4, 109.2, 12, 109, 15, 106.5, 18.5, 105.9, 20, 108, 21.5, 110.3, 20.5, 110.5, 21.3, 113.8, 22.3, 117, 23.5, 119.6, 25.5, 121.8, 29, 121.5, 31.2, 120.2, 34.3, 119.3, 35.2, 122.5, 37, 121, 37.6, 118.5, 38, 117.8, 39, 121.3, 39, 121.8, 40.8, 124.3, 39.9, 125.2, 38, 126.6, 37.5, 126.3, 34.5, 129, 35.2, 129.4, 37, 127.5, 39.5, 129.7, 41.5, 131.9, 43.1, 135.5, 44.5, 140.3, 48.5, 140.2, 53, 137.2, 54, 135.2, 54.8, 139, 57, 143, 59.3, 149, 59.5, 154.5, 59.5, 156.8, 61.6, 160.3, 61.8, 163.2, 62.4, 160, 60.5, 156.5, 57.5, 155.6, 54.5, 156.7, 51, 160, 53.2, 162, 56, 163.3, 58, 170, 60, 174, 61.8, 179.3, 62.5, 177.5, 64.7, -178.5, 65.5, -173, 64.3, -169.8, 66.1, -175, 67.5, 180, 69, 171, 70, 160, 69.7, 152, 70.9, 140, 72.5, 130, 71, 127, 73.4, 113, 73.8, 107, 76.6, 104.3, 77.7, 98, 76.2, 87, 75.2, 81, 73.5, 80.5, 72, 72.5, 72.8, 69, 73, 67, 69.5, 60.5, 69.8, 55, 68.5, 44, 68.5, 41.5, 66.5, 38, 64.3, 34.9, 64.4, 33, 66.5, 41, 66.2, 41.3, 67.8, 33.5, 69.4, 28, 71, 25.7, 71.1, 19, 69.8, 14.5, 67.5, 11, 64.5, 5.2, 61.9, 5, 59.5, 7, 58, 8.2, 58.2, 10.6, 59.2, 11.3, 58.2, 12.5, 56.3, 12.9, 55.4, 14.3, 55.5, 16.4, 56.5, 16.8, 58.5, 18.9, 60, 17.2, 61.5, 21.3, 64.5, 24.5, 65.8, 25.3, 64.9, 21.5, 63, 21.4, 60.8, 22.9, 59.9, 26, 60.4, 30.2, 59.9, 28, 59.5, 23.5, 59.3, 24.3, 57.8, 21, 57, 21, 55.2, 19.5, 54.4, 14.2, 53.9, 11, 54, 9.9, 54.8, 10.6, 57.5, 8.2, 57, 8.1, 55.5, 8.6, 53.9, 7, 53.4, 4.7, 52.9, 3.5, 51.4, 1.6, 50.9, 0.2, 49.5, -1.6, 49.6, -1.5, 48.6, -4.7, 48.4, -2.5, 47.3, -1.2, 46, -1.5, 43.5, -3.8, 43.5, -8, 43.7, -9.3, 43, -8.8, 41, -9.5, 38.7]],
  /* Africa */
  [GREEN, EDGE, 1, [-5.9, 35.8, -2, 35.1, 3, 36.9, 10, 37.3, 11, 35, 10.3, 33.7, 15.2, 32.4, 19.9, 30.5, 20, 32.6, 23, 32.7, 25.2, 31.6, 29, 30.9, 32.3, 31.3, 32.6, 29.9, 33.7, 27.8, 35.5, 24, 37.2, 21, 37.4, 18.6, 39.5, 15.5, 43.2, 12.5, 43.3, 11.5, 47, 11.2, 51.2, 11.8, 50.8, 9.5, 48, 5, 45, 1.8, 41.5, -1.8, 39.5, -4.5, 39.3, -8, 40.5, -10.5, 40.6, -15, 36.9, -17.9, 35, -20, 35.5, -24, 32.9, -25.8, 32.5, -28.5, 30.5, -30.8, 27, -33.7, 25.5, -34, 20, -34.8, 18.4, -34.2, 18, -32.5, 16.5, -28.6, 15, -26.5, 14.4, -22.5, 11.8, -17.5, 13.5, -12.5, 13.2, -9, 12.2, -6, 9.5, -2, 9.3, 1, 9.7, 3.8, 8.5, 4.5, 6, 4.3, 4.5, 6.3, 1.5, 6.2, -2, 4.9, -4.5, 5.2, -7.6, 4.4, -11.4, 6.8, -13.2, 8.5, -13.7, 9.6, -15, 11, -16.7, 12.4, -17.5, 14.7, -16.4, 16.5, -16.2, 19.2, -17, 21, -16, 23.7, -14.5, 26.2, -13, 27.8, -11.2, 28.8, -9.8, 29.6, -9.6, 31.5, -7.5, 33.6, -6.3, 35]],
  /* North America, down to Panama */
  [GREEN, EDGE, 1, [-168, 65.6, -164, 66.5, -166.5, 68.3, -161, 70.3, -156.5, 71.3, -148, 70.3, -141, 69.7, -135, 69.2, -128, 70.2, -124, 69.5, -115, 68.5, -108, 68.2, -102, 68, -96, 68.2, -94.5, 71.8, -90, 68.8, -85.5, 69.5, -81.5, 68.8, -82, 67, -87, 65.5, -91, 63.5, -94.5, 60.5, -94.2, 58.7, -92.5, 57, -85, 55.3, -82.2, 55, -82, 52.5, -79.5, 51.3, -78.8, 54.5, -77, 56.5, -78.5, 59, -78, 62.3, -73.5, 62.4, -70, 61, -69.5, 58.5, -66, 58.8, -64.6, 60.4, -61.8, 57.5, -57.5, 54.5, -55.7, 52.2, -58.5, 51.2, -60, 50.2, -66.4, 50.2, -68.5, 48.6, -64.3, 48.9, -65, 47, -64.5, 46.2, -61, 47, -60, 46.5, -61.2, 45.3, -65.8, 43.5, -66.2, 44.3, -64.5, 45.3, -67, 45, -70.2, 43.6, -70.7, 42.2, -70, 41.7, -74, 40.6, -75.4, 38, -76, 36.9, -75.5, 35.2, -78, 33.9, -81, 31.5, -80.1, 26.8, -80.4, 25.2, -81.8, 26.2, -82.8, 28, -84.2, 30, -88, 30.3, -89.4, 29.2, -91.5, 29.5, -94.8, 29.3, -97.3, 27.5, -97.5, 24, -97.8, 22.3, -96, 19, -94.5, 18.2, -91.5, 18.6, -90.5, 21, -87, 21.5, -87.5, 18.5, -88.8, 15.9, -84, 15.8, -83.2, 14.9, -83.8, 11.5, -82.5, 9.3, -80, 9.2, -77.5, 8.6, -78.2, 7.5, -80, 7.4, -80.5, 8.3, -83, 8.2, -85.7, 10, -87.5, 13, -91.5, 14, -94.5, 16.2, -96.5, 15.7, -99.8, 16.8, -105.5, 20.2, -105.3, 21.8, -106.5, 23.3, -109.4, 26, -112.3, 29, -114.6, 31.5, -114.6, 30, -111, 25.5, -109.5, 23, -110.2, 23, -112.2, 25, -114.8, 28, -116.5, 31, -117.2, 32.6, -120.6, 34.5, -122.5, 37.7, -124.3, 40.3, -124.1, 43.5, -124, 46.3, -124.7, 48.4, -123, 49.2, -127.5, 51, -130.5, 54.5, -134, 58, -137.5, 59, -141, 60, -146, 60.8, -150, 59.5, -152, 60.8, -154, 58.5, -158, 56.5, -162, 55, -164.7, 54.6, -160.5, 56.2, -157.5, 58.7, -162, 59.5, -165.5, 61.5, -164.5, 63, -161, 64.3, -165.5, 64.5]],
  /* South America */
  [GREEN, EDGE, 1, [-77.5, 8.6, -75.5, 10.8, -71.7, 12.4, -70, 11.5, -66, 10.6, -62.5, 10.7, -60, 8.5, -57, 6, -52, 4.8, -50, 1.8, -50, 0, -48, -1, -44.3, -2.5, -40, -2.8, -37.2, -4.8, -35, -5.6, -34.9, -8, -37, -11, -39, -13.5, -39, -17.5, -40.5, -21, -42, -22.9, -44.5, -23.2, -48.5, -26, -48.7, -28.5, -52, -32.5, -53.5, -34, -56.5, -34.8, -58.4, -34.3, -57, -36.5, -58, -38.3, -62, -39, -62.3, -40.8, -65, -41, -63.7, -42.7, -65.3, -45, -67.5, -46.5, -65.8, -47.9, -69, -51, -68.4, -52.4, -65.2, -54.9, -68, -55.6, -71, -54.2, -73.5, -52.5, -75.5, -49, -74.5, -45, -73, -42, -73.7, -39.5, -73.2, -37, -71.5, -32.5, -71.4, -29, -70.4, -24, -70.3, -18.4, -72.5, -16.7, -76.3, -13.8, -79, -8.5, -81.3, -4.7, -80, -2.7, -81, -1, -80, 0.8, -78.8, 1.6, -77.2, 4, -77.5, 6.8]],
  /* Australia (the given coast), Tasmania, New Zealand */
  [GREEN, EDGE, 1, [115, -34.3, 113.5, -26, 114, -21.8, 118.6, -20.3, 122.2, -18, 126.9, -13.7, 130.8, -12.4, 136.9, -12, 135.5, -15, 139.5, -17.5, 141, -13, 142.5, -10.7, 145.3, -15.5, 146.8, -19.3, 150.8, -23.4, 153.1, -27.5, 151.2, -33.9, 150, -37.5, 146.4, -39.1, 144.9, -38, 143.5, -38.9, 138.5, -35, 137.8, -32.5, 135.9, -34.9, 133.7, -32.1, 131, -31.5, 128.9, -31.7, 121.9, -33.9, 117.9, -35]],
  [GREEN2, EDGE, 1, [144.7, -40.7, 148.3, -40.9, 148, -43.2, 146, -43.6, 145.2, -42.2]],
  [GREEN2, EDGE, 1, [172.7, -34.4, 174.3, -35.2, 175.5, -36.6, 177, -37.9, 178.5, -37.7, 177.9, -39.2, 176.9, -40, 175.2, -41.6, 174.7, -41.3, 175, -40, 173.8, -39.3, 174.8, -37.8, 174.2, -36.2]],
  [GREEN2, EDGE, 1, [172.7, -40.5, 174.3, -41.7, 173, -43.3, 171.3, -44.3, 170.7, -45.9, 169, -46.6, 166.5, -46, 167.9, -44.4, 170.3, -42.8, 172, -41]],
  /* islands */
  [GREEN2, EDGE, 1, [49.3, -12, 50.5, -15.5, 49.5, -17.5, 47.5, -23, 47, -25, 45, -25.5, 43.6, -23.5, 44.3, -20, 44, -17, 46.5, -15.5, 48, -13.5]],
  [GREEN2, EDGE, 1, [-5.6, 50.1, -3.5, 50.3, 1.3, 51.2, 1.7, 52.7, 0.2, 53.6, -1.5, 55, -2, 56, -1.8, 57.6, -4, 57.8, -3.1, 58.6, -5, 58.6, -6.2, 57.3, -5.5, 56, -4.8, 54.8, -3, 54, -3.2, 53.3, -4.6, 53.2, -4.3, 52.2, -5.2, 51.8, -3.2, 51.4, -4.5, 51]],
  [GREEN2, EDGE, 1, [-6, 52.2, -6.1, 53.3, -5.6, 54.6, -6.5, 55.2, -8.3, 55.1, -10, 54.2, -9.8, 52.2, -9.5, 51.5, -7.5, 52]],
  [TUNDRA, EDGE, 1, [-24.3, 65.6, -22, 66.4, -16, 66.5, -13.6, 65, -15, 64.3, -18.5, 63.4, -22.6, 63.8, -22, 64.8]],
  [GREEN2, EDGE, 1, [130.2, 31.3, 131.8, 31.4, 132, 33.3, 134.8, 33.8, 135.8, 33.5, 137, 34.6, 138.8, 34.7, 140.9, 35.7, 141.6, 38.3, 142, 39.6, 141.4, 41.4, 140.3, 41.2, 139.9, 39.5, 138.5, 37.4, 137, 37.5, 136, 35.7, 133, 35.5, 131, 34.4, 129.7, 33.2, 130.2, 32.2]],
  [GREEN2, EDGE, 1, [140, 41.6, 141.2, 42.4, 143.3, 42, 145.6, 43.3, 144.3, 44, 141.7, 45.4, 141.3, 43.3, 140.3, 43]],
  [GREEN2, EDGE, 1, [142, 46, 143.5, 46.8, 143.2, 49.3, 144.6, 49, 143, 52.5, 142.6, 54.3, 141.8, 52, 142.1, 49]],
  [GREEN2, EDGE, 1, [120.3, 16, 120.6, 18.5, 122.2, 18.4, 121.6, 15.5, 124, 13, 123.8, 12.6, 121, 13.8, 120.2, 14.6]],
  [GREEN2, EDGE, 1, [122, 7, 123.5, 8.6, 125.5, 9.8, 126.4, 7.3, 125.4, 5.6, 124, 6.8]],
  [GREEN2, EDGE, 1, [120.1, 23, 121.5, 25.2, 121.9, 24.8, 120.9, 22]],
  [GREEN2, EDGE, 1, [79.9, 9.6, 81.2, 8.5, 81.8, 7, 80.6, 5.9, 79.8, 7.2]],
  [GREEN2, EDGE, 1, [95.3, 5.6, 97.5, 5.2, 100.4, 2.3, 103.5, -1, 106, -3.2, 105.8, -5.8, 104.3, -5.7, 102, -3.8, 100.3, -0.9, 98.7, 1.7, 97, 3.3]],
  [GREEN2, EDGE, 1, [105.2, -6.8, 106.8, -6, 108.6, -6.7, 110.9, -6.4, 112.7, -6.9, 114.5, -7.7, 114.4, -8.7, 111, -8.3, 108, -7.8, 106.4, -7.4]],
  [GREEN2, EDGE, 1, [109, 1.5, 110.3, 1.7, 111.4, 2.5, 113, 3.2, 115.5, 5, 116.8, 7, 119.2, 5.3, 117.7, 4, 118, 1, 117.5, -0.8, 116.2, -3.5, 114.6, -4, 111.7, -3.3, 110.2, -1.5, 109, 0.3]],
  [GREEN2, EDGE, 1, [119.8, 0.8, 121, 1.3, 124.9, 1.5, 123.2, 0.4, 120.3, 0.3, 121.3, -1, 123.3, -0.9, 121.8, -2, 122.9, -4.5, 121.6, -4.8, 120.9, -3, 120.4, -5.5, 119.5, -5.3, 119, -2.8]],
  [GREEN2, EDGE, 1, [131, -0.8, 134, -0.8, 135, -3.3, 137.8, -1.5, 141, -2.6, 145.8, -5.2, 147.8, -6.2, 147, -7, 150.8, -10.3, 148, -10.2, 146, -8.5, 144, -7.7, 143, -9.2, 141, -9.1, 138.8, -8.3, 138, -5.5, 135.5, -4.4, 133, -4, 132.8, -2.8, 131.2, -1.5]],
  [GREEN2, EDGE, 1, [123.6, -10.3, 125, -8.6, 127.2, -8.4, 126, -9.5]],
  [GREEN2, EDGE, 1, [-84.9, 21.9, -82.4, 23.1, -78, 22.4, -74.2, 20.2, -77.7, 19.9, -78.5, 21, -81.5, 22]],
  [GREEN2, EDGE, 1, [-74.4, 18.6, -73, 19.9, -70, 19.8, -68.4, 18.6, -71, 18.2]],
  [GREEN2, EDGE, 1, [-59.3, 47.8, -56, 46.9, -53, 46.7, -52.7, 47.6, -53.5, 49.3, -55.8, 51.5, -57.5, 50.5]],
  /* the sandy and the snowy parts, drawn over the green */
  [RED, '', 0, [118, -22.5, 123, -19.8, 130, -18, 136.5, -19.5, 141.5, -22, 144.5, -27, 143, -31.5, 139.5, -32, 135.5, -30.6, 130, -30, 124, -31, 118.5, -29.8, 116, -26.5]],
  [SAND, '', 0, [-14.5, 24, -9, 28.5, -3, 33, 8, 33.5, 10.5, 31.5, 18, 29.8, 24, 30.8, 31, 29.5, 33.8, 25, 36.3, 19.5, 33, 15, 22, 13.5, 10, 14.5, 0, 16, -10, 16.5, -15.3, 18.5]],
  [SAND, '', 0, [15.5, -19, 22, -19.5, 25, -24, 21, -29, 17.6, -29.3, 15.6, -25]],
  [SAND, '', 0, [36.3, 28.5, 40, 31, 46, 29, 49.6, 25.5, 55, 22.5, 57.3, 20.2, 53, 17.6, 46, 14, 43.8, 15.5, 40.6, 20.5, 38.3, 25]],
  [SAND, '', 0, [52, 33, 60, 36.5, 58, 43, 64, 45, 75, 44, 82, 41, 92, 43.5, 104, 43.5, 112, 42, 108, 38.5, 98, 37.5, 88, 36.5, 78, 36.5, 70, 33, 64, 28.5, 58, 28.5]],
  [SAND, '', 0, [-116, 33.2, -116.8, 36.5, -113, 39.5, -107, 38, -103.5, 33, -102, 27.5, -104, 24.5, -108, 27.5, -111.6, 30.8]],
  [SAND, '', 0, [-70, -37, -66, -38, -66.2, -44, -68.5, -49.5, -71.5, -49, -71, -42]],
  [TUNDRA, '', 0, [70, 72, 85, 73, 100, 75.5, 112, 73.3, 130, 70.6, 150, 70.3, 170, 69.3, 178, 67.5, 165, 66.5, 140, 68, 120, 68.5, 100, 69.5, 80, 68.5, 68, 68.6]],
  [TUNDRA, '', 0, [-140, 68.6, -125, 68.9, -110, 67.5, -97, 67.5, -95, 62, -105, 62, -120, 64.5, -135, 65.5, -141, 66]],
  [SNOW, SNOWE, 1, [-61.5, 66.7, -65, 62.5, -71.5, 63.5, -78, 64.3, -73.5, 68, -81, 70, -89, 71, -80.5, 73.7, -71, 71.3, -67, 69]],
  [SNOW, SNOWE, 1, [-116, 69.3, -106, 68.9, -101.5, 70, -105, 72.8, -110, 73, -118, 72.5, -115, 71]],
  [SNOW, SNOWE, 1, [-90, 74.5, -80, 76, -62, 82, -70, 83, -90, 82, -95, 79]],
  [SNOW, SNOWE, 1, [-71, 77.8, -66, 79.5, -58, 82.2, -40, 83.4, -25, 82.5, -17, 80.5, -19, 77, -21, 73, -22, 70.2, -27, 68.5, -33, 67.5, -38, 65.6, -41, 63.2, -43.2, 60, -45.5, 60.5, -48.5, 61.5, -51.5, 64.2, -53.5, 67, -52, 69.5, -55, 70.7, -56, 73.5, -59, 75.8, -66, 76.1]],
  [SNOW, SNOWE, 1, [-180, -78, -165, -78, -150, -77, -135, -74.5, -120, -74, -105, -73, -90, -72.5, -75, -72.5, -65, -68, -58, -63.3, -61, -67, -60, -72, -50, -77.5, -35, -78, -25, -75, -12, -71.5, 0, -70, 15, -70, 30, -69.5, 40, -68.5, 50, -67, 60, -67.5, 70, -68.5, 80, -67, 90, -66.5, 100, -66, 110, -66.3, 120, -66.8, 130, -66.3, 140, -66.8, 150, -68.5, 160, -70, 170, -71.5, 170, -77.5]],
  /* inland seas */
  [SEA, '', 0, [28, 41.5, 29, 41.2, 31.5, 41.2, 35, 42, 38, 41, 41.5, 41.6, 41, 43, 38, 44.5, 37, 45.3, 33.5, 44.5, 33, 46, 30.8, 46.5, 29.5, 45, 28.5, 43.5]],
  [SEA, '', 0, [49.5, 37.5, 51.5, 36.8, 53.9, 37, 53.5, 40, 52.8, 41.7, 51.5, 43.2, 51.3, 45, 53, 46.7, 50, 46.8, 47.5, 45.3, 47.5, 43, 49.5, 41, 49, 39]],
  [SEA, '', 0, [-92, 46.8, -88.5, 48.6, -84.8, 47, -84.5, 46.2, -80.5, 45.8, -79.8, 44.2, -76.5, 44, -79, 43.3, -82.5, 41.6, -83, 43.2, -82.5, 45.2, -84.8, 45.8, -86.3, 43.8, -87.5, 41.8, -88, 44.5, -86.5, 46.2, -89, 46.8]],
];
/** twinkling towns */
export const CITIES: readonly number[] = [115.9, -32, 138.6, -34.9, 145, -37.8, 151.2, -33.9, 153, -27.5, 130.8, -12.5, 133.9, -23.7, 145.8, -16.9, 122.2, -18, 147.3, -42.9, 174.8, -36.9, 174.8, -41.3, 172.6, -43.5, 178.4, -18.1, 147.2, -9.4, 139.7, 35.7, 135.5, 34.7, 127, 37.5, 116.4, 39.9, 121.5, 31.2, 114.2, 22.3, 121, 14.6, 103.8, 1.3, 106.8, -6.2, 100.5, 13.8, 77.2, 28.6, 72.9, 19.1, 88.4, 22.6, 67, 24.9, 55.3, 25.2, 51.4, 35.7, 37.6, 55.8, 29, 41, 31.2, 30, 36.8, -1.3, 28, -26.2, 18.4, -33.9, 3.4, 6.5, 12.5, 41.9, 2.3, 48.9, -0.1, 51.5, -3.7, 40.4, 13.4, 52.5, 18, 59.3, -21.9, 64.1, -74, 40.7, -79.4, 43.7, -87.6, 41.9, -80.2, 25.8, -95.4, 29.8, -99.1, 19.4, -105, 39.7, -118.2, 34, -122.4, 37.8, -123.1, 49.3, -149.9, 61.2, -157.9, 21.3, -77, -12, -74.1, 4.7, -46.6, -23.5, -43.2, -22.9, -58.4, -34.6, -70.7, -33.4];

export interface Land { v: Float32Array; fill: string; edge: string; shore: boolean; m: V3; big: boolean }
/** cut every edge into steps of 2.5 degrees or less, as points on the unit sphere */
export const makeLand = (sh: Shape, big: boolean): Land => {
  const ll = sh[3], n = ll.length / 2, out: number[] = []; let mx = 0, my = 0, mz = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = vec(ll[i * 2], ll[i * 2 + 1]), b = vec(ll[j * 2], ll[j * 2 + 1]);
    const steps = max(1, ceil(acos(clamp(dot(a, b), -1, 1)) / (2.5 * RAD)));
    for (let q = 0; q < steps; q++) {
      const f = q / steps, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f, l = hypot(x, y, z) || 1;
      out.push(x / l, y / l, z / l); mx += x / l; my += y / l; mz += z / l;
    }
  }
  const l = hypot(mx, my, mz) || 1;
  return { v: new Float32Array(out), fill: sh[0], edge: sh[1], shore: sh[2] === 1, m: [mx / l, my / l, mz / l], big };
};
/** the outline as seen from the centre C (E to the right, N up). Points on the far side are pushed out past the limb, where the
 *  clip hides them. 0: all hidden; 1: fill it; 2: it wraps round the far side of the world, so fill what lies outside the path */
export const trace = (p: CanvasPath, L: Land, E: V3, N: V3, C: V3, R: number): 0 | 1 | 2 => {
  const v = L.v; let vis = false, on = false, px = 0, py = 0, fx = 0, fy = 0, wind = 0;
  for (let i = 0; i < v.length; i += 3) {
    const X = v[i], Y = v[i + 1], Z = v[i + 2];
    let x = X * E[0] + Y * E[1] + Z * E[2], y = X * N[0] + Y * N[1] + Z * N[2];
    if (X * C[0] + Y * C[1] + Z * C[2] >= 0) vis = true; else { const m = hypot(x, y); if (m < 1e-4) continue; x *= 1.6 / m; y *= 1.6 / m; }
    if (on) { if (L.big) wind += atan2(px * y - py * x, px * x + py * y); p.lineTo(x * R, -y * R); } else { p.moveTo(x * R, -y * R); on = true; fx = x; fy = y; }
    px = x; py = y;
  }
  if (!vis || !on) return 0;
  p.closePath();
  if (L.big) { wind += atan2(px * fy - py * fx, px * fx + py * fy); if (abs(wind) > PI && dot(L.m, C) < 0) { p.rect(-3 * R, -3 * R, 6 * R, 6 * R); return 2; } }
  return 1;
};

/* ---------------- the act ---------------- */
export const HOME = { lon: 134, lat: -24 };
type WithHome = Stage & { home?: { lon: number; lat: number } };
const ROO_A = roo('antlers', '#2f9e62'), ROO_B = roo('antlers', '#ffd23f'), ROO_C = roo('red');
/** the rig in its own units: the sleigh (200 wide) and three kangaroos in front, 437 long */
const RIG = 437, ROO_S = 0.78, ROO_X = [196, 268, 340] as const, ROO_Y = 48;

interface St {
  land: Land[]; dots: Float32Array; lights: Float32Array; stars: Float32Array;
  bg: HTMLCanvasElement | null; fg: HTMLCanvasElement | null; sR: number; q: number; cv: HTMLCanvasElement | null; cg: CanvasRenderingContext2D | null; sh: HTMLCanvasElement | null; sg: CanvasRenderingContext2D | null; img: ImageData | null;
  /** the centre the globe eases to follow, and the one last painted (with its basis and when) */
  lon: number; lat: number; rLon: number; rLat: number; rR: number; rT: number; E: V3; N: V3; C: V3;
  spin: number; spinV: number; face: number; leap: number; hx: number; hy: number; hr: number;
}
const SH = 96;

export const geom = (s: Stage): { R: number; cx: number; cy: number } => (s.phone ? { R: s.w * 0.36, cx: s.w * 0.5, cy: s.h * 0.44 } : { R: min(s.w * 0.24, s.h * 0.3), cx: s.w * 0.5, cy: s.h * 0.47 });
/** a four-pointed twinkle */
export const spark = (g: CanvasRenderingContext2D, x: number, y: number, r: number): void => {
  g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill();
};
/** a wrapped present, its bottom middle at x, y */
const box = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string, r: string): void => {
  g.fillStyle = c; g.fillRect(x - w / 2, y - h, w, h); g.fillStyle = r; g.fillRect(x - w * 0.09, y - h, w * 0.18, h); g.fillRect(x - w / 2, y - h * 0.62, w, h * 0.17);
  g.beginPath(); g.arc(x - w * 0.14, y - h - w * 0.1, w * 0.13, 0, TAU); g.arc(x + w * 0.14, y - h - w * 0.1, w * 0.13, 0, TAU); g.fill();
};

export const sheet = (px: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] => { const c = document.createElement('canvas'); c.width = c.height = px; return [c, c.getContext('2d')]; };
/** the parts that never turn, made once for a size: the glow and the sea behind (`bg`), the roundness, the shine and the rim in front (`fg`) */
export const still = (st: St, s: Stage, R: number): void => {
  const P = ceil(R * 1.5), k = s.k, px = ceil(P * 2 * s.dpr), [bg, b] = sheet(px), [fg, f] = sheet(px); st.bg = bg; st.fg = fg; st.sR = R;
  if (!b || !f) return;
  b.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); b.translate(P, P);
  let gr = b.createRadialGradient(0, 0, R * 0.9, 0, 0, R * 1.48);
  gr.addColorStop(0, 'rgba(130,200,255,.46)'); gr.addColorStop(0.3, 'rgba(110,170,255,.17)'); gr.addColorStop(1, 'rgba(110,170,255,0)');
  b.fillStyle = gr; b.beginPath(); b.arc(0, 0, R * 1.48, 0, TAU); b.fill();
  gr = b.createRadialGradient(-R * 0.36, -R * 0.42, R * 0.05, 0, 0, R * 1.03);
  gr.addColorStop(0, '#5fcbea'); gr.addColorStop(0.42, '#2d93d3'); gr.addColorStop(1, '#1a55a6');
  b.fillStyle = gr; b.beginPath(); b.arc(0, 0, R, 0, TAU); b.fill();
  f.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); f.translate(P, P); f.save(); f.beginPath(); f.arc(0, 0, R, 0, TAU); f.clip();
  gr = f.createRadialGradient(-R * 0.22, -R * 0.26, R * 0.45, 0, 0, R * 1.12);
  gr.addColorStop(0, 'rgba(4,12,54,0)'); gr.addColorStop(1, 'rgba(4,12,54,.5)'); f.fillStyle = gr; f.fillRect(-R, -R, R * 2, R * 2);
  gr = f.createRadialGradient(-R * 0.42, -R * 0.5, 0, -R * 0.42, -R * 0.5, R * 0.6);
  gr.addColorStop(0, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); f.fillStyle = gr; f.fillRect(-R, -R, R * 2, R * 2);
  f.restore();
  f.strokeStyle = 'rgba(200,235,255,.8)'; f.lineWidth = 2 * k; f.beginPath(); f.arc(0, 0, R, 0, TAU); f.stroke();
  f.strokeStyle = 'rgba(150,205,255,.2)'; f.lineWidth = 6 * k; f.beginPath(); f.arc(0, 0, R + 4 * k, 0, TAU); f.stroke();
};
/** the part that turns, into its own canvas: the faint lines, the land and the night. `q` is its sharpness: half while it is turning fast */
const paint = (st: St, s: Stage, R: number, lon: number, lat: number, sun: V3, q: number): void => {
  const H = R + 2, px = ceil(H * 2 * s.dpr * q);
  if (!st.cv) { [st.cv, st.cg] = sheet(px); let sg: CanvasRenderingContext2D | null; [st.sh, sg] = sheet(SH); st.sg = sg; st.img = sg ? sg.createImageData(SH, SH) : null; }
  const g = st.cg; if (!g || !st.cv) return;
  if (st.cv.width !== px) st.cv.width = st.cv.height = px;
  const C = vec(lon, lat), E: V3 = [-sin(lon * RAD), cos(lon * RAD), 0], N: V3 = [-sin(lat * RAD) * cos(lon * RAD), -sin(lat * RAD) * sin(lon * RAD), cos(lat * RAD)];
  st.E = E; st.N = N; st.C = C; st.rLon = lon; st.rLat = lat; st.rR = R; st.rT = s.t; st.q = q;
  const k = s.k, f = px / (H * 2);
  g.setTransform(f, 0, 0, f, 0, 0); g.clearRect(0, 0, H * 2, H * 2); g.translate(H, H);
  g.save(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip();
  /* lines of latitude and longitude, very faint */
  g.beginPath();
  for (let a = -180; a < 180; a += 30) { let on = false; for (let b = -80; b <= 80; b += 8) { const v = vec(a, b); if (dot(v, C) > 0) { const x = dot(v, E) * R, y = -dot(v, N) * R; if (on) g.lineTo(x, y); else g.moveTo(x, y); on = true; } else on = false; } }
  for (let b = -60; b <= 60; b += 30) { let on = false; for (let a = -180; a <= 180; a += 8) { const v = vec(a, b); if (dot(v, C) > 0) { const x = dot(v, E) * R, y = -dot(v, N) * R; if (on) g.lineTo(x, y); else g.moveTo(x, y); on = true; } else on = false; } }
  g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = max(1, 1.2 * k); g.stroke();
  /* the land */
  g.lineJoin = 'round'; g.lineWidth = 1.6 * k;
  for (const L of st.land) {
    g.beginPath(); const how = trace(g, L, E, N, C, R); if (!how) continue;
    g.fillStyle = L.fill; g.globalAlpha = L.edge || L.fill === SEA ? 1 : 0.86; g.fill(how === 2 ? 'evenodd' : 'nonzero'); g.globalAlpha = 1;
    if (L.edge && q === 1) { g.strokeStyle = L.edge; g.stroke(); }
  }
  /* the night side: worked out small and stretched, so the edge of night is soft */
  if (st.sg && st.img && st.sh) {
    const d = st.img.data; let o = 0;
    for (let j = 0; j < SH; j++) for (let i = 0; i < SH; i++) {
      let x = ((i + 0.5) / SH * 2 - 1) * 1.04, y = -((j + 0.5) / SH * 2 - 1) * 1.04, z = 0; const r2 = x * x + y * y;
      if (r2 >= 1) { const r = sqrt(r2); x /= r; y /= r; } else z = sqrt(1 - r2);
      const lit = (x * E[0] + y * N[0] + z * C[0]) * sun[0] + (x * E[1] + y * N[1] + z * C[1]) * sun[1] + (x * E[2] + y * N[2] + z * C[2]) * sun[2];
      d[o++] = 8; d[o++] = 16; d[o++] = 70; d[o++] = 116 * smooth((0.1 - lit) / 0.32);
    }
    st.sg.putImageData(st.img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(st.sh, -R * 1.04, -R * 1.04, R * 2.08, R * 2.08);
  }
  g.restore();
};

export const TRACKER: Act<any> = {
  id: 'tracker', modes: ['show'], kind: 'xmas', ms: Infinity,
  start(): St {
    /* the road he takes, as gold dots: x, y, z and the hour he passes each */
    const dots: number[] = [];
    for (let i = 0; i < LAST; i++) {
      const a = STOPS[i], b = STOPS[i + 1], n = max(2, round(acos(clamp(dot(vec(a[1], a[2]), vec(b[1], b[2])), -1, 1)) / (2.3 * RAD)));
      for (let q = 0; q < n; q++) { const h = a[0] + (b[0] - a[0]) * (q / n), r = route(h), v = vec(r.lon, r.lat); dots.push(v[0], v[1], v[2], h); }
    }
    const lights: number[] = []; for (let i = 0; i < CITIES.length; i += 2) lights.push(...vec(CITIES[i], CITIES[i + 1]));
    /* stars in a ring round the globe: angle, distance, size, their own beat */
    const stars: number[] = []; let seed = 7; const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) stars.push(rnd() * TAU, 1.1 + rnd() * rnd() * 1.7, 0.6 + rnd() * 1.6, rnd() * TAU);
    return { land: SHAPES.map((sh, i) => makeLand(sh, i === 1)), dots: new Float32Array(dots), lights: new Float32Array(lights), stars: new Float32Array(stars),
      bg: null, fg: null, sR: 0, q: 1, cv: null, cg: null, sh: null, sg: null, img: null, lon: NaN, lat: 0, rLon: 0, rLat: 0, rR: 0, rT: -1e9, E: [0, 1, 0], N: [0, 0, 1], C: [1, 0, 0],
      spin: 0, spinV: 0, face: 1, leap: -1e9, hx: -1e9, hy: -1e9, hr: 0 };
  },
  draw(s: Stage, age: number, st: St): void {
    const g = s.g, k = s.k, t = s.t, now = new Date(), sn = santaAt(now), { h, toMid } = tick(now), { R, cx, cy } = geom(s);
    const home = (s as WithHome).home ?? HOME, vH = vec(home.lon, home.lat), dt = min(0.05, max(0, s.dt));
    const flying = sn.phase === 'away' || sn.phase === 'here';
    /* where the sleigh is drawn: on his road, and for the last half hour coming in to circle over the house */
    const hHere = h + toMid - 0.5, hTrail = sn.phase === 'here' ? min(h, hHere) : sn.phase === 'done' ? HOME_H : h;
    const where = (dh: number, dms: number): V3 => {
      if (sn.phase !== 'here') { const r = route(h + dh); return sn.phase === 'away' ? vec(r.lon, r.lat) : vec(sn.lon, 90); }
      const r = route(hTrail), a = (t + dms) / 2600;
      return slerp(vec(r.lon, r.lat), vec(home.lon + 2.6 * cos(a), home.lat + 1.3 + 1.5 * sin(a)), smooth((0.5 - toMid + dh) / 0.5));
    };
    const vS = where(0, 0);
    /* the globe turns to keep him in view, with the house when it can (the house a little nearer the middle while he is at home) */
    const wS = flying ? 0.43 + 0.17 * smooth((h - 9) / 0.5) : 0.43, wH = 1 - wS, mx = vS[0] * wS + vH[0] * wH, my = vS[1] * wS + vH[1] * wH, mz = vS[2] * wS + vH[2] * wH, ml = hypot(mx, my, mz) || 1;
    const tLon = hypot(mx, my) < 1e-6 ? home.lon : atan2(my, mx) / RAD, tLat = clamp(asin(clamp(mz / ml, -1, 1)) / RAD, -35, 35);
    if (isNaN(st.lon)) { st.lon = tLon; st.lat = tLat; }
    const ease = 1 - exp(-dt / 1.3); st.lon += wrap(tLon - st.lon) * ease; st.lat += (tLat - st.lat) * ease;
    st.spinV += (-st.spin * 14 - st.spinV * 5.2) * dt; st.spin += st.spinV * dt;
    const vLon = st.lon + st.spin, vLat = st.lat;
    /* paint the turning part again only when it has turned a quarter of a degree (at half sharpness while it is turning fast, made
       sharp once it rests), or every 20 s for the night to creep on */
    const uh = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600, sun = vec((12 - uh) * 15, -23.4);
    if (st.sR !== R) still(st, s, R);
    const turned = hypot(wrap(vLon - st.rLon) * cos(vLat * RAD), vLat - st.rLat), since = t - st.rT;
    if (!st.cv || st.rR !== R) paint(st, s, R, vLon, vLat, sun, 1);
    else if (turned > 0.25) { if (since > 300 && abs(st.spinV) < 20) paint(st, s, R, vLon, vLat, sun, 1); else if (since >= 60) paint(st, s, R, vLon, vLat, sun, 0.5); }
    else if ((st.q < 1 && since > 200) || since > 20000) paint(st, s, R, vLon, vLat, sun, 1);
    const { E, N, C } = st;
    const inA = smooth(age / 600), A = (a: number): void => { g.globalAlpha = inA * clamp(a); };
    g.translate(cx, cy); const sc = 0.94 + 0.06 * inA; g.scale(sc, sc);

    /* stars */
    const ss = st.stars; g.fillStyle = '#fff';
    for (let i = 0; i < ss.length; i += 4) {
      const x = cos(ss[i]) * ss[i + 1] * R * 1.3, y = sin(ss[i]) * ss[i + 1] * R, tw = 0.5 + 0.5 * sin(t / (520 + (i % 7) * 90) + ss[i + 3]), r = ss[i + 2] * k;
      A(0.25 + 0.75 * tw); if (i % 24 === 0) { g.fillStyle = '#ffe9a8'; spark(g, x, y, r * (3.2 + 2 * tw)); g.fillStyle = '#fff'; } else g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    /* the globe */
    const P = ceil(R * 1.5), H = R + 2; A(1);
    if (st.bg) g.drawImage(st.bg, -P, -P, P * 2, P * 2);
    if (st.cv) g.drawImage(st.cv, -H, -H, H * 2, H * 2);
    if (st.fg) g.drawImage(st.fg, -P, -P, P * 2, P * 2);

    /* town lights on the night side */
    const li = st.lights; g.fillStyle = '#ffdf8e';
    for (let i = 0; i < li.length; i += 3) {
      const X = li[i], Y = li[i + 1], Z = li[i + 2], z = X * C[0] + Y * C[1] + Z * C[2]; if (z < 0.06) continue;
      const dark = -(X * sun[0] + Y * sun[1] + Z * sun[2]) - 0.03; if (dark <= 0) continue;
      const x = (X * E[0] + Y * E[1]) * R, y = -(X * N[0] + Y * N[1] + Z * N[2]) * R, a = clamp(dark / 0.14) * clamp(z * 4) * (0.62 + 0.38 * sin(t / 380 + i * 1.7));
      A(a * 0.28); g.beginPath(); g.arc(x, y, 4.2 * k, 0, TAU); g.fill(); A(a); g.beginPath(); g.arc(x, y, 1.7 * k, 0, TAU); g.fill();
    }

    /* the road so far, in gold dots, and the stops he has made */
    const proj = (v: V3): [number, number, number] => [dot(v, E) * R, -dot(v, N) * R, dot(v, C)];
    if (sn.phase !== 'pole') {
      const ds = st.dots; g.fillStyle = '#ffd23f'; A(0.9); g.beginPath();
      for (let i = 0; i < ds.length && ds[i + 3] <= hTrail; i += 4) {
        const X = ds[i], Y = ds[i + 1], Z = ds[i + 2]; if (X * C[0] + Y * C[1] + Z * C[2] < 0.04) continue;
        const x = (X * E[0] + Y * E[1]) * R, y = -(X * N[0] + Y * N[1] + Z * N[2]) * R; g.moveTo(x + 2 * k, y); g.arc(x, y, 2 * k, 0, TAU);
      }
      if (sn.phase === 'here') { const r = route(hTrail), a = vec(r.lon, r.lat), n = floor(acos(clamp(dot(a, vS), -1, 1)) / (2.3 * RAD)); for (let i = 1; i < n; i++) { const p = proj(slerp(a, vS, i / n)); if (p[2] > 0.04) { g.moveTo(p[0] + 2 * k, p[1]); g.arc(p[0], p[1], 2 * k, 0, TAU); } } }
      g.fill();
      for (let i = 1; i < LAST && STOPS[i][0] <= hTrail; i++) { const p = proj(vec(STOPS[i][1], STOPS[i][2])); if (p[2] > 0.04) { A(0.95); spark(g, p[0], p[1], 6.5 * k); } }
    }
    /* the way still to come, to the house: faint dots that walk towards it */
    const pH = proj(vH);
    if (sn.phase === 'away') {
      const n = floor(acos(clamp(dot(vS, vH), -1, 1)) / (2.4 * RAD)), go = (t / 1100) % 1; g.fillStyle = '#fff6d8'; A(0.42); g.beginPath();
      for (let i = 1; i < n; i++) { const p = proj(slerp(vS, vH, (i + go) / n)); if (p[2] > 0.04) { g.moveTo(p[0] + 1.5 * k, p[1]); g.arc(p[0], p[1], 1.5 * k, 0, TAU); } }
      g.fill();
    }

    /* the house: a glow, rings going out, a little house with a lit window */
    if (pH[2] > 0.05) {
      const x = pH[0], y = pH[1], u = max(9 * k, R * 0.04), near = clamp(pH[2] * 5), beat = sn.phase === 'here' ? 1200 : 1900;
      const gr = g.createRadialGradient(x, y, 0, x, y, u * 3.2); gr.addColorStop(0, 'rgba(255,224,130,.75)'); gr.addColorStop(1, 'rgba(255,224,130,0)');
      A(near * (0.75 + 0.25 * sin(t / 500))); g.fillStyle = gr; g.beginPath(); g.arc(x, y, u * 3.2, 0, TAU); g.fill();
      g.strokeStyle = '#ffeeb8'; g.lineWidth = 2.4 * k;
      for (let i = 0; i < 2; i++) { const p = (t / beat + i * 0.5) % 1; A(near * (1 - p) * 0.85); g.beginPath(); g.arc(x, y, u * (1.2 + 3 * p), 0, TAU); g.stroke(); }
      A(near); g.save(); g.translate(x, y - u * 0.35);
      g.fillStyle = '#0b1440'; g.beginPath(); g.moveTo(-u * 1.5, -u * 0.05); g.lineTo(0, -u * 1.5); g.lineTo(u * 1.5, -u * 0.05); g.lineTo(u * 1.12, -u * 0.05); g.lineTo(u * 1.12, u * 1.12); g.lineTo(-u * 1.12, u * 1.12); g.lineTo(-u * 1.12, -u * 0.05); g.closePath(); g.fill();
      g.fillStyle = '#fff3d6'; g.fillRect(-u, -u * 0.2, u * 2, u * 1.2);
      g.fillStyle = '#8a4a2a'; g.fillRect(u * 0.45, -u * 1.25, u * 0.36, u * 0.7);
      g.fillStyle = '#e63946'; g.beginPath(); g.moveTo(-u * 1.3, -u * 0.12); g.lineTo(0, -u * 1.3); g.lineTo(u * 1.3, -u * 0.12); g.closePath(); g.fill();
      g.fillStyle = sn.phase === 'here' ? '#40508f' : '#ffc233'; g.fillRect(-u * 0.68, u * 0.08, u * 0.62, u * 0.56);
      g.fillStyle = '#9a5a34'; g.fillRect(u * 0.22, u * 0.12, u * 0.46, u * 0.88);
      if (sn.phase === 'done') { box(g, u * 1.75, u, u * 0.9, u * 0.8, '#e63946', '#ffd23f'); box(g, u * 2.7, u, u * 0.7, u * 0.6, '#2a9d8f', '#fff'); box(g, -u * 1.7, u, u * 0.76, u * 0.95, '#7c3aed', '#ffd23f'); }
      g.restore();
    }

    /* Santa, last of all so nothing hides him */
    let p = proj(vS); if (p[2] < 0) { const m = hypot(p[0], p[1]) || 1; p = [p[0] / m * R, p[1] / m * R, 0]; }
    const p2 = proj(where(0.05, 300)), dx = p2[0] - p[0], dy = p2[1] - p[1];
    const want = flying && abs(dx) > 0.02 * k ? (dx < 0 ? -1 : 1) : flying ? (st.face < 0 ? -1 : 1) : 1;
    st.face += (want - st.face) * min(1, dt * 7);
    const u = R * 0.56 / RIG, fx = (st.face < 0 ? -1 : 1) * max(0.1, abs(st.face)), tilt = flying ? clamp(atan2(dy, abs(dx) + 0.4 * k), -0.5, 0.5) * 0.45 : 0;
    const bob = flying ? sin(t / 520) * 5 * k : 0, hov = flying ? R * 0.075 : 0, ax = flying ? 118 : 205, ay = flying ? 140 : 132;
    const lp = (t - st.leap) / 1000, load = (t % 2600) / 2600, bounce = sn.phase === 'pole' && load > 0.55 && load < 0.75 ? sin((load - 0.55) / 0.2 * PI) * 5 : 0;
    if (flying && p[2] > 0) { A(0.5); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(p[0], p[1], 6 * k, 0, TAU); g.fill(); A(0.95); g.fillStyle = '#fff8dc'; g.beginPath(); g.arc(p[0], p[1], 2.6 * k, 0, TAU); g.fill(); }
    st.hx = cx + p[0] + fx * (RIG / 2 - ax) * u; st.hy = cy + p[1] - hov - (ay - 70) * u; st.hr = max(R * 0.3, 56 * k);
    g.save(); g.translate(p[0], p[1] - hov + bob); g.scale(fx * u, u); g.rotate(tilt + (flying ? sin(t / 900) * 0.02 : 0)); g.translate(-ax, -ay);
    if (flying) { /* gold dust streaming out behind */
      for (let i = 0; i < 13; i++) { const q = (t / 1500 + i / 13) % 1, x = -6 - q * 250, y = 92 + sin(q * 8 + i * 2.4) * 26 * q - q * 14; A((1 - q) * (0.55 + 0.45 * sin(t / 95 + i * 2))); g.fillStyle = i % 3 ? '#ffd23f' : '#fff'; spark(g, x, y, (1 - q) * 20 + 6); }
    } else { /* on the ice: a soft shadow, and the presents going in */
      A(0.2); g.fillStyle = '#17509f'; g.beginPath(); g.ellipse(218, 134, 232, 13, 0, 0, TAU); g.fill(); A(1);
      if (sn.phase === 'pole') {
        box(g, -62, 134, 40, 34, '#2a9d8f', '#ffd23f'); box(g, -22, 134, 34, 30, '#7c3aed', '#fff'); box(g, -44, 102, 32, 28, '#ffd23f', '#e63946');
        if (load < 0.55) { const q = load / 0.55; g.save(); g.translate(-44 + 84 * q, 74 - 70 * q - sin(q * PI) * 60); g.rotate(q * TAU); box(g, 0, 15, 32, 30, '#e63946', '#fff'); g.restore(); }
      }
    }
    A(1);
    g.strokeStyle = '#7a4f2b'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(170, 72 - bounce); g.quadraticCurveTo(290, 88, 404, 70); g.stroke();
    for (let i = 0; i < 3; i++) { /* the three kangaroos: a canter in the air, a great leap when touched */
      const im = s.pic(i === 2 ? 'tr-roo-c' : i ? 'tr-roo-b' : 'tr-roo-a', i === 2 ? ROO_C : i ? ROO_B : ROO_A, 124, 116, 0, -20); if (!im) continue;
      const ph = t / (flying ? 250 : 640) + i * 1.3, q = clamp((lp - i * 0.09) / 0.75), up = sin(q * PI), calm = sn.phase === 'done' ? 0.25 : 1;
      g.save(); g.translate(ROO_X[i] + 48, ROO_Y + 40 - abs(sin(ph)) * (flying ? 9 : 3) * calm - up * 62); g.rotate(sin(ph) * (flying ? 0.09 : 0.03) * calm - up * 0.3); g.scale(ROO_S, ROO_S); g.drawImage(im, -62, -72, 124, 116); g.restore();
    }
    const sl = s.pic('tr-sleigh', sleigh, 200, 150, 0, -12);
    if (sl) { const br = sn.phase === 'done' ? 1 + 0.012 * sin(t / 1300) : 1; g.save(); g.translate(100, 132 - bounce - sin(clamp(lp / 0.6) * PI) * 10); g.scale(1, br); g.drawImage(sl, -100, -144, 200, 150); g.restore(); }
    g.restore();
  },
  tap(s: Stage, x: number, y: number, _age: number, st: St): boolean {
    if (hypot(x - st.hx, y - st.hy) < st.hr) { st.leap = s.t; s.dust(x, y, 14); s.sound('jingle'); return true; }
    const { R, cx, cy } = geom(s);
    if (hypot(x - cx, y - cy) < R) { st.spinV += (x < cx ? -1 : 1) * 170; return true; }
    return false;
  },
};
export const ACTS = [TRACKER];
