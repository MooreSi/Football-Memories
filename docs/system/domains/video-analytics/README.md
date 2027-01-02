# Video analytics

Spec730 adds an admin-only execution selector in Advanced. Local remains default;
Remote runs the whole job on the prepared MacBook, and Split overlaps local
camera reconstruction with remote appearance preparation after local tracking.
The mini alone consumes the queue. Readiness expires after120s, and new admin
requests snapshot the selected mode; ordinary users stay local. SSH profiles,
keys and executable paths stay outside the gateway mount. Source/code/model/hash
checks precede publication; remote failure does not silently fall back. This is
stage distribution, not independent video chunks or a claimed speed improvement.
Split also sends pitch rebuilds (camera-tracking children) of a finished analysis to the
MacBook as whole jobs, like player matching (owner request, 26 Nov 2026).

Veo sources (28 November 2026, spec 870): every available Veo match also lists a fixed
`panorama` render (two stacked lens images, whole pitch), Veo's full calibration (lens model,
camera pose, pitch size) and the follow-cam's camera path, frame-locked to both renders. With
them, panorama pixels and every follow-cam frame map to pitch metres with nothing fitted: the
path matches the pictures to ~1 px over a whole match, and the two views place the same
players a median 0.19 m apart. One trial (RCW vs Leamington, 10 min) saw 21 people on the
pitch per sample in the panorama vs 16 in the follow-cam, steadier tracks (70-80% of
detections in tracks >= 30 s vs 44%) and similar person sizes; ball finding is equally weak
in both. Not yet in Video Lab: [spec 870](../../../todo/football-memories/870-veo-panorama-trial.md),
code in worker `veo_camera.py` / `panorama_trial.py` (now in branch `codex/whole-pitch-runs`), file
facts in the [connectors README](../connectors/README.md). Panorama layout gotcha (29 Nov 2026,
spec 880): each half is the whole lens image folded at sensor row 912 (below it squeezed to a
third), not "the top 3840x1536"; the near touchline only lines up with the fold. Check the
near field (the paint right in front of the camera), not only corners, after any layout change.
The Video Lab design (whole-pitch
runs: helper, gateway, worker job, review, deploy) is
[spec 880](../../../todo/football-memories/880-whole-pitch-veo-runs.md): worker part built 29 Nov
(not deployed; Leamington replay 74% of detections in tracks >= 30 s, 96% of follow-cam people
linked); gateway import built 29 Nov (not deployed); app helper on main and live since de400d0 (dormant until the gateway sends `panorama: true`); Video Lab part not
started. Pitch people are tracked in
whole-pitch view pixels: in metres a far player's depth jitter (~0.3 m a pixel) broke tracks.

[How others track players and the ball](tracking-research.md) (28 November 2026): Roboflow and
GitHub approaches, Universe datasets and licences, what needs the owner's go-ahead.

[Hold the ball instead of chasing cones](ball-tracking-research-2.md) (5 December 2026): new ball
models (WASB, RF-DETR, D-FINE), identification tools (mined false balls, a crop checker, a static
object map, SAM 3.1) and gap logic (ball modes in the best path, pass fills, Veo and Pixellot
patents), ranked by how much each should stop the ball jumping to cones, heads and spare balls.

[Two Mac performance investigation](two-mac-performance.md) (26 November 2026):
current native M4 worker is single-consumer; a second host requires job scheduling
and result transfer, not just a shared runtime mount. Whole-job offload/batch work
is the first candidate. Owner confirms M3 MacBook Pro/18 GB and Thunderbolt;
second-host performance and cable throughput are unmeasured. Follow-up verifies
active Thunderbolt networking, zero-loss ping and reachable existing SSH service;
40 Gb/s is the reported link rate, not measured file-transfer throughput.

The private [worker repository](https://github.com/MooreSi/Football-Video-Analytics)
owns models, local bounded inference and append-only artifacts. The app owns Video
Lab; the gateway owns full-admin/completed-MFA/CSRF/owner guards and review records.
Read specs550–590 under `docs/todo/football-memories/` and worker HANDOFF before work.

Owner priority (24 November 2026): identify players and their correct teams first;
passing/tackling stats have little value without trustworthy attribution. Role,
team, jersey evidence and individual identity are distinct. Similar clothes or a
track ID do not establish a person's identity. No face/voice/gait identification.

Current opt-in worker identification uses source-bound multi-view kit/role
exemplars, timestamped pitch polygons and track consistency; it does not newly
attribute football actions. Referee/goalkeeper/non-player roles need explicit
examples. Do not promote unreviewed model results or Veo tags to confirmed facts.

Learned on real footage: indoor pale-front/grey-back kits defeat one colour;
540p distant torso crops can contain only a few usable pixels. Small-sided pitch
boundaries can be yellow even when an outer white line is visible. Pitch geometry
must follow the actual game/camera; do not interpret one lower line as a complete
pitch. Calibrated appearance and same-match audits are experimental, not evidence
of held-out-match accuracy. Always report precision AND coverage, role confusion,
sideline leakage and unresolved labels. Explicitly distinguish assistant visual
audits from independent human labels, and development frames from withheld ones.

Preserve original source and completed results. New calibrations/runs use new
outputs and verify source/inherited hashes. Footage, roster data, profiles and
weights remain outside Git. No worker public port, hidden model download or new
source account flow. App/gateway deployment is a separate operation.

Full-resolution trial still only55% outfield kit coverage; role accuracy and
sideline errors must be reported separately. A correct kit on an assigned player
can coexist with missed players, wrong-role keepers, sideline team leaks and
unstable IDs. Staff examples are useful but do not replace a learned role model.
Referees can change to a bib mid-recording; opposite keepers need independent kit
and team evidence. Do not credit a third kit or a nearby goal with a club identity.

A fresh output directory initially contains inherited parent files. Wait for the
CLI/owning job to complete before evaluating or serving it; mere file existence
can score the parent's labels as though the new stage had finished. Keep audit
labels frozen before inspecting predictions and source-bound to the sample.

CLI result folders are not automatically visible in Video Lab: it reads the
runtime `samples.json` catalogue and owner-bound completed `jobs/<id>/result`.
The two identification trials were explicitly published there on24 November,
with full copied-file hashes checked, after verifying the existing approved admin
owner from gateway metadata. Do not create a session or bypass MFA to register
local results; normal API access still requires the signed-in full admin. Spec620 replaces the run buttons with a match-named dropdown.


Spec620: pitch keyframes can include extra normalised image/pitch landmarks and
fit_corner_indices, so unseen corners do not bias a fit. Keep at least four
non-collinear correspondences; corrections follow interpolated camera motion and
blend only inside one camera segment. Sparse CPU flow is measured faster than
ORB; ORB is recovery, and failed steps break propagation. This is not a learned
pitch segmentation network. CoreML ALL allows OS-scheduled CPU/GPU/ANE detection;
SportsReID uses MPS. Do not claim hardware placement from allowed units alone.

New player descriptors retain separate full neural views plus torso colour. Direct
human labels refit a per-source exemplar classifier immediately; mixed view votes
abstain and suggestions never become teachers. Gateway streams per-track JSONL
examples (bounded64MB,200KB/line), retaining only reviewed tracks to protect its
512MB memory budget. Human-only per-review model snapshots are independent of
inference artifacts. Old average-only runs can be upgraded without deleting them.

Veo analysis uses the existing helper/action serialization and source range relay,
then imports a hash/duration-verified H.264 derivative through the full-admin,
CSRF and Veo-permission gateway. It accepts an own-helper clip ID, never a URL,
owner selector or host path. Start minute and1–10 minute window retain the worker
600.1s cap. New runs prepare camera/views and skip action/OCR inference. Real
source-account acceptance remains separate from synthetic helper/API/UI tests.

The Video Lab jobs list must refresh while any owned job is queued/running,
including when a different completed run is selected. A one-shot list leaves the
Veo picker disabled after the worker finishes because its busy guard reads stale
rows. Keep admission enforced and show the busy/range reason beside the picker.

Hudl analysis (26 November 2026): the picker adds this season's U11 Hudl games in
their own group. The helper cuts the window from the open stream's segments with
output-side `-ss`: input-side seeking on a mini playlist that starts mid-match came
out short (synthetic 2 s window encoded as 1.4 s). Hudl clips are imported with no
tags because the worker would label them Veo teacher highlights; proper Hudl tag
provenance in the worker is a follow-up. Real-account acceptance is owner-only.
27 November 2026: the window must also fetch each `#EXT-X-MAP` init segment its
segments reference (its own `asset-N.bin`, outside the chosen range). The first cut
fetched only the media segments, so a fragmented-MP4 stream failed every window
with "The analysis clip could not be encoded" (owner hit it on 261108 U11 v Stoke).
The test fixtures were MPEG-TS only; `test_hudl_analysis` now has an fMP4 stream.
27 November 2026 (owner report, Stoke window): the encode step showed no progress for ten
minutes and made a 454 MB clip from about 350 MB of HEVC segments. Hudl serves HEVC and the
worker takes H.264, so a stream copy is not possible. The encode is now step 2 of 2 and
reports ffmpeg's measured output seconds; the analysis clip uses CRF 20 (60 s of real
footage: source 35.8 MB, CRF 20 37.0 MB, CRF 18 50.6 MB). Moment exports keep CRF 18. The
real cost was the capture container's 1.5 CPU cap: 30 s encoded in 21 s capped, 3 s uncapped
(same image, same M4). Hosted containers are now uncapped for CPU (gateway 28dbc64).

Analysis source selection reuses an archived match or the existing private range
relay; input-side `-ss` and output `-t` bound the chosen footage. Range reads also
need the MP4 index, preceding keyframe and bounded read-ahead, so fetched bytes
are not exactly proportional to clip duration. No full-match download fallback.
Synthetic90s source /4s late-window export verifies nonzero reads below60% of
source bytes and no full-download/archive entry. This is synthetic evidence,
not a byte audit of the owner's real transfer.

Preparation progress is ffmpeg output seconds for that selected clip, separate
from worker analysis progress. Connection, verification and gateway import have
no measured total and use indeterminate activity; never fabricate a combined
percentage. Keep ffmpeg stderr/private relay addresses out of status and logs.

Spec650 separates visible playing-area masks (`pitch_boundaries`,3–32 vertices)
from physical four-corner/landmark metre calibration. Automatic colour-based
visible-turf proposals refresh about once a second and are always unreviewed:
green apron/adjacent pitches can be included. Human masks override automatic
ones only within the same shot; explicit absence and1.5s freshness prevent stale
automatic propagation. Require present matching source hashes, never accept
missing==missing as binding. Old runs upgrade through Update camera tracking.

Spec660 (Video Lab teams): tracklets are short and the tracker swaps people, so a label must
not colour a whole tracklet. Teams are decided per sampled detection from `colour_lab` against
kits learned from labels (1 s window vote); dark kits (referee, keeper in black, coats) cannot
be told apart by colour and fall back to the look-alike model with dark views only. One
referee/keeper per team per moment. On RCW vs Kidderminster CG this took same-match assistant
audit accuracy from 15% to about 94% of players on screen; merged two-player boxes remain
wrong. The ball is not in `sample.mp4`: draw it from `detections.jsonl`, choosing one smooth,
central path (Veo follows play) so spare balls by the bags are ignored.
Dark kits share colour, so a dark person takes a labelled dark role only when the look-alike
(ReID cosine) is also 0.58+: on RCW vs CG our keeper's tracklets score 0.73+ to each other and
coats at most 0.66. A keeper holding the ball is undetectable as a ball; a spare that rests,
leaves the picture and returns is still a spare (judge resting over 15 s on the ground).
There is one referee and they work on the pitch (f2ab96a2/6c216d41, 26 Nov 2026): that referee
wore a colourful kit, so shirt colour matched coats and shirts along the far touchline, and the
per-moment "one referee" rule often kept a sideline person instead. A suggested referee (kit or
look-alike, never your label) seen mostly off the marked pitch is now unassigned. "On the pitch"
for this test means feet inside the outline by a tenth of the person's height: the sideline people
stood about 0.5% of the frame height beyond the far touchline, inside the looser half-height margin
used for team suggestions. Off-pitch referee rings on that run: 514 to 37; referee tracks 69 to 13.

Spec680: prepare a perspective panorama and register revisited camera views to it.
Rendering the whole frame needs stricter bounds than projecting observed ground;
use a centred reference, clip the accepted polygon in homogeneous coordinates,
and compose optional panorama-to-metres directly. Rejecting a whole polygon merely
because distant vertices cross the horizon discards known visible ground. Green
union envelopes are suggestions, not physical touchlines. Exact panorama/source
IDs bind acceptance; unknown poses abstain, never inherit by match title. Old local
corrections remain. The analysis window cap is unchanged.
Registration can leave whole stretches unsolved: on f2ab96a2 the atlas had no pose for the first
20.6 s (the legacy panorama never registered them), so the overlay appeared at 0:20. The app now
carries the nearest solved pose in the same shot with `camera_motion.json` (`bridgePoses`, up to
30 s, never across a cut, only when both files share sample times). Hiding the real poses for
20.6-41 s and carrying from 41 s matched them within 0.15% of the frame. The worker still leaves
those poses empty; a worker fix would also give the atlas image those views.

Spec690: a matched-camera percentage does not prove goal-end coverage. Wide pans
need a reversible cylindrical ray atlas: a planar horizon guard can silently drop
an entire end. Goal frames are geometric candidates (spare goals/fences can match),
not semantic ground truth. Four post ground contacts give relative rectification;
only explicitly reviewed physical corners enable metres. Preserve unchanged
vertices on bird's-eye edits: reprojecting an entire boundary can flip unrelated
points across a chart horizon. Atlas images retain the observed ground even when
the goal-guided starting boundary is narrower. Width without two recovered
white touchlines is explicitly estimated and must be corrected by the reviewer.


## Spec700 benchmark implemented — 25 November2026

Pinned offline MV/SV model observations and immutable operator benchmark completed
on four cached games. Six assistant-marked frames/eight lines across three games,
not independent human ground truth; fourth active pitch ambiguous and excluded
from accuracy. Every third prediction frame withheld from temporal anchors.
Neither model passes coverage/accuracy gates; no candidate promoted or applied.
Current goal estimate also has substantial errors in some views. Keep owner review
and explicit youth dimensions; do not advertise universal or whole-game accuracy.
Worker docs/PITCH_CALIBRATION.md records all scores/hashes/limitations; private
runtime/pitch-benchmark-700 holds eight fresh reports. No old result/source writes.
Video Lab source-bound read-only comparison shows errors AND missing views, adult
geometry warning, check provenance, frame image and downloads. Gateway allows
only the five declared artifacts with existing owner/admin checks. Optional
models remain outside runtime; base deps and normal inference defaults unchanged.
Release checks and admin deployment still being finished.


Spec710 (pitch homography, 25 November 2026): two separate faults made the boundary
look skewed. (1) Edges were interpolated in cylindrical atlas pixels in the panorama
and live overlay but straight on the ground in the bird's-eye view, so long edges
disagreed. A straight ground line is the positive span of its two end rays: draw
atlas edges with `groundOutline`, and project only the vertices (homogeneous
clipping keeps them straight) into a frame. (2) A homography through four goal-post
contacts is ill-conditioned (two tight clusters, width extrapolated ~5x) and a false
goal pair collapses it; on 261116 RCW the selected "goals" were mid-pitch. The
bird's-eye now uses the camera's level horizon: every registered frame's x-axis is
horizontal (residual 0.001-0.004 on two real games), so the ground normal is their
smallest scatter eigenvector. Centre circles come out round with no goal input.
Scale is relative; corners still give metres; goals are a fallback only when the
camera never pans. The view is turned by the reviewed boundary's minimum-area
rectangle (never the draft, so it does not spin while dragging). Pixel line-angle
detection was tried and rejected: shadows and far-field radial streaks swamp it.
Near-field offset in live frames (first measured ~3% of frame width) was registration
drift, not the footage: neighbouring Veo frames fit one homography to ~0.2 px with no
lens distortion, but chained/re-localised 8-DOF poses drift in their perspective terms.
A ground-band ECC refit of each 3x3 pose only traded near for far error. The worker now
re-solves every view as one rotating, zooming camera (spec710 `camera_bundle`): cached
games went from 25-60 px to <1 px near-field frame-to-atlas error and atlas seams went
away. Existing runs need "Rebuild complete pitch" (a new child) to get refined poses.

Spec710 follow-up (26 November 2026): on 261116 Racing Club Warwick the automatic outline's
far touchline sits short (through midfield) and is flagged unseen; the real far line
borders a fence/apron and is pale. Tried and reverted, because each regressed another
cached game: (1) a thin-line top-hat plus "grass just below" test (fixed a synthetic
fence case, broke the 600 s 3G game); (2) refining the ground-plane tilt to maximise
perpendicular marking families (fixed a synthetic 3 degree roll, but on real footage it
locked onto false alignments and collapsed or blew up three outlines). A far-side
pixel-distance metric is meaningless here: a 3 degree pose error barely moves it,
because the far field is full of white clutter. Judge far edges visually.
Third attempt (26 Nov): least-squares refit of the centre circle with its centre on
the halfway line, plus a far-edge candidate at the halfway line's observed end. No
change on RCW (the refit converges on the same partial arcs; the halfway line's
detected extent also stops short). Reverted. Root cause: far-field markings on pale,
sunlit grass are too faint at this resolution; a better far-line detector (or
higher-resolution far crops) is the next step, not more fitting heuristics.
Fourth pass (26 Nov, worker `codex/robust-pitch-outline` ed4f18d): the poor bird's-eye on
new matches (NL 260926, run 48e74eab) came from the outline, which frames the view. Replayed
offline on five cached games, only RCW vs CG was right. The detector missed worn/thick near
lines (threshold set by trees and people) and took tree-shadow edges as lines; the fitter let
false circles on short fragments outrank the halfway line. Fixed in the worker: whiteness with
contrast on both sides of a line, turf-noise threshold, halfway candidates beside the camera.
Now NL, frost, RCW vs CG and overcast get whole-pitch outlines; 3G frames a dashed small pitch.
The ground plane (pan axis) stays: a player-height plane was ~1 degree off (oval circle). On a
low camera the far touchline sits 3-5 degrees below the horizon, so the far half of the plan
is approximate and smeared; only confirmed corners give metres. Existing runs need "Rebuild
complete pitch". Deployed to both Macs 26 Nov (code digest a69e712e...).

Spec720: lab entitlements are per-account gateway metadata, separate from app builds.
Only admin can grant/revoke; Video Lab enforces access at every endpoint, retaining
owner checks for jobs/reviews/frame sets/artifacts. Granted users use portal routes
because the edge keeps the admin console LAN-only. Imported sample metadata now
records owner_id; users never receive operator samples or other users' sample lists.
Turning off either lab preserves its saved work. See hosting domain for rollout.

Analysed video export (owner request 26 November 2026): `annotated.mp4` is the worker's
first-pass render (raw detection boxes, burned in before camera tracking, pitch, teams or
reviews), so it is now labelled "raw detections". Download results also offers Export
analysed video: the browser plays the clean `sample.mp4` once, paints each frame with
`overlayAt` (the same per-frame data the player's SVG uses) via `paintOverlay` on a canvas,
and records it with MediaRecorder (H.264 MP4 where supported, else WebM). Real-time only;
the tab must stay open and visible (hidden tabs throttle frame callbacks). Nothing is
uploaded or stored on the server. Gotcha: on macOS a module named `analysedExport.ts`
beside `AnalysedExport.tsx` made `./AnalysedExport` resolve to the `.ts` file (case-
insensitive FS, `.ts` tried first), rendering `undefined`; keep such names distinct.

Spec 1070 (owner, 4 December 2026): the export moved to the playback bar as **Download analysed
video** (one control; gone from Download results) and now carries the call pills, the strap and
the analytics graphic. `callSceneAt` (LabVideo.tsx) gives the call and scene for a moment to both
the player and the export. The call layer is one SVG per frame (`analysedCallLayer.ts`: pills and
strap as SVG, plus `AnalyticsGraphic` rendered by `react-dom/server`, loaded lazily), turned into
pictures a few frames ahead (`rasterAhead`), because an SVG turns into a picture off the frame
clock. Gotcha seen on a real run: when the picture for a frame was not ready, the first fallback
reused the first picture ever made, so a goal kick's strap stayed up long after it ended on a
busy page. It must fall back to the ready picture drawn for the latest time at or before the
frame. Each picture is a whole frame (8 MB at 1080p), so only 8 are kept. MediaRecorder's file
clock drifts from the clip by up to about a second on a loaded page; the overlay is drawn from
each frame's own `mediaTime`, so it stays on the picture.

Pre-analysis (owner request 26 November 2026): a "Pre-analysis" button beside "Analyse selected
match" runs the normal Veo/Hudl analysis on a planned window (`preAnalysis.scanPlan`: 600 s from one
minute after Veo's first-half kick-off in `halves`; without halves 600 s from minute 5); a Veo import already builds the
atlas, outline, bird's-eye and player views, so no extra job is chained. Every completed run shows a
"Pre-analysis check" (`readiness`): panorama registration share, outline sides seen, people per
sampled frame, ball coverage, and teams/referee, which stay "partly" until labelled: look-alike
groups never decide teams on their own. Thresholds are provisional (owner decision 015).

Lighting (spec 760, 26 November 2026): do not filter or grade video fed to the detector;
published studies find enhancement helps only in genuinely dark scenes and often lowers
detection otherwise. Light robustness belongs in training (brightness/saturation, little
or no hue augmentation) and in light-tolerant team features. Grass lightness varies 22-60
(0-255 OpenCV L) across a single frame on cached runs, and torso lightness tracked local
grass on f2ab96a2 (r 0.52). `kitDistance` already weights lightness 0.25 for colourful kits,
so the exposure is greatest for white/grey/dark kits and for the bluer cast of shade on a/b.
The grass under a player's feet is in the same light and is the reference spec 760 uses.


Live 2D pitch (owner request 26 November 2026): the Pitch map now sits directly under the video
and plays with it (`livePitch.ts`, `PitchMap.tsx`). It appears on every analysed run with an
automatic painted-lines outline or an accepted panorama, not only after marking. Exact metres still
need marked keyframes or confirmed corners; otherwise `pitchSource` uses the camera-level ground
plan (`levelCalibration`) framed by the outline's bounding rectangle in plan view, stretched onto the
pitch size: true shape up to scale, labelled approximate, far half least reliable. Until a size is
chosen it draws a 9v9 (73 x 46 m) shape and says so. Positions glide between detections (1.5 s
max gap, 0.5 s hold), steps over 12 m/s are dropped as swapped boxes, close neighbours get a
[1,2,1] average. Distance and top speed stay exact-only (`trackMovement`). Gotcha: tracked ball
points (`ball.ts`) are fractions of the frame and the radius is a fraction of the frame WIDTH, so
the ground contact is `y + r * width / height`. Far-touchline bunching on NL 91f49e12 was
NOT geometry (corrected 26 Nov, first guess was the estimated far outline): person height in
camera-height units is flat at ~0.39 from 8 to 36 m in; the 40-48 m band (half of all
observations, 209 tracks, median 0.43 m/s vs 1.9 on the pitch, ~15% taller = adults) is parents
and coaches lining the far side. `sidelineTracks` (middle within 4 m of a touchline or beyond,
90% of samples within 4 m of it; your labels exempt) leaves them off the map and heat maps unless
Show everyone is ticked. NL: far-band observations ~12k -> 1.4k, 0 of 9 labels hidden; f2ab96a2
refinement: 178 still tracks hidden, 0 of 6 labels. Kit matching had given some of them a team. No shirt numbers exist in the data, so
markers carry shape (our team circle, opponent triangle, referee diamond) and GK/R only.
Low sun (spec 760 Part A, racing-ten): shaded grass is blue to the camera and sunlit grass
washes out to low saturation, so no fixed green range finds the ground; learn the surface
colours from the frame. Red kits read orange in direct sun. The lighting benchmark lives in the
worker (`lighting-benchmark`, docs/LIGHTING_BENCHMARK.md); Video Lab decisions for scoring are
exported with `frontend/scripts/export-lab-decisions.mjs`, which calls the same `decisions.ts`
functions as the page, so a score is of what the lab shows.
Spec 760 Part B (26 Nov 2026): correcting kit colour by the ground beside the feet made teams
worse on the withheld benchmark (low sun precision 0.93 to 0.59). In low sun the feet and the
shirt are often in different light, and sunlit shirts and ground clip near white, so a
per-channel gain cannot recover the kit. The worker writes `colour_lab_balanced` but Video Lab
uses raw colour unless asked. Score any new team-colour idea once against the frozen v1 audit.
First real run (261122 NL vs Bournville Greens, job c8988347, 26 Nov): Veo recordings start long
before kick-off (here 10:00), so a fixed minute-5 start scanned warm-ups. Stitching was excellent
(2957/2997 views, all four sides found). I first read the atlas as the outline framing an empty
near pitch beside the game. CORRECTION (same day): the automatic outline was right. On the ground plane (feet projected with
frame_to_world and the fitter's level ground) it holds 96% of detected feet; the 4-point outline the
owner accepted holds 18% and a fifth of the area, its far edge cutting through midfield. Gotcha: on the
cylindrical atlas a low camera squeezes the far 20+ m into a thin strip and stretches the near few
metres over most of the image, so "players only in a far strip" is perspective, not a wrong pitch.
Judge outlines on the ground plane or on frames, never by atlas rows. Acceptance is not correctness
either. `playShare` now measures it: the share of `central` feet (middle of the view; Veo follows
play, spectators line the far fence) inside the outline in use, on `levelGround`. Judged outlines:
right 92-98% (Bournville automatic, NL 91f49e12), short 23-37% (RMC 6c216d41/bcdbc765 stop before
the right goal; f6d0bcb2 far edge short), broken 1% (old NL 48e74eab). Below 70% the check says
how much play the outline holds and is never Ready, accepted or not. Five outlines, my visual
verdicts: not a held-out accuracy claim. Frame-centre aim points were too weak (inside almost all).
People/ball/look-alike counts do include a neighbouring game (a red-shirted team beside this one).


Shirt numbers (owner request 26 November 2026): the worker's dense reader (worker branch
codex/shirt-number-reading, `shirt_numbers.py`) writes `jersey_candidates.json` per tracklet; the
lab shows them in the pitch markers (fainter = read automatically) and the Selected person panel
lets you set a number, mark "No number" or go back to the reading. Corrections live in the review
as `shirt_numbers` [{track_id, number | null}], sent only once set (older gateways refuse the key).
"Read shirt numbers" queues a `shirt-numbers` child run (gateway `read-shirt-numbers`). Agent-
labelled benchmark, not owner-reviewed: 16/32 right on NL, 5/12 held out on RCW, no wrong numbers;
the old reader read none. Numbers are per tracked stretch (median 6 s), so at any moment only some
players carry one. Gotcha: `useLabData.body` whitelists review fields; a new field must be added
there or it is silently dropped on save.

## Overnight three-match run: lessons (27 November 2026)

- A full Veo match is analysed as consecutive windows of at most 10 min covering each of Veo's
  `halves` (worker and gateway cap one analysis at 600 s). Veo can list a fragment before the real
  first half (261116 RMC: 0:00-3:47); the pre-analysis plan now skips listed halves under 5 min.
- The helper cuts a window at ~0.3x real time from a saved match: the capture container is held
  to 1.5 CPUs. The same `_cut` code in a one-off container of the capture image with 6 CPUs takes
  ~2 min per 10-min window. Downloading the full match first (~20 MB/s) avoids Veo range reads.
- Remembered kits: the page asked the 6 most recent runs; with many windows those were other
  matches, and derived runs (shirt numbers) had no title. Same-match runs now come first and a
  derived run takes its source run's title (`relatedRuns.ts`).
- Low sun, thin figures: the torso colour of a distant referee can read as the grass behind him
  (261109: [98,109,149]), and the referee label then learned a second, grass-coloured "shade", so
  grassy readings became referees (up to 12 per frame). A referee's dark kit has no colourful
  shade now, and a track's overall verdict never makes someone referee or keeper at a moment the
  one-referee rule left unassigned (`LabVideo.tsx overlayAt`). Choose label tracks whose median
  colour is the kit, not grass: check `colour_lab` medians before labelling.
- Sunlit yellow reads near white (261116 RCW: [244,129,131]) and is achromatic, so it never
  decides by colour; the yellow seen further away sits within matching range of RMC's orange.
  Colour alone cannot separate them there; needs a worker-side change (torso pixels without grass
  and highlights) and a re-run.
- Navy adults (coaches in coats) match a pale blue kit with navy shorts: colourful kits weigh
  lightness at 0.25 so sun and shade stay one kit. Most remaining "sideline leaks" are these and
  substitutes at the far end in team kit.
- `playShare` counts spectators behind a rail that the follow-cam keeps in the middle of the view
  (261116: automatic outline right on the atlas and frames, but 54% share).
- Validation: `frontend/scripts/lab-run-summary.mjs` (what the lab shows per run) and the
  worker's lighting benchmark with assistant audits (`runtime/overnight-pre-v1`, splits: eagles
  development, rmc withheld).

## Finished runs archived on the MacBook share (spec 780, 27 November 2026)

- `worker archive-runs RUNTIME ~/Football-Analytics-Share [--days 7] [--apply]` (dry run by
  default) moves finished run families verified by SHA-256 and leaves `runtime/archived/<id>.json`.
  The gateway (`FM_GW_ANALYTICS_ARCHIVE_DIR`, overlay `compose.analytics-archive.yaml`) and the
  worker (`--archive-root`) read a recorded run from the archive; the runtime always wins.
- Gotchas found: Docker will not start a container whose bind source is missing (an unmounted
  `/Volumes/<share>` gives "mkdir ... permission denied"), so the share is mounted onto a local
  folder. `mount_smbfs -N` cannot use Finder's Keychain entry; NetFS can. Docker's VM keeps
  handles on files containers touched, so the mount reports busy and deleted files linger as
  `.smbdelete*` until released: use `diskutil unmount force` only with the gateway stopped.

## Storage looks after itself (spec 2270, 30 December 2026)

- Worker `housekeeping.py`, between jobs: tidies each finished run once (`runtime/storage-tidied.json`), moves finished families to the MacBook one at a time when two days old, and writes `runtime/storage.json`
  every ten minutes for the gateway. `samples/`, `published/` and training folders are out of its reach.
- To look at a run again from the start, `rm` its id from `storage-tidied.json`. `archive-runs` by hand still works.
- Changing files on the MacBook share from the MacBook itself makes the gateway answer 409 "not ready" for that run until its folder is listed inside the container.

## Stoke follow-up (27 November 2026): kits, pitch from goals, zoom, placement

- Kit matching must compare a reading with ALL kits and decide by colour only when the nearest is
  colourful: comparing with colourful kits only gave dark-kit players the nearest colourful kit.
  A colourless reading darker than a colourful kit keeps full lightness weight; a lighter one
  (sunlit, washed out) keeps 0.25. "Not a player" is never a colour that claims others.
- One dark team kit against a colourful one (Villa navy v Stoke stripes): dark shirts standing on
  the pitch go to the dark team unless a label or the look-alike model says referee/keeper.
- Worker torso colour: test turf per pixel at full resolution. The frame mask is 1/3 size and
  closed 5x5, which swallowed thin navy torsos on dark 3G (7217 of 47959 samples had no colour).
- Youth games inside bigger pitches: the painted lines can be the big pitch's (Stoke: 9v9 goals on
  the full pitch's penalty-box lines, cones for touchlines). The goals belong to the game:
  `goalPitch` (equal halves, equal width either side of the goals, format shape from the title's
  age group). Side-on goals: the worker's "posts" are front and back of the frame, not two posts,
  so post orientation is not a usable check. Searching goal candidate pairs by play held just
  picks the widest spare goals; only the worker's chosen pair is used, gated by play held.
- Spectators crowd one touchline, so widen a pitch from play only when it spills past both.
- Detector: close far players merge into one box (two kits). A 2x zoom on crowded spots splits
  them for about 2.5x detection time; crops find flat disc cones as balls, so balls stay full-frame.
- Placement: finished runs already record where each stage ran (summary `execution`,
  `detection_sharing`, model device/compute_units, render encoder); live jobs only have the mode
  they started with (gateway job view `execution`, `reid_backend`).
- Do not derive a halfway line from an outline's shape on the level ground: a low camera stretches
  the far side so much that the minimum-area rectangle's long side is the depth direction (tried
  27 Nov 2026, rolled back). Check any pitch line drawn on the atlas image, not by an area ratio.

## Pitch analytics tags (27 November 2026)

Hudl-style tags read from the live 2D pitch (`videoLab/analyticsTags.ts`, scored by
`frontend/scripts/score-analytics-tags.mjs`). Learned on Stoke 92908cc3 against Hudl's tags:
- Hudl event tags (throw, goal kick, corner, free kick, chance, on target, cross, penalty area entry)
  are fixed-length clips (15/20/25/30 s) that start before the event: all five Stoke throw clips
  start exactly 5.0 s before the ball comes back in. Possession, third entries and out-of-play are
  true spans that start at the event. Score clips by overlap, spans by start time.
- A panning camera rarely shows the ball leave. Stoppages show as outfield players standing (median
  speed 0.9 m/s in Hudl's out-of-play vs 2.1 m/s in play) and the ball resting; keepers stand
  anyway, so leave them out of that measure.
- A ball held overhead projects metres off its ground spot (near-side throws looked like free kicks
  9 m in); the holder's feet place it. The far half is approximate, so a ball seen beyond a line is
  better evidence than where it is next seen.
- Veo windows (no keeper labels) transfer only out-of-play; restarts and goals fail there mostly
  because the detector sees no ball while it is in someone's hands or off screen.
- Ball detection is not the cheap lever it looks like (27 November 2026). A 2x ball zoom where the
  players are finds a ball in more Veo frames (138 -> 171 of 300), but the pitch analytics tags got
  no better (Veo) or worse (Stoke: cones and heads join the ball path). Dropping boxes that stay on
  one ground spot removes the real ball at set pieces. Worker branch `codex/ball-recovery` keeps the
  opt-in zoom and its numbers; the next step is a ball model trained on labelled crops.
- Ball training (spec 790): crops for labelling must take the frame whose decoded timestamp the
  detector stamped (`CAP_PROP_POS_MSEC`); the 261108 Stoke clip's timestamps are not a fixed rate,
  so seeking by time x fps put the box beside the object. Only human-reviewed ball labels train;
  evaluation holds out a whole match, never neighbouring frames.

Spec 800 (pitch markers on the video, 27 November 2026): `pitch_keyframes` on a run with registered
atlas poses are reference points on the ground (image point -> world ray through that moment's
pose), not shapes carried by `camera_motion.json`. Each mark is fitted through its own points (ray ->
normalised pitch, one shared chart so fits blend) and the pitch blends by time between marks; they
override the atlas outline, reviewed corners and halfway line for drawing, "on the pitch", metres
and the live 2D pitch. Gotchas: a reviewed atlas can have no `corners` (92908cc3: a 6-point outline +
halfway), so the editor takes corners from the outline's level-ground rectangle (`levelPitch`, the
same reading the live 2D pitch uses). Reviewed corners and halfway ends can lie behind the camera
for a given frame; project them per point, never as a set. The gateway needs four correspondences
per mark, so an all-off-screen mark keeps the nearest guessed points.
Spec 800 follow-up (penalty boxes): box sizes per format are the FA metric guide's (adult: Law 1),
chosen by the nearest format length. A mark must contain four points with no three on one pitch line
(`fixesPitch`): two corners plus a box's goal-line end are collinear on the goal line, and such a mark
made the fit swing (Stoke harness: tags 132 -> 16). On an atlas run, marks the atlas cannot use place
nothing (`usableMarks`); never let them fall back to the camera-motion carry.

## MacBook runs, indoor courts, deleting runs (28 November 2026)

- A Remote job is one SSH call. Progress reaches the mini only as exact `fva-progress <0..1>`
  lines on the node's stderr; everything else on stderr is dropped (it holds library warnings and
  paths). Upload and download are not counted.
- Shirt numbers always run on the mini: only it has `models/jersey.json`. A Remote shirt-number
  child used to fail on the MacBook as ConnectionError.
- The surface finder (`pitch_boundary.propose_boundary`) knew only green turf, so an indoor court
  (261122 Wolves, blue floor) never started a panorama. With no green it now uses the dominant
  coloured floor low in the frame. Gotcha: the worker's automatic team step still finds no
  evidence there (all detections "unknown"); lab kit labels work.
- A finished build with no panorama keeps `camera_tracking.panorama.reason` in the summary; the
  panel shows it. Without it the panel looked as if the button did nothing.
- Deleting a run (gateway `video_analytics_delete.py`) takes its derived runs, keeps labels in
  `kept-learning/<id>/`, never touches training stores or samples, and refuses while a Training
  ball-crop request on the run is unfinished. Decision D-061, owner decision 018.

## Camera and pitch: CPU or GPU (spec 850, 28 November 2026)

- Where the stage spends time (mini): outdoor 10-min window ~155 s, of which the bundle solve ~92 s
  (SIFT 52, brute-force matching 38, LM 19), motion ~33, panorama ~19. Indoor busy courts were held
  up by goal-post pairing (pure Python, GIL-bound); vectorised, identical output.
- Decoding is never the cost: OpenCV decodes a 4-min 720p60 clip in 3 s; VideoToolbox through ffmpeg
  is 13x slower because frames are copied back.
- GPU mode (PyTorch MPS): line filter and descriptor matching only. Metal compiles a graph per array
  shape: pad to fixed shapes or memory grows without bound (30 GB seen). `topk` is slow on Metal.
- The automatic outline fit was unstable (1e-4 grey-level noise moved it, IoU 0.21 on Stoke):
  random pair sampling for the centre circle. Fixed in spec 860 by a deterministic vote; stability
  over 16 accepted atlases 0.918 -> 0.996, CPU and GPU outlines now agree. Still a near-tie on RCW v
  Eagles (e1e0cf6c). To check an outline change, use the captured-input evaluation in spec 860:
  compare against accepted outlines and stability, and look at the atlas, not one run's IoU.


## Colourless kits decide by their learned spread (28 November 2026)

- 261122 U11 v Wolves (Game 4), indoors: Villa claret reads almost colourless in the worker's torso
  colour (median L 17, chroma 12) and Wolves white has none (L 165, chroma 9). Kits under chroma 15
  never decided, so a team stayed only on the tracklets you labelled; tracklets last a median 4.3 s
  and the tags were gone after the first pans (owner report). Measured on run ef10dd16 against an
  assistant audit of 423 people on 36 frames: outfield players right 16%, unassigned 80%.
- Now `learnKits` keeps each kit's spread (per channel, from your labelled players' readings) and a
  colourless TEAM kit decides by colour where the reading is within 3 of its own spreads, every other
  kit's range is 2 further away, and the other team's kit is known too. Colourful kits are unchanged,
  and referee/"not a player" kits still never decide by colour (black also fits coats). After: right
  98.2%, wrong 0.7% (window 1); second window b0546a36 right 96.6% with its 29 labels, and 95.9% with
  no labels and only the kits remembered from window 1 (same match title), so teaching transfers.
- A pale shade of a colourful kit never decides this way. First version did: on 261116 RCW v RMC (low
  sun) Kidderminster orange learned a near-white second shade [189,133,135] and sunlit RCW yellow reads
  near white too, so wrong players went 1 -> 7 of 46 on the frozen spec 760 audit. With the guard, the
  spec 760 audits of RCW v CG, RCW v RMC and the Veo trial score exactly as before (the old result
  folders under runtime/ still match those audits track for track; kept labels in kept-learning/).
- Off the known pitch a colourless kit never decides (same guard as the dark-team rule). Another match,
  261108 Stoke (Hudl, re-analysed locally from the stored clip; the old track numbers did not come back,
  so 11 labels from its first minute were made by the assistant as the owner would): outfield right
  86.1% -> 90.4%, wrong 0.5% -> 1.1%, spectators given a team 12.1% -> 12.6% (without the guard 17.8%:
  dark coats along the fence took our navy). Wolves with the guard: 97.8% / 95.9%; officials given a
  team 4.1% -> 1.0%.
- Gotcha: a derived run copies its parent's review only when it is created. An outline accepted on the
  parent later (e898f56e) never reached its shirt-number child (b0546a36), where the labels were made;
  without it the neighbouring court's players were shown and 18-35% of them took one of our teams.
  With that outline: 1%. Accept the outline on the run you label.
- Scoring: `frontend/scripts/export-lab-decisions.mjs <job> <out> [--no-labels] [--remember <job>]`
  writes what the lab shows; the audits are assistant visual audits (not owner ground truth).

## Ball path on low-scoring cameras; what limits the ball (28 November 2026)

- The detector's ball confidence depends on the camera: typical sighting 0.65-0.89 on the Veo and
  outdoor runs the path was tuned on, 0.45 on Hudl indoors (261122 Wolves). With a fixed bar the path
  kept 1 of 261 sightings in window b0546a36 (ball shown at 1 of 720 sampled moments). `trackBall` now
  lifts a run's scores so its typical sighting counts as 0.65 (never lowered, at most 1.6x), and
  restarting after a real gap (> 1.5 s unseen) costs 1.0 instead of 3.0. Wolves: shown 91 -> 161 of
  540 (window 1) and 1 -> 85 of 720 (window 2); 0 people/"other" crops added. Outdoor Stoke window
  (pitch-atlas-690-outdoor-v2) gains ~50 points, some of them flat orange disc cones (boxes ~1.8x
  wider than tall); a second outdoor match gains 44, nearly all the real ball.
- Training labels: a crop cannot show whether a ball is in play. On b0546a36 all 261 ball detections
  were labelled, 243 "Match ball", but 85 of those are one ball resting behind the goal for 45 s (a
  spare). Read the labels as "a football", not "the match ball"; motion and place decide which.
- The real limit is the detector (COCO "sports ball"): it finds the in-play ball in roughly 1 sampled
  frame in 6 on b0546a36, and checking 10 times a second (`refine-moments --whole-clip`) found a ball in
  40% of frames, the same rate as 3 times a second (6.6 min for 3 min of video). Continuous ball
  tracking needs a football-trained ball detector, not more path heuristics.

## Bird's-eye shows the goal contacts and marked corners (29 November 2026)

- The bird's-eye view draws the goal post feet (blue dots) and the marked pitch corners (green
  squares, so they do not read as the round boundary handles) through the same ground calibration
  as the boundary. A point above the camera's horizon has no ground position and is left out.
- What each one feeds (read from the code, 29 Nov): the bird's-eye calibration is confirmed corners
  first, then the camera's level horizon, then the goal contacts only as a last resort (a camera
  that never pans). Corrected goal contacts are saved (`goal_posts`); since spec 1060 (4 Dec) checked ones build the goal outline (section below). Before that nothing else read them:
  the outline from the goals is built by the worker from its own detections. Confirmed corners
  replace the boundary for metres, the pitch map and player positions, but the boundary stays as
  drawn, so the two can disagree with no warning.
- Corner and goal fits put the near touchline at y=0 (metres need near-left at the origin), which
  drew it at the top while the camera-level plan has the far touchline at the top, so ticking the
  corner confirmation flipped the view. Fixed 29 Nov: the review turns those fits far side up for
  display only (`farSideUp` in atlasGeometry.ts). Never pass its result to metres.

## Set up teams in the Training tab (spec 890, 29 November 2026)

**24 December 2026:** the Analysis tab's Set up teams panel and every look-alike group button were removed (owner). In
`propagateTeams`, once anyone with separate views is labelled, a person with views is compared with labelled people only and the
group label is never read, so on current runs the buttons did nothing. Saved `group_labels` still load, save and count on runs with
no labelled people: do not drop the field. The groups remain as a filter in Training's people list. The Prepared sample box went too;
`/samples` is still read for run names, lengths and offsets.

Owner: select individual players, referees and sideline people and say who they are, so the lab
learns this match and future ones. Look-alike groups mix kits (RCW v Leamington 90ea45a0: group 1
held a black referee, coats and a dark player), so most stayed "Mixed / leave".
- Training tab, Set up teams: pick a run with `track_appearance.json`, every tracked person as a
  picture, select one or many (Shift-click range), label Our/Opponent player or goalkeeper, Referee,
  Sideline (role `other`), or clear. Same review as the Analysis tab (no gateway or worker change).
- Rings come from `decisions.labTeams` (also used by `labPredictions`), so a call shown in Training is
  the call on the video. `labPlace` (camera, boundaries, off-pitch people) depends on the pitch, not
  on labels, and is kept between label changes.
- "Train" is honest wording: no network is retrained. Labels re-decide this match by kit colour and
  look-alikes, every window of the same match reuses every kit, and later matches sharing a club name
  reuse only our team's player and keeper kits (`rememberKits`, unchanged). Owner decision 021
  (29 Nov): keep team kits only; referee kits and player names never carry to other matches.
- Gotcha (real data): spectators stand still, so their tracks are the longest of all. Ordering by
  time on screen alone put 60 off-pitch people first on 90ea45a0; people on the pitch now come first.
- Gotcha: React Router builds a functional `setSearchParams` update from the params of the last
  render, so two quick updates (a tab click, then a run written to the link by an effect) undo each
  other; the page snapped back to Analysis under test load. The shared run lives in page state; the
  link only names it (`?run=`), and is never written back.
- `useReview` now sends a change still waiting when its panel closes (tab or run switch), chained
  after any save on its way; opening that run again waits for it. Before, the 1.2 s timer was cleared
  on close and the last change was lost.
- Checked in the browser against the real runs through a read-only harness (saves kept in memory,
  POST refused): labelling, Shift-click, switching tabs straight after a label (saved, revision
  followed, no conflict), 375 px with no sideways scroll. Not checked on the owner's hosted page.

## Match moments aligned with Veo's events (spec 900, 29 November 2026)

- Veo's team events are the reference for "moments" (the match page's Team events; Veo's highlights
  are the same shots and goals). Their semantics, read off RCW vs Leamington: OUT OF PLAY is when
  the ball crosses a line and its side is the team that put it out; the restart that follows (goal
  kick, corner, throw-in, kick-off) is the other team's; a goal is SHOT then GOAL 0.4-1.5 s later,
  then a kick-off by the conceding team 14-60 s later; Veo logs only about half the throw-ins it
  shows; the first-half kick-off is logged twice (both teams), the second half's not at all.
- Today's pitch-read analytics tags cannot align on a rebuilt camera: on the 3-min Leamington run
  they put the ball up to 79 m across a 47 m pitch (precision 0.20 against Veo). On whole-pitch
  runs Veo's geometry fixes that; the worker's `match_moments.py` (spec 900) reads every player, the
  ball and Veo's camera path and is trained on Veo's events.
- The follow-cam's ball detections include spare balls and cones along the far touchline in most
  steps; a greedy nearest-to-the-aim pick jumped 40 m to them whenever the real ball was unseen.
  A best-path (Viterbi) ball with a 28 m/s jump limit and a spare mask fixed it (+0.04 F1).
- The ball matters most (dropping ball features: F1 0.64 -> 0.49); Veo's camera path alone gets
  0.44 on event type (no team). A dense play-state teacher derived from Veo's event pairs
  (out-of-play to restart, goal to kick-off) gave +0.03; its own held-out AUC is 0.93.
- The remaining errors are definitional, not structural: false shots sit on Veo out-of-plays
  (shots going wide), false goal kicks on kick-offs, false throw-ins on corners. Rules fixed the
  last two and the "goal without a kick-off"; gating events by the play state made it worse.
- Gotcha (spec 880 cut, found here): a whole-pitch window starting at frame 22328 or 72258 came out
  starting at 0.033 s; OpenCV still reads frame 0 at 0 ms but FFmpeg seeks and the browser place it
  a frame later, so the worker's camera check compared the wrong pair (median 3.1 px, worst 21.8).
  Fixed in the helper (app cfe8a78) and refused by the worker (2864848).
- Denser ball detection helps as training data, not at run time: running on the 10/s ball scored
  no better, but training on each window twice (sampled and 10/s ball) and running on the sampled
  ball lifted held-out alignment to 0.754 / 0.726 (v2). A model records its feature list and refuses
  to load under a different one, so feature changes ship with a retrained model.
- Gotcha (first app-cut whole-pitch window, job 53b97e88): the capture container's FFmpeg leaves the
  last frame of a passthrough cut without a duration, so the clip lasts frames - 1 frame times and
  the engine's frames / duration rate reads 29.976 for 29.970. Frame times come from the decoder,
  so only whole_pitch's rate check used it; it now accepts either duration (worker 3ba9b5e).
- On another match (TFA Lions, 3 min) v2 scored F1 0.20 / 0.10: trained on one match it had learnt
  that match. Veo's calibration differs per match (TFA: 53.8 m wide and offset) and kit colours shift
  with light. Randomised copies in training (pitch shifted/stretched, kits hidden; v3) lifted it to
  0.50 / 0.50 for 0.02 on Leamington. More matches are still needed before trusting it elsewhere.

- Four matches (decision 022, v4, 30 Nov): trained on the other three, each away match scores
  0.40-0.45 with team (v3 0.08-0.30). Gotchas found there: (1) Veo's pitch size can be far off: RCW
  vs Kidderminster CG is set to 40 x 26 m on a 9v9 pitch, so every Veo metre is half size; Veo's
  camera height (`view.camera_m`, 2.3 m there, 4.2-4.9 m elsewhere) gives it away and `veo_scale`
  rescales to a 4.5 m mast. (2) White or dark kits learn no colour (TFA Lions): their players are
  "no kit", so the model treats anyone on the pitch with no kit as the other side, and the end a
  team defends comes from who is goal-side of the ball, not from the rearmost players. (3) A keeper
  in a loud colour (Kidderminster's pink) can take the second kit; a colour on under 15% of the
  colourful samples is no kit. (4) Parents and subs along the far touchline stand inside Veo's
  pitch: people within 3 m of a touchline for 90% of 30 s+ are left out. (5) The live worker has
  no taught kit, and 2-means put the other team first in 8 of 23 windows: kits are ordered by the
  model's training colour (RCW yellow). (6) Matches share the source clock: pool scores across
  matches only after moving each onto its own stretch of time.
- v5 (same day): (7) low sun splits one kit in two (SBITC: RCW's amber lime in the sun, their sky
  blue white), so kit votes near the goals can reverse a window's ends; a kick-off line-up (each
  team in its own half, Veo's camera on the centre) is the plainest end signal and was right in
  all 12 windows that had one. (8) Spectators also stand several metres inside Veo's touchline:
  standing still near a touchline for a minute marks them. Ends then right in 23 of 23 windows.
- More matches (decision 025, 1 Dec): (9) a line of people can stand far inside Veo's touchline
  and still move about. RCW v NL: half of all person samples in one 5 m band 5 to 9 m inside the
  far line (4-6x the middle's density, dark, half the speed of play), beyond both touchline rules.
  It took the other side's kit (80% of people read as theirs) and reversed four of six windows'
  ends. Worker 9a39e33 `crowd_line()` (a quarter of the samples at 4x the middle's density in the
  outer 35%) leaves out tracks with half their samples in the band; it fired on no other match.
  (10) Which team is Veo's "own" differs by match (an away kit, NL's own matches): a model-free
  check is the kit of the person nearest the ball at Veo's set pieces (72-100% on matches known
  right). Ends against Veo's goal kicks and corners (goal kick at the end its side defends) give a
  per-window truth for the end vote.

- Eighteen matches (v8 then v9, 2 December). (11) WRONG AS FIRST WRITTEN ("more matches stopped
  helping; the inputs set the ceiling"). The cause was training length: `Spotter.train` runs a
  fixed number of optimiser steps (`--epochs`, default 300) of eight chunks each, whatever the
  data size, so 18 matches got half a pass (541 steps make one). A model that scores the same on its own training
  matches as on unseen ones is under-fitted, not at a ceiling: check the fit on training clips
  before blaming the inputs. 4,000 steps took unseen 4-minute clips from 0.636 / 0.522 to
  0.734 / 0.632 (v5 0.618 / 0.498); 10,000 steps and a wider network add nothing. When the data
  grows, the steps must grow with it: since worker c0cf542 training with no `--epochs` takes
  about eight passes over its data (`training_steps`), and a model records its `steps`.
  Also: a fold evaluation in the scratch only centres the inputs when `NORM` is set; the first
  "v8 recipe" folds ran plain by mistake. (12) Judge on clips cut as live
  runs are (kits, ends and centring from the clip alone, no half times): whole-window scores
  flatter a model. (13) Two six-net runs of one recipe tune different thresholds (GOAL 0.35 and
  0.6); tune on both sets' unseen predictions together. (14) Kits close in colour (Bolehall)
  leave a match's team labels weak whichever way its sides are set, and one window of a match
  can learn the two kits the other way round (`kit_flip.py` in the scratch); leave that window
  out of training. (15) Ends on short clips (worker e02ac2d, 2 December): a 3 to 4 minute clip
  often has no kick-off line-up, and where the players stand put the end wrong on 36 of 190
  unseen four-minute clips (the team flips for the whole clip). The trained model knows better:
  read the clip from both ends and keep the end at which it names the teams more surely (175 of
  190 with a line-up first; its summed event scores are no guide, 119). `choose_end` does this
  when spotting. (16) Training still takes each window's end from the same rule, and in 16 of
  107 whole training windows that end is against Veo's own goal kicks and corners for the half
  (even a kick-off line-up reads the other way through Bournville's second half). Training on
  Veo's end there looked plainly right (unseen models agree with Veo's teams best at that end)
  and made unseen clips worse (0.712 / 0.603 against 0.732 / 0.650): a diagnosis is not a
  result until the folds say so. The change is kept on a worker branch, unmerged. Leaving
  those windows out of training is no better (0.721 / 0.649; the seven unreliable-kit windows
  only, 0.723 / 0.647): fewer windows cost the kind score and the team score stays put.
  (17) Kits (worker 761eba0, 3 December): two people in one loud colour who stay on the pitch
  all match (officials, NL v Sutton United Pumas) carry enough samples to take a kit in the
  2-means, and both teams then share the other kit. A kit needs three people on the pitch at
  once (90th centile of tracks present together); a mean does not work, a real kit read thinly
  averages under three (Wolves in purple). (18) Two fold runs of one recipe differ by about 0.015
  pooled and up to 0.04 on one match: judge a small change with one saved model on the same
  unseen clips before and after, not by a second fold run. (19) Bolehall (1) and Kidderminster
  RMC read badly for the team because of the pictures themselves: Bolehall (1) is a shirt
  clash (both in yellow shirts, the shorts differ); in Kidderminster RMC low sun burns orange
  and yellow shirts out to near white on the panorama. Look at a still before working on a
  match's kits: it took one frame each to see this.
- Gotcha, live for three days (2 December): the Split merge (`distributed.REVIEW_FILES`) lists
  the files the review step may add. Spec 930 made the review write `identities.json` and did
  not add it there, so every new analysis in Split mode failed with "Review changed unrelated
  artifact"; the fake review in the merge's tests wrote only the old files, so the suite stayed
  green. The test now runs the real review step through the merge. A new file from any stage
  must be added to the merge of every mode that runs that stage elsewhere.
- Gotcha: the worker records only an error's type. To read a live failure, run the failed stage
  again from the job's `analysis-base` into a scratch folder with the same arguments (the job is
  only read). That found the Split failure in two runs.
- Remote and match moments (worker 787e1eb, 2 December): the MacBook holds no moments model
  and is not given one. For a Remote whole-pitch run the mini spots the moments on the result
  that comes back, before publishing it (`RemoteNode.job(..., moments=)` calls
  `veo_pitch.add_moments`). Anything else only the mini can add to a Remote result belongs in
  that same `finish` step, so the result is still published once.
- Gotcha: player view metadata (`track_appearance.json`, `track_views.jsonl`) is bounded at
  64 MB by the worker and by the gateway. A view is 512 numbers, about 3,850 bytes, so six views
  a tracklet pass the bound at about 16,600 views: a busy 8 to 10 minute window (4,000 to 6,000
  tracklets) failed the whole analysis in the review step, on either Mac. The worker now lowers
  the views a track keeps until the file fits (`appearance.view_cap`;
  `review_preparation.views_per_track` in the summary, 6 on an ordinary run). This was first
  read as "fails on This Mac, completes through the MacBook": it was the match, not the Mac.
- Gotcha: a job that fails on the MacBook node reads on the mini as `ConnectionError` whatever
  went wrong there (the node task exits non-zero and keeps no traceback). Solihull CB (2)'s
  "connection" failures 70 to 80 minutes in were most likely the review bound above. To read a
  node failure, run the same stage on the mini from the same inputs.
- Not looked at: why a 9 minute follow-cam window has 4,000 to 6,000 tracklets for about 20
  people; `team_assignments.json` reaches 44 to 49 MB on those windows and has no bound.
- The MacBook (18 GB) holds three analyses at once; six filled its swap and windows passed the
  node's three hour bound.

- Parity round (spec 1200, 12 December 2026): nothing beat v9 beyond the 0.015 fold noise. Two
  more team-event matches +0.010 kind; ball path changes (hidden ball carried by the nearest
  player; fainter and off-aim sightings) within noise; 7 Veo highlight-only matches (SHOT and
  GOAL labels only, other kinds masked) changed nothing, shots included. Veo's AI highlights are
  exact: event = highlight start + 15.45 s, one to one with team SHOT and GOAL events. Most
  highlight-only matches (29 of 36) have no whole-pitch video on Veo, so they cannot be analysed.

## Pitch calibration on whole-pitch Veo runs (spec 910, 29 November 2026)

- Veo's calibration still needs adjusting (owner: "manual adjustment is always needed"). On RCW vs
  Leamington the goals stand about a metre outside Veo's goal lines; a youth game is often laid
  inside a bigger painted pitch. So whole-pitch runs keep every calibration tool.
- `panorama_view.mp4` is the atlas: equirectangular round Veo's camera (`veo_view.py`), so a view
  fraction is a ray `[sin t, tan phi, cos t]` (the stitched atlas stores `tan phi` directly: the only
  difference). Rays meet Veo's ground in closed form (`veoAtlas.ts` `veoWorld`), and each follow-cam
  frame's ray pose is Veo's ground homography composed with that. Nothing is fitted or rebuilt.
- Gotcha: Veo's camera is about 3 m behind the near touchline, so the near touchline is a deep U in
  the view and leaves its bottom in front of the camera; the near end of the halfway line (pitch
  y = 0) is outside the view (Leamington row 1174 of 1128). The gateway refuses review points outside
  the picture, so the proposed halfway end is pulled in along the line (under a metre). The bird's-eye
  has a black notch there.
- The still for the editor and bird's-eye is read in the browser from `panorama_view.mp4` (canvas,
  object URL); nothing is stored. A pitch calibration on these runs binds to
  `summary.veo_calibration.panorama_sha256` (gateway accepts it only with `veo_geometry.json`).
- Corrections: confirmed corners or follow-cam marks replace Veo's metres (owner decision 023,
  provisional), for follow-cam people through the frame pose and for `pitch_tracks.json` (Veo's
  metres) through the same ray fit. Ball tracking and pitch-read analytics tags on these runs keep
  their spec 880 behaviour.
- The calibration picture zooms (1x-8x) inside a scrolling frame: pointer mapping needs no change
  because the handle layers read the SVG's on-screen box; handle sizes and arrow-key steps are divided
  by the zoom. A pan starts only after 4 px so clicks and edge double-clicks still reach the layers.


## Run labels: whole pitch or follow-cam only (29 November 2026)

- A run is whole-pitch when it has both `veo_geometry.json` and `pitch_tracks.json` (the page's
  `wholePitch`); the Follow-cam / Whole pitch toggle also needs `panorama_view.mp4` and a geometry
  file that validates. The run list and a note above the video now say which a Veo run is.
- Gotcha: `veo_tags.json` does not mark a Veo run; Hudl runs write the same file. The gateway names
  imported samples `<source>-<job id>` (`video_analytics_veo.py`), so a `veo-` sample id is the Veo
  test. Published scratch runs (`veo-leamington-whole-w1`) keep it too.
- Gotcha: the picker's Whole pitch tick resets to its default on every page load and when the
  Analysis tab unmounts (Training and back). While the default was unticked, NL vs Boldmere (29 Nov)
  went out twice without it and read as "the toggle disappeared"; the default is now ticked (D-063). How to tell after the fact: the helper's ticket folder
  (`/data/.veo-account/analysis/<ticket>` in the capture container) has `panorama.mp4` and
  `veo_camera.json` only for whole-pitch cuts, and the sample record carries `veo_calibration`.

## People, not tracklets (spec 930, 29 November 2026)

- A tracklet is not a person. The 3-per-second tracker hands a track to someone else when two
  people cross: on NL vs Boldmere dca3fdc1, 7 of the 8 tracks whose look changed most mid-track
  were two people (referee then our player, a hooded spectator then a player). A label on such a
  track tags both; three of the owner's 27 non-sideline labels sat on one.
- The worker writes `identities.json` in review preparation: each tracklet cut where the mean
  look before and after a point differs by 0.55 (cosine distance of SportsReID embeddings; real
  jumps score 0.63-0.90, one boy walking from sun into shade 0.62, the median track 0.26), and
  pieces joined when the looks differ by at most 0.25, the second starts within 4 s where the
  first could have reached, and they never overlap in time.
- Looks barely separate team-mates (same-person pairs pass 0.25 84% of the time, different
  people in one kit 18%, across kits 4%). So a person is reliable for team and role, and for
  one body only as far as the pieces are continuous. Do not present a join across a gap as the
  same child.
- Shirt colour cannot tell a blue coat from a blue kit: held out by track, torso colour got 65%
  of labelled people right. Substitutes in full kit on the touchline look like players to any
  appearance model; only place (or a label) tells them apart.
- The lab decides on people by re-keying rows: `identityLayer.rekeyRows` replaces a row's track
  id with `IDENTITY_KEY + person id`, the existing kit timeline runs unchanged on those, and
  `identityTimeline` answers by (track, moment). Anything new that reads `timeline.at` gets
  people for free; anything that keys by track id alone (shirt numbers, review identities,
  appearance thumbs) still means the tracklet.
- Gotcha: a label's moment lives in the review's own `label_moments` field, not in the label.
  The gateway forbids unknown keys, and an existing test pins the label's exact shape; a moment
  inside the label would have failed every save against an older gateway.
- Gotcha: the camera step between samples (a third of a second apart) fails on fast pans with
  ORB alone (27 of 719 steps on dca3fdc1); sparse flow recovers all but 3. A join never crosses
  an unmeasured step.
- Gotcha (pitch tracker, found while measuring): `PitchTracker` takes velocity from raw
  position differences, so more frames a second make it worse. Do not raise the whole-pitch
  sample rate before replacing it.
- Sample rate (spec 2650, 2 January 2027): 5 and 10 fps measured on three whole-pitch Veo parts. 5 fps takes
  about 1.2x the time, 10 fps 2x; the drawn ball does not improve; tracks break up much less; at 10 fps the moments
  model finds about twice the fouls (tuned on 3 fps samples). Ball chains take the same time at any rate.
- Checking a change: `frontend/scripts/export-lab-decisions.mjs` reads `identities.json` from
  the job's result (`--no-people` gives the old decisions on the same run).
- Whole-pitch runs (29 Nov 2026): `KalmanTracker` replaced `PitchTracker` for people; TFA Lions
  3 min, pitch tracks 548 -> 145. The lab joins follow-cam people through pitch tracks
  (`joinByPitchTracks`) and calls people who stay beyond the lines sideline (`sidelineByPitch`).
  A pitch track can pass between team-mates who cross: right for the team, not proof of the child.
- Gotcha (tracker): naming a track only from its third sighting loses the first two samples of
  every player in every window (an existing whole-pitch test caught it). Tracks are named at
  once; `whole_pitch` drops those the tracker never confirmed.
- Gotcha (ball, tried and reverted): removing spare balls changes the best path elsewhere. With
  the spares gone the path stopped picking up short real stretches (it pays a break cost per
  stretch). Score any ball-path change on the labelled frames, not by the spares it removes.

## The match ball from ball chains (spec 940, 1 December 2026)

- The ball was rarely missed; the wrong ball was taken. On NL vs Boldmere the old marker was on a
  spare by the bags, a ball beyond the fence, a cone or a training ball at about a third of the
  moments looked at. A path rule that knows nothing of people or the pitch cannot tell them apart.
- `ball_chains.json` (worker `ball_chains.py`): about 8 searches a second, the ball model from 0.15
  and COCO from its usual 0.5, linked into chains with the camera's movement taken out. Points are
  `[time_s, cx, cy, w, h, score, steady x, steady y]`, fractions of the picture.
- `ballChains.ts` chooses the match ball: it moves, players are beside it, it is on the pitch, it
  is not on a body, it is round if it never moves, and it is one ball at a time. `labBall` takes
  chains when a run has them; `scripts/lab-ball-path.mjs <job> <out>` writes the path at every
  sighting with each chain's reading (why it was or was not taken).
- Gotchas, each measured: COCO under 0.5 is disc cones (and a cone is flat: 1.36-1.52 wide for
  tall against 0.86-1.25 for a resting ball). A chain can hop between two resting spares when one
  flickers, so "moved" must discount one jump. The drawn outline is rough and reads a ball in
  front of the camera as outside: far side only, four in five sightings. The pitch measure is
  least exact at the far touchline: a ball players are on there is kept.
- A result folder published twice lists its own old manifest as a file, and every later stage
  refuses it: remove `manifest.json` before `publish` when adding a file to a finished result.
- Scoring a ball change: `~/Football-Memories-Workspace/research/Football-Ball-Model/eval/{rcw,stoke,wolves}` labelled frames; the
  research files and by-eye lists are scratch only (footage of children is never committed).

## Ball chains on Hudl footage: camera step, zoom, spares (spec 960, 3 December 2026)

- Chains take the camera step from optical flow (`flow_between`, then `step_between`), reduced to
  a turn, zoom and shift. Matched detail (`CameraMotion`) loses the step where players and long
  shadows hold most of the strong detail (inlier share 0.38 to 0.5 in a low sun): 15 of 1,966
  searched frames on U11 v Sheffield Wednesday, 15 of 1,797 on NL v Boldmere, 7 of 1,349 on
  Wolves. Each loss ended every chain and the Lab never joins a ball across shots.
- Gotcha: steady places are in the scale of the shot's first frame. In one long shot the camera's
  zoom since then is anything from 0.39 to 2.7 (measured), so a distance between steady places is
  not a distance in the picture. Each chain lists `zoom` (one number a point) and `ballChains.ts`
  multiplies by it (`apart`). No single set of coordinates can do this: a place that stays put
  while the scale changes cannot also be in the scale of the moment. Older files have no `zoom`
  and read as before; frequent false cuts used to hide the problem by resetting the scale.
- Gotcha: a ball resting beside a player reads like a ball waiting for a restart. Spare balls
  beside a goal with the keeper near them were followed for seconds. Two rules: a rest counts only
  where a player is by the ball during it or at the sighting either side (a chain can hop onto a
  spare while the ball is hidden), and a ball that never moves while another ball is played by
  players is a spare for as long as it lies there. Spares a keeper kicks about still read as play.
- Gotcha: agreement with Hudl's tags can fall when the ball gets more correct. Two of the app's
  out-of-play spans on the reference run matched Hudl's only because the path sat on something
  off the pitch. Judge a ball change on the ball (labelled frames, sightings looked at), and read
  the tag score beside it.
- Scoring several linking or choosing variants: search the clip once, keep the detector's balls
  and the camera steps for every searched frame, and link offline. The detector is not exactly
  repeatable run to run (boxes differ in the fourth decimal), so two separate searches are not a
  paired comparison. `score_path.py` scores only labelled frames that fall on a searched frame
  (half of them at 7.5 searches a second). The RCW v CG and Stoke labelled sets have no clip any
  more (their runs went with the archive on 28 November); Wolves is the one left.
- Not fixed: in a low sun the ball model returns nothing for a ball at a player's feet (2x zoom,
  CLAHE and gamma find nothing more). That needs labels on balls the machine did not propose.

## Marking balls the detector missed (spec 970, 3 December 2026)

- Two kinds of ball labelling exist and they are different stores. **Ball crops** (spec 790,
  Training tab, `ball-sets/`): is this thing the detector called a ball the match ball. **Label
  frames** (spec 670, `/video-lab/labels`, `label-sets/`): boxes on whole frames, the only place
  a ball the machine never proposed can be marked. Spec 970 feeds the second from the Lab.
- "Mark missed balls" beside "Show ball" sends moments the ball path has no ball at
  (`missedBall.ts`: stretches of 1.5 s or more between sightings, a moment a second, ends
  inward, shortest stretches first, 60 a batch) as a `ball-frames` training request
  (`POST /training/ball-frames`). The worker cuts those frames of the run into
  `label-sets/<request id>/` with `kinds: ["ball"]`; the Label frames page then offers no Person
  tool. A finished request links to `/video-lab/labels?set=<id>`.
- The worker cuts **searched** frames (every fourth at 30 a second), not the frame nearest the
  time: only on a searched frame is "no ball" something the detector did, and only there do the
  run's chain sightings line up as proposals. So 60 times can give fewer frames.
- Chain sightings at 0.4 or more start drawn, like any proposal. They are mostly spare balls by
  the goals and the match ball in the air, but one box sometimes covers two spares lying
  together: the owner removes it. Confirming a frame with no box says no ball is in sight.
- The page cannot tell whether play was live at a missed moment, and the panel does not look
  before the first or after the last sighting.
- A later batch is `batchOf(moments, requests already sent for this run)`. The ball path moves
  when the pitch or teams are corrected, so a later batch can repeat a frame; a retrain should
  drop frames of one run at the same time.
- Labels made this way do nothing yet. The retrain is offline work in `~/Football-Memories-Workspace/research/Football-Ball-Model`
  and must be taught to read confirmed frames from `label-sets/*/labels.json`.
- Browser check without admin sign-in: the read-only harness answers the label-set and training
  routes from a scratch worker root (a real folder for the run holding a link to its `result`,
  because the worker refuses a run that is itself a link), and the worker's
  `training_requests.process_one` is run on that root by hand.

## The call on the video and its graphic (spec 980, 3 December 2026)

- The per-team split already existed wherever people carry team labels: the pitch reader gives
  a pass, chance, restart, entry and possession the team of the labelled player on the ball.
  Measured: U11 v Sheffield Wednesday 5e5ebc6e 77 of 86 tags carry a team (the other 9 are out
  of play and contested, which belong to neither side); NL v Boldmere 75 of 86. A run with no
  team on anything is a run with no labels (or, for match moments, no kit taught), not a fault
  in the tags. Match moments now also take their teams from the opponent's kit when it is the
  only one taught (`ourKitIndex`).
- Tags carry optional detail for drawing (`TagDetail` in `analyticsTags.ts`): receiver and
  metres on a pass or cross, who is on the ball through a possession (`carriers`), ball speed
  on a chance, zone and attacking direction on an entry. Ids, times, types and teams are
  unchanged: `score-analytics-tags.mjs` gives byte-identical output before and after.
- One call at a time (`liveCalls.ts`): tags overlap (a pass inside a possession, an entry as
  the pass arrives), so the video shows the most telling one in force by a fixed rank. The
  club's pill is chosen like for like: Hudl's event tags are 15 to 30 s clips with a lead-in,
  and by rank alone one of them hides whose possession Hudl has for most of a match.
- Gotcha: a zone drawn on the pitch must be sized and placed by what the camera sees, not in
  metres at the zone's middle. On a touchline follow-cam the middle of a third is often off the
  picture or a few metres from the lens, where a 6 m chevron is hundreds of pixels and
  distorted. `zoneOf` (`analyticsGraphic.ts`) finds the visible part of the zone on a grid and
  sizes chevrons by the on-screen length of a metre there.
- The pitch-to-image map for drawing is recovered from `PitchSource.project` samples
  (`pitchToImage`: a homography fitted with `fitLandmarks`, checked by reprojection, cut at the
  camera plane). No second pitch model: the graphic uses the placement the tags were read with.
- An arrow or ring is drawn from the boxes at the playhead, so it follows the players as the
  camera moves; a player not in the picture gets no ring and the arrow is not drawn.
- Gotcha: the whole-pitch view is about 3.6 wide to 1 high. Anything stacked over it in the
  follow-cam's proportions hides half of it and sits on the video's controls. Its pills are a
  bar above the picture and its strap is at the top (`LivePillBar`, `LiveStrap`). Seen only on
  a real run; the unit tests had passed.
- Checking a Hudl pill on real tags without the helper: the desktop helper caches a match's
  detail at `data/.hudl-account/details/<sha256 of the match id>.json` (`moments`: `time_s`,
  `duration_s`, `category`). Only matches opened on this Mac are there (3 December: Wolves
  only). The helper's `/library` answers 403 to a request that is not the app's; leave it.
  The copy holds children's names: read it in scratch and delete it.
- Gotcha (7 December 2026): a whole-pitch Veo run lost its pass arrows and player rings. Its
  analytics came only from the match moments model (spec 900), whose events (shots, restarts,
  out of play, fouls) name no player, so only straps could be drawn; and the pitch reader was
  given no camera there, so it returned nothing. Whole pitch is ticked by default, so every new
  Veo run hit this. Fix: the reader runs on the follow-cam rows through the run's own placement
  (`veoView.source`, Veo's follow-cam calibration or your marks) and its passes, crosses and
  possessions join the model's events (`withReaderPlay`); the model keeps its own kinds alone.
  Wolves 5bd200ff: 18 passes and 21 possessions, arrow drawn in the follow-cam view. The
  whole-pitch view drew only straps at first; fixed the same day (next point).
- Whole-pitch view graphics (7 December 2026): each pitch marker linked to a follow-cam player
  stands in for that player (a box over its feet, 3.4 marker radii tall), so `sceneAt` rings and
  arrows the same tags there. Gotcha: `AnalyticsGraphic` was a fixed 16:9 layer; over the 3.8:1
  view it squashed every ring and arrow into the lower left. `fill` makes it take the picture's
  shape. Wolves 5bd200ff, every 2 s: whole view 104 calls, 17 arrows, 67 rings, 34 straps against
  follow-cam 104 / 16 / 68 / 34, and 4 Dec Leek Wotton (follow-cam) 115 / 23 / 66 / 39. No ball
  halo on the whole view: the Lab's chosen ball is a follow-cam point and the client has no
  pitch-to-view map.
- Pitch on the video and Hudl-style tags on whole-pitch runs (7 December 2026, owner after
  analysing 261122 RCW vs Leamington): "lost the ability to edit the boundary on the live video",
  the halfway line, and the bird's-eye; the Hudl-style analytics and their graphics missing.
  Causes: the pitch line editor ("Edit pitch on video") was kept off whole-pitch runs
  (`enabled: tools && !wholePitch`), and accepting the whole-pitch calibration hides the
  per-moment boundary panel (`!camera.panorama`), so nothing was left on the video; the bird's-eye
  drew the halfway line but never let it move; `withReaderPlay` kept only the reader's passes,
  crosses and possessions, dropping the thirds and box entries, chances and on-target; and the
  video's zone graphic had no placement there (`liveSource` null). Fixes: the editor works on Veo
  runs (`veoCamera` builds `lineMarkers` like `labCamera`; Veo's camera path pans enough for
  `levelGround`), the bird's-eye halfway ends are handles while "Edit halfway line" is open, the
  reader adds every kind the model never names, and graphics use `veoView.source` in
  `veoView.size` metres. Leamington 7be8e377: 79 pitch analytics (was 50), zones on the thirds.
  Gotcha: the per-moment boundary (`pitch_boundaries`) is ignored once marks or an accepted
  calibration place the pitch (`boundaryAt`), so the line editor is the live-video boundary there.

## Hudl runs: pitch from placed lines, carried by frame-to-frame motion (spec 950, 3 December 2026)

- A Hudl run takes the follow-cam route (atlas, one pose a frame, one painted-lines outline). It
  does not expect a whole-pitch view, but its camera model does not fit Hudl's picture: a panned
  view of a stitched wide picture, not a rotating pinhole camera. On U11 v Sheffield Wednesday
  5e5ebc6e: outline wrong, 381 of 1,180 frames unsolved, and the solved poses of two moments
  disagree (a painted line carried 32 s through them lands 40 to 90 px of 1920 off; a marked
  pitch is 60 to 80 px of 853 off ten seconds on). `registration.median_px` (0.199 here) says
  nothing about this: it is the fit of matched pairs, not agreement across the clip.
- `camera_motion.json` (optical flow between consecutive samples) is much better on the same run:
  lines carried by it stay on their paint 140 s away. `motionPoses` (`panorama.ts`) carries one
  registered pose per shot (nearest the shot's middle) to every sample with it. The pitch line
  editor works in those poses, and a run with a line mark places all its pitch marks through them
  (`labCamera`). Runs with only corner marks keep the registered poses.
- Gotcha: never scale a carried move by its bottom-right entry or refuse it when that is not
  positive. That entry is the weight of the picture's top-left corner in the anchor's view; it is
  zero or negative once the camera has turned a right angle from the anchor (474 of 1,180 frames
  here). Scale to determinant 1. (`bridgePoses` still has the old guard, for bridges of 30 s.)
- Gotcha: two moments' dots must never be fitted together. A least-squares pitch over the dots of
  two marks pulled each mark's own lines 19 px of 1080 off where they were placed, and the saved
  points then no longer described one pitch, so the mark would not reopen. A mark keeps its own
  lines exactly; it borrows only lines it never placed (`resolveLineMarks`).
- Gotcha (`pitchMarkers.raysOf`): do not turn pitch rays to within a right angle of the marked
  points. A touchline camera marked looking along the pitch has near corners further round than
  that; the outline folded and everyone read as off the pitch.
- The level ground (`levelGround`) is an estimate. On this run painted lines that are square on
  the grass are not square on it, so the line editor lets the picture decide: a line laid through
  two dots is exact, and the pitch is the perspective map through four lines (`planMap`).
- A line mark is an ordinary spec 800 mark: `fit_corner_indices: []`, landmarks "Pitch fit N"
  (up to 16, pinning the pitch) and "<Line>, point N" (the placed lines' dots). `isLineMark`,
  `markLines`, `markState` read it back.
- The worker's samples can skip: this run has none between 179.8 s and 184.0 s, and the Lab
  draws no pitch across a gap over 1.5 s.
- Hudl's tags for a run: `hudlWindowTags` takes the match's cached tags that start inside
  `[source_offset_s, source_offset_s + duration_s)`. The run's catalogue row (`/samples`) names
  the Hudl match (`hudl_match_id`); a run without it shows a note, not tags. Codes that name a
  player are left out. Hudl clips are fixed-length windows, so one run covers a few minutes.
- With the pitch right the app's tags still do not match Hudl's (F1 0.20 at 4 s, possession
  agreement 0.60 at 0.96 coverage; throw-ins 5 against 7, out of play 8 against 8). The ball is
  seen in 282 of 656 sampled frames; that, not the pitch, is now the limit. Owner decision 028.
- Checking a pitch change on a real run without the browser: draw `outlineAt` on frames across
  the whole clip and look at them full size. A 480 px crop of the Lab page hides errors of 20 px.


## Registered poses that rock: the pitch carried by the measured motion (spec 990, 3 December 2026)

- On some Hudl runs the atlas registration (`frame_to_world`) disagrees with the measured
  frame-to-frame motion from one sample to the next. `registrationSteady` (`panorama.ts`)
  measures it: the share of steps between consecutive registered samples, within a shot, more
  than 8 px of 1920 off the measured step. Veo runs and Wolves 1e923280: 0%. Stoke 5097091d:
  31%. Sheffield Wednesday 5e5ebc6e: 55%. Over 5% (with at least 20 steps judged) is unsteady.
- On an unsteady run `labCamera` draws the accepted atlas outline, its halfway line and the
  automatic proposal through `motionPoses` and sets `camera.unsteady`; the page then tells the
  owner to set the pitch on the video. Corner marks keep the registered poses (an existing test
  holds them to it). Steady runs are untouched.
- Gotcha: through the rocking poses `pitchSource` found no placement at all on Stoke, so the 2D
  pitch and every pitch analytics tag were missing (0 tags; 80 carried, F1 0.29 against Hudl).
  A run with an outline and no analytics is worth checking for this.
- Gotcha: the Stoke atlas image is mis-stitched. Do not spend time re-registering frames in the
  app: SIFT between frames more than about 1 s apart found 0 inliers, and ECC on line maps and
  on grey frames diverged. An outline accepted on such an atlas cannot sit on the paint through
  any pose; the line editor is the fix.
- The carried motion drifts slowly: about 75 px of 1920 over 14 s and 225 px over 100 s on Stoke.
  Registered poses are worse there. Saving lines at more moments corrects it (marks blend by time).
- The line editor works on the full-size picture: no browser controls (its own step buttons
  instead), no call pills, the layer edge to edge so a dot lands under the pointer, and only dots
  inside the picture (`IN_PICTURE`; `REACH` stays 0.15 for how far off a dropped dot is kept).
- Measuring whether an outline holds: `boundaryAt`/`halfwayAt` per sample, push the previous
  sample's points through the measured step and compare with the next sample's (the scratch
  check behind the numbers in spec 990). In a hidden Browser pane the page's animation frames do
  not run; seek with `seeked` and read the SVG, or show the pane.


## Line marks count where they were seen (spec 1020, 3 December 2026)

- A saved line mark can hold lines that were off the picture when it was saved: the editor
  carried the other lines in and saving kept them all. On Stoke 5097091d six of seven marks did
  (up to 1.9 picture widths off). They are stale copies carried through the drifting camera chain,
  not placements. `seenLines` (`lineMarkModel.ts`) counts a line only where its saved dots cross
  the picture (one dot: inside it). Old reviews keep the stale lines; the model ignores them.
- Line-marked runs no longer fit one whole pitch per mark and blend the fits by time (that moved
  lines placed exactly at both marks, and let stale and guessed lines drive the pitch). At each
  camera sample one weighted fit takes every line from its nearest sightings either side,
  interpolated as a plane through the camera in ray space, weight 1 / (gap + 0.05 s)^2.
  Interpolating the sightings' points instead collapsed the pitch where two sightings disagreed.
  A one-dot sighting takes its direction from the other sighting. Corner or mixed marks keep the
  spec 800 model.
- The editor opens on the pitch exactly as drawn (`drawnState`), with every line pinned by two
  dots inside the picture; saving keeps every in-picture line where it is. So "open, move what is
  off, save" never moves what was right.
- Gotcha: the keeper's ring depends on the outline. `offPitchTracks` hides anyone outside it on
  more than half their rows, and a keeper stands on the goal line, so an outline off by tens of
  px there hides him first (Stoke tracks 333, 349, 424). Check the outline before suspecting the
  kit model.
- Gotcha (checking lines on frames): a top-hat paint mask scores lines poorly on this footage.
  Grass stripes, shirts and the next pitch's lines are all "paint", so a line 150 px off can score
  8 px. Draw old and new on full-size frames and look, as spec 990 said.
- Gotcha (Stoke 5097091d): the match touchlines are rows of flat cone discs inside a larger
  painted pitch; the far-left corner pole stands on the cone row. A painted line beside a cone row
  is not the touchline. Marks that put one line on the paint and another on the cones disagree by
  30 to 50 px of 1920, and no camera fix removes that. Ask which the match used before calling a
  placement wrong.
- What the model cannot fix: a gap of minutes between sightings of a line (the chain drifts
  about 225 px of 1920 over 100 s) and dots placed off the paint (Stoke's halfway at 87.4 s, about
  30 px). Both need a mark there; worker spec 1010 is on the drift.


## The camera path holds the painted lines (spec 1010, 3 December 2026)

- Worker `camera_lock.py` (worker branch `codex/line-locked-camera`): `track_camera` keeps every
  sample's painted-line mask and writes `locked_steps` beside `steps` in `camera_motion.json`
  (same shape and meaning, identity at cuts) and `locking` {method, keyframes, links}. `steps`
  and the rest of the file are unchanged, so the panorama, atlas and anything else reading
  `steps` are unchanged. Only runs (and "Rebuild complete pitch" children) made after the worker
  deploy have it; `buildCamera` uses it when present, else `steps`.
- Measured with lines, not a grid: carry i's line pixels to j through the path and compare with
  an alignment of i's lines onto j's, across the line only, in px of 1920; the reference must
  survive a round trip (j onto i from its inverse) or it is dropped. A grid over the picture
  counts places with no paint, where nothing says which path is right.
- Gotcha: the camera's samples have holes (Stoke 59.8 -> 64.0 s, Sheffield Wednesday 179.8 ->
  184.0 s). Pick partner samples by time, never by count.
- Gotcha: optical flow goes wrong in single steps (Stoke 178.0 s), not as a slow drift. A fix
  that spreads a correction evenly between keyframes moves that error onto the seconds around
  it (lines beside the paint 178.4 to 179.4 s). Each sample is placed by its own lines, with
  each measured step robust.
- Known limits: in the worst 1% of neighbouring samples a line moves up to about 2.5 px of 1920
  where the measured motion moved it about 1.3; where no paint is in view the picture corners
  can tilt away from the measured motion for a few seconds (Stoke 19 to 22 s, up to about 20 px
  at a corner over 1 s). Neither seen in the Lab yet.
- `registrationSteady` gives the same verdict with `locked_steps` as with `steps` on Stoke,
  Sheffield Wednesday, Wolves and Veo, so spec 990's unsteady handling is unchanged.
- Seen in the Lab on Stoke: lines seen at a mark sit on their paint or cones there, but the far
  touchline and halfway line are already off a few seconds after the mark that last placed them
  (spec 1010, "Seen in the Lab"). Before blaming the camera for lines off the paint, check the
  drawing just after the mark that placed that line, where the camera plays almost no part.
- Distance to the nearest painted line can't judge a single drawn line. Stoke's touchlines are
  rows of flat cone discs, not paint; its painted penalty areas are arcs while the Lab draws
  rectangles; and a line about 45 px off, parallel to its paint, scored 10 px because other paint
  lay nearby. Judge single lines by eye on full-resolution frames, each line in its own colour.
- Line masks for a scratch check must come from the worker's own `pitch_outline.line_mask`. A
  quick top-hat mask marks about 16% of a Stoke frame (turf texture) against 1.9%, and every
  nearest-paint distance then reads near zero.
- Checking the drawn pitch without eyes: in the harness, seek, wait for `seeked`, read the
  `People on screen` SVG's `Pitch outline` polygon and labelled polylines (1920 x 1080), and
  score them against `line_mask` of that sample. The overlay is stable 250 ms after `seeked`
  (checked against 2.75 s).

## Snap lines to the markings; boxes and whole-line moves (spec 1040, 3 December 2026)

[Spec 1040](../../../todo/football-memories/1040-pitch-editor-snap-and-boxes.md). The pitch line
editor can move a line whole (drag the line, not a dot), size both penalty boxes from a front
corner, and snap every line in the picture onto the painted line or cone row nearest it in the
paused frame (`markingSnap.ts`, `lineSnap.ts`).
- The box size lives in the line mark as one landmark, `Left|Right box, near|far front corner`
  (pitch point = the corner). Only line marks set it: corner marks name box corners too, at the
  FA size. Every line mark is rewritten to carry the latest size when one is saved.
- Gotcha (cones on 3G): Stoke's pitch has flat marker discs scattered all over it, as white and
  flat as the touchline cones. Three discs line up by chance often enough to fake a row; a row
  must hold three times the cones chance would put on a line that long, given the disc density
  round it.
- Gotcha (white boots): a boot at a player's feet is small, flat and has grass in a ring round
  it, like a cone. What tells them apart is open turf above (a leg above a boot).
- Gotcha (haze): far turf at Stoke goes neutral grey (120,120,114 beyond the far touchline at
  87 s), and hazy grass (97,103,93) passes a colourless "white" test. Turf tests need two levels:
  green, and turf-coloured.
- Gotcha (goal frames and fences): crossbars, mini-goal bars and board edges are thin, long and
  white. A painted line has green turf on one side and turf-coloured ground on the other; a bar
  against trees or a fence has neither. The mini goals along Stoke's far fence still make a weak
  line 17 px above the far touchline (their bottom bars sit on the turf).
- Gotcha (cone tolerance): hand-placed cones sit up to a third of a cone's width off the line.
  Allowing a whole width lets many slightly turned rows through the same cones, and the one
  nearest the drawn line wins (2 px off in a test); gather within a width, refit with half.
- Gotcha (marked both ways): Stoke's touchlines are cone rows inside a bigger pitch's paint. The
  snap takes whichever is nearer the line as drawn and names the other ("A painted line lies
  50 px from it") with a button to take it instead.
- Checking the snap on real frames: sweep each drawn line across its band (150 px either side,
  turned up to 5 degrees) and list every distinct marking it lands on, then draw them. A single
  snap per frame hides how wide each marking's catchment is.

## Penalty boxes on every run, each with four free corners (spec 1480, 23 December 2026)

[Spec 1480](../../../todo/football-memories/1480-penalty-boxes-on-every-run.md). Both boxes are drawn wherever anything
places the pitch, from `unitPitchAt` (`pitchPlace.ts`): never tie an overlay to `camera.markers`, which Veo runs
do not have. "Adjust penalty boxes" shapes each box on its own, by moment, without moving the pitch.
- Shapes are saved inside the review's `pitch_keyframes` (the gateway refuses unknown fields): entries with
  `fit_corner_indices: []` and landmarks named `Left|Right box shape <8 numbers>`. **Anything that reads a saved
  `review.json` must go through `asReview`**, which takes them out into `box_shapes`; a raw read would take one for a pitch mark.
- The gateway allows one mark per moment, so a shape at a pitch mark's moment is saved 1 ms off it.
- An outline is not a placed pitch: `motion.pitch_boundaries` can give a turf edge of many points with no goal lines,
  and then there are no boxes to draw (Hudl 76452daf, about half its length).
- A side of a box can run behind the camera: clip it on the ground (`groundLine`), do not drop it.

## Ball trials: a motion ball model and zoomed panorama tiles, neither kept (spec 1000, 4 December 2026)

- Veo's panorama is 2048 px a lens, so the detector already sees it at 0.94x. Zoomed 2x tiles
  found 7% more follow-cam balls for 0.73 s more a frame; the live pass's own faint sightings
  (down to 0.15) already find more than the tiles add.
- A motion model (grey t-1/15 s, t, t+1/15 s, neighbours warped onto t) fine-tuned from ball-v2
  lost to ball-v2 on the held-out frames (70 found / 86 false against 82 / 59). Two lessons for any
  retry:
  - Labels by hindsight left resting balls out of the training crops entirely ("unsure"), so the
    model never learned that a still ball is not the one in play; fine-tuned from ball-v2 it kept
    firing on spares in the goal net and by the fence. Resting balls must be negatives.
  - Indoor futsal (Wolves Game 4) is its own kind of footage: a big ball near the camera on a blue
    court. A model trained on outdoor Veo and one Hudl clip scored 0 on clear balls there. ball-v2
    learned from that match after 120 s, which is why the held-out Wolves frames stop at 118 s.
- The worker can feed a motion stack to a `"ball_motion"` detector entry (worker c743a9b, inert on
  both Macs while no detector.json names one).
- One YOLO training run cannot share both Macs' GPUs, and the mini cannot train beside the Docker
  VM (5.2 s a batch against the MacBook's 1.1, swap 14.8 -> 19.3 GB). Train on the MacBook.

## The outline from the goals uses the goal posts you marked (spec 1060, 4 December 2026)

- Goal contacts ticked as checked in an accepted whole-pitch review of the same panorama are the
  goals `labPanorama` builds the goal outline from (`markedGoals`, `goalsFromPosts`: the review's
  order is left near, left far, right far, right near). The play test that throws out a wrong
  automatic pair is skipped for them; `goalPitch`'s own pair checks still apply, and a refused
  pair falls back to the automatic outline. The exporter (`labPlace`) does the same.
- The review panel's "Build the outline from these goals" puts that outline and halfway line on
  screen as a draft, so one Accept saves outline, halfway and posts together. An accepted outline
  still wins over any proposal.
- Real reviews (4 Dec): four runs had checked goal contacts. On Wolves (1e923280, ef10dd16, indoor
  hall) they are the worker's own pair left unmoved, both mid-court; their ground spans differ
  2.6 to 1 and are refused, correctly. On NL v Boldmere (dca3fdc1, 6960e968) the right goal was
  moved; the outline from it runs from the same near line to within a metre or two of the outline
  accepted by hand. Its "holds N% of play (painted-line outline 100%)" compares against the
  worker's painted outline, which there spans the whole complex, not against your accepted one.

## Ball stays with its player; YOLO26-L; two detector sets (spec 1080, 4 December 2026)

- `detector.json` holds two sets: the root (new, YOLO26-L + `ball`) and `classic_person` /
  `classic_ball`. A request's `detector` {"person"|"ball": "classic"} picks the old part for that job
  (`CoreMLDetector.variant`, cached); the Split node applies the same choice before its identity
  check. The model keeper syncs nested entries, so both sets reach the MacBook. A choice against a
  config without the `classic_*` entry fails the job loudly ("no previous person/ball model").
- YOLO26 exported with `nms=True` drops end2end and gives the same Core ML outputs as YOLO11
  (coordinates/confidence, threshold inputs): no code change for the new detector.
- YOLO26-L vs YOLO11-L on the held-out frames: 51/51 confirmed people (50), COCO balls 68 found /
  31 false (60 / 38), same time a frame. M missed 2 people; X is 1.7x slower for nothing.
- SAM 2.1 for gap labels: run on CPU. On MPS it was about 3x faster but kept about half the gaps
  (track lost before the next sighting). SAM slides onto yellow disc cones as the ball rolls past:
  keep only boxes of aspect 0.6-1.3 without a bright saturated yellow/orange share (hue 8-43, S and
  V high, 15% or more).
- The Lab's ball carrier is a display rule (Advanced switch, applies at once); it never changes a
  run's files.
- SAM also slides onto portable-goal wheels (dark red): reject boxes 12% or more saturated red.
  ball-v2 scores those wheels as balls too. White disc cones still pass every colour/shape check.
- First YOLO26 ball model (ball-v4, M, 8 epochs, with SAM and box2boxcam crops) did not beat
  ball-v2 on the held-out frames (77/48 against 82/47 beside YOLO26-L); ball-v2 stays.
- Neither did YOLO26-L for the ball (20 epochs: 83/59 at 0.35, 80/48 at 0.50) nor ball-v4 trained
  12 more epochs (76/46 at 0.40). Bigger and longer raised validation mAP (0.946 L) but not the
  held-out score: the extra false balls are mostly in the Stoke frames. Validation (TFA windows)
  does not predict the held-out result; judge ball models only on the held-out frames.

## Seeking by frame number on variable-rate clips (specs 1080, 1110, 1120; 6 December 2026)

- The same trap as spec 790's Stoke clip, met again in the offline tools: `t1080_sam.read_frames`
  seeks with `CAP_PROP_POS_FRAMES`, which OpenCV turns into a time. On a stream whose nominal and
  average rates differ (Hudl sample 5e5ebc6e: 25 fps nominal, 24.58 average, a 4 s jump at 180 s)
  asking for frame 1983 returned frame 2016, and the gap grows along the clip. The t990 rows count
  frames in decode order, so every seek-based tool read the wrong frames for `hudl-sheffield`: the
  SAM 2.1 and SAM 3 / 3.1 labels and their crops (`sam`, `sam3`, `sam3gap`). About 7 of 16 `sam3`
  Hudl crops were empty or on a player. The `colour` set's 486 Hudl crops were correct by eye.
- All Veo `standard.mp4` files are 30000/1001 nominal and average, so seeking is exact on them.
- Check before seeking: compare ffprobe's `r_frame_rate` and `avg_frame_rate`, and read in decode
  order from frame 0 when they differ (`tools/t1120_sample.py` `read_frames`).
- One MacBook and mini job at a time each; the mini gets lossless PNG frame packs because the
  footage stays on the MacBook (mini disk 94% full).

## Ball predictor trial: what helps and what does not (spec 1120, 7 December 2026)

Offline only; nothing live changed. On the 130 held-out frames:

- Where the ball is relative to a player is readable from the 17 pose keypoints as well as from an
  image model on the player crop (YOLO26 cls s or m): exact direction bin about 0.4 against 0.27 for
  the prior. A bigger crop model does not help.
- Facing rays from the head keypoints, weighted by a small keypoint MLP, rank the ball's 16 px cell
  471 of 8,160 (median) against 3,025 from players' places alone. Rays from the crop models are much
  worse (1,575+).
- Neighbouring frames as extra channels (5-channel YOLO26-m) cut false picks against a 3-channel twin
  trained the same way but found no extra ball; both found fewer than ball-v2 (71 against 79),
  mostly on Wolves, so the drop is the training crops, not the extra frames.
- A free-flight particle filter does not pick the ball better than the detector path: where the
  detector saw nothing it shows wrong objects. A detection still for 2 s (a resting ball or a cone)
  captures it unless damped. Its use is gap fill: with at-feet and facing weights it lands 100 to
  280 px from the ball 2 to 3 s into a gap, against 234 to 692 px for the last seen place.
- Held-out frames decode by index (frames-990.json) to their saved jpg; Stoke's held-out frames sit on
  three row grids (step 3 from offsets 0, 1, 2), so all three must be mined to score Stoke whole.


## Guessed ball in gaps (spec 1130, 7 December 2026)

- The worker writes `ball_fill.json` after `ball_chains.json` when `detector.json` has a `ball_fill`
  entry (YOLO26-n pose at 256 + keypoint MLP). Chains output is byte-identical with or without it.
  People are posed through each gap and the second before it; the filter's 5 s run-in before that
  steps on detections alone. Cost about 21% of a run (owner decision 030).
- The Lab draws the guess (dashed ring, Advanced switch, off by default) only where its own path
  shows no ball and the gap starts on the Lab's own ball. Gotcha found on the first real run: the
  worker's "seen" set (any detection over the floors, not lying still) is wider than the Lab's
  chosen path, so most gaps start on a detection the Lab never used and the guess is refused
  (Wolves: in the picture once in 285 points). An offline gate that stands in for the Lab's path
  with "the best detection each row" will not show this; score against the Lab's own chain choice.
  Fixed the same day: the worker guesses from every chain's end (the Lab's path ends exactly at a
  chain's last sighting) and the Lab takes the overlapping guess that starts on its ball.
- Guessed points can lie outside the picture (ball rolled out); the overlay clips them.

## Ball gap fill from both ends (spec 1140, 7 December 2026)

- `ball_fill.json` keeps version 1 and gains `bridges`: each chain end bridged to the chains that
  could carry its ball on (same shot, 0.5 to 8 s later, reachable at the U13 kick cap). Each bridge
  runs the 1120 filter forward from the end and backward in time from the next chain's start
  (`BallFilter(reverse=True)`: rolling balls speed up backwards) and reweights each cloud by the
  other. The Lab prefers a bridge when both its ends are on its own path; else the 1130 guess.
- Judged on held-out frames (RCW, Stoke, Wolves; `~/Football-Memories-Workspace/research/fm-eval/t990/tools/t1140_judge.py`): both ends
  beat the forward guess everywhere. Every "smarter" switch made a match worse and is off: youth
  drag/rolling/bounce physics, time to intercept, carry/pass/roll/loft stories, team shape, and a
  context model trained on the 1120 training windows. Gotcha: truer physics loses to the trial's
  wide dynamics, which cover detector misses and unseen touches; a confident story to a wrong next
  sighting (spare ball, cone) costs more than a ring.
- Two merged clouds give a ring too tight for their error: `RING_SCALE` 1.6, calibrated on the
  training windows, brings coverage back to the 1130 level.
- The Lab draws no guess inside its own `ball_out_of_play` spans and no bridge across one.
- Age group (8 December): the app puts the match's `age_group` ("U11") in each Lab clip's
  info.json (Hudl and Veo; one age only, from the catalogue's saved groups else the title); the
  gateway copies a `U<n>` value to the sample and request and silently drops anything else; the
  worker reads the sample's field, else a "U11" in its label, and caps bridge kick speed by it
  (U9 18, U11 22, U13 26, U15 30, older 33 m/s; none means U13). It touches only the bridges, not
  the 1130 guess. Older samples are not backfilled. Summary: `ball_fill.age_group`,
  `ball_fill.kick_cap_mps`.
- Stage 4 closeness scorer (`Closeness`, `fill_bridges(closeness=)`) exists but is off: it raised
  accuracy on RCW and Wolves and lowered ring coverage and within-3 m share on Stoke 3 s. Trained on
  two matches only; retry with more training matches before switching it on.

## A few broken poses refused the whole atlas; Hudl half-pitch games (spec 1150, 8 December 2026)

- 261206 U11 v Manchester City (Hudl, 94865476) had a panorama but no atlas: "Camera orientation is
  ambiguous". 11 of 789 refined views came out turned on their side (each picture wrapping about 350
  degrees of the cylinder), and the span test read the clip as a full spin. Without an atlas the Lab
  has no level ground: no line editor, no proposal (no 2D pitch, no bird's-eye), no pitch analytics.
  Worker 17ce65f drops a view wider than a half turn (`plausible_view`, `registration.dropped_views`).
  Rebuild d312f4d0: atlas, editor, 16 tags. The page now says when a run has no atlas and which tools
  that turns off (`PanoramaPanel` `atlasUnavailable`). Rule: `rules/80-veo-hudl-parity.md`.
- Gotcha: with no pitch model the only line on the video is the per-second turf-colour proposal
  (`camera_motion.json` `pitch_boundaries`, spec 650). It jumps every second even with the camera
  still. It is not the homography; seeing it on a run means the run has no atlas or outline.
- Gotcha (worker main checkout): `~/Football Video Analytics` was on a stale branch from 26 November.
  Debug and build worker changes in a worktree of origin/main with its own `uv sync --frozen` venv.
- U11 games are often 9v9 across half a full pitch (owner). On Man City the camera stands high near
  one 11v11 goal line; the 9v9 runs from that goal line to the halfway line, goals on the 11v11
  touchlines, so all four 9v9 sides are painted 11v11 lines. The worker's painted-line fit (built for a
  camera by the halfway line) picked a strip along the far fence.
- Gotcha: on Hudl the atlas level ground stretches the far field so much that player feet in plan
  view do not outline any rectangle (the far-touchline crowd becomes a streak longer than the pitch).
  Do not fit Hudl pitches through `levelGround`; map picture to pitch through painted lines
  (`planMap`), carried by the measured motion. The automatic route is spec 1150 stages 1 to 3 and
  owner decision 031.

## The pitch from the painted lines on Hudl (spec 1150 stages 1 to 3, 8 December 2026)

- Worker `line_calibration.calibrate` runs on every `hudl-` camera-tracking job and writes
  `pitch_calibration` into `camera_motion.json` (keyframes in the line mark shape, game area,
  camera position). The app uses its keyframes as marks only when the review has no
  `pitch_keyframes` and no accepted panorama pitch, and only for the matching source sha.
- Hudl's camera stands still and only turns: fit one camera position per clip, then each frame with
  the position fixed. Free per-frame fits wander (a wrong position fits the near box as well).
- Hudl pictures are crops of a wider sensor: the picture centre is not the lens centre. A free
  8-parameter homography polish (four anchors within 25 px) after the camera fit fixes it; keep the
  homography's sign so ground in view has w > 0, or the score reads 0.
- Score paint only on the grass (largest green region, holes filled) and multiply by the share of
  grass the pitch covers: otherwise a pitch shrunk onto the near box scores best.
- Spectators and substitutes stand a few metres off the lines; the game-area choice counts only feet
  within 1 m of the pitch.
- PnLCalib (benchmark only, D-700) finds 2 to 4 keypoints a frame from a mast near the goal line, and
  its `pnl_inference` can crash on a NaN (`json.dump(allow_nan=False)`); unfixed in the worker.
- Lens distortion was tried and does not matter for these fits (best k1 0). Pitch size does
  matter on some grounds (261115 Cardiff measures about 101 x 66.5): the offline re-fit
  (spec 1380, below) measures it; the live fit keeps 105 x 68.

## One player across a whole Veo match (spec 1220, 12 December 2026)

- **A match is windows; nothing used to link them.** "Analyse whole match" (Veo picker) queues
  whole-pitch windows of at most 600 s that overlap by 12 s, one after another: the worker takes one
  analysis at a time, so the page starts the next window only after it has seen the last one running
  and then idle (queue kept in `localStorage`, key `video-lab-whole-match`). The page must stay open.
- **"Build match players"** on any whole-pitch window queues a `match-identities` run (gateway
  `POST /jobs/{first}/match-identities` with `window_job_ids`, first window first). Windows are the
  owner's finished runs of samples with the same `samples.json` `veo_match_id`; a window's
  shirt-number run counts as the window (it has the same sample). Worker: mini only, a copy of the
  first window plus `match_identities.json`.
- **Teams on the worker side** follow the lab's rules (`match_teams.py` = `teamFromKit` +
  `sidelineByPitch`) from kits taught by the owner's labels through each pitch sample's
  `follow_track`; with nothing taught, one two-kit split over the whole match ("kit 1" = darker),
  and one kit on the pitch gives no teams. Pitch-track `L, a, b` are OpenCV Lab (0-255 scale).
- **Where team-mates meet (within 1.5 m) the tracker may hand tracks over.** `settle` calls each
  meeting kept, swapped or unknown from the follow-cam ReID look 0.5-6 s either side (margin 0.1,
  summed cosine distance); unknown cuts the person there. Four live runs, every person, no teams:
  time in people followed 60 s or more went from 27-53% (cut at every meeting) to 46-64% (settled,
  crowded crops left out) or 57-82% (crowded crops kept). Training full-match windows have no
  follow-cam views, so every meeting there is unknown.
- **Players are joined only by evidence**: the owner's player identity on a follow-cam track, or one
  known team's shirt number (voted over the person with the reader's own consensus; an owner number
  wins; two people of one team holding one number at the same time keep it only for the one with
  more votes). Everyone else stays unassigned and adds nothing to anyone's stats. Coverage is the
  share of the analysed match time, not of minutes on the pitch.
- **Movement stats** use Video Lab's `trackMovement` rules (steps of at least 0.45 s, steps over
  10 m/s dropped, top speed over at least 1 s) and count a seam's overlap once (each window owns up to
  the middle of its overlap). Sprints: over 5.5 m/s for 1 s, provisional for U11.
- **Truth comes from the owner**: the run lists 50 sampled same-team meetings; the owner's "same
  player?" answers are saved in the run's review (`meeting_checks`) and the panel reports how often
  the app agreed. Our numbers are named from the squad's usual shirt numbers or the owner's
  `match_names`; opponents and unnamed kits only by number (decision 033, provisional).

## Whole match on the server; playable follow-cam copies (spec 1230, 12 December 2026)

- The whole-match queue now lives on the gateway (`app/whole_match.py`, gateway d202e31):
  `<runtime>/whole-match/<user id>.json`, one step every 10 s in a daemon thread. It calls the
  person's helper through their web container (`/helper/veo/account`, `/helper/veo/action`) and
  imports with `import_ticket`, the same verified path as `POST /veo-jobs`. Only the oldest active
  match may start a window; nothing starts while any run is queued/running or an import is staged.
  A run with no `status.json` yet counts as queued, as the run list reads it. The page only posts
  the plan, shows `message`, and can stop after the current window. Spec 1220's `localStorage` key
  is removed on load.
- Gotcha: the helper keeps showing the last `done` state and ticket after a window is imported,
  so the queue remembers imported tickets and never imports one twice.
- `sample.mp4` of a run is the worker's source identity: `action_dataset.py` checks its SHA-256
  against `summary.source_sha256`, so it is never rewritten. The six Veo runs cut at H.264 level 6.2
  (012b0233, 42d55088, 509f48bd, 5bd200ff, 6b52834e, 7be8e377) have `result/sample.play.mp4`
  beside it: `-c copy -bsf:v h264_metadata=level=4.2`, every video and audio packet identical
  (stream hashes equal except the header). The gateway serves it for `sample.mp4`.

## Goalkeepers by position (spec 1260, 12 December 2026)

- At most two keepers, one at each goal at any moment. Worker `match_keepers.py` and app
  `videoLab/keepers.ts` share the rule and constants (keep them equal); spec 1260 has the rule.
- Gotcha: youth games are played inside bigger pitches, so Veo's painted goal line is not the
  game's goal line. One keeper stood a median 14 m out on a 68 m pitch. "Rearmost person at that
  end, small spread" finds keepers wherever the goals are: real keepers were rearmost 92-100% of
  the time with x std 2-4 m; roaming last defenders have std 5 m and more.
- Gotcha: a pitch track's follow-cam links stray. A keeper label reached the far goal's keeper
  through 1 of 404 links, which made both keepers "own". Labels now count only on 5%+ of a
  track's links (9+ samples) and one labelled team keeps one goal.
- A keeper in black sits within kit reach of a navy/dark team kit, so the outfield-kit check
  drops them; the owner's keeper label still finds them (7be8e377).
- `match_identities.json` stays version 1 with additive `role`/`end`/`keeper_s`/`keepers`
  fields: the app's reader accepts only `version === 1`.

## Numbered players (trial, specs 1470, 1490 and 1500, 23 December 2026)

- **Shirt numbers can be read on the whole-pitch film**, not only the follow-cam: everyone is in view all
  the time, and the nearer half is legible. General text readers (EasyOCR, Apple's) read almost none of
  it; a small network taught on 655 crops of this kit reads most. **It does not carry over:** the same
  shirts in another match's light were read wrong about half the time, so `shirt_net.knows` refuses them.
- **Pitch track ids are shared with ball tracks** in `pitch_tracks.json`: always filter `kind == "person"`.
- **The tracker swaps players without their tracks meeting.** Cutting at meetings is not enough: cut where
  the numbers read change over, and where a number is next read on another track. Leaving those out
  sends other, well-read players to wrong numbers, because nobody can be in two places.
- **A stretch is not sure because it was read once.** With readings held back, tags within 10 s of a
  reading were right 83% of the time, between two that agree 86%, further out about half.
- `squad_tracks.json` comes with "Build match players"; the owner's answers are the review field `squad`
  on that run. Nothing else reads either: no statistic, moment or library version.
- **One video.** The tags and questions are on the Lab's main player on every part of the match
  (`useSquadNumbers.ts` finds the newest match players run that covers the part). Whichever part is open,
  answers save to that run's review, so never open a second live copy of it (`useReview`): the two would conflict.
- The match players run is itself a copy of one part. Ordinary labels saved on the copy do not reach the library.
- **Looks beat shirt numbers for keeping a tag on a player.** Hair, skin, boots, socks and sleeves through the
  player-matching network name a player 95% or more of the time once they have been shown; position alone is 48% right and
  adds nothing. The worker writes each picture as 16 numbers (`album`, `squad_looks.py`) and names nobody; the app learns
  who is who from shirt numbers read and the owner's answers (`squadTeach.ts`), again after every answer.
- **Discount what varies along one track before comparing two.** Along a track the player is the same, so that scatter is
  light and pose. Correlating the features this way gains most on short stretches (spec 1500 has the table).
- **One answer names a moment, not a track.** The tracker had passed from one player to another inside the stretch of the
  first question on Birmingham, and the answer taught one as the other. An answer teaches from 15 s either side only.
- **A question worth asking is a long stretch of one player.** A short stretch of two players looks a little like
  everybody, so a plain "who is this most like" ranking asks about it first.
- **A sure-looking answer is not a known player.** Somebody never shown is named as whoever is most like them unless
  "nobody shown yet" is one of the choices, and it must weigh more while few of the players are known.
- **One average colour is not a kit.** In low sun a shirt has two shades and the middle matches neither: our players at
  Stratford and Easington were mostly missed until `squad_kits.py`. Check how many of ours are found at once per part.
- Looks fail under about 45 px tall and in a crowd. Those pictures are not lessons.
- Deciding short scraps of track one at a time makes tags flicker. Hold the tag through them, or change once.
- Correcting a file inside a finished run needs its `manifest.json` entry changed too, or no new run can be built from it
  (`ValueError`, no details): it happened to Birmingham's corrected `veo_tags.json`.
- Runs made before spec 1500 have no `album`: answers there name moments and teach nothing until match players is built again.
- With nobody of ours labelled, our kit comes from the sides of the part's saved passes (spec 1550).
- Archived windows keep their `review.json` with them on the MacBook share: a script that reads labels only from the
  mini's runtime finds none, no kit is known as ours, and `squad_tracks.build` gives nothing.
- Hudl runs have no whole-pitch tracks, so there are no numbers there (rule 80 gap: a rebuild cannot add them).
- The whole-pitch close-up enlarges the film and its overlay in place. Do not wrap them in another element:
  the call pills and graphics are placed from the film's own box.

## The keepers and the referee, moment by moment (spec 1410, 22 December 2026)

- `videoLab/officials.ts` decides both on the pitch tracks and every view reads that one answer. The
  worker's `match_keepers.py` has spec 1260's rule only.
- Gotcha: the keepers set `attackDirection`, so one wrong keeper tag puts every chance and entry of a part
  on the wrong side. Check: a team attacks one way in all parts of a half.
- Gotcha: a pitch track changes person when two people cross. Judge stretches of one shirt colour, not tracks.
- Gotcha: people in dark coats stroll on youth pitches at about 0.7 m/s; referees average 0.8 to 1.7.
- Gotcha: coats on the touchline match a kit and outnumber players: count only people inside the lines first.
- Hudl runs have no whole-pitch tracks, so this rule cannot run there (rule 80 gap, reason in the spec).
- `beforeRules` (libraryVersion.ts) marks saved versions older than the rule; raise its date when a rule
  change alters saved analytics.

## Possession is a statistic, not a moment (spec 1270, 13 December 2026)

- Owner: possession from the analytics must not show on the video or be a selectable moment, and
  must be counted the way professional providers count it. `possession.ts` holds the rule:
  `isMoment` is false for `possession` and `contested_possession`, and `appCallAt`, `sceneAt`
  and `buildMoments` drop them. Owner follow-up the same day: Hudl's possession and contested
  possession are off the video too (`hudlCallAt` filters with `isMoment`); they still feed
  Hudl's Possession % and the moments list. The broadcast view had its own filter already.
- Counting (`possessionShare`): the tracking providers' time method (DFL/Bundesliga; Link and
  Hoernig, PLOS ONE 2017), not Opta's pass ratio, because we have positions, not passes. A team
  holds the ball from its first confirmed control until the other team's first confirmed control
  (loose, unseen and contested ball stays with the holder); a stoppage closes the spell at its
  start and nobody holds the ball until a team controls it after the restart. Possession % is each
  team's held seconds over both teams' held seconds.
- Two bugs fixed on the way in `analyticsTags.ts`: spells under `min_possession_s` were dropped
  (their time vanished from the %), and a spell closed by a stoppage under `pass_max_s` (4 s) was
  stretched across it, counting dead-ball time. `min_possession_s` now only gates thirds entries.
- A run whose opponent is never labelled (no opponent kit taught) reads 100/0: every opponent
  count is 0 too. That is the labels, not the counting.

## The ball from both Veo views (spec 1250, 13 December 2026)

On whole-pitch Veo runs the Lab's ball now uses the panorama's ball sightings
(`pitch_tracks.json`, `kind: "ball"`, 3/s) as well as the follow-cam chains. Built in the app
(`ballWhole.ts`), so it applies to every existing whole-pitch run with no rebuild. Follow-cam-only
and Hudl runs are byte-identical.

- **Corroboration picks the chain.** A follow-cam chain with half its points seen by the panorama
  within 3 m is moving play: the sideline, body and played-elsewhere rules no longer drop it. A still
  chain on a panorama spare spot is a spare. Not seeing a chain in the panorama never rejects it
  (balls in the air are often missed there).
- **Gaps.** Where the follow-cam has no ball for over 1 s, or only carries it at a player's feet,
  moving panorama balls reachable from both ends fill it as "seen on the whole pitch".
  Off the picture they show as an edge marker.
- **Painted marks are balls to the panorama.** The centre spot and penalty spots show up as resting
  "balls" again and again. A spot visited 3+ times more than 5 s apart within 0.3 m is a mark and is
  ignored; it must not be a spare either, or a kick-off ball on it is lost.
- **A ball in hands.** A ball held by a coach or a keeper is still. Gap fills need a ball that
  moves 3 m within ±1 s.
- **Veo's two calibrations disagree by about 1 m.** The follow-cam ground homography and the
  whole-pitch camera model are a steady 0.9-1.0 m apart across the pitch, none along it, best at
  zero time shift. People are unaffected (drawn from panorama pixels). For the ball, the run's
  median gap is removed before drawing on the other view (`viewBias`, 8+ both-view moments).
- **The analytics reader still reads the follow-cam ball only** (spec 1250 open question 3):
  sightings are display and gap fills until judged against tags.
- Measured on 24 windows: seen ball points +2.3%; 23/24 gap fills a ball by eye; one window -8.4%
  (c87fee89, a ball resting on a spare spot among players; clip gone, unconfirmed).
- No height: both views come from one optical centre, so a lofted ball lands "beyond" in both.

## Nothing before kick-off (owner rule, 13 December 2026)

Rule `rules/90-kick-off.md`. A Lab run's app analytics are cut to `time_s >= kickOff` in
`VideoLabPage` (so the moments list, stats and exports agree with the video), and `liveAt` gives no
app call before kick-off, with the pill reading "Pre-match". Kick-off in run time is
`runKickOff`: the Hudl/Veo library match's first period less the run's `source_offset_s`. Gotcha:
a Veo run's library match is looked up by the sample's `veo_match_id`; a run whose sample has no
match id, or whose match is not in this computer's library, has no kick-off and nothing is held
back. Not checked live on a run that contains the warm-up (none of the current runs was opened).

## Our kit is not always the usual colour (spec 1280, 14 December 2026)

Against Easington (7 Dec) Racing Club Warwick wore a kit near chroma (167, 150), not the taught
yellow (151, 178); Easington's kit was the nearer of the two to the yellow. Two consequences:

- **The worker's "own" side swapped from window to window** (4 of the 6 windows had Easington as
  "own"). The published Trial record fixes it per window: `own_kit_index` is chosen from how many
  of the window's moments match Veo's sides as given vs swapped (same kind within 5 s; it was
  clear-cut on all six: 0/23, 30/0, 19/1, 3/32, 1/36, 0/20).
- **Scoring/training by the nearest-to-yellow rule flips the team labels**: live v9 scored the
  match 0.755 / 0.206 (kind / team) that way, 0.750 / 0.711 with the right sides. The MacBook eval
  (`~/Football-Memories-Workspace/research/fm-eval/align/eval_matches.py`, `own_for`) now takes a match's `own_ref` from its
  `veo_events_<name>.json`; only rcw-easington has one.

### A match in the library is edited in the Lab (spec 1280 revision 2, 14 Dec 2026)

- **Between two looks a ring moves with the camera** (29 December 2026, `ringCarry.ts`): each look's feet are carried to the picture of this moment, then
  blended; somebody lost runs on for at most half a second, and goes once out of the picture. Camera readings can be wrong for a frame, so a move of
  over half the picture is ignored. In a swing the tracker hands numbers to neighbours, so the labels that survive one are no measure of how the camera
  moved: Veo's ground record looked wrong in 3,769 gaps by them, and was right when everybody was matched without labels. Judge a change by hiding real sightings and scoring `boxesAt`, not by eye on one swing.
- The library's player keeps the time of the part it is in, not the match video's. When the page moves to another part, that time
  must be worked out again from the video: playing, every frame does it; after a jump while paused only the change of part can
  (fixed 29 December 2026; before that the rings were another moment's until play was pressed).
- The library plays a published match from one whole-match video built beside its record and
  lists each window's **library version** (`jobs/<id>/library_analytics.json`), which the owner's
  Lab saves whenever what it shows for that window changes. Edit a part in the Lab (Analysis run:
  "Matches in the library", then the part) and the library follows; nothing is analysed again.
- A version is refused whole if any tag is out of range; the match-moments rules can place a
  moment a fraction of a second before the run's start, so such moments are left out.
- Overlaps are cut at their middle: a moment one window found in an overlap and the other missed
  is lost if it falls on the missing window's side (Easington: Veo's goal at 49:37 was found only
  by window 5, on window 4's side of the cut, so the app score is 2-8, not 2-9).
- **A moment right on the cut can be owned by both parts (30 Dec 2026).** They time it up to 4.3 s apart, so one has it before the cut and the other after, and at a join they can even disagree
  whose goal it was: Sutton United's 3-2 read 4-2. Goals are no longer cut at joins: every part's go to `oneGoalEach` (two within 12 s are one, spec 2280). Other moments: two alike within 2 s across the
  cut are one, unless either part saw both. A cut-position sweep finds this kind of fault; looking at published matches does not (four were joined in three matches, and only one showed).
- **A remembered keeper kit can hide the opponents (15 Dec 2026).** On the whole Leamington match the dark
  own-goalkeeper kit remembered from Cropredy (rgb 52,62,103) sat within MARGIN of Leamington's navy
  (about 26,45,88), so in parts 4 and 5 navy readings decided nothing and almost every person fell to our
  team (possession 100/0, then 98/2). Parts 1 to 3, with the same seeds, were fine. One opponent label
  fixed part 4; part 5 needed seven, because one player's readings teach a narrow kit (5 people matched
  it, 109 after seven). Check every part's team counts on a whole match, not only the first.
  Fixed the same day: `publishedSeed` drops a kit from another part or match that sits within 12
  (`CROWDS`, twice MARGIN) of a team kit the part reads itself; kits kept on Easington and Cropredy
  lay 18.9 or more away. Replayed on Leamington parts 1, 4 and 5 with no labels, about 1,500 people
  moved to the team their shirt matches (part 1 had 120 navy players called our keeper, so ours).
  Single runs too: `learnKits` drops a remembered kit within 12 of a kit your labels teach in the
  run. On the Leamington parts as single runs nothing changed (the one label's kit in part 4 lay 15.4
  from the keeper kit; part 5 has its own keeper label), so the rule only acts on a close clash.
- **Unsure model goals are left out (14 Dec 2026).** Over the whole Easington and Cropredy matches
  every goal Veo had scored 75%+ and every goal Veo did not have 50% or less (Cropredy read 5-2 v
  Veo's 4-0: a wide shot then a goal kick, two free kicks). `GOAL_MIN_SCORE` 0.6 in matchMoments.ts;
  18 goals is a small sample, so recheck it on the next whole match. Cropredy after the rule: all 4
  goals, right sides; teams agreed with Veo in every part (117 to 3), no swaps.
- **App against Veo over the whole Easington match (14 Dec 2026).** Veo's team events in the record
  are clip starts, a steady 10 s before the event (median of 100 matches 10 s); compare with that
  offset and a few seconds' tolerance, never a wide window. After the overlap fix (a moment only
  the other part saw is kept when the owning part has nothing like it within 8 s): goals 11 of 12,
  all on the right side (the miss, 19:56, has the model's shot but neither the goal nor the restart
  kick-off; Veo's next goal came 40 s later); shots 32 of 39 found, 45 called; corners 18 of 21;
  goal kicks 10 of 11; throw-ins 13 of 21; fouls 5 of 6 but 16 called; free kicks 6 of 6 but 21
  called. Correction: neither Easington nor Cropredy was in v9's training (trained 2 Dec on 18
  matches), so both whole matches are honest held-out tests.
  Possession minutes are the ball in play (30 of 51 min, normal at about 60%).
- **Veo had Easington's teams the wrong way round (14 Dec 2026).** The owner: we wore yellow and
  won 10-2; Veo showed 2-10 and credited every team moment to the other side (red). The Trial
  record's own_kit_index now picks yellow in every part, and its copy of Veo's figures is swapped
  with `veo_sides_swapped` (the page says so and gives what Veo showed). Earlier notes here that we
  wore red at Easington, and the "teams swapped in 4 of 6 parts" fix, followed Veo and were wrong.
  The model's training copy needs no change: its sides are defined by `own_ref` (red) and Veo's
  sides together, which agree with each other. Never take our kit from Veo's sides alone.
- **Per-kind cut-offs from both whole matches (spec 1290, 14 Dec 2026).** The raw model output of
  all 12 parts was saved and replayed (decode, football rules, overlap join) against Veo at other
  cut-offs; each choice was made on one match, checked on the other and on the honest clips of 17
  other matches. Kept: fouls 75% (F1 Easington 0.45 to 0.62, Cropredy 0.45 to 0.56, clips 0.34 to
  0.39) and free kicks 85% (0.43 to 0.75, 0.62 to 0.80, clips 0.48 to 0.56), in `MIN_SCORE` next to
  goals 60%. Rejected: goal kicks 95% (better on Cropredy, clips 0.780 to 0.754); a rule pairing each
  free kick with a foul (much worse: the model often puts the two the other way round). Shots and
  corners were already near their best. Throw-ins cannot be tuned against Veo: it logged 6 in the
  whole Cropredy match, and stills of the app's extra throw-ins show real throws, so 90% stays. These
  are app-side cut-offs, so they apply to every Veo match; Hudl runs have no moments model (it needs
  Veo's whole-pitch video and camera path) and their pitch-reader analytics are untouched.
- **Retrain with the whole Cropredy match did not beat v9 (14 Dec 2026).** Sweep s20c6 on the
  MacBook: 19 matches with Cropredy's two clip windows replaced by all six parts, plus Easington.
  Leave-one-match-out 0.711/0.631 (kind/team) against s20 0.718/0.637 and v9's 0.732/0.650; honest
  clips pooled 0.724/0.641. v9 stays live. Three retrains with whole matches added have now failed
  to beat it; more matches, not more minutes of the same match, is what has helped before.
- **Labels are per part, kits are per match (14 Dec 2026).** Each part is its own run with its
  own track ids, so a label covers one track in one part (the owner labelled both keepers and the
  referee in part 6 and saw none of them at the start of the match, which plays from part 1). Each
  part's library version now also carries the kits its labels taught, and every part, in the Lab
  and in the library, starts from the kits taught in the other parts (`matchKits`,
  `publishedSeed`): its own two team kits first, then those, then the kits a run's learned model
  remembers. The learned model's kits are a handful of views each and did badly across parts (in
  the 12 s where parts 5 and 6 overlap: referee 0 of 18, our keeper 1 of 15); the taught kits got
  13 of 18, 13 of 15 and 8 of 8 there, with about 1 outfield sample in 10 left unassigned for
  looking like a keeper or the referee (the one-per-moment rule). A part's version is saved only
  when that part is open in the Lab, so after labelling, open each part once for the library's
  list and counts to follow (the video's graphics follow at once).

The live worker still orders kits by the taught colour: a match where our kit changes needs the
kit taught again (or a per-window check like the publish step's) before its team calls are right.

## Saves read on the film (spec 1460, 23 December 2026)

- `save_judge.py` gives each shot judged on film a `saved` chance in `match_moments.json`; no second read of the film.
  **About 6 in 10 listed saves are saves** on matches it never saw. Do not show one as certain.
- **Test on the judge's false calls too.** They are about a quarter of what gets listed; leaving them out flattered spec 1450.
- **The play around the shot says more than the film's averages**, and the two together a little more. Training T-DEED's
  temporal half on 600 labels added nothing (on 940 it did for shots).
- A keeper picking up a loose ball looks like a save and is the commonest mistake: readers call it "gathered".
- `code_digest()` does not cover `save_judge.npz` either: compare its hash on both Macs.
- A research script imported by joblib's workers runs again in each of them: guard it with `__main__`, or it never ends.

## Saves and shots faced (spec 1450, 22 December 2026)

- **Neither Veo nor the app logs a save.** Both teams' saves are an estimate from what followed each shot
  (`lib/shotOutcomes.ts`), and on target is goals plus the other keeper's saves, from the same chances.
- **Veo's shots are not Hudl's chances.** Of those not scored about 60% are saved, against 37% of Hudl's. Shares
  measured on one source do not carry to the other; the order (goal kick at once, corner, stayed in play) does.
- **Veo logs every goal as a shot first** (136 of 136). A side with a goal and no shot has shots missing: no estimate.
- **T-DEED sees saves, the outside models do not** (UniSoccer at chance, V-JEPA 2 a little). See the spec before trying more.
- Hudl film is a poor test of saves: the strike is often 0.5 to 2.5 s after the tag and the goal is out of the crop.

## Goal kicks on the film, and Hudl kits by brightness (specs 2030 and 2020, 29 December 2026)

- **The shot recipe works for goal kicks (0.851 to 0.879), not for corners (inside the noise) or throw-ins.** Throw-ins gained against
  Veo's list, but read blind the added calls were right no more often than the dropped ones: Veo's list holds only 7 of 23 real ones.
- The place of a throw-in comes from the ball path and was wrong in at least 3 of 12 looked at, so a crop there can miss it.
- **A Hudl kit needs its brightness.** Colour alone cannot learn black against white, and black shirts on dark turf come back with no colour.
  With brightness the team is right on 64% of agreed moments, was 40%, under the same models. Training again added almost nothing.
- No live path runs moments on Hudl: a kit finder there changes nothing on screen.

## Shots judged on the film (spec 1430, 22 December 2026)

- **The position model finds nearly every shot; it can't tell one from a cross.** More position or ball features added
  nothing. The picture of the goal area did.
- At 295 of 296 Veo shots the attacked goal area is in the follow-cam, so a crop placed by `veo_geometry.json` works.
- **T-DEED fine-tuned lost on 300 shots and wins on 940** (spec 1440, 23 December). Train the temporal half from its
  published weights; the picture layers add almost nothing more. The two together, the position model and the play
  around the moment beat any one of them.
- **Score a judge on matches it was never tuned on.** 1430's held-out 0.750 was 0.709 on 22 matches read later.
- **Veo's "shot on goal" highlights are its shot events** (all 25 matches with both), at +15.45 s: a match with only
  highlights can still teach shots.
- The shot network is listed under `shots` in `models/action-spotter.json` (the model sync copies it) and its hash is
  pinned in `shot_network.py`: change both together, or shots fall back to the position model and the file says so.
- Training on the Mac's graphics chip needs a value read back every step, or the queue fills memory and it crawls.
- `read_clips` takes about 1.5 s a likely shot on the mini, several times that when something else uses the graphics chip.
- `code_digest()` covers `*.py` only: compare `shot_judge.npz` by hash after a worker deploy.
- A full Veo recording shares the parts' clock (checked to a frame on two matches), so any one held can teach the judge.

## Goals, chances and on target (spec 1420, 22 December 2026)

- **A missed goal is usually a rule's doing.** Look at the model's raw probabilities first: on unseen matches it
  saw nearly all of Veo's goals and the football rules dropped them. A goal is now settled by the next
  restart (`goal_judge.py`), and its side by the end it was scored at.
- **A shot, corner or goal kick goes to the side whose end it was at** (spec 2680, `events_by_end`): all the others in the part vote, never
  itself. 28 right and 4 wrong on 21 unseen matches. Before measuring sides against Veo: `2f6e`'s log has the teams swapped, `acaa`'s has one
  period throughout. Dropping clearances by who struck the ball was tried and loses more real shots than it removes.
- **Parts end between a goal and its kick-off.** Any rule that needs both must work without one.
- **A chance is the model's shot.** The pitch reader's "chance" (fast ball towards goal) is near a Veo shot a
  third of the time. It is used only where no moments model ran (Hudl runs).
- **On target cannot be seen.** The figure is an estimate over the match from what followed each shot. It must
  stay out of lists and reels (`isOnTargetEstimate`). Since spec 1450 it also gives the estimated saves.
- **The Lab's orange ring means the opponent**, whatever colour they wear. When labels disagree with Veo's sides,
  look at who kicks off after a goal before changing either.
- **A white shirt is two kits:** 246,130,127 in the sun and about 100,144,97 (dark blue) in open shade. A part whose
  own kit is the shade needs the sunlit one from a part where someone was labelled. If one team's possession
  looks wrong, count the on-pitch readings with no team by colour first.
- **A run's `veo_tags.json` is Veo's as it came.** Read it through `runTagsSided` (Easington has the teams reversed).
- `match_moments.json` and a part's library version belong together (`versionSide` reads the file by index):
  replace both at once.

## One match, one set of corrections (spec 1290, 14 December 2026)

- **Veo's sides can be the wrong way round.** Easington's record took each part's side from Veo's
  team events (red ours, clear-cut on all six parts); the owner's labels say our players were in
  yellow, so Veo's own sides for that match are swapped too (Veo 2-10, app now 9-2). A record side
  is a guess; labels anywhere in the match now decide (`components/analysed/matchSides.ts`).
- **Which kit is ours** in a part: `taughtSide` compares the taught team player kits (L,a,b) with
  the part's two worker kits (`match_moments.json` `kits_ab`, a/b only): each taught kit's distance
  gap, summed, own kits one way and opponent kits the other; under 10 decides nothing. Easington's
  margins: 40-60. Keeper and referee kits never decide sides.
- **A stored library version's side** can be read back without loading the part: its model moments
  keep their ids `moment-<kind>-<index>-...`, so their teams against `match_moments.json` sides give
  the side used (`versionSide`; Easington: every model moment agreed, 25-49 a part).
- **Comparing library versions (spec 2450, 31 Dec 2026):** a model moment's tag id carries its place in `match_moments.json` (`moment-<kind>-<index>-...`), so one goal kick added
  renumbers every later moment of the part. Compare tags without their ids, and numbers as numbers (`1` and `1.0`, `null` and missing are the same). A doubtful goal kick
  just after a likely shot hides the shot on the page: with spec 2030's goal kicks one opponent shot at Cropredy came back (Veo has it).
- **Refreshing a part hidden**: `Workspace background` loads a part and saves its library version
  exactly as the open Lab would; parts load one at a time (about 80 MB of JSON each from the
  MacBook share, 4-6 s each on the mini). React Query keeps each part's files for 5 minutes after.
- **Veo's whole-pitch view** (`veo_geometry.json` `view`) is the same picture in every part of a
  match (Easington: identical width, projection, camera position and angles), so an outline accepted
  there carries with each part's own panorama id (`summary.veo_calibration.panorama_sha256`, which
  the gateway checks). Follow-cam boundaries and marks do not carry: they are drawn on one frame.

## The ball, five steps: measuring, hidden ball, retrain, restarts, sound (spec 1300, 15 December 2026)

- Veo's follow-cam homography (`veo_geometry.json` `follow.ground`) maps picture **fractions**, not
  pixels, and Veo keeps the ball about 0.3 of the way down the picture, not at its centre. A ground
  distance between two sightings is a poor jump test: far-side and airborne balls stretch every step
  to 15 m+; measure jumps in the picture.
- These whole matches play with **yellow balls**. Any colour test for cones (t1080_build
  `cone_coloured`) calls the match ball a cone. Shape and stillness alone still caught real balls in
  13 of 41 picks. Hard negatives need the owner's eye: "Ball or not" label sets (spec 1300).
- At Veo's restarts the waiting ball reads about 3.5 m from the centre spot and 10 m from the goal line
  at goal kicks (Veo geometry, youth pitches): a restart rule needs metres of slack.
- The soundtrack (AAC 48 kHz on every part's `sample.mp4`; the panorama has none) does not give the
  referee's whistle to a tone detector: precision 0.16-0.6, never with recall above 0.27 at 0.6.
- Two Lab trials exist, off: `ChainContext.hide` (a played ball hidden among players) and
  `ChainContext.restarts` (Veo's restarts pin the ball). `scripts/lab-ball-path.mjs --hide --restarts`
  runs them. Truth sets "Ball check (spec 1300)" judge them; never train on those sets.
- **Judged 28 December 2026: both no go, off.** Figures: spec 1300.
- **Score what is drawn, not only sightings.** The app joins sightings up to 1.5 s apart, holds, and guesses. By sightings 29% of match time looked
  missed; by what is drawn it is 6% missed and 20% in the wrong place, two thirds of that "Ball stays with its player".
- **Real sightings fill the path's gaps (`ballGaps.ts`), whole-pitch Veo runs only.** 82% right and 7% wrong on matches it was not made on. On Hudl
  film about half were cones, markers and spares: there is no fixed view to tell a spot that shows a "ball" all match.
- **A chain in sight while the path follows another ball is a spare.** The strongest single sign of a wrong ball found so far.
- **A goalkeeper's role is missing at single moments, and then he goes by his shirt.** One close to our colour reads as ours just then, and a player of
  ours can read as their keeper for a moment. Never act on one moment of `teamAt`: `theirKeeper.ts` takes most of the 3 s either side, for shots on the pitch and goals
  in the picture (`ballInPicture.ts`).
- **The pitch outline drops only a ball that lies outside it.** A high ball is drawn beyond where it is, so a moving one stays (Hudl runs).
- **The outline and far-touchline rules never run on a whole-pitch Veo match** (no camera is given to `labBallWho`). Judge them on Hudl runs.
- **The shown ball on a player who "has it" (spec 1080) is a guess, often far out:** 19 of 36 were 59 px or more from the ball.

## A Veo match with no half-time: sides flip at the break (spec 1320, 15 December 2026)

- **Veo can miss half-time.** In 261213 NL vs Birmingham Rangers every Veo team event is `period` 1
  and `halves` lists only the second half. Veo's own/opponent then follows attacking direction, so
  its sides flip at the break: here the first half was the wrong way round (corrected 16 Dec; see below). Signs: the model's
  side agrees with Veo about 95% in every window of one half and disagrees about 95% in the other,
  with the same kit split all match. Confirm on video with the kick-off after a goal (the team that
  conceded takes it).
- **What was fixed, and where.** The Trial record's copy of Veo (`veo_sides_fixed`, `veo_score`
  keeps what Veo showed), the training events file (`veo_events_nl-birmingham-rangers.json`,
  `sides_note`), and the three first-half runs' `veo_tags.json` (Veo's own file kept beside it as
  `veo_tags.veo-original.json`; until 16 Dec it was the second-half runs, wrongly). The Lab reads a run's own `veo_tags.json` for the club's
  kick-offs after goals (`clubRestarts`), so a wrong file put the kick-off on the scorer's side.
  Since spec 1330 the helper finds it itself (`app/connectors/veo/_half_time.py`, applied in
  `VeoConnection.library()`, so every reader gets it and `library.json` keeps Veo's own data): no
  period 2, a gap of 120 s or more, and both halves' opening kick-offs (no goal in the 180 s before
  the second) given to one side. It turns one half round, counts score, stats and totals
  again, and marks the match `veo_sides_fixed` with `veo_score`. Of 294 cached matches only this one
  is flagged (5-0, `half` "first"); its result equals the corrected Trial copy. Which half: decision 036.
- **The owner's hosted library only lists the club's own matches** (its club filter: Racing Club
  Warwick, 17 matches). An NL match is prepared by the owner's local desktop helper (8765,
  `POST /helper/veo/action`, Origin 127.0.0.1:8765) and imported with the gateway's own
  `import_ticket` from a throwaway server inside the gateway container (it cannot reach
  host.docker.internal; its root filesystem is read-only, so the script sits in the runtime mount).
- **Which half Veo had right (corrected 16 Dec).** For NL v Birmingham Rangers it was the half Veo
  listed in `halves` (the second); NL wore yellow and blue with an orange keeper and won 5-0. The
  rule trusts a lone listed half that starts at the break, else the first half (decision 036).
  Ask about the outfield kit by its colours, and check a frame against the owner's answer.
- **Veo gives NL matches no team and no age group** ("Unclassified"). A Trial record must set
  `match.team` and `match.age_group`/`age_groups` itself, or a library filtered by age hides it
  (spec 1320, 16 Dec).
- **Kit names from chroma mislead.** "Lime" (122, 185) was yellow and blue; "orange" (154, 146)
  was red and black. Say what the kit looks like when asking the owner.

## A whole Hudl match (spec 1380, 18 December 2026)

- **The live model (v9) reads Veo only; Hudl teaches it from spec 1380 (rule 85).**
  `match_moments.load_window` needed the panorama's `pitch_tracks.json` and `veo_geometry.json`;
  worker branch `hudl-moments-1380` adds `hudl_moments.load_hudl_window` (painted-line pitch,
  camera motion) and `hudl_teacher` (Hudl codings as teacher events). Not deployed yet.
- **Hudl codings, read as teacher events:** a foul's side is the fouling team (as Veo); ON
  TARGET sits inside a CHANCE (so chances are the shots); BALL OUT OF PLAY has no side (take
  the side opposite the next restart); most matches code only the period kick-offs, so the
  stretch after a goal is unknown for kick-offs, not "none".
- **Gotcha: a wrong painted-line fit can be trusted.** On 261115 Cardiff (3G with other pitches'
  lines) every trusted keyframe was a zoomed close-up of the near touchline below the mast
  (precision 1.0, coverage 1.0). Check a run's keyframes put the picture centre tens of metres
  out before believing them. The Hudl moments loader drops keyframes over 50 degrees below the
  mast and refuses windows whose play covers under 30% of the game's length. Do not gate on
  ground span at the near edge: Hudl zooms in (right Stoke pictures span 10 to 20 m there).
  The offline re-fit gates on the picture's middle row instead (below), where right Stoke fits
  span 23 m or more.
- The old fold-scoring scripts (`eval_matches.py`, `honest_clips.py`, events files) lived in
  scratch and are gone; Veo's team events for every training match are in the helper's cached
  `library.json` (23 matches). `tools/moments_folds.py` in the worker repo replaces them.
- Hudl full-match videos are cut to the playing periods: Cardiff 9v9 has four 20-minute periods
  marked by `PERIOD START` / `END HALF` tags, with kick-off tags a few seconds after each start.
- Hudl windows are imported with no tags (`samples/<id>.tags.json` is `[]`); the codings live in
  the helper's tag cache (`.hudl-account/details/<sha256 of match id>.json`).

## The painted-line pitch, re-fitted offline (spec 1380, 19 December 2026)

- **Live fit unchanged (worker becd79e).** The analysis pipeline still runs `line_calibration` as it was. The
  better fit is `line_calibration_refit`, run only by `refit-pitch` over finished Hudl runs,
  because it takes about 4 to 5 hours a 10-minute window on the mini under the gateway queue's
  load (1.5 to 3.2 hours a route). Making it fast enough for the live path is open.
- **What was wrong on 261115 Cardiff (camera at the halfway line, about 9 m up):** every trusted
  keyframe was a zoomed close-up of the near touchline below the mast. The paint filter dropped
  the far lines (they reach it as dashes), lines drawn into sky or fence cost nothing, and the
  pitch is smaller than 105 x 68.
- **What the re-fit does:** never trusts a framing whose picture centre meets the ground under
  12 m from the mast or whose middle row spans under 15 m; joins dashed paint; counts lines off
  the grass as half misses; measures the pitch (90 to 110 by 55 to 75 m, markings keep their
  painted size) but keeps 105 x 68 unless the measured size raises the clip's trusted total 5%;
  re-fits from the 8 best trusted frames; and runs two masts the whole way, the grid's best start
  and a coarse search (4 m then 2 m steps) from it, keeping whichever the whole clip trusts more.
- **Gotcha: polishing cannot leave a wrong mast.** On 261108 Stoke the grid start sat 6 m behind
  the mast; 1.5 m polish steps never left it and the measured size drifted to 109 x 72 with the
  mast 16 m up. The search alone broke Cardiff (pitch 73.5 m wide). The clip's trusted total
  picked the right route on both (Stoke 44.8 against 39.7, Cardiff 26.2 against 23.8).
- **Gotcha: a narrow view cannot place the mast within 2 m.** A camera 2 m further back and
  zoomed in draws almost the same lines; tests of the mast use wide views.
- **Results (judged by eye on the drawn template):** Cardiff 67 of 120 frames trusted (stored
  fit 37, all wrong), 101 x 66.5; 57.5, 127.5, 402.5 and 597.5 s on the paint, 17.5 and 227.5 s
  untrusted. Stoke 87 trusted, 105 x 68, mast (52, -7.25, 14); 62.5, 107.5 and 402.5 s on the
  paint, 592.5 s trusted with the circle off, 17.5 and 537.5 s untrusted. The stored Stoke fit
  trusted 114 under the old trust rule (about 5 wrong). Man City had no run on disk to check.
- **Re-fit a finished Hudl run:** in a worker checkout, `uv run football-video refit-pitch
  <runtime>/jobs/<id>/result [--apply]` fits again from the run's own `sample.mp4` and detected
  people; nothing is asked of Hudl. Without `--apply` it only reports before and after. With it,
  camera_motion.json, summary.json and manifest.json are kept as `<name>.before-pitch-refit` (a
  later re-fit never replaces the first original), then rewritten; manifest hashes follow;
  bundle.zip stays as built. Run it at nice 20 on the mini.

## What a run keeps on disk (spec 1390, 19 December 2026)

A run is the analytics (about 0.16 GB for a 10-minute Hudl window) and one clean clip. Until
spec 1390 each also kept `annotated.mp4` (raw boxes burned in; nothing plays it), `bundle.zip`
(the folder zipped uncompressed, rebuilt by every stage) and `analysis-base/` (the job's
staging copy of the first result). The share's 44 runs were 314 GB, 271 GB of it those three.
`analysis-base/` is read only while its job runs and when a failed job is debugged; the gateway
reads `result/` only, and child jobs read their parent's `result/`. New runs (worker with
`store_downloads`) write no render and no bundle unless the request sets `store_downloads: true`;
`summary.json` then says `"store_downloads": false` and every later stage's `publish` follows
it. Gotcha for any clean-up: `annotated.mp4` is listed in old runs' manifests, and `inherit`
checks every listed file, so deleting it without rewriting the manifest breaks child jobs on
that run. `bundle.zip` is never listed. The clean clip cannot be streamed instead of stored:
families cannot use the owner's helper, Veo videos expire, Hudl playback would lean on the
account, and most Lab tools read the clip's frames on the Mac.

Old runs were cleared on 30 December 2026 by the owner's yes (`research/storage-1390/slim.py`, dry run by default; spec 1390 step 5).
- **A file replaced or removed on the MacBook's own disk makes the gateway answer "Analysis metadata is not ready" for that run until its folder is
  listed from inside the container.** Waiting does not help, nor does listing or reading it on the mini. After any change made on the MacBook:
  `docker exec fm-gateway-gateway-1 sh -c 'for d in /analytics-archive/jobs/*/result; do ls -la "$d" >/dev/null; done'`, then open the matches.
- **Players runs still copy the zip and the boxed video**: `publish` follows the first part's summary, and a part from before 19 December has no
  `store_downloads`. Each also carries its first part's clip and view, 1.4 GB, for about 5 MB of its own. Not fixed yet.
- The space of files removed from the share came back late: the MacBook had 118 GB still to show after the clean-up.

## What is not a pass (spec 1530, 24 December 2026)

A pass needs two players. The follow-cam gives one player a new track when it loses him, which read as a pass to a
team-mate; and a tackle under 2 m read as one too. `notAPass` in `analyticsTags.ts` refuses both. A jump in the ball
marker is **not** a good reason to refuse a pass: it cost as many right ones as wrong ones.

## Players number themselves (spec 1550, 24 December 2026)

`squadAuto.ts` numbers our outfield players with nobody asked; `teach` then places the scraps.
- A shirt number belongs to a whole player, never one stretch: single stretches are misread, and misreads scatter.
- One child can be two groups (sun and shade), so one number may join groups, but only ones never on the pitch together.
- A reader taught by "same group, same number" learns the child's look instead of the digits. Teach it digits marked by eye.
- It does not carry over to a new digit shape: `shirt_net.knows` lists the kits taught. Add a kit only after reading it.
- **A kit's colour is not the kit** (specs 2290, 2310). `knows` compared a kit's Lab colour with the taught ones, reach 10; on a bright day our yellow was 15 away, the whole
  Sutton United match had no shirt read, and the page drew the app's own numbers from 2, which read as wrong shirt numbers. A strong colour now also counts by its hue (within 8
  degrees, both 40 or more from grey); pale and dark kits have no hue to go by. And when the number model has learnt a kit that looked new, the reader in use is marked on its exam
  too and opens the kit itself if it passes (`reader_store.open_kits`). Before deciding a kit is new, ask the reader in use about it: `research/sutton-2290/readtest.py`.
- How far a person's readings agree with each other does not say whether a reader can read a kit: a reader 52% right on a kit it never met still agreed with itself 92% of the
  time (it misreads the same way each time). Only readings by something else (the number model, the eye) tell.
- A back with no number can be a player far from the camera. A coach is told by standing at the edge of the pitch.
- Automatic numbers are per match. They are not the same child from match to match.
- A pitch sample's `follow_track` can name somebody else for one or two samples. Read people through `steady()` before showing or crediting
  a player (spec 1610). If the player is not in the follow-cam picture, the odd link is usually right: leave it.
- Telling players apart takes 2 to 16 s of computing: outside Video Lab it runs in a worker (`playersWorker.ts`, spec 1600).
- Library pages read a match's players through the match share (`/analysed-matches/{id}/players`, spec 1620), not the Video Lab routes: whoever sees the match sees the numbers.
- A pass listed just before a shot can be the shot itself, read as a pass from whoever shot to somebody it ran on to: same player, and it
  "arrives" after the shot. `leadUp.ts` looks past it; before that, half of one match's assists went to nobody (spec 1870).
- A right number that is only a guess is credited with nothing. Look at how many moments are right but unsure before looking for a better
  model (spec 1870).
- A shot belongs to the last of ours on the ball just before it (`shooters.ts`, spec 1630): right for 30 of 37 judged on film.
  A ball lying still until just before was struck by whoever stood at it (spec 1960, free kicks). A shot that was a goal
  belongs to the last of ours to have the ball by the goal (spec 1970, rebounds): 36 of 47 goals judged on film, 6 wrong.
  A ball in the air is metres off on the pitch map, so for goals it is also matched to people in the picture (`ballInPicture.ts`, spec 1980): 40 right,
  4 wrong. `image_box` and the chains' points are fractions of the picture, not pixels.
  **Since spec 2070 trained weights decide with those rules** (`strikers.npz` in the worker, `shooters.ts` in the app): on matches left out, 44 of 47
  goals right and 77 of 100 other shots (rules alone 40 and 67).
  Taught again from eight matches (spec 2510): 46 of 50 goals and 81 of 105 shots on matches left out (rules 42 and 71).
- A goal's scorer is whoever took its shot, so nothing may take that shot out: the club can time the goal before it (`afterGoals`, spec 2510).
- Judge who-shot rules on ordinary shots too, not only goals: 40 of 47 goals right hid 33 of 100 other shots wrong or with nobody (spec 2070).
- A network that knows who struck a ball by looking is worse alone than the rules on goals (35 of 47) and better with them: they err on different
  shots. Choose the weight between them on matches left out; on the training shots, less weight on the rules always looks better (spec 2070).
- `code_digest()` does not cover `strikers.npz`: compare its hash on both Macs. `struck_by` in `match_moments.json` is a scorer checked on film by eye;
  a re-run of the analysis does not keep it. It is the label on him at the shot's marked time, which can be a second before the kick.
- Do not show a top speed or count sprints from the pitch tracks: slips make under-11s run at 24 to 32 km/h, even over two seconds (spec 1630).
- A preference key holds 80 characters and only Postgres enforces it: a longer one passes on SQLite and fails live.
- Readings also count, lightly, in deciding which stretches are one player (spec 1570): in shade, two players in dark sleeves look
  alike and only the number parts them. Any heavier and one player's misreads split them in two.
- A kit in two lights has shirts in between: the colour filter must reach the half-lit ones, and stop short of the other kit.
- A shirt of two colours can be read as the other side's (blue shoulders, yellow body gone olive in shade and dropped as grass). Possession far
  from the score is the sign: look at crops by team before publishing (spec 1650). The other side's colour is never a shade of ours.
- A pitch size set too short in Veo shrinks every metre: the mast reads 3.0 m, not 4.2 to 4.9. Anything measured in metres needs `veo_scale`.
- Lettering on a shirt front reads as an 11. Teach the reader the fronts of a new kit as bare shirts, not only its numbers.
- Track ids repeat between people and balls in `pitch_tracks.json`: filter on `kind`.
- A number high on the back is cut off by the crop (Birmingham's 4 and 17). The reader learns the lower half well enough.

## Who did what (spec 1540)

Tags name follow-cam tracks, numbered players name whole-pitch tracks: join them with `linkedNow` at the tag's run time,
and at the pass's end for the receiver. Shots, goals and box entries carry no track, so they cannot be credited.

## Things that never move (spec 1520, live 24 December 2026)

- **Veo's camera only turns, so every sighting has a direction in the still world**, signs above the horizon included (the ground
  point then lies behind the camera: check the sign of the homography's last row). `ballFixed.ts` `veoDirection`.
- **A spot that shows a "ball" for 40 s or more at other times, and in 12% or more of the time it is in view, is a fixed thing.** Ground
  places within 3 m (spec 1250) miss signs and most cones. A chain that hops from the ball to a sign counts as moving, so judge the
  sighting, not the chain.
- **Weak place:** a ball on a corner spot beside a corner cone is dropped with the cone.
- **Comparing a Lab rule on whole matches:** render `Workspace background` over the saved parts with fetch answered from the job folders
  and catch the library version it saves. With nothing changed it matches the stored `library_analytics.json` exactly (36 of 36), so any
  difference is the rule's. The model's moments never read the app's ball: only passes, entries and possession can move.

## Outside ball models (spec 1510, 23 December 2026)

- **RF-DETR trained on amateur Veo film beat ball-v2 on the held-out frames** (84 found / 23 false v 82 / 53 live). Not live: one
  small test, its cut-off chosen on it, and it then lost on whole ball paths (next line).
- **A better frame score made a worse ball path.** On three whole matches it put 11 more wrong balls in every 100 moments and no more
  right ones. The path reads sightings down to 0.15 and the frame test never looks at those: ball-v2's faint ones are often the
  ball, gegen's are cones, boots and signs. Compare paths before believing a detector's frame score.
- **RF-DETR in Core ML: use its own exporter's Neural Engine version and name the chip.** At 1024 it takes 0.09 s a frame; at
  1344 about 0.5 s on any chip, and 1.09 s when Core ML picks the chip itself.
- **Labels made from old models' boxes flatter a new model:** its new false balls land where nobody left a verdict. Count and
  judge the unlabelled places, model hidden, before comparing.
- **Most false balls are real spare balls** (28 of ball-v2's 39). A detector cannot fix those; choosing the match ball can.

## Shirts in the shade (spec 1660, 25 December 2026)

- **Compare a shirt with the surface beside the player, not with the picture's.** A yellow shirt in shade is the colour of sunlit grass.
- **Do not cut a track where its shirt changes.** It scored well, but on film a yellow shirt with blue sleeves was one player cut in two.
- **Better shirt reading can make Player Stats worse.** It moved the shares of a kit's two shades, and the smaller one fell under the limit
  for a second shade. After any change to shirt colours, run the player numbers too and compare the credits before publishing.

## Telling a player without their shirt (spec 1710, 26 December 2026)

- **The app's own number, 2 upwards, never needs a readable shirt** (owner, 26 December; decision 040). Build, hair, sleeves, socks and
  boots tell players apart; the pictures from the match video count as well as the whole-pitch ones.
- **Whose player a track is comes from the whole kit on the match video**, hair to boots, learnt from the match itself (worker
  `squad_sides`). One colour in the middle of a small chest reads yellow in shade as nothing, and coaches on the line as ours.
- **Never throw a track out for what most of it is.** Half a minute of our 14, number plain to read, sat in a track that was
  otherwise theirs. A stretch the match video shows as ours is kept.
- **A player can be parted in two by light.** Before making somebody new, look for a player who is hardly ever on with them and whose
  number was read on them once (`squadAuto`, GLIMPSED). At Studley both extra "players" were 7 and 17.
- **A track whose player is surely somewhere else has gone over to somebody else**, though no shirt was read: place it by looks
  (`squadKeep`, ELSEWHERE).
- **Where somebody stands says little more.** Within one ten-minute part, position names the right player 42 to 55% of the time (chance 15
  to 25%), over a whole match hardly at all. As a tie-break it changed nothing, so it is not used.

## Which number the badge shows (decision 040, 27 December 2026)

The shirt's own number, by default, on the video and the 2D map everywhere (`savedShow` in `useSquadNumbers.ts`; the keeper reads GK,
a player whose shirt was never read reads ?). The app's own numbers (keeper 1, then 2 upwards) are a choice in the Numbered players
panel, and what a match falls back to when no shirt of ours was read in it (`shownAs`), since all its badges would read ? otherwise.
The saved choice moved to a new key when the default changed: a stored "tags" under the old key was the old default, not a choice.

## The tracker's number is not a person (spec 1860, 27 December 2026)

- Where two players cross, the tracker's number (`follow`) goes over from one to the other, ours and theirs alike, and it is lost and
  given again many times a minute. Never spread anything read on it over all of it. `squad_tracks.json` `film[].people` says who each
  stretch is: `follow, from, to, person, number, read` (number 0: ours, nobody knows who; -1: not one of our outfield players).
- `identities.json` cuts and joins well but not perfectly: two of ours can be one person there. Shirts read on a piece beat its person,
  and after a spell of somebody of theirs the same number may come back on another of ours.
- **The ring is wrong more often than a read shirt.** Of our numbers under an orange ring at Studley, 9 in 10 with a read shirt were ours,
  side on with their blue sleeves showing. By looks alone it was about 3 in 4, so those give way to the ring.
- Shirt colour is evidence against somebody only: keepers and coaches wear our shade. Teach "not ours" from everybody in view who
  is linked to none of our tracks, or referees and coaches come out as ours.
- A shot is timed between looks, just as the defender arrives: `strikerAt` looks a second round it, and two for a read shirt of ours.
- Changing only the worker's naming needs no players run: `cli film-people` on the finished runs, under a minute a match.

## Which goalkeeper is ours (spec 1900, 28 December 2026)

- **Never tell which goal is ours from ten minutes.** A team camped in the other half stands nearer that goal than the side defending it.
  Told by whole halves, with parents outside the lines left out, it was right in every part of seven matches.
- A keeper's shirt says little: turquoise in the shade is as blue as Studley, black is near dark blue. Being the last person back says a lot
  (74 to 100% of the time against 39% at most for anybody else), once those behind the goal line are out: a spectator there is further back.
- The GK tag comes from the players run (`pieces[].keeper`), the ring from the app's own rule (spec 1410). They can disagree, so
  `keepersOnFilm` settles who he is for both. A check of the ring alone misses a wrong tag: look at people.
- Two people with the referee's ring at one moment (about 0.7% of his moments, mostly a single look): do not give it to whoever has had it longer. Of 149 such spells drawn on film, 113 looked at, the one with fewer looks was the real referee in about a third: the tracker had started him again on a new number, and the old one had gone on to a player or a coach. A referee you marked by hand goes with it in the same way. Tried and dropped, 30 December 2026.
- One shirt reading against what a stretch is called is right about half the time; two sure ones that agree, or one the whole-pitch view backs, were right in all 23 looked at (spec 2250). When two of ours cross, the tracker often has them change places: put both right.
- The same holds for somebody the weights call not playing (spec 2240). Merely having had no ring says nothing: at Easington those were real opponents.
- A referee's gap is his when the same followed person has the ring on both sides of it (spec 2230). On one side only, the label may have moved on to somebody else.
- A ring that changes for one or two looks and back is a flash (spec 2220), except ours on somebody the players run knows as ours: as one of ours crosses in front, the tracker's box is on him for that look.
- Two people with our keeper's ring at once (spec 2210): neither ring nor tag is always the right one. A tracker's number goes over from him to a player beside him, tag and all; his own picture at that
  moment tells, not the seconds around it. For half a second as one number ends and the next begins both are often him.

## Who the referee is (spec 2090, 29 December 2026)

- Trained weights in the app (`refereeModel.ts`), not a rule: colour and pace alone chose our own players in low sun. The position rule in `officials.ts` answers
  only where the weights cannot (no Veo camera, no fingerprints, one kit unknown).
- `refereeLooks.ts` is what the weights were trained on. Change a measurement and they must be trained again.
- **Whoever is seen at the same moment as the referee is not him.** That taught the second weights more than anything else.
- Always try it with the referee taken out of the match: the first good version named a player in his place.
- `people` on the page keeps 24 looks of each person; the weights need all of them (`looks`).
- A shirt read both 6 and 16 on one stretch is settled by looks where 6 was read as often or more (spec 2200). People settled by looks must not teach looks, nor be left out: either moves who everybody else is.
- The weights judge ten seconds at a time; `refereeHold.ts` keeps him through an unsure piece by who the match video follows (spec 2190). How long somebody was the referee tells most: every wrong
  one had been him for six looks or fewer.
- **Never compare far-off people by the whole-pitch view's colour.** They are a few pixels wide and it reads as grass. Use the match video's `colour_lab` for the same look.
- A stretch from a second whole-pitch track covers moments it was not seen in. Ask whether somebody was seen at that look, not whether a stretch spans it.
- A comparison script that imports the main checkout compares nothing. Identical files after a real change mean the script, not the change, needs a look.

## A label that leaps to somebody else (spec 2110, 29 December 2026)

- The tracker works in the picture and does not know the camera turns. Take the camera out with `veo_geometry.json` before asking whether somebody
  moved too far. The worker's `squad_leaps.py` cuts and hands on; the app needs nothing.
- Believe a leap only with another label at one end of it. With none, it is a long step or a run misjudged.
- By-eye labels that name a whole tracker label once cannot judge this: look at the film of what changed, beside pictures of both players.
- Two players who cross can change labels with no leap at all: spec 2120, the worker's `squad_cross.py`. Looks name a piece of a label well (88 to 97 in 100), but only from
  pictures 60 pixels tall or more; small ones are used where there is nothing better.
- A checked scorer (`struck_by`) names a tracker label. When a label's number is put right the note can become wrong: compare every scorer after a change to numbers.

## Whose side by the whole look (spec 2130, 29 December 2026)

- The players run and the whole-pitch view both go by shirt colour, so in low sun they are wrong together. The worker's `squad_whose.py` goes by the whole look instead.
- A picture says who somebody is at that moment, not for the stretch: a label goes over to somebody else within a second. It holds while the shirt colour stays what it was.
- Held-out scores by stretch said 99.7% where film said half. Draw random CHANGES and look at them, every time the rule moves.
- A number read is not always one of ours: the reader reads the other side's too. The share of pictures of its wearers that look like the other side tells: 0 to 5% for ours, 67% for theirs (spec 2180).
- Whether shirt colour can be trusted differs by match and light. The worker asks each part: do more than one in ten of the others' shirts read as ours (spec 2170)? A rule that was right 17 times in 17 at
  Easington was wrong half the time at Studley.
- Which goal a team defends: the last player back at each end is right in all 41 parts of seven matches, the teams' average places in 40 (spec 2150). A dark or blue shirt alone never makes a keeper: coaches,
  the referee and spectators match them.
- Who is not playing (spec 2140): trained weights in the app (`bystanderModel.ts`), on the referee's measurements plus the fingerprint. They take the other side's ring only, never ours. The
  measurements (`refereeLooks.ts`) feed both sets of weights: change one and both must be trained again.
- They must have met somebody like him (spec 2260): on the first match they had not seen they found 95% of such people and missed their coach all match, in a tracksuit of the kit's own green. Read each new match's groups and train again.
- Behind a goal (spec 2300): a metre behind the line for six seconds is not playing, and that takes our ring too (`behindGoal.ts`); the corners are left out, a taker stands there for up to 38 s.
- A huddle behind a goal is renamed every few seconds, so time the place, not the person, and leave out people already judged not playing (spec 2340). Hidden feet put a crowd at a corner behind the line for about six seconds.
- An owner's mark is a fact about the label that was clicked, not about the labels joined to it: joins put it on coaches in black, and a wrong mark also hides the real referee, because the weights take
  marks as given (spec 2350).
- A gap in an opponent's or the referee's ring is still him when he had it just before and just after; a gap in one of ours is as often an opponent crossing in front, so leave it (spec 2360).
- A blank number between two looks with the same number is not that player often enough to fill: of about 45 such blanks judged on film, about 10 were somebody else, 3 of 23 even when the gap was about a second (30 December, tried on eight matches, nothing changed).
- A shirt read after two players crossed does not name the label before it. The whole-pitch view is right about the other player only if it changed over once, a second or more before the shirt was read, and does not have him elsewhere in the picture (spec 2370).
- **The whole-pitch view's colour settles an opponent the match video could not place** (spec 2380): over a whole spell the middle colour is right where single looks are not. Count only looks a metre inside the lines and people who move: coaches and substitutes wear the same colours.
- **Their goalkeeper has no kit to be known by** (spec 2440): his colour is his own, so rules on "the other side's kit" miss him. Place and colour together find him: ringless in the goalmouth
  where he was seen before, nearest his own colour. Coaches tending an injury there are nearest the referee's black.
- A number with no ring is usually one of our substitutes beside the coaches: right, and left on purpose.
- A match with no shirt read at all is first a kit colour question, not a reader one (spec 2290): in brighter light our own kit was further from every taught colour than the limit, and was taken for a new kit.
- The tracker draws one player twice where somebody crosses him (spec 2330, `oneRing.ts`): overlap alone does not say so (team-mates stand like that too), overlap as a label begins or ends does.
- To find faults, draw whole frames as the page shows them (`research/swap-2110/full.py`), not crops of what changed. Feed experiments today's ring answers, not ones saved before the last ring change.
- Somebody of ours with no number is not a random one of ours: often his number was never read in that match. Do not name him by elimination (tried, wrong on film).
- One witness is not enough against two: looks alone never take a number away, nor turn a shirt that read as theirs.
- A stretch counts for 0.4 s past its ends (`EDGE_S`). Anything given to one person only must go to whoever is in view first, or an ended label keeps it.
- A stretch seen in one look has no length (`from` equals `to`): never drop it as empty.

## Whose ring it is (spec 2080, 28 December 2026)

- Shirt colour alone cannot tell white in the shade from a dark coat. The players run and the whole-pitch view overrule it, but only together (`withSides`).
- **Ask at the moment as well as over the stretch.** A tracker's number is on somebody else for a second or two inside a stretch; judged by the stretch alone,
  one of ours lost his ring about one time in four in the parts looked at.
- The same goes for standing still: go by the person (`identityIndex`), not the tracker's number.
- A ring turned to ours makes a number possible that was hidden before. Check the numbers after any change to the rings, not only the rings.
- To judge a change, draw single looks at random and cut them from the film. Counts looked fine while our own players were losing their rings.

## One label handed from player to player (spec 2060, 28 December 2026)

A shirt names a stretch of the tracker's label before its first reading, so where the label came off one of ours just before, that player was named as the
other. The worker's `squad_relay.py` cuts such stretches at the end of a players run. Do not loosen it to "a label where he was lost and where he is found
is him": that was wrong most of the time, because he is usually lost behind somebody. The same stretches taught the shirt reader wrongly; they no
longer do. `cli film-people` gives a finished run the rule in under a minute and the gateway has its counts done again by itself.

## A number on the wrong person (spec 1990, 28 December 2026)

- A shirt read on one stretch names every stretch joined to that person, so one wrong join puts a number on a team-mate for half a minute.
  `filmSettle.ts` puts it right where no shirt read on the stretch itself says so and the whole-pitch view has one other player.
- **Never trust the whole-pitch view just because it disagrees.** Where a shirt was read on that very person the shirt was right 1,019 times of
  1,019. The view decides only two things: a stretch with no reading of its own, and which of two people with the same reading has the number.
- Ask it over a second and a half either side, never at one look: a number jumped between two people each time the link blinked.
- Off the pitch looks prove nothing, and two reads can both be wrong: a man in a pale coat was our 4.

## A kit nobody has taught the shirt reader (spec 2040, 29 December 2026)

- **The number alone is not enough, and one picture never is.** The number model is wrong about once in five on a single picture. By player, from the number only,
  it named 59 of 64 right; with how he looks and where he is and can have got to as well, 75 of 76. Owner: always all three.
- **One teaching of the reader wins or loses by luck.** Four teachings of one recipe gave one pass and three refusals; their weights averaged beat every one of them. Since
  30 December the reader is always four averaged, and must be 0.7 sure (`sure` beside the weights).
- A shirt half turned away reads as 1 or 11. Ask for looks and movement to agree before a 1 or 11 teaches.
- The model only teaches, on the MacBook, when nothing waits. It never numbers a match.
- A side's usual colour comes from the passes the app saved for it. Two kits closer than 15 are left alone.
- When an exam picture and the reader disagree, look at the picture: some are the tracker having changed person, and the reader is right.
- A script started over plain ssh on the MacBook has no ffmpeg on its PATH; graphics memory can run out when two jobs read at once, and the script that
  started them may still say "done". Count the answers.

## The shirt reader teaches itself (spec 1880, 28 December 2026)

- The version in use is `<runtime>/shirt-reader/active.json`, not the `shirt_net.npz` in the code: that one is only the first version. Both
  Macs get it by `model_sync` (role `shirt_reader`), so a players run never mixes two readers.
- An example is a person whose own shirt was read three times or more, nine in ten the same. Asking for agreement matters while the reader is
  weak: 0.7% wrong with it, 4.4% without. With today's reader none of 11,013 was wrong.
- The parts named in `by-eye/exam.json` never teach. Add a part there before it is read by eye for judging, never after it has taught.
- The match kept out must be one the version in use never learnt from (`knows` on its card, `taught` in `exam.json` for the built-in). The first
  round kept out Studley, which it had learnt from, and lost for that alone.
- One digit may be half of two: a 14 or 16 seen from the side reads 4 or 6 many times in a row. Raise `reader_lessons.RULES` with any
  change to what teaches.
- Whatever starts or stops a players run, never write `active.json` by hand while one is going: use a `reader-use` request.

## Teaching the shirt reader from the match video (spec 1810, 27 December 2026)

- Read people by eye, not pictures: give each follow track near the camera the shirt on its back, then teach every picture of
  that person as "this number or no number". A front or a side is then never taught as a number, and a 17 read as 7 has nowhere
  to go but 17 or nothing. Add the pictures the reader already reads as the person's own number, taught as that number, or it
  learns to say nothing: alone, "number or nothing" reads a third as often.
- The spec 1650 way (take on pictures the reader agrees with itself about) cannot fix a confusion: it found 17 pictures of shirt 17.
- A shirt with nobody in the taught parts drifts towards its look-alike once the look-alike is taught (7 towards 17). Teach both.
- Keep one part read by eye and out of everything until the end. The parts used to choose a recipe are no longer a test.
- **When the reader gets better, measure the app's rule again.** A rule that "moved nothing" with one reading in ten wrong (who
  has a number when two people claim it) was worth three points once the readings were clean. Check a changed rule on the old
  run too: a rule that only works with clean readings will hurt every match the reader was not taught on.
- A follow track can be two minutes long and two people: never let readings from one end of it claim a number at the other end.
- At RCW v Stratford the reader reads numbers on adults in dark tops and the kit check lets them through. Open.

## A number belongs to the person in the picture (spec 1750, 27 December 2026)

- The people of the match video are tracked well: one of ours near the camera is one person for 22 seconds at the median, and 98.7%
  of sure shirt readings on a person agree. The link from that person to a whole-pitch track is what wanders, for seconds at a time
  and onto tracks that are not ours. Anything decided through the link of the moment inherits that.
- So `squad_tracks.json` carries `film`: every shirt in our colours read surely on the match video, by the person there (`follow`),
  whatever they were linked to. `followNumbers` counts those for the person directly; two readings make a person ours, and the number
  then holds for as long as they are in view. `whoOnFilm` credits passes and shots the same way. A run without `film` behaves as before.
- Where two people claim a number, the one whose own shirt was read has it. Before this a person who had the number through a wrong
  link kept it from the player it had been read on forty times.
- Judge numbers over each person's whole time in view, against shirts read by eye, and count "right but drawn as not sure"
  separately: the owner sees a dashed badge on an obvious player as a mistake. A yardstick made only of moments between two readings
  flatters any rule that uses the readings (it said 99.6% where the whole-life figure was 93%).
- Tracking every second frame instead of three a second lengthens tracks (22 s to 35 s with ByteTrack) but was not what lost the
  numbers; it costs about 70 minutes a match. PARSeq untrained is useless on our torso pictures (25 of 351).
- The reader mixes 6 with 16 and 7 with 17 in both directions at Studley, so "a second digit is lost more often than invented" is
  only half true here. Turning that rule off or on moved two labelled parts by under three points either way.
- The 2D map (`mapNumbers`) shows, for a track linked to a person in the picture, the number the video shows on that person, and
  the track's own number for everybody else, one marker a player. It follows the Tags / Shirt numbers / Off switch like the video.
- **A match with no shirt read shows no numbers** (owner decision 045, spec 2410). `shownAs` turns the default "shirts" into "off" there, where it used to
  turn it into the app's own numbers; those looked like wrong shirt numbers. Two kinds of "off" follow: chosen (nothing drawn, clicks do nothing) and unread
  (nothing drawn, a click still asks who somebody is). A new place that draws numbers must go through `shownAs`, not `savedShow` alone.
- Scratch work, pictures of children, never commit: `~/Football-Memories-Workspace/research/ident-1720` (`truth/*.labels.json` are
  the by-eye labels of parts 1 and 4; `sim/real.sh <players run> <name>` scores the app's own code on them).

## Keeping a player's number (spec 1700, 26 December 2026)

- Low sun sorts pictures by light, not by player. Stretches read as one number show which directions are light (`squadLight`).
- More "players" than places on the pitch is the sign of it: a group with others' numbers read on it is them in one light.
- The match video's link to a pitch track jumps to a neighbour 10 to 22 times a player-minute. Draw numbers through
  `followNumbers`, never from the link of the moment.
- Count numbers shown twice and numbers on the other side whenever a rule holds numbers longer: right and wrong alone looked
  splendid while 73% of moments had one number on two people.
- **The number on the video is not the shirt number.** It is the app's own: keeper 1, then 2 upwards in shirt order (`squadTags`), as the
  owner asked in spec 1470. At Studley shirt 9 shows as 7, which reads as a mistake. Compare players, not badges, when judging. Decision 040: it stays so.
- The close-up film gives 11 to 38% more readings than the whole-pitch video alone (`squad_close` in the worker).

## Who a pass or shot belongs to (spec 1690, 25 December 2026)

- **A track can be theirs, then ours.** Never decide a track's team once: our stretches of it are kept (worker `squad_tracks._worn`).
- **Links from the follow camera blink.** To say who did something, the nearest sure link within a second will do (`whoFollowed`).
  Never use it for drawing.
- **More credits is not better on its own.** Check new ones against shirts read by eye with the app's answer hidden. The first
  version was right on 82 of 94; not crediting where another of our numbers is read nearby made it 71 of 76.

## Publishing from the page (spec 2000, 28 December 2026)

- Which kit is ours comes from Veo's sides of the same moments (same kind within 5 s): decisive in all 42 published parts. That cannot show a match Veo has the wrong way
  round as a whole; the kit worn in the team's other matches can, but a change kit looks the same (Stratford), so it only asks.
- A players run (`match-identities`) is made from a part's clip and holds the same files: leave it out when looking for a part's run, or it is taken for the newest.
- One team has never had more than 85% of the ball in a published part. Above 92% has meant misread shirts (spec 1650).
- The worker joins a match's video only for a record with neither `timeline.json` nor `match.mp4`, so the first seven are never touched.

## Assists and chances made (spec 2430, 30 December 2026)

- A shot's time is the moments model's and a pass's is the ball path's: they can be a second apart, so the pass to the scorer may be
  listed just after his shot. `leadUp.ts` allows 1.5 s (`SAME_KICK_S`).
- The scorer is often two of the tracker's numbers around the shot: his run reads as a pass to himself and his shot as a pass by another
  number. Compare people with `onePlayer` (tracker number, sure player, or the players run's person), never the tracker number alone.
- Do not credit a passer because nothing says the receiver was somebody else: tried on eight matches, one of five such goals was wrong on film.
- **A restart read by the moments model is often open play (spec 2590, 1 January 2027).** Of 30 corners and throw-ins that made chances, about 11
  were open play on film, scored as high as the real ones. The app's own `ball_out_of_play` is what tells them apart: every real one had it within 30 s
  before with no other restart between. `leadUp.ts` now asks for it (`OUT_BEFORE_S` 35 s) in parts that read the ball going out. Ball positions on
  the pitch around restarts did not separate them (too many stray ball tracks).
- **Is the ball still before it? (spec 2590, second round).** Even after a real ball-out, the model names restarts in open play. On film a real corner
  or throw-in has the ball placed or held; open play never stops it. The worker (`restart_ball.py`) writes `ball_still_s` on every corner and throw-in
  of `match_moments.json`: the longest time one ball of the chains stays within 0.004 of the picture, 4 s before to 1 s after. The page drops a
  restart under 1 s (`STILL_S`). Blind on 24 unseen restarts: under 1 s, 2 of 12 plainly real; 1 s or more, 9 of 12. The library version keeps no word
  of it: `filmReading` in `appMatch.ts` takes it from the part's file by the moment's place and time, as for a shot's save. A real corner whose ball
  the chains see moving (Wolverhampton 60:26, 0.4 s) is lost.
- **The pass the scorer was played, from the picture (spec 2640, 1 January 2027).** Where the known lead-up pass went to a team-mate and a
  third player shot, the ball at somebody's feet in the picture (ball chains + tracked boxes, within one body height of the feet, the ball's
  size fitting the person) shows who had it: the receiver then whoever shot for two sightings or more, nobody else for three between, was the
  receiver's pass on film (7 right, none wrong, 3 unreadable of 10). With whoever shot seen once it was as often no pass at all (the receiver's own shot saved, whoever shot scoring the rebound). The same
  picture holders are poor at finding passes from nothing: before goals with no lead-up the nearest feet are mostly an opponent's the ball
  rolled past, and a team-mate standing by a placed ball at kick-off looks like a passer. `track_links.json` joins tracker numbers more
  freely than the players run; the page uses the players run.
  Picture holders cannot name a scorer by themselves either (2 Jan): of 13 goals where somebody else held the ball near the shot,
  film showed the named scorer striking it in 8, could not tell 5, and never showed anyone else (the other holder was a false
  ball, a spectator, a coach, an opponent, or the player whose shot was saved before the rebound went in).
  Judge any scorer on whole frames that run past the ball going in: cropped frames ending at the marked shot miss rebounds.
- The assists credited to players are mostly right on film (about 12 of 16, none plainly wrong); more of them need passes the app misses. A receiver's
  tracker number handing over to the shooter's is already joined by the players run's `person` (Studley 26:29 is credited); a positional join on top
  changed nothing.

## Crosses, balls won and the far wing (spec 2470, 31 December 2026)

- **Veo's camera stands by the y = 0 touchline** (`veo_geometry.json` `view.camera_m[2]` negative, about -26 m, on all eight
  published matches); `nearSide()` in `veoPitch.ts` reads it. Pitch positions on the far wing are poor: a player in midfield is
  placed on the far touchline. Of 18 judged crosses from there, 15 were not crosses. Anything that hangs on "on the wing" should
  ask which wing.
- **Judging a moment from four stills needs a close crop that follows the player** (720x405 shown at 960x540): with the whole
  frame, 49 of 80 balls won were unsure because the ball could not be seen; with the close crop, 29.
- About 6 in 10 balls won are right; the wrong ones are possession flickering to the nearest of the other side while one team keeps
  the ball, and restarts. Not changed yet.

- Spec 2540 (31 Dec 2026): Veo's tags decide nothing where the app's model read the match (rule 90). A shooter the page is not sure of
  is who he surely was within a second before the shot (`carriedToShot`), never after it; `struck_shirt` on a shot is a shirt read by eye.
- **Who shot, measured again (spec 2670, 2 Jan 2027).** Held out, the live weights and rule name 129 of 155 of our shots. Strikes 0.75 s or more from
  the marked time are half wrong; other blends, a strike moment from the ball's picture, eight networks and the rule asked at the network's time
  gained nothing. Two "our shots" are their defenders' clearances (spec 2680). More matches to learn from, or a strike time read from the film itself, would help.
- **Who shot where no shirt says so (spec 2560).** The worker's `namer.npz` writes `film[].shooters` on the players document and the page asks it last
  (`namedAtShot`). It follows the shot times: after changing a finished part's moments, run `cli film-people`. The network makes little of a number being on
  somebody else in view when the looks are plain, so the page rules that out itself. A match with three players is not like a real one: test it with a full squad.
- Spec 2520 (31 Dec 2026): passes are the rule's candidates judged by `passWeights.json` (`passJudge.ts`). On film
  most wrong passes were the ball never seen between the two; the picture (ball at the feet, who is nearest it) told
  them apart far better than pitch places, which are a metre or two out. Ball points `carried` or `held` are not
  sightings: `labAnalytics` hands their kind to the pass measures (`ballKinds`). A weights file trained on other
  measures is refused, so a new measure needs a retrain (`research/passes-2520`).

- Spec 2530 (31 Dec 2026): balls won are the rule's candidates judged by `wonWeights.json` (`touchJudge.ts`). On film
  most wrong ones were no change of possession (stoppages, goal kicks, the ball staying with one team). Crosses have
  measures and a probe but stay a rule: 56 in eight matches is too few to train.

## A video with graphics over it must play inline (1 January 2027)

Every `<video>` with graphics drawn over it needs `playsInline`. Without it iPhone Safari plays the video in its own
full-screen player and the rings, numbers and analytics stay behind on the page (the owner saw Player Tags on a phone
with no graphics; `LabVideo` lacked it, `WholePitchVideo` had it). Android and desktop play inline either way, so only
an iPhone shows the fault.

## How a ball was won (spec 2610, 1 January 2027)

- `ball_won` tags carry `how` (tackle: taken at close quarters; interception: the loser played it at least
  `pass_min_m` and stood at least `tackle_m` away) and `from_track_id`. The gateway's `LibraryTag` must list any new
  tag field, or saving a library version is refused (extra fields forbidden).
- The app sees very few of our passes intercepted (2-9 a match for the whole team): no pass accuracy from them.
- Per-player pass counts are 20-30% of a person's log on the same games; the loss is in the pass rule's candidates,
  not in naming players. Threshold changes (3 m passes, 1 s ball hold, 2 m reach) moved counts by 0-3.

- Checked on film (spec 2690, 2 Jan): about 6 in 10 shown balls won are real whichever the kind, and the kind is right
  about two in three of those; about 1 in 7 film changes of possession are found, and 67 of 72 misses have no
  candidate at all (spells never change team there). A track labelled with both teams makes a ball won whose winner
  and loser are the same track (24 of 310): the loser is then wrong.

## Who has the ball: picture, not pitch map (spec 2620, 1 January 2027)

- On 47 passes read on film, the pitch-map rule (within 1.5 m) sees the passer and then the receiver with the ball
  in 17; the ball chains plus the tracked boxes, in the picture (ball within one player height of the feet), in 27,
  as good as detecting the ball 10 times a second. Build any new possession logic on the picture.
- The ball flying over someone lands on their feet in the picture: ball size against the player's height and a bend
  in the ball's path separate a touch from a fly-by only partly.
- Tags, pitch tracks and film cards number people by detection track; `track_links.json` joins those to pitch tracks.
- Spec 2630: passes found in the picture (`passLinker.ts`) are added to the pitch map's where it has none within 1 s.
  A synthetic scene where everybody stands still reads as play stopped (`slow_players`), so no picture pass is added
  there: give a test scene people running. More film cards stopped helping the judge after about 1,000: the measures
  are the limit. Passes added change lead-ups, so check changed goals on film after any pass change.
- Spec 2660: the Lab carries an unseen ball with a player only within 0.5 s of a real sighting (`CARRY_REACH_S`);
  further out the player had usually passed it on (21 right, 82 wrong on the spec 1300 frames). Ball height from
  picture size, facing from the pose model on crops (players ~84 px), and a kick measure all added nothing to the pass
  linker held out. The research probe reads other ball chains with `CHAINS=after-2460` (refresh-2440), nothing live.
