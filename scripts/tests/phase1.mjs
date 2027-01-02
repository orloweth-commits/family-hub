// Phase 1 ("quick and safe") checks: the medication chip says how many and never who, wind-down keeps no score, All off waits,
// the PIN pad's numbers move, the header buttons say what they are, a calendar's own word filter, and the studio's "paints left today".
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4823] node scripts/tests/phase1.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4823);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, time = '16:20', { w = 1920, h = 1080 } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const C = (page) => page.locator('family-hub-card');
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re);
const pin = async (page) => { for (const d of '1234') await C(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(500); };
const toast = async (page) => (await C(page).locator('.toast span').first().innerText().catch(() => '')).trim();
const med = (page) => C(page).locator('.cap[data-kind="med"]');
const bg = (loc) => loc.evaluate((e) => getComputedStyle(e).backgroundColor);
const NAMES = /Riley|Charlie|Max/;

// 1. the medication chip: a count, never a name. Since 0.38.25 (the second review, item 1) it is amber for two hours after the time and never red;
//    then a plain "…not recorded: check before giving" until noon (a morning dose); then off the header. The sheet still says Overdue
const chipOf = (page) => med(page).evaluate((e) => ({ txt: e.innerText.replace(/\s+/g, ' ').trim(), label: e.getAttribute('aria-label'), hot: e.classList.contains('hot'), warm: e.hasAttribute('data-warm'), bg: getComputedStyle(e).backgroundColor, ink: getComputedStyle(e).color, anim: getComputedStyle(e).animationName }));
for (const look of ['glass', 'fridge', 'orbit', 'sports', 'obsidian']) {
  let page = await open(`look=${look}&page=planner&timer=0`, '07:30');
  let r = await chipOf(page);
  ok(`${look}: 7:30 am, the chip reads "2 overdue" and names nobody`, r.txt === '2 overdue' && !NAMES.test(r.txt + r.label) && r.label === 'Medicine: 2 overdue', `${r.txt} / ${r.label}`);
  ok(`${look}: in its two hours it is amber, never red, and does not pulse`, !r.hot && r.warm && !/hot/i.test(r.anim) && (look === 'obsidian' || (r.bg === 'rgb(245, 179, 1)' && r.ink === 'rgb(42, 26, 0)')), r);
  const head = (await C(page).locator('header').innerText()).replace(/\s+/g, ' ');
  ok(`${look}: no child is named anywhere in the header`, !NAMES.test(head), head);
  await page.context().close();
  page = await open(`look=${look}&page=planner&timer=0`, '09:00');
  r = await chipOf(page);
  ok(`${look}: 9 am, two hours on, it is plain, on two lines: "2 morning doses not recorded" and "Check before giving"`, r.txt === '2 morning doses not recorded Check before giving' && r.label === 'Medicine: 2 morning doses not recorded: check before giving' && !r.hot && !r.warm && !NAMES.test(r.txt + r.label), r);
  await page.context().close();
  page = await open(`look=${look}&page=planner&timer=0`, '12:30');
  ok(`${look}: after noon it is off the header`, await med(page).count() === 0);
  await page.context().close();
}
{ const page = await open('look=glass&page=planner&timer=0', '06:00');
  const r = await chipOf(page);
  ok('before the time it reads "2 due", plain', r.txt === '2 due' && !r.hot && !r.warm, r);
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&timer=0', '06:50');
  const r = await chipOf(page);
  ok('from the time it is amber; "2 due" until 45 minutes on', r.txt === '2 due' && r.warm && !r.hot, r);
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&timer=0&sheet=meds', '16:20');
  // (batch 24, R-005) past the two amber hours a locked sheet no longer says Overdue: it says the dose was not recorded and asks for care
  ok('in the afternoon the locked sheet says "Not recorded" and to ask a parent, with the "Given by" buttons', (await C(page).locator('.sheet .med2 .mstate[data-late]').count()) === 0 && (await C(page).locator('.sheet .med2 .mstate', { hasText: 'Not recorded' }).count()) === 2 && /ask a parent/.test(await C(page).locator('.sheet .med2').innerText()) && (await C(page).locator('.sheet [data-act="given"]').count()) >= 2);
  await page.context().close(); }

// 1b. one order for the header's chips (0.38.25, the second review, item 3): a running timer, then a dose while it matters, then the next event;
//     a Bureau warning takes the weather chip (no chip of its own) and the morning board's line
const caps = (page) => C(page).evaluate((c) => [...c.shadowRoot.querySelectorAll('header .capsule .cap')].filter((e) => !e.hidden && e.offsetParent).map((e) => e.dataset.kind));
const wxChip = (page) => C(page).evaluate((c) => { const w = c.shadowRoot.querySelector('header .weather'); return w ? { warn: w.hasAttribute('data-warn'), txt: w.innerText.replace(/\s+/g, ' ').trim(), label: w.getAttribute('aria-label'), badges: w.querySelectorAll('.badge').length, shown: !!w.offsetParent } : null; });
{ const page = await open('look=glass&page=groceries', '07:10');
  ok('7:10 am on Groceries with the kitchen timer running: the timer, then the amber dose; the next event steps aside', JSON.stringify(await caps(page)) === '["leave","timer","med"]', await caps(page)); /* 0.38.49: a school morning's leaving clock comes first, beside the two */
  await page.context().close(); }
{ const page = await open('look=glass&page=groceries&timer=0', '08:00');
  ok('8 am with no timer: the amber dose, then the next event', JSON.stringify(await caps(page)) === '["med","next"]', await caps(page));
  await page.context().close(); }
{ const page = await open('look=glass&page=groceries', '16:20');
  ok('4:20 pm with the timer running: the timer, then the next event', JSON.stringify(await caps(page)) === '["timer","next"]', await caps(page));
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=0&calm=1', '16:20');
  ok('on a child’s page a running timer shows too, not only in its last minute', (await caps(page))[0] === 'timer', await caps(page));
  await page.context().close(); }
for (const look of ['glass', 'obsidian', 'sports']) {
  const page = await open(`look=${look}&page=groceries&wx=rain&timer=0`, '12:30');
  const w = await wxChip(page), k = await caps(page);
  ok(`${look}: a Bureau warning takes the weather chip: its words, a filled mark, no UV or Hot badge`, !!w && w.warn && /Severe Thunderstorm Warning/.test(w.txt) && w.label === 'Weather warning: Severe Thunderstorm Warning. Open Weather' && w.badges === 0 && w.shown, w);
  ok(`${look}: and no new chip: the capsule holds only its usual kinds`, k.length <= 2 && !k.some((x) => /warn|wx/.test(x)), k);
  await page.context().close();
}
{ const page = await open('look=glass&page=groceries&wx=rain&timer=0', '12:30');
  await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(600);
  ok('at 1280 x 800 the warning stays when the row is tight', (await wxChip(page))?.shown === true, await C(page).evaluate((c) => c.shadowRoot.querySelector('header').dataset.fit ?? ''));
  // (the expiry is set from the page's own clock, which the test has fixed)
  for (const [name, phase, ahead] of [['cancelled', 'cancelled', 3600000], ['past its expiry', 'update', -60000]]) {
    await C(page).evaluate((c, [ph, ms]) => { const S = { ...c.hass.states }; S['sensor.home_warnings'] = { ...S['sensor.home_warnings'], attributes: { warnings: [{ short_title: 'Severe Thunderstorm Warning', phase: ph, expiry_time: new Date(Date.now() + ms).toISOString() }] } }; c.hass = { ...c.hass, states: S }; }, [phase, ahead]);
    await page.waitForTimeout(400);
    ok(`a ${name} warning does not show: the weather chip is the sky again`, (await wxChip(page))?.warn === false, await wxChip(page));
  }
  await page.context().close(); }
{ const page = await open('look=glass&page=morning&wx=rain&timer=0', '07:10');
  const line = await C(page).evaluate((c) => { const m = c.shadowRoot.querySelector('fh-morning'), w = m.shadowRoot.querySelector('[data-part="warn"]'); return { warn: w?.textContent.trim() ?? '', line: (w?.parentElement?.textContent ?? '').replace(/\s+/g, ' ') }; });
  ok('the morning board’s line under "Out the door" carries the warning in the UV’s place', line.warn === 'Severe Thunderstorm Warning' && !/UV \d/.test(line.line), line);
  await page.context().close(); }
{ const page = await open('look=glass&page=morning&timer=0', '07:10');
  ok('with no warning the line keeps the UV', /UV 9/.test(await C(page).evaluate((c) => c.shadowRoot.querySelector('fh-morning').shadowRoot.querySelector('.board .muted')?.textContent ?? '')));
  await page.context().close(); }

// 2. "Later" in the sheet: behind the PIN, puts the chip away for half an hour on this screen, and can be brought back
{ const page = await open('look=glass&page=planner&timer=0', '07:30');
  await med(page).click(); await page.waitForTimeout(400);
  const later = C(page).locator('.sheet [data-act="med-later"]');
  ok('the sheet offers "Remind in 30 min" (batch 43: was "Later (30 min)")', await later.count() === 1 && /^Remind in 30 min$/.test((await later.innerText()).trim()), await later.innerText());
  ok('names are inside the sheet', NAMES.test(await C(page).locator('.sheet').innerText()));
  await later.click(); await page.waitForTimeout(300);
  ok('Later asks for the parent PIN', await C(page).locator('fh-pin').count() === 1);
  await pin(page); await page.waitForTimeout(1000);
  ok('then the chip is gone, the sheet has closed and a line says when it comes back', await med(page).count() === 0 && await C(page).locator('.sheet').count() === 0 && /back at 8:00\sam/.test(await toast(page)), await toast(page));
  // since 0.33.0 (Phase 4) Medicine is in the More sheet, not the header
  await C(page).locator('header [data-act="more"]').click(); await page.waitForTimeout(400);
  ok('Medicine is there, in More, while the chip is away', await C(page).locator('.sheet [data-act="meds"]').isVisible());
  await C(page).locator('.sheet [data-act="meds"]').click(); await page.waitForTimeout(400);
  const back = C(page).locator('.sheet [data-act="med-back"]');
  ok('the sheet says when it is back, and offers it now', await back.count() === 1 && /8:00\sam/.test(await back.innerText()), await back.innerText().catch(() => ''));
  await back.click(); await page.waitForTimeout(300);
  ok('"show now" brings the chip back', await med(page).count() === 1);
  await page.context().close();
  // and by itself after half an hour
  const p2 = await open('look=glass&page=planner&timer=0', '07:30');
  await p2.evaluate(() => { const c = document.querySelector('family-hub-card'); c._medSnooze(30); }); await p2.waitForTimeout(300);
  const gone = await med(p2).count(); await p2.clock.fastForward(31 * 60_000); await p2.waitForTimeout(400);
  ok('it comes back by itself after half an hour', gone === 0 && await med(p2).count() === 1);
  await p2.context().close(); }

// 3. plain words in the medication sheet
{ const page = await open('look=glass&page=planner&sheet=meds&meds=missing');
  const t = await C(page).locator('.sheet').innerText();
  ok('no helper or setting names reach the screen', !/med_log|input_datetime|input_text|fh_med|card settings/.test(t) && /Medicine reminders are not set up/.test(t) && /Settings, under Medicines/.test(t), t.replace(/\s+/g, ' ').slice(0, 160));
  await page.context().close(); }

// 4. wind-down keeps no score
for (const [kid, name, time] of [[0, 'Riley', '19:20'], [1, 'Charlie', '19:20'], [2, 'Max', '18:50']]) {
  const page = await open(`look=glass&page=kid&kid=${kid}`, time);
  const k = C(page).locator('fh-kid'), hero = k.locator('.hero');
  const t = (await hero.innerText()).replace(/\s+/g, ' ');
  ok(`${name} at wind-down: no rank, points, stars or progress bars on his card`, await hero.locator('.rank, .xp, .stat, .stats, .starjar').count() === 0 && !/points|stars|more to|to go/i.test(t), t);
  ok(`${name} at wind-down: his jobs show no stars or point values`, await k.locator('.stars, .plus:not(.grow)').count() === 0);
  const day = await open(`look=glass&page=kid&kid=${kid}`, '16:20');
  // since 0.31.0 (Phase 2) his card counts nothing by day either: what he has to spend is in the Rewards tab, which wind-down shuts
  await C(day).locator('fh-kid .tab[data-tab="rewards"]').click(); await day.waitForTimeout(250);
  ok(`${name} by day: what he has to spend is in the Rewards tab (and at wind-down that tab is shut)`, await C(day).locator('fh-kid .tabcard').locator('.ptsline, .stat').count() === 1 && await k.locator('.ptsline, .tabcard .stat').count() === 0);
  await day.context().close(); await page.context().close();
}

// 5. All off waits three seconds, with Cancel; Undo is kept (since 0.38.26 All off is the first of Home's Scenes, not in the dock)
{ const page = await open('look=glass&page=home&offwait=3');
  const off = C(page).locator('fh-home [data-act="alloff"]');
  await page.evaluate(() => { window.__calls = []; }); await off.click(); await page.waitForTimeout(500);
  const box = C(page).locator('[data-offwait]');
  ok('one tap turns nothing off: a countdown with Cancel', await box.count() === 1 && /Lights off in 3/.test(await box.innerText()) && !(await calls(page, '^light\\.turn_off')).length, (await box.innerText().catch(() => '')).replace(/\s+/g, ' '));
  await box.getByRole('button', { name: 'Cancel' }).click(); await C(page).locator('.toast span', { hasText: 'stay on' }).first().waitFor({ timeout: 3000 }).catch(() => {}); const said = await toast(page);
  await page.clock.fastForward(4000); await page.waitForTimeout(400);
  ok('Cancel leaves every light on, and says so', !(await calls(page, '^light\\.turn_off')).length && await box.count() === 0 && /lights stay on/.test(said), said);
  await off.click(); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.clock.fastForward(4000); await page.waitForTimeout(300);
  ok('Escape cancels too', !(await calls(page, '^light\\.turn_off')).length && await box.count() === 0);
  // (28 Nov) a tap anywhere on the countdown cancels it, not only on its button: a second tap where All off was stops it
  await off.click(); await page.waitForTimeout(200); await off.click({ force: true }).catch(() => {}); await C(page).locator('.toast span', { hasText: 'stay on' }).first().waitFor({ timeout: 3000 }).catch(() => {}); const said2 = await toast(page);
  await page.clock.fastForward(4000); await page.waitForTimeout(400);
  ok('a tap anywhere on the countdown cancels it too (here a second tap on All off)', !(await calls(page, '^light\\.turn_off')).length && await box.count() === 0 && /lights stay on/.test(said2), said2);
  await off.click(); await page.waitForTimeout(200); await page.clock.fastForward(1500); await page.waitForTimeout(200);
  const mid = (await calls(page, '^light\\.turn_off')).length; await page.clock.fastForward(2000); await page.waitForTimeout(600);
  ok('left alone, the lights go off once, after the three seconds', mid === 0 && (await calls(page, '^light\\.turn_off')).length === 1 && await box.count() === 0, { mid, after: (await calls(page, '^light\\.turn_off')).length });
  ok('and Undo is still offered', /Undo/.test(await C(page).locator('.toast').innerText()), await toast(page));
  await page.context().close();
  const none = await open('look=glass&page=home&offwait=0'); await none.evaluate(() => { window.__calls = []; });
  await C(none).locator('fh-home [data-act="alloff"]').click(); await none.waitForTimeout(500);
  ok('all_off_wait: 0 goes at once', (await calls(none, '^light\\.turn_off')).length === 1 && await C(none).locator('[data-offwait]').count() === 0);
  await none.context().close();
  // (28 Nov, after a dinner call went out by mistake at night on the real panel) the dinner call's three seconds stop at a tap anywhere, not only on Cancel
  const din = await open('look=glass&page=planner'); await din.evaluate(() => { window.__calls = []; });
  const dbtn = C(din).locator('nav [data-nav="dinner"]'), dbox = C(din).locator('[data-dinnerwait]');
  await dbtn.click(); await din.waitForTimeout(300);
  ok('dinner: one tap calls nobody yet: a countdown that says a tap anywhere stops it', await dbox.count() === 1 && /Or tap anywhere/.test(await dbox.innerText()) && !(await calls(din, '^script\\.turn_on')).length, (await dbox.innerText().catch(() => '')).replace(/\s+/g, ' '));
  // (the words are read straight after the tap: beside another suite the toast had gone by the end of the four seconds)
  await din.mouse.click(300, 300); await C(din).locator('.toast span', { hasText: 'Cancelled' }).first().waitFor({ timeout: 3000 }).catch(() => {}); const dsaid = await toast(din);
  await din.clock.fastForward(4000); await din.waitForTimeout(400);
  ok('dinner: a tap beside the box cancels it', await dbox.count() === 0 && !(await calls(din, '^script\\.turn_on')).length && /Cancelled/.test(dsaid), dsaid);
  await dbtn.click(); await din.waitForTimeout(300); await dbox.locator('h2').click(); await din.clock.fastForward(4000); await din.waitForTimeout(400);
  ok('dinner: a tap on the box itself cancels it', await dbox.count() === 0 && !(await calls(din, '^script\\.turn_on')).length);
  await dbtn.click(); await din.waitForTimeout(300); await dbox.getByRole('button', { name: 'Cancel' }).click(); await din.clock.fastForward(4000); await din.waitForTimeout(400);
  ok('dinner: Cancel still cancels, once', await dbox.count() === 0 && !(await calls(din, '^script\\.turn_on')).length);
  await dbtn.click(); await din.waitForTimeout(300); await din.clock.fastForward(3500); await din.waitForTimeout(600);
  ok('dinner: left alone, it calls once after the three seconds', (await calls(din, '^script\\.turn_on')).length === 1 && await dbox.count() === 0, await calls(din, '^script'));
  await din.context().close(); }

// 6. the PIN pad: the numbers move each time, every digit is there once, and the PIN still works; pin_shuffle: false keeps the usual order
{ const order = (page) => page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-pin').shadowRoot.querySelectorAll('.grid button')].map((b) => b.getAttribute('aria-label')).join(''));
  const page = await open('look=glass&page=planner&sheet=meds', '07:30'); const seen = new Set();
  for (let i = 0; i < 6; i++) { await C(page).locator('.sheet [data-act="med-later"]').click(); await page.waitForTimeout(250); seen.add(await order(page)); await C(page).locator('fh-pin button[aria-label="Cancel"]').click(); await page.waitForTimeout(350); }
  const all = [...seen];
  ok('every opening has all ten digits once and Delete last', all.every((o) => o.endsWith('Delete') && o.replace('Delete', '').split('').sort().join('') === '0123456789'), all[0]);
  ok('the order is never the usual one, and changes between openings', all.every((o) => o !== '1234567890Delete') && seen.size >= 4, seen.size);
  await C(page).locator('.sheet [data-act="med-later"]').click(); await page.waitForTimeout(250); await pin(page);
  ok('the right PIN still opens it, wherever the digits are', await C(page).locator('fh-pin').count() === 0 && await med(page).count() === 0);
  await page.context().close();
  const plain = await open('look=glass&page=planner&sheet=meds&shuffle=0', '07:30'); await C(plain).locator('.sheet [data-act="med-later"]').click(); await plain.waitForTimeout(250);
  ok('pin_shuffle: false keeps 1 to 9 then 0', await order(plain) === '1234567890Delete', await order(plain));
  await plain.context().close();
  const s = await open('look=glass&page=planner&sheet=settings&pane=pin'); await s.waitForTimeout(600);
  const sw = C(s).locator('fh-settings').getByRole('switch', { name: 'Numbers move on the PIN pad' });
  ok('Settings, PIN: "Numbers move on the PIN pad", on by default', await sw.count() === 1 && await sw.getAttribute('aria-checked') === 'true');
  await s.context().close(); }

// 7. header buttons say what they are; who is home is faces or names, never initials
for (const look of ['glass', 'fridge', 'orbit', 'sports']) {
  const page = await open(`look=${look}&page=planner&faces=1&sheet=more`);
  const r = await page.evaluate(() => { const root = document.querySelector('family-hub-card').shadowRoot, hd = root.querySelector('header');
    const btns = [...hd.querySelectorAll('.right > .round.hb')].filter((b) => getComputedStyle(b).display !== 'none').map((b) => { const l = b.querySelector('.rl'), br = b.getBoundingClientRect(), lr = l.getBoundingClientRect(); return { act: b.dataset.act, word: l.textContent.trim(), shown: getComputedStyle(l).display !== 'none' && lr.width > 0, inside: lr.left >= br.left + 2 && lr.right <= br.right - 2 && lr.bottom <= br.bottom - 2, size: parseFloat(getComputedStyle(l).fontSize), h: br.height, w: br.width }; });
    const p = root.querySelector('.sheet[data-sheet="more"] .presence'); return { btns, more: [...root.querySelectorAll('.sheet[data-sheet="more"] .morebtn b')].map((b) => b.textContent.trim()), faces: p.querySelectorAll('.pface img').length, names: [...p.querySelectorAll('.pname')].map((n) => n.textContent.trim()), initials: p.querySelectorAll('.avatar').length, over: hd.scrollWidth > hd.clientWidth + 1, hh: hd.getBoundingClientRect().height }; });
  const words = Object.fromEntries(r.btns.map((b) => [b.act, b.word]));
  ok(`${look}: Ask and More carry their word in the header; Looks, Medicine, House info, Lock the screen (batch 74), Night and Settings (question 35) carry theirs in More (since 0.33.0)`, words.ask === 'Ask' && words.more === 'More' && r.more.join('|') === 'Looks|Medicine|House info|Lock the screen|Night|Settings' && r.btns.every((b) => b.shown && b.inside && b.size >= 13 && b.h >= 52 && b.w >= 52), r.btns);
  ok(`${look}: who is home shows a face where Home Assistant has a picture, a name where it has none, and no lone initials`, r.faces === 1 && r.names.join('|') === 'Sam · out' && r.initials === 0 && !r.over, { faces: r.faces, names: r.names, initials: r.initials });
  await page.context().close();
}
{ const page = await open('look=glass&page=planner', '16:20', { w: 390, h: 844 });
  ok('on a phone the header buttons stay round, with no words', await page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('header .right > .round.hb')].every((b) => { const r = b.getBoundingClientRect(); return getComputedStyle(b).display === 'none' || (Math.abs(r.width - r.height) < 1 && r.width >= 44 && getComputedStyle(b).borderRadius === '50%' && getComputedStyle(b.querySelector('.rl')).display === 'none'); })));
  await page.context().close(); }

// 8. a calendar's own word filter
{ const titles = async (qs) => { const page = await open('look=glass&page=planner&' + qs); const t = (await C(page).locator('.planner').innerText()); await page.context().close(); return ['Canberra Day', 'Western Australia Day', 'Melbourne Cup'].filter((x) => t.includes(x)); };
  ok('with no filter the holidays calendar shows everything', (await titles('hol=1')).length === 3);
  ok('hide: drops the events with those words (capitals do not matter)', (await titles('hol=hide')).join() === 'Western Australia Day', await titles('hol=hide'));
  ok('only: keeps just the events with those words', (await titles('hol=only')).join() === 'Western Australia Day');
  const page = await open('look=glass&page=planner');
  const bad = await page.evaluate(() => { const c = document.querySelector('family-hub-card'); const t = (x) => { try { c.setConfig({ ...c._config, ...x }); return ''; } catch (e) { return String(e.message); } };
    return [t({ calendars: [{ entity: 'calendar.family', colour: 'family', hide: 'Canberra' }] }), t({ all_off_wait: -1 }), t({ pin_shuffle: 'yes' }), t({ calendars: [{ entity: 'calendar.family', colour: 'family', only: ['WA'] }], all_off_wait: 0, pin_shuffle: false })]; });
  ok('the configuration rules catch a filter that is not a list, a negative wait and a shuffle that is not true or false, and accept good ones', /hide on/.test(bad[0]) && /all_off_wait/.test(bad[1]) && /pin_shuffle/.test(bad[2]) && bad[3] === '', bad);
  await page.context().close(); }

// 9. the studio says how many paints are left today
{ const page = await open('look=glass&page=kid&kid=0&painted=1&studio=1&artn=0'); await page.waitForTimeout(800);
  const note = C(page).locator('fh-kid fh-studio .pnote');
  ok('before he has changed anything: "3 paints left today"', /3 paints left today/.test(await note.innerText()), await note.innerText());
  await page.context().close();
  const np = await open('look=glass&page=kid&kid=0&painted=1&studio=1&nopainter=1'); await np.waitForTimeout(800);
  ok('with no painter set up it says nothing about paints', !/paints? left/.test(await C(np).locator('fh-kid fh-studio .pnote').innerText()));
  await np.context().close(); }

// 10. a parent stays unlocked (0.38.32, asked for on 25 Nov: the parents enter the PIN a lot): one right PIN unlocks every parent control on
//     this screen for pin_minutes (the house's 5; the preview asks every time unless &unlock=); an open padlock in the header counts down and
//     locks on a tap; the window ends by itself; the screensaver locks it; a parent's own device never asks, the wall panel always does
{ const lock = (page) => C(page).locator('header [data-act="lock"]');
  const sheetIs = (page) => page.evaluate(() => document.querySelector('family-hub-card')._sheet);
  const padShown = (page) => page.evaluate(() => { const p = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-pin'); return !!p && !p.hasAttribute('data-pass'); });
  const looks = async (page) => { await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'more'; }); await C(page).locator('.sheet[data-sheet="more"] [data-act="looks"]').waitFor(); await C(page).locator('.sheet[data-sheet="more"] [data-act="looks"]').click(); await page.waitForTimeout(400); };
  const bell = async (page) => { await C(page).locator('header [data-act="bell"]').click(); await page.waitForTimeout(400); };
  const close = async (page) => { await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._pinAsk = null; c._sheet = ''; }); await page.waitForTimeout(300); };
  let page = await open('look=glass&page=planner&timer=0&unlock=5&asks=reward,job,chat');
  ok('unlock: before any PIN there is no padlock in the header', await lock(page).count() === 0);
  await bell(page);
  ok('unlock: the bell asks for the PIN', await padShown(page));
  for (const d of '9999') await C(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(600);
  ok('unlock: a wrong PIN unlocks nothing', await padShown(page) && await lock(page).count() === 0);
  await pin(page);
  const l1 = (await lock(page).innerText().catch(() => '')).replace(/\s+/g, ' ').trim(), a1 = await lock(page).getAttribute('aria-label').catch(() => '');
  ok('unlock: the right PIN opens the bell\'s sheet and an open padlock reads "5 min"', await sheetIs(page) === 'waiting' && l1 === '5 min' && /^Unlocked for parents, 5 minutes left\. Lock now$/.test(a1), { l1, a1 });
  ok('unlock: the padlock is the open one (its own drawing)', await lock(page).locator('svg.pic2[data-ic="unlock"]').count() === 1);
  await close(page); await looks(page);
  ok('unlock: while unlocked the next gate (the look) opens with no pad', !(await padShown(page)) && await sheetIs(page) === 'themes', await sheetIs(page));
  const passed = await page.evaluate(() => new Promise((res) => { const p = document.createElement('fh-pin'); p.pin = '1234'; p.addEventListener('ok', () => { res(p.hasAttribute('data-pass') && getComputedStyle(p).display === 'none'); p.remove(); }, { once: true }); document.body.append(p); setTimeout(() => res('no ok'), 1500); }));
  ok('unlock: a pad opened by any part of the card passes at once, unseen', passed === true, passed);
  await close(page); await page.clock.runFor(125_000); await page.waitForTimeout(400);
  ok('unlock: two minutes on the padlock reads "3 min"', (await lock(page).innerText()).replace(/\s+/g, ' ').trim() === '3 min', await lock(page).innerText());
  await lock(page).click(); await page.waitForTimeout(400);
  ok('unlock: a tap on the padlock locks: it goes, and the panel says so', await lock(page).count() === 0 && /^Locked/.test(await toast(page)), await toast(page));
  await bell(page);
  ok('unlock: once locked the bell asks again', await padShown(page));
  await pin(page); await close(page);
  await page.clock.runFor(5 * 60_000 + 2000); await page.waitForTimeout(400);
  ok('unlock: five minutes on the window ends by itself: no padlock, the PIN asked again', await lock(page).count() === 0 && (await bell(page), await padShown(page)));
  await page.context().close();
  // the screensaver locks it (through the bell, a page with no sheet open; &idle=3 because the preview's own idle by day is 0 and &art=1 starts with the screensaver up, so it is woken first)
  page = await open('look=glass&page=planner&timer=0&unlock=5&art=1&artn=3&idle=3&asks=reward,job,chat');
  const awake = async () => { await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._lastTouch = Date.now(); if (c._art.on) c._art.wake(); }); await C(page).locator('.artm').waitFor({ state: 'detached', timeout: 4000 }).catch(() => {}); };
  await awake(); await bell(page); await pin(page); await close(page);
  ok('unlock (screensaver): unlocked after the PIN', await lock(page).count() === 1);
  await page.evaluate(() => { document.querySelector('family-hub-card')._lastTouch = Date.now() - 200_000; });
  for (let i = 0; i < 8; i++) { await page.clock.runFor(5000); await page.waitForTimeout(100); }
  const up = await page.evaluate(() => document.querySelector('family-hub-card')._art.on);
  await awake();
  ok('unlock (screensaver): the screensaver coming up locks it', up && await lock(page).count() === 0 && (await bell(page), await padShown(page)), { up });
  await page.context().close();
  // the preview's own default, pin_minutes 0: asked every time, no padlock
  page = await open('look=glass&page=planner&timer=0');
  await looks(page); await pin(page); await close(page); await looks(page);
  ok('unlock: with pin_minutes 0 the PIN is asked every time and no padlock shows', await padShown(page) && await lock(page).count() === 0);
  await page.context().close();
  // a parent's own device: never asked, no padlock; the wall panel always asks, whatever is stored
  page = await open('look=glass&page=planner&timer=0&unlock=5');
  await page.evaluate(() => localStorage.setItem('fh-parent-device', '1')); await page.reload(); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(600);
  await looks(page);
  ok('own device: the look opens with no pad, and no padlock (nothing to count down)', !(await padShown(page)) && await sheetIs(page) === 'themes' && await lock(page).count() === 0, await sheetIs(page));
  await page.evaluate(() => localStorage.setItem('fh-wall', 'true')); await page.reload(); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(600);
  await looks(page);
  ok('own device: on a screen that is the wall panel the PIN is asked all the same', await padShown(page));
  await page.evaluate(() => { localStorage.removeItem('fh-parent-device'); localStorage.removeItem('fh-wall'); });
  await page.context().close(); }

// 11. medicine always asks (the full review's batch 1): inside the unlock window its pad still shows (the strict pad), and its PIN opens no
//     window; one PIN covers the action it was asked for, and anything else on the sheet for 30 seconds; a parent's own screen passes.
//     A window is opened, never assumed: &unlock=5 only sets the minutes, so each "inside the window" line types one right PIN for Looks first
//     and reads the open padlock. The record ("Something else given") is kept in this browser in the preview, so its lines read the storage
{ const seen = (page) => page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('fh-pin')].filter((p) => !p.hasAttribute('data-pass')).length);
  const padHead = (page) => page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-pin')?.shadowRoot.querySelector('h2')?.textContent.trim() ?? '');
  const sheetIs = (page) => page.evaluate(() => document.querySelector('family-hub-card')._sheet);
  const more = async (page, act) => { await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'more'; }); const b = C(page).locator(`.sheet[data-sheet="more"] [data-act="${act}"]`); await b.waitFor(); await b.click(); await page.waitForTimeout(400); };
  const unlocked = async (page) => { await more(page, 'looks'); await pin(page); await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = ''; }); await page.waitForTimeout(300);
    return /^Unlocked for parents/.test(await C(page).locator('header [data-act="lock"]').getAttribute('aria-label').catch(() => '') ?? ''); };
  const medCalls = (page) => calls(page, 'fh_med_');
  const cancelPad = async (page) => { if (await seen(page)) { await C(page).locator('fh-pin button[aria-label="Cancel"]').click(); await page.waitForTimeout(400); } };
  const log = (page) => page.evaluate(() => localStorage.getItem('family-hub-med-log'));
  const awake = (page) => page.keyboard.press('Shift');

  // inside the window: "Given by" shows the pad, and nothing is sent before the PIN
  let page = await open('look=glass&page=planner&timer=0&unlock=5');
  const open1 = await unlocked(page);
  await more(page, 'meds'); await page.evaluate(() => { window.__calls = []; });
  await C(page).locator('.sheet [data-act="given"]').first().click(); await page.waitForTimeout(400);
  ok('medicine asks inside the unlock window: "Given by" shows one visible pad', open1 && await seen(page) === 1, { open1, pads: await seen(page) });
  ok('medicine asks inside the unlock window: no medicine call before the PIN', open1 && (await medCalls(page)).length === 0, await medCalls(page));
  await cancelPad(page);
  // "Add to the record" with nothing chosen: the pad comes first, before "Choose the medicine first." (the wall check leans on that order)
  await C(page).locator('.sheet [data-act="log"]').click(); await page.waitForTimeout(400);
  ok('medicine asks inside the unlock window: "Add to the record" with nothing chosen shows one visible pad, "Add to the medicine record?"', open1 && await seen(page) === 1 && await padHead(page) === 'Add to the medicine record?', { pads: await seen(page), head: await padHead(page), said: await toast(page) });
  await page.context().close();

  // a parent's own screen: the record is written at once (a guard: it passes on 0.38.57 too)
  page = await open('look=glass&page=planner&timer=0&unlock=5');
  await page.evaluate(() => localStorage.setItem('fh-parent-device', '1')); await page.reload(); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(600);
  await more(page, 'meds'); await page.evaluate(() => { window.__calls = []; });
  await C(page).locator('.sheet [data-act="given"]').first().click(); await page.waitForTimeout(600);
  ok('medicine asks inside the unlock window: a parent’s own screen records at once (guard)', await seen(page) === 0 && (await medCalls(page)).length >= 2, await medCalls(page));
  await page.evaluate(() => localStorage.removeItem('fh-parent-device'));
  await page.context().close();

  // no window open: after the strict PIN the dose is recorded, and the look still asks (the PIN opened no window)
  page = await open('look=glass&page=planner&timer=0&unlock=5');
  await more(page, 'meds'); await page.evaluate(() => { window.__calls = []; });
  await C(page).locator('.sheet [data-act="given"]').first().click(); await page.waitForTimeout(400); await pin(page); await page.waitForTimeout(400);
  const rec = (await medCalls(page)).length;
  await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = ''; }); await page.waitForTimeout(300); await more(page, 'looks');
  ok('a strict PIN opens no window: the dose is recorded, and Looks still asks for the PIN', rec >= 2 && await seen(page) === 1 && await sheetIs(page) !== 'themes', { rec, pads: await seen(page), sheet: await sheetIs(page) });
  await page.context().close();

  // one PIN: the second dose ten seconds on passes (a guard: 0.38.57's pass lasted while the sheet was open); a line removed at 31 seconds asks
  page = await open('look=glass&page=planner&timer=0&unlock=5');
  await more(page, 'meds'); await page.evaluate(() => { window.__calls = []; });
  await C(page).locator('.sheet [data-act="given"]').first().click(); await page.waitForTimeout(400); await pin(page); await page.waitForTimeout(400);
  await page.clock.runFor(10_000); await page.waitForTimeout(200); await page.evaluate(() => { window.__calls = []; });
  await C(page).locator('.sheet [data-act="given"]').first().click(); await page.waitForTimeout(500);
  ok('the medicine pass ends after 30 seconds: a second child’s dose ten seconds on passes with no pad (guard)', await seen(page) === 0 && (await medCalls(page)).length >= 2, { pads: await seen(page), calls: await medCalls(page) });
  // the record starts empty: a line is added inside the pass, then removed at 31 seconds
  await C(page).locator('.sheet .mrow .mchip', { hasText: 'Paracetamol' }).click(); await C(page).locator('.sheet .mrow .mchip', { hasText: 'Riley' }).click();
  await C(page).locator('.sheet [data-act="log"]').click(); await page.waitForTimeout(500);
  const before = await log(page), rows = await C(page).locator('.sheet .irow[data-at]').count();
  await page.clock.runFor(10_000); await awake(page); await page.clock.runFor(11_000); await page.waitForTimeout(300);
  await C(page).locator('.sheet .irow[data-at] button').first().click(); await page.waitForTimeout(400);
  ok('the medicine pass ends after 30 seconds: removing a record line at 31 seconds shows one visible pad, and the row and the record stay', rows === 1 && await seen(page) === 1 && await C(page).locator('.sheet .irow[data-at]').count() === 1 && await log(page) === before && !!before, { rows, pads: await seen(page), now: await C(page).locator('.sheet .irow[data-at]').count(), same: await log(page) === before });
  await page.evaluate(() => localStorage.removeItem('family-hub-med-log'));
  await page.context().close();

  // "Later" at 31 seconds (its own flow: it is not drawn once both doses are recorded; since batch 43 only while a reminder shows, so in the morning)
  page = await open('look=glass&page=planner&timer=0&unlock=5', '07:30');
  await more(page, 'meds');
  await C(page).locator('.sheet [data-act="given"]').first().click(); await page.waitForTimeout(400); await pin(page); await page.waitForTimeout(400);
  await page.clock.runFor(15_000); await awake(page); await page.clock.runFor(16_000); await page.waitForTimeout(300);
  await C(page).locator('.sheet [data-act="med-later"]').click(); await page.waitForTimeout(400);
  ok('the medicine pass ends after 30 seconds: "Later" at 31 seconds shows one visible pad, the sheet stays and nothing is put away', await seen(page) === 1 && await sheetIs(page) === 'meds' && await page.evaluate(() => localStorage.getItem('family-hub-med-later')) === null, { pads: await seen(page), sheet: await sheetIs(page), later: await page.evaluate(() => localStorage.getItem('family-hub-med-later')) });
  await page.evaluate(() => localStorage.removeItem('family-hub-med-later'));
  await page.context().close(); }

// (batch 24, R-002) between midnight and a dose's due hour (5:30 am for a 6:30 am dose) a tap on "Given by" asks which day's dose it is first.
// Each hour has its own browser context. Tuesday is 10 November; 12:10 am Wednesday is 11 November.
{ const at = async (iso, { log = false, qs = '' } = {}) => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push('meds24: ' + String(e)));
    await page.clock.install({ time: new Date(iso) }); await page.goto(`http://localhost:${PORT}/?look=glass&page=planner&timer=0${log ? '&medlog=1' : ''}${qs}`); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700);
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await page.waitForTimeout(500); return page; };
  const helpers = (page) => page.evaluate(() => { const h = document.querySelector('family-hub-card').hass.states; return ['riley_am', 'charlie_am'].map((id) => `${h[`input_datetime.fh_med_${id}`]?.attributes.timestamp}|${h[`input_text.fh_med_${id}_by`]?.state}`); });
  const give = async (page, i = 0) => { await C(page).locator('.sheet [data-act="given"]', { hasText: 'Given by Alex' }).nth(i).click(); await page.waitForTimeout(300); };
  const fullToast = async (page) => { const t = await toast(page), b = (await C(page).locator('.toast button').first().innerText().catch(() => '')).trim(); return b ? `${t} · ${b}` : t; };
  const later = async (page, hhmm, day = '10') => { await page.clock.setSystemTime(new Date(`2026-11-${day}T${hhmm}:00+08:00`)); await page.clock.runFor(3000); await page.waitForTimeout(300); };
  const rowOf = (page, who) => page.evaluate((who) => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('.sheet .med2 .card')].find((c) => c.textContent.includes(who))?.querySelector('.mstate')?.textContent.trim() ?? '', who);
  { const page = await at('2026-11-10T05:10:00+08:00'); await give(page, 0);
    const asked = await C(page).locator('.sheet .medask').count(); await C(page).locator('.sheet [data-act="med-today"]').click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(300); if (await C(page).locator('fh-pin').count()) await pin(page); await page.waitForTimeout(600);
    await later(page, '06:30'); await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await page.waitForTimeout(300);
    const row = await rowOf(page, 'Riley'), chip = await med(page).getAttribute('aria-label').catch(() => '');
    ok('batch 24: at 5:10 am the question comes first; the answer for today records it, and at 6:30 am the row reads given and the chip counts the other dose only', asked === 1 && /^✓/.test(row) && !/2 /.test(chip ?? ''), { asked, row, chip });
    await page.context().close(); }
  { const page = await at('2026-11-10T05:10:00+08:00'); let pads = 0;
    for (const i of [0, 0]) { await give(page, i); await C(page).locator('.sheet [data-act="med-today"]').click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(300); if (await page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('fh-pin')].filter((p) => !p.hasAttribute('data-pass')).length)) { pads++; await pin(page); } await page.waitForTimeout(700); }
    const h = await helpers(page);
    ok('batch 24: at 5:10 am two children\'s doses are recorded with one PIN (the second question answered inside the 30-second pass)', pads === 1 && h.every((x) => /\|Alex$/.test(x) && !/^undefined/.test(x)), { pads, h });
    await page.context().close(); }
  let lateToast = '';
  { const page = await at('2026-11-11T00:10:00+08:00', { log: true }); const was = await helpers(page);
    await give(page, 0); const q = await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot; return { first: r.querySelector('.sheet .medask .mq1')?.textContent.replace(/\s+/g, ' ').trim() ?? '', today: r.querySelector('.sheet [data-act="med-today"]')?.textContent.trim() ?? '', yday: r.querySelector('.sheet [data-act="med-yesterday"]')?.textContent.trim() ?? '' }; });
    ok('batch 24: the question\'s first line holds the hour and the day, and each answer names its weekday and where it lies from now', /^It is 12:10\s?am on Wednesday\.$/.test(q.first) && /^Wednesday’s: it is due at 6:30\s?am this morning$/.test(q.today) && /^Tuesday’s: it was due at 6:30\s?am yesterday$/.test(q.yday), q);
    await C(page).locator('.sheet [data-act="med-yesterday"]').click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(300); if (await C(page).locator('fh-pin').count()) await pin(page); await page.waitForTimeout(700);
    lateToast = await fullToast(page); const now = await helpers(page);
    const rec = await page.evaluate(() => document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.medicine_record' }).then((r) => r.items.map((x) => x.summary)));
    await later(page, '06:30', '11'); await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await page.waitForTimeout(300);
    const row = await rowOf(page, 'Riley'), warm = await med(page).evaluate((e) => e.hasAttribute('data-warm')).catch(() => false);
    ok('batch 24: at 12:10 am the answer for yesterday leaves both helpers alone and writes one record line ("recorded late", the giver); at 6:30 am the row reads "Not yet" with the amber chip', JSON.stringify(now) === JSON.stringify(was) && rec.length === 1 && /recorded late/.test(rec[0]) && /\|Alex$/.test(rec[0]) && row === 'Not yet' && warm, { was, now, rec, row, warm });
    await page.context().close(); }
  ok('batch 24: the late note\'s toast reads exactly "Noted for Tuesday, recorded late. Wednesday\'s is still to give."', lateToast === 'Noted for Tuesday, recorded late. Wednesday’s is still to give.', lateToast);
  { const page = await at('2026-11-11T00:10:00+08:00'); const was = await helpers(page); await page.evaluate(() => { window.__calls = []; });
    await give(page, 0); await C(page).locator('.sheet [data-act="med-yesterday"]').click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(500);
    const sent = await calls(page, 'todo|input_text|input_datetime'), t = await toast(page), now = await helpers(page);
    ok('batch 24: with no record list set up, the answer for yesterday sends nothing, leaves both helpers alone and says nothing was written', sent.length === 0 && JSON.stringify(now) === JSON.stringify(was) && /Nothing was written/.test(t), { sent, toast: t });
    await page.context().close(); }
  { const page = await at('2026-11-11T00:10:00+08:00'); await give(page, 0); await C(page).locator('.sheet [data-act="med-today"]').click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(300); if (await C(page).locator('fh-pin').count()) await pin(page); await page.waitForTimeout(700);
    const t = await fullToast(page);
    ok('batch 24: the answer for today\'s toast reads exactly "Recorded for Wednesday · Undo"', t === 'Recorded for Wednesday · Undo', t);
    await page.context().close(); }
  { const page = await at('2026-11-10T05:10:00+08:00');
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), ts = Math.floor(new Date('2026-11-10T05:10:00+08:00').getTime() / 1000);
      c.hass = { ...c.hass, states: { ...c.hass.states, 'input_datetime.fh_med_riley_am': { ...c.hass.states['input_datetime.fh_med_riley_am'], attributes: { ...c.hass.states['input_datetime.fh_med_riley_am'].attributes, timestamp: ts } }, 'input_text.fh_med_riley_am_by': { ...c.hass.states['input_text.fh_med_riley_am_by'], state: 'Sam' } } }; await c.updateComplete; });
    await later(page, '06:30'); await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await page.waitForTimeout(300);
    const row = await rowOf(page, 'Riley');
    ok('batch 24: a stamp written at 5:10 am today, as the older build writes it, still reads as given at 6:30 am (guard)', /^✓ 5:10\s?am · Sam$/.test(row), row);
    await page.context().close(); }

  // (batch 24, R-005) past the amber hours: the locked shared screen asks for care; a parent's own screen asks to record it
  const words = (page) => page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, card = [...r.querySelectorAll('.sheet .med2 .card')].find((c) => c.textContent.includes('Riley'));
    return { text: card?.textContent.replace(/\s+/g, ' ').trim() ?? '', filled: [...(card?.querySelectorAll('[data-act="given"]') ?? [])].filter((b) => b.classList.contains('primary')).length, buttons: card?.querySelectorAll('[data-act="given"]').length ?? 0 }; });
  { const page = await at('2026-11-10T21:30:00+08:00'); const w = await words(page);
    ok('batch 24: at 9:30 pm with the 6:30 am dose unticked, the locked wall\'s row has no "Overdue", no filled button, and says to ask a parent', !/Overdue/.test(w.text) && w.filled === 0 && w.buttons > 0 && /ask a parent before giving/.test(w.text), w);
    await page.context().close(); }
  { const page = await at('2026-11-10T21:30:00+08:00', { qs: '&unlock=5' });
    await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'more'; }); const b = C(page).locator('.sheet[data-sheet="more"] [data-act="looks"]'); await b.waitFor(); await b.click(); await page.waitForTimeout(400); await pin(page);
    await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = ''; }); await page.waitForTimeout(300);
    const open = /^Unlocked for parents/.test(await C(page).locator('header [data-act="lock"]').getAttribute('aria-label').catch(() => '') ?? '');
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await page.waitForTimeout(300); const w = await words(page);
    ok('batch 24: the same with the general window open and no PIN typed on the sheet: still the locked line', open && !/Overdue/.test(w.text) && w.filled === 0 && /ask a parent before giving/.test(w.text), { open, ...w });
    await page.context().close(); }
  { const ctxOwn = true; const page = await (async () => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); await ctx.addInitScript(() => { localStorage.setItem('fh-parent-device', '1'); });
      const p = await ctx.newPage(); await p.clock.install({ time: new Date('2026-11-10T21:30:00+08:00') }); await p.goto(`http://localhost:${PORT}/?look=glass&page=planner&timer=0`); await p.waitForFunction('window.__ready === true'); await p.waitForTimeout(700);
      await p.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await p.waitForTimeout(400); return p; })();
    const w = await words(page);
    ok('batch 24: with the parent\'s-own mark set, the row says to record it now, with an ordinary button', ctxOwn && /If you gave it, record it now/.test(w.text) && w.filled > 0, w);
    await page.context().close(); }
  { const page = await at('2026-11-10T12:35:00+08:00');
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, meds: [{ id: 'riley_am', who: 'Riley', label: 'Morning dose', time: '10:30' }] }); c._sheet = ''; await c.updateComplete; }); await page.waitForTimeout(600);
    const quiet = await med(page).evaluate((e) => ({ quiet: e.hasAttribute('data-quiet'), txt: e.textContent.replace(/\s+/g, ' ').trim() })).catch(() => null);
    ok('batch 24: a 10:30 am dose shows the plain header line at 12:35 pm (it lasts at least two hours)', !!quiet && quiet.quiet, quiet);
    await page.context().close(); } }

// (batch 24b, R-003) one record a day, whichever screen writes it: after the PIN and just before the write the helpers are read fresh.
// The preview has one page per Home Assistant, so a second screen is window.__behind(): it changes a helper without handing this page a copy.
{ const at = async (qs = '') => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push('meds24b: ' + String(e)));
    await page.clock.install({ time: new Date('2026-11-10T08:10:00+08:00') }); await page.goto(`http://localhost:${PORT}/?look=glass&page=planner&timer=0${qs}`); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700);
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await page.waitForTimeout(400); return page; };
  const card = (page) => page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('.sheet .med2 .card')].find((c) => c.textContent.includes('Riley'))?.textContent.replace(/\s+/g, ' ').trim() ?? '');
  { const page = await at(); await page.evaluate(() => { window.__calls = []; });
    await C(page).locator('.sheet [data-act="given"]', { hasText: 'Given by Alex' }).first().click(); await page.waitForTimeout(300);
    await page.evaluate(() => { const ts = Math.floor(new Date('2026-11-10T07:20:00+08:00').getTime() / 1000); window.__behind('input_datetime.fh_med_riley_am', '2026-11-10 07:20:00', { timestamp: ts, has_date: true, has_time: true }); window.__behind('input_text.fh_med_riley_am_by', 'Sam'); });
    await pin(page); await page.waitForTimeout(800);
    const c = await calls(page, 'api.GET states/|set_value|set_datetime'), t = await card(page), close = await C(page).locator('.sheet [data-act="med-already-close"]').count(), gives = await C(page).locator('.sheet .med2 .card', { hasText: 'Riley' }).locator('[data-act="given"]').count();
    ok('batch 24b: a dose another screen recorded at 7:20 am while the pad was open is not written again: the fresh read, no write, "Already recorded today at 7:20 am by Sam. Nothing was changed." with Close only', c.some((x) => /GET states\/input_datetime\.fh_med_riley_am/.test(x)) && !c.some((x) => /set_value|set_datetime/.test(x)) && /Already recorded today at 7:20\s?am by Sam\. Nothing was changed\./.test(t) && close === 1 && gives === 0, { calls: c, card: t.slice(0, 140), close, gives });
    await page.context().close(); }
  { const page = await at(); await page.evaluate(() => { window.__calls = []; window.__stateHang = true; });
    await C(page).locator('.sheet [data-act="given"]', { hasText: 'Given by Alex' }).first().click(); await page.waitForTimeout(300); await pin(page);
    await page.clock.runFor(13_000); await page.waitForTimeout(400);
    const c = await calls(page, 'set_value|set_datetime|fh_med_record'), t = await toast(page);
    ok('batch 24b: with the read made never to answer, nothing is written and the away line shows at 13 seconds', c.length === 0 && /Nothing was recorded/.test(t), { calls: c, toast: t });
    await page.context().close(); }
  { const page = await at(); await page.evaluate(() => { window.__calls = []; const ts = Math.floor(new Date('2026-11-09T06:40:00+08:00').getTime() / 1000); window.__behind('input_datetime.fh_med_riley_am', '2026-11-09 06:40:00', { timestamp: ts, has_date: true, has_time: true }); window.__behind('input_text.fh_med_riley_am_by', 'Sam'); });
    await C(page).locator('.sheet [data-act="given"]', { hasText: 'Given by Alex' }).first().click(); await page.waitForTimeout(300); await pin(page); await page.waitForTimeout(800);
    const c = await calls(page, 'set_value|set_datetime'), t = await card(page);
    ok('batch 24b: a fresh read that shows yesterday\'s record does not block today\'s: it is written (guard)', c.length === 2 && /✓ 8:10\s?am · Alex/.test(t), { calls: c.length, card: t.slice(0, 80) });
    await page.context().close(); }
  { const page = await at('&medscript=1'); await page.evaluate(() => { window.__calls = []; window.__medScript = 'already'; });
    await C(page).locator('.sheet [data-act="given"]', { hasText: 'Given by Alex' }).first().click(); await page.waitForTimeout(300); await pin(page); await page.waitForTimeout(800);
    const c = await calls(page, 'fh_med_record|set_value|set_datetime'), t = await card(page);
    ok('batch 24b: with the house\'s script answering "not ok, already recorded", the card writes nothing and shows the message from the answer', c.some((x) => /^script\.fh_med_record/.test(x)) && !c.some((x) => /set_value|set_datetime/.test(x)) && /Already recorded today at 7:20\s?am by Sam\. Nothing was changed\./.test(t), { calls: c, card: t.slice(0, 140) });
    await page.evaluate(() => { window.__medScript = ''; }); await page.context().close(); }
  { const page = await at('&medscript=1'); await page.evaluate(() => { window.__calls = []; });
    await C(page).locator('.sheet [data-act="given"]', { hasText: 'Given by Alex' }).first().click(); await page.waitForTimeout(300); await pin(page); await page.waitForTimeout(800);
    const c = await calls(page, 'fh_med_record'), t = await card(page), h = await page.evaluate(() => document.querySelector('family-hub-card').hass.states['input_text.fh_med_riley_am_by'].state);
    ok('batch 24b: with the script answering ok, the dose is recorded through it once', c.length === 1 && /✓ 8:10\s?am · Alex/.test(t) && h === 'Alex', { calls: c, by: h, card: t.slice(0, 80) });
    await page.context().close(); } }

// (batch 15, R-050) a PIN pad small hands can leave. Every pad has a back arrow at its foot (72 px, below the reach line on the wall), and a
// press outside cancels it, except in its first 400 ms and once a digit is typed; the press is used up, so what it landed on does not hear
// it. A pad opened for a picture-mode child (his cog here) closes ten seconds after it opens and at the first wrong PIN, says "This one is
// for a parent." once when the tap that opened it said nothing, and counts its wrong PINs on their own: after three, his page opens no pad
// for a minute, and the shared rest (Medicine's strict pad) is untouched. Each line runs on the page's clock.
{ const KS = 'This one is for a parent.';
  // a block that stops (an element missing, as on a build without the batch) prints one FAIL line naming it, and the next block carries on
  const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`batch 15: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const at = async (qs, time = '08:10') => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push('pad15: ' + String(e)));
    await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto(`http://localhost:${PORT}/?${qs}`); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
  const pads = (page) => C(page).locator('fh-pin:not([data-pass])').count();
  const heardKs = (page) => page.evaluate((ks) => (window.__fhSaid ?? []).filter((l) => l.text === ks && l.path !== 'repeat').length, KS);
  const cog = (page) => C(page).locator('header [data-act="looks"]');
  const wrong = async (page) => { for (const d of '9999') await C(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(700); };
  // his cog opens a pad that is his: it says its line once, and leaves by itself ten seconds after it opens, whatever keys are pressed
  await step('his cog’s pad', async () => { const page = await at('look=glass&page=kid&kid=2'); await page.clock.pauseAt(new Date('2026-11-10T08:10:05+08:00')); await page.waitForTimeout(200);
    await cog(page).click(); await page.waitForTimeout(300);
    const kid = await C(page).locator('fh-pin').evaluate((p) => p.kid === true).catch(() => false), first = await heardKs(page);
    ok('batch 15: his cog opens a pad that is his (the pad carries the property)', kid, kid);
    ok('batch 15: the pad opened by a silent tap on his cog hands the voice exactly "This one is for a parent." once', first === 1, first);
    // keys at 1, 3, 5, 7 and 9 s (none of them a whole PIN); the pad is read at 9.5 s and at 10.4 s
    let t = 0; for (const [i, k] of ['5', 'Delete', '5', 'Delete', '5'].entries()) { const at = 1000 + i * 2000; await page.clock.runFor(at - t); t = at; await C(page).locator('fh-pin').getByRole('button', { name: k, exact: true }).click().catch(() => {}); await page.waitForTimeout(60); }
    await page.clock.runFor(500); await page.waitForTimeout(100); const at9 = await pads(page);
    await page.clock.runFor(900); await page.waitForTimeout(300); const at10 = await pads(page);
    await page.clock.runFor(600); await page.waitForTimeout(200); const at11 = await pads(page);
    ok('batch 15: with a key pressed every two seconds the pad opened from his page is there at 9.5 s and gone at 10.4 s (and at 11 s)', at9 === 1 && at10 === 0 && at11 === 0, { at9, at10, at11 });
    await page.context().close(); });
  // three wrong PINs on pads opened from his cog: each closes the pad at once; the fourth tap opens none and says the line; Medicine's strict pad takes the right PIN at once
  await step('three wrong PINs on his pads', async () => { const page = await at('look=glass&page=kid&kid=2'); const closes = [];
    for (let i = 0; i < 3; i++) { await page.clock.runFor(4000); await cog(page).click(); await page.waitForTimeout(300); await wrong(page); closes.push(await pads(page)); }
    ok('batch 15: a wrong PIN closes the pad opened from his page at once (three times)', closes.every((n) => n === 0), closes);
    await page.clock.runFor(4000); const before = await heardKs(page); await cog(page).click(); await page.waitForTimeout(400);
    const n4 = await pads(page), said4 = (await heardKs(page)) - before;
    ok('batch 15: after three wrong PINs on his pads, a fourth tap on his cog shows no pad and hands the voice "This one is for a parent."', n4 === 0 && said4 === 1, { pads: n4, said: said4 });
    await page.evaluate(async () => { window.__calls = []; const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await page.waitForTimeout(400);
    await C(page).locator('.sheet [data-act="given"]', { hasText: 'Given by Alex' }).first().click(); await page.waitForTimeout(300);
    const strict = await C(page).locator('fh-pin').evaluate((p) => p.strict && !p.kid).catch(() => false), rest = await C(page).locator('fh-pin .note').innerText().catch(() => '');
    await pin(page); const c = await calls(page, 'set_value|set_datetime|fh_med_record');
    ok('batch 15: …and Medicine’s strict pad then takes the right PIN at once (his wrong PINs are not in the shared rest)', strict && !/Too many/.test(rest) && c.length >= 1, { strict, rest, calls: c.length });
    await page.context().close(); });
  // a right PIN on any other pad clears his count: two wrong on his pads, the right PIN for Medicine, two more wrong, and his cog still opens a pad
  await step('a right PIN clears his count', async () => { const page = await at('look=glass&page=kid&kid=2');
    for (let i = 0; i < 2; i++) { await page.clock.runFor(4000); await cog(page).click(); await page.waitForTimeout(300); await wrong(page); }
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await page.waitForTimeout(400);
    await C(page).locator('.sheet [data-act="given"]', { hasText: 'Given by Alex' }).first().click(); await page.waitForTimeout(300); await pin(page);
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = ''; await c.updateComplete; }); await page.waitForTimeout(300);
    for (let i = 0; i < 2; i++) { await page.clock.runFor(4000); await cog(page).click(); await page.waitForTimeout(300); await wrong(page); }
    await page.clock.runFor(4000); await cog(page).click(); await page.waitForTimeout(300); const n = await pads(page);
    ok('batch 15: a right PIN on another pad clears his count (two wrong, the right PIN for Medicine, two wrong: his cog still opens a pad) (guard)', n === 1, n);
    await page.context().close(); });
  // two taps 220 ms apart on a control that asks for the PIN leave the pad open: the second lands outside the pad, inside its first 400 ms
  for (const [what, qs, open] of [['an ordinary pad (Looks)', 'look=glass&page=planner', async (page) => { await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'more'; }); return C(page).locator('.sheet[data-sheet="more"] [data-act="looks"]'); }],
    ['the strict pad (Medicine)', 'look=glass&page=planner', async (page) => { await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); return C(page).locator('.sheet [data-act="given"]', { hasText: 'Given by Alex' }).first(); }]]) await step(`two taps on ${what}`, async () => {
    const page = await at(qs); const b = await open(page); await b.waitFor(); await page.waitForTimeout(300); const r = await b.boundingBox();
    await page.clock.pauseAt(new Date('2026-11-10T08:10:05+08:00')); await page.waitForTimeout(100);
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(80); await page.clock.runFor(220);
    const pad = await C(page).locator('fh-pin .pad').boundingBox(), p = { x: r.x + r.width / 2, y: r.y + r.height / 2 }, inPad = pad && p.x > pad.x && p.x < pad.x + pad.width && p.y > pad.y && p.y < pad.y + pad.height;
    // the second tap must land outside the pad's own box for this line to prove anything: if the control sits under the pad, tap beside it
    const q = inPad ? { x: pad.x - 40, y: p.y } : p;
    await page.mouse.click(q.x, q.y); await page.waitForTimeout(80); await page.clock.runFor(600); await page.waitForTimeout(100);
    ok(`batch 15: two taps 220 ms apart on a control that asks for the PIN leave ${what} open (guard: on main no press outside closes a pad)`, (await pads(page)) === 1, { pads: await pads(page), second: q });
    // after the first 400 ms a press outside cancels it, unless a digit has been typed
    await C(page).locator('fh-pin').getByRole('button', { name: '1', exact: true }).click(); await page.waitForTimeout(80);
    await page.mouse.click(q.x, q.y); await page.waitForTimeout(80); await page.clock.runFor(600); await page.waitForTimeout(100); const typed = await pads(page);
    await C(page).locator('fh-pin').getByRole('button', { name: 'Delete', exact: true }).click(); await page.waitForTimeout(80);
    await page.mouse.click(q.x, q.y); await page.waitForTimeout(80); await page.clock.runFor(600); await page.waitForTimeout(100); const gone = await pads(page);
    ok(`batch 15: ${what}: with a digit typed a press outside leaves it open; with none, a press outside after 400 ms cancels it`, typed === 1 && gone === 0, { typed, gone });
    await page.context().close(); });
  // the kitchen timer's alarm sits above every pad: with a pad open and a digit typed, "Tap to stop" still stops it (the press is not taken as outside)
  await step('the alarm over a pad', async () => { const page = await at('look=glass&page=kid&kid=2'); await cog(page).click(); await page.waitForTimeout(300);
    await C(page).locator('fh-pin').getByRole('button', { name: '1', exact: true }).click(); await page.waitForTimeout(100);
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._alarm = Date.now(); await c.updateComplete; }); await page.waitForTimeout(300);
    await C(page).locator('.alarm').click(); await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ alarm: document.querySelector('family-hub-card')._alarm })), n = await pads(page);
    ok('batch 15: with a pad open and a digit typed, a tap on the timer’s alarm still stops it, and the pad stays (guard)', r.alarm === 0 && n === 1, { ...r, pads: n });
    await page.context().close(); });
  // the cancel control: a back arrow at the pad's foot, at least 72 by 72, starting below the reach line (the wall: y 540)
  await step('the cancel control', async () => { const page = await at('look=glass&page=kid&kid=2'); await cog(page).click(); await page.waitForTimeout(400);
    const r = await C(page).locator('fh-pin [data-act="pin-cancel"]').boundingBox().catch(() => null), g = await C(page).locator('fh-pin .grid').boundingBox().catch(() => null), name = await C(page).locator('fh-pin [data-act="pin-cancel"]').getAttribute('aria-label').catch(() => '');
    ok('batch 15: every pad has a cancel control at its foot (under the keys), named "Cancel", at least 72 by 72, starting below the reach line', !!r && !!g && r.y >= g.y + g.height - 1 && r.width >= 72 && r.height >= 72 && r.y >= 540 && name === 'Cancel', { r, keysEnd: g && g.y + g.height, name });
    await page.context().close(); });
  // with a pad open over a child's page (a big reward on the eldest's), a press on a dock button after 400 ms removes it, sends no call and leaves the page as it was
  await step('a dock press with the pad open', async () => { const page = await at('look=glass&page=kid&kid=0', '16:20'); await page.evaluate(() => { window.__calls = []; });
    await C(page).locator('fh-kid .tab[data-tab="rewards"]').click().catch(() => {}); await page.waitForTimeout(250);
    await C(page).getByRole('button', { name: /Pick the family movie/ }).click(); await page.waitForTimeout(300);
    const up = await pads(page); await page.clock.runFor(600);
    const dock = C(page).locator('nav.dock button', { hasText: 'Planner' }); await dock.click({ force: true }); await page.waitForTimeout(500);
    const after = await page.evaluate(() => { const c = document.querySelector('family-hub-card'); return { page: c._page, kid: !!c.shadowRoot.querySelector('fh-kid') }; }), cl = await calls(page, '.');
    ok('batch 15: with the pad open over a child’s page, a press on a dock button after 400 ms removes the pad, sends no call and leaves the page unchanged', up === 1 && (await pads(page)) === 0 && after.page === 'kid' && after.kid && cl.length === 0, { up, after, calls: cl });
    await page.context().close(); }); }

// ---- batch 43 (R-007, R-009): the Medicine sheet reads its record again before it believes it, says a chosen child's last lines and the
//      last of the chosen medicine, asks before a second line of the same medicine, and says only what is known. A sick day is seeded:
//      the middle child had paracetamol 25 min, 6 h, 12 h and 18 h ago and ibuprofen 3 h ago (the preview's time is 4:20 pm)
{ const at = (hm) => new Date(`2026-11-10T${hm}:00+08:00`).toISOString();
  const SICK = [`${at('15:55')}|Charlie|Paracetamol|Sam`, `${at('13:20')}|Charlie|Ibuprofen|Alex`, `${at('10:20')}|Charlie|Paracetamol|Sam`, `${at('04:20')}|Charlie|Paracetamol|Alex`, `${new Date('2026-11-09T22:20:00+08:00').toISOString()}|Charlie|Paracetamol|Sam`];
  const LIST = 'todo.medicine_record';
  const seed = (page, lines) => page.evaluate(async ({ lines, LIST }) => { const c = document.querySelector('family-hub-card'); for (const l of lines) await c.hass.callService('todo', 'add_item', { item: l }, { entity_id: LIST }); }, { lines, LIST });
  const rows = (page) => page.evaluate(async (LIST) => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: LIST })).items.length, LIST);
  const meds = async (page) => { await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'meds'; }); await page.waitForTimeout(700); };
  const chip = (page, t) => C(page).locator('.sheet .mrow .mchip', { hasText: t }).first();
  const flat = (t) => t.replace(/\s+/g, ' ').trim();
  const last = async (page) => flat(await C(page).locator('.sheet [data-medlast]').innerText().catch(() => ''));
  const left = async (page) => flat(await C(page).locator('.sheet .med2 .icol').first().innerText().catch(() => ''));
  const dup = async (page) => flat(await C(page).locator('.sheet [data-meddup]').innerText().catch(() => ''));

  // the chosen child and medicine: the line above the button (the time "25 min ago" and the count, for the same name only)
  let page = await open('look=glass&page=planner&timer=0&medlog=1');
  await seed(page, SICK); await meds(page);
  await chip(page, 'Paracetamol').click(); await chip(page, 'Charlie').click(); await page.waitForTimeout(300);
  let l = await last(page);
  ok('batch 43: with the sick day, Paracetamol and the middle child show a line above the button with "25 min ago" and "4 in the last 24 hours"', /Last Paracetamol for Charlie: 3:55\spm, 25 min ago · 4 in the last 24 hours/.test(l) && /Ibuprofen · 1:20\spm · 3 h 0 min ago/.test(l), l);
  // "Add to the record" asks first, and the list is unchanged until it is answered
  const n0 = await rows(page);
  await C(page).locator('.sheet [data-act="log"]').click(); await page.waitForTimeout(300); await pin(page); await page.waitForTimeout(600);
  const q = await dup(page), n1 = await rows(page);
  await C(page).locator('.sheet [data-act="med-dup-yes"]').click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(700); const n2 = await rows(page);
  ok('batch 43: "Add to the record" then asks "Paracetamol was recorded 25 min ago by Sam. Add another line?", the list unchanged until "Add another line" adds one', /^Paracetamol was recorded 25 min ago by Sam\. Add another line\?/.test(q) && n1 === n0 && n2 === n0 + 1, { q, n0, n1, n2 });
  // a typed brand name still shows the paracetamol given 25 minutes earlier
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._mx = { ...c._mx, what: 'other', other: 'Calpol', who: 'Charlie' }; c.requestUpdate(); }); await page.waitForTimeout(300);
  l = await last(page);
  ok('batch 43: a typed brand name (no exact match) still shows the middle child’s Paracetamol from 25 min ago, and no count for the brand', /Paracetamol · 3:55\spm · 25 min ago/.test(l) && !/Last Calpol/.test(l), l);
  // minus thirty minutes beside minus five
  await C(page).locator('.sheet [data-act="med-30"]').click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(200);
  const when = flat(await C(page).locator('.sheet .mrow b.display').innerText().catch(() => ''));
  ok('batch 43: "− 30 min" beside "− 5 min" moves the time half an hour back', when === '3:50\u00a0pm' || when === '3:50 pm', when);
  await page.context().close();

  // the record read again after the PIN: a line another screen added while the sheet stood open is asked about, and the "Last" line redrawn
  page = await open('look=glass&page=planner&timer=0&medlog=1'); await meds(page);
  await chip(page, 'Paracetamol').click(); await chip(page, 'Riley').click(); await page.waitForTimeout(300);
  await seed(page, [`${at('16:10')}|Riley|Paracetamol|Alex`]);
  await C(page).locator('.sheet [data-act="log"]').click(); await page.waitForTimeout(300); await pin(page); await page.waitForTimeout(700);
  ok('batch 43: a line added behind the card’s back is read after the PIN: the duplicate question asks, and the "Last" line shows 4:10 pm', /Paracetamol was recorded 10 min ago by Alex/.test(await dup(page)) && /Last Paracetamol for Riley: 4:10\spm, 10 min ago · 1 in the last 24 hours/.test(await last(page)) && await rows(page) === 1, { dup: await dup(page), last: await last(page), rows: await rows(page) });
  await page.context().close();

  // a record that cannot be read: said, with no count, and no "Nothing else"
  page = await open('look=glass&page=planner&timer=0&medlog=1');
  await page.evaluate((LIST) => { window.__listFail = [LIST]; }, LIST); await meds(page);
  await chip(page, 'Paracetamol').click(); await chip(page, 'Charlie').click(); await page.waitForTimeout(300);
  l = await last(page); const lc = await left(page);
  ok('batch 43: a record that could not be read: the line above the button says "could not be read" and gives no count', /could not be read/.test(l) && !/in the last 24 hours/.test(l), l);
  ok('batch 43: the record column says "The record could not be read. Ask a parent before giving anything." with Try again, and not "Nothing else"', /The record could not be read\. Ask a parent before giving anything\./.test(lc) && !/Nothing else/.test(lc) && await C(page).locator('.sheet [data-act="med-retry"]').count() === 1, lc);
  await page.context().close();

  // kept on this screen only: the line says so
  page = await open('look=glass&page=planner&timer=0');
  await page.evaluate((lines) => localStorage.setItem('family-hub-med-log', JSON.stringify(lines)), SICK); await meds(page);
  await chip(page, 'Paracetamol').click(); await chip(page, 'Charlie').click(); await page.waitForTimeout(300);
  l = await last(page);
  ok('batch 43: a record kept on this screen only: the line carries "on this screen"', /on this screen/.test(l) && /25 min ago/.test(l), l);
  // seven record lines at the wall: "Add to the record" still lies inside the screen (the foot kept in view)
  await page.evaluate(({ lines }) => { const more = [0, 1].map((i) => lines[0].replace('Charlie', i ? 'Riley' : 'Max')); localStorage.setItem('family-hub-med-log', JSON.stringify([...lines, ...more])); }, { lines: SICK });
  // (opened from More, as a parent does, so the record is read on every build)
  await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'more'; }); await page.waitForTimeout(400);
  await C(page).locator('.sheet[data-sheet="more"] [data-act="meds"]').click(); await page.waitForTimeout(700);
  const rowsShown = await C(page).locator('.sheet .irow[data-at]').count(), box = await C(page).locator('.sheet [data-act="log"]').boundingBox();
  ok('batch 43: with seven record lines at 1920 × 1080, "Add to the record" lies inside the screen', rowsShown === 7 && !!box && box.y >= 0 && box.y + box.height <= 1080, { rowsShown, box });
  await page.evaluate(() => localStorage.removeItem('family-hub-med-log'));
  await page.context().close();

  // the head's button: "Remind in 30 min", drawn only while a reminder shows (at 4:20 pm the morning doses' chip has gone from the header)
  page = await open('look=glass&page=planner&timer=0', '16:20'); await meds(page);
  const pm = await C(page).locator('.sheet [data-act="med-later"]').count(), chipPm = await med(page).count();
  await page.context().close();
  page = await open('look=glass&page=planner&timer=0', '07:30'); await meds(page);
  const am = flat(await C(page).locator('.sheet [data-act="med-later"]').innerText().catch(() => ''));
  ok('batch 43: with no reminder showing (4:20 pm) the sheet has no "Remind in 30 min"; with one (7:30 am) it reads "Remind in 30 min"', chipPm === 0 && pm === 0 && am === 'Remind in 30 min', { chipPm, pm, am });
  await page.context().close(); }
// ---- end batch 43 ----

// ---- batch 49 (R-127): a daily medicine whose helpers are missing: two cases, never a silent one. 9:30 am on a school day: after the morning
//      board, in the hours when a 6:30 am dose not recorded shows the header's plain line ----
{ const meds = async (page) => { await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'meds'; }); await page.waitForTimeout(700); };
  try {
    const page = await open('look=glass&page=planner&meds=missing', '09:30');
    const chips = await med(page).count(); await meds(page);
    const t = (await C(page).locator('.sheet').innerText()).replace(/\s+/g, ' ');
    const notes = await C(page).locator('.sheet [data-mednever]').count(), given = await C(page).locator('.sheet [data-act="given"]').count();
    ok('49 (R-127): helpers that have never existed raise no chip in the header (main: “2 morning doses not recorded”, which no tap could clear); each dose’s row on the Medicine sheet says “Medicine reminders are not set up for this one …”, with no “Given by”',
      chips === 0 && notes === 2 && /Medicine reminders are not set up for this one, so it cannot be recorded here\. A parent can finish setting it up in Settings, under Medicines\./.test(t) && given === 0, { chips, notes, given, t: t.slice(0, 220) });
    await page.context().close();
  } catch (e) { ok(`49: helpers that have never existed (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); }
  try {
    const page = await open('look=glass&page=planner', '09:30');
    const push = (patch) => page.evaluate((patch) => { const c = document.querySelector('family-hub-card'), S = { ...c.hass.states }; for (const [id, v] of Object.entries(patch)) S[id] = { ...S[id], ...v }; c.hass = { ...c.hass, states: S }; }, patch);
    const words = async () => ((await med(page).count()) ? (await med(page).first().innerText()).replace(/\s+/g, ' ').trim() : '');
    // the eldest's dose is read as given today at 6:40 am; then both of its helpers stop answering (there, but unavailable)
    await push({ 'input_datetime.fh_med_riley_am': { state: '2026-11-10 06:40:00', attributes: { timestamp: new Date('2026-11-10T06:40:00+08:00').getTime() / 1000 } }, 'input_text.fh_med_riley_am_by': { state: 'Sam' } }); await page.waitForTimeout(400);
    const before = await words();
    await push({ 'input_datetime.fh_med_riley_am': { state: 'unavailable', attributes: {} }, 'input_text.fh_med_riley_am_by': { state: 'unavailable' } }); await page.waitForTimeout(400);
    const after = await words(); await meds(page);
    const note = await C(page).locator('.sheet [data-medunread]').count() ? (await C(page).locator('.sheet [data-medunread]').first().innerText()).replace(/\s+/g, ' ').trim() : '', state = (await C(page).locator('.sheet .mstate').first().innerText()).trim();
    ok('49 (R-127): a helper that is there but cannot be read now: the header’s chip keeps its last good answer (one dose not recorded, as before it went; main: two), and the dose’s row says “Could not be read”, what was last read, and “ask a parent before giving” (main: “Not set up”)',
      /^Morning dose not recorded/.test(before) && after === before && state === 'Could not be read' && /^Last read on this screen: given at 6:40\s?am by Sam\. Just now it could not be read: ask a parent before giving\.$/.test(note), { before, after, state, note });
    await page.context().close();
  } catch (e) { ok(`49: a helper that cannot be read (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); }
}
// ---- end batch 49 ----

// ---- batch 48b (R-122 in part): the Medicine sheet's failure makes a sound ----
{ let page; const L = '48b (R-122): a dose that could not be recorded (the read never answers) asks for the error sound as well as saying so';
  try { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); page = await ctx.newPage(); page.on('pageerror', (e) => errs.push('48b: ' + String(e)));
    await page.clock.install({ time: new Date('2026-11-10T08:10:00+08:00') }); await page.goto(`http://localhost:${PORT}/?look=glass&page=planner&timer=0`); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700);
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await page.waitForTimeout(400);
    await page.evaluate(() => { window.__calls = []; window.__stateHang = true; });
    await C(page).locator('.sheet [data-act="given"]', { hasText: 'Given by Alex' }).first().click({ timeout: 3000 }); await page.waitForTimeout(300); await pin(page);
    const e0 = await page.evaluate(() => (window.__fhSounds ?? []).filter((x) => x.s === 'error').length);
    await page.clock.runFor(13_000); await page.waitForTimeout(400);
    const e1 = await page.evaluate(() => (window.__fhSounds ?? []).filter((x) => x.s === 'error').length), t = await toast(page);
    ok(L, e0 === 0 && e1 === 1 && /Nothing was recorded/.test(t), { before: e0, after: e1, toast: t });
  } catch (e) { ok(L, false, String(e?.message ?? e).split('\n')[0].slice(0, 140)); } finally { await page?.context().close(); } }
// ---- end batch 48b ----

// ---- batch 53 (R-022, R-014, N15): the PIN pad keeps its count through a reload, in one stored entry, with rests that lengthen to five minutes
//      at most; a pressed key shows nothing and only the dots typed so far are drawn; his pads' count is on the same ladder; a padlock on a
//      parent's own screen with its question; the open padlock and a close the panel made both end Settings' own minute; the wall's way out
//      uses the strict pad. Each line is its own block: a missing element prints one FAIL line and the next carries on
{ const KS = 'This one is for a parent.';
  const L = async (name, fn) => { try { await fn(); } catch (e) { ok(`batch 53: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 110)})`, false); } };
  const at = async (qs, time = '16:20', { w = 1920, h = 1080, own = false } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true });
    if (own) await ctx.addInitScript(() => { localStorage.setItem('fh-parent-device', '1'); });
    const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push('pad53: ' + String(e)));
    await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto(`http://localhost:${PORT}/?${qs}`); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
  const P = (page) => C(page).locator('fh-pin:not([data-pass])');
  const pads = (page) => P(page).count();
  const card = (page, fn, arg) => page.evaluate(fn, arg);
  const looks = async (page) => { await card(page, () => { document.querySelector('family-hub-card')._sheet = 'more'; }); const b = C(page).locator('.sheet[data-sheet="more"] [data-act="looks"]'); await b.waitFor(); await b.click(); await page.waitForTimeout(500); };
  const shut = async (page) => { await card(page, () => { const c = document.querySelector('family-hub-card'); c._pinAsk = null; c._sheet = ''; }); await page.waitForTimeout(300); };
  const wrong = async (page, n = 1) => { for (let i = 0; i < n; i++) { for (const d of '9999') await P(page).getByRole('button', { name: d, exact: true }).click({ timeout: 3000 }); await page.waitForTimeout(700); } };
  const padState = (page) => P(page).evaluate((p) => ({ wait: p._wait, note: p.shadowRoot.querySelector('.note')?.textContent.trim() ?? '', off: p.shadowRoot.querySelectorAll('.grid button[disabled]').length })).catch(() => null);
  const reload = async (page) => { await page.reload(); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); };
  const focused = (page) => card(page, () => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a?.getAttribute?.('data-act') ?? a?.tagName ?? ''; });

  // done 1: two wrong, a reload and one more: the pad rests (on main the count lived in memory, and a reload cleared it)
  await L('two wrong, a reload, one more', async () => { const page = await at('look=glass&page=planner&timer=0');
    await looks(page); await wrong(page, 2); await shut(page); await reload(page); await looks(page); await wrong(page, 1); const s = await padState(page);
    ok('batch 53: two wrong PINs, a reload and one more: the pad rests, its keys off, and says when it opens again', !!s && s.off >= 10 && s.wait > 0 && /^Too many tries\. Ask a parent to help\. It opens again in (1:00|0:5\d), at 4:2\d\s?pm\.$/.test(s.note), s);
    await page.context().close(); });

  // done 3: a pressed key looks as it does at rest, in the six looks (each look's own press rules answered)
  for (const look of ['glass', 'glass&dark=1', 'fridge', 'orbit', 'sports', 'obsidian']) await L(`a pressed key (${look})`, async () => { const page = await at(`look=${look}&page=planner&timer=0`);
    await looks(page); await page.waitForTimeout(600);
    const key = P(page).getByRole('button', { name: '5', exact: true }), b = await key.boundingBox();
    const st = () => key.evaluate((e) => { const c = getComputedStyle(e); return [c.opacity, c.transform, c.boxShadow, c.backgroundColor, c.filter, c.outlineStyle].join(' | '); });
    const rest = await st(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(250); const down = await st(); await page.mouse.up();
    ok(`batch 53: ${look}: a pressed key of the pad looks as it does at rest (no dimming, no shift, no glow)`, rest === down, { rest, down });
    await page.context().close(); });

  // done 3: no bloom inside the pad (a finger's touch on a key); a touch on the header before it does bloom, so the watch can see one
  await L('no bloom inside the pad', async () => { const page = await at('look=glass&page=planner&timer=0');
    await card(page, () => { window.__blooms = 0; new MutationObserver((m) => { for (const x of m) for (const n of x.addedNodes) if (n.nodeType === 1 && (n.matches('.spk-fx[data-kind="touch"]') || n.querySelector('.spk-fx[data-kind="touch"]'))) window.__blooms++; }).observe(document.querySelector('family-hub-card').shadowRoot, { childList: true, subtree: true }); });
    const cdp = await page.context().newCDPSession(page), touch = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.waitForTimeout(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(300); };
    const clk = await C(page).locator('header .clock').boundingBox(); await touch(clk.x + clk.width / 2, clk.y + clk.height / 2); const outside = await card(page, () => window.__blooms);
    await looks(page); await page.waitForTimeout(600); await page.clock.runFor(800);
    const k = await P(page).getByRole('button', { name: '5', exact: true }).boundingBox(); await touch(k.x + k.width / 2, k.y + k.height / 2);
    const inside = (await card(page, () => window.__blooms)) - outside, typed = await P(page).evaluate((p) => p._typed?.length ?? -1);
    ok('batch 53: a finger’s touch on a key of the pad draws no bloom (one on the header does)', outside >= 1 && inside === 0 && typed === 1, { outside, inside, typed });
    await page.context().close(); });

  // done 3: only the dots typed so far; the dot at the next frame (a guard: on main it already was); no animation starts inside the pad after a key
  await L('the dots', async () => { const page = await at('look=glass&page=planner&timer=0'); await looks(page); await page.waitForTimeout(800);
    const before = await P(page).evaluate((p) => ({ dots: p.shadowRoot.querySelectorAll('.dots span').length, label: p.shadowRoot.querySelector('.dots').getAttribute('aria-label') }));
    const next = await P(page).evaluate((p) => new Promise((res) => { [...p.shadowRoot.querySelectorAll('.grid button')].find((b) => b.getAttribute('aria-label') === '5').click(); requestAnimationFrame(() => res({ on: p.shadowRoot.querySelectorAll('.dots span.on').length, all: p.shadowRoot.querySelectorAll('.dots span').length, label: p.shadowRoot.querySelector('.dots').getAttribute('aria-label') })); }));
    ok('batch 53: before a key the pad draws no dot and says "No digits entered"; after one key, one dot and "1 digit entered" (only the dots typed so far)', before.dots === 0 && before.label === 'No digits entered' && next.all === 1 && next.label === '1 digit entered', { before, next });
    ok('batch 53: the dot is drawn at the frame after its key (guard)', next.on === 1, next);
    await page.waitForTimeout(800); const k = await P(page).getByRole('button', { name: '6', exact: true }).boundingBox();
    await page.mouse.click(k.x + k.width / 2, k.y + k.height / 2);
    const anims = await P(page).evaluate((p) => p.shadowRoot.getAnimations().filter((a) => a.playState === 'running').map((a) => a.animationName || a.transitionProperty || a.constructor.name));
    ok('batch 53: after a key no animation starts inside the pad (no fade on the dot, no press on the key)', anims.length === 0, anims);
    await page.context().close(); });

  // done 4: three wrong PINs on pads opened from the youngest's cog, a reload, a tap on the cog: no pad; Medicine's strict pad then takes the
  //         right PIN at once, and that clears his count (the cog opens a pad again)
  await L('his count through a reload', async () => { const page = await at('look=glass&page=kid&kid=2', '08:10'); const cog = () => C(page).locator('header [data-act="looks"]');
    for (let i = 0; i < 3; i++) { await page.clock.runFor(4000); await cog().click(); await page.waitForTimeout(300); await wrong(page); }
    await reload(page); await page.clock.runFor(4000); await card(page, () => { if (window.__fhSaid) window.__fhSaid.length = 0; }); await cog().click(); await page.waitForTimeout(400);
    const n = await pads(page), said = await card(page, (ks) => (window.__fhSaid ?? []).filter((l) => l.text === ks && l.path !== 'repeat').length, KS);
    await card(page, async () => { window.__calls = []; const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await page.waitForTimeout(400);
    await C(page).locator('.sheet [data-act="given"]', { hasText: 'Given by Alex' }).first().click(); await page.waitForTimeout(300);
    const st = await padState(page); await pin(page); const c = await calls(page, 'set_value|set_datetime|fh_med_record');
    await shut(page); await page.clock.runFor(4000); await cog().click(); await page.waitForTimeout(400); const after = await pads(page);
    ok('batch 53: three wrong PINs on his pads, a reload, a tap on his cog: no pad, his line said; Medicine’s strict pad then takes the right PIN at once, and his cog opens a pad again', n === 0 && said === 1 && !!st && !st.wait && c.length >= 1 && after === 1, { n, said, st, calls: c.length, after });
    await page.context().close(); });

  // done 5: the rests lengthen, 1, 2, then 5 minutes, and never more (four rests on one pad, each waited out)
  await L('the ladder', async () => { const page = await at('look=glass&page=planner&timer=0'); await looks(page); const rests = [], kept = [];
    for (let i = 0; i < 4; i++) { await wrong(page, 3); const s = await padState(page); rests.push(s?.wait ?? -1);
      kept.push(await card(page, () => { try { const r = JSON.parse(localStorage.getItem('fh-pin-rest')); return r ? Math.round((r.shared.until - Date.now()) / 1000) : null; } catch { return 'unreadable'; } }));
      await page.clock.runFor(Math.max(0, s?.wait ?? 0) * 1000 + 1500); await page.waitForTimeout(300); }
    const near = (x, n) => typeof x === 'number' && x <= n && x >= n - 3;
    ok('batch 53: the rests lengthen, 1 minute, then 2, then 5, and never more than five minutes (kept in this browser’s storage)', near(rests[0], 60) && near(rests[1], 120) && near(rests[2], 300) && near(rests[3], 300) && kept.every((x, i) => near(x, [60, 120, 300, 300][i])), { rests, kept });
    await page.context().close(); });

  // (the review) with this browser's storage full (every write refused: Doodle keeps unsent drawings there) the count still works, in memory
  await L('storage full', async () => { const page = await at('look=glass&page=planner&timer=0');
    await card(page, () => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'fh-pin-rest') throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
    await looks(page); await wrong(page, 3); const s = await padState(page); await page.clock.runFor(2200); await page.waitForTimeout(300); const later = await padState(page);
    ok('batch 53: with the storage full, three wrong PINs still rest the pad, and it stays resting a second later', !!s && s.wait >= 57 && !!later && later.wait >= 55 && later.off >= 10, { s, later });
    await page.context().close(); });
  // (the review) a rest kept from before the clock stepped back never ends more than five minutes from now, and is brought in where it is kept
  await L('the clock steps back', async () => { const page = await at('look=glass&page=planner&timer=0');
    await card(page, () => { localStorage.setItem('fh-pin-rest', JSON.stringify({ day: '2026-11-10', shared: { misses: 0, until: Date.now() + 3600_000, step: 3 }, kid: { misses: 0, until: 0, step: 0 } })); });
    await looks(page); const s = await padState(page), kept = await card(page, () => Math.round((JSON.parse(localStorage.getItem('fh-pin-rest')).shared.until - Date.now()) / 1000));
    ok('batch 53: a rest kept as ending an hour from now (the clock stepped back) shows five minutes at most, and the kept end is brought in', !!s && s.wait > 0 && s.wait <= 300 && kept <= 300, { s, kept });
    await page.context().close(); });

  // done 6: a right PIN clears the count: after a rest, the right PIN, a reload and three wrong, the rest is one minute again
  await L('a right PIN clears the count', async () => { const page = await at('look=glass&page=planner&timer=0'); await looks(page); await wrong(page, 3); const first = (await padState(page))?.wait;
    await page.clock.runFor(61_500); await page.waitForTimeout(300); await pin(page); const gone = await card(page, () => localStorage.getItem('fh-pin-rest'));
    await shut(page); await reload(page); await looks(page); await wrong(page, 3); const again = (await padState(page))?.wait;
    ok('batch 53: a right PIN clears the count: after a rest, the right PIN, a reload and three wrong, the rest is one minute again (guard: on main every rest is a minute)', first >= 57 && again >= 57 && again <= 60 && gone === null, { first, again, gone });
    await page.context().close(); });

  // done 7: with the pad resting in this browser, a screen marked a parent's own still records a dose (a guard: the mark passed on main too)
  await L('a parent’s own screen while the pad rests', async () => { const page = await at('look=glass&page=planner&timer=0'); await looks(page); await wrong(page, 3); const resting = ((await padState(page))?.wait ?? 0) > 0;
    await shut(page); await card(page, () => localStorage.setItem('fh-parent-device', '1')); await reload(page);
    await card(page, async () => { window.__calls = []; const c = document.querySelector('family-hub-card'); c._sheet = 'meds'; await c.updateComplete; }); await page.waitForTimeout(400);
    await C(page).locator('.sheet [data-act="given"]').first().click(); await page.waitForTimeout(600); const c = await calls(page, 'fh_med_'), n = await pads(page);
    ok('batch 53: with the pad resting, a screen marked a parent’s own still records a dose at once (guard)', resting && n === 0 && c.length >= 2, { resting, pads: n, calls: c.length });
    await page.context().close(); });

  // R-014: the padlock on a parent's own screen, its question, Escape, a tap outside, "Ask for the PIN again"
  await L('the padlock on a parent’s own screen', async () => { const page = await at('look=glass&page=planner&timer=0&unlock=5', '16:20', { own: true });
    const pl = C(page).getByRole('button', { name: 'No PIN on this screen. Tap to change.', exact: true });
    const n = await pl.count(), win = await C(page).locator('header [data-act="lock"]').count();
    ok('batch 53: with the mark set the header shows a padlock named exactly "No PIN on this screen. Tap to change." (the window’s padlock never shows there)', n === 1 && win === 0, { n, win });
    await pl.click(); await page.waitForTimeout(600);
    const q = await card(page, () => { const r = document.querySelector('family-hub-card').shadowRoot, s = r.querySelector('.scrim > .sheet'); let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
      return { mark: localStorage.getItem('fh-parent-device'), role: s?.getAttribute('role'), name: s?.getAttribute('aria-label') ?? '', text: (s?.innerText ?? '').replace(/\s+/g, ' '), btns: [...(s?.querySelectorAll('[data-act^="own-"]') ?? [])].map((b) => b.innerText.trim()), focusIn: !!s && !!a && (s === a || s.contains(a)) }; });
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
    const tabIn = await card(page, () => { const s = document.querySelector('family-hub-card').shadowRoot.querySelector('.scrim > .sheet'); let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return !!s && !!a && s.contains(a); });
    ok('batch 53: one tap on it leaves the mark set and opens a named dialog (focus inside, Tab stays inside) saying it will ask for the PIN again and naming "Settings, Screen", with "Ask for the PIN again" and "Leave it"', q.mark === '1' && q.role === 'dialog' && !!q.name && q.text.includes('This screen will ask for the PIN again. You can turn this back on in Settings, Screen.') && JSON.stringify(q.btns) === '["Ask for the PIN again","Leave it"]' && q.focusIn && tabIn, { ...q, tabIn });
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    const esc = { mark: await card(page, () => localStorage.getItem('fh-parent-device')), sheet: await card(page, () => document.querySelector('family-hub-card')._sheet), focus: await focused(page) };
    await pl.click(); await page.waitForTimeout(600); const box = await C(page).locator('.scrim > .sheet').boundingBox();
    await page.mouse.click(Math.max(8, box.x - 60), box.y + box.height / 2); await page.waitForTimeout(500);
    const out = { mark: await card(page, () => localStorage.getItem('fh-parent-device')), sheet: await card(page, () => document.querySelector('family-hub-card')._sheet) };
    ok('batch 53: Escape leaves the mark set and gives focus back to the padlock; a tap outside leaves it set too', esc.mark === '1' && esc.sheet === '' && esc.focus === 'own-pin' && out.mark === '1' && out.sheet === '', { esc, out });
    await pl.click(); await page.waitForTimeout(600); await C(page).locator('.sheet [data-act="own-off"]').click(); await page.waitForTimeout(500);
    const off = { mark: await card(page, () => localStorage.getItem('fh-parent-device')), n: await pl.count(), toast: await toast(page) };
    ok('batch 53: "Ask for the PIN again" takes the mark off and the padlock goes', off.mark === null && off.n === 0, off);
    await page.context().close(); });
  // (the review) a window opened by a PIN, then the mark set: the window's padlock gives way to the mark's
  await L('the mark set inside a window', async () => { const page = await at('look=glass&page=planner&timer=0&unlock=5');
    await looks(page); await pin(page); await shut(page); const win = await C(page).locator('header [data-act="lock"]').count();
    await card(page, async () => { localStorage.setItem('fh-parent-device', '1'); const c = document.querySelector('family-hub-card'); c.requestUpdate(); await c.updateComplete; }); await page.waitForTimeout(300);
    const now = { win: await C(page).locator('header [data-act="lock"]').count(), own: await C(page).locator('header [data-act="own-pin"]').count() };
    ok('batch 53: with a window open and then the mark set, the header shows the mark’s padlock only, never both', win === 1 && now.win === 0 && now.own === 1, { win, ...now });
    await page.context().close(); });

  // N15: the open padlock ends Settings' own minute; a close the panel made starts none
  const settingsByCog = async (page) => { await card(page, () => { document.querySelector('family-hub-card')._sheet = 'more'; }); await page.waitForTimeout(500); await C(page).locator('.sheet[data-sheet="more"] [data-act="settings"]').click(); await page.waitForTimeout(600); }; // (question 35) Settings' door is its row on More
  const settingsUp = (page) => page.waitForFunction(() => document.querySelector('family-hub-card')._sheet === 'settings', null, { timeout: 8000 }).then(() => true, () => false);
  await L('the open padlock ends Settings’ minute', async () => { const page = await at('look=glass&page=planner&timer=0&unlock=5');
    await settingsByCog(page); const asked = await pads(page); await pin(page); const up = await settingsUp(page); await page.waitForTimeout(400);
    await C(page).locator('fh-settings').getByRole('button', { name: 'Close settings' }).click(); await page.waitForTimeout(500);
    await C(page).locator('header [data-act="lock"]').click(); await page.waitForTimeout(400);
    await settingsByCog(page); const again = await pads(page);
    ok('batch 53: PIN, Settings, close, tap the open padlock, tap the cog: one visible pad', asked === 1 && up && again === 1, { asked, up, again });
    await page.context().close(); });
  await L('a close the panel made', async () => { const page = await at('look=glass&page=planner&timer=0&home=30');
    await settingsByCog(page); await pin(page); const up = await settingsUp(page); await page.waitForTimeout(400);
    await card(page, () => { document.querySelector('family-hub-card')._lastTouch = Date.now() - 10 * 60_000; }); await page.clock.runFor(3000); await page.waitForTimeout(600);
    const home = await card(page, () => document.querySelector('family-hub-card')._sheet);
    await card(page, () => { document.querySelector('family-hub-card')._lastTouch = Date.now(); }); /* a parent comes back: a touch */
    await settingsByCog(page); const n = await pads(page);
    ok('batch 53: Settings left to go home (the panel closes it), then the cog: one visible pad', up && home === '' && n === 1, { up, home, n });
    await page.context().close(); });

  // R-014's door half: the wall's hidden way out (the clock held five seconds) shows the strict pad inside the window
  await L('the wall’s way out', async () => { const page = await at('look=glass&page=planner&timer=0&unlock=5');
    await looks(page); await pin(page); await shut(page);
    const open = /^Unlocked for parents/.test(await C(page).locator('header [data-act="lock"]').getAttribute('aria-label').catch(() => '') ?? '');
    await card(page, () => localStorage.setItem('fh-wall', 'true'));
    const clk = await C(page).locator('header .clock').boundingBox(); await page.mouse.move(clk.x + clk.width / 2, clk.y + clk.height / 2); await page.mouse.down(); await page.clock.runFor(5300); await page.mouse.up(); await page.waitForTimeout(500);
    const n = await pads(page), strict = await P(page).evaluate((p) => p.strict).catch(() => null), sheet = await card(page, () => document.querySelector('family-hub-card')._sheet);
    ok('batch 53: inside the window the wall’s hidden way out shows the strict pad, not the wall sheet', open && n === 1 && strict === true && sheet !== 'wall', { open, pads: n, strict, sheet });
    await card(page, () => localStorage.removeItem('fh-wall'));
    await page.context().close(); });
}
// ---- end batch 53 ----
// ---- batch W1 (R-015): a PIN typed on a child's page answers its one question and opens no window ----
{ const L = async (name, f) => { try { await f(); } catch (e) { ok(`W1: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 110)})`, false); } };
  const pads = (page) => page.locator('fh-pin:not([data-pass])').count();
  const padlock = (page) => C(page).locator('header [data-act="lock"]').count();
  const sheet = (page) => page.evaluate(() => document.querySelector('family-hub-card')._sheet);
  const spends = (page) => page.evaluate(() => (window.__calls ?? []).filter((c) => /fh_spend|fh_add_points[^\n]*"points":-/.test(c)).length);
  await L('a reward on the middle child’s page', async () => { const page = await open('look=glass&page=kid&kid=1&unlock=5');
    const r = await page.evaluate(() => { const c = document.querySelector('family-hub-card'), h = c.hass, k = c._config.kids[1], id = Object.keys(h.states).find((x) => new RegExp(k.name.toLowerCase() + '.*points$').test(x) && !/life|total/.test(x)); c.hass = { ...h, states: { ...h.states, [id]: { ...h.states[id], state: '400' } } }; window.__calls = []; return true; });
    await page.waitForTimeout(500); await page.locator('fh-kid').getByText(/^Rewards · /).first().click(); await page.waitForTimeout(500); const rows = page.locator('fh-kid button.rw'), nRows = await rows.count(); let hit = -1; const seenRows = []; for (let i = 0; i < nRows && hit < 0; i++) { const t = (await rows.nth(i).innerText()).replace(/\s+/g, ' '); seenRows.push(t.slice(0, 40)); const cost = Math.max(0, ...[...t.matchAll(/\d+/g)].map((m) => Number(m[0])).filter((v) => v <= 400)); if (cost >= 60) hit = i; }
    if (hit >= 0) { await rows.nth(hit).click(); await page.waitForTimeout(400); const yes = page.locator('fh-kid .rw.ask').getByRole('button', { name: 'Yes' }); if (await yes.count()) { await yes.click(); await page.waitForTimeout(400); } }
    const asked = await pads(page); if (asked) await pin(page); await page.waitForTimeout(900); const n = await spends(page), lock = await padlock(page);
    ok('W1: on the middle child’s page a reward that needs a parent is spent with the PIN: spent once', r && hit >= 0 && asked === 1 && n === 1, { hit, asked, n, rows: seenRows.slice(0, 4) });
    ok('W1: after that PIN the header holds no open padlock (no five-minute window)', hit >= 0 && asked === 1 && lock === 0, { lock });
    await page.waitForTimeout(800); await C(page).locator('header [data-act="looks"]').click(); await page.waitForTimeout(450); const cog = await pads(page), was = await sheet(page);
    ok('W1: a tap on his cog then shows the pad, and his settings stay shut', asked === 1 && cog === 1 && was !== 'kidprefs', { cog, was });
    if (cog) await pin(page); await page.waitForTimeout(500); const open2 = await sheet(page), lock2 = await padlock(page);
    ok('W1: the PIN at his cog opens his settings, and still no window', cog === 1 && open2 === 'kidprefs' && lock2 === 0, { open2, lock2 }); await page.context().close(); });
  await L('a window opened at the planner', async () => { const page = await open('look=glass&page=planner&timer=0&unlock=5');
    await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'more'; }); const b = C(page).locator('.sheet[data-sheet="more"] [data-act="looks"]'); await b.waitFor(); await b.click(); await page.waitForTimeout(400); await pin(page); await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = ''; }); await page.waitForTimeout(300);
    const open1 = await padlock(page); await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._page = 'kid'; c._kid = 1; }); await page.waitForTimeout(900);
    await C(page).locator('header [data-act="looks"]').click(); await page.waitForTimeout(450);
    ok('W1: inside a window a parent opened at the planner, his cog still opens at once, and the window stays (guard)', open1 === 1 && await pads(page) === 0 && await sheet(page) === 'kidprefs' && await padlock(page) === 1, { open1, pads: await pads(page), sheet: await sheet(page) }); await page.context().close(); });
}
// ---- end batch W1 ----

// ---- batch W5 (R-004, R-008): a recorded dose can be put right at the wall, behind the PIN ----
{ const line = async (name, f) => { try { await f(); } catch (e) { ok(`W5: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 120)})`, false); } };
  const DT = 'input_datetime.fh_med_riley_am', BY = 'input_text.fh_med_riley_am_by';
  const pads = (page) => page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('fh-pin')].filter((p) => !p.hasAttribute('data-pass')).length);
  const helper = (page) => page.evaluate(([dt, by]) => { const S = document.querySelector('family-hub-card').hass.states; return { ts: S[dt].attributes.timestamp, by: S[by].state, was: window.__med0[dt] }; }, [DT, BY]);
  const row = (page) => C(page).evaluate((c) => { const card = c.shadowRoot.querySelector('.sheet .med2 .card'); return { state: card.querySelector('.mstate')?.textContent.replace(/\s+/g, ' ').trim() ?? '', change: card.querySelectorAll('[data-act="med-change"]').length, fix: card.querySelectorAll('.medfix').length, given: card.querySelectorAll('[data-act="given"]').length, last: card.querySelector('[data-medprev]')?.textContent.replace(/\s+/g, ' ').trim() ?? '' }; });
  const record = async (page) => { await C(page).locator('.sheet .med2 .card').first().locator('[data-act="given"]').first().click(); await page.waitForTimeout(400); await pin(page); await page.waitForTimeout(400); };
  const change = async (page) => { await C(page).locator('.sheet [data-act="med-change"]').first().click(); await page.waitForTimeout(400); };
  const said = (page) => C(page).evaluate((c) => c.shadowRoot.querySelector('.toast')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
  await line('the row before and after a record', async () => { const page = await open('look=glass&page=planner&timer=0&sheet=meds', '07:00');
    const r0 = await row(page); await record(page); const r1 = await row(page);
    ok('W5: until today’s is recorded the row says when the last one was (yesterday’s line); once recorded it carries one small "Change"', /last recorded Mon 7:00 am by Sam/.test(r0.last) && r0.change === 0 && r1.change === 1 && r1.last === '' && /^\S\s7:00 am/.test(r1.state), { r0, r1 });
    await page.context().close(); });
  await line('Not given after all', async () => { const page = await open('look=glass&page=planner&timer=0&sheet=meds', '07:00');
    await record(page); const h1 = await helper(page); await page.clock.runFor(15_000); await page.waitForTimeout(200);
    await change(page); const asked = await pads(page), before = await row(page); await pin(page); const open1 = await row(page);
    await C(page).locator('.sheet [data-act="fix-not"]').click(); await page.waitForTimeout(600); const h2 = await helper(page), r2 = await row(page);
    ok('W5: "Change" asks for the PIN 15 seconds after the PIN that recorded it, and shows nothing before it', asked === 1 && before.fix === 0 && open1.fix === 1, { asked, before, open1 });
    ok('W5: record a dose, wait 15 seconds, PIN, "Not given after all": the row is back to "Not yet" with its buttons, and the helpers say what they said before', h1.ts > h1.was && h2.ts === h2.was && h2.by === 'Sam' && r2.state === 'Not yet' && r2.given >= 1 && r2.change === 0 && /taken back/.test(await said(page)), { h1, h2, r2, said: await said(page) });
    await C(page).locator('.toast button').click(); await page.waitForTimeout(600); const h3 = await helper(page), r3 = await row(page);
    ok('W5 (the review): the take-back’s own Undo puts the record back as it stood: the same time, the same name', h3.ts === h1.ts && h3.by === h1.by && /^\S\s7:00 am · Alex/.test(r3.state) && r3.change === 1, { h1, h3, r3 });
    await page.context().close(); });
  await line('Not given after all, recorded on another screen', async () => { const page = await open('look=glass&page=planner&timer=0&sheet=meds', '07:00');
    await record(page); await page.evaluate(() => { document.querySelector('family-hub-card')._medWas.clear(); window.__calls = []; });
    await change(page); await pin(page); await C(page).locator('.sheet [data-act="fix-not"]').click(); await page.waitForTimeout(600); const h = await helper(page);
    ok('W5: a record this screen did not make is put back from Home Assistant’s history as today began', h.ts === h.was && h.by === 'Sam' && (await calls(page, '^ws\\.history ')).length === 1, { h, hist: await calls(page, '^ws\\.history ') });
    await page.context().close();
    const bare = await open('look=glass&page=planner&timer=0&sheet=meds&medhist=none', '07:00');
    await record(bare); await bare.evaluate(() => { document.querySelector('family-hub-card')._medWas.clear(); }); await change(bare); await pin(bare); await C(bare).locator('.sheet [data-act="fix-not"]').click(); await bare.waitForTimeout(600);
    const hb = await helper(bare), mid = new Date('2026-11-10T00:00:00+08:00').getTime() / 1000;
    ok('W5: with no history to ask, the helper goes back to "never set" and the row to "Not yet"', hb.ts === mid && hb.by === 'unknown' && (await row(bare)).state === 'Not yet', { hb, mid, row: await row(bare) });
    await bare.context().close(); });
  await line('Given earlier', async () => { const page = await open('look=glass&page=planner&timer=0&sheet=meds', '07:00');
    await record(page); const h1 = await helper(page); await change(page); await pin(page);
    const dis0 = await C(page).locator('.sheet [data-act="fix-earlier"]').isDisabled(); await C(page).locator('.sheet [data-act="fix-30"]').click(); await page.waitForTimeout(200);
    const shown = (await C(page).locator('.sheet [data-fixat]').innerText()).replace(/\s+/g, ' ').trim(); await C(page).locator('.sheet [data-act="fix-earlier"]').click(); await page.waitForTimeout(600); const h2 = await helper(page), r = await row(page);
    ok('W5: "Given earlier" by 30 minutes writes a time 1,800 seconds before the record, keeps who gave it, and the row reads the new time', dis0 && shown === '6:30 am' && h2.ts === h1.ts - 1800 && h2.by === h1.by && /^\S\s6:30 am/.test(r.state) && r.fix === 0 && r.change === 1, { dis0, shown, h1, h2, r });
    await page.context().close(); });
  await line('never before today began', async () => { const page = await open('look=glass&page=planner&timer=0&sheet=meds', '05:40');
    await record(page); await change(page); await pin(page); for (let n = 0; n < 14; n++) { const b = C(page).locator('.sheet [data-act="fix-30"]'); if (await b.isDisabled()) break; await b.click(); await page.waitForTimeout(60); }
    const shown = (await C(page).locator('.sheet [data-fixat]').innerText()).replace(/\s+/g, ' ').trim(); await C(page).locator('.sheet [data-act="fix-earlier"]').click(); await page.waitForTimeout(600); const h = await helper(page), r = await row(page);
    ok('W5: the stepper stops just after midnight, so a changed record is still today’s', shown === '12:01 am' && h.ts > new Date('2026-11-10T00:00:00+08:00').getTime() / 1000 && /^\S\s12:01 am/.test(r.state), { shown, h, r });
    await page.context().close(); });
  await line('changed on another screen', async () => { const page = await open('look=glass&page=planner&timer=0&sheet=meds', '07:00');
    await record(page); const h1 = await helper(page); await change(page); await pin(page);
    await page.evaluate(([dt, ts]) => { window.__behind(dt, 'x', { timestamp: ts - 900 }); window.__calls = []; }, [DT, h1.ts]);
    await C(page).locator('.sheet [data-act="fix-not"]').click(); await page.waitForTimeout(600);
    ok('W5: a record another screen has changed since is left alone, and the panel says so', (await calls(page, 'set_datetime|set_value')).length === 0 && /changed on another screen/.test(await said(page)) && (await row(page)).fix === 0, { calls: await calls(page, 'set_datetime|set_value'), said: await said(page) });
    await page.context().close(); });
  await line('left, or the sheet closed', async () => { const page = await open('look=glass&page=planner&timer=0&sheet=meds', '07:00');
    await record(page); const h1 = await helper(page); await change(page); await pin(page); await C(page).locator('.sheet [data-act="fix-leave"]').click(); await page.waitForTimeout(200); const left = await row(page);
    await change(page); await pin(page); await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._sheet = ''; }); await page.waitForTimeout(300); await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'meds'; }); await page.waitForTimeout(300);
    const back = await row(page), h2 = await helper(page);
    ok('W5: "Leave it", or closing the sheet, changes nothing, and "Change" asks again (guard)', left.fix === 0 && left.change === 1 && back.fix === 0 && back.change === 1 && h2.ts === h1.ts, { left, back });
    await page.context().close(); });
  // ---- the break-it review ----
  const everGiven = (page) => page.evaluate(([dt, by]) => { window.__seen = []; const c = document.querySelector('family-hub-card'); window.__watch = setInterval(() => { const S = c.hass.states, t = new Date(S[dt].attributes.timestamp * 1000), b = S[by].state; window.__seen.push(`${t.getHours()}:${t.getMinutes()}|${b}`); }, 5); }, [DT, BY]);
  await line('back to never set', async () => { const page = await open('look=glass&page=planner&timer=0&sheet=meds&meds=new&medhist=none', '07:00');
    await record(page); await page.clock.runFor(11_000); await change(page); await pin(page); await page.evaluate(() => { window.__byFail = 2; window.__calls = []; });
    await C(page).locator('.sheet [data-act="fix-not"]').click(); await page.waitForTimeout(700); const r1 = await row(page), h1 = await helper(page), c1 = await calls(page, 'set_datetime');
    ok('W5 (the review): back to “never set” the name goes first: when it will not go (twice), the time is never written, the row still reads given as recorded, and the correction stays open', c1.length === 0 && /^\S\s7:00 am · Alex/.test(r1.state) && h1.by === 'Alex' && r1.fix === 1 && /did not say whether it changed/.test(await said(page)), { c1, r1, h1, said: await said(page) });
    await page.evaluate(() => { window.__byFail = 1; }); await C(page).locator('.sheet [data-act="fix-not"]').click(); await page.waitForTimeout(700); const r2 = await row(page), h2 = await helper(page);
    ok('W5 (the review): a name that fails once is sent again, and the row is back to “Not yet” with nobody’s name', r2.state === 'Not yet' && h2.by === 'unknown' && r2.fix === 0, { r2, h2 });
    await page.context().close(); });
  await line('closes after a minute', async () => { const page = await open('look=glass&page=planner&timer=0&sheet=meds', '07:00');
    await record(page); await page.clock.runFor(11_000); await change(page); await pin(page); const open1 = (await row(page)).fix; await page.clock.runFor(40_000); await C(page).locator('.sheet [data-act="fix-5"]').click(); await page.clock.runFor(40_000); await page.waitForTimeout(200); const kept = (await row(page)).fix;
    await page.clock.runFor(25_000); await page.waitForTimeout(200); const gone = await row(page); await change(page); const asks = await pads(page);
    ok('W5 (the review): an open correction closes a minute after its last touch (a touch at 40 seconds keeps it), and “Change” then asks for the PIN again', open1 === 1 && kept === 1 && gone.fix === 0 && gone.change === 1 && asks === 1, { open1, kept, gone, asks });
    await page.context().close(); });
  await line('tied to its record', async () => { const page = await open('look=glass&page=planner&timer=0&sheet=meds', '07:00');
    await record(page); await page.clock.runFor(11_000); await change(page); await pin(page); const open1 = (await row(page)).fix;
    await page.evaluate(async ([dt, by]) => { const h = document.querySelector('family-hub-card').hass; await h.callService('input_datetime', 'set_datetime', { entity_id: dt, timestamp: window.__med0[dt] }); await h.callService('input_text', 'set_value', { entity_id: by, value: 'Sam' }); document.querySelector('family-hub-card').requestUpdate(); /* the stand-in changes its states in place; Home Assistant hands over new ones, which redraws */ }, [DT, BY]); await page.waitForTimeout(300); const away = await row(page);
    await page.clock.runFor(32_000); /* past the 30 seconds one PIN covers on this sheet, and inside the correction's minute */ await record(page); const again = await row(page);
    ok('W5 (the review): a record taken back under an open correction closes it, and the next record of that dose shows “Change”, not an open correction', open1 === 1 && away.fix === 0 && away.state === 'Not yet' && again.fix === 0 && again.change === 1, { open1, away, again });
    await page.context().close(); });
}
// ---- end batch W5 ----
console.log('errors:', errs.length ? errs.join('\n') : 'none');
console.log(fails.length ? `\n${fails.length} FAILED` : `\nall ${pass} passed`);
await browser.close(); srv.close(); process.exit(fails.length || errs.length ? 1 : 0);
