# 1380: 261115 U11 v Cardiff (A) (9v9), the first whole Hudl match

**Status:** Running (18 December 2026): window analysis under way; scoring follows.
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

## Then

1. Score live models on the whole match against Hudl's codings before anything learns from it.
2. Record what the first whole fixed-camera match shows (pitch fit, ball, teams) in the domain
   README.
3. Anything trained from it deploys only if it beats the live model on unseen data by more than
   the noise.

## Results

(to fill)
