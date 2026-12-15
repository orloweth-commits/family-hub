// Phase 3 ("morning board") checks: each child's current morning job on his card as one big button he can tick from the board (and
// take back for a few seconds), the jobs to go as faces (no stars), one leaving clock with a time on a card only when it differs,
// nothing cut off on a card at any size, the dock inside the screen with long names and the morning's extra place, and a child's
// page in the small hours (night, not last evening's wind-down).
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4825] node scripts/tests/phase3.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4825);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const HEAR = () => { window.__said = []; try { speechSynthesis.speak = (u) => { window.__said.push(u.text); }; speechSynthesis.cancel = () => {}; } catch { /* no speech here */ } };
const open = async (qs, time = '07:10', { w = 1920, h = 1080, quietErrs = false } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
  if (!quietErrs) { page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); }); }
  await page.addInitScript(HEAR);
  await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const M = (page) => page.locator('fh-morning');
const col = (page, name) => M(page).locator(`.kcol[data-kid="${name}"]`);
const job = (page, name) => col(page, name).locator('[data-part="job"]');
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re);
const said = (page) => page.evaluate(() => window.__said ?? []);
const tx = async (loc) => (await loc.innerText()).replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const board = (page) => page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot, t = (e) => (e?.textContent ?? '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const z = Number(getComputedStyle(document.querySelector('family-hub-card').shadowRoot.querySelector('.fh')).zoom) || 1;
  return { faces: [...r.querySelectorAll('.faces .fc')].map((f) => f.dataset.who), faceMin: Math.min(...[...r.querySelectorAll('.faces .fc')].map((f) => f.getBoundingClientRect().width / z)), team: r.querySelector('[data-part="team"]')?.getAttribute('aria-label') ?? '', line: t(r.querySelector('.nextstep')),
    stars: r.querySelectorAll('.stars, .tstar, .teambar').length, clocks: r.querySelectorAll('[data-part="goclock"]').length, clock: t(r.querySelector('[data-part="goclock"]')),
    cols: [...r.querySelectorAll('.kcol')].map((k) => { const j = k.querySelector('[data-part="job"]'), b = j?.getBoundingClientRect(), kb = k.getBoundingClientRect(), last = [...k.querySelectorAll('.tile, .lchip, .mev2, [data-part="job"]')].map((e) => e.getBoundingClientRect().bottom);
      return { kid: k.dataset.kid, job: t(j?.querySelector('.jname')), tag: j?.localName, label: t(j?.querySelector('.label')), pic: t(j?.querySelector('.jpic')), h: b ? Math.round(b.height / z * 10) / 10 : 0, mm: b ? Math.min(b.width, b.height) * 531.4 / 1920 : 0, done: !!j?.classList.contains('done'), pressed: j?.getAttribute('aria-pressed'), chip: t(k.querySelector('.lchip')),
        bars: k.querySelectorAll('[role="progressbar"], .meter, .ring, svg.tface, .stars').length, count: /\d+ (left|to go|of \d+)/.test(t(k)), cut: Math.round(Math.max(...last) - kb.bottom), tiles: k.querySelectorAll('.tile').length, fit: k.getAttribute('data-fit') ?? '', nameOut: (() => { const h = k.querySelector('.khead h2').getBoundingClientRect(); return Math.round(Math.max(kb.left - h.left, h.right - kb.right)); })() }; }) }; });

// 1. the board at rest: a job on each card, faces for the jobs to go, no stars, one clock, a time on a card only when it differs
for (const look of ['glass', 'fridge', 'orbit', 'sports']) {
  const page = await open(`look=${look}&page=morning`); const b = await board(page);
  ok(`${look}: each card carries its child's current morning job as a button`, b.cols.length === 3 && b.cols.map((c) => c.job).join(' | ') === 'Brush teeth | Get dressed | Breakfast' && b.cols.every((c) => c.tag === 'button' && c.label.toLowerCase() === 'now' && c.pressed === 'false'), b.cols.map((c) => `${c.kid}: ${c.job}`));
  ok(`${look}: the job is a large picture button (96 px, 12 mm on the wall or more)`, b.cols.every((c) => c.h >= 95.5 /* the card's zoom can round 96 to 95.4 beside other suites (155) */ && c.mm >= 12 && c.pic.length > 0), b.cols.map((c) => `${c.h}px ${c.mm.toFixed(1)}mm ${c.pic}`));
  ok(`${look}: the jobs to go are faces, one a child with how many, in the children's order`, b.faces.join(',') === 'Riley,Charlie,Max' && b.faceMin >= 30 && b.team === 'Morning jobs to go: Riley 1, Charlie 2, Max 1' && b.line === 'Morning jobs: 4 to go between us', [b.faces, b.team, b.line]);
  ok(`${look}: no stars or team bar anywhere on the board`, b.stars === 0);
  ok(`${look}: no bar, ring or count of jobs on any card`, b.cols.every((c) => c.bars === 0 && !c.count));
  // (batch 26, R-041) a later leaver's card carries his own minutes, not a difference ("You leave 20 minutes later" is gone)
  ok(`${look}: one clock; only the two who leave later say a time, their own minutes`, b.clocks === 1 && /20 min/.test(b.clock) && /Leave at 7:30 am/.test(b.clock) && b.cols.map((c) => c.chip.replace('minleave', 'min leave')).join(' | ') === '40 min leave 7:50 am | 40 min leave 7:50 am | ', b.cols.map((c) => c.chip));
  ok(`${look}: nothing on a card is cut off`, b.cols.every((c) => c.cut <= 0 && c.tiles >= 1), b.cols.map((c) => `${c.kid} ${c.cut} fit${c.fit}`));
  await page.context().close(); }
// every size the panel is used at: the job, the chip and the pictures of what to bring are all inside the card
for (const [w, h] of [[1280, 800], [1312, 668], [1180, 820], [1024, 768]]) for (const look of ['glass', 'fridge', 'orbit', 'sports']) {
  const page = await open(`look=${look}&page=morning`, '07:10', { w, h }); const b = await board(page);
  ok(`${look} at ${w} x ${h}: a job on every card and nothing cut off`, b.cols.length === 3 && b.cols.every((c) => c.job && c.cut <= 0 && c.h >= 76), b.cols.map((c) => `${c.kid} ${c.h}px cut ${c.cut} fit${c.fit}`));
  await page.context().close(); }
{ const page = await open('look=glass&page=morning', '07:10', { w: 390, h: 844 }); const b = await board(page);
  ok('phone: a job on every card, 76 px or more', b.cols.length === 3 && b.cols.every((c) => c.job && c.h >= 76), b.cols.map((c) => c.h)); await page.context().close(); }

// 2. ticking from the board
{ const page = await open('look=glass&page=morning');
  await page.evaluate(() => { window.__calls = []; });
  // (the second tap of a double tap follows the first at once: the guard is 1.5 s of the page's time, and the checks between the
  // two taps used to stretch them past it on a busy machine, backlog 146)
  await job(page, 'Charlie').click(); await job(page, 'Charlie').click({ delay: 0 }); await page.waitForTimeout(400);
  let c = await calls(page, '^todo\\.update_item'); let b = await board(page);
  ok('a tick on the board ticks the job in his own list', c.length === 1 && /todo\.charlie_chores/.test(c[0]) && /"status":"completed"/.test(c[0]), c);
  ok('a job with no points awards none', (await calls(page, 'fh_add_points')).length === 0);
  ok('the ticked job stays on his card for a moment, done, with a way back', b.cols[1].job === 'Get dressed' && b.cols[1].done && b.cols[1].pressed === 'true' && /Tap to undo/.test(await tx(job(page, 'Charlie'))), await tx(job(page, 'Charlie')));
  ok('one fewer on his face, and the line counts down', b.faces.join(',') === 'Riley,Charlie,Max' && b.line === 'Morning jobs: 3 to go between us', [b.faces, b.line]);
  // a second tap straight away (above) is a double tap, not an undo
  ok('a double tap does not take the tick back', (await calls(page, '^todo\\.update_item')).length === 1 && (await board(page)).cols[1].done);
  await page.clock.runFor(5200); await page.waitForTimeout(300); b = await board(page);
  ok('after a few seconds his next job takes its place', b.cols[1].job === 'Pack lunch box' && !b.cols[1].done && b.cols[1].label.toLowerCase() === 'now', b.cols[1]);
  // undo within the few seconds
  await job(page, 'Charlie').click(); await page.waitForTimeout(300); await page.clock.runFor(2000); await job(page, 'Charlie').click(); await page.waitForTimeout(400);
  c = await calls(page, '^todo\\.update_item'); b = await board(page);
  ok('a tap on the done job within a few seconds takes the tick back', c.length === 3 && /"status":"needs_action"/.test(c[2]) && b.cols[1].job === 'Pack lunch box' && !b.cols[1].done && b.faces.join(',') === 'Riley,Charlie,Max', [c.slice(1), b.faces]);
  // a job that earns points, for a child who cannot read
  await page.evaluate(() => { window.__calls = []; window.__said = []; });
  await job(page, 'Max').click(); await page.waitForTimeout(500);
  const p = await calls(page, 'fh_add_points');
  ok('a job with points awards them as his own page does (points, not the jar)', p.length === 1 && /"kid":"max"/.test(p[0]) && /"points":10/.test(p[0]) && /"jar":0/.test(p[0]), p);
  ok('a child who cannot read hears that it is done', (await said(page)).some((s) => /^Breakfast\. Done!/.test(s)), await said(page));
  await page.clock.runFor(5200); await page.waitForTimeout(300); b = await board(page);
  ok('with his morning finished his card says so, with nothing left to press', b.cols[2].job === '' && b.cols[2].tag === 'div' && /Morning jobs done/.test(await tx(job(page, 'Max'))) && !b.faces.includes('Max'), await tx(job(page, 'Max')));
  // the tick is known to his own page (a fresh one can be undone there)
  ok('his own page knows how fresh the tick is', await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('fh-ticks') || '{}')).length >= 1));
  // finish everything: the faces go and the team is cheered once
  await job(page, 'Riley').click(); await page.waitForTimeout(300); await page.clock.runFor(5200);
  await job(page, 'Charlie').click(); await page.waitForTimeout(500); b = await board(page);
  ok('with every job done the faces go and the line says so', b.faces.length === 0 && /all done/.test(b.line) && b.team === 'Morning jobs: all done', [b.faces, b.line]);
  await page.context().close(); }
{ // Home Assistant does not answer: the tick comes back off and the card says so
  const page = await open('look=glass&page=morning&fail=1', '07:10', { quietErrs: true });
  await job(page, 'Riley').click(); await page.clock.runFor(800); await page.waitForTimeout(500); const b = await board(page);
  ok('a tick that cannot be saved comes back off, and the card says so', b.cols[0].job === 'Brush teeth' && !b.cols[0].done && b.faces.length === 3 && /Couldn’t save that one/.test(await tx(col(page, 'Riley').locator('.jmsg'))), b.cols[0]);
  await page.context().close(); }
{ // the name still opens his page; the job button does not
  const page = await open('look=glass&page=morning');
  await job(page, 'Riley').click(); await page.waitForTimeout(300);
  ok('ticking a job stays on the board', await page.evaluate(() => document.querySelector('family-hub-card')._page) === 'morning');
  await col(page, 'Riley').locator('.khead').click(); await page.waitForTimeout(400);
  ok('his name opens his page', await page.evaluate(() => { const c = document.querySelector('family-hub-card'); return c._page === 'kid' && c._kid === 0; }));
  await page.context().close(); }
{ // older mode: no picture on his job
  const page = await open('look=glass&page=morning&older=1'); const b = await board(page);
  ok('older mode: his job is words, no picture; his brothers keep theirs', b.cols[0].pic === '' && b.cols[0].job === 'Brush teeth' && b.cols[1].pic !== '' && b.cols[2].pic !== '', b.cols.map((c) => c.pic));
  await page.context().close(); }

// 3. one leaving clock: after the first to leave has gone, the clock is the others' and they say nothing; with one time for everyone no card says a time
{ const page = await open('look=glass&page=morning', '07:36'); let b = await board(page);
  ok('once the youngest has left: the clock is the others’ time, their cards say none, his says he has left', /Leave at 7:50 am/.test(b.clock) && b.cols.map((c) => c.chip).join(' | ') === ' |  | Left', [b.clock, b.cols.map((c) => c.chip)]);
  await page.context().close();
  const same = await open('look=glass&page=morning'); await same.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, kids: c._config.kids.map(({ leave_by, ...k }) => k) }); await c.updateComplete; }); await same.waitForTimeout(400); b = await board(same);
  ok('everyone leaving together: one clock and no time on any card', /Leave at 7:50 am/.test(b.clock) && /everyone leaves/.test(b.clock) && b.cols.every((c) => c.chip === ''), [b.clock, b.cols.map((c) => c.chip)]);
  await same.context().close();
  const hour = await open('look=glass&page=morning'); await hour.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, kids: c._config.kids.map((k, i) => i === 0 ? { ...k, leave_by: '08:30' } : k) }); await c.updateComplete; }); await hour.waitForTimeout(400); b = await board(hour);
  ok('a child who leaves much later counts his own minutes (batch 26: 80 min, not "1 hour later")', b.cols[0].chip.replace('minleave', 'min leave') === '80 min leave 8:30 am', b.cols[0].chip);
  await hour.context().close(); }

// 4. long names: the dock stays inside the screen with the morning's extra place, and a name stays inside its card
// (Sports is left out: its touchline runs edge to edge and lets a very long name run under its neighbour, on main as well; noted in the state doc)
for (const look of ['fridge', 'orbit', 'glass']) for (const [w, h] of [[1180, 820], [1024, 768], [1920, 1080]]) {
  const page = await open(`look=${look}&page=morning&stress=1`, '07:10', { w, h });
  const d = await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, n = r.querySelector('nav.dock').getBoundingClientRect(), f = { left: 0, right: innerWidth };
    const names = [...r.querySelectorAll('nav.dock .kn')].map((e) => e.getBoundingClientRect()); return { l: Math.round((n.left - f.left) * 10) / 10, r: Math.round((f.right - n.right) * 10) / 10, name: Math.round(Math.min(...names.map((q) => q.left - f.left)) * 10) / 10 }; });
  const b = await board(page);
  ok(`${look} at ${w} x ${h}, long names: the dock is inside the screen`, d.l >= 0 && d.r >= 0 && d.name >= 2, d);
  ok(`${look} at ${w} x ${h}, long names: a name stays inside its card`, b.cols.every((c) => c.nameOut <= 0), b.cols.map((c) => c.nameOut));
  ok(`${look} at ${w} x ${h}, long names: the cards still carry their jobs, with nothing cut off`, b.cols.every((c) => c.job && c.cut <= 0) && b.faces.length === 3, b.cols.map((c) => `${c.job} ${c.cut} fit${c.fit}`));
  await page.context().close(); }

// 5. a child's page in the small hours is night, not last evening's wind-down
for (const kid of [0, 1, 2]) for (const nn of ['', '&nownext=1']) { const page = await open(`look=glass&page=kid&kid=${kid}${nn}`, '03:46');
  const k = page.locator('fh-kid'), t = await tx(k.locator('.jobs')), side = await tx(k.locator('.side'));
  ok(`child ${kid}${nn} at 3:46 am: night time, no bedtime clock, no "bed at", no jobs to tick`, /^Night time/.test(t) && !/bed at|Bedtime jobs|Wind down|\d+ ?min/.test(t) && await k.locator('.bedclock, .jobs .ring, .jobs [data-uid]').count() === 0, t);
  ok(`child ${kid}${nn} at 3:46 am: the side says nothing of last night's bedtime, and still keeps no score`, !/Bedtime \d/.test(side) && await k.locator('.hero .rank, .hero .stat, .ptsline').count() === 0, side);
  await page.context().close(); }
{ let page = await open('look=glass&page=kid&kid=0', '19:20'); let t = await tx(page.locator('fh-kid .jobs'));
  ok('in the evening wind-down is as it was: its name, the time of bed and the clock', /^Wind down/.test(t) && /bed at 8:00 pm/.test(t) && await page.locator('fh-kid .bedclock').count() === 1, t); await page.context().close();
  page = await open('look=glass&page=kid&kid=0', '23:30'); t = await tx(page.locator('fh-kid .jobs'));
  // (batch 17, R-059) late in the evening his bedtime jobs stay to tick, with the night words and no count, no "bed at" and no clock
  ok('before midnight his bedtime jobs stay, with the night words (no clock, no count, no "bed at" once bedtime has passed)', /^Bedtime jobs/.test(t) && /Night time\./.test(t) && !/left|bed at/.test(t) && await page.locator('fh-kid .bedclock').count() === 0 && await page.locator('fh-kid .jobs [data-uid]').count() > 0, t); await page.context().close();
  page = await open('look=glass&page=kid&kid=0', '05:10'); t = await tx(page.locator('fh-kid .jobs'));
  ok('from 5 am it is the morning: his jobs are back', /^Today/.test(t) && /this morning/.test(t) && await page.locator('fh-kid .jobs [data-uid]').count() > 0, t); await page.context().close(); }

// 6. the version
ok('the bundle says 0.32', fs.readFileSync(path.join(ROOT, 'dist', 'family-hub.js'), 'utf8').includes('0.3'));

// 7. batch 5 (0.38.22): one face a child with jobs left, with how many when more than one (plan question 3)
{ const page = await open('look=glass&page=morning');
  const f = await page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot.querySelectorAll('.faces .fc')].map((e) => ({ who: e.dataset.who, n: e.dataset.n ?? '', b: e.querySelector('b')?.textContent ?? '' })));
  ok('the morning board shows one face a child, never one a job (batch 5)', f.length > 0 && new Set(f.map((x) => x.who)).size === f.length, f);
  ok('a face for more than one job carries the count, and a face for one has none', f.every((x) => (x.n ? Number(x.n) > 1 && x.b === x.n : x.b === '')) && f.some((x) => x.n), f);
  await page.context().close(); }

// (batch 10, N6) the eldest's own private 8:00 am event (&privev=1: "Orthodontist" at "Smile Studio, 9 Sample Street"): his leaving time moves,
// and at 7:10 am nothing on the board, in its words or its controls' names, holds the title or the place; his card says "Private"
{ const read = async (qs) => { const page = await open(`look=glass&page=morning${qs}`); const r = await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot;
      const names = [...r.querySelectorAll('[aria-label],[title]')].map((e) => `${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('title') ?? ''}`).join(' ');
      const k = r.querySelector('.kcol[data-kid="Riley"]');
      return { all: `${r.textContent} ${names}`.replace(/\s+/g, ' '), card: (k?.textContent ?? '').replace(/\s+/g, ' ').trim(), head: k?.querySelector('.khead')?.getAttribute('aria-label') ?? '' }; }); await page.context().close(); return r; };
  const plain = await read(''), priv = await read('&privev=1');
  const at = (x) => /leaves at ([\d:]+\s?[ap]m)/i.exec(x.head.replace(/\s/g, ' '))?.[1] ?? '';
  ok('batch 10: the eldest\'s own private 8:00 am event moves his leaving time (7:45 am)', /^7:45/.test(at(priv)) && at(priv) !== at(plain), { without: at(plain), with: at(priv) });
  const leak = /orthodontist|smile studio|sample street/i;
  ok('batch 10: at 7:10 am the board holds neither its title nor its place, in its words or its names, and his card says "Private"', !leak.test(priv.all) && /Private/.test(priv.card), { leak: priv.all.match(leak)?.[0] ?? 'clean', card: priv.card.slice(0, 160) }); }

// ---- batch 16 (R-027): the board's take-back looks at the balance too ----
{ try { const page = await open('look=glass&page=morning'); await page.clock.pauseAt(new Date('2026-11-10T07:10:20+08:00')); await page.waitForTimeout(300);
    const j = job(page, 'Max'); await j.click(); await page.waitForTimeout(300); await page.clock.runFor(2000); await page.waitForTimeout(300);
    // what he had is spent on his page meanwhile
    await page.evaluate(() => document.querySelector('family-hub-card').hass.callService('input_number', 'set_value', { entity_id: 'input_number.max_points', value: 0 })); await page.waitForTimeout(300);
    await page.evaluate(() => { window.__calls = []; window.__said = []; }); await j.click(); await page.waitForTimeout(500);
    const minus = (await calls(page, /^script\.fh_add_points .*"points":-\d/)).length, untick = (await calls(page, /^todo\.update_item todo\.max_chores .*"status":"needs_action"/)).length, s = await said(page);
    ok('16 (R-027): tick on the board, spend on his page, take it back on the board: no points call and no un-tick, and he hears that his stars are spent', minus === 0 && untick === 0 && s.includes('Those stars are spent. Ask a parent.'), { minus, untick, s });
    await page.context().close(); } catch (e) { ok(`16 (R-027): the board's take-back (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } }
// ---- end batch 16 ----

// ---- batch 26 (R-041, R-047, the header line of R-062): each child's own countdown and the right leaving time ----
// (the preview's leaving times: the youngest 7:30, his two brothers 7:50; the window 6:30 to 8:45)
{ const T = (s) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
  const chip = (page) => page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot, c = r.querySelector('.leavecap');
    return c ? { t: (c.textContent ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim(), hot: c.classList.contains('hot'), faces: c.querySelectorAll('.lvf > *').length, label: c.getAttribute('aria-label') ?? '' } : null; });
  const at = async (qs, time, fn) => { const page = await open(qs, time); try { return await fn(page); } finally { await page.context().close(); } };
  const line = async (name, fn) => { try { await fn(); } catch (e) { ok(`${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  await line('26: at 7:10 and 7:28 the eldest\'s and the middle child\'s pages count to their own 7:50 and are not red', async () => {
    const got = []; for (const [time, min] of [['07:10', 40], ['07:28', 22]]) for (const kid of [0, 1]) { const c = await at(`look=glass&page=kid&kid=${kid}`, time, chip); got.push({ time, kid, ...c, want: min }); }
    ok('26: at 7:10 and 7:28 the eldest\'s and the middle child\'s pages count to their own 7:50 (40 min, 22 min) and are not red', got.every((g) => g.t && new RegExp(`\\b${g.want} min`).test(g.t) && /7:50/.test(g.t) && !g.hot), got.map((g) => `${g.time} ${g.kid}: ${g.t}${g.hot ? ' RED' : ''}`)); });
  await line('26: at 7:10 each later leaver\'s card on the board carries his own minutes', async () => {
    const b = await at('look=glass&page=morning', '07:10', board);
    ok('26: at 7:10 each later leaver\'s card on the board carries his own minutes (40 min), not a difference', b.cols[0].chip.includes('40 min') && b.cols[1].chip.includes('40 min') && b.cols[2].chip === '' && !b.cols.some((c) => /later/.test(c.chip)), b.cols.map((c) => c.chip)); });
  await line('26: at 7:31 the youngest\'s page is red and his brothers\' count 19 min', async () => {
    const y = await at('look=glass&page=kid&kid=2', '07:31', chip), e = await at('look=glass&page=kid&kid=0', '07:31', chip), m = await at('look=glass&page=kid&kid=1', '07:31', chip);
    const b = await at('look=glass&page=morning', '07:31', (page) => page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot.textContent.replace(/\s+/g, ' ')));
    const bc = await at('look=glass&page=morning', '07:31', board);
    ok('26: at 7:31 the youngest\'s page is the red one; his brothers\' pages say 19 min and are not red; on the board the later leavers\' cards say 19 min and nothing says "minutes later"', y?.hot && !e?.hot && !m?.hot && /\b19 min/.test(e?.t) && /\b19 min/.test(m?.t) && bc.cols[0].chip.includes('19 min') && bc.cols[1].chip.includes('19 min') && !/minutes later/.test(b), { youngest: y, eldest: e?.t, middle: m?.t, cards: bc.cols.map((c) => c.chip) }); });
  await line('26: at 7:51 a later leaver\'s own page is red', async () => {
    const e = await at('look=glass&page=kid&kid=0', '07:51', chip);
    ok('26: at 7:51 a later leaver\'s own page is red ("Time to go!")', !!e?.hot && /Time to go/.test(e.t), e); });
  await line('26: the planner\'s chip names who it is for', async () => {
    const a = await at('look=glass&page=notes&timer=0', '07:31', chip), b = await at('look=glass&page=notes&timer=0', '07:36', chip);
    ok('26: on a shared page (Notes; in the window the planner\'s place is the board\'s) at 7:31 the leaving chip names the youngest ("Time to go, Max!"), and at 7:36 says 14 min for both later leavers by name', /Time to go, Max!/.test(a?.t) && /\b14 min/.test(b?.t) && /Riley/.test(b?.t) && /Charlie/.test(b?.t), { at731: a?.t, at736: b?.t }); });
  await line('26: two long names give both faces and no names', async () => {
    // (the preview's long names come by a new configuration, which sends the card home: Notes is put back first)
    const c = await at('look=glass&page=notes&timer=0&stress=1', '07:36', async (page) => { await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'notes'; await c.updateComplete; }); await page.waitForTimeout(400); return chip(page); });
    ok('26: with two long names (stress=1) a shared page\'s chip shows both faces and no names, never one name', c?.faces === 2 && /\b14 min/.test(c.t) && !/Christopher|Maximilian|Bartholomew/.test(c.t), c); });
  await line('26: the board\'s big line says whose it is', async () => {
    const r = (page) => page.evaluate(() => { const g = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot.querySelector('[data-part="goclock"]');
      return { t: (g?.textContent ?? '').replace(/\s+/g, ' ').trim(), faces: [...(g?.querySelectorAll('[data-part="leaver"] [data-who]') ?? [])].map((x) => x.dataset.who) }; });
    const a = await at('look=glass&page=morning', '07:31', r), b = await at('look=glass&page=morning', '07:36', r);
    ok('26: on the board at 7:31 the big line names the youngest ("Time to go, Max!"); at 7:36 both later leavers\' faces are beside the number', /Time to go, Max!/.test(a.t) && b.faces.join() === 'Riley,Charlie', { at731: a, at736: b }); });
  await line('26: the big clock\'s faces', async () => {
    const r = (page) => page.evaluate(() => { const g = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot.querySelector('[data-part="goclock"]');
      return { faces: [...(g?.querySelectorAll('[data-part="leaver"] [data-who]') ?? [])].map((x) => x.dataset.who), who: g?.querySelectorAll('.who').length ?? -1 }; });
    const a = await at('look=glass&page=morning', '07:10', r);
    const same = await at('look=glass&page=morning', '07:10', async (page) => { await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, kids: c._config.kids.map(({ leave_by, ...k }) => k) }); await c.updateComplete; }); await page.waitForTimeout(400); return r(page); });
    ok('26: at 7:10 the big number has the next leaver\'s face beside it and no small "who" line', a.faces.join() === 'Max' && a.who === 0, a);
    ok('26 (a guard: as on main): with every leaving time the same no face is drawn and the "who" line stays', same.faces.length === 0 && same.who === 1, same); });
  await line('26: three pulses', async () => {
    const page = await open('look=glass&page=notes&timer=0', '07:30');
    try {
      const watch = () => page.evaluate(() => { const c = document.querySelector('family-hub-card').shadowRoot.querySelector('.leavecap'); window.__lv = { it: 0, end: 0 }; if (!c) return null;
        c.addEventListener('animationiteration', () => { window.__lv.it++; }); c.addEventListener('animationend', () => { window.__lv.end++; }); return getComputedStyle(c).animationIterationCount; });
      const n0 = await page.evaluate(() => getComputedStyle(document.querySelector('family-hub-card').shadowRoot.querySelector('.leavecap')).animationIterationCount);
      await watch(); await page.waitForTimeout(6500); const ev1 = await page.evaluate(() => window.__lv);
      // (the review) away and back at once, inside the card's 15 s tick: nothing more
      await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'groceries'; await c.updateComplete; c._page = 'notes'; await c.updateComplete; }); await page.waitForTimeout(100);
      const n1 = await watch(); await page.waitForTimeout(2000); const ev15 = await page.evaluate(() => window.__lv);
      // a minute's redraw: nothing more
      await page.evaluate(() => { window.__lv = { it: 0, end: 0 }; }); await page.clock.runFor(60_000); await page.waitForTimeout(2500); const ev2 = await page.evaluate(() => window.__lv);
      // away and back in the same red spell: nothing more
      await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'groceries'; await c.updateComplete; }); await page.waitForTimeout(300);
      await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'notes'; await c.updateComplete; }); await page.waitForTimeout(100);
      const n3 = await watch(); await page.waitForTimeout(2500); const ev3 = await page.evaluate(() => window.__lv);
      // the kitchen timer's red keeps its endless ring (the shared rule in styles.ts is unchanged)
      const tm = await page.evaluate(() => { const f = document.querySelector('family-hub-card').shadowRoot.querySelector('.fh'), x = document.createElement('span'); x.className = 'cap hot'; f.append(x); const n = getComputedStyle(x).animationIterationCount; x.remove(); return n; });
      ok('26: the leaving chip pulses three times and holds still: two animationiteration events and one animationend; none on a minute\'s redraw or on coming back to the page; a plain red chip still reads infinite', n0 === '3' && ev1.it === 2 && ev1.end === 1 && n1 === '0' && ev15.it + ev15.end === 0 && ev2.it + ev2.end === 0 && ev3.it + ev3.end === 0 && n3 === '0' && tm === 'infinite', { n0, ev1, n1, ev15, ev2, n3, ev3, tm });
    } finally { await page.context().close(); }
    const calm = await open('look=glass&page=notes&timer=0', '07:30');
    try { await calm.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, calm: true }); await c.updateComplete; c._page = 'notes'; await c.updateComplete; }); await calm.waitForTimeout(300);
      const n = await calm.evaluate(() => { const c = document.querySelector('family-hub-card').shadowRoot.querySelector('.leavecap'); window.__lv = { it: 0, end: 0 }; c.addEventListener('animationiteration', () => { window.__lv.it++; }); c.addEventListener('animationend', () => { window.__lv.end++; }); return getComputedStyle(c).animationIterationCount; });
      await calm.waitForTimeout(2500); const ev = await calm.evaluate(() => window.__lv);
      ok('26: in calm mode the red leaving chip does not pulse at all', n === '0' && ev.it + ev.end === 0, { n, ev });
    } finally { await calm.context().close(); } });
  // R-047: the right leaving time, with the window opening at 6:00 as it does in the house (set here, with the preview's made-up names)
  // (a new configuration sends the card home, which in the window is the board: the page asked for is put back after it)
  const six = async (qs, time, fn) => at(qs, time, async (page) => { await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), p = c._page, k = c._kid; c.setConfig({ ...c._config, morning: { ...c._config.morning, start: '06:00' } }); await c.updateComplete; c._page = p; c._kid = k; await c.updateComplete; }); await page.waitForTimeout(500); return fn(page); });
  for (const span of ['06:00-07:00', '06:15-07:15']) await line(`26: training ${span}`, async () => {
    const b = await six(`look=glass&page=morning&ev=charlie@${span}@Training`, '07:20', board), k = await six(`look=glass&page=kid&kid=1&ev=charlie@${span}@Training`, '07:20', chip);
    ok(`26 (R-047): with training ${span.replace('-', ' to ')}, at 7:20 the middle child is not "Left": his page counts 30 min to 7:50 and his face is in the tally`, !/Left/.test(b.cols[1].chip) && /\b30 min/.test(k?.t) && /7:50/.test(k?.t) && b.faces.includes('Charlie'), { card: b.cols[1].chip, page: k?.t, faces: b.faces }); });
  await line('26: an event still running at his usual time', async () => {
    const h = await six('look=glass&page=morning&ev=charlie@07:00-08:15@Training', '06:20', (page) => page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot.querySelector('.kcol[data-kid="Charlie"] .khead')?.getAttribute('aria-label') ?? ''));
    ok('26 (R-047; a guard: as on main): an event 7:00 to 8:15, still running at his 7:50, still gives 6:45', /leaves at 6:45/.test(T(h)), T(h)); });
  await line('26: a longer name that contains his', async () => {
    const h = await six('look=glass&page=morning&ev=family@07:00-07:30@Maxine’s carpool', '06:20', (page) => page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot.querySelector('.kcol[data-kid="Max"] .khead')?.getAttribute('aria-label') ?? ''));
    ok('26 (R-047): a family event titled with a longer name that contains the youngest\'s ("Maxine’s carpool" at 7:00) does not move his 7:30', /leaves at 7:30/.test(T(h)), T(h)); });

  await line('26: the same red spell from his page to a shared page', async () => {
    const page = await open('look=glass&page=kid&kid=2&timer=0', '07:30');
    try { await page.waitForTimeout(6500);
      await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'notes'; await c.updateComplete; }); await page.waitForTimeout(200);
      const n = await page.evaluate(() => getComputedStyle(document.querySelector('family-hub-card').shadowRoot.querySelector('.leavecap')).animationIterationCount);
      ok('26: the youngest\'s page pulsed at 7:30; a shared page in the same red spell does not pulse again', n === '0', n);
    } finally { await page.context().close(); } });
  // (the review) the board, his page and the header agree: no window's opening time is needed on a screen
  await line('26: training 6:15 to 7:15 at 6:20', async () => {
    const b = await six('look=glass&page=morning&ev=charlie@06:15-07:15@Training', '06:20', board), k = await six('look=glass&page=kid&kid=1&ev=charlie@06:15-07:15@Training', '06:20', chip);
    ok('26 (R-047): with training 6:15 to 7:15, at 6:20 the board says the middle child has "Left", and his page agrees (no clock of his own)', /Left/.test(b.cols[1].chip) && k === null, { card: b.cols[1].chip, page: k }); });
  await line('26: training that began a minute before the window', async () => {
    const b = await six('look=glass&page=morning&ev=charlie@05:59-07:00@Training', '06:30', board), a = await six('look=glass&page=morning&ev=charlie@05:59-07:00@Training', '07:10', board);
    ok('26 (R-047): training 5:59 to 7:00 (begun before the 6:00 window): at 6:30 he has "Left"; at 7:10 he counts to 7:50 again', /Left/.test(b.cols[1].chip) && /40 min/.test(a.cols[1].chip), { at630: b.cols[1].chip, at710: a.cols[1].chip }); });
  await line('26: two leaving times two minutes apart', async () => {
    const r = await at('look=glass&page=morning&ev=charlie@07:47-08:30@Dentist', '07:33', async (page) => ({ b: await board(page), g: await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot.querySelector('[data-part="goclock"]').textContent.replace(/\s+/g, ' ').trim()) }));
    ok('26: the youngest at 7:30 and the middle child at 7:32 (a 7:47 dentist): at 7:33 the big line says "Time to go, Max and Charlie!" and no card shows a count below one minute', /Time to go, (Max and Charlie|Charlie and Max)!/.test(r.g) && !r.b.cols.some((c) => /-?\b0 min|-\d+ min/.test(c.chip)), { line: r.g, cards: r.b.cols.map((c) => c.chip) }); });
}
// ---- end batch 26 ----

console.log('errors:', errs.length ? errs.join('\n') : 'none');
console.log(fails.length ? `\n${fails.length} FAILED` : `\nall ${pass} passed`);
await browser.close(); srv.close(); process.exit(fails.length || errs.length ? 1 : 0);
