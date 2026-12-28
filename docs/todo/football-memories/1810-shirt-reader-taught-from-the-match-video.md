# 1810: the shirt reader taught from the match video (6/16 and 7/17)

Owner, 27 December 2026, about Norton Lindsey v Studley: numbers were being lost and changed on players in plain view. Spec 1750
fixed how a number is held on a person. What was left is the reader itself: when it reads a shirt wrongly the app shows a wrong
number, however well the number is then held. The owner picked this up as its own task: "Stronger shirt reader for 6/16 and 7/17".

Status: DONE and live, 27 December 2026: worker 5172b2e on both Macs, app in the commit that adds this file. All seven published matches' players were run again on it by 00:05 on 28 December.

## What is wrong with the reader today

Measured on people whose shirt was read by eye, on pictures the worker really shows its reader (the match video, three a second,
people in our colours). A "read" is an answer at 0.6 or more, the bar the worker uses.

| Part of the Studley match | People read by eye | Reads | Right | Wrong |
|---|---|---|---|---|
| 1 (taught from, below) | 49 | 638 | 91.1% | 57 |
| 4 (taught from, below) | 33 | 591 | 91.2% | 52 |
| 2 (never taught: the yardstick) | 39 | 471 | 86.8% | 62 |
| 5 (never taught: the yardstick) | 59 | 836 | 90.4% | 80 |

One read in ten is wrong. By shirt, on the two yardstick parts:

| Shirt | Right of its reads | Mostly read as |
|---|---|---|
| 4 | 120 of 122 | |
| 5 | 302 of 329 | 7 (20) |
| 6 | 151 of 169 | 16 (8), 5 (7) |
| 7 | 243 of 249 | |
| 9 | 28 of 34 | 6 (3) |
| 16 | 256 of 299 | 6 (19), 5 (13), 7 (9) |
| 17 | 65 of 105 | 7 (28) |

Why: the spec 1650 teaching had 394 Studley pictures marked by eye, and only 8 of them were shirt 17 (30 of shirt 7, 29 of
shirt 6, 32 of shirt 16). It had seen shirt 17 mostly on another club's kit (Birmingham, 78 pictures). Those pictures were also cut
from the whole-pitch link's views, not from every person on the match video, which is what the worker reads since spec 1750.

## The yardstick

- Parts 2 and 5 of the Studley match, read by eye before any training (used to choose the way of teaching; the final test is
  part 3, below): 98 people (follow tracks near the camera), each given the
  shirt seen on their back. Tracks with no number seen are left out; seven with an unclear or mixed reading are dropped; three
  taken for shirt 7 by black undersleeves alone were dropped when a shirt 9 was found wearing them too.
  `research/ident-1720/truth/40fd.labels.json`, `truth/1477.labels.json`; sheets `truth/40fd-*.jpg`, `truth/1477-*.jpg`.
- Reader level: `reader/score.py`, every picture of a labelled person, reads right or wrong by that person's shirt.
- App level: `sim/real2.sh`, the app's own numbering code over a players run, scored over each labelled person's whole time in
  view: right and sure, right but unsure, wrong, no number.
- Other kits: the by-eye pictures of the six other matches the reader knows (1,282 pictures), which must not get worse.

App level today, real run `a8ee1e75`, parts 2 and 5: right 93.4% of the time in view (sure 85.8%), wrong 2.7%, no number 3.9%.
Shirt 17 in part 5 is the worst: right 59%, wrong 23%.

## What is taught

Parts 1 and 4, where 82 people already had their shirt read by eye for spec 1750:

1. Every picture of those people as the reader gets it: 4,248 pictures (shirt 4: 648, 5: 863, 6: 483, 9: 146, 16: 1,351,
   17: 757). Each shows that person's number or no number at all (a front or a side); it cannot show another number. The reader is
   taught exactly that, so a 17 read as 7 is pushed to 17 or to nothing.
2. Shirts 17, 6 and 9 marked picture by picture by eye off numbered sheets: 316 that plainly show the number (17: 129, 6: 139,
   9: 48) and 553 that plainly show none. The unclear ones were left out.
3. The spec 1650 teaching unchanged underneath: 1,676 pictures marked by eye across seven matches, painted numbers, and each
   match's own groups.

Shirt 7 has nobody read by eye in parts 1 and 4, so it is taught nothing new; its test is that the 17s stop being read as 7 while
the 7s in part 2 are still read.

## What was tried

Each row is one way of teaching, 3,000 steps, parts 1 and 4 taught, scored on parts 2 and 5 (the yardstick). "App" is the app's own
numbering over the real players run with only this reader's match-video readings swapped in: right / wrong / no number, % of the
time each person read by eye is in view.

| Way of teaching | Reads | Right | Wrong | App |
|---|---|---|---|---|
| Today's reader | 1,293 | 89.5% | 136 | 93.2 / 2.0 / 4.8 |
| The 1650 way, match video only as extra unmarked pictures | 1,327 | 89.2% | 143 | not run |
| "Own number or nothing" on every picture, nothing marked by eye | 439 | 99.5% | 2 | not run |
| The same at a third of the weight | 634 | 98.7% | 8 | 92.4 / 1.6 / 6.0 |
| ...plus the pictures marked by eye | 1,177 | 98.6% | 17 | 94.7 / 1.3 / 4.0 |
| ...plus a floor on how often a number is shown | 1,315 | 97.9% | 27 | 94.4 / 1.1 / 4.5 |
| **...plus the pictures today's reader already reads as the person's own number, taught as that number** | 1,485 | 97.9% | 31 | 95.0 / 1.1 / 3.9 |
| The same without "own number or nothing" | 1,531 | 96.0% | 61 | 95.1 / 1.2 / 3.7 |

- The 1650 way cannot fix it: it only takes on pictures the reader already agrees with itself about, and found 17 of shirt 17.
- "Own number or nothing" alone makes a reader that almost never errs and reads a third as often: saying nothing is always allowed.
  The pictures marked by eye and the ones it already read right are what keep it reading.
- Second and third rounds, where the reader's own agreed readings are added, made every way a little worse. One round is used.
- A fresh check of another kit: Birmingham's odd parts kept out of the teaching, new way 125 of 134 read, 1 wrong; the 1650 way
  120, 1 wrong. So the new way does not cost other kits their numbers.
- The worker's own reader code gives the same answers with the new weights as the training script (same 1,514 reads).

The yardstick chose among those rows, so it could no longer be the final test. Part 3 was then read by eye (38 people; 23 more with
no number seen, 10 dropped as unclear) before any new reader had been run on it. One track there was a 4 for 40 seconds and a 5
after; it counts as 4 for its first 45 seconds only.

Two readers were then run on part 3: the bold row (taught parts 1 and 4), and the same way taught parts 1, 2, 4 and 5, because
shirt 7 has nobody in parts 1 and 4 and the bold row had started reading some 7s as 17 or 6.

| Part 3, never taught, 2,585 pictures of 38 people | Reads | Right | Wrong | 7 | 16 | 17 | App |
|---|---|---|---|---|---|---|---|
| Today's reader | 558 | 88.0% | 67 | 280 of 298 | 87 of 103 | 1 of 29 | 88.2 / 2.9 / 8.9 |
| Taught parts 1 and 4 | 519 | 96.5% | 18 | 184 of 200 | 118 of 118 | 32 of 32 | 91.1 / 2.6 / 6.3 |
| **Taught parts 1, 2, 4 and 5 (shipped)** | 655 | 98.9% | 7 | 296 of 302 | 127 of 127 | 30 of 30 | 92.5 / 2.6 / 4.8 |

## Result

The reader taught from four parts is the one shipped: `shirt_net.npz`, sha256 `a182a992...`, worker main 5172b2e. What it was
taught: 9,592 match-video pictures of people read by eye (shirt 4: 1,216, 5: 1,807, 6: 1,266, 7: 850, 9: 397, 16: 2,535,
17: 1,521) as "own number or nothing", of which 2,292 it already read right are taught as that number; the 869 marked one by one;
and the 1650 teaching underneath. On the by-eye pictures of the other six matches it reads 870 of 870 numbers (today's: 841, 5
wrong) and a number on 1 bare shirt of 412 (today's: 1); on Studley's own 170 of 170.

On part 3, which it never saw: wrong reads 67 to 7, and it reads more (558 to 655). Shirt 17 goes from 1 right of 29 to 30 of 30;
16 from 87 of 103 to 127 of 127; 7 from 280 of 298 to 296 of 302. Its 7 wrong: six 7s (four as 6, two as 9) and one 6 as 4.

How far to trust that: two readers were tried on part 3 and the better kept, so the figure is a little kind. It is one match, one
kit, one afternoon's light; part 6 has nobody read by eye. The app-level line swaps only the match-video readings into the old
run, so the real figure is the worker's own run below.

## The worker's own run, and what it showed about the app's rule

Live on both Macs at 21:27 on 27 December (worker main 5172b2e, `shirt_net.npz` a182a992..., code digest ed3ce188dc34 on each;
MacBook backup `src.cacf060`; pointers before it in `runtime/match-players-before-1810`). Studley's players run again as
`c2af2bb3` (17 minutes, shared between the Macs since spec 1820): 6,229 readings kept on the match video, where the run before
(`a8ee1e75`) kept 4,867.

What the app shows, over the whole time in view of the 217 people read by eye in five parts (right / wrong / no number, %):

| | Part 1 | Part 2 | Part 3 (never taught) | Part 4 | Part 5 | All |
|---|---|---|---|---|---|---|
| Old reader, old rule | 93.2 / 4.5 / 2.3 | 95.1 / 1.2 / 3.7 | 88.2 / 2.9 / 8.9 | 90.4 / 6.0 / 3.6 | 92.3 / 3.6 / 4.1 | 91.9 / 3.6 / 4.5 |
| New reader, old rule | 93.9 / 3.3 / 2.8 | 89.7 / 0.0 / 10.3 | 93.8 / 0.4 / 5.8 | 95.2 / 3.3 / 1.4 | 95.7 / 0.3 / 4.0 | 93.8 / 1.4 / 4.8 |
| **New reader, new rule (live)** | 97.4 / 0.0 / 2.6 | 96.8 / 0.0 / 3.2 | 96.6 / 1.4 / 2.0 | 99.4 / 0.2 / 0.4 | 96.8 / 0.0 / 3.2 | 97.3 / 0.3 / 2.4 |

The new reader alone cut wrong numbers by more than half, but in part 2 shirt 16 lost its number for half its time in view. Person
by person the readings were right (one 16: fourteen readings, all 16, no number shown). What was left was the app's rule from spec
1750 (`followNumbers.ts`):

- **Two people, one number.** The one read as it more often had it for as long as both were in view. A person in view for two
  minutes and read as 16 thirty-five times in their last forty seconds took 16, a minute earlier, from the player being read as
  16 right then. Now the readings within 10 seconds either side decide, then whose reading is nearest, then the old count.
- **A link still had a say** in who a person was even where their own shirt had been read: links to the track that is 5
  made somebody 5 for 45 seconds although they were read as 16 twenty-seven times and as nothing else. Now a person with three or more
  readings of which nine in ten agree is that player for as long as they are in view, and no link votes.

Spec 1750 had measured the first of these and found it moved nothing; with one reading in ten wrong it could not. Checks:

- **A match the rule was not shaped on.** One part of Racing Club Warwick v Stratford (white shirts, another reader state: its
  players run was still the old one) read by eye after the rule was fixed: 27 people, right 94.6% to 98.0%, no number 5.4% to
  2.0%, nothing wrong before or after. `truth/121e.labels.json`.
  On that match's new run, with the new reader: right 98.4%, no number 1.6%, nothing wrong.
- **With a noisy reader it does no harm:** the old Studley run under the new rule, 91.9 / 3.6 / 4.5 to 92.5 / 3.4 / 4.2.
- Tests first: two new ones in `followNumbersFilm.test.ts`, red before the change. No existing test was changed; "the one read
  as it more often" still holds when both are read around the same moment.
- The five Studley parts chose the rule's two numbers (10 seconds; three readings, nine in ten), so their figure is kind. The
  Stratford part is the honest one.

Found and left: on the Stratford part numbers were shown on four people who are not ours (two coaches in dark tops, the
referee, one opponent) for about 480 moments, old rule and new alike. The reader read a number on them and the kit check let them
through. On the new run it is two people and 159 moments (8 readings on them where there were 18). Not looked into further here.

## All seven matches

Run again on worker 5172b2e between 21:28 and 00:05, each shared between the two Macs (17 to 25 minutes): Studley `c2af2bb3`,
Easington `7143186c`, Cropredy `8de88ce2`, Wolverhampton `f7d33d82`, Stratford `7bfe3288`, Birmingham `09af9409`, Leamington
`60b34489`. Each has `film` for every part and its own look cards. Only Studley (five parts) and one part of Stratford are
measured against shirts read by eye; the other five matches are not measured at all.

The 14 runs they replace (the seven from before spec 1750, the six from before this spec, and one that failed when the worker
was restarted at 19:54) were deleted from the mini on 28 December at the owner's word: 23 GB came back at once (38 to 61 GB
free). Before deleting: no current pointer named any of them, nothing else in the runtime referred to them, and the owner's
answers in four of them (`review.json`) were byte for byte the same as in the runs that replaced them. The pointer backups in
`runtime/match-players-before-1750` and `-before-1810` now name runs that are gone, so the way back to the old numbering is the
old weights and a new players run (see the handoff), not those files. Eleven small look cards of the deleted runs are still in
`runtime/player-cards`; nothing reads a card but by its run.

## Not done, and why

- **No whole offline rebuild before going live.** It was started on the mini and stopped at the owner's request to free memory
  (12 GB). The worker's own run after the deploy is the check instead, with the old weights and old run kept to go back to.
- **No test was red first.** The change is a file of weights. The worker's tests use no footage (pictures of children are never
  committed), and drawn shirts do not tell the two readers apart: the new one reads none of the drawn 7s and 17s. The pinned-hash
  test, the bare-shirt test and the kit tests pass with the new weights; the evidence is the by-eye figures above.
- **Other kits were not taught anything new.** Their 6/16 and 7/17 were not measured on the match video; only their older by-eye
  pictures were checked. The same way of teaching would need people read by eye in those matches.
- **Where two people are read as one number** the app still gives it to the one read more often (spec 1750). Fewer wrong readings
  make that rarer; the rule is unchanged.
- Other number-reading models were looked at for spec 1750 and none was taken on; this spec only retrains our own small network.

Working folder (never committed, pictures of children): `~/Football-Memories-Workspace/research/ident-1720/`: `reader/train3.py`
(the teaching; shipped run: `WEAK=1 ANCHOR=1 TEACH="46b5 8f30 40fd 1477" YARD=a36e train3.py live 3000 0 wh.pt`), `reader/score.py`,
`reader/predict.py`, `reader/export.py`, `truth/*.labels.json`, `sim/swapfilm.py`, `sim/real2.sh`.
