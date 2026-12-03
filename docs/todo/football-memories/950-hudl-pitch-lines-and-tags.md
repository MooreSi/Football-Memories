# 950: Hudl runs in the Video Lab: the pitch from lines you place, and Hudl's tags beside the app's

**Status:** Shipped (app only; see Verification)
**Sensitive:** no (Video Lab frontend only. Hudl's tags are read from the helper's cached match
detail the page already loads: no new Hudl request, nothing written to Hudl, no credential or
library change. No worker or gateway change.)

## Owner request (3 December 2026)
"When running an analysis of a hudl match it doesn't do the homography well at all, is it
expecting to do it the same way as veo and have a full pitch view? It needs to be able to use
whatever is available within the video streams it has access to. Also I should be able to move the
pitch boundaries and half way line on the actual video player but I cannot do this. Also in the
sidebar if analysing a hudl match it only shows the app analytics, it should show both the hudl
analytics and the app analytics and they should be nearly the same." Reference: U11 v Sheffield
Wednesday (H), pitch 1, run 5e5ebc6e (4 minutes from 3:00).

## What was wrong, measured on the reference run
1. **The pitch.** A Hudl run takes the follow-cam route: the worker builds an atlas, solves a pose
   (rotation and zoom) for each frame and finds one outline from painted lines. On this footage:
   - the outline is wrong (it follows another pitch's markings);
   - 381 of 1,180 frames have no solved pose (67.6-76.4 s, 111.6-128.4 s, 134.6-143.4 s,
     150.6-151.4 s);
   - the solved poses of two moments do not agree. A painted line marked at 128 s and carried
     through the poses to 160 s lands 40 to 90 px of 1920 off its paint; a pitch marked at 160 s is
     60 to 80 px of 853 off ten seconds later. Hudl's picture is a panned view of a stitched
     wide picture (the black edge of the stitch curves through the frame), which a rotating,
     zooming pinhole camera does not describe.
   - The worker's frame-to-frame motion (`camera_motion.json`, optical flow, every 0.2 s) is far
     better: lines marked at 160 s and carried by it stay on their paint at 20 s, 140 seconds away.
2. **Editing.** The only way to correct the pitch was the corner editor (spec 800), which needs
   four known pitch points in one picture. A sideline camera almost never shows four; it shows
   stretches of lines.
3. **The sidebar.** A Hudl run listed only the app's pitch analytics. Hudl's own tags for the same
   minutes were in the helper's cached match detail and were not shown.
4. **A bug found on the way.** With a mark made looking along the pitch, the marker model turned
   the rays of pitch corners more than a right angle from the marked points the wrong way round,
   so the outline folded and nearly everyone read as off the pitch (analytics fell from 80 tags
   to 7).

## What changed
- **Pitch lines on the video** (`pitchLines.ts`, `PitchLineLayer.tsx`, `PitchLinesPanel.tsx`,
  button "Edit pitch on video" on runs placed through atlas poses; whole-pitch Veo runs keep their
  own calibration tools). Five lines, each with two dots to drag onto the paint: near and far
  touchlines, both goal lines, the halfway line.
  - A line laid through two dots is exactly that line, whatever is placed afterwards. The pitch is
    the one perspective map that takes both touchlines and two of goal line, goal line, halfway
    line to their places; the halfway line is always midway between the goal lines.
  - A line not placed runs alongside the placed line of its pair, else it comes from a rectangle
    on the camera's level ground (only an estimate: on this run painted lines that are square on
    the grass are not square on it).
  - A drag that would fold the pitch slides the line instead (both dots move); if that folds it
    too, it is ignored.
  - Saving writes an ordinary spec 800 pitch mark (`fit_corner_indices: []`): up to 16 "Pitch fit
    N" points that pin the pitch, plus each placed line's dots as "<Line>, point N". No gateway or
    schema change.
  - Opening the editor at another moment starts from the nearest line mark's lines, exactly where
    the pitch is drawn there, so only what is off needs moving.
- **Line marks ride the frame-to-frame motion** (`motionPoses` in `panorama.ts`, `labCamera`).
  One registered pose per camera shot (the one nearest the shot's middle) is carried to every
  sample by the motion steps. The line editor always works in these poses; once a run has a line
  mark, every pitch mark of the run follows them. A run with only corner marks keeps the
  registered poses it was accepted through. Without motion on the atlas's sample times, the
  registered poses are used as before.
- **Marks never share a placed line.** A line placed at a moment is never moved by another
  moment's dots for the same line. A line a mark never placed is taken from the nearest mark that
  placed it, through the middle of its dots.
- **Marker rays** (`pitchMarkers.ts`): the ray to a pitch point is taken as the fit gives it (every
  fit weighs the marked ground's centre ray +1), not turned to within a right angle of the marks.
- **Hudl's tags beside the app's** (`hudlTags.ts`, `useHudlRun.ts`, `AnalyticsSummary`,
  `MomentRail`, `Inspector`, `TeamSetup`, `PitchMap`): on a run made from a Hudl match the moments
  list has a "Hudl tags" source, the summary table has Hudl and App columns for each team, and
  tags Hudl has that the app cannot estimate are listed under it. Hudl's tags are shown as Hudl
  recorded them: never edited, approved or mixed into the app's.

## What must NOT change
- Runs with no line mark: outline, corner marks, boundaries and analytics exactly as before.
- Whole-pitch Veo runs: no line editor; Veo's calibration tools unchanged.
- The review schema and the gateway. Nothing is sent to Hudl.
- No existing test edited (only import lines changed in committed test files).

## Non-goals
- The worker's registration on Hudl footage, and its event detection. Neither is changed here.
- Making the app's tags match Hudl's (see "What it did not fix").

## Result on the reference run (two line marks, at 128 s and 160 s)
- Drawn at 5, 20, 60, 100, 112, 128, 136, 145, 152, 160, 170, 200, 225 and 238 s: the goal lines
  pass through the goal mouths, the far and near touchlines and the halfway line lie on their
  paint, within a few pixels by eye. Before, with the same two marks through the registered
  poses, the halfway line was 65 px of 853 off at 136 s and about 80 px off at 170 s.
- No outline is drawn from 180 to 183.5 s: the worker's samples jump from 179.8 s to 184.0 s
  there and the Lab never interpolates a pose across more than 1.5 s. Not caused by this change.
- People shown: 10,852 detections with no marks, 8,752 with the marked pitch (those beyond the
  lines are no longer shown as players); with no team, 4,073 down to 1,831.

## What it did not fix: the app's tags against Hudl's
`scripts/score-analytics-tags.mjs`, 4 s tolerance. **Corrected 3 December:** the figures first
written here (F1 0.21 and 0.20, "the ball is seen in 282 of 656 sampled frames") came from the
script reading the ball without ball chains, which the page uses. With chains, as the page reads:

| | no marks | marked pitch |
|---|---|---|
| F1 | 0.34 (precision 0.31, recall 0.38) | 0.34 |
| possession agreement | 0.70 over 167 ticks (coverage 0.93) | 0.65 over 148 ticks (coverage 0.82) |

On the page (Hudl / app): possession 70 / 82 % ours, 30 / 18 % theirs; throw-ins 7 / 5; ball out of play 8 / 8; third and penalty-area entries 14 / 17 in all but
mostly at different times; passes 0 / 20 (the club does not tag passes). The counts are closer
where they depend on the lines; the moments still do not line up. The app has a ball on 212 of
the 271 half seconds Hudl has in play. What was done about the ball is
[spec 960](960-hudl-ball-chains.md) (owner decision 028).

## Open questions (and the provisional default in use)
- Decision 028: what to do about the gap between the app's tags and Hudl's on Hudl matches.
  Answered 3 December (work on ball finding): [spec 960](960-hudl-ball-chains.md).
- Veo follow-cam runs with line marks also ride the frame-to-frame motion. Measured only on this
  Hudl run. Default: as built; the editor shows the same lines while scrubbing that it will save.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| `pitchLines.test.ts` (49) | placed lines stay on their paint; unplaced lines run alongside; four lines fix the pitch and it holds as the camera moves; reopens as saved; folds refused, slide instead; marks at moments whose poses disagree keep their own lines; a borrowed line passes through the lent dots; line marks hold where registered poses slip; the editor opens on the drawn pitch | level ground not square; rectangle misses the paint; poses disagree by over 1%; corner mark off at 6 s; mark alone has the near line well out |
| `panorama.test.ts` (motionPoses, 4) | one registered pose per shot carried to every sample; never across a cut; wide pans keep their pose; not offered without shared times | registered poses misplace ground by over 0.02 |
| `pitchMarkers.test.ts` (touchline camera, 2) | corners and a far-half player land where they are | both failed before the ray fix |
| `PitchLinesWorkspace.test.tsx`, `PitchLineLayer.test.tsx` | editor opens, saves a mark, cancels, restarts, refuses unsolved moments | |
| `hudlTags.test.ts`, `HudlWorkspace.test.tsx`, `AnalyticsSummary.test.tsx`, `moments.test.ts` | Hudl tags in the window, by team; both columns; notes when tags cannot be read | |

Mutations run and seen to fail a test: no aiming of a borrowed line; opening ignores line marks;
the fold check removed; reopening from the nearest rectangle.

## Real-account check
None needed. Hudl's tags came from the helper's cache already on this Mac.

## Verification (filled in when shipped)
- [x] suite green: frontend 1,487 passed (242 files), typecheck and build OK; backend untouched
  (948 passed on SQLite and on Postgres, ruff, format, mypy clean, alembic no drift)
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] real-account check: not needed
- [x] checked in the Lab on the reference run through the read-only harness (scratch only; no
  footage, tag file or screenshot committed)
