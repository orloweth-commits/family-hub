# Family Hub glossary

One name for each thing the panel says, and the words it does not use for it. New words on the panel come from this page. A word that is not here yet is added here first, then used.

Words are compared after folding the typographic apostrophe (’) to a plain one and the no-break space to a space: the source types the first, and the time formatter writes the second.

A guard in `scripts/tests/phase4.mjs` (section 7) walks the fit check's pages and fails on the banned words it can read on screen: "grown-up", "our jar", "medication", "points" on a picture-mode child's page, and a clock time not in the card's own form. Rows that are still on the panel today are listed there as known, each with the change that clears it.

## People

| Say | Not | Notes |
|---|---|---|
| parent | grown-up | "Ask a parent." is how a child is told to fetch one. |
| Ask a parent. | Get a grown-up. | A sentence, with its full stop. It may stand on the same page as the helper's "Ask" button. |
| Needs a parent | Needs PIN, Parents only (as a row's label) | The pad's own heading names what it is for ("Change this screen?"). (Batch 55) A reward's switch in Settings, Rewards, and Settings, PIN's sentence about it: a reward that needs a parent can be said yes to at the wall or from a phone. |
| Also on the parents' phones | Sent to phones, Notify, Also live in the Home Assistant app | (Batch 55) Groceries' foot line: "Also on the parents’ phones – tick things off in the shop." |
| Talk to a parent | Ask for a chat, Chat request | (Batch 75, R-064) A child's one name for asking for a parent: on every reading child's own card (over the Studio button), and wind-down's pill (on the youngest's page too), with the same speech-bubble picture. It is not the helper's "Ask". An older child's never shows on the wall. |

## The helper

| Say | Not | Notes |
|---|---|---|
| Ask | Helper | The button and the sheet. "Helper" is Home Assistant's own word for its number and text entities, so the panel does not use it for Ask. (Batch 55) Settings' Ask card reads "Ask: questions answered by an AI"; its name row "Ask’s name"; Health says "Ask’s AI"; Ask's own note "Answers come from an AI on the internet." |

## Places and pages

| Say | Not | Notes |
|---|---|---|
| Planner | Everyone (as a child's dock's name) | On a child's dock too (since batch 55, built by the main dock's own rule, in the same slot). While the morning window is open the same place reads "Morning", with the sun, and opens the morning board. |
| the morning board | the morning page, Morning screen, Out the door | "Morning" is its short name in the dock. (Batch 55) The board's own heading reads "Morning board"; Settings, Mornings says "the morning board". |
| House info | Visitors, Babysitter page, the house-info page | One subtitle for it, everywhere: "For babysitters and visitors" (its sheet, More's button, Settings' list and card; batch 55). |
| The screen’s camera only notices movement, to wake the screen. It keeps no pictures and sends none anywhere. | | (Batch 55) House info's one line about the camera, under "The camera", shown only where the wall's camera wakes the screen (`art.presence: camera`). True to `presence.ts`: a tiny picture compared with the one before and thrown away. |

## Time

| Say | Not | Notes |
|---|---|---|
| (Event) · day 2 of 3 | | (Batch 42, R-063) An all-day event of several days on a child's week, while it runs ("Today"). His own events come first, through to Sunday, then the family's. |
| 7:50 am, 4:00 pm | 07:50, 19:30, 7:50 AM, 7:50pm, 7.50 pm, 4 pm | Always the card's own formatter (`fmtTime` in `src/dates.ts`), with a no-break space before am or pm. A running timer's "6:12" is a length, not a clock time. (Batch 55) Settings' examples too: "Choose one, such as 7:30 pm."; the configuration's own "19:30" stays in YAML and its messages. |
| Kitchen timer | timer (alone, on a child's page) | A child's own timer is named by his job ("Piano practice"). |

## Medicine

| Say | Not | Notes |
|---|---|---|
| Medicine | medication | Everywhere a person reads, and in every control's name. |
| Remind in 30 min | Later (30 min) | The Medicine sheet's button that puts the header's reminder away; drawn only while a reminder shows. |
| Nothing else is recorded. | Nothing else has been given. | The record says what was written down, never what was or was not given. |
| The record could not be read. Ask a parent before giving anything. | (silence; an empty list) | When the record cannot be read, the sheet says so, with Try again, and gives no count. |
| Last (medicine) for (name): 3:55 pm, 25 min ago · 4 in the last 24 hours | | Facts only: the count is for the same name only. Never advice about a dose. |
| (Medicine) was recorded 25 min ago by (name). Add another line? | | A duplicate check before a second line of the same medicine for the same child in 24 hours, beside "Follow the label or your doctor". |

## Points, stars and the jar

| Say | Not | Notes |
|---|---|---|
| points | | For a child who reads. |
| stars | points | On a picture-mode child's page, shown and spoken. |
| the family jar | our jar | "marbles" for what goes in it. |
| Morning jobs done | Morning done | For a finished morning, on the board and on a child's page alike. |
| Practice and reading | Growing | The heading of practice jobs, for every reading child since batch 55 (the day board's column is "Practice"). |
| Every day · School days · On these days · Once a week, from … | Daily, Weekdays, Rota, Recurring | (Batch 70) The job editor's day rules (Settings, Children). "School days" means the card's own term days: not weekends, holidays or public holidays. A weekly job shows from its day until it is done, then again from Monday. |
| Not offered (a job kept with `@off`) | Disabled, Archived | (Batch 70) A job a parent has stopped but not deleted: it stays on his list in Home Assistant and shows on no day. |
| Practice: its points, never a marble | Growing mark only, practice pays nothing | (Batch 70) Practice pays its points to the child; the jar's marbles stay for family jobs. |
| Routines · Practice · Jobs | Tasks, Chores, Growing | (Batch 71) The day board's three columns on a reading child's page. |
| Morning · 3 to do; Bedtime · done | Morning (3), Later: Bedtime (3) | (Batch 71) A part of the day folded to one line on the day board; a tap opens it. Its heading when open reads the same. |
| N left today | N remaining | (Batch 71) The day board's count: every item of his day, routines, practice and jobs. |
| N more ↓ | Scroll for more | (Batch 71) The foot of a day board column that must scroll. |
| First your routine: 2 to go | Locked, Jobs locked, Finish your routine first | (Batch 72) The one line, with a padlock, over a reading child's practice and family jobs while this part of the day's routine has steps left. |
| Open jobs today | Unlock, Override | (Batch 72) A parent's button on that line, in a parent's window or on a parent's own screen: his jobs stay open on that screen until 3 am. |
| Studio after your jobs | (N) jobs to go, First jobs, then studio | (Batch 75) A reading child's Studio button while his jobs come first: no count (the day ring is his page's one count). A picture-mode child's keeps "First jobs, then my look" and his count. |
| These come first, then the Studio. · The Studio opens this afternoon. | | (Batch 42, R-061) A reading child's tap on that locked button: the jobs that count are ringed for 3 s and the first line shows. In the school morning's window (when the button reads "Studio this afternoon") the second, with no ring. |
| Saving up: (N) to go. (Job) would do it: +(N). · … (Job) gets you closer: +(N). · … Today's jobs are done: more tomorrow. | You'll get there. | (Batch 42, R-061) A reading child's tap on a reward's "(N) to go": a job of today's still to do whose points cover it (the smallest that does), else the one worth most. A picture-mode child's keeps "Saving up: (N) more stars." |
| (Part of the day) · (N) not done | (N) to do, Missed | (Batch 75) A part of the day that is over, folded below the rest of his routines on the day board ("Morning · 4 not done"); it still opens and ticks. A part still to come says "(N) to do". |
| Routine first | Lock jobs, Routine lock | (Batch 72) The per-child switch in Settings, Children: on by default. |
| Before the routine | Unlocked, Exempt | (Batch 72) The job editor's switch for a job that never waits (`@open`: setting the table, the bins); its tag in the list reads "Any time". |
| Ticks that wait for a parent | Sign-off, Approval mode | (Batch 73; batch 78's switches) The per-child card in Settings, Children: **Everything that earns**, then **Routines**, **Practice** and **Family jobs**, each holding that section's items whose tick pays something (routine steps worth points; every practice, for its growth mark; every family job, for its marble). Big jobs (worth the points set under Phones and alerts, 15 unless changed) also wait while a phone is set up. The tick and its points wait for a parent's yes on a phone, or the PIN here (with no phone set up, the switches wait for the PIN and big jobs do not); a parent's own screen ticks at once. |
| Waits for a parent | Needs approval, Sign-off | (Batch 78) The job editor's choice for one item: As his setting, Always (`@ask`, its list tag "Asks a parent"), Never (`@noask`, "Never asks"). The item's choice wins over his switches and over Big jobs. |
| Practice done – (N) minutes. Waiting for a parent to say yes. · … It is on the list, but no phone took the message. Find a parent. · … A parent ticks this one. | | (Batch 78) A practice timer's end when his practice waits for a parent: asked on the phones, or (no phone set up) for a parent to tick on his page. Nothing is paid until the yes. |
| The screen is resting | Locked, Screen time over, Disabled | (Batch 74) What a shared screen shows while a parent has locked it, or in a set time ("Dinner. The screen is resting"), with "until 6:15 pm" or "until a parent opens it". The alert button stays on it. |
| Lock the screen | Lock panel, Kids lock | (Batch 74) In More: 30 minutes, 1 hour, or "Until a parent opens it". On a parent's own screen it reads "Lock the panel" and locks the shared screens. |
| A parent opens it | Unlock, Override | (Batch 74) The resting screen's button: a strict PIN. A set time opened this way stays open on that screen to its end. |
| Screen rests | Quiet times, Lock times, Curfew | (Batch 74) The card in Settings, Screen that holds the set times (a name, a start, an end), such as Dinner. |
| Locks and doors | Doors and garage, the garage, security | (Batch 53) A lock or a cover (a garage door) in House: the PIN on every tap, on the strict pad, except on a parent's own phone or tablet. Settings, PIN says so. |
| No PIN on this screen. Tap to change. | Unlocked (with no minutes), Parent mode | (Batch 53) The small padlock's name in the header of a screen marked a parent's own. Its question: "This screen will ask for the PIN again. You can turn this back on in Settings, Screen." with "Ask for the PIN again" and "Leave it". |
| Too many tries. Ask a parent to help. It opens again in 4:59, at 6:14 am. | Locked out, (60 s), Try later | (Batch 53) A resting PIN pad: after three wrong PINs it rests 1 minute, then 2, then 5 at most. In Settings' Current PIN the line has no "Ask a parent to help". |
| That PIN is easy to guess: a run, a repeat or a year. Please choose another. | Weak PIN, Insecure | (Batch 53) Settings, PIN refusing a new PIN such as 1234, 0000, 1212 or 2014. A PIN already saved still works. |
| Those points are spent. Ask a parent. | | (Batch 16) Shown when a child takes back a tick whose points he has already spent; a parent's PIN still takes it back. On a picture-mode page "Those stars are spent. Ask a parent.", shown and spoken. A balance under zero is shown as none. |
| A parent noticed: (the note) | | (Batch 16) The quiet line an "I noticed" note folds to once he has tapped Thanks, on his page to the end of the next day. "Later" puts the card by until his next visit. |
| 0 points · saving again; 0 stars · saving again | Ready to start (for a child who has earned before) | (Batch 17) The Rewards card when a child who has earned before has nothing to spend; "Ready to start" stays for a child who never has. |
| (N) points. Rewards open again in the morning. | The shop opens again in the morning; wind-down (on the card) | (Batch 17) The shut Rewards card in a child's last hour, with his total in his page's own unit ("8 stars." on a picture-mode page). |
| Studio opens after tomorrow’s jobs | Studio opens in the morning | (Batch 17) In the evening, while the studio waits for the day's jobs; "My look" on a picture-mode page. With the studio open any time, "opens in the morning" is true and stays. |
| Bedtime jobs · Night time. | (N) left · bed at (time), after bedtime | (Batch 17) From half an hour after a child's bedtime his page counts nothing and names no bedtime: "Bedtime jobs" while one is unticked, and "Night time." from the night screen's own start (`night.start`, 9 pm when none is set) or once they are all ticked. "See you in the morning" is never shown in older mode. |
| (N) left today | (N) left this afternoon, in the evening | (Batch 17) The count once the greeting says evening (from 5 pm). |
| Did one of these today? Tap it. | Family jobs (as a heading in wind-down); each one adds a marble (in wind-down) | (Batch 37) The quiet line of the day's family jobs under the bedtime routine, from an hour before bed until the night words. No points shown: wind-down keeps no score. |
| One more after this | That’s the last one! (with a job still to come) | (Batch 17) The Now bar on a reading child's page when one job comes after Now. |
| Term ends on Friday 9 April. At 4:00 pm that day your points turn into marbles for the family jar. | Term ends on Friday (alone) | (Batch 40) A reading child's Rewards tab, the week before a term's last day: the date, so "Friday" is never read as today. Not on the youngest's page. |
| Term ends today. At 4:00 pm your points turn into marbles for the family jar. | | (Batch 40) The same line on the term's last day, until 4:00 pm. No weekday. |
| Your 110 points became 11 marbles for the family jar. Thank you. | | (Batch 40) His end-of-term card after the sweep, once, on his own page; "…, and 5 points stay with you." when some stay; "1 marble". On the youngest's page "stars", shown and spoken. Never a word that shames. |
| End of term: 11 marbles for the family jar. | | (Batch 40) The quiet line his card folds to, to the end of the next day. |

## Doing and undoing

| Say | Not | Notes |
|---|---|---|
| Undo | Put back, Take back | Everywhere new. Music keeps its own "put back as it was". |
| That didn't save. Try again. | any other wording of a failed save | A failed save. |
| That tick didn't save, so it is not ticked. | | A failed tick. |
| Not sure that went through. Checking… | | A wait, not a failure: a tick with no answer after 12 seconds, read again before saying either way (batch 35). Its spoken form on a picture-mode page: "Just a moment. I'm checking." A tick whose points did not go is put back and says the failed tick's words. |
| That didn't send. Try again, or find a parent. | | A failed send. |
| Spend (N) of (name)'s points? | Spend (N) points? | The spend question names whose points they are, with his face beside it (batch 34). "stars" on a picture-mode page, where it is spoken: "(Reward). Spend (N) of (name)'s stars? Yes, or not now." |
| (Reward) is yours · Undo | Put it back | A spend that needed no parent, made on this screen: one line under his points while its line on the rewards list is open (a parent's tick, or the house's day turning at 3 am, ends it). Undo is free in the visit that made the spend; after it, the strict pad "Undo (reward)?". On a picture-mode page a tile, "(Reward) is yours", and an Undo picture. It takes the place of "(Reward) is yours. (N) points left." (batch 34). |
| Undone. (N) points back. | | After an Undo ("stars" on a picture-mode page, spoken there). |
| Asked. Waiting for a parent: (thing). · Undo | Take it back | (Batch 42, R-061) A reading child's tap on "⏳ Asked" (a reward's row, or the chip on a job waiting for a parent): the line offers Undo for at least 8 s. Undo takes the ask off the asks list and its notice off the parents' phones. |
| Undone. Not asked any more: (thing). | | After that Undo. One a parent has already answered: "That can't be undone now. Ask a parent." |
| That didn't undo. Ask a parent. · That can't be undone now. Ask a parent. | | An Undo that did not go through; one whose line is no longer open (handed over, or undone on another screen). Spoken the same on a picture-mode page. |

A toast is a sentence and ends with a full stop. (Batch 55, the rest of R-135) The failed save, tick and send on the shared pages (the planner's sheets, Groceries, Notes, Settings) say the same sentences, on the card's reading time (450 ms a word, never under 4.5 s; an Undo at least 8 s). The Medicine sheet's own lines keep their words: they say whether a dose is on the record.

## A picture-mode child's jobs

| Say | Not | Notes |
|---|---|---|
| Now, Next | | The two cards a child who cannot read sees, side by side on the wall: Now is the one he ticks; Next is a picture that ticks nothing. |
| After that, (the job). | | Spoken when he taps Next, e.g. "After that, Teeth." |
| One more after this. | | Spoken when he taps the bar under Next on a shared screen: how many jobs come after the one in the Now place, as a word up to ten ("Two more after this."). |
| That’s the last one! | | Shown on the bar, and spoken from it, when nothing comes after. |
| First, your routine. Then jobs! | | (Batch 72) Spoken when he taps a job in his strip that waits for this part of the day's routine (it has a padlock); said once a tap, never with the job's name. |
| Show all | | On his page only for a parent: on a parent's own screen, or inside a parent's unlock. |
| That didn’t work. Try again soon, or ask a parent. | | Spoken on a picture-mode child's page when Home Assistant is not answering and his tap could not be kept. Failures are spoken in picture mode only, one short line that ends on what he can do; the printed words are batch 31's. |
| That didn’t work. Try again, or ask a parent. | | Spoken there when a tick or a save failed. |
| That didn’t work. Your stars are safe. Ask a parent. | | Spoken there when a spend failed. |
| That didn’t send. Ask a parent. | | Spoken there when an ask to a parent could not be sent. |
| (The job). Done! Here’s a star! | Nearly a star! | Spoken when a tick makes his count of whole stars go up, on his page and on the morning board alike, worked out from his points before the tick and the job's own points. No star in wind-down, or for a job worth no points. The failure lines above are spoken on the board too. |
| (The job). Done! Half a star! | | Spoken when the job is worth exactly half a star and his count does not go up; half a star is drawn. Any other part of a star: "(The job). Done!" alone, with the part drawn. |
| (N) stars saved | stars in my jar | His stars in My stars, beside a purse. The page's one jar is the family's. |
| Hug · Chat later · I’m OK | | The three answers after a sad or so-so face; after a happy one, Leave a note · All good. On his page each is a picture with its word under it, and a tap says its name first ("Hug. Go find a parent for a big hug"). |
| You did your whole morning, (name)! · All done, (name)! · All ready for bed, (name). Sleep well! | | Joined to the last job's line of the morning, after school or at bedtime, as one line ("Teeth. Done! All ready for bed, Max. Sleep well!"), so neither cuts the other off. On the board his last morning job says the morning's. |
| (The job). I have asked a parent to check. | | Spoken when a job goes to a parent's phone, on his page and on the board; "Find a parent." when no phone took it. |
| This is the family jar. When it is full, we all get the treat. | | Spoken when he taps the jar: no count, and no promise of a marble while nothing on his page adds one. The card still opens how it fills. |
| Hold to undo | | The words under the Undo arrow at the top of his page (shown on a locked shared screen once a job of his is ticked). A tap on the arrow prints "Hold to undo." and sends nothing; a parent holds it for 1.5 seconds to open the PIN pad. A press on a done job, of any length, does nothing. |
| Hold to undo that. | | The morning board's answer to a tap on the Undo arrow in a child's column (batch 27): shown under his job, spoken in a picture-mode column; nothing is sent. A hold of 1.5 seconds (or Enter or Space) takes his last tick back, inside ten minutes and before his leaving time; in a picture-mode column it opens his pad. A press on a done job, or on the kept "Morning jobs done" box, takes nothing back. |
| Ask a parent to change that. | | The board's answer to a hold on that arrow ten minutes or more after the tick, or once he has left: no pad opens and nothing is sent. |
| Take a tick back? | | The heading of the pad the Undo arrow opens. The right PIN opens his list for that visit, where a hold on a done job takes it back. |
| This one is for a parent. | | Spoken once by a PIN pad opened from his page by a tap that said nothing (his cog, his Ask's "For parents", his Ask after bedtime), and by his page's PIN openers while they rest for a minute after three wrong PINs there. Never after a hold. |

## Music and calls

| Say | Not | Notes |
|---|---|---|
| Tap to talk | Say it, Speak | Where the panel listens: Ask, and Groceries' microphone (batch 55). |
| Call | Say it, Announce | Where the panel speaks into a room: Call a room's button (batch 55). |
| Started elsewhere | Outside music | (Batch 77) The mark on a Music room's tile, the player and the planner's rail when the music was started on the speaker itself (the Sonos app, Siri, a phone by AirPlay), not from the panel. Its Pause and volume go to the speaker's own player. |
| Playing from a phone | | (Batch 77) A room's title while music sent to it by AirPlay has not yet named itself. |
| Music started elsewhere can’t be moved (shared with another room, pinned to a shelf) from here. | | (Batch 77) Said when that music is carried to another room, spread to the whole house or pinned: it is the speaker's, not Music Assistant's. |
| (Room) can’t do that from here. | | (Batch 77) A skip, seek, shuffle or repeat that the speaker's own player does not offer, for music started elsewhere. |
| (Room) is playing music started elsewhere. | | (Batch 77) Up next for such a room, with no rows: what comes next is known only for music started from the panel. |

## Weather

| Say | Not | Notes |
|---|---|---|
| Chance of rain, or the wind when it is dry | Rain chance %, else wind km/h | The caption of the day strip (batch 55), with its units: "Chance of rain (%), or the wind when it is dry (km/h)" (the strip's numbers are bare). |
| Hat and sunscreen today: the sun is strong. | | (Batch 42, R-061) What the morning board's "Hat" tile says when tapped (a UV day's one tile for a hat and sunscreen): under that child's job, spoken in a picture-mode column. The tile's name for a screen reader: "Hat: why?" |

## The house

| Say | Not | Notes |
|---|---|---|
| locks and doors | | What the strict PIN pad guards on Home. |
| Home Assistant | (on a page a child uses) | A page a child uses says it only in the one plain line that says Home Assistant cannot be reached, in the same words a parent sees (a standing rule). Since batch 55 Groceries, Home's set-up lines, Music's set-up lines, Weather and Ask say it no more ("A parent gives the lights and switches an area…", "Settings, Health names what it needs."). |

## Christmas and New Year

| Say | Not | Notes |
|---|---|---|
| Happy Boxing Day, Happy holidays | Season’s greetings | (0.39.5) 26 December, and 27 to 30 December. The banner under them: "Howzat! Time for backyard cricket." ("Leftovers for breakfast?" before 11 am) and "4 sleeps until the New Year!". |
| Merry Christmas Eve, Merry Christmas, Happy New Year’s Eve, Happy New Year | Xmas, NYE | (0.39.1) The greeting, the header's chip and the planner's banner on 24, 25 and 31 December and 1 January. |
| Play the show | Celebrate, Party mode | The banner's button. "Tap to go back" ends it, as any touch does. |
| Where is Santa? | Santa tracker, Track Santa | (0.39.4) The banner's button on Christmas Eve: the show is a globe. Under it: "Santa is at the North Pole, packing the sleigh.", "Santa is delivering presents in <places>!", "About 5 hours until he gets to us. He only comes when everyone is asleep!", "Shhh… Santa is very close." (`santaAt` in `src/acts/tracker.ts`). "Spin the globe, or tap outside it to go back". On the other days the centre act's hint is "Touch it! Tap outside to go back". |
| Santa is checking his list. Twice! … Shhh… listen for the bells. | | (0.39.2) Christmas Eve's lines, one for each part of the day (`SANTA` in `src/party.ts`); "Santa has been!" until 11 am on the day. Nothing on the panel says who brings the presents, or that anyone doesn't. |
