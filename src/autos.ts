import type { FamilyHubConfig, Hass } from './types';
import { APPROVE_ID, haApprove } from './approve';
import { CUES_ID, haCues } from './cues';
import { DIGEST_ID, haDigest } from './digest';
import { NIGHTLY_ID, nightlyAutomation, nightlyEntity, nightlyMissing, pinsOf } from './nightly';
import { NOTES_AUTO, haNotes, notesListOf, notesNotifyOf } from './notes';
import { TERM_ID, haTerm } from './term';
import { haTrust } from './trust';

/* ------------------------------------------------------------------ *
 * The automations the card writes into Home Assistant, in one place (batch 25 of the December review, R-040).
 *
 * Each written automation carries the card's version at the end of its description ("(written by Family Hub 0.38.92)"), for the
 * health row's words only: `sameAuto()` takes it out before comparing, so a newer build that would write the same automation reads
 * the same, and no card says "have changed" after a deploy that changed nothing. There is no "older than" refusal: Settings opens only
 * on the deployed build (batch 3), so no old screen can write.
 *
 * Nothing here writes by itself. The health row (health.ts) reads and names; each card's "Update it" (Settings) writes; the note
 * reminders, which have no section, are written from the row's own button.
 * ------------------------------------------------------------------ */

export { sameAuto, setStampVersion, stampOf, stamped } from './stamp';
import { sameAuto, stampOf, stamped } from './stamp';

export type AutoKey = 'digest' | 'approve' | 'cues' | 'nightly' | 'term' | 'notes' | 'snapshot' | 'watch';
/** Where each one's "Update it" is: a section of Settings, the health row itself (the note reminders), or nowhere (installed by hand). */
export type AutoHome = 'people' | 'children' | 'pictures' | 'rewards' | 'row' | 'hand';
export interface AutoDef { key: AutoKey; id: string; name: string; home: AutoHome }
/** In the words each one's own card uses. */
export const AUTOS: AutoDef[] = [
  { key: 'digest', id: DIGEST_ID, name: 'The evening digest', home: 'people' },
  { key: 'approve', id: APPROVE_ID, name: 'Approve from a phone', home: 'people' },
  { key: 'cues', id: CUES_ID, name: 'Spoken cues', home: 'children' },
  { key: 'nightly', id: NIGHTLY_ID, name: 'The nightly artwork', home: 'pictures' },
  { key: 'term', id: TERM_ID, name: 'End of term: points into the jar', home: 'rewards' },
  { key: 'notes', id: NOTES_AUTO, name: 'Note reminders', home: 'row' },
  { key: 'snapshot', id: 'family_hub_snapshot', name: 'The nightly snapshot of points', home: 'hand' },
  { key: 'watch', id: 'family_hub_panel_watch', name: 'The wall panel watch', home: 'hand' }
];

/** What the card would write now, for one of them; null when it writes nothing (its setting is off, or it is not set up).
 *  `held` is Home Assistant's copy: the nightly artwork is compared using the entity names held in it, not found afresh, so the row
 *  does not flicker while an AI entity is missing for a moment. */
export const autoWant = (key: AutoKey, hass: Hass | undefined, cfg: FamilyHubConfig, held?: Record<string, unknown> | null): Record<string, unknown> | null => {
  switch (key) {
    case 'digest': return haDigest(cfg);
    case 'approve': return haApprove(cfg);
    case 'cues': return haCues(cfg);
    case 'term': return haTerm(cfg);
    case 'notes': { const list = notesListOf(cfg), to = notesNotifyOf(cfg); return list && to.length && hass?.states[list] ? haNotes(list, to) : null; }
    case 'nightly': {
      // set up by a parent's press (it is opt-in, and costs money): compared only once it is there
      if (held) return nightlyAutomation(hass, cfg, pinsOf(held));
      return hass && nightlyEntity(hass) && !nightlyMissing(hass, cfg) ? nightlyAutomation(hass, cfg) : null;
    }
    case 'snapshot': return haTrust(cfg).automations.family_hub_snapshot ?? null;
    case 'watch': return haTrust(cfg).automations.family_hub_panel_watch ?? null;
  }
};

/** What Home Assistant holds for each, by id (null: none). Needs an administrator: Home Assistant shows automations' text to no one else. */
export type HeldAutos = Partial<Record<AutoKey, Record<string, unknown> | null>>;
export const readAutos = async (hass: Hass): Promise<HeldAutos> => {
  const out: HeldAutos = {};
  await Promise.all(AUTOS.map(async (a) => {
    try { out[a.key] = (await hass.callApi<Record<string, unknown>>('GET', `config/automation/config/${a.id}`)) ?? null; } catch { out[a.key] = null; }
  }));
  return out;
};

export interface AutoState { def: AutoDef; state: 'same' | 'changed' | 'missing'; by: string; /** (batch 49, R-127) there, but switched off in Home Assistant: it does nothing until it is switched on again */ off: boolean }
/** An automation's entity, by the id it was written under (the nightly artwork's, which has none on its state, by its name). */
const autoEntity = (hass: Hass | undefined, def: AutoDef): string | undefined => (def.key === 'nightly' ? nightlyEntity(hass)
  : Object.keys(hass?.states ?? {}).find((e) => e.startsWith('automation.') && hass!.states[e].attributes.id === def.id));
/** Each automation the card writes (or that was installed by hand from what it gives), as it stands. Skipped: one it would not write
 *  and Home Assistant does not hold. */
export const autoStates = (hass: Hass | undefined, cfg: FamilyHubConfig, held: HeldAutos): AutoState[] => AUTOS.flatMap((def) => {
  const h = held[def.key] ?? null, want = autoWant(def.key, hass, cfg, h);
  if (!want) return [];
  const e = h ? autoEntity(hass, def) : undefined;
  return [{ def, state: !h ? 'missing' : sameAuto(h, want, def.key === 'cues') ? 'same' : 'changed', by: stampOf(h), off: !!e && hass!.states[e]?.state === 'off' }];
});

/** The note reminders, written by a parent's press on the health row (nothing writes them by itself since batch 25). A new one starts switched on. */
export const syncNotes = async (hass: Hass, cfg: FamilyHubConfig): Promise<'made' | 'updated' | 'none'> => {
  const want = autoWant('notes', hass, cfg);
  if (!want) return 'none';
  const had = await hass.callApi<Record<string, unknown>>('GET', `config/automation/config/${NOTES_AUTO}`).catch(() => null);
  await hass.callApi('POST', `config/automation/config/${NOTES_AUTO}`, { id: NOTES_AUTO, ...stamped(want) });
  return had ? 'updated' : 'made';
};
