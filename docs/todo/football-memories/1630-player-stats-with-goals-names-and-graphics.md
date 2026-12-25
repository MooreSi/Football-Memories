# 1630: Player Stats with goals, shots, names and graphics

Owner, 25 December 2026: "share Wolverhampton with Lambro too"; "in player stats add a button to name the players, also add in shots,
shots on target, goals and other useful stats - what else would be useful in a game? [...] in graphical format, professional and broadcast quality".

## What

- **Name players** button: a box for each numbered player. The name joins the number everywhere on the match ("7 · Name · shirt 16").
- Per player: goals, shots, on target (estimate), assists, chances made, passes, received, crosses, into the final third, ball won, the
  keeper's saves, minutes and metres a minute.
- Graphics (references 04 to 07): headline tiles, a player in focus with bars against the team's best and a heat map, compare bars, what
  stood out, a shot map whose marks play the shot, a pass network, and the full table.
- Wolverhampton is shared with Lambro (published record, `shared_with`). All six analysed matches are now.

## How

- **Who shot** (`videoLab/shooters.ts`): the last of ours within 2.5 m of the ball in the 1.5 s before the shot, unless one of theirs was
  0.7 m nearer. Saved on the shot tag as `track_id`, so the gateway needed no change.
- **Goals** go to our nearest shot; a goal with no shot counts for the team only. **Chance made**: the pass that found the shooter within 6 s.
  **Ball won**: our first pass within 8 s of one of theirs, in open play.
- **Distance and heat map** (`lib/playerMovement.ts`): whole-pitch tracks while the app is sure who it is; each part turned to attack right,
  by where our keeper stands. Shown as metres a minute, because nobody is followed all match.
- **Names** (`/api/match-player-names`): in the viewer's own library, in the backed-up preferences. An unread shirt's name is kept with the
  numbering run it was given in, so a rebuild cannot put it on somebody else.

## Checked by eye (one person's reading of the film)

| What | Right | Wrong | No player given |
|---|---|---|---|
| Shooter, 37 shots clear enough to judge (17 more were not) | 30 | 4 | 3 |
| Chances made, 9 looked at | 6 | 3 | |
| Ball won, 9 looked at | 6 | 3 | |

29 of the 37 shots were used to choose the rule; the 8 held back came out 6 right, 1 wrong, 1 none.

Goals with a known scorer: Leamington 13 of 16, Easington 7 of 10, Cropredy 3 of 4, Birmingham 2 of 5, Stratford 2 of 5,
Wolverhampton 1 of 3. "Top scorer" and the like are only claimed when two thirds of that stat has a known player.

## Left out

- **Top speed and sprints.** They came to 24 to 32 km/h for under-11s, which is tracking slipping. Holding a run for two seconds and taking the
  third fastest still gave 25.
- **Tackles, dribbles, duels, ratings.** The app does not detect them.
- **Names for other people.** Decision 033 is still open: a name stays in the library it was typed in.

## Undo

`library_analytics.before-1630.json` sits beside each of the 36 saved versions.
