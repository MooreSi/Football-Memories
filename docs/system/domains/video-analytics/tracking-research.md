# How others track players and the ball (research, 28 November 2026)

Owner request: "research online to understand how others are tracking players successfully for
amateur football ... would roboflow help with models". Read 28 November 2026; re-check licences
and versions before downloading anything.

## Teams

- Roboflow's football pipeline (`roboflow/sports`, `sports/common/team.py`) decides a team per
  detection, never per track: SigLIP (`google/siglip-base-patch16-224`) embeds each player crop,
  UMAP reduces to 3 dimensions, KMeans splits into 2 teams. It is fitted on crops sampled every 60
  frames of the match, then predicts every detection of every frame, so a tracker losing a player on
  a pan cannot lose the team. Goalkeepers take the team whose centroid is nearest; referees come
  from a detector class.
- The same per-detection idea is what fixed 261122 Wolves here (colour learned from your labels,
  decided per sampled detection, smoothed along the tracklet). Our shirt colour is one torso median
  per detection; a per-detection appearance embedding (SigLIP or the SportsReID model we already
  run) is the next step when two kits are close in colour. We compute ReID for about 6 views per
  track, not per detection, so that needs a worker change and a compact (PCA, int8) export.
- SoccerNet game-state baselines (TrackLab / sn-gamestate) use a fine-tuned YOLO detector, a
  tracker with re-identification and a per-video clustering of ReID embeddings for team. Amateur
  repos report colour-only team assignment failing on stripes, similar blues and hard shadows.

## Ball

- Roboflow uses a separate ball model on every frame, run on 640x640 slices of the 1920x1080 frame
  (`sv.InferenceSlicer`), and `BallTracker` keeps the detection nearest the mean of the last 10
  positions. Slicing finds smaller balls but costs about 5x the detection time.
- Our COCO "sports ball" class finds the in-play ball in about 1 sampled frame in 6 on Hudl indoors
  (b0546a36) and the same share at 10 checks a second; path heuristics cannot fill that.

## Datasets on Roboflow Universe (licence as shown on the page)

| Dataset | Images | Licence | Fit |
|---|---|---|---|
| roboflow-jvuqo/football-ball-detection-rejhg | 1,237 | CC BY 4.0 | Bundesliga broadcast; model recall 78% |
| roboflow-jvuqo/football-players-detection-3zvbc | 372 | CC BY 4.0 | ball, player, referee, goalkeeper; broadcast |
| david-carvalho/futsal-ball-detection | 2,940 | CC BY 4.0 | indoor hall, raised camera (close to Wolves) |
| sc-coaching/veo-football-detection | 847 | MIT | Veo camera; ball, referee, linesman, team_a/b |

The owner's own Training labels add ball positions on their footage; a crop cannot show whether a
ball is in play, so those labels mean "a football".

## Not done, needs the owner

Downloading datasets and installing a training package (ultralytics, in its own environment, not
the worker runtime) both need the owner's go-ahead. Uploading match frames to Roboflow's hosted
models for a quick test would send footage of children to a third party: do not, unless asked.

## Role model tried: appearance alone does not carry roles across matches (28 November 2026)

Owner: "also train the role detector". Built as a classifier on the people the detector already finds
(player / goalkeeper / referee / not a player), head trained on the worker's pinned SportsReID
embeddings (Core ML, Neural Engine; no download). Train: Universe players + Veo sets and every person
in the frozen spec 760 audits and kept track labels of RCW v CG, RCW v RMC and the Veo trial (8,105
crops, 465 "not a player"). Test: this session's assistant audits of Wolves (2 windows) and Stoke.
- With a "not a player" class: Wolves 46-50% right (players and referees called spectators); "not a
  player" only came from amateur Veo footage, so the class partly learned the footage, not the role.
- Without it: Wolves 78-80% (players 90%, referees 49-66%, keepers 41-62%), but Stoke 32%: 69 of 187
  players called goalkeepers.
- Not wired in. Referee and keeper kits change every match; the lab's per-match kit learning from
  your labels already reaches 96-98% on players' teams. What does carry across matches is context
  (standing off the pitch, adult height beside the players, standing still on a touchline), which
  the lab already uses (outline, sideline tracks, one referee on the pitch). Files:
  `~/Football-Ball-Model/role/` (crops, emb.npy, index.json), `tools/role_*.py`.

## Pitch keypoint model tried; marking our frames (28 November 2026)

Owner: "build the pitch keypoint model", then "mark some of our frames for the pitch model".
- YOLO11m-pose on Roboflow football-field-detection v18 (317 broadcast images, 32 keypoints of one
  adult 11-a-side pitch, CC BY 4.0, downloaded through the owner's Chrome), stopped at epoch 23 of 60
  (see the GPU note below): keypoint mAP50 0.013 on its own broadcast validation images. On the spec
  700 hand-marked lines it found halfway points on Villa v Stoke and RCW v CG (median 1.8% and 4.1%
  of frame height off), nothing on any goal line or on RCW v RMC; on Wolves and NL its points are
  scattered over open floor/grass. Not wired in.
- Marking: the template describes one full-size pitch, but our frames show youth pitches laid inside
  or across 3G pitches with several overlapping line sets (NL, RCW Townsend Meadow) and an indoor
  futsal court overlaid with other courts (Wolves). Which painted junction is which template point
  cannot be told reliably frame by frame, and the model's own proposals on our frames were scattered
  (no pre-labels). No labels were made: wrong ids would teach the model wrong. What is reliably
  markable is the centre circle and halfway line where visible. In-domain labels of the GAME's pitch
  are best collected with the lab's pitch marks (spec 800: named points on the ground during review),
  four exist today. Tools for a careful attempt: `~/Football-Ball-Model/tools/{grid,snap,fit_check}.py`
  (fit the template to marks and draw every template line back on the frame as a check).
- GPU gotcha: two Ultralytics trainings on the mini's MPS at once starved the first (2.7 -> 11 s per
  batch for about an hour; the first minute looked fine). Run one MPS training at a time.

## Ball model trained and scored; on beside COCO (28 November 2026)

Owner: "Yes, build it". YOLO11m on the four Universe sets plus 954 in-domain tiles; full numbers in
docs/HANDOFF.md. Through the lab's own ball path it roughly doubles the in-play ball shown on indoor
Hudl (Wolves, match time it never trained on: 12 -> 20 of 39 frames) and ties COCO outdoors (RCW
38 vs 38, Stoke 15 vs 14), so alone it failed the gate (clearly better on RCW and Stoke). The owner
chose the combined detector, live on both Macs since 28 November 2026 (worker a0dda70).
- The two detectors miss different balls: the football model under-scores large close balls and
  small far ones that COCO is sure of (0.43-0.78), while COCO's low scores are flat disc cones.
  Ball model >= 0.40 plus COCO >= 0.50 kept the best of both on all three matches; that is what runs
  (`"ball"` entry with `"coco_threshold"` in the worker's detector.json).
- Two-Mac gotcha: the MacBook handshake compared only the COCO model's hash. Anything else that
  changes detections (here the ball model and its cuts) must be pinned in `remote-node.json` and
  checked in the probe and the detect reply, or a Split run mixes two detectors silently.
- Held-out gotcha: two Hudl clips of one match can overlap. Wolves c53dc2b1 (training) and
  1e923280 (test) are different files of `261122 U11 v Wolves (Game 4)` and share match time
  120-180 s (frames there differ by a mean of 2 grey levels). Check `hudl_match_id` and
  `source_time_s`, not the file hash, before calling a match held out.
- Lab gotcha: a run with a whole-clip refinement that carries balls (`dense_tracks.json` with
  `balls`) takes its ball path from that, not from `detections.jsonl`
  (`frontend/src/components/videoLab/decisions.ts`), so swapping the detector's ball rows changes
  nothing there until the refinement is rerun.
- Tools: `~/Football-Ball-Model/tools/{run_all,variants,score_path,union,sweep}.py` (model on every
  sampled time; job copies with only the ball rows swapped; path scored at labelled frames).

## Ball tracking: what else is out there, against today's faults (4 December 2026)

Owner: "investigate how you can improve ball tracking, look on roboflow, github, any other web
source ... this needs to address the current issues and work for grassroots football". Read
4 December 2026; re-check licences before downloading anything. Nothing was downloaded or run.

Today's faults (specs 940, 960, 970, 1000): the ball is hidden among players or in a keeper's
hands and nothing is shown; low sun hides a ball at a player's feet; the marker glides in a
straight line across empty grass between sightings up to 1.5 s apart, and shows nothing past
that; spare balls beside kit-wearing players; the motion trial fired on resting spares and
missed the big indoor futsal ball. Pixels are not the limit (spec 1000 trial 2).

Findings, most useful first:
- **Video-memory labelling.** A Hugging Face project (`build-small-hackathon/futheros-ball-rfdetr`,
  Apache-2.0, amateur phone and venue footage) labelled its ball with SAM 3 video tracking, kept
  frames where SAM 3 and an independent detector agreed (within 35 px), then added SAM 3-only
  frames on fast balls, where its memory holds the ball through blur. On their 3 videos (8 goals):
  zero-shot COCO 3/8, broadcast-trained 1/8 ("worse than zero-shot"), agreement labels 7/8, plus
  blur labels and slicing 8/8. Tiny sample, but it is the same lesson as ball v3: in-domain labels
  matter more than more data, and labels a detector found itself teach it nothing new. SAM 2/3
  seeded from our sure chain sightings and the owner's Mark-missed-balls boxes could label the
  frames between sightings (the low-sun and blur frames) on our own footage, locally.
- **Ball follows the player who has it.** Several papers infer the ball from players when it is
  hidden (EPFL "Take your eyes off the ball"; Kim et al. 2023, player trajectories to ball path;
  Peral et al. Dec 2025, ball and possessor from players and crops). Our path does the reverse:
  possession is read from the ball (`analyticsTags.ts`), and `ballAt` (`ball.ts`) draws a straight
  line or nothing. Carrying the ball with the nearest player between a sighting at their feet and
  the next one (and with a keeper who caught it) needs no model and targets the commonest miss.
- **Temporal heatmap detectors.** WASB (`nttcom/WASB-SBDT`, MIT, BMVC 2023): HRNet heatmap on
  3 stacked frames, constant-acceleration gating, no Kalman. On its soccer set (fixed cameras)
  F1 88.2 vs TrackNetV2 86.6. TrackNetV4/V5 and TOTNet (occlusion-aware) are tested on racket
  sports only; a Chalmers thesis found TrackNet weak on still or dribbled balls. Our motion trial
  was the same idea and lost; worth retrying only after in-domain labels with resting balls as
  negatives exist.
- **Datasets.** box2boxcam (`Thibault-GILLARD/box2boxcam-football-vision`; annotations CC BY 4.0
  on Hugging Face `Totorotibo84/box2boxcam-football-ball-detection-dataset`, code and weights
  AGPL-3.0): amateur iPhone footage, faces blurred, YOLO26s at 960 px raised recall 23% to 45% on
  their test match (149 small balls). Fits our far, small balls; the author asks that raw frames
  are not republished. SoccerTrack v2 (CC BY 4.0, gated, 10 university matches, panoramic 4K) has
  no per-frame ball: its `ball/` folder is interpolated between event anchors, so it cannot train
  or score a detector. Generic Roboflow Universe ball sets are broadcast or unlabelled as to camera.
- **Small-object heads and RF-DETR.** A P2 head helps balls of 6 to 16 px; RF-DETR's own guide
  raises input size for tiny balls. Not our limit (spec 1000 trial 2); a basketball study found
  YOLOv8n beat RF-DETR Nano.
