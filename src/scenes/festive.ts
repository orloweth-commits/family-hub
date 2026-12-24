import { css, html, svg, type TemplateResult } from 'lit';
import type { Visitor } from './types';

/**
 * Christmas and New Year visitors, a few for each world, drawn the way that world is drawn.
 * They only come on the days themselves (`festiveOn`): `src/ambient.ts` puts them in front of the world's own cast on those days
 * and leaves everything alone on every other day. No words, nobody frightening, transform and opacity only.
 * Helper classes start `fx-`; a world's own extras start with its prefix and an `x` (`gdx-`, `obx-`, `frx-`).
 */
type Day = { month: number; date: number };
/** Christmas Eve and Christmas Day; New Year's Eve and New Year's Day */
export const festiveOn = (c: Day): 'xmas' | 'ny' | null => (c.month === 12 && (c.date === 24 || c.date === 25) ? 'xmas' : (c.month === 12 && c.date === 31) || (c.month === 1 && c.date === 1) ? 'ny' : null);
const xmas = (c: Day): boolean => festiveOn(c) === 'xmas';
const ny = (c: Day): boolean => festiveOn(c) === 'ny';

const RED = '#d6332f', DRED = '#b3262a', GRN = '#2f8f58', GOLD = '#f4c542', BLU = '#3a7bd0', INK = '#2b2f36';
const COLS = [RED, '#fffaf0', GRN, GOLD], PARTY = [GOLD, '#e2574c', '#4f9bd9', '#58b368', '#b67be0'];
const f1 = (n: number): string => n.toFixed(1);
/** a point on a sagging line from a to c (b pulls it down) */
const q2 = (a: number[], b: number[], c: number[], t: number): number[] => [0, 1].map((i) => (1 - t) * (1 - t) * a[i] + 2 * (1 - t) * t * b[i] + t * t * c[i]);
const starPath = (R: number, r = R * 0.45): string => Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r : R; return `${i ? 'L' : 'M'}${f1(Math.cos(a) * q)} ${f1(Math.sin(a) * q)}`; }).join('') + 'z';

/* ---- things everyone wears or carries ---- */
/** a Santa hat, its brim centred on (x, y) and 22 wide at s = 1; `shade` is the class of the fold's shadow */
const hat = (x: number, y: number, s = 1, r = 0, shade = ''): TemplateResult => svg`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-9 0Q-9-13 1-17Q8-15 9 0z" fill=${RED}/><path d="M1-17Q-9-21-15-10L-11-8Q-7-15 3-13z" fill=${RED}/><path class=${shade} d="M-9 0Q-8-8-3-13Q-5-6-4 0z" fill=${DRED}/><rect x="-11" y="-3" width="22" height="6" rx="3" fill="#fff"/><circle cx="-13.5" cy="-8.500" r="3.4" fill="#fff"/></g>`;
/** a party hat, its rim centred on (x, y) */
const party = (x: number, y: number, s = 1, r = 0, a = GOLD, b = BLU): TemplateResult => svg`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-7 0L0-18 7 0z" fill=${a}/><path d="M-4.700-6h9.400l-1.600-4h-6.200z" fill=${b}/><path d="M-7 0h14l-1-2.500h-12z" fill=${b}/><circle cy="-19" r="2.600" fill="#fff"/></g>`;
/** a candy cane standing on (x, y), its hook to the right */
const cane = (x: number, y: number, s = 1, r = 0): TemplateResult => svg`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="none"><path d="M0 0v-24a6 6 0 0 1 12 0v3" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M0-2v-22a6 6 0 0 1 12 0v1" stroke=${RED} stroke-width="5" stroke-dasharray="4 5.500"/></g>`;
/** a wrapped present, its top left corner on (x, y) */
const gift = (x: number, y: number, w: number, h: number, a: string, b: string): TemplateResult => svg`<g transform="translate(${x} ${y})"><rect width=${w} height=${h} rx="1.500" fill=${a}/><rect x=${w / 2 - 1.6} width="3.200" height=${h} fill=${b}/><rect y=${h * 0.42} width=${w} height="2.600" fill=${b}/><path d="M${w / 2} 0q-6-7-8-2t8 2q6-7 8-2t-8 2z" fill=${b}/></g>`;
/** a curly streamer from (x, y) trailing left */
const streamer = (x: number, y: number, colour: string, d = 0): TemplateResult => svg`<g transform="translate(${x} ${y})"><path class="fx-wig" style="--o:100% 50%;--a:-9deg;--b:9deg;--p:.7s;animation-delay:${d}s" d="M0 0q-6-7-12 0t-12 0t-12 0t-10 2" fill="none" stroke=${colour} stroke-width="2" stroke-linecap="round"/></g>`;

/* ---- the beach (and Sunset) ---- */
const gull = (x: number, y: number, s: number, d: number, p: number, more: unknown = ''): TemplateResult => svg`<g transform="translate(${x} ${y}) scale(${s})"><g class="sea-beat" style="--p:${p}s;animation-delay:${d - 0.09}s"><path d="M4-2Q1-21-13-31Q-11-15-8-1z" fill="#8f9ba8"/></g><path d="M-13-1L-28-3-26 3-12 4z" fill="#fff"/><path d="M-16 1Q-8-8 6-7Q13-10 18-8Q22-6 21-3Q14 6 2 7Q-10 7-16 1z" fill="#fff"/><path d="M-15 2Q-2 9 14 3Q8 7 2 7Q-10 7-15 2z" fill="#d5dee8"/>${more}<path d="M20-6.500l8 2.300-8 1.700z" fill="#c8102e"/><circle cx="17" cy="-5.500" r=".9" fill="#2a2a2a"/><g class="sea-beat" style="--p:${p}s;animation-delay:${d}s"><path d="M6-3Q2-23-14-34Q-11-17-9-1z" fill="#b9c3cd"/><path d="M-8.500-25L-14-34-11.400-20z" fill="#1f2328"/><path d="M5-4Q3-14-3-22Q-3-12-4-2z" fill="#d3dae1"/></g></g>`;
const bunting = (a: number[], b: number[], c: number[], n: number): TemplateResult => svg`<path d="M${a[0]} ${a[1]}Q${b[0]} ${b[1]} ${c[0]} ${c[1]}" fill="none" stroke="#6b7783" stroke-width="1"/>${Array.from({ length: n }, (_, i) => { const [x, y] = q2(a, b, c, (i + 0.5) / n); return svg`<g transform="translate(${f1(x)} ${f1(y)})"><path class="sea-wig" style="--o:50% 0;--a:-9deg;--b:11deg;--p:.6s;animation-delay:${(-i * 0.17).toFixed(2)}s" d="M-7 0h14l-7 15z" fill=${COLS[i % 4]}/></g>`; })}`;

const SEA: Visitor[] = [
  // a pelican in a Santa hat tows a line of bunting across the sky
  { id: 'x-pelican', ms: 30000, move: 'across sea-soar', weight: 3, y: [2, 4], when: xmas, art: html`<svg viewBox="-262 -60 350 92" width="330" overflow="visible">${bunting([-44, 2], [-150, 44], [-256, 0], 9)}<g class="sea-wig" style="--o:100% 50%;--a:-14deg;--b:14deg;--p:.5s"><path d="M-256 0l-12-6 3 6-3 7z" fill=${RED}/></g>
    <g class="sea-beat" style="--p:4.3s;animation-delay:-.12s"><path d="M10-7Q2-40-28-50Q-22-28-12-5z" fill="#3a3f47"/></g><path d="M-30-3l-16-1 2 8 15 2z" fill="#262a30"/><path d="M-36 0Q-22-14 4-12Q22-12 30-4Q22 10 0 12Q-24 12-36 0z" fill="#fbfbf8"/><path d="M-33 2Q-6 14 26 0Q18 10 0 12Q-24 12-33 2z" fill="#d3d9df"/>
    <path d="M18-10Q22-20 30-19Q36-17 35-11Q32-5 24-4z" fill="#fbfbf8"/><path d="M33-15L80-8 34-9z" fill="#eda58f"/><path d="M34-10L80-8Q62 7 42 3Q35-1 34-10z" fill="#f6c9b6"/><path d="M36-8Q58-3 78-8Q62 3 44 1Q37-2 36-8z" fill="#efb7a2"/><path d="M77-9l4 1-2 3z" fill="#e0902e"/><circle cx="30" cy="-13" r="2.300" fill="#f5d04a"/><circle cx="30.400" cy="-13" r="1.100" fill="#1d2126"/>${hat(27, -18.5, 0.8, -14)}
    <g class="sea-beat" style="--p:4.3s"><path d="M14-8Q6-44-30-56Q-22-30-10-5z" fill="#fbfbf8"/><path d="M-22-46L-30-56-25-36z" fill="#262a30"/><path d="M12-9Q8-26-6-40Q-6-22-8-6z" fill="#e3e8ec"/></g></svg>` },
  // a gull has pinched a candy cane; two gulls in Santa hats want it back
  { id: 'x-gull', ms: 19000, move: 'across sea-soar', weight: 3, y: [2, 5], when: xmas, art: html`<svg viewBox="0 0 240 84" width="236" overflow="visible">${gull(184, 40, 1.5, 0, 1.3, cane(24, 7, 0.72, 6))}${gull(100, 56, 1.1, -0.4, 1.1, hat(14, -9, 0.5, -18))}<g class="sea-lag">${gull(38, 32, 0.9, -0.7, 0.9, hat(14, -9, 0.5, -18))}</g></svg>` },
  // New Year: gulls in party hats, the leader trailing streamers
  { id: 'x-gulls-ny', ms: 22000, move: 'across sea-soar', weight: 3, y: [2, 6], when: ny, art: html`<svg viewBox="0 0 250 84" width="244" overflow="visible">${streamer(176, 46, PARTY[1])}${streamer(178, 50, PARTY[2], -0.3)}${gull(204, 40, 1.35, 0, 2.1, party(14, -9, 0.6, -14))}${gull(122, 58, 1.1, -0.6, 2.6, party(14, -9, 0.6, -14, '#e2574c', GOLD))}<g class="sea-lag">${gull(60, 30, 0.9, -1.1, 1.7, party(14, -9, 0.6, -14, '#58b368', '#fffaf0'))}</g></svg>` },
];

/* ---- the reef ---- */
const fish = (x: number, y: number, s: number, a: string, b: string, more: unknown = ''): TemplateResult => svg`<g transform="translate(${x} ${y}) scale(${s})"><g class="fx-wig" style="--o:100% 50%;--a:-16deg;--b:16deg;--p:.34s"><path d="M3 0l-13-9 3 9-3 9z" fill=${b}/></g><path d="M0 0Q12-13 30-9Q40-5 44 0Q40 6 28 9Q12 12 0 0z" fill=${a}/><path d="M2 1Q16 10 40 3Q36 8 28 9Q12 12 2 1z" fill=${b} opacity=".55"/><path d="M18-9q2 9 0 18" fill="none" stroke="#fff" stroke-width="3" opacity=".85"/><circle cx="35" cy="-2.500" r="2.800" fill="#fff"/><circle cx="35.800" cy="-2.500" r="1.400" fill="#1d2325"/>${more}</g>`;
const REEF: Visitor[] = [
  // a turtle in a Santa hat pulls a clam-shell sleigh piled with presents
  { id: 'x-turtle', ms: 32000, move: 'reef-go reefx-wide', weight: 3, y: [0, 1], when: xmas, art: html`<svg viewBox="-12 -10 262 112" width="244" style="overflow:visible;display:block">
    <path d="M146 62Q122 72 98 62" fill="none" stroke="#e0a93a" stroke-width="1.600"/>
    <g class="fx-bob" style="--h:-5px;--p:1.7s"><g transform="translate(0 42)"><circle class="fx-rise" cx="-4" cy="20" r="2.600" fill="none" stroke="#fff" stroke-width="1" opacity=".7"/><circle class="fx-rise" style="animation-delay:-1.1s" cx="6" cy="10" r="1.800" fill="none" stroke="#fff" stroke-width="1" opacity=".7"/>
      <path d="M4 22Q-12-14 30-16Q22 8 42 28z" fill="#e592ad"/><path d="M10 16Q6-2 22-11M24 22Q16 4 28-13" fill="none" stroke="#c96f8d" stroke-width="1.400"/>
      ${gift(20, 0, 24, 28, RED, GOLD)}${gift(46, -12, 26, 40, GRN, '#fffaf0')}${gift(72, 6, 18, 22, BLU, GOLD)}<g transform="translate(59 -19)"><path class="fx-tw" d=${starPath(6)} fill=${GOLD}/></g>
      <path d="M2 20Q10 48 50 48Q90 48 98 20Q80 30 50 30Q20 30 2 20z" fill="#f0a9bd"/><path d="M14 27Q22 40 34 46M30 30Q36 40 44 47M50 30v18M70 30Q64 40 56 47M86 27Q78 40 66 46" fill="none" stroke="#d27f9c" stroke-width="1.400"/><path d="M4 21Q50 34 96 21" fill="none" stroke="#fbd3de" stroke-width="1.800"/></g></g>
    <g transform="translate(144 30)"><path class="fx-wig" style="--o:100% 0;--a:-14deg;--b:12deg;--p:1.3s" d="M10 34Q-4 46-13 41Q-6 32 6 28z" fill="#5f7a3e"/><path class="fx-wig" style="--o:20% 0;--a:16deg;--b:-20deg;--p:1.3s" d="M48 34Q60 48 54 62Q46 54 40 38z" fill="#4f6a34"/>
      <path d="M68 24Q80 10 94 14Q102 20 96 28Q84 34 70 32z" fill="#9db36c"/><path d="M90 25.500q4 1 6-2" fill="none" stroke="#4a5a2c" stroke-width="1.100" stroke-linecap="round"/><circle cx="89" cy="19.500" r="2.800" fill="#fff"/><circle cx="89.900" cy="19.500" r="1.500" fill="#1d2325"/>${hat(87, 13.5, 0.78, 12)}
      <path d="M2 32Q6 6 38 4Q68 6 74 30Q62 38 36 38Q12 38 2 32z" fill="#7a8f4a"/><path d="M20 10Q24 22 16 34M38 5Q40 20 36 37M56 10Q54 22 62 33M8 22Q36 14 70 22" fill="none" stroke="#556b33" stroke-width="1.600"/><path d="M12 19Q22 8 40 7" fill="none" stroke="#a9bb72" stroke-width="2" stroke-linecap="round" opacity=".7"/><path d="M4 32Q36 42 72 30Q64 39 36 40Q12 39 4 32z" fill="#e0d6a0"/>
      <path class="fx-wig" style="--o:20% 0;--a:-22deg;--b:18deg;--p:1.3s" d="M50 34Q66 46 64 66Q54 60 42 38z" fill="#6f8a48"/></g></svg>` },
  // a crab comes out to show off its tinsel
  { id: 'x-crab', ms: 20000, move: 'reef-co', weight: 2.5, when: xmas, art: html`<svg viewBox="0 -8 120 90" width="112" style="overflow:visible;display:block">
    <g fill="none" stroke="#c2472f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path class="fx-wig" style="--o:100% 0;--a:-6deg;--b:6deg;--p:.3s" d="M36 56l-14 4-6 10M34 62l-12 8-2 8M38 66l-8 10 2 6"/><path class="fx-wig" style="--o:0 0;--a:6deg;--b:-6deg;--p:.3s" d="M84 56l14 4 6 10M86 62l12 8 2 8M82 66l8 10-2 6"/></g>
    <g class="fx-wig" style="--o:50% 100%;--a:-6deg;--b:6deg;--p:.8s"><path d="M34 46Q20 40 16 26M86 46Q100 40 104 26" fill="none" stroke="#e2573f" stroke-width="5" stroke-linecap="round"/><path d="M16 26Q4 22 6 10Q12 16 14 8Q24 12 22 24zM104 26Q116 22 114 10Q108 16 106 8Q96 12 98 24z" fill="#e2573f"/>
      <path d="M13 13Q60-22 107 13" fill="none" stroke="#e0a93a" stroke-width="5" stroke-dasharray="1 3.400" stroke-linecap="round"/><path d="M13 13Q60-22 107 13" fill="none" stroke="#fff3b0" stroke-width="2" stroke-dasharray="1 3.400" stroke-linecap="round"/>
      ${[[30, 2.5, RED], [46, -3, '#fff'], [60, -4.5, GRN], [74, -3, '#fff'], [90, 2.5, BLU]].map(([x, y, c], i) => svg`<circle class="fx-tw" style="--p:.7s;animation-delay:${-i * 0.23}s" cx=${x} cy=${y} r="2.600" fill=${c}/>`)}</g>
    <path d="M50 38v-12M70 38v-12" stroke="#c2472f" stroke-width="2.600"/><circle cx="50" cy="24" r="4.600" fill="#fff"/><circle cx="70" cy="24" r="4.600" fill="#fff"/><circle cx="51" cy="24" r="2.100" fill="#1d2325"/><circle cx="71" cy="24" r="2.100" fill="#1d2325"/>
    <path d="M30 52Q30 34 60 34Q90 34 90 52Q90 70 60 70Q30 70 30 52z" fill="#e2573f"/><path d="M32 58Q60 74 88 58Q84 70 60 70Q36 70 32 58z" fill="#c2472f"/><path d="M40 43Q52 36.500 66 37.500" fill="none" stroke="#f58d76" stroke-width="2" stroke-linecap="round"/><path d="M52 55Q60 61 68 55" fill="none" stroke="#7a2416" stroke-width="1.600" stroke-linecap="round"/>${hat(60, 35, 0.8, -6)}</svg>` },
  // New Year: three fish in party hats; the first one has a party blower
  { id: 'x-fish-ny', ms: 26000, move: 'across', weight: 3, y: [0, 2], when: ny, art: html`<svg viewBox="0 0 190 70" width="186" style="overflow:visible;display:block"><g class="fx-bob" style="--h:-6px;--p:1.3s">${fish(128, 34, 1, '#f08a2c', '#c9601a', svg`<g transform="translate(44 1)"><path class="fx-blow" d="M0-2.500h22a4 4 0 0 1 0 8h-3" fill="none" stroke="#e2574c" stroke-width="4" stroke-linecap="round" stroke-dasharray="5 3"/></g>${party(26, -9, 0.7, 14)}`)}</g><g class="fx-bob" style="--h:-6px;--p:1.3s;animation-delay:-.5s">${fish(66, 50, 0.8, '#4f9bd9', '#2f6fb0', party(26, -9, 0.7, 14, '#e2574c', '#fffaf0'))}</g><g class="fx-bob" style="--h:-6px;--p:1.3s;animation-delay:-.9s">${fish(14, 22, 0.66, '#f4c542', '#c99a1c', party(26, -9, 0.7, 14, '#58b368', GOLD))}</g>
    ${[[100, 14, 0], [48, 26, 1], [8, 52, 2], [92, 60, 3]].map(([x, y, i]) => svg`<circle class="fx-rise" style="animation-delay:${-i * 0.6}s" cx=${x} cy=${y} r="2.200" fill=${PARTY[i]} opacity=".9"/>`)}</svg>` },
];

/* ---- the bush ---- */
const galah = (x: number, y: number, s: number, d: number, more: unknown = ''): TemplateResult => svg`<g transform="translate(${x} ${y}) scale(${s})"><g class="fx-flap" style="--p:.3s;animation-delay:${d - 0.08}s"><path d="M2-3Q-4-24 14-33Q14-18 16-3z" fill="#7f8a96"/></g><path d="M-12-3L-32-5-32 4-12 4z" fill="#8d97a3"/><path d="M-16 0Q-8-9 6-8Q14-12 21-10Q26-7 25-2Q18 7 2 8Q-10 8-16 0z" fill="#e2788f"/><path d="M-14 2Q0 9 18 3Q10 8 2 8Q-10 8-14 2z" fill="#c75f78"/><path d="M11-10Q15-17 23-12Q18-8 13-8z" fill="#f7dbe2"/><path d="M24-7Q29-6 27 0Q25-2 23-3z" fill="#efe6d2"/><circle cx="20.500" cy="-6.500" r="1" fill="#1a1210"/><path d="M0 7l1 5M5 7l1 5" stroke="#6f6a66" stroke-width="1.200"/>${more}<g class="fx-flap" style="--p:.3s;animation-delay:${d}s"><path d="M4-4Q-4-28 18-38Q16-20 18-3z" fill="#a4adb8"/><path d="M5-6Q2-20 12-28Q11-16 12-5z" fill="#bcc4cd"/></g></g>`;
const lights = (a: number[], b: number[], c: number[], n: number): TemplateResult => svg`<path d="M${a[0]} ${a[1]}Q${b[0]} ${b[1]} ${c[0]} ${c[1]}" fill="none" stroke="#3b4a3a" stroke-width="1.200"/>${Array.from({ length: n }, (_, i) => { const [x, y] = q2(a, b, c, (i + 0.5) / n); return svg`<g transform="translate(${f1(x)} ${f1(y)})"><rect x="-1.500" y="0" width="3" height="2.600" fill="#3b4a3a"/><ellipse class="fx-tw" style="--p:.8s;animation-delay:${(-i * 0.37).toFixed(2)}s" cy="6.500" rx="3.200" ry="4.400" fill=${[RED, GOLD, '#4f9bd9', '#58b368'][i % 4]}/></g>`; })}`;
const SPINE = (r1: number, r2: number, from = 0, step = 1): string => Array.from({ length: 13 }, (_, i) => i).filter((i) => i >= from && (i - from) % step === 0).map((i) => { const a = ((196 + i * 12.3) * Math.PI) / 180; return `M${f1(40 + r1 * Math.cos(a))} ${f1(50 + r1 * Math.sin(a))}L${f1(40 + r2 * Math.cos(a))} ${f1(50 + r2 * Math.sin(a))}`; }).join('');
const tip = (i: number, r: number): number[] => { const a = ((196 + i * 12.3) * Math.PI) / 180; return [40 + r * Math.cos(a), 50 + r * Math.sin(a)]; };
const BUSH: Visitor[] = [
  // the kangaroo has hung a stocking where the pouch is; the joey pops out of it when she stops
  { id: 'x-roo', ms: 16000, move: 'bush-far foot', weight: 3, when: xmas, art: html`<svg viewBox="0 -12 134 114" width="120"><defs><linearGradient id="bushx-roo" x2="0" y2="1"><stop stop-color="#a99d8e"/><stop offset="1" stop-color="#74685d"/></linearGradient></defs>
    <ellipse class="bush-rshd" cx="58" cy="98" rx="40" ry="3.400" fill="#2e1408" opacity=".3"/>
    <g class="bush-p bush-roo">
    <g class="bush-p bush-rtl"><path d="M42 50Q20 58 6 84Q3 92 9 91Q28 78 46 72z" fill="url(#bushx-roo)"/><path d="M40 56Q22 64 9 86" stroke="#bfb3a3" stroke-width="2" fill="none" stroke-linecap="round" opacity=".55"/><path d="M12 78Q5 86 6 90Q8 92 11 90Q14 84 12 78z" fill="#4a4039"/></g>
    <path d="M30 66Q28 46 48 36Q62 28 78 30Q87 34 85 45Q81 57 71 63Q60 77 44 81Q32 79 30 66z" fill="url(#bushx-roo)"/>
    <path d="M53 78Q72 65 80 46Q87 45 84 52Q78 62 70 67Q62 77 53 78z" fill="#d8ccba"/><path d="M36 46Q52 33 77 31.500" stroke="#c4b8a8" stroke-width="2.600" fill="none" stroke-linecap="round" opacity=".6"/>
    <g class="bush-p bush-joey"><path d="M74 60Q72 50 76 46Q79 50 78 58zM78 58Q80 49 85 47Q86 53 82 59z" fill="#857a6e"/><path d="M72 62Q76 56 84 58L92 63Q93 67 89 67L78 68Q72 67 72 62z" fill="#9a8e80"/><path d="M88 62.500l4 1q1 3-2 3.500z" fill="#4f453d"/><circle cx="82" cy="61" r="1.200" fill="#2a1a10"/>${hat(78, 57.5, 0.42, -16)}</g>
    <path d="M62 65L92 65Q93 73 99 76Q102 83 94 84L73 84Q62 83 62 75z" fill=${RED}/><path d="M94 84Q102 83 99 76Q96 80 90 81z" fill=${DRED}/><path d="M64 74Q70 80 80 79" fill="none" stroke="#f0766e" stroke-width="1.400" stroke-linecap="round" opacity=".7"/><rect x="59" y="61" width="36" height="8" rx="4" fill="#fff"/><path d="M60 66q17 5 34 0" fill="none" stroke="#d9d2c6" stroke-width="1.200"/>
    <g class="bush-p bush-rleg"><path d="M31 63Q39 50 54 56Q63 64 59 77L50 84Q35 81 31 63z" fill="#857a6e"/><path d="M36 60Q44 54 53 59" stroke="#a4988a" stroke-width="2" fill="none" stroke-linecap="round" opacity=".6"/><path d="M48 76L59 78L56 90L81 94.500Q85 97 80 98L50 98Q46 96 48 90z" fill="#7a6f64"/><path d="M57 91l23 4" stroke="#9c9082" stroke-width="1.200" fill="none" opacity=".7"/><path d="M68 95l12 0q4 1.500 0 3l-13 0z" fill="#463c35"/></g>
    <g class="bush-p bush-rhead"><path d="M70 37Q78 24 88 18L97 26Q88 35 82 45z" fill="url(#bushx-roo)"/><path d="M84 40Q90 33 95 28L97 26Q88 35 82 45z" fill="#d8ccba" opacity=".8"/>
      <g class="bush-p bush-rear"><path d="M89 15Q84 2 88-8Q95 0 95 14z" fill="#7d7166"/><path d="M94 14Q95 0 102-6Q106 4 100 15z" fill="#93877a"/><path d="M96.500 12Q97.500 3 101-1Q102.500 5 99.500 13z" fill="#d1bfaf"/></g>
      <path d="M86 16Q96 8 105 15L115 23.500Q117 28 112 29.500L98 30Q88 28 86 16z" fill="url(#bushx-roo)"/><path d="M92 27q8 3 17 2.500l-11 .5q-4-1-6-3z" fill="#d8ccba"/><path d="M110 21.500l5 2q2 5-3 6l-4 0q3.500-3 2-8z" fill="#4f453d"/><circle cx="100.500" cy="18.600" r="2" fill="#3a2416"/><circle cx="100.500" cy="18.600" r="1.100" fill="#0e0907"/><circle cx="101.200" cy="17.800" r=".56" fill="#fff" opacity=".85"/>${hat(93.5, 12.5, 0.74, -18)}</g>
    <g class="bush-p bush-rarm"><path d="M73 44Q81 52 88 60Q91 66 86 65Q77 60 70 51z" fill="#7d7166"/><path d="M84.500 60q5 4 2 6l-4.500-3z" fill="#463c35"/></g></g></svg>` },
  // two galahs carry a string of Christmas lights
  { id: 'x-galahs', ms: 22000, move: 'across bobbing', weight: 3, y: [0, 3], when: xmas, art: html`<svg viewBox="-20 -30 260 130" width="228" overflow="visible">${lights([44, 52], [118, 104], [192, 48], 9)}${galah(190, 36, 1, 0)}${galah(42, 40, 0.9, 0.11)}</svg>` },
  // an echidna has baubles on its spines and a star on top; it trundles in, has a look about and digs itself in, baubles and all
  { id: 'x-echidna', ms: 20000, move: 'bush-dig foot', weight: 2.5, when: xmas, art: html`<svg viewBox="-10 -24 124 82" width="112" style="display:block;overflow:visible"><defs><linearGradient id="bushx-ech" x2="0" y2="1"><stop stop-color="#5e4636"/><stop offset="1" stop-color="#2e2018"/></linearGradient></defs>
    <ellipse cx="46" cy="55" rx="38" ry="3.400" fill="#2e1408" opacity=".3"/>
    <path class="fx-wig" style="--o:50% 0;--a:-24deg;--b:22deg;--p:.34s" d="M22 48l-2 6h7" fill="none" stroke="#2a1d15" stroke-width="4.400" stroke-linecap="round" stroke-linejoin="round"/><path class="fx-wig" style="--o:50% 0;--a:22deg;--b:-24deg;--p:.34s" d="M58 48l2 6h7" fill="none" stroke="#2a1d15" stroke-width="4.400" stroke-linecap="round" stroke-linejoin="round"/>
    <g class="fx-wig" style="--o:50% 100%;--a:-2.200deg;--b:2.200deg;--p:.34s"><path d="M64 37Q80 35 95 48L95 51L62 51z" fill="#6e5847"/><path d="M68 38Q80 38 93 47" stroke="#9a8472" stroke-width="1.200" fill="none" opacity=".7"/><ellipse cx="94.500" cy="49.300" rx="1.300" ry="1.500" fill="#1a120e"/><circle cx="71" cy="41" r="1.600" fill="#2a1a10"/><circle cx="71.500" cy="40.400" r=".5" fill="#fff" opacity=".85"/>
      <path d=${SPINE(22, 37)} stroke="#2a1d15" stroke-width="3.600" stroke-linecap="round"/><path d=${SPINE(22, 36)} stroke="#e9d9aa" stroke-width="2.400" stroke-linecap="round"/>
      <path d="M10 52Q6 27 40 25Q74 27 70 52z" fill="url(#bushx-ech)"/><path d=${SPINE(14, 24, 1, 2)} stroke="#f1e4bc" stroke-width="2.200" stroke-linecap="round"/><path d=${SPINE(6, 14, 2, 3)} stroke="#d9c690" stroke-width="2" stroke-linecap="round"/>
      ${[[1, RED], [3, GOLD], [5, '#4f9bd9'], [9, RED], [11, '#58b368']].map(([i, c], k) => { const [x, y] = tip(i as number, 40); return svg`<g transform="translate(${f1(x)} ${f1(y)})"><g class="fx-wig" style="--o:50% 0;--a:-12deg;--b:12deg;--p:.34s;animation-delay:${-k * 0.11}s"><circle r="4.400" fill=${c}/><circle cx="-1.300" cy="-1.400" r="1.300" fill="#fff" opacity=".7"/></g></g>`; })}
      <g transform="translate(${f1(tip(7, 43)[0])} ${f1(tip(7, 43)[1])})"><path class="fx-tw" style="--p:.6s" d=${starPath(7)} fill=${GOLD}/></g></g></svg>` },
  // New Year: galahs in party hats trail streamers
  { id: 'x-galahs-ny', ms: 21000, move: 'across bobbing', weight: 3, y: [0, 3], when: ny, art: html`<svg viewBox="-20 -30 260 120" width="220" overflow="visible">${streamer(160, 38, PARTY[1])}${streamer(160, 44, PARTY[0], -0.3)}${galah(186, 36, 1, 0, party(17, -11, 0.62, -10))}${galah(112, 62, 0.86, 0.13, party(17, -11, 0.62, -10, '#58b368', '#fffaf0'))}${galah(50, 30, 0.74, 0.07, party(17, -11, 0.62, -10, '#4f9bd9', GOLD))}</svg>` },
];

/* ---- space (and Orbit, where the same drawings turn to luminous line: `sp-l` keeps its light, `sp-g` is left out, `sp-y` gold, `sp-m` mint) ---- */
const SW = '#e8ecf7', SGY = '#aab3c8';
const SPACE: Visitor[] = [
  // a rocket sleigh with a comet's tail, a small green driver at the reins
  { id: 'x-sleigh', ms: 22000, move: 'across sp-drift', weight: 3, y: [2, 5], when: xmas, art: html`<svg class="sp-v" viewBox="0 0 196 62" width="196"><defs><linearGradient id="spx-tail"><stop offset="0" stop-color="#ffe08a" stop-opacity="0"/><stop offset="1" stop-color="#fff3c4" stop-opacity=".85"/></linearGradient></defs>
    <path class="sp-l" d="M66 31L0 14Q26 30 0 48z" fill="url(#spx-tail)"/>${[[10, 22], [26, 38], [40, 25], [52, 35], [18, 30]].map(([x, y], i) => svg`<g transform="translate(${x} ${y})"><path class="sp-l fx-tw" style="--p:.6s;animation-delay:${-i * 0.21}s" d=${starPath(i % 2 ? 2.6 : 3.6, 1.2)} fill="#fff6d6"/></g>`)}
    <path class="sp-l fx-tw" style="--p:.16s" d="M64 26l-14 5 14 5z" fill="#ffb347"/><rect x="62" y="24" width="16" height="14" rx="4" fill=${SGY}/>
    ${gift(96, 10, 16, 20, GRN, GOLD)}${gift(113, 15, 14, 15, BLU, '#fffaf0')}
    <circle class="sp-m" cx="134" cy="15" r="7.500" fill="#8fd694"/><ellipse cx="136.500" cy="14" rx="1.400" ry="2.200" fill="#16202c"/><ellipse cx="131.800" cy="14" rx="1.200" ry="2" fill="#16202c"/><path class="sp-g" d="M131 19q3 1.600 6 0" fill="none" stroke="#16202c" stroke-width="1"/>${hat(133, 8.5, 0.62, -10, 'sp-g')}
    <path d="M144 24l16-4" fill="none" stroke=${SW} stroke-width="1"/>
    <path d="M74 18h16l5 14h44q6 0 7-8h8q2 20-14 20H88Q74 44 74 30z" fill=${RED}/><path class="sp-g" d="M76 34Q78 42 88 42H140Q148 42 151 34Q146 40 138 40H90Q80 40 76 34z" fill=${DRED}/><path class="sp-y" d="M77 21h11" fill="none" stroke=${GOLD} stroke-width="2" stroke-linecap="round"/>
    <path class="sp-y" d="M70 54H152Q164 54 165 44M90 44v10M138 44v10" fill="none" stroke="#e0a93a" stroke-width="2.200" stroke-linecap="round"/></svg>` },
  // a flying saucer with fairy lights stops to beam up a Christmas tree
  { id: 'x-ufo', ms: 18000, move: 'sp-stop', weight: 2.5, y: [0.3, 0.8], when: xmas, art: html`<svg class="sp-v" viewBox="0 0 96 116" width="100"><linearGradient id="spx-beam" x2="0" y2="1"><stop offset="0" stop-color="#d9fbff" stop-opacity=".85"/><stop offset="1" stop-color="#9fe8ff" stop-opacity=".08"/></linearGradient>
    <path class="sp-beam sp-l" d="M39 34L20 114h56L57 34z" fill="url(#spx-beam)"/>
    <g class="sp-cargo"><rect x="-2.500" y="2" width="5" height="5" fill="#6b4a2b"/><path class="sp-m" d="M0-30L-9-18h4L-12-8h5L-15 2h30L7-8h5L5-18h4z" fill=${GRN}/><circle class="sp-l" cx="-4" cy="-12" r="1.700" fill="#ff6b6b"/><circle class="sp-l" cx="5" cy="-5" r="1.700" fill="#7bdff2"/><circle class="sp-l" cx="-6" cy="-2" r="1.700" fill="#ffe08a"/><path class="sp-l" transform="translate(0 -31)" d=${starPath(4.4)} fill="#ffe08a"/></g>
    <path d="M33 20a15 15 0 0 1 30 0z" fill="#9fd7ee" fill-opacity=".55"/><path class="sp-g" d="M44 20q0-8 4-8t4 8z" fill="#22303f" opacity=".75"/><path class="sp-g" d="M37 16q3-8 10-9" fill="none" stroke="#fff" stroke-width="1.200" opacity=".8" stroke-linecap="round"/>${hat(48, 6.5, 0.6, 8, 'sp-g')}
    <path d="M3 28q14-9 30-9h30q16 0 30 9-45 9-90 0z" fill=${SW}/><path d="M3 28q45 9 90 0-4 5-26 7H29Q7 33 3 28z" fill=${SGY}/><path d="M29 35h38q-4 5-19 5t-19-5z" fill="#2e3552"/>
    ${[[14, 27.5], [26, 29.6], [37, 30.6], [48, 31], [59, 30.6], [70, 29.6], [82, 27.5]].map(([x, y], i) => svg`<circle class="sp-l fx-tw" style="--p:.5s;animation-delay:${-i * 0.33}s" cx=${x} cy=${y} r="1.900" fill=${['#ff6b6b', '#7be08a', '#ffe08a'][i % 3]}/>`)}</svg>` },
  // a snowman in a space helmet drifts past and waves
  { id: 'x-snowman', ms: 26000, move: 'across sp-drift', weight: 2.5, y: [2, 5], when: xmas, art: html`<svg class="sp-v" viewBox="0 0 76 86" width="70">
    <rect x="14" y="28" width="9" height="22" rx="4" fill=${SGY}/><path class="sp-l fx-tw" style="--p:.2s" d="M16 50l2.500 9 2.500-9z" fill="#7bdff2"/>
    <path d="M27 40L8 46" fill="none" stroke="#b98a5a" stroke-width="2" stroke-linecap="round"/>
    <circle cx="38" cy="64" r="17" fill="#f4f7fb"/><path class="sp-g" d="M24 72Q38 84 53 71Q47 81 38 81Q29 81 24 72z" fill="#cfd9e6"/><circle cx="38" cy="40" r="12.500" fill="#f4f7fb"/><path class="sp-g" d="M28 46Q38 54 48 46Q44 52.500 38 52.500Q32 52.500 28 46z" fill="#cfd9e6"/>
    <circle class="sp-l" cx="38" cy="38" r="1.600" fill="#3d4a66"/><circle class="sp-l" cx="38" cy="45" r="1.600" fill="#3d4a66"/><circle class="sp-l" cx="38" cy="60" r="1.600" fill="#3d4a66"/>
    <circle cx="38" cy="19" r="9.500" fill="#f4f7fb"/><circle class="sp-l" cx="35" cy="17" r="1.200" fill="#3d4a66"/><circle class="sp-l" cx="41.500" cy="17" r="1.200" fill="#3d4a66"/><path class="sp-g" d="M34 22.500q4 3 8 0" fill="none" stroke="#3d4a66" stroke-width="1" stroke-linecap="round"/><path class="sp-l" d="M38 18.600l10 2.400-10 2z" fill="#f08a2c"/>
    <path d="M28 27q10 5 20 0v4.500q-10 5-20 0z" fill=${RED}/><path d="M43 30l5 13h-5.500l-3-12z" fill=${RED}/>
    <circle cx="38" cy="18" r="14" fill="#9fd7ee" fill-opacity=".22" stroke=${SW} stroke-width="1.400"/><path class="sp-g" d="M28 12q3-6 9-7" fill="none" stroke="#fff" stroke-width="1.400" stroke-linecap="round" opacity=".85"/>
    <g class="fx-wig" style="--o:0 100%;--a:-26deg;--b:16deg;--p:.55s"><path d="M49 38l15-13M60 25h5M64 25v5" fill="none" stroke="#b98a5a" stroke-width="2" stroke-linecap="round"/></g></svg>` },
  // New Year: a comet whose tail is confetti
  { id: 'x-comet-ny', ms: 30000, move: 'across sp-slow', weight: 3, y: [1, 6], when: ny, art: html`<svg class="sp-v" viewBox="0 0 210 44" width="210"><defs><radialGradient id="spx-head"><stop offset=".3" stop-color="#fff6d6"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient></defs>
    <path d="M186 20q-8-8-16-1t-16 0t-16 1t-16-1M186 25q-9 8-18 2t-18 1t-18-1" fill="none" stroke="#ffe08a" stroke-width="1.400" stroke-linecap="round" class="sp-y"/>
    ${Array.from({ length: 24 }, (_, i) => { const x = 170 - i * 6.8 - (i % 3) * 2, sp = 3 + (170 - x) * 0.1, y = 22 + Math.sin(i * 2.4) * sp; return svg`<g transform="translate(${f1(x)} ${f1(y)}) rotate(${(i * 47) % 180})"><rect class="sp-l fx-tw" style="--p:${(0.5 + (i % 4) * 0.17).toFixed(2)}s;animation-delay:${(-i * 0.13).toFixed(2)}s" x="-2.200" y="-1.300" width="4.400" height="2.600" rx=".6" fill=${['#ffe08a', '#ff6b6b', '#7bdff2', '#7be08a', '#d9a8ff'][i % 5]}/></g>`; })}
    <circle class="sp-l" cx="190" cy="22" r="14" fill="url(#spx-head)"/><circle class="sp-l" cx="190" cy="22" r="5" fill="#fffdf2"/></svg>` },
];

/* ---- the fridge door ---- */
const pen = (c: string, w = 3): string => `fill:none;stroke:${c};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round`;
/** one of the fridge's ants (the same drawing as its pizza carriers) */
const ant = (x: number, late = false, more: unknown = ''): TemplateResult => svg`<g transform="translate(${x} 12)"><ellipse cx="15" cy="17.600" rx="13" ry="1.500" fill="#000" opacity=".14"/>
  <g class="fr-tri ${late ? 'fr-tri2' : ''}" style=${pen('#5b3a2a', 0.9)}><path d="M20 10.500l3 3 1 4M17 10.500l1 3.500-1 3.500M15 10.500l-4 2.500-2 4.500"/></g><g class="fr-tri ${late ? '' : 'fr-tri2'}" style=${pen('#2a1a14', 1.1)}><path d="M19.500 10.500l3.500 2.500 2 4.500M17.500 10.500l0 3.500-2 3.500M15.500 10.500l-3 2-4 5"/></g>
  <ellipse cx="6.500" cy="9" rx="6" ry="4.300" fill="#241c2b"/><path d="M2.500 7.500q4-3 8-.5" style=${pen('#6b5a80', 1.2)}/><circle cx="13" cy="9.800" r="1.500" fill="#5a2a1a"/><ellipse cx="17.500" cy="9" rx="4" ry="2.700" fill="#8c3b22"/><path d="M14.500 7.800q3-1.500 6 0" style=${pen('#c06a45', 0.9)}/>
  <ellipse cx="24" cy="8" rx="3.200" ry="3" fill="#8c3b22"/><path d="M22.500 6.500q1.500-1 3 0" style=${pen('#c06a45', 0.8)}/><circle cx="25" cy="7.600" r=".8" fill="#1c1210"/><path d="M26.500 9.500l2 1.500M25 6l3-4 3.500 1.500M24.500 6l1.500-5 3.500.5" style=${pen('#2a1a14', 0.8)}/>${more}</g>`;
const CANE_D = 'M12 14H112a8 8 0 0 0 0-16h-7';
const FRIDGE: Visitor[] = [
  // the ants that carry the pizza on Fridays have found a candy cane
  { id: 'x-ants', ms: 32000, move: 'across fr-edge', weight: 4, when: xmas, art: html`<svg viewBox="0 0 150 60" width="150" style="overflow:visible"><g transform="translate(0 28)">${ant(6)}${ant(38, true)}${ant(70)}${ant(102, true, hat(24, 5.5, 0.34, -8))}</g>
    <g class="fr-wob"><g transform="translate(4 20)"><path d=${CANE_D} style=${pen('#000', 9)} opacity=".13" transform="translate(2 4)"/><path d=${CANE_D} style=${pen('#e6e0d2', 9)} transform="translate(0 1.2)"/><path d=${CANE_D} style=${pen('#fffdf6', 9)}/><path d="M16 14H112a8 8 0 0 0 0-16h-4" fill="none" stroke="#c62a22" stroke-width="9" stroke-dasharray="7 9"/><path d="M12 11.500H110" style=${pen('#fff', 1.6)} opacity=".8"/></g></g></svg>` },
  // a gingerbread magnet slides down the door, wobbles, waves and climbs back
  { id: 'x-ginger', ms: 12000, move: 'fr-st', weight: 2.5, flip: false, when: xmas, art: html`<i class="fr-a fr-top fr-mag"><svg class="frx-wob" viewBox="0 -8 58 76" width="54"><g transform="translate(2.500 4.500)" opacity=".2"><circle cx="28" cy="14" r="11"/><path d="M28 26v18M12 30h32M28 44l-9 14M28 44l9 14" style=${pen('#000', 11)}/></g>
    <g transform="translate(0 1.500)"><circle cx="28" cy="14" r="11" fill="#a8692f"/><path d="M28 26v18M12 30h32M28 44l-9 14M28 44l9 14" style=${pen('#a8692f', 11)}/></g>
    <circle cx="28" cy="14" r="11" fill="#cf8d4a"/><path d="M28 26v18M12 30h32M28 44l-9 14M28 44l9 14" style=${pen('#cf8d4a', 11)}/><path d="M22 8q5-4 11-2" style=${pen('#e9b276', 2)}/>
    <path d="M12.500 27q2.500 3 0 6M43.500 27q-2.500 3 0 6M17 53.500l5.500 3M39 53.500l-5.500 3M23 17.500q5 4 10 0" style=${pen('#fffdf6', 1.8)}/><circle cx="24" cy="12.500" r="1.500" fill="#4a2a14"/><circle cx="32" cy="12.500" r="1.500" fill="#4a2a14"/><circle cx="28" cy="31" r="2.200" fill="#c62a22"/><circle cx="28" cy="38.500" r="2.200" fill="#17703d"/>${hat(28, 5, 0.8, 8)}</svg></i>` },
  // a paper-chain caterpillar loops its way along the bottom of the door
  { id: 'x-chain', ms: 26000, move: 'across fr-low', weight: 3, when: xmas, art: html`<svg viewBox="0 -14 176 54" width="172" style="overflow:visible;display:block">
    ${Array.from({ length: 8 }, (_, i) => svg`<g class="fx-bob" style="--h:-7px;--p:.5s;animation-delay:${(i * 0.14 - 2).toFixed(2)}s"><ellipse cx=${16 + i * 16} cy="37" rx="9" ry="1.500" fill="#000" opacity=".1"/><ellipse cx=${16 + i * 16} cy="22" rx=${i % 2 ? 7 : 11} ry=${i % 2 ? 11 : 8} style=${pen(['#c62a22', '#17703d', '#e0a93a', '#24408e'][i % 4], 4.6)}/><path d="M${10 + i * 16} ${i % 2 ? 15 : 17}q5-4 10-1" style=${pen('#fff', 1.2)} opacity=".5"/></g>`)}
    <g class="fx-bob" style="--h:-7px;--p:.5s;animation-delay:-.88s"><ellipse cx="150" cy="37" rx="11" ry="1.600" fill="#000" opacity=".1"/><circle cx="150" cy="21" r="12" fill="#7cc36b"/><path d="M140 27Q150 35 160 26Q156 33 150 33Q144 33 140 27z" fill="#5aa34c"/><path d="M146 10l-4-9M154 10l5-8" style=${pen('#3f7d3a', 1.6)}/><circle cx="142" cy="0" r="2.400" fill="#c62a22"/><circle cx="159.500" cy="1" r="2.400" fill="#e0a93a"/>
      <circle cx="147" cy="19" r="3.200" fill="#fff"/><circle cx="156" cy="19" r="3.200" fill="#fff"/><circle cx="148" cy="19.300" r="1.500" fill="#26272b"/><circle cx="157" cy="19.300" r="1.500" fill="#26272b"/><path d="M147 26q5 3.500 9 0" style=${pen('#2f6a2a', 1.500)}/></g></svg>` },
  // New Year: the ants carry a party hat home, wearing little ones themselves
  { id: 'x-ants-ny', ms: 32000, move: 'across fr-edge', weight: 4, when: ny, art: html`<svg viewBox="0 0 150 60" width="150" style="overflow:visible"><g transform="translate(0 28)">${ant(6, false, party(24, 5.5, 0.36, -6, '#e2574c', '#fffaf0'))}${ant(38, true, party(24, 5.5, 0.36, -6))}${ant(70, false, party(24, 5.5, 0.36, -6, '#58b368', GOLD))}${ant(102, true, party(24, 5.5, 0.36, -6, '#4f9bd9', '#fffaf0'))}</g>
    <g class="fr-wob"><path d="M14 30L112 8Q120 22 114 38z" fill="#000" opacity=".13" transform="translate(2 4)"/><path d="M12 30L112 8Q120 22 114 38z" fill="#e0a93a"/><path d="M48 22l6 12 16 1-7-16zM84 14l8 21 14 1-9-25z" fill="#24408e"/><path d="M12 30L112 8" style=${pen('#f6d98a', 1.6)}/><path d="M112 8Q120 22 114 38" style=${pen('#c62a22', 4)}/><circle cx="10" cy="30" r="5" fill="#fffdf6"/><circle cx="8.500" cy="28.500" r="1.800" fill="#fff"/></g></svg>` },
];

/* ---- Home Ground: one at a time, behind the panels or in the lane above the dock, every path written against the page's measures ---- */
const pol = (r: number, a: number): string => `${f1(r * Math.cos((a * Math.PI) / 180))} ${f1(r * Math.sin((a * Math.PI) / 180))}`;
const BALL = svg`<circle r="22" fill="#fff"/><path d="M${[0, 1, 2, 3, 4].map((k) => pol(8.5, -90 + 72 * k)).join('L')}z${[0, 1, 2, 3, 4].map((k) => { const t = -90 + 72 * k; return `M${pol(14, t)}L${pol(18, t - 19)}L${pol(22, t - 13)}A22 22 0 0 1 ${pol(22, t + 13)}L${pol(18, t + 19)}z`; }).join('')}" fill=${INK}/><path d=${[0, 1, 2, 3, 4].map((k) => `M${pol(8.5, -90 + 72 * k)}L${pol(14, -90 + 72 * k)}`).join('')} stroke=${INK} stroke-width="1.500" fill="none"/><path d="M${pol(22, -35)}A22 22 0 0 1 ${pol(22, 145)}A29.700 29.700 0 0 0 ${pol(22, -35)}z" opacity=".13"/><circle r="22" fill="none" stroke=${INK} stroke-width="1.600"/>`;
const CART = svg`<path d="M22-12 40-24" stroke=${INK} stroke-width="2.400" stroke-linecap="round"/><rect x="2" y="-20" width="22" height="13" rx="3" fill="#f47b20" stroke=${INK} stroke-width="1.200"/><path d="M8-7 6-1h8l-2-6z" fill="#f6f3e7"/><g class="gdx-wheel"><circle cx="20" cy="-5" r="5" fill=${INK}/><path d="M20-9v8M16-5h8" stroke="#f6f3e7" stroke-width="1"/></g>${hat(12, -20.5, 0.6, -8)}`;
const wide = (c: { lay?: { phone: boolean } }): boolean => !c.lay?.phone;
const gutter = (c: { lay?: { phone: boolean; gutter: number } }): boolean => !!c.lay && !c.lay.phone && c.lay.gutter >= 10;
const BURST = (r: number): TemplateResult => svg`${Array.from({ length: 12 }, (_, i) => svg`<circle cx=${pol(r, i * 30).split(' ')[0]} cy=${pol(r, i * 30).split(' ')[1]} r="3" fill=${PARTY[i % 5]}/><circle cx=${pol(r * 0.56, i * 30 + 15).split(' ')[0]} cy=${pol(r * 0.56, i * 30 + 15).split(' ')[1]} r="2" fill=${PARTY[(i + 2) % 5]}/>`)}`;
const SPORTS: Visitor[] = [
  // a soccer ball in a Santa hat lobs over the top of the page
  { id: 'x-ball', ms: 5600, move: 'gd-st', flip: false, weight: 4, when: (c) => xmas(c) && wide(c), art: html`<i class="gd-in"><i class="gd-b gdx-lob"><i class="gd-k gdx-rock"><svg viewBox="0 0 1 1" width="1" height="1">${BALL}${hat(1, -20, 1.5, -10)}</svg></i></i></i>` },
  // the line marker has a Santa hat on and paints a row of stars along the top of the dock
  { id: 'x-marker', ms: 4600, move: 'gd-st gd-fade', flip: false, front: true, lane: true, weight: 3, when: (c) => xmas(c) && gutter(c), art: html`<i class="gd-in">${[0.07, 0.15, 0.23, 0.31, 0.39, 0.47].map((k, i) => html`<i class="gd-b gdx-star" style="left:calc(var(--aw) * ${k});top:calc(var(--dt) - 8px * var(--gk, 1));animation-delay:calc(var(--t) * ${(0.07 + k * 1.44).toFixed(3)})"><svg viewBox="0 0 1 1" width="1" height="1"><path d=${starPath(i % 2 ? 5.5 : 7)} fill="#f7f5ee"/></svg></i>`)}<i class="gd-b gdx-cart"><svg viewBox="0 0 1 1" width="1" height="1">${CART}</svg></i></i>` },
  // New Year: two fireworks go up over the far end of the ground
  { id: 'x-fireworks-ny', ms: 3600, move: 'gd-st', flip: false, weight: 4, when: (c) => ny(c) && wide(c), art: html`<i class="gd-in"><i class="gd-b gdx-fw" style="--fx:.78;--fy:.5"><i class="gdx-up"><svg viewBox="0 0 1 1" width="1" height="1"><path d="M0 0v26" stroke="#f6f3e7" stroke-width="2" stroke-linecap="round" opacity=".8"/></svg></i><i class="gdx-burst"><svg viewBox="0 0 1 1" width="1" height="1">${BURST(40)}</svg></i></i><i class="gd-b gdx-fw" style="--fx:.63;--fy:.42;--fd:.22"><i class="gdx-up"><svg viewBox="0 0 1 1" width="1" height="1"><path d="M0 0v26" stroke="#f6f3e7" stroke-width="2" stroke-linecap="round" opacity=".8"/></svg></i><i class="gdx-burst"><svg viewBox="0 0 1 1" width="1" height="1">${BURST(28)}</svg></i></i></i>` },
];

/* ---- Obsidian: no characters, only light ---- */
const OBSIDIAN: Visitor[] = [
  // one fine gold star crosses the headliner, slowly
  { id: 'x-star', ms: 64000, move: 'across', y: [5, 13], weight: 1, when: xmas, art: html`<svg class="obx-star" width="170" height="24" viewBox="0 0 170 24" aria-hidden="true"><defs><linearGradient id="obx-tail"><stop offset="0" stop-color="#ffd68a" stop-opacity="0"/><stop offset="1" stop-color="#ffe9c2" stop-opacity=".75"/></linearGradient></defs><path d="M0 12L152 11.400v1.200z" fill="url(#obx-tail)"></path><path class="obx-tw" d="M158 1Q158.700 11.300 169 12Q158.700 12.700 158 23Q157.300 12.700 147 12Q157.300 11.300 158 1z" fill="#ffe9c2"></path></svg>` },
  // New Year: one far-off firework opens in hairlines and fades
  { id: 'x-bloom-ny', ms: 5600, move: 'obx-bloom', y: [5, 14], weight: 1, flip: false, when: ny, art: html`<svg class="obx-star" width="120" height="120" viewBox="-60 -60 120 120" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => svg`<path d="M${pol(16, i * 20)}L${pol(i % 2 ? 44 : 54, i * 20)}" stroke="rgba(255,226,170,.8)" stroke-width=".8" stroke-linecap="round"></path><circle cx=${pol(i % 2 ? 46 : 56, i * 20).split(' ')[0]} cy=${pol(i % 2 ? 46 : 56, i * 20).split(' ')[1]} r="1" fill="#fff3d6"></circle>`)}</svg>` },
];

export const FESTIVE: Record<string, Visitor[]> = { sea: SEA, reef: REEF, bush: BUSH, space: SPACE, fridge: FRIDGE, sports: SPORTS, obsidian: OBSIDIAN };

export const festiveCss = css`
  /* helpers every world's festive visitors share: each takes its speed and reach from custom properties */
  .fx-wig { transform-box: fill-box; transform-origin: var(--o, center); animation: fx-wig var(--p, .5s) ease-in-out infinite alternate; }
  @keyframes fx-wig { from { transform: rotate(var(--a, -10deg)); } to { transform: rotate(var(--b, 10deg)); } }
  .fx-bob { animation: fx-bob var(--p, .5s) ease-in-out infinite alternate; }
  @keyframes fx-bob { from { transform: translateY(0); } to { transform: translateY(var(--h, -4px)); } }
  .fx-flap { transform-box: fill-box; transform-origin: var(--o, 50% 100%); animation: fx-flap var(--p, .3s) ease-in-out infinite alternate; }
  @keyframes fx-flap { from { transform: scaleY(1); } to { transform: scaleY(var(--f, -.6)); } }
  .fx-tw { animation: fx-tw var(--p, 1.1s) ease-in-out infinite alternate; }
  @keyframes fx-tw { from { opacity: .25; } to { opacity: 1; } }
  .fx-rise { animation: fx-rise var(--p, 2.4s) ease-in infinite; }
  @keyframes fx-rise { from { transform: translateY(0); opacity: .9; } to { transform: translateY(-34px); opacity: 0; } }
  .fx-blow { transform-box: fill-box; transform-origin: 0 50%; animation: fx-blow 1.3s ease-in-out infinite alternate; }
  @keyframes fx-blow { from, 35% { transform: scaleX(.2); } 65%, to { transform: scaleX(1); } }
  /* the reef: the turtle and its sleigh are wide, so they stop further along, clear of the clock */
  .reefx-wide { --p: max(27vw, 690px); }
  @media (max-width: 600px) { .reefx-wide { --p: 99vw; } }
  /* the fridge: the gingerbread magnet rocks on its magnet while it slides */
  .frx-wob { transform-origin: 50% 20%; animation: frx-wob .9s ease-in-out infinite alternate; }
  @keyframes frx-wob { from { transform: rotate(-9deg); } to { transform: rotate(9deg); } }
  /* Home Ground */
  .gdx-lob { animation: gdx-lob var(--t) linear both; }
  @keyframes gdx-lob { 0% { transform: translate(calc(var(--aw) + 44px), calc(var(--at) * .95)) scale(1.15); animation-timing-function: cubic-bezier(.2,.6,.5,1); } 46% { transform: translate(calc(var(--aw) * .74), calc(var(--at) * .36)) scale(1); animation-timing-function: cubic-bezier(.5,0,.8,.5); } 100% { transform: translate(var(--cx), calc(var(--at) + 120px)) scale(.8); } }
  .gdx-rock { animation: gdx-rock .8s ease-in-out infinite alternate; }
  @keyframes gdx-rock { from { transform: rotate(-13deg); } to { transform: rotate(11deg); } }
  .gdx-cart { animation: gdx-cart var(--t) linear both; }
  @keyframes gdx-cart { 0% { transform: translate(-44px, calc(var(--dt) + 3px)); opacity: 1; } 80% { transform: translate(calc(var(--aw) * .54), calc(var(--dt) + 3px)); opacity: 1; } 100% { transform: translate(calc(var(--aw) * .54 + 70px), calc(var(--dt) + 3px)); opacity: 0; } }
  .gdx-cart svg, .gdx-star svg { scale: var(--gk, 1); transform-origin: 0 0; }
  .gdx-wheel { transform-origin: 20px -5px; animation: gdx-wheel .23s linear infinite; }
  @keyframes gdx-wheel { to { transform: rotate(360deg); } }
  .gdx-star { animation: gdx-star .34s cubic-bezier(.2,1.4,.4,1) both; }
  @keyframes gdx-star { from { transform: scale(0) rotate(-50deg); opacity: 0; } to { transform: scale(1) rotate(0deg); opacity: 1; } }
  .gdx-fw { transform: translate(calc(var(--aw) * var(--fx)), calc(var(--at) * var(--fy))); }
  .gdx-up { animation: gdx-up var(--t) linear both; animation-delay: calc(var(--t) * var(--fd, 0)); }
  @keyframes gdx-up { 0% { transform: translateY(calc(var(--at) * .9)); opacity: 0; animation-timing-function: cubic-bezier(.2,.7,.4,1); } 5% { opacity: 1; } 30% { transform: translateY(0); opacity: 1; } 34%, 100% { transform: translateY(0); opacity: 0; } }
  .gdx-burst { animation: gdx-burst var(--t) linear both; animation-delay: calc(var(--t) * var(--fd, 0)); }
  @keyframes gdx-burst { 0%, 30% { transform: scale(.05); opacity: 0; animation-timing-function: cubic-bezier(.1,.8,.3,1); } 33% { opacity: 1; } 62% { transform: scale(1); opacity: 1; } 78%, 100% { transform: scale(1.1) translateY(8px); opacity: 0; } }
  /* Obsidian */
  .obx-star { display: block; overflow: visible; filter: drop-shadow(0 0 4px rgba(255,214,140,.7)); }
  .obx-tw { transform-box: fill-box; transform-origin: center; animation: obx-tw 4.6s ease-in-out infinite alternate; }
  @keyframes obx-tw { from { opacity: .5; transform: scale(.8); } to { opacity: 1; transform: scale(1); } }
  .obx-bloom { left: var(--x); animation: obx-bloom var(--t) cubic-bezier(.1,.7,.3,1) both; }
  @keyframes obx-bloom { 0% { transform: scale(.08); opacity: 0; } 10% { opacity: .9; } 55% { transform: scale(1); opacity: .7; } 100% { transform: scale(1.06) translateY(10px); opacity: 0; } }
`;
