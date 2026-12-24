import { build, type Voice } from './sound';

/* ------------------------------------------------------------------ *
 * Christmas and New Year: the drawings (plain SVG text, so the canvas and the planner's banner share them) and the tunes.
 * Everything is drawn or worked out here: no files, no recordings. The three carols are traditional.
 * ------------------------------------------------------------------ */

/** (0.39.5) 'box' is Boxing Day and 'hol' the holiday days from the 27th to the 30th: the whole stretch from Christmas Eve to New Year's Day is dressed */
export type FestId = 'xeve' | 'xmas' | 'box' | 'hol' | 'nye' | 'nyd';

/* ---------------- the characters ---------------- */
/** a kangaroo in mid leap, facing right, 120 x 100. `hat`: antlers on a headband (red nose for the one in front) or a party hat */
export const roo = (hat: 'antlers' | 'red' | 'party', scarf = '#e63946'): string => `
  <path d="M36 60 C18 62 8 74 1 91 C14 84 26 79 42 75 Z" fill="#a8683a"/>
  <path d="M41 76 L27 90 L12 92" stroke="#8f5630" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="M30 66 C28 47 46 37 65 37 C76 36 82 29 86 20 C95 24 98 35 93 46 C87 60 74 70 57 75 C43 79 31 77 30 66Z" fill="#c07d49"/>
  <path d="M58 74 C74 69 87 59 92 45 C84 53 72 60 58 63 C50 66 50 75 58 74Z" fill="#efd3ad"/>
  <ellipse cx="46" cy="67" rx="16" ry="12" fill="#b57341"/>
  <path d="M80 49 q11 1 13 11" stroke="#a8683a" stroke-width="5.5" stroke-linecap="round" fill="none"/>
  <path d="M74 52 q10 4 10 14" stroke="#c07d49" stroke-width="5.5" stroke-linecap="round" fill="none"/>
  <ellipse cx="82" cy="4" rx="4.2" ry="11" transform="rotate(-24 82 4)" fill="#a8683a"/><ellipse cx="82" cy="5" rx="2" ry="8" transform="rotate(-24 82 5)" fill="#f3c3b0"/>
  <ellipse cx="91" cy="2" rx="4.2" ry="11" transform="rotate(-6 91 2)" fill="#c07d49"/><ellipse cx="91" cy="3" rx="2" ry="8" transform="rotate(-6 91 3)" fill="#f3c3b0"/>
  <path d="M80 18 C80 9 92 7 99 12 L112 18 C117 21 115 28 109 28 L94 29 C86 30 80 26 80 18Z" fill="#c07d49"/>
  <path d="M100 22 L112 19 C117 22 115 28 109 28 L98 28Z" fill="#efd3ad"/>
  <circle cx="98" cy="16.5" r="3" fill="#2b1a10"/><circle cx="99" cy="15.5" r="1" fill="#fff"/>
  ${hat === 'red' ? '<circle cx="114" cy="20" r="8" fill="#ff3b3b" opacity=".35"/><circle cx="114" cy="20" r="4.6" fill="#ff3b3b"/><circle cx="112.6" cy="18.4" r="1.4" fill="#fff"/>' : '<ellipse cx="114" cy="20" rx="3" ry="2.4" fill="#2b1a10"/>'}
  <path d="M77 27 q9 8 19 4 l-1 6 q-10 5 -21 -3z" fill="${scarf}"/><path d="M78 32 l-9 13 7 3 7 -13z" fill="${scarf}"/>
  ${hat === 'party' ? '<path d="M83 10 L85 -14 L99 7 Z" fill="#7c3aed"/><path d="M84 1 l9 -4 M83.500 8 l13 -5" stroke="#ffd23f" stroke-width="2.600"/><circle cx="85" cy="-14" r="4" fill="#ff5d8f"/>'
    : '<g stroke="#7a4a22" stroke-width="3" stroke-linecap="round" fill="none"><path d="M85 9 q-3 -12 -12 -17 M80 -3 q-6 1 -10 -1 M77 -6 q1 -5 -1 -9"/><path d="M96 9 q3 -12 11 -16 M101 -3 q6 0 9 -2 M104 -6 q-1 -5 1 -9"/></g><path d="M82 11 q8 -5 16 -1" stroke="#e63946" stroke-width="3.500" fill="none" stroke-linecap="round"/>'}`;

/** a quokka in a Santa hat, looking over the edge of the screen, 140 x 120 */
export const quokka = `
  <ellipse cx="38" cy="50" rx="15" ry="16" fill="#8a5a36"/><ellipse cx="38" cy="52" rx="8" ry="9" fill="#e9b7a0"/><ellipse cx="102" cy="50" rx="15" ry="16" fill="#8a5a36"/><ellipse cx="102" cy="52" rx="8" ry="9" fill="#e9b7a0"/>
  <path d="M26 84 C26 52 46 40 70 40 C94 40 114 52 114 84 C114 110 98 122 70 122 C42 122 26 110 26 84Z" fill="#a8713f"/><ellipse cx="70" cy="98" rx="30" ry="22" fill="#d9b083"/>
  <circle cx="51" cy="76" r="7.500" fill="#20130b"/><circle cx="89" cy="76" r="7.500" fill="#20130b"/><circle cx="53.500" cy="73" r="2.600" fill="#fff"/><circle cx="91.500" cy="73" r="2.600" fill="#fff"/>
  <path d="M61 88 h18 l-9 9z" fill="#20130b" stroke="#20130b" stroke-width="3" stroke-linejoin="round"/><path d="M52 98 q18 18 36 0" stroke="#20130b" stroke-width="3.500" fill="none" stroke-linecap="round"/><path d="M63 104 h14 v5 q-7 5 -14 0z" fill="#fff"/>
  <circle cx="40" cy="92" r="6" fill="#ff8f7a" opacity=".55"/><circle cx="100" cy="92" r="6" fill="#ff8f7a" opacity=".55"/>
  <path d="M40 42 C44 8 78 -4 108 16 C98 18 98 30 100 42Z" fill="#d7263d"/><rect x="34" y="36" width="72" height="13" rx="6.500" fill="#fff"/><circle cx="110" cy="18" r="8.500" fill="#fff"/>
  <ellipse cx="30" cy="116" rx="12" ry="9" fill="#8a5a36"/><ellipse cx="110" cy="116" rx="12" ry="9" fill="#8a5a36"/>`;
/** a ringtail possum hanging by its tail from the lights, 90 x 170 */
export const possum = `
  <path d="M46 -20 C62 8 34 26 44 60" stroke="#6d6670" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M46 -20 C52 -8 50 0 47 10" stroke="#f3eef2" stroke-width="9" fill="none" stroke-linecap="round"/>
  <ellipse cx="45" cy="84" rx="22" ry="30" fill="#837a86"/><ellipse cx="45" cy="88" rx="13" ry="21" fill="#efe6ea"/>
  <path d="M27 92 q-15 12 -9 26 M63 92 q15 12 9 26" stroke="#837a86" stroke-width="7" stroke-linecap="round" fill="none"/>
  <circle cx="20" cy="112" r="9" fill="#837a86"/><circle cx="70" cy="112" r="9" fill="#837a86"/><circle cx="20" cy="112" r="5" fill="#f0b8b0"/><circle cx="70" cy="112" r="5" fill="#f0b8b0"/>
  <path d="M20 122 C20 104 32 98 45 98 C58 98 70 104 70 122 C70 138 58 146 45 146 C32 146 20 138 20 122Z" fill="#918794"/><ellipse cx="45" cy="134" rx="13" ry="10" fill="#efe6ea"/>
  <circle cx="34" cy="120" r="7" fill="#1c1418"/><circle cx="56" cy="120" r="7" fill="#1c1418"/><circle cx="36" cy="118" r="2.400" fill="#fff"/><circle cx="58" cy="118" r="2.400" fill="#fff"/>
  <ellipse cx="45" cy="130" rx="4.500" ry="3.500" fill="#e58b86"/><path d="M38 137 q7 6 14 0" stroke="#1c1418" stroke-width="2.200" fill="none" stroke-linecap="round"/>
  <path d="M24 108 h42 l-3 -7 h-36z" fill="#2f9e62"/><path d="M41 104 l-12 -8 v14z M49 104 l12 -8 v14z" fill="#e63946"/><circle cx="45" cy="104" r="4.500" fill="#e63946"/>`;

const gift = (x: number, y: number, w: number, h: number, c: string, r: string): string => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.500" fill="${c}"/><rect x="${x + w / 2 - w * 0.09}" y="${y}" width="${w * 0.18}" height="${h}" fill="${r}"/><rect x="${x}" y="${y + h * 0.36}" width="${w}" height="${h * 0.16}" fill="${r}"/><path d="M${x + w / 2} ${y} c-${w * 0.34} -${h * 0.36} -${w * 0.36} 0 0 0 c${w * 0.34} -${h * 0.36} ${w * 0.36} 0 0 0" fill="none" stroke="${r}" stroke-width="${Math.max(1.6, w * 0.08)}"/></g>`;

/** the sleigh: Santa in his sunglasses, the sack behind him, 200 x 140, facing right */
export const sleigh = `
  <path d="M22 72 C2 46 16 14 44 16 C72 18 78 46 68 76 Z" fill="#9c6b3f"/><path d="M30 30 q14 -9 28 0" stroke="#7a4f2b" stroke-width="3" fill="none"/>
  ${gift(12, 2, 24, 22, '#2a9d8f', '#ffd23f')}${gift(38, -6, 22, 26, '#ffd23f', '#e63946')}${gift(56, 10, 18, 18, '#7c3aed', '#fff')}
  <path d="M84 84 C80 56 94 42 111 42 C129 42 139 57 137 84Z" fill="#d7263d"/><path d="M111 44 v38" stroke="#fff" stroke-width="7"/><rect x="83" y="70" width="55" height="8" fill="#2b1a10"/><rect x="105" y="68" width="12" height="12" rx="2" fill="none" stroke="#ffd23f" stroke-width="3"/>
  <path d="M128 58 q17 -3 21 -20" stroke="#d7263d" stroke-width="11" stroke-linecap="round" fill="none"/><circle cx="150" cy="35" r="7" fill="#fff"/><circle cx="152" cy="29" r="6.500" fill="#2f9e62"/>
  <circle cx="113" cy="30" r="15" fill="#f6c7a4"/>
  <path d="M98 32 C98 54 112 60 118 58 C130 55 131 42 128 32 C122 39 118 36 114 36 C108 36 103 40 98 32Z" fill="#fff"/><path d="M106 36 q8 -5 9 0 q5 -5 11 -1 q-5 6 -11 3 q-6 3 -9 -2z" fill="#eef3f7"/>
  <circle cx="118" cy="33" r="3" fill="#ef9d85"/>
  <path d="M100 25 h27 v3 c0 8 -11 8 -12 1 h-2 c-1 7 -13 7 -13 -1z" fill="#14202c"/><path d="M103 27 l4 0 M118 27 l4 0" stroke="#7fd0ff" stroke-width="1.800" stroke-linecap="round"/>
  <path d="M97 21 C98 2 114 -7 134 2 C126 3 127 12 128 21Z" fill="#d7263d"/><rect x="94" y="17" width="37" height="8" rx="4" fill="#fff"/><circle cx="136" cy="3" r="5.500" fill="#fff"/>
  <path d="M22 62 C20 98 30 114 56 114 H138 C166 114 176 94 175 64 C164 78 148 82 130 80 H78 C56 80 44 74 40 54 C34 46 24 50 22 62Z" fill="#c1121f"/>
  <path d="M27 64 C27 92 36 106 58 106 H136 C156 106 166 94 169 76" stroke="#ffd23f" stroke-width="3.500" fill="none" stroke-linecap="round"/>
  <path d="M84 98 l5 -9 5 9 10 1 -7 7 2 9 -10 -4 -9 4 2 -9 -7 -7z" transform="translate(6 -4) scale(.9)" fill="#ffd23f"/>
  <path d="M60 114 v12 M128 114 v12" stroke="#d9a520" stroke-width="5"/><path d="M14 128 H156 q28 0 28 -22 q0 -12 -10 -11" stroke="#ffd23f" stroke-width="6" stroke-linecap="round" fill="none"/>`;

/** the tree, 90 x 130: `tw` marks a light that twinkles */
export const tree = `
  <rect x="38" y="108" width="14" height="18" fill="#7a4a22"/>
  <path d="M45 8 L68 44 H57 L77 74 H64 L88 110 H2 L26 74 H13 L33 44 H22Z" fill="#1f8a4c"/><path d="M45 8 L68 44 H57 L77 74 H64 L88 110 H50 Z" fill="#17703c"/>
  <path d="M30 46 q16 9 31 -2 M21 76 q24 13 47 -3 M9 107 q36 -12 70 -10" stroke="#ffe9a8" stroke-width="2.500" fill="none"/>
  ${[[38, 34, '#ff5d5d'], [53, 38, '#ffd23f'], [32, 58, '#5cc8ff'], [50, 62, '#ff5d5d'], [62, 66, '#ff9ed2'], [24, 90, '#ffd23f'], [42, 88, '#ff5d5d'], [58, 94, '#5cc8ff'], [74, 100, '#ffd23f']].map(([x, y, c], i) => `<circle class="fp-tw" style="--dl:${(i % 5) * 0.32}s" cx="${x}" cy="${y}" r="4.200" fill="${c}"/>`).join('')}
  <path class="fp-star" d="M45 -6 l4.500 9 10 1.500 -7.200 7 1.700 10 -9 -4.700 -9 4.700 1.700 -10 -7.200 -7 10 -1.500z" fill="#ffd23f"/>
  ${gift(4, 112, 22, 16, '#e63946', '#fff')}${gift(62, 108, 24, 20, '#3a86ff', '#ffd23f')}`;

/** one firework drawn as rays, about its own middle */
const rays = (n: number, r: number, c: string, c2: string): string => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), l = i % 2 ? r : r * 0.72;
  return `<path d="M${(x * l * 0.35).toFixed(1)} ${(y * l * 0.35).toFixed(1)} L${(x * l * 0.86).toFixed(1)} ${(y * l * 0.86).toFixed(1)}" stroke="${i % 2 ? c : c2}" stroke-width="2.600" stroke-linecap="round"/><circle cx="${(x * l).toFixed(1)}" cy="${(y * l).toFixed(1)}" r="2.600" fill="${i % 2 ? c : c2}"/>`; }).join('');
const stars = (n: number, w: number, h: number): string => Array.from({ length: n }, (_, i) => `<circle class="${i % 3 ? '' : 'fp-tw'}" style="--dl:${(i % 7) * 0.3}s" cx="${(i * 137 + 23) % w}" cy="${(i * 53 + 7) % h}" r="${1 + (i % 3) * 0.5}" fill="#fff" opacity="${0.55 + (i % 4) * 0.13}"/>`).join('');
const TOWN = [[0, 34, 46], [40, 30, 62], [76, 44, 40], [124, 26, 78], [156, 38, 54], [200, 30, 92], [236, 46, 60], [288, 28, 74], [322, 40, 44], [368, 34, 84], [408, 30, 56], [444, 48, 38]];
const town = (x0: number, base: number, k: number): string => TOWN.map(([x, w, h], i) => `<rect x="${x0 + x * k}" y="${base - h * k}" width="${w * k}" height="${h * k + 30}" fill="${i % 2 ? '#1a1446' : '#221a58'}"/>${Array.from({ length: Math.floor(h / 15) }, (_, j) => `<rect class="${(i + j) % 4 ? '' : 'fp-tw'}" style="--dl:${((i * 3 + j) % 6) * 0.4}s" x="${x0 + (x + 6 + (j % 2) * (w / 2 - 3)) * k}" y="${base - (h - 8 - j * 13) * k}" width="${5 * k}" height="${5 * k}" fill="#ffd98a" opacity="${(i + j) % 3 ? 0.85 : 0.4}"/>`).join('')}`).join('');

/** The planner's banner, 900 x 120: Christmas by moonlight with the sleigh going by, or fireworks over a town. */
export const bannerScene = (id: FestId): string => id === 'box' || id === 'hol' ? `
  <defs><linearGradient id="fpS${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a93dd"/><stop offset="1" stop-color="#b9e8ff"/></linearGradient></defs>
  <rect width="900" height="120" fill="url(#fpS${id})"/>
  <circle cx="560" cy="38" r="46" fill="#fff3b0" opacity=".4"/><circle cx="560" cy="38" r="29" fill="#ffd23f"/>
  <g fill="#fff" opacity=".9"><ellipse cx="330" cy="30" rx="34" ry="10"/><ellipse cx="352" cy="24" rx="22" ry="9"/><ellipse cx="840" cy="22" rx="30" ry="9"/></g>
  ${id === 'box' ? `<path d="M0 92 q150 -16 300 -4 t300 -2 t300 -6 v40 H0z" fill="#46b35c"/><path d="M0 107 q200 -10 400 -2 t500 -4 v20 H0z" fill="#339a4a"/>
  <g transform="translate(716 58)" fill="#f6e7bd" stroke="#b9975a" stroke-width="1"><rect x="0" y="0" width="5" height="38"/><rect x="11" y="0" width="5" height="38"/><rect x="22" y="0" width="5" height="38"/><rect x="-1" y="-4" width="14" height="4" rx="2"/><rect x="14" y="-4" width="14" height="4" rx="2"/></g>
  <g class="fp-char fp-fly"><circle cx="40" cy="44" r="7.500" fill="#d62839" stroke="#8f1422" stroke-width="1"/><path d="M34.500 41.500 q5.500 -3.500 11 0" stroke="#fff" stroke-width="1.400" fill="none"/></g>`
  : `<path d="M0 74 H900 V120 H0z" fill="#1f8fd0"/><path d="M0 80 q60 -7 120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0" stroke="#bfeaff" stroke-width="3" fill="none" opacity=".8"/>
  <path d="M0 98 q150 -12 300 -3 t300 -2 t300 -5 v40 H0z" fill="#f6d992"/><path d="M0 110 q200 -8 400 -2 t500 -3 v20 H0z" fill="#ecc873"/>
  <g transform="translate(706 40)"><rect x="-2" y="0" width="4" height="62" fill="#8a5a2b"/><path d="M-46 4 Q0 -40 46 4 Q23 -6 0 4 Q-23 -6 -46 4z" fill="#e63946"/><path d="M-23 -1 Q-12 -24 0 -30 Q-2 -12 0 4 Q-12 -4 -23 -1z M23 -1 Q12 -24 0 -30 Q2 -12 0 4 Q12 -4 23 -1z" fill="#fff"/></g>`}
  <g class="fp-char fp-hop"><g transform="translate(0 50) scale(.62)">${roo('red', '#ffd23f')}</g></g>
  <g transform="translate(812 8) scale(.8)">${tree}</g>` : id === 'xeve' || id === 'xmas' ? `
  <defs><linearGradient id="fpN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1f4d"/><stop offset="1" stop-color="#2a5d9f"/></linearGradient></defs>
  <rect width="900" height="120" fill="url(#fpN)"/>${stars(34, 900, 84)}
  <circle cx="560" cy="40" r="46" fill="#fff6d6" opacity=".16"/><circle cx="560" cy="40" r="30" fill="#fff6d6"/><circle cx="551" cy="33" r="5" fill="#eadfb4"/><circle cx="568" cy="46" r="7" fill="#eadfb4"/>
  <path d="M0 104 q130 -22 260 -6 t270 -2 t370 -4 v30 H0z" fill="#dcebfb"/><path d="M0 114 q180 -12 360 -2 t540 -4 v14 H0z" fill="#fff"/>
  <g class="fp-char fp-fly"><g transform="translate(0 6) scale(.52)"><path d="M172 62 Q300 84 470 40" stroke="#ffd23f" stroke-width="3" fill="none"/>${sleigh}
    <g class="fp-leap"><g transform="translate(220 6)">${roo('antlers', '#2f9e62')}</g></g><g class="fp-leap b"><g transform="translate(340 -4)">${roo('antlers')}</g></g><g class="fp-leap c"><g transform="translate(460 -14)">${roo('red', '#2f9e62')}</g></g></g></g>
  <g transform="translate(790 4) scale(.84)">${tree}</g><g transform="translate(722 44) scale(.5)">${tree}</g>` : `
  <defs><linearGradient id="fpY" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120b3d"/><stop offset=".7" stop-color="#4a2391"/><stop offset="1" stop-color="#c2418f"/></linearGradient></defs>
  <rect width="900" height="120" fill="url(#fpY)"/>${stars(26, 900, 70)}
  ${[[330, 40, 14, 34, '#ffd23f', '#fff', 0], [450, 30, 12, 26, '#5cc8ff', '#fff', 1.1], [575, 44, 16, 38, '#ff5d8f', '#ffd23f', 0.5], [700, 32, 14, 30, '#7dffa8', '#fff', 1.6], [820, 46, 16, 36, '#ff9f43', '#fff', 0.9]].map(([x, y, n, r, a, b, d]) => `<g transform="translate(${x} ${y})"><g class="fp-boom" style="--dl:${d}s">${rays(n as number, r as number, a as string, b as string)}</g></g>`).join('')}
  ${town(300, 112, 0.62)}${town(600, 114, 0.7)}
  <g class="fp-char fp-hop"><g transform="translate(0 52) scale(.62)">${roo('party', '#ffd23f')}</g></g>`;

/** A festive day's floor in the week, 150 x 144, drawn from the foot. */
export const floorScene = (id: FestId): string => id === 'box' || id === 'hol' ? `
  <defs><linearGradient id="fpF${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a93dd"/><stop offset="1" stop-color="#b9e8ff"/></linearGradient></defs>
  <rect width="150" height="144" fill="url(#fpF${id})"/><circle cx="116" cy="34" r="18" fill="#ffd23f"/>
  <path d="M0 112 q40 -10 80 -3 t70 -4 v40 H0z" fill="${id === 'box' ? '#46b35c' : '#f6d992'}"/>
  <g transform="translate(20 86)" fill="#f6e7bd" stroke="#b9975a" stroke-width="1"><rect x="0" y="0" width="4" height="30"/><rect x="9" y="0" width="4" height="30"/><rect x="18" y="0" width="4" height="30"/></g><circle cx="60" cy="72" r="6" fill="#d62839"/>
  <g class="fp-char" transform="translate(76 72) scale(.56)">${roo('red', '#ffd23f')}</g>` : id === 'xeve' || id === 'xmas' ? `
  <defs><linearGradient id="fpF${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${id === 'xeve' ? '#14306b' : '#0f5132'}"/><stop offset="1" stop-color="${id === 'xeve' ? '#3f77bd' : '#2f9e62'}"/></linearGradient></defs>
  <rect width="150" height="144" fill="url(#fpF${id})"/>${stars(16, 150, 90)}<path d="M0 124 q40 -12 80 -3 t70 -4 v30 H0z" fill="#fff"/>
  ${id === 'xeve' ? `<circle cx="116" cy="34" r="18" fill="#fff6d6"/><g transform="translate(14 32) scale(.78)">${tree}</g><g class="fp-char" transform="translate(76 78) scale(.56)">${roo('red')}</g>`
    : `<g transform="translate(6 22) scale(.86)">${tree}</g>${gift(92, 104, 24, 26, '#e63946', '#ffd23f')}${gift(114, 112, 28, 20, '#ffd23f', '#e63946')}${gift(102, 88, 18, 17, '#3a86ff', '#fff')}`}` : `
  <defs><linearGradient id="fpF${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${id === 'nye' ? '#120b3d' : '#3b1d8f'}"/><stop offset="1" stop-color="${id === 'nye' ? '#6b2fa8' : '#ff7ab0'}"/></linearGradient></defs>
  <rect width="150" height="144" fill="url(#fpF${id})"/>${stars(12, 150, 90)}
  <g transform="translate(44 46)"><g class="fp-boom">${rays(16, 30, '#ffd23f', '#fff')}</g></g><g transform="translate(108 32)"><g class="fp-boom" style="--dl:.8s">${rays(14, 24, '#5cc8ff', '#ff9ed2')}</g></g><g transform="translate(92 78)"><g class="fp-boom" style="--dl:1.500s">${rays(12, 20, '#7dffa8', '#fff')}</g></g>
  ${town(-10, 134, 0.42)}`;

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
