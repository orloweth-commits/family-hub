import { LitElement, css, html, nothing, svg, type PropertyValues, type TemplateResult } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';
import { bannerScene, floorScene, possum, quokka, roo, sleigh, tune, tuneLength, TUNE_GAIN, renderTune, TUNE_IDS, type FestId, type TuneId } from './partyart';
import { playTune, stopTune } from './sound';
import type { Act, Mode, Stage } from './acts/types';
import { Air } from './fx/air';
import { Lights } from './fx/lights';
import { Fireworks } from './fx/fireworks';
import type * as Season from './acts/all';
import type { SantaNow } from './acts/tracker';
import type { YearNow } from './acts/newyear';

/* ---------------- the animations are a file of their own, fetched only in season (the owner, 31 Dec 2026) ----------------
 * src/acts/ is built as dist/family-hub-acts.js, about a quarter of what a screen used to download all year. This layer is on the page
 * only from 24 December to 1 January, and asks for the file when it comes up. Until the file has come, and if it never comes (the link
 * down, the file missing), there is nothing to play: the day's banner, the words and the fireworks carry on, and the rest of the panel
 * never waited on it. A fetch that fails is tried again every five minutes. */
let season: typeof Season | null = null, seasonTry: Promise<boolean> | null = null, seasonAt = 0;
const SEASON_AGAIN_MS = 300_000;
export const actsReady = (): boolean => !!season;
export const loadActs = (): Promise<boolean> => {
  if (season) return Promise.resolve(true);
  if (seasonTry) return seasonTry;
  if (seasonAt && Date.now() - seasonAt < SEASON_AGAIN_MS) return Promise.resolve(false);
  seasonAt = Date.now();
  const got = import.meta.env.DEV ? import('./acts/all') : import(/* @vite-ignore */ new URL('./family-hub-acts.js', import.meta.url).href) as Promise<typeof Season>;
  seasonTry = got.then((m) => { if (!Array.isArray(m?.ACTS) || !m.TRACKER || !m.NYGLOBE) return false; season = m; actsCame(m); return true; }).catch(() => false).finally(() => { seasonTry = null; });
  return seasonTry;
};
/** Where Santa is, and where the new year has got to: the animations' own reckoning once they have come; before that, a plain answer
 *  (Santa at the Pole, the year not yet rolling), so every line that asks has something true to fall back on. */
export const santaAt = (now: Date): SantaNow => season ? season.santaAt(now) : { phase: 'pole', lon: 0, lat: 90, place: 'the North Pole', line: '', sub: '' };
export const yearAt = (now: Date): YearNow => season ? season.yearAt(now) : { phase: 'before', year: now.getFullYear() + (now.getMonth() === 11 ? 1 : 0), lon: 0, count: 0, total: 0, latest: '', next: '', nextMin: 0, line: '', sub: '' };

/* ------------------------------------------------------------------ *
 * Christmas Eve, Christmas Day, New Year's Eve and New Year's Day (the owner, 24 Dec 2026): "a big celebration on the planner and all over
 * each GUI … animated, add sounds, and really obvious and fun".
 *
 *   festOn(date)      which of the four days it is, or null: everything here is off on every other day
 *   <fh-party>        one layer over every page: fairy lights along the top, snow or confetti falling, the sleigh or a firework going by,
 *                     a small burst under a finger, and the show (the big words, the finale and the tune)
 *   festBanner/Floor  the planner's banner and a festive day's floor in the week
 *
 * It never takes a touch, but for the show, which any touch ends. It lies under every sheet and the PIN pad, and nothing falls while one is
 * open (`hold`): a dose or a setting is read with nothing in front of it. Calm mode and reduced motion keep the lights and the words, still.
 * Obsidian, the parents' evening look, gets the lights, the snow and the fireworks in its own amber and blue, and none of the characters.
 * One canvas at 30 frames a second at rest and 60 while something lively is on, with every piece drawn once beforehand.
 * ------------------------------------------------------------------ */
export type { FestId };
export interface Fest { id: FestId; kind: 'xmas' | 'ny'; title: string; greet: string; emoji: string; /** the day's strip in the week */ strip: string; c1: string; c2: string; ink: string }
const FESTS: Record<string, Fest> = {
  '12-24': { id: 'xeve', kind: 'xmas', title: 'Merry Christmas Eve!', greet: 'Merry Christmas Eve', emoji: '🎅', strip: 'Christmas Eve', c1: '#7db4f0', c2: '#14306b', ink: '#fff' },
  '12-25': { id: 'xmas', kind: 'xmas', title: 'Merry Christmas!', greet: 'Merry Christmas', emoji: '🎄', strip: 'Christmas Day', c1: '#7fd6a4', c2: '#0f5132', ink: '#fff' },
  // (0.39.5, the owner, 24 Dec: "During the Christmas Eve through to the New Years Day period, randomly play … animations relevant to the day")
  '12-26': { id: 'box', kind: 'xmas', title: 'Happy Boxing Day!', greet: 'Happy Boxing Day', emoji: '🏏', strip: 'Boxing Day', c1: '#8fe3a8', c2: '#1b7a3a', ink: '#fff' },
  ...Object.fromEntries([27, 28, 29, 30].map((d) => [`12-${d}`, { id: 'hol', kind: 'xmas', title: 'Happy holidays!', greet: 'Happy holidays', emoji: '🌞', strip: '', c1: '#ffe08a', c2: '#d9731a', ink: '#fff' } as Fest])),
  '12-31': { id: 'nye', kind: 'ny', title: 'Happy New Year’s Eve!', greet: 'Happy New Year’s Eve', emoji: '🎆', strip: 'New Year’s Eve', c1: '#c9a7ff', c2: '#2a1570', ink: '#fff' },
  '1-1': { id: 'nyd', kind: 'ny', title: 'Happy New Year!', greet: 'Happy New Year', emoji: '🎉', strip: 'New Year’s Day', c1: '#ffb3d4', c2: '#5b21b6', ink: '#fff' }
};
export const festOn = (d: Date): Fest | null => FESTS[`${d.getMonth() + 1}-${d.getDate()}`] ?? null;
/** Where Santa is, through Christmas Eve: from this minute of the day */
/** (0.39.13) cracker jokes for the screensaver on Christmas Day and Boxing Day: the question for a minute, then its answer for a minute */
export const CRACKERS: readonly [string, string][] = [
  ['What do snowmen eat for breakfast?', 'Snowflakes!'], ['Where does Santa go swimming?', 'The North Pool!'], ['What do elves learn at school?', 'The elf-abet!'],
  ['Why did the Christmas tree go to the barber?', 'It needed a trim!'], ['What do you call a crab at Christmas?', 'Sandy Claws!'], ['What kind of photos do elves take?', 'Elfies!'],
  ['What do koalas hang on the tree?', 'Eucalyp-tinsel!'], ['Why did the magpie sit on top of the tree?', 'It wanted to be the star!'], ['What do reindeer hang on their tree?', 'Horn-aments!'],
  ['How does Santa keep cool down under?', 'In his board shorts!'], ['What did the pavlova say to the spoon?', 'You crack me up!'], ['What falls at the North Pole and never gets hurt?', 'Snow!'],
  ['Why does Santa have three gardens?', 'So he can ho, ho, ho!'], ['What do you get if you cross a snowman with a shark?', 'Frostbite!'], ['What do sheep say at Christmas?', 'Season’s bleatings!'],
  ['Why was the snowman looking through the carrots?', 'He was picking his nose!'], ['What do you call a kangaroo that pulls a sleigh?', 'A hop-along helper!'], ['What is red and white and falls down the chimney?', 'Santa Klutz!'],
  ['What do you call an elf who sings?', 'A wrapper!'], ['What does a wombat leave under the tree?', 'Square presents!'], ['Why is everyone thirsty at the North Pole?', 'No well, no well!'],
  ['What is a quokka’s favourite carol?', 'Smile-ent Night!'], ['What do you call a frog at Christmas?', 'Mistle-toad!'], ['Who brings presents to baby sharks?', 'Santa Jaws!'],
];
/** the joke for this minute: a new one every two minutes, in a different order each day */
export const crackerAt = (d: Date): string => { const m = Math.floor((d.getHours() * 60 + d.getMinutes()) / 2), j = CRACKERS[(m * 7 + d.getDate() * 5) % CRACKERS.length]!; return (d.getMinutes() % 2 ? `… ${j[1]}` : j[0]); };
export const SANTA: readonly [number, string][] = [
  [0, 'One more sleep!'], [600, 'Santa is checking his list. Twice!'], [720, 'The elves are wrapping the last presents!'], [840, 'The kangaroos are having a big drink before the trip!'], [930, 'Santa is polishing his sunglasses!'],
  [990, 'The sleigh is full. One more sleep!'], [1050, 'Bells are ringing over the sea. Can you hear them?'], [1110, 'Santa has left the North Pole!'], [1170, 'He comes when everyone is asleep. Into bed!'], [1260, 'Shhh… listen for the bells.']
];
/** (0.39.18) the family's own New Year: on New Year's Eve the house counts down to 9 pm (the owner, 31 Dec) */
export const OURS_H = 21;
/** whole seconds to the family's New Year on New Year's Eve (0 from 9 pm on), or -1 on any other day */
export const oursLeft = (d: Date): number => d.getMonth() === 11 && d.getDate() === 31 ? Math.max(0, Math.ceil((new Date(d.getFullYear(), 11, 31, OURS_H).getTime() - d.getTime()) / 1000)) : -1;
/** that wait as a clock: 4:12:07, then 12:07 in the last hour */
export const oursClock = (s: number): string => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), p = (n: number): string => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
/** the same wait in words, for the marks along the way: "2 hours 15 minutes", "10 minutes" */
export const oursWords = (s: number): string => { const m = Math.round(s / 60), h = Math.floor(m / 60), r = m % 60, hs = h ? `${h} ${h === 1 ? 'hour' : 'hours'}` : '', ms = r ? `${r} ${r === 1 ? 'minute' : 'minutes'}` : ''; return [hs, ms].filter(Boolean).join(' '); };
/** the day's big words on the banner and the header's chip: on New Year's Eve the running clock to 9 pm, then the new year */
export const festHead = (f: Fest, now: Date, short = false): string => { if (f.id !== 'nye') return short ? f.greet : f.title; const s = oursLeft(now); return s > 0 ? `New Year in ${oursClock(s)}` : 'Happy New Year!'; };
/** the line under the big words: where Santa is, the hours or the year */
export const festSub = (f: Fest, now: Date): string => {
  if (f.id === 'xeve') { const sa = santaAt(now); if (sa.phase !== 'pole') return sa.line; const m = now.getHours() * 60 + now.getMinutes(); return [...SANTA].reverse().find((x) => m >= x[0])![1]; }
  if (f.id === 'xmas') return now.getHours() < 11 ? 'Santa has been!' : 'The big day is here!';
  if (f.id === 'box') return now.getHours() < 11 ? 'Leftovers for breakfast?' : 'Howzat! Time for backyard cricket.';
  if (f.id === 'hol') { const n = 32 - now.getDate(); return `${n} sleeps until the New Year!`; }
  if (f.id === 'nyd') return `Hello, ${now.getFullYear()}!`;
  const mins = Math.ceil((new Date(now.getFullYear() + 1, 0, 1).getTime() - now.getTime()) / 60_000), h = Math.floor(mins / 60), y = now.getFullYear() + 1;
  // (0.39.18) until 9 pm the banner is the family's countdown; for the half hour after it, their new year
  const ours = oursLeft(now); if (ours > 0) { if (ours <= 600) return 'Nearly there. Everyone to the screen!'; const ya = yearAt(now); return ya.phase === 'rolling' ? ya.line /* where the new year has got to, as before */ : 'Our countdown ends at 9:00 pm. Get ready!'; }
  if (ours === 0 && now.getHours() === OURS_H && now.getMinutes() < 30) return `${y} has begun at our house!`;
  // (0.39.14) once the new year has begun somewhere, the banner says where it has got to, until the last hour and a half here
  if (mins > 90) { const ya = yearAt(now); if (ya.phase === 'rolling') return ya.line; }
  return mins <= 90 ? `${mins} ${mins === 1 ? 'minute' : 'minutes'} to ${y}!` : `${mins % 60 >= 30 ? h + 1 : h} hours to ${y}!`;
};
/** The night Santa comes, from the dark of Christmas Eve to 5 am: over the night's dimmed picture, a slow, faint snow and now and then a sleigh far off */
export const santaNight = (d: Date): boolean => d.getMonth() === 11 && ((d.getDate() === 24 && d.getHours() >= 18) || (d.getDate() === 25 && d.getHours() < 5));
/** New Year's Eve from 11 pm to half past midnight: the one time the layer shows over the night's dimmed picture */
export const nearMidnight = (d: Date): boolean => (d.getMonth() === 11 && d.getDate() === 31 && (d.getHours() === 23 || /* (0.39.18) and all evening to half past the family's own New Year at 9 pm: a child's bedtime does not send the countdown to sleep on this one night */ d.getHours() < OURS_H || (d.getHours() === OURS_H && d.getMinutes() < 30))) || (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() < 30);

const art = (vb: string, inner: string, cls: string, par = 'xMidYMid slice'): TemplateResult => html`<svg class=${`fps ${cls}`} viewBox=${vb} preserveAspectRatio=${par} aria-hidden="true">${svg`${unsafeSVG(inner)}`}</svg>`;
export const festBanner = (f: Fest): TemplateResult => art('0 0 900 120', bannerScene(f.id), 'fps-ban', 'xMaxYMid slice');
export const festFloor = (f: Fest): TemplateResult => art('0 0 150 144', floorScene(f.id), 'fps-col', 'xMidYMax slice');

/** The drawings' movement and the banner's dress: on the card, so every look gets it. */
export const partyCss = css`
  .fps { display: block; width: 100%; height: 100%; }
  .fps * { transform-box: fill-box; }
  .fps .fp-tw { animation: fp-tw 1.6s ease-in-out var(--dl, 0s) infinite alternate; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  @keyframes fp-tw { from { opacity: .35; } to { opacity: 1; } }
  .fps .fp-star { transform-origin: 50% 50%; animation: fp-star 1.8s ease-in-out infinite alternate; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  @keyframes fp-star { to { transform: scale(calc(1 + .25 * var(--m-d, 1))) rotate(calc(14deg * var(--m-d, 1))); } }
  .fps .fp-fly { transform: translateX(430px); transform-box: view-box; animation: fp-fly 16s linear infinite; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  @keyframes fp-fly { from { transform: translate(-330px, 14px) rotate(-3deg); } 50% { transform: translate(300px, -4px); } to { transform: translate(930px, 8px) rotate(2deg); } }
  .fps .fp-leap { animation: fp-leap .62s ease-in-out infinite alternate; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  .fps .fp-leap.b { animation-delay: -.2s; } .fps .fp-leap.c { animation-delay: -.42s; }
  @keyframes fp-leap { from { transform: translateY(8px) rotate(6deg); } to { transform: translateY(-14px) rotate(-7deg); } }
  .fps .fp-hop { transform: translateX(520px); transform-box: view-box; animation: fp-hop 13s linear infinite; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  @keyframes fp-hop { from { transform: translateX(-90px); } to { transform: translateX(920px); } }
  .fps .fp-hop > g > * { transform-box: view-box; }
  .fps .fp-boom { transform-origin: 50% 50%; animation: fp-boom 2.8s ease-out var(--dl, 0s) infinite; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  @keyframes fp-boom { 0% { transform: scale(.05); opacity: 0; } 12% { opacity: 1; } 55% { transform: scale(1.1); opacity: 1; } 100% { transform: scale(1.3) translateY(6px); opacity: 0; } }
  :host([data-look='obsidian']) .fps .fp-char { display: none; }
  :host([data-look='obsidian']) .fps { filter: saturate(.75) brightness(.8); }

  .fpban { position: relative; isolation: isolate; overflow: hidden; display: flex; align-items: center; gap: 14px; width: 100%; height: 88px; flex-shrink: 0; padding: 0 22px; border-radius: 22px; text-align: left; color: #fff; background: #14306b;
    box-shadow: 0 0 0 3px #ffd23f, 0 8px 22px -10px rgba(0,0,0,.5); }
  .fpban .fpbg { position: absolute; inset: 0; z-index: -1; pointer-events: none; }
  .fpban .fpbg::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(6,12,40,.8), rgba(6,12,40,.62) 38%, transparent 62%); }
  .fpban .fpw { display: flex; flex-direction: column; min-width: 0; gap: 2px; text-shadow: 0 2px 8px rgba(0,0,30,.7); }
  .fpban .fpt { font-family: var(--font-display, inherit); font-size: var(--fs-d1); font-weight: 800; line-height: 1.05; letter-spacing: -.01em; white-space: nowrap; }
  .fpban .fps2 { font-size: var(--fs-3); font-weight: var(--w-bold, 700); color: #ffe08a; }
  .fpban .fpem { font-size: var(--fs-d2); line-height: 1; animation: fp-wag 2.4s ease-in-out infinite; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  .fpban .fpgo { margin-left: auto; flex-shrink: 0; display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 16px; border-radius: 999px; background: #ffd23f; color: #1b1464; font-size: var(--fs-3); font-weight: var(--w-heavy, 800); white-space: nowrap; box-shadow: 0 4px 12px -4px rgba(0,0,0,.6); }
  @keyframes fp-wag { 0%, 60%, 100% { transform: none; } 70% { transform: rotate(calc(-14deg * var(--m-d, 1))) scale(1.08); } 82% { transform: rotate(calc(12deg * var(--m-d, 1))); } }
  :host([data-look='obsidian']) .fpban { box-shadow: 0 0 0 1px rgba(255,176,46,.8); } :host([data-look='obsidian']) .fpban .fpem { display: none; } :host([data-look='obsidian']) .fpban .fpt { font-weight: 500; }
  :host([data-look='obsidian']) .fpban .fpgo { background: transparent; color: #ffb02e; box-shadow: inset 0 0 0 1px #ffb02e; }
  .fh[data-compact] .fpban { height: 68px; } .fh[data-compact] .fpban .fpt { font-size: var(--fs-6); }
  :host([data-phone]) .fpban { height: auto; min-height: 84px; padding-block: 10px !important; padding: 0 14px; gap: 10px; } :host([data-phone]) .fpban .fpt { font-size: var(--fs-5); white-space: normal; } :host([data-phone]) .fpban .fpem { font-size: var(--fs-6); }
  :host([data-phone]) .fpban .fpbg::after { background: rgba(6,12,40,.66); }
  :host([data-phone]) .fpban .fpgo { padding: 0; width: 44px; justify-content: center; } :host([data-phone]) .fpban .fpgo span { display: none; }
  .cap.fpcap { background: linear-gradient(95deg, #d7263d, #1f8a4c) !important; color: #fff !important; gap: 8px; text-shadow: 0 1px 3px rgba(0,0,0,.5); box-shadow: 0 0 0 2px #ffd23f !important; }
  .cap.fpcap[data-kind2='ny'] { background: linear-gradient(95deg, #5b21b6, #c2256e) !important; }
  .cap.fpcap .fce { display: inline-block; animation: fp-wag 2.4s ease-in-out infinite; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
  :host([data-look='obsidian']) .cap.fpcap { background: #0b0d12 !important; color: #ffb02e !important; box-shadow: 0 0 0 1px rgba(255,176,46,.8) !important; } :host([data-look='obsidian']) .cap.fpcap .fce { display: none; }
  .holstrip.fest { flex-wrap: nowrap; padding-inline: 8px; gap: 5px; } .holstrip .fpsw { min-width: 0; white-space: normal; line-height: 1.15; } .week > .col:not(.today) > .holstrip.fest { font-size: var(--fs-1); }
  /* a full day leaves only a sliver of floor: no picture there rather than its bottom few pixels */
  .col[data-fest] > .holfloor { container-type: size; } @container (max-height: 44px) { .fps-col { display: none; } }
  .fh[data-compact] .week > .col:not(.today) > .holstrip.fest .hse { display: none; }
`;

/* ---------------- the pieces ---------------- */
type Piece = { s: HTMLCanvasElement; x: number; y: number; vx: number; vy: number; r: number; vr: number; sway: number; ph: number; k: number; a: number; g: number; life: number; age: number; flip: boolean };
type Dot = { x: number; y: number; vx: number; vy: number; age: number; life: number; c: string; w: number; g: number };
interface Shell { x: number; y: number; ty: number; vy: number; c: [string, string]; big: number }
interface Guest { kind: 'quokka' | 'possum'; t: number; ms: number; x: number; found: number }
interface Ride { t: number; ms: number; dir: 1 | -1; y: number; k: number; kind: 'sleigh' | 'roo' }

/** each look dresses in its own colours: crayons on the fridge, neon in orbit, club colours at the ground */
const DRESS: Record<string, string[]> = { fridge: ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#ec4899'], orbit: ['#7dd3fc', '#f0abfc', '#fde047', '#86efac', '#ffffff'], sports: ['#ffd23f', '#1f9d57', '#ffffff', '#e63946'] };
const XMAS = ['#e63946', '#ffd23f', '#1f9d57', '#ffffff', '#5cc8ff'], NY = ['#ffd23f', '#ff5d8f', '#5cc8ff', '#a78bfa', '#7dffa8', '#ff9f43'], OBS = ['#ffb02e', '#38bdf8', '#ffe3ad', '#7dd3fc'];
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const sprite = (size: number, dpr: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement => { const c = document.createElement('canvas'), px = Math.ceil(size * dpr); c.width = c.height = px; const g = c.getContext('2d'); if (g) { g.scale(px / 40, px / 40); g.translate(20, 20); draw(g); } return c; };
const star5 = (g: CanvasRenderingContext2D, R: number, r: number): void => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r : R; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); };
const flake = (ink: string, rim: string) => (g: CanvasRenderingContext2D): void => { for (const [w, c] of [[5, rim], [2.6, ink]] as const) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.save(); g.rotate((i * Math.PI) / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -16); g.moveTo(0, -9); g.lineTo(-5, -13.5); g.moveTo(0, -9); g.lineTo(5, -13.5); g.stroke(); g.restore(); } } };
const goldStar = (c: string, rim: string) => (g: CanvasRenderingContext2D): void => { star5(g, 16, 7); g.fillStyle = c; g.strokeStyle = rim; g.lineWidth = 2; g.lineJoin = 'round'; g.fill(); g.stroke(); };
const bauble = (c: string) => (g: CanvasRenderingContext2D): void => { g.fillStyle = c; g.beginPath(); g.arc(0, 3, 13, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.arc(0, 3, 13, -0.3, 1.9); g.arc(-4, -1, 14, 1.5, 0, true); g.fill(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-11, 5); g.quadraticCurveTo(0, 10, 11, 5); g.stroke(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(-5, -3, 2.6, 4, 0.6, 0, 7); g.fill(); g.fillStyle = '#d9a520'; g.fillRect(-4, -14, 8, 5); g.strokeStyle = '#d9a520'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, -16, 2.6, 0, 7); g.stroke(); };
const cane = (g: CanvasRenderingContext2D): void => { const p = (): void => { g.beginPath(); g.moveTo(5, 17); g.lineTo(5, -6); g.arc(-1.5, -6, 6.5, 0, Math.PI, true); g.lineTo(-8, -3); }; g.lineCap = 'round'; g.strokeStyle = 'rgba(120,20,30,.5)'; g.lineWidth = 8.4; p(); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 7; p(); g.stroke(); g.setLineDash([4.5, 5]); g.lineCap = 'butt'; g.strokeStyle = '#e11d2e'; p(); g.stroke(); g.setLineDash([]); };
const present = (c: string, r: string) => (g: CanvasRenderingContext2D): void => { g.fillStyle = c; g.fillRect(-13, -7, 26, 22); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(-13, -1, 26, 3); g.fillRect(6, -7, 7, 22); g.fillStyle = r; g.fillRect(-3, -7, 6, 22); g.strokeStyle = r; g.lineWidth = 3; g.beginPath(); g.ellipse(-6, -11, 6, 3.6, 0.5, 0, 7); g.stroke(); g.beginPath(); g.ellipse(6, -11, 6, 3.6, -0.5, 0, 7); g.stroke(); };
const paper = (c: string) => (g: CanvasRenderingContext2D): void => { g.fillStyle = c; g.beginPath(); g.roundRect?.(-9, -5, 18, 10, 2); if (!g.roundRect) g.rect(-9, -5, 18, 10); g.fill(); };
const curl = (c: string) => (g: CanvasRenderingContext2D): void => { g.strokeStyle = c; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 24; i++) g.lineTo(Math.sin(i * 0.8) * 5, -16 + i * 1.35); g.stroke(); };
const picture = (inner: string, w: number, h: number): HTMLImageElement => { const i = new Image(); i.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -22 ${w} ${h}" width="${w * 2}" height="${h * 2}">${inner}</svg>`)}`; return i; };
const ready = (i?: HTMLImageElement): i is HTMLImageElement => !!i?.complete && i.naturalWidth > 0;

/* ---------------- the acts (acts/*.ts): what stays, and one small performance at a time ---------------- */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyAct = Act<any>;
interface Playing { act: AnyAct; st: unknown; t0: number }
/** nothing to play: what the two globes are until the animations have come */
const GONE: AnyAct = { id: '~none', modes: [], kind: 'both', ms: 0, start: () => ({}), draw: () => undefined } as unknown as AnyAct;
let ACTS: AnyAct[] = [], TRACKER: AnyAct = GONE, NYGLOBE: AnyAct = GONE, MINI: AnyAct = GONE, NYMINI: AnyAct = GONE;
const actsCame = (m: typeof Season): void => { ACTS = m.ACTS; TRACKER = m.TRACKER as AnyAct; NYGLOBE = m.NYGLOBE as AnyAct; MINI = mini(); NYMINI = nymini(); };
/** Christmas Eve on the screensaver: the globe again, small, at the right of the picture, so where Santa is can be seen from across the room */
const mini = (): AnyAct => ({ ...(TRACKER as AnyAct), id: 'sv-tracker', modes: ['art'], phone: false,
  // (0.39.13) a touch reaches it only on a screen locked to the screensaver: it spins where it stands
  tap: (s: Stage, x: number, y: number, age: number, st: unknown): boolean => { const z = 0.44 * miniScale; if (z < 0.2) return false; return !!(TRACKER as AnyAct).tap?.(s, (x - (s.w * 0.875 - s.w * 0.5 * z)) / z, (y - (s.h * 0.43 - s.h * 0.47 * z)) / z, age, st); },
  draw: (s: Stage, age: number, st: unknown): void => { const z = 0.44 * miniScale, g = s.g; if (z < 0.01) return; g.save(); g.translate(s.w * 0.875 - s.w * 0.5 * z, s.h * 0.43 - s.h * 0.47 * z); g.scale(z, z); (TRACKER as AnyAct).draw(s, age, st); g.restore(); } });
/** (0.39.14) New Year's own small globe on the screensaver, left of the clock tower: midnight on its way round the world */
const nymini = (): AnyAct => ({ ...(NYGLOBE as AnyAct), id: 'sv-year', modes: ['art'], phone: false,
  // a touch reaches it only on a screen locked to the screensaver: it spins where it stands
  tap: (s: Stage, x: number, y: number, age: number, st: unknown): boolean => { const z = 0.4 * miniScale; if (z < 0.2) return false; return !!(NYGLOBE as AnyAct).tap?.(s, (x - (s.w * 0.775 - s.w * 0.5 * z)) / z, (y - (s.h * 0.42 - s.h * 0.47 * z)) / z, age, st); },
  draw: (s: Stage, age: number, st: unknown): void => { const z = 0.4 * miniScale, g = s.g; if (z < 0.01) return; g.save(); g.translate(s.w * 0.775 - s.w * 0.5 * z, s.h * 0.42 - s.h * 0.47 * z); g.scale(z, z); (NYGLOBE as AnyAct).draw(s, age, st); g.restore(); } });
/** acts that darken the picture behind them are left out: the artwork is dimmed only at night (the owner, 24 Dec). None now: the two that
 *  laid a veil over it (the aurora and the midnight fireworks) were reworked for 0.39.5 to add light only */
const VEILED = new Set<string>();
/** performances that play where the little globe sits: it shrinks out of their way and comes back after */
const NEAR_GLOBE = new Set(['sv-santa', 'sv-elves', 'sv-aurora', 'sv-frost', 'ne-lift']);
let miniScale = 1;
/** acts with Santa, his elves or his sleigh in them: for Christmas Eve and Christmas Day only (he is home at the North Pole after that) */
/** (0.39.11) acts that hang in the header's gap, right of centre, without looking for a clear place themselves: they wait while a chip of the page's own is there */
const TOP_ACTS = new Set(['abseil', 'koala', 'mirrorball', 'ev-letter', 'ev-stockings', 'xd-carols']);
const SANTA_ONLY = new Set(['sv-santa', 'sv-elves', 'pl-elf', 'abseil', 'loop', 'sv-night']);
/** (0.39.5) now and then, over the screensaver by day, the day's centre act plays full screen by itself, without a sound: the first a couple of
 *  minutes after the picture comes up, then every seven to thirteen minutes; a touch wakes the panel as it always does */
const INTER_FIRST: [number, number] = [100_000, 200_000], INTER_GAP: [number, number] = [420_000, 780_000], INTER_GLOBE_MS = 28_000;
/** the Christmas Eve show is where Santa is, on a globe: how long it stays by itself, and after a touch on the globe; the longest another show runs */
/** the centre piece that opens the day when the first show is before noon */
const MORNING_FIRST: Partial<Record<string, string>> = { xmas: 'fin-morning', nyd: 'fin-sunrise' };
/** the children's countdowns on New Year's Eve are for places whose midnight is from 6 pm to 9 pm here */
const KID_FROM_H = 18, KID_TO_H = 21;
const GLOBE_MS = 45_000, GLOBE_MORE_MS = 20_000, SHOW_MAX_MS = 21_000, SLOW_MS = 30, HEADS_MS = 240, CAPS_MS = 420;
const santaHat = (g: CanvasRenderingContext2D): void => {
  g.fillStyle = '#e02b41'; g.beginPath(); g.moveTo(-14, 8); g.quadraticCurveTo(-9, -14, 5, -15); g.quadraticCurveTo(15, -14, 18, -1); g.quadraticCurveTo(13, -7, 8, -6); g.quadraticCurveTo(13, 1, 13, 8); g.closePath(); g.fill();
  g.fillStyle = 'rgba(110,8,28,.28)'; g.beginPath(); g.moveTo(8, -6); g.quadraticCurveTo(13, 1, 13, 8); g.lineTo(5, 8); g.quadraticCurveTo(8, 0, 3, -9); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.strokeStyle = 'rgba(38,98,170,.5)'; g.lineWidth = 1; g.beginPath(); if (g.roundRect) g.roundRect(-17, 5, 33, 9, 4.5); else g.rect(-17, 5, 33, 9); g.fill(); g.stroke(); g.beginPath(); g.arc(17.5, -0.5, 4.8, 0, 7); g.fill(); g.stroke();
};
const partyHat = (g: CanvasRenderingContext2D): void => {
  g.save(); g.beginPath(); g.moveTo(-11, 13); g.lineTo(0, -14); g.lineTo(11, 13); g.closePath(); g.clip(); g.fillStyle = '#a78bfa'; g.fillRect(-12, -15, 24, 29); g.strokeStyle = '#ffd23f'; g.lineWidth = 3.2; for (let i = -3; i < 5; i++) { g.beginPath(); g.moveTo(-14, i * 7); g.lineTo(14, i * 7 - 9); g.stroke(); } g.restore();
  g.fillStyle = '#ff5d8f'; g.beginPath(); g.arc(0, -14, 4.2, 0, 7); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); if (g.roundRect) g.roundRect(-13, 10.5, 26, 5, 2.5); else g.rect(-13, 10.5, 26, 5); g.fill();
};

/** how long the show's last words stay after the tune */
const TAIL_MS = 1_200, QUIET_SHOW_MS = 9_000, STILL_SHOW_MS = 6_000, FRAME_MS = 32;
/** (0.39.15) the frame rate follows need and ability: 60 a second while something lively is on (never more, whatever the display), else 30. While it aims
 *  at 60, more than a quarter of the last 120 gaps longer than 24 ms means this screen cannot keep up: 30 for half a minute, then another try (since 0.39.16 three falls rest it for ten minutes; it is never held for good) */
const FAST_MS = 1000 / 60, GAP_N = 120, GAP_SLOW_MS = 24, GAP_SKIP_MS = 120, FALL_MS = 30_000, FALLS_MAX = 3, TOUCH_LIVELY_MS = 60_000;
/** (0.39.16) a stumble while the page is still loading, or as the screensaver or a sheet comes and goes, says nothing about the screen: gaps are not counted for ten seconds after the layer
 *  connects or its tab is shown again, nor for two and a half after such a change. And no screen is held at 30 for good: three falls inside five minutes rest it for ten, then it starts afresh */
const SETTLE_MS = 10_000, CHANGE_MS = 2_500, FALLS_IN_MS = 5 * 60_000, REST_MS = 10 * 60_000;
/** a chance that was `p` a frame at 30 frames a second, whatever the frame rate is now (the same number a second) */
const odds = (p: number, dt: number): boolean => Math.random() < p * dt * 30;

export class FhParty extends LitElement {
  static properties = { fest: { reflect: true }, look: { reflect: true }, calm: { type: Boolean, reflect: true }, hold: { type: Boolean }, hush: { type: Boolean }, art: { type: Boolean, reflect: true }, night: { type: Boolean }, phone: { type: Boolean, reflect: true }, dark: { type: Boolean }, _show: { state: true }, _count: { state: true }, _flash: { state: true } };
  static styles = css`
    :host { position: absolute; inset: 0; z-index: 6; overflow: hidden; pointer-events: none; contain: strict; }
    :host([art]) { z-index: 39; } :host([phone]) { position: fixed; }
    :host([data-show]) { z-index: 43; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; }
    .show { position: absolute; inset: 0; pointer-events: auto; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3vh; text-align: center; color: #fff; touch-action: none;
      background: radial-gradient(circle at 50% 42%, rgba(20,48,107,.9), rgba(5,10,34,.96)); animation: fpin var(--m-4, 400ms) ease both; }
    :host([fest^='ny']) .show { background: radial-gradient(circle at 50% 42%, rgba(74,35,145,.9), rgba(12,6,40,.96)); }
    :host([look='obsidian']) .show { background: rgba(4,6,10,.95); }
    .show[data-closing] { animation: fpout var(--m-3, 240ms) ease both; }
    @keyframes fpin { from { opacity: 0; } } @keyframes fpout { to { opacity: 0; } }
    .big { position: relative; z-index: 2; margin: 0; max-width: 94%; font-family: var(--font-display, 'Bricolage Grotesque', sans-serif); font-weight: 800; font-size: min(10.5vw, 21vh); line-height: 1.02; letter-spacing: -.01em; filter: drop-shadow(0 8px 0 rgba(0,0,20,.45)); }
    .big[data-long] { font-size: min(9.1vw, 19vh); }
    :host([phone]) .big { font-size: 14vw; } :host([phone]) .sub { font-size: 7vw; }
    .w { display: inline-block; white-space: nowrap; margin: 0 .13em; }
    .l { display: inline-block; animation: fppop var(--mt-5, 900ms) cubic-bezier(.2,1.6,.4,1) backwards, fpbob 1.5s ease-in-out infinite alternate; animation-delay: calc(var(--i) * 45ms), calc(var(--i) * -170ms); animation-iteration-count: 1, var(--loops, infinite); color: var(--c); }
    :host([look='obsidian']) .l { animation: fpin var(--m-5, 900ms) ease backwards; animation-delay: calc(var(--i) * 45ms); } :host([look='obsidian']) .big { font-weight: 400; letter-spacing: .02em; }
    @keyframes fppop { from { opacity: 0; transform: translateY(60%) scale(.2) rotate(-40deg); } }
    @keyframes fpbob { from { translate: 0 calc(5% * var(--m-d, 1)); rotate: calc(-3deg * var(--m-d, 1)); } to { translate: 0 calc(-7% * var(--m-d, 1)); rotate: calc(3deg * var(--m-d, 1)); } }
    .sub { position: relative; z-index: 2; font-size: min(4.6vw, 8vh); font-weight: 800; color: #ffe08a; text-shadow: 0 3px 10px rgba(0,0,20,.7); animation: fpin var(--m-5, 900ms) ease backwards; animation-delay: var(--m-5, 900ms); }
    .sub[data-long] { font-size: min(3.3vw, 6vh); } .sub { max-width: 92%; }
    :host([phone]) .sub[data-long] { font-size: 5.6vw; }
    .show[data-globe] { justify-content: space-between; gap: 0; padding: 2vh 0 8vh; box-sizing: border-box; background: radial-gradient(circle at 50% 46%, rgba(16,42,104,.94), rgba(3,7,28,.98)); }
    .show[data-globe] .big { font-size: min(5vw, 8.6vh); filter: drop-shadow(0 5px 0 rgba(0,0,20,.45)); }
    .where { position: relative; z-index: 2; display: flex; flex-direction: column; align-items: center; gap: .7vh; max-width: 94%; text-shadow: 0 3px 10px rgba(0,0,20,.85); animation: fpin var(--m-5, 900ms) ease backwards; }
    .where b { font-size: min(2.1vw, 3.3vh); font-weight: 800; color: #ffe08a; text-wrap: balance; } .where span { font-size: min(1.5vw, 2.2vh); font-weight: 600; text-wrap: balance; }
    :host([phone]) .show[data-globe] .big { font-size: 9vw; } :host([phone]) .where b { font-size: 5.2vw; } :host([phone]) .where span { font-size: 3.9vw; }
    .show[data-fin] { padding-bottom: 5.2vh; } .show[data-fin] .hint { bottom: 1.2%; }
    .show[data-auto] { pointer-events: none; } .show[data-auto] .hint { display: none; }
    .hint { position: absolute; z-index: 2; bottom: 4%; font-size: var(--fs-3); font-weight: 600; opacity: .85; }
    .count { position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #fff; background: rgba(12,6,40,.82); }
    .count b { font-family: var(--font-display, sans-serif); font-size: min(46vw, 62vh); line-height: .9; font-weight: 800; color: #ffd23f; font-variant-numeric: tabular-nums; animation: fpbeat var(--m-5, 900ms) ease-out both; }
    .count[data-early] { background: none; justify-content: flex-start; padding-top: 14vh; } .count[data-early] b { font-size: min(16vw, 20vh); text-shadow: 0 4px 0 #2a1570, 0 0 18px rgba(42,21,112,.9); }
    .count span { font-size: min(4.6vw, 7vh); font-weight: 800; text-shadow: 0 2px 8px #2a1570; }
    .count[data-kid] b { font-size: min(30vw, 42vh); line-height: 1; } .count .kw { font-size: min(2.6vw, 4vh); font-weight: 700; opacity: .92; } .count .kp { font-size: min(5.4vw, 8.2vh); line-height: 1.1; color: #8fe3ff; text-wrap: balance; text-align: center; max-width: 90%; margin-bottom: 2.5vh; }
    .count[data-our] { background: radial-gradient(circle at 50% 50%, rgba(91,33,182,.86), rgba(12,6,40,.92)); } .count[data-our][data-early] { background: none; }
    .count[data-our] b { color: #ffd23f; text-shadow: 0 6px 0 #2a1570, 0 0 40px rgba(255,210,63,.75), 0 0 110px rgba(255,93,143,.6); animation: fpbeat var(--m-5, 900ms) ease-out both, fpglow .5s ease-in-out infinite alternate; } .count[data-our] .kw { font-size: min(4.2vw, 6.4vh); font-weight: 800; color: #8fe3ff; } .count[data-our]:not([data-early]) b { font-size: min(36vw, 50vh); line-height: 1; }
    .flash { position: absolute; left: 0; right: 0; top: 15vh; z-index: 2; display: flex; flex-direction: column; align-items: center; gap: .6vh; pointer-events: none; text-align: center; animation: fpflash calc(var(--m-5, 900ms) * 5.5) ease both; }
    .flash b { font-family: var(--font-display, sans-serif); font-size: min(6.4vw, 11vh); line-height: 1; font-weight: 800; color: #ffd23f; text-shadow: 0 4px 0 #2a1570, 0 0 22px rgba(42,21,112,.95), 0 0 60px rgba(255,93,143,.6); } .flash span { font-size: min(2.6vw, 4.4vh); font-weight: 800; color: #fff; text-shadow: 0 2px 8px #2a1570, 0 0 14px rgba(42,21,112,.9); }
    :host([phone]) .flash b { font-size: 11vw; } :host([phone]) .flash span { font-size: 5vw; }
    @keyframes fpflash { 0% { opacity: 0; transform: scale(.3) rotate(-8deg); } 9% { opacity: 1; transform: scale(1.12) rotate(2deg); } 15% { transform: scale(1) rotate(0); } 85% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.25); } }
    @keyframes fpglow { to { filter: brightness(1.25) hue-rotate(-18deg); } }
    @keyframes fpbeat { from { transform: scale(calc(1 + .35 * var(--m-d, 1))); opacity: .3; } }
    @media (prefers-reduced-motion: reduce) { .l, .sub, .count b, .flash { animation: none; } }
  `;
  fest: FestId = 'xmas'; look = 'glass'; calm = false; hold = false; art = false; night = false; hush = false; phone = false; dark = false;
  private _show: { words: string; sub: string; closing: boolean } | null = null;
  /** seconds to midnight in the last minute of the year, else null */
  private _count: number | null = null;
  /** (0.39.18) the count is the family's own, to 9 pm; a mark on the way there ("10 minutes to go!") shown for a few seconds; the last reading of the wait */
  private _our = false; private _flash: string | null = null; private _flashT = 0; private _oursWas = -1;
  private _raf = 0; private _last = 0; private _g: CanvasRenderingContext2D | null = null; private _w = 0; private _h = 0; private _dpr = 1; private _k = 1;
  private _sprites: { fall: HTMLCanvasElement[]; bits: HTMLCanvasElement[]; gifts: HTMLCanvasElement[] } | null = null; private _key = '';
  private _pieces: Piece[] = []; private _dots: Dot[] = []; private _shells: Shell[] = []; private _ride: Ride | null = null; private _guest: Guest | null = null; private _nextGuest = 0; private _nextRide = 0; private _dustAt = 0; private _nextShell = 0; private _showT = 0; private _shutT = 0; private _countT = 0; private _burstAt = 0;
  private _img: Record<string, HTMLImageElement> = {}; private _ro?: ResizeObserver;
  /** (0.39.15) what falls through the air, the string of lights and the fireworks are modules of their own (`src/fx`). Each is made when first needed, follows the screen and the look, and is let go for good if it ever throws: the layer then draws as it did before */
  private _air: Air | null = null; private _airKey = ''; private _airA = 0; private _airOff = false; private _lamp: Lights | null = null; private _lampKey = ''; private _lampOff = false; private _fw: Fireworks | null = null; private _fwKey = ''; private _fwOff = false; private _stirAt: [number, number, number] | null = null;
  /** where the house is (the card gives Home Assistant's own place), for the globe */
  home: { lon: number; lat: number } | null = null;
  /** the last touch landed on something in an act, which makes its own sound */
  claimed = false;
  private _stay: Playing[] = []; private _turn: Playing | null = null; private _nextAct = 0; private _lately: string[] = []; private _dead = new Set<string>(); private _pics = new Map<string, CanvasImageSource | null>();
  private _fps = 30; private _touchAt = -1e9; private _gaps = new Uint8Array(GAP_N); private _gapI = 0; private _gapBad = 0; private _falls = 0; private _fallUntil = 0; private _fallAt: number[] = []; private _settle = 0; private _seen = ''; private _drawn = new Float64Array(64); private _drawnI = 0; private _finite = 0; private _sat = 0; private _bank: { key: string; c: HTMLCanvasElement; pad: number } | null = null;
  private _slow = 0; private _stg: Stage | null = null; private _mode: Mode | '' = ''; private _globe = false; private _soundAt = 0; private _touching = false; private _turned = -1; private _world = false; private _lastFin = ''; private _kid = false; private _kidAt = -1e9; private _kidWhere = ''; private _kidYear = 0; private _showEnd = 0; private _heads: { x: number; y: number; w: number }[] = []; private _headsAt = 0; private _hats: HTMLCanvasElement[] = [];
  /** the act that has the centre of this show (the globe on Christmas Eve, a finale on the other days), or none */
  private _stageAct: AnyAct | null = null; private _auto = false; private _nextInter = 0; private _mini = 1; private _caps: { x: number; y: number; w: number; r: number; born: number }[] = []; private _capsAt = 0;

  private get _ny(): boolean { return this.fest === 'nye' || this.fest === 'nyd'; }
  /** Christmas Eve and Christmas Day: snow, the sleigh and Santa's own acts; the days after are summer holidays with the tree still up */
  private get _santa(): boolean { return this.fest === 'xeve' || this.fest === 'xmas'; }
  private get _summer(): boolean { return this.fest === 'box' || this.fest === 'hol'; }
  private get _still(): boolean { return this.calm || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
  private get _colours(): string[] { return this.look === 'obsidian' ? OBS : this._ny ? NY : DRESS[this.look] ?? XMAS; }
  /** the show is up */
  get showing(): boolean { return !!this._show && !this._show.closing; }

  connectedCallback(): void { super.connectedCallback(); this._falls = 0; this._fallUntil = 0; this._fallAt = []; this._settle = performance.now() + SETTLE_MS; this._gaps.fill(0); this._gapBad = 0; if (typeof ResizeObserver === 'function') { this._ro = new ResizeObserver(() => this._size()); this._ro.observe(this); } this._countT = window.setInterval(() => this._second(), 1000); document.addEventListener('visibilitychange', this._vis); this._fetchActs(); }
  disconnectedCallback(): void { super.disconnectedCallback(); this._ro?.disconnect(); cancelAnimationFrame(this._raf); this._raf = 0; clearInterval(this._countT); clearTimeout(this._flashT); clearTimeout(this._showT); clearTimeout(this._shutT); if (this._show) stopTune(); this._show = null; document.removeEventListener('visibilitychange', this._vis); }
  /** the animations' file: asked for when this layer comes up, and again each second's tick until it has come (loadActs itself waits five
   *  minutes between tries). When it comes, the stage is set again so the day's decorations go up. */
  private _actsSeen = actsReady();
  private _fetchActs(): void { if (this._actsSeen) return; void loadActs().then((ok) => { if (!ok || this._actsSeen || !this.isConnected) return; this._actsSeen = true; this._mode = ''; this._stay = []; this._turn = null; this._go(); this.dispatchEvent(new CustomEvent('acts-came')); /* the card's banner asks where Santa or the new year is: it draws again now that it can be told */ }); }
  private _vis = (): void => { if (document.hidden) { if (this._show) this.shut(); } else { this._calm(SETTLE_MS); this._go(); } };
  /** for this long, a late frame is no sign of a slow screen: something has just come up or gone */
  private _calm(ms: number): void { this._settle = Math.max(this._settle, performance.now() + ms); this._gaps.fill(0); this._gapBad = 0; }
  firstUpdated(): void { this._g = this.renderRoot.querySelector('canvas')?.getContext('2d') ?? null; this._nextRide = performance.now() + 3_500; this._nextGuest = performance.now() + 16_000; this._size(); }
  updated(ch: PropertyValues): void {
    this.toggleAttribute('data-show', !!this._show || this._count !== null);
    if (ch.has('fest') || ch.has('look') || ch.has('dark')) { this._key = ''; this._pieces = []; this._finite = 0; this._ride = null; }
    // (a sheet, the PIN pad or the alarm came up: the show gives way at once)
    if (ch.has('hold') || ch.has('art')) this._calm(CHANGE_MS);
    if (ch.has('hold') && this.hold) { this._shells = []; this._fw?.clear(); this._ride = null; this._guest = null; this._mode = ''; this._stay = []; this._turn = null; this.shut(); }
    if (ch.has('art') && !this.art && this._show && this._auto) this.shut();
    if (ch.has('hush') || ch.has('art')) { this._guest = null; this._ride = null; this._nextRide = Math.min(this._nextRide, performance.now() + 9_000); }
    this._go();
  }

  /* ---------------- the show ---------------- */
  /** The big words, the finale and the tune (`sound`: '' for none, 'soft' in quiet hours). A touch anywhere, or Escape, ends it. */
  show(words: string, sub: string, sound: '' | 'soft' | 'full' = 'full', id: TuneId = this.fest, auto = false): void {
    clearTimeout(this._showT); clearTimeout(this._shutT);
    this._show = { words, sub, closing: false };
    // (0.39.4) Christmas Eve's show is where Santa is, on a globe; the other days have one of the acts behind the words
    const world = this._world && (this.fest === 'nye' || this.fest === 'nyd'); this._world = false; /* another part of the world has just turned: the globe, whichever New Year day it is */
    const staged = (id === this.fest || id === 'midnight') && this.look !== 'obsidian' && !this._still; this._mode = '';
    this._auto = auto; this._stageAct = !staged || !season ? null : world && !this._dead.has(NYGLOBE.id) ? (NYGLOBE as AnyAct) : this._finale(id === 'midnight'); const sg = this._stageAct; if (sg && id === this.fest) this._lastFin = sg.id;
    this._globe = !!sg && (sg.id === TRACKER.id || sg.id === NYGLOBE.id); // either globe: its own words under it, a longer look, and a touch spins it
    // (0.39.7) the globe is watched in quiet: no tune over it (the owner, 24 Dec); a touch on it still has its own small sound
    const heard = sound !== '' && !this._globe && playTune(id, tune(id), TUNE_GAIN, sound === 'soft' ? 0.35 : 1);
    this._pieces = []; this._finite = 0; this._ride = null; this._guest = null; this._nextRide = performance.now() + (sg ? 9e8 : 700); this._nextShell = performance.now() + 500;
    if (!this._still) window.setTimeout(() => this._cannons(sg ? 0.8 : 1.5), 350);
    const ms = this._globe ? (auto ? INTER_GLOBE_MS : GLOBE_MS) : sg ? sg.ms + 300 : this._still && !heard ? STILL_SHOW_MS : heard ? tuneLength(id) * 1000 + TAIL_MS : QUIET_SHOW_MS; this._showEnd = performance.now() + ms;
    this._showT = window.setTimeout(() => this.shut(true), ms);
    window.addEventListener('keydown', this._esc, { capture: true });
    this._go();
  }
  private _esc = (e: KeyboardEvent): void => { if (e.key === 'Escape' && this._show) { e.preventDefault(); e.stopPropagation(); this.shut(); } };
  shut(done = false): void {
    if (!this._show || this._show.closing) return;
    clearTimeout(this._showT); window.removeEventListener('keydown', this._esc, { capture: true }); if (!done) stopTune();
    this._show = { ...this._show, closing: true }; this._shutT = window.setTimeout(() => { this._show = null; this._auto = false; this._nextRide = performance.now() + 20_000; }, 260);
  }

  /* ---------------- small things the card asks for ---------------- */
  /** a few pieces from under a finger (client coordinates). True when it found the visitor peeking in: a fountain of stars, and it ducks away */
  burst(cx: number, cy: number, n = 9): boolean {
    const t = performance.now(); this._touchAt = t; if (this._still || this.hold || t - this._burstAt < 90 || !this._ensure()) return false; this._burstAt = t;
    const r = this.getBoundingClientRect(), s = this._sprites!, v = this._guest, k = this._k;
    this.claimed = this._tap(cx - r.left, cy - r.top);
    try { if (this._airy && this._airA > 0.5) this._air?.puff(cx - r.left, cy - r.top, this.phone ? 6 : 12); if (!this._lampOff) this._lamp?.touch(cx - r.left, cy - r.top); } catch { /* a puff is only a nicety */ }
    const found = !!v && !v.found && Math.abs(cx - r.left - v.x) < 75 * k && (v.kind === 'possum' ? cy - r.top < 190 * k : cy - r.top > this._h - 150 * k);
    if (found) { v!.found = t; n = 34; }
    for (let i = 0; i < n; i++) { const a = rnd(-Math.PI, 0), v = rnd(120, 330) * this._k; this._add(pick(this._ny || i % 3 ? s.bits : s.fall), { x: cx - r.left, y: cy - r.top, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 620 * this._k, life: rnd(0.8, 1.3), k: rnd(0.4, 0.75), vr: rnd(-7, 7) }); }
    this._go(); return found;
  }
  /** a touch at x, y on the layer: true when it landed on something in an act (which then does what it does) */
  private _tap(x: number, y: number): boolean {
    const s = this._stg; if (!s || this.hold || this._still) return false;
    for (const p of [this._turn, ...this._stay]) { if (!p?.act.tap) continue; this._touching = true; try { if (p.act.tap(s, x, y, s.t - p.t0, p.st)) { this._touching = false; this._go(); return true; } } catch { this._drop(p.act); } this._touching = false; }
    return false;
  }
  /** (0.39.13) would a touch here (client px) be an act's alone? The card asks before it lets the page have the touch */
  grabs(cx: number, cy: number): boolean {
    const s = this._stg; if (!s || this.hold || this._still || this.showing) return false; const r = this.getBoundingClientRect();
    for (const p of [this._turn, ...this._stay]) { if (!p?.act.owns) continue; try { if (p.act.owns(s, cx - r.left, cy - r.top, s.t - p.t0, p.st)) return true; } catch { this._drop(p.act); } }
    return false;
  }
  /** a touch on the show: on the globe it spins it (and the show stays a while longer); anywhere else it ends the show */
  private _showTap(e: PointerEvent): boolean {
    // (only the act that has the centre of the show takes a touch: with none, any touch ends the show, as it always has)
    const r = this.getBoundingClientRect(); if (!this.showing || !this._stageAct || !this._tap(e.clientX - r.left, e.clientY - r.top)) return false;
    if (this._globe && this._showEnd - performance.now() < GLOBE_MORE_MS) { clearTimeout(this._showT); this._showEnd = performance.now() + GLOBE_MORE_MS; this._showT = window.setTimeout(() => this.shut(true), GLOBE_MORE_MS); }
    return true;
  }
  /** fairy dust behind a finger that is sliding */
  dust(cx: number, cy: number): void {
    const t = performance.now(); this._touchAt = t; if (this._still || this.hold || t - this._dustAt < 24 || !this._ensure() || this._dots.length > 500) return; this._dustAt = t;
    const r = this.getBoundingClientRect(), c = this._colours;
    try { const x = cx - r.left, y = cy - r.top, was = this._stirAt; this._stirAt = [x, y, t]; if (was && this._airy && t - was[2] < 140 && t > was[2]) { const q = 1000 / (t - was[2]); this._air?.stir(x, y, Math.max(-2400, Math.min(2400, (x - was[0]) * q)), Math.max(-2400, Math.min(2400, (y - was[1]) * q))); } } catch { /* the air is only a nicety */ }
    for (let i = 0; i < 3; i++) this._dots.push({ x: cx - r.left + rnd(-9, 9) * this._k, y: cy - r.top + rnd(-9, 9) * this._k, vx: rnd(-26, 26), vy: rnd(-34, 30), age: 0, life: rnd(0.6, 1.3), c: i ? '#ffd23f' : pick(c), w: rnd(3, 6) * this._k, g: 70 }); this._go();
  }
  /** two poppers from the foot of the screen: a page has just opened */
  pop(): void { if (!this._still && !this.hold && this._ensure()) { this._cannons(0.45); this._go(); } }
  private _cannons(k: number): void {
    if (!this._ensure()) return; const s = this._sprites!, n = Math.round((this.phone ? 16 : 34) * k);
    for (const side of [0, 1]) for (let i = 0; i < n; i++) { const a = side ? rnd(-2.45, -1.75) : rnd(-1.4, -0.7), v = rnd(0.55, 1.25) * this._h * 1.15; this._add(pick(i % 4 ? s.bits : s.fall), { x: side ? this._w + 8 : -8, y: this._h * 0.94, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: this._h * 0.85, life: rnd(1.8, 3), k: rnd(0.5, 0.95), vr: rnd(-8, 8) }); }
  }
  private _add(s: HTMLCanvasElement, p: Partial<Piece>): void { if (this._pieces.length < 220) { if (p.life !== undefined && p.life !== Infinity) this._finite++; this._pieces.push({ s, x: 0, y: 0, vx: 0, vy: 0, r: rnd(0, 6.3), vr: 0, sway: 0, ph: rnd(0, 6.3), k: 1, a: 1, g: 0, life: Infinity, age: 0, flip: true, ...p }); } }

  /* ---------------- the last minute of the year ---------------- */
  private _second(): void { this._fetchActs();
    const d = new Date(), left = d.getMonth() === 11 && d.getDate() === 31 && d.getHours() === 23 && d.getMinutes() === 59 ? 60 - d.getSeconds() : null;
    // (0.39.14) a children's countdown on New Year's Eve: the last ten seconds before the new year reaches a place whose midnight is on the hour in the early evening here (from Perth: the first place on Earth at 6, New Zealand at 7, eastern Australia at 9)
    let kid: number | null = null;
    // (0.39.18) the family's own New Year at 9 pm: its whole last minute is counted, and it takes the place of the short count for the places whose midnight that is
    const ours = this.fest === 'nye' ? oursLeft(d) : -1, was = this._oursWas; this._oursWas = ours; this._our = left === null && ours > 0 && ours <= 60;
    if (this._our) { kid = ours; this._kidAt = performance.now(); }
    if (ours > 0 && was > ours && !this.hold && !this.night) this._oursMark(was, ours);
    if (ours === 0 && was > 0 && was <= 5) this._oursTurn(d.getFullYear() + 1);
    if (left === null && !this._our && this.fest === 'nye' && !this._still && d.getMinutes() === 59 && d.getSeconds() >= 50 && d.getHours() >= KID_FROM_H - 1 && d.getHours() < KID_TO_H) { const b = yearAt(new Date(d.getTime() + 11_000)); if (b.count > yearAt(d).count) { kid = 60 - d.getSeconds(); this._kidWhere = b.latest; this._kidYear = b.year; this._kidAt = performance.now(); } }
    const show = this.hold ? null : (left ?? kid); this._kid = show !== null && left === null && !this._our;
    if (this._show && this._globe) this.requestUpdate();
    if (this.fest === 'nye' || this.fest === 'nyd') { const n = yearAt(d).count; if (this._turned >= 0 && n > this._turned && !this.hold && !this._still && !this.night) { const big = performance.now() - this._kidAt < 4000; if (!this._show) { this._cannons(big ? 1.8 : 1.2); this._volley(big ? 7 : this.phone ? 2 : 4); } if (this.art || big) this._interlude(true); } this._turned = n; } else this._turned = -1;
    if (show !== this._count) { const was = this._count; this._count = show; if (show !== null && this._show) this.shut(); if (was !== null && left === null && d.getMonth() === 0) this.dispatchEvent(new CustomEvent('midnight')); }
    this._go();
  }

  /** (0.39.18) the marks on the way to 9 pm: every quarter of an hour, then each of the last ten minutes, a few words and some fireworks; through the last minute the sky fills, and each of the last ten seconds fires the cannons */
  private _oursMark(was: number, now: number): void {
    const crossed = (step: number): boolean => Math.ceil(was / step) !== Math.ceil(now / step), still = this._still;
    if (now > 60 && !this._show && ((now <= 600 && crossed(60)) || crossed(900))) { this._shout(`${oursWords(now)} to go!`, now <= 600 ? 'Our New Year is nearly here!' : 'Our New Year is at 9:00 pm'); if (!still) { this._volley(this.phone ? 2 : now <= 600 ? 5 : 3); if (now <= 600) this._cannons(0.7); } }
    if (still) return;
    if (now <= 60 && now > 10 && now % 2 === 0) this._launch(rnd(0.7, 1.1));
    if (now <= 10) { this._cannons(0.5); this._launch(rnd(0.9, 1.2)); }
  }
  private _shout(words: string, sub: string): void { clearTimeout(this._flashT); this._flash = `${words}|${sub}`; this._flashT = window.setTimeout(() => { this._flash = null; }, 5_000); this._go(); }
  /** 9 pm: the family's New Year. The year in sparklers at the centre, the cannons, and a minute of fireworks; silent, like everything that starts by itself */
  private _oursTurn(year: number): void {
    if (this.hold) return; clearTimeout(this._flashT); this._flash = null;
    if (this._show) this.shut();
    this._count = null; this._world = false; this.show('Happy New Year!', `Welcome to ${year}!`, '', 'midnight', true);
    if (this._still) return;
    this._cannons(3); this._volley(this.phone ? 6 : 16);
    for (let i = 1; i <= 14; i++) window.setTimeout(() => { if (this.hold || !this.isConnected) return; this._volley(this.phone ? 3 : 7); if (i % 2) this._cannons(1.4); }, i * 4_200);
  }

  /* ---------------- drawing ---------------- */
  private _size(): void {
    const c = this._g?.canvas, r = this.getBoundingClientRect(); if (!c || !r.width || !r.height) return;
    this._w = r.width; this._h = r.height; this._dpr = Math.min(1.5, globalThis.devicePixelRatio || 1); this._k = Math.max(0.62, Math.min(1.25, Math.sqrt((r.width * r.height) / (1920 * 1080))));
    c.width = Math.round(r.width * this._dpr); c.height = Math.round(r.height * this._dpr); this._key = ''; this._pieces = []; this._finite = 0; this._mode = ''; this._bank = null;
    try { this._sat = parseFloat(getComputedStyle(this).getPropertyValue('--sat')) || 0; } catch { this._sat = 0; } /* (the lights used to read this every frame on a phone) */
    this._go();
  }
  private _ensure(): boolean {
    if (!this._g || !this._w) return false;
    const key = `${this.fest}|${this.look}|${this.dark}|${this._k}`; if (key === this._key && this._sprites) return true; this._key = key;
    const o = this.look === 'obsidian', S = 34 * this._k, d = this._dpr, mk = (f: (g: CanvasRenderingContext2D) => void, k = 1): HTMLCanvasElement => sprite(S * k, d, f);
    const fl = o ? flake('#bfe6ff', 'rgba(56,189,248,.35)') : flake('#ffffff', 'rgba(38,98,170,.75)'), st = o ? goldStar('#ffb02e', 'rgba(0,0,0,.3)') : goldStar('#ffd23f', '#c98a00'), c = this._colours;
    const bits = [...c.map((x) => mk(paper(x), 0.8)), ...c.slice(0, 3).map((x) => mk(curl(x)))];
    this._sprites = { bits: this._ny || this._summer ? [...bits, mk(st, 0.8)] : [mk(fl, 0.8), mk(st, 0.8), ...bits], gifts: [mk(present('#e63946', '#ffd23f'), 2.6), mk(present('#1f9d57', '#fff'), 2.2), mk(present('#3a86ff', '#ffd23f'), 2.4), mk(present('#ffd23f', '#e63946'), 2)],
      fall: this._ny ? [mk(st), mk(st, 0.7), ...bits] : this._summer ? (o ? [mk(st), mk(st, 0.7), mk(st, 0.5)] /* no snow on a summer day in the dark look either */ : [mk(st, 0.9), mk(st, 0.6), mk(bauble('#e63946')), mk(bauble('#1f9d57')), mk(bauble('#3a86ff')), ...bits.slice(0, 3)]) : o ? [mk(fl), mk(fl, 0.7), mk(fl, 0.5), mk(st, 0.7)] : [mk(fl, 1.1), mk(fl, 0.8), mk(fl, 0.6), mk(fl, 0.8), mk(st, 0.9), mk(bauble('#e63946')), mk(bauble('#1f9d57')), mk(cane, 1.1)] };
    if (!o && !this._img.lead) this._img = { sleigh: picture(sleigh, 214, 162), lead: picture(roo('red', '#2f9e62'), 134, 122), roo: picture(roo('antlers'), 134, 122), party: picture(roo('party', '#ffd23f'), 134, 122), quokka: picture(quokka, 168, 146), possum: picture(possum, 118, 190) };
    return true;
  }
  /** runs while there is something to move; in calm mode the lights are drawn once and stay */
  /** is what lies behind the layer dark just now: the show's backdrop, dark glass, the two dark looks, the night's picture */
  private get _behindDark(): boolean { return this.showing || this.dark || this.look === 'obsidian' || this.look === 'orbit' || (this.art && this.night); }
  /** real snow on the two Christmas days and paper at New Year; the summer days between keep their own few pieces */
  private get _airy(): boolean { return !this._airOff && (this._santa || this._ny); }
  /** the air, stepped and drawn: it thins to nothing in a third of a second when something comes up over the page, and comes back in a little longer */
  private _fall(g: CanvasRenderingContext2D, t: number, dt: number, live: boolean, show: boolean, dim: boolean): void {
    if (!this._airy) return;
    try {
      const dark = this._behindDark, kind = this._ny ? 'confetti' as const : 'snow' as const, key = `${this._w}|${this._h}|${this._k}|${this._dpr}|${dark}|${kind}|${this.look}`, o = { w: this._w, h: this._h, k: this._k, dpr: this._dpr, dark, kind, colours: this._ny ? this._colours : undefined };
      if (!this._air) { this._air = new Air(o); this._airKey = key; } else if (key !== this._airKey) { this._air.resize(o); this._airKey = key; }
      const a = this._air, faint = dim && !this._ny, want = !live ? 0 : faint ? 0.34 : 1; this._airA += Math.max(-dt / 0.35, Math.min(dt / 0.6, want - this._airA));
      if (this._airA <= 0.01) { this._airA = 0; return; }
      a.density = show ? (this._stageAct ? 0.45 : 1) : faint ? 0.16 : this.phone ? 0.22 : this.art ? 0.45 : 0.5; a.speed = faint ? 0.5 : 1; a.alpha = this._airA; a.step(dt, t); a.draw(g);
    } catch { this._airOff = true; this._air = null; this._airA = 0; }
  }
  /** the fireworks, made on first need */
  private _fire(): Fireworks | null {
    if (this._fwOff) return null;
    try { const light = !this._behindDark, key = `${this._w}|${this._h}|${this._k}|${this._dpr}|${light}|${this.phone}`, o = { w: this._w, h: this._h, k: this._k, dpr: this._dpr, light, phone: this.phone };
      if (!this._fw) { this._fw = new Fireworks(o); this._fwKey = key; } else if (key !== this._fwKey) { this._fw.resize(o); this._fwKey = key; }
      return this._fw; } catch { this._fwOff = true; this._fw = null; return null; }
  }
  /** sparks in the sky or shells still to go up (the tests, and the frame rate) */
  get fireworks(): number { try { return this._fw ? this._fw.count + (this._fw.busy ? 1 : 0) : this._shells.length; } catch { return 0; } }
  /** how much is in the air, and how strongly it shows, 0 to 1 (the tests) */
  get air(): { n: number; a: number; kind: string } { return { n: this._air && this._airA > 0 ? this._air.count : 0, a: this._airA, kind: !this._airy ? '' : this._ny ? 'confetti' : 'snow' }; }
  private _go(): void { if (!this._raf && this.isConnected && !document.hidden) { this._last = performance.now(); this._raf = requestAnimationFrame(this._frame); } }
  /** is something on that deserves 60 frames a second: the show, the screensaver by day (0.39.16), an act with its turn, someone going by or peeking in, sparks, a burst, the countdown, a finger in the last minute, or a staying act that says so */
  private _busy(t: number): boolean {
    if (this.showing || (this.art && !this.night) || this._turn || this._ride || this._guest || this._dots.length || this._shells.length || !!this._fw?.busy || this._finite > 0 || this._count !== null || t - this._touchAt < TOUCH_LIVELY_MS) return true;
    const s = this._stg; if (!s) return false;
    for (const p of this._stay) { const f = p.act.lively; if (!f) continue; try { if (f(s, t - p.t0, p.st)) return true; } catch { /* an act that cannot say is not lively */ } }
    return false;
  }
  /** the frame rate to aim at now: a phone and the night's dimmed picture stay at 30, and so does a screen that could not keep up, for as long as its rest lasts */
  private _pace(t: number): number { return this.phone || (this.art && this.night) || t < this._fallUntil ? 30 : this._busy(t) ? 60 : 30; }
  /** the frame rate aimed at now, 30 or 60; the frames drawn in the last second; whether something lively is on (the tests) */
  get fps(): number { return this._pace(performance.now()); }
  get rate(): number { const t = performance.now(); let n = 0; for (const x of this._drawn) if (x > 0 && t - x < 1000) n++; return n; }
  get lively(): boolean { return this._busy(performance.now()); }
  /** one more gap between two frames at 60: too many long ones and the layer falls back to 30 by itself */
  private _gap(ms: number, t: number): void {
    const fake = (globalThis as { __fhSlow?: unknown }).__fhSlow; if (typeof fake === 'number') ms = fake; if (!(ms <= GAP_SKIP_MS) || t < this._settle) return; // (a hidden tab or a pause is not a slow screen, nor is a page still settling)
    const i = this._gapI, bad = ms > GAP_SLOW_MS ? 1 : 0; this._gapBad += bad - this._gaps[i]; this._gaps[i] = bad; this._gapI = (i + 1) % GAP_N;
    if (this._gapBad > GAP_N / 4) { this._falls++; this._fallAt = this._fallAt.filter((x) => t - x < FALLS_IN_MS); this._fallAt.push(t); const rest = this._fallAt.length >= FALLS_MAX; if (rest) this._fallAt = []; this._fallUntil = t + (rest ? REST_MS : FALL_MS); this._gaps.fill(0); this._gapBad = 0; }
  }
  private _frame = (t: number): void => {
    this._raf = 0; if (!this.isConnected || document.hidden || !this._ensure()) return;
    const gap = t - this._last, dt = Math.min(0.08, gap / 1000), fps = this._pace(t);
    // (a faster display is held to 60: a frame that comes too soon after the last is passed over, as every other one is at 30)
    if (gap < (fps === 60 ? FAST_MS - 2 : FRAME_MS - 6)) { this._raf = requestAnimationFrame(this._frame); return; }
    if (fps === 60 && this._fps === 60) this._gap(gap, t);
    this._last = t; this._fps = fps; this._drawn[this._drawnI] = t; this._drawnI = (this._drawnI + 1) % this._drawn.length;
    const g = this._g!, still = this._still; g.setTransform(this._dpr, 0, 0, this._dpr, 0, 0); g.clearRect(0, 0, this._w, this._h);
    if (this.art && this.night && !this.hush) { this._pieces = []; this._finite = 0; this._dots = []; this._shells = []; this._fw?.clear(); this._airA = 0; this._ride = null; return; } // the night's dimmed picture stays as it is (the card lets the last hour of the year through)
    // (0.39.4) on the night Santa comes the acts draw themselves faint, so the layer is not dimmed as a whole; New Year's last hour still is
    const dim = this.art && this.night; if (dim && this._ny) { g.globalAlpha = 1; this._canvasDim(0.42); } else this._canvasDim(1);
    const mode: Mode = this.showing ? 'show' : dim ? 'night' : this.art ? 'art' : 'page', acts = !still && !this.hold && this.look !== 'obsidian';
    if (mode !== this._seen) { this._seen = mode; this._calm(CHANGE_MS); }
    if (!acts || mode !== this._mode) this._cast(acts ? mode : '', t, dt);
    // (0.39.5) over the picture by day, now and then, the day's centre act by itself
    if (acts && mode === 'art') { if (!this._nextInter) this._nextInter = t + rnd(...INTER_FIRST); else if (t > this._nextInter && !this._turn && !this._ride && this._count === null) { this._nextInter = t + rnd(...INTER_GAP); this._interlude(); } }
    else if (mode !== 'show') this._nextInter = 0;
    // the screensaver's window (an act that stays) has a garland and a sill of its own
    let framed = false; for (const p of this._stay) if (p.act.id === 'sv-window') { framed = true; break; }
    if (!dim && !framed) this._lights(g, still || this.hold ? 0 : t);
    if (!this.phone && !dim && !framed) this._drift(g);
    if (acts && mode === 'page') this._snowcaps(g, t);
    if (acts) this._acts(g, t, dt, mode);
    if (!still) this._move(g, t, dt);
    if (acts && mode === 'page') this._wear(g, t);
    if (!still && (!this.hold || this._pieces.length || this._dots.length || this._airA > 0 || !!this._fw?.busy)) this._raf = requestAnimationFrame(this._frame);
  };
  /* ---------------- the acts ---------------- */
  /** the day's centre act, full screen over the picture, with the day's words and no sound; nothing when the day has none */
  private _interlude(world = false): void { const f = festOn(new Date()); if (!f || f.id !== this.fest || this._show || this.look === 'obsidian' || !this._finale()) return; this._world = world; this.show(f.title, festSub(f, new Date()), '', f.id, true); }
  /** an interlude is up (the tests) */
  get auto(): boolean { return this.showing && this._auto; }
  private _drop(a: AnyAct): void { this._dead.add(a.id); if (this._turn?.act === a) this._turn = null; this._stay = this._stay.filter((p) => p.act !== a); }
  /** the kinds of act that belong to today: the day's own, and Christmas ones for as long as the tree is up */
  private _kinds(): string[] { return this._ny ? ['ny', 'both'] : this.fest === 'box' ? ['box', 'xmas', 'both'] : this.fest === 'hol' ? ['hol', 'xmas', 'both'] : ['xmas', 'both']; }
  private _fits(a: AnyAct, mode: Mode): boolean { return a.modes.includes(mode) && this._kinds().includes(a.kind) && (!a.days || a.days.includes(this.fest as FestId)) && (this._santa || !SANTA_ONLY.has(a.id)) && !this._dead.has(a.id) && !VEILED.has(a.id) && (!this.phone || a.phone !== false); }
  /** how likely beside the others: an act made for this very day comes round three times as often */
  private _weight(a: AnyAct): number { return (a.weight ?? 1) * (a.kind === this.fest || a.days?.includes(this.fest as FestId) ? 3 : 1); }
  /** the act that takes the centre of today's show: the globe on Christmas Eve, else one of the day's finales (the day's own first) */
  private _finale(midnight = false): AnyAct | null {
    if (!season) return null; // the animations have not come (yet): the show has its words and its fireworks, and no piece at its centre
    if (this.fest === 'xeve') return this._dead.has(TRACKER.id) ? null : (TRACKER as AnyAct);
    // (0.39.14) the stroke of midnight has the year written in sparklers; New Year's Eve before it has the globe that follows midnight round the world
    if (midnight) return ACTS.find((a) => a.id === 'fin-year' && !this._dead.has(a.id)) ?? null;
    if (this.fest === 'nye') return this._dead.has(NYGLOBE.id) ? null : (NYGLOBE as AnyAct);
    const all = ACTS.filter((a) => a.stage && this._fits(a, 'show') && a.id !== NYGLOBE.id), own = all.filter((a) => a.kind === this.fest || a.days?.includes(this.fest as FestId) || (a.kind === 'ny' && !a.days));
    // on New Year's Day, while midnight is still on its way round the rest of the world, the globe takes its turn with the day's pieces
    if (this.fest === 'nyd' && own.length && !this._dead.has(NYGLOBE.id) && yearAt(new Date()).phase === 'home') own.push(NYGLOBE as AnyAct);
    // the day's own morning piece comes first (the toys waking on Christmas morning, the year's first sunrise); after that no piece plays twice running
    const from = own.length ? own : all, first = !this._lastFin && new Date().getHours() < 12 ? from.find((a) => a.id === MORNING_FIRST[this.fest]) : undefined, fresh = from.filter((a) => a.id !== this._lastFin);
    return first ?? (fresh.length ? pick(fresh) : from.length ? pick(from) : null);
  }
  /** what could play now in a mode (the tests) */
  pool(mode: Mode): string[] { return ACTS.filter((a) => this._fits(a, mode)).map((a) => a.id); }
  /** (0.39.11) something of the page's own (a timer, a medicine, the next event) reaches into the stretch of the header where some acts hang: those acts wait */
  private _topBusy(): boolean {
    try { const root = this.getRootNode() as ShadowRoot, me = this.getBoundingClientRect(); for (const c of Array.from(root.querySelectorAll?.('header .cap:not(.fpcap)') ?? [])) { const b = c.getBoundingClientRect(); if (b.width > 0 && b.right > me.left + me.width * 0.58 && b.left < me.left + me.width * 0.88) return true; } } catch { /* nothing to measure: nothing waits */ }
    return false;
  }
  /** what could start on a page this minute: the pool, less the acts that would hang over a chip (the tests) */
  pickable(): string[] { const busy = this._topBusy(); return ACTS.filter((a) => a.ms !== Infinity && !a.stage && this._fits(a, 'page') && !(busy && TOP_ACTS.has(a.id))).map((a) => a.id); }
  get topBusy(): boolean { return this._topBusy(); }
  private _stage(t: number, dt: number, mode: Mode): Stage {
    const s = this._stg ?? (this._stg = {
      pic: (id: string, svg: string, w: number, h: number, x = 0, y = 0) => this._pic(id, svg, w, h, x, y),
      dust: (x: number, y: number, n = 3) => { if (this._dots.length > 560) return; for (let i = 0; i < n; i++) this._dots.push({ x, y, vx: rnd(-48, 48), vy: rnd(-52, 40), age: 0, life: rnd(0.6, 1.2), c: i % 3 ? '#ffd23f' : pick(this._colours), w: rnd(3, 5.5) * this._k, g: 60 }); },
      sound: (id: 'found' | 'jingle' | 'pop') => { const n = performance.now(); if (!this._touching || this.auto || n - this._soundAt < 700) return; /* (0.39.8) an act makes no sound by itself, only when it is touched; a number that started by itself over the screensaver is silent even then */ this._soundAt = n; this.dispatchEvent(new CustomEvent('party-sound', { detail: id })); }
    } as Stage);
    return Object.assign(s, { g: this._g!, w: this._w, h: this._h, k: this._k, t, dt, mode, look: this.look, fest: this.fest, phone: this.phone, dpr: this._dpr, home: this.home ?? undefined });
  }
  /** a drawing an act asks for by name: made once, then kept as a bitmap (a vector picture drawn afresh every frame is slow) */
  private _pic(id: string, inner: string, w: number, h: number, x: number, y: number): CanvasImageSource | null {
    const have = this._pics.get(id); if (have !== undefined) return have;
    this._pics.set(id, null); const i = new Image();
    i.onload = () => { let out: CanvasImageSource = i; if (!this.phone) { try { const c = document.createElement('canvas'); c.width = Math.ceil(w * 2); c.height = Math.ceil(h * 2); const g = c.getContext('2d'); if (g) { g.drawImage(i, 0, 0, c.width, c.height); out = c; } } catch { out = i; } } this._pics.set(id, out); this._go(); };
    i.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w * 2}" height="${h * 2}">${inner}</svg>`)}`;
    return null;
  }
  private _begin(a: AnyAct, s: Stage): Playing | null { try { return { act: a, st: a.start(s) as unknown, t0: s.t }; } catch { this._drop(a); return null; } }
  /** the stage is set again: for a page, for the picture, for the night, for the show (or cleared: `mode` empty) */
  private _cast(mode: Mode | '', t: number, dt: number): void {
    if (mode === this._mode && mode !== '') return;
    this._mode = mode; this._stay = []; this._turn = null; this._slow = 0; if (!mode) return;
    const s = this._stage(t, dt, mode);
    this._nextAct = t + (mode === 'show' ? 250 : mode === 'art' ? 2_500 : mode === 'night' ? 4_000 : 6_000);
    const sg = mode === 'show' ? this._stageAct : null;
    if (sg && sg.ms !== Infinity) { this._turn = this._begin(sg, s); this._nextAct = 9e11; }
    const stay = mode === 'show' ? (sg && sg.ms === Infinity ? [sg] : []) : ACTS.filter((x) => x.ms === Infinity && this._fits(x, mode));
    if (season && mode === 'art' && this.fest === 'xeve' && !this.phone && !this._dead.has(MINI.id)) stay.push(MINI);
    if (season && mode === 'art' && (this.fest === 'nye' || this.fest === 'nyd') && !this.phone && !this._dead.has(NYMINI.id)) stay.push(NYMINI);
    for (const a of stay) { const p = this._begin(a, s); if (p) this._stay.push(p); }
  }
  private _acts(g: CanvasRenderingContext2D, t: number, dt: number, mode: Mode): void {
    const s = this._stage(t, dt, mode);
    if (this._turn && t - this._turn.t0 >= this._turn.act.ms) { this._turn = null; this._nextAct = t + (mode === 'show' ? 9e11 : mode === 'art' ? rnd(3_500, 8_000) : mode === 'night' ? rnd(15_000, 30_000) : rnd(5_000, 11_000)); }
    // one performance at a time, never over the visitor who peeks in or the sleigh going by, and none beside the globe
    if (!this._turn && t >= this._nextAct && !this._guest && !this._ride && !(mode === 'show' && this._stageAct)) {
      const busy = mode === 'page' && this._topBusy(), pool = ACTS.filter((a) => a.ms !== Infinity && !a.stage && this._fits(a, mode) && !(busy && TOP_ACTS.has(a.id))), fresh = pool.filter((a) => !this._lately.includes(a.id)), from = fresh.length ? fresh : pool;
      if (from.length) {
        let r = Math.random() * from.reduce((n, a) => n + this._weight(a), 0); const a = from.find((x) => (r -= this._weight(x)) <= 0) ?? from[0];
        this._turn = this._begin(a, s); this._lately = [...this._lately, a.id].slice(-Math.max(0, Math.min(6, pool.length - 1)));
        // the show waits for its act to finish (within reason)
        if (this._turn && mode === 'show') { const ms = Math.min(SHOW_MAX_MS, Math.max(this._showEnd - performance.now(), a.ms + 600)); clearTimeout(this._showT); this._showEnd = performance.now() + ms; this._showT = window.setTimeout(() => this.shut(true), ms); }
      } else this._nextAct = t + 30_000;
    }
    { const want = this._turn && NEAR_GLOBE.has(this._turn.act.id) ? 0 : 1; this._mini += Math.max(-dt * 2.6, Math.min(dt * 2.6, want - this._mini)); const e = this._mini; miniScale = e * e * (3 - 2 * e); }
    const t0 = performance.now(); let n = 0;
    for (const p of [this._turn, ...this._stay]) {
      if (!p) continue; n++; g.save();
      try { p.act.draw(s, t - p.t0, p.st); g.restore(); }
      catch { for (let i = 0; i < 24; i++) g.restore(); g.setTransform(this._dpr, 0, 0, this._dpr, 0, 0); this._drop(p.act); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.shadowBlur = 0; g.shadowColor = 'transparent';
    }
    // a performance that keeps the frames late on this screen is not asked for again (the lights and the snow carry on)
    // (counted in thirtieths of a second, as when every frame was one: a slow frame is one, a quick frame takes off the time it stood for)
    if (n && performance.now() - t0 > SLOW_MS) { if (++this._slow >= 10 && this._turn) { this._drop(this._turn.act); this._slow = 0; } } else if (this._slow) this._slow = Math.max(0, this._slow - Math.min(1, dt * 30));
  }
  /** a touch-free way to see one act now (the tests, and `?act=` in the preview) */
  rehearse(id: string): boolean {
    const a = [...ACTS, TRACKER as AnyAct, NYGLOBE as AnyAct].find((x) => x.id === id), s = this._stg; if (!a || !s || !this._ensure()) return false;
    const p = this._begin(a, { ...s, t: performance.now() }); if (!p) return false; if (a.ms === Infinity) this._stay = [...this._stay.filter((x) => x.act !== a), p]; else this._turn = p; this._go(); return true;
  }
  /** what is playing now (the tests) */
  get playing(): string[] { return [this._turn, ...this._stay].filter(Boolean).map((p) => p!.act.id); }
  get dropped(): string[] { return [...this._dead]; }
  /** Christmas only: snow settled along the top of the page's panels, deeper as Christmas Eve goes on (found again a couple of times a second) */
  private _snowcaps(g: CanvasRenderingContext2D, t: number): void {
    if (!this._santa || this.phone) { if (this._caps.length) { this._caps = []; try { this._air?.ledges([]); } catch { /* */ } } return; }
    if (t - this._capsAt > CAPS_MS) {
      this._capsAt = t; const root = this.getRootNode() as ShadowRoot | Document, r0 = this.getBoundingClientRect(), body = root.querySelector('.fh > .body'), out: typeof this._caps = [], seen: Element[] = [];
      for (const c of body ? [...body.children] : []) {
        const sc: ParentNode = (c as HTMLElement).shadowRoot ?? c, all = [...(c.matches('.glass, .card, section') ? [c] : []), ...sc.querySelectorAll('.glass, .card, section')];
        for (const n of all) {
          if (out.length >= 8) break; const b = n.getBoundingClientRect();
          if (b.width < 170 || b.height < 60 || b.width * b.height < this._w * this._h * 0.012 || seen.some((p) => p.contains(n))) continue; seen.push(n);
          const x = b.left - r0.left, y = b.top - r0.top; if (y < 44 * this._k || y > this._h - 70 * this._k) continue;
          const was = this._caps.find((q) => Math.abs(q.x - x) < 2 && Math.abs(q.y - y) < 2 && Math.abs(q.w - b.width) < 2);
          out.push({ x, y, w: b.width, r: Math.min(40, parseFloat(getComputedStyle(n).borderTopLeftRadius) || 0), born: was?.born ?? t });
        }
      }
      this._caps = out; try { this._air?.ledges(out); } catch { /* nowhere to land, then */ }
    }
    if (!this._caps.length) return;
    const d = new Date(), k = this._k, deep = this.fest === 'xmas' ? 1 : Math.max(0.62, Math.min(1, (d.getHours() + d.getMinutes() / 60 - 5) / 15));
    g.lineJoin = 'round'; g.lineWidth = 1.2;
    for (const c of this._caps) {
      const a = Math.min(1, (t - c.born) / 800); if (a <= 0) continue;
      const x0 = c.x + c.r * 0.42, x1 = c.x + c.w - c.r * 0.42, n = Math.max(5, Math.round((x1 - x0) / (40 * k))), hgt = 25 * k * deep * a, y0 = c.y + 2, sd = c.x * 0.013 + c.y * 0.007, step = (x1 - x0) / n;
      const top = (i: number): [number, number] => { const u = i / n, lip = Math.min(1, Math.sin(u * Math.PI) * 4); return [x0 + u * (x1 - x0), y0 - hgt * lip * (0.6 + 0.27 * Math.sin(i * 1.7 + sd) + 0.13 * Math.sin(i * 3.3 + sd * 2))]; };
      const trace = (dy: number): void => {
        g.beginPath(); g.moveTo(x0, y0 + dy); let p = top(0);
        for (let i = 1; i <= n; i++) { const q = top(i); g.quadraticCurveTo(p[0], p[1] + dy, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + dy); p = q; }
        g.lineTo(x1, y0 + dy);
        // the underside: the panel's edge, with a soft lip of snow hanging over it here and there
        for (let i = n - 1; i >= 0; i--) { const x = x0 + i * step, hang = (Math.sin(i * 2.3 + sd * 3) > 0.2 ? 7 : 2) * k * deep * a; g.quadraticCurveTo(x + step / 2, y0 + dy + hang, x, y0 + dy + 0.5); }
        g.closePath();
      };
      // a blue shade under it, so white snow reads on a white panel; then the snow; then a glint or two
      g.globalAlpha = 0.55 * a; g.fillStyle = this.dark ? 'rgba(10,20,50,.8)' : 'rgba(108,160,224,.85)'; trace(3.2 * k); g.fill();
      g.globalAlpha = a; g.fillStyle = this.dark ? '#e6efff' : '#ffffff'; g.strokeStyle = this.dark ? 'rgba(20,40,80,.55)' : 'rgba(84,132,196,.6)'; trace(0); g.fill(); g.stroke();
      for (let i = 1; i < n; i += 3) { const q = top(i), tw = Math.sin(t / 700 + i * 2.1 + sd * 5); if (tw < 0.55) continue; const z = (tw - 0.55) * 9 * k; g.globalAlpha = a * 0.9; g.fillStyle = this.dark ? '#ffffff' : '#bfe0ff'; g.beginPath(); g.moveTo(q[0], q[1] - 3 * k - z); g.lineTo(q[0] + z * 0.28, q[1] - 3 * k); g.lineTo(q[0] + z, q[1] - 3 * k + 0.01); g.lineTo(q[0] + z * 0.28, q[1] - 3 * k + z * 0.28); g.lineTo(q[0], q[1] - 3 * k + z); g.lineTo(q[0] - z * 0.28, q[1] - 3 * k + z * 0.28); g.lineTo(q[0] - z, q[1] - 3 * k); g.lineTo(q[0] - z * 0.28, q[1] - 3 * k - z * 0.28); g.closePath(); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  /** Santa hats (party hats at New Year) on the children's faces in the dock and on a child's own page: found again a few times a second */
  private _wear(g: CanvasRenderingContext2D, t: number): void {
    if (t - this._headsAt > HEADS_MS) {
      this._headsAt = t; const root = this.getRootNode() as ShadowRoot | Document, r0 = this.getBoundingClientRect(), out: { x: number; y: number; w: number }[] = [];
      const els: Element[] = [...root.querySelectorAll('nav.dock .kidbtn .avatar')]; const hero = root.querySelector('fh-kid')?.shadowRoot?.querySelector('.avbtn svg, .avbtn .avwrap'); if (hero) els.push(hero);
      for (const e of els) { const r = e.getBoundingClientRect(); if (r.width > 8 && r.height > 8 && r.bottom > r0.top && r.top < r0.bottom) out.push({ x: r.left - r0.left + r.width / 2, y: r.top - r0.top, w: Math.min(r.width, r.height) }); }
      this._heads = out;
    }
    if (!this._heads.length) return;
    if (!this._hats.length) this._hats = [sprite(96, this._dpr, santaHat), sprite(96, this._dpr, partyHat)];
    const hat = this._hats[this._ny ? 1 : 0];
    for (const [i, h] of this._heads.entries()) { const w = Math.max(26, Math.min(150, h.w * 0.98)), big = h.w > 90; g.save(); g.translate(h.x + h.w * (this._ny ? 0 : 0.03), h.y + h.w * (big ? 0.2 : 0.05)); g.rotate((this._ny ? -0.12 : -0.2) + Math.sin(t / 900 + i * 1.7) * 0.035); g.drawImage(hat, -w / 2, -w * (this._ny ? 0.86 : 0.74), w, w); g.restore(); }
  }
  /** over the night's dimmed picture the whole layer is faint */
  private _canvasDim(a: number): void { const c = this._g!.canvas, v = a === 1 ? '' : String(a); if (c.style.opacity !== v) c.style.opacity = v; }
  /** Christmas only: snow that gathers along the foot of the screen, a little deeper every hour of Christmas Eve, clear of the dock's words */
  private _drift(g: CanvasRenderingContext2D): void {
    if (!this._santa) return; const d = new Date(), k = this._k, W = this._w, H = this._h, deep = (this.fest === 'xmas' ? 1 : Math.max(0.25, Math.min(1, (d.getHours() + d.getMinutes() / 60 - 5) / 15))) * 24 * k;
    // (0.39.15) the bank with its soft shade is painted once and kept as a picture, and painted again when it grows: a blurred shadow the width of the screen every frame is slow
    const d0 = this._dpr, top = Math.ceil((deep + 12 * k + 4) * d0) / d0, key = `${W}|${H}|${k}|${d0}|${this.look}|${deep.toFixed(2)}`; let b = this._bank;
    if (!b || b.key !== key) {
      b = null; try { const c = document.createElement('canvas'); c.width = Math.round(W * d0); c.height = Math.round(top * d0); const q = c.getContext('2d'); if (q) { q.setTransform(d0, 0, 0, d0, 0, (top - H) * d0); this._bankPath(q, W, H, deep, k); b = { key, c, pad: top }; } } catch { b = null; }
      this._bank = b;
    }
    if (b) g.drawImage(b.c, 0, H - b.pad, b.c.width / d0, b.pad); else this._bankPath(g, W, H, deep, k);
  }
  private _bankPath(g: CanvasRenderingContext2D, W: number, H: number, deep: number, k: number): void {
    g.beginPath(); g.moveTo(0, H + 2); g.lineTo(0, H - deep * 0.9); for (let i = 0; i <= 24; i++) g.lineTo((i / 24) * W, H - deep * (0.62 + 0.24 * Math.sin(i * 1.13) + 0.14 * Math.sin(i * 2.9 + 1))); g.lineTo(W, H + 2); g.closePath();
    g.globalAlpha = this.look === 'obsidian' ? 0.28 : 0.94; g.fillStyle = this.look === 'obsidian' ? '#9bd4ff' : '#ffffff'; g.shadowColor = 'rgba(38,98,170,.55)'; g.shadowBlur = 5 * k; g.fill(); g.shadowBlur = 0; g.shadowColor = 'transparent'; g.globalAlpha = 1;
  }
  /** a string of coloured lights looped along the top edge, and down the sides during the show */
  private _lights(g: CanvasRenderingContext2D, t: number): void {
    if (!this._lampOff) { try {
      const kind = this.look === 'obsidian' ? 'amber' as const : this.look === 'fridge' || this.look === 'sports' ? 'flag' as const : this.look === 'orbit' ? 'orb' as const : 'bulb' as const, c = this._colours, dark = this._behindDark, top = this.phone ? this._sat : 0;
      const key = `${this._w}|${this._k}|${top}|${this._dpr}|${kind}|${dark}|${c.join()}`, o = { w: this._w, k: this._k, top, dpr: this._dpr, kind, colours: c, dark };
      if (!this._lamp) { this._lamp = new Lights(o); this._lampKey = key; } else if (key !== this._lampKey) { this._lamp.resize(o); this._lampKey = key; }
      this._lamp.draw(g, t, !t); return;
    } catch { this._lampOff = true; this._lamp = null; } }
    const k = this._k, span = 176 * k, n = Math.max(2, Math.round(this._w / span)), sp = this._w / n, drop = 20 * k, c = this._colours, top = this.phone ? this._sat : 0;
    const kind = this.look === 'fridge' || this.look === 'sports' ? 'flag' : this.look === 'orbit' ? 'orb' : 'bulb';
    g.strokeStyle = this.look === 'obsidian' ? 'rgba(255,176,46,.45)' : kind === 'flag' ? '#8a5a2b' : kind === 'orb' ? 'rgba(125,211,252,.6)' : '#14532d'; g.lineWidth = 2 * k; g.beginPath(); for (let i = 0; i < n; i++) { g.moveTo(i * sp, top - 1); g.quadraticCurveTo((i + 0.5) * sp, top + drop * 2, (i + 1) * sp, top - 1); } g.stroke();
    for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const u = (j + 0.5) / 5, x = (i + u) * sp, y = top - 1 + 4 * u * (1 - u) * drop, on = t ? 0.55 + 0.45 * Math.sin(t / 420 + (i * 5 + j) * 2.1) : 1, col = c[(i * 5 + j) % c.length];
      if (kind === 'flag') { // paper pennants that flutter
        g.save(); g.translate(x, y); g.rotate(t ? Math.sin(t / 520 + (i * 5 + j) * 1.3) * 0.17 : 0); g.fillStyle = col; g.beginPath(); g.moveTo(-10 * k, -1); g.lineTo(10 * k, -1); g.lineTo(0, 19 * k); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1; g.stroke(); g.restore(); continue; }
      if (kind === 'orb') { // glowing orbs, each with a ring
        g.globalAlpha = 0.22 * on; g.fillStyle = col; g.beginPath(); g.arc(x, y + 8 * k, 13 * k, 0, 7); g.fill(); g.globalAlpha = 0.6 + 0.4 * on; g.beginPath(); g.arc(x, y + 8 * k, 5.2 * k, 0, 7); g.fill();
        g.strokeStyle = col; g.lineWidth = 1.2 * k; g.globalAlpha = 0.5 * on; g.beginPath(); g.ellipse(x, y + 8 * k, 9.5 * k, 3 * k, -0.4, 0, 7); g.stroke(); g.globalAlpha = 1; continue; }
      g.globalAlpha = 0.28 * on; g.fillStyle = col; g.beginPath(); g.arc(x, y + 7 * k, 11 * k, 0, 7); g.fill();
      g.globalAlpha = 0.55 + 0.45 * on; g.beginPath(); g.ellipse(x, y + 7 * k, 4.4 * k, 6.6 * k, 0, 0, 7); g.fill(); if (col === '#ffffff') { g.strokeStyle = 'rgba(38,98,170,.55)'; g.lineWidth = 1; g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = '#14532d'; g.fillRect(x - 2.4 * k, y - 1 * k, 4.8 * k, 3.6 * k); }
    g.globalAlpha = 1;
  }
  private _move(g: CanvasRenderingContext2D, t: number, dt: number): void {
    const s = this._sprites!, W = this._w, H = this._h, k = this._k, show = this.showing, live = !this.hold, dim = this.art && this.night;
    // what falls: a scattering over the page, a proper fall in the show
    const falling = this._pieces.length - this._finite, airy = this._airy, want = !live ? 0 : airy ? (show ? (this._stageAct ? 5 : this.phone ? 8 : 16) : dim ? 0 : this.phone ? 3 : this.art ? 5 : 7) : show ? (this._stageAct ? 20 : this.phone ? 26 : 70) : dim ? 12 : this._summer ? (this.phone ? 6 : 14) : this.phone ? 12 : this.art ? 26 : 34;
    // (0.39.15) with real snow or paper in the air, the old pieces that still fall are the few ornaments among it: a star, a bauble, a candy cane (and the presents in the show)
    const fall = !airy ? (dim && !this._ny ? s.fall.slice(0, 4) : s.fall) : this._ny ? s.fall.slice(0, 2) : this.look === 'obsidian' ? s.fall.slice(3) : s.fall.slice(4);
    if (falling < want && odds(show ? 0.9 : 0.35, dt)) { const gift = show && !this._stageAct && !this._ny && this.look !== 'obsidian' && Math.random() < 0.2; this._add(pick(gift ? s.gifts : fall), { x: rnd(-0.02, 1.02) * W, y: -40 * k, vy: rnd(38, 82) * k * (show ? 2.1 : dim ? 0.5 : 1), sway: rnd(10, 34) * k, vr: rnd(-1.1, 1.1), k: rnd(0.55, 1), a: show ? (this._stageAct ? 0.8 : 1) : dim && !this._ny ? 0.3 : 0.88, r: gift ? rnd(-0.4, 0.4) : rnd(0, 6.3), flip: this._ny }); }
    { const ps = this._pieces, foot = H + 60 * k; let n = 0, fin = 0; // (moved, and kept in place: no new array every frame)
      for (const p of ps) { p.age += dt; p.vy += p.g * dt; if (p.g) p.vx *= 1 - 0.9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; if (!live && p.life === Infinity) p.life = p.age + 0.35; if (p.age < p.life && p.y < foot) { ps[n++] = p; if (p.life !== Infinity) fin++; } }
      ps.length = n; this._finite = fin; }
    // who goes by: the sleigh or a firework (and at New Year a kangaroo in a party hat), every half-minute or so
    if (live && t > this._nextRide && !this._ride && !this._turn && !(dim && !this._ny) && !(this.art && this._stay.length)) {
      const chars = this.look !== 'obsidian';
      if (chars && (this._santa || (this._ny && !show && Math.random() < 0.35))) this._ride = { t, ms: show ? 6_500 : dim ? 24_000 : 10_500, dir: 1, y: show ? H * 0.17 : dim ? rnd(0.1, 0.22) * H : rnd(0.2, 0.42) * H, k: k * (show ? 1.75 : dim ? 0.42 : 1.15), kind: this._ny ? 'roo' : 'sleigh' };
      else if (!show && !this._summer) { const n = this.phone ? 2 : 4; for (let i = 0; i < n; i++) window.setTimeout(() => this._launch(1), i * 480); }
      this._nextRide = t + (show ? 60_000 : dim ? 150_000 : this.art ? 75_000 : 38_000) + Math.random() * 12_000;
    }
    // someone peeks in: a quokka over the foot of the screen, or a possum down from the lights (Christmas, on the pages, not under the show)
    if (live && !show && !this.art && !this._ny && this.look !== 'obsidian' && t > this._nextGuest && !this._guest && !this._turn) { const q = !this.phone && Math.random() < 0.5; this._guest = { kind: q ? 'quokka' : 'possum', t, ms: 8_500, x: q ? (Math.random() < 0.5 ? 62 * k : W - 62 * k) : W * (this.phone ? 0.52 : rnd(0.57, 0.66)), found: 0 }; this._nextGuest = t + rnd(24_000, 44_000); }
    if (this._guest) { if (show) this._guest = null; else this._drawGuest(g, t); }
    this._fall(g, t, dt, live, show, dim);
    if (live && show && !this._stageAct && (this._ny || this.look === 'obsidian') && t > this._nextShell) { const real = !this._fwOff; if (!real || (this._fw?.count ?? 0) < (this.phone ? 320 : 900)) this._launch(real ? rnd(0.7, 1.15) : 1.35); this._nextShell = t + (real ? rnd(420, 950) : rnd(260, 620)); }
    if (this._fw) { try { this._fire(); this._fw?.step(dt, t); this._fw?.draw(g); } catch { this._fwOff = true; this._fw = null; } }
    if (this._shells.length) { g.lineCap = 'round'; for (const q of this._shells) { q.y += q.vy * dt; q.vy += H * 0.75 * dt; g.strokeStyle = q.c[0]; g.lineWidth = 3.5 * k; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x, q.y + 20 * k); g.stroke(); if (q.vy > -H * 0.14 || q.y < q.ty) { q.vy = 1e6; this._blow(q); } } this._shells = this._shells.filter((q) => q.vy < 1e5); }
    if (this._dots.length) { g.lineCap = 'round'; const drag = 1 - 1.5 * dt; for (const d of this._dots) { d.age += dt; d.vx *= drag; d.vy = d.vy * drag + d.g * dt; d.x += d.vx * dt; d.y += d.vy * dt; const u = d.age / d.life; if (u >= 1) continue; g.globalAlpha = u < 0.55 ? 1 : (1 - u) / 0.45; g.strokeStyle = d.c; g.lineWidth = d.w * (1 - u * 0.5); g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x - d.vx * 0.05, d.y - d.vy * 0.05); g.stroke(); } g.globalAlpha = 1; this._dots = this._dots.filter((d) => d.age < d.life); }
    if (this._ride) this._drawRide(g, t, dt);
    for (const p of this._pieces) { const w = (p.s.width / this._dpr) * p.k, h = (p.s.height / this._dpr) * p.k, x = p.x + (p.sway ? Math.sin(p.age * 1.1 + p.ph) * p.sway : 0), end = p.life - p.age; g.save(); g.globalAlpha = p.a * Math.min(1, end / 0.35); g.translate(x, p.y); g.rotate(p.r); if (p.flip) g.scale(1, Math.cos(p.age * 5 + p.ph)); g.drawImage(p.s, -w / 2, -h / 2, w, h); g.restore(); }
  }
  /** a few shells one after another: the new year has just reached somewhere */
  private _volley(n: number): void { for (let i = 0; i < n; i++) window.setTimeout(() => this._launch(rnd(0.75, 1.1)), i * 380 + rnd(0, 160)); }
  private _launch(big: number): void { if (this.hold || !this.isConnected || this._still) return;
    const f = this._fire(); if (f) { try { f.launch(this.look === 'obsidian' ? { big, colours: this._colours } : { big }); this._go(); return; } catch { this._fwOff = true; this._fw = null; } }
    const H = this._h, c = this._colours; this._shells.push({ x: rnd(0.1, 0.9) * this._w, y: H + 10, ty: rnd(0.12, 0.34) * H, vy: -rnd(1.05, 1.2) * H, c: [pick(c), pick(c)], big }); this._go(); }
  private _blow(q: Shell): void {
    const n = Math.round((this.phone ? 34 : 62) * Math.min(1.2, q.big)), v = 300 * this._k * q.big; if (this._dots.length > 640) return;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = v * (i % 3 ? rnd(0.82, 1.04) : rnd(0.35, 0.6)); this._dots.push({ x: q.x, y: q.y, vx: Math.cos(a) * r, vy: Math.sin(a) * r, age: 0, life: rnd(1.1, 1.8), c: i % 3 ? q.c[0] : q.c[1], w: 3.6 * this._k * q.big, g: 90 * this._k }); }
  }
  private _drawRide(g: CanvasRenderingContext2D, t: number, dt: number): void {
    const r = this._ride!, u = (t - r.t) / r.ms, z = r.k, img = this._img, long = r.kind === 'sleigh' ? 640 * z : 134 * z; if (u >= 1) { this._ride = null; return; }
    const x = -long + u * (this._w + long * 1.1), y = r.y - Math.sin(u * Math.PI) * this._h * 0.06;
    const draw = (i: HTMLImageElement, dx: number, dy: number, w: number, h: number, a = 0): void => { if (!ready(i)) return; g.save(); g.translate(x + (dx + w / 2) * z, y + (dy + h / 2) * z); g.rotate(a); g.drawImage(i, (-w / 2) * z, (-h / 2) * z, w * z, h * z); g.restore(); };
    if (r.kind === 'roo') { const hop = Math.abs(Math.sin(t / 260)); g.save(); const yy = this._h - 210 * z - hop * 120 * z; if (ready(img.party)) { g.translate(x + 67 * z, yy + 61 * z); g.rotate(-0.25 + hop * 0.3); g.drawImage(img.party, -67 * z, -61 * z, 134 * z, 122 * z); } g.restore(); if (odds(0.6, dt)) this._spark(x + 100 * z, yy); return; }
    const leap = (i: number): number => Math.sin(t / 190 + i * 1.7);
    g.strokeStyle = '#d9a520'; g.lineWidth = 2.4 * z; g.beginPath(); g.moveTo(x + 172 * z, y + 74 * z); g.quadraticCurveTo(x + 330 * z, y + 104 * z, x + 575 * z, y + (52 + leap(2) * 6) * z); g.stroke();
    draw(img.sleigh, 0, leap(5) * 3, 214, 162, leap(5) * 0.015);
    [[210, 14, 'roo'], [340, 2, 'roo'], [470, -8, 'lead']].forEach(([dx, dy, n], i) => draw(img[n as string], dx as number, (dy as number) - leap(i) * 13, 134, 122, -leap(i) * 0.12));
    if (odds(0.8, dt)) this._spark(x + 20 * z, y + 120 * z);
  }
  private _drawGuest(g: CanvasRenderingContext2D, t: number): void {
    const v = this._guest!, k = this._k, i = this._img[v.kind], age = t - v.t, left = v.found ? 700 - (t - v.found) : v.ms - age; if (left <= 0) { this._guest = null; return; } if (!ready(i)) return;
    const ease = (x: number): number => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3, up = Math.min(ease(age / 700), ease(left / 600)), hop = v.found ? Math.sin(Math.min(1, (t - v.found) / 300) * Math.PI) * 26 * k : 0;
    g.save(); if (v.kind === 'quokka') { const w = 118 * k, h = w * 146 / 168; g.translate(v.x, this._h - h * 0.8 * up - hop + h / 2); g.rotate(Math.sin(t / 420) * 0.07); g.drawImage(i, -w / 2, -h / 2, w, h); }
    else { const w = 92 * k, h = w * 190 / 118; g.translate(v.x, -h * 1.02 * (1 - up) + hop * 0.6); g.rotate(Math.sin(t / 620) * 0.13); g.drawImage(i, -w / 2, -4 * k, w, h); } g.restore();
  }
  /** the trail of gold behind what goes by */
  private _spark(x: number, y: number): void { for (let i = 0; i < 2; i++) this._dots.push({ x: x + rnd(-14, 14) * this._k, y: y + rnd(-10, 14) * this._k, vx: rnd(-60, 10), vy: rnd(-10, 50), age: 0, life: rnd(0.7, 1.5), c: pick(['#ffd23f', '#ffb703', '#ff9f43']), w: 3.4 * this._k, g: 40 }); }

  render(): TemplateResult {
    const s = this._show, c = this.look === 'obsidian' ? ['#ffb02e', '#ffe3ad'] : this._ny ? NY : ['#ff5a66', '#ffd23f', '#5fe39a', '#ffffff']; let i = 0;
    // (LIVE: what the panel raises by itself runs on an untouched panel, and over the screensaver)
    const run = 'animation-play-state: running !important', globe = !!s && !!this._stageAct, sa = s && this._globe ? (this.fest === 'xeve' ? santaAt(new Date()) : yearAt(new Date())) : null;
    return html`<canvas aria-hidden="true"></canvas>
      ${s ? html`<div class="show" ?data-closing=${s.closing} ?data-globe=${globe} ?data-fin=${globe && !sa} ?data-auto=${this._auto} role="status" aria-label=${`${s.words} ${sa ? `${sa.line} ${sa.sub}` : s.sub}`} style=${run} @pointerdown=${(e: PointerEvent) => { e.stopPropagation(); if (!this._showTap(e)) this.shut(); }} @click=${(e: Event) => e.stopPropagation()}>
        <p class="big" ?data-long=${s.words.length > 16} aria-hidden="true">${s.words.split(' ').map((w) => html`<span class="w">${[...w].map((l) => { const n = i++; return html`<span class="l" style=${`--i:${n};--c:${c[n % c.length]};${run}`}>${l}</span>`; })}</span>`)}</p>
        ${sa ? html`<span class="where" aria-hidden="true" style=${run}><b>${sa.line}</b><span>${sa.sub}</span></span>` : globe ? html`<span class="where" aria-hidden="true" style=${run}><b>${s.sub}</b></span>` : html`<span class="sub" ?data-long=${s.sub.length > 30} aria-hidden="true" style=${run}>${s.sub}</span>`}<span class="hint" aria-hidden="true">${sa ? 'Spin the globe, or tap outside it to go back' : globe ? 'Touch it! Tap outside to go back' : 'Tap to go back'}</span></div>` : nothing}
      ${this._flash && this._count === null && !s ? html`<div class="flash" aria-hidden="true" style=${run}><b>${this._flash.split('|')[0]}</b><span>${this._flash.split('|')[1]}</span></div>` : nothing}
      ${this._count !== null ? html`<div class="count" ?data-early=${this._count > 10} ?data-kid=${this._kid} ?data-our=${this._our} aria-hidden="true">${this._our && this._count <= 10 ? html`<span class="kw">Our New Year in…</span>` : nothing}${this._kid ? html`<span class="kw">${this._kidYear} is about to reach</span><span class="kp">${this._kidWhere}</span>` : nothing}${keyed(this._count, html`<b style=${run}>${this._count}</b>`)}${this._count > 10 ? html`<span>${this._our ? 'seconds to our New Year!' : 'seconds to go!'}</span>` : nothing}</div>` : nothing}`;
  }
}
if (!customElements.get('fh-party')) customElements.define('fh-party', FhParty);
try { (globalThis as { fhParty?: unknown }).fhParty = { festOn, festSub, festHead, oursLeft, oursClock, oursWords, nearMidnight, santaNight, SANTA, CRACKERS, crackerAt, renderTune, TUNE_IDS, tuneLength, santaAt, yearAt, loadActs, actsReady, get ACT_IDS(): string[] { return season ? [...ACTS.map((a) => a.id), TRACKER.id, NYGLOBE.id] : []; } }; } catch { /* no window */ }
