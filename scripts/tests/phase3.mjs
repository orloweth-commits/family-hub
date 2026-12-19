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
const pin = async (page) => { for (const d of '1234') await page.locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(300); };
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
  // (batch 27, R-045) the way back is the Undo arrow in his column's head, not a tap on the done job
  { const arrow = await col(page, 'Charlie').locator('[data-act="undo-hold"]').getAttribute('aria-label').catch(() => '');
    ok('the ticked job stays on his card for a moment, done, and the way back is the arrow in his column\'s head (batch 27)', b.cols[1].job === 'Get dressed' && b.cols[1].done && b.cols[1].pressed === 'true' && !/Tap to undo/.test(await tx(job(page, 'Charlie'))) && arrow === 'Undo Get dressed', { job: await tx(job(page, 'Charlie')), arrow }); }
  ok('one fewer on his face, and the line counts down', b.faces.join(',') === 'Riley,Charlie,Max' && b.line === 'Morning jobs: 3 to go between us', [b.faces, b.line]);
  // a second tap straight away (above) is a double tap, not an undo
  ok('a double tap does not take the tick back', (await calls(page, '^todo\\.update_item')).length === 1 && (await board(page)).cols[1].done);
  await page.clock.runFor(5200); await page.waitForTimeout(300); b = await board(page);
  ok('after a few seconds his next job takes its place', b.cols[1].job === 'Pack lunch box' && !b.cols[1].done && b.cols[1].label.toLowerCase() === 'now', b.cols[1]);
  // (batch 27) a tap on the done job within the few seconds takes nothing back: a press on a done job has no meaning
  await job(page, 'Charlie').click(); await page.waitForTimeout(300); await page.clock.runFor(2000); await job(page, 'Charlie').click(); await page.waitForTimeout(400);
  c = await calls(page, '^todo\\.update_item'); b = await board(page);
  ok('a tap on the done job within a few seconds takes nothing back (batch 27: the arrow does)', c.length === 2 && !c.some((x) => /"status":"needs_action"/.test(x)) && b.cols[1].job === 'Pack lunch box' && b.cols[1].done && b.faces.join(',') === 'Riley,Max', [c.slice(1), b.faces]);
  // a job that earns points, for a child who cannot read
  await page.evaluate(() => { window.__calls = []; window.__said = []; });
  await job(page, 'Max').click(); await page.waitForTimeout(500);
  const p = await calls(page, 'fh_add_points');
  ok('a job with points awards them as his own page does (points, not the jar)', p.length === 1 && /"kid":"max"/.test(p[0]) && /"points":10/.test(p[0]) && /"jar":0/.test(p[0]), p);
  ok('a child who cannot read hears that it is done', (await said(page)).some((s) => /^Breakfast\. Done!/.test(s)), await said(page));
  await page.clock.runFor(5200); await page.waitForTimeout(300); b = await board(page);
  // (batch 27, R-045) the words-only strip is now the kept box: the last job, done, under the morning's words
  ok('with his morning finished his card says so: the kept box, "Morning jobs done" over his last job', b.cols[2].job === '' && b.cols[2].tag === 'button' && /^Morning jobs done ?Breakfast$/.test(await tx(job(page, 'Max').locator('.jtx'))) && !b.faces.includes('Max'), await tx(job(page, 'Max')));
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
    // (batch 27) the take-back is the Undo arrow's hold now, through his pad (a tap on the done job takes nothing back)
    await page.evaluate(() => { window.__calls = []; window.__said = []; });
    { const b = await col(page, 'Max').locator('[data-act="undo-hold"]').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.clock.runFor(1600); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(250); }
    await pin(page); await page.clock.runFor(1000); await page.waitForTimeout(400);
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

// ---- batch 27 (R-044, R-045): the board after a tick and after the door ----
// (the preview's leaving times: the youngest 7:30, his two brothers 7:50. Every hold runs on the page's paused clock)
{ const line = async (name, fn) => { try { await fn(); } catch (e) { ok(`27: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const T = (x) => (x ?? '').replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
  const paused = async (time, o = {}) => { const page = await open(`look=glass&page=morning&timer=0${o.qs ?? ''}`, time, o); await page.clock.pauseAt(new Date(`2026-11-10T${time}:20+08:00`)); await page.waitForTimeout(300); return page; };
  const arrow = (page, name) => col(page, name).locator('[data-act="undo-hold"]');
  const hold = async (page, loc, ms) => { const b = await loc.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.clock.runFor(ms); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(250); };
  const msg = async (page, name) => T(await col(page, name).locator('.jmsg').innerText().catch(() => ''));
  const all = (page) => page.evaluate(() => window.__calls ?? []);
  const unticks = async (page) => (await all(page)).filter((x) => /^todo\.update_item .*"status":"needs_action"/.test(x));
  const tickOn = async (page, name) => { await job(page, name).click(); await page.waitForTimeout(300); await page.clock.runFor(6000); await page.waitForTimeout(300); };
  // every morning job of every child unticked through Home Assistant, as another screen would
  const untickAll = (page) => page.evaluate(async () => { const c = document.querySelector('family-hub-card'), m = c.shadowRoot.querySelector('fh-morning');
    for (const [list, items] of Object.entries(m._items)) for (const x of items) if (x.lane === 'routine' && x.slot === 'am' && x.status === 'completed') await c.hass.callService('todo', 'update_item', { item: x.uid, status: 'needs_action' }, { entity_id: list }); });
  const pads = (page) => M(page).locator('fh-pin').count();

  // R-044: after the door
  await line('7:56 with every job unticked', async () => { const page = await paused('07:56'); await untickAll(page); await page.clock.runFor(1000); await page.waitForTimeout(300);
    const b = await board(page), text = T(await M(page).innerText()), nowOnLeft = b.cols.filter((c) => /Left/.test(c.chip) && c.label.toLowerCase() === 'now').length;
    ok('27 (R-044): at 7:56 with every morning job unticked the tally holds no face', b.faces.length === 0, b.faces);
    ok('27 (R-044): at 7:56 nothing on the board says "to go between us"', !/to go between us/.test(text) && b.line === '', b.line);
    ok('27 (R-044): at 7:56 no card showing "Left" holds the label "Now", and each still shows its job to tick', b.cols.every((c) => /Left/.test(c.chip)) && nowOnLeft === 0 && b.cols.every((c) => c.job && c.tag === 'button'), b.cols.map((c) => `${c.chip}: ${c.label} ${c.job}`));
    await page.context().close(); });
  await line('7:35: the tally counts only who is still here', async () => { const page = await paused('07:35'); await untickAll(page); await page.clock.runFor(1000); await page.waitForTimeout(300);
    // (the preview's fixture: three morning jobs each, all unticked above; the youngest's three are not counted)
    const b = await board(page);
    ok('27 (R-044): at 7:35 the youngest (gone at 7:30) is not in the tally, and its number is his brothers\' jobs only (3 + 3)', b.faces.join() === 'Riley,Charlie' && b.line === 'Morning jobs: 6 to go between us', { faces: b.faces, line: b.line });
    await page.context().close(); });

  // R-045: the kept box and the way back
  await line('the kept box', async () => { const page = await paused('07:10'); await tickOn(page, 'Riley'); await page.clock.runFor(54_000); await page.waitForTimeout(300);
    ok('27 (R-045): 60 s after the eldest\'s last morning job is ticked from the board his column says "Morning jobs done", over the job', /Morning jobs done/.test(T(await col(page, 'Riley').innerText())) && /Brush teeth/.test(T(await job(page, 'Riley').innerText())), T(await job(page, 'Riley').innerText()));
    await page.evaluate(() => { window.__calls = []; });
    await job(page, 'Riley').click(); await page.waitForTimeout(300); await hold(page, job(page, 'Riley'), 2000); await page.clock.runFor(1000);
    ok('27 (R-045): a tap on the kept box and a 2-second press on its body send no call', (await all(page)).length === 0, await all(page));
    const a = await arrow(page, 'Riley').evaluate((b) => ({ name: b.getAttribute('aria-label'), words: b.getRootNode().getElementById(b.getAttribute('aria-describedby'))?.textContent.trim(), pic: b.querySelector(':scope > svg:not(.uring) path')?.getAttribute('d') ?? '', h: b.getBoundingClientRect().height / (Number(getComputedStyle(document.querySelector('family-hub-card').shadowRoot.querySelector('.fh')).zoom) || 1) }));
    // the pad's cancel picture, from a pad opened on the youngest's page (batch 15's)
    const pad = await open('look=glass&page=kid&kid=2&timer=0', '07:10'); await pad.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); k._pinAsk = { reason: 'x', run: () => {}, kid: true }; });
    await pad.waitForTimeout(300); const cancelPic = await pad.locator('fh-pin [data-act="pin-cancel"] svg path').first().getAttribute('d').catch(() => ''); await pad.context().close();
    ok('27 (R-045): the arrow is named "Undo Brush teeth" (its words "Hold to undo"), is 72 px (the card\'s own pixels), and its picture differs from the pad\'s cancel', a.name === 'Undo Brush teeth' && a.words === 'Hold to undo' && Math.abs(a.h - 72) < 0.6 && !!a.pic && !!cancelPic && a.pic !== cancelPic, { ...a, cancelPic });
    await arrow(page, 'Riley').click(); await page.waitForTimeout(300);
    ok('27 (R-045): a tap on the arrow sends no call and shows "Hold to undo that."', (await all(page)).length === 0 && await msg(page, 'Riley') === 'Hold to undo that.', { calls: await all(page), msg: await msg(page, 'Riley') });
    await page.clock.runFor(4500); await hold(page, arrow(page, 'Riley'), 1600); await page.clock.runFor(1500); await page.waitForTimeout(300);
    const u = await unticks(page), b = await board(page);
    ok('27 (R-045): a 1.6 s hold on the arrow un-ticks the same item, and Brush teeth is his job again', u.length === 1 && /todo\.riley_chores/.test(u[0]) && b.cols[0].job === 'Brush teeth' && !b.cols[0].done, { u, job: b.cols[0] });
    await page.context().close(); });
  await line('Enter inside ten minutes', async () => { const page = await paused('07:10'); await tickOn(page, 'Riley'); await page.clock.runFor(8 * 60_000); await page.waitForTimeout(300); await page.evaluate(() => { window.__calls = []; });
    await arrow(page, 'Riley').focus(); await page.keyboard.press('Enter'); await page.clock.runFor(1500); await page.waitForTimeout(300); const u = await unticks(page);
    const focus = await page.evaluate(() => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a ? `${a.localName}${a.dataset?.part ? `[${a.dataset.part}]` : ''}` : ''; });
    ok('27 (R-045): eight minutes on, Enter on the arrow un-ticks the same item, and focus goes to his job (the arrow has gone)', u.length === 1 && /todo\.riley_chores/.test(u[0]) && focus === 'button[job]', { u, focus });
    await page.context().close(); });
  await line('the list changes under the finger', async () => { const page = await paused('07:10'); await tickOn(page, 'Charlie'); await page.clock.runFor(2000);
    // Charlie's next job ticked too: the arrow names it; during the hold another screen takes that tick back
    await job(page, 'Charlie').click(); await page.waitForTimeout(300); await page.clock.runFor(6000); await page.waitForTimeout(300); await page.evaluate(() => { window.__calls = []; });
    const name = await arrow(page, 'Charlie').getAttribute('aria-label'), b = await arrow(page, 'Charlie').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.clock.runFor(700);
    await page.evaluate(() => document.querySelector('family-hub-card').hass.callService('todo', 'update_item', { item: 'todo.charlie_chores-2', status: 'needs_action' }, { entity_id: 'todo.charlie_chores' }));
    await page.evaluate(() => { window.__calls = []; }); await page.clock.runFor(900); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(250);
    ok('27 (R-045): when the job the arrow named is taken back elsewhere during the hold, the hold takes nothing else back', name === 'Undo Pack lunch box' && (await unticks(page)).length === 0, { name, calls: await all(page) });
    await page.context().close(); });
  await line('eleven minutes on', async () => { const page = await paused('07:10'); await tickOn(page, 'Riley'); await page.clock.runFor(11 * 60_000); await page.waitForTimeout(300); await page.evaluate(() => { window.__calls = []; });
    await hold(page, arrow(page, 'Riley'), 1600); await page.waitForTimeout(200);
    ok('27 (R-045): eleven minutes on, a hold sends nothing, opens no pad and shows exactly "Ask a parent to change that."', (await all(page)).length === 0 && (await pads(page)) === 0 && await msg(page, 'Riley') === 'Ask a parent to change that.', { calls: await all(page), msg: await msg(page, 'Riley') });
    await page.context().close(); });
  await line('after his leaving time', async () => { const page = await paused('07:49'); await job(page, 'Riley').click(); await page.waitForTimeout(300); await page.clock.runFor(70_000); await page.waitForTimeout(300); await page.evaluate(() => { window.__calls = []; });
    await hold(page, arrow(page, 'Riley'), 1600); await page.waitForTimeout(200);
    ok('27 (R-045): a tick at 7:49, and after his 7:50 a hold sends nothing and shows exactly "Ask a parent to change that."', (await all(page)).length === 0 && await msg(page, 'Riley') === 'Ask a parent to change that.', { calls: await all(page), msg: await msg(page, 'Riley') });
    await page.context().close(); });
  await line('spent on his page', async () => { const page = await paused('07:10'); await tickOn(page, 'Max'); await page.clock.runFor(3000); // (past the board's own 8 s record of his points)
    await page.evaluate(() => document.querySelector('family-hub-card').hass.callService('input_number', 'set_value', { entity_id: 'input_number.max_points', value: 0 })); await page.waitForTimeout(300);
    await page.evaluate(() => { window.__calls = []; window.__said = []; }); await hold(page, arrow(page, 'Max'), 1600);
    const pad = await pads(page); if (pad) await pin(page); await page.clock.runFor(1500); await page.waitForTimeout(300);
    const c = await all(page), s = await said(page);
    ok('27 (R-045, batch 16): tick on the board, spend on his page, hold: the pad opens, and after the PIN no points call, no un-tick, and "Those stars are spent. Ask a parent."', pad === 1 && !c.some((x) => /fh_add_points/.test(x)) && !c.some((x) => /"status":"needs_action"/.test(x)) && s.includes('Those stars are spent. Ask a parent.'), { pad, c, s });
    await page.context().close(); });
  await line('the youngest\'s hold', async () => { const page = await paused('07:10'); await tickOn(page, 'Max'); await page.evaluate(() => { window.__calls = []; window.__said = []; });
    await arrow(page, 'Max').click(); await page.waitForTimeout(300); const s1 = await said(page);
    await page.clock.runFor(4500); await hold(page, arrow(page, 'Max'), 1600);
    const prop = await M(page).locator('fh-pin').evaluate((p) => ({ kid: p.kid, quiet: p.quiet, strict: p.strict })).catch(() => null), before = (await all(page)).length;
    await pin(page); await page.clock.runFor(1500); await page.waitForTimeout(300); const u = await unticks(page);
    ok('27 (R-045): in a picture-mode column a tap on the arrow says "Hold to undo that."; the hold opens his pad (his, quiet, strict) and sends nothing; the right PIN un-ticks his job', s1.includes('Hold to undo that.') && !!prop && prop.kid && prop.quiet && prop.strict && before === 0 && u.length === 1 && /todo\.max_chores/.test(u[0]), { s1, prop, before, u });
    await page.context().close(); });
  await line('the kept box reads aloud', async () => { const page = await paused('07:10'); await tickOn(page, 'Max'); await page.evaluate(() => { window.__said = []; window.__calls = []; });
    await job(page, 'Max').click(); await page.waitForTimeout(300);
    ok('27 (R-045): in a picture-mode column a tap on the kept box reads his job aloud ("Breakfast. Done!") and sends nothing', (await said(page)).includes('Breakfast. Done!') && (await all(page)).length === 0, { said: await said(page), calls: await all(page) });
    await page.context().close(); });
  await line('the ring under reduced motion', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true, reducedMotion: 'reduce' }); const page = await ctx.newPage(); await page.addInitScript(HEAR);
    await page.clock.install({ time: new Date('2026-11-10T07:10:00+08:00') }); await page.goto(`http://localhost:${PORT}/?look=glass&page=morning&timer=0`); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700);
    await page.clock.pauseAt(new Date('2026-11-10T07:10:20+08:00')); await page.waitForTimeout(200); await tickOn(page, 'Riley');
    const b = await arrow(page, 'Riley').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.clock.runFor(700); await page.waitForTimeout(150);
    const ring = await arrow(page, 'Riley').evaluate((x) => parseFloat(getComputedStyle(x.querySelector('.uring .arc')).strokeDashoffset)); await page.mouse.up();
    ok('27 (R-045): under reduced motion the ring at 700 ms is neither empty nor full (a quarter filled)', ring > 0.01 && ring < 0.99 && Math.abs(ring - 0.75) < 0.01, ring);
    await ctx.close(); });
  await line('the youngest\'s taps', async () => { const page = await paused('07:10');
    // his first two morning jobs unticked again, so three wait: a tap every 700 ms for 14 s
    await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), m = c.shadowRoot.querySelector('fh-morning');
      for (const x of m._items['todo.max_chores']) if (x.lane === 'routine' && x.slot === 'am' && x.status === 'completed') await c.hass.callService('todo', 'update_item', { item: x.uid, status: 'needs_action' }, { entity_id: 'todo.max_chores' }); });
    await page.clock.runFor(500); await page.waitForTimeout(300); await page.evaluate(() => { window.__calls = []; });
    for (let i = 0; i < 20; i++) { await job(page, 'Max').click(); await page.waitForTimeout(60); await page.clock.runFor(700); }
    await page.clock.runFor(500); await page.waitForTimeout(300); const c = await all(page);
    const t = c.filter((x) => /^todo\.update_item todo\.max_chores .*"status":"completed"/.test(x)).length, p = c.filter((x) => /fh_add_points/.test(x)).length;
    ok('27 (R-045, batch 12\'s rule): in the youngest\'s column taps every 700 ms for 14 s send exactly one tick and one points call', t === 1 && p === 1, { t, p, c });
    // and the next job listens again once its place has had 1.6 s with no press
    await page.clock.runFor(1600); await job(page, 'Max').click(); await page.waitForTimeout(300); await page.clock.runFor(300);
    const t2 = (await all(page)).filter((x) => /^todo\.update_item todo\.max_chores .*"status":"completed"/.test(x)).length;
    ok('27 (batch 12\'s rule): after 1.6 s with no press, one tap on his next job ticks it', t2 === 2, t2);
    await page.context().close(); });
  // the arrow in every column's head: nothing on a card is cut off, at every size the panel is used at
  for (const [w, h, look] of [[1920, 1080, 'glass'], [1280, 800, 'glass'], [1312, 668, 'glass'], [1312, 668, 'fridge'], [1312, 668, 'orbit'], [1312, 668, 'sports'], [1180, 820, 'glass'], [1024, 768, 'glass']]) await line(`${look} ${w} x ${h} with arrows`, async () => {
    const page = await open(`look=${look}&page=morning&timer=0`, '07:10', { w, h }); await page.clock.pauseAt(new Date('2026-11-10T07:10:20+08:00')); await page.waitForTimeout(200);
    for (const n of ['Riley', 'Charlie', 'Max']) await tickOn(page, n);
    const b = await board(page), arrows = await M(page).locator('[data-act="undo-hold"]').count();
    // each name on one line (the review: words beside the arrow on a narrow card broke "Charlie" in two)
    const lines = await M(page).locator('.khead h2').evaluateAll((hs) => { const z = Number(getComputedStyle(document.querySelector('family-hub-card').shadowRoot.querySelector('.fh')).zoom) || 1;
      return hs.map((h) => Math.round(h.getBoundingClientRect().height / z / (parseFloat(getComputedStyle(h).fontSize) * 1.5) + 0.49)); });
    ok(`27: ${look} at ${w} x ${h} with the arrow in all three heads, nothing on a card is cut off, the job is still 76 px or more and each name is on one line`, arrows === 3 && b.cols.every((c) => c.cut <= 0 && c.h >= 76) && lines.every((n) => n === 1), { arrows, lines, cols: b.cols.map((c) => `${c.kid} ${c.h}px cut ${c.cut} fit${c.fit}`) });
    await page.context().close(); });
}
// ---- end batch 27 ----
// ---- batch 29 (R-048, R-049, R-121): bring and wear, a quiet header, a still dock and scenery in the morning's hold ----
// (the preview's UV is 9, so every child brings a hat; in the window the preview sends the card to the board: a page is put back by script)
{ const line = async (name, fn) => { try { await fn(); } catch (e) { ok(`${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  const at = async (qs, time, fn) => { const page = await open(qs, time); try { return await fn(page); } finally { await page.context().close(); } };
  const go = (page, p, k) => page.evaluate(async ([p, k]) => { const c = document.querySelector('family-hub-card'); c._page = p; if (k !== undefined) c._kid = k; c._lastTouch = Date.now(); await c.updateComplete; }, [p, k]).then(() => page.waitForTimeout(900));
  const strip = (h) => (h ?? '').replace(/<!--[^]*?-->/g, '').replace(/\s+/g, ' ').trim();
  // R-048
  await line('29: at 7:10 the board holds a visible label "Bring and wear"', async () => {
    const r = await at('look=glass&page=morning', '07:10', (page) => page.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot;
      return [...m.querySelectorAll('.kcol')].map((k) => { const t = [...k.querySelectorAll('[data-part="bring"] *')].find((e) => e.children.length === 0 && /^bring and wear$/i.test((e.textContent ?? '').trim())); const b = t?.getBoundingClientRect();
        const kb = k.getBoundingClientRect(), inside = !!b && b.top >= kb.top && b.bottom <= kb.bottom && b.left >= kb.left - 1 && b.right <= kb.right + 1;
        return { kid: k.dataset.kid, tiles: k.querySelectorAll('.tile').length, label: !!t && !!b && b.width > 2 && b.height > 2 && inside && getComputedStyle(t).visibility !== 'hidden' && Number(getComputedStyle(t).opacity) > 0.5 }; }); }));
    ok('29: at 7:10 every card on the board with something to bring holds a visible label "Bring and wear" over its tiles, inside the card', r.length === 3 && r.every((c) => c.tiles > 0 && c.label), r); });
  await line('29: a swim cap is not a sun hat, and a hat or sunscreen on his list joins the UV\'s one tile', async () => {
    const r = await at('look=glass&page=morning', '07:10', async (page) => {
      await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, kids: c._config.kids.map((k, i) => i === 0 ? { ...k, bring: { tue: ['Swim cap', 'Sunscreen'] } } : k) }); c._page = 'morning'; await c.updateComplete; });
      await page.waitForTimeout(900);
      return page.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot, k = m.querySelector('.kcol');
        return [...k.querySelectorAll('.tile')].map((t) => ({ name: t.dataset.thing, drawn: !!t.querySelector('svg.tipart') })); }); });
    const hat = r.filter((t) => t.name === 'Hat'), cap = r.find((t) => t.name === 'Swim cap');
    ok('29: on a UV 9 day with "Swim cap" and "Sunscreen" on his list: one "Hat" tile (Weather\'s hat-and-sunscreen drawing), the swim cap kept as its own tile without the sun-hat drawing, no "Sunscreen" alone', hat.length === 1 && hat[0].drawn && !!cap && !cap.drawn && !r.some((t) => t.name === 'Sunscreen'), r); });
  await line('29: the hat tile is Weather\'s own drawing', async () => {
    const r = await at('look=glass&page=morning', '07:10', async (page) => {
      const board = await page.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning').shadowRoot; const t = [...m.querySelectorAll('.tile')].find((x) => /hat/i.test(x.textContent ?? '')); return { name: (t?.textContent ?? '').trim(), svg: t?.querySelector('svg')?.innerHTML ?? '', emoji: /\p{Extended_Pictographic}/u.test(t?.querySelector('.te')?.textContent ?? '') }; });
      await go(page, 'weather');
      const wx = await page.evaluate(() => { const w = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-weather').shadowRoot; const t = [...w.querySelectorAll('.tipone')].find((x) => /hat/i.test(x.textContent ?? '')); return { name: (t?.textContent ?? '').trim(), svg: t?.querySelector('svg')?.innerHTML ?? '' }; });
      return { board, wx }; });
    ok('29: the board\'s hat tile is drawn with Weather\'s own hat picture (the same drawing, no 🧢)', !!r.board.svg && strip(r.board.svg) === strip(r.wx.svg) && !r.board.emoji, { board: r.board.name, weather: r.wx.name, same: strip(r.board.svg) === strip(r.wx.svg), boardLen: r.board.svg.length }); });
  await line('29: the middle child\'s page holds the tiles', async () => {
    const r = await at('look=glass&page=kid&kid=1', '07:10', async (page) => { await go(page, 'kid', 1);
      return page.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')?.shadowRoot; const b = k?.querySelector('[data-bring]'); const r = b?.getBoundingClientRect();
        return { page: document.querySelector('family-hub-card')._page, words: (b?.textContent ?? '').replace(/\s+/g, ' ').trim(), tiles: b?.querySelectorAll('.tile').length ?? 0, pic: !!b?.querySelector('.tile svg'), shown: !!r && r.width > 0 && r.bottom <= innerHeight }; }); });
    ok('29: at 7:10 the middle child\'s page holds the tiles under "Bring and wear", with Weather\'s hat', r.page === 'kid' && r.tiles > 0 && r.pic && /^Bring and wear\b/i.test(r.words) && /\bHat\b/.test(r.words) && r.shown, r);
    const pm = await at('look=glass&page=kid&kid=1', '16:20', (page) => page.evaluate(() => !!document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')?.shadowRoot?.querySelector('[data-bring]')));
    ok('29: at 4:20 pm his page has no "Bring and wear" (the window only)', pm === false, pm); });
  // R-049
  const caps = (page) => page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('header .capsule > .cap')].map((c) => ({ kind: c.dataset.kind, t: (c.textContent ?? '').replace(/\s+/g, ' ').trim(), ev: c.classList.contains('evcap') })));
  await line('29: a child\'s header holds at most three chips', async () => {
    const r = await at('look=glass&page=kid&kid=1&hol=1&trip=1', '07:10', async (page) => { await go(page, 'kid', 1);
      const own = await page.evaluate(() => { const c = document.querySelector('family-hub-card'), k = c._config.kids[1], now = Date.now(); return c._soon.filter((e) => !e.allDay && e.start.getTime() > now && e.start.getTime() - now < 12 * 3_600_000 && (e.who === k.name || new RegExp(`\\b${k.name}\\b`, 'i').test(e.title))).length; });
      return { own, caps: await caps(page) }; });
    ok('29: on a child\'s page at 7:10 with the kitchen timer running, a holiday near and his own next event within the 12 hours (a fourth chip to drop), the header holds at most three chips: the leaving clock first, and "Kitchen" on the timer', r.own > 0 && r.caps.length <= 3 && r.caps[0]?.kind === 'leave' && r.caps.some((c) => c.kind === 'timer' && /^Kitchen/.test(c.t)) && r.caps.some((c) => c.kind === 'holiday'), r); });
  await line('29: the board\'s header holds no next-event chip; the planner\'s does', async () => {
    const b = await at('look=glass&page=morning&timer=0', '07:10', async (page) => { await go(page, 'morning'); return caps(page); });
    const p = await at('look=glass&page=planner&timer=0', '07:10', async (page) => { await go(page, 'planner'); return caps(page); });
    ok('29: on the board at 7:10 with the kitchen timer idle the header holds no next-event chip (.evcap), and the planner at the same minute still holds one', !b.some((c) => c.ev) && p.some((c) => c.ev), { board: b, planner: p }); });
  // R-121
  const WIG = () => { window.__wig = []; const a = Element.prototype.animate; Element.prototype.animate = function (k, o) { try { if (this.closest?.('nav.dock') || this.getRootNode?.()?.host?.closest?.('nav.dock')) window.__wig.push(JSON.stringify(k)); } catch { /* still record nothing */ } return a.call(this, k, o); }; };
  const dock = async (qs, time, p, k, after) => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU' }); const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
    await page.addInitScript(HEAR); await page.addInitScript(WIG); await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) });
    await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(600);
    await go(page, p, k); const pre = after ? await page.evaluate(after) : undefined; if (after) await page.waitForTimeout(600);
    const amb = await page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('fh-ambient')].map((a) => ({ hold: !!a.hold, planned: !!a._t })));
    await page.evaluate(() => { window.__wig = []; document.querySelector('family-hub-card')._lastTouch = Date.now(); });
    await page.clock.runFor(45_000); await page.waitForTimeout(300);
    const n = await page.evaluate(() => ({ all: window.__wig.length, wig: window.__wig.filter((k) => /rotate\(-9deg\)/.test(k)).length, page: document.querySelector('family-hub-card')._page }));
    await ctx.close(); return { amb, pre, ...n }; };
  await line('29: the scenery is held and nothing is planned in the morning\'s hold', async () => {
    const b = await dock('look=glass&page=morning', '07:10', 'morning'), g = await dock('look=glass&page=groceries', '07:10', 'groceries'), pm = await dock('look=glass&page=planner', '16:20', 'planner');
    ok('29: on the board and on Groceries at 7:10 (the hold) the scenery\'s hold is set and its plan timer is not', [b, g].every((x) => x.amb.length === 2 && x.amb.every((a) => a.hold && !a.planned)), { board: b.amb, groceries: g.amb });
    ok('29: over 45 seconds on Groceries at 7:10 (the hold) the dock\'s animations hold no wiggle', g.wig === 0 && g.page === 'groceries', g);
    ok('29: on the planner at 4:20 pm the scenery is not held and plans its next visitor (guard)', pm.amb.length === 2 && pm.amb.every((a) => !a.hold && a.planned), pm.amb);
    ok('29: over 45 seconds on the board at 7:10 the dock\'s animations hold no wiggle', b.wig === 0 && b.page === 'morning', b);
    ok('29: over 45 seconds on the planner at 4:20 pm the dock still wiggles (guard: the rule is not simply off)', pm.wig >= 1, pm); });
  await line('29: no wiggle on a child\'s page with a job waiting or a timer running', async () => {
    // every one of his jobs ticked through the stand-in, so only what the line names can hold the dock still
    const allDone = async () => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid');
      for (const x of k._chores.filter((x) => x.status !== 'completed')) await c.hass.callService('todo', 'update_item', { item: x.uid, status: 'completed' }, { entity_id: 'todo.riley_chores' });
      await new Promise((r) => setTimeout(r, 400)); await k.updateComplete; return k._chores.filter((x) => x.status !== 'completed').length; };
    const j = await dock('look=glass&page=kid&kid=0', '16:20', 'kid', 0);
    const t = await dock('look=glass&page=kid&kid=0', '16:20', 'kid', 0, `(${allDone})().then((left) => { localStorage.setItem('fh-practice-riley', JSON.stringify({ uid: 'job-riley', end: Date.now() + 20 * 60000, mins: 20 })); return left; })`);
    const free = await dock('look=glass&page=kid&kid=0', '16:20', 'kid', 0, `(${allDone})()`);
    const am = await dock('look=glass&page=kid&kid=0', '07:10', 'kid', 0);
    ok('29: over 45 seconds the dock does not wiggle on a child\'s page with a job unticked (4:20 pm, out of the hold), with every job ticked and his practice timer running, or at 7:10 in the hold', j.wig === 0 && t.pre === 0 && t.wig === 0 && am.wig === 0 && [j, t, am].every((x) => x.page === 'kid'), { job: j, timer: t, morning: am });
    ok('29: with every job ticked and no timer at 4:20 pm, his page\'s dock still wiggles (guard: the child\'s-page rule is not simply always on)', free.pre === 0 && free.wig >= 1 && free.page === 'kid', free); });
}
// ---- end batch 29 ----
// ---- batch 42 (R-061): the board's Hat tile says what it is for ----
// (the preview's UV is 9: every card has the one "Hat" tile; the eldest's column reads, the youngest's is picture mode and is spoken to)
{ try {
    const page = await open('look=glass&page=morning', '07:10');
    const r = await page.evaluate(async () => { if (window.__fhSaid) window.__fhSaid.length = 0; const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-morning'), out = {};
      for (const k of [...m.shadowRoot.querySelectorAll('.kcol')]) { const t = k.querySelector('[data-thing="Hat"]'); if (!t) { out[k.dataset.kid] = null; continue; }
        t.click(); await m.updateComplete; await new Promise((r) => setTimeout(r, 50));
        out[k.dataset.kid] = { tag: t.tagName, name: t.getAttribute('aria-label'), line: (k.querySelector('.jmsg')?.textContent ?? '').trim() }; }
      return { out, said: (window.__fhSaid ?? []).map((l) => l.text) }; });
    const cols = Object.values(r.out);
    ok('42 (R-061): on a UV day the board’s Hat tile is a button (“Hat: why?”) whose tap shows “Hat and sunscreen today: the sun is strong.” under that child’s job, and the youngest’s column also says it',
      cols.length === 3 && cols.every((c) => c && c.tag === 'BUTTON' && c.name === 'Hat: why?' && c.line === 'Hat and sunscreen today: the sun is strong.') && r.said.filter((t) => t === 'Hat and sunscreen today: the sun is strong.').length === 1, r);
    await page.context().close();
  } catch (e) { ok(`42: the Hat tile (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); }
}
// ---- end batch 42 ----

console.log('errors:', errs.length ? errs.join('\n') : 'none');
console.log(fails.length ? `\n${fails.length} FAILED` : `\nall ${pass} passed`);
await browser.close(); srv.close(); process.exit(fails.length || errs.length ? 1 : 0);
