# 2190: the referee keeps his ring

**Status:** built, going live 30 December 2026 (app only)

## Problem
The referee had no ring in about one look in five. Mostly he was out of the picture, but in 9 of 35 random such looks he was in plain view, unringed or in the other side's red. The weights judge him ten seconds
at a time, so one unsure piece took his ring away while the match video followed the same person all along.

## What was built
`refereeHold.ts` in the app, after the weights have judged. Somebody keeps the referee's ring when all of these hold:
- the match video follows the same person, who was the referee for at least 8 looks within 10 seconds, the nearest at most 5 seconds away;
- his colours on the match video are what they were then;
- nobody else is seen as the referee at that moment.

It overrules "not playing" and the other side's ring. It never takes one of ours, and never a goalkeeper. The position rule's answer is left alone. Every whole-pitch Veo match has it without being analysed again.

## Measured
1,899 looks in seven matches gain the referee, two lose him. 76 drawn at random and seen on film: 74 are him. Same scorers, no number lost.

| | before | after |
|---|---|---|
| Easington | 78% | 81% |
| Cropredy | 84% | 87% |
| Studley | 76% | 80% |
| Wolves | 80% | 81% |
| Stratford | 83% | 85% |
| Birmingham | 90% | 92% |
| Leamington | 80% | 84% |

(Share of all looks with a referee's ring. It cannot reach 100%: the rest is mostly him out of the picture.)

## Tried and dropped
- Holding for 10 seconds: a supporter in a long dark coat got the ring 6 and 7 seconds after him.
- Trusting any number of looks: all eight wrong people in the first sample had been the referee for six looks or fewer.
- The whole-pitch view's colour for him: far off he is a few pixels wide and it reads as grass.

## Open
- A coach in black beside him now and then has the ring (2 of 76). More looks have two referees at Leamington (75 to 93) and Stratford (54 to 65).
- Easington: about 150 looks still pass every test and have no ring.
