# Hudl's codings teach the match moments model

Owner, 18 December 2026: "hudl matches can learn from hudl moments though so build this into the
rules and ensure it learns and correlates to improve its model".

The match moments model learns from every analysed match that carries a source's own record of
what happened, Hudl as well as Veo:

- **Veo:** its team events (kind, team, time).
- **Hudl:** the club's codings (kick-offs, goals, chances, on target, corners, throws, goal kicks,
  free kicks, fouls, ball out of play), each moved to when it happens with the app's measured
  lead-ins (`hudlMomentAt` in `frontend/src/lib/broadcast.ts`) and given a side by the app's own
  reading of whose code it is (`codeSides` in `frontend/src/lib/matchProfile.ts`). The worker's
  copy of both lives beside the model (`hudl_teacher.py`); a change to one is made to both.

## What this means

1. **Every whole Hudl analysis is training data.** Its windows join the moments training set with
   their match's codings, the same as a Veo match's windows with Veo's events. Player-name codes,
   possession spans and third entries are not moment kinds and are not taught.
2. **It is scored before it teaches.** A new match is first scored unseen against its own
   codings with the live model (the number to beat), then joins training.
3. **Correlate, do not assume.** Hudl and Veo name and time things differently. Each kind's
   teacher time is checked against the run (lead-ins measured, not guessed); a kind that Hudl
   does not code consistently is masked (unknown), never taught as "nothing happened".
4. **Deploy only on a win.** A model trained with Hudl matches replaces the live one only when
   it beats it on unseen matches of both sources by more than the fold noise (about 0.015), and
   does not lose on the other source. Results go in the spec and the domain README.
5. **Parity:** a model that reads Hudl runs spots moments on Hudl runs too (rule 80), shown
   beside Hudl's own codings, never instead of them.
6. **The account:** windows come from the normal Hudl analysis route, one at a time, read only
   (rule 20); nothing is ever asked of Hudl twice after an error.
