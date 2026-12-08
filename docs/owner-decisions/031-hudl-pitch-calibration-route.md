# 031: How should the lab find the pitch on Hudl footage: a downloaded pitch model, or our own fit?

**Status:** answered 2026-12-08
**Raised by:** spec 1150, 2026-12-08

## The question
On 261206 U11 v Manchester City the 9v9 is played across half of a full pitch, so its four sides are
the full pitch's painted goal line, halfway line and touchlines. To place that pitch automatically
the lab has to find the full pitch's painted markings in the picture (the goal area, penalty box and
arc are in view near the camera almost all the time). Two ways:

1. Download a pitch keypoint model trained on 11v11 markings (for example from the SoccerNet camera
   calibration work). Most likely to be right first time. Needs its licence checked and its weights
   downloaded onto both Macs.
2. Build our own fit from the painted lines the worker already finds. No download; slower to make
   reliable.

Also: should the half pitch's size be fixed (about 68 x 52 m) or measured from the painted lines?

## Why it matters
Until one of these exists, a Hudl run's automatic pitch outline can be wrong (Man City: a strip along
the far fence) and the pitch is set by hand with "Edit pitch on video" (drag each line onto the paint,
or use the snap), once per camera shot that needs it.

## Provisional default in use
Neither is built. The editor and the snap are the route; the size is the one you pick in the 2D pitch.

## What changes if the answer differs
- Option 1: spec 1150 stage 2 route 1, after a licence check; nothing else downloads.
- Option 2: spec 1150 stage 2 route 2.
- Fixed size: the format table gets a "9v9 across half a pitch" size; measured: taken from the
  markings once stage 2 finds them.

ANSWER: "try both" (owner, 2026-12-08). Both were tried on three U11 Hudl clips (spec 1150, "Both
routes tried"). The keypoint model already on the mini (PnLCalib) fails from a camera near the goal
line; our own fit from the painted lines was right on most frames of all three, so it is built in.
Nothing was downloaded; PnLCalib stays benchmark only (D-700). Size: provisionally the game area of a
105 x 68 pitch; the size picked in the 2D pitch overrides it.
