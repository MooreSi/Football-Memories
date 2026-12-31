# 2030: Corners, goal kicks and throw-ins judged on the film

**Status:** goal kicks built; live state in [HANDOFF](../../HANDOFF.md). Corners and throw-ins tried and not switched on.
**Sensitive:** no

Owner, 28 December 2026: "build 1-6". This is 4.

## Why

Shots improved when each likely one was read off the film (specs 1430 and 1440). Corners, goal kicks and throw-ins were still decided
from positions alone. This tries the same recipe on them.

## How

- Every moment the spotter gives at least 0.3 is cut out of the film as eight seconds, in two views: the whole picture made smaller, and
  the right place on the pitch in native pixels.
- The frozen T-DEED network reads both views. It is not retrained.
- A small judge adds up what it saw, the spotter's chance and the play around the moment.
- Labels are Veo's team events on 23 cached matches. Nothing new was asked of Veo or Hudl.
- **The film is Veo's follow-cam, not the whole-pitch view.** The place was in view for 98% of likely corners, all goal kicks and 92% of
  likely throw-ins. For throw-ins that place comes from the ball path, and it was wrong in at least 3 of 12 checked.

## Results

Each match is judged by weights and a cut-off chosen on the other matches. A call counts within 3 s of Veo's. Ranges are 5 to 95%.

| Kind | Live rules | With film | Gain | Decision |
|---|---|---|---|---|
| Goal kick | 0.851 (367 found in 420 calls, of 443) | 0.879 (383 in 428) | +0.028 (+0.014 to +0.045) | **Go** |
| Corner | 0.748 (227 in 302, of 305) | 0.752 (231 in 309) | +0.004 (-0.005 to +0.015) | No-go |
| Throw-in, Veo's list | 0.348 (127 in 425, of 305) | 0.382 (160 in 532) | +0.034 (+0.007 to +0.066) | No-go, see below |

- Goal kicks got better in 15 matches and worse in 4, and won at every setting and seed tried.
- Corners ranged from -0.004 to +0.009 across settings; every range includes zero.
- Without the film nothing won: corner +0.001, goal kick +0.005, throw-in +0.007.

### Throw-ins, checked by eye

Labels were read by the assistant from contact sheets, not by the owner. Any restart from the touchline counts, because many at this age
are kicked in.

- **Test set:** 104 moments over 13 matches: 23 restarts, 66 not, 15 unsure. The first pass missed restarts on the far touchline, so every
  "no" and "unsure" was read again, still blind, at full size; 25 labels changed.
- **Veo's own list found 7 of the 23**, with 4 wrong calls. It is a weak yardstick for this kind.
- The live rules found 7 of 23 with 3 wrong (0.424). With film: 12 of 23 in 19 calls (0.571), gain +0.147 (-0.003 to +0.317). Over six
  settings the gain was +0.134 to +0.161, and three of the six ranges touch zero.
- **Second blind check, of the calls the film changes:** 42 moments over 18 matches, not told which were which.

| | Restart | Not | Unsure |
|---|---|---|---|
| Added by the film | 4 | 11 | 7 |
| Dropped by the film | 5 | 7 | 2 |
| Kept | 1 | 2 | 3 |

The added calls are right no more often than the dropped ones, so the gain on the small test set is not trusted.

## What does not move

Shots and goals. A goal's team is still voted on by the spotter's own goal kicks. Old and new code on 10 published parts, film read
afresh: 76 shots and 20 goals identical, no other kind moved. Against Veo's 30 goal kicks there, old found 27 in 33 calls, new 28 in 31.
A part takes about half a minute to a minute longer.

If the film cannot be read, the spotter's goal kicks stand, and the result says `judged_on: positions` with the reason.

## Hudl (rule 80)

Hudl runs do not get this. The moments model it sits on is live on Veo only, so there are no likely goal kicks to judge. That gap stays
until moments go live on Hudl; this judge has not been measured on Hudl film.

## Tests

`tests/test_restart_judge.py` was written first and failed first. No existing test was edited. The full worker suite passed on the
MacBook without `tests/test_line_calibration_refit.py`; after the merge onto worker f6c6bf0 the whole suite is run again with it.

## To deploy

`code_digest()` does not cover the weights. Copy `restart_judge.npz` to the MacBook with the code and compare its SHA-256:
`cf23bf2d07b520d80fc6c3defb7a43d4fd1daba1bbb991837a5cffba5b061f45`. Matches already analysed kept their goal kicks until 31 December 2026, when all seven published older matches were given them (spec [2450](2450-every-match-brought-up-to-2440.md)): 122 to 130 of Veo's 145 found, in 143 and 145 calls.

Scripts, labels and sheets: `~/Football-Memories-Workspace/research/restarts-2030`.
