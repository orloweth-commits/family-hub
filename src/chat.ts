import { LitElement, html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { styles } from './styles';
import { LookController } from './looks';
import { icon } from './icons';
import type { Hass } from './types';
import { keyboard, keysCss, typeKey } from './keys';
import { getShape, hush, say, sfx } from './util';
import { isMuted } from './sound';
import { voiceSpent, voiceUrl } from './voice';
import { noteDevice } from './presence';

/* ------------------------------------------------------------------ *
 * Ask: a chat with an AI helper, for the children. The helper's own
 * instructions (what it may talk about, how it speaks to a child) live in
 * Home Assistant, on the conversation agent. This component only sends the
 * child's words (typed, tapped or spoken) and shows the answer: no names,
 * no location, nothing about the house.
 * ------------------------------------------------------------------ */

interface Bubble { id: number; from: 'child' | 'helper'; text: string; calm?: boolean }
interface LogEntry { q: string; a: string; t: number }
interface ConvResult { conversation_id?: string | null; response?: { speech?: { plain?: { speech?: string } } } }
interface PipeEvent { type: string; data?: Record<string, any> }

const STARTERS: [string, string][] = [
  ['😂', 'Tell me a joke'], ['📖', 'Tell me a short story'], ['🐨', 'Tell me an animal fact'],
  ['🚀', 'Tell me a space fact'], ['🎲', 'Play a guessing game'], ['🌤️', 'Why is the sky blue?']
];
/** What every child is told about the helper: shown on the sheet, and read aloud the first time it is used each day. */
export const AI_NOTE = 'Answers come from an AI on the internet. It can be wrong. Ask a parent about anything important.';
const TIME_UP = 'That is all the Ask time for today. There is more tomorrow!';

/* ---------------- a child's Ask time for the day, and whether he has heard the note today: kept on this screen ---------------- */
const USED_KEY = 'fh-ask-used', TOLD_KEY = 'fh-ask-told';
const dayKey = (): string => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const readDay = (k: string): Record<string, number> => { try { const v = JSON.parse(localStorage.getItem(k) || '{}'); return v && v.day === dayKey() && v.by && typeof v.by === 'object' ? v.by : {}; } catch { return {}; } };
const writeDay = (k: string, by: Record<string, number>): void => { try { localStorage.setItem(k, JSON.stringify({ day: dayKey(), by })); } catch { /* storage unavailable */ } };
/** Seconds of Ask this child has used today, on this screen. */
export const askUsed = (who: string): number => Number(readDay(USED_KEY)[who]) || 0;
const addUsed = (who: string, secs: number): void => { const by = readDay(USED_KEY); by[who] = (Number(by[who]) || 0) + secs; writeDay(USED_KEY, by); };
/** True the first time it is asked each day for this child (or for the panel, when nobody is named). */
const firstToday = (who: string): boolean => { const by = readDay(TOLD_KEY), k = who || 'panel'; if (by[k] || isMuted()) return false; /* muted (sounds off, or quiet hours set to silence): it has not been heard, so it is still owed */ by[k] = 1; writeDay(TOLD_KEY, by); return true; };

const SORRY = 'I could not get an answer just now. Try again in a moment.';
const NOT_HEARD = 'I did not hear anything. Tap and try again.';
const NO_MIC = 'I cannot use the microphone on this screen. You can still type.';
const MAX_CHARS = 300, ANSWER_MS = 20_000, LISTEN_MS = 15_000, IDLE_MS = 180_000;

/* ---------------- the parents' record: the last 30 questions and answers, on this panel only ---------------- */
const LOG_KEY = 'fh-chat-log', LOG_MAX = 30;
const readLog = (): LogEntry[] => { try { const l = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
const addLog = (q: string, a: string): void => { try { localStorage.setItem(LOG_KEY, JSON.stringify([...readLog(), { q, a, t: Date.now() }].slice(-LOG_MAX))); } catch { /* storage unavailable */ } };
const clearLog = (): void => { try { localStorage.removeItem(LOG_KEY); } catch { /* storage unavailable */ } };

/** Answers are read by children and read aloud: drop the markdown marks a language model likes to add. */
const plain = (s: unknown): string => String(s ?? '').replace(/[*_#`]+/g, '').replace(/[ \t]+\n/g, '\n').trim();
/** A promise that gives up after `ms`, so a call that never answers cannot leave the helper thinking for ever. */
const within = <T>(p: Promise<T>, ms: number): Promise<T> => new Promise<T>((ok, no) => { const t = window.setTimeout(() => no(new Error('timeout')), ms); p.then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }); });

/* ---------------- microphone: capture, 16 kHz mono 16-bit PCM, framed for Home Assistant's Assist pipeline ---------------- */
/** Browsers only hand out the microphone on a secure page (https, or the companion app). */
export const canListen = (): boolean => { try { return !!window.isSecureContext && typeof navigator.mediaDevices?.getUserMedia === 'function'; } catch { return false; } };
const openMic = async (): Promise<MediaStream> => {
  const s = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  noteDevice('microphone', s); return s;
};
/** Float samples at any rate → 16 kHz 16-bit PCM (each output sample is the average of the input samples it covers). */
export const toPcm16k = (samples: Float32Array, rate: number): Int16Array => {
  const step = Math.max(1, rate / 16000), n = Math.floor(samples.length / step), out = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.min(samples.length, Math.floor((i + 1) * step)));
    let sum = 0; for (let j = a; j < b; j++) sum += samples[j];
    const v = Math.max(-1, Math.min(1, sum / (b - a)));
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return out;
};
/** One binary websocket frame: the pipeline's handler id, then the sound. With no sound it means "that is all". */
export const audioFrame = (handlerId: number, pcm?: Int16Array): Uint8Array => {
  const out = new Uint8Array(1 + (pcm?.byteLength ?? 0));
  out[0] = handlerId;
  if (pcm) out.set(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength), 1);
  return out;
};
/**
 * Listens once and gives back the words, through an Assist pipeline's speech-to-text stage only (nothing is asked of the
 * helper and nothing is spoken back). For "say it" on other pages. `text` resolves to '' when nothing was heard and rejects
 * when the microphone cannot be opened; `stop()` ends the listening early (the words still come).
 */
export const hearOnce = (hass: Hass, pipeline: string, ms = 8000): { text: Promise<string>; stop: () => void } => {
  let stopCap: (() => void) | undefined, handler: number | undefined, unsub: Promise<() => void> | undefined, done = false, lt = 0, wt = 0;
  const held: Int16Array[] = [];
  const send = (pcm?: Int16Array): void => { try { hass.connection?.socket?.send(audioFrame(handler!, pcm)); } catch { /* the socket is reconnecting */ } };
  let settle: (t: string) => void = () => undefined;
  const end = (t: string): void => { if (done) return; done = true; clearTimeout(lt); clearTimeout(wt); try { stopCap?.(); } catch { /* already stopped */ } stopCap = undefined; void unsub?.then((u) => u()).catch(() => undefined); settle(t); };
  const stop = (): void => { if (done || !stopCap) return; try { stopCap(); } catch { /* already stopped */ } stopCap = undefined; sfx('heard'); if (handler !== undefined) send(); wt = window.setTimeout(() => end(''), 10_000); };
  const text = new Promise<string>((ok, no) => {
    settle = ok;
    sfx('listen'); // before the microphone opens, so it is not recorded
    openMic().then((stream) => {
      if (done) { releaseMic(stream); return; }
      stopCap = startCapture(stream, (pcm) => { if (done) return; if (handler === undefined) { if (held.length < 40) held.push(pcm); } else send(pcm); });
      lt = window.setTimeout(stop, ms);
      unsub = hass.connection!.subscribeMessage<PipeEvent>((e) => {
        const d = e.data ?? {};
        if (e.type === 'run-start') { const id = d.runner_data?.stt_binary_handler_id; if (typeof id === 'number') { handler = id; for (const pcm of held.splice(0)) send(pcm); } }
        else if (e.type === 'stt-end') end(String(d.stt_output?.text ?? '').trim().slice(0, MAX_CHARS));
        else if (e.type === 'error' || e.type === 'run-end') end('');
      }, { type: 'assist_pipeline/run', start_stage: 'stt', end_stage: 'stt', input: { sample_rate: 16000 }, pipeline });
      unsub.catch(() => end(''));
    }, (e) => { done = true; no(e); });
  });
  return { text, stop };
};
/** Starts capturing; `onPcm` gets each chunk. Returns the function that stops it and lets go of the microphone. */
const startCapture = (stream: MediaStream, onPcm: (pcm: Int16Array) => void): (() => void) => {
  const AC: typeof AudioContext = window.AudioContext || (window as any).webkitAudioContext;
  let ac: AudioContext;
  try { ac = new AC({ sampleRate: 16000 }); } catch { ac = new AC(); }
  const src = ac.createMediaStreamSource(stream);
  // a ScriptProcessor is old-fashioned but needs no second file, and the wall tablets' browsers all have it
  const tap = ac.createScriptProcessor(2048, 1, 1), mute = ac.createGain();
  mute.gain.value = 0;
  tap.onaudioprocess = (e) => { try { onPcm(toPcm16k(e.inputBuffer.getChannelData(0), ac.sampleRate)); } catch { /* one lost chunk */ } };
  src.connect(tap); tap.connect(mute); mute.connect(ac.destination);
  if (ac.state === 'suspended') ac.resume().catch(() => { /* stays silent */ });
  return () => {
    try { tap.onaudioprocess = null; src.disconnect(); tap.disconnect(); mute.disconnect(); } catch { /* already apart */ }
    releaseMic(stream);
    try { ac.close().catch(() => { /* already closed */ }); } catch { /* already closed */ }
  };
};
const releaseMic = (stream: MediaStream | null | undefined): void => { try { stream?.getTracks().forEach((t) => t.stop()); } catch { /* already stopped */ } };

export class FhChat extends LitElement {
  readonly lookCtl = new LookController(this);
  static styles = [styles, keysCss, css`
    :host { display: flex; gap: 18px; flex: 1; min-height: 0; }
    .conv { flex: 2 1 0; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
    .thread { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; padding: 16px; border-radius: 24px; background: var(--chip-soft, var(--chip)); overscroll-behavior: contain; }
    .thread > :first-child { margin-top: auto; }
    .bubble { max-width: 80%; padding: 13px 18px; border-radius: 24px; border-bottom-left-radius: 8px; align-self: flex-start; background: var(--chip-strong); color: var(--ink); font-size: var(--fs-4); line-height: 1.4; font-weight: 500; white-space: pre-wrap; overflow-wrap: anywhere; animation: fhc-in var(--m-3, 240ms) var(--e-out, ease) both; }
    .bubble.asker { align-self: flex-end; border-radius: 24px; border-bottom-right-radius: 8px; background: var(--primary); color: var(--on-primary); }
    .bubble.wait { display: inline-flex; gap: 8px; align-items: center; min-height: 28px; padding: 18px 20px; }
    .bubble.wait i { width: 12px; height: 12px; border-radius: 50%; background: currentColor; opacity: .7; animation: fhc-bounce 1.1s ease-in-out infinite; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
    .bubble.wait i:nth-child(2) { animation-delay: .15s; } .bubble.wait i:nth-child(3) { animation-delay: .3s; }
    @keyframes fhc-in { from { opacity: 0; transform: translateY(calc(8px * var(--m-d, 1))); } }
    @keyframes fhc-bounce { 0%, 60%, 100% { transform: none; } 30% { transform: translateY(-7px); } }
    @keyframes fhc-pulse { 0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--danger) 55%, transparent); } 50% { box-shadow: 0 0 0 16px color-mix(in srgb, var(--danger) 0%, transparent); } }
    .send { display: flex; gap: 10px; align-items: center; }
    .field { flex: 1; min-width: 0; height: 56px; border-radius: 16px; background: var(--chip-strong); border: 0; padding: 0 18px; font: inherit; font-size: var(--fs-4); font-weight: var(--w-semi, 600); color: var(--ink); box-shadow: var(--field-edge, inset 0 0 0 2px color-mix(in srgb, var(--primary) 50%, transparent)); }
    /* (4e, backlog 118) in the dark a field waiting to be typed in has a hairline; the theme's ring is for the one being typed in */
    :host([data-dark]) .field { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--ink3) 60%, transparent); } :host([data-dark]) .field:focus { box-shadow: inset 0 0 0 2.5px var(--primary); }
    .field::placeholder { color: var(--ink2); font-weight: 500; }
    .send .lead { height: 56px; padding: 0 26px; font-size: var(--fs-3); }
    button[disabled] { opacity: .45; }
    /* Send with nothing to send: an outline that still reads, not a faded fill */
    .send .lead[disabled] { opacity: 1; background: transparent; color: var(--ink2); border: 2px solid var(--ink2); }
    .pill.opt[aria-pressed='true'] { background: var(--sel-bg); color: var(--sel-ink); box-shadow: var(--sel-ring); font-weight: var(--w-bold, 700); }
    .keys { align-items: center; }
    .ctl { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
    .voice { display: flex; align-items: center; gap: 16px; min-height: 100px; }
    .talk { width: 96px; height: 96px; border-radius: 50%; flex-shrink: 0; background: var(--primary); color: var(--on-primary); display: inline-flex; align-items: center; justify-content: center; }
    .talk[aria-pressed='true'] { background: var(--danger); color: #fff; animation: fhc-pulse 1.4s ease-in-out infinite; animation-iteration-count: var(--loops, infinite); animation-play-state: var(--motion, running); }
    .voice b { font-size: var(--fs-4); font-weight: var(--w-bold, 700); line-height: 1.25; }
    .voice .convo { height: 52px; padding: 0 16px; font-size: var(--fs-2); white-space: nowrap; flex-shrink: 0; margin-left: auto; }
    :host([low]) .voice .convo { margin-left: 0; }
    .nomic { font-size: var(--fs-2); font-weight: 500; line-height: 1.35; color: var(--ink2); padding: 10px 14px; border-radius: 16px; background: var(--chip-soft, var(--chip)); }
    .starters { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .starter { display: flex; align-items: center; gap: 10px; min-height: 72px; padding: 8px 12px; border-radius: 20px; background: var(--chip-strong); color: var(--ink); text-align: left; font-size: var(--fs-2); line-height: 1.2; font-weight: var(--w-semi, 600); }
    .starter span { font-size: var(--fs-d1); line-height: 1; min-width: 52px; flex-shrink: 0; text-align: center; margin-right: 4px; } /* a wide emoji face (Obsidian's line emoji) ran into the words in a 44 px box (batch 5) */
    .opts { display: flex; flex-wrap: nowrap; gap: 6px; margin-top: auto; }
    /* three options on one row in every look: 15 px whatever size the look gives its pills, which leaves each about 12 px of side padding */
    :host([data-look]) .opts .pill { font-size: var(--fs-2); }
    .opts .pill { font-size: var(--fs-2); flex: 1 1 auto; min-width: 0; padding: 0 10px; justify-content: center; white-space: nowrap; gap: 4px; }
    .small { font-size: var(--fs-2); line-height: 1.35; color: var(--ink2); }
    /* on a short screen the things to ask scroll; the talk button, the options and the note about the helper stay in view */
    :host(:not([data-phone])) .ctl { min-height: 0; }
    :host(:not([data-phone])) .ctl > * { flex-shrink: 0; }
    :host(:not([data-phone])) .ctl > .starters { flex-shrink: 1; min-height: 80px; overflow-y: auto; overscroll-behavior: contain; padding: 6px; margin: -6px; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .rec { display: flex; flex-direction: column; gap: 4px; padding: 10px 14px; border-radius: 16px; background: var(--chip-strong); font-size: var(--fs-3); line-height: 1.35; }
    .rec .small { font-weight: var(--w-semi, 600); }
    .send .kb { font-size: var(--fs-2); }
    /* opened from the page of a child who cannot read: the talk button and the six pictures sit in the lower half, where he can reach; the conversation is above */
    :host([low]) { flex-direction: column; gap: 12px; }
    :host([low]) .conv { flex: 1 1 0; min-height: 0; }
    :host([low]) .ctl { flex: 0 0 auto; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 10px 16px; align-items: center; }
    :host([low]) .voice { flex-direction: column; gap: 6px; min-height: 0; text-align: center; max-width: 150px; }
    :host([low]) .voice b { font-size: var(--fs-3); }
    :host([low]) .ctl > .starters { grid-template-columns: repeat(3, 1fr); overflow: visible; }
    :host([low]) .ctl > .nomic { max-width: 220px; }
    :host([low]) .opts { grid-column: 1 / -1; margin-top: 0; }
    :host([low][data-phone]) .ctl { display: flex; }
    /* a landscape tablet under 900 px wide: one column of pictures (it scrolls), and the options wrap */
    :host([data-shape='wide'][data-n3]:not([low])) .starters { grid-template-columns: 1fr; }
    :host([data-shape='wide'][data-n3]:not([data-phone])) .ctl { overflow-y: auto; scrollbar-width: none; }
    :host([data-shape='wide'][data-n3]:not([data-phone])) .ctl > .starters { flex-shrink: 0; overflow: visible; }
    :host([data-n3]) .opts { flex-wrap: wrap; }
    :host([data-n3]) .opts .pill { flex: 1 1 auto; }
    :host([data-shape='tall']) { flex-direction: column; }
    :host([data-shape='tall']) .conv { flex: 1 1 0; min-height: 0; }
    :host([data-shape='tall']) .ctl { flex: 0 0 auto; }
    :host([data-shape='tall']) .starters { grid-template-columns: repeat(3, 1fr); }
    :host([data-shape='tall']) .opts { margin-top: 0; }
    /* the on-screen keys are open on a portrait tablet (one column): the pictures step aside, so no key lies under them and the conversation keeps its room; they come back when the keys close */
    :host([kb][data-shape='tall']) .ctl > .starters { display: none; }
    :host([kb][data-shape='tall']) .ctl { display: flex; flex-direction: row; align-items: center; flex-wrap: wrap; gap: 10px 16px; }
    :host([kb][data-shape='tall']) .voice { flex-direction: row; min-height: 0; max-width: none; gap: 10px; text-align: left; }
    :host([kb][data-shape='tall']) .talk { width: 60px; height: 60px; }
    :host([kb][data-shape='tall']) .talk svg { width: 30px; height: 30px; }
    :host([kb][data-shape='tall']) .opts { flex: 1 1 320px; margin-top: 0; }
    /* the keys are open in a child's low layout on a wide screen: back to two columns (conversation and keys on the left, talking and pictures on the right), because the keys and the pictures cannot share the lower half */
    :host([kb][low][data-shape='wide']:not([data-phone])) { flex-direction: row; gap: 18px; }
    :host([kb][low][data-shape='wide']:not([data-phone])) .conv { flex: 2 1 0; }
    :host([kb][low][data-shape='wide']:not([data-phone])) .ctl { flex: 1 1 0; display: flex; flex-direction: column; align-items: stretch; gap: 12px; }
    :host([kb][low][data-shape='wide']:not([data-phone])) .voice { flex-direction: row; gap: 16px; min-height: 100px; max-width: none; text-align: left; }
    :host([kb][low][data-shape='wide']:not([data-phone])) .voice b { font-size: var(--fs-4); }
    :host([kb][low][data-shape='wide']:not([data-phone])) .ctl > .starters { grid-template-columns: 1fr 1fr; overflow-y: auto; }
    :host([kb][low][data-shape='wide'][data-n3]:not([data-phone])) .ctl > .starters { grid-template-columns: 1fr; flex-shrink: 0; overflow: visible; }
    :host([kb][low][data-shape='wide']:not([data-phone])) .ctl > .nomic { max-width: none; }
    :host([kb][low][data-shape='wide']:not([data-phone])) .opts { margin-top: auto; }
    /* pictures only (a child who cannot read): no field, no keys, no microphone. The pictures take the whole row and grow */
    :host([pics]) .ctl > .starters { grid-column: 1 / -1; }
    :host([pics]) .starter { min-height: 88px; font-size: var(--fs-3); }
    :host([pics]) .starter span { font-size: var(--fs-d2); width: 54px; }
    .left { font-size: var(--fs-2); font-weight: var(--w-semi, 600); color: var(--ink2); flex-shrink: 0; }
    :host([low]) .left { grid-column: 1 / -1; }
    :host([data-phone]) { flex: none; gap: 14px; }
    :host([data-phone]) .conv { flex: none; }
    :host([data-phone]) .thread { flex: none; height: auto; min-height: 140px; max-height: 42vh; padding: 12px; border-radius: 18px; } /* (phone review 2) as tall as the talk so far, up to 42 % of the screen: an empty thread left the pictures under the sheet's foot */
    :host([data-phone]) .bubble { max-width: 88%; }
    :host([data-phone]) .starters { grid-template-columns: 1fr 1fr; }
    :host([data-phone]) .send .lead { padding: 0 18px; }
    :host([data-phone]) .keys, :host([data-phone]) .kb { display: none; }
    /* a short screen (a laptop inside Home Assistant) with the keys open: the pictures step aside and the conversation keeps at least a few lines, so every key sits inside the sheet */
    @media (max-height: 720px) {
      :host([kb]:not([data-phone])) .ctl > .starters { display: none; }
      :host([kb]:not([data-phone])) .thread { min-height: 90px; }
      :host([kb]:not([data-phone])) .keys { flex-shrink: 0; }
    }
    /* (0.38.55) a Mac-sized window with the keys open: the keys a little lower and closer, so the conversation keeps a whole first bubble (it was cut to 85 px) */
    @media (max-height: 900px) {
      :host([kb]:not([data-phone])) .thread { min-height: 112px; padding: 10px 12px; }
      :host([kb]:not([data-phone])) .keys, :host([kb]:not([data-phone])) .keys .krow { gap: 6px; }
      :host([kb]:not([data-phone])) .keys .key { height: 44px; }
    }
    /* the three options share a row wherever their words fit; when the column is too narrow even for the bare words, they wrap rather than spill out of their buttons */
    :host(:not([data-phone])) .opts { flex-wrap: wrap; } :host([data-look]:not([data-phone])) .opts .pill { min-width: max-content; padding: 0 4px; }
  `];

  static properties = {
    agent: {}, pipeline: {}, tts: {}, ttsVoice: {}, ttsLanguage: {}, helper: {}, _convo: { state: true }, pin: { type: Boolean }, mode: {}, who: {}, minutes: { type: Number }, _leftMin: { state: true }, _over: { state: true },
    _bubbles: { state: true }, _typed: { state: true }, _caps: { state: true }, _keys: { state: true }, _busy: { state: true }, _listening: { state: true }, _read: { state: true }, _grown: { state: true }, _log: { state: true }
  };

  /** not reactive: nothing here is drawn from Home Assistant's state */
  hass?: Hass;
  agent = '';
  pipeline = '';
  /** a text-to-speech entity in Home Assistant (say tts.openai_tts): typed and tapped answers, and the notes, are spoken in its voice instead of the screen's own. `ttsVoice` picks one of its voices */
  tts = '';
  ttsVoice = '';
  /** the language (and so the accent) the voice speaks, such as en-AU, where the engine offers more than one */
  ttsLanguage = '';
  /** keep talking: after each spoken answer the microphone opens again by itself, until nothing is heard, the button is tapped off, time is up or the sheet closes */
  private _convo = false;
  private _again = 0;
  helper = 'Ask';
  /** true when the panel has a parent PIN: the parents' record then sits behind it */
  pin = false;
  /** `pictures`: picture prompts only, no typing and no talking (a small child). Anything else is the full helper. */
  mode: 'full' | 'pictures' = 'full';
  /** whose Ask time this is (a child's key), and his minutes a day; with no name or 0 minutes nothing is counted */
  who = '';
  minutes = 0;
  /** whole minutes of his time left today, and whether it has run out */
  private _leftMin = 0;
  private _over = false;
  private _clock = 0;
  private get _timed(): boolean { return !!this.who && this.minutes > 0; }
  private _bubbles: Bubble[] = [];
  private _typed = '';
  /** (batch 38, R-097) a question typed and not yet sent: a press outside the sheet does not close it. Nothing is kept once it closes */
  wordsHeld(): boolean { return !!this._typed.trim(); }
  private _caps = true;
  private _keys = false;
  private _busy = false;
  private _listening = false;
  private _read = true;
  private _grown = false;
  private _log: LogEntry[] = [];
  private _cid: string | undefined;
  private _n = 0;
  /** goes up whenever the conversation is cleared or the sheet closes, so a late answer is dropped */
  private _gen = 0;
  private _idleT = 0;
  private _voice: { stop?: () => void; unsub?: Promise<() => unknown>; handler?: number; held: Int16Array[]; listenT?: number; waitT?: number; heard?: string; reply?: string; spoke?: boolean; done?: boolean } | null = null;
  private _audio: HTMLAudioElement | null = null;

  connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('pointerdown', this._poke, { capture: true }); this.addEventListener('keydown', this._poke, { capture: true });
    this._poke();
    // a child's Ask time runs while his sheet is open; the parents' record does not use it up
    this._clock = window.setInterval(() => { if (!this._timed || this._over || this._grown) return; addUsed(this.who, 1); this._tally(); }, 1000);
  }
  /** Works out the time left; when it has just run out, says so once (kindly, and aloud) and stops the asking. */
  private _tally(): void {
    if (!this._timed) { this._leftMin = 0; this._over = false; return; }
    const left = this.minutes * 60 - askUsed(this.who);
    this._leftMin = Math.max(0, Math.ceil(left / 60));
    if (left <= 0 && !this._over) { this._over = true; this._endVoice(); this._add('helper', TIME_UP, true); if (this._read) this._speak(TIME_UP); }
  }
  protected firstUpdated(): void {
    try { this._convo = localStorage.getItem('fh-ask-convo') === '1'; } catch { /* storage unavailable */ }
    this._tally();
    // the note about the helper is read out the first time each day, so a child who cannot read has heard it too
    if (!this._over && firstToday(this.who)) this._speak(AI_NOTE);
  }
  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this._clock);
    this.removeEventListener('pointerdown', this._poke, { capture: true }); this.removeEventListener('keydown', this._poke, { capture: true });
    clearTimeout(this._idleT);
    this._reset();
  }
  protected updated(c: PropertyValues): void {
    if (c.has('mode')) this.toggleAttribute('pics', this.mode === 'pictures');
    if (c.has('who') || c.has('minutes')) this._tally();
    if (c.has('_keys')) { this.toggleAttribute('kb', this._keys); this.parentElement?.toggleAttribute('data-kb', this._keys); /* the sheet around it makes room for the keys on a short screen */ }
    if (c.has('_bubbles') || c.has('_busy') || c.has('_keys')) { const t = this.renderRoot.querySelector('.thread'); if (t) t.scrollTop = t.scrollHeight; }
  }

  /** Puts the caret in the question field. The on-screen keys come up on a touch of the field, not on focus, so someone at a real keyboard is not given forty extra stops. */
  focusField(): void { this.renderRoot.querySelector<HTMLInputElement>('.field')?.focus({ preventScroll: true }); }

  /** Three minutes without a touch or an answer: the sheet closes itself and the conversation is gone. */
  private _poke = (): void => { clearTimeout(this._idleT); this._idleT = window.setTimeout(() => this.dispatchEvent(new CustomEvent('close')), IDLE_MS); };
  private _add(from: Bubble['from'], text: string, calm = false): void { this._bubbles = [...this._bubbles, { id: ++this._n, from, text, calm }]; this._poke(); if (from === 'helper') sfx(calm ? 'error' : 'answer'); }
  private _quiet(): void { this._said++; clearTimeout(this._again); hush(); try { this._audio?.pause(); } catch { /* not playing */ } this._audio = null; }
  /** Forgets the conversation: the bubbles, the thread with the helper, anything being said or heard. */
  private _reset(): void {
    this._gen++; this._quiet(); this._endVoice();
    this._bubbles = []; this._cid = undefined; this._busy = false; this._typed = ''; this._caps = true;
  }

  // ---------- typed and tapped questions ----------
  private async _ask(raw: string): Promise<void> {
    const text = raw.trim().slice(0, MAX_CHARS);
    if (!text || this._busy || this._over || !this.hass || !this.agent) return;
    const gen = this._gen;
    this._busy = true; this._grown = false; this._typed = ''; this._caps = true;
    this._quiet(); sfx('send');
    this._add('child', text);
    let reply = '';
    try {
      const r = await within(this.hass.callWS<ConvResult>({ type: 'conversation/process', text, agent_id: this.agent, conversation_id: this._cid, language: 'en-AU' }), ANSWER_MS);
      if (gen !== this._gen) return;
      reply = plain(r?.response?.speech?.plain?.speech);
      if (r?.conversation_id) this._cid = r.conversation_id;
      if (!reply) throw new Error('no answer');
      this._add('helper', reply);
      if (this._read) this._speak(reply);
    } catch (e) {
      if (gen !== this._gen) return;
      console.warn('Family Hub: the helper did not answer', e);
      this._add('helper', SORRY, true);
    } finally {
      if (gen === this._gen) { this._busy = false; addLog(text, reply); }
    }
  }
  /** Says something aloud: in Home Assistant's voice when one is set (`tts`), otherwise (or if that fails) in the screen's own. `then` runs when the words have ended. */
  private _said = 0;
  private _speak(text: string, then?: () => void): void {
    const n = ++this._said, own = (): void => { if (n !== this._said) return; say(text); if (then) this._again = window.setTimeout(then, Math.max(1500, text.length * 75)); };
    // Ask's own voice when it has one, otherwise the house voice; either way under the day's allowance (voice.ts), with the screen's own voice beyond it
    const e = this.tts ? { tts: this.tts, voice: this.ttsVoice || undefined, language: this.ttsLanguage || undefined } : null;
    if (!e || !this.hass?.callApi) { own(); return; }
    void voiceUrl(text, e).then((u) => { if (n !== this._said) return; if (!u.url) { own(); return; } hush(); voiceSpent(text, e); this._play(u.url, then, own); });
  }
  private _press(k: string): void { [this._typed, this._caps] = typeKey(this._typed, k, this._caps); this._typed = this._typed.slice(0, MAX_CHARS); }

  // ---------- spoken questions: Home Assistant's Assist pipeline, speech to text → the helper → text to speech ----------
  private async _talk(): Promise<void> {
    if (this._listening) { this._stopListening(); return; }
    if (this._busy || this._over || this.mode === 'pictures' || !this.hass?.connection || !this.pipeline) return;
    const gen = this._gen, v: NonNullable<FhChat['_voice']> = { held: [] };
    this._busy = true; this._listening = true; this._grown = false; this._voice = v;
    this._quiet(); sfx('listen'); // before the microphone opens, so it is not recorded
    let stream: MediaStream | null = null;
    try {
      stream = await openMic();
      if (gen !== this._gen || this._voice !== v) { releaseMic(stream); return; }
      v.stop = startCapture(stream, (pcm) => this._sendPcm(v, pcm));
      v.listenT = window.setTimeout(() => this._stopListening(), LISTEN_MS);
      v.unsub = this.hass.connection.subscribeMessage<PipeEvent>((e) => { try { this._onPipe(v, e); } catch (err) { console.warn('Family Hub: voice event', err); } },
        { type: 'assist_pipeline/run', start_stage: 'stt', end_stage: 'tts', input: { sample_rate: 16000 }, pipeline: this.pipeline, conversation_id: this._cid });
      await v.unsub;
    } catch (e) {
      console.warn('Family Hub: could not start listening', e);
      if (!v.stop) releaseMic(stream);
      if (gen === this._gen && this._voice === v) { this._endVoice(); this._add('helper', stream ? SORRY : NO_MIC, true); }
    }
  }
  /** Sends one chunk of sound; chunks wait (a few seconds at most) until the pipeline has said where to send them. */
  private _sendPcm(v: NonNullable<FhChat['_voice']>, pcm: Int16Array): void {
    if (this._voice !== v || !this._listening) return;
    if (v.handler === undefined) { if (v.held.length < 40) v.held.push(pcm); return; }
    try { this.hass?.connection?.socket?.send(audioFrame(v.handler, pcm)); } catch { /* the socket is reconnecting */ }
  }
  /** The child tapped again, the pipeline heard the end of the sentence, or 15 seconds are up: let go of the microphone and say "that is all". */
  private _stopListening(): void {
    const v = this._voice;
    if (!v || !this._listening) return;
    this._listening = false;
    clearTimeout(v.listenT);
    try { v.stop?.(); } catch { /* already stopped */ } v.stop = undefined; sfx('heard');
    if (v.handler !== undefined) { try { this.hass?.connection?.socket?.send(audioFrame(v.handler)); } catch { /* the socket is reconnecting */ } }
    // the answer still has to come: give it the same 20 seconds a typed question gets
    v.waitT = window.setTimeout(() => { if (this._voice === v) { this._endVoice(); this._add('helper', SORRY, true); } }, ANSWER_MS);
  }
  private _onPipe(v: NonNullable<FhChat['_voice']>, e: PipeEvent): void {
    if (this._voice !== v) return;
    const d = e.data ?? {};
    this._poke();
    switch (e.type) {
      case 'run-start': {
        const id = d.runner_data?.stt_binary_handler_id;
        if (typeof id === 'number') { v.handler = id; const held = v.held; v.held = []; for (const pcm of held) this._sendPcm(v, pcm); }
        break;
      }
      case 'stt-end': {
        this._stopListening();
        v.heard = String(d.stt_output?.text ?? '').trim().slice(0, MAX_CHARS);
        if (v.heard) this._add('child', v.heard);
        break;
      }
      case 'intent-end': {
        const out = d.intent_output ?? {};
        if (out.conversation_id) this._cid = out.conversation_id;
        v.reply = plain(out.response?.speech?.plain?.speech);
        if (v.reply) this._add('helper', v.reply); else this._add('helper', SORRY, true);
        break;
      }
      case 'tts-end': {
        const url = d.tts_output?.url;
        if (url && this._read && v.reply) { v.spoke = true; this._said++; this._play(String(url), () => this._relisten()); }
        break;
      }
      case 'error': {
        console.warn('Family Hub: voice pipeline', d.code, d.message);
        if (!v.reply) this._add('helper', d.code === 'stt-no-text-recognized' ? NOT_HEARD : SORRY, true);
        if (!v.reply) this._convo = false; // nothing was heard, or something went wrong: the conversation rests until the microphone is tapped again
        v.done = true; this._endVoice();
        break;
      }
      case 'run-end': {
        // the pipeline made no speech of its own (no voice set up): the panel reads the answer instead
        const reply = v.reply, spoke = v.spoke;
        v.done = true; this._endVoice();
        if (reply && !spoke) { if (this._read) this._speak(reply, () => this._relisten()); else this._again = window.setTimeout(() => this._relisten(), 1500); }
        break;
      }
    }
  }
  /** Plays the pipeline's spoken answer. A path from Home Assistant is made into a full address first. */
  private _play(url: string, then?: () => void, failed?: () => void): void {
    const no = (e: unknown): void => { console.warn('Family Hub: could not play the answer', e); if (failed) failed(); else then?.(); };
    try {
      const a = new Audio(/^https?:/.test(url) ? url : this.hass?.hassUrl ? this.hass.hassUrl(url) : url);
      this._audio = a;
      a.addEventListener('ended', () => { if (this._audio === a) { this._audio = null; then?.(); } });
      a.addEventListener('error', () => { if (this._audio === a) { this._audio = null; no('audio error'); } });
      a.play().catch(no);
    } catch (e) { no(e); }
  }
  /** Keep talking: when an answer has been spoken, listen again (if that is switched on and nothing else has begun). */
  private _relisten(): void { if (this._convo && this.isConnected && !this._busy && !this._over && !this._grown && canListen()) void this._talk(); }
  private _setConvo(on: boolean): void { this._convo = on; try { localStorage.setItem('fh-ask-convo', on ? '1' : ''); } catch { /* storage unavailable */ } if (!on) clearTimeout(this._again); }
  /** Always safe to call: stops the microphone, the timers and the subscription, and records what was said. */
  private _endVoice(): void {
    const v = this._voice;
    if (!v) return;
    this._voice = null; this._listening = false; this._busy = false;
    clearTimeout(v.listenT); clearTimeout(v.waitT);
    try { v.stop?.(); } catch { /* already stopped */ }
    v.unsub?.then((u) => Promise.resolve(u()).catch(() => { /* already unsubscribed */ })).catch(() => { /* never subscribed */ });
    if (v.heard) addLog(v.heard, v.reply ?? '');
  }

  // ---------- the parents' record ----------
  private _openLog(): void {
    const run = (): void => { this._log = readLog().reverse(); this._grown = true; };
    if (this.pin) this.dispatchEvent(new CustomEvent('pin', { detail: { reason: 'See what was asked?', run } })); else run();
  }

  render(): TemplateResult {
    const pics = this.mode === 'pictures', voice = !pics && !!this.pipeline && canListen(), last = [...this._bubbles].reverse().find((b) => b.from === 'helper');
    const thinking = this._busy && !this._listening, phone = getShape() === 'phone';
    return html`
      <div class="conv">
        ${this._grown ? this._logView() : html`<div class="thread" role="log" aria-label="Conversation" tabindex="0">
          ${!this._bubbles.length ? html`<div class="bubble">${pics ? 'Hello! Tap a picture.' : html`Hello! Ask me a question${voice ? ', tap the microphone,' : ''} or tap a picture.`}</div>` : nothing}
          ${this._bubbles.map((b) => html`<div class="bubble ${b.from === 'child' ? 'asker' : ''}"><span class="sr">${b.from === 'child' ? 'You asked: ' : `${this.helper} said: `}</span>${b.text}</div>`)}
          ${thinking ? html`<div class="bubble wait" role="status" aria-label="Thinking"><i></i><i></i><i></i></div>` : nothing}
        </div>`}
        <div class="sr" aria-live="polite">${last?.text ?? ''}</div>
        ${pics ? nothing : html`<form class="send" @submit=${(e: Event) => { e.preventDefault(); this._ask(this._typed); }}>
          <input class="field" .value=${this._typed} maxlength=${MAX_CHARS} inputmode=${phone ? 'text' : 'none'} enterkeyhint="send" autocomplete="off" autocapitalize="sentences" placeholder="Type a question…" aria-label="Your question"
            @click=${() => { this._keys = true; }}
            @input=${(e: InputEvent) => { this._typed = (e.target as HTMLInputElement).value.slice(0, MAX_CHARS); }} />
          <button type="button" class="pill tap opt kb" style="height:56px;padding:0 16px" aria-pressed=${String(this._keys)} @click=${() => { this._keys = !this._keys; }}>Keyboard</button>
          <button type="submit" class="tap lead" ?disabled=${this._busy || this._over || !this._typed.trim()}>Send</button>
        </form>
        ${this._keys ? keyboard((k) => this._press(k), this._caps, () => { this._caps = !this._caps; }, true, true, true) : nothing}`}
      </div>
      <div class="ctl">
        ${voice ? html`<div class="voice">
          <button class="talk tap" aria-pressed=${String(this._listening)} aria-label=${this._listening ? 'Listening. Tap to stop' : 'Tap to talk'} ?disabled=${(this._busy && !this._listening) || this._over} @click=${() => this._talk()}>${icon('mic', 46)}</button>
          <b aria-hidden="true">${this._listening ? 'Listening… tap to stop' : thinking ? 'Thinking…' : 'Tap to talk'}</b>
          <button class="pill tap opt convo" data-act="convo" aria-pressed=${String(this._convo)} aria-label="Keep talking: listen again after each answer" @click=${() => { sfx('tap'); this._setConvo(!this._convo); }}>${this._convo ? 'Keep talking: on' : 'Keep talking'}</button>
        </div>` : this.pipeline && !pics ? html`<p class="nomic">Talking needs a secure connection (https) on this screen. You can still type.</p>` : nothing}
        <div class="starters" role="group" aria-label="Things to ask">
          ${STARTERS.map(([pic, label]) => html`<button class="starter tap" ?disabled=${this._busy || this._over} @click=${() => this._ask(label)}><span aria-hidden="true">${pic}</span>${label}</button>`)}
        </div>
        ${this._timed ? html`<span class="left" role="status">${this._over ? '⏳ No Ask time left today. More tomorrow.' : `⏳ ${this._leftMin} min of Ask left today`}</span>` : nothing}
        <div class="opts">
          <button class="pill tap opt" aria-pressed=${String(this._read)} @click=${() => { this._read = !this._read; if (!this._read) this._quiet(); }}>${this._read ? '🔊' : '🔇'} Read it to me</button>
          <button class="pill tap" @click=${() => { this._reset(); this._grown = false; }}>Start again</button>
          <button class="pill tap opt" aria-pressed=${String(this._grown)} @click=${() => { if (this._grown) this._grown = false; else this._openLog(); }}>For parents</button>
        </div>
      </div>`;
  }

  private _logView(): TemplateResult {
    const when = (t: number): string => new Date(t).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    return html`<div class="thread" role="region" aria-label="What was asked" tabindex="0" style="gap:8px">
      <div style="display:flex;align-items:center;gap:10px;margin-top:0">
        <div style="flex:1"><b style="font-size:var(--fs-3)">What was asked</b><div class="small">The last ${LOG_MAX} questions and answers, kept on this screen only.</div></div>
        <button class="pill tap" ?disabled=${!this._log.length} @click=${() => { clearLog(); this._log = []; }}>Clear</button>
        <button class="pill tap" @click=${() => { this._grown = false; }}>Back</button>
      </div>
      ${this._log.length ? this._log.map((l) => html`<div class="rec"><span class="small">${when(l.t)}</span><b>${l.q}</b><span>${l.a || 'No answer.'}</span></div>`)
        : html`<div class="empty"><span>Nothing has been asked yet.</span></div>`}
    </div>`;
  }
}

if (!customElements.get('fh-chat')) customElements.define('fh-chat', FhChat);
