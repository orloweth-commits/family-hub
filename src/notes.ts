import { LitElement, html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { styles } from './styles';
import { LookController } from './looks';
import { icon } from './icons';
import { keyboard, keysCss, typeKey } from './keys';
import { FAIL_SHOW, FitController, getShape, linger, readMs, sfx, watched, wasSlow, SLOW_SAY } from './util';
import { slotVar, type CalEvent, type ColourSlot, type FamilyHubConfig, type Hass } from './types';
import './pin';
import { nudge } from './nudge';
import { OnePress } from './onepress';

/**
 * The Notes page (0.38.52): the family's noticeboard. Post-it notes, lists that tick off (packing for a trip), and reminders that
 * reach the parents' phones at their time. Asked for on 4 Dec 2026 "to remind ourselves of what to pack for a trip, leave notes for
 * each other etc.", themed in every look, with the calendar in mind.
 *
 * Where it lives: one Home Assistant to-do list (Local To-do, "Family notes"), so the notes are also in the Home Assistant app.
 * Each note is one item: its summary is the note's title (or its first line), its description is the note written out for a person
 * (the words, then each list line as ☐ or ☑) with the card's own record on the last line after "fh:", and its due date is the
 * reminder (or the event it belongs to). A note that is done is completed, so it can come back; deleting is a parent's (the PIN).
 *
 * Reminders: an automation the card writes ("Family Hub: note reminders") looks at the list every five minutes, only while a note is open, and sends a note whose
 * time has come to the phones in `notes.notify` (else the approval phones), once ("sent" in its record).
 * The calendar: a note can belong to an event (a packing list for a trip); the event's sheet on the planner shows its notes and
 * offers "Add a packing list"; a note for an event shows the event's day.
 */

export type NoteColour = 'yellow' | 'pink' | 'blue' | 'green' | 'orange' | 'purple';
export interface NoteItem { t: string; d: boolean }
export interface Note {
  uid: string; title: string; text: string; kind: 'note' | 'list'; items: NoteItem[]; colour: NoteColour;
  from: string; to: string; pin: boolean; remind?: string; sent?: boolean; event?: { title: string; day: string }; at: number; done: boolean;
}
export interface NoteDraft { kind?: 'note' | 'list'; title?: string; event?: { title: string; day: string }; remind?: string }
interface Person { name: string; colour: ColourSlot }

export const NOTES_LIST = 'todo.family_notes';
export const NOTES_AUTO = 'family_hub_notes';
const MARK = '\nfh:';
export const COLOURS: [NoteColour, string, string][] = [['yellow', '#ffe680', 'Yellow'], ['pink', '#ffb3cf', 'Pink'], ['blue', '#a9d8ff', 'Blue'], ['green', '#b9efa5', 'Green'], ['orange', '#ffc98a', 'Orange'], ['purple', '#d8c2ff', 'Purple']];
const paper = (c: NoteColour): string => COLOURS.find((x) => x[0] === c)?.[1] ?? '#ffe680';
/** Ready-made lists, the things a family packs most: picked from an empty list, every line can be changed or ticked off. */
export const TEMPLATES: [string, string[]][] = [
  ['Beach day', ['Swimmers', 'Towels', 'Sunscreen', 'Hats', 'Rash vests', 'Water bottles', 'Snacks', 'Beach umbrella', 'Spare clothes', 'Bucket and spade']],
  ['Weekend away', ['Clothes for each day', 'Pyjamas', 'Toothbrushes', 'Toothpaste', 'Medicines', 'Chargers', 'Jumpers', 'Shoes', 'Books and games', 'Snacks for the car']],
  ['Camping', ['Tent', 'Sleeping bags', 'Pillows', 'Torches', 'Esky', 'Camp chairs', 'Cooker and gas', 'Plates and cutlery', 'First aid kit', 'Insect repellent', 'Warm clothes', 'Water']],
  ['School camp', ['Sleeping bag', 'Pillow', 'Torch', 'Toiletries', 'Medicines (labelled)', 'Hat', 'Sunscreen', 'Raincoat', 'Water bottle', 'Name on everything']],
  ['Swimming', ['Swimmers', 'Towel', 'Goggles', 'Cap', 'Thongs', 'Clothes to change into', 'Water bottle']]
];
const MAX_ITEMS = 60;
/** (batch 38) a note's typed words, to tell whether any were typed since the editor opened */
const wordsOf = (n: Pick<Note, 'title' | 'text' | 'items'>): string => JSON.stringify([n.title.trim(), n.text.trim(), n.items.map((i) => i.t)]);

/* ---------------- reading and writing the list ---------------- */
const pad = (n: number): string => String(n).padStart(2, '0');
/** a local time with its offset, as Home Assistant's templates read it ("2026-12-10T18:00:00+08:00") */
export const isoLocal = (d: Date): string => { const o = -d.getTimezoneOffset(), s = o >= 0 ? '+' : '-', a = Math.abs(o);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${s}${pad(Math.floor(a / 60))}:${pad(a % 60)}`; };
const ymd = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** the note as a person reads it in the Home Assistant app, then the card's own record on the last line */
export const describe = (n: Omit<Note, 'uid' | 'done'>): string => {
  const words = [n.text.trim(), ...n.items.map((i) => `${i.d ? '☑' : '☐'} ${i.t}`)].filter(Boolean).join('\n');
  const rec = { v: 1, kind: n.kind, title: n.title, text: n.text, items: n.items, colour: n.colour, from: n.from, to: n.to, pin: n.pin, remind: n.remind ?? '', sent: !!n.sent, event: n.event ?? null, at: n.at };
  return `${words}${MARK}${JSON.stringify(rec)}`;
};
export const summaryOf = (n: Pick<Note, 'title' | 'text' | 'kind' | 'items'>): string => {
  const t = n.title.trim() || n.text.trim().split('\n')[0] || (n.kind === 'list' ? 'List' : 'Note');
  return t.length > 80 ? `${t.slice(0, 79)}…` : t;
};
interface RawItem { uid: string; summary: string; status: string; description?: string | null; due?: string | null }
export const parseNote = (r: RawItem): Note | null => {
  const d = r.description ?? '', at = d.lastIndexOf(MARK);
  let m: Record<string, unknown> = {};
  if (at >= 0) { try { m = JSON.parse(d.slice(at + MARK.length)); } catch { m = {}; } }
  if (m.kind === 'holiday') return null; // (0.38.56) a family holiday kept on the same list: not a note
  // a note written in the Home Assistant app (no record): its title and words as they are
  const text = at >= 0 ? String(m.text ?? '') : d;
  const items = Array.isArray(m.items) ? (m.items as NoteItem[]).filter((i) => i && typeof i.t === 'string').map((i) => ({ t: i.t, d: !!i.d })) : [];
  const colour = COLOURS.some((c) => c[0] === m.colour) ? m.colour as NoteColour : 'yellow';
  const ev = m.event && typeof m.event === 'object' ? m.event as { title: string; day: string } : undefined;
  return { uid: r.uid, title: String(m.title ?? (at >= 0 ? '' : r.summary)), text, kind: m.kind === 'list' ? 'list' : 'note', items, colour, from: String(m.from ?? ''), to: String(m.to ?? 'Everyone'),
    pin: !!m.pin, remind: typeof m.remind === 'string' && m.remind ? m.remind : undefined, sent: !!m.sent, event: ev?.title ? ev : undefined, at: Number(m.at) || 0, done: r.status === 'completed' };
};
export const loadNotes = async (h: Hass, list: string): Promise<Note[] | null> => {
  try { const r = await h.callWS<{ items: RawItem[] }>({ type: 'todo/item/list', entity_id: list }); return (r.items ?? []).map(parseNote).filter((n): n is Note => !!n); } catch { return null; }
};
/** due on the to-do item: the reminder's time, else the event's day, so the Home Assistant app sorts and shows it */
const dueOf = (n: Pick<Note, 'remind' | 'event'>): Record<string, string> => (n.remind ? { due_datetime: n.remind.slice(0, 19).replace('T', ' ') } : n.event ? { due_date: n.event.day } : {});
export const saveNote = async (h: Hass, list: string, n: Note): Promise<void> => {
  const body = { description: describe(n), ...dueOf(n) };
  if (n.uid) await h.callService('todo', 'update_item', { item: n.uid, rename: summaryOf(n), status: n.done ? 'completed' : 'needs_action', ...body }, { entity_id: list });
  else await h.callService('todo', 'add_item', { item: summaryOf(n), ...body }, { entity_id: list });
};
/** Notes that belong to an event (the planner's event sheet lists them): same title, same day. */
export const notesFor = (all: Note[], ev: { title: string; start: Date }): Note[] => all.filter((n) => !n.done && n.event && n.event.title === ev.title && n.event.day === ymd(ev.start));

/* ---------------- the reminder automation ---------------- */
/** The automation, as Home Assistant's config API takes it. (batch 46, R-093) Every five minutes, and only while the list holds an open note
 *  (the list's state is its count of open notes; unavailable or unknown counts as none): it then reads the list and sends what is due, once.
 *  Every reminder time the card offers is on a five-minute step. */
export const haNotes = (list: string, notify: string[]): Record<string, unknown> => ({
  alias: 'Family Hub: note reminders',
  description: 'Sends a Family Hub note to the parents\' phones when its reminder time comes, once. Written by the card: change it from Settings, Health, Scripts and automations. The phones are the approval phones unless notes.notify names others.',
  mode: 'single',
  triggers: [{ trigger: 'time_pattern', minutes: '/5' }],
  conditions: [{ condition: 'template', value_template: `{{ states(${JSON.stringify(list)}) | int(0) > 0 }}` }],
  actions: [
    { action: 'todo.get_items', target: { entity_id: list }, data: { status: 'needs_action' }, response_variable: 'got' },
    { variables: { due: `{%- set ns = namespace(l=[]) -%}{%- for i in (got[${JSON.stringify(list)}]['items'] if got is mapping and ${JSON.stringify(list)} in got else []) -%}{%- set d = i.description or '' -%}{%- if '\\nfh:' in d and '"sent":false' in d and '"remind":"2' in d -%}{%- set m = d.split('\\nfh:')[-1] | from_json -%}{%- set t = as_datetime(m.remind) if m.remind else none -%}{%- if t is not none and t <= now() and t > now() - timedelta(days=2) -%}{%- set ns.l = ns.l + [{'uid': i.uid, 'title': i.summary, 'text': (m.text or '')[:160], 'n': (m['items'] | default([]) | rejectattr('d') | list | count), 'to': m.to or 'Everyone', 'from': m.from or '', 'd': d}] -%}{%- endif -%}{%- endif -%}{%- endfor -%}{{ ns.l }}` } },
    { condition: 'template', value_template: '{{ due | count > 0 }}' },
    { repeat: { for_each: '{{ due }}', sequence: [
      ...notify.map((n) => ({ action: n, continue_on_error: true, data: {
        title: '📝 {{ repeat.item.title }}',
        message: "{{ (repeat.item.text ~ ('\n' if repeat.item.text else '')) if repeat.item.text else '' }}{{ (repeat.item.n ~ ' still to tick off. ') if repeat.item.n else '' }}{{ ('For ' ~ repeat.item.to ~ '. ') if repeat.item.to != 'Everyone' else '' }}{{ ('From ' ~ repeat.item.from ~ '.') if repeat.item.from else '' }}",
        data: { url: '/family-hub/home?fhpage=notes', clickAction: '/family-hub/home?fhpage=notes', group: 'family-hub-notes', push: { sound: 'default' } } } })),
      { action: 'todo.update_item', target: { entity_id: list }, data: { item: '{{ repeat.item.uid }}', description: `{{ repeat.item.d | replace('"sent":false', '"sent":true') }}` }, continue_on_error: true }
    ] } }
  ]
});
/** The notes' list and the phones a reminder goes to (the approval phones unless notes.notify names others), from a configuration. */
export const notesListOf = (cfg: FamilyHubConfig): string => { const n = cfg.notes; return n === false ? '' : (n && n.list) || NOTES_LIST; };
export const notesNotifyOf = (cfg: FamilyHubConfig): string[] => { const n = cfg.notes; return (n && n.notify?.length ? n.notify : cfg.approve?.notify ?? cfg.digest?.notify ?? []).map((x) => (x.startsWith('notify.') ? x : `notify.${x}`)); };
// (batch 25) The automation is no longer written by the first save of a note with a reminder: Settings, Health, "Scripts and automations"
// names it when it is missing or has changed, and its button there writes it (a parent's press; nothing changes silently).

/* ---------------- when ---------------- */
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const clock = (d: Date): string => { const h = d.getHours() % 12 || 12, m = d.getMinutes(); return `${h}${m ? `:${pad(m)}` : ''} ${d.getHours() < 12 ? 'am' : 'pm'}`; };
export const whenWords = (iso: string, now = new Date()): string => {
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return '';
  const day = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  const dw = day === 0 ? 'Today' : day === 1 ? 'Tomorrow' : day === -1 ? 'Yesterday' : day > 1 && day < 7 ? DAYS[d.getDay()] : `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return `${dw} ${clock(d)}`;
};
const dayWords = (s: string, now = new Date()): string => { const d = new Date(`${s}T12:00:00`), day = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  return day === 0 ? 'Today' : day === 1 ? 'Tomorrow' : `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
/** the quick times a reminder offers, each as a Date from now */
const QUICK = (now: Date): [string, Date][] => {
  const at = (days: number, h: number): Date => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d; };
  const list: [string, Date][] = [['In an hour', new Date(Math.ceil((now.getTime() + 3_600_000) / 300_000) * 300_000)]];
  if (now.getHours() < 17) list.push(['Tonight 6 pm', at(0, 18)]);
  list.push(['Tomorrow 7 am', at(1, 7)], ['Tomorrow 6 pm', at(1, 18)]);
  return list;
};
const TIMES = [7, 8, 9, 12, 15, 17, 18, 19, 20];

/* ---------------- the page ---------------- */
type Field = '' | 'title' | 'text' | 'item';
export class FhNotes extends LitElement {
  readonly lookCtl = new LookController(this);
  readonly fitCtl = new FitController(this as never);
  static properties = {
    hass: { attribute: false }, entity: {}, people: { attribute: false }, pin: {}, events: { attribute: false }, notify: { attribute: false }, draft: { attribute: false },
    _notes: { state: true }, _edit: { state: true }, _field: { state: true }, _caps: { state: true }, _item: { state: true }, _when: { state: true }, _showDone: { state: true }, _askPin: { state: true }, _msg: { state: true }, _busy: { state: true }, _missing: { state: true }
  };
  hass?: Hass;
  entity = NOTES_LIST;
  people: Person[] = [];
  pin = '';
  events: CalEvent[] = [];
  notify: string[] = [];
  draft: NoteDraft | null = null;
  private _notes: Note[] | null = null;
  private _edit: Note | null = null;
  private _field: Field = '';
  private _caps = true;
  private _item = '';
  private _when = false;
  private _showDone = false;
  private _askPin: (() => void) | null = null;
  private _msg = '';
  private _busy = false;
  private _missing = false;
  private _stateWas = '';
  private _t?: number;
  private _draftSeen: NoteDraft | null = null;

  private _say(m: string): void { this._msg = m; clearTimeout(this._t); this._t = window.setTimeout(() => { this._msg = ''; }, readMs(m)); }
  private get _phone(): boolean { return getShape() === 'phone'; }

  /** (0.38.55) the field being typed in stays in view, ring and all, inside the paper's scrolling box */
  protected updated(): void {
    if (!this._edit || !this._field || this._phone) return;
    const box = this.renderRoot.querySelector('.nbody') as HTMLElement | null, f = this.renderRoot.querySelector('.nfield[data-on]') as HTMLElement | null; if (!box || !f) return;
    const b = box.getBoundingClientRect(), r = f.getBoundingClientRect(), k = box.offsetHeight ? b.height / box.offsetHeight : 1, pad = 10 * k;
    if (r.bottom + pad > b.bottom) box.scrollTop += (r.bottom + pad - b.bottom) / k; else if (r.top - pad < b.top) box.scrollTop -= (b.top - r.top + pad) / k;
  }
  protected willUpdate(ch: PropertyValues): void {
    // a draft from the planner (an event's "Add a packing list"): open the editor with it, once
    if (ch.has('draft') && this.draft && this.draft !== this._draftSeen) { this._draftSeen = this.draft; this._new(this.draft.kind ?? 'list', this.draft); this.dispatchEvent(new CustomEvent('draft-taken')); }
    if (!this.hass) return;
    const st = this.hass.states[this.entity];
    if (!st) { this._missing = true; return; }
    this._missing = false;
    // the list's state is its count of open notes: read again when it changes (another screen, the phone, the automation)
    const key = `${st.state}|${st.last_updated ?? ''}`;
    if (key !== this._stateWas) { this._stateWas = key; void this._load(); }
  }
  private async _load(): Promise<void> { if (!this.hass) return; const n = await loadNotes(this.hass, this.entity); if (n) this._notes = n; }

  private _new(kind: 'note' | 'list', d: NoteDraft = {}): void {
    sfx('open');
    const me = this.people.length === 1 ? this.people[0].name : '';
    this._edit = { uid: '', title: d.title ?? '', text: '', kind, items: [], colour: kind === 'list' ? 'blue' : 'yellow', from: me, to: 'Everyone', pin: false, remind: d.remind, sent: false, event: d.event, at: Date.now(), done: false };
    this._field = this._phone ? '' : kind === 'list' && d.title ? 'item' : 'title'; this._caps = true; this._item = ''; this._when = !!d.remind; this._was = wordsOf(this._edit);
  }
  private _open(n: Note): void { sfx('open'); this._edit = structuredClone(n); this._was = wordsOf(n); this._field = ''; this._item = ''; this._when = false; }
  private _close(): void { sfx('close'); this._edit = null; this._field = ''; }
  /** (batch 38, R-097) the editor's words as it opened, so only words typed since hold it */
  private _was = '';
  /** (batch 38) words typed in the editor and not yet saved: they hold the panel three minutes, and a press outside nudges the sheet rather than closing it */
  wordsHeld(): boolean { return !!this._edit && (!!this._item.trim() || wordsOf(this._edit) !== this._was); }
  /** (batch 38) the editor shakes its head: a press outside it, or on the card's dock, while it holds unsent words */
  nudgeEditor(): void { nudge(this.renderRoot.querySelector('.nsheet')); }
  private _outside(e: Event): void { if (e.target !== e.currentTarget) return; if (this.wordsHeld()) this.nudgeEditor(); else this._close(); }

  private async _save(): Promise<void> {
    const n = this._edit; if (!n || !this.hass || this._busy) return;
    if (this._item.trim()) { this._addItem(); }
    if (!n.title.trim() && !n.text.trim() && !n.items.length) { this._say('Write something first'); return; }
    // a reminder moved to another time is sent again at the new one
    const was = this._notes?.find((x) => x.uid === n.uid);
    if (n.remind && (!was || was.remind !== n.remind)) n.sent = false;
    this._busy = true;
    const ok = await watched(null, saveNote(this.hass, this.entity, n));
    this._busy = false;
    if (!ok) { sfx('error'); this._say(wasSlow() ? SLOW_SAY : FAIL_SHOW.save); return; }
    sfx('stick'); /* (batch 48b, R-126) a saved note is a note stuck on the board: the quiet class, not "done" */ this._say(n.remind ? `Saved. A reminder goes to the phones ${whenWords(n.remind).toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun)/i, 'on $1')}` : 'Saved');
    this._edit = null; this._field = '';
    void this._load();
  }
  /** a tick on a list, straight from the board: saved at once, the board shows it before the list answers */
  /** (batch 48a, R-107) the ticks whose save is still out, by note and line: a second press on one is taken and dropped (onepress.ts) */
  private _once = new OnePress(this);
  private _tick(n: Note, i: number): Promise<void> {
    if (!this.hass) return Promise.resolve();
    // a tick flips a line, so a second press while its save is out would flip it back and save that: one save at a time a line
    return this._once.run(`${n.uid} ${i}`, async () => {
      const next = structuredClone(n); next.items[i].d = !next.items[i].d; sfx(next.items[i].d ? 'tick' : 'untick');
      this._notes = (this._notes ?? []).map((x) => (x.uid === n.uid ? next : x));
      const ok = await watched(null, saveNote(this.hass!, this.entity, next));
      if (!ok) { sfx('error'); this._say(FAIL_SHOW.tick); void this._load(); return; }
      if (next.items.length && next.items.every((x) => x.d)) this._say(`All packed: ${summaryOf(next)}`);
    });
  }
  private async _setDone(n: Note, done: boolean): Promise<void> {
    if (!this.hass) return;
    const next = { ...structuredClone(n), done };
    this._notes = (this._notes ?? []).map((x) => (x.uid === n.uid ? next : x));
    const ok = await watched(null, saveNote(this.hass, this.entity, next));
    if (!ok) { sfx('error'); this._say(FAIL_SHOW.save); void this._load(); return; }
    sfx(done ? 'done' : 'undo'); this._say(done ? `Done: ${summaryOf(n)}` : `Back on the board: ${summaryOf(n)}`); this._edit = null;
  }
  /** deleting is a parent's: the PIN first */
  private _guard(run: () => void): void { if (!this.pin) { run(); return; } this._askPin = run; }
  private async _delete(uids: string[]): Promise<void> {
    if (!this.hass || !uids.length) return;
    const ok = await watched(null, this.hass.callService('todo', 'remove_item', { item: uids }, { entity_id: this.entity }));
    if (!ok) { sfx('error'); this._say('That didn’t delete'); return; }
    sfx('del'); this._say(uids.length === 1 ? 'Deleted' : `${uids.length} notes deleted`); this._edit = null; void this._load();
  }

  /* typing: the panel's own keys, or a phone's */
  private _type(k: string): void {
    const n = this._edit; if (!n) return;
    if (k === 'enter') { if (this._field === 'item') this._addItem(); else if (this._field === 'title') this._field = n.kind === 'list' ? 'item' : 'text'; else if (this._field === 'text') { n.text += '\n'; this.requestUpdate(); } return; }
    if (this._field === 'item') { [this._item, this._caps] = typeKey(this._item, k, this._caps); return; }
    if (this._field === 'title') { [n.title, this._caps] = typeKey(n.title, k, this._caps); n.title = n.title.slice(0, 80); }
    else if (this._field === 'text') { [n.text, this._caps] = typeKey(n.text, k, this._caps); n.text = n.text.slice(0, 600); }
    this.requestUpdate();
  }
  private _addItem(): void {
    const n = this._edit, t = this._item.trim(); if (!n || !t) return;
    if (n.items.length >= MAX_ITEMS) { this._say(`A list holds ${MAX_ITEMS} things`); return; }
    n.items = [...n.items, { t: t.slice(0, 80), d: false }]; this._item = ''; this._caps = true; sfx('set'); this.requestUpdate();
  }
  private _field$(f: Field, label: string, value: string, multi = false): TemplateResult {
    const on = this._field === f, set = (v: string): void => { const n = this._edit!; if (f === 'item') this._item = v; else if (f === 'title') n.title = v.slice(0, 80); else n.text = v.slice(0, 600); this.requestUpdate(); };
    const common = { label, value };
    return multi
      ? html`<textarea class="nfield multi" aria-label=${common.label} placeholder=${label} inputmode=${this._phone ? 'text' : 'none'} ?data-on=${on} .value=${value} @focus=${() => { this._field = f; }} @input=${(e: Event) => set((e.target as HTMLTextAreaElement).value)}></textarea>`
      : html`<input class="nfield" aria-label=${common.label} placeholder=${label} inputmode=${this._phone ? 'text' : 'none'} ?data-on=${on} .value=${value} @focus=${() => { this._field = f; }} @input=${(e: Event) => set((e.target as HTMLInputElement).value)} @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); this._type('enter'); } }}>`;
  }

  private _face(name: string, size = 30): TemplateResult {
    const p = this.people.find((x) => x.name === name);
    return html`<span class="nface" style="--c:${slotVar(p?.colour ?? 'family')};width:${size}px;height:${size}px" aria-hidden="true">${name === 'Everyone' ? icon('home', Math.round(size * 0.55)) : (name[0] ?? '?').toUpperCase()}</span>`;
  }

  /* ---------------- the board ---------------- */
  private _card(n: Note, i: number): TemplateResult {
    const open = n.items.filter((x) => !x.d).length, show = n.items.slice(0, 8), late = n.remind && !n.done && new Date(n.remind).getTime() < Date.now();
    return html`<article class="note tap" data-colour=${n.colour} style="--paper:${paper(n.colour)};--tilt:${((i * 7) % 5) - 2}" aria-label=${`${summaryOf(n)}${n.from ? `, from ${n.from}` : ''}${n.to !== 'Everyone' ? `, for ${n.to}` : ''}`}>
      <button class="nopen tap" aria-label=${`Open ${summaryOf(n)}`} @click=${() => this._open(n)}></button>
      <span class="npin" aria-hidden="true"></span>
      ${n.from || n.to !== 'Everyone' ? html`<div class="nwho">${n.from ? html`${this._face(n.from, 26)}<span>${n.from}</span>` : nothing}${n.to !== 'Everyone' ? html`<span class="nto">→</span>${this._face(n.to, 26)}<span>${n.to}</span>` : nothing}${n.pin ? html`<span class="npinned" title="Pinned">📌</span>` : nothing}</div>` : n.pin ? html`<div class="nwho"><span class="npinned">📌</span></div>` : nothing}
      ${n.title ? html`<h3 class="ntitle">${n.title}</h3>` : nothing}
      ${n.text ? html`<p class="ntext">${n.text}</p>` : nothing}
      ${n.items.length ? html`<ul class="nitems">${show.map((it, k) => html`<li><button class="ntick tap" role="checkbox" aria-checked=${String(it.d)} aria-label=${it.t} ?data-wait=${this._once.has(`${n.uid} ${k}`)} ?data-busy=${this._once.shown(`${n.uid} ${k}`)} aria-busy=${this._once.shown(`${n.uid} ${k}`) ? 'true' : nothing} @click=${(e: Event) => { e.stopPropagation(); void this._tick(n, k); }}><span class="nbox" aria-hidden="true">${it.d ? icon('check', 18) : nothing}</span><span class="nt">${it.t}</span></button></li>`)}</ul>
        ${n.items.length > show.length ? html`<span class="nmore">+${n.items.length - show.length} more</span>` : nothing}
        <span class="ncount">${open ? `${open} of ${n.items.length} to go` : 'All done ✓'}</span>` : nothing}
      ${n.remind || n.event ? html`<div class="nchips">${n.remind ? html`<span class="nchip ${late ? 'late' : ''}">${icon('timer', 16)}${whenWords(n.remind)}${n.sent ? ' · sent' : ''}</span>` : nothing}${n.event ? html`<span class="nchip">${icon('calendar', 16)}${n.event.title} · ${dayWords(n.event.day)}</span>` : nothing}</div>` : nothing}
    </article>`;
  }

  render(): TemplateResult {
    const [msg, msgOut] = linger(this, 'msg', this._msg);
    if (this._missing) return html`<section class="glass nempty"><span class="nbig" aria-hidden="true">📝</span><h2 class="t-head">Notes needs its list</h2><span class="muted">In Home Assistant: add a Local To-do list called “Family notes” (Settings, Devices and services), or set <code>notes.list</code> in the card.</span></section>`;
    const all = this._notes ?? [], open = all.filter((n) => !n.done), done = all.filter((n) => n.done);
    const order = [...open].sort((a, b) => Number(b.pin) - Number(a.pin) || (a.remind && b.remind ? a.remind.localeCompare(b.remind) : Number(!!b.remind) - Number(!!a.remind)) || b.at - a.at);
    const list = this._showDone ? done.sort((a, b) => b.at - a.at) : order;
    return html`
      <section class="glass nbar" aria-label="Notes">
        <h2 class="nhead">${this._showDone ? 'Done' : 'Notes'}</h2>
        <span class="muted ncnt">${this._showDone ? `${done.length} done` : open.length ? `${open.length} on the board` : ''}</span>
        <span style="flex:1"></span>
        ${this._showDone ? nothing : html`
          <button class="lead nadd tap" @click=${() => this._new('note')}>${icon('note', 22)}New note</button>
          <button class="pill nadd2 tap" @click=${() => this._new('list')}>${icon('check', 20)}New list</button>
          <button class="pill nadd2 tap" @click=${() => { this._new('note'); this._when = true; }}>${icon('timer', 20)}Reminder</button>`}
        ${done.length || this._showDone ? html`<button class="pill tap ndone" aria-pressed=${String(this._showDone)} @click=${() => { this._showDone = !this._showDone; }}>${this._showDone ? 'Back to the board' : `Done (${done.length})`}</button>` : nothing}
      </section>
      <div class="board" role="list">
        ${this._notes === null ? html`<span class="muted nwait">Reading the notes…</span>`
          : list.length ? list.map((n, i) => html`<div role="listitem" class="ncell">${this._card(n, i)}${this._showDone ? html`<div class="nrow"><button class="pill tap" @click=${() => void this._setDone(n, false)}>${icon('left', 16)}Put it back</button><button class="pill tap ndel" @click=${() => this._guard(() => void this._delete([n.uid]))}>${icon('close', 16)}Delete</button></div>` : nothing}</div>`)
          : html`<div class="nempty"><span class="nbig" aria-hidden="true">${this._showDone ? '🗂️' : '📝'}</span><span>${this._showDone ? 'Nothing done yet.' : 'Nothing on the board. Leave a note, start a packing list, or set a reminder.'}</span></div>`}
        ${this._showDone && done.length > 1 ? html`<button class="pill tap ndel nclear" @click=${() => this._guard(() => void this._delete(done.map((n) => n.uid)))}>${icon('close', 16)}Delete all done notes</button>` : nothing}
      </div>
      ${this._edit ? this._editor(this._edit) : nothing}
      ${this._askPin ? html`<fh-pin .pin=${this.pin} reason="Deleting a note is a parent’s job" @ok=${() => { const r = this._askPin!; this._askPin = null; r(); }} @cancel=${() => { this._askPin = null; }}></fh-pin>` : nothing}
      ${msg ? html`<div class="toast" role="status" ?data-closing=${msgOut}>${msg}</div>` : nothing}`;
  }

  /* ---------------- the editor ---------------- */
  private _editor(n: Note): TemplateResult {
    const now = new Date(), who = ['Everyone', ...this.people.map((p) => p.name)];
    const soon = this.events.filter((e) => e.start.getTime() > now.getTime() - 86_400_000 && e.start.getTime() < now.getTime() + 60 * 86_400_000).slice(0, 8);
    const keys = !this._phone && !!this._field;
    const set = (f: () => void): void => { f(); this.requestUpdate(); };
    return html`<div class="nview" @click=${(e: Event) => this._outside(e)}>
      <section class="glass sheet nsheet ${keys ? 'typing' : ''}" role="dialog" aria-modal="true" aria-label=${n.uid ? 'Change the note' : n.kind === 'list' ? 'A new list' : 'A new note'} style="--paper:${paper(n.colour)}">
        <div class="nshead">
          <div class="seg" role="group" aria-label="Kind">${(['note', 'list'] as const).map((k) => html`<button class="pill tap" aria-pressed=${String(n.kind === k)} @click=${() => set(() => { n.kind = k; })}>${k === 'note' ? 'Note' : 'List'}</button>`)}</div>
          <div class="ncols" role="radiogroup" aria-label="Colour">${COLOURS.map(([c, hex, name]) => html`<button class="ncol tap" role="radio" aria-checked=${String(n.colour === c)} aria-label=${name} style="background:${hex}" @click=${() => set(() => { n.colour = c; })}></button>`)}</div>
          <span style="flex:1"></span>
          <button class="round tap" aria-label="Close without saving" @click=${() => this._close()}>${icon('close', 22)}</button>
        </div>
        <div class="nbody scrolly">
          <div class="npaper">
            ${this._field$('title', n.kind === 'list' ? 'What is the list for? (Pack for Tidereef)' : 'Title (if you like)', n.title)}
            ${n.kind === 'note' ? this._field$('text', 'Write the note…', n.text, true) : html`
              ${n.text ? this._field$('text', 'A line about it', n.text, true) : nothing}
              <ul class="eitems">${n.items.map((it, k) => html`<li><button class="ntick tap" role="checkbox" aria-checked=${String(it.d)} aria-label=${it.t} @click=${() => set(() => { it.d = !it.d; })}><span class="nbox" aria-hidden="true">${it.d ? icon('check', 18) : nothing}</span><span class="nt">${it.t}</span></button><button class="round tap sm" aria-label=${`Take ${it.t} off the list`} @click=${() => set(() => { n.items = n.items.filter((_, j) => j !== k); })}>${icon('close', 16)}</button></li>`)}</ul>
              <div class="eadd">${this._field$('item', n.items.length ? 'Add another thing' : 'Add the first thing', this._item)}<button class="pill tap" ?disabled=${!this._item.trim()} @click=${() => this._addItem()}>${icon('plus', 18)}Add</button></div>
              ${!n.items.length ? html`<div class="etpl"><span class="label">Or start from</span>${TEMPLATES.map(([name, items]) => html`<button class="pill tap" @click=${() => set(() => { n.items = items.map((t) => ({ t, d: false })); if (!n.title) n.title = name === 'Swimming' ? 'Swimming bag' : `Packing: ${name.toLowerCase()}`; })}>${name}</button>`)}</div>` : nothing}`}
          </div>
          <div class="eopts">
            <div class="erow"><span class="label">From</span><div class="ewho">${this.people.map((p) => html`<button class="echip tap" aria-pressed=${String(n.from === p.name)} @click=${() => set(() => { n.from = n.from === p.name ? '' : p.name; })}>${this._face(p.name, 28)}${p.name}</button>`)}</div></div>
            <div class="erow"><span class="label">For</span><div class="ewho">${who.map((p) => html`<button class="echip tap" aria-pressed=${String(n.to === p)} @click=${() => set(() => { n.to = p; })}>${this._face(p, 28)}${p}</button>`)}</div></div>
            <div class="erow"><span class="label">Reminder</span><div class="ewho">
              <button class="echip tap" aria-pressed=${String(!n.remind)} @click=${() => set(() => { n.remind = undefined; this._when = false; })}>None</button>
              ${QUICK(now).map(([w, d]) => html`<button class="echip tap" aria-pressed=${String(n.remind === isoLocal(d))} @click=${() => set(() => { n.remind = isoLocal(d); this._when = false; })}>${icon('timer', 16)}${w}</button>`)}
              <button class="echip tap" aria-pressed=${String(this._when)} @click=${() => { this._when = !this._when; }}>Another time…</button>
              ${!this.notify.length ? html`<span class="muted ehint">No phones are set for reminders yet: they show on the board only.</span>` : nothing}</div></div>
            ${this._when ? this._pickWhen(n, now) : nothing}
            ${n.remind ? html`<span class="muted ehint">${icon('timer', 14)} ${whenWords(n.remind)}: sent to the parents’ phones${n.to !== 'Everyone' ? ` (for ${n.to})` : ''}.</span>` : nothing}
            ${soon.length || n.event ? html`<div class="erow"><span class="label">For an event</span><div class="ewho">
              <button class="echip tap" aria-pressed=${String(!n.event)} @click=${() => set(() => { n.event = undefined; })}>None</button>
              ${(n.event && !soon.some((e) => e.title === n.event!.title && ymd(e.start) === n.event!.day) ? [{ title: n.event.title, start: new Date(`${n.event.day}T12:00:00`) } as CalEvent] : []).concat(soon).map((e) => { const on = !!n.event && n.event.title === e.title && n.event.day === ymd(e.start);
                return html`<button class="echip tap" aria-pressed=${String(on)} @click=${() => set(() => { n.event = on ? undefined : { title: e.title, day: ymd(e.start) }; if (!on && n.kind === 'list' && !n.title) n.title = `Pack for ${e.title}`; })}>${icon('calendar', 16)}${e.title} · ${dayWords(ymd(e.start))}</button>`; })}</div></div>` : nothing}
            <div class="erow"><span class="label">Pin</span><div class="ewho"><button class="echip tap" aria-pressed=${String(n.pin)} @click=${() => set(() => { n.pin = !n.pin; })}>📌 ${n.pin ? 'Pinned to the top' : 'Pin to the top'}</button></div></div>
          </div>
        </div>
        ${keys ? html`<div class="nkeys">${keyboard((k) => this._type(k), this._caps, () => { this._caps = !this._caps; }, true, true, true)}</div>` : nothing}
        <div class="nfoot">
          ${keys ? html`<button class="pill tap" @click=${() => this._type('enter')}>${this._field === 'item' ? 'Add to the list' : this._field === 'title' ? 'Next' : 'New line'}</button><button class="pill tap" @click=${() => { this._field = ''; }}>Hide the keyboard</button>` : nothing}
          ${n.uid && !keys ? html`<button class="pill tap ndel" @click=${() => this._guard(() => void this._delete([n.uid]))}>${icon('close', 18)}Delete</button><button class="pill tap" @click=${() => void this._setDone(n, !n.done)}>${icon('check', 18)}${n.done ? 'Put it back' : 'Done with it'}</button>` : nothing}
          <span style="flex:1"></span>
          <button class="pill tap" @click=${() => this._close()}>Cancel</button>
          <button class="lead tap nsave" ?disabled=${this._busy} @click=${() => void this._save()}>${n.uid ? 'Save' : n.kind === 'list' ? 'Put the list up' : 'Stick it up'}</button>
        </div>
      </section></div>`;
  }
  private _pickWhen(n: Note, now: Date): TemplateResult {
    const cur = n.remind ? new Date(n.remind) : null;
    const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() + i); d.setHours(0, 0, 0, 0); return d; });
    const pick = (day: Date | null, h: number | null): void => {
      const base = new Date(day ?? cur ?? now); base.setSeconds(0, 0);
      if (h !== null) base.setHours(h, 0, 0, 0); else if (!cur) base.setHours(18, 0, 0, 0); else base.setHours(cur.getHours(), cur.getMinutes(), 0, 0);
      if (base.getTime() <= Date.now()) { this._say('That time has passed: pick a later one'); return; }
      n.remind = isoLocal(base); this.requestUpdate();
    };
    return html`<div class="ewhen"><div class="ewho">${days.map((d) => html`<button class="echip tap sm" aria-pressed=${String(!!cur && ymd(cur) === ymd(d))} @click=${() => pick(d, null)}>${dayWords(ymd(d))}</button>`)}</div>
      <div class="ewho">${TIMES.map((h) => html`<button class="echip tap sm" aria-pressed=${String(!!cur && cur.getHours() === h && cur.getMinutes() === 0)} @click=${() => pick(null, h)}>${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}</button>`)}</div></div>`;
  }

  static styles = [styles, keysCss, css`
    :host { display: flex; flex-direction: column; gap: 14px; flex: 1; min-height: 0; position: relative; }
    .nbar { display: flex; align-items: center; gap: 10px; padding: 12px 14px 12px 22px; border-radius: 24px; flex-wrap: wrap; }
    .nhead { margin: 0; font-family: 'Bricolage Grotesque', sans-serif; font-size: var(--fs-5); font-weight: var(--w-heavy, 800); }
    .ncnt { font-size: var(--fs-2); }
    .nadd { height: 56px; padding: 0 22px; font-size: var(--fs-3); display: flex; align-items: center; gap: 8px; }
    .nadd2, .ndone { height: 52px; padding: 0 18px; font-size: var(--fs-2); }
    .ndone[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); }
    /* (0.38.53) a grid, not balanced columns: on the wall, three notes sat in two columns with a long list running off the bottom and half the board empty */
    .board { flex: 1; min-height: 0; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 18px; align-content: start; align-items: start; padding: 10px 6px 18px; scrollbar-width: thin; }
    .ncell { min-width: 0; display: flex; flex-direction: column; gap: 8px; vertical-align: top; }
    .nrow { display: flex; gap: 8px; justify-content: center; }
    .nrow .pill { height: 44px; font-size: var(--fs-2); padding: 0 14px; }
    /* a post-it: the paper's colour, a pin at the top, a slight lean; words in the look's own type */
    .note { position: relative; display: flex; flex-direction: column; gap: 8px; padding: 18px 16px 14px; border-radius: 6px 6px 18px 6px; background: var(--paper); color: #26221a;
      box-shadow: 0 1px 0 rgba(0,0,0,.06), 0 12px 22px -14px rgba(0,0,0,.45); transform: rotate(calc(var(--tilt, 0) * .5deg)); transition: transform var(--mt-2, 160ms) ease; text-align: left; }
    .note:active { transform: rotate(0deg) scale(.985); }
    .nopen { position: absolute; inset: 0; border-radius: inherit; background: transparent; z-index: 0; }
    .note > :not(.nopen):not(.npin) { position: relative; z-index: 1; pointer-events: none; }
    .note .nitems, .note .nitems * { pointer-events: auto; }
    .npin { position: absolute; top: -7px; left: 50%; width: 16px; height: 16px; margin-left: -8px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ff8a8a, #d62828 60%, #8a1010); box-shadow: 0 3px 4px rgba(0,0,0,.35); z-index: 2; }
    .nwho { display: flex; align-items: center; gap: 6px; font-size: var(--fs-1); font-weight: var(--w-bold, 700); color: #4a4436; flex-wrap: wrap; }
    .nto { opacity: .7; }
    .npinned { margin-left: auto; }
    .nface { border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: var(--c); color: var(--on-person, #fff); font-weight: var(--w-heavy, 800); font-size: var(--fs-1); flex-shrink: 0; box-shadow: 0 0 0 2px rgba(255,255,255,.7); }
    .ntitle { margin: 0; font-size: var(--fs-4); line-height: 1.15; overflow-wrap: anywhere; }
    .ntext { margin: 0; font-size: var(--fs-3); line-height: 1.3; white-space: pre-wrap; overflow-wrap: anywhere; }
    .nitems, .eitems { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
    .ntick { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 4px 6px; border-radius: 10px; text-align: left; font-size: var(--fs-3); color: inherit; }
    /* on the board a list is denser than in the editor (34 px is still a 12.5 mm target on the wall) */
    .note .ntick { min-height: 34px; padding: 1px 6px; }
    .note .nbox { width: 24px; height: 24px; }
    .ntick:hover { background: rgba(0,0,0,.05); }
    .nbox { width: 26px; height: 26px; border-radius: 7px; box-shadow: inset 0 0 0 2.5px #5f5642; display: flex; align-items: center; justify-content: center; flex-shrink: 0; background: rgba(255,255,255,.5); }
    .ntick[aria-checked='true'] .nbox { background: #2f8a4a; box-shadow: none; color: #fff; }
    .ntick[aria-checked='true'] .nt { text-decoration: line-through; color: #5f5642; }
    .nt { overflow-wrap: anywhere; }
    .nmore { font-size: var(--fs-1); color: #6a624e; padding-left: 42px; }
    .ncount { font-size: var(--fs-1); font-weight: var(--w-bold, 700); color: #4a4436; }
    .nchips { display: flex; flex-wrap: wrap; gap: 6px; }
    .nchip { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 999px; background: rgba(255,255,255,.6); font-size: var(--fs-1); font-weight: var(--w-bold, 700); color: #3b3526; }
    .nchip.late { background: #c62828; color: #fff; }
    .nempty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; padding: 60px 20px; font-size: var(--fs-3); grid-column: 1 / -1; color: var(--ink2); }
    section.nempty { flex: 1; border-radius: 28px; }
    .nbig { font-size: var(--fs-d4); line-height: 1; }
    .nwait { display: block; padding: 40px; text-align: center; grid-column: 1 / -1; }
    .ndel, .nfoot .ndel, .nrow .ndel { background: var(--danger, #dc2626) !important; color: var(--on-danger, #fff) !important; box-shadow: none !important; }
    .nclear { grid-column: 1 / -1; margin: 10px auto; display: flex; height: 48px; }
    /* the editor: a sheet over the page, the note itself on its own paper inside it */
    .nview { position: absolute; inset: -6px; z-index: 30; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; border-radius: 28px; }
    .nsheet { width: min(1100px, 96%); max-height: 96%; border-radius: 28px; padding: 16px 18px; display: flex; flex-direction: column; gap: 12px; min-height: 0; }
    .nshead { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .seg { display: flex; gap: 4px; padding: 4px; border-radius: 999px; background: var(--chip); }
    .seg .pill { height: 44px; padding: 0 18px; font-size: var(--fs-2); }
    .seg .pill[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); }
    .ncols { display: flex; gap: 8px; }
    .ncol { width: 40px; height: 40px; border-radius: 50%; box-shadow: inset 0 0 0 2px rgba(0,0,0,.12); }
    .ncol[aria-checked='true'] { box-shadow: 0 0 0 3px var(--chip-strong), 0 0 0 6px var(--ink); }
    .round { width: 48px; height: 48px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: var(--chip); }
    .round.sm { width: 44px; height: 44px; background: transparent; }
    .nbody { flex: 1; min-height: 0; overflow-y: auto; display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 18px; align-items: start; }
    .npaper { background: var(--paper); color: #26221a; border-radius: 8px 8px 20px 8px; padding: 16px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 12px 24px -16px rgba(0,0,0,.5); }
    .nfield { width: 100%; box-sizing: border-box; border: 0; border-radius: 12px; background: rgba(255,255,255,.65); color: #26221a; padding: 12px 14px; font: inherit; font-size: var(--fs-3); min-height: 52px; outline: none; box-shadow: inset 0 0 0 1.5px #6a624e; }
    .nfield.multi { min-height: 150px; resize: none; line-height: 1.35; }
    .nfield[data-on] { box-shadow: 0 0 0 3px #26221a; }
    .eitems li { display: flex; align-items: center; gap: 4px; }
    .eadd { display: flex; gap: 8px; align-items: center; }
    .eadd .pill { height: 52px; padding: 0 16px; flex-shrink: 0; }
    .etpl { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .etpl .label { width: 100%; color: #4a4436; }
    .etpl .pill { height: 44px; font-size: var(--fs-2); padding: 0 14px; background: rgba(255,255,255,.7); color: #26221a; }
    .eopts { display: flex; flex-direction: column; gap: 12px; }
    .erow { display: flex; flex-direction: column; gap: 6px; }
    .ewho { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .echip { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 4px 14px 4px 6px; border-radius: 999px; background: var(--chip); font-size: var(--fs-2); font-weight: var(--w-bold, 700); }
    .echip.sm { padding: 4px 12px; min-height: 40px; }
    .echip:not(:has(.nface)) { padding-left: 14px; }
    .echip[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); }
    .ewhen { display: flex; flex-direction: column; gap: 8px; padding: 10px; border-radius: 16px; background: var(--chip); }
    .ewhen .echip { background: var(--chip-strong, rgba(0,0,0,.06)); }
    .ewhen .echip[aria-pressed='true'] { background: var(--sel-bg); }
    .ehint { font-size: var(--fs-1); display: inline-flex; align-items: center; gap: 4px; }
    .nkeys { display: flex; flex-direction: column; gap: 8px; }
    .nfoot { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .nfoot .pill { height: 52px; padding: 0 18px; font-size: var(--fs-2); }
    .nsave { height: 56px; padding: 0 26px; font-size: var(--fs-3); }
    /* typing on the panel's own keys: the options make room for them */
    .nsheet.typing .eopts { display: none; }
    .nsheet.typing .nbody { grid-template-columns: 1fr; }
    /* (0.38.55) the paper keeps room for the field being typed in (it shrank to the field's own height, cutting its lower edge and ring off,
       4 Dec in Safari); the keys' Next and Hide sit in the foot, and on a short screen the keys are a little lower */
    .nsheet.typing .nbody { min-height: 112px; flex: 1 1 112px; }
    .nsheet.typing .nkeys { flex-shrink: 0; }
    @media (max-height: 780px) { .nsheet.typing .keys.compact .key { height: 42px; } }
    .toast { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 40; }
    /* each look's own board */
    :host([data-look='fridge']) .note { border-radius: 2px; box-shadow: 0 14px 18px -12px rgba(0,0,0,.4); }
    :host([data-look='fridge']) .npin { width: 52px; height: 18px; border-radius: 2px; margin-left: -26px; top: -9px; background: rgba(255,248,214,.75); box-shadow: 0 1px 2px rgba(0,0,0,.15); }
    :host([data-look='orbit']) .note { border-radius: 22px; transform: none; }
    :host([data-look='orbit']) .npin { background: radial-gradient(circle at 35% 30%, #fff, #8fd3ff 55%, #2b6cb0); }
    :host([data-look='sports']) .note { border-radius: 4px; transform: none; border-top: 8px solid rgba(0,0,0,.18); }
    :host([data-look='sports']) .npin { display: none; }
    /* Obsidian: dark cards, the paper's colour only as a thin light at the top; no lean, no pin */
    :host([data-look='obsidian']) .note, :host([data-look='obsidian']) .npaper { background: color-mix(in srgb, var(--paper) 9%, #111214); color: #ece8df; transform: none; border-radius: 14px; box-shadow: inset 0 2px 0 color-mix(in srgb, var(--paper) 80%, transparent), 0 0 0 1px rgba(255,255,255,.06); }
    :host([data-look='obsidian']) .npin { display: none; }
    :host([data-look='obsidian']) .nwho, :host([data-look='obsidian']) .ncount, :host([data-look='obsidian']) .nmore, :host([data-look='obsidian']) .etpl .label { color: #b9b2a3; }
    :host([data-look='obsidian']) .nbox { box-shadow: inset 0 0 0 2px #8b8577; background: transparent; }
    :host([data-look='obsidian']) .nchip { background: rgba(255,255,255,.08); color: #ece8df; }
    :host([data-look='obsidian']) .nfield { background: rgba(255,255,255,.06); color: #ece8df; box-shadow: none; }
    :host([data-look='obsidian']) .ntick[aria-checked='true'] .nt { color: #aaa394; }
    :host([data-look='obsidian']) .nfield[data-on] { box-shadow: 0 0 0 2px var(--accent); }
    :host([data-look='obsidian']) .etpl .pill { background: rgba(255,255,255,.08); color: #ece8df; }
    :host([data-dark]:not([data-look='obsidian'])) .note { box-shadow: 0 14px 24px -14px rgba(0,0,0,.8); }
    /* sizes */
    :host([data-shape='tall']) .board { grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
    :host([data-phone]) .board { grid-template-columns: minmax(0, 1fr); padding: 6px 2px 18px; }
    :host([data-phone]) .nbar { padding: 10px 12px; }
    :host([data-phone]) .nadd, :host([data-phone]) .nadd2 { flex: 1 1 auto; }
    :host([data-phone]) .nview { position: fixed; inset: 0; border-radius: 0; padding: var(--sat, 0px) 0 var(--sab, 0px); }
    :host([data-phone]) .nsheet { width: 100%; max-height: 100%; height: 100%; border-radius: 0; }
    :host([data-phone]) .nbody, :host([data-shape='tall']) .nbody { grid-template-columns: 1fr; }
    @media (prefers-reduced-motion: reduce) { .note { transform: none; } }
  `];
}
if (!customElements.get('fh-notes')) customElements.define('fh-notes', FhNotes);
