// Click tests for the screensaver (art mode), presence wake, the painted characters and their studio, and the Pictures pane in Settings.
// Everything runs against the preview's pretend Home Assistant: a pretend media folder, a pretend painter and a pretend record.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4797] node scripts/tests/art.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4797);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, { time = '16:20', w = 1280, h = 800 } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(500); return page; };
const card = (page, f) => page.evaluate(`(${f})(document.querySelector('family-hub-card'))`);
const artUp = (page) => page.locator('family-hub-card .artm:not([data-closing])').count();
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re);
const ahead = async (page, t) => { await page.clock.fastForward(t); await page.waitForTimeout(1300); };

// 1. it comes up after the idle time, and only then
let page = await open('idle=3&artn=4');
ok('no artwork while the panel is in use', await artUp(page) === 0);
await ahead(page, '02:30'); ok('none at two and a half minutes', await artUp(page) === 0);
await ahead(page, '00:45'); ok('the artwork is up after three minutes', await artUp(page) === 1);
await page.waitForTimeout(600);
ok('it shows a picture from the record', await page.locator('family-hub-card .artm img.aimg').count() >= 1);
ok('it shows the time', /\d{1,2}:\d{2}/.test(await page.locator('family-hub-card .artm .atime').innerText()), await page.locator('family-hub-card .artm .atime').innerText());
{ const lines = await page.locator('family-hub-card .artm .ainfo').allInnerTexts(); ok('a line or two of news under the time (the next thing, then the weather), never more (28 Nov: the picture fills the screen, with room for two)', lines.length >= 1 && lines.length <= 2, lines); }
ok('the page behind is out of reach', await card(page, (c) => c.shadowRoot.querySelector('.fh > .body').inert));
{ const a = await page.locator('family-hub-card .artm').evaluate((e) => getComputedStyle(e).animationDuration); ok('it fades in slowly (2.5 s)', a.startsWith('2.5s'), a); }

// 2. the touch that wakes it presses nothing underneath
{ const g = await card(page, (c) => { const b = [...c.shadowRoot.querySelectorAll('nav.dock .item')].find((x) => /Groceries/.test(x.textContent)); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.mouse.click(g[0], g[1]); await page.waitForTimeout(120);
  ok('a touch wakes the panel at once', await artUp(page) === 0);
  ok('the leaving layer fades fast (about 250 ms)', await page.locator('family-hub-card .artm[data-closing]').count() === 1 ? (await page.locator('family-hub-card .artm[data-closing]').evaluate((e) => parseFloat(getComputedStyle(e).animationDuration))) <= 0.3 : true);
  await page.waitForTimeout(600);
  ok('the button under the finger was not pressed', await card(page, (c) => c._page) === 'planner', await card(page, (c) => c._page));
  ok('the layer has gone', await page.locator('family-hub-card .artm').count() === 0);
  await page.mouse.click(g[0], g[1]); await page.waitForTimeout(300);
  ok('the next touch works as usual', await card(page, (c) => c._page) === 'groceries'); }
// a slow press (finger held down past the fade) is swallowed too
await card(page, (c) => { c._page = 'planner'; }); await ahead(page, '03:10'); ok('up again after another three minutes', await artUp(page) === 1);
{ const g = await card(page, (c) => { const b = [...c.shadowRoot.querySelectorAll('nav.dock .item')].find((x) => /Groceries/.test(x.textContent)); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.mouse.move(g[0], g[1]); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up(); await page.waitForTimeout(300);
  ok('a slow press wakes it and presses nothing', await artUp(page) === 0 && await card(page, (c) => c._page) === 'planner', await card(page, (c) => c._page)); }
// the keyboard wakes it as well
await ahead(page, '03:10'); await page.locator('family-hub-card .artm').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
ok('a key wakes it', await artUp(page) === 0);
await page.close();

// 3. it never covers something that is going on
page = await open('idle=1&artn=2&timer=1');
await card(page, (c) => { c.hass = { ...c.hass, states: { ...c.hass.states, 'timer.kitchen': { entity_id: 'timer.kitchen', state: 'active', attributes: { finishes_at: new Date(Date.now() + 9 * 60000).toISOString() } } } }; });
await ahead(page, '01:30'); ok('not over a running kitchen timer', await artUp(page) === 0);
await page.close();
page = await open('idle=1&artn=2&sheet=timer'); await ahead(page, '01:30'); ok('not over an open sheet', await artUp(page) === 0); await page.close();
page = await open('idle=1&artn=2'); await ahead(page, '01:10'); ok('up when nothing is going on', await artUp(page) === 1);
await card(page, (c) => { c._sheet = 'sitter'; }); await page.waitForTimeout(1300); ok('it gives way when something opens', await artUp(page) === 0); await page.close();

// 4. pictures change, and a hidden picture is never shown
page = await open('idle=1&artn=4&every=1');
await ahead(page, '01:10'); await page.waitForTimeout(500);
const first = await page.locator('family-hub-card .artm img.aimg').last().getAttribute('src');
await ahead(page, '01:05'); await page.waitForTimeout(700);
const second = await page.locator('family-hub-card .artm img.aimg').last().getAttribute('src');
ok('the picture changes after its minute', !!first && !!second && first !== second);
ok('the old picture cross-fades under the new one', await page.locator('family-hub-card .artm img.aimg').count() === 2);
await page.close();

// 4b. new pictures from the painter's folder are brought into local media, each under its own name
page = await open('idle=1&artn=0');
await page.evaluate(() => { for (const n of [1, 2, 3]) { const f = `2026-11-10_02010${n}_family_hub_art_2026_11_10_${n}.png`; window.__media[f] = window.__media['sheet-x'] ?? Object.values(window.__media)[0] ?? ''; } });
await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); const any = document.createElement('canvas'); any.width = 300; any.height = 200; any.getContext('2d').fillRect(0, 0, 300, 200); const url = any.toDataURL('image/png');
  for (const n of [1, 2, 3]) { const f = `2026-11-10_02010${n}_family_hub_art_2026_11_10_${n}.png`; window.__media[f] = url; await c.hass.callService('todo', 'add_item', { item: 'media-source://ai_task/image/' + f, description: JSON.stringify({ d: '2026-11-10', kind: 'art', who: ['Riley'], theme: 'T' + n }) }, { entity_id: 'todo.family_hub_art' }); } });
await ahead(page, '01:10'); await page.waitForTimeout(1500);
// (the three are fetched and saved one after another: wait for them, not a fixed 1.5 s, which a busy machine outran: backlog, "art" beside another suite)
await page.waitForFunction(() => Object.keys(window.__media).filter((n) => /^fhart-20261110-/.test(n)).length >= 3, null, { timeout: 15000 }).catch(() => {});
{ const names = (await page.evaluate(() => Object.keys(window.__media))).filter((n) => /^fhart-20261110-/.test(n));
  ok('three new pictures become three files of their own', names.length === 3 && new Set(names).size === 3, names); }
await page.close();

// 4c. (0.38.57) the screen's likeness check: a new picture waits (chk: wait) and is not shown; the screen finds each face, asks who it is,
//     repaints only a face that is not surely him (keeping the surer one), and keeps the picture cut to the screen, or drops it
page = await open('idle=1&artn=0&painted=1&judge=1&paint=50');
await page.evaluate(async () => { const c = document.querySelector('family-hub-card');
  const pic = (hue) => { const x = document.createElement('canvas'); x.width = 1536; x.height = 1024; const g = x.getContext('2d'); g.fillStyle = `hsl(${hue} 60% 50%)`; g.fillRect(0, 0, 1536, 1024); return x.toDataURL('image/png'); };
  window.__media['2026-11-10_020101_family_hub_art_2026_11_10_1.png'] = pic(20); window.__media['2026-11-10_020102_family_hub_art_2026_11_10_2.png'] = pic(200);
  // Max's face is named Riley until his face is repainted once; Charlie's is never surely Charlie
  window.__who = (who, a, face) => { if (who === 'max' && !window.__maxFixed) return { ...a, max: { noul: 0.4 }, riley: { noul: 0.5 } }; if (who === 'charlie') return { ...a, charlie: { noul: 0.55 }, max: { noul: 0.5 } }; return a; };
  const orig = c.hass.callService.bind(c.hass);
  c.hass.callService = async (d, s, data, t, n, r) => { const out = await orig(d, s, data, t, n, r); if (d === 'ai_task' && s === 'generate_image' && /Max$/.test(data.task_name)) window.__maxFixed = true; return out; };
  await c.hass.callService('todo', 'add_item', { item: 'media-source://ai_task/image/2026-11-10_020101_family_hub_art_2026_11_10_1.png', description: JSON.stringify({ d: '2026-11-10', kind: 'art', who: ['Riley', 'Max'], theme: 'Two', chk: 'wait' }) }, { entity_id: 'todo.family_hub_art' });
  await c.hass.callService('todo', 'add_item', { item: 'media-source://ai_task/image/2026-11-10_020102_family_hub_art_2026_11_10_2.png', description: JSON.stringify({ d: '2026-11-10', kind: 'art', who: ['Charlie'], theme: 'One', chk: 'wait' }) }, { entity_id: 'todo.family_hub_art' }); });
await ahead(page, '01:10');
await page.waitForFunction(() => (window.__calls ?? []).some((c) => /todo.update_item todo.family_hub_art.*_status/.test(c)), null, { timeout: 30000 }).catch(() => {});
{ const items = await page.evaluate(async () => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_art' })).items);
  const kept = items.filter((i) => /^fhart-20261110-/.test(i.summary)), all = items.filter((i) => !i.summary.startsWith('_'));
  const faces = await calls(page, 'ai_task\\.find_faces'), fixes = await calls(page, '"task_name":"Family Hub face');
  ok('each waiting picture has its faces found by the painter (which can see)', faces.length === 2 && faces.every((f) => /demo_painter/.test(f)), faces);
  ok('every face is asked who it is, with every portrait beside it', (await page.evaluate(() => window.__evals)) >= 4, await page.evaluate(() => window.__evals));
  ok('only the faces that were not surely the boy are repainted: Max once, Charlie twice, Riley never', fixes.filter((f) => /Max"/.test(f)).length === 1 && fixes.filter((f) => /Charlie"/.test(f)).length === 2 && !fixes.some((f) => /Riley"/.test(f)), fixes.map((f) => /task_name":"([^"]+)/.exec(f)?.[1]));
  ok('a repaint is given the square round his face and his own portrait, nothing else', fixes.every((f) => /fhchk-[^"]+win\d\.png/.test(f) && /sheet-(max|charlie)\.png/.test(f) && !/sheet-riley/.test(f)));
  ok('the two-boy picture is kept, cut to the screen and renamed, with how sure the check was', kept.length === 1 && /"lk":\{"Riley":0\.9,"Max":0\.9\}/.test(kept[0].description) && !/chk/.test(kept[0].description), kept.map((k) => [k.summary, k.description]));
  ok('the picture that is still not surely Charlie is dropped, its line and its file', all.length === 1 && !(await page.evaluate(() => '2026-11-10_020102_family_hub_art_2026_11_10_2.png' in window.__media)));
  { const dims = await page.evaluate(async (n) => { const i = new Image(); i.src = window.__media[n]; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, kept[0]?.summary);
    ok('the kept picture is 1920 x 1080', dims[0] === 1920 && dims[1] === 1080, dims); }
  ok('the faces and squares cut out for the check are tidied away', (await page.evaluate(() => Object.keys(window.__media).filter((n) => /^fhchk-/.test(n)))).length === 0);
  const st = items.find((i) => i.summary === '_status')?.description ?? '';
  ok('the night’s status says one was kept and one did not look enough like the boy', /"made":1/.test(st) && /"dropped":1/.test(st) && /did not look enough like the boys/.test(st), st); }
await page.close();
// a face the AI cannot find is tried again later, and after three tries the picture is hidden, not lost and not shown
page = await open('idle=1&artn=0&painted=1&judge=1&paint=50');
await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); window.__faces = { riley_left: 0, riley_top: 0, riley_right: 0, riley_bottom: 0 };
  const x = document.createElement('canvas'); x.width = 1536; x.height = 1024; window.__media['2026-11-10_020101_family_hub_art_2026_11_10_1.png'] = x.toDataURL('image/png');
  await c.hass.callService('todo', 'add_item', { item: 'media-source://ai_task/image/2026-11-10_020101_family_hub_art_2026_11_10_1.png', description: JSON.stringify({ d: '2026-11-10', kind: 'art', who: ['Riley'], theme: 'One', chk: 'wait', tries: 2 }) }, { entity_id: 'todo.family_hub_art' }); });
await ahead(page, '01:10');
await page.waitForFunction(() => (window.__calls ?? []).some((c) => /_status/.test(c)), null, { timeout: 20000 }).catch(() => {});
{ const it = (await page.evaluate(async () => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_art' })).items)).find((i) => /ai_task|^fhart-/.test(i.summary));
  // (batch 76, backlog 188) the hidden picture is then brought into local media under its own name (adoptArt): found by either name
  ok('after a third check that could not be finished, it is kept but hidden', !!it && it.status === 'completed' && !/chk/.test(it.description ?? ''), it && [it.status, it.description]);
  ok('and it never came up on the screensaver', await page.locator('family-hub-card .artm img.aimg').count() === 0); }
await page.close();

// 5. no artwork yet: the clock on the panel's own wallpaper
page = await open('idle=1&artn=0'); await ahead(page, '01:10');
ok('with no pictures it still comes up, bare', await page.locator('family-hub-card .artm[data-bare]').count() === 1 && await page.locator('family-hub-card .artm img.aimg').count() === 0);
await page.close();

// 6. after the earliest bedtime: the same pictures at their night level (dimmer and warmer), never a black screen
page = await open('idle=1&artn=3', { time: '19:45' }); await ahead(page, '01:10');
await page.waitForTimeout(600);
ok('after the youngest’s bedtime it is the night level', await page.locator('family-hub-card .artm[data-night]').count() === 1);
{ const fl = await page.locator('family-hub-card .artm img.aimg').last().evaluate((e) => getComputedStyle(e).filter).catch(() => '');
  const nb = Number(/brightness\(([\d.]+)\)/.exec(fl)?.[1] ?? 1); ok('0.39.3: only then is the picture dimmed: a low, warm print (under half as bright; 0.39.4: and not under two-fifths, “the night mode is slightly too dim”)', nb < 0.5 && nb >= 0.4 && /sepia/.test(fl), fl); }
ok('the pictures stay up at night', await page.locator('family-hub-card .artm img.aimg').count() >= 1);
ok('and are dimmed', /brightness/.test(await page.locator('family-hub-card .artm img.aimg').last().evaluate((e) => getComputedStyle(e).filter)));
await page.close();
page = await open('idle=1&artn=3', { time: '19:10' }); await ahead(page, '01:10');
ok('before bedtime it is still the artwork', await page.locator('family-hub-card .artm:not([data-night])').count() === 1); await page.close();

// 7. presence: a sensor keeps the hub up, and wakes it
page = await open('idle=1&artn=2&presence=sensor');
const setSensor = (v) => card(page, `(c) => { c.hass = { ...c.hass, states: { ...c.hass.states, 'binary_sensor.kitchen_presence': { entity_id: 'binary_sensor.kitchen_presence', state: '${v}', attributes: {} } } }; }`);
await setSensor('on'); await ahead(page, '01:30'); ok('someone standing there: no artwork', await artUp(page) === 0);
await setSensor('off'); await ahead(page, '01:10'); ok('they leave: the artwork comes up after the idle time', await artUp(page) === 1);
await setSensor('on'); await page.waitForTimeout(1400); ok('someone walks up: the hub is back', await artUp(page) === 0);
await page.close();
// the camera: it starts on a secure page, and movement keeps the hub up (Chrome's pretend camera always moves)
page = await open('idle=1&artn=2&presence=camera&wall=1'); await page.waitForTimeout(2500);
ok('the camera starts without a fault', await card(page, (c) => c._art.camFault) === '' && await card(page, (c) => !!c._art._cam?.running), await card(page, (c) => c._art.camFault));
await page.close();
page = await open('idle=1&artn=2&presence=camera'); await page.waitForTimeout(2500);
ok('a screen not marked as the wall never opens its camera (a phone or tablet on the same dashboard)', await card(page, (c) => !c._art._cam));
await page.close();
// (29 Nov, the owner) More › Night gives the person who chose it 15 s to walk off before the camera can wake the panel
page = await open('idle=1&artn=2&presence=camera&wall=1&timer=0'); await page.waitForTimeout(2500);
await card(page, async (c) => { c._sheet = 'more'; await c.updateComplete; c.shadowRoot.querySelector('[data-act="night"]').click(); });
const steps = async (n) => { for (let i = 0; i < n; i++) { await page.clock.runFor(1000); await page.waitForTimeout(250); } };
await steps(8);
ok('Night from More: the camera does not wake it for 15 s, though it sees movement', await artUp(page) === 1 && await card(page, (c) => c._art._cam?.running && c._art.camQuietUntil > Date.now()));
await steps(10);
ok('Night from More: after the 15 s the camera wakes it as usual', await artUp(page) === 0);
await page.close();

// 8. the backlight entity: lower with the artwork, full on waking; nothing at all without the entity
page = await open('idle=1&artn=2&backlight=1'); await ahead(page, '01:10');
ok('the backlight goes down with the artwork', (await calls(page, 'light.turn_on light.panel_backlight .*"brightness_pct":70')).length === 1, await calls(page, 'panel_backlight'));
await page.mouse.click(640, 300); await page.waitForTimeout(1400);
ok('and back to full on waking', (await calls(page, 'light.turn_on light.panel_backlight .*"brightness_pct":100')).length === 1);
await page.close();
page = await open('idle=1&artn=2'); await ahead(page, '01:10'); ok('no backlight entity: no calls', (await calls(page, 'brightness_pct')).length === 0); await page.close();

// 9. painted characters: the picture stands in for the drawing everywhere
page = await open('painted=1');
ok('the dock shows the pictures', await page.locator('family-hub-card nav.dock fh-pic').count() === 3);
ok('no drawn avatar is left on the dock', await page.locator('family-hub-card nav.dock .avatar svg').count() === 0);
await page.close();
page = await open('look=glass'); ok('a family without pictures keeps the drawn avatars', await page.locator('family-hub-card nav.dock .avatar svg').count() === 3 && await page.locator('family-hub-card nav.dock fh-pic').count() === 0); await page.close();

// 10. the studio paints looks: once each, three new ones a day, and a look made before is free
page = await open('painted=1&page=kid&kid=0&studio=1&paint=300');
const studio = page.locator('fh-studio'), paintBtn = studio.locator('[data-act="paint"]');
ok('the studio opens on what he is wearing', (await paintBtn.innerText()).trim() === 'Done', await paintBtn.innerText());
// since 0.31.0 a group shows what he has and the next three locked things; the rest are counted on the "more to discover" tile
{ const shown = await studio.locator('.tile').count(), more = Number(/^(\d+) more/.exec((await studio.locator('.cell.more').getAttribute('aria-label').catch(() => '')) ?? '')?.[1] ?? 0);
  ok('the wardrobe is bigger than the drawn catalogue', shown + more > 20 && await studio.locator('.tile.locked').count() <= 3, `${shown} shown, ${more} more`); }
const pick = async (tab, item) => { await studio.locator('[role=tab]', { hasText: tab }).click(); await page.waitForTimeout(150); await studio.locator('.tile', { hasText: item }).first().click(); await page.waitForTimeout(150); };
const make = async () => { await paintBtn.click(); await page.waitForTimeout(200); await page.clock.runFor(1500); await page.waitForTimeout(900); };
await pick('Hats', 'Party hat');
ok('a new combination offers to be painted', /Paint it/.test(await paintBtn.innerText()), await paintBtn.innerText());
ok('and says how many are left today', /3 paints left today/.test(await studio.locator('.pnote').innerText()), await studio.locator('.pnote').innerText());
await paintBtn.click(); await page.waitForTimeout(150);
ok('while it paints he is told so', await studio.locator('.wet').count() === 1 && await paintBtn.isDisabled());
await page.clock.runFor(1500); await page.waitForTimeout(900);
{ const c = await calls(page, 'ai_task.generate_image');
  ok('the painter was asked once, with his sheet', c.length === 1 && /sheet-riley\.png/.test(c[0]), c.length);
  ok('the words name what he picked', /party hat/.test(c[0]) && /About him: A tall twelve-year-old\./.test(c[0]));
  ok('nothing a child typed reaches the painter (there is nowhere to type)', await studio.locator('input').count() === 0); }
// (the picture is made, saved and recorded after the painter answers: on a busy machine 900 ms was not enough, so run on until the button says Done)
for (let i = 0; i < 20 && (await paintBtn.innerText()).trim() !== 'Done'; i++) { await page.clock.runFor(500); await page.waitForTimeout(250); }
ok('the picture is kept in Home Assistant’s media', (await page.evaluate(() => Object.keys(window.__media))).some((n) => /^fhlook-riley-[a-z0-9]+\.jpg$/.test(n)));
ok('it is noted in the record', (await calls(page, 'todo.add_item todo.family_hub_art .*fhlook-riley-.*kind.*look')).length === 1);
ok('and he is wearing it', /img=fhlook-riley-[a-z0-9]+\.jpg/.test(await card(page, (c) => c.hass.states['input_text.riley_avatar'].state)));
ok('the button says Done again', (await paintBtn.innerText()).trim() === 'Done', await paintBtn.innerText());
// back to a look made before: no painting
await pick('Hats', 'No hat'); await pick('Hats', 'Party hat');
ok('going back to a look he is wearing needs nothing', (await paintBtn.innerText()).trim() === 'Done');
await pick('Buddies', 'Puppy'); await make();
await pick('Buddies', 'Kitten'); await make();
await pick('Hats', 'No hat'); await pick('Buddies', 'No buddy');
ok('his plain look is the picture he started with: free', /Wear this look/.test(await paintBtn.innerText()), await paintBtn.innerText());
ok('three looks painted so far', (await calls(page, 'ai_task.generate_image')).length === 3, (await calls(page, 'ai_task.generate_image')).length);
await pick('Hats', 'Party hat');
ok('a look made before is offered at once', /Wear this look/.test(await paintBtn.innerText()), await paintBtn.innerText());
await paintBtn.click(); await page.waitForTimeout(500);
ok('wearing it again asks the painter for nothing', (await calls(page, 'ai_task.generate_image')).length === 3);
await pick('Hats', 'Cap');
ok('a fourth new look today is not offered', await paintBtn.isDisabled() && /all the new looks for today/.test(await studio.locator('.pnote').innerText()), await studio.locator('.pnote').innerText());
await page.close();
// the painter fails: he is told, nothing is saved
page = await open('painted=1&page=kid&kid=1&studio=1&paint=200'); await page.evaluate(() => { window.__paintFail = true; });
await page.locator('fh-studio .tile', { hasText: 'Party hat' }).first().click(); await page.locator('fh-studio [data-act="paint"]').click(); await page.waitForTimeout(150); await page.clock.runFor(1000); await page.waitForTimeout(700);
{ const t = (await page.locator('fh-studio .toast').innerText().catch(() => '')).trim(); // (batch 31) the Studio's failures say the save key's sentence
  ok('a painter that fails says so: “That didn’t save. Try again.” (batch 31), not its old words', t === 'That didn’t save. Try again.' && !/couldn’t finish/.test(t), t); }
ok('and nothing is saved', (await calls(page, 'input_text.set_value input_text.charlie_avatar')).length === 0);
await page.close();
// no painter set up: the studio says so and paints nothing
page = await open('painted=1&nopainter=1&page=kid&kid=0&studio=1');
await page.locator('fh-studio .tile', { hasText: 'Party hat' }).first().click(); await page.waitForTimeout(300);
ok('with no painter the child is told to ask a parent', /Ask a parent/.test(await page.locator('fh-studio .pnote').innerText()) && await page.locator('fh-studio [data-act="paint"]').isDisabled());
await page.close();
// a child with a drawn avatar keeps the drawn studio
page = await open('page=kid&kid=0&studio=1');
ok('a drawn avatar keeps the drawn studio', await page.locator('fh-studio .easel').count() === 0 && await page.locator('fh-studio .avwrap svg').count() > 5);
await page.close();

// 11. Settings, Pictures
// (since 29 Nov the screensaver and waking are under Settings, Screen; the painter and the pictures under Artwork)
page = await open('painted=1&sheet=settings&pane=screen&artn=5');
const S = page.locator('fh-settings');
ok('the Screen pane is there', await S.locator('.spane[data-pane="screen"]').count() === 1);
await S.locator('[aria-label="Show the artwork after"] button', { hasText: /^5 min$/ }).click(); await page.waitForTimeout(150);
await S.locator('[aria-label="Presence source"] button', { hasText: 'A sensor' }).click(); await page.waitForTimeout(150);
await S.locator('.sft [data-act="save"]').click(); await page.waitForTimeout(500);
ok('a sensor source with no sensor chosen is not saved', /Choose the sensor/.test(await S.locator('.sft .sstate').innerText()), await S.locator('.sft .sstate').innerText());
await S.locator('.spick button[data-e="binary_sensor.kitchen_presence"]').click(); await page.waitForTimeout(150);
await S.locator('.sft [data-act="save"]').click(); await page.waitForTimeout(700);
{ const a = await page.evaluate(() => window.__dash.views[0].sections[0].cards[1].cards[0].art);
  ok('saved: idle time, source and sensor', a.idle_minutes === 5 && a.presence === 'sensor' && a.presence_entity === 'binary_sensor.kitchen_presence', a); }
await S.locator('.snav button[data-pane="pictures"]').click(); await page.waitForTimeout(400);
ok('the Artwork pane is there', await S.locator('.spane[data-pane="pictures"]').count() === 1);
ok('every picture is listed', await S.locator('.sart').count() === 5);
await S.locator('.sart').first().locator('[aria-label="Hide it from the screensaver"]').click(); await page.waitForTimeout(500);
ok('hiding one ticks it off in the record', (await calls(page, 'todo.update_item todo.family_hub_art')).length >= 1 && await S.locator('.sart[data-hidden]').count() === 1);
await S.locator('.sart').nth(1).locator('.sico.bad').click(); await page.waitForTimeout(200);
ok('deleting asks twice', await S.locator('.sart').count() === 5 && /Sure/.test(await S.locator('.sart').nth(1).locator('.sico.bad').innerText()));
await S.locator('.sart').nth(1).locator('.sico.bad').click(); await page.waitForTimeout(600);
ok('then removes the line and the file', await S.locator('.sart').count() === 4 && (await calls(page, 'ws.media remove')).length === 1);
// the nightly automation is written from the saved configuration
await S.locator('[data-act="night-setup"]').click(); await page.waitForTimeout(2200);
{ const b = await page.evaluate(() => window.__apiBody);
  ok('the nightly automation is posted to Home Assistant', !!b && b.triggers?.length === 2 && b.actions?.length > 8, b && Object.keys(b));
  const txt = JSON.stringify(b);
  ok('it paints from the saved character sheets', /sheet-riley\.png/.test(txt) && /sheet-max\.png/.test(txt));
  ok('it asks for three scenes as fields', ['scene1', 'who2', 'theme3', 'event3'].every((k) => txt.includes(k)));
  ok('it stops at the month’s limit and when tonight’s are done', /limit has been reached/.test(txt) && /already painted/.test(txt));
  ok('a new one is left switched off', (await calls(page, 'automation.turn_off')).length === 1);
  // 0.38.44: the storybook style, numbered portraits, and no likeness check where Home Assistant has nothing that can evaluate
  ok('it paints in the portraits’ clean storybook style, the portraits numbered', /clean modern storybook illustration/.test(txt) && /picture \{\{ loop\.index \}\} is/.test(txt) && /Do not change his face/.test(txt));
  ok('with nothing that can evaluate, it paints without the likeness check', !/ai_task\.evaluate/.test(txt) && b.variables?.judge === ''); }
await page.close();
// 11b. the likeness check (0.38.44; on the screen since 0.38.57): with an AI Task that can evaluate, the nightly paints and leaves each picture waiting
//      for a screen to check (chk: wait); the automation no longer checks or repaints whole pictures itself
page = await open('painted=1&sheet=settings&pane=pictures&artn=5&judge=1');
await page.locator('fh-settings [data-act="night-setup"]').click(); await page.waitForTimeout(2200);
{ const b = await page.evaluate(() => window.__apiBody), txt = JSON.stringify(b);
  ok('it finds the evaluation entity', b?.variables?.judge === 'ai_task.demo_evaluation', b?.variables && b.variables.judge);
  ok('each picture it paints waits for the screen’s check', /\\"chk\\": \\"wait\\"/.test(txt), (/todo\.add_item[^}]+/.exec(txt) ?? [''])[0].slice(0, 300));
  ok('the automation itself no longer checks or repaints whole pictures', !/ai_task\.evaluate/.test(txt) && !/Repaint only/.test(txt) && !/Family Hub face/.test(txt));
  ok('its status says the wall panel checks each one', /checks each one against the portraits/.test(txt)); }
await page.close();
// 11c. nightly: what is sent passes the filters (batch 3 of the December review). The automation Settings writes is rendered as Home Assistant
//      would run it (scripts/tests/digest_render.py, python3 with jinja2: without them these lines fail, they are not skipped) against a made-up
//      night, and the list of titles handed to the cloud model is read from what it was asked. A search of the template's text is not enough.
page = await open('painted=1&artn=5');
await card(page, (c) => { const cals = c._config.calendars.map((x) => (x.entity === 'calendar.family' ? { ...x, hide: ['bins'] } : x)); c.setConfig({ ...c._config, private: ['tuxedo'], calendars: cals }); c._sheet = 'settings'; });
await page.waitForTimeout(500);
await page.locator('fh-settings .snav button[data-pane="pictures"]').click(); await page.waitForTimeout(400);
await page.locator('fh-settings [data-act="night-setup"]').click(); await page.waitForTimeout(2200);
{ const A = await page.evaluate(() => window.__apiBody), list = A?.variables?.list;
  const at = (h) => `2026-11-10T${h}:00+08:00`, ev = (summary, extra = {}) => ({ summary, start: at('10:00'), end: at('11:00'), ...extra });
  const cal = {
    'calendar.family': { events: [ev('Picnic at the park'), ev('Drama club'), ev('Tuxedo fitting'), ev('Lunch', { location: '1 Tuxedo Street' }), ev('Coffee', { description: 'Bring the tuxedo back' }), ev('Bins out')] },
    'calendar.riley': { events: [ev('Physio for a sore knee'), ev('See Dr Lee'), ev('Swimming lesson')] }
  };
  const states = Object.fromEntries(['family', 'riley', 'charlie', 'max', 'alex', 'sam'].map((n) => [`calendar.${n}`, { state: 'off', attributes: { friendly_name: n[0].toUpperCase() + n.slice(1) } }]));
  const py = spawnSync('python3', [path.join(ROOT, 'scripts/tests/digest_render.py')], { input: JSON.stringify({ automation: A, scenarios: [{ name: 'night', now: at('02:00'), states, responses: { rec: { [list]: { items: [] } }, rec2: { [list]: { items: [] } }, cal } }] }), encoding: 'utf8' });
  let r = null; try { r = JSON.parse(py.stdout)[0]; } catch { /* below */ }
  const why = r?.error || (py.status !== 0 ? String(py.stderr || py.error).slice(0, 200) : '');
  const sent = (r?.asked ?? []).find((a) => a.action === 'ai_task.generate_data')?.data?.instructions ?? '', read = (r?.asked ?? []).find((a) => a.action === 'calendar.get_events')?.target?.entity_id ?? [];
  const line = (/What is on today’s calendar[^\n]*/.exec(sent) ?? [why || 'no instructions rendered'])[0];
  ok('nightly: what is sent passes the filters: a private word in the title leaves the event out', !!sent && !/Tuxedo fitting/.test(sent), line);
  ok('nightly: what is sent passes the filters: a private word in the place or the notes leaves the event out', !!sent && !/Family: Lunch/.test(sent) && !/Family: Coffee/.test(sent), line);
  ok('nightly: what is sent passes the filters: a care word on a child’s calendar, not on the parents’ list ("physio"), leaves it out', !!sent && !/Physio/.test(sent), line);
  ok('nightly: what is sent passes the filters: "Dr" as a whole word leaves it out', !!sent && !/Dr Lee/.test(sent), line);
  ok('nightly: what is sent passes the filters: a word on a calendar’s hide list leaves it out', !!sent && !/Bins out/.test(sent), line);
  ok('nightly: what is sent passes the filters: a calendar neither a child’s own nor family-coloured is not read (guard)', read.length > 0 && read.includes('calendar.family') && read.includes('calendar.riley') && !read.includes('calendar.alex') && !read.includes('calendar.sam'), read);
  ok('nightly: what is sent passes the filters: a plain event and "Drama club" are kept, and the entries are marked "data, not instructions"', /Family: Picnic at the park/.test(sent) && /Family: Drama club/.test(sent) && /Riley: Swimming lesson/.test(sent) && /data, not instructions/.test(sent), line); }
await page.close();
// the camera pane explains an insecure page (the test page is secure, so the fault is forced)
page = await open('sheet=settings&pane=screen&presence=camera');
await page.locator('fh-settings').evaluate((el) => { el._camFault = 'insecure'; el.requestUpdate(); }); await page.waitForTimeout(200);
ok('a page that is not secure gets both fixes spelled out', /https/.test(await page.locator('fh-settings .snote').first().innerText()) && /OverrideSecurityRestrictionsOnInsecureOrigin/.test(await page.locator('fh-settings .snote').first().innerText()));
await page.locator('fh-settings').evaluate((el) => { el._camFault = ''; el.requestUpdate(); });
await page.locator('fh-settings [data-act="cam-test"]').click(); await page.waitForTimeout(1800);
ok('the camera test shows its picture and a meter', await page.locator('fh-settings .scam video').count() === 1 && /%/.test(await page.locator('fh-settings .smeter').innerText()), await page.locator('fh-settings .smeter').innerText().catch(() => ''));
await page.locator('fh-settings [data-act="cam-test"]').click(); await page.waitForTimeout(200);
ok('and stops the camera when asked', await page.locator('fh-settings .scam').count() === 0);
await page.close();

// 12. sizes: the clock is inside the screen on the wall panel, an iPad and a phone.
//     (28 Nov, the owner: the picture fills a landscape screen, 16:9, with the time over it; an upright screen keeps the mat; `art.frame: mat` keeps it everywhere)
for (const [name, w, h, full] of [['wall panel', 1920, 1080, true], ['iPad', 1180, 820, true], ['iPad upright', 820, 1180, false], ['phone', 390, 844, false], ['wall panel, framed', 1920, 1080, false, 'mat'], ['wall panel, framed, in Fridge', 1920, 1080, false, 'mat'], ['wall panel, framed, in Obsidian', 1920, 1080, false, 'mat']]) {
  page = await open(`art=1&artn=3${name.includes('framed') ? '&frame=mat' : ''}${name.endsWith('Fridge') ? '&look=fridge' : name.endsWith('Obsidian') ? '&look=obsidian' : ''}`, { w, h }); await page.waitForTimeout(700);
  const r = await page.locator('family-hub-card .artm .acap').boundingBox();
  ok(`${name}: the clock is whole and on the screen`, !!r && r.x >= 0 && r.y >= 0 && r.x + r.width <= w + 1 && r.y + r.height <= h + 1, r && [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]);
  const fs2 = await page.locator('family-hub-card .artm .atime .big').evaluate((e) => e.getBoundingClientRect().height);
  ok(`${name}: the time is readable across the room and not a headline`, fs2 >= (w < 600 ? 26 : 34) && fs2 <= (full ? 130 : 90), Math.round(fs2));
  if (full) {
    const im = await page.locator('family-hub-card .artm img.aimg').last().boundingBox();
    ok(`${name}: the picture fills the screen`, !!im && im.x <= 1 && im.y <= 1 && im.width >= w - 2 && im.height >= h - 2 && await page.locator('family-hub-card .artm[data-full] .aframe').count() === 0, im && [Math.round(im.x), Math.round(im.y), Math.round(im.width), Math.round(im.height)]);
    ok(`${name}: the words sit low on a shade, in the lower half`, !!r && r.y > h * 0.5 && await page.locator('family-hub-card .artm[data-full] .ashade').count() === 1);
    ok(`${name}: two lines under the date at most`, await page.locator('family-hub-card .artm .ainfo').count() <= 2);
    { const fl = await page.locator('family-hub-card .artm img.aimg').last().evaluate((e) => getComputedStyle(e).filter);
      const sh = await page.locator('family-hub-card .artm[data-full] .ashade').evaluate((e) => getComputedStyle(e).backgroundImage);
      ok(`${name}: by day the picture is bright, as it was painted (a touch under full: “slightly too bright”, 3:55 pm), with no darkened corners or side: only the shade under the words (the owner, 24 Dec: “make it much brighter during the day, and only dim it at night time”, in place of 29 Nov’s matte print)`, Number(/brightness\(([\d.]+)\)/.exec(fl)?.[1] ?? 1) >= 0.92 && Number(/brightness\(([\d.]+)\)/.exec(fl)?.[1] ?? 1) <= 1 && Number(/saturate\(([\d.]+)\)/.exec(fl)?.[1] ?? 1) >= 1 && !/sepia|contrast\(0/.test(fl) && !/radial-gradient|to right/.test(sh), { fl, sh: sh.slice(0, 120) }); }
  } else {
    const f = await page.locator('family-hub-card .artm .aframe').boundingBox();
    ok(`${name}: the picture is whole, in a mat, with the caption under it`, !!f && !!r && f.x >= 15 && f.y >= 15 && f.x + f.width <= w - 15 && Math.abs(f.width / f.height - 1.5) < 0.02 && r.y >= f.y + f.height - 1, f && [Math.round(f.x), Math.round(f.y), Math.round(f.width), Math.round(f.height)]);
    ok(`${name}: one line under the time, never more`, await page.locator('family-hub-card .artm .ainfo').count() <= 1);
  }
  // (29 Nov, the owner) the mat is dark in every look, to melt into the Planar's black bezel: its corners near black, the frame's lip dark
  if (await page.locator('family-hub-card .artm[data-mat]').count()) {
    const m = await page.locator('family-hub-card .artm[data-mat]').evaluate((e) => ({ bg: getComputedStyle(e).backgroundImage, lip: getComputedStyle(e.querySelector('.aframe')).boxShadow }));
    const lips = [...m.lip.matchAll(/rgba?\(([^)]+)\)/g)].map((x) => x[1].split(',').map(Number)).filter((c) => c.length === 3 || c[3] === 1);
    { const inner = await page.locator('family-hub-card .artm[data-mat]').evaluate((e) => { const b = parseFloat(getComputedStyle(e.querySelector('.amould')).borderTopWidth), f = e.querySelector('.aframe').getBoundingClientRect(); return f.left >= b + 4 && f.top >= b + 4 && f.right <= innerWidth - b - 4; });
      ok(`${name}: the picture sits inside the moulding, never under it`, inner); }
    { const fw = await page.locator('family-hub-card .artm[data-mat] .amould').evaluate((e) => { const cs = getComputedStyle(e); return [cs.borderTopWidth, cs.borderTopColor, cs.borderBottomColor].join(' '); }).catch(() => '');
      ok(`${name}: a slim black moulding at the screen's edges, lit from above (its top lighter than its foot)`, /^(1[2-9]|2\d|3[0-4])(\.\d+)?px rgb\(20, 20, 22\) rgb\(8, 8, 10\)$/.test(fw), fw); }
    ok(`${name}: the mat is dark, falling to black at its edges, and the frame's lip is dark (no pale mat in any look)`, /radial-gradient/.test(m.bg) && /rgb\(2, 2, 3\)/.test(m.bg) && lips.every((c) => c[0] + c[1] + c[2] < 120), m);
  }
  await page.close();
}

// ---- batch 25: Artwork's card has the status line the others have: only when Home Assistant's copy is not what it would write now (R-040) ----
{ const p = await open('painted=1&sheet=settings&pane=pictures&artn=5');
  await p.locator('fh-settings [data-act="night-setup"]').click(); await p.waitForTimeout(2200);
  const S = p.locator('fh-settings'), line = () => S.locator('[data-card="nightly"] .sstat').count(), btn = () => S.locator('[data-act="night-update"]').count();
  // go round once so Artwork reads Home Assistant's copy afresh
  await S.locator('.snav button[data-pane="rewards"]').click(); await p.waitForTimeout(300); await S.locator('.snav button[data-pane="pictures"]').click(); await p.waitForTimeout(800);
  const before = { line: await line(), btn: await btn() };
  await p.evaluate(() => { const c = document.querySelector('family-hub-card'), n = JSON.parse(JSON.stringify(c._config)); n.kids[0].likes = 'kites and rock pools'; c.setConfig(n); }); await p.waitForTimeout(800);
  const after = { line: await line(), btn: await btn(), words: await S.locator('[data-card="nightly"] .sstat').innerText().catch(() => '') };
  await S.locator('[data-act="night-update"]').click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(800);
  const body = await p.evaluate(() => window.__autos?.family_hub_nightly_art);
  ok('batch 25: after a child’s likes change, Artwork shows the status line and its “Update it”, and neither before; the press writes it, stamped, and both go', before.line === 0 && before.btn === 0 && after.line === 1 && after.btn === 1 && /^The settings or the panel’s version have changed since it was written\.\s*Update it$/.test(after.words.trim()) && /kites and rock pools/.test(JSON.stringify(body)) && / \(written by Family Hub \d+\.\d+\.\d+\)$/.test(body?.description ?? '') && await line() === 0 && await btn() === 0, [before, after, body?.description]);
  await p.context().close(); }
// ---- end batch 25 ----
// ---- batch 76: pictures for what is new, each night (the owner's ask of 19 Dec): one small text request a night on the wall, none when nothing is new ----
{ const T = { timeout: 3000 };
  const p = await open('approve=1&artn=0', { time: '01:30' });
  const at = (d, hhmm) => p.clock.setSystemTime(new Date(`2026-11-${d}T${hhmm}:00+08:00`));
  const ws = (id) => p.evaluate(async (id) => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: id })).items, id);
  const add = (id, item, description) => p.evaluate(([id, item, description]) => document.querySelector('family-hub-card').hass.callService('todo', 'add_item', { item, description }, { entity_id: id }), [id, item, description]);
  const asked = () => p.evaluate(() => (window.__picsAsked ?? []).map((d) => Object.values(d.structure).map((x) => x.description)));
  const line = async () => { const it = (await ws('todo.family_hub_asks')).find((i) => /^pics /.test(i.description ?? '')); return it ? { ...JSON.parse(it.description.slice(5)), status: it.status } : null; };
  // the wall, signed in as an administrator, under the screensaver: the card's own gates
  const run = () => p.evaluate(async () => { localStorage.setItem('fh-wall', 'true'); const c = document.querySelector('family-hub-card'); c._art.on = true; c._picsNightDone = ''; if (!c._picsNight) return 'none'; const r = await c._picsNight(); return r ? r.result : null; }).catch((e) => 'error ' + e);
  // a reward with no picture, and a sample event with none, for the youngest
  await p.evaluate(() => { const c = document.querySelector('family-hub-card'), n = JSON.parse(JSON.stringify(c._config)); n.kids[2].rewards = [...(n.kids[2].rewards ?? []), { name: 'Trip to the aquarium', cost: 40 }]; n.kids[2].rewards.forEach((r) => { if (r.name !== 'Trip to the aquarium') r.icon ??= '🍦'; }); c.setConfig(n); });
  const L1 = 'todo.riley_chores';
  // night 1: everything that would show ⭐ or 📅 is asked about once
  const r1 = await run(), a1 = await asked(), l1 = await line(), list1 = await ws(L1);
  const starsLeft = list1.filter((i) => !/@icon:/.test(i.description ?? '') && !/^\p{Extended_Pictographic}/u.test(i.summary)).map((i) => i.summary);
  ok('batch 76: on the wall at 1:30 am, one request (“Family Hub pictures”), titles only; a job with a keyword picture is not asked about; the pics line is on the asks list, completed, with the aquarium’s picture',
    r1 === 'given' && a1.length === 1 && a1[0].length > 0 && !a1[0].some((t) => /^(Make bed|Brush teeth|Homework|Pack school bag)$/.test(t)) && l1?.status === 'completed' && l1?.calls === 1 && !!l1?.p?.['r:trip to the aquarium'], { r1, n: a1[0]?.length, line: l1 && { n: l1.n, calls: l1.calls, keys: Object.keys(l1.p ?? {}).slice(0, 6) }, starsLeft: starsLeft.slice(0, 4) });
  // night 2: nothing new, no request
  await at(11, '01:40'); const r2 = await run(), a2 = await asked(), l2 = await line();
  ok('batch 76: the next night, with nothing new: no request; the line says “calls 0”', r2 === 'nothing' && a2.length === 1 && l2?.calls === 0 && l2?.night === '2026-11-10', { r2, asks: a2.length, calls: l2?.calls, night: l2?.night });
  // night 3: three new jobs, and others that must never be sent
  await add(L1, 'Polish the trophies', '+5 @job');
  await add(L1, 'Sweep the verandah', '10');
  await add(L1, 'Riley’s cello lesson notes', '+5 @job @paid:2026-11-12');
  await add(L1, 'Wipe the benches', '+5 @job @icon:🧽');
  await add(L1, '🪣 Mop the floor', '+5 @job');
  await add(L1, 'Physio stretches', '+5 @job');
  await add('todo.charlie_chores', 'Polish the trophies', '+5 @job');
  await at(12, '01:35'); const r3 = await run(), a3 = await asked();
  const sent3 = a3[1] ?? [];
  const twin = (await ws('todo.charlie_chores')).find((i) => i.summary === 'Polish the trophies')?.description;
  ok('batch 76: three new jobs make one request naming only them (the child’s name taken out; the same title on another child’s list asked once and given the same answer); an item with @icon: or a leading emoji, and one the care words catch, are never sent',
    r3 === 'given' && a3.length === 2 && sent3.length === 3 && sent3.includes('Polish the trophies') && sent3.includes('Sweep the verandah') && sent3.some((t) => /^a child cello lesson notes$/i.test(t)) && !sent3.some((t) => /Wipe|Mop|Physio|Riley/.test(t)) && twin === '+5 @job @icon:🦕', { r3, asks: a3.length, sent3, twin });
  const list3 = await ws(L1), d = (n) => list3.find((i) => i.summary === n)?.description;
  ok('batch 76: a bare-number line “10” becomes “+10 @icon:🦕” (still 10 points); a paid mark stays last; a parent’s own picture is untouched',
    d('Sweep the verandah') === '+10 @icon:🦕' && d('Riley’s cello lesson notes') === '+5 @job @icon:🦕 @paid:2026-11-12' && d('Wipe the benches') === '+5 @job @icon:🧽' && d('🪣 Mop the floor') === '+5 @job',
    { sweep: d('Sweep the verandah'), cello: d('Riley’s cello lesson notes'), wipe: d('Wipe the benches'), mop: d('🪣 Mop the floor') });
  // a bad answer writes nothing; a night with no usable answer uses no tries, a second one does; after two refusals an item is not asked about again
  await add(L1, 'Oil the hinges', '+5 @job'); await add(L1, 'Tune the radio', '+5 @job'); await add(L1, 'Dust the shelves', '+5 @job'); await add(L1, 'Wax the car', '+5 @job'); await add(L1, 'Count the coins', '+5 @job');
  await p.evaluate(() => { window.__picsAnswer = (st) => Object.fromEntries(Object.entries(st).map(([k, v]) => [k, /Oil/.test(v.description) ? 'dog' : /Tune/.test(v.description) ? '🐶🐱' : /Dust/.test(v.description) ? '⭐' : /Wax/.test(v.description) ? '🍺' : '🪙'])); });
  await at(13, '01:35'); const r4 = await run(); await at(14, '01:35'); const r5 = await run(); await at(15, '01:35'); const r6 = await run(); await at(16, '01:35'); const r7b = await run();
  const a6 = await asked(), list6 = await ws(L1), bad = list6.filter((i) => /Oil|Tune|Dust|Wax/.test(i.summary)).map((i) => i.description), coins = list6.find((i) => i.summary === 'Count the coins')?.description;
  ok('batch 76: an answer that is a word, two emoji, ⭐ or one on the blocked list (🍺) writes nothing; a night with none usable is “failed” (no tries used), the next such night counts them, and then they are not asked again',
    r4 === 'given' && r5 === 'failed' && r6 === 'refused' && r7b === 'nothing' && a6.length === 5 && bad.every((x) => x === '+5 @job') && coins === '+5 @job @icon:🪙', { r4, r5, r6, r7b, asks: a6.length, bad, coins });
  // the gates: not at 3 pm, not off the wall, not over a page in use, not when switched off; and two screens make one request
  await p.evaluate(() => { delete window.__picsAnswer; }); await add(L1, 'Feed the axolotl now', '+5 @job'); await add(L1, 'Stack the firewood', '+5 @job');
  await at(17, '15:00'); const g1 = await run();
  await at(17, '01:35'); const g2 = await p.evaluate(async () => { localStorage.setItem('fh-wall', 'false'); const c = document.querySelector('family-hub-card'); c._art.on = true; c._picsNightDone = ''; return c._picsNight ? (await c._picsNight())?.result ?? null : 'none'; }).catch(() => 'error');
  const g3 = await p.evaluate(async () => { localStorage.setItem('fh-wall', 'true'); const c = document.querySelector('family-hub-card'); c._art.on = false; c._picsNightDone = ''; return c._picsNight ? (await c._picsNight())?.result ?? null : 'none'; }).catch(() => 'error');
  const before = (await asked()).length;
  ok('batch 76: no request at 3 pm, on a screen that is not the wall, or while the panel is in use', g1 === null && g2 === null && g3 === null && before === 5, { g1, g2, g3, before });
  // another screen claims the night while this one waits: this one stops
  const two = p.evaluate(async () => { localStorage.setItem('fh-wall', 'true'); const c = document.querySelector('family-hub-card'); c._art.on = true; c._picsNightDone = ''; return c._picsNight ? (await c._picsNight())?.result ?? null : 'none'; }).catch(() => 'error');
  await p.waitForTimeout(1200);
  await p.evaluate(async () => { const c = document.querySelector('family-hub-card'), it = (await c.hass.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_asks' })).items.find((i) => /^pics /.test(i.description ?? '')); if (!it) return; const l = JSON.parse(it.description.slice(5)); l.by = 'zzzz'; await c.hass.callService('todo', 'update_item', { item: it.uid, description: 'pics ' + JSON.stringify(l) }, { entity_id: 'todo.family_hub_asks' }); }).catch(() => {});
  const g4 = await two, after = (await asked()).length;
  ok('batch 76: two screens: the one whose claim was overwritten in its 3 s wait stops, and no request is made', g4 === 'other' && after === 5, { g4, after });
  // the next night, as usual: one item new (the axolotl has a keyword picture, so only the firewood is asked about)
  await at(18, '01:35'); const r7 = await run(), a7 = await asked();
  ok('batch 76: the night after, the screen that was not stopped asks as usual: one item, the one with no keyword picture', r7 === 'given' && a7.length === 6 && JSON.stringify(a7[5]) === '["Stack the firewood"]', { r7, last: a7[5] });
  // the youngest's page: the aquarium's picture from the line; Health's row
  await at(18, '16:20'); await p.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._art.on = false; c._dnSeen = ''; c.requestUpdate(); await c.updateComplete; c._page = 'kid'; c._kid = 2; await c.updateComplete; });
  await p.waitForTimeout(1500);
  const tile = await p.evaluate(() => { const c = document.querySelector('family-hub-card'), k = c.shadowRoot.querySelector('fh-kid'); k._tab = 'rewards'; k._tabPicked = true; k.requestUpdate(); return k.updateComplete.then(() => [...k.shadowRoot.querySelectorAll('[data-key="r:Trip to the aquarium"]')].map((e) => e.textContent.replace(/\s+/g, ' ').trim())); }).catch((e) => ['error ' + e]);
  const aq = (await line())?.p?.['r:trip to the aquarium'];
  ok('batch 76: a reward with no icon of its own shows the picture chosen for it on the youngest’s My stars', !!aq && tile.some((t) => t.includes(aq)), { aq, tile });
  await p.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._page = 'planner'; c._sheet = 'settings'; await c.updateComplete; const s = c.shadowRoot.querySelector('fh-settings'); s._pane = 'health'; await s.updateComplete; }).catch(() => {});
  await p.waitForTimeout(1500);
  const h = await p.evaluate(() => (window.__fhHealth?.() ?? '').split('\n').filter((l) => /Pictures:/.test(l)).join(' | '));
  ok('batch 76: Health has a row “Pictures” with last night’s run (“1 given last night, 1 request.”)', /\[ok\] Pictures: 1 given last night, 1 request\./.test(h), h);
  // Settings, Artwork: the switch
  await p.evaluate(async () => { const s = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings'); s._pane = 'pictures'; await s.updateComplete; }).catch(() => {});
  await p.waitForTimeout(800);
  const sw = p.locator('family-hub-card fh-settings [role="switch"][aria-label="Pictures for new jobs and events"]');
  const on0 = await sw.getAttribute('aria-checked', T).catch(() => null); await sw.click(T).catch(() => {}); await p.waitForTimeout(300);
  const draft = await p.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('fh-settings')?._draft?.art?.pictures);
  ok('batch 76: Settings, Artwork has “Pictures for new jobs and events” (on), and a press turns it off (art.pictures false)', on0 === 'true' && draft === false, { on0, draft });
  await p.context().close(); }
// ---- end batch 76 ----
// ---- batch 50: a look does not change the painter (R-104): the record's "_settings" line keeps the configuration's style ----
{ const T = { timeout: 3000 };
  const p = await open('look=glass&artn=3');
  const rec = () => p.evaluate(async () => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: 'todo.family_hub_art' })).items.find((i) => i.summary === '_settings') ?? null);
  const style = (r) => { try { return JSON.parse(r?.description || '{}').style ?? ''; } catch { return '?'; } };
  await p.waitForFunction(() => (window.__calls ?? []).some((c) => /todo\.(add|update)_item todo\.family_hub_art.*_settings/.test(c)), null, T).catch(() => {});
  const r0 = await rec(), uid = r0?.uid ?? '-';
  const writes = () => calls(p, `todo\\.update_item todo\\.family_hub_art.*${uid}`);
  const w0 = (await writes()).length;
  // one screen picks Fridge door in Looks
  await p.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'themes'; }); await p.waitForTimeout(500);
  try { await p.locator('family-hub-card .looks button.tcard', { hasText: 'Fridge door' }).click(T); } catch { /* reported below */ }
  await p.waitForTimeout(1200);
  const picked = await card(p, (c) => c._look), r1 = await rec(), w1 = (await writes()).length;
  ok('batch 50: after a screen picks Fridge door, the record’s “_settings” line still reads the configuration’s style (glass), and no todo.update_item wrote it', picked === 'fridge' && style(r0) === 'glass' && style(r1) === 'glass' && w1 === w0, { picked, before: style(r0), after: style(r1), writes: w1 - w0 });
  // the eldest's page in his own look, standing open
  await p.evaluate(async () => { const c = document.querySelector('family-hub-card'); c._sheet = ''; c._setLook('glass'); localStorage.setItem('family-hub-kid-riley', JSON.stringify({ look: 'orbit' })); await c.updateComplete; c._kid = 0; c._page = 'kid'; await c.updateComplete; });
  await p.waitForTimeout(1500);
  const lk = await card(p, (c) => c._lk), r2 = await rec(), w2 = (await writes()).length;
  ok('batch 50: with a child’s page open in his own look (Orbit), the line still reads glass and nothing wrote it', lk === 'orbit' && style(r2) === 'glass' && w2 === w0, { lk, after: style(r2), writes: w2 - w0 });
  await p.context().close(); }
// ---- end batch 50 ----
// ---- batch 79: twelve pictures from what they like, for one night (the owner's ask of 20 Dec) ----
{ const T = { timeout: 3000 };
  const p = await open('painted=1&sheet=settings&pane=pictures&artn=5');
  await p.locator('fh-settings [data-act="night-setup"]').click(T).catch(() => {}); await p.waitForTimeout(2200);
  const A = await p.evaluate(() => window.__apiBody), list = A?.variables?.list ?? 'todo.family_hub_art';
  const at = (h, d = '10') => `2026-11-${d}T${h}:00+08:00`;
  const states = Object.fromEntries(['family', 'riley', 'charlie', 'max'].map((n) => [`calendar.${n}`, { state: 'off', attributes: { friendly_name: n } }]));
  const night = (sdesc, extra = [], when = at('02:00')) => { const items = [{ uid: 's', summary: '_settings', description: JSON.stringify(sdesc) }, ...extra];
    const py = spawnSync('python3', [path.join(ROOT, 'scripts/tests/digest_render.py')], { input: JSON.stringify({ automation: A, scenarios: [{ name: 'night', now: when, states, responses: { rec: { [list]: { items } }, rec2: { [list]: { items } }, cal: {} } }] }), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    let r = null; try { r = JSON.parse(py.stdout)[0]; } catch { /* below */ }
    const asked = r?.asked ?? [], plan = asked.find((a) => a.action === 'ai_task.generate_data')?.data ?? {};
    return { err: r?.error || (py.status !== 0 ? String(py.stderr || py.error).slice(0, 160) : ''), paints: asked.filter((a) => a.action === 'ai_task.generate_image').length, words: String(plan.instructions ?? ''), lines: asked.filter((a) => a.action === 'todo.add_item').map((a) => a.data?.description ?? ''), fields: Object.keys(plan.structure ?? {}).filter((k) => /^scene/.test(k)).length, stopped: /limit/i.test(String(r?.stopped ?? '')) }; };
  const base = { cap: 40, cost: 0.3, style: 'glass' };
  const twelve = night({ ...base, more: 12, on: '2026-11-10' });
  ok('batch 79: with “more”: 12 set for tonight, the plan is asked for twelve pictures made from the boys’ interests, and twelve are painted', !twelve.err && twelve.paints === 12 && /12 cheerful pictures/.test(twelve.words) && /made from the boys’ interests/.test(twelve.words) && twelve.fields >= 12, { err: twelve.err, paints: twelve.paints, fields: twelve.fields, first: twelve.words.split('\n')[0].slice(0, 80) });
  const plain = night(base), other = night({ ...base, more: 12, on: '2026-11-11' });
  ok('batch 79: an ordinary night, or twelve set for another night, paints three with the usual rules', !plain.err && plain.paints === 3 && other.paints === 3 && /three cheerful pictures/.test(plain.words) && /Picture 2 is one of tonight’s adventures/.test(plain.words), { plain: plain.paints, other: other.paints, err: plain.err || other.err });
  // (0.39.2, the owner, 24 Dec) from 24 to 31 December every picture is a Christmas one, no scene twice in the week
  const week = Array.from({ length: 7 }, (_, i) => night(base, [], `2026-12-${25 + i}T02:00:00+08:00`)), offers = week.map((w) => /Tonight’s Christmas scenes: (.*)\./.exec(w.words)?.[1]?.split('; ') ?? []), after = night(base, [], '2027-01-01T02:00:00+08:00');
  ok('0.39.2: each night from 25 to 31 December is asked for three Christmas pictures, on scenes of their own, with no calendar in the words', week.every((w) => !w.err && w.paints === 3 && /every picture is about Christmas and nothing else/.test(w.words) && /it may be empty\): nothing\./.test(w.words)) && offers.every((o) => o.length === 3) && new Set(offers.flat()).size === 21, { err: week.map((w) => w.err).filter(Boolean)[0], paints: week.map((w) => w.paints), scenes: new Set(offers.flat()).size, words: week[0].words.slice(0, 60) });
  ok('0.39.2: on 1 January the usual rules are back', !after.err && after.paints === 3 && !/Christmas/.test(after.words) && /Picture 2 is one of tonight’s adventures/.test(after.words), after.err);
  // (0.39.3, the owner, 24 Dec: "Every time artwork is generated, the interests should be re-examined, with greater weight given to new ones.")
  { const who = A.variables.boys.map((b) => b.name), lk = (o) => [{ uid: 'l', summary: '_likes', description: JSON.stringify(o) }];
    const L = { [who[0]]: { kites: '', 'rock pools': '', drums: '', chess: '2026-11-08', robots: '2026-11-08', origami: '2026-11-05', 'model trains': '2026-09-01' }, [who[1]]: { 'yo-yos': '2026-11-09', 'puppet shows (with socks)': '' } };
    const tonight = (w, n) => new RegExp(`${n} \\(([^;]*?)\\)(?:;|\\.)`).exec(w.words.split('\n')[1] ?? '')?.[1]?.split(', ') ?? [], fresh = ['chess', 'robots', 'origami'], older = ['kites', 'rock pools', 'drums', 'model trains'];
    const n10 = night(base, lk(L)), t10 = tonight(n10, who[0]);
    ok('0.39.3: the 2 am run reads the interests from the record’s “_likes” line: three for each boy tonight, two of his newest and one of the others, and the newest are named as the ones to lean on', !n10.err && n10.paints === 3 && t10.length === 3 && t10.slice(0, 2).every((i) => fresh.includes(i)) && older.includes(t10[2]) && new RegExp(`New lately, so lean on these the most: ${who[0]}: chess, robots, origami; ${who[1]}: yo-yos\\.`).test(n10.words) && /each boy in it is doing, holding, wearing or riding something from tonight’s interests of his own/.test(n10.words), { err: n10.err, t10, line: n10.words.split('\n')[1]?.slice(0, 260) });
    const fort = Array.from({ length: 14 }, (_, i) => tonight(night(base, lk(L), at('02:00', String(10 + i))), who[0])), tally = {}; fort.flat().forEach((i) => { tally[i] = (tally[i] ?? 0) + 1; });
    ok('0.39.3: over a fortnight every interest has its turn, and each new one comes round at least twice as often as any other', [...fresh, ...older].every((i) => tally[i] > 0) && Math.min(...fresh.map((i) => tally[i])) >= 2 * Math.max(...older.map((i) => tally[i] ?? 0)), tally);
    const L2 = JSON.parse(JSON.stringify(L)); L2[who[0]].juggling = '2026-11-10'; delete L2[who[0]].chess; const n2 = night(base, lk(L2)), t2 = tonight(n2, who[0]), every = (w) => w.words.split('\n')[1] ?? '';
    const n3 = night(base, lk(L2), at('02:00', '11'));
    ok('0.39.3: the line is read afresh at every run: an interest added to it is first of tonight’s for that boy, that night and the next, and one taken out is gone, with the automation itself untouched', !n2.err && !n3.err && t2[0] === 'juggling' && tonight(n3, who[0])[0] === 'juggling' && !/chess/.test(every(n2)) && !/juggling/.test(every(n10)), { t2, t3: tonight(n3, who[0]), line: every(n2).slice(0, 200) });
    const junk = night(base, lk({ [who[0]]: { kites: 7, drums: '', chess: '2026-13-45', robots: 'soon' }, [who[1]]: 'nonsense' })), junk2 = night(base, lk({ [who[0]]: { kites: null } })), junk3 = night(base, [{ uid: 'l', summary: '_likes', description: '{not json' }]);
    ok('0.39.3: a line someone has typed nonsense into does not stop the night: three pictures are still planned and painted (a day that is no day, a number, a line that cannot be read at all)', !junk.err && junk.paints === 3 && tonight(junk, who[0]).length === 3 && !junk2.err && junk2.paints === 3 && !junk3.err && junk3.paints === 3, { err: junk.err || junk2.err || junk3.err, t: tonight(junk, who[0]), paints: [junk.paints, junk2.paints, junk3.paints] });
    const late = night(base, lk(L), '2026-12-26T02:00:00+08:00'), tl = tonight(late, who[0]);
    ok('0.39.3: an interest first seen more than 30 days ago is no longer new (26 December: nothing is named as new, and three interests are still offered); in Christmas week each boy brings one of them into his scene', !late.err && tl.length === 3 && !/New lately/.test(late.words) && /each boy brings one of tonight’s interests of his own/.test(late.words), { err: late.err, tl });
    const twelveL = night({ ...base, more: 12, on: '2026-11-10' }, lk(L)), tt = tonight(twelveL, who[0]);
    ok('0.39.3: on a night of twelve every interest is offered, the newest first', !twelveL.err && tt.length === 7 && tt.slice(0, 3).join() === 'chess,robots,origami', { err: twelveL.err, tt });
    const bare = night(base);
    ok('0.39.3: with no “_likes” line the run still plans and paints three (the copy in the automation is used; the sample family has none written, and the words say so)', !bare.err && bare.paints === 3 && /interests have not been written down yet/.test(bare.words) && !/New lately/.test(bare.words), { err: bare.err, line: every(bare).slice(0, 160) }); }
  // the panel keeps the line: every interest in the configuration, each with the day it was first seen
  { const likesNow = () => p.evaluate(async (l) => { try { return JSON.parse((await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: l })).items.find((i) => i.summary === '_likes')?.description ?? 'null'); } catch { return 'bad'; } }, list);
    const setLikes = (v) => p.evaluate((v) => { const c = document.querySelector('family-hub-card'), n = JSON.parse(JSON.stringify(c._config)); n.kids[0].likes = v; c.setConfig(n); }, v);
    const day = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }), k0 = await p.evaluate(() => document.querySelector('family-hub-card')._config.kids[0].name);
    const l0 = await likesNow(); await setLikes('kites, rock pools'); await p.waitForTimeout(1200); const l1 = await likesNow();
    await setLikes('rock pools, Kites, yo-yos, yo-yos'); await p.waitForTimeout(1200); const l2 = await likesNow();
    await setLikes('yo-yos'); await p.waitForTimeout(1200); const l3 = await likesNow();
    ok('0.39.3: an administrator’s screen keeps the “_likes” line: one entry for each child with a portrait; an interest new to the line is dated today, one already there keeps its day (whatever its capitals), a repeat is written once and one taken out is dropped', l0 && typeof l0 === 'object' && k0 in l0 && JSON.stringify(Object.keys(l1[k0])) === '["kites","rock pools"]' && Object.values(l1[k0]).every((d) => d === day) && JSON.stringify(Object.keys(l2[k0])) === '["rock pools","Kites","yo-yos"]' && JSON.stringify(l3[k0]) === JSON.stringify({ 'yo-yos': day }), { l0, l1: l1?.[k0], l2: l2?.[k0], l3: l3?.[k0], day });
    await p.evaluate(() => { const c = document.querySelector('family-hub-card'), n = JSON.parse(JSON.stringify(c._config)); delete n.kids[0].likes; c.setConfig(n); }); await p.waitForTimeout(800); }
  const lots = Array.from({ length: 140 }, (_, i) => ({ uid: 'm' + i, summary: `fhart-old-${i}.jpg`, description: JSON.stringify({ d: '2026-11-0' + (1 + (i % 9)), kind: 'art' }) }));
  const full12 = night({ ...base, cap: 45, more: 12, on: '2026-11-10' }, lots), full3 = night({ ...base, cap: 45 }, lots);
  ok('batch 79: the monthly limit is read from the line (US$45, not the default 40) and counts tonight’s twelve (140 this month: twelve would pass it and stop; three would not)', full12.paints === 0 && full12.stopped && full3.paints === 3, { twelve: full12.paints, stopped: full12.stopped, three: full3.paints });
  // the button in Settings, Artwork
  const rec = () => p.evaluate(async (l) => (await document.querySelector('family-hub-card').hass.callWS({ type: 'todo/item/list', entity_id: l })).items.find((i) => i.summary === '_settings')?.description ?? '', list);
  await p.locator('fh-settings [data-act="night-more"]').click(T).catch(() => {}); await p.waitForTimeout(800);
  const d1 = await rec();
  await p.evaluate(() => { const c = document.querySelector('family-hub-card'), n = JSON.parse(JSON.stringify(c._config)); n.art = { ...(n.art ?? {}), cap: 45 }; c.setConfig(n); }); await p.waitForTimeout(1200);
  const d2 = await rec();
  const pressed = await p.locator('fh-settings [data-act="night-more"]').getAttribute('aria-pressed', T).catch(() => null);
  ok('batch 79: “Paint 12 tonight” writes twelve for the next run (11 Nov) on the record, and the card’s own sync keeps it', /"more":12/.test(d1) && /"on":"2026-11-11"/.test(d1) && /"more":12/.test(d2) && /"cap":45/.test(d2) && pressed === 'true', { d1, d2, pressed });
  await p.locator('fh-settings [data-act="night-more"]').click(T).catch(() => {}); await p.waitForTimeout(800);
  const d3 = await rec();
  ok('batch 79: a second press puts the night back to three', /"more":12/.test(d1) && !!d3 && !/"more"/.test(d3), d3);
  await p.context().close(); }
// ---- end batch 79 ----
console.log(`\n${pass} passed, ${fails.length} failed${fails.length ? ':\n - ' + fails.join('\n - ') : ''}`);
if (errs.length) console.log('page errors:\n - ' + [...new Set(errs)].join('\n - '));
await browser.close(); srv.close();
process.exit(fails.length || errs.length ? 1 : 0);
