# 1430: Shots judged on the film, so chances are more accurate

**Status:** Built (22 December 2026). Owner: "improve the shot detection so chances are more accurate".
**Sensitive:** no. Runs and films already held; no request to Veo or Hudl. Clips of the goal area are written to a
temporary folder only while they are read; nothing cut from the footage is in either repo.

**Corrected 23 December (spec 1440):** the 0.750 below was too generous. On 22 matches read since, none of them used
here, this version scores 0.709. [1440](1440-shot-judge-on-more-film.md) replaces it.

## What was wrong

Chances are the match moments model's shots, right about two times in three. On 21 matches it never saw it gave some
chance to 791 of Veo's 798 shots, so shots were not being missed: they could not be told from crosses, clearances and
keepers gathering the ball. The model reads positions, the ball and Veo's camera, never the picture. By eye the film
settles it, and Veo's own shot labels are sound enough to learn from.

## What it does now

Worker `shot_judge.py`, for whole-pitch Veo runs:

1. Every moment the model gives a shot at least 0.3 is a likely shot (about 160 a match).
2. Eight seconds of the follow-cam round each is cut to the goal area play is heading for, in native pixels, placed by
   the run's own geometry.
3. The football action network already on both Macs (T-DEED) reads the clip as it is.
4. One pinned set of weights adds what it saw to the model's own chance, and decides.

Kept shots say `"rule": "picture"`. Within 4.5 s of a part's ends there is no whole clip, so the model's own cut-off
stands. If the reading fails, the model's shots stand and the file says why. Goals, restarts and everything else are
unchanged (checked on all 36 published parts). No app change: it already counts every shot the worker keeps.

## Measured

Eight matches with film held (323 Veo shots within it), within 3 s. Weights, blend and cut-off each fitted on the
other seven:

| | Found | Called | F1 | Shots a match off by |
|---|---|---|---|---|
| Before | 220 of 323 | 328 | 0.676 | 8.4 |
| **Now** | **245 of 323** | **330** | **0.750** | **4.4** |

By match, before and now: Leamington 0.62, 0.69; NL v Birmingham Rangers 0.71, 0.82; Solihull Moors CB 0.65, 0.78;
SBITC Eagles 0.59, 0.59; Wolverhampton 0.69, 0.74; Bournville Greens 0.67, 0.81; Easington 0.70, 0.81; **Stratford
0.77, 0.70 (worse)**. Resampling the matches, the gain is 0.02 to 0.10 (90%), measured on a close variant of the recipe.

**The six published matches** (live position model; the picture weights learnt from five of them, so this flatters):
186 of Veo's 232 shots in 233 calls, F1 0.80, was 175 in 240 and 0.74. Chances per match, ours-theirs:

| | Before | Now | Veo |
|---|---|---|---|
| Stratford | 19-11 | 19-11 | 24-11 |
| Easington | 35-10 | 32-14 | 28-11 |
| Wolverhampton | 27-28 | 25-25 | 23-27 |
| NL v Birmingham Rangers | 30-12 | 32-18 | 27-20 |
| Leamington | 39-4 | 35-4 | 32-5 |
| **Cropredy (worse)** | 16-7 | 12-4 | 18-6 |

Cropredy's film was not in the fit (F1 0.65, was 0.68). Adding its 117 clips did not help the matches held out (0.736
against 0.750), so the weights were left alone rather than bent to one match. The two figures also show how much the
measure moves by chance.

## Tried and not kept

- The ball's flight at 7.5 pictures a second (speed, direction to goal, where it crosses): nothing over the live
  model (0.664 to 0.682 against 0.691 on six matches), nor on top of the film.
- What restart followed each shot: nothing on top of the film (0.73).
- Training the network's picture layers on these clips: worse (ranking 0.82 to 0.85 on three unseen matches, 0.91 to
  0.92 as it is). 300 shots are too few.
- A small temporal network over its features: worse than plain weights.

## Sources

- T-DEED: https://arxiv.org/abs/2404.05392
- Shots from ball and players, positions only (F1 about 0.71): https://arxiv.org/abs/2004.10299
- Event detection from tracking data (shots 78% right, 53% found): https://arxiv.org/abs/2202.00804
- Shots from positions, 2024: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11025972/

## Open

- One shot in four is still missed and one in four called is not Veo's. More film with Veo's shots is the likeliest
  next gain: only 8 of 21 matches had any.
- Some "false" shots looked like real ones Veo left out (NL v Bournville at 50:45, a save), so the true figures are a
  little better than these.
- Hudl runs are unchanged: their chances come from Hudl's own codings.
