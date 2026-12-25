# 1650: shirts in low sun, and a pitch set too short

Owner, 25 December 2026: "do a full analysis of the norton linday vs studley game and then release this to the main library and to lambro's
library, ensure you include all player stats etc." The first build read no shirt number at all, so this went with it.

## What was wrong

- **Our kit refused**: the reader knew the yellow and blue only in the Birmingham match's light.
- **Their blue taken for ours**: our shirts have blue shoulders. Leftover blue readings passed as a second shade of our kit.
- **Loose crops**: Veo has the pitch at 40 m, too short, so every metre and the mast (3.0 m, 4.2 to 4.9 elsewhere) came out small and a child
  was taken to be too tall in the picture. `match_moments.veo_scale` already knew this; shirt reading did not use it.
- **A false 11**: at the right size the reader took the sponsor's name on shirt fronts for an 11. Nobody seen on film wore 11.

## What changed (worker 71a0030)

The other side's colour is never a second shade; crops follow the mast height when it is implausible; the reader was taught 170 numbers and 224
bare shirts from this match, read by eye by the assistant.

## Measured

| | Before | After |
|---|---|---|
| Studley, three parts kept out of teaching: numbers right | 45 of 72 | 57 of 72 |
| The same parts: a number read on a bare shirt | 35 of 121 | 6 of 121 |
| Birmingham, known stretches | 102 of 106 | 104 of 106 (one extra player for 2 minutes) |
| Other matches, pictures read by eye (all taught, so flattering) | | within 3 pictures of before |
| Studley, passes with a known passer | 10 of 62 | 19 of 63 |

Shirts 4, 5, 6, 7, 9 and 16 are numbered; 17 is on the film but shows as unnumbered. Of 54 random sure moments 53 were on one of ours (one was
our own turquoise keeper); the four backs that could be read were right. Coverage is the lowest of the seven matches (others 42% to 92%).

## Not fixed

- A track that goes from one of ours to one of theirs belongs to one side as a whole: about 15 of the 44 uncredited passes.
- Corrected 25 December: the turquoise keeper is ours (Norton Lindsey's), not Studley's as first written here. He stands behind the yellow
  side at both kick-offs, so his passes were rightly counted as ours.
- `teams.observe_frame` drops yellow in shade as grass and keeps the blue. This match's results were corrected by hand (chest centre read again;
  originals in each job's `before-recolour/`). Analysing it again brings the error back.
- Distances for this match may read 15% to a third short.
