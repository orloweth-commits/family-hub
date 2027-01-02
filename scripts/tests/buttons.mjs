// Buttons checks (0.32.1): the header's and the dock's buttons are drawings with a hue each; hues come in four families across the
// places; Medicine, Looks and House info stay plain; a press moves one button once, a page that opens moves its place once, and
// only Music keeps moving, and only while music plays; nothing moves in calm mode; sizes and the header's height are unchanged.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4826] node scripts/tests/buttons.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4826);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, time = '16:20', { w = 1920, h = 1080 } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const read = (page) => page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, z = Number(getComputedStyle(r.querySelector('.fh')).zoom) || 1;
  const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const one = (b) => { const s = b.querySelector('svg.pic2'), cs = s ? getComputedStyle(s) : null, q = b.getBoundingClientRect(), sq = s?.getBoundingClientRect();
    return { id: b.dataset.nav ?? b.dataset.act, ic: s?.dataset.ic ?? '', bg: cs?.backgroundColor ?? '', line: cs?.color ?? '', radius: cs?.borderRadius ?? '', contrast: cs && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) ? Math.round(ratio(cs.backgroundColor, cs.color) * 10) / 10 : 0,
      w: Math.round(q.width / z), h: Math.round(q.height / z), tile: sq ? Math.round(sq.width / z) : 0, moving: (s ? s.getAnimations({ subtree: true }) : []).filter((a) => a.animationName && a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity).length, loops: (s ? s.getAnimations({ subtree: true }) : []).filter((a) => a.animationName && a.playState === 'running' && a.effect?.getComputedTiming().iterations === Infinity).length, just: b.hasAttribute('data-just'), arrive: b.hasAttribute('data-arrive'), label: b.textContent.trim() }; };
  const dock = r.querySelector('nav.dock').getBoundingClientRect();
  return { dock: [...r.querySelectorAll('nav.dock .item:not(.kidbtn)')].map(one), head: [...r.querySelectorAll('.right > .hb')].map(one), headH: Math.round(r.querySelector('header').getBoundingClientRect().height / z), dockIn: dock.left >= 0 && dock.right <= innerWidth,
    labels: [...new Set([...r.querySelectorAll('nav.dock .item:not(.kidbtn)')].map((b) => { const t = [...b.childNodes].filter((n) => n.nodeType === 3 && n.nodeValue.trim()).pop() ?? b.querySelector('.lb')?.firstChild; const g = document.createRange(); g.selectNodeContents(t); return Math.round(g.getBoundingClientRect().bottom); }).filter((y) => y > 0))] }; });
const by = (list, id) => list.find((x) => x.id === id);
const C = (page) => page.locator('family-hub-card');

// 1. drawings and hues, in every look
for (const look of ['glass', 'fridge', 'orbit', 'sports']) { const page = await open(`look=${look}&page=planner`, '07:10'); const b = await read(page);
  ok(`${look}: every dock button is a drawing of its own`, b.dock.length === 8 && new Set(b.dock.map((x) => x.ic)).size === 8 && b.dock.map((x) => x.ic).join(',') === 'morning,groceries,notes,doodle,music,weather,home,dinner' /* 0.38.52: Notes after Groceries */, b.dock.map((x) => x.ic));
  // (since 0.38.26 a school morning has no Ask, since 0.38.30 to the window's end: More alone; Ask's drawing is read at 4:20 pm below)
  ok(`${look}: More in the header is a drawing (a tray of tiles since 4e); on a school morning Ask stands down`, b.head.map((x) => x.id).join(',') === 'more' && b.head[0].ic === 'more', b.head.map((x) => `${x.id} ${x.ic}`));
  { const mp = await open(`look=${look}&page=planner&sheet=more`, '07:10'); ok(`${look}: More's buttons are drawings of their own`, (await mp.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('.sheet[data-sheet="more"] .morebtn svg.pic2')].map((x) => x.dataset.ic))).join(',') === 'looks,medicine,info,lock,night,settings'); /* (batch 74: Lock the screen; 0.39.24: Settings) */ await mp.context().close(); }
  ok(`${look}: every button is still 44 px or more, and the header is no taller`, [...b.dock, ...b.head].filter((x) => x.w > 0).every((x) => x.w >= 44 && x.h >= 44) && b.head.every((x) => x.h <= 52), [...b.dock, ...b.head].map((x) => `${x.id} ${x.w}x${x.h}`));
  ok(`${look}: the dock is inside the screen and its labels rest on one line`, b.dockIn && b.labels.length === 1, b.labels);
  ok(`${look}: nothing moves at rest`, [...b.dock, ...b.head].every((x) => x.moving === 0), [...b.dock, ...b.head].filter((x) => x.moving).map((x) => x.id));
  await page.context().close(); }
{ const page = await open('look=glass&page=settingsless', '07:10'); await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'none'; await c.updateComplete; }); await page.waitForTimeout(300); const b = await read(page), d = (id) => by(b.dock, id);
  // since 0.33.1 the drawings are filled illustrations that carry their own colour (no tile behind them), and several show something true about the house
  const art = (pg, t = '16:20', vp) => open(pg, t, vp).then(async (p2) => { /* the page's entrance must be over before the frame is measured (backlog 33): finish it, do not wait and hope */ await p2.evaluate(() => { const walk = (r) => { r.getAnimations?.().forEach((a) => { try { a.finish(); } catch { /* endless */ } }); r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); }); }; walk(document); }); const r = await p2.evaluate(() => { const root = document.querySelector('family-hub-card').shadowRoot, out = {}; for (const b of root.querySelectorAll('nav.dock .item:not(.kidbtn)')) { const s = b.querySelector('svg.pic2'); out[b.dataset.nav] = { text: [...s.querySelectorAll('text')].map((x) => x.textContent.trim()).join(' '), fills: new Set([...s.querySelectorAll('[fill]')].map((x) => x.getAttribute('fill')).filter((f) => f && f !== 'none')).size, html: s.innerHTML.length, tile: getComputedStyle(s).backgroundColor, tab: Math.round(b.getBoundingClientRect().height) }; }
      const hw = root.querySelector('header .weather svg.pic2'); out.headWx = hw ? hw.innerHTML : ''; out.dockWx = root.querySelector('nav.dock .item[data-nav="cloud"] svg.pic2').innerHTML; const g = (sel) => root.querySelector(sel).getBoundingClientRect(); const h = g('header'), bd = g('.fh > .body'), dk = g('nav.dock');
      out.frame = { left: [h.left, bd.left, dk.left].map(Math.round), right: [h.right, bd.right, dk.right].map(Math.round), joinTop: Math.round(bd.top - h.bottom), joinBottom: Math.round(dk.top - bd.bottom) }; return out; }); await p2.context().close(); return r; });
  const a1 = await art('look=glass&page=planner');
  ok('Glass: every dock drawing is a filled illustration with no tile behind it', Object.entries(a1).filter(([k]) => !['headWx', 'dockWx', 'frame'].includes(k)).every(([, v]) => v.fills >= 3 && /rgba\(0, 0, 0, 0\)|transparent/.test(v.tile)), Object.fromEntries(Object.entries(a1).filter(([k]) => !['headWx', 'dockWx', 'frame'].includes(k)).map(([k, v]) => [k, v.fills])));
  ok('Planner shows today: the date and the weekday', /\b10\b/.test(a1.calendar.text) && /TUE/i.test(a1.calendar.text), a1.calendar.text);
  ok('Groceries shows how many things are on the list', /\b8\b/.test(a1.cart.text), a1.cart.text);
  // (since 0.38.26 All off is the first of Home's Scenes, not in the dock)
  { const hm = await open('look=glass&page=home'); const t = await hm.evaluate(() => { const b = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-home').shadowRoot.querySelector('.scenes > .scene:first-child'); return { act: b?.dataset.act, ic: b?.querySelector('svg.pic2')?.dataset.ic, text: b?.querySelector('svg.pic2')?.textContent.trim(), dock: [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('nav.dock .item')].map((x) => x.dataset.nav).filter((n) => /^lights/.test(n)) }; });
    ok('All off is the first of Home\'s Scenes, its drawing saying how many lights are on, and neither All on nor All off is in the dock', t.act === 'alloff' && t.ic === 'alloff' && /\d/.test(t.text) && t.dock.length === 0, t); await hm.context().close(); }
  const a2 = await art('look=glass&page=planner&wx=rain'), a3 = await (async () => { const p3 = await open('look=glass&page=planner'); await p3.evaluate(async () => { const c = document.querySelector('family-hub-card'), id = c._config.groceries; /* into the preview's own states (shared by reference), so its next hass of its own does not put the 8 back (backlog 39) */ c.hass.states[id] = { ...c.hass.states[id], state: '0' }; c.hass = { ...c.hass }; await c.updateComplete; }); await p3.waitForTimeout(300); /* the dock's drawing is redrawn a moment after the count: wait for it (beside another suite 300 ms was not enough) */ await p3.waitForFunction(() => ![...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('nav.dock .item[data-nav="cart"] svg.pic2 text')].some((x) => x.textContent.trim()), null, { timeout: 5000 }).catch(() => {}); await p3.evaluate(() => { const walk = (r) => { r.getAnimations?.().forEach((a) => { try { a.finish(); } catch { /* endless */ } }); r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); }); }; walk(document); }); const r = await p3.evaluate(() => { const s2 = document.querySelector('family-hub-card').shadowRoot.querySelector('nav.dock .item[data-nav="cart"] svg.pic2'); return { cart: { text: [...s2.querySelectorAll('text')].map((x) => x.textContent.trim()).join(' '), html: s2.innerHTML.length } }; }); await p3.context().close(); return r; })();
  ok('Weather is today’s sky: rain is drawn differently from sun', a2.dockWx !== a1.dockWx);
  // (since 0.38.25 the preview's rain carries a Bureau warning, which takes the header's weather chip: no sky drawn there then)
  ok('the header’s weather is the same drawing as the dock’s (with a warning in force, the warning takes its place)', a1.headWx === a1.dockWx && a2.headWx === '' && a1.dockWx !== a2.dockWx);
  ok('an empty grocery list is an empty basket with no count', a3.cart.text === '' && a3.cart.html !== a1.cart.html, a3.cart.text);
  ok('Glass, wide: the page you are on is a tab that stands taller than its neighbours', a1.calendar.tab > a1.cart.tab + 4, [a1.calendar.tab, a1.cart.tab]);
  ok('Glass, wide: header, page and dock share their left and right edges and meet with no gap (one frame)', new Set(a1.frame.left).size === 1 && new Set(a1.frame.right).size === 1 && Math.abs(a1.frame.joinTop) <= 1 && Math.abs(a1.frame.joinBottom) <= 1, a1.frame);
  for (const lk of ['fridge', 'orbit', 'sports']) { const o = await art(`look=${lk}&page=planner`); ok(`${lk}: keeps its own shell (the frame is Glass's)`, Math.abs(o.frame.joinTop) > 1 || new Set(o.frame.left).size > 1, o.frame); }
  const hp = await open('look=glass&page=planner', '07:10'), hb = await read(hp), h = (id) => by(hb.head, id);
  ok('on a school morning the header has More and no Ask (0.38.26)', hb.head.map((x) => x.id).join(',') === 'more');
  { const ap = await open('look=glass&page=planner'), ab = await read(ap); ok('by afternoon the header keeps Ask (a drawing) and More', ab.head.map((x) => x.id).join(',') === 'ask,more' && by(ab.head, 'ask').ic === 'ask'); await ap.context().close(); }
  await hp.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'more'; }); await hp.waitForTimeout(400);
  ok('Medicine is plain: no tile, no hue, the same colours as Looks beside it, and no moving part', await hp.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, m = getComputedStyle(r.querySelector('.morebtn[data-act="meds"] svg')), l = getComputedStyle(r.querySelector('.morebtn[data-act="looks"] svg')); return m.backgroundColor === l.backgroundColor && m.color === l.color && r.querySelectorAll('.morebtn[data-act="meds"] svg [class*="p-"]').length === 0; }));
  await page.context().close(); }

// 2. movement: one button, once
{ const page = await open('look=glass&page=planner&timer=0'); const card = C(page);
  // (a fixed 120 ms after the click failed beside another suite: wait up to a second for the movement the line is about, then read)
  const after = async (want) => { let r; for (let i = 0; i < 25; i++) { r = await read(page); if (want(r)) break; await page.waitForTimeout(40); } return r; };
  await card.locator('nav.dock .item[data-nav="cart"]').click(); let b = await after((r) => by(r.dock, 'cart').arrive);
  ok('a place that opens plays its arrival, and only it moves', by(b.dock, 'cart').arrive && !by(b.dock, 'cart').just && by(b.dock, 'cart').moving >= 1 && [...b.dock, ...b.head].filter((x) => x.moving).length === 1, by(b.dock, 'cart'));
  await page.clock.runFor(1000); await page.waitForTimeout(200); b = await read(page);
  ok('then it is still again', [...b.dock, ...b.head].every((x) => x.moving === 0 && !x.arrive && !x.just));
  await card.locator('nav.dock .item[data-nav="cart"]').click(); b = await after((r) => by(r.dock, 'cart').just);
  ok('a press on the page you are on answers the finger', by(b.dock, 'cart').just && by(b.dock, 'cart').moving >= 1);
  await card.locator('nav.dock .item[data-nav="calendar"]').click(); b = await after((r) => by(r.dock, 'calendar').just || by(r.dock, 'calendar').arrive);
  ok('a second button takes the movement from the first: never two at once', [...b.dock, ...b.head].filter((x) => x.just || x.arrive).map((x) => x.id).join() === 'calendar');
  await page.clock.runFor(1000); await card.locator('.right .hb[data-act="more"]').click(); b = await after((r) => by(r.head, 'more').just);
  ok('a header button answers the finger too', by(b.head, 'more').just);
  await page.context().close(); }
{ // Music sways only while music plays, and never in calm mode
  let page = await open('look=glass&page=planner'); let b = await read(page);
  ok('at rest with nothing playing in the house player… the preview has the lounge playing: Music is the only loop', [...b.dock, ...b.head].filter((x) => x.loops).map((x) => x.id).join() === (await page.evaluate(() => { const c = document.querySelector('family-hub-card'); return c.hass.states[c._config.music_player]?.state === 'playing' ? 'music' : ''; })), [...b.dock, ...b.head].filter((x) => x.loops).map((x) => x.id));
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'), id = c._config.music_player; c.hass = { ...c.hass, states: { ...c.hass.states, [id]: { ...c.hass.states[id], state: 'paused' } } }; }); await page.waitForTimeout(300); b = await read(page);
  ok('when the music stops, so does the sway', [...b.dock, ...b.head].every((x) => x.loops === 0 && x.moving === 0));
  await page.context().close();
  page = await open('look=glass&page=planner&calm=1'); await C(page).locator('nav.dock .item[data-nav="cart"]').click(); await page.waitForTimeout(150); b = await read(page);
  ok('calm mode: no loop, and a press travels nowhere', [...b.dock, ...b.head].every((x) => x.loops === 0) && await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot; return [...r.querySelectorAll('nav.dock svg.pic2, .right svg.pic2')].flatMap((s) => s.getAnimations({ subtree: true })).filter((a) => a.animationName && a.playState === 'running' && Number(a.effect.getComputedTiming().duration) > 1).map((a) => a.animationName + ' ' + a.effect.getComputedTiming().duration).join(); }) === '', await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot; return [...r.querySelectorAll('nav.dock svg.pic2, .right svg.pic2')].flatMap((s) => s.getAnimations({ subtree: true })).map((a) => `${a.animationName ?? a.transitionProperty} ${a.playState} ${a.effect.getComputedTiming().duration}`).join(); }));
  await page.context().close(); }
// 3. small screens: the dock still fits with the morning's place and long names
for (const look of ['glass', 'fridge', 'orbit']) for (const [w, h] of [[1180, 820], [1024, 768]]) { const page = await open(`look=${look}&page=morning&stress=1`, '07:10', { w, h }); const b = await read(page);
  ok(`${look} at ${w} x ${h}, long names, morning: the dock is inside the screen, labels on one line`, b.dockIn && b.labels.length === 1 && b.dock.every((x) => x.w >= 44), b.labels); await page.context().close(); }
// 4. batch 4e: the frame and the drawings
{ const q = (page, f) => page.evaluate(f);
  let page = await open('look=glass&page=planner');
  const g = await q(page, () => { const r = document.querySelector('family-hub-card').shadowRoot, z = Number(getComputedStyle(r.querySelector('.fh')).zoom) || 1, x = (s) => r.querySelector(s)?.getBoundingClientRect();
    const it = [...r.querySelectorAll('nav.dock > *')].map((e) => e.getBoundingClientRect()), gaps = it.slice(1).map((b, i) => Math.round((b.left - it[i].right) / z));
    return { wx: x('.right > .weather').left, cap: x('.capsule').left, ask: x('.right > [data-act=ask]').left, gaps, uv: !!r.querySelector('.weather .badge svg.pic2[data-ic=uv]'), timer: r.querySelectorAll('.capsule [data-kind=timer] svg.pic2').length,
      body: getComputedStyle(r.querySelector('.fh > .body')).paddingLeft, pl: x('.planner').left - x('.fh > .body').left }; });
  ok('4e Glass: the weather stands beside the clock, before the chips and the buttons', g.wx < g.cap && g.cap < g.ask, g);
  ok('4e Glass: the dock has no long empty stretch (every gap under 40 px)', Math.max(...g.gaps) < 40, g.gaps);
  ok('4e Glass: the page\'s cards sit 8 px into the panel', g.body === '8px' && g.pl > 0, g.body);
  ok('4e: the UV badge carries a drawn sun', g.uv);
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, private: ['Gym'] }); }); await page.waitForTimeout(500);
  ok('4e: a private reminder\'s lock on the week is a drawing', await q(page, () => document.querySelector('family-hub-card').shadowRoot.querySelectorAll('.week .pchip svg.pic2[data-ic=lock], .week .ev.priv svg.pic2[data-ic=lock]').length > 0));
  await page.context().close();
  page = await open('look=glass&page=kid&kid=0');
  const k = await q(page, () => { const r = document.querySelector('family-hub-card').shadowRoot, d = r.querySelector('nav.dock').getBoundingClientRect(), f = r.querySelector('.fh').getBoundingClientRect(); return { w: d.width / f.width, left: d.left - f.left }; });
  ok('4e Glass: a child\'s dock is a tab under his card, not a full-width bar', k.w < 0.4 && k.left < 120, k); await page.context().close();
  page = await open('look=obsidian&page=planner');
  ok('4e Obsidian: More stays a line icon (no drawings in the parents\' look)', await q(page, () => !document.querySelector('family-hub-card').shadowRoot.querySelector('.right [data-act=more] svg.pic2'))); await page.context().close();
  page = await open('look=obsidian&page=morning&stress=1', '07:10');
  ok('4e Obsidian (132): with the morning\'s place and long names the dock stays inside the screen', await q(page, () => { const d = document.querySelector('family-hub-card').shadowRoot.querySelector('nav.dock').getBoundingClientRect(); return d.left >= 0 && d.right <= innerWidth; })); await page.context().close();
  page = await open('look=glass&page=planner', '16:20', { w: 1280, h: 800 });
  const sm = await q(page, () => { const r = document.querySelector('family-hub-card').shadowRoot; return { badge: r.querySelector('.dock [data-nav=cart] .p-badge text').getBoundingClientRect().height, dow: getComputedStyle(r.querySelector('.dock [data-nav=calendar] .p-dow')).opacity }; });
  ok('4e at 1280 x 800: the badge\'s count grows (about 12 px), the calendar\'s weekday gives way', sm.badge >= 11 && sm.dow === '0', sm); await page.context().close();
  page = await open('look=glass&page=planner');
  ok('4e at 1920: the calendar keeps its weekday', await q(page, () => getComputedStyle(document.querySelector('family-hub-card').shadowRoot.querySelector('.dock [data-nav=calendar] .p-dow')).opacity === '1')); await page.context().close(); }
ok('the bundle carries its version', /0\.3\d\.\d/.test(fs.readFileSync(path.join(ROOT, 'dist', 'family-hub.js'), 'utf8')));
console.log('errors:', errs.length ? errs.join('\n') : 'none');
// (0.38.54) Notes in the dock is a button like its neighbours: its own tint, and its drawing answers a press and an arrival
{ for (const look of ['glass', 'fridge', 'orbit', 'sports']) { const page = await open(`look=${look}&page=planner`);
    const tint = await page.evaluate(() => getComputedStyle(document.querySelector('family-hub-card').shadowRoot.querySelector('nav.dock [data-nav="note"]')).getPropertyValue('--bt').trim());
    await page.locator('family-hub-card nav.dock [data-nav="note"]').click(); await page.waitForTimeout(120);
    const moving = await page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('nav.dock [data-nav="note"] [class^="p-"]')].filter((e) => e.getAnimations().length).map((e) => e.getAttribute('class')).sort().join(','));
    ok(`0.38.54 ${look}: Notes has its own tint and its pin and tick move when it opens`, tint === '#fff1b8' && moving === 'p-pin,p-tick', [tint, moving]);
    await page.context().close(); } }

// (batch 61, R-098) a double tap does one thing: for about 350 ms after a sheet opens or closes, and 700 ms after a page change the panel
// made itself, a touch that goes down there is taken and dropped (judged by its touch-down), with the soft bloom and no sound. Touches
// are sent through the browser's own touch input, on the page's own clock, paused.
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(name, false, String(e).slice(0, 160)); } };
  const S = (page) => page.evaluate(() => document.querySelector('family-hub-card')._sheet);
  const box = (page, fn) => page.evaluate(`(() => { const r = document.querySelector('family-hub-card').shadowRoot, n = (${fn})(r); if (!n) return null; const b = n.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
  // the touch blooms drawn since the last look, each as its number of pieces as it was drawn (a soft bloom has fewer): written down by an
  // observer on the card's shadow root, so a bloom already over (about half a second, on the real clock) is still counted
  const watchFx = (page) => page.evaluate(() => { const w = window, seen = new WeakSet(); w.__fx = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { const all = n instanceof Element ? [n, ...n.querySelectorAll('.spk-fx')] : []; for (const e of all) if (!seen.has(e) && e.matches?.('.spk-fx[data-kind="touch"]')) { seen.add(e); w.__fx.push(e.children.length); } } }).observe(document.querySelector('family-hub-card').shadowRoot, { childList: true, subtree: true }); });
  const blooms = (page) => page.evaluate(() => window.__fx.splice(0));
  const heard = (page) => page.evaluate(() => (window.__fhSounds ?? []).length);
  // as lib/click.mjs's settle (not imported: that file starts its own browser and server): finite animations finished, at most 2 s
  const settle = (p) => p.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 2000))]));
  // each page settles (its entrances finished, the press's scale off) before the clock is paused and anything is measured; `ready` waits for a part
  const rig = async (qs, ready) => { const page = await open(qs); if (ready) await page.waitForFunction(ready, null, { timeout: 15000 }); await settle(page);
    await page.evaluate(() => document.querySelector('family-hub-card').style.setProperty('--press', '0')); await watchFx(page); const cdp = await page.context().newCDPSession(page); /* far enough ahead that a slow round trip never lands past it */ await page.clock.pauseAt(await page.evaluate(() => Date.now() + 3000));
    const down = (p) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 1 }] });
    const up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const tap = async (p) => { await down(p); await up(); await page.evaluate(() => document.querySelector('family-hub-card').updateComplete); };
    return { page, down, up, tap, run: (ms) => page.clock.runFor(ms) }; };
  const MORE = (r) => r.querySelector('.right [data-act="more"]');
  await step('61: two taps 220 ms apart on More leave the More sheet open', async () => { const { page, tap, run } = await rig('look=glass&page=planner'); const p = await box(page, MORE);
    await tap(p); const one = await S(page); const b0 = await blooms(page), s0 = await heard(page); await run(220); await tap(p); await run(50); const b1 = await blooms(page), s1 = await heard(page);
    ok('61: two taps 220 ms apart on More leave the More sheet open', one === 'more' && (await S(page)) === 'more', [one, await S(page)]);
    ok('61: the dropped tap draws one soft bloom (fewer pieces than the first tap\'s) and asks for no sound', b0.length === 1 && b1.length === 1 && b1[0] < b0[0] && s1 === s0, { blooms: [b0, b1], sounds: [s0, s1] });
    await run(400); await tap({ x: 30, y: 540 });
    ok('61 (a guard): once the sheet has settled, a tap beside it is heard again and closes it', (await S(page)) === '', await S(page)); await page.context().close(); });
  await step('61: two taps on Settings\' X leave no sheet open, not Ask', async () => { const { page, tap, run } = await rig('look=glass&page=planner&sheet=settings', () => { /* the X has come to rest: the same box for 1.2 s */ const x = document.querySelector('family-hub-card')?.shadowRoot.querySelector('fh-settings')?.shadowRoot?.querySelector('.xbtn'); if (!x) return false; const r = JSON.stringify(x.getBoundingClientRect()), t = performance.now(), w = window; if (r !== w.__xr) { w.__xr = r; w.__xt = t; return false; } return t - w.__xt > 1200; /* (0.39.17: a slow machine draws a frame every quarter second or slower, so 200 ms could fall between two of them) */ }); await run(500);
    const xb = await page.locator('family-hub-card fh-settings .xbtn').boundingBox(), p = { x: xb.x + xb.width / 2, y: xb.y + xb.height / 2 }; /* (the browser's own box: Settings is zoomed on its own) */ await tap(p); await run(220); await tap(p); await run(50);
    ok('61: two taps 220 ms apart on Settings\' X leave no sheet open, not Ask', (await S(page)) === '', await S(page)); await page.context().close(); });
  await step('61: two taps on an event leave its sheet open', async () => { const { page, tap, run } = await rig('look=glass&page=planner');
    const p = await box(page, (r) => [...r.querySelectorAll('.week .ev.tap:not(.priv)')].find((e) => { const b = e.getBoundingClientRect(); return b.width > 40 && b.height > 20 && b.top > 150 && b.bottom < 900; }));
    await tap(p); await run(220); await tap(p); await run(50);
    ok('61: two taps 220 ms apart on an event leave its sheet open', (await S(page)) === 'event', await S(page)); await page.context().close(); });
  await step('61: a slow hand', async () => { const { page, down, up, run } = await rig('look=glass&page=planner'); const p = await box(page, MORE);
    await down(p); const b0 = await blooms(page); await run(300); await up(); await page.evaluate(() => document.querySelector('family-hub-card').updateComplete); await run(250); await down(p); await run(300); await up(); await run(50);
    const b1 = await blooms(page);
    ok('61: a slow hand (two presses of 300 ms, the second down 250 ms after the first lifts) leaves More open and draws one soft bloom', (await S(page)) === 'more' && b0.length === 1 && b1.length === 1 && b1[0] < b0[0], { sheet: await S(page), blooms: [b0, b1] }); await page.context().close(); });
  await step('61: a page the panel changed by itself', async () => { for (const [wait, want] of [[300, 'home'], [800, 'groceries']]) { const { page, tap, run } = await rig('look=glass&page=groceries&home=30');
      /* the preview's music is paused first, so home is the planner after 30 s */ await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); for (const [id, x] of Object.entries(c.hass.states)) if (id.startsWith('media_player.') && x.state === 'playing') c.hass.states[id] = { ...x, state: 'paused' }; c.hass = { ...c.hass }; await c.updateComplete; });
      await run(27_000); for (let i = 0; i < 250 && (await page.evaluate(() => document.querySelector('family-hub-card')._page)) === 'groceries'; i++) await run(100);
      const went = await page.evaluate(() => document.querySelector('family-hub-card')._page); await run(wait); await blooms(page); await tap(await box(page, (r) => r.querySelector('nav.dock [data-nav="cart"]'))); const fx = await blooms(page); await run(50);
      const now = await page.evaluate(() => document.querySelector('family-hub-card')._page);
      ok(`61${wait > 700 ? ' (a guard)' : ''}: after the panel goes home by itself, a tap on Groceries ${wait} ms later ${wait > 700 ? 'is heard' : 'is dropped'}`, went !== 'groceries' && now === (want === 'home' ? went : want) && fx.length === 1 && (want !== 'home' || fx[0] < 3), [went, now, fx]); await page.context().close(); } });
  await step('61: the pad keeps its own guard', async () => { const { page, tap, run } = await rig('look=glass&page=planner'); await tap(await box(page, MORE)); await run(500);
    const p = await box(page, (r) => r.querySelector('.sheet[data-sheet="more"] [data-act="looks"], .sheet[data-sheet="more"] .morebtn')); await tap(p); await run(220); await tap(p); await run(50);
    const r = await page.evaluate(() => { const c = document.querySelector('family-hub-card'), pad = c.shadowRoot.querySelector('fh-pin'); return { sheet: c._sheet, pad: !!c._pinAsk && !!pad, typed: pad?._typed ?? null }; });
    ok('61 (a guard): two taps 220 ms apart on More\'s Looks (it closes More and asks for the PIN) leave the pad open with nothing typed', r.sheet === '' && r.pad && r.typed === '', r); await page.context().close(); });
  await step('61: a mouse', async () => { const { page, run } = await rig('look=glass&page=planner'); const p = await box(page, MORE); await page.mouse.click(p.x, p.y); await page.evaluate(() => document.querySelector('family-hub-card').updateComplete); const one = await S(page); await run(220); await page.mouse.click(p.x, p.y); await run(50);
    ok('61 (a guard): a mouse is never held back: a second click 220 ms later is heard (More opens, then closes)', one === 'more' && (await S(page)) === '', [one, await S(page)]); await page.context().close(); });
}

// ---- batch 58 (R-110): a quiet button, a box to type in and a switch that is off each have an edge, read from the pixels ----
{ const { png, cr, strip } = await import(new URL('./lib/measure.mjs', import.meta.url));
  const BTN = '.pill, .round, .quick, .scene', BOX = '.field, .sin', OFF = '.toggle, .sw';
  /** Each control on the page: the strongest line in the first 5 px inside its top and its foot, and its fill, against the card 12 px outside it. */
  const edges = async (page, sel) => { const els = await page.evaluate((sel) => { const out = [], seen = {}; const walk = (r) => { for (const e of r.querySelectorAll('*')) { if (e.shadowRoot) walk(e.shadowRoot);
      if (!e.matches(sel) || e.matches('.primary, .lead, .sm, .seg *, [aria-pressed="true"], [aria-current], .ghost, [disabled]')) continue; const b = e.getBoundingClientRect(), cs = getComputedStyle(e); if (b.width < 30 || b.height < 26 || b.top < 14 || b.bottom > innerHeight - 14 || cs.visibility !== 'visible') continue;
      if (e.matches('.sw') && !(b.width < 80 && !e.querySelector('.toggle'))) continue;
      const x = b.x + b.width / 2, y = b.y + b.height / 2; let h = document.elementFromPoint(x, y); while (h?.shadowRoot) { const k = h.shadowRoot.elementFromPoint(x, y); if (!k || k === h) break; h = k; } if (!h || !(h === e || e.contains(h) || h.contains(e))) continue;
      const w = e.closest('[aria-checked]'), on = w ? w.getAttribute('aria-checked') === 'true' : null, key = `${r.host?.localName} ${e.className} ${on}`; if ((seen[key] = (seen[key] ?? 0) + 1) > 2) continue;
      out.push({ n: `${(e.getAttribute('aria-label') || e.textContent || e.className).trim().replace(/\s+/g, ' ').slice(0, 18)}`, on, knob: Math.round(new DOMMatrix(getComputedStyle(e, '::after').transform).e || 0), x, t: b.top, b: b.bottom }); } }; walk(document.querySelector('family-hub-card').shadowRoot); return out; }, sel);
    const P = png(await page.screenshot()), at = (x, y) => strip(P, Math.round(x) - 5, Math.round(y), Math.round(x) + 6, Math.round(y) + 1);
    const side = (x, y, d) => { const o = at(x, y - 12 * d); return { line: Math.max(...[0, 1, 2, 3, 4].map((k) => cr(at(x, y + k * d), o))), own: Math.max(...[0, 1, 2, 3].map((k) => cr(at(x, y + k * d), at(x, y + 6 * d)))) }; };
    return els.map((e) => { const a = side(e.x, e.t, 1), z = side(e.x, e.b - 1, -1); return { ...e, r: Math.max(a.line, z.line), lo: Math.min(a.line, z.line), own: Math.max(a.own, z.own) }; }); };
  const say = (l) => l.map((e) => `${e.n} ${e.r.toFixed(2)}`).join(', ');
  const PG = ['planner', 'home', 'groceries', 'notes', 'music&mview=list'];
  for (const [nm, q] of [['Glass light', ['theme=sea', 'theme=sunset', 'theme=reef', 'theme=bush'].map((t) => `look=glass&${t}`)], ['Fridge door', ['look=fridge']], ['Home Ground', ['look=sports']]]) {
    const btn = [], box = [], off = [], on = [];
    for (const [i, base] of q.entries()) { const tag = (l) => l.map((e) => ({ ...e, n: `${q.length > 1 ? base.split('=').pop() + ' ' : ''}${e.n}` }));
      for (const pg of i ? PG.slice(0, 2) : PG) { const p = await open(`${base}&calm=1&page=${pg}`); btn.push(...tag(await edges(p, BTN))); if (pg === 'groceries') box.push(...tag(await edges(p, BOX))); if (pg === 'home') { const s = await edges(p, OFF); off.push(...tag(s.filter((e) => e.on === false))); on.push(...tag(s.filter((e) => e.on === true))); } await p.context().close(); }
      for (const sh of ['sheet=add', 'sheet=settings&pane=screen']) { const p = await open(`${base}&calm=1&page=planner&${sh}`); box.push(...tag(await edges(p, BOX))); await p.context().close(); } }
    const b1 = btn.filter((e) => e.r < 1.15), b2 = box.filter((e) => e.r < 3), b3 = off.filter((e) => e.lo < 3);
    ok(`58 ${nm}: each quiet button's edge or fill differs from its card by 1.15 to 1; a box to type in and a switch that is off by 3 to 1; an off switch's knob rests elsewhere than an on one's`, btn.length >= 12 && box.length >= 4 && off.length >= 1 && on.length >= 1 && !b1.length && !b2.length && !b3.length && Math.min(...on.map((e) => e.knob)) - Math.max(...off.map((e) => e.knob)) >= 18,
      { buttons: btn.length, boxes: box.length, off: off.length, faint: say([...b1, ...b2, ...b3]) || 'none', least: [btn, box, off].map((l) => Math.min(...l.map((e) => e.r)).toFixed(2)) }); }
  const lined = []; let n = 0; for (const q of ['theme=sea&dark=1', 'theme=sunset&dark=1', 'theme=reef&dark=1', 'theme=bush&dark=1', 'theme=space']) for (const pg of PG.slice(0, 2)) { const p = await open(`look=glass&${q}&calm=1&page=${pg}`); const l = (await edges(p, '.quick, .scene, .pill')); n += l.length; lined.push(...l.filter((e) => e.own > 1.08).map((e) => ({ ...e, n: `${q} ${e.n}`, r: e.own }))); await p.context().close(); }
  ok('58 (a guard): in Glass dark and in Space the same buttons are drawn as they were: a fill, and no line round it', n >= 20 && !lined.length, say(lined) || n); }
// ---- end batch 58 ----

console.log(fails.length ? `\n${fails.length} FAILED` : `\nall ${pass} passed`);
await browser.close(); srv.close(); process.exit(fails.length || errs.length ? 1 : 0);
