// (0.38.56) Family holidays: a trip of more than a day made a family holiday counts its sleeps (the planner's card, the header's chip, the
// screensaver, a child's page), dresses its days on the calendar in its theme, and has a countdown sheet; it is kept on the notes list, off the board.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4841] node scripts/tests/holiday.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4841);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, { time = '16:20', day = '10', w = 1920, h = 1080 } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU' }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date(`2026-11-${day}T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const R = (page, f) => page.evaluate(`(${f})(document.querySelector('family-hub-card').shadowRoot)`);
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re);
const shut = (page) => page.context().close();

// 1. the planner (Tuesday 10 Nov; the trip is Saturday 14 to Sunday 22): the card counts 4 sleeps; Saturday and Sunday wear the reef, the trip in their strips, not as cards
for (const look of ['glass', 'fridge', 'orbit', 'sports', 'obsidian']) {
  const page = await open(`look=${look}&page=planner&trip=1`);
  const r = await R(page, (r) => { const card = r.querySelector('.holcard'); const cols = [...r.querySelectorAll('.week .col')];
    return { num: card?.querySelector('.holnum')?.textContent.trim(), words: card?.textContent.replace(/\s+/g, ' ').trim(), holi: cols.map((c) => c.classList.contains('holi')), strips: cols.map((c) => c.querySelector('.holstrip')?.textContent.replace(/\s+/g, ' ').trim() ?? ''),
      tripCards: [...r.querySelectorAll('.week .ev')].filter((e) => /Exmouth/.test(e.textContent)).length, scenes: r.querySelectorAll('.col.holi .holfloor svg.hs').length }; });
  ok(`0.38.56 ${look}: the planner's card says 4 sleeps to Exmouth trip`, r.num === '4' && /Exmouth trip/.test(r.words), r);
  ok(`0.38.56 ${look}: Saturday and Sunday are holiday days, the rest of the week is not`, r.holi.join() === 'false,false,false,false,false,true,true', r.holi);
  ok(`0.38.56 ${look}: Saturday's strip names the trip and the sleeps, Sunday's is day 2; the trip is not a card on each day`, /Exmouth trip/.test(r.strips[5]) && /4 sleeps/.test(r.strips[5]) && /Day 2/.test(r.strips[6]) && r.tripCards === 0 && r.scenes === 2, r);
  await shut(page); }

// 2. the month: the nine days washed in the theme, its emoji in each
{ const page = await open('look=glass&page=planner&view=month&trip=1');
  const n = await R(page, (r) => [...r.querySelectorAll('.month .cell.holi')].map((c) => c.querySelector('.mtop span')?.textContent.trim()));
  ok('0.38.56: the month marks the nine days 14 to 22 November', n.join(',') === '14,15,16,17,18,19,20,21,22', n);
  await shut(page); }

// 3. the countdown sheet: from the card, the sleeps in big numbers, a moon for each, the dates; the scene moves
{ const page = await open('look=glass&page=planner&trip=1');
  await page.locator('family-hub-card .holcard').click(); await page.waitForTimeout(700);
  const r = await R(page, (r) => { const s = r.querySelector('.holsheet'); return s && { num: s.querySelector('.holnum')?.textContent.trim(), moons: s.querySelectorAll('.holmoons .hm').length, dates: s.querySelector('.holdates')?.textContent.trim(), swim: [...s.querySelectorAll('.hs-swim')].filter((e) => e.getAnimations().length).length, modal: s.getAttribute('aria-modal') }; });
  ok('0.38.56: the countdown sheet shows 4 sleeps, four moons and the dates', r && r.num === '4' && r.moons === 4 && /14 Nov.*22 Nov.*9 days/.test(r.dates) && r.modal === 'true', r);
  ok('0.38.56: and its fish are swimming', r && r.swim >= 4, r && r.swim);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await shut(page); }

// 4. the header chip on the other pages, and on a child's page; not on the planner, which has its card
{ const page = await open('look=glass&page=groceries&trip=1');
  const chip = await R(page, (r) => r.querySelector('.capsule .holcap')?.textContent.replace(/\s+/g, ' ').trim());
  ok('0.38.56: Groceries: the header says 4 sleeps to Exmouth trip', /4 sleeps to Exmouth trip/.test(chip ?? ''), chip);
  await R(page, (r) => { r.host._page = 'kid'; r.host._kid = 0; });
  await page.waitForTimeout(500);
  ok('0.38.56: a child\'s page has the chip too', await R(page, (r) => !!r.querySelector('.capsule .holcap')));
  await R(page, (r) => { r.host._page = 'planner'; }); await page.waitForTimeout(400);
  ok('0.38.56: the planner shows its card instead of the chip', await R(page, (r) => !r.querySelector('.capsule .holcap') && !!r.querySelector('.holcard')));
  await shut(page); }

// 5. during the trip (Wednesday 18 November): day 5 of 9, and 4 sleeps left
{ const page = await open('look=glass&page=planner&trip=1');
  await page.clock.setSystemTime(new Date('2026-11-18T16:20:00+08:00')); await page.clock.runFor(2500); await page.waitForTimeout(400);
  const r = await R(page, (r) => ({ num: r.querySelector('.holcard .holnum')?.textContent.trim(), tag: r.querySelector('.holcard .holtag')?.textContent.trim() }));
  ok('0.38.56: on the trip the card says day 5 of 9', r.num === '5' && /day of 9/.test(r.tag), r);
  await shut(page); }

// 6. making one: a trip's sheet offers it, guesses the reef for Exmouth, and keeps it on the notes list as a ticked item (off the board and its count)
{ const page = await open('look=glass&page=planner&trip=plain');
  ok('0.38.56: an ordinary trip has no holiday card', await R(page, (r) => !r.querySelector('.holcard')));
  await page.locator('family-hub-card .week .ev', { hasText: 'Exmouth' }).first().click(); await page.waitForTimeout(500);
  await page.locator('family-hub-card [data-act="hol-make"]').click(); await page.waitForTimeout(300);
  const picked = await R(page, (r) => r.querySelector('.holtheme[aria-checked="true"]')?.textContent.trim());
  ok('0.38.56: Exmouth is guessed to be a coral reef', /Coral reef/.test(picked ?? ''), picked);
  await page.locator('family-hub-card [data-act="hol-save"]').click(); await page.waitForTimeout(900);
  const c = await calls(page, 'todo\\.(add|update)_item');
  ok('0.38.56: it is added to the notes list and ticked', c.some((x) => /add_item/.test(x) && /family holiday/.test(x)) && c.some((x) => /update_item/.test(x) && /completed/.test(x)), c);
  const r = await R(page, (r) => ({ row: r.querySelector('.holrow.is')?.textContent.replace(/\s+/g, ' ').trim(), card: r.querySelector('.holcard .holnum')?.textContent.trim() }));
  ok('0.38.56: the sheet now says it is a family holiday, and the planner has its card', /family holiday/i.test(r.row ?? '') && r.card === '4', r);
  await R(page, (r) => { r.host._sheet = ''; r.host._page = 'notes'; }); await page.waitForTimeout(700);
  const board = await R(page, (r) => { const n = r.querySelector('fh-notes').shadowRoot; return [...n.querySelectorAll('.note')].map((x) => x.textContent).join('|'); });
  ok('0.38.56: the Notes board does not show it', !/family holiday|Exmouth trip \(/.test(board), board.slice(0, 120));
  await shut(page); }

console.log(`\nerrors: ${errs.length ? errs.join(' | ') : 'none'}`);
console.log(`\n${pass} passed${fails.length ? `, ${fails.length} FAILED` : ''}`);
await browser.close(); srv.close(); process.exit(fails.length ? 1 : 0);
