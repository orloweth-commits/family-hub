/* ------------------------------------------------------------------ *
 * (batch 25) The version stamp on each automation the card writes, and the one compare they all share. A leaf module: the writers
 * (digest, approve, cues, term, notes, nightly) import it, and autos.ts imports them.
 * ------------------------------------------------------------------ */

let cardVersion = '';
/** The card tells this module its version once, as it loads. */
export const setStampVersion = (v: string): void => { cardVersion = v; };
const STAMP = / \(written by Family Hub (\d+\.\d+\.\d+)\)$/;
/** The automation with the card's version at the end of its description, as it is sent to Home Assistant. */
export const stamped = <T extends Record<string, unknown> | null>(a: T): T => {
  if (!a || !cardVersion) return a;
  const d = String(a.description ?? '').replace(STAMP, '');
  return { ...a, description: `${d} (written by Family Hub ${cardVersion})` };
};
/** The version that wrote this copy, or '' (written before batch 25, or by hand). */
export const stampOf = (held: Record<string, unknown> | null | undefined): string => STAMP.exec(String(held?.description ?? ''))?.[1] ?? '';
const unstamped = (a: Record<string, unknown>): Record<string, unknown> => (typeof a.description === 'string' ? { ...a, description: a.description.replace(STAMP, '') } : a);

/** Whether the copy Home Assistant holds is the one the card would write now: every key but `id` (and the version stamp).
 *  `keepTriggerIds`: the spoken cues name their triggers, and those ids are part of what is written. */
export const sameAuto = (held: Record<string, unknown> | null | undefined, want: Record<string, unknown> | null | undefined, keepTriggerIds = false): boolean => {
  if (!held || !want) return false;
  const norm = (v: unknown): unknown => Array.isArray(v) ? v.map(norm) : v && typeof v === 'object'
    ? Object.fromEntries(Object.keys(v as object).filter((k) => k !== 'id' || (keepTriggerIds && typeof (v as Record<string, unknown>).trigger === 'string')).sort().map((k) => [k, norm((v as Record<string, unknown>)[k])]))
    : v;
  return JSON.stringify(norm(unstamped(held))) === JSON.stringify(norm(unstamped(want)));
};

