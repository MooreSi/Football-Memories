# 1110: SAM 3.1 trial: ball labels and kit masks, offline

**Status:** Done, 6 December 2026: no gain, ball-v2 stays (see Results). Started 5 December 2026 after spec 1080's v4-l / v4-m-more ended (owner: "run
it through to the end, no questions"). MacBook only.
**Sensitive:** no. Offline, on analysis windows already on disk. No Hudl request, no library file.

## What is wrong or missing today
- Spec 1080 labelled ball frames with SAM 2.1 base (Apache-2.0, CPU): it can only follow the ball
  between two clear detector sightings, from a box seed. ball-v4, trained with those 1,178 SAM
  crops among others, scored 77 found / 48 false on the 130 held-out frames against ball-v2's
  82 / 47, so it is not live.
- Frames where the detector never saw the ball at all (low sun, blur, a crowd) get no label.
- Kit colour is one torso median from a box; dark kits on dark 3G lose colour (7,217 of 47,959
  samples had none, video-analytics README).

SAM 3 (Nov 2025) adds a text- and example-prompted detector on top of SAM 2's tracker. SAM 3.1
(27 Mar 2026) adds Object Multiplex (up to 16 objects per pass, shared memory). Owner accepted
Meta's SAM License on Hugging Face on 4 December 2026 (spec 1080's open question).

## What changes
All in `~/Football-Ball-Model/` (outside Git, like spec 1080), new scripts `tools/t1110_*.py`:
1. **Setup.** Spec 1080's SAM work ran on the MacBook in `~/fm-eval/t990` through Ultralytics
   (`SAM2VideoPredictor`, `yolo-venv`: Python 3.12.13, torch 2.7.0, ultralytics 8.4.219). That
   Ultralytics already has `SAM3VideoPredictor` / `SAM3VideoSemanticPredictor` and loads SAM 3.1
   checkpoints (`build_sam3._load_checkpoint` maps 3.1's names onto SAM 3's), so no Meta package is
   needed. It does need `timm` and Ultralytics' CLIP fork, and would pip-install them itself into
   whatever venv runs it: so a copy, `~/fm-eval/t990/sam3-venv` (same pins as `yolo-venv` plus
   those two), never `yolo-venv`, the app's or the worker's. Weights: `sam3.1_multiplex.pt` from
   the gated `facebook/sam3.1` repo only (no mirrors), sha256 recorded here. Ultralytics runs it
   on SAM 3's tracker, so 3.1's multiplex speed-up is not expected; labels, not speed, are the point.
   Owner, 5 December 2026: "sam is accepted for use on the macbook, start this once the other
   training is complete" (the runs then going: v4-l on the MacBook, v4-m-more on the mini).
2. **Correctness on this Mac.** The rows spec 1080 compared, CPU against MPS (SAM 2.1 kept 7 gaps
   on CPU and 4 on MPS). MPS is used only if it keeps the same gaps as CPU.
3. **Ball labels, A: gaps.** Rerun `t1080_sam.py`'s job with SAM 3.1 in place of SAM 2.1, same seeds
   (sure chain sightings), same "lands on the next sighting" rule, same shape / cone / goal-wheel
   checks. Same 26 training windows, TFA windows held out.
4. **Ball labels, B: unseen stretches.** Text prompt "soccer ball" on stretches with no detector
   sighting. Kept only when the mask passes the same checks and a track of it reaches a detector
   sighting or a 1080 gap label within 1 s (provisional; agreement rule from the futheros project in
   tracking-research.md). A contact sheet of 48 random crops per source, counted by eye.
5. **Retrain.** ball-v5: ball-v4's recipe (YOLO26-M, imgsz 640, 8 epochs, same other sets) with the
   SAM 2.1 crops swapped for SAM 3.1 A+B crops. Then, only if time allows, the same with A alone,
   so what B adds is measured (1080 never split its sources).
6. **Kit masks** (owner, 5 December: "run the kit masks trial too"). Today's kit colour is
   `teams.observe_frame`: the median Lab of a fixed box (20-80% across, 25-60% down the person box)
   minus pixels matching a 1/3-size closed turf mask, vivid pixels preferred. On the owner's team
   labels (`runtime/kept-learning/<job>/review.json` `track_labels`, 37 reviews with players and
   keepers labelled by team), each labelled track's sampled detections get a second reading: the
   median Lab of a SAM 3.1 mask (text prompt "jersey" on the frame, mask kept when most of it lies
   inside that person's box; box prompt on the person as a fallback, the shirt then taken as the
   mask's upper body). Same frames, same pixels to Lab, only the pixel choice differs.
   Measured per match: share of detections with no colour, and team right by nearest kit centre,
   leaving each track out of its own centre. Reported overall and on the dark-kit matches.
   A win is proposed as a worker change in its own spec; nothing in the worker changes here.

## What must NOT change
- Nothing live: `models/detector.json`, worker code on both Macs, gateway, app and families' builds
  untouched. ball-v2 stays `ball`. A winner is only proposed, never switched on in this spec.
- spec 1080's files (`runs1080/`, `export1080/`, its crops, `t1080_*.py`) are read, not overwritten.
- The held-out 130 frames and the scoring script (`t1080_ball_score.py`) are used as they are.
- Batch work on the MacBook only; nothing runs on the mini (it serves the families). Never alongside
  another training job.
- The Hugging Face token stays in Hugging Face's own login store on the MacBook: never in the repo,
  a script, a log or a commit.

## Non-goals
- No SAM in the live analysis path; SAM 3.1 is a label maker only.
- No player identity (SAM 3 examples find look-alikes, not the owner's child).
- No pitch lines from SAM.
- No new app switch until a ball model beats ball-v2; then it goes behind the existing "New ball
  model" switch in the Advanced tab, in its own change.

## Open questions (and the provisional default in use)
- **Hugging Face login on the MacBook:** done by the owner, 5 December; access to the gated
  `sam3.1_multiplex.pt` confirmed (3,502,755,717 bytes, sha256 0567debe...41cb6 per the repo).
- **New packages:** only `timm` and Ultralytics' CLIP fork, in the scratch `sam3-venv`; nothing
  added to the app, worker or gateway.
- **Baseline:** if v4-l or v4-m-more (the runs this trial waited for) beats ball-v2 on the
  held-out frames, ball-v5 is judged against that model too, with the same recipe swap (SAM 2.1
  crops out, SAM 3.1 crops in) on the winning recipe.
- **SAM License terms:** the owner accepted them; the outputs (labels, ball-v5) stay local.

## Test plan
These are measurements, reported whatever they show.

| Test | Asserts | Negative control |
|---|---|---|
| CPU vs MPS on the rows 1080 compared | MPS used only if it keeps every gap CPU keeps | SAM 2.1 on MPS kept 4 against 7: the same check must catch that |
| Label sheets (48 crops per source) | not-ball share at or below 1080's 6 of 48 | include 1080's removed cone and wheel crops: the checks must reject them |
| ball-v5 on held-out 130 frames, beside YOLO26-L | found above 82 with false at or below 47 | ball-v2 rescored in the same run must give 82 / 47 again |
| A-only vs A+B (if run) | difference reported | same seed and epochs in both |
| Kit masks | colourless share and team right (leave-one-track-out) vs today on owner labels | today's reading recomputed by the same script must equal the run's stored `colour_lab` on those rows |

## Real-account check
None needed.

## Verification (filled in when shipped)
- [x] no app, worker or gateway code changed (docs only in this repo)
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] real-account check: not needed

## Results

### SAM 3.1 cannot track in Ultralytics 8.4.219 (5 December 2026)

First 10 gaps of kidderminster-rmc-w0 (SAM 2.1 in spec 1080: 64 gaps, 54 kept): SAM 3.1 kept **0 of
10**, every one "lost", on MPS and on CPU alike. Per frame: the prompted frame segments the ball
(object score +19.9), the next frame's object score is about -8.5 and the mask is blanked. A large
player prompted the same way is dropped the same way (-2.1 on frame 2). Control: SAM 2.1 through the
same harness, Ultralytics and GPU tracks the same ball on all four frames (object scores 3.6 to 7.2).

Cause: Ultralytics' SAM 3.1 support maps the checkpoint onto its SAM 3 network with
`load_state_dict(strict=False)`. The tracker's memory (`tracker.model.transformer`,
`tracker.model.maskmem_backbone`) is never mapped, so 160 of 741 tracker tensors (the whole memory
attention and memory encoder) stay random, with no warning. A remap does not help: SAM 3.1's
multiplex memory encoder takes 32 mask channels where SAM 3's takes 1, and its memory attention
layers differ. The image side (text and box prompts) loads in full except 8 neck tensors of the
fourth level (`convs.3`, `sam2_convs.3`).

Deviation (provisional, no owner question per "no questions"): gap tracking (A) uses **SAM 3**
(`facebook/sam3`, `sam3.pt`, the network Ultralytics' tracker is built for). The owner's Hugging Face
login already has access, and its LICENSE is byte for byte the SAM License the owner accepted for 3.1.
Text labels (B) and kit masks stay on SAM 3.1. Speeds alone on the M3 Pro GPU: SAM 3.1 about 4 s per
crop frame, SAM 2.1 about 1 s. Earlier runs slowed to near zero when the kit run (two 3.4 GB models)
and gap tracking ran together on 18 GB (swap 19.3 of 20 GB): one SAM job at a time.

SAM 3 (`sam3.pt`) loads in full (0 missing of 741 tracker and 1118 image tensors) and on the same first
10 gaps keeps **10 of 10, 18 labels**, on MPS (135 s) and CPU (298 s) with identical boxes (0.0 px
apart): MPS is used for the full run. The 8 neck tensors SAM 3.1 leaves unloaded (`convs.3`,
`sam2_convs.3`) are the level the backbone drops (`scalp=1`), so SAM 3.1's text and box paths are whole.

### Kit masks: no gain over today's torso box (5 December 2026)

13 labelled runs, 8 detections per labelled track, 929 detections. Two pairs of runs are the same
video and labels (5097091d = b9c46bdc, 6960e968 = dca3fdc1, sample.mp4 identical): one of each
dropped. Control (today's reading recomputed vs stored `colour_lab`): 87% within 3 Lab units, every
miss in three runs (5097091d, 5e5ebc6e, 8f522924), where seeking by time lands on a different frame
than the worker measured. Scored only where the control holds: 608 detections, 11 runs.
Team right (leave-one-track-out nearest kit centre; no-colour share was at most 2%):

| | today | "jersey" text mask | box-prompt mask | text, else box |
|---|---|---|---|---|
| own / opponent, all | **0.608** | 0.606 | 0.558 | 0.605 |
| own / opponent, dark kits (7 runs) | **0.651** | 0.635 | 0.601 | 0.636 |
| own / opponent, others (4 runs) | 0.526 | **0.552** | 0.474 | 0.547 |
| 3 kits incl. referee, all | **0.544** | 0.502 | 0.492 | 0.505 |

"Dark kits": a run whose own or opponent median stored L is under 90 (OpenCV Lab). The probe is weak
in absolute terms (one detection against track medians, no clustering) but like for like: the SAM
masks do not separate kits better than the fixed torso box, dark kits included. Not worth a worker
change. SAM 3.1 at about 4 to 6 s per detection would also cost far more than today's reading.

### Labels and crops (6 December 2026)

- Gap labels (SAM 3) on all 25 train windows, MacBook MPS, 5 Dec evening to 6 Dec morning; on
  nl-afc-birmingham-w0 SAM 3 kept 91 of 114 gaps (SAM 2.1 in spec 1080: about 85). hudl-sheffield is
  the weakest (76 of 207 kept, 107 missed at the end).
- Text labels (SAM 3.1 "soccer ball" walks): 25 windows, 3,007 labels from 3,731 frames asked,
  about 3 s a frame on the MacBook. Split with the mini (owner, 6 Dec): the mini took hudl-sheffield
  and wolves-w1 from the end of the list. The mini gets lossless frame packs from the MacBook
  (`t1110_pack.py`) because the footage stays on the MacBook. Check: kidderminster-rmc-w1 on the mini
  gave the same 23 labels as the MacBook. Speed on the mini: 4.6 s a frame at nice 20, 10.4 s at
  background QoS.
- Crops (`t1080_build.py`): `sam3` (gap + text) 2,535; `sam3gap` (gap only) 1,327; spec 1080's `sam`
  (SAM 2.1) had 1,178.
- By eye, 48 random crops each (seed 1): `sam3` about 3 doubtful (a cone, one box beside the ball);
  spec 1080's `sam` about 6 (cones, legs, an empty box).
- hudl-sheffield's SAM labels are wrong: the clip is variable-rate and `read_frames` seeks by time
  (asked for frame 1983, got 2016), so SAM was prompted and its crops cut on frames 33 to 100+ away
  from the rows' frames. By eye, 7 of 16 of its `sam3` crops were empty or on a player. Its 102
  crops were moved to `sam3-hudl-excluded/` (not deleted). The rest of `sam3` is Veo footage at a
  fixed rate, where seeking is exact. The spec 1080 `sam` set has 22 such Hudl crops too; ball-v5
  does not use `sam`.
- ball-v5 training: started 10:55, stopped at epoch 1 when the Hudl fault was found, restarted
  about 11:25 on `sam3` without Hudl (2,433 crops): yolo26m.pt, 8 epochs, sets
  colour,b2b,v1,ours,sam3, batch 8, about 45 min an epoch. So ball-v5 differs from ball-v2 in two
  ways: the SAM 3 labels are added, and no Hudl SAM crops are used.

### ball-v5 on the held-out frames: no gain over ball-v2 (6 December 2026)
- Training finished about 17:50 (8 epochs): val mAP50 0.951, mAP50-95 0.684 (val is the same
  mixed sets, so this says nothing against ball-v2). Exported at 1088 x 1920 like ball-v2-1920
  (`export1110/ball-v5-1920.mlpackage`, sha256 eec8efb4...a5b), scored on the mini with
  `t1080_ball_score.py` (the worker's box code).
- Control: ball-v2's stored row scores 82 found / 47 false beside YOLO26-L again.
- Beside YOLO26-L, found / false / unlabelled places of 130 frames:

  | Ball model | @0.25 | @0.35 | @0.40 | @0.50 |
  |---|---|---|---|---|
  | ball-v2 | | | 82 / 47 / 6 | |
  | ball-v5 | 81 / 59 / 31 | 80 / 53 / 23 | 80 / 52 / 22 | 79 / 43 / 15 |

  By set at 0.50: RCW 42 / 25, Stoke 20 / 17, Wolves unseen 17 / 1 (ball-v2 at 0.40: 43 / 28,
  18 / 17, 21 / 2). Beside YOLO11-L the picture is the same (ball-v2 82 / 59, ball-v5 at 0.50
  79 / 53).
- The test asked for more than 82 found with 47 or fewer false: ball-v5 fails it. Every in-play
  ball on these frames is labelled, so the unlabelled places cannot add found balls; at best they
  are not false. ball-v5 gains on Stoke (+2) and loses on Wolves (-4). The SAM 3 labels do not
  move the held-out score, so **ball-v2 stays the live ball model**; nothing is deployed.
- Spec 1120's neighbour detector (task 030) starts from this result: it trains on the same truth
  points, with the colour jitter off in both of its arms.
