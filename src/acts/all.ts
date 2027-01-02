/* ------------------------------------------------------------------ *
 * Everything the celebration plays, as one file of its own: dist/family-hub-acts.js.
 * The panel fetches it only from 24 December to 1 January (party.ts, loadActs): for the rest of the year a screen never downloads it.
 * Nothing here may import from outside src/acts/ except the drawings in partydraw.ts, which are copied into this file when it is built
 * (never partyart.ts or anything else that imports sound.ts: this file would then carry a second copy of the panel's sound code).
 * ------------------------------------------------------------------ */
import type { Act } from './types';
import { ACTS as PAGE_ACTS } from './pages';
import { ACTS as PLAY_ACTS } from './play';
import { ACTS as SAVER_ACTS } from './saver';
import { ACTS as FINALE_ACTS } from './finale';
import { ACTS as BETWEEN_ACTS } from './between';
import { ACTS as EVE_ACTS } from './eve';
import { ACTS as XDAY_ACTS } from './xday';
import { ACTS as XSAVER_ACTS } from './xsaver';
import { ACTS as FINALE2_ACTS } from './finale2';
import { ACTS as HIDE_ACTS } from './hide';
import { ACTS as NYE_ACTS } from './nye';
import { ACTS as NYD_ACTS } from './nyd';
import { ACTS as FUNNY_ACTS } from './funny';
import { ACTS as FUNNY2_ACTS } from './funny2';
export { TRACKER, santaAt } from './tracker';
export { NYGLOBE, yearAt } from './newyear';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ACTS: Act<any>[] = [...PAGE_ACTS, ...PLAY_ACTS, ...SAVER_ACTS, ...FINALE_ACTS, ...BETWEEN_ACTS, ...EVE_ACTS, ...XDAY_ACTS, ...XSAVER_ACTS, ...FINALE2_ACTS, ...HIDE_ACTS, ...NYE_ACTS, ...NYD_ACTS, ...FUNNY_ACTS, ...FUNNY2_ACTS];
