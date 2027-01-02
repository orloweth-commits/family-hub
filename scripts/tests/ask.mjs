// Ask's voice (0.32.2): with a text-to-speech entity set (chat.tts) typed and tapped answers are spoken through Home Assistant
// (falling back to the screen's own voice), and "Keep talking" opens the microphone again after each spoken answer until nothing is heard.
// Usage: npm run build && PLAYWRIGHT=<playwright index.mjs> [CHROME=<binary>] [PORT=4827] node scripts/tests/ask.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 4827);
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const errs = []; let pass = 0; const fails = [];
const ok = (name, cond, got = '') => { if (cond) pass++; else fails.push(name); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `  [${typeof got === 'string' ? got : JSON.stringify(got)}]` : ''}`); };
// the screen's own voice and every sound file played are recorded; a played file "ends" after 300 ms
const FAKE = () => { window.__said = []; window.__played = []; try { speechSynthesis.speak = (u) => { window.__said.push(u.text); }; speechSynthesis.cancel = () => {}; } catch { /* no speech */ }
  window.Audio = class extends EventTarget { constructor(src) { super(); this.src = src; } play() { window.__played.push(this.src); if (window.__audioFail) return Promise.reject(new Error('no')); setTimeout(() => this.dispatchEvent(new Event('ended')), 300); return Promise.resolve(); } pause() {} }; };
const open = async (qs, { tts = true } = {}) => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', permissions: ['microphone'] }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.addInitScript(FAKE); await page.addInitScript(() => { try { localStorage.setItem('fh-ask-told', JSON.stringify({ day: new Date().toDateString(), who: ['', 'riley', 'charlie', 'max'] })); } catch {} });
  await page.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') }); await page.goto('http://localhost:' + PORT + '/?' + qs); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(500);
  if (tts) await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); c.setConfig({ ...c._config, chat: { ...c._config.chat, tts: 'tts.demo_voice', tts_voice: 'nova', tts_language: 'en-AU' } }); await c.updateComplete; });
  await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'chat'; }); await page.waitForTimeout(600); await page.evaluate(() => { window.__said = []; window.__played = []; window.__calls = []; }); return page; };
const CH = (page) => page.locator('fh-chat');
const calls = (page, re) => page.evaluate((src) => (window.__calls ?? []).filter((c) => new RegExp(src).test(c)), re);
const st = (page) => page.evaluate(() => ({ said: window.__said, played: window.__played }));

{ const page = await open('look=glass&page=planner');
  await CH(page).locator('.starter').first().click(); await page.waitForTimeout(1800);
  const t = await calls(page, 'tts_get_url'), s = await st(page);
  ok('with a voice set, an answer is spoken through Home Assistant in that voice', t.length === 1 && /"engine_id":"tts.demo_voice"/.test(t[0]) && /"voice":"nova"/.test(t[0]) && /"language":"en-AU"/.test(t[0]) && s.played.length === 1 && s.said.length === 0, [t, s]);
  await page.context().close(); }
{ const page = await open('look=glass&page=planner', { tts: false });
  await CH(page).locator('.starter').first().click(); await page.waitForTimeout(1800);
  const s = await st(page);
  ok('with no voice set, the screen reads the answer itself, as before', (await calls(page, 'tts_get_url')).length === 0 && s.said.length === 1 && s.played.length === 0, s);
  await page.context().close(); }
// 0.38.28 (the owner's bug, 22 Nov): Ask with no voice of its own speaks in the house voice as chosen in Settings (voice.voices and voice.use),
// never with no voice id at all (ElevenLabs then uses its own default, an American voice). The live config has no voice.voice.
{ const page = await open('look=glass&page=planner&voice=1&voices=Robin', { tts: false });
  await CH(page).locator('.starter').first().click(); await page.waitForTimeout(1800);
  const t = await calls(page, 'tts_get_url'), s = await st(page);
  ok('with no voice of its own, Ask speaks in the house voice in use (Robin), not the list\'s first or the config\'s old voice', t.length === 1 && /"engine_id":"tts.demo_voice"/.test(t[0]) && /"voice":"demo-robin"/.test(t[0]) && /"language":"en"/.test(t[0]) && s.played.length === 1, [t, s]);
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&voice=1&voices=Robin', { tts: false });
  // the live house's shape: the voices named in a list and no voice.voice
  await page.evaluate(async () => { const c = document.querySelector('family-hub-card'); const { voice: _v, ...rest } = c._config.voice; c.setConfig({ ...c._config, voice: rest }); await c.updateComplete; c._sheet = ''; await c.updateComplete; c._sheet = 'chat'; });
  await page.waitForTimeout(600); await page.evaluate(() => { window.__calls = []; window.__played = []; });
  await CH(page).locator('.starter').first().click(); await page.waitForTimeout(1800);
  const t = await calls(page, 'tts_get_url'), v = await CH(page).evaluate((c) => c.ttsVoice);
  ok('with no voice.voice in the config (as the house has it), Ask\'s speech request still names the voice in use', t.length === 1 && /"voice":"demo-robin"/.test(t[0]) && v === 'demo-robin', [t, v]);
  await page.context().close(); }
{ const page = await open('look=glass&page=planner'); await page.evaluate(() => { window.__audioFail = true; });
  await CH(page).locator('.starter').first().click(); await page.waitForTimeout(1800);
  const s = await st(page);
  ok('if the voice cannot be played, the screen reads the answer instead', s.said.length === 1, s);
  await page.context().close(); }
{ // keep talking
  const page = await open('look=glass&page=planner'); const c = CH(page);
  ok('the microphone and "Keep talking" are offered where the screen may listen', await c.locator('.talk').count() === 1 && (await c.locator('[data-act="convo"]').getAttribute('aria-pressed')) === 'false');
  await c.locator('.talk').click(); await page.waitForTimeout(3500);
  ok('one spoken question, one answer, and the microphone rests', (await calls(page, 'assist_pipeline/run')).length === 1 && (await st(page)).played.length === 1 && (await c.locator('.talk').getAttribute('aria-pressed')) === 'false');
  await c.locator('[data-act="convo"]').click(); await page.evaluate(() => { window.__calls = []; window.__played = []; });
  await c.locator('.talk').click(); await page.waitForTimeout(6000);
  const runs = (await calls(page, 'assist_pipeline/run')).length;
  ok('with "Keep talking" on, the microphone opens again after each spoken answer', runs >= 2 && (await c.locator('[data-act="convo"]').getAttribute('aria-pressed')) === 'true', runs);
  await c.locator('[data-act="convo"]').click(); await page.waitForTimeout(4000); const after = (await calls(page, 'assist_pipeline/run')).length; await page.waitForTimeout(3000);
  ok('switched off, it finishes the answer and listens no more', (await calls(page, 'assist_pipeline/run')).length === after, after);
  ok('the choice is remembered on this screen', await page.evaluate(() => localStorage.getItem('fh-ask-convo')) === '');
  await page.context().close(); }
{ const page = await open('look=glass&page=planner&voice=silent'); const c = CH(page);
  await c.locator('[data-act="convo"]').click(); await c.locator('.talk').click(); await page.waitForTimeout(4500);
  ok('when nothing is heard the conversation rests: it does not keep the microphone open', (await calls(page, 'assist_pipeline/run')).length === 1 && (await c.locator('[data-act="convo"]').getAttribute('aria-pressed')) === 'false' && (await c.locator('.talk').getAttribute('aria-pressed')) === 'false', await calls(page, 'assist_pipeline/run'));
  await page.context().close(); }
// (picture mode has no microphone at all: phase2.mjs holds that, and "Keep talking" lives beside the microphone)
// (batch 15, R-050) on the youngest's page his Ask's "For parents" pill opens a pad that is his: it carries the property (ten seconds, its
// own count of wrong PINs), and says "This one is for a parent." once, as the tap that opened it said nothing. On the planner it is an ordinary pad
{ const pill = async (qs) => { const page = await open(qs, { tts: false }); await CH(page).getByRole('button', { name: 'For parents' }).click(); await page.waitForTimeout(400);
    const r = await page.locator('family-hub-card fh-pin').evaluate((p) => ({ kid: p.kid === true })).catch(() => null), s = await st(page); await page.context().close(); return { pad: !!r, kid: r?.kid ?? false, said: s.said }; };
  const his = await pill('look=glass&page=kid&kid=2'), planner = await pill('look=glass&page=planner');
  ok('batch 15: on the youngest’s page his Ask’s “For parents” pill opens a pad that is his, and it says “This one is for a parent.” once; on the planner the pill’s pad is an ordinary one', his.pad && his.kid && his.said.filter((x) => x === 'This one is for a parent.').length === 1 && planner.pad && !planner.kid && planner.said.length === 0, { his, planner }); }
// ---- batch 28 (R-046): no Ask on a child's page in the school morning's hold ----
{ const at = async (time, fn) => { const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: true }); const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(String(e))); await page.addInitScript(FAKE);
    await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?look=glass&page=kid&kid=2&ask=pictures'); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700);
    try { return await fn(page); } finally { await ctx.close(); } };
  const askBtn = (page) => page.locator('family-hub-card fh-kid [data-act="ask"]');
  try {
    // where the button sits at 4:20 pm, so a tap there in the morning can be tried
    const spot = await at('16:20', async (page) => { const b = await askBtn(page).first().boundingBox(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null; });
    const morning = await at('07:20', async (page) => { const n = await askBtn(page).count(), his = await page.locator('family-hub-card fh-kid button.studio').count();
      if (spot) { await page.touchscreen.tap(spot.x, spot.y); await page.waitForTimeout(500); }
      await page.evaluate(() => document.querySelector('family-hub-card')._openChat()); await page.waitForTimeout(300);
      return { n, his, sheet: await page.evaluate(() => document.querySelector('family-hub-card')._sheet ?? '') }; });
    ok('28 (R-046): at 7:20 am on a school day the youngest\'s page holds no Ask button, and a tap where it was (or the card asked to open Ask) opens nothing', !!spot && morning.his === 1 && morning.n === 0 && morning.sheet !== 'chat', { spot, morning });
    const later = await at('08:46', async (page) => askBtn(page).count());
    ok('28 (R-046): at 8:46 am, after the window, the youngest\'s Ask button is back', later === 1, later);
  } catch (e) { ok(`28 (R-046) (stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 90)})`, false); }
}
// ---- end batch 28 ----
// ---- batch 38 (R-097 in part): Ask keeps nothing once closed; a tap outside it while a question is typed does not close it ----
{ const sheetOf = (page) => page.evaluate(() => document.querySelector('family-hub-card')._sheet);
  const L1 = 'batch 38 (a guard): three letters typed in Ask, closed by its X and opened again: the box is empty';
  { let page; try { page = await open('look=glass&page=planner', { tts: false }); const f = CH(page).locator('input.field');
      await f.click(); await f.pressSequentially('Why'); await page.waitForTimeout(150);
      await page.locator('family-hub-card .sheet.chatsheet .shead .xbtn').click(); await page.waitForTimeout(400); const shut = await sheetOf(page);
      await page.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'chat'; }); await page.waitForTimeout(600);
      const r = { shut, sheet: await sheetOf(page), words: await CH(page).locator('input.field').inputValue().catch(() => 'none') };
      ok(L1, r.shut === '' && r.sheet === 'chat' && r.words === '', r);
    } catch (e) { ok(L1, false, String(e?.message ?? e).split('\n')[0].slice(0, 140)); } finally { await page?.context().close(); } }
  const L2 = 'batch 38: three letters typed in Ask, a tap at (140, 500): the sheet is still open, the letters are there, and it has nudged';
  { let page; try { page = await open('look=glass&page=planner', { tts: false }); const f = CH(page).locator('input.field');
      await f.click(); await f.pressSequentially('Why'); await page.waitForTimeout(150);
      await page.mouse.click(140, 500); await page.waitForTimeout(150);
      const r = { sheet: await sheetOf(page), words: await f.inputValue().catch(() => ''), nudged: await page.locator('family-hub-card .scrim > .sheet.chatsheet[data-nudge]').count() };
      ok(L2, r.sheet === 'chat' && r.words === 'Why' && r.nudged === 1, r);
    } catch (e) { ok(L2, false, String(e?.message ?? e).split('\n')[0].slice(0, 140)); } finally { await page?.context().close(); } }
}
// ---- end batch 38 ----
console.log('errors:', errs.length ? errs.join('\n') : 'none');
console.log(fails.length ? `\n${fails.length} FAILED` : `\nall ${pass} passed`);
await browser.close(); srv.close(); process.exit(fails.length || errs.length ? 1 : 0);
