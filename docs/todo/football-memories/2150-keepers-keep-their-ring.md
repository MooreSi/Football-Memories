# 2150: goalkeepers keep their ring

**Status:** done, 29 December 2026

## Problem
Whoever wears a keeper's ring was drawn at random from the seven analysed Veo matches: about 106 of 112 of ours and 109 of 112 of theirs were the keeper. The fault was the other way round, keepers with no ring:
- Wolves, part 5: neither keeper had a team for ten minutes. The two teams stood level on average, so the vote on who defends which goal was not settled.
- Birmingham: their keeper lost his ring in about one picture in seven. He was known by his shirt, but the app held that their keeper was already found, when the one found was himself: his whole-pitch
  track had lost its link to him for a moment.

## What was built
- `keepers.ts`: when the averages do not settle it, whose player is last back at each end does. That was right in all 41 parts.
- `officials.ts`: somebody in a keeper's shirt who was joined to that keeper's track within ten seconds before or after keeps the ring.

## Measured
1,279 looks gain or change to a keeper's ring: 698 at Wolves, 392 at Birmingham, 119 at Cropredy, 70 elsewhere. 53 were looked at and all but about three were the keeper. Every scorer stays the same; 39 numbers
gained, 3 lost.

## Tried and dropped
The shirt alone, whenever the keeper found is not in the picture: at Easington a coach and the referee in black became our keeper, and spectators in blue became theirs.

## Open
Keepers whose shirt was never taught (Studley, about one picture in ten) have no ring while their whole-pitch track is lost. The worker's `match_keepers.py` does not have the last-back rule.
