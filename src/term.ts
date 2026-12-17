import { askList } from './approve';
import { foldUntil } from './noticed';
import { sameAuto, stamped } from './stamp';
import type { FamilyHubConfig, Hass } from './types';
import { kidEntities } from './types';

/* ------------------------------------------------------------------ *
 * End of term: unspent points become marbles (F5; UX review 5.2).
 * Points only hold their value if they cannot be hoarded for ever, so
 * on the last day of each school term each child's points are turned
 * into marbles for the family jar: what he saved goes to the thing
 * everyone is building together. Optional, and off until a rate is set.
 *
 *   jar.term_points   points for one marble (10, say). Absent or 0: off, and no automation exists.
 *
 * One automation, built by `haTerm()` from the card's settings. At 4 pm on a day that is the last day of a term it takes
 * whole marbles' worth of points from each child (what is left over stays his) and adds the marbles to the jar, up to
 * the jar's own maximum. It needs `school_terms` to know the day.
 * ------------------------------------------------------------------ */
export const TERM_ID = 'family_hub_term';
export const JAR = 'input_number.family_jar';
type Cfg = FamilyHubConfig | undefined;
export const termRate = (cfg: Cfg): number => { const n = Number((cfg?.jar as { term_points?: number } | undefined)?.term_points); return Number.isFinite(n) && n >= 1 ? Math.round(n) : 0; };
export const termEnds = (cfg: Cfg): string[] => [...new Set((cfg?.school_terms ?? []).map(([, z]) => z).filter((z) => /^\d{4}-\d{2}-\d{2}$/.test(String(z))))].sort();
export const termOn = (cfg: Cfg): boolean => termRate(cfg) > 0 && termEnds(cfg).length > 0 && (cfg?.kids ?? []).length > 0;
export const termEntity = (hass: Hass | undefined): string | undefined => Object.keys(hass?.states ?? {}).find((e) => e.startsWith('automation.') && hass!.states[e].attributes.id === TERM_ID);
const j = (v: unknown): string => JSON.stringify(v);

/** The automation, as Home Assistant's config API takes it; null when it is off.
 *  (batch 40, R-031) It also says what happened: for each child it records the points taken and the marbles given as one dated line on the
 *  asks list (`term {…}`, beside the notes; nothing that Home Assistant runs reads it), which his page shows as a card once and marks seen,
 *  and never removes. A missed 4 pm (Home Assistant restarting) is caught up once, the same day, at start-up: a child with a line for today
 *  is not swept again, so a second run changes nothing. Lines from an earlier term are cleared at the next sweep. What it takes does not
 *  change: every child's whole-marble points, by one rule (no limit at the jar's target: the plan's batch 40). */
export const haTerm = (cfg: Cfg): Record<string, unknown> | null => {
  if (!cfg || !termOn(cfg)) return null;
  const rate = termRate(cfg), list = askList(cfg), kids = (cfg.kids ?? []).map((k) => { const e = kidEntities(k); return { n: k.name, k: e.slug, p: e.points }; });
  return {
    alias: 'Family Hub: end-of-term points into the jar',
    description: `At 4 pm on the last day of a school term, each child’s unspent points become marbles in the family jar: ${rate} points for one marble. What is left over stays his. Each child’s page is told what his points became (one line on the asks list). If Home Assistant was not running at 4 pm, it runs once when it starts again that day. Written by the card from its own settings: change them in Settings, Rewards.`,
    mode: 'single',
    triggers: [{ trigger: 'time', at: '16:00:00' }, { trigger: 'homeassistant', event: 'start' }],
    conditions: [{ condition: 'template', value_template: `{{ now().strftime('%Y-%m-%d') in ${j(termEnds(cfg))} }}` }, { condition: 'template', value_template: "{{ now() >= today_at('16:00') }}" }],
    actions: [
      { variables: { KIDS: `{{ ${j(kids)} }}`, LIST: list, today: "{{ now().strftime('%Y-%m-%d') }}" } },
      // what is on the asks list already: today's lines say who has been swept; older ones are cleared after the sweep
      { action: 'todo.get_items', target: { entity_id: '{{ LIST }}' }, data: { status: ['needs_action', 'completed'] }, response_variable: 'kept', continue_on_error: true },
      { variables: { mine: "{%- set ns = namespace(r=[]) -%}{%- if kept is defined and kept is mapping and LIST in kept -%}{%- for i in kept[LIST]['items'] -%}{%- if i.description is string and i.description[:6] == 'term {' -%}{%- set ns.r = ns.r + [{'uid': i.uid, 'rec': i.description[5:] | from_json}] -%}{%- endif -%}{%- endfor -%}{%- endif -%}{{ ns.r }}" } },
      { variables: { swept: "{{ mine | map(attribute='rec') | selectattr('d', 'eq', today) | map(attribute='kid') | list }}", old: "{{ mine | rejectattr('rec.d', 'eq', today) | map(attribute='uid') | list }}" } },
      // what each child gives: whole marbles only, worked out before anything is changed (a child with today's line is not swept again)
      { variables: { give: `{%- set ns = namespace(g=[]) -%}{%- for k in KIDS -%}{%- set have = states(k.p) | float(0) -%}{%- set m = (have // ${rate}) | int -%}{%- if has_value(k.p) and m > 0 and k.k not in swept -%}{%- set ns.g = ns.g + [{'k': k.k, 'n': k.n, 'm': m, 'left': (have - m * ${rate}) | int}] -%}{%- endif -%}{%- endfor -%}{{ ns.g }}` } },
      { variables: { total: "{{ (give | map(attribute='m') | sum) if (give is iterable and give is not string) else 0 }}" } },
      { if: [{ condition: 'template', value_template: '{{ total | int(0) < 1 }}' }], then: [{ stop: 'No child has enough points for a marble.' }] },
      { repeat: { for_each: '{{ give }}', sequence: [
        { action: 'script.fh_add_points', data: { kid: '{{ repeat.item.k }}', points: `{{ 0 - (repeat.item.m | int) * ${rate} }}`, lifetime: false, jar: 0, grow: 0, reason: 'End of term: {{ repeat.item.m }} marbles for the family jar' }, continue_on_error: true },
        { action: 'todo.add_item', target: { entity_id: '{{ LIST }}' }, data: { item: '{{ repeat.item.n }}: end of term', description: `term {{ {'v': 1, 'id': 't' ~ (today | replace('-', '')) ~ repeat.item.k, 'kid': repeat.item.k, 'who': repeat.item.n, 'd': today, 'pts': (repeat.item.m | int) * ${rate}, 'm': repeat.item.m | int, 'left': repeat.item.left | int, 't': (now().timestamp() * 1000) | int} | to_json }}` }, continue_on_error: true }
      ] } },
      { action: 'input_number.set_value', target: { entity_id: JAR }, data: { value: `{{ [(states(${j(JAR)}) | float(0)) + (total | int), (state_attr(${j(JAR)}, 'max') | float(100000))] | min }}` }, continue_on_error: true },
      { repeat: { for_each: '{{ old }}', sequence: [{ action: 'todo.remove_item', target: { entity_id: '{{ LIST }}' }, data: { item: '{{ repeat.item }}' }, continue_on_error: true }] } }
    ]
  };
};

/* ------------------------------------------------------------------ *
 * (batch 40, R-031) What his page says about it.
 *   the week before    a reading child's Rewards tab carries one line with the date and the hour (none on the youngest's page: a
 *                      pre-reader can only worry at a week-ahead line)
 *   after the sweep    one card on his own page, once, until its own button is pressed (batch 16's card rule); then a quiet line to
 *                      the end of the next day. Drawn only from the automation's line; the press marks it seen in its own text.
 * ------------------------------------------------------------------ */
export const TERM_PREFIX = 'term ';
export const TERM_AT = '4:00 pm';
/** One child's line: the points taken, the marbles given, what stays with him. `id` starts with a letter. */
export interface TermRec { v: 1; id: string; kid: string; who: string; d: string; pts: number; m: number; left: number; t: number; seen?: number; uid?: string }
export const termParse = (description: string | null | undefined): TermRec | null => {
  const m = /^term (\{.*\})\s*$/s.exec(String(description ?? ''));
  if (!m) return null;
  try { const r = JSON.parse(m[1]) as TermRec; return r && r.v === 1 && typeof r.id === 'string' && typeof r.kid === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(String(r.d)) && Number.isFinite(Number(r.m)) && Number(r.m) > 0 ? { ...r, pts: Math.max(0, Math.round(Number(r.pts) || 0)), m: Math.round(Number(r.m)), left: Math.max(0, Math.round(Number(r.left) || 0)) } : null; } catch { return null; }
};
/** His newest line, whatever its status (the card never removes it; the automation clears an earlier term's). */
export const termFor = async (hass: Hass, list: string, slug: string): Promise<TermRec | undefined> => {
  const res = await hass.callWS<{ items: { uid?: string; status: string; description?: string | null }[] }>({ type: 'todo/item/list', entity_id: list });
  let out: TermRec | undefined;
  for (const i of res.items) { const r = termParse(i.description); if (r && r.kid === slug && (!out || r.d > out.d || (r.d === out.d && r.t > out.t))) out = { ...r, uid: i.uid }; }
  return out;
};
/** His press: the line says it has been seen, in its own text, so no screen shows the card again. */
export const seeTerm = (hass: Hass, list: string, r: TermRec, at = Date.now()): Promise<unknown> => {
  const { uid, ...rec } = r;
  return hass.callService('todo', 'update_item', { item: uid, description: TERM_PREFIX + JSON.stringify({ ...rec, seen: at }) }, { entity_id: list });
};
/** The quiet line lasts to the end of the day after he pressed the card. */
export const termFolds = (r: TermRec | undefined, now = Date.now()): boolean => !!r?.seen && r.seen >= foldUntil(now);
const pl = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ymdOf = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The week before a term's last day, to 4 pm on it: the line for a reading child's Rewards tab, with the date (so "Friday" is never read
 *  as today), or "today" on the day itself. Null at other times. `ends` are the terms' last days as YYYY-MM-DD. */
export const termWeekLine = (ends: readonly string[] | undefined, now = new Date()): { d: string; words: string } | null => {
  const today = ymdOf(now);
  for (const d of [...(ends ?? [])].sort()) {
    if (d < today) continue;
    const [y, mo, da] = d.split('-').map(Number), end = new Date(y, mo - 1, da), start = new Date(y, mo - 1, da - 7);
    if (now < start) return null;
    if (d === today) return now.getHours() < 16 ? { d, words: `Term ends today. At ${TERM_AT} your points turn into marbles for the family jar.` } : null;
    return { d, words: `Term ends on ${WD[end.getDay()]} ${end.getDate()} ${MO[end.getMonth()]}. At ${TERM_AT} that day your points turn into marbles for the family jar.` };
  }
  return null;
};
/** What the card says, in full. On a picture-mode page his points are stars (`star` points each), never points. */
export const termWords = (r: TermRec, pic: boolean, star = 10): string => {
  const u = (n: number): string => pic ? pl(n, 'star', 'stars') : pl(n, 'point', 'points');
  const got = pic ? Math.max(1, Math.round(r.pts / star)) : r.pts, left = pic ? Math.floor(r.left / star) : r.left;
  const stay = left > 0 ? `, and ${u(left)} ${left === 1 ? 'stays' : 'stay'} with you` : '';
  return `Your ${u(got)} became ${pl(r.m, 'marble', 'marbles')} for the family jar${stay}. Thank you.`;
};
/** The quiet line after his press. */
export const termFold = (r: TermRec): string => `End of term: ${pl(r.m, 'marble', 'marbles')} for the family jar.`;

/** Writes the automation (a new one starts switched on), or switches it off when the setting is off. */
export const syncTerm = async (hass: Hass, cfg: FamilyHubConfig): Promise<'made' | 'updated' | 'off' | 'none'> => {
  const want = haTerm(cfg), ent = termEntity(hass);
  if (!want) { if (ent && hass.states[ent].state === 'on') { await hass.callService('automation', 'turn_off', { stop_actions: false }, { entity_id: ent }); return 'off'; } return 'none'; }
  await hass.callApi('POST', `config/automation/config/${TERM_ID}`, { id: TERM_ID, ...stamped(want) });
  if (ent && hass.states[ent].state === 'off') await hass.callService('automation', 'turn_on', {}, { entity_id: ent });
  return ent ? 'updated' : 'made';
};
