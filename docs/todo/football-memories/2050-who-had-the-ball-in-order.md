# 2050: more passes given to a player, from the order of play

**Status:** Built 28 December 2026; live state in [HANDOFF](../../HANDOFF.md)
**Sensitive:** no

Owner, 28 December 2026: "build 1-6". This is 6: the most likely order of who had the ball, to name a player the app is not sure of.

## Measured first

After one of our passes is taken, with nothing between, our next play should be by whoever took it. Where the app already knows both, on the seven matches:

| Our next play is by | Agree | Differ |
|---|---|---|
| the same person on the video, within 8 s | 552 | 1 |
| another person on the video | 44 | 59 |

So the order of play says nothing about a different person: a whole-sequence model would have been guessing there, and none was built. For the same person it is safe, though
much of that agreement is the number being carried along his track, not a second opinion.

## The rule (`lib/playerCredits.ts`, `passEnds`)

The same person on the video takes our pass and plays our next one within 8 s, with no stop and no play by the other side between: knowing him at one end names
him at the other. Shots are left out (`shooters.ts` decides those).

## What it gives

- Passes with a player: 1,032 of 1,167 before, 1,038 of 1,163 after. Passes received: 1,045, then 1,049. (Four turn out to be one boy keeping the ball.)
- All 19 places it could apply, read on film: 17 the same boy, 1 unclear, 1 **wrong** (Easington, part `a27b`, 96 s: the track jumps to a red player).
- One of the 19 was a shot, which the rule leaves out. The seven matches are the ones it was measured on; there is no unseen match yet.

## Scored again after spec 1990 (28 December 2026)

With and without the rule on c2faf745's player numbers: passes 1,032 of 1,168 to 1,039 of 1,165, received 1,056 to 1,060. Same person 556 agree, 1 differs;
another person 46 and 58. The rule now applies in 18 places, all among the 19 read on film. The other 1990 change (worker `squad_relay.py`) was not in yet.
