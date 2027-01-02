// "Will across the whole app" (0.33.3) and the owner's decisions of 14 Nov: one house voice for everything said aloud, with a
// daily allowance and a fallback each time; ready messages and the dinner call played from recordings; a child's page animated
// unless calm is chosen; bin night named for the night the bins go out.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4835] node scripts/tests/voice.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.json': 'application/json' };
const PORT = Number(process.env.PORT || 4835);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(req.method === 'HEAD' ? undefined : b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
// the screen's own voice is recorded, not heard
const SPY = () => { window.__said = []; try { speechSynthesis.speak = (u) => { window.__said.push(u.text); }; speechSynthesis.cancel = () => {}; } catch { /* no speech */ } };
const open = async (qs, { time = '2026-11-10T16:20', w = 1920, h = 1080, before = null, keep = false } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404|no-such/.test(m.text())) errs.push(m.text()); });
  await page.addInitScript(SPY); if (Array.isArray(before)) await page.addInitScript(before[0], before[1]); else if (before) await page.addInitScript(before);
  await page.clock.install({ time: new Date(`${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700);
  if (!keep) await page.evaluate(() => { window.__calls = []; window.__said = []; }); return page; };
const C = (page) => page.locator('family-hub-card'), K = (page) => page.locator('family-hub-card fh-kid'), M = (page) => page.locator('family-hub-card fh-music');
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re.source);
const said = (page) => page.evaluate(() => window.__said);
const used = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fh-voice-day') || '{}').n ?? 0);
const pin = async (page, root) => { for (const d of '1234') await root.locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(500); };
const JOBS = 'family-hub-card fh-kid .readme';
// (batch 14a) the same line is not said again within 3 s, nor while it is still being said: a line that taps a control twice on purpose runs the page's clock past both first
const past = (page) => page.clock.runFor(6000);

// 1. read-aloud on a child's page speaks in the house voice
{ const page = await open('look=glass&page=kid&kid=2&voice=1');
  await page.locator(JOBS).click(); await page.waitForTimeout(900);
  const t = await calls(page, /tts_get_url/);
  ok('with a house voice, read-aloud asks Home Assistant for that engine, voice and language', t.length === 1 && /"engine_id":"tts.demo_voice"/.test(t[0]) && /"voice":"demo-voice"/.test(t[0]) && /"language":"en"/.test(t[0]) && /"cache":true/.test(t[0]), t);
  ok('and the screen’s own voice stays quiet', (await said(page)).length === 0, await said(page));
  const n1 = await used(page);
  ok('the new phrase is counted against today’s allowance, once', n1 > 5, n1);
  await past(page); await page.locator(JOBS).click(); await page.waitForTimeout(900);
  ok('the same phrase again costs nothing more', await used(page) === n1 && (await calls(page, /tts_get_url/)).length === 2, await used(page));
  ok('the button stops showing that it is speaking when the words end', await page.locator(JOBS + '[data-speaking]').count() === 0);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2'); await page.locator(JOBS).click(); await page.waitForTimeout(500);
  ok('with no house voice set, the screen reads it itself, as before', (await calls(page, /tts_get_url/)).length === 0 && (await said(page)).length === 1, await said(page));
  await page.context().close(); }

// 2. the daily allowance, and what happens beyond it
{ const page = await open('look=glass&page=kid&kid=2&voice=1&vcap=5'); await page.locator(JOBS).click(); await page.waitForTimeout(600);
  ok('past the day’s allowance a new phrase is not sent to the engine: the screen’s own voice says it', (await calls(page, /tts_get_url/)).length === 0 && (await said(page)).length === 1 && await used(page) === 0, [await calls(page, /tts_get_url/), await said(page)]);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2&voice=1'); await page.locator(JOBS).click(); await page.waitForTimeout(900); const n = await used(page);
  // the allowance now stands exactly at what was used: nothing new fits, but what has been heard before still plays
  await page.evaluate(async (n) => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, voice: { ...c._config.voice, daily_chars: n } }); await c.updateComplete; window.__calls = []; window.__said = []; }, n);
  await past(page); await page.locator(JOBS).click(); await page.waitForTimeout(900);
  ok('a phrase heard before still plays in the house voice when the allowance is used up (Home Assistant kept the sound)', (await calls(page, /tts_get_url/)).length === 1 && (await said(page)).length === 0, await said(page));
  await K(page).locator('.avbtn').click(); await page.waitForTimeout(600);
  ok('a new phrase then falls to the screen’s own voice', (await calls(page, /tts_get_url/)).length === 1 && (await said(page)).length === 1, await said(page));
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2&voice=1'); await page.evaluate(() => { window.__ttsFail = true; }); await page.locator(JOBS).click(); await page.waitForTimeout(1200);
  ok('if the engine’s sound never arrives, the screen’s own voice says it and nothing is counted', (await said(page)).length === 1 && await used(page) === 0, [await said(page), await used(page)]);
  await page.evaluate(() => { window.__ttsFail = 'throw'; window.__said = []; }); await past(page); await page.locator(JOBS).click(); await page.waitForTimeout(700);
  ok('the same when Home Assistant refuses outright', (await said(page)).length === 1, await said(page));
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2&voice=1&vcount=1'); await page.locator(JOBS).click(); await page.waitForTimeout(900);
  const n = await used(page), st = await page.evaluate(() => document.querySelector('family-hub-card').hass.states['input_number.fh_voice_chars'].state);
  ok('with a shared counter, the count is written to Home Assistant so every screen shares one allowance', n > 0 && Number(st) === n, [n, st]);
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.hass = { ...c.hass, states: { ...c.hass.states, 'input_number.fh_voice_chars': { ...c.hass.states['input_number.fh_voice_chars'], state: '99999', last_changed: new Date().toISOString() } } }; await c.updateComplete; window.__calls = []; window.__said = []; });
  await K(page).locator('.avbtn').click(); await page.waitForTimeout(600);
  ok('another screen having used the allowance stops this one too', (await calls(page, /tts_get_url/)).length === 0 && (await said(page)).length === 1, await said(page));
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), d = new Date(Date.now() - 86400000 * 1.5).toISOString(); c.hass = { ...c.hass, states: { ...c.hass.states, 'input_number.fh_voice_chars': { ...c.hass.states['input_number.fh_voice_chars'], state: '99999', last_changed: d } } }; localStorage.removeItem('fh-voice-day'); await c.updateComplete; window.__calls = []; window.__said = []; });
  await past(page); await page.locator('family-hub-card fh-kid .seedone, family-hub-card fh-kid .avbtn').first().click(); await page.waitForTimeout(900);
  ok('yesterday’s count is not today’s: the allowance starts again each day', (await calls(page, /tts_get_url/)).length >= 1, await calls(page, /tts_get_url/));
  await page.context().close(); }

// 3. Call a room
const room = async (page, msg, typed = false) => { await M(page).getByRole('tab', { name: 'Call a room' }).click(); await M(page).getByRole('button', { name: 'Office' }).click();
  if (typed) await M(page).evaluate((m, t) => { m._callMsg = t; }, msg); else await M(page).getByRole('button', { name: msg }).click();
  await page.evaluate(() => { window.__calls = []; }); await M(page).getByRole('button', { name: 'Call', exact: true }).click(); await page.waitForTimeout(600); };
{ const page = await open('look=glass&page=music&voice=1'); await room(page, 'Time to leave – shoes on!');
  const pm = await calls(page, /media_player\.play_media|play_announcement/), sp = await calls(page, /tts\.speak|tts_get_url/);
  ok('a ready message is played from its recording, as an announcement', pm.length === 1 && /line-leave\.mp3/.test(pm[0]) && /"announce":true/.test(pm[0]), pm);
  ok('and nothing is sent to a voice engine for it', sp.length === 0, sp);
  ok('the toast says who is being called', /Calling Office/.test(await M(page).evaluate((m) => m._msg)), await M(page).evaluate((m) => m._msg));
  await page.context().close(); }
for (const [vf, why] of [['missing', 'the recording is not there'], ['none', 'no recordings are set']]) { const page = await open(`look=glass&page=music&voice=1&vfiles=${vf}`); await room(page, 'I love you!');
  const all = await calls(page, /media_player\.play_media|play_announcement|tts\.speak|tts_get_url/);
  ok(`when ${why}, the house voice says the line live`, all.some((c) => /tts_get_url/.test(c) && /tts.demo_voice/.test(c)) && all.some((c) => /play_announcement|tts\.speak tts\.demo_voice|tts\.speak .*demo/.test(c)) && !all.some((c) => /play_media/.test(c)) && !all.some((c) => /home_assistant_cloud/.test(c)), all);
  await page.context().close(); }
{ const page = await open('look=glass&page=music&voice=1'); await room(page, 'Uncle Kit is at the door', true);
  ok('a typed message still asks a parent first', await M(page).locator('fh-pin').count() === 1 && (await calls(page, /tts|play_/)).length === 0);
  await pin(page, M(page)); await page.waitForTimeout(500);
  const all = await calls(page, /media_player\.play_media|play_announcement|tts\.speak|tts_get_url/);
  ok('then it is spoken live in the house voice, and counted', all.some((c) => /tts_get_url/.test(c) && /tts.demo_voice/.test(c)) && !all.some((c) => /home_assistant_cloud/.test(c)) && await used(page) === 'Uncle Kit is at the door'.length, [all, await used(page)]);
  await page.context().close(); }
{ const page = await open('look=glass&page=music&voice=1&vcap=3'); await room(page, 'Uncle Kit is at the door', true); await pin(page, M(page)); await page.waitForTimeout(500);
  const all = await calls(page, /media_player\.play_media|play_announcement|tts\.speak|tts_get_url/);
  ok('past the allowance a typed call uses the built-in voice instead', all.length > 0 && all.every((c) => !/demo_voice/.test(c)) && all.some((c) => /home_assistant_cloud/.test(c)), all);
  await page.context().close(); }
{ const page = await open('look=glass&page=music&voice=1&vfiles=none'); await page.evaluate(() => { window.__ttsFail = true; }); await room(page, 'I love you!');
  const all = await calls(page, /play_announcement|tts\.speak|api\.tts_get_url/);
  ok('if the house voice’s sound never arrives (no credit, engine down), the call goes out in the built-in voice', all.some((c) => /home_assistant_cloud/.test(c)) && !all.some((c) => /tts\.speak tts\.demo_voice/.test(c)) && await used(page) === 0, all);
  ok('and the room is still told it was called', /Calling Office/.test(await M(page).evaluate((m) => m._msg)));
  await page.context().close(); }
{ const page = await open('look=glass&page=music'); await room(page, 'I love you!');
  const all = await calls(page, /media_player\.play_media|play_announcement|tts\.speak|tts_get_url/);
  ok('with no house voice set, Call a room speaks in the built-in voice exactly as before', all.length > 0 && all.every((c) => !/demo_voice|play_media/.test(c)) && all.some((c) => /home_assistant_cloud/.test(c)), all);
  await page.context().close(); }

// 4. the dinner call
const dinner = async (qs) => { const page = await open(qs); await page.evaluate(() => document.querySelector('family-hub-card')._dinnerGo()); await page.waitForTimeout(500); const c = await calls(page, /script\.turn_on/); await page.context().close(); return c; };
{ let c = await dinner('look=glass&page=planner&voice=1');
  ok('the dinner call tells the script which recording to play', c.length === 1 && /"fh_line":"dinner"/.test(c[0]) && /"fh_file":"media-source:\/\/media_source\/local\/line-dinner\.mp3"/.test(c[0]), c);
  c = await dinner('look=glass&page=planner&voice=1&vfiles=missing');
  ok('when the recording is missing it says so (an empty fh_file), so the script speaks the line instead', c.length === 1 && /"fh_file":""/.test(c[0]), c);
  c = await dinner('look=glass&page=planner');
  ok('with no house voice the script is called as before, with nothing added', c.length === 1 && !/variables/.test(c[0]), c); }

// 5. Ask speaks in the house voice unless it has its own
{ const page = await open('look=glass&page=planner&voice=1'); await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'chat'; }); await page.waitForTimeout(600);
  const p = await page.evaluate(() => { const c = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-chat'); return c ? [c.tts, c.ttsVoice, c.ttsLanguage] : null; });
  ok('Ask takes the house voice when it has none of its own', p && p[0] === 'tts.demo_voice' && p[1] === 'demo-voice' && p[2] === 'en', p);
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, chat: { ...c._config.chat, tts: 'tts.other', tts_voice: 'nova' } }); await c.updateComplete; });
  const o = await page.evaluate(() => { const c = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-chat'); return [c.tts, c.ttsVoice, c.ttsLanguage]; });
  ok('and keeps its own when one is set', o[0] === 'tts.other' && o[1] === 'nova' && o[2] === '', o);
  await page.context().close(); }
{ const page = await open('look=glass&page=planner');
  const bad = await page.evaluate(() => { const el = document.createElement('family-hub-card'), c = document.querySelector('family-hub-card')._config; const t = (v) => { try { el.setConfig({ ...c, voice: v }); return ''; } catch (e) { return String(e.message); } }; return [t({ tts: 'nope' }), t({ tts: 'tts.x', files: 'a.mp3' }), t({ tts: 'tts.x', daily_chars: -1 }), t({ tts: 'tts.x', count: 'sensor.x' }), t({ tts: 'tts.x', voice: 'v', language: 'en', files: 'media-source://media_source/local/l-{line}.mp3', daily_chars: 100, count: 'input_number.n' })]; });
  ok('a voice setting that cannot work is refused in words; a good one is accepted', bad.slice(0, 4).every((m) => /^Family Hub: voice/.test(m)) && bad[4] === '', bad);
  await page.context().close(); }

// 6. a child's page is animated unless calm is chosen (the owner, 14 Nov)
for (const look of ['glass', 'fridge', 'orbit', 'sports']) { const page = await open(`look=${look}&page=kid&kid=0`); const kid = K(page);
  ok(`${look}: a child’s page starts animated, not calm`, await C(page).evaluate((c) => !c.shadowRoot.querySelector('.fh').hasAttribute('data-calm')));
  await kid.locator('.job.row', { hasText: 'Unpack the dishwasher' }).click(); await page.waitForTimeout(120);
  const fly = await kid.locator('.marble.fly').count();
  ok(`${look}: with nothing chosen, the marble flies from the ticked family job to the jar`, fly === 1 && (await calls(page, /script\.fh_add_points .*"jar":1/)).length === 1, fly);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=0', { before: () => { try { localStorage.setItem('family-hub-kid-riley', JSON.stringify({ calm: true })); } catch { /* blocked */ } } }); const kid = K(page);
  ok('calm stays a choice: a child who has chosen it has a calm page', await C(page).evaluate((c) => c.shadowRoot.querySelector('.fh').hasAttribute('data-calm')));
  await kid.locator('.job.row', { hasText: 'Unpack the dishwasher' }).click(); await page.waitForTimeout(200);
  ok('and for him nothing flies; the marble is still added', await kid.locator('.marble.fly').count() === 0 && (await calls(page, /script\.fh_add_points .*"jar":1/)).length === 1);
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, calm: false }); await c.updateComplete; });
  ok('his choice holds even where an older configuration says “never”', await C(page).evaluate((c) => c.shadowRoot.querySelector('.fh').hasAttribute('data-calm')));
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=0&calm=1');
  ok('“Everywhere” still calms a child’s page', await C(page).evaluate((c) => c.shadowRoot.querySelector('.fh').hasAttribute('data-calm')));
  await page.context().close();
  const s = await open('look=glass&page=planner&sheet=settings&pane=children'); const S = s.locator('fh-settings');
  ok('Settings shows calm as off for a child until it is chosen', await S.getByRole('switch', { name: 'Calm mode' }).getAttribute('aria-checked') === 'false');
  await s.context().close();
  const hs = await open('look=glass&page=planner&sheet=settings&pane=screen'); const H = hs.locator('fh-settings');
  const opts = await H.getByRole('group', { name: 'Calm mode' }).locator('button').evaluateAll((els) => els.map((e) => e.textContent.trim() + (e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-checked') === 'true' ? '*' : '')));
  ok('the house setting offers “Each child chooses” or “Everywhere”', opts.join('|') === 'Each child chooses*|Everywhere', opts);

  // 7. bin night says what it means (Settings, Household since the layout of 29 Nov)
  await H.locator('.snav button[data-pane="house"]').click(); await hs.waitForTimeout(300);
  const g = H.getByRole('group', { name: 'Night the bins go out' });
  ok('Settings asks for the night the bins go out', await g.count() === 1 && (await g.locator('[aria-pressed="true"]').innerText()).trim() === 'Mon' && await H.getByRole('group', { name: 'Collection day' }).count() === 0);
  const txt = await H.evaluate((el) => el.shadowRoot.textContent.replace(/\s+/g, ' '));
  ok('and spells out the morning after', /Out on Monday night, collected Tuesday morning\./.test(txt), (/Out on[^.]*\./.exec(txt) ?? [''])[0]);
  await g.getByRole('button', { name: 'Thu' }).click(); await hs.waitForTimeout(150);
  ok('the words follow the choice', /Out on Thursday night, collected Friday morning\./.test(await H.evaluate((el) => el.shadowRoot.textContent.replace(/\s+/g, ' '))));
  await hs.context().close(); }
{ // Monday 9 November 2026 is bin night in the preview (day 1)
  const mon = await open('look=glass&page=planner', { time: '2026-11-09T17:30' });
  // the header says only its most urgent thing: with no medicine due, that is the bins
  await mon.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, meds: [] }); await c.updateComplete; }); await mon.waitForTimeout(200);
  ok('on Monday evening the planner’s header says the bins go out tonight', /Bins tonight/.test(await C(mon).evaluate((c) => c.shadowRoot.querySelector('.cap[data-kind="bin"]')?.textContent ?? '')), await C(mon).evaluate((c) => c.shadowRoot.querySelector('.cap[data-kind="bin"]')?.getAttribute('aria-label')));
  ok('the screensaver line says tonight', (await C(mon).evaluate((c) => c._artLines())).some((l) => /^Bins out tonight: /.test(l)), await C(mon).evaluate((c) => c._artLines()));
  await C(mon).evaluate((c) => { c._sheet = 'sitter'; }); await mon.waitForTimeout(500);
  ok('House info says tonight', /Bin night\s*Tonight/.test(await C(mon).evaluate((c) => c.shadowRoot.querySelector('.sheet').textContent.replace(/\s+/g, ' '))));
  await mon.context().close();
  const sun = await open('look=glass&page=planner&sheet=sitter', { time: '2026-11-08T15:00' });
  ok('on Sunday the screensaver line says tomorrow night', (await C(sun).evaluate((c) => c._artLines())).some((l) => /^Bins out tomorrow night: /.test(l)), await C(sun).evaluate((c) => c._artLines()));
  ok('and House info names Monday night', /Bin night\s*Monday night/.test(await C(sun).evaluate((c) => c.shadowRoot.querySelector('.sheet').textContent.replace(/\s+/g, ' '))), (/Bin night.{0,40}/.exec(await C(sun).evaluate((c) => c.shadowRoot.querySelector('.sheet').textContent.replace(/\s+/g, ' '))) ?? [''])[0]);
  await sun.context().close();
  const tue = await open('look=glass&page=planner', { time: '2026-11-10T07:00' });
  ok('on Tuesday morning, collection day, nothing says the bins go out today', await C(tue).evaluate((c) => !c.shadowRoot.querySelector('.cap[data-kind="bin"]') && !c._artLines().some((l) => /Bins out to(night|morrow)/.test(l)) && c._bins(new Date()).night.getDay() === 1));
  await tue.context().close(); }

// 8. a list of voices, one in use (0.34.1): everything follows the choice, and Home Assistant's side is kept in step
{ const page = await open('look=glass&page=kid&kid=2&voice=1&voices=Robin', { keep: true }); await page.waitForTimeout(400);
  const sync = await calls(page, /input_text\.set_value|pipeline\/update/);
  ok('on loading, the voice in use is copied to Home Assistant’s helper', sync.some((c) => /input_text\.fh_voice_id/.test(c) && /demo-robin/.test(c)), sync);
  ok('and its recordings: this voice has none, so that helper is emptied', sync.some((c) => /input_text\.fh_voice_files/.test(c) && /"value":""/.test(c)), sync);
  ok('and Ask’s pipeline is given the same voice', sync.some((c) => /pipeline\/update/.test(c) && /"tts_voice":"demo-robin"/.test(c) && /"pipeline_id":"demo"/.test(c) && /"conversation_engine"/.test(c)), sync.filter((c) => /pipeline/.test(c)));
  await page.locator(JOBS).click(); await page.waitForTimeout(600);
  const c = await calls(page, /tts_get_url/);
  ok('read-aloud speaks in the voice in use', c.length >= 1 && c.every((x) => /"voice":"demo-robin"/.test(x)), c.slice(0, 1));
  await page.evaluate(() => { (window.__calls ??= []).length = 0; document.querySelector('family-hub-card').requestUpdate(); }); await page.waitForTimeout(400);
  ok('once in step, nothing is written again', (await calls(page, /input_text\.set_value|pipeline\/update/)).length === 0);
  await page.context().close(); }
{ let c = await dinner('look=glass&page=planner&voice=1&voices=Robin');
  ok('the dinner call in a voice with no recording sends no file and names the voice, so the script speaks it', c.length === 1 && /"fh_file":""/.test(c[0]) && /"fh_voice":"demo-robin"/.test(c[0]), c);
  c = await dinner('look=glass&page=planner&voice=1&voices=Wren');
  ok('and in a voice that has recordings it sends that voice’s recording', c.length === 1 && /line-dinner\.mp3/.test(c[0]), c); }
{ const page = await open('look=glass&page=music&voice=1&voices=Robin'); await room(page, 'Time to leave – shoes on!');
  const sp = await calls(page, /tts_get_url/), pl = await calls(page, /play_media|play_announcement/);
  ok('Call a room: a ready message in a voice with no recording is spoken live in that voice', sp.some((x) => /demo-robin/.test(x)) && !pl.some((x) => /line-leave/.test(x)), [sp.slice(0, 1), pl.slice(0, 1)]);
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&voice=1&voices=Wren&sheet=settings&pane=music'); await page.waitForTimeout(500);
  const S = page.locator('fh-settings'), box = S.locator('[data-voice]');
  ok('Settings, Sound and music has "The house voice" with every named voice', await box.count() === 1 && (await box.getByRole('button').allInnerTexts()).join(',') === 'Wren,Robin', await box.getByRole('button').allInnerTexts().catch(() => []));
  ok('the one in use is marked, and its recordings are mentioned', await box.getByRole('button', { name: 'Wren' }).getAttribute('aria-pressed') === 'true' && /Wren has recordings/.test(await box.innerText()));
  await box.getByRole('button', { name: 'Robin' }).click(); await page.waitForTimeout(250);
  const d = await page.evaluate(() => { const v = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._draft.voice; return [v.use, v.voices.length, v.voices[0].files]; });
  ok('choosing another changes only which is in use: both voices and the first one’s recordings stay', d[0] === 'Robin' && d[1] === 2 && /line-\{line\}/.test(d[2]), d);
  ok('and the words say this one is spoken fresh', /Robin has no recordings/.test(await box.innerText()));
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&voice=1');
  ok('with no list of voices Settings shows no choice', await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'settings'; await c.updateComplete; await new Promise((r) => setTimeout(r, 500)); return !c.shadowRoot.querySelector('fh-settings')?.shadowRoot?.querySelector('[data-voice]') && !c.shadowRoot.querySelector('fh-settings')?.querySelector?.('[data-voice]'); }));
  const bad = await page.evaluate(() => { const el = document.createElement('family-hub-card'), c = document.querySelector('family-hub-card')._config; const t = (v) => { try { el.setConfig({ ...c, voice: { tts: 'tts.x', ...v } }); return ''; } catch (e) { return String(e.message); } };
    return [t({ voices: [] }), t({ voices: [{ name: 'A' }] }), t({ voices: [{ name: 'A', voice: '1' }, { name: 'a', voice: '2' }] }), t({ voices: [{ name: 'A', voice: '1' }], use: 'B' }), t({ sync: { voice: 'sensor.x' } }), t({ voices: [{ name: 'A', voice: '1', files: 'm-{line}.mp3' }, { name: 'B', voice: '2' }], use: 'B', sync: { voice: 'input_text.a', files: 'input_text.b', pipeline: true } })]; });
  ok('a list of voices that cannot work is refused in words; a good one is accepted', bad.slice(0, 5).every((m) => /^Family Hub: /.test(m)) && bad[5] === '', bad);
  await page.context().close(); }

// 9. (batch 14a, R-053) the youngest hears it: one line a tap, and a failure said at once. The tests read what is handed to a voice
// (the speech stand-in's own record, and the card's kept log, window.__fhSaid) and play nothing.
const SPOKE = (vs) => { window.__spoke = []; window.__cancels = 0;
  if (vs) { const list = vs; window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => list, addEventListener() {}, cancel() { window.__cancels++; }, speak(u) { window.__lastU = u; window.__spoke.push({ text: u.text, voice: u.voice?.name ?? '', at: Date.now() }); } } }); }
  else try { speechSynthesis.speak = (u) => { window.__lastU = u; window.__spoke.push({ text: u.text, voice: u.voice?.name ?? '', at: Date.now() }); }; speechSynthesis.cancel = () => { window.__cancels++; }; } catch { /* no speech */ } };
const spoke = (page) => page.evaluate(() => window.__spoke);
const handed = (page) => page.evaluate(() => (window.__fhSaid ?? []).filter((l) => l.path !== 'repeat' && l.path !== 'muted').map((l) => ({ text: l.text, path: l.path, cut: l.cut, touch: l.touch })));
// Home Assistant held away, and its sound request never answers
const awayHung = (page) => page.evaluate(async () => { window.__haDown(true); await new Promise((r) => setTimeout(r, 80)); const c = document.querySelector('family-hub-card'), h = c.hass, real = h.callApi;
  c.hass = { ...h, callApi: (m, p, b) => p === 'tts_get_url' ? new Promise(() => {}) : real.call(h, m, p, b) }; await c.updateComplete; window.__spoke = []; window.__cancels = 0; });
const NOW = 'family-hub-card fh-kid .pic.big';
// timing lines pause the page's clock: a line handed before any page time has passed was handed at once, however busy the machine
const still = async (page) => { const t = await page.evaluate(() => Date.now()); await page.clock.pauseAt(t + 50); return page.evaluate(() => Date.now()); };
const open14 = (qs, o = {}) => open(qs, { ...o, before: o.before ?? (() => {}) }).then(async (page) => { await page.evaluate(() => { window.__spoke = []; window.__cancels = 0; }); return page; });
{ const page = await open14('look=glass&page=kid&kid=2&calm=1&voice=1', { before: SPOKE });
  await awayHung(page); const t0 = await still(page); await page.locator(NOW).click(); await page.waitForTimeout(400); await page.clock.runFor(300);
  const s = await spoke(page);
  ok('14a: Home Assistant away (its sound never answering): a tap on his job hands one line within 500 ms, and it asks for a parent', s.length === 1 && /parent/.test(s[0].text) && s[0].at - t0 < 500, s.map((x) => [x.text, x.at - t0]));
  await page.clock.runFor(Math.max(4000, s[0]?.text.length * 110) + 3300); await page.locator(NOW).click(); await page.waitForTimeout(400);
  const s3 = await spoke(page);
  ok('14a: a line with no button of its own counts as said only up to its bound: the same tap after it hands the line again', s3.length === 2 && s3[1].text === s3[0].text, s3.length);
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=2&calm=1&voice=1', { before: SPOKE });
  await awayHung(page); const t0 = await still(page); await page.locator(JOBS).click(); await page.waitForTimeout(400); await page.clock.runFor(300);
  const s = await spoke(page);
  ok('14a: …and a spoken button is heard within 500 ms, not after the house voice’s six seconds', s.length === 1 && s[0].at - t0 < 500, s.map((x) => x.at - t0));
  await page.clock.runFor(2300); await page.locator(JOBS).click(); await page.waitForTimeout(400); await page.clock.runFor(300);
  const s2 = await spoke(page);
  ok('14a: a second tap 3 s later does not hold the line back again: one line, handed within 500 ms of the first tap', s2.length === 1 && s2[0].at - t0 < 500, s2.map((x) => x.at - t0));
  await page.context().close(); }
{ const vs = [{ name: 'Online (Australia)', lang: 'en-AU', localService: false, voiceURI: 'online', default: true }, { name: 'On the screen (Britain)', lang: 'en-GB', localService: true, voiceURI: 'local', default: false }];
  const page = await open14('look=glass&page=kid&kid=2&calm=1', { before: [SPOKE, vs] });
  await awayHung(page); await page.locator(JOBS).click(); await page.waitForTimeout(500);
  const s = await spoke(page);
  ok('14a: with Home Assistant away the line goes to a voice that lives on the screen, never one made on the internet', s.length === 1 && s[0].voice === 'On the screen (Britain)', s);
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=2&calm=1', { before: SPOKE });
  await awayHung(page); for (let i = 0; i < 5; i++) { await page.locator(NOW).click(); await page.waitForTimeout(400); }
  const s = await spoke(page);
  ok('14a: five taps on his job 400 ms apart start the failure line once', s.length === 1 && /parent/.test(s[0].text), s.map((x) => x.text));
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=2&calm=1', { before: SPOKE });
  for (let i = 0; i < 5; i++) { await page.locator(JOBS).click(); await page.waitForTimeout(350); }
  const s = await spoke(page);
  ok('14a: five taps in 2 s on one speaking control hand the voice one line', s.length === 1, s.length);
  // the voice says it has ended: a tap within 3 s is still refused, and still marks the control
  await page.evaluate(() => window.__lastU?.onend?.({})); await page.waitForTimeout(100);
  const was = await page.locator(JOBS + '[data-speaking]').count(); await page.locator(JOBS).click();
  const busy = await page.locator(JOBS + '[data-speaking]').count(), s2 = await spoke(page);
  ok('14a: after the line ends, a tap within 3 s hands nothing again but the control shows the press was taken', was === 0 && busy === 1 && s2.length === 1, [was, busy, s2.length]);
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=2&calm=1', { before: SPOKE });
  await page.locator(JOBS).click(); await page.waitForTimeout(200); const first = await spoke(page);
  const bound = Math.max(4000, (first[0]?.text.length ?? 0) * 110) + 300; await page.clock.runFor(bound);
  await page.locator(JOBS).click(); await page.waitForTimeout(300);
  const s = await spoke(page);
  ok('14a (a guard): a voice that never says it has ended: a tap after the bound hands the line again', s.length === 2 && s[1].text === s[0].text, [s.length, bound]);
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=2&calm=1', { before: SPOKE });
  const t0 = await page.evaluate(() => Date.now()); await page.locator(NOW).click(); await page.waitForTimeout(200);
  await page.clock.runFor(1300); await page.locator(NOW).click(); await page.clock.runFor(1000); await page.locator(NOW).click(); await page.waitForTimeout(300);
  const s = await spoke(page), c = await page.evaluate(() => window.__cancels);
  const tick = s.filter((x) => /Done!/.test(x.text));
  ok('14a (a guard): tick his Now job and tap the held card at 1.5 and 2.5 s: the tick’s line once, and nothing after it to cut it short', tick.length === 1 && s.length === 1 && s.indexOf(tick[0]) === 0, [s.map((x) => x.text), c]);
  const h = await handed(page), tl = h.filter((l) => /Done!/.test(l.text));
  ok('14a: the kept log holds that line once, asked for by a touch, not cut short', tl.length === 1 && tl[0].touch && h.every((l) => !l.cut), h);
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=2&calm=1', { before: SPOKE });
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), h = c.hass, real = h.callService; c.hass = { ...h, callService: (d, sv, data, t) => d === 'todo' && sv === 'update_item' ? Promise.reject(new Error('refused')) : real.call(h, d, sv, data, t) }; await c.updateComplete; window.__spoke = []; });
  await page.locator(NOW).click(); await page.waitForTimeout(600);
  const s = await spoke(page);
  ok('14a: a tick that did not save is said: “That didn’t work. Try again, or ask a parent.”', s.length >= 1 && s[s.length - 1].text === 'That didn’t work. Try again, or ask a parent.', s.map((x) => x.text));
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=0&calm=1', { before: SPOKE });
  await awayHung(page); await page.locator('family-hub-card fh-kid .job.row .hit').first().click(); await page.waitForTimeout(600);
  const s = await spoke(page), msg = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._msg);
  ok('14a (a guard): a reader’s page prints the failure and speaks nothing', s.length === 0 && /isn.t answering/.test(msg), [s.length, msg]);
  await page.context().close(); }
// the standing test (kept by every later batch that adds a spoken line: 14b, 15, 33, 40, 41): every control on the youngest's page,
// by day, in wind-down and with Home Assistant away, hands the voice at most one line a tap
for (const [when, time, away] of [['by day', '2026-11-10T16:20', false], ['in wind-down', '2026-11-10T19:10', false], ['with Home Assistant away', '2026-11-10T16:20', true]]) {
  const page = await open14('look=glass&page=kid&kid=2&calm=1', { time, before: SPOKE }); if (away) await awayHung(page);
  const n = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelectorAll('button:not([disabled])').length);
  const bad = []; let tapped = 0;
  for (let i = 0; i < Math.min(n, 30); i++) {
    const btn = await page.evaluateHandle((i) => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelectorAll('button:not([disabled])')][i], i);
    const el = btn.asElement(); if (!el || !(await el.isVisible().catch(() => false))) continue;
    const name = await el.evaluate((b) => b.getAttribute('aria-label') || b.textContent.trim().slice(0, 30));
    await page.evaluate(() => { window.__spoke = []; }); if (!(await el.click({ timeout: 1500 }).then(() => true, () => false))) { await page.keyboard.press('Escape'); continue; } tapped++; await page.waitForTimeout(250); await page.clock.runFor(1500);
    const s = await spoke(page); if (s.length > 1) bad.push(`${name}: ${s.map((x) => x.text).join(' | ')}`);
    await page.keyboard.press('Escape'); await page.clock.runFor(3200);
  }
  ok(`14a standing: ${when}, each tap on his page hands the voice at most one line`, bad.length === 0 && tapped > 4, bad.length ? bad : tapped);
  await page.context().close(); }
{ const page = await open14('look=glass&page=morning&calm=1', { time: '2026-11-10T07:10', before: SPOKE });
  // his column: the youngest is the preview's Max, the board's third column; his job three times (a tick, then the held card), then his name (it opens his page)
  const bad = []; let tapped = 0;
  for (const sel of ['.jobbtn', '.jobbtn', '.jobbtn', '.khead']) { const b = page.locator(`family-hub-card fh-morning button${sel}[aria-label^="Max"]`).first();
    await page.evaluate(() => { window.__spoke = []; }); if (!(await b.click({ timeout: 1500, force: true }).then(() => true, () => false))) continue; tapped++; await page.waitForTimeout(250); await page.clock.runFor(1500);
    const s = await spoke(page); if (s.length > 1) bad.push(s.map((x) => x.text).join(' | ')); await page.clock.runFor(3200); }
  ok('14a standing: his column of the morning board, each tap hands the voice at most one line', bad.length === 0 && tapped === 4, bad.length ? bad : tapped);
  await page.context().close(); }
// (batch 15, R-050) the standing test's controls of the pad: on his page a tap on his cog opens his pad, which hands the voice exactly one line,
// "This one is for a parent."; a key typed on it and its back arrow hand nothing; a tap on the Undo arrow (once a job is ticked) only prints
{ const page = await open14('look=glass&page=kid&kid=2&calm=1', { time: '2026-11-10T18:30', before: SPOKE });
  const bad = []; let tapped = 0;
  const tap = async (loc, max, what) => { await page.evaluate(() => { window.__spoke = []; }); if (!(await loc.click({ timeout: 1500 }).then(() => true, () => false))) return; tapped++; await page.waitForTimeout(250); await page.clock.runFor(1500);
    const s = await spoke(page); if (s.length > max.n || (max.text && s.length && s[0].text !== max.text)) bad.push(`${what}: ${s.map((x) => x.text).join(' | ') || 'nothing'}`); };
  await tap(page.locator('family-hub-card header [data-act="looks"]'), { n: 1, text: 'This one is for a parent.' }, 'his cog');
  const one = await page.evaluate(() => (window.__fhSaid ?? []).filter((l) => l.text === 'This one is for a parent.' && l.path !== 'repeat').length);
  await tap(page.locator('family-hub-card fh-pin').getByRole('button', { name: '5', exact: true }), { n: 0 }, 'a key on his pad');
  await tap(page.locator('family-hub-card fh-pin [data-act="pin-cancel"]'), { n: 0 }, 'the pad’s back arrow');
  await page.clock.runFor(3200); await page.locator(NOW).click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(300); await page.clock.runFor(7000);
  await tap(page.locator('family-hub-card fh-kid [data-act="undo-hold"]'), { n: 0 }, 'the Undo arrow');
  ok('15 standing: his cog’s pad hands the voice “This one is for a parent.” once; its keys, its back arrow and a tap on the Undo arrow hand nothing', bad.length === 0 && tapped === 4 && one === 1, bad.length ? bad : { tapped, one });
  await page.context().close(); }
// 10. (batch 14b, R-053, R-038) the board says what his page says, the last job of a block is one line, and the jar has his own line
const BOARD = (page) => page.locator('family-hub-card fh-morning button.jobbtn[aria-label^="Max"]').first();
const tickNow = async (page) => { await page.evaluate(() => { window.__spoke = []; }); await page.locator(NOW).click(); await page.waitForTimeout(300); await page.clock.runFor(8000); await page.waitForTimeout(200); return spoke(page); };
// two of his bedtime jobs ticked through Home Assistant, as another screen would, so the third is his last
const preTick = (page, names) => page.evaluate(async (names) => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid');
  for (const x of k._chores.filter((x) => names.includes(x.summary))) await c.hass.callService('todo', 'update_item', { item: x.uid, status: 'completed' }, { entity_id: 'todo.max_chores' });
  await new Promise((r) => setTimeout(r, 300)); window.__spoke = []; }, names);
{ const page = await open14('look=glass&page=morning&calm=1', { time: '2026-11-10T07:10', before: SPOKE });
  await awayHung(page); await BOARD(page).click({ force: true }); await page.waitForTimeout(300); await page.clock.runFor(1500);
  const s = await spoke(page);
  ok('14b: with Home Assistant away, a tap in his column of the board hands the voice one line, and it asks for a parent', s.length === 1 && /parent/.test(s[0].text), s.map((x) => x.text));
  await page.context().close(); }
{ const page = await open14('look=glass&page=morning&calm=1&approve=1&jobsfrom=10', { time: '2026-11-10T07:10', before: SPOKE });
  await BOARD(page).click({ force: true }); await page.waitForTimeout(600); await page.clock.runFor(1500);
  const s = await spoke(page);
  ok('14b: a job in his column of the board that goes to a parent’s phone hands one line: “Breakfast. I have asked a parent to check.”', s.length === 1 && s[0].text === 'Breakfast. I have asked a parent to check.', s.map((x) => x.text));
  await page.context().close(); }
{ const page = await open14('look=glass&page=morning&calm=1', { time: '2026-11-10T07:10', before: SPOKE });
  await BOARD(page).click({ force: true }); await page.waitForTimeout(600); await page.clock.runFor(8000);
  const s = await spoke(page);
  ok('14b: his last morning job on the board hands one line, his page’s own, with the morning’s end in it', s.length === 1 && s[0].text === 'Breakfast. Done! Here’s a star! You did your whole morning, Max!', s.map((x) => x.text));
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=2&calm=1', { time: '2026-11-10T09:30', before: SPOKE });
  const s = await tickNow(page);
  ok('14b: on his page the morning’s last job hands exactly one line, and it says “whole morning”', s.length === 1 && /whole morning/.test(s[0].text) && /^Breakfast\. Done!/.test(s[0].text), s.map((x) => x.text));
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=2&calm=1', { time: '2026-11-10T16:20', before: SPOKE });
  const s = await tickNow(page);
  ok('14b: after school the last job hands exactly one line, with both “star” and “All done”', s.length === 1 && /star/.test(s[0].text) && /All done, Max!/.test(s[0].text), s.map((x) => x.text));
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=2&calm=1', { time: '2026-11-10T19:10', before: SPOKE });
  await preTick(page, ['Bath', 'Teeth']); const s = await tickNow(page);
  ok('14b: at bedtime, in wind-down, the last job hands exactly one line: “All ready for bed” in it, no “star”', s.length === 1 && /All ready for bed/.test(s[0].text) && !/star/i.test(s[0].text), s.map((x) => x.text));
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=2&calm=1', { time: '2026-11-10T16:20', before: SPOKE });
  await page.locator(NOW).click(); await page.waitForTimeout(200);
  // on the page's own clock from the tick: taps at 1.5 and 2.5 s (the held card is deaf to them), then past the hold's end
  await page.clock.runFor(1500); await page.locator(NOW).click(); await page.clock.runFor(1000); await page.locator(NOW).click(); await page.waitForTimeout(200); await page.clock.runFor(6000); await page.waitForTimeout(200);
  const h = await handed(page), done = h.filter((l) => /Done!/.test(l.text));
  ok('14b: tick the last job and tap the held card at 1.5 and 2.5 s: the joined line is in the log once, not cut short, and nothing follows it', done.length === 1 && /All done/.test(done[0].text) && h.length === 1 && !done[0].cut, h);
  await page.context().close(); }
for (const [when, time] of [['by day', '2026-11-10T16:20'], ['in wind-down', '2026-11-10T19:10']]) {
  const page = await open14('look=glass&page=kid&kid=2&calm=1', { time, before: SPOKE });
  await page.locator('family-hub-card fh-kid button.jar').click(); await page.waitForTimeout(400);
  const s = await spoke(page);
  ok(`14b: ${when}, a tap on the jar says his own line: “This is the family jar. When it is full, we all get the treat.”`, s.length === 1 && s[0].text === 'This is the family jar. When it is full, we all get the treat.', s.map((x) => x.text));
  await page.context().close(); }
// the block's end waits for the last save: two morning jobs on the board, the first one's save held back by Home Assistant
const holdSave = (page, job, fail) => page.evaluate(async ([job, fail]) => { const c = document.querySelector('family-hub-card'), h = c.hass, real = h.callService;
  const m = c.shadowRoot.querySelector('fh-morning'), it = (m._items['todo.max_chores'] ?? []).find((x) => x.summary === job);
  await real.call(h, 'todo', 'update_item', { item: it.uid, status: 'needs_action' }, { entity_id: 'todo.max_chores' });
  c.hass = { ...h, callService: (d, sv, data, t) => d === 'todo' && sv === 'update_item' && data.item === it.uid && data.status === 'completed' ? new Promise((ok, no) => { window.__release = () => (fail ? no(new Error('refused')) : real.call(h, d, sv, data, t).then(ok, no)); }) : real.call(h, d, sv, data, t) };
  await c.updateComplete; await new Promise((r) => setTimeout(r, 300)); window.__spoke = []; }, [job, fail]);
for (const fail of [false, true]) {
  const page = await open14('look=glass&page=morning&calm=1', { time: '2026-11-10T07:10', before: SPOKE }); await holdSave(page, 'Shoes on', fail);
  await BOARD(page).click({ force: true }); await page.waitForTimeout(300); await page.clock.runFor(6500); await page.waitForTimeout(300); // Shoes on, its save held; then past its hold
  await BOARD(page).click({ force: true }); await page.waitForTimeout(400); await page.clock.runFor(1000); // Breakfast, saved at once
  const before = (await spoke(page)).map((x) => x.text);
  await page.evaluate(() => window.__release()); await page.waitForTimeout(400); await page.clock.runFor(4000);
  const s = (await spoke(page)).map((x) => x.text), end = s.filter((t) => /whole morning/.test(t));
  if (!fail) ok('14b: with an earlier tick’s save still on its way, the board says the morning’s end once, with the last save, not before', before.every((t) => !/whole morning/.test(t)) && end.length === 1 && s[s.length - 1] === end[0], s);
  else ok('14b: …and when that save fails, the morning’s end is never said, and the failure is', s.every((t) => !/whole morning/.test(t)) && s.some((t) => /didn’t work/.test(t)), s);
  await page.context().close(); }
// a reader (a child who reads) hears nothing new: on the board, Home Assistant away and a last morning job; and at his jar
{ const page = await open14('look=glass&page=morning&calm=1', { time: '2026-11-10T07:10', before: SPOKE });
  const R = page.locator('family-hub-card fh-morning button.jobbtn[aria-label^="Riley"]').first();
  await R.click({ force: true }); await page.waitForTimeout(400); await page.clock.runFor(6500); const s1 = await spoke(page);
  await awayHung(page); await page.clock.runFor(1000); await page.locator('family-hub-card fh-morning button.jobbtn[aria-label^="Charlie"]').first().click({ force: true }); await page.waitForTimeout(400); await page.clock.runFor(1500);
  const s2 = await spoke(page);
  ok('14b (a guard): a reader’s column of the board speaks nothing: his last morning job, or a tap with Home Assistant away', s1.length === 0 && s2.length === 0, [s1, s2].map((s) => s.map((x) => x.text)));
  await page.context().close(); }
{ const page = await open14('look=glass&page=kid&kid=0&calm=1', { before: SPOKE });
  await page.locator('family-hub-card fh-kid button.jar').click(); await page.waitForTimeout(400);
  const s = await spoke(page);
  ok('14b (a guard): a reader’s jar opens how it fills and speaks nothing', s.length === 0 && await page.locator('family-hub-card fh-kid .jarwhy').count() === 1, s.map((x) => x.text));
  await page.context().close(); }
// the standing test, with what 14b adds: his column of the board with Home Assistant away, and with his jobs going to a parent's phone
for (const [when, qs, away] of [['with Home Assistant away', '', true], ['with his jobs going to a parent’s phone', '&approve=1&jobsfrom=10', false]]) {
  const page = await open14('look=glass&page=morning&calm=1' + qs, { time: '2026-11-10T07:10', before: SPOKE }); if (away) await awayHung(page);
  const bad = []; let tapped = 0;
  for (const sel of ['.jobbtn', '.jobbtn', '.jobbtn']) { const b = page.locator(`family-hub-card fh-morning button${sel}[aria-label^="Max"]`).first();
    await page.evaluate(() => { window.__spoke = []; }); if (!(await b.click({ timeout: 1500, force: true }).then(() => true, () => false))) continue; tapped++; await page.waitForTimeout(400); await page.clock.runFor(1500);
    const s = await spoke(page); if (s.length > 1) bad.push(s.map((x) => x.text).join(' | ')); await page.clock.runFor(3200); }
  ok(`14b standing: his column of the morning board ${when}, each tap hands the voice at most one line`, bad.length === 0 && tapped === 3, bad.length ? bad : tapped);
  await page.context().close(); }
// 11. (batch 41, R-057) the walk of the youngest's page: in each of its states every button has a picture at least as large as the faces
// (measured; an emoji inside a line of words does not count) and a tap hands the voice one line, and the voice never receives an emoji.
// Two controls are a parent's and stay silent by batch 15's rule: the Undo arrow (a tap only prints) and a done job in a parent's list
// (deaf to a tap). Every later batch that adds words or a control to his page adds its state here.
const WALK = (k, [st, base]) => { const c = document.querySelector('family-hub-card');
  if (c._sheet) c._sheet = ''; k._feel = ''; k._jarOpen = false; k._spend = ''; k._studio = false; k._pinAsk = null; k._tab = 'week'; k._tabPicked = false;
  k._showAll = false; k._showAllByParent = false; k._visit = false; k._held = ''; if (k._notes.length && st !== 'note') k._notes = [];
  if (st === 'my stars' || st === 'spend') { k._tab = 'rewards'; k._tabPicked = true; }
  if (st === 'spend') k._spend = 'Choose Friday dinner';
  if (st === 'coming up') { k._tab = 'week'; k._tabPicked = true; }
  if (st === 'open jar') k._jarOpen = true;
  if (st.startsWith('face ')) k._feel = st.slice(5);
  if (st === 'note') k._notes = [{ id: 'n41', text: 'A note from a parent, well done.' }];
  // (batch 33, R-029) a parent's answer: its card, with his read-again button and its own
  const A41 = (v, seen, name = 'Choose Friday dinner') => [{ ask: { v: 1, id: 'a41', k: 'reward', kid: 'max', who: 'Max', name, cost: 80, t: 1, ...(seen ? { seen: Date.now() } : {}) }, v }];
  k._answers = st === 'answer' ? A41('ok', false) : st === 'answer folded' ? A41('ok', true) : st === 'not yet' ? A41('no', true) : [];
  if (st === 'answer') k._noteDone = false;
  // (batch 40, R-031) end of term: his card (its words, read-again, Later, Got it), then its quiet line once he has pressed it
  k._term = st === 'end of term' ? { v: 1, id: 't41max', kid: 'max', who: 'Max', d: '2027-04-01', pts: 30, m: 3, left: 5, t: 1 } : st === 'end of term folded' ? { v: 1, id: 't41max', kid: 'max', who: 'Max', d: '2027-04-01', pts: 30, m: 3, left: 5, t: 1, seen: Date.now() } : undefined;
  if (st === 'end of term') k._noteDone = false;
  if (st === 'not yet' || st === 'owed and asked') { k._tab = 'rewards'; k._tabPicked = true; }
  k._owed = st === 'owed and asked' ? ['Choose Friday dinner'] : []; k._asked = st === 'owed and asked' ? [{ v: 1, id: 'a42', k: 'reward', kid: 'max', who: 'Max', name: 'Pick a story', cost: 20, t: 1 }] : [];
  if (st === 'parent’s list') { k._visit = true; k._showAll = true; k._showAllByParent = true; }
  // (batch 31, the break-it review) a failure's line on his page (shown, not said again here): the longest of his new ones
  if (st === 'a failure shown') k._say('That tick didn’t save, so it is not ticked.');
  if (st === 'a wait shown (batch 35)') k._say('Not sure that went through. Checking…');
  // (batch 34, R-030) a spend made on this screen, its line still open: his tile "… is yours" and its Undo (a parent's pad after the visit)
  if (st === 'a spend to undo (batch 34)') { k._tab = 'rewards'; k._tabPicked = true; k._pinAsk = null;
    const d = new Date(Date.now() - 3 * 3600000), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem(`fh-undo-${k._e.slug}`, JSON.stringify([{ id: 'sab1234', name: 'Pick a story', cost: 20, t: Date.now(), day }]));
    const h = c.hass; return h.callWS({ type: 'todo/item/list', entity_id: 'todo.rewards_owed' })
      .then((r) => r.items.some((i) => /sab1234$/.test(i.description ?? '')) ? null : h.callService('todo', 'add_item', { item: `${k.kid.name}: Pick a story`, description: '10/11/2026 · 20 pts · sab1234' }, { entity_id: 'todo.rewards_owed' }))
      .then(() => { k._openP = new Set(['sab1234']); k.requestUpdate(); return k.updateComplete; }); }
  // (batch 78) his Routines switch on: a routine step worth points he has ticked waits for a parent (⏳ in his strip; a tap says it was asked).
  // The plan asked for a practice here, but his picture-mode page shows no practice: the routine is what can wait on it
  if (st === 'a routine step waiting for a parent (batch 78)') { const r = k._chores.find((x) => x.lane === 'routine' && x.status !== 'completed' && x.pts > 0 && x.slot === 'after');
    if (r) { k.signOff = { routine: true }; k._asked = [{ v: 1, id: 'a78', k: 'job', kid: 'max', who: 'Max', name: r.summary, cost: r.pts, t: 1, list: k._e.chores, uid: r.uid }]; } }
  if (base !== undefined) { const id = k._e.points; c.hass = { ...c.hass, states: { ...c.hass.states, [id]: { ...c.hass.states[id], state: String(base) } } }; }
  k.requestUpdate(); return k.updateComplete; };
const KIDQ = (page, fn, arg) => page.evaluate(([src, arg]) => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); return (0, eval)(`(${src})`)(k, arg); }, [fn.toString(), arg]);
const PICS = (k) => { const EMO = /^[\p{Extended_Pictographic}\p{Emoji_Component}️‍\s]+$/u;
  const vis = (b) => { const r = b.getBoundingClientRect(), cs = getComputedStyle(b); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !b.disabled; };
  // a picture: a drawing, or an element holding nothing but emoji (and no letters or numbers anywhere in it); measured in the page's own pixels
  const pic = (b) => { const sc = b.getBoundingClientRect().width / (b.offsetWidth || 1) || 1; let best = 0;
    for (const el of [b, ...b.querySelectorAll('*')]) { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (el.matches('svg,img,canvas') && !el.parentElement?.closest('svg')) { const r = el.getBoundingClientRect(); best = Math.max(best, Math.min(r.width, r.height) / sc); continue; }
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      if (own && EMO.test(own) && !/[\p{L}\p{N}]/u.test(el.textContent)) best = Math.max(best, parseFloat(cs.fontSize)); }
    return Math.round(best * 10) / 10; };
  return [...k.shadowRoot.querySelectorAll('button')].filter(vis).map((b, i) => ({ i, name: (b.getAttribute('aria-label') || b.textContent.trim()).replace(/\s+/g, ' ').slice(0, 36), pic: pic(b),
    parent: b.matches('[data-act="undo-hold"]') || (b.matches('.pic.done') && k._visit), now: b.matches('.pic.now') })); };
const FACE = (k) => { const f = k.shadowRoot.querySelector('.feel.three button'); return f ? parseFloat(getComputedStyle(f).fontSize) : 0; };
const EMOJI = /[\p{Extended_Pictographic}️]/u;
const STATES41 = [['by day', '2026-11-10T16:20'], ['the strip, two done (batch 71)', '2026-11-14T08:00'], ['the strip, jobs waiting (batch 72)', '2026-11-14T08:00'], ['in wind-down', '2026-11-10T19:10'], ['at night', '2026-11-10T21:30'], ['with the morning done', '2026-11-10T09:30', ['Breakfast']], ['the morning done in the window (batch 28)', '2026-11-10T07:20', ['Breakfast']],
  ['the all-done page', '2026-11-10T16:20', ['Toys away']], ['my stars', '2026-11-10T16:20', null, 90], ['open jar', '2026-11-10T16:20'], ['coming up', '2026-11-10T16:20'], ['spend', '2026-11-10T16:20', null, 90],
  ['note', '2026-11-10T16:20'], ['answer', '2026-11-10T16:20'], ['answer folded', '2026-11-10T16:20'], ['not yet', '2026-11-10T16:20', null, 90], ['owed and asked', '2026-11-10T16:20', null, 90], ['face happy', '2026-11-10T16:20'], ['face okay', '2026-11-10T16:20'], ['face sad', '2026-11-10T16:20'], ['parent’s list', '2026-11-10T16:20'], ['a failure shown', '2026-11-10T16:20'], ['a wait shown (batch 35)', '2026-11-10T16:20'], ['a spend to undo (batch 34)', '2026-11-10T16:20', null, 90], ['end of term', '2026-11-10T16:20'], ['end of term folded', '2026-11-10T16:20'], ['a routine step waiting for a parent (batch 78)', '2026-11-10T16:20']];
{ let face = 0; const small = [], quiet = [], many = [], emoji = [], bar = []; let walked = 0;
  for (const [st, time, pre, base] of STATES41) {
    // (batch 72) &first=1: the card's default, "Routine first" on (the preview's children have it off otherwise)
    const page = await open14(`look=glass&page=kid&kid=2&calm=1${/batch 72/.test(st) ? '&first=1' : ''}`, { time, before: SPOKE });
    // (batch 28) in the school morning's window the preview's calm setting sends the card to the board: put his page back
    if (/T0[6-8]:/.test(time)) { await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._page = 'kid'; c._kid = 2; }); await page.waitForTimeout(500); }
    if (pre) await preTick(page, pre);
    if (!face) { face = await KIDQ(page, FACE); }
    await KIDQ(page, WALK, [st, base]); await page.waitForTimeout(300);
    const list = await KIDQ(page, PICS);
    for (const b of list) if (!b.parent && b.pic + 0.5 < face) small.push(`${st}: ${b.name} (${b.pic} < ${face})`);
    // the locked bar holds no "Show all" and says how many are left (batch 13's rule)
    const lb = page.locator('family-hub-card fh-kid [data-act="later-count"]');
    if (await lb.count()) { const t = (await lb.textContent()).replace(/\s+/g, ' '); if (/Show all/.test(t) || !/more after this|last one/.test(t)) bar.push(`${st}: ${t}`); }
    // each button, tapped in turn on a fresh state (the job in the Now place last: its tick changes the page)
    const order = [...list.filter((b) => !b.now), ...list.filter((b) => b.now)];
    for (const b of order) {
      await KIDQ(page, WALK, [st, base]); await page.waitForTimeout(150);
      const now = await KIDQ(page, PICS), same = now.find((x) => x.name === b.name); if (!same) continue;
      await page.evaluate(() => { window.__spoke = []; window.__calls = []; });
      const el = (await page.evaluateHandle((i) => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelectorAll('button')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden' && !x.disabled; })[i], same.i)).asElement();
      if (!el) continue; await el.evaluate((x) => x.click()); walked++; await page.waitForTimeout(300); await page.clock.runFor(1500); await page.waitForTimeout(150);
      const s = await spoke(page), tts = (await calls(page, /tts_get_url/)).join(' ');
      if (s.some((x) => EMOJI.test(x.text)) || EMOJI.test(tts)) emoji.push(`${st}: ${b.name}: ${s.map((x) => x.text).join(' | ')}`);
      if (b.parent) { if (s.length) quiet.push(`${st}: ${b.name} (a parent’s) said: ${s.map((x) => x.text).join(' | ')}`); }
      else if (s.length === 0) quiet.push(`${st}: ${b.name}`); else if (s.length > 1) many.push(`${st}: ${b.name}: ${s.map((x) => x.text).join(' | ')}`);
      await page.clock.runFor(4000);
    }
    await page.context().close(); }
  ok('41 (R-057): in every state of his page each button has a picture at least as large as the faces', face > 0 && small.length === 0, small.length ? small : face);
  ok('41 (R-057): in every state of his page a tap on each button hands the voice one line (a parent’s Undo arrow and a done job in a parent’s list none), never an emoji, and the locked bar holds no “Show all” and says how many are left',
    walked > 60 && quiet.length === 0 && many.length === 0 && emoji.length === 0 && bar.length === 0, (quiet.length || many.length || emoji.length || bar.length) ? { quiet, many, emoji, bar } : walked);
}
// an untouched page reports that its sounds wait for a first touch (no autoplay flag here: the wall's own browser has none)
{ const b2 = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--autoplay-policy=document-user-activation-required'] }); const ctx = await b2.newContext({ viewport: { width: 1920, height: 1080 } }); const page = await ctx.newPage();
  // headless Chrome lets sound start without a touch whatever its policy: the wall's browser does not, so its audio stays asleep here as it would there
  await page.addInitScript(() => { const AC = window.AudioContext; window.AudioContext = class extends AC { get state() { return 'suspended'; } resume() { return new Promise(() => {}); } }; });
  await page.goto('http://localhost:' + PORT + '/?look=glass&page=planner&timer=0'); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(400);
  await page.evaluate(() => window.fhSfx('tap')); await page.waitForTimeout(200);
  const l = await page.evaluate(() => (window.__fhSounds ?? []).slice(-1)[0]);
  ok('14a: a sound asked for on a page nobody has touched is logged as waiting for a first touch, not played', !!l && l.played === false && l.why === 'waiting for a first touch', l);
  await b2.close(); }

console.log(`\n${pass} passed, ${fails.length} failed${errs.length ? `, ${errs.length} page errors` : ''}`);
if (errs.length) console.log('page errors:\n - ' + [...new Set(errs)].slice(0, 8).join('\n - '));
await browser.close(); srv.close();
process.exit(fails.length || errs.length ? 1 : 0);
