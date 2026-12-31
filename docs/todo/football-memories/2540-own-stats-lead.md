# 2540: the app's own stats lead, and the last blank goals

Owner, 31 December 2026: "Fix the blank goals", then "veo is not always accurate and was only originally used for reference, your trained weights and
models should now outdo the veo stats so rely on your own stats".

## Is the app as good as Veo?

The eight published matches (48 parts) built twice with the real page, with and without Veo's tags:

- **Goals:** alone, the app had 56 of Veo's 58, none extra and none for the wrong side. The two it lacked are both real goals on film:
  - Easington 19:56. The model had it at 99%. The app's own rule dropped it: its kick-off was not read, and a throw-in 95 s later, after the next goal,
    was taken for its restart. Fixed (`verdict` in `goalSettled.ts`), which makes 57 with nothing of Veo's.
  - Studley 68:06. The model read our shot (91%) and their kick-off 27 s later (88%), but called no goal.
- **Restarts:** corners 129 against Veo's 124 (102 the same), goal kicks 169 against 168 (157 the same), throw-ins 191 against 117 (69 the same).
  55 restarts only Veo has are no longer listed. Of a sample seen on film some are real and some are not.

## What changed

- `trialFrom` and the Lab give Veo's tags no say where the app's model read the match. Rule 90 is rewritten to say so.
- `confirmedGoals`: a goal of Veo's is added only where the app read both the shot and the answering kick-off itself (Studley 68:06).
- A match or part no model has read keeps Veo's tags; a Hudl run keeps the club's Hudl tags.
- With Veo gone from the hold before a restart, two real things of ours were wiped as dead ball, so the hold now knows the app's own timing:
  - the shot that put the ball out is kept up to 3 s after the app's own out-of-play (Cropredy 23:01, a real shot 2.6 s after it);
  - a corner's own cross is kept when the app times the corner up to a second after the kick (33 of 102 were): five crosses in four parts.
- No existing test had to change.

## The four goals with nobody

| Goal | Scorer | How it is known | Now named by |
|---|---|---|---|
| Leamington (`e826` 68.7) | 7 | read on his back | the rule below |
| Sutton (`8615` 593.7) | 8 | read on his back 1.5 s later | film check |
| Studley (`46b5` 256.3) | 5 | hair, gloves, leggings and boots match every picture of 5; the app's looks say 5 too; his back is not seen | film check |
| Studley (`1477` 121.3) | 6 | worked out, not seen: he took the ball along the near touchline, was the only one of ours there, and came back from it with his arm up. (First written here as the near corner, which was wrong: the pitch's ball track has it by the touchline near half way.) The kick is under the camera, in neither picture, and so is any touch on the way in | film check |

- **`carriedToShot`**: at a shot nobody is sure of, the number he surely carried up to a second before, when no other was sure within a second either way.
  Where the shooter was known it gave the same player in 180 of 180 shots. It names six more; the film contradicts none, and two cannot be read.
  Only before the shot: a number seen first after it was wrong at `cb5c` 15.7.
- **`struck_shirt`** on a shot in `match_moments.json`: the shirt checked on film by eye, beside spec 2070's `struck_by`. The worker never writes it.

## Tried and not kept

- **The goal weights taught again** (`research/goals-2530`): 21 matches, each read by a model that never saw it. Today 157 of 170 goals with 10 false;
  the best of nine variants 159 with 9. Those that found Studley's goal added false ones elsewhere.
- **The shirt reader 15 times a second round each shot**: Sutton's 8 read as 6, an opponent's 2 given to our 7, and `cb5c` wrong again.
- **Looks over the whole-pitch link**: right for `46b5`, but none of the seven other shots it would name could be proved on film.

## Live

faa88214, 31 December 2026. **Refreshed: 48 of 48 published parts** (backups `before-2540`), built together with spec 2530's balls won.

| Match | Score before and after | Our goals with nobody |
|---|---|---|
| Easington | 10-2 | 0 |
| Cropredy | 4-0 | 0 |
| Studley | 5-0 | 2, now 0 |
| Wolverhampton | 3-2 | 0 |
| Stratford | 5-0 | 0 |
| Birmingham | 5-0 | 0 |
| Leamington | 16-1 | 1, now 0 |
| Sutton | 3-2 | 1, now 0 |

Spec 2560 taught the three film-read scorers to the worker's weights; the stored answers are gone.
