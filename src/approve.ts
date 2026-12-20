import { sameAuto, stamped } from './stamp';
import type { FamilyHubConfig, Hass, SignOff, SignOffSet } from './types';
import { kidEntities } from './types';

/* ------------------------------------------------------------------ *
 * Approve from a phone (F3, the parents' loop). A reward that needs a
 * parent no longer needs the parent at the wall:
 *
 *   the child asks      his page writes one line to the "asks" list and sends the phones a notice
 *                       with two buttons, Approve and Not yet
 *   a parent answers    Home Assistant hears the button, and for Approve takes the points and writes
 *                       the reward ledger itself (no screen has to be on); the line is marked answered
 *   the child is told   his page shows the answer as a card until he presses its button (batch 33); a yes then stays as one
 *                       quiet line to the end of the next day, and the line is cleared after that
 *
 * The answering is one automation, built by `haApprove()` from the card's
 * own configuration (as the digest's is), so no household's names are in
 * this repository. An ask carries what it is for; the automation decides
 * what an Approve does from its own list of children, never from the ask.
 * ------------------------------------------------------------------ */

export interface ApproveConfig {
  /** the phones that are asked: notify services such as notify.mobile_app_dads_phone. With none, big rewards ask for the PIN at the wall, as before */
  notify?: string[];
  /** the to-do list that holds what is waiting for an answer (default todo.family_hub_asks) */
  list?: string;
  /** a job worth this many points or more waits for a parent before its points land (default 15; 0 = no job waits) */
  jobs_from?: number;
}
export const JOBS_FROM = 15;
/** The points from which a ticked job waits for a parent; Infinity when no job does. */
export const jobsFrom = (a: { jobs_from?: number } | undefined): number => { const n = a?.jobs_from ?? JOBS_FROM; return Number.isFinite(n) && n > 0 ? n : Infinity; };
/** (batch 78) A child's `sign_off` as its three sections. The older words: `big` (or none) none of them, `jobs` family jobs, `all` routines
 *  and family jobs. */
export const signOffSet = (s: SignOff | undefined): Required<SignOffSet> => {
  if (s && typeof s === 'object') return { routine: s.routine === true, practice: s.practice === true, jobs: s.jobs === true };
  return { routine: s === 'all', practice: false, jobs: s === 'jobs' || s === 'all' };
};
/** Why a tick of this item waits for a parent, or null when it does not:
 *  - 'item': its own line says `@ask` (always). `@noask` (never) lets it through, big job or not.
 *  - 'section': his switch for its section (routines, practice, family jobs) is on and the tick pays something: its points, a family job's
 *    marble or a practice's growth mark (practice.ts' `awardData`). A routine step worth no points pays nothing, so the switches leave it
 *    alone: a parent can still mark it Always.
 *  - 'big': worth approve.jobs_from points or more (15 unless set; practice never counts as big, as before).
 *  Whether it can ask a phone is `askReady`'s question; with no phones set up a caller waits for the PIN only for 'item' and 'section' (a
 *  big job alone never did). (batch 73's rule, batch 78's form.) */
export const waitWhy = (c: { lane: string; pts: number; ask?: boolean }, signOff: SignOff | undefined, a: { jobs_from?: number } | undefined): 'item' | 'section' | 'big' | null => {
  if (c.ask === true) return 'item';
  if (c.ask === false) return null;
  const s = signOffSet(signOff), earns = c.pts > 0 || c.lane === 'job' || c.lane === 'grow'; // (the review) a 0-point job still drops a marble
  if (earns && (c.lane === 'routine' ? s.routine : c.lane === 'grow' ? s.practice : s.jobs)) return 'section';
  if (c.lane !== 'grow' && c.pts >= jobsFrom(a)) return 'big';
  return null;
};
export const APPROVE_ID = 'family_hub_approve';
export const ASK_LIST = 'todo.family_hub_asks';
export const ASK_PREFIX = 'ask ';
export type Verdict = 'ok' | 'no' | 'short';
/** One request. `id` always starts with a letter, so Home Assistant never reads it as a number. */
export interface Ask { v: 1; id: string; k: 'reward' | 'job' | 'chat'; kid: string; who: string; name: string; /** a reward's cost, or the points a job earns (for the words only: Home Assistant reads a job's points from the job itself) */ cost: number; t: number; /** a job: its list and its id there */ list?: string; uid?: string; /** (batch 33) when his page's card was pressed: the answer has been seen */ seen?: number }

const NOTIFY = /^notify\.[a-z0-9_]+$/;
export const askList = (cfg: FamilyHubConfig | undefined): string => cfg?.approve?.list ?? ASK_LIST;
export const askPhones = (cfg: FamilyHubConfig | undefined): string[] => [...new Set((cfg?.approve?.notify ?? []).filter((n) => NOTIFY.test(n)))];
/** Approvals are wanted (a phone is named). Whether they can work yet also needs the list: see `askReady`. */
export const approveOn = (cfg: FamilyHubConfig | undefined): boolean => askPhones(cfg).length > 0;
/** (batch 49, R-127) Also needs the automation that answers the phones to be there and switched on: without it a parent's Approve does
 *  nothing, so the ask is not sent and the caller falls back to the PIN at the wall. */
export const askReady = (hass: Hass | undefined, a: { notify?: string[]; list?: string; jobs_from?: number } | undefined): boolean => !!a && (a.notify ?? []).length > 0 && !!hass?.states[a.list ?? ASK_LIST] && approveLive(hass);
// (batch 49) asked on every draw of the bell and of each child's page: the entity found last time is tried first (an automation keeps its
// entity id), and the whole list is searched only while there is none
let approveAt: string | undefined;
export const approveEntity = (hass: Hass | undefined): string | undefined => {
  const S = hass?.states; if (!S) return undefined;
  if (approveAt && S[approveAt]?.attributes.id === APPROVE_ID) return approveAt;
  return (approveAt = Object.keys(S).find((e) => e.startsWith('automation.') && S[e].attributes.id === APPROVE_ID));
};
/** (batch 49, R-127) The approvals automation is in Home Assistant and switched on. */
export const approveLive = (hass: Hass | undefined): boolean => { const e = approveEntity(hass); return !!e && hass!.states[e]?.state === 'on'; };

export const newAskId = (): string => 'a' + Math.random().toString(36).slice(2, 8).padEnd(6, '0');
export const askText = (a: Ask): string => ASK_PREFIX + JSON.stringify(a);
/** Reads a line of the asks list: an open ask, or an answered one with its verdict. Null for anything else. */
export const askParse = (description: string | null | undefined): { ask: Ask; verdict?: Verdict } | null => {
  const m = /^(ask|ok|no|short) (\{.*\})\s*$/s.exec(String(description ?? ''));
  if (!m) return null;
  try { const a = JSON.parse(m[2]) as Ask; return a && a.v === 1 && typeof a.id === 'string' && typeof a.kid === 'string' ? { ask: a, ...(m[1] === 'ask' ? {} : { verdict: m[1] as Verdict }) } : null; } catch { return null; }
};

/** (batch 33, R-029) A parent's answer, as his page keeps it: the ask, what was said, and its line on the list. */
export interface Answer { ask: Ask; v: Verdict; uid?: string }
const TOLD_KEY = 'fh-answers-told', TOLD_DAYS = 30;
/** The sound, the burst and the spoken line of an answer come once on each screen: true when this screen has had them already (and marks it). */
const TOLD = new Set<string>();
export const answerToldHere = (id: string): boolean => {
  // (kept in memory too: a screen whose storage is blocked must not replay them on every redraw)
  if (TOLD.has(id)) return true; TOLD.add(id);
  try {
    const now = Date.now(), m = JSON.parse(localStorage.getItem(TOLD_KEY) || '{}') as Record<string, number>;
    if (m[id]) return true;
    for (const k of Object.keys(m)) if (now - m[k] > TOLD_DAYS * 864e5) delete m[k];
    m[id] = now; localStorage.setItem(TOLD_KEY, JSON.stringify(m)); return false;
  } catch { return false; }
};

/** The child asks: one line on the list, then a notice to each phone with Approve and Not yet. Resolves to how many phones took it. */
export const sendAsk = async (hass: Hass, a: { notify?: string[]; list?: string }, ask: Ask, have = 0, words = ''): Promise<number> => {
  await hass.callService('todo', 'add_item', { item: `${ask.who}: ${ask.name}`, description: askText(ask) }, { entity_id: a.list ?? ASK_LIST });
  // a chat asked for: nothing to approve, so one button, Seen (either button would only mark the line)
  if (ask.k === 'chat') {
    const sent = await Promise.allSettled((a.notify ?? []).filter((n) => NOTIFY.test(n)).map((svc) => hass.callService('notify', svc.slice(7), { title: `${ask.who} ${ask.name}`, message: `${words || `${ask.who} ${ask.name}.`} Press and hold for Seen.`,
      data: { tag: `fh-ask-${ask.id}`, group: 'family-hub', actions: [{ action: `FH_OK_${ask.id}`, title: 'Seen' }] } })));
    return sent.filter((r) => r.status === 'fulfilled').length;
  }
  const res = await Promise.allSettled((a.notify ?? []).filter((n) => NOTIFY.test(n)).map((svc) => hass.callService('notify', svc.slice(7), {
    // (an iPhone hides a notice's buttons until it is held)
    ...(ask.k === 'job' ? { title: `${ask.who} says a job is done`, message: `${ask.name}, for ${ask.cost} points. Press and hold for Approve or Not yet.` }
      : { title: `${ask.who} would like a reward`, message: `${ask.name}, for ${ask.cost} points. ${ask.who} has ${Math.round(have)}. Press and hold for Approve or Not yet.` }),
    // (batch 3) Approve asks for the phone to be unlocked first (an iPhone's and iPad's own setting), so a locked phone in another hand cannot approve; Not yet needs nothing
    data: { tag: `fh-ask-${ask.id}`, group: 'family-hub', actions: [{ action: `FH_OK_${ask.id}`, title: 'Approve', authenticationRequired: true }, { action: `FH_NO_${ask.id}`, title: 'Not yet' }] } })));
  return res.filter((r) => r.status === 'fulfilled').length;
};

/** Everything on the list that is still waiting for an answer, oldest first. */
export const openAsks = async (hass: Hass, list: string): Promise<Ask[]> => {
  const res = await hass.callWS<{ items: { summary: string; status: string; description?: string | null }[] }>({ type: 'todo/item/list', entity_id: list });
  return res.items.filter((i) => i.status === 'needs_action').map((i) => askParse(i.description)).filter((p): p is { ask: Ask } => !!p && !p.verdict).map((p) => p.ask).sort((a, b) => a.t - b.t);
};
/** (batch 42, R-061) A child takes back an ask nobody has answered yet: its open line comes off the list (the automation then finds
 *  nothing to answer: "That one has already been answered."), and the notice is taken off the parents' phones. 'gone' when the line is
 *  no longer open (a parent answered first, or another screen took it back): nothing is changed then. */
export const takeBackAsk = async (hass: Hass, a: { notify?: string[]; list?: string }, id: string): Promise<'done' | 'gone'> => {
  const list = a.list ?? ASK_LIST;
  const res = await hass.callWS<{ items: { uid?: string; status: string; description?: string | null }[] }>({ type: 'todo/item/list', entity_id: list });
  const it = res.items.find((i) => i.status === 'needs_action' && (() => { const p = askParse(i.description); return !!p && !p.verdict && p.ask.id === id; })());
  if (!it?.uid) return 'gone';
  await hass.callService('todo', 'remove_item', { item: it.uid }, { entity_id: list });
  await Promise.allSettled((a.notify ?? []).filter((n) => NOTIFY.test(n)).map((svc) => hass.callService('notify', svc.slice(7), { message: 'clear_notification', data: { tag: `fh-ask-${id}` } })));
  return 'done';
};
/** A parent answers on the panel: the same event a phone's button sends, so one automation does the spending whoever answers. */
export const answerAsk = (hass: Hass, id: string, yes: boolean): Promise<unknown> => hass.callApi('POST', 'events/mobile_app_notification_action', { action: `${yes ? 'FH_OK_' : 'FH_NO_'}${id}` });

const j = (v: unknown): string => JSON.stringify(v);

/** The automation that hears the phone's answer, as Home Assistant's config API takes it; null when no phone is named. */
export const haApprove = (cfg: FamilyHubConfig | undefined, owedEntity = 'todo.rewards_owed'): Record<string, unknown> | null => {
  if (!cfg || !approveOn(cfg)) return null;
  const list = askList(cfg), to = askPhones(cfg);
  const kids = Object.fromEntries((cfg.kids ?? []).map((k) => { const e = kidEntities(k); return [e.slug, e.points]; }));
  const chores = Object.fromEntries((cfg.kids ?? []).map((k) => { const e = kidEntities(k); return [e.slug, e.chores]; }));
  return {
    alias: 'Family Hub: approve from a phone',
    description: 'Hears Approve or Not yet from a parent’s phone (or the bell on the panel) for a reward a child has asked for, a job he says is done, or a chat he has asked for (Seen only marks it). Approve takes a reward’s points and writes the reward ledger, or ticks the job and gives its points; Not yet changes nothing. Either way the child’s page is told. Written by the card from its own settings: change them in Settings, Phones and alerts.',
    mode: 'queued', max: 10,
    triggers: [{ trigger: 'event', event_type: 'mobile_app_notification_action' }],
    conditions: [{ condition: 'template', value_template: "{{ trigger.event.data.action is defined and trigger.event.data.action is string and trigger.event.data.action is match('FH_(OK|NO)_a[a-z0-9]+$') }}" }],
    actions: [
      { action: 'todo.get_items', target: { entity_id: list }, data: { status: ['needs_action'] }, response_variable: 'asks' },
      { variables: { aid: "{{ trigger.event.data.action.split('_')[2] }}", yes: "{{ trigger.event.data.action.startswith('FH_OK_') }}" } },
      // (the line is found by its id; one already answered, by the other parent or twice by the same thumb, is not on the open list any more)
      { variables: { hit: `{{ (asks[${j(list)}]['items'] | selectattr('description', 'string') | selectattr('description', 'search', '^ask .*"id":"' ~ aid ~ '"') | list) if (asks is defined and asks is mapping and ${j(list)} in asks) else [] }}` } },
      { if: [{ condition: 'template', value_template: '{{ hit | count == 0 }}' }], then: [{ stop: 'That one has already been answered.' }] },
      // (the ask's own text is never kept in a variable: Home Assistant would turn it into a map, and it must go back on the list as text)
      { variables: { uid: '{{ hit[0].uid }}', line: '{{ hit[0].summary }}', rec: `{{ hit[0].description[${ASK_PREFIX.length}:] | from_json }}` } },
      { variables: { pe: `{{ ${j(kids)}.get(rec.kid, '') if rec is mapping else '' }}` } },
      { variables: { can: "{{ yes and rec is mapping and rec.k == 'reward' and pe != '' and (rec.cost | float(-1)) >= 0 and (states(pe) | float(0)) >= (rec.cost | float(0)) }}" } },
      // a job: its own line on the child's list says what it is worth, not the ask. Gone or already ticked: nothing to approve
      { variables: { cl: `{{ ${j(chores)}.get(rec.kid, '') if (rec is mapping and rec.k == 'job') else '' }}` } },
      // (looked up only for a job: asking for a list that is not there leaves an error in every other answer's trace)
      { if: [{ condition: 'template', value_template: "{{ cl != '' }}" }], then: [{ action: 'todo.get_items', target: { entity_id: '{{ cl }}' }, data: { status: ['needs_action'] }, response_variable: 'jobs', continue_on_error: true }] },
      { variables: { jd: "{{ (jobs[cl]['items'] | selectattr('uid', 'eq', rec.uid) | map(attribute='description') | map('default', '', true) | map('string') | list) if (cl and yes and rec.list == cl and jobs is defined and jobs is mapping and cl in jobs) else [] }}" } },
      // (batch 36) the job's line without its paid mark (batch 35: "10 @paid:<day>" is a job worth 10); 'job ' first, so it is never a number
      { variables: { canjob: '{{ jd | count > 0 }}', jtext: "{{ 'job ' ~ ((jd | first | default('')) | regex_replace('\\s*@paid:\\S*', '') | trim) }}" } },
      // (batch 78) a practice asked about pays its +N (as the panel has since batch 70) and its growth mark, never a marble
      { variables: { jpts: "{{ (jtext | regex_findall_index('\\+(\\d+)') | int(0)) if jtext is search('\\+\\d+') else (jtext[4:] | trim | int(0)) }}", jgrow: "{{ 1 if '@grow' in jtext else 0 }}" } },
      // (batch 78's review) a marble only for what the panel reads as a family job: @job, or points with no lane tag (util.ts' parseChore)
      { variables: { jjar: "{{ 1 if ('@job' in jtext or ((jpts | int(0)) > 0 and '@grow' not in jtext and '@routine' not in jtext)) else 0 }}" } },
      // a chat asked for: either answer only marks it seen; nothing is spent, ticked or given
      { variables: { ischat: "{{ rec is mapping and rec.k == 'chat' }}" } },
      { variables: { verdict: "{{ 'ok' if (can or canjob or ischat) else ('short' if yes else 'no') }}" } },
      // (batch 36, R-028) the house's one-act scripts (docs/home-assistant/fh_tick.yaml, fh_spend.yaml), each used when it has a value (a
      // script left unavailable by a bad paste has none); without one, its own two steps as before. A script's answer decides the verdict
      // and the notice: a refused spend is never told as points spent
      // (the scripts work from input_number.<child>_points: a child whose points are kept elsewhere keeps the two steps, as on the panel.
      // `said` is declared out here, so the answer set inside an if is the one read after it)
      { variables: { own: "{{ pe == 'input_number.' ~ (rec.kid if rec is mapping else '') ~ '_points' }}", said: {} } },
      { variables: { usetick: "{{ canjob and own and has_value('script.fh_tick') }}", usespend: "{{ can and own and has_value('script.fh_spend') }}" } },
      { if: [{ condition: 'template', value_template: '{{ canjob }}' }], then: [
        { if: [{ condition: 'template', value_template: '{{ usetick }}' }],
          then: [{ action: 'script.fh_tick', data: { list: '{{ cl }}', item: '{{ rec.uid }}', done: true, kid: '{{ rec.kid }}', points: '{{ jpts }}', lifetime: true, jar: '{{ jjar }}', grow: '{{ jgrow }}', reason: '{{ rec.name }}' }, response_variable: 'said', continue_on_error: true },
            // (the script leaves a job it could not pay ticked: the caller puts it back, as the panel does)
            { if: [{ condition: 'template', value_template: "{{ said is mapping and said.reason | default('') == 'not paid' }}" }],
              then: [{ action: 'todo.update_item', target: { entity_id: '{{ cl }}' }, data: { item: '{{ rec.uid }}', status: 'needs_action' }, continue_on_error: true }] }],
          else: [
            { action: 'todo.update_item', target: { entity_id: '{{ cl }}' }, data: { item: '{{ rec.uid }}', status: 'completed' } },
            { action: 'script.fh_add_points', data: { kid: '{{ rec.kid }}', points: '{{ jpts }}', lifetime: true, jar: '{{ jjar }}', grow: '{{ jgrow }}', reason: '{{ rec.name }}' } }
          ] }
      ] },
      { if: [{ condition: 'template', value_template: '{{ can }}' }], then: [
        { if: [{ condition: 'template', value_template: '{{ usespend }}' }],
          then: [{ action: 'script.fh_spend', data: { list: owedEntity, item: '{{ line }}', name: '{{ rec.name }}', kid: '{{ rec.kid }}', cost: '{{ rec.cost | int }}', id: '{{ aid }}', note: 'approved from a phone' }, response_variable: 'said', continue_on_error: true }],
          // (N7) the date first, D/M/YYYY, as every screen counts a weekly limit from it; the line before the points, so a failure leaves the points
          else: [
            { action: 'todo.add_item', target: { entity_id: owedEntity }, data: { item: '{{ line }}', description: "{{ now().strftime('%-d/%-m/%Y') }} · {{ rec.cost | int }} pts · approved from a phone · {{ aid }}" }, continue_on_error: true },
            { action: 'script.fh_add_points', data: { kid: '{{ rec.kid }}', points: '{{ 0 - (rec.cost | int) }}', lifetime: false, reason: 'reward: {{ rec.name }}' } }
          ] }
      ] },
      // what a script said: ok, refused (short, a job gone, points spent: answered and marked), or anything else ('fail': the ask stays
      // open and the phone is asked again)
      { variables: { heard: "{{ said if (said is defined and said is mapping) else {} }}" } },
      { variables: { verdict: "{{ verdict if not (usetick or usespend) else ('ok' if (heard.ok | default(false)) else ('short' if ((heard.reason | default('')) in ['short', 'spent']) else 'fail')) }}" } },
      { if: [{ condition: 'template', value_template: "{{ verdict != 'fail' }}" }], then: [
        { action: 'todo.update_item', target: { entity_id: list }, data: { item: '{{ uid }}', status: 'completed', description: `{{ verdict }} {{ hit[0].description[${ASK_PREFIX.length}:] }}` } }
      ] },
      // (a chat: the notice is simply taken off every phone; a failure: it is asked again; anything else: it is replaced by the outcome)
      { if: [{ condition: 'template', value_template: '{{ ischat }}' }],
        then: to.map((svc) => ({ action: svc, data: { message: 'clear_notification', data: { tag: 'fh-ask-{{ aid }}' } }, continue_on_error: true })),
        else: [{ if: [{ condition: 'template', value_template: "{{ verdict == 'fail' }}" }],
          then: to.map((svc) => ({ action: svc, data: { title: 'Not done yet', message: "{{ line }}. {{ ('That did not go through, so ' ~ ('the job stays unticked' if rec.k == 'job' else 'no points were spent') ~ '.') if (heard.reason | default('')) in ['not paid', 'no line', 'missing'] else 'Home Assistant could not say whether that went through: look at the panel first.' }} Press and hold to try again.",
            data: { tag: 'fh-ask-{{ aid }}', group: 'family-hub', actions: [{ action: 'FH_OK_{{ aid }}', title: 'Approve', authenticationRequired: true }, { action: 'FH_NO_{{ aid }}', title: 'Not yet' }] } }, continue_on_error: true })),
          else: to.map((svc) => ({ action: svc, data: { title: "{{ {'ok': 'Approved', 'no': 'Not yet', 'short': ('That job has gone or is already ticked' if (rec is mapping and rec.k == 'job') else 'Not enough points now')}[verdict] }}", message: "{{ line }}. {{ ((jpts ~ ' points given.') if canjob else ((rec.cost | int) ~ ' points were spent.')) if verdict == 'ok' else ('The job stays unticked.' if (rec is mapping and rec.k == 'job') else 'No points were spent.') }}", data: { tag: 'fh-ask-{{ aid }}', group: 'family-hub' } }, continue_on_error: true })) }] }
    ]
  };
};

/** Makes the asks list if Home Assistant has none, and writes the automation (a new one starts switched on); with no phone left, switches it off. */
export const syncApprove = async (hass: Hass, cfg: FamilyHubConfig): Promise<'made' | 'updated' | 'off' | 'none'> => {
  const want = haApprove(cfg), ent = approveEntity(hass);
  if (!want) { if (ent && hass.states[ent].state === 'on') { await hass.callService('automation', 'turn_off', { stop_actions: false }, { entity_id: ent }); return 'off'; } return 'none'; }
  const list = askList(cfg);
  if (!hass.states[list] && list === ASK_LIST) {
    const f = await hass.callApi<{ flow_id?: string }>('POST', 'config/config_entries/flow', { handler: 'local_todo', show_advanced_options: false });
    if (f?.flow_id) await hass.callApi('POST', `config/config_entries/flow/${f.flow_id}`, { todo_list_name: 'Family Hub asks' });
  }
  await hass.callApi('POST', `config/automation/config/${APPROVE_ID}`, { id: APPROVE_ID, ...stamped(want) });
  return ent ? 'updated' : 'made';
};
