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
  ok('More holds Looks, Medicine, House info, Lock the screen (batch 74) and Night, each with its name', acts.join(',') === 'looks:Looks,meds:Medicine,info:House info,rest:Lock the screen,night:Night', acts);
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
  await page.waitForFunction(() => { const c = document.querySelector('family-hub-card'); return c._art.on && !!c.shadowRoot.querySelector('.artm[data-night]'); }, null, { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(1500);
  ok('More, night: the screensaver comes up at its night level (and stays past the next tick)', await page.evaluate(() => { const c = document.querySelector('family-hub-card'); return c._nightManual === true && c._sheet === '' && c._art.on && !!c.shadowRoot.querySelector('.artm[data-night]'); }));
  await page.context().close();
  const nomed = await open('look=glass&page=planner&meds=missing'); await nomed.evaluate(async () => { const c = document.querySelector('family-hub-card'); const { meds, med_log, ...rest } = c._config; c.setConfig(rest); c._sheet = 'more'; await c.updateComplete; }); await nomed.waitForTimeout(400);
  ok('a house with no medicines set up has no Medicine in More', (await C(nomed).locator('.sheet[data-sheet="more"] .morebtn').evaluateAll((els) => els.map((e) => e.dataset.act))).join(',') === 'looks,info,rest,night'); /* (batch 74: Lock the screen) */ await nomed.context().close(); }

// 3. a child's page: his face and Home
for (const look of ['glass', 'fridge', 'orbit', 'sports']) { const page = await open(`look=${look}&page=kid&kid=1`); const card = C(page);
  const d = await card.locator('nav.dock .item').evaluateAll((els) => els.map((e) => e.textContent.trim()));
  ok(`${look}, a child's page: the dock is his face and Everyone (0.38.26: not a second "Home"), drawn as the planner`, d.length === 2 && d[0] === 'Charlie' && /Everyone$/.test(d[1]) && await card.locator('nav.dock[data-kid] .item[data-nav="home"] svg.pic2[data-ic="planner"]').count() === 1, d);
  ok(`${look}, a child's page: the header keeps Ask and his Settings`, (await head(page)).right.join(',') === 'ask,looks', (await head(page)).right);
  await card.locator('nav.dock .item[data-nav="home"]').click(); await page.waitForTimeout(400);
  ok(`${look}: Everyone goes back to the family's page, with the whole dock`, await page.evaluate(() => document.querySelector('family-hub-card')._page) === 'planner' && await card.locator('nav.dock .item').count() >= 10);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2', '07:10'); await C(page).locator('nav.dock .item[data-nav="home"]').click(); await page.waitForTimeout(400);
  ok('on a school morning Everyone is the morning board', await page.evaluate(() => document.querySelector('family-hub-card')._page) === 'morning'); await page.context().close(); }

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
ok('the bundle carries its version', /0\.3\d\.\d/.test(fs.readFileSync(path.join(ROOT, 'dist', 'family-hub.js'), 'utf8')));
console.log('errors:', errs.length ? errs.join('\n') : 'none');
console.log(fails.length ? `\n${fails.length} FAILED` : `\nall ${pass} passed`);
await browser.close(); srv.close(); process.exit(fails.length || errs.length ? 1 : 0);
