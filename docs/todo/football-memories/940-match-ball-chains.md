# 940: The match ball from ball chains

**Status:** Live on worker (both Macs), gateway and app; checked on a real run (2 December 2026)
**Sensitive:** no (worker analysis stage, one more served run file, Video Lab ball decision; no account, credential or library change)

## Owner request (30 November 2026)
"Keep going and fix the ball identification." Earlier: "without this being properly identified
you cannot clearly define match analytics as to what is happening on the pitch."

## What was wrong, measured
Spec 930 Part D tried two things and shipped neither: a rule for spare balls (it also removed real
sightings) and a retrained detector (ball v3: no better on unseen matches). Both treated the ball
one frame at a time. Measured on NL vs Boldmere dca3fdc1 (2 minutes, the lab's marker against
moving ball paths found by searching 15 times a second):
- The marker was shown at 273 of 360 sampled moments. 154 were on a moving ball, 55 were on a
  different object while a moving ball was in view, 64 had no moving ball anywhere near.
- Looked at by eye (assistant audit, 60 moments 2 s apart): the marker was right at about 21,
  wrong at about 20 and absent at 19. Nearly every wrong one was a spare ball by the bags on the
  far touchline, a ball beyond the fence, a cone or a yellow training ball, taken when the match
  ball was briefly unseen.
- So the main fault is not that the ball is missed; it is that the wrong ball is taken. The old
  path (`ball.ts`) knows nothing about the people or the pitch: it wants confident sightings on a
  smooth path near the middle of the picture.
- In the held-out frames where no method shows a ball (Wolves, 14 frames looked at), the ball is
  hidden among players, in a keeper's hands or out of view in nearly all: the detector is no
  longer the first limit there.

## Approach
1. **Worker: ball chains** (`ball_chains.py`, `ball_chains.json`). After detection, the clip is
   searched about 8 times a second with both detectors at their floor (0.15), and sightings that
   follow one another are linked, with the camera's own movement taken out, into chains: one ball
   along one path. A faint sighting on the path of a ball seen clearly is that ball, and a chain
   shows whether its ball ever moved.
2. **Lab: the match ball is chosen from chains by what the lab knows** (`ballChains.ts`):
   - it moves (40 px of ground in half a second); a ball that only rests is kept while players
     are beside it (a set piece), not otherwise;
   - players are beside it: a ball only ever beside sideline people is a spare, and so is one
     nobody is near for over 4 seconds (another pitch);
   - it is on the pitch: a chain that stays beyond the far touchline (Veo's metres) or outside
     the pitch outline is a spare;
   - it is not part of a person: a chain riding above someone's knees (a head, a badge) is out;
   - the camera follows play: a ball at the very side of the picture counts for less;
   - one ball at a time: the path is the best run of sightings, where staying on a chain is
     free, picking the same ball up again on a chain that is just starting is cheap, and changing
     to another ball is dear.
3. Runs without chains keep the old path. Older runs get "Update ball" (a new run, labels kept).

## Acceptance
Held-out labelled frames (RCW v CG, Wolves, Stoke: none used for tuning the detector), scored as
right / wrong / shown somewhere unlabelled / missed / none, against the old path on today's
detector; and by-eye strips on NL vs Boldmere, where the spare balls are. Deploy only if it is at
least as good on every held-out match and clearly better where spares are.

## Results (1 December 2026)

Scored at the worker's real settings (7.5 searches a second, ball model from 0.15, COCO from 0.5)
against the old path on today's detector. Right: shown on the labelled match ball. Wrong: shown
on a labelled spare or non-ball. Unlabelled: shown where nothing was labelled (see below).

| Clip (held out from detector training) | Old path | New path |
|---|---|---|
| RCW v CG, Veo outdoor, 60 frames | 39 right, 0 wrong, 1 missed | 40 right, 1 wrong, 1 missed |
| Wolves, Hudl indoor, 60 frames | 28 right, 2 wrong, 4 missed | 30 right, 1 wrong, 2 missed |
| Stoke, Hudl outdoor, 31 frames | 14 right, 4 wrong, 5 missed | 17 right, 4 wrong, 2 missed |
| NL vs Boldmere, Veo, spares by the far touchline, 69 moments | 44 right, 15 wrong, 10 missed | 58 right, 4 wrong, 7 missed |

- NL vs Boldmere is the assistant's by-eye list (the ball's place at 69 of 120 moments 2 s apart
  where some path was seen to be on it), not owner truth, and the rules were tuned on it. A fresh
  look at all 120 moments: old about 40 right and 44 wrong, new about 59 right and 17 wrong; the
  rest show nothing. The same list scored on a real run of the worker stage (not the research
  files): 58 right, 4 wrong.
- Unlabelled positions looked at by eye: Wolves 13 (6 on the ball, about 6 not: a head, a body,
  between two sightings), RCW 10 (6 on the ball, 3 not).
- What still goes wrong: a ball hidden by players or in a keeper's hands shows nothing; a resting
  spare beside a player in kit on the pitch side of the line; a ball that two rules disagree on at
  the far touchline (the pitch measure is least exact there); the marker between two sightings up
  to 1.5 s apart can cross empty grass.
- Cost: the worker stage took 247 s for a 240 s clip on the mini (both detectors, 7.5 a second).
  15 a second scored the same (RCW 40, Wolves 32) for twice the time. COCO below its usual bar
  put the marker on disc cones, so it adds only balls it is sure of.

### What was tried and dropped
- Whole chains taken or left as one: a long chain that drifts onto another object crowds out the
  real ball beside it. The path is now worked sighting by sighting.
- The drawn pitch outline at half of a chain's sightings: it dropped 7 labelled match-ball frames on
  RCW (the outline is rough, and a ball in front of the camera reads as outside). It needs four in
  five, on the far side only; Veo's metres need half.
- "Moved" as the largest distance in half a second: a chain hopping once between two resting
  spares counted as moving. It is now distance less the largest single step.

### Deployment (2 December 2026)
- Gateway main 8d7ff47 live since 1 December (image `fm-gateway-gateway:ball-chains-8d7ff47`,
  override `~/fm-archive-gateway/images-ball-chains.yaml`): serves `ball_chains.json`.
- Worker main b1e9e52 live on both Macs once the other session's match batch had left the MacBook
  (code digests equal, local and remote ready; MacBook backup `src.8bb941a`).
- App main 1ddb4c8 (merge of `codex/ball-chains`), built as `latest`, admin library moved; families
  update themselves.
- Real run 6960e968 (NL vs Boldmere, review preparation of dca3fdc1 in Split, queued by the
  gateway call behind "Update ball"): 10 minutes, `ball_chains.json` listed (379 chains, 5,065
  sightings, the stage 274 s). The lab's decision on it: 58 right, 4 wrong, 7 missed on the by-eye
  list (old path on the same run: 44, 15, 10). In the Lab the marker is drawn where the scored path
  is. The button was not pressed in a signed-in session; its click is covered by a frontend test.
