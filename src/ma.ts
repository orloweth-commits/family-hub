import type { Hass, HassEntity, KidConfig } from './types';

/* ------------------------------------------------------------------ *
 * Music helpers. When Music Assistant is installed its players are used
 * (they can search every service, queue, group and announce); otherwise
 * the page falls back to whatever media players the card was given.
 * ------------------------------------------------------------------ */

export interface MediaHit { name: string; uri: string; type: string; img?: string; sub?: string }
export interface QueueInfo { items: number; shuffle: boolean; repeat: string; current?: MediaHit; next?: MediaHit; index?: number }
export interface ShelfItem extends MediaHit { uid: string; calm: boolean }

const platform = (h: Hass, id: string): string => ((h.entities?.[id] as { platform?: string } | undefined)?.platform ?? '');
const alive = (s?: HassEntity): s is HassEntity => !!s && s.state !== 'unavailable';

/** Music Assistant's own players (empty when it is not installed). */
export const maPlayers = (h: Hass): HassEntity[] =>
  Object.keys(h.states).filter((id) => id.startsWith('media_player.') && platform(h, id) === 'music_assistant' && !h.entities?.[id]?.hidden).map((id) => h.states[id]).filter(alive);
export const hasMa = (h: Hass): boolean => !!h.services?.music_assistant && maPlayers(h).length > 0;

/** The rooms the page offers: Music Assistant's players when present, else the configured (or all) media players. */
export const rooms = (h: Hass, configured: string[]): HassEntity[] => {
  const ma = maPlayers(h);
  if (ma.length) return ma.sort((a, b) => String(a.attributes.friendly_name).localeCompare(String(b.attributes.friendly_name)));
  const ids = configured.length ? configured : Object.keys(h.states).filter((id) => id.startsWith('media_player.'));
  return ids.map((id) => h.states[id]).filter(alive);
};

/** Find a configured player in the room list: by id, else by name (the card may name the native player, the list holds Music Assistant's twin). */
export const findRoom = (h: Hass, list: HassEntity[], id?: string): HassEntity | undefined => {
  if (!id) return undefined;
  const name = String(h.states[id]?.attributes.friendly_name ?? '').toLowerCase().trim();
  return list.find((p) => p.entity_id === id) ?? (name ? list.find((p) => String(p.attributes.friendly_name ?? '').toLowerCase().trim() === name) : undefined);
};

/** A child's own speaker: `speaker:` in their config, else the room whose name contains theirs. */
export const kidSpeaker = (h: Hass, kid: KidConfig, list: HassEntity[]): HassEntity | undefined => {
  const set = (kid as KidConfig & { speaker?: string }).speaker;
  return findRoom(h, list, set) ?? (set && alive(h.states[set]) ? h.states[set] : undefined) ?? list.find((p) => String(p.attributes.friendly_name ?? '').toLowerCase().includes(kid.name.toLowerCase()));
};

const hit = (x: any, type: string): MediaHit => ({
  name: x.name ?? x.title ?? '', uri: x.uri ?? x.media_content_id ?? '', type: x.media_type ?? type,
  img: typeof x.image === 'string' ? x.image : x.image?.path?.startsWith?.('http') ? x.image.path : x.thumbnail ?? undefined,
  sub: [(x.artists ?? []).map((a: any) => a.name).join(', '), x.album?.name].filter(Boolean).join(' · ') || undefined
});

let entryId: string | null | undefined;
const entry = async (h: Hass): Promise<string | null> => {
  if (entryId !== undefined) return entryId;
  try { entryId = (await h.callWS<{ entry_id: string }[]>({ type: 'config_entries/get', domain: 'music_assistant' }))[0]?.entry_id ?? null; } catch { entryId = null; }
  return entryId;
};
const respond = <T>(h: Hass, domain: string, service: string, service_data: Record<string, unknown>, target?: Record<string, unknown>): Promise<T> =>
  h.callWS<{ response: T }>({ type: 'call_service', domain, service, service_data, ...(target ? { target } : {}), return_response: true }).then((r) => r.response);

/** How many of each kind to show, so one screen of results covers every kind without scrolling. */
const ORDER: [string, number][] = [['tracks', 4], ['albums', 3], ['playlists', 3], ['artists', 1], ['radio', 2], ['podcasts', 1], ['audiobooks', 2]];
/** One search across every connected service. Falls back to the player's own search when the entry cannot be read. */
export const search = async (h: Hass, text: string, player?: string): Promise<MediaHit[]> => {
  const id = await entry(h);
  if (id) {
    const r = await respond<Record<string, any[]>>(h, 'music_assistant', 'search', { config_entry_id: id, name: text, limit: 6 });
    return ORDER.flatMap(([k, n]) => (r[k] ?? []).map((x) => hit(x, k.replace(/s$/, ''))).filter((x) => x.uri).slice(0, n));
  }
  if (!player) return [];
  const r = await respond<Record<string, { result?: any[] }>>(h, 'media_player', 'search_media', { search_query: text }, { entity_id: player });
  return (Object.values(r)[0]?.result ?? []).map((x) => hit(x, x.media_content_type ?? 'music')).filter((x) => x.uri);
};

/** The best single match of one kind (a playlist by default): the name that is the same, else contains the words asked for, else shares the most of them. A search also returns loosely related things, so a result sharing none of the words is not taken. */
export const findOne = async (h: Hass, text: string, kind = 'playlist'): Promise<MediaHit | undefined> => {
  const id = await entry(h); if (!id) return undefined;
  const r = await respond<Record<string, any[]>>(h, 'music_assistant', 'search', { config_entry_id: id, name: text, media_type: [kind], limit: 8 });
  const hits = (r[`${kind}s`] ?? r[kind] ?? []).map((x) => hit(x, kind)).filter((x) => x.uri), want = text.toLowerCase().trim();
  const words = want.split(/\s+/).filter((w) => w.length > 2), score = (x: MediaHit): number => { const n = x.name.toLowerCase(); return words.filter((w) => n.includes(w)).length; };
  const best = [...hits].sort((p, q) => score(q) - score(p))[0];
  return hits.find((x) => x.name.toLowerCase().trim() === want) ?? hits.find((x) => x.name.toLowerCase().includes(want)) ?? (best && score(best) > 0 ? best : undefined);
};

export type Enqueue = 'play' | 'next' | 'add' | 'replace_next';
/**
 * (0.38.51) What each room was last started from: a playlist, album or artist played from the card replaces the queue, so its tracks
 * in order are what comes up next (unless shuffled). Kept in the screen's own storage; a single song or a radio clears it.
 * Music Assistant's Home Assistant service gives only the queue's current and next item, so this is how Up next can show more.
 */
const SRC_KEY = 'fh-music-src';
const readSrc = (): Record<string, { uri: string; at: number }> => { try { return JSON.parse(localStorage.getItem(SRC_KEY) ?? '{}'); } catch { return {}; } };
export const sourceOf = (player: string): string => { const x = readSrc()[player]; return x && Date.now() - x.at < 24 * 3600_000 ? x.uri : ''; };
const noteSource = (player: string, uri: string, enqueue: Enqueue, radio: boolean): void => {
  if (enqueue !== 'play') return;
  const all = readSrc();
  if (!radio && /:\/\/(playlist|album|artist|audiobook|podcast)\//.test(uri)) all[player] = { uri, at: Date.now() }; else delete all[player];
  try { localStorage.setItem(SRC_KEY, JSON.stringify(all)); } catch { /* storage full or refused: Up next shows the queue's next song only */ }
};
const TRACKS: Record<string, { at: number; list: MediaHit[] }> = {};
/** A playlist's (album's) tracks in order, through Home Assistant's media browser; ten minutes' cache. Its titles read "Artist - Song". */
export const tracksOf = async (h: Hass, player: string, uri: string): Promise<MediaHit[]> => {
  const c = TRACKS[uri]; if (c && Date.now() - c.at < 600_000) return c.list;
  const r = await h.callWS<{ children?: { title: string; media_content_id: string; thumbnail?: string; can_expand?: boolean }[] }>({ type: 'media_player/browse_media', entity_id: player, media_content_id: uri, media_content_type: 'music' });
  const list = (r.children ?? []).filter((x) => !x.can_expand).map((x) => { const at = x.title.indexOf(' - '); return { name: at > 0 ? x.title.slice(at + 3) : x.title, sub: at > 0 ? x.title.slice(0, at) : undefined, uri: x.media_content_id, type: 'track', img: x.thumbnail }; });
  TRACKS[uri] = { at: Date.now(), list };
  return list;
};
/** Whether two songs are the same, by name (and artist where both have one): a queue's uri and a playlist's can name the same song differently. */
export const sameSong = (a?: MediaHit, b?: MediaHit): boolean => {
  if (!a || !b) return false;
  const n = (x: string): string => x.toLowerCase().replace(/\s*[([].*?[)\]]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  if (n(a.name) !== n(b.name)) return false;
  return !a.sub || !b.sub || n(b.sub).includes(n(a.sub).split(' ')[0]) || n(a.sub).includes(n(b.sub).split(' ')[0]);
};
export const play = (h: Hass, player: string, uri: string, enqueue: Enqueue = 'play', radio = false): Promise<unknown> =>
  (noteSource(player, uri, enqueue, radio), h.services?.music_assistant && platform(h, player) === 'music_assistant'
    ? h.callService('music_assistant', 'play_media', { media_id: uri, enqueue, ...(radio ? { radio_mode: true } : {}) }, { entity_id: player })
    : h.callService('media_player', 'play_media', { media_content_id: uri, media_content_type: 'music', ...(enqueue === 'play' ? {} : { enqueue }) }, { entity_id: player }));

/** Whether a room has a queue to ask Music Assistant for (batch 45, R-083): its own player, playing or paused, with an active queue named.
 *  A room playing with no queue of its own (a speaker carrying the TV's sound) has none, and asking for it writes an error in Home Assistant's log each time. */
export const hasQueue = (h: Hass, player: string): boolean => {
  const s = h.states[player];
  return platform(h, player) === 'music_assistant' && !!s && (s.state === 'playing' || s.state === 'paused') && String(s.attributes.active_queue ?? '').trim() !== '';
};
export const queue = async (h: Hass, player: string): Promise<QueueInfo | null> => {
  if (!hasQueue(h, player)) return null;
  try {
    const q = Object.values(await respond<Record<string, any>>(h, 'music_assistant', 'get_queue', {}, { entity_id: player }))[0];
    const item = (x: any): MediaHit | undefined => (x ? hit({ ...(x.media_item ?? {}), name: x.media_item?.name ?? x.name, image: x.media_item?.image ?? x.image }, 'track') : undefined);
    return q ? { items: q.items ?? 0, shuffle: !!q.shuffle_enabled, repeat: q.repeat_mode ?? 'off', current: item(q.current_item), next: item(q.next_item), index: typeof q.current_index === 'number' ? q.current_index : undefined } : null;
  } catch { return null; }
};

/** Other entities on the same device as a player, e.g. its "favourite this song" button or the Sonos night-sound switch. */
export const sibling = (h: Hass, player: string, re: RegExp): string | undefined => {
  const dev = h.entities?.[player]?.device_id;
  return dev ? Object.values(h.entities ?? {}).find((e) => e.device_id === dev && re.test(e.entity_id) && !!h.states[e.entity_id])?.entity_id : undefined;
};

/** Whether the house's sleep script can end one room's fade (batch 45, R-082): its service lists a `cancel` field. A script without the field
 *  ignores it, so a cancel sent there would start another fade instead of ending one: the card asks first, and otherwise keeps the older way. */
const SLEEP = 'script.fh_music_sleep';
export const sleepCancels = (h: Hass): boolean => !!(h.services?.script as Record<string, { fields?: Record<string, unknown> }> | undefined)?.fh_music_sleep?.fields?.cancel;

/** Fade a room out and stop it after some minutes. Runs in Home Assistant, so it finishes even if the panel reloads.
 *  (batch 45) Started through `script.turn_on`, which answers as soon as the run has begun (the script's own service answers only when the whole
 *  fade is over), so the page can say "fading" once the start is accepted. Null when the house has no way to fade this room. */
export const sleepIn = (h: Hass, player: string, minutes: number): Promise<unknown> | null => {
  if (h.states[SLEEP]) return h.callService('script', 'turn_on', { variables: { player, minutes } }, { entity_id: SLEEP });
  if (platform(h, player) === 'sonos') return h.callService('sonos', 'set_sleep_timer', { sleep_time: minutes * 60 }, { entity_id: player });
  return null;
};

/** Call off a sleep fade started by sleepIn. `all` says whether every room's fade ended with it (the older script can only be switched off whole). */
export const sleepOff = (h: Hass, player: string): { done: Promise<unknown>; all: boolean } | null => {
  if (h.states[SLEEP]) return sleepCancels(h)
    ? { done: h.callService('script', 'fh_music_sleep', { player, cancel: true }), all: false }
    : { done: h.callService('script', 'turn_off', {}, { entity_id: SLEEP }), all: true };
  if (platform(h, player) === 'sonos') return { done: h.callService('sonos', 'clear_sleep_timer', {}, { entity_id: player }), all: false };
  return null;
};

/** A shelf is a to-do list: the item's name is the title, its description holds "uri | picture | @calm". */
export const shelfEntity = (name: string): string => `todo.${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_music`;
export const loadShelf = async (h: Hass, entity: string): Promise<ShelfItem[]> => {
  if (!h.states[entity]) return [];
  try {
    const r = await h.callWS<{ items: { uid: string; summary: string; description?: string; status: string }[] }>({ type: 'todo/item/list', entity_id: entity });
    return r.items.filter((i) => i.status !== 'completed').map((i) => {
      const parts = (i.description ?? '').split('|').map((s) => s.trim());
      return { uid: i.uid, name: i.summary, uri: parts.find((p) => p.includes('://') && !/^(https?:|data:)/.test(p)) ?? parts[0] ?? '', img: parts.find((p) => /^(https?:|data:image)/.test(p)), type: 'shelf', calm: /@calm/.test(i.description ?? '') };
    }).filter((x) => x.uri);
  } catch { return []; }
};
export const pinToShelf = (h: Hass, entity: string, m: MediaHit, calm = false): Promise<unknown> =>
  h.callService('todo', 'add_item', { item: m.name.slice(0, 80), description: [m.uri, m.img, calm ? '@calm' : ''].filter(Boolean).join(' | ') }, { entity_id: entity });
