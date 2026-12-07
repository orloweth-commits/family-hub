// The advisory audit's states and cells (a11y.mjs). Every state uses the preview's sample family only.
// `node scripts/tests/lib/states.mjs` prints how many states and cells there are.
// A state: id, q (preview query, without the look), time 'HH:MM' (default 16:20), date (default 2026-11-10, a school Tuesday),
// pre (JavaScript run in the page after load; `c` is the card; helpers deep(sel), tap(sel, n), byText(re, sel), inside(tag, sel), sleep(ms), setCfg(obj), setStates(fn)),
// init (JavaScript run before the page's own scripts), clock ('fixed' | 'install'), advance (ms the installed clock is run on after PRE),
// fam (layout | time | who | edge | failure), key (one of the 20 key states), kid2 (the youngest's page: 72 px targets),
// wallLooks (state changes layout: also run in fridge/orbit/sports at the wall), reach ('ok' | 'partly' | 'no') and a note.
const S = [];
const add = (fam, id, q, o = {}) => S.push({ id, fam, q, time: o.time || '16:20', date: o.date || '2026-11-10', ...o });
const L = (id, q, o) => add('layout', id, q, o), T = (id, q, o) => add('time', id, q, o), W = (id, q, o) => add('who', id, q, o), E = (id, q, o) => add('edge', id, q, o), F = (id, q, o) => add('failure', id, q, o);

/* ---------------- LAYOUT: every page, sub-view, sheet, Settings section, dialog ---------------- */
L('planner-week', 'page=planner', {});
L('planner-day', 'page=planner&view=day', {});
L('planner-month', 'page=planner&view=month', {});
L('morning-board', 'page=morning', { time: '07:10' });
L('kid0', 'page=kid&kid=0', {});
L('kid1', 'page=kid&kid=1');
L('kid2', 'page=kid&kid=2', { kid2: 1 });
L('kid0-rewards-spend', 'page=kid&kid=0', { pre: `const k = deep('fh-kid')[0]; byText(/Rewards/, '[role=tab],button.tab').click(); await sleep(250); const r = deep('button.rw')[0]; if (r) r.click();`, note: 'Rewards tab, first reward tapped (the spend question, or the PIN)' });
L('kid2-stars', 'page=kid&kid=2', { kid2: 1, pre: `byText(/My stars/, '[role=tab],button.tab').click();` });
L('kid0-jar-open', 'page=kid&kid=0', { pre: `tap('[data-act=jar-open]');`, note: 'the jar card opened (the rule behind a tap)' });
L('kid0-studio', 'page=kid&kid=0&studio=1&studiowait=0', {});
L('kid0-studio-painted', 'page=kid&kid=0&painted=1&studio=1&studiowait=0');
L('kid2-painted', 'page=kid&kid=2&painted=1', { kid2: 1 });
L('groceries', 'page=groceries', {});
L('groceries-keys', 'page=groceries', { pre: `const g = deep('fh-groceries')[0]; g._keys = true; await g.updateComplete;`, note: 'the on-screen keys up' });
L('notes-board', 'page=notes', {});
L('notes-open', 'page=notes', { pre: `tap('button.nopen', 1);`, note: 'a note open' });
L('notes-editor-keys', 'page=notes', { pre: `byText(/^New note/).click(); await sleep(350); const n = deep('fh-notes')[0]; n._field = 'text'; await n.updateComplete;`, note: 'the editor with the keys up' });
L('notes-checklist', 'page=notes', { pre: `byText(/^New list/).click(); await sleep(350); const n = deep('fh-notes')[0]; n._field = 'item'; await n.updateComplete;`, note: 'a new checklist being written' });
L('notes-checklist-open', 'page=notes', { pre: `tap('button.nopen', 2);`, note: 'the packing list open' });
L('notes-reminder', 'page=notes', { pre: `byText(/^Reminder/).click();` });
L('doodle', 'page=doodle', {});
L('doodle-stamps', 'page=doodle', { pre: `byText(/All the stamps/).click();` });
L('doodle-paper', 'page=doodle', { pre: `byText(/Choose the paper/).click();` });
L('doodle-pages', 'page=doodle', { pre: `byText(/Colour in a picture/).click();` });
L('doodle-low', 'page=kid&kid=2', { pre: `c._page = 'doodle'; await c.updateComplete;`, note: 'low-reach layout: Doodle opened from the youngest\'s page', kid2: 0 });
L('doodle-stick', 'page=doodle', { pre: `byText(/Stick it up/).click();`, note: 'Stick it up with nothing drawn: Doodle\'s own toast' });
L('music-house', 'page=music&mview=house', {});
L('music-desk', 'page=music&mview=desk', {});
L('music-list', 'page=music&mview=list');
L('music-upnext', 'page=music&mview=house', { pre: `const m = deep('fh-music')[0]; const b = byText(/^Up next/); if (b) b.click(); else { m._tab = 'next'; } await m.updateComplete;` });
L('music-shelves', 'page=music&mtab=shelves');
L('music-shelves-eldest', 'page=music&mtab=shelves&shelf=Riley');
L('music-jukebox', 'page=music&mtab=juke&juke=1');
L('music-radio', 'page=music&mtab=radio');
L('music-call', 'page=music&mtab=call');
L('music-search', 'page=music&mtab=search&find=blu', { probe: `(() => { const m = deep('fh-music')[0]; const e = deep('.kind', m.shadowRoot)[1]; const o = []; for (let x = e; x && x !== m; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.opacity !== '1' || cs.filter !== 'none') o.push(x.localName + '.' + x.className + ':' + cs.opacity + ':' + cs.filter + ':' + [...x.attributes].map((a) => a.name).join(',')); } return o.join(' < ') + ' busy=' + m._busy + ' anims=' + m.shadowRoot.getAnimations().filter((a) => a.playState === 'running').map((a) => a.animationName).slice(0, 5).join(','); })()` });
L('music-player', 'page=music&mview=desk', { pre: `byText(/Show the full player/).click();`, note: 'the full player brought up beside a full-page view' });
L('music-room-popover', 'page=music&mtab=radio', { pre: `tap('button.roomb');`, note: 'the room popover (choose where a tap plays), on Radio' });
L('music-viewpick', 'page=music&mview=desk', { pre: `byText(/Change the view/).click();`, note: 'the view picker (shown when more than two views are offered)' });
L('music-coach', 'page=music&mview=house', { pre: `byText(/How this view works/).click();`, note: 'coach marks' });
L('music-moments', 'page=music&mview=house&moments=1');
L('weather-dry', 'page=weather', {});
L('weather-rain', 'page=weather&wx=rain', {});
L('weather-more', 'page=weather', { pre: `tap('[data-act=wmore]');` });
L('home', 'page=home', {});
L('home-alloff-countdown', 'page=home&offwait=30', { pre: `tap('[data-act=alloff]');`, note: 'All off counting down (the longest wait the card allows, 30 s, so it holds still; preview only)' });
L('ask-parent', 'page=planner&sheet=chat', {});
L('ask-who', 'page=planner&ask=1', { pre: `tap('[data-act=ask]');`, note: 'Who is asking?' });
L('ask-eldest', 'page=kid&kid=0&ask=1', { pre: `tap('[data-act=ask]');` });
L('ask-youngest', 'page=kid&kid=2&ask=1', { pre: `tap('[data-act=ask]');`, kid2: 1 });
L('ask-keys', 'page=planner&sheet=chat', { pre: `byText(/^Keyboard/).click();` });
L('sheet-meds', 'page=planner&sheet=meds', {});
L('sheet-sitter', 'page=planner&sheet=sitter');
L('sheet-more', 'page=planner&sheet=more', {});
L('sheet-looks', 'page=planner&sheet=themes');
L('sheet-timer', 'page=planner&sheet=timer');
L('sheet-timer-idle', 'page=planner&sheet=timer&timer=0');
L('bell-waiting', 'page=planner&asks=reward,job,chat', { note: 'the bell in the header with asks waiting' });
L('sheet-waiting', 'page=planner&asks=reward,job,chat&sheet=waiting', {});
L('kid0-note', 'page=kid&kid=0&note=You helped your brother without being asked.', { note: 'a parent\'s note over a child\'s page' });
L('sheet-noticed', 'page=kid&kid=0&sheet=noticed&notes=1');
L('sheet-kidprefs', 'page=kid&kid=0&sheet=kidprefs');
L('sheet-add', 'page=planner&sheet=add', { note: 'Add event; the keys are up on a touch screen' });
L('sheet-add-repeat', 'page=planner&sheet=add', { pre: `tap('[data-act=repeat]');` });
L('sheet-add-date', 'page=planner&sheet=add', { pre: `byText(/Pick another date/).click();` });
L('sheet-event', 'page=planner', { pre: `byText(/^Swimming squad/, 'button.ev').click();` });
L('sheet-event-holiday', 'page=planner&view=week&trip=plain', { pre: `const e = byText(/trip/i, 'button'); e.click(); await sleep(400); const h = byText(/holiday/i, '.sheet button'); if (h) h.click();`, note: 'an event\'s sheet: make it a holiday (theme picker)' });
L('sheet-holiday', 'page=planner&trip=1', { pre: `await sleep(300); c._holShow(c._hols[0]);`, note: 'the holiday countdown sheet' });
L('sheet-dinner-week', 'page=planner&asks=reward', { pre: `c._sheet = 'dinner';`, note: 'the week\'s dinners' });
L('pin-pad', 'page=kid&kid=0', { pre: `tap('[data-act=looks]');` });
L('dinner-countdown', 'page=planner', { pre: `c._dinner = { at: Date.now() + 3000, timer: 0 }; await c.updateComplete;`, note: 'the dinner call\'s 3 s countdown, held still (no call is made)' });
L('sheet-wall', 'page=planner&wall=1', { pre: `c._sheet = 'wall';`, note: 'the wall\'s hidden sheet' });
L('screensaver-full', 'page=planner&art=1&artn=3', {});
L('screensaver-mat', 'page=planner&art=1&artn=3&frame=mat');
L('toast-undo', 'page=groceries', { pre: `inside('fh-groceries', 'button.clear')[0].click(); await sleep(500);`, note: 'Clear ticked: Groceries\' toast with Undo', probe: `deep('fh-groceries')[0]._toast || ''` });
L('toast-card', 'page=planner', { pre: `c._say('Saved. The calendar will catch up in a moment.', 600000, { label: 'Undo', run() {} });`, note: 'the card\'s own toast with an action' });
for (const p of ['children', 'rewards', 'morning', 'medicines', 'house', 'screen', 'music', 'pictures', 'people', 'info', 'pin', 'health', 'advanced'])
  L('settings-' + p, `page=planner&sheet=settings&pane=${p}&unlock=5` + (p === 'health' ? '&health=1&trust=1' : p === 'pictures' ? '&artn=3' : p === 'music' ? '&moments=1&voice=1' : ''));
L('settings-children-jobs', 'page=planner&sheet=settings&pane=children&stab=jobs&unlock=5');
L('settings-keys', 'page=planner&sheet=settings&pane=people&keys=1&unlock=5', { note: 'Settings with the on-screen keyboard' });
L('settings-unsaved', 'page=planner&sheet=settings&pane=children&unlock=5', { pre: `inside('fh-settings', '[role=switch], .sswitch').find((e) => /Calm mode/.test((e.getAttribute('aria-label') || '') + e.textContent)).click(); await sleep(250); byText(/^Close settings/).click();`, note: 'leaving Settings with unsaved changes' });

/* ---------------- WHO IS USING IT ---------------- */
W('parent-unlocked', 'page=planner&unlock=5', { probe: `deep('[data-act=lock], .padlock, [aria-label*=ock]').map((e) => e.getAttribute('aria-label') || e.className).slice(0, 3).join(' / ')`, pre: `tap('[data-act=more]'); await sleep(300); const l = deep('[data-act=looks]')[0]; if (l) l.click(); await sleep(400); for (const d of '1234') window.dispatchEvent(new KeyboardEvent('keydown', { key: d, bubbles: true })); await sleep(700); c._sheet = '';`, note: 'the 5 minute window open: the padlock in the header', wallLooks: 1 });
W('parent-locked-settings', 'page=planner', { pre: `c._sheet = 'sitter'; await sleep(300); const g = byText(/Settings/, '.sheet button'); if (g) g.click();`, note: 'a locked parent asking for Settings: the PIN pad over House info' });
W('settings-nopin', 'page=planner&sheet=settings&nopin=1', { note: 'Settings before any PIN is set' });
W('settings-readonly', 'page=planner&sheet=settings&pane=children&admin=0&unlock=5', { note: 'Settings for someone who is not an administrator' });
W('kid0-older', 'page=kid&kid=0&older=1', { wallLooks: 1 });
W('kid0-nownext', 'page=kid&kid=0&nownext=1', { wallLooks: 1 });
W('planner-calm', 'page=planner&calm=1');
W('kid2-calm', 'page=kid&kid=2&calm=1', { kid2: 1 });
W('music-calm', 'page=music&mview=house&calm=1');
W('kid1-kidprefs', 'page=kid&kid=1&sheet=kidprefs');
W('ask-eldest-limit', 'page=kid&kid=0&ask=1&askmin=1', { pre: `tap('[data-act=ask]');`, note: 'Ask with a minutes-a-day limit' });
W('music-youngest-shelf', 'page=kid&kid=2', { pre: `c._page = 'music'; await c.updateComplete;`, note: 'Music opened from the youngest\'s page (his shelf)' });
W('home-from-kid', 'page=kid&kid=1', { pre: `c._page = 'home'; await c.updateComplete;`, note: 'Home opened from a child\'s page (his own room is his)' });

/* ---------------- TIME-DRIVEN ---------------- */
T('morning-hold-planner', 'page=planner', { time: '07:10', note: 'school morning in the hold: Morning in Planner\'s place', wallLooks: 1 });
T('morning-hold-kid0', 'page=kid&kid=0', { time: '07:10', note: 'the leaving clock in the header' });
T('morning-hold-kid2', 'page=kid&kid=2', { time: '07:10', kid2: 1 });
T('morning-late', 'page=morning', { time: '07:48', note: 'two minutes before the older two leave', wallLooks: 1 });
T('weekend-morning', 'page=planner', { time: '07:10', date: '2026-11-14', note: 'a Saturday: no morning mode' });
T('weekend-kid0', 'page=kid&kid=0', { time: '10:00', date: '2026-11-14' });
T('public-holiday', 'page=planner&pubhol=1', { time: '07:10', note: 'a public holiday on a weekday (&pubhol=1)' });
T('early-morning', 'page=planner', { time: '06:45' });
T('bedtime-planner', 'page=planner', { time: '19:45' });
T('bedtime-kid2', 'page=kid&kid=2', { time: '19:45', kid2: 1, wallLooks: 1 });
T('bedtime-kid0', 'page=kid&kid=0', { time: '20:30', wallLooks: 1 });
T('bedtime-home', 'page=home', { time: '20:30', note: 'bedrooms behind the PIN after bedtime' });
T('quiet-music-house', 'page=music&mview=house', { time: '20:30', note: 'quiet hours' });
T('quiet-music-call', 'page=music&mtab=call', { time: '20:30' });
T('night', 'page=planner&night=1&timer=0', { time: '22:30', note: 'the night clock (with &timer=0: while the preview\'s kitchen timer runs, Night is woken at once, as designed)' });
T('night-woken-by-timer', 'page=planner&night=1', { time: '22:30', note: 'Night asked for while the kitchen timer runs: woken at once (deliberate); this is what the repo\'s fit check opens as its night page' });
T('night-art', 'page=planner&art=1&artn=3&night=1', { time: '22:30' });
T('night-art-mat', 'page=planner&art=1&artn=3&night=1&frame=mat', { time: '22:30' });
T('screensaver-no-pictures', 'page=planner&art=1&artn=0');
T('trip-before', 'page=planner&trip=1', { note: 'family holiday in 4 sleeps (the countdown)', wallLooks: 1 });
T('trip-before-kid2', 'page=kid&kid=2&trip=1', { kid2: 1 });
T('trip-during', 'page=planner&trip=1', { date: '2026-11-14', time: '10:00', note: 'first day of the holiday', wallLooks: 1 });
T('trip-during-month', 'page=planner&view=month&trip=1', { date: '2026-11-15', time: '10:00' });
T('trip-during-day', 'page=planner&view=day&trip=1', { date: '2026-11-14', time: '10:00', note: 'the day view on a holiday day (the banner)' });
T('screensaver-trip', 'page=planner&art=1&artn=3&trip=1', { note: 'the screensaver with a family holiday coming (its line)' });
T('trip-last-day', 'page=planner', { pre: `const d = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA'); setCfg({ holidays: [{ title: 'Sample trip', start: d(-8), end: d(0), theme: 'reef' }] }); await sleep(600);`, note: 'home today: the holiday placed by a script, from the page\'s own clock (the preview\'s trip always starts on the week\'s Saturday)', reach: 'partly' });
T('trip-after', 'page=planner', { pre: `const d = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA'); setCfg({ holidays: [{ title: 'Sample trip', start: d(-9), end: d(-1), theme: 'reef' }] }); await sleep(600);`, note: 'the day after: the holiday placed by a script', reach: 'partly' });
T('music-not-playing', 'page=music&mview=house&nomusic=1', { note: 'nothing playing: every speaker idle (&nomusic=1)', wallLooks: 1 });
T('planner-not-playing', 'page=planner&timer=0&nomusic=1', { note: 'no music and no kitchen timer: the planner\'s side column at rest', wallLooks: 1 });
T('timer-off', 'page=planner&timer=0', { wallLooks: 1 });
T('ha-away', 'page=planner', { clock: 'install', pre: `window.__haDown(true);`, advance: 12000, note: 'Home Assistant away for 12 s: the plain line in the chips\' place' });
T('ha-away-kid', 'page=kid&kid=1', { clock: 'install', pre: `window.__haDown(true);`, advance: 12000 });
T('ha-away-groceries', 'page=groceries', { clock: 'install', pre: `window.__haDown(true);`, advance: 12000 });
T('ask-thinking', 'page=planner&sheet=chat&slow=600000', { pre: `tap('button.starter', 0);`, note: 'slow AI: the helper still thinking' });
T('ask-answered', 'page=planner&sheet=chat', { pre: `tap('button.starter', 0); await sleep(1500);`, note: 'an answer on the sheet' });
T('slow-planner', 'page=planner&slow=1500', { cls: 1 });

/* ---------------- EDGE DATA ---------------- */
E('planner-empty', 'page=planner&events=none&empty=1', { wallLooks: 1 });
E('planner-day-empty', 'page=planner&view=day&events=none&empty=1');
E('groceries-empty', 'page=groceries&empty=1', { wallLooks: 1 });
E('notes-empty', 'page=notes&notes=empty', { wallLooks: 1 });
E('notes-many', 'page=notes&notes=many', { wallLooks: 1 });
E('planner-many', 'page=planner&events=many', { wallLooks: 1 });
E('planner-day-many', 'page=planner&view=day&events=many', { wallLooks: 1 });
E('planner-month-many', 'page=planner&view=month&events=many', { wallLooks: 1 });
E('planner-long', 'page=planner&events=long', { wallLooks: 1 });
E('planner-stress', 'page=planner&stress=1', { wallLooks: 1 });
E('kid0-stress', 'page=kid&kid=0&stress=1', { wallLooks: 1 });
E('kid2-stress', 'page=kid&kid=2&stress=1', { kid2: 1, wallLooks: 1 });
E('morning-stress', 'page=morning&stress=1', { time: '07:10', wallLooks: 1 });
E('music-stress', 'page=music&mview=house&stress=1', { wallLooks: 1 });
E('home-stress', 'page=home&stress=1', { wallLooks: 1 });
E('meds-stress', 'page=planner&sheet=meds&stress=1');
E('sitter-stress', 'page=planner&sheet=sitter&stress=1');
E('settings-children-stress', 'page=planner&sheet=settings&pane=children&stress=1&unlock=5');
E('groceries-long', 'page=groceries&long=1', { wallLooks: 1 });
E('groceries-house', 'page=groceries&house=1', { wallLooks: 1 });
E('planner-house', 'page=planner&house=1', { note: 'the sample data shaped like a busy family\'s week: a private event every day', wallLooks: 1 });
E('planner-house-day', 'page=planner&view=day&house=1');
E('planner-holidays-cal', 'page=planner&hol=1', { note: 'a shared public-holidays calendar' });
E('event-readonly', 'page=planner&calro=1', { pre: `byText(/^Swimming squad/, 'button.ev').click();` });
E('meds-due', 'page=planner', { time: '07:30', note: 'medicine due an hour ago: the amber chip (in the school-morning hold)', wallLooks: 1 });
E('meds-due-sheet', 'page=planner&sheet=meds', { time: '07:30' });
E('meds-overdue', 'page=planner', { time: '09:30', note: 'three hours on: the plain "not recorded" chip', wallLooks: 1 });
E('meds-overdue-sheet', 'page=planner&sheet=meds', { time: '09:30' });
E('meds-new', 'page=planner&sheet=meds&meds=new', { time: '07:30' });
E('meds-missing', 'page=planner&sheet=meds&meds=missing', { time: '07:30' });
E('jar-near-full', 'page=kid&kid=0', { pre: `setStates((id, s) => id === 'input_number.family_jar' ? { ...s, state: '118' } : s); await sleep(500);`, note: 'jar at 118 of 120: set by a script', reach: 'partly' });
E('jar-near-full-planner', 'page=planner&jarbase=110', { pre: `setStates((id, s) => id === 'input_number.family_jar' ? { ...s, state: '119' } : s); await sleep(500);` });
E('jar-full', 'page=kid&kid=1', { pre: `setStates((id, s) => id === 'input_number.family_jar' ? { ...s, state: '120' } : s); await sleep(900);`, note: 'jar full: set by a script', reach: 'partly' });
E('reward-waiting-kid', 'page=kid&kid=0&asks=reward&approve=1', { note: 'a reward awaiting a parent, as the child sees it', wallLooks: 1 });
E('reward-waiting-morning', 'page=morning&asks=reward,job,chat&approve=1', { time: '07:10' });
E('music-offline', 'page=music&mview=house&moff=kitchen,office&mextra=1', { wallLooks: 1 });
E('weather-nobom', 'page=weather&bom=0', { wallLooks: 1 });
E('health-warnings', 'page=planner&sheet=settings&pane=health&health=1&trust=1&phone=old&snap=none&held=1&unlock=5');
E('phone-notch', 'page=planner&house=1&notch=1', { phoneOnly: 1 });
E('phone-notch-kid2', 'page=kid&kid=2&notch=1', { phoneOnly: 1, kid2: 1 });
E('phone-notch-more', 'page=planner&sheet=more&notch=1', { phoneOnly: 1 });

/* ---------------- FAILURE ---------------- */
F('no-calendars', 'page=planner', { init: `window.__calFail = 'all';`, wallLooks: 1 });
F('no-calendars-kid', 'page=kid&kid=0', { init: `window.__calFail = 'all';` });
F('list-unreachable', 'page=groceries&listfail=1', { wallLooks: 1 });
F('notes-off', 'page=notes&notes=off', { note: 'the notes list is not in Home Assistant' });
F('calls-fail', 'page=groceries&fail=1', { pre: `inside('fh-groceries', 'button.item')[0].click(); await sleep(900);`, note: 'every call refused: ticking an item' });
F('add-event-fails', 'page=planner&sheet=add&fail=1', { pre: `const a = deep('fh-add-event')[0]; a._t = 'Dentist'; await a.updateComplete; inside('fh-add-event', 'button').find((e) => /^Add$/.test(e.textContent.trim())).click(); await sleep(900);` });
F('weather-offline', 'page=weather&net=off');
F('ask-fails', 'page=planner&sheet=chat&fail=1', { pre: `tap('button.starter', 0); await sleep(1200);` });
F('settings-save-fails', 'page=planner&sheet=settings&pane=children&unlock=5', { init: `window.__saveFail = true;`, pre: `inside('fh-settings', '[role=switch], .sswitch').find((e) => /Calm mode/.test((e.getAttribute('aria-label') || '') + e.textContent)).click(); await sleep(250); inside('fh-settings', '[data-act=save]')[0].click(); await sleep(900);` });
F('settings-yaml', 'page=planner&sheet=settings&pane=house&yaml=1&unlock=5', { note: 'the dashboard is a YAML file: Settings cannot save' });

// the 20 key states (the core, the theme rows and the motion check's other looks), and the layout sub-variants that are run at the wall and the
// phone only (at the Mac, laptop, iPad and upright the state they are a variant of stands for them)
const KEYS = ['planner-week', 'planner-day', 'planner-month', 'morning-board', 'kid0', 'kid2', 'groceries', 'notes-board', 'doodle', 'music-house', 'weather-rain', 'home', 'ask-parent', 'sheet-meds', 'sheet-more', 'sheet-add', 'sheet-event', 'pin-pad', 'screensaver-full', 'settings-children'];
const MINOR = ['kid0-rewards-spend', 'kid2-stars', 'kid0-jar-open', 'kid0-studio-painted', 'kid2-painted', 'notes-checklist-open', 'notes-reminder', 'doodle-pages', 'doodle-stick', 'music-shelves-eldest', 'music-viewpick', 'music-moments', 'ask-who', 'ask-keys', 'sheet-timer-idle', 'bell-waiting', 'sheet-add-date', 'sheet-dinner-week', 'toast-card', 'settings-children-jobs', 'settings-keys', 'settings-unsaved'];
for (const s of S) { if (KEYS.includes(s.id)) s.key = 1; if (MINOR.includes(s.id)) s.minor = 1; }
export const STATES = S;
export const PRIMARY = ['glass:sea', 'glass:sea:dark', 'fridge', 'orbit', 'sports', 'obsidian'];
export const THEMES7 = ['glass:sunset', 'glass:sunset:dark', 'glass:reef', 'glass:reef:dark', 'glass:bush', 'glass:bush:dark', 'glass:space'];
export const KEY = S.filter((s) => s.key).map((s) => s.id);
const THEME_PHONE = ['planner-week', 'kid0', 'kid2', 'groceries', 'music-house', 'sheet-more', 'sheet-add', 'settings-children'];
/** The core (`npm run check`, about three minutes): ten key states at the wall in Glass light, Glass dark and Obsidian and on a phone in Glass,
 *  and six more cells: a planner week inside a holiday and the youngest's page with one coming, in Fridge door, Orbit and Home Ground at the wall
 *  (the holiday's words were worst in the looks the rest of the core leaves out). */
export const CORE_STATES = ['planner-week', 'planner-day', 'morning-board', 'kid0', 'kid2', 'groceries', 'notes-board', 'music-house', 'sheet-more', 'settings-children'];
export const CORE_EXTRA = ['trip-during', 'trip-before-kid2'];
/** The bands the full matrix (`--full`) runs: every state at the wall in the six looks, then the newer pages at the other screens, the Glass
 *  theme rows and the main pages on a phone with a notch. P2 to P6 and x are a wider plan, run only when asked for (`--band`). */
export const FULL_BANDS = ['P1', 'Q1', 'Q2', 'Q3'];

/** Every cell, in priority bands (a run cut short loses the least important). A cell is state | look | size | engine (| variant).
 *  `pix: false`: check 8 (contrast by pixels) is not run in that cell (colour does not change with the screen's size: the wall and phone cells
 *  stand for the Mac, laptop, iPad and upright). `plan`: a layout cross, b engine sample, c theme rows, d other families, e late data, m motion. */
export function cells() {
  const out = [], seen = new Set(); let n = 0;
  const push = (band, pri, plan, s, look, size, engine, extra = {}) => { const key = `${s.id}|${look}|${size}|${engine}${extra.variant ? '|' + extra.variant : ''}`; if (seen.has(key)) return; seen.add(key); out.push({ key, band, pri, seq: n++, plan, state: s.id, look, size, engine, pix: true, ...extra }); };
  const byId = (id) => S.find((x) => x.id === id), layout = S.filter((s) => s.fam === 'layout'), key = S.filter((s) => s.key), other = S.filter((s) => s.fam !== 'layout');
  // core: the key states above in Glass light, Glass dark and Obsidian at the wall, and Glass on a phone; the holiday cells in three looks
  for (const id of CORE_STATES) { for (const look of ['glass:sea', 'glass:sea:dark', 'obsidian']) push('core', 0, 'a', byId(id), look, 'wall', 'chromium'); push('core', 0, 'a', byId(id), 'glass:sea', 'phone', 'webkit'); }
  for (const id of CORE_EXTRA) for (const look of ['fridge', 'orbit', 'sports']) push('core', 0, 'd', byId(id), look, 'wall', 'chromium');
  seen.clear(); // (the full bands below hold the core's cells too)
  const P1LOOKS = ['glass:sea', 'glass:sea:dark', 'obsidian', 'fridge', 'orbit', 'sports'];
  // P1: every state (all five families) at the wall in Chromium, six primary looks, with contrast: every state in glass:sea first, then the
  //     layout states in the other five looks, then the other four families in those looks. (The phone-only notch states have no wall cell.)
  for (const s of S) if (!s.phoneOnly) push('P1', 1, s.fam === 'layout' ? 'a' : 'd', s, 'glass:sea', 'wall', 'chromium');
  P1LOOKS.slice(1).forEach((look, i) => { for (const s of layout) push('P1', 1.1 + i / 100, 'a', s, look, 'wall', 'chromium'); });
  P1LOOKS.slice(1).forEach((look, i) => { for (const s of other) if (!s.phoneOnly) push('P1', 1.5 + i / 100, 'd', s, look, 'wall', 'chromium'); });
  // Q1: the holiday pages and the newer pages (Notes, Doodle, Up next, Settings' Sound and music and Artwork) at the five screens that are not
  //     the wall, six primary looks; contrast on the phone
  const Q1 = ['trip-before', 'trip-during', 'trip-during-month', 'trip-during-day', 'sheet-holiday', 'sheet-event-holiday', 'trip-before-kid2', 'screensaver-trip', 'trip-last-day', 'trip-after', 'settings-music', 'settings-pictures', 'notes-board', 'notes-editor-keys', 'doodle', 'doodle-stamps', 'doodle-paper', 'music-upnext', 'planner-week'].map(byId);
  [['phone+notch', 'webkit'], ['ipad', 'webkit'], ['upright', 'webkit'], ['mac', 'chromium'], ['laptop', 'chromium']].forEach(([size, engine], i) => { for (const look of P1LOOKS) for (const s of Q1) push('Q1', 1.9 + i / 1000, s.fam === 'layout' ? 'a' : 'd', s, look, size, engine, { pix: size === 'phone+notch' }); });
  // Q2: the Glass theme rows at the wall for twelve key states, with contrast
  const Q2 = ['planner-week', 'planner-day', 'morning-board', 'kid0', 'kid2', 'groceries', 'notes-board', 'music-house', 'weather-rain', 'home', 'sheet-more', 'settings-children'].map(byId);
  for (const look of THEMES7) for (const s of Q2) push('Q2', 1.95, 'c', s, look, 'wall', 'chromium');
  // Q3: the main pages on a phone with a notch in Glass light, Glass dark and Obsidian, with contrast
  const Q3 = ['planner-week', 'kid0', 'kid1', 'kid2', 'morning-board', 'sheet-more', 'music-house', 'groceries', 'weather-dry', 'home', 'sheet-sitter', 'ask-parent', 'sheet-meds', 'sheet-add', 'pin-pad', 'settings-children'].map(byId);
  for (const look of ['glass:sea', 'glass:sea:dark', 'obsidian']) for (const s of Q3) push('Q3', 1.97, 'a', s, look, 'phone+notch', 'webkit');
  // ---- below: the wider plan (P2 to P6), run only when asked for ----
  // P2: the other seven Glass variants at the wall for the key states, with contrast; and check 11's two quiet openings for the key states in
  //     the other five primary looks and for every other state in Glass light (the key states' Glass light openings run in their P1 cells)
  for (const look of THEMES7) for (const s of key) push('P2', 2, 'c', s, look, 'wall', 'chromium');
  for (const look of P1LOOKS.slice(1)) for (const s of key) push('P2', 2.5, 'm', s, look, 'wall', 'chromium', { variant: 'motion', pix: false });
  for (const s of S) if (!s.key && !s.phoneOnly) push('P2', 2.7, 'm', s, 'glass:sea', 'wall', 'chromium', { variant: 'motion', pix: false });
  // P3: every layout state on the phone in WebKit: Glass light and Obsidian first, then the other four primary looks
  for (const look of ['glass:sea', 'obsidian']) for (const s of layout) push('P3', 3, 'a', s, look, 'phone', 'webkit');
  for (const look of ['glass:sea:dark', 'fridge', 'orbit', 'sports']) for (const s of layout) push('P3', 3.5, 'a', s, look, 'phone', 'webkit');
  // P4: iPad/WebKit in three looks, then Mac and laptop in Chromium, then upright/WebKit, layout states (no check 8)
  for (const look of ['glass:sea', 'glass:sea:dark', 'obsidian']) for (const s of layout) push('P4', 4, 'a', s, look, 'ipad', 'webkit', { pix: false });
  for (const size of ['mac', 'laptop']) for (const s of layout) push('P4', 4.3, 'a', s, 'glass:sea', size, 'chromium', { pix: false });
  for (const s of layout) push('P4', 4.6, 'a', s, 'glass:sea', 'upright', 'webkit', { pix: false });
  // P5: the engine sample (b) and the late-data cells (e)
  for (const s of key) for (const look of ['glass:sea', 'obsidian']) push('P5', 5, 'b', s, look, 'phone', 'chromium');
  for (const s of key) for (const size of ['wall', 'phone']) push('P5', 5.2, 'e', s, 'glass:sea', size, 'chromium', { variant: 'slow1500' });
  for (const s of key) for (const look of ['glass:sea', 'obsidian']) push('P5', 5.5, 'b', s, look, 'wall', 'webkit');
  // P6: the rest: the other families on the phone, the notch, theme rows on the phone, the other looks at the Mac, laptop, iPad and upright
  for (const s of other) push('P6', 6, 'd', s, 'glass:sea', s.phoneOnly ? 'phone+notch' : 'phone', 'webkit');
  for (const s of other) if (s.phoneOnly) for (const look of ['glass:sea:dark', 'obsidian']) push('P6', 6, 'd', s, look, 'phone+notch', 'webkit');
  for (const s of layout) push('P6', 6.1, 'a', s, 'glass:sea', 'phone+notch', 'webkit');
  for (const s of key) for (const look of PRIMARY) push('P6', 6.2, 'a', s, look, 'phone+notch', 'webkit');
  for (const s of key) for (const look of THEMES7) if (THEME_PHONE.includes(s.id)) push('P6', 6.3, 'c', s, look, 'phone', 'webkit');
  for (const [size, engine] of [['mac', 'chromium'], ['laptop', 'chromium'], ['ipad', 'webkit'], ['upright', 'webkit']]) for (const look of PRIMARY) for (const s of layout) push(s.minor ? 'x' : 'P6', s.minor ? 9 : 6.5, 'a', s, look, size, engine, { pix: false });
  // x: covered by a neighbour, run only when asked for
  for (const s of layout) for (const look of PRIMARY) push('x', 9, 'a', s, look, 'phone+notch', 'webkit');
  for (const s of key) for (const look of THEMES7) push('x', 9, 'c', s, look, 'phone', 'webkit');
  for (const s of other) for (const look of ['glass:sea:dark', 'obsidian']) push('x', 9, 'd', s, look, 'phone', 'webkit');
  return out.sort((a, b) => a.pri - b.pri || a.seq - b.seq);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const cs = cells(), by = {}; for (const c of cs) by[c.band] = (by[c.band] ?? 0) + 1; const fam = {}; for (const s of S) fam[s.fam] = (fam[s.fam] ?? 0) + 1;
  console.log(`${S.length} states`, fam, `key ${KEY.length}`, `minor ${MINOR.length}`, 'cells by band', by, `full: ${cs.filter((c) => FULL_BANDS.includes(c.band)).length}`);
}
