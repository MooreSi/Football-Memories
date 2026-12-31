# 2470: Crosses and balls won checked on film; no crosses from the far wing

**Status:** crosses change built 31 December 2026; balls won measured, not changed.
**Sensitive:** no. Analysed runs only; nothing asked of Veo or Hudl. Pictures of children stay in the research folder, never in the repo.

Owner, 31 December 2026: work through the weakest figures (item 2: assists, crosses, balls won). Crosses and balls won had no
accuracy figure: no match was checked for them.

## Measured

Every cross on the eight published matches (78) and 80 random balls won, as the saved library versions have them, were cut from the
film (four moments each, rings as the page draws them, the credited player boxed) and judged by eye with the app's claim beside it.
Tools: `~/Football-Memories-Workspace/research/credits-2470` (`count.py`, `mklist.py`, `cut.sh`, `draw.py`, `draw2.py`, `JUDGE.md`).

| | Right | Wrong | Unsure |
|---|---|---|---|
| Crosses (all 78) | 44 (8 of them corners) | 24 | 10 |
| Balls won (80 random), close crops | 30 (5 on the wrong player) | 21 | 29 |

Balls won judged twice (wide and close crops): the two readings never said yes and no to the same one. Wrong ones: the same team
already had the ball (11: possession flickers to whoever of theirs is nearest), a restart or a stoppage (5), the keeper holding it, the ball
elsewhere. **About 6 in 10 balls won are right.** Not changed here: a stricter rule needs a look at what it loses, which this set
(51 decided) is too small to show.

## Why crosses were wrong

Veo's camera stands by the y = 0 touchline on all eight matches (`veo_geometry.json` `view.camera_m[2]` about -26 m). Crosses the
app placed on the far wing were nearly all wrong: a ball played in midfield, placed on the far touchline, where people are a few
pixels tall and a small error in the picture is metres on the pitch.

| Where the app placed the start | Right | Wrong | Unsure |
|---|---|---|---|
| Near wing | 41 | 9 | 5 |
| Far wing | 3 | 15 | 5 |

## Change

`analyticsTags` takes `nearSide` (the touchline the camera stands by, from `nearSide(geometry)` in `veoPitch.ts`, whole-pitch Veo runs
only) and leaves out a cross, of either rule (pass to a team-mate, or not met, spec 1870), whose start is on the far half. Without a
camera (Hudl, or no geometry) nothing changes. Passes and every other moment are untouched.

**On all 48 published parts, the page's own code** (`refresh-2440/go.sh x2470`): crosses 78 to 55, no other moment changed in any part.
Of the judged ones, 15 of the 24 wrong go and 3 of the 44 right (s004 Easington 270.7 s, s016 Studley 21.6 s, s065 Leamington 461.9 s, all
genuinely from the far wing). **Right among the decided: 65% to 82%.**

| Match | Crosses before | After |
|---|---|---|
| Easington (2f6e) | 6 | 3 |
| Cropredy (4501) | 9 | 5 |
| Studley (575d) | 7 | 4 |
| Wolverhampton (83e9) | 6 | 6 |
| Stratford (a45d) | 6 | 3 |
| Birmingham (acaa) | 15 | 12 |
| Leamington (cdb9) | 17 | 12 |
| Sutton (edb0) | 12 | 10 |

**Limit:** the rule was found on these same 78 crosses; every cross on the published matches was judged, so there are none left to test it
on. Half the pitch is the natural line, not a tuned one. The next new match is the first fair test.

## Open

- Balls won: possession flicker and restarts (above). Needs a bigger judged set before a rule.
- A far-wing cross is sometimes real (3 here): the far wing needs a better placement, not a rule.
- Corners are listed as crosses too (8 of the right ones); the corner is also its own moment.
