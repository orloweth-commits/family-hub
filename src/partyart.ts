import { build, type Voice } from './sound';
import type { FestId } from './partydraw';

/* ------------------------------------------------------------------ *
 * Christmas and New Year: the tunes, worked out here (no recordings; the three carols are traditional), and the drawings passed on
 * from partydraw.ts, where they live since 0.39.25.
 * ------------------------------------------------------------------ */
export * from './partydraw';

/* ---------------- the tunes ---------------- */
type N = [note: string | null, beats: number];
const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = (n: string): number => 440 * 2 ** ((SEMI[n[0]] + (Number(n.slice(-1)) + 1) * 12 - 69) / 12);
const seq = (s: string): N[] => s.trim().split(/\s+/).map((x) => { const [n, b] = x.split(':'); return [n === '-' ? null : n, Number(b ?? 1)]; });
/** a small bell: struck, and left to ring a little past its beat */
const bell = (f: number, t: number, d: number, g: number): Voice[] => [{ w: 'sine', f, t, d: d * 1.5 + 0.2, g, a: 0.004 }, { w: 'triangle', f, t, d: d + 0.05, g: g * 0.35, a: 0.004 }, { w: 'sine', f: f * 2, t, d: d * 0.8 + 0.1, g: g * 0.3, a: 0.003 }, { w: 'sine', f: f * 3.01, t, d: 0.16, g: g * 0.14, a: 0.002 }];
/** sleigh bells: two short shakes of noise */
const shake = (t: number, g: number): Voice[] => [{ w: 'noise', f: 0, ft: 'bandpass', ff: 5600, q: 3, cut: 9000, t, d: 0.07, g, a: 0.004 }, { w: 'sine', f: 4180, t, d: 0.05, g: g * 0.12, a: 0.003 }];
/** a firework far off: the thump, then the crackle */
const boom = (t: number, g: number): Voice[] => [{ w: 'noise', f: 0, ft: 'lowpass', ff: 900, fto: 300, t, d: 0.28, g, a: 0.004, cut: 1600 }, { w: 'sine', f: 330, to: 270, t, d: 0.2, g: g * 0.6, a: 0.004 }, ...Array.from({ length: 6 }, (_, i): Voice => ({ w: 'noise', f: 0, ft: 'bandpass', ff: 3200 + i * 300, q: 3, t: t + 0.18 + i * 0.055, d: 0.03, g: g * 0.35, a: 0.002 }))];
const rise = (t: number, g: number): Voice[] => [{ w: 'sine', f: 520, to: 1500, t, d: 0.5, g: g * 0.4, a: 0.05 }, { w: 'noise', f: 0, ft: 'bandpass', ff: 900, fto: 3600, q: 4, t, d: 0.5, g: g * 0.5, a: 0.1 }];
const play = (tune: N[], beat: number, o: { bells?: boolean; bass?: string; bar?: number; up?: number } = {}): Voice[] => {
  const out: Voice[] = []; let t = 0.02; const bar = o.bar ?? 4;
  for (const [n, b] of tune) { if (n) out.push(...bell(hz(n), t, b * beat, 0.5)); t += b * beat; }
  const beats = tune.reduce((s, x) => s + x[1], 0);
  if (o.bells) for (let i = 0; i < beats; i++) out.push(...shake(0.02 + i * beat, i % 2 ? 0.1 : 0.2));
  (o.bass ?? '').split(/\s+/).filter(Boolean).forEach((n, i) => { const at = 0.02 + ((o.up ?? 0) + i * bar) * beat; if ((o.up ?? 0) + i * bar < beats) out.push({ w: 'triangle', f: Math.max(270, hz(n)), t: at, d: bar * beat * 0.9, g: 0.2, a: 0.01 }); });
  return out;
};
export type TuneId = FestId | 'midnight' | 'found' | 'jingle' | 'pop';
const TUNES: Record<TuneId, () => Voice[]> = {
  // "Jingle Bells" (J. Pierpont, 1857): the chorus, its first six bars and its last two
  xeve: () => play(seq('E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 G5 G5 F5 D5 C5:4'), 0.24, { bells: true, bass: 'C4 C4 C4 C4 F4 C4 G4 C4' }),
  // "We Wish You a Merry Christmas" (traditional)
  xmas: () => play(seq('G4 C5 C5:.5 D5:.5 C5:.5 B4:.5 A4 A4 A4 D5 D5:.5 E5:.5 D5:.5 C5:.5 B4 G4 G4 E5 E5:.5 F5:.5 E5:.5 D5:.5 C5 A4 G4:.5 G4:.5 A4 D5 B4 C5:3'), 0.34, { bells: true, bass: 'C4 F4 D4 G4 C4 F4 G4 C4', bar: 3, up: 1 }),
  // New Year's Eve: a small fanfare of our own, going up, with the first fireworks
  // Boxing Day: "Deck the Halls" (traditional), twice through its first line; the holiday days: the opening of "Joy to the World" (traditional)
  box: () => play(seq('G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5 B4 C5:2 G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5 B4 C5:2'), 0.3, { bells: true, bass: 'C4 C4 G4 C4 C4 C4 G4 C4' }),
  hol: () => play(seq('C6:2 B5:1.5 A5:.5 G5:3 F5 E5:2 D5:2 C5:3 G5 A5:3 A5 B5:3 B5 C6:4'), 0.27, { bells: true, bass: 'C4 G4 C4 G4 F4 G4 C4' }),
  nye: () => [...play(seq('C5:.5 E5:.5 G5 C5:.5 E5:.5 G5 A5 G5 E5 G5:1 D5:.5 F5:.5 A5 D5:.5 F5:.5 A5 B5 A5 G5 B5 C6:.5 G5:.5 C6:.5 G5:.5 C6:4'), 0.26, { bass: 'C4 A4 D4 G4 C4 C4' }), ...rise(5.1, 0.4), ...boom(5.7, 0.5), ...rise(5.9, 0.3), ...boom(6.5, 0.45), ...boom(6.95, 0.35)],
  // "Auld Lang Syne" (traditional; Burns, 1788)
  nyd: () => [...play(seq('G4 C5:1.5 C5:.5 C5 E5 D5:1.5 C5:.5 D5 E5 C5:1.5 C5:.5 E5 G5 A5:3 A5 G5:1.5 E5:.5 E5 C5 D5:1.5 C5:.5 D5 E5 C5:1.5 A4:.5 A4 G4 C5:3'), 0.29, { bass: 'C4 G4 C4 F4 C4 G4 F4 C4', up: 1 }), ...boom(0.1, 0.4), ...boom(4.4, 0.3), ...boom(9.0, 0.4)],
  midnight: () => [...rise(0, 0.4), ...boom(0.55, 0.6), ...boom(0.95, 0.5), ...boom(1.35, 0.5), ...TUNES.nyd().map((v) => ({ ...v, t: v.t + 1.6 }))],
  // a touch: three sleigh bells; a page change or a tap at New Year: a popper
  /** a visitor found: a run of little bells going up */
  found: () => [...[1319, 1568, 1976, 2349, 2637].flatMap((f, i) => bell(f, i * 0.075, 0.12, 0.3)), ...shake(0, 0.35), ...shake(0.18, 0.3), ...shake(0.38, 0.4)],
  jingle: () => [...shake(0, 0.5), ...shake(0.07, 0.4), ...shake(0.15, 0.5), ...bell(2093, 0.02, 0.12, 0.12)],
  pop: () => [{ w: 'noise', f: 0, ft: 'bandpass', ff: 1400, q: 1, t: 0, d: 0.03, g: 0.7, a: 0.002 }, ...[1047, 1319, 1568].flatMap((f, i) => bell(f, 0.03 + i * 0.05, 0.08, 0.16))]
};
const made: Partial<Record<TuneId, Voice[]>> = {};
export const tune = (id: TuneId): Voice[] => (made[id] ??= TUNES[id]());
/** how long a tune lasts, in seconds */
export const tuneLength = (id: TuneId): number => tune(id).reduce((m, v) => Math.max(m, v.t + v.d), 0);
export const TUNE_IDS = Object.keys(TUNES) as TuneId[];
/** One tune off line, at the level it plays at (the tests measure it). */
export const renderTune = async (id: TuneId, rate = 24000): Promise<Float32Array> => { const Off: typeof OfflineAudioContext = (globalThis as any).OfflineAudioContext || (globalThis as any).webkitOfflineAudioContext;
  const ac = new Off(1, Math.ceil(rate * (tuneLength(id) + 0.05)), rate); build(ac, ac.destination, tune(id), 0, TUNE_GAIN); return (await ac.startRendering()).getChannelData(0); };
/** the level of every tune: a touch above a finished list, well under the kitchen timer's alarm */
export const TUNE_GAIN = 0.2;
