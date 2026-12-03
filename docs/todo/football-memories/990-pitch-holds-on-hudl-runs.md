# 990: The pitch holds as the camera moves, and the line editor at full size

**Status:** Shipped 3 December 2026 (app only); LIVE on the admin library as main 7baeede
**Sensitive:** no (Video Lab frontend only. No Hudl request, no credential, session or library
change; no worker, gateway or backend change.)

## Owner request (3 December 2026)
"i've just run an analysis on the u11 v stoke, firstly the homography just keeps on jumping
around as the camera moves and does not automatically align with the set pitch or update.
secondly when editing the pitch on the video you can't do it as it makes the video screen smaller
and the overlayed homography is not aligned to the actual pitch/match. investigate and resolve
this once and for all as this is taking too long to fix"

Run: 261108 U11 v Stoke (A), 5097091d (Hudl footage, follow-cam route, 4 minutes from 5:00).

## What was wrong
1. **The outline jumped.** The outline the owner accepted on the atlas was drawn through each
   sample's registered pose (`frame_to_world`). On this run those poses rock from one sample to
   the next against the camera's measured motion (`camera_motion.json`): 31% of the steps
   between registered samples are more than 8 px of 1920 off the measured step. Drawn through
   them, the halfway line moved 63 px of 1920 more than the camera between 0.2 s samples at the
   90th percentile (max 364 px; 148 of 708 steps over 10 px). U11 v Sheffield Wednesday
   5e5ebc6e is the same (55% of steps slip; p90 32 px, max 144 px). Veo runs and Wolves Hudl
   1e923280: 0%.
   Spec 950 already carried *line marks* by the measured motion, but the accepted atlas outline,
   its halfway line and the automatic proposal still went through the registered poses.
2. **No pitch at all for the pitch reader.** Through the registered poses `pitchSource` found no
   placement on Stoke, so the 2D pitch and its analytics were empty (0 pitch analytics tags).
3. **The editor shrank the video.** Opening "Edit pitch on video" scaled the picture down (the
   transform used for corner marking) and laid the lines over a padded margin, with the
   browser's controls and the call pills on top. Dots off the picture were still drawn.
4. **The editor opened on a rectangle in front of the camera**, not on the pitch the page drew:
   `levelPitch` failed on the registered poses and fell back to a generic view rectangle.
5. **The atlas cannot be trusted on this run.** The Stoke atlas image is mis-stitched. SIFT
   matching between frames more than about 1 s apart finds no inliers, and ECC on line maps or
   grey frames diverges, so the app cannot re-register the camera itself. The owner's accepted
   atlas outline therefore cannot sit on the paint everywhere through any pose; the owner's
   halfway line also has one end left at its default (0.5, 0.9).

## What changes
- `registrationSteady(data, camera)` (`panorama.ts`): the share of steps between consecutive
  registered samples, in one shot, that are more than 8 px of 1920 off the measured step at five
  probe points. Over 5% is unsteady. Fewer than 20 judged steps, or motion not on the
  registration's sample times, counts as steady (trust the registration, as before).
- `labCamera`: on an unsteady run the accepted outline, its halfway line and the automatic
  proposal are drawn through the motion-carried poses (`motionPoses`: one registered anchor a
  shot, nearest the shot's middle) instead of the registered ones, and the camera says
  `unsteady`. Steady runs are unchanged. Corner marks are unchanged (they keep the registered
  poses unless the run has a line mark, as in spec 950).
- Line editor (`LabVideo`, `PitchLineLayer`, `PitchLinesPanel`): the picture stays full size; no
  browser controls and no call pills while editing; the layer is the picture edge to edge (a dot
  lands exactly under the pointer); only dots inside the picture are drawn (`IN_PICTURE`), a
  line off the picture is offered "Bring into view"; labels are kept inside the picture and not
  stretched. The panel has its own buttons to step the video (2 s and 0.2 s each way) with the
  time shown, since the browser's controls are put away.
- An unsteady run with no line mark shows a note under the video: the camera could not be fitted
  to the whole-pitch picture, so set the pitch on the video (pause where the lines are clear,
  drag them onto the paint, save; save again where it drifts), with the button to open the
  editor.

## What must NOT change
- Steady runs: drawn outlines and analytics tags byte-identical (checked: Wolves 1e923280 Hudl,
  21543618 Veo follow-cam; Veo whole-pitch runs have no atlas and do not reach this code).
- Line marks and corner marks: as spec 950 and spec 800 left them.
- No existing test edited.

## Non-goals
- Re-registering the camera to the atlas, or a new atlas, on the worker. Measured above: frame
  matching beyond about 1 s fails on this footage. A worker-side camera path locked to the
  painted lines is the follow-up.
- Removing the carried motion's slow drift. On Stoke the measured chain drifts about 75 px of
  1920 over 14 s and about 225 px over 100 s. The owner corrects it by saving lines at more
  moments; marks blend by time.

## Open questions (and the provisional default in use)
- The 5% and 8 px thresholds. Real runs sit at 0% (steady) or 31% and 55% (unsteady), so the
  cut is not near any run measured.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| `steadyPitch.test.ts` (11) | steady and rocking registrations told apart; the accepted outline, halfway line and proposal carried on a rocking run, exact at samples; the editor opens on the pitch (6 by 4 camera heights), not the view rectangle; `unsteady` set | handful of steps, other sample times, cut, sparse: trusted; through the registered poses the outline is over 0.02 off |
| `PitchLineEditing.test.tsx` (5) | full size, no controls, no pills while editing; back when closed; every dot inside the picture; a drop lands under the pointer | left goal line off the picture at 8 s has no dots |
| `PitchLinesEditorWorkspace.test.tsx` (3) | step buttons move the video and clamp to the clip; the note and its button on a rocking run | no note on a steady run |

## Real-account check
None needed.

## What was found on the real runs (3 December 2026, read-only harness)
- Stoke 5097091d in the browser: the note shows; "Edit pitch on video" opens at full size with no
  controls or pills, on the drawn outline; dragging the halfway dots put the line on the paint
  through the centre circle; the step buttons moved 0:19.0 to 0:23.0 to 0:29.0 with the lines
  following the camera. Nothing was saved (the harness keeps a review in memory only). No
  screenshot kept.
- Drawn halfway line against the measured camera step (px of 1920, between samples):
  Stoke p90 63.4 / max 364.1 before, 0 / 0 after; Sheffield p90 32.1 / max 143.5 before, 0 / 0
  after. Stoke now draws an outline on all 1,180 samples (1,125 before).
- Pitch analytics: Stoke 0 tags before, 80 after; against Hudl's tags (4 s): F1 0.29 (precision
  0.25, recall 0.37), possession agreement 0.71 over 0.98 of the clip. Sheffield 86 tags before,
  69 after (pass 23 -> 17, possession 18 -> 12, entries 20 -> 12); not scored against Hudl, its
  Hudl tags are not cached on this Mac. Its review has no line marks now, so its pitch is the
  accepted outline, now carried.

## Not done, not checked
- Saving a line mark on the real run and reopening it (covered by spec 950's tests; the harness
  refuses writes to disk).
- Sheffield's tags against Hudl's.
- Phone widths of the editor.

## Verification
- [x] suite green: frontend 1,595 passed (253 files), typecheck, build; backend untouched, 948
  passed on SQLite and 948 on Postgres 17, alembic no drift, ruff, format and mypy clean
- [x] tests first, seen failing: 19 new across three files; no existing test edited
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] real-account check: not needed
