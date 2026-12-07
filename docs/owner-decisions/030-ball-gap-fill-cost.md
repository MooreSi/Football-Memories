# 030: Keep the guessed ball in gaps if it adds about a fifth to each run's analysis time?

**Status:** open
**Raised by:** spec 1130 build, 2026-12-07

## The question
The worker now guesses where the ball is while nobody can see it (spec 1130). The Lab shows the guess
as a dashed ring, but only when you turn on Advanced > "Guessed ball in gaps". Working out the guess
means reading the players' body positions in each gap. On the 3-minute Wolves test clip that takes
89 s, about 21% of the run (103 s, about 24%, since the second build the same day guesses
from every ball chain's end). The spec's default allowed at most 15%. Keep it on for every new run, or
switch it off until it costs less?

**Update, spec 1140 (7 December 2026):** the guess now also fills each gap from both ends (the
next sighting as well as the last). That is better everywhere it was tested, and costs more: on
the same Wolves clip the fill takes 279 s instead of 103 s (379 two-ended bridges; a first build
took 541 s). Provisional default: on, as before. Off for the bridges alone: go back to worker
26c17be; off altogether: as below.

## Why it matters
- Every new run takes longer, whether or not you look at the ring.
- The guess only fills times when the Lab shows no ball at all. Over gaps of 2 s and more, it adds a
  place in a quarter to over half of those moments, typically 2 to 6 m from the ball (spec 1130
  build record).
- It is display only. Possession, out of play and tags do not read it.

## Provisional default in use
On for every new run (worker 8685442). The Lab switch is off, so nothing shows until you turn it on.

## What changes if the answer differs
- Off: remove the `ball_fill` entry from `models/detector.json` (the backup is
  `detector.json.before-1130`) and restart the worker. Runs then cost what they did before. Runs
  that already have the file keep it.
- Make it cheaper first: three ways, none built yet.
  - Pose only the players near where the ball was last seen.
  - Pose the crops in batches.
  - Stop posing a gap once the guess is lost.

ANSWER:
