// R1.5, "a health sheet behind the PIN": Settings, Health (More, House info, the cog, the PIN) shows everything the panel depends on, each
// with a tick or a plain word: Home Assistant, the internet, each calendar, each speaker, the voice, the phones, the last snapshot, this
// screen (its build and where it came from, a newer build waiting, its last reload and why, what its watchdog is waiting for) and every
// screen's health lines this week. It only reads; it names what is wrong at the top; it stays readable with Home Assistant away.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4871] node scripts/tests/health.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.json': 'application/json' };
const PORT = Number(process.env.PORT || 4871);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x');
  // a new build's file, for "a newer build is waiting"
  const p = u.pathname === '/' ? path.join(PREV, 'index.html') : u.pathname === '/next/family-hub.js' ? path.join(ROOT, 'dist/family-hub.js') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(req.method === 'HEAD' ? undefined : b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };

// (batch 35) the house as it is wired has script.fh_tick: Health's "Ticks and points" is a tick there
const WIRED = 'trust=1&digest=two&approve=1&voice=1&health=1&tickscript=1&spendscript=1';
/** `net`: whether the two sites asked for the internet answer. `before`: a script run before the page (localStorage). */
/** `voices`: the voices this screen's browser has (0.38.28's row names the one it falls back to); by default one Australian voice,
 *  as the house's Windows Chrome has (headless Chrome may have none). `null` leaves the browser's own list. */
const AU = [{ name: 'Microsoft James - English (Australia)', lang: 'en-AU', localService: true }];
/** `media`: this screen's cameras and microphones and whether the site may use them (0.38.36's two rows); by default one of each,
 *  allowed, as the kitchen panel has. `gum` is what opening the camera gives: a label (a working camera) or an error's name. */
const MEDIA = { cams: 1, mics: 1, cam: 'granted', mic: 'granted', gum: 'USB Camera (0c45:636b)' };
/** `tz`: this screen's own time zone (batch 49's "Its clock"); the preview's Home Assistant is in Australia/Perth. */
const open = async (qs, { net = true, before = null, time = '2026-11-10T16:20', w = 1920, h = 1080, voices = AU, media = {}, tz = 'Australia/Perth' } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: tz, locale: 'en-AU', hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.route(/cdn\.jsdelivr\.net|api\.rainviewer\.com/, (r) => (net ? r.fulfill({ status: 200, body: 'ok' }) : r.abort('internetdisconnected')));
  if (voices) await page.addInitScript((vs) => { try { speechSynthesis.getVoices = () => vs; } catch { /* no speech */ } }, voices);
  await page.addInitScript((m) => {
    const md = navigator.mediaDevices; if (!md) return;
    const dev = (kind, i) => ({ kind, deviceId: `${kind}${i}`, groupId: 'g', label: '' });
    md.enumerateDevices = async () => [...Array.from({ length: m.cams }, (_, i) => dev('videoinput', i)), ...Array.from({ length: m.mics }, (_, i) => dev('audioinput', i))];
    const q = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (d) => (d?.name === 'camera' ? Promise.resolve({ state: m.cam }) : d?.name === 'microphone' ? Promise.resolve({ state: m.mic }) : q(d));
    window.__gum = 0;
    md.getUserMedia = async (c) => {
      window.__gum++;
      if (!c?.video) throw Object.assign(new Error('no microphone in the tests'), { name: 'NotFoundError' });
      if (!/\(/.test(m.gum)) throw Object.assign(new Error(m.gum), { name: m.gum });
      const cv = document.createElement('canvas'); cv.width = 48; cv.height = 36; cv.getContext('2d').fillRect(0, 0, 48, 36);
      const st = cv.captureStream(5); Object.defineProperty(st.getVideoTracks()[0], 'label', { value: m.gum }); return st;
    };
  }, { ...MEDIA, ...media });
  if (before) await page.addInitScript(before);
  await page.clock.install({ time: new Date(`${time}:00+08:00`) });
  await page.goto('http://localhost:' + PORT + '/?' + qs + '&net=off&calm=1'); await page.waitForFunction('window.__ready === true', null, { timeout: 20000 }); await page.waitForTimeout(600);
  return page;
};
const run = async (page, ms) => { await page.clock.runFor(ms); await page.waitForTimeout(250); };
const S = (page, fn, arg) => page.evaluate(([src, arg]) => { const s = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings'); return new Function('s', 'arg', `return (${src})(s, arg)`)(s, arg); }, [fn.toString(), arg]);
/** Open Settings on Health straight away (the getting-there is tested once, by hand, in 1) and wait for the reads. */
/** (batch 25) The preview's house has its automations written, as the real house has, unless `seed` is false: Health's "Scripts and
 *  automations" row is then quiet, and the rows the other sections read are as before. */
const health = async (page, { seed = true } = {}) => {
  if (seed) await page.evaluate(() => window.__seedAutos(document.querySelector('family-hub-card').automationsNow?.() ?? {}));
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'settings'; await c.updateComplete; const s = c.shadowRoot.querySelector('fh-settings'); s._pane = 'health'; await s.updateComplete; });
  await settled(page);
};
const settled = async (page) => { for (let i = 0; i < 40; i++) { await run(page, 1000); if (await S(page, (s) => !!s._hreads && !s._hbusy)) break; } await page.waitForTimeout(200); };
const rows = (page) => S(page, (s) => [...s.shadowRoot.querySelectorAll('.hrow')].map((r) => ({ id: r.dataset.row, mark: r.dataset.mark, name: r.querySelector('b').textContent, words: r.querySelector('span:last-child').textContent })));
const row = async (page, id) => (await rows(page)).find((r) => r.id === id);
const groups = (page) => S(page, (s) => [...s.shadowRoot.querySelectorAll('.scard[data-group]')].map((g) => g.dataset.group));
const summary = (page) => S(page, (s) => { const h = s.shadowRoot.querySelector('.hsum'); return h ? { mark: h.dataset.mark, text: h.innerText.replace(/\s+/g, ' ').trim() } : null; });
const again = async (page) => { await S(page, (s) => s.shadowRoot.querySelector('[data-act="health-again"]').click()); await settled(page); };

// 1. getting there: More, House info, the cog, the PIN; Health is a section of Settings, read only
{ const page = await open(`page=planner&${WIRED}`); const card = page.locator('family-hub-card');
  await card.locator('header .hb[data-act="more"]').click(); await page.waitForTimeout(400);
  await card.locator('.sheet[data-sheet="more"] .morebtn[data-act="info"]').click(); await page.waitForTimeout(400);
  await card.locator('.sheet[data-sheet="sitter"] [data-act="settings"]').click(); await page.waitForTimeout(400);
  ok('the cog on House info asks for the PIN first', await page.evaluate(() => document.querySelector('family-hub-card')._pinAsk?.reason) === 'Open Settings?');
  for (const d of '1234') await card.locator('fh-pin').getByRole('button', { name: d, exact: true }).click();
  await page.waitForTimeout(600);
  const nav = await S(page, (s) => [...s.shadowRoot.querySelectorAll('.snav button')].map((b) => b.dataset.pane));
  ok('Settings lists Health, just before Advanced', nav.indexOf('health') === nav.length - 2 && nav.at(-1) === 'advanced', nav);
  await card.locator('fh-settings .snav button[data-pane="health"]').click();
  await settled(page);
  ok('Health opens with its summary at the top', !!(await summary(page)));
  const foot = await S(page, (s) => ({ say: s.shadowRoot.querySelector('.sft .sstate')?.textContent.trim(), done: !!s.shadowRoot.querySelector('.sft [data-act="done"]'), save: !!s.shadowRoot.querySelector('.sft [data-act="save"]'), off: s.shadowRoot.querySelector('fieldset.spane').disabled }));
  ok('it has nothing to save: Done, not Save', foot.say === 'Nothing to save on this page.' && foot.done && !foot.save && !foot.off, foot);
  ok('the section heading says what it is for', /Whether everything the panel needs is answering/.test(await S(page, (s) => s.shadowRoot.querySelector('.shd').textContent)));
  await page.context().close(); }

// 2. all well: every row a tick, in its group, and the summary says so
{ const page = await open(`page=planner&${WIRED}`);
  await page.evaluate(() => { window.__calls = []; });
  await health(page);
  const g = await groups(page), r = await rows(page), s = await summary(page);
  ok('the groups: Home Assistant and the internet, calendars, speakers, the voice, phones, backups, scripts and automations (batch 25), this screen and every screen', g.join(',') === 'house,cals,speakers,voice,phones,backup,autos,screen,log', g);
  ok('every row is a tick', r.every((x) => x.mark === 'ok'), r.filter((x) => x.mark !== 'ok'));
  ok('the summary says everything is answering, with a tick', s?.mark === 'ok' && /Everything the panel needs is answering/.test(s.text), s);
  ok('Home Assistant and the internet are answering', /^Answering/.test((await row(page, 'ha')).words) && (await row(page, 'net')).words === 'Answering.');
  ok('each of the six calendars was read just now', r.filter((x) => x.id.startsWith('cal:')).length === 6 && r.filter((x) => x.id.startsWith('cal:')).every((x) => /^Read (just now|\d+ min ago)\.$/.test(x.words)));
  ok('each speaker in the house map is named and answering (six)', r.filter((x) => x.id.startsWith('spk:')).length === 6 && r.some((x) => x.name === 'Kitchen' && /playing now/.test(x.words)), r.filter((x) => x.id.startsWith('spk:')).map((x) => x.name));
  ok('the voice is ready, and today’s allowance is counted', (await row(page, 'voice')).mark === 'ok' && /^0 of 1,500 new characters used\.$/.test((await row(page, 'allowance')).words), [await row(page, 'voice'), await row(page, 'allowance')]);
  const alex = await row(page, 'phone:mobile_app_alex');
  ok('a phone with its app’s sensors: last heard from, and what it gets', alex?.name === 'Alex' && /^Last heard from 5 min ago\. It gets the evening digest and approvals\.$/.test(alex.words), alex);
  ok('a phone with nothing more to go on: Home Assistant can send to it', /^Home Assistant can send to it \(the evening digest\)\.$/.test((await row(page, 'phone:mobile_app_sam'))?.words ?? ''), await row(page, 'phone:mobile_app_sam'));
  ok('the emergency alert’s phones are there too', !!(await row(page, 'phone:mobile_app_demo_one')) && /the emergency alert/.test((await row(page, 'phone:mobile_app_demo_one')).words));
  ok('last night’s snapshot', /^Points and the jar copied last night \(2026-11-10\)\.$/.test((await row(page, 'snap')).words), await row(page, 'snap'));
  const scr = await row(page, 'screen');
  ok('this screen: its own name and when its page loaded', /^Called [a-z0-9]{4}\. This page loaded at 4:20\s?pm/.test(scr.words), scr);
  ok('this build: its version, loaded from Home Assistant', /^0\.38\.\d+ \(\/dist\/family-hub\.js\), loaded from Home Assistant\.$/.test((await row(page, 'build')).words), await row(page, 'build'));
  ok('no newer build waiting', (await row(page, 'next')).words === 'None waiting: this is the build the dashboard names.');
  ok('no reload yet, and the watchdog has nothing to do', (await row(page, 'reload')).words === 'It has not needed to reload itself.' && (await row(page, 'watch')).words === 'Watching: nothing to do.');
  const log = r.filter((x) => x.id.startsWith('log:'));
  ok('every screen’s health lines this week, newest first; not the use counts, not one older than a week', log.length === 2 && /^Today, screen wxyz$/.test(log[0].name) && /nightly fresh start/.test(log[0].words) && /^Yesterday, screen wxyz$/.test(log[1].name) && /stopped drawing/.test(log[1].words), log);
  ok('one fault healed by a reload is a tick (the watchdog working)', log[1].mark === 'ok');
  const now = await page.evaluate(() => (window.__calls ?? []).slice(0));
  ok('it only reads: nothing in Home Assistant is called to change', !now.some((c) => /^[a-z_]+\.[a-z_]+ /.test(c) && !/^fetch /.test(c)), now);
  const text = await page.evaluate(() => window.__fhHealth?.());
  ok('the same rows as plain text for Claude on a real screen (window.__fhHealth())', /^Home Assistant and the internet\n {2}\[ok\] Home Assistant: Answering/.test(text ?? '') && /\[ok\] The nightly snapshot:/.test(text), (text ?? '').slice(0, 120));
  ok('each mark says what it means to a screen reader', await S(page, (s) => [...s.shadowRoot.querySelectorAll('.hmark')].every((m) => m.getAttribute('role') === 'img' && /^(Working|Worth a look|Not working|Checking or waiting)$/.test(m.getAttribute('aria-label')))));
  // a minute later it asks again by itself
  const at = await S(page, (s) => s._hreads.at); await run(page, 62_000); await settled(page);
  ok('it asks again by itself each minute while open', await S(page, (s) => s._hreads.at) > at);
  await page.context().close(); }

// 3. things wrong: each named, with a plain word, and the worst at the top
{ const page = await open(`page=planner&${WIRED}&moff=office&phone=old&snap=old&held=1`, { net: false });
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c.hass.states['calendar.sam'] = { ...c.hass.states['calendar.sam'], state: 'unavailable' }; c.hass = { ...c.hass }; });
  await health(page);
  const r = await rows(page), s = await summary(page);
  ok('the internet: not answering, and what needs it', (await row(page, 'net')).mark === 'bad' && /^Not answering\. The rain radar, the wind map, the house voice, Ask and new builds need it; the rest of the panel does not\.$/.test((await row(page, 'net')).words));
  ok('a calendar Home Assistant has lost', (await row(page, 'cal:calendar.sam')).mark === 'bad' && /Can’t be reached/.test((await row(page, 'cal:calendar.sam')).words));
  ok('a speaker that can’t be reached', r.find((x) => x.name === 'Office')?.mark === 'bad' && r.find((x) => x.name === 'Office')?.words === 'Can’t be reached.');
  const alex = await row(page, 'phone:mobile_app_alex');
  ok('a phone not heard from for three days is worth a look, and says why it matters', alex.mark === 'warn' && /^Not heard from for 3 days: it may be off, or its Home Assistant app signed out\. It gets the evening digest and approvals\.$/.test(alex.words), alex);
  ok('a snapshot that stopped: the newest, and that it has not run since', (await row(page, 'snap')).mark === 'bad' && /^The newest is from Sat 7 Nov \(2026-11-07\): the snapshot at 2:15 am has not run since\.$/.test((await row(page, 'snap')).words), await row(page, 'snap'));
  const held = r.find((x) => x.id.startsWith('log:') && /Held back/.test(x.words));
  ok('a reload held back on any screen needs a person', held?.mark === 'bad' && /a person should look/.test(held.words), held);
  ok('the summary counts them and names each at the top', s.mark === 'bad' && /^5 things are not working, and one is worth a look\. Not working: The internet; Sam \(calendars\); Office \(speakers\); The nightly snapshot \(backups\); and 1 more\. Worth a look: Alex \(phones\)\./.test(s.text), s);
  await page.context().close(); }
{ const page = await open(`page=planner&${WIRED}&snap=none`); await health(page);
  ok('no snapshot at all: there isn’t one yet', (await row(page, 'snap')).mark === 'bad' && /^There isn’t one yet/.test((await row(page, 'snap')).words));
  await page.context().close(); }
// two fault reloads by one screen in a day are worth a look
{ const page = await open(`page=planner&${WIRED}`);
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), d = new Date(), y = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    for (const t of ['09:10', '11:40']) await c.hass.callService('todo', 'add_item', { item: `${y} abcd reloaded at ${t}: the same error kept coming back` }, { entity_id: 'todo.family_hub_use' }); });
  await health(page);
  const twice = (await rows(page)).filter((x) => x.id.startsWith('log:') && /screen abcd/.test(x.name));
  ok('two fault reloads on one screen in a day: each worth a look', twice.length === 2 && twice.every((x) => x.mark === 'warn' && /more than once that day/.test(x.words)), twice);
  await page.context().close(); }

// 4. this screen: a newer build waiting, its last reload and why, and what the watchdog waits for
{ const page = await open(`page=planner&${WIRED}`, { before: `localStorage.setItem('fh-reloads', JSON.stringify([{ at: ${new Date('2026-11-10T16:05:00+08:00').getTime()}, why: 'socket', logged: true }]))` });
  await health(page);
  ok('its last reload and why, in the health log’s words', /^Today at 4:05\s?pm: Home Assistant was answering but this screen’s link to it would not come back\.$/.test((await row(page, 'reload')).words), await row(page, 'reload'));
  await page.evaluate(() => { window.__resources = [{ id: 'fh', type: 'module', url: '/next/family-hub.js' }]; });
  await again(page);
  ok('a newer build: waiting, named, taken at the next quiet moment', (await row(page, 'next')).mark === 'wait' && /^Waiting \(\/next\/family-hub\.js\): this screen takes it by itself at its next quiet moment\.$/.test((await row(page, 'next')).words), await row(page, 'next'));
  await run(page, 16_000);
  const w = await row(page, 'watch');
  ok('the watchdog: will reload for the new build, waiting until nobody is using the screen (the sheet is open)', w.mark === 'wait' && /^Will reload \(a new build was ready\), waiting until nobody has touched the screen for three minutes and nothing is open\.$/.test(w.words), w);
  ok('a waiting build is not a fault: the summary still has nothing not working', (await summary(page)).mark !== 'bad', await summary(page));
  ok('and no reload happened under the open sheet', !(await page.evaluate(() => (window.__reloads ?? []).length)));
  await page.context().close(); }

// 4b. this screen's camera and microphone (0.38.36): what is there, whether the site may use it, whether the camera is watching. The
// sheet itself opens neither; something nothing uses is a tick whatever its state.
{ const page = await open(`page=planner&${WIRED}`); await health(page);
  const cam = await row(page, 'camera'), mic = await row(page, 'mic');
  ok('camera wake off: the camera is there and not used, a tick', cam?.mark === 'ok' && cam.words === 'There, not used: a touch wakes the screensaver.', cam);
  ok('Ask set up, the microphone allowed but not used yet: a tick', mic?.mark === 'ok' && mic.words === 'Ready for Ask’s Tap to talk; not used on this screen yet.', mic);
  ok('the sheet opened neither the camera nor the microphone', await page.evaluate(() => window.__gum) === 0);
  await page.context().close(); }
{ const page = await open(`page=planner&${WIRED}&idle=5&presence=camera&wall=1`); await run(page, 3000); await health(page);
  const cam = await row(page, 'camera');
  ok('camera wake on and watching: a tick, with the camera’s name without the maker’s code', cam?.mark === 'ok' && cam.words === 'Watching for people (USB Camera): a movement in front wakes the screensaver.', cam);
  await page.context().close(); }
for (const [label, qs, media, id, mark, re] of [
  ['camera wake on, the camera blocked for the site: a cross, and what to do', '&idle=5&presence=camera&wall=1', { cam: 'denied', gum: 'NotAllowedError' }, 'camera', 'bad', /^Blocked for this site in the browser\. Camera wake needs it/],
  ['camera wake on, no camera at all: a cross', '&idle=5&presence=camera&wall=1', { cams: 0, gum: 'NotFoundError' }, 'camera', 'bad', /^None found\. Camera wake is on/],
  ['camera wake on, another app has the camera: a cross', '&idle=5&presence=camera&wall=1', { gum: 'NotReadableError' }, 'camera', 'bad', /^Another app is using it/],
  ['camera wake on, but this screen is not the wall: a tick, and its camera never opened', '&idle=5&presence=camera', { cams: 1 }, 'camera', 'ok', /^Not used on this screen: camera wake is for the screen marked as the wall panel only\.$/],
  ['camera wake on, not the wall and not https: still a tick (a phone or the deploy tab)', '&idle=5&presence=camera', { gum: 'NotAllowedError', cam: 'denied' }, 'camera', 'ok', /^Not used on this screen/],
  ['camera wake by a sensor, no camera: a tick (nothing needs one)', '&presence=sensor', { cams: 0 }, 'camera', 'ok', /^Not used: a sensor or a touch wakes the screensaver\.$/],
  ['the microphone not allowed yet: worth a look, so a child isn’t asked', '', { mic: 'prompt' }, 'mic', 'warn', /^Not allowed yet: the browser asks the first time someone taps Tap to talk/],
  ['the microphone blocked for the site: worth a look', '', { mic: 'denied' }, 'mic', 'warn', /^Blocked for this site in the browser, so Ask’s Tap to talk can’t hear/],
  ['no microphone: worth a look, Ask can only be typed', '', { mics: 0 }, 'mic', 'warn', /^None found: Ask can only be typed on this screen\.$/],
  ['no microphone and no Ask: a tick', '&chat=off', { mics: 0 }, 'mic', 'ok', /^Not used: Ask isn’t set up\.$/]]) {
  const page = await open(`page=planner&${WIRED}${qs}`, { media }); await run(page, 3000); await health(page);
  const r = await row(page, id);
  ok(label, r?.mark === mark && re.test(r.words), r);
  if (/not the wall/.test(label)) ok(`${label.split(':')[0]}: the camera was never opened`, await page.evaluate(() => window.__gum) === 0);
  if (mark === 'bad') ok(`${label.split(':')[0]}: the summary names it`, /Its camera/.test((await summary(page))?.text ?? ''), await summary(page));
  await page.context().close(); }
{ const page = await open(`page=planner&${WIRED}`, { before: () => localStorage.setItem('fh-media-seen', JSON.stringify({ microphone: { label: 'USB 2.0 Camera', at: new Date('2026-11-10T16:15:00+08:00').getTime() } })) }); await health(page);
  const mic = await row(page, 'mic');
  ok('the microphone Ask last heard through, named, and when', mic?.mark === 'ok' && mic.words === 'Ask hears through USB 2.0 Camera (last used 5 min ago).', mic);
  await page.context().close(); }

// 5. Home Assistant away: the sheet stays readable and says what it cannot check
{ const page = await open(`page=planner&${WIRED}`);
  await health(page);
  await page.evaluate(() => window.__haDown(true)); await run(page, 15_000);
  const ha = await row(page, 'ha');
  ok('Home Assistant: not answering since when, and for how long', ha.mark === 'bad' && /^Not answering since 4:2\d\s?pm \(1 min\)\. The panel shows what it last had, and reconnects by itself\.$/.test(ha.words), ha);
  const g = await rows(page);
  ok('what comes from Home Assistant says it can’t be checked, once per group (calendars, speakers, the voice, phones), not a cross per row', g.filter((x) => x.id === 'away').length === 4 && !g.some((x) => x.id.startsWith('cal:') || x.id.startsWith('spk:')), g.map((x) => x.id));
  await again(page);
  ok('a fresh check while away: the snapshot, the log and the build say they can’t be read, nothing throws', /while Home Assistant isn’t answering/.test((await row(page, 'snap')).words) && /while Home Assistant isn’t answering/.test((await row(page, 'log')).words) && /while Home Assistant isn’t answering/.test((await row(page, 'next')).words));
  ok('the pane can still be read and scrolled (not greyed out with the rest)', await S(page, (s) => !s.shadowRoot.querySelector('fieldset.spane').disabled));
  await page.evaluate(() => window.__haDown(false)); await run(page, 3000); await again(page);
  ok('back: Home Assistant answering and every row a tick again', (await row(page, 'ha')).mark === 'ok' && (await rows(page)).every((x) => x.mark === 'ok'), (await rows(page)).filter((x) => x.mark !== 'ok'));
  await page.context().close(); }

// 6. the voice's allowance used up; a house without the trust guards or a voice; a screen that cannot save
{ const page = await open(`page=planner&${WIRED}&vcap=10`, { before: `localStorage.setItem('fh-voice-day', JSON.stringify({ d: '2026-11-10', n: 24 }))` });
  await health(page);
  const a = await row(page, 'allowance');
  ok('today’s allowance used up: worth a look, and what happens instead', a.mark === 'warn' && /^Used up \(24 of 10 new characters\): new lines are spoken in the screen’s own voice until midnight\.$/.test(a.words), a);
  await page.context().close(); }
{ const page = await open('page=planner'); await health(page);
  const g = await groups(page);
  ok('a house without the snapshot, the health log or a voice: those groups are simply not there (its note reminders still have batch 25’s row)', g.join(',') === 'house,cals,speakers,phones,autos,screen', g);
  await page.context().close(); }
{ const page = await open(`page=planner&${WIRED}&admin=0`); await health(page);
  ok('on a screen that cannot save, Health is still open to read', await S(page, (s) => s._pane === 'health' && !s.shadowRoot.querySelector('fieldset.spane').disabled && s.shadowRoot.querySelectorAll('.hrow').length > 10));
  await page.context().close(); }
{ const page = await open(`page=planner&${WIRED}&nopin=1`); await health(page);
  ok('with no PIN set yet, Health can be read (as Advanced can)', await S(page, (s) => s._pane === 'health' && s.shadowRoot.querySelectorAll('.hrow').length > 10), await S(page, (s) => s._pane));
  await page.context().close(); }

// 6b. this screen's own voice (0.38.28; since batch 49 in "This screen", not the voice group): Australian or British a tick, American or none worth a look.
// The list is read whenever the sheet asks again, so a voice that loads later is seen.
{ const page = await open(`page=planner&${WIRED}`); await health(page);
  const r = await row(page, 'ownvoice'), g = await S(page, (s) => [...s.shadowRoot.querySelectorAll('.scard[data-group="voice"] .hrow')].map((x) => x.dataset.row)), sc = await S(page, (s) => [...s.shadowRoot.querySelectorAll('.scard[data-group="screen"] .hrow')].map((x) => x.dataset.row));
  ok('“This screen” names this screen’s own voice: Australian, a tick (batch 49 moved it from the voice group)', r?.mark === 'ok' && r.words === 'James - English (Australia) (Australian): it speaks when the house voice can’t.' && g.join(',') === 'voice,allowance' && sc.includes('ownvoice'), [r, g, sc]);
  await page.context().close(); }
for (const [label, vs, mark, re] of [
  ['an American voice first in the list, a British one later: the British one, a tick', [{ name: 'Google US English', lang: 'en-US', localService: false }, { name: 'Microsoft Hazel - English (United Kingdom)', lang: 'en-GB', localService: true }], 'ok', /^Hazel - English \(United Kingdom\) \(British\): it speaks when the house voice can’t\. No Australian voice on this screen\.$/],
  ['both Australian and American: the Australian one, whatever the order', [{ name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true }, { name: 'Karen', lang: 'en_AU', localService: true }], 'ok', /^Karen \(Australian\)/],
  ['only American voices: worth a look, and what to do', [{ name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true }, { name: 'Microsoft Zira - English (United States)', lang: 'en-US', localService: true }], 'warn', /^David - English \(United States\) \(American\): no Australian or British voice on this screen\. Add the English \(Australia\) speech pack\.$/],
  ['no English voice at all: worth a look', [{ name: 'Microsoft Hortense - French (France)', lang: 'fr-FR', localService: true }], 'warn', /^None in English on this screen/]]) {
  const page = await open(`page=planner&${WIRED}`, { voices: vs }); await health(page);
  const r = await row(page, 'ownvoice');
  ok(`this screen’s own voice, ${label}`, r?.mark === mark && re.test(r.words), r);
  await page.context().close(); }
{ const page = await open(`page=planner&${WIRED}`); await page.evaluate(() => window.__haDown(true)); await run(page, 12000); await health(page);
  const r = await row(page, 'ownvoice');
  ok('this screen’s own voice is still named while Home Assistant is away (it is the screen’s, not the house’s)', r?.mark === 'ok', r);
  await page.evaluate(() => window.__haDown(false)); await page.context().close(); }

// 7. fit: at the wall's size every row's name and words are whole and inside the pane, in light and in dark; and on a phone
for (const [label, qs, w, h] of [['glass, wall', 'look=glass', 1920, 1080], ['glass dark, wall', 'look=glass&dark=1', 1920, 1080], ['obsidian, wall', 'look=obsidian', 1920, 1080], ['phone', 'look=glass', 390, 844]]) {
  const page = await open(`page=planner&${WIRED}&moff=office&phone=old&held=1&${qs}`, { w, h }); await health(page);
  const fit = await S(page, (s) => { const pane = s.shadowRoot.querySelector('fieldset.spane').getBoundingClientRect(), bad = [];
    for (const el of s.shadowRoot.querySelectorAll('.hrow > b, .hrow > span, .hsum b, .hsum .hwhich')) { const r = el.getBoundingClientRect(); if (r.left < pane.left - 1 || r.right > pane.right + 1 || el.scrollWidth > el.clientWidth + 1) bad.push(el.textContent.slice(0, 40)); }
    return bad; });
  ok(`${label}: every name and word is whole and inside the pane`, !fit.length, fit);
  const ink = await S(page, (s) => [...s.shadowRoot.querySelectorAll('.hmark')].map((m) => getComputedStyle(m).color));
  ok(`${label}: a tick, a warning and a cross are drawn in different colours`, new Set(ink).size >= 3, [...new Set(ink)]);
  await page.context().close();
}

// (batch 18, from R-119) the wall's frame count: a press on the health sheet closes Settings, waits 3 s, counts frames for 5 s, and writes one line
const frameLines = (page) => page.evaluate(async () => { const c = document.querySelector('family-hub-card'), l = c._config.health?.log ?? c._config.health?.use_log;
  return ((await c.hass.callWS({ type: 'todo/item/list', entity_id: l })).items ?? []).filter((i) => /^\d{4}-\d{2}-\d{2} [a-z0-9]{4} frames at /.test(i.summary)).map((i) => ({ s: i.summary, d: i.description })); });
const countOnce = async (page) => { await health(page); await page.locator('family-hub-card fh-settings [data-act="frames"]').click({ timeout: 3000 }).catch(() => {}); await run(page, 9500); };
{ const page = await open(`${WIRED}&wall=1&page=planner`);
  await countOnce(page);
  const L = await frameLines(page), d = (() => { try { return JSON.parse(L[0]?.d ?? '{}'); } catch { return {}; } })();
  const closed = await page.evaluate(() => document.querySelector('family-hub-card')._sheet === '');
  ok('batch 18: on the wall one press closes Settings and writes one reading: the count, the longest gap, the page, the look, light or dark, calm and reduced motion',
    closed && L.length === 1 && /frames at \d\d:\d\d: \d+ in 5 s \(\d+ a second\), longest gap \d+ ms, on planner \(week\) \([a-z-]+, (light|dark)/.test(L[0].s) && d.k === 'frames' && typeof d.calm === 'boolean' && typeof d.reduce === 'boolean' && d.n > 0, { closed, L });
  await page.context().close(); }
{ const page = await open(`${WIRED}&page=planner`);
  await health(page); await settled(page);
  const none = await page.locator('family-hub-card fh-settings [data-act="frames"]').count() === 0 && await page.locator('family-hub-card fh-settings .hrow[data-row="frames"]').count() === 0;
  await page.context().close();
  const wall = await open(`${WIRED}&wall=1&page=planner`);
  for (let i = 0; i < 10; i++) await countOnce(wall);
  await health(wall); await settled(wall);
  const words = await wall.locator('family-hub-card fh-settings .hrow[data-row="frames"]').innerText().catch(() => '');
  ok('batch 18: without the wall’s mark there is no frame count; on the wall, after ten presses, its row shows nine readings', none && (words.match(/ a second\)/g) ?? []).length === 9, { none, n: (words.match(/ a second\)/g) ?? []).length });
  await wall.context().close(); }

// ---- batch 25: "Scripts and automations": one row names each automation the card writes that is no longer what it would write now (R-040) ----
{ const STAMPED = (b, v) => ({ ...b, description: `${String(b.description ?? '').replace(/ \(written by Family Hub [\d.]+\)$/, '')} (written by Family Hub ${v})` });
  const wantNow = (page) => page.evaluate(() => document.querySelector('family-hub-card').automationsNow?.() ?? {});
  const cfgSet = (page, fn) => page.evaluate((src) => { const c = document.querySelector('family-hub-card'); c.setConfig(new Function('c', `return (${src})(c)`)(JSON.parse(JSON.stringify(c._config)))); }, fn.toString());
  const links = (page) => S(page, (s) => [...s.shadowRoot.querySelectorAll('.hrow[data-row="autos"] .hlink')].map((b) => ({ key: b.dataset.auto, name: b.textContent.trim(), h: Math.round(b.getBoundingClientRect().height) })));
  const writeBtn = (page) => S(page, (s) => { const b = s.shadowRoot.querySelector('.hrow[data-row="autos"] [data-act="auto-sync"]'); return b ? b.textContent.trim() : null; });
  const TERM_ON = (c) => ({ ...c, jar: { ...(c.jar ?? {}), term_points: 10 } });
  const page = await open(`page=planner&${WIRED}&terms=1&cues=1`);
  try {
  await cfgSet(page, TERM_ON);
  const w = await wantNow(page);
  // 1. nothing changed: the row is a tick and makes no write
  await health(page);
  await page.evaluate(() => { window.__calls = []; });
  let a = await row(page, 'autos');
  ok('batch 25: nothing changed: the row is a tick, and says every one the card writes is as this build would write it', a?.mark === 'ok' && /^All 5 the card writes are as this build would write them\./.test(a.words) && Object.keys(w).sort().join() === 'family_hub_approve,family_hub_cues,family_hub_digest,family_hub_notes,family_hub_term', [a, Object.keys(w)]);
  await again(page);
  ok('batch 25: nothing changed: reading them again writes nothing, and the summary stays a tick', !(await page.evaluate(() => (window.__calls ?? []).filter((c) => /api\.POST/.test(c)))).length && (await summary(page)).mark === 'ok', await page.evaluate(() => (window.__calls ?? []).filter((c) => /api\./.test(c))));
  // 2. the stamp: copies written by an earlier build that say the same read the same, here and on their own cards
  await page.evaluate((m) => window.__seedAutos(m), Object.fromEntries(Object.entries(w).map(([k, b]) => [k, STAMPED(b, '0.38.80')])));
  await again(page);
  a = await row(page, 'autos');
  await S(page, (s) => { s._dgHeld = undefined; s._apHeld = undefined; s._go('people'); }); await run(page, 1500);
  const people = await S(page, (s) => s.shadowRoot.querySelector('.spane')?.innerText ?? '');
  ok('batch 25: the stamp is outside the compare: copies from an earlier build that say the same are a tick, and neither card says “have changed”', a?.mark === 'ok' && !/have changed/.test(people) && /On: every night/.test(people), [a?.mark, people.slice(0, 200)]);
  // 3. the row: a term's last day changed in the raw editor is named within a minute, with the build that wrote it, and its name opens Rewards
  await S(page, (s) => { s._pane = 'health'; }); await run(page, 300);
  await cfgSet(page, (c) => ({ ...c, school_terms: [['2026-10-12', '2026-12-11'], ['2027-02-01', '2027-04-01']] }));
  await run(page, 61_000); await settled(page);
  a = await row(page, 'autos');
  // (the digest and the spoken cues read the school days too: they are named with it)
  ok('batch 25: the row: a term’s last day changed in the raw editor is named within a minute, worth a look, with the build that wrote it', a?.mark === 'warn' && /^Not as the card would write them now: .*End of term: points into the jar \(written by 0\.38\.80\)\. Each name opens its card in Settings\./.test(a.words) && !/Approve from a phone/.test(a.words), a);
  ok('batch 25: the row: the summary names it at the top', /Worth a look: Scripts and automations\./.test((await summary(page))?.text ?? ''), await summary(page));
  // 4. each name's section holds a visible "Update it": every one the row can name, changed at once
  await page.evaluate((m) => window.__seedAutos(m), Object.fromEntries(Object.entries(w).filter(([k]) => k !== 'family_hub_notes').map(([k, b]) => [k, { ...b, description: 'Edited by hand in Home Assistant.' }])));
  await again(page);
  const ls = await links(page);
  ok('batch 25: each name the row can show is a button of 44 px', ls.map((l) => l.key).join() === 'digest,approve,cues,term' && ls.every((l) => l.h >= 44), ls);
  const ACT = { digest: 'dg-sync', approve: 'ap-sync', cues: 'cu-sync', term: 'term-sync' }, seen = [];
  for (const l of ls) {
    await S(page, (s, k) => s.shadowRoot.querySelector(`.hrow[data-row="autos"] .hlink[data-auto="${k}"]`)?.click(), l.key); await run(page, 1500);
    seen.push(await S(page, (s, act) => { const b = s.shadowRoot.querySelector(`[data-act="${act}"]`); const r = b?.getBoundingClientRect(); return { pane: s._pane, kid: s._kid, words: b?.textContent.trim(), shown: !!b && b.offsetParent !== null && r.width > 0 }; }, ACT[l.key]));
    await S(page, (s) => { s._pane = 'health'; }); await run(page, 400);
  }
  ok('batch 25: each name opens the section whose card holds a visible “Update it” (Phones and alerts twice; Children on a child whose cues are on; Rewards)', seen.map((x) => x.pane).join() === 'people,people,children,rewards' && seen.every((x) => x.shown && x.words === 'Update it') && seen[2].kid === 0, seen);
  // 5. the note reminders: no longer written by a note's save; the row's own button writes them, with this build's stamp
  const page2 = await open(`page=planner&${WIRED}`);
  await page2.evaluate((m) => window.__seedAutos(m), Object.fromEntries(Object.entries(await wantNow(page2)).filter(([k]) => k !== 'family_hub_notes')));
  await health(page2, { seed: false });
  const n = await row(page2, 'autos'), btn = await writeBtn(page2);
  await S(page2, (s) => s.shadowRoot.querySelector('.hrow[data-row="autos"] [data-act="auto-sync"]')?.click()); await run(page2, 1500); await settled(page2);
  const body = await page2.evaluate(() => window.__autos?.family_hub_notes), ver = (await row(page2, 'build'))?.words.split(' ')[0];
  ok('batch 25: the note reminders not set up: named, with the row’s own “Set it up”, which writes them stamped with this build', n?.mark === 'warn' && /Note reminders \(not set up yet\)\. Note reminders are set up from here\./.test(n.words) && btn === 'Set it up' && !!body && body.description.endsWith(`(written by Family Hub ${ver})`), [n, btn, body?.description]);
  ok('batch 25: once written, the row is a tick again', (await row(page2, 'autos'))?.mark === 'ok', await row(page2, 'autos'));
  await page2.context().close();
  // 6. a screen that cannot save shows no write control; a screen that is not an administrator says it cannot check them, never a warning
  const ro = await open(`page=planner&${WIRED}&yaml=1`);
  await health(ro, { seed: false });
  const rr = await row(ro, 'autos'), rb = await writeBtn(ro);
  const na = await open(`page=planner&${WIRED}&admin=0`);
  await health(na, { seed: false });
  const nr = await row(na, 'autos');
  ok('batch 25: a screen that cannot save names them but draws no write control; one that is not an administrator “cannot be checked from this screen”, not a warning', rr?.mark === 'warn' && /Note reminders/.test(rr.words) && rb === null && nr?.mark === 'wait' && /^Cannot be checked from this screen/.test(nr.words) && (await writeBtn(na)) === null, [rr?.words.slice(0, 80), rb, nr]);
  await ro.context().close(); await na.context().close();
  } catch (e) { ok('batch 25: the section ran to its end', false, String(e).slice(0, 200)); }
  await page.context().close(); }
// ---- end batch 25 ----

// ---- batch 35 (R-028): "Ticks and points" says whether a tick and its points are one act ----
{ try {
    let page = await open(`page=planner&${WIRED.replace('&tickscript=1', '')}`); await health(page); const a = await row(page, 'tick'); await page.context().close();
    page = await open(`page=planner&${WIRED}`); await health(page); const b = await row(page, 'tick'), g = await groups(page); await page.context().close();
    ok('35 (R-028): without the house’s script, Health’s “Ticks and points” is worth a look and says what to do (“Each tick is two calls … In Home Assistant: add the script fh_tick …”); with it, a tick, “A tick and its points are one act (the script fh_tick).”, in Scripts and automations',
      a?.mark === 'warn' && /^Each tick is two calls, so a failed second one can leave a job ticked without its points\. In Home Assistant: add the script fh_tick /.test(a?.words ?? '') && b?.mark === 'ok' && b?.words === 'A tick and its points are one act (the script fh_tick).' && g.includes('autos'), { a, b, g });
  } catch (e) { ok(`35: Ticks and points (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } }
// ---- end batch 35 ----

// ---- batch 36 (R-028): "Spending points" says whether a spend and its reward are one act ----
{ try {
    let page = await open(`page=planner&${WIRED.replace('&spendscript=1', '')}`); await health(page); const a = await row(page, 'spend'); await page.context().close();
    page = await open(`page=planner&${WIRED}`); await health(page); const b = await row(page, 'spend'), g = await groups(page); await page.context().close();
    ok('36 (R-028): without the house’s script, Health’s “Spending points” is worth a look and says what to do (“Each spend is two calls … In Home Assistant: add the script fh_spend …”); with it, a tick, “A spend and its reward are one act (the script fh_spend).”, in Scripts and automations',
      a?.mark === 'warn' && /^Each spend is two calls, so a failed second one can leave a reward owed without its points taken\. In Home Assistant: add the script fh_spend /.test(a?.words ?? '') && b?.mark === 'ok' && b?.words === 'A spend and its reward are one act (the script fh_spend).' && g.includes('autos'), { a, b, g });
  } catch (e) { ok(`36: Spending points (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } }
// ---- end batch 36 ----

// ---- batch 49 (R-127, R-023, R-131, R-021, R-011): two honest rows. "Scripts and automations" says each script the panel calls is there, each
//      helper and list answers, each automation it writes is switched on, and Ask's helper cannot control the house; "This screen" says who it is
//      signed in as, how its clock stands against Home Assistant's time zone, and names its two voices ----
{ const line = async (name, fn) => { try { await fn(); } catch (e) { ok(`49: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const once = async (qs, opt, ids) => { const page = await open(`page=planner&${WIRED}${qs}`, opt); await health(page); const out = {}; for (const id of ids) out[id] = await row(page, id); out.sum = await summary(page); await page.context().close(); return out; };
  await line('Scripts', async () => {
    const a = await once('', {}, ['scripts']), b = await once('&noscript=fh_add_points', {}, ['scripts']);
    ok('49 (R-127): “Scripts”: with every script there, a tick that counts them and says which the panel does without; with the add-points script absent, not working, and the row names it and what it is for (main: no such row)',
      a.scripts?.mark === 'ok' && a.scripts.words === 'All 4 the panel calls are there. Not there, so the panel does without: script.fh_med_record (one record of a dose, whichever screen writes it).'
      && b.scripts?.mark === 'bad' && b.scripts.words.startsWith('Not in Home Assistant: script.fh_add_points (the points for a tick, a spend and the end of term). A tap that needs it fails until it is back.') && /Scripts \(scripts and automations\)/.test(b.sum?.text ?? ''), { a: a.scripts, b: b.scripts, sum: b.sum });
  });
  await line('Helpers and lists', async () => {
    const page = await open(`page=planner&${WIRED}`); await health(page); const a = await row(page, 'helpers');
    // a list Home Assistant no longer has, and a helper that is there but cannot be read (pushed as a new states object)
    await page.evaluate(() => { const c = document.querySelector('family-hub-card'), S = { ...c.hass.states }; delete S['todo.rewards_owed']; S['input_number.family_jar'] = { ...S['input_number.family_jar'], state: 'unavailable' }; c.hass = { ...c.hass, states: S }; });
    await again(page); const b = await row(page, 'helpers'); await page.context().close();
    ok('49 (R-127): “Helpers and lists”: all answering is a tick with their count; a list that is gone and a helper that cannot be read are each named with what they are for, worth a look (main: no such row)',
      a?.mark === 'ok' && /^All \d+ answer\.$/.test(a.words) && b?.mark === 'warn'
      && b.words === 'Not in Home Assistant: todo.rewards_owed (rewards to hand over). There, but could not be read just now: input_number.family_jar (the family jar). What each is for does not work until Home Assistant has it.', { a, b });
  });
  await line('an automation switched off', async () => {
    const a = await once('', {}, ['autos']), b = await once('&approveauto=off', {}, ['autos']);
    ok('49 (R-127): “Scripts and automations”: an automation the card writes that is switched off in Home Assistant is named, worth a look, and for Approve from a phone the row says a child’s ask now asks for the PIN at the wall (main: a tick)',
      a.autos?.mark === 'ok' && !/Switched off/.test(a.autos.words) && b.autos?.mark === 'warn'
      && / Switched off in Home Assistant, so it does nothing: Approve from a phone\. Until Approve from a phone is there and on, a child’s ask is not sent to the phones: it asks for the PIN at the wall\./.test(b.autos.words), { a: a.autos, b: b.autos });
  });
  await line('Ask and the house', async () => {
    const a = await once('', {}, ['ask']), b = await once('&control=typed', {}, ['ask']), c = await once('&control=spoken', {}, ['ask']);
    ok('49 (R-023): “Ask and the house”: a helper that cannot control the house, typed or spoken, is a tick; a stand-in helper that can is worth a look and named, and so is another helper answering the spoken questions (main: no such row)',
      a.ask?.mark === 'ok' && a.ask.words === 'Ask’s helper cannot control the house, typed or spoken.'
      && b.ask?.mark === 'warn' && b.ask.words.startsWith('Ask’s helper (conversation.demo_chat) can control the house:') && /In Home Assistant: open that helper’s own settings/.test(b.ask.words)
      && c.ask?.mark === 'warn' && c.ask.words.startsWith('A spoken question is answered by another helper (conversation.demo), which can control the house; a typed one is not.'), { a: a.ask, b: b.ask, c: c.ask });
  });
  await line('Its sign-in', async () => {
    const a = await once('', {}, ['admin']), b = await once('&admin=0', {}, ['admin']), c = await once('&admin=0&wall=1', {}, ['admin']);
    ok('49 (R-131): “Its sign-in”: an administrator reads so; a screen that is not reads so, with what it cannot do; the wall panel signed in as one is worth a look (main: no such row)',
      a.admin?.mark === 'ok' && a.admin.words === 'Signed in as Alex, an administrator: this screen can save Settings and write the automations.'
      && b.admin?.mark === 'ok' && b.admin.words === 'Signed in as Panel, who is not an administrator: this screen cannot save Settings and cannot write or check the automations.'
      && c.admin?.mark === 'warn' && c.admin.words.endsWith(' The wall panel also chooses the night’s pictures and checks the nightly artwork, which need an administrator.'), { a: a.admin, b: b.admin, c: c.admin });
  });
  await line('Its clock', async () => {
    const a = await once('', {}, ['clock']), b = await once('', { tz: 'Australia/Sydney' }, ['clock']), c = await once('', { tz: 'Asia/Singapore' }, ['clock']), d = await once('', { tz: 'Australia/Adelaide' }, ['clock']);
    ok('49 (R-011, R-021): “Its clock”: in Home Assistant’s time zone, a tick; a page opened in another zone shows the clock warning with how far and which way; a zone of another name at the same time is a tick (main: no such row)',
      a.clock?.mark === 'ok' && a.clock.words === 'In Home Assistant’s time zone (Australia/Perth).'
      && b.clock?.mark === 'warn' && b.clock.words === '3 hours ahead of Home Assistant’s (this screen is in Australia/Sydney, the house in Australia/Perth): “today”, the medicine times, bin night and a new event’s time can be wrong on this screen. Set this device’s time zone to the house’s.'
      && c.clock?.mark === 'ok' && c.clock.words === 'In Asia/Singapore: the same time as Home Assistant’s (Australia/Perth).'
      && d.clock?.mark === 'warn' && d.clock.words.startsWith('2 hours 30 min ahead of Home Assistant’s '), { a: a.clock, b: b.clock, c: c.clock, d: d.clock });
  });
  await line('This screen’s own voice', async () => {
    const NET = [{ name: 'Google UK English Female', lang: 'en-GB', localService: false }, { name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true }];
    const OK = [{ name: 'Google UK English Female', lang: 'en-GB', localService: false }, { name: 'Microsoft James - English (Australia)', lang: 'en-AU', localService: false }, { name: 'Microsoft Hazel - English (United Kingdom)', lang: 'en-GB', localService: true }];
    const a = await once('', { voices: NET }, ['ownvoice']), b = await once('', { voices: OK }, ['ownvoice']), c = await once('', { voices: [NET[0]] }, ['ownvoice']);
    ok('49 (R-011): “This screen’s own voice” names both voices, the browser’s first choice and the one that lives on the screen, and is worth a look when the one on the screen is neither Australian nor British (main: a tick that names only the first)',
      a.ownvoice?.mark === 'warn' && a.ownvoice.words === 'Google UK English Female (British, made on the internet): it speaks when the house voice can’t. With the network away David - English (United States) (American), which lives on this screen, speaks instead. The voice on this screen is neither Australian nor British. Add the English (Australia) speech pack.'
      && b.ownvoice?.mark === 'ok' && b.ownvoice.words === 'James - English (Australia) (Australian, made on the internet): it speaks when the house voice can’t. With the network away Hazel - English (United Kingdom) (British), which lives on this screen, speaks instead.'
      && c.ownvoice?.mark === 'warn' && /With the network away no English voice lives on this screen, so the browser chooses\. Add the English \(Australia\) speech pack\.$/.test(c.ownvoice.words), { a: a.ownvoice, b: b.ownvoice, c: c.ownvoice });
  });
}
// ---- end batch 49 ----

console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) console.log('failed:\n - ' + fails.join('\n - '));
console.log('errors:', errs.length ? '\n - ' + [...new Set(errs)].join('\n - ') : 'none');
await browser.close(); srv.close();
process.exit(fails.length ? 1 : 0);
