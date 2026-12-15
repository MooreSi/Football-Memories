# 036: When Veo misses half-time, which half had the teams right?

**Status:** open (provisional default in use)
**Raised by:** spec 1330, 2026-12-15

## The question
When Veo misses half-time its own/opponent flips at the break, so one half has the teams the wrong
way round. The app can see that it happened (both halves' opening kick-offs given to the same team)
but not which half Veo got right. Should the app always trust the first half?

## Why it matters
The score, stats, team moments and the analysis runs all follow the half the app trusts. Trusting
the wrong one turns the whole match round.

## Evidence
One known case: NL vs Birmingham Rangers (13 Dec 2026). Veo listed only the second half, yet it was
the first half that had the teams right (owner, decision 035; checked on video).

## Provisional default in use
Trust the first half; correct the second.

## What changes if the answer differs
"Trust the half Veo listed" or "ask me each time": the rule in `app/connectors/veo/_half_time.py`
changes which events it flips, or the match waits for the owner's pick.

ANSWER:
