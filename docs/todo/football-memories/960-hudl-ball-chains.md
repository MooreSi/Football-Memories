# 960: The match ball on Hudl footage: chains that survive a low sun, travel in the picture's scale, spares by the goal

**Status:** Shipped (worker and app; see Verification)
**Sensitive:** no (worker ball chains and the Video Lab's choice of ball. No Hudl request, no
credential, session or library change. Hudl's tags were read from the helper's cache already on
this Mac, in scratch, and deleted.)

## Owner request (3 December 2026)
Decision 028, option 2: "Yes, lift the pause": work on ball finding for Hudl footage in the
worker, scored against Hudl's tags on the reference run (U11 v Sheffield Wednesday (H) pitch 1,
run 5e5ebc6e, 4 minutes from 3:00), towards the app's analytics being "nearly the same" as Hudl's.

## What was wrong, measured
One search of each clip was saved in scratch (the detector's balls and both kinds of camera step
for every searched frame), so every linking and choosing variant below reads the same sightings.

1. **False cuts.** Ball chains took the camera's step from matched detail (`CameraMotion`). In
   the low sun of the reference run it lost the step on 15 of 1,966 searched frames (12 of them
   in 134 to 142 s): players and their long shadows outvote the grass. Each loss ends every chain
   and starts a new "shot", and the Lab never joins a ball across shots. The same happened on NL
   v Boldmere (Veo, 15 of 1,797) and Wolves (Hudl indoor, 7 of 1,349).
2. **Travel in the wrong scale.** A chain's steady places are in the scale of its shot's first
   frame. With the false cuts gone a clip is one shot, and the camera zooms: by the end of NL v
   Boldmere the picture is 2.7 times larger than at the start, on the reference run it ranges
   from 0.39 to 1.57. The Lab read a ball's travel in those places, so the same roll read 23 px
   where the picture showed 45, under its 40 px bar for a ball that moved. Three correct stretches
   (NL 235.7 to 238.8 s) were lost. The false cuts had been hiding this by resetting the scale.
3. **Spares by the goal.** On the reference run two or three spare balls lie beside a goal with
   the keeper near them. They never move, but a ball resting beside a player reads like a ball
   waiting for a goal kick, so the path sat on them whenever they were in view for under 8 s
   (86 to 95 s live; 74 to 78 s and 83 to 90 s as well once chains were no longer cut).
4. **A chain that hops onto a spare.** While the ball is hidden a chain can carry on at a spare
   lying nearby (NL 3:37). The rest then counted because players had been by the chain's ball
   earlier.

## What changed
- **Worker `ball_chains.py`** (worker main; branch `codex/hudl-ball`):
  - `find` takes the camera step from the camera stage's own optical flow (`flow_between`, then
    `step_between`), reduced to the nearest turn, zoom and shift (`turn_zoom_shift`). No step
    means a cut. Lost steps: 0 on all three clips.
  - Each chain lists `zoom`, one number a point: how many times larger the picture was at that
    sighting than when the shot began. Points still have eight values.
- **Lab `ballChains.ts`**:
  - Distances between steady places are multiplied by the zoom (travel inside a chain, and "the
    same ball again" between chains). Files without `zoom` read as before.
  - A rest counts only where a player is by the ball during it or at the sighting either side.
  - A ball that never moves while another ball is being played by players is a spare for as long
    as it lies there.

## What must NOT change
- Finished runs keep their `ball_chains.json` (no `zoom`): nothing is rewritten. They get the two
  Lab rules at once; the zoom needs a new analysis run.
- The document stays `version: 1` with eight values a point.
- No existing test edited, in either repo.

## Non-goals
- The detector. In the low sun the ball model returns nothing for a ball at a player's feet
  (137.5 to 142 s and 150.5 to 156 s of the reference run have no ball by any method). A 2x zoom,
  CLAHE and gamma were tried and found nothing more. That needs labelled examples of such
  footage and a retrain; the Training tab offers only crops the machine proposed.
- Hudl's conventions (a goal-kick wait is out of play; contested possession after restarts).
- Team colours in back-light (own-heavy on the reference run).

## Result
Live means the code and chains before this change. "Shown" counts half seconds with a ball on the
path, against Hudl's own out-of-play spans (92 s of the 240).

| Reference run (Hudl, no pitch marks) | Live | New Lab, its existing chains | New Lab, new chains |
|---|---|---|---|
| Sightings on the path | 882 | 768 | 780 |
| In play, ball shown (of 271) | 212 | 210 | 211 |
| Out of play, ball shown (of 209) | 111 | 85 | 84 |
| Tags against Hudl, precision / recall / F1 (4 s, 50 Hudl tags) | 0.31 / 0.38 / 0.34 | 0.29 / 0.34 / 0.31 | 0.28 / 0.32 / 0.30 |
| Possession agreement | 0.70 | 0.70 | 0.70 |
| Out-of-play overlap | 0.50 | 0.47 | 0.33 |

- By eye on the reference run: the sightings removed are the spares by the goal (74 to 78 s, 83 to
  90 s) and a shirt (193.7 s); the match ball is back at 75.4, 82.9 to 83.9 s and new at 134.6 to
  136.9 s (13 sightings where chains used to be cut). One correct sighting lost (195.4 s).
- **The tag score went down, not up.** Two of the app's out-of-play spans that matched Hudl's came
  from the path sitting on something off the pitch: the spare by the goal (83.9 to 90.1 s) and an
  object by the far goal (195.6 to 216.3 s). With the right ball, the first is a ball nobody can
  see and the second is a keeper holding it for a goal kick, which Hudl calls out of play and the
  app calls possession. Two tags of 50; the path is more correct and the score does not show it.
- NL v Boldmere (Veo): 916 sightings live, 946 now: 898 the same, 46 new, 16 lost. Looked at: the
  new ones are the match ball (12 sampled: 11 on it, and 163.2 to 164.0 s is a ball on the goal
  line, play unclear). Lost: 9 correct single sightings at players' feet and one high ball, 7 wrong (a cone
  on the line at 92.4 to 93.0 s and 116.1 s, another at 52.3 to 52.6 s). With its existing
  chains and only the Lab rules: 903, 898 the same.
- Wolves (Hudl indoor), labelled frames that fall on a searched frame: 14 right, 1 wrong live;
  15 right, 1 wrong now. The Lab rules change nothing there.
- RCW v CG and Stoke labelled frames could not be scored: their runs were deleted with the
  archive on 28 November, and chains need the clip.

## Open questions (and the provisional default in use)
- The detector gap in low sun needs the owner's labels on balls the machine did not propose.
  Default: nothing built; recorded here and in decision 028.
- Out of play on Hudl footage: Hudl counts the wait for a goal kick or throw. Default: unchanged.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| worker `test_ball_chains.py`: pale grass, another scene | the step is found where figures hold the detail; a new scene is a cut | failed on the old step |
| worker: three on `turn_zoom_shift` | similarity kept; perspective reduced; a fold is no step | wrong turn direction and no flow caught |
| worker: four on zoom | zoom beside each sighting; restarts at a cut; none for a pan and turn; listed in the document with eight values a point | failed with `KeyError: 'zoom'` |
| `ballChains.test.ts`: zoom (5) | file accepted or refused; moved when zoomed in; not moved when zoomed out; the same ball again by picture distance | 4 failed before; the link test fails (37 of 40) when the link ignores zoom |
| `ballChains.test.ts`: hop onto a spare (2) | not followed past 0.8 s after the hop; followed where a player is by it | first failed (60 sightings) |
| `ballChains.test.ts`: lying still while another is played (4) | spare for as long as it lies; kept when alone; kept during a sideline kickabout; a ball that waits then is played is no spare | first failed (101 sightings) |

## Real-account check
None needed. Hudl's tags came from the helper's cache on this Mac; no request was made to Hudl.

## Verification (filled in when shipped)
- [x] suites green: worker 644 passed, ruff, format, project checks; frontend 1,498 passed (242
  files), typecheck and build OK; backend untouched (948 passed on SQLite, ruff and mypy clean;
  the Postgres run and alembic check were not run)
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file or finished run deleted or overwritten
- [x] real-account check: not needed
- [x] worker bde5de7 live on both Macs (code digests equal, local and remote ready)
- [x] scratch searches, frames, sheets and the cached tag copy deleted; none committed
