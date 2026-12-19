// Music's Up next tab (0.38.51): what plays in a room now and what comes after it, from the playlist the room was started from.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4832] node scripts/tests/upnext.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4832);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, { time = '16:20', w = 1920, h = 1080 } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU' }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(400); return page; };
const card = (page, f) => page.evaluate(`(${f})(document.querySelector('family-hub-card'))`);
const up = (page) => page.locator('family-hub-card .artm:not([data-closing])').count();
const ahead = async (page, t) => { await page.clock.fastForward(t); await page.waitForTimeout(1250); };
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re);
const shut = (page) => page.context().close();

const M = (page, f) => page.evaluate(`(${f})(document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music'))`);
/** the kitchen playing the second song of a playlist the card started (the source is noted as the card's own play() would) */
const playing = async (page, { shuffle = false } = {}) => {
  await page.evaluate(([sh]) => { window.__qIndex = 1; window.__shuffle = sh; const c = document.querySelector('family-hub-card'), k = c.hass.states['media_player.kitchen'];
    c.shadowRoot.querySelector('fh-music')._start({ name: 'Sample playlist', uri: 'library://playlist/209', type: 'playlist' }, 'play', false, k); }, [shuffle]);
  await page.waitForTimeout(200);
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'), k = c.hass.states['media_player.kitchen']; k.attributes = { ...k.attributes, media_title: 'Fruit Salad', media_artist: 'The Wiggles', media_content_id: 'x://fruit' }; k.state = 'playing'; c.hass = { ...c.hass }; const m = c.shadowRoot.querySelector('fh-music'); m._focus = 'media_player.kitchen'; m._tab = 'next'; });
  await page.waitForTimeout(900); };

// 1. (0.38.51) the tab is there in every look, between Rooms and Shelves
for (const look of ['glass', 'fridge', 'orbit', 'obsidian', 'sports']) {
  const page = await open(`look=${look}&page=music`);
  const tabs = await page.locator('fh-music .tabs [role=tab]').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')));
  ok(`0.38.51 ${look}: in the wide one-row header the tabs keep their words (no seventh tab)`, !tabs.includes('Up next') && tabs.length === 5, tabs);
  // the way in there: the player's own "Up next" line
  await M(page, (m) => { m._coach = false; m._peek = true; }); await page.waitForTimeout(400);
  const line = page.locator('fh-music button.upnext');
  ok(`0.38.51 ${look}: the full player's Up next line is a button`, await line.count() >= 1);
  await line.first().click(); await page.waitForTimeout(400);
  ok(`0.38.51 ${look}: it opens Up next`, await M(page, (m) => m._tab === 'next'));
  await shut(page); }

// 1b. where the tabs have their own row (an upright screen), Up next is a tab, second in the row
{ const page = await open('page=music', { w: 1024, h: 1366 });
  const tabs = await page.locator('fh-music .tabs [role=tab]').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')));
  ok('0.38.51 upright: an Up next tab, second in the row', tabs[1] === 'Up next', tabs); await shut(page); }

// 2. a playlist started from the card is remembered for its room; a single song forgets it
{ const page = await open('page=music'); await playing(page);
  ok('0.38.51: playing a playlist notes it as the room\'s source', await page.evaluate(() => JSON.parse(localStorage.getItem('fh-music-src') ?? '{}')['media_player.kitchen']?.uri) === 'library://playlist/209');
  // 3. Up next lists the playlist after the song playing, the queue's next first
  const rows = await page.locator('fh-music .uprow b').allTextContents();
  ok('0.38.51: Up next: the queue\'s next song, then the rest of the playlist in order after the one playing', rows[0] === 'Keepy Uppy' && rows.slice(1, 4).join('|') === 'Laps Around the Sun|Nakamarra|Riptide' && !rows.includes('Fruit Salad'), rows);
  ok('0.38.51: the song playing is shown large with where it is in the queue', /Fruit Salad/.test(await page.locator('fh-music .upnow').textContent()) && /song 2 of 5/.test(await page.locator('fh-music .upnow').textContent()));
  // 4. a tap plays it next
  await page.evaluate(() => { window.__calls = []; }); await page.locator('fh-music .uprow', { hasText: 'Riptide' }).click(); await page.waitForTimeout(200);
  const c = await page.evaluate(() => (window.__calls ?? []).filter((x) => /play_media/.test(x)));
  ok('0.38.51: a tap on a song plays it next', c.length === 1 && /"enqueue":"next"/.test(c[0]) && /apple_music:\/\/track\/104/.test(c[0]), c);
  ok('0.38.51: and says so', /Riptide plays next/.test(await page.locator('family-hub-card').evaluate((el) => el.shadowRoot.querySelector('fh-music').shadowRoot.textContent)));
  // Skip and Shuffle work the room
  await page.evaluate(() => { window.__calls = []; }); await page.getByRole('button', { name: 'Skip to the next song' }).click(); await page.getByRole('button', { name: 'Shuffle', exact: true }).click(); await page.waitForTimeout(200);
  const k = await page.evaluate(() => (window.__calls ?? []).join(' || '));
  ok('0.38.51: Skip and Shuffle', /media_next_track media_player.kitchen/.test(k) && /shuffle_set media_player\.kitchen .*"shuffle":true/.test(k), k);
  // a single song played after forgets the playlist
  await M(page, (m) => m._start({ name: 'One song', uri: 'apple_music://track/9', type: 'track' }, 'play', false, m.hass.states['media_player.kitchen']));
  ok('0.38.51: a single song played forgets the room\'s playlist', await page.evaluate(() => !JSON.parse(localStorage.getItem('fh-music-src') ?? '{}')['media_player.kitchen']));
  await shut(page); }

// 5. shuffled: the order is a surprise, so the whole playlist is listed with the song playing marked
{ const page = await open('look=fridge&page=music'); await playing(page, { shuffle: true });
  const t = await page.locator('fh-music .uplater').textContent();
  ok('0.38.51: shuffled: says the order is a surprise, lists the playlist and marks the song playing', /shuffle is on/i.test(t) && /In this playlist/i.test(t) && /Playing now: Fruit Salad/.test(t), t.slice(0, 160));
  await shut(page); }

// 6. nothing playing: says so, with where to start
{ const page = await open('page=music');
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'); for (const [id, x] of Object.entries(c.hass.states)) if (id.startsWith('media_player.')) x.state = 'idle'; c.hass = { ...c.hass }; const m = c.shadowRoot.querySelector('fh-music'); m._focus = 'media_player.kitchen'; m._tab = 'next'; });
  await page.waitForTimeout(500);
  ok('0.38.51: nothing playing: Up next says so and where to start', /Nothing is playing in Kitchen/.test(await page.locator('fh-music .upempty').textContent()));
  await shut(page); }

// 7. fits: nothing runs off the panel at the wall, the iPad and 1280 x 800
for (const [w, h, look] of [[1920, 1080, 'glass'], [1280, 800, 'glass'], [1180, 820, 'obsidian'], [1366, 768, 'sports']]) {
  const page = await open(`look=${look}&page=music`, { w, h }); await playing(page);
  const out = await M(page, (m) => { const p = m.shadowRoot.querySelector('.panel').getBoundingClientRect(); return [...m.shadowRoot.querySelectorAll('.upnow .pill, .upbig, .upt, .tabs [role=tab]')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > p.right + 1 || r.bottom > p.bottom + 1 || r.left < p.left - 1; }).map((e) => e.className || e.textContent.trim()); });
  ok(`0.38.51 ${look} ${w} x ${h}: the song playing, its buttons and the tabs sit inside the panel`, !out.length, out);
  await shut(page); }

// ---- batch 45 (R-083): Up next asks Music Assistant for a queue only where there is one: its own player, playing or paused, with an active queue named ----
{ const asked = (page) => page.evaluate(() => (window.__queueAsked ?? []).filter((e) => e === 'media_player.kitchen').length);
  // a new song begins in the room in focus: the moment the card reads its queue again
  const newSong = async (page) => { await page.evaluate(() => { window.__queueAsked = []; const c = document.querySelector('family-hub-card'), k = c.hass.states['media_player.kitchen']; k.attributes = { ...k.attributes, media_title: 'Another song', media_content_id: 'x://another' }; k.state = 'playing'; c.hass = { ...c.hass }; }); await page.waitForTimeout(600); };
  const room = (page) => M(page, (m) => ({ room: m._cur?.entity_id, state: m._cur?.state, queue: m._cur?.attributes.active_queue }));
  for (const [qs, want, L] of [['page=music&noqueue=kitchen', 0, 'batch 45: the room in focus is playing with no queue of its own (active_queue empty, as a speaker on the TV\'s sound has it): a new song there asks for no queue'],
    ['page=music', 1, 'batch 45 (a guard): with its queue named, a new song there asks for the queue once']]) { let page;
    try { page = await open(qs); await M(page, (m) => { m._coach = false; m._focus = 'media_player.kitchen'; }); await page.waitForTimeout(600); await newSong(page);
      const r = await room(page), n = await asked(page);
      ok(L, r.room === 'media_player.kitchen' && r.state === 'playing' && (want ? r.queue === 'q_kitchen' : r.queue === '') && n === want, { ...r, asked: n });
    } catch (e) { ok(L, false, String(e?.message ?? e).split('\n')[0].slice(0, 140)); } finally { await page?.context().close(); } }
  const P = 'batch 45: a paused room with a queue is still asked; an idle one is not'; let page;
  try { page = await open('page=music'); await M(page, (m) => { m._coach = false; m._focus = 'media_player.charlies_homepod'; }); await page.waitForTimeout(600);
    const paused = await page.evaluate(() => (window.__queueAsked ?? []).filter((e) => e === 'media_player.charlies_homepod').length);
    await page.evaluate(() => { window.__queueAsked = []; }); await M(page, (m) => { m._focus = 'media_player.office'; }); await page.waitForTimeout(600);
    const idle = await page.evaluate(() => (window.__queueAsked ?? []).filter((e) => e === 'media_player.office').length);
    ok(P, paused === 1 && idle === 0, { paused, idle });
  } catch (e) { ok(P, false, String(e?.message ?? e).split('\n')[0].slice(0, 140)); } finally { await page?.context().close(); }
}
// ---- end batch 45 ----

console.log(`\nerrors: ${errs.length ? errs.join(' | ') : 'none'}`);
console.log(`\n${pass} passed${fails.length ? `, ${fails.length} FAILED` : ''}`);
await browser.close(); srv.close(); process.exit(fails.length ? 1 : 0);
