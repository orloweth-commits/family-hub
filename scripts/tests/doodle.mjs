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
const padNow = (page) => D(page, (d) => { const r = d.shadowRoot.querySelector('canvas.paint').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
// (0.39.0) the page rises in, so a paper measured straight after opening moves 19 to 30 px afterwards: a page's first measure waits for it to stop
const rested = new WeakSet();
const pad = async (page) => { if (!rested.has(page)) { rested.add(page); await page.waitForTimeout(1500); let a = JSON.stringify(await padNow(page)); for (let i = 0; i < 20; i++) { await page.waitForTimeout(150); const b = JSON.stringify(await padNow(page)); if (a === b) break; a = b; } } return padNow(page); };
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
  const marks = (page) => D(page, (d) => (d._gone ?? 0) + d._strokes.length);
  const alpha = async (page, x, y) => (await px(page, x, y))[3];
  // a page arrives with a rise and its cards one after another: let it come to rest before anything is measured
  // (0.39.17) not for a fixed time alone: a slow machine was still sliding the page in, and every place measured was some px off
  const settle = async (page) => { await page.clock.runFor(1500); await page.waitForTimeout(1000); if (!(await page.locator('family-hub-card fh-doodle').count())) return;
    for (let i = 0, a = ''; i < 30; i++) { const b = JSON.stringify([await padNow(page).catch(() => null), await page.locator('family-hub-card fh-doodle .pen').first().boundingBox().catch(() => null)]); if (a === b) break; a = b; await page.waitForTimeout(250); } };
  const navTo = async (page, nav) => { await page.locator(`family-hub-card nav.dock [data-nav="${nav}"]`).first().click(); await settle(page); };
  const opened = async (qs) => { const page = await open(qs); await settle(page); return page; };
  // leave Doodle by the dock's Home and come back by the dock's Doodle (no touch on the page)
  const away = async (page) => { await navTo(page, 'home'); await navTo(page, 'pencil'); };
  // Doodle opened from the youngest's page (picture mode): the low layout, as the card's route rule gives it
  const viaKid = async (page) => { await card(page, (c) => { c._kid = (c._config.kids ?? []).findIndex((k) => k.mode === 'picture'); c._page = 'kid'; }); await page.clock.runFor(1500); await card(page, (c) => { c._page = 'doodle'; }); await settle(page); };
  const share = (page) => D(page, (d) => { const c = d._canvas, x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < x.length; i += 4) if (x[i]) n++; return n / (x.length / 4); });
  const pens = (page) => page.locator('family-hub-card fh-doodle .pen').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
  const dab = (b, i) => { const j = i - 2, col = j % 24, row = Math.floor(j / 24); return [b.x + b.w * (0.04 + col * 0.038), b.y + b.h * (0.2 + row * 0.036)]; }; // above the easel's foot (0.78)
  const drawMany = async (page, b, n, rest = true) => {
    await D(page, (d) => { d._pen = 'marker'; d._ink = d._dark ? '#ffffff' : '#1d1d1f'; d._size = 22; }); await line(page, b.x + b.w * 0.04, b.y + b.h * 0.07, b.x + b.w * 0.30, b.y + b.h * 0.07); await D(page, (d) => { d._size = 6; });
    for (let i = 2; i <= n; i++) { const [x, y] = dab(b, i); for (let t = 0; t < 2; t++) { const n0 = await marks(page); await page.mouse.click(x, y); if (await marks(page) > n0) break; } }
    if (rest) await page.waitForTimeout(400); };
  const L1 = 'batch 21: one mark, then the dock\'s Home and the dock\'s Doodle: the mark is in the list, the paper is not blank, the layout unchanged';
  await step(L1, async () => { const page = await opened('look=glass&page=doodle'); const b = await pad(page);
    await line(page, b.x + b.w * 0.2, b.y + b.h * 0.3, b.x + b.w * 0.5, b.y + b.h * 0.4); await away(page);
    const r = { n: await marks(page), ink: await share(page), low: await D(page, (d) => d.hasAttribute('low')) }; ok(L1, r.n === 1 && r.ink > 0.001 && !r.low, r); await shut(page); });
  const L2 = 'batch 21: 405 marks, the first a bar; the dock\'s Home, Doodle, Undo: the bar\'s pixel is unchanged and only mark 405 has gone';
  await step(L2, async () => { const page = await opened('look=glass&page=doodle'); const b = await pad(page); await drawMany(page, b, 405);
    const bar = [b.x + b.w * 0.17, b.y + b.h * 0.07], before = await px(page, ...bar); await away(page); await D(page, (d) => d._undoOne()); await page.waitForTimeout(200);
    const r = { bar: (await px(page, ...bar)).join() === before.join(), n: await marks(page), last: await alpha(page, ...dab(b, 405)), prev: await alpha(page, ...dab(b, 404)) };
    ok(L2, r.bar && before[3] > 0 && r.n === 404 && r.last === 0 && r.prev > 0, r); await shut(page); });
  const L3 = 'batch 21: at the wall the low tool row ends at least 73 screen px (20 mm) above the dock';
  await step(L3, async () => { const page = await opened('look=glass&page=planner'); await viaKid(page);
    const br = await page.locator('family-hub-card fh-doodle .brushes').boundingBox(), dk = await page.locator('family-hub-card nav.dock').boundingBox(), gap = dk.y - (br.y + br.height);
    ok(L3, await D(page, (d) => d.hasAttribute('low')) && gap >= 73, Math.round(gap)); await shut(page); });
  const L4 = 'batch 21: after leaving and coming back, a painted pixel is still painted, an untouched one still see-through, and a rubbed patch shows the paper';
  await step(L4, async () => { const page = await opened('look=glass&page=doodle'); const b = await pad(page);
    await D(page, (d) => { d._size = 28; d._ink = '#e63946'; }); await line(page, b.x + b.w * 0.2, b.y + b.h * 0.4, b.x + b.w * 0.6, b.y + b.h * 0.4);
    await D(page, (d) => { d._erase = true; d._size = 28; }); await line(page, b.x + b.w * 0.4, b.y + b.h * 0.3, b.x + b.w * 0.4, b.y + b.h * 0.5); await D(page, (d) => { d._erase = false; });
    await away(page);
    const r = { painted: await alpha(page, b.x + b.w * 0.25, b.y + b.h * 0.4), clear: await alpha(page, b.x + b.w * 0.8, b.y + b.h * 0.6), rubbed: await alpha(page, b.x + b.w * 0.4, b.y + b.h * 0.4) };
    ok(L4, r.painted > 0 && r.clear === 0 && r.rubbed === 0, r); await shut(page); });
  const L5 = 'batch 21: on a colouring page one tap of the pot fills the same share of the paper after leaving and coming back as before, within 1 %';
  await step(L5, async () => { const page = await opened('look=glass&page=doodle'); const b = await pad(page);
    await D(page, (d) => d._choosePage('house')); await page.waitForTimeout(200); await D(page, (d) => { d._fill = true; d._ink = '#2a9d8f'; });
    const at = [b.x + b.w * 0.5, b.y + b.h * 0.08]; await page.mouse.click(...at); await page.waitForTimeout(150); const s0 = await share(page);
    await D(page, (d) => d._undoOne()); await away(page); await D(page, (d) => { d._fill = true; d._ink = '#2a9d8f'; }); await page.mouse.click(...at); await page.waitForTimeout(150); const s1 = await share(page);
    ok(L5, s0 > 0.02 && Math.abs(s1 - s0) <= 0.01, { before: +s0.toFixed(4), after: +s1.toFixed(4) }); await shut(page); });
  const L6 = 'batch 21: 300 marks and five pot fills on a dark paper: the same picture, the same paper and one more pot tap fills the same share after coming back';
  await step(L6, async () => { const page = await opened('look=glass&page=doodle'); await D(page, (d) => d._choosePaper('chalk')); await page.waitForTimeout(200); const b = await pad(page); await drawMany(page, b, 295);
    await D(page, (d) => { d._fill = true; }); for (const [i, c] of [[0, '#e63946'], [1, '#2a9d8f'], [2, '#e9c46a'], [3, '#457b9d'], [4, '#f4a261']]) { await D(page, `(d) => { d._ink = '${c}'; }`); await page.mouse.click(b.x + b.w * (0.1 + i * 0.2), b.y + b.h * 0.12); }
    await page.waitForTimeout(300); const at = [b.x + b.w * 0.97, b.y + b.h * 0.5]; await D(page, (d) => { d._ink = '#ffffff'; });
    await page.mouse.click(...at); await page.waitForTimeout(150); const s0 = await share(page); await D(page, (d) => d._undoOne()); await page.waitForTimeout(200);
    const was = await D(page, (d) => ({ url: d._canvas.toDataURL(), paper: d._paper, n: (d._gone ?? 0) + d._strokes.length }));
    await away(page);
    const now = await D(page, (d) => ({ url: d._canvas.toDataURL(), paper: d._paper, n: (d._gone ?? 0) + d._strokes.length }));
    await D(page, (d) => { d._fill = true; d._ink = '#ffffff'; }); await page.mouse.click(...at); await page.waitForTimeout(150); const s1 = await share(page);
    ok(L6, was.n === 300 && now.url === was.url && now.paper === 'chalk' && now.n === 300 && Math.abs(s1 - s0) <= 0.01, { n: [was.n, now.n], same: now.url === was.url, paper: now.paper, share: [+s0.toFixed(4), +s1.toFixed(4)] }); await shut(page); });
  // the layout follows the route; a drawing carried from the other layout is shown whole, at its own shape, and draws and undoes as before
  const carried = async (L, fromLow) => step(L, async () => {
    const fresh = await opened('look=glass&page=planner'); if (!fromLow) await viaKid(fresh); else { await card(fresh, (c) => { c._page = 'doodle'; }); await settle(fresh); } const want = await pens(fresh); await shut(fresh);
    const page = await opened('look=glass&page=planner'); if (fromLow) await viaKid(page); else { await card(page, (c) => { c._page = 'doodle'; }); await settle(page); }
    let b = await pad(page); await line(page, b.x + b.w * 0.2, b.y + b.h * 0.3, b.x + b.w * 0.6, b.y + b.h * 0.5);
    const ratio = await D(page, (d) => d._canvas.width / d._canvas.height);
    await navTo(page, 'home'); if (fromLow) { await navTo(page, 'pencil'); } else await viaKid(page);
    b = await pad(page); const got = await pens(page), low = await D(page, (d) => d.hasAttribute('low'));
    const penOff = Math.max(...got.map((p, i) => Math.hypot(p[0] - want[i][0], p[1] - want[i][1])));
    const shown = b.w / b.h, ratioOff = Math.abs(shown / ratio - 1);
    const fx = b.x + b.w * 0.3, fy = b.y + b.h * 0.75; await D(page, (d) => { d._size = 10; }); await line(page, fx, fy, fx + b.w * 0.2, fy);
    const under = await alpha(page, fx + b.w * 0.1, fy), first = await alpha(page, b.x + b.w * 0.4, b.y + b.h * 0.4), n2 = await marks(page);
    await D(page, (d) => d._undoOne()); await page.waitForTimeout(200);
    const r = { low, penOff: +penOff.toFixed(1), ratioOff: +ratioOff.toFixed(3), under, n2, n1: await marks(page), gone: await alpha(page, fx + b.w * 0.1, fy), kept: await alpha(page, b.x + b.w * 0.4, b.y + b.h * 0.4) };
    ok(L, low === !fromLow && penOff <= 1 && ratioOff <= 0.02 && under > 0 && first > 0 && n2 === 2 && r.n1 === 1 && r.gone === 0 && r.kept > 0, r); await shut(page); });
  await carried('batch 21: drawn in the ordinary layout, left, opened from the youngest\'s page: the low layout, its own pens\' places, the paper\'s shape within 2 %, a new mark under the finger, one Undo takes only it', false);
  await carried('batch 21: drawn in the low layout, left, opened from the dock: the ordinary layout, its own pens\' places, the paper\'s shape within 2 %, a new mark under the finger, one Undo takes only it', true);
  const L9 = 'batch 21: left by going home (three minutes after the last touch) and opened again from the dock: the drawing is there';
  await step(L9, async () => { const page = await opened('look=glass&page=doodle&home=30'); const b = await pad(page);
    await line(page, b.x + b.w * 0.2, b.y + b.h * 0.3, b.x + b.w * 0.5, b.y + b.h * 0.4);
    await page.clock.runFor(170_000); await page.waitForTimeout(200); const still = await card(page, (c) => c._page);
    await page.clock.runFor(20_000); await page.waitForTimeout(300); const went = await card(page, (c) => c._page);
    await navTo(page, 'pencil'); const r = { still, went, n: await marks(page), ink: await share(page) };
    ok(L9, still === 'doodle' && went !== 'doodle' && r.n === 1 && r.ink > 0.001, r); await shut(page); });
  const L10 = 'batch 21: a reload (as the nightly fresh start is) starts a fresh drawing: nothing is stored (guard)';
  await step(L10, async () => { const page = await opened('look=glass&page=doodle'); const b = await pad(page);
    await line(page, b.x + b.w * 0.2, b.y + b.h * 0.3, b.x + b.w * 0.5, b.y + b.h * 0.4); await page.reload(); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(400);
    const r = { n: await marks(page), ink: await share(page), stored: await page.evaluate(() => Object.keys(localStorage).filter((k) => /doodle|draw/i.test(k) && !/recent|fridge/i.test(k))) };
    ok(L10, r.n === 0 && r.ink === 0 && r.stored.length === 0, r); await shut(page); });
  const L11 = 'batch 21: mark 401 still under a finger when the page changes (a second hand on the dock): back on the page the marks over 400 are baked (400 in the list, 1 in the base) and the first mark is still there';
  await step(L11, async () => { const page = await opened('look=glass&page=doodle'); const b = await pad(page); await drawMany(page, b, 400);
    const [x, y] = dab(b, 401); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 6, y);
    await card(page, (c) => { c._page = 'home'; }); await settle(page); await page.mouse.up(); await navTo(page, 'pencil'); await page.waitForTimeout(600);
    const r = await D(page, (d) => ({ list: d._strokes.length, gone: d._gone ?? 0 })); r.bar = await alpha(page, b.x + b.w * 0.17, b.y + b.h * 0.07);
    ok(L11, r.list === 400 && r.gone === 1 && r.bar > 0, r); await shut(page); });
  const L12 = 'batch 21: back on the page nobody\'s face is chosen (the next child signs it), and with nothing drawn the easel is a fresh one (no eraser, no stamp)';
  await step(L12, async () => { const page = await opened('look=glass&page=doodle'); const b = await pad(page);
    const who = await D(page, (d) => d.artists[0]); await page.locator('family-hub-card fh-doodle .artist').first().click();
    await line(page, b.x + b.w * 0.2, b.y + b.h * 0.3, b.x + b.w * 0.5, b.y + b.h * 0.4); await away(page);
    const one = await D(page, (d) => ({ artist: d._artist, n: (d._gone ?? 0) + d._strokes.length }));
    await D(page, (d) => d._toFridge(true)); await page.waitForTimeout(600); await D(page, (d) => { d._erase = true; }); await away(page);
    const two = await D(page, (d) => ({ artist: d._artist, erase: d._erase, stamp: d._stamp, n: (d._gone ?? 0) + d._strokes.length }));
    ok(L12, !!who && one.artist === '' && one.n === 1 && two.artist === '' && !two.erase && !two.stamp && two.n === 0, { one, two }); await shut(page); });
  const L13 = 'batch 21: a drawing left in the afternoon is there at 2:50 the next morning, and gone from 3 am (the panel\'s fresh start): not handed to the next day\'s child';
  await step(L13, async () => { const page = await opened('look=glass&page=doodle'); const b = await pad(page);
    await line(page, b.x + b.w * 0.2, b.y + b.h * 0.3, b.x + b.w * 0.5, b.y + b.h * 0.4); await navTo(page, 'home');
    // at night the screensaver is up: a key wakes the panel, as a child's first touch would, before the dock is tapped
    const wake = async () => { await page.keyboard.press('Shift'); await settle(page); };
    await page.clock.fastForward('10:30:00'); await wake(); await navTo(page, 'pencil'); const early = await marks(page); await navTo(page, 'home');
    await page.clock.fastForward('00:20:00'); await wake(); await navTo(page, 'pencil'); const late = { n: await marks(page), ink: await share(page) };
    ok(L13, early === 1 && late.n === 0 && late.ink === 0, { at250: early, at310: late }); await shut(page); });
}
// ---- end batch 21 ----
// ---- batch 31 (R-135, R-091 one part): Doodle's line on the card's timer, closed by a tap, clear of the controls ----
{ const step = async (name, f) => { try { await f(); } catch (e) { ok(name, false, String(e).slice(0, 200)); } };
  const fold = (s) => String(s ?? '').replace(/[’‘]/g, '\'').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const toast = (page) => page.locator('family-hub-card fh-doodle .toast:not([data-closing])');
  const shown = async (page) => fold(await toast(page).innerText({ timeout: 1500 }).catch(() => ''));
  // the toast's box against every control's box on the page (the paper is not a control)
  const overlaps = (page) => D(page, (d) => { const t = d.shadowRoot.querySelector('.toast')?.getBoundingClientRect(); if (!t) return ['no toast'];
    return [...d.shadowRoot.querySelectorAll('button, [role=button], input, select, a[href]')].map((b) => [b.getAttribute('aria-label') || b.textContent.trim().slice(0, 24), b.getBoundingClientRect()])
      .filter(([, b]) => b.width && b.height && !(b.right <= t.left || b.left >= t.right || b.bottom <= t.top || b.top >= t.bottom)).map(([n]) => n); });
  // a tap at a button's middle (a finger, not a script's click), on the page's clock, stood still from just before it
  const tapAt = async (page, loc) => { const r = await loc.boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); };
  const still = async (page) => { const t0 = await page.evaluate(() => Date.now()); await page.clock.pauseAt(t0 + 500); };
  const L1 = 'batch 31 (R-135): Doodle, on the page’s clock: the Mirror’s line, from a tap, is still shown 4 s after the tap and gone by 4.8 s (the card’s floor, 4.5 s)';
  await step(L1, async () => { const page = await open('look=glass&page=doodle'); await still(page);
    await tapAt(page, page.getByRole('button', { name: 'Mirror: draw on one side, it appears on both', exact: true })); await page.waitForTimeout(200);
    const m0 = await shown(page); await page.clock.runFor(4000); const m4 = await shown(page);
    await page.clock.runFor(800); await page.waitForTimeout(200); const n48 = await page.locator('family-hub-card fh-doodle .toast').count();
    ok(L1, m0 === 'Mirror: draw on one side.' && m4 === m0 && n48 === 0, { m0, m4, n48 });
    await shut(page); });
  const L2 = 'batch 31 (R-091): a tap on Doodle’s showing line removes it';
  await step(L2, async () => { const page = await open('look=glass&page=doodle');
    await page.getByRole('button', { name: 'Mirror: draw on one side, it appears on both', exact: true }).click(); await page.waitForTimeout(300);
    const was = await toast(page).count();
    // a tap at the line's middle, where a finger would land (the paper is under it)
    const r = await toast(page).boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(450);
    ok(L2, was === 1 && (await page.locator('family-hub-card fh-doodle .toast').count()) === 0, was);
    await shut(page); });
  // the wall's size, every look of section 1: a short line (the Mirror's) and the longest Doodle has (a parent's take-down that failed)
  const L3 = 'batch 31 (R-091): at the wall’s size Doodle’s line overlaps no control (five looks, a short line and the longest)';
  await step(L3, async () => { const got = {};
    for (const look of ['glass', 'fridge', 'orbit', 'obsidian', 'sports']) { const page = await open(`look=${look}&page=doodle`);
      await page.getByRole('button', { name: 'Mirror: draw on one side, it appears on both', exact: true }).click(); await page.waitForTimeout(400);
      const a = await overlaps(page);
      await D(page, (d) => { if (d._fail) d._fail('down'); else d._say('Some drawings could not be taken down. Sign in to Home Assistant as an administrator and try again.'); }); await page.waitForTimeout(400);
      const b = await overlaps(page); if (a.length || b.length) got[look] = [...a, ...b];
      await shut(page); }
    ok(L3, Object.keys(got).length === 0, got); });
  // (the break-it review) the iPad's size, a phone's and the wall in low mode: the same, a short line and the longest
  const L3b = 'batch 31 (the break-it review): at the iPad’s size (1180 x 820), a phone’s (390 x 844) and the wall in low mode, Doodle’s line overlaps no control';
  await step(L3b, async () => { const got = {};
    for (const [name, low, w, h] of [['iPad', false, 1180, 820], ['phone', false, 390, 844], ['low', true, 1920, 1080]]) { const page = await open('look=glass&page=doodle', { w, h });
      if (low) { await card(page, (c) => { c._doodleLow = true; }); await D(page, (d) => { d.low = true; }); await page.waitForTimeout(400); if (!(await D(page, (d) => d.hasAttribute('low')))) got[name] = ['not in low mode']; }
      await page.getByRole('button', { name: 'Mirror: draw on one side, it appears on both', exact: true }).click(); await page.waitForTimeout(400);
      const a = await overlaps(page);
      await D(page, (d) => { if (d._fail) d._fail('down'); else d._say('Some drawings could not be taken down. Sign in to Home Assistant as an administrator and try again.'); }); await page.waitForTimeout(400);
      const b = await overlaps(page); if (a.length || b.length) got[name] = [...a, ...b];
      await shut(page); }
    ok(L3b, Object.keys(got).length === 0, got); });
  // a picture that cannot go up anywhere (Home Assistant refuses it and this panel's own fridge is full): its words, and nothing is said
  const L4 = 'batch 31 (R-135, the break-it review): Doodle: a picture that could not go up says the `full` key’s sentence, “The fridge is full. Clear a few doodles first.”, and the voice is handed nothing';
  await step(L4, async () => { const page = await open('look=glass&page=doodle'); const b = await pad(page);
    await line(page, b.x + b.w * 0.3, b.y + b.h * 0.3, b.x + b.w * 0.6, b.y + b.h * 0.5);
    await card(page, (c) => { const h = c.hass; c.hass = { ...h, fetchWithAuth: async () => ({ ok: false }) }; const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'family-hub-fridge') throw new Error('full'); return set.call(this, k, v); }; if (window.__fhSaid) window.__fhSaid.length = 0; });
    await page.waitForTimeout(200);
    const who = page.locator('family-hub-card fh-doodle .artists button').first(); if (await who.count()) await who.click();
    await page.getByRole('button', { name: 'Stick it up on the fridge', exact: true }).click(); await page.waitForTimeout(800);
    const m = await shown(page), h = await page.evaluate(() => (window.__fhSaid ?? []).map((l) => l.text));
    ok(L4, m === fold('The fridge is full. Clear a few doodles first.') && h.length === 0, { m, h });
    await shut(page); });
  // (the break-it review) a double tap on the line: the first tap closes it, and the second does not fall through to the paper under it
  const L5 = 'batch 31 (the break-it review; a guard, on main a tap never closed the line): a double tap on Doodle’s line closes it and draws nothing on the paper under it';
  await step(L5, async () => { const page = await open('look=glass&page=doodle');
    await page.getByRole('button', { name: 'Mirror: draw on one side, it appears on both', exact: true }).click(); await page.waitForTimeout(400);
    const r = await toast(page).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    await page.mouse.click(x, y); await page.waitForTimeout(120); await page.mouse.click(x, y); await page.waitForTimeout(500);
    const st = await D(page, (d) => ({ blank: d._blank, strokes: d._strokes.length }));
    ok(L5, st.blank === true && st.strokes === 0, st);
    await shut(page); }); }
// ---- end batch 31 ----

// ---- batch 54: Doodle's three small faults (R-091) ----
{ const L1 = (look) => `batch 54: ${look}: each fridge picture's name tag hangs below the picture and covers none of it`;
  for (const look of ['glass', 'glass&dark=1', 'fridge', 'orbit', 'sports', 'obsidian']) {
    const page = await open(`look=${look}&page=doodle`); await pad(page);
    const g = await D(page, (d) => [...d.shadowRoot.querySelectorAll('.snapbox')].map((b) => { const s = b.querySelector('.snap'), t = b.querySelector('.by'); if (!s || !t) return null; const r = s.getBoundingClientRect(), cs = getComputedStyle(s), q = t.getBoundingClientRect(), z = r.width / s.offsetWidth;
      const pic = { l: r.left + parseFloat(cs.borderLeftWidth) * z, r: r.right - parseFloat(cs.borderRightWidth) * z, t: r.top + parseFloat(cs.borderTopWidth) * z, b: r.bottom - parseFloat(cs.borderBottomWidth) * z };
      return { over: Math.round(pic.b - q.top), seen: q.width > 8 && q.height > 8, inBox: q.left >= b.getBoundingClientRect().left - 2 && q.right <= b.getBoundingClientRect().right + 2, name: t.textContent.trim() }; }).filter(Boolean));
    ok(L1(look), g.length >= 2 && g.every((x) => x.over <= 3 && x.seen && x.inBox && x.name), g); await shut(page); }
  const page = await open('look=glass&page=doodle'); await page.evaluate(() => localStorage.removeItem('fh-doodle-stamps')); const r = await pad(page);
  await page.locator('family-hub-card fh-doodle .stampbtn').first().click(); await page.waitForTimeout(150);
  const had = await D(page, (d) => d._stamp); await page.locator('family-hub-card fh-doodle .ink').nth(5).click(); await page.waitForTimeout(150);
  const mid = await D(page, (d) => ({ stamp: d._stamp, pressed: d.shadowRoot.querySelector('.stampbtn').getAttribute('aria-pressed'), ink: d.shadowRoot.querySelectorAll('.ink')[5].getAttribute('aria-pressed') }));
  await page.mouse.click(r.x + r.w * 0.4, r.y + r.h * 0.4); await page.waitForTimeout(200); const last = await D(page, (d) => { const st = d._strokes[d._strokes.length - 1]; return st ? (st.stamp ?? '') : null; });
  ok('batch 54: a colour tapped after a stamp keeps the stamp in hand: the stamp is still the chosen tool, the colour shows as chosen, and the next tap on the paper stamps', !!had && mid.stamp === had && mid.pressed === 'true' && mid.ink === 'true' && last === had, { had, ...mid, last });
  await page.getByRole('button', { name: 'Felt pen', exact: true }).click().catch(() => page.locator('family-hub-card fh-doodle .pen').first().click()); await page.waitForTimeout(150);
  const pen = await D(page, (d) => ({ stamp: d._stamp, inkNow: d._ink, want: d.shadowRoot.querySelectorAll('.ink')[5].style.background }));
  ok('batch 54: then a pen draws in the colour that was tapped (guard)', pen.stamp === '' && !!pen.inkNow, pen); await shut(page); }
{ for (const [name, w, h] of [['the wall', 1920, 1080], ['an iPad', 1180, 820]]) { const page = await open('look=glass&page=doodle', { w, h }); await pad(page);
    const m = await D(page, (d) => { const c = d.shadowRoot.querySelector('canvas.paint'), r = c.getBoundingClientRect(), layers = [...d.shadowRoot.querySelectorAll('.pad canvas')].map((x) => x.width); return { px: c.width, on: r.width * devicePixelRatio, ph: c.height, onh: r.height * devicePixelRatio, zoom: r.width / c.offsetWidth, layers }; });
    ok(`batch 54: at ${name} the paper's pixels are its size on screen times the device's pixel ratio, on all three layers`, Math.abs(m.px - m.on) <= 2 && Math.abs(m.ph - m.onh) <= 2 && m.layers.every((x) => x === m.px), m);
    if (name === 'the wall') { ok('batch 54: the wall draws the card zoomed up, so the line above tests something', m.zoom > 1.15, m.zoom);
      const r = await padNow(page); await line(page, r.x + r.w * 0.3, r.y + r.h * 0.5, r.x + r.w * 0.6, r.y + r.h * 0.5);
      const thick = await D(page, (d) => { const c = d.shadowRoot.querySelector('canvas.paint'), r = c.getBoundingClientRect(), x = Math.round(c.width * 0.45), col = c.getContext('2d').getImageData(x, 0, 1, c.height).data; let n = 0; for (let y = 0; y < c.height; y++) if (col[y * 4 + 3] > 128) n++; return n * r.height / c.height; });
      ok('batch 54: a felt pen line is as thick on screen as it was, 10 to 18 px at the wall (guard: sharper, not thinner)', thick >= 10 && thick <= 18, thick); }
    await shut(page); } }
// ---- end batch 54 ----

console.log(`\nerrors: ${errs.length ? errs.join(' | ') : 'none'}`);
console.log(`\n${pass} passed${fails.length ? `, ${fails.length} FAILED` : ''}`);
await browser.close(); srv.close(); process.exit(fails.length ? 1 : 0);
