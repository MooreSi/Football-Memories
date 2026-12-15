# 1320: NL vs Birmingham Rangers, a whole match to learn from

**Status:** In progress (15 December 2026).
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

## Results (filled in as it runs)
