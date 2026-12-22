// Generated theme tokens – edit here, every view reads these CSS variables.
import sea from '../assets/bg-sea.jpg';
import sunset from '../assets/bg-sunset.jpg';
import reef from '../assets/bg-reef.jpg';
import bush from '../assets/bg-bush.jpg';
import space from '../assets/bg-space.jpg';

export type ThemeId = 'sea' | 'sunset' | 'reef' | 'bush' | 'space';
export interface ThemeDef { id: ThemeId; name: string; tagline: string; bg: string; vars: Record<string, string>;
  /** dark mode: the same place after dark. A second set of the theme's variables, laid over `vars` (dark.ts says when), and the layer that dims the photo behind the panels. Space has none: it is dark already. */
  dark?: Record<string, string>; dim?: string; }
const BG: Record<ThemeId, string> = { sea, sunset, reef, bush, space };

export const THEMES: ThemeDef[] = [
  { id: 'sea', name: 'Sea & Sun', tagline: 'Bright beach day', bg: BG.sea, vars: { '--ink': '#0b2236', '--ink2': '#2c4a63', '--ink3': '#566e82', '--glass': 'rgba(255,255,255,0.56)', '--glass-line': 'rgba(255,255,255,0.78)', '--shadow': '0 12px 32px rgba(8,40,70,0.12)', '--chip': 'rgba(255,255,255,0.74)', '--chip-strong': 'rgba(255,255,255,0.94)', '--chip-soft': 'rgba(255,255,255,0.36)', '--chip-faint': 'rgba(255,255,255,0.14)', '--track': 'rgba(11,34,54,0.13)', '--primary': '#0b5fa5', '--on-primary': '#ffffff', '--accent': '#c26a00', '--ok': '#0b7a52', '--p-1': '#0b5fa5', '--p-2': '#c2410c', '--p-3': '#a16207', '--p-4': '#0f766e', '--p-5': '#be185d', '--p-family': '#475569', '--on-person': '#ffffff', '--danger': '#c62828', '--ink-done': '#3d566b', '--wet': '#0f4c81' } },
  { id: 'sunset', name: 'Cottesloe Sunset', tagline: 'Warm and golden', bg: BG.sunset, vars: { '--ink': '#2b1408', '--ink2': '#5a3a26', '--ink3': '#765644', '--glass': 'rgba(255,250,244,0.58)', '--glass-line': 'rgba(255,255,255,0.75)', '--shadow': '0 12px 32px rgba(60,30,10,0.12)', '--chip': 'rgba(255,255,255,0.72)', '--chip-strong': 'rgba(255,255,255,0.92)', '--chip-soft': 'rgba(255,255,255,0.34)', '--chip-faint': 'rgba(255,255,255,0.12)', '--track': 'rgba(43,20,8,0.13)', '--primary': '#9a3412', '--on-primary': '#ffffff', '--accent': '#b45309', '--ok': '#15803d', '--p-1': '#1d4ed8', '--p-2': '#be123c', '--p-3': '#b45309', '--p-4': '#15803d', '--p-5': '#7e22ce', '--p-family': '#57534e', '--on-person': '#ffffff', '--danger': '#c62828', '--ink-done': '#5a3a26', '--wet': '#0f4c81' } },
  { id: 'reef', name: 'Coral Reef', tagline: 'Under the sea', bg: BG.reef, vars: { '--ink': '#03252b', '--ink2': '#1d4a51', '--ink3': '#2c555c', '--glass': 'rgba(236,255,255,0.66)', '--glass-line': 'rgba(255,255,255,0.6)', '--shadow': '0 12px 32px rgba(0,40,50,0.18)', '--chip': 'rgba(255,255,255,0.72)', '--chip-strong': 'rgba(255,255,255,0.94)', '--chip-soft': 'rgba(255,255,255,0.34)', '--chip-faint': 'rgba(255,255,255,0.12)', '--track': 'rgba(3,37,43,0.14)', '--primary': '#0e7490', '--on-primary': '#ffffff', '--accent': '#ea580c', '--ok': '#047857', '--p-1': '#1e40af', '--p-2': '#be185d', '--p-3': '#c2410c', '--p-4': '#047857', '--p-5': '#7c3aed', '--p-family': '#475569', '--on-person': '#ffffff', '--danger': '#c62828', '--ink-done': '#1d4a51', '--wet': '#0f4c81' } },
  { id: 'bush', name: 'Aussie Bush', tagline: 'Gum trees and red dirt', bg: BG.bush, vars: { '--ink': '#1c2a12', '--ink2': '#33432a', '--ink3': '#3f4f33', '--glass': 'rgba(252,250,238,0.7)', '--glass-line': 'rgba(255,255,255,0.7)', '--shadow': '0 12px 32px rgba(40,40,10,0.12)', '--chip': 'rgba(255,255,250,0.74)', '--chip-strong': 'rgba(255,255,250,0.94)', '--chip-soft': 'rgba(255,255,250,0.36)', '--chip-faint': 'rgba(255,255,250,0.14)', '--track': 'rgba(28,42,18,0.13)', '--primary': '#3f6212', '--on-primary': '#ffffff', '--accent': '#b45309', '--ok': '#15803d', '--p-1': '#1d4ed8', '--p-2': '#9d174d', '--p-3': '#b45309', '--p-4': '#4d7c0f', '--p-5': '#6d28d9', '--p-family': '#57534e', '--on-person': '#ffffff', '--danger': '#c62828', '--ink-done': '#33432a', '--wet': '#0f4c81' } },
  { id: 'space', name: 'Space Mission', tagline: 'Dark mode – blast off', bg: BG.space, vars: { '--ring-halo': '#0b0d2a', '--ink': '#f4f6ff', '--ink2': '#d8dcf8', '--ink3': '#b3b9e2', '--glass': 'rgba(22,24,58,0.72)', '--glass-line': 'rgba(255,255,255,0.14)', '--shadow': '0 12px 32px rgba(0,0,0,0.35)', '--chip': 'rgba(64,70,140,0.66)', '--chip-strong': 'rgba(84,92,172,0.82)', '--chip-soft': 'rgba(64,70,140,0.36)', '--chip-faint': 'rgba(64,70,140,0.16)', '--track': 'rgba(255,255,255,0.18)', '--primary': '#ffd166', '--on-primary': '#1a1640', '--accent': '#ffd166', '--ok': '#4ade80', '--p-1': '#7aa2ff', '--p-2': '#ff8fab', '--p-3': '#ffb86b', '--p-4': '#6ee7b7', '--p-5': '#c4a1ff', '--p-family': '#56607a', '--on-person': '#ffffff', '--danger': '#ff8a7a', '--ink-done': '#ccd1f2', '--wet': '#9fd4ff', '--on-ok': '#0b2414', '--on-danger': '#2a0b08', /* selected: a pale fill with dark ink; the tinted mix used by the light themes fell under AA here */ '--sel-bg': '#d6daff', '--sel-ink': '#14163a' } },
];

/** Person colours stay the same in every theme so each child is always recognisable. Each theme keeps its own `--p-family`, dark enough for the white initial on it. */
const PEOPLE: Record<string, string> = { '--p-1': '#2563eb', '--p-2': '#db2777', '--p-3': '#0f766e', '--p-4': '#c2410c', '--p-5': '#7c3aed', '--on-person': '#ffffff' };
for (const t of THEMES) Object.assign(t.vars, PEOPLE);
/**
 * Edges (batch 58, R-110). `--quiet-edge` is the line round a button that is not the page's one action; `--field-edge` is the stronger line, in the muted ink, round a box to type in and a switch that is off.
 * Both are whole shadows, and both are given in every set: the pale sets need them (their buttons and their cards are the same white), the dark sets and Space draw their edges with their fills.
 * `initial` leaves `--field-edge` with no value, so each box keeps the line it had. Dark sets are laid over the light ones, so what the light ones say is unsaid here.
 */
const EDGES = { '--quiet-edge': 'inset 0 0 0 1.5px color-mix(in srgb, var(--ink) 18%, transparent)', '--field-edge': 'inset 0 0 0 1.5px var(--ink3)' };
const NO_EDGES = { '--quiet-edge': 'none', '--field-edge': 'initial' };
/** The dock's record is a black disc: on a dark dock it wears a rim (R-116). */
const REC_RIM = '#94a1bd';
for (const t of THEMES) Object.assign(t.vars, t.id === 'space' ? { ...NO_EDGES, '--rec-rim': REC_RIM } : { ...EDGES, '--rec-rim': 'none' });

/**
 * Dark mode: each light theme after dark (Space needs none). The same keys as Space, so every page that reads the theme's variables follows.
 * Person colours are not here: they are the same in every theme, light or dark.
 * The chosen segment, tab or tile is a mid tone of the theme's own colour with a ring of it and the main ink (not a pale fill): the brightest fill on a dark page is kept for the one action.
 * `dim` is laid over the photo, so the place is still that place at night and never a flat black.
 */
const DARK: Partial<Record<ThemeId, { vars: Record<string, string>; dim: string }>> = {
  // Dusk over the ocean: indigo sky, a band of deep teal-blue water left a little brighter at the horizon, sand gone to slate.
  sea: { dim: 'linear-gradient(to bottom, rgba(6,16,44,0.74) 0%, rgba(10,28,64,0.68) 44%, rgba(12,34,70,0.70) 56.5%, rgba(6,38,66,0.54) 57.5%, rgba(4,22,44,0.68) 72%, rgba(5,16,36,0.79) 100%)', vars: { '--ring-halo': '#06121f', '--ink': '#eef5fb', '--ink2': '#cfdeeb', '--ink3': '#b0c3d6', '--glass': 'rgba(9,24,44,0.62)', '--glass-line': 'rgba(190,225,255,0.16)', '--shadow': '0 12px 32px rgba(1,8,18,0.42)', '--chip': 'rgba(58,104,152,0.54)', '--chip-strong': 'rgba(70,120,170,0.64)', '--chip-soft': 'rgba(58,104,152,0.32)', '--chip-faint': 'rgba(58,104,152,0.16)', '--track': 'rgba(200,228,255,0.20)', '--primary': '#8ccbf5', '--on-primary': '#06203a', '--accent': '#f2c97d', '--ok': '#6fdca4', '--p-family': '#55667a', '--danger': '#ff9485', '--ink-done': '#bccddd', '--wet': '#9ccfff', '--on-ok': '#06261a', '--on-danger': '#2e0b06', '--sel-bg': '#466b86', '--sel-ink': '#eef5fb', '--sel-ring': 'inset 0 0 0 2px #8ccbf5', '--mat': '#1f2f45', '--mat-lip': '#3a5170', '--mat-ink': '#dfe8f0' } },
  // The sun has gone: plum sky, a last ember glow on the horizon where the sun was, the beach in warm shadow.
  sunset: { dim: 'radial-gradient(circle at 72% 50%, rgba(255,112,48,0.20) 0%, rgba(255,112,48,0) 34%), linear-gradient(to bottom, rgba(30,12,40,0.76) 0%, rgba(58,20,44,0.67) 36%, rgba(96,34,30,0.56) 54%, rgba(30,12,28,0.72) 72%, rgba(18,8,18,0.77) 100%)', vars: { '--ring-halo': '#1a0a14', '--ink': '#fbf1ea', '--ink2': '#ead6ce', '--ink3': '#d2b9b4', '--glass': 'rgba(38,17,34,0.62)', '--glass-line': 'rgba(255,214,190,0.16)', '--shadow': '0 12px 32px rgba(14,4,10,0.42)', '--chip': 'rgba(136,74,94,0.58)', '--chip-strong': 'rgba(152,88,104,0.72)', '--chip-soft': 'rgba(136,74,94,0.37)', '--chip-faint': 'rgba(136,74,94,0.19)', '--track': 'rgba(255,220,200,0.20)', '--primary': '#ff9c85', '--on-primary': '#3a120a', '--accent': '#ffd08a', '--ok': '#86d9a0', '--p-family': '#6a5a66', '--danger': '#ff6b81', '--ink-done': '#d9c1ba', '--wet': '#a9cdf5', '--on-ok': '#0a2614', '--on-danger': '#32080e', '--sel-bg': '#96594f', '--sel-ink': '#fbf1ea', '--sel-ring': 'inset 0 0 0 2px #ff9c85', '--mat': '#38232e', '--mat-lip': '#573a47', '--mat-ink': '#efe3dc' } },
  // The reef below the light: shafts fade to a faint teal shimmer, corals keep a low warm glow, the floor falls to abyss.
  reef: { dim: 'linear-gradient(to bottom, rgba(3,34,46,0.63) 0%, rgba(2,26,38,0.68) 45%, rgba(2,14,24,0.74) 100%)', vars: { '--ring-halo': '#021519', '--ink': '#eafafa', '--ink2': '#d6eeef', '--ink3': '#a8cbcf', '--glass': 'rgba(4,28,36,0.62)', '--glass-line': 'rgba(170,240,240,0.15)', '--shadow': '0 12px 32px rgba(0,10,14,0.45)', '--chip': 'rgba(30,112,122,0.54)', '--chip-strong': 'rgba(40,128,138,0.64)', '--chip-soft': 'rgba(30,112,122,0.32)', '--chip-faint': 'rgba(30,112,122,0.16)', '--track': 'rgba(190,245,245,0.20)', '--primary': '#6fe0d0', '--on-primary': '#03252b', '--accent': '#ffab7e', '--ok': '#a3e07a', '--p-family': '#4f6670', '--danger': '#ff8696', '--ink-done': '#b4d4d7', '--wet': '#9fd0ff', '--on-ok': '#12260a', '--on-danger': '#32080f', '--sel-bg': '#367671', '--sel-ink': '#eafafa', '--sel-ring': 'inset 0 0 0 2px #6fe0d0', '--mat': '#19333a', '--mat-lip': '#2f5259', '--mat-ink': '#dcebec' } },
  // Gum trees against a night sky: eucalypt greens sink to charcoal, the red dirt holds a low campfire warmth.
  bush: { dim: 'radial-gradient(circle at 50% 96%, rgba(255,150,60,0.16) 0%, rgba(255,150,60,0) 38%), linear-gradient(to bottom, rgba(10,20,24,0.72) 0%, rgba(12,24,18,0.67) 44%, rgba(24,16,10,0.70) 62%, rgba(18,10,6,0.74) 100%)', vars: { '--ring-halo': '#0c130e', '--ink': '#f3f4e8', '--ink2': '#e0e4d3', '--ink3': '#bac1ad', '--glass': 'rgba(17,25,20,0.62)', '--glass-line': 'rgba(226,236,200,0.15)', '--shadow': '0 12px 32px rgba(4,8,4,0.45)', '--chip': 'rgba(88,110,82,0.54)', '--chip-strong': 'rgba(104,126,94,0.64)', '--chip-soft': 'rgba(88,110,82,0.32)', '--chip-faint': 'rgba(88,110,82,0.16)', '--track': 'rgba(230,238,205,0.20)', '--primary': '#b7dc84', '--on-primary': '#16260a', '--accent': '#e8a07a', '--ok': '#62d2a2', '--p-family': '#5c675b', '--danger': '#ff9080', '--ink-done': '#c4cab4', '--wet': '#a6cdf0', '--on-ok': '#10260c', '--on-danger': '#300a05', '--sel-bg': '#576b42', '--sel-ink': '#f3f4e8', '--sel-ring': 'inset 0 0 0 2px #b7dc84', '--mat': '#26321f', '--mat-lip': '#43523a', '--mat-ink': '#e6e8da' } },
};
for (const t of THEMES) { const d = DARK[t.id]; if (d) { t.dark = { ...d.vars, ...NO_EDGES, '--rec-rim': REC_RIM }; t.dim = d.dim; } }

const DIM = 'linear-gradient(rgba(8,12,22,.66), rgba(8,12,22,.74))';
export const themeById = (id: string): ThemeDef => THEMES.find((t) => t.id === id) ?? THEMES[0];
/**
 * Sea & Sun has a horizon you can find at a glance: the sky pales down to one crisp line and the sea begins under it
 * (the picture alone fades from cloud to water over a wide blur). It is drawn over the picture as part of the background, so it is there
 * with the ambient scene off, in calm mode and in the theme's thumbnail. It only ever LIGHTENS: pale sky is laid over the blur above the
 * line and nothing is laid over the sea, so no ink written over the picture can lose contrast. The line sits where the picture's water
 * has reached its full blue (57% down); the time-of-day tint goes over it in the evening like the rest of the picture.
 */
const HORIZON: Partial<Record<ThemeId, string>> = {
  sea: 'linear-gradient(to bottom, rgba(228,244,253,0) 42%, rgba(228,244,253,.97) 51%, rgba(232,246,254,.98) 56.7%, rgba(255,255,255,.98) 56.7%, rgba(255,255,255,.98) 57%, rgba(255,255,255,0) 57%)',
};
/** Does this theme have a dark version to wear? */
export const hasDark = (t: ThemeDef): boolean => !!t.dark;
/** The theme as inline variables. `--dim` is the layer that dims the photo and the world drawn over it in the dark (styles.ts: .dkdim); it is given in the light as well, so the two can fade into each other. `photo` is a family photo standing in for the theme's picture. */
export const themeStyle = (t: ThemeDef, dark = false, photo = ''): string => {
  const dk = dark && !!t.dark, vars = dk ? { ...t.vars, ...t.dark } : t.vars;
  return Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';') + `${t.dark ? `;--dim:${t.dim ?? DIM}` : ''};--bg:${photo ? `url('${photo}')` : `${HORIZON[t.id] ? `${HORIZON[t.id]}, ` : ''}url(${t.bg})`}`;
};
