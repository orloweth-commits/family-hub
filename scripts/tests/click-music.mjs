// Click tests for the Music page against the mock house in preview/index.html: every action asserts the service call it makes.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = new URL('../..', import.meta.url).pathname, PREV = path.join(ROOT, 'preview');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const PORT = Number(process.env.PORT || 4782); // PORT= moves the test server when another run holds the usual port
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = u.pathname === '/' ? path.join(PREV, 'index.html') : path.join(ROOT, u.pathname.replace(/^\/preview\/\.\./, ''));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(b); }); }).listen(PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Australia/Perth', locale: 'en-AU' });
const errs = [];
const open = async (qs, time = '16:20') => { const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await page.goto('http://localhost:' + PORT + '/?' + qs + ALLV(qs)); await page.waitForFunction('window.__ready === true'); await page.waitForTimeout(700); return page; };
const calls = (page, re) => page.evaluate((s) => (window.__calls || []).filter((c) => new RegExp(s).test(c)).slice(-3).join(' || '), re.source);
// this suite walks all six room views: the four that Settings switches on (0.34.0) are switched on for it
function ALLV(qs) { return /page=music/.test(qs) && !/mviews=/.test(qs) ? '&mviews=all' : ''; }
const M = (page) => page.locator('fh-music');
// every line printed is kept, so the values the older sections print are checked against what they must say at the end (EXPECT, below)
import { format } from 'node:util'; const printed = [], log0 = console.log; console.log = (...a) => { const l = format(...a); printed.push(l); log0(l); };
// ONLY=polish runs just the polish-pass tests at the end of this file
if (process.env.ONLY === 'polish') { await polish(); console.log('errors:', errs.length ? errs.join('\n') : 'none'); await browser.close(); srv.close(); process.exit(0); }
// the house: drag the waterline for volume, add a room, carry the music to another room and to Everywhere, bedrooms after bedtime ask first
{
  const p = await open('look=glass&page=music&mview=house');
  const box = async (id) => M(p).locator(`.mzone[data-zone="${id}"]`).boundingBox();
  const drag = async (x0, y0, x1, y1) => { await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 }); await p.mouse.move(x1, y1, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(350); };
  console.log('house rooms:', await M(p).locator('.mzone').count(), '| floors:', await M(p).locator('.floor').count(), '| pucks:', await M(p).locator('.puck').count());
  let k = await box('media_player.kitchen');
  // (batch 19) the volume slides on the knob only: a press on the tile's body chooses the room
  { const g = await M(p).locator('.mzone[data-zone="media_player.kitchen"] .grab').boundingBox(); await drag(g.x + g.width / 2, g.y + g.height / 2, g.x + g.width / 2, g.y + g.height / 2 - k.height * .8 * .2); }
  console.log('house volume:', await calls(p, /volume_set/));
  await M(p).getByRole('button', { name: /Add Office to the music/ }).click(); await p.waitForTimeout(300); console.log('house join:', await calls(p, /media_player\.join/));
  const puck = await M(p).locator('.mzone[data-zone="media_player.kitchen"] .puck').boundingBox(), lounge = await box('media_player.lounge_room_sonos');
  await drag(puck.x + puck.width / 2, puck.y + puck.height / 2, lounge.x + lounge.width / 2, lounge.y + lounge.height / 2);
  console.log('house move:', await calls(p, /transfer_queue/), '| puck now in:', await M(p).locator('.mzone[data-playing] .puck').evaluateAll((n) => n.map((x) => x.parentElement.dataset.zone).join(',')));
  const pk2 = await M(p).locator('.mzone[data-zone="media_player.lounge_room_sonos"] .puck').boundingBox(), all = await M(p).locator('.wholeh').boundingBox();
  await drag(pk2.x + pk2.width / 2, pk2.y + pk2.height / 2, all.x + all.width / 2, all.y + all.height / 2);
  console.log('house everywhere:', (await calls(p, /media_player\.join/)).split(' || ').pop().slice(0, 160));
  // the shelf beside the house: a record to a room, a record to the whole house, a tap plays in the room in focus, ripples where music plays
  await p.evaluate(() => { window.__calls.length = 0; });
  const sr = async (i) => { const b = await M(p).locator('.mshelf .srec').nth(i).boundingBox(); return [b.x + b.width / 2, b.y + b.width / 2]; };
  const of = await box('media_player.office'); let s0 = await sr(0);
  await drag(s0[0], s0[1], of.x + of.width / 2, of.y + of.height * .6);
  console.log('shelf records:', await M(p).locator('.mshelf .srec').count(), '| record to a room:', (await calls(p, /music_assistant\.play_media/)).split(' || ').pop());
  const wh = await M(p).locator('.wholeh').boundingBox(); s0 = await sr(1); await p.evaluate(() => { window.__calls.length = 0; });
  await drag(s0[0], s0[1], wh.x + wh.width / 2, wh.y + wh.height / 2);
  console.log('record to the whole house:', (await calls(p, /music_assistant\.play_media/)).slice(0, 90), '+', (await calls(p, /media_player\.join/)).slice(0, 40));
  await p.waitForTimeout(450); await p.evaluate(() => { window.__calls.length = 0; }); await M(p).locator('.mshelf .srec').nth(2).click(); await p.waitForTimeout(300);
  console.log('shelf tap:', (await calls(p, /play_media/)).slice(0, 90), '| ripples:', await M(p).locator('.mzone[data-playing] .zspk').count());
  await M(p).getByRole('button', { name: 'Max’s shelf' }).click(); await p.waitForTimeout(300); console.log('Max’s shelf on the map:', await M(p).locator('.mshelf .srec').count());
  // shelves: carry a record from the crate to a room on the little house
  await M(p).getByRole('tab', { name: 'Shelves' }).click(); await p.waitForTimeout(600);
  // (since 0.38.18 the little house comes up only while a record is carried: measure the room once it is up)
  const rec = await M(p).locator('.crate .st').first().boundingBox(); console.log('little house before carrying:', await M(p).locator('.map.snug').count());
  await p.mouse.move(rec.x + rec.width / 2, rec.y + rec.height / 3); await p.mouse.down(); await p.mouse.move(rec.x + rec.width / 2 + 40, rec.y + rec.height / 3 - 30, { steps: 4 }); await p.waitForTimeout(200);
  const off = await M(p).locator('.roompop .mz[data-zone="media_player.office"]').boundingBox();
  await p.mouse.move(off.x + off.width / 2, off.y + off.height / 2, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(350);
  console.log('record to a room:', (await calls(p, /music_assistant\.play_media/)).split(' || ').pop(), '| records:', await M(p).locator('.crate .st').count());
  await M(p).getByRole('tab', { name: 'Call a room' }).click(); await p.waitForTimeout(300);
  console.log('call house rooms:', await M(p).locator('.mz').count(), '| bubbles:', await M(p).locator('.bubble').count());
  await M(p).getByRole('button', { name: 'Close search' }).count().then((c) => console.log('search closed by default:', c === 0));
  await p.close();
  // the other ways of seeing the rooms: each one changes a volume by dragging, and adds a room
  for (const [view, grab, add] of [['dial', '.darc[data-zone="media_player.kitchen"] .dknob', null], ['desk', '.strip[data-zone="media_player.kitchen"] .fcap', /Add Office to the music/], ['cables', '.cab[data-zone="media_player.kitchen"] .cknob', /Add Office to the music/], ['scene', '.actor[data-zone="media_player.kitchen"] .agrab', null]]) {
    const v = await open('look=glass&page=music&mview=' + view); await v.evaluate(() => { (window.__calls ||= []).length = 0; }); if (view === 'scene') await v.waitForTimeout(800); // the rooms glide to their places first
    const g = await M(v).locator(grab).boundingBox(), cx = g.x + g.width / 2, cy = g.y + g.height / 2;
    await v.mouse.move(cx, cy); await v.mouse.down(); await v.mouse.move(cx + (view === 'dial' ? -14 : 0), cy - 20, { steps: 4 }); await v.mouse.move(cx + (view === 'dial' ? -30 : 0), cy - (view === 'dial' ? 30 : 44), { steps: 4 }); await v.mouse.up(); await v.waitForTimeout(300);
    let out = `${view} volume: ${(await calls(v, /volume_set/)).split(' || ').pop().slice(-60)}`;
    if (add) { await M(v).getByRole('button', { name: add }).click(); await v.waitForTimeout(300); out += ` | add: ${(await calls(v, /media_player\.join/)).slice(0, 70)}`; }
    else { await M(v).locator(view === 'dial' ? '.darc[data-zone="media_player.office"]' : '.actor[data-zone="media_player.office"] > svg').focus(); await v.keyboard.press('Enter'); await v.waitForTimeout(300); out += ` | add by key: ${(await calls(v, /media_player\.join/)).slice(0, 70)}`; }
    await M(v).locator(view === 'dial' ? '.darc[data-zone="media_player.kitchen"]' : view === 'desk' ? '.strip[data-zone="media_player.kitchen"] .vrail' : view === 'cables' ? '.cab[data-zone="media_player.kitchen"] .cknob' : '.actor[data-zone="media_player.kitchen"] .agrab').focus();
    await v.keyboard.press('ArrowDown'); await v.waitForTimeout(200); out += ` | key: ${(await calls(v, /volume_set/)).split(' || ').pop().slice(-28)}`;
    const box = await M(v).locator('.body').evaluate((e) => [...e.querySelectorAll('.bigdial, .desk, .rig, .vscene')].map((x) => { const r = x.getBoundingClientRect(), b = e.getBoundingClientRect(); return r.bottom <= b.bottom + 1 && r.height > 120; })[0]);
    console.log(out, '| fits:', box);
    if (view === 'scene') {
      // bring two rooms together to share the music, pull one away to stop it
      const mid = async (id) => { const b = await M(v).locator(`.actor[data-zone="${id}"] > svg`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
      const haul = async (from, to) => { await v.mouse.move(...from); await v.mouse.down(); await v.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 5 }); await v.mouse.move(...to, { steps: 5 }); await v.mouse.up(); await v.waitForTimeout(900); };
      await v.evaluate(() => { window.__calls.length = 0; });
      const al = await mid('media_player.alexs_homepod'), ki = await mid('media_player.kitchen'); await haul(al, [ki[0] + 30, ki[1] + 10]);
      console.log('scene together:', (await calls(v, /media_player\.join/)).slice(0, 110));
      const al2 = await mid('media_player.alexs_homepod'), sb = await M(v).locator('.vscene').boundingBox(); await haul(al2, [sb.x + sb.width - 60, sb.y + 50]);
      console.log('scene apart:', (await calls(v, /media_player\.unjoin/)).slice(0, 70));
      const sp = await open('look=glass&theme=space&page=music&mview=scene'); await sp.evaluate(() => { (window.__calls ||= []).length = 0; });
      const centre = await M(sp).locator('.core').boundingBox(), pl = await M(sp).locator('.actor.planet[data-zone="media_player.office"] > svg').boundingBox(), stage = await M(sp).locator('.vscene').boundingBox();
      const cx = centre.x + centre.width / 2, cy = centre.y + centre.height / 2, from = [pl.x + pl.width / 2, pl.y + pl.height / 2], on = [cx - stage.height * 0.36, cy];
      await sp.mouse.move(...from); await sp.mouse.down(); await sp.mouse.move((from[0] + on[0]) / 2, (from[1] + on[1]) / 2, { steps: 5 }); await sp.mouse.move(...on, { steps: 5 }); await sp.mouse.up(); await sp.waitForTimeout(600);
      console.log('orbit join:', (await calls(sp, /media_player\.join/)).slice(0, 110), '| rings:', await M(sp).locator('.ring').count(), '| moving:', await M(sp).locator('.arm[data-moving]').count());
      await sp.close();
      // the shelf in the world: carry a buoy to a room, and another to the music itself
      const sv = await open('look=glass&page=music&mview=scene'); await sv.evaluate(() => { (window.__calls ||= []).length = 0; });
      const bu = async (i) => { const b = await M(sv).locator('.sitem .puck').nth(i).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
      const carryTo = async (from, to) => { await sv.mouse.move(...from); await sv.mouse.down(); await sv.mouse.move(from[0] + 30, from[1] - 40, { steps: 4 }); await sv.mouse.move(...to, { steps: 6 }); await sv.mouse.up(); await sv.waitForTimeout(500); };
      const ob = await M(sv).locator('.actor[data-zone="media_player.office"] > svg').boundingBox(); await carryTo(await bu(0), [ob.x + ob.width / 2, ob.y + ob.height / 2]);
      let so = `scene shelf items: ${await M(sv).locator('.sitem').count()} | to a room: ${(await calls(sv, /play_media/)).slice(0, 96)}`;
      await sv.evaluate(() => { window.__calls.length = 0; }); const sb2 = await M(sv).locator('.puck.spot').boundingBox(); await carryTo(await bu(1), [sb2.x + sb2.width / 2, sb2.y + sb2.height / 2]);
      so += ` | to the music: ${(await calls(sv, /play_media/)).slice(0, 96)}`;
      await M(sv).locator('.slabel').click(); await sv.waitForTimeout(300); so += ` | next shelf: ${await M(sv).locator('.slabel b').innerText()}`;
      console.log(so); await sv.close();
      const pk = await M(v).locator('.puck.spot').boundingBox(), to = await M(v).locator('.actor[data-zone="media_player.lounge_room_sonos"]').boundingBox();
      await v.mouse.move(pk.x + 30, pk.y + 30); await v.mouse.down(); await v.mouse.move(pk.x + 120, pk.y + 100, { steps: 4 }); await v.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 5 }); await v.mouse.up(); await v.waitForTimeout(400);
      console.log('scene carry:', await calls(v, /transfer_queue/)); }
    if (view === 'cables') {
      // the record crate: flick with the keys, tap the front record to play it, carry one to the turntable; a sideways drag flicks and does not play
      await v.evaluate(() => { window.__calls.length = 0; });
      const front = () => M(v).locator('.cpick b').innerText();
      const first = await front(); await M(v).getByRole('button', { name: 'Flick forward' }).click(); await v.waitForTimeout(300);
      const f = await M(v).locator('.sleeve[data-front]').boundingBox(), fx = f.x + f.width / 2, fy = f.y + f.height / 2;
      await v.mouse.move(fx, fy); await v.mouse.down(); await v.mouse.move(fx + 40, fy + 3, { steps: 4 }); await v.mouse.move(fx + 70, fy + 4, { steps: 4 }); await v.mouse.up(); await v.waitForTimeout(500);
      console.log('crate sleeves:', await M(v).locator('.sleeve').count(), '| flicked forward then dragged back to the first:', (await front()) === first, '| flick played nothing:', !(await calls(v, /play_media/)));
      await M(v).locator('.sleeve[data-front]').click(); await v.waitForTimeout(300); console.log('crate tap front:', (await calls(v, /play_media/)).slice(0, 100));
      const s2 = await M(v).locator('.sleeve[data-front]').boundingBox(), tt = await M(v).locator('.ttable').boundingBox(); await v.evaluate(() => { window.__calls.length = 0; });
      await v.mouse.move(s2.x + s2.width / 2, s2.y + 30); await v.mouse.down(); await v.mouse.move(s2.x + s2.width / 2 + 8, s2.y - 30, { steps: 4 }); await v.mouse.move(tt.x + tt.width / 2, tt.y + tt.height / 2, { steps: 5 }); await v.mouse.up(); await v.waitForTimeout(400);
      console.log('crate record to the turntable:', (await calls(v, /play_media/)).slice(0, 100), '| wires:', await M(v).locator('.wire').count());
      await M(v).getByRole('button', { name: 'Max', exact: true }).click(); await v.waitForTimeout(300); console.log('crate divider:', await M(v).locator('.clabel b').innerText()); }
    if (view === 'desk') {
      // the jog wheel: a quarter turn clockwise moves the song on thirty seconds; the arrow keys move it ten
      await v.evaluate(() => { window.__calls.length = 0; });
      const jb = await M(v).locator('.jog').boundingBox(), jx = jb.x + jb.width / 2, jy = jb.y + jb.height / 2, R = jb.width * .36;
      await v.mouse.move(jx, jy - R); await v.mouse.down(); for (const a of [-70, -50, -30, -10, 0]) await v.mouse.move(jx + R * Math.cos(a * Math.PI / 180), jy + R * Math.sin(a * Math.PI / 180), { steps: 2 }); await v.mouse.up(); await v.waitForTimeout(300);
      let out2 = `jog quarter turn: ${(await calls(v, /media_seek/)).slice(-40)}`;
      await M(v).locator('.jog').focus(); await v.keyboard.press('ArrowLeft'); await v.waitForTimeout(200); out2 += ` | key: ${(await calls(v, /media_seek/)).split(' || ').pop().slice(-24)}`;
      console.log(out2);
      // the master fader moves every room with music by the same amount (backlog 160, 23 Nov: it always did. This line came after the moment pads' pages,
      // and Playwright's clock belongs to the browser context, so the page opened at 20:10 for the bedroom pad moved this page into the night as well:
      // the night screensaver came up over the desk and the drag only woke it. That page has a context of its own now, and the fader is tried before any other page.)
      await v.evaluate(() => { window.__calls.length = 0; }); const liveRooms = await M(v).locator('.strip[data-live][data-zone]').count();
      const m = await M(v).locator('.strip.master .fcap').boundingBox(); await v.mouse.move(m.x + 20, m.y + 10); await v.mouse.down(); await v.mouse.move(m.x + 20, m.y - 20, { steps: 4 }); await v.mouse.up(); await v.waitForTimeout(300);
      const moved = await v.evaluate(() => [...new Set(window.__calls.filter((c) => /volume_set/.test(c)).map((c) => c.split(' ')[1]))]);
      console.log('desk master moves:', moved.join(', '), '| every room with music:', liveRooms > 1 && moved.length === liveRooms);
      // the moment pads: a press finds the playlist and plays it; a pad with rooms plays there, lets other rooms go, sets the volume and joins the rest
      // (0.38.3: the pads are beside the House, and no longer on the Desk)
      { const hv = await open('look=glass&page=music&mview=house'); await hv.evaluate(() => { (window.__calls ||= []).length = 0; }); await M(hv).locator('.hpad', { hasText: 'Dance' }).click(); await hv.waitForTimeout(700);
        console.log('pad in the room in focus:', (await calls(hv, /music_assistant\.play_media/)).slice(0, 120), '| pads beside the House:', await M(hv).locator('.hpad').count(), '| pads on the Desk:', await M(v).locator('.mpad').count(), '| lit:', await M(hv).locator('.hpad[data-on]').innerText().then((t) => t.trim().split('\n').pop())); await hv.close(); }
      const pv = await open('look=glass&page=music&mview=house&moments=1'); await pv.evaluate(() => { (window.__calls ||= []).length = 0; });
      await M(pv).locator('.hpad', { hasText: 'Dinner' }).click(); await pv.waitForTimeout(700);
      console.log('pad on a named speaker:', await pv.evaluate(() => window.__calls.filter((c) => /play_media|join|volume_set/.test(c)).map((c) => c.slice(0, 104)).join(' || ')));
      await pv.evaluate(() => { window.__calls.length = 0; }); await M(pv).locator('.hpad', { hasText: 'Wind down' }).click(); await pv.waitForTimeout(700);
      console.log('pad in two rooms:', await pv.evaluate(() => window.__calls.filter((c) => /play_media|join|volume_set/.test(c)).map((c) => c.slice(0, 104)).join(' || ')));
      await pv.evaluate(() => { window.__calls.length = 0; }); await M(pv).locator('.hpad', { hasText: 'Tidy-up' }).click(); await pv.waitForTimeout(700);
      console.log('pad in every room:', await pv.evaluate(() => window.__calls.filter((c) => /play_media|media_player\.join/.test(c)).map((c) => c.slice(0, 190)).join(' || ')));
      await pv.close();
      // (a context of its own: Playwright's clock belongs to the context, so a page opened at 20:10 in this one put the desk page, still open, into the night too, and its night screensaver came up over the desk; backlog 160, 23 Nov)
      const nctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Australia/Perth', locale: 'en-AU' }), nv = await nctx.newPage(); nv.on('pageerror', (e) => errs.push(String(e)));
      await nv.clock.install({ time: new Date('2026-11-10T20:10:00+08:00') }); await nv.goto('http://localhost:' + PORT + '/?look=glass&page=music&mview=house&moments=1&mviews=all'); await nv.waitForFunction('window.__ready === true'); await nv.waitForTimeout(700);
      await M(nv).locator('.hpad', { hasText: 'Wind down' }).click(); await nv.waitForTimeout(500);
      console.log('bedroom pad asks first at night:', await M(nv).locator('fh-pin').count() === 1, '| nothing played yet:', !(await calls(nv, /play_media/))); await nctx.close();
      }
    await M(v).getByRole('button', { name: 'Change the view', exact: true }).click(); await v.waitForTimeout(200);
    if (view === 'dial') {
      // the big dial's surroundings: the tuner plays a favourite and then a station, a face opens the search for that person, the sleep fade starts a timer
      const dv = await open('look=glass&page=music&mview=dial&juke=1'); await dv.evaluate(() => { (window.__calls ||= []).length = 0; });
      const tb = await M(dv).locator('.tuner').boundingBox(), stops = await M(dv).locator('.tstop').allInnerTexts();
      await dv.mouse.click(tb.x + tb.width * (0.5 / stops.length), tb.y + 40); await dv.waitForTimeout(500);
      let dl = `tuner stops: ${stops.join(' | ')} | first: ${(await calls(dv, /play_media/)).slice(0, 92)}`;
      const nb = await M(dv).locator('.tneedle').boundingBox(), lastX = tb.x + tb.width * ((stops.length - 0.5) / stops.length);
      await dv.mouse.move(nb.x + 3, nb.y + 14); await dv.mouse.down(); await dv.mouse.move((nb.x + lastX) / 2, nb.y + 16, { steps: 4 }); await dv.mouse.move(lastX - 4, nb.y + 16, { steps: 4 }); await dv.mouse.up(); await dv.waitForTimeout(500);
      dl += ` | slid to the last: ${(await calls(dv, /media_player\.play_media/)).split(' || ').pop().slice(0, 110)}`;
      console.log(dl);
      console.log('up next:', (await M(dv).locator('.dn b').allInnerTexts()).join(', '), '| whose turn:', await M(dv).locator('.dwho').innerText());
      await M(dv).locator('.dsleep').click(); await dv.waitForTimeout(400); console.log('sleep fade:', (await calls(dv, /fh_music_sleep/)).slice(0, 130), '|', await M(dv).locator('.dsleep span span').innerText());
      await M(dv).getByRole('button', { name: /^Riley chooses a song/ }).click(); await dv.waitForTimeout(400); console.log('a face opens the search:', await M(dv).locator('.banner').innerText().then((t) => t.slice(0, 44)));
      await dv.close();
      // locked to the house map: a speaker found elsewhere is not shown, a home speaker that cannot be reached stays, marked offline, and cannot be added
      const lk = await open('look=glass&page=music&mview=house&moff=office,rileys_homepod&mextra=1'); await lk.evaluate(() => { (window.__calls ||= []).length = 0; });
      console.log('locked: rooms', await M(lk).locator('.mzone').count(), '| boardroom shown:', await M(lk).locator('.mzone[data-zone="media_player.boardroom"]').count(), '| offline:', await M(lk).locator('.mzone[data-offline]').count(), '| note:', await M(lk).locator('.offnote').innerText(),
        '| add buttons on offline rooms:', await M(lk).locator('.mzone[data-offline] .join').count());
      await M(lk).locator('.wholeh').click(); await lk.waitForTimeout(400); console.log('whole house skips offline:', (await calls(lk, /media_player\.join/)).slice(0, 200));
      await lk.close();
    }
    if (view === 'dial') console.log('picker cards:', await M(v).locator('.vcard').count());
    await v.close();
  }
  const hd = await open('look=glass&page=music&mview=house&mhide=media_player.office');
  console.log('hidden speaker: rooms', await M(hd).locator('.mzone').count(), '| office shown:', await M(hd).locator('.mzone[data-zone="media_player.office"]').count());
  await hd.close();
  const n = await open('look=glass&page=music&mview=house', '20:10');
  console.log('asleep rooms at 20:10:', await M(n).locator('.mzone[data-asleep]').count());
  await M(n).getByRole('button', { name: /Add Riley’s room to the music/ }).click(); await n.waitForTimeout(300);
  console.log('bedroom asks first:', await M(n).locator('fh-pin').count() === 1, '| no join yet:', !(await calls(n, /media_player\.join/)));
  await M(n).locator('fh-pin').getByRole('button', { name: /Cancel|Close/ }).first().click().catch(() => {}); await n.waitForTimeout(200);
  await M(n).locator('.wholeh').click(); await n.waitForTimeout(300);
  console.log('whole house asks first at night:', await M(n).locator('fh-pin').count() === 1, '| no join yet:', !(await calls(n, /media_player\.join/)));
  await n.close();
}
let page = await open('look=glass&page=music&mview=list');
// rooms: add Office, everywhere, just kitchen, move
await M(page).getByRole('button', { name: /Add Office to the music/ }).click(); await page.waitForTimeout(300);
console.log('join:', await calls(page, /media_player\.join/), '| in mix:', await M(page).locator('.spk.inmix').count());
await M(page).getByRole('button', { name: 'Whole house' }).click(); await page.waitForTimeout(300); console.log('everywhere in mix:', await M(page).locator('.spk.inmix').count());
await M(page).getByRole('button', { name: /^Just Kitchen/ }).click(); await page.waitForTimeout(300); console.log('after just-kitchen in mix:', await M(page).locator('.spk.inmix').count());
await M(page).getByRole('button', { name: 'Move the music here' }).first().click(); await page.waitForTimeout(400); console.log('move:', await calls(page, /transfer_queue/), '| now', await M(page).locator('.stage').innerText().then((t) => t.split('\n')[0]));
await M(page).getByRole('button', { name: /^Night/ }).click(); await page.waitForTimeout(200); console.log('tv night sound:', await calls(page, /switch\./));
// search → play next, radio, pin
await M(page).getByRole('button', { name: 'Search for music' }).click(); await page.waitForTimeout(200);
for (const k of 'Blu') await M(page).locator('.key', { hasText: new RegExp('^' + k + '$', 'i') }).first().click();
await M(page).getByRole('button', { name: 'Search', exact: true }).click(); await page.waitForTimeout(500);
console.log('typed:', await M(page).locator('input.field').inputValue(), '| hits:', await M(page).locator('.hit').count(), '| fits:', await M(page).locator('.hits').evaluate((e) => e.scrollHeight <= e.clientHeight + 2));
await M(page).locator('.hit').nth(3).click(); await M(page).getByRole('button', { name: 'Play next' }).click(); await page.waitForTimeout(200); console.log('next:', await calls(page, /music_assistant\.play_media/));
await M(page).getByRole('button', { name: /Radio from this/ }).click(); await page.waitForTimeout(200); console.log('radio:', await calls(page, /radio_mode/));
await M(page).getByRole('button', { name: /Pin$/ }).click(); await page.waitForTimeout(200);
for (const d of '1234') await M(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(300);
await M(page).locator('.setrow', { hasText: 'Max' }).getByRole('button', { name: /Pin as calm/ }).click(); await page.waitForTimeout(400); console.log('pin:', await calls(page, /todo\.add_item/));
// put a search result on a moment pad (already behind the PIN), then the pad plays it
await M(page).locator('.hit').nth(5).click(); const padded = await M(page).locator('.hit').nth(5).locator('.tx b').innerText(); await M(page).getByRole('button', { name: /Pin$/ }).click(); await page.waitForTimeout(200);
for (const d of '1234') await M(page).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(300);
await M(page).getByRole('button', { name: /Put it on the Dance pad/ }).click(); await page.waitForTimeout(300);
console.log('put on a pad:', await page.evaluate(() => localStorage.getItem('fh-moments')).then((t) => t.slice(0, 90)), '| was', padded);
await M(page).getByRole('button', { name: 'Close search' }).click(); await page.waitForTimeout(200);
await M(page).getByRole('tab', { name: 'Shelves' }).click(); await M(page).getByRole('button', { name: /Max$/ }).click(); await page.waitForTimeout(500);
console.log('Max shelf items:', await M(page).locator('.st').count());
await M(page).locator('.st').first().click(); await page.waitForTimeout(300); console.log('shelf play:', await calls(page, /music_assistant\.play_media/));
// call a room
await M(page).getByRole('tab', { name: 'Call a room' }).click(); await M(page).getByRole('button', { name: 'Office' }).click(); await M(page).getByRole('button', { name: 'Dinner’s ready!' }).click(); await M(page).getByRole('button', { name: 'Call', exact: true }).click(); await page.waitForTimeout(300);
console.log('call:', await calls(page, /tts_get_url|play_announcement|tts\.speak/));
// heart, sleep, keep going
// (0.38.1: the full player comes over the page from the small one)
if (!(await M(page).locator('.stage').isVisible())) { await M(page).getByRole('button', { name: 'Show the full player' }).click(); await page.waitForTimeout(350); }
await M(page).getByRole('button', { name: /Save this song/ }).click(); await M(page).getByRole('button', { name: /Sleep 30/ }).click(); await page.waitForTimeout(200); console.log('heart+sleep:', await calls(page, /button\.press|fh_music_sleep/));
await page.close();
// jukebox: fair order and feeding
page = await open('look=orbit&page=music&mtab=juke'); await page.evaluate(() => { window.__noNext = true; }); 
console.log('juke next label:', await M(page).locator('.pickrow[data-next]').innerText().then((t) => t.replace(/\n/g, ' '))); /* (batch 45) the pick already handed to the room reads "Up next": whose turn is next is the row marked so */
await page.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music'); m._qKey = ''; m.requestUpdate(); }); await page.waitForTimeout(600);
console.log('juke fed:', await calls(page, /music_assistant\.play_media/), '| waiting:', await M(page).locator('.pickrow[data-at="wait"]').count()); /* (batch 45) a pick handed to the room is no longer greyed at once: count the ones still waiting */
await page.screenshot({ path: path.join(PREV, 'shots', 'c-juke-orbit.png') }); await page.close();
// bedtime shelf (Max, 7:10 pm) + DJ banner + tidy song
page = await open('look=fridge&page=music&mtab=shelves&shelf=Max', '19:10'); await page.waitForTimeout(400);
console.log('wind-down shelf items:', await M(page).locator('.st').count(), '| banner:', await M(page).locator('.banner').innerText());
await M(page).locator('.st').first().click(); await page.waitForTimeout(300); console.log('bedtime play:', await calls(page, /play_media|fh_music_sleep/));
await page.screenshot({ path: path.join(PREV, 'shots', 'c-shelf-fridge.png') }); await page.close();
// after bedtime every way of starting music in a sleeping bedroom asks a parent first (not only "add this room")
{ const pinUp = async (pg) => await M(pg).locator('fh-pin').count() === 1, shut = async (pg) => { await M(pg).locator('fh-pin button[aria-label="Cancel"]').click().catch(() => {}); await pg.waitForTimeout(200); };
  const quiet = async (pg) => !(await calls(pg, /media_play|play_media|media_player\.join|transfer_queue/));
  const b = await open('page=music&look=glass&mview=house', '20:30');
  await M(b).locator('.mzone[data-zone="media_player.charlies_homepod"] .puck').click(); await b.waitForTimeout(300);
  console.log('paused record in a sleeping room asks first:', await pinUp(b), '| nothing sent:', await quiet(b)); await shut(b);
  await M(b).locator('.mzone[data-zone="media_player.rileys_homepod"] .zname').click(); await b.waitForTimeout(200);
  await M(b).locator('.nowbar .ngo').click(); await b.waitForTimeout(300);
  console.log('play key with a sleeping room in focus asks first:', await pinUp(b), '| nothing sent:', await quiet(b)); await shut(b);
  await M(b).locator('[role=tab][aria-label="Radio"]').click(); await b.waitForTimeout(400); await M(b).locator('.presets .st').first().click(); await b.waitForTimeout(300);
  console.log('radio with a sleeping room in focus asks first:', await pinUp(b), '| nothing sent:', await quiet(b)); await b.close();
  const s = await open('page=music&look=glass&mtab=shelves&shelf=Riley', '20:30');
  await M(s).locator('.covers .st').first().click(); await s.waitForTimeout(300);
  console.log('a sleeping child’s own shelf asks first:', await pinUp(s), '| nothing sent:', await quiet(s));
  for (const d of '1234') await M(s).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await s.waitForTimeout(400);
  console.log('with the PIN it plays, asked once:', !(await pinUp(s)), await calls(s, /play_media/)); await s.close();
  const l = await open('page=music&look=glass&mview=list', '20:30');
  await M(l).locator('.spk', { hasText: 'Riley' }).locator('.join').click(); await l.waitForTimeout(300);
  console.log('list view add of a sleeping room asks first:', await pinUp(l), '| nothing sent:', await quiet(l)); await l.close();
  const d = await open('page=music&look=glass&mview=house', '16:20');
  await M(d).locator('.mzone[data-zone="media_player.rileys_homepod"] .zname').click(); await M(d).locator('.nowbar .ngo').click(); await d.waitForTimeout(300);
  console.log('daytime: no PIN:', !(await pinUp(d))); await d.close(); }
// the Big Dial's arcs must be draggable by finger (the browser must not take the gesture for scrolling)
{ const t = await open('page=music&look=glass&mview=dial');
  console.log('dial arcs take touch drags:', await t.evaluate(() => getComputedStyle(document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot.querySelector('.bigdial > svg')).touchAction)); await t.close(); }
// review fixes (0.17.0): gestures, guards and undo
{ const box = async (pg, sel) => await M(pg).locator(sel).first().boundingBox(), toast = async (pg) => (await M(pg).locator('.toast').textContent() ?? '').trim().replace(/\s+/g, ' ');
  const c = await open('page=music&look=glass&mview=cables');
  const sl = await box(c, '.sleeve[data-front]'), dk = await box(c, '[data-drop="deck"]');
  await c.mouse.move(sl.x + sl.width / 2, sl.y + sl.height / 2); await c.mouse.down(); for (let i = 1; i <= 12; i++) await c.mouse.move(sl.x + sl.width / 2 + ((dk.x + dk.width / 2 - sl.x - sl.width / 2) * i) / 12, sl.y + sl.height / 2); await c.mouse.up(); await c.waitForTimeout(400);
  console.log('crate: a record dragged straight across to the turntable plays:', !!(await calls(c, /play_media/))); await c.close();
  const w = await open('page=music&look=glass&mview=house');
  const rec = await box(w, '.srec'); await w.mouse.move(rec.x + rec.width / 2, rec.y + rec.height / 2); await w.mouse.down(); await w.mouse.move(rec.x + rec.width / 2 + 9, rec.y + rec.height / 2 + 11, { steps: 3 }); await w.mouse.up(); await w.waitForTimeout(500);
  console.log('a wobbly tap on a shelf record still plays:', !!(await calls(w, /play_media/)));
  await M(w).locator('[data-drop="all"]').first().click(); await w.waitForTimeout(500);
  console.log('whole house says so and offers Undo:', await toast(w));
  await M(w).locator('.toast button').click(); await w.waitForTimeout(900);
  console.log('undo lets the rooms go:', !!(await calls(w, /unjoin/)), '|', await toast(w)); await w.close();
  const d = await open('page=music&look=glass&mview=dial');
  await M(d).locator('.dsleep').click(); await d.waitForTimeout(300); await M(d).locator('.dsleep').click(); await d.waitForTimeout(300);
  console.log('sleep fade, second tap cancels:', await toast(d), '|', await calls(d, /script\.turn_off/)); await d.close();
  const k = await open('page=music&look=glass&mtab=call', '19:45');
  await M(k).locator('.mz[data-zone="media_player.charlies_homepod"]').click(); await M(k).locator('.bubble').first().click(); await M(k).locator('.sayit').click(); await k.waitForTimeout(300);
  console.log('call to a sleeping room before quiet time asks first:', await M(k).locator('fh-pin').getAttribute('reason'), '| nothing said:', !(await calls(k, /play_announcement|tts/)));
  for (let n = 0; n < 3; n++) { for (const x of '9999') await M(k).locator('fh-pin').getByRole('button', { name: x, exact: true }).click(); await k.waitForTimeout(600); }
  console.log('three wrong PINs:', (await M(k).locator('fh-pin .note').textContent()).trim(), '| keys off:', await M(k).locator('fh-pin .grid button[disabled]').count());
  await k.evaluate(() => localStorage.removeItem('fh-pin-rest')); await k.close(); // (batch 53) the rest is kept in this browser: the pages after this one start without it
  const j = await open('page=music&look=glass&mtab=juke&juke=1');
  await M(j).locator('.coin', { hasText: 'Max' }).click(); await j.waitForTimeout(500);
  const pics = await M(j).locator('.jcovers .st').count(); await M(j).locator('.jcovers .st').first().click(); await j.waitForTimeout(400);
  console.log('jukebox turn by pictures:', pics, '|', await toast(j), '| tallies shown:', await M(j).locator('.tally').count());
  await M(j).getByRole('button', { name: 'Clear', exact: true }).click(); await j.waitForTimeout(300); const gone = await M(j).locator('.pickrow').count(); await M(j).locator('.toast button').click(); await j.waitForTimeout(300);
  console.log('clear then undo:', gone, '→', await M(j).locator('.pickrow').count()); await j.close();
  const q = await open('page=music&look=glass&mview=scene'); await q.evaluate(() => document.querySelector('family-hub-card').shadowRoot.querySelector('.fh').setAttribute('data-calm', '')); await q.waitForTimeout(1500);
  console.log('calm mode, animations still running:', await q.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot; return r.getAnimations ? r.getAnimations().filter((a) => a.playState === 'running').length : -1; })); await q.close(); }
// 0.18.0: on a wide screen the view's controls share the title row, so the view gets the height
{ for (const v of ['house', 'cables', 'desk', 'scene', 'dial']) { const o = await open('page=music&look=glass&mview=' + v);
    const b = await M(o).locator(v === 'house' ? '.map' : v === 'cables' ? '.rig' : v === 'desk' ? '.desk' : v === 'scene' ? '.vscene' : '.dialwrap').first().boundingBox();
    console.log(`stage height, ${v}:`, Math.round(b?.height ?? 0), '| view button in the title row:', await M(o).locator('.mhead .viewbtn').count() === 1, '| hint shows then goes on a touch:', await M(o).locator('.hint[data-on]').count(), '→', (await o.mouse.click(640, 400), await o.waitForTimeout(200), await M(o).locator('.hint[data-on]').count())); await o.close(); }
  const t = await open('page=music&look=glass&mview=house'); await t.setViewportSize({ width: 800, height: 1280 }); await t.waitForTimeout(500);
  console.log('portrait keeps the two rows:', await M(t).locator('.acts .viewbtn').count() === 1); await t.close(); }
// 0.19.0: quiet life behind the page, off in calm mode
{ const amb = (pg) => pg.evaluate(() => { const c = document.querySelector('family-hub-card').shadowRoot, a = c.querySelector('fh-ambient'), fh = c.querySelector('.fh'); return { layer: !!a, always: a ? Math.min(1, a.shadowRoot.querySelectorAll('*:not(.guest):not(.guest *)').length) : 0, guest: a?.shadowRoot.querySelector('.guest')?.dataset.kind ?? '', touch: a ? getComputedStyle(a).pointerEvents : '', jiggle: fh.getAnimations().some((x) => x.animationName === 'fjig') }; });
  for (const [qs, name] of [['look=orbit&page=planner&guest=saucer', 'orbit'], ['look=glass&theme=space&page=planner&guest=shoot', 'glass space'], ['look=glass&theme=sea&page=planner&guest=gulls', 'glass sea'], ['look=glass&theme=reef&page=planner&guest=turtle', 'glass reef'], ['look=glass&theme=bush&page=planner&guest=roo', 'glass bush'], ['look=fridge&page=planner&guest=ants', 'fridge'], ['look=orbit&page=planner&guest=saucer&calm=1', 'orbit, calm'], ['look=fridge&page=planner&calm=1', 'fridge, calm'], ['look=orbit&page=planner&ambient=0', 'orbit, switched off']]) {
    const o = await open(qs); await o.waitForTimeout(300); console.log(`ambient, ${name}:`, JSON.stringify(await amb(o))); await o.close(); } }
// 0.20.0: one grammar: a lead action per page, one selected style per look, a touch that answers at once
{ for (const look of ['glass', 'fridge', 'orbit', 'sports']) { const o = await open(`look=${look}&page=planner`);
    const r = await o.evaluate(() => { const c = document.querySelector('family-hub-card').shadowRoot, cs = (e) => getComputedStyle(e), lead = c.querySelectorAll('.lead'), seg = c.querySelector(".seg button[aria-pressed='true']"), off = c.querySelector(".seg button[aria-pressed='false']");
      const solid = [...c.querySelectorAll('button')].filter((b) => cs(b).backgroundColor === cs(lead[0]).backgroundColor && b.offsetParent).length;
      return { leads: lead.length, leadH: Math.round(lead[0].getBoundingClientRect().height), sameFillAsLead: solid, selected: cs(seg).backgroundColor, unselected: cs(off).backgroundColor, selText: cs(seg).color, pressMs: cs(c.querySelector('.tap')).transitionDuration.split(',')[0].trim() }; });
    console.log(`grammar, ${look}:`, JSON.stringify(r)); await o.close(); } }
// 0.21.0: the tick. Planner reminders tick off their to-do item; rows answer the touch and keep their place for four seconds
{ const C = (pg) => pg.locator('family-hub-card');
  const pl = await open('look=glass&page=planner'); const rems = C(pl).locator('button.rem'); const n0 = await rems.count(), first = (await rems.first().textContent()).trim();
  const h = Math.round((await rems.first().boundingBox()).height); await rems.first().click(); await pl.waitForTimeout(250);
  console.log('reminder rows:', n0, '| height:', h, '| ticked at once:', await rems.first().evaluate((e) => e.classList.contains('done') && !!e.querySelector('.check svg')), '|', await calls(pl, /todo\.update_item/));
  await rems.first().click(); await pl.waitForTimeout(250); console.log('tapped again puts it back:', await rems.first().evaluate((e) => !e.classList.contains('done')), '|', (await calls(pl, /todo\.update_item/)).includes('needs_action'));
  await rems.first().click(); await pl.waitForTimeout(4700); console.log('after four seconds it has gone:', n0, '→', await rems.count(), '| still listed:', (await rems.allTextContents()).some((t) => t.trim() === first)); await pl.close();
  const g = await open('look=glass&page=groceries'); const G = g.locator('fh-groceries'); const row = G.locator('button.item:not(.done)').first(), name = (await row.locator('.txt').textContent()).trim();
  const before = await G.locator('button.item').allTextContents(); await row.click(); await g.waitForTimeout(250);
  const mid = await G.locator('button.item').allTextContents();
  console.log('grocery ticked at once and stays put:', await G.locator('button.item', { hasText: name }).first().evaluate((e) => e.classList.contains('done')), JSON.stringify(before) === JSON.stringify(mid), '| min row height:', Math.min(...await G.locator('button.item').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)))));
  await g.waitForTimeout(4300); console.log('then moves to the trolley:', JSON.stringify(await G.locator('button.item').allTextContents()) !== JSON.stringify(mid)); await g.close(); }
await polish();
// a speaker that is not on the house map (another network's, say) is never swept up by Whole house or Everyone
{ const p = await open('look=glass&page=music&mview=list&mextra=1'); await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music'); return { all: m._list.length, home: m._homeList.length, extraInHome: m._homeList.some((x) => x.entity_id === 'media_player.boardroom') }; });
  await p.evaluate(() => { window.__calls = []; const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music'); m._everywhere(true, m._list.find((x) => x.state === 'playing')); }); await p.waitForTimeout(500);
  const joined = await p.evaluate(() => (window.__calls || []).filter((c) => c.includes('media_player.join')).join(' '));
  console.log('unmapped speaker: listed', r.all, '| counts as the house', r.home, '| swept up by Whole house:', r.extraInHome || /boardroom/.test(joined), '(expect false)'); await p.close(); }
// ---- batch 62 (R-080, in part): one drag, one step; a sleeping bedroom asks. Each line is wrapped, so a missing element prints one FAIL line ----
// On a locked shared screen one drag, press or key raises a room by 15 at most; lowering is free; "Back to N" restores; a parent's window and a
// parent's own screen lift the step. After a bedroom's bedtime every raise there asks a parent first ("Turn … up? It is after bedtime."), on the knob,
// the step buttons and the keys; a press on the tile's body (batch 19) sends no volume, so it brings up no pad.
{ const ok62 = (name, cond, got = '') => console.log(`${cond ? 'ok  ' : 'FAIL'} batch 62: ${name}${cond ? '' : `  [${typeof got === 'string' ? got : JSON.stringify(got)}]`}`);
  const step = async (name, f) => { try { await f(); } catch (e) { ok62(name, false, String(e).split('\n')[0].slice(0, 160)); } };
  const ctxs = [];
  const wall = async (qs, time = '16:20', own = false) => { while (ctxs.length) await ctxs.pop().close().catch(() => {}); const c = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Australia/Perth', locale: 'en-AU' }); ctxs.push(c);
    if (own) await c.addInitScript(() => { try { localStorage.setItem('fh-parent-device', '1'); } catch { /* none */ } });
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
    await p.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await p.goto('http://localhost:' + PORT + '/?' + qs + ALLV(qs)); await p.waitForFunction('window.__ready === true'); await p.waitForTimeout(700);
    await p.evaluate(() => { (window.__calls ||= []).length = 0; }); return p; };
  const levels = (p, id) => p.evaluate((id) => (window.__calls || []).filter((c) => /volume_set/.test(c) && c.includes(id)).map((c) => Number((c.match(/"volume_level":([\d.]+)/) || [])[1])), id);
  const KIT = 'media_player.kitchen', BED = 'media_player.rileys_homepod';
  // a drag that starts on the room's knob in the House view and goes well past the top of its travel
  const knobUp = async (p, id) => { const z = await M(p).locator(`.mzone[data-zone="${id}"]`).boundingBox(), g = await M(p).locator(`.mzone[data-zone="${id}"] .grab`).boundingBox(), x = g.x + g.width / 2, y = g.y + g.height / 2;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y - 20, { steps: 4 }); await p.mouse.move(x, z.y - 60, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400); };
  const knobDown = async (p, id) => { const z = await M(p).locator(`.mzone[data-zone="${id}"]`).boundingBox(), g = await M(p).locator(`.mzone[data-zone="${id}"] .grab`).boundingBox(), x = g.x + g.width / 2, y = g.y + g.height / 2;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 20, { steps: 4 }); await p.mouse.move(x, z.y + z.height + 60, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400); };
  // the List view's shared slider, dragged from its start to its end
  const railAcross = async (p, id) => { const r = await M(p).locator(`.spk[data-zone="${id}"] .vrail`).boundingBox(); await p.mouse.move(r.x + 30, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x + 60, r.y + r.height / 2, { steps: 3 }); await p.mouse.move(r.x + r.width + 40, r.y + r.height / 2, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(400); };
  const pad = async (p) => { const n = await M(p).locator('fh-pin').count(); return n ? await M(p).locator('fh-pin').getAttribute('reason') : ''; };
  const ASK = /^Turn .+ up\? It is after bedtime\.$/;
  const top = (a) => (a.length ? Math.max(...a) : 0);

  await step('locked wall, House view: a drag from 35 to the top of the kitchen\'s knob sends no level above 0.5', async () => {
    const p = await wall('look=glass&page=music&mview=house'); await knobUp(p, KIT); const l = await levels(p, KIT);
    ok62('locked wall, House view: a drag from 35 to the top of the kitchen\'s knob sends no level above 0.5', l.length > 0 && top(l) <= 0.5 && top(l) > 0.35, l); });
  await step('locked wall, List view (the shared slider): a drag from 35 across the kitchen\'s rail sends no level above 0.5', async () => {
    const p = await wall('look=glass&page=music&mview=list'); await railAcross(p, KIT); const l = await levels(p, KIT);
    ok62('locked wall, List view (the shared slider): a drag from 35 across the kitchen\'s rail sends no level above 0.5', l.length > 0 && top(l) <= 0.5 && top(l) > 0.35, l); });
  await step('after bedtime: a drag to the top of an asleep bedroom\'s knob asks first and sends nothing; Cancel puts it back; the PIN sends one step', async () => {
    const p = await wall('look=glass&page=music&mview=house', '20:10'); const asleep = await M(p).locator(`.mzone[data-zone="${BED}"][data-asleep]`).count();
    await knobUp(p, BED); const why = await pad(p), sent = await levels(p, BED);
    if (why) { await M(p).locator('fh-pin [data-act="pin-cancel"]').click(); await p.waitForTimeout(400); } const shown = (await M(p).locator(`.mzone[data-zone="${BED}"] .zvol`).innerText()).trim(), after = await levels(p, BED);
    await p.evaluate(() => { window.__calls.length = 0; }); await knobUp(p, BED); if (await pad(p)) { for (const d of '1234') await M(p).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await p.waitForTimeout(600); } const done = await levels(p, BED);
    ok62('after bedtime: a drag to the top of an asleep bedroom\'s knob asks first and sends nothing; Cancel puts it back; the PIN sends one step', asleep === 1 && ASK.test(why) && !sent.length && !after.length && shown === '30' && done.length === 1 && done[0] === 0.45, { asleep, why, sent, shown, after, done }); });
  await step('after bedtime: "Louder" on an asleep bedroom sends no volume_set and asks first', async () => {
    const p = await wall('look=glass&page=music&mview=house', '20:10'); await M(p).locator(`.mzone[data-zone="${BED}"] .vstep[data-step="up"]`).click(); await p.waitForTimeout(400);
    const why = await pad(p), sent = await levels(p, BED);
    ok62('after bedtime: "Louder" on an asleep bedroom sends no volume_set and asks first', ASK.test(why) && !sent.length, { why, sent }); });
  await step('after bedtime, List view (the shared slider): a drag across an asleep bedroom\'s rail asks first and sends nothing', async () => {
    const p = await wall('look=glass&page=music&mview=list', '20:10'); await railAcross(p, BED); const why = await pad(p), sent = await levels(p, BED);
    ok62('after bedtime, List view (the shared slider): a drag across an asleep bedroom\'s rail asks first and sends nothing', ASK.test(why) && !sent.length, { why, sent }); });
  await step('after bedtime: "Louder" then the PIN sends 0.35; a press outside the pad puts the level back and sends nothing', async () => {
    const p = await wall('look=glass&page=music&mview=house', '20:10'); const up = M(p).locator(`.mzone[data-zone="${BED}"] .vstep[data-step="up"]`);
    await up.click(); await p.waitForTimeout(700); const shownAsking = (await M(p).locator(`.mzone[data-zone="${BED}"] .zvol`).innerText()).trim();
    await p.mouse.click(30, 1000); await p.waitForTimeout(500); const gone = !(await pad(p)), back = (await M(p).locator(`.mzone[data-zone="${BED}"] .zvol`).innerText()).trim(), none = await levels(p, BED);
    await up.click(); await p.waitForTimeout(500); for (const d of '1234') await M(p).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await p.waitForTimeout(600); const sent = await levels(p, BED);
    ok62('after bedtime: "Louder" then the PIN sends 0.35; a press outside the pad puts the level back and sends nothing', shownAsking === '35' && gone && back === '30' && !none.length && sent.length === 1 && sent[0] === 0.35, { shownAsking, gone, back, none, sent }); });
  await step('after bedtime, with the house\'s 5-minute window: the PIN sends what the thumb showed (0.45), not the top', async () => {
    const p = await wall('look=glass&page=music&mview=house&unlock=5', '20:10'); await knobUp(p, BED); const why = await pad(p), shown = (await M(p).locator(`.mzone[data-zone="${BED}"] .zvol`).innerText()).trim();
    if (why) { for (const d of '1234') await M(p).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await p.waitForTimeout(600); } const sent = await levels(p, BED);
    ok62('after bedtime, with the house\'s 5-minute window: the PIN sends what the thumb showed (0.45), not the top', ASK.test(why) && shown === '45' && sent.length === 1 && sent[0] === 0.45, { why, shown, sent }); });
  await step('after bedtime: the arrow key on an asleep bedroom\'s knob asks first', async () => {
    const p = await wall('look=glass&page=music&mview=house', '20:10'); await M(p).locator(`.mzone[data-zone="${BED}"] .grab`).focus(); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(400);
    const why = await pad(p), sent = await levels(p, BED);
    ok62('after bedtime: the arrow key on an asleep bedroom\'s knob asks first', ASK.test(why) && !sent.length, { why, sent }); });
  await step('after bedtime: "Quieter" on an asleep bedroom sends at once, with no pad (guard)', async () => {
    const p = await wall('look=glass&page=music&mview=house', '20:10'); await M(p).locator(`.mzone[data-zone="${BED}"] .vstep[data-step="down"]`).click(); await p.waitForTimeout(400);
    const why = await pad(p), sent = await levels(p, BED);
    ok62('after bedtime: "Quieter" on an asleep bedroom sends at once, with no pad (guard)', !why && sent.length === 1 && sent[0] === 0.25, { why, sent }); });
  await step('after bedtime: a tap with a 12 px upward slip on an asleep bedroom\'s tile shows no pad and sends nothing (guard since batch 19)', async () => {
    const p = await wall('look=glass&page=music&mview=house', '20:10'); const z = await M(p).locator(`.mzone[data-zone="${BED}"]`).boundingBox();
    // a point on the tile's body: not its knob, step buttons, name, add button or music
    const pt = await M(p).locator(`.mzone[data-zone="${BED}"]`).evaluate((el) => { const r = el.getBoundingClientRect(), root = el.getRootNode();
      for (const fy of [0.45, 0.35, 0.55, 0.65]) for (const fx of [0.3, 0.7, 0.2, 0.8]) { const x = r.left + r.width * fx, y = r.top + r.height * fy, t = root.elementFromPoint(x, y); if (t && el.contains(t) && !t.closest('.grab, .vstep, .zname, .join, .puck')) return [x, y]; } return null; });
    if (!pt) throw new Error('no point on the tile\'s body');
    await p.mouse.move(pt[0], pt[1]); await p.mouse.down(); await p.mouse.move(pt[0], pt[1] - 6, { steps: 2 }); await p.mouse.move(pt[0], pt[1] - 12, { steps: 2 }); await p.mouse.up(); await p.waitForTimeout(400);
    const why = await pad(p), sent = await levels(p, BED);
    ok62('after bedtime: a tap with a 12 px upward slip on an asleep bedroom\'s tile shows no pad and sends nothing (guard since batch 19)', !why && !sent.length, { why, sent, z: Math.round(z.height) }); });
  await step('locked wall: "Back to 80" after a slip down sends 0.8 (it restores, not held to the step; guard)', async () => {
    const p = await wall('look=glass&page=music&mview=house');
    await p.evaluate((id) => document.querySelector('family-hub-card').hass.callService('media_player', 'volume_set', { entity_id: id, volume_level: 0.8 }), KIT); await p.waitForTimeout(600);
    await p.evaluate(() => { window.__calls.length = 0; }); await knobDown(p, KIT); const slip = await levels(p, KIT);
    const back = M(p).locator('.toast button', { hasText: 'Back to 80' }); await back.dispatchEvent('click'); await p.waitForTimeout(500); const l = await levels(p, KIT);
    ok62('locked wall: "Back to 80" after a slip down sends 0.8 (it restores, not held to the step; guard)', slip.length === 1 && slip[0] < 0.5 && l.length === 2 && l[1] === 0.8, { slip, l }); });
  await step('a parent\'s window open (one right PIN for Looks): the same drag sends 1.0 (guard)', async () => {
    const p = await wall('look=glass&page=music&mview=house&unlock=5'); const C = p.locator('family-hub-card');
    await p.evaluate(() => { document.querySelector('family-hub-card')._sheet = 'more'; }); await C.locator('.sheet[data-sheet="more"] [data-act="looks"]').click(); await p.waitForTimeout(400);
    for (const d of '1234') await C.locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await p.waitForTimeout(500);
    await p.evaluate(() => { document.querySelector('family-hub-card')._sheet = ''; }); await p.waitForTimeout(400);
    const lock = (await C.locator('header [data-act="lock"]').getAttribute('aria-label').catch(() => '')) ?? '';
    await p.evaluate(() => { window.__calls.length = 0; }); await knobUp(p, KIT); const l = await levels(p, KIT);
    ok62('a parent\'s window open (one right PIN for Looks): the same drag sends 1.0 (guard)', /^Unlocked for parents/.test(lock) && top(l) === 1, { lock, l }); });
  await step('a screen marked a parent\'s own: a drag across the List view\'s rail sends 1.0 (guard)', async () => {
    const p = await wall('look=glass&page=music&mview=list', '16:20', true); await railAcross(p, KIT); const l = await levels(p, KIT);
    ok62('a screen marked a parent\'s own: a drag across the List view\'s rail sends 1.0 (guard)', top(l) === 1, l); });
  for (const c of ctxs) await c.close().catch(() => {});
}
// ---- end batch 62 ----
// ---- what the printed values of the sections above must say (23 Nov 2026, plan section 3 item 4): until then a person read them ----
// Each line: what it is called, the start of the printed line, and a pattern the whole line must match. Written from the run of 23 Nov
// against main's build, read line by line; a line that is not printed at all (its section stopped) is a FAIL too.
const EXPECT = [
  ['the house: rooms, floors and pucks', 'house rooms:', /rooms: 6 \| floors: 2 \| pucks: 5$/],
  ['the house: a drag on the knob sets the volume', 'house volume:', /volume_set media_player\.kitchen .*"volume_level":0\.\d+/],
  ['the house: add a room joins it', 'house join:', /media_player\.join media_player\.kitchen \{"group_members":\["media_player\.office"\]\}/],
  ['the house: carry the music to another room', 'house move:', /transfer_queue media_player\.lounge_room_sonos .*"source_player":"media_player\.kitchen".* puck now in: media_player\.lounge_room_sonos$/],
  ['the house: everywhere joins every room', 'house everywhere:', /media_player\.join media_player\.lounge_room_sonos \{"group_members":\["media_player\.alexs_homepod"/],
  ['the shelf: a record to a room', 'shelf records:', /records: 3 \| record to a room: music_assistant\.play_media media_player\.office .*"enqueue":"play"/],
  ['the shelf: a record to the whole house', 'record to the whole house:', /play_media media_player\.office .*\+ media_player\.join media_player\.office/],
  ['the shelf: a tap plays, with ripples', 'shelf tap:', /play_media media_player\.office .*\| ripples: [1-9]\d*$/],
  ['Max’s shelf on the map', 'Max’s shelf on the map:', /: 3$/],
  ['no little house before carrying', 'little house before carrying:', /: 0$/],
  ['Shelves: a record carried to a room', 'record to a room:', /play_media media_player\.office .*album\/6.*\| records: 3$/],
  ['Call a room: the house’s rooms and bubbles', 'call house rooms:', /rooms: 6 \| bubbles: 6$/],
  ['search closed by default', 'search closed by default:', /true$/],
  ['the dial: volume, add by key, fits', 'dial volume:', /volume_level":0\.\d+.*add by key: media_player\.join media_player\.kitchen.*fits: true$/],
  ['the tuner: its stops, the first plays, sliding to the last', 'tuner stops:', /Dinner Party Essentials \| Housework Hits! \| ABC Jazz \| ABC Kids listen \| first: music_assistant\.play_media .*slid to the last: media_player\.play_media/],
  ['the jukebox: up next and whose turn', 'up next:', /up next: Minecraft \| whose turn: Alex chooses next$/],
  ['the jukebox: the sleep fade', 'sleep fade: script', /script\.fh_music_sleep .*"minutes":30\}.*30 min left · tap to cancel/],
  ['the jukebox: a face opens the search', 'a face opens the search:', /Riley: tap a picture to add it/],
  ['locked rooms: offline rooms counted, none to add', 'locked: rooms', /rooms 6 \| boardroom shown: 0 \| offline: 2 \| note: 2 speakers offline \| add buttons on offline rooms: 0$/],
  ['whole house skips the offline rooms', 'whole house skips offline:', /media_player\.join media_player\.kitchen \{"group_members":\["media_player\.alexs_homepod","media_player\.charlies_homepod","media_player\.lounge_room_sonos"\]\}$/],
  ['the picker’s six cards', 'picker cards:', /: 6$/],
  ['the desk: volume, add, fits', 'desk volume:', /volume_level":0\.\d+.*add: media_player\.join media_player\.kitchen.*fits: true$/],
  ['the desk: a quarter turn of the jog seeks', 'jog quarter turn:', /"seek_position":\d+\}.*key: .*"seek_position":\d+\}$/],
  ['a pad plays in the room in focus, beside the House only', 'pad in the room in focus:', /play_media media_player\.kitchen .*\| pads beside the House: 4 \| pads on the Desk: 0 \| lit: Dance$/],
  ['a pad on a named speaker', 'pad on a named speaker:', /volume_set media_player\.lounge_room_sonos .*play_media media_player\.lounge_room_sonos/],
  ['a pad in two rooms', 'pad in two rooms:', /volume_set media_player\.rileys_homepod .*volume_set media_player\.charlies_homepod/],
  ['a pad in every room', 'pad in every room:', /play_media media_player\.rileys_homepod .*media_player\.join media_player\.rileys_homepod/],
  ['a bedroom pad asks first at night', 'bedroom pad asks first at night:', /true \| nothing played yet: true$/],
  ['the cables: volume, add, fits', 'cables volume:', /volume_level":0\.\d+.*add: media_player\.join media_player\.kitchen.*fits: true$/],
  ['the crate: a flick plays nothing, the first comes back', 'crate sleeves:', /sleeves: 3 \| flicked forward then dragged back to the first: true \| flick played nothing: true$/],
  ['the crate: a tap on the front sleeve plays', 'crate tap front:', /play_media media_player\.kitchen/],
  ['the crate: a record to the turntable plays, with its wires', 'crate record to the turntable:', /play_media media_player\.kitchen .*\| wires: 2$/],
  ['the crate: a child’s divider', 'crate divider:', /: Max’s crate$/],
  ['the scene: volume, add by key, fits', 'scene volume:', /volume_level":0\.\d+.*add by key: media_player\.join media_player\.kitchen.*fits: true$/],
  ['the scene: two boats together', 'scene together:', /media_player\.join media_player\.kitchen \{"group_members":\["media_player\.alexs_homepod"\]\}$/],
  ['the scene: apart again', 'scene apart:', /media_player\.unjoin media_player\.alexs_homepod/],
  ['Orbit’s scene: join, its rings and moving planets', 'orbit join:', /media_player\.join media_player\.kitchen .*\| rings: [1-9] \| moving: [1-9]$/],
  ['the scene’s shelf: to a room and to the music', 'scene shelf items:', /items: 3 \| to a room: music_assistant\.play_media media_player\.office .*\| to the music: music_assistant\.play_media/],
  ['the scene: carry the music', 'scene carry:', /transfer_queue media_player\.lounge_room_sonos .*"source_player":"media_player\.kitchen"/],
  ['a hidden speaker is not on the house', 'hidden speaker:', /rooms 5 \| office shown: 0$/],
  ['two rooms asleep at 8:10 pm', 'asleep rooms at 20:10:', /: 2$/],
  ['a bedroom asks first at night', 'bedroom asks first:', /true \| no join yet: true$/],
  ['the whole house asks first at night', 'whole house asks first at night:', /true \| no join yet: true$/],
  ['the list: join, in the mix', 'join: media_player.join', /group_members":\["media_player\.office"\]\} \| in mix: 1$/],
  ['the list: everywhere in the mix', 'everywhere in mix:', /: 5$/],
  ['the list: just the kitchen', 'after just-kitchen in mix:', /: 0$/],
  ['the list: move the music here', 'move: music_assistant.transfer_queue', /media_player\.alexs_homepod .*now PLAYING IN ALEX’S ROOM$/],
  ['the TV’s night sound', 'tv night sound:', /switch\.turn_on switch\.sonos_night_sound/],
  ['search: typed by keys, hits, fits', 'typed:', /typed: Blu \| hits: \d+ \| fits: true$/],
  ['search: play next', 'next: music_assistant', /"enqueue":"next"\}$/],
  ['search: radio from this', 'radio: music_assistant', /"radio_mode":true\}$/],
  ['search: pin as calm onto Max’s shelf', 'pin:', /todo\.add_item todo\.max_music/],
  ['search: put on a pad', 'put on a pad:', /"Dance":\{"uri":"demo:\/\/playlist\/Blu-Essentials","title":"Blu Essentials"\}\} \| was Blu Essentials$/],
  ['Max’s shelf has the pinned record', 'Max shelf items:', /: 4$/],
  ['a shelf record plays', 'shelf play:', /play_media media_player\.alexs_homepod/],
  ['Call a room speaks in the room', 'call: api.tts_get_url', /message":"Dinner’s ready!".*play_announcement media_player\.office/],
  ['save the song and sleep 30', 'heart+sleep:', /script\.fh_music_sleep .*"minutes":30\}/],
  ['the jukebox: the next pick is labelled', 'juke next label:', /Shake It Off Next$/],
  ['the jukebox feeds the next pick', 'juke fed:', /"enqueue":"replace_next"\} \| waiting: 2$/],
  ['wind-down: calm picks only', 'wind-down shelf items:', /items: 1 \| banner: .*Wind-down: calm picks only, fading out after 30 minutes\.$/],
  ['wind-down: a pick plays and fades', 'bedtime play:', /play_media media_player\.kitchen .*script\.fh_music_sleep/],
  ['after bedtime: a paused record in a sleeping room asks first', 'paused record in a sleeping room asks first:', /true \| nothing sent: true$/],
  ['after bedtime: the play key asks first', 'play key with a sleeping room in focus asks first:', /true \| nothing sent: true$/],
  ['after bedtime: radio asks first', 'radio with a sleeping room in focus asks first:', /true \| nothing sent: true$/],
  ['after bedtime: his own shelf asks first', 'a sleeping child’s own shelf asks first:', /true \| nothing sent: true$/],
  ['after bedtime: with the PIN it plays', 'with the PIN it plays, asked once:', /true music_assistant\.play_media media_player\.rileys_homepod/],
  ['after bedtime: the list’s add asks first', 'list view add of a sleeping room asks first:', /true \| nothing sent: true$/],
  ['by day no PIN', 'daytime: no PIN:', /true$/],
  ['the dial’s arcs take a touch drag (no browser panning)', 'dial arcs take touch drags:', /: none$/],
  ['the crate: a straight drag to the turntable plays', 'crate: a record dragged straight across', /true$/],
  ['a wobbly tap on a shelf record plays', 'a wobbly tap on a shelf record still plays:', /true$/],
  ['whole house says so, with Undo', 'whole house says so and offers Undo:', /Playing in the whole house Undo$/],
  ['Undo lets the rooms go', 'undo lets the rooms go:', /true \| Put back as it was$/],
  ['a second tap on the sleep fade cancels it', 'sleep fade, second tap cancels:', /Sleep fade cancelled in Kitchen \| script\.turn_off script\.fh_music_sleep/],
  ['Call a room to a sleeping room before quiet time asks first', 'call to a sleeping room before quiet time asks first:', /Charlie’s room is asleep\. \| nothing said: true$/],
  ['three wrong PINs lock the keys', 'three wrong PINs:', /Too many tries\. Ask a parent to help\. It opens again in \d:\d\d, at \d{1,2}:\d\d\s?[ap]m\. \| keys off: (1[0-9])$/ /* (batch 53) the rest says when it opens again */],
  ['the jukebox: a turn by pictures', 'jukebox turn by pictures:', /: 6 \| Max added Bluey the Album \| tallies shown: 0$/],
  ['the jukebox: clear, then Undo', 'clear then undo:', /0 → 5$/],
  ['calm mode: nothing on the Music page moves', 'calm mode, animations still running:', /: 0$/],
  ['the view button in the title row, the old hint gone (coach marks since 0.38.1: backlog 112)', 'stage height, house:', /stage height, house: \d{3} \| view button in the title row: true \| hint shows then goes on a touch: 0 → 0$/],
  ['the same in the cables view', 'stage height, cables:', /\| view button in the title row: true \| hint shows then goes on a touch: 0 → 0$/],
  ['the same in the desk view', 'stage height, desk:', /\| view button in the title row: true \| hint shows then goes on a touch: 0 → 0$/],
  ['the same in the scene', 'stage height, scene:', /\| view button in the title row: true \| hint shows then goes on a touch: 0 → 0$/],
  ['the same in the dial view', 'stage height, dial:', /\| view button in the title row: true \| hint shows then goes on a touch: 0 → 0$/],
  ['a portrait screen keeps the two rows', 'portrait keeps the two rows:', /true$/],
  ...['orbit', 'glass space', 'glass sea', 'glass reef', 'glass bush', 'fridge'].map((k) => [`the ambient layer in ${k}: one visitor, untouchable`, `ambient, ${k}:`, /\{"layer":true,"always":1,"guest":"\w+","touch":"none","jiggle":(true|false)\}$/]),
  ['calm mode: Orbit’s ambient layer stands still', 'ambient, orbit, calm:', /"always":0,"guest":""/],
  ['calm mode: Fridge’s ambient layer stands still', 'ambient, fridge, calm:', /"always":0,"guest":""/],
  ['the ambient layer switched off', 'ambient, orbit, switched off:', /\{"layer":false/],
  ...['glass', 'fridge', 'orbit', 'sports'].map((k) => [`one grammar in ${k}: one lead button of 52 px, a quick press`, `grammar, ${k}:`, /"leads":1,"leadH":52,.*"unselected":"rgba\(0, 0, 0, 0\)".*"pressMs":"0\.16s"\}$/]),
  ['reminders: 44 px rows, ticked at once', 'reminder rows:', /rows: 3 \| height: 44 \| ticked at once: true \| todo\.update_item todo\.reminders .*"status":"completed"/],
  ['reminders: a second tap puts it back', 'tapped again puts it back:', /true \| true$/],
  ['reminders: after four seconds it goes', 'after four seconds it has gone:', /3 → 2 \| still listed: false$/],
  ['groceries: ticked at once, it stays put; 44 px rows', 'grocery ticked at once and stays put:', /true true \| min row height: 4[4-9]$/],
  ['groceries: then to the trolley', 'then moves to the trolley:', /true$/],
  ...['house', 'scene', 'dial', 'desk', 'cables'].map((v) => [`the ${v} view: no old hint, nothing over the view`, `hint, ${v}:`, /"on":false,"inToolbar":true,"overView":false/]),
  ...['house', 'scene', 'dial', 'desk', 'cables'].map((v) => [`the ${v} view: its share of the page, nothing cut by the edge`, `sizes, ${v}:`, /"ofPage":"8\d%".*"cutByEdge":0.*view button: Change the view \/ Switcheroo$/]),
  ...['house', 'scene', 'dial', 'desk', 'cables'].map((v) => [`the ${v} view: plus, minus, a named slider, 44 px buttons`, `${v}: plus`, /volume_level":0\.4\} \| minus "volume_level":0\.35\} \| slider: \{"role":"slider","label":"Volume in Kitchen".* \| button 4[4-9]x4[4-9]$/]),
  ['Whole house with a silent room selected spreads what is playing', 'whole house with a silent room selected', /media_player\.join media_player\.kitchen .*\| Playing in the whole house Undo$/],
  ['the linked marks stay when another room is selected', 'linked marks:', /marks: (\d+) \| after selecting another room: \1$/],
  ['＋ with a silent room selected joins the playing music', '＋ with a silent room selected', /media_player\.join media_player\.kitchen \{"group_members":\["media_player\.lounge_room_sonos"\]\}$/],
  ['nothing playing, the house says so and joins nothing', 'nothing playing, house:', /Nothing is playing yet \| joins sent: 0$/],
  ['nothing playing, the list says so and joins nothing', 'nothing playing, list:', /Nothing is playing yet \| joins sent: 0$/],
  ['the list: plus, minus and the arrow key; a 44 px slider', 'list plus:', /"volume_level":0\.4\} \| minus: .*"volume_level":0\.35\} \| arrow key: .*"volume_level":0\.4\} .*"hit":4[4-9]/],
  ['the list: a drag, held while dragging, idle rooms hollow', 'list drag:', /"volume_level":0\.\d+\} \| held while dragging: true \| idle rooms hollow, no fill: true$/],
  ['the main player’s plus', 'main player plus:', /media_player\.kitchen".*"volume_level":(1|0\.\d+)\}$/],
  ['a failed volume call goes back and says so', 'failed volume call:', /shows 40 then back to 35 \| Couldn’t change the volume in Kitchen\. Try again in a moment\.$/],
  ['a slow Home Assistant: busy at once, cleared when it answers', 'slow Home Assistant:', /busy at once: [01] \| busy after 250 ms: 1 \| cleared when it answers: 0$/ /* (at once: 1 on a quiet machine, 0 beside another suite) */],
  ['a phone: a swipe up on a slider scrolls the page', 'phone: a swipe up', /true \| volume calls: 0 \| touch-action: pan-y$/],
  ['a phone: a slide along the slider sets the volume', 'phone: a slide along', /media_player\.alexs_homepod","volume_level":0\.\d+\}$/],
  ['a wobbly tap on a buoy plays it', 'a wobbly tap on a buoy plays it:', /play_media media_player\.kitchen/],
  ['a wobbly tap on the front sleeve plays it', 'a wobbly tap on the front sleeve plays it:', /play_media media_player\.kitchen/],
  ['a wobbly tap on the music pauses it, nothing moved', 'a wobbly tap on the music pauses it:', /media_play_pause media_player\.kitchen .*\| nothing moved: true$/],
  ['Call a room: pictures, a room first, the keys', 'call: pictures', /pictures 6 \| a message with no room: Choose a room first \| with the keyboard up: rooms 7 messages 6 keys true$/],
  ['Call a room from the keyboard screen', 'call from the keyboard screen:', /tts_get_url .*"message":"Time to get ready, please\."/],
  ['the sleep fade: offered, running, cancelled', 'sleep fade: Sleep fade', /Fade out in 30 min → Sleep fade · Kitchen 30 min left · tap to cancel \| Kitchen will fade out in 30 minutes Undo → Sleep fade cancelled in Kitchen \| script\.turn/],
  ['the tuner: a first tap plays', 'tuner: first tap plays', /first tap plays 1 \|/],
  // backlog 160, judged 23 Nov: the five values below were printed for years and never checked; each is now what the card is built to do
  ['the tuner: a second tap on the stop already playing does nothing (it plays a stop "unless that one is already playing")', 'tuner: first tap plays', /a second tap on the same stop plays again: 0$/],
  ['the desk’s master fader moves every room with music', 'desk master moves:', /desk master moves: media_player\.\S+, media_player\.\S+.* \| every room with music: true$/],
  ['the desk’s jog wheel: a tap is not a turn, so the song stays where it is', 'a tap on the jog wheel seeks:', /seeks: 0 \| the tap was on the wheel: true$/],
  ['the tabs keep one line when the selection changes (the full-page views)', 'tabs keep one line when the selection changes:', /changes: true \|/],
  ['the wide screen shows the tabs’ words where the row has room, and pictures beside the Desk’s tools (backlog 140)', 'wide screen: tab words shown in the title row:', /House 5 \| beside the Desk’s tools 0 \| every tab named: true$/],
  ['no sleep fade for an offline speaker', 'sleep fade offered for an offline speaker:', /: 0$/],
  ['shelf remove, with Undo', 'shelf remove:', /3 → 2 \| Bluey the Album removed from Max’s shelf Undo \| undo: 3 \|/],
  ['Whole house leaves out an offline room and says so', 'whole house with one offline:', /Playing in the whole house, except Office \(offline\) Undo \| office joined: false$/],
  ['play on an offline speaker says so, sends nothing', 'play on an offline speaker:', /Office is offline \| calls: 0$/],
  ['a failed call says so calmly', 'a failed call says so calmly:', /Kitchen didn’t answer\. Try again in a moment\.$/],
  ['the jukebox: faces, covers and pictures', 'jukebox: coins with a face', /covers for waiting songs: 2 \| ticks: 0 \| states with a picture: 4 of 4 \| faces on the picks: 3$/],
  ['shelf owners each with a face', 'shelf owners with a face:', /: 4 of 4$/],
  ...['look=glass&mview=scene', 'look=fridge&mview=house', 'look=orbit&mview=desk'].map((q) => [`calm mode, ${q}: no animation`, `calm, ${q}: animations`, /animations 0$/]),
  ['every tab named', 'tabs keep one line when the selection changes:', /\| every tab named: true$/],
  ['the list: names from the house map, states, the move button', 'list: names from the house map:', /Alex’s room, Riley’s room, Charlie’s room, Kitchen, Lounge, Office \| states: .* \| move button: 4[4-9] px/],
  ['an unmapped speaker is not swept up', 'unmapped speaker:', /swept up by Whole house: false \(expect false\)$/],
];
for (const [name, start, re] of EXPECT) { const line = printed.find((l) => l.startsWith(start) && re.test(l)) ?? printed.find((l) => l.startsWith(start));
  log0(`${line && re.test(line) ? 'ok  ' : 'FAIL'} ${name}${line ? (re.test(line) ? '' : `  [${line.slice(0, 160)}]`) : '  [not printed: its section stopped]'}`); }

console.log('errors:', errs.length ? errs.join('\n') : 'none');
// R7-M1. the jukebox picture picker: every cover is in front of its record (the point at a cover's centre is the cover), with the record peeking out beside it
{ const bad = [];
  for (const look of ['glass', 'fridge', 'orbit', 'sports']) for (const [w, h] of [[1920, 1080], [1280, 800], [768, 1024]]) { const p = await open(`look=${look}&page=music&mtab=juke`); await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500);
    await M(p).locator('button.coin[aria-label^="Max"]').click(); await p.waitForTimeout(400); // the youngest's coin opens his pictures straight away
    if (!(await M(p).locator('.jcovers').count())) await M(p).getByRole('button', { name: /Max adds a song/ }).click(); await p.waitForTimeout(700);
    const r = await p.evaluate(() => { const root = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot; let n = 0, hid = 0, peek = 99, small = 0;
      for (const st of root.querySelectorAll('.jcovers .st')) { st.scrollIntoView({ block: 'center' }); const img = st.querySelector('.img'), b = img.getBoundingClientRect(), d = st.querySelector('.disc').getBoundingClientRect(); n++;
        if (root.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) !== img) hid++; peek = Math.min(peek, d.right - b.right); if (b.width < 64) small++; }
      return { n, hid, peek: Math.round(peek), small }; });
    if (!r.n || r.hid || r.peek < 3 || r.small) bad.push(`${look} ${w}x${h} ${JSON.stringify(r)}`); await p.close(); }
  console.log('R7-M1 jukebox picker: no cover is hidden by its record, in four looks at three sizes', bad.length ? 'FAIL ' + bad.join(' | ') : 'ok'); }
// ---- owner's decisions of 13 November (0.27.0) ----
{ const okk = (b) => (b ? 'ok' : 'FAIL');
  const atv = async (w, h, qs, time = '16:20') => { const c = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU', hasTouch: w < 500, isMobile: w < 500 }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
    await p.clock.install({ time: new Date(`2026-11-10T${time}:00+08:00`) }); await p.goto('http://localhost:' + PORT + '/?' + qs + ALLV(qs)); await p.waitForFunction('window.__ready === true'); await p.waitForTimeout(900); return p; };
  const pin = async (p) => { for (const d of '1234') await M(p).locator('fh-pin').getByRole('button', { name: d, exact: true }).click(); await p.waitForTimeout(700); };
  const pad = (p) => p.evaluate(() => { const f = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot.querySelector('fh-pin'); return f ? `${f.getAttribute('reason')} / ${f.shadowRoot.querySelector('.what')?.textContent.trim()}` : ''; });
  const said = (p, re) => p.evaluate((s) => (window.__calls || []).filter((c) => new RegExp(s).test(c)).length, re.source);

  // D7. the jukebox with a child who cannot read: his coins and "adds a song" sit under the night's picks on every wide screen where they fit (not only 900 px and taller); a phone and a portrait tablet keep their order
  { const bad = [], seen = [];
    for (const look of ['glass', 'fridge', 'orbit', 'sports']) for (const [w, h, low] of [[1920, 1080, true], [1280, 800, true], [1312, 668, true], [1024, 768, true], [820, 1180, false], [390, 844, false]]) { const p = await atv(w, h, `look=${look}&page=music&mtab=juke&juke=1`);
      const r = await p.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot, box = (s) => m.querySelector(s)?.getBoundingClientRect(), coins = box('.coins'), acts = box('.acts.jlow'), picks = box('.picks'), add = box('.acts.jlow .primary'), pk = m.querySelector('.picks');
        const cards = [...m.querySelectorAll('.pickrow')].map((e) => e.getBoundingClientRect()), whens = [...m.querySelectorAll('.pickrow .when')].map((e) => e.getBoundingClientRect());
        return { under: coins.top >= picks.bottom - 0.5 && acts.top >= coins.bottom - 0.5, over: coins.bottom <= picks.top + 0.5, addMid: Math.round(add.top + add.height / 2), half: innerHeight / 2, coinTop: Math.round(coins.top), whole: cards.every((c) => c.bottom <= picks.bottom + 0.5) && whens.every((c) => c.bottom <= picks.bottom + 0.5 && c.height >= 20), scroll: pk.scrollHeight - pk.clientHeight, n: cards.length, panelBottom: Math.round(m.querySelector('.panel').getBoundingClientRect().bottom), actsBottom: Math.round(acts.bottom) }; });
      const good = low ? r.under && r.addMid > r.half && r.coinTop >= r.half - 4 && r.whole && r.scroll <= 0 && r.n === 4 && r.actsBottom <= r.panelBottom : r.over;
      if (look === 'glass') seen.push(`${w}x${h}: ${low ? `coins at ${r.coinTop}, add at ${r.addMid} of ${h}` : 'coins above the picks'}`);
      if (!good) bad.push(`${look} ${w}x${h} ${JSON.stringify(r)}`); await p.context().close(); }
    console.log('D7 jukebox coins and "adds a song" in the lower half, nothing overlapping, every pick whole (four looks):', seen.join(' ; '), bad.length ? 'FAIL ' + bad.join(' | ') : 'ok'); }

  // D9. whole-house music and calling a room (the parents' room too): no PIN by day; after bedtime the PIN pad asks, and says why
  { const d = await atv(1280, 800, 'look=glass&page=music&mview=house');
    await d.evaluate(() => { window.__calls = []; }); await M(d).locator('.wholeh').click(); await d.waitForTimeout(600);
    const dayWhole = { pad: await pad(d), joins: await said(d, /media_player\.join/) }; await d.context().close();
    const dp = await atv(1280, 800, 'look=glass&page=music&mview=house&moments=1'); await dp.evaluate(() => { window.__calls = []; }); await M(dp).locator('.hpad', { hasText: 'Tidy-up' }).click(); await dp.waitForTimeout(900);
    const dayPad = { pad: await pad(dp), plays: await said(dp, /play_media|media_player\.join/) }; await dp.context().close();
    const dc = await atv(1280, 800, 'look=glass&page=music&mtab=call'); await dc.evaluate(() => { window.__calls = []; });
    await M(dc).locator('.mz[data-zone="media_player.alexs_homepod"]').click(); await M(dc).locator('.bubble').first().click(); await M(dc).locator('.sayit').click(); await dc.waitForTimeout(700);
    const dayCall = { pad: await pad(dc), said: await said(dc, /tts|play_announcement/) }; await dc.context().close();
    const de = await atv(1280, 800, 'look=glass&page=music&mtab=call'); await de.evaluate(() => { window.__calls = []; });
    await M(de).getByRole('button', { name: 'Everyone', exact: true }).click(); await M(de).locator('.bubble').first().click(); await M(de).locator('.sayit').click(); await de.waitForTimeout(700);
    const dayAll = { pad: await pad(de), said: await said(de, /tts|play_announcement/) }; await de.context().close();
    console.log('D9 by day, no PIN: Whole house', JSON.stringify(dayWhole), okk(!dayWhole.pad && dayWhole.joins > 0), '| all-rooms pad', JSON.stringify(dayPad), okk(!dayPad.pad && dayPad.plays > 0), '| call the parents’ room', JSON.stringify(dayCall), okk(!dayCall.pad && dayCall.said > 0), '| call Everyone', JSON.stringify(dayAll), okk(!dayAll.pad && dayAll.said > 0));
    // 19:45: the youngest's bedtime (19:30) has passed, the household's quiet time (20:00) has not: the same "after bedtime" test as Ask and All on
    const n = await atv(1280, 800, 'look=glass&page=music&mview=house', '19:45');
    await n.evaluate(() => { window.__calls = []; }); await M(n).locator('.wholeh').click(); await n.waitForTimeout(600);
    const w1 = { pad: await pad(n), joins: await said(n, /media_player\.join/) }; await pin(n); const w2 = { pad: await pad(n), joins: await said(n, /media_player\.join/) }; await n.context().close();
    const np = await atv(1280, 800, 'look=glass&page=music&mview=house&moments=1', '19:45'); await np.evaluate(() => { window.__calls = []; }); await M(np).locator('.hpad', { hasText: 'Tidy-up' }).click(); await np.waitForTimeout(700);
    const p1 = { pad: await pad(np), plays: await said(np, /play_media|media_player\.join/) }; await pin(np); await np.waitForTimeout(500); const p2 = await said(np, /play_media|media_player\.join/); await np.context().close();
    const nc = await atv(1280, 800, 'look=glass&page=music&mtab=call', '19:45'); await nc.evaluate(() => { window.__calls = []; });
    await M(nc).locator('.mz[data-zone="media_player.alexs_homepod"]').click(); await M(nc).locator('.bubble').first().click(); await M(nc).locator('.sayit').click(); await nc.waitForTimeout(700);
    const c1 = { pad: await pad(nc), said: await said(nc, /tts|play_announcement/) }; await pin(nc); const c2 = await said(nc, /tts|play_announcement/); await nc.context().close();
    const WHY = /^It is after bedtime\. .+ \/ Enter the parent PIN to go on\.$/;
    console.log('D9 after bedtime (7:45 pm), the PIN pad says why: Whole house', JSON.stringify(w1), okk(WHY.test(w1.pad) && /bedrooms/.test(w1.pad) && w1.joins === 0), 'then with the PIN: joins', w2.joins, okk(!w2.pad && w2.joins > 0),
      '| all-rooms pad', JSON.stringify(p1), okk(WHY.test(p1.pad) && p1.plays === 0), 'then', p2, okk(p2 > 0), '| call the parents’ room', JSON.stringify(c1), okk(WHY.test(c1.pad) && c1.said === 0), 'then', c2, okk(c2 > 0));
    // the test is the card's one test: Ask is late at the same minute (All on, which asked the same, left the dock in 0.38.26)
    const hub = await atv(1280, 800, 'look=glass&page=planner', '19:45'); const late = await hub.evaluate(() => document.querySelector('family-hub-card')._chatLate()); await hub.context().close();
    const day = await atv(1280, 800, 'look=glass&page=planner', '16:20'); const dayLate = await day.evaluate(() => document.querySelector('family-hub-card')._chatLate()); await day.context().close();
    console.log('D9 the same minute as the music\'s PIN for Ask: Ask late', late, '| by day', dayLate, okk(late === true && dayLate === false)); }

  // D12. a child's calm setting comes with him to Music when Music is opened from his page: nothing loops, the record stands still. From any other page Music moves as usual
  { const loops = (p) => p.evaluate(() => { const c = document.querySelector('family-hub-card'), m = c.shadowRoot.querySelector('fh-music'); const all = []; const walk = (root) => { all.push(...root.getAnimations()); for (const e of root.querySelectorAll('*')) if (e.shadowRoot) walk(e.shadowRoot); }; if (m) walk(m.shadowRoot);
      return { page: c._page, calm: !!c.shadowRoot.querySelector('.fh[data-calm]'), still: !!m?.hasAttribute('data-still'), loops: all.filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations === Infinity).length }; });
    const go = async (p, name) => { /* since 0.33.0 a child's page has only his face and Home in the dock */ if (await p.locator('family-hub-card nav.dock[data-kid]').count() && name !== 'Home') { await p.locator('family-hub-card nav.dock [data-nav="home"]').click(); await p.waitForTimeout(500); } await p.locator('family-hub-card nav.dock .item', { hasText: name }).click(); await p.waitForTimeout(1600); };
    const p = await atv(1280, 800, 'look=glass&page=kid&kid=0'); await p.evaluate(() => { localStorage.setItem('family-hub-kid-riley', JSON.stringify({ calm: true })); }); await p.reload(); await p.waitForFunction('window.__ready === true'); await p.waitForTimeout(600); // Riley has chosen calm (since 0.33.3 a child's page is animated unless calm is chosen)
    await go(p, 'Music'); await M(p).evaluate((m) => { m._view = 'house'; }); await p.waitForTimeout(1500); const fromKid = await loops(p);
    for (const v of ['scene', 'dial', 'desk', 'cables']) { await M(p).evaluate((m, v) => { m._view = v; }, v); await p.waitForTimeout(1300); const r = await loops(p); fromKid.loops += r.loops; }
    await M(p).evaluate((m) => { m._tab = 'juke'; }); await p.waitForTimeout(1300); fromKid.loops += (await loops(p)).loops;
    await go(p, 'Planner'); await go(p, 'Music'); await M(p).evaluate((m) => { m._view = 'house'; m._tab = 'rooms'; }); await p.waitForTimeout(1500); const fromPlanner = await loops(p); await p.context().close();
    // a child whose calm mode a parent has turned off
    const q = await atv(1280, 800, 'look=glass&page=planner'); await q.evaluate(() => { localStorage.setItem('family-hub-kid-charlie', JSON.stringify({ calm: false })); const c = document.querySelector('family-hub-card'); c._kid = 1; c._page = 'kid'; }); await q.waitForTimeout(600);
    await go(q, 'Music'); await M(q).evaluate((m) => { m._view = 'house'; }); await q.waitForTimeout(1500); const notCalm = await loops(q); await q.evaluate(() => localStorage.removeItem('family-hub-kid-charlie')); await q.context().close();
    console.log('D12 Music opened from a calm child’s page:', JSON.stringify(fromKid), okk(fromKid.page === 'music' && fromKid.calm && fromKid.still && fromKid.loops === 0), '| then from the Planner:', JSON.stringify(fromPlanner), okk(!fromPlanner.calm && !fromPlanner.still && fromPlanner.loops > 0),
      '| from a child with calm off:', JSON.stringify(notCalm), okk(!notCalm.calm && !notCalm.still && notCalm.loops > 0)); }
  console.log('errors (decisions):', errs.length ? errs.join('\n') : 'none'); }
await browser.close(); srv.close();

// ---- polish pass (review findings 1 to 12). Run alone with ONLY=polish. ----
// Round 5: hints whole in three looks, the Dial's 44 px arcs, one call per tap on a slow link, plain words on the search and the Desk
async function round5() {
  const at = async (w, h, qs) => { const c = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Australia/Perth', locale: 'en-AU' }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e))); await p.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') }); await p.goto('http://localhost:' + PORT + '/?' + qs + ALLV(qs)); await p.waitForFunction('window.__ready === true'); await p.waitForTimeout(900); return p; };
  const ok = (b) => (b ? 'ok' : 'FAIL');
  for (const look of ['glass', 'fridge', 'orbit']) { const out = []; for (const v of ['scene', 'dial', 'desk', 'cables', 'list']) { const p = await at(1280, 800, `look=${look}&page=music&mview=${v}`);
      const r = await p.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot, h = m.querySelector('.hint[data-on]'); if (!h) return null; const rg = document.createRange(); rg.selectNodeContents(h); const rr = rg.getBoundingClientRect(), hb = h.getBoundingClientRect(); return { lines: Math.round(hb.height / parseFloat(getComputedStyle(h).lineHeight)), cut: h.scrollHeight > h.clientHeight + 1 || rr.bottom > hb.bottom + 1 || rr.right > hb.right + 1, ends: /[.!?]$/.test(h.textContent.trim()) }; });
      out.push(`${v} ${r ? `${r.lines} line${r.lines > 1 ? 's' : ''}${r.cut ? ' CUT' : ''}` : 'no hint'} ${ok(!!r && !r.cut && r.lines <= 2 && r.ends)}`); await p.context().close(); }
    console.log(`R5-5 hints at 1280x800 in ${look}:`, out.join(' | ')); }
  for (const [w, h] of [[1280, 800], [820, 1180], [390, 844]]) { const p = await at(w, h, 'look=glass&page=music&mview=dial');
    await p.locator('fh-music .bigdial').scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot, arcs = [...m.querySelectorAll('.darc')]; const widths = arcs.map((a) => { const cs = getComputedStyle(a.querySelector('.dhit')); return cs.vectorEffect === 'non-scaling-stroke' ? parseFloat(cs.strokeWidth) : 0; });
      // press 20 px to the side of the middle of each arc's centre line: the arc itself must be what is hit
      const hits = arcs.map((a) => { const t = a.querySelector('.dtrack'), len = t.getTotalLength(), pt = t.getPointAtLength(len / 2), m2 = t.getScreenCTM(), sx = pt.x * m2.a + pt.y * m2.c + m2.e, sy = pt.x * m2.b + pt.y * m2.d + m2.f, sv = a.ownerSVGElement.getBoundingClientRect(), cx = sv.left + sv.width / 2, cy = sv.top + sv.height / 2, d = Math.hypot(sx - cx, sy - cy), ux = (sx - cx) / d, uy = (sy - cy) / d; return [20, -20].every((o) => { const el = a.getRootNode().elementFromPoint(sx + ux * o, sy + uy * o); return !!el && a.contains(el); }); });
      return { n: arcs.length, min: Math.min(...widths), hit20: hits.filter(Boolean).length }; });
    console.log(`R5-6 Dial arcs at ${w}x${h}: hit stroke ${r.min} px (expect >= 44)`, ok(r.min >= 44), `| pressed 20 px either side of the line: ${r.hit20} of ${r.n} arcs answer`, ok(r.hit20 === r.n)); await p.context().close(); }
  { const probe = async (qs, pick, re) => { const p = await at(1280, 800, qs + '&slow=1500');
      const r = await p.evaluate(async ([pick, re]) => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot; const b = pick === 'go' ? m.querySelector('.go') : [...m.querySelectorAll('button')].find((x) => /^(Add|Remove) .* (to|from) the music/.test(x.getAttribute('aria-label') || '')); if (!b) return null; window.__calls = []; const fire = () => { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true })); b.click(); }; fire(); fire(); await new Promise((r) => setTimeout(r, 400)); const busy = b.hasAttribute('data-busy') && getComputedStyle(b).cursor === 'progress'; fire(); await new Promise((r) => setTimeout(r, 2400)); return { name: b.getAttribute('aria-label'), busy, calls: window.__calls.filter((c) => new RegExp(re).test(c)).length, after: b.hasAttribute('data-busy') }; }, [pick, re]);
      await p.context().close(); return r; };
    const a = await probe('look=glass&page=music&mview=list', 'go', 'media_play_pause'), b = await probe('look=glass&page=music&mview=list', 'room', 'join'), c = await probe('look=glass&page=music&mview=house', 'room', 'join');
    for (const [n, r] of [['player Play/Pause', a], ['List room "+"', b], ['House room "+"', c]]) console.log(`R5-8 ${n} tapped three times on a slow link:`, JSON.stringify(r), ok(!!r && r.busy && r.calls === 1 && !r.after)); }
  { const p = await at(1280, 800, 'look=glass&page=music&mtab=search&find=Bluey'); await p.waitForTimeout(900);
    const r = await p.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot; const b = [...m.querySelectorAll('button')].find((x) => /the keyboard$/.test(x.getAttribute('aria-label') || '')); const k = [...m.querySelectorAll('.kind')].map((e) => parseFloat(getComputedStyle(e).fontSize)); return { word: b?.textContent.trim(), name: b?.getAttribute('aria-label'), h: b && Math.round(b.getBoundingClientRect().height), kinds: k.length, kindMin: k.length ? Math.min(...k) : null }; });
    console.log('R5-17 search keyboard button:', JSON.stringify(r), ok(r.word === 'Keyboard' && r.h >= 44), '| R5-2 kind badges (px):', r.kindMin, ok(r.kinds === 0 || r.kindMin >= 12)); await p.context().close(); }
  { const p = await at(1280, 800, 'look=glass&page=music&mview=desk'); const r = await p.evaluate(() => { const m = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot; const l = [...m.querySelectorAll('.lamp')]; return { lamps: l.map((e) => e.textContent.trim()), cut: l.filter((e) => e.scrollWidth > e.clientWidth + 1).length + [...m.querySelectorAll('.strip')].filter((e) => e.scrollWidth > e.clientWidth + 1).length, text: m.querySelector('[role=slider][aria-valuetext]')?.getAttribute('aria-valuetext') }; });
    console.log('R5-17 Desk lamps:', JSON.stringify(r.lamps), ok(!r.lamps.includes('♪') && r.cut === 0), '| R5-15 volume value text:', JSON.stringify(r.text), ok(/per cent/.test(r.text ?? ''))); await p.context().close(); }
}
async function polish() {
  await round5();
  const toast = async (pg) => (await M(pg).locator('.toast').textContent() ?? '').trim().replace(/\s+/g, ' ');
  const clear = (pg) => pg.evaluate(() => { (window.__calls ||= []).length = 0; });
  const count = (pg, re) => pg.evaluate((s) => (window.__calls || []).filter((c) => new RegExp(s).test(c)).length, re.source);
  // 1, 3, 4, 5. one page per full view: the hint is a line in the toolbar and never over the view (four seconds on first entry, again on "?", not again on coming back);
  // the view's share of the page, type sizes and names; the quieter and louder buttons send a volume and the slider says what it is
  { const zone = { house: '.mzone[data-zone="media_player.kitchen"]', desk: '.strip[data-zone="media_player.kitchen"]', cables: '.cab[data-zone="media_player.kitchen"]', dial: '.dlabel:has(.dname[aria-label="Show Kitchen in the player"])', scene: '.actor[data-zone="media_player.kitchen"]' };
    for (const v of ['house', 'scene', 'dial', 'desk', 'cables']) { const o = await open('page=music&look=glass&mview=' + v), sel = zone[v];
      const r = await M(o).locator('.hint').evaluate((h) => { const root = h.getRootNode(), b = h.getBoundingClientRect(), body = root.querySelector('.body').getBoundingClientRect(), cs = getComputedStyle(h);
        return { on: h.hasAttribute('data-on'), inToolbar: !!h.closest('.mhead, .acts'), overView: b.bottom > body.top + 1, px: cs.fontSize, lines: Math.round(b.height / 18), coach: root.querySelectorAll('.coach').length }; });
      const z = await M(o).evaluate((m, v) => { const R = m.shadowRoot, q = (s) => [...R.querySelectorAll(s)], px = (e) => parseFloat(getComputedStyle(e).fontSize), min = (s) => Math.min(...q(s).filter((e) => e.getClientRects().length).map(px));
        const stage = R.querySelector(v === 'house' ? '.maprow' : v === 'cables' ? '.rig' : v === 'desk' ? '.desk' : v === 'scene' ? '.vscene' : '.dialwrap').getBoundingClientRect(), host = m.getBoundingClientRect();
        const names = { house: '.zname b', scene: '.atx > b', dial: '.dname b', desk: '.sname', cables: '.ctext > b' }[v], states = { house: '.zname span', scene: '.atx > span', dial: '.dname span', desk: '.lamp', cables: '.ctext > span' }[v];
        const cut = q('.actor, .mpad, .cab, .dlabel, .strip').filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.left < stage.left - 1 || b.right > stage.right + 1 || b.top < stage.top - 1 || b.bottom > stage.bottom + 1); }).length;
        return { stage: Math.round(stage.height), ofPage: Math.round((stage.height / host.height) * 100) + '%', ofScreen: Math.round((stage.height / innerHeight) * 100) + '%', names: min(names), states: min(states), cutByEdge: cut, filledInToolbar: q('.mhead .primary, .mhead .mkey.go').length, oldWords: R.querySelector('.panel').innerText.match(/Everywhere|\bALL\b|\bOff\b|Plug in to play/g) }; }, v);
      console.log(`hint, ${v}:`, JSON.stringify(r)); console.log(`sizes, ${v}:`, JSON.stringify(z), '| view button:', await M(o).locator('.viewbtn').getAttribute('aria-label'), '/', (await M(o).locator('.viewbtn').innerText()).trim());
      await clear(o); await M(o).locator(`${sel} .vstep[data-step="up"]`).click(); await o.waitForTimeout(300); const up = (await calls(o, /volume_set/)).slice(-20);
      await M(o).locator(`${sel} .vstep[data-step="down"]`).click(); await o.waitForTimeout(300);
      const sl = M(o).locator(v === 'house' ? `${sel} .grab` : v === 'desk' ? `${sel} .vrail` : v === 'cables' ? `${sel} .cknob` : v === 'dial' ? '.darc[data-zone="media_player.kitchen"]' : `${sel} .agrab`);
      console.log(`${v}: plus ${up} | minus ${(await calls(o, /volume_set/)).split(' || ').pop().slice(-20)} | slider:`, JSON.stringify(await sl.evaluate((e) => ({ role: e.getAttribute('role'), label: e.getAttribute('aria-label'), now: e.getAttribute('aria-valuenow'), text: e.getAttribute('aria-valuetext') }))),
        '| button', await M(o).locator(`${sel} .vstep`).first().evaluate((e) => Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)));
      if (v !== 'house') { await o.close(); continue; }
      await o.waitForTimeout(11800); const after = await M(o).locator('.hint[data-on]').count();
      await M(o).getByRole('button', { name: 'How this view works' }).click(); await o.waitForTimeout(200); const asked = await M(o).locator('.hint[data-on]').count();
      await o.mouse.click(640, 300); await M(o).getByRole('button', { name: 'Change the view', exact: true }).click(); await M(o).locator('.vcard', { hasText: 'Desk' }).click(); await o.waitForTimeout(600);
      const first = await M(o).locator('.hint[data-on]').count(); await o.mouse.click(640, 300);
      await M(o).getByRole('button', { name: 'Change the view', exact: true }).click(); await M(o).locator('.vcard', { hasText: 'House' }).click(); await o.waitForTimeout(600);
      console.log('hint: gone after its three marks (12 s):', after === 0, '| back on "?":', asked === 1, '| a new view shows it once:', first === 1, '| coming back to a view seen already does not:', await M(o).locator('.hint[data-on]').count() === 0); await o.close(); } }
  // 2. Whole house and ＋ spread the music that is playing, whichever room is selected; nothing playing: say so and do nothing; linked rooms keep their mark
  { const o = await open('page=music&look=glass&mview=house'); await clear(o);
    await M(o).locator('.mzone[data-zone="media_player.office"] .zname').click(); await o.waitForTimeout(200);
    await M(o).locator('.wholeh').click(); await o.waitForTimeout(500);
    console.log('whole house with a silent room selected spreads what is playing:', (await calls(o, /media_player\.join/)).slice(0, 60), '|', await toast(o));
    console.log('linked marks:', await M(o).locator('.mzone[data-linked]').count(), '| after selecting another room:', (await M(o).locator('.mzone[data-zone="media_player.alexs_homepod"] .zname').click(), await o.waitForTimeout(200), await M(o).locator('.mzone[data-linked] .linkd').count())); await o.close();
    const a = await open('page=music&look=glass&mview=house'); await M(a).locator('.mzone[data-zone="media_player.office"] .zname').click(); await a.waitForTimeout(200); await clear(a);
    await M(a).getByRole('button', { name: /Add Lounge to the music/ }).click(); await a.waitForTimeout(400);
    console.log('＋ with a silent room selected joins the playing music:', (await calls(a, /media_player\.join/)).slice(0, 110)); await a.close();
    for (const v of ['house', 'list']) { const n = await open('page=music&look=glass&mview=' + v);
      await M(n).locator(v === 'house' ? '.nowbar .ngo' : v === 'desk' ? '.tkey.go' : '.ctl .go').click(); await n.waitForTimeout(400); await clear(n);
      await M(n).locator(v === 'house' ? '.wholeh' : v === 'desk' ? '.master .lamp' : '.wholeb').click(); await n.waitForTimeout(400);
      console.log(`nothing playing, ${v}:`, await toast(n), '| joins sent:', await count(n, /media_player\.join/)); await n.close(); } }
  // 3. one slider family: the end buttons and the arrow keys send a volume; a slider says what it is; a failed call glides back; a slow one shows busy
  { const l = await open('page=music&look=glass&mview=list'); await clear(l); const k = M(l).locator('.spk[data-zone="media_player.kitchen"]');
    await k.locator('.vstep[data-step="up"]').click(); await l.waitForTimeout(300); let out = `list plus: ${(await calls(l, /volume_set/)).slice(-22)}`;
    await k.locator('.vstep[data-step="down"]').click(); await l.waitForTimeout(300); out += ` | minus: ${(await calls(l, /volume_set/)).split(' || ').pop().slice(-22)}`;
    await k.locator('.vrail').focus(); await l.keyboard.press('ArrowRight'); await l.waitForTimeout(300); out += ` | arrow key: ${(await calls(l, /volume_set/)).split(' || ').pop().slice(-22)}`;
    console.log(out, '|', JSON.stringify(await k.locator('.vrail').evaluate((e) => ({ role: e.getAttribute('role'), label: e.getAttribute('aria-label'), now: e.getAttribute('aria-valuenow'), text: e.getAttribute('aria-valuetext'), hit: Math.round(e.getBoundingClientRect().height), thumb: Math.round(e.querySelector('.fcap').getBoundingClientRect().width), num: getComputedStyle(e.parentElement.querySelector('.vnum')).fontSize, step: Math.round(e.parentElement.querySelector('.vstep').getBoundingClientRect().width) }))));
    const rb = await k.locator('.vrail').boundingBox(); await clear(l); await l.mouse.move(rb.x + 30, rb.y + 22); await l.mouse.down(); await l.mouse.move(rb.x + 60, rb.y + 23, { steps: 3 }); const held = await k.locator('.vs[data-held]').count(); await l.mouse.move(rb.x + rb.width - 20, rb.y + 24, { steps: 3 }); await l.mouse.up(); await l.waitForTimeout(300);
    console.log('list drag:', (await calls(l, /volume_set/)).slice(-22), '| held while dragging:', held === 1, '| idle rooms hollow, no fill:', await M(l).locator('.spk[data-zone="media_player.office"] .vs[data-idle]').count() === 1);
    // (the drag above takes the room nearly to the end: on a narrower page it reaches 100, and the main player's plus is then disabled, which stopped the suite (backlog 138); press its minus then)
    await clear(l); { const up = M(l).locator('.stage .vstep[data-step="up"]'), on = await up.isEnabled(); await (on ? up : M(l).locator('.stage .vstep[data-step="down"]')).click(); await l.waitForTimeout(300); console.log(`main player ${on ? 'plus' : 'minus (plus disabled at 100)'}:`, (await calls(l, /volume_set/)).slice(-60)); } await l.close();
    const f = await open('page=music&look=glass&mview=list&fail=1'); await M(f).locator('.spk[data-zone="media_player.kitchen"] .vstep[data-step="up"]').click(); await f.waitForTimeout(150);
    const shown = await M(f).locator('.spk[data-zone="media_player.kitchen"] .vnum').innerText(); await f.waitForTimeout(900);
    console.log('failed volume call: shows', shown, 'then back to', await M(f).locator('.spk[data-zone="media_player.kitchen"] .vnum').innerText(), '|', await toast(f)); await f.close();
    const s = await open('page=music&look=glass&mview=list&slow=1500'); await M(s).locator('.spk[data-zone="media_player.kitchen"] .vstep[data-step="up"]').click(); await s.waitForTimeout(120); const early = await M(s).locator('[data-busy]').count(); await s.waitForTimeout(500);
    console.log('slow Home Assistant: busy at once:', early, '| busy after 250 ms:', await M(s).locator('[data-busy]').count(), '| cleared when it answers:', (await s.waitForTimeout(1400), await M(s).locator('[data-busy]').count())); await s.close();
    // on a phone a swipe up the page that starts on a slider scrolls and changes nothing; a slide along it sets the volume
    const pc = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'Australia/Perth', locale: 'en-AU' }), ph = await pc.newPage(); ph.on('pageerror', (e) => errs.push(String(e)));
    await ph.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') }); await ph.goto('http://localhost:' + PORT + '/?look=glass&page=music&mview=list'); await ph.waitForFunction('window.__ready === true'); await ph.waitForTimeout(700);
    const cdp = await pc.newCDPSession(ph), rail = M(ph).locator('.spk[data-zone="media_player.alexs_homepod"] .vrail'); await rail.scrollIntoViewIfNeeded(); await ph.waitForTimeout(300);
    const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const swipe = async (x0, y0, x1, y1) => { await touch('touchStart', x0, y0); for (let i = 1; i <= 8; i++) { await touch('touchMove', x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8); await ph.waitForTimeout(30); } await touch('touchEnd'); await ph.waitForTimeout(500); };
    let b = await rail.boundingBox(); await clear(ph); await swipe(b.x + b.width / 2, b.y + 22, b.x + b.width / 2 + 6, b.y - 150);
    const b2 = await rail.boundingBox(); console.log('phone: a swipe up that starts on a slider scrolls the page:', Math.round(b.y - b2.y) > 40, '| volume calls:', await count(ph, /volume_set/), '| touch-action:', await rail.evaluate((e) => getComputedStyle(e).touchAction));
    await clear(ph); await swipe(b2.x + 24, b2.y + 22, b2.x + b2.width - 24, b2.y + 24); console.log('phone: a slide along the slider sets the volume:', (await calls(ph, /volume_set/)).slice(-60)); await pc.close(); }
  // 7. a press that moves less than 16 px is a tap: a buoy, a sleeve, the music itself
  { const o = await open('page=music&look=glass&mview=scene'); await clear(o);
    const wob = async (pg, sel) => { const b = await M(pg).locator(sel).first().boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + 9, y + 9, { steps: 3 }); await pg.mouse.up(); await pg.waitForTimeout(450); };
    await wob(o, '.sitem'); console.log('a wobbly tap on a buoy plays it:', (await calls(o, /play_media/)).slice(0, 70)); await o.close();
    const c = await open('page=music&look=glass&mview=cables'); await clear(c); await wob(c, '.sleeve[data-front]'); console.log('a wobbly tap on the front sleeve plays it:', (await calls(c, /play_media/)).slice(0, 70)); await c.close();
    const h = await open('page=music&look=glass&mview=house'); await clear(h); await wob(h, '.mzone[data-zone="media_player.kitchen"] .puck'); console.log('a wobbly tap on the music pauses it:', (await calls(h, /media_play_pause/)).slice(0, 60), '| nothing moved:', !(await calls(h, /transfer_queue|join/))); await h.close(); }
  // 8. call a room: pictures on the ready messages; no room chosen is said at once; rooms and messages stay in reach with the keyboard up
  { const o = await open('page=music&look=glass&mtab=call');
    await M(o).locator('.bubble').first().click(); await o.waitForTimeout(250); const said = await toast(o);
    await M(o).locator('input.field').click(); await o.waitForTimeout(400);
    console.log('call: pictures', await M(o).locator('.bpic').count() + await M(o).locator('.qpic').count(), '| a message with no room:', said, '| with the keyboard up: rooms', await M(o).locator('.rchip').count(), 'messages', await M(o).locator('.qpic').count(), 'keys', await M(o).locator('.key').count() > 20);
    await clear(o); await M(o).locator('.rchip', { hasText: 'Office' }).click(); await M(o).locator('.qpic').nth(1).click(); await M(o).locator('.sayit').click(); await o.waitForTimeout(400);
    console.log('call from the keyboard screen:', (await calls(o, /tts_get_url/)).slice(0, 110)); await o.close(); }
  // 9. sleep fade names its room, can be called off, and is not offered for a speaker that cannot be reached; a tap on the wheel or on the station playing does nothing; Remove has Undo
  { const d = await open('page=music&look=glass&mview=dial'); const before = (await M(d).locator('.dsleep').innerText()).replace(/\s+/g, ' ');
    await M(d).locator('.dsleep').click(); await d.waitForTimeout(300); const during = (await M(d).locator('.dsleep').innerText()).replace(/\s+/g, ' '), t1 = await toast(d);
    await M(d).locator('.toast button').click(); await d.waitForTimeout(300);
    console.log('sleep fade:', before, '→', during, '|', t1, '→', await toast(d), '|', (await calls(d, /script\.turn_off/)).slice(0, 40));
    await clear(d); const tb = await M(d).locator('.tuner').boundingBox(), n = await M(d).locator('.tstop').count(); await d.mouse.click(tb.x + tb.width * (0.5 / n), tb.y + 40); await d.waitForTimeout(500); const once = await count(d, /play_media/);
    await d.mouse.click(tb.x + tb.width * (0.5 / n), tb.y + 40); await d.waitForTimeout(500); console.log('tuner: first tap plays', once, '| a second tap on the same stop plays again:', (await count(d, /play_media/)) - once); await d.close();
    const off = await open('page=music&look=glass&mview=dial&moff=office'); await M(off).locator('.dname[aria-label="Show Office in the player"]').click(); await off.waitForTimeout(300); console.log('sleep fade offered for an offline speaker:', await M(off).locator('.dsleep').count()); await off.close();
    const k = await open('page=music&look=glass&mview=desk'); await clear(k); const jb = await M(k).locator('.jog').boundingBox(); const onJog = await k.evaluate(([x, y]) => { let e = document.elementFromPoint(x, y); while (e?.shadowRoot?.elementFromPoint(x, y) && e.shadowRoot.elementFromPoint(x, y) !== e) e = e.shadowRoot.elementFromPoint(x, y); return !!e?.closest('.jog'); }, [jb.x + jb.width / 2 + 20, jb.y + 30]);
    await k.mouse.click(jb.x + jb.width / 2 + 20, jb.y + 30); await k.waitForTimeout(300);
    console.log('a tap on the jog wheel seeks:', await count(k, /media_seek|next_track|previous_track/), '| the tap was on the wheel:', onJog); await k.close();
    const s = await open('page=music&look=glass&mtab=shelves&shelf=Max'); await M(s).getByRole('button', { name: 'Edit', exact: true }).click(); await s.waitForTimeout(200);
    for (const x of '1234') await M(s).locator('fh-pin').getByRole('button', { name: x, exact: true }).click(); await s.waitForTimeout(300);
    const n0 = await M(s).locator('.crate .st').count(); await M(s).locator('.crate .st .x').first().click(); await s.waitForTimeout(500); const n1 = await M(s).locator('.crate .st').count(), t = await toast(s);
    await M(s).locator('.toast button').click(); await s.waitForTimeout(600); console.log('shelf remove:', n0, '→', n1, '|', t, '| undo:', await M(s).locator('.crate .st').count(), '|', (await calls(s, /todo\.add_item/)).slice(0, 60)); await s.close(); }
  // 10. play and Whole house skip a speaker that cannot be reached, and say so
  { const o = await open('page=music&look=glass&mview=house&moff=office'); await clear(o); await M(o).locator('.wholeh').click(); await o.waitForTimeout(500);
    console.log('whole house with one offline:', await toast(o), '| office joined:', /office/.test(await calls(o, /media_player\.join/)));
    await M(o).locator('.mzone[data-zone="media_player.office"] .zname').click(); await o.waitForTimeout(200); await clear(o); await M(o).locator('.nowbar .ngo').click(); await o.waitForTimeout(300);
    console.log('play on an offline speaker:', await toast(o), '| calls:', await count(o, /media_play/)); await o.close();
    const f = await open('page=music&look=glass&mview=house&fail=1'); await M(f).locator('.nowbar .ngo').click(); await f.waitForTimeout(700); console.log('a failed call says so calmly:', await toast(f)); await f.close(); }
  // 11. faces, not initials, for the children; the waiting song's cover on its chooser; a picture with each state
  { const j = await open('page=music&look=glass&mtab=juke&juke=1');
    console.log('jukebox: coins with a face', await M(j).locator('.coin .fpic svg').count(), 'of', await M(j).locator('.coin').count(), '| covers for waiting songs:', await M(j).locator('.coin .has').count(), '| ticks:', await M(j).locator('.coin .has', { hasText: '✓' }).count(),
      '| states with a picture:', await M(j).locator('.when i').count(), 'of', await M(j).locator('.when').count(), '| faces on the picks:', await M(j).locator('.pickrow .init svg').count()); await j.close();
    const s = await open('page=music&look=glass&mtab=shelves'); console.log('shelf owners with a face:', await M(s).locator('.pchip .avatar svg').count(), 'of', await M(s).locator('.pchip').count()); await s.close(); }
  // 12. calm mode: nothing on the Music page runs, not even once
  { for (const q of ['look=glass&mview=scene', 'look=fridge&mview=house', 'look=orbit&mview=desk']) { const o = await open(`page=music&${q}&calm=1`); await o.waitForTimeout(1400);
      console.log(`calm, ${q}: animations`, await o.evaluate(() => { const r = document.querySelector('family-hub-card').shadowRoot.querySelector('fh-music').shadowRoot; return r.getAnimations().filter((a) => a.constructor.name === 'CSSAnimation').length; })); await o.close(); } }
  // 4 to 6. sizes and names: the view's share of the page, type sizes, one name per job, tabs that do not move
  // (backlog 160, 23 Nov: the tabs are tried from the House, the live panel's first view, where they stand in the title bar as on every other tab. From the List view
  // they sit under the player and go up into the bar when another tab is chosen, as built since the polish block's batch 2: that is backlog 165, a question, not this line)
  { const h = await open('page=music&look=glass&mview=house'); const tops = () => M(h).locator('[role=tab]').evaluateAll((e) => e.map((x) => Math.round(x.getBoundingClientRect().top)));
    const y0 = await tops(); await M(h).locator('[role=tab]').nth(1).click(); await h.waitForTimeout(400); const y1 = await tops(); await M(h).locator('[role=tab]').nth(3).click(); await h.waitForTimeout(400); const y2 = await tops();
    console.log('tabs keep one line when the selection changes:', new Set([...y0, ...y1, ...y2]).size === 1, '| every tab named:', (await M(h).locator('[role=tab]').evaluateAll((e) => e.every((x) => !!x.getAttribute('aria-label'))))); await h.close();
    const l = await open('page=music&look=glass&mview=list');
    console.log('list: names from the house map:', (await M(l).locator('.sn2').allInnerTexts()).join(', '), '| states:', [...new Set(await M(l).locator('.rst').allInnerTexts())].join(', '), '| move button:', await M(l).locator('.moveb').first().evaluate((e) => Math.round(e.getBoundingClientRect().height) + ' px / ' + getComputedStyle(e).fontSize)); await l.close();
    // (backlog 160, 23 Nov: the words come back whenever the row has room for them (_fitTabs). Beside the Desk's tools there is not, so the tabs are pictures with their
    // names for a screen reader there: the choice of what to do about that is backlog 140, waiting for the owner. Since 0.38.26 the live panel offers House, Desk and List)
    const words = {}; for (const view of ['house', 'desk']) { const w = await ctx.newPage(); await w.setViewportSize({ width: 1920, height: 1080 }); await w.clock.install({ time: new Date('2026-11-10T16:20:00+08:00') }); await w.goto('http://localhost:' + PORT + '/?look=glass&page=music&mviews=all&mview=' + view); await w.waitForFunction('window.__ready === true'); await w.waitForTimeout(700);
      words[view] = await M(w).locator('.tabs.inline button span').evaluateAll((e) => e.filter((x) => x.getClientRects().length).length); words.named = await M(w).locator('.tabs.inline [role=tab]').evaluateAll((e) => e.length === 5 && e.every((x) => !!x.getAttribute('aria-label'))); await w.close(); }
    console.log('wide screen: tab words shown in the title row: House', words.house, '| beside the Desk’s tools', words.desk, '| every tab named:', words.named); }
}
