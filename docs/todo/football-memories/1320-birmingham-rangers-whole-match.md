# 1320: NL vs Birmingham Rangers, a whole match to learn from

**Status:** Done (15 December 2026). v9 stays live: the retrain with this match did not beat it.
**Sensitive:** Veo reads (read only, one window at a time, through the owner's own helper). No
Hudl request. No library file changed.

Owner, 15 December 2026: "you choose another match, whether its veo or hudl, you select the most
appropriate one that will develop your training model/weights to improve accuracy and analyse
the whole match".

## Why this match

The match moments model (v9, 18 matches) learns from Veo's team events: kind, team and time. Every
record of the work so far says the one lever left is **more matches with team events** that the
model has never seen (spec 900, spec 1200, decision 027); whole matches of a game already in
training did not help (spec 1290, Cropredy whole: 0.711 v 0.723).

| Candidate | Team events | In training | Verdict |
|---|---|---|---|
| **261213 NL vs Birmingham Rangers** (13 Dec) | 227 | no | **chosen** |
| 261207 RCW vs Easington, 261130 RCW vs Cropredy, 261122 RCW vs Leamington | yes | already whole and published | nothing new |
| 261206 NL vs Sutton United Tigers and the other 17 | yes | yes (spec 1200 and earlier) | nothing new |
| 36 Veo matches with AI highlights only | SHOT, GOAL only | 7 tried (spec 1200) | no gain; 29 have no whole-pitch video |
| A Hudl match | Hudl's codings | no moments model reads Hudl | needs the owner's attended sign-in (D-064); not a training match for this model |

Why Birmingham Rangers adds most:
- It is the only cached Veo match with team events the model has never seen (the newest, after the
  10 Dec list was read).
- It is the closest game in the list: 24 v 23 shots, 9 v 8 corners, 6 v 7 fouls, 2-3. Team labels
  are balanced, so it teaches the team head where the model is weakest (team F1 0.650 v 0.732 by
  kind) rather than a one-sided game (Bournville 28-1).
- It is rich in the weak kinds: 47 shots, 17 corners, 13 throw-ins, 82 out of play.
- A whole match (about 52 minutes of play) gives honest unseen scores on every kind before it
  joins training.

## Data quirk

Veo lists only the second half for this match (`halves` [[2210, 3761]]), but its team events start
at the first kick-off (388.7 s) and run to 1957 s before half-time. The page's plan would have
analysed only the second half. The windows here cover both halves: first half 388-1995 s (from
Veo's first kick-off to just after its last first-half event), second half 2210-3761 s.

## What changes

1. **Analysis.** Six whole-pitch windows (10 minutes, 12 s overlaps) in the owner's live runtime,
   Split mode, as a whole match from the library would be. The owner's hosted library lists only
   Racing Club Warwick matches (its club filter), so each window is prepared by the owner's local
   desktop helper (same `analysis` action, same Veo range reads; it lists every match on the
   account) and imported with the gateway's own `import_ticket` (its size and SHA-256 checks
   unchanged) from a throwaway in-container server. One window at a time.
2. **Unseen score first.** Live v9 on the whole match, honest thresholds, before it joins any
   training: the number to beat.
3. **Training.** The windows' results join the MacBook's training runtime as
   `train-moments-nl-birmingham-rangers` (no video). Folds as spec 1200 (5 centred grouped folds,
   4,000 steps, 6 seeds, unseen 4-minute clips, joint thresholds). Deployed only if a candidate beats
   v9 on the same unseen clips by more than the 0.015 fold noise.
4. **Library.** Published as a fourth Trial match (the record route of spec 1280), shared like the
   other three.

## What must NOT change
- Veo: read only, one window at a time, nothing downloaded in full.
- The live model until a candidate wins; worker code; tests.
- The owner's other runs, records and library.

## Results

**Correction, 16 Dec 2026 (owner: the NL goalkeeper's goal kick at 0:47 was shown as Birmingham
Rangers').** NL wore yellow and blue with an orange goalkeeper; the owner's "orange" (decision 035)
was the keeper. Veo had the first half wrong, not the second, and NL won **5-0**. Put right: the
record's `own_kit_index` 0 in every part, its Veo snapshot turned round (equal to spec 1330's
automatic fix, 227 events), the three second-half runs' `veo_tags.json` restored to Veo's own and
the three first-half runs' turned round (Veo's kept as `veo_tags.veo-original.json`), all six
library versions re-saved. Checked on the Trial page: the 0:47 goal kick is NL's, NL 5 goals, App
v Veo goals 5-0 and goal kicks 18-11 both. Training and the scores below are unaffected: the
model learns kit against Veo's events, which were consistent either way. Where the text below says
red/black is NL or 0-5, read yellow/blue and 5-0.

**Analysis.** Six whole-pitch windows, all Split mode, all finished: runs 598f94a6 (388 s), 72459068
(976 s), b6465e3e (1564 s), 73a94a7e (2210 s), e458ffd4 (2798 s), bab49e6f (3386 s). The kit split
put red/black (NL, owner decision 035) on kit index 1 in every window (distance 0.3-4.3 v about 50).

**Veo missed half-time.** Veo's sides agreed with the model about 95% in the first half and
disagreed about 95% in the second. Veo marked no second period, so its own/opponent (which follows
attacking direction) swapped at the break. Video checks: red kicked off after the goals at 1265 s
and 2532 s; the model's 2879 s goal went to yellow (0.998). The real result is **0-5 to Birmingham
Rangers; Veo showed 2-3.** Corrected in: the Trial snapshot (second half from 2210 s flipped, stats
and totals recounted, `veo_score` kept), the training events (`own_ref` set to the red kit), and
the three second-half runs' `veo_tags.json` (originals kept beside them as
`veo_tags.veo-original.json`). Spec 1330 now detects this automatically for every Veo match.

**v9 unseen** (honest thresholds, before training on it): 0.784 by kind / 0.766 with team. Pooled
with the other unseen whole matches: 0.784/0.766.

**Trial match.** Record `acaa87c16c224188ad88aefe602ad7ea`, six parts, shared like the other three,
score 0-5 with the note "Veo had the two teams the wrong way round in the second half". One false
model kick-off at 3556 s (78%) is left in: Veo has the ball out at 3530 s and a corner at 3543 s.

**Missing from the library (owner, 16 Dec: "i can't see it in my library").** Veo gives NL matches no
team and no age group ("Unclassified"), and the record copied that, so a library filtered to U11
hid it (the three RCW Trial matches carry U11 and Racing Club Warwick). Set in the record on 16 Dec:
`team` "NL", `age_group` and `age_groups` U11 (provisional: the same player's age group this
season; backup of the record before in the session scratchpad). Nothing else in the record changed.

**Training** (MacBook, v9 recipe, 5 centred grouped folds, 4,000 steps, unseen 4-minute clips,
joint thresholds):

| Run | Matches | Unseen clips, kind / team | Birmingham Rangers |
|---|---|---|---|
| s20 (spec 1280) | 20 | 0.724 / 0.644 | not in |
| s20wide | 20 | 0.726 / 0.648 | not in |
| **s21** | 21 | 0.730 / 0.657 | 0.783 / 0.758 |
| **s21wide** | 21 | 0.734 / 0.662 | 0.805 / 0.787 |
| v9 (live) | 18 | 0.732 / 0.650 | 0.784 / 0.766 |

Not deployed. s21wide is +0.002 by kind and +0.012 with team over v9, under the 0.015 fold noise,
and on the 20 matches both runs share it is only +0.003 by kind over s20wide (NL v Sutton Tigers
fell 0.054, Easington 0.024; Boldmere and Kidderminster rose 0.027). The extra match lifts its own
score, not the others'. The pattern from spec 1200 and 1290 holds: one more match moves the pooled
score by less than the noise between two runs of the same recipe.

