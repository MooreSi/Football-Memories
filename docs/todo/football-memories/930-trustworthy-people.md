# 930: People you can trust: identities, teams, sideline, ball

**Status:** Parts A, B, C deployed; Part D (ball) tried twice, not shipped (30 November 2026)
**Sensitive:** no (worker analysis, gateway file list, Video Lab decisions; no account, credential or library change)

## Owner request (29 November 2026)
"The video analysis is still having difficulty properly identifying the players to the correct
team, even when the players are tagged they often lose their tag or sometimes players switch
tags ... you don't carry that manual tagging into future frames ... ensure sideline people don't
get tagged ... fix the ball identification ... Veo/Hudl grade match analytics." New models,
weights and training data are allowed where needed.

## What is wrong, measured (NL vs Boldmere dca3fdc1, 4 min follow-cam, 89 owner labels)
1. **A label lives on one tracked stretch and stretches are short.** 662 stretches in 4 minutes,
   median 2.0 s. The 89 labels cover 22% of the people detected; everything else is decided by
   shirt colour.
2. **Stretches jump between people.** The tracker (3 frames a second, torso histogram) hands a
   track from one person to another when they cross. Of the 20 tracks whose appearance changes
   most mid-track, 7 of 8 looked at are two different people (referee then our player, our
   player then theirs, a hooded spectator then a player). A label on such a track tags both.
   Three of the owner's 27 non-sideline labels sit on such tracks.
3. **Shirt colour cannot tell a blue coat from a blue kit.** Far-touchline adults and
   substitutes take the opponent's team; people in black take ours; the referee loses his tag.
   Trained on some labelled people and tested on others (5 folds by track): torso colour 65%
   right; the worker's appearance model (SportsReID embedding of every detection, class vote
   per track) players 94-100%, referee 99%, sideline 69-97% depending on the classifier.
4. **The follow-cam cannot give persistent identity.** Players leave the picture on every pan.
   Every-frame detection with a stronger tracker lifts label reach from 21% to 45-50% on the
   same clip, not to 100%. The whole-pitch panorama (everyone always in view, Veo's metres)
   is the source for a player kept all match.
5. **The ball marker takes spare balls off the pitch** when the match ball is unseen.

## Approach (how others do it; see tracking-research.md)
Sports trackers that hold identity (Deep-EIoU, GTA-Link, the SoccerNet game-state entries)
track at full frame rate, then repair offline: cut tracklets where the person changes, join
tracklets that are the same person, and vote team and role over the whole identity.

### Part A: identities (worker)
- Embed every sampled person detection (the ReID model already on both Macs).
- **Split** a track where its appearance changes for good.
- **Stitch** pieces into identities: same look, a reachable place (pitch metres on whole-pitch
  runs, camera-compensated image position otherwise), never two pieces at one moment.
- Output `identities.json`: every identity's pieces (track, from, to) and its views.

### Part B: teams and roles decided on identities (worker + lab)
- With no labels: two kit clusters among people moving on the pitch are the teams; one mover on
  the pitch in neither kit is the referee; people who stand at or beyond a touchline are sideline.
- A label carries the moment it was made, applies to the whole identity, and teaches a
  classifier on the embeddings; every other identity is decided by that classifier, voted over
  the identity. Labels remain the only thing shown as "you".
- Sideline people get no team, however their clothes look.

### Part C: whole-pitch tracking for Veo
- Track the panorama at a higher rate with the split/stitch repair, so a player keeps one
  identity through a window and across consecutive windows of a match.

### Part D: ball
- Only balls on the playing area can be the match ball; one physically possible path
  (best path, speed limit) through the candidates; the panorama's ball where the follow-cam
  has none.

## Acceptance
Scored on the owner's labels (held out by track), assistant frame audits (stated as such) and
track statistics, before and after, on NL vs Boldmere and the Leamington whole-pitch windows:
label reach, label purity, players right / wrong / unassigned, sideline people given a team,
identity length, ball shown on the match ball.

## Results

### Parts A and B, follow-cam (built 29 November 2026)
- Worker `codex/pro-tracking` 0034830+: `identities.py` (cut, stitch), `people.py` (every sampled
  person embedded, camera step between samples: ORB, then sparse flow, then phase correlation),
  written by review preparation as `identities.json` (pieces per person, up to 12 looks each,
  int8 base64; NL vs Boldmere: 3.2 MB, +2.7 min for a 4-minute window on the mini).
- Gateway `codex/people-identities` 394580e: serves `identities.json`; a review may carry
  `label_moments` (one per labelled track, inside the clip).
- Lab (`identityLayer.ts`, `decisions.ts`): rows take their person's key, so the kit vote, your
  labels and the look-alike model work per person; a label made on the video stores its moment
  (`label_moments`, its own review field: the label's shape is unchanged) and belongs to the
  person the track was then; a look-alike of your sideline people or referee is never given a
  team by colour. Older runs get "Update people" (a new run; labels carry over).
- NL vs Boldmere dca3fdc1 with the owner's 89 labels, lab decisions before -> after (14,414
  sampled detections): opponent player 6,141 -> 3,178, sideline 1,974 -> 4,697, referee
  355 -> 650, our player 3,521 -> 3,424; 2,492 detections moved from "opponent player" to
  sideline. Assistant visual audit (not owner ground truth) of four frames not used for tuning
  (0:50, 2:20, 2:49, 3:19): about 50 players and referees on the pitch, 48 right, 1 unassigned
  (a near player cut by the frame edge), 0 on the wrong team; every far-touchline person
  sideline; 1 bag by a goal still tagged. Before, in the frames looked at: 4-8 sideline people
  per frame on the opponent's team, the referee untagged or ours in 2 of 3, 2 dark-clothed
  adults ours.
- Identity reach on a follow-cam is modest and stated as such: 662 tracklets -> 705 pieces ->
  577 people; label reach by continuity 22% -> about 27%. The lift comes from the look-alike
  model working on clean people, not from longer tracks.

### What the experiments ruled in and out
- Every-frame detection on the follow-cam (5x compute): label reach 21% -> 45-50%, tracks no
  longer; not adopted.
- Whole-pitch panorama, Leamington 108 s, same detections: today's pitch tracker 153 tracks
  (38% of detections in tracks over 60 s, 1.4% off-kit samples) for about 21 people; a Kalman
  filter with size-scaled noise 52 tracks (78%, 0.14%). Today's tracker gets worse with more
  frames (217 tracks at 15/s): it reads position jitter as speed. More frames did not beat
  3/s with the Kalman filter (15/s: 77-98 tracks), so the gain costs no compute.
- Look-alike models by person, held out: nearest labelled example (mean over looks >= 0.6,
  0.03 clear) sideline 49/52, referee 6/7, players mostly abstain (2 wrong of 75); a ridge
  classifier players 12-13/14, referee 6-7/7, sideline 35/52. The lab uses the first and lets
  shirt colour decide players.

### Part C, whole-pitch Veo runs (built and deployed 29 November 2026)
- Worker `pitch_tracks.KalmanTracker` (constant-velocity Kalman filter in the whole-pitch view,
  noise 0.25 body heights, strong detections first, tracks confirmed at their third sighting,
  flickers dropped) replaces the first pitch tracker for people. Real end-to-end run on a match
  it was not tuned on (RCW vs TFA Lions, 3 min, scratch): pitch tracks 548 -> 145; detections in
  tracks of a minute or more 29% -> 61%; in tracks of 150 s or more 0% -> 34%. Cached Leamington
  detections (120 s): 192 -> 53 tracks, 44% -> 80%, off-kit samples 1.8% -> 0.24%. Stage time
  unchanged (459 s for 3 min; review preparation 124 s with identities).
- Lab `joinByPitchTracks`: follow-cam people linked to one pitch track (70% of their linked
  samples, at least 2, never two people on screen together) are one person, so a label follows
  the player while the panorama keeps them. TFA Lions: follow-cam detections belonging to a
  person followed for a minute or more 13% -> 41%; two minutes or more 0% -> 26%.
- Lab `sidelineByPitch`: a person who stays beyond a touchline by over 1 m (goal line 2.5 m) by
  Veo's metres at 85% of their linked moments is sideline with no label. TFA Lions: 1 person
  (nobody else stood in the 6 m band the panorama stage keeps). It cannot tell another group
  training on the same big pitch from the match; that still needs a label or a confirmed pitch.
- Match moments (model v3, trained on the old tracker's tracks) on TFA Lions old vs new tracks:
  12 vs 11 moments, kinds matched to Veo's within 3 s 5 vs 4 of 10 (one shot no longer flagged).

### Sideline people with no labels, follow-cam runs (29 November 2026)
- `sidelineByStillness`: a person followed for 8 s or more whose middle place is within 4 m of the
  far touchline (or beyond it) and who stays within 4 m of it nine-tenths of the time is sideline.
  NL vs Boldmere against the owner's labels: 33 of 57 labelled sideline people and none of the 24
  labelled players, keepers and referee. Without the 8 s bar it caught 52 and still none, but a
  winger pausing by the line would count. Far side only: with both touchlines it took our number 8
  waiting by the near line (33 detections); the camera stands on the near side.
- With none of the owner's labels the lab now marks 3,383 of the run's 14,414 detections sideline
  (0 before; 4,697 with all 89 labels); one frame looked at: the far-touchline group grey, every
  on-pitch player left for the kit decision. With the labels nothing changes (0 detections differ).

### Part D, ball: tried, not shipped
- Rule tried in the lab: a ball that turns up again at one spot off the pitch (3 sightings over
  8 s) is a spare. On NL vs Boldmere it removed the ball beyond the fence, and with it about a
  dozen real sightings (a kick-off among them): with the spares gone, the best path no longer
  picks up short isolated stretches of the match ball. Net effect not clearly positive, so the
  change was reverted before any commit.
- The limit is unchanged from 28 November: the detector finds the match ball in too few frames
  for a path rule to rescue. Next step is ball training data from the owner's footage (the
  Training tab's ball labels) and the panorama's ball on whole-pitch runs.

### Part D, ball model v3: trained, not deployed (30 November 2026)
- Training data mined from the owner's own footage with no hand labelling: the live ball model run
  at a low threshold on every second frame of 11 clips from 8 matches, candidates chained through
  camera motion, and only chains that move (40 px of ground within half a second, at least two
  confident sightings) kept: 546 chains, 6,326 tiles, 6,052 ball labels, 2,359 of them faint ones
  the live model would not have shown. The three scoring matches were left out.
- Ball v2 fine-tuned on that plus the earlier sets (2 passes, 7.4 hours on the mini).
- Held-out frames (RCW v CG 60, Stoke 31, Wolves 60), v2 -> v3, frames in which the match ball is
  found / false balls. At the live setting (0.40): 39 -> 41 / 25 -> 27; 18 -> 18 / 12 -> 10;
  28 -> 27 / 3 -> 4. At 0.25: 42 -> 42 / 38 -> 31; 19 -> 19 / 25 -> 21; 33 -> 30 / 8 -> 8, with
  15 new candidates not looked at; if every one were the match ball the best case is 44, 20, 32.
- Not clearly better on matches it has not seen, so it is not deployed and ball v2 stays live.
  Reading: labels mined from what the model already half-finds teach it little; the frames it
  misses (ball against legs, in the air, far side) need labels from a person or a stronger teacher.

### Not built yet
- Ball (see Part D). Sideline people with no label on follow-cam-only runs (the look-alike
  model needs a few labelled ones; whole-pitch runs use Veo's metres). Identities across
  consecutive windows of one match. Shirt numbers as identity evidence. Owner-truth scoring:
  every audit here is the assistant's.
