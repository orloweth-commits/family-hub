// The Notes page (0.38.52): notes, lists and reminders on the family's board; the reminder automation; the calendar's lists; every look and size.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4833] node scripts/tests/notes.mjs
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
const open = async (qs, { time = '16:20', w = 1920, h = 1080 } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU' }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(400); return page; };
const card = (page, f) => page.evaluate(`(${f})(document.querySelector('family-hub-card'))`);
const up = (page) => page.locator('family-hub-card .artm:not([data-closing])').count();
const ahead = async (page, t) => { await page.clock.fastForward(t); await page.waitForTimeout(1250); };
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re);
const shut = (page) => page.context().close();

const N = (page, f) => page.evaluate(`(${f})(document.querySelector('family-hub-card').shadowRoot.querySelector('fh-notes'))`);
const store = (page) => page.evaluate(() => window.__calls ?? []);
const press = async (page, text) => { for (const ch of text) { const k = ch === ' ' ? 'space' : ch; await page.locator('fh-notes .keys .key').filter({ hasText: new RegExp(`^${k.replace(/[.?!]/g, '\\$&')}$`, 'i') }).first().click(); } };

// 1. (0.38.52) Notes is in the dock (after Groceries) in every look, its drawing carries the count, and the board shows the notes
for (const look of ['glass', 'fridge', 'orbit', 'obsidian', 'sports']) {
  const page = await open(`look=${look}&page=planner`);
  const nav = await page.locator('family-hub-card .dock [data-nav]').evaluateAll((b) => b.map((x) => x.getAttribute('data-nav')));
  ok(`0.38.52 ${look}: Notes in the dock, after Groceries`, nav.indexOf('note') === nav.indexOf('cart') + 1, nav);
  await page.locator('family-hub-card .dock [data-nav=note]').click(); await page.waitForTimeout(600);
  const cards = await page.locator('fh-notes .note').count();
  ok(`0.38.52 ${look}: the board shows the three open notes, the done one kept aside`, cards === 3 && /Done \(1\)/.test(await page.locator('fh-notes .ndone').textContent()), cards);
  await shut(page); }

// 2. a new note written on the panel's own keys, from a child, for a parent
{ const page = await open('page=notes'); await page.evaluate(() => { window.__calls = []; });
  await page.getByRole('button', { name: 'New note' }).click(); await page.waitForTimeout(300);
  ok('0.38.52: New note opens the editor with the title being typed on the panel\'s keys', await page.locator('fh-notes .nsheet .keys').count() === 1);
  await page.locator('fh-notes textarea.nfield').click(); await press(page, 'hi mum');
  await page.getByRole('button', { name: 'Hide the keyboard' }).click(); await page.waitForTimeout(150);
  await page.locator('fh-notes .erow', { hasText: 'From' }).getByRole('button', { name: 'Riley' }).click();
  await page.locator('fh-notes .erow', { hasText: 'For' }).getByRole('button', { name: 'Sam', exact: true }).click();
  await page.getByRole('button', { name: 'Stick it up' }).click(); await page.waitForTimeout(500);
  const add = (await store(page)).find((x) => /todo\.add_item todo\.family_notes/.test(x)) ?? '';
  ok('0.38.52: it goes to the Family notes list, its first line as the summary', /"item":"Hi mum"/.test(add), add.slice(0, 160));
  const rec = await page.evaluate(() => { const L = window.__store?.['todo.family_notes']; return null; });
  const board = await page.locator('fh-notes .note').allTextContents();
  ok('0.38.52: the new note is on the board, from Riley for Sam', board.some((t) => /Hi mum/.test(t) && /Riley/.test(t) && /Sam/.test(t)), board.map((t) => t.slice(0, 40)));
  await shut(page); }

// 3. a packing list from a template, ticked on the board; the record reads back the same
{ const page = await open('page=notes'); await page.evaluate(() => { window.__calls = []; });
  await page.getByRole('button', { name: 'New list' }).click(); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Beach day' }).click(); await page.waitForTimeout(150);
  ok('0.38.52: a template fills the list and its title', await N(page, (n) => n._edit.items.length === 10 && n._edit.title === 'Packing: beach day'));
  await page.getByRole('button', { name: 'Put the list up' }).click(); await page.waitForTimeout(500);
  const card = page.locator('fh-notes .note', { hasText: 'Packing: beach day' });
  ok('0.38.52: the list is on the board, 10 of 10 to go', /10 of 10 to go/.test(await card.textContent()));
  await page.evaluate(() => { window.__calls = []; }); await card.getByRole('checkbox', { name: 'Sunscreen' }).click(); await page.waitForTimeout(400);
  const up = (await store(page)).find((x) => /todo\.update_item todo\.family_notes/.test(x)) ?? '';
  ok('0.38.52: a tick on the board saves at once', /update_item/.test(up) && /9 of 10 to go/.test(await card.textContent()), up.slice(0, 120));
  const back = await N(page, (n) => { const x = n._notes.find((y) => y.title === 'Packing: beach day'); return x && x.items.find((i) => i.t === 'Sunscreen').d && x.kind === 'list' && x.colour === 'blue'; });
  ok('0.38.52: read back from the list, the tick, the kind and the colour are as saved', !!back);
  await shut(page); }

// 4. a reminder: saved with its time as the item's due, and the reminder automation written once, for the notify phones
{ const page = await open('page=notes'); await page.evaluate(() => { window.__calls = []; });
  await page.getByRole('button', { name: 'Reminder' }).click(); await page.waitForTimeout(300);
  await page.locator('fh-notes input.nfield').first().click(); await press(page, 'bins');
  await page.getByRole('button', { name: 'Hide the keyboard' }).click(); await page.waitForTimeout(150);
  await page.getByRole('button', { name: /Tomorrow 7 am/ }).click(); await page.getByRole('button', { name: 'Stick it up' }).click(); await page.waitForTimeout(600);
  const calls = await store(page);
  const add = calls.find((x) => /add_item todo\.family_notes/.test(x)) ?? '';
  const rem = await N(page, (n) => n._notes.find((x) => x.title === 'Bins')?.remind ?? '');
  ok('0.38.52: the reminder is saved with its time and offset (tomorrow 7 am)', /^2026-11-11T07:00:00\+08:00$/.test(rem) && /todo\.add_item todo\.family_notes/.test(add), rem);
  // (batch 25) the save no longer writes the automation by itself: Settings, Health names it, and a parent's press there writes it
  ok('batch 25: the save writes no automation (the note reminders are written by a parent’s press in Settings, Health)', !calls.some((x) => /api\.POST config\/automation/.test(x)), calls.filter((x) => /api/.test(x)));
  const auto = await page.evaluate(() => document.querySelector('family-hub-card').automationsNow().family_hub_notes);
  ok('0.38.52: it sends to the notes phones and marks the note sent', JSON.stringify(auto).includes('notify.mobile_app_alex') && JSON.stringify(auto).includes('\\"sent\\":true') && auto.triggers[0].trigger === 'time_pattern', JSON.stringify(auto).slice(0, 120));
  ok('0.38.52: the card shows when it will be sent', /Tomorrow 7 am/.test(await page.locator('fh-notes .note', { hasText: 'Bins' }).textContent()));
  await shut(page); }

// 5. deleting is a parent's: the PIN first; done notes come back
{ const page = await open('page=notes'); await page.evaluate(() => { window.__calls = []; });
  await page.locator('fh-notes .note', { hasText: 'Book the vet' }).locator('.nopen').click(); await page.waitForTimeout(300);
  await page.locator('fh-notes .nfoot').getByRole('button', { name: 'Delete' }).click(); await page.waitForTimeout(300);
  ok('0.38.52: Delete asks for the parent PIN', await page.locator('fh-notes fh-pin').count() === 1);
  ok('0.38.52: nothing is deleted before the PIN', !(await store(page)).some((x) => /remove_item/.test(x)));
  await page.locator('fh-notes fh-pin').evaluate((p) => p.dispatchEvent(new CustomEvent('ok'))); await page.waitForTimeout(500);
  ok('0.38.52: after the PIN it is deleted', (await store(page)).some((x) => /remove_item todo\.family_notes/.test(x)) && !(await page.locator('fh-notes .note', { hasText: 'Book the vet' }).count()));
  await page.locator('fh-notes .note', { hasText: 'swimming bag' }).locator('.nopen').click(); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Done with it' }).click(); await page.waitForTimeout(500);
  ok('0.38.52: Done with it takes a note off the board into Done', !(await page.locator('fh-notes .note', { hasText: 'swimming bag' }).count()) && /Done \(2\)/.test(await page.locator('fh-notes .ndone').textContent()));
  await page.locator('fh-notes .ndone').click(); await page.waitForTimeout(300); await page.locator('fh-notes .ncell', { hasText: 'swimming bag' }).getByRole('button', { name: 'Put it back' }).click(); await page.waitForTimeout(500);
  await page.locator('fh-notes .ndone').click(); await page.waitForTimeout(300);
  ok('0.38.52: Put it back returns it to the board', await page.locator('fh-notes .note', { hasText: 'swimming bag' }).count() === 1);
  await shut(page); }

// 6. the calendar: an event's sheet lists its notes and starts a packing list for it
{ const page = await open('page=planner');
  const ok1 = await page.evaluate(() => { const c = document.querySelector('family-hub-card'); const d = new Date(); d.setDate(d.getDate() + 9); d.setHours(9, 0, 0, 0); const ev = { title: 'Tidereef trip', start: d, end: new Date(d.getTime() + 3 * 86400000), allDay: false, colour: 'family', who: 'Family', uid: 'x', entity: 'calendar.family' }; c._openEvent(ev, d); return true; });
  await page.waitForTimeout(600);
  const sheet = await page.locator('family-hub-card .evlists').textContent();
  ok('0.38.52: the event sheet lists its packing list with what is left', /Pack for Tidereef/.test(sheet) && /5 to go/.test(sheet), sheet.replace(/\s+/g, ' ').slice(0, 120));
  await page.locator('family-hub-card [data-act=ev-pack]').click(); await page.waitForTimeout(700);
  const ed = await N(page, (n) => n?._edit && { kind: n._edit.kind, title: n._edit.title, ev: n._edit.event?.title });
  ok('0.38.52: Add a packing list opens Notes with a list for the event', ed && ed.kind === 'list' && ed.title === 'Pack for Tidereef trip' && ed.ev === 'Tidereef trip', ed);
  await N(page, (n) => n._close()); await page.locator('family-hub-card .dock [data-nav=cart]').click(); await page.waitForTimeout(300); await page.locator('family-hub-card .dock [data-nav=note]').click(); await page.waitForTimeout(400);
  ok('0.38.52: the draft is taken once: back on Notes later, no editor opens by itself', !(await N(page, (n) => !!n._edit)));
  await shut(page); }

// 7. a phone: Notes is in the More sheet's places; the editor fills the screen
{ const page = await open('page=planner&phone=1&notch=1', { w: 390, h: 844 });
  await page.locator('family-hub-card .dock [data-nav=more]').click(); await page.waitForTimeout(400);
  ok('0.38.52 phone: Notes is among the More sheet\'s places', await page.locator('family-hub-card .placebtn[data-nav=notes]').count() === 1);
  await page.locator('family-hub-card .placebtn[data-nav=notes]').click(); await page.waitForTimeout(500);
  ok('0.38.52 phone: the board is one column', await N(page, (n) => getComputedStyle(n.shadowRoot.querySelector('.board')).gridTemplateColumns.trim().split(/\s+/).length === 1) /* (0.38.53) a grid now, not columns */);
  await shut(page); }

// 8. stress: a full board scrolls, nothing runs off at the panel's sizes; an empty board says what to do; a list the panel cannot read says so
for (const [w, h, look] of [[1920, 1080, 'glass'], [1920, 1080, 'fridge'], [1180, 820, 'orbit'], [1366, 768, 'sports'], [1024, 1366, 'obsidian']]) {
  const page = await open(`look=${look}&page=notes&notes=many`, { w, h });
  const out = await N(page, (n) => { const b = n.shadowRoot.querySelector('.nbar').getBoundingClientRect(); return [...n.shadowRoot.querySelectorAll('.nbar button')].filter((x) => { const r = x.getBoundingClientRect(); return r.right > b.right + 1 || r.bottom > b.bottom + 1; }).map((x) => x.textContent.trim()); });
  const scroll = await N(page, (n) => { const b = n.shadowRoot.querySelector('.board'); return b.scrollHeight > b.clientHeight; });
  ok(`0.38.52 ${look} ${w} x ${h}: the bar's buttons fit and a full board scrolls (upright, the page does)`, !out.length && (scroll || h > w), [out, scroll]);
  await shut(page); }
{ const page = await open('page=notes&notes=empty');
  ok('0.38.52: an empty board says how to start', /Nothing on the board/.test(await page.locator('fh-notes .nempty').textContent())); await shut(page); }
{ const page = await open('page=notes&notes=off');
  ok('0.38.52: with no notes list there is no Notes in the dock', !(await page.locator('family-hub-card .dock [data-nav=note]').count())); await shut(page); }

console.log(`\nerrors: ${errs.length ? errs.join(' | ') : 'none'}`);
// ---- batch 38 (R-097 in part): a tap outside the note editor holding unsent words does not close it ----
{ const L = 'batch 38: three letters typed in a new note, a tap at (140, 500): the editor is still open, the letters are there, and it has nudged; with the words gone a tap there closes it'; let page;
  try { page = await open('page=notes'); await page.getByRole('button', { name: 'New note' }).click(); await page.waitForTimeout(300);
    await page.locator('fh-notes textarea.nfield').click(); await press(page, 'hiy'); await page.waitForTimeout(150);
    await page.mouse.click(140, 500); await page.waitForTimeout(150);
    const r = { open: await page.locator('fh-notes .nsheet').count(), words: await page.locator('fh-notes textarea.nfield').inputValue().catch(() => ''), nudged: await page.locator('fh-notes .nsheet[data-nudge]').count() };
    await N(page, (n) => { n._edit.text = ''; n.requestUpdate(); }); await page.waitForTimeout(150); await page.mouse.click(140, 500); await page.waitForTimeout(300);
    r.after = await page.locator('fh-notes .nsheet').count();
    ok(L, r.open === 1 && /^hiy$/i.test(r.words) && r.nudged === 1 && r.after === 0, r);
  } catch (e) { ok(L, false, String(e?.message ?? e).split('\n')[0].slice(0, 140)); } finally { await page?.context().close(); } }
{ const L = 'batch 38: three letters typed in a new note, a tap on the dock: the page and the editor stay, the letters are there, and it has nudged'; let page;
  try { page = await open('page=notes'); await page.getByRole('button', { name: 'New note' }).click(); await page.waitForTimeout(300);
    await page.locator('fh-notes textarea.nfield').click(); await press(page, 'hiy'); await page.waitForTimeout(150);
    await page.locator('family-hub-card nav [data-nav]:not([aria-current="page"]):not([data-nav="dinner"])').first().click(); await page.waitForTimeout(300);
    const r = { page: await card(page, (c) => c._page), open: await page.locator('fh-notes .nsheet').count(), words: await page.locator('fh-notes textarea.nfield').inputValue().catch(() => ''), nudged: await page.locator('fh-notes .nsheet[data-nudge]').count() };
    ok(L, r.page === 'notes' && r.open === 1 && /^hiy$/i.test(r.words) && r.nudged === 1, r);
  } catch (e) { ok(L, false, String(e?.message ?? e).split('\n')[0].slice(0, 140)); } finally { await page?.context().close(); } }
// ---- end batch 38 ----
// ---- batch 46 (R-093): the note reminders run every five minutes, and only while a note is open ----
{ let page; const L1 = '46 (R-093): the note reminders’ automation is triggered every five minutes (“/5”, no longer “/1”) and its first condition tests the list’s count of open notes',
    L2 = '46 (R-093): run by the stand-in with the list at “0”, unknown and unavailable, no action runs (nothing read, nothing sent); with one open note that is due, its notice is sent and the note marked sent';
  try { page = await open('page=notes');
    const auto = await page.evaluate(() => document.querySelector('family-hub-card').automationsNow().family_hub_notes);
    const t = auto?.triggers ?? [], c0 = auto?.conditions?.[0]?.value_template ?? '';
    ok(L1, t.length === 1 && t[0].trigger === 'time_pattern' && t[0].minutes === '/5' && /states\(["']todo\.family_notes["']\)\s*\|\s*int\(0\)\s*>\s*0/.test(c0), { t, c0 });
    const { spawnSync } = await import('node:child_process');
    const now = '2026-11-10T16:20:00+08:00', L = 'todo.family_notes';
    const due = { uid: 'n1', summary: 'Hats for sport', status: 'needs_action', description: 'Pack both hats\nfh:' + JSON.stringify({ v: 1, kind: 'note', title: 'Hats for sport', text: 'Pack both hats', items: [], colour: 'yellow', from: 'Sam', to: 'Everyone', pin: false, remind: '2026-11-10T16:15:00+08:00', sent: false, event: null, at: 1 }) }; // (the record as the card writes it, with made-up words)
    const got = { [L]: { items: [due] } };
    const scenarios = [
      { name: 'empty', now, states: { [L]: { state: '0' } }, responses: { got } },
      { name: 'unknown', now, states: { [L]: { state: 'unknown' } }, responses: { got } },
      { name: 'unavailable', now, states: { [L]: { state: 'unavailable' } }, responses: { got } },
      { name: 'one', now, states: { [L]: { state: '1' } }, responses: { got } }];
    const py = spawnSync('python3', [path.join(ROOT, 'scripts/tests/digest_render.py')], { input: JSON.stringify({ automation: auto, scenarios }), encoding: 'utf8' });
    const out = JSON.parse(py.stdout || '[]'), by = Object.fromEntries(out.map((r) => [r.name, r]));
    const quiet = ['empty', 'unknown', 'unavailable'].every((n) => by[n] && by[n].skipped === true && by[n].sent.length === 0 && by[n].asked.length === 0);
    const one = by.one ?? {}, sentTo = (one.sent ?? []).map((x) => x.to), upd = (one.sent ?? []).find((x) => x.to === 'todo.update_item');
    ok(L2, quiet && !one.skipped && (one.asked ?? []).length === 1 && sentTo.filter((x) => /^notify\./.test(x)).length >= 1 && /Hats for sport/.test(JSON.stringify(one.sent)) && !!upd && /"sent":true/.test(upd.description ?? ''), { quiet, sentTo, err: (py.stderr || '').split('\n').slice(-3).join(' ').slice(0, 200), skipped: out.map((r) => [r.name, !!r.skipped]) });
  } catch (e) { for (const n of [L1, L2]) ok(n, false, String(e?.message ?? e).split('\n')[0].slice(0, 140)); } finally { await page?.context().close(); } }
// ---- end batch 46 ----
// ---- batch 48a (R-107): a note's tick is one request at a time ----
{ let page; const L1 = '48a (R-107): with answers taking 1.5 s, two presses 400 ms apart on a line of a list on the board send one save, the line ends ticked, and while it waits it reads as waiting (data-wait, aria-busy)',
    L2 = '48a (R-107): once the save has answered the line no longer reads as waiting, and the next press on it is sent (the line ends unticked)';
  try { page = await open('page=notes&slow=1500');
    const T = 'family-hub-card fh-notes .note .ntick', at = await page.locator(T).evaluateAll((b) => b.findIndex((x) => x.getAttribute('aria-checked') === 'false')), tick = page.locator(T).nth(at); // (the first line not yet ticked, by its place: it stays that line once ticked)
    const read = () => tick.evaluate((b) => ({ on: b.getAttribute('aria-checked') === 'true', wait: b.hasAttribute('data-wait'), busy: b.getAttribute('aria-busy') === 'true', dim: b.hasAttribute('data-busy') }));
    const saves = async () => (await calls(page, '^todo\\.update_item todo\\.family_notes')).length;
    const was = await read(); await page.evaluate(() => { window.__calls = []; window.__fhSounds = window.__fhSounds ?? []; });
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 3000)); // the page's own clock, far enough ahead that a slow round trip never lands past it
    const h0 = await page.evaluate(() => (window.__fhSounds ?? []).length);
    await tick.click({ timeout: 3000 }); await page.clock.runFor(400); const mid = await read(), h1 = await page.evaluate(() => (window.__fhSounds ?? []).length);
    await tick.click({ timeout: 3000 }); await page.clock.runFor(50); const h2 = await page.evaluate(() => (window.__fhSounds ?? []).length); await page.clock.runFor(3200);
    const n1 = await saves(), end = await read();
    ok(L1, !was.on && n1 === 1 && end.on && mid.on && mid.wait && mid.busy && mid.dim && h1 === h0 + 1 && h2 === h1, { was, mid, end, saves: n1, sounds: [h0, h1, h2] });
    await tick.click({ timeout: 3000 }); await page.clock.runFor(3200); const n2 = await saves(), last = await read();
    ok(L2, !end.wait && !end.busy && !end.dim && n2 === 2 && !last.on, { end, last, saves: n2 });
  } catch (e) { for (const n of [L1, L2]) ok(n, false, String(e?.message ?? e).split('\n')[0].slice(0, 140)); } finally { await page?.context().close(); } }
// ---- end batch 48a ----
console.log(`\n${pass} passed${fails.length ? `, ${fails.length} FAILED` : ''}`);
await browser.close(); srv.close(); process.exit(fails.length ? 1 : 0);
