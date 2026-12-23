# 1380: whole Hudl matches, and Hudl's codings teaching the moments model

**Status:** Running (18 December 2026): Hudl windows under way (Cardiff, then four more);
worker code built on worker branch `hudl-moments-1380`; Veo-only baseline folds running on the
MacBook. Nothing deployed.
**Sensitive:** Hudl reads, read only: the admin library's helper opens the match stream once and
fetches only the segments each window covers, as the Video Lab's "Analyse selected match" does.
One window at a time; any helper error stops the match (no retry against Hudl). Nothing on Hudl
changes; nothing goes to the downloads or the library.

Owner, 18 December 2026: "select a hudl match to run analytics against, one which you will learn
and improve the model the most. also should any of the analytics settings be changed to improve
accuracy ... you decide the most important thing is accuracy not speed".

## Why this match

No Hudl match has ever been analysed whole. The only Hudl runs were 3 to 10 minute windows of
Stoke, Sheffield Wednesday (both pitches), Man City and Wolves Game 4, and none is left on disk.
Every model's view of the fixed high Hudl camera rests on those few minutes, while Hudl's own
codings (about 2,000 tags a match: kinds, team, time, and player actions) are an untouched
source of truth for it. Spec 1300 open question 1 (Hudl fixed-camera ball truth) also waits on a
whole Hudl run.

Candidates (Hudl tag cache, U11 full matches; "balance" = share of each coded kind the weaker side
has, 1.0 = even; kinds: goal, on target, chance, corner, throw, goal kick, foul):

| Match | Coded events | Balance | Player actions | Analysed before |
|---|---|---|---|---|
| **261115 U11 v Cardiff (A) (9v9)** | 196 | **0.86** | 834 | **never** |
| 261129 Sheffield Wednesday (Pitch 2) | 232 | 0.83 | 756 | 10 min |
| 261129 Sheffield Wednesday (Pitch 1) | 186 | 0.88 | 743 | 4 min |
| 261108 Stoke (A) | 198 | 0.85 | 1070 | 4 + 10 min |
| 261206 Manchester City (A) | 243 | 0.52 | 834 | 5 min |
| 261101 West Brom (A) | 190 | 0.68 | 849 | never |
| 261018 Liverpool (H) (9v9) | 182 | 0.70 | 0 | never |

Cardiff: unseen by every model, 9v9 (the usual format), even in every kind (goals 6-4, chances
24-24, on target 12-12, goal kicks 15-14), so the team side is tested both ways rather than on a
one-sided game; full player actions; period marks clean (kick-offs 6, 1214, 2454, 3672 s; last
whistle 4952 s).

## Settings (accuracy first)

Changed in the admin's saved settings (`runtime/execution.json`, backup
`execution.json.before-cardiff-1380`), so every new admin run uses them:

- **Player matching: Core AI to Standard.** Standard is the FP32 reference. Core AI (FP16)
  regrouped players on 2 of 6 benchmark games (adjusted Rand 0.905 and 0.977 against Standard;
  two-mac-performance.md). It was chosen for speed (1.4x).
- **Camera and pitch: GPU to CPU.** CPU is the reference path; GPU (MPS) was 3-6% faster and
  only agrees with CPU since spec 860's deterministic outline vote.

Kept (already the best measured): Split execution (same models and code digest on both Macs,
enforced; no accuracy difference), YOLO26-L people, ball-v2 (best found/false on the 130
held-out frames), ball gap fill, moments model v9.

## How it runs

`runtime/scratch-1380/drive.py` inside the gateway container: per window the helper's
`/account/action` (`analysis`, 600 s, 12 s overlaps, 9 windows over 0-4964 s), then the gateway's
own `import_ticket("hudl", ...)`; waits for the run before the next. Log and state in the same
folder.

## Hudl's codings teach the moments model (owner, 18 Dec: rule 85)

Owner, after the first plan said the moments model could not read Hudl: "hudl matches can learn
from hudl moments though so build this into the rules and ensure it learns and correlates to
improve its model". New rule [85](../../system/rules/85-hudl-teaches-moments.md).

**Correlated on the 296 cached Hudl matches before teaching (18 Dec):**
- A foul's side is the team that committed it, as Veo's: the next free kick is the other side's
  1,429 of 1,648 times (Veo: 14 of 15).
- "ON TARGET" sits inside a "CHANCE" 1,877 of 2,072 times, so chances are the shots; a goal or
  on-target with no chance beside it counts as a shot too (Veo logs every goal as a shot).
- "BALL OUT OF PLAY" has no side: it takes the side opposite the next restart within 45 s, as
  Veo's does (113 of 117); else no side (teaches the kind, not the team).
- Hudl codes only the period kick-offs on Cardiff (4 for 10 goals): the 150 s after a goal with
  no coded kick-off is **unknown** for KICK OFF, never "no kick-off". Kinds a match never codes
  are unknown for the whole match.
- Times: each code's moment is its clip start plus the lead-in the app already measured
  (`hudlMomentAt`, throws 5 s, corners 7, goal kicks 5, kick-offs 2, goals and chances 20).

**Worker (branch `hudl-moments-1380`, not deployed):**
- `hudl_teacher.py`: codings to teacher events, halves, unknown spans (port of `codeSides`).
- `match_moments`: unknown targets (-1) cost nothing in training; an event with no side teaches
  no team; `people_steps` shared by both loaders. Veo training is unchanged (Veo events always
  carry a side, nothing unknown).
- `hudl_moments.py`: a Hudl run as the model's window (painted-line pitch keyframes carried by
  the camera motion, never across a cut; kits from torso colour; physical camera features).
  `load_window` dispatches to it for a run with no Veo geometry.
- `moments_eval.py` + `tools/moments_folds.py`: the spec 900 measure (same kind within 3 s, one
  to one; with team), grouped folds dealt per source, per-match orientation of the teacher's
  sides (stand-in for the taught kit). The old fold scripts were scratch and are gone; this
  replaces them in the repo. Scores are on whole windows, not 4-minute clips, so they are
  compared only with runs of this tool, never with v9's 0.732 / 0.650.

**Cardiff's pitch is a wrong fit (18 Dec, window 1).** All 37 trusted painted-line keyframes put
the whole picture inside 3 to 7 m just below the mast: a zoomed, steeply tilted fit that holds
only the near touchline scores precision 1.0 and full grass coverage, so the trust gate passes it.
The pitch is a 3G with other pitches' white lines; a bound on what the camera frames (picture
centre 12 m or more away, 15 m of ground across) removes the close-up answer but the 11v11
template then latches onto the other lines. Consequences: Cardiff teaches the moments model
nothing until it is re-fitted (offline, from each run's `sample.mp4`, no Hudl); the app's own
analytics and the Lab's automatic pitch for Cardiff use the same wrong keyframes. The worker's
Hudl loader now drops a keyframe whose picture centre lies over 50 degrees below the mast and
refuses a window whose placed people cover under 30% of the game's length (worker 0403c80;
Cardiff window 1 20%, refused; Stoke window 1 loads). A span gate was tried first and dropped:
Hudl zooms in, so right Stoke pictures span only 10 to 20 m of ground.

**Plan:**
1. Veo-only folds (21 matches, v9 recipe): the reference (running).
2. Whole Hudl matches, reordered 18 Dec to those whose fit spec 1150 measured as good: Stoke,
   Man City, West Brom, then Cardiff's remaining windows (`scratch-1380/queue2.sh`; any helper
   error stops the queue). Sheffield Wednesday 261129 dropped: spec 1150 records that venue as
   an indoor dome fitted wrongly and still trusted.
3. v9 and the Veo-only fold models on the Hudl matches unseen: the number to beat on Hudl.
4. Veo + Hudl folds: deploy only if Hudl rises beyond the noise and Veo does not fall (rule 85).
5. Then Hudl runs get model moments beside Hudl's codings in the Lab (rule 80).

## Results

**Veo-only reference (18 Dec, MacBook, `research/fm-eval/t1380/out-veo-only`):** 21 Veo
matches, 5 grouped folds, v9 recipe (4,000 steps, 6 seeds, v9 thresholds, 2 randomised copies,
no dense ball), every match scored unseen on its analysed windows: **kind F1 0.726, team F1
0.662**. Teacher sides oriented per match by v9 (6 of 21 flipped; agreement 0.02 to 0.21 or 0.85 to
1.0, Easington 0.69). Whole windows, not 4-minute clips, so not comparable with v9's 0.732/0.650.

**v9 zero-shot on Hudl (Stoke window 1, 0 to 600 s):** 30 Hudl teacher events in the window, v9
predicts 5; **kind F1 0.125** (kick-off within 0.7 s of Hudl's). The Veo-trained model does not
carry over to the Hudl camera: this is what Hudl's codings have to teach.

**Queue stopped (18 Dec, 16:29 UTC):** the helper failed a video transfer on Stoke window 3 (a transport error, not a Hudl sign-in, verification or rate-limit page). Stoke windows 1 and 2 are analysed; nothing was retried. One Hudl match with 20 minutes cannot be scored unseen, so the Veo + Hudl folds wait until the owner reconnects the helper and Stoke and Man City finish.

## Owner, 18 Dec: "analyse a full match with analytics and make it available in the library just for the admin user" (both)

Asked which: **both** a Veo match now and Stoke (Hudl) once it can show app analytics.

- **Veo: 261024 Racing Club Warwick vs. Wolverhampton city** (257 team events, RCW, never
  published). Queued in the app's own whole-match queue (spec 1230) at 17:04 UTC: 7 windows over
  Veo's halves 147-1913 s and 2103-3959 s. It shares the worker with the Hudl queue, one window
  at a time. `scratch-1380/drive.py` now holds `.veo-import-hudl1380` while it prepares a Hudl
  window (the app's queue waits on `.veo-import-*`) and waits while the app's queue is preparing,
  so neither queue's window can be taken by the other (old driver kept as `drive.py.before-shared`).
  When done: published as a Trial record with `shared_with` empty (the admin only), media built
  (`match.mp4`, `poster.jpg`, `timeline.json`) as spec 1280 revision 2.
- **Stoke (Hudl):** Hudl runs have no app moments (the moments model does not read Hudl yet;
  `events.json` is empty on Hudl runs), so a Trial page now would show an empty app list and a
  0-0 "score from the app". It is published once a Hudl-reading model exists (rule 85 step 4),
  with that model's moments from the fold that never saw Stoke. Frontend ready (main f4655a4):
  a record whose snapshot has `provider: "hudl"` compares the app with Hudl, not Veo.

## 19 Dec: the Veo whole match is in the admin library

- **261024 Racing Club Warwick vs. Wolverhampton city** published as record `83e9ca466eb1473b9c12a54de28c2081` (label Trial, `shared_with: []`, so only the admin sees it). 7 windows: 7e1c02ba, 812bf729, eb86e070, 999baa35, abeff5f5, e77bce5b, f2ec3cd4. Kit runs: three 261130 RCW vs Cropredy runs (4413d7d9, 7a8a056c, 085afd6a). Veo's score 3-2.
- own_kit_index 0 for every window, from Veo's own sides of the same moments within 5 s (keep/swap 33-0, 25-1, 43-0, 41-0, 33-3, 35-1, 5-0). No half-time flip.
- Media built beside the record: match.mp4 (3622 s, 3.2 GB), poster.jpg, timeline.json.
- Window 6 first failed (run f329750e, `OSError`, no result): the mini's disk was at 99% (11 GB free). 11 runs over 2 days old were moved to the MacBook share with `archive-runs` (85 GB free after) and window 6 re-run alone as e77bce5b. f329750e is left failed; the 7-window queue is kept as `whole-match/.wolverhampton-7windows.json.bak`.
- Publish script: `runtime/scratch-1380/pub/publish1381.py` (ARGS record_id, jobs, shared_with, apply).

## 19 Dec: Hudl training windows re-fitted on the MacBook (owner: "yes, re-fit them on the MacBook")

- Worker becd79e (offline-only two-route fit) is exported to `~/Football-Memories-Workspace/research/refit-1380/src` on the MacBook and run with the node's venv; the node's own src is untouched.
- `runtime/scratch-1380/refit-queue.py` (nohup on the mini; stop with `touch scratch-1380/refit.stop`) takes each finished run in the drive.py state files (Stoke, Man City, West Brom, Cardiff), two at a time: copies request.json and the result (no annotated.mp4, bundle.zip) over, runs `refit-pitch --apply` there, and when the new fit has a pitch copies camera_motion.json, summary.json and manifest.json back over the live run (mini or share), keeping each original as `<name>.before-pitch-refit`. Log `refit-log.txt`, done marks `refit-done/<id>.json`.
- About 1 hour a window on the MacBook (4 to 5 on the busy mini).
- Trial, Stoke window 1 (4390d8df): the live fit already had the camera right, (51.9, -7.6, 13.9), 114 trusted; the re-fit agrees, (52.0, -7.25, 14.0), and trusts 87 under the stricter check. Only the pitch fields and the manifest hashes changed.

## 20 Dec: the queue reconnects the helper itself (owner decision 037)

- Today's drops came about 4.5 hours after each reconnect (09:04 to 13:33, 14:53 to 19:23), each after 3 windows. Man City window 2 was re-run from its stored clip (sha matches) after Hudl answered HTTP 500 on the re-ask.
- Owner: "you need to reconnect it yourself if it disconnects ... fix it". `scratch-1380/reconnect_policy.py` (7 tests, `test_reconnect_policy.py`, watched red against an always-stop stub) decides; `drive.py` (backup `drive.py.before-reconnect`) adds a `reconnecting` phase: two minutes' wait, one Connect (helper action `test`), wait for `ready`, ask the failed window once more. Bounds in decision 037. The driver switched over at 20:00 with Man City window 8 (c5960154) analysing.

## 21 Dec: Man City done; joint Veo + Hudl folds running

- Man City finished 00:58 (11 windows). The first automatic reconnect worked: window 9 dropped at 21:25, Connect ended ready, the window was asked once more at 21:28 and analysed. West Brom started 00:58.
- Every Stoke and Man City window re-fitted on the MacBook before training (Man City 11, the 223 s tail, kept 1 trusted keyframe after the re-fit, between_boxes).
- Training copy on the MacBook: `research/fm-eval/t1380/hudl-runtime` (Man City and the last 4 Stoke windows copied without videos; the 7 archived Stoke windows linked from `~/Football-Analytics-Store/jobs`), worker origin/main f21e94e exported to `t1380/main`, Hudl tag details for the two matches in `t1380/data/hudl-details`.
- Sides: Villa wore black at Man City too (frame at Villa's goal kick, 1653 s: the yellow keeper plays it short to a black shirt), and the model reads the white kit as "own" (kits [125,153] vs [138,113]), so both Hudl teachers are flipped (`t1380/merge.py`). Stoke 339 teacher events, Man City 367.
- `t1380/run-hudl.sh` (started 01:08): folds `--sources veo,hudl` into `out-veo-hudl`, and `--sources veo --zero-shot v9` into `out-veo-ref`, on the same manifest `data/veo-hudl.json` (23 matches), v9 thresholds. Deploy only if Hudl rises beyond noise and Veo holds (rule 85).

## 21 Dec: first joint folds, results (not deployed)

Restarted 01:30 without Stoke window 11 (01bcad0f): the loader's gate refuses its pitch fit (all play within 29% of the length), so it neither trains nor is scored. 21 Veo matches, Stoke (10 windows) and Man City (11), 5 grouped folds, v9 recipe and thresholds, every match scored unseen. Finished 02:55.

| Model (scored unseen) | Veo kind | Veo team | Hudl kind | Hudl team |
|---|---|---|---|---|
| Veo only (same code, same manifest) | 0.7264 | 0.6621 | 0.046 | 0.028 |
| Veo + Hudl | 0.7179 | 0.6530 | **0.213** | **0.109** |
| v9 as deployed (Hudl only; its Veo number is not unseen) | | | 0.031 | 0.015 |

- Hudl: Stoke 0.089 to 0.249, Man City 0.006 to 0.180 (kind). Each Hudl match learnt from only the other one. Veo + Hudl predicts 304 Hudl moments where Hudl coded 618: precision 0.32, recall 0.16.
- Veo: per match the change is -0.003 kind (sd 0.038, se 0.008) and -0.004 team (se 0.007), inside the noise, but 15 of 21 matches went down.
- **Decision: v9 stays.** Hudl rises far beyond the noise, but Veo gains nothing and leans down, and a Hudl model at 0.21 (a third of its moments right, a sixth of Hudl's found) is not good enough to put moments on a library page. Stoke is not published yet. Second round when West Brom and Cardiff are analysed (each Hudl match then learns from three others), also trying Hudl's own thresholds (the v9 cut-offs under-predict on Hudl: 304 against 618).
- Fold models kept in `t1380/out-veo-hudl/fold-*`, reference in `out-veo-ref`.

## 21 Dec 09:35: West Brom's last window ran past the video

- The scratch queue planned West Brom to 4989 s (last tag + 10 s). The video is 4984.0 s (the tag cache's `duration_s`), so the helper refused window 9 before fetching anything ("The analysis window extends past this match").
- Fixed by ending West Brom at 4983 s in `queue3.sh`; window 9 (4704 s, 279 s) was asked once more and imported as run 55399c6e. Cardiff's planned end, 4964 s, is inside its 5004.7 s video.
- Lesson: plan a Hudl whole match from the recording length, not the tags. The app's button (spec 1400) already does: it uses the account listing's `duration_s`.
- Cardiff's state was set to resume at window 3 (its window 2 run, 8d4e9708, is archived on the share and complete).

## 21 Dec 18:30: second joint folds running (all four Hudl matches)

- Queue finished: West Brom 9 windows, Cardiff 9 (done 17:55). Re-fits done; `refit-queue.py` stopped (`refit.stop`).
- Re-fit queue bug, fixed: it copied back a re-fit with 0 trusted frames (no pitch) over 8 West Brom runs. Restored each from `<name>.before-pitch-refit` (the empty fit kept as `<name>.empty-refit`); the check now also requires `after.game` and `after.trusted`.
- Gate refuses 6 runs (`t1380/refused.txt`): West Brom 030f6f42, 2b39831e, 53d1d8a6, b00050c9, efc5109e (play within 14-21%), Stoke 01bcad0f. West Brom teaches with 4 windows.
- Villa's kit from a frame at a Villa goal kick: claret at West Brom (model kit 1, flipped), claret at Cardiff (kit 0, not flipped; Cardiff's blue matches kit 1 at (136,108)). Flips: Stoke, Man City, West Brom.
- MacBook `t1380/run-hudl2.sh` (nohup): manifest, `gate.py`, `merge.py`, then folds into `out2-veo-hudl` (Veo+Hudl, v9 cut-offs) and `out2-veo-ref` (Veo only, v9 zero-shot), then `thr.py` into `thr2.log`; writes `run-hudl2.exit` when done.
- `thr.py`: Hudl cut-offs chosen fairly (each Hudl match scored at the cut-off scale that did best on the other Hudl matches' held-out predictions). On round one: Hudl kind 0.213 -> 0.251.
- After 4 of 5 folds: Hudl kind 0.323 (round one 0.213).
- Next: if Hudl rises beyond noise and Veo holds against `out2-veo-ref`, train the final model on everything, deploy via the worker deploy route, publish Stoke admin-only. If Veo slips, keep v9 for Veo and pick the model by source (worker change, test first).

## 21 Dec 20:15: second joint folds, results (NOT deployed: team labels are wrong)

Every match unseen by the model scoring it; 21 Veo matches, Hudl 34 windows of 4 matches.

| Model | Veo kind | Veo team | Hudl kind | Hudl team |
|---|---|---|---|---|
| Veo only | 0.7264 | 0.6621 | 0.017 | 0.008 |
| Veo + Hudl | 0.7186 | 0.6575 | 0.323 | 0.137 |
| Veo + Hudl, Hudl cut-offs x0.85 (chosen leave-one-match-out) | | | 0.362 | 0.160 |
| v9 zero-shot | | | 0.021 | 0.011 |

- Veo per match: kind +0.0004 (se 0.009, 14 of 21 down), team +0.003 (se 0.009). Holds within noise.
- Hudl kind per match: Cardiff 0.420, Man City 0.331, Stoke 0.286, West Brom 0.034.
- Of the 245 Hudl kinds found, only 104 (42%) have the right team; Stoke 27%. Worse than chance, so v9 stays and Stoke is not published.

**Cause: the kit finder, not just the flips.** `learn_kits` clusters chroma (a, b) only and drops
tracks under 15 chroma units, so a team in dark shirts is not learned.
- Man City and Cardiff: "kit 0" near (125,154) / (129,162) holds about 3 to 10% of the people, probably turf
  showing through. The other kit is the blue opponent; most of Villa has no team.
- Stoke: kits differ by window; in several both look like Stoke's own shirt split in two.
- So the match-level flips in `merge.py` (both rounds) are not valid, and Man City's looks wrong
  (the blue kit is the model's second). The "which kit is Villa" notes above are superseded.

**What is reliable:** Villa's end from Hudl's codings (goal kicks, corners, shots, goals against the
camera aim). Nearly unanimous per window, and it swaps at half time (`t1380/sides.py`; that script
misspells CORNER KICK, `kitproto.py` has it right).

**Prototype (`t1380/kitproto.py`):** 2-means on full Lab, brightness included. Stoke splits cleanly into dark
(about L 70) and light (about L 150). Man City does not yet: the dark group is small and the
geometry disagrees with the run's own team_a/team_b there. Look at frames before trusting it.

**Next:** (1) a Hudl kit finder that uses brightness, in the worker, test first, Veo untouched;
(2) orient each window from the codings' geometry instead of match-level flips; (3) check
West Brom's pitch fits (kind 0.034 suggests the 4 accepted windows are wrong too); (4) rerun the folds;
(5) deploy only if Hudl team accuracy is well above chance and Veo holds, then publish Stoke admin-only.

## 21 Dec: RCW vs Stratford Town, whole match for the admin and Lambro

Owner, 21 Dec: "do a complete analysis of the racing club warwick vs stratford, once done publish
this into the library for the admin and lambro". Veo match 261219 RCW vs Stratford Town
(`veo-86b3adf1-aa7c-4e01-b310-05f28e18eef0`, Veo score 5-0, 166 team events, halves 785-2290 s and
2502-4002 s). Queued 22:18 UTC in the admin's whole-match queue (spec 1230), the Wolverhampton
route: 6 windows (785, 1373, 1961 for 329 s, 2502, 3090, 3678 for 324 s), 12 s overlaps. Live
model v9. Publish with `runtime/scratch-1380/pub/publish-stratford.py`, shared with Lambro.

**Done 22 Dec 03:10.** All 6 windows complete, none failed (22:18 to 02:55): 1c186426, bb67cfaa,
121e3986, be26ffc7, cb5ca305, 861ae768. Published as record `a45d2c475a01465ca863d353d2e6c8b8`
(label Trial, `shared_with` Lambro `35fcd5e9-...`; the admin sees it as owner). Kit runs: three
Wolverhampton windows (e77bce5b, f2ec3cd4, abeff5f5).

- Kits: RCW wore white shirts and yellow shorts, Stratford orange and navy. The worker's "own"
  kit (kit 0, nearest the remembered yellow) was Stratford's orange in every window, so
  `own_kit_index` is 1 throughout: Veo's sides agree 25-3, 28-1, 14-1, 31-1, 21-3, 7-0. Checked on
  a frame: Veo's 1082 s goal is the white/yellow side attacking the left goal, and orange kick off
  after it.
- Media: match.mp4 3005 s (2.7 GB), poster, timeline (`build_media1280.py`, now kept in
  `runtime/scratch-1380/pub/`). Gateway check in the container: admin and Lambro get the record,
  all six windows, samples and media; a stranger gets nothing.
- App v Veo over the same minutes: goals 4-2 v 5-0, shots 19-12 v 24-11, corners 10-2 v 11-3,
  goal kicks 4-9 v 5-11, fouls 13-14 v 6-4, free kicks 17-9 v 4-7. The app's two "Stratford
  goals" are probably wrong (Veo says 5-0; not checked on frames); the Trial page shows both and
  marks the difference. No library versions saved (each window falls back to its match moments,
  sides from the record), as for Wolverhampton.
- Not checked in a signed-in browser (needs the owner's or Lambro's sign-in).

## 23 Dec: the 40 Hudl runs deleted on the owner's request

All windows of Stoke, Man City, West Brom and Cardiff are gone from `runtime/jobs` and the share. The next
training round reads `t1380/hudl-runtime/jobs` on the MacBook (all 40, real files, no links). A pitch re-fit or
a look at the kits needs film: `sample.mp4` is not in that copy, so take `runtime/samples/hudl-<id>.mp4` from the
mini, which is the same file.
