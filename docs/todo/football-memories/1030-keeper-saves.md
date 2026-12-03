# 1030: Keeper saves count every shot on target in a long tag

**Status:** Shipped 3 December 2026 (app only); LIVE on the admin library as main 8b895a8; the On target row as main bfd9435
**Sensitive:** no (frontend reading of cached tags. No Hudl request, no credential, session or
library change; no worker, gateway or backend change.)

## Owner request (3 December 2026)
"using the hudl tags for goalkeepers i'm not convinced it is correctly calculating the number of
saves each goalkeeper has made during a match as the number looks quite low - investigate this
and resolve as needed"

## How saves were counted
`frontend/src/lib/goals.ts`: likely saves = the opposition's ON TARGET tags that do not touch one
of their GOAL tags, each given to the keeper in goal at its shot (tag start + 20 s). Null ("Saves
not counted") when the match tags no shots on target at all. Hudl has no save code.

## What was measured
On the admin library's cached tags (241 matches with tags, read-only copy of the metadata; no
Hudl request) and the same reading run through the app's own `matchGoals`:
- Only 91 matches tag ON TARGET; in those, 364 of the opposition's 365 goals carry one ON TARGET
  tag starting with the goal tag, so a goal's own shot is tagged consistently.
- Each save went to the right keeper: of 518 saves, 286 have a keeper tagged at the save
  moment (11-14 s into the tag), and all 286 went to that keeper. None disagreed.
- The keeper's tag is not a save on its own: he is tagged at the shot on 34% of the
  opposition's chances that were neither on target nor a goal (59% of saves, 26% of goals), and
  on wide shots followed by our goal kick at a third of them.

## What was wrong
1. **A long ON TARGET tag holds more than one shot, and was counted as one.** The tag is 25 s
   (1,838 of 1,989 on both sides exactly), but 72 of the opposition's 901 run longer, by any
   amount from 0.1 s to 39 s, and 68 by more than a second. Of those 68, 35 touch a goal: in 34
   the goal tag starts at their tail (length - 25 s in), in none at their start, and the keeper
   is tagged at their start 17 of 35 times, as at a save (55%), not as at a goal (25%): a first
   shot on target, then a goal. Every such tag was dropped whole, so the save went. The other 33
   (no goal) held two saves each, counted once.
2. **A separate save just before a rebound goal was dropped** because its tag touched the goal
   tag (4 in the cache).

## The change
- The match's usual ON TARGET length (whole seconds, both sides; it must lead outright and be
  seen 3 or more times, else nothing is split). A tag more than 1 s longer holds a first shot at
  the usual point and a last at its end. Under a second over is one shot pressed twice.
- Each opposition goal takes the one shot nearest its ball going in from the on-target tags it
  touches; every other shot is a save. A repeated record of the same tag counts once.
- Keeper spells, conceded goals and the goals list are unchanged.

## Effect on the cache (admin library, 241 matches)
Saves 518 -> 590 (named keepers 480 -> 549), 37 matches change, no goal, spell or conceded count
changes, no match gains or loses "not counted". By cause: 33 second saves in long tags with no
goal, 19 first-shot saves where the goal came 2.5 s or more later, 16 where it came 1 to 2.5 s
later, 4 separate saves before a rebound goal. Per keeper, for example, the U11 keepers 94 -> 104
and 75 -> 85, the U12 keepers 61 -> 74 and 41 -> 46.

## Not certain
- The 16 tags whose goal came 1 to 2.5 s after the first shot could be one shot whose ON TARGET
  was pressed a beat before the goal. The keeper is tagged at their start 9 of 16 times (a plain
  goal: 1 in 4), so most read as a save then a rebound; at worst 16 saves too many in 241 matches.
- A tag over 50 s may hold three shots; it is counted as two (one tag in the cache, 64 s).

## Not done
- 150 of 241 matches tag no shots on target at all (79 of them in 2026). Their saves stay "not
  counted"; an estimate from what follows each chance (our goal kick: 18% were saved, a corner:
  54%, neither: 64%, measured on the matches that tag them) would be a new reading, not a fix.

## Follow-up: the On target row (owner: "fix the on target row in match stats too")
The match stats' "On target" row counted tags, so a long tag was one shot there and shots faced
(saves + conceded) ran above it. The shot reading moved to `lib/shotsOnTarget.ts` (later `lib/shotTags.ts`) (`usualLength`,
`shotsIn`), used by the saves and by `teamProfile` (`lib/matchProfile.ts`), which feeds the match
stats, the match report's team bars and the library's team profile: each ON TARGET code now
counts shots, every other code still counts tags.
- Cache (admin library, 97 matches with the row): opposition 901 -> 969, ours 1,088 -> 1,151, 56
  matches change, every other row unchanged. The opposition's On target now equals saves + goals
  conceded in 95 of 97 matches (60 before); the two left each have a goal Hudl tagged with no ON
  TARGET tag (U10 v Sheffield Wednesday Pitch One 34:05, U11 v West Brom Game 1 7:48).
- Seen, not changed: 873 of 10,371 CHANCE tags also run more than 1 s over their usual length, so
  the Chances row may undercount the same way; not checked that those hold two chances
  (checked and changed next).
- Test first: `hudlTeamStats.test.ts`, a 46 s opposition tag among 25 s ones, seen failing on the
  old code (opponent 4 for 5). Its first fixture named the club "Riverside", which left our
  "RIVERSIDE FC" code unplaced (own 0); the club became "Riverside FC" before the red run.

## Follow-up: the Chances row (owner: "Yes, check Chances")
Checked on the admin library's cache (241 matches, 10,371 CHANCE tags), then changed the same way.
- Long chance tags: 873 run more than 1 s over the match-side's usual length (25 s in 471 of 473
  match-sides): 525 by 1-5 s, the rest up to over 40 s.
- Their tail holds a shot: an ordinary chance is on target or a goal at its start 48% of the time;
  the end of a long one lines up with an ON TARGET or GOAL end 35-82% of the time by length.
- The deciding check, in the 6 matches where Hudl tags each player's finishing: 0 of 117 ordinary
  chance tags hold two separate finishing touches, 8 of 27 long ones hold two or three, and a
  finishing touch sits near the tail of 21 of the 27. So a long chance tag is usually two attempts.
- Before the change On target ran above Chances in one match for each side; none after.
- Change: `lib/shotsOnTarget.ts` became `lib/shotTags.ts`, and `teamProfile` reads CHANCE codes
  with it as well, each code against its own stem's usual length (ON TARGET and CHANCE).
- Cache, with the app's own code: Chances ours 5,724 -> 6,312, opposition 4,647 -> 4,935, 186 of
  237 matches change, every other row unchanged.
- Least certain: the 1-5 s overruns (525 of 873) are the hardest to tell from one move pressed
  twice; the finishing-touch matches are too few to split by length. A tag under 1 s over is still
  one chance.
- Test first: `hudlTeamStats.test.ts`, a 46 s opposition chance among 25 s ones, seen failing on
  the old code (opponent 4 for 5). No existing test edited.

## Tests
Seven new in `goals.test.ts`. Three seen failing first (each one save short: 3 for 4, 4 for 5,
3 for 4). Two duplicate-record guards: a repeated ON TARGET record (seen failing with the
de-duplication taken out) and a repeated goal record (seen failing, 3 for 4, before goals were
de-duplicated). A guard each for under a second and for no usual length (pass before and after).
No existing test edited.
