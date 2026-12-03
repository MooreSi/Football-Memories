# 1010: The camera path holds the painted lines

**Status:** LIVE (3 December 2026): worker main 5258be2 on both Macs, app main 7a05e17 on the admin library
**Sensitive:** no (worker camera stage and the Video Lab's camera; no Hudl request, no credential,
session or library change; no gateway or backend change.)

## Why (3 December 2026)
Follow-up to [spec 990](990-pitch-holds-on-hudl-runs.md). The Lab now carries the pitch with the
camera's measured motion on Hudl runs, but that motion (`camera_motion.json`, optical flow between
consecutive samples 0.2 s apart) is a chain: every step's small error stays in everything after it.
On 261108 U11 v Stoke 5097091d the owner has to save the pitch lines again every few seconds to keep
them on the paint. The aim is a camera path that keeps a line placed once on its paint for the whole
clip.

## How it is measured (scratch, 3 December 2026)
Frames decoded at the camera's own sample times; painted-line pixels from the worker's own filter
(`pitch_outline.line_mask`, people masked). For a sample i and a later sample j, i's line pixels are
carried to j through the path under test and compared with j's paint. The reference is an alignment
of i's lines onto j's (chamfer, started from each path, the best converged kept; at least 400 line
pixels in view and half of them within 1.5 px; and it must come back: j's lines aligned onto i from
its inverse land within 1.5 px, which drops false locks that an eye check confirmed). The error is
the distance **across** the line between where the path puts a line pixel and where the reference
puts it (sliding along a line does not take it off its paint), in px of 1920. Its floor is about
0.8 px (the reference's own noise).

Partners are picked by real sample time: the samples have holes (Stoke jumps from 59.8 s to 64.0 s,
Sheffield Wednesday from 179.8 s to 184.0 s), so "250 samples on" is not "50 s on". Start samples
are every 25th from the third (none is a keyframe). Because the new path uses every sample's own
lines, a second run of it with the start samples' and partners' lines removed ("held out") shows
it is not just agreeing with the lines it was given.

Tried in scratch and dropped: a grid of probe points over the whole picture as the measure (it
counted parts of the picture with no lines, where nothing pins the camera); partners by sample
count (wrong across the holes).

## Measured: before and after
Long gaps. Per gap: pairs measured, then for each path the median over pairs of each pair's median
error / 90th percentile of those / median of each pair's 90th percentile (its worst tenth of lines).
"Before" is the measured motion the Lab uses today; "after" the locked path as built; "held out"
the locked path without the measured samples' own lines.

| Stoke 5097091d | pairs | before | after | held out |
|---|---|---|---|---|
| 1 s | 40 | 0.9 / 1.1 / 1.2 | 0.6 / 1.4 / 1.0 | 0.7 / 1.3 / 1.1 |
| 14 s | 17 | 0.9 / 1.3 / 1.3 | 0.7 / 1.2 / 1.3 | 0.6 / 1.2 / 0.9 |
| 30 s | 15 | 3.1 / 10.7 / 14.7 | 0.7 / 1.3 / 1.3 | 0.7 / 1.2 / 1.2 |
| 60 s | 9 | 8.4 / 10.8 / 38.2 | 0.9 / 1.5 / 1.9 | 1.0 / 1.5 / 1.9 |
| 100 s | 5 | 14.2 / 91.7 / 63.1 | 2.1 / 3.8 / 2.6 | 1.4 / 3.7 / 2.3 |

| Sheffield Wednesday 5e5ebc6e | pairs | before | after | held out |
|---|---|---|---|---|
| 1 s | 44 | 0.9 / 1.1 / 1.2 | 0.7 / 1.2 / 1.1 | 0.7 / 1.1 / 1.1 |
| 14 s | 26 | 0.8 / 1.7 / 1.5 | 0.6 / 1.6 / 1.2 | 0.5 / 1.5 / 1.1 |
| 30 s | 20 | 1.3 / 3.1 / 3.1 | 0.8 / 1.4 / 1.3 | 0.8 / 1.1 / 1.2 |
| 60 s | 7 | 2.4 / 4.0 / 5.0 | 0.7 / 1.6 / 1.3 | 0.6 / 1.4 / 1.2 |
| 100 s | 5 | 3.4 / 4.1 / 5.7 | 1.3 / 2.1 / 2.4 | 0.9 / 2.6 / 1.6 |

Checked for harm on runs whose measured motion was already good: Wolves 1e923280 (Hudl) 100 s
4.5 / 6.5 / 11.5 before, 0.8 / 1.8 / 1.7 after; Veo 21543618 follow-cam 2.2 / 3.1 / 3.4 before,
0.6 / 1.3 / 1.2 after; no gap on either worse than before beyond the measure's noise.

Seen by eye at full size (lines carried by each path drawn on the later frame): before building,
Stoke 155.4 s carried to 215.4 s by the measured motion put the halfway line about 70 px of 1920
left of its paint, 50.4 s to 150.4 s about 40 to 60 px off the D and the box. With the path as
built, Stoke 155.2 s carried to 215.2 s: the measured motion puts the right of the centre circle
about 60 px of 1920 inside the circle; the locked path keeps it and the halfway line on the paint.

Short gaps, where a path can wobble: every other sample against the sample 0.2 s and 1 s later.
Median over pairs / 99th percentile / worst pair (each pair's median error):

| | before 0.2 s | after 0.2 s | before 1 s | after 1 s |
|---|---|---|---|---|
| Stoke | 1.0 / 1.3 / 4.6 | 0.7 / 1.9 / 2.6 | 1.0 / 1.3 / 2.9 | 0.6 / 2.0 / 2.5 |
| Sheffield Wednesday | 0.8 / 1.2 / 1.4 | 0.7 / 1.5 / 2.0 | 0.8 / 1.2 / 1.2 | 0.6 / 1.9 / 2.1 |
| Wolves | 0.9 / 1.2 / 1.2 | 0.7 / 1.6 / 1.8 | 0.9 / 1.3 / 2.4 | 0.6 / 1.9 / 2.5 |
| Veo | 0.8 / 1.1 / 1.2 | 0.7 / 1.5 / 2.1 | 0.7 / 1.2 / 1.4 | 0.7 / 1.8 / 2.3 |

So the locked path is closer to the paint at the median and removes the measured motion's single
bad steps (Stoke 4.6 px over one step), but in its worst 1% of neighbouring samples it moves a line
up to about 2.5 px of 1920 where the measured motion moved it about 1.3: less than a painted line's
width, not yet seen by eye in the Lab.

The first version (keyframes only, the samples between them following the measured motion with
the keyframes' correction spread evenly over the second) was as good on long gaps but reached 7.2
px at 1 s on Stoke: at 178.0 s one measured step is wrong, and spreading the correction put the
centre circle and halfway line beside the paint from 178.4 s to 179.4 s while the measured motion
had them on it (seen by eye). Hence step 2 below.

Tried and dropped: trusting each measured step twice as much in step 2 (0.5 px instead of 1 px).
On Stoke and Sheffield Wednesday it trimmed the worst short-gap wobble (2.6 to 2.2 px, 1.9 to 1.6)
but let a single bad step partly through (the synthetic test's jolt stayed 3.9 px off, limit 2.5).

Where no paint is in view, nothing above can say whether a path is right, so the turf itself was
checked: frame i's texture (band-passed grey) warped into j through each path and correlated with
j's, only more than 12 px from any painted line. Over whole clips the locked path matches the
measured motion (Stoke 0.416 against 0.417 at 1 s, Sheffield Wednesday 0.542 against 0.544), but
in a few places line links seen in one corner tilt the empty corners: Stoke 19 to 22 s is the
worst, about 20 px of 1920 at a corner over 1 s, texture correlation 0.18 against 0.20 there.
Lines in view stay on the paint there.

The real camera stage (`track_camera`, GPU line filter as on the mini) on a scratch copy of
Stoke: `steps`, `times`, `cuts`, `methods` and `pitch_boundaries` byte-identical to the run's
file; 3,825 line links; the path holds the paint as the scratch one did (60 s 0.8 / 1.7 / 1.8;
0.2 s 0.8 / 1.8 / 2.4). The whole camera stage took 119.6 s (36.8 s of it the lock) against
55.6 s when the run was analysed; the rerun shared the mini with other work, so this is an upper
figure. Clips are at most 600 s (`engine`), so at most 600 keyframes in one solve.

## What changes
- **Worker** (`/Users/simon/Football Video Analytics`, new module `camera_lock.py`):
  `track_camera` finds every sample's painted-line pixels (`line_mask` at 960 px wide, people
  masked) during the pass it already makes over the video. `lock_steps` then works shot by shot
  (between cuts), from the shot's first sample:
  1. One sample a second is a keyframe. Each keyframe's lines are aligned onto other keyframes
     that see the same paint, from 1 s to the whole clip apart (chamfer alignment from the path's
     own guess, at most one partner in each gap band; short gaps first, so later guesses come from
     an already corrected path). One pose per keyframe is fitted to the measured motion between
     keyframes and those line links together (least squares; a link measures only across a line,
     never along it; a robust loss lets a wrong link lose).
  2. Each sample between two keyframes is aligned onto both, and the samples of that second are
     fitted to those links and to the measured steps between them, the keyframes held. Each
     measured step is robust here too: optical flow goes wrong in single steps (a fast pan, a
     blurred frame), and one wrong step must lose to the paint rather than be spread over the
     second.
  Without any paint link the measured steps come back unchanged.
- `camera_motion.json` gains `locked_steps` (same shape and meaning as `steps`: step i maps times[i]
  to times[i+1], identity at a cut) and `locking` (method, keyframes, line links; the
  seconds it took go to the run summary only, so the file stays the same bytes on every run). `steps`
  is unchanged, so the atlas, panorama and everything else reading it are unchanged.
- **App** (`pitch.ts` `buildCamera`): uses `locked_steps` when the file has a full set (one per
  step, nine finite numbers each); otherwise `steps` as before. Line marks, corner marks, the
  carried atlas outline (spec 990) and `registrationSteady` all read the camera through it.
  `registrationSteady`'s verdict with the locked steps is the same as with the measured ones on all
  four runs (Stoke and Sheffield Wednesday unsteady, Wolves and Veo steady).
- Runs analysed before this change keep their files. "Rebuild complete pitch" (a camera-tracking
  child run, a new run) gives an existing run the locked path.

## What must NOT change
- `steps`, `cuts`, `times`, `methods` and `pitch_boundaries` in `camera_motion.json`; the atlas and
  panorama files.
- A run whose `camera_motion.json` has no `locked_steps`: the Lab draws exactly as before.
- Veo whole-pitch runs (no camera tracking). No existing test edited, in either repo.

## Non-goals
- A new atlas, or re-registering the atlas. The Stoke atlas outline still cannot sit on the paint
  (spec 990); the owner sets the lines on the video once.
- Fitting a pitch model to each frame without an owner's mark.
- Any change to finished runs' files.

## Open questions (and the provisional default in use)
- Keyframe spacing 1 s; a link needs 250 of a sample's line pixels in the other picture and half of
  them within 1.5 px (960 wide); a line link is trusted to 0.5 px, a measured step to 1 px. Chosen
  on Stoke and Sheffield Wednesday; checked on Wolves and Veo for harm.
- Whether the short-gap wobble (above) shows in the Lab. If it does, the next thing to try is
  smoothing the per-second fit, not trusting the measured steps more.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| worker `test_camera_lock.py` | on a synthetic pitch seen by a panning, zooming camera whose measured steps carry a slow bias, a line seen at the start lands on its paint 20 s later through `locked_steps` | the measured steps put it more than 6 px off |
| | no painted lines: `locked_steps` equal the measured steps | |
| | a cut: identity at the cut, no link across it, the second shot locked on its own | |
| | one measured step jolted 6 px (of 960) between keyframes: with every sample's lines the jolt is put right where it happens (under 2.5 px) | with keyframe lines only it stays more than 4 px off |
| worker `test_camera_tracking.py` (two new tests) | `track_camera` hands every sample's painted lines to the lock and writes `locked_steps` (one per step, identity at cuts) and `locking`; `steps` as before | |
| app `lockedCamera.test.ts` | `buildCamera` takes `locked_steps`; a mark carried by them; a cut still starts again | no `locked_steps`, a count that does not match or a malformed step: `steps` |

All seen failing first (the lock module missing; then the bad-step test against the keyframe-only
version, 2.8 px; the wiring test expecting every sample's lines against keyframes only; the app
test against `steps`). Mutations caught: the per-second fit removed (11 px), its measured steps not
robust (6.3 px). Two existing worker tests (`test_parallel_stages.py`) caught a time written into
`camera_motion.json`, which made it differ between runs; the time moved to the summary.

## Real-account check
None needed. No Hudl request.

## Seen in the Lab (3 December 2026)
Through the read-only harness: Stoke served with the scratch rerun's `camera_motion.json` and the
owner's current review (revision 20, seven line marks), nothing saved. The Lab loads
`locked_steps` and draws with them. The pitch it draws, scored against each sample's paint at 41
times (median distance of the drawn lines' pixels to the nearest painted line, px of 1920):

| | measured motion | locked path |
|---|---|---|
| within 10 s of a saved mark (17 times) | 24.0 | 20.0 |
| further from a mark (24 times) | 29.2 | 28.8 |

The camera is no longer what keeps Stoke's lines off the paint: even 0.1 s from the 235.9 s mark
the box drawn matches no paint, and at 201.2 s the halfway line is about 40 px off with the box
on open grass, with either camera. That is the line-mark pitch fit (spec 1020) or the saved dots.
Not looked into here.

## From a line mark to the spots spec 1020 found off (Stoke, 3 December 2026)
The spec 1020 session saw lines off the paint on the far touchline from 95 to 180 s and on the
halfway line at 148 s, even with exact marks. This measures carrying lines from the nearest mark
to those spots, with the measured motion and with the stage's locked path (from the real-stage
rerun), using the same round-trip-checked reference as above. Where the mark and the spot share
too little paint, the reference goes through one in-between second that shares lines with both
(two hops, each round-trip-checked). Across-line error, px of 1920, median / p90, over the lines
both views see (scratch `spots.py`, `spots2.py`):

| from mark | to | measured motion | locked path |
|---|---|---|---|
| 87.4 s | 95, 100, 105, 110, 115 s | 1.6 to 3.2 / 6.3 to 13.7 | 0.3 to 1.3 / 1.4 to 2.0 |
| 87.4 s | 116.2 s (mark) | 1.9 / 9.0 | 0.7 / 1.6 |
| 116.2 s | 115 to 140 s | 0.0 to 0.2 / 0.1 to 0.5 | 0.2 to 0.6 / 0.6 to 1.0 |
| 116.2 s | 145, 148 s | 0.5, 1.1 / 2.4, 3.8 | 0.7, 0.8 / 1.3, 2.1 |
| 116.2 s | 165, 170, 175 s | 8.7 to 8.9 / 32.8 to 45.1 | 0.3 to 0.4 / 1.1 to 1.6 |
| 116.2 s | 180 s | 1.7 / 8.9 | 1.2 / 3.0 |
| 116.2 s | 190, 210 s | 18.8, 16.0 / 42.4, 40.1 | 0.9, 3.6 / 2.3, 4.8 |
| 235.9 s | 180 s (139 points only) | 19.3 / 45.4 | 3.9 / 13.9 |
| 22.7 s | 26.2 s (mark) | 0.7 / 1.3 | 0.5 / 1.1 |
| 21.9 s | 26.2 s (mark) | 0.7 / 1.7 | 1.3 / 3.4 |

- From 165 s on, the measured motion is 9 to 19 px off at the median (p90 33 to 45) from the
  116.2 s and 235.9 s marks, 180 s from 116.2 s aside (1.7 / 8.9). The locked path stays at 0.3
  to 3.9. So on the far-touchline stretch from 165 s the camera is the cause, and a rebuild with
  the locked path should fix it.
- At 148 s and between 116.2 and 145 s, the measured motion is already within about 1 to 4 px on
  the lines both views see. A halfway line about 50 px off there is not the camera.
- No reference exists, direct or two-hop, from any mark to 150 to 160 s, 200 s, or from 235.9 s to
  anything before 180 s: those views share too little paint.
- The measure sees only lines in both views. A scale error shows most far from the shared lines.
  So an error that spec 1020 saw away from them, such as the centre circle between 87.4 and
  116.2 s, can be larger than this table says.
- The live Stoke run has no `locked_steps` until its camera stage is rebuilt.

## Not done
- Existing runs keep their files: the owner gets the locked path on a run with "Rebuild complete
  pitch" (a new camera-tracking child run). No run was rebuilt here.
- The short-gap wobble and the corner tilt (above) are not seen by eye in the Lab.

