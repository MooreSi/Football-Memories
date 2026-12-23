# 1460: Saves to watch on analysed matches

**Status:** Built (23 December 2026). Owner: "yes, build the watchable list of saves", after spec
[1450](1450-saves-and-shots-faced.md) found the film can say which shots were saved.
**Sensitive:** no. Film and Veo data already held; no request to Veo or Hudl. Nothing cut from footage is in the repo.

## What it does

- **Goals & Keepers has a Saves card:** both keepers' saves as times; selecting one plays from 3 seconds before.
- **An analysed match's analytics list has OUR SAVE and OPPONENT SAVE**, to filter, step through and select like any other.
- A Hudl match gets the same card from the other side's on-target tags.
- A Veo match with no analysis has no card: what followed a shot counts saves, it can't say which they were. The
  Goalkeeping note says an analysed match can list them.
- On analysed matches the saves, shots faced and save rate now come from the film reading, so they equal the list. The
  owner's own saves still win.

## How

The worker's `save_judge.py` gives every shot judged on film a `saved` chance in `match_moments.json`: the T-DEED
averages `shot_judge` already read, and `shot_context`'s play around the shot through averaged trees, in one pinned
file, `save_judge.npz`. No second read of the film. The app lists a side's likeliest shots, as many as the chances add
up to (`lib/shotOutcomes.ts`, `lib/appMatch.ts` `withFilmSaves`). SAVE is made when the page opens and never stored in a
library version or sent to a reel. A shot with no reading (5 of 247) uses spec 1450's shares.

## Measured

597 shots read by eye in 28 matches (230 in spec 1450, 393 clips more here), and 182 that went straight out for a goal
kick, counted as one in ten saved. Two readers agreed on saved or not 61 times in 76. 184 of the clips were calls the
judge makes that Veo does not log, because the list has those too. Every match scored by fits that left it out:

| | Listed saves that were saves | Keeper had the ball | Saves found | Off, a team |
|---|---|---|---|---|
| Film averages alone | 52% | 60% | 55% | 1.66 |
| Play around the shot alone | 56% | 66% | 59% | 1.38 |
| **Live: both** | **59%** | **68%** | **64%** | 1.59 |
| T-DEED's temporal half trained on saves | 51% | 60% | 53% | 1.63 |
| All three | 59% | 68% | 63% | 1.60 |

**About 6 listed in 10 are saves, and the card says so.** Most of the rest are the keeper picking up a loose ball or a
block in a crowd. On Veo's own shots alone: 67% right against 59% for spec 1450's estimate (which was fitted on some of
these matches), a side's count 1.43 out against 1.50. Listing only the surest barely helps (69% for the top 100).
Spec 1450's 70% was on fewer, easier shots.

The weights in use learnt from all 28 matches, the six published ones among them, so those may look a little better than
a new match will.

## Open

- A ball in the net's side, a keeper's fingertip and a block on the line can't be told apart at this size. Better needs a
  closer picture (the panorama is no closer) or the owner's own marks on wrong saves.
- A saves reel: not asked for, not built.
- Labels, plan and scripts: `~/Football-Memories-Workspace/research/saves-1450`.
