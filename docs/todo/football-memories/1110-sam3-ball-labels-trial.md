# 1110: SAM 3.1 trial: ball labels and kit masks, offline

**Status:** Approved, not started (owner, 4 December 2026: "write the spec but don't start it yet as
another training session is running"). Start only once no other training job is using the MacBook.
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
1. **Setup.** A separate venv for SAM 3 (`~/Football-Ball-Model/.venv-sam3`), never the app's
   `backend/.venv` or the worker's environment. Package: Meta's `facebookresearch/sam3`, version
   and install command read from its README at start, recorded here. Weights `facebook/sam3.1` (or
   the id the README gives) into the Hugging Face cache.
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
6. **Kit masks (second, optional).** On the windows with colourless samples, text prompts per kit
   ("player in navy shirt") give shirt masks; colour from the mask, compared with today's torso
   median on the owner's team labels.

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
- **Hugging Face login on the MacBook:** the owner runs `hf auth login` (or confirms one exists);
  an agent does not type tokens. Default: the trial waits for it.
- **New package in a scratch venv:** treated as outside the app's runtime dependencies (the
  CLAUDE.md "ask first" rule). Confirm with the owner at the start if in doubt.
- **SAM License terms:** the owner accepted them; the outputs (labels, ball-v5) stay local.

## Test plan
These are measurements, reported whatever they show.

| Test | Asserts | Negative control |
|---|---|---|
| CPU vs MPS on the rows 1080 compared | MPS used only if it keeps every gap CPU keeps | SAM 2.1 on MPS kept 4 against 7: the same check must catch that |
| Label sheets (48 crops per source) | not-ball share at or below 1080's 6 of 48 | include 1080's removed cone and wheel crops: the checks must reject them |
| ball-v5 on held-out 130 frames, beside YOLO26-L | found above 82 with false at or below 47 | ball-v2 rescored in the same run must give 82 / 47 again |
| A-only vs A+B (if run) | difference reported | same seed and epochs in both |
| Kit masks | colourless share and team agreement vs today on owner labels | today's torso median rescored on the same rows |

## Real-account check
None needed.

## Verification (filled in when shipped)
- [ ] no app, worker or gateway code changed (docs only in this repo)
- [ ] no credential, cookie or token written to the repo, a log or a fixture
- [ ] nothing on Hudl modified; no existing library file deleted or overwritten
- [ ] real-account check: not needed

## Results
Not started.
