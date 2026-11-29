/* ------------------------------------------------------------------ *
 * "Is someone in front of the panel?", from the screen's own camera.
 * Everything happens in this browser: a tiny picture (48 x 36) is taken
 * twice a second, compared with the one before, and thrown away. No
 * picture is kept, uploaded or sent to Home Assistant; all that leaves
 * this file is "something moved" (true or false) and how much.
 * ------------------------------------------------------------------ */

/** Why the camera cannot be used, in a word; Settings turns each into a sentence. */
export type CamFault = '' | 'insecure' | 'nocamera' | 'denied' | 'busy';
export interface CamOptions { /** 1 (only big movement) to 10 (the slightest) */ sensitivity?: number; /** per cent of each edge of the picture to ignore */ margin?: number }

const W = 48, H = 36, EVERY = 500;
/** the share of the watched area that must change for "something moved": from 8 % at sensitivity 1 down to 0.4 % at 10 */
export const threshold = (sensitivity = 5): number => 0.08 * Math.pow(0.05, (Math.max(1, Math.min(10, sensitivity)) - 1) / 9);
/** How much of the watched area differs between two grey pictures (0 to 1). Exported for the tests. */
export const moved = (a: Uint8ClampedArray | Uint8Array, b: Uint8ClampedArray | Uint8Array, w = W, h = H, margin = 10): number => {
  const mx = Math.min(w / 2 - 1, Math.round((w * Math.max(0, margin)) / 100)), my = Math.min(h / 2 - 1, Math.round((h * Math.max(0, margin)) / 100));
  let n = 0, all = 0;
  for (let y = my; y < h - my; y++) for (let x = mx; x < w - mx; x++) { const i = y * w + x; all++; if (Math.abs(a[i] - b[i]) > 22) n++; }
  return all ? n / all : 0;
};
/* ---------------- what the health sheet may know of the camera and the microphone, without opening either ---------------- */
const SEEN_KEY = 'fh-media-seen';
export type MediaKind = 'camera' | 'microphone';
/** A device's name as people know it: the browser's label without the maker's code in brackets ("USB Camera (0c45:636b)"). */
export const deviceName = (label: string): string => label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').replace(/^Default\s*-\s*/i, '').trim();
/** Notes which device this screen was handed (kept between page loads), so the health sheet can name it. */
export const noteDevice = (kind: MediaKind, stream: MediaStream): void => {
  try {
    const t = kind === 'camera' ? stream.getVideoTracks()[0] : stream.getAudioTracks()[0];
    if (!t) return;
    const all = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') as Record<string, unknown>;
    all[kind] = { label: deviceName(t.label || ''), at: Date.now() };
    localStorage.setItem(SEEN_KEY, JSON.stringify(all));
  } catch { /* storage may be refused */ }
};
export const seenDevice = (kind: MediaKind): { label: string; at: number } | null => {
  try { const v = (JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') as Record<string, { label?: unknown; at?: unknown }>)[kind]; return v && typeof v.label === 'string' && typeof v.at === 'number' ? { label: v.label, at: v.at } : null; } catch { return null; }
};
/** The camera watches running on this screen (the screensaver's, and Settings' preview while it is open). */
const live = new Set<CameraWatch>();
let lastFault: CamFault = '', lookedAt = 0;
/** Whether a camera watch is looking right now, when it last looked, and why the last one could not start. */
export const camState = (): { watching: boolean; lookedAt: number; fault: CamFault } => ({ watching: [...live].some((w) => w.running), lookedAt, fault: lastFault });
export type Allowed = 'granted' | 'denied' | 'prompt' | 'unknown';
export interface MediaRead { secure: boolean; camera: { found: number; allowed: Allowed }; microphone: { found: number; allowed: Allowed } }
/** How many cameras and microphones the browser lists, and whether this site may use them. Asks for nothing and opens nothing. */
export async function readMedia(): Promise<MediaRead> {
  const allowed = async (name: string): Promise<Allowed> => {
    try { const st = await navigator.permissions.query({ name } as unknown as PermissionDescriptor); return st.state === 'granted' || st.state === 'denied' || st.state === 'prompt' ? st.state : 'unknown'; } catch { return 'unknown'; }
  };
  let list: MediaDeviceInfo[] = [];
  try { list = (await navigator.mediaDevices?.enumerateDevices?.()) ?? []; } catch { list = []; }
  // Chrome lists a "default" (and on Windows a "communications") twin of a real device: count each device once
  const count = (kind: MediaDeviceKind): number => list.filter((d) => d.kind === kind && d.deviceId !== 'default' && d.deviceId !== 'communications').length || (list.some((d) => d.kind === kind) ? 1 : 0);
  return { secure: !!window.isSecureContext, camera: { found: count('videoinput'), allowed: await allowed('camera') }, microphone: { found: count('audioinput'), allowed: await allowed('microphone') } };
}
export const cameraFault = (): CamFault => (!window.isSecureContext ? 'insecure' : !navigator.mediaDevices?.getUserMedia ? 'nocamera' : '');

export class CameraWatch {
  fault: CamFault = '';
  /** how much moved in the last look (0 to 1), for the meter in Settings */
  level = 0;
  /** the live picture, for the preview in Settings only */
  video?: HTMLVideoElement;
  private _stream?: MediaStream; private _t?: number; private _last?: Uint8ClampedArray; private _ctx?: CanvasRenderingContext2D | null;
  constructor(private opts: () => CamOptions, private onMove: (level: number) => void, private onState: () => void = () => {}) {}
  get running(): boolean { return !!this._stream; }
  async start(): Promise<void> {
    if (this._stream || this._starting) return;
    this.fault = cameraFault();
    if (this.fault) { lastFault = this.fault; this.onState(); return; }
    this._starting = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 5, max: 10 } }, audio: false });
      if (this._stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
      this._stream = stream; live.add(this); lastFault = ''; noteDevice('camera', stream);
      const v = this.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = stream; await v.play().catch(() => {});
      const c = document.createElement('canvas'); c.width = W; c.height = H; this._ctx = c.getContext('2d', { willReadFrequently: true });
      this._t = window.setInterval(() => this._look(), EVERY);
    } catch (e) {
      const n = (e as { name?: string })?.name ?? '';
      this.fault = n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'nocamera' : 'busy';
      lastFault = this.fault;
    } finally { this._starting = false; this.onState(); }
  }
  private _starting = false; private _stopped = false;
  private _look(): void {
    const g = this._ctx, v = this.video;
    if (!g || !v || v.readyState < 2) return;
    g.drawImage(v, 0, 0, W, H); lookedAt = Date.now();
    const px = g.getImageData(0, 0, W, H).data, grey = new Uint8ClampedArray(W * H);
    for (let i = 0; i < grey.length; i++) grey[i] = (px[i * 4] * 3 + px[i * 4 + 1] * 6 + px[i * 4 + 2]) / 10;
    const o = this.opts();
    if (this._last) { this.level = moved(this._last, grey, W, H, o.margin ?? 10); if (this.level >= threshold(o.sensitivity)) this.onMove(this.level); }
    this._last = grey;
  }
  stop(): void {
    this._stopped = true; clearInterval(this._t); this._t = undefined; live.delete(this);
    this._stream?.getTracks().forEach((t) => t.stop()); this._stream = undefined;
    if (this.video) { this.video.srcObject = null; this.video = undefined; }
    this._last = undefined; this.level = 0;
  }
}
