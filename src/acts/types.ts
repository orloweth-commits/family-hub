import type { FestId } from '../partydraw';

/* ------------------------------------------------------------------ *
 * Christmas and New Year: an act is one small performance on the celebration's canvas (party.ts draws it, 30 or 60 frames a second: `s.dt` is the time since the last frame, and nothing may count frames).
 * An act draws only what it is; when it comes, how many at once and the quiet rules are the stage manager's (party.ts).
 * ------------------------------------------------------------------ */
/** where it plays: over a page in use, over the screensaver's picture by day, faintly over it at night, or in the big show */
export type Mode = 'page' | 'art' | 'night' | 'show';
export interface Stage {
  g: CanvasRenderingContext2D;
  /** the screen in CSS px, and the size factor: 1 at 1920 x 1080, about 0.62 on a phone. Every length is multiplied by k */
  w: number; h: number; k: number;
  /** now, and the seconds since the last frame (both from performance.now) */
  t: number; dt: number;
  mode: Mode; look: string; fest: FestId; phone: boolean; dpr: number;
  /** where the house is, for the globe (Home Assistant's own place); absent when it is not known */
  home?: { lon: number; lat: number };
  /** a sprite from SVG text, made once and kept: null until it has loaded. `w`, `h` are the drawing's own size (its viewBox starts at x, y) */
  pic(id: string, svg: string, w: number, h: number, x?: number, y?: number): CanvasImageSource | null;
  /** gold dust at a place (screen px), n specks */
  dust(x: number, y: number, n?: number): void;
  /** a small sound, where sounds are allowed: 'found' (rising bells), 'jingle' (sleigh bells), 'pop' */
  sound(id: 'found' | 'jingle' | 'pop'): void;
}
export interface Act<S = Record<string, never>> {
  id: string;
  modes: readonly Mode[];
  /** Christmas ('xmas': from Christmas Eve to 30 December), New Year ('ny'), both, Boxing Day alone ('box') or the holiday days from the 27th to the 30th ('hol') */
  kind: 'xmas' | 'ny' | 'both' | 'box' | 'hol';
  /** how long it lasts in ms (Infinity: it stays, as a garland does) */
  ms: number;
  /** how likely beside the others (1 is usual); a staying act ignores it */
  weight?: number;
  phone?: boolean;
  /** (0.39.7) only on these days of its kind, e.g. ['xeve'] for Christmas Eve alone or ['xmas'] for Christmas Day alone; such an act comes round three times as often on its day */
  days?: readonly FestId[];
  /** a show-mode act that takes the centre of the show: the day's words move to the top and the foot, and the show lasts as long as it does */
  stage?: boolean;
  /** what it keeps while it plays */
  start(s: Stage): S;
  /** draw it at `age` ms. The canvas's state is saved before and restored after */
  draw(s: Stage, age: number, st: S): void;
  /** a touch at x, y (screen px): true when it hit something in the act (the page still gets the touch) */
  tap?(s: Stage, x: number, y: number, age: number, st: S): boolean;
  /** (0.39.13) a touch here is this act's alone: the page under it is not pressed (the hide-and-seek elf while he peeks). A pure test: it changes nothing */
  owns?(s: Stage, x: number, y: number, age: number, st: S): boolean;
  /** (0.39.15) a staying act that is moving quickly just now: the layer draws 60 frames a second while it says so, else 30. A pure test: it changes nothing */
  lively?(s: Stage, age: number, st: S): boolean;
}
