# 1470: A number on each of our players that stays with them (trial, RCW v Leamington)

**Status:** Built 23 December 2026 (trial)
**Sensitive:** no account or credential surface. Reads finished runs only. It follows named
children through a match, so names stay the owner's own labels (decision 033, still open).

Owner, 22 December 2026: tag each home player "a number from 1 upwards, with 1 being the
goalkeeper and ensure that tag stays with the relevant player also keeping into account when
substitutions occur". Told it could not be done reliably, the owner asked for a trial: the app
carries the numbers, the owner confirms what it is unsure of. Leamington, Warwick only.

## What is wrong or missing today
- Spec 1220 cuts a track wherever two team-mates come within 1.5 m unless the follow-cam saw both
  before and after. On three matches 82 to 87% of meetings were cut, so an outfield player is
  followed for 37 to 84 s at a time (time-weighted median).
- Players are joined across a cut only by shirt numbers read on the **follow-cam**; none of the six
  analysed matches has any, so nobody is joined.
- Nothing knows about substitutions.

## What was found (23 December, Leamington)
- The closest distance at a meeting says little about whether the tracker swapped the players
  (1,410 meetings, two matches), so a smaller cut distance is not the answer.
- Our kit is only 14 to 33 pitch tracks per window before cutting: the tracks are long.
- **Shirt numbers are legible in the whole-pitch video** (4096 px wide, everyone in view all the time)
  whenever a player on the nearer half shows their back. EasyOCR and Apple's text recognition read
  almost none of them; a small network trained on labelled crops of this kit does.

## What changes
1. **Worker, "Build match players" run** (`squad_tracks.py`, `shirt_net.py`): for our team, crops from
   `panorama_view.mp4` three times a second; a small pinned network reads the shirt number (or "no
   number") on each. Written with the pieces of track as `squad_tracks.json`: where and when each
   piece is, what may follow it, and the numbers read on it. If it fails the match players still stand.
   - Tracks are cut where two of ours meet, **where the numbers read change over** (the tracker swaps
     players without their tracks ever meeting), and **where a number is next read on another track**.
     Without the last two cuts the solver put well-read players on wrong numbers (264 of 349 labelled
     moments right; 320 with them and the softer overlap rule).
   - Our keeper is the one in the goal we defend; a kit learnt in one window finds them in the others.
   - Only the kit and light the reader was taught are read (`shirt_net.knows`); elsewhere the pieces are
     written with no numbers and the panel says so.
2. **App, `squadNumbers.ts` (pure):** gives every piece a player at the least total cost: readings, the
   track going on, a swap at a meeting, distance to run, nobody in two places, your answers.
   A moment is `sure` within 10 s of a reading or answer on an unbroken track, or between two that agree.
3. **Tags:** 1 is the goalkeeper, 2 upwards those who started in shirt order, then others as they come
   on. A dashed ring is an unsure tag. A switch shows shirt numbers instead. A tag in use never changes.
4. **You confirm** (`SquadNumbersPanel.tsx`, `SquadFilm.tsx`): the longest unsure stretch first, close up
   on the player, one click (a player, "Another player of ours", "Not one of ours"). It asks near the far
   end of a stretch, where one answer settles all of it; if the answer differs, the change is looked for
   in between. Anybody can also be clicked on the film. Undo takes back the last answer.
5. **Substitutions:** offered when one player goes for at least 150 s as another who was away as long
   comes on; you confirm. A returning player keeps their number.
6. **Gateway:** `squad_tracks.json` served; one new review field, `squad`, on the match players run.

**Not built, though first planned:** tags on the follow-cam and the 2D pitch (the panel has its own
whole-pitch film for every window instead); a limit on how many of ours are on at once.

## Revision 2: one video (owner, 23 December 2026)
Owner: "this should be incorporated into the main video lab player to avoid duplication - do that so i only
have one video to review and update".
- The panel's own film is gone. Tags are drawn on the main player, Whole pitch and Follow-cam, on **every
  part of the match**: a part finds the newest match players run that covers it (`useSquadNumbers.ts`).
- Answers save to that one run's review whichever part is open, so there is one set of answers. Labels still
  save to the part, as before.
- The questions sit under the player. Nothing moves until you press Answer: the player then goes to the
  Whole pitch view, close up on the one asked about. This part's questions come first, the longest first;
  other parts are opened in the same player from their button, at the question.
- Clicking one of ours on either view selects them as before and also says who they are tagged as, with the
  choices. Opponents get no such choices.
- A tag with no room above a far player goes under their feet: on top it hid them.
- The match players run is a copy of the first part. It says so and offers to open the part itself, since
  labels saved on the copy do not reach the library.
- The close-up is nearer for a player farther away. The one asked about is ringed on the Follow-cam too, when
  its camera has them. Opening another part brings the player back into sight.
- Working the numbers out again after an answer takes about 0.4 s, from 1.0 s: same results on 115 random
  sets of answers, old code against new.
- Not on the analysed video download, the library or the 2D pitch.

## What must NOT change
- `match_identities.json`, its panel, stats and every existing review field.
- Runs without `squad_tracks.json` look exactly as today. The review field is sent only once set.
- Nothing here feeds moments, possession, teams or the library version: it is a trial in the Lab.
- No face, voice or gait identification. Shirt numbers and position only; no child is named by the app.
- Footage crops and the label sheets stay in scratch, never in the repo.
- Existing tests pass unmodified.

## Non-goals
- Opponents, Hudl runs, other matches, stats per tag, the library's match page.

## Open questions (and the provisional default in use)
1. Tags 1 upwards or real shirt numbers: 1 upwards, as asked, with a switch.
2. Whose names: decision 033; the trial shows tags and shirt numbers, no names.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| Solver: read numbers | two pieces read 8 are one player | read 8 and 4 are two |
| Worker: a swap inside one track | 6 then 16 on one track are two pieces | one stray misread cuts nothing |
| Solver: unread piece | carried by track, marked unsure | a piece too far to run to is not joined |
| Solver: one place at a time | two pieces at one moment never share a player | - |
| Solver: your answer | holds over a wrong read, and moves what follows | removing it restores the old result |
| Solver: substitution | off then new number on: offered once, tag kept on return | a player hidden briefly is not a substitution |
| Tags | keeper 1, outfield 2 upwards, substitutes next | tags in use never change |
| Worker: pieces and votes | votes land on the right piece | a crop with another player in front gives none |
| Gateway | `squad` saved and returned | bad shapes refused |
| Real footage | numbers I read by eye on moments held back, v the tag at that moment | the same with tracks alone |

## Measured on Leamington (43 minutes, five windows)
655 shirts labelled by eye. Each window was read by a network that never saw that window.
| | Right |
|---|---|
| The reader, on legible numbers | 77 to 92% a window; 83 to 96% of its confident reads |
| Sure tags, moments with a readable shirt | 297 of 306 |
| Sure tags, every reading on that stretch held back | 92 of 108 |
| All tags, every reading on that stretch held back | 127 of 349 (tracks alone: 96 of 349) |

Sure of 68% of our outfield time with no help. If you agreed with the app every time, 60 answers would
make it 83%, 100 answers 89%: a lower bound on the clicks. The shipped reader learnt from all five
windows and gives 73% and 106 questions; its own accuracy here is not a fair test.

**Another match (Warwick in the same shirts, brighter light): about half of 90 confident reads were
wrong** (16 as 14, bare backs as 7 or 8), so it is refused there. A new match needs its own labels.
**Substitutions had not been seen working on real film.** It said here that Leamington shows none: that was
wrong. It has four, found once players were told apart by their looks (spec 1490). The offer at 27:08 taken for
false here (11 off, 8 on) had the right player coming on and the wrong one going off: it was 6. The 150 s rule stands.
Known limits: a 9 may exist and is not known to the reader; two keepers in turn would both be 1.

## Real-account check
None needed.

## Verification (filled in when shipped)
- [x] suites green: frontend 2,357; backend on SQLite and Postgres; worker 104 files; gateway
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl or Veo modified; no existing library file deleted or overwritten
- [x] real-account check: not needed
- [x] revision 2 (app only): seen in a local harness on the real match, all the above, desktop and 390 px wide.
  Not signed in to the hosted site. `SquadFilm` and its panel test were removed with the second video; the
  behaviours are tested on the page in `SquadInPlayer.test.tsx`.
