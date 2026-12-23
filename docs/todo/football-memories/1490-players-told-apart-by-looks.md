# 1490: Our numbered players told apart by how they look, not only by their shirt number

**Status:** Built 23 December 2026 (extends the trial, spec 1470)
**Sensitive:** no account or credential surface. Reads finished runs only. It learns what named
children look like within one match, so nothing learnt is kept between matches (see "What must NOT change").

Owner, 23 December 2026: "you've put the numbers on their heads so i can't tell who they are, also attributes
that need to be built into the logic model for training/weights are as follows - position on pitch, skin colour,
hair colour, boot colour, shirt number plus any other defining items - look externally for models or ideas on what
you can build in to support this. quite often the player numbers switch over when they cross another player or for
no reason you have a number over their head but you're unsure when its still the same player that was previously
tagged with a number so accuracy needs to be improved".

## What is wrong or missing today
- The tag was drawn on the head of a player in the close-up. (Fixed first, on its own: live 14:15 UTC.)
- A player is known only while a shirt number is read. A tag is sure for ten seconds either side of a reading,
  so it goes unsure on the same player for no reason anybody watching can see (4,581 s of 16,443).
- When two of ours cross and neither back is seen after, the tracker's guess stands. It is often wrong.

## What changes
1. **Worker, `squad_looks.py`, inside "Build match players":** in the same pass over the whole-pitch film, a picture of
   each of our players head to boots every 0.67 s. The player-matching network the app already has (SportsReID,
   ViT-B/16) turns each into 512 numbers. One linear layer is taught **in this match** which of those numbers mark
   which player, from stretches where a shirt number was well read. Hair, skin, boots, socks, sleeves, leggings and an
   armband are all in the picture, and the lesson finds their weights: none is written down by hand.
   - Each part of the match is judged by a layer that never saw that part.
   - A look counts only when the player is also *familiar*: close to their own usual look. Without that, somebody never
     learnt was named as a known player 21% of the time; with it 3%.
   - A stretch is cut where the player on it changes, even when no number shows it.
   - No matching network, or fewer than two players learnt: the file is as before.
2. **App, `squadNumbers.ts`:** looks are evidence beside readings, tracks and running distance. A moment is sure where the
   looks are sure. A short scrap in a bunch keeps the tag of the player before it, or changes once to the one after,
   not guessed scrap by scrap. A moment that looks like somebody else is never sure.
3. **Questions** are asked at a moment when nobody stands near the player in the picture.
4. **Substitutions** are worked out from sure time only.
5. `squad_tracks.json` gains `looks` on the file, and `looks`, `views`, `seen`, `plain` on a piece. Older files work as before.

## What each attribute is worth (Leamington, moments labelled by eye, in a part of the match not taught)
| Evidence | Right |
|---|---|
| Whole look through the matching network | 339 of 351 (97%) |
| Plain colours only: hair, skin, shirt, shorts, socks, boots | 336 of 351 (96%) |
| Colours added to the network | no better than the network |
| A small network of our own from scratch | 93 to 95% |
| Position on the pitch alone | 80 of 165 (48%) |
| Position added to looks | no better |
Position is still used for what it is good at: how far somebody could have run. Under 40 pixels tall, looks are right about
half the time, and in a crowd 81 to 87%, so both are left out of the lessons.

## Result, old v new (Leamington, 43 minutes)
| | Before | Now |
|---|---|---|
| Tags right, with every reading on that stretch hidden | 127 of 349 | 337 of 349 |
| Sure tags right, the same way | 92 of 108 | 326 of 331 |
| Clear pictures that agree with the tag shown | 86.2% | 99.0% |
| Tag changes along a track where the player had not changed | 56 | 25 |
| Not sure, of 16,443 s tracked | 4,581 s | 2,176 s |
| Questions left | 106 | 59 |
The weights in the app were chosen on a third of the 349 moments; on the other two thirds 219 of 230 are right. "Clear pictures"
uses the same looks the tags do, so it measures steadiness, not truth. Tags change along a track more often than before
(160 v 126) because the tracker really does swap players and the change is now followed.

**Correction to spec 1470:** Leamington does have substitutions. The app now finds four, all checked by eye on film:
21:41 8 off 7 on; 27:20 6 off 8 on; 49:01 11 off 4 on; 58:05 14 off 11 on.

## Looked at outside
- GTA-Link (https://github.com/sjc042/gta-link, MIT): split a track where its looks change, then join tracks by looks.
  The idea used here, but taught per match with known numbers, which is far stronger than unnamed clusters.
- Jersey number pipeline (https://github.com/mkoshkina/jersey-number-pipeline): non-commercial licence. Not used.
- PRTReID: weights not published. OSNet, DINOv2: general matching networks; nothing left for them to add at 97%.
- SoccerNet Game State (https://arxiv.org/abs/2404.11335): number, role and looks together, as here.
Nothing was downloaded.

## What must NOT change
- No face, voice or gait identification. What is learnt is what they look like *in this match's kit*, it is thrown away
  when the run ends, and only shirt numbers come out of it. No child is named by the app (decision 033, still open).
- Match players, stats, moments and every review field. Your answers always win over looks.
- Pictures of players stay in memory or scratch, never in the repo.
- Existing tests pass unmodified.

## Non-goals
- Opponents, Hudl runs, a match where no shirt number can be read. There, nothing teaches the looks: a few answers from the
  owner per player could, and that is the next thing worth building.

## Test plan
| Test | Asserts | Negative control |
|---|---|---|
| Worker: known by looks | an unread stretch gets the right number | a player never taught is not named |
| Worker: judged fairly | wrong readings in a part cannot make it agree with itself | - |
| Worker: cut at a change | one track, two players, two pieces | one player, one piece |
| App: crossing, no number after | tags stay on their players, both ways round | nothing seen: not sure |
| App: no flicker | tag held through a bunch, or changed once | far with nothing seen: not held |
| App: substitutions | offered when seen | a six-second scrap is not one |
| App: older files | as before | - |

## Verification (filled in when shipped)
- [x] suites green: frontend 2,416, backend on SQLite and Postgres, worker (all 105 test files), lint and types.
  `ReelCrest.test.tsx` failed twice while the Mac was saturated and passed alone and in a full rerun
- [x] the worker's own build over the whole match, before release: the same four substitutions, 339 of 357 labelled moments
- [x] seen in a local harness on the real match; not signed in to the hosted site
- [x] no credential, cookie or picture of a player in the repo, a log or a fixture
