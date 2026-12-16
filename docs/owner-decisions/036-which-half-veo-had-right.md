# 036: When Veo misses half-time, which half had the teams right?

**Status:** open (provisional default in use; changed 2026-12-16 on the owner's evidence)
**Raised by:** spec 1330, 2026-12-15

## The question
When Veo misses half-time its own/opponent flips at the break, so one half has the teams the wrong
way round. The app can see that it happened (both halves' opening kick-offs given to the same team)
but not which half Veo got right. Should the app always trust the first half?

## Why it matters
The score, stats, team moments and the analysis runs all follow the half the app trusts. Trusting
the wrong one turns the whole match round.

## Evidence
One known case: NL vs Birmingham Rangers (13 Dec 2026). Veo listed only the second half, and that
is the half it had right. On 15 Dec I read the owner's "nl wore orange" (decision 035) as the
outfield kit (red/black) and trusted the first half. On 16 Dec the owner reported the NL
goalkeeper taking the goal kick at 0:47 shown as Birmingham Rangers'; the frame shows the orange
keeper taking it among the yellow-and-blue players, and the owner's own labels that morning put
NL in yellow. NL wore yellow and blue (keeper in orange) and won 5-0.

## Provisional default in use (since 16 Dec 2026)
When Veo's `halves` lists only the half after the break, trust that half and correct the first;
otherwise trust the first half and correct the second.

## What changes if the answer differs
"Trust the half Veo listed" or "ask me each time": the rule in `app/connectors/veo/_half_time.py`
changes which events it flips, or the match waits for the owner's pick.

ANSWER:
