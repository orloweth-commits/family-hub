// (0.38.56) Family holidays: a trip of more than a day made a family holiday counts its sleeps (the planner's card, the header's chip, the
// screensaver, a child's page), dresses its days on the calendar in its theme, and has a countdown sheet; it is kept on the notes list, off the board.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4841] [PLAYWRIGHT_BROWSERS_PATH=<with WebKit>] node scripts/tests/holiday.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4841);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, { time = '16:20', day = '10', w = 1920, h = 1080 } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU' }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date(`2026-11-${day}T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const R = (page, f) => page.evaluate(`(${f})(document.querySelector('family-hub-card').shadowRoot)`);
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re);
const shut = (page) => page.context().close();

// 1. the planner (Tuesday 10 Nov; the trip is Saturday 14 to Sunday 22): the card counts 4 sleeps; Saturday and Sunday wear the reef, the trip in their strips, not as cards
for (const look of ['glass', 'fridge', 'orbit', 'sports', 'obsidian']) {
  const page = await open(`look=${look}&page=planner&trip=1`);
  const r = await R(page, (r) => { const card = r.querySelector('.holcard'); const cols = [...r.querySelectorAll('.week .col')];
    return { num: card?.querySelector('.holnum')?.textContent.trim(), words: card?.textContent.replace(/\s+/g, ' ').trim(), holi: cols.map((c) => c.classList.contains('holi')), strips: cols.map((c) => c.querySelector('.holstrip')?.textContent.replace(/\s+/g, ' ').trim() ?? ''),
      tripCards: [...r.querySelectorAll('.week .ev')].filter((e) => /Exmouth/.test(e.textContent)).length, scenes: r.querySelectorAll('.col.holi .holfloor svg.hs').length }; });
  ok(`0.38.56 ${look}: the planner's card says 4 sleeps to Exmouth trip`, r.num === '4' && /Exmouth trip/.test(r.words), r);
  ok(`0.38.56 ${look}: Saturday and Sunday are holiday days, the rest of the week is not`, r.holi.join() === 'false,false,false,false,false,true,true', r.holi);
  ok(`0.38.56 ${look}: Saturday's strip names the trip and the sleeps, Sunday's is day 2; the trip is not a card on each day`, /Exmouth trip/.test(r.strips[5]) && /4 sleeps/.test(r.strips[5]) && /Day 2/.test(r.strips[6]) && r.tripCards === 0 && r.scenes === 2, r);
  await shut(page); }

// 2. the month: the nine days washed in the theme, its emoji in each
{ const page = await open('look=glass&page=planner&view=month&trip=1');
  const n = await R(page, (r) => [...r.querySelectorAll('.month .cell.holi')].map((c) => c.querySelector('.mtop span')?.textContent.trim()));
  ok('0.38.56: the month marks the nine days 14 to 22 November', n.join(',') === '14,15,16,17,18,19,20,21,22', n);
  await shut(page); }

// 3. the countdown sheet: from the card, the sleeps in big numbers, a moon for each, the dates; the scene moves
{ const page = await open('look=glass&page=planner&trip=1');
  await page.locator('family-hub-card .holcard').click(); await page.waitForTimeout(700);
  const r = await R(page, (r) => { const s = r.querySelector('.holsheet'); return s && { num: s.querySelector('.holnum')?.textContent.trim(), moons: s.querySelectorAll('.holmoons .hm').length, dates: s.querySelector('.holdates')?.textContent.trim(), swim: [...s.querySelectorAll('.hs-swim')].filter((e) => e.getAnimations().length).length, modal: s.getAttribute('aria-modal') }; });
  ok('0.38.56: the countdown sheet shows 4 sleeps, four moons and the dates', r && r.num === '4' && r.moons === 4 && /14 Nov.*22 Nov.*9 days/.test(r.dates) && r.modal === 'true', r);
  ok('0.38.56: and its fish are swimming', r && r.swim >= 4, r && r.swim);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await shut(page); }

// 4. the header chip on the other pages, and on a child's page; not on the planner, which has its card
{ const page = await open('look=glass&page=groceries&trip=1');
  const chip = await R(page, (r) => r.querySelector('.capsule .holcap')?.textContent.replace(/\s+/g, ' ').trim());
  ok('0.38.56: Groceries: the header says 4 sleeps to Exmouth trip', /4 sleeps to Exmouth trip/.test(chip ?? ''), chip);
  await R(page, (r) => { r.host._page = 'kid'; r.host._kid = 0; });
  await page.waitForTimeout(500);
  ok('0.38.56: a child\'s page has the chip too', await R(page, (r) => !!r.querySelector('.capsule .holcap')));
  await R(page, (r) => { r.host._page = 'planner'; }); await page.waitForTimeout(400);
  ok('0.38.56: the planner shows its card instead of the chip', await R(page, (r) => !r.querySelector('.capsule .holcap') && !!r.querySelector('.holcard')));
  await shut(page); }

// 5. during the trip (Wednesday 18 November): day 5 of 9, and 4 sleeps left
{ const page = await open('look=glass&page=planner&trip=1');
  await page.clock.setSystemTime(new Date('2026-11-18T16:20:00+08:00')); await page.clock.runFor(2500); await page.waitForTimeout(400);
  const r = await R(page, (r) => ({ num: r.querySelector('.holcard .holnum')?.textContent.trim(), tag: r.querySelector('.holcard .holtag')?.textContent.trim() }));
  ok('0.38.56: on the trip the card says day 5 of 9', r.num === '5' && /day of 9/.test(r.tag), r);
  await shut(page); }

// 6. making one: a trip's sheet offers it, guesses the reef for Exmouth, and keeps it on the notes list as a ticked item (off the board and its count)
{ const page = await open('look=glass&page=planner&trip=plain');
  ok('0.38.56: an ordinary trip has no holiday card', await R(page, (r) => !r.querySelector('.holcard')));
  await page.locator('family-hub-card .week .ev', { hasText: 'Exmouth' }).first().click(); await page.waitForTimeout(500);
  await page.locator('family-hub-card [data-act="hol-make"]').click(); await page.waitForTimeout(300);
  const picked = await R(page, (r) => r.querySelector('.holtheme[aria-checked="true"]')?.textContent.trim());
  ok('0.38.56: Exmouth is guessed to be a coral reef', /Coral reef/.test(picked ?? ''), picked);
  await page.locator('family-hub-card [data-act="hol-save"]').click(); await page.waitForTimeout(900);
  const c = await calls(page, 'todo\\.(add|update)_item');
  ok('0.38.56: it is added to the notes list and ticked', c.some((x) => /add_item/.test(x) && /family holiday/.test(x)) && c.some((x) => /update_item/.test(x) && /completed/.test(x)), c);
  const r = await R(page, (r) => ({ row: r.querySelector('.holrow.is')?.textContent.replace(/\s+/g, ' ').trim(), card: r.querySelector('.holcard .holnum')?.textContent.trim() }));
  ok('0.38.56: the sheet now says it is a family holiday, and the planner has its card', /family holiday/i.test(r.row ?? '') && r.card === '4', r);
  await R(page, (r) => { r.host._sheet = ''; r.host._page = 'notes'; }); await page.waitForTimeout(700);
  const board = await R(page, (r) => { const n = r.querySelector('fh-notes').shadowRoot; return [...n.querySelectorAll('.note')].map((x) => x.textContent).join('|'); });
  ok('0.38.56: the Notes board does not show it', !/family holiday|Exmouth trip \(/.test(board), board.slice(0, 120));
  await shut(page); }

// 7. Holiday pages: words stay readable over the scene. Measured by the letters themselves, never by a box or a declared colour: each text is
// shot as drawn and with its own words see-through and shadowless, the pixels that differ are its letters, and its contrast is its colour
// against the lightest tenth of the ground under those pixels (the darkest tenth for dark words), at two set times of the scene (the lower kept).
// The wall is Chrome at 1920 x 1080; the phone is WebKit at 390 x 844 (the phones run the card in the Home Assistant app). The sample holiday is
// drawn from the loaded week (Saturday 14 to Sunday 22 November when loaded on Tuesday 10), so a day inside it is reached by moving the clock.
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
const { webkit } = await import(process.env.PLAYWRIGHT || 'playwright');
let wk = null;
const LOOKS6 = ['glass', 'glass-dark', 'fridge', 'orbit', 'sports', 'obsidian'];
const lookQ = (l) => (l === 'glass-dark' ? 'look=glass&dark=1' : `look=${l}`);
// (the ambient visitors are switched off: one that moves between the two pictures of a text would be read as letters)
const openAt = async (qs, { phone = false, load = '10', day = load, at = '16:20', view, rm = false } = {}) => {
  if (phone && !wk) wk = await webkit.launch();
  const ctx = await (phone ? wk : browser).newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', reducedMotion: rm ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(String(e)));
  await page.clock.install({ time: new Date(`2026-11-${load}T${at}:00+08:00`) }); await page.goto(`http://localhost:${PORT}/?${qs}&ambient=0`); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700);
  if (String(day) !== String(load)) { await page.clock.setSystemTime(new Date(`2026-11-${day}T${at}:00+08:00`)); await page.clock.runFor(2500); }
  await page.keyboard.press('Shift');
  if (view) await page.evaluate((v) => { const c = document.querySelector('family-hub-card'); c._anchor = new Date(); c._view = v; }, view);
  await page.waitForTimeout(700); return page; };
const TIMES = [3000, 11000];
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
/** pause every animation in the card: the endless ones at the set time, the rest finished */
const still = (page, t) => page.evaluate((t) => { for (const a of document.querySelector('family-hub-card').shadowRoot.getAnimations()) { const tm = a.effect?.getComputedTiming?.(); if (tm && tm.iterations !== Infinity) a.finish(); else { a.pause(); a.currentTime = t; } } }, t);
const decode = (page, shots) => page.evaluate(async (shots) => { const out = [];
  for (const s of shots) { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()); const c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); out.push({ w: im.width, d: [...x.getImageData(0, 0, im.width, im.height).data] }); }
  return out; }, shots);
const clipOf = (page, b, pad = 3) => { const v = page.viewportSize(); const x0 = Math.max(0, Math.floor(b.x - pad)), y0 = Math.max(0, Math.floor(b.y - pad)), x1 = Math.min(v.width, Math.ceil(b.x + b.w + pad)), y1 = Math.min(v.height, Math.ceil(b.y + b.h + pad)); return x1 - x0 < 1 || y1 - y0 < 1 ? null : { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }; };
/** the texts with words of their own inside a box (emoji alone are not words) */
const LEAVES = `(c) => { const out = []; if (!c) return out; const walk = (e) => { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return;
  if ([...e.childNodes].some((x) => x.nodeType === 3 && /[\\p{L}\\p{N}]/u.test(x.textContent))) out.push(e); for (const k of e.children) if (!(k instanceof SVGElement)) walk(k); }; walk(c); return out; }`;
/** each text's contrast, by its letters: `find` is run in the page with the card's shadow root and gives the texts */
const lettersOf = async (page, find) => {
  const n = await page.evaluate(`(() => { window.__lt = (${find})(document.querySelector('family-hub-card').shadowRoot) ?? []; return window.__lt.length; })()`); const out = [];
  for (let i = 0; i < n; i++) {
    const info = await page.evaluate((i) => { const e = window.__lt[i], cs = getComputedStyle(e), b = e.getBoundingClientRect(), hit = document.querySelector('family-hub-card').shadowRoot.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      if (b.top < 0 || b.left < 0 || b.bottom > innerHeight || b.right > innerWidth || !(hit && (hit === e || e.contains(hit)))) e.scrollIntoView({ block: 'center', inline: 'nearest' });
      return { name: typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : e.tagName.toLowerCase(), text: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 32), px: parseFloat(cs.fontSize), weight: Number(cs.fontWeight) || 400, color: cs.color }; }, i);
    if (!(info.px > 0)) { out.push({ ...info, skipped: true }); continue; }
    let worst = null;
    for (const t of TIMES) {
      await still(page, t);
      const b = await page.evaluate((i) => { const r = window.__lt[i].getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, i), clip = clipOf(page, b);
      if (!clip) { worst = { ratio: 0, why: 'off screen' }; break; }
      const a = (await page.screenshot({ clip })).toString('base64');
      await page.evaluate((i) => { const e = window.__lt[i]; const kids = [...e.querySelectorAll('*')].map((k) => [k, k.getAttribute('style'), getComputedStyle(k).textShadow]); window.__ltKeep = [[e, e.getAttribute('style')], ...kids.map(([k, s]) => [k, s])];
        e.style.setProperty('-webkit-text-fill-color', 'transparent', 'important'); e.style.setProperty('text-shadow', 'none', 'important');
        for (const [k, , sh] of kids) { k.style.setProperty('-webkit-text-fill-color', 'currentcolor', 'important'); k.style.setProperty('text-shadow', sh, 'important'); } }, i);
      const bb = (await page.screenshot({ clip })).toString('base64');
      await page.evaluate(() => { for (const [k, s] of window.__ltKeep) { if (s === null) k.removeAttribute('style'); else k.setAttribute('style', s); } });
      const [A, B] = await decode(page, [a, bb]); const ground = [];
      for (let p = 0; p < A.d.length; p += 4) if (Math.abs(A.d[p] - B.d[p]) + Math.abs(A.d[p + 1] - B.d[p + 1]) + Math.abs(A.d[p + 2] - B.d[p + 2]) > 24) ground.push(lum([B.d[p], B.d[p + 1], B.d[p + 2]]));
      if (!ground.length) { worst = { ratio: 0, why: 'covered or not drawn' }; break; }
      const cn = info.color.match(/[\d.]+/g).map(Number), tl = lum(/^color\(srgb/.test(info.color) ? cn.map((v) => v * 255) : cn); ground.sort((p, q) => p - q); const k = Math.max(1, Math.round(ground.length / 10));
      const g = (tl > 0.4 ? ground.slice(-k) : ground.slice(0, k)).reduce((s, v) => s + v, 0) / k, r = (Math.max(tl, g) + 0.05) / (Math.min(tl, g) + 0.05);
      if (!worst || r < worst.ratio) worst = { ratio: Math.round(r * 100) / 100 };
    }
    out.push({ ...info, ...worst, need: info.px >= 24 || (info.px >= 19 && info.weight >= 700) ? 3 : 4.5 });
  }
  await page.evaluate(() => { for (const a of document.querySelector('family-hub-card').shadowRoot.getAnimations()) if (a.playState === 'paused') a.play(); delete window.__lt; });
  return out; };
const inside = (sel) => `(r) => [...r.querySelectorAll('${sel}')].flatMap((c) => (${LEAVES})(c))`;
const short = (res) => res.filter((x) => !x.skipped && !(x.ratio >= x.need)).map((x) => `${x.name} "${x.text}" ${x.ratio}${x.why ? ` ${x.why}` : ''} (needs ${x.need})`);
const all = (res) => res.filter((x) => !x.skipped).map((x) => `${x.text}=${x.ratio}`).join(' ');

/** the picture above the words (below them on the sheet) with and without the shade: the largest difference of a pixel row's mean lightness */
/** (the difference is relative: a row's mean lightness with the shade is within 5% of the same row without it) */
const pictureLeft = async (page, sel, sheet = false) => {
  const shade = sheet ? ['.holsheet > .holfg', '.holsheet > .holfg > :not(.holplan):not(.holfoot)', '.holsheet > .holfg > :not(.holplan):not(.holfoot) *'] : [`${sel} > :not(.holbg)`, `${sel} > :not(.holbg) *`];
  const off = `${shade.flatMap((s) => [s, `${s}::before`, `${s}::after`]).join(', ')} { background: none !important; box-shadow: none !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }`;
  const geo = await page.evaluate(({ sel, sheet }) => { const r = document.querySelector('family-hub-card').shadowRoot, el = r.querySelector(sel); el.scrollIntoView({ block: 'center' });
    const st = document.createElement('style'); st.id = 'lt-words'; st.textContent = `${sel}, ${sel} * { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }`; r.append(st);
    const b = el.getBoundingClientRect(), z = b.width / el.offsetWidth;
    const words = [...el.querySelectorAll('.holfg *')].filter((e) => [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())).map((e) => e.getBoundingClientRect());
    const edge = sheet ? r.querySelector('.holsheet .holdates').getBoundingClientRect().bottom + 16 * z : Math.min(...words.map((w) => w.top)) - 16 * z;
    return { x: b.x, y: b.y, w: b.width, h: b.height, edge }; }, { sel, sheet });
  await still(page, TIMES[0]); const clip = clipOf(page, geo, 0);
  const a = (await page.screenshot({ clip })).toString('base64');
  await page.evaluate((css) => { const st = document.createElement('style'); st.id = 'lt-off'; st.textContent = css; document.querySelector('family-hub-card').shadowRoot.append(st); }, off);
  const b = (await page.screenshot({ clip })).toString('base64');
  await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot; r.getElementById('lt-off')?.remove(); r.getElementById('lt-words')?.remove(); for (const x of r.getAnimations()) if (x.playState === 'paused') x.play(); });
  const [A, B] = await decode(page, [a, b]); let worst = 0, rows = 0;
  for (let y = 0; y < clip.height; y++) { const sy = clip.y + y; if (sheet ? sy < geo.edge : sy > geo.edge) continue; rows++; let sa = 0, sb = 0;
    for (let x = 0; x < A.w; x++) { const p = (y * A.w + x) * 4; sa += lum([A.d[p], A.d[p + 1], A.d[p + 2]]); sb += lum([B.d[p], B.d[p + 1], B.d[p + 2]]); }
    worst = Math.max(worst, Math.abs(sa - sb) / Math.max(sb, 1e-6)); }
  return { worst: Math.round(worst * 1000) / 1000, rows }; };

// 7a. The words on the holiday's own surfaces: the Day view's banner, the rail's card, the strip (its pill before the holiday; its words on the
// first day, a middle day and the home day) and the countdown sheet, each at 4.5 to 1 (3 to 1 for large words), on a phone in two looks and at
// the wall in the six. The person chips in the sheet's plan (a coloured circle with a letter, as on every page) are not the holiday's words.
for (const [where, phone, looks] of [['phone', true, ['glass', 'obsidian']], ['wall', false, LOOKS6]]) for (const look of looks) {
  const tag = `${look} (${where})`;
  { const page = await openAt(`${lookQ(look)}&page=planner&trip=1`, { phone, view: 'week' }); // before the holiday: the first day's strip has its pill; Sunday is day 2
    const pill = await lettersOf(page, inside('.week .col.holi .holstrip .hss'));
    ok(`holiday pages ${tag}: the sleeps pill can be read`, pill.length === 1 && !short(pill).length, short(pill).join('; ') || all(pill));
    const strip = await lettersOf(page, inside('.week .col.holi .holstrip .hsw'));
    ok(`holiday pages ${tag}: the strip's words can be read on the first day and a middle day`, strip.length === 2 && !short(strip).length, short(strip).join('; ') || all(strip));
    await shut(page); }
  { const page = await openAt(`${lookQ(look)}&page=planner&trip=1`, { phone, day: 22, view: 'week' }); // the home day
    const strip = await lettersOf(page, inside('.week .col.holi:last-child .holstrip .hsw'));
    ok(`holiday pages ${tag}: the strip's words can be read on the home day`, strip.length === 1 && /Home day/.test(strip[0]?.text) && !short(strip).length, short(strip).join('; ') || all(strip));
    await shut(page); }
  { const page = await openAt(`${lookQ(look)}&page=planner&trip=1`, { phone, day: 18, view: 'day' }); // a day inside it: day 5 of 9
    const banner = await lettersOf(page, inside('.holday .holfg'));
    ok(`holiday pages ${tag}: the banner's words sit on their panel`, banner.length === 3 && !short(banner).length, short(banner).join('; ') || all(banner));
    const card = await lettersOf(page, inside('.holcard .holfg'));
    ok(`holiday pages ${tag}: the rail card's words can be read`, card.length === 3 && !short(card).length, short(card).join('; ') || all(card));
    await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('.holday').click()); await page.waitForTimeout(900);
    const sheet = await lettersOf(page, `(r) => (${LEAVES})(r.querySelector('.holsheet > .holfg')).filter((e) => !e.closest('.init'))`);
    ok(`holiday pages ${tag}: the sheet's words sit on their band`, sheet.length >= 6 && !short(sheet).length, short(sheet).join('; ') || all(sheet));
    await shut(page); }
}
// the banner's words once more with reduced motion asked for: the swimmers rest, some of them behind the words
{ const page = await openAt('look=glass&page=planner&trip=1', { phone: true, day: 18, view: 'day', rm: true });
  const banner = await lettersOf(page, inside('.holday .holfg'));
  ok('holiday pages glass (phone, reduced motion): the banner\'s words sit on their panel', banner.length === 3 && !short(banner).length, short(banner).join('; ') || all(banner));
  const card = await lettersOf(page, inside('.holcard .holfg'));
  ok('holiday pages glass (phone, reduced motion): the rail card\'s words can be read', card.length === 3 && !short(card).length, short(card).join('; ') || all(card));
  await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('.holday').click()); await page.waitForTimeout(900);
  const sheet = await lettersOf(page, `(r) => (${LEAVES})(r.querySelector('.holsheet > .holfg')).filter((e) => !e.closest('.init'))`);
  ok('holiday pages glass (phone, reduced motion): the sheet\'s words sit on their band', sheet.length >= 6 && !short(sheet).length, short(sheet).join('; ') || all(sheet));
  await shut(page); }
// the lightest ground of the five themes: the beach
{ const page = await openAt('look=glass&page=planner&trip=beach', { day: 18, view: 'day' });
  const banner = await lettersOf(page, inside('.holday .holfg')), card = await lettersOf(page, inside('.holcard .holfg'));
  ok('holiday pages: the card\'s and the banner\'s words on the lightest scene (the beach, the wall)', banner.length === 3 && card.length === 3 && !short([...banner, ...card]).length, short([...banner, ...card]).join('; ') || all([...banner, ...card]));
  await shut(page); }
// the panels reach their surface's left, right and bottom edges; the picture above the words (below them on the sheet) is left as it is drawn
{ const page = await openAt('look=glass&page=planner&trip=1', { day: 18, view: 'day' });
  const edges = await page.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot;
    return ['.holcard', '.holday'].map((s) => { const a = r.querySelector(s).getBoundingClientRect(), b = r.querySelector(`${s} > .holfg`).getBoundingClientRect(); return { s, l: Math.round(b.left - a.left), r: Math.round(a.right - b.right), b: Math.round(a.bottom - b.bottom) }; }); });
  ok('holiday pages: the card\'s and the banner\'s panel reaches their left, right and bottom edges (within 2 px)', edges.every((e) => Math.abs(e.l) <= 2 && Math.abs(e.r) <= 2 && Math.abs(e.b) <= 2), edges);
  const left = { banner: await pictureLeft(page, '.holday'), card: await pictureLeft(page, '.holcard') };
  await page.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('.holday').click()); await page.waitForTimeout(900);
  left.sheet = await pictureLeft(page, '.holsheet', true);
  for (const [k, x] of Object.entries(left)) ok(`holiday pages: the panel leaves the picture: the ${k}'s rows ${k === 'sheet' ? 'more than 16px under the dates line' : 'more than 16px above the words'} are within 5% with and without the shade${k === 'sheet' ? '' : ' (guard)'}`, x.rows > 4 && x.worst <= 0.05, x);
  await shut(page); }

// 7b. The week's holiday columns: every card stays as its look draws it, and the scene sits under the day's last event, not behind the words.
// The house-like sample's holiday Saturday has four events; at 4:20 pm its first has finished. The same page without the holiday is the measure.
const SAT = 5, colLeaves = (i) => `(r) => (${LEAVES})([...r.querySelectorAll('.week .col')][${i}]).filter((e) => !e.closest('.holstrip'))`;
const pair = (hol, plain) => { const seen = {}, key = (x) => { const k = `${x.name}|${x.text}`; seen[k] = (seen[k] ?? 0) + 1; return `${k}#${seen[k]}`; };
  const base = Object.fromEntries(plain.filter((x) => !x.skipped).map((x) => [key(x), x])); for (const k of Object.keys(seen)) delete seen[k];
  return hol.filter((x) => !x.skipped).map((x) => ({ x, p: base[key(x)] })); };
for (const [where, phone, looks] of [['wall', false, LOOKS6], ['phone', true, ['glass', 'obsidian']]]) for (const look of looks) {
  const tag = `${look} (${where})`;
  const hol = await openAt(`${lookQ(look)}&page=planner&house=1&trip=1`, { phone, load: '14', view: 'week' }), plain = await openAt(`${lookQ(look)}&page=planner&house=1`, { phone, load: '14', view: 'week' });
  const a = await lettersOf(hol, colLeaves(SAT)), b = await lettersOf(plain, colLeaves(SAT)), pairs = pair(a, b);
  // (today's day number sits on its own solid chip, which a holiday does not touch; read by its pixels its edges gave readings that moved
  // from run to run (5.5 to 6.6 in Glass, 3.6 to 11.7 in Fridge door on the same page), so it is held to its chip's colours instead, below)
  // (only where the chip is solid: Obsidian draws today's number straight on the column, so there it is read by its letters like the rest)
  const solid = await hol.evaluate((i) => { const e = [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('.week .col')][i]?.querySelector('.dayhead .num'); const m = e && /rgba?\(([^)]+)\)/.exec(getComputedStyle(e).backgroundColor); const p = m ? m[1].split(/[,/ ]+/).filter(Boolean) : []; return p.length === 3 || (p.length > 3 && parseFloat(p[3]) === 1); }, SAT);
  const worse = pairs.filter(({ x, p }) => (!p || x.ratio < p.ratio - 0.3) && !(solid && x.name === '.num')).map(({ x, p }) => `${x.name} "${x.text}" ${x.ratio} against ${p ? p.ratio : 'nothing'}`);
  ok(`holiday pages ${tag}: a holiday day's words read as on any other day`, pairs.length >= 8 && !worse.length, worse.join('; ') || `${pairs.length} texts`);
  const chip = (pg) => pg.evaluate((i) => { const e = [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('.week .col')][i]?.querySelector('.dayhead .num'); if (!e) return null; const cs = getComputedStyle(e); return [cs.color, cs.backgroundColor, cs.backgroundImage, cs.opacity, cs.textShadow].join(' | '); }, SAT);
  const [ca, cb] = [await chip(hol), await chip(plain)];
  ok(`holiday pages ${tag}: today's day number keeps its chip's colours on a holiday (guard)`, !!ca && ca === cb, ca === cb ? ca : `${ca} against ${cb}`);
  {
    const fills = (page) => page.evaluate((i) => [...[...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('.week .col')][i].querySelectorAll('.ev')].map((e) => { const c = getComputedStyle(e); return `${e.textContent.replace(/\s+/g, ' ').trim().slice(0, 20)}: ${c.backgroundColor} ${c.backgroundImage}`; }), SAT);
    const fa = await fills(hol), fb = await fills(plain);
    ok(`holiday pages ${tag}: the cards are the look's own (guard)`, fa.length >= 4 && fa.join('|') === fb.join('|'), fa.find((x, i) => x !== fb[i]) ?? fa.length);
    // in the column's own layout (Fridge door tilts its columns, so a screen box would not do), from its padding edge, then in screen px
    const g = await hol.evaluate((i) => { const r = document.querySelector('family-hub-card').shadowRoot, col = [...r.querySelectorAll('.week .col')][i], wk = r.querySelector('.week'), z = wk.getBoundingClientRect().width / wk.offsetWidth;
      const at = (e) => { let x = 0, y = 0; for (let n = e; n && n !== col; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; if (n.offsetParent && n.offsetParent !== col) { x += n.offsetParent.clientLeft; y += n.offsetParent.clientTop; } } return { l: x, t: y, r: x + e.offsetWidth, b: y + e.offsetHeight }; };
      const f = at(col.querySelector('.holfloor')), vis = { l: Math.max(f.l, 0), r: Math.min(f.r, col.clientWidth), b: Math.min(f.b, col.clientHeight), t: f.t };
      const hit = [...col.querySelectorAll('.ev, .more')].map(at).filter((e) => e.b - 1 > vis.t && e.t < vis.b && e.r > vis.l && e.l < vis.r).length;
      return { hit, h: Math.round((vis.b - vis.t) * z), l: Math.round(vis.l * z), r: Math.round((col.clientWidth - vis.r) * z), b: Math.round((col.clientHeight - vis.b) * z) }; }, SAT);
    ok(`holiday pages ${tag}: the scene sits under the last card and reaches the column's edges`, g.hit === 0 && g.h > 0 && Math.abs(g.l) <= 2 && Math.abs(g.r) <= 2 && Math.abs(g.b) <= 2, g);
  }
  await shut(hol); await shut(plain); }

// a full holiday day gives the scene no room, and costs the events nothing: on Tuesday 10 November the house-like Saturday is full.
// The events' box and the last card's cut, in screen px, as 0.38.57 drew them (it had no floor in the flow): no shorter, and no larger.
const FULL = { glass: [459, 49], 'glass-dark': [459, 49], fridge: [457, 0], orbit: [481, 6], sports: [459, 0], obsidian: [462, 64] };
for (const look of LOOKS6) {
  const page = await openAt(`${lookQ(look)}&page=planner&house=1&trip=1`, { view: 'week' });
  const g = await page.evaluate((i) => { const col = [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('.week .col')][i], evs = col.querySelector('.evs').getBoundingClientRect(), last = [...col.querySelectorAll('.evs > .ev')].filter((e) => e.offsetParent).pop().getBoundingClientRect();
    const fl = col.querySelector('.holfloor'), inFlow = getComputedStyle(fl).position !== 'absolute';
    return { floor: inFlow ? Math.round(fl.getBoundingClientRect().height) : 'behind the cards', evs: Math.round(evs.height), cut: Math.round(Math.max(0, last.bottom - evs.bottom)) }; }, SAT);
  console.log(`     ${look}: the full Saturday: ${JSON.stringify(g)}`);
  // (where 0.38.57 drew the last card whole, as in Fridge door and Home Ground, the day is not full there, and the floor rightly has the room left)
  ok(`holiday pages ${look}: a full day gives the scene no room (the floor 0 high where the last card was cut; the events' box and the last card's cut as before)`, (FULL[look][1] > 0 ? g.floor === 0 : g.floor !== 'behind the cards') && g.evs >= FULL[look][0] && g.cut <= FULL[look][1], g);
  await shut(page); }

// the scene is never drawn larger than 0.38.57 drew it, on holiday days with none, one and three events, and its sand sits on the column's foot
// (0.38.57's scale, read for each day: the larger of its box's width over 150 and height over 144, in screen px)
const SCALE = { none: 1.884, one: 1.884, three: 1.884 };
for (const [n, qs, load, day, col] of [['none', 'trip=1', '10', 18, 0], ['one', 'trip=1', '10', '10', SAT + 1], ['three', 'house=1&trip=1', '10', '10', SAT + 1]]) {
  const page = await openAt(`look=glass&page=planner&${qs}`, { load, day, view: 'week' });
  const g = await page.evaluate((i) => { const col = [...document.querySelector('family-hub-card').shadowRoot.querySelectorAll('.week .col')][i], s = col.querySelector('.holfloor svg').getBoundingClientRect(), c = col.getBoundingClientRect(), z = c.width / col.offsetWidth;
    const foot = c.top + (col.clientTop + col.clientHeight) * z; return { scale: Math.round(Math.max(s.width / 150, s.height / 144) * 1000) / 1000, sand: Math.round((s.bottom - foot) / z * 10) / 10, evs: col.querySelectorAll('.evs > .ev').length }; }, col);
  console.log(`     ${n}: ${JSON.stringify(g)}`);
  ok(`holiday pages: the scene is never larger than before (a holiday day with ${n === 'none' ? 'no events' : n === 'one' ? 'one event' : 'three events'}), and its sand sits on the column's foot`, g.scale <= SCALE[n] + 0.005 && g.sand >= -0.5 && g.sand <= 4, { ...g, before: SCALE[n] });
  await shut(page); }
if (wk) await wk.close();

console.log(`\nerrors: ${errs.length ? errs.join(' | ') : 'none'}`);
console.log(`\n${pass} passed${fails.length ? `, ${fails.length} FAILED` : ''}`);
await browser.close(); srv.close(); process.exit(fails.length ? 1 : 0);
