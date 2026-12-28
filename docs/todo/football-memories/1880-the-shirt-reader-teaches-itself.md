# 1880: the shirt reader learns from each match by itself

Owner, 27 December 2026: "are you also improving the model/weights so it can just rely on the in built video lab in the future?", then
"Build it" to a training loop in Video Lab.

## What it does

After every published match, with nobody asked anything, when the worker has nothing else to do:

1. **Examples.** Every person of the match video whose own shirt was read three times or more, nine in ten the same, gives pictures: "this
   number, or no number". A number the owner corrected on a match counts before the app's, once the answers have been left alone for
   half an hour. At most 900 pictures of one number in one match. One digit teaches only when read five times over twenty seconds, with no
   two-digit reading ending in it on that track (a 14 or 16 seen from the side reads 4 or 6), and nothing teaches from around a change of person.
2. **Teaching.** On the MacBook, spec 1810's recipe, one round from the version in use, about a quarter of an hour.
3. **Exam.** Both versions read pictures neither was taught by this round: two match parts read by eye and kept out for good, and the
   newest match the version in use has not learnt from, which is kept out of the teaching. The by-eye pictures of every older kit are read too.
4. **Switch.** Used only if it reads at least 1% more numbers right on the unseen pictures with no more wrong, and is clearly worse on no
   set. Every version is kept and any of them can be put back.

Training tab: what it is doing, each version against the one before it, which is used, examples per match, **Teach it now**, an on/off
switch and **Use this one**. The admin's alone: one reader reads every library's matches.

## Where it is

| Part | Place |
|---|---|
| Versions, the one in use, settings | worker `reader_store.py`; `<runtime>/shirt-reader/` (pictures of children: never in git) |
| Which pictures teach | worker `reader_lessons.py` |
| Teaching, exam, the rule | worker `reader_training.py` |
| What is due next | worker `reader_loop.py`, from the worker's own loop when idle |
| Both Macs on one version | `model_sync.py`, role `shirt_reader`; node tasks `reader-lessons`, `reader-round` |
| Page | gateway `video_analytics_shirt_reader.py`; `training/ShirtReader.tsx` |

## Measured before it was built

- **The app's own examples are right.** Against people read by eye on five parts of the Studley match: with the weak reader before spec
  1810, 46 of 6,910 pictures had the wrong number (473 of 10,849 without asking a person's readings to agree); with today's, none of 11,013.
- **They teach as well as by-eye ones.** From the reader before spec 1810, taught on the four Studley parts by the app's own naming only and
  asked about the part kept out: 653 right and 6 wrong, from 509 and 59. By-eye teaching had got 648 and 7.

- **The surer rules** (one digit, change of person): wrong examples with the weak reader from 19 seconds of 2,461 to 0 of 1,380; with today's 0
  before and after, for 4 in 10 fewer seconds (Studley, 4,002 to 2,495).

## The first rounds (28 December 2026)

| Unseen pictures, right / wrong | Built-in | Round 1 | Round 2 (in use) |
|---|---|---|---|
| Studley part 3, by eye | 670 / 6 | 543 / 17 | 693 / 8 |
| Stratford part 3, by eye | 629 / 22 | 676 / 7 | 658 / 7 |
| The match kept out | | Studley: 1,321 / 21, built-in 1,418 / 2 | Stratford: 2,156 / 27, built-in 2,025 / 31 |

Round 1 lost and was not used. It kept out the newest match, Studley, which the built-in version had been taught from. The rule was then
changed to a match neither has learnt from, tried once by hand, and round 2 was the worker's own. Told plainly: the rule was changed after
seeing a loss, and the Studley by-eye part had been looked at before (spec 1810), so the next new match is the first exam nobody has seen.

## The seven matches read again (28 December 2026)

Owner: "re-read the seven matches with the new version". Passes, shots and balls won of ours tied to a player:

| Match | Before | New reading | In use |
|---|---|---|---|
| Stratford | 165/192 | 170/192, one goal more to the **wrong** player (a rebound) | old since spec 1960 |
| Wolverhampton | 214/240 | 216/240 | new |
| Cropredy | 253/293 | 254/293 | new |
| Easington | 302/349 | 308/349, one goal more, right since spec 1960 | new since spec 1960 |
| Studley | 94/145 | 102/145; labelled parts: no more right, 2 more wrong (1 to 3 of 85) | old |
| Birmingham | 180/205 | 181/205, one goal's scorer no longer sure | old |
| Leamington | 263/283 | 259/283 | old |

- **Better at reading is not the same as better credits.** 5% more numbers read gave a handful more moments, and four of seven were not worth
  taking. Measure the credits and look at every goal that changed before taking a new reading.
- **Easington's goal:** a free kick (run `0a340a8a`, 223 s). The shot is tied to a player standing in front of the ball, not to the one
  who takes it. The tie was there before; the old reading was unsure who he was, which hid it. Put right the same day (spec 1960).
- **Putting a match back:** the library shows the newest finished players run, so restore `<runtime>/match-players/<record>.json` first, then
  move the new run out of `jobs/`. The four were deleted at the owner's request, 28 December 2026 (11 GB); reading those matches again would make new ones. Tools: workspace `research/reread-1228`.

## What it does not do

- **A kit unlike every one it knows** is still not read (`shirt_net.knows`), so such a match gives no examples. A new kit needs its first
  pictures read by eye.
- **Matches already analysed keep their numbers.** A new version reads what is analysed from then on.
- **Only shirts.** Goals, fouls, passes and the rest learn by the ways in rule 85 or not at all.
- **An analysis waits for a round** that has begun, up to about a quarter of an hour. Without the MacBook nothing is taught.

## Open

- The exam is two match parts and one match. More parts read by eye, of other kits, would make it harder to pass by luck.
