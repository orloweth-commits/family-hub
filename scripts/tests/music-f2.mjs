// Music, the working part (F2): House and Scene are the two views and one tap swaps them, the other four are switched on in
// Settings; everything a drag does a tap does too (moving the music to a room, pinning); and something carried onto a name is
// pinned to that person's shelf, behind the PIN.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4807] node scripts/tests/music-f2.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4807);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
/* the suite's pages are in calm mode unless a line says otherwise (`calm: false`); `reduce` asks for reduced motion */
const open = async (qs, { store = {}, w = 1920, h = 1080, calm = true, reduce = false } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await ctx.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, store);
  const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') }); await page.goto('http://localhost:' + PORT + '/?look=glass&' + (calm ? 'calm=1&' : '') + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const M = (page) => page.locator('fh-music');
const mus = (page, f) => page.evaluate(`(${f})(document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music'))`);
const calls = (page, re) => page.evaluate((s) => (window.__calls || []).filter((c) => new RegExp(s).test(c)), re.source);
const clear = (page) => page.evaluate(() => { (window.__calls ??= []).length = 0; });
const pin = async (page) => { for (const d of '1234') await M(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(700); };
const mid = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
/** Press at one place, travel, and let go at another; `during` runs with the finger still down. */
const drag = async (page, from, to, during) => { await page.mouse.move(from[0], from[1]); await page.mouse.down(); const fn = typeof to === 'function'; await page.mouse.move(fn ? from[0] + 30 : (from[0] + to[0]) / 2, fn ? from[1] - 40 : (from[1] + to[1]) / 2, { steps: 5 }); await page.waitForTimeout(150);
  const aim = fn ? await to() : to; await page.mouse.move(aim[0], aim[1], { steps: 5 }); await page.waitForTimeout(120); const seen = during ? await during() : undefined; await page.mouse.up(); await page.waitForTimeout(450); return seen; };
const toast = (page) => M(page).locator('.toast').innerText().catch(() => '');
const shut = (page) => page.context().close();
const viewBtn = (page) => M(page).getByRole('button', { name: 'Change the view', exact: true });

// 1. two views, one tap
{ const page = await open('page=music');
  ok('the Music page opens on the House', await M(page).locator('.maprow').count() === 1);
  await viewBtn(page).click(); await page.waitForTimeout(500);
  ok('one tap on the view button shows the Scene, with no picker', await M(page).locator('.vscene').count() === 1 && await M(page).locator('.vcard').count() === 0);
  await viewBtn(page).click(); await page.waitForTimeout(500);
  ok('and one more is the House again', await M(page).locator('.maprow').count() === 1 && await M(page).locator('.vscene').count() === 0);
  ok('the choice is remembered on this screen', await page.evaluate(() => localStorage.getItem('fh-music-view')) === '"house"', await page.evaluate(() => localStorage.getItem('fh-music-view')));
  await shut(page); }
{ const page = await open('page=music', { store: { 'fh-music-view': '"desk"' } });
  ok('a screen that was left on the Desk comes back on the House', await M(page).locator('.maprow').count() === 1 && await M(page).locator('.vdesk, .desk').count() === 0);
  await shut(page); }
{ const page = await open('page=music&mviews=dial,desk');
  await viewBtn(page).click(); await page.waitForTimeout(400);
  const cards = await M(page).locator('.vcard b').allInnerTexts();
  ok('with two more switched on in Settings the button opens the picker with four', cards.join(',') === 'House,Scene,Dial,Desk', cards);
  await M(page).locator('.vcard', { hasText: 'Desk' }).click(); await page.waitForTimeout(500);
  ok('and a view picked there is shown', await mus(page, (m) => m._mode) === 'desk');
  await shut(page); }

// 2. the four other views are switches in Settings, Music
{ const page = await open('page=planner&sheet=settings&pane=music');
  const S = page.locator('fh-settings'), box = S.locator('[data-views]');
  ok('Settings, Music has a card for the ways to see the rooms', await box.count() === 1);
  const sw = box.getByRole('switch');
  // (since 0.38.26 Scene has a switch too, on unless the list leaves it out)
  ok('with a switch each for Scene (on), Dial, Desk, Crate and List (off)', await sw.count() === 5 && (await sw.evaluateAll((n) => n.map((x) => x.getAttribute('aria-checked')))).join(',') === 'true,false,false,false,false', await sw.count());
  await box.getByRole('switch', { name: 'Desk view' }).click(); await page.waitForTimeout(200);
  await box.getByRole('switch', { name: 'Dial view' }).click(); await page.waitForTimeout(200);
  const draft = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._draft.music_views);
  ok('switching two on writes them to the card, in the page’s order', JSON.stringify(draft) === '["dial","desk"]', draft);
  await box.getByRole('switch', { name: 'Desk view' }).click(); await box.getByRole('switch', { name: 'Dial view' }).click(); await page.waitForTimeout(200);
  ok('and switching them off again leaves nothing behind', await page.evaluate(() => !('music_views' in document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._draft)));
  // 0.38.26 (the second review's cut, item 6): Scene off writes the whole list, House and the others; on again goes back to the list of the others alone
  const dr = () => page.evaluate(() => JSON.stringify(document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')._draft.music_views ?? null));
  await box.getByRole('switch', { name: 'Desk view' }).click(); await box.getByRole('switch', { name: 'List view' }).click(); await box.getByRole('switch', { name: 'Scene view' }).click(); await page.waitForTimeout(200);
  ok('0.38.26: Desk and List on, Scene off: the list is House, Desk and List', await dr() === '["house","desk","list"]' && await box.getByRole('switch', { name: 'Scene view' }).getAttribute('aria-checked') === 'false', await dr());
  await box.getByRole('switch', { name: 'Scene view' }).click(); await page.waitForTimeout(200);
  ok('0.38.26: Scene on again: the list is Desk and List alone, as before', await dr() === '["desk","list"]', await dr());
  await shut(page); }
{ const offer = async (v) => { const page = await open(`page=music&mviews=${v}`); const o = await mus(page, (m) => m._offered.join(',')); await shut(page); return o; };
  const live = await offer('house,desk,list'), old = await offer('desk,list'), withScene = await offer('house,scene,desk');
  ok('0.38.26: music_views [house, desk, list] offers House, Desk and List: no Scene', live === 'house,desk,list', live);
  ok('0.38.26: a list of the others alone keeps Scene, as before', old === 'house,scene,desk,list', old);
  ok('0.38.26: a whole list naming Scene offers it', withScene === 'house,scene,desk', withScene); }

// 3. a tap for carrying the music to a room, in both views
for (const view of ['house', 'scene']) { const page = await open(`page=music&mview=${view}`);
  ok(`${view}: no "Move the music" while the room in focus has the music`, await M(page).locator('.moveh').count() === 0);
  if (view === 'house') await M(page).locator('.mzone[data-zone="media_player.office"] .zname').click(); else await M(page).locator('.actor[data-zone="media_player.office"] .atx').click();
  await page.waitForTimeout(300);
  const b = M(page).locator('.moveh');
  ok(`${view}: tap a quiet room’s name and "Move the music to" it is offered`, await b.count() === 1 && /Move the music to Office/.test(await b.innerText().catch(() => '')), await b.innerText().catch(() => 'none'));
  await clear(page); await b.click(); await page.waitForTimeout(500);
  const c = await calls(page, /transfer_queue/);
  ok(`${view}: one tap moves it there`, c.length === 1 && /media_player\.office/.test(c[0]) && /source_player":"media_player\.kitchen/.test(c[0]), c);
  ok(`${view}: and the offer goes once the music is there`, await M(page).locator('.moveh').count() === 0);
  await shut(page); }

// 4. carry what is playing onto a name: the PIN, then it is pinned; Undo takes it off
{ const page = await open('page=music&mview=house');
  const puck = M(page).locator('.mzone[data-zone="media_player.kitchen"] .puck');
  ok('no shelf names float over the page until something is carried', await M(page).locator('.pinstrip').count() === 0);
  await clear(page);
  const p0 = await mid(puck), names = await drag(page, p0, [p0[0], p0[1] - 90], async () => M(page).locator('.pinstrip .pinto b').allInnerTexts());
  ok('carrying the music shows every shelf by name', (names ?? []).join(',') === 'Family,Riley,Charlie,Max', names);
  ok('letting go in its own room pins nothing and leaves the music where it was', (await calls(page, /todo\.add_item|transfer_queue/)).length === 0 && await M(page).locator('fh-pin').count() === 0);
  const hot = await drag(page, await mid(puck), () => mid(M(page).locator('.pinto[data-pin="Max"]')), async () => M(page).locator('.pinto[data-pin="Max"]').getAttribute('data-hot'));
  ok('the name under the finger lights up', hot !== null);
  ok('letting go on a name asks for the PIN, naming the shelf', await M(page).locator('fh-pin').count() === 1 && /Max’s shelf/.test(await M(page).locator('fh-pin h2').innerText()), await M(page).locator('fh-pin h2').innerText().catch(() => ''));
  ok('nothing is pinned before the PIN', (await calls(page, /todo\.add_item/)).length === 0);
  await pin(page);
  const c = await calls(page, /todo\.add_item/);
  ok('the PIN pins it to that shelf', c.length === 1 && /todo\.max_music/.test(c[0]), c);
  ok('and the page says so, with Undo', /Pinned to Max’s shelf/.test(await toast(page)) && await M(page).locator('.toast button').count() === 1, await toast(page));
  ok('carrying it did not pause the music or move it', (await calls(page, /media_play_pause|transfer_queue/)).length === 0);
  await M(page).locator('.toast button').click(); await page.waitForTimeout(500);
  ok('Undo takes it off the shelf', (await calls(page, /todo\.remove_item/)).length === 1 && /taken off Max’s shelf/.test(await toast(page)), await toast(page));
  // a short press is still a tap
  await clear(page); await puck.click(); await page.waitForTimeout(300);
  ok('a tap on the music still pauses it', (await calls(page, /media_play_pause/)).length === 1);
  await shut(page); }

// 5. a record from the shelf beside the house onto a face; twice is refused; with no PIN set it pins straight away
{ const page = await open('page=music&mview=house&nopin=1');
  const rec = M(page).locator('.mshelf .srec').first(), name = (await rec.getAttribute('aria-label')).split('. Tap')[0];
  await clear(page);
  await drag(page, await mid(rec), await mid(M(page).locator('.swho[data-pin="Riley"]')));
  let c = await calls(page, /todo\.add_item/);
  ok('a family record carried onto a face is pinned to that child’s shelf (no PIN set: at once)', c.length === 1 && /todo\.riley_music/.test(c[0]) && c[0].includes(name.slice(0, 12)), c);
  ok('and it was not played', (await calls(page, /play_media/)).length === 0);
  await clear(page); await page.waitForTimeout(500);
  await drag(page, await mid(rec), await mid(M(page).locator('.swho[data-pin="Riley"]')));
  ok('a second time it says it is already there', (await calls(page, /todo\.add_item/)).length === 0 && /already on Riley’s shelf/.test(await toast(page)), await toast(page));
  await clear(page); await page.waitForTimeout(500); await rec.click(); await page.waitForTimeout(400);
  ok('a tap on a record still plays it', (await calls(page, /play_media/)).length === 1);
  await shut(page); }

// 6. the tap for pinning what is playing
{ const page = await open('page=music&mview=house');
  const b = M(page).getByRole('button', { name: 'Pin what is playing to a shelf' });
  ok('a pin button stands with the view’s tools while music is on', await b.count() === 1);
  await clear(page); await b.click(); await page.waitForTimeout(300);
  ok('it asks for the PIN', await M(page).locator('fh-pin').count() === 1); await pin(page);
  const sheet = M(page).getByRole('dialog', { name: 'Pin to a shelf' });
  ok('then asks whose shelf', await sheet.count() === 1 && await sheet.locator('.setrow').count() === 4);
  ok('the four moment pads are offered (they stand beside the House now, with the Desk off)', /moment pad/.test(await sheet.innerText()) && await sheet.getByRole('button', { name: /^Put it on the .* pad/ }).count() === 4);
  await sheet.locator('.setrow').first().getByRole('button', { name: 'Pin', exact: true }).click(); await page.waitForTimeout(600);
  const c = await calls(page, /todo\.add_item/);
  ok('and pins it there', c.length === 1 && /todo\.family_music/.test(c[0]), c);
  await shut(page); }
{ const page = await open('page=music&mview=house&mviews=all&nopin=1');
  await M(page).getByRole('button', { name: 'Pin what is playing to a shelf' }).click(); await page.waitForTimeout(300);
  ok('with the Desk switched on the pin sheet still offers the pads', /moment pad/.test(await M(page).getByRole('dialog', { name: 'Pin to a shelf' }).innerText()));
  await shut(page); }

// 7. Scene: the music in the middle is carried onto a name the same way
{ const page = await open('page=music&mview=scene&nopin=1'); await clear(page);
  await drag(page, await mid(M(page).locator('.puck.spot')), () => mid(M(page).locator('.pinto[data-pin="Charlie"]')));
  const c = await calls(page, /todo\.add_item/);
  ok('scene: the music carried onto a name is pinned', c.length === 1 && /todo\.charlie_music/.test(c[0]), c);
  await shut(page); }

// 8. Shelves: a record onto a name; in Edit a pin button does the same by tap
{ const page = await open('page=music&mtab=shelves&shelf=Max'); await clear(page);
  const rec = M(page).locator('.covers .st').first();
  await drag(page, await mid(rec), await mid(M(page).locator('.pchip[data-pin="Family"]')));
  ok('shelves: a record carried onto a name asks for the PIN', await M(page).locator('fh-pin').count() === 1 && /the family shelf/.test(await M(page).locator('fh-pin h2').innerText()));
  await pin(page);
  let c = await calls(page, /todo\.add_item/);
  ok('shelves: and is pinned to that shelf too', c.length === 1 && /todo\.family_music/.test(c[0]), c);
  ok('shelves: the name it was dropped on was not opened (still on Max’s shelf)', await mus(page, (m) => m._shelf) === 'Max');
  await page.waitForTimeout(400); await M(page).getByRole('button', { name: 'Edit', exact: true }).click(); await page.waitForTimeout(200); if (await M(page).locator('fh-pin').count()) await pin(page);
  const px = M(page).locator('.covers .st .pinx').first();
  ok('shelves, Edit: each record has a pin button', await px.count() === 1);
  await px.click(); await page.waitForTimeout(300);
  ok('shelves, Edit: it opens "whose shelf?"', await M(page).getByRole('dialog', { name: 'Pin to a shelf' }).count() === 1);
  await shut(page); }

// 9. Search: a result onto a name; a tap still selects it
{ const page = await open('page=music&mtab=search&find=Bluey&nopin=1'); await page.waitForTimeout(600); await clear(page);
  const hit = M(page).locator('.hits .hit').first(), title = await hit.locator('.tx b').innerText();
  await drag(page, await mid(hit), () => mid(M(page).locator('.pinto[data-pin="Max"]')));
  const c = await calls(page, /todo\.add_item/);
  ok('search: a result carried onto a name is pinned', c.length === 1 && /todo\.max_music/.test(c[0]) && c[0].includes(title.slice(0, 10)), c);
  await page.waitForTimeout(500); await hit.click(); await page.waitForTimeout(200);
  ok('search: a tap on a result still selects it', await hit.getAttribute('aria-pressed') === 'true');
  await shut(page); }

// 9. one bar on every tab (the polish block, batch 2)
{ const page = await open('page=music&calm=1'); await page.waitForTimeout(12600); // the three first-visit coach marks have gone
  const box = async (sel) => M(page).locator(sel).first().boundingBox();
  const tabsAt = async () => { const b = await box('.mhead .tabs'); return b && [Math.round(b.x), Math.round(b.y)]; };
  const at0 = await tabsAt(); const seen = [];
  for (const t of ['Shelves', 'Jukebox', 'Radio', 'Call a room', 'Rooms']) { await M(page).getByRole('tab', { name: t }).click(); await page.waitForTimeout(350); seen.push({ t, at: await tabsAt(), stage: await M(page).locator('.stage').isVisible(), now: await M(page).locator('.mhead .nowbar').count(), words: await M(page).locator('.mhead .tabs button span').first().isVisible() }); }
  ok('the tabs stand in the same place on every tab', seen.every((x) => x.at && x.at[0] === at0[0] && x.at[1] === at0[1]), [at0, seen.map((x) => x.at)]);
  ok('with their words', seen.every((x) => x.words));
  ok('every tab is a full page: the big player is away', seen.every((x) => !x.stage));
  ok('and the small player is in the bar on every tab', seen.every((x) => x.now === 1), seen.map((x) => x.now));
  await M(page).getByRole('tab', { name: 'Shelves' }).click(); await page.waitForTimeout(350);
  const rec = await box('.covers .st .img'); ok('a full page gives the shelf bigger records (170 px or more)', !!rec && rec.width >= 170, rec && Math.round(rec.width));
  await M(page).getByRole('button', { name: 'Show the full player' }).click(); await page.waitForTimeout(400);
  const st = await box('.stage'), pn = await box('.panel');
  ok('the small player opens the full one over the page, not beside it', !!st && !!pn && st.x >= pn.x && st.x + st.width <= pn.x + pn.width + 1 && Math.abs((await tabsAt())[0] - at0[0]) < 1, st && [Math.round(st.x), Math.round(st.width)]);
  await M(page).getByRole('button', { name: 'Hide the player', exact: true }).first().click(); await page.waitForTimeout(350);
  ok('and its ✕ puts it away', !(await M(page).locator('.stage').isVisible()));
  await M(page).getByRole('button', { name: 'Show the full player' }).click(); await page.waitForTimeout(300); await M(page).locator('.pscrim').click({ position: { x: 40, y: 300 } }); await page.waitForTimeout(350);
  ok('so does a tap beside it', !(await M(page).locator('.stage').isVisible()));
  // the moment pads beside the House
  await M(page).getByRole('tab', { name: 'Rooms' }).click(); await page.waitForTimeout(350);
  const pads = M(page).locator('.hpads .hpad'); ok('four moment pads stand beside the House', await pads.count() === 4, await pads.allInnerTexts());
  const pb = await pads.first().boundingBox(); ok('each big enough for a finger (44 px)', !!pb && pb.height >= 44 && pb.width >= 44, pb && [Math.round(pb.width), Math.round(pb.height)]);
  const before = await page.evaluate(() => (window.__calls ?? []).length);
  await pads.first().click(); await page.waitForTimeout(900);
  const calls = await page.evaluate((n) => (window.__calls ?? []).slice(n).join(' ~ '), before);
  ok('a tap on a pad starts its music', /play_media/.test(calls), calls.slice(0, 200));
  // a tap while the hint shows is not lost (the row must not move under the finger)
  const p2 = await open('page=music'); await p2.waitForTimeout(600);
  await M(p2).getByRole('tab', { name: 'Radio' }).click(); await p2.waitForTimeout(400);
  ok('a tap on a tab while the first-visit hint is showing lands', await M(p2).getByRole('tab', { name: 'Radio' }).getAttribute('aria-selected') === 'true');
  await p2.context().close(); await page.context().close(); }

// 10. the rest of batch 2: three coach marks, the names in the bar while carrying, the side shelf, Radio and Call a room on a full page
/* (batch 45) each mark stays for its own reading time (450 ms a word, 4.5 s at least), and moves on by itself only outside calm mode: these pages are not calm, and the
   page's clock is stopped and run by hand, one mark's time at a step (the second or so already gone before the stop is less than any mark's time) */
const readOf = (t) => Math.max(4500, t.replace(/^\d of \d/, '').trim().split(/\s+/).length * 450);
const stop = async (page) => { const t = await page.evaluate(() => Date.now()); await page.clock.pauseAt(new Date(t + 300)); await page.waitForTimeout(150); };
const run = async (page, ms) => { await page.clock.runFor(ms); await page.waitForTimeout(250); };
{ const page = await open('page=music', { calm: false }); await page.waitForTimeout(500); await stop(page);
  const hint = () => M(page).locator('.hint[data-on]').innerText().catch(() => ''), teach = () => M(page).locator('.panel').getAttribute('data-teach');
  const ring = (sel) => M(page).locator(sel).first().evaluate((e) => getComputedStyle(e).outlineStyle !== 'none' && parseFloat(getComputedStyle(e).outlineWidth) >= 2).catch(() => false);
  const h1 = await hint();
  ok('the House opens on the first of three coach marks, and it names the tap before the drag', /^1 of 3/.test(h1) && /Tap a quiet room, then Move the music\. Or carry/.test(h1), h1);
  ok('what the mark is about wears a ring: the quiet rooms', await teach() === 'move' && await ring('.mzone:not([data-live]) .zname') && !(await ring('.mzone[data-live] .zname')), await teach());
  ok('the mark is a line in the bar, never over the view', await M(page).locator('.hint[data-on]').evaluate((h) => !!h.closest('.mhead') && h.getBoundingClientRect().bottom <= h.getRootNode().querySelector('.body').getBoundingClientRect().top + 1));
  await run(page, readOf(h1)); const h2 = await hint();
  ok('its reading time on, the second: volume, by a tap or a slide', /^2 of 3/.test(h2) && /Tap the speaker buttons/.test(h2) && /slide/.test(h2) && await teach() === 'vol' && await ring('.mzone .vstep'), h2);
  await run(page, readOf(h2)); const h3 = await hint();
  ok('then the third: pinning, by a tap or by carrying onto a name', /^3 of 3/.test(h3) && /Tap the pin, then a name/.test(h3) && /carry it onto a name/.test(h3) && await teach() === 'pin' && await ring('.pinb') && await ring('.swho i'), h3);
  ok('no mark is cut or runs past two lines', await M(page).locator('.hint[data-on]').evaluate((h) => h.scrollHeight <= h.clientHeight + 1 && h.offsetHeight <= 37));
  await run(page, readOf(h3) + 300);
  ok('and then they go by themselves, the rings with them', await M(page).locator('.hint[data-on]').count() === 0 && await teach() === null && !(await ring('.pinb')));
  const q = M(page).getByRole('button', { name: 'How this view works' });
  await q.click(); await page.waitForTimeout(250); const a1 = await hint();
  await q.click(); await page.waitForTimeout(250); const a2 = await hint();
  await q.click(); await page.waitForTimeout(250); const a3 = await hint();
  await q.click(); await page.waitForTimeout(250);
  ok('"?" plays them again, and a tap on it while one shows goes on to the next', /^1 of 3/.test(a1) && /^2 of 3/.test(a2) && /^3 of 3/.test(a3) && await M(page).locator('.hint[data-on]').count() === 0, [a1.slice(0, 6), a2.slice(0, 6), a3.slice(0, 6)]);
  await q.click(); await page.waitForTimeout(250); await M(page).locator('.mzone[data-zone="media_player.office"] .zname').click(); await page.waitForTimeout(300);
  ok('a touch anywhere else puts them away, and the touch still lands', await M(page).locator('.hint[data-on]').count() === 0 && await M(page).locator('.mzone[data-zone="media_player.office"]').getAttribute('data-focus') !== null);
  await q.click(); await page.waitForTimeout(250); const pk = await mid(M(page).locator('.mzone[data-zone="media_player.kitchen"] .puck')); await page.mouse.move(pk[0], pk[1]); await page.mouse.down(); await page.waitForTimeout(150); const gone = await M(page).locator('.hint[data-on]').count() === 0; await page.mouse.up(); await page.waitForTimeout(300);
  ok('so does a finger coming down on the record in a room', gone);
  await shut(page);
  const sc = await open('page=music&mview=scene', { calm: false }); await sc.waitForTimeout(500); await stop(sc);
  const ringS = (sel) => M(sc).locator(sel).evaluateAll((els) => els.length > 0 && els.every((e) => getComputedStyle(e).outlineStyle !== 'none' && parseFloat(getComputedStyle(e).outlineWidth) >= 2)).catch(() => false);
  const s1 = await M(sc).locator('.hint[data-on]').innerText(), t1 = await M(sc).locator('.panel').getAttribute('data-teach'), r1 = await ringS('.actor:not([data-offline]) .aname');
  await run(sc, readOf(s1)); const s2 = await M(sc).locator('.hint[data-on]').innerText();
  const r2 = await ringS('.actor:not([data-live]):not([data-offline]) .aname'), r2live = await ringS('.actor[data-live] .aname');
  ok('the Scene has three too: its own game first, then the tap', /^1 of 3/.test(s1) && /together/.test(s1) && /^2 of 3/.test(s2) && /Tap a quiet room, then Move the music/.test(s2), [s1, s2]);
  ok('the Scene\'s first mark rings every name it is about, the second the quiet ones (backlog 149)', t1 === 'join' && r1 && r2 && !r2live, [t1, r1, r2, r2live]);
  await shut(sc);
  const dl = await open('page=music&mview=dial'); await dl.waitForTimeout(500);
  ok('a view with one line shows it without a count', await M(dl).locator('.hint[data-on]').count() === 1 && await M(dl).locator('.hstep').count() === 0, await M(dl).locator('.hint[data-on]').innerText().catch(() => ''));
  await shut(dl); }
{ const page = await open('page=music&calm=1'); await page.waitForTimeout(12600);
  const bx = async (sel) => M(page).locator(sel).first().boundingBox();
  // the strip of names while something is carried
  const head = await bx('.mhead'), tabs0 = await bx('.mhead .tabs');
  const puck = M(page).locator('.mzone[data-zone="media_player.kitchen"] .puck'), p0 = await mid(puck);
  const seen = await drag(page, p0, [p0[0] + 60, p0[1] - 120], async () => ({ strip: await bx('.pinstrip'), tabs: await bx('.mhead .tabs'), tabsShown: await M(page).locator('.mhead .tabs').evaluate((e) => getComputedStyle(e).visibility), now: await M(page).locator('.mhead .nowbar').evaluate((e) => getComputedStyle(e).visibility),
    dark: await M(page).locator('.pinstrip').evaluate((e) => getComputedStyle(e).backgroundColor), names: await M(page).locator('.pinto').evaluateAll((n) => n.map((e) => e.offsetHeight)), over: await M(page).locator('.pinstrip').evaluate((e) => e.getBoundingClientRect().bottom - e.getRootNode().querySelector('.body').getBoundingClientRect().top) }));
  ok('while something is carried the names stand in the bar’s own row', !!seen?.strip && Math.abs(seen.strip.y - head.y) < 3 && Math.abs(seen.strip.height - head.height) < 4 && Math.abs(seen.strip.x - head.x) < 3, seen && [seen.strip, head]);
  ok('and never over the page under it', !!seen && seen.over <= 1, seen?.over);
  ok('the tabs step back without moving, and the small player stays', seen?.tabsShown === 'hidden' && seen?.now === 'visible' && Math.abs(seen.tabs.x - tabs0.x) < 1 && Math.abs(seen.tabs.y - tabs0.y) < 1, seen && [seen.tabsShown, seen.now]);
  ok('each name is a target of 44 px or more', !!seen && seen.names.length === 4 && seen.names.every((h) => h >= 44), seen?.names);
  ok('the strip wears the page’s glass, not a black pill', !!seen && !/rgba?\(15, 15, 20/.test(seen.dark), seen?.dark);
  ok('and when the finger lifts the bar is back', await M(page).locator('.pinstrip').count() === 0 && await M(page).locator('.mhead .tabs').evaluate((e) => getComputedStyle(e).visibility) === 'visible');
  // the side shelf beside the House
  const zoom = await M(page).locator('.mshelf').evaluate((e) => e.getBoundingClientRect().width / e.offsetWidth);
  const rec3 = await M(page).locator('.srec .puck').first().evaluate((e) => e.offsetWidth), grid3 = await M(page).locator('.srecs').evaluate((e) => [getComputedStyle(e).getPropertyValue('--cols').trim(), getComputedStyle(e).getPropertyValue('--rows').trim(), e.children.length]);
  ok('three records beside the House stand in one row, bigger than before the pads (96 px or more; they were 77)', grid3.join() === '3,1,3' && rec3 >= 96, [grid3, rec3, zoom.toFixed(2)]);
  const lab = await M(page).locator('.srec span').evaluateAll((n) => n.every((e) => e.scrollHeight <= e.clientHeight + 1 && e.getBoundingClientRect().bottom <= e.closest('.srecs').getBoundingClientRect().bottom + 1));
  ok('with every name whole and inside the shelf', lab);
  const fit = await mus(page, (m) => { const box = m.renderRoot.querySelector('.srecs'), out = {}; const one = box.children[0];
    for (const n of [1, 2, 4, 5, 6, 7, 8, 9]) { while (box.children.length < n) box.appendChild(one.cloneNode(true)); while (box.children.length > n) box.lastElementChild.remove(); m._fitShelf();
      const p = box.querySelector('.puck'); out[n] = [Number(box.style.getPropertyValue('--cols')), Number(box.style.getPropertyValue('--rows')), p.offsetWidth, [...box.children].every((c) => c.getBoundingClientRect().bottom <= box.getBoundingClientRect().bottom + 1 && c.getBoundingClientRect().right <= box.getBoundingClientRect().right + 1)]; }
    return out; });
  ok('however many are pinned, the grid chosen keeps every record inside the shelf', Object.values(fit).every((v) => v[3] && v[0] * v[1] >= 1), fit);
  ok('four to six keep to two rows at 80 px or more; nine stay a finger wide (44 px)', fit[4][1] === 2 && fit[4][2] >= 80 && fit[6][1] === 2 && fit[6][2] >= 80 && fit[9][2] >= 44, [fit[4], fit[6], fit[9]]);
  const padsB = await bx('.hpads'), whole = await bx('.wholeh'), shelf = await bx('.mshelf');
  ok('the pads and Whole house still stand under them, inside the shelf', !!padsB && !!whole && whole.y + whole.height <= shelf.y + shelf.height + 1 && padsB.y + padsB.height <= whole.y + 1);
  const map = await bx('.map'); ok('and the House keeps at least two thirds of the page', map.width >= (map.width + shelf.width) * .66, Math.round(map.width / (map.width + shelf.width) * 100));
  // Radio on a full page
  await M(page).getByRole('tab', { name: 'Radio' }).click(); await page.waitForTimeout(450);
  const stn = await M(page).locator('.presets .st .img').first().evaluate((e) => e.offsetWidth), body = await bx('.panel > .body'), last = await M(page).locator('.presets .st').last().boundingBox();
  ok('Radio on a full page: stations of 150 px or more', stn >= 150, stn);
  ok('standing low on the page, like the records on Shelves', !!last && body.y + body.height - (last.y + last.height) < 40, last && Math.round(body.y + body.height - (last.y + last.height)));
  ok('and a station still plays on a tap', await (async () => { await clear(page); await M(page).locator('.presets .st').first().click(); await page.waitForTimeout(500); return (await calls(page, /play_media/)).length > 0; })());
  // Call a room on a full page
  await M(page).getByRole('tab', { name: 'Call a room' }).click(); await page.waitForTimeout(450);
  const row = await bx('.callrow'), mapB = await bx('.callside .map'), bub = await M(page).locator('.bubble').evaluateAll((n) => n.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.height), Math.round(r.bottom)]; })), mz = await M(page).locator('.callside .mz').first().evaluate((e) => e.offsetHeight);
  ok('Call a room on a full page: the ready messages share the height (each 90 px or more on the wall)', bub.length === 6 && bub.every((b) => b[0] >= 90) && Math.max(...bub.map((b) => b[1])) >= row.y + row.height - 2, bub.map((b) => b[0]));
  ok('and so does the little house (rooms 120 px or more tall)', mz >= 120 && mapB.height >= row.height * .6, [mz, Math.round(mapB.height), Math.round(row.height)]);
  await clear(page); await M(page).locator('.callside .mz').first().click(); await M(page).locator('.bubble').first().click(); await page.waitForTimeout(200);
  ok('a room and a message can still be chosen there', await M(page).locator('.callside .mz[aria-pressed="true"]').count() === 1 && await M(page).locator('.bubble[aria-pressed="true"]').count() === 1);
  await M(page).locator('.sayrow .field').click(); await page.waitForTimeout(400);
  ok('and the keys still come up over it, with Say it in reach', await M(page).locator('.rchips').count() === 1 && await M(page).locator('.sayit').isVisible());
  await shut(page); }
// 11. batch 3 (0.38.3): the moment pads are only beside the House; the coach marks show the first time Music is opened each day on a screen
{ const page = await open('page=music&mview=desk&mviews=all'); await page.waitForTimeout(400);
  ok('the Desk has its faders and its wheel, and no moment pads', await M(page).locator('.desk .jog').count() === 1 && await M(page).locator('.desk .strip').count() >= 2 && await M(page).locator('.mpad, .pads').count() === 0, await M(page).locator('.mpad').count());
  await shut(page);
  const h = await open('page=music&mviews=all'); await h.waitForTimeout(400);
  ok('with the Desk switched on as well, the pads are still beside the House: one place', await M(h).locator('.hpads .hpad').count() === 4);
  await shut(h); }
{ const page = await open('page=music'); await page.waitForTimeout(500);
  const on = (pg) => M(pg).locator('.hint[data-on]').count(), text = (pg) => M(pg).locator('.hint[data-on]').innerText().catch(() => '');
  const first = await text(page);
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('fh-music-coach') || '{}'));
  ok('the first time Music is opened today the marks play, and the screen remembers the day and the view', /^1 of 3/.test(first) && kept.d === await page.evaluate(() => new Date().toDateString()) && (kept.v || []).join() === 'house', [first.slice(0, 6), kept]);
  await page.clock.runFor(13000); await page.waitForTimeout(300);
  // leave Music and come back, the same day
  await page.evaluate(() => { document.querySelector('family-hub-card')._page = 'planner'; }); await page.waitForTimeout(400);
  await page.evaluate(() => { document.querySelector('family-hub-card')._page = 'music'; }); await page.waitForTimeout(700);
  ok('opened again the same day, they do not play by themselves', await on(page) === 0, await text(page));
  await page.reload(); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(900);
  ok('nor after the page is loaded again that day', await on(page) === 0, await text(page));
  await M(page).locator('.helpb').click(); await page.waitForTimeout(300);
  ok('"?" still plays them whenever it is asked', /^1 of 3/.test(await text(page)), await text(page));
  await page.clock.runFor(13000); await page.waitForTimeout(300);
  // overnight: the page is left showing Music, and nothing plays to an empty kitchen
  await page.clock.fastForward('09:00:00'); await page.waitForTimeout(400);
  ok('left showing overnight, they do not play at midnight', await on(page) === 0 && await page.evaluate(() => new Date().getDate()) === 11, await text(page));
  await page.evaluate(() => { document.querySelector('family-hub-card')._page = 'planner'; }); await page.waitForTimeout(400);
  await page.evaluate(() => { document.querySelector('family-hub-card')._page = 'music'; }); await page.waitForTimeout(700);
  ok('the first time Music is opened the next day, they play again', /^1 of 3/.test(await text(page)), await text(page));
  await shut(page); }
// 12. batch 4c (0.38.18): what was left of Music
{ const page = await open('page=music&mview=house'); await page.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music'); m._coach = false; }); await page.waitForTimeout(300);
  const bx = (sel) => M(page).locator(sel).first().boundingBox();
  // the full player over the House stops at the shelf, which stays in reach
  await M(page).getByRole('button', { name: 'Show the full player' }).click(); await page.waitForTimeout(400);
  const st = await bx('.stage'), sh = await bx('.mshelf');
  ok('the full player over the House stops short of the shelf (backlog 102)', !!st && !!sh && st.x + st.width <= sh.x + 1, st && sh && [Math.round(st.x + st.width), Math.round(sh.x)]);
  await clear(page); await M(page).locator('.mshelf .srec').first().click(); await page.waitForTimeout(500);
  ok('and a record on the shelf still plays on a tap while it is open', (await calls(page, /play_media/)).length > 0 && await M(page).locator('.stage').isVisible());
  // the TV's sound is in the full player, not in the bar
  const tv = M(page).locator('.stage .tvsnd button');
  ok('the TV sound switches are in the full player (backlog 101)', await tv.count() === 2 && /Night (on|off)/.test(await tv.first().innerText()), await tv.allInnerTexts());
  await clear(page); await tv.first().click(); await page.waitForTimeout(300);
  ok('and Night switches the Sonos night sound', (await calls(page, /switch\.turn_on/)).some((c) => /night_sound/.test(c)), await calls(page, /switch\./));
  await M(page).getByRole('button', { name: 'Hide the player', exact: true }).first().click(); await page.waitForTimeout(300);
  ok('nothing about the TV in the bar', await M(page).locator('.mhead .tvsnd, .acts .tvsnd').count() === 0);
  // the swap to the Scene fades up from a dimmed page, never from nothing
  await viewBtn(page).click(); await page.waitForTimeout(60);
  const from = await page.evaluate(() => { const b = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot.querySelector('.panel > .body'); const a = b.getAnimations()[0]; return a ? Number(a.effect.getKeyframes()[0].opacity) : -1; });
  ok('House to Scene: the page fades up from a dimmed view, not from blank (backlog 64)', from >= 0.3, from);
  await page.waitForTimeout(500);
  // the moment pads at the end of the Scene's shelf
  const pads = M(page).locator('.vscene .sshelf .hpad');
  ok('the Scene has the four moment pads at the end of its shelf (backlog 102)', await pads.count() === 4, await pads.allInnerTexts());
  const pb = await pads.first().boundingBox(), sc = await bx('.vscene');
  ok('each a finger wide, inside the scene', !!pb && pb.height >= 44 && pb.width >= 44 && pb.y + pb.height <= sc.y + sc.height + 1, pb && [Math.round(pb.width), Math.round(pb.height)]);
  await clear(page); await pads.nth(1).click(); await page.waitForTimeout(900);
  ok('and one tap starts its music', (await calls(page, /play_media/)).length > 0);
  await shut(page); }
{ const page = await open('page=music&mtab=shelves&shelf=Family'); await page.waitForTimeout(500);
  ok('Shelves: no little house beside the records until it is wanted (backlog 107)', await M(page).locator('.map.snug').count() === 0);
  const rb = M(page).locator('.crate .roomb');
  ok('the row of names says where a tap plays', await rb.count() === 1 && /Kitchen/.test(await rb.innerText()), await rb.innerText().catch(() => 'none'));
  await rb.click(); await page.waitForTimeout(300);
  ok('a tap on the room brings the little house up', await M(page).locator('.roompop .mz').count() >= 4);
  await M(page).locator('.roompop .mz[data-zone="media_player.office"]').click(); await page.waitForTimeout(300);
  ok('choosing a room there puts it away and the row names it', await M(page).locator('.roompop').count() === 0 && /Office/.test(await rb.innerText()), await rb.innerText());
  await clear(page); await M(page).locator('.covers .st').first().click(); await page.waitForTimeout(500);
  ok('and a tapped record plays there', (await calls(page, /play_media/)).some((c) => /media_player\.office/.test(c)), await calls(page, /play_media/));
  await rb.click(); await page.waitForTimeout(200); await M(page).locator('.crate .pchip').first().click(); await page.waitForTimeout(250);
  ok('a tap anywhere else puts the little house away', await M(page).locator('.roompop').count() === 0);
  // carrying a record brings it up to let go on
  const rec = await mid(M(page).locator('.covers .st').nth(1)); await clear(page);
  const seen = await drag(page, rec, async () => mid(M(page).locator('.roompop .mz[data-zone="media_player.lounge_room_sonos"]')), async () => M(page).locator('.roompop[data-carrying]').count());
  ok('carrying a record brings the little house up, and letting go on a room plays it there', seen === 1 && (await calls(page, /play_media/)).some((c) => /lounge_room_sonos/.test(c)) && await M(page).locator('.roompop').count() === 0, [seen, await calls(page, /play_media/)]);
  await shut(page); }
{ const page = await open('page=music'); await page.waitForTimeout(300); await M(page).getByRole('tab', { name: 'Radio' }).click(); await page.waitForTimeout(500);
  const rb = M(page).locator('.rhead .roomb');
  ok('Radio: the line names the room and lets it be changed there (backlog 105)', await rb.count() === 1 && /Kitchen/.test(await rb.innerText()) && !/Rooms tab/.test(await M(page).locator('.body').innerText()), await rb.innerText().catch(() => 'none'));
  await rb.click(); await page.waitForTimeout(300); await M(page).locator('.roompop .mz[data-zone="media_player.office"]').click(); await page.waitForTimeout(300);
  await clear(page); await M(page).locator('.presets .st').first().click(); await page.waitForTimeout(500);
  ok('a station then plays in the room chosen', /Office/.test(await rb.innerText()) && (await calls(page, /play_media/)).some((c) => /media_player\.office/.test(c)), await calls(page, /play_media/));
  const body = await M(page).locator('.panel > .body').boundingBox(), sts = await M(page).locator('.presets .st').evaluateAll((n) => n.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.width]; }));
  const mid0 = (Math.min(...sts.map((x) => x[0])) + Math.max(...sts.map((x) => x[1]))) / 2;
  ok('a few stations stand together in the middle, larger', sts.length <= 4 && Math.abs(mid0 - (body.x + body.width / 2)) < 30 && sts.every((x) => x[2] >= 200), [Math.round(mid0 - (body.x + body.width / 2)), sts.map((x) => Math.round(x[2]))]);
  await shut(page); }
{ const page = await open('page=music&mtab=juke'); await page.waitForTimeout(500);
  const w = await M(page).locator('.picks .pickrow .art').first().evaluate((e) => e.offsetWidth).catch(() => 0);
  ok('the Jukebox on a full page: the night’s picks are records as big as the shelves’ (160 px or more)', w >= 160, w);
  await shut(page); }
for (const qs of ['page=music&mtab=shelves&shelf=Family&dark=1', 'page=music&mview=desk&mviews=all&dark=1', 'page=music&mview=list&mviews=all&dark=1']) { const page = await open(qs); await page.waitForTimeout(500);
  if (/shelves/.test(qs)) { const d = await M(page).locator('.covers .disc').first().evaluate((e) => getComputedStyle(e).boxShadow);
    ok('dark: the record behind each sleeve has a rim (backlog 115)', /inset/.test(d), d.slice(0, 60)); }
  if (/desk/.test(qs)) { const l = await M(page).locator('.lamp[aria-pressed="false"]:not([data-other])').first().evaluate((e) => getComputedStyle(e).backgroundColor);
    ok('dark: the Desk’s OFF lamp is not the light grey of the day (backlog 119)', l !== 'rgb(91, 100, 114)', l); }
  if (/list/.test(qs)) { const b = await M(page).locator('.stage').evaluate((e) => getComputedStyle(e).backgroundColor);
    ok('dark: the List’s player wears the theme’s deep tone, not black (backlog 119)', b !== 'rgb(17, 17, 17)', b); }
  await shut(page); }
// 13. batch 5 (0.38.22): the Desk's PAUSED lamp, Call a room without the music fill, the jukebox's one turn mark, the Scene's drawn grab
{ const page = await open('page=music&mview=desk&mviews=all');
  const lamps = await mus(page, (m) => [...m.shadowRoot.querySelectorAll('*')].filter((e) => !e.children.length && /^(PLAYING|PAUSED|ON|OFF)$/.test(e.textContent.trim())).map((e) => e.textContent.trim()));
  ok('the Desk says PAUSED for a room with its music paused (batch 5)', lamps.filter((l) => l === 'PAUSED').length === 1, lamps);
  await shut(page); }
{ const page = await open('page=music&mtab=call');
  const c = await mus(page, (m) => ({ rooms: m.shadowRoot.querySelectorAll('.mz').length, live: m.shadowRoot.querySelectorAll('.mz[data-live]').length }));
  ok('Call a room\'s rooms carry no "music on" fill (batch 5)', c.rooms > 0 && c.live === 0, c);
  await shut(page); }
{ const page = await open('page=music&mtab=juke&juke=1');
  const a = await mus(page, (m) => [...m.shadowRoot.querySelectorAll('.cnext')].map((e) => e.textContent.trim()).filter(Boolean));
  await mus(page, (m) => { m._saveJuke({ who: '' }); }); await page.waitForTimeout(300);
  const b = await mus(page, (m) => [...m.shadowRoot.querySelectorAll('.cnext')].map((e) => e.textContent.trim()).filter(Boolean));
  ok('the jukebox marks whose turn only while nobody is choosing, once (batch 5)', a.length === 0 && b.length === 1 && b[0] === 'Your turn', { choosing: a, nobody: b });
  await shut(page); }
{ const page = await open('page=music&mview=scene&mviews=all');
  const g = await mus(page, (m) => { const r = m.shadowRoot.querySelector('fh-music-scene')?.shadowRoot ?? m.shadowRoot, all = [...r.querySelectorAll('.agrab')]; return { grabs: all.length, drawn: all.filter((e) => e.querySelector('svg path')).length }; });
  ok('the Scene\'s volume grab is drawn as up and down arrows (batch 5)', g.grabs > 0 && g.drawn === g.grabs, g);
  await shut(page); }
// (batch 9, R-081) the TV's sound is not music: the rail shows "TV · Lounge" with a volume control only, and no page's header has a music chip for it.
// The header is cleared of its two stronger chips (the kitchen timer, the next event) so the music chip would show if it were offered.
{ const page = await open('page=planner');
  const set = (tv) => page.evaluate(async (tv) => { const c = document.querySelector('family-hub-card'), id = c._config.music_player, s = c.hass.states[id], t = c.hass.states['timer.kitchen'];
    const attrs = tv ? { friendly_name: s.attributes.friendly_name, source: 'TV', volume_level: 0.3 } : { friendly_name: s.attributes.friendly_name, media_title: 'ABC Jazz', media_artist: 'Radio', volume_level: 0.3 };
    c.hass = { ...c.hass, states: { ...c.hass.states, [id]: { ...s, state: 'playing', attributes: attrs }, 'timer.kitchen': { ...t, state: 'idle', attributes: { ...t.attributes, finishes_at: undefined, remaining: '0:00:00' } } } }; c._soon = []; c._page = 'planner'; await c.updateComplete; }, tv);
  const rail = () => page.evaluate(() => { const np = document.querySelector('family-hub-card').shadowRoot.querySelector('aside > .card.np'); if (!np) return null; const r = np.getBoundingClientRect(), vol = np.querySelector('input[type="range"]');
    return { text: np.textContent.replace(/\s+/g, ' ').trim(), vol: !!vol && vol.getBoundingClientRect().width > 40 && !!vol.getAttribute('aria-label'), prev: np.querySelectorAll('[aria-label="Previous track"]').length, next: np.querySelectorAll('[aria-label="Next track"]').length, h: Math.round(r.height) }; });
  const chip = () => page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'groceries'; await c.updateComplete; await new Promise((r) => setTimeout(r, 300)); const n = c.shadowRoot.querySelectorAll('.capsule [data-kind="music"]').length; c._page = 'planner'; await c.updateComplete; return n; });
  await set(true); await page.waitForTimeout(300); const t = await rail(), tc = await chip();
  ok('batch 9: with the lounge on the TV the rail reads "TV · Lounge" with a volume control, and no previous or next', !!t && t.text === 'TV · Lounge' && t.vol && t.prev === 0 && t.next === 0, t);
  await set(false); await page.waitForTimeout(300); const m = await rail(), mc = await chip();
  ok('batch 9: and no header has a music chip for the TV, where a song has one and the rail its buttons as before (guard)', tc === 0 && mc === 1 && !!m && /ABC Jazz/.test(m.text) && m.prev === 1 && m.next === 1, { tv: tc, song: mc, rail: m });
  await shut(page); }
// ---- batch 19 (R-079, part of R-114): a tap anywhere on a room's tile chooses it; only the knob slides the volume; a record that
// replaces what a room played can be put back for 8 seconds; the side shelf names the room it plays in; the player's close keeps 44 px
{ const step = async (name, f) => { try { await f(); } catch (e) { ok(name, false, String(e).split('\n')[0].slice(0, 160)); } };
  const Z = (page, id) => M(page).locator(`.mzone[data-zone="media_player.${id}"]`);
  // a point on the tile's own body: left of its knob and step buttons, between its name strip and its record
  const body = async (page, id) => { const b = await Z(page, id).boundingBox(); return [b.x + b.width * .3, b.y + b.height * .42]; };
  const under = (page, [x, y]) => page.evaluate(([x, y]) => { const e = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot.elementFromPoint(x, y); return e?.closest('.zname, .join, .puck, .vstep, .grab') ? 'a control' : e?.closest('.mzone')?.dataset.zone; }, [x, y]);
  const level = (page, id) => Z(page, id).locator('.grab').getAttribute('aria-valuenow');
  const chosen = (page, id) => mus(page, `(m) => m._cur?.entity_id === 'media_player.${id}' && m.shadowRoot.querySelector('.mzone[data-zone="media_player.${id}"] .zname')?.getAttribute('aria-pressed') === 'true'`);
  await step('batch 19: a tap on the middle of an idle room\'s tile chooses it, and its name reads pressed', async () => {
    const page = await open('page=music'); const [x, y] = await body(page, 'office'), on = await page.evaluate(([x, y]) => { const c = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot; return c.elementFromPoint(x, y)?.closest('.mzone')?.dataset.zone; }, [x, y]);
    const before = await chosen(page, 'office'); await page.mouse.click(x, y); await page.waitForTimeout(300);
    ok('batch 19: a tap on the middle of an idle room\'s tile chooses it, and its name reads pressed', on === 'media_player.office' && !before && await chosen(page, 'office'), { under: on, before, after: await chosen(page, 'office') });
    await shut(page); });
  await step('batch 19: a press on the kitchen\'s tile that travels 40 px up chooses it, sends no volume and leaves the level', async () => {
    const page = await open('page=music'); await M(page).locator('.mzone[data-zone="media_player.office"] .zname').click(); await page.waitForTimeout(300); await clear(page);
    const lv = await level(page, 'kitchen'), [x, y] = await body(page, 'kitchen'), on = await under(page, [x, y]);
    await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(80); const held = await Z(page, 'kitchen').getAttribute('data-press');
    await page.mouse.move(x, y - 40, { steps: 8 }); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(400);
    const vs = await calls(page, /volume_set/), after = await level(page, 'kitchen'), pick = await chosen(page, 'kitchen');
    ok('batch 19: a press on the kitchen\'s tile that travels 40 px up chooses it, sends no volume and leaves the level', on === 'media_player.kitchen' && pick && vs.length === 0 && after === lv, { under: on, chosen: pick, volume: vs.map((c) => c.slice(0, 80)), level: [lv, after] });
    ok('batch 19: while it is held the tile looks pressed, and not once it is let go', held !== null && await Z(page, 'kitchen').getAttribute('data-press') === null, { held });
    await shut(page); });
  await step('batch 19: a drag that starts on the knob still sets the volume (guard)', async () => {
    const page = await open('page=music'); await clear(page); const [x, y] = await mid(Z(page, 'kitchen').locator('.grab'));
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y - 60, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(400);
    const vs = await calls(page, /volume_set media_player\.kitchen/);
    ok('batch 19: a drag that starts on the knob still sets the volume (guard)', vs.length > 0 && Number(/"volume_level":([\d.]+)/.exec(vs.at(-1))?.[1]) > 0.35, vs.map((c) => c.slice(-30)));
    await shut(page); });
  await step('batch 19: a record tapped while the kitchen plays keeps "Put back" for 8 seconds, and it plays the kitchen\'s music again', async () => {
    const page = await open('page=music'); const t0 = await page.evaluate(() => Date.now()); await page.clock.pauseAt(t0 + 3000); await clear(page);
    const rec = M(page).locator('.mshelf .srec:not(.more)').first(), name = (await rec.locator('span').innerText()).trim();
    await rec.click(); await page.clock.runFor(300);
    const back = () => M(page).locator('.toast').getByRole('button', { name: 'Put back', exact: true });
    const first = await toast(page), at = [await back().count()]; await page.clock.runFor(7600); at.push(await back().count()); await page.clock.runFor(700); at.push(await back().count());
    // a second record, then its Put back: the kitchen plays again what it played before that tap (the first record)
    const playing = await mus(page, `(m) => String(m.hass.states['media_player.kitchen'].attributes.media_content_id)`);
    await M(page).locator('.mshelf .srec:not(.more)').nth(1).click(); await page.clock.runFor(300);
    await clear(page); await back().click().catch(() => {}); await page.clock.runFor(300); const put = await calls(page, /play_media media_player\.kitchen/), said = await toast(page);
    ok('batch 19: a record tapped while the kitchen plays keeps "Put back" for 8 seconds, and it plays the kitchen\'s music again', first.includes(name) && at[0] === 1 && at[1] === 1 && at[2] === 0 && playing !== 'x://1' && put.length === 1 && put[0].includes(`"${playing}"`) && /Put back as it was/.test(said),
      { toast: first.slice(0, 60), present: at, was: playing, put: put.map((c) => c.slice(0, 120)), said });
    await shut(page); });
  await step('batch 19: at wind-down a child\'s record keeps "Put back" past the fade\'s note, and Put back calls the fade off', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU' }), page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(String(e)));
    await page.clock.install({ time: new Date('2026-11-10T19:30:00+08:00') }); await page.goto('http://localhost:' + PORT + '/?look=glass&calm=1&page=music'); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700);
    const t0 = await page.evaluate(() => Date.now()); await page.clock.pauseAt(t0 + 3000);
    await M(page).locator('.mshelf .swho').nth(1).click(); await page.clock.runFor(300); await clear(page);
    await M(page).locator('.mshelf .srec:not(.more)').first().click(); await page.clock.runFor(300);
    const back = M(page).locator('.toast').getByRole('button', { name: 'Put back', exact: true }), fade = await calls(page, /fh_music_sleep/);
    await page.clock.runFor(4000); const at4 = [await back.count(), await toast(page)]; await page.clock.runFor(3400); const at7 = await back.count();
    await clear(page); await back.click().catch(() => {}); await page.clock.runFor(300); const after = await calls(page, /fh_music_sleep|play_media media_player\.kitchen/);
    ok('batch 19: at wind-down a child\'s record keeps "Put back" past the fade\'s note, and Put back calls the fade off', fade.length === 1 && at4[0] === 1 && at7 === 1 && after.some((c) => /turn_off/.test(c)) && after.some((c) => /play_media .*x:\/\/1/.test(c)),
      { fade: fade.map((c) => c.slice(0, 60)), at4, at7, after: after.map((c) => c.slice(0, 90)) });
    await ctx.close(); });
  await step('batch 19: the side shelf\'s heading names the room a tapped record plays in, and follows the room chosen', async () => {
    const page = await open('page=music'); const h = () => M(page).locator('.mshelf .shead b').innerText();
    const cut = await mus(page, (m) => [...m.shadowRoot.querySelectorAll('.mshelf .shead b > span')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
    const a = await h(); const [x, y] = await body(page, 'office'); await page.mouse.click(x, y); await page.waitForTimeout(300); const b = await h();
    ok('batch 19: the side shelf\'s heading names the room a tapped record plays in, and follows the room chosen', /Family shelf/i.test(a) && /Kitchen/i.test(a) && /Office/i.test(b) && !/Kitchen/i.test(b) && cut.length === 0, { before: a, after: b, cut });
    await shut(page); });
  await step('batch 19 (R-114): "Hide the player" is at least 44 card px both ways', async () => {
    const page = await open('page=music&mviews=all&mview=scene'); await mus(page, (m) => [...m.shadowRoot.querySelectorAll('[aria-label="Show the full player"]')].find((e) => e.getClientRects().length)?.click()); await page.waitForTimeout(500);
    const b = await M(page).getByRole('button', { name: 'Hide the player' }).evaluateAll((n) => n.filter((e) => e.getClientRects().length).map((e) => { const c = getComputedStyle(e); return [parseFloat(c.width), parseFloat(c.height), c.position]; }));
    ok('batch 19 (R-114): "Hide the player" is at least 44 card px both ways', b.length > 0 && b.every(([w, h]) => w >= 43.5 && h >= 43.5), b);
    await shut(page); }); }
// ---- end batch 19 ----
// ---- batch 38 (R-097 in part): words typed in Call a room's message or Music's search keep the panel three minutes ----
{ const hush = (page) => page.evaluate(async () => { const c = document.querySelector('family-hub-card'); for (const [id, x] of Object.entries(c.hass.states)) if (id.startsWith('media_player.') && x.state === 'playing') c.hass.states[id] = { ...x, state: 'paused' }; c.hass = { ...c.hass }; await c.updateComplete; });
  const where = (page) => page.evaluate(() => document.querySelector('family-hub-card')._page);
  /* the preview's music is paused first, so home is the planner, not Music; no kitchen timer, and typed on the panel's keys, as on the wall
     (the screensaver's three minutes and the words' three minutes meet) */
  const keys = async (page, word) => { for (const k of word) await M(page).locator('.keys .key').filter({ hasText: new RegExp(`^${k}$`, 'i') }).first().click(); };
  for (const [tab, box, what] of [['call', '.sayrow .field', 'a call message'], ['search', '.sbar .field', 'a Music search']]) {
    const L = `batch 38: three letters typed as ${what} on the panel's keys, the screensaver due at three minutes, the panel left: at 36 s and at 2 min 50 s Music and the letters are still there; at 3 min 5 s it has gone home`; let page;
    try { page = await open(`page=music&mtab=${tab}&home=30&idle=3&artn=3`); await hush(page); const f = M(page).locator(box).first();
      await f.click(); await page.waitForTimeout(400); await keys(page, 'hel'); await page.waitForTimeout(200);
      const look = async () => ({ page: await where(page), words: await f.inputValue().catch(() => '') });
      await page.clock.runFor(36_000); await page.waitForTimeout(200); const at36 = await look();
      await page.clock.runFor(134_000); await page.waitForTimeout(200); const at170 = await look();
      await page.clock.runFor(15_000); await page.waitForTimeout(300); const at185 = await where(page);
      ok(L, at36.page === 'music' && at36.words === 'Hel' && at170.page === 'music' && at170.words === 'Hel' && at185 === 'planner', { at36, at170, at185 });
    } catch (e) { ok(L, false, String(e?.message ?? e).split('\n')[0].slice(0, 140)); } finally { await page?.context().close(); } }
  const G = 'batch 38 (a guard): a search typed and run: its words are sent, and the panel goes home at the plain wait (gone by 36 s)'; let page;
  try { page = await open('page=music&mtab=search&home=30&timer=0'); await hush(page); const f = M(page).locator('.sbar .field').first();
    await f.click(); await page.waitForTimeout(400); await keys(page, 'blu'); await M(page).locator('.sbar .pill.primary').click(); await page.waitForTimeout(1500);
    const r = { words: await f.inputValue().catch(() => '') };
    await page.clock.runFor(36_000); await page.waitForTimeout(300); r.at36 = await where(page);
    ok(G, r.words === 'Blu' && r.at36 === 'planner', r);
  } catch (e) { ok(G, false, String(e?.message ?? e).split('\n')[0].slice(0, 140)); } finally { await page?.context().close(); }
}
// ---- end batch 38 ----

// ---- batch 45 (R-082, R-085 in part, Music's coach lines): one room's sleep fade is called off alone, and "will fade out" is said once the start is accepted;
// a jukebox pick reads Up next, then Playing, and Played only afterwards; a coach line stays for its reading time, and nothing moves on by itself in calm mode ----
{ const line = async (name, f) => { let page; try { page = await f((p) => { page = p; return p; }); } catch (e) { ok(name, false, String(e?.message ?? e).split('\n')[0].slice(0, 160)); } finally { await page?.context().close().catch(() => {}); } };
  const focus = async (page, id) => { await mus(page, `(m) => { m._coach = false; m._peek = true; m._focus = 'media_player.${id}'; }`); await page.waitForTimeout(350); };
  const sleepBtn = (page) => M(page).locator('.stage button.tog').filter({ hasText: /Sleep \d+|min left/ });
  const press = async (page, id) => { await focus(page, id); await sleepBtn(page).click({ timeout: 3000 }); await page.waitForTimeout(350); };
  const reads = async (page, id) => { await focus(page, id); return (await sleepBtn(page).innerText({ timeout: 3000 })).replace(/\s+/g, ' ').trim(); };
  const scripts = (page) => calls(page, /^script\./);
  // R-082: with the script listing `cancel`, and fades started for two rooms, cancelling one sends one call that names the room, and never switches the script off
  await line('batch 45: the sleep script lists “cancel”; fades run in the kitchen and the office; Cancel in the office sends one script call carrying cancel and that room, no script.turn_off; the kitchen still reads its minutes', async (keep) => {
    const page = keep(await open('page=music&sleepcancel=1')); await press(page, 'kitchen'); await press(page, 'office'); const both = [await reads(page, 'kitchen'), await reads(page, 'office')];
    await clear(page); await sleepBtn(page).click(); await page.waitForTimeout(350); const sent = await scripts(page), said = await toast(page), after = [await reads(page, 'office'), await reads(page, 'kitchen')];
    ok('batch 45: the sleep script lists “cancel”; fades run in the kitchen and the office; Cancel in the office sends one script call carrying cancel and that room, no script.turn_off; the kitchen still reads its minutes',
      /Kitchen: 30 min left/.test(both[0]) && /Office: 30 min left/.test(both[1]) && sent.length === 1 && /^script\.fh_music_sleep /.test(sent[0]) && /"player":"media_player\.office"/.test(sent[0]) && /"cancel":true/.test(sent[0]) && !/turn_off/.test(sent.join()) && /Sleep fade cancelled in Office/.test(said) && /Sleep 30/.test(after[0]) && /Kitchen: 30 min left/.test(after[1]), { both, sent, said, after });
    return page; });
  await line('batch 45 (a guard): the script does not list “cancel”: Cancel sends today’s call (script.turn_off on the script) and nothing carrying cancel', async (keep) => {
    const page = keep(await open('page=music')); await press(page, 'kitchen'); await press(page, 'office'); await clear(page); await sleepBtn(page).click(); await page.waitForTimeout(350); const sent = await scripts(page);
    ok('batch 45 (a guard): the script does not list “cancel”: Cancel sends today’s call (script.turn_off on the script) and nothing carrying cancel', sent.length === 1 && /^script\.turn_off script\.fh_music_sleep/.test(sent[0]) && !/cancel/.test(sent.join()), sent);
    const said = await toast(page), after = [await reads(page, 'office'), await reads(page, 'kitchen')];
    ok('batch 45: and since that ends every room’s fade, the line says “Sleep fade cancelled in every room” and neither room still reads minutes left', /Sleep fade cancelled in every room/.test(said) && !/cancelled in Office/.test(said) && /Sleep 30/.test(after[0]) && /Sleep 30/.test(after[1]), { said, after });
    return page; });
  await line('batch 45: a fade is started through script.turn_on with the room and the minutes as its variables (it answers at once), never the script’s own service', async (keep) => {
    const page = keep(await open('page=music')); await focus(page, 'kitchen'); await clear(page); await sleepBtn(page).click(); await page.waitForTimeout(350); const sent = await scripts(page), said = await toast(page);
    ok('batch 45: a fade is started through script.turn_on with the room and the minutes as its variables (it answers at once), never the script’s own service', sent.length === 1 && /^script\.turn_on script\.fh_music_sleep \{"variables":\{"player":"media_player\.kitchen","minutes":30\}\}/.test(sent[0]) && /Kitchen will fade out in 30 minutes/.test(said), { sent, said });
    return page; });
  await line('batch 45: a start Home Assistant refuses says “The sleep fade didn’t start”, never “will fade out”, and the button still reads Sleep 30', async (keep) => {
    const page = keep(await open('page=music')); await focus(page, 'kitchen'); await page.evaluate(() => { window.__sleepFail = true; }); await sleepBtn(page).click(); await page.waitForTimeout(350); const said = (await toast(page)).replace(/’/g, "'"), btn = await reads(page, 'kitchen');
    ok('batch 45: a start Home Assistant refuses says “The sleep fade didn’t start”, never “will fade out”, and the button still reads Sleep 30', /The sleep fade didn't start\. Try again in a moment\./.test(said) && !/will fade out/.test(said) && /Sleep 30/.test(btn) && !/min left/.test(btn), { said, btn });
    return page; });

  // R-085: a pick added to a playing queue
  const stopped = async (page) => { const t = await page.evaluate(() => Date.now()); await page.clock.pauseAt(new Date(t + 300)); await page.waitForTimeout(150); };
  const tick = async (page, ms) => { await page.clock.runFor(ms); await page.waitForTimeout(250); };
  const row = (page, name) => M(page).locator('.pickrow').filter({ hasText: name });
  const at = async (page, name) => ({ word: (await row(page, name).locator('.when').innerText({ timeout: 3000 })).replace(/^[^A-Za-z]+/, '').trim(), at: await row(page, name).getAttribute('data-at'), grey: await row(page, name).evaluate((e) => e.classList.contains('played')) });
  const song = async (page, room, title, id, state = 'playing') => { await page.evaluate(([room, title, id, state]) => { const c = document.querySelector('family-hub-card'), k = c.hass.states['media_player.' + room]; c.hass.states['media_player.' + room] = { ...k, state, attributes: { ...k.attributes, media_title: title, media_content_id: id } }; c.hass = { ...c.hass }; }, [room, title, id, state]); await page.waitForTimeout(300); };
  const add = (page, name, uri) => mus(page, `(m) => { m._saveJuke({ on: true, who: 'Riley', picks: [] }); m._addPick({ name: '${name}', uri: '${uri}', type: 'track' }); m._tab = 'juke'; }`);
  await line('batch 45: a pick added while the kitchen plays reads “Up next” two seconds later (not “Played”), and is not greyed', async (keep) => {
    const page = keep(await open('page=music')); await mus(page, `(m) => { m._coach = false; m._tab = 'juke'; m._focus = 'media_player.kitchen'; }`); await page.waitForTimeout(700); await stopped(page); await clear(page);
    await add(page, 'Riptide', 'apple_music://track/104'); await tick(page, 2000); const next = await at(page, 'Riptide'), sent = await calls(page, /play_media/);
    ok('batch 45: a pick added while the kitchen plays reads “Up next” two seconds later (not “Played”), and is not greyed', next.word === 'Up next' && next.at === 'next' && !next.grey && sent.length === 1 && /media_player\.kitchen .*track\/104.*"enqueue":"replace_next"/.test(sent[0]), { next, sent });
    await song(page, 'kitchen', 'Riptide', 'apple_music://track/104'); const playing = await at(page, 'Riptide');
    await song(page, 'kitchen', 'Keepy Uppy', 'x://keepy'); const played = await at(page, 'Riptide');
    ok('batch 45: when the kitchen moves on to it, it reads “Playing”; when the kitchen moves on again, “Played” and greyed', playing.word === 'Playing' && playing.at === 'playing' && !playing.grey && played.word === 'Played' && played.at === 'played' && played.grey, { playing, played });
    return page; });
  await line('batch 45: a pick that starts a quiet room reads “Playing” while it plays, and “Played” once the room has stopped', async (keep) => {
    const page = keep(await open('page=music')); await mus(page, `(m) => { m._coach = false; m._tab = 'juke'; m._focus = 'media_player.office'; }`); await page.waitForTimeout(700); await stopped(page);
    await add(page, 'Nakamarra', 'apple_music://track/103'); await tick(page, 2000); const playing = await at(page, 'Nakamarra'), state = await mus(page, `(m) => m.hass.states['media_player.office'].state`);
    await song(page, 'office', '', '', 'idle'); await tick(page, 500); const played = await at(page, 'Nakamarra');
    ok('batch 45: a pick that starts a quiet room reads “Playing” while it plays, and “Played” once the room has stopped', state === 'playing' && playing.word === 'Playing' && !playing.grey && played.word === 'Played' && played.grey, { state, playing, played });
    return page; });

  await line('batch 45: a pick that starts a paused room (its old song still shown) reads “Playing” once the room plays it, never “Played” while it plays', async (keep) => {
    const page = keep(await open('page=music')); await mus(page, `(m) => { m._coach = false; m._tab = 'juke'; m._focus = 'media_player.kitchen'; }`); await page.waitForTimeout(500);
    await song(page, 'kitchen', 'Dance Mode', 'x://1', 'paused'); await page.waitForTimeout(400); await stopped(page);
    await add(page, 'Steer', 'apple_music://track/105'); await tick(page, 2000); const playing = await at(page, 'Steer'), room = await mus(page, `(m) => [m.hass.states['media_player.kitchen'].state, m.hass.states['media_player.kitchen'].attributes.media_content_id]`);
    ok('batch 45: a pick that starts a paused room (its old song still shown) reads “Playing” once the room plays it, never “Played” while it plays', room[0] === 'playing' && /track\/105/.test(room[1]) && playing.word === 'Playing' && !playing.grey, { room, playing });
    return page; });

  // Music's coach lines
  const hint = (page) => M(page).locator('.hint[data-on]').innerText().catch(() => ''), teach = (page) => M(page).locator('.panel').getAttribute('data-teach');
  const q = (page) => M(page).getByRole('button', { name: 'How this view works' });
  const words = (t) => t.replace(/^\d of \d/, '').trim().split(/\s+/).length;
  await line('batch 45: a coach line of 14 words or more is still shown 6 seconds after it appears, and gone once its reading time is over', async (keep) => {
    const page = keep(await open('page=music', { calm: false })); await page.waitForTimeout(400); await stopped(page);
    const first = await hint(page); await q(page).click({ timeout: 3000 }); await q(page).click({ timeout: 3000 }); await page.waitForTimeout(250); const shown = await hint(page); // the first line is showing (the day's first visit): “?” twice brings the third
    await tick(page, 6000); const at6 = await hint(page); await tick(page, Math.max(4500, words(shown) * 450) - 6000 + 300); const at7 = await hint(page); // its reading time: 450 ms a word
    ok('batch 45: a coach line of 14 words or more is still shown 6 seconds after it appears, and gone once its reading time is over', /^1 of 3/.test(first) && /^3 of 3/.test(shown) && words(shown) >= 14 && at6 === shown && at7 === '', { first: first.slice(0, 6), words: words(shown), shown: shown.slice(0, 40), at6: at6.slice(0, 12), at7 });
    return page; });
  await line('batch 45 (a guard if it passes on the older build): a tap elsewhere ends the line showing, a second after it appeared', async (keep) => {
    const page = keep(await open('page=music', { calm: false })); await page.waitForTimeout(400); await stopped(page); const shown = await hint(page);
    await tick(page, 1000); await M(page).locator('.mzone[data-zone="media_player.office"] .zname').click({ timeout: 3000 }); await page.waitForTimeout(250); const after = await hint(page), ringed = await teach(page);
    ok('batch 45 (a guard if it passes on the older build): a tap elsewhere ends the line showing, a second after it appeared', /^1 of 3/.test(shown) && after === '' && ringed === null, { shown: shown.slice(0, 12), after, ringed });
    return page; });
  for (const [how, opts] of [['in calm mode', { calm: true }], ['under reduced motion', { calm: false, reduce: true }]]) {
    const L = `batch 45: ${how} the first line holds still for its reading time (the same words and the same ring at each second, no fade on the line) and then goes: the second never comes by itself`;
    await line(L, async (keep) => { const page = keep(await open('page=music', opts)); await page.waitForTimeout(400); await stopped(page); const seen = [];
      for (let i = 0; i < 5; i++) { seen.push([(await hint(page)).slice(0, 6), await teach(page)]); await tick(page, 1000); }
      const still = await mus(page, `(m) => m.hasAttribute('data-still')`), fade = await M(page).locator('.hint').evaluate((h) => getComputedStyle(h).transitionDuration);
      await tick(page, 1500); const end = [await hint(page), await teach(page)];
      ok(L, still && seen.every(([h, t]) => h === '1 of 3' && t === 'move') && /^0s/.test(fade) && end[0] === '' && end[1] === null, { still, seen, fade, end });
      await q(page).click({ timeout: 3000 }); await page.waitForTimeout(200); const a1 = (await hint(page)).slice(0, 6); await q(page).click({ timeout: 3000 }); await page.waitForTimeout(200); const a2 = (await hint(page)).slice(0, 6);
      ok(`batch 45 (a guard): ${how} “?” still brings the first line, and “?” again the second`, a1 === '1 of 3' && a2 === '2 of 3', [a1, a2]);
      return page; }); }
}
// ---- end batch 45 ----
// ---- batch 77 (the owner's ask of 20 Dec): a room shows what is really playing, also music started on the speaker itself (the Sonos app, Siri,
// a phone by AirPlay). The preview's &outside=<rooms> gives those rooms the speaker's own player beside Music Assistant's, named the same;
// a line plays music on it by a push of state, as Home Assistant would ----
{ const line = async (name, f) => { let page; try { page = await f((p) => { page = p; return p; }); } catch (e) { ok(name, false, String(e?.message ?? e).split('\n')[0].slice(0, 160)); } finally { await page?.context().close().catch(() => {}); } };
  const PIC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  /** a push of state, as Home Assistant sends one: a new states object with this entity changed */
  const push = (page, id, state, attrs = {}) => page.evaluate(([id, state, attrs]) => { const c = document.querySelector('family-hub-card'), k = c.hass.states[id]; c.hass = { ...c.hass, states: { ...c.hass.states, [id]: { ...k, state, attributes: { ...k.attributes, ...attrs } } } }; }, [id, state, attrs]).then(() => page.waitForTimeout(350));
  const SONG_A = { media_title: 'Song A', media_artist: 'Band A', media_content_type: 'music', entity_picture: PIC };
  const zone = (page, id) => M(page).locator(`.mzone[data-zone="media_player.${id}"]`);
  const tile = async (page, id) => { const z = zone(page, id); return { playing: await z.evaluate((e) => e.hasAttribute('data-playing')), words: (await z.locator('.zname').innerText({ timeout: 3000 })).replace(/\s+/g, ' ').trim(), mark: await z.locator('[data-outside]').count(), art: await z.locator('.puck').getAttribute('style').catch(() => '') ?? '' }; };
  const focus = async (page, id) => { await mus(page, `(m) => { m._coach = false; m._peek = true; m._focus = 'media_player.${id}'; }`); await page.waitForTimeout(400); };
  const hero = async (page) => (await M(page).locator('.stage .titles').innerText({ timeout: 3000 })).replace(/\s+/g, ' ').trim();
  const L1 = 'batch 77: Music Assistant’s Lounge idle and the Sonos’s own player playing “Song A”: the Lounge tile reads playing with “Song A” and its cover, and the player shows “Song A” and its artist';
  await line(L1, async (keep) => { const page = keep(await open('page=music&outside=lounge_room_sonos')); await mus(page, `(m) => { m._coach = false; }`);
    await push(page, 'media_player.lounge_room_sonos_own', 'playing', SONG_A); const t = await tile(page, 'lounge_room_sonos'); await focus(page, 'lounge_room_sonos'); const h = await hero(page);
    ok(L1, t.playing && /Song A/.test(t.words) && t.art.includes(PIC) && /Song A/.test(h) && /Band A/.test(h), { t: { ...t, art: t.art.includes(PIC) }, h }); return page; });
  const L2 = 'batch 77: that tile and the player carry the mark “Started elsewhere”, and both lose it once Music Assistant’s copy plays';
  await line(L2, async (keep) => { const page = keep(await open('page=music&outside=lounge_room_sonos')); await push(page, 'media_player.lounge_room_sonos_own', 'playing', SONG_A); await focus(page, 'lounge_room_sonos');
    const before = { tile: (await tile(page, 'lounge_room_sonos')).mark, words: await M(page).locator('.mzone[data-zone="media_player.lounge_room_sonos"] [data-outside]').innerText().catch(() => ''), hero: await M(page).locator('.stage [data-outside]').count() };
    await push(page, 'media_player.lounge_room_sonos', 'playing', { media_title: 'Keepy Uppy', media_artist: 'Bluey' }); const t = await tile(page, 'lounge_room_sonos'), after = { tile: t.mark, hero: await M(page).locator('.stage [data-outside]').count(), words: t.words };
    ok(L2, before.tile === 1 && before.words === 'Started elsewhere' && before.hero === 1 && after.tile === 0 && after.hero === 0 && /Keepy Uppy/.test(after.words), { before, after }); return page; });
  const L3 = 'batch 77: Pause on that room goes to the Sonos’s own player (media_play_pause), never to Music Assistant’s; “Quieter” sends volume_set to the Sonos’s own player too';
  await line(L3, async (keep) => { const page = keep(await open('page=music&outside=lounge_room_sonos')); await push(page, 'media_player.lounge_room_sonos_own', 'playing', SONG_A); await focus(page, 'lounge_room_sonos'); await clear(page);
    await M(page).locator('.stage .ctl .go').click({ timeout: 3000 }); await page.waitForTimeout(400); const pause = await calls(page, /^media_player\./);
    await mus(page, `(m) => { m._peek = false; }`); await page.waitForTimeout(400); // the player is put away: it lies over the tile's “Quieter”
    await clear(page); await zone(page, 'lounge_room_sonos').getByRole('button', { name: 'Quieter in Lounge' }).click({ timeout: 3000 }); await page.waitForTimeout(400); const vol = await calls(page, /^media_player\./);
    ok(L3, pause.length === 1 && /^media_player\.media_play_pause media_player\.lounge_room_sonos_own /.test(pause[0]) && vol.length === 1 && /^media_player\.volume_set media_player\.lounge_room_sonos_own /.test(vol[0]), { pause, vol }); return page; });
  const L4 = 'batch 77 (a guard: main shows only Music Assistant’s): with both copies playing, Music Assistant’s wins: through four pushes of the Sonos’s own title the tile reads only Music Assistant’s, with no mark';
  await line(L4, async (keep) => { const page = keep(await open('page=music&outside=lounge_room_sonos')); await push(page, 'media_player.lounge_room_sonos', 'playing', { media_title: 'Keepy Uppy', media_artist: 'Bluey' }); const seen = [];
    for (const n of ['A', 'B', 'C', 'D']) { await push(page, 'media_player.lounge_room_sonos_own', 'playing', { ...SONG_A, media_title: `Song ${n}` }); const t = await tile(page, 'lounge_room_sonos'); seen.push(`${t.words}|${t.mark}`); }
    ok(L4, seen.every((x) => /Keepy Uppy/.test(x) && !/Song/.test(x) && x.endsWith('|0')), seen); return page; });
  const L5 = 'batch 77 (a guard): the Sonos’s own player carrying the TV’s sound never shows as music: the Lounge tile stays quiet, with no mark';
  await line(L5, async (keep) => { const page = keep(await open('page=music&outside=lounge_room_sonos')); await push(page, 'media_player.lounge_room_sonos_own', 'playing', { source: 'TV', media_title: 'TV', media_content_id: 'x-sonos-htastream:RINCON_1:spdif', media_content_type: 'music' });
    const t = await tile(page, 'lounge_room_sonos'); ok(L5, !t.playing && /Quiet/.test(t.words) && t.mark === 0, t); return page; });
  const L6 = 'batch 77: the Sonos’s own new title reaches the tile with the next push of state, with no call sent';
  await line(L6, async (keep) => { const page = keep(await open('page=music&outside=lounge_room_sonos')); await push(page, 'media_player.lounge_room_sonos_own', 'playing', SONG_A); await clear(page);
    await push(page, 'media_player.lounge_room_sonos_own', 'playing', { ...SONG_A, media_title: 'Song B' }); const t = await tile(page, 'lounge_room_sonos'), sent = await calls(page, /^(media_player|music_assistant)\./);
    ok(L6, /Song B/.test(t.words) && !/Song A/.test(t.words) && sent.length === 0, { words: t.words, sent }); return page; });
  const L7 = 'batch 77: after Riley’s bedtime, “Louder” on his room playing music from his HomePod itself asks first and sends nothing; after the PIN the volume goes to the HomePod’s own player';
  await line(L7, async (keep) => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU' }); const page = keep(await ctx.newPage()); page.on('pageerror', (e) => errs.push(String(e)));
    await page.clock.install({ time: new Date('2026-11-10T20:30:00+08:00') }); await page.goto(`http://localhost:${PORT}/?look=glass&calm=1&page=music&outside=rileys_homepod`); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700);
    await push(page, 'media_player.rileys_homepod_own', 'playing', { media_title: 'Sleep Sounds', media_artist: 'Rain', media_content_type: 'music', app_id: 'com.apple.Music' }); await mus(page, `(m) => { m._coach = false; }`); await clear(page);
    const t = await tile(page, 'rileys_homepod'); await zone(page, 'rileys_homepod').getByRole('button', { name: /^Louder in / }).click({ timeout: 3000 }); await page.waitForTimeout(400);
    const pad = await M(page).locator('fh-pin').count(), why = await M(page).locator('fh-pin').getAttribute('reason').catch(() => ''), first = await calls(page, /volume_set/);
    if (pad) await pin(page); const after = await calls(page, /volume_set/);
    ok(L7, t.playing && /Sleep Sounds/.test(t.words) && pad === 1 && /after bedtime/.test(why ?? '') && first.length === 0 && after.length === 1 && /media_player\.rileys_homepod_own /.test(after[0]), { t: t.words, pad, why, first, after }); return page; });
  const L8 = 'batch 77: Music Assistant’s Lounge paused on an old queue while the Sonos plays its own music: no queue is asked for, and Up next says what plays was started elsewhere (no rows)';
  await line(L8, async (keep) => { const page = keep(await open('page=music&outside=lounge_room_sonos')); await push(page, 'media_player.lounge_room_sonos', 'paused', { media_title: 'Old song', media_content_id: 'apple_music://track/1' });
    await push(page, 'media_player.lounge_room_sonos_own', 'playing', SONG_A); await page.evaluate(() => { window.__queueAsked = []; }); await mus(page, `(m) => { m._coach = false; m._focus = 'media_player.lounge_room_sonos'; m._tab = 'next'; }`); await page.waitForTimeout(800);
    const asked = await page.evaluate(() => (window.__queueAsked ?? []).filter((e) => e === 'media_player.lounge_room_sonos').length), words = (await M(page).locator('.body').innerText({ timeout: 3000 })).replace(/\s+/g, ' '), rows = await M(page).locator('.uprow').count();
    ok(L8, asked === 0 && /started elsewhere/.test(words) && rows === 0, { asked, words: words.slice(0, 160), rows }); return page; });
}
// ---- end batch 77 ----
console.log(`\n${pass} passed, ${fails.length} failed${fails.length ? ': ' + fails.join(' | ') : ''}`);
console.log('errors:', errs.length ? errs.join('\n') : 'none');

await browser.close(); srv.close(); process.exit(fails.length ? 1 : 0);
