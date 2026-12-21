// F3 item 5, "I noticed": a parent leaves a short note from a child's settings (behind the PIN); it is one line on the asks list
// that nothing in Home Assistant acts on; it waits over his page until he taps Thanks; it gives no points; the bell, the digest
// and the approvals automation all pass it by.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4871] node scripts/tests/noticed.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4871);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, { own = false, time = '2026-11-10T16:20:00+08:00' } = {}) => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  if (own) await page.addInitScript(() => { localStorage.setItem('fh-parent-device', '1'); });
  await page.clock.install({ time: new Date(time) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const C = (page) => page.locator('family-hub-card');
const K = (page) => page.locator('family-hub-card fh-kid');
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re.source);
const state = (page, id) => page.evaluate((e) => document.querySelector('family-hub-card').hass.states[e]?.state, id);
const list = (page, id = 'todo.family_hub_asks') => page.evaluate((e) => document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: e }).then((r) => r.items.map((x) => ({ uid: x.uid, summary: x.summary, description: x.description, status: x.status }))), id);
const toast = (page) => page.evaluate(() => document.querySelector('family-hub-card')._toast ?? '');
const pin = async (page) => { for (const d of '1234') await C(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(500); };
const card = (page) => K(page).locator('[data-noticed]');
const shown = (page) => card(page).waitFor({ state: 'visible', timeout: 6000 }).then(() => page.waitForTimeout(150)).catch(() => {});
const gone = (page) => card(page).waitFor({ state: 'detached', timeout: 6000 }).catch(() => {});
const settings = async (page) => { await C(page).locator('header [data-act="looks"]').click(); await page.waitForTimeout(300); await pin(page); };
const add = (page, kid, who, text, id, t = 1) => page.evaluate(async ([kid, who, text, id, t]) => { const h = document.querySelector('family-hub-card').hass; await h.callService('todo', 'add_item', { item: who + ': a note from a parent', description: 'note ' + JSON.stringify({ v: 1, id, kid, who, text, t }) }, { entity_id: 'todo.family_hub_asks' }); }, [kid, who, text, id, t]);
const PTS = 'input_number.charlie_points';
const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`16 (R-033): ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
const dock = async (page, re) => { await page.locator('family-hub-card nav.dock .item').filter({ hasText: re }).first().click(); await page.waitForTimeout(600); };

// 1. a parent leaves a note; the child sees it and says thanks
{ const page = await open('look=glass&page=kid&kid=1&approve=1&shuffle=0'); const before = await state(page, PTS);
  ok('nothing is over his page to begin with', await card(page).count() === 0);
  await settings(page);
  const rowBtn = C(page).locator('.sheet[data-sheet="kidprefs"] [data-act="note-open"]');
  ok('his settings, behind the PIN, offer “Leave a note”', await rowBtn.count() === 1);
  await rowBtn.click(); await page.waitForTimeout(300);
  const sheet = C(page).locator('.sheet[data-sheet="noticed"]');
  ok('the sheet has ready lines, a field for a parent’s own words and the keys', await sheet.locator('[data-act="note-say"]').count() === 6 && await sheet.locator('[data-act="note-text"]').count() === 1 && await sheet.locator('.keys').count() === 1 && /A note for Charlie/.test(await sheet.innerText()), (await sheet.innerText().catch(() => '')).slice(0, 80));
  ok('“Leave it” waits for words', await sheet.locator('[data-act="note-send"]').isDisabled());
  ok('nothing is written by looking', (await list(page)).length === 0);
  await sheet.locator('[data-act="note-say"]').nth(1).click(); await shown(page);
  let items = await list(page); const rec = JSON.parse((items[0]?.description ?? 'note {}').slice(5));
  ok('one tap on a ready line writes one line to the list', items.length === 1 && /^note \{/.test(items[0].description) && rec.v === 1 && rec.kid === 'charlie' && rec.text === 'I noticed how hard you tried today.' && /^n[a-z0-9]{6}$/.test(rec.id) && items[0].summary === 'Charlie: a note from a parent', items);
  ok('the sheet closes and the parent is told where it went', await sheet.count() === 0 && /^Left on Charlie’s page\./.test(await toast(page)), await toast(page));
  ok('no phone is told, no points move, no automation is written', (await calls(page, /^notify\.|fh_add_points|api\.POST|api\.event/)).length === 0 && await state(page, PTS) === before);
  // ---- batch 16 (R-033): a note waits for its reader ----
  await page.clock.runFor(5000); await page.waitForTimeout(300);
  ok('16 (R-033): left from his settings, the note does not open on the visit that wrote it: five seconds on, no card, and the list holds the line', await card(page).count() === 0 && (await list(page)).length === 1, { cards: await card(page).count(), lines: (await list(page)).length });
  await dock(page, /(Planner|Morning|Home)$/); await dock(page, /Charlie$/);
  ok('16 (R-033): to the planner and straight back on the writing screen: still no card', await card(page).count() === 0);
  await page.context().close(); }
await step('a parent’s own words', async () => { const page = await open('look=glass&page=kid&kid=1&approve=1&shuffle=0');
  const sheet = C(page).locator('.sheet[data-sheet="noticed"]');
  await settings(page); await C(page).locator('[data-act="note-open"]').click(); await page.waitForTimeout(300);
  for (const k of ['g', 'r', 'e', 'a', 't', ' ', 'c', 'a', 't', 'c', 'h']) await sheet.locator('.keys .key').filter({ hasText: new RegExp(`^${k === ' ' ? '(space|\\s*)' : k}$`, 'i') }).first().click();
  const typed = await sheet.locator('[data-act="note-text"]').inputValue();
  ok('the keys type into the field, the first letter a capital', /^Great ?catch$/.test(typed), typed);
  await sheet.locator('[data-act="note-send"]').click(); await page.waitForTimeout(600);
  ok('a parent’s own words are kept as written', JSON.parse(((await list(page))[0]?.description ?? 'note {}').slice(5)).text === typed, await list(page));
  await page.context().close(); });
await step('gone home', async () => { const page = await open('look=glass&page=kid&kid=1&approve=1&shuffle=0&home=30');
  await settings(page); await C(page).locator('[data-act="note-open"]').click(); await page.waitForTimeout(300); await C(page).locator('[data-act="note-say"]').nth(1).click(); await page.waitForTimeout(500);
  await page.clock.runFor(31_000); await page.waitForTimeout(500); const home = await page.evaluate(() => document.querySelector('family-hub-card')._page);
  await dock(page, /Charlie$/); await shown(page);
  ok('16 (R-033): once the writing screen has gone home (31 s untouched), his page opens with one card, in the parent’s words', home !== 'kid' && await card(page).count() === 1 && /I noticed how hard you tried today\./.test(await card(page).innerText().catch(() => '')), { home, cards: await card(page).count() });
  const box = await card(page).locator('.cbox').boundingBox();
  ok('it fits inside 1920 x 1080', !!box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 1920 && box.y + box.height <= 1080, box);
  const th = await card(page).locator('[data-act="note-thanks"]').boundingBox(), reach = await page.evaluate(() => innerHeight * 540 / 1080);
  ok('16 (R-033): on a reading boy’s page the card’s Thanks sits above the youngest’s reach line, and a tap on the card’s words does nothing', !!th && th.y + th.height / 2 < reach && await (async () => { await card(page).locator('[data-note]').click(); await page.waitForTimeout(300); return await card(page).count() === 1; })(), { thanksMid: th && th.y + th.height / 2, reach });
  // passed by: a tap beside it, then Later; neither writes anything, and it is back on the next visit
  const before = JSON.stringify(await list(page)); const sb = await card(page).boundingBox();
  await page.mouse.click(sb.x + 30, sb.y + sb.height - 30); await page.waitForTimeout(400); const outside = await card(page).count();
  await dock(page, /(Planner|Morning|Home)$/); await dock(page, /Charlie$/); await shown(page); const back = await card(page).count();
  await card(page).locator('[data-act="note-later"]').click(); await page.waitForTimeout(400); const later = await card(page).count();
  ok('16 (R-033): a tap beside the card, or Later, closes it for this visit and changes nothing on the list; it is back on the next visit', outside === 0 && back === 1 && later === 0 && JSON.stringify(await list(page)) === before, { outside, back, later });
  await dock(page, /(Planner|Morning|Home)$/); await dock(page, /Charlie$/); await shown(page);
  await card(page).locator('[data-act="note-thanks"]').click(); await gone(page); await page.waitForTimeout(400);
  const items = await list(page), rec = JSON.parse((items[0]?.description ?? 'note {}').slice(5)), fold = async () => (await K(page).locator('[data-noteline]').innerText().catch(() => '')).trim();
  ok('16 (R-033): Thanks marks the list’s line seen in its own text (the line stays), and the card folds to the quiet line', items.length === 1 && rec.v === 1 && typeof rec.seen === 'number' && await card(page).count() === 0 && await fold() === 'A parent noticed: I noticed how hard you tried today.', { items, fold: await fold() });
  await page.evaluate(() => window.__remake()); await page.waitForTimeout(900); await dock(page, /Charlie$/); await page.waitForTimeout(400);
  ok('16 (R-033): the card made afresh: still the quiet line and no card', await card(page).count() === 0 && await fold() === 'A parent noticed: I noticed how hard you tried today.', await fold());
  await page.context().close(); });
await step('one a visit', async () => { const page = await open('look=glass&page=kid&kid=1&approve=1&shuffle=0');
  await add(page, 'charlie', 'Charlie', 'First note.', 'nfirst1', 1); await add(page, 'charlie', 'Charlie', 'Second note.', 'nsecnd1', 2); await shown(page);
  const first = /First note\./.test(await card(page).innerText().catch(() => ''));
  await card(page).locator('[data-act="note-thanks"]').click(); await gone(page); await page.waitForTimeout(400); const after = await card(page).count();
  await dock(page, /(Planner|Morning|Home)$/); await dock(page, /Charlie$/); await shown(page);
  ok('16 (R-033): one card a visit: the oldest first, none after Thanks on that visit, the next one on the next visit', first && after === 0 && /Second note\./.test(await card(page).innerText().catch(() => '')), { first, after });
  await page.context().close(); });
await step('a parent’s own', async () => { const page = await open('look=glass&page=kid&kid=1&approve=1&shuffle=0', { own: true }); await add(page, 'charlie', 'Charlie', 'For later.', 'nown001'); await page.waitForTimeout(800);
  ok('16 (R-033): on a screen marked a parent’s own the card never opens', await card(page).count() === 0 && (await list(page)).length === 1);
  await page.context().close(); });
for (const [days, name] of [['0', 'a second screen, or a reload'], ['1', 'the next afternoon']]) await step(name, async () => { const page = await open(`look=glass&page=kid&kid=1&noteseen=${days}&shuffle=0`); await page.waitForTimeout(400);
  ok(`16 (R-033): ${name}, with the seen line on the list: the quiet line and no card`, await card(page).count() === 0 && (await K(page).locator('[data-noteline]').innerText().catch(() => '')).trim() === 'A parent noticed: I noticed you set the table.', await K(page).locator('[data-noteline]').innerText().catch(() => ''));
  await page.context().close(); });
await step('the day after', async () => { const page = await open('look=glass&page=kid&kid=1&noteseen=2&shuffle=0'); await page.waitForTimeout(600);
  ok('16 (R-033): the day after the next, neither the card nor the quiet line, and the line is gone from the list', await card(page).count() === 0 && await K(page).locator('[data-noteline]').count() === 0 && (await list(page)).length === 0, (await list(page)).length);
  await page.context().close(); });
await step('the school morning', async () => { const page = await open('look=glass&page=kid&kid=1&approve=1&shuffle=0', { time: '2026-11-10T07:10:00+08:00' }); await add(page, 'charlie', 'Charlie', 'Morning note.', 'nmorn01'); await page.waitForTimeout(800);
  ok('16 (R-033): at 7:10 am on a school day no card covers his Now job: the note waits as the quiet line', await card(page).count() === 0 && /A parent noticed: Morning note\./.test(await K(page).locator('[data-noteline]').innerText().catch(() => '')), await K(page).locator('[data-noteline]').innerText().catch(() => ''));
  await page.context().close(); });
await step('the youngest', async () => { const page = await open('look=glass&page=kid&kid=2&notes=1&shuffle=0'); await page.evaluate(() => { window.__said = []; try { speechSynthesis.speak = (u) => { window.__said.push(u.text); }; } catch { /* none */ } });
  await add(page, 'max', 'Max', 'I noticed you packed your bag.', 'nmax002'); await shown(page);
  const reach = await page.evaluate(() => innerHeight * 540 / 1080), m = async (sel) => card(page).locator(sel).boundingBox();
  const t = await m('[data-act="note-thanks"]'), r = await m('[aria-label="Read the note"]'), low = (b) => !!b && b.width >= 72 && b.height >= 72 && b.y + b.height / 2 > reach;
  ok('16 (R-033): on the youngest’s page at 1920 x 1080 his card’s Thanks and read-again are at least 72 px, centres below the reach line', low(t) && low(r), { t, r, reach });
  await page.clock.runFor(8000); await card(page).locator('[data-note]').click(); await page.waitForTimeout(300);
  await dock(page, /(Planner|Morning|Home)$/); await dock(page, /Max$/); await shown(page); const s = await page.evaluate(() => window.__said ?? []);
  ok('16 (R-033): his note is spoken once on this screen when it comes up, and a tap on its words reads it again', s.filter((x) => x === 'I noticed you packed your bag.').length === 2, s);
  await page.context().close(); });
// ---- end batch 16 ----

// 2. whose it is, and what passes it by
{ const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0');
  await add(page, 'charlie', 'Charlie', 'For Charlie only.', 'ncharl1'); await page.waitForTimeout(600);
  ok('a note for one child is not shown on, or cleared by, his brother’s page', await card(page).count() === 0 && (await list(page)).length === 1);
  await page.locator('family-hub-card nav.dock[data-kid] .item, family-hub-card nav.dock .item').filter({ hasText: /(Planner|Morning|Home)$/ }).first().click(); await page.waitForTimeout(600);
  ok('the bell does not count a note', await C(page).locator('header [data-act="bell"]').count() === 0);
  const words = await page.evaluate(() => { const out = []; const walk = (r) => { for (const n of r.querySelectorAll('*')) if (n.shadowRoot) walk(n.shadowRoot); out.push(r.textContent ?? ''); }; walk(document.querySelector('family-hub-card').shadowRoot); return out.join(' '); });
  ok('nothing about it shows on the shared pages', !/For Charlie only/.test(words));
  await C(page).locator('nav.dock .item').filter({ hasText: /Charlie$/ }).first().click(); await shown(page);
  ok('it is there when his own page is opened', /For Charlie only\./.test(await card(page).innerText().catch(() => '')));
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2&notes=1&shuffle=0');
  await add(page, 'max', 'Max', 'I noticed you packed your bag.', 'nmax001'); await shown(page);
  ok('the youngest’s note has a button that reads it to him', await card(page).locator('[aria-label="Read the note"]').count() === 1 && /packed your bag/.test(await card(page).innerText()));
  await settings(page);
  ok('notes need the list, not a phone: “Leave a note” is offered with no phone named', await C(page).locator('[data-act="note-open"]').count() === 1);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=1&shuffle=0'); await settings(page);
  ok('with no list in Home Assistant there is nothing to offer', await C(page).locator('.sheet[data-sheet="kidprefs"]').count() === 1 && await C(page).locator('[data-act="note-open"]').count() === 0);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=1&notes=1&shuffle=0');
  await page.evaluate(async () => { const h = document.querySelector('family-hub-card').hass; const L = { entity_id: 'todo.family_hub_asks' };
    await h.callService('todo', 'add_item', { item: 'junk', description: 'note not json' }, L);
    await h.callService('todo', 'add_item', { item: 'empty', description: 'note {"v":1,"id":"nempty1","kid":"charlie","who":"Charlie","text":"   ","t":1}' }, L);
    await h.callService('todo', 'add_item', { item: 'long', description: 'note ' + JSON.stringify({ v: 1, id: 'nlong01', kid: 'charlie', who: 'Charlie', text: 'x'.repeat(400), t: 2 }) }, L); }); await shown(page);
  const txt = await card(page).locator('[data-note]').innerText().catch(() => '');
  ok('a line that is not a note, or says nothing, is passed by; a very long one is cut to 140 characters', await card(page).locator('[data-note]').getAttribute('data-note') === 'nlong01' && txt.length === 140 && !/more note/.test(await card(page).innerText()), txt.length);
  await page.evaluate(() => { window.__todoFail = 'todo.family_hub_asks'; });
  await settings(page); await C(page).locator('[data-act="note-open"]').click(); await page.waitForTimeout(300); await C(page).locator('[data-act="note-say"]').first().click(); await page.waitForTimeout(700);
  ok('if Home Assistant will not keep the note the parent is told and the sheet stays', /That didn.t save\. Try again\./.test(await toast(page)) && await C(page).locator('.sheet[data-sheet="noticed"]').count() === 1, await toast(page));
  await page.context().close(); }

// 3. what Home Assistant runs passes a note by (rendered by the stand-in)
{ const HOUSE = { type: 'x', kids: [{ name: 'Riley', colour: 3 }], approve: { notify: ['notify.mobile_app_alex'] }, digest: { notify: ['notify.mobile_app_alex'] } };
  const page = await open('look=glass&page=planner&approve=1');
  const built = await page.evaluate((house) => { const F = customElements.get('family-hub-card'); return { approve: F.approve.haApprove(house), digest: F.digest.haDigest(house) }; }, HOUSE);
  await page.context().close();
  const note = { uid: 'u-n1', summary: 'Riley: a note from a parent', status: 'needs_action', description: 'note ' + JSON.stringify({ v: 1, id: 'nabc123', kid: 'riley', who: 'Riley', text: 'I noticed.', t: 1 }) };
  const scenarios = [
    { name: 'button', now: '2026-11-10T17:00:00+08:00', states: { 'input_number.riley_points': { state: '300', attributes: {} } }, vars: { trigger: { event: { data: { action: 'FH_OK_nabc123' } } } }, responses: { asks: { 'todo.family_hub_asks': { items: [note] } } }, automation: built.approve },
    { name: 'digest', now: '2026-11-13T19:30:00+08:00', states: {}, responses: { waiting: { 'todo.family_hub_asks': { items: [note] } } }, automation: built.digest }
  ];
  const py = spawnSync('python3', [path.join(ROOT, 'scripts/tests/digest_render.py')], { input: JSON.stringify({ automation: built.approve, scenarios }), encoding: 'utf8' });
  if (py.status !== 0 && /No module named|ENOENT|not found/i.test(String(py.stderr) + String(py.error ?? ''))) console.log('skip what Home Assistant does with a note was NOT checked here: python3 with jinja2 is needed');
  else { let R = {}; try { R = Object.fromEntries(JSON.parse(py.stdout).map((r) => [r.name, r])); } catch { /* reported below */ }
    ok('the stand-in for Home Assistant ran both cases', Object.keys(R).length === 2 && Object.values(R).every((r) => !r.error), Object.values(R).filter((r) => r.error).map((r) => r.error).join(' | ') || String(py.stderr).slice(-300));
    ok('the approvals automation cannot be made to act on a note', R.button?.skipped === true && (R.button?.sent ?? []).length === 0, R.button);
    ok('the evening digest does not list a note as waiting for an answer', !/Waiting for your answer/.test(String(R.digest?.message ?? '')) && !/note from a parent/.test(String(R.digest?.message ?? '')), R.digest?.message); } }

await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fails.length} failed${errs.length ? `, ${errs.length} page errors` : ''}`);
for (const f of fails) console.log('FAILED: ' + f);
for (const e of [...new Set(errs)].slice(0, 10)) console.log('ERROR: ' + e);
process.exit(fails.length || errs.length ? 1 : 0);
