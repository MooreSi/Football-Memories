# 910: Pitch calibration tools on whole-pitch Veo runs, built from Veo's whole-pitch view

**Status:** Shipped, 29 November 2026 (app frontend, gateway review check). Owner, viewing run
4d844751 (RCW vs Leamington window 5): "why has the pitch homography disappeared? this is important
as manual adjustment is always needed. Ensure all the homography features are put back in place,
also for veo you can build the birds eye view from the panoramic view as this is the full pitch".
**Sensitive:** no. No Veo or Hudl request, no credential or session change, no library file touched.
The review format is unchanged; the gateway gains one more way a pitch calibration can bind.

## What was wrong
Spec 880's Video Lab part hid the panorama, outline, bird's-eye, boundary, pitch marking and
calibration panels on whole-pitch runs ("This run uses Veo's own pitch calibration"), on the
assumption that Veo's calibration needs no correction. It does: Veo's pitch rectangle is whatever
was set up in Veo (on Leamington the goals stand about a metre outside Veo's goal lines), and a
youth game is often laid inside a bigger painted pitch. The camera rebuild those panels drove
(stitching the panning follow-cam into an atlas) is also the wrong source on a Veo run, which has a
fixed camera that sees the whole pitch.

## What changed
- **Veo's whole-pitch view is the run's atlas** (`veoAtlas.ts`). The view is equirectangular round
  Veo's camera (worker `veo_view.py`: equal steps of direction across and of angle below level), so
  every view point is a ray from Veo's camera and every ray meets the ground in closed form
  (`veoWorld`). The atlas machinery already worked in rays, so `panoramaRay`/`rayPanorama` gained the
  equirectangular case and nothing else in the geometry changed.
- **Each follow-cam frame's pose comes from Veo's camera path**: Veo's per-frame ground homography
  (`veo_geometry.json` `follow.ground`) composed with ground-to-ray. The lab's camera (`veoCamera`)
  has frame-to-frame moves from the same homographies, so pitch marks, boundary corrections and the
  outline on the video follow every pan exactly. Nothing is fitted or rebuilt.
- **Veo's calibration is the starting proposal**: its four pitch corners and halfway line on the
  view, and `Camera.plan` (ray to pitch) places the pitch exactly until you correct it.
- **Every tool is back** on whole-pitch runs: Whole-pitch calibration (boundary, goal contacts,
  corners, halfway line, bird's-eye editor), Playing area boundary, Pitch calibration and tracking
  (marks on the follow-cam), the "no usable projection" warning, the calibration comparison (only
  when its file exists). The buttons that queue a camera rebuild (Rebuild complete pitch, Prepare
  pitch outline, Update camera tracking) are not shown on these runs.
- **Bird's-eye from the panorama**: drawn from a still of `panorama_view.mp4` read in the browser at
  the moment you choose ("Use the picture at m:ss"), through Veo's ground in metres, far touchline at
  the top, Veo's lines in white. It stays on Veo's plan when you confirm corners (your corners are
  drawn as squares on it), so the view never jumps.
- **Editors start where the pitch is**: corner handles on Veo's corners; goal contacts on the middle
  of Veo's goal lines, 5 m apart (a start for your adjustment, never shown or saved as found posts).
- **Your corrections**: confirmed corners (whole-pitch calibration) or pitch marks (follow-cam)
  replace Veo's calibration for metres, as on every other run: follow-cam people through the frame
  pose, and everyone on the whole-pitch camera (`pitch_tracks.json`, Veo's metres) through the same
  ray-to-pitch fit (`placePeople`). The pitch map then shows the pitch size choice (Veo's size until
  you pick one). The whole-pitch video draws your corrected lines and your accepted boundary and
  halfway line. Team decisions use the outline as on every other run (people mostly outside it are
  left off).
- **Gateway**: a pitch calibration on a whole-pitch run binds to the run's panorama clip
  (`summary.veo_calibration.panorama_sha256`) and is accepted only when `veo_geometry.json` exists.
  Stitched-atlas runs are unchanged.

## Gotchas found
- Veo's camera sits about 3 m behind the near touchline, so in the whole-pitch view the near
  touchline is a deep U: high at the corners, below the bottom of the view in front of the camera.
  The near end of the halfway line (pitch y = 0) is outside the view (Leamington: row 1174 of 1128),
  and the gateway refuses review points outside the picture. The proposed halfway line's near end is
  pulled in along the line to where the view stops (under a metre in on Leamington). The marking
  editor takes its halfway handles from Veo's plan, not from that shortened line.
- The bird's-eye has a small black notch at the middle of the near touchline for the same reason.

## Not changed on purpose
- Ball tracking and pitch analytics tags on whole-pitch runs keep their spec 880 behaviour (no
  camera-steadied ball, no pitch-read tags; the match moments model gives the tags there).
- Shirt number reading stays hidden on whole-pitch runs, as before.
- Stitched-atlas runs (non-Veo, or Veo without Whole pitch): unchanged; their tests pass unmodified.

## Open
- [Owner decision 023](../../owner-decisions/023-veo-corrections-replace-veo-metres.md): confirmed
  corners replace Veo's metres (provisional default).
- Zoom (owner: "Yes, add zoom", same day): the calibration picture zooms 1x to 8x (buttons, Fit),
  drag the picture to look around (a pan starts only after 4 px, so a click or an edge double-click
  is not a pan). Handles, labels and arrow-key steps shrink with the zoom, so they stay the same size
  on screen and nudge finer. On every run's calibration picture, not only Veo's. Checked on 4d844751:
  a dragged handle lands under the pointer at 4x, a background drag pans by exactly the drag, an edge
  double-click still adds a point. Frontend 1327 passed. App f640aae, released to admin the same day.

## Verification
- Tests first, each seen failing: 10 geometry tests (`veoAtlas.test.ts`, view numbers from the real
  Leamington calibration; corners within 0.1 px of the worker's drawn lines; six mutations each
  caught), 6 page tests in `WholePitch.test.tsx`. Spec 880's "editors hidden" page test was replaced
  by the owner's requested behaviour (seen red against the old code); its fixture gained the view
  fields the spec 880 contract always listed.
- Gateway: 3 new tests (accepts the run's panorama id; refuses another id; refuses the id on a run
  without Veo geometry), the first seen failing.
- Browser: run 4d844751 through a read-only stand-in for the lab API (saves kept in memory, every
  POST refused), hosted build: panels present, still read from the real `panorama_view.mp4`,
  bird's-eye of the whole pitch in metres, corners start on Veo's, a corner nudge, confirm and accept
  saved `pitch_panorama` with panorama id 95ac5438..., pitch map switched to your corners with the
  size choice, whole-pitch video drew the boundary and halfway line, follow-cam marking opened on the
  pitch, 375 px with no sideways scroll. Not checked signed in on the hosted page.
