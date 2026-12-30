# 2330: one player has one ring

**Status:** done, 30 December 2026

## Problem
On the match video a player sometimes had two rings, one under his feet and one at his waist, about one picture in twenty-two. Where somebody crosses him the tracker draws him twice, whole and cut
short, as one of its labels ends or the next begins; mostly for a single look, a third of a second.

## What was done
`oneRing.ts`: two outlines are one player when they are on the same side, their heads are level, one lies inside the other (85%) and they share half their area. The look of the label that is within a second
of its beginning or end goes, if it has no number. Two numbers, two sides, or a keeper beside a player stay two people. Only what the match page draws changes; the Lab keeps every outline to click on,
and no count or statistic uses it.

## Measured (all eight matches)
1,719 double rings go, 177 to 287 a match. No number goes, nobody else's ring or number changes, same scorers. Of 48 looked at, 46 were one player; the other two were a team-mate right behind another, who loses
his ring for a look.

## Open
- About half the overlapping pairs stay: two outlines with different numbers (207 looks in eight matches; of 48 looked at about half really are two players, so no rule), a label that is not beginning or ending, or outlines that share less than half.
- Seen on the match page in a browser, five moments at Sutton: one ring each.
