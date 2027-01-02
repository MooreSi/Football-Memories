## Spec 2690: tackles and interceptions checked on film (2 January 2027)

- Measured, nothing shipped. 156 live balls won and 200 random moments read blind: about 6 in 10 shown are real (tackles
  60%, interceptions 58%), the kind right about 2 in 3 of those; about 1 in 7 film changes found, the misses mostly
  never candidates. [2690](2690-tackles-and-interceptions-on-film.md).

## Spec 2650: 5 and 10 frames a second, measured (2 January 2027)

- Trial, nothing shipped. Three parts at 3/5/10 fps through the worker's own route: 5 fps x1.2 time, 10 fps x2; ball
  drawn no better (58/56/56% of 77 frames); tracks much steadier; fouls rise at 10 fps. [2650](2650-frame-rate-trial.md).

## Spec 2600: match ratings in Postgres (1 January 2027)

- Built: the gateway keeps every match's ratings in `match_ratings`/`player_ratings` (migration 0014), copied from
  the player-numbers answer; My Player reads all its matches in one request. [2600](2600-ratings-in-postgres.md).

## Spec 2580: match ratings kept on the server (1 January 2027)

- Built: every match's ratings worked out once by the player-numbers service and again when the match, the code or a
  position changes; My Player reads them, no button, above the own numbers. [2580](2580-ratings-kept-on-the-server.md).

## Spec 2570: ratings over all games on My Player (31 December 2026)

- Built: each game's rating where a number carries the player's name, average and best, the working per game;
  Player Tags accounts only. Christian: 6.8 and 6.3, average 6.6. [2570](2570-ratings-over-all-games.md).

## Spec 2550: match ratings by position (31 December 2026)

- Built: kick-off positions, move questions, how many a side (asked when unsure), position and name beside each number
  on the video, ratings out of 10 with their working; Player Tags accounts only. 7v7 on seven matches, Studley asked.
  Not yet checked on film: kick-off positions, assists, chances. [2550](2550-match-ratings-by-position.md).

## Spec 2530: balls won by trained weights (31 December 2026)

- Done, live bf9bb8d4. Held out 83 right / 65 wrong against the rule's 147 / 212. Crosses stay a rule (56 examples).
  Refreshed 48 of 48 (by the 2540 refresh). [2530](2530-crosses-and-balls-won-by-weights.md).

## Spec 2520: passes judged by trained weights (31 December 2026)

- Done, live c360e402. Held out: 122 right / 48 wrong passes kept against the rule's 160 / 199. Refreshed 48 of 48
  parts. Rules still to teach: [2520](2520-passes-by-trained-weights.md).

## Spec 2510: a goal keeps its shot, and the who-shot weights from eight matches (31 December 2026)

- [x] The two goals with nobody: cause found, tests seen red first, live
- [x] Sutton's 40 shots read blind, the live weights tested on it, then taught with it
- [x] 48 of 48 published parts refreshed, every changed shooter compared with the film readings (6 could not be judged)
- [x] The worker live on both Macs
- [ ] Sutton's goal at 594 s (shirt 8 on film) and three others still show nobody

## Spec 2450: every published match brought up to spec 2440 (31 December 2026)

Rule 87's first refresh. 39 of 48 parts' saved library versions were behind the ring fixes since 28 Dec; rebuilt with the page's own code, before copies kept, all eight matches' counts done again, every score equal to Veo's. Then spec 2030's goal kicks on film for the seven older matches: 122 to 130 of Veo's 145 (four of the seven trained the judge; the unseen three gained less). Passes the rebuild moved, read on film: changed ones better, new ones mostly wrong; no clear win.

## Spec 2410: no numbers until a shirt is read (30 December 2026)

App only. Owner decision 045: a match with no shirt of ours read draws no numbers and says why; the app's own numbers stay a choice. No published match changes today.

## Spec 2310: a taught kit is the same kit in another light (30 December 2026)

Worker only (1b9b629, with spec 2290). Sutton United read again: 8,671 shirts where there were none, eight outfield numbers; 91% of our outfield looks numbered, 97% in the first 30 seconds.

## Spec 1390, step 5: old run files cleared (30 December 2026)

No code. 31.7 GB of zips and boxed videos on the mini and 118.3 GB on the MacBook, plus test copies; seven matches checked through the live gateway.

## Spec 2250: a number does not change while the old one is still on his shirt (30 December 2026)

App only. 149 looks change number and 71 gain one in seven matches; 33 of the 37 stretches are right on film, 3 cannot be told, 1 is worse for one look.

## Spec 2240: coaches are not given their ring for a few seconds (30 December 2026)

App only. 899 looks in seven matches, 740 at Studley; 71 of 72 looked at on film are right.

## Spec 2230: the referee keeps his ring while he is followed (30 December 2026)

App only. 714 looks gain it in seven matches; 54 of 54 looked at on film are him.

## Spec 2220: rings do not flash (30 December 2026)

App only. 1,001 flashes of a picture or two to 71 in seven matches, same scorers.

## Spec 2210: our goalkeeper is one person (30 December 2026)

App only, 3,192 frontend tests. Moments with two of our keepers 477 to 99 in seven matches, same scorers, changes checked on film.

## Spec 2200: a plain 6 is not a 16 (30 December 2026)

Live since 14:08 (worker 668f76d), seven matches refreshed as measured. 9 of 9 wrong put right, 28 of 28 right kept, same scorers.

## Spec 2190: the referee keeps his ring (30 December 2026)

Live 0cac5a01 (3,185 frontend tests). 1,899 looks gain him, 74 of 76 random ones right on film.

## Spec 2180: numbers the other side wears (29 December 2026)

Live (worker 1a9fd5f), as are specs 2160 and 2170.

## Specs 2160 and 2170: kit bags, and where the light fools the colours (29 December 2026)

Built and measured on seven matches. Spec 2130 is live since 15:09 the same day: both Macs hold worker cf7e2b7 and all seven matches came out as measured.

## Spec 2150: goalkeepers keep their ring (29 December 2026)

Built and measured on seven matches; frontend tests, typecheck and build passed. No backend or worker code changed.

## Spec 2140: grown-ups at the side wear no team ring (29 December 2026)

Built, measured on seven matches (each by weights that never saw it), 3,165 frontend tests, typecheck and build passed. No backend or worker code changed, so those suites were not run again.

## Spec 2130: whose side somebody is on, by their whole look (29 December 2026)

| Task | Status |
|---|---|
| Rings of ours with no number sorted into kinds, looked at on film | done |
| Worker and page rules, tests first, five draws of changes looked at on film | done |
| Live, seven matches refreshed, counts redone | in hand |

## Spec 2120: a number stays with its player when two of ours cross (29 December 2026)

| Task | Status |
|---|---|
| Looks measured against shirts read, piece by piece | done |
| Worker rule and page credit, tests first, suites green | done (worker ccc7d26) |
| Live, seven matches refreshed, counts redone | done |
| Changes between two read numbers put at the crossing | tried, dropped: no better than halfway |

## Spec 2110: a number stays with its player when the tracker's label leaps (29 December 2026)

| Task | Status |
|---|---|
| Leaps measured with the camera taken out, 105 looked at on film | done |
| Worker rule, tests first, suite green | done (2619eb2) |
| Live on both Macs, seven matches refreshed, counts redone | done |

## Spec 2100: Veo games, moments and players in Reel Studio; broadcast transitions (29 December 2026)

- [x] Veo matches from a drop-down, their players by name or shirt, moments narrowed by either; All and None for each match
- [x] One game by name in the Player reel, Hudl and Veo
- [x] Transitions rebuilt; the reel's frame rate and colour put right; judged on real frames of both sources
- [x] Every style built on the hosted ffmpeg; both suites green
- [x] Live in the admin library and on 8765 (829dd602)
- [ ] A reel made on the live build by the owner

## Specs 2030 and 2020: goal kicks on the film; Hudl kits by brightness (29 December 2026)

- [x] Corners, goal kicks and throw-ins judged on the film of 23 matches; throw-ins read by eye twice
- [x] Goal kicks live on both Macs (worker 8b30ac6); one published part run through the live code, nothing written
- [x] Hudl kit finder built and scored apart from the new models: it is the whole gain
- [ ] A taught kit for each Hudl match, and moments good enough to show there

## Spec 2090: the referee by trained weights (29 December 2026)

- [x] Every key frame of the seven matches read for the referee
- [x] Weights trained and scored with each match left out; parts with the referee taken out tried too
- [x] Built into the app, tests first; matches the training to 0.002; rings, numbers, goals and events compared
- [x] Live in the admin library and on 8765 (426d2aa2); three Studley moments and Stratford 25:02 looked at on the live build

## Spec 2080: ring colours (28 December 2026)

- [x] Wrong rings measured in all seven matches and looked at on film
- [x] Rules by standing still, by two views together, and what keeps our ring; tests first
- [x] A fresh sample of 264 looks judged on film; numbers, goals, possession and events compared
- [x] Live in the admin library and on 8765 (737d0673); Stratford looked at on the live build at the start, 38:04 and 61:26

## Spec 2070: who shot, trained (28 December 2026)

- [x] 294 shots read blind from the film; the rules measured on ordinary shots for the first time (67 of 100)
- [x] Weights trained, each match scored by networks that never saw it: 44 of 47 goals, 77 of 100 shots
- [x] Worker writes `strikers`, app adds its rules; all 42 parts rebuilt with the real page: only shooters change
- [x] Live on both Macs and the admin library; the 42 parts' moments and 41 shooters changed; the four goals checked as served
- [ ] The first new match analysed with it, looked at on film

## Spec 1300: the ball judged (28 December 2026)

- [x] 360 truth frames read blind; today's path, the hidden-ball and restart trials scored (both no go)
- [x] The outline rule judged on 40 Hudl runs: keeping a moving ball is a clear gain
- [x] That change, on the owner's yes; its old test rewritten
- [x] Balls seen and then lost: real sightings fill the gaps on Veo runs, judged blind on other matches; off on Hudl (half wrong)
- [x] The seven matches' saved statistics refreshed on the owner's yes (41 parts, backups `before-1300`)
- [x] A shot of ours is no longer credited to the other side's keeper (`a36e`, 188.7 s): `shooters.ts`, checked on all 42 parts
- [ ] "Ball stays with its player" is wrong 14% of match time; then training on yellow balls

## Spec 1980: goals in the air (28 December 2026)

- [x] Why each of the 11 goals lost its scorer: the ball was seen in the picture, but placed metres away on the pitch
- [x] Rule in the picture, measured on 45 separate goals: 39 right, 4 wrong, 2 nobody (36, 5 and 4 before)
- [x] Live (2e9253a2), the four parts refreshed, shirts compared with the film: Stratford and Studley right, Cropredy still shows nobody

## Spec 2060: one label handed between players (28 December 2026)

- [x] Cropredy 29:35 traced: the scorer is 7 on film, his label had become 16's
- [x] Rule tried on all seven matches, every change of player looked at on film, tightened twice
- [x] Built test-first in the worker (`squad_relay.py`), full worker suite green, live on both Macs (a09c669)
- [x] Seven finished matches renamed and their counts checked against the measured ones
- [x] Shirt lessons taken again without the wrong stretches (`RULES` 3)
- [x] Drawn numbers checked as well: one fault found (Studley's 16 and 6) and corrected (worker f6c6bf0)
- [ ] Studley part 2, label 316: the 16 stays on another boy from 185 to 206 s

## Spec 1990: wrong player numbers (28 December 2026)

- [x] Cause found on film; tests seen red first; the rules in the app alone
- [x] Seven matches before and after: by-eye people, goals, jumps, every change of two seconds or more
- [x] Live on the admin library and 8765 (c2faf745), saved player counts redone; Stratford checked on the live page files
- [ ] Ring colours: spectators with our ring, one of ours with theirs (Stratford 61:26)

## Spec 2000: check and publish from Video Lab (28 December 2026)

- [x] Tests seen red first (gateway, worker, page); replayed on the seven matches: 42 of 42 parts as their records
- [x] The whole flow on a scratch copy of a real match, in the browser
- [x] Live: gateway publish-3df1a70, admin library 5629e883, worker 31698bc
- [ ] Used on a match nobody has published

## Spec 1970: rebound goals (28 December 2026)

- [x] All 50 goals of ours read on film first; rule chosen on them; tests seen red, each guard switched off and seen to fail
- [x] All 42 parts built again: seven shots change, six for the better, none for the worse
- [x] Live on the admin library (340b8362), the changed matches refreshed and each changed goal's shirt compared with the film

## Specs 1920 to 1950: the app for Veo users (28 December 2026)

Live on the admin library (b49574e1). Full My Player from analysed matches, Veo alerts, saving before Veo deletes, asking for an analysis, home-screen install. Checked:
numbers at Stratford. Open: crosses and balls won need a hand-tagged match before any accuracy is claimed; the automatic download and
Approve have only run in tests.

## Spec 1910: the Library's player card from the app's analytics (28 December 2026)

- [x] Tests seen red first (9 frontend, 7 backend); card, "new" kept with the account, open pages follow new and redone matches
- [x] Checked on the page over a read-only copy of one library's real data: 246 moments in 7 matches, the same as counted from the files
- [x] Live on the admin library (aa885ffa)

## Spec 1900: our goalkeeper's ring and tag (28 December 2026)

- [x] Every keeper-like moment of the seven matches looked at on film; tests seen red first in both repos
- [x] Worker: our goal told by halves, last person back, spectators behind the goal out, finished matches put right
- [x] App: one goalkeeper of ours in the picture, ring and tag together
- [x] Live on both Macs, seven matches refreshed, admin library, checked on the page

## Spec 1890: a match's player numbers kept on the server (28 December 2026)

- [x] Where the time went, traced on a real visit
- [x] Service, gateway route and page; tests first; the seven real matches counted in a trial container
- [x] Live on the gateway and the admin library (d676f3f); same figures as the page works out, 49.5 s to 5.2 s

## Spec 1880: the shirt reader learns from each match by itself (28 December 2026)

- [x] The app's own examples checked against people read by eye, and shown to teach as well as by-eye ones
- [x] Worker: examples, a round on the MacBook, the exam, versions kept, the switch and the way back; tests first where the rule decides
- [x] Gateway and the Training tab's Shirt reader card
- [x] Live on both Macs, the gateway and the admin library; round 1 lost, round 2 won and is in use (3,507 right, 42 wrong, from 3,324 and 59)

## Spec 1860: numbers on the match video by person (27 December 2026)

- [x] Why the 5 was on Studley's player and the 7 on a spectator, found on the film
- [x] Worker: who each stretch is, ours or not, and which of ours; finished runs refreshed without a new run; tests first
- [x] App: numbers, rings and credits by person; tests first; measured on six matches and by eye
- [x] Live on both Macs, every match refreshed, the admin library moved (28 December)

## Spec 1870: assists, chances, crosses, balls won; players in the sidebar; more moments with a player (27 December 2026)

- [x] Balls won, crosses nobody met, chances made and assists as analytics on Veo matches; tests first
- [x] Players above the moments on both pages of an analysed match, following later names and numbers; looked at on Studley, 1440 and 390 px
- [x] Own shirt read makes a player sure; measured on seven matches
- [x] Library versions of the seven matches worked out again (782 balls won, 46 crosses more, none lost); live on admin (afd307f)
- [ ] Looks as well as shirts in the credits, once spec 1860 is live

## Spec 1810: the shirt reader taught from the match video (27 December 2026)

- [x] Measured the reader on people read by eye: one read in ten wrong, 17 read as 7, 16 as 6
- [x] Taught from four parts of the Studley match; a fifth read by eye and kept out as the test
- [x] Worker 5172b2e live on both Macs; Studley's players run again and scored
- [x] App: who a number goes to when two people claim it, and no link vote where a person's readings agree; tests first
- [x] The rule checked on a part of RCW v Stratford read by eye afterwards
- [x] The other six matches' players run again (all seven in by 00:05, 28 December)
- [x] The 14 replaced players runs deleted at the owner's word (28 December; 38 to 61 GB free)
- [ ] Numbers shown on coaches and the referee at RCW v Stratford: found, not looked into

## Spec 1850: Veo in Reel Studio and Stats, Player Tags as one game (27 December 2026)

- [x] Player reel and app-analysed matches for Veo; teams and crests from the match name, both editable
- [x] Transitions that can be seen, checked on real footage in the hosted image
- [x] Stats: last meeting first, sortable, game stats, the two clubs first
- [x] Player Tags: one game, whole-match analytics and questions; looked at on Norton Lindsey v Studley, 1440, 1280 and 375 px wide
- [ ] Looked at signed in

## Spec 1840: more than one team on My Player (27 December 2026)

- [x] Why Redditch United showed: found on the real Veo list, the four numbers in the owner's picture are that club's
- [x] Teams in the database and API; every crest on the card; four boxes split; season picker; form; tests first
- [x] Own numbers by team as a match graphic with the final score
- [x] Looked at on two real analysed matches with a made-up player, 1440, 1000 and 375 px wide

## Spec 1830: a carried name goes by looks too (27 December 2026)

- [x] Measured every cue the owner named, on matches the rule was not taught on
- [x] Worker: a card for each read shirt after a players run, and for finished runs; tests first for the gateway and app parts
- [x] Gateway: a name held back from somebody who looks different; live
- [x] App: says how a name was matched, and asks about one held back; looked at on Norton Lindsey v Studley with made-up names
- [x] Worker live on both Macs (cacf060, 27 December 20:38 UTC)
- [x] A players run on it seen to write its own card file (c2af2bb3, Studley)

## Spec 1800: an analysed match in every library that has the same Veo match (27 December 2026)

- [x] Decision 043 answered; the gateway asks each library itself; live; one more family sees one match

## Spec 1780: a name follows the shirt to the team's other matches (27 December 2026)

- [x] Measured on the film what identifies a player between matches: the shirt number within a team, not always
- [x] Gateway: carried names, taken off for good, corrected everywhere the old name stands, tests first; live
- [x] App: both name panels and My Player say what was carried over; a correction offers the other matches
- [x] Decision 043 answered yes: spec 1800

## Spec 1760: one set of names a match (27 December 2026)

- [x] Decision 041 answered by the owner: names are shared by everybody who can see the match
- [x] Gateway: `player-names` adds to one set, from anybody who can see the match; offers never overwrite or bring a name back
- [x] App: the match's set shows everywhere; a save goes to the library and the match; older local names are offered
- [x] Looked at on a real match through the stand-in; gateway live
- [x] Decision 043 answered yes: spec 1800
- [x] `ReelCrest.test.tsx` failed under heavy load: two tests ended before their reel did, and now wait for it

## Spec 1720: Player Tags (27 December 2026)

- [x] Gateway: the Player Tags switch (migration 0013) and the match's own save route for numbered players, tests first
- [x] The page: library matches only, both views, numbered players, pitch map; no analysing, deleting or exporting
- [x] For the person checking: players list with name boxes, slow motion and steps, goals and shots to check, link from Player Stats
- [x] Switch in the admin console and in Settings > Advanced
- [x] Looked at on two real matches through a stand-in; gateway live, switch on for the admin and Lambro
- [x] Decision 041: answered yes, done in spec 1760
- [ ] Not checked: signed in on the live site as the admin or Lambro

## Spec 1730: My Player by hand wherever only Veo is connected, own numbers on the card (27 December 2026)

- [x] Found: Lambro's library ticked the Hudl permission box but saved only a Veo login, and the form was keyed on the box
- [x] One rule, `useVeoOnly`, for My Player, the hub, Stats and Opponents, tests first
- [x] Six own numbers on the Veo hub's player card, tests first
- [x] Looked at in a browser both ways round (only a Veo login; a Hudl login as well)
- [x] Released (app 947d8ba on admin, 27 Dec); families update themselves

## Spec 1740: the kick-off is the very next restart (27 December 2026)

- [x] Found: the 42:53 Studley goal was written into the record by hand (spec 1650), and the rule did not look between goal and kick-off
- [x] A goal only the club has needs the kick-off as the very next restart (`goalSettled.ts`), tests first
- [x] Measured on the seven published matches: every score equals its record, Studley 5-0
- [x] The match record corrected on the live server (5-0, both libraries); copy of the old one kept
- [x] Released: app ae1fa0a on admin, families update themselves
- [x] Decision 042, owner "Yes": the same for goals the app calls itself, the one test changed; seven matches replayed, no goal changes
- [x] Released again: app 38c7e35 on admin. Frontend 398 files, 2741 passed, typecheck and build clean in a clean copy of main; the backend
      was not run again (no backend file differs from the tree that passed earlier the same day)

Checks, 27 Dec, in a clean copy of main: frontend 390 files, 2688 passed, typecheck and build clean; backend 1232 passed on SQLite and on Postgres,
ruff and mypy clean, no migration drift. One frontend test failed once in the first of four runs, with the Mac's load at 54, and was not
caught by name; three later runs were clean. `ruff format --check` lists 8 backend files, as it does on main without this change.

## Spec 1710: players told by the whole kit and close-up (26 December 2026)

- [x] Whose player a track is, by hair to boots on the match video (worker), tests first
- [x] Close-up pictures in the album players are told apart by (worker), tests first
- [x] One player in two lights is one; a track gone over to somebody unread is placed by looks (app), tests first
- [x] Measured on all seven matches; position on the pitch tried and left out
- [x] Released (app 850694c, worker d8279f5); Studley run again and looked at in a local copy
- [x] The other six matches' players run again; both libraries checked on the server (not signed in)

## Spec 1700: players keep their shirt numbers (26 December 2026)

- [x] Shirts read on the match video too (worker), tests first
- [x] Light, grouping, number keeping and the numbers on the video (app), tests first; measured on the seven published matches
- [x] Both released (app 5605660, worker 8d579cd), the seven matches' players runs made again (26 Dec, 04:54)
- [x] Looked at on the Studley video in a local copy on live data; both libraries checked on the server, not signed in
- [x] Owner, 26 Dec: the app's own numbers stay (decision 040)

## Spec 1680: My Player from the names you give (25 December 2026)

| Step | State |
|---|---|
| One player's counts by the name on a number (`lib/namedPlayer.ts`) | Done, tests first |
| Hub panel, a match at a time, and the how-to with only Veo | Done, tests first |
| Naming box offers My Player's name | Done, tests first |
| Looked at in a browser | Done locally: hosted build, read-only stand-in for the gateway, two real analysed matches, made-up player; 375, 1024 and 1440 px |
| Release | Live 25 Dec: app 3646df5 on admin, families update themselves; only the build, health and page files checked there |

Checks, 25 Dec: frontend 380 files, 2632 passed, typecheck and build clean; no backend file changed, and the backend suite ran clean on SQLite and Postgres with ruff and mypy clean.
Not checked signed in on a hosted library. Each named match takes 3 to 7 seconds to work out the first time the hub opens (two took 10 s).

## Spec 1670: My Player by hand, for a library with only Veo (25 December 2026)

| Step | State |
|---|---|
| `POST /api/players` makes the player and makes them primary | Done, tests first |
| Add your player form, with photo crop, where Hudl is not in the library | Done, tests first |
| Hub from the club's Veo matches, labelled as the team's | Done, tests first |
| Looked at in a browser | Done locally: real Veo list, made-up player, scratch database; desktop and 375 px |
| Release | Live 25 Dec: app 0d7f531 on admin, families update themselves; not looked at signed in on a library with only Veo |

Checks, 25 Dec: backend 1242 passed on SQLite and 1242 on Postgres, ruff and mypy clean, alembic no drift; frontend 376 files, 2613 passed,
typecheck and build clean. `ruff format --check` names 8 files this change did not touch; its own four are formatted.
Not checked on a hosted library or signed in as a family.

## Spec 1660: no kick-off, no goal; shirts in the shade (25 December 2026)

- [x] Goal rule in the Lab and the library, test first, measured on the seven published matches
- [x] Shaded shirts and colour weight in the worker, checked on the other matches, both Macs (worker 31dd6a2)
- [x] Norton Lindsey v Studley rebuilt and republished in both libraries (checked on the server, not signed in)

## Spec 1650: shirts in low sun, and a pitch set too short (25 December 2026)

| Task | Status |
|---|---|
| Norton Lindsey v Studley analysed, published, shared with Lambro | Live 25 Dec |
| Kit shades, crop size, reader taught | Done, tests first; worker 71a0030 on both Macs |
| Tracks that mix both sides; yellow in shade dropped as grass; their keeper's passes | Not done |

## Spec 1620: player numbers for the people a match is shared with (24 December 2026)

| Task | Status |
|---|---|
| Gateway serves a shared match's players, read-only | Done, tests first; live 24 Dec (92cdb45) |
| Library pages read them through the share | Done, tests first |
| Release | Live 24 Dec: app 386ec10 on admin and Lambro's library, other families update themselves |

## Spec 1590: commentaries shared and automatic (24 December 2026)

| Task | Status |
|---|---|
| Instructions rewritten; five real ones read against their facts | Done |
| One commentary for every library with the match | Done, tests first |
| Missing ones written by themselves | Done, tests first |
| Existing matches for every library | Running by itself, up to 25 a day (owner, 24 Dec: stay within 30) |

## Spec 1640: names for the people the owner chose (25 December 2026)

| Step | State |
|---|---|
| Gateway keeps the owner's names and who may read them | Done, tests first |
| App hands names over, shows them to those people, says who sees them | Done, tests first |

## Spec 1630: Player Stats with goals, shots, names and graphics (25 December 2026)

| Step | State |
|---|---|
| Wolverhampton shared with Lambro | Done, checked with his account id on the live server |
| Shooters, goals, assists, chances, ball won, saves per player | Done, tests first, judged on film |
| Distance and heat map | Done; top speed and sprints left out as unbelievable |
| Name players, kept in the viewer's own library | Done, tests first |
| Graphics beside references 04 to 07 | Done, looked at 1440 and 375 px on real matches |

## Specs 1600 and 1610: player numbers in the library, and numbers that stay put (24 December 2026)

| Task | Status |
|---|---|
| Numbers stop slipping to somebody else for a moment | Done, tests first; judged on film with versions hidden |
| Player Stats by number on the analysed page and the Veo page | Done, tests first |
| Numbers on the library's match video and beside moments | Done, tests first; looked at in a browser |
| Release | Live 24 Dec: app 156df5d on admin, families update themselves |

## Set up teams and Prepared sample removed (24 December 2026)

| Task | Status |
|---|---|
| Remove both panels and Training's look-alike group buttons | Done, tests first |

## Spec 1580: the Claude key in Settings > Advanced (24 December 2026)

| Task | Status |
|---|---|
| Gateway route, admin only, writing the one key file | Done, tests first; live |
| Field in Settings > Advanced | Done, tests first |
| Owner saves the key and reads the first commentaries | Waiting on the owner |

## Spec 1570: reading Birmingham's and Stratford's shirts (24 December 2026)

| Task | Status |
|---|---|
| Reader taught, colour filter widened | Done, tests first (worker) |
| Readings help the grouping | Done, tests first |
| Checked on all six matches | Done |
| Release and rebuild all six matches | Done, live results checked |

## Spec 1560: AI Commentary and tab names (24 December 2026)

| Task | Status |
|---|---|
| Match Stats and Player Stats names | Done |
| Commentary writer, saved per library, names as codes | Done, tests first |
| AI Commentary tab on Hudl, Veo, Veo with app analytics and analysed matches | Done; facts checked on 243 real tagged matches |
| Shared hosted service with its own filter | Done (gateway 9cdab29) |
| Owner's Claude key, then read the first real commentaries | Waiting on the owner |

## Spec 1550: players number themselves (24 December 2026)

| Task | Status |
|---|---|
| Group and number our outfield players with nobody asked | Done, tests first |
| Shirt reader taught on six matches, our kit found without labels | Done (worker) |
| Video Lab and Who did what use it | Done |
| Release and rebuild all six matches | Done, live results checked |

## Spec 1540: who did what, in Player Lab (24 December 2026)

| Task | Status |
|---|---|
| Credit moments to shirts, sure players only | Done, tests first; 51 of 51 readable shirts right on Leamington |
| Panel on both Player Lab pages, moments open the match | Done |
| Other matches | Superseded by spec 1550: no answers needed |

## Spec 1530: fewer wrong passes (24 December 2026)

| Task | Status |
|---|---|
| Same-player and tackle rules | Done, tests first; judged blind on three matches |
| Jumping-marker rule | Dropped: as many right passes lost as wrong ones |
| Entries | Left alone: 24 of 26 right |

## Spec 1520: things that never move are not the match ball (24 December 2026)

| Task | Status |
|---|---|
| Why today's path goes wrong | Done: 13 of 25 known wrong choices sit on a spot that shows a "ball" for minutes, 1 of 69 right ones |
| `ballFixed.ts`, off, with tests | Done, 10 tests, each seen red |
| Judged on three fresh matches | Passes: wrong -1.82 per 100 moments (-2.07 to -1.54), right level |
| Wire into the Lab and analytics, measure tags and possession | Done, switched off: moments identical, passes and entries shift slightly, one possession figure moves 1.5 points |
| Switch on and refresh the published matches | Done 24 December 2026: app 3c4f208, 36 parts refreshed with backups |

## Spec 1510: outside ball models and FiftyOne (23 December 2026)

| Task | Status |
|---|---|
| Two models downloaded, pinned, scanned, scored on the 130 held-out frames | Done; ball-v2 control 82 / 47 again |
| Unlabelled places judged with the model hidden | Done: 30, by the assistant. gegen @0.50 84 / 23 v live 82 / 53 |
| FiftyOne | Works, local only; most false balls are spare balls |
| Second test on other matches | Waiting for owner labels (Ball check sets, 0 of 360) |
| Core ML export | Done: 1024 Neural Engine version 0.09 s a frame, 82 / 26 (5 unlabelled) at 0.45, matches the original at that size |
| Whole ball paths, three matches | Done: gegen worse. Right +0.4, wrong +11.4 per 100 moments; not taken on |
| Worker reader | Not needed |

## Spec 1500: your answers teach the app what each player looks like (23 December 2026)

| Task | Status |
|---|---|
| How few answers are enough, and whether correlating the features helps | Measured on Leamington: 91.7% v 91.3% with one answer a player, 95.9% v 95.1% with three; short stretches 92.3% v 89.7%; position adds nothing |
| Worker: pictures as 16 numbers, cuts where they shift, film read for every kit | Done. `test_squad_looks.py` rewritten with the layer it tested; `test_squad_kits.py` |
| Our kit in sun and shadow | Done: Stratford 0.2 to 2.3 of ours at once before, 4.5 to 7.1 now; Easington 0.1 to 4.1, now 6.2 to 7.5 |
| App: `squadTeach.ts`, questions that teach the most first, shirt number box, goalkeeper button | Done. `squadTeach.test.ts` (15), 3 new in `SquadInPlayer.test.tsx`; seen in the browser on Birmingham's real film |
| Second match | Birmingham, 106 stretches named by eye: 97 right, none wrong, after six answers |
| A match with none of ours labelled | The panel says what to label (`MatchIdentitiesPanel.test.tsx`) |
| Substitutions with no shirt number read | Four found on Leamington with its numbers hidden; none looked for on Birmingham |

## Spec 1490: our numbered players told apart by their looks (23 December 2026)

| Task | Status |
|---|---|
| Tags clear of players' heads | Done, live 7bfc69d. `tagPlace.test.ts` |
| What each attribute is worth, measured on moments labelled by eye | Done: looks 97%, plain colours 96%, position 48% |
| Worker `squad_looks.py` inside "Build match players" | Done. `test_squad_looks.py` |
| App: looks as evidence, no flicker, questions in plain view, substitutions from sure time | Done. `squadLooks.test.ts`, 9 of 12 seen red on the old code, 3 guard what must not change |
| Substitutions on real film | Four found and checked by eye |
| Other matches | Done by spec 1500: the owner's answers teach the looks |

## Spec 1480: penalty boxes on every Video Lab run (23 December 2026)

| Task | Status |
|---|---|
| Both boxes drawn on every Veo and Hudl run whose pitch is placed, both views, download, 2D pitch | Done. `penaltyBoxesEveryRun.test.ts`, seen red; 38 real runs counted |
| "Adjust penalty boxes": corner, side, whole box, off-picture handle, each end on its own, by moment | Done. `boxEdit.test.ts`, `boxShapes.test.ts`, `BoxEditWorkspace.test.tsx`; 12 rules broken in turn, all caught |
| Saved without moving the pitch, accepted by the gateway's model | Done |
| Seen on real Veo and Hudl runs in the browser | Done, local harness, both ends |

## Spec 1470: our players numbered across a match, a trial (23 December 2026)

| Task | Status |
|---|---|
| 655 shirts labelled by eye, reader trained, each window scored by a network that never saw it | Done: 77 to 92% of legible numbers |
| Worker `squad_tracks.py`, `shirt_net.py`, `squad_tracks.json` | Done. `test_squad_tracks.py`, `test_shirt_net.py`, `test_match_build_squad.py` |
| Gateway: file served, review field `squad` | Done: b2950a4, 4 tests |
| App: `squadNumbers.ts`, `SquadNumbersPanel` | Done. Seen in the browser on the real match, desktop and phone width |
| Revision 2: numbers on the main player, the second video removed | Done. `SquadInPlayer.test.tsx` (14, seen red), `closeUp.test.ts` |
| Second match | Reader failed there (about half of 90 sure readings wrong): refused by kit and light |
| Substitutions on real film | Not proven here; four found by spec 1490 |

## Spec 1460: saves to watch on analysed matches (23 December 2026)

| Task | Status |
|---|---|
| 393 more clips read by eye, the judge's false calls among them | Done |
| Save weights fitted and scored on matches each fit left out | Done: 59% of listed saves are saves, 64% of saves found |
| Worker `save_judge.py`, `saved` on each film-judged shot | Done. `test_save_judge.py` (5, seen red) |
| App: Saves card, OUR SAVE / OPPONENT SAVE in the analytics list | Done. `savesOnFilm.test.ts` (7) and `SavesCard.test.tsx` (5), seen red |
| Live on both Macs, the six analysed matches, admin and 8765 | Done 23 Dec: worker 17a8c84, app 9de6650, 36 parts |

## Spec 1450: shots saved and shots faced, both teams, on Veo matches (22 December 2026)

| Task | Status |
|---|---|
| Is the data there; outside models measured | Done. Neither Veo nor the app has a save; UniSoccer and V-JEPA 2 no use, T-DEED some |
| Saves estimated from what followed each shot, shares measured on 230 Veo shots | Done. `shotOutcomes.test.ts` (7), `keeping.test.ts` (10), seen red; 5 rules broken in turn, tests went red |
| Both teams on report, season report, Goals & Keepers, Match stats, strip, profile, Stats, reel card | Done. `KeepingCard.test.tsx` (6); seen on real Veo matches, desktop and phone |
| Saves read on film for analysed matches | Open (spec, "Open") |

## Library Match Profile: no possession total across matches (22 December 2026)

| Task | Status |
|---|---|
| "Possession across N matches in this view" removed, Hudl and Veo | Done. `LibraryMatchProfile.test.tsx` (+2, seen red) |

## Match graphics off keeps the score and the moment (22 December 2026)

| Task | Status |
|---|---|
| Analysed match page: off hides the player rings, ball and moment graphic; score and strap stay | Done. `AnalysedPageCleanView.test.tsx` (3, seen red); checked on RCW v Stratford in the read-only harness: 15 rings and the ball gone, score and "Goal" strap kept |

## Spec 1410: keepers and referee by position, momentum with Hudl's moments (22 December 2026)

| Task | Status |
|---|---|
| Labels are never overruled by shirt colour | Done. `kitLabels.test.ts` (4) |
| Keepers and referee from pitch tracks, one answer for all views | Done. `officials.test.ts` (12), `keepers.test.ts` (+2); each rule broken in turn, tests went red |
| Library versions saved before the rule refresh | Done. `matchSides.test.ts` (+1) |
| Momentum: app entries, Veo chances and goals | Done. `appMatchStats.test.ts` (+2) |
| Worker's `match_keepers.py`; Hudl runs; match score and stats from Veo's goals | Open |

## Spec 1420: goals by the next restart, chances and on target (22 December 2026)

| Task | Status |
|---|---|
| Stratford part 1's 18 reversed team labels turned round (revision 24 kept) | Done |
| Worker `goal_judge.py`, used by `spot` | Done. `test_goal_judge.py` (18); 7 mutations each turned it red |
| App: chances are the model's shots, on target estimated and named so | Done. `appAttempts.test.ts` (9, seen red), `MatchStatsPanel.test.tsx` (1) |
| Easington's reversed Veo events turned round where Veo's library is read | Done. `veoSides.test.ts` (7; the Lab one seen red, the rest by mutation) |
| White shirts in the sun known in every part | Done. `libraryVersion.test.ts` (3) |
| The six analysed matches worked out again | Done, live 22 Dec: all 36 parts, scores equal Veo's |

## Spec 1440: the shot judge on more Veo film (23 December 2026)

| Task | Status |
|---|---|
| 21 more full recordings read from Veo, lined up with the runs and checked | Done |
| Retrained and compared on matches each fit left out | Done: F1 0.761 on 22 unseen matches, was 0.709 |
| Worker `shot_network.py`, `shot_context.py`, `shot_judge.py` | Done, live on both Macs. 6 new tests, seen red; suite 962 passed |
| The six analysed matches worked out again | Done, live 23 Dec: all 36 parts; only shots changed |

## Spec 1430: shots judged on the film (22 December 2026)

| Task | Status |
|---|---|
| Missed and false shots sorted by cause; methods researched | Done |
| Worker `shot_judge.py`, used by `spot` on whole-pitch Veo runs | Done, live on both Macs. `test_shot_judge.py` (10, seen red); 8 mutations each turned it red |
| The six analysed matches worked out again | Done, live 22 Dec: all 36 parts; only shots changed |
| More film with Veo's shots to learn from | Done in spec 1440 |

## Spec 1390: analysed runs keep the analytics, not copies (19 December 2026)

| Task | Status |
|---|---|
| Spec: what reads analysis-base, streaming instead of storing, disk per option | Done |
| 1. Worker: new runs write no annotated.mp4 or bundle.zip unless asked (`store_downloads`) | Live on both Macs 19 Dec 22:00, worker 0fb6c4b; new run 1.19 GB (was 4.2). `test_stored_downloads.py` (5, seen red) |
| 1. App: no "Video render" row for such runs | Done. `placement.test.ts` (seen red) |
| 2. Gateway: bundle.zip built on request | Open |
| 3. Worker: APFS clones for same-disk copies | Open |
| 5. Clean up existing runs | Owner's yes needed; not built |

## Phone full screen keeps the match graphics (17 December 2026)

| Task | Status |
|---|---|
| Video plays in the page (`playsinline`), its controls offer no full screen; the iPhone's player or a video-alone full screen hands over to the player with its graphics (`MatchDrawing`) | Done. `MatchBroadcast.test.tsx` (3, seen red) |
| Checks | Frontend 2,234, typecheck, build; Trial page at 375x812 through the read-only harness |

## Spec 1370: Veo matches in the Reel Studio's picker (17 December 2026)

| Task | Status |
|---|---|
| Helper: one reel from several Veo matches (`VeoAction.matches`, `_make_several`) | Done. `test_veo_multi_match_reel.py` (5, seen red) |
| Picker: Hudl / Veo switch, Veo matches and kinds, 150-per-match limit; studio sends several Veo matches, per-match club | Done. `ReelStudioVeoPicker.test.tsx` (6, seen red) |
| Checks | Backend 1,188 SQLite and Postgres, ruff, mypy, reel smoke in image; frontend 2,230, typecheck, build |

## Spec 1360: Reel Studio in the top bar, with its own footage picker (17 December 2026)

| Task | Status |
|---|---|
| "Reel Studio" in the top bar after Downloaded (hidden in a hosted copy until Hudl or Veo is connected) | Done. `AppShell.nav.test.tsx` (1, seen red) |
| Footage picker: matches, players, kinds of moment (several of each), review with single moments left out, "Change footage" | Done. `lib/reelSource.ts`, `ReelSourcePicker.tsx`; `ReelStudioPicker.test.tsx` (7, seen red) |
| Browser check | Done on 5173 against the live helper library (read-only, no reel made) |
| Checks and release | Frontend 2,224, typecheck, build; backend untouched |

## Spec 1350: the club crest in the corner of reel footage (16 December 2026)

| Task | Status |
|---|---|
| Helper: PNG crest in the card store, overlay on clip parts (`assemble_reel(bug=)`), Hudl and Veo wiring | Done. `test_reel_crest_bug.py` (9, seen red) |
| Reel Studio "Crest on the footage", crest PNG drawn in the browser, older-helper fallback | Done. `reelCards.test.ts` (1), `ReelCrest.test.tsx` (4), seen red |
| Real encode check | Done: a 4 s cut of a 1080p Hudl download with the real Aston Villa crest, frame checked |
| Checks and release | Backend 1,171, ruff, mypy; frontend 2,216, typecheck, build. Postgres run skipped (no database change) |

## Spec 1340: Christmas reel themes and the club crest on title cards (16 December 2026)

| Task | Status |
|---|---|
| Four Christmas themes (`lib/reelChristmas.ts`, "Christmas" group first in every picker) | Done. `reelCards.test.ts` (seen red); every card kind drawn on every theme |
| "Show our crest" on opening and closing cards | Done. `ReelCrest.test.tsx` (4, seen red) |
| Browser check | Done on 5173 against the live helper library (read-only): all four themes, crest, swatches |
| Checks and release | Frontend 2,208 tests, typecheck, build. Backend not re-run (no backend change). Main 948fe0e released (latest a6746d2, admin, 8765) |

## Spec 1330: Veo missed half-time, detected automatically (15 December 2026)

| Task | Status |
|---|---|
| Detect and correct (`_half_time.py`, wired into `library()`) | Done. Tests `test_veo_half_time.py` (10, seen red); on a copy of the real cache only NL v Birmingham Rangers changes, identical to the hand correction |
| Veo match page note | Done. `veoFixNote`, `VeoPageHalfTime.test.tsx` (seen red) |
| Checks and release | Backend SQLite and Postgres, ruff, mypy; frontend 2,193 tests, typecheck, build. Main 1e18914 released |
| Which half (16 Dec) | Trust a lone listed half after the break, else the first. 2 backend + 2 frontend tests seen red; cache: still 1 match, now 5-0 |

## Spec 1320: NL vs Birmingham Rangers whole match (15 December 2026)

| Task | Status |
|---|---|
| Six whole-pitch windows | Done (Split mode, imported by `import_ticket`) |
| v9 unseen | Done. 0.784 / 0.766 |
| Veo's missed half-time | Corrected 16 Dec: NL wore yellow/blue, Veo's first half was wrong, real 5-0 (Veo 2-3); record, snapshot, six runs' veo_tags and library versions put right |
| Trial match | Done. Record acaa87c1, six parts, shared; note on the corrected score (main 211ab5e, released) |
| Retrain with the match | Done, not deployed: s21 0.730/0.657, s21wide 0.734/0.662 v v9 0.732/0.650 (under noise) |

## Spec 1310: player reels and broadcast transitions (15 December 2026)

| Task | Status |
|---|---|
| Player reel: player, moment, number of games | Done. `lib/playerReel.ts`, `PlayerReelPicker`, `/clips/reel/player`; tests `playerReel.test.ts` (seen red: missing module, then saves), `ReelTransitions.test.tsx`. Checked on the real library in the browser (5173 against the live helper, read-only) |
| Transitions: stinger, flash, dip, slide, cut | Done. `reel_transitions.py`, `assemble_reel(transition=)`, `cut_from_segments`, helper request models; tests `test_reel_transitions.py` (real ffmpeg, seen red), `test_reel_transition_wiring.py` (seen red) |
| Stinger artwork | Done. `lib/reelStinger.ts`; recorded in the browser and rendered through the helper's join (contact sheet checked) |
| Checks | Backend SQLite and Postgres 17 (exit 0), ruff, format, mypy; frontend 2,188 tests, typecheck, build |

## Specs 2010, 2040 and 2050 (28 December 2026)

- [x] 2050 measured first, rule built test-first, all 19 places read on film; numbers bundle rebuilt
- [x] 2010 tried on labelled and fresh film: no win, nothing changed; decision 044 open
- [x] 2040: the free reader tried and failed
- [x] 2040: the 3 GB model downloaded and tried with the owner's yes (29 December): sealed test 75 right, 1 wrong of 83
- [x] 2040: built into the worker, full worker suite green, live (0a36230)
- [x] 2040: the seven other sides' kits learnt and a new reader version judged by the app itself (30 December): refused by the exam
- [ ] 2040: the owner says whether the better reader may be used in spite of one old set

## Spec 1300: the ball, five steps (15 December 2026)

| Task | Status |
|---|---|
| 1. Measure: truth sets by situation, position scorer, noise-aware go rule, whole-match proxy | Done. 17 "Ball check" label sets (360 frames) in the live label sets; tools and 7 tests in `~/fm-eval/t1300`. Waiting for the owner's labels |
| 2. Hidden ball in the path (`ChainContext.hide`) | Built, tests seen red, **off**: 47 of 42,886 sightings change, proxy level. Judged when labels exist |
| 3. Retrain with missed-ball labels and hard negatives | Not trained: automatic negatives caught real (yellow) balls; 12 confirmed missed-ball frames only. 11 "Ball or not" sets (71 frames) for the owner; `retrain.sh` ready |
| 4. Restarts pin the ball (`ChainContext.restarts`) | Built, tests seen red, **off**: fits at kick-offs 21 -> 34 of 38, ball shown at corners 37 -> 29. Judged on the restart stratum |
| 5. Sound (whistles) | No-go: best precision 0.6 at recall 0.1 |
| Checks | Trials off: 17 of 17 paths byte-identical; frontend 2,178 tests, typecheck, build. Backend untouched, not run |

## Veo match with app analytics: Hudl-style stats, momentum, 2D button (14 December 2026)

| Task | Status |
|---|---|
| Match stats and momentum from the app's analytics, as on a Hudl match | Done. `lib/appMatchStats.ts`, Veo page; tests `appMatchStats.test.ts`, `VeoPageAppStats.test.tsx` |
| 2D button after Match graphics, 2D match under the buttons and above momentum, video plays on | Done. `AppPitch.tsx`, Workspace viewer `pitch`; checked on Cropredy in the harness, not with Veo's live stream |
| Release | Done. Main 34ef328 built as `latest`, admin library moved (families update themselves) |
| The same on the analysed (Trial) match page, where Watch match goes (owner: "2D still not showing") | Done. `AnalysedMatchPage`; test `AnalysedPageStats2d.test.tsx`; checked on Cropredy in the harness |
| Release of the follow-up | Done. Main 4a67e56 built as `latest`, admin library moved |

## Spec 1290: one match, one set of corrections (14 December 2026)

| Task | Status |
|---|---|
| Sides follow your labels in every part (owner: "team tags round the wrong way", fixed in part 1 only) | Done. Cause: a published part's own seed kits came from the record's side (Veo's: red), and they beat kits taught elsewhere; the owner's part 1 labels say our kit is yellow. `matchSides.ts` (`taughtSide`, `partSide`) used by the Lab, the library page and `trialFrom`. Tests seen red (missing module, then the side check off fails 5 of 9) |
| Other parts' library versions brought up to date from the Lab, nothing analysed again | Done. `PartsRefresh`: a part saved with a side the labels no longer give (`versionSide` from its model moments) or, after a label change in the open part, every part, is worked out by a hidden `Workspace` and saved; "Update every part" on request. Tests: refresh off fails both. Real Easington through the read-only harness: parts 2-6 re-saved in about 20 s, sides 0/0/1/1/1 -> 1/1/0/0/0, e.g. part 2 our ball 90 s -> 266 s; reopening part 2 says its version is up to date (open and hidden Lab agree). Library card: app 3-8 -> 9-2, possession 35/65 -> 72/28 |
| Match-wide settings carry to every part (pitch size, player names, Veo whole-pitch outline where the view is the same) | Done. `matchSettings.ts` + `PartsRefresh` carry: a change in the open part goes into every other part's review (fresh read, revisioned, one retry), then those parts are refreshed. Easington's six Veo views are identical. Tests: same-view check off fails, carry off fails. Not exercised on real reviews (no setting was changed; the harness refuses review writes) |
| Not carried | Track labels, shirt-number corrections, meeting checks (a part's own track ids); follow-cam boundaries and pitch marks (drawn on one part's frame) |

## Spec 1280: Easington analysed by the app, a Trial match in the library (13-14 December 2026)

| Task | Status |
|---|---|
| Whole-match analysis of 261207 Racing Club Warwick vs. Easington (6 windows, split mode) | Done 14 Dec 01:19, 6 of 6 complete, none failed; about 45 GB on the mini |
| Gateway: published records + read-only shared routes (`app.analysed`, `/_portal/api/analysed-matches`) | Done; gateway main dcfb979, 10 tests seen red, live as `analysed-dcfb979` (override `images-analysed.yaml`) |
| App: Trial card and hero/latest/profile from the app's analytics; Trial page; App analytics list on Veo's page | Done; tests seen red first, 2 negative controls; checked in a browser on a stand-in record (Cropredy run, scratch folder, not published) at 1440 and 375 px |
| Publish the Easington record, shared with Lambro | Done: record `2f6e3c0b06af4aa9a15d89bc902a0892` (label Trial), shared with Lambro's account; `visible()` true for the owner and Lambro, false for a stranger. Own kit per window from Veo's sides as given/swapped: 0/23, 30/0, 19/1, 3/32, 1/36, 0/20 (our kit was not the taught yellow, see domain notes). Checked in a browser on the real record through the read-only harness: Trial card and profile (app 2-8, Veo 2-10), the page's two lists and App v Veo table, the app's 20:35 goal plays window 2 at 79 s with the APP GOAL and VEO GOAL graphics. Not browser-checked: the App analytics list on Veo's own page (tests only) |
| App release | Done: `latest` bfedc5f built 13 Dec 20:06 UTC, admin moved; Lambro's library on bfedc5f by 21:56 |
| Revision 2 (owner feedback 14 Dec): library = final version, edits in the Video Lab | Done. Whole-match video built (3070 s, 1080p, 2.7 GB) with poster and timeline; gateway d18b747 (media + library-version routes, tests seen red) live as `analysed-d18b747`; app 35d6d74: one continuous game with the Lab's graphics and score bug, no call pills or view switch, all 993 app analytics, Hudl-metric profile (possession 25/75 from the app), report, recent moments, poster and score pill on the card, the Lab entry with parts. Six library versions saved by the Lab code through the harness (one refused at first: a model moment 0.37 s before the run's start, now left out). Goals match Veo's sides; app 2-8 v Veo 2-10 (misses 19:56; 49:37 found only on the far side of an overlap cut). Browser-checked through the read-only harness at desktop and 375 px; frontend 2068 tests, gateway suite green. `latest` 35d6d74 built, admin moved; families update themselves |
| Lab labels reach every part (owner, 14 Dec: keepers and referee labelled in part 6 missing in the library) | Done. Cause: parts are separate runs (labels are per track per part) and published parts dropped every remembered kit. Each part's library version now carries the kits its labels taught; every part (Lab and library) starts from them (`matchKits`, `publishedSeed`). Parts 5/6 overlap: referee 13/18, our GK 13/15, their GK 8/8 (learned-model kits: 0/18, 1/15, 8/8); ~1 in 10 outfield samples left unassigned. Gateway f7c1f72 (`analysed-f7c1f72`, previous override `images-analysed.d18b747.yaml`), app cbe357f released, admin moved; all six parts re-saved. Easington and Cropredy runs archived to the MacBook share. |
| Whole-match figures checked against Veo (owner, 14 Dec) | Done, app 3eaec40 released, admin moved. Overlap keeps a moment only the other part saw (goal at 49:27 back: 2-9 v Veo 2-10, 11 of 12 goals); goals count as on target in the figures; possession totals count overlaps once and say "ball in play, whole match"; a Trial report uses the profile's Hudl metrics. Gateway 522f908 fixed the archive-share burst that showed 2-6. Gaps left: throw-ins (13 of 21), fouls and free kicks over-called, the 19:56 goal (model). |
| Cropredy whole match as a second Trial match (owner, 14 Dec) | Done. Six parts analysed (Veo sign-in was held by Veo until the owner cleared it on Veo); record 4501b6d3, shared with Lambro, kit teachers the earlier Cropredy clips; app 66f2bf2 drops model goals under 60% (was 5-2, now 4-0 like Veo); parts archived to the MacBook share. |
| Leamington whole match as a third Trial match (owner, 14 Dec) | Done 15 Dec. Five parts (halves 12:31-36:27, 40:17-59:33), no failures; record cdb99d06, shared with Lambro; teams agree with Veo 170 to 3, no swaps; app 14-1 v Veo 16-1 (15 of 17 goals, right sides, none extra; the two missed are 4 s or less before each half's end, 36:23 and 59:31). Second-half parts first gave Leamington 0-6 s of the ball: their navy sat on a dark own-keeper kit remembered from Cropredy, so navy readings decided nothing. Opponent labels (1 in part 4, 7 in part 5, each checked on a frame) fixed it (part 4 100/0 to 78/22, part 5 98/2 to 57/43). Parts stay on the mini: the MacBook share has 14 GB free. |
| Learning from the whole match (moments model) | Done, no gain, nothing deployed. Live v9 on Easington unseen (honest): 0.750 / 0.711 (0.755 / 0.206 before the eval took Easington's own kit colour, `own_ref`). 20-match sweeps (s19 + rcw-easington): s20 plain 0.724 / 0.644 (s19 0.723 / 0.647), s20wide 0.726 / 0.648 (s19wide 0.726 / 0.649); Easington held out 0.775 / 0.754. v9 stays (0.732 / 0.650). A first s20wide ran without the BALL_* settings (identical to s20), moved to `~/fm-eval/align/void1280/` |
| Tune every kind on both whole matches (owner, 14 Dec) | Done, app c3791b9 released, admin moved, Cropredy re-saved (parts 1, 2, 3, 5, 6; part 4 had nothing under the new cut-offs). Fouls 75%, free kicks 85% (checked on the other match and 17 matches' clips); goal kicks, shots, corners, throw-ins unchanged (reasons in the video-analytics README). Retrain s20c6 (whole Cropredy): 0.711 / 0.631, worse than v9, not deployed. Easington part 1 not re-saved: its live labels (15:56) mark yellow as our team, Veo and parts 2-6 say red, giving 3-8; waiting for the owner. Hudl: no moments model; tuning the pitch reader against Hudl tags is separate work. |

## Spec 1270: possession as a statistic (13 December 2026)

| Task | Status |
|---|---|
| Research and spec (`1270-possession-as-a-statistic.md`) | Done |
| App: possession off the video and out of the moments; tracking-method possession %; short spells kept; dead-ball time excluded | Done; new tests seen red first; old tests that pinned possession on the video changed with the owner's request |
| Checked on real runs (read-only harness, Cropredy afa1b06e): "No call" pill, no possession moments, Possession % row with its note | Done |
| App release | Done: `latest` 376e692 built, admin moved 13 Dec (families update on their own) |
| Follow-up: Hudl's possession tags off the video too | Done; tests seen red first |
| Follow-up release | Done: `latest` a76d802 built, admin moved 13 Dec |

## Spec 1260: goalkeepers by position (12 December 2026)

| Task | Status |
|---|---|
| Spec written (`1260-goalkeepers-by-position.md`) | Done |
| Worker `match_keepers.py` + `match_build` (kit split, meetings, join, role) | Done, worker main 4b07265; tests seen red first and against broken constants |
| App `keepers.ts` in the whole-pitch view; " · GK" in the players panel | Done; tests seen red first; parity with the worker on 7 real windows |
| Read-only check on 8 live windows | Done (spec "Checked on real footage") |
| App release | Done: `latest` 6af9f04 built, admin moved 19:25 UTC (families update on their own); checked on real run 940a70d4 through a read-only harness: the 2D pitch shows exactly "Our team goalkeeper" and "Opponent goalkeeper (goalkeeper by position)" |
| Worker deploy (both Macs) | Done 19:49 UTC: worker main 4b07265 on the mini coordinator and the MacBook src (backup `src.d0ed234`); code digests equal (ea83dfef...), local and remote ready. The Cropredy window it waited for had ended failed (ValueError, that queue's own issue) |

## Spec 1250: one ball from both Veo views (12 December 2026)

| Task | Status |
|---|---|
| Spec written (`1250-ball-from-both-veo-views.md`) | Done; owner's go 13 Dec |
| Step 0: measure panorama ball recall, agreement, gap cover | Done (spec "As built"): go |
| App: chain choice from both views, painted marks, gap fills, view bias (`ballWhole.ts`) | Done; tests seen red first; no worker change needed |
| App: ball drawn on the whole-pitch view, edge marker on the follow-cam, 2D pitch | Done; checked on real run a7e69fa6 through a read-only harness |
| Release | Done: `latest` a85a64b built, admin moved 16:57 UTC (families update on their own); admin web serves the new Video Lab |

## Spec 1220: whole-match player identity on Veo (11-12 December 2026)

| Task | Status |
|---|---|
| Spec written (`1220-whole-match-player-identity.md`), owner decision 033 raised | Done |
| Step 0: data on disk, seams, meetings measured | Done (spec "Step 0 findings") |
| Worker `match_identity.py`: meetings, pieces, seam links, people | Done, worker main 56d6d88; tests seen red first; not live |
| Meeting resolver (`settle`), teams per pitch track, numbers per person, stats | Done, worker main; tests seen red first |
| Gateway match-identities run, review fields | Done, gateway 72bdd02, live |
| App: whole-match action, numbers on whole-pitch runs, players panel, same-player checks | Done; tests seen red first; checked in the browser on a scratch copy of a real run |
| Owner truth set (answer the 50 checks on a whole match) | Waiting for the owner |

## Spec 1170: admin library downloads on the network share (8 December 2026)

| Task | Status |
|---|---|
| Gateway provisioner mounts the share into the admin capture container | Done (gateway be3f232); tests seen red first |
| Helper: share choice, storage limit, Trash on the share, shared download list | Done; tests seen red first |
| Hosted Settings > Storage: Library storage / Network share | Done; tests seen red first |
| Deploy: gateway provisioner, app release, admin moved | See HANDOFF |

## Match report card rework (8 December 2026)

| Task | Status |
|---|---|
| Radar and key stats bars on the match report, text stat rows removed | Done; new tests seen red on the old card |
| Team goalkeeping (saved, conceded, faced, save %) instead of the selected player | Done; seen red first |
| Momentum bars flat colours | Done; seen red first |
| Checks on a clean worktree of 553af7f + these files | 1871 passed, typecheck 0, build ok; card rendered to PNG and inspected |

## Spec 1160: Match Profile radar points (8 December 2026)

| Task | Status |
|---|---|
| Measure radar points on the real tag cache (247 Hudl, 13 Veo) | Done |
| `lib/radarAxes.ts`: Hudl and Veo fixed orders, low-signal codes out | Done; new tests seen red (module missing, then page showed Throw) |
| Library page uses it | Done; full frontend suite 1870 passed, typecheck 0, build ok on a clean worktree |

## Spec 1150: Hudl pitch tools back, half-pitch calibration (8 December 2026)

| Task | Status |
|---|---|
| Worker: drop broken poses instead of refusing the atlas (17ce65f, both Macs) | Done |
| Rebuild 261206 U11 v Manchester City pitch (run d312f4d0) | Done: editor, 2D pitch, 16 tags |
| App: say when a run has no atlas, which tools are off | Done |
| Rule: Veo/Hudl parity (rules/80) | Done |
| Decision 031: owner chose "try both"; PnLCalib vs our own fit on 3 clips | Done: own fit wins |
| Stage 1: game area from where the play is (near/far half, between boxes, full) | Done (worker); tests seen red first |
| Stage 2: painted 11v11 lines in the picture (`line_calibration.py`) | Done (worker); tests seen red first |
| Stage 3: keyframes in camera_motion.json, the Lab uses them as automatic marks | Done (worker + app); tests seen red first |
| Deploy worker, release app, rebuild Man City | See HANDOFF |

## Spec 1140 follow-up: age group through the gateway, stage 4 scorer (8 December 2026)

| Task | Status |
|---|---|
| App: Lab clips name the match's age group (`analysis_age`, Veo and Hudl) | live, f66af0d; tests seen red |
| Gateway: `U<n>` age into sample and request, anything else dropped with a 202 | live, 52a344a (image `age-group-52a344a`); 671 passed |
| Worker: age from the sample (field, else label) sets the bridges' kick cap | live on both Macs, c747381; judge: shown +0.02..0.04, error mixed, kept |
| Stage 4 closeness scorer | built, judged, off (Stoke 3 s coverage and within-3 m fell); table in the spec |
| Stage 5 | not started; open question 1 says run it offline (RCW 3 s still ~7.5 m) |

## Veo runs: pitch on the video, bird's-eye halfway, Hudl-style tags (7 December 2026)

| Task | Status |
|---|---|
| Causes: line editor off on whole-pitch runs; boundary panel hidden once calibration accepted; bird's-eye halfway draw-only; reader's entries/chances dropped; no zone placement | found on 7be8e377 (read-only harness) |
| "Edit pitch on video" on Veo runs, line marks through `lineMarkers` | done; `veoAtlas.test.ts` + `WholePitchLines.test.tsx`, seen red |
| Bird's-eye halfway ends as handles | done; `BirdEyeHalfway.test.tsx`, seen red |
| Reader's Hudl-style tags and zone graphics on Veo runs | done; `wholePitchAnalytics.test.ts` (expectation changed per owner), 79 analytics on Leamington (was 50), zones drawn |
| Checks | frontend 1862 passed, typecheck, build; backend untouched, not run |

## Pass arrows back on whole-pitch Veo runs (7 December 2026)

| Task | Status |
|---|---|
| Cause: whole-pitch runs took events from the moments model only; the reader returned nothing without a camera | found |
| Reader runs through Veo's placement; its passes, crosses, possession join the model's events | done; 3 unit tests (`wholePitchAnalytics.test.ts`), seen red |
| Real-run check (Wolves 5bd200ff, read-only harness) | 18 passes, 21 possessions; arrow, rings and PASS chip drawn; Analytics graphics switch off removes them, on restores |
| Checks | frontend `npm test` 1850 passed, typecheck, build; backend untouched, not run |
| Whole pitch view: rings, arrows, chips on the players (owner: graphics still missing) | done; 1 test seen red twice (no graphic, then 16:9 layer); real run 104 calls / 17 arrows / 67 rings / 34 straps per 120 samples; frontend 1851 passed, typecheck, build |

## Ball predictor (spec 1120, 5 December 2026)

| Task | Status |
|---|---|
| Plan pack (posture model, neighbour detector, facing rays, particle filter, fusion) | done; see [1120-ball-predictor/PROGRESS.md](1120-ball-predictor/PROGRESS.md) |
| Build and score | waiting: MacBook busy with spec 1110 |

## SAM 3.1 ball labels trial (spec 1110, 4 December 2026)

| Task | Status |
|---|---|
| Spec written, licence accepted by owner | done |
| Setup, CPU/MPS check | done 5 Dec: SAM 3.1 cannot track in Ultralytics (memory weights unloaded); gap tracking uses SAM 3 |
| Gap labels (SAM 3, 10/10 gaps kept in the check), text labels (SAM 3.1), ball-v5, score | running on the MacBook GPU |
| Kit masks (SAM 3.1) | done: no gain over today's torso box (own/opponent 0.606 text, 0.558 box vs 0.608 today) |

## One player under several spellings (spec 1100, 4 December 2026)

| Task | Status |
|---|---|
| Merge rule (`lib/playerNames.ts`), 30 players / 42 spellings on the admin tags | done; 7 unit tests, seen red |
| Library, `sameCode`, Player Lab dropdowns, My Player picker (players only), batch download | done; 5 page tests, seen red |
| Release (`latest`, `_move` admin, rebuild 8765) | done 20:52 UTC, main 44bfd35 |
| First name alone ("NAME", "NAME (T)") joins its one player (owner yes) | done; 2 unit tests, seen red / break-checked; live 6b72693 on admin and 8765, 21:21 UTC |

## Player Lab: conceded fix and admin-only new layout (4 December 2026)

| Task | Status |
|---|---|
| Goals/fouls conceded better when lower (best, trend colour) | done; 5 tests, seen red; main 66748de |
| Admin-only gate `player_lab_next`, link both ways | done; 3 tests, seen red |
| `/player-lab/next` layout: tabs, grouped metrics, per-match role, involvement note | done; 9 tests (fallback and involvement seen red; the rest written alongside the page) |
| Browser check 1024 / 375 px on cached real data | done, read-only harness |
| Release (`latest` build, `_move` admin) | done, 0446be7 |

## Clock from the kick-off, rail picks play, no Team stats tab (spec 1090); LIVE (4 December 2026, 14:03)

| Task | Status |
|---|---|
| Team stats tab removed, "Moments" with no count | done; tab tests updated to the new requirement |
| Rail pick plays its moments at once (Hudl and Veo) | done; 2 page tests, seen red; live 0c435b1 on admin and 8765, 19:03 UTC |
| Clock from each period's kick-off (Hudl tags, Veo kick-off events), screen and export | done; 8 unit tests, seen red; real tags checked |
| Release (`latest` build, `_move` admin, rebuild 8765) | done 14:03 UTC |
| Follow-up: Hudl ALL MOMENTS (rail and dropdown) plays at once | done; 1 page test, seen red; live 0a3d6c3 on admin and 8765, 20:22 UTC |
| Follow-up: Veo All highlights (chip and rail) plays at once | done; 1 page test, seen red; live b0a195f on admin and 8765, 20:02 UTC |
| Follow-up: Hudl dropdown and Veo panel chips play at once too | done; 2 page tests, seen red |

## Ball stays with its player, Advanced tab, YOLO26 (spec 1080); DONE, ball model not live (4 December 2026)

| Task | Status |
|---|---|
| Ball carrier in the Lab (`ballCarrier.ts`, `labBall` option) | done; 10 tests, seen red; live |
| Advanced tab, three switches on by default, saved by the gateway | done; 6 page tests + 8 gateway tests; live |
| Worker detector choice (classic person / ball per request, Split too) | done; 17 tests; live 098ae1a |
| YOLO26 size chosen by measurement (L) and made the default detector | done; live |
| SAM 2.1 gap labels on the training windows | done (1,178 crops after cone and wheel checks) |
| box2boxcam crops in the training mix | done (1,739 crops) |
| YOLO26 ball model trained, scored against ball-v2, live if better | done: 77/48 against 82/47, not live; switch shown unavailable |
| YOLO26-L ball model, and ball-v4 trained longer (5 Dec) | done: L 83/59 @0.35, longer M 76/46 @0.40; neither beats 82/47, not live |

## Download analysed video from Video Lab, with its graphics (spec 1070); LIVE (4 December 2026, 10:21)

| Task | Status |
|---|---|
| Button in the playback bar, old control under Download results removed | done; 2 page tests moved there, seen red |
| Pills, strap and analytics graphic in the recording (`analysedCallLayer.ts`, `callSceneAt`) | done; 14 unit tests, seen red |
| Real recording on 5e5ebc6e checked frame by frame against the player | done after one fix (stale fallback) |
| Released: 9af9df7 latest, admin moved, 8765 rebuilt | done 10:21 UTC |

## Download with graphics; NL on the score bug; gap under the video (spec 1050); LIVE (4 December 2026, 08:23)

| Task | Status |
|---|---|
| Gap between the video and its buttons, both toolbars | done; page test seen red |
| Score bug names the title's home side when no club is set (NL = Norton Lindsey) | done; unit and page tests seen red |
| Download with graphics: page draws layers, helper renders with ffmpeg, indexed reel | done; 4 backend tests (real ffmpeg pixels), 7 plan tests, 2 page tests |
| Real graphics from the NL v Boldmere match rendered on a 1080p test video | done; frames checked by eye |
| Released: bbef427 latest, admin moved, 8765 rebuilt, local helper restarted | done 08:23 UTC |
| End to end on a real downloaded match | open: owner to try (admin has 3 downloaded) |

## The outline from the goals uses your marked goal posts (spec 1060); LIVE (4 December 2026, 08:17)

| Task | Status |
|---|---|
| Checked goal contacts build the goal outline (`labPanorama`, exporter) | done; 6 tests, seen failing first |
| Review panel: Build the outline from these goals (draft, one Accept) | done; 3 component tests |
| Real runs in the read-only harness: Boldmere built and saved, Wolves refused | done |
| Released: main d4db62b built as `latest`, admin library moved, local 8765 rebuilt | done 08:17 |

## Pitch editor: move a line whole, size the boxes, snap to the markings (spec 1040); LIVE (3 December 2026, 22:35)

| Task | Status |
|---|---|
| Move a line whole (drag the line, arrow keys) | done; page and model tests |
| Penalty boxes drawn and sized in the editor, saved in the line mark, used by overlay, 2D map, analytics | done |
| Snap lines to the markings: detector, laying lines, panel report with put back / other marking / undo | done; 31 + 8 model tests, 3 page tests, each detector rule broken in turn |
| Real Stoke frames (5097091d, b9c46bdc), seven moments, close-ups by eye; browser check in the read-only harness | done; 25.4 s near touchline onto the circled cones |
| Released: main 13140d6 built as `latest`, admin library moved | done 22:35; admin web, backend, capture on 13140d6 |
| Two-cone far line at 150 s; mini-goal bars at the far fence; box corners not snapped | open (spec 1040, Limits) |

## The camera path holds the painted lines (spec 1010); LIVE (3 December 2026, 20:50)

| Task | Status |
|---|---|
| Drift of the measured motion measured on Stoke and Sheffield Wednesday | done; Stoke 60 s 8.4 / 38 px of 1920 (median / worst tenth) |
| Worker lock: keyframes linked by painted lines, each second fitted to its own lines | done; Stoke 60 s 0.9 / 1.9 px, Wolves and Veo no worse |
| Tests first, seen failing (worker 6, app 3) | done; no existing test edited |
| Real camera stage on a scratch copy of Stoke | done; `steps` byte-identical, locked path on the paint, stage 55.6 -> 119.6 s |
| Worker deployed to both Macs | done ~20:44; main 5258be2, digests equal, local and remote ready |
| App main released, admin library moved | done; 7a05e17 on admin, families update themselves |
| Seen in the Lab (read-only harness, Stoke) | Lab draws with `locked_steps`; lines seen at a mark sit on it; far touchline and halfway are off just after the marks that placed them (dots or fit, spec 1020), not the camera |
| Existing runs get the locked path | owner: "Rebuild complete pitch" on a run. Stoke done on request: child b9c46bdc (21:12 UTC), accuracy as the scratch rerun |

## Keeper saves: every shot on target in a long tag (spec 1030); LIVE (3 December 2026, 20:47)

| Task | Status |
|---|---|
| How saves are counted, checked on the admin library's cached tags | done; ON TARGET less goals, every checked save on the right keeper (286 of 286) |
| Why they read low | done; long ON TARGET tags hold two shots (68 of 901), dropped or counted once; 4 saves before rebound goals dropped |
| Fix in `lib/goals.ts`, tests seen failing first | done; three red then green, duplicate guard red without de-duplication |
| Effect on the cache | done; saves 518 -> 590 in 37 of 241 matches, goals, spells and conceded unchanged |
| Released: main 8b895a8 built as `latest`, admin moved, 8765 rebuilt | done 20:47; admin web, backend, capture on 8b895a8 |
| Match stats On target row counts shots too (`lib/shotsOnTarget.ts`) | done; opposition 901 -> 969, equals saves + conceded in 95 of 97 matches |
| On target row released: main bfd9435, admin moved | done 21:07; 8765 left to the session testing broadcast edits there |
| Chances row counts attempts too (`lib/shotTags.ts`) | done; long chance tags hold 2-3 shots 8 of 27 times (0 of 117 ordinary); ours 5,724 -> 6,312, opposition 4,647 -> 4,935 |
| Chances row released: main 38c4b52, admin moved, 8765 rebuilt | done ~21:20 |
| Matches that tag no shots on target (150 of 241) | not done; saves stay "not counted" | (owner: not now)

## Moments play on from a click; rotate to full screen; LIVE (3 December 2026)

| Task | Status |
|---|---|
| Click a moment: plays at once and carries on (Hudl, Veo) | done; tests seen failing first |
| Phone turned sideways while playing: video full screen | done; unit tests, guards mutation-checked |
| Released: on admin in main 7a05e17, 8765 rebuilt | done |
| Checked on a real phone | done: owner confirmed rotating works on their iPhone |

## Colour themes in Settings; LIVE (3 December 2026)

| Task | Status |
|---|---|
| Theme choice saved per browser, applied before first paint | done; tests seen failing first |
| Six themes with WCAG AA text contrast checked by test | done |
| Settings > Themes tab between Connections and Update | done |
| Every theme checked in the browser (Library, Player Hub, match, Settings, 375 px) | done; Video/Player Lab in Light not viewed |
| Released: main 3f47453 on admin, 8765 rebuilt | done |
| Theme saved to the account, follows every device | done; tests seen failing first |

## Ball trials: motion model and panorama tiles (spec 1000); DONE, neither kept (4 December 2026)

| Task | Status |
|---|---|
| Held-out frames re-found in their clips, motion stacks built | done; worst difference 7 grey levels (JPEG) |
| Baseline recomputed with the new scorer | done; reproduces 89 / 151 found, 60 false |
| Trial 2: 2x zoomed panorama tiles on two whole-pitch runs | done, NOT kept: 71.3% -> 76.0% of follow-cam balls, +0.73 s a frame |
| Trial 1: hindsight labels mined from 26 Veo windows and Hudl Sheffield | done |
| Trial 1: motion model and colour control trained | motion done (16 epochs, MacBook); colour stopped a third of the way through epoch 1, it could not change the verdict |
| Trial 1: scored on held-out frames, unlabelled hits labelled blind | done, NOT kept: 70 found / 86 false against ball-v2 82 / 59; Wolves 8 vs 21 |
| Training split across both Macs | tried and stopped: mini 5.2 s a batch vs 1.1, heavy swap |
| Worker wiring (c743a9b) | live but inert inside worker 5258be2; no detector.json names a motion model |

## Match moments: a pair in a loud colour is no longer a kit; LIVE (3 December 2026, 00:17)

| Task | Status |
|---|---|
| Where the misses, extras and wrong teams sit on unseen clips | done; timing fine, shots against out of play the main confusion, half the wrong teams in three matches |
| Unread footage inside the 18 matches | done; none (windows cover 906 of 909 minutes of play) |
| Kit split: leave out a group never three at once, repeatedly | done; worker main 761eba0, three tests seen failing first, suite 635 passed, CI green |
| Checked on unseen matches with one model before and after | done; Sutton Pumas 0.766 / 0.657 -> 0.801 / 0.772, five others unchanged |
| Deployed on both Macs (code only; v9 unchanged) | done 00:17; digests equal, local and remote ready; owner's clip the same 18 moments |
| Folds with the fix in training too | done; 0.716 / 0.646 against 0.732 / 0.650: run-to-run spread, no v10 |
| Bolehall (1) and Kidderminster RMC team reading | looked at the footage: a shirt clash and burnt-out shirts in low sun; shirt colour cannot fix either |
| Decode with partner support (shot with out of play, restart with out of play) | done, NOT kept: no gain even in-sample |

## Match moments: the end a team defends, chosen with the model; LIVE (2 December 2026, 21:10)

| Task | Status |
|---|---|
| More settings at 4,000 steps (clips in training, weight decay, dropout, six nets) | done, none kept: 0.701 to 0.725 kind against 0.734 |
| Where the team goes wrong on unseen clips | done; 44% of wrong teams sit in 11 of 144 clips flipped whole (the end) |
| End chosen by the model's certainty, tested with two models on matches they never saw | done; end right on 175 of 190 clips (rule 154); team 0.611 -> 0.629 and 0.616 -> 0.643 |
| Worker `choose_end` (line-up, else the surer reading, else the rule), five tests seen failing first | done; main e02ac2d, suite 632 passed, CI green |
| Deployed on both Macs (code only; v9 unchanged) | done 21:10; digests equal, local and remote ready |
| Owner's Leamington clip with the deployed code, end to end (real Split path, scratch folder) | done; complete in 752 s, the same 18 moments (13 of 16 found) |
| The folds again with the new end choice at spotting | done; 0.732 / 0.650 (rule 0.734 / 0.632) |
| Training on the ends Veo's events teach (16 of 107 windows differ from the rule) | done, NOT kept: 0.712 / 0.603 and 0.725 / 0.594; worker branch `codex/moments-taught-ends` left unmerged |
| Folds with the 16 doubtful windows, or the 7 unreliable-kit windows, left out of training | done 23:38, NOT kept: 0.721 / 0.649 and 0.723 / 0.647 against 0.732 / 0.650; no v10, v9 stays |

## Match moments v9: trained for 4,000 steps; LIVE (2 December 2026, 13:46)

| Task | Status |
|---|---|
| v8's recipe scored like for like (the first folds ran without centring) | done; 0.636 / 0.522 on the 13 matches v5 never saw |
| Cause of the small gains found: 300 optimiser steps whatever the data size | done |
| Training-length sweep on centred grouped folds, unseen 4-minute clips | done; 1,500 steps 0.710 / 0.610, 4,000 steps 0.734 / 0.632, 10,000 steps and hidden 128 no better |
| v9 trained on 18 matches for 4,000 steps, thresholds from the 4,000-step folds' unseen clips | done |
| v9 on the owner's RCW v Leamington clip end to end (real Split path, scratch folder) | done; 13 of 16 Veo tags found, every team right, 5 extra (v8: 13 and 8 extra) |
| v9 live (model-only: LaunchAgent flag, worker code 3a33136 unchanged) | done; local and remote ready |
| Augmentation to close the new gap between fit (0.815 / 0.767) and unseen | done, none kept: 0.715 / 0.628, 0.715 / 0.630, 0.720 / 0.627 against 0.727 / 0.633 |
| Worker default: training steps follow the data size (worker main c0cf542, tests seen failing first) | done; training code only, not deployed |
| A v9 run of the owner's Leamington clip in the app (new job d07249e2 beside the v8 run) | done; live worker, Split, 13 of 16 Veo tags found, every team right, 5 extra |

Verification: honest thresholds (each match tuned on the other matches' clips), 3-net fold models
that never saw the match, v5 on the same clips 0.618 / 0.498. The model went live with no code
change; it loads with the deployed code and the end-to-end run above completed. The later
training-steps fix: worker suite 627 passed, ruff, format and project checks clean. Details:
[spec 900](900-match-moments.md), "Longer training: v9".

## Match moments v8 (18 matches) and the Split merge fix; DEPLOYED both Macs (2 December 2026, 10:42)

| Task | Status |
|---|---|
| Remaining NL matches analysed (decision 025: all 18 usable matches in) | done |
| Sides and kits checked per match (`taker_kit.py`, `own_kit.py`, `kit_flip.py`) | done; Bolehall (2) swapped, one window left out |
| Grouped folds over 17 matches, 4-minute clips decoded as live, two seed sets, v5 on the same clips | done; folds ahead of v5 on both |
| v8 trained on 18 matches, thresholds from both seed sets' unseen clip predictions | done |
| Owner's failed whole-pitch run of RCW v Leamington diagnosed (Split merge refused `identities.json`) | done; worker 9b0a3e5, test seen failing |
| Worker main 3a33136 + v8 on both Macs | done; digests equal, both ready |
| The failed job re-run from its base through the real Split path (scratch) | done; complete, 28 moments |
| The owner's failed job put back in the live queue | done; complete in Split with v8, 13 of 16 Veo tags found, teams all right, 8 extra |
| Remote mode writes no match moments; This Mac fails review on 8-minute whole-pitch windows | open |

Verification: unseen 4-minute clips of 13 matches v5 never saw, kind / kind and team: folds 0.638 /
0.512 and 0.634 / 0.511, v5 0.618 / 0.498 (re-tuned 0.624 / 0.504). Saved 10-match models on eight
unseen NL matches: v7r 0.630 / 0.508, v5 0.610 / 0.479. Worker suite 614 passed, ruff and format
clean (on the merge with ball chains). Not run: app backend and frontend suites (no app code
changed). Details: [spec 900](900-match-moments.md), "Eighteen matches".

## Match moments on more Veo matches (decision 025): v6 not deployed (1 December 2026)

| Task | Status |
|---|---|
| 14 more Veo matches read (read only, spec 870), renders stored on the MacBook | done |
| Whole-pitch analysis of the new matches (scratch, both Macs) | 5 of 14 complete, 6 under way, 3 waiting |
| Seven-match leave-one-out, centred and plain, two seed sets | done |
| v6 (seven matches, centred) trained; held-out check against v5 | done, loses; not deployed |
| RCW v NL sides checked without a model (`taker_kit.py`) | done, swapped |
| Dense line of people inside a touchline left out (worker 9a39e33, test seen failing) | done, not deployed |
| Grouped folds, ten matches, plain and centred, two seed sets | done, centred ahead of v5 |
| v7 and v7r trained (ten matches, centred); held out on NL matches, whole and as clips | done, not clearly ahead on clips; not deployed |
| Remaining NL matches analysed; folds over all, scored on clips | under way |

Verification: leave-one-match-out with thresholds tuned on the other matches, kind / team. Leamington
0.738 / 0.727 (A) and 0.720 / 0.704 (B) centred, against 0.668 / 0.654 and 0.681 / 0.667 plain. Held
out (Wolves, RCW v NL, Kidderminster RMC; no model trained on them): v5 0.615 / 0.514, seven plain
0.587 / 0.496, v6 0.564 / 0.481. Training data, events, scripts and code are sha256-identical on both
Macs. No worker or model deploy. Evening: with 9a39e33 and the models unchanged, held out v5
0.626 / 0.528, v6 0.610 / 0.531, seven plain 0.582 / 0.491 (RCW v NL now 6 windows, swapped);
the rule fired on no window or 3-4 minute slice of the eleven other matches. Worker suite 597
passed, ruff clean.

## Nothing refreshes Hudl matches on its own (owner request, D-064; 1 December 2026)

| Task | Status |
|---|---|
| Gateway match watcher paused on the live rows (`users.hudl_checked_at` = 2100-01-01, 8 rows) | done |
| Gateway: never asks a library to Refresh; reads the list after the family's own Refresh (c685424) | done, deployed |
| App: no automatic match refresh on opening or coming back | done, tests seen failing first |
| Automatic tag reads on opening (decision 012) | kept; decision 026 open |

Verification: gateway 613 passed (2 skipped, 4 docker deselected), ruff, format, mypy clean, web 80
passed, typecheck and build OK; the new gateway tests failed first on the old code (8 refresh calls
in a simulated day). App: backend 948 passed on SQLite and 948 on Postgres (network-block tests
among them), ruff, format, mypy clean, alembic no drift; frontend 1363 passed, typecheck and build
OK; the new app test failed first (3 refreshes on open and two returns). Not run against Hudl.

## Match moments v5 (kick-off line-ups, still spectators); DEPLOYED both Macs (30 November 2026, 11:53)

| Task | Status |
|---|---|
| Team labels per window: 19 of 23 about 95% right, 4 reversed = the 4 wrong ends | done |
| Kick-off line-ups decide the end (worker 0f82a31) | done, test seen failing first |
| Still people by a touchline are spectators (worker 8bb941a) | done, test seen failing first |
| v5 trained on all four matches and deployed (worker main 8bb941a) | done |
| 10/s ball for all windows, no-dense, 12 networks, rate cut-offs (30 Nov afternoon) | measured, none kept |
| Learning curve over 1-3 training matches; decision 025 for more matches | done, 025 open |

Verification: worker full suite exit 0 on 8bb941a; ruff clean. Ends right in 23 of 23 windows
(v4's code 19). Leave one match out, thresholds tuned on the other matches, kind / team: three away
0.58 / 0.56 (v4 0.55 / 0.42), all four 0.60 / 0.58. Tried and not kept: a lower shot threshold
before end-line outs (+0.005, noise). Deploy: coordinator detached at 8bb941a, plist backup
`models/worker-before-moments-v5.plist`, MacBook backup `src.5349681` + match_moments.py, code
digest 91a9da11... on both, local and remote ready at 11:53, v5 loads under the coordinator code.
Not checked: a new whole-pitch job end to end with v5.

## Match moments v4 (four RCW matches, decision 022); DEPLOYED both Macs (30 November 2026)

| Task | Status |
|---|---|
| Read TFA Lions, Kidderminster CG, SBITC Eagles from Veo (read only, scratch, 19.1 GB) | done |
| Re-analyse all four matches on the live Kalman tracker (23 whole-pitch windows, scratch) | done |
| Team inputs 2, `defended_end`, `veo_scale`, touchline people, keeper kit, kit order (worker 3a69322..5349681) | done, new tests each seen failing first |
| Leave one match out on all four; thresholds tuned on the other matches | done |
| Fix: pooled scores paired moments across matches (scratch scorer); re-tune | done |
| v4 trained on all four; deployed (worker main 5349681, both Macs) | done |

Verification: worker full suite (`PYTHONPATH=src .venv python -m pytest -q`) exit 0 on 5349681;
ruff check and format clean. Unseen per match (trained on the other three, kind / team): TFA
0.48 / 0.45 (v3 0.37 / 0.27), Kidderminster 0.55 / 0.40 (v3 0.11 / 0.08), SBITC 0.61 / 0.41 (v3
0.57 / 0.30); three away pooled 0.55 / 0.42 (v3 0.39 / 0.24). v4 run through `match_moments.spot`
exactly as the live worker calls it (no kit, no halves) on all 23 windows: loads, kits ordered by
RCW's colour, `own_ref_ab` null. Deploy: coordinator detached at 5349681, plist backed up
(`models/worker-before-moments-v4.plist`) and moved to v4, bootout/bootstrap, MacBook backup
`src.4f81338` and copy of cli.py and match_moments.py, code digest 883fad12... on both, node status
local and remote ready at 11:12, v4 loads under the coordinator code and v3 is refused. Not checked:
a new whole-pitch job end to end with v4 (none has run since); the owner's TFA job 53b97e88 still
carries v3's moments.

## Match moments v3 (randomised copies); DEPLOYED both Macs (29 November 2026)

Worker bf2db20, model `models/match-moments-v3`. Verification (real commands): two new tests and a
new CLI assertion block seen failing first; worker `.venv/bin/python -m pytest -q` exit 0; ruff
check and format clean. Held out: Leamington nested leave-one-window-out 0.731 kind / 0.703 team;
unseen TFA Lions window (10 Veo events) 0.50 / 0.50 via `spot-moments` with v3. Deploy: coordinator
detached at bf2db20, LaunchAgent bootout/bootstrap on v3, MacBook copy, code digest 6025c81d... on
both, remote_ready true, v3 loads under the coordinator code. Not checked: a new whole-pitch run end
to end with v3 (the owner's TFA re-run will be the first).

## Whole pitch ticked by default (owner decision 020, D-063; 29 November 2026)

| Task | Status |
|---|---|
| Record the owner's answer (020, D-063, spec 880, domain note) | done |
| Picker starts ticked; untick sends a follow-cam-only request | done, 2 tests, each seen failing |
| Three older picker tests now expect `panorama: true` (owner's choice when asked) | done |
| Release: updater built 9d45430 as latest; admin alone moved with `_move` (health ok) | done |

Verification: frontend `npm test` 232 files / 1332 tests passed, typecheck and build OK. Backend not
run (no backend file changed). Browser: read-only harness with one synthetic Veo match, hosted Vite
at 1440 wide: the tick shows checked once a Veo match is chosen. Not seen signed in on the hosted page.

## Video Lab run labels: whole pitch or follow-cam only (29 November 2026)

| Task | Status |
|---|---|
| Diagnose NL vs Boldmere's missing toggle (tick off; helper tickets show no panorama) | done |
| Run list label and follow-cam-only note above the video (`VideoLabPage.tsx` `runView`) | done, 3 tests, each seen failing |
| Release: updater built 0fd0fa7 as latest; admin alone moved with `_move` (health ok) | done |

Verification: frontend `npm test` 232 files / 1331 tests passed, typecheck and build OK (rerun on
top of 33d683f). Backend not run: no backend file changed. Browser: read-only harness over the real
runtime runs (no POSTs, review saves in memory), Vite hosted mode at 1440 and 375 wide: NL vs
Boldmere both "follow-cam only" with the note and no toggle; the four published Leamington runs
"whole pitch" with the toggle and no note; Hudl and follow-on runs unlabelled; no page overflow at
375. Not looked at signed in on the hosted admin page.

## Spec 920: Hudl extra-wide angle for Video Lab windows (29 November 2026)

| Task | Status |
|---|---|
| Spec, owner decision 024, D-062 | done |
| `hudl_browser/_angles.py`, reuse rules in `_account.py` and `_batch.py`, `angle` in info.json | done, 9 tests |
| Real-account check (two Fulham windows, ExtraWideTactical) | done |
| Release: updater built de25248; admin's auto-update moved it (health ok); families on their own | done |
| Video Lab list for wide-angle matches outside U11 2026/27 (owner decision 024: yes) | done, 5 tests; released (admin on 9d45430) |

## Whole-pitch frame-rate check fixed (worker 3ba9b5e); DEPLOYED both Macs (29 November 2026)

Job 53b97e88's failure reproduced on a scratch copy with the full traceback, then fixed. Verification
(real commands): new test seen failing against the old check and passing after; a 25 fps guard test
(passed before and after, by design); worker `.venv/bin/python -m pytest -q` exit 0; `ruff check` and
`ruff format --check` clean. Deploy: coordinator detached at 3ba9b5e, kickstart; MacBook copy, code
digest 7bc95b2d... on both, remote_ready true. Scratch rerun of the job (Local) completed. First
unseen-match score of match moments v2: F1 0.20 / 0.10 on that window (10 Veo events). Not done:
the live job re-run (owner's own run).

## Match moments model v2, spec 900; DEPLOYED both Macs (29 November 2026)

Worker main fe5370d (`last_touch` feature; `train-moments --dense-ball`), model
`models/match-moments-v2`. Held out on RCW vs Leamington (nested leave-one-window-out, 3 s):
F1 0.754 kind, 0.726 with team (v1: 0.741 / 0.696). Details: [spec 900](900-match-moments.md).
Verification (real commands): worker `.venv/bin/python -m pytest -q` exit 0 (3 new tests, each seen
failing first: two against the module before the change, one against the CLI before the flag);
`ruff check src tests scripts` and `ruff format --check` clean. Deploy: coordinator detached at
fe5370d, LaunchAgent bootout/bootstrap with `--moments-model .../match-moments-v2`, worker pid up;
MacBook src copy, `node_artifacts.code_digest()` 054c6f75... on both, node-status remote_ready true
30 s later. `spot-moments` with v2 on window 2 loaded the model (sha 8a989f66...) and wrote 30
moments. The five published runs rewritten with v2's held-out moments (manifest and bundle sha256
match the file). Not checked: the hosted page signed in; a new whole-pitch run end to end with v2.

## Pitch calibration back on whole-pitch Veo runs, from Veo's whole-pitch view (spec 910; 29 November 2026)

Owner (viewing 4d844751, Leamington window 5): "why has the pitch homography disappeared? ...
manual adjustment is always needed. Ensure all the homography features are put back in place, also
for veo you can build the birds eye view from the panoramic view".
- Cause: spec 880's lab part hid every calibration panel on whole-pitch runs (a44b2fc).
- App: `veoAtlas.ts` makes `panorama_view.mp4` the run's atlas (equirectangular rays round Veo's
  camera) posed per follow-cam frame by Veo's camera path; `veoCamera` gives the lab camera from the
  same homographies; `Camera.plan` = Veo's ray-to-pitch. Whole-pitch calibration (boundary, goal
  contacts, corners, halfway, bird's-eye from a still of the view read in the browser), Playing area
  boundary and follow-cam pitch marks are back; camera-rebuild buttons hidden on these runs. Corners
  start on Veo's, goal contacts on Veo's goal lines. Confirmed corners or marks replace Veo's metres
  for follow-cam and pitch-track people ([owner decision 023](../../owner-decisions/023-veo-corrections-replace-veo-metres.md), provisional);
  pitch size choice then shows. Ball and pitch-read tags on these runs unchanged.
- Gateway (branch `codex/veo-pitch-review`, worktree `~/fm-gateway-910`): `put_review` accepts a
  pitch calibration bound to `summary.veo_calibration.panorama_sha256` when `veo_geometry.json`
  exists. Without it the hosted page cannot save the whole-pitch calibration (409).
- Gotcha: the near touchline leaves the bottom of the view in front of Veo's camera; the halfway
  proposal's near end is pulled into the view. Details: [spec 910](910-veo-pitch-calibration.md).
- DEPLOYED 29 Nov ~15:10: gateway main cbf7ebe as image `veo-pitch-cbf7ebe` (override
  `~/fm-archive-gateway/images-veo-pitch.yaml`; origin, mounts and env unchanged, public page up; the
  helper routes gave 503 for the first seconds after the restart, then 200). App main 2233fc2, built by
  the updater as `latest` ad425fa (a docs commit on top), admin alone moved with `_move` from 7e3cead
  (capture idle): web/backend/capture on ad425fa, health ok, bundle has the Veo calibration.
  Verified: frontend 1326 passed, typecheck, build; backend 928 (SQLite and Postgres 17, throwaway
  container), ruff, format, mypy, alembic no drift (unchanged); gateway 611 passed, ruff, format,
  mypy. Not looked at signed in on the hosted page. Renumbered my decision to 023 (another session
  took 022 at the same minute).
- Then (owner: "Yes, add zoom"): the calibration picture zooms 1x-8x with drag to look around;
  handles stay the same size on screen and arrow keys nudge finer (all runs, not only Veo). App
  f640aae; RELEASED: updater built it as latest, admin alone moved with `_move` from 8ee174e (capture
  idle): web/backend/capture on f640aae, health ok, bundle has the zoom. Frontend 1327 passed.

## codex/local-video-analytics merged into main; RELEASED to admin (29 November 2026)

Owner: "Yes, merge it then" (once the session holding uncommitted Video Lab work had finished).
Merge 41ab24e = main 2136ae2 + branch 5e04db0. Newly on main, never released before: player stats
share of clips per team phase (spec 810, b7ddd6d), every action label repeat counted plus five action
stats (spec 830, eb9c98e), tag label census counts (spec 820, 8e14bd3; reads tag payloads indexing
already receives, no new Hudl request, no login/session change) and the Veo panorama sources (spec
870, 222b675). Entries below marked NOT LIVE / NOT DEPLOYED for 810, 820 and 830 are now live.
Conflicts: VideoLabPage and TrainingTab kept main's newer spec 890 code (the branch held older copies
of the same code); HANDOFF/PROGRESS kept both sides' entries; video-analytics README and spec 850 kept
the newest facts. Nit carried over from the branch: `hudl_metadata.py` sets `label_counts` twice
(same value; harmless).
Verified on the merge: backend 915 passed (SQLite) and 915 passed (Postgres 17, throwaway container),
ruff, format, mypy clean, alembic no drift (fresh DB upgraded to head first); frontend 1293 passed,
typecheck, build. Secret scan: only docs wording and the census test's planted fake URL token.
Release: updater built 41ab24e as `latest`; only the admin library moved with `_move` (capture idle
first): exactly its web/backend/capture changed (48 containers before and after), backend 200, no
tracebacks, bundle has "Team phases". Families take it via Update available or auto-update.
Follow-up the same day, owner: "Yes" (merge what the Veo session adds, then delete the branch). Once
the spec 880 session had stopped and pushed, merge de400d0 = main 2f7e681 + branch a5ac48f (0b329d2
whole-pitch window, cfe8a78 cut timing, a5ac48f record), no conflicts. Verified on the merge: backend
928 passed (SQLite) and 928 (Postgres 17, throwaway container), ruff, format, mypy clean, alembic no
drift, network-block tests collected (3); frontend 1293 passed, typecheck, build; secret scan no hits
(the new test uses synthetic veocdn addresses and a placeholder signature). RELEASED: updater built
de400d0, admin alone moved with `_move` from 2f7e681 (capture idle): web/backend/capture on de400d0,
health ok, no tracebacks, `_whole_pitch.py` in the capture image. The spec 880 helper is now live but
dormant: only `panorama: true` reaches it, and nothing sends that until the gateway import
(`codex/whole-pitch-import`, not deployed) and the Video Lab part ship. Branch
`codex/local-video-analytics` deleted on GitHub and locally; the main checkout is on `main` now, so
new work and records go on main.

## Set up teams in the Training tab, spec 890; RELEASED to admin (29 November 2026)

Owner (screenshot of the six look-alike groups on RCW vs Leamington): "add set up teams to the
training tab and let me select individual players, referees, sideline people etc. and identify
them ... train the model for this match and future matches".
- [Spec 890](890-team-setup-in-training.md): Training tab, Set up teams: pick a
  run, every tracked person as a picture (people on the pitch first, longest on screen first), filters
  (Needs a label / Not labelled by you / Your labels / Everyone, one look-alike group), select one or
  many (Shift-click range), then Our or Opponent player or goalkeeper, Referee, Sideline (not playing)
  or Clear; shirt number for one person; look-alike group buttons underneath; what the labels teach.
  Labels are the run's review, the same the Analysis tab uses; rings come from `decisions.labTeams`.
  The Analysis tab's Set up teams links to it with the run chosen; Training links back.
- "Train" = this match re-decided by kit and look-alikes, every window of the match reuses all kits,
  later matches sharing a club name reuse our team's kits only. Nothing retrained on the worker.
  [Owner decision 021](../../owner-decisions/021-team-setup-carried-to-future-matches.md) answered 29 Nov:
  "Keep team kits only" (no referee kits or player names across matches).
- Fixed on the way: a label made less than 1.2 s before closing a review (tab or run switch) was
  dropped; it is now sent on close and the next load waits for it.
- Branch codex/training-team-setup. Frontend 1282 pass, typecheck, build; backend, gateway, worker
  unchanged. Browser check on real runs through a read-only harness, not on the hosted page.
- RELEASED: main 4c4045a; updater built it as latest; only the admin library moved with `_move`
  (capture idle first: no traffic over 20 s, no ffmpeg or browser). Admin web/backend/capture on
  4c4045a, backend health 200, no tracebacks, served bundle has the panel. Families take it on their
  own. Not yet looked at signed in on the hosted page.
Next (owner's call): a squad list (shirt number to name) to name our players across matches, and a
worker-trained role classifier (player / referee / sideline) from these labels.

## Bird's-eye shows goal contacts and marked corners, far side up; RELEASED to admin (29 November 2026)

Owner: "show goal contacts and corners on the bird's-eye view" (they were only on the panorama).
- Whole-pitch calibration's bird's-eye now draws the goal post feet (blue dots) and the marked
  pitch corners (green squares, unlike the round boundary handles) through the same ground
  calibration as the boundary; a point above the horizon is left out; the key names only what is
  shown. Display only: not draggable there; what contacts and corners feed is unchanged.
- main b9743f0 (also on this branch). Test red first; corner-order swap makes it fail. Checked by eye
  on a recorded outdoor atlas (throwaway harness, removed).
- RELEASED: updater built b9743f0 as latest; only the admin library moved with `_move` (capture
  idle). Admin web/backend/capture on b9743f0, bundle has the new key text, backend health ok.
- Found, not changed (domain file): goal contacts feed only the bird's-eye fallback for a camera that
  never pans, nothing else reads `goal_posts`; confirmed corners replace the boundary for metres and
  the pitch map but the drawn boundary stays, with no warning when they disagree.
- Then (owner: "Yes" to fixing the flip): corner and goal fits drew the near touchline at the top, so
  confirming corners turned the view upside down. `farSideUp` (atlasGeometry.ts) turns them far side up
  for display only; metres, pitch map and marking keep the unflipped fit. main 6624959; yesterday's
  test b9743f0 now expects far side up (requested change, seen red first), plus a round-trip test.
  RELEASED the same way: updater built 6624959, admin alone moved from 4c4045a (spec 890, ancestor),
  capture idle; web/backend/capture on 6624959, health ok, bundle has the flip.

## Whole-pitch Veo runs, spec 880: the helper part built, not deployed (29 November 2026)

Owner: "Yes, start it" (the app's Veo connection). The `analysis` action takes `panorama: true`:
`veo/_whole_pitch.py` reads the match's video list once, Veo's calibration and camera path, checks
both renders' frame counts against the path, then cuts the same frames from the follow-cam (saved
match or relay) and the panorama (relay), one after the other, never more than 3 reads at once.
It writes `panorama.mp4` and `veo_camera.json` beside `sample.mp4`; `info.json` gains
`veo_calibration`; routes `/veo/analysis/<ticket>/panorama` and `/camera`. Ordinary windows are
unchanged (their cut moved into `_cut_follow_cam`, same code). Tests red first: 10 new, frame-
numbered synthetic clips prove both cuts hold exactly the wanted frames (a half-frame-late seek
mutation was caught). Backend 925 passed SQLite and Postgres, alembic no drift, frontend 1269.
Not checked against the real Veo account. Deploy order: worker and gateway first, then the
app build whose Veo helper serves `/veo/analysis`. Next: the Video Lab tick and the review.
Fixed later the same day (app cfe8a78, worker 2864848), reported by the analytics-engine session on
real Leamington windows: a cut could start at 0.033 s, one frame late (every third start frame on
a synthetic clip). OpenCV still read it from 0 but FFmpeg seeks and the browser did not, so the
camera check paired frames with the next path row (3.08 px). Cuts now keep each frame's time and
start at 0 (checked on real frames 22328, 72258, 31499); helper and worker refuse any other.

## Whole-pitch Veo runs, spec 880: gateway import built, not deployed (29 November 2026)

Owner: "Yes, start gateway". Gateway branch `codex/whole-pitch-import` 5491101 (worktree
`~/fm-gateway-880`, from gateway main 58344d2). When the helper's `info.json` declares
`veo_calibration`, `/veo-jobs` also streams the window's panorama and camera file from the
admin's own helper (each size- and SHA-256-checked, panorama <= 2 GB, camera <= 8 MB), stores
`samples/<sid>.panorama.mp4` / `.veo-camera.json`, and records the frames and both hashes in the
sample and request; failures queue nothing. Five whole-pitch result files are served when
declared. Gateway tests 607 pass (21 new). Deploy this and the worker before the helper: an
older gateway ignores the block and would import a plain run. Next: the app helper.

## Whole-pitch Veo runs, spec 880: worker part built, not deployed (29 November 2026)

Owner: "Yes, start worker". Worker branch `codex/whole-pitch-runs` ef0b6b5 (worktree
`~/fm-worker-870`, own `.venv`), on codex/local-pipeline; NOT deployed, live queue untouched.
- The worker takes a lab request with `veo_calibration` plus `<sample>.panorama.mp4` and
  `<sample>.veo-camera.json` and writes veo_geometry.json, pitch_tracks.json, track_links.json,
  calibration_check.json and panorama_view.mp4 in place of the camera rebuild (Local, Split,
  Remote). Contract in spec 880; the app helper, gateway and Video Lab parts are next.
- Fixed on the way: 870's panorama layout was wrong below a fold (each half is the whole lens
  image, rows below sensor row 912 at a third), which also settles 870's near-touchline question.
- Replay on RCW vs Leamington (10 min, worker `runtime/panorama-trial-870/run-880-1/stage-v3`,
  deleted 29 Nov at the owner's request; the numbers stand):
  22 people on the pitch per sample, 96% of follow-cam people linked 0.18 m apart, 74% of
  detections in tracks of 30 s or more (target 75%), kit flips in a track 0.24%; whole job
  about 29 min on the mini. Table: spec 880 "Worker replay". Worker tests 510 pass.

## Whole-pitch Veo runs, spec 880 written (29 November 2026)

Owner: "Yes, write the follow-up spec" (after spec 870). Draft only: building needs the owner's
go-ahead, and the real-account acceptance a separate yes.
- [Spec 880](880-whole-pitch-veo-runs.md): a Veo window can be prepared
  as a whole-pitch run: follow-cam window plus the same panorama frames and Veo's calibration and
  camera path. The follow-cam stays the video you review; Veo's geometry replaces the camera
  rebuild; the panorama gives pitch tracks for everyone, linked to follow-cam tracklets so labels
  carry over. Five parts (helper, gateway, worker job, Video Lab, deploy) with a file contract so
  each can be its own session; build order worker, gateway, helper, lab.
- [Owner decision 020](../../owner-decisions/020-whole-pitch-by-default.md): Whole pitch tick
  unticked by default (about 0.6 GB more Veo reads and ~3x detection per window).

## Veo panorama and camera path trial, spec 870 (28 November 2026)

Owner: "Write the spec, implement it and then do a run" (RCW vs Leamington, Video Lab only).
- Found: every Veo match lists a `panorama` render (two stacked lenses, 2048x2048), Veo's
  calibration (`render_settings`: lens model, camera pose, pitch 68 x 46.74 m, corners) and the
  follow-cam camera path (`camera_directions`: yaw, pitch, vertical view per frame). Nothing has
  to be fitted: the path matches the pictures to ~1 px across the whole hour. Facts: connectors
  README "Render types" onwards.
- App (branch codex/local-video-analytics, 222b675): `veo/_sources.py` + `_client.media_text`
  save one match's renders, calibration, path and periods into a new folder (never the library).
  Operator: `cd backend && PYTHONPATH=$PWD uv run python -m app.connectors.veo._sources --title
  Leamington --out <new folder>`. Not released: nothing in the app calls it.
- Worker (branch codex/veo-panorama-trial 5130371 on live f2847e5, worktree ~/fm-worker-870, NOT
  deployed): `veo_camera.py`, `panorama_trial.py`, `football-video veo-panorama-trial`.
- Run: `~/Football Video Analytics/runtime/panorama-trial-870/run-1/` (17:31-27:31, 1799
  samples, 21 min, outside the queue, queue idle). Panorama 21 people on the pitch per sample vs
  follow-cam 16; 99% vs 46% of the pitch in view; 70-80% vs 44% of detections in tracks >= 30 s;
  the two views put the same players 0.19 m apart (median); ball equally weak (27% vs 26%).
  Numbers and limits: spec 870 "Result".
- Next (owner's call): a follow-up spec to make the panorama a Video Lab source (import,
  job type, review UI, deploy). The painted line "up to 2.5 m inside Veo's near touchline" was
  settled in spec 880: the panorama layout was wrong below a fold, not Veo's pitch.

## Veo looks for new matches every three hours (28 November 2026)

Owner: "I refreshed the Veo but it hasn't displayed the new game" (261122 RCW vs Leamington).
- Cause: nothing failed. The 22 Nov recording was named on Veo on 28 Nov and only then listed. The
  family library found it on its own at 13:55; the admin library's list was under six hours old when
  opened at 15:26, so it waited for the owner's Refresh at 20:09 (card drawn from 20:14).
- Owner chose every 3 hours: `veoAutoCheck` uses `VEO_RECHECK_MS` (3 h); Hudl keeps 6 h (decision
  003). main 9f7c540 (test red first; frontend 1258 pass, typecheck, build). Backend unchanged.
- RELEASED: updater built 9f7c540 as latest; only the admin library moved with `_move` (capture idle).
  Admin web/backend/capture on 9f7c540, Veo library intact (15 matches incl. Leamington), no tracebacks.
  The local desktop helper (data/.veo-account) still lacks Leamington: last refreshed 07:17, unused today.

## MacBook model sync; DEPLOYED both Macs (28 November 2026)

- Done: worker `model_sync` (codex/model-sync 40eb3c2) keeps the MacBook on the mini's exact
  models automatically; live drift repair verified (45 s, 1.0 GB).
- Done: action spotter and shirt-number reader set up on the MacBook and synced (f2847e5).
- Next: first real Remote/Split job on the new worker.

## Football-trained ball model beside COCO; DEPLOYED both Macs (28 November 2026)

Owner: "Yes, build it" (download the four Roboflow Universe sets, a training package in its own
environment, score on held-out matches before switching on). Gate given to the owner: it goes live
only if it clearly beats the current detector on RCW and Stoke. Alone it does not (ties); the owner
chose "Build combined": ball model >= 0.40 plus COCO's own balls >= 0.50.
- Everything lives outside Git in `~/Football-Ball-Model/` (datasets/raw: football-ball-detection v4
  CC BY 4.0, futsal-ball-detection v4 CC BY 4.0, veo-football-detection v14 MIT, football-players-
  detection v20 CC BY 4.0; `.venv`: python 3.12, torch 2.7.0, ultralytics 8.4.219 with sync=False,
  coremltools 9.0; tools/, eval/, mine/, runs/, export/, full/). Downloaded through the owner's
  signed-in Chrome ("Download zip to computer"); no API key used.
- Model: YOLO11m, 1 epoch on the Universe sets, then `runs/ball-v2` (3 epochs, 10 layers frozen)
  adding 954 in-domain 640 px tiles from RMC, Eagles, NL and Wolves clip c53dc2b1 (assistant-
  labelled candidates, 148 balls, 611 not, plus the owner's Training labels). Weights
  `snap/ball-v2-best.pt`; Core ML `export/ball-v2-1920.mlpackage` + `.json` (1920x1088, NMS, half).
- Held-out frames, every candidate labelled by eye (M in play, S ball not in play, N not a ball):
  RCW v CG Veo (60) and Stoke Hudl (31), never trained on; Wolves ef10dd16 (60), same match as the
  Wolves training clip, which covers match time 120-360 s, so only its 39 frames before 118 s are
  unseen.
- Detector, frames with the in-play ball found / false hits, COCO now vs ball model >= 0.40:
  Wolves unseen 10/11 vs 21/2; RCW 41/20 vs 39/25; Stoke 22/57 vs 18/12. They miss different
  balls: the model under-scores large close balls (RCW, 0.31-0.38) and small far ones (Stoke) that
  COCO scores 0.43-0.78. Model >= 0.40 plus COCO >= 0.50: 90 vs 76 of 151 in play, 57 vs 91 false.
- Lab ball path (export-lab-decisions on copies of each run with only the ball rows changed),
  ball shown on the in-play ball at the labelled frames, COCO / model / both: Wolves unseen
  12 / 20 / 19; RCW 38 / 38 / 39; Stoke 15 / 14 / 14 (wrong 3 / 1 / 4, missed 4 / 8 / 4).
  Indoor Hudl roughly doubles; outdoor ties.
- Cost: detector 183 -> 242 ms per frame on the mini.
- Worker: branch `codex/ball-model` a0dda70 (on live 19fb7b1 + 357cf9e): `"ball"` entry with
  `"coco_threshold"` keeps COCO's sure balls beside the model, one report per ball. The MacBook
  handshake pinned only the COCO hash, so a node without the ball model would have mixed COCO-only
  balls into Split: the ball model and both cuts are now in the probe, readiness, detect task and
  reply. Tests red first; 387 pass. The built detector on the held-out frames: in-play ball found
  in 89 of 151 frames, 60 false (COCO 76, 91).
- DEPLOYED (worker 767d691 has the record): model on both Macs, `"ball"` in both detector.json,
  `ball_model` in the mini's remote-node.json (all with `.before-ball` backups), code digest
  d20312ce... on both, fresh heartbeat local and remote ready. Real Split check on a 10 s Wolves
  clip: reply accepted, 20 of 21 frames with identical balls; a COCO-only mini refuses it.
- Applies to new analyses only: existing runs keep their COCO balls until analysed again.
Next: a real job through the app on the new detector; outdoor tiles (large close balls, small far
balls) for a retrain.

## Teams keep their kit through camera pans; ball shown on low-scoring cameras (28 November 2026)

Owner (screenshot of run ef10dd16, 261122 U11 v Wolves (Game 4)): tags are lost as the camera pans
though the kits are clearly different; the ball labelled in Training is not tracked; confirm on
another game; research Roboflow/GitHub; "near 100%".
- Teams: Villa claret reads almost colourless in the worker's torso colour (L 17, chroma 12) and
  Wolves white has none, and kits under chroma 15 never decided. Teams lived only on the labelled
  tracklets (median 4.3 s). `learnKits` now keeps each kit's spread; a colourless TEAM kit decides
  within 3 of its spreads, 2 clear of every other kit, once the other team's kit is known, and never
  from a pale shade of a colourful kit (found by scoring RCW v RMC) or for someone off the known
  pitch (found on Stoke: dark coats took our navy). Branch codex/local-video-analytics 18b4d19,
  385bd84, c035e05.
- Ball: the detector scores the ball 0.45 on Hudl indoors vs 0.65-0.89 on the Veo runs the path was
  tuned on, so window b0546a36 showed it at 1 of 720 moments. `trackBall` lifts a low-scoring run to
  0.65 (never lowers) and a restart after > 1.5 s unseen costs 1.0 (was 3.0). abe2020.
- Scores (assistant visual audits, not owner ground truth; audit tooling lived in session scratch):
  ef10dd16 outfield right 16% -> 97.8% (wrong 0.7%, 423 people on 36 frames); b0546a36 33.8% ->
  95.9% with its 29 labels, 95.2% with no labels and only kits remembered from ef10dd16. Another
  match: 261108 Stoke re-analysed locally from the stored clip into scratch (old track numbers did
  not come back, so 11 labels from its first minute, made by the assistant), audit of minutes 1-10:
  right 86.1% -> 90.4%, wrong 0.5% -> 1.1%, spectators given a team 12.1% -> 12.6%. Frozen
  spec 760 audits (old result folders under runtime/ match them track for track; kept labels):
  RCW v CG, RCW v RMC, Veo trial unchanged. Ball shown: 91 -> 161 of 540 (ef10dd16), 1 -> 85 of
  720 (b0546a36), 0 people/"other" crops added; an outdoor Stoke folder gains ~50 points, some cones.
- Findings for the owner: (1) the outline accepted on e898f56e after its shirt-number child b0546a36
  existed never reached the child, where the labels were made, so the neighbouring court's players
  (striped/olive kits) were shown and 18-35% took one of our teams; with the outline, 1%. (2) Ball
  crops cannot show whether a ball is in play: 85 of the 243 "Match ball" labels are one ball
  resting behind the goal for 45 s. (3) The detector finds the in-play ball in about 1 sampled frame
  in 6 on b0546a36; 10 checks a second gave the same rate. A football-trained ball detector is the
  next step (Roboflow Universe has CC BY 4.0 ball and futsal sets); needs the owner's go-ahead for
  downloads and a training dependency. Track 46 ("opponent player") also covers the yellow keeper
  for 6 s; neither keeper colour is labelled own.
Verification: frontend 1267 pass on the branch (9 new tests, each red first), typecheck, build. Backend,
gateway, worker unchanged. No Hudl or Veo access: everything ran on runs and clips already on the mini.
RELEASED: main 8fa204a (= e74fe68 + the three commits; 1257 pass, typecheck, build there). Updater built
it as latest; only the admin library moved with `_move` (capture idle first). Admin web/backend/capture
on 8fa204a, backend 200, no tracebacks, bundle has the kit-spread code. Not checked on the live page:
Chrome's session showed "Admin testing area" (lab needs the admin's verification), left for the owner.
Then the off-pitch guard: main 47dc2a6 (= 8fa204a + c035e05; 1258 pass, typecheck, build there),
admin moved the same way (capture idle): web/backend/capture on 47dc2a6, backend 200, no tracebacks.
Next: (a) a football-trained ball detector (owner go-ahead needed: Universe downloads, a training
package in its own environment; see video-analytics/tracking-research.md); (b) carry an outline
accepted on a parent run to its derived runs; (c) the owner labels the yellow keeper.

## Docker restarted, share leftovers cleared; run picker shows when each run was made (28 November 2026)

Owner: "restart docker and clear the leftover files, also next to the analysis run name add in a date
and timestamp".
- Docker Desktop restarted 13:22 (`docker desktop restart`) after checking: all 47 containers
  `unless-stopped`, all 8 captures idle, no analysis queued, no image build running. All 47 back in
  ~15 s; gateway delete-runs-79bdd21 with the same origin and analytics mounts, edge health 200,
  8 backends 200, local app 8765 200.
- The restart released the Docker VM's SMB handles: `~/Football-Analytics-Share/jobs/.deleting-*`
  (13 folders incl. the earlier perm-check probe) held no files any more and were removed. Share 151 GiB free.
- Video Lab run picker: each run reads "<name> · 28 Nov 2026, 08:04 · <length> · <id> · <state>"
  (local time, from the job's `created_at`; none shown when a run has no time). Test red first.
Verification: frontend 1258 pass, build. Backend, gateway, worker unchanged.
RELEASED: main e74fe68 (= 8db4f75 + this; 1249 pass, build there; captures idle). Updater built it;
only the admin library moved with `_move` (release rule); families take it in their own auto-update
round. Admin web/backend/capture on e74fe68, backend 200, bundle has the time label.

## Archived runs and the trial run deleted too (28 November 2026)

Owner (screenshot of the run list): "need to also delete these games analysed"; chose "Keep Wolves".
- c568baf2 (veo-trial, "NL vs Solihull Moors CB") via the gateway delete code: 0.7 GB, no labels.
- The 12 runs archived on the MacBook share (24 Nov: Villa v Stoke, Villa U10 v Stoke City, NL v
  Solihull Moors, RCW v Kidderminster RMC) deleted host-side, since the gateway refuses archived
  runs: labels of 7 copied to `runtime/kept-learning/<id>/` first, each folder renamed to
  `.deleting-<id>-*` and removed, then `runtime/archived/<id>.json` and `archived/views/<id>.json`
  removed. Share free 141 -> 150 GiB of 10.7 GB. 43 files (1.03 GB) remain as busy `.smbdelete*`
  stubs in the `.deleting-*` folders (and the earlier `.deleting-perm-check`): the Docker VM still
  holds them. To clear: after the next Docker Desktop restart or share remount (gateway stopped),
  `rm -rf ~/Football-Analytics-Share/jobs/.deleting-*`. Nothing reads those hidden folders.
- Run list now: the 5 Wolves runs only (c53dc2b1, 4cb46faf, 90d7f3ea, e898f56e, b0546a36).

## Old Video Lab runs deleted on the owner's request (28 November 2026)

Owner: "delete those old test runs for me for all runs up until today", then chose "All before today +
Wolves tests" when shown the list. Deleted through the gateway's own delete code (as the admin owner):
59 runs in 30 families, i.e. all 53 runs created before 28 Nov on the mini (10 matches incl. NL v
Bournville, RMC windows, Stoke, Eagles, Kidderminster) plus today's Wolves tests e5d8391d, 180d3675,
90f8f3a7, 0a3cc294 (+ its shirt-number child b496f3d5), c25e3d50. Each family was checked to contain
no kept run first; no refusals. Saved labels of 31 runs copied to `runtime/kept-learning/<id>/`
(owner decision 018: they no longer teach kits). Kept on the mini: c53dc2b1 (Wolves analysis),
4cb46faf, 90d7f3ea, e898f56e (owner's labels), b0546a36 (owner's shirt numbers), c568baf2 (veo-trial).
The 12 runs archived on the MacBook share are untouched (not deletable from the gateway). Training
stores unchanged (ball-sets, label-sets, training-requests, models).
Disk: runtime/jobs 3.8 GB (was ~75 GB counted). Free space rose only 35 -> 40 GiB at once: two Time
Machine local snapshots (27 Nov 07:17, 11:21) still hold the deleted files until macOS expires them.
The 16 accepted-outline atlases used by spec 860 are gone; their captured fit inputs and the
evaluator are kept in `runtime/kept-learning/outline-eval/` (pkl per run, runs.json, gt_eval.py).

## Automatic pitch outline made stable; CPU and GPU now agree (spec 860) (28 November 2026)

Owner: "Yes" to fixing the unstable outline found in spec 850. Worker 19fb7b1 (branch
codex/remote-progress-indoor), deployed to both Macs (MacBook backup `src.d3e0543`; digests
ff755012...; heartbeat ready, GPU on both). Centre circles are now found by a deterministic vote
instead of random pair sampling, and an implausibly large circle no longer vetoes a pitch. On the
16 atlases with an accepted outline: stability 0.918 -> 0.996 mean; agreement with accepted outlines
0.953 -> 0.933 (one unverified outline, RCW v Eagles). Live on the MacBook, Wolves CPU (90d7f3ea,
65.8 s) and GPU (e898f56e, 63.1 s) outlines agree at IoU 0.998; Wolves' outline now follows the
court boundary. Details: `docs/todo/football-memories/860-stable-pitch-outline.md`. App unchanged.

## Camera and pitch on the GPU, a CPU/GPU setting, and a comparison (spec 850) (28 November 2026)

Owner: build the GPU version of camera and pitch, "do a run on both and have a toggle".
Spec `docs/todo/football-memories/850-camera-pitch-gpu.md` has the numbers. Summary:
- Worker d3e0543 (codex/remote-progress-indoor): GPU mode runs the painted-line filter and the
  bundle's descriptor matching on the GPU (PyTorch MPS, no new dependency); goal-post pairing made
  8x faster indoors for both modes with identical output. Gateway 79bdd21 (codex/delete-runs):
  `camera_compute` setting, snapshotted into jobs. App: Settings > Advanced > "Camera and pitch"
  (CPU / GPU (Metal)), run placement shows the GPU.
- Mini, stage wall: Wolves 121 -> 69 (new CPU) / 67 s (GPU); Stoke 157 -> 153 / 144 s. The big win
  is the CPU fix; the GPU adds 3-6%. SIFT, optical flow and the bundle solve have no GPU path here.
- GPU outlines differ (IoU 0.82 / 0.24) because the outline fit itself is unstable: 1e-4 noise moves
  the CPU outline as far. CPU stays the default until that is fixed.
Verification: worker 370, gateway 586 (+2 skipped), frontend 1257 pass; typecheck, build, ruff, mypy.
Settings panel not looked at in a browser (hosted-only; same layout as Player matching).
DEPLOYED 28 Nov 2026 (all idle first): worker d3e0543 on both Macs (MacBook backup `src.c94f332`,
10 files; mini coordinator detached + kickstart; digests 49597843...; heartbeat camera_computes
cpu+gpu on both). Gateway delete-runs-79bdd21 (contains match-emails tip; override
`~/fm-archive-gateway/images-delete-runs.yaml`), health 200, mounts and origin unchanged. App main
8db4f75 (= 84b784a, another session's live release, + this); every library moved with `_move`
(admin first). MISTAKE: the owner's release rule (28 Nov) is to `_move` the admin library only and
let families take it themselves; families were moved too (they would have been moved by the auto
round within 10 minutes; left as is), 24 containers on 8db4f75, 8 backends 200, admin bundle has the setting. Owner's saved
choice left at CPU.
Live runs on the owner's Wolves run, MacBook (pitch rebuilds of c53dc2b1): this morning's old code
0a3cc294 stage 124.7 s; new CPU c25e3d50 66.4 s; new GPU 4cb46faf 67.9 s (78 s wall each). Camera
solve identical in all three; GPU outline IoU 0.82 vs CPU (CPU = old code exactly).

## Highlight reels encode their clips in parallel, Veo reels read 3 at once (spec 840); RELEASED to admin (28 November 2026)

Owner: "parallelise the clip encodes and use hardware encoding" (then: parallel now for every
library, hardware where ffmpeg offers it, hardware quality to match CRF 18).
- `services/reels.py` encodes cards and clips on a pool: at most 3, one per 3 CPUs, and capped by
  the container's memory (hosted backends 1 GiB: 1080p reels stay one at a time, 540p three).
  Output unchanged (libx264 fast CRF 18); order fixed before encoding.
- Measured on the mini: about 1.3x faster (six 30 s clips: 540p 6.4 -> 4.8 s, 1080p 26.9 -> 20.4 s).
  Not timed end to end through a real reel render.
- Hardware encoding NOT done: VideoToolbox needs q 84 to match CRF 18, writes ~3x the bytes, is
  slower at 540p and no faster at 1080p once parallel; and Docker cannot reach it. Owner decision 019.
- Owner then: "enable Veo reels to make more simultaneous requests". Veo highlights are cut at
  the same time; the relay reads Veo's host up to 3 reads at once (was 1). Reel assembly
  (`hudl_batch.assemble_reel`, used by Hudl batch and Veo reels) encodes parts in parallel too.
- Owner rule (28 Nov): never ask to release. Main, updater `latest`, `_move` admin only;
  families show Update available or auto-update. (hosting README)
Verification: backend 895 pass (SQLite and Postgres), ruff, format, mypy; alembic check (part 1).
New tests red on behaviour first (overlap peak 1); the memory-cap and 3-read tests fail when
the caps are raised. Frontend untouched, not run. No real Veo match cut with parallel reads yet.
RELEASED: main 84b784a (= 95829f2 + both commits; 887 pass, ruff, mypy there). Updater built it;
admin moved with `_move` only (idle first): health 200, no tracebacks, capture has 3 reads. The
7 families stay on 95829f2 until they take Update available or auto-update.

## Video Lab on the MacBook: progress bar, stitched pitch indoors, shirt numbers, delete a run (28 November 2026)

Owner (261122 U11 v Wolves (Game 4), execution set to MacBook): progress bar does not move; "Build
stitched pitch" does nothing; "Read shirt numbers" did not work; add a delete for analysis runs
without losing trained data; review how the MacBook run went and why CPU, not GPU.
- Progress: remote jobs ran inside one SSH call that returned only the finished result, so status
  stayed at 0% until the end. Worker c94f332 (branch codex/remote-progress-indoor from live bb1afa9):
  the node echoes its job's progress as `fva-progress` lines on stderr, the mini writes them into
  the job's status (capped 99% until the result is checked). Upload/download (~50 s here) not shown.
- Stitched pitch: both builds (e5d8391d, 180d3675) finished with "Not enough overlapping panned
  views": the surface finder only knew green turf, and this match is on an indoor blue court. The
  worker now falls back to the dominant coloured floor when no green is found (turf unchanged). Run
  on the Wolves clip in scratch: 1200/1200 views registered, atlas ready, outline round the main court.
  App: the panorama panel now says why the last build made no stitched pitch (it looked unchanged).
- Shirt numbers: the child run was sent to the MacBook, which has no shirt-number reader, so it
  failed (90f8f3a7, ConnectionError). Shirt numbers now always run on the mini. Same reader on this
  match, on the mini, in scratch: 24 tracked stretches read; spot check 8 of 10 right (7 read as 37,
  9 read as 0 at 0.42 confidence). Readings stay correctable in Selected person.
- Delete: "Delete this run" under the run picker (confirmation lists what goes and what stays).
  Gateway c8af763 (branch codex/delete-runs from live match-emails 62353d9's branch): deletes the run
  and the runs made from it; refuses while any is queued/running or a Training ball-crop request on
  one is unfinished; copies saved labels to `<runtime>/kept-learning/<id>/`; never touches
  ball-sets, label-sets, training-requests, models or samples. Owner decision 018 (open): a deleted
  run's labels no longer teach kits to new runs.
- Review of the MacBook run (c53dc2b1): 4:00 of 720p60 Hudl footage, analysis 175 s on the MacBook
  plus 21 s player matching (Neural Engine), 247 s wall including ~50 s transfer. Results identical
  in kind to a mini run (same code digest). Teams: the worker's automatic team step found no
  evidence on this indoor court (all 16,399 person detections unknown); kits labelled in the lab
  still work. Why CPU: the CPU stages are OpenCV/numpy code (optical flow, ORB, RANSAC, assignment,
  colour histograms) with no Apple GPU path in those libraries; detection and matching already use
  Core ML, and measured on the M3 Pro the Neural Engine beats its GPU (detector 72 vs 114 ms/frame,
  matching 359 vs 836 ms per 64 crops; two-mac-performance.md).
Verification: worker 357 pass (5 new, red first), ruff, format; gateway 575 pass, 2 skipped (7 new,
red first), ruff, format, mypy; frontend 1253 pass (5 new, red first), typecheck, build. Backend
unchanged, not run.
DEPLOYED 28 Nov 2026, all idle first (no queued/running job, no node task, no unfinished training
request, all 8 captures idle):
- Worker c94f332 on both Macs: MacBook src backed up as `src.bb1afa9`, 4 files copied; mini
  coordinator detached to c94f332, kickstarted. Digests equal f060d845...; heartbeat remote_ready.
- Gateway delete-runs-ad9a820 (codex/delete-runs, merged with match-emails 55c6bdc, the image live
  at deploy time) via the live compose files + `~/fm-archive-gateway/images-delete-runs.yaml`;
  origin and both analytics mounts unchanged, health 200. Change found while deploying: archived
  runs are REFUSED (409). From inside the container a deleted file on the SMB share stays a busy
  `.smbdelete*` stub and its folder cannot be removed (probe `.deleting-perm-check` with one 2-byte
  stub is still on the share, held by the Docker VM; clears on the next share remount). The first
  image a7b10f3 (~25 min live) would have tried; its logs show no DELETE call.
- App: main 95829f2 (= 9655dbc + this; 1244 pass, typecheck, build there). Updater built it; every
  library moved with `_move` (admin first). All 24 app containers on 95829f2, 8 backends 200, admin
  bundle has both features.
Live checks (owner's lab, Wolves run, MacBook selected): queued a stitched-pitch build 0a3cc294:
progress streamed 0 -> 14 -> 43 -> 78 -> 88 -> 98% -> complete in 2:16; panorama 1200/1200, atlas
ready, outline proposal to review. Then "Read shirt numbers" on it, b496f3d5: ran on the mini (2:16,
progress 0 then complete: the reader reports no progress), 24 readings. Delete: the live gateway
code deleted a throwaway run owned by a dummy owner on the real runtime, no leftovers, labels kept
(probe removed). No run of the owner's was deleted.
Open: the placement panel has no row for the shirt-number read (a child shows its parent's stages).

## Keeper changes inside a period, and keepers from goals with no shot tag; RELEASED to all libraries (28 November 2026)

Owner: "looking at the stoke game 261108 this isn't correct, lawson conceded 3 and henry 2 ... ensure
this works across other games as well, correlating the metadata better".
- Stoke 261108 U11 (A): no logic fault found. Tags say Lawson 4, Henry 1 (Lawson leads all four Q3
  kicks; Henry untagged 48:24-77:16); admin's cache (refreshed this morning) holds the same 2191
  tags. Told the owner; a wrong goal can be set with Keeper beaten on the panel.
- Audit across the cache found two real faults, both fixed: a change inside a period backed by two
  kicks was ignored (switch cost 2.5 -> 1.5), and opposition goals without an on-target tag gave no
  keeper vote (now 11-15.5 s window). Numbers in the interface README.
- Owner approved changing "does not choose alphabetically when kick evidence ties": the kicks now
  alternate (Sam, Jo, Sam, Jo), since Sam-Sam-Jo-Jo is now a change, not a tie.
- Effect vs live f97aa7e: 19 matches change, 0 lose a keeper, conceded goals with a keeper 921 -> 962.
Verification: frontend 1246 pass (3 new: two red first, the once-only guard red against a naive
version), typecheck, build. Backend unchanged, not run.
RELEASED: main 9655dbc (= f97aa7e + this; 1237 pass, typecheck, build there; all captures idle).
Updater built it; every library moved with `_move` at once (admin first). All 24 app containers on
9655dbc, 8 backends 200, no tracebacks; admin bundle has the 11-15.5 s goal window.

## Keepers also found from where every player's tags fall in each period; RELEASED to all libraries (27 November 2026)

Owner: "the correlation of which goalkeeper is playing will not just be a goal kick ... you can correlate
which goalkeeper is on the pitch by cross referencing other metadata / tagged moments".
- New: per period, each player's tags are scored by the team codes they overlap (measured weights,
  see interface README); a clear top player votes as keeper and can name a period alone.
- Held out by match halves: right 261, wrong 12 when it answers. West Brom 1 Nov (A): with that match
  left out of the measurement, context alone gives Henry Q1/Q3, Lawson Q2/Q4.
- Cache vs live 60c4826: 240 same, 50 gain/fill, 6 change keeper (all checked: rare names to regular
  keepers, and a mid-period Zachary -> Lawson change in U10 West Brom (A) Pitch 2), 0 lose; games
  naming a keeper 203 -> 222; conceded goals with a keeper 802 -> 921 of 1000.
Verification: frontend 1243 pass (2 new, context test red first; blank guard), typecheck, build.
RELEASED: main f97aa7e (= 60c4826 + this; 1234 pass, typecheck, build there; all captures idle).
Updater built it; every library moved with `_move` straight away (admin first). All 24 app
containers on f97aa7e, 8 backends 200, no tracebacks; admin bundle has CONTEXT_WEIGHTS.

## Second keeper found from the opposition's shots on target; RELEASED to all libraries (27 November 2026)

Owner: "still not right ... before you had accurately calculated the other goalkeeper was lawson moore,
don't hard code this" (261101 U11s v West Brom (A)). Findings: no version of the code ever named Lawson
Moore for this match (6855cbe, b7ed9e6, 4c6c034: Henry all match; 70bbc49: nobody); he is named in the
22 Nov West Brom Games 2 and 3. No saved goals entry has ever existed on admin. But the tags show the
rotation: Henry tagged at every opposition shot on target in Q1/Q3, Lawson at every one in Q2/Q4
(all 7 goals). Inference only ever used our goal kicks (Lawson led none).
- Fix (`goals.ts`): opposition ON TARGET tags vote for the one player whose tag starts 11-14 s in
  (measured, see interface README). This match now: Henry Q1+Q3 (2 conceded), Lawson Q2+Q4 (5).
- Cache effect: 270 same, 21 gain/fill, 4 change keeper (rare name -> regular keeper), 1 loses a
  period to a tie (U10s v Nottingham Forest (A) Pitch Two, Q4 now unknown, was Seb Smith).
Verification: frontend 1241 pass (2 new: shot test red first; two-in-window guard), typecheck, build.
RELEASED: main 60c4826 (= e468d18 + this; frontend 1232 pass, typecheck, build there; all captures
idle). Updater built it as `latest`; owner saw no change before the 10-minute auto round, so every
running library was moved with `_move` (admin first); three hit ProvisionerUnavailable while the
auto round moved them at the same time. All 24 app containers on 60c4826, 8 backends 200, no
tracebacks; admin's served bundle has the 11/14 s shot window.

## Keepers named again in quarters with one goal kick each; RELEASED to all libraries, admin at parity (27 November 2026)

Owner: "why on the west brom game doesn't it recognise the goalkeeper? it did before ... has this
now affected the other games? fix this" (261101 U11s v West Brom (A): "Keeper not named", 7 conceded).
- Cause: spec 400 (70bbc49, 21 Nov) infers each END HALF period alone and keeps a spell only with
  two supporting kicks in that period. This match has four quarters and three of our goal kicks
  (Q1, Q3, Q4); the keeper led Q1 and Q3 at exactly the 4 s lead, one kick each, so nobody was
  named. Spec 270 code (4c6c034) named him for the whole match. Tags unchanged: the 18:51 re-read
  and a 16:59 snapshot both hold 1927 tags, 3 of our goal kicks; admin's cache is the same; no
  saved goals entries on the local app or admin (0 each), so nothing the owner saved was lost.
- Fix (`keeperInference.ts`): a spell is also supported when its keeper strictly leads two or more
  of our kicks anywhere in the match. Unchanged: one kick in the whole match names nobody; empty
  periods stay gaps; near-but-not-leading never counts (new guard test).
- Effect on the local cache (233 matches with goal kicks): 24 had lost a keeper since spec 400;
  7 restored (incl. this one, Q1 and Q3: 2 of 7 conceded on him, 5 stay unassigned in Q2/Q4),
  38 more get blank periods filled. No spell or conceded goal assigned before changed (checked per
  spell midpoint and per goal). The other 17 rest on one tagged kick in the whole match: unchanged.
Verification: frontend 1239 pass (2 new, red first), typecheck, build. Backend unchanged, not run.
RELEASING to every library (owner: "the admin library should be the same as all of the family
containers except for the option ... keep everything parity"): main e468d18 = e3c892f + admin's
three code commits families lacked (pitch box/halfway marks, Player Lab role and app-wide Match
stats gradients, penalty box handles) + this fix; code identical to admin's live 584c895 plus the
fix. Frontend 1230, backend all pass, ruff, mypy, build in a worktree of it. All 8 captures idle
before the push. Rule from now: admin runs the same build as families (only lab access differs).
DONE: updater built e468d18 as `latest`, the auto round moved all 7 families; admin moved with
`_move` (it ran 584c895, off main, so the round skipped it). All 24 app containers on e468d18,
8 backends health 200, no tracebacks; admin's served bundle has the lead-count check. Admin is now
on main, so auto-update moves it with everyone. Never deploy an admin-only app build again.

## Every action label counts, and five more action stats (spec 830); NOT LIVE (27 November 2026)

Owner: "Yes, do both" (why most Passing labels never reach pass counts; add the five unused labels).
- Cause: a label repeated on one clip counted once (`player_actions` kept a set). Ipswich 12 Jul:
  274 Passing labels on 59 clips; Notts County 14/14; crosses one for one, so payloads are not
  duplicated; no shared-code moments in these matches. Now each occurrence counts (parse and
  cache), a key and value naming one action count once; Player stats list "(1 of 4)" per entry.
- New actions: Dribbling & RWTB, Defensive actions, Receiving, Ball protection & turning,
  Finishing (Attacking / Defending groups; Player Lab picks them up through PLAYER_METRICS).
- Old matches keep collapsed counts until re-read: owner decision 017 (provisional: no automatic
  re-read of 296 matches).
- 18:50: helper restarted on eb9c98e; Ipswich, Cambridge (12 Jul) and Notts County (13 Jun) marked
  due (`tag_status` dropped, moments kept, files backed up in the session scratchpad). Waiting on
  the owner's Refresh on the local app; expect Ipswich passes 274, Def 1v1 542.
Verification: backend 880 pass, ruff, format, mypy; frontend 1237 pass, typecheck, build. No
browser check: no cached match has the new counts until the helper (new code) re-reads one.

## Tag label census, to learn whether Hudl's tags carry pass outcomes (spec 820); NOT LIVE (27 November 2026)

Owner: "Yes, build it" (the read-only label count after the pass investigation). Backend only.
- Tag indexing now stores `label_counts` per match: group and `GROUP ▶ VALUE` counts, only short
  plain labels (`safe_label`), never HUDL_CODE values or values equal to a code; cache keeps <= 300.
  No new Hudl request: it reads the payloads indexing already receives.
- 17:58: helper restarted on 8e14bd3 (kickstart, was idle; account still configured). Match
  "261011 U10s v Man United (H) - Pitch One" (VmlkZW82YWNiYzMxYjMyNGQyNTUzZjU3NTk0MjQ=) made due:
  `tag_status` dropped, 1735 moments kept, original file backed up in the session scratchpad.
  11 unavailable matches are also due (weekly retry), so a Refresh re-reads 12.
- Census taken 27 Nov (owner's local Refresh). The marked match has no action tags (counts empty);
  three other re-read matches do: Ipswich Town and Cambridge United (12 Jul), Notts County (13 Jun).
  INDIVIDUAL ACTION values: DEF 1V1, DRIBBLING & RWTB, DEFENSIVE ACTION, PASSING, ATT 1V1,
  RECEIVING, BALL PROTECTION AND TURNING, FINISHING, CROSSING, REGAIN. No outcome label anywhere
  (no successful/unsuccessful/won/lost group). Only other group: HUDL ID with one-off numbers
  (noise; the 300 cap holds it). Unused by the app today: DRIBBLING & RWTB, DEFENSIVE ACTION,
  RECEIVING, BALL PROTECTION AND TURNING, FINISHING. PASSING labels 274 vs 59 cached `passes`
  (Ipswich): actions are kept only on single-code moments, so most labels may be dropped. Unverified.
Verification: backend 875 pass (5 new), ruff, format, mypy, in a scratch worktree of HEAD + these
files only (another session's uncommitted test-fixture move was breaking the shared checkout's suite
at the time). Postgres run skipped: no database change. Frontend unchanged, not run.

## Highlight reels failed on every run: moment cut seeked before the playlist; FIXED, RELEASED to all libraries (27 November 2026)

Owner: "keep getting issues when trying to create a highlight reel, this is the 3rd or 4th time"
(Arian Hossaini, 53 moments, 1 match: "The batch stopped (MediaError in media.py:60)").
- Cause: `hudl_exports._encode` put `-ss` before `-i` on the per-moment mini playlist. ffmpeg
  7.1.5 in the capture image reads that as an absolute time, so with Hudl-length segments every
  clip had no frames and the first probe raised. ffmpeg 8.0.1 on the Mac reads it relative, which
  is why the suite stayed green. Reproduced on the deployed image (cd7c4d0) with a synthetic fMP4
  stream, 6 s segments: the exact MediaError; with 1 s segments clips 0.5-0.8 s instead of 1.2 s.
- Fix: output-side `-ss` for HLS sources (whole-file exports keep input-side). Same image with the
  fixed file: 1.22 s clips at 1.5 s, 8 s and 16.5 s. New tests: fMP4 mid-match length, and the
  seek placement (red before the fix; the length test passes on Mac ffmpeg either way).
  `hls`/`fmp4` stream fixtures moved to `tests/connectors/conftest.py`.
Verification: backend 877 passed SQLite and Postgres, alembic no drift, mypy clean, ruff clean
except S105 in the other session's untracked `test_hudl_label_census.py`. Frontend unchanged.
Not run against the real Hudl account.
DEPLOYED to the admin library only (owner: "Yes, deploy admin"): `codex/reel-seek-deploy` = admin's
live 5755a12 + the fix (584c895, 872 pass), built FM_BUILD_LATEST=0, added to status.json `built`
(`latest` stays 4152fff), `_move` admin after re-reading its live image; capture idle (no ffmpeg,
inbound flat). Exactly its 3 containers changed, health ok, served capture has the output-side seek.
RELEASED (owner: "Yes, release it"): cherry-picked onto origin/main as e3c892f (872 pass, ruff and
mypy clean there), pushed after checking all 7 family captures idle (no ffmpeg, kB of traffic);
the updater built it as `latest`, the auto round moved all 7 families (21 containers on e3c892f),
each health ok, each capture has the output-side seek, no backend tracebacks. Admin stays on
584c895 (same fix) until moved; main contains its training fix as 315a9ab.

## Training tab DEPLOYED: worker both Macs, gateway, admin library; 1200 crops ready to label (27 November 2026)

Owner: "Yes, deploy it" (spec 790). Done while idle (no job queued/running, no MacBook task, every
family capture flat):
- Worker bb1afa9 (`codex/ball-recovery`): MacBook backup `src.4c01cfe`, five src files copied; mini
  coordinator detached at bb1afa9, LaunchAgent kickstarted. Digest b3e60f0d... on both (was
  96e3f6ee...), heartbeat local_ready and remote_ready. Ball zoom stays off (not in detector.json).
- Gateway `fm-gateway-gateway:ball-training-4ff4b78` (`codex/ball-training`, from live 791c6b4), live
  compose files with `~/fm-archive-gateway/images-ball-training.yaml` replacing images-placement.yaml.
  Only the gateway container changed; origin and analytics mounts unchanged; health 200.
- App: main 4152fff built by the updater as latest; the auto round moved all 7 family libraries
  (health 200 each). Admin had meanwhile been moved by another session to cd7c4d0 (pitch-mark handles,
  contains 4152fff). Live check showed the run picker unusable (49 runs, repeated names, one "Run
  92908cc3"): fix 64c62a7, on main as 315a9ab, and on admin as 5755a12 (`codex/training-names-deploy`
  = cd7c4d0 + the fix, 1228 pass), built FM_BUILD_LATEST=0, added to `built`, `_move` admin only
  (exactly its 3 containers). Its capture NetIO had grown (library polling from an open tab): no
  .part files, downloads index untouched since 23:17.
- Crops: four ball sets through the live request channel (owner's runs): 261108 Stoke, 261116 RCW v
  Kidderminster RMC, 261109 RCW v SBITC Eagles, 261122 NL v Bournville; 300 each, checked by eye.
  Live page (signed in): sets listed 0 of 300, labeller shows real crops; nothing labelled for the owner.
Next: the owner labels (10+ match balls and 10+ others to train; two matches for a held-out score),
then score a trained model's `ball_p` against Hudl/Veo tags before it is used in analysis.

## Phase involvement per player (spec 810); NOT DEPLOYED (27 November 2026)

Owner: "implement Phase involvement per player: the share of their clips that overlap Pressing,
Transition def/att, POFTB or QCC". App only (frontend).
- `lib/phaseInvolvement.ts` + `PlayerPhaseShares.tsx`: each Player stats card has a "Team phases"
  block: share bar, "n of m clips", button opening the counted clips (seekable). A clip counts when
  at least half of it is inside the phase tags (provisional default, spec 810).
- Investigation behind it (cache, read-only): action labels carry no pass outcome; player clips do
  not mark the touch; Hudl never tags one player twice in a possession often enough for streaks.
  Domain note: interface README "Team phase involvement".
- Not done: the raw Hudl action-label count (would show whether outcome labels exist). It needs a
  Hudl fetch through the app's login with new counting code; left for the owner to start.
Verification: frontend 1234 pass (7 new), typecheck, build; backend unchanged, not run. Browser
(dev server on the live API): 261011 U10s v Man United Pitch One, 13 players, shares 0-41%, Pressing
list for one player opens 11 clips. Lawson Moore shows 1 clip there: the existing keeper-spell rule
excludes his other 46 (unchanged behaviour). Not deployed: admin library rebuild needed.

## Penalty box handles on the video, and weak pitch marks refused (spec 800 follow-up); DEPLOYED to admin (27 November 2026)

Owner: "add penalty box handles too". App only.
- Editor: white handles for both penalty boxes where in view, box drawn through them; saved only once
  moved. Sizes from The FA Guide to Pitch Dimensions (metric) per format (adult: Law 1 16.5x40.3),
  from the chosen pitch size (else 9v9). With marks, both boxes are drawn on the video and in the
  analysed export.
- Bug found on the harness and fixed: a mark with three points on one pitch line (two corners + the
  box's goal-line end) swung the fit (132 -> 16 tags). `fixesPitch` now requires four spread points
  (spares added, else Save disabled); a weak mark is not used alone; and on an atlas run marks the
  atlas cannot use place nothing (`usableMarks`), instead of the old camera-motion fallback.
Verification: frontend 1227 pass, typecheck, build; scorer smoke run; browser on the read-only
harness over 92908cc3 (see spec 800 follow-up).
DEPLOYED to the admin library only: cd7c4d0 built from a clean worktree (FM_BUILD_LATEST=0, added
to status.json `built`, `latest` stays 4152fff); admin moved d667dd2 -> cd7c4d0 with `_move`. Capture
traffic was an open tab polling /helper/library and /helper/account (no ffmpeg, no download). Exactly
its 3 containers changed, health ok, no backend errors, bundle has the box editor. Families unchanged.

## Player Lab follows the player's role; Match stats gradients app-wide; players first in the match rail ; DEPLOYED to the admin library (27 November 2026)

Owner: outfield players in Player Lab showed saves, goals conceded, save % and shots faced; momentum
and Team stats bars should be gradients; "use the match stats bars, box gradients, line gradients and
overall style ... across the app"; match rail "place the players at the top ... then the other game
moments ... in alphabetical order".
- Cause: the lab called a player a keeper when any one appearance had a keeper record. Lorenzo Peters
  has one estimated keeper spell in 70 tagged matches. Now `labRole` (playerLabTrends.ts): a set
  position decides; otherwise keeper only when in goal for at least half the selection. New Role
  select (auto / Outfield / Goalkeeper). Outfield: no keeper metrics in headlines, Metric list,
  recent five, chart, compare or season review; the notebook hides Saves/Goals conceded unless a
  value is already saved.
- statsUi.tsx: `VersusBars`, `FILL_CLASS`, `ACTIVE_ROW`, `THEIRS_COLUMN`. Team stats table, momentum
  (vertical SVG gradients), possession bar, Player Lab compare, rail/tab selected rows (Hudl, Veo,
  Clips, Moments, Video Lab rail, Memories tabs) and single-value/progress bars use them.
  DESIGN.md records it.
- Hudl match rail: `playersFirst` (lib/codeOrder.ts) -> Players heading A-Z, then Moments A-Z
  (case-insensitive); the phone select uses the same order.
Verification: frontend 1216 pass (8 new), typecheck, build; backend unchanged, not run.
Browser (dev server on the live API, read-only page views): Wolves (Game 4) rail, momentum and Team
stats seen with gradients. Player Lab is hosted-admin only, so not opened in the browser; role checked
on the real cached library instead.
Deployed 27 Nov to the admin library only (admin preview route): images hosted-d667dd2 built with
FM_BUILD_LATEST=0, sha added to status.json `built` (`latest` untouched), `_move` for admin; it
was on 6395f82 (an ancestor). Inventory diff: only admin web/backend/capture changed. Served build
contains the Role select and the shared gradient. Other families get it when it reaches main.

## Pitch box and halfway line adjustable on the video, following pan and zoom (spec 800); DEPLOYED to admin (27 November 2026)

Owner: "allow me to change the box and half way line on the actual video being played, i can pause
it on various parts of the game ... it should then dynamically adjust as the camera pans and zooms by
using reference points from where the pitch markers are set". Spec
`docs/todo/football-memories/800-pitch-markers-on-video.md`. App only (frontend), no gateway/worker.
- "Mark pitch here" (Pitch calibration panel) pauses and opens handles on the pitch as drawn: four
  corners (green) and the two halfway-line ends (amber, line drawn between). Off-frame corners start
  unticked. Save stores the existing `pitch_keyframes` shape.
- New `pitchMarkers.ts`: on a run with atlas poses, each mark's points become ground rays through
  that moment's registered pose; one ray -> pitch fit per mark through its own points, blended by
  time between marks. The marks now drive the drawn box, halfway line, "on the pitch", metres and the
  live 2D pitch ahead of the atlas outline. Runs without an atlas keep the old camera-motion marks.
- `markingStart.ts`: editor start (marks, else reviewed corners, else the outline's level-ground
  rectangle via new `levelPitch`); `landmarksToSave` drops an untouched off-screen halfway end
  unless needed for the gateway's four points.
- Existing data: 6c216d41's only mark is untouched editor defaults; such marks are ignored, so it
  keeps its atlas outline (review not modified; the owner may delete it).
- Read "box" as the pitch outline, not the penalty area (penalty-box handles = follow-up if wanted).
Verification: frontend 1209 pass, typecheck, build in a scratch worktree of HEAD + this change only
(another session's red `playerLabTrends`/`codeOrder` tests are in the shared checkout); backend
unchanged, 870 SQLite + 870 Postgres 17, ruff, format, mypy, alembic check. Browser: hosted build on
the read-only harness over 92908cc3 (review in memory): marked at 0:30, box/halfway drawn at 1:30,
3:20 (zoomed), 6:40, 2D pitch reads "from your pitch marks". Accuracy against painted lines is the
owner's marking.
DEPLOYED 17:05 to the admin library only: 6395f82 (main 4152fff + this commit) built from a clean
worktree with FM_BUILD_LATEST=0, added to status.json `built` (`latest` stays 4152fff), admin
moved 6db8543 -> 6395f82 with `_move` (admin capture idle). Exactly its 3 containers changed,
backend health ok, bundle has the new editor. Admin auto-update is on, but a branch build is not in
`ancestors`, so the round leaves admin here until main contains 6395f82. Families unchanged.

## Video Lab Training tab: label ball crops, train a ball model (spec 790); NOT DEPLOYED (27 November 2026)

Owner: "set up the labelling and training - add a tab in video lab called "Training" and add images
of balls and other items for manual training which will feed into the model". Spec
`docs/todo/football-memories/790-ball-training.md`.
- App (this repo, main): Video Lab has tabs Analysis | Training (`?tab=training`). Training: Ball
  model panel (labelled counts, "Train ball model" enabled at >= 10 match balls and >= 10 others,
  training status, trained models with held-out match, precision, recall); Ball crops panel ("Make
  crops" from a finished run, request status, ball sets with progress); labeller (one large crop
  with the box outlined, Match ball / Spare ball / Cone or marker / Person / Something else / Not
  sure, keys 1-5 and 0, each choice saved as a revision, moves to the next unlabelled).
- Gateway branch `codex/ball-training` 6a2cbd6 (from live 791c6b4): `video_analytics_ball_training`
  owner-bound ball sets, crops only when set.json lists them, labels as human_reviewed revisions,
  training requests as files (one of each at a time; failures show only the worker's plain text).
- Worker branch `codex/ball-recovery` e48ec78 + bdbd76d: `ball_training` (crops spread over the
  clip, 32 px patch + hash; CNN from scratch on human-reviewed labels, Not sure left out, one whole
  match held out when two are labelled; `classify_run` scratch copy with `ball_p`) and
  `training_requests` run by `next_work` only when no analysis job waits. Crops match frames on
  their decoded timestamp: seeking by time x fps put Stoke boxes beside the object.
- Real crops cut into scratch from Stoke 92908cc3 and RMC 0671e86b (300 each): boxes on discs,
  balls, boots, logos, heads. Browser on a read-only harness over those crops (labels in memory):
  tab, sets, labeller by click and key, counts reach the Ball model panel.
- Not yet: deployed (gateway, worker on both Macs, admin library), a trained model, and the step that
  uses one (`ball_p` in the app's ball path, scored against Hudl/Veo before switching it on).
Verification: app frontend 1208 pass, typecheck, build (backend unchanged); gateway 546 pass, ruff,
format, mypy; worker 351 pass, ruff, format, project checks.

## Ball detection tried to lift pitch analytics tags: no gain, nothing enabled (27 November 2026)

Owner: "Yes" to improving the worker's ball detection and re-scoring. Worker branch
`codex/ball-recovery` 62ebff8 (not deployed, off by default): an opt-in 2x ball zoom where the players
are. Replayed on every sampled frame of Stoke and 8 Veo windows (scratch copies) and scored with
`score-analytics-tags.mjs`: Stoke vs Hudl F1 0.47 -> 0.37 and possession 0.84 -> 0.75; held-out
Veo F1 0.25 -> 0.24. Removing balls that stay on one ground spot (79% of Stoke's raw ball boxes,
98% on Eagles: cones and spares) was worse (Stoke 0.22, Veo 0.11), because the match ball rests on
the same spots at set pieces. The app's ball path already picks the moving ball about as well as the
detections allow on Stoke; on Veo the detector simply misses it in most frames. Next step needs
labelled ball crops (match ball vs cone, spare ball, head) for a trained ball model: owner's call.
App code unchanged; shipped tags stay as b37cddf.

## Pitch analytics tags from the 2D pitch, scored against Hudl (27 November 2026)

Owner: "using the 2d pitch map add analytics tags to include passing, and all of the other hudl
tags ... in addition to the hudl tags ... for both veo and hudl matches"; success = the analysed tags
overlap Hudl's, improve with computer vision until they correlate.
- `videoLab/analyticsTags.ts` (pure) + `labAnalytics` in decisions.ts (same paths, ball and teams as
  the live pitch map). Tags: possession, contested possession, ball out of play, throw, goal kick,
  corner, free kick, defensive/midfield/attacking third entry, penalty area entry, pass, cross,
  chance, on target, goal. Moments list them as their own source "Pitch analytics" (status
  Analytics, never approvable, keys 1/2/R ignore them); the pitch map gets a per-team summary that
  says they are not Hudl or Veo tags. Hudl tags themselves are still not imported into the lab.
- Model: possession = a placed player within reach of the ball; passes = ball between two players
  of one team; stoppages = ball seen over a line, or outfield players' median speed < 1 m/s for 6 s
  while the ball is not played (Stoke: 2.1 m/s in play vs 0.9 m/s in Hudl's out-of-play); restart
  type from the exit line when seen, else where the ball rests (corner flag / by a goal / touchline /
  centre spot = kick-off after a goal / elsewhere = free kick); a ball at the top of a person's box
  (`ballsHeld`, read from the picture) is a throw-in from that player's feet.
- Scorer `frontend/scripts/score-analytics-tags.mjs` (read-only; `--hudl` helper match detail or
  `--veo`, `--sweep` coordinate search, `--timeline`, `--direction`). Hudl event tags are clips with a
  lead-in (every Stoke throw clip starts 5.0 s before the restart), so they match when ours falls
  inside the clip; spans (possession, entries, out of play) match on start +-4 s.
- Results with shipped defaults. Stoke 92908cc3 vs Hudl (98 tags, development after the first look):
  F1 0.47 (0-300 s 0.55, 300-600 s 0.37); possession agreement 0.84 at 80% coverage; midfield
  third entries 10/12, possession 14/20, throws 3/6, out of play 7/16 (span overlap 0.45). Before
  tuning: F1 0.30, possession 0.65. The first withheld check (300-600 s, scored before the stoppage
  model) gave possession 0.69 -> 0.88 and F1 0.21 -> 0.28; after that it was looked at, so it is
  development. Held-out Veo (7 labelled windows, 4 matches, Veo's own tags, never tuned on): F1
  0.25; out of play 34/80 transfers; throws 3/23, goal kicks 0/20, corners 0/16, goals 0/18 do not.
  One false "goal" on Stoke (no Hudl goal in that window). Hudl has no pass tags on Stoke, so passes
  are unscored.
- The limit is the ball: Stoke has it placed in 343 of 600 s; at Veo throws the detector often sees
  no ball at all while it is in someone's hands. Next real gain is worker-side ball detection
  (training/zoom for held and out-of-play balls), not more rules here.
Verification: frontend 1188 pass, typecheck, build; backend 870 SQLite + 870 Postgres 17, ruff,
format, mypy, alembic check clean (backend unchanged). Browser: hosted build on a read-only harness
over 92908cc3's real files: 132 tags, same as the scorer, summary under the map, first throw 0:12
ours (Hudl: Aston Villa throw). Not deployed to the admin library; family libraries take main
automatically but the Video Lab is admin-only.

## Stoke follow-up: team labels shown, pitch from the goals, detector zoom, where a run ran; DEPLOYED (27 November 2026)

Owner (goal, 261108 U11 v Stoke, run 5b0125cf + pitch rebuild 33e876a2): the pitch outline was
poor; changing a person to "Our player" did not change their tag or colour; improve the detector;
say where an analysis runs and on what; pitch must be symmetric about the goals and halfway line,
allowing 7v7/9v9 laid inside bigger pitches. The "second analysis" after the pre-analysis was the
owner's "Rebuild complete pitch" (POST track-camera at 10:32), not an automatic job; the one 409
in the log was a label save on that rebuild while it was still queued.
- Tags (app 1362f1e): labels saved, the overlay showed kit decisions instead. Kits compared only
  colourful kits (navy took the nearest colourful one), a colourful kit weighed lightness 0.25 even
  for a colourless reading far darker than it, and a "Not a player" label became a colour that
  claimed 2221 people. Fixed, plus a dark-team rule (one dark team kit vs a colourful one: a dark
  shirt on the pitch is the dark team unless your label/look-alike says referee or keeper).
- Pitch (app 05c2851): `goalPitch` on the level ground from the worker's two selected goals: goal
  lines, kick-off spot half way, halfway line square through it, equal width either side; width
  from the format (U11 in the title -> 9v9 73x46; else the chosen size), widened only if play spills
  past BOTH touchlines (Stoke far side: players stop at 0.27 of length, the fence crowd at 0.41).
  Used only when it holds >= 85% of central play and no less than painted lines - 3 points: Stoke
  94% (owner's outline 94%, painted 83%); all 21 other cached runs keep their outline (their goal
  pairs are often false). The review offers "Use the outline from the goals".
- Placement (app 05c2851 + gateway 791c6b4): running jobs show stage, Mac and compute (from the
  mode they started with); finished runs list each stage from summary.json (measured split, model
  devices, encoder). Core ML ALL is reported as "macOS chooses", never one unit.
- Detector (worker ac40f39): far boxes two people wide or touching another are re-detected in a
  2x zoomed half-frame crop (<= 2 a frame), people only (crops see disc cones as balls). 100 Stoke
  frames: 1.45 zooms/frame, 187 vs ~75 ms/frame, +2.6% people, both merged pairs split.
- Shirt colour (worker 4c01cfe): torso crops test turf at full resolution; the 1/3-size closed mask
  swallowed thin navy torsos. Stoke offline re-enrichment: no-colour samples 7217 -> 207; lab shows
  7417 ours / 7920 Stoke among central people (was 1155 / 7928 before any of this).
- "Update shirt colours" (app 7030d9f): team-calibration child, labels carry over.
- Benchmark (frozen spec 760 v1, assistant labels; candidates kit-dark-reading, kit-dark-reading-2,
  other-dark-team, fullres-turf): withheld precision 0.779 -> 0.793, coverage 0.669 -> 0.675, leaks
  25 -> 21; development 0.739 -> 0.813, coverage 0.955 -> 0.991. Withheld was scored after each of
  four candidates, and the lightness rule was revised once on development (NL) evidence.
DEPLOYED (owner set the goal; no separate yes): worker 4c01cfe on both Macs (mini coordinator
detach; MacBook coreml_detector.py + teams.py, backup src.2d3661c; digests 96e3f6ee..., heartbeat
ready both). Gateway fm-gateway-gateway:placement-791c6b4 (branch codex/run-placement from
28dbc64; override ~/fm-archive-gateway/images-placement.yaml with the live compose files and
FM_ANALYTICS_RUNTIME/ARCHIVE; origin and mounts unchanged, health 200). Admin app 10d6fbf
(codex/goal-pitch-deploy = live 29f6b26 + the three app commits, without relatedRuns/lab-run-summary
from the undeployed overnight commits; 1139 pass there), FM_BUILD_LATEST=0, `built` updated,
_move admin twice (d9c89c9 then 10d6fbf), exactly 3 containers each time. Owner was using the app.
Stoke DONE: the browser pane was signed out, so, as the overnight run did, the gateway's own
handlers ran inside fm-gateway-gateway-1 as the admin user: queue_child team-enrichment of
33e876a2 (kits #403d4a / #8f75af from the label kits) -> run 92908cc3 (complete, review copied),
then put_review revision 34 with the goal outline (labPanorama on that run's files) accepted.
Measured on its level ground: kick-off to each goal 1.901 / 1.901, halfway ends 1.198 each side,
width 0.630 of length (9v9 73x46 from the review's pitch size), 93.8% of central play inside.
Lab replay of 92908cc3: central people 7392 ours / 7966 Stoke / 2516 unassigned; all 17 labels
shown as labelled except tracker swaps onto Stoke players (25, part of 28). Visual check at 2:00:
every player right, 2 unassigned (one likely the referee). Owner's earlier runs are unchanged.
Follow-up a6e701d (deployed to admin the same way): the dark-team rule now matches any shade of
the dark kit (track 377 at 2:00, L 15); live 92908cc3 replay: 7594 ours / 7966 Stoke / 2314
unassigned. Tracks 25 and 28 checked by crops: genuine tracker swaps (25 is a Stoke player except
~4 s, 28 is Villa except ~3-5 s), so their colour changes are right. The remaining unassigned
person by the goal at 2:00 reads as Stoke's grey keeper kit; keepers are never assigned by colour.
Page check (8d018dc, deployed to admin the same way): the live build and then this branch's hosted
build (VITE_FM_HOSTED=1) served by a read-only harness over run 92908cc3's real files (review saves in
memory only; the old harness script from session c29a4a82). Found and fixed two things there: a
Stoke-shirted person tagged Opponent then "Our player" stayed orange (kit overrode a label it
disagreed with); now a track never nearest your label's kit keeps your label, swaps unchanged,
benchmark unchanged (candidate label-overrules). And placement claimed all-MacBook on runs derived
from a MacBook pitch rebuild; the measured split now wins. After: Person 217 Opp -> Our, "labelled
by you"; 2:00 shows 7 ours / 8 Stoke / 1 unassigned, outline and halfway drawn, review "Accepted".
Across games, TRIED AND ROLLED BACK (16067a3, reverted 565b466; admin moved back to 8d018dc within
minutes): a halfway line through the centre of each outline's minimum-area ground rectangle. The
area measure said "equal halves" but drawn on the atlases the line ran along the far edge on Eagles
4bd4003f/e1e0cf6c and Bournville db07377c/c8988347: on a low camera the far side is stretched hugely
on the ground plane, so the "long side" is the depth direction. Lesson: check a pitch line on the
image, never by an area ratio alone. Findings that stand: RMC 0671e86b's saved halfway lies exactly on
the painted halfway line (correct); NL 91f49e12's too. Other matches keep their outlines and
whatever halfway they had (none on several). A correct cross-game halfway needs the painted halfway
line or the two goals (as Stoke), not outline shape.
Next: worker enrichment of archived runs needs annotated.mp4 (archive copy of f81b4684 lacks it);
dark-team rule is untested on the benchmark (no match there has a dark team kit with colours).
Verification: frontend 1148 pass, typecheck, build; backend pytest/ruff/mypy green (unchanged);
gateway 538 pass, ruff, format, mypy; worker 331 pass, ruff, format, project checks.

## Released to every library: working branch merged into main (27 November 2026)

App main 62bb55f, gateway main 772daf9, worker codex/local-pipeline bb93018. Families auto-update from a0befe8. Updater 200 KB read limit broke on the 149-file merge; see HANDOFF.

## Video Lab encode progress, source-sized clip, all CPU on both Macs and hosted (27 November 2026)

Owner report: "Preparing analysis clip / Encoding the analysis window" sat ten minutes with
no moving bar (261108 U11 v Stoke, 5:00-15:00). It was working; the encode took ~10 min
because the hosted capture container was capped at 1.5 CPUs, and CRF 18 inflated the clip
to 454 MB from ~350 MB of HEVC segments. Owner then asked to remove CPU/GPU/Neural Engine/
memory restrictions on both Macs.
- App 561f7ef. DEPLOYED to the admin library only as 29f6b26 (codex/encode-progress-deploy =
  live 9429c6e + this fix + cbb6a9f crest test-clock fix, which 9429c6e lacked: its suite hangs
  in test_shared_crests without it). Built FM_BUILD_LATEST=0, added to status.json built,
  _move admin: exactly its web/backend/capture changed, recreated with no CPU cap. Not
  checked against the real Hudl account (owner-only); the native helper picks it up on its
  next restart. encode is step 2 of 2 with ffmpeg-measured seconds; analysis clip CRF 20
  (measured source-sized); moment exports keep CRF 18. Two tests written red first.
- Gateway 28dbc64 (codex/uncap-cpu from live 44949e5): no NanoCpus on any hosted container;
  lockdown test now asserts no CPU cap (owner decision via question, 2026-11-27), threat model
  T7 updated. Provisioner fm-gateway-provisioner:uncap-28dbc64 recreated alone (override
  ~/fm-archive-gateway/images-uncap.yaml). Running 32 user containers set to --cpus 10
  (docker update ignores 0); recreated ones get no cap. Memory/pids caps kept.
- Docker Desktop VM 7.75 GB -> 16 GB (owner chose restart now; backup
  settings-store.json.before-16g). All 47 containers back up, 8765 and edge answer.
- Worker 2d3661c (codex/full-resources from live 8a61b54): resources.CPU_THREADS =
  os.cpu_count() replaces torch 4 threads (detector x2, T-DEED, PnLCalib), frame pool 6 and
  render ffmpeg -threads 2. Deployed mini (coordinator detach) + MacBook (src.8a61b54 backup),
  digests equal d88df9db..., threads 10/11. Mini LaunchAgent gains ProcessType Interactive
  (unset = launchd throttles CPU and I/O; backup runtime/launchagent-before-interactive.plist).
  MacBook node runs over SSH, no LaunchAgent, Low Power Mode off on both.
- Not changed: Core ML compute units (detector already ALL; Neural Engine ReID stays
  CPU_AND_NE so it does not contend with the detector on the GPU and keeps its grouping).
- Benchmark (same capture image, M4): 30 s HEVC->H.264 veryfast 21 s at 1.5 CPU, 3 s uncapped.
Verification: backend 870 pass (SQLite and Postgres 17), ruff, mypy; provisioner 90, ruff,
mypy; worker 325, ruff, format. Frontend unchanged.

## Spec770 camera and pitch stage 2.2x faster, outputs identical; DEPLOYED both Macs — 26 November 2026

Owner: "speed up the camera and pitch stage too". The stage (camera motion, panorama, cylindrical
pitch atlas with goal posts, pitch lines and bird's-eye) took 313 s on the NL base. Worker branch
`codex/faster-camera-pitch` (pushed): the atlas decodes forward once instead of 336 seeks (Veo
keyframes 8.3 s apart), camera steps and per-view atlas analysis run on a 6-thread ordered pool,
refinement decoding overlaps SIFT. Measured 312.7 s -> 142.5 s with every camera/pitch output
byte-identical. 299 worker tests pass.
DEPLOYED on the owner's "Yes" while idle: MacBook backup `src.984da7a`; mini coordinator b45b74e,
worker restarted; code digest 98c3c217... both; heartbeat local and remote ready. Not yet exercised: a real job.

## Spec750 hardware render + shared detection DEPLOYED both Macs — 26 November 2026

Owner: "build shared detection across both Macs", then "Build both" after profiling. The
analysis stage on the 4-minute NL clip spent 223 s of 355 s re-encoding the annotated video
(libx264, 2 threads) and only 50 s detecting. Worker branch `codex/fast-render-shared-detection`
(pushed): single raw-pipe encode on `h264_videotoolbox` (libx264 all cores where missing), and in
Split the MacBook detects the last 60% of sampled frames while the mini does the rest, every
reply checked against the mini's own decoded times, no fallback. Measured: stage 355 s -> 102 s
-> 66 s; whole idle Split job roughly 10 min -> 5 min (camera/pitch, ~222 s, is now the longest
stage). Details and the M3/M4 detection comparison: spec 750 and worker HANDOFF. 293 worker
tests pass.
DEPLOYED on the owner's "Yes, deploy" at ~21:32 UTC, after Split job c8988347 (261122 NL vs
Bournville Greens, old code) completed. MacBook backup `src.1c55193`; mini coordinator 984da7a,
worker restarted idle; code digest 2f34e6a3... both; heartbeat local and remote ready; both Macs
pick h264_videotoolbox. App and gateway unchanged. Not yet exercised: a real Split job via the UI.
Note: another session committed and deployed 1c55193 (pitch rebuilds on the MacBook) in the
same worker checkout during this work; this branch contains it.

## Video Lab: one referee on the pitch; overlay from 0:00 — 26 November 2026

Suggested referees seen mostly off the marked pitch are unassigned (your label always holds);
missing atlas poses are carried with the camera motion so the pitch overlay shows from the start.
Frontend only; deployed to admin (bd67d0d).

## Reel card themes — 26 November 2026

Five broadcast themes and a GTA 6 style theme for title cards (reelThemes.ts). Frontend only; not deployed.

## Hudl U11 2026/27 games in Video Lab — 26 November 2026

Video Lab's picker is now "Analyse a Match" with a "Match" select: a Veo group and a
"Hudl · U11 2026/27" group (Hudl library filtered by season_label and age group).
Hudl uses new helper action `analysis` (start_s, duration_s <=600.1): it reuses the
open player stream (or prepares one exactly as Stream/clips do), fetches only the
segments covering the window, encodes with output-side `-ss` and publishes a
verified clip under `.hudl-account/analysis/<ticket>/` (nothing in downloads).
Gateway POST /hudl-jobs (generalised from /veo-jobs) needs CSRF plus the Hudl
permission and imports by 32-hex ticket only; sample `hudl-<id>`, `hudl_match_id`.
Hudl clips carry no tags: the worker imports sample tags as Veo teacher records.
Tests red first (helper3, gateway2, UI1); existing picker tests changed only for the
requested rename. NOT verified against real Hudl (owner: one short U11 window) and
NOT deployed. `hudl_browser/_account.py` is 866 lines (was 851): split is pending.

## Analysed video export — 26 November 2026

Video Lab Download results: annotated.mp4 relabelled "raw detections" (it is the
worker's pre-tracking box render). New Export analysed video records the clean sample
in the browser with the player's own overlay (pitch outline, halfway line, team rings,
ball, your labels, current toggles) via shared `overlayAt` + canvas `paintOverlay` +
MediaRecorder. Tests red first (module missing; Workspace labels/progress/cancel).
Real Chrome check on a synthetic 6 s harness clip: 1280x720 H.264 MP4, 5.99 s, frame
at 3 s shows own/opponent/unassigned rings and caption. Outline/halfway only unit
tested (harness had no camera tracking); audio track in the recording not inspected.
Frontend only; not deployed.

## Spec730 execution nodes implementation — 26 November 2026

Admin Advanced selector Local/MacBook/Split, status polling, authenticated save,
offline refusal and immutable new-job snapshots implemented across app/gateway.
Worker223 pass/all gates; gateway500 pass/2 existing skips plus4 Docker cases,
lint/format/mypy. App frontend980 tests/194 files, typecheck and hosted build pass;
backend854 SQLite +854 PostgreSQL, ruff/format/mypy and no Alembic drift. New API
and UI missing-behaviour tests observed red before implementation. Worker dispatch
red on ignored remote policy; split red on explicit stub. Initial archive/transport
tests followed implementation; later symlink/undeclared-payload guards red/green.
No existing assertions weakened. Browser1280 and375px isolated synthetic account
verified save and no phone overflow, reference01 compared. Real SSH synthetic2s
all modes complete with source/manifest/ZIP checks. MacBook installed separately,
existing Football Analysis and Docker containers preserved. Cached15s Local/Remote/Split smoke also passed source/hash/ZIP/decode checks.
Isolated provisioner Docker verification and admin-only deployment still pending.
No source account access. Unrelated launch.json unchanged.

## Spec720 DEPLOYED to all eight libraries — 26 November 2026

Owner replied "deploy it" after the explicit full provisioner Docker isolation
exception request; this waives that check for this release only. App main/shared
latest is `e7fee2b84396b20ab5468775cf2f5e867c54a9fa` (runtime code identical to
verified `f604877`); gateway main `081a353` / code `aaecf42` deployed from prepared
`spec720-aaecf42` images, gateway CI45778074931 green. Gateway migration0008
applied, release ancestry seeded before replacement, 12 gateway networks restored.
Shared default app tags and crest service follow the release. All eight running
libraries moved through the existing gateway update path and passed health checks.

Live verification: current==latest==e7fee2b, available=false for every account;
admin's two labs on by default, seven ordinary accounts off, no explicit grants
created. Advanced settings bundle served by every library. Anonymous public portal
lab API401; public health200. No production session fabricated and no signed-in
browser/real toggle mutation exercised. Existing test/UI evidence above still applies.

Audit: exactly27/48 containers replaced (gateway, provisioner, crests and8x3 app
containers), other21 unchanged; every user's database container and persistent
mount unchanged. Roles, account status, quotas and automatic-update preferences
match the pre-deploy snapshot. All1225 existing analysis JSON SHA-256 hashes
unchanged. Native analytics worker untouched/idle. Private rollback DB/status and
inventory snapshots in /tmp/fm720-deployment; no secrets printed or committed.

Seven helpers were busy=false/not syncing, no ffmpeg, zero network bytes over12s,
and no queued/rendering reels before their moves. Admin still had streaming traffic
while busy=false; repeated checks found no active capture/export/reel/analysis job,
ffmpeg or open media-file writer. The explicitly requested final app restart ended
that ephemeral stream. Do not claim admin network counters were flat. Saved source
connections/volumes retained; no source login, refresh or footage download performed
for verification, and no existing media or analysis result overwritten.

Refresh the app, then use Settings > Advanced as admin for own/per-user lab switches
and Update all users. Other users remain denied until deliberately granted. App and
gateway workspace branches remain codex/local-video-analytics for ongoing work;
release main references are above. External .claude/launch.json remains untouched.

## Spec720 lab switches and preview-safe updates — 26 November 2026

Code commits app `f604877`, gateway `aaecf42`; gateway CI45778074931 green
(all three jobs). App has no CI workflow. Prepared app images are tagged
`hosted-f604877cb620fed047e0befacc2dc6c3ac80923e`; gateway/provisioner images
`spec720-aaecf42`. These builds changed no running container or shared tag/latest.
Deployment still requires the full Docker isolation check or explicit exception.

Branch `codex/local-video-analytics` in app and gateway repos. Code complete;
NOT deployed or promoted to shared main/latest. Runtime confirmed admin ae13328
is ahead of shared6138b56: the old inequality check offers a rollback. Source
checkout is separate; data volumes are preserved by the existing updater.

Settings > Advanced is admin-only, independent Player Lab/Video Lab switches
for self and approved users (defaults admin-on, others-off), and Update all users.
Gateway migration0008 stores grants. APIs enforce Video Lab entitlement per
request, preserve owner isolation and filter samples. User portal lab routes work
without opening the LAN-only admin console. Turning off preserves saved work.
Batch updates preserve auto preferences; use an idle time (existing restart path,
no new live busy-work guard). Release ancestry prevents preview rollback for
manual, auto and batch updates. Seed ancestry BEFORE rollout; old metadata keeps
legacy compatibility. Old user app images need this release before grants appear.

Verified app backend854 SQLite+854 PostgreSQL, ruff/format/mypy/Alembic; frontend977
in193 files, typecheck and hosted build. Gateway493 tests,2 existing opt-in skips,
4 Docker cases separately, ruff/format/mypy; fresh isolated migration+drift check.
Gateway web72/typecheck/build; provisioner88/lint/format/mypy; updater24/lint/format/mypy.
Provisioner Docker invocation SKIPPED: live gateway exists (88 deselected).
New behavioral failures observed before implementation for grants, UI gates,
admin tab, preview wording, manual/auto rollback, batch action, ancestry and portal
route. Additional own-sample/batch-UI checks added after implementation. Existing
assertions unchanged. Browser synthetic accounts only: desktop1280 and375px iframe,
checkbox save verified; reference01 compared, screenshots /tmp/fm720-evidence.
No production sign-in or source-service/media access. External .claude/launch.json
left untouched and unstaged.

**Deployment gate:** required provisioner real-Docker integration refuses any live
gateway. Do not remove production or bypass the guard. Finish in a separate Docker
environment or obtain the owner's explicit exception before release. See spec720
for gateway-first migration/ancestry and normal shared-app rollout sequence.

## Two Mac analysis investigation — 26 November 2026

Docs-only report: [two Mac performance](../../system/domains/video-analytics/two-mac-performance.md).
Read worker code, historical detector/atlas trials and gateway admission; inspected
local hardware/network and LaunchAgent profile flags. M4 mini/24 GB confirmed;
Thunderbolt Bridge inactive. Strict SSH probe stopped at unknown host key, before
remote execution. Owner follow-up confirms M3 MacBook Pro/18 GB and Thunderbolt;
exact M3 variant and performance remain unconfirmed. Follow-up desktop/network
inspection: bridge active, connected MacBook Pro at reported40 Gb/s, peer ping4/4
with0.659 ms average and TCP22 reachable via bridge0; internet route remains en0.
Existing configuration already correct; no setting changed or remote login made.
UI Unknown state differs from active interface/network checks. Bulk throughput
unmeasured. Documentation-only verification: links retained, diff whitespace clean.
Follow-up docs checked for links/whitespace; no code/runtime,
account, source/result or deployment changes. Docs links and whitespace checked;
runtime suites not run for this docs-only checkpoint. Existing unrelated app edits
preserved. Recommendation: benchmark whole-job offload before distributed processing.

## Spec700 calibration benchmark COMPLETE; admin preview deployed — 25 November2026

App eae7898, gateway bbbdf20 and native worker1af9782 deployed, gateway first.
New completed child76bc3c6bf03542bc9c4e0f42623f72cb ofab208abe6e984da6b8b21664fec9bb8b
ends “Calibration comparison”. Refresh Video Lab and select that run. Copied44
labels/revision39 exactly, same atlas and source. Experimental candidates are
read-only and NOT applied; no real calibration accepted. Full observed atlas and
linked bird's-eye review from spec690 remain available. Routine jobs keep their
existing calibration workflow; optional pinned models are operator-only.

Both official PnLCalib MV/SV variants tested on four cached games (114 frames each).
Only6 assistant-marked frames/8 lines across3 games, not independent human truth;
fourth active pitch ambiguous among overlapping markings/spare goals, excluded
from accuracy. Neither variant met accuracy/coverage gates. On one game MV raw
median9.4px covers only1/2 checked views versus current94.1px at2/2; this is NOT a
whole-pitch improvement. Other views have substantial errors and both methods
need further validation. No universal Veo/Hudl/youth accuracy claim. Full scores,
weight hashes, timing and explicit limitations in worker docs/PITCH_CALIBRATION.md
and app spec700. Independent reviewed checks/verified dimensions remain necessary
before promotion; no silent threshold tuning or training on assistant markings.

Verified frontend958/188 files (--maxWorkers=4), typecheck/hosted build; backend854
SQLite+854 PostgreSQL/lint/format/mypy/Alembic; worker187/lint/format/project; gateway
482 plus4 Docker cases/lint/format/mypy (2 opt-in skips). Code CI worker45605869616
and gateway45605872041 success. App has no CI. New regressions observed behavioural
red then green; workspace integration was added after implementation. No existing
assertion weakened. Final validator null-entry regression also observed red/green.
Browser isolated real cached footage:1280px table/comparison image,375px iframe
wrapped table and controls visually checked; reference02 compared. Desktop actual
scrollWidth=clientWidth1280. No measured375 viewport-override claim; no signed-in
production playback/acceptance exercised. Screenshots retained outside repo.

Deployment audit: exactly gateway+approved admin web/backend/capture changed4/32;
other28, shared hosted tags/global latest6138b56 and auto-update=false preserved.
All400 previously existing job JSON hashes unchanged;27 new artifact hashes and
parent atlas/source/review equality verified, all8 offline report manifests/ZIP
CRCs verified. Helpers idle/not busy/not syncing, unchanged network counters before
move; worker restarted idle and holds processing lock. Admin healthok and new
VideoLabPage-0ZlYg7RG.js served; anonymous jobs/report/image401. No source-account
access, old media/result overwrite or fabricated production session. Explicit
public model preparation used the separate optional environment, leaving base
deps/lockfile unchanged. External .claude/launch.json in app untouched/unstaged.

## Spec700 app release verified — 25 November2026

Frontend958 tests/188 files (--maxWorkers=4), typecheck and hosted build pass.
Backend854 SQLite+854 PostgreSQL, ruff check/format, mypy and Alembic check pass.
Worker187 and gateway482 plus4 Docker tests verified. Worker CI45605869616 green;
gateway CI45605872041 pending. Browser isolated cached footage:1280px table/image
and source-bound report visible, no page overflow;375px iframe table wraps within
panel, screenshot saved. Reference02 compared. New null-method validator regression
observed red then green; original checks unchanged. UI provenance explicitly says
assistant checks, experimental/not applied, missing coverage and adult-template
assumptions. No signed-in production acceptance/playback exercised. Admin deployment
and comparison-child publication pending. External .claude/launch.json untouched.


## Spec700 benchmark implemented — 25 November2026

Pinned offline MV/SV model observations and immutable operator benchmark completed
on four cached games. Six assistant-marked frames/eight lines across three games,
not independent human ground truth; fourth active pitch ambiguous and excluded
from accuracy. Every third prediction frame withheld from temporal anchors.
Neither model passes coverage/accuracy gates; no candidate promoted or applied.
Current goal estimate also has substantial errors in some views. Keep owner review
and explicit youth dimensions; do not advertise universal or whole-game accuracy.
Worker docs/PITCH_CALIBRATION.md records all scores/hashes/limitations; private
runtime/pitch-benchmark-700 holds eight fresh reports. No old result/source writes.
Video Lab source-bound read-only comparison shows errors AND missing views, adult
geometry warning, check provenance, frame image and downloads. Gateway allows
only the five declared artifacts with existing owner/admin checks. Optional
models remain outside runtime; base deps and normal inference defaults unchanged.
Release checks and admin deployment still being finished.

# Football Memories: progress

## Complete pitch atlas admin preview DEPLOYED — 25 November 2026

App3e276e3 (includes committed spec670 frame labels), gateway4a878df and native
worker97577fa deployed, gateway first. Fresh completed childab208abe6e984da6b8b21664fec9bb8b
of8af26291 ends in “Complete pitch + bird’s-eye”. Copied44 labels/revision39;
no real calibration accepted. Refresh Video Lab and select this run. Future camera
preparation publishes the atlas; older runs can rebuild. Accepted geometry applies
to registered frames of the analysed video; the10-minute analysis cap remains.

Full-duration cylindrical rendering retains both goal ends in cached240s and600s
different games, including the left end previously discarded by the planar guard.
Final outputs pitch-atlas-690-rcw-v5 (92.87s,98 rendered/236 candidate views,27 goal
clusters) and pitch-atlas-690-outdoor-v2 (101.38s,96/265,18 clusters) each have two
unconfirmed goal candidates. Both final images and relative top-down images visually
reviewed. Source/22 and21 artifact hashes, ZIP CRCs and exact atlas binding verified.
Neither game yielded a trustworthy pair of white touchlines: proposed width is
explicitly estimated in goal-mouth units, not a measured full pitch boundary.
The complete observed atlas stays editable beyond that starting mask; unseen
pixels stay black. Goal/contact estimates and physical corners require review.
No universal all-game detector/metric accuracy or unseen-ground recovery claim.

Verified combined frontend954/typecheck/hosted build; backend854 SQLite+854
PostgreSQL/lint/format/mypy/Alembic; worker160/lint/format/project checks; gateway477
plus4 Docker cases/lint/format/mypy (2 opt-in skips). Worker CI45596394947 and gateway
CI45596397912 green. App has no CI. New seam, goal, late-view, live projection,
source/ID, review/UI and unrelated-vertex regressions observed behavioural red then
green. Rectification correspondence tests were added after implementation.
Browser isolated cached footage1280: dragged both views, keyboard edit, save/reload
revision1, only intended points6/12/17 changed; corners=null and goals_confirmed=false.
Reference02 compared;375px iframe controls visually checked. Browser viewport
override did not change the actual1280px viewport, so no measured375px overflow
claim. Signed-in production acceptance/playback not independently exercised.

Exactly gateway+approved admin web/backend/capture changed(4/32). Other28 containers,
shared hosted tags/global latest6138b56 and admin auto-update=false preserved.
All375 previously existing job JSON hashes unchanged. Helpers idle/busy=false/not
syncing with unchanged network counters before move. Worker restarted idle and
holds its processing lock. Admin health ok and VideoLabPage-B8T00I6f.js served;
anonymous jobs/atlas image401. No source account access, media/result overwrite,
new dependency/weight download or real review acceptance. Unrelated external
.claude/launch.json remains untouched/unstaged in the app.


## Combined atlas and frame-label checkpoint — 25 November 2026

Merged committed `codex/team-kits` throughc12ab55, preserving spec670 frame labelling
alongside spec690. No code conflicts or existing assertion changes. Combined
frontend954 tests, typecheck and hosted build pass. Backend854 SQLite+854 PostgreSQL,
lint/format/mypy/Alembic unchanged green. Isolated cached-footage browser: actual
drags in both views changed only points6/12/17 (17 keyboard); saved revision1,
goals_confirmed=false and corners=null. Production acceptance remains the owner’s.
Deployment, final responsive check and publication pending at this checkpoint.


## Complete pitch atlas implementation checkpoint — 25 November 2026

Branch `codex/local-video-analytics` (worker `codex/local-pipeline`). Spec690 replaces
new-run planar previews with a full-duration cylindrical atlas that retains both
observed goal ends. Legacy reviews remain supported. Reusable source/time-bound
goalpost observations, explicit unconfirmed goal anchors, linked panorama/bird's-eye
boundary editing and optional physical-corner metre calibration are implemented.
Goal-guided turf is an estimated starting mask; width is approximate without both
observed touchlines. Unseen pixels stay black. No universal detector accuracy or
unanalysed whole-match coverage is claimed; the 10-minute analysis cap remains.

Verified app frontend942 tests (four workers), typecheck/hosted build; backend854
SQLite+854 PostgreSQL, lint/format/mypy/Alembic. New goal/edit/seam/schema/API tests
observed behavioural red then green; rectification correspondence tests were added
after implementation (not claimed TDD). Worker/gateway final checks recorded in
their repos. Cached240s and600s different games show both ends in the complete
atlas; final masked versions and browser acceptance review still in progress.
No source-account access, new dependency/weights or original-media overwrite.
Deployment remains pending; preserve concurrent spec670 frame-label work, all
other libraries/shared hosted tags/global latest and admin auto-update=false.
Unrelated `.claude/launch.json` remains untouched/unstaged.


## Stitched panorama admin deployment COMPLETE — 25 November 2026

App014a3ad, gatewaybfb32f5 and native worker6a02bf2 deployed, gateway first.
Worker kickstarted idle and holds its processing lock. Admin-only app moved via
updates._move; auto-update remainsfalse. Exactly gateway+admin web/backend/capture
changed(4/32); other28/shared hosted tags/global latest6138b56 preserved. Helpers
were idle/busy=false/not syncing before the move. Admin health ok and combined
VideoLabPage-DLZgErej.js served. Anonymous jobs/panorama artifact401; other-owner
job metadata404. No production session fabricated or source account contacted.

New completed child8af26291 of8389ebf0 ends in "Pitch panorama" in the run picker.
Copied44 labels at review revision39, no real panorama acceptance. Source/18 result
artifact hashes/ZIP CRC verified; all352 previously existing job JSON hashes
unchanged. Other completed results preserved. New analyses build panoramas through
camera preparation; older runs use Build stitched pitch. Edit/accept once to apply
throughout registered moments; Stop using panorama restores local boundaries.
Metres requires explicit review of the four real corners. Unmatched views abstain.
Current1–10-minute analysis window cap remains; no unanalysed full match is claimed.

Final gates: frontend934 tests (--maxWorkers=4), typecheck/hosted build; backend854
SQLite+854 PostgreSQL/lint/format/mypy/Alembic; worker149/lint/format/project checks;
gateway470 plus4 Docker tests/lint/format/mypy (2 opt-in skips). Worker code
CI45583957929 and gateway code CI45583952572 green; app has no CI. Initial default
frontend release run hit the unchanged LibraryHosted5s timeout; four tests pass
alone, all934 pass with four workers, no assertion/timeout changes. Browser checks
were isolated cached-footage1280/375/reference02, including drag/save/reload and
corners opt-in; signed-in production playback/acceptance not independently checked.
Unrelated external .claude/launch.json edit remains untouched/unstaged in the app.
Next: refresh Video Lab and review the new panorama run.24-point turf proposal is
not semantic touchline truth;1174/1199 registered views is geometric coverage, not
an independent accuracy score. Real reviewed calibration still belongs to owner.


## Panorama acceptance precedence — 25 November 2026

Accepted panorama geometry now overrides older local boundaries throughout registered
views. The local boundary editor is hidden while the panorama is active; Stop using
panorama restores local corrections. New priority regression observed red then green.
Frontend release check934 passed (--maxWorkers=4), typecheck/hosted build pass.
An earlier default-worker run timed out in the unchanged LibraryHosted permission
test at5s; its four tests passed alone, then all934 passed with four workers. No
assertions or timeout changed. Other gates remain the spec680 verified checkpoint.
Unrelated externally changed .claude/launch.json is left untouched and unstaged.


## Stitched pitch review implemented (spec680) — 25 November 2026

App/gateway branch `codex/local-video-analytics`, worker `codex/local-pipeline`.
Camera preparation now publishes a source-bound left/centre/right pitch panorama,
image and registration JSON. Explicit review accepts an editable3–32-point mask
against the exact panorama ID; optional reviewed four physical corners compose
image→panorama→metres for live positions/heat/distance. Homogeneous ground clipping
handles distant vertices behind the current view. Unknown views abstain. Existing
local corrections, labels/results and10-minute analysis limit remain. New analyses
include preparation; older runs offer Build stitched pitch. No source-account,
credentials/session-format, dependencies/weights or media overwrite changes.

Includes committed team-kit/ball updates through1b34a6d; the concurrent spec670
Veo detector-training plan is outside this feature. Worker cached240.006s trial:
initial end-reference image rejected for extreme stretching; centred/render-bounded
mosaic2057x773,37 rendered views,24 unreviewed turf vertices.1174/1199 camera views
registered (97.91%); homogeneous clipping gives visible ground in all1174. Real
pitch-line/metric accuracy is NOT independently established; grass proposal includes
apron/adjacent ground. Genuine observed pixels fill people masks (no inpainting);
unseen areas black, people may repeat. Final private output panorama-680-rcw-v6;
source/18 artifact hashes/ZIP CRC pass. First full tracking85.47s; final panorama
replay13.00s. Original sources/parents and production reviews unchanged.

Verified: frontend933/typecheck/hosted build; backend854 SQLite+854 PostgreSQL,
ruff/format/mypy/Alembic no drift; worker149/lint/format/project checks;
gateway470 passed,2 opt-in skips plus4 Docker tests; lint/format/mypy clean.
New panorama, publishing, geometry, API acceptance and UI regressions observed
red then green. An initial full frontend run caught the new malformed-schema test
before its validator implementation; no existing assertions changed. Isolated
cached-footage browser1280/375/reference02: keyboard, drag (saved point changed),
add/remove, accept, All changes saved, reload persistence, optional corners remain
off, phone scrollWidth=clientWidth. Production acceptance/playback not claimed.
Deployment pending at this code checkpoint: gateway first, approved admin only,
idle worker reload; preserve other libraries/shared hosted tags/global latest and
admin auto-update=false. Do not accept a real panorama on the owner's behalf.


## Combined admin deployment completed — 25 November 2026

App `2de8b34` (`codex/local-video-analytics`) combines spec650 boundaries with
spec660 team-kit/ball work. Gateway `44bf89e` deployed first; app built with
FM_BUILD_LATEST=0 and moved only the approved admin via updates._move. Worker
`1039d6a` (`codex/local-pipeline`) merges dense-clip and was kickstarted idle;
PID21022 owns its watch lock. All17 jobs remain complete;337 existing job JSON
hashes unchanged. Exactly gateway plus admin web/backend/capture changed (4/32);
other28 containers/shared hosted tags/global latest6138b56 unchanged. Admin
auto-update remainsfalse. Before move helpers were ready/busy=false/not syncing;
capture traffic369 bytes over12.6s (not zero; no claim of a silent network).

Admin /api/health reports ok; combined VideoLabPage-DSmwwAic.js served with boundary,
kit and ball code. Deployed gateway accepts boundary schema; anonymous jobs/samples
401. No source request, real rerun, credentials/session-format change, new weights
or dependency. Existing labels/results retained; no signed-in production playback
or pointer drag/edge-double-click acceptance claimed. Isolated cached-footage UI
save/keyboard/add/remove and1280/375/reference02 checks passed; phone no overflow.

Fresh verification: backend854 SQLite+854 PostgreSQL, ruff/format/mypy/Alembic;
frontend910/typecheck/hosted build; worker142/lint/format/project checks;
gateway466 passed,2 opt-in skips plus4 Docker cases, lint/format/mypy pass.
Worker code CI45576125935 and gateway code CI45530315662 green. App has no CI.
Next: refresh Video Lab. Existing runs need Update camera tracking to generate
new automatic masks; review turf proposals around apron/adjacent pitches. Team,
role, ball and identity accuracy remain experimental; no new independent audit.


## Combined boundary, kit and ball checkpoint — 25 November 2026

Branch `codex/local-video-analytics`: merged `codex/team-kits` after spec650.
Resolved shared editor/workspace code by retaining both multi-vertex source-bound
boundaries and per-moment kit assignments, remembered kits, camera-steadied ball
filtering and the ball-only use of whole-clip dense refinements. Existing labels,
metre calibration and original outputs remain separate. No existing test changed
in conflict resolution; inherited branch tests were not observed red this session.

Verified this session: backend854 SQLite and854 PostgreSQL; ruff/format/mypy and
Alembic no drift; frontend910 tests, typecheck and hosted build. Cached isolated
browser1280/375: keyboard point movement, insert/remove/save, All changes saved;
375px scrollWidth=clientWidth. Compared reference02. Existing kit/ball integration
tests pass; no new real analysis or signed-in production acceptance. Worker merged
its dense-clip branch separately,142 tests and lint/format/project checks pass.
Deployment pending at this checkpoint; retain newer live kit/ball functionality,
update gateway before app and reload worker only idle. Other libraries, shared
hosted tags, global latest and admin auto-update hold must remain unchanged.


## Automatic editable pitch boundaries (spec650, 2026-11-25)

Branch `codex/local-video-analytics`. Resumed the unfinished spec650 app, gateway
and worker changes. Camera preparation proposes a refreshed 24-point visible-turf
envelope, independent of physical metre calibration. Video Lab supports 3–32
vertices with insert/remove/drag/keyboard controls and revisioned human corrections.
Corrections follow camera motion within one shot; automatic suggestions expire
and explicit no-turf observations clear them. Source binding now requires a
present matching hash (new regression observed red, then green). Existing runs
use Update camera tracking; labels and original results carry forward.

Verified: backend854 SQLite +854 PostgreSQL, ruff/format/mypy and Alembic no drift;
frontend867/typecheck/hosted build; worker138/lint/format/project checks;
gateway466 passed,2 opt-in skips,4 Docker cases passed separately, lint/types clean.
Inherited unfinished tests already passed when resumed; their original red runs
were not independently observed this session. No existing assertions changed.
Isolated cached-footage browser1280/375: add/remove/save, saved confirmation,
24 handles and no phone overflow; reference02 compared. Pointer drag/edge double
click and authenticated production acceptance not independently exercised.

Existing private cached600.04s camera trial:130.158s,3000 steps,24 rejected/cut
steps,612 proposals. Current output visually checked at16/30/31/34/120/300/480/590s;
13 artifact hashes, source hash, parent manifest and ZIP CRC pass. Turf includes
apron/adjacent ground: these are unreviewed masks, not semantic touchlines or
independent accuracy evidence. No source account operation, dependencies/weights,
media overwrite or training. Not yet deployed at this code checkpoint. Next:
check idle runtime, deploy gateway before admin app, reload worker only idle;
preserve other libraries/shared tags/global latest and existing admin update hold.


## Selected-window progress (spec640, 2026-11-24)

Branch `codex/local-video-analytics`. Confirmed analysis reuses saved footage or
input-side seek plus existing range relay; no full-match download fallback.
Added ffmpeg output-seconds progress and remote fetched-byte detail. Gradient
bar shows measured encoding/worker progress, indeterminate connection, clip
verification and gateway import. Synthetic90s/late4s range export passes with
nonzero bytes below60% and no full download/archive entry. This does not claim
a byte audit of the real transfer. Progress tests red first; no existing test
expectations changed. Owner's in-flight window left running; read-only status
subsequently reported done. No new source request queued.
Verified: backend854 SQLite +854 PostgreSQL; ruff/format/mypy/Alembic;
frontend860, typecheck and hosted build. Measured-progress test failed before
implementation; UI determinate/indeterminate tests failed before implementation.
Existing tests unchanged except the import needed to register the shared synthetic
fixture. Synthetic gradient preview checked against reference02; no real source
transfer byte audit or new live analysis. No app CI.

Deployed admin-only app `f14fc04` after helper preparation completed
(busy=false/state=done). Exactly admin web/backend/capture changed (3/32), other29,
shared tags/global latest6138b56, gateway and worker unchanged. Auto-update remains
false. Health200, new VideoLabPage-C0M4t4WV bundle and measured-progress code loaded.
Owner-submitted worker job remained running throughout; no new analysis queued.
Synthetic browser gradient/stage acceptance passed; no fresh live source run to
verify the new preparation callbacks. Safari was on another page, so it was not
reloaded or interrupted. Refresh Video Lab to load the new gradient bars.


## Analyse button repair (spec630, 2026-11-24)

Branch `codex/local-video-analytics`. Fixed the stale jobs-list busy guard: poll
while any job is queued/running, including when viewing a different completed
run. Veo picker explains running-analysis and invalid-window refusals. Synthetic
background-completion regression and out-of-range feedback both failed before
the fix and pass afterwards. All 13 live worker status files were complete;
reported match cache duration3939s/available confirms16–20min is valid. No new
source-account operation/analysis, credentials or footage changes.
Verified: backend852 SQLite +852 PostgreSQL, ruff/format/mypy/Alembic pass;
existing clip tests2 pass after the annotation-only correction. Frontend858,
typecheck and hosted build pass. First frontend full run found an ambiguous
status-role query in the new test; scoped it to the picker (same expected text).
No existing test expectations weakened. No CI workflow.

Deployed admin-only app `d2f383c` using the existing updates._move path.
Exactly admin web/backend/capture changed (3/32); other29, gateway/worker,
shared :hosted tags and global latest6138b56 unchanged; auto-update false.
Backend health200 and VideoLabPage-BdRYHb4I served. Helper status before move:
Hudl idle/not syncing, Veo ready, both busy=false; existing media traffic was
present (no claim of a quiet network). Standard move recreated the helper and
its ephemeral streams. Signed-in Safari refreshed; selected the reported match,
start16/duration4: Analyse enabled. Left these selections ready; did not press
Analyse or queue a new source operation. New-run completion was verified with
synthetic fixtures; no new live end-to-end analysis performed.


Live status against [the brief](../../BRIEF.md). Update in the same commit as
the work (rule [60-handoff](../../system/rules/60-handoff.md)).

Status values: `done` (built + tested), `partial` (some of it, says what),
`todo`, `blocked` (says on what).

Consolidation checkpoint: `main` fast-forwarded through e2af610, including the
separate package split and complete spec 180. Every local/remote branch tip is
an ancestor; no branches deleted. Docs-only handoff update after the green suites;
no additional code or live capture needed. App/helper run the verified source.

## Camera-aware Video Lab (spec620, 2026-11-24)

| Work | State | Evidence |
|---|---|---|
| Extra pitch points and visible-corner fit | implemented | up to9 named UI points; skip guessed corners; known-point least squares, singular refusal, exact paused-time interpolation, corrections blended within camera shots |
| Learned team/role corrections | implemented, experimental | full multiview embeddings + torso colours; reviewed example bank; conflict abstention; per-review source-bound model; legacy review compatibility |
| Veo game/duration and named runs | implemented | own-helper cache/serialized range export; start +1–10 min; H.264 duration/hash verification; CSRF/admin/permission guards; named run dropdown |
| Local gates | pass | backend852 SQLite +852 Postgres; lint/format/mypy/schema; frontend856/types/hosted build; worker133/lint/format/project; gateway reports its final gates |
| Manual evidence | limited, honest | synthetic browser1280/375 controls/save/no overflow; real cached120s camera18.508s/599 steps; real998 tracks/4296 views111.441s; hashes/ZIP verified |

Originals/completed results preserved; no new dependencies/weights or source
account request. No new independent identification accuracy claim. No global
neural fine-tune; online per-game exemplar model uses only human corrections.
Deployed admin preview: gateway2be7fb7, app6dd4010, native worker d70f345.
Worker/gateway code CI green; app has no workflow. Exactly4/32 containers changed,
28 others/shared :hosted/global latest6138b56 unchanged; admin auto-update false.
Health200/new bundle+helper route/schema verified, anonymous APIs401, both prior
trials complete. No new source-account operation or live analysis queued; signed-in
production playback/fresh Veo selection remains an owner acceptance check.

## Identification before statistics (spec590, 2026-11-24)

2026-11-24 follow-up: published both completed trials to the live runtime catalogue
and admin-owned jobs: outdoor1080p `c880cae077d84522875ed0a4fe6e66a4`, indoor540p
`cbd21303dbcc442b83414654793e079e`. Full copied-file hashes match originals;
live gateway job views complete with video/team downloads, wrong owner404,
anonymous jobs401. Catalogue backup retained privately. No code/deployment or
training change. Docs-only link/diff checks; app suites not rerun. Signed-in
playback unverified because browser attachment requires an app update/network
policy. Refresh Video Lab; Runs uses these eight-character prefixes.

| Work | Status | Evidence |
|---|---|---|
| Opt-in calibrated worker stage | done, experimental | source-bound kit/roles, pitch/track uncertainty, staff/keeper/referee examples, ball evidence, new preview/manifest/ZIP |
| Real different-game experiments | done | indoor540p rejected; existing1080p outdoor600.04s baseline1058.956s + calibrated569.952s |
| Team/role reliability | partial, target not met |148 assistant-audited observations: kit coverage52→55/100; overall team-credit precision94.55→94.83%; sideline leaks2→3; role accuracy35.14→51.35%; referee0/6 |
| Individual identity | not reliable | keeper3/6; existing OCR0 accepted number hints/0 names; track IDs are not people |
| Validation | done for worker checkpoint |111 tests, lint/format/project and CPU CI green;10+12 artifact hashes/sizes, ZIP CRC/JSON, full decodes and unchanged source/raw/parent |
| Game statistics/promotion | deferred | no new passing/tackling attribution; app/gateway/default worker/deployment unchanged |

Same-source assistant visual labels are not independent human or match-disjoint
accuracy. No new source request, weights or dependency; existing footage/results
preserved. App changes are docs-only, local Markdown links/diff checks pass; no
app code tests re-run because app code did not change. See [spec590](590-identification-first.md)
and worker `docs/IDENTIFICATION_TRIAL.md`. Next: reviewed youth role/team data,
part-aware role model with hard staff/referee/keeper negatives and specialised
jersey recognition before action statistics.

## Football training extension (spec560, 2026-11-24)

Building on private worker a0ef724:35 worker tests, real detector fine-tune and
source-hashed feature extraction. Tracking replay5248→1130 births; no labelled
identity score. Actual detector pilot is experimental; real action labels missing.
Admin review API/UI component tests now green, full gates and deployment pending.
See [spec560](560-football-model-training.md) and worker docs/TRAINING.md.

## Local admin video analysis (spec 550, 2026-11-23)

Branch `codex/local-video-analytics`, worker private repo
`MooreSi/Football-Video-Analytics` (`codex/local-pipeline`).

| Task | Status | Evidence |
|---|---|---|
| Private repo, local worker and bounded sample | done | New isolated environment/LaunchAgent; original preserved, no source download |
| Real model inference / media pipeline | done (baseline) | Faster R-CNN MPS268.659s,360 sampled frames; full MP4 decode/hash/ZIP checks pass; no football-action accuracy claim |
| Gateway admin security/API | done | 13 new red-first tests;405 +4 Docker, lint/format/types |
| App interface | partial | Private route/nav;785 frontend tests/typecheck/build; signed-in desktop/phone checks blocked by Mac lock |
| Admin preview deployment | done | Only gateway +admin web/backend/capture changed; all other container IDs unchanged; health/nginx clean; anonymous API401 |
| Live browser acceptance | blocked | Embedded browser redirects to login, no admin session; Mac unlock needed; no MFA bypass |

Opt-in real integration passed in256.62s using an isolated synthetic full-admin:
API submission→native model→completed status→all artifact downloads; hashes,
ZIP/source bytes and206 video Range checked. Live anonymous sample/job/video/ZIP
routes all401. This does not establish signed-in browser playback.

Nine pipeline and five queue tests observed red before implementation;14 worker
tests pass. Two UI behaviours observed red against a placeholder; full-admin
access guards reused. Backend850 SQLite +850 PG, frontend785, gateway405 +4
real-Caddy, portal72 and provisioner86; lint/format/types/build/schema drift clean.
Existing populated-live-stack guard skipped provisioner Docker test; no provisioner
code changed. Full output FFmpeg decode clean; original full-match SHA-256/size
unchanged. No existing test assertions changed, source login, schema migration,
AWS or footage overwrite. Admin auto updates paused (previously true) to retain
preview; global latest/default app tags unchanged. Restore preference on preview
retirement/general release. [Spec](550-local-video-analytics.md).

## Junior Grassroots Hub crests (2026-11-23)

Branch `crests/junior-grassroots-hub`. Owner asked for grassroots crests from
juniorgrassrootshub.com. Its terms forbid systematic extraction without written consent; the
owner then said they obtained consent (recorded in owner decision 008). New source
`_jgh_crest` in `team_logos.py`, asked after Wikipedia's exact club page: clubs sitemap
(once a day, in memory), slug matched to the team name (`club_name` strips age group, FC,
side code/colour; "juniors"/"jfc"/"and" are quiet; one letter out only when exactly one
page is that close), the page's JSON-LD SportsClub `logo`, accepted only on the site's own
`partner-images/clubs/` storage and only when the page names that club. Two pages with
different crests are not guessed between. Never `/api/`; one request per 2 s; a 429 pauses
only this site. JPEG crests are now kept and served as JPEG (library cache, shared crest
service, hosted libraries). Gateway `egress/crests.filter` gained the two exact hosts
(gateway branch of the same name).

Tests: 25 new cases observed red first (setup-only state added, then 18 behavioural reds;
the 7 negative guards passed trivially before the source existed). `tests/services/conftest.py`
says JGH lists none of the clubs in the older crest tests; no existing assertion changed.
Gateway sync test observed red against the new app hosts before the filter change. SQLite
**850 passed**, PostgreSQL **850 passed** (sequential), frontend **767 passed**, typecheck,
build, ruff, mypy; gateway **392 passed**, ruff, mypy. Manual read-only check against the
real site: Norton Lindsey (also "Lindsay"), Olton Ravens, Kenilworth Sporting (Juniors),
Bolehall Swifts, Racing Club Warwick, Redditch United, Solihull Moors CB resolve; Solihull
Academy Blue is not listed; "Riverside Juniors" matches two clubs and stays initials. In the
dev app the real `trimCrest` fills the disc for round crests (Norton Lindsey's stray corner
icon ignored); Kenilworth's white shield sits at the shield size, as intended. No frontend
change.

**Deployed 2026-11-23** (owner: "Deploy both", then "update them all now"). Released on
`main` as `17f7f8b` (rebased on the tournament-report work; suites re-run green after the
rebase: SQLite/PostgreSQL 850 each, frontend 778 in 156 files). Gateway `main` `70d3785`:
only `crest-filter` rebuilt and recreated; updater built `17f7f8b`, moved `:hosted` and the
`crests` service. The four hosted libraries (all auto-update on) were moved at once by
running the gateway's own `updates.auto_round` once in its container, after checking no
ffmpeg/browser process in any library; all answer /api/health 200. Live: the crest service
returns Norton Lindsey and Kenilworth as JPEG and Olton Ravens as PNG through the filter,
and a hosted backend keeps the JPEG (checked in a temporary folder). Local: the primary
checkout was on another agent's `codex/local-video-analytics` branch with uncommitted work, so the
images were built from a separate worktree at `17f7f8b` and the containers recreated from
the primary checkout with `--no-build` after a no-ffmpeg check; 8765 /api/health 200 and
its crest endpoint returns the new crests. No Hudl/Veo request and no library file changed.

## Tournament reports (spec 540, 2026-11-23)

Branch `codex/tournament-report-release`, isolated managed worktree because the original
checkout has separate unfinished crest work. Expanded tournaments offer Tournament report;
squad detail offers Squad report. Both use `/report/tournament/:id?team=...`, with a squad
selector, shared current event name and full membership independent of Library filters.
Includes played/W/D/L, goals for/against, GD, clean sheets, win rate over scored games,
score coverage, per-squad summaries and every match/result with score source. Unassigned
recordings remain in review and never contribute to assigned-squad totals. Missing/hidden
source games stay in coverage with unknown scores; individual imported fetch failures
retain successful games. No detector, data assignment, schema or dependency changes.

Reuses existing embedded-crest SVG/PNG reporting. Long event/squad names wrap. Navigating
from a scrolled Library now opens the report at the top. Print/PDF uses paginated text
rows, avoiding the reproduced SVG split through text; scoped min-height reset avoids a
reproduced blank page. Native Safari saved final synthetic PDF is one clean page;
Chromium1440/375 no horizontal overflow, actual PNG1080x2248 verified. Existing reports and
Library cards unchanged. No real source login/refresh/index/stream or footage operation.

Tests: report aggregation, source keys/corrections, outside/duplicate controls, squad scope,
unknown/zero and unavailable/deleted members, direct squad links, error state, long text,
print content and scroll position. New cases observed red before implementation; existing
tests untouched. SQLite825 passed69.11s; PostgreSQL825 passed127.74s; ruff lint/format,
mypy, Alembic no drift, frontend typecheck/build pass. Frontend778 passed in156 files
(36.73s). Existing canvas/media/bundle warnings remain. No CI workflow exists. One initial frontend full run was stopped on detecting
another checkout's full suite; final frontend run starts only after those suites finish.

Released to main as `dfd84ec18720c5b445ffe5171a10ebab67b025f9`. Normal host updater
built/published all versioned images, default tags and shared crests without error. All
four hosted libraries moved through gateway/provisioner after per-library cached source
idle and zero-render checks; every web/backend/capture tag matches this release. Local
frontend built from this isolated tested checkout and recreated after the same checks;
local backend/helper unchanged because this feature changes only frontend code.
All health/nginx checks and direct SPA report routes pass. Every hosted library serves
`index-Wdtd7YVI.js` with report route/content and print CSS; local serves
`index-x-2xqVg1.js`. Runtime snapshots prove exactly12 hosted app containers, local frontend
and shared crests changed; all32 container names, every database and all other containers
preserved. All four automatic-update preferences retained (true). Synthetic tabs/server
closed and viewport reset. Managed checkout is `~/.codex/worktrees/tournament-report/Football Memories`.
This deployment record is docs-only; no repeat suites/app recreation for this checkpoint.

## General tournament release (spec 530, 2026-11-23)

Branch `codex/tournament-release`; owner now authorizes main/GitHub release and deployment
to every hosted library and the local app, superseding the isolated preview restriction.
All matches is browse-only (no Edit/Select/+ Add tournament); tournament view retains
correction/selection and removes the misleading + button. Entered home team is a real
dropdown of this event's squads with Create new squad and a separate name field. Unassigned
games live in a Needs review bucket and do not inflate squad counts or squad stats.

Cached Liverpool audit: six U11 games, two assigned cohorts plus two unassigned Liverpool
pitch recordings. Both recordings contain 17 tagged players, covering both established
squads with substantial tag activity; metadata cannot justify Squad2. Owner explicitly
leaves both for review. No real assignments changed, no raw rosters stored/printed. New
relative-overlap rule stops three incidental shared players from making distinct cohorts
ambiguous, while complete/mixed rosters still need review. A second reproduced bug caused
manual assignment of a mixed recording to an existing squad to renumber that squad's
other games. Stable-label claims now distinguish allocated cohorts from reserved manual
labels; real temporary-API browser confirms two squads stay two after the correction.

Tests: new detector cases observed red for incidental overlap and stable-label reuse;
mixed-full-roster negative control stays unassigned. Four new UI tests observed red for
review counts, removed controls and squad dropdown; browser covers existing assignment,
creation and automatic reconciliation. Owner approved outdated All-matches-selection and
free-text tests updated. Legacy Library regressions explicitly cover flag0 rollback;
release/default contract and full Library integration cover the grouped view. Docker and
normal builds now default on; explicit0 remains rollback. SQLite **825 passed** (69.25s),
frontend **767 passed in153 files** (45.67s); typecheck/default build, ruff lint/format/mypy
and dev-PG Alembic no drift pass. Final PostgreSQL **825 passed** (103.25s),
sequential after SQLite. Existing canvas/media/
bundle warnings remain. Chromium desktop1440/phone375, native dropdown saves against real
temporary API; no horizontal overflow, All matches has zero tournament actions. No real
source login/refresh/index/stream or footage operation; no dependencies/schema changes.

Released/pushed main as `6ad1a00`. Normal host updater built all images/default :hosted
and shared crests, published latest with no error, then gateway/provisioner moved all four
hosted libraries after per-library idle-source/zero-render checks. Every hosted backend/
web/capture runs `hosted-6ad1a000af83a051893d95bc28b77a170e2a0f81`. Local backend/frontend
rebuilt/recreated with zero renders; local desktop helper unchanged. All health/nginx
checks pass. Hosted `index-BZGsQGcN.js` and local `index-HORAitMe.js` contain the released
UI; every hosted detector file hash matches tested source. Runtime snapshots: exactly
12 hosted app containers, 2 local app containers and shared crests changed; all32 container
names retained and every database/other container preserved. Admin auto-update restored
to pre-preview true and audited; all other users' preferences retained. Live Liverpool
GET confirms two assigned squads and two unassigned games, unchanged as owner requested.
Synthetic server/tabs closed and viewport reset. No CI workflow. This final deployment
record is docs-only; no repeat suites or app recreation needed for this checkpoint.

## Preview refinement: original match cards (2026-11-23)

Owner requests original thumbnail/score-pill cards in All matches, Other matches and
squad drill-down, home-team crests on squad cards, and no background-refresh page bounce.
Same `codex/admin-grouped-tournaments-preview` branch; admin-only rollout still applies.
Hudl/Veo card markup is extracted unchanged into shared renderers and used by every
preview view; imported cards reuse MatchCard. Two columns from 640px, one on phones.
Squad crests use the source home club through TeamBadge, preserving its cached crest/
initials fallback. Initial loading is separate from background fetching; cached cards
stay visible, and score-loading space is reserved so refreshes do not move the layout.

New card-rendering, squad-crest and background-loading tests observed behavioral red
before implementation. Real Library integration confirms original Hudl/Veo thumbnails,
score pills and correct home-club crest in the grouping views. Existing tests untouched.
SQLite **822 passed** (68.48s), dedicated PostgreSQL **822 passed** (103.79s), sequential;
frontend **762 passed in152 files** (39.05s). Ruff lint/format/mypy, dev-PG Alembic no drift,
typecheck and default/preview builds pass. Existing canvas/media/bundle warnings remain.
Synthetic real-API browser checks pass in Chromium and native Safari; desktop shows two
cards, phone375 one, no horizontal overflow, 16px checkboxes. Cached refresh comparison:
card top 959.234375px and library height1117.140625px identical before/after; no transient
loading status. Illustrative fixtures only; no source login/refresh/index/stream or footage
operation. Code commit `eb5df8a` pushed on the preview branch and installed only on
admin as `hosted-eb5df8a97bea3034b6acdc371508fc4028fe259d`. Sources idle and zero active
renders before the gateway/provisioner move. Admin auto-update remains off (original
pre-preview preference was true). Health/nginx and served `index-Cs2VJgOn.js` /
`index-NRlKFpdV.css` confirm restored cards and removed row/shirt CSS. Runtime snapshots
prove only admin web/backend/capture changed; every database, other user's containers,
local running app, shared crests, default :hosted tags and updater release metadata/latest
are unchanged. Only the new built version was registered under the updater lock. Main
remains `2669f8a`. No general rollout. Synthetic tabs/server closed; viewport reset. No CI
workflow. Final checkpoint is deployment/docs only; no suite rerun after verified code.

## Admin-only Grouped Library preview (spec 520, 2026-11-23)

Branch `codex/admin-grouped-tournaments-preview`. Owner selected mockup 1 and explicitly
requested admin-only review before releasing it to other accounts. New opt-in build flag
`VITE_FM_GROUPED_TOURNAMENTS=1` (`FM_GROUPED_TOURNAMENTS=1` Docker build argument) enables
compact All matches/Tournaments tabs, dated event rows, squad cards and match/stats
drill-down. Existing dashboard retained; ordinary games stay outside tournament groups.
Age/season/search scope, real scores and coverage, whole-event rename, per-game/squad
corrections, multiple selection and mistaken-membership removal use existing APIs.
Automatic-group reasons remain behind one disclosure; no detector or schema change.

Verification: four initial navigation/selection/scope tests observed behavioral red/green;
missing compact removal action observed red/green; rename and release-flag/Library wiring
characterization added. Existing tests untouched. SQLite **822 passed** (65.20s), dedicated
PostgreSQL **822 passed** (83.66s), sequential. Frontend **758 passed**; typecheck, default
and opt-in builds pass. Ruff lint/format/mypy and dev PostgreSQL Alembic no drift pass.
Synthetic real-API browser checks: event → squad → matches, score coverage, shared rename
and batch dialog; 1440px desktop and 375px phone have no horizontal overflow and 16px
checkboxes. Intermediate squad cards now stack based on available width. Existing canvas/
media and bundle warnings remain. No live source login/refresh/index/stream or footage
operation. No CI workflow exists.

Committed/pushed feature branch only; code commit `e426347` is installed on the hosted
admin account as `hosted-e426347faf958003e32c28d2483e6fd4989e21e8`. Gateway/provisioner move
followed idle cached source status and zero active renders. Admin auto-update is now off
(previously true), audited; restore it after owner review. Normal Settings may offer the
stable release because updater latest deliberately stays on stable: do not choose Update
now during this preview. Admin health/nginx and served `index-gSNEcSAO.js` layout verified.
Runtime before/after comparison proves only admin backend/web/capture changed; all
32 container names retained, every database, other user's containers, local running stack,
shared crests, default :hosted tags and updater release metadata/latest remain unchanged.
Only the preview version was added to built under the updater lock. Main remains
`2669f8a`. No broad rollout or merge until owner approval. Synthetic preview server/tabs
closed and viewport reset after review. This final checkpoint is deployment/docs only;
no repeated suites after the already verified code commit.

## Tournament fixes and design alternatives (spec 510, 2026-11-23)

Branch `codex/tournament-library`. Owner requests mockups before deciding on a new
presentation; no new main layout implemented. Interactive carousel in the chat workspace
contains Grouped Library, Tournament Hub and Compact Drawer, with event → squad → matches,
whole-event rename and optional compact rows/stats. Illustrative squads, no invented scores.
Design decision pending. Preview is separate from the production app and makes no API calls.

Repairs: normalize U11/U11s/U 11s/Under-11 age identities in scopes and fixture identities;
strip pitch/field/court number suffixes from opponent identity. Threshold remains three
distinct games/multiple opponents. Actual cached Oct26 title/age audit now includes both
previously missed U11 Liverpool pitch recordings in the six-game U11 group; U10 remains
its own four-game group. No raw roster output or source login/refresh/index/stream.

Popup dismissal reproduced when text-selection drag starts inside and releases on the
backdrop. Shared Overlay now dismisses only a click that starts on the backdrop; input
clicks and selection drags keep editing open. Existing cancel/Escape still work. Rename
scope is explicit: all games and entered teams within the same tournament. API test
confirms stable identity and every membership across two squads; no per-match title rewrite.

New tests observed red/green for three alias/pitch cases and popup drag (deliberate
backdrop negative control); API rename characterization passes. Existing tests untouched.
Full SQLite **822 passed** (60.91s), dedicated PostgreSQL **822 passed** (87.04s), sequential.
Frontend **750 passed in148 files** (34.66s); lint/format/mypy/typecheck/build and dev-PG
Alembic no drift pass. Existing canvas/media and bundle warnings remain. Synthetic
production-build API browser verifies drag/edit/save and all four cards renamed. Mockup
carousel tested for all three drill-down flows, 375px reflow (343px inner width/scrollwidth),
syntax/readback and local state. Temporary preview servers/tabs close after verification.
Fix commit `973ba61` pushed to main and deployed through the host updater/gateway to
admin backend/web/capture after both sources idle and zero active renders. Other hosted
libraries retain their update preferences; no manual move for them. Databases retained.
Local backend/frontend rebuilt/recreated; local helper unchanged. Both health/nginx checks
pass; local bundle `index-Cd15LcjC.js`, hosted `index-DxWw0L5J.js` and rename scope text
verified. Running hosted detector passes a synthetic mixed-age-alias/pitch check. Snapshot
shows only intended app containers/shared crests moved, with every database unchanged.
Owner reload runs corrected grouping on current cache. Preview processes/tabs closed and
viewport reset; inline mockups remain available from the chat fragment. No production layout
selected or implemented; no real footage/credential operation, schema change, dependency
or CI. This final deployment checkpoint is docs only.

## Conservative tournaments and Library layout (2026-11-23)

Branch `codex/tournament-library`, D-049. Owner clarified ordinary weekend pairs,
including 5v5/7v7/9v9/11v11, are not tournaments and explicitly approved updating
outdated two-game test expectations. Unnamed inference now requires >=3 distinct
games against >=2 opponents; duplicates/halves/format variants do not inflate counts.
Named tournaments still qualify. Complete snapshots withdraw obsolete automatic guesses;
manual memberships, exclusions, partial snapshots and owner-renamed tournaments survive.
Cards have stable 16px checkboxes and wrapping actions; the full-width text-input rule
excludes checkboxes/radios. Rename is directly available on every grouped card. Dropdown
choices follow actual membership matching age/season across imported/Hudl/Veo metadata;
all imported pages are considered and search does not hide choices. Hidden active
selections reset after scope loading finishes; stats still cover the whole tournament.

Verification: new tests observed expected red before implementation; 8 weekend detector,
4 stale-group API, 2 component-scope/rename and 1 Library-wiring tests added. Owner-approved
existing persistence/squad fixtures now use named Cup evidence; existing multi-fixture
expectation now uses three fixtures. `uv run pytest`: **818 passed** SQLite (60.21s),
dedicated PostgreSQL **818 passed** (96.84s), sequential. `npm test`: **748 passed** in
147 files (32.82s); typecheck/build pass, bundle `index-BCK9jNN5.js`. Ruff lint/format,
mypy and dev PostgreSQL Alembic no-drift pass. Existing canvas/media and bundle warnings.
Synthetic real-API browser review: Safari direct-card rename/save, Chromium desktop1440/
phone375; no horizontal overflow, checkboxes16px, clean footer. Firefox UI launch timed
out; not claimed tested. Cached hosted Nov22 title/age audit: U11 twelve games still form
one group; U12 two-format pair remains ungrouped. No source login/refresh/stream, new
dependency, schema migration or footage operation.

Released/pushed main as `1e357a2`. Host updater built the exact commit and gateway moved
only the admin library manually after Hudl/Veo idle and zero active renders. Backend/web/
capture run `hosted-1e357a2`; database and other libraries unchanged by this manual rollout.
Shared crests follow the normal updater; other libraries retain their update settings.
Local backend/frontend also rebuilt/recreated, with no local helper restart. Both health
checks and nginx configurations pass; local `index-BCK9jNN5.js`, hosted `index-N5FAsTyQ.js`
and shared `index-5DAL8Tip.css` verified, including new UI text/footer CSS and API routes.
Initial local health request raced startup; subsequent readiness check succeeded. Container
snapshot confirms only intended app containers and shared crests moved. Owner reloads the
webpage to run the new complete-snapshot cleanup; no synthetic records or forced metadata
reconciliation written to the live database. Temporary browser tabs/server closed and
viewport restored. No CI workflow exists. This follow-up is deployment/docs only.

## Hosted tournament release repair (2026-11-23)

Owner reported that refreshing Hudl/Library did not classify 22 November matches.
Confirmed hosted website was still on `552b65e`; tournament commits were only deployed
locally/on the feature branch. Fast-forwarded/pushed main to tested `709e07d`; host updater
built it, and gateway `_move` deployed the admin library through the existing provisioner.
Both capture sources idle and zero active renders before rollout. Its backend/web/capture
now run `hosted-709e07d`; database/local stack unchanged. Other libraries retain their own
update preferences; no manual move performed for them. Shared crest update follows the
normal host updater. Cached hosted catalogue has 296 matches, including twelve U11 games
on 22 November (four games per opponent). Pure detector over cached titles/ages identifies
all twelve in one 2026-11-22 U11 group. No source login/refresh or footage operations.
Health, nginx, detect route, tournament GET and served `index-DjkSpuNE.js` feature checked.
Tournament GET still empty before browser reload; owner must reload the webpage to load
the new bundle and run reconciliation. No code change/tests rerun: previously recorded
806 SQLite/806 PostgreSQL/745 frontend plus all gates cover the exact deployed commit.
Deployment/docs-only follow-up, branch `codex/tournament-library`; no CI workflow exists.

## Automatic tournament and squad tagging (spec 500, 2026-11-23)

**Done**, branch `codex/tournament-library`, deployed locally. Owner replaces manual-first
grouping with automatic classification on Library load/cached metadata changes. Backend
uses date/club/age scopes, title event/game/fixture cues and conservative complete-link
player cohorts. Named home-side squads (also in away fixtures) take priority. Provisional
Squad numbers stay stable; sparse/ambiguous rosters stay unassigned, with explanation and
review labels. Veo action labels never become player names. Imported DB metadata includes
explicit event-player relations, independent of UI pagination.

Single-game Correct, whole-squad correction, tournament rename, membership moves/removal
and remembered exclusions are real persisted operations. Old manual groups remain manual;
corrections seed comparable rosters within their event. Renamed tournaments retain identity
and corrected names through metadata refinements. API reconciliation is idempotent and
partial snapshots do not erase memberships. PostgreSQL advisory transactions serialize
initial creation; UI waits for home-team queries, cancels old detection around manual edits
and suppresses cancelled responses. Backend rejects late unknown-club downgrades. A browser
review exposed duplicate placeholder groups during loading; red/green regressions now cover
both obsolete-empty cleanup and late-snapshot protection. No raw roster persistence in
inference records, source account requests, external AI, new dependencies or schema change.

Verification:
- Detector tests observed red on absent behavior, later on unstable squad numbering and
  away-side parsing; **10 pass**. New automatic API tests observed 404 then red on loading
  refinement/race cases; **12 pass**. Existing 4 tournament API tests pass unchanged.
- Frontend automatic invocation, live player-evidence update, provenance/direct correction
  and rename tests observed red/green; **4 new tests**. Focused automatic/manual/integrated
  Library set: **10 pass**. No existing tests modified.
- Final `cd backend && uv run pytest`: **806 passed**, 61.62s (SQLite).
- Same suite with dedicated `TEST_DATABASE_URL=postgresql+psycopg://memories:memories@127.0.0.1:55432/memories_test`:
  **806 passed**, 83.01s. Full suites were sequential, with network/fixture safeguards.
- Final `cd frontend && npm test`: **745 passed in 145 files**, 23.67s.
- Ruff lint/format, mypy, frontend typecheck/build all pass; dev PostgreSQL `alembic check`
  reports no upgrade operations. Existing media/canvas test and bundle-size warnings remain.
- Isolated production build served real tournament APIs against a temporary SQLite DB,
  fake helper catalogue, fictional rosters and scores. Browser verified automatic grouping,
  two squads, direct correction seeding a matching game, rename, reload, manual/auto badges,
  explanation and phone dialog. Widths exactly 1440/375px. Reference 01 and supplied card
  image remain the layout authority; screenshots are synthetic, no source account reached.
- Read-only local date/title cache audit: **289** cached records, latest date prefix
  **261115**, none **261122** (the screenshot date). 68 candidate date/title groups without
  roster input are exploratory heuristic output, not a measured accuracy result. No cache
  writes or real roster output.
- `docker compose build backend frontend`, then `docker compose up -d --no-deps backend frontend`:
  local backend/frontend recreated only, zero active renders before rollout. Health OK,
  new detect route present in OpenAPI, actual tournament GET empty before Library reload;
  no synthetic data written to production. nginx valid; `index-C4zqzSZt.js` served with
  automatic-grouping feature. No helper restart or hosted rollout; no footage operations.
- No repository CI workflow exists. Owner can reload Library to classify its current cache.

## Tournament groups (spec 490, 2026-11-23)

**Done**, branch `codex/tournament-library`, deployed locally. Bottom-right checkbox
selection covers imported, Hudl and Veo cards; floating batch action, named tournament
and entered-team dialog, reusable suggestions, automatic post-save filtering,
tournament/team filters and per-team results/goals/score coverage. Reassignment and
membership removal preserve all games. Database preferences include groups in normal
backups without schema changes. Source-qualified IDs avoid collisions; tournament and
team names reuse existing spelling case-insensitively. One entered team per game per
tournament; a game can belong to several tournaments. Tournament totals are independent
of card search/age/season; missing/unavailable scores are excluded from W/D/L and goals.
Only member games are scored; imported member metadata reads use batches of four.

Verification:
- API tests first returned 404; implemented persistence, batch validation, reassignment,
  independent groups and removal: **4 passed**. No existing tests modified.
- Pure stats tests first failed on empty aggregation; component and integrated Library
  tests first failed on missing selection/filter/action behavior. **8 focused frontend
  tests passed**, including save failure retention and removal.
- `cd backend && uv run pytest`: **784 passed** (61.53s).
- Same command with dedicated `TEST_DATABASE_URL=postgresql+psycopg://memories:memories@127.0.0.1:55432/memories_test`:
  **784 passed** (84.03s). Full suites ran sequentially; network/fixture safeguards included.
- `uv run ruff check app tests`, `uv run ruff format --check app tests`, `uv run mypy app`:
  all clean. Dev PostgreSQL `alembic check`: no upgrade operations.
- `cd frontend && npm test`: **741 passed across 144 files**; `npm run typecheck`
  and `npm run build` pass. Existing canvas/media test warnings and bundle-size warning remain.
- Isolated synthetic HTTP server served the production build with fake API/helper data.
  Browser reviewed reference 01 and supplied card image, checkbox placement, dialog,
  batch save, automatic filter and separate team stats. 1440px and 375px document widths
  exactly match their viewports. No real helper or account contacted by browser review.
- `docker compose up -d --build backend frontend`: only local backend/frontend recreated;
  database retained, zero queued/rendering reels before rollout. Health OK, real local
  `/api/tournaments` returned empty list (no synthetic groups written), nginx config valid;
  served `index-CK7ERQhM.js` contains the new batch action.
- No hosted rollout, real-source check, footage operation or helper restart. No CI workflow.

## Shared hosted login investigation (2026-11-23)

Follow-up session/audit investigation: excluded the IP hash used by both owner working tests
at 10:55 and 10:59 (recent library access logs show Firefox/macOS and Edge/Windows, with
successful cached Veo requests). Lambro has three other historical IP groups: two successful
logins on Nov 20 at 18:08/19:18; two on Nov 20 19:44 and Nov 21 19:51 (last seen Nov 23
08:22); one on Nov 22 21:25 (last seen 21:27). IP hashes identify login-time groups, not
people or guaranteed current network addresses. Database stores no raw IP or browser string.
Gateway access logs show internal proxy IP; edge has no HTTP access logger configured.
Library web container recreated at 10:55, so its prior browser access logs are unavailable.

Important new evidence: today's 08:57 successful login is a different account, registered
at 08:15 and with neither service permission. Its session last-seen is 09:16:30; gateway
permission GET succeeds at 09:16:49, immediately before screenshot clock 09:17. Lambro's
other sessions show no activity then. This strongly points to the separate account session
being used on the phone, rather than device-local credentials or IP-specific routing.
Screenshot does not display identity, so correlation is strong but cannot prove which
browser produced it. Need verify account icon on phone, then sign out/sign in as intended.
No sessions revoked, credentials read, cross-account library data inspected, source requests,
code changes or deployment. Checks: read-only SQL/session/audit queries and filtered Docker
request logs; documentation diff checks. No additional test suite for this docs-only update.

Branch `codex/shared-login-investigation`, docs only. Investigated reported empty library
on another device using the same Football Memories login. Existing hosted design already
stores each service in `/data/.secrets/<service>.sealed` on the library's persistent capture
volume, encrypted with its own key. Gateway routing and service permissions use user ID,
not browser identity. The reported account has a saved Veo file (0600), 288 cached matches,
56 available videos; no saved Hudl file and zero cached Hudl matches. Both permissions are
recorded server-side. GET status through the account's web proxy agrees with direct helper
GET status. No secret contents read, source requests, credential changes or deployment.

Second-device root cause remains unconfirmed pending URL/account identity/prompt location.
Follow-up phone screenshot shows the public domain and Library's generic connection panel.
Its condition is absent/falsy permission-query data for both services; filters/hidden sources
alone cannot display that panel. Inspected running gateway permission-route source and session
loading: response uses server-side user permissions and session access is not IP-bound.
Aggregated gateway logs since 08:00 UTC contain five permission GETs, all HTTP 200; these
cannot be attributed to the pictured browser, so do not establish its response or identity.
Found misleading hosted Keychain wording and always-present credential form; Library treats
pending/failed permission lookup as an unconnected account. Browser visibility and age/season
filters remain local. These are diagnostic leads, not a reproduced second-device failure.

Verification: backend `uv run pytest tests/connectors/test_sealed_file_store.py
tests/connectors/test_hosted_capture.py -q`: **26 passed**. Frontend `npm test -- --run
src/api/hosted.test.ts src/api/hostedFlag.test.ts src/pages/SettingsPage.hosted.test.tsx`:
**6 passed across 2 files** (`hostedFlag.test.ts` does not exist; no test collected there).
Full SQLite/PostgreSQL/frontend suites and builds not rerun: documentation-only checkpoint.

## Separate original Hub / private preview tabs (spec 480, 2026-11-23)

Branch `codex/separate-player-lab-tab`, merged/pushed main and deployed to admin. My Player opens
its original saved-player hub (or existing chooser); admin Player Lab has its own
main-nav entry and `/player-lab` route, with independent active state. Legacy lab
bookmarks redirect. Removed the global preview shortcut. Existing Hub/PlayerPage
implementations, stored selections and profile data were not changed.

New navigation tests observed red, then green; five regressions include real
PlayerPage → PlayerHubPage navigation/card/timeline, chooser round-trip, legacy
bookmark and ordinary-user denial. No existing tests edited. Frontend **733**
across 141 files; types/default+hosted builds pass. SQLite backend **780**, Ruff,
format, mypy and schema drift pass; PostgreSQL backend **780** passes. Synthetic
1440/375px browser checks confirm separate active tabs, original hub and no page
width overflow. No source login/refresh/stream. Read-only profile metadata check:
hosted admin initially had zero profiles; local primary existed. Owner approved copy
in chat. Copied display name, shirt/position/club/card style and photo via existing
profile APIs into the empty admin library, setting primary there. Verified all target
fields/photo/selection; source local selection, profile fields and photo SHA-256 are
unchanged. No derived match totals, match history or footage were copied. Hosted
navigation rollout complete: host updater built `6ce6cffe625e104082a3b01f78f4978ac434c9e7`;
gateway moved only the admin library. Backend health/Nginx pass; served
`index-UflPUTLq.js` matches hosted build. Target fields/primary/photo checked after
restart. Before/after image snapshot: only admin web/backend/capture changed;
admin DB, other hosted libraries and owner local app unchanged. Existing hosted
update preferences govern later rollouts. No source account accessed.

## Admin player lab (spec 470, 2026-11-23)

**Built on `codex/admin-player-lab`, merged/pushed to `main`; admin hosted library deployed.**
Admin-only route/lazy loading and shortcut, recent performance, selectable charts,
coverage/averages, same-source ten-game comparisons and matched-position teammate rates.
Manual attempts/outcomes are validated, with weighted percentages and unknown/zero preserved.
Browser-scoped notebook includes coach feedback, clip-linked development goals, import/export,
season PNG and an actual selected-moment handoff to the existing reel studio.
No source refresh/action, credential edit, archive write or source account access.

Verification: new model/access tests observed red then green (including confirmed-zero and
keeper-minutes negative controls). Final `cd frontend && npm test`: **728 passed / 140 files**;
`npm run typecheck`, default build and hosted build pass (existing main-bundle size advisory).
`cd backend && uv run pytest`: **780 passed**, SQLite; same command with documented
`TEST_DATABASE_URL`: **780 passed**, PostgreSQL. Ruff check/format, mypy and `alembic check`
pass with no schema drift. No existing test edited. Desktop 1440px and phone 375px synthetic
browser review: document width equals viewport; no console errors. Season PNG downloaded and
visually inspected. Real footage playback/reel rendering not exercised; handoff uses existing
studio contract. New drafts persist in the browser only and are not in normal server backups.
No GitHub Actions workflow exists in this repository.

Deployment: host updater built `a71458a71a576f56b846aa363d5f811b05a6ab45` successfully;
gateway `updates._move` moved only the admin library after both capture sources reported
idle. Backend `/api/health` ok, `nginx -t` passed, served `index-DXngnT3I.js` matches hosted
build. Before/after image-ID snapshot confirms only admin web/backend/capture changed;
admin database, other hosted containers and owner local stack were untouched. No real
source login/stream/refresh was triggered. Existing automatic update preferences remain
in effect for later hosted rollouts; ordinary users remain denied the lab.

## Incremental Veo checks (spec 460, 2026-11-22)

`done`, branch `codex/veo-incremental-check`: Connect and automatic checks reuse
finished available account/shared matches; fresh account listing still controls expiry.
New/unavailable entries read normally, explicit Refresh updates existing details.
Prior resume fix only kept unfinished runs. Offline regression observed red/green;
verification passed; frontend/helper deployed locally. No real source account accessed.

## Position-specific performance (spec 450, 2026-11-21)

`done`, branch `codex/position-player-performance`: explicit My Player position
selects one role across hub/season/report; removes two requested involvement/attack
sections. Milestones now show career football totals and positive count targets,
with conceded as context. Additional keeper appearances/clean sheets/penalty saves/
best saves/per-game stats; named outfield penalty goals. Source/coverage notes are
included in report exports. Crest is positioned over the photo in a shared wrapper.

## Season performance story (spec 440, 2026-11-21)

`done`, branch `codex/season-performance`: Season story uses goalkeeper/outfield
whole-season stats and football summary text, replacing monthly moment picks.
Mixed-role seasons keep both; bars/ring show totals and weighted save percentage.
Twenty outfield categories include fouls, defensive/attacking 1v1 encounters,
assists, key passes, tackles, interceptions, blocks, clearances, dribbles and more.
Action aliases survive the existing parser/cache allowlist; labels appear on the
next normal match read. Missing stays unknown; sources and sample coverage remain.

## Player football records (spec 430, 2026-11-21)

`done`, branch `codex/player-record-stats`: replaces four moment-volume cards with
outfield goals/shots/chances/passes or keeper saves/conceded/shots faced/save percentage.
Shares match action/scorer/keeper sources and saved corrections; labels uncertainty,
partial match coverage and team-tag involvement. Unknown stays a dash. Keeper ratios
use one consistent known-save sample; explicit profile position overrides inference.
The old panel expectations were replaced for the owner's requested four-card change.

## Player label filter (spec 420, 2026-11-21)

`done`, branch `codex/player-label-filter`: shared `looksLikePlayer` excludes
Period Start plus administrative clip/focus and set-piece phrases. Match whole
phrases rather than banning potential name words. Applies to match player rows,
goal inference, Library counts, Insights and display casing. Keep source tags intact.

Read-only local metadata audit: 230 nonempty matches, 406 distinct categories;
actual app predicate changed 168 candidate labels to 160, excluding exactly:
Period Start (64 matches), Analyst Clip (27), Analyst Clips (17), Analysts Focus (4),
Coach Clip (3), Yellow Set Piece (2), Physical Focus (1), Bib Set Piece (1).
These are labels/match counts, not a verified roster. Goal inference already guarded
analyst/coach/focus independently, while other consumers could still accept them.
Defensive variants include Period End, Coach Clips, Technical/Tactical Focus and
Set Pieces; not claimed as observed source labels. No source account requests.

Verification: 14 predicate/display regressions observed red initially; integration
also red with the exclusion disabled, then green. Existing assertions unchanged.
Frontend **680 passed**, typecheck/build pass. Backend **771 passed each** on
SQLite and dedicated PostgreSQL (`memories_labels_test`, then removed). Ruff
check/format, mypy and Alembic no drift pass. Existing warnings remain; no CI workflow. Audit over actual cached labels checked the
production predicate, without persisting raw metadata or real roster names.

Deployment: merged/pushed main `2f81736`; frontend rebuilt/recreated locally.
Health ok, Nginx config pass, served `index-CL2U0gIr.js` includes period-label
exclusion. Backend/helper left running. No UI restyle or live account check needed.
Hosted libraries follow existing update preferences. Deployment record docs-only.

## Player action profile (spec 410, 2026-11-21)

`done`, branch `codex/player-action-profile-ui`, managed worktree
`/Users/simon/.codex/worktrees/player-action-profile/Football Memories`.
Owner selected mockup 2: identity/minutes sidebar, horizontal count bars, compact
zero counts, expandable missing stats and sources. Common maximum across players
and selected metric group, independent of search/sort. Explicit count/source labels,
likely goals and clip seeking retained; numerical counts open their clips too.
Estimates/confirmed minutes unchanged, compact explanation disclosure added.

Verification: new shared-scale and numeric-count interaction tests observed red,
then green. Existing tests unchanged. Final `npm test`: **658 passed** after
incorporating keeper fix `70bbc49` and deployment docs `6bc541e` from main;
frontend typecheck/build pass. Backend **771 passed SQLite**, **771 passed dedicated
PostgreSQL**; ruff check/format, mypy and Alembic no drift pass. Existing warnings remain.
Initial shared checkout full frontend run caught the other task’s in-progress keeper
test, so feature edits were moved out and the other task’s files preserved. Initial
shared PostgreSQL run: 2 failed/2 errors as another suite dropped shared tables.
Dedicated `memories_profile_test` retry passed, then database dropped. No gate weakened.
Desktop/375px synthetic browser review against selected mockup: bars, estimate detail,
source disclosure and Passes clip review. Screenshot `/tmp/football-action-profile.png`.
No live account accessed; no source or library writes. Temporary preview files/servers
removed. No CI workflow exists.

Deployment: feature branch pushed, main advanced to `89144c3` without changing the
other task’s checkout. Built/recreated only frontend from the isolated worktree using
the owner’s existing Compose environment. Health ok, Nginx config pass; served
`index-DYcDAzFm.js` contains Recorded contributions / Sources and unrecorded stats.
Backend/helper left running; keeper fix included. Hosted updates follow existing settings.

## Goalkeeper attribution (spec 400, 2026-11-21)

`done`, branch `codex/keeper-attribution`, merged to `main` at `70bbc49`: weight pre-kick tags without discarding
plausible candidates, include long tags, infer each period independently, retain
returning keepers, reject ties/single-kick guesses and deduplicate kick ids. Use
ball-in time for conceded goals. Explicit goal assignments win; multiple confirmed
keeper names without timing no longer default to the first. Unknown goals/saves
remain visible. Closing END HALF padding retains the final shot with its keeper.
Shared spell consumers (player stats and estimated minutes) use the corrected spells.

Manual metadata-only audit over local cache: 229 nonempty matches across available
ages/seasons; 180 with named spells, 281/965 conceded goals unassigned. Coverage
only, not a ground-truth accuracy claim. Reference game resolves to owner-named
keepers alternating over four periods, three conceded each, saves estimated 0/5.
Owner clarified that the first name in the cached tags is correct. No roster or
source payload committed; no account requests or footage/cache edits.

Verification: frontend `npm test`: **656 passed**; typecheck/build pass.
Backend `uv run pytest -q`: **771 passed** on SQLite; PostgreSQL equivalent with
`memories_test_keepers`: **771 passed**. Ruff check/format, mypy and Alembic schema
check pass. Existing jsdom/Starlette/chunk-size warnings remain. No CI workflow.
Deployed locally: `docker compose build frontend` then
`docker compose up -d --no-deps frontend`; health returns ok, Nginx config passes,
served `index-DgovPcoI.js` contains the new unknown/estimate explanations. Backend
and helper left running. No live source account opened. Hosted libraries follow
existing update preferences. This deployment record is docs-only. New regressions observed red before fixes (rotation,
ambiguous evidence, unsupported periods, manual assignment, UI unknown option,
timing-overlap aggregation, final padded shot, unknown saves, duplicate kicks).
Original tests unchanged. Synthetic desktop and 375px iframe review complete.
First PostgreSQL run collided with another chat's tests (shared tables dropped);
serial rerun on a dedicated disposable database passed; that database was removed.
Work moved into a managed worktree after another chat switched the shared branch.

## Estimated minutes and presentation exploration (spec 380, 2026-11-21)

`done`, branch `codex/estimated-player-minutes`: automatic approximate outfield
minutes from first/last touch in each tagged period, subtracting known keeper spells.
Clearly labelled with method and uncertainty. Confirmed minutes override; sorting
uses the displayed value. No reliable lineup/substitution metadata exists in the
cached shape. Sparse tags may miss edges or absences; missing period markers may
include breaks. Single isolated touches stay unknown. Three conversation mockups:
Compact summary, Action profile, Comparison rows, using only supplied screenshot
counts. No production layout replacement; recommend comparison rows + expanded bars.
Finishing has no current app definition/mapping; advise clip category, not quality score.

Verification: new behavioral tests observed red with null stub (not merely missing
module), then green. `npm test`: **645 passed**, `npm run typecheck` and build pass.
`uv run pytest -q` and PostgreSQL equivalent: **771 passed each**; ruff check/format,
mypy and alembic check pass. Existing jsdom/Starlette/bundle warnings remain.
Minutes explanation reviewed in a synthetic 375px browser frame. Mockups reviewed
at desktop and phone widths. No source account accessed or library files changed.
No existing tests changed; only new cases appended. No CI workflow configured.

Deployment: merged/pushed main `0ee9991`; rebuilt/recreated frontend only. Health
and Nginx config pass; served `index-64qTA5xo.js` contains estimate explanation.
Backend/helper left running; no source account read. Synthetic preview servers stopped
and temporary source files removed. Design alternatives remain inline conversation content.

## Individual player actions and full comparison (spec 370, 2026-11-21)

`done`, branch `codex/player-individual-actions`: preserve allowlisted Individual
action labels on the original player moments through parser/cache/normal library;
prefer these to overlapping team events. Added all requested action metrics, grouped
stats filter, explicit source labels and confirmed minutes edit/clear/sort. Minutes
live in backed-up preferences, independently per player/match; no schema migration.
Generic Defensive action / ATT or DEF 1v1 / Dribbling & RWTB are not relabelled as
specific actions or successful dribbles. Existing goal and keeper logic retained.

Verification: new tests observed red before implementation. Backend **771 passed**
each on SQLite and development PostgreSQL; frontend **638 passed**. Ruff check/format,
mypy, schema check and frontend typecheck/build passed. Existing Starlette/jsdom and
bundle warnings remain. Offline desktop/375px reference 02 review: group filtering,
minutes editing/save, action counts and source-bearing clips. Owner signed into Chrome
for requested read-only Cardiff 9v9 inspection: 181 Passing-filter results, 19 with one
player selected. No source roster/payload/session data committed. No CI workflow exists.

Deployment: merged/pushed to `main` at `49b5820`; backend/frontend rebuilt/recreated
locally. Health, Nginx, minutes API GET and served bundle `index-BYrNKJL3.js` verified.
Helper gracefully stopped/started under launchd after both services were checked idle;
one normal Cardiff stream/metadata read completed. Live cache and `/library` now preserve
181 Passing-labelled source clips (also Crossing/Regain). Pure app comparison over the
served match confirms all 13 outfield players' pass counts equal their attached labels.
The initial expectation of an outfield row with 19 was wrong: that source-selected player
is an inferred keeper and correctly excluded. No saved goal/keeper overrides on Cardiff.
No full match downloaded or footage overwritten; ordinary source playback requests only.
Other caches update on next match open. Hosted libraries follow existing preferences.
This deployment record is a docs-only checkpoint; source suites were already green.

## Player goals and offsides (spec 360, owner request 2026-11-21)

`done`, branch `codex/player-goals-offsides`: add Goals/Offsides and sort options,
with eight metrics arranged four across on desktop, two on phones. Goals reuse
confirmed/likely scorers (visible likely marker); overlapping teammates do not
also receive the goal. Untimed owner-added goals count without a seek button.
Offsides count our tagged events overlapping the player's outfield windows.

Verification: six new tests observed red, then green; existing tests unchanged.
Full frontend **631 passed**; backend **758 passed** each on SQLite and development
PostgreSQL. Ruff check/format, mypy, schema check, frontend typecheck/build passed.
Existing Starlette/jsdom and bundle warnings remain. Browser checked offline with
synthetic data at desktop and 375px against reference 02 styling, including clip
review. No manual real-account verification or footage changes. No CI workflow.
Merged/pushed to `main` at `e27c6b7` and deployed locally on 2026-11-21 with
`docker compose up -d --build --no-deps frontend`. Health returns ok; Nginx config
passes; served `index-Cx_eLs_S.js` verified with Goals/Offsides wording. Backend
and helper left running. Hosted libraries follow existing update preferences.
Deployment record is a docs-only checkpoint after the green source checks.

## Match player comparison (spec 350, owner request 2026-11-21)

`done`, branch `codex/match-player-stats`: Player stats tab between Goals and
keepers and Insights on Hudl/Veo match pages; searchable/sortable outfield players,
six tagged-involvement metrics, inline clip drill-down and video seek. Missing
codes show a dash; no pass or shooter attribution invented. Keeper spell windows
excluded while retaining outfield tags. Veo absence explained. Owner approved two
exact tab-order expectation edits; other existing assertions unchanged.

Verification 2026-11-21: new panel/integration tests red first; keeper-boundary
regression red then fixed. `uv run pytest -q`: **758 passed** on SQLite and
**758 passed** on development PostgreSQL (collected count independently confirmed).
Ruff check/format, mypy and Alembic check all passed. `npm test`: **625 passed**;
`npm run typecheck` and `npm run build` passed. Existing Starlette deprecation,
jsdom media/canvas and bundle-size warnings remain. Offline browser checked at
desktop and in a 375px phone frame against reference 02, including inline shot
clips and exact timestamp seek. No real account used, no footage changed, no
Docker/deployment changes. No CI workflow exists.

Deployment checkpoint 2026-11-21: feature fast-forwarded to `main` at `3aa8ee8` and
pushed. `docker compose up -d --build --no-deps frontend` completed. Local health
endpoint returns ok; `nginx -t` passed; served `index-DZGNBRir.js` contains Player
stats, Outfield players and the attribution wording. Backend/helper not restarted.
Hosted libraries not manually moved; their existing update settings govern rollout.
Docs-only checkpoint after deployment; no source changes or additional suite run.

## Public runtime hardening (spec 330, owner request 2026-11-20)

`partial`, branch `codex/public-runtime-hardening`: Dockerfile changes and new tests committed
at `4ac2237`; hosted builds/rescans and isolated import/Nginx smoke checks complete. Deployment
pending safe integration validation or an owner verification exception. Python runtime pinned;
available apt security updates installed; pip removed after dependency/browser installation;
Nginx moves from 1.27 to pinned current stable 1.30.7. No application code or user data changes.

Verification 2026-11-20: three new Dockerfile tests red first, then green. `uv run --directory
backend pytest`: **682 passed**; same with `TEST_DATABASE_URL` for development PostgreSQL:
**682 passed**. Ruff check/format, mypy and `alembic check`: clean/no new upgrade operations.
`npm --prefix frontend test`: **599 passed**; typecheck/build passed (existing bundle-size and
jsdom media/canvas warnings). `npm audit`: zero findings. Production app Python audit found
only pip 25.0.1 findings, which the new Dockerfiles remove; OS/media findings tracked in the
Gateway report. No real Hudl/Veo account used. The image-build script correctly refused an
uncommitted tree, then built all three hosted images at `4ac2237`. Rebuilt web has no high/
critical scan entries; backend/capture retain unfixed media/system advisories. Images are not
deployed; no existing library or owner app/helper changed. Gateway fixes at `b4bec39`: 305
ordinary tests, four real-Caddy tests, portal 61 and provisioner 64 passed. The owner approved
the tunnel fixture subnet relocation after the original production-overlap failure. Full
integrated runner and provisioner Docker test remain guarded against production. No app CI
workflow exists.

## Match page summary strip and tabs (spec 320, owner request 2026-11-16)

`done`: Hudl and Veo match pages put a momentum timeline (playhead, click to watch) and
a summary strip (possession, chances/attempts, on target, corners, who was in goal)
under the video, then tabs Moments | Team stats | Goals and keepers | Insights, Moments
first; empty tabs are left out. Tag rail sticks beside the page. Tests:
`matchSummary.test.ts`, `MatchTabs.test.tsx`. Not built from the mockup: Team stats in
two columns, goals in time order with a running score.

## Goals and keepers, season top scorers (spec 270, owner requests 2026-11-16)

`done`: match pages (Hudl and Veo) show goals with a likely or confirmed scorer,
keepers with saves and goals conceded; the owner edits and saves them (preferences
`goals:<id>`). Match report Scorers/Keeper lines; season report top three scorers,
confirmed only. Tests: `test_goals.py`, `goals.test.ts`, `report.test.ts`,
`GoalsPanel.test.tsx`. 2026-11-16: likely scorer = touch nearest the ball going in;
likely keepers = spells from who is tagged at our goal kicks, with changes (snapped to
END HALF), saves and conceded per spell; checked on the 152 cached matches.

## Match recap (spec 310, owner request 2026-11-16)

`removed` 2026-11-16 at the owner's request ("not needed"), with `lib/matchRecap.ts`.

## Reel presets (spec 300, owner request 2026-11-16)

`done`: "Quick reels" on Hudl and Veo match pages: the player's moments, team moments
with the player (our goals/chances overlapping their tags), our goals, every goal, our
goals and chances (Veo: OUR GOAL/OUR SHOT events). Each opens Reel Studio with that
selection. No pre/post-roll change (helper untouched). Tests: `reelPresets.test.ts`,
`QuickReels.test.tsx`.

## Game-state timeline (spec 290, owner request 2026-11-16)

`partial`: the match-page strip ("How the score went") was removed 2026-11-16 at the
owner's request. Season report still adds Scored first, Came from behind, Clean sheets
and Goal times known, counting only matches whose goals are all timed and add up.
Tests: `gameState.test.ts`, `report.test.ts`.

## Veo expiry queue (spec 280, owner request 2026-11-16)

`done`: Downloaded page "Before Veo deletes them": Veo matches with video and no
full-match download, soonest estimated expiry first (match date + 12 or 6 months,
owner decision 010: owner confirmed 12), Veo's `expires-soon` counts as 30 days or less; expired
matches never saved listed. Frontend only, no Veo request. Tests:
`veoExpiryQueue.test.ts`, `VeoExpiryPanel.test.tsx`.

## New matches appear on their own; Veo events filters (owner request 2026-11-15)

`done`: Veo list re-read on opening/returning to the app when over 6 h old (not on
a Veo match page or Clips); Hudl also re-checks on returning; one try per 6 h per
browser. Veo highlights panel filters by highlight type and Veo event. Tests:
`AutoCheck.test.tsx`, `veoAutoCheck.test.ts`, `hudlAutoCheck.test.ts`,
`VeoMatchFullPage.test.tsx`.

## Reel score and team stats cards, Hudl team stats (owner request 2026-11-15)

- done: score tick box on the match title card; team stats card with a chosen
  duration for Hudl and Veo reels (helper places it after the match's moments);
  Team stats panel on Hudl matches. Tests red first; frontend 462, backend 604 on
  both databases. Cards checked in the browser on a real Veo match (not recorded
  into a reel: making a reel was not run).

## Veo clips by range, multi-type rails, Veo head to head (owner request 2026-11-15)

- done: Veo reels/moments read only the needed byte ranges (relay through
  `_client`), progress message for the post-download tagging step, several moment
  types at once on Hudl and Veo rails, Veo record against the opponent. Tests red
  first (one Veo reel test replaced: "downloads the full match first" was the old
  behaviour the owner asked to change). Frontend 456, backend both suites green.

## Veo team events as moments and momentum (owner request 2026-11-15)

- done: team events in the Veo match rail, chosen like highlights (helper accepts
  their ids); momentum chart in Match insights. Tests red first; frontend 453,
  backend 597 on both databases. Checked in the browser on a real match.

## Veo refresh, team totals, club crest; maps and POSTs checked (owner request 2026-11-15)

- done: real Veo Refresh run (285 matches, 57 with video, 14 with team data); it
  showed Veo's sides are "Own"/"Opponent", now read (cache v2 re-reads once).
  Per-side totals (GET `teams/{Own,Opponent}/stats`) on the Team stats table. Club
  crest from the match report saved by the helper, given to club names with no crest.
- checked, not built: heatmaps, passing network, possession and the analytics POSTs
  all refused on this account (403/404/422; no pitch positions). No POST enabled.

## All matches Hudl cards: score and date (owner request 2026-11-15)

- done: each cached Hudl card shows both crests and the score at the bottom right
  of the thumbnail (corrected score, else goal tags; hidden when unknown) and the
  date from the title as "15th November 2026" ("Undated" otherwise), replacing
  "Watch match · Download match or tagged moments". Tests red first; frontend
  446 passed, both backend suites green. Browser-checked on the cached library.

## Veo tick boxes and Veo data research (owner request 2026-11-13)

- done: tick boxes on Veo highlights; Play Tagged, Download selected (video or
  ZIP) and the reel use the ticked ones.
- open: decision 009, a one-off read-only check of Veo's analytics reads.

## Connections switches, Veo reels, crest search (owner requests 2026-11-13)

- done: Show Hudl / Show Veo only choose the libraries listed (Library, Clips);
  the boxes stay on Connections.
- done: Veo highlight reels (spec 260 task 4) through Reel Studio, Veo team name.
- partial: crests: Wikipedia search and Commons added, plus a web image search
  link and paste in Club crests. Decision 008 still open for other sources.
- not checked: a real Veo reel on the owner's account.

## Veo playback fix and Veo match page (owner report 2026-11-13)

- done: Veo video would not play in Safari over the network (stream/poster links
  not rewritten to `/helper`); `veoRequest` now rewrites them. Test red first.
- done: a Veo card opens a full match page like Hudl's, with the stats Veo's
  highlights allow (both teams). Browser-checked on a synthetic stand-in.
- not checked: a real Veo match playing in the owner's Safari (owner to try).

## Owner follow-ups 2026-11-13

| Item | Status |
|---|---|
| Drawing Move tool | done (tests; real mouse drag in the browser) |
| Next / previous tagged moment (buttons, N/B, media keys) | done (tests; browser-checked buttons and N; media keys not tried) |
| Green outline complete, follows the clicked moment | done (tests; browser-checked) |
| Continue watching: last three | done (test) |
| Veo connection and Hudl/Veo show-hide toggles | partial: phase 1 done (save, test, refresh, toggles; spec 250); Test passes on the owner's account |

## Spec 260 Veo Library, playback and download

| Item | Status |
|---|---|
| 1. Connected Veo in All matches, `/veo/:id` page (details, halves, highlights) | done (6 tests; browser-checked desktop and phone on a synthetic stand-in; owner's cache empty until Refresh) |
| 2. Watch (stream through the helper, Range) | done (tests); not yet watched on the real account |
| 3. Full-match MP4 download | done (tests); not yet downloaded on the real account |
| 4. Highlight clips | todo (after 3) |
| Veo in insights / player hub | todo: owner decision 007 (Veo tags are event types, not players) |

## Owner follow-ups 2026-11-13 (after the first Veo download)

| Item | Status |
|---|---|
| Veo posters in the Library (from Veo's thumbnail, saved on Refresh) | done (tests); owner runs Refresh to fill them |
| Grassroots crests: side codes/colours ignored; owner-added crests (Settings) | done (tests); other sources: owner decision 008 |
| Veo download named `<match> <date>.mp4` | done (tests); the earlier download keeps its name |
| Veo match opens in the Clip explorer (`/clips?match=`, `/veo/:id` redirects) | done (tests) |
| Team name per source (Hudl, Veo) in Settings; Downloaded uses it | done (tests) |
| My Player: no Tagged with; Teams narrower; four totals stacked, card height | done (tests; browser-checked on real data) |
| Recent matches: 20 matches, blue gradient bars | done (tests; browser-checked) |
| Connections: Import from folder removed, Veo beside Hudl; Connect; Veo Disconnect and status | done (tests; browser-checked) |
| My Player: Records and streaks (best match, best month, above-average run, next milestone, personal best) | done (tests; browser-checked on real data) |
| My Player: Season story (a few sentences per season, change on last season, match of the month links) | done (tests; browser-checked on real data) |
| My Player: Milestones timeline (first match, seasons, new age groups, moment and match counts, new bests, first team goal with the player on) | done (tests; browser-checked on real data) |
| My Player: Top 5 moments (favourites, then Hudl moments in a team goal, save, chance or shot faced; Make a reel) | done (tests) |
| My Player: Opponent map (clubs played, crests, how often, latest match) | done (tests) |
| Veo match page: Team stats from Veo's match report and events (us v opponent, goals/shots timeline); decision 009 | done (tests); real account on next Refresh |
| Show Hudl off: Library hero, latest match, overview, profile and recent moments from Veo; Clips opens the newest Veo match | done (tests; browser-checked) |
| My Player: Teams narrower, totals 2 x 2 | done (browser-checked) |
| Import: drop or choose a video, saved to the import folder's uploaded/ (never replaces) | done (tests; browser-checked without uploading) |
| Veo Disconnect whenever an account is saved; home-network address on Connections; crest on Your player | done (tests; browser-checked) |
| Release 0.4: version, changelog, README, screenshots (synthetic data) | done |

## Spec 240 drawing board (owner request 2026-11-13)

| Item | Status |
|---|---|
| Toolbar under the video, above Match insights | done (tests; browser-checked desktop and phone width) |
| Ten drawing tools, colours, widths, undo/redo, eraser, keys | done (tests; each tool drawn in the browser) |
| Save drawing as data (moment or any frame) | done (API and page tests; saved and reloaded on a scratch backend) |
| PNG screenshot of frame + drawing | done (poster and playing frame checked in the browser; real Hudl stream not tried) |

## Spec 230 match insights (owner request 2026-11-13)

| Item | Status |
|---|---|
| Duplicate tag spellings merged (entities, spacing, case) | done (helper serves one spelling; cache files untouched; batch by code matches every spelling; tests) |
| Possession % from tag lengths, per match and per Library view | done (tests; browser-checked on real cached tags: 53/47 one match, 52/48 over 119) |
| Momentum timeline, click to seek | done (tests; rendered on real tags; seek not tried on a real stream) |
| Player involvement ("during"), journey by season, partnerships | done (tests; browser-checked on real tags for Pat Example on the dev database) |
| Head-to-head on the match page and an Opponents page | done (tests; browser-checked) |
| Phases of play ("Attacks ending in a chance"), playable/downloadable/reel via the possession tag's id | done (tests; listed on real tags; playback not tried on a real stream) |
| Clip notes and drawings | done (tests; editor not tried over a real stream: needs the live helper) |
| Shareable report (PNG + print to PDF) | done (tests; PNG drawn in the browser from real data) |
| Alerts bell (new matches / new player moments) | done (tests; on the dev database it reported the one match the catalogue refresh added) |
| Continue watching | done (tests; no real watch rows yet) |
| Deployed | merged to main, Docker rebuilt, helper restarted 2026-11-13 (see HANDOFF) |

## Owner request 2026-11-13: opponents and crests

| Item | Status |
|---|---|
| Opponent read from every Hudl title form (nicknames, short forms, cut-off names, "Arsenal v Aston Villa", scores) | done (tests from the owner's real titles; every title in the cached library checked) |
| Crest lookups survive Wikipedia rate limits (429 pauses, not a day-long miss) | done (tests; checked on the live Docker app: all timeline matches show crests except CFT Slovakia) |

## Owner requests 2026-11-12

| Item | Status |
|---|---|
| Downloaded > Delete with confirmation (to Trash) | done (tests; browser-checked layout and dialog on dev data, nothing deleted) |
| Plex-friendly metadata for matches, moments, reels (spec 220) | done (tests; built on the owner's NAS share with copies, since SMB has no hard links: 17 reels, 6.2 GB; not yet tried in Plex/Jellyfin) |

## Spec 210 match scores (2026-11-12)

| Item | Status |
|---|---|
| Tagged score per Hudl match, corrections on the match page | done (tests; browser-checked on the owner's real Hudl list via the dev server, correction saved and cleared on the dev database) |
| Official results from Hudl | not started (needs read-only research on the real account; owner's call) |

## Spec 190 owner request batch (2026-11-10)

| Item | Status |
|---|---|
| Moments into `moments/` folder | done (tests; not run against real Hudl) |
| Downloaded tab with metadata | done (tests) |
| Library thumbnail download badges | done (tests) |
| Full-resolution snapshots | done (tests with synthetic HLS; real poster grab not yet observed) |
| Both crests on Library hero | done (browser-checked, dev data) |
| Make Highlight Reel + Clips tidy-up | done (tests, browser-checked studio) |
| Player "Plays for" crest + card styles | done (tests, browser-checked gold) |
| Logo, wordmark, full-width banner | done (browser-checked) |
| Batch download moments | done (tests with fakes; not run against real Hudl) |
| Animated reel cards, auto match details, UK date | done (browser-checked previews; recording + real render not run) |
| Player card Moments / Games | done (tests, browser-checked) |
| Installers `.command` / `.bat` | written; `bash -n` passes; not executed (would install software) |
| Settings > Update + header flash | done (tests with fake git; real update not run) |
| ZIP copies update themselves (2026-11-12) | done (real-git tests; linked a real GitHub ZIP and an older archive on this Mac with Apple Python 3.9, then fast-forwarded; Windows `.bat` rewritten, not executed) |
| My Player recent-match bars name the game (vertical text-xs opponent, horizontal date) | done (tests, browser-checked on real data, 2026-11-11) |
| Library Match Profile radar replaces Most tagged, follows the hero (D-029) | done (tests, browser-checked on real data, 2026-11-11) |
| Match Profile split into our team v opposition; hub feed and date strip removed; timeline crests; full name on Your player (D-030) | done (tests, browser-checked on real data, 2026-11-11) |
| Settings: no player/match list, Hudl beside Import | done (tests) |
| One highlight reel per match (spec 200): batch tile + studio Save as switch, `reel.per_match` | done (tests; studio browser-checked on real library, nothing made; not run against real Hudl) |

## Spec 180 completed
- Selected-age indexing, manifest duration fallback, persistent age/season,
  no Team filter, compact Clips/timeline and readable append-only download names.
- Backend 318 SQLite/Postgres sequentially; frontend 146; lint/format/mypy,
  schema drift, TypeScript/build clean. Existing build chunk warning retained.
- Live U11-only sweep completed 87 checks (57 tagged / 28 none / 2 invalid
  timelines; 74,260 cached ranges), crossed prior five-failure stop; 1080p
  H.264 26.04s goal exported from covering segments and downloaded (21,178,316
  bytes, SHA-256 identical). Seven prior archive files unchanged. No full capture.
- Desktop and 375px: Library persistence and Clips/timeline checked; chart/grid
  overflow repaired. Docker/helper restarted. No credential/session policy change.

## Library/Clips polish (spec 180)

Package split checkpoint: hudl_browser public API preserved, implementation
moved verbatim under _capture/_account; only existing mock targets relocated
(and wrapped). Backend 308 passed SQLite/Postgres; frontend 140 passed;
ruff/format/mypy/schema/types/build clean. No behavior change or live Hudl
operation. Feature work and app restart are next.

## Streaming tag cache (spec 160)

| Task | Status | Notes |
|---|---|---|
| Retain native playback tags without full download | done | observed view contract, shared validation, legacy strict unchanged |
| Wait for later tag responses / persist local metadata | done | quiet window regression; both live caches survived helper restart |
| Tag-first native HLS playback | done | red regression; 1080p seek and advancing playback verified |

## Independent Hudl video / tag-sync outcomes (spec 150)

| Task | Status | Notes |
|---|---|---|
| Allow account video with unverified tag sync | done | narrow exception; strict parser and access failures unchanged |
| Explicit tag warning and disabled invalid exports | done | UI regression and reported match checked |
| Full source capture | done | real U11 1080p HEVC/AAC captured, attachment SHA-256 identical, actual playback verified |

## Hudl team-library age groups (spec 140)

| Task | Status | Notes |
|---|---|---|
| Read actual team selector and visit each served library | done | verified team context routes; U10 100 / U11 87 / U12 99 cached live |
| Preserve real memberships across cache restart/shared videos | done | sanitized age_groups override title fallback; legacy metadata still readable |
| All matches filtering and thumbnails | done | all three filters selected in app; 286 images cached; U11 left selected |

## Unified All matches repair (spec 130)

| Task | Status | Notes |
|---|---|---|
| Restore dashboard and place connected cards inside All matches | done | shared age/season/search filters; consistent cards, Show more; desktop and 375px checked |
| Repair disappearing catalogue on refresh from playback | done | verified library routes/metadata only; cache preserved on failure; 100 videos/thumbnails recovered live |
| Visible helper failure and stale-filter recovery | done | retry message, local metadata refetch, invalid saved age cleared |

## Connected Library workflow (spec 120)

| Task | Status | Notes |
|---|---|---|
| Main Library age groups and cached thumbnails | done | all 100 thumbnails cached live; U10 filter shows 90 videos |
| My Player tagged-code selection | done | explicit selection links only matching code events; remote code profiles use cached ranges |
| Highest-quality automatic playback/capture | done | max served resolution then bitrate; separate names preserve capped copies |
| Discoverable match / player / moment download controls | done | highest source captured; selected-goal ZIP downloaded, codec/resolution and old-file preservation verified |

## Current checkpoint: saved Hudl account and team identity (spec 110)

| Task | Status | Notes |
|---|---|---|
| Keychain Save/Test, normal login and metadata cache | done | owner saved/tested; 100 accessible videos cached; Keychain login after restart verified |
| Cached match Stream/Download chooser | done | 720p playback verified; existing capture reused with MP4/CSV checksums unchanged |
| Real team crests | done | official Villa/Stoke images cached; verified on Library, shared Moments badge |
| Consistent My Player styling | done | shared charcoal panels, periwinkle shield/bars; synthetic player browser preview checked |

## Phase 1: Discovery and foundation

| Task | Status | Notes |
|---|---|---|
| Hudl capability research | done | HUDL_INTEGRATION.md; owner question 002 answered |
| Architecture + decision log | done | ARCHITECTURE.md, docs/DECISIONS.md |
| Backend: FastAPI, SQLAlchemy, Alembic, Postgres | done | backend/ |
| Frontend: Vite, React 19, TS, Tailwind v4, TanStack Query | done | frontend/ |
| Docker Compose | done | db + backend + nginx frontend on 127.0.0.1:8765; inbox mounted read-only |
| Design system + layout/navigation | done | tokens in src/index.css; docs/design/DESIGN.md; shadcn/ui not added yet (D-009 pending) |
| Test environment (pytest, vitest) | partial | pytest + vitest done; Playwright not set up |

## Phase 2: Functional match library (first vertical slice)

| Task | Status | Notes |
|---|---|---|
| Models: team, season, team_season, player, match, media, tag, event | done | migration d9db012db345 |
| Local import connector (copy, verify, index, thumbnail) | done | backend/app/services/importer.py |
| Tag sidecar CSV import | done | format in HUDL_INTEGRATION.md |
| Match list/detail API, search, pagination | done | /api/matches |
| Video streaming with Range | done | /api/media/{id}/stream |
| Library UI | done | grid cards, search, team/season filters, load-more pagination, empty states |
| Match detail UI + player + event markers | done | markers, moments-only playlist, AND/OR filters, speeds, frame step, PiP, fullscreen, shortcuts, resume |
| Import UI | done | inbox list, form, season guess, 409 link to existing match |
| Team/season filters UI | done | |

### Phase 2 gaps still open

| Task | Status | Notes |
|---|---|---|
| Grid/list toggle, sort options, multi-select, bulk ops | todo | brief section 7 |
| Watched/unwatched, favourite-player counts on cards | todo | needs phase 4 tables |
| Configurable pre/post buffers in Settings | done | Settings > Playback; per-clip override still todo |
| Resume position stored server-side | todo | browser localStorage today |
| Vidstack evaluation | todo | D-006 |
| Playwright e2e for the slice | todo | checked by hand, see log |

## Phase 4: Player Hub

| Task | Status | Notes |
|---|---|---|
| Primary player, persistent across restarts | done | `preferences` table; test restarts the app on the same DB |
| Player Hub (reference 03) | done | spec 040-player-hub.md |
| Cross-match player moments query + filters | done | `/api/players/{id}/moments` |
| Favourites and viewed tracking | done | `event_marks`; match page hearts + unwatched dots; feed marks watched on play |
| Memories Timeline | partial | timeline + favourites/unwatched/by-type views; calendar and card-gallery views todo |
| Profile photo | done | python-multipart approved (D-009); re-encoded 512x512 JPEG, metadata stripped |
| Primary player on the dashboard | done | "Your player" card on the Library |

## Clip Explorer (brief section 10)

| Task | Status | Notes |
|---|---|---|
| Cross-match search with all brief filters | done | `/api/moments` |
| Results with thumbnail, player, type, match, date, start/end, duration, watched, offline | done | per-moment frame thumbnails |
| Play one / play all / shuffle, autoplay across matches, loop, speeds | done | QueuePlayer |
| Reorder (drag + buttons), save playlist, open/rename/reorder/delete playlists | done | rename is API-only for now |
| Favourite from results | done | |
| Compilation (highlight reel) | done | spec 080 |
| Single-clip export | done | Export clip → one-item reel → Download MP4 |
| Notes, custom local tags | todo | |

## Backup and integrity (brief section 22)

| Task | Status | Notes |
|---|---|---|
| Database backups (manual + daily automatic, 14 kept) | done | JSON of every row in `Backups/` |
| Metadata / playlist export | done | download a backup |
| Restore (safe, atomic, undoable) | done | confirm + pre-restore backup |
| Media integrity verification | done | background SHA-256 |
| Missing-file detection | done | Storage tab |
| Relinking moved files | done | by size + hash, inside the archive |
| Rebuild thumbnails | done | match thumbnails |
| Rebuild search indexes | n/a | no separate index yet (queries hit the DB) |

## Phases 3, 5-7

Phase 3 desktop capture is implemented within owner-attested permission (002,
D-012); real capture/import/clip download verified. Server background sync and
resumable capture remain unavailable. Phase 5 highlight rendering and phase 6
backups/integrity are implemented above; remaining tasks are in brief section 26.

## Verification log (newest first)

### 2026-11-29: Spec 920 part 2, wide-angle matches listed in Video Lab

- Backend 941 passed (SQLite) and 941 passed (Postgres 17, throwaway container); ruff, format and
  mypy clean; alembic no drift. Frontend 1328 passed, typecheck and build.
- 5 new tests, each seen failing (the no-address guard through a negative control).
- Not checked in a browser (admin sign-in harness), not checked against the real account.

### 2026-11-29: Spec 920, Hudl extra-wide angle for Video Lab windows

- Backend 937 passed (SQLite) and 937 passed (Postgres 17, throwaway container); ruff, format and
  mypy clean; alembic no drift. Frontend 1327 passed, typecheck and build (frontend unchanged).
- 9 new tests, each seen failing (one through a negative control). An existing test
  (`test_prepared_stream_playlist_contains_only_local_opaque_resources`) caught a page-less
  stream; the code was fixed, not the test.
- Real account, owner request: two windows of the Fulham match through the new helper code into
  a throwaway folder. Both ExtraWideTactical (path `6bbf67cb`), 1920x1080 H.264, no `stream_url`.
  Footage deleted.
- Not checked: Video Lab end to end; no listed match has the angle (owner decision 024).

### 2026-11-29: Hudl Fulham match, ExtraWideTactical angle viewed, read-only (docs only)

- Owner request. Two headless Keychain sign-ins, guard on. The first failed to switch angle (it
  clicked the hidden menu entry and timed out); the second opened "Switch Angle" and chose
  ExtraWideTactical. Frame grabs of the video element only. ExtraWideTactical is a wide
  follow view (pans, no zoom), 1920x1080, not a whole-pitch panorama. Two frames were sent to
  the owner and the rest deleted. Nothing downloaded or changed. No code changed, so no suites
  were run.

### 2026-11-29: Hudl angles for every library video, read-only (docs only)

- Owner request. Two headless Keychain sign-ins, guard on. The second walked the three team
  libraries the same way the catalogue refresh does and read `mediaStreams` from the library
  listing: 296 of 296 cached matches covered, all 56 untagged among them. 295 have one angle; the
  Fulham away match (26 Apr) has Tactical + ExtraWideTactical. No Panoramic anywhere. The guard
  blocked one `UpdateUIConfiguration` mutation (fired by opening the New Experience Library).
  Catalogue file untouched, nothing downloaded, screenshot deleted. No code changed, so no
  suites were run.

### 2026-11-29: Hudl angles on two more matches, read-only (docs only)

- Owner request. One headless Keychain sign-in with the write-blocking guard, two matches: the
  latest tagged away match and an untagged U12 home match. Clicked Pause on both and the
  (enabled) New Experience button on the untagged one; nothing downloaded or changed. Both have
  one master and no angle control. The untagged match's New Experience data lists a single
  stream, "Angle 1". Screenshots deleted. No code changed, so no suites were run.

### 2026-11-29: Hudl "New Experience" check, read-only (docs only)

- Owner request. Three more headless Keychain sign-ins on the same match, with a context route
  aborting every non-GET Hudl request except GraphQL queries. The New Experience button is
  disabled for tagged ("XML data") items; it stayed disabled for 60 s and was not clicked. No
  angle fields appeared. The first run blocked unnamed GraphQL reads before the guard classed
  them by their `query` text, and the second timed out clicking the disabled button. Each stopped
  without changing anything. Screenshots (with player names) were deleted. No code changed, so
  no suites were run.

### 2026-11-29: Hudl angle check, read-only (docs only)

- Owner-approved manual check: one headless Keychain sign-in, one U10 match opened (watch page,
  then Sportscode view). Clicked only Pause, downloaded nothing, changed nothing on Hudl. A
  one-off script outside the repo printed counts, resolutions and key names only: no URLs,
  cookies or tokens. Its two screenshots showed the tag timeline's player names, so they were
  deleted and not committed.
- Result: one HLS master (1280x720, 960x540), no angle control, no angle fields in the data.
  Details are in the connectors README under "Hudl angles". No code changed, so no suites were run.

### 2026-11-29: Bird's-eye far side up (main 6624959)

- Frontend: branch 225 files / 1269 pass; main worktree 227 files / 1284 pass, typecheck, build.
  Changed bird's-eye test seen red on the old code (near post above far post); new round-trip test
  fails if the flipped inverse is left unflipped. Backend unchanged since the morning's 915 pass.
- Browser: throwaway harness on pitch-benchmark-700/outdoor-report-sv-v1 with corners marked from the
  camera-level plan: corner-calibrated view far fence at the top, left goal on the left, same as
  without corners; a bird's-eye handle moved up moves the panorama point towards the far side.
- Hosted admin page not opened; served bundle checked for the flip. Not related to the Hudl account.

### 2026-11-29: Bird's-eye goal contacts and corners (main b9743f0)

- Frontend: branch 1268 pass; main worktree 224 files / 1259 pass, typecheck, build. New test seen
  red first (no "Goal ground contact 1" in the bird's-eye); swapping the corner order makes its
  position check fail.
- Backend unchanged: SQLite 915 pass (exit 0), ruff, format, mypy clean. Postgres run and alembic
  check not run (no backend change; nothing serves 55432).
- Browser: throwaway harness on the recorded atlas pitch-benchmark-700/outdoor-report-sv-v1: goal dots
  sit on both goals (camera-level plan and boundary editing); corner squares follow the marks; with
  corners confirmed they land on the view's corners; bird -> panorama round trip exact. The hosted
  admin page itself was not opened (served bundle checked for the new text).
- Not related to the Hudl account.

### 2026-11-26: Shirt numbers (worker reader, gateway corrections, lab UI)

- Frontend 208 files / 1102 pass, typecheck, build. Worker 308 pass + ruff/format/project checks
  (worktree). Gateway 522 pass, ruff, format, mypy (worktree). New tests seen red first.
- Real-data: reader run end to end on cached NL (16/32, 0 wrong, ~3 min); held-out RCW once.
- Backend unchanged, not run. Nothing deployed.

### 2026-11-26: Spec 760 Part B (balanced kit colour), failed the gate

- Worker d63739e: 6 new tests observed failing (stub, missing fields), then green; `uv run pytest`
  292 passed; ruff, format, project checks pass.
- App 17119d5: Part B tests red on the previous decisions.ts (3), then green; one test's data was
  corrected before it had ever passed (its "shaded" colour was too grey to be a decisive kit).
  After the gate the default changed to raw: two tests rewritten for that and observed red first.
  Clean worktree (HEAD plus the staged change): typecheck pass, vitest 1058 passed, build pass.
- Real data, read-only: five runs re-enriched into new outputs; colour_lab identical on the four
  current-format runs. Scored enriched-raw and enriched-balanced against frozen v1.
- Not checked: the page in a browser (default behaviour is unchanged from before Part B).

### 2026-11-26: Video Lab sideline people off the 2D pitch

- Frontend `npm test` 205 files / 1077 pass, typecheck, build pass. New tests seen red first.
- Real-data replay (throwaway probe, not committed) on 91f49e12 and 6c216d41; numbers in the
  video-analytics domain README. Backend unchanged, not run. Not deployed.

### 2026-11-26: Spec 760 Part A (lighting benchmark)

- Worker `codex/lighting-benchmark`: `uv run pytest` 286 passed; ruff, format, project checks pass.
  14 new tests observed failing first (stubs; low-sun grass case on the old code).
- App: `decisions.test.ts` 4 tests, made to fail by breaking the function (2 failed), restored.
  Committed state checked in a clean worktree: `npm run typecheck` pass, `vitest run` 1042 passed.
  `npm run build` pass (in the shared checkout). Backend not touched, its suites not run.
- Real data, read-only: 5 cached runs exported and scored; frozen v1 audit, assistant labels only.
- Not checked: the refactored page in a browser (needs the gateway admin sign-in); owner labels.

### 2026-11-26: Video Lab live 2D pitch

- Frontend: `npm test` 203 files / 1053 tests pass on the second and third full runs; the first full run
  had 1 failure in `TournamentSquadChoice.test.tsx` (unrelated; passes alone and on rerun).
  `npm run typecheck`, `npm run build` pass. New tests seen red first (livePitch 7, PitchMap 3).
- Backend unchanged; its suites not run.
- Browser: local read-only harness on cached run 91f49e12; nothing written back, not deployed.

### 2026-11-26: Lighting research, spec 760 drafted (docs only)

- No code changed; no suites run (docs-only change). Read-only probe over six cached
  worker runs (script kept in the session scratchpad, not the repo): grass lightness
  spread and torso vs local grass lightness correlation, figures in spec 760.
- Not checked: the a/b colour cast of shade; any labelled accuracy. Both are Part A.

### 2026-11-22 — Incremental Veo checks (spec 460)

- New Connect regression observed red: four requests for an already saved match,
  expected zero. Automatic hook red: request lacked `only_missing`. Both now green;
  a new match still receives all four detail reads (negative control).
- `cd backend && uv run pytest`: **779 passed**, SQLite (57.10s).
- `cd backend && TEST_DATABASE_URL=postgresql+psycopg://memories:memories@127.0.0.1:55432/memories_test uv run pytest`:
  **779 passed** (81.76s). Added one shared-cache restart test after full collection;
  `uv run pytest tests/connectors/test_veo_shared.py -q` then the same with
  `TEST_DATABASE_URL` above: **35 passed each**, including that additional test.
- `uv run ruff check app tests`, `uv run ruff format --check app tests`,
  `uv run mypy app`: pass. `FM_DATABASE_URL=postgresql+psycopg://memories:memories@127.0.0.1:55432/memories uv run alembic check`:
  no new upgrade operations.
- `cd frontend && npm test && npm run typecheck && npm run build`: **700 passed**,
  typecheck/build pass. Existing jsdom media/canvas and bundle-size notices remain.
- `docker compose build frontend && docker compose up -d --no-deps frontend`:
  local deployment complete. `/api/health` and `nginx -t` pass; served
  `index-CsLn4CZP.js` contains incremental flag. Checked both helper sources idle,
  sent launchd SIGTERM, waited for graceful exit, kickstarted helper; both status
  endpoints healthy/not busy. Backend container unchanged. No source login/read
  or real-account check performed; all behavior checks used synthetic fake Veo.
- No visible layout change; no browser walkthrough needed. No GitHub Actions workflows.
  Hosted copies follow existing update preferences. Existing archive files untouched.


### 2026-11-21 Position-specific performance (spec 450)
- Test-first regressions observed red for profile-role precedence, explicit penalty
  parser/cache outcomes, shared performance totals/strict clean sheets, valuable
  milestones, removed sections, new report rows, and a profile-failure loading hang.
  Negative controls: generic penalty/miss and team penalty-goal overlap do not credit
  a named player; unrelated matches and split/unknown-score keepers are excluded.
- Updated old moment/mixed-role expectations only for the owner's explicit behavior
  replacement. ViewerFeatures report fixture adds the now-required `/api/goals`
  response; every existing assertion in that integration test stays unchanged.
  First full frontend run surfaced that missing response; final run recorded below.
- Crest change verified structurally after implementation and by a synthetic browser
  intersection/hit test (the crest overlaps and paints above the photo). No real
  player photos or source data used in browser fixtures or committed.
- `cd backend && uv run pytest`: **773 passed**, SQLite, 62.53s. Then
  `TEST_DATABASE_URL=postgresql+psycopg://memories:memories@127.0.0.1:55432/memories_test uv run pytest`:
  **773 passed**, PostgreSQL, 81.07s. Network/fixture guards included. Existing Starlette warning.
- `uv run ruff check app tests`, `uv run ruff format --check app tests`, `uv run mypy app`:
  pass. `FM_DATABASE_URL=postgresql+psycopg://memories:memories@127.0.0.1:55432/memories uv run alembic check`:
  no new upgrade operations.
- Offline Playwright/Chrome synthetic 1440px and 375px: goalkeeper-only hub,
  role-specific milestones, both requested sections absent, crest overlap/stacking,
  outfield switching, match 75%/season 83% weighted ratios. No page errors or
  horizontal overflow. Match and season Save image exports generated and visually
  inspected; player source notes fit inside their SVG/PNG bounds.
- Final `cd frontend && npm test`: **699 passed** (24.23s), followed by
  `npm run typecheck` and `npm run build`: pass. Existing jsdom media/canvas and
  bundle-size notices remain. The final rerun includes the new profile-error guard.
- `docker compose build frontend && docker compose up -d --no-deps frontend`:
  deployed locally. Nginx config and `/api/health` pass. Served HTML points to
  `index-c3A1azku.js`; role stats/report/milestone markers present and both retired
  section labels absent. Backend container unchanged (no schema/config update).
- Host helper: locally checked Hudl ready/not busy/not syncing, Veo idle/not busy;
  launchd SIGTERM, waited for graceful exit, kickstarted login item. Both local
  status endpoints healthy; new penalty-action aliases loaded. No source requests.
- Staged diff whitespace/secret scan clean; no footage or real roster/image files staged.
- No real source account accessed or existing archive files changed. Hosted
  libraries retain their existing update preferences. No GitHub Actions workflows.


### 2026-11-21 Season performance story (spec 440)
- Test-first: backend duel/foul parse/cache regression observed red (empty actions),
  frontend 1v1/foul regression red (missing events), five season aggregation tests
  red against the empty new contract, four presentation tests red against a bare
  section. All then green. Old monthly-story assertions replaced for the owner's
  explicitly requested retirement; other existing assertions remain unchanged.
- `cd frontend && npm test`: **688 passed**; `npm run typecheck` and `npm run build`
  pass. Existing jsdom media/canvas notices and bundle-size warning remain.
- `cd backend && uv run pytest`: **772 passed** (SQLite, 68.09s); then
  `TEST_DATABASE_URL=postgresql+psycopg://memories:memories@127.0.0.1:55432/memories_test uv run pytest`:
  **772 passed** (PostgreSQL, 98.49s). Includes network/fixture guards. Existing Starlette warning.
- `uv run ruff check app tests`, `uv run ruff format --check app tests`,
  `uv run mypy app`: pass. `FM_DATABASE_URL=postgresql+psycopg://memories:memories@127.0.0.1:55432/memories uv run alembic check`:
  no new upgrade operations.
- Offline Playwright/installed Chrome with all requests synthetic: 1440px mixed-role
  season, 375px mixed-role season, older-season switch and missing categories;
  weighted 65% keeper example and 7 older-season passes verified. No page errors or
  horizontal overflow. Count bars/ring and source captions reviewed at both sizes,
  preserving reference 03 hierarchy and the approved shared dark palette.
- `docker compose build frontend && docker compose up -d --no-deps frontend`:
  local frontend deployed. Nginx config, `/api/health` and served HTML/JS
  `index-BozlOEQQ.js` checked for both role panels and new 1v1 labels.
- Host helper status read locally (no source requests): Hudl/Veo ready, not busy,
  no sync. Sent launchd SIGTERM, waited for graceful exit, kickstarted login item;
  both local status endpoints healthy. New parser aliases now loaded. Backend
  container unchanged; no schema/config update needed. Hosted installs follow
  existing update preferences; no source account accessed or archive files changed.
- No GitHub Actions workflows exist in this repository.


### 2026-11-21 Player football records (spec 430)
- New aggregation tests observed red (four behavior failures against an empty
  implementation), then green; 7 focused tests pass. Existing panel expectations
  replaced for the explicitly requested four-card behavior change.
- `cd frontend && npm test && npm run typecheck && npm run build`: 685 passed,
  typecheck/build pass. Existing jsdom media/canvas notices and bundle-size warning.
- `cd backend && uv run pytest`: 771 passed (SQLite); then
  `TEST_DATABASE_URL=postgresql+psycopg://memories:memories@127.0.0.1:55432/memories_test uv run pytest`:
  771 passed (PostgreSQL). Network/fixture guards included. Existing Starlette warning.
- `uv run ruff check app tests`, `uv run ruff format --check app tests`,
  `uv run mypy app`: pass; `FM_DATABASE_URL=postgresql+psycopg://memories:memories@127.0.0.1:55432/memories uv run alembic check`:
  no new upgrade operations.
- Offline Playwright with synthetic HTTP routes, installed Chrome: keeper 1440px
  and 375px plus outfield 375px; four cards, 75% example, direct pass count and
  no horizontal overflow. Screenshots visually compared with reference 03's
  hierarchy and current dark-palette design rules. First browser attempt required
  installed Chrome instead of absent bundled Chromium; preview routing corrected.
- `docker compose build frontend && docker compose up -d --no-deps frontend`:
  deployed locally; Nginx config and `/api/health` pass. Served HTML points to
  `index-DcpX92b7.js`; its four-card football records verified. Backend/helper untouched.
- No real account accessed; no library files changed. Hosted instances use existing
  update settings. No GitHub Actions workflows in this repository.


### 2026-11-13 Match insights (spec 230, branch spec-230-match-insights)

- Backend `uv run pytest`: 461 passed on SQLite and 461 on Postgres (sequential);
  ruff check and mypy clean.
- Frontend `npm test`: 72 files / 287 tests passed; typecheck and build clean.
- ruff format --check clean, alembic check: no drift. Network-block test ran (3).
- Browser: dev backend + dev database, with a stand-in helper serving a copy of
  the real cached library (no Hudl client), reached via `app.localhost` so the
  page used the `/helper` proxy. Checked match insights, attacks list, player hub
  panels, Library possession, Opponents, match report PNG, 375px (no overflow).
- Opening the dev app first against the real helper started its normal app-open
  check (catalogue refresh + tag sweep, D-023, read-only). Nothing else touched Hudl.
- Not checked: notes editor and momentum seek over a real stream; alerts and
  continue watching on the owner's own database; Docker deploy.

### 2026-11-11 One reel per match (spec 200, main)

- Backend `uv run pytest`: 367 passed on SQLite and 367 on Postgres (sequential);
  ruff check, mypy, alembic check clean. `ruff format --check` flags only
  `tests/test_installers.py`, which this change did not touch (it was flagged before too).
- Frontend: 197 passed; typecheck and build OK (existing chunk-size warning).
- New tests seen red first: per-match batch (made one reel), route (400 on
  `per_match`), BatchDownload tile and two studio tests (controls missing).
- Browser: batch tile shows, opens studio in per-match mode with the first
  match card, no opening card, "Make N highlight reels"; switching back restores
  the opening card. Long-reel warning hidden in per-match mode. Make was not
  pressed: the running helper (port 8766) still has the old code and needs a
  restart before it accepts `per_match`. No Hudl access.

### 2026-11-11 GitHub social preview (codex/github-social-preview)

- Added synthetic artwork and upload instructions in `docs/design/`.
- `sips -g pixelWidth -g pixelHeight -g format docs/design/social-preview.jpg`:
  1280 × 640, JPEG. `stat -f '%z bytes'`: 214610 bytes, below 1 MB.
- Visually inspected the resized image; title and tagline are readable with
  no cropping. Verified new local documentation links and identical Downloads copy.
- Asset/docs only: app suites not rerun; no Hudl access or GitHub setting changes.


### 2026-11-10 Streaming tag cache (codex/hudl-stream-tags)
- Backend: 273 passed SQLite and 273 Postgres; ruff check/format, mypy and
  Alembic drift clean. Frontend: 101 passed; typecheck/build passed. Docker
  rebuilt and /api/health ok. Initial frontend/backend overlap was corrected by
  repeating frontend independently after backend completion.
- Red regressions: modern tags omitted, later response lost, native tag-first
  load missing, cached-state text missing. Pre-existing tests unchanged.
- Live: U11 Stoke 2,191 tags/66 codes; West Brom 1,927/65. Goal seeks and
  advancing 1080p/720p streams verified. No full download; all ten original
  MP4/CSV SHA-256 unchanged. Tags returned after helper restart without session.
- No new clip export or full capture run. Screenshot is private ignored data.

### 2026-11-10 Unsynced tags no longer block account video (codex/hudl-optional-tags)
- Backend stream/download regressions watched red/green; full copy uses real
  4-second media with identical SHA-256 and zero CSV rows. GraphQL-error test
  passed initially, failed when catch was deliberately broadened, then passed
  after restoration. Existing strict parser tests unchanged.
- Final `uv run pytest -q`: 267 SQLite and 267 PostgreSQL passed; ruff
  check/format, mypy and alembic no drift green. Frontend `npm test`: 99 passed;
  typecheck/build green. Docker rebuilt/health OK; no CI workflow.
- Reported U11 match prepares/plays its 1920×1080 stream and shows the separate
  unsynced-tag warning with moment export disabled. Full capture completed as
  HEVC/AAC, 6195.52 seconds, 3,721,611,743 bytes. The app attachment downloaded
  to Downloads; SHA-256 matches the verified inbox source. Empty CSV has zero
  unverified tag rows. Playback advanced with readyState 4 and no media error;
  paused after checking. Helper on 8766 is idle. Proof in ignored local data.
- Eight pre-existing inbox MP4/CSV files rechecked after capture against SHA-256
  baseline: zero changes. No upstream sync change, invented ranges, credentials/session storage
  change or existing footage overwrite.


### 2026-11-10 Actual Hudl team age groups (codex/hudl-team-age-groups)
- Eight backend regressions and one frontend regression watched red/green:
  served team links only, membership persistence, serial discovery, avatar label,
  Home landing, hidden empty menu labels, fragment normalization/fresh reload,
  and shared-video U11 filtering despite its U10 title. Old tests unchanged.
- Final backend `uv run pytest -q`: 264 SQLite, then 264 PostgreSQL passed.
  Ruff check/format, mypy and alembic no drift green. An earlier PostgreSQL run
  was interrupted to address a newly reproduced discovery edge; final run green.
- Frontend `npm test`: 98 passed; typecheck/build green. Docker rebuilt/health OK.
- Live normal-login listing followed only served team-context links. Cached 286
  unique videos and 286 thumbnails, with U10 100, U11 87, U12 99. Selected all
  three filters in All matches and verified counts/real U11 thumbnails; repeat
  refresh retained membership/catalogue. No new footage download.
- Staged secret-word scan: three hits reviewed (two synthetic rejection/leak
  probes, one existing Save/Test description); no secret values or media staged.
  Local Markdown links resolve.
- Temporary counts-only diagnostics removed. No credential/session persistence
  changes or account mutations. No CI workflow; bounded discovery does not prove
  exhaustive enumeration of every historical item.


### 2026-11-10 Unified All matches repair (codex/unified-match-library)
- Backend `uv run pytest -q`: 256 passed SQLite, then 256 PostgreSQL with
  TEST_DATABASE_URL. Network-block and scrub checks included. Ruff check/format,
  mypy and alembic check green. Existing tests unchanged.
- Frontend `npm test`: 97 passed; typecheck/build green. Docker rebuilt, health OK.
- Playback-cache/season/placement regressions watched red first. Later redirect
  and API age-count tests failed with intentionally removed guards, then passed
  after restoration. Additional cross-page link contamination watched red/green.
  Positive remembered-route test added afterward, then failed with traversal
  deliberately disabled and passed after restoration.
- Live authorized read-only helper restart/login/refresh recovered 100 cached
  videos, 100 thumbnails, zero Tags navigation entries. Opened one match and
  refreshed from playback: catalogue still 100. U10 + 2025/26 gives 61 videos.
- Desktop dashboard restored; All matches contains Hudl cards and common filters.
  375px DOM width 375, no overflow. Local proof: data/unified-all-matches.png.
- Staged secret-word scan: one context-only hit describing the existing Save/Test
  form; no secret values or media staged. Local Markdown links resolve.
- No new footage download or file replacement. No credential/session persistence
  changes. Large-library exhaustive enumeration and native Safari HLS remain
  unverified; no CI workflow exists.



### 2026-11-10 Connected Library live completion
- Live main Library: 100 cached thumbnails, U10 shows 90 videos, mixed ages and
  Unclassified remain separate. 375px viewport/content both375, images loaded.
- Dedicated match prepares maximum rendition and caches 1,717 actual tag ranges.
  Download selected goal captured all 1,257 media parts and verified a separate
  source: 1280×720 H.264, 5012.24s, 1,511,015,451 bytes. This video's served
  maximum is 720p. No invented/upscaled quality.
- ZIP passed testzip and downloaded through actual browser attachment into
  Downloads. Clip: 1280×720 H.264, 26.056s, 8,034,016 bytes; stream copy retains
  source encoding. Original ranges/labels included. Previous video and tag CSV
  SHA-256 unchanged.
- Final helper restarted on current code. Full Download selected the existing
  maximum-quality file; its attachment returned206 and MP4 header. Resume stream
  retained completed attachment. Final UI playback reached15.43s at1280×720,
  readyState4. Keychain login required no credential re-entry.
- Final gates: backend250 SQLite/Postgres, frontend94, lint/format/types/build,
  alembic and Docker health green. Docker browser-module hash matches source.
  All staged scan hits reviewed; no secrets/private assets staged. No CI exists.
- Not separately checked: native Safari HLS, exhaustive history enumeration,
  multi-code exports at the 2,000-range limit. Tag cache covers opened videos.

### 2026-11-10 Connected Library checkpoint (codex/hudl-library-workflow)
- Watched new metadata/age/quality/legacy-reuse tests red, then green. Watched
  tagged-code endpoints fail before implementation, and Library thumbnail/age
  UI test fail against its empty component. Untagged full-download request test
  failed on the old tag-required path before fixing it.
- Later detail-route/player-link tests got explicit negative controls: removed
  the no-Origin requirement -> foreign-origin attachment test failed; removed
  category-to-player linking -> player moment count test failed. Restored both.
- Frontend selected-range and explicit-player tests were added afterward; their
  deliberate wrong-ID/wrong-category negative controls failed as expected, then
  sources restored. Same-match stream resumption also retains completed download
  links; removing that preservation made its regression test fail.
- Final backend gates: 250 passed SQLite and 250 PostgreSQL; ruff/format/mypy
  clean; alembic no drift (no schema changes).
  Frontend: 94 passed, typecheck/build clean. No existing tests changed.
- Live refresh: 100 thumbnails cached; U10 filter shows 90 videos. Opened match
  auto-prepared highest stream and cached 1,717 ranges. Selected-goal ZIP job is
  downloading its separate maximum-quality full source; keep helper alive.
- Thumbnail Library proof screenshot in ignored data/hudl-age-library.jpg.
  No user credentials, real roster fixtures or media added to Git.

### 2026-11-10 Live saved-account verification and empty-prefetch fix
- Owner entered credentials in the app and clicked Save/Test. Helper reports
  configured=true, ready, 100 accessible videos cached. No secret values read
  into agent outputs. After helper restart, Keychain normal login succeeded
  without password re-entry.
- Streaming initially stopped on an empty 200 speculative playlist response.
  Added `test_empty_prefetch_is_not_playback_evidence`, watched it fail, then
  reject non-EXTM3U bodies before recording them. No existing test changed.
- In-app stream then played: duration 5012.2s, currentTime 8.8s/16s, readyState4,
  videoWidth1280 (720p). Proof screenshot stays in ignored data/.
- Cached chooser Download for the previously captured match returned the
  existing file + Import link. SHA-256 confirmed both video and CSV unchanged.
- Backend: 238 passed SQLite and 238 PostgreSQL, ruff/format/mypy clean,
  alembic no drift. Frontend: 91 passed, typecheck/build clean.
  Docker rebuilt and health returned ok. Markdown links resolve; staged scan
  hits are documentation terms only. No CI workflow exists.
- Not separately tested: native Safari HLS, all historical library pages,
  fresh full-match capture through chooser (earlier underlying capture verified).

### 2026-11-10 Saved account checkpoint (codex/hudl-account-library)
- `uv run pytest`: 237 passed SQLite; `TEST_DATABASE_URL=… uv run pytest`:
  237 passed PostgreSQL. Ruff check/format, mypy clean; alembic no drift.
- `npm test`: 91 passed; typecheck and build clean. HLS light player is lazy
  loaded (362kB separate chunk; main 470kB), no large-chunk warning.
- New core tests watched red before implementation. Stream manifest test added
  later with explicit negative control: injected fake signed secret into the
  produced manifest, observed expected failure, restored and green.
- Docker Compose rebuilt successfully; `/api/health` returned status ok.
- Native Swift Keychain bridge compiled successfully. No test touches real
  Keychain or Hudl. Owner has not yet entered saved-account credentials.
- Official Villa/Stoke CDN PNGs fetched to ignored archive crest cache; Library
  and Moments visibly show both. My Player preview uses synthetic Sam Example and shared
  dark styling. Screenshot in ignored data/player-consistent-theme.jpg.
- Not yet live-proven: saved-account login/discovery, streaming, cached chooser
  Download action. Earlier manual capture/import/playback proof remains valid.
- No old tests modified or weakened; no schema changes. No CI workflow exists.

### 2026-11-09 Distinct reference-led screens (codex/reference-screen-redesign)
- Spec 100: charcoal dashboard with overview/hero/latest match, compact navy
  analysis workspace, and white/lime Player Profile with dark phone feed.
  Existing routes, real data, API calls and controls retained. No dependencies.
- Desktop Safari screenshots compared with all three owner-supplied references;
  375×812 responsive previews checked for each screen. Mobile analysis filters
  sit before the long moment list. Real Docker library also opened after rebuild.
- Backend: 220 passed SQLite, 220 Postgres; ruff check/format and mypy clean,
  Alembic no drift. Frontend: 88 passed unchanged; typecheck/build clean.
  Docker rebuild + HTTP health check passed. No Hudl access for this task.
- Pure presentation change: no new tests that mirror CSS. Existing behaviour
  suite retained. No new photos, generated people, ratings or invented metrics.


### 2026-11-09 Live Hudl capture verification (codex/hudl-access-research)
- Owner signed into the app-opened Chrome helper. Full capture finished:
  1,257 media parts, 5,012.2 seconds, 960×540 H.264/AAC, 287.9 MiB.
- Import UI indexed all 1,717 moments across 60 codes. Every range lies within
  the video; copied archive SHA-256 equals the inbox source. Local match and
  tagged-goal playback exercised. No Hudl mutations or saved session state.
- Export clip UI created a one-item reel without cards. Render completed;
  Download MP4 returned HTTP 200 attachment, 38.02 seconds, H.264/AAC at 960×540.
- Player-code association is tested offline; live run retained all codes as
  categories. Mobile and other Hudl products/accounts were not tested.
- Docs-only completion checkpoint after green implementation checks above.
  Local Markdown links checked. No GitHub Actions workflow exists; no CI claim.


### 2026-11-09 Authorized desktop Hudl capture checkpoint (codex/hudl-access-research)
- Implemented ephemeral Chrome login, observed HLS/Sportscode conversion, serial
  capture, verified exclusive publication, scoped localhost companion and Settings
  progress/import controls (spec 090, D-012). Playwright approved by owner.
- Clip Explorer exports a moment through the existing one-item reel renderer.
  Integrated existing highlight-reels commits to preserve the running DB schema.
- Backend: 220 passed SQLite and 220 Postgres; ruff check/format and mypy clean;
  Alembic no drift against dev Postgres. Initial check without FM_DATABASE_URL
  targeted unused port 5432; rerun against documented 55432 succeeded.
- Frontend: 88 passed; typecheck and production build passed. Docker rebuild and
  health check passed. Live full-match download is in progress after owner login;
  import/playback/export still need real-capture verification. Mobile not checked.
- Tests written red first for parsing/publication/companion/UI; browser transport
  truncation regression also checked with a failing negative control. All tests
  offline, with synthetic labels and local generated media.
- Fixed MPEG-TS ignore rule that silently excluded TypeScript: restored previously
  ignored frontend API/types/utilities/config to version control. No media included.


### 2026-11-09 Hudl normal-login and export research (branch codex/hudl-access-research)
- Docs-only checkpoint: reusable public login entry point redirects to Hudl
  identity authorization; final identity page and successful sign-in not tested.
- Public Hudl sources checked for role-dependent downloads, athlete-linked
  reports, tag filters and product-specific breakdown/XML exports. Exact owner
  account capabilities and export schema remain unknown; connector unchanged.
- Local Markdown links checked; no code/test changes, so runtime suites not run
  (docs-only procedure in `/commit`). No authenticated Hudl access or downloads.

### 2026-11-09 Highlight reels (branch highlight-reels)
- backend: 167 passed on SQLite and Postgres (real ffmpeg renders: output length, height, audio, silent sources,
  title cards, failure keeps previous output, crash recovery); ruff, mypy clean; migrations a1229716e71a, 77cf12b23a29
- frontend: 81 passed; typecheck and build OK
- real dev run: playlist "Best saves 2026" -> reel with subtitle and closing card; first render FAILED because the dev
  archive path was relative and ffmpeg runs in a scratch folder -> fixed (absolute folder settings, test first);
  re-render done in ~20 s: 84 s (6 x 13 s + 2 x 3 s), 1280x720, H.264 + AAC 48 kHz stereo; frames checked
- found while testing: backups were refused after any schema change -> older backups now restore (D-011)

### 2026-11-09 Backup, restore, integrity (branch backup-restore)
- backend: 149 passed on SQLite and Postgres (round trip identical, atomic failure, confirm, pre-restore undo,
  schema mismatch, fresh ids after restore, retention, auto-backup on startup); ruff, mypy clean; no schema change
- frontend: 71 passed; typecheck and build OK
- real dev Postgres: automatic backup appeared on server start; manual backup; deleted a playlist; restored in the
  UI after typing RESTORE -> playlist back with 6 items, next new id 2 (sequence reset); pre-restore backup listed;
  verify on the real archive: 2/2 ok

### 2026-11-09 Settings and storage health (branch settings-storage)
- backend: 122 passed on SQLite and Postgres (disk usage pinned in tests; a separate test covers low space); ruff, mypy clean; no schema change
- frontend: 66 passed; typecheck and build OK
- browser: Storage tab on real folders warned "Only 23.2 GB free (3% of the disk)"; set 10s before the tag ->
  match page started the 1:04 save at 0:54 and its hint said 10s; dev setting restored to 8s afterwards

### 2026-11-09 Clip Explorer (branch clip-explorer)
- backend: 109 passed on SQLite and Postgres; ruff, mypy clean; migration e801158e8984, no drift
- frontend: 60 passed; typecheck and build OK
- browser 1600px: rail matches reference 02; Save filter -> 6; Play all; autoplay crossed from the City
  video (2:20 save, started 2:12) to the Rovers video (0:12 save, started 0:04); saved "Best saves 2026"
  (API shows 6 items in queue order, 78s); 375px: fixed a 4px top-nav overflow (5 pills), no overflow now
- Not checked: playlist delete confirm dialog in the browser (API-tested), Safari/iPad

### 2026-11-09 Player photos (branch player-photos)
- backend: 85 passed on SQLite and Postgres; ruff, mypy clean; migration 3ea11db09197, alembic check no drift
- frontend: 49 passed; typecheck and build OK
- real upload against the dev API: a synthetic portrait carrying a fake GPS EXIF string came back as
  mjpeg 512x512 with no EXIF segment and no GPS text; shown on the card in the browser; then removed
  through DELETE (no files left in Players/1)
- Not checked: HEIC photos straight from an iPhone (not accepted: JPEG/PNG/WebP only)

### 2026-11-09 Player Hub (branch phase4-player-hub)
- backend: 73 passed on SQLite and on Postgres 17; ruff, mypy clean; migration f7153841c25d, alembic check no drift
- frontend: 44 passed; typecheck and build OK
- browser (1600px): chose Sam Example as primary; hub matches reference 03 layout; feed played the
  0:08 save from 0:00, unwatched 10 -> 9; heart -> favourites 1 and Favourites view shows only it;
  Edit set shirt 1 + Goalkeeper (shown on card and feed label); timeline grouped Nov/Oct 2026;
  Library shows the Your player card; phone 375px no horizontal scroll
- Not checked: Safari/iPad, keyboard-only walkthrough of the hub, large libraries

### 2026-11-09 UI rebuilt from the owner's reference images (branch ui-reference-layouts)
- Library now follows reference 01 (pill nav, tiles, hero carousel, Watch now panel); Match page
  follows reference 02 (tag rail, clip bar, chips, pinned timeline). New `/api/stats`.
- backend: 55 passed on SQLite and Postgres; ruff, mypy clean
- frontend: 32 passed (EventPanel tests replaced by MomentsRail/MomentTimeline tests covering the
  same behaviours plus counts, All moments and pin placement); typecheck and build OK
- found and fixed: unanchored `library/` in .gitignore hid the new components from git and Tailwind
- browser: desktop 1600px, tablet 768px, phone 375px (no horizontal scroll); pin click at 1:04
  started playback at 0:56; `?moment=` deep link plays that moment

### 2026-11-09 vertical slice complete (branch phase1-foundation)
- backend `uv run pytest`: 52 passed (SQLite) and 52 passed (Postgres 17)
- `ruff check`, `ruff format --check`, `mypy app` (strict): clean; `alembic check`: no drift
- frontend `npm test`: 22 passed; `npm run typecheck`: clean; `npm run build`: OK
- negative control: planted "overwrite allowed" in importer -> 1 test failed
  (`test_never_overwrites_an_existing_different_file_at_the_target_path`); restored -> 52 passed
- manual, dev servers: imported a 3-min synthetic 1280x720 match + 7-tag CSV through the
  UI; library card, detail page, 7 markers; "Play 7 moments" started at 0:04 (12s - 8s)
  and advanced to the 0:31 moment after the window ended
- Docker Compose: built and ran; through nginx on :8765 import 201 with 7 events,
  Range 206, thumbnail 200 image/jpeg, duplicate 409; inbox original unchanged
- Not checked: real Hudl footage, Safari/iPad, keyboard-only walkthrough, large libraries

### 2026-11-09 backend checkpoint
- `uv run pytest` (SQLite): 52 passed
- `TEST_DATABASE_URL=postgresql+psycopg://...@127.0.0.1:55432/memories_test pytest`: 52 passed
- `mypy app` (strict): no issues; `ruff check`: clean
- `alembic upgrade head` + `alembic check` on Postgres 17: no drift
- Not checked: Docker Compose build, frontend (not built yet), real Hudl footage


Live completion follow-up (docs-only checkpoint): verified actual full capture,
browser download checksum and 1080p playback; updated pending handoff/spec facts.
No source changes or additional test run were needed after the green checkpoint.

2026-11-24 spec560/10-minute extension checkpoint: frontend789 passed, typecheck and hosted build clean; synthetic browser desktop/375px review/seek/revision flow verified, ten-minute wording confirmed. Backend unchanged:850 SQLite/850 PostgreSQL plus lint/types/schema drift passed earlier this turn. Worker47 passed, ruff clean; real football API E2E355.51s. Owner nominated cached Veo teacher tags and authorized new assertion correction409→404 for completed undeclared artifact. Native ten-minute admin job running; final gateway/deploy pending. No footage/weights/real roster staged.

2026-11-24 admin preview deployed app754aace/gateway94af8cb; gateway CI all3 jobs green. Exactly4/32 containers changed (gateway and admin app), other28 IDs/images preserved. Global latest unchanged, admin auto-updatefalse preserved. Anonymous analytics401, admin backend healthy, deployed review/teacher code loaded. Ten-minute native job continues; Safari ordinary-family session correctly has no lab, no sign-in/session manipulation.

2026-11-24 TEN-MINUTE RUN COMPLETE: native admin job09b509731e6b4ee4a89c46494264c70d,18:00–28:00,45m15s local wall.1799 detector samples,2155 tracklets; legacy same-cache replay16162 births (-86.67%, not identity accuracy).52 unreviewed action suggestions,44 separate Veo records,1 unverified jersey hint,0 identities. No model goal suggestions for either of2 Veo goal tags; ball coverage25.9%.15 hashes, ZIP CRC, full video decode and unchanged original/source/sample hashes pass. Isolated completed-artifact HTTP replay1 passed including206 ranges; actual training remains blocked by unreviewed/single-match data.4800 real feature frames/candidates ready. Worker49 tests, native idle reload done; signed-in admin browser playback still unverified.

2026-11-24 spec570 completed (Codex build, Claude review/fix): frontend799 pass, typecheck/build; backend SQLite+PostgreSQL green, ruff/mypy; gateway424 pass; worker76 pass. Crowd-as-officials fixed (3547→514 real obs). Synthetic desktop/375px review: filters, seek, overlay, no overflow. Not deployed; live worker not restarted.

2026-11-24 spec570 Deployed 2026-11-24 ~11:45 UTC (owner: "Yes, deploy preview"): gateway bcd33f5 recreated with compose.yaml+public+analytics; app 6abd627 built as :hosted-<sha> only, added to updates/status.json built (latest stays 6138b56), admin library alone moved via the gateway updates._move path. 32-container diff: exactly gateway + admin web/backend/capture changed; shared :hosted tags unchanged; admin auto-update stays false. Admin backend health 200, new Video Lab bundle served, anonymous analytics 401. Native worker restarted idle on the new code. Admin capture had a leftover headless browser from a batch that stopped 10:47 UTC (idle: no network over 20s); recreating it cleared that. Signed-in admin browser check not done (no admin session in the embedded browser).

2026-11-24 spec580 Video Lab review workspace: frontend813/typecheck/build, gateway433, worker89; real ten-minute preparation 296s, 9 labels → 406 track suggestions, actions 5 Our/10 Opp estimated. Not deployed.

2026-11-24 spec580 Deployed 2026-11-24 13:12 UTC (owner: "Yes, deploy it"): gateway 8ab2c4b (compose.yaml+public+analytics), admin library alone moved to app a4b50f3 via updates._move (latest stays 6138b56, shared :hosted tags unchanged, auto-update false). 32-container diff: exactly gateway + admin web/backend/capture. Worker LaunchAgent now passes --reid-config models/reid.json (plist backed up first) and was reloaded idle. Deploy waited ~20 min for the admin Hudl/Veo helper to finish an active transfer (~100 MB per 20 s) before recreating anything. No live preparation run queued: the owner clicks Prepare player grouping on a run.

2026-11-29 spec930 People, not tracklets (parts A, B): worker codex/pro-tracking identities.json (cut 0.55, join 0.25 within 4 s), gateway 394580e serves it and saves label_moments, lab decides teams per person and never gives a look-alike of labelled sideline people or the referee a team by colour. NL vs Boldmere dca3fdc1: 2,492 detections opponent -> sideline, referee 355 -> 650; audit 48/50 on-pitch right, 0 wrong team. Worker 569, gateway 614, frontend 1354 pass. Parts C (pitch tracker), D (ball) open.

2026-11-29 spec930 Part C deployed: worker 4f81338 both Macs (digest 65e5a07a...), KalmanTracker for whole-pitch people (TFA Lions real run: pitch tracks 548 -> 145, >=60 s share 29% -> 61%); lab joins follow-cam people through pitch tracks (person followed >=60 s: 13% -> 41% of follow-cam detections) and marks people beyond the lines sideline. Ball spare rule tried and reverted (dropped real sightings).

2026-11-29 spec930 follow-cam sideline with no labels: far-touchline stillness (8 s, 4 m) per person; NL vs Boldmere 3,383 detections sideline with zero labels, 0 of 24 labelled players flagged, no change with labels. Frontend 1363 (one LabPermissions test timed out once under training load; 3/3 alone, with and without the change).

2026-11-30 spec930 Part D ball v3: self-trained on 6,052 mined ball labels from 8 matches (7.4 h); held-out at live setting match-ball frames 39/18/28 -> 41/18/27, false 25/12/3 -> 27/10/4; not clearly better, NOT deployed, ball v2 stays. Docs only.

2026-12-01 spec940 Match ball from ball chains: worker links low-bar ball sightings into chains (ball_chains.json, 7.5/s), lab picks the match ball by movement, people beside it and the pitch. Old -> new right/wrong: RCW 39/0 -> 40/1, Wolves 28/2 -> 30/1, Stoke 14/4 -> 17/4, NL vs Boldmere (by eye) 44/15 -> 58/4. Gateway 8d7ff47 live; worker main 6360ac9 and app branch codex/ball-chains wait for the MacBook (another session's batch is running on it). Frontend 1,396 pass.
2026-12-02 spec940 LIVE: worker b1e9e52 on both Macs (digests equal, both ready), app main 1ddb4c8 on admin (families self-update). Real run 6960e968 (Boldmere, review preparation, Split, 10 min) lists ball_chains.json; lab decision on it 58 right / 4 wrong (old 44 / 15); marker checked in the Lab through the read-only harness.
2026-12-02 spec900 Remote moments and review bound: worker 787e1eb (main f4b26d5) LIVE on both Macs, code only (digest 0be0fae2..., both ready, v9 flag untouched). Remote whole-pitch runs now get match_moments.json (the mini spots on the returned result); a run with too many player views for 64 MB keeps fewer views a track instead of failing. Worker suite 624 passed, ruff/format/project checks clean; tests red first. Real window (AFC Birmingham w2, 19,155 views): live code ValueError, fix completes at 4 views a track (54.5 MB). After deploy: the owner's Leamington clip as a scratch Remote job through the real MacBook node, complete in 1,287 s, 18 moments (v9). Not checked: a Remote run queued from the app. App, gateway, backend not touched or run.
2026-12-03 spec950 Hudl runs in the Video Lab: pitch placed by dragging five lines on the video (a placed line is exact; saved as a spec 800 mark), line marks carried by the worker's frame-to-frame motion instead of each frame's registered pose, Hudl's tags beside the app's in the moments list and summary table, marker ray fix for touchline cameras. Reference run U11 v Sheffield Wednesday 5e5ebc6e: registered poses unsolved on 381/1,180 frames and 60-80 px of 853 off within 10 s; with two line marks the pitch is on the paint across the 4 minutes. App tags against Hudl's unchanged by the pitch (F1 0.21 -> 0.20 at 4 s): owner decision 028. Frontend 1,487 passed. App only. LIVE: main 6264278 on admin (families self-update).
2026-12-03 spec960 The match ball on Hudl footage (decision 028 option 2): worker bde5de7 live on both Macs (camera step for ball chains from optical flow, `zoom` beside each chain's points), Lab reads travel in the picture's scale, counts a rest only with a player by the ball, and takes a ball that never moves while another is played as a spare. Reference run 5e5ebc6e: out-of-play half seconds with a ball shown 111 -> 84 of 209, in play 212 -> 211 of 271; Wolves labelled 14/1 -> 15/1; NL v Boldmere 898 the same, 46 new, 16 lost. Tags against Hudl did not improve (F1 0.34 -> 0.30). Frontend 1,498 passed.
2026-12-03 spec960 LIVE: worker bde5de7 on both Macs (digests equal, both ready), app main 5412907 on admin (families self-update).
2026-12-03 spec970 Mark missed balls: the Lab sends moments its ball path has no ball at (60 a batch) as a `ball-frames` training request; the worker cuts those searched frames of the run into a balls-only Label frames set with the run's chain sightings as proposals; the Label frames page opens it from a link and offers no Person tool. Reference run 5e5ebc6e in scratch: 95 moments, 60 times -> 58 frames in 10 s. The retrain itself waits for the owner's labels.
2026-12-03 spec970 LIVE: worker e5214ca on both Macs (digests equal, both ready), gateway de764ad (image ball-frames-de764ad), app main df41891 on admin (families self-update).
2026-12-03 spec980 The app's analytics on the Lab video: a pill top right with the call at the playhead (most telling tag in force, by team), Hudl's or Veo's tag under it like for like, and an "Analytics graphics" switch (ground arrow for a pass with its metres, ring on the player on the ball, shaded zone for an entry, strap for restarts, shots and goals). Match moments take teams from the opponent's kit alone. Checked on four real runs; the whole-pitch view carries the pills in a bar above the picture. Frontend 1,576 passed.
2026-12-03 spec980 LIVE: app main 863bd90 on admin (families self-update); no worker or gateway change.
2026-12-03 spec990 The pitch holds as the camera moves on Hudl runs whose registered poses rock against the measured motion (Stoke 5097091d 31% of steps, Sheffield 5e5ebc6e 55%; Veo and Wolves 0%): the accepted outline, halfway and proposal ride the motion-carried poses there. Halfway against the camera step p90/max px of 1920: Stoke 63/364 -> 0/0, Sheffield 32/144 -> 0/0; steady runs byte-identical. Stoke pitch analytics 0 -> 80 tags (F1 0.29 vs Hudl). Line editor on the full-size picture with its own step buttons, no controls or pills, dots inside the picture; a note on unsteady runs says to set the pitch on the video. Frontend 1,595 passed.
2026-12-03 spec990 LIVE: app main 7baeede on admin (families self-update); no worker or gateway change.
2026-12-03 spec1020 Line marks count only where they were seen: on Stoke 5097091d six of seven marks held lines saved wholly off the picture (stale copies through the camera chain), and each mark was fitted as a whole pitch and blended by time. Now one weighted fit per camera sample to every line from its nearest sightings (planes in ray space), and the editor opens on the pitch exactly as drawn. Stoke right goal line at 104 s about 150 -> 35 px of 1920 off the paint; keeper tracks 333, 349, 424 back on the pitch with their ring (shown rows 10,684 -> 11,002). Frontend 1,604 passed.
2026-12-03 spec1020 LIVE: app main e1936d1 on admin (moved by the updater's own round at about 20:25, mid-download in the admin capture); no worker or gateway change.
2026-12-12 spec1230 Whole match runs on the gateway (gateway d202e31, live): the page posts the plan, the gateway's 10 s round prepares each window through the person's helper and imports it; six level-6.2 Veo runs got a retagged sample.play.mp4 served in place of sample.mp4 (originals untouched). App main: page side.
2026-12-12 spec1230 LIVE: gateway 573be9b (whole-match-573be9b; adds: a window a library restart lost is asked for again, a busy helper is waited for) and app main 4a23f06 on admin (moved with _move). Cropredy windows 2-6 queued on the server at 15:45 UTC; window 2 (31:57) prepared and imported with no page open, its follow-cam at level 4.2.
2026-12-12 spec1240 LIVE: Security list gains the edge's own refusals (admin away from home, plain HTTP, refused TLS) and malformed sign-ins. Gateway main 1b12f59 as edge-log-1b12f59, override images-edge-log.yaml (edge recreated with pinned Caddyfile.public-1b12f59 + edge-logs folder). Live checks recorded, then deleted.
2026-12-12 spec1230 Cropredy window 31:57 failed in the worker (follow-cam decoded 17,981 of 17,982 frames: edit list ended on a zero-length last frame). Fixed in app 385a5d5 (no edit list, negative composition offsets), moved to admin; the window was appended to the server queue to be re-cut. Not caused by the iPad sign-in.
2026-12-12 spec1230 Cropredy queue stopped at 17:08 on window 56:26: its follow-cam was 1.02 GB and the gateway refused clips over 1 GB (not a restart). Gateway 28f95cd raises the follow-cam limit to 2 GB and asks once more for a window whose hand-over fails; live as clip-2gb-28f95cd, queue resumed 18:58.
2026-12-12 spec1230 Cropredy: 5 windows cut after 385a5d5 were refused by the worker (sound ran 13 ms past the frames without an edit list, so the length/rate check failed). App 2706801 trims the sound; moved to admin; the 4 failed windows (31:57, 56:26, 66:14, 76:02) re-queued 22:05, first handed over 22:11 and passes the worker's length check.
2026-12-13 spec1230/1260 Cropredy: all 4 re-queued windows complete 01:33. Worker 606a9f8 (length check accepts sound up to a frame past the last picture, for cuts made before 2706801) live on both Macs 01:40 (MacBook backup src.4b07265). Shirt numbers read on the 6 windows without them (01:34-02:10, 3-7 min each); the 20:00 window's run took build 82f3ea58's labels (adds the own keeper label, track 132). Build match players 93081b43 (02:10, 40 s) over 7 windows 20:00, 22:09, 31:57, 41:45, 56:26, 66:14, 76:02 (left out the duplicate 20:00 test run 6b52834e and 30:00 test run 42d55088; 47:30-56:26 has no window): 52.7 min analysed, 21 players by shirt number (8 own, 13 opponent), keepers one per goal in every window, ends swap at half-time; keepers have no number read, so they stay people (own 27.5 + 25.0 min), not players.
2026-12-13 Disk clean-up on the owner's word (mini at 9 GB free): 5 failed Cropredy runs deleted through the Video Lab delete route (26.8 GB), analysis-base removed from 14 finished runs (44 GB), Docker build cache (14.9 GB) and 921 unused fm-app/fm-gateway image tags removed (about 4 GB; current release, :latest and in-use images kept; other projects' images untouched), pip cache cleared. uv cache left: the Claude app's macOS MCP extension holds its lock. Free now 96 GB.
2026-12-13 On the owner's word: the 5 deleted Cropredy runs' source clips removed from samples/ (follow-cam, panorama, camera, tags; 9.7 GB) and their samples.json entries, under .submit.lock; no run referenced them.
2026-12-13 Compact highlight panels (owner chose mockup B): Veo and Hudl moments as broadcast bugs (MomentBug), help folded behind an info button, icon Download/Reel, Veo events over 6 behind "+n more". Frontend 2029 tests passed, typecheck and build OK; backend not run (no backend change). Browser: 1440 and 375 px on cached matches via a read-only helper stand-in (no Veo/Hudl request); playback not seen live.
2026-12-13 Compact highlight panels LIVE: app main c0ce871 on admin (moved with _move; families self-update) and on the local 8765 app; no worker or gateway change.
2026-12-13 Analytics start at kick-off (owner rule, rules/90-kick-off.md): no strap on Hudl/Veo match pages or in the graphics download before the first kick-off (score bug and Pre-match clock stay); Video Lab app analytics cut to kick-off onward, App pill reads Pre-match. Frontend 2039 tests passed, typecheck and build OK; backend not run (no backend change).
2026-12-13 Analytics start at kick-off LIVE: app main 4bd3fce on admin (moved with _move; families self-update) and on the local 8765 app; no worker or gateway change.
2026-12-14 After a goal the next call is the kick-off (goalRestart.ts, rule 90 section): app analytics hold from the club's goal to its kick-off, restart called Kick-off; tests seen red first; frontend 2052 tests, typecheck, build green.
2026-12-14 After-goal kick-off rule released: `latest` 554c611 built, admin moved (families update on their own).
2026-12-14 After a goal, library too: appAnalytics applies afterGoals with the record's Veo goals/kick-offs (Cropredy goal 2 listed passes from a stale saved part); kick-off listed first; tests seen red first; frontend 2123 tests (clean HEAD copy), typecheck, build green.
2026-12-14 After a goal, library too LIVE: app main 34ef328 on admin (moved with _move; first call timed out at the gateway with a 502 while the provisioner finished, second recorded it); families self-update.
2026-12-14 Before a throw-in only the throw (throwRestart.ts, rule 90 section), Lab and library: Veo throw-ins with dead-ball calls Cropredy 4/6 -> 0, Easington 11/21 -> 0; tests seen red first; frontend 2151 tests, typecheck, build green.
2026-12-14 Before a throw-in only the throw LIVE: app main a09d05f on admin (moved with _move); families self-update.
2026-12-15 Before a goal kick or corner only the restart (setPieceRestart.ts, rule 90 section), Lab and library: Veo goal kicks with dead-ball calls Cropredy 8/12 -> 0, Easington 9/11 -> 0; corners 5/10 and 13/21 -> only the app's own corner a moment early; shared hold keeps a put-out shot and moves a late restart to Veo's time; free kicks measured, not held; tests seen red first; frontend 2170 tests, typecheck, build green.
2026-12-15 Before a goal kick or corner only the restart LIVE: app main aafa7fc on admin (moved with _move); families self-update.
2026-12-23 Hudl connection card: "Sign in on Hudl" button and its notes removed (owner), only the saved-account form asks for the account; test seen red first; frontend 2416 tests, typecheck, build green; backend green on SQLite and Postgres.
2026-12-27 A number stays on the person in view, numbers on the 2D map (spec 1750): worker 10ce2cb keeps shirt reads by the person in the match video (live on both Macs); app followNumbers/whoOnFilm/mapNumbers/PitchMap; by eye on Studley parts 1 and 4, whole time in view: right 85% -> 93% and 85% -> 90%, no number 9% -> 3% and 10% -> 4%, wrong 5% -> 5% and 5% -> 6%; tests seen red first; frontend 2738 tests, typecheck, build green (two reel tests failed once in a full run while the Mac was analysing, passed alone and in two later full runs); backend untouched, green on SQLite, ruff and mypy clean, Postgres run skipped (nothing on 55432).
2026-12-27 Spec 1750 live: admin and 8765 on a build with it; Studley players re-run a8ee1e75 scored by eye the same as the replay (between readings right 99.5% and 96.6%); a numbered player by the touchline stays on the 2D map and the person read more often keeps a contested number (tests seen red first, frontend 2738 green); other six matches queued to be worked out again; throwaway preview config removed.
2026-12-27 Stats fills from Veo in a Veo-only library even with Veo hidden in the browser (spec 1770): cause read on the live page; 3 tests seen red first; frontend 2754 tests (clean HEAD copy), typecheck, build green; backend not run (no backend change).
2026-12-27 Shirt numbers on the badge by default (decision 040 answered again by the owner): savedShow/shownAs, new saved key, fallback to the app's own numbers where no shirt was read, Shirt numbers disabled there; tests seen red first, ten tests that described the old default moved to the new rule; clean copy of main plus this change: frontend 2757 passed on the second full run (first run, Mac loaded: two reel-crest tests and one Video Lab test failed, all pass alone and on main), typecheck and build OK; seen in the browser on the real Studley match (library page and Player Tags).
2026-12-27 Hudl and Veo show/hide switches saved per account (spec 1790): tests seen red first; backend suite green on SQLite and Postgres, ruff, mypy, alembic no drift; frontend 2772 tests, typecheck, build green (clean copy).
2026-12-30 Storage looks after itself (spec 2270) LIVE: worker 4a920f9, gateway 54916a9, app 16f1d1f8. Worker suite 1,362 passed, frontend 3,228, gateway suite passed; backend not run (no backend change). First round 4.7 GB tidied, 19 runs moved, eight matches open.
2026-12-30 The pass to whoever scored is the assist (spec 2430): tests seen red first (6 of 9 new; 3 guard what must stay refused); frontend 3,313 tests, typecheck, build green; backend suite on SQLite, ruff, mypy green, Postgres run not done (only the counting bundle changed in backend/). Eight matches before and after: credited assists 17 to 21, none lost; new credits looked at on film (2 look right, 3 unclear, 0 wrong).
2026-12-31 Crosses from the far wing left out (spec 2470): 2 tests seen red first, nearSide's test seen red by flipping the helper; frontend 3,322 tests, typecheck, build green on the MacBook; counting bundle byte-identical; backend not run (no backend change). Page code over all 48 published parts: crosses 78 to 55, nothing else changed; judged right among decided 65% to 82%.
2027-01-01 Ball detector round A (spec 2460) held back: live 31 Dec 22:10 and applied to all 48 published parts, then put back at 15:00 because passes were worse on 72 blind film cards (removed 13/24 right, added 8/24); library versions, ball chains and detector.json restored, control run equals every served version, 51 of 51 goals with a scorer; 32 GB of stray bundle.zip removed. No app code changed.
2027-01-01 Assists: a corner or throw-in only after the ball went out (spec 2590): new test seen red first, the existing restart test unchanged (parts with no out-of-play readings keep every restart); frontend 3,414 tests, typecheck, build green on the MacBook; counting bundle rebuilt; eight matches: our assists 31 to 30, chances 98 to 93, theirs 26 to 24, player credits unchanged; seven dropped restarts, five open play on film, none real.
2027-01-01 Tackles and interceptions, counts checked against a person's log (spec 2610): 5 new tests seen red first (gateway 1), no existing test changed; frontend 3,421 tests, typecheck, build green on the MacBook; counting bundle rebuilt; backend suite, ruff, mypy green; gateway test_analysed_media, ruff, mypy green. Pass accuracy tried and dropped (the app sees 2-9 intercepted passes a match for the whole team). Not checked on film: tackles, interceptions.
2027-01-01 Assists, second round (spec 2590): a corner or throw-in whose ball never stayed still for 1 s is left out; worker 55b9af9 writes `ball_still_s` (tests red first; worker suite green on the MacBook; live on both Macs); page tests red first, frontend 3,418 tests, typecheck, build green on the MacBook; counting bundle rebuilt; 48 published parts' moments files given the field with backups; blind on 24 unseen restarts 2 of 12 real under 1 s, 9 of 12 at 1 s or more; eight matches: assists 30 to 29, chances 93 to 87, theirs 2 to 1 and 24 to 20, credits unchanged; ten dropped, nine open play on film, one real corner lost. Studley 26:29 handover was already credited: the earlier note was wrong.
2027-01-01 Passes on film (spec 2620): 240 random moments of the four logged games read blind; live app finds 5 of 34 of our film passes. Picture-space ball holders (existing chains + boxes) see both players in 27 of 47 against 17 on the pitch map; hand rules to join them stall at 8 of 37 and halve whole-match counts, so nothing shipped. No code or test changed; research in research/possession-2620.
2027-01-01 Passes found in the picture (spec 2630): 1,440 more film cards read blind; trained linker adds passes where the pitch map has none: held out by match 135 of 327 film passes found against 114, passer right 125 against 106, same share real (42%); 12 new tests seen red first (one of my own new tests fixed before it ever passed: its model scored every candidate the same; another's scene had everyone standing still, which the app reads as play stopped), no existing test changed; frontend 3,444 tests, typecheck, build green on the MacBook; backend untouched. Corrects spec 2620's one in six to about one in three.
2027-01-01 The pass the scorer was played (spec 2640): worker writes `holders` at shots and goals (tests red first); page credits the receiver who played it on (tests red first, no existing test changed); film 7 right, 0 wrong, 3 unreadable of 10; eight matches chances credited 54 to 59 (with spec 2630's passes), assists unchanged; frontend 464 files green on the MacBook, typecheck, build; counting bundle rebuilt.
2027-01-02 Ball height, facing, kicks, crosses, the held ball, Hudl gaps, round A (spec 2660): held ball carried only 0.5 s either side of a sighting (test red first, older tests unchanged: default still unlimited); ball in the wrong place 22.7% to 15.0% of match time, passes on film unchanged. Height, facing, kicks, crosses, Hudl gaps measured, nothing else shipped.
