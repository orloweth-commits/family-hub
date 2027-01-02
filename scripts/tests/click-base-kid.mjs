// click-base, kid part (split from click-base.mjs by page, 23 Nov 2026: plan section 3, backlog 52 and 34): a child's page: days off, the row tap, practice, wind-down, rewards, feelings, the youngest's page, the studio, a chat asked for, Ask from his page.
// Each section runs in its own block: one that stops (a missing element) prints a FAIL line naming it and the next section carries on (backlog 34).
import fs from 'node:fs'; import path from 'node:path';
import { browser, ctx, srv, errs, PORT, PREV, ROOT, HOME, MORE, open, openAt, shot, ok, calls, toastOf, sr, srStudio, ratio, section, finish } from './lib/click.mjs';
let page;

await section('2. days off: not a button on the child’s page any more; it lives in th', async () => {
// 2. days off: not a button on the child's page any more; it lives in the child's settings (behind the PIN), then one big button per day
page = await open('look=glass&page=kid&kid=0');
{ const a = await page.getByRole('button', { name: /Good days/ }).count(), b = await page.locator('fh-kid .dots i:not(.g)').count(); console.log('good days is a button (expect 0):', a, '| empty day slots (expect 0):', b, ok(a === 0 && b === 0)); }
await page.getByRole('button', { name: 'Riley’s settings' }).click(); await page.waitForTimeout(300);
for (const d of '1234') await page.getByRole('button', { name: d, exact: true }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: 'Mark days off' }).click(); await page.waitForTimeout(400);
console.log('days sheet open:', await page.getByRole('dialog', { name: 'Days off' }).count());
const wed = page.getByRole('button', { name: /^Wed/ }); const box = await wed.boundingBox(); console.log('day button size:', Math.round(box.width) + 'x' + Math.round(box.height));
await shot(page, 'c-days'); await page.getByRole('button', { name: 'Done', exact: true }) /* (batch 75) exact: a part of the day that is over reads “… not done” */.click();

// 3. the whole chore row ticks the job (tap the far right of the row, on the points chip)
const row = page.locator('fh-kid .job').filter({ hasText: 'Unpack the dishwasher' }); const rb = await row.boundingBox();
await page.mouse.click(rb.x + rb.width - 30, rb.y + rb.height / 2); await page.waitForTimeout(500);
console.log('row tap ticks job:', await row.evaluate((e) => e.classList.contains('done')));

// 4. practice timer shows a wedge and can be stopped
await page.getByRole('button', { name: 'Show all' }).click().catch(() => {});
const play = page.getByRole('button', { name: /Start 15 minute timer/ });
if (await play.count()) { await play.scrollIntoViewIfNeeded(); await play.click(); await page.waitForTimeout(600);
  console.log('practice wedge:', await page.locator('fh-kid .play.going svg.tface').count(), 'label:', await page.locator('fh-kid .play.going').getAttribute('aria-label')); await shot(page, 'c-practice'); }
else console.log('practice button not found');
await page.close();
});
await section('6. wind-down: bedtime wedge (Max’s bedtime 7:30 pm, at 7:10 pm)', async () => {
// 6. wind-down: bedtime wedge (Max's bedtime 7:30 pm, at 7:10 pm)
page = await open('look=orbit&page=kid&kid=2', '19:10');
console.log('bed wedge:', await page.locator('fh-kid .bedclock').getAttribute('aria-label').catch(() => 'missing')); await shot(page, 'c-wind');
await page.close();
});
await section('rewards: one tap never spends; the row asks, and both answers are 52 p', async () => {
// rewards: one tap never spends; the row asks, and both answers are 52 px (finding 8)
page = await open('look=glass&page=kid&kid=0');
const spent = async () => /"points":-50/.test(await calls(page));
await page.getByRole('button', { name: /Extra screen time/ }).click(); await page.waitForTimeout(300);
const yes = page.locator('fh-kid .rw.ask').getByRole('button', { name: 'Yes' }), no = page.locator('fh-kid .rw.ask').getByRole('button', { name: 'Not now' });
console.log('reward tapped once: spent', await spent(), '| asks:', (await page.locator('fh-kid .rw.ask .q').innerText()).replace(/\s+/g, ' '), '| buttons', Math.round((await yes.boundingBox()).height), Math.round((await no.boundingBox()).height));
await no.click(); await page.waitForTimeout(200); console.log('not now: spent', await spent(), '| chip reads:', (await page.locator('fh-kid .rw .cost').first().innerText()).trim());
await page.getByRole('button', { name: /Extra screen time/ }).click(); await page.waitForTimeout(200); await page.locator('fh-kid .rw.ask').getByRole('button', { name: 'Yes' }).click(); await page.waitForTimeout(300);
console.log('yes: spent', await spent());
// one job ticked with others left is not "everything" (finding 10); a touch answers on the way down, and a swallowed second tap wiggles (finding 12)
const hw = page.locator('fh-kid .job').filter({ hasText: 'Homework' });
await page.waitForTimeout(3000); await hw.dispatchEvent('pointerdown'); console.log('pointer-down answers at once:', await hw.evaluate((e) => e.hasAttribute('data-just')));
await hw.click(); await page.waitForTimeout(500);
console.log('one job ticked, toast:', JSON.stringify(await toastOf(page, 'fh-kid')), '(not "everything")');
await hw.click(); console.log('tap inside the 2 s guard wiggles:', await hw.evaluate((e) => e.hasAttribute('data-nope')));
console.log('filled buttons on the page:', await page.locator('fh-kid').evaluate((k) => { const probe = document.createElement('i'); probe.style.background = 'var(--primary)'; k.shadowRoot.querySelector('.jobs').appendChild(probe); const c = getComputedStyle(probe).backgroundColor; probe.remove(); return [...k.shadowRoot.querySelectorAll('button')].filter((b) => getComputedStyle(b).backgroundColor === c).map((b) => b.textContent.trim().slice(0, 16)).join(',') || 'none'; }), '(at most the current job’s timer) | small targets:', await page.locator('fh-kid').evaluate((k) => [...k.shadowRoot.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 43.5 && b.getBoundingClientRect().height > 0).map((b) => b.className).join(',') || 'none'));
// feelings: the note is real and nothing promises a visit (finding 11)
await page.evaluate(() => { window.__chat = []; document.addEventListener('fh-kid-wants-chat', (e) => window.__chat.push(e.detail)); });
await page.locator('fh-kid').getByRole('button', { name: 'sad' }).click(); await page.waitForTimeout(200); await page.getByRole('button', { name: /Chat later/ }).click(); await page.waitForTimeout(300);
console.log('chat: event', JSON.stringify(await page.evaluate(() => window.__chat)), '| child reads:', await toastOf(page, 'fh-kid'), '| note:', (await calls(page)).split('\n').filter((c) => /persistent_notification/.test(c)).join('').replace(/.*"message":"([^"]*)".*/, '$1'));
await page.close();
// Max: his aids are low, "jobs first" is kept, and all done is a picture with one big button (finding 9)
{ const wall = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU' }); const p = await wall.newPage(); await p.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') }); await p.goto('http://localhost:' + PORT + '/?look=glass&page=kid&kid=2'); await p.waitForFunction('window.__ready === true'); await p.waitForTimeout(900);
  await p.getByRole('button', { name: /My stars/ }).click(); await p.waitForTimeout(300);
  const rd = await p.getByRole('button', { name: 'Read my jobs' }).boundingBox(), tabs = await p.locator('fh-kid .tabcard').boundingBox(), feel = await p.locator('fh-kid section[aria-label="How are you feeling"]').boundingBox();
  console.log('Max on the wall: reader', Math.round(rd.width) + ' px, centre y', Math.round(rd.y + rd.height / 2), '(> 540) | feelings card under the stars panel, in the lower half:', feel.y > tabs.y && feel.y > 540, '| reward pictures:', (await p.locator('fh-kid .rw .rpic').allInnerTexts()).join(' '), '| reward stars drawn:', await p.locator('fh-kid .rw .sstar').count());
  await p.getByRole('button', { name: /My look/ }).click(); await p.waitForTimeout(300);
  console.log('My look with a job left: studio open', await p.locator('fh-studio').count(), '| toast (expect none):', JSON.stringify(await toastOf(p, 'fh-kid')), ok(!(await toastOf(p, 'fh-kid'))), '| button reads:', (await p.locator('fh-kid .studio').innerText()).trim(), '| padlock:', await p.locator('fh-kid .studio[data-locked] svg').count());
  await p.locator('fh-kid .pic.big').click(); await p.waitForTimeout(1200);
  const see = p.getByRole('button', { name: 'See what I did' }), sb2 = await see.boundingBox(), tb = await p.locator('fh-kid .toast').boundingBox().catch(() => null);
  console.log('Max all done: picture', await p.locator('fh-kid .party svg').count() > 0, '| button', Math.round(sb2.height) + ' px high | toast over the button:', !!tb && tb.y < sb2.y + sb2.height && tb.y + tb.height > sb2.y && tb.x < sb2.x + sb2.width && tb.x + tb.width > sb2.x);
  await wall.close(); }
});
await section('a child asks for a chat: a chip for the parents on the shared pages (p', async () => {
// ---- a child asks for a chat: a chip for the parents on the shared pages (polish round 2) ----
{ const p = await open('look=glass&page=kid&kid=0');
  await p.locator('fh-kid').getByRole('button', { name: 'sad' }).click(); await p.waitForTimeout(200); await p.getByRole('button', { name: /Chat later/ }).click(); await p.waitForTimeout(400);
  const chip = p.locator('family-hub-card .capsule [data-kind="chat"]'), onKid = await chip.count();
  await HOME(p); await p.locator('family-hub-card nav .kidbtn').nth(1).click(); await p.waitForTimeout(400); const onOther = await chip.count();
  await HOME(p); await p.getByRole('button', { name: 'Planner' }).click(); await p.waitForTimeout(500);
  const label = await chip.getAttribute('aria-label').catch(() => 'MISSING'), h = (await chip.boundingBox().catch(() => null))?.height;
  await HOME(p); await p.getByRole('button', { name: 'Groceries' }).click(); await p.waitForTimeout(400); const kept = await chip.count();
  await chip.click(); await p.waitForTimeout(300);
  console.log('chat chip: on his own page', onKid, '| on a brother’s page', onOther, '(expect 0 0)', ok(onKid === 0 && onOther === 0), '| on the planner:', label, '| height', Math.round(h ?? 0), '| still there on Groceries', kept, '| after a tap', await chip.count());
  await p.close();
  // the studio: the goal heart is a button of its own (not inside the tile), and the tabs say which is chosen
  const s = await open('look=glass&page=kid&kid=1&studio=1'); const heart = s.locator('fh-studio button.heart').first(), hb = await heart.boundingBox();
  const nested = await s.locator('fh-studio .tile .heart').count(), name0 = await heart.getAttribute('aria-label'); await heart.focus(); await s.keyboard.press('Enter'); await s.waitForTimeout(300);
  console.log('studio heart: a button', await s.locator('fh-studio button.heart').count() > 0, '| inside a tile', nested, '(expect 0)', ok(nested === 0), '| size', Math.round(hb.width) + 'x' + Math.round(hb.height), '| name:', name0, '→', await heart.getAttribute('aria-label'), '| pressed', await heart.getAttribute('aria-pressed'),
    '| tabs selected:', await s.locator('fh-studio [role=tab][aria-selected="true"]').count(), 'of', await s.locator('fh-studio [role=tab]').count(), '| swatch', await s.locator('fh-studio .sw button').first().evaluate((e) => e.offsetWidth + 'x' + e.offsetHeight).catch(() => 'none on this tab'));
  await s.close();
  const k = await open('look=glass&page=kid&kid=2'); { const n = await k.locator('fh-kid .studio svg').count(), t = (await k.locator('fh-kid .studio').innerText()).trim(); console.log('My look icons (expect 1 drawn, no emoji):', n, '|', t, ok(n === 1 && !/\p{Extended_Pictographic}/u.test(t))); } await k.close(); }
});
await section('R4. rewards: after Yes the row keeps its place and a second tap in the', async () => {
// R4. rewards: after Yes the row keeps its place and a second tap in the list does nothing for 600 ms; a spend that needs a parent leaves a line
page = await open('look=glass&page=kid&kid=0');
{ const K = (s) => page.locator('fh-kid ' + s), spends = async () => ((await calls(page)).match(/fh_add_points[^\n]*"points":-/g) || []).length;
  // (batch 32) the question is a sheet of its own under the list: the row asked about keeps its own height throughout
  const row0 = await K('button.rw').first().boundingBox();
  await page.getByRole('button', { name: /Extra screen time/ }).click(); await page.waitForTimeout(300);
  const ask = await K('.rw.ask').boundingBox(), next = await K('button.rw').nth(1).boundingBox();
  await K('.rw.ask').getByRole('button', { name: 'Yes' }).click(); await page.mouse.click(next.x + next.width / 2, next.y + next.height / 2); await page.waitForTimeout(150);
  const after = await K('button.rw').first().boundingBox(), n1 = await K('button.rw').nth(1).boundingBox();
  console.log('R4 straight after Yes: row keeps its height', Math.round(after.height) === Math.round(row0.height), '| next row has not moved:', Math.round(n1.y) === Math.round(next.y), '| second tap opened another ask or PIN:', (await K('.rw.ask:not([data-held])').count()) + (await page.locator('fh-kid fh-pin, family-hub-card > fh-pin').count()), '| spends:', await spends());
  await page.waitForTimeout(1900); console.log('R4 after 600 ms the question is gone and the row is as it was:', (await K('.rw.ask').count()) === 0 && Math.round((await K('button.rw').first().boundingBox()).height) === Math.round(row0.height), '| waiting line for a small reward:', await K('.owedline').count());
  await page.evaluate(() => { const c = document.querySelector('family-hub-card'), h = c.hass, id = Object.keys(h.states).find((k) => /riley.*points$/.test(k) && !/life|total/.test(k)); c.hass = { ...h, states: { ...h.states, [id]: { ...h.states[id], state: '300' } } }; }); await page.waitForTimeout(300);
  await page.getByRole('button', { name: /Pick the family movie/ }).click(); await page.waitForTimeout(300); for (const d of '1234') await page.locator('fh-pin').first().getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(700);
  console.log('R4 a reward that needs a parent:', (await K('.owedline').innerText().catch(() => 'NO LINE')).replace(/\s+/g, ' ').trim()); }
await page.close();
});
await section('R4-4b and c. a child who cannot read reaches Ask, the chat’s pictures ', async () => {
// R4-4b and c. a child who cannot read reaches Ask, the chat's pictures and the doodle colours in the lower half of the wall panel
{ const p = await openAt(1920, 1080, 'look=glass&page=kid&kid=2'); const half = 540;
  const kid = () => p.evaluate(() => { const b = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelector('.askbtn'), z = Number(getComputedStyle(document.querySelector('family-hub-card').shadowRoot.querySelector('.fh')).zoom) || 1; if (!b) return null; const r = b.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height / z), text: b.innerText.trim(), name: b.getAttribute('aria-label'), svg: !!b.querySelector('svg') }; });
  const a = await kid();
  console.log('R4-4b Ask button on a picture-mode page:', JSON.stringify(a), ok(!!a && a.top > half && a.h >= 72 && a.text === 'Ask' && a.svg));
  await p.locator('family-hub-card fh-kid .askbtn').click(); await p.waitForTimeout(600);
  const ch = await p.evaluate(() => { const c = document.querySelector('family-hub-card'), r = c.shadowRoot.querySelector('fh-chat')?.shadowRoot; if (!r) return null; const top = (e) => Math.round(e.getBoundingClientRect().top), talk = r.querySelector('.talk'), th = r.querySelector('.thread').getBoundingClientRect();
    return { sheet: c._sheet, low: c.shadowRoot.querySelector('fh-chat').hasAttribute('low'), talk: talk ? top(talk) : null, starters: [...r.querySelectorAll('.starter')].map(top), threadBottom: Math.round(th.bottom), kb: getComputedStyle(r.querySelector('.send .kb')).fontSize, bottom: Math.round(Math.max(...[...r.querySelectorAll('.starter, .opts button')].map((e) => e.getBoundingClientRect().bottom))), vh: innerHeight }; });
  console.log('R4-4b Ask opens the chat:', ch?.sheet, '| microphone top', ch?.talk, '| six pictures tops', JSON.stringify(ch?.starters), '> ', half, ok(!!ch && ch.low && ch.starters.length === 6 && ch.starters.every((y) => y > half) && (ch.talk === null || ch.talk > half)), '| conversation above them:', ok(!!ch && ch.threadBottom <= Math.min(...ch.starters)), '| all on screen:', ok(!!ch && ch.bottom <= ch.vh), '| "Keyboard" label', ch?.kb, ok(!!ch && parseFloat(ch.kb) >= 15));
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await HOME(p); await p.locator('family-hub-card nav.dock [data-nav="pencil"]').click(); await p.waitForTimeout(900);
  const dd = () => p.evaluate(() => { const d = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle'), tops = [...d.shadowRoot.querySelectorAll('.brushes button')].map((e) => e.getBoundingClientRect()); return { low: d.hasAttribute('low'), n: tops.length, minTop: Math.round(Math.min(...tops.map((b) => b.top))), maxBottom: Math.round(Math.max(...tops.map((b) => b.bottom))), small: tops.filter((b) => Math.min(b.width, b.height) < 43.5).length, pad: Math.round(d.shadowRoot.querySelector('.pad').getBoundingClientRect().height), vh: innerHeight }; });
  let d = await dd();
  console.log('R4-4c Doodle opened from his page: colours and brushes along the bottom:', JSON.stringify(d), ok(d.low && d.minTop > half && d.maxBottom <= d.vh && !d.small && d.pad > 250));
  await HOME(p); await p.locator('family-hub-card nav.dock [data-nav="calendar"]').click(); await p.waitForTimeout(500); await p.locator('family-hub-card nav.dock [data-nav="pencil"]').click(); await p.waitForTimeout(900); d = await dd();
  console.log('R4-4c Doodle opened from the planner keeps its side palette:', ok(!d.low));
  await p.context().close(); }
});
await section('R6-G1. wind-down (19:30): every card of the kid page’s side column fit', async () => {
// R6-G1. wind-down (19:30): every card of the kid page's side column fits, "Talk to a parent" included (batch 75's words), on a short panel in every look and on the wall sizes
{ const bad = [];
  for (const [w, h, look, kids] of [[1312, 668, 'glass&theme=sea', [0, 1, 2]], [1312, 668, 'fridge', [0, 1, 2]], [1312, 668, 'orbit', [0, 1, 2]], [1312, 668, 'sports', [0, 1, 2]], [1280, 800, 'sports', [0]], [1920, 1080, 'sports', [0]]]) for (const kid of kids) {
    const p = await openAt(w, h, `look=${look}&page=kid&kid=${kid}`, '19:30');
    const r = await p.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot, s = k.querySelector('.side'), sb = s.getBoundingClientRect(), last = s.lastElementChild.getBoundingClientRect(), chat = s.querySelector('[data-act="wind-chat"]')?.getBoundingClientRect(); /* (batch 75) found by its act, not its words */
      return { over: s.scrollHeight - s.clientHeight, last: Math.round(last.bottom - Math.min(sb.bottom, innerHeight)), chat: chat ? Math.round(chat.bottom - Math.min(sb.bottom, innerHeight)) : 999 }; });
    if (r.over > 2 || r.last > 1 || r.chat > 0) bad.push(`${w}x${h} ${look.split('&')[0]} kid${kid} ${JSON.stringify(r)}`);
    await p.context().close(); }
  console.log('R6-G1 wind-down side column fits with nothing cut off', ok(!bad.length), bad.join(' | ')); }
// R6-G2. one job at a time on a tablet: Now, Next and "Show all" are inside the jobs card in the Sports look too (it grows; the page scrolls)
{ const bad = [];
  for (const [w, h] of [[820, 1180], [768, 1024]]) for (const kid of [1, 2]) { const p = await openAt(w, h, `look=sports&page=kid&kid=${kid}`);
    const r = await p.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot, f = k.querySelector('.focus'), l = k.querySelector('.later'), j = k.querySelector('.jobs').getBoundingClientRect();
      return { clip: f.scrollHeight - f.clientHeight, later: l ? Math.round(l.getBoundingClientRect().bottom - j.bottom) : 999 }; });
    if (r.clip > 2 || r.later > 0) bad.push(`${w}x${h} kid${kid} ${JSON.stringify(r)}`); await p.context().close(); }
  console.log('R6-G2 tablet: the Sports Now card and "Show all" are not clipped', ok(!bad.length), bad.join(' | ')); }
});
await section('R6-G4. Sports: the small bib’s initial is 12 px', async () => {
// R6-G4. Sports: the small bib's initial is 12 px
{ const p = await openAt(1280, 800, 'look=sports&page=kid&kid=0', '19:30');
  const fs = await p.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelectorAll('.init.sm')].map((e) => parseFloat(getComputedStyle(e).fontSize)));
  console.log('R6-G4 Sports small bib initial is at least 12 px', ok(fs.length > 0 && Math.min(...fs) >= 12), Math.min(...fs)); await p.context().close(); }
});
await section('Round 6 (builder B)', async () => {
// Round 6 (builder B)
// R6-H2. Ask with the on-screen keys open: no key lies under the pictures, and "dogs ok" can be typed by tapping, from the youngest's page and on a portrait tablet
for (const [look, pg, w, h] of [['sports', 'kid&kid=2', 1280, 800], ['glass', 'kid&kid=2', 1024, 768], ['fridge', 'kid&kid=2', 1920, 1080], ['orbit', 'planner', 820, 1180], ['sports', 'planner', 768, 1024]]) {
  page = await open(`look=${look}&page=${pg}`); await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500);
  await page.getByRole('button', { name: /^Ask/ }).first().click(); await page.waitForTimeout(700);
  await page.locator('fh-chat').getByRole('button', { name: 'Keyboard' }).click(); await page.waitForTimeout(500);
  const kb = await page.evaluate(() => { const sr = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-chat').shadowRoot, keys = [...sr.querySelectorAll('.key')];
    const covered = keys.filter((k) => { const r = k.getBoundingClientRect(), e = sr.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(e === k || k.contains(e)) || r.bottom > innerHeight; }).length;
    return { keys: keys.length, covered, thread: Math.round(sr.querySelector('.thread').getBoundingClientRect().height) }; });
  for (const c of 'dogs ok') { const pt = await page.evaluate((c) => { const sr = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-chat').shadowRoot, k = [...sr.querySelectorAll('.key')].find((k) => c === ' ' ? k.classList.contains('space') : k.textContent.trim().toLowerCase() === c), r = k.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, c); await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(60); }
  const typed = await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-chat').shadowRoot.querySelector('.field').value);
  console.log(`R6-H2 ${look} ${pg} ${w}x${h}: keys covered (expect 0 of 44):`, kb.covered, 'of', kb.keys, ok(kb.covered === 0), '| typed by tapping:', JSON.stringify(typed), ok(typed.toLowerCase() === 'dogs ok'), '| conversation at least 80 px high:', kb.thread, ok(kb.thread >= 80));
  await page.locator('fh-chat').getByRole('button', { name: 'Keyboard' }).click(); await page.waitForTimeout(300);
  console.log('   keys closed: the pictures are back:', await page.evaluate(() => { const st = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-chat').shadowRoot.querySelector('.starters'); return getComputedStyle(st).display !== 'none' && st.getBoundingClientRect().height > 60; }));
  await page.close(); }
});
await section('R6-H3. "Spend 50 points?" reads on its row in every look (it was white', async () => {
// R6-H3. "Spend 50 points?" reads on its row in every look (it was white on white in Home Ground, Fridge and Orbit), by day and in the evening
for (const look of ['sports', 'fridge', 'orbit', 'glass']) for (const time of ['16:20', '18:10']) { page = await open(`look=${look}&page=kid&kid=0`, time);
  await page.locator('fh-kid button.rw').first().click(); await page.waitForTimeout(1500);
  const cr = await page.evaluate(() => { const row = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelector('.rw.ask'); if (!row) return ['no spend row'];
    const par = (n) => n.parentElement || (n.getRootNode() instanceof ShadowRoot ? n.getRootNode().host : null), cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const bg = (e) => { const stack = []; for (let n = e; n; n = par(n)) { const c = rgb(getComputedStyle(n).backgroundColor); if (c[3] > 0) { stack.push(c); if (c[3] >= 1) break; } } let out = [255, 255, 255]; for (const c of stack.reverse()) out = out.map((v, i) => v * (1 - c[3]) + c[i] * c[3]); return out; };
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    return [...row.querySelectorAll('.q, button')].map((e) => { const a = lum(rgb(getComputedStyle(e).color)), b = lum(bg(e)); return Number(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2)); }); });
  console.log(`R6-H3 ${look} ${time}: spend question and its two buttons at 4.5:1 or better:`, cr.length === 3 && cr.every((x) => x >= 4.5), cr.join(' '));
  await page.close(); }
});
await section('R6-H4. the youngest on the wall panel (1920x1080) reaches the lower ha', async () => {
// R6-H4. the youngest on the wall panel (1920x1080) reaches the lower half only: his studio's way back, colours and kinds of thing, and the jukebox's coins and "adds a song", are all below the middle
page = await open('look=sports&page=kid&kid=2&studio=1'); await page.setViewportSize({ width: 1920, height: 1080 }); await page.waitForTimeout(700);
{ const t = await page.evaluate(() => { const sr = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelector('fh-studio').shadowRoot, y = (q) => Math.round(sr.querySelector(q).getBoundingClientRect().top); return { back: y('[aria-label^="Back"]'), surprise: y('[aria-label="Surprise look"]'), kinds: y('.tabs'), colours: y('.sw'), done: y('.sfoot') }; }); console.log('R6-H4 studio tops (expect all >= 540):', JSON.stringify(t), ok(Object.values(t).every((y) => y >= 540))); }
await page.close();
page = await open('look=sports&page=kid&kid=0&studio=1'); await page.setViewportSize({ width: 1920, height: 1080 }); await page.waitForTimeout(700);
console.log('   an older child’s studio keeps its tabs and Back at the top:', await page.evaluate(() => { const sr = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelector('fh-studio').shadowRoot, y = (q) => sr.querySelector(q).getBoundingClientRect().top; return y('.tabs') < 300 && y('[aria-label^="Back"]') < 300; }));
await page.close();
page = await open('look=sports&page=music&mtab=juke&juke=1'); await page.setViewportSize({ width: 1920, height: 1080 }); await page.waitForTimeout(700);
{ const t = await page.evaluate(() => { const sr = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot, y = (q) => Math.round(sr.querySelector(q).getBoundingClientRect().top); return { coins: y('.coin'), adds: y('.acts .primary') }; }); console.log('R6-H4 jukebox tops (expect both >= 540):', JSON.stringify(t), ok(Object.values(t).every((y) => y >= 540))); }
await page.close();
});
await section('R6-H6. five quick ticks on a slow connection (each answer takes 3 s): ', async () => {
// R6-H6. five quick ticks on a slow connection (each answer takes 3 s): the count of done jobs never goes back, and every tick is kept
for (const kid of [0, 1]) { page = await open(`look=sports&page=kid&kid=${kid}&slow=3000`);
  const jobs = () => page.evaluate(() => { const rows = [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelectorAll('[data-uid]')]; return { done: rows.filter((r) => r.classList.contains('done')).length, left: rows.filter((r) => !r.classList.contains('done')).map((r) => r.dataset.uid) }; });
  const first = await jobs(), seen = [first.done]; let taps = 0;
  for (let i = 0; i < 5; i++) { const now = await jobs(); if (!now.left.length) break; await page.evaluate((u) => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelector(`[data-uid="${u}"]`).click(), now.left[0]); taps++; for (let k = 0; k < 3; k++) { await page.waitForTimeout(500); seen.push((await jobs()).done); } }
  for (let k = 0; k < 14; k++) { await page.waitForTimeout(500); seen.push((await jobs()).done); }
  const calls = await page.evaluate(() => (window.__calls || []).filter((c) => /update_item/.test(c) && /completed/.test(c)).length);
  console.log(`R6-H6 kid ${kid}: ${taps} quick ticks on a slow connection; done count never goes back:`, kid === 1 || seen.every((n, i) => !i || n >= seen[i - 1]), '| every tick reached Home Assistant:', calls === taps, `${calls}/${taps}`, '| none left unticked on the page:', (await jobs()).left.length === (kid === 1 ? 0 : first.left.length - taps));
  await page.close(); }
});
await section('R7-M2. the reward’s name under "Spend … ?" is readable on the selected', async () => {
// R7-M2. the reward's name under "Spend … ?" is readable on the selected row in every Glass theme and every look (it was 1.01:1 in Space)
{ const bad = [];
  for (const look of ['glass&theme=sea', 'glass&theme=sunset', 'glass&theme=reef', 'glass&theme=bush', 'glass&theme=space', 'fridge', 'orbit', 'sports']) for (const time of ['16:20', '18:10']) { const p = await openAt(1280, 800, `look=${look}&page=kid&kid=0`, time);
    await p.locator('fh-kid button.rw', { hasText: 'Extra screen time' }).click(); await p.waitForTimeout(400);
    const c = await p.evaluate(`(() => { const ratio = ${ratio}; const row = ${sr('fh-kid')}.querySelector('.rw.ask'); if (!row) return 0; const m = row.querySelector('.q .muted'); let bg = ''; for (let x = row; x && !bg; x = x.parentElement) { const v = getComputedStyle(x).backgroundColor, n = v.match(/[\\d.]+/g); if (n && (n.length < 4 || +n[3] > 0.5)) bg = v; } return ratio(getComputedStyle(m).color, bg || 'rgb(255,255,255)'); })()`);
    if (c < 4.5) bad.push(`${look} ${time} ${c.toFixed(2)}`); await p.context().close(); }
  console.log('R7-M2 spend confirmation: the reward name is at least 4.5:1 everywhere', ok(!bad.length), bad.join(' | ')); }
});
await section('R7-M5. the youngest’s "Coming up" at 1312x668 (pictures since 0.31.0; ', async () => {
// R7-M5. the youngest's "Coming up" at 1312x668 (pictures since 0.31.0; the older boys' week is rows): the first one is inside the card, the list scrolls with its fade, and both tabs stay in view; the older boys' studio button is not cut by the hero card
{ const bad = [];
  for (const look of ['glass', 'fridge', 'orbit', 'sports']) for (const kid of [2, 1]) { const p = await openAt(1312, 668, `look=${look}&page=kid&kid=${kid}`);
    await p.locator('fh-kid button.tab', { hasText: /Coming up|My week/ }).click(); await p.waitForTimeout(400);
    const r = await p.evaluate(`(() => { const R = ${sr('fh-kid')}, card = R.querySelector('.tabcard'), c = card.getBoundingClientRect(), body = card.querySelector('.tabbody'), first = card.querySelector('.wk, .soonpic').getBoundingClientRect();
      const tabs = [...card.querySelectorAll('button.tab')].every((b) => { const t = b.getBoundingClientRect(), e = R.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2); return t.top >= c.top && t.bottom <= c.bottom + 1 && (e === b || b.contains(e)); });
      const st = R.querySelector('button.studio'), hero = R.querySelector('.hero').getBoundingClientRect();
      return { first: Math.round(first.top - c.top), inBody: first.top >= body.getBoundingClientRect().top - 1, scrolls: body.scrollHeight > body.clientHeight + 6, cue: body.hasAttribute('data-more'), tabs, studioCut: st ? Math.max(0, Math.round(st.getBoundingClientRect().bottom - hero.bottom)) : 0 }; })()`);
    if (r.first < 0 || !r.inBody || !r.tabs || r.scrolls !== r.cue || r.studioCut > 1) bad.push(`${look} kid${kid} ${JSON.stringify(r)}`); await p.context().close(); }
  console.log('R7-M5 kid page at 1312x668: first "Coming up" row inside the card, tabs in view, studio button whole', ok(!bad.length), bad.join(' | ')); }
});
await section('R7-M6. the youngest’s studio on the wall panel: every tile of every ki', async () => {
// R7-M6. the youngest's studio on the wall panel: every tile of every kind is in the lower half, in one row that moves sideways with an arrow; an older boy's studio keeps its grid
{ const bad = [];
  for (const look of ['glass', 'fridge', 'orbit', 'sports']) { const p = await openAt(1920, 1080, `look=${look}&page=kid&kid=2&studio=1`);
    const n = await p.locator('fh-studio [role=tab]').count();
    for (let i = 0; i < n; i++) { await p.locator('fh-studio [role=tab]').nth(i).click(); await p.waitForTimeout(250);
      const r = await p.evaluate(`(() => { const R = ${srStudio}, g = R.querySelector('.grid'), tops = [...R.querySelectorAll('.tile')].map((t) => t.getBoundingClientRect().top); return { high: tops.filter((t) => t < innerHeight / 2).length, rows: new Set(tops.map(Math.round)).size, wide: g.scrollWidth > g.clientWidth + 6, fwd: getComputedStyle(R.querySelector('.rowgo.fwd')).visibility === 'visible' || g.scrollLeft > 6 }; })()`);
      if (r.high || r.rows !== 1 || (r.wide && !r.fwd)) bad.push(`${look} tab${i} ${JSON.stringify(r)}`); }
    await p.locator('fh-studio [role=tab]').nth(1).click(); await p.waitForTimeout(250);
    const x0 = await p.evaluate(`${srStudio}.querySelector('.grid').scrollLeft`); await p.locator('fh-studio .rowgo.fwd').click(); await p.waitForTimeout(900);
    const x1 = await p.evaluate(`${srStudio}.querySelector('.grid').scrollLeft`); if (!(x1 > x0 + 100)) bad.push(`${look} arrow ${x0}->${x1}`);
    await p.context().close(); }
  { const p = await openAt(1920, 1080, 'look=glass&page=kid&kid=0&studio=1'); const rows = await p.evaluate(`new Set([...${srStudio}.querySelectorAll('.tile')].map((t) => Math.round(t.getBoundingClientRect().top))).size`); if (rows < 2) bad.push('kid0 grid became a row'); await p.context().close(); }
  console.log('R7-M6 the youngest’s studio on the wall: every tile in the lower half, one sliding row with an arrow', ok(!bad.length), bad.join(' | ')); }
});
await section('R7-m10. a timed event that has finished leaves "Coming up"; in the eve', async () => {
// R7-m10. a timed event that has finished leaves "Coming up"; in the evening the youngest still has Ask within reach on the wall
{ const p = await openAt(1920, 1080, 'look=glass&page=kid&kid=2', '19:30');
  const r = await p.evaluate(`(() => { const R = ${sr('fh-kid')}; const a = R.querySelector('button.askbtn'); return { today: [...R.querySelectorAll('.wk')].filter((w) => /Today/.test(w.textContent)).map((w) => w.textContent.replace(/\\s+/g, ' ').trim()), ask: a ? Math.round(a.getBoundingClientRect().top) : -1 }; })()`);
  console.log('R7-m10 at 7:30 pm nothing that has finished is under Today:', JSON.stringify(r.today), ok(!r.today.some((t) => /7:00 pm/.test(t))), '| the youngest’s Ask button is in the lower half:', r.ask, ok(r.ask >= 540)); await p.context().close(); }
});
await section('owner’s decisions of 13 November (0.27.0)', async () => {
// ---- owner's decisions of 13 November (0.27.0) ----
// D3. a child's rank is in his own studio and nowhere else (since 0.31.0 not on his page either): not on a brother's page, the dock, the morning board, the jukebox or any other page (words and spoken labels)
{ const RANK = /\b(Explorer|Ranger|Navigator|Captain|Commander|Admiral|Legend|Mythic|Cosmic)\b/;
  const words = (p) => p.evaluate(() => { const out = []; const walk = (root) => { for (const e of root.querySelectorAll('*')) { for (const a of ['aria-label', 'title', 'alt', 'aria-valuetext']) { const v = e.getAttribute(a); if (v) out.push(v); } for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) out.push(n.textContent); if (e.shadowRoot) walk(e.shadowRoot); } }; walk(document.querySelector('family-hub-card').shadowRoot); return out.join(' \n '); });
  const p = await openAt(1280, 800, 'look=glass&page=kid&kid=0'); const out = [], own = [];
  for (let k = 0; k < 3; k++) { await p.evaluate((k) => { const c = document.querySelector('family-hub-card'), kid = c.shadowRoot.querySelector('fh-kid'); if (kid) kid._studio = false; c._kid = k; c._page = 'kid'; }, k); await p.waitForTimeout(500);
    const page = RANK.exec(await words(p));
    await p.evaluate(() => { document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')._studio = true; }); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const c = document.querySelector('family-hub-card').shadowRoot, st = c.querySelector('fh-kid').shadowRoot.querySelector('fh-studio').shadowRoot; return { chips: [...st.querySelectorAll('.rankline .rank')].map((e) => e.textContent.trim()), outside: [...c.querySelectorAll('header, nav.dock')].map((e) => e.innerText).join(' ') }; });
    own.push(r.chips.join('/') || '(none: pictures)'); out.push(ok(r.chips.length <= 1 && !RANK.test(r.outside) && !page)); }
  const seen = [];
  for (const [pg, t] of [['planner'], ['planner&view=day'], ['planner&view=month'], ['morning', '07:10'], ['groceries'], ['doodle'], ['home'], ['weather'], ['music&mtab=juke&juke=1'], ['music&mview=house'], ['music&mtab=shelves'], ['music&mtab=call'], ['planner&sheet=themes'], ['planner&sheet=sitter']]) {
    const q = await openAt(1280, 800, 'look=glass&page=' + pg, t); const m = RANK.exec(await words(q)); if (m) seen.push(pg + ': ' + m[0]); await q.context().close(); }
  const src = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.ts') && !['studio.ts', 'avatar.ts'].includes(f)).filter((f) => /levelInfo|\bRANKS\b|nextRank/.test(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')));
  console.log('D3 rank in the child’s own studio only (not on his page) | own studios:', own.join(' ; '), out.join(' '), '| a rank read on any other page:', seen.join(' ; ') || 'none', ok(!seen.length), '| other source files that read ranks:', src.join(', ') || 'none', ok(!src.length)); await p.context().close(); }
});

await section('batch 13 (R-051, R-056). picture mode: Now in reach, Next only reads, ', async () => {
// (batch 13, R-051) picture mode: Now in reach, Next only reads, nothing strands him. On the wall the youngest's Now card sits wholly between
// his reach line and the dock (y 540, REACH_Y in src/util.ts: the plan's default, unmeasured), at least 275 px tall, the same box with three,
// two and one job left; Next is a small picture on its right that ticks nothing and says what comes after; on a locked shared screen the bar
// opens nothing and says how many are left. The reach lines are tested at the wall's size only; the iPad and the phone test order and size.
// (R-056) every button on his page is at least 72 by 72 card px, by day (4:20 pm) and in wind-down (7:10 pm), each hour in its own context.
const LINE = 540;
const HEAR = () => { window.__said = []; try { speechSynthesis.speak = (u) => { window.__said.push(u.text); }; speechSynthesis.cancel = () => {}; } catch { /* no speech here */ } };
const at = async (w, h, qs, time) => { const c = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
  await p.addInitScript(HEAR); await p.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await p.goto('http://localhost:' + PORT + '/?' + qs); await p.waitForFunction('window.__ready === true'); await p.waitForTimeout(900); return p; };
const boxes = (p) => p.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot, d = document.querySelector('family-hub-card').shadowRoot.querySelector('nav.dock');
  const b = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom), r: Math.round(r.right) }; };
  const now = k.querySelector('.focus .pic.big'), next = k.querySelector('.focus .pic.small');
  return { now: b(now), next: b(next), dock: Math.round(d.getBoundingClientRect().top), first: now && next ? !!(now.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING) : null,
    tickable: [...k.querySelectorAll('.pic:not(.done):not([data-reads])')].map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.top + r.height / 2); }) }; });
const said = (p) => p.evaluate(() => window.__said ?? []);
const todo = (p) => p.evaluate(() => (window.__calls ?? []).filter((c) => /^todo\.update_item todo\.max_chores/.test(c)).length);
const settle = async (p) => { await p.clock.runFor(7000); await p.waitForTimeout(300); };
// three, two and one job left at bedtime (7:10 pm): Now is one box under the line
{ const p = await at(1920, 1080, 'look=glass&page=kid&kid=2', '19:10');
  const three = await boxes(p);
  console.log('batch 13: Now is at least 275 px and wholly between the reach line and the dock:', JSON.stringify({ now: three.now, dock: three.dock }), ok(!!three.now && three.now.h >= 275 && three.now.y >= LINE && three.now.b <= three.dock));
  console.log('batch 13: Now on the left, Next on its right, and Now first in reading order:', JSON.stringify({ now: three.now, next: three.next, first: three.first }), ok(!!three.next && three.first === true && three.next.x >= three.now.r && three.next.y >= LINE && three.next.b <= three.dock));
  const n0 = await todo(p), nx = three.next; await p.mouse.click(nx.x + nx.w / 2, nx.y + nx.h / 2);
  const shown = await p.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot; return !!k.querySelector('.pic[data-nudge], .pic[data-point]'); });
  await p.waitForTimeout(300); const heard = await said(p), n1 = await todo(p);
  console.log('batch 13: a tap on Next sends no tick, says "After that, Teeth." and changes something on screen:', JSON.stringify({ ticks: n1 - n0, heard, shown }), ok(n1 === n0 && heard.includes('After that, Teeth.') && shown));
  const bar = await p.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelector('.focus button.later')?.textContent.replace(/\s+/g, ' ').trim() ?? 'NO BAR');
  // tick Now; once its hold has gone, Now is the second job and one job comes after it
  await p.mouse.click(three.now.x + three.now.w / 2, three.now.y + 40); await settle(p);
  const two = await boxes(p); await p.evaluate(() => { window.__said = []; });
  await p.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelector('.focus button.later')?.click()); await p.waitForTimeout(300);
  const one = (await said(p)).join(' | '), list = await p.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelectorAll('.pics').length);
  console.log('batch 13: on a locked screen the bar holds no "Show all", and with one job after Now its tap says "One more after this." and opens nothing:', JSON.stringify({ bar, heard: one, list }), ok(!/Show all/.test(bar) && one === 'One more after this.' && list === 0));
  await p.mouse.click(two.now.x + two.now.w / 2, two.now.y + 40); await settle(p);
  const last = await boxes(p), same = (a, b) => !!a && !!b && Math.abs(a.x - b.x) <= 4 && Math.abs(a.y - b.y) <= 4 && Math.abs(a.w - b.w) <= 4 && Math.abs(a.h - b.h) <= 4;
  console.log('batch 13: Now is the same box (within 4 px) with three, two and one job left:', JSON.stringify([three.now, two.now, last.now]), ok(same(three.now, two.now) && same(three.now, last.now) && !last.next));
  await p.context().close(); }
// after a tap on each button below the line on his page, a job he can tick is still below it
{ const p = await at(1920, 1080, 'look=glass&page=kid&kid=2', '19:10'); const bad = [], seen = [];
  const below = () => p.evaluate((line) => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelectorAll('button')].map((e, i) => { const r = e.getBoundingClientRect(); return { i, name: (e.getAttribute('aria-label') || e.textContent).replace(/\s+/g, ' ').trim().slice(0, 24), y: r.top + r.height / 2, x: r.left + r.width / 2, h: r.height }; }).filter((e) => e.h > 0 && e.y > line), LINE);
  for (const b of await below()) { seen.push(b.name);
    await p.mouse.click(b.x, b.y); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await settle(p);
    const j = (await boxes(p)).tickable; if (!j.some((y) => y > LINE)) bad.push(`${b.name}: ${JSON.stringify(j)}`); }
  console.log('batch 13: after a tap on each button below the line, a job he can tick is still below it:', seen.join(', '), ok(seen.length >= 4 && !bad.length), bad.join(' | '));
  await p.context().close(); }
// his "Show all" is a parent's: inside a parent's window it opens the list, and when the parent locks again the list closes and Now is back under the line
// (a window is opened, never assumed: &unlock=5 only sets the minutes, so one right PIN is typed for Looks and the open padlock read first)
{ const p = await at(1920, 1080, 'look=glass&page=kid&kid=2&unlock=5', '19:10'); const card = p.locator('family-hub-card');
  /* (W1, R-015) a PIN on a child's page opens no window: the window is opened on the planner, then his page is opened again */
  await p.evaluate(() => { const c = document.querySelector('family-hub-card'); c._page = 'planner'; c._sheet = 'more'; }); await card.locator('.sheet[data-sheet="more"] [data-act="looks"]').click(); await p.waitForTimeout(400);
  for (const d of '1234') await card.locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await p.waitForTimeout(500);
  await p.evaluate(() => { const c = document.querySelector('family-hub-card'); c._sheet = ''; c._page = 'kid'; c._kid = 2; }); await p.waitForTimeout(600);
  const open = /^Unlocked for parents/.test(await card.locator('header [data-act="lock"]').getAttribute('aria-label').catch(() => '') ?? '');
  await p.locator('fh-kid').getByRole('button', { name: /Show all/ }).click(); await p.waitForTimeout(400); const list = await p.locator('fh-kid .pics').count();
  await card.locator('header [data-act="lock"]').click(); await p.waitForTimeout(500); const after = await p.locator('fh-kid .pics').count(), r = await boxes(p);
  console.log('batch 13: inside a parent\u2019s window "Show all" opens his list; locking again closes it and Now is back under the line:', JSON.stringify({ open, list, after, now: r.now }), ok(open && list === 1 && after === 0 && !!r.now && r.now.y >= LINE));
  await p.context().close(); }
// the iPad and the phone: Now first, then Next, and Now the bigger card
for (const [w, h, name] of [[1180, 820, 'iPad'], [390, 844, 'phone']]) { const p = await at(w, h, 'look=glass&page=kid&kid=2', '19:10'); const r = await boxes(p);
  const order = !!r.now && !!r.next && r.first === true && (r.next.x >= r.now.r - 1 || r.next.y >= r.now.b - 1), size = !!r.now && !!r.next && r.now.h >= 150 && r.now.w * r.now.h > r.next.w * r.next.h;
  console.log(`batch 13 (${name === 'iPad' ? 'fails on main: not side by side' : 'a guard: true on main'}): on the ${name} Now comes first, then Next, and Now is the bigger card${name === 'iPad' ? ', side by side' : ''}:`, JSON.stringify(r), ok(order && size && (name !== 'iPad' || r.next.x >= r.now.r - 1)));
  await p.context().close(); }
// (R-056) the 72 px floor, at the wall's size and the phone's, by day and in wind-down
for (const [w, h] of [[1920, 1080], [390, 844]]) { const small = [];
  for (const t of ['16:20', '19:10']) { const p = await at(w, h, 'look=glass&page=kid&kid=2', t);
    const s = await p.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot.querySelectorAll('button')].filter((b) => b.offsetHeight > 0 && !b.closest('fh-studio')).filter((b) => b.offsetWidth < 71.5 || b.offsetHeight < 71.5).map((b) => `${(b.getAttribute('aria-label') || b.textContent).replace(/\s+/g, ' ').trim().slice(0, 18)} ${b.offsetWidth}x${b.offsetHeight}`));
    small.push(...s.map((x) => `${t} ${x}`)); await p.context().close(); }
  console.log(`batch 13 (R-056): at ${w}x${h} every button on his page is at least 72 by 72 card px, by day and in wind-down:`, ok(!small.length), small.join(' | ') || 'none under 72'); }
});

await section('batch 15 (R-050): a tick the youngest made is taken back after six seconds with one hold and one PIN', async () => {
// batch 15 (R-050): six seconds after his tick, a parent holds the Undo arrow at the top of his page (1.6 s), types the PIN once, and holds the
// done job in his list (1.6 s): it is taken back. The page's clock is paused, so the holds are exact
  const p = await open('look=glass&page=kid&kid=2', '18:30'); await p.clock.pauseAt(new Date('2026-11-10T18:30:20+08:00')); await p.waitForTimeout(300);
  const hold = async (sel, ms) => { const b = await p.locator(sel).first().boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.clock.runFor(ms); await p.waitForTimeout(120); await p.mouse.up(); await p.waitForTimeout(200); };
  await p.locator('fh-kid .focus .pic.big').click(); await p.waitForTimeout(150); await p.clock.runFor(6000); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__calls = []; });
  await hold('fh-kid [data-act="undo-hold"]', 1600); const pads1 = await p.locator('fh-pin').count();
  for (const d of '1234') await p.locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await p.clock.runFor(400); await p.waitForTimeout(300);
  await hold('fh-kid .pics .pic.done', 1600); await p.clock.runFor(2000); await p.waitForTimeout(300);
  const c = await calls(p), untick = (c.match(/todo\.update_item todo\.max_chores [^\n]*"status":"needs_action"/g) ?? []).length, retick = (c.match(/todo\.update_item todo\.max_chores [^\n]*"status":"completed"/g) ?? []).length, pads = await p.locator('fh-pin').count();
  console.log('batch 15 (R-050): six seconds after his tick, one hold on the Undo arrow, one PIN and one hold on the job take it back (and nothing ticks it again):', ok(pads1 === 1 && untick === 1 && retick === 0 && pads === 0), JSON.stringify({ pads1, untick, retick, padsAfter: pads }));
  await p.close();
});

// ---- batch 30a (R-055): a practice timer ends wherever the panel is
await section('batch 30a (R-055): a timer ends wherever the panel is', async () => {
  const W = 1920, H = 1080, C = () => document.querySelector('family-hub-card');
  const item = (p, list, name) => p.evaluate(async ([l, n]) => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: l })).items.find((i) => i.summary.startsWith(n)) ?? null, [list, name]);
  const ticks = async (p, list = 'todo.riley_chores') => ((await calls(p)).match(new RegExp(`todo\\.update_item ${list.replace('.', '\\.')} [^\\n]*"status":"completed"`, 'g')) ?? []).length;
  const pays = async (p, kid = 'riley') => ((await calls(p)).match(new RegExp(`script\\.fh_add_points [^\\n]*"kid":"${kid}"`, 'g')) ?? []).length;
  const dones = (p) => p.evaluate(() => (window.__fhSounds ?? []).filter((l) => l.s === 'done' && l.level > 0).map((l) => l.level));
  const fresh = (p) => p.evaluate(() => { window.__calls = []; if (window.__fhSounds) window.__fhSounds.length = 0; });
  const kept = (p, slug = 'riley') => p.evaluate((s) => localStorage.getItem(`fh-practice-${s}`), slug);
  const seed = (p, slug, uid, mins, extra = {}) => p.evaluate(([s, u, m, x]) => localStorage.setItem(`fh-practice-${s}`, JSON.stringify({ uid: u, end: Date.now() + m * 60000, mins: m, ...x })), [slug, uid, mins, extra]);
  const grow = (p) => p.evaluate(() => Number(document.querySelector('family-hub-card').hass.states['input_number.riley_grow'].state));
  const start = async (p, re = /Start 15 minute timer/) => { const b = p.getByRole('button', { name: re }); await b.scrollIntoViewIfNeeded(); await b.click(); await p.waitForTimeout(300); };
  const run = async (p, t) => { await p.clock.runFor(t); await p.waitForTimeout(400); };
  const line = (fails, words, good, seen) => console.log(`batch 30a (R-055) (${fails ? 'fails on main' : 'a guard: true on main'}): ${words}:`, ok(good), JSON.stringify(seen));

  // 1. a 15-minute timer started on his page and the panel left: at 16 minutes ticked once, grown once, one done-class sound, the store cleared
  { const p = await openAt(W, H, 'look=glass&page=kid&kid=0&timer=0'); const g0 = await grow(p); await start(p); await HOME(p); await fresh(p);
    await run(p, '16:00'); const it = await item(p, 'todo.riley_chores', 'Clarinet practice'), r = { status: it?.status, grow: (await grow(p)) - g0, ticks: await ticks(p), pays: await pays(p), dones: await dones(p), kept: await kept(p) };
    line(true, 'a 15-minute timer, the panel left: at 16 minutes the job is ticked, the growing count went up once and one done-class sound was asked for', r.status === 'completed' && r.grow === 1 && r.ticks === 1 && r.pays === 1 && r.dones.length === 1 && r.kept === 'null', r); await p.context().close(); }
  // 2. a reload at minute 5
  { const p = await openAt(W, H, 'look=glass&page=kid&kid=0&timer=0'); await start(p); await HOME(p); await run(p, '05:00');
    await p.reload(); await p.waitForFunction('window.__ready === true'); await p.waitForTimeout(700); await HOME(p); /* the address opens his page again */ await fresh(p); await run(p, '11:00');
    const r = { ticks: await ticks(p), pays: await pays(p) }; line(true, 'a reload at minute 5: one tick and one points call at the end', r.ticks === 1 && r.pays === 1, r); await p.context().close(); }
  // 3. the card made afresh at minute 10
  { const p = await openAt(W, H, 'look=glass&page=kid&kid=0&timer=0'); await start(p); await HOME(p); await run(p, '10:00'); await fresh(p);
    await p.evaluate(() => window.__remake()); await p.waitForTimeout(500); await run(p, '06:00');
    const r = { ticks: await ticks(p), pays: await pays(p) }; line(true, 'the card made afresh at minute 10: one tick and one points call at the end', r.ticks === 1 && r.pays === 1, r); await p.context().close(); }
  // 4. his own page open at the end
  { const p = await openAt(W, H, 'look=glass&page=kid&kid=0&timer=0'); await start(p); await fresh(p); await run(p, '15:02');
    const r = { ticks: await ticks(p), pays: await pays(p), msg: await p.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid')?._msg ?? '') };
    line(false, 'his own page open at the end: one tick and one points call, and the page says so', r.ticks === 1 && r.pays === 1 && /^Practice done – 15 minutes/.test(r.msg), r); await p.context().close(); }
  // 5. Home Assistant away across the end, back at minute 20: ticked once within a minute, and no sound (more than a minute late)
  { const p = await openAt(W, H, 'look=glass&page=kid&kid=0&timer=0'); await start(p); await HOME(p); await run(p, '14:00'); await p.evaluate(() => window.__haDown(true)); await fresh(p);
    await run(p, '06:00'); const away = await ticks(p); await p.evaluate(() => window.__haDown(false)); await run(p, '01:00');
    const r = { away, ticks: await ticks(p), pays: await pays(p), dones: await dones(p) };
    line(true, 'Home Assistant away across the end and back: ticked once within a minute of its return, with no sound', r.away === 0 && r.ticks === 1 && r.pays === 1 && r.dones.length === 0, r); await p.context().close(); }
  // 5b. (the break-it review) a tap on the 0:00 of a timer whose end waits for Home Assistant does not throw the practice away
  { const p = await openAt(W, H, 'look=glass&page=kid&kid=0&timer=0'); await start(p); await run(p, '14:00'); await p.evaluate(() => window.__haDown(true)); await run(p, '02:00');
    await p.locator('fh-kid .play.going').click().catch(() => {}); await p.waitForTimeout(300); await fresh(p); await p.evaluate(() => window.__haDown(false)); await run(p, '01:00');
    const r = { ticks: await ticks(p), pays: await pays(p) }; line(true, 'review: a tap on 0:00 while Home Assistant is away, then back: the practice is still ticked and paid once', r.ticks === 1 && r.pays === 1, r); await p.context().close(); }
  // 6. two children's timers a minute apart: each ticks its own job, with its own sound
  { const p = await openAt(W, H, 'look=glass&page=kid&kid=0&timer=0'); await start(p); await HOME(p); await run(p, '01:00');
    const tr = await item(p, 'todo.charlie_chores', 'Trumpet practice'); await seed(p, 'charlie', tr.uid, 10); await fresh(p); await run(p, '15:00');
    const r = { riley: await ticks(p), charlie: await ticks(p, 'todo.charlie_chores'), payR: await pays(p), payC: await pays(p, 'charlie'), dones: await dones(p) };
    line(true, 'two children’s timers a minute apart: each ticks its own job and pays once, each with its own sound', r.riley === 1 && r.charlie === 1 && r.payR === 1 && r.payC === 1 && r.dones.length === 2, r); await p.context().close(); }
  // 7. ticked on another screen at minute 10: no call at the end, and the timer is gone
  { const p = await openAt(W, H, 'look=glass&page=kid&kid=0&timer=0'); await start(p); await HOME(p); await run(p, '10:00');
    const it = await item(p, 'todo.riley_chores', 'Clarinet practice'); await p.evaluate((u) => document.querySelector('family-hub-card').hass.callService('todo', 'update_item', { item: u, status: 'completed' }, { entity_id: 'todo.riley_chores' }), it.uid); await fresh(p); await run(p, '06:00');
    const r = { ticks: await ticks(p), pays: await pays(p), kept: await kept(p) }; line(true, 'ticked on another screen at minute 10: no call at the end, and the kept timer is cleared', r.ticks === 0 && r.pays === 0 && r.kept === 'null', r); await p.context().close(); }
  // 8. "Start with me" on a 10-point job, the panel left: at 2 min 3 s nothing ticked or paid; one done-class sound; its line as the card's toast; cleared
  { const p = await openAt(W, H, 'look=glass&page=kid&kid=0&nownext=1&timer=0');
    const now = async () => (await p.locator('fh-kid .job.row.now .t.content').innerText().catch(() => '')).trim();
    for (const n of ['Homework', 'Brush teeth']) if ((await now()).startsWith(n)) { const it = await item(p, 'todo.riley_chores', n); await p.evaluate((u) => document.querySelector('family-hub-card').hass.callService('todo', 'update_item', { item: u, status: 'completed' }, { entity_id: 'todo.riley_chores' }), it.uid); await p.waitForTimeout(500); }
    const job = await item(p, 'todo.riley_chores', await now()), pts = Number(/\+(\d+)/.exec(job?.description ?? '')?.[1] ?? 0);
    await p.locator('fh-kid [data-act="wedge"]').click(); await p.waitForTimeout(300); await HOME(p); await fresh(p); await run(p, '02:03'); // (its toast stands 4.5 s from the end at 2:00)
    const r = { job: job?.summary, pts, calls: ((await calls(p)).match(/todo\.update_item|fh_add_points/g) ?? []).length, dones: await dones(p), toast: await toastOf(p, 'family-hub-card'), kept: await kept(p) };
    line(false, '“Start with me” on a 10-point job, the panel left: at 2 min 3 s no tick and no points call', pts === 10 && r.calls === 0, r);
    line(true, '“Start with me”, the panel left: at 2 min 3 s one done-class sound, its line as the toast, and the kept timer cleared', r.dones.length === 1 && /Two minutes done\. You’ve started: keep going!/.test(r.toast) && r.kept === 'null', r); await p.context().close(); }
  // 9. a song job's end with his page shut: the pause is sent; no tick
  { const p = await openAt(W, H, 'look=glass&page=kid&kid=0&timer=0');
    await p.evaluate(async () => { const h = document.querySelector('family-hub-card').hass; await h.callService('todo', 'add_item', { item: 'Tidy up 5 min' }, { entity_id: 'todo.riley_chores' }); });
    const it = await item(p, 'todo.riley_chores', 'Tidy up'); await p.evaluate((u) => document.querySelector('family-hub-card').hass.callService('todo', 'update_item', { item: u, description: '@job @song' }, { entity_id: 'todo.riley_chores' }), it.uid);
    await HOME(p); await seed(p, 'riley', it.uid, 5, { song: true }); await fresh(p); await run(p, '05:10');
    const c = await calls(p), r = { pause: /media_player\.media_pause media_player\.rileys_homepod/.test(c), ticks: await ticks(p), pays: await pays(p), dones: await dones(p) };
    line(true, 'a song job’s end with his page shut: the pause is sent', r.pause, r);
    line(false, 'a song job’s end with his page shut: no tick, no points call and no sound', r.ticks === 0 && r.pays === 0 && r.dones.length === 0, r); await p.context().close(); }
  // 10 to 13. the end's sound at his own level, from a page that is not his
  const ends = async (qs, time, prefs) => { const p = await openAt(W, H, qs, time); if (prefs) await p.evaluate((x) => localStorage.setItem('family-hub-kid-riley', JSON.stringify(x)), prefs);
    const it = await item(p, 'todo.riley_chores', 'Clarinet practice'); await seed(p, 'riley', it.uid, 1); await fresh(p); await run(p, '01:20');
    const r = { ticks: await ticks(p), dones: await dones(p) }; await p.context().close(); return r; };
  { const r = await ends('look=glass&page=planner&timer=0', '20:10'); line(true, 'at 8:10 pm the end ticks and its sound is asked for at the Soft level', r.ticks === 1 && r.dones.length === 1 && Math.abs(r.dones[0] - 0.35) < 0.01, r); }
  { const r = await ends('look=glass&page=planner&timer=0&quietmute=1', '20:10'); line(true, 'at 8:10 pm with “Silent in quiet hours” on: the end ticks, and no sound', r.ticks === 1 && r.dones.length === 0, r); }
  { const r = await ends('look=glass&page=planner&timer=0', '16:20', { sound: 'off' }); line(true, 'his Sounds Off, from the planner: the end ticks, and no sound', r.ticks === 1 && r.dones.length === 0, r); }
  { const r = await ends('look=glass&page=kid&kid=1&timer=0', '16:20', { sound: 'off' }); line(true, 'his Sounds Off, from a brother’s page: the end ticks, and no sound', r.ticks === 1 && r.dones.length === 0, r); }
});
// ---- end batch 30a ----

// ---- batch 30b (R-055): a running practice timer has a chip in the header, with his face ----
await section('batch 30b (R-055): a timer you can see from the planner', async () => {
  const W = 1920, H = 1080;
  const seed = (p, slug, mins, extra = {}) => p.evaluate(([s, m, x]) => localStorage.setItem(`fh-practice-${s}`, JSON.stringify({ uid: 'job-' + s, end: Date.now() + m * 60000, mins: m, ...x })), [slug, mins, extra]);
  const run = async (p, t) => { await p.clock.runFor(t); await p.waitForTimeout(400); };
  // the header's chips as shown (the leaving clock stands outside the two and is left out here)
  const chips = (p) => p.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('header .capsule .cap:not(.leavecap)')].map((c) => ({ kind: c.dataset.kind, warm: c.hasAttribute('data-warm'), slug: c.dataset.slug ?? '', text: c.textContent.replace(/\s+/g, ' ').trim(), label: c.getAttribute('aria-label') ?? '', face: c.querySelectorAll('span[aria-hidden] svg, span[aria-hidden] img, span[aria-hidden] canvas').length })));
  const line = (fails, words, good, seen) => console.log(`batch 30b (R-055) (${fails ? 'fails on main' : 'a guard: true on main'}): ${words}:`, ok(good), JSON.stringify(seen));

  // 1. started on his page, the panel left: 31 s after the start, the planner's header holds his countdown and his face
  { const p = await openAt(W, H, 'look=glass&page=kid&kid=0&timer=0'); const b = p.getByRole('button', { name: /Start 15 minute timer/ }); await b.scrollIntoViewIfNeeded(); await b.click(); await p.waitForTimeout(300);
    await HOME(p); await run(p, '00:31'); const c = await chips(p), pr = c.find((x) => x.kind === 'practice');
    const pg = await p.evaluate(() => document.querySelector('family-hub-card')._page);
    line(true, '31 s after the start, on the planner, a header chip holds the countdown and the child’s face', pg === 'planner' && !!pr && /^14:[23]\d$/.test(pr.text) && pr.face > 0 && /^Riley’s practice, 14 minutes \d+ seconds left\. Open Riley’s page$/.test(pr.label), { page: pg, chips: c }); await p.context().close(); }
  // 2. two running: the chip shows the sooner
  { const p = await openAt(W, H, 'look=glass&page=planner&timer=0'); await seed(p, 'riley', 15); await seed(p, 'charlie', 10); await run(p, '00:05'); const c = await chips(p), pr = c.filter((x) => x.kind === 'practice');
    line(true, 'two timers running: one chip, and it shows the sooner', pr.length === 1 && pr[0].slug === 'charlie' && /^9:5\d$/.test(pr[0].text), c); await p.context().close(); }
  // 3. the kitchen timer running and the amber medicine chip showing: those two, and no practice chip (the two-chip rule)
  { const p = await openAt(W, H, 'look=glass&page=groceries', '06:40'); await seed(p, 'riley', 15); await run(p, '00:05'); const c = await chips(p);
    const running = await p.evaluate(() => document.querySelector('family-hub-card')._timers?.().length ?? 0); // the control (on main it reads 0: there is no such list)
    line(false, 'with the kitchen timer running and the amber medicine chip showing, the header holds those two chips and no practice chip', c.length === 2 && c[0].kind === 'timer' && c[1].kind === 'med' && c[1].warm && !c.some((x) => x.kind === 'practice'), { running, c }); await p.context().close(); }
  // 4. a practice timer and the kitchen timer both running: the kitchen chip carries its word ("Kitchen 5:04"), the practice chip beside it
  { const p = await openAt(W, H, 'look=glass&page=groceries'); await seed(p, 'riley', 15);
    // the preview's timer has 6:12 to run: the clock stopped at 5:04.7 left, then run half a second (5:04.2)
    const fin = await p.evaluate(() => Date.parse(document.querySelector('family-hub-card').hass.states['timer.kitchen'].attributes.finishes_at));
    await p.clock.pauseAt(fin - 304_700); await p.clock.runFor(500); await p.waitForTimeout(300);
    const c = await chips(p), t = c.find((x) => x.kind === 'timer');
    line(true, 'a practice timer and the kitchen timer both running: the kitchen timer’s chip reads “Kitchen 5:04”, and the practice chip shows beside it', !!t && /^Kitchen ?5:04$/.test(t.text) && c.some((x) => x.kind === 'practice'), c); await p.context().close(); }
  // 5. "Start with me" takes no chip
  { const p = await openAt(W, H, 'look=glass&page=planner&timer=0'); await seed(p, 'riley', 2, { wedge: true }); await run(p, '00:05'); const c = await chips(p);
    await seed(p, 'charlie', 10); await run(p, '00:02'); const ctl = (await chips(p)).filter((x) => x.kind === 'practice').map((x) => x.slug); // the control: a practice timer beside it has its chip
    line(false, '“Start with me” running: no practice chip', !c.some((x) => x.kind === 'practice'), { c, control: ctl }); await p.context().close(); }
  // 6. (the review) at its end the chip goes within two seconds (no 0:00 left standing)
  { const p = await openAt(W, H, 'look=glass&page=planner&timer=0'); await seed(p, 'riley', 1); await run(p, '00:20'); const a = (await chips(p)).some((x) => x.kind === 'practice');
    await run(p, '00:42'); const b = await chips(p);
    line(true, 'review: a chip at 0:40 left, and gone within two seconds of the end', a && !b.some((x) => x.kind === 'practice'), { before: a, after: b }); await p.context().close(); }
  // 7. (the review) a timer started at 11:55 pm that ends after midnight has its chip before midnight
  { const p = await openAt(W, H, 'look=glass&page=planner&timer=0', '23:55'); await seed(p, 'riley', 15); await run(p, '00:05'); const c = await chips(p);
    line(true, 'review: a timer that ends after midnight shows its chip before midnight', c.some((x) => x.kind === 'practice'), c); await p.context().close(); }
});
// ---- end batch 30b ----

// ---- batch 32 (R-034, R-114): the rewards list you can read ----
await section('batch 32 (R-034, R-114): the rewards list you can read', async () => {
  const line = (name, pass, detail) => console.log(`32: ${name}:`, ok(pass), JSON.stringify(detail ?? ''));
  const KS = "document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot";
  // a box in card px (the wall draws the card at its own scale), and "wholly inside"
  const GEO = `const sr = ${KS}, R = (e) => e.getBoundingClientRect(), IN = (a, b) => a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5 && a.left >= b.left - 0.5 && a.right <= b.right + 0.5, SC = (e) => R(e).width / (e.offsetWidth || 1) || 1, LIST = () => sr.querySelector('.rwlist') ?? sr.querySelector('.tabcard .tabbody');`;
  const rewards = async (p) => { await p.locator('fh-kid [data-tab="rewards"]').click(); await p.waitForTimeout(600); };
  const L1 = 'with eight rewards at 1920 × 1080, in each of the six looks, at every resting place of the list the points line lies wholly inside the tab’s card and at least four whole rows lie inside the list’s box';
  const L2 = 'with the spend question open (the last reward, the list at its end) the points line is still wholly in view inside the card; the question is a sheet of its own outside the list; the row asked about keeps its height and lies wholly inside the list; after Yes the sheet keeps its height while it saves';
  // 1. the eldest's eight rewards at the wall: at every resting place of the list, the points line and four whole rows
  try { const bad = {}, info = {};
    for (const look of ['glass', 'glass&dark=1', 'fridge', 'orbit', 'sports', 'obsidian']) { const p = await openAt(1920, 1080, `look=${look}&page=kid&kid=0&rw8=1`); await rewards(p);
      const max = await p.evaluate(`(() => { ${GEO} const l = LIST(); return l.scrollHeight - l.clientHeight; })()`), seen = [];
      for (let y = 0; y <= max + 10; y += 10) { await p.evaluate(`(() => { ${GEO} LIST().scrollTop = ${y}; })()`); await p.waitForTimeout(40);
        seen.push(await p.evaluate(`(() => { ${GEO} const l = LIST(), card = sr.querySelector('.tabcard'), pts = sr.querySelector('.ptsline');
          return { at: Math.round(l.scrollTop), pts: IN(R(pts), R(card)), whole: [...l.querySelectorAll('.rw')].filter((x) => IN(R(x), R(l))).length, box: Math.round(R(l).height / SC(card)) }; })()`)); }
      info[look] = `box ${seen[0]?.box}, fewest ${Math.min(...seen.map((x) => x.whole))}`; if (!(seen.length && seen.every((x) => x.pts && x.whole >= 4))) bad[look] = seen.filter((x) => !x.pts || x.whole < 4).slice(0, 3);
      await p.context().close(); }
    line(L1, Object.keys(bad).length === 0, { info, bad });
  } catch (e) { line(L1, false, String(e).slice(0, 200)); }
  // 2. the question for the last reward, the list at its end: the points line stays in view, the question is a sheet of its own, the row is not moved or cut
  try { const p = await openAt(1920, 1080, 'look=glass&page=kid&kid=0&rw8=1&slow=2500'); await rewards(p);
    await p.evaluate(`(() => { ${GEO} LIST().scrollTop = 1e5; })()`); await p.waitForTimeout(200);
    const before = await p.locator('fh-kid button.rw').last().boundingBox();
    await p.locator('fh-kid button.rw', { hasText: 'Pick the dessert' }).click(); await p.waitForTimeout(700);
    const q = await p.evaluate(`(() => { ${GEO} const card = sr.querySelector('.tabcard'), pts = sr.querySelector('.ptsline'), ask = sr.querySelector('.rw.ask'), l = LIST(), row = [...sr.querySelectorAll('button.rw')].find((x) => /Pick the dessert/.test(x.textContent));
      const vp = { top: 0, bottom: innerHeight, left: 0, right: innerWidth };
      return { pts: !!pts && IN(R(pts), R(card)) && IN(R(pts), vp), sheet: !!ask && !l.contains(ask) && IN(R(ask), R(card)), row: !!row && IN(R(row), R(l)), rowH: row ? Math.round(R(row).height) : 0, askH: ask ? Math.round(R(ask).height) : 0, words: ask ? ask.querySelector('.q').textContent.replace(/\\s+/g, ' ').trim() : '' }; })()`);
    // Yes on a slow connection (2.5 s): the sheet says Saving… and keeps its height; nothing under it moves
    let held = [];
    if (q.sheet) { await p.locator('fh-kid .rw.ask [data-act="spend-yes"]').click(); for (let k = 0; k < 4; k++) { await p.waitForTimeout(250); held.push(await p.evaluate(`(() => { ${GEO} const a = sr.querySelector('.rw.ask'); return a ? Math.round(R(a).height) : 0; })()`)); } }
    line(L2, q.pts && q.sheet && q.row && Math.abs(q.rowH - Math.round(before.height)) <= 1 && /^Spend 30 of Riley’s points\? ?Pick the dessert$/.test(q.words) && held.length === 4 && held.every((h) => Math.abs(h - q.askH) <= 1),
      { ...q, rowBefore: Math.round(before.height), held });
    await p.context().close();
  } catch (e) { line(L2, false, String(e).slice(0, 200)); }
  // 3 to 6. the youngest's My stars (eight rewards, a picture each by its place): one tile at a time, paged by the arrow at the end of his tab bar
  const L3 = 'on the youngest’s My stars no tile is cut (each in turn lies wholly inside the pager, the card and the screen) and each holds its star row (as many stars as it costs)';
  const L4 = 'each of the youngest’s tiles, pressed where it is, hands the voice its name, and once its question closes the pager is still on that tile';
  const L5 = 'the paging arrow is at least 72 card px both ways with its centre below the reach line, his two tabs beside it are still at least 72 card px wide, and the arrow brings the next tile (round from the last to the first) and says its name';
  const L6 = 'when his ask puts a waiting line in front of the tiles, the pager stays on the reward he asked for';
  try { const p = await openAt(1920, 1080, 'look=glass&page=kid&kid=2&rw8=1'); await rewards(p);
    // the pager at rest (an arrow's slide runs on the real clock): the index of the one tile wholly in view, or -1
    const at = () => p.evaluate(`(() => { ${GEO} const pg = sr.querySelector('.rwpager'), sl = pg.getBoundingClientRect(); return [...pg.children].findIndex((x) => { const r = R(x); return r.left >= sl.left - 1 && r.right <= sl.right + 1; }); })()`);
    const rest = async () => { for (let k = 0; k < 40; k++) { const i = await at(); if (i >= 0) { await p.waitForTimeout(60); if ((await at()) === i) return i; } await p.waitForTimeout(80); } return -1; };
    // after an arrow: wait for the tile in view to leave `from` (the slide can start late on a busy machine; the page's own clock ends it by 700 ms)
    const moved = async (from) => { for (let k = 0; k < 30; k++) { await p.clock.runFor(100); await p.waitForTimeout(60); const i = await at(); if (i >= 0 && i !== from) break; } return rest(); };
    const n = await p.locator('fh-kid .rwpager > .rw').count(), tiles = [], spoke = [], back = [];
    for (let i = 0; i < Math.max(n, 1); i++) { await rest();
      tiles.push(await p.evaluate(`(() => { ${GEO} const pg = sr.querySelector('.rwpager'), card = sr.querySelector('.tabcard'), t = [...pg.children], sl = pg.getBoundingClientRect(), shown = t.filter((x) => { const r = R(x); return r.right > sl.left + 2 && r.left < sl.right - 2; });
        const vp = { top: 0, bottom: innerHeight, left: 0, right: innerWidth }, x = shown[0];
        if (shown.length !== 1) return { shown: shown.length };
        const st = x.querySelector('.stars');
        return { name: (x.dataset.key ?? '').replace(/^r:/, ''), shown: 1, whole: IN(R(x), sl) && IN(R(x), R(card)) && IN(R(x), vp), stars: st ? st.querySelectorAll('svg').length : 0, count: st?.querySelector('b')?.textContent ?? '' }; })()`));
      await p.evaluate(() => { if (window.__fhSaid) window.__fhSaid.length = 0; });
      // a real press, where the tile is on the screen
      await p.locator('fh-kid .rwpager > .rw').nth(i).click(); await p.waitForTimeout(250); await p.clock.runFor(1200);
      spoke.push(await p.evaluate(() => (window.__fhSaid ?? []).map((l) => l.text).join(' | ')));
      // its question (or a parent's pad) closed: the pager is still on his tile, not back at the first
      await p.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); k._spend = ''; k._pinAsk = null; }); await p.waitForTimeout(150); await p.clock.runFor(4000); back.push(await rest());
      if (i < n - 1) { await p.locator('fh-kid [data-act="rw-next"]').evaluate((b) => b.click()); await moved(i); }
    }
    const costs = await p.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); return k.kid.rewards.map((r) => Math.max(1, Math.round(r.cost / (k.kid.star ?? 10)))); });
    line(L3, n === 8 && tiles.length === 8 && tiles.every((t, i) => t.shown === 1 && t.whole && (costs[i] > 12 ? /\d+ \/ \d+/.test(t.count) : t.stars === costs[i])), { n, tiles: tiles.map((t) => `${t.name ?? '?'}:${t.whole ? 'whole' : 'CUT'}:${t.stars}`) });
    const names = tiles.map((t) => t.name ?? '');
    line(L4, n === 8 && spoke.every((s, i) => !!names[i] && s.startsWith(names[i])) && JSON.stringify(back) === JSON.stringify([0, 1, 2, 3, 4, 5, 6, 7]), { spoke, back });
    // the arrow: 72 card px both ways, its centre under the reach line (y 540 at the wall); the tabs beside it keep 72; it brings the next tile, round to the first
    await p.evaluate(() => { const k = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid'); k._tab = 'week'; }); await p.waitForTimeout(300); await rewards(p);
    const ar = await p.evaluate(`(() => { ${GEO} return [...sr.querySelectorAll('[data-act="rw-next"], [data-act="rw-prev"], .tabrow .tab')].map((b) => { const r = R(b), s = SC(b); return { what: b.dataset.act ?? b.dataset.tab, w: Math.round(r.width / s), h: Math.round(r.height / s), cy: Math.round(r.top + r.height / 2) }; }); })()`);
    const walk = [await rest()]; let heard = '';
    for (let i = 0; i < 8; i++) { await p.evaluate(() => { if (window.__fhSaid) window.__fhSaid.length = 0; }); await p.locator('fh-kid [data-act="rw-next"]').evaluate((b) => b.click()); walk.push(await moved(walk[walk.length - 1])); if (i === 0) heard = await p.evaluate(() => (window.__fhSaid ?? []).map((l) => l.text).join(' | ')); }
    const arrow = ar.filter((a) => /^rw-/.test(a.what)), tabs = ar.filter((a) => !/^rw-/.test(a.what));
    line(L5, arrow.length >= 1 && arrow.every((a) => a.w >= 72 && a.h >= 72 && a.cy > 540) && tabs.length === 2 && tabs.every((t) => t.w >= 72 && t.h >= 72) && JSON.stringify(walk) === JSON.stringify([0, 1, 2, 3, 4, 5, 6, 7, 0]) && heard === `${names[1]}.`, { ar, walk, heard });
    await p.context().close();
  } catch (e) { for (const n of [L3, L4, L5]) line(n, false, String(e).slice(0, 160)); }
  // 6. an ask (approvals on): his waiting line comes in front of the tiles, and the pager stays on the reward he asked for
  try { const p = await openAt(1920, 1080, 'look=glass&page=kid&kid=2&rw8=1&approve=1&shuffle=0'); await rewards(p);
    const key = async () => p.evaluate(`(() => { ${GEO} const pg = sr.querySelector('.rwpager'), sl = pg.getBoundingClientRect(); return [...pg.children].find((x) => { const r = R(x); return r.left >= sl.left - 1 && r.right <= sl.right + 1; })?.dataset.key ?? ''; })()`);
    for (let i = 0; i < 4; i++) { await p.locator('fh-kid [data-act="rw-next"]').evaluate((b) => b.click()); for (let k = 0; k < 10; k++) { await p.clock.runFor(100); await p.waitForTimeout(60); } }
    const was = await key();
    await p.locator('fh-kid .rwpager > .rw', { hasText: 'A trip to the park' }).click(); await p.waitForTimeout(300);
    await p.locator('fh-kid .rw.ask [data-act="ask-send"]').click(); await p.waitForTimeout(800); await p.clock.runFor(1000); await p.waitForTimeout(700);
    const after = await key(), lines = await p.locator('fh-kid .rwpager > [data-asks]').count();
    line(L6, was === 'r:A trip to the park' && lines === 1 && after === was, { was, after, lines });
    await p.context().close();
  } catch (e) { line(L6, false, String(e).slice(0, 200)); }
  // (R-114) the jar's rule line under Family jobs, and today's count in the open jar: each at least 44 card px high
  const L7 = 'the jar’s rule line (under Family jobs) and “N added today” (in the open jar) each measure at least 44 card px high, and the jobs card’s heading keeps its height (within 4 px of main’s 20; since batch 71 its words, the day board’s column being narrower)';
  try { const p = await openAt(1920, 1080, 'look=glass&page=kid&kid=0'); await p.locator('fh-kid [data-act="jar-open"]').click(); await p.waitForTimeout(500);
    const h = await p.evaluate(`(() => { ${GEO} return ['[data-act="jar-rule"]', '[data-act="jar-today"]'].map((q) => { const e = sr.querySelector(q); return e ? Math.round(R(e).height / SC(e) * 10) / 10 : 0; }).concat([Math.round(R(sr.querySelector('[data-act="jar-rule"]').closest('.sec').querySelector('h2')).height / SC(sr.querySelector('.sec')))]); })()`);
    line(L7, h[0] >= 44 && h[1] >= 44 && h[2] <= 24, h);
    await p.context().close();
  } catch (e) { line(L7, false, String(e).slice(0, 200)); }
});
// ---- end batch 32 ----

// ---- batch 34 (R-030): three spends with their Undo, and the list still rests on four whole rows ----
await section('batch 34 (R-030): three spends with their Undo under the points', async () => {
  const line = (name, pass, detail) => console.log(`34: ${name}:`, ok(pass), JSON.stringify(detail ?? ''));
  const KS = "document.querySelector('family-hub-card').shadowRoot.querySelector('fh-kid').shadowRoot";
  const GEO = `const sr = ${KS}, R = (e) => e.getBoundingClientRect(), IN = (a, b) => a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5 && a.left >= b.left - 0.5 && a.right <= b.right + 0.5, LIST = () => sr.querySelector('.rwlist');`;
  const L1 = 'with three small spends made on this screen (eight rewards, 400 points, 1920 × 1080, in each of the six looks), the line under the points holds “… is yours · Undo” for each, and at every resting place of the list the points line lies wholly inside the tab’s card and at least four whole rows lie inside the list’s box (batch 32’s rule)';
  try { const bad = {}, info = {};
    for (const look of ['glass', 'glass&dark=1', 'fridge', 'orbit', 'sports', 'obsidian']) { const p = await openAt(1920, 1080, `look=${look}&page=kid&kid=0&rw8=1`);
      await p.evaluate(async () => { const c = document.querySelector('family-hub-card'); await c.hass.callService('input_number', 'set_value', { value: 400 }, { entity_id: 'input_number.riley_points' }); });
      await p.locator('fh-kid [data-tab="rewards"]').click(); await p.waitForTimeout(600);
      for (const name of ['Extra screen time', 'Stay up fifteen minutes', 'Pick the dessert']) { await p.locator('fh-kid button.rw', { hasText: name }).first().click(); await p.waitForTimeout(300);
        await p.locator('fh-kid .rw.ask [data-act="spend-yes"]').click(); await p.waitForTimeout(1000); await p.clock.runFor(1600); await p.waitForTimeout(300); }
      const items = await p.evaluate(`(() => { ${GEO} return [...sr.querySelectorAll('.rwhead .undoline .undo1')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim()); })()`);
      const max = await p.evaluate(`(() => { ${GEO} const l = LIST(); return l.scrollHeight - l.clientHeight; })()`), seen = [];
      for (let y = 0; y <= max + 10; y += 10) { await p.evaluate(`(() => { ${GEO} LIST().scrollTop = ${y}; })()`); await p.waitForTimeout(40);
        seen.push(await p.evaluate(`(() => { ${GEO} const l = LIST(), card = sr.querySelector('.tabcard'), pts = sr.querySelector('.ptsline');
          return { at: Math.round(l.scrollTop), pts: IN(R(pts), R(card)), whole: [...l.querySelectorAll('.rw')].filter((x) => IN(R(x), R(l))).length }; })()`)); }
      info[look] = `fewest ${Math.min(...seen.map((x) => x.whole))}, ${items.length} lines`;
      if (!(items.length === 3 && items.every((x) => /^.+ is yours ?· ?Undo$/.test(x)) && seen.length && seen.every((x) => x.pts && x.whole >= 4))) bad[look] = { items, seen: seen.filter((x) => !x.pts || x.whole < 4).slice(0, 3) };
      await p.context().close(); }
    line(L1, Object.keys(bad).length === 0, { info, bad });
  } catch (e) { line(L1, false, String(e).slice(0, 200)); }
});
// ---- end batch 34 ----

await finish();
