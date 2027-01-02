// Phase 4 ("calmer shell") checks: the header says two things at most beside the clock and the weather (the most urgent thing, and
// what is next) and keeps Ask and More; Looks, Medicine, House info, Night and who-is-home are in the More sheet; a child's page has
// his face and Home in the dock; places and house actions stand apart; the planner at rest enlarges today and fades the other days.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4828] node scripts/tests/phase4.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4828);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, time = '16:20', { w = 1920, h = 1080 } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const C = (page) => page.locator('family-hub-card');
const head = (page) => page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, z = Number(getComputedStyle(r.querySelector('.fh')).zoom) || 1;
  return { right: [...r.querySelectorAll('header .right > *')].map((e) => e.dataset.act ?? [...e.classList].find((c) => ['weather', 'presence'].includes(c)) ?? e.localName), chips: [...r.querySelectorAll('header .capsule > *')].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0).map((e) => e.dataset.kind),
    h: Math.round(Math.max(...[...r.querySelectorAll('header .right > .hb')].map((e) => e.getBoundingClientRect().height)) / z), sheet: document.querySelector('family-hub-card')._sheet || (document.querySelector('family-hub-card')._pinAsk ? 'pin:' + document.querySelector('family-hub-card')._pinAsk.reason : '') }; });

// 1. the header
// (since 0.38.25 the medicine chip is amber to 8:30 am and off the header after noon: the urgent one is looked at at 8 am; since 0.38.30
//  Ask is off the header until the morning window ends, 8:45 in the preview: it is read beside the weather at 8:46 in section 6)
// (batch 29, R-049: the board's header leaves out the next event; in the window the preview opens on the board, so the planner is put back by script)
for (const look of ['glass', 'fridge', 'orbit', 'sports']) { const page = await open(`look=${look}&page=planner&timer=0`, '08:00');
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'planner'; c._lastTouch = Date.now(); await c.updateComplete; }); await page.waitForTimeout(600); const h = await head(page);
  ok(`${look}: beside the weather the header keeps More (Ask stands down on a school morning), and nothing else`, h.right.join(',') === 'weather,more', h.right);
  ok(`${look}: two things at most in the middle: the most urgent, and what is next`, h.chips.join(',') === 'med,next', h.chips);
  ok(`${look}: the header's parts are still 52 px high`, h.h <= 52, h.h);
  await page.context().close(); }
const noMeds = async (page) => { await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); const { meds, med_log, ...rest } = c._config; c.setConfig(rest); await c.updateComplete; }); await page.waitForTimeout(300); };
{ let page = await open('look=glass&page=groceries'); await noMeds(page); let h = await head(page);
  ok('with no medicine due the timer takes the urgent place', h.chips.join(',') === 'timer,next', h.chips);
  { const mp = await open('look=glass&page=groceries', '07:10'); const mh = await head(mp); ok('0.38.25 (the second review, item 3): a running timer outranks a dose that is due, and both outrank the next event', mh.chips.join(',') === 'leave,timer,med', mh.chips); /* 0.38.49: a school morning's leaving clock comes first, beside the two */ await mp.context().close(); } await page.context().close();
  page = await open('look=glass&page=planner&timer=0'); await noMeds(page); h = await head(page);
  ok('with nothing urgent, what is next stands alone (or with the next most useful thing)', h.chips.includes('next') && h.chips.length <= 2 && !h.chips.includes('timer'), h.chips); await page.context().close(); }

// 2. More
{ const page = await open('look=glass&page=planner'); const card = C(page);
  await card.locator('header .hb[data-act="more"]').click(); await page.waitForTimeout(400);
  const acts = await card.locator('.sheet[data-sheet="more"] .morebtn').evaluateAll((els) => els.map((e) => `${e.dataset.act}:${e.querySelector('b').textContent}`));
  ok('More holds Looks, Medicine, House info, Lock the screen (batch 74), Night and Settings (question 35), each with its name', acts.join(',') === 'looks:Looks,meds:Medicine,info:House info,rest:Lock the screen,night:Night,settings:Settings', acts);
  { const pg = await open('look=glass&page=planner&sheet=more'); await C(pg).locator('.sheet[data-sheet="more"] .morebtn[data-act="settings"]').click(); await pg.waitForTimeout(450);
    const asked = await pg.evaluate(() => { const c = document.querySelector('family-hub-card'); return { reason: c._pinAsk?.reason ?? '', sheet: c._sheet, pads: c.shadowRoot.querySelectorAll('fh-pin').length }; });
    for (const d of '1234') await C(pg).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await pg.waitForTimeout(900);
    const inside = await pg.evaluate(() => { const c = document.querySelector('family-hub-card'); return { sheet: c._sheet, settings: c.shadowRoot.querySelectorAll('fh-settings').length }; });
    ok('question 35: More’s "Settings · For parents" row asks for the PIN, and the right PIN opens Settings', asked.reason === 'Open Settings?' && asked.sheet === '' && asked.pads === 1 && inside.sheet === 'settings' && inside.settings === 1 && (await C(pg).locator('.sheet[data-sheet="more"]').count()) === 0, { asked, inside });
    await pg.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'sitter'; }); await pg.waitForTimeout(450);
    ok('question 35: the cog has left House info (its head holds the title and Close only)', await pg.evaluate(() => { const h = document.querySelector('family-hub-card').shadowRoot.querySelector('.sheet[data-sheet="sitter"] .shead'); return !!h && h.querySelectorAll('button').length === 1 && !h.querySelector('[data-act="settings"]'); }));
    await pg.context().close(); }
  ok('More says who is home', await card.locator('.sheet[data-sheet="more"] .presence').count() === 1);
  ok('every button in More is 12 mm or more on the wall', (await card.locator('.sheet[data-sheet="more"] .morebtn').evaluateAll((els) => Math.min(...els.map((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height))))) * 531.4 / 1920 >= 12);
  for (const [act, want] of [['looks', 'pin:Change the look?'], ['meds', 'meds'], ['info', 'sitter']]) { await page.evaluate(() => { document.querySelector('family-hub-card')._pinAsk = null; }); if ((await head(page)).sheet !== 'more') { await card.locator('header .hb[data-act="more"]').click({ force: true }).catch(() => {}); await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'more'; }); await page.waitForTimeout(350); }
    await card.locator(`.sheet[data-sheet="more"] .morebtn[data-act="${act}"]`).click(); await page.waitForTimeout(450);
    ok(`More, ${act}: opens ${act === 'looks' ? 'the looks (behind the PIN here)' : 'its sheet'}`, (await head(page)).sheet === want, (await head(page)).sheet); await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._pinAsk = null; c._sheet = 'more'; }); await page.waitForTimeout(350); }
  await page.context().close(); }
// More, night: on a page with no kitchen timer running. A running timer holds the screensaver back (it must stay in sight), so with the
// preview's sample timer the screensaver came up and was woken at the next second's tick, and the line depended on the moment it ran (backlog 136)
{ const page = await open('look=glass&page=planner&timer=0'); const card = C(page);
  await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'more'; }); await page.waitForTimeout(400);
  await card.locator('.sheet[data-sheet="more"] .morebtn[data-act="night"]').click();
  await page.waitForFunction(() => { const c = document.querySelector('family-hub-card'); return c._art.on && !!c.shadowRoot.querySelector('.artm'); }, null, { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(1500);
  ok('More, night: the screensaver comes up (and stays past the next tick); by day its pictures are not dimmed (0.39.4)', await page.evaluate(() => { const c = document.querySelector('family-hub-card'); return c._nightManual === true && c._sheet === '' && c._art.on && !!c.shadowRoot.querySelector('.artm:not([data-night])'); }));
  await page.context().close();
  const nomed = await open('look=glass&page=planner&meds=missing'); await nomed.evaluate(async () => { const c = document.querySelector('family-hub-card'); const { meds, med_log, ...rest } = c._config; c.setConfig(rest); c._sheet = 'more'; await c.updateComplete; }); await nomed.waitForTimeout(400);
  ok('a house with no medicines set up has no Medicine in More', (await C(nomed).locator('.sheet[data-sheet="more"] .morebtn').evaluateAll((els) => els.map((e) => e.dataset.act))).join(',') === 'looks,info,rest,night,settings'); /* (batch 74: Lock the screen; 0.39.24: Settings) */ await nomed.context().close(); }

// 3. a child's page: his face and Home
for (const look of ['glass', 'fridge', 'orbit', 'sports']) { const page = await open(`look=${look}&page=kid&kid=1`); const card = C(page);
  const d = await card.locator('nav.dock .item').evaluateAll((els) => els.map((e) => e.textContent.trim()));
  ok(`${look}, a child's page: the dock is his face and Planner (0.38.26: not a second "Home"; batch 55: not "Everyone"), drawn as the planner`, d.length === 2 && d[0] === 'Charlie' && /Planner$/.test(d[1]) && await card.locator('nav.dock[data-kid] .item[data-nav="home"] svg.pic2[data-ic="planner"]').count() === 1, d);
  ok(`${look}, a child's page: the header keeps Ask and his Settings`, (await head(page)).right.join(',') === 'ask,looks', (await head(page)).right);
  await card.locator('nav.dock .item[data-nav="home"]').click(); await page.waitForTimeout(400);
  ok(`${look}: Planner goes back to the family's page, with the whole dock`, await page.evaluate(() => document.querySelector('family-hub-card')._page) === 'planner' && await card.locator('nav.dock .item').count() >= 10);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2', '07:10'); await C(page).locator('nav.dock .item[data-nav="home"]').click(); await page.waitForTimeout(400);
  ok('on a school morning the dock\'s Morning is the morning board', await page.evaluate(() => document.querySelector('family-hub-card')._page) === 'morning'); await page.context().close(); }

// 4. places and house actions stand apart
for (const [w, h, min] of [[1920, 1080, 30], [1180, 820, 14]]) { const page = await open('look=glass&page=planner', '07:10', { w, h });
  const g = await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, z = Number(getComputedStyle(r.querySelector('.fh')).zoom) || 1, a = r.querySelector('nav.dock .item[data-nav="home"]').getBoundingClientRect(), b = r.querySelector('nav.dock .item[data-nav="dinner"]').getBoundingClientRect(), d = r.querySelector('nav.dock').getBoundingClientRect(), p = r.querySelector('nav.dock .item[data-nav="sun"]').getBoundingClientRect(), q = r.querySelector('nav.dock .item[data-nav="cart"]').getBoundingClientRect();
    return { gap: Math.round((b.left - a.right) / z), between: Math.round((q.left - p.right) / z), inside: d.left >= 0 && d.right <= innerWidth }; });
  ok(`${w} x ${h}: the gap before the house actions is wider than between places, and the dock is inside the screen`, g.gap >= min && g.gap > g.between + 8 && g.inside, g); await page.context().close(); }

// 4b. (28 Nov, seen on the real Home page) a device named with its model code in brackets shows without it; a plain word in brackets stays
{ const page = await open('look=glass&page=home', '16:20');
  const named = async (fname) => page.evaluate(async (n) => { const c = document.querySelector('family-hub-card'), id = 'media_player.lounge_tv', st = c.hass.states[id];
    c.hass = { ...c.hass, states: { ...c.hass.states, [id]: { ...st, attributes: { ...st.attributes, friendly_name: n } } } }; await new Promise((r) => setTimeout(r, 300));
    const home = c.shadowRoot.querySelector('fh-home'); return [...home.shadowRoot.querySelectorAll('.dev')].map((d) => d.innerText.replace(/\s+/g, ' ').trim()).find((t) => /TV/.test(t)) ?? ''; }, fname);
  const a = await named('Brand TV (AB12CD34EFGH)'), b = await named('Lounge TV (Upstairs)');
  ok('Home: "Brand TV (AB12CD34EFGH)" shows as "Brand TV"', /^Brand TV\b/.test(a) && !/AB12/.test(a), a);
  ok('Home: a word in brackets is kept ("TV (Upstairs)")', /\(Upstairs\)/.test(b), b);
  await page.context().close(); }

// 4c. (29 Nov, seen on the Planar with Kiosk Mode on) the card fills the screen from where it really starts: Home Assistant's --header-height
//     stays 56 px when Kiosk Mode hides the header, and a card sized by it left a 56 px band under the dock
for (const [w, h] of [[1920, 1080], [1180, 820]]) { const page = await open('look=glass&page=planner', '16:20', { w, h });
  const r = await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.style.setProperty('--header-height', '56px'); c._onResize(); await new Promise((x) => setTimeout(x, 400));
    return { bottom: Math.round(c.shadowRoot.querySelector('.fh').getBoundingClientRect().bottom), vh: innerHeight, head: c.style.getPropertyValue('--fh-head') }; });
  ok(`${w} x ${h}: with a stale 56 px header height and the card at the top, the frame still reaches the screen's foot`, Math.abs(r.bottom - r.vh) <= 1 && r.head === '0px', r); await page.context().close(); }

// 5. the planner at rest
{ const page = await open('look=glass&page=planner&timer=0'); const card = C(page);
  const cols = () => page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot; r.getAnimations().forEach((x) => { try { x.finish(); } catch { /* endless */ } }); return { rest: r.querySelector('.week').hasAttribute('data-rest'), today: Math.round(r.querySelector('.week .col.today').getBoundingClientRect().width), other: Math.round(r.querySelector('.week .col:not(.today)').getBoundingClientRect().width), fade: getComputedStyle(r.querySelector('.week .col:not(.today)')).opacity, todayFade: getComputedStyle(r.querySelector('.week .col.today')).opacity }; });
  const a = await cols(); await page.clock.runFor(62_000); for (let i = 0; i < 6 && !(await cols()).rest; i++) { await page.clock.runFor(3000); await page.waitForTimeout(200); } await page.clock.runFor(3000); await page.waitForTimeout(300); await page.clock.runFor(1000); const b = await cols();
  ok('in use, every day is shown fully', !a.rest && a.fade === '1', a);
  ok('after a minute untouched: today is larger and the other days step back', b.rest && b.today > a.today * 1.2 && Number(b.fade) <= 0.55 && b.todayFade === '1', b);
  await card.locator('.week').click({ position: { x: 5, y: 5 } }); await page.waitForTimeout(300); await page.clock.runFor(3000); await page.waitForTimeout(300); await page.clock.runFor(1000); const c = await cols();
  ok('a touch brings the whole week back', !c.rest && c.fade === '1' && Math.abs(c.today - a.today) <= 2, c);
  await page.context().close(); }
// 6. 0.38.26 (the second review's cut, items 4 and 5): a school morning stays on the morning board (no screensaver, no Ask; since 0.38.30
//    to the window's end, 8:45 in the preview, not the last child's leaving time); Morning takes Planner's place in the dock while the morning
//    window lasts; All on is gone and All off is the first of Home's Scenes
{ const dockOf = (page) => page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('nav.dock .item:not(.kidbtn)')].map((b) => b.dataset.nav));
  const askOf = (page) => page.evaluate(() => !!document.querySelector('family-hub-card').shadowRoot.querySelector('header [data-act="ask"]'));
  const artUp = async (page) => { await page.evaluate(() => { document.querySelector('family-hub-card')._lastTouch = Date.now() - 200_000; }); for (let i = 0; i < 8; i++) { await page.clock.runFor(5000); await page.waitForTimeout(100); } return page.evaluate(() => !!document.querySelector('family-hub-card')._art.on); };
  let page = await open('look=glass&page=morning&art=1&artn=3&timer=0', '07:10');
  let d = await dockOf(page);
  ok('6 7:10 on a school day: Morning stands where Planner does (no Planner, nothing inserted)', d.join(',') === 'sun,cart,note,pencil,music,cloud,home,dinner' /* 0.38.52: Notes after Groceries */, d);
  ok('6 7:10: no Ask in the header', !(await askOf(page)));
  ok('6 7:10: left untouched past three minutes, the screensaver does not come up', !(await artUp(page)));
  await page.context().close();
  page = await open('look=glass&page=kid&kid=0&calm=1', '07:49'); ok('6 7:49, a child\'s page: no Ask', !(await askOf(page))); await page.context().close();
  page = await open('look=glass&page=morning&art=1&artn=3&timer=0', '07:51');
  ok('6 7:51, once the last child has left: still no Ask (0.38.30: the hold lasts the morning window)', !(await askOf(page)));
  d = await dockOf(page); ok('6 7:51: Morning still holds Planner\'s place while the morning window lasts', d[0] === 'sun' && !d.includes('calendar'), d);
  ok('6 7:51: still no screensaver (0.38.30)', !(await artUp(page)));
  await page.context().close();
  page = await open('look=glass&page=kid&kid=0&calm=1', '08:44'); ok('6 8:44, a child\'s page: still no Ask (the window ends at 8:45)', !(await askOf(page))); await page.context().close();
  page = await open('look=glass&page=planner&art=1&artn=3&timer=0', '08:46');
  ok('6 8:46, once the morning window has ended: Ask is back', await askOf(page));
  d = await dockOf(page); ok('6 8:46: Planner is back in its place', d[0] === 'calendar' && !d.includes('sun'), d);
  ok('6 8:46: the screensaver comes up as usual', await artUp(page));
  await page.context().close();
  page = await open('look=glass&page=planner&timer=0');
  d = await dockOf(page); ok('6 4:20 pm: Planner and no Morning; neither All on nor All off in the dock', d.join(',') === 'calendar,cart,note,pencil,music,cloud,home,dinner', d);
  await page.context().close();
  page = await open('look=glass&page=home&offwait=0'); await page.evaluate(() => { window.__calls = []; });
  await C(page).locator('fh-home [data-act="alloff"]').click(); await page.waitForTimeout(600);
  const off = await page.evaluate(() => (window.__calls || []).filter((c) => /^light\.turn_off/.test(c)).length), t = (await C(page).locator('.toast').innerText().catch(() => '')).replace(/\s+/g, ' ');
  ok('6 Home\'s All off turns the lights off once and offers Undo', off === 1 && /Undo/.test(t), { off, t });
  await page.context().close(); }
// 7. (Dec 2026) the glossary's guard (docs/glossary.md). A guard, not the proof of any fix: it walks the fit check's own pages (Glass, the
//    wall's size) and fails on a banned alternate in the words shown or in a control's name: "grown-up", "our jar", "medication", "points" on
//    a picture-mode child's page, a clock time not in the card's own form ("7:50 am", "4:00 pm"). Words are compared after folding the
//    typographic apostrophe and the no-break space. The rows below are on main today; each names the batch that clears it.
{ const PAGES = fs.readFileSync(path.join(ROOT, 'scripts/tests/clearance.mjs'), 'utf8').match(/const PAGES = \(process\.env\.PAGES \|\| \[([\s\S]*?)\]\.join/)[1].match(/'[^']+'/g).map((s) => s.slice(1, -1));
  const KNOWN = [
    { name: 'Weather: the hour scale and "Since 9 am" write a time on the hour as "5 pm" (no batch: the January review)', page: /^weather$/, rule: /^clock time$/, where: /^fh-weather /, word: /^\d{1,2} [ap]m$/ },
    { name: 'Notes: a reminder chip reads "Tomorrow 9 am" (no batch: the January review)', page: /^notes$/, rule: /^clock time$/, where: /^fh-notes span\.nchip$/, word: /^\d{1,2} [ap]m$/ }];
  const scan = (page, picture) => page.evaluate((picture) => {
    const fold = (s) => s.replace(/[‘’]/g, "'").replace(/[  ]/g, ' ');
    const RULES = [['grown-up', /\bgrown[- ]?ups?\b/i], ['our jar', /\bour jar\b/i], ['medication', /\bmedications?\b/i],
      // the card writes "7:50 am" and "4:00 pm": not "7:50 AM", "7.50 pm", "7:50pm", "7 pm", "07:50" or "19:30" (a running timer's "6:12" is not a clock time)
      ['clock time', /\b\d{1,2}[:.]\d{2} ?(AM|PM|A\.M\.|P\.M\.|a\.m\.|p\.m\.)|\b\d{1,2}:\d{2}(am|pm)\b|(?<![:.\d])\d{1,2} ?(am|pm)\b|\b(0\d|1[3-9]|2[0-3]):[0-5]\d\b/],
      ...(picture ? [['points on a picture-mode page', /\bpoints?\b/i]] : [])];
    const parentOf = (e) => e.parentElement ?? (e.parentNode instanceof ShadowRoot ? e.parentNode.host : e.assignedSlot ?? null);
    const shown = (e) => { for (let x = e; x; x = parentOf(x)) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return false; } return true; };
    const nm = (e) => { const host = e.getRootNode().host; const cls = String(e.className?.baseVal ?? e.className ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.'); return `${host ? host.localName.replace('family-hub-card', 'card') : ''} ${e.localName}${cls ? '.' + cls : ''}`; };
    const out = [], seen = new Set();
    const test = (where, text, how) => { const t = fold(text); for (const [rule, re] of RULES) { const m = re.exec(t); if (m && !seen.has(`${rule}|${where}|${m[0]}`)) { seen.add(`${rule}|${where}|${m[0]}`); out.push({ rule, where, how, word: m[0], text: t.trim().slice(0, 80) }); } } };
    const walk = (root) => { for (const n of root.childNodes) {
      if (n.nodeType === 3) { if (n.textContent.trim() && n.parentElement && shown(n.parentElement)) test(nm(n.parentElement), n.textContent, 'shown'); continue; }
      if (n.nodeType !== 1 || n.localName === 'style' || n.localName === 'script') continue;
      for (const a of ['aria-label', 'title', 'alt', 'placeholder']) { const v = n.getAttribute(a); if (v && shown(n)) test(nm(n), v, a); }
      if (n.shadowRoot) walk(n.shadowRoot); walk(n); } };
    walk(document.querySelector('family-hub-card').shadowRoot); return out; }, picture);
  const at = async (pg0) => { const [pg, time = '16:20'] = pg0.split('@'), when = time.includes('T') ? time : `2026-11-10T${time}`;
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU' }); const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(`glossary ${pg}: ${e}`)); await page.clock.setFixedTime(new Date(`${when}:00+08:00`));
    await page.goto(`http://localhost:${PORT}/?look=glass&page=${pg}`); await page.waitForFunction('window.__ready === true').catch(() => {}); await page.waitForTimeout(900); return { page, pg }; };
  // the guard is seen to find what it looks for: a planted line on the youngest's page
  { const { page } = await at('kid&kid=2'); await page.evaluate(() => { const s = document.createElement('span'); s.textContent = 'Ask a grown-up at 19:30 for 5 points'; document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.append(s); });
    const f = (await scan(page, true)).filter((x) => /grown-up at 19:30/.test(x.text)).map((x) => x.rule).sort();
    ok('7 the glossary guard finds a planted "grown-up", "19:30" and "points" on a picture-mode page', f.join(',') === 'clock time,grown-up,points on a picture-mode page', f); await page.context().close(); }
  const fresh = [], known = new Map();
  for (const pg0 of PAGES) { const { page, pg } = await at(pg0);
    for (const x of await scan(page, /kid=2\b/.test(pg))) { const k = KNOWN.find((r) => r.page.test(pg) && r.rule.test(x.rule) && r.where.test(x.where) && (!r.word || r.word.test(x.word)));
      if (k) known.set(k.name, (known.get(k.name) ?? 0) + 1); else fresh.push(`${pg0}: ${x.rule} "${x.word}" in ${x.where} (${x.how}): ${x.text}`); }
    await page.context().close(); }
  for (const [n, c] of known) console.log(`     known, set aside: ${n} x${c}`);
  ok(`7 the glossary guard (a guard): no banned word on the fit check's ${PAGES.length} pages, apart from the known rows`, fresh.length === 0, fresh.slice(0, 8).join(' | ')); }
// ---- batch 50: the Looks sheet says it is for this screen (R-104) ----
{ const page = await open('look=glass&page=planner&sheet=themes&timer=0');
  const sub = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('.shead .muted')?.textContent ?? '');
  ok('batch 50: Looks says it is for this screen, not the whole panel', /this screen/i.test(sub) && !/whole panel/i.test(sub), sub);
  await page.context().close(); }
// ---- end batch 50 ----
// ---- batch 55: one glossary (R-137, the rest of R-135). The fourteen entries read from the screen: the new words on screen and in the
//      control's name, the old ones gone, compared after folding the typographic apostrophe and the no-break space. A source search is
//      added only for a string that is whole and unique (entries 1, 6, 9 and 10's old words); the others are rendered checks alone.
{ const fold = (t) => String(t ?? '').replace(/[‘’]/g, "'").replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
  // the words a person can read under a host (shown text and the names controls carry), across shadow roots
  const read = (page, sel = null) => page.evaluate((sel) => {
    const deep = (root, q) => { const hit = root.querySelector(q); if (hit) return hit; for (const e of root.querySelectorAll('*')) if (e.shadowRoot) { const x = deep(e.shadowRoot, q); if (x) return x; } return null; };
    const card = document.querySelector('family-hub-card'); let top = card.shadowRoot;
    for (const q of sel ? sel.split(' >> ') : []) { top = deep(top.shadowRoot ?? top, q) ?? (top.shadowRoot ? deep(top, q) : null); if (!top) return null; }
    const parentOf = (e) => e.parentElement ?? (e.parentNode instanceof ShadowRoot ? e.parentNode.host : null);
    const shown = (e) => { for (let x = e; x; x = parentOf(x)) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return false; } return true; };
    const out = [];
    const walk = (root) => { for (const n of root.childNodes) {
      if (n.nodeType === 3) { if (n.textContent.trim() && n.parentElement && shown(n.parentElement)) out.push(n.textContent); continue; }
      if (n.nodeType !== 1 || n.localName === 'style' || n.localName === 'script') continue;
      for (const a of ['aria-label', 'title', 'alt', 'placeholder']) { const v = n.getAttribute(a); if (v && shown(n)) out.push(v); }
      if (n.shadowRoot) walk(n.shadowRoot); walk(n); } };
    if (top.nodeType === 1) for (const a of ['aria-label', 'title', 'alt', 'placeholder']) { const v = top.getAttribute(a); if (v && shown(top)) out.push(v); }
    if (top.shadowRoot) walk(top.shadowRoot); walk(top); return out.join(' | '); }, sel).then((t) => t === null ? null : fold(t));
  const settings = (pane) => open(`look=glass&page=planner&timer=0&unlock=5&sheet=settings&pane=${pane}`);
  const row = (n, name, cond, got) => ok(`55 (R-137) ${n}. ${name}`, cond, got);
  const has = (t, ...res) => t !== null && res.every((re) => re.test(t)), none = (t, ...res) => t !== null && res.every((re) => !re.test(t));

  // 1. the morning board: its own heading, and Settings' Mornings
  { const page = await open('look=glass&page=morning&timer=0', '07:10'); const t = await read(page, 'fh-morning');
    const s = await settings('morning'); const u = await read(s, 'fh-settings >> .sintro');
    row(1, '"the morning board": the board is headed "Morning board", and Settings, Mornings calls it the morning board (no "Out the door")', has(t, /Morning board/) && none(t, /Out the door/) && has(u, /The morning board takes over/) && none(u, /Out the door/), { t: t?.slice(0, 60), u });
    await page.context().close(); await s.context().close(); }
  // 2. "Ask" for the helper: Settings' Ask card
  { const s = await settings('children'); const t = await read(s, 'fh-settings >> [data-card="ask"]');
    row(2, '"Ask" for the helper: the Ask card in Settings, Children names no "helper"', has(t, /^Ask\b/, /questions answered by an AI/) && none(t, /\bhelper\b/i), t?.slice(0, 120)); await s.context().close(); }
  // 3. "Planner" on a child's dock (the two lines of its own below)
  { const page = await open('look=glass&page=kid&kid=0&timer=0'); const b = C(page).locator('nav.dock[data-kid] .item[data-nav="home"]');
    const t = fold(await b.locator('.lb').innerText());
    row(3, '"Planner" on a child\'s dock: the button reads Planner and is named so; "Everyone" is gone', t === 'Planner' && await C(page).locator('nav.dock[data-kid]').getByRole('button', { name: /^(\w+ \d+ )?Planner$/ }).count() === 1 && await C(page).locator('nav.dock', { hasText: 'Everyone' }).count() === 0, t);
    await page.context().close(); }
  // 4 and 10. Groceries: "Tap to talk" where the panel listens; "Also on the parents' phones"
  { const page = await open('look=glass&page=groceries&timer=0'); const say = await read(page, 'fh-groceries >> [data-act="say"]'), note = await read(page, 'fh-groceries >> .note');
    row(4, '"Tap to talk" where the panel listens: Groceries\' microphone button, shown and named (no "Say it")', has(say, /Tap to talk/) && none(say, /Say it/) && await page.locator('fh-groceries').getByRole('button', { name: /^Tap to talk/ }).count() === 1, say);
    row(10, '"Also on the parents\' phones": Groceries\' foot line (no "Home Assistant app")', has(note, /^Also on the parents' phones/) && none(note, /Home Assistant/), note);
    await page.context().close(); }
  // 5. "Call" where the panel speaks into a room
  { const page = await open('look=glass&page=music&mtab=call&timer=0'); await page.waitForTimeout(400); const t = await read(page, 'fh-music >> .sayit');
    row(5, '"Call" where the panel speaks: Call a room\'s button reads Call and is named so (no "Say it")', t === 'Call' && await page.locator('fh-music').getByRole('button', { name: 'Call', exact: true }).count() === 1 && none(await read(page, 'fh-music'), /Say it/), t);
    await page.context().close(); }
  // 6. Weather's day strip
  { const page = await open('look=glass&page=weather&timer=0'); const t = await read(page, 'fh-weather >> .hkey');
    row(6, '"Chance of rain, or the wind when it is dry": Weather\'s strip caption', t === 'Chance of rain (%), or the wind when it is dry (km/h)' && none(await read(page, 'fh-weather'), /Rain chance/), t); await page.context().close(); }
  // 7. times as "7:30 pm": Settings' example and its message for a time it cannot read
  { const s = await settings('children'); const ph = await read(s, 'fh-settings >> input[data-f="kid.0.special"]');
    await s.evaluate(() => { const c = document.querySelector('family-hub-card'), st = c.shadowRoot.querySelector('fh-settings'); st._draft.kids[0].bedtime = '7.30'; st._save(); });
    await s.waitForTimeout(400); const err = await read(s, 'fh-settings');
    row(7, 'times written "7:30 pm": Settings\' example and its message for a bedtime that is not a time (no "19:30", no "Sat 10:00")', has(ph, /10:00 am/) && none(ph, /Sat 10:00 with/) && has(err, /is not a time\. Choose one, such as 7:30 pm\./) && none(err, /19:30/), { ph, err: /is not a time[^|]*/.exec(err ?? '')?.[0] });
    await s.context().close(); }
  // 8. "Practice and reading" heads practice on a child's list
  { const page = await open('look=glass&page=kid&kid=1&timer=0'); await page.evaluate(async () => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); k._showAll = true; k.requestUpdate(); await k.updateComplete; }); await page.waitForTimeout(400);
    const heads = await page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelectorAll('.sec h2')].map((h) => h.textContent.trim()));
    row(8, '"Practice and reading" heads practice on a reading child\'s list (no "Growing")', heads.includes('Practice and reading') && !heads.some((h) => /Growing/.test(h)), heads); await page.context().close(); }
  // 9. "Needs a parent": a reward's switch in Settings, Rewards, and Settings, PIN's sentence about it
  { const s = await settings('rewards'); const chip = s.locator('fh-settings').getByRole('button', { name: /needs a parent$/ }).first(); const t = fold(await chip.innerText().catch(() => ''));
    const s2 = await settings('pin'); const pin = await read(s2, 'fh-settings');
    row(9, '"Needs a parent": a reward\'s switch reads and is named so; Settings, PIN says “Needs a parent” (no "Needs PIN")', t === 'Needs a parent' && none(await read(s, 'fh-settings'), /Needs PIN/, /needs a parent's PIN/) && has(pin, /rewards marked “Needs a parent”/) && none(pin, /Needs PIN/), t);
    await s.context().close(); await s2.context().close(); }
  // 11. House info's one subtitle: its sheet, More's button, Settings' list and its card
  { const page = await open('look=glass&page=planner&timer=0&sheet=sitter'); const sheet = await read(page);
    const m = await open('look=glass&page=planner&timer=0&sheet=more'); const more = await read(m, '[data-act="info"]');
    const s = await settings('info'); const set = await read(s, 'fh-settings');
    const subs = [sheet, more, set].map((t) => (t ?? '').match(/for babysitters[^|.]*/gi) ?? []);
    row(11, 'one subtitle for House info: "For babysitters and visitors" on its sheet, on More\'s button and in Settings (no "grandparents", no "house-info page")', subs.every((l) => l.length && l.every((x) => /^for babysitters and visitors$/i.test(x.trim()))) && [sheet, more, set].every((t) => none(t, /grandparents/, /house-info page/i, /The page for babysitters/)), subs);
    await page.context().close(); await m.context().close(); await s.context().close(); }
  // 12. one line about the camera on House info, where the camera wakes the screen (and none where it does not)
  { const page = await open('look=glass&page=planner&timer=0&sheet=sitter&presence=camera'); const t = await read(page, '[data-camline]');
    const p2 = await open('look=glass&page=planner&timer=0&sheet=sitter'); const none2 = await p2.evaluate(() => !document.querySelector('family-hub-card').shadowRoot.querySelector('[data-camline]'));
    row(12, 'one camera line on House info where the camera wakes the screen: what it does, that it keeps and sends no pictures; none without a camera', has(t, /^The screen's camera only notices movement, to wake the screen\. It keeps no pictures and sends none anywhere\.$/) && none2, t);
    await page.context().close(); await p2.context().close(); }
  // 13. no page a child uses says "Home Assistant" (its one away line is not shown while the house answers)
  { const found = [];
    for (const [qs, time, prep] of [['page=groceries'], ['page=home', '16:20', async (pg) => { await pg.evaluate(async () => { const h = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-home'); h.hass = { ...h.hass, areas: {}, entities: {} }; await h.updateComplete; }); }],
      ['page=home'], ['page=music'], ['page=music&mtab=call'], ['page=weather'], ['page=morning', '07:10'], ['page=kid&kid=0'], ['page=kid&kid=1'], ['page=kid&kid=2'], ['page=notes'], ['page=doodle'], ['page=planner&sheet=chat']]) {
      const page = await open(`look=glass&timer=0&${qs}`, time ?? '16:20'); if (prep) await prep(page); await page.waitForTimeout(300); const t = await read(page);
      if (/Home Assistant/.test(t ?? '')) found.push(`${qs}${prep ? ' (no rooms)' : ''}: ${/[^|]*Home Assistant[^|]*/.exec(t)[0].trim().slice(0, 90)}`);
      if (prep) { const hm = await read(page, 'fh-home'); if (!/A parent gives the lights and switches an area/.test(hm ?? '') || !/A script a parent labels “family_hub” appears here/.test(hm ?? '')) found.push(`home (no rooms): the new set-up lines are not there: ${(hm ?? '').slice(0, 120)}`); }
      await page.context().close(); }
    row(13, 'no page a child uses says "Home Assistant" (Groceries, Home with and without rooms, Music, Call a room, Weather, the board, the three children\'s pages, Notes, Doodle, Ask)', found.length === 0, found.slice(0, 4).join(' || ')); }
  // 14. a failed save outside the children's pages says batch 31's sentence, for its reading time (4.5 s or more)
  { const page = await open('look=glass&page=groceries&timer=0'); const G = page.locator('fh-groceries');
    await page.evaluate(() => { window.__todoFail = 'todo.shopping_list'; }); const t0 = await page.evaluate(() => Date.now()); await page.clock.pauseAt(t0 + 3000);
    await G.evaluate((g) => g._add('Paper towels for the shed')); await page.clock.runFor(50); await page.waitForTimeout(300);
    const now = await G.evaluate((g) => g._toast); await page.clock.runFor(4300); const later = await G.evaluate((g) => g._toast); await page.clock.runFor(500); const gone = await G.evaluate((g) => g._toast);
    row(14, 'a failed save on Groceries says "That didn\'t save. Try again." and keeps it for its reading time (no "Couldn\'t add")', fold(now) === "That didn't save. Try again." && fold(later) === fold(now) && gone === '' && !/Couldn/.test(now), { now, later, gone });
    await page.context().close(); }
  // whole, unique strings: a source search too (comments left out)
  { const SRC = path.join(ROOT, 'src'), hits = [];
    for (const f of fs.readdirSync(SRC, { recursive: true }).filter((x) => String(x).endsWith('.ts'))) fs.readFileSync(path.join(SRC, String(f)), 'utf8').split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(l)) return; const code = l.replace(/\/\*.*?\*\//g, '').replace(/(^|\s)\/\/\s.*$/, '');
      for (const w of ['Out the door', 'Rain chance %, else wind km/h', 'Needs PIN', 'Also live in the Home Assistant app']) if (code.includes(w)) hits.push(`${f}:${i + 1} ${w}`); });
    ok('55 (R-137) the whole, unique old strings are gone from src/ (entries 1, 6, 9, 10; comments left out)', hits.length === 0, hits); }
  // the child's dock button is true all day: "Morning" in the window, opening the board; "Planner" after it, opening the planner
  { const page = await open('look=glass&page=kid&kid=0&timer=0', '07:10'); const b = C(page).locator('nav.dock[data-kid] .item[data-nav="home"]'); const t = fold(await b.locator('.lb').innerText()); await b.click(); await page.waitForTimeout(500);
    ok('55 (R-137): on a child\'s page at 7:10 am the dock button reads "Morning" and opens the morning board', t === 'Morning' && await page.evaluate(() => document.querySelector('family-hub-card')._page) === 'morning', t); await page.context().close(); }
  { const page = await open('look=glass&page=kid&kid=0&timer=0', '16:20'); const b = C(page).locator('nav.dock[data-kid] .item[data-nav="home"]'); const t = fold(await b.locator('.lb').innerText()); await b.click(); await page.waitForTimeout(500);
    ok('55 (R-137): on a child\'s page at 4:20 pm the dock button reads "Planner" and opens the planner', t === 'Planner' && await page.evaluate(() => document.querySelector('family-hub-card')._page) === 'planner', t); await page.context().close(); }
  // the toast-timer search (batch 31's, widened to all of src/): every page file's _say runs on the shared reading time and holds no time
  // under 4,500 ms; no _say is handed one; the shared floor is 4,500 or more
  { const SRC = path.join(ROOT, 'src'), bad = [], seen = [];
    for (const f of fs.readdirSync(SRC, { recursive: true }).filter((x) => String(x).endsWith('.ts'))) { const L = fs.readFileSync(path.join(SRC, String(f)), 'utf8').split('\n');
      L.forEach((l, i) => {
        if (/^\s*(private |protected |public )?_say\s*\(/.test(l)) { seen.push(String(f)); const body = [l]; for (let j = i + 1; j < L.length && !/[;}]\s*\}\s*$/.test(body[body.length - 1]) && !/^\s{2}\}\s*$/.test(L[j - 1]); j++) body.push(L[j]);
          const text = body.join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/\s.*$/gm, ''); const short = [...text.matchAll(/\b(\d[\d_]*)\b/g)].map((m) => Number(m[1].replace(/_/g, ''))).filter((n) => n >= 100 && n < 4500);
          if (!/readMs|showLine/.test(text) || short.length) bad.push(`${f}:${i + 1} _say ${short.length ? `holds ${short.join(', ')} ms` : 'does not use the reading time'}`); }
        if (/^\s*(\/\/|\*)/.test(l)) return;
        for (const m of l.matchAll(/_say\(/g)) { let d = 1, j = m.index + 5, top = [], arg = ''; for (; j < l.length && d; j++) { const ch = l[j]; if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch)) d--; if (d === 1 && ch === ',') { top.push(arg); arg = ''; } else if (d) arg += ch; } top.push(arg);
          const last = top.length > 1 ? top[top.length - 1].trim() : '', n = /^(\d[\d_]*)$/.exec(last)?.[1] ?? /\bms:\s*(\d[\d_]*)/.exec(last)?.[1];
          if (n && Number(n.replace(/_/g, '')) < 4500) bad.push(`${f}:${i + 1} a _say handed ${n} ms`); } }); }
    const floor = Number(/export const READ_FLOOR_MS\s*=\s*([\d_]+)/.exec(fs.readFileSync(path.join(SRC, 'util.ts'), 'utf8'))?.[1]?.replace(/_/g, '') ?? 0);
    const pages = ['family-hub.ts', 'settings.ts', 'groceries.ts', 'music.ts', 'notes.ts', 'kid.ts', 'doodle.ts', 'studio.ts'];
    ok('55 (R-135): every _say in src/ (the shell\'s, Settings\', Groceries\', Music\'s, Notes\', a child\'s page\'s, Doodle\'s, the Studio\'s) runs on the reading time and none holds or is handed a time under 4,500 ms; the floor is 4,500 or more', bad.length === 0 && floor >= 4500 && pages.every((p) => seen.includes(p)), { bad, floor, seen }); }
}
// ---- end batch 55 ----
// ---- batch 57 (part of R-108): the kitchen timer's digits read from across the kitchen. At the wall's full layout (1920 x 1080, the
//      house-like sample: on a school morning at 7:10 the leaving clock, the timer and a medicine that is due) the digits take the first
//      display step; the chips stay whole and the header keeps its height ----
{ const chip = (page) => page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, fh = r.querySelector('.fh'), z = Number(getComputedStyle(fh).zoom) || 1;
    const t = r.querySelector('header .cap[data-kind="timer"]'), b = t?.querySelector('b');
    return { z, digits: b ? Math.round(parseFloat(getComputedStyle(b).fontSize) * z * 10) / 10 : 0, glyph: b ? Math.round(b.getBoundingClientRect().height) : 0,
      header: Math.round(r.querySelector('.fh > header').getBoundingClientRect().height),
      chips: [...r.querySelectorAll('header .capsule > .cap:not([hidden])')].map((c) => ({ k: c.dataset.kind, whole: c.scrollWidth <= c.clientWidth + 1 && c.getBoundingClientRect().right <= r.querySelector('header .capsule').getBoundingClientRect().right + 1 })) }; });
  const rows = {};
  const lk = (l) => l === 'glass-dark' ? 'glass&dark=1' : l, LOOKS6 = ['glass', 'glass-dark', 'fridge', 'orbit', 'sports', 'obsidian'];
  for (const look of LOOKS6) { const page = await open(`look=${lk(look)}&page=groceries`, '07:10'); rows[look] = await chip(page); await page.context().close(); }
  // (an evening with the timer running: the next event and bin night are the chips a wider timer could push out; main's, measured on 0.38.119)
  const eve = {}; for (const look of LOOKS6) { const page = await open(`look=${lk(look)}&page=groceries`, '17:30'); eve[look] = (await chip(page)).chips.map((c) => `${c.k}${c.whole ? '' : '(cut)'}`).join(','); await page.context().close(); }
  console.log('batch 57 measures', JSON.stringify({ header: Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.header])), eve }));
  ok('batch 57 (fails on main): at 1920 x 1080 the kitchen timer\'s digits are at least 59 screen px, set and drawn, in six looks', Object.values(rows).every((v) => v.digits >= 59 && v.glyph >= 59), Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, `${v.digits}/${v.glyph}`])));
  ok('batch 57 (a guard: true on main): with the timer running and a medicine due, the leaving clock, the timer chip and the medicine chip are all drawn whole', Object.values(rows).every((v) => ['leave', 'timer', 'med'].every((k) => v.chips.find((c) => c.k === k)?.whole)), Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.chips.map((c) => `${c.k}${c.whole ? '' : '(cut)'}`).join(',')])));
  const MAIN_HEAD = { glass: 110, 'glass-dark': 110, fridge: 95, orbit: 103, sports: 86, obsidian: 103 }, MAIN_EVE = Object.fromEntries(LOOKS6.map((l) => [l, 'timer,music']));
  ok('batch 57 (a guard: true on main): the header keeps its height in every look (110 screen px in Glass)', LOOKS6.every((l) => rows[l].header === MAIN_HEAD[l]), Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.header])));
  ok('batch 57 (a guard: true on main): at 5:30 pm with the timer running the header shows the same chips, whole, as on main', LOOKS6.every((l) => eve[l] === MAIN_EVE[l]), eve); }
// ---- end batch 57 ----
ok('the bundle carries its version', /0\.3\d\.\d/.test(fs.readFileSync(path.join(ROOT, 'dist', 'family-hub.js'), 'utf8')));
console.log('errors:', errs.length ? errs.join('\n') : 'none');
console.log(fails.length ? `\n${fails.length} FAILED` : `\nall ${pass} passed`);
await browser.close(); srv.close(); process.exit(fails.length || errs.length ? 1 : 0);
