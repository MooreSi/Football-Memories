# 2090: the referee by trained weights

**Status:** live 29 December 2026 (426d2aa2); state in [HANDOFF](../../HANDOFF.md)
**Sensitive:** no

Owner, 28 December 2026: "Yes and build this into the model weights for future games" (after: our players at Studley, and some parents, with the
referee's yellow ring).

## Why the rings were wrong

The referee was found by hand rules: one colour worn by one person at a time, inside the lines, always moving. At Studley, in low sun, some of our
own shirts read as a colour of their own and moved more than the referee, so the rule chose them. It had the real referee 19 times in 306.

## What decides now

`refereeModel.ts`, weights in `refereeWeights.json`, in the app, so every whole-pitch Veo match has it, finished or new, with nothing to analyse again.

1. **First weights:** every ten seconds of everybody on the pitch, by 22 measurements (`refereeLooks.ts`): height beside everybody else at that
   moment with distance allowed for, pace, place, colour against both kits and everybody else's, who is near.
2. **What this match's referee looks like:** the surest of those pieces against everybody seen at the same moment, who cannot be him.
3. **Second weights:** everybody again, with how like him they are. One at a time; none under a score of 2.
4. **Nobody when he is not there:** the surest pieces must look like one man (0.45) and score 0.5 or more in the middle.

Where the weights have judged, shirt colour and look-alikes suggest no referee. The owner's own label stands above all of it. Without Veo's camera, both
kits or anybody's looks, the old rule still answers.

## Measured

2,176 moments of seven matches (42 parts, every key frame, about eight seconds apart) with the referee in view, read by eye by the assistant, not the
owner: about 1,900 pictures read, the rest carried by fingerprint and corrected where the first weights disagreed. **Every match is scored by weights
that never saw it.**

| | Old rule | Weights, match unseen |
|---|---|---|
| Referee found | 1,508 (69%) | 1,988 (91%) |
| Somebody else chosen | 167 | 38 |
| Studley found | 19 of 306 | 281 of 306 |
| Studley somebody else | 109 | 8 |

The rings as drawn, with the shipped weights (trained on all seven, so kinder than an unseen match will be): found 1,550 before, 2,026 after; on
somebody else 190 before, 59 after. 18 of the 59 are the owner's own labels, on a tracker's number that later passed to somebody else.

Goals and shots are the same, and the 44 goals keep their scorers. Possession moves by 0.2 points at most, tags by a few in a thousand. The saved player
counts do not use the referee (the numbers bundle is byte for byte the same).

Time: about 0.2 seconds more to open a part, 0.2 less to decide again after a label.

## What did not work

- The first weights alone: a referee who is not much bigger than the players (Racing Club Warwick v Cropredy) was missed half the time.
- Training the second weights on parts with the referee taken out: too timid, 1,678 found. Step 4 does that job at no cost.

## Not covered

- **Seven referees is few.** Step 4 and the score of 2 were settled on the same held-out scores, so an eighth match may do somewhat worse.
- With no referee seen for a whole ten-minute part, a coach who stands on the pitch can be taken for him (three of the seven matches when tried).
- A goalkeeper in black (Easington) still has the ring now and then, and about one time in ten the referee has none.
- Hudl matches have no whole-pitch tracks, so nothing changes there.

Scripts, labels and how to train again: `~/Football-Memories-Workspace/research/referee-2090/READ.md` on the mini (pictures of children, never committed).
`refereeLooks.ts` must not change without training again.
