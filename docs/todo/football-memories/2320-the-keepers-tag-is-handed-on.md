# 2320: our goalkeeper's tag is handed on with his ring

**Status:** done, 30 December 2026

## Problem
On the match video our goalkeeper had his ring but no GK tag about one look in thirty, in every match, so the tag blinked. When the tracker gives him a new label, his old one keeps the tag for a
moment; it is in no picture, and as a tag is on one person only, the new label had none.

## What was done
`keeperTag.ts`: while the tag is with a label that is not in the picture, and exactly one person in it has our goalkeeper's ring, he has the tag. Only what is drawn on the match page changes.

## Measured (all eight matches)
818 looks gain the tag, 47 to 169 a match; 54 of 54 looked at are him. Tried first and dropped: the tag on whoever has the ring, with no old label about. It gave 137 more, and four of the 54 looked at were
wrong (a coach in a grey coat, one of our outfield players).

## Open
- Their goalkeeper, that coach and a few others wear our keeper's ring for a moment now and then; they still do.
