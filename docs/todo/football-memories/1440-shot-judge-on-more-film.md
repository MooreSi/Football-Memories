# 1440: The shot judge, trained on more Veo recordings

**Status:** Live (23 December 2026). Owner: "train it on more full veo recordings to improve it further".
**Sensitive:** yes, read only. 21 follow-cam recordings of the owner's own matches were read from Veo (two sign-ins,
decisions 025 and 027). Nothing on Veo was changed. The films stay in the research folder; no footage is in either repo.

## A correction to 1430

1430 reported F1 0.750 "held out". That was eight matches the recipe had also been chosen on. On the **22 matches it had
never seen**, with film read since, the live judge scores **0.709** (437 of Veo's 650 shots found in 583 calls). The
position model alone gives 0.673. The gain was real and smaller than claimed.

## The recordings

30 matches with film and Veo's own shots: 4,052 likely shots, 940 of them Veo's (was 1,348 and 304). Fourteen films
belong to matches already analysed; seven come from matches where Veo lists only highlights. Its "shot on goal"
highlights equal its shot events one for one in all 25 matches that have both, so they are the same labels. Thirteen
films match the camera record frame for frame; clips of the rest were checked by eye.

Not used: Solihull Academy (Veo's pitch is 87 m wide there, so the crop misses the goal) and NL v Studley (not analysed).

## What it does now

Four readings of each likely shot are added by one pinned set of weights:

1. what T-DEED's published picture network sees (as in 1430, weights refitted);
2. **new:** T-DEED's temporal half, trained on from its published weights to say "Veo shot or not"
   (`shot_network.py`, two training runs averaged);
3. **new:** the play around the moment (`shot_context.py`): the ball's path to the goal, who is in the box, the camera,
   and which restarts the position model expects in the next minute;
4. the position model's own chance.

Where Veo's one shot had several likely moments within 3 s, only the best one teaches; its twins teach nothing.

## Measured

Every fit, blend and cut-off leaves the scored match out. Within 3 s of Veo's shot.

| | Found | Called | F1 | Shots a match off by |
|---|---|---|---|---|
| **22 matches the live judge never saw** (650 Veo shots) | | | | |
| Live (1430) | 437 | 583 | 0.709 | 5.8 |
| Same method, more film | 460 | 619 | 0.725 | 4.7 |
| **Now** | **493** | **645** | **0.761** | **4.1** |
| **All 30** (981 Veo shots) | | | | |
| **Now** | **754** | **981** | **0.769** | **4.1** |

Resampling the 22 matches the gain is 0.03 to 0.07 (90%). It is better on 17, worse on 4. On the eight matches the live
judge was fitted on it is level (0.783 against 0.787), and there the live figure flatters.

The settings were compared on these same matches, so expect a little less on new ones. A second training run from another
start gave the same (0.763 and 0.761), so it is not luck of the draw.

**The six published matches.** The live model has learnt from all six, so the page figures flatter it (218 of Veo's 232
in 244 calls). Scored by fits that left each out: 183 in 232 calls, F1 0.79. Chances on the pages, ours-theirs:

| | Before | Now | Veo |
|---|---|---|---|
| Stratford | 19-11 | 22-11 | 24-11 |
| NL v Birmingham Rangers | 32-18 | 28-23 | 27-20 |
| Easington | 32-14 | 33-10 | 28-11 |
| Cropredy | 12-4 | 20-5 | 18-6 |
| Wolverhampton | 25-25 | 21-24 | 23-27 |
| **Leamington (further off)** | 35-4 | 38-4 | 32-5 |

## Tried and not kept

- More film with 1430's plain weights: only +0.016. More film pays once the network itself is trained.
- Training the picture layers too, which had failed on 300 shots: works now, but adds 0.003 at most (ten matches) for a
  second large network, so it was stopped there.
- Corrected labels for the plain weights and the trees: no difference to whole matches.
- Leaving out the plain picture weights: 0.753, so they stay.

## Open

- One shot in four is still missed, and one in four called is not Veo's. By eye many of those are shots or near things
  Veo left out, and 31 of the 262 false calls are second calls for a shot already found.
- 41 of Veo's 981 shots never get a likely moment, so no judge can keep them.
- Hudl runs are unchanged: their chances come from Hudl's own codings.
