// F3 item 2, approve from a phone: a reward that needs a parent can be sent to a parent's phone from the child's page; nothing is
// spent until the answer; the page says it is waiting and then what was said; the PIN at the wall still works; Home Assistant's
// automation (rendered by the stand-in, scripts/tests/digest_render.py) takes the points and writes the ledger only for a real,
// affordable, unanswered ask; Settings sets it up on a save.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4862] node scripts/tests/approve.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4862);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs) => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const K = (page) => page.locator('family-hub-card fh-kid');
const S = (page) => page.locator('fh-settings');
const A = (page) => S(page).locator('[data-card="approve"]');
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re.source);
const state = (page, id) => page.evaluate((e) => document.querySelector('family-hub-card').hass.states[e]?.state, id);
const list = (page, id) => page.evaluate((e) => document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: e }).then((r) => r.items.map((x) => ({ uid: x.uid, summary: x.summary, description: x.description, status: x.status }))), id);
const msg = async (page) => (await K(page).evaluate((k) => k._msg)) ?? '';
const toast = async (page) => ((await S(page).locator('.toast').count()) ? (await S(page).locator('.toast span').first().innerText()).trim() : '');
const pin = async (page) => { for (const d of '1234') await K(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(500); };
const row = (page, name) => K(page).locator('button.rw').filter({ hasText: name }); // (batch 32: the question is a sheet of its own, also .rw)
const ASKS = 'todo.family_hub_asks', OWED = 'todo.rewards_owed', PTS = 'input_number.riley_points';
const rich = (page) => page.evaluate(async () => { const c = document.querySelector('family-hub-card'); await c.hass.callService('input_number', 'set_value', { value: 300 }, { entity_id: 'input_number.riley_points' }); await c.updateComplete; });
// what Home Assistant does when the phone answers, done here by hand on the pretend lists
const answer = (page, verdict) => page.evaluate(async (v) => { const c = document.querySelector('family-hub-card'), h = c.hass, items = (await h.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_asks' })).items, it = items.find((x) => x.status === 'needs_action');
  await h.callService('todo', 'update_item', { item: it.uid, status: 'completed', description: it.description.replace(/^ask /, v + ' ') }, { entity_id: 'todo.family_hub_asks' }); }, verdict);

// an answer reaches the page through Home Assistant: wait for the words, not for a fixed time (a busy machine is slow)
// (batch 33, R-029) since 0.38.87 an answer is a card on his page until its own button is pressed, not a toast: its words are read there
const told = (page, re) => page.waitForFunction((src) => { const w = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')?.shadowRoot.querySelector('[data-answered] [data-words]'); return !!w && new RegExp(src).test(w.textContent ?? ''); }, re.source, { timeout: 8000 }).then(() => page.waitForTimeout(250)).catch(() => {});
const words = async (page) => (await K(page).locator('[data-answered] [data-words]').innerText({ timeout: 1000 }).catch(() => '')).trim().replace(/’/g, "'");
const gotIt = async (page) => { await K(page).locator('[data-answered] [data-act="answer-ok"]').click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(300); };
const dockTo = async (page, re) => { await page.locator('family-hub-card nav.dock .item').filter({ hasText: re }).first().click(); await page.waitForTimeout(600); };
// one card a visit: a second answer is seen on the next visit (home, then his page again)
const revisit = async (page, re = /Riley$/) => { await dockTo(page, /(Planner|Morning|Home)$/); await dockTo(page, re); };
// 1. the child's page
{ const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'); await rich(page); await page.waitForTimeout(300);
  const big = row(page, 'Pick the family movie'), small = row(page, 'Extra screen time');
  await small.click(); await page.waitForTimeout(250);
  ok('a small reward is as before: “Spend 50 of Riley’s points?” (batch 34: his name), no phone', await K(page).locator('.rw.ask[data-ask]').count() === 0 && /Spend 50 of Riley’s points/.test(await K(page).locator('.rw.ask').innerText()), await K(page).locator('.rw.ask').innerText().catch(() => ''));
  await K(page).locator('.rw.ask .save').click(); await page.waitForTimeout(200);
  await big.click(); await page.waitForTimeout(250);
  const ask = K(page).locator('.rw.ask[data-ask]');
  for (const act of ['ask-send', 'ask-here', 'ask-no']) { const seen = await ask.locator(`[data-act="${act}"]`).evaluate((b) => { const r = b.getBoundingClientRect(); let p = b.parentElement, lo = innerHeight, hi = 0; while (p) { const o = getComputedStyle(p).overflowY; if (o === 'auto' || o === 'scroll' || o === 'hidden') { const q = p.getBoundingClientRect(); lo = Math.min(lo, q.bottom); hi = Math.max(hi, q.top); } p = p.parentElement ?? p.getRootNode().host; } return r.height >= 44 && r.bottom <= lo + 1 && r.top >= hi - 1; }).catch(() => act === 'ask-here');
    ok(`the question's "${act}" button is wholly in view at the wall's size (backlog 62)`, seen); }
  ok('a big reward offers to ask a parent: Ask, the PIN for one standing here, or Not now', await ask.count() === 1 && /Ask a parent\?/.test(await ask.innerText()) && await ask.locator('button').count() === 3 && await K(page).locator('fh-pin').count() === 0, await ask.innerText().catch(() => ''));
  ok('nothing has been sent or spent by looking', (await calls(page, /^notify\.|fh_add_points|todo\.add_item todo\.(family_hub_asks|rewards_owed)/)).length === 0 && Number(await state(page, PTS)) === 300, await state(page, PTS));
  await ask.locator('[data-act="ask-no"]').click(); await page.waitForTimeout(200);
  ok('“Not now” puts the row back', await K(page).locator('.rw.ask').count() === 0);
  await big.click(); await page.waitForTimeout(200); await K(page).locator('[data-act="ask-send"]').click(); await page.waitForTimeout(600);
  const sent = await calls(page, /^notify\.mobile_app_alex/), items = await list(page, ASKS), rec = JSON.parse((items[0]?.description ?? 'ask {}').slice(4));
  ok('“Ask” writes one line to the asks list', items.length === 1 && items[0].summary === 'Riley: Pick the family movie' && items[0].status === 'needs_action' && /^ask \{/.test(items[0].description) && rec.v === 1 && rec.k === 'reward' && rec.kid === 'riley' && rec.cost === 100 && /^a[a-z0-9]{6}$/.test(rec.id), items);
  ok('and sends the phone one notice', sent.length === 1 && /Riley would like a reward/.test(sent[0]), sent);
  // (batch 3 of the December review) Approve asks for the phone to be unlocked first; Not yet does not
  { const n = await page.evaluate(() => (window.__notices ?? []).filter((x) => x.service === 'mobile_app_alex').slice(-1)[0] ?? null), a = n?.data?.data?.actions ?? [];
    ok('a reward ask: the notice’s Approve needs the phone unlocked, its Not yet does not', a[0]?.title === 'Approve' && a[0]?.authenticationRequired === true && a[1]?.title === 'Not yet' && !a[1]?.authenticationRequired, a); }
  ok('no points are spent and the ledger is untouched until a parent answers', await state(page, PTS) === '300' && (await list(page, OWED)).length === 0 && (await calls(page, /fh_add_points/)).length === 0);
  ok('the page says it has asked', /^Asked! A parent will answer on their phone\.$/.test(await msg(page)), await msg(page));
  ok('the reward’s row and a line above the list say it is waiting', (await K(page).locator('[data-asks]').innerText()).includes('Waiting for a parent: Pick the family movie') && await big.locator('[data-asked]').count() === 1, await K(page).locator('[data-asks]').innerText().catch(() => ''));
  await big.click(); await page.waitForTimeout(250);
  ok('asking again for the same thing does not send a second notice', (await calls(page, /^notify\./)).length === 1 && (await list(page, ASKS)).length === 1 && /^Asked\. Waiting for a parent/.test(await msg(page)), await msg(page));
  // not yet
  await answer(page, 'no'); await told(page, /^Not yet/);
  ok('“Not yet” is told kindly, costs nothing, and clears the waiting line', /^Not yet for Pick the family movie\. Your points are safe\.$/.test(await words(page)) && await K(page).locator('[data-asks]').count() === 0 && await state(page, PTS) === '300', await words(page));
  await gotIt(page);
  { const l = await list(page, ASKS), rec = JSON.parse((l[0]?.description ?? 'no {}').slice(3));
    ok('(batch 33) the answered line stays on the list, marked seen in its own text once his card is pressed', l.length === 1 && /^no \{/.test(l[0].description) && typeof rec.seen === 'number', l); }
  // approve
  await big.click(); await page.waitForTimeout(200); await K(page).locator('[data-act="ask-send"]').click(); await page.waitForTimeout(500);
  await answer(page, 'ok'); await revisit(page); await told(page, /said yes/);
  ok('“Approve” is told as a yes', /^A parent said yes: Pick the family movie\.$/.test(await words(page)) && await K(page).locator('[data-asks]').count() === 0, await words(page));
  ok('the page itself spends nothing for a yes (Home Assistant has already taken the points)', (await calls(page, /fh_add_points/)).length === 0);
  await gotIt(page);
  // short
  await big.click(); await page.waitForTimeout(200); await K(page).locator('[data-act="ask-send"]').click(); await page.waitForTimeout(500);
  await answer(page, 'short'); await revisit(page); await told(page, /^Not enough/);
  ok('a yes that came after the points were gone is said plainly', /^Not enough points for Pick the family movie now\. Nothing was spent\.$/.test(await words(page)), await words(page));
  await gotIt(page);
  // a parent at the wall
  await big.click(); await page.waitForTimeout(200); await K(page).locator('[data-act="ask-here"]').click(); await page.waitForTimeout(300);
  ok('a parent standing there can still use the PIN', await K(page).locator('fh-pin').count() === 1);
  await pin(page); await page.waitForTimeout(600);
  ok('and the PIN spends at once, as before', await state(page, PTS) === '200' && (await list(page, OWED)).some((x) => x.summary === 'Riley: Pick the family movie'), [await state(page, PTS), await list(page, OWED)]);
  // a phone that will not take it
  await page.evaluate(() => { window.__notifyFail = true; }); const paint = row(page, 'Warhammer paint pot');
  await paint.click(); await page.waitForTimeout(200); await K(page).locator('[data-act="ask-send"]').click(); await page.waitForTimeout(500);
  ok('when no phone takes the message the child is sent to find a parent (the ask stays on the list for the digest)', /no phone took the message\. Find a parent\.$/.test(await msg(page)) && (await list(page, ASKS)).filter((x) => x.status === 'needs_action').length === 1, await msg(page)); // (batch 33: answered lines he has seen stay a while, so the open one is counted)
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=0&shuffle=0'); await rich(page); await page.waitForTimeout(300);
  await row(page, 'Pick the family movie').click(); await page.waitForTimeout(300);
  ok('with no phone named, a big reward goes straight to the PIN, as before', await K(page).locator('fh-pin').count() === 1 && await K(page).locator('.rw.ask[data-ask]').count() === 0);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=0&approve=nolist&shuffle=0'); await rich(page); await page.waitForTimeout(300);
  await row(page, 'Pick the family movie').click(); await page.waitForTimeout(300);
  ok('a phone named but nothing set up in Home Assistant yet: the PIN, not an ask that could never be answered', await K(page).locator('fh-pin').count() === 1);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=2&approve=1'); 
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), h = c.hass; await h.callService('todo', 'add_item', { item: 'Riley: Pick the family movie', description: 'ask {"v":1,"id":"aother1","k":"reward","kid":"riley","who":"Riley","name":"Pick the family movie","cost":100,"t":1}' }, { entity_id: 'todo.family_hub_asks' }); }); await page.waitForTimeout(500);
  ok('one child’s ask is not shown on, or cleared by, his brother’s page', await K(page).locator('[data-asks]').count() === 0 && (await list(page, ASKS)).length === 1);
  await page.context().close(); }

// 2. the automation Home Assistant runs
const HOUSE = { type: 'x', kids: [{ name: 'Riley', colour: 3 }, { name: 'Max', colour: 5, points: 'input_number.maxs_stars' }], approve: { notify: ['notify.mobile_app_alex', 'notify.mobile_app_sam'] } };
const page0 = await open('look=glass&page=planner&approve=1');
const built = await page0.evaluate((house) => { const C = customElements.get('family-hub-card'); return { own: document.querySelector('family-hub-card').approveSetup(), house: C.approve.haApprove(house), none: C.approve.haApprove({ ...house, approve: {} }),
  digest: C.digest.haDigest({ ...house, digest: { notify: ['notify.mobile_app_alex'] } }), digestOff: C.digest.haDigest({ ...house, approve: undefined, digest: { notify: ['notify.mobile_app_alex'] } }),
  bad: [{ approve: 3 }, { approve: { notify: ['x'] } }, { approve: { notify: ['notify.a'], list: 'list' } }].map((d) => { try { document.createElement('family-hub-card').setConfig({ type: 'x', ...d }); return ''; } catch (e) { return String(e.message); } }) }; }, HOUSE);
await page0.context().close();
const AU = built.house;
ok('one automation, triggered by a button on a phone’s notice, and only by this card’s own buttons', AU?.alias === 'Family Hub: approve from a phone' && AU.triggers.length === 1 && AU.triggers[0].event_type === 'mobile_app_notification_action' && /FH_\(OK\|NO\)_a/.test(AU.conditions[0].value_template), AU?.triggers);
ok('with no phone named there is nothing to set up', built.none === null && built.own?.alias === AU.alias);
ok('an approve setting that is not a list of notify services, or not a to-do list, is refused in words', built.bad.every((m) => /^Family Hub: approve/.test(m)), built.bad);
const line = (id, extra = {}) => ({ uid: 'u-' + id, summary: 'Riley: Pick the family movie', status: 'needs_action', description: 'ask ' + JSON.stringify({ v: 1, id, k: 'reward', kid: 'riley', who: 'Riley', name: 'Pick the family movie', cost: 100, t: 1, ...extra }) });
const jline = (id, extra = {}) => ({ uid: 'u-' + id, summary: 'Riley: Mow the lawn', status: 'needs_action', description: 'ask ' + JSON.stringify({ v: 1, id, k: 'job', kid: 'riley', who: 'Riley', name: 'Mow the lawn', cost: 20, t: 1, list: 'todo.riley_chores', uid: 'c-9', ...extra }) });
const cline = (id, extra = {}) => ({ uid: 'u-' + id, summary: 'Riley: would like a chat', status: 'needs_action', description: 'ask ' + JSON.stringify({ v: 1, id, k: 'chat', kid: 'riley', who: 'Riley', name: 'would like a chat', cost: 0, t: 1, ...extra }) });
const st = (state) => ({ state, attributes: {} });
const sc = (name, action, items, states = { 'input_number.riley_points': st('300'), 'input_number.maxs_stars': st('40') }) => ({ name, now: '2026-11-10T17:00:00+08:00', states, vars: { trigger: { event: { data: { action } } } }, responses: { asks: { [ASKS]: { items } } } });
const scenarios = [
  sc('yes', 'FH_OK_aabc123', [line('azzz999'), line('aabc123')]),
  sc('no', 'FH_NO_aabc123', [line('aabc123')]),
  sc('short', 'FH_OK_aabc123', [line('aabc123')], { 'input_number.riley_points': st('60') }),
  sc('gone', 'FH_OK_aabc123', [line('aother1')]),
  sc('foreign', 'SOMETHING_ELSE', [line('aabc123')]),
  sc('number-like', 'FH_OK_123456', [line('123456')]),
  sc('stranger', 'FH_OK_aabc123', [line('aabc123', { kid: 'nobody' })]),
  sc('negative', 'FH_OK_aabc123', [line('aabc123', { cost: -500 })]),
  sc('other-entity', 'FH_OK_aabc123', [{ ...line('aabc123', { kid: 'max', who: 'Max', cost: 30 }), summary: 'Max: Pick which park' }]),
  { ...sc('job-yes', 'FH_OK_ajob111', [jline('ajob111')]), responses: { asks: { [ASKS]: { items: [jline('ajob111')] } }, jobs: { 'todo.riley_chores': { items: [{ uid: 'c-9', summary: 'Mow the lawn', status: 'needs_action', description: '+20 @job @after' }, { uid: 'c-1', summary: 'Other', status: 'needs_action', description: '+5' }] } } } },
  { ...sc('job-inflated', 'FH_OK_ajob111', [jline('ajob111', { cost: 9999 })]), responses: { asks: { [ASKS]: { items: [jline('ajob111', { cost: 9999 })] } }, jobs: { 'todo.riley_chores': { items: [{ uid: 'c-9', summary: 'Mow the lawn', status: 'needs_action', description: '20' }] } } } },
  { ...sc('job-no', 'FH_NO_ajob111', [jline('ajob111')]), responses: { asks: { [ASKS]: { items: [jline('ajob111')] } }, jobs: { 'todo.riley_chores': { items: [{ uid: 'c-9', summary: 'Mow the lawn', status: 'needs_action', description: '+20 @job' }] } } } },
  { ...sc('job-gone', 'FH_OK_ajob111', [jline('ajob111')]), responses: { asks: { [ASKS]: { items: [jline('ajob111')] } }, jobs: { 'todo.riley_chores': { items: [] } } } },
  { ...sc('job-other-list', 'FH_OK_ajob111', [jline('ajob111', { list: 'todo.shopping_list' })]), responses: { asks: { [ASKS]: { items: [jline('ajob111', { list: 'todo.shopping_list' })] } }, jobs: { 'todo.riley_chores': { items: [{ uid: 'c-9', summary: 'Mow the lawn', status: 'needs_action', description: '+20 @job' }] } } } },
  { ...sc('job-routine', 'FH_OK_ajob111', [jline('ajob111')]), responses: { asks: { [ASKS]: { items: [jline('ajob111')] } }, jobs: { 'todo.riley_chores': { items: [{ uid: 'c-9', summary: 'Mow the lawn', status: 'needs_action', description: '+20 @routine' }] } } } },
  sc('chat-seen', 'FH_OK_achat01', [cline('achat01'), line('aabc123')]),
  sc('chat-no', 'FH_NO_achat01', [cline('achat01')]),
  sc('chat-stranger', 'FH_OK_achat01', [cline('achat01', { kid: 'nobody', cost: -900 })]),
  { name: 'digest', now: '2026-11-13T19:30:00+08:00', states: {}, responses: { waiting: { [ASKS]: { items: [line('aabc123'), { summary: 'junk', description: 'not an ask' }] } } }, automation: built.digest }
];
const py = spawnSync('python3', [path.join(ROOT, 'scripts/tests/digest_render.py')], { input: JSON.stringify({ automation: AU, scenarios }), encoding: 'utf8' });
if (py.status !== 0 && /No module named|ENOENT|not found/i.test(String(py.stderr) + String(py.error ?? ''))) console.log('skip the automation’s answers were NOT checked here: python3 with jinja2 is needed to render its templates');
else {
  let R = {}; try { R = Object.fromEntries(JSON.parse(py.stdout).map((r) => [r.name, r])); } catch { /* reported below */ }
  ok('the stand-in for Home Assistant ran every case', Object.keys(R).length === scenarios.length && Object.values(R).every((r) => !r.error), Object.values(R).filter((r) => r.error).map((r) => `${r.name}: ${r.error}`).join(' | ') || String(py.stderr).slice(-400));
  const to = (n, a) => (R[n]?.sent ?? []).filter((s) => s.to === a);
  const y = R.yes ?? {};
  ok('Approve takes exactly the reward’s points from that child', to('yes', 'script.fh_add_points').length === 1 && to('yes', 'script.fh_add_points')[0].kid === 'riley' && to('yes', 'script.fh_add_points')[0].points === -100 && to('yes', 'script.fh_add_points')[0].lifetime === false, to('yes', 'script.fh_add_points'));
  ok('and writes the reward ledger with today’s date, as the wall does', to('yes', 'todo.add_item').length === 1 && to('yes', 'todo.add_item')[0].item === 'Riley: Pick the family movie' && /^10\/11\/2026 · 100 pts/.test(to('yes', 'todo.add_item')[0].description) && to('yes', 'todo.add_item')[0].target.entity_id === OWED, to('yes', 'todo.add_item'));
  ok('the right line (of two waiting) is marked answered, with its verdict in front', to('yes', 'todo.update_item').length === 1 && to('yes', 'todo.update_item')[0].item === 'u-aabc123' && to('yes', 'todo.update_item')[0].status === 'completed' && /^ok \{"v":1,"id":"aabc123"/.test(to('yes', 'todo.update_item')[0].description), to('yes', 'todo.update_item'));
  ok('every phone is told the outcome, in place of the notice with the buttons', to('yes', 'notify.mobile_app_alex').length === 1 && to('yes', 'notify.mobile_app_sam').length === 1 && to('yes', 'notify.mobile_app_alex')[0].title === 'Approved' && to('yes', 'notify.mobile_app_alex')[0].data.tag === 'fh-ask-aabc123' && /100 points were spent/.test(to('yes', 'notify.mobile_app_alex')[0].message), to('yes', 'notify.mobile_app_alex'));
  ok('Not yet spends nothing and writes no ledger line; the line is marked “no”', to('no', 'script.fh_add_points').length === 0 && to('no', 'todo.add_item').length === 0 && /^no \{/.test(to('no', 'todo.update_item')[0]?.description ?? '') && to('no', 'notify.mobile_app_alex')[0]?.title === 'Not yet', R.no?.sent);
  ok('Approve when the points have since gone spends nothing and says so', to('short', 'script.fh_add_points').length === 0 && /^short \{/.test(to('short', 'todo.update_item')[0]?.description ?? '') && to('short', 'notify.mobile_app_alex')[0]?.title === 'Not enough points now', R.short?.sent);
  ok('a second answer to the same ask (the other parent, a double tap) does nothing', R.gone?.stopped && R.gone.sent.length === 0, R.gone);
  ok('another app’s notification button is ignored', R.foreign?.skipped === true && R['number-like']?.skipped === true, [R.foreign, R['number-like']]);
  ok('an ask naming a child the card does not have spends nothing', to('stranger', 'script.fh_add_points').length === 0 && /^short /.test(to('stranger', 'todo.update_item')[0]?.description ?? ''), R.stranger?.sent);
  ok('an ask with a negative cost cannot add points', to('negative', 'script.fh_add_points').length === 0, R.negative?.sent);
  ok('a child whose points live in a differently named helper is read from that helper', to('other-entity', 'script.fh_add_points')[0]?.points === -30 && to('other-entity', 'script.fh_add_points')[0]?.kid === 'max', R['other-entity']?.sent);
  const jy = to('job-yes', 'script.fh_add_points')[0], ju = to('job-yes', 'todo.update_item');
  ok('Approve for a job ticks that job on the child’s own list', ju.some((u) => u.target.entity_id === 'todo.riley_chores' && u.item === 'c-9' && u.status === 'completed'), ju);
  ok('and gives its points, with a marble, as a tick does', jy?.kid === 'riley' && jy.points === 20 && jy.lifetime === true && jy.jar === 1, jy);
  ok('the points come from the job itself, not from what the ask claims', to('job-inflated', 'script.fh_add_points')[0]?.points === 20, to('job-inflated', 'script.fh_add_points'));
  ok('the phone is told what was given', /20 points given/.test(to('job-yes', 'notify.mobile_app_alex')[0]?.message ?? '') && to('job-yes', 'notify.mobile_app_alex')[0]?.title === 'Approved', to('job-yes', 'notify.mobile_app_alex'));
  ok('Not yet leaves the job unticked and gives nothing', to('job-no', 'script.fh_add_points').length === 0 && !to('job-no', 'todo.update_item').some((u) => u.target.entity_id === 'todo.riley_chores') && /^no \{/.test(to('job-no', 'todo.update_item')[0]?.description ?? '') && /stays unticked/.test(to('job-no', 'notify.mobile_app_alex')[0]?.message ?? ''), R['job-no']?.sent);
  ok('a job that has gone, or is already ticked, gives nothing', to('job-gone', 'script.fh_add_points').length === 0 && /^short /.test(to('job-gone', 'todo.update_item')[0]?.description ?? ''), R['job-gone']?.sent);
  ok('an ask that names a list which is not that child’s job list touches nothing', to('job-other-list', 'script.fh_add_points').length === 0 && to('job-other-list', 'todo.update_item').every((u) => u.target.entity_id === ASKS), R['job-other-list']?.sent);
  ok('a routine with points gives the points and no marble', to('job-routine', 'script.fh_add_points')[0]?.jar === 0 && to('job-routine', 'script.fh_add_points')[0]?.points === 20, to('job-routine', 'script.fh_add_points'));
  ok('a reward’s answer is unchanged by the job branch', to('yes', 'script.fh_add_points').length === 1 && !to('yes', 'todo.update_item').some((u) => u.target.entity_id !== ASKS));
  const cu = to('chat-seen', 'todo.update_item');
  ok('Seen for a chat only marks that line: no points, no ledger, no job list read for a tick', cu.length === 1 && cu[0].item === 'u-achat01' && cu[0].target.entity_id === ASKS && /^ok \{"v":1,"id":"achat01","k":"chat"/.test(cu[0].description) && to('chat-seen', 'script.fh_add_points').length === 0 && to('chat-seen', 'todo.add_item').length === 0, R['chat-seen']?.sent);
  ok('and the notice is taken off every phone, not replaced by a verdict', to('chat-seen', 'notify.mobile_app_alex').length === 1 && to('chat-seen', 'notify.mobile_app_sam').length === 1 && to('chat-seen', 'notify.mobile_app_alex')[0].message === 'clear_notification' && to('chat-seen', 'notify.mobile_app_alex')[0].data.tag === 'fh-ask-achat01' && !to('chat-seen', 'notify.mobile_app_alex')[0].title, to('chat-seen', 'notify.mobile_app_alex'));
  ok('a chat cannot be refused: the other button marks it seen as well', /^ok \{/.test(to('chat-no', 'todo.update_item')[0]?.description ?? '') && to('chat-no', 'script.fh_add_points').length === 0, R['chat-no']?.sent);
  ok('a chat line naming an unknown child and a negative cost still spends and gives nothing', to('chat-stranger', 'script.fh_add_points').length === 0 && to('chat-stranger', 'todo.add_item').length === 0 && to('chat-stranger', 'todo.update_item').length === 1, R['chat-stranger']?.sent);
  ok('the evening digest lists what is still waiting for an answer, and only real asks', String(R.digest?.message ?? '').split('\n').includes('Waiting for your answer: Riley: Pick the family movie.'), R.digest?.message);
  ok('without approvals the digest does not ask for that list', built.digestOff.actions.filter((a) => a.response_variable === 'waiting').length === 0 && built.digest.actions.filter((a) => a.response_variable === 'waiting').length === 1);
}

// 2b. jobs worth enough points wait for a parent, and the bell
{ const page = await open('look=glass&page=kid&kid=0&approve=1&jobsfrom=10&shuffle=0'); const before = Number(await state(page, PTS));
  const job = K(page).locator('.job.row').filter({ hasText: 'Set the table' }), small = K(page).locator('.job.row').filter({ hasText: 'Homework' });
  await job.locator('.hit').click(); await page.waitForTimeout(600);
  const items = await list(page, ASKS), rec = JSON.parse((items[0]?.description ?? 'ask {}').slice(4));
  ok('ticking a job worth 10 or more asks a parent: one line, one notice, no tick, no points', items.length === 1 && rec.k === 'job' && rec.list === 'todo.riley_chores' && !!rec.uid && rec.cost === 10 && (await calls(page, /^notify\.mobile_app_alex.*says a job is done/)).length === 1 && Number(await state(page, PTS)) === before && await job.locator('.hit').getAttribute('aria-pressed') === 'false' && (await calls(page, /fh_add_points/)).length === 0, [items, await calls(page, /^notify\./)]);
  { const n = await page.evaluate(() => (window.__notices ?? []).filter((x) => x.service === 'mobile_app_alex').slice(-1)[0] ?? null), a = n?.data?.data?.actions ?? [];
    ok('a job ask: the notice’s Approve needs the phone unlocked, its Not yet does not', /says a job is done/.test(n?.data?.title ?? '') && a[0]?.title === 'Approve' && a[0]?.authenticationRequired === true && a[1]?.title === 'Not yet' && !a[1]?.authenticationRequired, a); }
  ok('the row says it has asked, and the page says so', await job.locator('[data-asked]').count() === 1 && /^Asked a parent to check: Set the table\.$/.test(await msg(page)), await msg(page));
  await job.locator('.hit').click(); await page.waitForTimeout(400);
  ok('a second tap is for a parent standing there: the PIN, not a second notice', await K(page).locator('fh-pin').count() === 1 && (await calls(page, /^notify\./)).length === 1);
  await K(page).locator('fh-pin').getByRole('button', { name: /cancel|close/i }).first().click().catch(() => page.keyboard.press('Escape')); await page.waitForTimeout(400);
  await small.locator('.hit').click(); await page.waitForTimeout(500);
  ok('a job with no points is ticked at once, as before', await small.locator('.hit').getAttribute('aria-pressed') === 'true' && (await list(page, ASKS)).length === 1);
  // the bell, on the shared pages
  await page.locator('family-hub-card nav.dock[data-kid] .item, family-hub-card nav.dock .item').filter({ hasText: /(Planner|Morning|Home)$/ }).first().click(); await page.waitForTimeout(600);
  const C = page.locator('family-hub-card'), bell = C.locator('header [data-act="bell"]');
  await bell.waitFor({ timeout: 5000 }).catch(() => {}); // (the waiting list is read when the shared pages open: wait for it, not a fixed time, backlog 67)
  ok('the header has a bell that says how many are waiting', await bell.count() === 1 && /1 waiting for a parent/.test(await bell.getAttribute('aria-label') ?? ''), await bell.getAttribute('aria-label').catch(() => ''));
  await bell.click(); await page.waitForTimeout(400);
  ok('the bell opens behind the PIN', await C.locator('fh-pin').count() === 1 && await C.locator('.sheet[data-sheet="waiting"]').count() === 0);
  for (const d of '1234') await C.locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(600);
  const rowW = C.locator('.sheet[data-sheet="waiting"] .waitrow');
  ok('it lists what is waiting, with Approve and Not yet', await rowW.count() === 1 && /Riley/.test(await rowW.innerText()) && /Set the table/.test(await rowW.innerText()) && await rowW.locator('button').count() === 2, await rowW.innerText().catch(() => ''));
  await rowW.locator('[data-act="wait-ok"]').click(); await page.waitForTimeout(900); await bell.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  ok('Approve on the panel sends the same answer a phone’s button does', (await calls(page, /^api\.event FH_OK_a[a-z0-9]+$/)).length === 1, await calls(page, /api\.event/));
  ok('the job is ticked, the points are given, the sheet closes and the bell goes', Number(await state(page, PTS)) === before + 10 && await C.locator('.sheet[data-sheet="waiting"]').count() === 0 && await bell.count() === 0 && (await list(page, 'todo.riley_chores')).find((x) => x.summary === 'Set the table')?.status === 'completed', [await state(page, PTS)]);
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&approve=1');
  ok('no bell when nothing is waiting', await page.locator('family-hub-card header [data-act="bell"]').count() === 0);
  await page.evaluate(async () => { const h = document.querySelector('family-hub-card').hass; await h.callService('todo', 'add_item', { item: 'Riley: Pick the family movie', description: 'ask {"v":1,"id":"abell01","k":"reward","kid":"riley","who":"Riley","name":"Pick the family movie","cost":100,"t":1}' }, { entity_id: 'todo.family_hub_asks' }); }); await page.waitForTimeout(600);
  const C = page.locator('family-hub-card'), bell = C.locator('header [data-act="bell"]');
  await bell.waitFor({ timeout: 5000 }).catch(() => {}); // (the list is followed: wait for the bell, not a fixed 600 ms, backlog 67)
  ok('an ask made on another screen brings the bell up here', await bell.count() === 1);
  await bell.click(); await page.waitForTimeout(300); for (const d of '1234') await C.locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(600);
  await page.evaluate(() => { window.__eventFail = true; }); await C.locator('[data-act="wait-no"]').click(); await page.waitForTimeout(600);
  ok('if Home Assistant will not take the answer the row stays and the panel says so', await C.locator('.waitrow').count() === 1 && /did not take that/.test(await page.evaluate(() => document.querySelector('family-hub-card')._toast ?? '')), await page.evaluate(() => document.querySelector('family-hub-card')._toast ?? ''));
  await page.evaluate(() => { window.__eventFail = false; }); await C.locator('[data-act="wait-no"]').click(); await page.waitForTimeout(800);
  ok('Not yet on the panel answers it and spends nothing', (await calls(page, /^api\.event FH_NO_abell01$/)).length === 2 && await bell.count() === 0 && (await list(page, ASKS))[0]?.description.startsWith('no '), await list(page, ASKS));
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'); 
  await K(page).locator('.job.row').filter({ hasText: 'Set the table' }).locator('.hit').click(); await page.waitForTimeout(500);
  ok('with the usual 15 points, a 10-point job is ticked at once', (await list(page, ASKS)).length === 0 && await K(page).locator('.job.row').filter({ hasText: 'Set the table' }).locator('.hit').getAttribute('aria-pressed') === 'true');
  await page.context().close(); }

// 2c. a chat asked for: to the phone and on the bell (F3 item 4)
{ const page = await open('look=glass&page=kid&kid=1&approve=1&shuffle=0'); const C = page.locator('family-hub-card'), before = await state(page, 'input_number.charlie_points');
  await K(page).locator('.feelcard .feel button').first().click(); await page.waitForTimeout(300);
  await K(page).locator('.feelcard button').filter({ hasText: /Chat later|Leave a note/i }).first().click(); await page.waitForTimeout(700);
  let items = await list(page, ASKS); const rec = JSON.parse((items[0]?.description ?? 'ask {}').slice(4)), sent = await page.evaluate(() => (window.__calls ?? []).filter((c) => /^notify\./.test(c)));
  ok('asking for a chat writes one line to the asks list', items.length === 1 && rec.k === 'chat' && rec.kid === 'charlie' && rec.cost === 0 && /^Charlie: (would like a chat|has something good to share)$/.test(items[0].summary), items);
  ok('and sends the phone one notice', sent.length === 1 && /^notify\.mobile_app_alex/.test(sent[0]) && /Charlie (would like a chat|has something good to share)/.test(sent[0]), sent);
  ok('the page says a note was left, and nothing else on it changes', /left a note for a parent/.test(await msg(page)) && await K(page).locator('[data-asks]').count() === 0 && await state(page, 'input_number.charlie_points') === before, await msg(page));
  ok('with the phone and the bell, no chip with his name is put in the header and Home Assistant gets no second notification', (await calls(page, /persistent_notification/)).length === 0 && (await page.evaluate(() => document.querySelector('family-hub-card')._wantsChat.length)) === 0);
  await K(page).locator('.feelcard .feel button').first().click(); await page.waitForTimeout(300);
  await K(page).locator('.feelcard button').filter({ hasText: /Chat later|Leave a note/i }).first().click(); await page.waitForTimeout(600);
  ok('asking again while one waits sends nothing more', (await list(page, ASKS)).length === 1 && (await calls(page, /^notify\./)).length === 1);
  await page.locator('family-hub-card nav.dock[data-kid] .item, family-hub-card nav.dock .item').filter({ hasText: /(Planner|Morning|Home)$/ }).first().click(); await page.waitForTimeout(600);
  const bell = C.locator('header [data-act="bell"]');
  ok('the bell counts it', await bell.count() === 1 && /1 waiting for a parent/.test(await bell.getAttribute('aria-label') ?? ''));
  ok('the header shows the count only: no name', !/Charlie/.test(await C.locator('header').innerText()), await C.locator('header').innerText());
  await bell.click(); await page.waitForTimeout(300); for (const d of '1234') await C.locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(600);
  const rowW = C.locator('.sheet[data-sheet="waiting"] .waitrow'), priv = C.locator('.sheet[data-sheet="waiting"] .waitgrp[data-kind="private"]');
  // second review, item 2: on the wall a chat asked for is one line, with no name, face or Seen; a phone-sized screen (a parent's own) shows the row
  ok('0.38.25: behind the PIN, on the wall, the sheet says "1 private message, on your phone": no name, no face, no Seen', await rowW.count() === 0 && await priv.count() === 1 && /^1 private message, on your phone/.test((await priv.innerText()).trim()) && !/Charlie/.test(await C.locator('.sheet[data-sheet="waiting"]').innerText()) && await C.locator('.sheet[data-sheet="waiting"] .wface').count() === 0 && await C.locator('.sheet [data-act="wait-seen"]').count() === 0, await C.locator('.sheet[data-sheet="waiting"]').innerText().catch(() => ''));
  await page.setViewportSize({ width: 390, height: 844 }); await rowW.waitFor({ timeout: 4000 }).catch(() => {});
  ok('on a phone-sized screen the sheet names him, with one button, Seen', await rowW.count() === 1 && await priv.count() === 0 && /Charlie/.test(await rowW.innerText()) && await rowW.locator('button').count() === 1 && (await rowW.locator('button').innerText()).trim() === 'Seen', await rowW.innerText().catch(() => ''));
  await rowW.locator('[data-act="wait-seen"]').click(); await page.waitForTimeout(900);
  items = await list(page, ASKS);
  ok('Seen answers it as a phone would, the bell goes, and no points move', (await calls(page, /^api\.event FH_OK_a[a-z0-9]+$/)).length === 1 && await bell.count() === 0 && items[0]?.description.startsWith('ok ') && (await calls(page, /fh_add_points/)).length === 0 && await state(page, 'input_number.charlie_points') === before, items);
  await page.setViewportSize({ width: 1920, height: 1080 }); await page.waitForTimeout(600);
  // (batch 33's review) an answer given at this screen waits, as a note written here does, until the screen has gone home: it goes home here
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._config = { ...c._config, idle_seconds: 30 }; }); await page.clock.runFor(31_000); await page.waitForTimeout(500);
  await C.locator('nav.dock .item').filter({ hasText: /Charlie$/ }).first().click(); await told(page, /seen your note/);
  ok('his page tells him that a parent has seen it (batch 33: as a card, until he presses it)', /^A parent has seen your note\.$/.test(await words(page)), await words(page));
  await gotIt(page); { const l = await list(page, ASKS);
    ok('(batch 33) his press marks the line seen; the card does not come back on his next visit', l.length === 1 && typeof JSON.parse(l[0].description.slice(3)).seen === 'number' && await K(page).locator('[data-answered]').count() === 0, l); }
  await revisit(page, /Charlie$/); ok('(batch 33) …nor on the next visit', await K(page).locator('[data-answered]').count() === 0);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=0&older=1&approve=1&shuffle=0'); const C = page.locator('family-hub-card');
  await K(page).locator('[data-act="talk"]').click(); await page.waitForTimeout(700); // (batch 75) his “Talk to a parent” (older mode's own card is gone)
  ok('older mode: the note goes to the phone and the list, and the page says nothing shows on the wall', (await list(page, ASKS)).length === 1 && (await calls(page, /^notify\.mobile_app_alex/)).length === 1 && /Nothing shows on the wall/.test(await msg(page)), await msg(page));
  ok('his own page shows nothing waiting', await K(page).locator('[data-asks]').count() === 0 && await K(page).locator('[data-asked]').count() === 0);
  await page.locator('family-hub-card nav.dock[data-kid] .item, family-hub-card nav.dock .item').filter({ hasText: /(Planner|Morning|Home)$/ }).first().click(); await page.waitForTimeout(600);
  const shown = await page.evaluate(() => { const out = []; const walk = (r) => { for (const n of r.querySelectorAll('*')) { if (n.shadowRoot) walk(n.shadowRoot); } out.push(r.textContent ?? ''); }; walk(document.querySelector('family-hub-card').shadowRoot); return out.join(' '); });
  ok('on the shared pages only the bell’s count shows: the word chat is nowhere', await C.locator('header [data-act="bell"]').count() === 1 && !/would like a chat/i.test(shown));
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=1&shuffle=0');
  await K(page).locator('.feelcard .feel button').first().click(); await page.waitForTimeout(300);
  await K(page).locator('.feelcard button').filter({ hasText: /Chat later|Leave a note/i }).first().click(); await page.waitForTimeout(600);
  ok('with no phone named it is as before: a notification in Home Assistant and a chip on the shared pages', (await calls(page, /persistent_notification/)).length === 1 && (await page.evaluate(() => document.querySelector('family-hub-card')._wantsChat.length)) === 1);
  await page.context().close(); }
{ const page = await open('look=glass&page=kid&kid=1&approve=1&shuffle=0'); await page.evaluate(() => { window.__todoFail = 'todo.family_hub_asks'; });
  await K(page).locator('.feelcard .feel button').first().click(); await page.waitForTimeout(300);
  await K(page).locator('.feelcard button').filter({ hasText: /Chat later|Leave a note/i }).first().click(); await page.waitForTimeout(600);
  ok('if the list will not take the line, the note still goes the old way', (await calls(page, /persistent_notification/)).length === 1 && (await page.evaluate(() => document.querySelector('family-hub-card')._wantsChat.length)) === 1, await calls(page, /persistent|notify/));
  await page.context().close(); }

// 3. Settings
{ const page = await open('look=glass&page=planner&sheet=settings&pane=people');
  ok('Settings, People and safety has the approvals card with the phones Home Assistant knows', await A(page).count() === 1 && await A(page).locator('[data-ap]').count() === 2);
  await A(page).locator('[data-ap="notify.mobile_app_alex"]').click(); await page.waitForTimeout(200);
  ok('nothing is made before the save', (await calls(page, /api\.POST/)).length === 0 && /Save, and Home Assistant is set up/.test(await A(page).innerText()));
  await S(page).locator('.sft [data-act="save"]').click(); await page.waitForTimeout(900);
  const made = await page.evaluate(() => ({ calls: (window.__calls ?? []).filter((c) => /api\.POST/.test(c)), body: window.__approve, cfg: document.querySelector('family-hub-card')._config.approve, list: !!document.querySelector('family-hub-card').hass.states['todo.family_hub_asks'] }));
  ok('the save makes the list and the automation, and only those', made.calls.join() === 'api.POST config/config_entries/flow,api.POST config/config_entries/flow/flow1,api.POST config/automation/config/family_hub_approve' && made.body?.id === 'family_hub_approve' && made.list && JSON.stringify(made.cfg) === '{"notify":["notify.mobile_app_alex"]}', made.calls);
  ok('the save’s own message stands and the card says it is on', /^Saved: Phones and alerts\.$/.test(await toast(page)) && /\bOn\b/.test(await A(page).locator('.srow').last().innerText()) && /Nothing answered yet/.test(await A(page).innerText()), [await toast(page), await A(page).innerText()]);
  ok('the digest was not touched by an approvals save when there is no digest', (await calls(page, /family_hub_digest/)).length === 0);
  await A(page).locator('[data-ap="notify.mobile_app_alex"]').click(); await page.waitForTimeout(200); await page.evaluate(() => { window.__calls = []; }); await S(page).locator('.sft [data-act="save"]').click(); await page.waitForTimeout(900);
  ok('unticking the last phone and saving switches the automation off (the PIN is back)', (await calls(page, /automation\.turn_off automation\.family_hub_approve_from_a_phone/)).length === 1, await calls(page, /automation/));
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&approve=nolist&sheet=settings&pane=people');
  ok('a phone named in YAML with nothing in Home Assistant: “Set it up”', await A(page).locator('[data-act="ap-sync"]').innerText() === 'Set it up');
  await page.evaluate(() => { window.__autoFail = true; }); await A(page).locator('[data-act="ap-sync"]').click(); await page.waitForTimeout(600);
  ok('Home Assistant refusing is said plainly', /would not set it up/.test(await toast(page)), await toast(page));
  await page.context().close(); }

// ---- batch 33 (R-029, R-036): a parent's answer stays until he has seen it ----
{ // an answered line as Home Assistant leaves it, written by hand (the preview's lists live in the page)
  const putAsk = (page, r) => page.evaluate((r) => document.querySelector('family-hub-card').hass.callService('todo', 'add_item', { item: `${r.who}: ${r.name}`, description: 'ask ' + JSON.stringify(r) }, { entity_id: 'todo.family_hub_asks' }), r);
  const putAnswer = (page, rec, verdict) => page.evaluate(async ([r, v]) => { const h = document.querySelector('family-hub-card').hass, L = 'todo.family_hub_asks';
    await h.callService('todo', 'add_item', { item: `${r.who}: ${r.name}`, description: 'ask ' + JSON.stringify(r) }, { entity_id: L });
    const it = (await h.callWS({ type: 'todo/item/list', entity_id: L })).items.find((x) => (x.description ?? '').includes(`"id":"${r.id}"`));
    await h.callService('todo', 'update_item', { item: it.uid, status: 'completed', description: `${v} ` + JSON.stringify(r) }, { entity_id: L }); }, [rec, verdict]);
  // what Home Assistant would pass on to a second screen: this line's text as the first screen left it
  const lineOf = (page, id) => page.evaluate(async (id) => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_asks' })).items.find((x) => (x.description ?? '').includes(`"id":"${id}"`)) ?? null, id);
  const setLine = (page, id, description) => page.evaluate(async ([id, d]) => { const h = document.querySelector('family-hub-card').hass, it = (await h.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_asks' })).items.find((x) => (x.description ?? '').includes(`"id":"${id}"`)); if (it) await h.callService('todo', 'update_item', { item: it.uid, description: d }, { entity_id: 'todo.family_hub_asks' }); }, [id, description]);
  const rec = (id, kid, who, name, k = 'reward', cost = 100, extra = {}) => ({ v: 1, id, k, kid, who, name, cost, t: 1, ...extra });
  const card = (page) => K(page).locator('[data-answered]');
  const fold = async (page) => (await K(page).locator('[data-answerline]').innerText({ timeout: 800 }).catch(() => '')).trim();
  const allText = (page) => K(page).evaluate((k) => [...k.shadowRoot.children].map((e) => e.innerText ?? '').join('\n'));
  const shown = (page) => card(page).waitFor({ state: 'visible', timeout: 6000 }).then(() => page.waitForTimeout(300)).catch(() => {});
  const R0 = (page) => page.evaluate(async () => { const c = document.querySelector('family-hub-card'); await c.hass.callService('input_number', 'set_value', { value: 300 }, { entity_id: 'input_number.riley_points' }); });
  const yesSaid = (page, text) => page.evaluate((t) => (window.__fhSaid ?? []).filter((x) => x.path !== 'repeat' && x.text === t).length, text);
  const fold1 = (x) => x.replace(/[’‘]/g, "'").replace(/ /g, ' ');

  // 1 and 2: it stays until his own press, then folds to a quiet line
  { const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'); await R0(page);
    await dockTo(page, /(Planner|Morning|Home)$/); await putAnswer(page, rec('ayes001', 'riley', 'Riley', 'Pick the family movie'), 'ok'); await page.waitForTimeout(400);
    await dockTo(page, /Riley$/); await shown(page);
    const first = await words(page);
    await dockTo(page, /(Planner|Morning|Home)$/); await page.clock.runFor(60_000); await page.mouse.click(5, 1075); await page.waitForTimeout(300); await dockTo(page, /Riley$/); await shown(page);
    const l = await list(page, ASKS);
    ok('33 (R-029): answered, his page opened, left, and opened again 60 s later: the answer is still on his page and the asks list still holds its line',
      first === 'A parent said yes: Pick the family movie.' && await words(page) === 'A parent said yes: Pick the family movie.' && l.length === 1 && /^ok \{/.test(l[0].description), { first, now: await words(page), l });
    await gotIt(page); const here = { card: await card(page).count(), fold: await fold(page) };
    await revisit(page); const back = { card: await card(page).count(), fold: await fold(page) };
    ok('33 (R-029): after a press on its own button the card does not come back and the quiet line shows, on this screen',
      here.card === 0 && back.card === 0 && here.fold === 'A parent said yes: Pick the family movie.' && back.fold === here.fold, { here, back });
    await page.context().close(); }

  // 3: a second screen, open on his page while he presses Got it on the first
  { const A = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'), B = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0');
    const r = rec('atwo001', 'riley', 'Riley', 'Pick the family movie');
    for (const p of [A, B]) { await dockTo(p, /(Planner|Morning|Home)$/); await putAnswer(p, r, 'ok'); await dockTo(p, /Riley$/); await shown(p); }
    const before = await card(B).count();
    await gotIt(A); const line = await lineOf(A, 'atwo001');
    await setLine(B, 'atwo001', line?.description ?? ''); // (Home Assistant passes the line's new text to every screen)
    await card(B).waitFor({ state: 'detached', timeout: 4000 }).catch(() => {}); await B.waitForTimeout(300);
    const live = { card: await card(B).count(), fold: await fold(B) };
    await dockTo(B, /(Planner|Morning|Home)$/); await B.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await dockTo(B, /Riley$/); await B.waitForTimeout(600);
    const fresh = { card: await card(B).count(), fold: await fold(B) };
    ok('33 (R-029): a second screen showing the card while he presses Got it on the first drops it at once and shows the quiet line; with its storage cleared, still no card',
      before === 1 && /"seen":\d+/.test(line?.description ?? '') && live.card === 0 && live.fold === 'A parent said yes: Pick the family movie.' && fresh.card === 0 && fresh.fold === live.fold, { before, line: line?.description, live, fresh });
    await A.context().close(); await B.context().close(); }

  // 4: an answer that arrives on a panel left untouched for 75 seconds is seen, with no touch at all
  { const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'); await page.clock.runFor(75_000); await page.waitForTimeout(300);
    await putAnswer(page, rec('alate01', 'riley', 'Riley', 'Pick the family movie'), 'ok'); await page.waitForTimeout(800);
    const onKid = await K(page).count() > 0;
    await page.clock.runFor(2000); await card(page).waitFor({ state: 'attached', timeout: 6000 }).catch(() => {}); await page.waitForTimeout(1500); // (its entrance runs on the page's real time: 400 ms)
    const v = await card(page).locator('.notecard').evaluate((el) => { const r = el.getBoundingClientRect(); return { op: Number(getComputedStyle(el).opacity), w: r.width, h: r.height, paused: el.getAnimations().some((a) => a.playState === 'paused' && (a.currentTime ?? 0) < 50) }; }).catch(() => null);
    ok('33 (R-029, batch 30b’s rule): an answer that arrives on his page left untouched for 75 s is visible, not frozen at its start (no touch in between)', onKid && !!v && v.op > 0.95 && v.w > 100 && v.h > 50 && !v.paused, { onKid, v });
    await page.context().close(); }

  // 5 and 6: the youngest's own card: its buttons in his reach; spoken once on this screen (a revisit, a reload), and again on his read-again button
  { const page = await open('look=glass&page=kid&kid=2&approve=1&shuffle=0'); const r = rec('ayoung1', 'max', 'Max', 'Pick a story', 'reward', 20);
    await dockTo(page, /(Planner|Morning|Home)$/); await putAnswer(page, r, 'ok'); await page.waitForTimeout(400);
    await dockTo(page, /Max$/); await shown(page);
    const b = await card(page).locator('button').evaluateAll((l) => l.map((x) => { const r = x.getBoundingClientRect(); return { act: x.dataset.act, w: Math.round(r.width), h: Math.round(r.height), cy: Math.round(r.top + r.height / 2) }; }));
    ok('33 (R-029): on the youngest’s page at 1920 × 1080 the card’s buttons (read again, Later, Got it) are at least 72 px, their centres below the reach line (y 540)',
      b.length === 3 && b.every((x) => x.w >= 72 && x.h >= 72 && x.cy > 540) && ['answer-read', 'answer-later', 'answer-ok'].every((a) => b.some((x) => x.act === a)), b);
    const said1 = await yesSaid(page, 'Yes! Pick a story!');
    await revisit(page, /Max$/); await shown(page); await page.waitForTimeout(400);
    const said2 = await yesSaid(page, 'Yes! Pick a story!');
    await card(page).locator('[data-act="answer-read"]').click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(400);
    const again = await yesSaid(page, 'A parent said yes: Pick a story.');
    // a reload: the preview's lists start afresh, so the same answer is put back; this screen has told it already
    await page.reload(); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700);
    await dockTo(page, /(Planner|Morning|Home)$/); await putAnswer(page, r, 'ok'); await dockTo(page, /Max$/); await shown(page); await page.waitForTimeout(400);
    const said3 = { yes: await yesSaid(page, 'Yes! Pick a story!'), card: await card(page).count() };
    ok('33 (R-029): “Yes! <reward>!” is spoken once on this screen (not on his next visit, nor after a reload); his read-again button reads the card', said1 === 1 && said2 === 1 && again >= 1 && said3.card === 1 && said3.yes === 0, { said1, said2, again, said3 });
    await page.context().close(); }

  // 7: a parent's own screen never uses it up; the same answer on the same page once the screen is not marked a parent's own
  { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); await ctx.addInitScript(() => { if (!sessionStorage.getItem('fh-test-not-own')) localStorage.setItem('fh-parent-device', '1'); });
    const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(String(e)));
    await page.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') }); await page.goto('http://localhost:' + PORT + '/?look=glass&page=kid&kid=0&approve=1&shuffle=0'); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700);
    await putAnswer(page, rec('aown001', 'riley', 'Riley', 'Pick the family movie'), 'ok'); await page.waitForTimeout(800); await revisit(page);
    const own = { card: await card(page).count(), l: await list(page, ASKS), seen: await K(page).evaluate((k) => (k._answers ?? []).map((a) => a.ask.id)) };
    await page.evaluate(() => { localStorage.removeItem('fh-parent-device'); }); await revisit(page); await shown(page);
    const notOwn = await words(page);
    ok('33 (R-029): on a screen marked a parent’s own the answer is read (his page holds it) but no card opens and the line is not used up; unmarked, the same page opens it',
      own.card === 0 && own.seen.includes('aown001') && own.l.length === 1 && !('seen' in JSON.parse((own.l[0]?.description ?? 'ok {}').slice(3))) && notOwn === 'A parent said yes: Pick the family movie.', { own, notOwn });
    await ctx.close(); }

  // 8 to 10: "Not yet"
  { const page = await open('look=glass&page=kid&kid=0&approve=1&jobsfrom=10&shuffle=0'); const job = K(page).locator('.job.row').filter({ hasText: 'Set the table' });
    await page.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); window.__snd = []; k._sound = (s) => window.__snd.push(s); });
    await job.locator('.hit').click(); await page.waitForTimeout(600);
    const fx0 = await K(page).evaluate((k) => ({ c: k._confetti, j: k._jump })); await page.evaluate(() => { window.__snd = []; });
    await answer(page, 'no'); await told(page, /^Not yet/); const w = await words(page);
    const fx1 = { ...(await K(page).evaluate((k) => ({ c: k._confetti, j: k._jump }))), snd: await page.evaluate(() => window.__snd.slice()) };
    await gotIt(page); await page.waitForTimeout(200);
    const rowLine = fold1(await job.locator('[data-notyet]').innerText({ timeout: 1000 }).catch(() => ''));
    ok('33 (R-029): “Not yet” to a job: its card says “Not yet for Set the table. Have another go, then tick it again.”, with no sound and no burst; after Got it the job’s row keeps the words',
      w === 'Not yet for Set the table. Have another go, then tick it again.' && fx1.c === fx0.c && fx1.j === fx0.j && fx1.snd.length === 0 && rowLine === 'Not yet for Set the table. Have another go, then tick it again.', { w, fx0, fx1, rowLine });
    await job.locator('.hit').click(); await page.waitForTimeout(700);
    const open2 = (await list(page, ASKS)).filter((x) => x.status === 'needs_action'), l2 = await list(page, ASKS);
    ok('33 (R-029) guard: …and it can be asked again the same day: one new ask, a second notice, and the old “Not yet” is gone from the row and the list',
      open2.length === 1 && (await calls(page, /^notify\.mobile_app_alex.*says a job is done/)).length === 2 && await job.locator('[data-notyet]').count() === 0 && !l2.some((x) => /^no /.test(x.description ?? '')), { open2, l2 });
    await page.context().close(); }
  { const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'); await R0(page); await page.waitForTimeout(300); const big = row(page, 'Pick the family movie');
    await page.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); window.__snd = []; k._sound = (s) => window.__snd.push(s); });
    await big.click(); await page.waitForTimeout(200); await K(page).locator('[data-act="ask-send"]').click(); await page.waitForTimeout(500);
    const fx0 = await K(page).evaluate((k) => ({ c: k._confetti, j: k._jump })); await page.evaluate(() => { window.__snd = []; });
    await answer(page, 'no'); await told(page, /^Not yet/);
    const fx1 = { ...(await K(page).evaluate((k) => ({ c: k._confetti, j: k._jump }))), snd: await page.evaluate(() => window.__snd.slice()) };
    await gotIt(page); await page.waitForTimeout(300);
    const t = fold1(await allText(page)), n = (t.match(/not yet/gi) ?? []).length, inRow = fold1(await big.innerText().catch(() => ''));
    ok('33 (R-029): “Not yet” to a reward: no sound, no burst; after Got it the page holds “not yet” in the reward’s row only (“A parent said not yet. Your points are safe.”), and no quiet line',
      fx1.c === fx0.c && fx1.j === fx0.j && fx1.snd.length === 0 && n === 1 && inRow.includes('A parent said not yet. Your points are safe.') && await K(page).locator('[data-answerline]').count() === 0 && await card(page).count() === 0, { fx0, fx1, n, inRow });
    await big.click(); await page.waitForTimeout(200); await K(page).locator('[data-act="ask-send"]').click(); await page.waitForTimeout(700);
    const t2 = await allText(page), l = await list(page, ASKS);
    ok('33 (R-029) guard: after he asks again, “not yet” is nowhere (the page or the list), and no page text says “tomorrow”',
      !/not yet/i.test(t2) && !/tomorrow/i.test(t2) && !l.some((x) => /^no /.test(x.description ?? '')) && l.filter((x) => x.status === 'needs_action').length === 1, { t2: t2.match(/.{0,30}(not yet|tomorrow).{0,30}/gi), l });
    await page.context().close(); }
  // a parent's PIN at the wall buys it after all: the "Not yet" goes
  { const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'); await R0(page); await page.waitForTimeout(300); const big = row(page, 'Pick the family movie');
    await big.click(); await page.waitForTimeout(200); await K(page).locator('[data-act="ask-send"]').click(); await page.waitForTimeout(500);
    await answer(page, 'no'); await told(page, /^Not yet/); await gotIt(page);
    const had = await big.locator('[data-notyet]').count();
    await big.click(); await page.waitForTimeout(200); await K(page).locator('[data-act="ask-here"]').click(); await page.waitForTimeout(300); await pin(page); await page.waitForTimeout(700);
    const l = await list(page, ASKS);
    ok('33 (R-029): after “Not yet”, a parent’s PIN buys it at the wall: the row no longer says “not yet” and the line is gone from the list',
      had === 1 && await state(page, PTS) === '200' && await big.locator('[data-notyet]').count() === 0 && !l.some((x) => /^no /.test(x.description ?? '')), { had, pts: await state(page, PTS), l });
    await page.context().close(); }
  // a job asked again elsewhere (the morning board writes the same line): the "Not yet" here is over
  { const page = await open('look=glass&page=kid&kid=0&approve=1&jobsfrom=10&shuffle=0'); const job = K(page).locator('.job.row').filter({ hasText: 'Set the table' });
    await job.locator('.hit').click(); await page.waitForTimeout(600); await answer(page, 'no'); await told(page, /^Not yet/); await gotIt(page);
    const had = await job.locator('[data-notyet]').count(), uid = await job.getAttribute('data-uid');
    await putAsk(page, rec('amorn01', 'riley', 'Riley', 'Set the table', 'job', 10, { t: Date.now() + 60_000, list: 'todo.riley_chores', uid })); await page.waitForTimeout(800);
    const l = await list(page, ASKS);
    ok('33 (R-029): a later ask of the same job from another place (the morning board) ends its “Not yet”: the row says Asked, not “not yet”, and the old line is removed',
      had === 1 && await job.locator('[data-notyet]').count() === 0 && await job.locator('[data-asked]').count() === 1 && !l.some((x) => /^no /.test(x.description ?? '')), { had, l });
    await page.context().close(); }

  // the morning window, a note and an answer in one visit, a Got it that did not save, an answer given at this screen's bell
  { const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'); await page.clock.setSystemTime(new Date('2026-11-10T07:10:00+08:00')); await page.clock.runFor(1000);
    await dockTo(page, /(Planner|Morning|Home)$/); await putAnswer(page, rec('amorn02', 'riley', 'Riley', 'Pick the family movie'), 'ok'); await dockTo(page, /Riley$/); await page.waitForTimeout(800);
    const morning = await K(page).evaluate((k) => k.morning);
    ok('33 (R-029): in the school morning’s window no card opens: a yes waits as the quiet line', morning === true && await card(page).count() === 0 && await fold(page) === 'A parent said yes: Pick the family movie.', { morning, card: await card(page).count(), fold: await fold(page) });
    await page.context().close(); }
  { const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'); await dockTo(page, /(Planner|Morning|Home)$/);
    await page.evaluate(() => document.querySelector('family-hub-card').hass.callService('todo', 'add_item', { item: 'Riley: a note from a parent', description: 'note ' + JSON.stringify({ v: 1, id: 'nboth01', kid: 'riley', who: 'Riley', text: 'I noticed you helped.', t: 1 }) }, { entity_id: 'todo.family_hub_asks' }));
    await putAnswer(page, rec('aboth01', 'riley', 'Riley', 'Pick the family movie'), 'ok'); await dockTo(page, /Riley$/); await page.waitForTimeout(900);
    const first = { note: await K(page).locator('[data-noticed]').count(), ans: await card(page).count() };
    await K(page).locator('[data-act="note-thanks"]').click().catch(() => {}); await page.waitForTimeout(500);
    const after = await card(page).count(); await revisit(page); await shown(page);
    ok('33 (R-029): a note and an answer waiting: the note’s card first, no answer card on that visit (one card a visit), the answer on the next', first.note === 1 && first.ans === 0 && after === 0 && await words(page) === 'A parent said yes: Pick the family movie.', { first, after, next: await words(page) });
    await page.context().close(); }
  { const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'); await dockTo(page, /(Planner|Morning|Home)$/); await putAnswer(page, rec('afail01', 'riley', 'Riley', 'Pick the family movie'), 'ok'); await dockTo(page, /Riley$/); await shown(page);
    await page.evaluate(() => { window.__todoUpdateFail = 'todo.family_hub_asks'; }); await gotIt(page); await page.waitForTimeout(400);
    const m = fold1(await msg(page)), l = await list(page, ASKS);
    await page.evaluate(() => { window.__todoUpdateFail = ''; }); await K(page).locator('.toast').click().catch(() => {}); await page.waitForTimeout(500); await revisit(page); await shown(page);
    ok('33 (R-029): a Got it that Home Assistant did not save says so (“That didn\'t save. Try again.”), and the card is back on his next visit', m === "That didn't save. Try again." && l.length === 1 && !('seen' in JSON.parse((l[0]?.description ?? 'ok {}').slice(3))) && await card(page).count() === 1, { m, l: l[0]?.description });
    await page.context().close(); }
  { const page = await open('look=glass&page=planner&approve=1&shuffle=0&home=30'); const C = page.locator('family-hub-card'), bell = C.locator('header [data-act="bell"]');
    await putAsk(page, rec('abell33', 'riley', 'Riley', 'Pick the family movie')); await bell.waitFor({ timeout: 5000 }).catch(() => {});
    await bell.click(); await page.waitForTimeout(300); for (const d of '1234') await C.locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(600);
    await C.locator('[data-act="wait-ok"]').click(); await page.waitForTimeout(900);
    await dockTo(page, /Riley$/); await page.waitForTimeout(800); const there = { card: await card(page).count(), line: (await list(page, ASKS))[0]?.description?.slice(0, 3) ?? '' };
    await dockTo(page, /(Planner|Morning|Home)$/); await page.clock.runFor(31_000); await page.waitForTimeout(500); await dockTo(page, /Riley$/); await shown(page);
    ok('33 (R-029, batch 16’s rule): an answer given at this screen’s bell does not open on his page while that parent may still be here; once the screen has gone home it does', there.card === 0 && there.line === 'ok ' && await words(page) === 'A parent said yes: Pick the family movie.', { there, later: await words(page) });
    await page.context().close(); }

  // R-036: what is his and owed, and what waits for an answer
  { const page = await open('look=glass&page=kid&kid=0&approve=1&shuffle=0'); await R0(page); await page.waitForTimeout(300);
    await row(page, 'Extra screen time').click(); await page.waitForTimeout(200); await K(page).locator('.rw.ask [data-act="spend-yes"]').click(); await page.waitForTimeout(900);
    const spent = fold1(await msg(page)), uline = fold1(await K(page).locator('.rwhead .undoline .undo1').first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim(), ptsl = fold1(await K(page).locator('.tabcard .ptsline').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
    await page.evaluate(() => document.querySelector('family-hub-card').hass.callService('todo', 'add_item', { item: 'Riley: Warhammer paint pot', description: '10/11/2026 · 200 pts · needs a parent OK' }, { entity_id: 'todo.rewards_owed' }));
    await row(page, 'Pick the family movie').click(); await page.waitForTimeout(200); await K(page).locator('[data-act="ask-send"]').click(); await page.waitForTimeout(700);
    await K(page).evaluate((k) => k._loadOwed()); await page.waitForTimeout(400);
    const lines = await K(page).locator('.owedline').evaluateAll((l) => l.map((x) => x.innerText.trim()));
    ok('33 (R-036): with one owed and one asked reward exactly one line says “Waiting for a parent” (the ask) and the owed one reads “Yours. A parent will sort it out: …” with the gift',
      lines.filter((x) => /Waiting for a parent/.test(x)).length === 1 && lines.some((x) => /Waiting for a parent: Pick the family movie/.test(x)) && lines.some((x) => /^🎁\s*Yours\. A parent will sort it out: .*Warhammer paint pot/.test(x)) && !lines.some((x) => /⏳.*Yours|Yours.*⏳/.test(x)), lines);
    // (batch 34, R-030) a spend that needed no parent says it in its line under his points, with its Undo, in place of the toast
    ok('33 (R-036; batch 34): after a spend that needed no parent, the line under his points says “Extra screen time is yours · Undo” and the points line “250 points to spend”; no toast says “… is yours. 250 points left.”',
      /^Extra screen time is yours ?· ?Undo$/.test(uline) && ptsl === '250 points to spend' && !/is yours\./.test(spent), { uline, ptsl, spent });
    await page.context().close(); }
  { const page = await open('look=glass&page=kid&kid=2&shuffle=0'); await page.evaluate(async () => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid'); await c.hass.callService('input_number', 'set_value', { value: 120 }, { entity_id: k._e.points }); }); await page.waitForTimeout(400);
    await K(page).locator('.tab[data-tab="rewards"]').click().catch(() => {}); await page.waitForTimeout(300);
    // (his rewards are the card's defaults, which a parent signs off at the wall with the PIN)
    const name = 'Choose Friday dinner', cost = 80;
    await K(page).locator('button.rw').filter({ hasText: name }).click(); await page.waitForTimeout(300);
    if (await K(page).locator('.rw.ask [data-act="spend-yes"]').count()) { await K(page).locator('.rw.ask [data-act="spend-yes"]').click(); await page.waitForTimeout(400); }
    if (await K(page).locator('fh-pin').count()) await pin(page);
    await page.waitForTimeout(900);
    const m = fold1(await msg(page));
    ok('33 (R-036): on the youngest’s page (120 points, 10 a star) a spend of 80 says “Choose Friday dinner is yours. 4 stars left.”', m === 'Choose Friday dinner is yours. 4 stars left.', { m, name, cost });
    // (batch 33's review) on his page the owed line is a picture with its words, and a tap says them
    const owed = K(page).locator('[data-owed]'); await K(page).evaluate((k) => k._loadOwed()); await page.waitForTimeout(400);
    const before = await yesSaid(page, 'Yours. A parent will sort it out: Choose Friday dinner.');
    await owed.click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(400);
    ok('33 (R-036, batch 41’s rule): on the youngest’s page the owed line is a button, a picture with its words, and a tap says “Yours. A parent will sort it out: Choose Friday dinner.”',
      await owed.evaluate((x) => x.tagName === 'BUTTON' && !!x.querySelector('.pwi')).catch(() => false) && await yesSaid(page, 'Yours. A parent will sort it out: Choose Friday dinner.') === before + 1, before);
    await page.context().close(); }
}
// ---- end batch 33 ----

// ---- batch 36 (R-028, N7): Approve from a phone uses the house's one-act scripts, and its notice says what they answered ----
{ const on = { 'input_number.riley_points': st('300'), 'input_number.maxs_stars': st('40'), 'script.fh_spend': st('off'), 'script.fh_tick': st('off') };
  const mark = (desc) => ({ ...sc('x', 'FH_OK_ajob111', [jline('ajob111')]), responses: { asks: { [ASKS]: { items: [jline('ajob111')] } }, jobs: { 'todo.riley_chores': { items: [{ uid: 'c-9', summary: 'Mow the lawn', status: 'needs_action', description: desc }] } } } });
  const S36 = [
    { ...sc('spend-ok', 'FH_OK_aabc123', [line('aabc123')], on), responses: { asks: { [ASKS]: { items: [line('aabc123')] } }, said: { ok: true, reason: 'done' } } },
    { ...sc('spend-short', 'FH_OK_aabc123', [line('aabc123')], on), responses: { asks: { [ASKS]: { items: [line('aabc123')] } }, said: { ok: false, reason: 'short' } } },
    { ...sc('spend-none', 'FH_OK_aabc123', [line('aabc123')], on), responses: { asks: { [ASKS]: { items: [line('aabc123')] } } } },
    { ...sc('spend-off', 'FH_OK_aabc123', [line('aabc123')], { ...on, 'script.fh_spend': st('unavailable') }), responses: { asks: { [ASKS]: { items: [line('aabc123')] } } } },
    { ...mark('10 @paid:2026-11-09'), name: 'job-mark' },
    { ...mark('10 @paid:2026-11-09'), name: 'job-tick', states: on, responses: { ...mark('').responses, jobs: mark('10 @paid:2026-11-09').responses.jobs, said: { ok: true, reason: 'done' } } },
    // (the review) the script could not pay the job; a child whose points are another helper; the script answering "missing"
    { ...mark('+20 @job'), name: 'job-notpaid', states: on, responses: { ...mark('+20 @job').responses, said: { ok: false, reason: 'not paid' } } },
    { ...sc('own-helper', 'FH_OK_aabc123', [{ ...line('aabc123', { kid: 'max', who: 'Max', cost: 30 }), summary: 'Max: Pick which park' }], on), responses: { asks: { [ASKS]: { items: [{ ...line('aabc123', { kid: 'max', who: 'Max', cost: 30 }), summary: 'Max: Pick which park' }] } }, said: { ok: false, reason: 'missing' } } },
    { ...sc('spend-missing', 'FH_OK_aabc123', [line('aabc123')], on), responses: { asks: { [ASKS]: { items: [line('aabc123')] } }, said: { ok: false, reason: 'missing' } } }
  ];
  const py36 = spawnSync('python3', [path.join(ROOT, 'scripts/tests/digest_render.py')], { input: JSON.stringify({ automation: AU, scenarios: S36 }), encoding: 'utf8' });
  let R = {}; try { R = Object.fromEntries(JSON.parse(py36.stdout).map((r) => [r.name, r])); } catch { /* reported below */ }
  const to = (n, a) => (R[n]?.sent ?? []).filter((x) => x.to === a), asked = (n, a) => (R[n]?.asked ?? []).filter((x) => x.action === a);
  const marked = (n) => to(n, 'todo.update_item').filter((u) => u.target.entity_id === ASKS);
  const sp = asked('spend-ok', 'script.fh_spend')[0]?.data ?? {}, ph = (n) => to(n, 'notify.mobile_app_alex')[0] ?? {};
  ok('36 (R-028): with the house’s script.fh_spend, Approve spends through it in one act (the line, the reward, the child, the cost and the ask’s own id; no two calls) and the phone hears “100 points were spent” only when it answered ok; answered “short”, the ask is marked short and the phone is told “Not enough points now … No points were spent.”; with no answer the ask stays open and the phone is asked again (“Not done yet”, Approve and Not yet) without a word of points spent',
    Object.values(R).length === S36.length && Object.values(R).every((r) => !r.error)
    && sp.item === 'Riley: Pick the family movie' && sp.kid === 'riley' && Number(sp.cost) === 100 && sp.id === 'aabc123' && sp.list === 'todo.rewards_owed' && to('spend-ok', 'script.fh_add_points').length === 0 && to('spend-ok', 'todo.add_item').length === 0
    && /^ok \{/.test(marked('spend-ok')[0]?.description ?? '') && ph('spend-ok').title === 'Approved' && /100 points were spent/.test(ph('spend-ok').message ?? '')
    && /^short \{/.test(marked('spend-short')[0]?.description ?? '') && ph('spend-short').title === 'Not enough points now' && !/were spent\./.test(ph('spend-short').message.replace('No points were spent.', '')) && to('spend-short', 'script.fh_add_points').length === 0
    && marked('spend-none').length === 0 && ph('spend-none').title === 'Not done yet' && !/points were spent/.test(ph('spend-none').message ?? '') && (ph('spend-none').data?.actions ?? []).map((a) => a.action).join() === 'FH_OK_aabc123,FH_NO_aabc123',
    { err: py36.stderr?.slice(-300), errors: Object.values(R).filter((r) => r.error).map((r) => r.error), sp, ok: ph('spend-ok'), short: ph('spend-short'), none: ph('spend-none'), m: [marked('spend-ok'), marked('spend-short'), marked('spend-none')].map((x) => x.length) });
  const off = R['spend-off']?.sent ?? [], li = off.findIndex((x) => x.to === 'todo.add_item'), pi = off.findIndex((x) => x.to === 'script.fh_add_points');
  ok('36 (N7): without a usable script (unavailable after a bad paste), Approve writes the line first, its description the date first as D/M/YYYY (“10/11/2026 · 100 pts · approved from a phone · aabc123”), then takes the points',
    li >= 0 && pi > li && off[li].description === '10/11/2026 · 100 pts · approved from a phone · aabc123' && off[pi].points === -100 && asked('spend-off', 'script.fh_spend').length === 0, off.map((x) => `${x.to} ${x.description ?? x.points ?? ''}`));
  const jm = to('job-mark', 'script.fh_add_points')[0], jt = asked('job-tick', 'script.fh_tick')[0]?.data ?? {};
  ok('36 (batch 35’s leftover): a job whose line is a bare “10” with a paid mark (“10 @paid:…”) is approved for 10 points, not 0; with script.fh_tick the job is ticked and paid through it in one act (no two calls)',
    jm?.points === 10 && jt.item === 'c-9' && jt.list === 'todo.riley_chores' && jt.done === true && Number(jt.points) === 10 && to('job-tick', 'script.fh_add_points').length === 0 && to('job-tick', 'todo.update_item').every((u) => u.target.entity_id === ASKS) && ph('job-tick').title === 'Approved',
    { jm, jt, sent: R['job-tick']?.sent?.map((x) => x.to) });
  const np = to('job-notpaid', 'todo.update_item'), own = R['own-helper']?.sent ?? [];
  ok('36 (the break-it review): a job the script could not pay is put back (unticked) and its ask stays open, the phone asked again (“the job stays unticked”); a child whose points are another helper is approved by the two steps, never the script; a script answering “missing” is not told as “Not enough points now”',
    np.some((u) => u.target.entity_id === 'todo.riley_chores' && u.item === 'c-9' && u.status === 'needs_action') && marked('job-notpaid').length === 0 && /the job stays unticked/.test(ph('job-notpaid').message ?? '') && ph('job-notpaid').title === 'Not done yet'
    && asked('own-helper', 'script.fh_spend').length === 0 && own.some((x) => x.to === 'script.fh_add_points' && x.kid === 'max' && x.points === -30) && /^ok \{/.test(marked('own-helper')[0]?.description ?? '')
    && ph('spend-missing').title === 'Not done yet' && marked('spend-missing').length === 0,
    { np, own: own.map((x) => x.to), miss: ph('spend-missing'), m: marked('own-helper').map((x) => x.description?.slice(0, 20)) });
}
// ---- end batch 36 ----

// ---- batch 73 (the owner's ask of 18 Dec): the youngest's jobs are on his page, and every one waits for a parent ----
{ const MAXQ = 'look=glass&page=kid&kid=2&plan=1&terms=1&shuffle=0';
  const now = (page) => K(page).locator('button.pic.now');
  const nowName = async (page) => (await now(page).getAttribute('data-uid').catch(() => '')) ?? '';
  const named = async (page, uid) => page.evaluate((u) => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.find((c) => c.uid === u)?.summary ?? '', uid);
  const tap = async (page) => { await now(page).click(); await page.waitForTimeout(1900); }; // (the next card is deaf for the quiet after an ask)
  const MPTS = 'input_number.max_points';
  try {
    // 1. picture mode: his family jobs of this part of the day are Now and Next (main shows his routine only: "Nothing right now")
    { const page = await open(MAXQ); const first = await named(page, await nowName(page));
      ok('73: the youngest’s page at 4:20 pm offers his family jobs (Now “Toys in the tubs”), not “Nothing right now”', first === 'Toys in the tubs', first);
      // without his setting, a 10-point job ticks at once (approvals off): the job is his to tick
      await page.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); const c = k._chores.find((x) => x.summary === 'Toys in the tubs'); k._asked = [...k._asked, { v: 1, id: 'aaaaaaa', k: 'job', kid: 'max', who: 'Max', name: c.summary, cost: 20, t: Date.now(), uid: c.uid }]; k.requestUpdate(); });
      await page.waitForTimeout(400);
      const moved = await named(page, await nowName(page));
      ok('73: a job already asked about goes to the end, so Now moves on (“Help set the table”)', moved === 'Help set the table', moved);
      await page.close(); }
    // 2. "Every job" with approvals: his 10-point job asks a parent, ticks nothing, pays nothing
    { const page = await open(MAXQ + '&approve=1&signoff=jobs'); const before = Number(await state(page, MPTS));
      await tap(page); // Toys in the tubs (big anyway): asked
      const marks = await K(page).locator('.strip [data-strip][data-asked]').count();
      const second = await named(page, await nowName(page)); await tap(page); // Help set the table: 10 points, under 15
      const items = (await list(page, ASKS)).filter((i) => i.status === 'needs_action'), recs = items.map((i) => JSON.parse(i.description.slice(4)));
      const tbl = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.find((c) => c.summary === 'Help set the table')?.status);
      ok('73: with “Every job” a 10-point job asks a parent: two asks (k job, his list), nothing ticked, no points',
        second === 'Help set the table' && recs.length === 2 && recs.every((r) => r.k === 'job' && r.kid === 'max' && r.list === 'todo.max_chores') && recs.some((r) => r.name === 'Help set the table' && r.cost === 10) && tbl === 'needs_action' && Number(await state(page, MPTS)) === before && (await calls(page, /fh_add_points/)).length === 0, { second, recs, tbl });
      // both asked: his part is done from his side; the strip marks them, the Studio is not held for them, and his whole list (one at a time off) still shows them
      const look = (await K(page).locator('[data-act="studio"], .studio, button').filter({ hasText: /jobs? to go/ }).count()), undo = await K(page).locator('[data-act="undo-hold"]').count();
      await K(page).evaluate((k) => { k.oneAtATime = false; }); await page.waitForTimeout(400);
      const pics = await K(page).evaluate((k) => [...k.shadowRoot.querySelectorAll('.pics [data-uid]')].map((b) => k._chores.find((c) => c.uid === b.getAttribute('data-uid'))?.summary));
      ok('73 (review): an asked job is marked ⏳ in his strip; with both asked the Studio does not wait on them, no Undo arrow (nothing was ticked), and his whole list still shows his jobs', marks === 1 && look === 0 && undo === 0 && pics.includes('Help set the table') && pics.includes('Toys in the tubs'), { marks, look, undo, pics });
      await page.close(); }
    // a quick second tap after an ask lands on the card that came in under his finger: it is deaf for the quiet (no ask, no tick)
    { const page = await open(MAXQ + '&approve=1&signoff=jobs'); await now(page).click(); await page.waitForTimeout(150); await now(page).click(); await page.waitForTimeout(600);
      const recs = (await list(page, ASKS)).filter((i) => i.status === 'needs_action').length, tbl = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.find((c) => c.summary === 'Help set the table')?.status);
      ok('73 (review): a second tap 150 ms after an ask is dropped (one ask, the next job neither asked nor ticked)', recs === 1 && tbl === 'needs_action', { recs, tbl });
      await page.close(); }
    // 3. the same job without his setting ticks at once (a guard of today's rule: under 15 points nothing waits)
    { const page = await open(MAXQ + '&approve=1'); await tap(page); const n = await named(page, await nowName(page)); await tap(page);
      const tbl = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.find((c) => c.summary === 'Help set the table')?.status);
      ok('73: with “Big jobs” (nothing set) the same 10-point job ticks at once, only the 20-point one asks', n === 'Help set the table' && tbl === 'completed' && (await list(page, ASKS)).filter((i) => i.status === 'needs_action').length === 1, { n, tbl });
      await page.close(); }
    // 4. "Every job" with no phones set up: a parent's pad (his own), nothing ticked
    { const page = await open(MAXQ + '&signoff=jobs'); await tap(page);
      const pad = await K(page).locator('fh-pin').count(), toys = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.find((c) => c.summary === 'Toys in the tubs')?.status);
      await pin(page); await page.waitForTimeout(600);
      const after = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.find((c) => c.summary === 'Toys in the tubs')?.status);
      ok('73: with no phones set up, “Every job” opens a parent’s pad and ticks nothing until the PIN; the PIN ticks it', pad === 1 && toys === 'needs_action' && after === 'completed', { pad, toys, after });
      await page.close(); }
    // 5. "Jobs and routine": a routine step at wind-down asks too
    { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
      page.on('pageerror', (e) => errs.push(String(e))); await page.clock.install({ time: new Date('2026-11-10T18:50:00+08:00') });
      await page.goto('http://localhost:' + PORT + '/?' + MAXQ + '&approve=1&signoff=all'); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(900);
      const n = await named(page, await nowName(page)); await tap(page);
      const recs = (await list(page, ASKS)).filter((i) => i.status === 'needs_action').map((i) => JSON.parse(i.description.slice(4)));
      ok('73: with “Jobs and routine” a bedtime routine step (10 points) asks a parent too', !!n && recs.length === 1 && recs[0].name === n, { n, recs });
      await ctx.close(); }
    // 6. a parent's own screen is a parent's yes: it ticks at once
    { const page = await open(MAXQ + '&approve=1&signoff=jobs'); await page.evaluate(() => localStorage.setItem('fh-parent-device', '1')); await page.reload(); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(900);
      const n = await named(page, await nowName(page)); await tap(page);
      const st = await page.evaluate((nm) => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._chores.find((c) => c.summary === nm)?.status, n);
      ok('73: on a parent’s own screen the youngest’s job ticks at once (no ask)', st === 'completed' && (await list(page, ASKS)).filter((i) => i.status === 'needs_action').length === 0, { n, st });
      await page.close(); }
  } catch (e) { ok(`73: stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 120)}`, false); }
}
// ---- end batch 73 ----
// ---- batch 75 (R-064): "Talk to a parent", one name for a child's request ----
// Every reading child's own card has "Talk to a parent" (older mode's chat card is gone): it sends the chat request with no
// feeling picked first. Its picture (a speech bubble) is not the header's Ask (the helper), and wind-down's pill carries the same words and picture.
{ const step = async (name, fn) => { try { await fn(); } catch (e) { ok(`75: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  await step('sends', async () => { const out = {};
    for (const [kid, qs, id] of [[0, '&older=1', 'riley'], [1, '', 'charlie']]) { const page = await open(`look=glass&page=kid&kid=${kid}${qs}&approve=1&shuffle=0`);
      const b = K(page).locator('.hero [data-act="talk"]'), there = await b.count(), feel0 = await K(page).evaluate((k) => k._feel);
      if (there) { await b.click(); await page.waitForTimeout(700); }
      const items = await list(page, ASKS), rec = JSON.parse((items[0]?.description ?? 'ask {}').slice(4)), sent = await calls(page, /^notify\./);
      out[id] = { there, feel0, text: there ? (await b.innerText()).trim() : '', n: items.length, k: rec.k, kid: rec.kid, sum: items[0]?.summary, sent: sent.join(' ').slice(0, 160), msg: await msg(page) };
      await page.context().close(); }
    ok('75 (R-064): the eldest in older mode and the middle child each have “Talk to a parent” on his own card; a press with no face picked sends the chat request (one line on the asks list, one notice to the phone, no feeling named)',
      ['riley', 'charlie'].every((id) => { const o = out[id]; return o.there === 1 && o.feel0 === '' && /parent/.test(o.text) && o.n === 1 && o.k === 'chat' && o.kid === id && /would like a chat$/.test(o.sum ?? '') && /would like a chat/.test(o.sent) && !/is feeling/.test(o.sent); }), out); });
  await step('one name', async () => { const page = await open('look=glass&page=kid&kid=1&approve=1&shuffle=0');
    const day = await K(page).locator('.hero [data-act="talk"]').evaluate((b) => ({ t: b.textContent.replace(/\s+/g, ' ').trim(), svg: b.querySelectorAll('svg').length }));
    const ask = await page.locator('family-hub-card header [data-act="ask"]').evaluate((b) => ({ svg: b.querySelectorAll('svg').length, t: b.textContent.replace(/\s+/g, ' ').trim() }));
    await page.clock.setSystemTime(new Date('2026-11-10T19:10:00+08:00')); await page.clock.runFor(2500); await page.waitForTimeout(600);
    const wind = await K(page).locator('[data-act="wind-chat"]').evaluate((b) => b.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
    await page.context().close();
    const p2 = await open('look=glass&page=kid&kid=2&approve=1&shuffle=0'); await p2.clock.setSystemTime(new Date('2026-11-10T18:45:00+08:00')); await p2.clock.runFor(2500); await p2.waitForTimeout(600);
    const small = await K(p2).locator('[data-act="wind-chat"]').evaluate((b) => b.textContent.replace(/\s+/g, ' ').trim()).catch(() => ''); await p2.context().close();
    ok('75 (R-064): “Talk to a parent” is a speech bubble, not the header’s Ask (a drawing), and wind-down’s pill reads the same, words and picture, on a reading child’s page and the youngest’s',
      day.t === '💬Talk to a parent' && day.svg === 0 && ask.svg >= 1 && ask.t === 'Ask' && wind === day.t && /💬/.test(small) && /Talk to a parent/.test(small), { day, ask, wind, small }); });
}
// ---- end batch 75 ----

// ---- batch 49 (R-127): a child's ask goes to the phones only while the automation that answers them is there and switched on ----
{ try {
    const tryIt = async (qs) => { const page = await open(`look=glass&page=kid&kid=0&approve=1&shuffle=0${qs}`); await rich(page); await page.waitForTimeout(300);
      await row(page, 'Pick the family movie').click({ timeout: 3000 }); await page.waitForTimeout(300);
      const r = { pad: await K(page).locator('fh-pin').count(), ask: await K(page).locator('.rw.ask[data-ask]').count(), sent: (await calls(page, /^notify\./)).length }; await page.context().close(); return r; };
    const on = await tryIt(''), off = await tryIt('&approveauto=off'), none = await tryIt('&approveauto=none');
    ok('49 (R-127): with the approvals automation switched off, or not there, a big reward asks for the PIN at the wall and no ask is offered or sent (main: “Ask a parent?”, for an answer nothing could act on); with it on, the ask is offered as before',
      on.ask === 1 && on.pad === 0 && off.pad === 1 && off.ask === 0 && off.sent === 0 && none.pad === 1 && none.ask === 0 && none.sent === 0, { on, off, none });
  } catch (e) { ok(`49: the approvals automation off (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } }
// ---- end batch 49 ----

// ---- batch 78 (the owner's ask of 20 Dec): a parent says yes to what earns, per section or per item ----
{ const RQ = 'look=glass&page=kid&kid=0&shuffle=0&timer=0';
  // his sign_off is put on the card's own configuration (main's build refuses the object form through setConfig, so a fail-first run could
  // prove nothing; this way main's build runs each line and shows what it does)
  const soSet = (page, v) => page.evaluate(async (v) => { const c = document.querySelector('family-hub-card'); c._config.kids[0].sign_off = v; c.requestUpdate(); await c.updateComplete; const k = c.shadowRoot.querySelector('fh-kid'); if (k) { k.requestUpdate(); await k.updateComplete; } }, v);
  const desc = (page, name, d) => page.evaluate(async ([n, d]) => { const h = document.querySelector('family-hub-card').hass, it = (await h.callWS({ type: 'todo/item/list', entity_id: 'todo.riley_chores' })).items.find((i) => i.summary.startsWith(n)); await h.callService('todo', 'update_item', { item: it.uid, description: d }, { entity_id: 'todo.riley_chores' }); return it.uid; }, [name, d]);
  const add = (page, name, d) => page.evaluate(async ([n, d]) => { const h = document.querySelector('family-hub-card').hass; await h.callService('todo', 'add_item', { item: n, description: d }, { entity_id: 'todo.riley_chores' }); }, [name, d]);
  const statusOf = (page, name) => page.evaluate(async (n) => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.riley_chores' })).items.find((i) => i.summary.startsWith(n))?.status ?? '', name);
  const tickRow = async (page, name) => { await K(page).locator('.job.row', { hasText: name }).first().locator('.hit').click({ force: true, timeout: 3000 }); await page.waitForTimeout(900); };
  const asksOpen = async (page) => (await list(page, ASKS)).filter((i) => i.status === 'needs_action').map((i) => JSON.parse(i.description.slice(4)));
  const pays = async (page) => (await calls(page, /fh_add_points|fh_tick/)).length;
  const fresh = (page) => page.evaluate(() => { window.__calls = []; if (window.__fhSounds) window.__fhSounds.length = 0; });
  // one tick by hand: what it asked, whether it ticked, whether anything was paid
  const tryTick = async (qs, so, name, setup) => { const page = await open(`${RQ}${qs}`); try { if (so !== undefined) await soSet(page, so); if (setup) await setup(page); await page.waitForTimeout(700); await fresh(page); await tickRow(page, name);
      return { asked: (await asksOpen(page)).filter((a) => a.name.startsWith(name)).length, status: await statusOf(page, name), pays: await pays(page), pad: await K(page).locator('fh-pin').count() }; }
    finally { await page.context().close(); } };
  const CLAR = (p) => desc(p, 'Clarinet practice', '+10 @grow @after');
  const P = { routine: false, practice: true, jobs: false }, R = { routine: true, practice: false, jobs: false }, J = { routine: false, practice: false, jobs: true }, NONE = { routine: false, practice: false, jobs: false };
  // each line stands alone, so a fail-first run prints one FAIL a line
  const L = async (name, fn) => { try { const [cond, got] = await fn(); ok(name, cond, got); } catch (e) { ok(`${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); } };
  // 0. the one rule, case by case
  await L('78: the rule (waitWhy): an item’s @ask always waits and @noask never (a big job too); a section switch holds its items that pay something (points, a family job’s marble, a practice’s growth mark), not a routine step worth nothing; big jobs wait by points; the older words read as before', async () => {
    const r = await page0rule(); return [r.every((x) => x.got === x.want), r.filter((x) => x.got !== x.want)]; });
  async function page0rule() { const pg = await open('look=glass&page=planner'); try { return await pg.evaluate(() => { const w = customElements.get('family-hub-card').approve.waitWhy;
    const C = [[{ lane: 'job', pts: 10, ask: true }, 'big', 'item'], [{ lane: 'routine', pts: 0, ask: true }, undefined, 'item'], [{ lane: 'job', pts: 40, ask: false }, { jobs: true }, null],
      [{ lane: 'grow', pts: 10 }, { practice: true }, 'section'], [{ lane: 'grow', pts: 0 }, { practice: true }, 'section'], [{ lane: 'grow', pts: 40 }, 'big', null],
      [{ lane: 'routine', pts: 2 }, { routine: true }, 'section'], [{ lane: 'routine', pts: 0 }, { routine: true }, null], [{ lane: 'routine', pts: 20 }, 'big', 'big'],
      [{ lane: 'job', pts: 0 }, { jobs: true }, 'section'], [{ lane: 'job', pts: 5 }, 'jobs', 'section'], [{ lane: 'job', pts: 0 }, 'jobs', 'section'], [{ lane: 'routine', pts: 5 }, 'jobs', null],
      [{ lane: 'routine', pts: 5 }, 'all', 'section'], [{ lane: 'grow', pts: 10 }, 'all', null], [{ lane: 'job', pts: 15 }, 'big', 'big'], [{ lane: 'job', pts: 14 }, undefined, null]];
    return C.map(([c, so, want]) => ({ c, so, want, got: w(c, so, {}) })); }); } catch { return [{ got: 'stopped', want: 'ran' }]; } finally { await pg.context().close(); } }
  // 1. each section switch holds its own items that earn
  await L('78: with his Practice switch on, a practice worth points ticked by hand asks a parent (one ask, nothing ticked, nothing paid; main: practice never waits, so it ticks and pays); with nothing set it ticks and pays at once', async () => {
    const pr = await tryTick('&approve=1', P, 'Clarinet practice', CLAR), prOff = await tryTick('&approve=1', undefined, 'Clarinet practice', CLAR);
    return [pr.asked === 1 && pr.status === 'needs_action' && pr.pays === 0 && prOff.asked === 0 && prOff.status === 'completed' && prOff.pays === 1, { pr, prOff }]; });
  await L('78 (the review): a practice worth no points (it still adds a growth mark) asks with his Practice switch on (main: ticks and pays its mark)', async () => {
    const p0 = await tryTick('&approve=1', P, 'Clarinet practice'); return [p0.asked === 1 && p0.status === 'needs_action' && p0.pays === 0, p0]; });
  await L('78: with his Routines switch on, a routine step worth points asks a parent; a routine step worth nothing ticks at once (it pays nothing, so the switch leaves it alone)', async () => {
    const ro = await tryTick('&approve=1', R, 'Homework', (p) => desc(p, 'Homework', '+5 @routine @after')), ro0 = await tryTick('&approve=1', R, 'Feed the cat', (p) => add(p, 'Feed the cat', '@routine @after'));
    return [ro.asked === 1 && ro.status === 'needs_action' && ro.pays === 0 && ro0.asked === 0 && ro0.status === 'completed', { ro, ro0 }]; });
  await L('78: with his Family jobs switch on, a 10-point family job asks a parent, and so does a family job worth no points (its marble; the review) (main: the object form holds nothing)', async () => {
    const jb = await tryTick('&approve=1', J, 'Unpack the dishwasher'), j0 = await tryTick('&approve=1', J, 'Unpack the dishwasher', (p) => desc(p, 'Unpack the dishwasher', '@job'));
    return [jb.asked === 1 && jb.status === 'needs_action' && jb.pays === 0 && j0.asked === 1 && j0.status === 'needs_action' && j0.pays === 0, { jb, j0 }]; });
  // 2. the item's own choice wins
  await L('78: “Always” (@ask) holds a 10-point job with nothing set: one ask with phones set up; with none, a parent’s pad and nothing ticked (main: under 15 points it ticks at once)', async () => {
    const al = await tryTick('&approve=1', undefined, 'Unpack the dishwasher', (p) => desc(p, 'Unpack the dishwasher', '+10 @job @ask')), alPad = await tryTick('', undefined, 'Unpack the dishwasher', (p) => desc(p, 'Unpack the dishwasher', '+10 @job @ask'));
    return [al.asked === 1 && al.status === 'needs_action' && al.pays === 0 && alPad.pad === 1 && alPad.status === 'needs_action' && alPad.pays === 0, { al, alPad }]; });
  await L('78: “Never” (@noask) lets a 20-point job through, big as it is and with Family jobs on: ticked and paid at once, no ask (main: a big job always asks)', async () => {
    const nv = await tryTick('&approve=1', J, 'Unpack the dishwasher', (p) => desc(p, 'Unpack the dishwasher', '+20 @job @noask')); return [nv.asked === 0 && nv.status === 'completed' && nv.pays === 1, nv]; });
  // 3. the older words read as before (a guard: main reads them the same)
  await L('78 (a guard: the older words): “jobs” holds a family job (one worth no points too) and not a routine step; “all” holds a routine step worth points and not a practice', async () => {
    const oj = await tryTick('&approve=1', 'jobs', 'Set the table'), oj0 = await tryTick('&approve=1', 'jobs', 'Set the table', (p) => desc(p, 'Set the table', '@job @after')), ojR = await tryTick('&approve=1', 'jobs', 'Homework', (p) => desc(p, 'Homework', '+5 @routine @after'));
    const oa = await tryTick('&approve=1', 'all', 'Homework', (p) => desc(p, 'Homework', '+5 @routine @after')), oaP = await tryTick('&approve=1', 'all', 'Clarinet practice', CLAR);
    return [oj.asked === 1 && oj0.asked === 1 && ojR.asked === 0 && ojR.status === 'completed' && oa.asked === 1 && oaP.asked === 0 && oaP.status === 'completed', { oj, oj0, ojR, oa, oaP }]; });
  // 4. a practice timer's end with Practice on asks instead of paying, and pays nothing until the yes
  const seed = (p, uid, mins) => p.evaluate(([u, m]) => localStorage.setItem('fh-practice-riley', JSON.stringify({ uid: u, end: Date.now() + m * 60000, mins: m })), [uid, mins]);
  const ends = async (qs, so, { setup, run = '02:20', before } = {}) => { const page = await open(`look=glass&page=planner&shuffle=0&timer=0${qs}`); try { if (so !== undefined) await soSet(page, so); if (before) await before(page);
      const uid = await CLAR(page); if (setup) await setup(page); await page.waitForTimeout(500); await seed(page, uid, 2); await fresh(page);
      await page.clock.runFor(run); await page.waitForTimeout(600);
      return { asked: (await asksOpen(page)).filter((a) => a.uid === uid).length, status: await statusOf(page, 'Clarinet practice'), pays: await pays(page), dones: await page.evaluate(() => (window.__fhSounds ?? []).filter((l) => l.s === 'done').length), told: await page.evaluate(() => JSON.parse(localStorage.getItem('fh-practice-told-riley') ?? '{}').msg ?? ''), kept: await page.evaluate(() => localStorage.getItem('fh-practice-riley')), page }; }
    catch (e) { await page.context().close(); throw e; } };
  const close = (r) => r.page.context().close();
  await L('78: a practice timer that ends with his Practice switch on asks the phones instead of paying: one ask, the job unticked, nothing paid, the end’s sound, “Practice done – 2 minutes. Waiting for a parent to say yes.” kept for his page (main: ticked and paid at the end)', async () => {
    const t = await ends('&approve=1', P); await close(t); delete t.page;
    return [t.asked === 1 && t.status === 'needs_action' && t.pays === 0 && t.dones === 1 && t.told === 'Practice done – 2 minutes. Waiting for a parent to say yes.' && t.kept === 'null', t]; });
  await L('78 (the review): the end’s send refused by the list: tried again in 30 s, then one ask and nothing paid; a retry that finds the ask already open sends none', async () => {
    const t = await ends('&approve=1', P, { before: (p) => p.evaluate(() => { window.__todoFail = 'todo.family_hub_asks'; }) });
    const first = { asked: t.asked, pays: t.pays, kept: t.kept !== 'null' };
    await t.page.evaluate(() => { window.__todoFail = ''; }); await t.page.clock.runFor('00:40'); await t.page.waitForTimeout(500);
    const second = { asked: (await asksOpen(t.page)).length, pays: await pays(t.page) };
    // the same end found again (the kept timer put back by hand): the open ask is found, none sent
    const it = (await list(t.page, 'todo.riley_chores')).find((i) => i.summary.startsWith('Clarinet practice'));
    await seed(t.page, it.uid, 0); await t.page.clock.runFor('00:05'); await t.page.waitForTimeout(500); const third = { asked: (await asksOpen(t.page)).length, pays: await pays(t.page) };
    await close(t); return [first.asked === 0 && first.pays === 0 && first.kept && second.asked === 1 && second.pays === 0 && third.asked === 1 && third.pays === 0, { first, second, third }]; });
  await L('78: no phone reached by the ask: the end says “It is on the list, but no phone took the message. Find a parent.” (nothing paid)', async () => {
    const t = await ends('&approve=1', P, { before: (p) => p.evaluate(() => { window.__notifyFail = true; }) }); await close(t); delete t.page;
    return [t.asked === 1 && t.pays === 0 && /no phone took the message\. Find a parent\./.test(t.told), t]; });
  await L('78: with no phones set up and a PIN, the end ticks and pays nothing and sends no ask: “Practice done – 2 minutes. A parent ticks this one.”', async () => {
    const t = await ends('', P); await close(t); delete t.page; return [t.asked === 0 && t.status === 'needs_action' && t.pays === 0 && /A parent ticks this one\./.test(t.told), t]; });
  await L('78 (guards): the end pays at once on a parent’s own screen, and for a practice marked Never (@noask) with Practice on', async () => {
    const own = await ends('&approve=1', P, { before: (p) => p.evaluate(() => localStorage.setItem('fh-parent-device', '1')) }); await close(own); delete own.page;
    const nv = await ends('&approve=1', P, { setup: (p) => desc(p, 'Clarinet practice', '+10 @grow @after @noask') }); await close(nv); delete nv.page;
    return [own.asked === 0 && own.status === 'completed' && own.pays === 1 && nv.asked === 0 && nv.status === 'completed' && nv.pays === 1, { own, nv }]; });
  await L('78: his own page open at the end says “Practice done – 2 minutes. Waiting for a parent to say yes.” and his practice row shows it asked; a tap on it then sends no second ask; nothing paid', async () => {
    const page = await open(`${RQ}&approve=1`); try { await soSet(page, P); const uid = await CLAR(page); await page.waitForTimeout(600); await seed(page, uid, 2); await fresh(page);
      await page.clock.runFor('02:02'); await page.waitForTimeout(900);
      const r = { msg: (await msg(page)).replace(/\u00a0/g, ' '), asked: await K(page).locator('.job.row', { hasText: 'Clarinet practice' }).first().locator('[data-asked]').count() };
      await page.clock.runFor('00:06'); await tickRow(page, 'Clarinet practice'); r.asks = (await asksOpen(page)).length; r.pays = await pays(page);
      return [/^Practice done – 2 minutes\. Waiting for a parent to say yes\./.test(r.msg) && r.asked === 1 && r.asks === 1 && r.pays === 0, r]; } finally { await page.context().close(); } });
  await L('78 (the review): an ask already open from another screen is found before sending: a tap on that job sends no second ask', async () => {
    const page = await open(`${RQ}&approve=1`); try { await soSet(page, J);
      const it = (await list(page, 'todo.riley_chores')).find((i) => i.summary.startsWith('Unpack the dishwasher'));
      await page.evaluate((u) => document.querySelector('family-hub-card').hass.callService('todo', 'add_item', { item: 'Riley: Unpack the dishwasher', description: 'ask ' + JSON.stringify({ v: 1, id: 'aother1', k: 'job', kid: 'riley', who: 'Riley', name: 'Unpack the dishwasher', cost: 10, t: 1, list: 'todo.riley_chores', uid: u }) }, { entity_id: 'todo.family_hub_asks' }), it.uid);
      await page.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); k._asked = []; k.requestUpdate(); }); await page.waitForTimeout(300);
      await tickRow(page, 'Unpack the dishwasher'); const r = { asks: (await asksOpen(page)).length, pays: await pays(page), msg: await msg(page) };
      return [r.asks === 1 && r.pays === 0, r]; } finally { await page.context().close(); } });
  // 5. the approvals automation pays a practice asked about: its +N and its growth mark, never a marble (it paid 0 since batch 70)
  await L('78: Approve on a practice ask pays its +10 and one growth mark and no marble, through script.fh_tick and by the two steps alike; a hand-typed line with no lane tag and no points pays no marble (the panel reads it as a routine step) (main: 0 points and no growth mark; a marble for the untagged line)', async () => {
    const prac = (name, d, states, said) => ({ ...sc(name, 'FH_OK_ajob111', [jline('ajob111', { name: 'Clarinet practice', cost: 10 })], states), responses: { asks: { [ASKS]: { items: [jline('ajob111', { name: 'Clarinet practice', cost: 10 })] } }, jobs: { 'todo.riley_chores': { items: [{ uid: 'c-9', summary: 'Clarinet practice 15 min', status: 'needs_action', description: d }] } }, ...(said ? { said } : {}) } });
    const on = { 'input_number.riley_points': st('300'), 'input_number.maxs_stars': st('40'), 'script.fh_spend': st('off'), 'script.fh_tick': st('off') };
    const py = spawnSync('python3', [path.join(ROOT, 'scripts/tests/digest_render.py')], { input: JSON.stringify({ automation: AU, scenarios: [prac('prac-script', '+10 @grow @after', on, { ok: true, reason: 'done' }), prac('prac-two', '+10 @grow @after'), prac('bare-tag', '@am @ask')] }), encoding: 'utf8' });
    let R = {}; try { R = Object.fromEntries(JSON.parse(py.stdout).map((r) => [r.name, r])); } catch { /* reported below */ }
    const tk = (R['prac-script']?.asked ?? []).filter((x) => x.action === 'script.fh_tick')[0]?.data ?? {}, two = (R['prac-two']?.sent ?? []).filter((x) => x.to === 'script.fh_add_points')[0] ?? {}, bare = (R['bare-tag']?.sent ?? []).filter((x) => x.to === 'script.fh_add_points')[0] ?? {};
    return [Number(tk.points) === 10 && Number(tk.grow) === 1 && Number(tk.jar) === 0 && tk.item === 'c-9' && Number(two.points) === 10 && Number(two.grow) === 1 && Number(two.jar) === 0 && Number(bare.jar) === 0 && Number(bare.points) === 0, { err: py.stderr?.slice(-200), tk, two, bare }]; });
  // 6. the card's configuration: the object form is accepted, a stray key or a word for a switch refused
  await L('78: sign_off as { routine, practice, jobs } is accepted (and the older words still are); a stray key, a switch that is not true or false, or a list is refused in words', async () => {
    const v = await open('look=glass&page=planner'); const cfg = await v.evaluate(() => [{ routine: true, practice: false }, { routine: true, extra: true }, { jobs: 'yes' }, 'jobs', ['jobs']].map((so) => { try { document.createElement('family-hub-card').setConfig({ type: 'x', kids: [{ name: 'Ada', colour: 1, sign_off: so }] }); return ''; } catch (e) { return String(e.message); } })); await v.context().close();
    return [cfg[0] === '' && cfg[3] === '' && /sign_off should be/.test(cfg[1]) && /sign_off should be/.test(cfg[2]) && /sign_off should be/.test(cfg[4]), cfg]; });
}
// ---- end batch 78 ----

// ---- 0.39.17: a line whose time is over is taken off its list once ----
{ const page = await open('look=glass&page=planner&approve=1&timer=0');
  try {
    // three answers of his seen four days ago, and one seen just now
    await page.evaluate(async () => { const h = document.querySelector('family-hub-card').hass, day = 86_400_000, t = Date.now();
      for (const [i, seen] of [[1, t - 4 * day], [2, t - 4 * day], [3, t - 4 * day], [4, t - 60_000]]) await h.callService('todo', 'add_item', { item: `Riley: old ${i}`, description: 'ok ' + JSON.stringify({ v: 1, id: `aold00${i}`, k: 'reward', kid: 'riley', who: 'Riley', name: `Old reward ${i}`, cost: 10, t: t - 5 * day, seen }) }, { entity_id: 'todo.family_hub_asks' });
      window.__calls = []; const c = document.querySelector('family-hub-card'); c._kid = 0; c._page = 'kid'; });
    await page.waitForTimeout(1500);
    const uids = (await calls(page, /^todo\.remove_item todo\.family_hub_asks/)).map((c) => /"item":"([^"]+)"/.exec(c)?.[1]), left = (await list(page, ASKS)).filter((x) => /^Riley: old/.test(x.summary)).map((x) => x.summary);
    ok('0.39.17: opening his page takes three answers seen days ago off the list with three requests, one a line (each was asked for again as the list changed, and Home Assistant logged an error for the ones already gone)', uids.length === 3 && new Set(uids).size === 3 && left.join() === 'Riley: old 4', { asked: uids.length, lines: new Set(uids).size, left });
  } catch (e) { ok(`0.39.17: stopped: ${String(e?.message ?? e).slice(0, 300)}`, false); }
  await page.context().close(); }
// ---- end 0.39.17 ----
await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fails.length} failed${errs.length ? `, ${errs.length} page errors` : ''}`);
for (const f of fails) console.log('FAILED: ' + f);
for (const e of [...new Set(errs)].slice(0, 10)) console.log('ERROR: ' + e);
process.exit(fails.length || errs.length ? 1 : 0);
