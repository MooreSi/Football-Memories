# 2430: the pass to whoever scored is the assist

Owner, 30 December 2026: "how do you calculate assists ... there are not many registered, there should be a rule/logic built in that if
a pass is made to the goal scorer the person who passed the ball made the assist ... for both home and away teams", and chances are not
counted correctly either.

## What was there (spec 1870)

The last pass in the 6 s before a shot is a chance made, and before a goal an assist, for either team. A player has it only when the pass
found whoever shot. On the eight published matches: 51 goals of ours, a pass found before 30, a player credited with 17.

## Why so few, goal by goal

- The shot is timed by the moments model and the pass by the ball's path, up to a second apart. A pass that reached the scorer just
  "after" his shot was not looked at.
- One player is often two of the tracker's numbers. The scorer running with the ball read as a pass to himself, and his shot read as a
  pass by "somebody else", and either was taken for the last pass, with nobody to credit.
- A goal straight from a corner or a throw-in has no pass in the list at all.
- The rest the rule cannot mend: no pass seen before the shot (solo goals, direct free kicks, a penalty, scrambles), or the passer is
  nobody the app can name.

## What changed (`lib/leadUp.ts`, `lib/playerCredits.ts`, `matchPlayers.ts`)

- A pass that starts up to 1.5 s after the shot's time counts when it went to whoever shot.
- Whoever shot keeping the ball, and the shot itself read as a pass, are looked past, by the tracker's number, by the player the app is
  sure of, or by the players run's own person (`film[].people`), who need not have a shirt read.
- A corner or throw-in of the same team within 5 s of the shot, with nothing between, is the chance made (and the assist). The app does
  not know who took it, so it counts for the team and for no player. Free kicks and penalties are left out: they may be the shot.
- A restart timed with the shot means the shot was the restart: no assist.
- A player is still credited only when the pass is known to have reached whoever shot. Crediting whenever nothing said otherwise was
  tried and dropped: of five goals it added, one was plainly the pass before the assist on film (Stratford, 22:51).

## Measured, eight published matches, before and after

| | Before | After |
|---|---|---|
| Our goals with an assist in the match | 30 of 51 | 33 of 51 |
| Our assists credited to a player | 17 | 21 |
| Our chances made in the match | 91 | 107 |
| Our chances made credited to a player | 63 | 68 |
| Their assists (7 goals) | 1 | 2 |
| Their chances made | 30 | 40 |

No credit a player had is lost. The four new assists and one new chance were looked at on film: two look right (Stratford 17:56,
Birmingham 8:09), three could not be told from stills, none is plainly wrong.

## Left

- 18 of our goals have no pass before them in the analytics, and 12 have one whose passer or receiver is nobody the app can name. More
  assists now come from knowing more people and seeing more passes, not from the assist rule.
- Some passes between two of ours are listed as the other team's (Cropredy 29:30), which ends the move.
- Opponents have no numbers, so theirs are counted for the team only; most of their goals have no tracked pass before them.
- The match list is made before the players are known, so in a few moves its Assist sits on a different pass from the one the player is
  credited with; the player's figures are right, his name is missing from that row of the sidebar.
- "Chances" in the team's stats are shots; a player's "Chances" are chances he made for somebody else. Unchanged.

Tools: `~/Football-Memories-Workspace/research/assists-2430` (`run.sh diag.ts <tag>`: every goal and what was before it; `dump.ts`:
before and after; `film.py`: contact sheets from the pass to the shot).
