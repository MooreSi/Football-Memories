# 025: May the match moments model train on more of your Veo matches?

**Status:** answered 2026-11-30
**Raised by:** spec 900 (match moments aligned with Veo's events), 2026-11-30

## The question
Decision 022 let the model read and learn from three more RCW matches (TFA Lions, Kidderminster CG,
SBITC Eagles) besides Leamington. May it read more of your Veo matches to train on, and which?

## Why it matters
- On a match it has not seen, the live model (v5) agrees with Veo on 0.58 of moments by kind and
  0.55 with the team (each away match left out of training in turn; on Leamington 0.66 / 0.64).
- Everything else that could be changed with four matches has been measured on 30 Nov and moved
  it by less than the run-to-run noise (about 0.03): network size, epochs, seeds, twelve networks
  instead of six, a 10-per-second ball for every window (in training and in testing), and
  cut-offs from rates instead of probabilities (spec 900).
- More matches do move it. Each match scored unseen, trained on one, two or three of the others:
  0.52, 0.59 and 0.61 by kind (0.49, 0.56, 0.58 with the team). The steps get smaller, so expect
  a few points from several more matches, not a jump. Veo's own logging limits it too (it logs
  about half the throw-ins it shows; shot or out of play is its judgement).
- Veo reads, read only: each match's whole-pitch render (about 3.7 GB for an hour), its
  calibration and camera path, and the follow-cam where the library lacks it. Nothing on Veo
  changes. Analysis: about 5 hours a match (six windows); with the MacBook taking half, about
  2.5 hours, outside the live queue.
- The matches already analysed on the mini are 3 to 4 minute clips, not whole matches, so any
  more training needs these reads.

## Provisional default in use
The four matches decision 022 covered. No further Veo reads for training until you answer. v5
stays live.

## What changes if the answer differs
"Yes, <these matches>": their renders are saved to the scratch training folder (never the
library), each analysed as whole-pitch windows, each scored unseen (trained on the others), and the
model retrained on all of them. It is deployed only if it scores better unseen, as v4 and v5 were.

ANSWER: 2026-11-30 (evening, in the session): "Yes you can read other Veo matches and longer
matches as well, do what is needed to improve the training model". Taken as: every cached Veo match
with team events may be read (read only: whole-pitch render, follow-cam, calibration, camera path,
into the scratch training folder, never the library) and trained on. Nothing on Veo changes.
