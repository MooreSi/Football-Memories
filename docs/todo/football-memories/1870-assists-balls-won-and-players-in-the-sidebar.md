# 1870: assists, chances, crosses and balls won on Veo matches; players in the match sidebar; more moments given to a player

Owner, 27 December 2026, with a picture of an analysed match's sidebar and Studley's Player Stats: Veo matches should also record assists,
balls won, crosses and chances; the sidebar should list the players above the game moments as Hudl does, by name or else shirt number, and
follow a number or name changed later; "too many moments are not attached to a player".

## What each became

- **Balls won:** one team's spell on the ball ends the other's with no stoppage between, both spells long enough to be possession.
- **Crosses:** also those nobody of ours met: struck from the wing into the box, 2 s and 10 m or more. The ones before needed a team-mate.
- **Chances made and assists** (`lib/leadUp.ts`): the last pass in the 6 s before a shot or goal, the shot itself not counted as a pass. The
  match's list has it whoever they were; a player is credited only when the pass found whoever shot.
- **Entries into the thirds and the box** carry whoever took the ball there; 884 of them had nobody.
- **Sidebar** (`RailGroup.tsx`, `railPlayers.ts`, `AppRail.tsx`): players above moments on the analysed page and on Veo's own page of the
  match. Picking players shows only their moments. Names and the players run are asked for again every minute while the page is open.
- **Who it was** (`followNumbers.ts`, on top of spec 1810's rule): somebody whose own shirt was read twice as a player is surely them,
  however unsure the link was. A guess is credited with nothing, and that is where most of the lost moments were.

## Measured, the seven published matches, on the players runs live that evening

Studley, people read by eye (16,236 moments in view): right and sure 77.4% to 84.3%, wrong and sure 0.5% to 0.6%.
Moments of ours with a player, before this and after (main at b8ce2c50 against this):

| Match | Goals | Shots | Passes | Received | Balls won |
|---|---|---|---|---|---|
| Studley 575d | 2 to 3 of 5 | 7 to 11 of 29 | 34 to 38 of 67 | 40 to 46 of 67 | 28 to 31 of 56 |
| a45d | 4 of 5 | 10 to 11 of 22 | 74 to 81 of 114 | 75 to 82 of 114 | 44 to 49 of 62 |
| 2f6e | 8 to 9 of 10 | 25 to 26 of 33 | 203 to 219 of 269 | 214 to 224 of 269 | 36 to 37 of 48 |
| 83e9 | 2 of 3 | 18 of 22 | 139 to 142 of 170 | 142 to 146 of 170 | 35 to 37 of 48 |
| acaa | 5 of 5 | 25 of 28 | 113 of 134 | 114 of 134 | 29 of 41 |
| cdb9 | 14 of 16 | 28 of 39 | 173 to 175 of 194 | 177 to 180 of 194 | 46 of 52 |
| 4501 | 2 to 3 of 4 | 12 to 17 of 20 | 166 to 170 of 210 | 184 to 188 of 210 | 52 of 65 |

## Known weak spots

- Studley's shots stay the hardest: low sun, and most shooters have no shirt read near the shot. Knowing people by looks as well (spec 1860,
  another session's) gave 19 of 29 shots, 4 of 5 goals and 52 of 67 passes in a trial, with nothing wrong in 75 checked by eye.
- An opponent is taken for one of ours at about one of their passes, shots and balls won in eight (126 of 1,046; 137 before). Player Stats
  credit only our own moments, so it shows as a wrong number on the video.
- New crosses and balls won were looked at on contact sheets, not counted against a person's tagging: most crosses are real, a few are not.

## Research

No ready-made model fixes this. What works for amateur film is naming each match's people jointly from shirts, looks and track cuts: Lu et
al. (PAMI 2012), GTA-Link (joining and cutting tracks), the jersey-number-pipeline approach. Set aside: FOOTPASS/TAAD (weights not open),
the PARSeq jersey weights (non-commercial licence), SAM 3 and DINOv3 (no gain on people this small for the time they take).
