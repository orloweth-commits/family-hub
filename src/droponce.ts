import type { Hass } from './types';

/* A line whose time is over (an answer long seen, a note's last day, a dinner gone by) is taken off its list as it is met. Taking one off
 * changes the list, a changed list is read again, and that read can still hold the others: without this each was asked for twice or more,
 * and Home Assistant logged an error for every one that had already gone. One request a line; one that fails may be asked for again. */
const asked = new Set<string>();
export const dropOnce = (hass: Hass, list: string, uid: string): void => {
  const key = `${list} ${uid}`; if (asked.has(key)) return; asked.add(key);
  hass.callService('todo', 'remove_item', { item: uid }, { entity_id: list }).catch(() => { asked.delete(key); });
};
