/** (batch 48a, R-107) A control that flips a state (play or pause, a tick) sends one request at a time.
 *
 *  While its request is out, a second press on the same control is taken and dropped: nothing is sent and nothing sounds, and the card
 *  draws the soft bloom for it, as for any press that lands on nothing (the control carries `data-wait` from the moment its press is
 *  taken; the card's touch effect reads that). Once the answer has taken WAIT_SHOW_MS the control also reads as waiting (`data-busy`,
 *  `aria-busy`), as `watched` shows any slow call.
 *
 *  The guard sits where the press is taken, keyed by the control and its request, because a second press on a flip undoes the first
 *  (two presses on Pause leave the music playing). It is never a blanket rule: a control that is meant to be pressed again and again
 *  (a stepper, the kitchen timer's "+ minutes", next and previous track) does not come here, so three quick presses of "+1" still add three. */
export const WAIT_SHOW_MS = 250;
export class OnePress {
  /** the requests that are out, by key: true once one has been out long enough to be shown */
  private _out = new Map<string, boolean>();
  constructor(private _host: { requestUpdate(): void }) {}
  /** true while this control's request is out: a press on it is dropped (the template writes `data-wait`) */
  has(key: string): boolean { return this._out.has(key); }
  /** true once it has been out long enough to read as waiting (the template writes `data-busy` and `aria-busy`) */
  shown(key: string): boolean { return this._out.get(key) === true; }
  /** Sends unless this control's request is still out. A press that was dropped resolves `undefined`, and `send` is never called for it. */
  async run<T>(key: string, send: () => Promise<T>): Promise<T | undefined> {
    if (this._out.has(key)) return undefined;
    this._out.set(key, false); this._host.requestUpdate();
    const t = window.setTimeout(() => { if (this._out.has(key)) { this._out.set(key, true); this._host.requestUpdate(); } }, WAIT_SHOW_MS);
    try { return await send(); } finally { clearTimeout(t); this._out.delete(key); this._host.requestUpdate(); }
  }
}
