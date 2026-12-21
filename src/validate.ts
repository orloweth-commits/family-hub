import { kidEntities, type FamilyHubConfig } from './types';
import { restMins } from './rest';

/* ------------------------------------------------------------------ *
 * The rules a card configuration must pass. The card applies them when
 * Home Assistant hands it a configuration (setConfig) and Settings applies
 * the same ones before it saves, so a save can never write a configuration
 * that the card would then refuse.
 * ------------------------------------------------------------------ */

/** A time as the configuration writes it: "6:30", "06:30" or "06:30:00". */
export const TIME_RE = /^\d{1,2}:\d{2}(:\d{2})?$/;
/** A real time of day ("24:10" and "7:75" are not). */
export const isTime = (t: unknown): boolean => { if (!TIME_RE.test(String(t ?? ''))) return false; const [h, m] = String(t).split(':').map(Number); return h < 24 && m < 60; };
export const isPin = (p: unknown): boolean => /^\d{4,8}$/.test(String(p ?? ''));
/** (batch 53, R-022) a PIN a family would guess first: one digit over and over (0000), a run up or down (1234, 9876, 7890), a pair or a
 *  half said twice (1212, 123123), or a year (1900 to 2099 as four digits). Settings refuses one as a new PIN; one already saved is never
 *  refused (the card still opens with it, and Settings says once that it is easy to guess). */
export const weakPin = (p: unknown): boolean => {
  const s = String(p ?? '');
  if (!/^\d{4,8}$/.test(s)) return false;
  const d = [...s].map(Number), steps = d.slice(1).map((x, i) => (x - d[i] + 10) % 10);
  if (steps.every((x) => x === steps[0]) && [0, 1, 9].includes(steps[0])) return true;
  if (s.slice(0, 2).repeat(s.length / 2) === s || (s.length % 2 === 0 && s.slice(0, s.length / 2).repeat(2) === s)) return true;
  return s.length === 4 && /^(19|20)\d\d$/.test(s);
};
/** What Settings says when a new PIN is one of those. */
export const WEAK_PIN = 'That PIN is easy to guess: a run, a repeat or a year. Please choose another.';

const hmOf = (t: string): number => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** A day as YYYY-MM-DD; a date the YAML editor stored as a full ISO time (an unquoted date) keeps its first ten characters */
const DAY_RE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;
/** Every helper the card itself reads or writes: each child's, the family jar, the voice's count and texts, the medicines' and the panel's message.
 *  None of them may be handed to the card as something else to drive (the screen's backlight wrote its brightness into the jar: R-099). */
export const ownHelpers = (config: FamilyHubConfig | null | undefined): Set<string> => {
  const out = new Set<string>(['input_number.family_jar', 'input_number.fh_voice_chars', 'input_text.fh_voice_id', 'input_text.fh_voice_files', 'input_text.fh_panel_message']);
  for (const k of config?.kids ?? []) if (k?.name || k?.id) { const e = kidEntities(k); for (const id of [e.points, e.lifetime, e.streak, e.grow, e.avatar, e.week, e.goal]) out.add(id); }
  const v = (config as { voice?: { count?: string; sync?: { voice?: string; files?: string } } } | null | undefined)?.voice;
  for (const id of [v?.count, v?.sync?.voice, v?.sync?.files]) if (id) out.add(id);
  for (const m of config?.meds ?? []) if (m?.id) { out.add(`input_datetime.fh_med_${m.id}`); out.add(`input_text.fh_med_${m.id}_by`); }
  return out;
};
/** What may set the screen's backlight: never one of the card's own helpers. Settings offers lights and number entities only (`pick`);
 *  the card still drives an input_number a family made for it, so one already in a configuration is not refused. */
export const backlightOk = (id: string, config: FamilyHubConfig | null | undefined, pick = false): boolean => (pick ? /^(light|number)\.[a-z0-9_]+$/ : /^(light|number|input_number)\.[a-z0-9_]+$/).test(id) && !ownHelpers(config).has(id);

/** The first thing wrong with a configuration, in words for the person who wrote it, or null when the card accepts it.
 *  With `states` (Settings passes Home Assistant's), the calendars, lists and weather it names must also be there; the card itself never
 *  refuses for that, so a list that is slow to appear after a restart cannot blank the panel. */
export const configError = (config: FamilyHubConfig | null | undefined, states?: Record<string, unknown>, was?: FamilyHubConfig | null): string | null => {
  const p = configProblem(config, states, was);
  return p ? `Family Hub: ${p.msg}` : null;
};
/** The same, with the section of Settings that holds the setting (a pane's id), so Settings can send the parent there. */
export const configProblem = (config: FamilyHubConfig | null | undefined, states?: Record<string, unknown>, was?: FamilyHubConfig | null): { pane: string; msg: string } | null => {
  const base = cardRules(config);
  if (base) return { pane: PANE_OF.find(([re]) => re.test(base))?.[1] ?? 'advanced', msg: base.replace(/^Family Hub: /, '') };
  const c = config!;
  // (batch 23, R-129) Settings' own checks and the ranges, for a configuration written by hand too
  const names = new Set<string>();
  for (const k of c.kids ?? []) {
    const n = String(k.name).trim().toLowerCase();
    if (names.has(n)) return { pane: 'children', msg: `two children are called ${k.name}; each needs a different name` };
    names.add(n);
    if (k.bedtime !== undefined && !isTime(k.bedtime)) return { pane: 'children', msg: `${k.name}’s bedtime should be a time like "19:30"` };
    if (k.leave_by !== undefined && !isTime(k.leave_by)) return { pane: 'morning', msg: `${k.name}’s leave_by should be a time like "07:50"` };
    if (k.star !== undefined && !(num(k.star) && k.star >= 1)) return { pane: 'children', msg: `star for ${k.name} should be a number of points, 1 or more` };
    for (const r of [...(k.rewards ?? []), ...(k.rewards_draft ?? [])]) {
      if (!String(r?.name ?? '').trim()) return { pane: 'rewards', msg: `every reward of ${k.name}’s needs a name` };
      if (!(num(r.cost) && r.cost >= 0)) return { pane: 'rewards', msg: `the cost of “${r.name}” should be a number of points, 0 or more` };
      if (r.weekly !== undefined && !Number.isInteger(r.weekly)) return { pane: 'rewards', msg: `weekly on “${r.name}” should be a whole number of times a week` };
    }
  }
  const jar = c.jar;
  if (jar?.target !== undefined && !(num(jar.target) && jar.target >= 1)) return { pane: 'rewards', msg: 'jar.target should be a number of marbles, 1 or more' };
  if (jar?.term_points !== undefined && !(num(jar.term_points) && jar.term_points >= 0)) return { pane: 'rewards', msg: 'jar.term_points should be a number of points, 0 or more (0 = off)' };
  const m = c.morning ?? {};
  for (const [k, t] of [['start', m.start], ['end', m.end], ['leave_by', m.leave_by]] as const) if (t !== undefined && !isTime(t)) return { pane: 'morning', msg: `morning.${k} should be a time like "06:30"` };
  const ms = hmOf(m.start ?? '06:30'), me = hmOf(m.end ?? '08:45');
  if (me <= ms) return { pane: 'morning', msg: 'the morning board has to end after it starts' };
  // a child's own leaving time is checked against the board's end only where the configuration sets that end (it is used away from the board too)
  for (const [who, t] of [['the morning board', m.leave_by], ...(m.end !== undefined ? (c.kids ?? []).map((k) => [k.name, k.leave_by]) : [])] as [string, string | undefined][]) if (t !== undefined && hmOf(t) > me) return { pane: 'morning', msg: `${who === 'the morning board' ? 'the morning board’s' : `${who}’s`} leaving time is after the morning board ends` };
  for (const t of c.school_terms ?? []) {
    const [a, b] = Array.isArray(t) ? t : [];
    if (!DAY_RE.test(String(a ?? '')) || !DAY_RE.test(String(b ?? ''))) return { pane: 'morning', msg: 'each school term should be two dates like ["2027-01-27", "2027-04-02"]' };
    if (String(a).slice(0, 10) > String(b).slice(0, 10)) return { pane: 'morning', msg: `the term from ${a} ends before it starts` };
  }
  if (c.idle_seconds !== undefined && !(num(c.idle_seconds) && (c.idle_seconds === 0 || (c.idle_seconds >= 10 && c.idle_seconds <= 600)))) return { pane: 'advanced', msg: 'idle_seconds should be 0 (never) or a number of seconds from 10 to 600' };
  if (c.music_home_seconds !== undefined && !(num(c.music_home_seconds) && c.music_home_seconds >= 5 && c.music_home_seconds <= 600)) return { pane: 'music', msg: 'music_home_seconds should be a number of seconds from 5 to 600' };
  if (c.music_home !== undefined && !(Array.isArray(c.music_home) && c.music_home.every((x) => /^media_player\.[a-z0-9_]+$/.test(String(x))))) return { pane: 'music', msg: 'music_home should be a list of speakers, e.g. [media_player.kitchen]' };
  if (c.bins && !(Number.isInteger(c.bins.day) && c.bins.day >= 0 && c.bins.day <= 6)) return { pane: 'house', msg: 'bins.day should be the night they go out, 0 (Sunday) to 6' };
  const ids = new Set<string>();
  for (const d of c.meds ?? []) {
    if (!isTime(d.time)) return { pane: 'medicines', msg: `the time of “${d.label || d.id}” should be a real time like "06:30"` };
    if (!String(d.label ?? '').trim()) return { pane: 'medicines', msg: 'every medicine needs a label' };
    if (!/^[a-z0-9_]+$/.test(d.id)) return { pane: 'medicines', msg: `the id of “${d.label}” should be lower-case letters, figures and _` };
    if (ids.has(d.id)) return { pane: 'medicines', msg: 'two medicines share an id' };
    ids.add(d.id);
  }
  const q = c.quiet as { start?: string; end?: string } | undefined;
  for (const t of [q?.start, q?.end]) if (t !== undefined && !isTime(t)) return { pane: 'house', msg: 'quiet hours need times like "20:00"' };
  const n = c.night;
  if (n && (!isTime(n.start) || !isTime(n.end))) return { pane: 'house', msg: 'night start and end need real times like "21:00"' };
  if (n && hmOf(n.start) === hmOf(n.end)) return { pane: 'house', msg: 'the night screen cannot start and end at the same time' };
  for (const mo of c.music_moments ?? []) if (!String(mo?.name ?? '').trim() || (!String(mo.find ?? '').trim() && !String(mo.uri ?? '').trim())) return { pane: 'music', msg: 'every music moment needs a name and something to play' };
  for (const p of (c as { babysitter?: { contacts?: { name?: string; phone?: string }[] } }).babysitter?.contacts ?? []) if (!String(p?.name ?? '').trim() || !String(p?.phone ?? '').trim()) return { pane: 'info', msg: 'every contact needs a name and a number' };
  const art = (c as { art?: { presence?: string; presence_entity?: string; backlight?: string } }).art;
  if (art?.presence === 'sensor' && !art.presence_entity) return { pane: 'screen', msg: 'art.presence is sensor, so art.presence_entity needs a sensor' };
  if (art?.backlight !== undefined && !backlightOk(art.backlight, c)) return { pane: 'screen', msg: `art.backlight should be a light or a number that sets the screen’s brightness, not ${ownHelpers(c).has(art.backlight) ? 'one of the panel’s own helpers' : art.backlight}` };
  // what Home Assistant has: only when Settings passes its states (a save), never as the card starts
  // only for what this save names anew: one the configuration already named (a calendar since removed) is changed in the YAML, not in
  // Settings, so it must not stop every other save
  if (states && Object.keys(states).length) {
    const before = new Set<string>([...(was?.calendars ?? []).map((x) => x.entity), ...(was?.kids ?? []).map((k) => k.chores ?? ''), was?.reminders ?? '', was?.groceries ?? '', was?.weather ?? ''].filter(Boolean));
    const gone = (id: string | undefined): boolean => !!id && !(id in states) && !before.has(id);
    for (const cal of c.calendars ?? []) if (gone(cal.entity)) return { pane: 'advanced', msg: `there is no calendar ${cal.entity} in Home Assistant` };
    for (const k of c.kids ?? []) if (gone(k.chores)) return { pane: 'children', msg: `there is no list ${k.chores} in Home Assistant` };
    for (const id of [c.reminders, c.groceries]) if (gone(id)) return { pane: 'house', msg: `there is no list ${id} in Home Assistant` };
    if (gone(c.weather)) return { pane: 'advanced', msg: `there is no weather ${c.weather} in Home Assistant` };
  }
  return null;
};
/** Which section of Settings a message from the card's own first rules belongs to. */
const PANE_OF: [RegExp, string][] = [[/^Family Hub: (each )?screen_lock\b|^Family Hub: a screen_lock\b/, 'screen'], [/^Family Hub: art\.(painter|list|cost|cap|looks_per_day|interval_minutes|pictures|pictures_max)\b/, 'pictures'], [/^Family Hub: art\b/, 'screen'], [/^Family Hub: weekly on/, 'rewards'],
  [/^Family Hub: studio_after_jobs/, 'rewards'], [/^Family Hub: (every kid|ask for|ask_minutes)/, 'children'], [/^Family Hub: (every medicine|meds)/, 'medicines'], [/^Family Hub: (night|sounds|keep_on|all_off_wait)/, 'house'],
  [/^Family Hub: wall_exit/, 'screen'], [/^Family Hub: (pin_|parent_pin)/, 'pin'], [/^Family Hub: (voice|cues)/, 'music'], [/^Family Hub: (digest|approve)/, 'people'], [/’s cues/, 'children']];

/** The card's first rules, as they were before batch 23 (messages written for the person editing the YAML). */
const cardRules = (config: FamilyHubConfig | null | undefined): string | null => {
  if (!config) return 'Family Hub: missing configuration';
  for (const k of config.kids ?? []) {
    if (!k.name) return 'Family Hub: every kid needs a name';
    if (k.ask !== undefined && !['pictures', 'full', 'off'].includes(String(k.ask))) return `Family Hub: ask for ${k.name} should be pictures, full or off`;
    if (k.ask_minutes !== undefined && !(typeof k.ask_minutes === 'number' && Number.isFinite(k.ask_minutes) && k.ask_minutes >= 0)) return `Family Hub: ask_minutes for ${k.name} should be a number of minutes, 0 or more`;
    for (const r of [...(k.rewards ?? []), ...(k.rewards_draft ?? [])]) if (r?.weekly !== undefined && !(typeof r.weekly === 'number' && Number.isFinite(r.weekly) && r.weekly >= 0)) return `Family Hub: weekly on “${r.name}” should be a number of times a week, 0 or more`;
  }
  if (config.wall_exit !== undefined && !/^(script|button|input_button)\.[a-z0-9_]+$/.test(String(config.wall_exit))) return 'Family Hub: wall_exit should be a script or a button, like script.fh_wall_leave';
  for (const m of config.meds ?? []) if (!m?.id || !TIME_RE.test(String(m.time ?? ''))) return 'Family Hub: every medicine in "meds" needs an id and a time like "06:30"';
  for (const t of [config.night?.start, config.night?.end]) if (t !== undefined && !TIME_RE.test(String(t))) return 'Family Hub: night start and end need times like "21:00"';
  for (const c of config.calendars ?? []) {
    if (!c.entity?.startsWith('calendar.')) return `Family Hub: "${c.entity}" isn't a calendar entity`;
    for (const k of ['only', 'hide'] as const) if (c[k] !== undefined && !(Array.isArray(c[k]) && c[k]!.every((w) => typeof w === 'string'))) return `Family Hub: ${k} on "${c.entity}" should be a list of words, e.g. ${k}: [Western Australia]`;
  }
  const wait = (config as { all_off_wait?: unknown }).all_off_wait;
  if (wait !== undefined && !(typeof wait === 'number' && Number.isFinite(wait) && wait >= 0 && wait <= 30)) return 'Family Hub: all_off_wait should be a number of seconds, 0 to 30';
  if (config.pin_shuffle !== undefined && typeof config.pin_shuffle !== 'boolean') return 'Family Hub: pin_shuffle should be true or false';
  if (config.pin_minutes !== undefined && !(Number.isInteger(config.pin_minutes) && config.pin_minutes >= 0 && config.pin_minutes <= 60)) return 'Family Hub: pin_minutes should be a whole number of minutes from 0 to 60';
  if (config.studio_after_jobs !== undefined && typeof config.studio_after_jobs !== 'boolean') return 'Family Hub: studio_after_jobs should be true or false';
  if (config.parent_pin !== undefined && !isPin(config.parent_pin)) return 'Family Hub: parent_pin should be 4–8 digits (put it in quotes)';
  if (config.sounds !== undefined && config.sounds !== true && config.sounds !== false && config.sounds !== 'quiet') return 'Family Hub: sounds should be true, false or quiet';
  const keep = (config as { keep_on?: unknown }).keep_on;
  if (keep !== undefined && !(Array.isArray(keep) && keep.every((x) => typeof x === 'string'))) return 'Family Hub: keep_on should be a list of entity ids, e.g. [light.hallway_night]';
  const art = (config as { art?: Record<string, unknown> }).art;
  if (art !== undefined) {
    if (!art || typeof art !== 'object' || Array.isArray(art)) return 'Family Hub: art should be a group of options, e.g. art: { idle_minutes: 3 }';
    if (art.frame !== undefined && art.frame !== 'full' && art.frame !== 'mat') return 'Family Hub: art.frame should be full or mat';
    for (const k of ['idle_minutes', 'interval_minutes', 'cap', 'cost', 'looks_per_day', 'camera_sensitivity', 'camera_margin', 'backlight_art', 'backlight_night']) if (art[k] !== undefined && !(typeof art[k] === 'number' && Number.isFinite(art[k]) && (art[k] as number) >= 0)) return `Family Hub: art.${k} should be a number, 0 or more`;
    if (art.pictures !== undefined && typeof art.pictures !== 'boolean') return 'Family Hub: art.pictures should be true or false';
    if (art.pictures_max !== undefined && !(typeof art.pictures_max === 'number' && Number.isInteger(art.pictures_max) && art.pictures_max >= 1 && art.pictures_max <= 40)) return 'Family Hub: art.pictures_max should be a whole number from 1 to 40';
    if (art.presence !== undefined && !['none', 'sensor', 'camera'].includes(String(art.presence))) return 'Family Hub: art.presence should be none, sensor or camera';
    for (const k of ['presence_entity', 'backlight', 'list', 'painter']) if (art[k] !== undefined && !/^[a-z_]+\.[a-z0-9_]+$/.test(String(art[k]))) return `Family Hub: art.${k} should be an entity id, e.g. binary_sensor.kitchen_presence`;
  }
  const voice = (config as { voice?: Record<string, unknown> }).voice;
  if (voice !== undefined) {
    if (!voice || typeof voice !== 'object' || Array.isArray(voice) || !/^tts\.[a-z0-9_]+$/.test(String(voice.tts ?? ''))) return 'Family Hub: voice needs a text-to-speech entity, e.g. voice: { tts: tts.home_assistant_cloud }';
    if (voice.daily_chars !== undefined && !(typeof voice.daily_chars === 'number' && Number.isFinite(voice.daily_chars) && voice.daily_chars >= 0)) return 'Family Hub: voice.daily_chars should be a number of characters a day, 0 or more';
    if (voice.count !== undefined && !/^input_number\.[a-z0-9_]+$/.test(String(voice.count))) return 'Family Hub: voice.count should be an input_number, e.g. input_number.fh_voice_chars';
    if (voice.voices !== undefined) {
      const l = voice.voices as unknown;
      if (!Array.isArray(l) || !l.length || l.some((v) => !v || typeof v !== 'object' || !String((v as { name?: unknown }).name ?? '').trim() || !String((v as { voice?: unknown }).voice ?? '').trim())) return 'Family Hub: voice.voices should be a list of voices, each with a name and the engine’s id for it, e.g. voices: [{ name: Emma, voice: abc123 }]';
      if (new Set(l.map((v) => String((v as { name: string }).name).trim().toLowerCase())).size !== l.length) return 'Family Hub: two voices in voice.voices share a name';
      if (l.some((v) => (v as { files?: unknown }).files !== undefined && !String((v as { files?: unknown }).files).includes('{line}'))) return 'Family Hub: a voice’s files should be a media id with {line} in it';
      if (voice.use !== undefined && !l.some((v) => (v as { name: string }).name === voice.use)) return `Family Hub: voice.use names “${String(voice.use)}”, which is not in voice.voices`;
    }
    if (voice.sync !== undefined) { const s = voice.sync as Record<string, unknown> | null; if (!s || typeof s !== 'object' || [s.voice, s.files].some((x) => x !== undefined && !/^input_text\.[a-z0-9_]+$/.test(String(x)))) return 'Family Hub: voice.sync should name text helpers, e.g. sync: { voice: input_text.fh_voice_id, files: input_text.fh_voice_files }'; }
    if (voice.files !== undefined && !String(voice.files).includes('{line}')) return 'Family Hub: voice.files should be a media id with {line} in it, e.g. media-source://media_source/local/line-{line}.mp3';
  }
  const dg = (config as { digest?: Record<string, unknown> }).digest;
  if (dg !== undefined) {
    if (!dg || typeof dg !== 'object' || Array.isArray(dg)) return 'Family Hub: digest should be a group of options, e.g. digest: { notify: [notify.mobile_app_my_phone] }';
    if (dg.notify !== undefined && !(Array.isArray(dg.notify) && dg.notify.every((x) => /^notify\.[a-z0-9_]+$/.test(String(x))))) return 'Family Hub: digest.notify should be a list of notify services, e.g. [notify.mobile_app_my_phone]';
    if (dg.time !== undefined && !isTime(dg.time)) return 'Family Hub: digest.time should be a time like "19:30"';
  }
  const cu = (config as { cues?: Record<string, unknown> }).cues;
  if (cu !== undefined) {
    if (!cu || typeof cu !== 'object' || Array.isArray(cu)) return 'Family Hub: cues should be a group of options, e.g. cues: { script: script.fh_announce, volume: 0.4 }';
    if (cu.script !== undefined && !/^script\.[a-z0-9_]+$/.test(String(cu.script))) return 'Family Hub: cues.script should be a script, e.g. script.fh_announce';
    if (cu.volume !== undefined && !(typeof cu.volume === 'number' && cu.volume >= 0 && cu.volume <= 1)) return 'Family Hub: cues.volume should be a number from 0 to 1, e.g. 0.4';
  }
  for (const k of (config.kids ?? []) as { name?: string; cues?: Record<string, unknown> }[]) {
    const c = k?.cues; if (c === undefined) continue;
    if (!c || typeof c !== 'object' || Array.isArray(c)) return `Family Hub: ${k.name ?? 'a child'}’s cues should be a group of options, e.g. cues: { on: true, speaker: media_player.sams_room }`;
    if (c.speaker !== undefined && !/^media_player\.[a-z0-9_]+$/.test(String(c.speaker))) return `Family Hub: ${k.name ?? 'a child'}’s cues.speaker should be a speaker, e.g. media_player.sams_room`;
  }
  for (const k of (config.kids ?? []) as { name?: string; sign_off?: unknown }[]) {
    // (batch 78) the object form Settings writes: routine, practice and jobs, each true or false, and nothing else
    const so = k?.sign_off, bad = `Family Hub: ${k?.name ?? 'a child'}’s sign_off should be big, jobs or all, or { routine, practice, jobs } each true or false`;
    if (so === undefined) continue;
    if (so && typeof so === 'object' && !Array.isArray(so)) { if (Object.entries(so).some(([key, v]) => !['routine', 'practice', 'jobs'].includes(key) || typeof v !== 'boolean')) return bad; continue; }
    if (typeof so !== 'string' || !['big', 'jobs', 'all'].includes(so)) return bad;
  }
  const sl = (config as { screen_lock?: { times?: unknown } }).screen_lock;
  if (sl !== undefined) {
    if (!sl || typeof sl !== 'object' || (sl.times !== undefined && !Array.isArray(sl.times))) return 'Family Hub: screen_lock should be a group with a list of times, e.g. screen_lock: { times: [{ start: "17:30", end: "18:15", name: Dinner }] }';
    for (const t of (sl.times ?? []) as { start?: unknown; end?: unknown; days?: unknown }[]) {
      const a = restMins(String(t?.start)), b = restMins(String(t?.end));
      if (!t || !Number.isFinite(a) || !Number.isFinite(b) || a === b) return 'Family Hub: each screen_lock time needs a start and an end, different times such as "17:30" and "18:15"';
      if (t.days !== undefined && !(Array.isArray(t.days) && t.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6))) return 'Family Hub: a screen_lock time’s days should be weekdays as numbers, 0 (Sunday) to 6';
    }
  }
  const ap = (config as { approve?: Record<string, unknown> }).approve;
  if (ap !== undefined) {
    if (!ap || typeof ap !== 'object' || Array.isArray(ap)) return 'Family Hub: approve should be a group of options, e.g. approve: { notify: [notify.mobile_app_my_phone] }';
    if (ap.notify !== undefined && !(Array.isArray(ap.notify) && ap.notify.every((x) => /^notify\.[a-z0-9_]+$/.test(String(x))))) return 'Family Hub: approve.notify should be a list of notify services, e.g. [notify.mobile_app_my_phone]';
    if (ap.jobs_from !== undefined && !(typeof ap.jobs_from === 'number' && Number.isFinite(ap.jobs_from) && ap.jobs_from >= 0)) return 'Family Hub: approve.jobs_from should be a number of points, 0 or more (0 = no job waits for a parent)';
    if (ap.list !== undefined && !/^todo\.[a-z0-9_]+$/.test(String(ap.list))) return 'Family Hub: approve.list should be a to-do list, e.g. todo.family_hub_asks';
  }
  return null;
};
