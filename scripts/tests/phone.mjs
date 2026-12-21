// Phone check at 390x844: confirms the phone arrangement is on, nothing scrolls sideways or sits off the right edge.
// LOOK=glass|fridge|orbit|sports picks the look (default glass); PAGES= a comma-separated list of page queries.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const PORT = Number(process.env.PORT || 4783); // PORT= moves the test server when another run holds the usual port
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'Australia/Perth', locale: 'en-AU' });
const errs = [];
for (const pg of (process.env.PAGES || 'planner,kid&kid=1,kid&kid=2,groceries,music,music&mtab=search&find=Bluey,home,doodle,planner&sheet=themes,planner&view=month').split(',')) {
  const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(pg + ': ' + String(e)));
  await page.clock.setFixedTime(new Date('2026-11-10T16:20:00+08:00'));
  await page.goto(`http://localhost:${PORT}/?look=${process.env.LOOK || 'glass'}&page=${pg}`); await page.waitForFunction('window.__ready === true').catch(() => {}); await page.waitForTimeout(1500);
  const r = await page.evaluate(() => { const c = document.querySelector('family-hub-card'), fh = c.shadowRoot.querySelector('.fh'); let wide = 0; const walk = (root) => root.querySelectorAll('*').forEach((e) => { const b = e.getBoundingClientRect(); if (b.width > 1 && b.right > innerWidth + 3 && !e.closest('.week,.dock,.tabs,.brushes') ) wide++; if (e.shadowRoot) walk(e.shadowRoot); }); walk(c.shadowRoot);
    return { phone: c.hasAttribute('data-phone'), z: getComputedStyle(fh).zoom, pageH: document.documentElement.scrollHeight, sideways: document.documentElement.scrollWidth > innerWidth + 2, offRight: wide, view: c._view }; });
  console.log(pg.padEnd(30), JSON.stringify(r));
  await page.screenshot({ path: path.join(PREV, 'shots', `ph-${pg.replace(/[^a-z0-9]+/gi, '_')}.png`), fullPage: false });
  await page.close();
}
// (phone review, 30 Nov 2026) the phone's own fixes, checked in every look: the header in three rows at most with a timer and the next event, the
// dock solid enough that the page does not show through, a sheet over the dock, the open Settings section whole in its strip, a month's "+N" inside
// its cell, and a Music tab before the player on the List view
let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (look, pg) => { const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(`${look} ${pg}: ${e}`)); await page.clock.setFixedTime(new Date('2026-11-10T16:20:00+08:00'));
  await page.goto(`http://localhost:${PORT}/?look=${look === 'glass-dark' ? 'glass&dark=1' : look}&page=${pg}&unlock=1`); await page.waitForFunction('window.__ready === true').catch(() => {}); await page.waitForTimeout(1200); return page; };
for (const look of (process.env.REVIEW_LOOKS || 'glass,glass-dark,fridge,orbit,sports,obsidian').split(',')) {
  let page = await open(look, 'groceries');
  const hd = await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, h = r.querySelector('header'), caps = [...r.querySelectorAll('.capsule > .cap')].filter((c) => !c.hidden), mids = caps.map((c) => { const b = c.getBoundingClientRect(); return b.top + b.height / 2; }), tops = { size: mids.length && Math.max(...mids) - Math.min(...mids) < 14 ? 1 : 2 }; // (Fridge tilts its chips: a few px apart is one row)
    const d = r.querySelector('nav.dock'), bg = getComputedStyle(d).backgroundColor, a = /rgba\([^)]*,\s*([\d.]+)\)|\/\s*([\d.]+)\)/.exec(bg);
    return { h: Math.round(h.getBoundingClientRect().height), chips: caps.length, chipRows: tops.size, wide: h.scrollWidth - h.clientWidth, alpha: a ? Number(a[1] ?? a[2]) : 1, bgi: getComputedStyle(d).backgroundImage !== 'none' }; });
  ok(`${look}: with the timer and the next event the header is three rows at most`, hd.h <= 200 && hd.chips === 2 && hd.chipRows === 1, hd);
  ok(`${look}: the dock is solid enough that the page does not show through`, hd.alpha >= 0.85 || hd.bgi, hd);
  await page.close();
  page = await open(look, 'planner&sheet=meds');
  const sh = await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, s = r.querySelector('.scrim .sheet'), d = r.querySelector('nav.dock'); return { bottom: Math.round(s.getBoundingClientRect().bottom), h: innerHeight, dock: getComputedStyle(d).visibility }; });
  ok(`${look}: a sheet runs to the foot of the screen and the dock gives way under it`, sh.bottom >= sh.h - 40 && sh.dock === 'hidden', sh);
  await page.close();
  page = await open(look, 'planner&sheet=settings&pane=info'); await page.waitForTimeout(500);
  const st = await page.evaluate(() => { const set = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot, n = set.querySelector('.snav').getBoundingClientRect(), b = set.querySelector('.snav button[aria-current="page"]').getBoundingClientRect(); return { l: Math.round(b.left - n.left), r: Math.round(n.right - b.right) }; });
  ok(`${look}: the open Settings section stands whole in the strip, near its middle`, st.l >= 0 && st.r >= 0 && Math.abs(st.l - st.r) < 40, st);
  await page.close();
  page = await open(look, 'planner&view=month');
  const mo = await page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('.cell .mmore')].map((m) => { const c = m.closest('.cell').getBoundingClientRect(), b = m.getBoundingClientRect(); return b.left >= c.left - 0.5 && b.right <= c.right + 0.5 && b.top >= c.top - 0.5; }));
  ok(`${look}: every day's "+N" sits inside its cell`, mo.length > 0 && mo.every(Boolean), `${mo.filter(Boolean).length} of ${mo.length}`);
  await page.close();
  page = await open(look, 'music&mview=list&mtab=radio');
  const mu = await page.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music'), r = m.shadowRoot ?? m, p = r.querySelector('.panel'), s = r.querySelector('.stage'); return { panel: Math.round(p.getBoundingClientRect().top), stage: s ? Math.round(s.getBoundingClientRect().top) : null }; });
  ok(`${look}: on the List view a tab comes before the player`, mu.stage === null || mu.panel < mu.stage, mu);
  await page.close();
}
// (phone review 2, 30 Nov 2026) an iPhone in Home Assistant's app draws edge to edge: with the preview's &notch=1 (a 59 px status bar, a 34 px
// home indicator) nothing sits under either; the dock fits across with no sideways scroll and every label whole; More holds the other places
for (const look of (process.env.REVIEW_LOOKS || 'glass,glass-dark,fridge,orbit,sports,obsidian').split(',')) {
  const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(`${look} notch: ${e}`)); await page.clock.setFixedTime(new Date('2026-11-10T16:20:00+08:00'));
  await page.goto(`http://localhost:${PORT}/?look=${look === 'glass-dark' ? 'glass&dark=1' : look}&page=planner&house=1&notch=1`); await page.waitForFunction('window.__ready === true').catch(() => {}); await page.waitForTimeout(1200);
  const n = await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, clock = r.querySelector('header .clock').getBoundingClientRect(), d = r.querySelector('nav.dock'), db = { bottom: Math.max(...[...d.querySelectorAll(':scope > .item')].map((i) => i.getBoundingClientRect().bottom)) }; // (an edge-to-edge dock runs under the indicator; its places must not)
    const labels = [...d.querySelectorAll(':scope > .item .lb')].map((l) => ({ t: l.textContent.trim(), cut: l.scrollHeight > l.clientHeight + 1 || l.scrollWidth > l.clientWidth + 1 }));
    return { clockTop: Math.round(clock.top), dockBottom: Math.round(db.bottom), h: innerHeight, sideways: d.scrollWidth - d.clientWidth, places: labels.map((l) => l.t), cut: labels.filter((l) => l.cut).map((l) => l.t), strip: Math.round(r.querySelector('.notchbg')?.getBoundingClientRect().height ?? -1) }; });
  ok(`${look}: the clock sits below the status bar`, n.clockTop >= 59, n);
  ok(`${look}: the dock sits above the home indicator, fits across and cuts no label`, n.dockBottom <= n.h - 34 + 1 && n.sideways <= 1 && !n.cut.length && n.places.at(-1) === 'More', n);
  ok(`${look}: a strip stands under the status bar for the page to scroll beneath`, n.strip === 59, n);
  await page.evaluate(() => { document.querySelector('family-hub-card').shadowRoot.querySelector('nav.dock [data-nav="more"]').click(); }); await page.waitForTimeout(500);
  const m = await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot; return { places: [...r.querySelectorAll('.placegrid .placebtn')].map((b) => b.textContent.trim()), headMore: getComputedStyle(r.querySelector('.right [data-act="more"]')).display }; });
  ok(`${look}: More holds Doodle, Music, Weather, Home and Dinner, and the header has no More of its own`, ['Doodle', 'Music', 'Weather', 'Home', 'Dinner'].every((x) => m.places.includes(x)) && m.headMore === 'none', m);
  await page.close();
}
// (batch 18, R-105) a phone, and a screen marked a parent's own, never go home by themselves; an open Medicine sheet still closes at 30 seconds
{ const at = async (qs, { w = 390, h = 844, own = false } = {}) => {
    const c2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 600, hasTouch: true, timezoneId: 'Australia/Perth', locale: 'en-AU' });
    const p = await c2.newPage(); p.on('pageerror', (e) => errs.push('going home: ' + String(e)));
    if (own) await p.addInitScript(() => { localStorage.setItem('fh-parent-device', '1'); localStorage.removeItem('fh-wall'); });
    await p.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') });
    await p.goto(`http://localhost:${PORT}/?${qs}`); await p.waitForFunction('window.__ready === true'); await p.waitForTimeout(400); return p; };
  const C = (p, f) => p.evaluate(`(${f})(document.querySelector('family-hub-card'))`);
  const playing = (p, id) => p.evaluate((id) => { const c = document.querySelector('family-hub-card'); c._config = { ...c._config, music_home: ['media_player.kitchen'] };
    for (const [k, x] of Object.entries(c.hass.states)) if (k.startsWith('media_player.')) x.state = k === id ? 'playing' : 'paused'; if (id) c.hass.states[id].attributes = { ...c.hass.states[id].attributes, source: '' }; c.hass = { ...c.hass }; }, id);
  const walk = async (p, ms) => { await p.clock.runFor(ms); await p.waitForTimeout(400); };
  { const p = await at('home=30'); await playing(p, ''); await C(p, (c) => { c._view = 'month'; c._lastTouch = Date.now(); }); await walk(p, 40_000);
    ok('batch 18: on a phone, 40 seconds untouched on the Month view stays on Month', await C(p, (c) => c._page + '/' + c._view) === 'planner/month', await C(p, (c) => c._page + '/' + c._view)); await p.context().close(); }
  { const p = await at('home=30'); await playing(p, 'media_player.kitchen'); await C(p, (c) => { c._lastTouch = Date.now(); }); await walk(p, 40_000);
    ok('batch 18: on a phone, with the kitchen playing, 40 seconds untouched on the planner stays on the planner', await C(p, (c) => c._page) === 'planner', await C(p, (c) => c._page)); await p.context().close(); }
  { const r = [];
    for (const o of [{}, { w: 1920, h: 1080, own: true }]) { const p = await at('home=30&page=weather', o); await C(p, (c) => { c._sheet = 'meds'; c._lastTouch = Date.now(); }); await walk(p, 36_000);
      r.push(await C(p, (c) => c._page + '/' + (c._sheet || '-'))); await p.context().close(); }
    ok('batch 18: an open Medicine sheet is closed at 36 seconds, on a phone and on a parent’s own screen, and the page stays', r.every((x) => x === 'weather/-'), r); } }

// ---- batch 53 (R-014): a phone marked a parent's own shows its small padlock in the header; with the bell beside it (asks=reward,job,chat),
//      and again under an iPhone's notch, in the six looks, the header does not scroll sideways and no header control is clipped or covered
{ const rows = [];
  for (const look of ['glass', 'glass-dark', 'fridge', 'orbit', 'sports', 'obsidian']) for (const notch of [false, true]) {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'Australia/Perth', locale: 'en-AU' });
    await c.addInitScript(() => { localStorage.setItem('fh-parent-device', '1'); });
    const page = await c.newPage(); page.on('pageerror', (e) => errs.push(`53 ${look}: ${e}`)); await page.clock.setFixedTime(new Date('2026-11-10T16:20:00+08:00'));
    await page.goto(`http://localhost:${PORT}/?look=${look === 'glass-dark' ? 'glass&dark=1' : look}&page=planner&asks=reward,job,chat${notch ? '&notch=1' : ''}`); await page.waitForFunction('window.__ready === true').catch(() => {}); await page.waitForTimeout(1200);
    const r = await page.evaluate(() => { const root = document.querySelector('family-hub-card').shadowRoot, h = root.querySelector('header'), hb = h.getBoundingClientRect();
      const ctl = [...h.querySelectorAll('button')].filter((b) => b.offsetParent && !b.hidden && getComputedStyle(b).visibility !== 'hidden');
      const bad = ctl.filter((b) => { const x = b.getBoundingClientRect(), mid = { x: x.left + x.width / 2, y: x.top + x.height / 2 }, at = root.elementFromPoint(mid.x, mid.y);
        return x.left < hb.left - 1 || x.right > hb.right + 1 || x.right > innerWidth + 1 || x.left < -1 || !(at === b || b.contains(at)); }).map((b) => b.getAttribute('data-act') || b.getAttribute('aria-label'));
      const own = h.querySelector('[data-act="own-pin"]');
      return { own: own?.getAttribute('aria-label') ?? '', sideways: document.documentElement.scrollWidth > innerWidth + 1 || (['auto', 'scroll'].includes(getComputedStyle(h).overflowX) && h.scrollWidth > h.clientWidth + 1), bell: !!h.querySelector('[data-act="bell"]'), bad }; });
    rows.push({ look, notch, ...r }); await c.close(); }
  ok('batch 53: with the mark set, the bell beside it and an iPhone’s notch or not, in six looks: the padlock is in the header, nothing scrolls sideways and no header control is clipped or covered', rows.every((r) => r.own === 'No PIN on this screen. Tap to change.' && r.bell && !r.sideways && !r.bad.length), rows.filter((r) => r.own !== 'No PIN on this screen. Tap to change.' || !r.bell || r.sideways || r.bad.length));
}
// ---- end batch 53 ----
// ---- batch 57 (part of R-108): the wall's bigger timer digits never reach a phone. At 390 x 844 on a school morning (the leaving clock,
//      the timer and a medicine that is due) the timer's digits and both chips' boxes measure as on 0.38.119 (17 px; 103 x 44 and 105 x 44 in Glass)
{ const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'Australia/Perth', locale: 'en-AU' });
  const page = await c.newPage(); page.on('pageerror', (e) => errs.push(`57: ${e}`)); await page.clock.setFixedTime(new Date('2026-11-10T07:10:00+08:00'));
  await page.goto(`http://localhost:${PORT}/?look=glass&page=groceries`); await page.waitForFunction('window.__ready === true').catch(() => {}); await page.waitForTimeout(1200);
  const r = await page.evaluate(() => { const root = document.querySelector('family-hub-card').shadowRoot, box = (k) => { const e = root.querySelector(`header .cap[data-kind="${k}"]`); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; };
    const d = root.querySelector('header .cap[data-kind="timer"] b'); return { digits: d ? getComputedStyle(d).fontSize : '', timer: box('timer'), med: box('med') }; });
  const near = (a, b) => !!a && Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1;
  ok('batch 57 (a guard: true on main): on a phone the timer chip\'s digits and both chips\' boxes are as on main', r.digits === '17px' && near(r.timer, [103, 44]) && near(r.med, [105, 44]), r); await c.close(); }
// ---- end batch 57 ----

console.log(`${pass} passed, ${fails.length} failed`);
console.log('errors:', errs.length ? errs.join('\n') : 'none');
await browser.close(); srv.close();
