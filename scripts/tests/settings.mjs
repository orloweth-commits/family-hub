// Click tests for Settings (its row on More; before 0.39.24, the cog on the house-info sheet): the PIN gate, every pane, saving into the pretend dashboard, validation,
// failure, Undo, earlier versions, read-only modes, jobs in to-do lists, and that a child still reaches the style studio without a PIN.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4798] node scripts/tests/settings.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4798);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
// --disable-smooth-scrolling (kept: section 22 holds a roll part-way by hand, which needs the scroll instant): a drum rolls smoothly to a key's value and, from 600 ms after the key, takes its value from where it has rolled to.
// On a busy machine the roll started late and was read part-way, which put the hour back (the bedtime lines that failed beside other suites
// and once alone, backlog 31 and 88; the drum's own race is backlog 152). With the roll instant the test reads only what the keys chose
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--disable-smooth-scrolling'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Australia/Perth', locale: 'en-AU' });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, time = '16:20') => { const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(500); return page; };
const S = (page) => page.locator('fh-settings');
const cfg = (page, f) => page.evaluate(f ? `(${f})(document.querySelector('family-hub-card')._config)` : `document.querySelector('family-hub-card')._config`);
const dashCard = (page, f) => page.evaluate(`(${f})(window.__dash.views[0].sections[0].cards[1].cards[0])`);
const kidText = (page) => page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.textContent);
const saves = (page) => page.evaluate(() => window.__saves || 0);
const go = async (page, pane) => { await S(page).locator(`.snav button[data-pane="${pane}"]`).click(); await page.waitForTimeout(250); };
const save = async (page) => { await S(page).locator('.sft [data-act="save"]').click(); await page.waitForTimeout(450); };
const state = async (page) => (await S(page).locator('.sft .sstate').innerText()).trim();
const toast = async (page) => ((await S(page).locator('.toast').count()) ? (await S(page).locator('.toast span').first().innerText()).trim() : '');
const pin = async (page, digits) => { for (const d of digits) await page.locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(450); };
/** Opens the time dial behind a time button and moves the hour by `dh` and the minutes by `dm` steps with the arrow keys. */
// (until 23 Nov the dial waited for the drums to be still before the keys and before Done: since 0.38.24 the card keeps a key's value
// through the drum's own roll (backlog 152), so the keys go straight in, as a person's would)
const dial = async (page, button, dh = 0, dm = 0, half = '') => { await button.click(); await page.waitForTimeout(250);
  const h = S(page).locator('.drum[data-d="h"]'), m = S(page).locator('.drum[data-d="m"]'); await h.waitFor();
  await h.focus(); for (let i = 0; i < Math.abs(dh); i++) await page.keyboard.press(dh < 0 ? 'ArrowUp' : 'ArrowDown');
  await m.focus(); for (let i = 0; i < Math.abs(dm); i++) await page.keyboard.press(dm < 0 ? 'ArrowUp' : 'ArrowDown');
  if (half) await S(page).locator('.sampm button', { hasText: half }).click();
  await S(page).locator('[data-act="time-done"]').click(); await page.waitForTimeout(250); };

// 1. the PIN gate: the Settings row on More asks for the PIN every time, except within a minute of the last time
let page = await open('look=glass');
const more = async () => { await page.locator('family-hub-card header [data-act="more"]').click(); await page.waitForTimeout(350); }; // (question 35, 0.39.24) Settings' door is its row on More
await more();
const cog = page.locator('family-hub-card .sheet[data-sheet="more"] [data-act="settings"]');
ok('More has a Settings row (question 35: the cog has left House info)', await cog.count() === 1 && /Settings\s*For parents/.test((await cog.innerText()).replace(/\s+/g, ' ')), await cog.count() ? await cog.innerText() : 'none');
{ const b = await cog.boundingBox(); ok('the Settings row is a full-size target', b.width >= 44 && b.height >= 44, `${Math.round(b.width)}x${Math.round(b.height)}`); }
await cog.click(); await page.waitForTimeout(300);
ok('the cog asks for the PIN', await page.locator('fh-pin').count() === 1 && await S(page).count() === 0);
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
ok('cancelling the PIN does not open Settings', await S(page).count() === 0 && await page.locator('fh-pin').count() === 0);
await more(); await cog.click(); await page.waitForTimeout(300); await pin(page, '1111');
ok('a wrong PIN does not open Settings', await S(page).count() === 0);
await page.waitForTimeout(500); await pin(page, '1234');
ok('the right PIN opens Settings', await page.getByRole('dialog', { name: 'Settings' }).count() === 1);
ok('focus is inside Settings', await page.evaluate(() => { const s = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings'); return !!s.shadowRoot.activeElement; }));
ok('what is behind Settings is out of reach', await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('.fh > header').inert));
// Tab stays inside
{ for (let i = 0; i < 60; i++) await page.keyboard.press('Tab'); ok('Tab stays inside Settings', await page.evaluate(() => { const c = document.querySelector('family-hub-card').shadowRoot; return c.activeElement?.localName === 'fh-settings'; })); }
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
ok('Escape closes Settings when nothing is unsaved', await S(page).count() === 0);
ok('focus goes back to the More button in the header, where the way in began (since 0.33.0)', await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.activeElement?.getAttribute('data-act')) === 'more', await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.activeElement?.getAttribute('data-act') ?? 'nothing'));
await page.locator('family-hub-card header [data-act="more"]').click(); await page.waitForTimeout(350); await page.locator('family-hub-card .sheet[data-sheet="more"] [data-act="settings"]').click(); await page.waitForTimeout(400);
ok('inside the PIN window Settings opens without asking', await page.locator('fh-pin').count() === 0 && await S(page).count() === 1);
await S(page).getByRole('button', { name: 'Close settings' }).click(); await page.waitForTimeout(400);
await page.clock.fastForward(61_000); await page.waitForTimeout(200);
await page.locator('family-hub-card header [data-act="more"]').click(); await page.waitForTimeout(350); await page.locator('family-hub-card .sheet[data-sheet="more"] [data-act="settings"]').click(); await page.waitForTimeout(300);
ok('after a minute the PIN is asked again', await page.locator('fh-pin').count() === 1);
await pin(page, '1234');

// 2. every pane loads what is set now
ok('Children: name', await S(page).getByLabel('Name', { exact: true }).inputValue() === 'Riley');
ok('Children: bedtime', (await S(page).getByRole('button', { name: /Riley’s bedtime/ }).innerText()).trim() === '8:00 pm');
ok('Children: one child at a time (one name field)', await S(page).locator('input[aria-label="Name"]').count() === 1);
await go(page, 'rewards');
ok('Rewards: first reward', await S(page).getByLabel('Reward 1 name').inputValue() === 'Extra screen time' && (await S(page).locator('[data-reward="0"] output').innerText()).trim() === '50 pts');
await go(page, 'morning');
ok('Morning: board and leaving time', (await S(page).locator('.stime').allInnerTexts()).slice(0, 3).join(' ') === '6:30 am 8:45 am 7:50 am');
await go(page, 'medicines');
ok('Medicines: name and time', await S(page).getByLabel('Medicine 1 name').inputValue() === 'Morning dose' && (await S(page).locator('[data-med="0"] .stime').innerText()).trim() === '6:30 am');
ok('Medicines: who it is for', (await S(page).locator('[data-med="0"] .schips button[aria-pressed="true"]').innerText()).trim() === 'Riley');
// the hard rule: a medicine is a name and a time, nothing about amounts
{ const labels = await S(page).locator('.spane input').evaluateAll((els) => els.map((e) => `${e.getAttribute('aria-label')} | ${e.placeholder}`));
  ok('Medicines: no dose, strength or advice field', labels.length > 0 && !labels.some((l) => /dose|dosage|strength|\bmg\b|\bml\b|amount|advice|how much|how many/i.test(l)), labels.length + ' fields');
  const kinds = await S(page).locator('.spane input').evaluateAll((els) => [...new Set(els.map((e) => e.type))]); ok('Medicines: only text boxes (no number boxes)', kinds.join() === 'text', kinds.join()); }
await go(page, 'pin');
ok('PIN: the medicine switch is on', await S(page).getByRole('switch', { name: 'PIN for recording medicine' }).getAttribute('aria-checked') === 'true');
ok('PIN: Ask after bedtime switch is there', await S(page).getByRole('switch', { name: 'PIN for Ask after bedtime' }).count() === 1);
ok('PIN: the PIN itself is never shown', !(await S(page).locator('.sheet').innerText()).includes('1234') && (await S(page).locator('input[type="password"]').count()) === 3);
await go(page, 'house');
ok('House: bin day', (await S(page).getByRole('group', { name: 'Night the bins go out' }).locator('[aria-pressed="true"]').innerText()).trim() === 'Mon');
ok('House: night screen is off (none set)', await S(page).getByRole('switch', { name: 'Night screen' }).getAttribute('aria-checked') === 'false');
await go(page, 'music');
ok('Music: starter moments shown', (await S(page).locator('[data-moment] .sname').allInnerTexts()).join() === 'Dinner,Dance,Tidy-up,Wind down');
await go(page, 'medicines');
ok('Medicines: who gives them (the parents)', await S(page).getByLabel('parent 1').inputValue() === 'Alex');
await go(page, 'info');
ok('House info: the address', await S(page).getByLabel('Address').inputValue() === '1 Example Street, Sampleton');
ok('House info: contacts read from the old lines', await S(page).getByLabel('Contact 3 name').inputValue() === 'Nan next door' && await S(page).getByLabel('Contact 3 number').inputValue() === '0400 000 003');
await go(page, 'advanced');
{ const t = await S(page).locator('.spane').innerText(); ok('Advanced: the wiring is shown read-only', /weather\.home/.test(t) && /calendar\.family/.test(t) && /todo\.riley_chores/.test(t) && await S(page).locator('.spane input').count() === 0);
  ok('Advanced: never shows the PIN', !/1234/.test(t)); }
ok('nothing was saved by looking', await saves(page) === 0 && (await state(page)) === 'Nothing to save on this page.');

// 3. bedtime: edit, Save, and the running card has it at once (Settings stays open on the same pane)
await go(page, 'children');
await dial(page, S(page).getByRole('button', { name: /Riley’s bedtime/ }), -1, 6);
{ const t = (await S(page).getByRole('button', { name: /Riley’s bedtime/ }).innerText()).trim(), st = await state(page); ok('bedtime edit is staged', t === '7:30 pm' && st === 'Unsaved changes' && await saves(page) === 0, [t, st]); }
await save(page);
ok('bedtime saved to the dashboard', await dashCard(page, '(c) => c.kids[0].bedtime') === '19:30' && await saves(page) === 1);
ok('the running card adopted it', await cfg(page, '(c) => c.kids[0].bedtime') === '19:30');
ok('Settings is still open on Children, all saved', await S(page).locator('.snav [aria-current="page"]').getAttribute('data-pane') === 'children' && (await state(page)) === 'All saved', await toast(page));
ok('the previous version is kept in the dashboard, without the PIN', await page.evaluate(() => { const p = window.__dash.family_hub_previous; return p.card.kids[0].bedtime === '20:00' && !('parent_pin' in p.card) && !!p.saved; }));
ok('and on this screen, without the PIN', await page.evaluate(() => { const h = JSON.parse(localStorage.getItem('family-hub-settings-history')); return h.length === 1 && h[0].config.kids[0].bedtime === '20:00' && !JSON.stringify(h).includes('1234'); }));
ok('other cards in the dashboard are untouched', await page.evaluate(() => window.__dash.views[0].sections[0].cards[0].type === 'markdown' && window.__dash.title === 'Home'));

// 4. Undo on the toast puts it back
ok('the toast offers Undo', (await toast(page)) === 'Saved: Children.' && await S(page).locator('.toast [data-act="undo"]').count() === 1);
await S(page).locator('.toast [data-act="undo"]').click(); await page.waitForTimeout(500);
ok('Undo restores the bedtime', await cfg(page, '(c) => c.kids[0].bedtime') === '20:00' && await dashCard(page, '(c) => c.kids[0].bedtime') === '20:00' && (await S(page).getByRole('button', { name: /Riley’s bedtime/ }).innerText()).trim() === '8:00 pm', await toast(page));

// 5. leaving with unsaved changes is guarded
await S(page).getByRole('switch', { name: 'Calm mode' }).click(); await page.waitForTimeout(150);
await S(page).locator('.snav button[data-pane="rewards"]').click(); await page.waitForTimeout(250);
ok('changing section with unsaved changes asks first', await S(page).getByRole('alertdialog', { name: 'Unsaved changes' }).count() === 1 && await S(page).locator('.snav [aria-current="page"]').getAttribute('data-pane') === 'children');
await S(page).locator('[data-act="stay"]').click(); await page.waitForTimeout(150);
await page.keyboard.press('Escape'); await page.waitForTimeout(250);
ok('Escape with unsaved changes asks too (Settings stays)', await S(page).count() === 1 && await S(page).getByRole('alertdialog', { name: 'Unsaved changes' }).count() === 1);
await S(page).locator('.sft [data-act="discard"]').click(); await page.waitForTimeout(500);
ok('Discard throws the edit away and leaves', await S(page).count() === 0 && await cfg(page, '(c) => c.kids[0].calm') === undefined);
await page.close();

// 6. rewards: add, edit, remove, reorder
page = await open('look=glass&sheet=settings&pane=rewards');
await S(page).locator('[data-act="reward-add"]').click(); await page.waitForTimeout(200);
await page.keyboard.type('Ice cream'); await S(page).getByRole('button', { name: 'Cost of Ice cream: more' }).click(); await S(page).getByRole('button', { name: 'Cost of Ice cream: more' }).click();
await S(page).getByLabel('Picture for Ice cream (an emoji)').fill('🍦 yum');
await save(page);
ok('reward added', await cfg(page, '(c) => JSON.stringify(c.kids[0].rewards[3])') === '{"name":"Ice cream","cost":60,"icon":"🍦"}', await cfg(page, '(c) => JSON.stringify(c.kids[0].rewards[3])'));
await S(page).getByLabel('Reward 1 name').fill('More screen time'); await S(page).getByRole('button', { name: 'More screen time needs a parent' }).click();
await save(page);
ok('reward edited (name and PIN flag)', await cfg(page, '(c) => c.kids[0].rewards[0].name + c.kids[0].rewards[0].approve') === 'More screen timetrue');
await S(page).getByRole('button', { name: 'Remove Pick the family movie' }).click(); await S(page).getByRole('button', { name: 'Move Ice cream up' }).click(); await page.waitForTimeout(150);
await save(page);
ok('reward removed and reordered', await cfg(page, '(c) => c.kids[0].rewards.map((r) => r.name).join()') === 'More screen time,Ice cream,Warhammer paint pot', await cfg(page, '(c) => c.kids[0].rewards.map((r) => r.name).join()'));
await S(page).getByLabel('Reward 2 name').fill(''); await save(page);
ok('a reward with no name is not saved', /no name/.test(await state(page)) && await cfg(page, '(c) => c.kids[0].rewards[1].name') === 'Ice cream', await state(page));
await S(page).locator('.sft [data-act="discard"]').click();
// a child without a list of his own shows the starters; changing them makes the list his
await S(page).getByRole('group', { name: 'Whose rewards' }).getByRole('button', { name: 'Charlie' }).click(); await page.waitForTimeout(150);
ok('Charlie shows the starter rewards', await S(page).getByLabel('Reward 1 name').inputValue() === 'Pick the family movie' && await cfg(page, '(c) => c.kids[1].rewards') === undefined);
await S(page).getByRole('button', { name: 'Cost of Pick the family movie: less' }).click(); await save(page);
ok('editing a starter makes the list his own', await cfg(page, '(c) => c.kids[1].rewards.map((r) => r.cost).join()') === '95,80');
await S(page).getByRole('button', { name: 'Close settings' }).click(); await page.waitForTimeout(400);
await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._kid = 0; c._page = 'kid'; }); await page.waitForTimeout(600);
ok('the child’s page shows the new reward', (await kidText(page)).includes('Ice cream'));
await page.close();

// 7. a medicine's name and time; a new one says which helpers it needs and can make them
page = await open('look=glass&sheet=settings&pane=medicines');
{ const w = await S(page).evaluate((e) => { const pane = e.shadowRoot; return `${pane.textContent} ${[...pane.querySelectorAll('[aria-label],[title],[placeholder]')].map((x) => `${x.getAttribute('aria-label') ?? ''} ${x.getAttribute('title') ?? ''} ${x.getAttribute('placeholder') ?? ''}`).join(' ')}`; });
  ok('batch 24: Settings\' Medicines section says "Medicine", never "medication", in its words or its controls\' names', /Medicine sheet/.test(w) && !/medication/i.test(w), (w.match(/.{0,30}medication.{0,30}/i) ?? [''])[0] || 'clean'); }
await S(page).getByLabel('Medicine 1 name').fill('Morning tablet'); await dial(page, S(page).locator('[data-med="0"] .stime'), 1, 3);
// (batch 23) moving a daily medicine's time, or removing one, asks the strict pad: the right PIN, then it saves
await save(page); ok('batch 23: moving a medicine’s time asks the PIN', await page.locator('fh-pin').count() === 1); await pin(page, '1234');
ok('medicine name and time saved', await cfg(page, '(c) => JSON.stringify(c.meds[0])') === '{"id":"riley_am","who":"Riley","label":"Morning tablet","time":"07:45"}', await cfg(page, '(c) => JSON.stringify(c.meds[0])'));
await S(page).locator('[data-act="med-add"]').click(); await page.waitForTimeout(200); await page.keyboard.type('Evening tablet');
await S(page).locator('[data-med="2"]').getByRole('button', { name: 'Max' }).click();
ok('a new medicine says it will need helpers', /needs two helpers/.test(await S(page).locator('[data-med="2"]').innerText()));
await save(page);
{ const m = await cfg(page, '(c) => c.meds[2]'); ok('new medicine saved with a usable id', /^[a-z0-9_]+$/.test(m.id) && m.label === 'Evening tablet' && m.who === 'Max' && m.time === '07:00', m);
  const t = await S(page).locator('[data-med="2"]').innerText(); ok('it lists the helpers to make, by name', t.includes(`input_datetime.fh_med_${m.id}`) && t.includes(`input_text.fh_med_${m.id}_by`) && /Not ready yet/.test(t));
  await S(page).locator('[data-med="2"] [data-act="med-helpers"]').click(); await page.waitForTimeout(500);
  ok('“Make them now” makes both helpers', (await page.evaluate(() => window.__calls.filter((c) => /\/create/.test(c)).join(' | '))) === `ws.input_datetime/create fh_med_${m.id} | ws.input_text/create fh_med_${m.id}_by` && /Ready/.test(await S(page).locator('[data-med="2"]').innerText())); }
await S(page).getByRole('button', { name: 'Remove Evening tablet' }).click(); await S(page).getByLabel('medicine name 1').fill('Antihistamine'); await save(page); await pin(page, '1234');
ok('medicine removed; “something else” list saved', await cfg(page, '(c) => c.meds.length + c.med_extras.join()') === '2Antihistamine,Ibuprofen');
await S(page).getByLabel('Medicine 2 name').fill(''); await save(page);
ok('a medicine with no name is not saved', /needs a name/.test(await state(page)) && await cfg(page, '(c) => c.meds[1].label') === 'Morning dose');
await page.close();

// 8. validation: a bad time (through the page, and through the shared rules) and a 3-digit PIN never reach the dashboard
page = await open('look=glass&sheet=settings&pane=morning');
await dial(page, S(page).getByRole('button', { name: /Morning board starts/ }), 0, 0, 'pm');
await save(page);
ok('a morning that ends before it starts is blocked', (await state(page)) === 'The morning board has to end after it starts.' && await saves(page) === 0);
await S(page).locator('.sft [data-act="discard"]').click(); await go(page, 'house');
await page.evaluate(() => { const s = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings'); s._draft = { ...s._draft, night: { start: '25:00', end: '06:00' } }; }); await page.waitForTimeout(150);
await save(page);
ok('a time that is not a time is blocked', /night screen needs times/.test(await state(page)) && await saves(page) === 0, await state(page));
ok('the same rules guard the card (setConfig refuses what Settings refuses)', await page.evaluate(() => { const c = document.querySelector('family-hub-card'); try { c.setConfig({ ...c._config, night: { start: 'late', end: '06:00' } }); return false; } catch (e) { return /night start and end/.test(String(e)); } }));
await S(page).locator('.sft [data-act="discard"]').click(); await go(page, 'pin');
await S(page).getByLabel('Current PIN').fill('1234'); await S(page).getByLabel('New PIN', { exact: true }).fill('123'); await S(page).getByLabel('New PIN again').fill('123');
await save(page);
ok('a 3-digit PIN is blocked', (await state(page)) === 'A PIN is 4 to 8 digits.' && await saves(page) === 0 && await cfg(page, '(c) => c.parent_pin') === '1234');
await S(page).getByLabel('New PIN', { exact: true }).fill('4721'); await S(page).getByLabel('New PIN again').fill('4722'); await save(page);
ok('two different new PINs are blocked', (await state(page)) === 'The two new PINs are not the same.' && await saves(page) === 0);
await S(page).getByLabel('Current PIN').fill('9999'); await S(page).getByLabel('New PIN again').fill('4721'); await save(page);
ok('a wrong current PIN is blocked', (await state(page)) === 'That is not the current PIN.' && await saves(page) === 0);

// 9. changing the PIN: the old one stops working, the new one works
await S(page).getByLabel('Current PIN').fill('1234'); await save(page);
ok('PIN changed', await cfg(page, '(c) => c.parent_pin') === '4721' && (await state(page)) === 'All saved' && await S(page).getByLabel('New PIN', { exact: true }).inputValue() === '');
ok('the PIN is in no earlier version', await page.evaluate(() => !localStorage.getItem('family-hub-settings-history').includes('1234') && !JSON.stringify(window.__dash.family_hub_previous).includes('1234')));
await S(page).getByRole('switch', { name: 'PIN for recording medicine' }).click(); await S(page).getByRole('switch', { name: 'PIN for Ask after bedtime' }).click(); await save(page);
await pin(page, '4721'); // since batch 1 of the full review a change to the PIN section asks for the PIN as it stands
ok('PIN switches saved', await cfg(page, '(c) => `${c.meds_pin} ${c.chat.pin_after_bedtime}`') === 'false false');
await S(page).getByRole('button', { name: 'Close settings' }).click(); await page.waitForTimeout(400); await page.clock.fastForward(61_000);
await page.locator('family-hub-card header [data-act="more"]').click(); await page.waitForTimeout(350); await page.locator('family-hub-card .sheet[data-sheet="more"] [data-act="settings"]').click(); await page.waitForTimeout(300);
await pin(page, '1234');
ok('the old PIN no longer opens Settings', await S(page).count() === 0 && await page.locator('fh-pin').count() === 1);
await page.waitForTimeout(500); await pin(page, '4721');
ok('the new PIN does', await S(page).count() === 1);
await page.close();

// 10. House: night hours, what All off leaves on, look and sounds
page = await open('look=glass&sheet=settings&pane=house');
await S(page).getByRole('switch', { name: 'Night screen' }).click(); await page.waitForTimeout(150);
await dial(page, S(page).getByRole('button', { name: /Night screen starts/ }), 1, 6);
await save(page);
ok('night hours saved', await cfg(page, '(c) => JSON.stringify(c.night)') === '{"start":"22:30","end":"06:00"}', await cfg(page, '(c) => JSON.stringify(c.night)'));
await S(page).getByLabel('Search lights and switches').fill('patio'); await page.waitForTimeout(150);
ok('the picker searches by friendly name', (await S(page).locator('.spick [data-e]').evaluateAll((e) => e.map((x) => x.dataset.e).join())) === 'light.patio' && /Patio lights/.test(await S(page).locator('.spick').first().innerText()));
await S(page).locator('.spick [data-e="light.patio"]').click(); await S(page).getByLabel('Search lights and switches').fill('night sound'); await page.waitForTimeout(150); await S(page).locator('.spick [data-e="switch.sonos_night_sound"]').click();
await save(page);
ok('keep_on saved', await cfg(page, '(c) => (c.keep_on || []).join()') === 'light.patio,switch.sonos_night_sound');
await go(page, 'screen'); await S(page).getByRole('group', { name: 'Look' }).getByRole('button', { name: /Orbit/i }).click(); await S(page).getByRole('group', { name: 'Touch sounds' }).getByRole('button', { name: 'Soft' }).click(); await S(page).getByRole('switch', { name: 'Life behind the page' }).click();
await save(page); await go(page, 'house'); await S(page).getByRole('group', { name: 'Night the bins go out' }).getByRole('button', { name: 'Thu' }).click();
await save(page);
ok('look, sounds, ambient and bin day saved', await cfg(page, '(c) => `${c.look} ${c.sounds} ${c.ambient} ${c.bins.day}`') === 'orbit quiet false 4');
ok('this screen follows the new look at once', await page.evaluate(() => document.querySelector('family-hub-card')._look) === 'orbit' && await S(page).getAttribute('data-look') === 'orbit');
await page.close();

// 11. a music moment's volume
page = await open('look=glass&sheet=settings&pane=music&moments=1');
await S(page).getByRole('button', { name: 'Change Dinner' }).click(); await page.waitForTimeout(200);
await S(page).getByRole('slider', { name: 'Volume for Dinner' }).focus(); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
await S(page).getByRole('button', { name: 'Sleep timer: more' }).click();
await save(page);
ok('moment volume and sleep timer saved', await cfg(page, '(c) => `${c.music_moments[0].volume} ${c.music_moments[0].name} ${c.music_sleep_minutes}`') === '40 Dinner 35', await cfg(page, '(c) => `${c.music_moments[0].volume} ${c.music_sleep_minutes}`'));
await page.close();

// 12. a save that fails, or hangs, says so and keeps the edits
page = await open('look=glass&sheet=settings&pane=children');
await dial(page, S(page).getByRole('button', { name: /Riley’s bedtime/ }), -1, 0);
await page.evaluate(() => { window.__saveFail = true; }); await save(page);
ok('a failed save says it did not save', /did not save/.test(await state(page)) && /still here/.test(await state(page)), await state(page));
ok('and keeps the edit, unsaved', (await S(page).getByRole('button', { name: /Riley’s bedtime/ }).innerText()).trim() === '7:00 pm' && await cfg(page, '(c) => c.kids[0].bedtime') === '20:00' && await S(page).locator('.sft [data-act="save"]').isEnabled());
await page.evaluate(() => { window.__saveFail = false; window.__saveSlow = 60_000; });
await S(page).locator('.sft [data-act="save"]').click(); await page.waitForTimeout(300);
ok('while saving, the button says so', (await S(page).locator('.sft [data-act="save"]').innerText()).trim() === 'Saving…');
await page.clock.fastForward(13_000); await page.waitForTimeout(300);
ok('a save that hangs is given up honestly', /Home Assistant is slow/.test(await state(page)) && /Nothing was saved/.test(await state(page)) && (await S(page).getByRole('button', { name: /Riley’s bedtime/ }).innerText()).trim() === '7:00 pm', await state(page));
await page.evaluate(() => { window.__saveSlow = 0; }); await page.clock.fastForward(60_000); await page.waitForTimeout(200);
await page.close();
page = await open('look=glass&sheet=settings&pane=children&fail=1');
await S(page).getByRole('switch', { name: 'Calm mode' }).click(); await save(page);
ok('&fail=1 fails the save too', /did not save/.test(await state(page)) && await saves(page) === 0);
await page.close();

// 13. restore an earlier version (Advanced)
page = await open('look=glass'); await page.evaluate(() => localStorage.removeItem('family-hub-settings-history')); await page.close();
page = await open('look=glass&sheet=settings&pane=children');
await dial(page, S(page).getByRole('button', { name: /Riley’s bedtime/ }), -1, 0); await save(page);
await go(page, 'house'); await S(page).getByLabel('What the family is called').fill('team'); await save(page);
await go(page, 'advanced');
ok('earlier versions are listed with their times', await S(page).locator('[data-version]').count() === 2 && /Before a change to House/.test(await S(page).locator('[data-version]').first().innerText()), (await S(page).locator('[data-version]').allInnerTexts()).join(' / ').replace(/\n/g, ' '));
await S(page).locator('[data-version]').nth(1).locator('[data-act="restore"]').click(); await page.waitForTimeout(150);
ok('restoring asks first', await cfg(page, '(c) => c.kids[0].bedtime') === '19:00');
await S(page).locator('[data-act="restore-yes"]').click(); await page.waitForTimeout(500);
ok('the earlier version is back, PIN kept', await cfg(page, '(c) => `${c.kids[0].bedtime} ${c.family_name} ${c.parent_pin}`') === '20:00 everyone 1234' && await dashCard(page, '(c) => c.kids[0].bedtime') === '20:00', await toast(page));
await page.close();

// 14. read-only: not an administrator, a YAML dashboard, no card to be found
for (const [q, why] of [['admin=0', /administrator/], ['yaml=1', /YAML file/], ['nodash=1', /did not answer|could not be found/]]) {
  page = await open(`look=glass&sheet=settings&pane=children&${q}`);
  const note = await S(page).locator('.snote.ro').innerText();
  ok(`${q}: explains why in plain words`, why.test(note), note.slice(0, 70));
  ok(`${q}: values are shown but cannot be changed`, await S(page).getByLabel('Name', { exact: true }).inputValue() === 'Riley' && await S(page).locator('fieldset.spane').evaluate((f) => f.disabled) && await S(page).getByRole('switch', { name: 'Calm mode' }).isDisabled());
  ok(`${q}: there is no Save`, await S(page).locator('.sft [data-act="save"]').count() === 0 && /Read only/.test(await state(page)));
  await go(page, 'rewards'); ok(`${q}: other panes can still be read`, await S(page).getByLabel('Reward 1 name').inputValue() === 'Extra screen time' && await S(page).getByLabel('Reward 1 name').isDisabled());
  await page.close();
}

// 15. no PIN yet: Settings opens on its first step
page = await open('look=glass&nopin=1');
await page.locator('family-hub-card header [data-act="more"]').click(); await page.waitForTimeout(350); await page.locator('family-hub-card .sheet[data-sheet="more"] [data-act="settings"]').click(); await page.waitForTimeout(500);
ok('with no PIN, Settings opens on “Set a parent PIN”', await page.locator('fh-pin').count() === 0 && await S(page).locator('.snav [aria-current="page"]').getAttribute('data-pane') === 'pin' && /First, set a parent PIN/.test(await S(page).locator('.spane').innerText()));
await S(page).locator('.snav button[data-pane="children"]').click({ force: true }); await page.waitForTimeout(200);
ok('the other sections wait for a PIN', await S(page).locator('.snav [aria-current="page"]').getAttribute('data-pane') === 'pin' && /Set a parent PIN first/.test(await toast(page)));
await S(page).getByLabel('New PIN', { exact: true }).fill('2468'); await S(page).getByLabel('New PIN again').fill('2468');
ok('the one action is “Set the PIN”', (await S(page).locator('.sft .lead').innerText()).trim() === 'Set the PIN');
await save(page);
ok('the PIN is set and the sections open', await cfg(page, '(c) => c.parent_pin') === '2468' && await S(page).locator('.snav button[aria-disabled="true"]').count() === 0);
await page.close();

// 16. the dashboard draws the card again after a save: Settings comes back open on the same pane, with its toast
page = await open('look=glass&sheet=settings&pane=house&rebuild=1');
await page.evaluate(() => { window.__first = document.querySelector('family-hub-card'); });
await S(page).getByLabel('What the family is called').fill('crew'); await save(page); await page.waitForTimeout(600);
ok('a new card was drawn', await page.evaluate(() => document.querySelector('family-hub-card') !== window.__first));
ok('Settings is open again on Household, saved, with Undo', await S(page).count() === 1 && await S(page).locator('.snav [aria-current="page"]').getAttribute('data-pane') === 'house' && await S(page).getByLabel('What the family is called').inputValue() === 'crew' && (await toast(page)) === 'Saved: Household.', await toast(page));
await page.close();

// 17. jobs live in Home Assistant to-do lists: fields instead of tags, saved straight away
page = await open('look=glass&sheet=settings&pane=children&stab=jobs');
ok('jobs are grouped by part of the day', (await S(page).locator('.sjobs > .label').allInnerTexts()).join() === 'MORNING,AFTER SCHOOL,BEDTIME,ANY TIME', (await S(page).locator('.sjobs > .label').allInnerTexts()).join());
ok('no raw tags are shown', !/@job|@routine|@after|\+10/.test(await S(page).locator('.sjobs').innerText().then((t) => t.replace(/\+\d+/g, ''))) && /Unpack the dishwasher/.test(await S(page).locator('.sjobs').innerText()));
await S(page).getByRole('button', { name: 'Change Unpack the dishwasher' }).click(); await page.waitForTimeout(200);
await S(page).getByRole('button', { name: 'Points: more' }).click(); await S(page).getByLabel('Job name').fill('Empty the dishwasher'); await S(page).getByRole('group', { name: 'When' }).getByRole('button', { name: 'After school' }).click();
await S(page).locator('[data-act="job-save"]').click(); await page.waitForTimeout(500);
ok('a job is changed through todo.update_item', (await page.evaluate(() => window.__calls.filter((c) => c.startsWith('todo.update_item')).pop())).includes('"rename":"Empty the dishwasher","description":"+15 @job @after"'), await page.evaluate(() => window.__calls.filter((c) => c.startsWith('todo.update_item')).pop()));
ok('the card’s configuration was not touched', await saves(page) === 0);
await S(page).locator('[data-act="job-add"]').click(); await page.waitForTimeout(200); await page.keyboard.type('Water the plants');
await S(page).getByLabel('Picture (an emoji)').fill('🪴'); await S(page).getByRole('button', { name: 'Timer minutes: more' }).click(); await S(page).getByRole('switch', { name: 'Music while the timer runs' }).click();
await S(page).locator('[data-act="job-save"]').click(); await page.waitForTimeout(500);
ok('a job is added with its tags written for it', (await page.evaluate(() => window.__calls.filter((c) => c.startsWith('todo.add_item')).pop())).includes('{"item":"Water the plants","description":"+10 @job 5 min @icon:🪴 @song"}'), await page.evaluate(() => window.__calls.filter((c) => c.startsWith('todo.add_item')).pop()));
await S(page).getByRole('button', { name: 'Move Make bed down' }).click(); await page.waitForTimeout(500);
ok('a job can be moved', (await S(page).locator('.sjobs .sname').allInnerTexts()).slice(0, 2).join() === 'Pack school bag,Make bed');
await S(page).getByRole('button', { name: 'Change Water the plants' }).click(); await page.waitForTimeout(200); await S(page).locator('[data-act="job-remove"]').click(); await page.waitForTimeout(500);
ok('a job is removed, and can be put back', !(await S(page).locator('.sjobs').innerText()).includes('Water the plants') && await S(page).locator('[data-act="job-undo"]').count() === 1);
await S(page).locator('[data-act="job-undo"]').click(); await page.waitForTimeout(500);
ok('put back', (await S(page).locator('.sjobs').innerText()).includes('Water the plants'));
await page.close();
// 17b. jobs move among the jobs of their own part of the day; a half-filled form is not lost; the Mornings pane is the board's routine
page = await open('look=glass&sheet=settings&pane=children&stab=jobs');
ok('the first job of a part of the day cannot move up into the part before it', await S(page).getByRole('button', { name: 'Move Homework up' }).isDisabled() && await S(page).getByRole('button', { name: 'Move Brush teeth down' }).isDisabled());
ok('adding sits at the top of the list', await S(page).locator('.sjobs > *').nth(1).locator('[data-act="job-add"]').count() === 1);
await S(page).locator('[data-act="job-add"]').click(); await page.waitForTimeout(200); await page.keyboard.type('Feed the dog');
await S(page).getByRole('group', { name: 'When' }).getByRole('button', { name: 'Morning' }).click();
ok('a morning job says it is not on the morning board', /not on the morning board/.test(await S(page).locator('.sform').innerText()));
ok('the footer says the job is not added yet', /Not added yet/.test(await S(page).locator('.sft').innerText()));
await S(page).getByRole('button', { name: /Charlie/ }).first().click(); await page.waitForTimeout(200);
ok('switching child with a half-filled job asks first', await S(page).locator('[data-act="job-finish"]').count() === 1 && /Riley/.test(await S(page).locator('.scard h3').first().innerText()));
await S(page).locator('[data-act="job-finish"]').click(); await page.waitForTimeout(700);
ok('Add it adds the job, then moves on', (await page.evaluate(() => window.__calls.filter((c) => c.startsWith('todo.add_item')).pop())).includes('{"item":"Feed the dog","description":"+10 @job @am"}') && /Charlie/.test(await S(page).locator('.scard h3').first().innerText()));
await S(page).getByRole('button', { name: 'Change Pack lunch box' }).click(); await S(page).getByLabel('Job name').fill('Pack the lunch box');
await S(page).getByRole('button', { name: 'Close settings' }).click(); await page.waitForTimeout(200);
ok('closing with a changed job asks first', await S(page).count() === 1 && /changes are not saved/.test(await S(page).locator('.sft').innerText()));
await S(page).locator('[data-act="job-drop"]').click(); await page.waitForTimeout(400);
ok('Throw it away closes without a change', await S(page).count() === 0 && !(await page.evaluate(() => window.__calls.some((c) => c.includes('Pack the lunch box')))));
await page.close();
page = await open('look=glass&sheet=settings&pane=morning');
const am = async () => (await S(page).locator('.sjobs .sname').allInnerTexts()).join();
ok('the morning routine lists only what the board shows, and can be put in order', !/Homework|Unpack the dishwasher/.test(await am()) && await S(page).getByRole('button', { name: /Move .* down/ }).count() > 0, await am());
const first = (await S(page).locator('.sjobs .sname').allInnerTexts())[0];
await S(page).getByRole('button', { name: `Move ${first} down` }).click(); await page.waitForTimeout(500);
ok('a morning step moves', (await S(page).locator('.sjobs .sname').allInnerTexts())[1] === first, await am());
await S(page).locator('[data-act="job-add"]').click(); await page.waitForTimeout(200);
ok('a morning step has no Kind or When to get wrong', await S(page).getByRole('group', { name: 'Kind' }).count() === 0 && await S(page).getByRole('group', { name: 'When' }).count() === 0);
await page.keyboard.type('Shoes on'); await S(page).locator('[data-act="job-save"]').click(); await page.waitForTimeout(500);
ok('it is written as a morning routine', (await page.evaluate(() => window.__calls.filter((c) => c.startsWith('todo.add_item')).pop())).includes('{"item":"Shoes on","description":"@routine @am"}'));
await S(page).locator('[data-act="all-jobs"]').click(); await page.waitForTimeout(500);
ok('All of his jobs opens Children, Jobs and routines', await S(page).locator('.snav [aria-current="page"]').getAttribute('data-pane') === 'children' && await S(page).locator('.sjobs > .label').count() > 1);
await page.close();
page = await open('look=glass&sheet=settings&pane=children&stab=jobs&fail=1');
await S(page).getByRole('button', { name: 'Change Unpack the dishwasher' }).click(); await S(page).getByRole('button', { name: 'Points: more' }).click(); await S(page).locator('[data-act="job-save"]').click(); await page.waitForTimeout(600);
ok('a job change that fails says so and keeps the form', /That didn.t save\. Try again\./.test(await toast(page)) && await S(page).locator('[data-act="job-save"]').count() === 1, await toast(page));
await page.close();

// 18. renaming a child keeps his helpers and follows him through the configuration
page = await open('look=glass&sheet=settings&pane=children');
await S(page).getByLabel('Name', { exact: true }).fill('Ry'); await save(page);
ok('rename keeps the helpers and renames him elsewhere', await cfg(page, '(c) => `${c.kids[0].name} ${c.kids[0].id} ${c.meds[0].who} ${c.people[2].name} ${c.calendars[3].name} ${c.music_map[0].rooms[1].kids[0]}`') === 'Ry riley Ry Ry Ry Ry', await cfg(page, '(c) => `${c.kids[0].name} ${c.kids[0].id} ${c.meds[0].who} ${c.people[2].name} ${c.calendars[3].name} ${c.music_map[0].rooms[1].kids[0]}`'));
await S(page).getByRole('button', { name: 'Close settings' }).click(); await page.waitForTimeout(400);
await page.evaluate(() => { const c = document.querySelector('family-hub-card'); c._kid = 0; c._page = 'kid'; }); await page.waitForTimeout(700);
ok('his page still has his jobs and points', (await kidText(page)).includes('Unpack the dishwasher') && (await kidText(page)).includes('120'));
await page.close();

// 19. on a touch panel the on-screen keyboard types into the field in focus
page = await open('look=glass&sheet=settings&pane=medicines&keys=1');
await S(page).getByLabel('parent 1').click(); await page.waitForTimeout(250);
ok('the keyboard appears for the field in focus', await S(page).locator('.skeys .key').count() > 30);
await S(page).locator('.skeys .key', { hasText: /^x$/i }).click(); await page.waitForTimeout(100);
ok('a key types into it', await S(page).getByLabel('parent 1').inputValue() === 'Alexx');
await S(page).locator('[data-act="keys-done"]').click(); await page.waitForTimeout(150); ok('Done puts the keyboard away', await S(page).locator('.skeys').count() === 0);
await go(page, 'pin'); await S(page).locator('.sft [data-act="discard"]').click(); await go(page, 'pin'); await S(page).getByLabel('New PIN', { exact: true }).click(); await page.waitForTimeout(200);
ok('PIN fields get number keys', await S(page).locator('.skeys .sdig .key').count() === 11);
await page.close();

// 20. the children's own say: the style studio opens from a child's page without the PIN, and nothing in Settings stands in its way
// (since 0.38.31 the studio waits for the day's jobs for every child, and the eldest has jobs left at 4:20 pm: &studiowait=0 opens it any time)
page = await open('look=glass&page=kid&kid=0&studiowait=0');
await page.locator('fh-kid .studio').click(); await page.waitForTimeout(500);
ok('a child opens the style studio with no PIN', await page.locator('fh-studio').count() === 1 && await page.locator('fh-pin').count() === 0);
ok('a child’s page has no way into Settings', await page.getByRole('button', { name: 'House info' }).count() === 0 && await S(page).count() === 0);
await page.close();

// 21. the sizes: nothing off the edge, the section list becomes a row of tabs on a phone
for (const [w, h] of [[1920, 1080], [1312, 668], [1024, 768], [768, 1024], [390, 844]]) {
  const c2 = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: w < 500, isMobile: w < 500 }); const p = await c2.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
  await p.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') }); await p.goto(`http://localhost:${PORT}/?look=glass&sheet=settings&pane=rewards`); await p.waitForFunction('window.__ready === true'); await p.waitForTimeout(700);
  // the sheet's entrance scales it in, and the fake clock can hold it part-way: a button measured mid-entrance read under 44 px
  // (28 of them at once, at whichever size the moment fell on: backlog 28). Finish every finite animation first
  await p.evaluate(() => { const walk = (r) => { for (const a of r.getAnimations?.() ?? []) { if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); } r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); }); }; walk(document); }); await p.waitForTimeout(100);
  const r = await p.evaluate(() => { const s = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot; const box = s.querySelector('.sbox').getBoundingClientRect(); let off = 0, small = 0; const smalls = [];
    s.querySelectorAll('button, input').forEach((e) => { const b = e.getBoundingClientRect(); if (!b.width) return; if (b.right > innerWidth + 1 || b.left < -1) { if (!e.closest('.snav')) off++; } if (e.matches('button') && (b.width < 43.5 || b.height < 43.5)) { small++; if (small <= 3) smalls.push(`${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 24)} ${Math.round(b.width)}x${Math.round(b.height)}`); } });
    return { fits: box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1 && box.top >= -1, off, small, smalls, nav: getComputedStyle(s.querySelector('.snav')).flexDirection, save: !!s.querySelector('.sft [data-act="save"]').getBoundingClientRect().width, sideways: s.querySelector('.spane').scrollWidth > s.querySelector('.spane').clientWidth + 2, navOver: (() => { const n = s.querySelector('.snav'); return n.scrollHeight - n.clientHeight; })() }; });
  ok(`${w}x${h}: fits, nothing off the side, targets 44 px, Save in view`, r.fits && !r.off && !r.small && r.save && !r.sideways && r.nav === (w <= 768 ? 'row' : 'column'), r);
  // 0.38.43: the side list closes up before it scrolls; 1024 × 768 was 27 px over, now whole, its buttons still 44 px (checked above)
  if (w === 1920 || w === 1024) ok(`${w}x${h}: the whole side list shows without scrolling`, r.navOver <= 1, r.navOver);
  await c2.close();
}

// 22. the drum's own race (backlog 152, fixed in 0.38.24): a value chosen by a key or a tap stands until the drum rests on it, and only a finger takes over
{ const page = await open('look=glass&sheet=settings&pane=children');
  const done = async () => (await S(page).locator('[data-act="time-done"]').innerText()).replace(/\s+/g, ' ').trim();
  // (1) a key in the 90 ms after the dial's own opening scroll: it used to be put back when that wait ended
  const first = await page.evaluate(async () => { const st = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings'), r = st.shadowRoot;
    [...r.querySelectorAll('button')].find((b) => /Riley’s bedtime/.test(b.getAttribute('aria-label') ?? b.textContent)).click(); await st.updateComplete;
    const h = r.querySelector('.drum[data-d="h"]'); h.scrollTop = 0; // the drum's own scroll, as the dial's opening makes
    await new Promise((res) => h.addEventListener('scroll', res, { once: true }));
    const inWait = !!st._spin.h; h.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); return inWait; });
  await page.waitForTimeout(600);
  ok('a key pressed in the drum\'s own 90 ms wait is kept (152)', first && /Done: 7:00 pm/.test(await done()), [first, await done()]);
  // (2) a scroll from a roll still under way (the drum part-way to the key's value) is not read as a choice
  // (the suite's scrolling is instant, so the roll is held part-way by hand: the drum's own roll is stopped, the key pressed, and the drum put at 4 pm as if still rolling up from 7)
  await page.evaluate(async () => { const st = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings'), h = st.shadowRoot.querySelector('.drum[data-d="h"]');
    h.scrollTo = () => {}; h.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); await st.updateComplete; h.scrollTop = 3 * 44; });
  await page.waitForTimeout(700); // past the old 600 ms guard
  await page.evaluate(() => { const h = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot.querySelector('.drum[data-d="h"]'); h.scrollTop = 2 * 44; });
  await page.waitForTimeout(400);
  ok('a drum still rolling to a key\'s value does not put another value in its place (152)', /Done: 6:00 pm/.test(await done()), await done());
  await page.evaluate(() => { delete document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot.querySelector('.drum[data-d="h"]').scrollTo; });
  // (3) a finger on the drum takes over at once
  await page.evaluate(() => { const h = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot.querySelector('.drum[data-d="h"]'); h.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); h.scrollTop = 8 * 44; h.dispatchEvent(new Event('scroll')); }); // the scroll told at once, as a finger's is, so a redraw before the browser's own scroll event cannot put the drum back
  // wait for the drum to take it (its 90 ms rest after the scroll), not a fixed time: beside another suite 400 ms was not enough
  await page.waitForFunction(() => /9:00 pm/.test(document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot.querySelector('[data-act="time-done"]')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {});
  ok('a finger spinning the drum still chooses where it rests (152)', /Done: 9:00 pm/.test(await done()), await done());
  await page.close(); }

// 23. the footer (0.38.24, backlog 142): no ring on the section Settings opens on, Save rests while nothing has changed, and what runs on under the footer fades
{ const page = await open('look=glass&sheet=settings&pane=children');
  const r = await page.evaluate(() => { const s = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot, cur = s.querySelector('.snav [aria-current="page"]'), sv = s.querySelector('.sft [data-act="save"]'), p = s.querySelector('.spane');
    return { focused: s.activeElement === cur, ring: cur.matches(':focus-visible'), save: sv?.disabled && Number(getComputedStyle(sv).opacity), fade: /gradient/.test(getComputedStyle(p).maskImage || getComputedStyle(p).webkitMaskImage), over: p.scrollHeight > p.clientHeight }; });
  ok('Settings opens with the focus on its section, and no ring round it (142)', r.focused && !r.ring, r);
  ok('Save rests, dimmed, beside "All saved" (142)', r.save > 0 && r.save < 0.7, r);
  ok('the pane fades out above the footer when it runs on (142)', r.fade && r.over, r);
  await S(page).locator('button', { hasText: /^Middle$/ }).first().click().catch(() => {}); await page.waitForTimeout(250);
  const o = await S(page).locator('.sft [data-act="save"]').evaluate((b) => { b.getAnimations().forEach((a) => a.finish()); return [b.disabled, Number(getComputedStyle(b).opacity), b.getAnimations().map((a) => a.transitionProperty ?? a.animationName)]; });
  ok('once something changes Save is whole again (142)', o[0] === false && o[1] === 1, o);
  await page.close(); }

// 24. the style studio waits for the day's jobs, one rule for every child (0.38.31, the owner's bug of 23 Nov: it had followed each child's
// "One job at a time", so the eldest's opened with jobs left and his brother's did not). Settings, Rewards has the one switch
{ let page = await open('look=glass&sheet=settings&pane=rewards'); const sw = S(page).getByRole('switch', { name: 'Style studio opens once the day’s jobs are done' });
  ok('Settings, Rewards: the studio switch is there, on by default, for every child', (await sw.count()) === 1 && (await sw.getAttribute('aria-checked')) === 'true' && (await S(page).locator('[data-card="studio"]').innerText()).includes('the same for every child'));
  await sw.click(); await save(page);
  ok('switched off, it saves studio_after_jobs: false', await cfg(page, '(c) => c.studio_after_jobs') === false && await dashCard(page, '(c) => c.studio_after_jobs') === false, await cfg(page, '(c) => c.studio_after_jobs'));
  await sw.click(); await save(page);
  ok('switched on again, the key goes (the default)', await cfg(page, '(c) => c.studio_after_jobs') === undefined && await dashCard(page, '(c) => c.studio_after_jobs') === undefined);
  await page.close();
  // every child alike: the eldest with "One job at a time" off (the preview's default for him, as the house's eldest had it) and his brothers with it on
  const lock = async (qs) => { const p = await open('look=glass&page=kid&' + qs); const r = await p.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'), b = k.shadowRoot.querySelector('.studio'); return { left: k._block().todo.length, locked: b.hasAttribute('data-locked'), one: k.oneAtATime }; }); await p.close(); return r; };
  const on = [await lock('kid=0'), await lock('kid=1'), await lock('kid=2')], off = [await lock('kid=0&studiowait=0'), await lock('kid=1&studiowait=0'), await lock('kid=2&studiowait=0')];
  ok('with jobs left every child’s studio waits, whatever his “One job at a time” (the eldest’s is off)', on.every((r) => r.left > 0 && r.locked) && on[0].one === false && on[1].one === true, on);
  ok('switched off, every child’s studio opens with jobs left', off.every((r) => r.left > 0 && !r.locked), off);
  // and the eldest's own "One job at a time" switched on, on this screen, still changes only his list
  const p = await open('look=glass&page=kid&kid=0&studiowait=0', '16:20', ); await p.evaluate(() => { localStorage.setItem('family-hub-kid-riley', JSON.stringify({ focus: true })); }); await p.reload(); await p.waitForFunction('window.__ready === true'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); return { one: k.oneAtATime, locked: k.shadowRoot.querySelector('.studio').hasAttribute('data-locked') }; });
  ok('a child’s “One job at a time” no longer moves his studio', r.one === true && r.locked === false, r);
  await p.evaluate(() => localStorage.removeItem('family-hub-kid-riley')); await p.close(); }

// 25. a parent stays unlocked (0.38.32): Settings, the PIN pane sets the minutes (absent is the house's 5; the preview's 0 asks every time), and
// This screen has "A parent's own phone or tablet" (kept in this browser), never offered on the wall panel
{ let page = await open('look=glass&sheet=settings&pane=pin');
  const step = S(page).getByRole('button', { name: 'Minutes the panel stays unlocked after the PIN: more' });
  ok('the PIN pane offers the minutes, the preview at 0 ("Every time")', (await step.count()) === 1 && /Off: the PIN is asked for every time/.test(await S(page).locator('.srow', { hasText: 'Stays unlocked after the PIN' }).innerText()));
  for (let i = 0; i < 5; i++) await step.click();
  await save(page); await pin(page, '1234'); // the PIN section's own settings ask for the PIN (batch 1 of the full review)
  ok('five more and Save: pin_minutes leaves the config (5 is the default)', await cfg(page, '(c) => c.pin_minutes') === undefined && await dashCard(page, '(c) => c.pin_minutes') === undefined, await cfg(page, '(c) => c.pin_minutes'));
  await step.click(); await save(page); await pin(page, '1234');
  ok('six saves pin_minutes: 6', await cfg(page, '(c) => c.pin_minutes') === 6);
  await page.close();
  page = await open('look=glass&sheet=settings&pane=screen');
  const own = S(page).getByRole('switch', { name: 'This screen is a parent’s own: no PIN here' });
  ok('This screen offers "A parent’s own phone or tablet", off', (await own.count()) === 1 && (await own.getAttribute('aria-checked')) === 'false');
  await own.click(); await page.waitForTimeout(200); await pin(page, '1234'); // the switch asks (batch 1 of the full review)
  ok('switched on, it is kept in this browser, not in the config', await page.evaluate(() => localStorage.getItem('fh-parent-device')) === '1' && await cfg(page, '(c) => JSON.stringify(c).includes("parent-device")') === false && (await own.getAttribute('aria-checked')) === 'true');
  await own.click(); await page.waitForTimeout(200); // a parent's own screen: its strict pads pass
  ok('and off again', await page.evaluate(() => localStorage.getItem('fh-parent-device')) === null);
  await page.evaluate(() => localStorage.setItem('fh-wall', 'true')); await page.close();
  page = await open('look=glass&sheet=settings&pane=screen');
  ok('on the wall panel the switch is not offered', await S(page).getByRole('switch', { name: 'This screen is a parent’s own: no PIN here' }).count() === 0);
  await page.evaluate(() => localStorage.removeItem('fh-wall')); await page.close(); }

// 26. the PIN's own settings and the "This screen only" switches always ask (the full review's batch 1): inside the unlock window a write
// that changes the PIN section shows the strict pad, from whichever button it comes (Save, the unsaved-changes bar, the toast's Undo,
// "Restore an earlier version"), and so do the two switches. A window is opened, never assumed (&unlock=5 only sets the minutes): each line
// opens Settings through the cog and one right PIN and reads the open padlock first. Its own browser context, so earlier sections' versions
// and marks are not in its storage
{ const bctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Australia/Perth', locale: 'en-AU' });
  const openB = async (qs, time = '16:20') => { const page = await bctx.newPage(); page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
    await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(500); return page; };
  const viaCog = async (qs = '') => { const page = await openB(`look=glass&unlock=5${qs}`);
    await page.locator('family-hub-card header [data-act="more"]').click(); await page.waitForTimeout(350); await page.locator('family-hub-card .sheet[data-sheet="more"] [data-act="settings"]').click(); await page.waitForTimeout(300); if (await page.locator('fh-pin').count()) await pin(page, '1234'); await S(page).waitFor(); await page.waitForTimeout(300); return page; };
  const lockOpen = (page) => page.evaluate(() => /^Unlocked for parents/.test(document.querySelector('family-hub-card').shadowRoot.querySelector('header [data-act="lock"]')?.getAttribute('aria-label') ?? ''));
  const seen = (page) => page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('fh-pin')].filter((p) => !p.hasAttribute('data-pass')).length);
  const head = (page) => page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-pin')?.shadowRoot.querySelector('h2')?.textContent.trim() ?? '');
  // tolerant steps, so that every line still runs and reports on a build that shows no pad (the fail-first run on main)
  const saveB = async (page) => { const b = S(page).locator('.sft [data-act="save"]'); if (await b.isEnabled()) { await b.click(); await page.waitForTimeout(450); } };
  const pinB = async (page) => { if (await seen(page)) await pin(page, '1234'); };
  const cancel = async (page) => { if (await seen(page)) { await page.locator('fh-pin button[aria-label="Cancel"]').click(); await page.waitForTimeout(400); } };
  const sw = (page, name) => S(page).getByRole('switch', { name });
  const paneIs = (page) => S(page).locator('.snav [aria-current="page"]').getAttribute('data-pane');
  const meds = (page) => cfg(page, '(c) => c.meds_pin !== false');
  const heads = {};

  // the medicine switch, the minutes, Cancel, the toast's Undo, every PIN-section key, "Restore an earlier version", the unsaved-changes bar
  let page = await viaCog();
  const open1 = await lockOpen(page);
  await go(page, 'pin');
  await sw(page, 'PIN for recording medicine').click(); await saveB(page);
  heads.settings = await head(page);
  ok('a PIN-section save asks even when unlocked: the medicine switch off and Save show one visible pad, and the medicine PIN stays on', open1 && await seen(page) === 1 && await meds(page) === true, { open1, pads: await seen(page), on: await meds(page) });
  await cancel(page);
  ok('a PIN-section save asks even when unlocked: Cancel leaves Settings on the PIN section, the switch off in the draft and Save still waiting', open1 && await seen(page) === 0 && await paneIs(page) === 'pin' && await sw(page, 'PIN for recording medicine').getAttribute('aria-checked') === 'false' && await S(page).locator('.sft [data-act="save"]').isEnabled() && await meds(page) === true, { pane: await paneIs(page), state: await state(page), on: await meds(page) });
  // Escape on the pad is the pad's: Settings stays open, on its section, with the draft (Settings' own Escape would close it or ask to discard)
  await saveB(page); const escPad = await seen(page); if (escPad) { await page.keyboard.press('Escape'); await page.waitForTimeout(450); }
  ok('Escape on the pad over Settings cancels the pad only: Settings stays open on the PIN section, the draft unsaved and no question about it', open1 && escPad === 1 && await seen(page) === 0 && await S(page).count() === 1 && await paneIs(page) === 'pin' && await sw(page, 'PIN for recording medicine').getAttribute('aria-checked') === 'false' && await S(page).getByRole('alertdialog').count() === 0 && await meds(page) === true, { escPad, settings: await S(page).count(), on: await meds(page) });
  await saveB(page); await pinB(page);
  const off = await meds(page) === false;
  const undo = S(page).locator('.toast [data-act="undo"]');
  if (await undo.count()) { await undo.click(); await page.waitForTimeout(450); }
  ok('Undo of a PIN-section save asks: one visible pad, and the medicine PIN stays off until the PIN', open1 && off && await seen(page) === 1 && await meds(page) === false, { off, pads: await seen(page), on: await meds(page) });
  await cancel(page);
  const kept = await undo.count();
  ok('a cancelled Undo keeps its Undo: the toast still offers it, and nothing changed', open1 && kept === 1 && await meds(page) === false, { kept, on: await meds(page) });
  if (kept) { await undo.click(); await page.waitForTimeout(450); }
  await pinB(page);
  const back = await meds(page) === true;
  const more = S(page).getByRole('button', { name: 'Minutes the panel stays unlocked after the PIN: more' });
  for (let i = 0; i < 10; i++) await more.click();
  await saveB(page);
  ok('a PIN-section save asks even when unlocked: the minutes raised from 5 to 15 show one visible pad, and stay 5 until the PIN', open1 && back && await seen(page) === 1 && await cfg(page, '(c) => c.pin_minutes') === 5, { back, pads: await seen(page), mins: await cfg(page, '(c) => c.pin_minutes') });
  await pinB(page);
  const fifteen = await cfg(page, '(c) => c.pin_minutes') === 15;
  // the table: the moving keys and Ask's PIN after bedtime, each flipped and saved; then an earlier version whose medicine switch differs
  const table = [];
  for (const [name, read] of [['Numbers move on the PIN pad', '(c) => c.pin_shuffle !== false'], ['PIN for Ask after bedtime', '(c) => c.chat?.pin_after_bedtime !== false']]) {
    const was = await cfg(page, read);
    await sw(page, name).click(); await saveB(page);
    const r = { name, pads: await seen(page), same: await cfg(page, read) === was };
    await pinB(page); r.after = await cfg(page, read) !== was; table.push(r);
  }
  await go(page, 'advanced');
  const undoV = S(page).locator('[data-version]', { hasText: /undo/i }).first();
  await undoV.locator('[data-act="restore"]').click(); await page.waitForTimeout(150); await undoV.locator('[data-act="restore-yes"]').click(); await page.waitForTimeout(450);
  table.push({ name: 'Restore an earlier version', pads: await seen(page), same: await meds(page) === true, after: true });
  await cancel(page);
  ok('every PIN-section key asks: the moving keys, Ask after bedtime and an earlier version with the medicine PIN off each show one visible pad, nothing changed until the PIN', open1 && fifteen && table.length === 3 && table.every((r) => r.pads === 1 && r.same && r.after), table);
  // the unsaved-changes bar's Save
  await go(page, 'pin'); await sw(page, 'PIN for recording medicine').click(); await go(page, 'house');
  const bar = await S(page).getByRole('alertdialog', { name: 'Unsaved changes' }).count();
  await S(page).locator('.sft [data-act="save"]').click(); await page.waitForTimeout(450);
  ok('the unsaved-changes Save asks: one visible pad, and the medicine PIN stays on until the PIN', open1 && bar === 1 && await seen(page) === 1 && await meds(page) === true, { bar, pads: await seen(page), on: await meds(page) });
  await pinB(page);
  // guards (they pass on 0.38.57 too): another section's save; a new PIN typed with the right Current PIN
  await page.waitForTimeout(300); await go(page, 'house'); await S(page).getByLabel('What the family is called').fill('team'); await saveB(page);
  ok('another section’s save shows no visible pad (guard)', await seen(page) === 0 && await cfg(page, '(c) => c.family_name') === 'team', { pads: await seen(page) });
  await go(page, 'pin'); await S(page).getByLabel('Current PIN').fill('1234'); await S(page).getByLabel('New PIN', { exact: true }).fill('4721'); await S(page).getByLabel('New PIN again').fill('4721'); await saveB(page);
  ok('a new PIN typed with the right Current PIN shows no visible pad, and parent_pin is the new PIN (guard)', await seen(page) === 0 && await cfg(page, '(c) => c.parent_pin') === '4721', { pads: await seen(page) });
  await page.close();

  // a parent's own screen (question 1b's default): the PIN section saves with no pad, and no padlock shows (it has no window)
  page = await openB('look=glass'); await page.evaluate(() => localStorage.setItem('fh-parent-device', '1')); await page.close();
  page = await viaCog();
  await go(page, 'pin'); await sw(page, 'PIN for recording medicine').click(); await saveB(page);
  ok('a parent’s own screen saves the PIN section with no pad (guard)', await seen(page) === 0 && await meds(page) === false && !(await lockOpen(page)), { pads: await seen(page), on: await meds(page) });
  await page.evaluate(() => localStorage.removeItem('fh-parent-device')); await page.close();

  // the two "This screen only" switches
  page = await viaCog();
  const open2 = await lockOpen(page);
  await go(page, 'screen'); await sw(page, 'This screen is a parent’s own: no PIN here').click(); await page.waitForTimeout(300);
  heads.screen = await head(page);
  const ownBefore = await page.evaluate(() => localStorage.getItem('fh-parent-device')), pads2 = await seen(page);
  await pinB(page);
  const ownAfter = await page.evaluate(() => localStorage.getItem('fh-parent-device'));
  ok('the parent’s-own switch asks even when unlocked: one visible pad, the mark not set until the PIN, and set after it', open2 && pads2 === 1 && ownBefore === null && ownAfter === '1', { open2, pads2, ownBefore, ownAfter });
  await page.evaluate(() => localStorage.removeItem('fh-parent-device')); await page.close();
  page = await openB('look=glass'); await page.evaluate(() => localStorage.setItem('fh-wall', 'true')); await page.close();
  page = await viaCog('&trust=1');
  const open3 = await lockOpen(page);
  await go(page, 'screen'); await sw(page, 'This screen is the wall panel').click(); await page.waitForTimeout(300);
  const marks = await page.evaluate(() => [localStorage.getItem('fh-wall'), localStorage.getItem('fh-parent-device')]), pads3 = await seen(page);
  await pinB(page);
  const wallAfter = JSON.parse(await page.evaluate(() => localStorage.getItem('fh-wall') ?? 'false'));
  ok('the wall switch asks even when unlocked: one visible pad, the wall and parent’s-own marks unchanged until the PIN, and the wall mark off after it', open3 && pads3 === 1 && marks[0] === 'true' && marks[1] === null && wallAfter === false, { open3, pads3, marks, wallAfter });
  await page.evaluate(() => { localStorage.removeItem('fh-wall'); localStorage.removeItem('fh-parent-device'); }); await page.close();

  // the words (exact): the first row of "What the PIN guards", the hint under it, the medicine switch's hint and the pads' headings
  const fold = (t) => t.replace(/[‘’]/g, "'").replace(/ /g, ' ').replace(/\s+/g, ' ');
  page = await openB('look=glass&unlock=5&sheet=settings&pane=pin');
  const row = async () => fold(await S(page).locator('.srow', { hasText: 'Stays unlocked after the PIN' }).innerText());
  const on = await row();
  ok('the PIN section’s first row, medicine on: not "every parent control"; "Medicine, locks and doors, the settings on this page" (since batch 53) and "ask every time, except on a parent\'s own"', !on.includes('every parent control') && on.includes('Medicine, locks and doors, the settings on this page') && on.includes("ask every time, except on a parent's own"), on);
  await sw(page, 'PIN for recording medicine').click(); await page.waitForTimeout(200);
  const offRow = await row();
  ok('the PIN section’s first row, medicine off: "Locks and doors, the settings on this page" (since batch 53) and "ask every time", and no "Medicine"', offRow.includes('Locks and doors, the settings on this page') && offRow.includes('ask every time') && !offRow.includes('Medicine'), offRow);
  const hint = fold(await S(page).locator('.scard', { hasText: 'What the PIN guards' }).locator('.shint').last().innerText()), medRow = fold(await S(page).locator('.srow', { hasText: 'Recording medicine' }).innerText());
  ok('the hint reads "Behind the PIN, and open for", not "Always behind"; "Recording medicine" says "even while unlocked"', !hint.includes('Always behind') && hint.includes('Behind the PIN, and open for') && medRow.includes('even while unlocked'), { hint, medRow });
  ok('each new pad has its own heading: "Change the PIN settings?" and "Change this screen?"', heads.settings === 'Change the PIN settings?' && heads.screen === 'Change this screen?', heads);
  await page.close();
  await bctx.close(); }

// 27. the nightly artwork reads the private words (batch 3 of the December review): a save that changes what its automation would say rewrites it,
//     when it is there, and never switches it on
{ const page = await open('painted=1&sheet=settings&pane=house');
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'), id = 'automation.family_hub_nightly_art'; c.hass.states[id] = { entity_id: id, state: 'off', attributes: { friendly_name: 'Family Hub: nightly art' } }; c.hass = { ...c.hass }; window.__calls = []; });
  await page.waitForTimeout(300);
  const n = await S(page).locator('[data-f^="priv."]').count();
  await S(page).getByRole('button', { name: 'Add private word' }).click(); await page.waitForTimeout(250);
  await S(page).locator(`[data-f="priv.${n}"]`).fill('tuxedo'); await page.waitForTimeout(150);
  await save(page); await page.waitForTimeout(2200);
  const posted = await page.evaluate(() => (window.__calls ?? []).filter((c) => /^api\.POST config\/automation\/config\/family_hub_nightly_art$/.test(c)).length), body = await page.evaluate(() => window.__apiBody?.variables?.priv ?? null);
  ok('a save that adds a private word rewrites the nightly artwork’s automation, the word in it', posted === 1 && Array.isArray(body) && body.includes('tuxedo'), { posted, priv: body, state: await state(page) });
  ok('the nightly artwork switched off stays off after that save (guard)', await page.evaluate(() => document.querySelector('family-hub-card').hass.states['automation.family_hub_nightly_art'].state) === 'off' && await page.evaluate(() => !(window.__calls ?? []).some((c) => /automation\.turn_on/.test(c))));
  await page.close(); }

// ---- batch 23: Settings cannot write over points or the jar (R-099), the card's own checks and ranges (R-129), directions that name a
// real section (R-136), a removed reward keeps its place (R-102 in part), who may approve (R-019's sentence), and a Medicines save asks.
// Its own browser context, so earlier sections' versions and marks are not in its storage
{ const cctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Australia/Perth', locale: 'en-AU' });
  const openC = async (qs, time = '16:20') => { const page = await cctx.newPage(); page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
    await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(500); return page; };
  const fold = (t) => t.replace(/[‘’]/g, "'").replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const section = async (name, run) => { try { await run(); } catch (e) { ok(name, false, String(e).split('\n')[0]); } };
  // the card's own helpers, as the preview's configuration names them (each child's, the jar, the voice's count, the medicines')
  const OWN = `(c) => { const s = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '_'); const out = ['input_number.family_jar', c.voice?.count ?? 'input_number.fh_voice_chars'];
    for (const k of c.kids ?? []) { const x = s(k.id ?? k.name); out.push(k.points ?? 'input_number.' + x + '_points', 'input_number.' + x + '_lifetime_points', 'input_number.' + x + '_streak', 'input_number.' + x + '_grow'); }
    for (const m of c.meds ?? []) out.push('input_datetime.fh_med_' + m.id, 'input_text.fh_med_' + m.id + '_by'); return out; }`;

  // R-099: the picker under Screen brightness
  await section('the backlight picker offers lights and numbers only, none of the panel’s own helpers (a child’s, the jar, the voice count, a medicine’s)', async () => {
    const page = await openC('look=glass&unlock=5&sheet=settings&pane=screen');
    const own = await cfg(page, OWN), picks = await S(page).locator('[role="group"][aria-label="lights and numbers"] button[data-e]').evaluateAll((l) => l.map((b) => b.dataset.e));
    const bad = picks.filter((e) => own.includes(e) || !/^(light|number)\./.test(e));
    ok('the backlight picker offers lights and numbers only, none of the panel’s own helpers (a child’s, the jar, the voice count, a medicine’s)', picks.length > 0 && picks.some((e) => e.startsWith('light.')) && bad.length === 0, { offered: picks.length, first: picks.slice(0, 6), bad: bad.slice(0, 8) });
    await page.close(); });
  await section('a draft whose backlight is a child’s points helper is refused with a message, and the card refuses it too', async () => {
    const page = await openC('look=glass&unlock=5&sheet=settings&pane=screen');
    const pts = (await cfg(page, OWN))[2], was = await cfg(page, '(c) => c.art?.backlight ?? null');
    await page.evaluate((id) => { const s = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings'); s._edit((x) => { x.art = { ...(x.art ?? {}), backlight: id }; }); }, pts);
    await page.waitForTimeout(200); await save(page);
    const said = await state(page), now = await cfg(page, '(c) => c.art?.backlight ?? null'), dash = await saves(page);
    const card = await page.evaluate((id) => { const el = document.createElement('family-hub-card'), c = structuredClone(document.querySelector('family-hub-card')._config); c.art = { ...(c.art ?? {}), backlight: id }; try { el.setConfig(c); return 'taken'; } catch (e) { return String(e.message); } }, pts);
    ok('a draft whose backlight is a child’s points helper is refused with a message, and the card refuses it too', now === was && /backlight/.test(said) && /backlight/.test(card) && card !== 'taken', { said, card, now, saves: dash });
    await page.close(); });

  // R-129: the card's configError takes Settings' own checks and the ranges (the logic tester's 29: the thirtieth is not spelt out)
  const WRONG = [
    ['a reward costing -50', (c) => { c.kids[0].rewards = [{ name: 'Movie night', cost: -50 }]; }], ['a reward costing “fifty”', (c) => { c.kids[0].rewards = [{ name: 'Movie night', cost: 'fifty' }]; }],
    ['a jar target of 0', (c) => { c.jar = { ...(c.jar ?? {}), target: 0 }; }], ['a jar target of -10', (c) => { c.jar = { ...(c.jar ?? {}), target: -10 }; }], ['a jar target of “lots”', (c) => { c.jar = { ...(c.jar ?? {}), target: 'lots' }; }],
    ['term_points -5', (c) => { c.jar = { ...(c.jar ?? {}), term_points: -5 }; }], ['star 0', (c) => { c.kids[0].star = 0; }], ['star -5', (c) => { c.kids[0].star = -5; }],
    ['a morning that ends before it starts', (c) => { c.morning = { start: '08:00', end: '07:00' }; }], ['a morning that starts at 25:00', (c) => { c.morning = { start: '25:00', end: '08:45' }; }],
    ['a leaving time after the window', (c) => { c.morning = { start: '06:30', end: '08:45', leave_by: '09:30' }; }],
    ['idle_seconds -5', (c) => { c.idle_seconds = -5; }], ['idle_seconds “abc”', (c) => { c.idle_seconds = 'abc'; }], ['idle_seconds 1', (c) => { c.idle_seconds = 1; }],
    ['music_home_seconds 0', (c) => { c.music_home_seconds = 0; }], ['music_home naming a light', (c) => { c.music_home = ['light.kitchen']; }],
    ['a term that ends before it starts', (c) => { c.school_terms = [['2027-04-02', '2027-01-27']]; }], ['a term written 3/12/2026', (c) => { c.school_terms = [['3/12/2026', '2026-12-18']]; }],
    ['bins day 9', (c) => { c.bins = { ...(c.bins ?? {}), day: 9 }; }], ['a medicine at 25:99', (c) => { c.meds = [{ id: 'a_dose', label: 'A dose', time: '25:99' }]; }],
    ['a bedtime of “late”', (c) => { c.kids[0].bedtime = 'late'; }], ['two children with one name', (c) => { c.kids[1].name = c.kids[0].name; }],
    ['quiet hours “soon”', (c) => { c.quiet = { ...(c.quiet ?? {}), start: 'soon' }; }], ['pin_minutes 2.5', (c) => { c.pin_minutes = 2.5; }], ['pin_minutes NaN', (c) => { c.pin_minutes = NaN; }],
    ['weekly 0.5', (c) => { c.kids[0].rewards = [{ name: 'Screen time', cost: 30, weekly: 0.5 }]; }],
    ['a calendar that does not exist', (c) => { c.calendars = [...(c.calendars ?? []), { entity: 'calendar.nowhere', colour: 1 }]; }], ['a list that does not exist', (c) => { c.reminders = 'todo.nowhere'; }], ['a weather entity that does not exist', (c) => { c.weather = 'weather.nowhere'; }]];
  const ENTITY = new Set(['a calendar that does not exist', 'a list that does not exist', 'a weather entity that does not exist']);
  const ACCEPTED = [['idle_seconds 0', (c) => { c.idle_seconds = 0; }], ['idle_seconds 10', (c) => { c.idle_seconds = 10; }], ['idle_seconds 600', (c) => { c.idle_seconds = 600; }],
    ['music_home_seconds 5', (c) => { c.music_home_seconds = 5; }], ['music_home_seconds 600', (c) => { c.music_home_seconds = 600; }], ['star 1', (c) => { c.kids[0].star = 1; }], ['the preview’s own configuration', () => {}],
    // values a hand-written configuration holds today, which must not start blanking the panel
    ['a backlight that is a number the family made (not the panel’s own)', (c) => { c.art = { ...(c.art ?? {}), backlight: 'input_number.wall_brightness' }; }],
    ['a child leaving at 08:50 where no morning end is written', (c) => { delete c.morning; c.kids[0].leave_by = '08:50'; }],
    ['a night written with seconds', (c) => { c.night = { start: '21:00:00', end: '06:30:00' }; }], ['a term stored as full ISO times (an unquoted date in the YAML editor)', (c) => { c.school_terms = [['2027-01-27T00:00:00.000Z', '2027-04-02T00:00:00.000Z']]; }],
    ['a moment with only a uri', (c) => { c.music_moments = [{ name: 'Dinner', uri: 'library://playlist/1' }]; }], ['a jar with only term_points', (c) => { c.jar = { term_points: 50 }; }]];
  // each row: Settings' save check (what Save runs first: the draft, with Home Assistant's states) and the card's own (setConfig); the three
  // rows about Home Assistant's entities are Settings' only (the card never refuses for an entity that is slow to appear)
  const judge = (page, rows) => page.evaluate((rows) => { const card = document.querySelector('family-hub-card'), s = card.shadowRoot.querySelector('fh-settings');
    return rows.map(([name, f]) => { const c = structuredClone(card._config); (0, eval)(`(${f})`)(c); const keep = s._draft; s._draft = c; const set = s._next(); s._draft = keep;
      let cardSaid = 'taken'; try { document.createElement('family-hub-card').setConfig(c); } catch (e) { cardSaid = String(e.message); }
      return { name, settings: typeof set === 'string' ? set : 'taken', card: cardSaid }; }); }, rows.map(([n, f]) => [n, String(f)]));
  await section('every wrong value in the table is refused by Settings’ save, and by the card itself except the three missing entities (29 rows)', async () => {
    const page = await openC('look=glass&unlock=5&sheet=settings&pane=advanced');
    const got = await judge(page, WRONG), missed = got.filter((r) => r.settings === 'taken' || (!ENTITY.has(r.name) && r.card === 'taken'));
    ok('every wrong value in the table is refused by Settings’ save, and by the card itself except the three missing entities (29 rows)', got.length === 29 && missed.length === 0, missed.length ? missed : `${got.length} refused`);
    const ends = await judge(page, ACCEPTED), refused = ends.filter((r) => r.settings !== 'taken' || r.card !== 'taken');
    ok('each range’s two ends, the preview’s own configuration and six hand-written values are accepted by both (guard)', ends.length === 13 && refused.length === 0, refused.length ? refused : 'all taken');
    // a calendar the saved configuration already names, since removed from Home Assistant, is the YAML's to change: it stops no other save
    const other = await page.evaluate(() => { const card = document.querySelector('family-hub-card'), s = card.shadowRoot.querySelector('fh-settings'), c = structuredClone(card._config);
      c.calendars = [...(c.calendars ?? []), { entity: 'calendar.gone', colour: 1 }]; card.setConfig(c); s.config = card._config; const d = structuredClone(c); d.kids[0].bedtime = '19:30'; const keep = s._draft; s._draft = d; const r = s._next(); s._draft = keep; return typeof r === 'string' ? r : 'taken'; });
    ok('a calendar already in the saved configuration but gone from Home Assistant does not stop another save (guard)', other === 'taken', other);
    await page.close(); });

  // R-136: every direction a person can read names one of the thirteen sections, or its sentence begins "In Home Assistant:". A rule over the
  // source's strings (comments left out), not a search for a few words
  await section('every direction to a Settings section names a real one, or begins “In Home Assistant:”; a direction to press a control finds it in that section', async () => {
    const SECTIONS = ['Children', 'Rewards', 'Mornings', 'Medicines', 'Household', 'Screen', 'Sound and music', 'Artwork', 'Phones and alerts', 'House info', 'PIN', 'Health', 'Advanced'];
    const SRC = path.join(ROOT, 'src'), bad = [], presses = [];
    const stem = (w) => w.toLowerCase().replace(/s$/, '');
    const RETIRED = ['House', 'Pictures', 'Music', 'People and safety', 'Morning', 'This screen', 'Devices'];
    for (const f of fs.readdirSync(SRC, { recursive: true }).filter((x) => String(x).endsWith('.ts'))) {
      fs.readFileSync(path.join(SRC, String(f)), 'utf8').split('\n').forEach((raw, i) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(raw)) return;
        const line = raw.replace(/\/\*.*?\*\//g, '').replace(/(^|\s)\/\/\s.*$/, '').replace(/\bwhat: '[^']*'/g, '');
        const where = `${f}:${i + 1}`, inHa = (at) => { const before = line.slice(0, at), cut = Math.max(before.lastIndexOf('. '), before.lastIndexOf('>'), before.lastIndexOf("'"), before.lastIndexOf('`')); return /^\s*In Home Assistant:/.test(before.slice(cut + 1)) || /In Home Assistant:[^.]*$/.test(before.slice(cut + 1)); };
        const named = (at) => SECTIONS.find((s) => line.startsWith(s, at) && !/[A-Za-z]/.test(line[at + s.length] ?? ''));
        for (const m of line.matchAll(/Settings(?:, | → | -> )(?:then )?(?=[A-Z])|\b[Uu]nder (?=[A-Z])/g)) { const at = m.index + m[0].length, s = named(at);
          if (!s && !inHa(m.index)) bad.push(`${where} “${line.slice(m.index, at + 24)}”`);
          const p = /^[^.]*?, press “([^”]+)”/.exec(line.slice(at)); if (s && p) presses.push({ where, section: s, control: p[1] }); }
        for (const m of line.matchAll(/ \(([A-Z][a-z]+(?: [a-z]+)*)\)/g)) { const w = m[1].split(' ')[0];
          if ((SECTIONS.some((s) => stem(s.split(' ')[0]) === stem(w)) || RETIRED.includes(m[1])) && !SECTIONS.includes(m[1])) bad.push(`${where} “(${m[1]})”`); }
      });
    }
    // the controls those directions name, in their sections: the preview set up so each is drawn (the digest's and approvals' phones chosen
    // with nothing yet in Home Assistant, the nightly artwork's automation there, the eldest's cues switched on with nothing in Home Assistant)
    const PANE = { Artwork: 'pictures', 'Phones and alerts': 'people', Children: 'children' }, missing = [];
    for (const pr of presses) {
      const page = await openC(`look=glass&painted=1&cues=1&digest=1&approve=1&unlock=5&sheet=settings&pane=${PANE[pr.section] ?? 'advanced'}`);
      await page.evaluate(() => { const c = document.querySelector('family-hub-card'), id = 'automation.family_hub_nightly_art'; c.hass.states[id] = { entity_id: id, state: 'on', attributes: { friendly_name: 'Family Hub: nightly art' } }; c.hass = { ...c.hass }; });
      await page.waitForTimeout(600);
      const words = await S(page).locator('.sbody button, main button, button').evaluateAll((l) => l.map((b) => b.textContent.trim()));
      if (!words.includes(pr.control)) missing.push(`${pr.where}: “${pr.control}” not in ${pr.section}`);
      await page.close(); }
    ok('every direction to a Settings section names a real one, or begins “In Home Assistant:”; a direction to press a control finds it in that section', bad.length === 0 && missing.length === 0 && presses.length >= 3, bad.length || missing.length ? { bad, missing } : `${presses.length} controls found`);
  });

  // R-102, one part: a removed reward leaves "Removed" with an Undo in its place for eight seconds, so a double tap on a bin removes one
  await section('a double tap on a reward’s bin removes one reward: “Removed” and Undo stand in its place for 8 s, and Undo puts it back', async () => {
    const page = await openC('look=glass&unlock=5&sheet=settings&pane=rewards');
    const names = () => S(page).locator('.scard[data-list] [data-reward] input[data-f$=".name"]').evaluateAll((l) => l.map((i) => i.value));
    const before = await names(), bin = await S(page).locator('.scard[data-list] [data-reward="0"] button.bad').boundingBox();
    await page.mouse.click(bin.x + bin.width / 2, bin.y + bin.height / 2); await page.waitForTimeout(120); await page.mouse.click(bin.x + bin.width / 2, bin.y + bin.height / 2); await page.waitForTimeout(250);
    const after = await names(), row = fold(await S(page).locator('[data-gone]').innerText().catch(() => ''));
    await page.clock.runFor(4000); const at4 = await S(page).locator('[data-gone]').count();
    await page.clock.runFor(4200); await page.waitForTimeout(150); const at8 = await S(page).locator('[data-gone]').count();
    ok('a double tap on a reward’s bin removes one reward: “Removed” and Undo stand in its place, still there at 4 s and gone after 8 s', after.length === before.length - 1 && after[0] === before[1] && /^Undo Removed: /.test(row) && row.includes(before[0]) && at4 === 1 && at8 === 0, { before, after, row, at4, at8 });
    const p2 = await openC('look=glass&unlock=5&sheet=settings&pane=rewards'); const n2 = () => S(p2).locator('.scard[data-list] [data-reward] input[data-f$=".name"]').evaluateAll((l) => l.map((i) => i.value));
    const b2 = await n2(); await S(p2).locator('.scard[data-list] [data-reward="1"] button.bad').click(); await p2.waitForTimeout(200); await S(p2).locator('[data-act="reward-undo"]').click(); await p2.waitForTimeout(200);
    ok('Undo puts the removed reward back in its own place', JSON.stringify(await n2()) === JSON.stringify(b2), { before: b2, after: await n2() });
    await S(p2).locator('.scard[data-list] [data-reward="1"] button.bad').click(); await p2.waitForTimeout(200); await S(p2).locator('.sft [data-act="discard"]').click(); await p2.waitForTimeout(250);
    ok('Discard puts the reward back and takes the “Removed” row away, so its Undo cannot add it twice', JSON.stringify(await n2()) === JSON.stringify(b2) && await S(p2).locator('[data-gone]').count() === 0, { after: await n2(), rows: await S(p2).locator('[data-gone]').count() });
    await page.close(); await p2.close(); });

  // R-019's sentence: under the phones that approve, who may approve and how many phones are listed
  await section('under the approving phones: “List only a parent’s own phone…” and how many are listed', async () => {
    const page = await openC('look=glass&unlock=5&sheet=settings&pane=people');
    const one = fold(await S(page).locator('[data-card="approve"] [data-ap-who]').innerText().catch(() => ''));
    await S(page).locator('[data-card="approve"] [data-ap]').evaluateAll((l) => l.find((b) => b.getAttribute('aria-pressed') === 'false')?.click()); await page.waitForTimeout(250);
    const two = fold(await S(page).locator('[data-card="approve"] [data-ap-who]').innerText().catch(() => '')), n = (await cfg(page, '(c) => c.approve?.notify?.length ?? 0'));
    ok('under the approving phones: “List only a parent’s own phone. Anyone who can unlock a listed phone can approve.” and how many are listed', one === `List only a parent's own phone. Anyone who can unlock a listed phone can approve. ${n ? `${n} ${n === 1 ? 'phone is' : 'phones are'} listed.` : 'No phone is listed.'}` && two.endsWith(`${n + 1} ${n + 1 === 1 ? 'phone is' : 'phones are'} listed.`), { one, two, n });
    await page.close(); });

  // a Medicines save asks even when unlocked: removing a daily medicine, moving its time or changing whose it is shows the strict pad
  await section('a Medicines save asks even when unlocked', async () => {
    const viaCog = async () => { const page = await openC('look=glass&unlock=5');
      await page.locator('family-hub-card header [data-act="more"]').click(); await page.waitForTimeout(350); await page.locator('family-hub-card .sheet[data-sheet="more"] [data-act="settings"]').click(); await page.waitForTimeout(300); if (await page.locator('fh-pin').count()) await pin(page, '1234'); await S(page).waitFor(); await page.waitForTimeout(300); return page; };
    const lockOpen = (page) => page.evaluate(() => /^Unlocked for parents/.test(document.querySelector('family-hub-card').shadowRoot.querySelector('header [data-act="lock"]')?.getAttribute('aria-label') ?? ''));
    const seen = (page) => page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('fh-pin')].filter((p) => !p.hasAttribute('data-pass')).length);
    const saveC = async (page) => { const b = S(page).locator('.sft [data-act="save"]'); if (await b.isEnabled()) { await b.click(); await page.waitForTimeout(450); } };
    const meds = (page) => cfg(page, '(c) => JSON.stringify(c.meds)');
    const rows = [];
    for (const [name, change, asks] of [
      ['the daily medicine removed', async (page) => { await S(page).locator('[data-med="0"] button.bad').first().click(); }, true],
      ['its time moved', async (page) => { await dial(page, S(page).locator('[data-med="0"] .stime').first(), 1, 0); }, true],
      ['its child changed', async (page) => { await S(page).locator('[data-med="0"] .schips button[aria-pressed="false"]').first().click(); }, true],
      ['its name retyped (guard)', async (page) => { await S(page).locator('[data-med="0"] input').first().fill('Morning tablet'); }, false],
      ['its child renamed in Children (guard)', async (page) => { await go(page, 'children'); await S(page).locator('[data-f="kid.0.name"]').fill('Rory'); await page.waitForTimeout(150); await go(page, 'medicines'); }, false]]) {
      const page = await viaCog(), open = await lockOpen(page); await go(page, 'medicines');
      const was = await meds(page); await change(page); await page.waitForTimeout(200); await saveC(page);
      const pads = await seen(page), same = await meds(page) === was, head = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-pin')?.shadowRoot.querySelector('h2')?.textContent.trim() ?? '');
      let after = null; if (pads) { await pin(page, '1234'); await page.waitForTimeout(300); after = await meds(page) !== was; }
      rows.push({ name, open, pads, same, head, after, ok: open && (asks ? pads === 1 && same && after === true && head === 'Change the daily medicines?' : pads === 0 && !same) });
      await page.close(); }
    ok('a Medicines save asks even when unlocked: removed, its time moved or its child changed each show one visible pad (“Change the daily medicines?”), nothing changed until the PIN', rows.slice(0, 3).every((r) => r.ok), rows.slice(0, 3));
    ok('a medicine’s name retyped and saved shows no pad (guard)', rows[3].ok, rows[3]);
    ok('a child renamed (his medicine follows him) shows no medicine pad (guard)', rows[4].ok, rows[4]);
  });
  await cctx.close(); }
// ---- end batch 23 ----
// ---- batch 70 (the points plan): the job editor's day rules, and practice's points ----
{ const pg = await open('look=glass&sheet=settings&pane=children&stab=jobs');
  const last = (re) => pg.evaluate((src) => window.__calls.filter((c) => new RegExp(src).test(c)).pop() ?? '', re);
  const days = S(pg).getByRole('group', { name: 'Which days' });
  try {
    // practice: points can be set, and a day rule chosen
    await S(pg).getByRole('button', { name: 'Change Clarinet practice 15 min' }).click(); await pg.waitForTimeout(200);
    await S(pg).getByRole('button', { name: 'Points: more' }).click(); await S(pg).getByRole('button', { name: 'Points: more' }).click();
    await days.getByRole('button', { name: 'School days' }).click(); await S(pg).locator('[data-act="job-save"]').click(); await pg.waitForTimeout(600);
    const grow = await last('^todo\\.update_item');
    ok('70: practice has a Points row; “School days” writes @school: “+10 @grow @after … @school”', /"description":"\+10 @grow @after @school/.test(grow), grow);
    // read back: the same job opens on School days, with its 10 points
    await S(pg).getByRole('button', { name: 'Change Clarinet practice 15 min' }).click(); await pg.waitForTimeout(300);
    const back = { rule: await days.locator('button[aria-pressed="true"]').innerText(), pts: await S(pg).getByRole('group', { name: 'Points' }).locator('output').innerText() };
    await S(pg).locator('[data-act="job-cancel"]').click();
    ok('70: the job editor reads the rule back (School days, 10 points)', back.rule === 'School days' && back.pts === '10', back);
    // once a week, from Saturday
    await S(pg).locator('[data-act="job-add"]').click(); await pg.waitForTimeout(200); await pg.keyboard.type('Vacuum the hall');
    await days.getByRole('button', { name: 'Once a week, from …' }).click(); await pg.waitForTimeout(150);
    const from = await S(pg).getByRole('group', { name: 'Once a week, from' }).locator('button[aria-pressed="true"]').innerText();
    await S(pg).getByRole('group', { name: 'Once a week, from' }).getByRole('button', { name: 'Sun' }).click(); await S(pg).getByRole('group', { name: 'Once a week, from' }).getByRole('button', { name: 'Sat' }).click();
    await S(pg).locator('[data-act="job-save"]').click(); await pg.waitForTimeout(600);
    const wk = await last('^todo\\.add_item');
    ok('70: “Once a week, from …” starts on Saturday and writes “@weekly:sat”', from === 'Sat' && /"item":"Vacuum the hall","description":"\+10 @job @weekly:sat"/.test(wk), { from, wk });
    // on these days: Monday is chosen to start with; adding Thursday writes both; the last day cannot be taken away
    await S(pg).locator('[data-act="job-add"]').click(); await pg.waitForTimeout(200); await pg.keyboard.type('Water the pots');
    await days.getByRole('button', { name: 'On these days' }).click(); await pg.waitForTimeout(150);
    const pick = S(pg).getByRole('group', { name: 'On these days' });
    await pick.getByRole('button', { name: 'Thursday' }).click(); await pick.getByRole('button', { name: 'Friday' }).click(); await pick.getByRole('button', { name: 'Friday' }).click();
    await S(pg).locator('[data-act="job-save"]').click(); await pg.waitForTimeout(600);
    const rota = await last('^todo\\.add_item');
    ok('70: “On these days” writes the days chosen, in week order: “@days:mon,thu”', /"item":"Water the pots","description":"\+10 @job @days:mon,thu"/.test(rota), rota);
    // back to every day: the rule is taken off, the rest of the line kept
    await S(pg).getByRole('button', { name: 'Change Clarinet practice 15 min' }).click(); await pg.waitForTimeout(200);
    await days.getByRole('button', { name: 'Every day' }).click(); await S(pg).locator('[data-act="job-save"]').click(); await pg.waitForTimeout(600);
    const every = await last('^todo\\.update_item');
    ok('70: “Every day” takes the rule off and keeps the rest (“+10 @grow @after”, no @school)', /"description":"\+10 @grow @after"/.test(every) && !/@school/.test(every), every);
  } catch (e) { ok(`70: the job editor's day rules (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 100)})`, false); }
  await pg.close(); }
// ---- end batch 70 ----

// ---- batch days-in-term (0.39.27): "On these days" can be "Not in the holidays" ----
{ const pg = await open('look=glass&sheet=settings&pane=children&stab=jobs');
  const last = (re) => pg.evaluate((src) => window.__calls.filter((c) => new RegExp(src).test(c)).pop() ?? '', re);
  const days = S(pg).getByRole('group', { name: 'Which days' }), term = S(pg).locator('[data-term]');
  try {
    await S(pg).getByRole('button', { name: 'Change Clarinet practice 15 min' }).click(); await pg.waitForTimeout(200);
    const before = await term.count(); await days.getByRole('button', { name: 'On these days' }).click(); await pg.waitForTimeout(150);
    const offered = await term.locator('button').allInnerTexts(), first = await term.locator('button[aria-pressed="true"]').innerText();
    await S(pg).locator('[data-days]').getByRole('button', { name: 'Wednesday' }).click(); await term.getByRole('button', { name: 'Not in the holidays' }).click(); await pg.waitForTimeout(150);
    const hint = (await pg.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot.querySelector('.sform').textContent)).replace(/\s+/g, ' ');
    await S(pg).locator('[data-act="job-save"]').click(); await pg.waitForTimeout(600); const wrote = await last('^todo\\.update_item');
    ok('days in term: “On these days” offers “All year” (chosen) and “Not in the holidays”; Monday and Wednesday with the second writes “@days:mon,wed @school” and says so', before === 0 && offered.join('|') === 'All year|Not in the holidays' && first === 'All year' && /@days:mon,wed @school/.test(wrote) && /Only on Monday and Wednesday, and only on school days/.test(hint), { before, offered, first, wrote: wrote.slice(0, 200), hint: (/Only on[^.]*\./.exec(hint) ?? [''])[0] });
    await S(pg).getByRole('button', { name: 'Change Clarinet practice 15 min' }).click(); await pg.waitForTimeout(300);
    const back = { rule: (await days.locator(':scope > .seg button[aria-pressed="true"], :scope .sctl > .seg:first-child button[aria-pressed="true"]').first().innerText().catch(() => '')), term: await term.locator('button[aria-pressed="true"]').innerText().catch(() => ''), on: await S(pg).locator('[data-days] button[aria-pressed="true"]').allInnerTexts() };
    const tag = await pg.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot.querySelectorAll('[data-rule]')].map((e) => e.textContent.trim()).filter((t) => /school days/.test(t)));
    await term.getByRole('button', { name: 'All year' }).click(); await S(pg).locator('[data-act="job-save"]').click(); await pg.waitForTimeout(600); const plain = await last('^todo\\.update_item');
    ok('days in term: the editor reads it back (Mon and Wed, “Not in the holidays”); “All year” writes the days alone again', back.term === 'Not in the holidays' && back.on.join('|') === 'Mon|Wed' && /@days:mon,wed(?! @school)/.test(plain), { back, tag, plain: plain.slice(0, 200) });
  } catch (e) { ok(`days in term: Settings (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 120)})`, false); }
  await pg.close(); }
// ---- end batch days-in-term ----

// ---- batch 72 (the points plan): "Routine first", and a job that never waits ----
{ const pg = await open('look=glass&sheet=settings&pane=children&first=1');
  try {
    // the switch: on with nothing set (&first=1: the preview's children otherwise have it off); off writes routine_first: false; on again takes the key away
    const sw = S(pg).getByRole('switch', { name: 'Routine first' }), was = await sw.getAttribute('aria-checked');
    await sw.click(); await pg.waitForTimeout(150); await save(pg); const off = await cfg(pg, '(c) => c.kids[0].routine_first');
    await sw.click(); await pg.waitForTimeout(150); await save(pg); const on = await cfg(pg, '(c) => "routine_first" in c.kids[0]');
    ok('72: Settings, Children has “Routine first”, on with nothing set; off saves `routine_first: false`, on again takes it away', was === 'true' && off === false && on === false, { was, off, on });
  } catch (e) { ok(`72: Routine first (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 100)})`, false); }
  await pg.close(); }
{ const pg = await open('look=glass&sheet=settings&pane=children&stab=jobs');
  const last = (re) => pg.evaluate((src) => window.__calls.filter((c) => new RegExp(src).test(c)).pop() ?? '', re);
  try {
    // a job: "Before the routine" writes @open and reads back; a routine has no such row
    await S(pg).getByRole('button', { name: 'Change Set the table' }).click(); await pg.waitForTimeout(200);
    const row = await S(pg).getByRole('switch', { name: 'Before the routine' }).getAttribute('aria-checked');
    await S(pg).getByRole('switch', { name: 'Before the routine' }).click(); await S(pg).locator('[data-act="job-save"]').click(); await pg.waitForTimeout(600);
    const w = await last('^todo\\.update_item');
    const tag = await S(pg).getByRole('button', { name: 'Change Set the table' }).locator('[data-open]').count();
    await S(pg).getByRole('button', { name: 'Change Set the table' }).click(); await pg.waitForTimeout(200);
    const back = await S(pg).getByRole('switch', { name: 'Before the routine' }).getAttribute('aria-checked'); await S(pg).locator('[data-act="job-cancel"]').click();
    await S(pg).getByRole('button', { name: 'Change Homework' }).click(); await pg.waitForTimeout(200);
    const routine = await S(pg).getByRole('switch', { name: 'Before the routine' }).count(); await S(pg).locator('[data-act="job-cancel"]').click();
    ok('72: the job editor’s “Before the routine” writes `@open` (“+10 @job @after @open”), its list shows “Any time”, it reads back on, and a routine has no such switch',
      row === 'false' && /"description":"\+10 @job @after @open"/.test(w) && tag === 1 && back === 'true' && routine === 0, { row, w, tag, back, routine });
  } catch (e) { ok(`72: Before the routine (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 100)})`, false); }
  await pg.close(); }
// ---- end batch 72 ----
// ---- batch 73: which of a child's ticks wait for a parent ----
// (rewritten in batch 78: the three-way choice is now a card of switches; the older words still read)
{ const pg = await open('look=glass&sheet=settings&pane=children');
  try {
    const card = S(pg).locator('[data-card="signoff"]'), was = await card.getByRole('switch', { name: 'Family jobs' }).getAttribute('aria-checked');
    await card.getByRole('switch', { name: 'Family jobs' }).click({ timeout: 3000 }); await pg.waitForTimeout(150); await save(pg); const jobs = await cfg(pg, '(c) => JSON.stringify(c.kids[0].sign_off)');
    await S(pg).locator('[data-card="signoff"]').getByRole('switch', { name: 'Family jobs' }).click(); await pg.waitForTimeout(150); await save(pg); const gone = await cfg(pg, '(c) => "sign_off" in c.kids[0]');
    ok('73 (rewritten for 78): Settings, Children has “Ticks that wait for a parent” (nothing on with nothing set); Family jobs saves it, and off again takes the key away', was === 'false' && jobs === '{"routine":false,"practice":false,"jobs":true}' && gone === false, { was, jobs, gone });
  } catch (e) { ok(`73: Jobs that wait for a parent (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 100)})`, false); }
  await pg.close(); }
// ---- end batch 73 ----
// ---- batch 78 (the owner's ask of 20 Dec): a parent says yes to what earns, per section or per item ----
{ const pg = await open('look=glass&sheet=settings&pane=children');
  const sw = (n) => S(pg).locator('[data-card="signoff"]').getByRole('switch', { name: n, exact: true });
  const on = async () => Object.fromEntries(await Promise.all(['Everything that earns', 'Routines', 'Practice', 'Family jobs'].map(async (n) => [n, await sw(n).getAttribute('aria-checked', { timeout: 3000 })])));
  try {
    const was = await on();
    await sw('Everything that earns').click({ timeout: 3000 }); await pg.waitForTimeout(150); const all = await on(); await save(pg); const v1 = await cfg(pg, '(c) => JSON.stringify(c.kids[0].sign_off)');
    await sw('Practice').click(); await pg.waitForTimeout(150); const two = await on(); await save(pg); const v2 = await cfg(pg, '(c) => JSON.stringify(c.kids[0].sign_off)');
    await sw('Routines').click(); await sw('Family jobs').click(); await pg.waitForTimeout(150); await save(pg); const gone = await cfg(pg, '(c) => "sign_off" in c.kids[0]');
    ok('78: Settings, Children: “Ticks that wait for a parent” has Everything that earns, Routines, Practice and Family jobs, all off with nothing set; Everything that earns turns all three on and saves `sign_off` as { routine, practice, jobs }; Practice off then reads Everything that earns off; all off takes the key away',
      Object.values(was).every((x) => x === 'false') && Object.values(all).every((x) => x === 'true') && v1 === '{"routine":true,"practice":true,"jobs":true}'
      && two['Everything that earns'] === 'false' && two.Practice === 'false' && v2 === '{"routine":true,"practice":false,"jobs":true}' && gone === false, { was, all, v1, two, v2, gone });
  } catch (e) { ok(`78: the section switches (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 100)})`, false); }
  await pg.close(); }
{ const pg = await open('look=glass&sheet=settings&pane=children&so=0:jobs');
  const sw = (n) => S(pg).locator('[data-card="signoff"]').getByRole('switch', { name: n, exact: true });
  try {
    const read = await Promise.all(['Routines', 'Practice', 'Family jobs'].map((n) => sw(n).getAttribute('aria-checked', { timeout: 3000 })));
    // nothing changed: the draft is the saved config ("All saved") and the word is still "jobs"
    const idle = await state(pg), kept = await cfg(pg, '(c) => JSON.stringify(c.kids[0].sign_off)');
    await sw('Routines').click(); await pg.waitForTimeout(150); const dirty = await state(pg); await save(pg); const v = await cfg(pg, '(c) => JSON.stringify(c.kids[0].sign_off)');
    ok('78: a child on the older “jobs” reads as Family jobs on (Routines and Practice off) and keeps its word until a switch is changed (Settings reads “All saved” with nothing changed); Routines on then writes the object form', read.join() === 'false,false,true' && /All saved/.test(idle) && !/All saved/.test(dirty) && kept === '"jobs"' && v === '{"routine":true,"practice":false,"jobs":true}', { read, idle, dirty, kept, v });
  } catch (e) { ok(`78: the older words in Settings (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 100)})`, false); }
  await pg.close(); }
{ const pg = await open('look=glass&sheet=settings&pane=children&stab=jobs');
  const last = (re) => pg.evaluate((src) => window.__calls.filter((c) => new RegExp(src).test(c)).pop() ?? '', re);
  const edit = async (choice) => { await S(pg).getByRole('button', { name: 'Change Set the table' }).click({ timeout: 3000 }); await pg.waitForTimeout(200);
    const was = await S(pg).getByRole('group', { name: 'Waits for a parent' }).locator('[aria-pressed="true"]').innerText({ timeout: 3000 });
    await S(pg).getByRole('group', { name: 'Waits for a parent' }).getByRole('button', { name: choice, exact: true }).click(); await S(pg).locator('[data-act="job-save"]').click(); await pg.waitForTimeout(600);
    return { was, w: /"description":"([^"]*)"/.exec(await last('^todo\\.update_item'))?.[1] ?? '', ask: await S(pg).getByRole('button', { name: 'Change Set the table' }).locator('[data-ask]').count(), noask: await S(pg).getByRole('button', { name: 'Change Set the table' }).locator('[data-noask]').count() }; };
  try {
    const a = await edit('Always'), n = await edit('Never'), b = await edit('As his setting');
    // (the review) beside the other tags: written in the editor's order, the paid mark kept at the end, nothing lost or doubled
    await pg.evaluate(async () => { const h = document.querySelector('family-hub-card').hass, l = 'todo.riley_chores', it = (await h.callWS({ type: 'todo/item/list', entity_id: l })).items.find((i) => i.summary === 'Set the table');
      await h.callService('todo', 'update_item', { item: it.uid, description: '+10 @job @after @days:mon,thu @open @icon:🍽️ @noask @paid:2026-11-09' }, { entity_id: l });
      await document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._loadList(l); });
    await pg.waitForTimeout(600); const t = await edit('Always');
    ok('78: the job editor’s “Waits for a parent” (As his setting, Always, Never) writes `@ask` (“+10 @job @after @ask”, the list shows “Asks a parent”), then `@noask` (“Never asks”), each read back, and As his setting takes the tag away; beside @days, @open, @icon and a paid mark nothing is lost or doubled',
      a.was === 'As his setting' && a.w === '+10 @job @after @ask' && a.ask === 1 && n.was === 'Always' && n.w === '+10 @job @after @noask' && n.noask === 1 && b.was === 'Never' && b.w === '+10 @job @after' && b.ask + b.noask === 0
      && t.was === 'Never' && t.w === '+10 @job @after @days:mon,thu @icon:🍽️ @open @ask @paid:2026-11-09', { a, n, b, t });
  } catch (e) { ok(`78: Waits for a parent (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 100)})`, false); }
  await pg.close(); }
// ---- end batch 78 ----
// ---- batch 74: set times when the screens rest ----
{ const pg = await open('look=glass&sheet=settings&pane=screen');
  try {
    const card = S(pg).locator('[data-card="rest"]'), had = await card.count();
    await card.locator('[data-act="rest-add"]').click(); await pg.waitForTimeout(200); await save(pg);
    const t = await cfg(pg, '(c) => c.screen_lock?.times ?? null');
    await S(pg).locator('[data-card="rest"] [data-act="rest-remove"]').click(); await pg.waitForTimeout(200); await save(pg);
    const gone = await cfg(pg, '(c) => "screen_lock" in c');
    ok('74: Settings, Screen has “Screen rests”: Add a time saves Dinner 5:30 to 6:15 pm; Remove takes the key away', had === 1 && t?.length === 1 && t[0].start === '17:30' && t[0].end === '18:15' && t[0].name === 'Dinner' && gone === false, { had, t, gone });
  } catch (e) { ok(`74: Screen rests (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 100)})`, false); }
  await pg.close(); }
// ---- end batch 74 ----
// ---- batch 53 (R-022, R-014): a new PIN that is easy to guess is refused; a weak PIN already saved still opens, the other sections still save,
//      and Settings, PIN says once that it is easy to guess; a wrong Current PIN counts with the pad's; the padlock's question names the section
//      that holds the switch; Settings, PIN says "locks and doors". Each line is its own block
{ const L = async (name, fn) => { const pages = []; try { await fn(async (qs) => { const p = await open(qs); pages.push(p); return p; }); } catch (e) { ok(`53: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 110)})`, false); } finally { for (const p of pages) await p.evaluate(() => localStorage.removeItem('fh-pin-rest')).catch(() => {}), await p.close().catch(() => {}); } };
  const change = async (pg, cur, next) => { await S(pg).getByLabel('Current PIN').fill(cur); await S(pg).getByLabel('New PIN', { exact: true }).fill(next); await S(pg).getByLabel('New PIN again').fill(next); await pg.waitForTimeout(100); await save(pg); return { said: await state(pg), pin: await cfg(pg, '(c) => String(c.parent_pin)'), saves: await saves(pg) }; };
  await L('refused PINs', async (open) => { const pg = await open('look=glass&sheet=settings&pane=pin');
    const a = await change(pg, '1234', '1234'), b = await change(pg, '1234', '2014'), c = await change(pg, '1234', '0000'), d = await change(pg, '1234', '7890');
    const W = 'That PIN is easy to guess: a run, a repeat or a year. Please choose another.';
    ok('53: Settings, PIN refuses "1234", "2014", "0000" and "7890" as a new PIN with a kind line, and saves nothing', [a, b, c, d].every((r) => r.said === W && r.pin === '1234' && r.saves === 0), { a, b, c, d }); });
  await L('a weak PIN already saved', async (open) => { const pg = await open('look=glass');
    await pg.locator('family-hub-card header [data-act="more"]').click(); await pg.waitForTimeout(350); await pg.locator('family-hub-card .sheet[data-sheet="more"] [data-act="settings"]').click(); await pg.waitForTimeout(300); await pin(pg, '1234'); const opened = await S(pg).count();
    await go(pg, 'house'); await S(pg).getByLabel('What the family is called').fill('crew'); await save(pg); const saved = await cfg(pg, '(c) => c.family_name');
    await go(pg, 'pin'); const note = await S(pg).locator('[data-weakpin]').allInnerTexts(), elsewhere = [];
    for (const p of ['children', 'screen', 'house']) { await go(pg, p); elsewhere.push(await S(pg).locator('[data-weakpin]').count()); }
    ok('53: with a weak PIN in place ("1234", the preview’s), the right PIN still opens Settings, another section still saves, and only Settings, PIN says once that it is easy to guess', opened === 1 && saved === 'crew' && note.length === 1 && /easy to guess/.test(note[0]) && elsewhere.every((n) => n === 0), { opened, saved, note, elsewhere }); });
  await L('a wrong Current PIN', async (open) => { const pg = await open('look=glass&sheet=settings&pane=pin'); const r = [];
    const empty = await change(pg, '', '4721'), box = await S(pg).getByLabel('Current PIN').inputValue();
    for (let i = 0; i < 3; i++) { r.push((await change(pg, '9999', '4721')).said); if (!i) r.push(await S(pg).getByLabel('Current PIN').inputValue()); }
    const right = await change(pg, '1234', '4721');
    ok('53: Settings’ Current PIN counts with the pad’s: an empty box is no try; a wrong one is cleared; the third wrong rests the PIN like a pad (it says when it opens again), and the right PIN waits for the rest', empty.said === 'Type the current PIN first.' && r[0] === 'That is not the current PIN.' && r[1] === '' && r[2] === r[0] && /^Too many tries\. It opens again in \d:\d\d, at /.test(r[3]) && /^Too many tries/.test(right.said) && right.pin === '1234', { empty: empty.said, box, r, right }); });
  await L('the padlock names the section', async (open) => { await (await open('look=glass')).evaluate(() => localStorage.setItem('fh-parent-device', '1'));
    const pg = await open('look=glass&page=planner&timer=0');
    await pg.locator('family-hub-card').getByRole('button', { name: 'No PIN on this screen. Tap to change.', exact: true }).click({ timeout: 4000 }); await pg.waitForTimeout(500);
    const q = (await pg.locator('family-hub-card .scrim > .sheet').innerText()).replace(/\s+/g, ' '), named = (/Settings, ([A-Z][a-z]+(?: [a-z]+)*)\./.exec(q) ?? [])[1] ?? '';
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
    await pg.locator('family-hub-card header [data-act="more"]').click(); await pg.waitForTimeout(350); await pg.locator('family-hub-card .sheet[data-sheet="more"] [data-act="settings"]').click(); await pg.waitForTimeout(600);
    await S(pg).locator('.snav button', { hasText: named }).first().click(); await pg.waitForTimeout(300);
    const row = await S(pg).locator('.scard[data-screen]', { hasText: 'A parent’s own phone or tablet' }).count(), sw = await S(pg).getByRole('switch', { name: 'This screen is a parent’s own: no PIN here' }).count();
    ok('53: the section the padlock’s question names (Settings, Screen) holds the switch “A parent’s own phone or tablet”', named === 'Screen' && row === 1 && sw === 1, { named, row, sw });
    await pg.evaluate(() => localStorage.removeItem('fh-parent-device')); });
  await L('locks and doors', async (open) => { const pg = await open('look=glass&unlock=5&sheet=settings&pane=pin'); /* the sentence shows while pin_minutes is set */
    const txt = (await S(pg).locator('.scard', { hasText: 'What the PIN guards' }).innerText()).replace(/\s+/g, ' '), row = (await S(pg).locator('.scard', { hasText: 'What the PIN guards' }).locator('.shint').last().innerText()).replace(/\s+/g, ' ');
    const sentence = /(Medicine, locks and doors|Locks and doors), the settings on this page and the “This screen only” switches in Settings, Screen ask every time/.test(txt); /* (an earlier section may have saved the medicine PIN off in this browser) */
    ok('53: Settings, PIN: the sentence says locks and doors ask every time, the hint under it says "locks and doors", and "doors and garage" is gone', sentence && /locks and doors/.test(row) && !/doors and garage/i.test(txt), { sentence, row, txt: sentence ? '' : txt.slice(0, 600) }); });
}
// ---- end batch 53 ----
// ---- batch 56 (part of R-103): Settings says what is true ----
{ const fold = (t) => String(t ?? '').replace(/[’‘]/g, "'").replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  const text = (pg, sel) => pg.evaluate((q) => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot.querySelectorAll(q)].map((e) => e.textContent), sel);
  const line = async (name, f) => { try { await f(); } catch (e) { ok(`56: ${name} (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 100)})`, false); } };
  await line('the Night row', async () => { const pg = await open('look=glass&sheet=settings&pane=house');
    const hint = async () => fold((await text(pg, '[data-card="night"] .srow .slabel')).find((t) => /^Night screen/.test(t)));
    const beds = await cfg(pg, '(c) => c.kids.map((k) => k.bedtime ?? "20:00").sort()'), t12 = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
    const a = await hint(); await pg.evaluate(() => { const s = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings'); s._edit((x) => { x.kids[x.kids.length - 1].bedtime = '18:10'; x.quiet = { ...(x.quiet ?? {}), end: '07:05' }; }); }); await pg.waitForTimeout(250); const b = await hint();
    ok('56: the Night screen row says when the night look runs whatever the switch says: from the earliest bedtime until quiet hours end, as times read from the draft', a.includes(`from the earliest bedtime (${t12(beds[0])}) until quiet hours end (6:30 am)`) && b.includes('from the earliest bedtime (6:10 pm) until quiet hours end (7:05 am)'), { a, b }); await pg.close(); });
  await line('Advanced', async () => { const pg = await open('look=glass&sheet=settings&pane=advanced&mviews=all'); await pg.evaluate(() => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, music_home: ['media_player.kitchen'], music_home_seconds: 20 }); c._sheet = 'settings'; }); await pg.waitForTimeout(400); if (!(await S(pg).count())) await pg.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'settings'; }); await pg.waitForTimeout(300); await go(pg, 'advanced');
    const has = await cfg(pg, '(c) => [c.music_views, c.music_home, c.music_home_seconds].every((x) => x !== undefined)'), codes = (await text(pg, '.sadv code')).map((t) => t.trim());
    ok('56: Advanced’s “Wired up in YAML” list holds none of the three Music keys that Settings has controls for, though the card has all three', has && codes.includes('weather') && !codes.some((k) => ['music_views', 'music_home', 'music_home_seconds'].includes(k)), { has, codes: codes.slice(0, 40) }); await pg.close(); });
  await line('the Advanced rule', async () => { const fs = await import('node:fs'), path = await import('node:path'); const src = fs.readFileSync(path.join(ROOT, 'src/settings.ts'), 'utf8');
    const list = /const WIRING: \[string, string\]\[\] = \[([\s\S]*?)\]\];/.exec(src)?.[1] ?? '', keys = [...list.matchAll(/\['([a-z_]+)',/g)].map((m) => m[1]);
    const written = keys.filter((k) => new RegExp(`\\bx\\.${k}\\s*=[^=]|delete x\\.${k}(?![\\w!?.\\[])`).test(src));
    ok('56: no key on Advanced’s list is also written by a control in Settings (read from the source: a key that gains a control leaves the list)', keys.length >= 20 && written.length === 0, { n: keys.length, written }); });
  await line('the jar', async () => { const pg = await open('look=glass&sheet=settings&pane=rewards'); const never = await cfg(pg, '(c) => c.jar?.target === undefined'), out = fold((await text(pg, '.sstep[aria-label="Marbles to fill the jar"] output'))[0]);
    ok('56: with a jar target never set, the stepper shows the card’s one default, 120 marbles', never && out === '120 marbles', { never, out }); await pg.close(); });
  await line('the sounds', async () => { let all = ''; for (const pane of ['children', 'house', 'screen']) { const pg = await open(`look=glass&sheet=settings&pane=${pane}`); all += ' ' + fold(await pg.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot.textContent)); await pg.close(); }
    const n = all.split('The kitchen timer and alarms always sound.').length - 1;
    ok('56: the sound hints read “The kitchen timer and alarms always sound.” (three of them), and none says “Timers and alarms always sound”', n === 3 && !/Timers and alarms always sound/.test(all), { n }); });
  await line('the signpost', async () => { const pg = await open('look=glass&sheet=settings&pane=music&home=30'); const t = fold((await text(pg, '[data-musichome] [data-plannerhome]'))[0]);
    ok('56: under “Back to Music while it plays” one line reads exactly “Back to the planner is 30 s, set in the card’s YAML (see Advanced)”', t === "Back to the planner is 30 s, set in the card's YAML (see Advanced)", t); await pg.close(); });
  await line('a job’s picture', async () => { const pg = await open('look=glass&sheet=settings&pane=children&stab=jobs'); await pg.waitForTimeout(400);
    const rows = await pg.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot.querySelectorAll('.sjob')].map((r) => ({ pic: r.querySelector('.spic')?.textContent.trim() ?? '', guess: r.querySelector('[data-guess]')?.textContent.trim() ?? '', name: r.querySelector('.sname')?.textContent.trim() ?? '' })));
    const g = rows.filter((r) => r.guess), own = rows.filter((r) => !r.guess);
    ok('56: a job with no chosen picture shows the picture the child will see, marked “guess”; none shows a bare dot', g.length >= 3 && g.every((r) => /guess/.test(r.guess) && r.pic && r.pic !== '•') && own.every((r) => r.pic && r.pic !== '•'), { guessed: g.slice(0, 4), own: own.slice(0, 2) }); await pg.close(); });
}
// ---- end batch 56 ----

// ---- batch W5 (R-008): Settings, Medicines says how often each medicine was recorded ----
{ const days = async (qs) => { const pg = await open('look=glass&sheet=settings&pane=medicines' + qs); await pg.clock.runFor(2500); await pg.waitForTimeout(400);
    const t = await pg.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings').shadowRoot.querySelectorAll('[data-meddays]')].map((e) => e.textContent.replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim())); await pg.close(); return t; };
  try {
    const full = await days('&medhist=13:1,3,4,9'); ok('W5: Settings, Medicines: "Recorded on 4 of the last 12 mornings" for a history with four', full.length >= 1 && full.every((t) => /^Recorded on 4 of the last 12 mornings, not counting today\. /.test(t)), full);
    const short = await days('&medhist=9:1,2,11'); ok('W5: a history that reaches nine days says "2 of the last 8 mornings" and that it is as far back as the history goes', short.length >= 1 && short.every((t) => /^Recorded on 2 of the last 8 mornings \(all that Home Assistant's history holds for it\), not counting today\. /.test(t)), short);
    const back = await days('&medhist=13:1,3x,4'); ok('W5: a record taken back that day is not counted', back.length >= 1 && back.every((t) => /^Recorded on 2 of the last 12 mornings, /.test(t)), back);
    const gone = await days('&medhist=13:1,3u,4'); ok('W5 (the review): a day when the helper could not be read for a while after the record still counts', gone.length >= 1 && gone.every((t) => /^Recorded on 3 of the last 12 mornings, /.test(t)), gone);
    const none = await days('&medhist=none'); ok('W5: with no history to read, no count is shown (nothing is guessed)', none.length === 0, none);
  } catch (e) { ok(`W5: Settings, Medicines (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 120)})`, false); }
}
// ---- end batch W5 ----

console.log(`\n${pass} passed, ${fails.length} failed${fails.length ? ':\n - ' + fails.join('\n - ') : ''}`);
console.log('errors:', errs.length ? [...new Set(errs)].join('\n') : 'none');
await browser.close(); srv.close();
process.exit(fails.length || errs.length ? 1 : 0);
