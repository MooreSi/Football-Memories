# 022: On a whole-pitch Veo run, do your corners replace Veo's metres?

**Status:** open
**Raised by:** Video Lab session, 2026-11-29 (spec 910, pitch calibration on whole-pitch Veo runs)

## The question
A whole-pitch Veo run starts from Veo's own calibration: Veo's pitch rectangle and size place
everyone in metres. When you confirm the four physical corners on the whole-pitch view (or mark the
pitch on the follow-cam), should those replace Veo's calibration for positions, distance and speed,
or only correct the outline drawn on the video and who counts as on the pitch?

## Why it matters
Veo's rectangle is whatever was set up in Veo. On RCW vs Leamington the goals stand about a metre
outside Veo's goal lines, and a youth game is often played inside a bigger painted pitch. Replacing
Veo's metres makes the pitch map match the pitch actually played on; keeping them keeps Veo's
numbers comparable with what Veo shows.

## Provisional default in use
Your confirmed corners or pitch marks replace Veo's calibration for metres (as they do on every
other run), at the pitch size you choose on the pitch map (Veo's size until you choose). Without
them, Veo's calibration is used. Undo with "Go back to Veo's calibration".

## What changes if the answer differs
"Outline only": `placePeople` and the pitch source would keep Veo's metres and the corners would feed
only the outline and the on-pitch decisions; the pitch size choice would go away on these runs.

ANSWER:
