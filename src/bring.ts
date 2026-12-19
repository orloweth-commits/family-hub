import { html, css, type TemplateResult } from 'lit';
import { tipArt, tipOfThing } from './weather';

/** A picture for something to bring or wear, for a child who cannot read yet: the emoji already in its name, or one that fits the words. */
const TILE_PICS: [RegExp, string][] = [[/hat|cap/i, '🧢'], [/sunscreen|sun cream/i, '🧴'], [/library|book|reader/i, '📚'], [/swim|bathers|togs|towel/i, '🩱'], [/sport|uniform|shirt/i, '👕'], [/shoe|runner|boot/i, '👟'], [/jumper|jacket|coat|rain/i, '🧥'],
  [/lunch|sandwich/i, '🥪'], [/fruit|snack|crunch/i, '🍎'], [/water|drink|bottle/i, '🚰'], [/trumpet/i, '🎺'], [/clarinet|recorder|flute/i, '🎶'], [/violin|guitar/i, '🎻'], [/music|instrument|band/i, '🎵'], [/homework|note|form|slip/i, '📝'],
  [/tennis|racquet/i, '🎾'], [/ball|soccer|footy|netball/i, '⚽'], [/scooter|bike|helmet/i, '🛴'], [/toy|teddy|show/i, '🧸'], [/art|paint|smock/i, '🎨']];
/** The words a thing to bring is called (its emoji taken out) and its picture: an emoji in the name, else one that fits the words. */
export const tileOf = (item: string): [string, string] => {
  const m = /\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*/u.exec(item);
  const name = item.replace(/\p{Extended_Pictographic}|️|‍/gu, '').trim() || item;
  return [m ? m[0] : TILE_PICS.find(([re]) => re.test(item))?.[1] ?? '🎒', name];
};
/** (batch 29, R-048) The heading over the things to bring, on the morning board and a child's page alike (it was only ever spoken) */
export const BRING_HEAD = 'Bring and wear';
/** (batch 29, R-048) One tile: Weather's own drawing where Weather advises the same thing (so the hat is one picture everywhere), else the
 *  emoji. The picture is sized by the tile's `.te` font size. */
/** (batch 42, R-061) what the morning board's Hat tile (a UV day's one tile for a hat and sunscreen) says when it is tapped */
export const HAT_LINE = 'Hat and sunscreen today: the sun is strong.';
export const bringTile = (item: string, onHat?: (e: Event) => void): TemplateResult => {
  const [pic, name] = tileOf(item), tip = tipOfThing(name);
  const inner = html`<span class="te" aria-hidden="true">${tip ? tipArt(tip) : pic}</span><span class="tl">${name}</span>`;
  // (batch 42, R-061) on a UV day the board's Hat tile is a button that says what it is for; every other tile only shows
  return onHat && name === 'Hat' ? html`<button class="tile tap" data-thing=${name} data-act="hat" aria-label="Hat: why?" @click=${onHat}>${inner}</button>` : html`<span class="tile" data-thing=${name}>${inner}</span>`;
};
/** Weather's drawing sits in the emoji's place at the emoji's size */
export const bringCss = css`.tile .te .tipart { width: 1.1em; height: 1.1em; display: block; }
  button.tile { border: 0; color: inherit; font-family: inherit; cursor: pointer; }`;
