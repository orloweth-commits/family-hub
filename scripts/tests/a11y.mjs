// An advisory audit of the panel as drawn: twelve checks in every cell (a state of the preview, in a look, at a screen size, in an engine).
// Advisory, but for one line: it reports what it finds and what changed since its last run, and fails nothing except what GATES names below.
// A check may gate only if it finds nothing on the build it starts from AND has been shown to fail on 0.38.57 for the fault it guards. At the
// release candidate (0.39.0) one did: a control under 72 px on the youngest's page (22 on 0.38.57 in the core, none in the core or in the full
// matrix's 94 cells of that page). The rest still find something, or found nothing on 0.38.57 either, so nothing shows that they would catch it.
// It complements the source checks: check-type reads the source and cannot see a computed size (a clamp(), a calc()).
//
//   node scripts/tests/a11y.mjs                the core: about 46 cells, about three minutes (run by `npm run check` when src/ changes)
//   node scripts/tests/a11y.mjs --full         the full matrix: every state at the wall in six looks, the newer pages at the other screens,
//                                              the Glass theme rows, the main pages on a phone (about 1,840 cells; about an hour with --jobs 2
//                                              on a free machine). `npm run check -- --full` runs it this way (A11Y=full)
//   node scripts/tests/a11y.mjs --list         the cells it would run, and stop
//   node scripts/tests/a11y.mjs --selftest     the tool's own test: a planted off-scale font size and a planted covered control are found,
//                                              and the same page without them finds neither
//   options: --band P1,Q1 (the full matrix's bands; P2 to P6 and x are a wider plan, run only when asked)   --filter <regex on the cell key>
//            --limit n   --jobs n (browsers side by side; default 1, 2 with --full)   --no-motion   --verbose
// Usage: PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4870] [PLAYWRIGHT_BROWSERS_PATH=<with WebKit>] node scripts/tests/a11y.mjs
//
// The twelve checks: 1 clipped control · 2 focus ring cut or missing · 3 tiny scroller · 4 covered control · 5 past the screen's edge ·
// 6 text overflow or tight (2 px) · 7 touch target (44 px; 72 on the youngest's page; WCAG 2.5.8's 24 recorded) · 8 contrast by pixels
// (4.5:1, 3:1 large; a field's edge 3:1) · 9 a computed font size off the type scale · 10 console and page errors · 11 motion (what runs for
// ever; what still runs in calm mode and with reduced motion) · 12 layout shift (Chromium).
// Findings the design means are set aside by the entries in scripts/tests/known.json that carry an "audit" key: counted, not judged.
// What it writes (preview/shots/logs/, not in the repo): a11y-<mode>/findings.jsonl and cells.jsonl, one outlined picture per finding and
// look family in a11y-<mode>/shots/, and a11y-<mode>-last.json, the signatures this run found, which the next run compares with.
// Every state uses the preview's sample family only. Nothing plays a sound, calls, announces or notifies: the preview's Home Assistant is a stand-in.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import net from 'node:net';
import { SETUP, MEASURE, RINGS, MOTION, SHIFTS, SHIFT_INIT, HIDE_TEXT, HOLD, png, contrastOf, strip, cr, hex } from './lib/measure.mjs';
import { STATES, cells as planCells, FULL_BANDS } from './lib/states.mjs';
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT || 'playwright');

const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview'), LOGS = path.join(ROOT, 'preview/shots/logs');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const SELF = !!arg('selftest'), FULL = !SELF && (!!arg('full') || process.env.A11Y === 'full'), MODE = SELF ? 'selftest' : FULL ? 'full' : 'core';
// (a run narrowed by --filter, --limit or --band writes beside the whole run's results and neither compares with nor replaces its last)
const NARROW = !!(arg('filter') || arg('limit') || arg('band'));
const JOBS = Number(arg('jobs')) || (FULL ? 2 : 1), OUT = path.join(LOGS, `a11y-${MODE}${NARROW ? '-part' : ''}`), SHOTS = path.join(OUT, 'shots'), LAST = path.join(LOGS, `a11y-${MODE}-last.json`);
const SIZES = { wall: [1920, 1080], mac: [1512, 860], laptop: [1312, 668], ipad: [1180, 820], upright: [820, 1180], phone: [390, 844] };
const lookQS = (id) => { const [l, t, d] = id.split(':'); return `look=${l}${t ? `&theme=${t}` : ''}${d ? '&dark=1' : ''}`; };
const byId = Object.fromEntries(STATES.map((s) => [s.id, s]));
const KNOWN = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/tests/known.json'), 'utf8')).filter((k) => k.audit)
  .map((k) => ({ name: k.name, re: Object.fromEntries(['check', 'sig', 'state', 'look', 'size', 'engine', 'text'].filter((f) => k.audit[f]).map((f) => [f, new RegExp(k.audit[f])])) }));
const knownOf = (f) => KNOWN.find((k) => Object.entries(k.re).every(([field, re]) => re.test(String(f[field] ?? ''))));
/** What gates a build: a finding of this check and kind, not set aside by known.json, fails the run (see the top of this file). */
const GATES = [{ check: '7-touch-target', kind: /^below 72 \(the youngest\)/, name: 'a control under 72 px on the youngest’s page' }];
// (the check reads a line that says FAIL, or a block after "errors:", as a failure: only a gate prints one, at the end)
const say = (s) => console.log(String(s).replace(/\bFAIL\b/g, 'fail').replace(/^(errors|page errors):/gm, '$1 -'));

/* ---------------- which cells ---------------- */
let cells = planCells();
if (SELF) cells = [{ key: 'planner-week|glass:sea|wall|chromium', band: 'self', state: 'planner-week', look: 'glass:sea', size: 'wall', engine: 'chromium', pix: false }];
else if (FULL || arg('band')) { const bands = arg('band') ? String(arg('band')).split(',') : FULL_BANDS; cells = cells.filter((c) => bands.includes(c.band)); }
else cells = cells.filter((c) => c.band === 'core');
if (arg('filter')) { const re = new RegExp(arg('filter')); cells = cells.filter((c) => re.test(c.key)); }
if (arg('limit')) cells = cells.slice(0, Number(arg('limit')));
if (arg('list')) { for (const c of cells) say(`${c.band.padEnd(5)} ${c.key}${c.pix === false ? '  (no check 8)' : ''}`); say(`${cells.length} cells (${MODE})`); process.exit(0); }
/** check 11's two quiet openings: in the core's Glass light cells at the wall; in the full matrix every key state in Glass light at the wall */
const motionWanted = (c) => !arg('no-motion') && !SELF && c.size === 'wall' && c.engine === 'chromium' && c.look === 'glass:sea' && (c.band === 'core' || (c.band === 'P1' && byId[c.state].key) || c.variant === 'motion');

/* ---------------- the preview, served from the repo ---------------- */
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.json': 'application/json' };
const free = (port) => new Promise((ok) => { const t = net.createServer(); t.once('error', () => ok(false)); t.listen(port, () => t.close(() => ok(true))); });
let PORT = Number(process.env.PORT || 4870); while (!(await free(PORT)) && PORT < Number(process.env.PORT || 4870) + 9) PORT++;
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, decodeURIComponent(u.pathname).replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const launch = (engine) => (engine === 'webkit' ? webkit.launch() : chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }));

/* ---------------- opening a state ---------------- */
/** every finite animation in every shadow root finished (a fake clock freezes them; a mid-fade picture looks like a fault) */
const settle = async (page) => { await page.evaluate(() => { const walk = (r) => { try { r.getAnimations?.().forEach((a) => { try { if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish(); } catch {} }); } catch {} r.querySelectorAll('*').forEach((el) => { if (el.shadowRoot) walk(el.shadowRoot); }); }; walk(document); }).catch(() => {}); await page.waitForTimeout(60); };
const lookFamily = (l) => (l.startsWith('glass') ? (l.endsWith(':dark') || l === 'glass:space' ? 'glass-dark' : 'glass-light') : l);
async function openState(browser, cell, { clock, motion, extraQ = '', init } = {}) {
  const s = byId[cell.state]; const notch = cell.size.endsWith('+notch'); const size = cell.size.replace('+notch', ''); const [w, h] = SIZES[size];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true, ...(motion === 'reduce' ? { reducedMotion: 'reduce' } : {}) });
  const page = await ctx.newPage(); const con = [], bad = [];
  page.on('pageerror', (e) => con.push({ type: 'pageerror', text: String(e).slice(0, 300) }));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) con.push({ type: m.type(), text: m.text().slice(0, 300), url: m.location()?.url }); });
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url().replace(/^https?:\/\/localhost:\d+/, '')}`.slice(0, 200)); });
  page.on('requestfailed', (r) => bad.push(`failed ${r.url().replace(/^https?:\/\/localhost:\d+/, '').slice(0, 160)} (${r.failure()?.errorText ?? ''})`));
  const t = new Date(`${s.date}T${s.time}:00+08:00`); const ck = clock ?? s.clock ?? 'fixed';
  if (ck === 'install') await page.clock.install({ time: t }); else await page.clock.setFixedTime(t);
  await page.addInitScript(SHIFT_INIT); if (s.init) await page.addInitScript(s.init); if (init) await page.addInitScript(init);
  const q = `${lookQS(cell.look)}&${s.q}${notch ? '&notch=1' : ''}${cell.variant === 'slow1500' ? '&slow=1500' : ''}${extraQ}`;
  await page.goto(`http://localhost:${PORT}/?${q}`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 15000 }).catch(() => con.push({ type: 'audit', text: 'the preview never said it was ready' }));
  await page.evaluate(SETUP);
  await page.evaluate('Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2000))]).then(() => window.__A.upd())').catch(() => {});
  await page.waitForTimeout(300); await settle(page);
  if (cell.variant === 'slow1500') { await page.waitForTimeout(2600); await settle(page); }
  return { ctx, page, con, bad, s, q };
}
async function runPre(page, s, extra = '') {
  let err = ''; const pre = (s.pre ?? '') + extra;
  if (pre) { await page.evaluate(`(async () => { const c = card(); ${pre} })()`).catch((e) => { err = String(e).split('\n')[0].slice(0, 200); }); await page.evaluate('window.__A.upd()').catch(() => {}); await page.waitForTimeout(350); await settle(page); }
  if (s.advance) { await page.clock.runFor(s.advance).catch((e) => { err ||= 'advance: ' + String(e).slice(0, 120); }); await page.evaluate('window.__A.upd()').catch(() => {}); await page.waitForTimeout(300); await settle(page); }
  return err;
}

/* ---------------- one cell ---------------- */
const shotCount = {};
async function evidence(page, f, cell) {
  if (f.el == null) return undefined; const fam = lookFamily(cell.look), dir = path.join(SHOTS, f.check); const name = `${crypto.createHash('sha1').update(f.sig).digest('hex').slice(0, 12)}-${fam}.jpg`, file = path.join(dir, name);
  if (fs.existsSync(file)) return path.relative(OUT, file);
  const k = f.check + '|' + fam; shotCount[k] ??= fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => n.endsWith(`-${fam}.jpg`)).length : 0; if (shotCount[k] >= 120) return undefined; // (a ceiling: never thousands of pictures)
  fs.mkdirSync(dir, { recursive: true });
  const r = await page.evaluate(([i]) => window.__A.box(window.__A.els[i], true), [f.el]).catch(() => null); if (!r) return undefined;
  const vp = page.viewportSize(), W = Math.min(vp.width, 1000), H = Math.min(vp.height, 640);
  const cx = Math.min(Math.max(r.x + r.w / 2, 0), vp.width), cy = Math.min(Math.max(r.y + r.h / 2, 0), vp.height);
  const x = Math.max(0, Math.min(vp.width - W, Math.round(cx - W / 2))), y = Math.max(0, Math.min(vp.height - H, Math.round(cy - H / 2)));
  try { await page.screenshot({ path: file, type: 'jpeg', quality: 62, clip: { x, y, width: W, height: H }, animations: 'disabled' }); shotCount[k]++; } catch { return undefined; } finally { await page.evaluate(() => window.__A.box(null, false)).catch(() => {}); }
  return path.relative(OUT, file);
}

async function runCell(browser, cell, write, plant = {}) {
  const where = { state: cell.state, look: cell.look, size: cell.size, engine: cell.engine };
  if (cell.variant === 'motion') { const t0 = Date.now(); let fs2 = []; try { fs2 = await motion(browser, cell); } catch (e) { fs2 = [{ check: '0-audit', kind: 'motion check could not run', sig: '0-audit|motion', text: String(e).slice(0, 200) }]; }
    for (const f of fs2) { delete f.el; const k = knownOf({ ...f, ...where }); if (k) f.setAside = k.name; write.finding({ ...f, ...where, band: cell.band, variant: cell.variant }); }
    const counts = {}; for (const f of fs2) counts[f.check] = (counts[f.check] ?? 0) + 1; write.cell({ key: cell.key, band: cell.band, ms: Date.now() - t0, counts, meta: { motionOnly: true } }); return { ms: Date.now() - t0, counts, findings: fs2 }; }
  const t0 = Date.now(); const { ctx, page, con, bad, s } = await openState(browser, cell, { init: plant.init }); const findings = []; let meta = {};
  try {
    // check 12 is read before the state's script (a sheet a script opens is not a shift the family would see)
    const shifts = cell.engine === 'chromium' ? await page.evaluate(SHIFTS).catch(() => null) : null;
    const preErr = await runPre(page, s, plant.pre);
    if (preErr) findings.push({ check: '0-audit', kind: 'the state\'s script could not run', sig: `0-audit|pre|${s.id}`, text: preErr });
    const m = await page.evaluate(MEASURE, { kid2: !!s.kid2 });
    findings.push(...m.findings); meta = m.meta;
    // check 8: two pictures, the second with every word transparent (not in cells marked pix: false)
    if (cell.pix !== false) {
      // (Chromium: straight from the browser with every animation held still; WebKit: Playwright's own picture)
      let snap; if (cell.engine === 'chromium') { const cdp = await page.context().newCDPSession(page); await page.evaluate(HOLD, true); snap = async () => Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data, 'base64'); } else snap = () => page.screenshot({ animations: 'disabled', caret: 'hide' });
      const A = png(await snap());
      await page.evaluate(HIDE_TEXT, true); const B = png(await snap()); await page.evaluate(HIDE_TEXT, false); if (cell.engine === 'chromium') await page.evaluate(HOLD, false);
      let judged = 0, unseen = 0; const worst = new Map(), low = [];
      for (const t of m.pix) { const c = contrastOf(A, B, t.rects); if (c.unseen) { unseen++; continue; } judged++; if (t.disabled) continue;
        const large = t.fsScreen >= 24 || (t.fsScreen >= 18.66 && t.weight >= 700), need = large ? 3 : 4.5;
        low.push([Math.round(c.ratioLocal / need * 100) / 100, Math.round(c.ratioLocal * 100) / 100, need, t.text.slice(0, 24), t.sig]);
        if (c.ratioLocal >= need) continue;
        const sig = `8-contrast|text|${t.sig}`; const f = { check: '8-contrast', kind: `text under ${need}:1`, sig, el: t.el, text: t.text, rect: [t.rects[0][0], t.rects[0][1], t.rects[0][2] - t.rects[0][0], t.rects[0][3] - t.rects[0][1]],
          m: { ratio: Math.round(c.ratioLocal * 100) / 100, ratioMedianBg: Math.round(c.ratio * 100) / 100, ratioWorstTenth: Math.round(c.ratioWorst * 100) / 100, need, colour: hex(c.text), behind: hex(c.local), medianBehind: hex(c.bg), fontCardPx: t.fs, fontScreenPx: t.fsScreen, weight: t.weight, large, cssColour: t.css, glyphPixels: c.n } };
        const w = worst.get(sig); if (!w || f.m.ratio < w.m.ratio) { if (w) f.m.others = (w.m.others ?? 0) + 1; worst.set(sig, f); } else w.m.others = (w.m.others ?? 0) + 1; }
      findings.push(...worst.values());
      // a field's edge or fill against what is around it (3:1)
      for (const fd of m.fields) { const [l, t, r, b] = fd.rect, mid = Math.round((t + b) / 2), inset = Math.min(10, Math.round((r - l) / 4));
        const outside = strip(A, l + inset, t - 5, r - inset, t - 3) ?? strip(A, l + inset, b + 3, r - inset, b + 5), edgeC = strip(A, l + inset, t, r - inset, t + 2), inside = strip(B, l + 4, mid - 2, l + 4 + Math.max(4, inset), mid + 2);
        if (!outside || !edgeC || !inside) continue; const re = cr(edgeC, outside), ri = cr(inside, outside), best = Math.max(re, ri);
        if (best < 3) findings.push({ check: '8-contrast', kind: `${fd.kind} edge under 3:1`, sig: `8-contrast|field|${fd.sig}`, el: fd.el, text: fd.text, rect: [l, t, r - l, b - t], m: { ratio: Math.round(best * 100) / 100, edgeVsAround: Math.round(re * 100) / 100, fillVsAround: Math.round(ri * 100) / 100, need: 3, around: hex(outside), edge: hex(edgeC), fill: hex(inside) } }); }
      meta.contrast = { judged, unseen, nearest: low.sort((x, y) => x[0] - y[0]).slice(0, 3).map(([, r, n, tx, sg]) => `${r}:1 of ${n} "${tx}" ${sg}`) }; }
    // check 12
    if (shifts) { meta.cls = shifts.score; if (shifts.score > 0.001) findings.push({ check: '12-layout-shift', kind: shifts.score >= 0.1 ? 'cumulative shift 0.1 or more' : shifts.score >= 0.01 ? 'cumulative shift 0.01 to 0.1' : 'small shift', sig: `12-layout-shift|${cell.variant ?? 'load'}|${s.q.replace(/&(sheet|pane)=.*/, '')}|${shifts.nodes[0]?.where ?? ''}`, el: shifts.nodes[0]?.el, text: '', m: { ...shifts, nodes: shifts.nodes.map(({ el, ...n }) => n), variant: cell.variant } }); }
    // check 11, first part (every wall cell in Chromium): what runs for ever, a list, not a fault by itself
    if (cell.size === 'wall' && cell.engine === 'chromium' && !cell.variant) { const list = await page.evaluate(MOTION).catch(() => []); meta.infinite = 0; for (const a of list) { if (!a.infinite || !a.visible) continue; meta.infinite++; findings.push({ check: '11-motion', kind: 'runs for ever (a list, not a fault by itself)', sig: `11-motion|plain|${a.target}${a.pseudo ?? ''}|${a.name}`, text: a.text, rect: a.rect, m: { animation: a.name, properties: a.props, durationMs: a.duration, infinite: true, pseudo: a.pseudo } }); } }
    // check 2, last: a keyboard Tab first so :focus-visible applies to the focus calls that follow
    await page.keyboard.press('Tab').catch(() => {}); const rg = await page.evaluate(RINGS).catch((e) => ({ findings: [{ check: '0-audit', kind: 'ring check could not run', sig: '0-audit|rings', text: String(e).slice(0, 160) }], meta: {} }));
    findings.push(...rg.findings); Object.assign(meta, rg.meta);
    // check 10
    const four = [...new Set(bad)]; const seenC = new Set();
    for (const c of con) { if (/Failed to load resource/.test(c.text)) { if (/favicon/.test(c.url ?? '')) { meta.favicon404 = true; continue; } if (four.length) continue; c.text += ` (${(c.url ?? '').replace(/^https?:\/\/localhost:\d+/, '')})`; } const k = c.type + c.text.slice(0, 80); if (seenC.has(k)) continue; seenC.add(k); findings.push({ check: '10-console', kind: c.type, sig: `10-console|${c.type}|${c.text.replace(/\d+/g, 'N').slice(0, 70)}`, text: c.text }); }
    for (const u of four) findings.push({ check: '10-console', kind: /favicon/.test(u) ? '404 favicon (ignored)' : 'request refused or failed', sig: `10-console|request|${u.replace(/\?.*/, '').replace(/\d+/g, 'N')}`, text: u });
    // one picture per signature and look family
    for (const f of findings) { const k = knownOf({ ...f, ...where }); if (k) f.setAside = k.name; if (!f.setAside && !/^(0|10)-/.test(f.check) && !SELF) f.shot = await evidence(page, f, cell); }
  } catch (e) { findings.push({ check: '0-audit', kind: 'the cell could not be measured', sig: `0-audit|cell|${String(e).slice(0, 50)}`, text: String(e).slice(0, 300) }); }
  finally { await ctx.close().catch(() => {}); }
  // check 11: two more openings with a running clock (calm mode; reduced motion asked for)
  if (motionWanted(cell)) { try { findings.push(...await motion(browser, cell)); } catch (e) { findings.push({ check: '0-audit', kind: 'motion check could not run', sig: '0-audit|motion', text: String(e).slice(0, 200) }); } }
  // one line per signature in a cell: the first (the worst, for contrast) and how many more
  { const first = new Map(); for (const f of findings) { const g = first.get(f.sig); if (g) g.n = (g.n ?? 1) + 1; else first.set(f.sig, f); } findings.length = 0; findings.push(...first.values()); }
  for (const f of findings) { delete f.el; if (f.setAside === undefined) { const k = knownOf({ ...f, ...where }); if (k) f.setAside = k.name; } write.finding({ ...f, ...where, band: cell.band, variant: cell.variant }); }
  const counts = {}; for (const f of findings) counts[f.check] = (counts[f.check] ?? 0) + 1;
  write.cell({ key: cell.key, band: cell.band, ms: Date.now() - t0, counts, meta });
  return { ms: Date.now() - t0, counts, findings };
}

async function motion(browser, cell) {
  const variants = [['calm', { extraQ: '&calm=1' }], ['reduced', { motion: 'reduce' }]]; const out = [];
  await Promise.all(variants.map(async ([name, o]) => { const { ctx, page, s } = await openState(browser, cell, { clock: 'install', ...o });
    try { await runPre(page, { ...s, advance: 0 }); await page.waitForTimeout(3000); const list = await page.evaluate(MOTION); const shots = {};
      for (const a of list) { const bad = name === 'calm' ? a.infinite : !(a.props.every((p) => p === 'opacity') && a.duration < 200 && !a.infinite); if (!bad || !a.visible) continue;
        const f = { check: '11-motion', kind: name === 'calm' ? 'still runs for ever in calm mode' : 'still runs with reduced motion asked for', sig: `11-motion|${name}|${a.target}${a.pseudo ?? ''}|${a.name}`, el: a.el, text: a.text, rect: a.rect, m: { animation: a.name, properties: a.props, durationMs: a.duration, infinite: a.infinite, pseudo: a.pseudo } };
        if (!knownOf({ ...f, state: cell.state, look: cell.look, size: cell.size, engine: cell.engine })) f.shot = shots[f.sig] ??= await evidence(page, f, cell); out.push(f); }
    } finally { await ctx.close().catch(() => {}); } }));
  const seen = new Set(); return out.filter((f) => (seen.has(f.sig) ? false : seen.add(f.sig)));
}

/* ---------------- the tool's own test ---------------- */
// One page three ways: as it is, with one title's computed size planted off the scale (16.5 px), and with a control covered at its centre by a
// planted box. Planted in the page by a script, never in the source. Each planted fault must be found, and the page as it is must find neither.
if (SELF) {
  const browser = await launch('chromium'); const sink = { finding() {}, cell() {} }; let ok = 0, bad = 0;
  const line = (name, cond, got) => { if (cond) ok++; else bad++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== undefined ? `  [${got}]` : ''}`); };
  const FONT = `const t = [...card().shadowRoot.querySelectorAll('.week .ev *')].find((e) => [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())); t.style.setProperty('font-size', '16.5px', 'important'); t.dataset.planted = 'font';`;
  const COVER = `const b = card().shadowRoot.querySelector('header [data-act=more], header button'); const r = b.getBoundingClientRect(); const d = document.createElement('div'); d.className = 'planted-cover'; d.style.cssText = 'position:fixed;left:' + (r.left + r.width / 2 - 20) + 'px;top:' + (r.top + r.height / 2 - 20) + 'px;width:40px;height:40px;background:#fff;z-index:2147483646'; document.body.append(d);`;
  const cell = cells[0], plain = await runCell(browser, cell, sink), font = await runCell(browser, cell, sink, { pre: FONT }), cover = await runCell(browser, cell, sink, { pre: COVER });
  const fontHit = (r) => r.findings.filter((f) => f.check === '9-font-size' && /^16\.5 px/.test(f.kind));
  const coverHit = (r) => r.findings.filter((f) => f.check === '4-covered-control' && /planted-cover/.test(JSON.stringify(f)));
  line('a planted off-scale font size (16.5 px) is found by check 9', fontHit(font).length === 1, fontHit(font).map((f) => f.kind).join('; ') || 'not found');
  line('a planted box over a header control is found by check 4', coverHit(cover).length >= 1, coverHit(cover).map((f) => `${f.kind} ${f.sig}`).join('; ') || 'not found');
  line('the page as it is finds neither', !fontHit(plain).length && !coverHit(plain).length, `${plain.findings.length} findings, none planted`);
  console.log(`\n${ok} passed${bad ? `, ${bad} FAILED` : ''}`);
  await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
}

/* ---------------- the run ---------------- */
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(SHOTS, { recursive: true });
const fF = fs.openSync(path.join(OUT, 'findings.jsonl'), 'w'), fC = fs.openSync(path.join(OUT, 'cells.jsonl'), 'w');
const write = { finding: (o) => fs.writeSync(fF, JSON.stringify(o) + '\n'), cell: (o) => fs.writeSync(fC, JSON.stringify(o) + '\n') };
say(`a11y (${MODE}): ${cells.length} cells, ${JOBS} at a time, advisory`);
const tAll = Date.now(); let n = 0; const all = [];
// each worker takes every JOBS-th cell, Chromium cells first then WebKit, one browser at a time, a fresh one every 120 cells
await Promise.all(Array.from({ length: JOBS }, async (_, w) => { const mine = cells.filter((_, i) => i % JOBS === w).sort((a, b) => (a.engine === b.engine ? 0 : a.engine === 'chromium' ? -1 : 1));
  let eng = '', browser = null, since = 0;
  for (const cell of mine) {
    if (cell.engine !== eng || since >= 120 || !browser?.isConnected()) { await browser?.close().catch(() => {}); browser = await launch((eng = cell.engine)); since = 0; }
    since++; n++; let r, guard;
    try { r = await Promise.race([runCell(browser, cell, write), new Promise((_, no) => { guard = setTimeout(() => no(new Error('cell took over 90 s')), 90000); })]); clearTimeout(guard); }
    catch (e) { clearTimeout(guard); write.finding({ check: '0-audit', kind: 'cell abandoned', sig: `0-audit|abandoned|${String(e).slice(0, 40)}`, text: String(e).slice(0, 200), state: cell.state, look: cell.look, size: cell.size, engine: cell.engine }); write.cell({ key: cell.key, ms: 90000, counts: { '0-audit': 1 }, meta: { abandoned: true } }); await browser?.close().catch(() => {}); browser = null; r = { ms: 90000, counts: {}, findings: [] }; }
    all.push(...r.findings.map((f) => ({ ...f, state: cell.state, look: cell.look, size: cell.size })));
    if (arg('verbose') || n % 25 === 0) say(`  ${String(n).padStart(4)}/${cells.length} ${cell.key.padEnd(56)} ${String(r.ms).padStart(6)} ms  ${Object.entries(r.counts).map(([k, v]) => `${k.split('-')[0]}:${v}`).join(' ')}`);
  }
  await browser?.close().catch(() => {}); }));
fs.closeSync(fF); fs.closeSync(fC);

/* ---------------- the report, compared with the last run ---------------- */
const open = all.filter((f) => !f.setAside), sigs = {};
for (const f of open) { const s = (sigs[f.sig] ??= { check: f.check, kind: f.kind, text: String(f.text ?? '').slice(0, 40), cells: 0, looks: new Set(), sizes: new Set(), states: new Set() }); s.cells++; s.looks.add(f.look); s.sizes.add(f.size); s.states.add(f.state); }
const last = NARROW ? null : (() => { try { return JSON.parse(fs.readFileSync(LAST, 'utf8')); } catch { return null; } })();
const byCheck = {}; for (const s of Object.values(sigs)) byCheck[s.check] = (byCheck[s.check] ?? 0) + 1;
const setAside = all.length - open.length;
say(`\nSignatures found, by check (${setAside} findings set aside as meant: known.json's "audit" entries):`);
for (const [k, v] of Object.entries(byCheck).sort()) say(`  ${k.padEnd(18)} ${v}`);
const sizes = Object.values(sigs).filter((s) => s.check === '9-font-size').map((s) => Number(/^([\d.]+) px/.exec(s.kind)?.[1])).filter(Number.isFinite);
const px = [...new Set(sizes)].sort((a, b) => a - b);
say(`\nComputed font sizes off the type scale (check 9): ${px.length}${px.length ? `: ${px.join(', ')} px` : ''}`);
if (last) {
  const was = new Set(Object.keys(last.sigs)), now = new Set(Object.keys(sigs)), added = [...now].filter((k) => !was.has(k)), gone = [...was].filter((k) => !now.has(k));
  say(`\nSince the last ${MODE} run (${last.at}, ${last.cells} cells): ${added.length} new, ${gone.length} gone`);
  for (const k of added.slice(0, 40)) say(`  new   ${k}  (${sigs[k].cells} cell${sigs[k].cells > 1 ? 's' : ''}; ${[...sigs[k].looks].join(' ')}; ${[...sigs[k].sizes].join(' ')})`);
  if (added.length > 40) say(`  … and ${added.length - 40} more new (findings.jsonl)`);
  for (const k of gone.slice(0, 40)) say(`  gone  ${k}`);
} else say(NARROW ? '\nA narrowed run: not compared with the last whole run, which it leaves as it was.' : `\nNo earlier ${MODE} run to compare with: this run is the first.`);
if (!NARROW) fs.writeFileSync(LAST, JSON.stringify({ at: new Date().toISOString().slice(0, 16), cells: cells.length, sigs: Object.fromEntries(Object.entries(sigs).map(([k, s]) => [k, { check: s.check, kind: s.kind, cells: s.cells }])) }, null, 1));
const secs = Math.round((Date.now() - tAll) / 1000);
say(`\nFindings: ${path.relative(ROOT, OUT)}/findings.jsonl (one line per signature and cell), pictures in ${path.relative(ROOT, SHOTS)}/`);
// the gates: one line for each signature, with where it was found
const gated = Object.entries(sigs).map(([k, s]) => ({ k, s, g: GATES.find((g) => g.check === s.check && g.kind.test(s.kind)) })).filter((x) => x.g);
for (const { k, s, g } of gated) console.log(`FAIL ${g.name}: ${k.split('|').pop()} "${s.text.replace(/\s+/g, ' ')}" (${s.cells} cell${s.cells > 1 ? 's' : ''}; ${[...s.states].slice(0, 3).join(' ')}; ${[...s.looks].join(' ')}; ${[...s.sizes].join(' ')})`);
if (!gated.length) say(`\nGates: ${GATES.map((g) => g.name).join('; ')}: none found`);
say(`\n${cells.length} passed (cells measured; advisory but for the gates) in ${Math.floor(secs / 60)} min ${secs % 60} s`);
srv.close(); process.exit(gated.length ? 1 : 0);
