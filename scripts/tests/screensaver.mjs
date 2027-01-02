// The screensaver's working part (F1): it starts after three untouched minutes on every page and in every look; each thing that
// must hold it back does, and lets go; only a touch, a key or presence counts as someone being there; Night starts it at once, and
// night shows the same pictures, dimmer; a picture never zooms; the screen's brightness follows the sun and the room, slowly.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4806] node scripts/tests/screensaver.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4806);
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

// 1. three minutes, every page, every look
{ const late = [], early = [];
  for (const look of ['glass', 'fridge', 'orbit', 'sports']) for (const [pg, time] of [['planner'], ['kid&kid=0'], ['kid&kid=2'], ['groceries'], ['doodle'], ['music'], ['weather'], ['home'], ['morning', '08:50']]) { /* the morning page after the morning window (since 0.38.26 the board stays in sight before then, since 0.38.30 to the window's end: below) */
    const page = await open(`look=${look}&page=${pg}&idle=3&artn=3`, { time: time ?? '16:20' });
    await ahead(page, '02:40'); if (await up(page)) early.push(`${look}/${pg}`);
    await ahead(page, '00:30'); if (!await up(page)) late.push(`${look}/${pg}`);
    await shut(page); }
  { const page = await open('look=glass&page=morning&idle=3&artn=3', { time: '07:10' }); await ahead(page, '03:30'); const u = await up(page); await shut(page);
    ok('0.38.26: on a school morning before the last child leaves, the morning board stays in sight (no screensaver at three minutes)', !u); }
  { const page = await open('look=glass&page=morning&idle=3&artn=3', { time: '08:00' }); await ahead(page, '03:30'); const u = await up(page); await shut(page);
    ok('0.38.30: after the last child has left but before the window ends (8:45 in the preview), still no screensaver', !u); }
  ok('not before three minutes, on any page in any look', !early.length, early);
  ok('up after three minutes on every page in every look (9 pages, 4 looks)', !late.length, late); }

// 2. what holds it back, and lets go
{ const page = await open('page=planner&idle=3&artn=3');
  await card(page, (c) => { c._sheet = 'more'; }); await ahead(page, '03:30');
  ok('an open sheet holds it', await up(page) === 0);
  await card(page, (c) => { c._sheet = ''; }); await ahead(page, '00:05');
  ok('and it comes up once the sheet has gone', await up(page) === 1); await shut(page); }
{ const page = await open('page=planner&idle=3&artn=3&timer=1'); await ahead(page, '03:30');
  ok('a running kitchen timer holds it', await card(page, (c) => c._timerLeft() !== null) ? await up(page) === 0 : true, await card(page, (c) => c._timerLeft())); await shut(page); }
{ const page = await open('page=music&idle=3&artn=3'); await page.mouse.click(960, 620); await ahead(page, '03:30');
  ok('Music, touched, with something playing: held', await up(page) === 0);
  await ahead(page, '07:00'); ok('and let go ten minutes after the last touch', await up(page) === 1); await shut(page); }
{ const page = await open('page=music&idle=3&artn=3');
  await card(page, (c) => { const st = {}; for (const [k, v] of Object.entries(c.hass.states)) st[k] = k.startsWith('media_player.') ? { ...v, state: 'idle' } : v; c.hass = { ...c.hass, states: st }; for (const x of c.shadowRoot.querySelectorAll('*')) if ('hass' in x) x.hass = c.hass; });
  await page.mouse.click(960, 620); await ahead(page, '03:30');
  ok('Music, touched, with nothing playing: three minutes as anywhere else', await up(page) === 1); await shut(page); }

// 3. who counts as being there
{ const page = await open('page=planner&idle=3&artn=3'); await ahead(page, '02:00');
  await page.mouse.move(300, 300); await page.mouse.move(900, 500, { steps: 8 }); await ahead(page, '01:10');
  ok('a mouse moving, or resting, is not a touch', await up(page) === 1);
  await page.mouse.move(700, 400, { steps: 5 }); await page.waitForTimeout(200);
  ok('and moving it does not wake the panel', await up(page) === 1);
  await page.keyboard.press('Shift'); await page.waitForTimeout(200);
  ok('a key wakes it', await up(page) === 0); await shut(page); }
{ const page = await open('page=planner&idle=3&artn=3'); await ahead(page, '02:00'); await page.keyboard.press('Shift'); await ahead(page, '01:30');
  ok('a key is a touch: the three minutes start again', await up(page) === 0);
  await ahead(page, '01:40'); ok('and run out again', await up(page) === 1); await shut(page); }

// 4. Night: one thing, the screensaver
{ const page = await open('page=planner&idle=3&artn=3');
  await page.locator('family-hub-card header .right button', { hasText: 'More' }).click(); await page.waitForTimeout(450);
  await page.locator('family-hub-card .sheet[data-sheet="more"] [data-act="night"]').click(); await page.waitForTimeout(900);
  ok('Night (in More) starts the screensaver at once', await up(page) === 1);
  // (0.39.4, the owner, 24 Dec: "ensure that pressing 'More / Night' doesn't dim the screen in the day time when it displays artwork")
  ok('by day the pictures are not dimmed: it is the day artwork', await page.locator('family-hub-card .artm:not([data-night])').count() === 1 && !/sepia/.test(await page.locator('family-hub-card .artm img.aimg').last().evaluate((e) => getComputedStyle(e).filter)) && await card(page, (c) => c._nightManual === true && !c._isNight()));
  ok('with pictures, not a black screen', await page.locator('family-hub-card .artm img.aimg').count() >= 1);
  { const dark = await open('page=planner&idle=3&artn=3&sun=below'); await dark.locator('family-hub-card header .right button', { hasText: 'More' }).click(); await dark.waitForTimeout(450); const sub = (await dark.locator('family-hub-card .sheet[data-sheet="more"] [data-act="night"]').innerText()).replace(/\s+/g, ' ');
    await dark.locator('family-hub-card .sheet[data-sheet="more"] [data-act="night"]').click(); await dark.waitForTimeout(900);
    ok('after dark Night is the night level: the pictures dimmer and warmer, and the button says so', await dark.locator('family-hub-card .artm[data-night]').count() === 1 && /brightness\(0\.\d+\).*sepia/.test(await dark.locator('family-hub-card .artm img.aimg').last().evaluate((e) => getComputedStyle(e).filter)) && /Dim the screen now/.test(sub), sub); await shut(dark); }
  ok('there is no separate night screen', await page.locator('family-hub-card .night').count() === 0 && await card(page, (c) => typeof c._night === 'undefined' && !('_awakeUntil' in c)));
  await ahead(page, '00:20'); ok('it stays up', await up(page) === 1);
  await page.mouse.click(960, 500); await page.waitForTimeout(1300);
  ok('a touch wakes it', await up(page) === 0);
  ok('and Night is over until asked for again', await card(page, (c) => c._nightManual) === false);
  ok('by day it then comes back as the day artwork', (await ahead(page, '03:10'), await page.locator('family-hub-card .artm:not([data-night])').count()) === 1); await shut(page); }
{ const page = await open('page=planner&idle=3&artn=3', { time: '22:30' });
  await card(page, (c) => c.setConfig({ ...c._config, night: { start: '21:30', end: '06:00' } })); await page.waitForTimeout(300);
  ok('in the night window the panel is still the panel', await up(page) === 0 && await page.locator('family-hub-card .planner').count() === 1);
  await ahead(page, '02:40'); ok('it waits three minutes as by day', await up(page) === 0);
  await ahead(page, '00:30'); ok('then the screensaver, at its night level', await page.locator('family-hub-card .artm[data-night]:not([data-closing])').count() === 1); await shut(page); }
{ const page = await open('page=planner&idle=0&artn=3', { time: '22:30' }); await ahead(page, '03:10');
  ok('with the screensaver switched off, night still brings it up after three minutes', await page.locator('family-hub-card .artm[data-night]').count() === 1); await shut(page); }
{ const page = await open('page=planner&idle=0&artn=3'); await ahead(page, '06:00');
  ok('with the screensaver switched off, the day stays as it was', await up(page) === 0); await shut(page); }
{ const page = await open('page=planner&night=1&artn=0&idle=3', { time: '22:30' }); await page.waitForTimeout(700);
  ok('night with no pictures: the clock on black', await page.locator('family-hub-card .artm[data-night][data-bare]').count() === 1); await shut(page); }

// 5. a picture is still
{ const page = await open('page=planner&idle=1&artn=3'); await ahead(page, '01:10'); await page.waitForTimeout(600);
  const a = await page.locator('family-hub-card .artm img.aimg').last().evaluate((e) => { const cs = getComputedStyle(e); return { names: cs.animationName, pos: cs.objectPosition, fit: cs.objectFit }; });
  ok('no zoom or pan: the only movement is the fade', a.names === 'afade', a.names);
  ok('cropping keeps the top of the picture, where the heads are', a.fit === 'cover' && /^50% 30%/.test(a.pos), a.pos); await shut(page); }

// 5b. (backlog 147, seen on the Planar 28 Nov) the mat's caption is read from across the kitchen: larger on a landscape wall screen than on a tablet,
//     and all of it on the screen by day and by night
for (const [w, h, wall] of [[1920, 1080, true], [1180, 820, false]]) for (const time of ['16:20', '22:40']) {
  const page = await open('page=planner&idle=1&artn=3&frame=mat', { time, w, h }); await ahead(page, '01:10'); await page.waitForTimeout(600);
  const r = await page.locator('family-hub-card .artm .acap').last().evaluate((e) => { const px = (s) => parseFloat(getComputedStyle(e.querySelector(s)).fontSize);
    const b = Math.max(...[...e.querySelectorAll('.atime, .adate, .ainfo')].map((x) => x.getBoundingClientRect().bottom)); return { big: px('.atime .big'), date: px('.adate'), info: px('.ainfo'), bottom: Math.round(b), vh: innerHeight }; });
  ok(`${w}×${h} at ${time}: the caption ${wall ? 'is a step larger (clock 64, date and line 26)' : 'keeps its size (44, 20, 17)'}`, wall ? r.big === 64 && r.date === 26 && r.info === 26 : r.big === 44 && r.date === 20 && r.info === 17, r);
  ok(`${w}×${h} at ${time}: all of it is on the screen, clear of the bottom edge`, r.bottom <= r.vh - 8, r);
  await shut(page);
}

// 6. the brightness target
{ const page = await open('page=planner&idle=1&artn=2&backlight=1');
  const b = (i) => page.evaluate((i) => customElements.get('family-hub-card').bright(i), i);
  ok('no sun and no room reading: full, as before', await b({}) === 100);
  ok('the floor from six degrees below the horizon', await b({ elevation: -6 }) === 30 && await b({ elevation: -40 }) === 30, await b({ elevation: -6 }));
  ok('the ceiling from thirty degrees up', await b({ elevation: 30 }) === 100 && await b({ elevation: 70 }) === 100);
  { const lo = await b({ elevation: 5 }), hi = await b({ elevation: 20 }); ok('rising with the sun between', lo > 30 && hi > lo && hi < 100, [lo, hi]); }
  { const mid = await b({ elevation: 12 }), dark = await b({ elevation: 12, lux: 1 }), bright = await b({ elevation: 12, lux: 900 }); ok('a dark room lowers it and a bright room raises it, by no more than twenty', dark < mid && bright > mid && mid - dark <= 20 && bright - mid <= 20, [dark, mid, bright]); }
  ok('never below the floor or above the ceiling', await b({ elevation: -20, lux: 0 }) === 30 && await b({ elevation: 60, lux: 5000 }) === 100 && await b({ elevation: 60, floor: 20, ceiling: 80 }) === 80 && await b({ elevation: -30, floor: 20, ceiling: 80 }) === 20);
  ok('a room reading alone will do', (await b({ lux: 1 })) < (await b({ lux: 500 })));
  // on the card: the first reading as it is, then slowly; the artwork and night at once
  const sun = (e) => card(page, `(c) => { c.hass = { ...c.hass, states: { ...c.hass.states, 'sun.sun': { entity_id: 'sun.sun', state: ${e} > 0 ? 'above_horizon' : 'below_horizon', attributes: { elevation: ${e} } } } }; }`);
  const last = async () => { const all = await calls(page, 'light.turn_on light.panel_backlight'); return all.length ? Number(/"brightness_pct":(\d+)/.exec(all[all.length - 1])[1]) : null; };
  await sun(40); await page.keyboard.press('Shift'); await ahead(page, '00:03');
  const start = await last(); ok('in use under a high sun: full', start === 100, start);
  await sun(-10); await ahead(page, '00:30'); ok('the sun goes: nothing moves inside a minute', await last() === 100, await last());
  await page.keyboard.press('Shift'); await ahead(page, '00:35'); { const v = await last(); ok('after a minute, one small step', v !== null && v < 100 && 100 - v <= 6, v); }
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Shift'); await ahead(page, '00:55'); }
  { const v = await last(); ok('and on down, a step a minute, never a jump', v !== null && v < 94 && v >= 100 - 6 * 6, v); }
  const hub = await last(), n0 = (await calls(page, 'panel_backlight')).length; await page.keyboard.press('Shift'); await ahead(page, '00:20');
  ok('never more than one change in a minute', (await calls(page, 'panel_backlight')).length - n0 <= 1);
  await ahead(page, '01:10');
  { const v = await last(); ok('the artwork is a share of it (seven tenths), at once', await up(page) === 1 && v !== null && v <= Math.round(hub * 0.7) && v >= Math.round((hub - 18) * 0.7) - 1, [hub, v]); }
  await shut(page); }
{ const page = await open('page=planner&idle=1&artn=2&backlight=1', { time: '22:30' }); await ahead(page, '01:10');
  const all = await calls(page, 'light.turn_on light.panel_backlight'); ok('at night the artwork is at the lowest level', /"brightness_pct":12\b/.test(all[all.length - 1] ?? ''), all.slice(-1)); await shut(page); }
{ const page = await open('page=planner&idle=1&artn=2'); await ahead(page, '01:10'); ok('no brightness entity: nothing is called', (await calls(page, 'brightness_pct')).length === 0); await shut(page); }

// 11. (2 Dec, 0.38.48) back to the planner after 30 seconds untouched, not under the screensaver; Settings, Ask, a drawing keep three minutes
{ const page = await open('page=weather&home=30&idle=3&artn=3');
  // (0.38.49) nothing playing, or home would be the Music page: the preview's sample has the lounge playing
  await card(page, (c) => { for (const [id, x] of Object.entries(c.hass.states)) if (id.startsWith('media_player.') && x.state === 'playing') x.state = 'paused'; c._lastTouch = Date.now(); });
  await ahead(page, '00:20'); ok('0.38.48: still on Weather at 20 seconds', await card(page, (c) => c._page) === 'weather');
  await ahead(page, '00:12'); ok('0.38.48: back on the planner, the week, after 30 seconds untouched', await card(page, (c) => c._page + '/' + c._view) === 'planner/week', await card(page, (c) => c._page + '/' + c._view));
  await card(page, (c) => { c._page = 'home'; c._sheet = 'more'; c._lastTouch = Date.now(); }); await ahead(page, '00:32');
  ok('0.38.48: an open sheet is closed and the planner shown', await card(page, (c) => c._page + '/' + (c._sheet || '-')) === 'planner/-', await card(page, (c) => c._page + '/' + (c._sheet || '-')));
  await card(page, (c) => { c._page = 'groceries'; c._sheet = 'settings'; c._lastTouch = Date.now(); }); await ahead(page, '01:00');
  ok('0.38.48: Settings open (part-way through) keeps its page past 30 seconds', await card(page, (c) => c._page + '/' + c._sheet) === 'groceries/settings');
  await ahead(page, '02:05'); ok('0.38.48: and goes home after three minutes', await card(page, (c) => c._page + '/' + (c._sheet || '-')) === 'planner/-', await card(page, (c) => c._page + '/' + (c._sheet || '-')));
  await shut(page); }
{ const page = await open('page=weather&home=30&idle=1&artn=3');
  await card(page, (c) => { c._art.enter([]); c._lastTouch = Date.now() - 61_000; }); await ahead(page, '00:40');
  ok('0.38.48: with the screensaver up the page is left as it is', await up(page) === 1 && await card(page, (c) => c._page) === 'weather', [await up(page), await card(page, (c) => c._page)]);
  await shut(page); }
{ const page = await open('page=weather');
  await ahead(page, '05:00'); ok('0.38.48: idle_seconds 0 (the preview default) never goes home', await card(page, (c) => c._page) === 'weather'); await shut(page); }

// 11b. (3 Dec, 0.38.49) while music plays, home is the Music page; 30 seconds after the music stops, the planner. The TV's sound is not music
{ const page = await open('page=music&home=30');
  const set = (st, src) => page.evaluate(([st, src]) => { const c = document.querySelector('family-hub-card'); for (const [id, x] of Object.entries(c.hass.states)) if (id.startsWith('media_player.') && x.state === 'playing') x.state = 'paused'; const m = c.hass.states['media_player.lounge']; m.state = st; m.attributes = { ...m.attributes, source: src ?? '' }; }, [st, src]);
  await set('playing'); await card(page, (c) => { c._lastTouch = Date.now(); });
  await ahead(page, '02:00'); ok('0.38.49: Music stays past 30 seconds while music plays (2 minutes)', await card(page, (c) => c._page) === 'music', await card(page, (c) => c._page));
  await card(page, (c) => { c._page = 'weather'; c._lastTouch = Date.now(); }); await ahead(page, '00:33');
  ok('0.38.49: another page goes back to Music, not the planner, after 30 seconds while music plays', await card(page, (c) => c._page) === 'music', await card(page, (c) => c._page));
  await set('paused'); await ahead(page, '00:20'); ok('0.38.49: still on Music 20 seconds after the music stops', await card(page, (c) => c._page) === 'music');
  await ahead(page, '00:13'); ok('0.38.49: the planner 30 seconds after the music stops', await card(page, (c) => c._page) === 'planner', await card(page, (c) => c._page));
  await card(page, (c) => { c._page = 'weather'; c._lastTouch = Date.now(); }); await set('playing', 'TV'); await ahead(page, '00:33');
  ok('0.38.49: the TV playing through a speaker is not music: the planner', await card(page, (c) => c._page) === 'planner', await card(page, (c) => c._page));
  await shut(page); }
// 11b2. (4 Dec, 0.38.57) only the chosen speakers (`music_home`: the kitchen's and the lounge room's on the wall) bring the panel to Music, after 15 seconds;
//       a bedroom's sleep sounds leave it to the planner's own 30 seconds
{ const page = await open('page=weather&home=30');
  await card(page, (c) => { c._config = { ...c._config, music_home: ['media_player.kitchen', 'media_player.lounge_room_sonos'] }; });
  const only = (id) => page.evaluate((id) => { const c = document.querySelector('family-hub-card'); for (const [k, x] of Object.entries(c.hass.states)) if (k.startsWith('media_player.')) x.state = k === id ? 'playing' : 'paused'; for (const k of Object.keys(c.hass.states)) if (k === id) c.hass.states[k].attributes = { ...c.hass.states[k].attributes, source: '' }; }, id);
  await only('media_player.charlies_homepod'); await card(page, (c) => { c._lastTouch = Date.now(); }); await ahead(page, '00:33');
  ok('0.38.57: music in a bedroom does not bring the panel to Music: the planner after 30 seconds', await card(page, (c) => c._page) === 'planner', await card(page, (c) => c._page));
  await card(page, (c) => { c._page = 'weather'; c._lastTouch = Date.now(); }); await only('media_player.kitchen'); await ahead(page, '00:10');
  ok('0.38.57: with the kitchen playing, still on its page at 10 seconds', await card(page, (c) => c._page) === 'weather', await card(page, (c) => c._page));
  await ahead(page, '00:07');
  ok('0.38.57: and on the Music page after 15 seconds', await card(page, (c) => c._page) === 'music', await card(page, (c) => c._page));
  await card(page, (c) => { c._page = 'groceries'; c._lastTouch = Date.now(); }); await only('media_player.lounge_room_sonos'); await ahead(page, '00:17');
  ok('0.38.57: the lounge room’s Sonos does the same', await card(page, (c) => c._page) === 'music', await card(page, (c) => c._page));
  await card(page, (c) => { c._config = { ...c._config, music_home_seconds: 45 }; c._page = 'groceries'; c._lastTouch = Date.now(); }); await ahead(page, '00:33');
  ok('0.38.57: the wait can be set (45 s: not yet at 33 s)', await card(page, (c) => c._page) === 'groceries', await card(page, (c) => c._page));
  await shut(page); }
// the Settings card that chooses them
{ const page = await open('sheet=settings&pane=music&unlock=1');
  const S = page.locator('fh-settings');
  ok('0.38.57: Settings, Sound and music, has “Back to Music while it plays” with a chip per speaker', await S.locator('[data-musichome] .schips button').count() >= 2, await S.locator('[data-musichome] .schips button').count());
  await S.locator('[data-musichome] .schips button').first().click(); await page.waitForTimeout(200);
  ok('0.38.57: choosing one narrows it, and says so', /Music anywhere else/.test(await S.locator('[data-musichome] .shint').first().innerText()) && await S.evaluate((el) => (el._draft.music_home ?? []).length) === 1);
  await shut(page); }
// 11d. (batch 18, R-006) House info, the page made for a stranger, keeps three minutes, music or no music, and the page under it is not changed;
//      the Medicine sheet keeps the plain 30 seconds
const playOnly = (page, id) => page.evaluate((id) => { const c = document.querySelector('family-hub-card'); c._config = { ...c._config, music_home: ['media_player.kitchen'] };
  for (const [k, x] of Object.entries(c.hass.states)) if (k.startsWith('media_player.')) x.state = k === id ? 'playing' : 'paused'; if (id && c.hass.states[id]) c.hass.states[id].attributes = { ...c.hass.states[id].attributes, source: '' }; c.hass = { ...c.hass }; }, id);
const walk = async (page, ms) => { await page.clock.runFor(ms); await page.waitForTimeout(400); };
{ const page = await open('page=planner&home=30');
  await playOnly(page, 'media_player.kitchen'); await card(page, (c) => { c._sheet = 'sitter'; c._lastTouch = Date.now(); }); await walk(page, 36_000);
  const at36 = await card(page, (c) => c._page + '/' + (c._sheet || '-'));
  ok('batch 18: House info, left with the kitchen playing, is still open at 36 seconds', at36.endsWith('/sitter'), at36);
  ok('batch 18: and the page under it is unchanged (the planner)', at36.startsWith('planner/'), at36);
  await walk(page, 149_000);
  ok('batch 18: House info is closed at 3 minutes 5 seconds (guard)', await card(page, (c) => c._sheet) !== 'sitter', await card(page, (c) => c._page + '/' + (c._sheet || '-')));
  await card(page, (c) => { c._page = 'weather'; c._sheet = 'meds'; c._lastTouch = Date.now(); }); await walk(page, 36_000);
  ok('batch 18: the Medicine sheet is closed at 36 seconds (guard)', await card(page, (c) => c._sheet) !== 'meds', await card(page, (c) => c._page + '/' + (c._sheet || '-')));
  await shut(page); }
// 11e. (batch 18, N13) a page the panel changes to by itself while idle is drawn whole at once: no entrance for the idle pause to hold at opacity 0
// (the week's other days rest at half strength while idle, by design: "drawn" is the body at 1 and nothing held near 0 by an entrance)
const drawn = (page) => card(page, (c) => { const b = c.shadowRoot.querySelector('.fh > .body'); const els = [...b.querySelectorAll('.card, .col, section')].filter((x) => x.getClientRects().length);
  return { page: c._page, idle: c._idle, art: !!c._art.on, body: Number(getComputedStyle(b).opacity), low: Math.min(1, ...els.map((x) => Number(getComputedStyle(x).opacity))), n: els.length }; });
{ const page = await open('page=music&home=30');
  await playOnly(page, 'media_player.kitchen'); await card(page, (c) => { c._lastTouch = Date.now(); }); await walk(page, 80_000);
  await playOnly(page, ''); await walk(page, 31_000); const d = await drawn(page);
  ok('batch 18: the planner that comes back after the music stops is drawn whole while idle', d.page === 'planner' && d.body === 1 && d.low > 0.1 && d.idle === true, d);
  await shut(page); }
{ const page = await open('page=planner&home=30&timer=0', { time: '06:28' });
  await playOnly(page, ''); await card(page, (c) => { c._lastTouch = Date.now(); }); await walk(page, 160_000); const d = await drawn(page);
  ok('batch 18: the morning board, 40 seconds after its window opens on an untouched planner, is drawn whole while idle', d.page === 'morning' && d.body === 1 && d.low > 0.1 && d.idle === true, d);
  await shut(page); }
{ const page = await open('page=planner&home=30&art=1&artn=3&timer=0', { time: '06:28' });
  await playOnly(page, ''); await walk(page, 160_000); const d = await drawn(page);
  ok('batch 18: the same with the screensaver up when the window opens: the board is drawn whole', d.page === 'morning' && !d.art && d.body === 1 && d.low > 0.1, d);
  await shut(page); }
{ const page = await open('page=weather&home=30');
  await playOnly(page, ''); await card(page, (c) => { c._sheet = 'sitter'; c._lastTouch = Date.now(); }); await walk(page, 185_000); const d = await drawn(page);
  ok('batch 18: House info left three minutes: the page it returns to is drawn whole while idle', d.page === 'planner' && d.body === 1 && d.low > 0.1 && d.idle === true, d);
  await shut(page); }

// 11c. (3 Dec, 0.38.49) on a school morning the leaving clock is in the header of every page but the morning board, and a tap opens the board
{ const page = await open('page=planner', { time: '07:20' });
  const chip = () => page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot; const b = r.querySelector('.capsule [data-kind="leave"]'); return b ? b.textContent.replace(/\s+/g, ' ').trim() : ''; });
  const seen = {};
  for (const pg of ['planner', 'kid', 'groceries', 'doodle', 'music', 'weather', 'home', 'morning']) { await card(page, (c) => { c._sheet = ''; }); await page.evaluate((pg) => { const c = document.querySelector('family-hub-card'); if (pg === 'kid') c._openKid(c._config.kids[0].name); else c._page = pg; }, pg); await page.waitForTimeout(300); seen[pg] = await chip(); }
  // (batch 26, R-041) a child's own page counts to his own leaving time: the eldest's 7:50 (30 min), not the youngest's 7:30
  ok('0.38.49: the leaving clock on every page of a school morning (a child\'s page his own: batch 26)', ['planner', 'groceries', 'doodle', 'music', 'weather', 'home'].every((p) => /10 min/.test(seen[p]) && /leave/.test(seen[p])) && /30 min/.test(seen.kid) && /leave 7:50/.test(seen.kid), seen);
  ok('0.38.49: but not on the morning board, which has the big one', seen.morning === '', seen.morning);
  await card(page, (c) => { c._page = 'weather'; }); await page.waitForTimeout(300);
  ok('0.38.49: it draws the look\'s timer face', await page.evaluate(() => !!document.querySelector('family-hub-card').shadowRoot.querySelector('[data-kind="leave"] .lface svg')));
  await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('[data-kind="leave"]').click()); await page.waitForTimeout(300);
  ok('0.38.49: a tap opens the morning board', await card(page, (c) => c._page) === 'morning');
  await shut(page);
  const late = await open('page=weather', { time: '16:20' });
  ok('0.38.49: no leaving clock in the afternoon', await late.evaluate(() => !document.querySelector('family-hub-card').shadowRoot.querySelector('[data-kind="leave"]'))); await shut(late); }

// 12. (2 Dec, 0.38.48) the pictures come in a random order: every picture once a round, never the same twice running, a different order each time
{ const runs = [];
  for (let r = 0; r < 4; r++) {
    const page = await open('page=planner&idle=1&every=0.25&artn=6'); await ahead(page, '01:05');
    const seen = [];
    for (let i = 0; i < 12; i++) { const f = await card(page, (c) => c._art.cur?.file ?? ''); if (f && f !== seen[seen.length - 1]) seen.push(f); await ahead(page, '00:16'); }
    runs.push(seen); await shut(page); }
  const round = (s) => s.slice(0, 6);
  ok('0.38.48: each round shows every picture once before any comes again', runs.every((s) => s.length >= 6 && new Set(round(s)).size === 6), runs.map((s) => s.length));
  ok('0.38.48: never the same picture twice running', runs.every((s) => s.every((f, i) => i === 0 || f !== s[i - 1])));
  ok('0.38.48: the order differs from one time to the next (4 runs, not all alike)', new Set(runs.map((s) => round(s).join('|'))).size > 1, runs.map((s) => round(s).map((f) => f.slice(-6)).join(' ')));
  // after waking, it opens on a fresh picture, not the one it last showed
  const page = await open('page=planner&idle=1&every=10&artn=6'); await ahead(page, '01:05');
  const before = await card(page, (c) => c._art.cur?.file); await page.mouse.click(960, 540); await ahead(page, '00:03');
  await ahead(page, '01:05'); const after = await card(page, (c) => c._art.cur?.file);
  ok('0.38.48: woken and up again, it opens on another picture', !!before && !!after && before !== after && await up(page) === 1, [before?.slice(-12), after?.slice(-12)]);
  await shut(page); }

// ---- batch 21 (0.38.82): a drawing touched in the last three minutes holds the screensaver, then nothing ----
{ const step = async (name, f) => { try { await f(); } catch (e) { ok(name, false, String(e).slice(0, 200)); } };
  const draw = async (page) => { await page.clock.runFor(1500); await page.waitForTimeout(1000); // the page at rest first
    const r = await card(page, (c) => { const x = c.shadowRoot.querySelector('fh-doodle').shadowRoot.querySelector('canvas.paint').getBoundingClientRect(); return { x: x.x, y: x.y, w: x.width, h: x.height }; });
    await page.mouse.move(r.x + r.w * 0.2, r.y + r.h * 0.3); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(r.x + r.w * (0.2 + i * 0.04), r.y + r.h * 0.3); await page.mouse.up(); };
  const marks = (page) => card(page, (c) => { const d = c.shadowRoot.querySelector('fh-doodle'); return (d._gone ?? 0) + d._strokes.length; });
  const S1 = 'batch 21: with the screensaver set to one minute, a drawing touched in the last three minutes is not covered (not at 1:10, not at 2:50), then it comes, and the drawing is there after';
  await step(S1, async () => { const page = await open('page=doodle&idle=1&artn=3'); await draw(page);
    await ahead(page, '01:10'); const a = await up(page); await ahead(page, '01:40'); const b = await up(page); await ahead(page, '00:20'); const c = await up(page);
    await page.keyboard.press('Shift'); await page.waitForTimeout(600); const r = { at110: a, at250: b, at310: c, page: await card(page, (c) => c._page), n: await marks(page) };
    ok(S1, a === 0 && b === 0 && c === 1 && r.page === 'doodle' && r.n === 1, r); await shut(page); });
  const S2 = 'batch 21: at the usual three minutes a drawing holds nothing: not up at 2:50, up by 3:05, and the drawing is there after (guard)';
  await step(S2, async () => { const page = await open('page=doodle&idle=3&artn=3'); await draw(page);
    await ahead(page, '02:50'); const a = await up(page); await ahead(page, '00:15'); const b = await up(page);
    await page.keyboard.press('Shift'); await page.waitForTimeout(600); const r = { at250: a, at305: b, page: await card(page, (c) => c._page), n: await marks(page) };
    ok(S2, a === 0 && b === 1 && r.page === 'doodle' && r.n === 1, r); await shut(page); });
  const S3 = 'batch 21: More › Night on Doodle with a drawing just made: the screensaver comes and stays (a person asked for it), and the drawing is there after';
  await step(S3, async () => { const page = await open('page=doodle&idle=3&artn=3'); await draw(page);
    await card(page, (c) => { c._sheet = 'more'; }); await page.clock.runFor(800); await page.waitForTimeout(600);
    await page.locator('family-hub-card').getByRole('button', { name: /^Night/ }).first().click(); await ahead(page, '00:03'); const a = await up(page); await ahead(page, '00:10'); const b = await up(page);
    await page.keyboard.press('Shift'); await page.waitForTimeout(600); const r = { at3: a, at13: b, page: await card(page, (c) => c._page), n: await marks(page) };
    ok(S3, a === 1 && b === 1 && r.page === 'doodle' && r.n === 1, r); await shut(page); });
}
// ---- end batch 21 ----

// ---- batch 30b (R-055, N4): a running timer holds the screensaver; what the panel raises on an untouched panel is seen ----
{ const step = async (name, f) => { try { await f(); } catch (e) { ok(name, false, String(e).slice(0, 200)); } };
  const seed = (page, slug, mins, extra = {}) => page.evaluate(([s, m, x]) => localStorage.setItem(`fh-practice-${s}`, JSON.stringify({ uid: 'job-' + s, end: Date.now() + m * 60000, mins: m, ...x })), [slug, mins, extra]);
  // untouched for over a minute, and the card marked idle (its tick reads the time since the last touch; under load a jump can land
  // before it has looked): the set-up, not the line
  const rest = async (page) => { await ahead(page, '01:15'); await page.clock.runFor(16_000); await page.waitForFunction(() => document.querySelector('family-hub-card')._idle === true, null, { timeout: 5000 }).catch(() => {}); };
  const sr = (page, f) => page.evaluate(`(${f})(document.querySelector('family-hub-card').shadowRoot)`);
  const week = (page) => card(page, (c) => { const w = c.shadowRoot.querySelector('.week'); return w ? { rest: w.hasAttribute('data-rest'), cols: w.style.gridTemplateColumns } : null; });
  const S1 = 'batch 30b (fails on main): a practice timer running on a child\'s page, the panel left on the planner: no screensaver at 4 minutes; "Start with me" holds it too (screensaver set to one minute: not up at 1:30)';
  await step(S1, async () => {
    let page = await open('page=planner&idle=3&artn=3'); await seed(page, 'riley', 15); await ahead(page, '04:00'); const a = await up(page); await shut(page);
    page = await open('page=planner&idle=1&artn=3'); await seed(page, 'charlie', 2, { wedge: true }); await ahead(page, '01:30'); const b = await up(page); await ahead(page, '01:00'); const c = await up(page); await shut(page);
    ok(S1, a === 0 && b === 0 && c === 1, { practiceAt4: a, starterAt130: b, upAt230AfterItsEnd: c }); });
  const S2 = 'batch 30b, N4 (fails on main): a toast raised 75 s after the last touch is seen at once (opacity 1)';
  const S3 = 'batch 30b, N4 (a guard: true on main): the week keeps its rest mark and its columns before, during and after that toast';
  await step(S2, async () => { const page = await open('page=planner&timer=0'); await rest(page);
    const before = await week(page), idle = await card(page, (c) => c._idle);
    await card(page, (c) => c._say('A line for the test'));
    // the fade is 240 ms, but its frames come with the page's own clock: looked at for up to 2 s of real time (paused, it stays at 0)
    const opa = () => sr(page, (r) => { const t = r.querySelector('.toast'); return t ? Number(getComputedStyle(t).opacity) : -1; });
    let op = await opa(); const t0 = Date.now(); while (op !== 1 && Date.now() - t0 < 2000) { await page.waitForTimeout(100); op = await opa(); }
    const during = await week(page);
    await ahead(page, '00:10'); const after = await week(page), still = await card(page, (c) => c._idle);
    ok(S2, idle && op === 1, { idle, opacity: op });
    ok(S3, idle && still && before?.rest && during?.rest && after?.rest && before.cols === during.cols && during.cols === after.cols, { before, during, after, idleAfter: still }); await shut(page); });
  const S4 = 'batch 30b, N4 (a guard: true on main): with the screensaver at three minutes, a toast raised at 2:50 does not delay it (up by 3:05)';
  await step(S4, async () => { const page = await open('page=planner&idle=3&artn=3'); await ahead(page, '02:50'); const a = await up(page);
    await card(page, (c) => c._say('A line for the test')); await ahead(page, '00:15'); const b = await up(page);
    ok(S4, a === 0 && b === 1, { at250: a, at305: b }); await shut(page); });
  const S5 = 'batch 30b, N4 (fails on main): the kitchen timer chip\'s last-minute ring runs on an untouched planner';
  await step(S5, async () => { const page = await open('page=planner'); await ahead(page, '05:30'); // the preview's timer has 6:12 to run: 42 s left
    const r = await sr(page, (root) => { const h = root.querySelector('.cap.hot[data-kind="timer"]'); return { idle: !!root.querySelector('.fh.idle'), chip: !!h, play: h ? getComputedStyle(h).animationPlayState : '', anims: h ? h.getAnimations().map((a) => a.playState) : [] }; });
    ok(S5, r.idle && r.chip && r.play === 'running' && r.anims.length > 0 && r.anims.every((x) => x === 'running'), r); await shut(page); });
  const S6 = 'batch 30b, N4 (a guard: true on main): on a board untouched from 7:27 am the go line hops at 7:30 and has finished its three hops by 7:30:10';
  await step(S6, async () => { const page = await open('page=morning', { time: '07:27' }); await page.clock.fastForward('03:00');
    const read = () => card(page, (c) => { const m = c.shadowRoot.querySelector('fh-morning'), g = m?.shadowRoot?.querySelector('.leave.go'); return { go: !!g, words: g?.textContent?.trim() ?? '', anims: g ? g.getAnimations().map((a) => a.playState) : [] }; });
    let first = await read(); for (let i = 0; i < 20 && !first.go; i++) { await page.waitForTimeout(50); first = await read(); }
    await page.waitForTimeout(6500); const r = await read(); // three hops (--m-5 each), on the real clock: by 7:30:10
    ok(S6, first.go && first.anims.includes('running') && r.go && r.anims.every((x) => x === 'finished'), { first, after: r }); /* (the board is its own component, outside the card's pause either way) */ await shut(page); });
  const S7 = 'batch 30b (the review): More › Night with a practice timer running: the screensaver comes and stays (a person asked for it)';
  await step(S7, async () => { const page = await open('page=planner&idle=3&artn=3'); await seed(page, 'riley', 15);
    await card(page, (c) => { c._sheet = 'more'; }); await page.clock.runFor(800); await page.waitForTimeout(600);
    await page.locator('family-hub-card').getByRole('button', { name: /^Night/ }).first().click(); await ahead(page, '00:03'); const a = await up(page); await ahead(page, '00:10'); const b = await up(page);
    ok(S7, a === 1 && b === 1, { at3: a, at13: b }); await shut(page); });
  const S8 = 'batch 30b, N4 (the review): the alarm\'s glow runs on an untouched panel';
  await step(S8, async () => { const page = await open('page=planner&timer=0'); await rest(page);
    await card(page, (c) => { c._alarm = Date.now(); }); await page.waitForTimeout(400); // set directly: no sound is asked for
    const r = await sr(page, (root) => { const a = root.querySelector('.alarm'); return { idle: !!root.querySelector('.fh.idle'), alarm: !!a, anims: a ? a.getAnimations().map((x) => x.playState) : [] }; });
    await card(page, (c) => { c._alarm = 0; });
    ok(S8, r.idle && r.alarm && r.anims.length > 0 && r.anims.every((x) => x === 'running'), r); await shut(page); });
}
// ---- end batch 30b ----
// ---- batch 29 (R-042; question 4a's default): on a school morning the board wins over Music, at every other hour Music keeps its 15 seconds ----
// (each hour in its own browser context; the kitchen alone playing, as `music_home` names it on the wall)
{ const line = async (name, fn) => { try { await fn(); } catch (e) { ok(`${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  await line('29: at 7:10 on a school day with the kitchen playing, 36 seconds after the last touch the page is the morning board', async () => {
    const page = await open('page=weather&home=30&timer=0', { time: '07:10' });
    await playOnly(page, 'media_player.kitchen'); await card(page, (c) => { c._page = 'weather'; c._sheet = ''; c._lastTouch = Date.now(); }); await walk(page, 36_000);
    const at = await card(page, (c) => c._page);
    ok('29: at 7:10 on a school day with the kitchen playing, 36 seconds after the last touch the page is the morning board, not Music', at === 'morning', at);
    await shut(page); });
  await line('29: at 4:20 pm with the kitchen playing it is Music', async () => {
    const page = await open('page=weather&home=30&timer=0', { time: '16:20' });
    await playOnly(page, 'media_player.kitchen'); await card(page, (c) => { c._page = 'weather'; c._sheet = ''; c._lastTouch = Date.now(); }); await walk(page, 36_000);
    const at = await card(page, (c) => c._page);
    ok('29: at 4:20 pm with the kitchen playing, 36 seconds after the last touch the page is Music (guard: Music keeps its 15 seconds out of the window)', at === 'music', at);
    await shut(page); });
  await line('29: with the kitchen playing and the planner untouched from 6:28, the board 40 seconds after the window opens, drawn whole', async () => {
    const page = await open('page=planner&home=30&timer=0', { time: '06:28' });
    await playOnly(page, 'media_player.kitchen'); await card(page, (c) => { c._lastTouch = Date.now(); }); await walk(page, 160_000); const d = await drawn(page);
    ok('29: with the kitchen playing and the planner untouched from 6:28, 40 seconds after the window opens the morning board is showing and its body has opacity 1', d.page === 'morning' && d.body === 1 && d.low > 0.1, d);
    await shut(page); });
}
// ---- end batch 29 ----
// ---- batch 74 (the owner's ask of 18 Dec): a parent locks the screen, now or at set times ----
{ const C = (page) => page.locator('family-hub-card');
  // (batch 42) the resting screen itself: the planner's week has its own `data-rest` once it has been left alone, and was read as a lock
  const rest = (page) => C(page).locator('.restv[data-rest]');
  const pinIn = async (page) => { for (const d of '1234') await C(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(600); };
  const lockFor = async (page, m) => { await card(page, (c) => { c._sheet = 'more'; }); await page.waitForTimeout(500); await C(page).locator('[data-act="rest"]').click(); await page.waitForTimeout(500);
    await C(page).locator(`[data-rest-for="${m}"]`).click(); await page.waitForTimeout(500); if (await C(page).locator('fh-pin').count()) await pinIn(page); };
  const asks = (page) => page.evaluate(() => document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_asks' }).then((r) => r.items.map((i) => i.description ?? '')));
  try {
    { const page = await open('look=glass&page=planner');
      await lockFor(page, 30);
      const words = (await rest(page).innerText().catch(() => '')).replace(/\s+/g, ' '), under = await page.evaluate(() => { const c = document.querySelector('family-hub-card'), d = c.shadowRoot.querySelector('nav.dock'), r = d.getBoundingClientRect(), e = c.shadowRoot.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e?.closest('.restv'); });
      const sos = await rest(page).locator('.sosbtn').count();
      ok('74: More › Lock the screen › 30 minutes asks the PIN, then the screen rests (“The screen is resting”, “until 4:50 pm”), over the dock, with the alert button', /The screen is resting/.test(words) && /until 4:50\s?pm/.test(words) && under && sos === 1, { words, under, sos });
      await ahead(page, '30:10');
      ok('74: the 30 minutes end by themselves', await rest(page).count() === 0);
      await shut(page); }
    { const page = await open('look=glass&page=planner');
      await lockFor(page, 0); const on = await rest(page).count(), words = (await rest(page).innerText().catch(() => '')).replace(/\s+/g, ' ');
      await ahead(page, '01:30:00'); const still = await rest(page).count();
      const art = await up(page); if (art) { await C(page).locator('.artm').click({ position: { x: 900, y: 500 } }); await page.waitForTimeout(1200); } // (the screensaver comes over a resting screen; a touch lifts it)
      await rest(page).locator('[data-act="rest-open"]').click(); await page.waitForTimeout(500); const strict = await C(page).locator('fh-pin').count(); await pinIn(page);
      ok('74: “Until a parent opens it” stays (90 minutes on); its button asks the PIN, and the PIN opens the screen', on === 1 && /until a parent opens it/.test(words) && still === 1 && strict === 1 && await rest(page).count() === 0, { on, words, still, strict });
      await shut(page); }
    { const page = await open('look=glass&page=planner&approve=1');
      await lockFor(page, 60); const lines = (await asks(page)).filter((d) => d.startsWith('lock '));
      ok('74: with the asks list, a lock is one `lock {…}` line there, so every shared screen follows it', lines.length === 1 && /"until":\d+/.test(lines[0]), lines);
      await shut(page); }
    { const page = await open('look=glass&page=planner&approve=1');
      await page.evaluate(() => document.querySelector('family-hub-card').hass.callService('todo', 'add_item', { item: 'Family Hub: the screen is resting', description: 'lock ' + JSON.stringify({ until: 0, at: Date.now() }) }, { entity_id: 'todo.family_hub_asks' }));
      await ahead(page, '00:35'); const on = await rest(page).count();
      await page.evaluate(async () => { const h = document.querySelector('family-hub-card').hass, r = await h.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_asks' }); for (const i of r.items) if ((i.description ?? '').startsWith('lock ')) await h.callService('todo', 'remove_item', { item: i.uid }, { entity_id: 'todo.family_hub_asks' }); });
      await ahead(page, '00:35'); const off = await rest(page).count();
      ok('74: a lock written by another screen (a parent’s phone) locks this one, and taking it away opens it', on === 1 && off === 0, { on, off });
      await shut(page); }
    { const page = await open('look=glass&page=planner&resttimes=1', { time: '17:31' });
      const words = (await rest(page).innerText().catch(() => '')).replace(/\s+/g, ' ');
      await rest(page).locator('[data-act="rest-open"]').click(); await page.waitForTimeout(500); await pinIn(page);
      await ahead(page, '20:00'); const open1 = await rest(page).count();
      await page.clock.fastForward('24:00:00'); await page.waitForTimeout(1500); const next = await rest(page).count();
      ok('74: a set time (Dinner, 5:30 to 6:15 pm) rests the screen (“Dinner. The screen is resting”, “until 6:15 pm”); the PIN opens it to that time’s end; the next day it rests again', /Dinner\. The screen is resting/.test(words) && /until 6:15\s?pm/.test(words) && open1 === 0 && next === 1, { words, open1, next });
      await shut(page); }
    { const page = await open('look=glass&page=planner&resttimes=1', { time: '17:20' }); await page.evaluate(() => localStorage.setItem('fh-parent-device', '1'));
      await ahead(page, '15:00');
      ok('74: a parent’s own screen never rests', await rest(page).count() === 0);
      await shut(page); }
    { const page = await open('look=glass&page=planner&resttimes=1', { time: '17:29' }); await card(page, (c) => { c._sheet = 'more'; }); await page.waitForTimeout(400);
      await ahead(page, '01:30'); const on = await rest(page).count(), vis = await page.evaluate(() => { const sc = document.querySelector('family-hub-card').shadowRoot.querySelector('.scrim'); return sc ? getComputedStyle(sc).visibility : 'none'; });
      await rest(page).locator('[data-act="rest-open"]').click(); await page.waitForTimeout(500); await pinIn(page);
      ok('74 (review): when a set time starts, an open sheet is hidden under the resting screen (not lost), and is back after the PIN', on === 1 && vis === 'hidden' && await card(page, (c) => c._sheet) === 'more' && await rest(page).count() === 0, { on, vis });
      await shut(page); }
    // (the review) a lift on this screen beats an older line read later; a line ticked off in Home Assistant's own list is a lift; what is behind is out of reach
    { const page = await open('look=glass&page=planner&approve=1');
      const add = (l, done = false) => page.evaluate(async ([l, done]) => { const h = document.querySelector('family-hub-card').hass; l = { until: l.until, at: Date.now() + l.ago }; /* the page's own clock */ await h.callService('todo', 'add_item', { item: 'Family Hub: the screen is resting', description: 'lock ' + JSON.stringify(l) }, { entity_id: 'todo.family_hub_asks' });
        if (done) { const r = await h.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_asks' }); const it = r.items.filter((i) => (i.description ?? '').startsWith('lock ')).pop(); await h.callService('todo', 'update_item', { item: it.uid, status: 'completed' }, { entity_id: 'todo.family_hub_asks' }); } }, [l, done]);
      await lockFor(page, 0); const hidden = await page.evaluate(() => getComputedStyle(document.querySelector('family-hub-card').shadowRoot.querySelector('nav.dock')).visibility);
      await rest(page).locator('[data-act="rest-open"]').click(); await page.waitForTimeout(500); await pinIn(page);
      await add({ until: 0, ago: -60_000 }); await ahead(page, '00:35'); const stale = await rest(page).count();
      await add({ until: 0, ago: 1000 }, true); await ahead(page, '00:35'); const done = await rest(page).count();
      ok('74 (review): while resting the dock is hidden; a parent’s open beats an older lock line read later; a lock line ticked off in Home Assistant’s list is a lift', hidden === 'hidden' && stale === 0 && done === 0, { hidden, stale, done });
      await shut(page); }
    { const page = await open('look=glass&page=planner&resttimes=1', { time: '17:20' }); await lockFor(page, 0); await ahead(page, '15:00');
      await rest(page).locator('[data-act="rest-open"]').click(); await page.waitForTimeout(500); await pinIn(page);
      ok('74 (review): a lock made now inside a set time opens with one PIN (both are opened)', await rest(page).count() === 0);
      await shut(page); }
  } catch (e) { ok(`74: stopped: ${String(e?.message ?? e).slice(0, 700)}`, false); }
}
// ---- end batch 74 ----
// ---- 0.39.13 (the owner's ask of 24 Dec): a lock to the screensaver ----
{ const C = (page) => page.locator('family-hub-card'), rest = (page) => C(page).locator('.restv[data-rest]');
  const pinIn = async (page) => { for (const d of '1234') await C(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(600); };
  const asks = (page) => page.evaluate(() => document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_asks' }).then((r) => r.items.map((i) => i.description ?? '')));
  const state = (page) => card(page, (c) => ({ art: c._art.on, rest: c._rest.on, pics: c._rest.art === true, page: c._page, sheet: c._sheet }));
  try {
    { const page = await open('look=glass&page=planner&timer=0&approve=1');
      await card(page, (c) => { c._sheet = 'more'; }); await page.waitForTimeout(500); await C(page).locator('[data-act="rest"]').click(); await page.waitForTimeout(500);
      const seg = await C(page).locator('[data-rest-show] .seg button').evaluateAll((bs) => bs.map((b) => `${b.textContent.trim()}:${b.getAttribute('aria-pressed')}`));
      ok('the lock sheet offers what it shows while locked: the resting screen (as before, chosen) or the screensaver', seg.join() === 'Resting screen:true,Screensaver:false', seg);
      await C(page).locator('[data-rest-show-set="art"]').click(); await page.waitForTimeout(300); await C(page).locator('[data-rest-for="0"]').click(); await page.waitForTimeout(500); if (await C(page).locator('fh-pin').count()) await pinIn(page); await page.waitForTimeout(1300);
      const a = await state(page), line = (await asks(page)).find((x) => x.startsWith('lock ')) ?? '', kept = await page.evaluate(() => localStorage.getItem('fh-rest-show'));
      ok('Screensaver, until a parent opens it: after the PIN the pictures come up at once on a locked screen, the choice is kept and the shared line says so', a.art && a.rest && a.pics && !a.sheet && kept === 'art' && /"art":true/.test(line) && /"until":0/.test(line), { ...a, line, kept });
      const pill = () => C(page).locator('.lockpill'), top = (x, y) => page.evaluate(([x, y]) => { const r = document.querySelector('family-hub-card').shadowRoot, e = r.elementFromPoint(x, y); return e?.closest('.artm') ? 'pictures' : e?.closest('.lockpill') ? 'pill' : e?.closest('.restv') ? 'lock' : e?.closest('nav.dock, .body, header') ? 'page' : String(e?.className ?? ''); }, [x, y]);
      await page.mouse.click(900, 500); await page.waitForTimeout(600); // (the dock is looked for at its left: the words sit over its middle)
      const b = await state(page), words = (await pill().innerText().catch(() => '')).replace(/\s+/g, ' ').trim(), dock = await top(500, 1040);
      ok('a touch on the locked pictures does not wake the page: the pictures stay, and “Locked. Tap here to open it” shows', b.art && b.rest && words === 'Locked. Tap here to open it' && dock === 'pictures' && !b.sheet, { ...b, words, dock });
      await page.mouse.click(500, 1040); await page.waitForTimeout(500); const b2 = await state(page); ok('a press where the dock would be presses nothing (the planner is still the page underneath, and the pictures are still up)', b2.art && b2.page === 'planner' && !b2.sheet, b2);
      await ahead(page, '00:09'); const gone = await pill().count(), b3 = await state(page); ok('the words go again after eight seconds, and the pictures stay', gone === 0 && b3.art && b3.rest, { gone, ...b3 });
      await page.mouse.click(700, 400); await page.waitForTimeout(500); await pill().click(); await page.waitForTimeout(700);
      const l = await state(page), lw = (await rest(page).innerText().catch(() => '')).replace(/\s+/g, ' '), under = await top(500, 1040);
      ok('a tap on those words shows the lock: the resting screen, its alert button and “A parent opens it”, never the page', !l.art && l.rest && /The screen is resting/.test(lw) && /until a parent opens it/.test(lw) && /A parent opens it/.test(lw) && under === 'lock' && await rest(page).locator('.sosbtn').count() === 1, { ...l, lw, under });
      await ahead(page, '00:09'); const c9 = await state(page); await ahead(page, '00:08'); const c17 = await state(page);
      ok('left alone on the lock, the pictures come back after 15 seconds (not after 9)', !c9.art && c17.art && c17.rest, { c9, c17 });
      await page.mouse.click(900, 500); await page.waitForTimeout(500); await pill().click(); await page.waitForTimeout(600); await rest(page).locator('[data-act="rest-open"]').click(); await page.waitForTimeout(500); await pinIn(page); await page.waitForTimeout(600);
      const d0 = await state(page); await ahead(page, '00:25'); const d1 = await state(page), lifted = (await asks(page)).find((x) => x.startsWith('lock ')) ?? '';
      ok('a parent opens it with the PIN: the lock is lifted everywhere, the page is back, and the pictures keep their usual three minutes', !d0.rest && !d0.art && await rest(page).count() === 0 && !d1.art && !d1.rest && /"until":-1/.test(lifted) && await top(500, 1040) === 'page', { d0, d1, lifted });
      await page.mouse.click(1500, 600); await page.waitForTimeout(400);
      await card(page, (c) => { c._sheet = 'more'; }); await page.waitForTimeout(500); await C(page).locator('[data-act="rest"]').click(); await page.waitForTimeout(500);
      ok('the sheet remembers the choice on this screen', await C(page).locator('[data-rest-show-set="art"]').getAttribute('aria-pressed') === 'true');
      await C(page).locator('[data-rest-show-set="rest"]').click(); await page.waitForTimeout(300); await C(page).locator('[data-rest-for="30"]').click(); await page.waitForTimeout(500); if (await C(page).locator('fh-pin').count()) await pinIn(page); await page.waitForTimeout(1300);
      const e0 = await state(page); await ahead(page, '00:25'); const e1 = await state(page), plain = (await asks(page)).find((x) => x.startsWith('lock ')) ?? '';
      ok('Resting screen: the lock is as it was (no pictures at once or after 25 seconds, no mark on the shared line)', e0.rest && !e0.pics && !e0.art && !e1.art && await rest(page).count() === 1 && !/"art"/.test(plain) && await page.evaluate(() => localStorage.getItem('fh-rest-show')) === null, { e0, e1, plain });
      await shut(page); }
    { const page = await open('look=glass&page=planner&timer=0'); await page.evaluate(() => localStorage.setItem('fh-rest', JSON.stringify({ until: 0, at: 5, art: true }))); await page.reload(); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(2600);
      const a = await state(page); ok('a screen that starts up locked to the screensaver (a reload in the night) goes straight to the pictures', a.art && a.rest && a.pics, a); await shut(page); }
    { const page = await open('look=glass&page=planner'); await page.evaluate(() => localStorage.setItem('fh-rest', JSON.stringify({ until: 0, at: 5, art: true }))); await page.reload(); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(2600);
      const t = await state(page), left = await card(page, (c) => c._timerLeft()); await ahead(page, '00:20'); const t2 = await state(page);
      ok('a running kitchen timer keeps the locked pictures down: the resting screen stays, at once and after 20 seconds', left !== null && t.rest && t.pics && !t.art && !t2.art && await rest(page).count() === 1, { t, t2, left }); await shut(page); }
  } catch (e) { ok(`lock to the screensaver: stopped: ${String(e?.message ?? e).slice(0, 700)}`, false); }
}
// ---- end 0.39.13 ----

// ---- 0.39.17: a screen locked to the screensaver is not woken by the camera ----
{ // the watch is running before the lock (as the wall's is): what it sees is handed to it here (a machine with no camera has a watch that never looks)
  const page = await open('look=glass&page=planner&timer=0&presence=camera&wall=1');
  try {
    await page.waitForTimeout(2500); const move = () => card(page, (c) => { c._art._cam?.onMove(1); }), st = () => card(page, (c) => ({ art: c._art.on, rest: c._rest.on, cam: !!c._art._cam }));
    await card(page, (c) => { c._restLine = { until: 0, at: Date.now(), art: true }; c._restEval(new Date()); }); await ahead(page, '00:20');
    const a = await st(); await move(); await page.waitForTimeout(400); const b = await st(); await move(); await ahead(page, '00:03'); const b2 = await st();
    ok('0.39.17: somebody walking past the camera does not wake a screen locked to the screensaver (the pictures stay up)', a.cam && a.art && a.rest && b.art && b.rest && b2.art, { a, b, b2 });
    await card(page, (c) => { c._restLine = { until: -1, at: Date.now(), art: true }; c._restEval(new Date()); }); await ahead(page, '00:02'); const c0 = await st(); await move(); await page.waitForTimeout(400); const c1 = await st();
    ok('0.39.17 (guard): once the lock is lifted the camera wakes it as before', c0.art && !c0.rest && !c1.art, { c0, c1 });
  } catch (e) { ok(`0.39.17: stopped: ${String(e?.message ?? e).slice(0, 300)}`, false); }
  await shut(page); }
// ---- end 0.39.17 ----

// ---- batch 50: a picture whose address will not load is asked for again (R-130) ----
{ // the one picture's first address is refused (as one signed before a restart): it is asked for once more and shown
  const page = await open('idle=1&artn=1&artbad=fhart-demo-0.jpg');
  await ahead(page, '01:10'); await page.waitForTimeout(800);
  const img = await page.evaluate(() => { const i = document.querySelector('family-hub-card').shadowRoot.querySelector('.artm img.aimg'); return i ? { src: i.getAttribute('src')?.slice(0, 30) ?? '', ok: i.complete && i.naturalWidth > 0 } : null; });
  const asked = await page.evaluate(() => window.__resolved?.['fhart-demo-0.jpg'] ?? 0);
  ok('batch 50: a picture whose kept address fails is asked for again (two lookups) and shown', await up(page) === 1 && asked === 2 && !!img?.ok, { up: await up(page), asked, img });
  await shut(page); }
{ // Home Assistant goes and comes back: every kept address is asked for afresh
  const page = await open('idle=1&artn=2');
  await ahead(page, '01:10');
  for (let i = 0; i < 4; i++) { if (Object.keys(await page.evaluate(() => window.__resolved ?? {})).filter((n) => /^fhart-demo-/.test(n)).length >= 2) break; await card(page, async (c) => { await c._art._next(); }); await page.waitForTimeout(300); }
  const before = await page.evaluate(() => ({ ...(window.__resolved ?? {}) }));
  await page.evaluate(() => window.__haDown(true)); await page.clock.runFor(3000); await page.evaluate(() => window.__haDown(false)); await page.clock.runFor(2000); await page.waitForTimeout(300);
  const cur = await card(page, (c) => c._art.cur?.file ?? ''), other = ['fhart-demo-0.jpg', 'fhart-demo-1.jpg'].find((n) => n !== cur);
  await card(page, async (c) => { await c._art._next(); }); await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ ...(window.__resolved ?? {}) }));
  ok('batch 50: once Home Assistant is back, a picture already looked up is looked up again before it is shown', !!other && (before[other] ?? 0) >= 1 && (after[other] ?? 0) === (before[other] ?? 0) + 1, { cur, other, before: before[other], after: after[other] });
  await shut(page); }
// ---- end batch 50 ----
// ---- batch 57 (R-118): still at rest in every component, paused not hidden; nothing moves under the screensaver; a touch wakes it all ----
{ const step = async (name, f) => { try { await f(); } catch (e) { ok(name, false, String(e).slice(0, 200)); } };
  const rest = async (page, t = '01:20') => { await ahead(page, t); await page.clock.runFor(6_000); await page.waitForFunction(() => document.querySelector('family-hub-card')._idle === true, null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(300); };
  // every animation in the page, shadow roots inside shadow roots included (neither getAnimations({ subtree }) nor the document's crosses one);
  // `art`: inside the screensaver's own layer. Endless means an infinite iteration count, as computed
  const anims = (page) => page.evaluate(() => { const out = [], roots = [[document.querySelector('family-hub-card').shadowRoot, false]];
    for (let x = roots.pop(); x; x = roots.pop()) { const [r, inArt] = x;
      for (const a of r.getAnimations()) { const el = a.effect?.target; const art = inArt || !!el?.closest?.('.artm'); let it = 1; try { it = a.effect.getComputedTiming().iterations; } catch { /* */ }
        out.push({ state: a.playState, endless: it === Infinity, art, what: `${el?.localName ?? '?'}.${[...(el?.classList ?? [])].slice(0, 2).join('.')} ${a.animationName ?? ''}`, host: r.host?.localName }); }
      for (const e of r.querySelectorAll('*')) if (e.shadowRoot) roots.push([e.shadowRoot, inArt || !!e.closest('.artm')]); }
    return out; });
  const sum = (list) => { const e = list.filter((a) => a.endless && !a.art); return { endless: e.length, running: e.filter((a) => a.state === 'running').length, comps: [...new Set(e.map((a) => a.host).filter((h) => h !== 'family-hub-card'))].length, runningNow: e.filter((a) => a.state === 'running').slice(0, 3).map((a) => `${a.host} ${a.what}`) }; };
  const T1 = 'batch 57, R-118 (fails on main): on Music and on the board at 7:10 am, 80 s after the last touch every endless animation in every component reads paused, and a finite one that starts then runs to its end';
  await step(T1, async () => { const seen = {};
    for (const [qs, time] of [['page=music&timer=0', '16:20'], ['page=planner&timer=0', '07:10']]) { const page = await open(qs, { time });
      const at = await sum(await anims(page)); await rest(page); const s = sum(await anims(page));
      // a finite animation that begins while the panel is idle, inside a component: it is let run, and ends
      const fin = await page.evaluate(async () => { const q = [document.querySelector('family-hub-card').shadowRoot]; let host = null;
        for (let r = q.shift(); r && !host; r = q.shift()) for (const e of r.querySelectorAll('*')) { if (e.shadowRoot && e.localName !== 'fh-ambient') { host = e.shadowRoot; break; } }
        const d = document.createElement('div'); (host ?? document.body).append(d); const a = d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1200 });
        const c = document.querySelector('family-hub-card'); c._now = new Date(); c.requestUpdate(); await c.updateComplete; await new Promise((y) => setTimeout(y, 50));
        const mid = a.playState; await new Promise((y) => requestAnimationFrame(() => setTimeout(y, 1600))); const end = a.playState; d.remove(); return { mid, end }; });
      const board = await card(page, (c) => !!c.shadowRoot.querySelector('fh-morning'));
      seen[`${qs.split('&')[0]}@${time}`] = { before: at.running, ...s, fin, board }; await shut(page); }
    ok(T1, Object.values(seen).every((v) => v.before > 0 && v.comps > 0 && v.running === 0 && v.fin.mid === 'running' && v.fin.end === 'finished') && seen['page=planner@07:10'].board, seen); });
  const T2 = 'batch 57, R-118 (fails on main): under the screensaver, its fade-in over, no animation runs outside the screensaver itself, and the scenery plans no visitor';
  const T3 = 'batch 57, R-118 (a guard: true on main, where nothing in a component was paused): a waking touch: 300 ms after it every endless animation runs again and the page reads opacity 1, the leaving layer still there';
  await step(`${T2} (and ${T3})`, async () => { const page = await open('page=planner&timer=0&idle=3&artn=3'); const at = sum(await anims(page));
    await ahead(page, '03:10'); await page.clock.runFor(4_000); await page.waitForTimeout(500);
    const all = await anims(page), outside = all.filter((a) => !a.art && a.state === 'running'), insideArt = all.filter((a) => a.art).length;
    const plan = await card(page, (c) => [...c.shadowRoot.querySelectorAll('fh-ambient')].filter((a) => !a.closest('.artm')).map((a) => ({ t: a._t, quiet: a.quiet })));
    const artMoves = all.filter((a) => a.art && a.state === 'running').length;
    ok(T2, (await up(page)) === 1 && outside.length === 0 && artMoves > 0 && plan.length > 0 && plan.every((p) => !p.t), { up: await up(page), running: outside.length, eg: outside.slice(0, 3).map((a) => `${a.host} ${a.what}`), insideArt, artMoves, plan });
    await step(T3, async () => { const box = await page.locator('family-hub-card').boundingBox();
      // (the leaving layer lingers 250 ms: read at once, then again at 300 ms)
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      const [leaving, op, early] = await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, n = r.querySelectorAll('.artm[data-closing]').length, o = Number(getComputedStyle(r.querySelector('.fh > .body')).opacity);
        let run = 0; const roots = [r]; for (let x = roots.pop(); x; x = roots.pop()) { for (const a of x.getAnimations()) { let it = 1; try { it = a.effect.getComputedTiming().iterations; } catch { /* */ } if (it === Infinity && a.playState === 'running' && !a.effect?.target?.closest?.('.artm')) run++; }
          for (const e of x.querySelectorAll('*')) if (e.shadowRoot && !e.closest('.artm')) roots.push(e.shadowRoot); } return [n, o, { running: run }]; });
      await page.waitForTimeout(240); const s = sum(await anims(page));
      ok(T3, at.running > 0 && early.running >= at.running && s.running >= at.running && op === 1 && leaving === 1, { before: at.running, leaving: early.running, at300: s.running, opacity: op, leavingLayer: leaving }); });
    await shut(page); });
  const T4 = 'batch 57, R-118 (fails on main): while a toast shows on Music, every endless animation on the page still reads paused';
  await step(T4, async () => { const page = await open('page=music&timer=0'); await rest(page);
    // a toast that stays longer than the 5 s between walks of the roots, so a walk happens while it shows
    await card(page, (c) => c._say('A longer line for the test, so that it stays on the screen for a good while yet')); await page.waitForTimeout(300); await page.clock.runFor(5_500); await page.waitForTimeout(400);
    const toast = await card(page, (c) => !!c.shadowRoot.querySelector('.toast')), s = sum(await anims(page));
    ok(T4, toast && s.endless > 0 && s.running === 0, { toast, ...s }); await shut(page); });
  const T5 = 'batch 57, the break-it review (a guard: true on main; it failed on the first build, which paused and played the animations by script): after the panel has been still and touched again, a page\'s own animation-play-state rule still reaches its animations (calm mode, reduced motion, Music\'s "only while playing")';
  await step(T5, async () => { const page = await open('page=music&timer=0'); await rest(page);
    await page.keyboard.press('Shift'); await page.waitForTimeout(400); const woke = await card(page, (c) => !c._idle);
    const r = await page.evaluate(async () => { const roots = [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('*')].filter((e) => e.shadowRoot && e.localName !== 'fh-ambient').map((e) => e.shadowRoot);
      for (const root of roots) for (const a of root.getAnimations()) { let it = 1; try { it = a.effect.getComputedTiming().iterations; } catch { /* */ }
        if (it !== Infinity || a.playState !== 'running' || !(a instanceof CSSAnimation)) continue;
        const el = a.effect.target, st = document.createElement('style'); st.textContent = '[data-t57] { animation-play-state: paused !important; }'; root.append(st); el.setAttribute('data-t57', '');
        await new Promise((y) => requestAnimationFrame(() => requestAnimationFrame(y))); const ruled = a.playState; el.removeAttribute('data-t57'); st.remove();
        await new Promise((y) => requestAnimationFrame(() => requestAnimationFrame(y))); return { host: root.host.localName, what: a.animationName, ruled, after: a.playState }; }
      return null; });
    ok(T5, woke && !!r && r.ruled === 'paused' && r.after === 'running', { woke, ...r }); await shut(page); }); }
// ---- end batch 57 ----
// ---- batch W1 (R-016): going home locks ----
{ const L = async (name, f) => { try { await f(); } catch (e) { ok(`W1: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 110)})`, false); } };
  const C = (page) => page.locator('family-hub-card');
  const pin = async (page) => { for (const d of '1234') await C(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(500); };
  const pads = (page) => page.locator('fh-pin:not([data-pass])').count();
  const padlock = (page) => C(page).locator('header [data-act="lock"]').count();
  const sheet = (page) => card(page, (c) => c._sheet);
  const setSheet = (page, s) => page.evaluate((s) => { document.querySelector('family-hub-card')._sheet = s; }, s);
  const more = async (page, act) => { await setSheet(page, 'more'); const b = C(page).locator(`.sheet[data-sheet="more"] [data-act="${act}"]`); await b.waitFor(); await b.click(); await page.waitForTimeout(400); };
  const cancel = async (page) => { if (await pads(page)) { await C(page).locator('fh-pin button[aria-label="Cancel"]').click(); await page.waitForTimeout(450); } };
  const cog = async (page) => { await setSheet(page, 'more'); const b = C(page).locator('.sheet[data-sheet="more"] [data-act="settings"]'); await b.waitFor(); await b.click(); await page.waitForTimeout(450); }; // (question 35) Settings' door is its row on More
  await L('31 seconds untouched', async () => { const page = await open('look=glass&page=planner&timer=0&unlock=5&home=30');
    await more(page, 'looks'); await pin(page); await setSheet(page, ''); await page.waitForTimeout(300); const open1 = await padlock(page);
    await ahead(page, 31_000); const after = await padlock(page);
    await more(page, 'looks'); const looks = await pads(page), s1 = await sheet(page); await cancel(page); await setSheet(page, ''); await page.waitForTimeout(200);
    await cog(page); const asks = await pads(page), s2 = await sheet(page);
    ok('W1: the PIN, then 31 seconds untouched: the open padlock has gone, and Looks and Settings (the cog) each ask again', open1 === 1 && after === 0 && looks === 1 && s1 !== 'themes' && asks === 1 && s2 !== 'settings', { open1, after, looks, s1, asks, s2 }); await page.context().close(); });
  await L('Settings left open', async () => { const page = await open('look=glass&page=planner&timer=0&unlock=5&home=30');
    await cog(page); await pin(page); await page.waitForTimeout(600); const in1 = await sheet(page), open1 = await padlock(page);
    await ahead(page, 31_000); const at31 = { s: await sheet(page), lock: await padlock(page) }; await ahead(page, 69_000); const mid = await sheet(page); await ahead(page, 85_000); const out = await sheet(page), after = await padlock(page);
    await page.evaluate(() => { const c = document.querySelector('family-hub-card'); if (c._art?.on) c._art.wake(); c._lastTouch = Date.now(); c._idle = false; }); await page.waitForTimeout(600); // a parent walks up: three minutes untouched is also when the pictures come up, and a press cannot reach a sheet under them
    await cog(page); const asks = await pads(page), s2 = await sheet(page);
    ok('W1: Settings left open and untouched keeps its three minutes, then is closed with the window; the cog then asks (no minute of Settings’ own from the panel’s close)', in1 === 'settings' && open1 === 1 && at31.s === 'settings' && at31.lock === 1 && mid === 'settings' && out !== 'settings' && after === 0 && asks === 1 && s2 !== 'settings', { in1, open1, at31, mid, out, after, asks, s2 }); await page.context().close(); });
  await L('Month, and music', async () => { let page = await open('look=glass&page=planner&view=month&timer=0&unlock=5&home=30'); await page.evaluate(() => { const c = document.querySelector('family-hub-card'); Object.values(c.hass.states).forEach((x) => { if (x.entity_id.startsWith('media_player.') && x.state === 'playing') x.state = 'paused'; }); });
    await more(page, 'looks'); await pin(page); await setSheet(page, ''); await page.evaluate(() => { document.querySelector('family-hub-card')._view = 'month'; }); await page.waitForTimeout(300); const m0 = await padlock(page); await ahead(page, 31_000);
    ok('W1: left on the month for 31 seconds, the panel goes back to the week and the window has ended', m0 === 1 && await padlock(page) === 0 && await card(page, (c) => c._view) === 'week', { m0, lock: await padlock(page) }); await page.context().close();
    page = await open('look=glass&page=planner&timer=0&unlock=5&home=30'); await more(page, 'looks'); await pin(page); await setSheet(page, ''); await page.waitForTimeout(300);
    await ahead(page, 17_000); const hop = { pg: await card(page, (c) => c._page), lock: await padlock(page) }; await ahead(page, 15_000);
    ok('W1: with music playing and nothing touched, the hop to Music at 15 seconds keeps the window; at 31 seconds it has ended', hop.pg === 'music' && hop.lock === 1 && await padlock(page) === 0, { hop, lock: await padlock(page) }); await page.context().close(); });
  await L('a panel that never goes home', async () => { const page = await open('look=glass&page=planner&timer=0&unlock=5');
    await more(page, 'looks'); await pin(page); await setSheet(page, ''); await page.waitForTimeout(300); await ahead(page, 90_000);
    ok('W1: a panel set never to go home by itself keeps the window its five minutes (guard)', await padlock(page) === 1, await padlock(page)); await page.context().close(); });
  await L('a pad left up', async () => { const page = await open('look=glass&page=kid&kid=0&timer=0&unlock=5&home=30');
    await C(page).locator('header [data-act="looks"]').click(); await page.waitForTimeout(450); const up1 = await pads(page); await ahead(page, 100_000); await ahead(page, 90_000);
    ok('W1: a pad asked for on a child’s page and left unanswered does not follow the panel home', up1 === 1 && await pads(page) === 0 && await card(page, (c) => c._page) !== 'kid' && await sheet(page) === '', { up1, pads: await pads(page), pg: await card(page, (c) => c._page) }); await page.context().close(); });
  await L('a PIN typed on a keyboard', async () => { const page = await open('look=glass&page=planner&timer=0&unlock=5&home=30');
    await more(page, 'looks'); await page.clock.fastForward(40_000); for (const d of '1234') await page.keyboard.press(d); await page.waitForTimeout(600); await ahead(page, 2_000);
    ok('W1: a PIN typed on a keyboard 40 seconds after the last touch opens the window, and it is still open two seconds later', await padlock(page) === 1, await padlock(page)); await page.context().close(); });
  await L('a panel in use', async () => { const page = await open('look=glass&page=planner&timer=0&unlock=5&home=30');
    await more(page, 'looks'); await pin(page); await setSheet(page, ''); await page.waitForTimeout(300);
    for (let i = 0; i < 5; i++) { await page.clock.fastForward(20_000); await page.keyboard.press('Shift'); await page.mouse.move(400 + i * 7, 300); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(300); }
    const pg = await card(page, (c) => c._page); ok('W1: with music playing, a panel touched every 20 seconds has hopped to Music and still keeps the parent’s window: only the plain wait untouched locks', await padlock(page) === 1 && pg === 'music', { lock: await padlock(page), pg }); await page.context().close(); });
}
// ---- end batch W1 ----
console.log(`\nerrors: ${[...new Set(errs)].join('\n') || 'none'}\n`);
console.log(fails.length ? `${fails.length} FAILED\n - ${fails.join('\n - ')}` : `${pass} passed`);
await browser.close(); srv.close(); process.exit(fails.length ? 1 : 0);
