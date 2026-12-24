// Phase 4c ("trust guards and clarity fixes") checks: the planner says how fresh the calendars are and warns plainly when one stops
// answering or is unavailable (and recovers); only the wall panel stamps the heartbeat; the snapshot record restores every number and
// the reward ledger; use counts are numbers per page and nothing else; a ticked family job adds exactly one marble and says so, a
// routine adds none; Settings offers three bin colours; the Wi-Fi password sits behind the PIN.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4833] node scripts/tests/trust.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4833);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, time = '16:20', { w = 1920, h = 1080, before = null } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  if (before) await page.addInitScript(before);
  await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const C = (page) => page.locator('family-hub-card');
const K = (page) => page.locator('family-hub-card fh-kid');
const pin = async (page) => { for (const d of '1234') await C(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(500); };
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re.source);
const state = (page, id) => page.evaluate((e) => document.querySelector('family-hub-card').hass.states[e]?.state, id);
const list = (page, id) => page.evaluate((e) => document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: e }).then((r) => r.items.map((x) => ({ summary: x.summary, description: x.description, status: x.status }))), id);
const settle = (page) => page.evaluate(() => { const walk = (r) => { r.getAnimations?.().forEach((a) => { try { a.finish(); } catch { /* endless */ } }); r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); }); }; walk(document); });

// 1. calendar health
for (const look of ['glass', 'fridge', 'orbit', 'sports']) { const page = await open(`look=${look}&page=planner&trust=1`);
  ok(`${look}: the planner says quietly how fresh the calendars are`, /^Updated (just now|1 min ago)$/.test((await C(page).locator('.legend [data-act="cal-age"]').innerText()).trim()), await C(page).locator('.legend .calnote').allInnerTexts());
  ok(`${look}: no warning while every calendar answers`, await C(page).locator('.calnote[data-warn]').count() === 0);
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&trust=1'); const card = C(page);
  await page.evaluate(() => { window.__calFail = ['calendar.sam']; });
  await page.clock.runFor('12:00'); await page.waitForTimeout(300);
  ok('one calendar missing two polls is not yet a warning (the limit is 30 minutes)', await card.locator('.calnote[data-warn]').count() === 0, await card.locator('.legend .calnote').allInnerTexts());
  // (batch 9, R-068) a calendar that was not read is named, with the time its kept rows were read, rather than counted as "N min ago"
  ok('the quiet line names the calendar that was not read, with the time of the last full read', /^Updated 4:20 pm · Sam calendar not read$/.test((await card.locator('.legend [data-act="cal-age"]').innerText()).replace(/\s+/g, ' ').trim()), await card.locator('.legend .calnote').allInnerTexts());
  await page.clock.runFor('21:00'); await page.waitForTimeout(300);
  const warn = (await card.locator('.calnote[data-warn] > span').innerText().catch(() => '')).trim();
  ok('a calendar that has not answered for half an hour gets a plain warning, by name', /^The Sam calendar hasn’t updated for 3\d min\. What’s shown may be out of date\.$/.test(warn), warn);
  ok('the warning is a status for a screen reader, and carries words and a picture, not colour alone', await card.locator('.calnote[data-warn][role="status"] svg').count() === 1);
  ok('the rest of the week is still on screen', await card.locator('.calfail').count() === 0);
  ok('the warning stays inside the planner card', await card.evaluate((c) => { const n = c.shadowRoot.querySelector('.calnote[data-warn]').getBoundingClientRect(), p = c.shadowRoot.querySelector('.calnote[data-warn]').closest('section').getBoundingClientRect(); return n.left >= p.left && n.right <= p.right + 0.5 && n.height < 80; }));
  await page.evaluate(() => { window.__calFail = []; });
  await card.locator('.calnote [data-act="cal-retry"]').click(); await page.waitForTimeout(500);
  ok('“Try again” brings it back: the warning goes and the quiet line returns', await card.locator('.calnote[data-warn]').count() === 0 && /^Updated just now$/.test((await card.locator('.legend [data-act="cal-age"]').innerText()).trim()), await card.locator('.legend .calnote').allInnerTexts());
  // unavailable
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.hass = { ...c.hass, states: { ...c.hass.states, 'calendar.riley': { ...c.hass.states['calendar.riley'], state: 'unavailable' } } }; await c.updateComplete; });
  await page.waitForTimeout(200);
  const down = (await card.locator('.calnote[data-warn] > span').innerText().catch(() => '')).trim();
  ok('a calendar Home Assistant calls unavailable is named at once', down === 'The Riley calendar can’t be reached. What’s shown may be out of date.', down);
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sunUp = () => false; c._nightManual = true; c._art.enter(); await c.updateComplete; });
  ok('no warning at night', await page.evaluate(() => { const c = document.querySelector('family-hub-card'); return c._isNight() && !c.shadowRoot.querySelector('.calnote[data-warn]'); }));
  await page.context().close(); }
// (batch 9, R-068) a calendar whose request never answers: the week is drawn from what this screen kept at once, the other calendars come in,
// the silent one keeps its kept rows after the 12-second limit, and the note names it with the time of the last full read
{ const page = await open('look=glass&page=planner&trust=1', '16:18'); const card = C(page);
  const read = () => page.evaluate(() => { const c = document.querySelector('family-hub-card'), by = {}; for (const e of c._events ?? []) by[e.entity] = (by[e.entity] ?? 0) + 1; return { n: (c._events ?? []).length, by, note: (c.shadowRoot.querySelector('.legend [data-act="cal-age"]')?.textContent ?? '').replace(/\s+/g, ' ').trim() }; }); // (the time's own space is a narrow one)
  const full = await read();
  await page.addInitScript(() => { window.__calHang = ['calendar.sam']; });
  await page.reload(); await page.waitForFunction('window.__ready === true');
  const first = await read();
  ok('batch 9: a fresh page draws the week this screen kept at once, while a calendar has not answered', full.n > 0 && first.n === full.n, { full: full.n, atOnce: first.n });
  await page.clock.runFor(13_000); await page.waitForTimeout(300);
  const later = await read();
  ok('batch 9: within 13 seconds the week holds every other calendar\'s events and the silent calendar\'s kept rows', later.n === full.n && Object.keys(full.by).every((k) => later.by[k] === full.by[k]) && (full.by['calendar.sam'] ?? 0) > 0, { full: full.by, later: later.by });
  ok('batch 9: the note names it, with the time of the last full read: "Updated 4:18 pm · Sam calendar not read"', later.note === 'Updated 4:18 pm · Sam calendar not read', later.note);
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&trust=1&calmin=10'); await page.evaluate(() => { window.__calFail = ['calendar.family']; }); await page.clock.runFor('11:30'); await page.waitForTimeout(300);
  ok('the limit comes from the configuration (health.calendar_minutes)', /^The Family calendar hasn’t updated for 1\d min\./.test((await C(page).locator('.calnote[data-warn] > span').innerText().catch(() => '')).trim()));
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&trust=1', '16:20', { w: 390, h: 844 }); await page.evaluate(() => { window.__calFail = ['calendar.sam']; }); await page.clock.runFor('31:00'); await page.waitForTimeout(300);
  ok('on a phone the warning wraps inside the screen', await C(page).evaluate((c) => { const n = c.shadowRoot.querySelector('.calnote[data-warn]'); if (!n) return false; const r = n.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; }));
  await page.context().close(); }

// 2. panel liveness
{ const page = await open('look=glass&page=planner&trust=1'); await page.clock.runFor('11:00');
  ok('a screen that is not the wall panel never stamps the heartbeat', (await calls(page, /input_datetime\.set_datetime input_datetime\.fh_panel_seen/)).length === 0);
  await page.context().close();
  const wall = await open('look=glass&page=planner&trust=1', '16:20', { before: () => { try { localStorage.setItem('fh-wall', 'true'); } catch { /* blocked */ } } });
  await wall.clock.runFor('00:31');
  const first = await calls(wall, /input_datetime\.set_datetime input_datetime\.fh_panel_seen/);
  ok('the wall panel stamps the heartbeat soon after it starts', first.length === 1, first);
  ok('the stamp is the time now', Math.abs(await wall.evaluate(() => document.querySelector('family-hub-card').hass.states['input_datetime.fh_panel_seen'].attributes.timestamp - Date.now() / 1000)) < 60);
  await wall.clock.runFor('10:30');
  const n = (await calls(wall, /input_datetime\.set_datetime input_datetime\.fh_panel_seen/)).length;
  ok('and again every five minutes, no more often', n === 3, n);
  await wall.context().close();
  const none = await open('look=glass&page=planner', '16:20', { before: () => { try { localStorage.setItem('fh-wall', 'true'); } catch { /* blocked */ } } }); await none.clock.runFor('06:00');
  ok('with no heartbeat in the configuration nothing is stamped', (await calls(none, /input_datetime\.set_datetime/)).length === 0);
  await none.context().close(); }
{ const page = await open('look=glass&page=planner&trust=1&sheet=settings&pane=screen'); const S = page.locator('fh-settings');
  const sw = S.getByRole('switch', { name: 'This screen is the wall panel' });
  ok('Settings, Screen: one switch says which screen is the wall panel, off to begin with', await sw.count() === 1 && await sw.getAttribute('aria-checked') === 'false');
  await sw.click(); await page.waitForTimeout(200); await pin(page); // the switch asks for the PIN (batch 1 of the full review)
  ok('switching it on is kept on this screen (not in the saved configuration)', await sw.getAttribute('aria-checked') === 'true' && await page.evaluate(() => localStorage.getItem('fh-wall')) === 'true' && await page.evaluate(() => !JSON.stringify(document.querySelector('family-hub-card')._config).includes('wall')));
  await page.context().close();
  const plain = await open('look=glass&page=planner&sheet=settings&pane=screen');
  ok('a house with no heartbeat set up has no such switch', await plain.locator('fh-settings').getByRole('switch', { name: 'This screen is the wall panel' }).count() === 0);
  await plain.context().close(); }

// 2b. (0.38.42) the parents' hidden way off the wall panel: hold the clock 5 s, then the PIN; nothing on any other screen.
// And on the wall a long press opens no browser menu, but a text box keeps its own.
{ const hold = async (page, ms) => { const b = await C(page).locator('header .clock').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.clock.runFor(ms); await page.waitForTimeout(200); await page.mouse.up(); await page.waitForTimeout(300); };
  const sheet = (page) => C(page).locator('section[data-sheet="wall"]');
  const page = await open('look=glass&page=planner&trust=1&wall=1');
  await hold(page, 3000);
  ok('wall: holding the clock 3 s does nothing', await C(page).locator('fh-pin').count() === 0 && await sheet(page).count() === 0);
  await hold(page, 5200);
  ok('wall: holding it 5 s asks for the PIN, and shows nothing else first', await C(page).locator('fh-pin').count() === 1 && await sheet(page).count() === 0);
  await pin(page);
  ok('then the wall sheet: Leave the panel and Reload the panel', await sheet(page).count() === 1 && await sheet(page).locator('[data-act="wall-leave"]').count() === 1 && await sheet(page).locator('[data-act="wall-reload"]').count() === 1);
  ok('without wall_exit it says Leave is not set up yet', /Not set up yet/.test(await sheet(page).locator('[data-act="wall-leave"]').innerText()));
  await sheet(page).locator('[data-act="wall-leave"]').click(); await page.waitForTimeout(300);
  ok('and a tap on it explains what is missing, calling nothing', /isn’t set up yet/.test(await C(page).locator('.toast').innerText().catch(() => '')) && (await calls(page, /^script\./)).length === 0);
  // with wall_exit set: Leave runs that script
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, wall_exit: 'script.bedtime' }); c._sheet = ''; });
  await page.evaluate(() => { window.__calls = []; }); await page.waitForTimeout(300);
  await hold(page, 5200); if (await C(page).locator('fh-pin').count()) await pin(page);
  await sheet(page).locator('[data-act="wall-leave"]').click(); await page.waitForTimeout(400);
  ok('with wall_exit set, Leave the panel runs that script in Home Assistant', (await calls(page, /script\.turn_on script\.bedtime/)).length === 1, await calls(page, /script/));
  // the browser's long-press menu
  const prevented = (sel) => page.evaluate((sel) => { const c = document.querySelector('family-hub-card'); const el = c.shadowRoot.querySelector(sel); if (!el) return 'missing'; const ev = new MouseEvent('contextmenu', { bubbles: true, composed: true, cancelable: true }); el.dispatchEvent(ev); return ev.defaultPrevented; }, sel);
  ok('wall: a long press on the page opens no browser menu', await prevented('header .clock') === true);
  await page.context().close();
  const other = await open('look=glass&page=planner&trust=1');
  await hold(other, 5200);
  ok('another screen: holding the clock 5 s does nothing at all', await C(other).locator('fh-pin').count() === 0 && await sheet(other).count() === 0);
  ok('another screen keeps the browser menu', await other.evaluate(() => { const el = document.querySelector('family-hub-card').shadowRoot.querySelector('header .clock'); const ev = new MouseEvent('contextmenu', { bubbles: true, composed: true, cancelable: true }); el.dispatchEvent(ev); return ev.defaultPrevented; }) === false);
  await other.context().close(); }

// 3. never lose a point: the snapshot record, wiped and restored
{ const page = await open('look=glass&page=planner&trust=1');
  const r = await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), T = customElements.get('family-hub-card').trust, h = () => c.hass;
    await h().callService('todo', 'add_item', { item: 'Riley: Pick the family movie (100) 2026-11-10' }, { entity_id: 'todo.rewards_owed' });
    const owed = async () => (await h().callWS({ type: 'todo/item/list', entity_id: 'todo.rewards_owed' })).items.filter((x) => x.status === 'needs_action').map((x) => x.summary);
    const ids = ['input_number.family_jar', 'input_number.riley_points', 'input_number.riley_lifetime_points', 'input_number.charlie_points', 'input_number.max_points', 'input_number.max_grow', 'input_text.riley_week', 'input_number.charlie_streak'];
    const read = () => Object.fromEntries(ids.map((id) => [id, h().states[id].state]));
    const before = read(), snap = T.snapshotOf(h(), c._config, await owed(), '2026-11-10'), text = T.snapText(snap);
    await h().callService('todo', 'add_item', { item: snap.d, description: text }, { entity_id: 'todo.family_hub_backup' });
    // the accident: a child's points, the jar and the ledger all wiped
    for (const id of ids.filter((x) => x.startsWith('input_number.'))) await h().callService('input_number', 'set_value', { value: 0 }, { entity_id: id });
    await h().callService('input_text', 'set_value', { value: '' }, { entity_id: 'input_text.riley_week' });
    const line = (await h().callWS({ type: 'todo/item/list', entity_id: 'todo.rewards_owed' })).items[0]; await h().callService('todo', 'remove_item', { item: line.uid }, { entity_id: 'todo.rewards_owed' });
    const wiped = read(), wipedOwed = await owed();
    const kept = (await h().callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_backup' })).items.find((x) => x.summary === '2026-11-10');
    const back = T.snapParse(kept.description), todo = T.restoreCalls(back, c._config, await owed());
    for (const k of todo) await h().callService(k.domain, k.service, k.data, k.target);
    const after = read(), afterOwed = await owed();
    const again = T.restoreCalls(back, c._config, await owed());
    return { before, wiped, after, text, wipedOwed, afterOwed, kids: Object.keys(snap.kids), twice: again.filter((k) => k.domain === 'todo').length, bad: T.snapParse('snap {not json'), n: todo.length }; });
  ok('the record holds every child, the jar and the ledger, as one line of text', r.kids.join(',') === 'riley,charlie,max' && r.text.startsWith('snap {"v":1,"d":"2026-11-10","jar":84,') && r.text.includes('"owed":["Riley: Pick the family movie (100) 2026-11-10"]'), r.text.slice(0, 120));
  ok('the wipe really wiped', r.wiped['input_number.riley_points'] === '0' && r.wiped['input_number.family_jar'] === '0' && r.wipedOwed.length === 0, r.wiped);
  ok('the restore puts every number and word back exactly', JSON.stringify(Object.entries(r.after).map(([k, v]) => [k, /number/.test(k) ? Number(v) : v])) === JSON.stringify(Object.entries(r.before).map(([k, v]) => [k, /number/.test(k) ? Number(v) : v])), r.after);
  ok('and the reward a child was owed is back on the ledger, once', r.afterOwed.join('|') === 'Riley: Pick the family movie (100) 2026-11-10' && r.twice === 0, r.afterOwed);
  ok('a record that cannot be read restores nothing', r.bad === null);
  const ha = await page.evaluate(() => document.querySelector('family-hub-card').trustSetup());
  const snapA = JSON.stringify(ha.automations.family_hub_snapshot ?? {}), rest = JSON.stringify(ha.scripts.fh_restore_points ?? {}), watch = ha.automations.family_hub_panel_watch;
  ok('Home Assistant’s nightly snapshot is built from this configuration: every child, the jar, the ledger, at 2:15 am', ['riley', 'charlie', 'max'].every((k) => snapA.includes(`input_number.${k}_points`) && snapA.includes(`input_number.${k}_lifetime_points`)) && snapA.includes('input_number.family_jar') && snapA.includes('todo.rewards_owed') && snapA.includes('02:15:00') && snapA.includes('todo.family_hub_backup'));
  ok('old snapshots and old counts are cleared by the same automation (nothing for a parent to tidy)', snapA.includes('timedelta(days=35)') && snapA.includes('timedelta(days=62)') && snapA.includes('todo.family_hub_use'));
  ok('one restore script, with an optional date, that sets every child’s numbers', ['riley', 'charlie', 'max'].every((k) => rest.includes(`input_number.${k}_points`)) && rest.includes('"date"') && rest.includes('input_number.set_value') && rest.includes('No snapshot for that date.'));
  ok('the panel watch tells one parent once, in waking hours only', !!watch && watch.triggers.length === 1 && watch.triggers[0].trigger === 'template' && /1200/.test(watch.triggers[0].value_template) && /390/.test(watch.triggers[0].value_template) && watch.actions[0].action === 'notify.mobile_app_demo_one');
  ok('the helpers it needs are listed', ha.helpers.map((x) => `${x.kind}:${x.entity}`).join(',') === 'local_todo:todo.family_hub_backup,local_todo:todo.family_hub_use,input_datetime:input_datetime.fh_panel_seen', ha.helpers);
  await page.context().close();
  const bare = await open('look=glass&page=planner'); const none = await bare.evaluate(() => document.querySelector('family-hub-card').trustSetup());
  ok('with no health settings there is nothing to set up', none.helpers.length === 0 && Object.keys(none.automations).length === 0 && Object.keys(none.scripts).length === 0);
  await bare.context().close(); }

// 4. private use counts
{ const page = await open('look=glass&page=planner&trust=1&timer=0'); const card = C(page);
  await card.locator('nav.dock .item').filter({ hasText: /Groceries$/ }).click(); await page.waitForTimeout(400);
  const field = card.locator('fh-groceries input').first(); await field.click(); await field.fill('secret birthday cake'); await page.waitForTimeout(200);
  await card.locator('header .hb[data-act="more"]').click(); await page.waitForTimeout(400);
  await page.clock.runFor('01:10'); await page.waitForTimeout(300);
  let items = await list(page, 'todo.family_hub_use');
  ok('after a minute the counts are written as one line for this screen and day', items.length === 1 && /^2026-11-10 [a-z0-9]{4}$/.test(items[0].summary), items);
  const rec = JSON.parse(items[0]?.description || '{}');
  ok('opens and taps are counted per page', rec.v === 1 && rec.p.planner?.[0] === 1 && rec.p.groceries?.[0] === 1 && rec.p.groceries?.[1] >= 1 && rec.p['s-more']?.[0] === 1 && rec.p.planner?.[1] >= 1, rec);
  ok('numbers only: page names and counts, nothing that was typed or read', /^\{"v":1,"p":\{("[a-z0-9-]+":\[\d+,\d+\],?)+\}\}$/.test(items[0]?.description ?? '') && !/secret|cake|Riley|Charlie|Max/i.test(JSON.stringify(items)), items[0]?.description);
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = ''; c._kid = 0; c._page = 'kid'; await c.updateComplete; c._kid = 1; await c.updateComplete; });
  await page.waitForTimeout(300); await K(page).locator('.job.row').first().click({ position: { x: 300, y: 10 } }).catch(() => {}); await page.clock.runFor('10:10'); await page.waitForTimeout(300);
  items = await list(page, 'todo.family_hub_use'); const rec2 = JSON.parse(items[0]?.description || '{}');
  ok('the next write updates the same line', items.length === 1 && rec2.p.kid?.[0] === 1, items);
  ok('a child’s page is one page: no count says which child', Object.keys(rec2.p).every((k) => /^(planner|groceries|kid|s-more|morning)$/.test(k)), Object.keys(rec2.p));
  const tot = await page.evaluate(async () => { const T = customElements.get('family-hub-card').trust, h = document.querySelector('family-hub-card').hass; await h.callService('todo', 'add_item', { item: '2026-11-10 zzzz', description: '{"v":1,"p":{"planner":[2,5]}}' }, { entity_id: 'todo.family_hub_use' }); return T.useTotals((await h.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_use' })).items, '2026-11-10'); });
  ok('a readout adds the screens together', tot.planner[0] === 3 && tot.planner[1] >= 6, tot);
  await page.context().close();
  const off = await open('look=glass&page=planner'); await off.clock.runFor('01:10');
  ok('with no list in the configuration nothing is counted in Home Assistant', (await list(off, 'todo.family_hub_use')).length === 0);
  await off.context().close(); }

// 5. the jar, tied to the jobs (the second review's cut, item 7: one reward shown per family job; the jar card one line, how it fills behind a tap)
for (const look of ['glass', 'fridge', 'orbit', 'sports']) { const page = await open(`look=${look}&page=kid&kid=0`); const kid = K(page); // a child's page is animated unless calm is chosen (0.33.3)
  const rows = await kid.locator('.job.row').evaluateAll((els) => els.map((e) => ({ t: e.querySelector('.t').textContent.trim(), marble: e.querySelectorAll('.marble, .mb').length, pts: e.querySelector('.plus')?.textContent.trim() ?? '' })));
  const job = rows.find((x) => x.t === 'Unpack the dishwasher'), routine = rows.find((x) => x.t === 'Homework'), grow = rows.find((x) => /Clarinet/.test(x.t));
  // (the second review's cut, item 7) one reward shown per family job: its points; the lane's heading says each adds a marble
  ok(`${look}: a family job shows one reward, its points; no “+1” marble beside them`, job?.marble === 0 && job.pts === '+10' && !rows.some((x) => /\+1$/.test(x.pts)), job);
  ok(`${look}: routines and growing carry no marble either`, routine?.marble === 0 && grow?.marble === 0, [routine, grow]);
  ok(`${look}: the lane says where marbles come from`, (await kid.locator('.sec', { hasText: 'Family jobs' }).innerText()).replace(/\s+/g, ' ').trim() === 'Family jobs each one adds a marble to the jar');
  const jar = (await kid.locator('section[aria-label="Family jar"]').innerText()).replace(/\s+/g, ' ').trim();
  ok(`${look}: the jar card is one line, how many marbles to the treat`, /^36 marbles to a family treat$/i.test(jar) && await kid.locator('section[aria-label="Family jar"] .jarwhy').count() === 0, jar);
  await kid.locator('[data-act="jar-open"]').click(); await page.waitForTimeout(300);
  const jo = (await kid.locator('section[aria-label="Family jar"]').innerText()).replace(/\s+/g, ' ').trim();
  ok(`${look}: a tap on it says how it fills, with one family total for today`, /^36 marbles to a family treat 3 added today\. Every family job adds a marble\. Routines and growing add none\.$/i.test(jo) && await kid.locator('[data-act="jar-open"]').getAttribute('aria-expanded') === 'true', jo);
  await page.clock.runFor(13_000); await page.waitForTimeout(200);
  ok(`${look}: and it closes by itself after a while`, await kid.locator('section[aria-label="Family jar"] .jarwhy').count() === 0 && await kid.locator('[data-act="jar-open"]').getAttribute('aria-expanded') === 'false');
  if (look === 'glass') {
    await kid.locator('.job.row', { hasText: 'Homework' }).click(); await page.waitForTimeout(500);
    ok('ticking a routine adds no marble', (await calls(page, /script\.fh_add_points/)).length === 0 && await state(page, 'input_number.family_jar') === '84' && await kid.locator('.marble.fly').count() === 0);
    await kid.locator('.job.row', { hasText: 'Clarinet' }).locator('.hit').click(); await page.waitForTimeout(500);
    ok('ticking a growing job adds no marble', (await calls(page, /script\.fh_add_points .*"jar":1/)).length === 0 && await state(page, 'input_number.family_jar') === '84');
    await kid.locator('.job.row', { hasText: 'Unpack the dishwasher' }).click(); await page.waitForTimeout(150);
    ok('ticking a family job sends a marble on its way from the row', await kid.locator('.marble.fly').count() === 1);
    const from = await kid.evaluate((k) => { const m = k.shadowRoot.querySelector('.marble.fly'), an = m.getAnimations()[0]; an.pause(); an.currentTime = 0; const o = m.getBoundingClientRect(), box = [...k.shadowRoot.querySelectorAll('.job.row')].find((r) => /Unpack the dishwasher/.test(r.textContent)).querySelector('.check').getBoundingClientRect(); const d = { dx: Math.abs(o.left + o.width / 2 - (box.left + box.width / 2)), dy: Math.abs(o.top + o.height / 2 - (box.top + box.height / 2)) }; an.currentTime = an.effect.getComputedTiming().duration - 1; const e = m.getBoundingClientRect(), j = k.shadowRoot.querySelector('.jar svg').getBoundingClientRect(); d.endIn = e.left + e.width / 2 >= j.left && e.left + e.width / 2 <= j.right && e.top + e.height / 2 >= j.top - 4 && e.top + e.height / 2 <= j.bottom; an.currentTime = 0; an.play(); return d; });
    ok('it leaves from the ticked box and lands in the jar (measured in the zoomed card: 0.38.27)', from.dx < 3 && from.dy < 3 && from.endIn, from);
    await page.waitForTimeout(500); await settle(page); await page.waitForTimeout(300);
    const adds = await calls(page, /script\.fh_add_points .*"jar":1/);
    ok('and adds exactly one marble', adds.length === 1 && await state(page, 'input_number.family_jar') === '85', adds);
    await kid.locator('.marble.fly').first().waitFor({ state: 'detached', timeout: 4000 }).catch(() => {}); // (23 Nov: beside another suite its flight outran the fixed wait above)
    ok('the marble lands and is cleared away', await kid.locator('.marble.fly').count() === 0);
    const jar2 = (await kid.locator('section[aria-label="Family jar"]').innerText()).replace(/\s+/g, ' ').trim();
    ok('the jar card counts it: one fewer to go', /^35 marbles to a family treat$/i.test(jar2), jar2);
    await kid.locator('[data-act="jar-open"]').click(); await page.waitForTimeout(300);
    const jar3 = (await kid.locator('section[aria-label="Family jar"] .jarwhy').innerText()).replace(/\s+/g, ' ').trim();
    ok('and one more today, behind the tap', /^4 added today\. Every family job adds a marble\./.test(jar3), jar3);
    ok('the points still go to the child who did it', await state(page, 'input_number.riley_points') === '130');
  }
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=0', '16:20', { before: () => { try { localStorage.setItem('family-hub-kid-riley', JSON.stringify({ calm: true })); } catch { /* blocked */ } } }); const kid = K(page); // calm is a choice (0.33.3): this child has made it
  await kid.locator('.job.row', { hasText: 'Unpack the dishwasher' }).click(); await page.waitForTimeout(200);
  ok('in calm mode (a child’s own choice) nothing flies; the marble is still added', await kid.locator('.marble.fly').count() === 0 && (await calls(page, /script\.fh_add_points .*"jar":1/)).length === 1);
  await page.context().close();
  const nohist = await open('look=glass&page=kid&kid=0&jarbase=none');
  await K(nohist).locator('[data-act="jar-open"]').click(); await nohist.waitForTimeout(300);
  const j = (await K(nohist).locator('section[aria-label="Family jar"]').innerText()).replace(/\s+/g, ' ').trim();
  ok('without history the card makes no claim about today', /Every family job adds a marble\. Routines/.test(j) && !/added today/.test(j), j);
  await nohist.context().close();
  const older = await open('look=glass&page=kid&kid=0&older=1'); await K(older).locator('[data-act="jar-open"]').click(); await older.waitForTimeout(300);
  ok('an older child reads the same rule', (await K(older).locator('.sec', { hasText: 'Family jobs' }).innerText()).replace(/\s+/g, ' ').trim() === 'Family jobs each one adds a marble to the jar' && /Routines and practice add none\./.test(await K(older).locator('section[aria-label="Family jar"]').innerText()));
  await older.context().close();
  const all = await open('look=glass&page=kid&kid=1'); await K(all).locator('[data-act="jar-open"]').click(); await all.waitForTimeout(300); const t = await all.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot; return r.querySelector('section[aria-label="Family jar"]').textContent; });
  ok('the total is the family’s: no name beside it', /3 added today/.test(t) && !/Riley|Charlie|Max/.test(t), t.replace(/\s+/g, ' ').trim());
  await all.context().close();
  const small = await open('look=glass&page=kid&kid=0', '16:20', { w: 1312, h: 668 }); const sj = (await K(small).locator('section[aria-label="Family jar"]').innerText()).replace(/\s+/g, ' ').trim();
  ok('on a smaller screen the jar card is the same one line', /^36 marbles to [^.]+$/i.test(sj), sj);
  ok('and the rule is still on the lane', (await K(small).locator('.sec', { hasText: 'Family jobs' }).innerText()).includes('each one adds a marble to the jar'));
  await small.context().close();
  const wind = await open('look=glass&page=kid&kid=0', '19:20'); const w = (await K(wind).locator('section[aria-label="Family jar"]').innerText()).replace(/\s+/g, ' ').trim();
  ok('near bedtime the jar card is its one line', /^36 marbles to [^.]+$/i.test(w), w);
  await K(wind).locator('[data-act="jar-open"]').click(); await wind.waitForTimeout(300);
  const w2 = (await K(wind).locator('section[aria-label="Family jar"] .jarwhy').innerText()).replace(/\s+/g, ' ').trim();
  ok('and behind the tap the rule, with nothing to count near bedtime', /^Every family job adds a marble\. Routines and growing add none\.$/.test(w2), w2);
  await wind.context().close(); }
{ const page = await open('look=glass&page=planner&sheet=settings&pane=rewards'); const txt = await page.locator('fh-settings').evaluate((e) => e.shadowRoot.textContent);
  ok('Settings says marbles too', /Marbles to fill the jar/.test(txt) && /\d+ marbles/.test(txt) && !/Points to fill the jar/.test(txt));
  await page.context().close(); }

// 6. three bin colours
{ const page = await open('look=glass&page=planner&sheet=settings&pane=house'); const S = page.locator('fh-settings');
  for (const g of ['Bins every week', 'Bins taking turns']) { const c = await S.getByRole('group', { name: g }).locator('button').evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    ok(`Settings, ${g}: exactly red, yellow and green, each with what it is for`, c.join('|') === 'Redgeneral waste|Yellowrecycling|Greengarden' || c.join('|') === 'Red general waste|Yellow recycling|Green garden', c); }
  ok('no leftover note when only real bins are saved', await S.locator('[data-act="bin-extra"]').count() === 0);
  await page.context().close();
  const old = await open('look=glass&page=planner&bins=old&sheet=settings&pane=house'); const O = old.locator('fh-settings');
  ok('colours saved from the older list are named once as not bins', (await O.locator('[data-act="bin-extra"]').innerText()).trim() === 'Blue and Purple: not a bin here. They go when you save.', await O.locator('[data-act="bin-extra"]').allInnerTexts());
  ok('and still not offered', await O.getByRole('group', { name: 'Bins every week' }).locator('button').count() === 3);
  await O.getByRole('group', { name: 'Night the bins go out' }).getByRole('button', { name: 'Tue' }).click(); await old.waitForTimeout(200);
  await O.locator('.sft [data-act="save"]').click(); await old.waitForTimeout(700);
  const saved = await old.evaluate(() => window.__dash.views[0].sections[0].cards[1].cards[0].bins);
  ok('saving drops them', saved.always.join(',') === 'green' && saved.alternate.join(',') === 'yellow,red' && saved.day === 2, saved);
  await old.context().close();
  const pl = await open('look=glass&page=planner&bins=old&sheet=sitter'); const txt = await C(pl).evaluate((c) => c.shadowRoot.querySelector('.sheet').textContent);
  ok('the house-info bin line reads only real bins', /green/.test(txt) && !/blue|purple/i.test(txt));
  ok('the planner’s bin line reads only real bins on every week', await pl.evaluate(() => { const c = document.querySelector('family-hub-card'); return [0, 7, 14, 21].every((n) => { const d = new Date(); d.setDate(d.getDate() + n); return c._bins(d).bins.every((b) => ['red', 'yellow', 'green'].includes(b)) && c._bins(d).bins.length === 2; }); }));
  await pl.context().close(); }

// 7. the Wi-Fi password behind the PIN
{ const page = await open('look=glass&page=planner&sheet=sitter'); const card = C(page); const text = () => card.evaluate((c) => c.shadowRoot.querySelector('.sheet').textContent);
  ok('House info names the network but not the password', /Example-Guest/.test(await text()) && !/welcome-in/.test(await text()));
  ok('everything else is still there at once', /In an emergency call 000/.test(await text()) && /Who to ring/.test(await text()) && /Bin night/.test(await text()));
  const show = card.locator('.sheet [data-act="wifi-show"]');
  ok('“Show” is a full-size button', await show.evaluate((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)) >= 44);
  await show.click(); await page.waitForTimeout(400);
  ok('it asks for the PIN', await page.evaluate(() => document.querySelector('family-hub-card')._pinAsk?.reason) === 'Show the Wi-Fi password?');
  await pin(page);
  ok('the right PIN shows the password', /welcome-in/.test(await text()));
  await page.clock.runFor('02:05'); await page.waitForTimeout(200);
  ok('two minutes later it is hidden again', !/welcome-in/.test(await text()) && await show.count() === 1);
  await show.click(); await page.waitForTimeout(300); await pin(page);
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = ''; await c.updateComplete; c._sheet = 'sitter'; await c.updateComplete; });
  ok('closing the sheet hides it too', !/welcome-in/.test(await text()));
  await page.context().close();
  const open1 = await open('look=glass&page=planner&sheet=sitter&nopin=1');
  ok('a house with no PIN shows it as before', /welcome-in/.test(await C(open1).evaluate((c) => c.shadowRoot.querySelector('.sheet').textContent)));
  await open1.context().close(); }

// 4d: the planner's rail and week. The jar is one line, the rest behind a tap (the second review's cut, item 7); Reminders says how many more beside its name and cuts no row
// (129); bin night is marked on its own day; "+N more" on a busy day stands out on today's column and opens the day
{ const norm = (t) => t.replace(/\s+/g, ' ').trim();
  for (const look of ['glass', 'fridge', 'orbit', 'sports', 'obsidian']) { const page = await open(`look=${look}&page=planner&trust=1&digest=two&approve=1&voice=1`); await settle(page);
    const jar = norm(await C(page).locator('aside .card.jar').innerText());
    const jh = await C(page).evaluate((c) => { const g = c.shadowRoot.querySelector('aside .card.jar .jargo'); return { lines: Math.round(g.getBoundingClientRect().height / parseFloat(getComputedStyle(g).lineHeight) / (g.getBoundingClientRect().width / g.offsetWidth)) }; });
    ok(`${look}: the rail’s jar is one line, marbles to go, on one line`, /^36 marbles to go$/.test(jar) && jh.lines === 1 && await C(page).locator('aside .card.jar .jarpic svg rect[clip-path]').count() === 1, [jar, jh]);
    if (look === 'glass') { await C(page).locator('aside .card.jar').click(); await page.waitForTimeout(400);
      const said = norm(await C(page).locator('.toasts .toast').innerText().catch(() => ''));
      ok('a tap on the rail’s jar says today’s family total, the rule and the treat', /^3 added today\. Every family job adds a marble\. Routines and practice add none\.( When it is full: .+\.)?$/.test(said), said); }
    const r = await C(page).evaluate((c) => { const root = c.shadowRoot, list = root.querySelector('.remlist'), card = root.querySelector('.card.rems'), more = root.querySelector('.remmore'), lb = list.getBoundingClientRect(), cb = card.getBoundingClientRect();
      const rows = [...list.querySelectorAll('.rem')].map((e) => e.getBoundingClientRect());
      return { shown: rows.length, more: more?.textContent.trim() ?? '', inHead: !!more?.closest('.remhead'), cut: rows.filter((b) => b.bottom > lb.bottom + 0.5 || b.bottom > cb.bottom + 0.5).length, moreIn: more ? more.getBoundingClientRect().bottom <= cb.bottom : true, total: c._reminders.length }; });
    ok(`${look}: Reminders says how many more beside its name, and no row is cut`, r.inHead && r.cut === 0 && r.moreIn && r.shown >= 1 && r.more === `+${r.total - r.shown} more`, r);
    const bins = await C(page).locator('.week .col .binmk').evaluateAll((b) => b.map((x) => [x.closest('.col').querySelector('.dayhead').textContent.trim().slice(0, 3), x.getAttribute('aria-label')]));
    ok(`${look}: bin night is marked on its own day of the week, and only there`, bins.length === 1 && bins[0][0] === 'Mon' && /^Bin night: the .+ go(es)? out$/.test(bins[0][1]), bins);
    await page.context().close(); }
  for (const [look, w, h] of [['glass', 1920, 1080], ['sports', 1920, 1080], ['obsidian', 1920, 1080], ['glass', 1180, 820]]) {
    const pg = await open(`look=${look}&page=planner`, '16:20', { w, h });
    await pg.evaluate(() => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, private: ['Netball', 'Gym', 'Kindy', 'Site', 'Trumpet', 'Swimming', 'Beach'] }); }); await pg.waitForTimeout(600); await settle(pg);
    const b = await C(pg).evaluate((c) => { const col = c.shadowRoot.querySelector('.week .col .binmk').closest('.col'), hd = col.querySelector('.dayhead'), m = hd.querySelector('.binmk'), shown = getComputedStyle(m).display !== 'none'; return { bin: col.getAttribute('data-bin'), over: hd.scrollWidth - hd.clientWidth, shown, inside: !shown || m.getBoundingClientRect().right <= col.getBoundingClientRect().right + 0.5, lock: !!hd.querySelector('.pchip') }; });
    ok(`${look} at ${w}: on a bin night with a private reminder the lock and the bin mark share the heading inside the column${w < 1920 ? ' (or the mark gives way)' : ''}`, b.lock && b.over <= 1 && b.inside && (w < 1920 || b.shown), b);
    await pg.context().close(); }
  const none = await open('look=glass&page=planner&jarbase=none'); await settle(none);
  await C(none).locator('aside .card.jar').click(); await none.waitForTimeout(400);
  ok('with no history the rail’s jar leaves out today’s count', /^Every family job adds a marble\./.test(norm(await C(none).locator('.toasts .toast').innerText())), norm(await C(none).locator('.toasts .toast').innerText()));
  await none.context().close();
  const small = await open('look=glass&page=planner', '16:20', { w: 1312, h: 668 }); await settle(small);
  ok('on a smaller screen the rail’s jar is the same one line', /^36 marbles to go$/.test(norm(await C(small).locator('aside .card.jar').innerText())), norm(await C(small).locator('aside .card.jar').innerText()));
  await small.context().close();
  const busy = await open('look=glass&page=planner&events=many'); await settle(busy);
  const pill = await C(busy).evaluate((c) => { const col = c.shadowRoot.querySelector('.week .col.today'), b = col.querySelector('.more'), p = b?.querySelector('.mpill'); return b ? { label: b.getAttribute('aria-label'), bg: getComputedStyle(p).backgroundColor, col: getComputedStyle(col).backgroundColor, arrow: !!p.querySelector('svg'), text: p.textContent.trim() } : null; });
  // (batch 8) the pill now says what it hides: at 4:20 pm the busy day's hidden cards are mostly over, so "N earlier · +M more"
  ok('a busy day says how many more on a pill that stands out on today’s column, with an arrow', !!pill && /^(\+\d+ more|\d+ earlier( · \+\d+ more)?)$/.test(pill.text) && pill.bg !== pill.col && pill.arrow && /Open the day$/.test(pill.label), pill);
  await C(busy).locator('.week .col.today .more').click(); await busy.waitForTimeout(300);
  ok('and opens the day', await C(busy).evaluate((c) => c._view) === 'day');
  await busy.context().close(); }

// ---- batch 44 (R-012, R-025; question 29b's and 11's defaults): House info for a stranger ----
{ const norm = (t) => t.replace(/\s+/g, " ").trim();
  const notes = (page) => page.evaluate(() => (window.__calls ?? []).filter((c) => /^notify\./.test(c)).length);
  const sos = (page) => C(page).locator('.sheet .sosbtn');
  // a hold on the page's own clock: down, 1.6 s, up; then a real moment for the sends to settle
  const hold = async (page) => { const b = sos(page); await b.dispatchEvent('pointerdown'); await page.clock.runFor(1600); await page.waitForTimeout(250); await b.dispatchEvent('pointerup'); await page.waitForTimeout(150); };
  const sounds = (page, from) => page.evaluate((n) => (window.__fhSounds ?? []).slice(n).map((l) => ({ s: l.s, played: l.played, why: l.why ?? '' })), from);
  const logLen = (page) => page.evaluate(() => (window.__fhSounds ?? []).length);
  const btnText = (page) => sos(page).evaluate((b) => b.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
  { const page = await open('look=glass&page=planner&sheet=sitter');
    ok('44 (batch 18, a guard): the Alert button’s second line says “to their phones”', /to their phones/.test(await btnText(page)), await btnText(page));
    await page.evaluate(() => { window.__calls = []; }); await hold(page);
    const first = await notes(page), t1 = await btnText(page);
    await page.clock.runFor(20_000); await page.waitForTimeout(100); await hold(page);
    const second = await notes(page), t2 = await btnText(page);
    ok('44 (R-012): after an alert reached both phones, a second hold 20 s later sends no notice, and the button shows when it was sent and the 000 line', first === 2 && second === 2 && /Sent at \d{1,2}:\d\d\s?[ap]m/.test(t2) && /000/.test(t2), { first, second, t1, t2 });
    await page.clock.runFor(45_000); await page.waitForTimeout(150); await page.evaluate(() => { window.__calls = []; }); await hold(page);
    ok('44 (R-012, a guard): a minute after the send the button is live again: a hold sends', await notes(page) === 2, await notes(page));
    await page.context().close(); }
  { const page = await open('look=glass&page=planner&sheet=sitter');
    await page.evaluate(() => { window.__calls = []; window.__notifyFail = true; }); await hold(page);
    const t = await btnText(page); await page.clock.runFor(10_000); await page.waitForTimeout(100);
    await page.evaluate(() => { window.__notifyFail = false; window.__calls = []; }); await hold(page);
    ok('44 (R-012, a guard): with every notice refused the button is live at once and shows no sent time: a second hold 10 s later does send', !/Sent at/.test(t) && await notes(page) === 2, { t, n: await notes(page) });
    await page.context().close(); }
  // with every notice refused, the send asks for the alarm (the one class no switch silences), never the knock: four ways
  for (const [name, qs, time, before] of [['in Glass', 'look=glass', '16:20', null], ['with Sounds Off', 'look=glass', '16:20', () => { try { localStorage.setItem('family-hub-sounds', 'off'); } catch {} }],
    ['in muted quiet hours at 8:40 pm', 'look=glass&quietmute=1', '20:40', null], ['in Obsidian', 'look=obsidian', '16:20', null]]) {
    const page = await open(`${qs}&page=planner&sheet=sitter`, time, { before });
    await page.evaluate(() => { window.__notifyFail = true; }); const n = await logLen(page); await hold(page);
    const got = await sounds(page, n), alarm = got.find((l) => l.s === 'alarm');
    ok(`44 (R-012): with every notice refused ${name}, the send asks for the alarm and it is not silenced`, !!alarm && !['muted', 'off', 'silent here'].includes(alarm.why), got);
    await page.context().close(); }
  { const page = await open('look=glass&page=planner&sheet=sitter');
    await page.evaluate(() => { window.__notifyFail = 'notify.mobile_app_demo_two'; }); const n = await logLen(page); await hold(page);
    const got = await sounds(page, n);
    ok('44 (R-012): with one of two phones refusing, the send asks for no chime and no alarm', !got.some((l) => l.s === 'done' || l.s === 'alarm') && /Sent to 1 of 2 phones/.test(await C(page).locator('.sosnote').innerText()), got);
    await page.context().close(); }
  // "Who is home": only when every listed parent is tracked (question 29b's default)
  const who = (page) => C(page).evaluate(async (c) => { const r = c.shadowRoot; c._sheet = 'sitter'; await c.updateComplete; const info = /Who is home/.test(r.querySelector('.sheet').textContent);
    c._sheet = 'more'; await c.updateComplete; const more = !!r.querySelector('.sheet[data-sheet="more"] .presence'); c._sheet = ''; await c.updateComplete;
    return { info, more, name: r.querySelector('header [data-act="more"]').getAttribute('aria-label') }; });
  { const page = await open('look=glass&page=planner');
    await C(page).evaluate(async (c) => { c.setConfig({ ...c._config, people: c._config.people.map((p) => p.name === 'Sam' ? { name: p.name, colour: p.colour } : p) }); await c.updateComplete; });
    const r = await who(page);
    ok('44 (29b’s default): with one of two parents tracked, neither House info nor More holds “Who is home”, and the More button’s name does not say it', !r.info && !r.more && !/who is home/.test(r.name), r);
    await page.context().close(); }
  { const page = await open('look=glass&page=planner'); const r = await who(page);
    ok('44 (29b’s default, a guard): with both parents tracked, House info and More hold it and the More button’s name says it', r.info && r.more && /who is home/.test(r.name), r);
    await page.context().close(); }
  // the Wi-Fi row: "ask a parent" in sight; Show uses the strict pad, so the parents' PIN opens no window as they walk out
  { const page = await open('look=glass&page=planner&sheet=sitter&unlock=5'); const card = C(page);
    const row = norm(await card.locator('.sheet [data-act="wifi-pw"]').innerText());
    await card.locator('.sheet [data-act="wifi-show"]').click(); await page.waitForTimeout(400); await pin(page);
    const shown = /welcome-in/.test(await card.evaluate((c) => c.shadowRoot.querySelector('.sheet').textContent));
    await card.evaluate(async (c) => { c._sheet = ''; await c.updateComplete; c._openLooks(); await c.updateComplete; });
    const asks = await card.evaluate((c) => c._pinAsk?.reason ?? '');
    ok('44 (11’s default): the Wi-Fi row says “Password … ask a parent”, and a right PIN on Show shows it but leaves Looks still asking', /^Password\b/.test(row) && /ask a parent/.test(row) && shown && asks === 'Change the look?', { row, shown, asks });
    await page.context().close(); }
  // R-025: on the wall the numbers are plain text; elsewhere they still dial
  { const page = await open('look=glass&page=planner&sheet=sitter', '16:20', { before: () => { try { localStorage.setItem('fh-wall', 'true'); } catch {} } });
    const r = await C(page).evaluate((c) => { const s = c.shadowRoot.querySelector('.sheet'); return { links: s.querySelectorAll('a[href^="tel:"]').length, shown: /0400 000 001/.test(s.textContent) }; });
    ok('44 (R-025): on a screen marked the wall, House info holds no dial link and still shows the numbers', r.links === 0 && r.shown, r);
    await page.context().close(); }
  { const page = await open('look=glass&page=planner&sheet=sitter');
    ok('44 (R-025, a guard): on any other screen the numbers still dial', await C(page).locator('.sheet a[href^="tel:"]').count() === 3);
    await page.context().close(); } }
// ---- end batch 44 ----

await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fails.length} failed${errs.length ? `, ${errs.length} page errors` : ''}`);
for (const f of fails) console.log('FAILED: ' + f);
for (const e of [...new Set(errs)].slice(0, 10)) console.log('ERROR: ' + e);
process.exit(fails.length || errs.length ? 1 : 0);
