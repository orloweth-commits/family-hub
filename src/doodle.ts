import { LitElement, html, css, svg, nothing, unsafeCSS, type TemplateResult } from 'lit';
import { styles } from './styles';
import { LookController, plainLook } from './looks';
import { glassDark } from './dark';
import { FitController, linger, sfx, showLine, failLine, toastShut } from './util';
import { icon } from './icons';
import { kidEntities, slotVar, type Hass, type KidConfig } from './types';
import { avatarCss, decodeLook, renderAvatar } from './avatar';
import './pin';
import { COLOURING } from './colouring';
import { COLOURS, PENS, PAPERS, STAMPS, drawPaper, paintSeg, paperOf, potInk, ticks, type PaperId, type PenId, type PenStroke } from './doodlekit';

const SIZES = [4, 10, 22, 40];
const SIZE_NAMES = ['small', 'medium', 'big', 'huge'];
const LOCAL_KEY = 'family-hub-fridge';
const RECENT_KEY = 'fh-doodle-stamps';
const ROOT = 'media-source://media_source/local/.';
const BLACK = COLOURS[0][0], WHITE = '#ffffff';
/** (0.38.81) Undo reaches back over the last 400 marks; what leaves that list is baked into the drawing's base picture */
const KEEP = 400;
/** (batch 21) the start of the panel's day: the last 3 am, as the nightly fresh start reloads the wall between 3 and 4 am */
const dayStart = (t: number): number => { const d = new Date(t); d.setHours(3, 0, 0, 0); if (d.getTime() > t) d.setDate(d.getDate() - 1); return d.getTime(); };
/** a kept picture every 25 marks, so one Undo replays 25 at most; never more than 16 kept pictures, the base included */
const SNAP_EVERY = 25, KEPT_MAX = 16;

interface Pic { title: string; url: string; id?: string }
/** mirror: 1 (or true, as strokes from 0.38.50 say) mirrors left to right; 2 is the kaleidoscope, six turns and their mirrors */
interface Stroke extends PenStroke { pts: [number, number, number, number, number][]; stamp?: string; fill?: boolean; mirror?: boolean | number }
const hexRgb = (h: string): [number, number, number] => { const v = parseInt(h.replace('#', '').padEnd(6, '0'), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const modeOf = (m: boolean | number | undefined): number => (m === true ? 1 : typeof m === 'number' ? m : 0);
/** A clarinet, drawn in a 48 box: on the stamp button (SVG) and on the paper (the same shapes on the canvas). */
const clarinetSvg = (s = 30): TemplateResult => html`<svg viewBox="0 0 48 48" width=${s} height=${s} aria-hidden="true"><g transform="rotate(40 24 24)"><rect x="21" y="3" width="6" height="7" rx="2" fill="#8d5a3b"></rect><rect x="20" y="9" width="8" height="27" rx="2" fill="#1d1d1f"></rect><path d="M20 35 h8 l4 9 h-16 z" fill="#1d1d1f"></path><rect x="19.500" y="15" width="9" height="2" fill="#d4d4d8"></rect><rect x="19.500" y="29" width="9" height="2" fill="#d4d4d8"></rect><circle cx="24" cy="20" r="1.600" fill="#d4d4d8"></circle><circle cx="24" cy="24.500" r="1.600" fill="#d4d4d8"></circle></g></svg>`;
const drawClarinet = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void => {
  const k = size / 48; ctx.save(); ctx.translate(x, y); ctx.rotate((40 * Math.PI) / 180); ctx.scale(k, k); ctx.translate(-24, -24);
  ctx.fillStyle = '#8d5a3b'; ctx.fillRect(21, 3, 6, 7); ctx.fillStyle = '#1d1d1f'; ctx.fillRect(20, 9, 8, 27);
  ctx.beginPath(); ctx.moveTo(20, 35); ctx.lineTo(28, 35); ctx.lineTo(32, 44); ctx.lineTo(16, 44); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d4d4d8'; ctx.fillRect(19.5, 15, 9, 2); ctx.fillRect(19.5, 29, 9, 2);
  for (const cy of [20, 24.5]) { ctx.beginPath(); ctx.arc(24, cy, 1.6, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
};
/* drawn icons: a block eraser, a chalkboard on its stand, a sheet of paper and a horseshoe magnet */
const eraserIcon = svg`<svg class="i" viewBox="0 0 24 24" style="--s:24px" aria-hidden="true"><path d="M4.500 15.500 13 7l5.500 5.500L11 20H7.500z"></path><path d="M9.500 10.500 15 16"></path><path d="M11 20h9"></path></svg>`;
const paperIcon = svg`<svg class="i" viewBox="0 0 24 24" style="--s:20px" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"></path><path d="M14 3v4h4M9 12h6M9 16h6"></path></svg>`;
const potIcon = svg`<svg class="i" viewBox="0 0 24 24" style="--s:24px" aria-hidden="true"><path d="M4 11 11 4l8 8-7 7z"></path><path d="M8 7.500 4.500 4"></path><path d="M4 11h15"></path><path d="M20 15c1 1.600 1.500 2.600 1.500 3.400a1.500 1.500 0 0 1-3 0c0-.8.500-1.800 1.500-3.400z" fill="currentColor"></path></svg>`;
const mirrorIcon = svg`<svg class="i" viewBox="0 0 24 24" style="--s:20px" aria-hidden="true"><path d="M12 3v18" stroke-dasharray="2 2.500"></path><path d="M9 7C5 7 3 10 3 12s2 5 6 5z"></path><path d="M15 7c4 0 6 3 6 5s-2 5-6 5z"></path></svg>`;
const pageIcon = svg`<svg class="i" viewBox="0 0 24 24" style="--s:20px" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"></rect><path d="M7 16c1-4 3-6 5-6s3 3 5 2"></path><circle cx="9" cy="8.500" r="1.300"></circle></svg>`;
const playIcon = svg`<svg class="i" viewBox="0 0 24 24" style="--s:20px" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M10 8.500v7l6-3.500z" fill="currentColor"></path></svg>`;
const kaleidoIcon = svg`<svg class="i" viewBox="0 0 24 24" style="--s:20px" aria-hidden="true"><path d="M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600-9" stroke-dasharray="2 2.200"></path><circle cx="12" cy="7" r="2"></circle><circle cx="12" cy="17" r="2"></circle><circle cx="7.700" cy="9.500" r="2"></circle><circle cx="16.300" cy="14.500" r="2"></circle><circle cx="16.300" cy="9.500" r="2"></circle><circle cx="7.700" cy="14.500" r="2"></circle></svg>`;
const moreIcon = svg`<svg class="i" viewBox="0 0 24 24" style="--s:22px" aria-hidden="true"><rect x="3.500" y="3.500" width="7" height="7" rx="2"></rect><rect x="13.500" y="3.500" width="7" height="7" rx="2"></rect><rect x="3.500" y="13.500" width="7" height="7" rx="2"></rect><path d="M17 14v6M14 17h6"></path></svg>`;
const magnetIcon = svg`<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 3h5v9a3 3 0 0 0 6 0V3h5v9a8 8 0 0 1-16 0z" fill="currentColor"></path><path d="M4 3h5v4H4zM15 3h5v4h-5z" fill="#fff" stroke="currentColor" stroke-width="1.500" stroke-linejoin="round"></path></svg>`;


/** Doodle pad: twelve pens, twenty colours, stamps, twelve papers, a paint pot, mirror and kaleidoscope, colouring-in pictures, Watch it and a shared "fridge" gallery. */
export class FhDoodle extends LitElement {
  readonly lookCtl = new LookController(this);
  readonly fitCtl = new FitController(this as never);
  static styles = [styles, css`
    ${unsafeCSS(avatarCss)}
    :host { display: flex; gap: 14px; flex: 1; min-height: 0; position: relative; }
    /* (0.38.53) the rail: pens, stamps, sizes and the two tools, four to a row of 44 px buttons; it tightens (no words, more to a row) rather than scroll */
    .brushes { width: 218px; flex-shrink: 0; border-radius: 28px; padding: 12px; display: grid; grid-template-columns: repeat(4, 44px); justify-content: center; align-content: start; gap: 7px 6px; }
    .brushes .grp { display: contents; }
    .brushes .lab { grid-column: 1 / -1; font-size: var(--fs-1); font-weight: var(--w-bold, 700); text-transform: uppercase; letter-spacing: .06em; color: var(--ink2); padding: 4px 2px 0; line-height: 1.2; }
    .brushes .lab:first-child { padding-top: 0; }
    .brushes[data-fit] .lab { display: none; }
    .brushes[data-fit='2'] { width: 268px; grid-template-columns: repeat(5, 44px); }
    .brushes[data-fit='3'] { width: 318px; grid-template-columns: repeat(6, 44px); }
    :host([data-shape='tall']) { flex-direction: column; }
    :host([data-shape='tall']) .brushes { width: auto !important; grid-template-columns: repeat(auto-fill, 44px) !important; flex-shrink: 0; }
    :host([data-shape='tall']) .brushes .lab { display: none; }
    :host([data-shape='tall']) .gallery { width: auto; max-height: 260px; }
    :host([data-shape='tall']) .snaps { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); }
    /* tablets narrower than the canvas: the fridge narrows; under 900 px it drops below the easel and the page scrolls to it */
    :host([data-shape='wide'][data-n2]) .gallery { width: 180px; padding: 12px; }
    :host([data-shape='wide'][data-n2]) .snaps { grid-template-columns: 1fr; }
    :host([data-shape='wide'][data-n3]) { flex-wrap: wrap; overflow-y: auto; align-content: flex-start; gap: 12px; scrollbar-width: none; }
    :host([data-shape='wide'][data-n3]) .brushes, :host([data-shape='wide'][data-n3]) .easel { height: 100%; }
    :host([data-shape='wide'][data-n3]) .gallery { width: auto; flex: 1 1 100%; }
    :host([data-shape='wide'][data-n3]) .snaps { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); overflow: visible; }
    /* opened from the page of a child who cannot read: the pens, stamps and colours run along the bottom edge, where he can reach */
    :host([low]:not([data-phone])) { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: minmax(0, 1fr) auto; overflow: visible; }
    :host([low]:not([data-phone])) .easel { grid-area: 1 / 1; height: auto; }
    :host([low]:not([data-phone])) .gallery { grid-area: 1 / 2; }
    :host([low]:not([data-phone])) .brushes { grid-area: 2 / 1 / 3 / 3; width: auto !important; height: auto; grid-template-columns: repeat(auto-fill, 44px) !important; justify-content: space-between; padding: 10px 14px; }
    :host([low]:not([data-phone])) .brushes .lab { display: none; }
    /* (batch 21, R-087) the low tool row ends 20 mm above the dock (73 screen px at the wall), so a tap meant for a pen never lands on Home */
    :host([low]:not([data-phone])) .brushes { margin-bottom: 50px; }
    :host([low]:not([data-phone])) .colours { order: 2; }
    :host([low]:not([data-phone])) .acts { order: 3; }
    :host([low][data-shape='tall']:not([data-phone])), :host([low][data-n3]:not([data-phone])) { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(280px, 1fr) auto auto; overflow-y: auto; }
    :host([low][data-shape='tall']:not([data-phone])) .gallery, :host([low][data-n3]:not([data-phone])) .gallery { grid-area: 2 / 1; width: auto; max-height: 200px; flex: none; }
    :host([low][data-shape='tall']:not([data-phone])) .brushes, :host([low][data-n3]:not([data-phone])) .brushes { grid-area: 3 / 1; }
    :host([data-phone]) { flex: none; }
    :host([data-phone]) .easel { min-height: 0; }
    :host([data-phone]) .pad { flex: none; height: min(58vh, 440px); }
    :host([data-phone]) .acts .pill.tool { flex: 1 1 calc(33% - 6px); min-width: 0; }
    :host([data-phone]) .hint { font-size: var(--fs-4); text-align: center; padding: 0 20px; }
    :host([data-phone]) .view { position: fixed; border-radius: 0; padding: var(--sat, 0px) 0 var(--sab, 0px); }
    /* the pens: each button is a little piece of the paper with that pen's own stroke on it, in the colour chosen */
    .pen { width: 44px; height: 44px; border-radius: 12px; padding: 0; overflow: hidden; position: relative; box-shadow: inset 0 0 0 1px rgba(0,0,0,.14); transition: transform var(--mt-2, 160ms) cubic-bezier(.2,1.4,.4,1); }
    .pen canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    .pen[aria-pressed='true'] { transform: scale(1.08); box-shadow: 0 0 0 3px var(--chip-strong), 0 0 0 6px var(--ink); z-index: 1; }
    :host([data-dark]) .pen:not([aria-pressed='true']) { box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.3); }
    :host([data-dark]) .pen[aria-pressed='true'] { box-shadow: 0 0 0 3px var(--ring-halo), 0 0 0 6.5px var(--ink); }
    /* the colours: one row across the top of the easel (they wrap on a narrow one) */
    .colours { display: grid; grid-template-columns: repeat(20, minmax(0, 1fr)); justify-items: center; gap: 6px 4px; padding: 2px 2px; }
    .easel { container-type: inline-size; }
    /* on an easel too narrow for twenty in a row (a tablet, a phone), two even rows of ten */
    @container (max-width: 780px) { .colours { grid-template-columns: repeat(10, minmax(0, 1fr)); } }
    .ink { width: min(100%, 40px); aspect-ratio: 1; height: auto; border-radius: 50%; box-shadow: inset 0 0 0 2px rgba(0,0,0,.12); transition: transform var(--mt-2, 160ms) cubic-bezier(.2,1.4,.4,1); flex-shrink: 0; }
    .ink[aria-pressed='true'] { transform: scale(1.16); box-shadow: 0 0 0 3px var(--chip-strong), 0 0 0 6px var(--ink); }
    :host([data-dark]) .ink:not([aria-pressed='true']) { box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.34); }
    :host([data-dark]) .ink[aria-pressed='true'] { box-shadow: 0 0 0 3px var(--ring-halo), 0 0 0 6.5px var(--ink); }
    .ink:disabled { opacity: .3; }
    .size:disabled { opacity: .35; }
    .pad canvas { position: absolute; inset: 0; touch-action: none; cursor: crosshair; }
    .pad canvas.bg, .pad canvas.lines { pointer-events: none; }
    canvas.paint.pot { cursor: cell; }
    /* the mirror's middle line, and the kaleidoscope's six, faint, so a child sees where the copies meet */
    .mline { position: absolute; top: 12px; bottom: 12px; left: 50%; width: 0; border-left: 2px dashed rgba(120,120,120,.45); pointer-events: none; }
    .kline { position: absolute; top: 50%; left: 50%; width: 220%; height: 0; border-top: 2px dashed rgba(120,120,120,.32); pointer-events: none; transform-origin: 0 0; }
    .pad.dark .mline { border-left-color: rgba(255,255,255,.35); }
    .pad.dark .kline { border-top-color: rgba(255,255,255,.26); }
    /* (batch 31, R-091) the line sits on the paper's foot, clear of every control, at every size (on a phone too: the easel's
       container makes a fixed line sit over its buttons); a tap on it closes it */
    .pad > .toast, :host([data-phone]) .pad > .toast { position: absolute; bottom: 14px; max-width: min(92%, 720px); }
    .watching { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); background: var(--chip-strong, rgba(0,0,0,.6)); color: var(--ink); padding: 6px 16px; border-radius: 999px; font-weight: var(--w-bold, 700); font-size: var(--fs-2); pointer-events: none; }
    .acts .pill[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); }
    .pagebox, .paperbox, .stampbox { width: min(900px, 94%); max-height: 92%; overflow: auto; border-radius: 28px; padding: 20px; display: flex; flex-direction: column; gap: 14px; text-align: center; }
    .pages, .papers { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
    .papers { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; }
    .paperbox .paperpick { padding: 8px; gap: 4px; font-size: var(--fs-1); }
    .pagepick, .paperpick { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px; border-radius: 18px; background: var(--chip); font-size: var(--fs-2); font-weight: var(--w-bold, 700); }
    .pagepick svg { width: 100%; aspect-ratio: 4 / 3; background: #fffdf7; border-radius: 12px; fill: none; stroke: #1d1d1f; stroke-width: 7; stroke-linecap: round; stroke-linejoin: round; }
    .paperpick canvas { width: 100%; aspect-ratio: 4 / 3; border-radius: 12px; display: block; box-shadow: inset 0 0 0 1px rgba(0,0,0,.08); }
    .pagepick[aria-pressed='true'], .paperpick[aria-pressed='true'], .stamppick[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); }
    .blankpaper { width: 100%; aspect-ratio: 4 / 3; background: #fffdf7; border-radius: 12px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.08); display: block; }
    .stamps { display: grid; grid-template-columns: repeat(auto-fill, minmax(56px, 1fr)); gap: 6px; }
    .stamppick { height: 56px; border-radius: 16px; background: var(--chip); font-size: var(--fs-6); display: flex; align-items: center; justify-content: center; }
    :host([data-dark]) .stamppick { filter: drop-shadow(0 0 .7px #fff) drop-shadow(0 0 .7px #fff); }
    .size { width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; padding: 0; }
    /* the chosen size, stamp or eraser wears the look's selected style (a white chip on a white card showed nothing) */
    .size[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); }
    /* Glass: the tinted fill was within a whisker of the card in the light themes, so the chosen one is a solid block of ink there (the halo tone is ink's opposite in every theme) */
    :host([data-look='glass']) .size[aria-pressed='true'] { background: var(--ink); color: var(--ring-halo, #fff); box-shadow: none; }
    :host([data-look='glass'][data-dark]) .size[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); }
    .size i { border-radius: 50%; background: currentColor; display: block; }
    /* the sizes draw what they will make: dots for a pen, the chosen stamp small to large, blocks for the eraser */
    .size i.rub { border-radius: 3px; background: transparent; box-shadow: inset 0 0 0 2.5px currentColor; }
    .size .sz { line-height: 1; display: flex; align-items: center; justify-content: center; }
    .stampbtn { font-size: var(--fs-5); }
    /* a stamp drawn in black (the clarinet, a pirate flag) keeps a light edge on a dark panel; every stamp gets it, so the grid stays even */
    :host([data-dark]) .stampbtn { filter: drop-shadow(0 0 .7px #fff) drop-shadow(0 0 .7px #fff); }
    .easel { flex: 1; min-width: 0; border-radius: 28px; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
    .pad { flex: 1; min-height: 0; border-radius: 20px; overflow: hidden; position: relative; background: #fffdf7; box-shadow: inset 0 0 0 1px rgba(0,0,0,.06); order: 1; }
    .hint { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; font-family: 'Bricolage Grotesque', sans-serif; font-size: var(--fs-6); font-weight: var(--w-bold, 700); color: #6b6a66; text-align: center; }
    .pad.dark .hint { color: #e4ebe7; text-shadow: 0 1px 8px rgba(0,0,0,.4); }
    .pad.busy:not(.dark) .hint { color: #31495a; text-shadow: 0 1px 8px rgba(255,255,255,.6); }
    /* (0.38.53) the bar under the paper: the tools as icon over word, then who drew it and the hero, all on one row */
    .acts { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; order: 3; }
    .colours { order: 0; }
    .acts .pill.tool { flex-direction: column; justify-content: center; height: 58px; min-width: 64px; padding: 4px 10px; gap: 2px; border-radius: 16px; font-size: var(--fs-1); font-weight: var(--w-bold, 700); white-space: nowrap; }
    /* who drew it and the hero travel together: on a narrow easel they drop to a second row, still at the right */
    .sign { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px 12px; margin-left: auto; }
    .artists { display: flex; align-items: center; gap: 4px; }
    .artist { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 58px; padding: 3px 5px 4px; border-radius: 16px; font-size: var(--fs-1); font-weight: var(--w-bold, 700); line-height: 1.15; }
    .artist .avatar { width: 44px; height: 44px; overflow: hidden; font-size: var(--fs-4); }
    .artist[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); }
    .stickup { height: 52px; /* token */ padding: 0 22px; font-size: var(--fs-3); white-space: nowrap; flex-shrink: 0; }
    :host([data-dark]) .by { background: var(--ring-halo); color: var(--ink); }
    .gallery { width: 214px; flex-shrink: 0; border-radius: 28px; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
    .snaps { flex: 1; min-height: 0; overflow: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-content: start; }
    .ghead { display: flex; align-items: center; gap: 8px; }
    .tidy { height: 44px; padding: 0 14px; font-size: var(--fs-2); }
    .gallery .label { font-size: var(--fs-1); }
    .clearall { font-size: var(--fs-2); }
    .tidy[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); }
    .clearall { height: 44px; background: var(--danger, #dc2626); color: var(--on-danger, #fff); justify-content: center; }
    /* (batch 54, R-091) who drew it hangs below the picture, in the grid's own flow: it covered the corner a small child draws in */
    .snapbox { position: relative; display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 0; }
    .snapbox .snap { width: 100%; display: block; }
    .down { position: absolute; top: -6px; right: -6px; width: 44px; height: 44px; border-radius: 50%; background: var(--danger, #dc2626); color: var(--on-danger, #fff); display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 3px #fff, 0 4px 10px rgba(0,0,0,.35); }
    .snaps { padding: 14px 12px 16px 10px; }
    .snap { aspect-ratio: 4/3; border-radius: 10px; background: #fff center / cover; box-shadow: 0 6px 14px -6px rgba(0,0,0,.35); position: relative; }
    .snap:nth-child(odd) { transform: rotate(-2.5deg); } .snap:nth-child(even) { transform: rotate(2deg); }
    .snap::before { content: ''; position: absolute; top: -6px; left: 50%; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--accent); box-shadow: 0 2px 3px rgba(0,0,0,.3); }
    .by { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: #fff; color: #1d1d1f; box-shadow: 0 1px 3px rgba(0,0,0,.3); border-radius: 999px; padding: 2px 8px; font-size: var(--fs-1); font-weight: var(--w-heavy, 800); text-transform: capitalize; }
    .stick { animation: stick var(--m-5, 900ms) cubic-bezier(.2,1.3,.4,1); }
    @keyframes stick { 40% { transform: scale(calc(1 - .6 * var(--m-d, 1))) translate(calc(60% * var(--m-d, 1)), calc(-10% * var(--m-d, 1))) rotate(calc(8deg * var(--m-d, 1))); opacity: .6; } }
    .view { position: absolute; inset: 0; z-index: 30; background: rgba(0,0,0,.6); display: flex; align-items: center; justify-content: center; border-radius: 28px; }
    .whobox { width: min(560px, 92%); border-radius: 28px; padding: 20px; display: flex; flex-direction: column; gap: 14px; text-align: center; }
    .whofaces { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
    .whofaces .artist { min-width: 84px; min-height: 84px; background: var(--chip); font-size: var(--fs-2); }
    .whofaces .artist .avatar { width: 56px; height: 56px; }
    .view img { max-width: 92%; max-height: 92%; border-radius: 16px; background: #fff; box-shadow: 0 20px 60px rgba(0,0,0,.5); animation: sheet var(--m-4, 400ms) cubic-bezier(.2,1.2,.3,1); }
  `];

  static properties = { hass: { attribute: false }, artists: { attribute: false }, kids: { attribute: false }, pin: {}, low: { type: Boolean, reflect: true }, _tidy: { state: true }, _askPin: { state: true }, _stamp: { state: true }, _artist: { state: true }, _ink: { state: true }, _pen: { state: true }, _size: { state: true }, _erase: { state: true }, _paper: { state: true }, _fill: { state: true }, _mirror: { state: true }, _picture: { state: true }, _pickPage: { state: true }, _pickPaper: { state: true }, _stampTray: { state: true }, _recent: { state: true }, _replay: { state: true },
    _blank: { state: true }, _pics: { state: true }, _view: { state: true }, _msg: { state: true }, _stick: { state: true }, _askWho: { state: true } };
  hass?: Hass;
  /** the low-reach layout (tools along the bottom): set by the card from the route that opened Doodle. A property, so a change
   *  draws the easel again and its rail is fitted again (batch 21: the same easel comes back in either layout) */
  low = false;
  private _ink = BLACK;
  private _pen: PenId = 'marker';
  private _size = 10;
  artists: string[] = [];
  /** the children, for their faces on the artist buttons (a non-reader signs with his picture) */
  kids: KidConfig[] = [];
  pin = '';
  private _tidy = false;
  private _askPin = false;
  private _stamp = '';
  private _artist = '';
  private _erase = false;
  /** (0.38.53) the paper under the drawing (it was white paper or the chalkboard) */
  private _paper: PaperId = 'paper';
  private _fill = false;
  /** 0 off, 1 the mirror, 2 the kaleidoscope */
  private _mirror: number | boolean = 0;
  private _picture = '';
  private _pickPage = false;
  private _pickPaper = false;
  private _stampTray = false;
  /** the stamps on the rail: the last seven chosen, the family's own to start */
  private _recent: string[] = STAMPS.slice(0, 7).map((s) => s[0]);
  private _replay = false;
  private _replayRaf = 0;
  private _glowN = 0;
  private _lines?: HTMLCanvasElement;
  private _bg?: HTMLCanvasElement;
  private _blank = true;
  private _pics: Pic[] = [];
  private _view = '';
  private _msg = '';
  private _stick = false;
  /** "Who drew it?": asked when a doodle is stuck up with no artist chosen */
  private _askWho = false;
  private get _dark(): boolean { return paperOf(this._paper)[2]; }
  private _esc = (e: KeyboardEvent): void => { if (e.key !== 'Escape' || (!this._view && !this._askWho && !this._pickPage && !this._pickPaper && !this._stampTray)) return; e.stopPropagation(); this._view = ''; this._askWho = false; this._pickPage = false; this._pickPaper = false; this._stampTray = false; };
  connectedCallback(): void { super.connectedCallback(); window.addEventListener('keydown', this._esc, true);
    try { const r = JSON.parse(localStorage.getItem(RECENT_KEY) ?? 'null'); if (Array.isArray(r) && r.length) this._recent = r.filter((x) => STAMPS.some((s) => s[0] === x)).slice(0, 7); } catch { /* */ }
    // (batch 21, R-087) back on the page: the card keeps one easel, so the drawing and its paper are still here. What was open over it is not,
    // and nobody's face is chosen: whoever comes next signs it. A drawing left over a night is a new day's blank paper (it is not handed on)
    if (this.hasUpdated) {
      if (this._drawing() && this._markAt < dayStart(Date.now())) this._forget();
      this._view = ''; this._askWho = false; this._pickPage = false; this._pickPaper = false; this._stampTray = false; this._askPin = false; this._tidy = false; this._artist = '';
      // with nothing drawn the easel is a fresh one, as each visit's was: the felt pen in black on plain paper, no eraser, stamp, pot, mirror or colouring page
      if (!this._drawing()) { this._pen = 'marker'; this._erase = false; this._stamp = ''; this._fill = false; this._mirror = 0; this._size = 10; this._ink = BLACK; this._paper = 'paper'; if (this._picture) { this._picture = ''; this._drawLines(); } }
      // a drawing is carried into whichever layout the route gives, and shown whole there (`_fit`)
      else this._carried = true;
      const wrap = this.renderRoot.querySelector<HTMLElement>('.pad'); if (wrap) this._ro?.observe(wrap);
      if (this._strokes.length > KEEP && this._bakeT === undefined) this._bakeT = window.setTimeout(() => { this._bakeT = undefined; this._bake(); }, 60);
      void this._loadFridge();
    }
    // on a dark panel (Glass in the dark, or Obsidian, the plain look: batch 5) the pad starts as the chalkboard (white paper is a third of the screen and glares), and the chalk is white to start
    if ((glassDark() || plainLook()) && !this._drawing()) { this._paper = 'chalk'; if (this._ink === BLACK) this._ink = WHITE; } }
  /** (batch 21) when the last mark was made: a drawing from before the morning's fresh start (3 am) is not kept for the next visit */
  private _markAt = 0;
  /** (batch 21) the drawing came back from another visit: while it lasts, a change of room shows it whole rather than resizing the paper */
  private _carried = false;
  /** (batch 21) Let a drawing go without sticking it up (it was left over a night). */
  private _forget(): void { this._clear(); this._end(); this._strokes = []; this._blank = true; this._carried = false; this._picture = ''; this._drawLines(); }
  private _strokes: (Stroke | null)[] = [];
  private _cur: Stroke | null = null;
  private _ctx?: CanvasRenderingContext2D;
  private _canvas?: HTMLCanvasElement;
  private _ro?: ResizeObserver;
  private _last: { x: number; y: number } | null = null;
  private _hue = 0;
  /** (batch 31, R-135) the page's line, on the card's reading time: Doodle holds no timer of its own for it. It has no child, no picture
   *  mode and no voice, so nothing it shows is said */
  private _say(m: string): void { showLine(this, this._put, m); }
  private _put = (m: string): void => { this._msg = m; };
  /** (batch 31, the break-it review) Doodle's failures are keys too (its own two: `full`, `down`), never spoken: no picture mode here */
  private _fail(k: 'full' | 'down'): void { failLine(this, this._put, k, false, false); }

  firstUpdated(): void {
    this._canvas = this.renderRoot.querySelector('canvas.paint') as HTMLCanvasElement;
    this._ctx = this._canvas.getContext('2d')!;
    this._lines = this.renderRoot.querySelector('canvas.lines') as HTMLCanvasElement;
    this._bg = this.renderRoot.querySelector('canvas.bg') as HTMLCanvasElement;
    const wrap = this.renderRoot.querySelector('.pad') as HTMLElement;
    this._ro = new ResizeObserver(() => this._fit(wrap));
    this._ro.observe(wrap);
    this._loadFridge();
  }
  /** the little pictures on the pen buttons follow the colour and the paper; the paper chooser's when it opens */
  updated(ch: Map<string, unknown>): void {
    if (ch.has('_ink') || ch.has('_paper') || !this._previewed) { this._previewed = true; this._drawPens(); }
    if (ch.has('_paper') && this._bg) { this._drawBg(); this._drawLines(); }
    if (ch.has('_pickPaper') && this._pickPaper) this.renderRoot.querySelectorAll<HTMLCanvasElement>('.paperpick canvas').forEach((c) => { const d = window.devicePixelRatio || 1; c.width = Math.round(c.clientWidth * d) || 240; c.height = Math.round(c.clientHeight * d) || 180; drawPaper(c.getContext('2d')!, c.width, c.height, c.dataset.paper!); });
  }
  private _previewed = false;
  disconnectedCallback(): void {
    // (batch 21) leaving Doodle: a mark still under a finger ends here, and Watch it gives way to the whole drawing, so what comes back is the drawing
    if (this._cur) this._up(); this._last = null;
    if (this._replay) this._stopWatch();
    super.disconnectedCallback(); this._ro?.disconnect(); cancelAnimationFrame(this._replayRaf); window.removeEventListener('keydown', this._esc, true);
    // the base (part of the drawing) and the newest kept picture stay; the rest of the cache goes (the card keeps this easel: batch 21)
    const newest = Math.max(-1, ...this._snaps.keys()); for (const k of [...this._snaps.keys()]) if (k !== newest) this._drop(k);
    clearTimeout(this._bakeT); this._bakeT = undefined; } // (batch 21) a bake cut short is asked for again on return

  /**
   * (0.38.81) Undo keeps the picture. Marks that leave the list of the last 400 are baked into the base, the paint layer alone
   * with its see-through (never the paper), which the redraw paints first. The base is part of the drawing: it goes only when the
   * drawing ends (Stick it up, or a reload), never on Clear (an undoable mark) and never on leaving Doodle. The pictures kept every
   * 25 marks are a cache, so an Undo replays 25 marks at most; they may go at any time. 16 kept pictures at most, both kinds together.
   */
  private _gone = 0;
  private _base: HTMLCanvasElement | null = null;
  /** the paint layer as it stood after that many marks (counted from the drawing's start) */
  private _snaps = new Map<number, HTMLCanvasElement>();
  /** how many pictures are kept (the base and the cache) */
  get _kept(): number { return (this._base ? 1 : 0) + this._snaps.size; }
  /** A copy of a canvas, at least as large as it (the kept pictures keep the largest size the paper has had, so nothing is cropped). */
  private _copy(src: HTMLCanvasElement, w = src.width, h = src.height): HTMLCanvasElement {
    const k = document.createElement('canvas'); k.width = Math.max(w, src.width); k.height = Math.max(h, src.height);
    const x = k.getContext('2d'); if (!x) throw new Error('no room for a kept picture'); x.drawImage(src, 0, 0); return k;
  }
  /** Let a kept picture go at once (a browser is slow to free a canvas it still thinks is sized). */
  private _free(c: HTMLCanvasElement | null | undefined): void { if (c) { c.width = 0; c.height = 0; } }
  private _drop(k: number): void { this._free(this._snaps.get(k)); this._snaps.delete(k); }
  /** Replay marks onto another canvas (the base), as if it were the paper's paint layer; the mirror's middle stays the paper's. */
  private _onto(target: HTMLCanvasElement, f: () => void): void {
    const keep = [this._canvas, this._ctx, this._hue] as const, ctx = target.getContext('2d');
    if (!ctx) throw new Error('no room for the base');
    this._mid = [this._canvas!.width, this._canvas!.height];
    this._canvas = target; this._ctx = ctx;
    try { f(); } finally { [this._canvas, this._ctx, this._hue] = keep; this._mid = null; }
  }
  /** the paper's size while marks are replayed onto the base */
  private _mid: [number, number] | null = null;
  private _bakeT?: number;
  /** After a mark is finished: keep a picture every 25 marks, and bake what has left the list of 400 when the panel is idle. */
  private _settle(): void {
    this._markAt = Date.now();
    const n = this._gone + this._strokes.length, last = Math.max(this._gone, ...this._snaps.keys());
    // never while Watch it replays the paper (it is not the drawing then), and never mid-mark (a mark finished is what is kept)
    if (!this._replay && !this._cur && n - last >= SNAP_EVERY) { try { this._snaps.set(n, this._copy(this._canvas!)); } catch { /* no room: Undo replays further */ } }
    while (this._kept > KEPT_MAX && this._snaps.size) this._drop(Math.min(...this._snaps.keys()));
    if (this._strokes.length > KEEP && this._bakeT === undefined) this._bakeT = window.setTimeout(() => { this._bakeT = undefined; this._bake(); }, 60);
  }
  /** Bake the marks over 400 into the base, oldest first; the list is cut only once the base holds them. */
  private _bake(): void {
    const over = this._strokes.length - KEEP; if (over <= 0 || !this._canvas) return;
    const out = this._strokes.slice(0, over), to = this._gone + over, snap = this._snaps.get(to);
    try {
      if (snap) { this._snaps.delete(to); this._free(this._base); this._base = snap; }
      else {
        let b = this._base;
        const fresh = (): HTMLCanvasElement => Object.assign(document.createElement('canvas'), { width: this._canvas!.width, height: this._canvas!.height });
        if (b && out.some((st) => st)) b = this._copy(b); // the old base stays whole until the new one is done
        for (const st of out) {
          if (!st) { if (b !== this._base) this._free(b); b = null; continue; } // a Clear that can no longer be undone
          b ??= fresh(); const t = b; this._onto(t, () => this._replayOne(st));
        }
        if (b !== this._base) this._free(this._base);
        this._base = b;
      }
    } catch {
      // no room left for the base: let the cache go and leave the list as it is (Undo replays it all, as before this change)
      for (const k of [...this._snaps.keys()]) this._drop(k);
      return;
    }
    this._strokes.splice(0, over); this._gone = to;
    for (const k of [...this._snaps.keys()]) if (k < to) this._drop(k);
    while (this._kept > KEPT_MAX && this._snaps.size) this._drop(Math.min(...this._snaps.keys()));
  }
  /** The drawing ends (Stick it up): its base and kept pictures go with it. */
  private _end(): void { this._carried = false; clearTimeout(this._bakeT); this._bakeT = undefined; this._strokes = []; this._gone = 0; this._free(this._base); this._base = null; for (const k of [...this._snaps.keys()]) this._drop(k); }

  /** There is a drawing on the paper (Clear is a mark Undo takes back, so it counts; so does a colouring page chosen): it ends only at Stick it up. */
  private _drawing(): boolean { return this._strokes.length > 0 || !!this._base || !!this._picture; }
  /** (batch 54, R-091) the paper's pixels for each CSS pixel: the device's ratio times the page's zoom. The card is drawn zoomed up at the
      wall (`--z`), and a paper sized from its unzoomed box was drawn at 74 % of the screen's pixels. Pen widths, stamps and the colouring
      lines use the same number, so everything is the size on screen it was, only sharper */
  private _k(): number { const z = parseFloat(getComputedStyle(this).getPropertyValue('--z')); return (window.devicePixelRatio || 1) * (z > 0 ? z : 1); }
  private _fit(wrap: HTMLElement): void {
    const c = this._canvas!, dpr = this._k(), w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    // (batch 21, R-087) a drawing carried back from another visit keeps its own paper: in a room of another shape (the other layout) it is
    // shown whole, scaled to fit and centred, never stretched or cut; strokes, Undo and the pot stay in the canvas's own pixels. On the
    // page it was begun on, the paper follows the room as before
    if (c.width && this._carried && this._drawing()) { this._place(w, h); return; }
    if (c.width === Math.round(w * dpr) && c.height === Math.round(h * dpr)) { this._place(w, h); return; }
    const old = c.width ? this._ctx!.getImageData(0, 0, c.width, c.height) : null;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    if (old) this._ctx!.putImageData(old, 0, 0);
    // the kept pictures grow with the paper (from the top left, as the paint layer does) and never shrink, so a turn and back crops nothing
    try {
      if (this._base && (this._base.width < c.width || this._base.height < c.height)) { const b = this._base; this._base = this._copy(b, c.width, c.height); this._free(b); }
      for (const [k, s] of this._snaps) if (s.width < c.width || s.height < c.height) { this._snaps.set(k, this._copy(s, c.width, c.height)); this._free(s); }
    } catch { for (const k of [...this._snaps.keys()]) this._drop(k); }
    for (const l of [this._lines, this._bg]) if (l) { l.width = c.width; l.height = c.height; }
    this._place(w, h);
    this._drawBg(); this._drawLines();
  }
  /** The paper's three layers, at the canvas's own shape, as large as the room allows and centred in it. */
  private _place(w: number, h: number): void {
    const c = this._canvas!, dpr = this._k(), cw = c.width / dpr, ch = c.height / dpr, k = Math.min(w / cw, h / ch);
    const sw = cw * k, sh = ch * k, at = { width: `${sw}px`, height: `${sh}px`, left: `${(w - sw) / 2}px`, top: `${(h - sh) / 2}px` };
    for (const l of [c, this._lines, this._bg]) if (l) Object.assign(l.style, at);
  }
  /** The drawing has ended: the paper takes the room it is given again. */
  private _refit(): void { const wrap = this.renderRoot.querySelector<HTMLElement>('.pad'); if (wrap && this._canvas) this._fit(wrap); }
  private _drawBg(): void { const b = this._bg; if (b?.width) drawPaper(b.getContext('2d')!, b.width, b.height, this._paper); }
  /** The colouring-in picture's outline, centred on its own layer above the paint (so colouring never covers the lines). */
  private _drawLines(): void {
    const l = this._lines; if (!l) return;
    const x = l.getContext('2d')!; x.clearRect(0, 0, l.width, l.height);
    const pic = COLOURING.find((c) => c.id === this._picture); if (!pic) return;
    const dpr = this._k(), k = Math.min(l.width / 400, l.height / 300) * 0.92;
    x.save(); x.translate((l.width - 400 * k) / 2, (l.height - 300 * k) / 2); x.scale(k, k);
    x.lineWidth = (6 * dpr) / k; x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = this._dark ? '#f4f1e8' : '#1d1d1f';
    for (const d of pic.paths) x.stroke(new Path2D(d));
    x.restore();
  }
  /** Each pen's button: a scrap of the paper with a wave drawn by that pen, in the chosen colour. */
  private _drawPens(): void {
    const base = paperOf(this._paper)[3];
    this.renderRoot.querySelectorAll<HTMLCanvasElement>('.pen canvas').forEach((c) => {
      const d = window.devicePixelRatio || 1, W = Math.round(44 * d), H = W; if (c.width !== W) { c.width = W; c.height = H; }
      const x = c.getContext('2d')!; x.clearRect(0, 0, W, H); x.fillStyle = base; x.fillRect(0, 0, W, H);
      const pen = c.dataset.pen as PenId, st: Stroke = { pen, ink: this._ink, size: pen === 'spray' || pen === 'bubbles' || pen === 'confetti' ? 4 : pen === 'paint' ? 8 : pen === 'dots' ? 3 : 5, erase: false, hue: pen === 'glow' ? 0 : 120, seed: 3, pts: [] };
      let px = 7 * d, py = 22 * d;
      for (let n = 1; n <= 24; n++) {
        const nx = n === 1 ? px : (7 + (n - 1) * 1.3) * d, ny = n === 1 ? py : (22 + Math.sin((n - 1) / 3.6) * 9) * d;
        paintSeg(x, st, px, py, nx, ny, 0.5, n, ticks(st, px, py, nx, ny, n, d), d); px = nx; py = ny;
      }
    });
  }

  private _pt(e: PointerEvent): { x: number; y: number } {
    const c = this._canvas!, r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
  }
  /** Where one point lands on the paper for each copy: itself, its mirror, or the kaleidoscope's twelve. */
  private _maps(st: Stroke): ((x: number, y: number) => [number, number])[] {
    const m = modeOf(st.mirror), W = this._mid?.[0] ?? this._canvas!.width, H = this._mid?.[1] ?? this._canvas!.height;
    if (m === 1) return [(x, y) => [x, y], (x, y) => [W - x, y]];
    if (m === 2) {
      const cx = W / 2, cy = H / 2, out: ((x: number, y: number) => [number, number])[] = [];
      for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
        for (const f of [1, -1]) out.push((x, y) => { const dx = (x - cx) * f, dy = y - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; }); }
      return out;
    }
    return [(x, y) => [x, y]];
  }
  private _down(e: PointerEvent): void {
    if (this._replay) return;
    this._canvas!.setPointerCapture(e.pointerId);
    this._last = this._pt(e);
    if (this._fill) {
      const st: Stroke = { ink: potInk(this._pen, this._ink, this._glowN++), size: 0, erase: false, hue: 0, pts: [[this._last.x, this._last.y, 0, 0, 0]], fill: true, mirror: modeOf(this._mirror) };
      if (this._drawFill(st)) { this._strokes.push(st); this._blank = false; sfx('stamp'); this._settle(); }
      this._last = null; return;
    }
    if (this._stamp) {
      const st: Stroke = { ink: '', size: this._size, erase: false, hue: 0, pts: [[this._last.x, this._last.y, 0, 0, 0]], stamp: this._stamp, mirror: modeOf(this._mirror) };
      this._strokes.push(st); this._drawStamp(st); this._blank = false; this._last = null; sfx('stamp'); this._settle(); return;
    }
    this._cur = { pen: this._pen, ink: this._ink, size: this._size, erase: this._erase, hue: this._pen === 'glow' ? this._glowN++ : this._hue, seed: Math.floor(Math.random() * 9973), pts: [], mirror: modeOf(this._mirror) };
    this._strokes.push(this._cur);
    this._seg(this._cur, this._last, this._last, e.pressure);
    this._blank = false;
    if (this._erase) { sfx('rub'); this._rubAt = Date.now(); }
  }
  private _move(e: PointerEvent): void {
    if (!this._last || !this._cur) return;
    // the eraser ticks now and then while it rubs (a tick for a movement, never a loop)
    if (this._cur.erase && Date.now() - this._rubAt > 240) { sfx('rub'); this._rubAt = Date.now(); }
    const evs = (e as any).getCoalescedEvents?.() as PointerEvent[] | undefined;
    for (const ev of evs?.length ? evs : [e]) { const p = this._pt(ev); this._seg(this._cur, this._last!, p, ev.pressure); this._last = p; }
  }
  private _up(): void { const done = !!this._cur; this._last = null; this._cur = null; if (done) this._settle(); }

  /** Draw one segment and record it, so undo can replay strokes instead of keeping bitmaps. */
  private _seg(st: Stroke, a: { x: number; y: number }, b: { x: number; y: number }, pressure: number): void {
    st.pts.push([a.x, a.y, b.x, b.y, pressure]);
    this._draw(st, a.x, a.y, b.x, b.y, pressure, st.pts.length);
  }
  /** One piece of a stroke, in every copy (the marks a spaced pen makes are worked out once, so the copies match). */
  private _draw(st: Stroke, ax: number, ay: number, bx: number, by: number, pressure: number, n: number): void {
    const dpr = this._k(), marks = ticks(st, ax, ay, bx, by, n, dpr);
    // a stroke from 0.38.50 or before: the magic pens were kept as its ink
    if (!st.pen && (st.ink === 'rainbow' || st.ink === 'glow' || st.ink === 'sparkle')) st.pen = st.ink;
    for (const f of this._maps(st)) { const [x0, y0] = f(ax, ay), [x1, y1] = f(bx, by); const h = paintSeg(this._ctx!, st, x0, y0, x1, y1, pressure, n, marks, dpr); if (h !== undefined) this._hue = h; }
  }
  /**
   * The paint pot: fills the area under the finger, up to a line of another colour or the colouring-in picture's outline.
   * A scanline flood fill on the paint layer, with the outline layer as walls, then one pixel more so no pale rim is left
   * against a soft edge. False when the tap landed on a line (nothing to fill).
   */
  private _drawFill(st: Stroke): boolean {
    let ok = false;
    for (const f of this._maps(st)) { const [x, y] = f(st.pts[0][0], st.pts[0][1]); if (this._fillAt(st.ink, x, y)) ok = true; }
    return ok;
  }
  private _fillAt(ink: string, fx: number, fy: number): boolean {
    const c = this._canvas!, ctx = this._ctx!, W = c.width, H = c.height;
    const x0 = Math.round(fx), y0 = Math.round(fy); if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return false;
    const img = ctx.getImageData(0, 0, W, H), d = img.data;
    const wall = this._lines && this._picture ? this._lines.getContext('2d')!.getImageData(0, 0, W, H).data : null;
    const at = (x0 + y0 * W) * 4;
    if (wall && wall[at + 3] > 90) return false;
    const [tr, tg, tb, ta] = [d[at], d[at + 1], d[at + 2], d[at + 3]];
    const [fr, fg, fb] = hexRgb(ink);
    if (ta > 200 && Math.abs(tr - fr) + Math.abs(tg - fg) + Math.abs(tb - fb) < 12) return false;
    const same = (i: number): boolean => {
      if (wall && wall[i + 3] > 90) return false;
      const a = d[i + 3];
      if (ta < 40) return a < 70;
      return a > 150 && Math.abs(d[i] - tr) + Math.abs(d[i + 1] - tg) + Math.abs(d[i + 2] - tb) < 90;
    };
    const mask = new Uint8Array(W * H), stack = [x0, y0];
    while (stack.length) {
      const y = stack.pop()!, x = stack.pop()!; let l = x;
      while (l >= 0 && !mask[l + y * W] && same((l + y * W) * 4)) l--;
      l++; let up = false, dn = false;
      for (let i = l; i < W; i++) {
        const k = i + y * W; if (mask[k] || !same(k * 4)) break;
        mask[k] = 1;
        if (y > 0) { const u = k - W; const s2 = !mask[u] && same(u * 4); if (s2 && !up) { stack.push(i, y - 1); up = true; } else if (!s2) up = false; }
        if (y < H - 1) { const v = k + W; const s3 = !mask[v] && same(v * 4); if (s3 && !dn) { stack.push(i, y + 1); dn = true; } else if (!s3) dn = false; }
      }
    }
    const fill = (k: number): void => { const i = k * 4; d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = 255; };
    for (let k = 0; k < mask.length; k++) {
      if (!mask[k]) continue; fill(k);
      // one pixel more each way, but never over the outline
      for (const q of [k - 1, k + 1, k - W, k + W]) if (q >= 0 && q < mask.length && !mask[q] && !(wall && wall[q * 4 + 3] > 90)) fill(q);
    }
    ctx.putImageData(img, 0, 0);
    return true;
  }
  private _drawStamp(st: Stroke): void {
    const ctx = this._ctx!, dpr = this._k();
    ctx.save(); ctx.globalCompositeOperation = 'source-over';
    ctx.font = `${(30 + st.size * 3) * dpr}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of this._maps(st)) { const [x, y] = f(st.pts[0][0], st.pts[0][1]); if (st.stamp === 'clarinet') drawClarinet(ctx, x, y, (38 + st.size * 3.6) * dpr); else ctx.fillText(st.stamp!, x, y); }
    ctx.restore();
  }
  /** The paint layer again from the newest kept picture (or the base, or blank after a Clear), then the marks since. */
  private _redraw(): void {
    const c = this._canvas!, ctx = this._ctx!, n = this._gone + this._strokes.length;
    ctx.clearRect(0, 0, c.width, c.height);
    const cut = this._strokes.lastIndexOf(null);
    let from = cut >= 0 ? this._gone + cut + 1 : this._gone, pic = cut >= 0 ? null : this._base;
    const best = Math.max(-1, ...[...this._snaps.keys()].filter((k) => k >= from && k <= n));
    if (best >= 0) { from = best; pic = this._snaps.get(best)!; }
    if (pic) ctx.drawImage(pic, 0, 0);
    for (let i = from - this._gone; i < this._strokes.length; i++) { const st = this._strokes[i]; if (st) this._replayOne(st); }
    this._blank = cut >= 0 ? cut === this._strokes.length - 1 : !this._base && !this._strokes.length;
  }

  private _replayOne(st: Stroke): void { if (st.fill) this._drawFill(st); else if (st.stamp) this._drawStamp(st); else st.pts.forEach((q, i) => this._draw(st, q[0], q[1], q[2], q[3], q[4], i + 1)); }
  /** Watch it: the drawing again from a blank page, stroke by stroke, in about four seconds (a long drawing a little faster). */
  private _watch(): void {
    if (this._replay) { this._stopWatch(); return; }
    this._cur = null; this._last = null; // a mark still under a finger ends here
    const cut = this._strokes.lastIndexOf(null), list = this._strokes.slice(cut + 1).filter((x): x is Stroke => !!x);
    // what has left Undo's list is shown at once, then the marks since are drawn again
    const base = cut >= 0 ? null : this._base;
    if (!list.length && !base) { this._say('Draw something first!'); return; }
    const steps: (() => void)[] = [];
    for (const st of list) { if (st.fill || st.stamp) steps.push(() => this._replayOne(st)); else st.pts.forEach((q, i) => steps.push(() => this._draw(st, q[0], q[1], q[2], q[3], q[4], i + 1))); }
    const per = Math.max(1, Math.ceil(steps.length / 240)); let i = 0;
    this._replay = true; this._ctx!.clearRect(0, 0, this._canvas!.width, this._canvas!.height);
    if (base) this._ctx!.drawImage(base, 0, 0);
    const tick = (): void => {
      for (let k = 0; k < per && i < steps.length; k++) steps[i++]();
      if (i < steps.length) this._replayRaf = requestAnimationFrame(tick); else { this._replay = false; sfx('done'); }
    };
    this._replayRaf = requestAnimationFrame(tick);
  }
  private _stopWatch(): void { cancelAnimationFrame(this._replayRaf); this._replay = false; this._redraw(); }
  private _choosePage(id: string): void {
    this._pickPage = false;
    if (id === this._picture) return;
    this._clear(); this._picture = id; this._drawLines(); this._markAt = Date.now();
    if (id) { this._fill = true; this._erase = false; this._stamp = ''; if (this._ink === BLACK || this._ink === WHITE) this._ink = COLOURS[3][0]; this._say('Tap inside a shape to colour it in.'); }
  }
  /** A new paper keeps the drawing; black chalk turns white on a dark one, and white back to black on a light one. */
  private _choosePaper(id: PaperId): void {
    this._pickPaper = false; if (id === this._paper) return;
    this._paper = id; const dark = paperOf(id)[2];
    if (dark && this._ink === BLACK) this._ink = WHITE; else if (!dark && this._ink === WHITE) this._ink = BLACK;
    sfx('on');
  }
  private _pickStamp(st: string): void {
    this._stamp = this._stamp === st && !this._stampTray ? '' : st; this._erase = false; this._fill = false; this._stampTray = false;
    if (this._stamp && !this._recent.includes(st)) { this._recent = [st, ...this._recent].slice(0, 7); try { localStorage.setItem(RECENT_KEY, JSON.stringify(this._recent)); } catch { /* */ } }
  }
  private _cycleMirror(): void {
    const m = (modeOf(this._mirror) + 1) % 3; this._mirror = m;
    sfx(m ? 'on' : 'off'); this._say(m === 1 ? 'Mirror: draw on one side.' : m === 2 ? 'Kaleidoscope! Draw anywhere.' : 'Mirror off.');
  }

  private _rubAt = 0;
  private _undoOne(): void {
    if (this._replay) this._stopWatch();
    this._cur = null; this._last = null; // a mark still under a finger ends here, so it is not drawn on after it is undone
    if (this._strokes.length) sfx('undo');
    this._strokes.pop();
    const n = this._gone + this._strokes.length; for (const k of [...this._snaps.keys()]) if (k > n) this._drop(k);
    this._redraw();
  }
  private _clear(): void {
    if (this._replay) { cancelAnimationFrame(this._replayRaf); this._replay = false; }
    this._cur = null; this._last = null; // a mark still under a finger ends here
    if (!this._blank) this._strokes.push(null);
    this._ctx!.clearRect(0, 0, this._canvas!.width, this._canvas!.height);
    this._blank = true;
  }

  /** Flatten the paper, the drawing and any colouring-in outline, and return a PNG blob. */
  private _png(): Promise<Blob | null> {
    const c = this._canvas!, out = document.createElement('canvas');
    const scale = Math.min(1, 1600 / c.width);
    out.width = Math.round(c.width * scale); out.height = Math.round(c.height * scale);
    const x = out.getContext('2d')!;
    if (this._bg?.width) x.drawImage(this._bg, 0, 0, out.width, out.height); else { x.fillStyle = paperOf(this._paper)[3]; x.fillRect(0, 0, out.width, out.height); }
    x.drawImage(c, 0, 0, out.width, out.height);
    if (this._lines && this._picture) x.drawImage(this._lines, 0, 0, out.width, out.height);
    return new Promise((r) => out.toBlob(r, 'image/png'));
  }
  private async _toFridge(asked = false): Promise<void> {
    if (this._blank) { this._say('Draw something first!'); return; }
    // no artist chosen: ask, faces first, so the picture carries a name (it can still go up without one)
    if (!asked && !this._artist && this.artists.length) { this._askWho = true; return; }
    this._askWho = false;
    const blob = await this._png();
    if (!blob) return;
    const d = new Date(), stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;
    this._stick = true; setTimeout(() => { this._stick = false; }, 900);
    let shared = false;
    if (this.hass?.fetchWithAuth) {
      try {
        const fd = new FormData();
        fd.append('media_content_id', ROOT);
        fd.append('file', new File([blob], `doodle-${stamp}${this._artist ? `-${this._artist.toLowerCase()}` : ''}.png`, { type: 'image/png' }));
        const r = await this.hass.fetchWithAuth('/api/media_source/local_source/upload', { method: 'POST', body: fd });
        shared = r.ok;
      } catch { shared = false; }
    }
    if (!shared) {
      const url = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsDataURL(blob); });
      try {
        const list: Pic[] = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]');
        list.unshift({ title: `doodle-${stamp}${this._artist ? `-${this._artist.toLowerCase()}` : ''}`, url });
        localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(0, 8)));
      } catch { sfx('error'); this._fail('full'); return; }
    }
    sfx('stick'); this._say(shared ? 'Stuck on the fridge!' : 'Stuck on this panel’s fridge.');
    this._clear(); this._end(); this._picture = ''; this._artist = ''; this._refit(); this._drawLines();
    this._loadFridge();
  }

  /** Taking drawings down is a parent's job: the PIN first, then each drawing shows a cross, and there is one button for the lot. */
  private _tidyStart(): void {
    if (this._tidy) { this._tidy = false; return; }
    if (this.pin) this._askPin = true; else this._tidy = true;
  }
  private async _takeDown(list: Pic[]): Promise<void> {
    let failed = 0;
    for (const p of list) {
      if (p.id) {
        try { await this.hass!.callWS({ type: 'media_source/local_source/remove', media_content_id: p.id }); } catch { failed++; }
      } else {
        try { const keep = (JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as Pic[]).filter((x) => x.title !== p.title); localStorage.setItem(LOCAL_KEY, JSON.stringify(keep)); } catch { failed++; }
      }
    }
    await this._loadFridge();
    if (!this._pics.length) this._tidy = false;
    if (failed) this._fail('down'); else this._say(list.length > 1 ? 'The fridge is clear.' : 'Taken down.');
  }

  private async _loadFridge(): Promise<void> {
    let pics: Pic[] = [];
    try { pics = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]'); } catch { /* */ }
    if (this.hass) {
      try {
        const r = await this.hass.callWS<{ children: { title: string; media_content_id: string }[] }>({ type: 'media_source/browse_media', media_content_id: ROOT });
        const mine = r.children.filter((c) => /^doodle-/.test(c.title)).sort((a, b) => b.title.localeCompare(a.title)).slice(0, 12);
        const res = await Promise.all(mine.map(async (c) => {
          try { const u = await this.hass!.callWS<{ url: string }>({ type: 'media_source/resolve_media', media_content_id: c.media_content_id }); return { title: c.title, url: u.url, id: c.media_content_id }; } catch { return null; }
        }));
        pics = [...res.filter((x): x is { title: string; url: string; id: string } => !!x), ...pics].sort((a, b) => b.title.localeCompare(a.title));
      } catch { /* local media not available */ }
    }
    this._pics = pics;
  }

  /** The child's own avatar head (as the dock draws it), or their initial when there is no look to draw. */
  private _face(name: string): TemplateResult {
    const k = this.kids.find((x) => x.name === name);
    if (!k) return html`<span class="avatar" style="background:var(--p-family)">${name[0]}</span>`;
    const raw = this.hass?.states[kidEntities(k).avatar]?.state, look = raw || k.look ? decodeLook(raw, k.look ? decodeLook(k.look) : {}) : null;
    return html`<span class="avatar" aria-hidden="true" style="background:${slotVar(k.colour)}">${look ? renderAvatar(look, { size: 56, crop: 'head', still: true, label: k.name, age: k.age, ring: slotVar(k.colour) }) : k.name[0]}</span>`;
  }

  render(): TemplateResult {
    const [msg, msgOut] = linger(this, 'msg', this._msg);
    const m = modeOf(this._mirror), [, paperName, dark, base] = paperOf(this._paper), drawing = !this._erase && !this._stamp;
    const stampFace = (st: string, px = 26): TemplateResult | string => (st === 'clarinet' ? clarinetSvg(px + 4) : st);
    const nameOf = (st: string): string => STAMPS.find((s) => s[0] === st)?.[1] ?? 'Stamp';
    return html`
      <section class="glass brushes" data-fits aria-label="Pens, stamps and sizes">
        <span class="lab">Pens</span>
        <div class="grp" role="group" aria-label="Pens">${PENS.map(([id, name]) => html`<button class="pen tap" aria-label=${name} aria-pressed=${String(drawing && !this._fill && this._pen === id)} @click=${() => { this._pen = id; this._erase = false; this._stamp = ''; this._fill = false; }}><canvas data-pen=${id} aria-hidden="true"></canvas></button>`)}</div>
        <span class="lab">Stamps</span>
        <div class="grp" role="group" aria-label="Stamps">${this._recent.map((st) => html`<button class="size stampbtn tap" aria-label="${nameOf(st)} stamp" aria-pressed=${String(this._stamp === st)} @click=${() => this._pickStamp(st)}>${stampFace(st)}</button>`)}
          <button class="size tap more" aria-label="All the stamps" @click=${() => { this._stampTray = true; }}>${moreIcon}</button></div>
        <span class="lab">${this._stamp ? 'Stamp size' : this._erase ? 'Eraser size' : 'Size'}</span>
        <div class="grp" role="group" aria-label="Sizes">${SIZES.map((s, n) => { const st = this._stamp, d = [4, 10, 18, 28][n], name = SIZE_NAMES[n] ?? String(s);
          return html`<button class="size tap" aria-label=${st ? `Stamp size: ${name}` : this._erase ? `Eraser size: ${name}` : `Brush ${s}`} ?disabled=${this._fill} aria-pressed=${String(this._size === s)} @click=${() => { this._size = s; }}>${st ? html`<span class="sz" style="font-size:${14 + n * 7}px" aria-hidden="true">${st === 'clarinet' ? clarinetSvg(16 + n * 9) : st}</span>` : this._erase ? html`<i class="rub" style="width:${8 + n * 7}px;height:${8 + n * 7}px"></i>` : html`<i style="width:${d}px;height:${d}px"></i>`}</button>`; })}
          <button class="size tap" aria-label="Eraser" aria-pressed=${String(this._erase)} @click=${() => { this._erase = !this._erase; if (this._erase) { this._stamp = ''; this._fill = false; } }}>${eraserIcon}</button>
          <button class="size tap" aria-label="Paint pot: tap a shape to fill it" aria-pressed=${String(this._fill)} @click=${() => { this._fill = !this._fill; if (this._fill) { this._stamp = ''; this._erase = false; } }}>${potIcon}</button></div>
      </section>
      <section class="glass easel ${this._stick ? 'stick' : ''}">
        <div class="colours" role="group" aria-label="Colours">${COLOURS.map(([c, name]) => html`<button class="ink tap" style="background:${c}" aria-label=${name} aria-pressed=${String(!this._erase && this._ink === c)} @click=${() => { /* (batch 54, R-091) a colour tapped with a stamp in hand keeps the stamp: the colour is the pens' next one */ this._ink = c; this._erase = false; if (!PENS.find((p) => p[0] === this._pen)![2]) this._pen = 'marker'; }}></button>`)}</div>
        <div class="pad ${dark ? 'dark' : ''} ${this._paper !== 'paper' && this._paper !== 'chalk' ? 'busy' : ''}" style="background:${base}">
          <canvas class="bg" aria-hidden="true"></canvas>
          <canvas class="paint ${this._fill ? 'pot' : ''}" aria-label="Drawing paper: ${paperName}" @pointerdown=${this._down} @pointermove=${this._move} @pointerup=${this._up} @pointercancel=${this._up} @pointerleave=${this._up}></canvas>
          <canvas class="lines" aria-hidden="true"></canvas>
          ${m === 1 ? html`<i class="mline" aria-hidden="true"></i>` : m === 2 ? [0, 30, 60, 90, 120, 150].map((a) => html`<i class="kline" aria-hidden="true" style="transform:rotate(${a}deg) translateX(-50%)"></i>`) : nothing}
          ${this._blank && !this._picture ? html`<div class="hint">${m === 2 ? 'Draw anywhere: it spins round six times' : 'Draw something brilliant'}</div>` : nothing}
          ${this._replay ? html`<div class="watching" aria-live="polite">Watch it…</div>` : nothing}
          ${msg ? html`<div class="toast" role="status" ?data-closing=${msgOut} @click=${() => { this._say(''); toastShut(this.renderRoot); }}>${msg}</div>` : nothing}
        </div>
        <div class="acts">
          <button class="pill tap tool" @click=${() => this._undoOne()}>${icon('left', 20)}Undo</button>
          <button class="pill tap tool" @click=${() => this._clear()}>${icon('close', 20)}Clear</button>
          <button class="pill tap tool" aria-label="Choose the paper" @click=${() => { this._pickPaper = true; }}>${paperIcon}Paper</button>
          <button class="pill tap tool" aria-pressed=${String(m > 0)} aria-label=${m === 2 ? 'Kaleidoscope: draw once, it spins round six times' : 'Mirror: draw on one side, it appears on both'} @click=${() => this._cycleMirror()}>${m === 2 ? kaleidoIcon : mirrorIcon}${m === 2 ? 'Kaleido' : 'Mirror'}</button>
          <button class="pill tap tool" aria-label="Colour in a picture" @click=${() => { this._pickPage = true; }}>${pageIcon}Colour in</button>
          <button class="pill tap tool" aria-pressed=${String(this._replay)} aria-label=${this._replay ? 'Stop watching' : 'Watch it draw again'} @click=${() => this._watch()}>${playIcon}${this._replay ? 'Stop' : 'Watch it'}</button>
          <div class="sign">
          ${this.artists.length ? html`<div class="artists" role="group" aria-label="Who drew it">${this.artists.map((a) => html`<button class="artist tap" aria-pressed=${String(this._artist === a)} @click=${() => { this._artist = this._artist === a ? '' : a; }}>${this._face(a)}<span>${a}</span></button>`)}</div>` : ''}
          <button class="lead stickup tap" aria-label="Stick it up on the fridge" @click=${() => this._toFridge()}>${magnetIcon}Stick it up</button>
          </div>
        </div>
      </section>
      <section class="glass gallery" aria-label="The fridge">
        <div class="ghead"><span class="label" style="flex:1">The fridge</span>
          ${this._pics.length ? html`<button class="pill tap tidy" aria-pressed=${String(this._tidy)} @click=${() => this._tidyStart()}>${this._tidy ? 'Done' : 'Tidy up'}</button>` : nothing}</div>
        ${this._tidy ? html`<button class="pill tap clearall" @click=${() => this._takeDown(this._pics)}>${icon('close', 16)}Take them all down</button>` : nothing}
        ${this._pics.length ? html`<div class="snaps">${this._pics.map((p) => { const by = /-(\d{6})-([a-z]+)/.exec(p.title)?.[2]; return html`<span class="snapbox"><button class="snap tap" aria-label="View doodle${by ? ` by ${by}` : ''}" style="background-image:url('${p.url}')" @click=${() => { this._view = p.url; }}></button>${by ? html`<span class="by" aria-hidden="true">${by}</span>` : nothing}${this._tidy ? html`<button class="down tap" aria-label="Take this doodle down" @click=${() => this._takeDown([p])}>${icon('close', 18)}</button>` : nothing}</span>`; })}</div>`
          : html`<span class="muted" style="font-size:var(--fs-2);line-height:1.35">Nothing on the fridge yet. Your best doodles go here for everyone to see.</span>`}
      </section>
      ${this._pickPage ? html`<div class="view" @click=${(e: Event) => { if (e.target === e.currentTarget) this._pickPage = false; }}><section class="glass sheet pagebox" role="dialog" aria-modal="true" aria-label="Pick a picture to colour in">
        <h2 class="t-head">Pick a picture to colour in</h2>
        <div class="pages">
          ${COLOURING.map((c) => html`<button class="pagepick tap" aria-pressed=${String(this._picture === c.id)} @click=${() => this._choosePage(c.id)}><svg viewBox="0 0 400 300" aria-hidden="true">${c.paths.map((d) => svg`<path d=${d}></path>`)}</svg><span>${c.name}</span></button>`)}
          <button class="pagepick tap blankpick" aria-pressed=${String(!this._picture)} @click=${() => this._choosePage('')}><span class="blankpaper" aria-hidden="true"></span><span>Blank paper</span></button>
        </div>
        <div style="display:flex;justify-content:center"><button class="pill tap" style="height:52px;padding:0 22px" @click=${() => { this._pickPage = false; }}>Not now</button></div></section></div>` : nothing}
      ${this._pickPaper ? html`<div class="view" @click=${(e: Event) => { if (e.target === e.currentTarget) this._pickPaper = false; }}><section class="glass sheet paperbox" role="dialog" aria-modal="true" aria-label="Pick your paper">
        <h2 class="t-head">Pick your paper</h2><span class="muted" style="font-size:var(--fs-2);margin-top:-8px">Your drawing stays on: only the paper changes.</span>
        <div class="papers">${PAPERS.map(([id, name]) => html`<button class="paperpick tap" aria-pressed=${String(this._paper === id)} @click=${() => this._choosePaper(id)}><canvas data-paper=${id} aria-hidden="true"></canvas><span>${name}</span></button>`)}</div>
        <div style="display:flex;justify-content:center"><button class="pill tap" style="height:52px;padding:0 22px" @click=${() => { this._pickPaper = false; }}>Not now</button></div></section></div>` : nothing}
      ${this._stampTray ? html`<div class="view" @click=${(e: Event) => { if (e.target === e.currentTarget) this._stampTray = false; }}><section class="glass sheet stampbox" role="dialog" aria-modal="true" aria-label="Pick a stamp">
        <h2 class="t-head">Pick a stamp</h2>
        <div class="stamps">${STAMPS.map(([st, name]) => html`<button class="stamppick tap" aria-label=${name} aria-pressed=${String(this._stamp === st)} @click=${() => this._pickStamp(st)}>${stampFace(st, 34)}</button>`)}</div>
        <div style="display:flex;justify-content:center"><button class="pill tap" style="height:52px;padding:0 22px" @click=${() => { this._stampTray = false; }}>Not now</button></div></section></div>` : nothing}
      ${this._askPin ? html`<fh-pin .pin=${String(this.pin)} @ok=${() => { this._askPin = false; this._tidy = true; }} @cancel=${() => { this._askPin = false; }}></fh-pin>` : nothing}
      ${this._askWho ? html`<div class="view" @click=${(e: Event) => { if (e.target === e.currentTarget) this._askWho = false; }}><section class="glass sheet whobox" role="dialog" aria-modal="true" aria-label="Who drew it?">
        <h2 class="t-head">Who drew it?</h2>
        <div class="whofaces">${this.artists.map((a) => html`<button class="artist tap" @click=${() => { this._artist = a; void this._toFridge(true); }}>${this._face(a)}<span>${a}</span></button>`)}</div>
        <div style="display:flex;gap:10px;justify-content:center"><button class="pill tap" style="height:52px;padding:0 20px" @click=${() => { this._askWho = false; }}>Not yet</button><button class="pill tap" style="height:52px;padding:0 20px" @click=${() => void this._toFridge(true)}>No name</button></div></section></div>` : nothing}
      ${this._view ? html`<button class="view" aria-label="Close" @click=${() => { this._view = ''; }}><img src=${this._view} alt="Doodle"></button>` : nothing}`;
  }
}
if (!customElements.get('fh-doodle')) customElements.define('fh-doodle', FhDoodle);
