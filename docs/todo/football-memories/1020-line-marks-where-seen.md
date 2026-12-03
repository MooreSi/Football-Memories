# 1020: Line marks count where they were seen, and the editor opens on the pitch as drawn

**Status:** Shipped 3 December 2026 (app only); LIVE on the admin library as main e1936d1
**Sensitive:** no (Video Lab frontend only. No Hudl request, no credential, session or library
change; no worker, gateway or backend change.)

## Owner request (3 December 2026)
"when i edit the pitch homography on the actual video clip it doesn't scale and dynamically
adjust/update as the camera pans as per the attached images - you need to research and fix this.
also in the last picture the ball is highlighted but our goalkeeper has lost his tag when he is
clearly visible in yellow kit - investigate and resolve"

Run: 261108 U11 v Stoke (A), 5097091d (Hudl footage, 4 minutes from 5:00), with line marks
saved after spec 990 went live at 2.9, 22.7, 26.2, 87.4, 116.2 and 235.9 s, and one more at
21.9 s that the owner saved during this work (review revision 20). The decision diff, the paint
table and the browser check used all seven; the first frame comparisons used six (the 21.9 s
mark changes nothing after 26.2 s).

## What was wrong
1. **Marks saved lines that were never in the picture.** The editor opened on the nearest mark's
   lines, carried by the camera, and saving kept every line it had. Five of the six Stoke marks
   hold lines that lay wholly off the picture when saved (22.7 s: far touchline and left goal
   line about 0.6 to 1.9 picture widths off; 87.4 s: near touchline; 235.9 s: far and left).
   Each of those was a stale copy, carried through the drifting camera chain, and was then
   treated as placed. The 21.9 s mark saved during this work did it again (far touchline and
   left goal line 0.2 to 1.6 picture widths off).
2. **Each mark was drawn as a whole pitch and the marks blended by time.** One ray-to-pitch fit
   per mark through all its points, stale lines and guessed lines included, then a linear blend
   between marks. Between two marks every line moved, including the ones placed exactly at both.
   At 104 s the right goal line was drawn about 150 px of 1920 off the paint.
3. **The editor did not open on what the Lab drew.** It opened on the nearest mark's lines; the
   Lab drew the blend. So the lines jumped when the editor opened, and moving one line started
   from the wrong pitch.
4. **The keeper's ring went with the outline.** Tracks 333 (95 to 102 s), 349 (104 to 111 s) and
   424 (146 to 159 s), our keeper in yellow, stood outside the misdrawn outline on more than half
   their rows, so `offPitchTracks` hid them: no team, no ring.

## What changes
- `lineMarkModel.ts` (new), used by `labCamera` when every mark is a line mark:
  - `seenLines(mark)`: a saved line counts only if it crosses the picture (two dots: the segment
    between them; one dot: the dot inside the picture).
  - At each camera sample, the pitch is one weighted least-squares fit to every line at once.
    Each line is taken from its sightings either side of the moment, interpolated as a plane
    through the camera in ray space (a one-dot sighting takes its direction from the other
    sighting), weighted 1 / (gap to the nearest sighting + 0.05 s)^2. The marks' own points are
    a faint prior (1e-9 of the weakest line) so a moment with too few lines still has a pitch.
  - Keys at every camera sample and mark time (`fromLines: true`), drawn through the
    motion-carried poses as before (`markerMatrixAt`, now a binary search).
  - Corner marks, or a mix of corner and line marks, keep the spec 800 model unchanged.
- `drawnState` and the editor (`PitchLinesPanel`): on a pitch built from line marks, "Edit pitch
  on video" opens on the pitch exactly as drawn at that moment, every line pinned by two dots in
  the picture. Saving keeps every line in the picture where it is; lines out of the picture are
  saved but not used. The help text says so.

## What must NOT change
- Runs with corner marks, mixed marks or no marks: the same model as before (`buildMarkers`).
- Saving a mark without moving anything changes nothing drawn, there or at other marks.
- No existing test edited.

## Non-goals
- The camera chain's slow drift between marks (worker spec 1010, locked steps, is on that).
- A goalkeeper exemption from the off-pitch rule. The keeper was hidden because the outline was
  wrong; with it right he shows. Provisional default: no exemption (it would also show keepers
  of the next pitch at this venue).

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| `lineMarkModel.test.ts` (8) | seen lines; every moment 0 to 8 s within 1e-5 of the real pitch on a synthetic pan and zoom; the Lab's `outlineAt`; two disagreeing placements each exact at its moment and moving between; corner and mixed marks give no line model; no line seen draws the saved pitch; the editor opens on the paint with all five lines; saving it untouched changes nothing at 0, 2, 4, 6, 8 s | the old blended fits over 0.02 off at 4 and 8 s; the old opening over 0.01 off the paint |
| `PitchLinesDrawnStart.test.tsx` (1) | page level: paused at 4 s between two marks, "Edit pitch on video" draws every line on its real line within 1e-4 | seen failing first: the right goal line 0.17 off |

## Real-account check
None needed.

## What was found on the real run (3 December 2026)
- Old and new drawn on frames every 3 s (scratch, not kept). New is much better where a stale
  or guessed line drove the old fit: the right goal line at 77 to 86 s and 101 to 110 s (104 s:
  about 35 px of 1920 inside the paint against about 150 px), the near-right corner at 50 to
  56 s, the far and right lines at 149 to 158 s. Elsewhere they agree within a few px, and in two
  stretches new is slightly worse: the halfway line at 5 to 17 s (about 10 px of 1920 further
  from the paint) and the left goal line at 161 to 176 s (about 2 px).
- Still off in both, because the marks there are far apart or off the paint: the far touchline
  from 95 to 180 s and the halfway line at 148 s (about 50 px of 1920); the halfway dots saved at
  87.4 s sit about 30 px left of the paint. The owner fixes these by opening the editor there.
- Not the camera (spec 1010's numbers: the measured path from 87.4 s to 95 to 148 s is within a
  few px). The marks disagree about which line is the far touchline. Stoke's match touchlines
  are rows of flat cone discs inside a larger painted pitch (the far-left corner pole stands on
  the cone row; the near touchline marks follow the cones). At 2.9 s and 87.4 s the far
  touchline was saved on the white painted line; at 116.2 s on the cone row, 30 to 50 px of 1920
  inside it. The fit blends the two between 87.4 and 116.2 s and takes the cone row after.
  (Corrected the same evening: a first reading here called the 116.2 s dots the wrong ones.)
- The Lab draws FA penalty-box rectangles; Stoke's paint has an arc in front of each goal, so the
  boxes never match the paint there. A template limit, not the camera or the fit.
- Past 165 s the measured path drifts (median about 7 to 19 px), and the locked path removes most
  of it once the run's camera stage is rebuilt.
- Keeper: tracks 333, 349 and 424 now on the pitch, our goalkeeper by kit, ring shown (and 30
  more rows of track 225). Whole run, old build against new (`export-lab-decisions`, same
  review): 16,502 rows, shown 10,684 -> 11,002; hidden -> our goalkeeper 97, -> opponent 98,
  -> our player 57, -> shown without a team 74, -> sideline 32; 38 rows newly hidden (a coach on
  the near touchline, rightly; part of a far spectator). A corner flag detected as a person
  (track 196) now shows without a team. Ball points kept 475 -> 529.
- Browser (read-only harness, review saves in memory only): at 1:44 the editor opens on the
  drawn far touchline and right goal line; with the camera still from 104 to 108 s the lines
  stay put, and over the pan to 110 s they move with it (corner 195 px of 1600, the camera
  0.118 of the width). Saved untouched and reopened: within 0.1 px. "Our GK (kit)" on the
  keeper at 97, 104, 150 and 155 s. No screenshot kept.

## Not done, not checked
- Stoke's pitch analytics against Hudl's tags (the page counts 98 tags; spec 990's cached Hudl
  detail was not on this Mac any more).
- Other line-marked runs: Sheffield 5e5ebc6e has no line marks now; no other run has them.
- Phone widths of the editor.

## Verification
- [x] suite green: frontend 1,604 passed (255 files), typecheck, build; backend untouched, 948
  passed on SQLite and 948 on Postgres 17, ruff and mypy clean
- [x] tests first, seen failing: 9 new across two files; no existing test edited
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] real-account check: not needed
