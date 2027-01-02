// Phase 2 ("children's pages") checks: two measures on a child's page (today's ring and the family jar), Now / Next for every child,
// older mode, the youngest's Coming up as pictures with sleeps, Ask by child (pictures, full or off, and minutes a day), the note about
// the helper read aloud once a day, the studio's next three locked things, a reward with a weekly limit, a drafted rewards list in
// Settings, and the two leftovers (the children's names on the dock's line; Sports timer pills at 15 px on a compact screen).
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4824] node scripts/tests/phase2.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
// (batch 15) one line runs in WebKit at a phone's size
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4824);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
// what the panel says aloud is kept in window.__said, so a test can tell what a child who cannot read was told
const HEAR = () => { window.__said = []; try { speechSynthesis.speak = (u) => { window.__said.push(u.text); }; speechSynthesis.cancel = () => {}; } catch { /* no speech here */ } };
const open = async (qs, time = '16:20', { w = 1920, h = 1080, ctx } = {}) => { ctx = ctx ?? await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.addInitScript(HEAR);
  await page.clock.install({ time: new Date(time.includes('T') ? time : `2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const C = (page) => page.locator('family-hub-card');
const K = (page) => page.locator('fh-kid');
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re);
const said = (page) => page.evaluate(() => window.__said ?? []);
const pin = async (page) => { for (const d of '1234') await C(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(500); };
const kidEl = 'document.querySelector("family-hub-card").shadowRoot.querySelector("fh-kid")';
const tab = async (page, id) => { await K(page).locator(`.tab[data-tab="${id}"]`).click(); await page.waitForTimeout(250); };
// (batch 13) the youngest's "Show all" opens only for a parent: a window is opened, never assumed (&unlock=5 only sets the minutes), so a
// line that needs it types one right PIN for Looks first and reads the open padlock
// (W1, R-015) a PIN typed on a child's page opens no window, so the window is opened as a parent now does: on the planner (More, Looks, the PIN), then back to the page the test was on
const parentOpen = async (page) => { const was = await page.evaluate(() => { const c = document.querySelector('family-hub-card'), w = { p: c._page, k: c._kid }; c._lastTouch = Date.now(); c._idle = false; /* the parent has walked up and touched the screen: a planner left untouched for minutes would go to its pictures */ c._page = 'planner'; c._sheet = 'more'; return w; }); const b = C(page).locator('.sheet[data-sheet="more"] [data-act="looks"]'); await b.waitFor(); await b.click(); await page.waitForTimeout(400);
  await pin(page); await page.evaluate((w) => { const c = document.querySelector('family-hub-card'); c._sheet = ''; c._page = w.p; c._kid = w.k; }, was); await page.waitForTimeout(300);
  return /^Unlocked for parents/.test(await C(page).locator('header [data-act="lock"]').getAttribute('aria-label').catch(() => '') ?? ''); };
const NOTE = 'Answers come from an AI on the internet. It can be wrong. Ask a parent about anything important.';

// 1. two measures on the page: today's ring and the family jar. Nothing else is counted there
for (const look of ['glass', 'fridge', 'orbit', 'sports']) for (const kid of [0, 1, 2]) {
  const page = await open(`look=${look}&page=kid&kid=${kid}&nownext=1`);
  const r = await page.evaluate(`(() => { const k = ${kidEl}.shadowRoot, hero = k.querySelector('.hero'); return {
    hero: [...hero.querySelectorAll('.rank, .stats, .stat, .xp, .meter, .dots, .nextup, .starjar')].length, heroText: hero.innerText.replace(/\\s+/g, ' ').trim(),
    ring: k.querySelectorAll('.jobs .ring').length, jar: k.querySelectorAll('.side [aria-label="Family jar"]').length, rank: k.querySelectorAll('.rank').length }; })()`);
  ok(`${look}, child ${kid}: his card counts nothing (no rank, bar, points, good days or next unlock)`, r.hero === 0 && !/\d+ (more|to go|points|stars)|Good days|Next:|Ranger|Explorer/.test(r.heroText), r.heroText);
  ok(`${look}, child ${kid}: the page keeps the day ring and the family jar`, r.ring === 1 && r.jar === 1 && r.rank === 0, r);
  await page.context().close(); }
{ // points are in the Rewards tab, where they are spent
  let page = await open('look=glass&page=kid&kid=0'); await tab(page, 'rewards');
  let t = (await K(page).locator('.tabcard .ptsline').innerText()).replace(/\s+/g, ' ').trim();
  ok('eldest: the Rewards tab says what he has to spend', t === '120 points to spend', t);
  await tab(page, 'week'); ok('eldest: My week says nothing about points', (await K(page).locator('.tabcard .ptsline').count()) === 0);
  await page.context().close();
  page = await open('look=glass&page=kid&kid=2'); await tab(page, 'rewards');
  t = (await K(page).locator('.tabcard .stat').innerText()).replace(/\s+/g, ' ').trim();
  // (batch 41, R-058) his own stars are a purse of stars saved: the page's one jar is the family's
  ok('youngest: his stars are in My stars, saved in his purse', /stars? saved/.test(t) && !/jar/i.test(t) && (await K(page).locator('.hero .stat').count()) === 0, t);
  await page.context().close();
  // rank and the next unlock are in the studio (for a child who reads, and is not in older mode)
  for (const [kid, qs, want] of [[1, '', true], [0, '', true], [0, '&older=1', false], [2, '', false]]) { page = await open(`look=glass&page=kid&kid=${kid}&studio=1${qs}`);
    const s = K(page).locator('fh-studio'), n = await s.locator('.rankline .rank').count(), txt = n ? (await s.locator('.rankline').innerText()).replace(/\s+/g, ' ').trim() : '';
    ok(`studio, child ${kid}${qs}: rank ${want ? 'is shown here' : 'is not shown'}`, want ? n === 1 && /\d+ more to /.test(txt) : n === 0, txt);
    if (kid !== 2) ok(`studio, child ${kid}${qs}: the next unlock is here`, /Next unlock|Saving for/.test(await s.locator('.mirror').innerText()));
    await page.context().close(); } }

// 2. Now / Next is every child's default, "Show all" one tap away
for (const kid of [0, 1, 2]) { const page = await open(`look=glass&page=kid&kid=${kid}&nownext=1${kid === 2 ? '&unlock=5' : ''}`);
  ok(`child ${kid}: opens on Now / Next`, (await K(page).locator('.focus').count()) === 1 && (await K(page).locator('.list').count()) === 0 && (await K(page).locator('.focus .label').first().innerText()).trim().toLowerCase() === 'now');
  if (kid === 2) ok('child 2 (picture mode, batch 13): a parent window is open first', await parentOpen(page));
  await K(page).getByRole('button', { name: /Show all/ }).click(); await page.waitForTimeout(300);
  ok(`child ${kid}: "Show all" is one tap away, and "One at a time" brings it back`, (await K(page).locator('.list').count()) === 1 && (await K(page).getByRole('button', { name: 'One at a time' }).count()) === 1);
  await K(page).getByRole('button', { name: 'One at a time' }).click(); await page.waitForTimeout(300);
  ok(`child ${kid}: back to Now / Next`, (await K(page).locator('.focus').count()) === 1);
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&nownext=1&sheet=settings&pane=children&skid=0');
  const sw = C(page).locator('fh-settings').getByRole('switch', { name: 'One job at a time' });
  ok('Settings: "One job at a time" starts on for a child who reads words', (await sw.getAttribute('aria-checked')) === 'true');
  await page.context().close(); }

// 2b. the second review's cut, items 8 and 9: every child's two buttons in one order (his week, then rewards); the youngest's job card
// has the morning board's large hollow circle, filled with a tick once done (Home Ground's Now card keeps its own "I did it!" alone);
// on a phone "Start with me" sits under the job's words, not over them
for (const [kid, want] of [[0, ['📅 My week', 'Rewards']], [1, ['📅 My week', 'Rewards']], [2, ['Coming up', 'My stars']]]) { const page = await open(`look=glass&page=kid&kid=${kid}&nownext=1`); // (batch 33: the gift gave its room to his number)
  // (batch 41) the youngest's two are pictures with their words under them: the words are read
  // (batch 33) the Rewards tab now carries his number ("Rewards · 120"): the order is read without it
  const tabs = await K(page).locator('.tab').evaluateAll((l) => l.map((b) => (b.querySelector('.pww') ?? b).textContent.trim().replace(/ · \d+$/, '')));
  ok(`child ${kid}: the two buttons read his week, then rewards`, JSON.stringify(tabs) === JSON.stringify(want), tabs);
  await page.context().close(); }
for (const look of ['glass', 'fridge', 'orbit', 'obsidian', 'sports']) { const page = await open(`look=${look}&page=kid&kid=2&unlock=5`);
  const r = await page.evaluate(`(() => { const k = ${kidEl}.shadowRoot, card = k.querySelector('.pic.big'), t = card.querySelector('.tick'), cs = getComputedStyle(t), b = t.getBoundingClientRect(), c = card.getBoundingClientRect(), z = b.width / t.offsetWidth;
    return { off: t.hasAttribute('data-off'), shown: cs.display !== 'none', w: Math.round(t.offsetWidth), ring: parseFloat(cs.borderTopWidth), fill: cs.backgroundColor, inside: b.left >= c.left && b.right <= c.right && b.top >= c.top && b.bottom <= c.bottom, z }; })()`);
  if (look === 'sports') ok('sports: the Now card keeps its own "I did it!" alone (no second circle)', r.off && !r.shown, r);
  else ok(`${look}: the youngest's Now card has a large hollow circle inside it`, r.off && r.shown && r.w >= 52 && r.ring >= 2.5 && /rgba\(0, 0, 0, 0\)|transparent/.test(r.fill) && r.inside, r);
  ok(`${look}: a parent window is open first (batch 13: his "Show all" is a parent's)`, await parentOpen(page));
  await K(page).getByRole('button', { name: /Show all/ }).click(); await page.waitForTimeout(300);
  const g = await page.evaluate(`(() => [...${kidEl}.shadowRoot.querySelectorAll('.pics .pic')].map((p) => ({ t: p.querySelector('.pt').textContent.trim(), done: p.classList.contains('done'), off: p.querySelector('.tick')?.hasAttribute('data-off'), tick: !!p.querySelector('.tick svg'), w: p.querySelector('.tick')?.offsetWidth })))()`);
  ok(`${look}: every picture card has the circle: hollow to do, filled with a tick when done`, g.length >= 2 && g.every((x) => x.done ? x.off === false && x.tick : x.off === true && !x.tick && x.w >= 44), g);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2'); const before = (await calls(page, 'todo')).length;
  await K(page).locator('.pic.big').click(); await page.waitForTimeout(500);
  ok('the whole card is still the button: a tap anywhere on it ticks the job', (await calls(page, 'todo')).length > before);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2');
  await K(page).locator('[data-act="jar-open"]').click(); await page.waitForTimeout(400);
  const heard = (await said(page)).join(' | ');
  // (batch 14b, R-038's default part) he hears a line of his own, with no count and no promise of a marble; the card still opens how it fills
  ok('the youngest hears the jar’s own line when he taps it, with no count', heard === 'This is the family jar. When it is full, we all get the treat.' && !/\d/.test(heard), heard);
  await page.context().close(); }
for (const kid of [0, 1]) { const page = await open(`look=glass&page=kid&kid=${kid}&nownext=1`, '16:20', { w: 390, h: 844 });
  const r = await page.evaluate(`(() => { const row = ${kidEl}.shadowRoot.querySelector('.job.big'), t = row.querySelector('.t').getBoundingClientRect(), p = row.querySelector('.play').getBoundingClientRect(), r = row.getBoundingClientRect();
    const hit = !(t.right <= p.left || p.right <= t.left || t.bottom <= p.top || p.bottom <= t.top); return { hit, under: p.top >= t.bottom - 1, inRow: p.right <= r.right + 0.5 && p.bottom <= r.bottom + 0.5 && t.right <= r.right + 0.5 }; })()`);
  ok(`phone, child ${kid}: "Start with me" no longer covers the job's title`, !r.hit && r.under && r.inRow, r);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=0&nownext=1', '16:20', { w: 1920, h: 1080 });
  const one = await page.evaluate(`(() => { const row = ${kidEl}.shadowRoot.querySelector('.job.big'), t = row.querySelector('.t').getBoundingClientRect(), p = row.querySelector('.play').getBoundingClientRect(); return Math.abs((t.top + t.bottom) / 2 - (p.top + p.bottom) / 2) < 12; })()`);
  ok('on the wall "Start with me" stays beside the title, on its line', one);
  await page.context().close(); }

// 3. older mode: plainer words, his week first, his "Talk to a parent" off the wall (since batch 75 the same page as his brother's: the faces and job pictures stay)
{ let page = await open('look=glass&page=kid&kid=0&nownext=1&older=1');
  const tabs = await K(page).locator('.tab').evaluateAll((l) => l.map((b) => [b.textContent.trim().replace(/ · \d+$/, ''), b.getAttribute('aria-pressed')]));
  ok('older: My week is the first tab and the one that is open', JSON.stringify(tabs) === JSON.stringify([['My week', 'true'], ['Rewards', 'false']]), tabs);
  // (batch 75) rewritten: older mode no longer takes the faces away; the card is every reader's, the faces and "Talk to a parent"
  ok('older (batch 75): the feelings faces, and “Talk to a parent” on his own card, as every reading child has', (await K(page).locator('.feel button').count()) === 5 && (await K(page).locator('.hero [data-act="talk"]').count()) === 1 && (await K(page).locator('[data-private]').count()) === 0);
  await K(page).getByRole('button', { name: /Show all/ }).click(); await page.waitForTimeout(300);
  const secs = await K(page).locator('.sec').evaluateAll((l) => l.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  ok('older: plain section names (no "surprises along the way")', secs.length >= 2 && secs.every((x) => !/just what we do|surprises|fill the jar|Growing/.test(x)), secs);
  // (batch 75) rewritten: his rows have their small pictures, as his brother's do; his tabs stay words
  ok('older: no emoji in his tabs', !/\p{Emoji_Presentation}/u.test(tabs.join('')));
  await K(page).locator('[data-act="talk"]').click(); await page.waitForTimeout(400);
  const note = await calls(page, 'persistent_notification.create');
  ok('older: “Talk to a parent” leaves a note in Home Assistant', note.length === 1 && /Riley would like a chat/.test(note[0]), note);
  ok('older: it says so, plainly', /Nothing shows on the wall/.test((await K(page).locator('.toast').innerText()).trim()));
  await C(page).locator('nav.dock [data-nav="home"]').click(); await page.waitForTimeout(500);
  ok('older: nothing about it appears on the shared pages', (await C(page).locator('.cap[data-kind="chat"]').count()) === 0);
  await page.context().close();
  // the younger two keep the faces, and their note still shows as a chip for the parents
  page = await open('look=glass&page=kid&kid=1');
  ok('not older: the feelings faces stay', (await K(page).locator('.feel button').count()) === 5 && (await K(page).locator('.feelcard[data-private]').count()) === 0);
  await K(page).getByRole('button', { name: 'sad' }).click(); await page.waitForTimeout(250); await K(page).getByRole('button', { name: /Chat later/ }).click(); await page.waitForTimeout(300);
  await C(page).locator('nav.dock [data-nav="home"]').click(); await page.waitForTimeout(500);
  ok('not older: the parents’ chip still appears', (await C(page).locator('.cap[data-kind="chat"]').count()) === 1);
  await page.context().close();
  // Settings can switch it
  page = await open('look=glass&page=planner&sheet=settings&pane=children&skid=0');
  const sv = C(page).locator('fh-settings'), sw = sv.getByRole('switch', { name: 'Older mode' });
  const before = await sw.getAttribute('aria-checked'); await sw.click(); await page.waitForTimeout(250);
  const drafted = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._draft.kids[0].older);
  ok('Settings, Children: "Older mode" is a switch, off until chosen', before === 'false' && (await sw.getAttribute('aria-checked')) === 'true' && drafted === true, { before, drafted });
  await page.context().close(); }

// 4. the youngest: Coming up is three pictures with sleeps
for (const [w, h] of [[1920, 1080], [1280, 800], [1024, 768]]) { const page = await open('look=glass&page=kid&kid=2', '16:20', { w, h }); await tab(page, 'week');
  const r = await page.evaluate(`(() => { const k = ${kidEl}.shadowRoot, body = k.querySelector('.tabbody').getBoundingClientRect(), card = k.querySelector('.tabcard').getBoundingClientRect();
    return { rows: k.querySelectorAll('.wk').length, pics: [...k.querySelectorAll('.soonpic')].map((b) => { const r = b.getBoundingClientRect(); return { label: b.getAttribute('aria-label'), pic: b.querySelector('.e').textContent.trim(), moons: b.querySelectorAll('.moons span').length, sun: b.querySelector('.moons').textContent.includes('☀'), words: b.querySelector('.sl').textContent.trim(), inside: r.bottom <= card.bottom + 0.5 && r.top >= card.top - 0.5 && r.right <= body.right + 0.5, h: Math.round(r.height), w: Math.round(r.width) }; }) }; })()`);
  ok(`${w}x${h}: Coming up is pictures, not a list of words`, r.rows === 0 && r.pics.length === 3 && r.pics.every((p) => p.pic && p.pic !== '📅'), r.pics.map((p) => p.pic + ' ' + p.label));
  ok(`${w}x${h}: one moon for each sleep (a sun for today)`, r.pics.every((p) => { const n = Number(/(\d+) sleep/.exec(p.label)?.[1] ?? 0); return n ? p.moons === n && p.words === `${n} sleep${n > 1 ? 's' : ''}` : p.sun && p.words === 'Today'; }), r.pics.map((p) => `${p.words}:${p.moons}`));
  ok(`${w}x${h}: all three are in view, each big enough to tap`, r.pics.every((p) => p.inside && p.h >= 60 && p.w >= 60), r.pics.map((p) => `${p.w}x${p.h} ${p.inside}`));
  if (w === 1920) { await K(page).locator('.soonpic').nth(0).click(); /* (23 Nov: the preview's bin event is collection morning, gone by 4:20 pm, so Wednesday's Kindy is first) */ await page.waitForTimeout(250); const s = await said(page); ok('a tap reads it out', s.some((x) => /^Kindy\. 1 sleep\.$/.test(x)), s.slice(-2)); }
  await page.context().close(); }

// 5. Ask by child
{ // not set for anyone: Ask opens for anyone, as it always did
  let page = await open('look=glass&page=planner'); await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(500);
  ok('Ask not set by child: it opens straight away, the full helper, with no clock', (await C(page).locator('.askwho').count()) === 0 && (await C(page).locator('fh-chat .send').count()) === 1 && (await C(page).locator('fh-chat .left').count()) === 0);
  await page.context().close();
  // set by child: a shared page asks who is asking
  page = await open('look=glass&page=planner&ask=1'); await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(500);
  let who = await C(page).locator('.askwho .whobtn').evaluateAll((l) => l.map((b) => b.innerText.trim()));
  ok('set by child, shared page: "Who is asking?" with each child and a parent', JSON.stringify(who) === JSON.stringify(['Riley', 'Charlie', 'Max', 'A parent']) && (await C(page).locator('fh-chat').count()) === 0, who);
  ok('the note about the helper is on the sheet from the start', (await C(page).locator('.chatsheet .ainote').innerText()).trim() === NOTE);
  const sz = await C(page).locator('.askwho .whobtn').evaluateAll((l) => l.map((b) => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }));
  ok('each face is a big target', sz.every((x) => x >= 120), sz);
  await C(page).locator('.askwho .whobtn', { hasText: 'Max' }).click(); await page.waitForTimeout(600);
  let chat = C(page).locator('fh-chat');
  ok('the youngest: pictures only (no field, no keys, no microphone)', (await chat.getAttribute('pics')) !== null && (await chat.locator('.send, .keys, .talk, .nomic').count()) === 0 && (await chat.locator('.starter').count()) === 6);
  ok('the youngest: the sheet says "Tap a picture."', /Tap a picture\./.test(await C(page).locator('.chatsheet .shead').innerText()));
  ok('his time for the day is shown', /15 min of Ask left today/.test(await chat.locator('.left').innerText()));
  await chat.locator('.starter').first().click(); await page.waitForTimeout(1200);
  ok('a picture still asks the helper', (await calls(page, 'ws.conversation/process')).length === 1 && (await chat.locator('.bubble').count()) >= 2);
  await page.context().close();
  // a parent goes through the PIN and has no clock
  page = await open('look=glass&page=planner&ask=1'); await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(500);
  await C(page).locator('.askwho .whobtn', { hasText: 'A parent' }).click(); await page.waitForTimeout(400);
  ok('a parent is asked for the PIN', (await C(page).locator('fh-pin').count()) === 1 && (await C(page).locator('fh-chat').count()) === 0);
  await pin(page); chat = C(page).locator('fh-chat'); await chat.locator('.send').waitFor({ timeout: 5000 }).catch(() => {});
  ok('then gets the full helper with no clock', (await chat.locator('.send').count()) === 1 && (await chat.locator('.left').count()) === 0 && (await chat.getAttribute('pics')) === null);
  await page.context().close();
  // on his own page it is his Ask, with no question about who
  page = await open('look=glass&page=kid&kid=2&ask=1'); await K(page).locator('[data-act="ask"]').click(); await page.waitForTimeout(600);
  ok('on the youngest’s page his button opens his pictures', (await C(page).locator('.askwho').count()) === 0 && (await C(page).locator('fh-chat[pics]').count()) === 1);
  await page.context().close();
  page = await open('look=glass&page=kid&kid=1&ask=1'); await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(600);
  ok('on the middle child’s page: the full helper, his 15 minutes', (await C(page).locator('fh-chat .send').count()) === 1 && (await C(page).locator('fh-chat[pics]').count()) === 0 && /15 min/.test(await C(page).locator('fh-chat .left').innerText()));
  await page.context().close();
  // off: no way in from his page, and he is not offered on a shared page
  page = await open('look=glass&page=kid&kid=2&ask=off');
  ok('Ask off for a child: no Ask button on his page, in the card or the header', (await K(page).locator('[data-act="ask"]').count()) === 0 && (await C(page).locator('header [data-act="ask"]').count()) === 0);
  await C(page).locator('nav.dock [data-nav="home"]').click(); await page.waitForTimeout(400); await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(500);
  who = await C(page).locator('.askwho .whobtn').evaluateAll((l) => l.map((b) => b.innerText.trim()));
  ok('Ask off for a child: he is not among the faces', JSON.stringify(who) === JSON.stringify(['Riley', 'Charlie', 'A parent']), who);
  await page.context().close();
  // the day's time: it counts down while his Ask is open, runs out kindly, and stays out until tomorrow
  page = await open('look=glass&page=kid&kid=0&ask=1&askmin=1'); await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(600); chat = C(page).locator('fh-chat');
  ok('a one-minute allowance starts at 1 min', /1 min of Ask left today/.test(await chat.locator('.left').innerText()));
  await page.clock.runFor(62_000); await page.waitForTimeout(400);
  ok('when it runs out, Ask says so', /No Ask time left today/.test(await chat.locator('.left').innerText()) && /That is all the Ask time for today/.test(await chat.locator('.bubble').last().innerText()));
  ok('…and nothing more can be asked', (await chat.locator('.starter:not([disabled])').count()) === 0 && (await chat.locator('.send .lead').isDisabled()));
  ok('…and it is said aloud', (await said(page)).some((x) => /That is all the Ask time for today/.test(x)));
  const before = (await calls(page, 'ws.conversation/process')).length;
  await page.evaluate(() => { const c = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-chat'); c._ask('Tell me a joke'); }); await page.waitForTimeout(900);
  ok('…even if asked another way', (await calls(page, 'ws.conversation/process')).length === before);
  await C(page).locator('.chatsheet').getByRole('button', { name: 'Close' }).click(); await page.waitForTimeout(400);
  await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(600);
  ok('opened again the same day: still out', /No Ask time left today/.test(await C(page).locator('fh-chat .left').innerText()));
  await C(page).locator('.chatsheet').getByRole('button', { name: 'Close' }).click(); await page.waitForTimeout(400);
  if (await C(page).locator('nav.dock[data-kid]').count()) { await C(page).locator('nav.dock [data-nav="home"]').click(); await page.waitForTimeout(400); } await C(page).locator('nav.dock .kidbtn').nth(1).click(); await page.waitForTimeout(500); await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(600);
  ok('his brother’s time is his own', /15 min of Ask left today/.test(await C(page).locator('fh-chat .left').innerText()));
  await page.context().close();
  // a wrong setting is refused with words
  page = await open('look=glass&page=planner');
  const bad = await page.evaluate(() => { const c = document.querySelector('family-hub-card'), cfg = JSON.parse(JSON.stringify(c._config)); const tryIt = (fn) => { const x = JSON.parse(JSON.stringify(cfg)); fn(x); try { document.createElement('family-hub-card').setConfig(x); return ''; } catch (e) { return String(e.message); } };
    return [tryIt((x) => { x.kids[0].ask = 'maybe'; }), tryIt((x) => { x.kids[0].ask_minutes = -5; }), tryIt((x) => { x.kids[0].rewards[0].weekly = 'often'; }), tryIt((x) => { x.kids[0].ask = 'pictures'; x.kids[0].ask_minutes = 0; x.kids[0].rewards[0].weekly = 2; })]; });
  ok('a wrong ask, ask_minutes or weekly is refused in plain words; right ones pass', /pictures, full or off/.test(bad[0]) && /ask_minutes/.test(bad[1]) && /weekly/.test(bad[2]) && bad[3] === '', bad);
  await page.context().close();
  // Settings, Children
  page = await open('look=glass&page=planner&sheet=settings&pane=children&skid=2'); const sv = C(page).locator('fh-settings'), card = sv.locator('[data-card="ask"]');
  const on = await card.getByRole('group', { name: 'Ask' }).locator('[aria-pressed="true"]').innerText();
  ok('Settings, Children: a child who cannot read starts on "Pictures only"', on.trim() === 'Pictures only', on);
  await card.getByRole('group', { name: 'Ask' }).getByRole('button', { name: 'Off' }).click(); await page.waitForTimeout(250);
  const d = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._draft.kids[2].ask);
  ok('Settings, Children: choosing sets it for that child, and Off hides the minutes', d === 'off' && (await card.getByRole('group', { name: 'Ask time a day' }).count()) === 0 && /first asks who is asking/.test(await card.locator('.shint').innerText()), d);
  await page.context().close(); }

// 6. the note about the helper is read aloud the first time each day
{ const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true });
  let page = await open('look=glass&page=planner', '16:20', { ctx }); await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(600);
  ok('first use today: the note is read aloud', (await said(page)).filter((x) => x === NOTE).length === 1, await said(page));
  await C(page).locator('.chatsheet').getByRole('button', { name: 'Close' }).click(); await page.waitForTimeout(400); await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(600);
  ok('second use today: not again', (await said(page)).filter((x) => x === NOTE).length === 1);
  await page.close();
  /* 8:50, not 7:10: a school morning has no Ask (0.38.26), since 0.38.30 until the window's end (8:45 in the preview) */ page = await open('look=glass&page=planner', '2026-11-11T08:50:00+08:00', { ctx }); await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(600);
  ok('the next day: read aloud again', (await said(page)).filter((x) => x === NOTE).length === 1, await said(page));
  await page.close();
  // by child: each hears it on his own first use
  /* (batch 28, R-046) 8:55, not 7:20: no Ask on his page in the school morning's hold */ page = await open('look=glass&page=kid&kid=2&ask=1', '2026-11-11T08:55:00+08:00', { ctx }); await K(page).locator('[data-act="ask"]').click(); await page.waitForTimeout(600);
  ok('set by child: the youngest hears it on his first use, though the panel was used already', (await said(page)).filter((x) => x === NOTE).length === 1);
  await ctx.close();
  // quiet hours set to silence the panel: it cannot be heard, so it is not counted as heard
  page = await open('look=glass&page=planner&quietmute=1', '20:40'); await page.clock.runFor(16_000); await page.waitForTimeout(300); await C(page).locator('header [data-act="ask"]').click(); await page.waitForTimeout(400); await pin(page); await page.waitForTimeout(400);
  const told = await page.evaluate(() => localStorage.getItem('fh-ask-told'));
  ok('while the panel is silenced for the night it is not counted as heard', (await C(page).locator('fh-chat').count()) === 1 && (await said(page)).filter((x) => x === NOTE).length === 0 && !/panel/.test(told ?? ''), told);
  await page.context().close(); }

// 7. the studio shows the next three locked things in each group
for (const [kid, qs] of [[1, ''], [0, '&painted=1'], [2, '']]) { const page = await open(`look=glass&page=kid&kid=${kid}&studio=1${qs}`); const s = K(page).locator('fh-studio'); const out = []; let hid = 0;
  const n = await s.locator('.tabs button').count();
  for (let i = 0; i < n; i++) { await s.locator('.tabs button').nth(i).click(); await page.waitForTimeout(200);
    const r = await s.evaluate((el) => { const r = el.shadowRoot; return { locked: r.querySelectorAll('.tile.locked').length, sw: r.querySelectorAll('.sw button.locked').length, more: r.querySelector('.cell.more')?.getAttribute('aria-label') ?? '', tiles: r.querySelectorAll('.tile').length }; });
    out.push(r); if (r.more) hid++; }
  ok(`studio, child ${kid}${qs}: no group shows more than three locked things (or three locked colours)`, out.every((r) => r.locked <= 3 && r.sw <= 3 && r.tiles >= 1), out.map((r) => `${r.locked}/${r.sw}`).join(' '));
  ok(`studio, child ${kid}${qs}: where more are hidden it says how many are still to come`, hid >= 1 && out.every((r) => !r.more || /^\d+ more to discover later$/.test(r.more)), out.map((r) => r.more).filter(Boolean));
  await page.context().close(); }
{ // what he is saving for stays in view however far off it is
  const page = await open('look=glass&page=kid&kid=1&studio=1');
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c.hass = { ...c.hass, states: { ...c.hass.states, 'input_text.charlie_goal': { entity_id: 'input_text.charlie_goal', state: 'mullet', attributes: {} } } }; }); await page.waitForTimeout(300);
  const s = K(page).locator('fh-studio'); const t = await s.locator('.tile.locked').evaluateAll((l) => l.map((b) => b.innerText.replace(/\s+/g, ' ').trim()));
  ok('studio: a far-off thing he is saving for is still shown', t.some((x) => /Mullet/.test(x)), t);
  await page.context().close(); }

// 8. a reward with a weekly limit
{ const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true });
  let page = await open('look=glass&page=kid&kid=0&weekly=1', '16:20', { ctx }); await tab(page, 'rewards');
  const row = () => K(page).locator('button.rw', { hasText: 'Extra screen time' }); // (batch 32: the question is a sheet of its own, also .rw)
  ok('before it is had: an ordinary reward', (await row().getAttribute('data-capped')) === null && /Spend 50/.test(await row().innerText()));
  await row().click(); await page.waitForTimeout(300); await K(page).locator('.rw.ask button').first().click(); await page.waitForTimeout(1200);
  ok('spent once', (await calls(page, 'script.fh_add_points.*-50')).length === 1, await calls(page, 'fh_add_points'));
  ok('then it says when it comes back', (await row().getAttribute('data-capped')) !== null && /Back Monday/.test(await row().innerText()) && /had this week\. Back on Monday/.test(await row().getAttribute('aria-label')), await row().innerText());
  await page.waitForTimeout(700); await row().click(); await page.waitForTimeout(400);
  ok('a tap explains, and spends nothing', /comes back on Monday/.test(await K(page).locator('.toast').innerText()) && (await K(page).locator('.rw.ask').count()) === 0 && (await calls(page, 'script.fh_add_points.*-50')).length === 1);
  ok('the other rewards are untouched', (await K(page).locator('.rw[data-capped]').count()) === 1);
  await page.close();
  page = await open('look=glass&page=kid&kid=0&weekly=1', '2026-11-13T16:20:00+08:00', { ctx }); await tab(page, 'rewards');
  ok('later the same week (this screen’s own note): still "Back Monday"', /Back Monday/.test(await row().innerText()));
  await page.close();
  page = await open('look=glass&page=kid&kid=0&weekly=1', '2026-11-16T07:00:00+08:00', { ctx }); await tab(page, 'rewards');
  ok('on Monday it is back', (await row().getAttribute('data-capped')) === null && !/Back Monday/.test(await row().innerText()), await row().innerText());
  await ctx.close();
  // the rewards list in Home Assistant counts too (another screen, or this one after its storage is cleared)
  page = await open('look=glass&page=kid&kid=0&weekly=1');
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'); return c.hass.callService('todo', 'add_item', { item: 'Riley: Extra screen time', description: '09/11/2026 · 50 pts' }, { entity_id: 'todo.rewards_owed' }); });
  await page.evaluate(`${kidEl}._loadOwed()`); await page.waitForTimeout(400); await tab(page, 'rewards');
  ok('a line in the rewards list from this week counts', /Back Monday/.test(await row().innerText()));
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'); return c.hass.callService('todo', 'add_item', { item: 'Riley: Pick the family movie', description: '02/11/2026 · 100 pts' }, { entity_id: 'todo.rewards_owed' }); });
  await page.context().close();
  page = await open('look=glass&page=kid&kid=0'); await tab(page, 'rewards');
  ok('with no limit set, nothing is capped', (await K(page).locator('.rw[data-capped]').count()) === 0);
  await page.context().close(); }

// 9. Settings, Rewards: "Once a week", and a drafted list that is not live until it is put live
{ let page = await open('look=glass&page=planner&sheet=settings&pane=rewards&skid=0'); let sv = C(page).locator('fh-settings');
  const once = sv.locator('[data-reward="0"] [data-act="weekly"]');
  ok('Settings, Rewards: no draft, no draft card', (await sv.locator('[data-card="rewards-draft"]').count()) === 0 && (await once.getAttribute('aria-pressed')) === 'false');
  await once.click(); await page.waitForTimeout(250);
  let d = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._draft.kids[0].rewards[0]);
  ok('"Once a week" sets the limit', d.weekly === 1 && (await once.getAttribute('aria-pressed')) === 'true', d);
  await once.click(); await page.waitForTimeout(250); d = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._draft.kids[0].rewards[0]);
  ok('…and takes it off again', d.weekly === undefined, d);
  await page.context().close();
  page = await open('look=glass&page=kid&kid=0&rwdraft=1'); await tab(page, 'rewards');
  const live = await K(page).locator('.rw .n').evaluateAll((l) => l.map((x) => x.textContent.trim()));
  ok('a drafted list is not on the child’s page', JSON.stringify(live) === JSON.stringify(['Extra screen time', 'Pick the family movie', 'Warhammer paint pot']), live);
  await page.context().close();
  page = await open('look=glass&page=planner&rwdraft=1&sheet=settings&pane=rewards&skid=0'); sv = C(page).locator('fh-settings');
  const names = () => sv.locator('.scard[data-list] .sitem input[aria-label$="name"]').evaluateAll((l) => l.map((x) => x.value));
  ok('Settings, Rewards: the draft is waiting, marked as not live', (await sv.locator('[data-card="rewards-draft"]').count()) === 1 && /not live yet/.test(await sv.locator('[data-card="rewards-draft"] h3').innerText()) && (await sv.locator('.scard[data-list]').getAttribute('data-list')) === 'draft');
  ok('…and it is the list being edited', JSON.stringify(await names()) === JSON.stringify(['Choose the bedtime story', 'Screen time, 20 minutes']), await names());
  ok('…with its weekly limit showing', (await sv.locator('[data-reward="1"] [data-act="weekly"]').getAttribute('aria-pressed')) === 'true');
  await sv.getByRole('group', { name: 'Which list' }).getByRole('button', { name: /Live now/ }).click(); await page.waitForTimeout(250);
  ok('the live list can be looked at beside it', (await names()).length === 3 && (await sv.locator('.scard[data-list]').getAttribute('data-list')) === 'live', await names());
  await sv.getByRole('group', { name: 'Which list' }).getByRole('button', { name: /Draft/ }).click(); await page.waitForTimeout(250);
  // an edit to the draft stays in the draft
  await sv.locator('[data-reward="0"] [data-act="weekly"]').click(); await page.waitForTimeout(250);
  let k = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._draft.kids[0]);
  ok('editing the draft leaves the live list alone', k.rewards_draft[0].weekly === 1 && k.rewards.length === 3 && k.rewards[0].name === 'Extra screen time' && k.rewards[0].weekly === undefined, k.rewards_draft);
  await sv.locator('[data-act="draft-live"]').click(); await page.waitForTimeout(300);
  k = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._draft.kids[0]);
  ok('"Put this draft live" makes it his list and removes the draft', k.rewards_draft === undefined && k.rewards.length === 2 && k.rewards[0].name === 'Choose the bedtime story' && k.rewards[0].weekly === 1 && k.rewards[1].weekly === 1 && (await sv.locator('[data-card="rewards-draft"]').count()) === 0, k.rewards);
  await sv.locator('[data-act="save"]').click(); await page.waitForTimeout(1200);
  const saved = await page.evaluate(() => { const c = document.querySelector('family-hub-card')._config.kids[0]; return { n: c.rewards.map((r) => r.name), draft: c.rewards_draft }; });
  ok('…and Save writes it to the dashboard', (await calls(page, 'ws.lovelace/config/save')).length === 1 && saved.n.length === 2 && saved.draft === undefined, saved);
  await page.context().close();
  page = await open('look=glass&page=planner&rwdraft=1&sheet=settings&pane=rewards&skid=0'); sv = C(page).locator('fh-settings');
  await sv.locator('[data-act="draft-drop"]').click(); await page.waitForTimeout(300);
  k = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._draft.kids[0]);
  ok('"Discard the draft" drops it and keeps the live list', k.rewards_draft === undefined && k.rewards.length === 3);
  await page.context().close(); }

// 10. the two leftovers from before Phase 1
for (const look of ['glass', 'fridge', 'orbit', 'sports']) for (const [w, h] of [[1920, 1080], [1280, 800], [1024, 768]]) { const page = await open(`look=${look}&page=planner`, '16:20', { w, h });
  const dock = await page.evaluate(() => { const out = {}; for (const b of document.querySelector('family-hub-card').shadowRoot.querySelectorAll('nav.dock .item')) { const rg = document.createRange(); const tn = [...b.childNodes].reverse().find((n) => n.textContent.trim()); rg.selectNodeContents(tn); out[b.textContent.trim()] = Math.round(rg.getBoundingClientRect().bottom * 10) / 10; } return out; });
  const v = Object.values(dock); ok(`${look} ${w}x${h}: the children’s names rest on the same line as every other dock label`, v.length >= 9 && Math.max(...v) - Math.min(...v) <= 0.5, `${Math.min(...v)}..${Math.max(...v)}`);
  await page.context().close(); }
{ const page = await open('look=sports&page=planner', '16:20', { w: 1024, h: 768 });
  const q = await page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('.quick')].map((b) => { const g = document.createRange(); g.selectNodeContents(b); const t = g.getBoundingClientRect(), o = b.getBoundingClientRect(); return { text: b.textContent.trim(), lines: Math.round(t.height / parseFloat(getComputedStyle(b).fontSize)), gap: Math.round(Math.min(t.left - o.left, o.right - t.right) * 10) / 10, fs: parseFloat(getComputedStyle(b).fontSize), h: Math.round(o.height) }; }));
  ok('Sports at 1024 x 768: the timer pills are 15 px, on one line, 6 px clear of the ring', q.length === 3 && q.every((x) => x.lines === 1 && x.gap >= 6 && x.fs >= 15 && x.h >= 44), q.map((x) => `${x.text} ${x.fs}px ${x.gap}`));
  await page.context().close(); }

// (batch 10, N6) on the eldest's own page his private 8:00 am event (&privev=1) reads "Private" beside its time, with no title and no place
{ const page = await open('look=glass&page=kid&kid=0&privev=1', '07:00'); if (await K(page).locator('.tab[data-tab="week"]').count()) await tab(page, 'week');
  const t = await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot; const names = [...r.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' ');
    return { row: [...r.querySelectorAll('.wk')].map((w) => w.textContent.replace(/\s+/g, ' ').trim()).find((x) => /Private/.test(x)) ?? '', all: `${r.textContent} ${names}`.replace(/\s+/g, ' ') }; });
  ok('batch 10: his own page shows his private event as "Private · 8:00 am", and holds neither its title nor its place', /Private · 8:00\s?am/.test(t.row) && !/orthodontist|smile studio|sample street/i.test(t.all), { row: t.row, leak: t.all.match(/orthodontist|smile studio|sample street/i)?.[0] ?? 'clean' });
  await page.context().close(); }

// (batch 12, R-052) one tap, one job. A picture-mode child's tick stays in the Now place for five seconds and a press on it is dropped;
// the next job listens once the place has gone 1.5 s with no press. A reader's Now card is deaf for 1.5 s, then the next job comes in (deaf for the page's 400 ms rise).
// The page's clock is paused, so every gap below is exact
{ const count = (page, list) => page.evaluate((list) => { const c = window.__calls ?? [], has = (re) => c.filter((x) => re.test(x)).length;
    return { tick: has(new RegExp(`^todo\\.update_item ${list} .*"status":"completed"`)), untick: has(new RegExp(`^todo\\.update_item ${list} .*"status":"needs_action"`)), pts: has(/^script\.fh_add_points /) }; }, list);
  const point = async (page, sel) => { const b = await K(page).locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const paused = async (qs, time) => { const page = await open(qs, time); await page.clock.pauseAt(new Date(`2026-11-10T${time}:20+08:00`)); await page.waitForTimeout(300); return page; };
  // taps at the given times (ms from the first), the clock moved exactly between them; returns the time of the last
  const taps = async (page, p, times, from = 0) => { let t = from; for (const at of times) { if (at > t) await page.clock.runFor(at - t); t = at; await page.mouse.click(p.x, p.y); await page.waitForTimeout(80); } return t; };
  const since = (a, b) => ({ tick: b.tick - a.tick, untick: b.untick - a.untick, pts: b.pts - a.pts });
  // the youngest at bedtime, three jobs left
  let page = await paused('look=glass&page=kid&kid=2', '18:30'); let p = await point(page, '.focus .pic.big'), a = await count(page, 'todo.max_chores');
  let t = await taps(page, p, [0, 300, 1500, 2500, 4000]); let d = since(a, await count(page, 'todo.max_chores'));
  ok('batch 12, picture mode: taps at 0, 0.3, 1.5, 2.5 and 4 s on the Now card send exactly one tick and one points call', d.tick === 1 && d.pts === 1, d);
  ok('…and no un-tick: the held card is his picture, ticked', d.untick === 0 && (await K(page).locator('.focus .pic.big.done').count()) === 1, { ...d, held: await K(page).locator('.focus .pic.big.done').count() });
  // the hold ends at 5 s; a tap 1.4 s after that is dropped, and starts the quiet again; 1.5 s of quiet later one tap ticks
  t = await taps(page, p, [6400], t); d = since(a, await count(page, 'todo.max_chores'));
  const early = d.tick === 1;
  t = await taps(page, p, [7950], t); d = since(a, await count(page, 'todo.max_chores'));
  ok('…the next job: a tap 1.4 s after it arrives is dropped; after 1.5 s with no press, one tap ticks it', early && d.tick === 2 && d.pts === 2 && d.untick === 0, { early, ...d });
  await page.context().close();
  page = await paused('look=glass&page=kid&kid=2', '18:30'); p = await point(page, '.focus .pic.big'); a = await count(page, 'todo.max_chores');
  t = await taps(page, p, Array.from({ length: 21 }, (_, i) => i * 700)); d = since(a, await count(page, 'todo.max_chores'));
  const flurry = d.tick === 1 && d.pts === 1 && d.untick === 0;
  t = await taps(page, p, [t + 1600], t); d = since(a, await count(page, 'todo.max_chores'));
  ok('batch 12, picture mode: taps every 700 ms from 0 to 14 s at one point send exactly one tick and one points call (and 1.6 s after the last, one tap ticks the next)', flurry && d.tick === 2 && d.pts === 2, { flurry, ...d });
  await page.context().close();
  // the Next card is a second place to tap: since batch 13 it only reads (it says what comes after), so tapping it fast ticks nothing at all
  page = await paused('look=glass&page=kid&kid=2', '18:30'); p = await point(page, '.focus .pic.small'); a = await count(page, 'todo.max_chores');
  await taps(page, p, [0, 300, 700, 1100]); d = since(a, await count(page, 'todo.max_chores'));
  ok('batch 13, picture mode: four fast taps on the Next card tick no job (Next only reads)', d.tick === 0 && d.pts === 0 && d.untick === 0, d);
  await page.context().close();
  // a reading child with one job at a time: his routine first, then the job worth points comes into the Now place
  page = await paused('look=glass&page=kid&kid=0&nownext=1', '16:20'); p = await point(page, '.focus .job.big .check');
  await page.mouse.click(p.x, p.y); await page.waitForTimeout(80); await page.clock.runFor(2500); await page.waitForTimeout(200);
  a = await count(page, 'todo.riley_chores');
  t = await taps(page, p, [0, 300]); d = since(a, await count(page, 'todo.riley_chores'));
  ok('batch 12, a reader one at a time: taps at 0 and 0.3 s send one tick and one points call', d.tick === 1 && d.pts === 1 && d.untick === 0, d);
  t = await taps(page, p, [1600, 2500], t); d = since(a, await count(page, 'todo.riley_chores'));
  ok('…a tap at 1.6 s (the next job rising) is dropped, and a tap at 2.5 s sends the second pair', d.tick === 2 && d.pts === 2 && d.untick === 0, d);
  await page.context().close(); }

// (batch 15, R-050) a PIN pad small hands can leave: on the youngest's page a press on a done job, of any length, opens nothing; a parent
// takes a tick back by holding the Undo arrow at the top of his page (1.5 s, or Enter on it), which opens a pad that says nothing; the right
// PIN opens his list for the visit, where a hold on a done job takes it back with no second pad. The page's clock is paused for every hold
{ const pads = (page) => C(page).locator('fh-pin:not([data-pass])').count();
  // a block that stops (an element missing, as on a build without the batch) prints one FAIL line naming it, and the next block carries on
  const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`batch 15: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const ARROW = 'fh-kid [data-act="undo-hold"]';
  const paused = async (qs, time, o = {}) => { const page = await open(qs, time, o); await page.clock.pauseAt(new Date(`2026-11-10T${time}:20+08:00`)); await page.waitForTimeout(300); return page; };
  const hold = async (page, sel, ms) => { const b = await C(page).locator(sel).first().boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.clock.runFor(ms); await page.waitForTimeout(120); await page.mouse.up(); await page.waitForTimeout(200); };
  const tickOne = async (page) => { await K(page).locator('.focus .pic.big').click(); await page.waitForTimeout(150); await page.clock.runFor(6000); await page.waitForTimeout(300); };
  const ticks = (page) => page.evaluate(() => { const c = window.__calls ?? []; return { untick: c.filter((x) => /^todo\.update_item todo\.max_chores .*"status":"needs_action"/.test(x)).length, tick: c.filter((x) => /^todo\.update_item todo\.max_chores .*"status":"completed"/.test(x)).length, any: c.length }; });
  // every morning job ticked through Home Assistant (as another screen would, so no tick of his is fresh), then "See what I did": his done jobs in a list
  await step('a press on a done job', async () => { const page = await paused('look=glass&page=kid&kid=2', '09:30');
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid');
      for (const x of k._block().routineNow) await c.hass.callService('todo', 'update_item', { item: x.uid, status: 'completed' }, { entity_id: 'todo.max_chores' }); });
    await page.clock.runFor(2000); await page.waitForTimeout(300);
    await K(page).locator('.seedone').click(); await page.waitForTimeout(300); await page.evaluate(() => { window.__calls = []; window.__said = []; });
    await hold(page, 'fh-kid .pics .pic.done', 2500); const t = await ticks(page);
    ok('batch 15: in picture mode on a locked wall a 2,500 ms press on a done job’s body shows no pad and takes nothing back', (await pads(page)) === 0 && t.untick === 0, { pads: await pads(page), ...t });
    await page.context().close(); });
  // one job ticked; six seconds on, the arrow is at the top of his page
  await step('the Undo arrow, its hold and his list', async () => { const page = await paused('look=glass&page=kid&kid=2', '18:30'); await tickOne(page); await page.evaluate(() => { window.__calls = []; window.__said = []; });
    const a = await C(page).locator(ARROW).evaluate((b) => ({ name: b.getAttribute('aria-label'), words: b.getRootNode().getElementById(b.getAttribute('aria-describedby'))?.textContent.trim(), pic: b.querySelector(':scope > svg:not(.uring) path')?.getAttribute('d') ?? '' })).catch(() => null);
    await C(page).locator(ARROW).click(); await page.waitForTimeout(200); const msg = (await K(page).locator('.says .toast').innerText().catch(() => '')).trim(), t = await ticks(page);
    ok('batch 15: a tap on the Undo arrow shows no pad, sends no call and shows “Hold to undo.”', !!a && (await pads(page)) === 0 && t.any === 0 && msg === 'Hold to undo.', { arrow: !!a, pads: await pads(page), calls: t.any, msg });
    await page.clock.runFor(3500); await hold(page, ARROW, 1200);
    ok('batch 15: a 1,200 ms press on the Undo arrow shows no pad', (await pads(page)) === 0, await pads(page));
    await page.clock.runFor(3500); await page.evaluate(() => { window.__said = []; }); await hold(page, ARROW, 1600); const p1 = await pads(page), s1 = await said(page);
    const cancelPic = await C(page).locator('fh-pin [data-act="pin-cancel"] svg path').first().getAttribute('d').catch(() => '');
    const prop = await C(page).locator('fh-pin').evaluate((p) => ({ kid: p.kid, quiet: p.quiet, strict: p.strict })).catch(() => null);
    ok('batch 15: the arrow’s pad is his (the property), says nothing (opened by a hold), and is strict (it opens no window)', !!prop && prop.kid && prop.quiet && prop.strict, prop);
    ok('batch 15: a 1,600 ms hold on the Undo arrow shows one pad and hands no line to the voice', p1 === 1 && s1.length === 0, { pads: p1, said: s1 });
    ok('batch 15: the arrow’s name holds “Undo” (its words: “Hold to undo”), and its picture differs from the pad’s cancel', /Undo/.test(a?.name ?? '') && a?.words === 'Hold to undo' && !!a?.pic && !!cancelPic && a.pic !== cancelPic, { ...a, cancelPic });
    await pin(page); await page.clock.runFor(400); await page.waitForTimeout(300);
    const list = await K(page).locator('.pics .pic').count(), arrowGone = (await C(page).locator(ARROW).count()) === 0;
    await page.evaluate(() => { window.__calls = []; }); await hold(page, 'fh-kid .pics .pic.done', 1600); await page.clock.runFor(2000); await page.waitForTimeout(300); const t2 = await ticks(page);
    ok('batch 15: after the PIN his list is open, and a hold on a done job takes it back with no second pad (and the hold’s own click does not tick it again)', list >= 3 && arrowGone && t2.untick === 1 && t2.tick === 0 && (await pads(page)) === 0, { list, arrowGone, untick: t2.untick, tick: t2.tick, pads: await pads(page) });
    await page.context().close(); });
  // Enter on the focused arrow does what the hold does
  await step('Enter on the arrow', async () => { const page = await paused('look=glass&page=kid&kid=2', '18:30'); await tickOne(page);
    await C(page).locator(ARROW).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    ok('batch 15: Enter on the focused Undo arrow shows the pad', (await pads(page)) === 1, await pads(page));
    await page.context().close(); });
  // a big reward on his page: the tap says its own line, so the pad it opens is his and says nothing more
  await step('a big reward', async () => { const page = await paused('look=glass&page=kid&kid=2', '16:20');
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), cfg = structuredClone(c._config); cfg.kids[2].rewards = [{ name: 'Big treat', cost: 60 }]; c.setConfig(cfg); await c.updateComplete; window.__said = []; }); await page.waitForTimeout(400);
    await K(page).locator('.tab[data-tab="rewards"]').click(); await page.waitForTimeout(300); await page.evaluate(() => { window.__said = []; });
    await C(page).getByRole('button', { name: /Big treat/ }).first().click(); await page.waitForTimeout(300);
    const prop = await C(page).locator('fh-pin').evaluate((p) => ({ kid: p.kid, quiet: p.quiet })).catch(() => null), s = await said(page);
    ok('batch 15: a big reward on his page opens a pad that is his and says nothing more (the tap said “Big treat. Ask a parent.”)', !!prop && prop.kid && prop.quiet && s.length === 1 && s[0] === 'Big treat. Ask a parent.', { prop, said: s });
    await page.context().close(); });
  // under reduced motion the ring is drawn in four steps, and the hold still ends at 1.5 s
  await step('the ring under reduced motion', async () => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true, reducedMotion: 'reduce' });
    const page = await paused('look=glass&page=kid&kid=2', '18:30', { ctx }); await tickOne(page);
    const b = await C(page).locator(ARROW).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
    await page.clock.runFor(700); await page.waitForTimeout(150);
    const ring = await C(page).locator(`${ARROW} .uring .arc`).evaluate((c) => parseFloat(getComputedStyle(c).strokeDashoffset)).catch(() => NaN);
    await page.clock.runFor(750); await page.waitForTimeout(150); const at1450 = await pads(page);
    await page.clock.runFor(100); await page.waitForTimeout(250); const at1550 = await pads(page); await page.mouse.up();
    ok('batch 15: under reduced motion the ring at 700 ms is one of its four steps (a quarter filled), and the hold ends at 1.5 s (no pad at 1,450 ms, one at 1,550)', Math.abs(ring - 0.75) < 0.01 && at1450 === 0 && at1550 === 1, { ring, at1450, at1550 });
    await ctx.close(); });
  // a phone in WebKit: a long press on the arrow selects nothing and opens no menu (headless WebKit has no press-and-hold menu, so the
  // line reads what stops them: the callout and the selection set to none, and a contextmenu event prevented)
  await step('the arrow in WebKit at a phone’s size', async () => { const wk = await webkit.launch(); const ctx = await wk.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true, isMobile: true });
    const page = await open('look=glass&page=kid&kid=2', '18:30', { ctx }); await page.clock.pauseAt(new Date('2026-11-10T18:30:20+08:00')); await page.waitForTimeout(300);
    await K(page).locator('.focus .pic.big').click().catch(() => {}); await page.clock.runFor(6000); await page.waitForTimeout(400);
    // (desktop WebKit does not compute -webkit-touch-callout, an iOS property: there the line reads the arrow's own declared rule)
    const r = await C(page).locator(ARROW).evaluate((b) => { const cs = getComputedStyle(b), ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true }); b.dispatchEvent(ev);
      // (it drops the property from its style sheets too, so the rule is read from the element's own style text)
      const declared = () => { const txt = (customElements.get('fh-kid').elementStyles ?? []).map((x) => x.cssText ?? '').join('\n'), m = /\n\s*\.undo \{([^}]*)\}/.exec(txt); return /-webkit-touch-callout:\s*none/.test(m?.[1] ?? '') ? 'none' : ''; };
      return { callout: CSS.supports('-webkit-touch-callout', 'none') ? cs.getPropertyValue('-webkit-touch-callout') : declared(), select: cs.getPropertyValue('-webkit-user-select') || cs.userSelect, prevented: ev.defaultPrevented }; }).catch((e) => ({ err: String(e).slice(0, 80) }));
    ok('batch 15: at 390 × 844 in WebKit the arrow’s touch callout and selection are both “none”, and a contextmenu event on it is prevented', r.callout === 'none' && r.select === 'none' && r.prevented === true, r);
    await ctx.close(); await wk.close(); });
  {
    // WebKit reports a ResizeObserver loop as a console error on this page; it is the browser's notice, not the card's fault
    for (let i = errs.length - 1; i >= 0; i--) if (/^ResizeObserver loop completed/.test(errs[i])) errs.splice(i, 1); } }

// (batch 41, R-058) the stars a tick really adds, worked out from his points before it: the youngest's star is set to 20 points here, so
// each of his 10-point jobs is worth exactly half a star; he starts on 40 points (two whole stars)
const half = async (page, { pts = 40, jobs = { 'Wash hands': 'needs_action' }, desc = {} } = {}) => page.evaluate(async ([pts, jobs, desc]) => {
  const c = document.querySelector('family-hub-card'), cfg = JSON.parse(JSON.stringify(c._config)); cfg.kids[2].star = 20; c.setConfig(cfg); await c.updateComplete;
  await new Promise((r) => setTimeout(r, 200)); const k = c.shadowRoot.querySelector('fh-kid');
  for (const x of k._chores) { if (jobs[x.summary]) await c.hass.callService('todo', 'update_item', { item: x.uid, status: jobs[x.summary] }, { entity_id: 'todo.max_chores' });
    if (desc[x.summary] !== undefined) await c.hass.callService('todo', 'update_item', { item: x.uid, description: desc[x.summary] }, { entity_id: 'todo.max_chores' }); }
  await c.hass.callService('input_number', 'set_value', { value: pts }, { entity_id: 'input_number.max_points' });
  await new Promise((r) => setTimeout(r, 400)); window.__said = []; }, [pts, jobs, desc]);
const nowName = (page) => page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelector('.pic.now .pt')?.textContent.trim() ?? '');
const tickNow = async (page) => { await page.evaluate(() => { window.__said = []; }); await K(page).locator('.pic.now').click(); await page.waitForTimeout(400); await page.clock.runFor(8000); await page.waitForTimeout(200); return said(page); };
const purse = (page) => page.evaluate(async () => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); k._tab = 'rewards'; k._tabPicked = true; await k.updateComplete;
  const t = k.shadowRoot.querySelector('.tabcard .stat')?.textContent.replace(/\s+/g, ' ').trim() ?? ''; k._tab = 'week'; await k.updateComplete; return t; });
{ const page = await open('look=glass&page=kid&kid=2&calm=1'); await half(page);
  const tile = await page.evaluate(() => { const s = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelector('.pic.now .stars');
    return s ? { whole: s.querySelectorAll(':scope > svg.sstar.lit').length, part: s.querySelectorAll(':scope > svg.part').length, label: s.getAttribute('aria-label') } : null; });
  ok('41 (R-058): a job worth half a star draws no whole star on his card, and half of one', !!tile && tile.whole === 0 && tile.part === 1 && tile.label === 'Half a star', tile);
  const p0 = await purse(page), j1 = await nowName(page), s1 = await tickNow(page), j2 = await nowName(page), s2 = await tickNow(page), p1 = await purse(page);
  const n = (t) => Number((/(\d+) stars? (saved|in my jar)/.exec(t) ?? [])[1]);
  ok('41 (R-058): two half-star jobs ticked in a row: the first says “<job>. Done! Half a star!”, the second “<job>. Done! Here’s a star!”, and his purse shows one more star',
    s1.length === 1 && s1[0] === `${j1}. Done! Half a star!` && s2.length === 1 && s2[0].startsWith(`${j2}. Done! Here’s a star!`) && !/Half/.test(s2[0]) && n(p1) === n(p0) + 1, { j1, s1, j2, s2, p0, p1 });
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2&calm=1'); await half(page, { desc: { 'Toys away': '@routine @after' } });
  const j = await nowName(page), s = await tickNow(page);
  ok('41 (R-058, a guard since batch 14b): a job worth no points hands the voice a line with no star in it', j === 'Toys away' && s.length === 1 && s[0].startsWith('Toys away. Done!') && !/star/i.test(s[0]), { j, s });
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2&calm=1', '19:10'); await half(page, { jobs: {} });
  const j = await nowName(page), s = await tickNow(page);
  ok('41 (R-058, a guard): in wind-down a job that is not the last hands the voice a line with no star in it', !!j && s.length === 1 && s[0] === `${j}. Done!`, { j, s });
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2&calm=1');
  const t = await purse(page), tabs = await page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelectorAll('.tab')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
  const cal = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelector('.tab[data-tab="week"] .calpic text')?.textContent ?? '');
  ok('41 (R-058): My stars says “stars saved” and no jar; the Coming up tab holds no calendar emoji but the product’s calendar with today’s number',
    /\d+ stars? saved/.test(t) && !/jar/i.test(t) && tabs.every((x) => !/[📅🗓]/u.test(x)) && cal === '10', { t, tabs, cal });
  await page.context().close(); }

// ---- batch 16 (R-027): a take-back that would go below zero is not done ----
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`16 (R-027): ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const PTS = 'input_number.charlie_points';
  const setPts = (page, v, id = PTS) => page.evaluate(([id, v]) => document.querySelector('family-hub-card').hass.callService('input_number', 'set_value', { entity_id: id, value: v }), [id, v]);
  const pads = (page) => C(page).locator('fh-pin:not([data-pass])').count();
  const took = (page, re = /todo\.charlie_chores/) => page.evaluate((src) => { const c = window.__calls ?? [], r = new RegExp(src); return { untick: c.filter((x) => /^todo\.update_item /.test(x) && r.test(x) && /"status":"needs_action"/.test(x)).length, minus: c.filter((x) => /^script\.fh_add_points /.test(x) && /"points":-\d/.test(x)).length }; }, re.source);
  const row = (page) => K(page).locator('[data-uid]').filter({ hasText: 'Set the table' }).first();
  const msg = async (page) => (await K(page).locator('.says .toast').innerText().catch(() => '')).trim();
  const reason = (page) => C(page).locator('fh-pin:not([data-pass])').first().getAttribute('reason').catch(() => '');
  // his "Set the table" (10 points) ticked from Show all, then everything spent
  const ready = async (page) => { const all = K(page).locator('button').filter({ hasText: /Show all/ }).first(); if (await all.count()) { await all.click(); await page.waitForTimeout(300); }
    await row(page).click(); await page.waitForTimeout(600); await page.clock.runFor(2500); await setPts(page, 0); await page.waitForTimeout(300); await page.evaluate(() => { window.__calls = []; window.__said = []; }); };
  await step('no window', async () => { const page = await open('look=glass&page=kid&kid=1'); await ready(page);
    await row(page).click(); await page.waitForTimeout(500); const t = await took(page), done = /\bdone\b/.test(await row(page).getAttribute('class').catch(() => '') ?? ''), m = await msg(page), r = await reason(page);
    ok('16 (R-027): tick a 10-point job, spend everything, take it back inside ten minutes: no points call, no un-tick, the job stays ticked and “Those points are spent. Ask a parent.” shows', t.minus === 0 && t.untick === 0 && done && (m === 'Those points are spent. Ask a parent.' || r === 'Those points are spent. Ask a parent.'), { ...t, done, m, r });
    ok('16 (R-027): the PIN it offers is a strict pad (it opens no window and does not pass inside one)', (await pads(page)) === 1 && await C(page).locator('fh-pin:not([data-pass])').evaluate((p) => !!p.strict).catch(() => false), await pads(page));
    await page.context().close(); });
  await step('window open', async () => { const page = await open('look=glass&page=kid&kid=1&unlock=5'); const opened = await parentOpen(page); await ready(page);
    await row(page).click(); await page.waitForTimeout(500); const p1 = await pads(page), t1 = await took(page);
    ok('16 (R-027): with a parent window open, the take-back shows a pad and sends nothing until the PIN', opened && p1 === 1 && t1.minus === 0 && t1.untick === 0, { opened, pads: p1, ...t1 });
    await pin(page); await page.waitForTimeout(600); const t2 = await took(page);
    ok('16 (R-027): with the PIN it goes through (one un-tick, one take-back of the points)', t2.untick === 1 && t2.minus === 1 && (await pads(page)) === 0, t2);
    await page.context().close(); });
  await step('after ten minutes', async () => { const page = await open('look=glass&page=kid&kid=1&unlock=5'); await ready(page); await page.clock.runFor(11 * 60_000); await page.waitForTimeout(300);
    const opened = await parentOpen(page); /* (W1) the window was opened on the planner, so his page is drawn afresh: his list is opened again */ { const all = K(page).locator('button').filter({ hasText: /Show all/ }).first(); if (await all.count()) { await all.click(); await page.waitForTimeout(300); } } await page.evaluate(() => { window.__calls = []; });
    let seen = 0; await row(page).click(); await page.waitForTimeout(400); seen += await pads(page);
    await pin(page); await page.waitForTimeout(600); const t = await took(page), after = await pads(page);
    ok('16 (R-027): after eleven minutes with the window open, exactly one pad between the tap and the un-tick', opened && seen === 1 && after === 0 && t.untick === 1, { opened, seen, after, ...t });
    await page.context().close(); });
  await step('a parent’s own screen', async () => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); await ctx.addInitScript(() => { localStorage.setItem('fh-parent-device', '1'); });
    const page = await open('look=glass&page=kid&kid=1', '16:20', { ctx }); await ready(page); await row(page).click(); await page.waitForTimeout(500); const t = await took(page), m = await msg(page);
    ok('16 (R-027, the break-it review): on a parent’s own screen the take-back goes through, and the parent is not told to ask a parent', t.untick === 1 && t.minus === 1 && !/spent/.test(m) && (await pads(page)) === 0, { ...t, m });
    await ctx.close(); });
  await step('under zero', async () => { const page = await open('look=glass&page=kid&kid=1'); await setPts(page, -10); await page.waitForTimeout(400); await tab(page, 'rewards').catch(() => {});
    const t = (await K(page).locator('.ptsline').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
    ok('16 (R-027): a balance under zero shows as none, never a minus', !!t && !/-\s?\d|−/.test(t) && !/\b-?10 points/.test(t), t);
    await page.context().close(); });
  await step('the youngest', async () => { const page = await open('look=glass&page=kid&kid=2&unlock=5', '18:30');
    // the window is opened before the clock is paused (a sheet's move never ends on a paused clock); in it his list is open
    const opened = await parentOpen(page); await page.clock.pauseAt(new Date('2026-11-10T18:31:20+08:00')); await page.waitForTimeout(300);
    if (!(await K(page).locator('.pics .pic').count())) { const all = K(page).locator('button').filter({ hasText: /Show all/ }).first(); await all.click(); await page.waitForTimeout(300); }
    const first = K(page).locator('.pics .pic:not(.done)').first(), uid = await first.getAttribute('data-uid');
    await first.click(); await page.waitForTimeout(300); await page.clock.runFor(6000); await page.waitForTimeout(300);
    await setPts(page, 0, 'input_number.max_points'); await page.waitForTimeout(300); await page.evaluate(() => { window.__calls = []; window.__said = []; });
    const b = await K(page).locator(`.pics .pic[data-uid="${uid}"]`).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.clock.runFor(1600); await page.waitForTimeout(120); await page.mouse.up(); await page.waitForTimeout(300);
    const t = await took(page, /todo\.max_chores/), r = await reason(page), s = await said(page), m = await msg(page), words = [r, m, ...s].join(' | ');
    ok('16 (R-027): on the youngest’s page (a parent’s list in the window) nothing is taken back, and what is shown and spoken says “star”, never “point”', opened && t.untick === 0 && t.minus === 0 && /stars are spent/.test(words) && s.includes('Those stars are spent. Ask a parent.') && !/point/i.test(words), { opened, ...t, words });
    await page.context().close(); }); }
// ---- end batch 16 ----
// ---- batch 17 (R-059, R-060, R-062 and a line of R-036): evening words that are true ----
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`17: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  // his page's words as shown (the host's own innerText does not reach into its shadow root)
  const words = async (page, sel) => (sel ? (await K(page).locator(sel).count() ? await K(page).locator(sel).first().innerText() : '') : await K(page).evaluate((k) => [...k.shadowRoot.children].filter((e) => e.localName === 'div').flatMap((d) => [...d.children]).map((e) => e.innerText ?? '').join(' ')))
    .replace(/\s+/g, ' ').replace(/[‘’]/g, "'").trim();
  const setNum = (page, id, v) => page.evaluate(([id, v]) => document.querySelector('family-hub-card').hass.callService('input_number', 'set_value', { entity_id: id, value: v }), [id, v]);
  const tickNames = (page, list, names) => page.evaluate(async ([list, names]) => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid');
    for (const x of k._chores.filter((x) => names.includes(x.summary))) await c.hass.callService('todo', 'update_item', { item: x.uid, status: 'completed' }, { entity_id: list }); }, [list, names]);
  // R-059: half an hour after bedtime (the sample's 8:00 pm for both boys), with the two bedtime jobs unticked; each hour in its own browser context
  for (const [kid, qs, who] of [[0, '&older=1', 'the eldest (older mode)'], [1, '', 'the middle child']]) {
    await step(`R-059 8:35 pm, ${who}`, async () => { const page = await open(`look=glass&page=kid&kid=${kid}${qs}`, '20:35'); const t = await words(page);
      ok(`17 (R-059): 8:35 pm, ${who}, two bedtime jobs unticked: “Bedtime jobs” and “Start with me”, and no count, no “bed at”, no “Night time”`, /Bedtime jobs/.test(t) && /Start with me/.test(t) && !/left/.test(t) && !/bed at/.test(t) && !/Night time/.test(t), t.slice(0, 160));
      if (qs) ok('17 (R-059): 8:35 pm, older mode: no “See you in the morning”', !/See you in the morning/.test(t));
      await page.context().close(); });
    await step(`R-059 9:05 pm, ${who}`, async () => { const page = await open(`look=glass&page=kid&kid=${kid}${qs}`, '21:05'); const t = await words(page);
      ok(`17 (R-059): 9:05 pm (the night screen's start), ${who}: “Night time.”, the bedtime jobs still there to tick`, /Night time\./.test(t) && /Shower/.test(t) && !/left/.test(t), t.slice(0, 160));
      if (qs) ok('17 (R-059): 9:05 pm, older mode: no “See you in the morning”', !/See you in the morning/.test(t), t.slice(0, 160));
      await page.context().close(); }); }
  await step('R-059 after midnight, older mode', async () => { const page = await open('look=glass&page=kid&kid=0&older=1', '00:30'); const t = await words(page);
    ok('17 (R-059): 12:30 am, older mode: no “See you in the morning”', !/See you in the morning/.test(t), t.slice(0, 160)); await page.context().close(); });
  // R-060: at bedtime minus 30 minutes the shut Rewards card keeps his total, in his page's own unit, and the Studio says when it really opens
  await step('R-060 the eldest', async () => { const page = await open('look=glass&page=kid&kid=0', '19:30'); const t = await words(page), card = await words(page, '[data-act="rewards-shut"]');
    ok('17 (R-060): 7:30 pm, the eldest: “120 points. Rewards open again in the morning.” and “Studio opens after tomorrow’s jobs”, not “Studio opens in the morning”', t.includes('120 points. Rewards open again in the morning.') && t.includes("Studio opens after tomorrow's jobs") && !/Studio opens in the morning/.test(t) && !/wind-down/i.test(card), card);
    await page.context().close(); });
  await step('R-060 the youngest', async () => { const page = await open('look=glass&page=kid&kid=2', '19:00'); const t = await words(page), card = await words(page, '[data-act="rewards-shut"]');
    ok('17 (R-060): 7:00 pm, the youngest (picture mode): “8 stars. Rewards open again in the morning.”, no “points”, and “My look opens after tomorrow’s jobs”', t.includes('8 stars. Rewards open again in the morning.') && !/\bpoints?\b/.test(card) && t.includes("My look opens after tomorrow's jobs") && !/opens in the morning/.test(t), card);
    await page.context().close(); });
  // R-062: with exactly two jobs left (three ticked) the bar does not say "the last one"; at 6:25 pm the count says "left today"
  await step('R-062 the bar', async () => { const page = await open('look=glass&page=kid&kid=1', '16:20'); await tickNames(page, 'todo.charlie_chores', ['Unpack school bag', 'Homework', 'Feed the fish']); await page.waitForTimeout(600);
    const bar = await words(page, '.focus .later');
    ok('17 (R-062): two jobs left on the middle child’s Now / Next: the bar says “One more after this”, not “the last one”', /One more after this/.test(bar) && !/last one/.test(bar), bar);
    await page.context().close(); });
  await step('R-062 the evening count', async () => { const page = await open('look=glass&page=kid&kid=1', '18:25'); const h = await words(page, '.jobs');
    const head = h.split(/ Now /)[0];
    ok('17 (R-062): 6:25 pm, the middle child: the count says “left today”, not “afternoon”', /\d+ left today/.test(head) && !/afternoon/i.test(head), head.slice(0, 80));
    await page.context().close(); });
  // a line of R-036: a child who has earned before and has nothing now is saving again; one who never earned is ready to start (a guard)
  await step('R-036 the middle child', async () => { const page = await open('look=glass&page=kid&kid=1'); await setNum(page, 'input_number.charlie_points', 0); await page.waitForTimeout(400); await tab(page, 'rewards');
    const t = await words(page, '.tabcard .ptsline');
    ok('17 (R-036): the middle child at 0 points, having earned before: “0 points · saving again”, not “Ready to start”', t === '0 points · saving again', t); await page.context().close(); });
  await step('R-036 the youngest', async () => { const page = await open('look=glass&page=kid&kid=2'); await setNum(page, 'input_number.max_points', 0); await page.waitForTimeout(400); await tab(page, 'rewards');
    const t = await words(page, '.tabcard [data-act="purse"]');
    ok('17 (R-036): the youngest at 0 stars, having earned before: “0 stars · saving again”, and no “points”', /0 stars · saving again/.test(t) && !/\bpoints?\b/.test(t), t); await page.context().close(); });
  await step('R-036 the guard', async () => { const page = await open('look=glass&page=kid&kid=1'); await setNum(page, 'input_number.charlie_points', 0); await setNum(page, 'input_number.charlie_lifetime_points', 0); await page.waitForTimeout(400); await tab(page, 'rewards');
    const t = await words(page, '.tabcard .ptsline');
    ok('17 (R-036, a guard): a child who has never earned still reads “Ready to start”', /Ready to start/.test(t) && !/saving again/.test(t), t); await page.context().close(); }); }
// ---- end batch 17 ----

// ---- batch 37 (R-032): family jobs still count at dinner time ----
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`37: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const words = async (page, sel) => (sel ? (await K(page).locator(sel).count() ? await K(page).locator(sel).first().innerText() : '') : await K(page).evaluate((k) => [...k.shadowRoot.children].filter((e) => e.localName === 'div').flatMap((d) => [...d.children]).map((e) => e.innerText ?? '').join(' ')))
    .replace(/\s+/g, ' ').replace(/[‘’]/g, "'").trim();
  const line = (page) => K(page).locator('[data-act="famline"]');
  const chip = (page, name) => K(page).locator('[data-act="famline"] [data-uid]').filter({ hasText: name });
  const tickNames = (page, list, names) => page.evaluate(async ([list, names]) => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid');
    for (const x of k._chores.filter((x) => names.includes(x.summary))) await c.hass.callService('todo', 'update_item', { item: x.uid, status: 'completed' }, { entity_id: list }); }, [list, names]);
  const status = (page, name) => page.evaluate((name) => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.find((x) => x.summary === name)?.status, name);
  // sparks and bursts are counted as they are drawn (a spark lasts about half a second), never read afterwards
  const watchFx = (page) => page.evaluate(() => { window.__fx37 = []; const add = (n) => { if (n.nodeType !== 1) return; for (const e of [n, ...n.querySelectorAll('.spk-fx, .burst, .marble')]) if (e.matches('.spk-fx, .burst, .marble')) window.__fx37.push(e.classList.contains('burst') ? 'burst' : e.classList.contains('marble') ? 'marble' : e.dataset.kind ?? 'spark'); };
    const c = document.querySelector('family-hub-card').shadowRoot, k = c.querySelector('fh-kid').shadowRoot;
    for (const r of [c, k]) new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach(add); }).observe(r, { childList: true, subtree: true }); });
  // the sample's bedtime is 8:00 pm for both boys: wind-down from 7:00, half an hour before bed at 7:30
  await step('the line lists them', async () => { const page = await open('look=glass&page=kid&kid=0', '19:30'); const t = await words(page, '[data-act="famline"]');
    ok('37 (R-032): 7:30 pm, the eldest, two family jobs unticked: one quiet line lists each (“Unpack the dishwasher”, “Set the table”), no points shown (wind-down keeps no score)', /Did one of these today\? Tap it\./.test(t) && /Unpack the dishwasher/.test(t) && /Set the table/.test(t) && !/Tidy room/.test(t) && !/\+\d/.test(t), t);
    await page.context().close(); });
  await step('a tick in the line', async () => { const page = await open('look=glass&page=kid&kid=0', '19:30'); await watchFx(page);
    const n0 = await page.evaluate(() => (window.__fhSounds ?? []).length), j0 = await page.evaluate(`${kidEl}._jump`); await page.evaluate(() => { window.__calls = []; });
    await chip(page, 'Set the table').click(); await page.waitForTimeout(900);
    const pts = await calls(page, 'fh_add_points'), snd = await page.evaluate((n) => (window.__fhSounds ?? []).slice(n).map((l) => l.s), n0), fx = await page.evaluate(() => window.__fx37.splice(0)), j1 = await page.evaluate(`${kidEl}._jump`);
    // the control: a bedtime routine job ticked on the same page still draws its tick's spark, so the watcher sees sparks here
    await K(page).locator('.jobs .row', { hasText: 'Shower' }).click(); await page.waitForTimeout(600); const fx2 = await page.evaluate(() => window.__fx37);
    ok('37 (R-032): a tick in the line sends one points call that adds a marble (+10, jar 1), asks for no sound but the plain tap, and draws no spark, burst, flying marble or jump (a routine tick beside it draws its spark)', pts.length === 1 && /"points":10[,}]/.test(pts[0]) && /"jar":1/.test(pts[0]) && snd.length >= 1 && snd.every((x) => x === 'tap') && !fx.length && j1 === j0 && fx2.includes('tick'), { pts, snd, fx, jump: [j0, j1], control: fx2 });
    await page.context().close(); });
  await step('the count and the ring', async () => { const page = await open('look=glass&page=kid&kid=0', '19:30'); const h = await words(page, '.jobs'), ring = await K(page).locator('.jobs .ring').getAttribute('aria-label').catch(() => '');
    ok('37 (R-032, a guard): 7:30 pm, the count and the ring are the bedtime routine’s alone (“2 left”, “0 of 2 done”)', /Bedtime jobs: 2 left · bed at 8:00 pm/.test(h) && ring === '0 of 2 done', `${h.slice(0, 60)} | ${ring}`);
    await page.context().close(); });
  await step('one at a time', async () => { const page = await open('look=glass&page=kid&kid=1', '19:30'); const f = await words(page, '.focus');
    const nb = await K(page).locator('.focus .label', { hasText: 'Next' }).locator('xpath=following-sibling::*[1]').boundingBox(), lb = await line(page).boundingBox().catch(() => null);
    ok('37 (R-032): one job at a time, 7:30 pm: Now and Next are the bedtime routine’s (Shower, Teeth) and the family jobs’ line sits below Next', /^Now\b.*\bShower\b.*\bNext\b.*\bTeeth\b/i.test(f) && !/Feed the fish|Set the table/.test(f) && !!nb && !!lb && lb.y >= nb.y + nb.height - 1 && /Feed the fish/.test(await words(page, '[data-act="famline"]')), { f: f.slice(0, 60), nb, lb });
    await page.context().close(); });
  await step('all set for bed', async () => { const page = await open('look=glass&page=kid&kid=1', '19:30'); await tickNames(page, 'todo.charlie_chores', ['Shower', 'Teeth']); await page.waitForTimeout(800); const t = await words(page, '.jobs');
    ok('37 (R-032, a guard): the last bedtime job ticked with a family job still unticked: “All set for bed”', /All set for bed/.test(t) && await status(page, 'Feed the fish') === 'needs_action', t.slice(0, 120));
    await page.context().close(); });
  await step('taken back', async () => { const page = await open('look=glass&page=kid&kid=0', '19:30'); await chip(page, 'Unpack the dishwasher').click(); await page.waitForTimeout(600);
    const ticked = await status(page, 'Unpack the dishwasher'); await page.clock.runFor(2500); await page.evaluate(() => { window.__calls = []; });
    await chip(page, 'Unpack the dishwasher').click(); await page.waitForTimeout(800); const pts = await calls(page, 'fh_add_points');
    ok('37 (R-032): a tick made in the line is taken back with one tap inside ten minutes (one call, −10, a marble out)', ticked === 'completed' && await status(page, 'Unpack the dishwasher') === 'needs_action' && pts.length === 1 && /"points":-10[,}]/.test(pts[0]) && /"jar":-1/.test(pts[0]) && !(await K(page).locator('fh-pin').count()), { ticked, pts });
    await page.context().close(); });
  await step('night', async () => { const page = await open('look=glass&page=kid&kid=0', '21:05');
    ok('37 (R-032, a guard on main, which has no line): 9:05 pm (the night words): the family jobs’ line is not on the page', await line(page).count() === 0 && /Night time\./.test(await words(page)));
    await page.context().close(); }); }
// ---- end batch 37 ----
// ---- batch 31 (R-135, R-091 one part): "That did not happen", said one way where children read it ----
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`31: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  // words are compared after folding the typographic apostrophe and the no-break space (section 4)
  const fold = (s) => String(s ?? '').replace(/[’‘]/g, '\'').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const SHOW = { save: 'That didn’t save. Try again.', tick: 'That tick didn’t save, so it is not ticked.', spend: 'That didn’t go through. No points were spent.', spendPic: 'That didn’t go through. No stars were spent.', send: 'That didn’t send. Try again, or ask a parent.',
    slow: 'Not sure that went through. Look again in a minute.', points: 'That saved, but the points may not have. Ask a parent.', pointsPic: 'That saved, but the stars may not have. Ask a parent.', setup: 'Looks can’t be saved here yet. Ask a parent.' };
  const SAID = { save: 'That didn’t work. Try again, or ask a parent.', spend: 'That didn’t work. Your stars are safe. Ask a parent.', send: 'That didn’t send. Ask a parent.',
    slow: 'I’m not sure that worked. Ask a parent.', points: 'That worked, but your stars may not have. Ask a parent.', setup: 'I can’t keep your look yet. Ask a parent.' };
  const kidLine = async (page) => fold(await K(page).locator('.says .toast:not([data-closing])').innerText({ timeout: 1500 }).catch(() => ''));
  const studioLine = async (page) => fold(await K(page).locator('fh-studio .toast:not([data-closing])').innerText({ timeout: 1500 }).catch(() => ''));
  // the kept voice log (batch 14a): what was handed to the voice, not what was heard. Emptied before each failure
  const heard = (page) => page.evaluate(() => (window.__fhSaid ?? []).filter((l) => l.path !== 'repeat').map((l) => l.text));
  const forget = (page) => page.evaluate(() => { if (window.__fhSaid) window.__fhSaid.length = 0; window.__said = []; });
  // one service refused, as Home Assistant would refuse it; everything else goes through
  const refuse = (page, dom, svc) => page.evaluate(async ([dom, svc]) => { const c = document.querySelector('family-hub-card'), h = c.hass, real = h.callService;
    window.__realHass = h; c.hass = { ...h, callService: (d, s, data, t) => d === dom && s === svc ? Promise.reject(new Error('refused')) : real.call(h, d, s, data, t) }; await c.updateComplete; await new Promise((r) => setTimeout(r, 50)); }, [dom, svc]);
  const setPts = (page, id, v) => page.evaluate(async ([id, v]) => { const c = document.querySelector('family-hub-card'); await c.hass.callService('input_number', 'set_value', { entity_id: id, value: v }); await c.updateComplete; }, [id, v]);
  const readerJob = (page) => K(page).locator('.job.row[data-uid]').filter({ hasNot: page.locator('.done') }).first();
  // (the break-it review) one service that never answers, as a call Home Assistant has not answered after 12 s
  const hang = (page, dom, svc) => page.evaluate(async ([dom, svc]) => { const c = document.querySelector('family-hub-card'), h = c.hass, real = h.callService;
    window.__realHass = h; c.hass = { ...h, callService: (d, s, data, t) => d === dom && s === svc ? new Promise(() => {}) : real.call(h, d, s, data, t) }; await c.updateComplete; await new Promise((r) => setTimeout(r, 50)); }, [dom, svc]);
  const mend = (page) => page.evaluate(async () => { const c = document.querySelector('family-hub-card'); if (window.__realHass) c.hass = window.__realHass; await c.updateComplete; });
  // the card's own toast (the kept failures show there), and a tap at its middle
  const cardToast = async (page) => fold(await C(page).locator('.toasts .toast:not([data-closing]) span').first().innerText({ timeout: 1500 }).catch(() => ''));
  const tapCardToast = async (page) => { const r = await C(page).locator('.toasts .toast').first().boundingBox({ timeout: 2000 }).catch(() => null); if (r) await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(600); };
  const goHome = async (page) => { await page.clock.runFor(31000); await page.waitForTimeout(600); };

  // 1. one timer: a 15-word line on a child's page, from a tap, timed on the page's own clock (stood still from just before the tap), in its
  //    own browser context. The line: a reward had this week, its name six words: "You’ve had … this week. It comes back on Monday."
  await step('the reading time', async () => { const page = await open('look=glass&page=kid&kid=0');
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, kids: c._config.kids.map((k, i) => i === 0 ? { ...k, rewards: [{ name: 'Pick the film on Friday night', cost: 50, weekly: 1 }] } : k) }); await c.updateComplete; });
    await tab(page, 'rewards'); const row = K(page).locator('.rw', { hasText: 'Pick the film' });
    await row.click(); await page.waitForTimeout(300); await K(page).locator('.rw.ask [data-act="spend-yes"]').click(); await page.waitForTimeout(1500);
    await K(page).locator('.says .toast').click().catch(() => {}); await page.waitForTimeout(900);
    const t0 = await page.evaluate(() => Date.now()); await page.clock.pauseAt(t0 + 1000);
    { const r = await row.boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); } await page.waitForTimeout(200);
    const said = await kidLine(page), n = said.split(' ').length;
    await page.clock.runFor(6500); const at65 = await kidLine(page);
    ok('31 (R-135): on the page’s clock, a 15-word line from a tap is still on a child’s page 6.5 s after the tap', n === 15 && /comes back on/.test(said) && at65 === said, { n, said, at65 });
    await page.clock.runFor(800); await page.waitForTimeout(200);
    ok('31 (R-135, a guard): it has gone by 7.3 s (the card’s 450 ms a word)', (await K(page).locator('.says .toast').count()) === 0);
    await page.context().close(); });

  // 2. the search line: no page's _say holds a timer of its own; the shared floor is 4,500 or more
  await step('the search', async () => { const src = (f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
    const own = ['kid.ts', 'doodle.ts', 'studio.ts'].map((f) => { const m = /\n\s*(?:private\s+)?_say\s*\([^)]*\)[^{]*\{([^\n]*)/.exec(src(f)); return [f, m ? /setTimeout/.test(m[1]) : 'no _say']; });
    const floor = Number(/export const READ_FLOOR_MS\s*=\s*([\d_]+)/.exec(src('util.ts'))?.[1]?.replace(/_/g, '') ?? 0);
    ok('31 (R-135): no _say in kid.ts, doodle.ts or studio.ts holds a setTimeout, and the shared helper’s floor is 4,500 ms or more', own.every(([, t]) => t === false) && floor >= 4500, { own, floor });
    // (the break-it review) a failure is a key: no line handed to _say in the three files is a failure's own words or names a helper; and
    // every line Doodle and the Studio hand to _say is a sentence (it ends . ! or ?)
    const said = (f) => src(f).split('\n').filter((l) => /this\._say\(/.test(l) && !/private _say/.test(l));
    const free = ['kid.ts', 'doodle.ts', 'studio.ts'].flatMap((f) => said(f).filter((l) => /_say\([^;]*(?:didn’t|did not|couldn’t|could not|Couldn’t|Create |input_text|SLOW_SAY)/.test(l)).map((l) => `${f}: ${l.trim().slice(0, 90)}`));
    const lits = (l) => [...l.slice(l.indexOf('_say(')).matchAll(/'([^']*)'|`((?:[^`$]|\$\{[^}]*\})*)`/g)].map((m) => m[1] ?? m[2]).filter((t) => t !== '');
    const open = ['doodle.ts', 'studio.ts'].flatMap((f) => said(f).flatMap((l) => lits(l)).filter((t) => !/[.!?]$/.test(t.trim())).map((t) => `${f}: ${t}`));
    ok('31 (R-135, the break-it review): no line handed to _say on a child’s page, in the Studio or in Doodle is a failure’s own words or a helper’s name, and every line of Doodle’s and the Studio’s is a sentence', free.length === 0 && open.length === 0, { free, open }); });

  // 3. each failure on a child's page: its sentence shown; the youngest hears batch 14a's line; a reader's page hands the voice nothing
  await step('a tick, reader', async () => { const page = await open('look=glass&page=kid&kid=0'); await refuse(page, 'todo', 'update_item'); await forget(page);
    await readerJob(page).locator('.hit').first().click(); await page.waitForTimeout(500);
    const m = await kidLine(page), h = await heard(page);
    ok('31 (R-135): the eldest’s tick that did not save shows “That tick didn’t save, so it is not ticked.” and hands the voice nothing', m === fold(SHOW.tick) && h.length === 0, { m, h });
    await page.context().close(); });
  await step('a tick, youngest', async () => { const page = await open('look=glass&page=kid&kid=2'); await refuse(page, 'todo', 'update_item'); await forget(page);
    await K(page).locator('.pic.big').first().click(); await page.waitForTimeout(600);
    const m = await kidLine(page), h = await heard(page);
    ok('31 (R-135): the youngest’s tick that did not save shows the tick’s sentence and his voice is handed “That didn’t work. Try again, or ask a parent.”', m === fold(SHOW.tick) && h.length >= 1 && fold(h[h.length - 1]) === fold(SAID.save), { m, h });
    await page.context().close(); });
  await step('a save, reader', async () => { const page = await open('look=glass&page=kid&kid=0'); const row = readerJob(page), uid = await row.getAttribute('data-uid');
    await row.locator('.hit').first().click(); await page.waitForTimeout(400); await page.clock.runFor(2600);
    await refuse(page, 'todo', 'update_item'); await forget(page);
    await K(page).locator(`.job.row[data-uid="${uid}"] .hit`).first().click(); await page.waitForTimeout(500);
    const m = await kidLine(page), h = await heard(page);
    ok('31 (R-135): the eldest’s un-tick that did not save shows “That didn’t save. Try again.” and hands the voice nothing', m === fold(SHOW.save) && h.length === 0, { m, h });
    await page.context().close(); });
  await step('a spend, reader', async () => { const page = await open('look=glass&page=kid&kid=0'); await tab(page, 'rewards');
    await K(page).locator('.rw').filter({ hasText: 'Extra screen time' }).first().click(); await page.waitForTimeout(250);
    await refuse(page, 'script', 'fh_add_points'); await forget(page);
    await K(page).locator('.rw.ask [data-act="spend-yes"]').click(); await page.waitForTimeout(500);
    const m = await kidLine(page), h = await heard(page);
    ok('31 (R-135): the eldest’s spend that did not go through shows “That didn’t go through. No points were spent.” and hands the voice nothing', m === fold(SHOW.spend) && h.length === 0, { m, h });
    await page.context().close(); });
  await step('a spend, youngest', async () => { const page = await open('look=glass&page=kid&kid=2');
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, kids: c._config.kids.map((k, i) => i === 2 ? { ...k, rewards: [{ name: 'Sticker', cost: 20 }] } : k) }); await c.updateComplete; });
    await setPts(page, 'input_number.max_points', 100); await tab(page, 'rewards');
    await K(page).locator('.rw').filter({ hasText: 'Sticker' }).first().click(); await page.waitForTimeout(250);
    await refuse(page, 'script', 'fh_add_points'); await forget(page);
    await K(page).locator('.rw.ask [data-act="spend-yes"]').click(); await page.waitForTimeout(600);
    const m = await kidLine(page), h = await heard(page);
    ok('31 (R-135): the youngest’s spend that did not go through shows “That didn’t go through. No stars were spent.” and his voice is handed “That didn’t work. Your stars are safe. Ask a parent.”', m === fold(SHOW.spendPic) && h.length >= 1 && fold(h[h.length - 1]) === fold(SAID.spend), { m, h });
    await page.context().close(); });
  for (const [kid, who, pts] of [[0, 'eldest', 'input_number.riley_points'], [2, 'youngest', 'input_number.max_points']]) await step(`a send, ${who}`, async () => {
    const page = await open(`look=glass&page=kid&kid=${kid}&approve=1&shuffle=0`); await setPts(page, pts, 300); await tab(page, 'rewards');
    await K(page).locator('.rw').filter({ hasText: 'Pick the family movie' }).first().click(); await page.waitForTimeout(300);
    await page.evaluate(() => { window.__todoFail = 'todo.family_hub_asks'; }); await forget(page);
    await K(page).locator('.rw.ask[data-ask] [data-act="ask-send"]').click(); await page.waitForTimeout(600);
    const m = await kidLine(page), h = await heard(page);
    ok(`31 (R-135): the ${who}’s ask that did not send shows “That didn’t send. Try again, or ask a parent.”${kid === 2 ? ' and his voice is handed “That didn’t send. Ask a parent.”' : ' and hands the voice nothing'}`,
      m === fold(SHOW.send) && (kid === 2 ? h.length >= 1 && fold(h[h.length - 1]) === fold(SAID.send) : h.length === 0), { m, h });
    await page.context().close(); });

  // 4. the Studio: a save that failed, its sentence; still shown 4 s after it appears (running clock); said in the youngest's Studio only
  for (const [kid, who] of [[2, 'youngest'], [0, 'eldest']]) await step(`the Studio, ${who}`, async () => {
    const page = await open(`look=glass&page=kid&kid=${kid}&studio=1`); await refuse(page, 'input_text', 'set_value'); await forget(page);
    await K(page).locator('fh-studio button.primary').filter({ hasText: /Save my look|Done/ }).first().click();
    // (a busy machine: wait for the line itself, then time it from there)
    await K(page).locator('fh-studio .toast:not([data-closing])').waitFor({ timeout: 8000 }).catch(() => {}); await page.waitForTimeout(150);
    const m = await studioLine(page), h = await heard(page);
    await page.clock.runFor(4000); const m4 = await studioLine(page);
    ok(`31 (R-135): the ${who}’s Studio: a look that did not save shows “That didn’t save. Try again.”, still shown 4 s after it appears${kid === 2 ? ', and his voice is handed “That didn’t work. Try again, or ask a parent.”' : ', and the voice is handed nothing'}`,
      m === fold(SHOW.save) && m4 === fold(SHOW.save) && (kid === 2 ? h.length >= 1 && fold(h[h.length - 1]) === fold(SAID.save) : h.length === 0), { m, m4, h });
    await page.context().close(); });

  // 5. a failure where something was lost outlives the page: the panel gone home, the card keeps it until it is pressed
  await step('outlives the page', async () => { const page = await open('look=glass&page=kid&kid=0&home=30'); await refuse(page, 'todo', 'update_item');
    await readerJob(page).locator('.hit').first().click(); await page.waitForTimeout(500);
    await page.clock.runFor(31000); await page.waitForTimeout(600);
    const gone = (await C(page).locator('fh-kid').count()) === 0, t = await cardToast(page);
    ok('31 (R-135): a failed tick, the panel gone home (31 s): the planner shows the card’s own message, naming whose it was: “Riley: That tick didn’t save, so it is not ticked.”', gone && t === fold(`Riley: ${SHOW.tick}`), { gone, t });
    await page.clock.runFor(30000); await page.waitForTimeout(300);
    const still = await cardToast(page);
    await tapCardToast(page);
    ok('31 (R-135, R-091): it is still there 30 s later, and a tap on it closes it', still === fold(`Riley: ${SHOW.tick}`) && (await C(page).locator('.toasts .toast').count()) === 0, still);
    await page.context().close(); });

  // a failed tick that is put right meanwhile (here through Home Assistant, as another screen would) is not handed on: its words would be untrue
  await step('put right meanwhile', async () => { const page = await open('look=glass&page=kid&kid=0&home=30'); const row = readerJob(page), uid = await row.getAttribute('data-uid');
    await refuse(page, 'todo', 'update_item'); await row.locator('.hit').first().click(); await page.waitForTimeout(500);
    const was = await kidLine(page);
    await page.evaluate(async (uid) => { await window.__realHass.callService('todo', 'update_item', { item: uid, status: 'completed' }, { entity_id: 'todo.riley_chores' }); }, uid); await page.waitForTimeout(600);
    await page.clock.runFor(31000); await page.waitForTimeout(600);
    const gone = (await C(page).locator('fh-kid').count()) === 0, t = await C(page).locator('.toasts .toast').count();
    ok('31 (R-135): a failed tick (its line shown) put right meanwhile (the list now has it ticked) is not handed to the card when the page goes', was === fold(SHOW.tick) && gone && t === 0, { was, gone, t });
    await page.context().close(); });

  // 7. (the break-it review) a call given up after 12 s may still land: the line claims no outcome (not "No points were spent"), and the
  //    youngest hears a line that claims none either
  for (const [kid, who] of [[0, 'eldest'], [2, 'youngest']]) await step(`a spend given up, ${who}`, async () => { const page = await open(`look=glass&page=kid&kid=${kid}`);
    if (kid === 2) { await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, kids: c._config.kids.map((k, i) => i === 2 ? { ...k, rewards: [{ name: 'Sticker', cost: 20 }] } : k) }); await c.updateComplete; }); await setPts(page, 'input_number.max_points', 100); }
    await tab(page, 'rewards'); await K(page).locator('.rw').filter({ hasText: kid === 2 ? 'Sticker' : 'Extra screen time' }).first().click(); await page.waitForTimeout(250);
    await hang(page, 'script', 'fh_add_points'); await forget(page);
    // (batch 36: after 12 s the wait is said, and after 12 s more, with the line owed and the points not yet moved, the outcome is unknown)
    await K(page).locator('.rw.ask [data-act="spend-yes"]').click(); await page.waitForTimeout(300); await page.clock.runFor(12500); await page.waitForTimeout(400); await page.clock.runFor(12500); await page.waitForTimeout(600);
    const m = await kidLine(page), h = await heard(page);
    ok(`31 (the break-it review; batch 36): the ${who}’s spend Home Assistant has not answered in 24 s shows “${SHOW.slow}” (it may still land)${kid === 2 ? ` and his voice is handed “${SAID.slow}”` : ' and hands the voice nothing'}`,
      m === fold(SHOW.slow) && (kid === 2 ? h.length >= 1 && fold(h[h.length - 1]) === fold(SAID.slow) : h.length === 0), { m, h });
    await page.context().close(); });
  // 8. (the break-it review; batch 35, R-028) a tick that saved whose points did not: since batch 35 the card puts the job back, so it is
  //    the tick's own sentence (it is not ticked, and a second tap is a tick that pays), said to the youngest as a save
  for (const [kid, who] of [[0, 'eldest'], [2, 'youngest']]) await step(`points only, ${who}`, async () => { const page = await open(`look=glass&page=kid&kid=${kid}`);
    await refuse(page, 'script', 'fh_add_points'); await forget(page);
    await page.evaluate(() => { window.__done0 = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.filter((c) => c.status === 'completed').length; });
    if (kid === 2) await K(page).locator('.pic.big').first().click(); else await K(page).locator('.job.row[data-uid]:not(.done)', { hasText: 'Unpack the dishwasher' }).locator('.hit').first().click(); // (a job worth points)
    await page.waitForTimeout(700);
    const m = await kidLine(page), h = await heard(page);
    const back = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.filter((c) => c.status === 'completed').length);
    const back0 = await page.evaluate(() => window.__done0);
    ok(`31, 35 (R-028): the ${who}’s tick whose points were refused is put back and shows “${SHOW.tick}”${kid === 2 ? ` and his voice is handed “${SAID.save}”` : ' and hands the voice nothing'}`,
      m === fold(SHOW.tick) && back === back0 && (kid === 2 ? h.length >= 1 && fold(h[h.length - 1]) === fold(SAID.save) : h.length === 0), { m, h, back, back0 });
    await page.context().close(); });
  // 9. (the break-it review) the Studio with no helper for his look: the setup key's sentence, no helper's name; the youngest hears its line
  for (const [kid, who, id] of [[0, 'eldest', 'input_text.riley_avatar'], [2, 'youngest', 'input_text.max_avatar']]) await step(`the Studio, no helper, ${who}`, async () => {
    const page = await open(`look=glass&page=kid&kid=${kid}&studio=1`);
    await page.evaluate(async (id) => { const c = document.querySelector('family-hub-card'), h = c.hass, states = { ...h.states }; delete states[id]; c.hass = { ...h, states }; await c.updateComplete; }, id); await forget(page);
    await K(page).locator('fh-studio button.primary').filter({ hasText: /Save my look|Done/ }).first().click(); await page.waitForTimeout(500);
    const m = await studioLine(page), h = await heard(page);
    ok(`31 (the break-it review): the ${who}’s Studio with no helper for his look shows “${SHOW.setup}”, no helper’s name${kid === 2 ? `, and his voice is handed “${SAID.setup}”` : ', and hands the voice nothing'}`,
      m === fold(SHOW.setup) && !/input_text|_avatar/.test(m) && (kid === 2 ? h.length >= 1 && fold(h[h.length - 1]) === fold(SAID.setup) : h.length === 0), { m, h });
    await page.context().close(); });
  // 10. (the break-it review) a Studio save that goes through takes back the Studio's own failure, never a failed tick's
  await step('a Studio save after a failed tick', async () => { const page = await open('look=glass&page=kid&kid=0&home=30'); await refuse(page, 'todo', 'update_item');
    await readerJob(page).locator('.hit').first().click(); await page.waitForTimeout(500); const was = await kidLine(page); await mend(page);
    await page.evaluate(async () => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); k._studio = true; await k.updateComplete; }); await page.waitForTimeout(500);
    await K(page).locator('fh-studio button.primary').filter({ hasText: /Save my look|Done/ }).first().click(); await page.waitForTimeout(1500);
    const saved = (await calls(page, 'input_text.set_value input_text.riley_avatar')).length;
    await goHome(page); const t = await cardToast(page);
    ok('31 (the break-it review): a failed tick, then a Studio save that went through, then home: the planner still shows “Riley: That tick didn’t save, so it is not ticked.”', was === fold(SHOW.tick) && saved >= 1 && t === fold(`Riley: ${SHOW.tick}`), { was, saved, t });
    await page.context().close(); });
  // 11. (the break-it review) two failed ticks: both are kept, one under the other, each until it is pressed
  await step('two kept', async () => { const page = await open('look=glass&page=kid&kid=0&home=30'); await refuse(page, 'todo', 'update_item');
    const jobs = K(page).locator('.job.row[data-uid]:not(.done)'), n = await jobs.count();
    await jobs.nth(0).locator('.hit').first().click(); await page.waitForTimeout(700); await jobs.nth(1).locator('.hit').first().click(); await page.waitForTimeout(700);
    await goHome(page); const a = await cardToast(page); await tapCardToast(page); const b = await cardToast(page); await tapCardToast(page);
    const left = await C(page).locator('.toasts .toast').count();
    ok('31 (the break-it review): two failed ticks, then home: the planner keeps both (a tap shows the second, a second tap closes it)', n >= 2 && a === fold(`Riley: ${SHOW.tick}`) && b === a && left === 0, { n, a, b, left });
    await page.context().close(); });
  // 12. (the break-it review) a kept failure goes once the job is ticked after all (here through Home Assistant, as the board or a phone would)
  await step('kept, then ticked', async () => { const page = await open('look=glass&page=kid&kid=0&home=30'); const row = readerJob(page), uid = await row.getAttribute('data-uid');
    await refuse(page, 'todo', 'update_item'); await row.locator('.hit').first().click(); await page.waitForTimeout(500);
    await goHome(page); const a = await cardToast(page);
    await page.evaluate(async (uid) => { await window.__realHass.callService('todo', 'update_item', { item: uid, status: 'completed' }, { entity_id: 'todo.riley_chores' }); }, uid); await page.waitForTimeout(800);
    const left = await C(page).locator('.toasts .toast').count();
    ok('31 (the break-it review): a kept “That tick didn’t save” leaves the planner once the job is ticked elsewhere (its words would no longer be true)', a === fold(`Riley: ${SHOW.tick}`) && left === 0, { a, left });
    await page.context().close(); });
  // 13. (the break-it review) the page turned to another child (the dock, a practice timer): the last child's line is not left on it, his
  //     failure is not shown over a sibling's page, and it is on the planner when the panel goes back there
  await step('another child', async () => { const page = await open('look=glass&page=kid&kid=0'); await refuse(page, 'todo', 'update_item');
    await readerJob(page).locator('.hit').first().click(); await page.waitForTimeout(500); const was = await kidLine(page);
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._kid = 1; await c.updateComplete; }); await page.waitForTimeout(500);
    const name = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')?.kid?.name), there = await K(page).locator('.says .toast').count(), over = await C(page).locator('.toasts .toast').count();
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'planner'; await c.updateComplete; }); await page.waitForTimeout(600);
    const t = await cardToast(page);
    ok('31 (the break-it review): Riley’s failed tick, the page turned to Charlie: no line on Charlie’s page, nothing over it, and the planner then shows “Riley: That tick didn’t save, so it is not ticked.”', was === fold(SHOW.tick) && name === 'Charlie' && there === 0 && over === 0 && t === fold(`Riley: ${SHOW.tick}`), { was, name, there, over, t });
    await page.context().close(); });

  // 6. a tap on a child's toast closes it
  await step('a tap closes', async () => { const page = await open('look=glass&page=kid&kid=0');
    await page.evaluate(() => { document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._say('A line to close.'); }); await page.waitForTimeout(300);
    const was = await K(page).locator('.says .toast').count(), r = await K(page).locator('.says .toast').boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(450);
    ok('31 (R-091): a tap on a showing toast on a child’s page removes it', was === 1 && (await K(page).locator('.says .toast').count()) === 0, was);
    await page.context().close(); }); }
// ---- end batch 31 ----

// ---- batch 33 (R-029, R-036): the Rewards tab carries his number ----
{ const setPts = (page, kid, n) => page.evaluate(async ([i, v]) => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid'); await c.hass.callService('input_number', 'set_value', { value: v }, { entity_id: k._e.points }); await c.updateComplete; await k.updateComplete; }, [kid, n]);
  // (the page draws a new number on its next frame: wait for a tab that holds a number, not a fixed time)
  const tabs = async (page) => { await page.waitForFunction(() => /· \d+/.test(document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')?.shadowRoot.querySelector('.tab[data-tab="rewards"]')?.textContent ?? ''), null, { timeout: 3000 }).catch(() => {}); await page.waitForTimeout(600);
    return K(page).locator('.tab').evaluateAll((l) => l.map((b) => (b.querySelector('.pww') ?? b).textContent.trim())); };
  const out = {};
  let page = await open('look=glass&page=kid&kid=0&nownext=1'); await setPts(page, 0, 120); await page.waitForTimeout(400); out.reader = await tabs(page); await page.context().close();
  page = await open('look=glass&page=kid&kid=2&nownext=1'); const star = await K(page).evaluate((k) => k.kid.star ?? 10); await setPts(page, 2, 12 * star); await page.waitForTimeout(400); out.youngest = await tabs(page); await page.context().close();
  ok('33: with 120 points the tab reads “Rewards · 120”; on the youngest’s page with 12 stars, “My stars · 12”; the tabs in the same order as before',
    out.reader.length === 2 && /^📅 My week$/.test(out.reader[0]) && out.reader[1] === 'Rewards · 120' && out.youngest.length === 2 && out.youngest[0] === 'Coming up' && out.youngest[1] === 'My stars · 12', out); }
// ---- end batch 33 ----

// ---- batch 28 (R-043): one job at a time knows it is morning ----
// (the preview's school day is Tuesday 10 Nov; the window 6:30 to 8:45; the eldest and the middle child leave at 7:50, the youngest at 7:30)
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`28: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const F = (s) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
  const words = async (page) => F(await K(page).evaluate((k) => [...k.shadowRoot.children].filter((e) => e.localName === 'div').flatMap((d) => [...d.children]).map((e) => e.innerText ?? '').join(' ')));
  const tickIn = (page, list, names) => page.evaluate(async ([list, names]) => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid');
    for (const x of k._chores.filter((x) => names.includes(x.summary))) await c.hass.callService('todo', 'update_item', { item: x.uid, status: 'completed' }, { entity_id: list });
    await new Promise((r) => setTimeout(r, 400)); }, [list, names]);
  // the job in the Now place on a reader's page ('' when there is none), and the sub-line under the heading
  const nowJob = (page) => K(page).evaluate((k) => k.shadowRoot.querySelector('.focus .job.row.now .t')?.textContent.trim() ?? '');
  const nextJob = (page) => K(page).evaluate((k) => k.shadowRoot.querySelector('.focus .job.row.soonjob .t')?.textContent.trim() ?? '');
  const subLine = async (page) => F(await K(page).evaluate((k) => k.shadowRoot.querySelector('section.jobs .muted')?.textContent ?? ''));
  // each start button on his page: the job it is in, its minutes, and whether it sits under "Later today"
  const starts = (page) => K(page).evaluate((k) => [...k.shadowRoot.querySelectorAll('.job.row .play:not(.wedge):not(.going)')].map((b) => { const row = b.closest('.job.row');
    let h = row.previousElementSibling; while (h && !h.classList.contains('sec')) h = h.previousElementSibling;
    return { job: row.querySelector('.t')?.textContent.trim() ?? '', mins: Number(/(\d+)/.exec(b.textContent)?.[1] ?? 0), later: !!h?.hasAttribute('data-latertoday') }; }));
  const MID = 'todo.charlie_chores', MID_AM = ['Get dressed', 'Pack lunch box'], OLD = 'todo.riley_chores';
  const at = async (qs, time, fn) => { const page = await open(qs, time); try { return await fn(page); } finally { await page.context().close(); } };

  await step('7:05, routine done: Now is the first job in his list that fits', () => at('look=glass&page=kid&kid=1', '07:05', async (page) => { await tickIn(page, MID, MID_AM);
    const n = await nowJob(page), x = await nextJob(page);
    ok('28: at 7:05 with his morning routine ticked, the middle child\'s Now is the first job in his list\'s order that fits (the family job with no minutes), the practice after it', n === 'Feed the fish' && /Trumpet practice/.test(x), { now: n, next: x }); }));
  await step('7:44, routine done: no job without minutes is Now', () => at('look=glass&page=kid&kid=1', '07:44', async (page) => { await tickIn(page, MID, MID_AM);
    const n = await nowJob(page), t = await words(page);
    ok('28: at 7:44 with his routine ticked, no job without minutes (counted as ten) is the middle child\'s Now: there is none, and the page says his morning jobs are done', n === '' && t.includes('Morning jobs done. Leave at 7:50 am.'), { now: n, t: t.slice(0, 160) }); }));
  await step('a running practice stays', () => at('look=glass&page=kid&kid=0&nownext=1', '07:20', async (page) => { await tickIn(page, OLD, ['Brush teeth', 'Unpack the dishwasher']);
    const before = await nowJob(page); await K(page).locator('.focus .job.row.now .play').click(); await page.waitForTimeout(300);
    await page.clock.runFor(12 * 60_000); await page.waitForTimeout(300); const after = await nowJob(page);
    const going = await K(page).locator('.focus .job.row.now .play.going').count();
    ok('28 (a guard): a 15-minute practice started at 7:20 is still the eldest\'s Now at 7:32, its timer running, though it no longer fits before 7:50', /Clarinet practice/.test(before) && after === before && going === 1, { before, after, going }); }));
  await step('early training', () => at('look=glass&page=kid&kid=1&ev=charlie@06:15-07:15@Swim training', '07:20', async (page) => {
    const n = await nowJob(page); await tickIn(page, MID, MID_AM); const t = await words(page);
    ok('28: on a morning with training 6:15 to 7:15, at 7:20 the middle child\'s Now is a morning routine job, and once it is ticked his page counts to his usual 7:50 (the training is over)', MID_AM.includes(n) && t.includes('Leave at 7:50 am.'), { now: n, t: t.slice(0, 160) }); }));
  await step('Saturday', () => at('look=glass&page=kid&kid=0', '2026-11-14T07:45:00+08:00', async (page) => {
    const st = await starts(page), t = await words(page);
    ok('28 (a guard): on a Saturday at 7:45 am the eldest\'s page holds a start button for his 15-minute practice and says neither "Leave at" nor "Later today"', st.some((b) => b.mins === 15) && !/Leave at/.test(t) && !/Later today/.test(t), { st, t: t.slice(0, 160) }); }));
  await step('6:40, routine unticked', () => at('look=glass&page=kid&kid=0', '06:40', async (page) => {
    const st = await starts(page);
    ok('28: on a school day at 6:40 am, routine unticked, the eldest\'s practice sits under "Later today" and keeps its start button', st.some((b) => b.mins === 15 && b.later), st); }));
  await step('7:45, nothing fits', () => at('look=glass&page=kid&kid=1', '07:45', async (page) => { await tickIn(page, MID, MID_AM);
    const n = await nowJob(page), t = await words(page), pr = await K(page).locator('.focus .job.row.now').count();
    ok('28: at 7:45 with his routine ticked, the middle child\'s 10-minute practice is not Now, there is no Now job at all, and the page says "Morning jobs done. Leave at 7:50 am."', !n && !pr && t.includes('Morning jobs done. Leave at 7:50 am.'), { now: n, t: t.slice(0, 200) }); }));
  await step('7:45, the eldest in older mode', () => at('look=glass&page=kid&kid=0&older=1', '07:45', async (page) => { await tickIn(page, OLD, ['Brush teeth']);
    const sub = await subLine(page), st = await starts(page);
    ok('28: at 7:45 on the eldest\'s page (older mode, whole list) the sub-line is "Morning jobs done. Leave at 7:50 am.", not "N left this morning", and no start button shows for a job over five minutes', sub === 'Morning jobs done. Leave at 7:50 am.' && !st.some((b) => b.mins > 5), { sub, st }); }));
  await step('a family job under Later today', () => at('look=glass&page=kid&kid=0', '07:10', async (page) => {
    await page.evaluate(() => { window.__calls = []; });
    const row = K(page).locator('[data-latertoday] ~ .job.row', { hasText: 'Unpack the dishwasher' }).first(); await row.locator('button.hit').click(); await page.waitForTimeout(800);
    const tick = await calls(page, 'update_item.*riley_chores.*"status":"completed"'), pay = await calls(page, 'fh_add_points');
    ok('28: a tap on a family job under "Later today" ticks it and pays', tick.length === 1 && pay.length === 1, { tick, pay }); }));
  await step('the Studio', () => at('look=glass&page=kid&kid=1', '07:05', async (page) => { await tickIn(page, MID, MID_AM);
    const t = F(await K(page).locator('button.studio').innerText()), l = await K(page).locator('button.studio').getAttribute('aria-label');
    ok('28: in the morning window the Studio button says when it opens, with no "to go"', !/to go/.test(t) && !/to go/.test(l ?? '') && /this afternoon/.test(t), { t, l }); }));
  await step('the board and his page agree', async () => {
    const page = await at('look=glass&page=kid&kid=1', '07:45', async (p) => { await tickIn(p, MID, MID_AM); return K(p).locator('[data-amdone]').count(); });
    const box = await at('look=glass&page=morning', '07:45', async (p) => { await p.evaluate(async () => { const c = document.querySelector('family-hub-card');
      for (const x of (await c.hass.callWS({ type: 'todo/item/list', entity_id: 'todo.charlie_chores' })).items.filter((x) => ['Get dressed', 'Pack lunch box'].includes(x.summary)))
        await c.hass.callService('todo', 'update_item', { item: x.uid, status: 'completed' }, { entity_id: 'todo.charlie_chores' }); await new Promise((r) => setTimeout(r, 600)); });
      return p.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot.querySelectorAll('.kcol[data-kid="Charlie"] [data-part="job"][data-kept]').length); });
    ok('28 (with batch 27): at 7:45 the board\'s done box for the middle child and his page\'s done line are both present', page === 1 && box === 1, { page, box }); });
  await step('the youngest', () => at('look=glass&page=kid&kid=2', '07:20', async (page) => { await tickIn(page, 'todo.max_chores', ['Breakfast']); await page.clock.runFor(8000); await page.waitForTimeout(300);
    await page.evaluate(() => { window.__said = []; }); const b = K(page).locator('button.amsay'); const n = await b.count(); const t = n ? F(await b.innerText()) : '';
    if (n) { await b.click(); await page.waitForTimeout(300); } const s = await said(page);
    ok('28: on the youngest\'s page in the window, his morning done is his tick picture and "Morning jobs done!" (no clock time), and a tap says it once', n === 1 && t === 'Morning jobs done!' && !/\d:\d\d/.test(await words(page)) && s.filter((x) => x === 'Morning jobs done!').length === 1, { n, t, s }); }));
  // (the break-it review) from his leaving time to the window's end the page keeps the morning's rule: nothing is offered, time to go
  await step('7:51, after his time', () => at('look=glass&page=kid&kid=1', '07:51', async (page) => { await tickIn(page, MID, MID_AM);
    const n = await nowJob(page), t = await words(page), st = F(await K(page).locator('button.studio').innerText());
    ok('28: at 7:51, a minute after his leaving time, the middle child\'s page offers no job, says "Morning jobs done. Time to go!", and the Studio holds no "to go"', n === '' && t.includes('Morning jobs done. Time to go!') && !/left this morning/.test(t) && !/to go/.test(st), { now: n, st, t: t.slice(0, 160) }); }));
  // (the break-it review) a child with no morning routine today: his jobs are still reachable, and nothing says "Nothing right now"
  await step('no morning routine', () => at('look=glass&page=kid&kid=1', '07:45', async (page) => {
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid');
      for (const x of k._chores.filter((x) => /@am/.test(x.description ?? ''))) await c.hass.callService('todo', 'update_item', { item: x.uid, description: '@routine @after' }, { entity_id: 'todo.charlie_chores' });
      await new Promise((r) => setTimeout(r, 400)); });
    const t = await words(page), rows = await K(page).locator('[data-latertoday] ~ .list .job.row, [data-latertoday] ~ .job.row').count();
    ok('28: at 7:45 a child with no morning routine sees "Leave at 7:50 am." and his jobs under "Later today", not "Nothing right now"', t.includes('Leave at 7:50 am.') && !/Morning jobs done/.test(t) && !/Nothing right now/.test(t) && rows >= 2, { rows, t: t.slice(0, 160) }); }));
}
// ---- end batch 28 ----

// ---- batch 32 (R-039, one part): the jar keeps its last good reading while its helper is away ----
try { const page = await open('look=glass&page=kid&kid=0');
  const jar = () => K(page).locator('[data-act="jar-open"] .jargo').innerText().then((t) => t.trim(), () => '(no jar)');
  const was = await jar();
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'), id = 'input_number.family_jar'; c.hass = { ...c.hass, states: { ...c.hass.states, [id]: { ...c.hass.states[id], state: 'unavailable' } } }; });
  await page.waitForTimeout(500); const away = await jar();
  ok('32 (R-039): with the jar’s helper unavailable the child’s jar still reads the last number read, not an empty jar', /^\d+ marbles? to /.test(was) && away === was, { was, away });
  // the same browser opened again with the helper already away: the reading kept on this screen; a jar that really is empty reads so
  const p2 = await page.context().newPage(); await p2.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') }); await p2.goto(`http://localhost:${PORT}/?look=glass&page=kid&kid=0&jar=unavailable`); await p2.waitForFunction('window.__ready === true'); await p2.waitForTimeout(700);
  const kept = await K(p2).locator('[data-act="jar-open"] .jargo').innerText().then((t) => t.trim(), () => '(no jar)');
  const p3 = await page.context().newPage(); await p3.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') }); await p3.goto(`http://localhost:${PORT}/?look=glass&page=kid&kid=0&jar=0`); await p3.waitForFunction('window.__ready === true'); await p3.waitForTimeout(700);
  const zero = await K(p3).locator('[data-act="jar-open"] .jargo').innerText().then((t) => t.trim(), () => '(no jar)');
  ok('32 (R-039): opened again with the helper already away, the jar reads the reading kept on this screen; a jar that really is 0 reads 120 to go', kept === was && /^120 marbles to /.test(zero), { kept, zero });
  await page.context().close();
} catch (e) { ok('32 (R-039): the jar while its helper is away', false, String(e).slice(0, 200)); }
// ---- end batch 32 ----

// ---- batch 35 (R-028): a tick and its points are one act ----
// The house's script runs from its real text (docs/home-assistant/fh_tick.yaml) through the repo's stand-in, on the page's own lists and
// helpers (&tickscript=1 and window.__tickEngine; preview/index.html). Five lines.
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`35: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const { tickEngine } = await import('./lib/tick.mjs');
  const fold = (s) => String(s ?? '').replace(/[’‘]/g, '\'').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const openT = async (qs, time) => { const page = await open(`${qs}&tickscript=1`, time); await page.exposeFunction('__tickEngine', tickEngine(ROOT)); return page; };
  const job = (page, name) => page.evaluate(async (name) => { const h = document.querySelector('family-hub-card').hass, r = await h.callWS({ type: 'todo/item/list', entity_id: 'todo.riley_chores' }); return r.items.find((i) => i.summary === name); }, name);
  const ptsOf = (page) => page.evaluate(() => Number(document.querySelector('family-hub-card').hass.states['input_number.riley_points'].state));
  const tap = async (page, name) => { await K(page).locator('.job.row[data-uid]', { hasText: name }).locator('.hit').first().click(); await page.waitForTimeout(700); };
  const line = async (page) => fold(await K(page).locator('.says .toast:not([data-closing])').innerText({ timeout: 1500 }).catch(() => ''));
  const pad = (page) => C(page).locator('fh-pin').count();
  const tickCall = (page, data) => page.evaluate(async (d) => (await document.querySelector('family-hub-card').hass.callWS({ type: 'call_service', domain: 'script', service: 'fh_tick', service_data: d, return_response: true })).response, data);
  const today = '2026-11-10', yesterday = '2026-11-09';
  const T = (item, done = true) => ({ list: 'todo.riley_chores', item, done, kid: 'riley', points: done ? 10 : -10, lifetime: true, jar: done ? 1 : -1, grow: 0, reason: 'Unpack the dishwasher' });

  // 1. the points step refuses once: the job reads not done, and a second tap is a tick (no PIN pad) that pays once
  await step('a failed payment', async () => { const page = await openT('look=glass&page=kid&kid=0'); const p0 = await ptsOf(page);
    await page.evaluate(() => { window.__pointsFail = 1; }); await tap(page, 'Unpack the dishwasher');
    const j1 = await job(page, 'Unpack the dishwasher'), m1 = await line(page), p1 = await ptsOf(page);
    await page.clock.runFor(2600); await K(page).locator('.says .toast').click().catch(() => {}); await page.waitForTimeout(500); await page.evaluate(() => { window.__calls = []; });
    await tap(page, 'Unpack the dishwasher'); const j2 = await job(page, 'Unpack the dishwasher'), p2 = await ptsOf(page), n = await pad(page), c = await calls(page, 'fh_tick|fh_add_points');
    ok('35 (R-028): with the points step refusing once, the job reads not done and says so; the second tap shows no PIN pad and pays once (one call, +10, the job ticked and marked paid today)',
      j1?.status === 'needs_action' && m1 === fold('That tick didn’t save, so it is not ticked.') && p1 === p0 && n === 0 && j2?.status === 'completed' && p2 === p0 + 10 && c.length === 1 && String(j2?.description).endsWith(`@paid:${today}`),
      { j1: j1?.status, m1, p0, p1, p2, n, j2, c: c.map((x) => x.slice(0, 60)) });
    await page.context().close(); });

  // 2. the same call sent twice changes the points once (the script's own text: a repeat of a press paid today does nothing)
  await step('sent twice', async () => { const page = await openT('look=glass&page=kid&kid=0'); const p0 = await ptsOf(page), uid = (await job(page, 'Unpack the dishwasher')).uid;
    const a1 = await tickCall(page, T(uid)), a2 = await tickCall(page, T(uid)), p2 = await ptsOf(page);
    ok('35 (R-028, the script’s own text): the same call sent twice changes the points once (done, then already)', a1?.ok === true && a1?.reason === 'done' && a2?.ok === true && a2?.reason === 'already' && p2 === p0 + 10, { a1, a2, p0, p2 });
    await page.context().close(); });

  // 3. the script answers "not ok" (a take-back refused below zero: another screen has spent his points): the card puts the job back,
  //    says so from the answer, and nothing was thrown
  await step('a refusal answered', async () => { const page = await openT('look=glass&page=kid&kid=0'); await tap(page, 'Unpack the dishwasher');
    const j1 = await job(page, 'Unpack the dishwasher'); const e0 = errs.length;
    await page.evaluate(() => window.__behind('input_number.riley_points', '5')); await page.clock.runFor(2600); await page.waitForTimeout(300); await page.evaluate(() => { window.__calls = []; });
    await tap(page, 'Unpack the dishwasher'); const j2 = await job(page, 'Unpack the dishwasher'), m = await line(page), row = await K(page).locator('.job.row[data-uid]', { hasText: 'Unpack the dishwasher' }).first().evaluate((r) => r.classList.contains('done') || !!r.querySelector('.done')).catch(() => null);
    const c = await calls(page, 'fh_tick|fh_add_points|update_item');
    ok('35 (R-028): with the house’s script answering “not ok, spent”, the job stays ticked on the list and on the page, the page says “Those points are spent. Ask a parent.”, no points call is made and nothing was thrown',
      j1?.status === 'completed' && j2?.status === 'completed' && row === true && m === fold('Those points are spent. Ask a parent.') && c.length === 1 && /fh_tick/.test(c[0]) && errs.length === e0, { j1: j1?.status, j2: j2?.status, row, m, c: c.map((x) => x.slice(0, 60)), errs: errs.slice(e0) });
    await page.context().close(); });

  // 4. a job carrying yesterday's mark, ticked and left unpaid (a restart between the tick and the payment), is paid by the repeat
  await step('yesterday’s mark', async () => { const page = await openT('look=glass&page=kid&kid=0'); const p0 = await ptsOf(page), uid = (await job(page, 'Unpack the dishwasher')).uid;
    await page.evaluate(async ([uid, d]) => { await document.querySelector('family-hub-card').hass.callService('todo', 'update_item', { item: uid, status: 'completed', description: `+10 @job @paid:${d}` }, { entity_id: 'todo.riley_chores' }); }, [uid, yesterday]);
    const a = await tickCall(page, T(uid)), j = await job(page, 'Unpack the dishwasher'), p1 = await ptsOf(page);
    ok('35 (R-028, the script’s own text): a job ticked with yesterday’s mark and left unpaid is paid by the repeat (+10 once, today’s mark in place of yesterday’s)', a?.ok === true && a?.reason === 'done' && p1 === p0 + 10 && j?.description === `+10 @job @paid:${today}`, { a, p0, p1, d: j?.description });
    await page.context().close(); });

  // 5. a job whose line is a bare "10" still reads 10 points after it is paid: on his page, on the board and in Settings' reading
  await step('a bare number', async () => { const page = await openT('look=glass&page=kid&kid=0'); const uid = (await job(page, 'Unpack the dishwasher')).uid, p0 = await ptsOf(page);
    // (as the nightly reset leaves it: unticked, with yesterday's mark still on its line)
    await page.evaluate(async ([uid, d]) => { const c = document.querySelector('family-hub-card'); await c.hass.callService('todo', 'update_item', { item: uid, description: `10 @paid:${d}` }, { entity_id: 'todo.riley_chores' }); }, [uid, yesterday]); await page.waitForTimeout(400);
    const kid0 = await page.evaluate((uid) => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.find((c) => c.uid === uid)?.pts, uid);
    await tap(page, 'Unpack the dishwasher'); const j = await job(page, 'Unpack the dishwasher'), p1 = await ptsOf(page);
    const kid = await page.evaluate((uid) => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.find((c) => c.uid === uid)?.pts, uid);
    await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._page = 'morning'; }); await page.waitForTimeout(800);
    const board = await page.evaluate((uid) => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning'); return m ? Object.values(m._items ?? {}).flat().find((c) => c.uid === uid)?.pts : 'no board'; }, uid);
    ok('35 (R-028): a job whose line is a bare “10” (with yesterday’s mark) reads 10 points, is paid 10, is marked “10 @paid:<today>”, and still reads 10 points on his page and on the morning board',
      kid0 === 10 && j?.status === 'completed' && j?.description === `10 @paid:${today}` && p1 === p0 + 10 && kid === 10 && board === 10, { kid0, d: j?.description, p0, p1, kid, board });
    await page.context().close(); });
}
// ---- end batch 35 ----

// ---- batch 36 (R-028, N7): a spend and its reward are one act ----
// The house's script runs from its real text (docs/home-assistant/fh_spend.yaml) through the repo's stand-in, on the page's own lists and
// helpers (&spendscript=1 and window.__spendEngine; preview/index.html). Eight lines.
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`36: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const { spendEngine } = await import('./lib/tick.mjs');
  const fold = (s) => String(s ?? '').replace(/[’‘]/g, '\'').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const openS = async (qs, script = true) => { const page = await open(`${qs}${script ? '&spendscript=1' : ''}`); if (script) await page.exposeFunction('__spendEngine', spendEngine(ROOT)); return page; };
  const H = (page) => page.evaluate(() => document.querySelector('family-hub-card').hass);
  const pts = (page) => page.evaluate(() => Number(document.querySelector('family-hub-card').hass.states['input_number.riley_points'].state));
  const set120 = (page) => page.evaluate(async () => { const c = document.querySelector('family-hub-card'); await c.hass.callService('input_number', 'set_value', { value: 120 }, { entity_id: 'input_number.riley_points' }); await c.updateComplete; });
  const owed = (page) => page.evaluate(async () => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.rewards_owed' })).items.map((i) => ({ s: i.summary, d: i.description, st: i.status })));
  const line = async (page) => fold(await K(page).locator('.says .toast:not([data-closing])').innerText({ timeout: 1500 }).catch(() => ''));
  const ask = async (page, name = 'Extra screen time') => { await tab(page, 'rewards'); await K(page).locator('.rw').filter({ hasText: name }).first().click(); await page.waitForTimeout(300); };
  const yes = async (page) => { await K(page).locator('.rw.ask [data-act="spend-yes"]').click(); await page.waitForTimeout(300); };
  // a call to one service held back on the page's own clock (then made), or refused
  const delay = (page, dom, svc, ms) => page.evaluate(([dom, svc, ms]) => { const c = document.querySelector('family-hub-card'), h = c.hass, real = h.callService;
    c.hass = { ...h, callService: (d, s, data, t) => d === dom && s === svc ? new Promise((r) => setTimeout(r, ms)).then(() => real.call(h, d, s, data, t)) : real.call(h, d, s, data, t) }; }, [dom, svc, ms]);
  const refuse = (page, dom, svc) => page.evaluate(([dom, svc]) => { const c = document.querySelector('family-hub-card'), h = c.hass, real = h.callService;
    c.hass = { ...h, callService: (d, s, data, t) => d === dom && s === svc ? Promise.reject(new Error('not saved')) : real.call(h, d, s, data, t) }; }, [dom, svc]);
  // (batch 34) a spend that needed no parent says it in its line under his points ("… is yours · Undo"), in place of the old toast
  const sample = async (page) => ({ p: await pts(page), owed: (await owed(page)).filter((x) => x.s === 'Riley: Extra screen time').length, m: await line(page), u: fold(await K(page).locator('.rwhead .undoline .undo1').first().innerText({ timeout: 300 }).catch(() => '')) });
  // (the page's clock stood still from just before the press: the samples are at 6, 12.5 and 14 s exactly)
  const still = async (page) => { const t0 = await page.evaluate(() => Date.now()); await page.clock.pauseAt(t0 + 500); };
  const never70empty = (xs) => xs.every((x) => !(x.p === 70 && x.owed === 0));
  const CHECK = fold('Not sure that went through. Checking…'), MINE = /^Extra screen time is yours ?· ?Undo$/, NOSPEND = fold('That didn’t go through. No points were spent.');

  // 1. a spend whose run starts 13 s late (the house's script): the wait is said at 12 s, and it ends with the reward owed and 70 points;
  //    never 70 with nothing owed
  await step('a slow spend, the script', async () => { const page = await openS('look=glass&page=kid&kid=0'); await set120(page); await ask(page);
    await page.evaluate(() => { window.__spendHang = 13000; window.__calls = []; }); await still(page); await yes(page);
    const xs = []; await page.clock.runFor(6000); await page.waitForTimeout(200); xs.push(await sample(page));
    await page.clock.runFor(6500); await page.waitForTimeout(300); xs.push(await sample(page));
    await page.clock.runFor(1500); await page.waitForTimeout(1500); xs.push(await sample(page));
    const c = await calls(page, 'fh_spend|fh_add_points|add_item');
    ok('36 (R-028): a spend through the house’s script that starts 13 s late says “Not sure that went through. Checking…” at 12 s, then “Extra screen time is yours · Undo” under his points (batch 34), and ends with the reward owed and 70 points (one call, the script); at no moment 70 with nothing owed',
      xs[0].p === 120 && xs[1].m === CHECK && xs[2].p === 70 && xs[2].owed === 1 && MINE.test(xs[2].u) && never70empty(xs) && c.length === 1 && /fh_spend/.test(c[0]), { xs, c: c.map((x) => x.slice(0, 70)) });
    await page.context().close(); });

  // 2. the same with no script: the two calls, the line first, the points call answering after 13 s
  await step('a slow spend, two calls', async () => { const page = await openS('look=glass&page=kid&kid=0', false); await set120(page); await ask(page);
    await delay(page, 'script', 'fh_add_points', 13000); await page.evaluate(() => { window.__calls = []; }); await still(page); await yes(page);
    const xs = []; await page.clock.runFor(6000); await page.waitForTimeout(200); xs.push(await sample(page));
    await page.clock.runFor(6500); await page.waitForTimeout(300); xs.push(await sample(page));
    await page.clock.runFor(1500); await page.waitForTimeout(1500); xs.push(await sample(page));
    const d = (await owed(page)).find((x) => x.s === 'Riley: Extra screen time')?.d ?? '';
    ok('36 (R-028): without the script the two calls write the line first (owed at 6 s, the points still 120), say the wait at 12 s, and end with the reward owed and 70 points, never 70 with nothing owed; the line carries its date first and the press last (“10/11/2026 · 50 pts · s…”)',
      xs[0].p === 120 && xs[0].owed === 1 && xs[1].m === CHECK && xs[2].p === 70 && xs[2].owed === 1 && MINE.test(xs[2].u) && never70empty(xs) && /^10\/11\/2026 · 50 pts · s[a-z0-9]{6}$/.test(d), { xs, d });
    await page.context().close(); });

  // 3. the line refused: nothing is spent, the page says so, and nothing celebrates (the script, then the two calls)
  await step('the line refused', async () => { const out = [];
    for (const script of [true, false]) { const page = await openS('look=glass&page=kid&kid=0', script); await set120(page); await ask(page);
      if (script) await page.evaluate(() => { window.__todoFail = 'todo.rewards_owed'; }); else await refuse(page, 'todo', 'add_item');
      await page.evaluate(() => { window.__fhSounds = []; }); const conf0 = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._confetti);
      await yes(page); await page.waitForTimeout(900);
      const conf = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._confetti);
      out.push({ script, ...(await sample(page)), conf: conf - conf0, adds: (await calls(page, 'fh_add_points')).length }); await page.context().close(); }
    ok('36 (R-028): when the rewards list refuses the line (through the script, and with the two calls), no points are spent, the page says “That didn’t go through. No points were spent.”, and nothing celebrates (no confetti, no “… is yours”)',
      out.every((x) => x.p === 120 && x.owed === 0 && x.m === NOSPEND && x.conf === 0) && out[1].adds === 0, out); });

  // 4. the script answers "not ok" (another screen has spent his points meanwhile): the page shows the failure from the answer, nothing
  //    was thrown, nothing is owed and his points are as the house has them
  await step('a refusal answered', async () => { const page = await openS('look=glass&page=kid&kid=0'); await set120(page); await ask(page);
    await page.evaluate(() => window.__behind('input_number.riley_points', '30')); const e0 = errs.length; await page.evaluate(() => { window.__calls = []; });
    await yes(page); await page.waitForTimeout(900); const x = await sample(page), c = await calls(page, 'fh_spend|fh_add_points|add_item');
    ok('36 (R-028): with the house’s script answering “not ok, short” (another screen spent his points), the page says “That didn’t go through. No points were spent.”, nothing is owed, his points stay 30, one call was made and nothing was thrown',
      x.m === NOSPEND && x.owed === 0 && x.p === 30 && c.length === 1 && /fh_spend/.test(c[0]) && errs.length === e0, { x, c: c.map((y) => y.slice(0, 70)), errs: errs.slice(e0) });
    await page.context().close(); });

  // 5. a day off says it worked only once Home Assistant has taken it; refused, it says so
  await step('a day off', async () => { const out = {};
    for (const how of ['slow', 'refused']) { const page = await openS('look=glass&page=kid&kid=0', false);
      await page.evaluate(async () => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); k.openDays(); await k.updateComplete; }); await page.waitForTimeout(300);
      if (how === 'slow') await delay(page, 'input_text', 'set_value', 2000); else await refuse(page, 'input_text', 'set_value');
      await K(page).locator('.daybtns button').nth(3).click(); await page.waitForTimeout(300); const m1 = await line(page);
      await page.clock.runFor(2200); await page.waitForTimeout(400); out[how] = { m1, m2: await line(page) }; await page.context().close(); }
    ok('36 (R-028): a day off says “Marked as a day off.” only once Home Assistant has taken it (nothing said while the call is on its way); refused, it says “That didn’t save. Try again.” and never “Marked as a day off.”',
      out.slow.m1 === '' && out.slow.m2 === fold('Marked as a day off.') && out.refused.m1 === fold('That didn’t save. Try again.') && out.refused.m2 !== fold('Marked as a day off.'), out); });

  // 6. (N7) a weekly reward spent through the script: its line starts with the date as D/M/YYYY, and a second screen (this page with its
  //    own storage cleared) counts it from the list and refuses a second spend
  await step('the date first', async () => { const page = await openS('look=glass&page=kid&kid=0&weekly=1'); await set120(page); await ask(page);
    await page.evaluate(() => { window.__calls = []; }); await yes(page); await page.waitForTimeout(900);
    const d = (await owed(page)).find((x) => x.s === 'Riley: Extra screen time')?.d ?? '', c = await calls(page, 'fh_spend');
    await page.evaluate(async () => { localStorage.clear(); const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); k._lines = []; await k._loadOwed(); await k.updateComplete; });
    await page.clock.runFor(6000); await page.waitForTimeout(300); await K(page).locator('.rw').filter({ hasText: 'Extra screen time' }).first().click(); await page.waitForTimeout(400);
    const m = await line(page), q = await K(page).locator('.rw.ask [data-act="spend-yes"]').count();
    ok('36 (N7): a weekly reward spent through the house’s script is written “10/11/2026 · 50 pts · <press>” (the date first, D/M/YYYY); a second screen with no note of its own counts it from the list: “You’ve had Extra screen time this week. It comes back on Monday.”, and no spend is offered',
      c.length === 1 && /^10\/11\/2026 · 50 pts · s[a-z0-9]{6}$/.test(d) && m === fold('You’ve had Extra screen time this week. It comes back on Monday.') && q === 0, { d, c: c.length, m, q });
    await page.context().close(); });

  // 7. (the break-it review) a press given up as "slow", pressed again: the same press, so it is spent once when the slow run lands
  await step('pressed again', async () => { const page = await openS('look=glass&page=kid&kid=0'); await set120(page); await ask(page);
    await page.evaluate(() => { window.__spendHang = 30000; window.__calls = []; }); await still(page); await yes(page);
    await page.clock.runFor(25000); await page.waitForTimeout(1200); const m1 = await line(page);
    await page.clock.runFor(2000); await page.waitForTimeout(300); await ask(page); await yes(page);
    for (let i = 0; i < 4; i++) { await page.clock.runFor(10000); await page.waitForTimeout(700); }
    const x = await sample(page), ids = (await calls(page, 'fh_spend')).map((c) => JSON.parse(c.slice(c.indexOf('{'))).id);
    ok('36 (the break-it review): a spend given up as “Not sure that went through. Look again in a minute.” and pressed again is the same press (one id): when the slow run lands it is spent once (70 points, one reward owed)',
      m1 === fold('Not sure that went through. Look again in a minute.') && ids.length === 2 && ids[0] === ids[1] && x.p === 70 && x.owed === 1, { m1, ids, x });
    await page.context().close(); });

  // 8. (the break-it review) another payment landing at the same moment (the points script is queued) is not "not paid": both scripts'
  //    own text, through the stand-in
  await step('two at once', async () => { const { runTick } = await import('./lib/tick.mjs');
    const W = () => ({ now: '2026-11-10T16:20:00+08:00', alsoAdd: 10, states: { 'input_number.riley_points': { state: '120' }, 'input_number.riley_lifetime_points': { state: '300' }, 'input_number.family_jar': { state: '5' } }, lists: { 'todo.rewards_owed': [], 'todo.riley_chores': [{ uid: 'c1', summary: 'Job', status: 'needs_action', description: '+20 @job' }] } });
    const sp = runTick(ROOT, { script: path.join(ROOT, 'docs/home-assistant/fh_spend.yaml'), world: W(), calls: [{ list: 'todo.rewards_owed', item: 'Riley: Extra screen time', kid: 'riley', cost: 50, id: 'sabc123' }] });
    const tk = runTick(ROOT, { world: W(), calls: [{ list: 'todo.riley_chores', item: 'c1', done: true, kid: 'riley', points: 20, lifetime: true, jar: 1, grow: 0 }] });
    ok('36 (the break-it review): with another payment to the same child landing at the same moment, the spend script answers done and keeps the reward owed (120 − 50 + 10 = 80), and the tick script answers done and marks the job paid (120 + 20 + 10 = 150)',
      sp.answers[0].answer?.reason === 'done' && sp.world.lists['todo.rewards_owed'].length === 1 && sp.world.states['input_number.riley_points'].state === '80'
      && tk.answers[0].answer?.reason === 'done' && /@paid:2026-11-10$/.test(tk.world.lists['todo.riley_chores'][0].description) && tk.world.states['input_number.riley_points'].state === '150',
      { sp: [sp.answers[0].answer, sp.world.states['input_number.riley_points']], tk: [tk.answers[0].answer, tk.world.lists['todo.riley_chores'][0].description] }); });
}
// ---- end batch 36 ----
// ---- batch 34 (R-030): whose points, and an Undo ----
// The spend question names whose points they are. A spend that needed no parent leaves "<reward> is yours · Undo" under his points while
// its line on the rewards list is open: free in the visit that made it, then a parent's (the strict pad). The house's script runs from its
// real text through the stand-in (&spendscript=1), as in batch 36. Eight lines.
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`34: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const { spendEngine } = await import('./lib/tick.mjs');
  const fold = (s) => String(s ?? '').replace(/[’‘]/g, '\'').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const openS = async (qs, script = true) => { const page = await open(`${qs}${script ? '&spendscript=1' : ''}`); if (script) await page.exposeFunction('__spendEngine', spendEngine(ROOT)); return page; };
  const pts = (page) => page.evaluate(() => Number(document.querySelector('family-hub-card').hass.states['input_number.riley_points'].state));
  const set120 = (page) => page.evaluate(async () => { const c = document.querySelector('family-hub-card'); await c.hass.callService('input_number', 'set_value', { value: 120 }, { entity_id: 'input_number.riley_points' }); await c.updateComplete; });
  const owedN = (page, name = 'Extra screen time') => page.evaluate(async (n) => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.rewards_owed' })).items.filter((i) => i.summary === `Riley: ${n}` && i.status === 'needs_action').length, name);
  const line = async (page) => fold(await K(page).locator('.says .toast:not([data-closing])').innerText({ timeout: 1500 }).catch(() => ''));
  const spend = async (page, name = 'Extra screen time') => { await tab(page, 'rewards'); await K(page).locator('.rw').filter({ hasText: name }).first().click(); await page.waitForTimeout(300);
    await K(page).locator('.rw.ask [data-act="spend-yes"]').click(); await page.waitForTimeout(1000); await page.clock.runFor(1600); await page.waitForTimeout(400); };
  const undoLine = async (page) => fold(await K(page).locator('.rwhead .undoline .undo1').first().innerText({ timeout: 1000 }).catch(() => ''));
  const undoCalls = (page) => calls(page, 'fh_spend .*"undo":true|todo.remove_item|fh_add_points .*"points":50');
  const pad = (page) => C(page).locator('fh-pin').count();
  // a visit ends when the page is left: the planner, then his page again (a new page element)
  const leaveAndBack = (page) => page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'planner'; await c.updateComplete; await new Promise((r) => setTimeout(r, 300)); c._page = 'kid'; c._kid = 0; await c.updateComplete; });
  const UNDO = /^Extra screen time is yours ?· ?Undo$/;
  const still = async (page) => { const t0 = await page.evaluate(() => Date.now()); await page.clock.pauseAt(t0 + 500); };

  // 1. the question names whose points they are and shows his face; on the youngest's page it is spoken with his name
  await step('the question', async () => { const page = await openS('look=glass&page=kid&kid=0', false); await set120(page); await tab(page, 'rewards');
    await K(page).locator('.rw').filter({ hasText: 'Extra screen time' }).first().click(); await page.waitForTimeout(400);
    const q = fold(await K(page).locator('.rw.ask .q').innerText()), face = await K(page).locator('.rw.ask .q .qface > *').count();
    await page.context().close();
    const p2 = await openS('look=glass&page=kid&kid=2&rw8=1', false); await p2.evaluate(async () => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid'); await c.hass.callService('input_number', 'set_value', { value: 400 }, { entity_id: k._e.points }); }); await tab(p2, 'rewards');
    // (&rw8=1: eight made-up rewards; the first tile under 60 points, read from its own words, is tapped)
    await p2.evaluate(() => { window.__said = []; });
    const r = await p2.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'), t = [...k.shadowRoot.querySelectorAll('.rwpager button.rw')].map((b) => ({ b, name: (b.dataset.key ?? '').replace(/^r:/, ''), n: Number(/spend (\d+) stars?/.exec(b.getAttribute('aria-label') ?? '')?.[1] ?? 0) })).find((x) => x.n && x.n * k._star < 60);
      if (!t) return null; t.b.click(); return { name: t.name, n: t.n, who: k.kid.name }; }); await p2.waitForTimeout(400);
    const h = (await said(p2)).map(fold);
    ok('34 (R-030): the spend question reads “Spend 50 of Riley’s points?” with his face beside it; on the youngest’s page his voice is handed “<reward>. Spend N of <name>’s stars? Yes, or not now.”',
      /^Spend 50 of Riley's points\? ?Extra screen time$/.test(q) && face >= 1 && !!r && h.includes(fold(`${r.name}. Spend ${r.n} of ${r.who}’s ${r.n === 1 ? 'star' : 'stars'}? Yes, or not now.`)), { q, face, r, h });
    await p2.context().close(); });

  // 2. in the visit that made it, Undo takes the line off and gives the points back with no pad (the house's script, then the two calls)
  await step('Undo in the visit', async () => { const out = [];
    for (const script of [true, false]) { const page = await openS('look=glass&page=kid&kid=0', script); await set120(page); await spend(page);
      const u = await undoLine(page), mid = { p: await pts(page), owed: await owedN(page) }, toast = await line(page);
      await page.evaluate(() => { window.__calls = []; }); await K(page).locator('[data-act="spend-undo"]').first().click(); await page.waitForTimeout(1200);
      out.push({ script, u, mid, toast, pad: await pad(page), p: await pts(page), owed: await owedN(page), m: await line(page), after: await undoLine(page), c: (await undoCalls(page)).map((x) => x.slice(0, 40)) }); await page.context().close(); }
    ok('34 (R-030): after a spend of 50 the line under his points reads “Extra screen time is yours · Undo” (no toast “… is yours. 70 points left.”); in the same visit Undo opens no pad, takes the line off the rewards list and gives the 50 points back (120), says “Undone. 50 points back.” and the line goes (through the house’s script, and with the two calls)',
      out.every((x) => UNDO.test(x.u) && x.mid.p === 70 && x.mid.owed === 1 && !/is yours\./.test(x.toast) && x.pad === 0 && x.p === 120 && x.owed === 0 && x.m === fold('Undone. 50 points back.') && x.after === '') && /fh_spend/.test(out[0].c.join(' ')) && out[1].c.some((c) => /remove_item/.test(c)), out); });

  // 3. the page left and come back to inside ten minutes: the line is there, and Undo shows the strict pad and sends nothing until the PIN
  await step('after the visit', async () => { const page = await openS('look=glass&page=kid&kid=0'); await set120(page); await spend(page);
    await page.clock.runFor(60_000); await leaveAndBack(page); await page.waitForTimeout(500); await tab(page, 'rewards'); await page.waitForTimeout(300);
    const u = await undoLine(page); await page.evaluate(() => { window.__calls = []; }); await K(page).locator('[data-act="spend-undo"]').first().click(); await page.waitForTimeout(600);
    const shown = await pad(page), before = { c: (await undoCalls(page)).length, p: await pts(page), owed: await owedN(page) };
    await pin(page); await page.waitForTimeout(1200);
    ok('34 (R-030): a spend, the page left and opened again a minute later: “Extra screen time is yours · Undo” is still there; Undo shows the PIN pad and sends nothing (70 points, the line owed) until the PIN, then the line comes off and the points are 120',
      UNDO.test(u) && shown === 1 && before.c === 0 && before.p === 70 && before.owed === 1 && (await pts(page)) === 120 && (await owedN(page)) === 0, { u, shown, before, p: await pts(page), owed: await owedN(page) });
    await page.context().close(); });

  // 4. the panel gone home (40 s untouched), his page opened at minute 5: the same
  await step('after going home', async () => { const page = await openS('look=glass&page=kid&kid=0&home=30'); await set120(page);
    await page.evaluate(() => { for (const p of Object.values(document.querySelector('family-hub-card').hass.states)) if (p.entity_id?.startsWith('media_player.') && p.state === 'playing') p.state = 'paused'; });
    await spend(page); await page.clock.runFor(40_000); await page.waitForTimeout(600);
    const home = await page.evaluate(() => document.querySelector('family-hub-card')._page);
    await page.clock.runFor(260_000); await page.touchscreen.tap(960, 300); await page.waitForTimeout(800); await page.clock.runFor(1500); // (the screensaver is up by now: a touch brings it down)
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'kid'; c._kid = 0; await c.updateComplete; }); await page.waitForTimeout(600); await tab(page, 'rewards'); await page.waitForTimeout(300);
    const u = await undoLine(page); await page.evaluate(() => { window.__calls = []; }); await K(page).locator('[data-act="spend-undo"]').first().click(); await page.waitForTimeout(600);
    ok('34 (R-030): a spend, the panel left untouched for 40 s (it goes home), his page opened at minute 5: the line is there, and Undo shows the PIN pad and sends nothing',
      home !== 'kid' && UNDO.test(u) && (await pad(page)) === 1 && (await undoCalls(page)).length === 0 && (await pts(page)) === 70, { home, u, pad: await pad(page), c: await undoCalls(page) });
    await page.context().close(); });

  // 5. the line handed over (a parent ticked it off): the line and its Undo go; an Undo still drawn from an older read and pressed is
  //    refused by the house (nothing changes), and says so
  await step('handed over', async () => { const page = await openS('look=glass&page=kid&kid=0'); await set120(page); await spend(page); const u0 = await undoLine(page);
    const id = await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), items = (await c.hass.callWS({ type: 'todo/item/list', entity_id: 'todo.rewards_owed' })).items, it = items.find((i) => i.summary === 'Riley: Extra screen time');
      await c.hass.callService('todo', 'update_item', { item: it.uid, status: 'completed' }, { entity_id: 'todo.rewards_owed' }); return it.description.split(' ').pop(); });
    // the page has not read the list since: its Undo is still drawn, and pressed (its visit over: the pad) the house refuses it
    await page.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); k._madeHere.clear(); });
    await page.evaluate(() => { window.__calls = []; }); await K(page).locator('[data-act="spend-undo"]').first().click(); await page.waitForTimeout(500); if (await pad(page)) await pin(page); await page.waitForTimeout(1200);
    const m = await line(page), p70 = await pts(page);
    // then read again (the preview's stand-in keeps no count on the list's state, which is what a page follows in Home Assistant): no Undo
    await page.evaluate(async () => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); await k._loadOwed(); await k.updateComplete; });
    await page.waitForTimeout(400); const n = await K(page).locator('[data-act="spend-undo"]').count();
    ok('34 (R-030): once a parent has ticked the reward’s line off, an Undo pressed before the page reads the list again is refused by the house (his points stay 70) and says “That can’t be undone now. Ask a parent.”; once the list is read the Undo is gone',
      UNDO.test(u0) && n === 0 && p70 === 70 && m === fold('That can’t be undone now. Ask a parent.'), { u0, n, p70, m, id });
    await page.context().close(); });

  // 6. two taps 200 ms apart send one call
  await step('two taps', async () => { const page = await openS('look=glass&page=kid&kid=0'); await set120(page); await spend(page);
    await page.evaluate(() => { window.__calls = []; window.__spendHang = 1500; }); await still(page);
    const b = K(page).locator('[data-act="spend-undo"]').first(); await b.click(); await page.clock.runFor(200); await b.click({ force: true }).catch(() => {});
    await page.clock.runFor(3000); await page.waitForTimeout(1500);
    const c = (await calls(page, 'fh_spend')).filter((x) => /"undo":true/.test(x));
    ok('34 (R-030): two taps on Undo 200 ms apart send one call (the house’s script, once), and the points are given back once (120)', c.length === 1 && (await pts(page)) === 120, { c: c.length, p: await pts(page) });
    await page.context().close(); });

  // 7. a weekly reward: refused a second time while spent; undone, this screen and a second one (its storage cleared) can buy it again
  await step('weekly again', async () => { const page = await openS('look=glass&page=kid&kid=0&weekly=1'); await set120(page); await spend(page);
    const tapIt = async () => { await page.clock.runFor(6000); await page.waitForTimeout(300); await K(page).locator('.rw').filter({ hasText: 'Extra screen time' }).first().click(); await page.waitForTimeout(400);
      const q = await K(page).locator('.rw.ask [data-act="spend-yes"]').count(), m = await line(page); if (q) await K(page).locator('.rw.ask [data-act="spend-no"]').click(); await page.waitForTimeout(200); return { q, m }; };
    const blocked = await tapIt();
    await K(page).locator('[data-act="spend-undo"]').first().click(); await page.waitForTimeout(1200);
    const here = await tapIt();
    await page.evaluate(async () => { localStorage.clear(); const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); k._lines = []; await k._loadOwed(); await k.updateComplete; });
    const other = await tapIt();
    ok('34 (R-030): a weekly reward once spent is refused (“You’ve had Extra screen time this week.”); undone, it can be bought again on this screen and on a second one with no note of its own (the spend question is offered)',
      blocked.q === 0 && /had Extra screen time/.test(blocked.m) && here.q === 1 && other.q === 1, { blocked, here, other });
    await page.context().close(); });

  // 8. the dock turns the page to a brother: his page shows no Undo for it; back on the spender's page the visit is over (the pad); a spend
  //    that needed a parent leaves no Undo and keeps its words
  await step('a brother’s page', async () => { const page = await openS('look=glass&page=kid&kid=0'); await set120(page); await spend(page);
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._kid = 1; await c.updateComplete; }); await page.waitForTimeout(500); await tab(page, 'rewards');
    const other = await K(page).locator('[data-act="spend-undo"]').count();
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._kid = 0; await c.updateComplete; }); await page.waitForTimeout(500); await tab(page, 'rewards');
    await page.evaluate(() => { window.__calls = []; }); await K(page).locator('[data-act="spend-undo"]').first().click(); await page.waitForTimeout(500);
    const padShown = await pad(page), sent = (await undoCalls(page)).length; await page.context().close();
    const p2 = await openS('look=glass&page=kid&kid=0&unlock=0'); await p2.evaluate(async () => { const c = document.querySelector('family-hub-card'); await c.hass.callService('input_number', 'set_value', { value: 200 }, { entity_id: 'input_number.riley_points' }); });
    await tab(p2, 'rewards'); await K(p2).locator('.rw').filter({ hasText: 'Pick the family movie' }).first().click(); await p2.waitForTimeout(400);
    if (await K(p2).locator('.rw.ask [data-act="spend-yes"]').count()) { await K(p2).locator('.rw.ask [data-act="spend-yes"]').click(); await p2.waitForTimeout(400); }
    if (await pad(p2)) await pin(p2); await p2.waitForTimeout(1500);
    const big = { undo: await K(p2).locator('[data-act="spend-undo"]').count(), owed: (await owedN(p2, 'Pick the family movie')) };
    ok('34 (R-030): after a spend the dock turned to a brother shows him no Undo; back on the spender’s page Undo shows the PIN pad and sends nothing; a spend that needed a parent’s PIN leaves no Undo (owed as before)',
      other === 0 && padShown === 1 && sent === 0 && big.undo === 0 && big.owed === 1, { other, padShown, sent, big });
    await p2.context().close(); });
}
// ---- end batch 34 ----
// ---- batch 40 (R-031): end of term says what happened ----
// The week before a term's last day a reading child's Rewards tab carries one line with the date and the hour; after the sweep his own
// page shows one card, drawn from the automation's line on the asks list, until its own button is pressed; on the youngest's page it says
// stars, is heard, and its buttons are his size, low. The preview's terms end Thursday 1 April 2027 (&terms=1; &termpts=10 turns it on).
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`40: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const fold = (s) => String(s ?? '').replace(/[’‘]/g, '\'').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const week = async (qs, time) => { const page = await open(qs, time); await tab(page, 'rewards'); const t = await K(page).locator('[data-termweek]').count() ? fold(await K(page).locator('[data-termweek]').innerText()) : ''; await page.context().close(); return t; };
  // the automation's line, as it writes it
  const rec = (page, who, kid, pts, m, left, extra = {}) => page.evaluate(async ([who, kid, pts, m, left, extra]) => { const c = document.querySelector('family-hub-card');
    await c.hass.callService('todo', 'add_item', { item: `${who}: end of term`, description: 'term ' + JSON.stringify({ v: 1, id: `t20270401${kid}`, kid, who, d: '2027-04-01', pts, m, left, t: Date.now(), ...extra }) }, { entity_id: 'todo.family_hub_asks' }); await c.updateComplete; }, [who, kid, pts, m, left, extra]);
  const card = async (page) => { await page.waitForTimeout(600); return K(page).locator('[data-termcard]').count() ? fold(await K(page).locator('[data-termcard] [data-words]').innerText({ timeout: 1000 }).catch(() => '')) : ''; };
  const toKid = (page, i) => page.evaluate(async (i) => { const c = document.querySelector('family-hub-card'); c._page = 'planner'; await c.updateComplete; await new Promise((r) => setTimeout(r, 300)); c._page = 'kid'; c._kid = i; await c.updateComplete; }, i);
  const ON = 'look=glass&page=kid&terms=1&termpts=10&notes=1';

  // 1. the week before: the date and the hour; on the day: "today" and no weekday; none on the youngest's page, after 4 pm, or with end of term off
  await step('the week before', async () => {
    const first = await week(`${ON}&kid=0`, '2027-03-25T10:00:00+08:00'), early = await week(`${ON}&kid=0`, '2027-03-24T10:00:00+08:00'), day = await week(`${ON}&kid=0`, '2027-04-01T10:00:00+08:00');
    const after = await week(`${ON}&kid=0`, '2027-04-01T16:30:00+08:00'), youngest = await week(`${ON}&kid=2`, '2027-03-29T10:00:00+08:00'), off = await week('look=glass&page=kid&terms=1&kid=0', '2027-03-29T10:00:00+08:00');
    ok('40 (R-031): from a week before the term’s last day a reading child’s Rewards tab says “Term ends on Thursday 1 April. At 4:00 pm that day…”; on the day “Term ends today. At 4:00 pm…” with no weekday; none eight days before, after 4 pm, on the youngest’s page, or with end of term off',
      first === 'Term ends on Thursday 1 April. At 4:00 pm that day your points turn into marbles for the family jar.' && day === 'Term ends today. At 4:00 pm your points turn into marbles for the family jar.' && !/day\b.*day\b|Thursday/.test(day)
      && early === '' && after === '' && youngest === '' && off === '', { first, early, day, after, youngest, off }); });

  // 2. after the sweep: the card once on his own page, in full; not on a brother's; gone once pressed (here and on the next visit), the line kept and marked seen, the quiet line
  await step('the card', async () => { const page = await open(`${ON}&kid=0`, '2027-04-01T17:00:00+08:00');
    await rec(page, 'Riley', 'riley', 110, 11, 0); await rec(page, 'Charlie', 'charlie', 20, 2, 5);
    const riley = await card(page); await K(page).locator('[data-act="term-later"]').click(); await page.waitForTimeout(300); const later = await card(page);
    await toKid(page, 1); const charlie = await card(page), charlieAll = fold(await K(page).locator('[data-termcard]').innerText().catch(() => ''));
    await toKid(page, 0); const again = await card(page);
    await K(page).locator('[data-act="term-ok"]').click(); await page.waitForTimeout(800); const gone = await card(page);
    await toKid(page, 0); const next = await card(page), quiet = fold(await K(page).locator('[data-termline]').innerText().catch(() => ''));
    const line = await page.evaluate(async () => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_asks' })).items.filter((i) => /^term /.test(i.description ?? '')).map((i) => ({ s: i.summary, seen: !!JSON.parse(i.description.slice(5)).seen })));
    await page.context().close();
    ok('40 (R-031): after the sweep his page shows one card, “Your 110 points became 11 marbles for the family jar. Thank you.”; his brother’s page shows his own (“…, and 5 points stay with you.”), not Riley’s; Later closes it for the visit and it is back on the next; Got it ends it for good and leaves the line, marked seen, and the quiet line',
      riley === 'Your 110 points became 11 marbles for the family jar. Thank you.' && charlie === 'Your 20 points became 2 marbles for the family jar, and 5 points stay with you. Thank you.' && !/110/.test(charlieAll)
      && later === '' && again === riley && gone === '' && next === '' && quiet === 'End of term: 11 marbles for the family jar.' && line.length === 2 && line.find((l) => /^Riley/.test(l.s))?.seen === true && line.find((l) => /^Charlie/.test(l.s))?.seen === false, { riley, later, charlie, again, gone, next, quiet, line }); });

  // 3. the youngest: stars, never points, shown and heard; his buttons 72 px with centres below the reach line
  await step('the youngest', async () => { const page = await open(`${ON}&kid=2`, '2027-04-01T17:00:00+08:00');
    await page.evaluate(() => { window.__said = []; }); await rec(page, 'Max', 'max', 30, 3, 5); const words = await card(page);
    const heard = (await said(page)).map(fold), reach = await page.evaluate(() => innerHeight * 540 / 1080), m = (sel) => K(page).locator(sel).boundingBox();
    const okB = await m('[data-act="term-ok"]'), later = await m('[data-act="term-later"]'), read = await m('[data-act="term-read"]'), low = (b) => !!b && b.width >= 72 && b.height >= 72 && b.y + b.height / 2 > reach;
    // (the review) whole stars, as his page counts them (floor of points over his star): 44 points at 15 a star were 2 stars, 4 marbles, 4 points left
    const stars = await page.evaluate(() => { const W = customElements.get('family-hub-card').term.termWords; return [W({ pts: 40, m: 4, left: 4 }, true, 15), W({ pts: 10, m: 1, left: 2 }, true, 15), W({ pts: 40, m: 4, left: 20 }, true, 15)]; });
    await page.context().close();
    // a parent's own screen never shows the card
    const own = await (async () => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); await ctx.addInitScript(() => localStorage.setItem('fh-parent-device', '1'));
      const p = await open(`${ON}&kid=0`, '2027-04-01T17:00:00+08:00', { ctx }); await rec(p, 'Riley', 'riley', 110, 11, 0); const w = await card(p); await ctx.close(); return w; })();
    ok('40 (R-031): on the youngest’s page the card says “Your 3 stars became 3 marbles for the family jar. Thank you.” (no points), and the voice is handed the same once; Got it, Later and read-again are at least 72 px, centres below the reach line; his stars are whole ones (“Your 2 stars…”, “Your stars became 1 marble…”, “…, and 1 star stays with you.”); a parent’s own screen shows no card',
      words === 'Your 3 stars became 3 marbles for the family jar. Thank you.' && !/point/i.test(words) && heard.filter((h) => h === words).length === 1 && !heard.some((h) => /point/i.test(h)) && low(okB) && low(later) && low(read)
      && stars[0] === 'Your 2 stars became 4 marbles for the family jar. Thank you.' && stars[1] === 'Your stars became 1 marble for the family jar. Thank you.' && stars[2] === 'Your 3 stars became 4 marbles for the family jar, and 1 star stays with you. Thank you.' && own === '', { words, heard, okB, later, read, stars, own }); });
}
// ---- end batch 40 ----
// ---- batch 70 (the points plan): practice pays; day rules ----
// Practice (@grow +N) pays its points and no marble; @days, @school and @weekly decide which of his items are today's. The preview's sample
// plan is &plan=1; &terms=1 gives terms 12 Oct to 10 Dec 2026. 10 Nov 2026 is a Tuesday; the house day turns at 3 am.
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`70: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const P = 'look=glass&page=kid&plan=1&terms=1';
  const names = (page) => page.evaluate(`(${kidEl})._chores.map((c) => c.summary + (c.status === 'completed' ? ' ✓' : ''))`);
  const has = (l, t) => l.some((x) => x.replace(/ ✓$/, '') === t), done = (l, t) => l.includes(`${t} ✓`);
  const at = async (kid, time) => { const page = await open(`${P}&kid=${kid}`, time); const l = await names(page); await page.context().close(); return l; };

  // 1. practice pays its points and no marble
  await step('practice pays', async () => { const page = await open(`${P}&kid=1`, '2026-11-10T16:20:00+08:00');
    await page.evaluate(() => { window.__calls = []; });
    await page.evaluate(`(() => { const k = ${kidEl}; k._toggle(k._chores.find((c) => c.summary === 'Reading (20 min)')); })()`); await page.waitForTimeout(1500);
    const pay = (await calls(page, 'fh_add_points')).join(' | '); await page.context().close();
    ok('70: a practice item “+10 @grow” pays 10 points to him and adds no marble to the jar (grow 1)', /"points":10\b/.test(pay) && /"jar":0\b/.test(pay) && /"grow":1\b/.test(pay), pay); });

  // 2. @days: his rota days only
  await step('days', async () => { const tue = await at(1, '2026-11-10T16:20:00+08:00'), thu = await at(1, '2026-11-12T16:20:00+08:00'), thuEarly = await at(1, '2026-11-13T02:30:00+08:00');
    ok('70: “@days:mon,thu” is not on his page on a Tuesday, is on a Thursday, and still is at 2:30 am that night (the house day turns at 3 am)', !has(tue, 'Water the pots by the back door') && has(thu, 'Water the pots by the back door') && has(thuEarly, 'Water the pots by the back door'), { tue: tue.length, thu: thu.length }); });

  // 3. @school: not at a weekend or in the holidays
  await step('school', async () => { const tue = await at(1, '2026-11-10T16:20:00+08:00'), sat = await at(1, '2026-11-14T16:20:00+08:00'), hol = await at(1, '2026-12-15T16:20:00+08:00');
    const t = 'Start homework by 4:30 (timer on)';
    ok('70: “@school” is on his page on a term Tuesday, not on a Saturday, not on a Tuesday in the holidays; an item with no rule is on all three', has(tue, t) && !has(sat, t) && !has(hol, t) && [tue, sat, hol].every((l) => has(l, 'Room reset: my side and my things off the stairs (5 min)')), { tue: has(tue, t), sat: has(sat, t), hol: has(hol, t) }); });

  // 4. @weekly:sat: from Saturday until ticked; done (whatever the night did to its tick) until Monday 3 am; refuses a second tick
  await step('weekly', async () => { const t = 'Vacuum bedrooms and hall';
    const fri = await at(1, '2026-11-13T16:20:00+08:00'), sat = await at(1, '2026-11-14T10:00:00+08:00'), sun = await at(1, '2026-11-15T10:00:00+08:00');
    // paid on Saturday, then unticked by the night: Sunday shows it done, Monday 2:30 am still, Monday 10 am back to do
    const paidThen = async (time) => { const page = await open(`${P}&kid=1`, time);
      await page.evaluate(async (t) => { const c = document.querySelector('family-hub-card'); const it = (await c.hass.callWS({ type: 'todo/item/list', entity_id: 'todo.charlie_chores' })).items.find((i) => i.summary === t);
        await c.hass.callService('todo', 'update_item', { item: it.uid, status: 'needs_action', description: `${it.description} @paid:2026-11-14` }, { entity_id: 'todo.charlie_chores' }); }, t);
      await page.waitForTimeout(500); return page; };
    const p1 = await paidThen('2026-11-15T10:00:00+08:00'), sunDone = await names(p1);
    await p1.evaluate(() => { window.__calls = []; }); await p1.evaluate(`(() => { const k = ${kidEl}; k._toggle(k._chores.find((c) => c.summary === ${JSON.stringify(t)})); })()`); await p1.waitForTimeout(800);
    const again = (await calls(p1, 'todo\\.update_item|fh_add_points|fh_tick')).length; await p1.context().close();
    const p2 = await paidThen('2026-11-16T02:30:00+08:00'), monEarly = await names(p2); await p2.context().close();
    const p3 = await paidThen('2026-11-16T10:00:00+08:00'), mon = await names(p3); await p3.context().close();
    ok('70: “@weekly:sat” is not on his page on Friday, is on Saturday and Sunday until ticked; paid on Saturday it reads done on Sunday and at 2:30 am Monday, though the night unticked it, and from Monday after 3 am waits for Saturday again',
      !has(fri, t) && has(sat, t) && !done(sat, t) && has(sun, t) && done(sunDone, t) && done(monEarly, t) && !has(mon, t), { fri: has(fri, t), sat: has(sat, t), sunDone: done(sunDone, t), monEarly: done(monEarly, t), mon: has(mon, t) });
    ok('70: a weekly item already done this week refuses a second tick (no call is made)', again === 0, again); });

  // 5. (the break-it review) tags written by hand: a space after a comma, a whole weekday, a word that only starts like a tag
  await step('hand-written tags', async () => { const page = await open(`${P}&kid=1`, '2026-11-14T10:00:00+08:00');
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), L = 'todo.charlie_chores';
      for (const [item, description] of [['Rota A', '+5 @job @days:sat, sun'], ['Weekly B', '+5 @job @weekly:saturday'], ['Weekly C', '+5 @job @weekly:friday'], ['School run D', '+5 @job @school-run'], ['Email E', '+5 @job k@school.example'], ['Stopped F', '+20 @job @off']])
        await c.hass.callService('todo', 'add_item', { item, description }, { entity_id: L }); });
    await page.waitForTimeout(600); const l = await names(page); await page.context().close();
    ok('70: on a Saturday “@days:sat, sun” (a space after the comma) and “@weekly:saturday” show; “@weekly:friday” shows (from Friday); “@school-run” and “k@school…” are not the school rule (they show); a job tagged “@off” shows on no day', ['Rota A', 'Weekly B', 'Weekly C', 'School run D', 'Email E'].every((t) => has(l, t)) && !has(l, 'Stopped F'), l.filter((x) => /^(Rota|Weekly|School run|Email|Stopped)/.test(x))); });
}
// ---- end batch 70 ----

// ---- batch days-in-term (0.39.27): a job's weekdays and "school days only" stand together ----
{ const names = (page) => page.evaluate(`(${kidEl})._chores.map((c) => c.summary)`), t = 'Water the pots by the back door';
  const at = async (time, extra = '&planterm=1') => { const page = await open(`look=glass&page=kid&plan=1&terms=1&kid=1${extra}`, time); const l = await names(page); await page.context().close(); return l.includes(t); };
  try {
    const thu = await at('2026-11-12T16:20:00+08:00'), tue = await at('2026-11-10T16:20:00+08:00'), hol = await at('2026-12-17T16:20:00+08:00'), holPlain = await at('2026-12-17T16:20:00+08:00', '');
    ok('days in term: “@days:mon,thu @school” is on his page on a term Thursday, not on a term Tuesday, and not on a Thursday in the holidays (without @school it is there in the holidays, as before)', thu && !tue && !hol && holPlain, { thu, tue, hol, holPlain });
  } catch (e) { ok(`days in term (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 100)})`, false); }
}
// ---- end batch days-in-term ----
// ---- batch 71 (the points plan): the whole day on one page ----
// A reading child's page is a day board: Routines (this part of the day open, the others one line each, a tap opens one), Practice and Jobs
// (every item for today), side by side at the wall, two columns on the iPad, one on a phone. The youngest keeps Now and Next under his reach
// line and gains a strip of every picture of this part of the day. The sample plan (&plan=1&terms=1): 10 Nov 2026 a term Tuesday.
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`71: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const P = 'page=kid&plan=1&terms=1';
  const BOARD = (k) => { const r = k.shadowRoot, b = r.querySelector('.board'); if (!b) return null;
    const lists = [...b.querySelectorAll('.blist')].map((l) => ({ col: l.parentElement.dataset.col, over: l.scrollHeight - l.clientHeight, more: l.parentElement.querySelector('.bmore')?.textContent ?? '' }));
    const rows = [...b.querySelectorAll('.job, .fold')].map((x) => ({ h: x.offsetHeight, t: x.querySelector('.t') ? parseFloat(getComputedStyle(x.querySelector('.t')).fontSize) : parseFloat(getComputedStyle(x).fontSize) }));
    return { cols: getComputedStyle(b).gridTemplateColumns.split(' ').length, flex: getComputedStyle(b).display, order: [...b.querySelectorAll('.bcol')].map((c) => [c.dataset.col, Math.round(c.getBoundingClientRect().top), Math.round(c.getBoundingClientRect().left)]), lists, rows,
      folds: [...b.querySelectorAll('.fold')].map((f) => f.textContent.replace(/\s+/g, ' ').trim()), parts: [...b.querySelectorAll('.bpart')].map((p) => p.dataset.part) }; };
  const read = (page) => page.evaluate(`(${BOARD})(${kidEl})`);

  // 1. every row of the sample plan is in view without scrolling at 1920 x 1080, in each look (a Tuesday and a Saturday, both reading boys)
  await step('fit', async () => { const bad = [];
    for (const look of ['glass', 'glass-dark', 'fridge', 'orbit', 'sports', 'obsidian']) for (const [kid, time] of [[0, '2026-11-10T16:20:00+08:00'], [1, '2026-11-10T16:20:00+08:00'], [0, '2026-11-14T10:00:00+08:00']]) {
      const q = look === 'glass-dark' ? `look=glass&dark=1&${P}&kid=${kid}` : `look=${look}&${P}&kid=${kid}`;
      const page = await open(q, time); const b = await read(page); await page.context().close();
      if (!b) { bad.push(`${look} ${kid} ${time.slice(5, 10)}: no board`); continue; }
      for (const l of b.lists) if (l.over > 1 || l.more) bad.push(`${look} ${kid} ${time.slice(5, 10)} ${l.col}: ${l.over} px over ${l.more}`);
      // (the break-it review) three columns at the wall in every look, not only Glass
      if (time.includes('11-10') && b.cols !== 3) bad.push(`${look} ${kid}: ${b.cols} columns`); }
    ok('71: at 1920 × 1080 in all six looks every row of the sample plan’s board is in view without scrolling (both reading boys, a Tuesday and a Saturday)', bad.length === 0, bad); });

  // 2. rows at least 44 px (about 48), words at least 15 px; three columns at the wall
  await step('rows', async () => { const page = await open(`look=glass&${P}&kid=1`, '2026-11-10T16:20:00+08:00'); const b = await read(page); await page.context().close();
    const low = b.rows.filter((r) => r.h < 44), small = b.rows.filter((r) => r.t < 15);
    ok('71: at the wall the board has three columns (Routines, Practice, Jobs) and every row is at least 44 px high with words at least 15 px', b.cols === 3 && b.order.map((x) => x[0]).join() === 'routines,practice,jobs' && b.rows.length >= 8 && !low.length && !small.length, { cols: b.cols, n: b.rows.length, low, small }); });

  // 3. a folded part of the day says its count, and a tap opens it (batch 42's "the bedtime line unfolds its jobs", folded in)
  await step('folds', async () => { const page = await open(`look=glass&${P}&kid=1`, '2026-11-10T16:20:00+08:00'); const b1 = await read(page);
    await K(page).locator('[data-fold="bed"]').click(); await page.waitForTimeout(400); const b2 = await read(page);
    const rows = await K(page).locator('.bpart[data-part="bed"] .job').count(); await page.context().close();
    // (batch 75) rewritten: a part of the day that is over says what was left as “not done”
    ok('71: after school the board opens “After school” and folds the others, each saying its count (“Morning · 4 not done”, “Bedtime · 3 to do”); a tap on Bedtime opens its three steps and folds After school',
      b1.parts.join() === 'after' && b1.folds.some((f) => /Morning · 4 not done/.test(f)) && b1.folds.some((f) => /Bedtime · 3 to do/.test(f)) && b2.parts.join() === 'bed' && rows === 3 && b2.folds.some((f) => /After school · 3 to do/.test(f)), { b1: [b1.parts, b1.folds], b2: [b2.parts, b2.folds], rows }); });

  // 4. a done part reads "done"; the ring counts the whole day
  await step('done part', async () => { const page = await open(`look=glass&${P}&kid=1`, '2026-11-10T16:20:00+08:00');
    await page.evaluate(`(async () => { const k = ${kidEl}; const h = document.querySelector('family-hub-card').hass;
      for (const c of k._chores.filter((x) => x.slot === 'am' && x.lane === 'routine')) await h.callService('todo', 'update_item', { item: c.uid, status: 'completed' }, { entity_id: 'todo.charlie_chores' }); })()`);
    await page.waitForTimeout(800); const b = await read(page); const ring = await K(page).locator('.ring').getAttribute('aria-label'); await page.context().close();
    ok('71: a part of the day with every step ticked folds to “Morning · done”; the ring counts the part he is in with every practice and job of today (0 of 9: the morning is not in it)', b.folds.some((f) => /Morning · done/.test(f)) && ring === '0 of 9 done', { folds: b.folds, ring }); });

  // (the break-it review) the part he opened is his: another child's page opens at its own part; an older child's lines carry no pictures
  await step('pick and older', async () => { const page = await open(`look=glass&${P}&kid=0&older=1`, '2026-11-10T16:20:00+08:00');
    await K(page).locator('[data-fold="bed"]').click(); await page.waitForTimeout(300); const r0 = await read(page);
    await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._kid = 1; }); await page.waitForTimeout(800); const r1 = await read(page);
    const pics = await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._kid = 0; return new Promise((res) => setTimeout(() => res([...c.shadowRoot.querySelector('fh-kid').shadowRoot.querySelectorAll('.fold, .bpart > h3')].map((e) => e.textContent).join(' ')), 800)); });
    await page.context().close();
    // (batch 75) rewritten: an older child's folded lines and headings carry the same pictures as his brother's
    ok('71: the part of the day one child opened does not open on the next child’s page, and an older child’s folded lines and headings carry their pictures (batch 75)', r0.parts.join() === 'bed' && r1.parts.join() === 'after' && /🌙/u.test(pics) && /☀️/u.test(pics), { r0: r0.parts, r1: r1.parts, pics }); });

  // 5. the iPad: two columns, Routines then Practice over Jobs; a phone: one column in the wall's order
  await step('sizes', async () => { const pi = await open(`look=glass&${P}&kid=1`, '2026-11-10T16:20:00+08:00', { w: 1180, h: 820 }); const bi = await read(pi); await pi.context().close();
    const pp = await open(`look=glass&${P}&kid=1`, '2026-11-10T16:20:00+08:00', { w: 390, h: 844 }); const bp = await read(pp); await pp.context().close();
    const [r, p, j] = bi.order, tops = bp.order.map((x) => x[1]);
    ok('71: on the iPad the board has two columns (Practice above Jobs, beside Routines); on a phone one column, Routines, Practice, Jobs from the top',
      bi.cols === 2 && p[2] > r[2] && j[2] === p[2] && j[1] > p[1] && bp.order.map((x) => x[0]).join() === 'routines,practice,jobs' && tops[0] < tops[1] && tops[1] < tops[2] && new Set(bp.order.map((x) => x[2])).size === 1, { ipad: bi.order, phone: bp.order }); });

  // 6. one job at a time stays a parent's choice: the eldest with `focus: true` keeps Now and Next; the middle boy with none set has the board
  await step('choice', async () => { const page = await open(`look=glass&${P}&kid=0&nownext=1`, '2026-11-10T16:20:00+08:00');
    const one = await page.evaluate(`(() => { const r = (${kidEl}).shadowRoot; return { focus: !!r.querySelector('.focus'), board: !!r.querySelector('.board') }; })()`); await page.context().close();
    ok('71: “One job at a time” switched on keeps Now and Next (no board); a reader with it unset has the board (lines 1 to 5)', one.focus && !one.board, one); });

  // 7. the youngest's strip: every picture of this part of the day, his jobs after a line; a done one reads done; a tap says its name
  await step('strip', async () => { const page = await open(`look=glass&${P}&kid=2`, '2026-11-14T08:00:00+08:00');
    const want = await page.evaluate(`(() => { const k = ${kidEl}; return [...k._block().routineNow, ...k._chores.filter((c) => c.lane === 'job')].map((c) => c.uid); })()`);
    const now = await page.evaluate(`(() => { const k = ${kidEl}; const c = k._block().todo[0]; k._toggle(c); return c.uid; })()`); await page.waitForTimeout(1500);
    const st = await page.evaluate(`(() => { const r = (${kidEl}).shadowRoot; return [...r.querySelectorAll('.strip [data-strip]')].map((b) => ({ uid: b.dataset.strip, done: b.hasAttribute('data-done'), w: b.offsetWidth, h: b.offsetHeight, top: b.getBoundingClientRect().bottom <= r.querySelector('.nowrow').getBoundingClientRect().top })); })()`);
    await page.evaluate(() => { window.__said = []; }); const other = st.find((x) => x.uid !== now);
    await K(page).locator(`.strip [data-strip="${other.uid}"]`).click(); await page.waitForTimeout(400); const s = await said(page);
    const name = await page.evaluate(`(${kidEl})._chores.find((c) => c.uid === ${JSON.stringify(other.uid)}).summary`); await page.context().close();
    ok('71: the youngest’s page has a strip above Now and Next with every picture of his morning and his jobs for today, each at least 72 px; the one he ticked reads done',
      st.map((x) => x.uid).join() === want.join() && st.every((x) => x.w >= 72 && x.h >= 72 && x.top) && st.find((x) => x.uid === now)?.done && st.filter((x) => x.done).length === 1, { want: want.length, st });
    ok('71: a tap on a picture in his strip says its name, once, and ticks nothing', s.length === 1 && s[0] === `${name}.`, s); });
}
// ---- end batch 71 ----

// ---- batch 72 (the points plan): first the routine, then the jobs ----
// While the part of the day he is in has routine steps left, his practice and family jobs wait (dimmed, one line: "First your routine: 2 to go");
// a tap on one ticks nothing and nudges the routine. A missed earlier part never locks a later one; `@open` jobs, rewards, a running timer and a
// job a parent sent back never wait; a parent's "Open jobs today" (a parent's window or own screen) opens them on that screen for the day; the
// card's `routine_first: false` leaves the page as batch 71 made it. The youngest's strip: a padlock, and his line said once. &first=1 is the
// card's default (on); the preview's children have it off otherwise. The sample plan: 10 Nov 2026 a term Tuesday; 14 Nov a Saturday.
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`72: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const P = 'page=kid&plan=1&terms=1&first=1', TUE = '2026-11-10T16:20:00+08:00', SAT = '2026-11-14T08:30:00+08:00';
  const LOCK = (k) => { const r = k.shadowRoot; return { line: r.querySelector('[data-first]')?.querySelector('.bft')?.textContent ?? '', openBtn: !!r.querySelector('[data-act="open-jobs"]'),
    cols: [...r.querySelectorAll('.bcol[data-locked]')].map((c) => c.dataset.col), locked: [...r.querySelectorAll('.job.row[data-locked]')].map((x) => x.querySelector('.t').textContent.trim()),
    open: [...r.querySelectorAll('.board .bcol:not([data-col="routines"]) .job.row:not([data-locked])')].map((x) => x.querySelector('.t').textContent.trim()) }; };
  const lock = (page) => page.evaluate(`(${LOCK})(${kidEl})`);
  // ticks a part's routine steps through Home Assistant (as another screen would), all of them or all but `leave`
  const tickRoutine = (page, list, slot, leave = 0) => page.evaluate(`(async () => { const k = ${kidEl}, h = document.querySelector('family-hub-card').hass;
    const xs = k._chores.filter((x) => x.lane === 'routine' && x.slot === '${slot}' && x.status !== 'completed'); for (const c of xs.slice(0, xs.length - ${leave})) await h.callService('todo', 'update_item', { item: c.uid, status: 'completed' }, { entity_id: '${list}' }); })()`);
  const rowClick = async (page, name) => { await K(page).locator('.job.row', { hasText: name }).locator('.hit').click({ force: true }); await page.waitForTimeout(500); };

  // 1. after school, two routine steps left: the practice and the jobs wait; a tap ticks nothing and nudges the routine; the last step opens them
  await step('locked, then open', async () => { const page = await open(`look=glass&${P}&kid=1`, TUE); await tickRoutine(page, 'todo.charlie_chores', 'after', 2); await page.waitForTimeout(800);
    const a = await lock(page), n0 = (await calls(page, 'update_item')).length;
    await rowClick(page, 'Read Max a story'); const nudged = await page.evaluate(`!!(${kidEl}).shadowRoot.querySelector('.bcol[data-col="routines"][data-nudge]')`);
    const n1 = (await calls(page, 'update_item')).length, snd = await page.evaluate(() => (window.__fhSounds ?? []).slice(-1)[0]?.s);
    ok('72: after school with two routine steps left, Practice and Family jobs are dimmed under “First your routine: 2 to go”, every practice and job but the `@open` one waits, and a tap on one ticks nothing, plays the locked sound and nudges the routine',
      a.line === 'First your routine: 2 to go' && a.cols.join() === 'practice,jobs' && a.locked.includes('Read Max a story (10 min)') && a.locked.includes('Reading (20 min)') && !a.locked.includes('Set the table for dinner') && n1 === n0 && nudged && snd === 'locked', { a, n0, n1, nudged, snd });
    // the routine's two last steps, ticked on this page: the lock lifts with the last, and that tick plays one sound (its own)
    const r = await page.evaluate(`(${kidEl})._chores.filter((x) => x.lane === 'routine' && x.slot === 'after' && x.status !== 'completed').map((x) => x.summary)`);
    await rowClick(page, r[0]); await page.clock.runFor(2500); await page.waitForTimeout(300);
    const before = await page.evaluate(() => (window.__fhSounds ?? []).length);
    await rowClick(page, r[1]); await page.waitForTimeout(200); const opening = await page.evaluate(`[...(${kidEl}).shadowRoot.querySelectorAll('.bcol[data-opening]')].map((c) => c.dataset.col).join()`);
    await page.clock.runFor(1600); await page.waitForTimeout(300);
    const after = await page.evaluate((b) => (window.__fhSounds ?? []).slice(b).map((x) => x.s), before), b = await lock(page);
    const m0 = (await calls(page, 'update_item')).length; await rowClick(page, 'Read Max a story'); const m1 = (await calls(page, 'update_item')).length;
    await page.context().close();
    ok('72: the routine’s last tick opens Practice and Family jobs (they spring once) with that tick’s one sound, never a second; then a tap on a job ticks it',
      opening === 'practice,jobs' && after.length === 1 && b.line === '' && b.locked.length === 0 && b.cols.length === 0 && m1 === m0 + 1, { opening, after, b, m0, m1 }); });

  // 2. a missed morning never locks the afternoon
  await step('missed morning', async () => { const page = await open(`look=glass&${P}&kid=1`, TUE); await tickRoutine(page, 'todo.charlie_chores', 'after'); await page.waitForTimeout(800);
    const a = await lock(page), folds = await page.evaluate(`[...(${kidEl}).shadowRoot.querySelectorAll('.fold')].map((f) => f.textContent.replace(/\\s+/g, ' ').trim())`); await page.context().close();
    ok('72: with the after-school routine done and the whole morning missed (“Morning · 4 not done”, batch 75), nothing waits', a.line === '' && a.locked.length === 0 && folds.some((f) => /Morning · 4 not done/.test(f)), { a, folds }); });

  // 3. `@open` never waits; rewards stay open
  await step('open and rewards', async () => { const page = await open(`look=glass&${P}&kid=0`, TUE);
    const a = await lock(page), n0 = (await calls(page, 'update_item')).length; await rowClick(page, 'Bins out and back'); const n1 = (await calls(page, 'update_item')).length;
    await tab(page, 'rewards'); await K(page).locator('button.rw', { hasText: 'Extra screen time' }).click(); await page.waitForTimeout(500);
    const q = await K(page).locator('.rwq').count(); await page.context().close();
    ok('72: with his routine left, a job tagged `@open` (“Bins out and back”) is not dimmed and a tap ticks it; his Rewards tab still spends (the question opens)',
      a.line !== '' && !a.locked.includes('Bins out and back') && a.open.includes('Bins out and back') && n1 === n0 + 1 && q === 1, { a, n0, n1, q }); });

  // 4. a parent's way through: "Open jobs today" only in a parent's window, and it holds on this screen for the day
  await step('open jobs today', async () => { const page = await open(`look=glass&${P}&kid=0&unlock=5`, TUE); const a = await lock(page);
    const opened = await parentOpen(page); await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._page = 'kid'; c._kid = 0; }); await page.waitForTimeout(600);
    const b = await lock(page); await K(page).locator('[data-act="open-jobs"]').click(); await page.waitForTimeout(500); const c = await lock(page);
    const kept = await page.evaluate(() => localStorage.getItem('fh-jobs-open-riley'));
    const ctx = page.context(); await page.close();
    const p2 = await open(`look=glass&${P}&kid=0`, '2026-11-10T18:00:00+08:00', { ctx }); const d = await lock(p2); await p2.close();
    const p3 = await open(`look=glass&${P}&kid=0`, '2026-11-11T16:20:00+08:00', { ctx }); const e = await lock(p3); await ctx.close();
    ok('72: “Open jobs today” is not offered on a locked shared screen, is in a parent’s window, and opens his jobs on this screen until the house day turns (still open at 6 pm; waiting again the next afternoon)',
      !a.openBtn && opened && b.openBtn && c.line === '' && c.locked.length === 0 && kept === '"2026-11-10"' && d.line === '' && e.line !== '', { a: a.openBtn, opened, b: b.openBtn, c, kept, d: d.line, e: e.line }); });

  // 5. a running timer, and a job a parent sent back, never wait
  await step('timer and not yet', async () => { const page = await open(`look=glass&${P}&kid=1`, TUE);
    // (batch 30a) a timer is kept per browser and followed from there: seeded as his page would keep it
    await page.evaluate(`(() => { const k = ${kidEl}; const c = k._chores.find((x) => x.summary.startsWith('Reading')); localStorage.setItem('fh-practice-charlie', JSON.stringify({ uid: c.uid, end: Date.now() + 600000, mins: 20 })); })()`);
    await page.clock.runFor(2000); await page.waitForTimeout(400);
    const a = await lock(page); await page.context().close();
    ok('72: the practice whose timer runs does not wait, with his routine left', a.line !== '' && !a.locked.includes('Reading (20 min)') && a.locked.includes('Read Max a story (10 min)'), a); });

  // 6. the youngest: his strip's waiting jobs carry a padlock, and a tap says his line once (never the job's name); an `@open` job says its name
  await step('youngest', async () => { const page = await open(`look=glass&${P}&kid=2`, SAT);
    const st = await page.evaluate(`[...(${kidEl}).shadowRoot.querySelectorAll('.strip [data-strip]')].map((b) => ({ n: b.getAttribute('aria-label'), lk: b.hasAttribute('data-locked'), pad: !!b.querySelector('.slock') }))`);
    await page.evaluate(() => { window.__said = []; }); await K(page).locator('.strip [data-strip][data-locked]').first().click(); await page.waitForTimeout(400); const s1 = await said(page);
    await page.clock.runFor(4000); await page.evaluate(() => { window.__said = []; });
    await K(page).locator('.strip [data-strip][aria-label^="Help set the table"]').click(); await page.waitForTimeout(400); const s2 = await said(page);
    await page.context().close();
    const lk = st.filter((x) => x.lk);
    ok('72: on a Saturday morning with his routine left the youngest’s strip has a padlock on each job that waits (not on `@open` ones), and a tap on one says “First, your routine. Then jobs!” once',
      lk.length === 2 && lk.every((x) => x.pad && /after your routine/.test(x.n)) && st.some((x) => !x.lk && /set the table/i.test(x.n)) && s1.length === 1 && s1[0] === 'First, your routine. Then jobs!' && s2.length === 1 && s2[0] === 'Help set the table.', { st, s1, s2 }); });

  // 7. the switch off: the page as batch 71 made it
  await step('switch off', async () => { const page = await open(`look=glass&${P}&kid=1`, TUE); const on = await lock(page);
    await page.evaluate(() => { const c = document.querySelector('family-hub-card'); const cfg = structuredClone(c._config); cfg.kids[1].routine_first = false; c.setConfig(cfg); c._page = 'kid'; c._kid = 1; }); await page.waitForTimeout(800);
    const off = await lock(page), n0 = (await calls(page, 'update_item')).length; await rowClick(page, 'Read Max a story'); const n1 = (await calls(page, 'update_item')).length;
    // (the break-it review) the whole board compared, row by row: its words, ticks and what waits (the row ticked above is put back first)
    const ROWS = `[...(${kidEl}).shadowRoot.querySelectorAll('.board .job, .board .fold')].map((x) => [x.textContent.replace(/\\s+/g, ' ').trim(), x.classList.contains('done'), x.hasAttribute('data-locked')].join('|')).join('/')`;
    await page.evaluate(`(async () => { const k = ${kidEl}, h = document.querySelector('family-hub-card').hass; const c = k._chores.find((x) => x.summary.startsWith('Read Max')); await h.callService('todo', 'update_item', { item: c.uid, status: 'needs_action' }, { entity_id: 'todo.charlie_chores' }); })()`); await page.waitForTimeout(800);
    const p2 = await open(`look=glass&page=kid&plan=1&terms=1&kid=1`, TUE); const b71 = await p2.evaluate(ROWS);
    const b72 = await page.evaluate(ROWS); await p2.context().close(); await page.context().close();
    ok('72: “Routine first” is on with nothing set (the card’s default); `routine_first: false` leaves the board as batch 71 made it (no line, nothing dimmed, a tap ticks)',
      on.line !== '' && off.line === '' && off.locked.length === 0 && off.cols.length === 0 && n1 === n0 + 1 && b71 === b72 && b71.length > 100, { on: on.line, off, n0, n1, same: b71 === b72 }); });

  // 8. (the break-it review) one job at a time keeps the line under Now and Next; a parent's own screen never waits; nor does the school morning's window
  await step('other pages', async () => { const p1 = await open(`look=glass&${P}&kid=0&nownext=1`, TUE);
    const one = await p1.evaluate(`(() => { const r = (${kidEl}).shadowRoot; return { focus: !!r.querySelector('.focus'), line: r.querySelector('[data-first] .bft')?.textContent ?? '' }; })()`); await p1.context().close();
    const p2 = await open(`look=glass&${P}&kid=0`, TUE); await p2.evaluate(() => localStorage.setItem('fh-parent-device', '1')); const ctx = p2.context(); await p2.close();
    const p3 = await open(`look=glass&${P}&kid=0`, TUE, { ctx }); const own = await lock(p3); await ctx.close();
    const p4 = await open(`look=glass&${P}&kid=1`, '2026-11-10T07:20:00+08:00'); await p4.evaluate(() => { const c = document.querySelector('family-hub-card'); c._page = 'kid'; c._kid = 1; }); await p4.waitForTimeout(800);
    const am = await p4.evaluate(`(() => { const r = (${kidEl}).shadowRoot; return { later: !!r.querySelector('[data-latertoday]'), line: !!r.querySelector('[data-first]'), locked: r.querySelectorAll('.job.row[data-locked]').length }; })()`); await p4.context().close();
    ok('72: with one job at a time on, the line shows under Now and Next; on a parent’s own screen nothing waits; in the school morning’s window “Later today” is as it was, with nothing waiting',
      one.focus && one.line === 'First your routine: 3 to go' && own.line === '' && own.locked.length === 0 && am.later && !am.line && am.locked === 0, { one, own, am }); });
}
// ---- end batch 72 ----
// ---- batch 75: the children's pages, reviewed ----
// The two reading boys have one page: older mode and "Words" no longer change its layout (a small picture beside every job, the parts' pictures,
// the feelings faces with "Talk to a parent" under them). A reader's Studio button says "Studio after your jobs" with no count and no line
// over it (the day ring is the page's one count); the youngest's keeps his. A part of the day that is over folds below what is still to
// come, quietly, as "Morning · 4 not done", and still opens. Settings' Reading offers Pictures and Words. The sample plan, a term Tuesday.
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`75: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const P = 'page=kid&plan=1&terms=1&first=1', TUE = '2026-11-10T16:20:00+08:00';
  const hero = (page) => page.evaluate(`(() => { const r = (${kidEl}).shadowRoot, b = r.querySelector('.hero .studio'); return { text: b?.innerText.replace(/\\s+/g, ' ').trim() ?? '', label: b?.getAttribute('aria-label') ?? '', locked: !!b?.hasAttribute('data-locked'), words: r.querySelector('.hero').innerText.replace(/\\s+/g, ' ').trim() }; })()`);
  // what a reading child's page is made of, with his own words left out: the shape both boys must share
  const SHAPE = (k) => { const r = k.shadowRoot, rows = [...r.querySelectorAll('.board .job.row')];
    return { rows: rows.length, pics: rows.filter((x) => (x.querySelector('.jpic')?.textContent ?? '').trim()).length, parts: [...r.querySelectorAll('.bcol[data-col="routines"] .fold, .bcol[data-col="routines"] .bpart > h3')].map((x) => /\p{Extended_Pictographic}/u.test(x.textContent)),
      faces: r.querySelectorAll('.feelcard .feel button').length, talk: (r.querySelector('.hero [data-act="talk"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(), priv: r.querySelectorAll('[data-private]').length,
      side: [...r.querySelectorAll('.side > *')].map((x) => x.className) }; };

  // 1. the Studio button: words, no count, no line over it; the youngest keeps his count (a guard)
  await step('studio', async () => { const out = {};
    for (const [kid, qs] of [[0, '&older=1'], [1, ''], [2, '']]) { const page = await open(`look=glass&${P}&kid=${kid}${qs}`, TUE); out[kid] = await hero(page); await page.context().close(); }
    ok('75: a reading child’s Studio button reads “Studio after your jobs” (no count, its name the words shown: the break-it review) with no line over it, for the eldest in older mode and the middle child',
      [0, 1].every((k) => out[k].locked && out[k].text === 'Studio after your jobs' && out[k].label === 'Studio after your jobs' && !/\d/.test(out[k].text) && !/First jobs, then/.test(out[k].words)), out);
    ok('75 (a guard): the youngest’s button keeps his count and his line', out[2].locked && /\d+ jobs? to go/.test(out[2].text) && /First jobs, then my look/.test(out[2].words), out[2]); });

  // 2. a part of the day that is over: below the rest, quieter, "not done"; a later part keeps "to do"
  await step('past part', async () => { const page = await open(`look=glass&${P}&kid=1`, TUE);
    const r = await page.evaluate(`(() => { const c = (${kidEl}).shadowRoot.querySelector('.bcol[data-col="routines"] .blist'); return [...c.children].map((x) => ({ k: x.dataset.part ? 'open:' + x.dataset.part : 'fold:' + x.dataset.fold, past: x.hasAttribute('data-past'), t: x.textContent.replace(/\\s+/g, ' ').trim(), bg: getComputedStyle(x).backgroundColor })); })()`);
    const am = r.find((x) => x.k === 'fold:am'), bed = r.find((x) => x.k === 'fold:bed');
    ok('75: after school the routines read in the day’s order from where he is: “After school” open, then “Bedtime · 3 to do”, then the missed morning, quieter, as “Morning · 4 not done”',
      r.map((x) => x.k).join() === 'open:after,fold:bed,fold:am' && am.past && !bed.past && /Morning · 4 not done/.test(am.t) && /Bedtime · 3 to do/.test(bed.t) && /rgba\(0, 0, 0, 0\)|transparent/.test(am.bg) && !/rgba\(0, 0, 0, 0\)|transparent/.test(bed.bg), r);
    // it is never locked: a tap opens it, and a step of it ticks
    await K(page).locator('[data-fold="am"]').click(); await page.waitForTimeout(400);
    const h = (await K(page).locator('.bpart[data-part="am"] > h3').innerText()).replace(/\s+/g, ' ').trim(), n = await K(page).locator('.bpart[data-part="am"] .job.row').count(), n0 = (await calls(page, 'update_item')).length;
    await K(page).locator('.bpart[data-part="am"] .job.row .hit').first().click(); await page.waitForTimeout(700); const n1 = (await calls(page, 'update_item')).length;
    await page.context().close();
    ok('75: a tap on the missed morning opens its four steps (“Morning · 4 not done”), and a step of it ticks', /Morning · 4 not done/.test(h) && n === 4 && n1 === n0 + 1, { h, n, n0, n1 }); });

  // 3. one page for both reading boys: the eldest in older mode and the middle child are made of the same parts
  await step('one layout', async () => { const out = {};
    for (const [kid, qs] of [[0, '&older=1'], [1, '']]) { const page = await open(`look=glass&${P}&kid=${kid}${qs}`, TUE); out[kid] = await page.evaluate(`(${SHAPE})(${kidEl})`); await page.context().close(); }
    const same = (k) => out[k].rows > 5 && out[k].pics === out[k].rows && out[k].parts.length === 3 && out[k].parts.every(Boolean) && out[k].faces === 5 && out[k].talk === '💬Talk to a parent' && out[k].priv === 0;
    ok('75: the eldest in older mode and the middle child have one page: a picture beside every job, each part of the day with its picture, the five faces, “Talk to a parent” on his own card, no card of their own, and the same cards down the side',
      same(0) && same(1) && JSON.stringify(out[0].side) === JSON.stringify(out[1].side), out); });

  // (the break-it review) the new button and words fit a short panel: "Talk to a parent" and the Studio button wholly inside his card, the Studio button one line
  await step('short panel', async () => { const out = [];
    for (const [w, h] of [[1312, 668], [1180, 820]]) for (const look of ['glass', 'sports']) for (const q of ['&older=1&kid=0', '&kid=1']) { const page = await open(`look=${look}&${P}${q}`, TUE, { w, h });
      out.push(await page.evaluate(`(() => { const k = (${kidEl}).shadowRoot, hb = k.querySelector('.hero').getBoundingClientRect(), t = k.querySelector('.hero [data-act="talk"]')?.getBoundingClientRect(), st = k.querySelector('.hero .studio'), sb = st.getBoundingClientRect();
        return { size: '${w}x${h} ${look}${q}', talk: !!t && t.top >= hb.top && t.bottom <= sb.top, studio: sb.bottom <= Math.min(hb.bottom, innerHeight) + 0.5 && st.scrollHeight <= st.clientHeight + 1 && st.clientHeight <= 56 }; })()`)); await page.context().close(); }
    ok('75: at 1312 × 668 and on the iPad, in Glass and Home Ground, “Talk to a parent” sits on his card over the Studio button, and “Studio after your jobs” is one line wholly in the card, for both reading boys', out.every((x) => x.talk && x.studio), out); });

  // 4. Settings: Reading is Pictures or Words; a child on the old "Both" reads as Words
  await step('reading', async () => { const page = await open('look=glass&page=planner&sheet=settings&pane=children&skid=1');
    const seg = C(page).locator('fh-settings .seg[aria-label="Reading"] button'), b = await seg.evaluateAll((l) => l.map((x) => [x.textContent.trim(), x.getAttribute('aria-pressed')]));
    await page.context().close();
    ok('75: Settings, Children, “Reading” offers Pictures and Words, and the middle child (set to the old “Both”) reads as Words', JSON.stringify(b) === JSON.stringify([['Pictures', 'false'], ['Words', 'true']]), b); });
}
// ---- end batch 75 ----
// ---- batch 42: the older boys' page, buttons that answer ----
// R-061: "Asked" answers a tap with its line and an Undo (at least 8 s) that takes the ask off the list and the notice off the phones;
// "N to go" names a job of today's that covers it (or gets him closer); the locked Studio button rings the jobs that count for 3 s.
// R-063: his week lists his own events first, through to Sunday, then the family's; an all-day event of several days stays to its last day.
// (R-061's bedtime line went in with batch 71, R-064's "Talk to a parent" with batch 75; the board's Hat tile is in phase3.)
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`42: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const fold = (s) => String(s ?? '').replace(/[’‘]/g, '\'').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  // the page's line without its Undo button's word
  const line = async (page) => fold(await K(page).locator('.says .toast:not([data-closing])').evaluate((t) => [...t.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('')).catch(() => ''));
  const setPts = (page, v) => page.evaluate(async (v) => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid'); await c.hass.callService('input_number', 'set_value', { value: v }, { entity_id: k._e.points }); await c.updateComplete; await k.updateComplete; }, v);
  const openAsks = (page) => page.evaluate(async () => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_asks' })).items.filter((i) => i.status === 'needs_action' && /^ask /.test(i.description ?? '')).length);
  const undo = (page) => K(page).getByRole('button', { name: 'Undo', exact: true });

  // 1. "Asked" on a reward: the line and its Undo; Undo takes it back
  await step('asked, a reward', async () => { const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'); await setPts(page, 300); await tab(page, 'rewards');
    const row = K(page).locator('button.rw').filter({ hasText: 'Pick the family movie' }).first();
    await row.click(); await page.waitForTimeout(300); await K(page).locator('.rw.ask[data-ask] [data-act="ask-send"]').click(); await page.waitForTimeout(700);
    const asked0 = await openAsks(page); await page.clock.runFor(6000);
    await row.click(); await page.waitForTimeout(300);
    const m = await line(page), n = await undo(page).count(); await page.clock.runFor(7500); const still = await undo(page).count();
    await row.click(); await page.waitForTimeout(300); await undo(page).click(); // (a fresh tap: the first line has had its 8 s) await page.waitForTimeout(700);
    const asked1 = await openAsks(page), clear = await calls(page, 'notify\\.mobile_app_alex .*clear_notification'), m2 = await line(page), chip = await row.locator('[data-asked]').count();
    await page.context().close();
    ok('42 (R-061): a tap on an asked reward says “Asked. Waiting for a parent: Pick the family movie.” and offers “Undo”, still there 7.5 s on; Undo takes the ask off the list and its notice off the phone (“Undone. Not asked any more: Pick the family movie.”), and the row is no longer “Asked”',
      m === 'Asked. Waiting for a parent: Pick the family movie.' && n === 1 && still === 1 && asked0 === 1 && asked1 === 0 && clear.length === 1 && m2 === 'Undone. Not asked any more: Pick the family movie.' && chip === 0, { m, n, still, asked0, asked1, clear, m2, chip }); });

  // 2. "Asked" on a job that waits for a parent: the chip is a button (the row is still a parent's, with the PIN)
  await step('asked, a job', async () => { const page = await open('look=glass&page=kid&kid=0&approve=1&jobsfrom=5&shuffle=0');
    const row = K(page).locator('.board .job.row').filter({ hasText: 'Unpack the dishwasher' }).first();
    await row.locator('.hit').click(); await page.waitForTimeout(800); await page.clock.runFor(6000);
    const chip = row.locator('[data-act="asked"]'), n = await chip.count(), role = await chip.evaluate((b) => b.tagName).catch(() => '');
    await chip.click(); await page.waitForTimeout(300);
    const pad = await K(page).locator('fh-pin').count(), m = await line(page);
    await undo(page).click(); await page.waitForTimeout(700);
    const asked = await openAsks(page), m2 = await line(page), after = await row.locator('[data-asked]').count();
    await page.context().close();
    ok('42 (R-061): a job waiting for a parent: its “⏳ Asked” is a button; a tap says “Asked. Waiting for a parent: Unpack the dishwasher.” with Undo and opens no PIN pad, and Undo takes the ask back',
      n === 1 && role === 'BUTTON' && pad === 0 && m === 'Asked. Waiting for a parent: Unpack the dishwasher.' && asked === 0 && m2 === 'Undone. Not asked any more: Unpack the dishwasher.' && after === 0, { n, role, pad, m, asked, m2, after }); });

  // 3. "N to go" names a job of today's on his page
  await step('N to go', async () => { const page = await open('look=glass&page=kid&kid=0&shuffle=0'); await setPts(page, 5); await tab(page, 'rewards');
    const row = K(page).locator('button.rw').filter({ hasText: /\d+ to go/ }).first(), gap = Number((await row.locator('.cost').innerText()).match(/(\d+) to go/)?.[1]);
    const names = (await K(page).locator('.board .job.row:not(.done) .t').allInnerTexts()).map((t) => fold(t));
    await row.click(); await page.waitForTimeout(300); const m = await line(page);
    await page.context().close();
    const g = /^Saving up: (\d+) to go\. (.+) (would do it|gets you closer): \+(\d+)\.$/.exec(m);
    ok('42 (R-061): a tap on a reward “N to go” says how many and names a job still to do on his page, with its points (“… would do it: +N.” or “… gets you closer: +N.”); “You’ll get there.” is gone',
      !!g && Number(g[1]) === gap && names.some((x) => x.startsWith(g[2])) && (g[3] === 'would do it') === (Number(g[4]) >= gap) && !/get there/.test(m), { m, gap, names }); });

  // 4. the locked Studio button rings the jobs that count
  await step('studio ring', async () => { const page = await open(`look=glass&page=kid&plan=1&terms=1&first=1&kid=1`, '2026-11-10T16:20:00+08:00');
    await K(page).locator('.hero .studio').click(); await page.waitForTimeout(400);
    const r = await page.evaluate(`(() => { const k = ${kidEl}, root = k.shadowRoot, todo = k._block().dayTodo.map((c) => c.uid), rung = [...root.querySelectorAll('.job.row[data-ring]')].map((x) => x.dataset.uid);
      const shown = [...root.querySelectorAll('.board .job.row')].map((x) => x.dataset.uid).filter((u) => todo.includes(u));
      return { todo: todo.length, rung, shown, done: rung.filter((u) => root.querySelector('.job.row[data-uid="' + u + '"]').classList.contains('done')).length }; })()`);
    const m = await line(page); await page.clock.runFor(3200); const after = await K(page).locator('[data-ring]').count();
    await page.context().close();
    ok('42 (R-061): a tap on the locked “Studio after your jobs” rings every job on his page that counts (none of them done) and says “These come first, then the Studio.”; the rings go after 3 s',
      r.rung.length > 0 && r.done === 0 && r.shown.length === r.rung.length && r.shown.every((u) => r.rung.includes(u)) && m === 'These come first, then the Studio.' && after === 0, { ...r, m, after }); });

  // 5. R-063: his week (made-up events; Tuesday 10 November)
  await step('his week', async () => { const page = await open('look=glass&page=kid&kid=0&older=1&events=none&shuffle=0');
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), h = c.hass, k = c.shadowRoot.querySelector('fh-kid'), at = (d, t) => `2026-11-${d}T${t}:00+08:00`;
      for (const [d, a, b, t] of [[11, '09:00', '10:00', 'Fam A'], [11, '17:00', '18:00', 'Fam B'], [12, '09:00', '10:00', 'Fam C'], [12, '17:00', '18:00', 'Fam D'], [13, '09:00', '10:00', 'Fam E'], [13, '17:00', '18:00', 'Fam F']])
        await h.callService('calendar', 'create_event', { summary: t, start_date_time: at(d, a), end_date_time: at(d, b) }, { entity_id: 'calendar.family' });
      await h.callService('calendar', 'create_event', { summary: 'Saturday match', start_date_time: at(14, '09:00'), end_date_time: at(14, '10:00') }, { entity_id: k._e.calendar });
      await h.callService('calendar', 'create_event', { summary: 'School camp', start_date: '2026-11-09', end_date: '2026-11-12' }, { entity_id: k._e.calendar });
      await k._loadWeek(); await k.updateComplete; });
    await tab(page, 'week');
    const rows = (await K(page).locator('.tabbody .wk').allInnerTexts()).map((t) => fold(t));
    await page.context().close();
    const iSat = rows.findIndex((t) => /Saturday match/.test(t)), iFam = rows.findIndex((t) => /Fam A/.test(t)), camp = rows.find((t) => /School camp/.test(t)) ?? '';
    ok('42 (R-063): with six family events before his own Saturday event, his week holds the Saturday event, before the family’s', iSat >= 0 && iFam >= 0 && iSat < iFam, rows);
    ok('42 (R-063): a three-day event that began yesterday is still listed on its second day, as today, “day 2 of 3”', /^Today\b/.test(camp) && /day 2 of 3/.test(camp), rows); });
}
// ---- end batch 42 ----

// ---- batch 46 (R-132): a page that has gone follows no list; one "all done" record a child, old ticks dropped ----
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const L1 = '46 (R-132): a job ticked on a child’s page and the page left within a second: five seconds later his list has no subscription open (it had one while his page showed)';
  await step(L1, async () => { const page = await open('look=glass&page=kid&kid=0&nownext=1&shuffle=0&timer=0');
    await K(page).getByRole('button', { name: /Show all/ }).click({ timeout: 3000 }); await page.waitForTimeout(300);
    const list = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._e.chores);
    const before = await page.evaluate((l) => window.__subCount(l), list);
    await K(page).locator('.job.row[data-uid]:not(.done) .hit').first().click({ timeout: 3000 });
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'notes'; c._kid = null; await c.updateComplete; });
    await page.waitForTimeout(400); await page.clock.runFor(5000); await page.waitForTimeout(400);
    const gone = await page.evaluate(() => !document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'));
    const after = await page.evaluate((l) => window.__subCount(l), list);
    await page.context().close();
    ok(L1, before === 1 && gone && after === 0, { list: list.replace(/^todo\./, ''), before, gone, after }); });
  const L2 = '46 (R-132): with a week of the older dated “all done” records in the browser (one a child a day) and a tick recorded two days ago, two children each finishing their jobs today leave one “all done” record a child (today’s), and the old tick is gone from the record of ticks';
  await step(L2, async () => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true });
    const seen = [];
    for (const kid of [0, 1]) { const page = await open(`look=glass&page=kid&kid=${kid}&nownext=1&shuffle=0&timer=0`, '16:20', { ctx });
      await K(page).getByRole('button', { name: /Show all/ }).click({ timeout: 3000 }); await page.waitForTimeout(300);
      const prep = await page.evaluate(async (first) => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid'), id = k._e.chores, slug = k._e.slug;
        if (first) { // what a week of the older builds left: one dated key a child, a day and a part, and a tick two days old
          for (const s of ['riley', 'charlie', slug]) for (let d = 1; d <= 7; d++) localStorage.setItem(`fh-alldone-${s}-${new Date(Date.now() - d * 864e5).toDateString()}-pm`, 'true');
          localStorage.setItem('fh-ticks', JSON.stringify({ 'made-up-old-tick': Date.now() - 2 * 864e5 })); }
        // every job of his day but one is ticked through Home Assistant; the one left is a row his page shows now
        const rows = [...k.shadowRoot.querySelectorAll('.job.row[data-uid]:not(.done)')].map((r) => r.dataset.uid), last = rows[rows.length - 1];
        for (const x of k._chores.filter((x) => x.status !== 'completed' && x.uid !== last)) await c.hass.callService('todo', 'update_item', { item: x.uid, status: 'completed' }, { entity_id: id });
        await new Promise((r) => setTimeout(r, 300)); await k.updateComplete; return { slug, last }; }, kid === 0);
      await K(page).locator(`.job.row[data-uid="${prep.last}"] .hit`).first().click({ timeout: 3000 }); await page.waitForTimeout(600);
      await page.clock.runFor(6000); await page.waitForTimeout(500);
      seen.push(prep.slug); await page.close(); }
    const page = await open('look=glass&page=notes&timer=0', '16:20', { ctx });
    const r = await page.evaluate(() => { const keys = Object.keys(localStorage).filter((k) => k.startsWith('fh-alldone-')); return { keys: keys.length, dated: keys.filter((k) => k.includes(' ')).length, today: keys.map((k) => { try { return JSON.parse(localStorage.getItem(k)).day === new Date().toDateString(); } catch { return false; } }), ticks: Object.keys(JSON.parse(localStorage.getItem('fh-ticks') || '{}')) }; });
    await ctx.close();
    ok(L2, r.keys === 2 && r.dated === 0 && r.today.every(Boolean) && !r.ticks.includes('made-up-old-tick') && r.ticks.length >= 1, { children: seen.length, ...r }); }); }
// ---- end batch 46 ----

console.log('errors:', errs.length ? errs.join('\n') : 'none');
console.log(fails.length ? `\n${fails.length} FAILED` : `\nall ${pass} passed`);
await browser.close(); srv.close(); process.exit(fails.length || errs.length ? 1 : 0);
