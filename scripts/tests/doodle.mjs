// The Doodle page's magic tools (0.38.50): the glow and sparkle pens, the paint pot, the mirror, colouring-in pictures and Watch it.
// (0.38.53) Laid out for the wall panel with nothing to scroll; twelve pens, twenty colours, a stamp tray, twelve papers, the kaleidoscope.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4831] node scripts/tests/doodle.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4831);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
const open = async (qs, { time = '16:20', w = 1920, h = 1080 } = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU' }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(400); return page; };
const card = (page, f) => page.evaluate(`(${f})(document.querySelector('family-hub-card'))`);
const up = (page) => page.locator('family-hub-card .artm:not([data-closing])').count();
const ahead = async (page, t) => { await page.clock.fastForward(t); await page.waitForTimeout(1250); };
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re);
const shut = (page) => page.context().close();
const D = (page, f) => page.evaluate(`(${f})(document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle'))`);
const pad = (page) => D(page, (d) => { const r = d.shadowRoot.querySelector('canvas.paint').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const px = (page, x, y) => page.evaluate(([x, y]) => { const d = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle'), c = d.shadowRoot.querySelector('canvas.paint'), r = c.getBoundingClientRect(); const v = c.getContext('2d').getImageData(Math.round((x - r.x) * c.width / r.width), Math.round((y - r.y) * c.height / r.height), 1, 1).data; return [...v]; }, [x, y]);
const line = async (page, x0, y0, x1, y1) => { await page.mouse.move(x0, y0); await page.mouse.down(); for (let i = 1; i <= 12; i++) await page.mouse.move(x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12); await page.mouse.up(); };

// 1. (0.38.50) the new tools are there, each with a name a screen reader says, in every look
for (const look of ['glass', 'fridge', 'orbit', 'obsidian', 'sports']) {
  const page = await open(`look=${look}&page=doodle`);
  const names = ['Glow pen', 'Sparkle pen', 'Paint pot: tap a shape to fill it', 'Mirror: draw on one side, it appears on both', 'Colour in a picture', 'Watch it draw again'];
  const got = []; for (const n of names) got.push(await page.getByRole('button', { name: n, exact: true }).count());
  ok(`0.38.50 ${look}: the glow and sparkle pens, the paint pot, Mirror, Colour in and Watch it are all there`, got.every((n) => n === 1), got);
  await shut(page); }

// 2. the paint pot fills inside a line and stops at it
{ const page = await open('look=glass&page=doodle'); const b = await pad(page);
  const L = b.x + b.w * 0.3, R = b.x + b.w * 0.5, T = b.y + b.h * 0.3, B = b.y + b.h * 0.7;
  await D(page, (d) => { d._ink = '#1d1d1f'; d._size = 10; });
  await line(page, L, T, R, T); await line(page, R, T, R, B); await line(page, R, B, L, B); await line(page, L, B, L, T);
  await D(page, (d) => { d._fill = true; d._ink = '#e63946'; });
  await page.mouse.click((L + R) / 2, (T + B) / 2); await page.waitForTimeout(100);
  const inside = await px(page, (L + R) / 2, (T + B) / 2), outside = await px(page, b.x + b.w * 0.8, b.y + b.h * 0.5);
  ok('0.38.50: the paint pot fills the shape tapped', inside[0] > 200 && inside[1] < 90 && inside[3] === 255, inside);
  ok('0.38.50: and stops at its line (outside stays paper)', outside[3] === 0, outside);
  await D(page, (d) => d._undoOne()); await page.waitForTimeout(100);
  ok('0.38.50: undo takes the fill away again', (await px(page, (L + R) / 2, (T + B) / 2))[3] === 0);
  await shut(page); }

// 3. the mirror draws the stroke on the other half too
{ const page = await open('look=glass&page=doodle'); const b = await pad(page);
  await D(page, (d) => { d._mirror = true; d._ink = '#118ab2'; d._size = 22; });
  const y = b.y + b.h * 0.4; await line(page, b.x + b.w * 0.1, y, b.x + b.w * 0.25, y);
  const left = await px(page, b.x + b.w * 0.18, y), right = await px(page, b.x + b.w * 0.82, y);
  ok('0.38.50: Mirror: the stroke on the left appears on the right', left[3] > 200 && right[3] > 200 && Math.abs(left[2] - right[2]) < 10, [left, right]);
  ok('0.38.50: the mirror shows its middle line', await D(page, (d) => !!d.shadowRoot.querySelector('.mline')));
  await shut(page); }

// 4. glow and sparkle draw and come back the same after undo's replay
{ const page = await open('look=glass&page=doodle'); const b = await pad(page);
  await D(page, (d) => { d._pen = 'glow'; d._size = 10; }); await line(page, b.x + 100, b.y + 100, b.x + 500, b.y + 160);
  await D(page, (d) => { d._pen = 'sparkle'; d._size = 22; }); await line(page, b.x + 100, b.y + 300, b.x + 600, b.y + 330);
  const a = await D(page, (d) => d._canvas.toDataURL()); await D(page, (d) => d._redraw()); const c = await D(page, (d) => d._canvas.toDataURL());
  ok('0.38.50: the glow and sparkle pens draw', a.length > 5000);
  ok('0.38.50: redrawn (as undo does), the sparkles land exactly where they were', a === c);
  // Watch it: replays from blank to the same picture, and blocks drawing meanwhile
  await D(page, (d) => d._watch()); const during = await D(page, (d) => d._replay);
  await page.mouse.click(b.x + 900, b.y + 500); await page.clock.runFor(6000); await page.waitForTimeout(300);
  const after = await D(page, (d) => ({ replay: d._replay, n: d._strokes.length, url: d._canvas.toDataURL() }));
  ok('0.38.50: Watch it plays the drawing again and a tap meanwhile draws nothing', during && !after.replay && after.n === 2, [during, after.replay, after.n]);
  ok('0.38.50: and ends on the same picture', after.url === a);
  await shut(page); }

// 5. colour in: pick a picture, its outline is on its own layer, the pot fills inside it, and it goes onto the fridge picture
{ const page = await open('look=glass&page=doodle'); await page.getByRole('button', { name: 'Colour in a picture', exact: true }).click(); await page.waitForTimeout(300);
  ok('0.38.50: Colour in offers six pictures and blank paper', await page.locator('fh-doodle .pagepick').count() === 7);
  await page.locator('fh-doodle .pagepick', { hasText: 'Fish' }).click(); await page.waitForTimeout(200);
  const st = await D(page, (d) => ({ pic: d._picture, fill: d._fill, sheet: d._pickPage, lines: (() => { const l = d.shadowRoot.querySelector('canvas.lines'), x = l.getContext('2d').getImageData(0, 0, l.width, l.height).data; let n = 0; for (let i = 3; i < x.length; i += 4) if (x[i] > 90) n++; return n; })() }));
  ok('0.38.50: the fish is on the line layer, the paint pot chosen, the sheet closed', st.pic === 'fish' && st.fill && !st.sheet && st.lines > 2000, st);
  const b = await pad(page), k = Math.min(b.w / 400, b.h / 300) * 0.92, ox = b.x + (b.w - 400 * k) / 2, oy = b.y + (b.h - 300 * k) / 2;
  await page.mouse.click(ox + 110 * k, oy + 150 * k); await page.waitForTimeout(100);
  const head = await px(page, ox + 110 * k, oy + 150 * k), sea = await px(page, ox + 30 * k, oy + 250 * k);
  ok('0.38.50: the pot fills the fish\'s head and not the sea around it', head[3] === 255 && sea[3] === 0, [head, sea]);
  const fridge = await D(page, async (d) => { const bl = await d._png(); const im = await createImageBitmap(bl); const c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); const v = x.getImageData(0, 0, im.width, im.height).data; let dark = 0; for (let i = 0; i < v.length; i += 4) if (v[i] < 60 && v[i + 1] < 60 && v[i + 2] < 60) dark++; return dark; });
  ok('0.38.50: the picture stuck on the fridge carries the outline', fridge > 2000, fridge);
  await D(page, (d) => d._clear()); await page.waitForTimeout(100);
  ok('0.38.50: Clear wipes the colouring and keeps the picture to colour again', await D(page, (d) => d._picture === 'fish' && d._blank));
  await shut(page); }

// 6. the pages hold at the panel's sizes: nothing runs off the easel at 1920, the iPad and upright
for (const [w, h] of [[1920, 1080], [1180, 820], [1024, 1366]]) {
  const page = await open('look=fridge&page=doodle', { w, h });
  const out = await D(page, (d) => { const e = d.shadowRoot.querySelector('.easel').getBoundingClientRect(); return [...d.shadowRoot.querySelectorAll('.acts .pill')].filter((p) => { const r = p.getBoundingClientRect(); return r.right > e.right + 1 || r.left < e.left - 1 || r.bottom > e.bottom + 1; }).map((p) => p.textContent.trim()); });
  ok(`0.38.50 ${w} x ${h}: every button under the easel sits inside it`, !out.length, out);
  await shut(page); }

// 7. (0.38.53) at the wall panel's size nothing on the page scrolls or runs out of its box, in every look and theme
for (const look of ['glass', 'glass&theme=dark', 'fridge', 'orbit', 'sports', 'obsidian']) {
  const page = await open(`look=${look}&page=doodle`);
  const r = await D(page, (d) => { const R = d.shadowRoot, b = R.querySelector('.brushes'), bb = b.getBoundingClientRect();
    const out = [...b.querySelectorAll('button')].filter((x) => x.getBoundingClientRect().bottom > bb.bottom + 1).map((x) => x.getAttribute('aria-label'));
    const sc = [...R.querySelectorAll('*')].filter((e) => { const cs = getComputedStyle(e); return /(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 3; }).map((e) => e.className);
    const rows = new Set([...R.querySelectorAll('.colours .ink')].map((e) => e.offsetTop)).size;
    return { out, sc, rows, fit: b.getAttribute('data-fit'), pens: R.querySelectorAll('.pen').length, inks: R.querySelectorAll('.colours .ink').length, labels: getComputedStyle(R.querySelector('.brushes .lab')).display, pad: Math.round(R.querySelector('.pad').getBoundingClientRect().height) }; });
  ok(`0.38.53 ${look} at 1920 x 1080: the rail holds every pen, stamp and size with its words, nothing scrolls`, !r.out.length && !r.sc.length && !r.fit && r.labels !== 'none', r);
  ok(`0.38.53 ${look}: twelve pens, and twenty colours in one row across the top of the easel`, r.pens === 12 && r.inks === 20 && r.rows === 1, r);
  ok(`0.38.53 ${look}: the paper keeps a good height (over 500 px)`, r.pad > 500, r.pad);
  await shut(page); }

// 8. every pen draws, and a stroke redrawn (as undo does) lands exactly where it was, mirrored and in the kaleidoscope too
{ const page = await open('look=glass&page=doodle'); const b = await pad(page);
  const pens = await D(page, (d) => [...d.shadowRoot.querySelectorAll('.pen')].map((x) => x.getAttribute('aria-label')));
  ok('0.38.53: the pens are named for a screen reader', pens.join(',') === 'Felt pen,Crayon,Paintbrush,Spray can,Ribbon pen,Dotty pen,Bubble pen,Fluffy pen,Confetti pen,Rainbow,Glow pen,Sparkle pen', pens);
  const blank = [];
  for (const [i, name] of pens.entries()) {
    await page.getByRole('button', { name, exact: true }).click(); await D(page, (d) => { d._size = 22; d._ink = '#118ab2'; });
    const before = await D(page, (d) => d._canvas.toDataURL()); const y = b.y + 40 + i * (b.h - 80) / 12;
    await line(page, b.x + 60, y, b.x + b.w * 0.4, y + 10);
    if ((await D(page, (d) => d._canvas.toDataURL())) === before) blank.push(name); }
  ok('0.38.53: every pen puts something on the paper', !blank.length, blank);
  await D(page, (d) => { d._mirror = 2; d._pen = 'bubbles'; }); await line(page, b.x + b.w * 0.6, b.y + b.h * 0.3, b.x + b.w * 0.7, b.y + b.h * 0.35);
  const a = await D(page, (d) => d._canvas.toDataURL()); await D(page, (d) => d._redraw()); const c = await D(page, (d) => d._canvas.toDataURL());
  ok('0.38.53: redrawn, every pen\'s marks (spray, bubbles, confetti, fur…) land exactly where they were', a === c);
  ok('0.38.53: the kaleidoscope shows its six guide lines', await D(page, (d) => d.shadowRoot.querySelectorAll('.kline').length === 6));
  await shut(page); }

// 9. the kaleidoscope: one dot becomes twelve, around the middle
{ const page = await open('look=glass&page=doodle'); const b = await pad(page);
  await D(page, (d) => { d._mirror = 2; d._pen = 'marker'; d._ink = '#e63946'; d._size = 22; });
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = b.h * 0.3; await page.mouse.click(cx + r, cy);
  const hits = []; for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; hits.push((await px(page, cx + Math.cos(a) * r, cy + Math.sin(a) * r))[3]); }
  ok('0.38.53: a dot in the kaleidoscope appears at all six turns', hits.every((v) => v > 200), hits);
  // the Mirror button goes Mirror, Kaleido, off
  const steps = []; for (let i = 0; i < 3; i++) { await page.locator('fh-doodle .acts .tool').nth(3).click(); steps.push(await D(page, (d) => d._mirror)); }
  ok('0.38.53: from the kaleidoscope the Mirror button goes off, mirror, kaleidoscope', steps.join(',') === '0,1,2' /* it started in the kaleidoscope */, steps);
  await shut(page); }

// 10. the papers: twelve to choose from; a new paper keeps the drawing, swaps black chalk for white on a dark one, and goes onto the fridge with it
{ const page = await open('look=glass&page=doodle'); const b = await pad(page);
  await line(page, b.x + 100, b.y + 100, b.x + 300, b.y + 140);
  await page.getByRole('button', { name: 'Choose the paper', exact: true }).click(); await page.waitForTimeout(300);
  ok('0.38.53: Paper offers twelve papers, each drawn', await page.locator('fh-doodle .paperpick').count() === 12 && await D(page, (d) => [...d.shadowRoot.querySelectorAll('.paperpick canvas')].every((c) => c.width > 50)));
  await page.locator('fh-doodle .paperpick', { hasText: 'Night sky' }).click(); await page.waitForTimeout(300);
  const st = await D(page, (d) => ({ paper: d._paper, ink: d._ink, n: d._strokes.length, sheet: d._pickPaper }));
  ok('0.38.53: Night sky chosen, the drawing kept, the chalk now white, the sheet closed', st.paper === 'night' && st.ink === '#ffffff' && st.n === 1 && !st.sheet, st);
  const dark = await D(page, async (d) => { const bl = await d._png(); const im = await createImageBitmap(bl); const c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); const v = x.getImageData(0, 0, im.width, im.height).data; let n = 0; for (let i = 0; i < v.length; i += 4) if (v[i + 2] > v[i] + 30 && v[i] < 80) n++; return n / (v.length / 4); });
  ok('0.38.53: the picture for the fridge carries the night sky', dark > 0.5, dark);
  await shut(page); }

// 11. the stamp tray: every stamp, and the one chosen joins the rail
{ const page = await open('look=glass&page=doodle'); await page.evaluate(() => localStorage.removeItem('fh-doodle-stamps'));
  await page.getByRole('button', { name: 'All the stamps', exact: true }).click(); await page.waitForTimeout(300);
  const n = await page.locator('fh-doodle .stamppick').count();
  await page.locator('fh-doodle .stamppick[aria-label="Koala"]').click(); await page.waitForTimeout(200);
  const r = await D(page, (d) => ({ stamp: d._stamp, tray: d._stampTray, rail: [...d.shadowRoot.querySelectorAll('.stampbtn')].map((x) => x.getAttribute('aria-label')) }));
  ok('0.38.53: the tray has fifty stamps or more; the koala is chosen, the tray shut, and the koala first on the rail', n >= 50 && r.stamp === '🐨' && !r.tray && r.rail[0] === 'Koala stamp' && r.rail.length === 7, { n, ...r });
  await shut(page); }

// 12. Notes on the wall: the sample board fits with nothing scrolling, and its notes spread across it
{ const page = await open('look=glass&page=notes');
  const r = await page.evaluate(() => { const n = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-notes').shadowRoot, b = n.querySelector('.board');
    return { over: b.scrollHeight - b.clientHeight, cols: new Set([...n.querySelectorAll('.ncell')].map((e) => Math.round(e.getBoundingClientRect().left))).size, cells: n.querySelectorAll('.ncell').length }; });
  ok('0.38.53: Notes at 1920 x 1080: the board does not scroll and each note has its own column', r.over <= 2 && r.cols === r.cells, r);
  await shut(page); }

// ---- batch 20 (0.38.81): Undo keeps the picture; the paint pot stays inside the lines ----
{ const step = async (name, f) => { try { await f(); } catch (e) { ok(name, false, String(e).slice(0, 200)); } };
  const alpha = async (page, x, y) => (await px(page, x, y))[3];
  // a drawing of n marks: the first a bar across the top left, then small dabs in rows below it
  const dabAt = (b, i) => { const j = i - 2, col = j % 24, row = Math.floor(j / 24); return [b.x + b.w * (0.04 + col * 0.038), b.y + b.h * (0.2 + row * 0.036)]; }; // rows end by 0.78 of the paper: the easel's foot covers its lowest strip
  const barMid = (b) => [b.x + b.w * 0.17, b.y + b.h * 0.07];
  const drawMany = async (page, b, n, { bar = true, at = [] } = {}) => {
    const shots = {}, kept = []; let again = 0;
    await D(page, (d) => { d._pen = 'marker'; d._ink = '#1d1d1f'; d._size = 6; });
    for (let i = 1; i <= n; i++) {
      if (i === 1 && bar) { await D(page, (d) => { d._size = 22; }); await line(page, b.x + b.w * 0.04, b.y + b.h * 0.07, b.x + b.w * 0.30, b.y + b.h * 0.07); await D(page, (d) => { d._size = 6; }); }
      else { const [x, y] = dabAt(b, bar ? i : i + 1);
        // the drawing is the setting, not what is tested: a click that makes no mark is made again once, and counted (none expected)
        for (let t = 0; t < 2; t++) { const n0 = await D(page, (d) => (d._gone ?? 0) + d._strokes.length); await page.mouse.click(x, y); if (await D(page, (d) => (d._gone ?? 0) + d._strokes.length) > n0) break; again++; } }
      if (at.includes(i)) shots[i] = await D(page, (d) => d._canvas.toDataURL());
      if (i % 25 === 0 || i >= 395) kept.push(await D(page, (d) => d._kept));
    }
    await page.waitForTimeout(400); kept.push(await D(page, (d) => d._kept)); // the marks over 400 are baked when the panel is idle
    if (again) console.log(`  (the drawing: ${again} click${again === 1 ? '' : 's'} made again)`);
    return { shots, kept };
  };
  const pixLine = 'batch 20: after 405 marks, one Undo leaves the first mark (a bar at the top left) as it was and takes away only the 405th';
  const clearLine = 'batch 20: after 405 marks, Clear then Undo brings the whole picture back, the first mark included';
  const thirty = 'batch 20: after 405 marks, Undo 30 times gives exactly the picture of the first 375';
  const watchLine = 'batch 20: after 405 marks, Watch it ends on exactly the picture that was there';
  const keptLine = 'batch 20: a 405-mark drawing never keeps more than 16 pictures (read at every mark past 395), the base among them; leaving Doodle keeps two (the base and the newest)';
  const baseLine = 'batch 20: with every cached picture let go (the cache may go at any time), Undo after 405 marks draws from the base: the picture of 404, then 29 more give the first 375';
  const workLine = 'batch 20: one Undo on a 300-mark drawing replays 25 marks at most and paints one kept picture (under 1.5 s only as a backstop)';
  await step(pixLine, async () => {
    const page = await open('look=glass&page=doodle'); const b = await pad(page);
    const { shots, kept } = await drawMany(page, b, 405, { at: [375, 405] });
    const [mx, my] = barMid(b), [lx, ly] = dabAt(b, 405), [px4, py4] = dabAt(b, 404);
    // Watch it, from the 405-mark drawing
    await step(watchLine, async () => { await D(page, (d) => d._watch()); await page.clock.runFor(12000); await page.waitForTimeout(300);
      const r = await D(page, (d) => ({ replay: d._replay, url: d._canvas.toDataURL() })); ok(watchLine, !r.replay && r.url === shots[405], { replay: r.replay, same: r.url === shots[405] }); });
    await step(clearLine, async () => { await D(page, (d) => d._clear()); const gone = await alpha(page, mx, my); await D(page, (d) => d._undoOne());
      const back = await alpha(page, mx, my), same = await D(page, (d) => d._canvas.toDataURL()) === shots[405];
      ok(clearLine, gone === 0 && back > 200 && same, { cleared: gone, bar: back, same }); });
    await D(page, (d) => d._undoOne());
    const r = { bar: await alpha(page, mx, my), last: await alpha(page, lx, ly), before: await alpha(page, px4, py4) };
    ok(pixLine, r.bar > 200 && r.last === 0 && r.before > 200, r);
    await step(thirty, async () => { for (let i = 0; i < 29; i++) await D(page, (d) => d._undoOne());
      ok(thirty, await D(page, (d) => d._canvas.toDataURL()) === shots[375], await D(page, (d) => d._strokes.length)); });
    await step(keptLine, async () => { await page.evaluate(() => { window.__dd = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle'); });
      await page.evaluate(() => { document.querySelector('family-hub-card')._page = 'planner'; }); await page.waitForTimeout(400);
      const left = await page.evaluate(() => ({ kept: window.__dd._kept, on: window.__dd.isConnected }));
      ok(keptLine, kept.every((k) => k >= 1 && k <= 16) && kept[kept.length - 1] >= 2 && !left.on && left.kept === 2, { kept: kept.slice(-12), left }); });
    await shut(page); });
  await step(baseLine, async () => {
    const page = await open('look=glass&page=doodle'); const b = await pad(page);
    const { shots } = await drawMany(page, b, 405, { at: [375, 404] });
    const r = await D(page, (d) => { const base = !!d._base; for (const k of [...d._snaps.keys()]) d._drop(k); d._undoOne(); return { base, url: d._canvas.toDataURL() }; });
    const one = r.url === shots[404];
    for (let i = 0; i < 29; i++) await D(page, (d) => d._undoOne());
    const thirty = await D(page, (d) => d._canvas.toDataURL()) === shots[375];
    ok(baseLine, r.base && one && thirty, { base: r.base, one, thirty }); await shut(page); });
  await step(workLine, async () => {
    const page = await open('look=glass&page=doodle'); const b = await pad(page);
    await drawMany(page, b, 300, { bar: false });
    const t0 = Date.now();
    const w = await D(page, (d) => { let n = 0, p = 0; const o = d._replayOne.bind(d); d._replayOne = (st) => { n++; o(st); };
      const x = d._canvas.getContext('2d'), di = x.drawImage; x.drawImage = function (...a) { p++; return di.apply(this, a); };
      try { d._undoOne(); } finally { delete d._replayOne; delete x.drawImage; } return { replayed: n, painted: p }; });
    const ms = Date.now() - t0;
    ok(workLine, w.replayed <= 25 && w.painted === 1 && ms < 1500, { ...w, ms });
    await shut(page); });

  const ghost = 'batch 20: Undo pressed while a mark is still under a finger ends that mark: nothing more is drawn, and the kept picture is the drawing';
  await step(ghost, async () => {
    const page = await open('look=glass&page=doodle'); const b = await pad(page);
    await drawMany(page, b, 49, { bar: false });
    const x0 = b.x + b.w * 0.5, y0 = b.y + b.h * 0.1, x1 = b.x + b.w * 0.9;
    await page.mouse.move(x0, y0); await page.mouse.down(); await D(page, (d) => d._undoOne()); // a second hand presses Undo
    for (let i = 1; i <= 8; i++) await page.mouse.move(x0 + (x1 - x0) * i / 8, y0); await page.mouse.up();
    const r = { tail: await alpha(page, x1 - 10, y0), n: await D(page, (d) => (d._gone ?? 0) + d._strokes.length) };
    await page.mouse.click(...dabAt(b, 60)); await D(page, (d) => d._undoOne()); const again = await alpha(page, x1 - 10, y0);
    ok(ghost, r.tail === 0 && r.n === 49 && again === 0, { ...r, afterUndo: again }); await shut(page); });
  const turn = 'batch 20: after the paper shrinks and grows back (an iPad turned and turned back), Undo brings back the whole of the drawing (kept pictures grow with the paper and never crop)';
  await step(turn, async () => {
    const page = await open('look=glass&page=doodle'); const b = await pad(page);
    await drawMany(page, b, 60, { bar: false });
    const far = dabAt(b, 25); // the right-hand end of the first row
    await page.setViewportSize({ width: 1024, height: 1366 }); await page.waitForTimeout(500);
    await page.setViewportSize({ width: 1920, height: 1080 }); await page.waitForTimeout(500);
    const cut = await alpha(page, ...far); await D(page, (d) => d._undoOne());
    ok(turn, (await alpha(page, ...far)) > 200, { beforeUndo: cut }); await shut(page); });

  // the paint pot at the wall's size: the picture is centred on a much wider paper, so a ground line must reach the paper's edges
  const pic = async (page, id) => {
    await page.evaluate((id) => { const d = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle'); d._choosePage(id); d._fill = true; d._ink = '#e63946'; }, id); await page.waitForTimeout(200);
    const b = await pad(page), k = Math.min(b.w / 400, b.h / 300) * 0.92, ox = b.x + (b.w - 400 * k) / 2, oy = b.y + (b.h - 300 * k) / 2;
    return { at: (x, y) => [ox + x * k, oy + y * k] }; };
  // painted pixels in the rows of the paper below screen y (under the ground line, across the whole paper)
  const below = (page, y) => page.evaluate((y) => { const c = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle').shadowRoot.querySelector('canvas.paint'), r = c.getBoundingClientRect(), row = Math.ceil((y - r.y) * c.height / r.height), v = c.getContext('2d').getImageData(0, row, c.width, c.height - row).data; let n = 0; for (let i = 3; i < v.length; i += 4) if (v[i] > 0) n++; return n; }, y);
  const painted = (page) => D(page, (d) => { const c = d._canvas, v = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < v.length; i += 4) if (v[i] > 0) n++; return Math.round(1000 * n / (v.length / 4)) / 10; });
  // (the plan said under 60 %; with the ground running edge to edge the sky itself is 60 to 71 % of the paper: nothing below the line is the test, 75 % a backstop)
  for (const [id, name, ground] of [['house', 'House', 260], ['dino', 'Dinosaur', 262], ['truck', 'Truck', 246]]) {
    const L = `batch 20: ${name} at 1920 x 1080: the pot in the sky at (30, 30) paints nothing below the ground line across the whole paper (under 75 %), and not (30, 290)`;
    await step(L, async () => { const page = await open('look=glass&page=doodle'); const p = await pic(page, id);
      await page.mouse.click(...p.at(30, 30)); await page.waitForTimeout(150);
      const r = { pct: await painted(page), under: await below(page, p.at(0, ground + 6)[1]), sky: await alpha(page, ...p.at(30, 30)), ground: await alpha(page, ...p.at(30, 290)) };
      ok(L, r.sky === 255 && r.under === 0 && r.pct < 75 && r.ground === 0, r); await shut(page); }); }
  const chim = 'batch 20: House: the pot inside the chimney at (267, 80) changes under 1 % of the paper, and a tap in the sky leaves the chimney unpainted';
  await step(chim, async () => { const page = await open('look=glass&page=doodle'); const p = await pic(page, 'house');
    await page.mouse.click(...p.at(267, 80)); await page.waitForTimeout(150); const inside = { pct: await painted(page), px: await alpha(page, ...p.at(267, 80)) };
    await D(page, (d) => d._undoOne()); await page.mouse.click(...p.at(30, 30)); await page.waitForTimeout(150);
    const after = { sky: await alpha(page, ...p.at(30, 30)), chimney: await alpha(page, ...p.at(267, 80)) };
    ok(chim, inside.px === 255 && inside.pct < 1 && after.sky === 255 && after.chimney === 0, { inside, after }); await shut(page); });
  // (the plan's tap went in the gap under a foot; once he stands on the line there is none, so the tap goes between two feet, just above it)
  const foot = 'batch 20: Dinosaur: the pot between two feet, just above the line at (160, 257), fills under 1 % of the paper';
  await step(foot, async () => { const page = await open('look=glass&page=doodle'); const p = await pic(page, 'dino');
    await page.mouse.click(...p.at(160, 257)); await page.waitForTimeout(150);
    const r = { pct: await painted(page), px: await alpha(page, ...p.at(160, 257)) }; ok(foot, r.px === 255 && r.pct < 1, r); await shut(page); });
}
// ---- end batch 20 ----

// ---- batch 21 (0.38.82): a drawing is not lost when the page is left ----
{ const step = async (name, f) => { try { await f(); } catch (e) { ok(name, false, String(e).slice(0, 200)); } };
  const alpha = async (page, x, y) => (await px(page, x, y))[3];
  // a point drawn while the pad was at b, read where the pad is now (the header can change between, and move the pad a few px)
  const kept = async (page, b, x, y) => { const n = await pad(page); return alpha(page, n.x + (x - b.x), n.y + (y - b.y)); };
  const nav = async (page, id) => { await page.locator(`family-hub-card nav.dock [data-nav="${id}"]`).click(); await page.waitForTimeout(500); };
  const leaveAndBack = async (page) => { await nav(page, 'calendar'); await nav(page, 'pencil'); await page.waitForTimeout(300); };
  // the youngest's route: his page, then the planner, then Doodle (the first place after his page: the low layout)
  const fromHim = async (page) => { await card(page, (c) => { c._kid = c._config.kids.findIndex((k) => k.mode === 'picture'); c._page = 'kid'; }); await page.waitForTimeout(400); await card(page, (c) => { c._page = 'planner'; }); await page.waitForTimeout(400); await nav(page, 'pencil'); await page.waitForTimeout(300); };
  const count = (page) => D(page, (d) => (d._gone ?? 0) + d._strokes.filter(Boolean).length);
  const dabAt = (b, i) => { const j = i - 2, col = j % 24, row = Math.floor(j / 24); return [b.x + b.w * (0.04 + col * 0.038), b.y + b.h * (0.2 + row * 0.036)]; };
  const drawMany = async (page, b, n, { bar = true } = {}) => {
    await D(page, (d) => { d._pen = 'marker'; d._ink = '#1d1d1f'; d._size = 6; });
    for (let i = 1; i <= n; i++) {
      if (i === 1 && bar) { await D(page, (d) => { d._size = 22; }); await line(page, b.x + b.w * 0.04, b.y + b.h * 0.07, b.x + b.w * 0.30, b.y + b.h * 0.07); await D(page, (d) => { d._size = 6; }); }
      else { const [x, y] = dabAt(b, bar ? i : i + 1); for (let t = 0; t < 2; t++) { const n0 = await D(page, (d) => (d._gone ?? 0) + d._strokes.length); await page.mouse.click(x, y); if (await D(page, (d) => (d._gone ?? 0) + d._strokes.length) > n0) break; } }
    }
    await page.waitForTimeout(400);
  };
  const share = (page) => D(page, (d) => { const c = d._canvas, v = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < v.length; i += 4) if (v[i] > 0) n++; return Math.round(10000 * n / (v.length / 4)) / 100; });
  const picAt = async (page, x, y) => { const b = await pad(page), k = Math.min(b.w / 400, b.h / 300) * 0.92; return [b.x + (b.w - 400 * k) / 2 + x * k, b.y + (b.h - 300 * k) / 2 + y * k]; };

  const L1 = 'batch 21: one stroke, the dock\'s Planner, then Doodle: one stroke is in the list and the paper is not blank';
  await step(L1, async () => { const page = await open('look=glass&page=doodle'); const b = await pad(page); const y = b.y + b.h * 0.4;
    await D(page, (d) => { d._size = 22; }); await line(page, b.x + b.w * 0.2, y, b.x + b.w * 0.5, y); const was = await D(page, (d) => d._canvas.toDataURL()), inked = await share(page);
    await leaveAndBack(page); const r = { page: await card(page, (c) => c._page), n: await count(page), inked, now: await share(page), same: await D(page, (d) => d._canvas.toDataURL()) === was, blank: await D(page, (d) => d._blank) };
    ok(L1, r.page === 'doodle' && r.n === 1 && inked > 0.5 && r.same && r.blank === false, r); await shut(page); });

  const L2 = 'batch 21: 405 marks (the first a bar), the dock\'s Planner, Doodle, Undo: the bar\'s pixel is unchanged and only the 405th has gone';
  await step(L2, async () => { const page = await open('look=glass&page=doodle'); const b = await pad(page);
    await drawMany(page, b, 405); const bar = [b.x + b.w * 0.17, b.y + b.h * 0.07], before = await px(page, ...bar);
    await leaveAndBack(page); await D(page, (d) => d._undoOne());
    const r = { bar: await px(page, ...bar), before, last: await alpha(page, ...dabAt(b, 405)), prev: await alpha(page, ...dabAt(b, 404)), n: await count(page) };
    ok(L2, r.bar.join() === before.join() && before[3] > 200 && r.last === 0 && r.prev > 200 && r.n === 404, r); await shut(page); });

  const L4 = 'batch 21: opened from the youngest\'s page at the wall, the low tool row ends at least 73 screen px (20 mm) above the dock';
  await step(L4, async () => { const page = await open('look=glass&page=planner'); await fromHim(page);
    const r = await page.evaluate(() => { const c = document.querySelector('family-hub-card'), d = c.shadowRoot.querySelector('fh-doodle'); return { low: d.hasAttribute('low'), tools: Math.round(d.shadowRoot.querySelector('.brushes').getBoundingClientRect().bottom), dock: Math.round(c.shadowRoot.querySelector('nav.dock').getBoundingClientRect().top) }; });
    ok(L4, r.low && r.dock - r.tools >= 73, { ...r, gap: r.dock - r.tools }); await shut(page); });

  const L5 = 'batch 21: after leaving and coming back, an untouched pixel of the paint layer is see-through, a rubbed patch shows the paper, and the stroke round it is still there';
  await step(L5, async () => { const page = await open('look=glass&page=doodle'); const b = await pad(page); const y = b.y + b.h * 0.5;
    await D(page, (d) => { d._size = 40; d._ink = '#e63946'; }); await line(page, b.x + b.w * 0.2, y, b.x + b.w * 0.6, y);
    await D(page, (d) => { d._erase = true; d._size = 22; }); await line(page, b.x + b.w * 0.39, y - 30, b.x + b.w * 0.39, y + 30); await D(page, (d) => { d._erase = false; });
    await leaveAndBack(page);
    const r = { clear: await kept(page, b, b.x + b.w * 0.8, b.y + b.h * 0.2), rubbed: await kept(page, b, b.x + b.w * 0.39, y), stroke: await kept(page, b, b.x + b.w * 0.25, y) };
    ok(L5, r.clear === 0 && r.rubbed === 0 && r.stroke === 255, r); await shut(page); });

  const L5b = 'batch 21: on a colouring page, one tap of the pot fills the same share of the paper after leaving and coming back as before, within 1 %';
  await step(L5b, async () => { const page = await open('look=glass&page=doodle');
    await D(page, (d) => { d._choosePage('house'); d._fill = true; d._ink = '#e63946'; }); await page.waitForTimeout(200);
    const at = await picAt(page, 30, 30); await page.mouse.click(...at); await page.waitForTimeout(150); const first = await share(page);
    await D(page, (d) => d._undoOne()); await leaveAndBack(page); await D(page, (d) => { d._fill = true; });
    await page.mouse.click(...at); await page.waitForTimeout(150); const again = await share(page);
    ok(L5b, first > 5 && Math.abs(first - again) <= 1, { first, again }); await shut(page); });

  const L5c = 'batch 21: 300 marks and five pot fills on the chalkboard: after leaving and coming back, see-through is see-through, a rubbed patch shows the paper, and the pot fills the same share within 1 %';
  await step(L5c, async () => { const page = await open('look=glass&page=doodle'); const b = await pad(page);
    await D(page, (d) => d._choosePaper('chalk')); await page.waitForTimeout(200);
    const L = b.x + b.w * 0.3, R = b.x + b.w * 0.6, T = b.y + b.h * 0.67, B = b.y + b.h * 0.77;
    await D(page, (d) => { d._ink = '#ffffff'; d._size = 10; }); await line(page, L, T, R, T); await line(page, R, T, R, B); await line(page, R, B, L, B); await line(page, L, B, L, T);
    await drawMany(page, b, 296, { bar: false });
    for (const ink of ['#e63946', '#118ab2', '#06d6a0', '#ffd166', '#8338ec']) { await page.evaluate((ink) => { const d = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle'); d._fill = true; d._ink = ink; }, ink); await page.mouse.click((L + R) / 2, (T + B) / 2); await page.waitForTimeout(80); }
    await D(page, (d) => { d._fill = false; d._erase = true; d._size = 22; }); await line(page, b.x + b.w * 0.04, b.y + b.h * 0.2 - 10, b.x + b.w * 0.04, b.y + b.h * 0.2 + 10); await D(page, (d) => { d._erase = false; });
    const n0 = await count(page);
    await page.evaluate(() => { document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle')._ink = '#ef476f'; }); await D(page, (d) => { d._fill = true; });
    await page.mouse.click((L + R) / 2, (T + B) / 2); await page.waitForTimeout(100); const first = await share(page); await D(page, (d) => d._undoOne());
    await leaveAndBack(page);
    await page.evaluate(() => { const d = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle'); d._fill = true; d._ink = '#ef476f'; });
    await page.mouse.click((L + R) / 2, (T + B) / 2); await page.waitForTimeout(100); const again = await share(page);
    const r = { n0, paper: await D(page, (d) => d._paper), clear: await alpha(page, b.x + b.w * 0.97, b.y + b.h * 0.5), rubbed: await alpha(page, b.x + b.w * 0.04, b.y + b.h * 0.2), first, again };
    ok(L5c, n0 >= 300 && r.paper === 'chalk' && r.clear === 0 && r.rubbed === 0 && first > 0.5 && Math.abs(first - again) <= 1, r); await shut(page); });

  // carried between the two layouts: the paper keeps its own size and shape, shown whole; the tools are where the route's layout puts them
  // (a page arrives with its cards rising for about half a second: let every running animation finish before the pens are measured)
  const still = (page) => page.evaluate(() => { const walk = (r) => { r.getAnimations?.().forEach((a) => { try { a.finish(); } catch { /* endless */ } }); r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); }); }; walk(document); });
  const pens = async (page) => { await page.waitForTimeout(300); await still(page); return page.evaluate(() => [...document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle').shadowRoot.querySelectorAll('.pen')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })); };
  const paper = (page) => D(page, (d) => { const c = d._canvas, r = c.getBoundingClientRect(), p = d.shadowRoot.querySelector('.pad').getBoundingClientRect(); return { cw: c.width, ch: c.height, shown: r.width / r.height, drawn: c.width / c.height, inside: r.left >= p.left - 1 && r.right <= p.right + 1 && r.top >= p.top - 1 && r.bottom <= p.bottom + 1 }; });
  const dropAt = async (page, x, y) => { const before = await D(page, (d) => d._canvas.toDataURL()); const n0 = await count(page); await page.mouse.click(x, y); await page.waitForTimeout(100);
    const c = await page.evaluate(([x, y]) => { const d = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle'), cv = d._canvas, r = cv.getBoundingClientRect(), v = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let sx = 0, sy = 0, n = 0;
      for (let i = 0; i < v.length; i += 4) if (v[i + 3] > 0 && v[i] > 200 && v[i + 1] < 120) { const k = i / 4; sx += k % cv.width; sy += Math.floor(k / cv.width); n++; }
      return n ? Math.round(Math.hypot(r.x + (sx / n) * r.width / cv.width - x, r.y + (sy / n) * r.height / cv.height - y) * 10) / 10 : null; }, [x, y]);
    await D(page, (d) => d._undoOne()); return { off: c, n: [n0, await count(page)], undone: await D(page, (d) => d._canvas.toDataURL()) === before }; };
  for (const [way, there, back] of [['the ordinary layout to the low one', 'ord', 'low'], ['the low layout to the ordinary one', 'low', 'ord']]) {
    const L6 = `batch 21: a drawing carried from ${way}: the route's layout is set with every pen where it puts them, the paper keeps its shape (within 2 %) whole on the easel, a dab lands under the finger (4 px), and one Undo takes only that dab`;
    await step(L6, async () => {
      const ref = await open('look=glass&page=planner'); if (back === 'low') await fromHim(ref); else { await nav(ref, 'pencil'); } const want = await pens(ref); await shut(ref);
      const page = await open('look=glass&page=planner'); if (there === 'low') await fromHim(page); else await nav(page, 'pencil');
      const b = await pad(page); await D(page, (d) => { d._size = 22; d._ink = '#1d1d1f'; }); await line(page, b.x + b.w * 0.2, b.y + b.h * 0.3, b.x + b.w * 0.6, b.y + b.h * 0.6);
      const was = await paper(page);
      if (back === 'low') { await nav(page, 'calendar'); await fromHim(page); } else { await nav(page, 'calendar'); await nav(page, 'pencil'); await nav(page, 'calendar'); await nav(page, 'pencil'); }
      const low = await D(page, (d) => d.hasAttribute('low')), now = await paper(page), got = await pens(page);
      const moved = Math.max(0, ...got.map((p, i) => Math.hypot(p[0] - (want[i]?.[0] ?? 1e4), p[1] - (want[i]?.[1] ?? 1e4))));
      const b2 = await pad(page); await D(page, (d) => { d._ink = '#e63946'; d._size = 10; d._pen = 'marker'; });
      const dab = await dropAt(page, b2.x + b2.w * 0.8, b2.y + b2.h * 0.2);
      const r = { low, want: back, pens: got.length, moved, was: { w: was.cw, h: was.ch }, now: { w: now.cw, h: now.ch, shown: Math.round(now.shown * 1000) / 1000, inside: now.inside }, dab };
      ok(L6, low === (back === 'low') && got.length === want.length && moved <= 1 && Math.abs(now.shown / was.drawn - 1) <= 0.02 && now.inside && now.cw === was.cw && now.ch === was.ch && dab.off !== null && dab.off <= 4 && dab.n[1] === dab.n[0] && dab.undone, r);
      await shut(page); }); }

  const L8 = 'batch 21 (a guard on main): a kept drawing is dropped at a new day: drawn on Tuesday evening, Doodle opened on Wednesday morning is blank';
  await step(L8, async () => { const page = await open('look=glass&page=doodle', { time: '19:50' }); const b = await pad(page); const y = b.y + b.h * 0.4;
    await D(page, (d) => { d._size = 22; }); await line(page, b.x + b.w * 0.2, y, b.x + b.w * 0.5, y); await nav(page, 'calendar');
    await page.clock.setSystemTime(new Date('2026-11-11T07:40:00+08:00')); await page.waitForTimeout(300); await nav(page, 'pencil');
    const r = { n: await count(page), px: await kept(page, b, b.x + b.w * 0.35, y), blank: await D(page, (d) => d._blank) };
    ok(L8, r.n === 0 && r.px === 0 && r.blank, r); await shut(page); });

  const L10 = 'batch 21: left untouched, the panel goes home after three minutes (not 30 s), and Doodle opened again shows the drawing';
  await step(L10, async () => { const page = await open('look=glass&page=doodle&home=30');
    await card(page, (c) => { for (const [id, x] of Object.entries(c.hass.states)) if (id.startsWith('media_player.') && x.state === 'playing') x.state = 'paused'; c.hass = { ...c.hass }; }); await page.waitForTimeout(600); // the header settles once nothing plays
    const b = await pad(page); const y = b.y + b.h * 0.4;
    await D(page, (d) => { d._size = 22; }); await line(page, b.x + b.w * 0.2, y, b.x + b.w * 0.5, y); const was = await D(page, (d) => d._canvas.toDataURL()), inked = await share(page);
    await ahead(page, '01:00'); const at60 = await card(page, (c) => c._page);
    await ahead(page, '02:10'); const at190 = await card(page, (c) => c._page);
    await nav(page, 'pencil'); const r = { at60, at190, n: await count(page), inked, same: await D(page, (d) => d._canvas.toDataURL()) === was };
    ok(L10, at60 === 'doodle' && at190 === 'planner' && r.n === 1 && inked > 0.5 && r.same, r); await shut(page); });

  // (the break-it review) what was open is closed, a cleared paper is not kept, midnight under a finger, the fridge and the signature
  const L11 = 'batch 21: left with Watch it running and the stamp tray open: back on Doodle nothing is open over the paper and the picture is whole, as it was';
  await step(L11, async () => { const page = await open('look=glass&page=doodle'); const b = await pad(page);
    await drawMany(page, b, 30, { bar: false }); const was = await D(page, (d) => d._canvas.toDataURL());
    await D(page, (d) => { d._watch(); d._stampTray = true; }); await page.waitForTimeout(150);
    await nav(page, 'calendar'); await nav(page, 'pencil');
    const r = await D(page, (d) => ({ replay: d._replay, open: d.shadowRoot.querySelectorAll('.view').length, same: d._canvas.toDataURL() }));
    ok(L11, !r.replay && r.open === 0 && r.same === was, { replay: r.replay, open: r.open, same: r.same === was }); await shut(page); });

  const L12 = 'batch 21 (a guard on main): a paper cleared and left keeps nothing: opened from the youngest\'s page it is a fresh page in the low layout (the paper fills the pad, the mirror off, Clear\'s Undo gone)';
  await step(L12, async () => { const page = await open('look=glass&page=planner'); await nav(page, 'pencil'); const b = await pad(page);
    await D(page, (d) => { d._size = 22; d._mirror = 1; }); await line(page, b.x + b.w * 0.1, b.y + b.h * 0.4, b.x + b.w * 0.3, b.y + b.h * 0.4); await D(page, (d) => d._clear());
    await nav(page, 'calendar'); await fromHim(page);
    const r = await D(page, (d) => { const c = d._canvas, p = d.shadowRoot.querySelector('.pad'); return { low: d.hasAttribute('low'), framed: p.hasAttribute('data-framed'), fills: c.width === Math.round(p.clientWidth * (devicePixelRatio || 1)), mirror: d._mirror, marks: d._strokes.length }; });
    ok(L12, r.low && !r.framed && r.fills && !r.mirror && r.marks === 0, r); await shut(page); });

  const L13 = 'batch 21 (a guard on main): a drawing made just before midnight is not taken away under the finger as the day changes; opened again after midnight it is gone';
  await step(L13, async () => { const page = await open('look=glass&page=doodle', { time: '23:59' }); const b = await pad(page);
    await D(page, (d) => { d._size = 22; }); await line(page, b.x + b.w * 0.2, b.y + b.h * 0.4, b.x + b.w * 0.5, b.y + b.h * 0.4);
    await page.evaluate(() => { window.__dd = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle'); });
    await page.clock.runFor(70_000); await page.waitForTimeout(300);
    const on = await page.evaluate(() => { const d = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-doodle'); return { same: d === window.__dd, n: (d._gone ?? 0) + d._strokes.length, day: new Date().getDate() }; });
    await nav(page, 'calendar'); await nav(page, 'pencil'); const after = await count(page);
    ok(L13, on.day === 11 && on.same && on.n === 1 && after === 0, { on, after }); await shut(page); });

  const L14 = 'batch 21: the drawing comes back, the fridge is read again on a later visit (a picture stuck up from another screen shows) and "Who drew it?" is asked again (those two halves are guards on main)';
  await step(L14, async () => { const page = await open('look=glass&page=doodle'); const b = await pad(page);
    await D(page, (d) => { d._size = 22; d._artist = d.artists[0]; }); await line(page, b.x + b.w * 0.2, b.y + b.h * 0.4, b.x + b.w * 0.5, b.y + b.h * 0.4);
    await nav(page, 'calendar');
    await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('family-hub-fridge') ?? '[]'); l.unshift({ title: 'doodle-20261110-162500', url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' }); localStorage.setItem('family-hub-fridge', JSON.stringify(l)); });
    await nav(page, 'pencil'); await page.waitForTimeout(400);
    const r = await D(page, (d) => ({ seen: d._pics.some((p) => p.title === 'doodle-20261110-162500'), artist: d._artist, n: (d._gone ?? 0) + d._strokes.length }));
    ok(L14, r.seen && r.artist === '' && r.n === 1, r); await shut(page); });
}
// ---- end batch 21 ----

console.log(`\nerrors: ${errs.length ? errs.join(' | ') : 'none'}`);
console.log(`\n${pass} passed${fails.length ? `, ${fails.length} FAILED` : ''}`);
await browser.close(); srv.close(); process.exit(fails.length ? 1 : 0);
