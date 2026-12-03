# 1000: Ball trials: a model that sees motion, and zoomed panorama tiles

**Status:** Building (trials in scratch; nothing wired in yet)
**Sensitive:** no (scratch work on footage already on the two Macs. No Hudl or Veo request, no
credential, session or library change. Models and frames stay outside Git.)

## Owner request (3 December 2026)
Asked whether a list of outside tools would help (SAHI, TrackNet, BoT-SORT, SigLIP, pitch
keypoints, kloppy), the answer ranked two ball trials first, scored against the held-out ball
labels. Owner: "Yes, start them".

## What is wrong today
The ball is the limit: the reference Hudl run shows it in 282 of 656 sampled frames, and Veo
finding is as weak (spec 870). The ball model (ball-v2) works one frame at a time. Ball v3,
retrained on 6,052 sightings the detector itself had found, was no better on unseen matches.

Correction to the first answer: Veo's panorama render is 2048x2048 (each lens 2048x1024), not
3840 wide, so the detector already sees each lens at 0.94x. "SAHI to recover lost pixels" does
not apply; zoomed tiles (the ball drawn larger, as `refinement.tiled_balls` does at 1.79x) still
might help.

## What changes (scratch first; wired in only through the gates)
1. **Motion ball model.** ball-v2's YOLO11m fine-tuned on motion stacks: frames t-2, t and t+2
   in grey, the two neighbours warped onto frame t with the camera's movement taken out, as the
   three colour channels. Something that moves differs between channels; the pitch, cones and a
   resting spare do not. Same input size and Core ML export as ball-v2, so the cost per searched
   frame is one more warp.
   - Labels by hindsight: each training clip is searched with the live detector at its floor,
     sightings are linked into chains (`ball_chains.link`), and a chain that clearly holds a ball
     (several sightings, one sure) makes every sighting on it a label, faint ones included, plus
     the frames between sightings where the detector found nothing. Those are the balls a
     single frame misses.
   - Control: the same data and steps with plain colour frames, so a gain can be credited to
     motion and not to more data.
   - Training matches exclude all three held-out matches (RCW v Kidderminster CG, Stoke, both
     Wolves Game 4 clips).
2. **Zoomed panorama tiles** for balls on whole-pitch Veo runs: each lens cut into overlapping
   tiles drawn 2x larger, ball model only. Scored against follow-cam chain sightings carried into
   the panorama through Veo's camera path (one physical camera, so a ball in the air carries too).

## Gates
- Motion model: on the held-out frames (RCW 60, Stoke 31, Wolves before 118 s 39), beside
  COCO >= 0.50 as live, more frames with the in-play ball found than ball-v2 on every match and
  no more false hits overall; and better than the colour control. Candidates no labeller has seen
  are labelled by eye without knowing which model proposed them (assistant labels, said so).
- Panorama tiles: at least a quarter more follow-cam-confirmed balls found in the panorama, by-eye
  check of what they add while the follow-cam has no ball, and the extra time stated.
- Either one wired into the worker only with tests first, then deployed through the usual route.

## What must NOT change
- The live detector, ball chains and the Lab's choice of ball until a gate is passed.
- Finished runs, label sets and the held-out labels (new candidates go to a separate file).
- No existing test edited, in any repo.

## Non-goals
- Choosing the match ball (the Lab's job, spec 940). Players, teams, the pitch.
- New Veo or Hudl reads: only footage already on the Macs.

## Open questions (and the provisional default in use)
- Whether hindsight labels teach more than v3's self-mined ones. Default: the colour control
  answers it.

## Test plan
Scratch trials are judged by the gates above. If a trial is wired in, its worker tests are listed
here first and seen failing.

Trial 1 wiring, worker main c743a9b (first on a branch; owner: "keep everything to main").
Inert until detector.json names `ball_motion`; not deployed. Tests written before the code:
- `tests/test_motion_stack.py`: neighbours about 1/15 s either side (30, 29.97, 60, 24.5, 10 and
  5 frames a second); channel order before, now, after with a kicked ball in three places and the
  camera's pan taken out; a resting ball and the grass in one place in every channel; a missing
  neighbour or another scene leaves that channel as the frame itself. First red only on the
  missing module, so each was then checked against four broken versions (channels swapped, no
  camera taken out, another scene accepted, no floor of one frame): every one failed.
- `tests/test_coreml_detector.py`: with a stack the candidates come from the motion model on it
  (src "motion", handed over as after, now, before) and COCO's sure balls from the frame;
  without a stack nothing changes; sampled detections never use it; hash-checked and named in
  provenance; a split run's ball identity is unchanged. Red: no such argument or attribute.
- `tests/test_ball_chains.py`: each searched frame's stack holds the frames two before and two
  after (the clip's ends use the frame itself), and rows, times and balls are otherwise the same;
  a clip shorter than the offset is still searched (red: 0 rows, a slice bug in the first
  version).
- The worker's stack builder gives byte-identical stacks to the training script's on real Veo
  frames (three checked).

## Real-account check
None needed: nothing here talks to Hudl or Veo.

## Results

Scripts and data stay outside Git: `~/Football-Ball-Model/tools/t990_*` (named before the spec
number moved to 1000), MacBook `~/fm-eval/t990/`.

### Trial 2, zoomed panorama tiles: NOT kept (3 December 2026)
Two whole-pitch runs, the follow-cam's sure chain sightings (chains of 4+ sightings, one at 0.5
or more; sightings at 0.4 or more) carried into the panorama through Veo's camera path; a
panorama ball within its own size (at least 6 px) of the carried place counts as found. The
mapping is exact where checked (a sighting carried to panorama pixel 1663, 298; the panorama
detector boxed 1659 to 1666, 293 to 302).

| Follow-cam balls found in the panorama | Blaby 7240fc50 (1,821) | Kidderminster RMC c0b4c894 (358) | Both |
|---|---|---|---|
| Live pass (model 0.4, COCO 0.5) | 72.6% | 64.5% | 71.3% |
| 2x tiles alone, 0.4 | 53.0% | 67.9% | 55.5% |
| Live + 2x tiles | 75.7% | 77.7% | 76.0% |
| Live pass down to 0.15 (no extra time) | 84.3% | 77.4% | 83.2% |

- Gate missed: 7% more balls, not a quarter more, for 0.73 s more a panorama frame (the live
  pass takes 0.27 s). The tiles helped on the low-sun match and hurt on Blaby.
- The detector is not short of pixels on the panorama: the live pass's own faint sightings
  already find more than the tiles add. If the whole-pitch ball ever needs more, linking faint
  panorama sightings into chains (as the follow-cam does) is the cheaper route; not built.
- Stopped after two of four runs (both others are Leamington); the result was clear.

### Trial 1, motion model
Baseline on the held-out frames, recomputed with this spec's scorer (it reproduces the
28 November record: 89 of 151 frames, 60 false): live ball-v2 at 0.40 plus COCO at 0.50 finds
the in-play ball in RCW 42 (26 false), Stoke 19 (24), Wolves before 118 s 21 (9); gate total
82 found, 59 false.
(training and scores to follow)

## Verification (filled in when shipped)
- [ ] suites green
- [ ] no credential, cookie or token written to the repo, a log or a fixture
- [ ] nothing on Hudl modified; no existing library file deleted or overwritten
- [ ] real-account check: not needed
