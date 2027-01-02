# Spec 2650: analysing at 5 or 10 frames a second (trial, nothing shipped)

Owner, 1 January 2027: "run a 5 and 10 fps and benchmark". The worker samples every part at 3 frames a second
(`worker.py` passes `sample_fps=3` to `engine.analyse`). This trial measures what 5 and 10 would cost and change.

## How it was run

- Three 10-minute whole-pitch Veo parts with by-eye ball frames from spec 1300: Leamington `8a8f1939`, Cropredy
  `7a8a056c`, Easington `3d9e3add`. Each at 3, 5 and 10 fps (3 again, so every rate ran on the same code and Mac).
- The live worker's own route, `worker.process_one` at worker 55b9af9, with the MacBook's synced models, the
  moments model v9 and the shot reader, execution `local` (every stage on the MacBook). Only the rate passed to
  `engine.analyse` differs. Three lanes at once (one per part, 3 -> 5 -> 10 in turn), nice 10, MacBook otherwise idle
  apart from the first two minutes.
- Ball scored on what the app draws: `frontend/scripts/lab-ball-path.mjs --fixed` over each run, then spec 1300's
  `shown.py` rules against the 77 frames in these parts that are not marked doubtful. The answers were read by an
  assistant, not the owner.
- Not covered: the whole-match steps (match players, shirt numbers, rings), Hudl film, and film checks of moments.
  Moments are compared with Veo's own tags in the run, which shows whether they change, not whether they are right.
- Scripts and results: `~/Football-Memories-Workspace/research/fps-bench` (`run.py`, `lanes.sh`, `fetch.sh`,
  `score.py`, `scores.json`) on both Macs; the full runs with videos on the MacBook only.

## Results

Time on the MacBook, three runs at once (minutes; the live worker splits a part across both Macs, about 19 minutes,
so the ratios carry over, not the minutes):

| part | 3 fps | 5 fps | 10 fps |
|---|---|---|---|
| Leamington | 127 | 161 (x1.26) | 241 (x1.89) |
| Cropredy | 98 | 114 (x1.17) | 209 (x2.13) |
| Easington | 122 | 150 (x1.23) | 247 (x2.02) |

By stage (three parts' range): detection and tracking 16-18 / 22-28 / 47-55; ball chains 42-60 at every rate (it does
not grow with the rate); whole pitch 25-35 / 32-56 / 81-94; review preparation 10-16 / 16-19 / 30-49. Peak memory
4.5-5.8 GB at every rate.

Storage, result files without the videos (the two videos are about 1.3 GB a part at any rate):
87-135 MB at 3 fps, 101-143 MB at 5 (+13% on average), 152-195 MB at 10 (+65%). About +1% and +5% of a part's folder.

Ball drawn, 77 by-eye frames:

| | right | wrong | missed | false | quiet |
|---|---|---|---|---|---|
| 3 fps | 45 (58%) | 18 | 6 | 3 | 5 |
| 5 fps | 43 (56%) | 21 | 5 | 3 | 5 |
| 10 fps | 43 (56%) | 22 | 4 | 3 | 5 |

Ball sightings double and treble, but the share of samples with a ball stays the same (62-76% per part) and the drawn
ball does not improve: the app already draws a line between sightings up to 1.5 s apart, and what goes wrong is the
wrong ball or the carry guess, not the gap between frames. Two frames either way is within noise on 77.

People (the part's own lab people, before the whole-match step):

| part | tracklets 3 / 5 / 10 | people followed 60 s or more | median person |
|---|---|---|---|
| Leamington | 3317 / 2227 / 1520 | 24 / 30 / 33 | 0.7 / 1.4 / 4.2 s |
| Cropredy | 1404 / 1024 / 784 | 49 / 57 / 63 | 2.7 / 6.0 / 8.5 s |
| Easington | 1769 / 1400 / 1339 | 32 / 32 / 26 | 2.0 / 3.8 / 4.5 s |

The tracker breaks people up much less at a higher rate. Whether that gives better numbers and rings after the
whole-match step is not measured.

Moments, against Veo's tags: goals identical (one Leamington goal 3 s off Veo's at 10 fps); shots, corners, kick-offs
and out of play much the same at 5; **fouls rise at 10 fps** (Leamington 4 -> 9, Cropredy 7 -> 16, Easington 4 -> 10)
with no more agreement with Veo, and Leamington shots 7 -> 10. The moments model and its rules were tuned on 3 fps
samples; at 10 they are out of calibration.

## Conclusion

- **10 fps: no.** Twice the time, no ball gain, and the moments model finds fouls that are not there. It would need
  the moments model retrained and every rule re-judged first.
- **5 fps: not on these numbers.** About a quarter more time and slightly more storage; the ball and moments are the
  same. The one gain is steadier tracks. Worth it only if a whole-match trial shows better player numbers or rings on
  film: all parts of one or two matches at 5 fps, the whole-match build, then random moments judged on film against
  the 3 fps build (`research/swap-2110` tools).
- Nothing in the app or worker changed.
