# 028: The app's tags do not match Hudl's on a Hudl match, even with the pitch right. What next?

**Status:** answered 2026-12-03 (option 2)
**Raised by:** spec 950 (Hudl runs in the Video Lab), 2026-12-03

## The question
You asked that a Hudl run show Hudl's analytics and the app's side by side and that "they should
be nearly the same". They are now side by side. They are not nearly the same, and the pitch is no
longer the reason. Which of these do you want?
1. Leave it: on a Hudl match, Hudl's tags are the record and the app's are an estimate beside them.
2. Work on the app's reading of Hudl footage (the ball first), scored against Hudl's tags.
3. Have the worker place the pitch on Hudl footage itself, so no lines need placing by hand.
   (2 and 3 can both be done; 3 does not close the gap on its own.)

## Why it matters
- Measured on U11 v Sheffield Wednesday (H), 4 minutes from 3:00, with the pitch placed by hand
  and checked on the paint across the whole clip:
  - moments that line up within 4 seconds: precision 0.28, recall 0.16 (0.29 and 0.16 before the
    pitch was right);
  - possession: 82 / 18 % in the app against Hudl's 70 / 30 %; the two agree on who has the ball
    at 60% of the moments both cover;
  - counts that depend on the lines are close: throw-ins 5 against 7, ball out of play 8 against 8;
  - thirds and penalty-area entries: 17 against 14, mostly at different times;
  - passes: 20 in the app; the club does not tag passes in Hudl.
- The app sees the ball in 282 of 656 sampled frames on this clip. Who has the ball, and so
  possession, passes and entries, is read from that.
- Options 2 and 3 are worker changes and need analysis runs on the Macs. You paused worker jobs on
  3 December ("stop for the moment let me run the app and the video analytics"), so neither was
  started.
- Hudl's tags are the club's own judgement, with their own gaps (no passes; "contested
  possession" is theirs to call). "Nearly the same" may never mean every tag.

## Provisional default in use
Option 1. Both are shown; Hudl's tags are never edited or merged into the app's; the table says
the App columns are estimates that follow the pitch, the ball and the team labels. No worker job
was run.

## What changes if the answer differs
- Option 2: a worker spec for ball finding on Hudl's picture (smaller ball, wider view), scored
  with `scripts/score-analytics-tags.mjs` on this run and others. Needs the pause lifted.
- Option 3: a worker spec to place the pitch per frame from the painted lines it can see, with
  the frame-to-frame motion between. The Lab already shows that the motion holds a pitch for
  minutes (spec 950), so the worker would need the lines found once or twice a clip, not per frame.

ANSWER: Option 2. Asked "Do you want me to work on ball finding for Hudl footage in the
worker (decision 028), which means lifting this morning's pause?", the owner answered "Yes, lift
the pause" (3 December 2026, about 12:20). Option 3 was not asked for and is not started.

DONE (3 December 2026): [spec 960](../todo/football-memories/960-hudl-ball-chains.md). The ball
path on the reference run is more correct (spare balls by the goal no longer followed, chains no
longer cut in the low sun), and the tag score against Hudl did not rise: F1 0.34 before, 0.30 to
0.31 after, because two out-of-play spans had matched only through a wrong ball. What still
separates the two is not in this work: the ball model finds nothing for a ball at a player's
feet in a low sun (needs your labels on balls the machine did not propose, then a retrain), and
Hudl's own conventions (the wait for a goal kick is out of play; contested possession).
