# 1480: Penalty boxes on every Video Lab run, at both ends, each one adjustable

**Status:** Built (23 December 2026)
**Sensitive:** no account or credential surface, no change on Hudl or Veo. Your labels are saved through
the gateway's existing review route; nothing is analysed again.

Owner, 23 December 2026: "on the video lab player, i can see the boundary of the pitch and the halfway marker but it
doesn't show the penalty box which it should do so i know if i need to adjust it or not - update this and
ensure it applies it to all veo and hudl games and both ends of the pitch. also the penalty box area needs more
adjustment capabilities due to camera angles, make this happen".

## What is wrong today
- `overlayAt` (LabVideo.tsx) draws the boxes only when the run's **pitch marks** place the pitch
  (`camera.markers`). A Veo whole-pitch run is placed by Veo's own calibration, so it has an outline and a
  halfway line and no boxes. Nor has a pitch accepted on the whole-pitch picture, an automatic outline,
  or a run whose marks are carried by the camera's motion alone (three of the Hudl runs here).
- The only adjustment is one depth and one width, shared by both boxes and saved as part of the pitch
  lines. It cannot fit a box seen at an angle, and saving it replaces a Hudl run's automatic pitch
  (up to 120 fitted moments) with one mark.

## What changes
1. **Drawing** (`pitchPlace.ts`, `groundLine.ts`, `boxShapes.ts`). Wherever anything places the pitch,
   both boxes are drawn from the same placement as the outline: your marks, your confirmed corners, Veo's
   calibration, the marks fitted to the paint, or the automatic outline on level ground. On the
   follow-cam, Veo's whole pitch, the analysed download and the 2D pitch. A side running behind the camera is
   cut where it passes, not dropped. Where only a boundary is known, the Lab says why there are no boxes, for that moment.
2. **Size until you adjust:** the FA box for the pitch's format, on the size the run really uses (Veo's own
   size on a Veo run, not an assumed 73 x 46 m).
3. **"Adjust penalty boxes"** (`boxEdit.ts`, `useBoxEdit.ts`, `BoxEditLayer.tsx`, `BoxEditPanel.tsx`), a
   tool of its own, on every run where the boxes are drawn:
   - each box is four free corners, and the two boxes are independent;
   - drag a corner, a side, or the whole box; where a corner is out of the picture, the side has a handle at
     the edge of the picture that turns it; arrow keys nudge (Shift: five times as far);
   - undo, copy from the other end, back to the FA size;
   - set at one moment it holds for the clip; set at more, it moves evenly from one to the next, so a drift with
     the camera can be followed; every saved moment is listed, to go to or remove.
4. **It never moves the pitch.** The outline, positions and the automatic Hudl fit stay as they are, and if the
   pitch is corrected later the box stays where it was put in the picture.
5. **Analytics and the 2D pitch** use a box you shaped (entries into the box, crosses). Untouched boxes
   leave both exactly as they were.

## How it is saved
The gateway's review has no field for boxes and refuses unknown ones, so a shape travels as a
`pitch_keyframes` entry with `fit_corner_indices: []`, four anchor points (picture and pitch, from the
placement at that moment) and one point per box whose name holds its four corners
(`Right box shape 1.0000 0.1848 ...`). `boxShapes.ts` splits them out as the review is read
(`asReview`, into `box_shapes`) and puts them back as it is sent (`reviewBody`), so nothing that reads
pitch marks ever sees one. One entry per moment is the gateway's rule: a clash moves the shape by a millisecond.

## What must NOT change
- Which marks place the pitch, and every existing editor, including the line editor's shared box size.
- Reviews with no shapes are sent exactly as before.
- No worker or gateway change.

## Tests
| Test | Asserts |
|---|---|
| `penaltyBoxesEveryRun.test.ts` | both boxes on each kind of placement, against the true camera; clipped behind it; none without a placement |
| `boxShapes.test.ts` | saved and read back; apart from the pitch marks; clash; blending; stays put when the pitch moves |
| `boxEdit.test.ts` | corner, side, whole box, off-picture handle; impossible boxes refused |
| `BoxEditWorkspace.test.tsx` | the tool on a Hudl automatic run and a Veo run; one end only; the automatic pitch kept; removal |

## Not covered
- The gateway's limit is 200 pitch marks and box moments together; the editor says when it is full.
- Box shapes stay in their part of a published match, like pitch marks (spec 1290).
- A stretch where nothing says where the goal lines are has no boxes. Of the 38 finished runs with a camera
  this is one Hudl run, 76452daf, for about half its length (its lines were fitted at 5 moments, all in other
  shots): the Lab says so there, and marking the pitch once in that shot brings the boxes.

## Checked on real runs (23 December 2026)
- Every finished run on the mini with a camera (38: 7 placed by Veo or marks on its picture, 31 Hudl) has both boxes
  wherever its pitch is placed. Counted by running the app's own code over the saved results.
- Seen in a local harness on RCW v the match in the owner's screenshot (Veo, both views, reshaped by dragging a corner
  and the front line, saved, on the 2D pitch) and on two Hudl runs, both ends. No console errors.
- **How well a box sits on real paint is only as good as the pitch under it.** On Hudl 91a8793e both looked
  right; on 5ed92984 the pitch is the wrong size and place for the goals in view at 0:06 and 0:35, and the boxes now show it.
  That is a pitch to correct with Edit pitch on video, not a box.
- A saved review with a box shape was accepted by the gateway's own review model.
- Drawing costs at most 0.13 ms a frame.
