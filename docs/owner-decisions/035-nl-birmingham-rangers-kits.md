# 035: NL vs Birmingham Rangers (13 Dec): which team wore the lime kit?

**Status:** answered 2026-12-15
**Raised by:** spec 1320, 2026-12-15

## The question
In NL vs Birmingham Rangers one team wore lime (the kit NL wore in all four earlier NL matches
the app read) and the other an orange/red kit. Veo gives the lime team's moments to the
opponents. Did NL wear lime (Veo has the teams the wrong way round, as it had at Easington), or
did NL wear the orange kit that day?

## Why it matters
- The Trial match in the library says which team is "ours": score, possession, chances and the
  Match Profile all follow it. If Veo is right, Veo's 2-3 stands; if the kits say true, NL won 3-2.
- Training is not affected: the model learns from each kit with Veo's events for that kit, which
  agree with each other either way.

## Evidence
- Kit colours (a, b): NL in Bournville, AFC Birmingham, Sutton Tigers and Boldmere about
  (118-131, 174-192). This match: lime (122, 185) and orange (154, 146). Home match on Veo.
- Veo's sides against the app's lime side in window 1: 37 moments say the lime team is Veo's
  opponent, 2 say it is Veo's own.

## Provisional default (used until answered)
NL wore lime (the usual kit, at home): the Trial record's `own_kit_index` picks lime in every part,
and its copy of Veo's figures is shown swapped (`veo_sides_swapped`), as for Easington.

## What changes if the answer differs
"NL wore orange": flip `own_kit_index` in the record and drop `veo_sides_swapped`; the parts'
library versions re-save the next time a part is opened in the Lab.

ANSWER: NL wore orange (owner, 2026-12-15). Veo had the teams the right way round, so Veo's
2-3 stands. The Trial record takes the orange kit as ours in every part and keeps Veo's figures
unswapped (no `veo_sides_swapped`). Lime is not a safe guess for NL in later matches.

## Follow-up found after the answer (2026-12-15)
With NL in red/black, Veo is right in the first half and wrong in the second. Veo marks every
event period 1 (it never saw half-time), so its sides follow attacking direction and flip at the
break. Checked on video: red kicks off after the goals at 1265, 1358 and 1500 s (first half) and
after the goal at 2532 s (second half), so yellow scored all four. Veo's own events agree: its
"own" kicks off after the first-half goals and its "opponent" after the second-half ones.

The Trial record flips Veo's second-half sides (`veo_sides_fixed`) and recounts score, stats and
totals from the corrected events: **0-5 to Birmingham Rangers**, where Veo showed 2-3. Veo's own
score is kept as `veo_score`, and the page says both. Training uses the same corrected sides.
If the owner knows the real result was different, say so here.

## Correction (2026-12-16)
"Orange" was the NL goalkeeper's shirt, not the outfield kit. The owner reported the NL keeper's goal
kick at 0:47 shown as Birmingham Rangers'; the frame and the owner's own labels in part 1 show NL in
yellow and blue with an orange keeper. NL won 5-0. The Trial record now takes the yellow kit as
ours in every part, and Veo's first half (not its second) is the one turned round (decision 036).
Lesson (mine): name the outfield kit when asking, and check one frame against the answer.
