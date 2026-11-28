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
