import type { FamilyHubConfig, Hass, KidConfig } from './types';
import { artListOf, artOf, meta, type ArtItem } from './artlib';
import { dropMedia, keepMedia, mediaUrl, painter } from './media';
import { judgeOf, LIKENESS_BAR } from './nightly';

/* ------------------------------------------------------------------ *
 * The likeness check, done on a screen (0.38.57).
 *
 * 4 Dec, the owner: "Develop a way to get better results without so many retries". What was measured that evening:
 *  - the old check asked of the whole picture "is this boy's face clearly his portrait?" and its answers did not follow the
 *    faces: three boys a family would know at once scored 0.24 to 0.44 in a group picture, and the same face cut out
 *    scored anything from 0.09 to 0.93. Most of the night's repaints were chasing the check, not the faces;
 *  - asked instead "which brother is this face?", with all the portraits side by side and only that face to look at, it
 *    named the right boy in 12 of 13 faces, and told a younger-looking middle brother from the right one;
 *  - a face repaint of the whole picture moved the other boys too (one went from 0.38 to 0.02); repainting only a square
 *    around one face and laying it back through a soft oval changes nothing else, and the face is large enough there for
 *    the painter to hold the likeness (0.46 to 0.92 for the middle boy).
 * So: find each boy's face (an AI Task that can see, ai_task.generate_data with the picture), cut it out, ask who it is,
 * and repaint just that face, at most twice, keeping whichever version of it was named most surely. The picture is kept
 * when every boy in it is named, and cut to the screen with every head inside.
 *
 * This needs pixels, so it runs on a screen: any admin screen that loads the artwork (the wall panel at night). The
 * nightly automation paints and leaves each picture waiting (`chk: 'wait'`); a screen claims one (`busy@<time>`) so two
 * screens never check the same picture, and nothing waiting is shown or adopted until it is done.
 * ------------------------------------------------------------------ */

/** the right boy must be named at least this surely, and this much more surely than any brother */
export const NAME_MARGIN = 0.15;
const REPAIRS = 2;
const CLAIM_MS = 15 * 60_000;
type Box = [number, number, number, number];
export interface Named { p: number; best: number; ok: boolean }

/** Is this boy named surely enough? `p` is for him, `others` for his brothers. */
export const named = (p: number, others: number[], bar = LIKENESS_BAR): Named => {
  const best = Math.max(0, ...others.filter((x) => Number.isFinite(x)));
  return { p, best, ok: Number.isFinite(p) && p >= bar && p - best >= NAME_MARGIN };
};

/** A picture waiting for the check, or one whose claim is old enough to take over (a screen that went away mid-check). */
export const waiting = (it: ArtItem, now = Date.now()): boolean =>
  it.kind === 'art' && !!it.chk && (it.chk === 'wait' || (/^busy@\d+$/.test(it.chk) && now - Number(it.chk.slice(5)) > CLAIM_MS));

/** Where the boys' heads are, as a box per boy in the picture's pixels, read back from percentages. Null when the answer makes no sense. */
export const boxesFrom = (data: Record<string, unknown> | undefined, names: string[], w: number, h: number): Record<string, Box> | null => {
  if (!data) return null;
  const out: Record<string, Box> = {};
  for (const n of names) {
    const k = n.toLowerCase(), v = ['left', 'top', 'right', 'bottom'].map((s) => Number(data[`${k}_${s}`]));
    if (v.some((x) => !Number.isFinite(x) || x < 0 || x > 100)) return null;
    const [l, t, r, b] = v;
    // a head is between 2 and 70 per cent of the picture across, and taller than a sliver
    if (r - l < 2 || r - l > 70 || b - t < 3) return null;
    out[n] = [l * w / 100, t * h / 100, r * w / 100, b * h / 100];
  }
  return out;
};

/**
 * How much to trim off the top, as a share of what must go (0 keeps the top), so the cut to 16:9 keeps every head with a
 * little sky over it: as much as possible comes off the bottom, which a painted picture can spare.
 */
export const trimFor = (boxes: Box[], h: number, keepH: number): number => {
  const spare = h - keepH; if (spare <= 0 || !boxes.length) return 0.2;
  const top = Math.min(...boxes.map((b) => b[1])), bottom = Math.max(...boxes.map((b) => b[3]));
  const room = h * 0.04;
  const most = Math.max(0, Math.min(spare, top - room)), least = Math.max(0, Math.min(spare, bottom + room - keepH));
  // between what keeps the chins and what keeps the hair, as near the old 0.2 as that allows
  return Math.max(least, Math.min(most, spare * 0.2)) / spare;
};

const localOf = (id: string): string => id.replace(/^media-source:\/\/ai_task\//, 'media-source://media_source/local/ai_task/');
const bitmapOf = async (hass: Hass, id: string): Promise<ImageBitmap> => {
  const url = await mediaUrl(id, hass); if (!url) throw new Error('picture not found');
  return createImageBitmap(await (await fetch(url)).blob());
};
const blobOf = (c: HTMLCanvasElement, type = 'image/png', q?: number): Promise<Blob> => new Promise((y, n) => c.toBlob((b) => (b ? y(b) : n(new Error('no picture'))), type, q));
const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; return [c, g]; };
type Call = (d: string, s: string, data: object, target: undefined, notify: boolean, ret: boolean) => Promise<{ response?: unknown }>;
const ask = async <T>(hass: Hass, service: string, data: object): Promise<T> => {
  const r = await (hass.callService as unknown as Call).call(hass, 'ai_task', service, data, undefined, false, true);
  return ((r as { response?: T })?.response ?? r) as T;
};

/** Only the face, on a plain card: nothing of a brother beside him for the check to look at. */
const faceCard = async (src: CanvasImageSource, w: number, h: number, b: Box): Promise<Blob> => {
  let [x0, y0, x1, y1] = b; const pw = (x1 - x0) * 0.06, ph = (y1 - y0) * 0.06;
  x0 = Math.max(0, x0 - pw); y0 = Math.max(0, y0 - ph); x1 = Math.min(w, x1 + pw); y1 = Math.min(h, y1 + ph);
  const S = 768, cw = x1 - x0, ch = y1 - y0, k = S * 0.92 / Math.max(cw, ch);
  const [c, g] = canvas(S, S); g.fillStyle = '#efe9df'; g.fillRect(0, 0, S, S);
  g.drawImage(src, x0, y0, cw, ch, (S - cw * k) / 2, (S - ch * k) / 2, cw * k, ch * k);
  return blobOf(c);
};
/** The square round a face that the repaint works on: the face large in it, with enough round it to fit back in. */
export const windowOf = (b: Box, w: number, h: number, pad = 0.45): [number, number, number] => {
  const [x0, y0, x1, y1] = b, s = Math.min(w, h, Math.max(x1 - x0, y1 - y0) * (1 + 2 * pad)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return [Math.max(0, Math.min(w - s, cx - s / 2)), Math.max(0, Math.min(h - s, cy - s / 2)), s];
};

interface Kid { name: string; sheet: string; about: string }
const kidsOf = (c: FamilyHubConfig): Kid[] => (c.kids ?? []).filter((k: KidConfig) => !!k.sheet).map((k) => ({ name: k.name, sheet: k.sheet as string, about: k.about ?? '' }));

export interface CheckDone { result: 'kept' | 'dropped' | 'later' | 'hidden'; lk?: Record<string, number>; repaired: number; file?: string }

/**
 * Check one waiting picture, repair what needs it, and keep it (as a 1920 x 1080 JPEG in local media, its record renamed to it)
 * or drop it (its record and its file gone). 'later' when an AI could not answer: it is tried again, and hidden after three.
 */
export const checkArt = async (hass: Hass, c: FamilyHubConfig, it: ArtItem, tag = 'x'): Promise<CheckDone> => {
  const list = artListOf(c), a = artOf(c), kids = kidsOf(c);
  const ai = painter(hass, a.painter), judge = judgeOf(hass, a.judge), locator = a.locator && hass.states[a.locator] ? a.locator : ai;
  const update = (m: Partial<ArtItem>, extra: Record<string, unknown> = {}): Promise<unknown> => hass.callService('todo', 'update_item', { item: it.uid, description: meta({ ...it, ...m }), ...extra }, { entity_id: list });
  const cast = kids.filter((k) => it.who.includes(k.name));
  const temps: string[] = [], made: string[] = [];
  let repaired = 0;
  const done = async (r: CheckDone): Promise<CheckDone> => { for (const t of temps) void dropMedia(hass, t); for (const m of made) void dropMedia(hass, m); return r; };
  // nothing to check against: keep it as the nightly would have before the check
  if (!judge || !ai || !cast.length) { await update({ chk: undefined }); return done({ result: 'kept', repaired }); }
  await update({ chk: `busy@${Date.now()}` });
  const later = async (): Promise<CheckDone> => {
    const tries = (it.tries ?? 0) + 1;
    if (tries >= 3) { await update({ chk: undefined, tries }, { status: 'completed' }); return done({ result: 'hidden', repaired }); }
    await update({ chk: 'wait', tries }); return done({ result: 'later', repaired });
  };
  try {
    const pic = await bitmapOf(hass, it.file), W = pic.width, H = pic.height;
    const [work, wg] = canvas(W, H); wg.drawImage(pic, 0, 0); pic.close?.();
    // 1. where each boy's head is
    const structure: Record<string, unknown> = {};
    for (const k of cast) for (const s of ['left', 'top', 'right', 'bottom']) structure[`${k.name.toLowerCase()}_${s}`] = { description: `${k.name}'s head: its ${s} edge as a percentage (0 to 100) of the picture's ${s === 'left' || s === 'right' ? 'width, from the left' : 'height, from the top'}. The box holds his face and all his hair, from the top of his hair to his chin and from ear to ear.`, required: true, selector: { number: { min: 0, max: 100, step: 0.1 } } };
    const ages = kids.map((k) => `${k.name}: ${k.about.split('.')[0]}`).join('; ');
    const found = await ask<{ data?: Record<string, unknown> }>(hass, 'generate_data', {
      entity_id: locator, task_name: 'Family Hub find the faces', structure,
      instructions: `The attached picture is a storybook painting with ${cast.length === 1 ? 'one boy' : `${cast.length} boys`} in it: ${cast.map((k) => k.name).join(', ')}. Tell them apart by age and look (${ages}). Give each boy's head as a box in percentages of the picture.`,
      attachments: [{ media_content_id: it.file, media_content_type: /\.png$/i.test(it.file) ? 'image/png' : 'image/jpeg' }]
    });
    const boxes = boxesFrom(found?.data, cast.map((k) => k.name), W, H);
    if (!boxes) return await later();
    // 2. who is each face? (all the portraits side by side, only that face to look at)
    const whoIs = async (k: Kid): Promise<Named> => {
      const name = `fhchk-${tag}-${k.name.toLowerCase()}-${temps.length}.png`;
      if (!await keepMedia(hass, name, await faceCard(work, W, H, boxes[k.name]))) throw new Error('could not save the face');
      temps.push(name);
      const ref = kids.map((x, i) => `picture ${i + 1} is ${x.name} (${x.about.split('.')[0].replace(/^He is /, 'aged ')})`).join(', ');
      const questions: Record<string, unknown> = {};
      kids.forEach((x, i) => { questions[x.name.toLowerCase()] = { type: 'noul', instructions: `Pictures 1 to ${kids.length} are portraits of brothers: ${ref}. Picture ${kids.length + 1} is a boy's face from a new storybook painting of them, in a slightly different style, angle and expression. How likely is it that the face in picture ${kids.length + 1} is ${x.name} (picture ${i + 1}), judging by face shape, eyes and eye colour, eyebrows, nose, ears, mouth and teeth, skin and freckles, hair colour and cut, and apparent age?` }; });
      const ev = await ask<{ answers?: Record<string, { noul?: number }> }>(hass, 'evaluate', { entity_id: judge, task_name: 'Family Hub who is it', questions, attachments: [...kids.map((x) => ({ media_content_id: `media-source://media_source/local/${x.sheet}`, media_content_type: /\.png$/i.test(x.sheet) ? 'image/png' : 'image/jpeg' })), { media_content_id: `media-source://media_source/local/${name}`, media_content_type: 'image/png' }] });
      const p = (n: string): number => Number(ev?.answers?.[n.toLowerCase()]?.noul ?? NaN);
      if (!ev?.answers) throw new Error('no answer');
      return named(p(k.name), kids.filter((x) => x.name !== k.name).map((x) => p(x.name)));
    };
    const lk: Record<string, number> = {};
    for (const k of cast) {
      let best = await whoIs(k);
      // 3. a face that is not surely him: repaint only the square round it, and keep whichever face was named most surely
      for (let r = 0; r < REPAIRS && !best.ok; r++) {
        const [sx, sy, s] = windowOf(boxes[k.name], W, H);
        const [win, gw] = canvas(1024, 1024); gw.drawImage(work, sx, sy, s, s, 0, 0, 1024, 1024);
        const wname = `fhchk-${tag}-${k.name.toLowerCase()}-win${r}.png`;
        if (!await keepMedia(hass, wname, await blobOf(win))) throw new Error('could not save the window');
        temps.push(wname);
        const fx = await ask<{ media_source_id?: string }>(hass, 'generate_image', {
          entity_id: ai, task_name: `Family Hub face ${it.d} ${tag} ${k.name}`,
          instructions: [`Picture 1 is a close-up from a storybook painting: the boy in the middle of it is ${k.name}. Picture 2 is his portrait.`,
            `Repaint ${k.name}'s face and hair in picture 1 so that they match picture 2 exactly: the same face shape, eyes and eye colour, eyebrows, nose, ears, mouth and teeth, skin, freckles and marks, hair colour and cut, and his age. ${k.about}`,
            'Keep his happy expression, his head at exactly the same size, angle and place, and keep everything else in picture 1 exactly as it is, in the same clean storybook illustration style and colours. Return the whole square picture at the same size.'].join('\n'),
          attachments: [{ media_content_id: `media-source://media_source/local/${wname}`, media_content_type: 'image/png' }, { media_content_id: `media-source://media_source/local/${k.sheet}`, media_content_type: /\.png$/i.test(k.sheet) ? 'image/png' : 'image/jpeg' }]
        });
        if (!fx?.media_source_id) continue;
        repaired++; made.push(localOf(fx.media_source_id));
        const fixed = await bitmapOf(hass, fx.media_source_id);
        // laid back through a soft oval round the head only: his neck, his brothers and the scene stay as they were
        const keep = canvas(W, H); keep[1].drawImage(work, 0, 0);
        const [lay, gl] = canvas(W, H); gl.drawImage(fixed, 0, 0, fixed.width, fixed.height, sx, sy, s, s); fixed.close?.();
        const [x0, y0, x1, y1] = boxes[k.name], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) * 0.62, ry = (y1 - y0) * 0.6;
        const [mask, gm] = canvas(W, H); gm.translate(cx, cy); gm.scale(1, ry / rx);
        const grad = gm.createRadialGradient(0, 0, rx * 0.78, 0, 0, rx); grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
        gm.fillStyle = grad; gm.beginPath(); gm.arc(0, 0, rx, 0, Math.PI * 2); gm.fill();
        gl.globalCompositeOperation = 'destination-in'; gl.drawImage(mask, 0, 0);
        wg.drawImage(lay, 0, 0);
        const now = await whoIs(k);
        if (now.ok || now.p - now.best > best.p - best.best) best = now;
        else { wg.clearRect(0, 0, W, H); wg.drawImage(keep[0], 0, 0); }
      }
      lk[k.name] = Math.round(best.p * 100) / 100;
      if (!best.ok) {
        // 4. still not surely him: the picture is not kept
        await hass.callService('todo', 'remove_item', { item: it.uid }, { entity_id: list });
        void dropMedia(hass, localOf(it.file));
        return done({ result: 'dropped', lk, repaired });
      }
    }
    // 5. kept: cut to the screen with every head inside, saved as a JPEG, the record pointed at it
    const keepH = Math.round(W * 9 / 16) <= H ? Math.round(W * 9 / 16) : H, keepW = keepH === H ? Math.round(H * 16 / 9) : W;
    const sy = Math.round((H - keepH) * trimFor(Object.values(boxes), H, keepH)), sx = Math.round((W - keepW) / 2);
    const [out, go] = canvas(1920, 1080); go.drawImage(work, sx, sy, keepW, keepH, 0, 0, 1920, 1080);
    let hsh = 0x811c9dc5; for (let i = 0; i < it.file.length; i++) hsh = Math.imul(hsh ^ it.file.charCodeAt(i), 0x01000193);
    const file = `fhart-${it.d.replace(/-/g, '')}-${(hsh >>> 0).toString(36)}.jpg`;
    if (!await keepMedia(hass, file, await blobOf(out, 'image/jpeg', 0.92))) return await later();
    await hass.callService('todo', 'update_item', { item: it.uid, rename: file, description: meta({ ...it, chk: undefined, tries: undefined, lk }) }, { entity_id: list });
    void dropMedia(hass, localOf(it.file));
    return done({ result: 'kept', lk, repaired, file });
  } catch {
    return later();
  }
};

let checking = false;
/** Check every waiting picture, one at a time, then say how the night went on the record's "_status" line. Admin screens only. */
export const checkWaiting = async (hass: Hass | undefined, c: FamilyHubConfig, items: ArtItem[]): Promise<number> => {
  if (!hass?.user?.is_admin || checking) return 0;
  const todo = items.filter((i) => waiting(i)); if (!todo.length) return 0;
  checking = true; let n = 0;
  const tally = { kept: 0, dropped: 0, repaired: 0, later: 0 };
  try {
    for (const it of todo.slice(0, 6)) {
      const r = await checkArt(hass, c, it, (n + 1).toString(36) + Date.now().toString(36).slice(-3)); n++;
      tally.repaired += r.repaired;
      if (r.result === 'kept') tally.kept++; else if (r.result === 'dropped') tally.dropped++; else tally.later++;
    }
    const list = artListOf(c), day = todo[0].d;
    const note = tally.dropped ? `${tally.kept} kept on the screen's check; ${tally.dropped} did not look enough like the boys${tally.repaired ? ` (faces repainted ${tally.repaired} times)` : ''}.` : tally.later ? 'Some pictures could not be checked yet; the screen will try again.' : '';
    await hass.callService('todo', 'update_item', { item: '_status', description: JSON.stringify({ d: day, made: tally.kept, faced: tally.repaired, dropped: tally.dropped, checked: true, note }) }, { entity_id: list }).catch(() => undefined);
  } finally { checking = false; }
  return n;
};
