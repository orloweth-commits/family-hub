// Christmas Eve, Christmas Day, New Year's Eve and New Year's Day (0.39.1): the lights, the falling snow or confetti, the banner on the planner,
// the show and its tune, and nothing at all on any other day.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4871] node scripts/tests/party.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4871);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, at, { w = 1920, h = 1080, reduce = false, init } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', reducedMotion: reduce ? 'reduce' : 'no-preference' }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(`${qs}: ${e}`)); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); }); if (init) await page.addInitScript(init);
  await page.clock.install({ time: new Date(`${at}+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const R = (page, f, a) => page.evaluate(`(${f})(document.querySelector('family-hub-card'), document.querySelector('family-hub-card').shadowRoot, ${JSON.stringify(a ?? null)})`);
const shut = (page) => page.context().close();
const tunes = (page) => page.evaluate(() => window.__fhSounds.filter((x) => x.s.startsWith('party:')).map((x) => ({ s: x.s, level: x.level, why: x.why ?? '' })));
const showing = (page) => R(page, (c, r) => { const s = r.querySelector('fh-party')?.shadowRoot.querySelector('.show:not([data-closing])'); return s ? s.getAttribute('aria-label') : ''; });
// what the canvas has drawn: over the lights' strip, and in the page below it
const inkOf = (page) => R(page, (c, r) => { const v = r.querySelector('fh-party')?.shadowRoot.querySelector('canvas'); if (!v || !v.width) return null; const g = v.getContext('2d'), n = (y, h) => { const d = g.getImageData(0, y, v.width, h).data; let k = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 20) k++; return k; }; const top = Math.round(v.height * 0.045); return { lights: n(0, top), page: n(top + 10, v.height - top - 10) }; });
const DAYS = [['2026-12-24T14:20:00', 'xeve', 'Merry Christmas Eve! The kangaroos are having a big drink before the trip!', 'Merry Christmas Eve'], ['2026-12-25T14:20:00', 'xmas', 'Merry Christmas! The big day is here!', 'Merry Christmas'], ['2026-12-31T14:20:00', 'nye', 'Happy New Year’s Eve! 10 hours to 2027!', 'Happy New Year’s Eve'], ['2027-01-01T14:20:00', 'nyd', 'Happy New Year! Hello, 2027!', 'Happy New Year']];

// 1. any other day: nothing
for (const day of ['2026-11-10', '2026-12-23', '2026-12-26', '2027-01-02']) { const page = await open('look=glass&page=planner&timer=0', `${day}T14:20:00`);
  const n = await R(page, (c, r) => ({ layer: r.querySelectorAll('fh-party').length, ban: r.querySelectorAll('.fpban').length, greet: r.querySelector('.greet').textContent }));
  ok(`${day}: no layer, no banner, the ordinary greeting`, n.layer === 0 && n.ban === 0 && /^Good afternoon/.test(n.greet), n); await page.mouse.click(1000, 1060); await page.waitForTimeout(1300); ok(`${day}: a touch starts nothing`, (await tunes(page)).length === 0); await shut(page); }

// 2. each of the four: the banner, the greeting, the lights, something falling, the day's strip; and the chip on every other page and a child's
for (const [at, id, label, greet] of DAYS) { const page = await open('look=glass&page=planner&timer=0', at); await page.waitForTimeout(2500);
  const n = await R(page, (c, r) => ({ fest: r.querySelector('fh-party')?.fest, ban: r.querySelector('.fpban')?.getAttribute('aria-label'), greet: r.querySelector('.greet').textContent, strip: r.querySelector('.col.today .holstrip.fest')?.textContent.trim(), cards: [...r.querySelectorAll('.week .col')].every((x) => [...x.querySelectorAll('.ev')].filter((e) => e.style.display !== 'none').every((e) => e.getBoundingClientRect().bottom <= x.getBoundingClientRect().bottom + 1)) }));
  ok(`${id}: the planner's banner, the greeting and today's strip`, n.fest === id && n.ban === `${label} Play the show` && n.greet.startsWith(greet) && !!n.strip, n); ok(`${id}: no event is cut at its day's foot`, n.cards);
  const ink = await inkOf(page); ok(`${id}: lights along the top and something falling`, ink.lights > 200 && ink.page > 50, ink);
  for (const p of ['groceries', 'music', 'weather', 'home', 'notes', 'doodle', 'kid']) { await R(page, (c, r, p) => { c._page = p; c._kid = 2; }, p); await page.waitForTimeout(350); const chip = await R(page, (c, r) => ({ chip: r.querySelector('.capsule .fpcap')?.textContent.trim(), layer: !!r.querySelector('fh-party') })); ok(`${id}: ${p} has the layer and the day in its header`, chip.layer && !!chip.chip?.includes(greet), chip); }
  await shut(page); }

// 3. the show: from the banner, with its tune; any touch ends it and presses nothing underneath; Escape ends it too
{ const page = await open('look=glass&page=planner&timer=0', DAYS[0][0]); await page.locator('family-hub-card .fpban').click(); await page.waitForTimeout(500);
  ok('the banner starts the show', (await showing(page)) === DAYS[0][2], await showing(page)); const t = await tunes(page); ok('with Christmas Eve’s tune, at full level', t.some((x) => x.s === 'party:xeve' && x.level === 1), t);
  const box = await page.locator('family-hub-card nav.dock .item', { hasText: 'Groceries' }).boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + 30); await page.waitForTimeout(700);
  ok('a touch over the dock ends the show and opens nothing', (await showing(page)) === '' && (await R(page, (c) => c._page)) === 'planner');
  await page.locator('family-hub-card .fpban').click(); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.waitForTimeout(500); ok('Escape ends it', (await showing(page)) === '');
  await page.locator('family-hub-card .fpban').click(); await page.clock.runFor(13_000); await page.waitForTimeout(600); ok('left alone, it ends by itself', (await showing(page)) === ''); await shut(page); }

// 4. the day's first touch starts it once; a touch that opens a sheet does not; nor in a sheet, and nothing falls while one is open
{ const page = await open('look=glass&page=planner&timer=0', DAYS[1][0]); await page.locator('family-hub-card [data-act="more"]').click(); await page.waitForTimeout(1500);
  ok('a first touch that opens More starts no show', (await showing(page)) === ''); await page.waitForTimeout(1200); const ink = await inkOf(page); ok('nothing falls while a sheet is open; the lights and the settled snow stay', !(await R(page, (c, r) => r.querySelector('fh-party')._pieces.length)) && ink.lights > 200, ink);
  await page.keyboard.press('Escape'); await page.waitForTimeout(500); await page.mouse.click(960, 1070); await page.waitForTimeout(1300); ok('the next touch does', (await showing(page)) === DAYS[1][2]);
  await page.mouse.click(960, 1070); await page.waitForTimeout(600); await page.mouse.click(960, 1070); await page.waitForTimeout(1500); ok('and it does not start again that day', (await showing(page)) === ''); await shut(page); }

// 5. the quiet rules: no tune by itself before the house is up, a soft one when asked for; none with the sounds off; none by itself on a phone or with music on
{ const quiet = (c) => { c._config = { ...c._config, music_home: [], music_players: [], music_player: undefined }; c._musicPlaying = () => false; };
  let page = await open('look=glass&page=planner&timer=0', '2026-12-25T05:30:00'); await R(page, quiet); await page.mouse.click(960, 1070); await page.waitForTimeout(1400);
  ok('5:30 on Christmas morning: the show, and no sound', (await showing(page)) !== '' && !(await tunes(page)).length, await tunes(page)); await page.mouse.click(960, 1070); await page.waitForTimeout(600); await page.locator('family-hub-card .fpban').click(); await page.waitForTimeout(300); { const t = await tunes(page); ok('5:30: asked for, it plays softly', t.length === 1 && t[0].level === 0.35, t); } await shut(page);
  page = await open('look=glass&page=planner&timer=0', '2026-12-25T06:20:00'); await R(page, quiet); await R(page, (c) => { c._config = { ...c._config, quiet: { start: '20:00', end: '05:30' } }; }); await page.mouse.click(960, 1070); await page.waitForTimeout(1400); ok('6:20, the quiet hours over at 5:30: still no tune by itself', (await showing(page)) !== '' && !(await tunes(page)).length, await tunes(page)); await shut(page);
  page = await open('look=glass&page=planner&timer=0', DAYS[1][0]); await R(page, quiet); await page.mouse.click(960, 1070); await page.waitForTimeout(1400); { const t = await tunes(page); ok('by day the first touch plays it', t.some((x) => x.s === 'party:xmas' && x.level === 1), t); } await shut(page);
  page = await open('look=glass&page=planner&timer=0', DAYS[1][0]); await R(page, (c) => { c._musicPlaying = () => true; }); await page.mouse.click(960, 1070); await page.waitForTimeout(1400); ok('with music on in the house it starts without a tune', (await showing(page)) !== '' && !(await tunes(page)).length); await shut(page);
  page = await open('look=glass&page=planner&timer=0', DAYS[1][0], { w: 390, h: 844 }); await R(page, quiet); await page.mouse.click(200, 20); await page.waitForTimeout(1400); ok('a phone’s first touch: the show, no tune', (await showing(page)) !== '' && !(await tunes(page)).length); await shut(page);
  page = await open('look=glass&page=planner&timer=0', DAYS[1][0], { init: () => localStorage.setItem('family-hub-sounds', 'off') }); await R(page, (c) => { c._config = { ...c._config, sounds: false }; c._snd = 'off'; window.fhSound.setSounds(false); }); await page.locator('family-hub-card .fpban').click(); await page.waitForTimeout(300); { const t = await tunes(page); ok('with the sounds off, none', t.every((x) => x.why === 'off'), t); } await shut(page); }

// 6. calm and reduced motion: the lights and the words, nothing falling, no show by itself in calm
{ for (const [name, qs, o] of [['calm mode', '&calm=1', {}], ['reduced motion', '', { reduce: true }]]) { const page = await open(`look=glass&page=planner&timer=0${qs}`, DAYS[2][0], o); await page.waitForTimeout(3500); const ink = await inkOf(page); ok(`${name}: the lights are drawn and nothing falls`, ink.lights > 200 && ink.page < 5, ink); await shut(page); } }

// 7. the switch in Settings
{ const page = await open('look=glass&page=planner&timer=0', DAYS[0][0]); await R(page, (c) => { c.setConfig({ ...c._config, party: false }); }); await page.waitForTimeout(500);
  ok('`party: false`: no layer, no banner, no strip, the ordinary greeting', await R(page, (c, r) => !r.querySelector('fh-party, .fpban, .holstrip.fest') && /^Good/.test(r.querySelector('.greet').textContent))); await shut(page); }

// 8. the screensaver: over the picture by day, with the day in its caption; never at night, but for the last hour of the year
{ let page = await open('look=glass&page=planner&timer=0&art=1', DAYS[1][0]); await page.waitForTimeout(3500); const ink = await inkOf(page); ok('the screensaver by day has the lights and the snow', ink.lights > 200 && ink.page > 50 && await R(page, (c, r) => r.querySelector('.artm .adate').textContent.startsWith('Merry Christmas ·')), ink); await shut(page);
  page = await open('look=glass&page=planner&timer=0&art=1', '2026-12-25T23:20:00'); await page.waitForTimeout(3000); { const i = await inkOf(page); ok('at night the picture is left alone', i.lights === 0 && i.page === 0, i); } await shut(page); }

// 9. midnight: the last minute counts down, then the new year; not over a sheet
{ let page = await open('look=glass&page=planner&timer=0', '2026-12-31T23:59:30'); await page.waitForTimeout(2300); const n = await R(page, (c, r) => r.querySelector('fh-party').shadowRoot.querySelector('.count')?.textContent.replace(/\s+/g, ' ').trim()); ok('the last minute counts down', /^2\d ?seconds to go!$/.test(n ?? ''), n);
  await R(page, (c) => { c._lastTouch = Date.now() - 20 * 60_000; }); await page.clock.runFor(29_000); await page.waitForTimeout(900); ok('and at midnight it is the new year', (await showing(page)) === DAYS[3][2] && (await R(page, (c, r) => r.querySelector('fh-party').fest)) === 'nyd', await showing(page)); { const t = await tunes(page); ok('untouched since before, it makes no sound', !t.length, t); } await shut(page);
  page = await open('look=glass&page=planner&timer=0&sheet=more', '2026-12-31T23:59:30'); await page.waitForTimeout(2300); ok('an open sheet is not covered by the count', await R(page, (c, r) => !r.querySelector('fh-party').shadowRoot.querySelector('.count'))); await shut(page); }

// 9b. (0.39.2) Christmas Eve as it goes: where Santa is; who peeks in, and what finding them does; fairy dust; the night he comes
{ const page = await open('look=glass&page=planner&timer=0', '2026-12-24T19:32:00'); await page.waitForTimeout(400);
  ok('at 7:32 pm the banner says it is bedtime', /Into bed!/.test(await R(page, (c, r) => r.querySelector('.fps2').textContent)));
  const all = await page.evaluate(() => Array.from({ length: 24 * 60 }, (_, m) => window.fhParty.festSub(window.fhParty.festOn(new Date(2026, 11, 24)), new Date(2026, 11, 24, 0, m)))); ok('every minute of the day has a line, and no line says where presents come from', all.every(Boolean) && new Set(all).size === 10 && !all.some((x) => /parent|mum|dad|buy|shop/i.test(x)), [...new Set(all)].length);
  await R(page, (c) => { c._party._guest = { kind: 'possum', t: performance.now() - 2000, ms: 8500, x: 1100, found: 0 }; c._musicPlaying = () => false; c._party._go(); }); await page.waitForTimeout(400); const t0 = (await tunes(page)).length;
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'); const e = (t) => c.shadowRoot.querySelector('header').dispatchEvent(new PointerEvent(t, { bubbles: true, composed: true, clientX: 1100, clientY: 80, pointerType: 'touch', isPrimary: true })); e('pointerdown'); }); await page.waitForTimeout(200);
  { const t = await tunes(page); ok('touching the possum rings the little bells, and it goes', t.slice(t0).some((x) => x.s === 'party:found'), t); } await page.waitForTimeout(1000); ok('(it has gone)', await R(page, (c) => !c._party._guest));
  const d0 = await R(page, (c) => { c._party._dots = []; c._party.dust(700, 600); return c._party._dots.length; }); ok('a sliding finger leaves dust', d0 === 3, d0); await shut(page); }
{ const page = await open('look=glass&page=planner&timer=0&art=1', '2026-12-24T22:20:00'); await page.waitForTimeout(6000); const n = await R(page, (c, r) => ({ o: r.querySelector('fh-party').shadowRoot.querySelector('canvas').style.opacity, cap: r.querySelector('.artm .adate').textContent, n: c._party._pieces.length })); const i = await inkOf(page);
  ok('the night he comes: a faint, slow snow over the dimmed picture, no lights, and the caption whispers', Number(n.o) < 0.5 && n.n > 0 && n.n <= 14 && i.lights < 600 && /^Shhh… Santa is on his way ·/.test(n.cap), { ...n, ...i }); await shut(page); }

// 9c. (0.39.2) the screensaver draws from Christmas pictures alone from the 24th to the 31st, and from all the others on any other day
{ for (const [at, want] of [['2026-12-24T14:20:00', 'xmas'], ['2026-12-31T14:20:00', 'xmas'], ['2027-01-01T14:20:00', 'rest'], ['2026-11-10T14:20:00', 'rest']]) { const page = await open('look=glass&page=planner&timer=0&art=1&artn=8', at);
    const n = await R(page, async (c) => { const list = c._config.art?.list ?? 'todo.family_hub_art', its = (await c.hass.callWS({ type: 'todo/item/list', entity_id: list })).items.filter((i) => /art/.test(i.summary)); let k = 0; for (const i of its.slice(0, 4)) { await c.hass.callService('todo', 'update_item', { item: i.uid, description: JSON.stringify({ ...JSON.parse(i.description || '{}'), kind: 'art', event: 'Christmas' }) }, { entity_id: list }); k++; } await c._art._load([]); return { k, all: its.length, x: c._art._pool.filter((i) => i.event === 'Christmas').length, rest: c._art._pool.filter((i) => i.event !== 'Christmas').length }; });
    ok(`${at.slice(0, 10)}: ${want === 'xmas' ? 'Christmas pictures only' : 'none of the Christmas ones'}`, want === 'xmas' ? n.x === 4 && n.rest === 0 : n.x === 0 && n.rest === n.all - 4 && n.rest > 0, n); await shut(page); } }

// 10. the alarm and the PIN pad come before the show
{ const page = await open('look=glass&page=planner&timer=0', DAYS[1][0]); await page.locator('family-hub-card .fpban').click(); await page.waitForTimeout(400); await R(page, (c) => { c._pinAsk = { reason: 'Test?', run: () => {} }; }); await page.waitForTimeout(500); ok('the PIN pad ends the show', (await showing(page)) === '' && await R(page, (c, r) => !!r.querySelector('fh-pin'))); await shut(page); }

// 11. a trip over Christmas keeps both strips; the looks and the phone, no errors, the banner's words inside it
for (const look of ['glass', 'fridge', 'orbit', 'sports', 'obsidian']) for (const [w, h] of [[1920, 1080], [1180, 820], [390, 844]]) for (const at of [DAYS[0][0], DAYS[2][0]]) { const page = await open(`look=${look}&page=planner&trip=1`, at, { w, h });
  const n = await R(page, (c, r) => { const b = r.querySelector('.fpban'), t = b.querySelector('.fpw').getBoundingClientRect(), g = b.querySelector('.fpgo').getBoundingClientRect(), q = b.getBoundingClientRect(); return { over: t.right > g.left + 1, out: t.top < q.top - 1 || t.bottom > q.bottom + 1 || q.right > innerWidth + 1, wide: b.scrollWidth > b.clientWidth + 1 && !b.querySelector('.fps') , strips: [...r.querySelectorAll('.holstrip.fest .hsw')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent) }; });
  ok(`${look} ${w}x${h} ${at.slice(5, 10)}: the banner's words fit beside its button, and no strip is cut`, !n.over && !n.out && !n.strips.length, n); await shut(page); }

// 12. the tunes, measured off line: in level with the panel, none longer than 14 s
{ const page = await open('look=glass&page=planner&timer=0', DAYS[0][0]); const m = await page.evaluate(async () => { const out = {}; for (const id of window.fhParty.TUNE_IDS) { const x = await window.fhParty.renderTune(id); let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); out[id] = { s: +window.fhParty.tuneLength(id).toFixed(1), db: +(20 * Math.log10(p)).toFixed(1), end: Math.abs(x[x.length - 1]) }; } return out; });
  for (const [id, x] of Object.entries(m)) ok(`the tune "${id}" is between -26 and -8 dB at its peak, and ends`, x.db < -8 && x.db > -26 && x.s < 14 && x.end < 0.001, x); await shut(page); }

ok('no page errors', !errs.length, errs.slice(0, 4).join(' | '));
console.log(`\n${pass} passed, ${fails.length} failed`); if (fails.length) console.log(fails.map((f) => ' - ' + f).join('\n'));
await browser.close(); srv.close(); process.exit(fails.length ? 1 : 0);
