# 1420: Goals settled by the next restart; chances and on target counted properly

**Status:** Built (22 December 2026). Owner: "rcw won 5-0, its showing as lost 0-4 to statford"; "find out
why the app analytics is missing a goal compared to veo ... there are other analysed matches where it has
missed goals"; "research externally how you can improve this accuracy"; "are the match profile stats
correct, it shows rcw as only having 10 chances and 0 on target when they won the game 5-0? ... build the
model so improve this for all games".
**Sensitive:** no. Runs already imported; no request to Veo or Hudl.

## What was wrong

1. **Stratford 0-4 instead of 5-0: the team labels in part 1 were reversed.** All 18 called orange ours. Warwick
   wore **white shirts and yellow shorts**: that side scored all five of Veo's goals, orange kicked off
   after each one, the club's name is on a white shirt, and the owner gives the score as 5-0. Veo and the
   record had it right. (The Lab's ring for the opponent is orange, which may be how the labels came about.)
2. **Missed goals were thrown away by rules, not missed by the model.** The model gave nearly every one a high
   probability. The rules then kept only the last goal before a kick-off, dropped a goal whose kick-off fell
   outside the part, and took a kick-off in a part's first 25 s for the start of a half (Stratford's
   goal at 22:57, 4 s into part 2). Training on that goal would have changed nothing.
3. **Chances were the wrong thing.** The profile counted the pitch reader's "fast ball towards goal". Over six
   matches 127 of 368 were within 5 s of a Veo shot (35%); of the model's own shots, 175 of 245 (71%).
4. **On target was nearly always 0.** It needed the ball seen crossing the line between the posts.

5. **White shirts in the sun had no team.** A white shirt in the shade reads dark blue, and that was the only
   shade parts 2 to 6 knew, so everyone in white in the sun was left out (3,320 readings in part 2) and
   Warwick had 19% of the ball there.
6. **Easington's restarts counted for the wrong side.** The Lab fills in corners, goal kicks, throw-ins and
   kick-offs from the run's copy of Veo's events, which has the teams reversed: 43 landed on the wrong side.

## What it does now

- Worker `goal_judge.py`: each likely goal is judged on how sure the model is, how likely the next restart
  within 75 s is a kick-off (no other restart or later goal first), and how likely it is another restart.
  The side is the one that attacks the end it was scored at, voted by the part's own shots, corners and
  goal kicks. The rule is written on the goal (`"rule": "next restart"`) and has its own cut-off, so the app's
  60% does not apply to it.
- App: where the model read the run, its shots are the chances and the reader's `chance`/`on_target` are left out
  (`withoutReaderAttempts`, in the Lab and in the library).
- A team's other shade, labelled in one part, reaches the others (`publishedSeed`), and true white decides a
  team when its other shade is the dark blue of open shade (`colourless` in `kits.ts`). Any other pale shade
  still decides nothing: the sun washes every colour out the same way.
- The Lab turns the run's copy of Veo's events round where the match was reversed (`runTagsSided`).
- On target is **estimated** (`onTargetEstimate.ts`): every goal, plus a share of the other shots by what
  followed (corner 53%, goal kick 14%, anything else 51%), from 3,675 chances of 96 Hudl matches tagged
  with both. It is named "On target (estimate)" on every page, is never listed as a moment and gives no saves.
- Easington's Veo page: Veo has its teams reversed, and since spec 1410 its momentum bar used those reversed
  events. `withCorrectedSides` turns Veo's live copy round wherever the library is read.

## Measured

- **Goals, 21 matches, each read by a model that never saw it** (170 Veo goals, within 6 s): old rules and
  cut-off found 144 with 6 false (F1 0.90). The judge, its weights fitted on the other 20 matches: 157 with
  10 false (0.93). The shipped weights (fitted on all 21, so flattered): 159 with 10 false. Right side 146
  of 159, where 6 of the wrong ones are Easington's, whose teacher events are themselves reversed, and 7 are elsewhere
  (5 in NL v Bolehall Swifts).
- **Six published matches, live model:** 48 of 48 goals, none extra, all on the right side: Easington 10-2,
  Cropredy 4-0, Wolverhampton 3-2 (was 3-4), NL 5-0, Leamington 16-1 (was 14-1), Stratford 5-0. Only Stratford
  was unseen by both the model and the judge, so this is not a fair test; the line above is.
- Old code reproduced all 36 live moment files exactly before they were replaced.
- **All six, app against Veo (ours-theirs), after:** chances Easington 35-10 v 28-11, Cropredy 16-7 v 18-6,
  Wolverhampton 27-28 v 23-27, Stratford 19-11 v 24-11, NL 30-12 v 27-20, Leamington 39-4 v 32-5. Attacks on
  the right / wrong side: 88/5, 54/0, 108/6, 77/2 (was 17/49), 90/0, 80/0.
- **Possession, Stratford:** 32-68 with the labels turned but the sunlit shirts missed, 44-56 after. Veo gives no
  possession, so nothing outside the app checks this figure.
- **A better shot detector was tried and not kept:** F1 0.672 against the live 0.676.
- **On target, each Hudl match counted with the other 95's shares:** off by 1.6 a team on a mean of 10.3, within
  2 for 77%, no lean. Not checked on a Veo match: Veo does not record it.

## Sources

- SoccerNet 2025 challenges (event spotting with the team): https://arxiv.org/abs/2508.19182
- Automatic event detection in football using tracking data (a kick-off confirms the goal; goals at the end
  of a period are the hard ones): https://arxiv.org/html/2202.00804v1
- Broadcast-tracking event detection, Sports Engineering 2026:
  https://link.springer.com/article/10.1007/s12283-026-00549-4

## Open

- 11 to 13 of 170 goals are still missed on unseen matches and about 10 in 170 are false.
- Shots are right about two times in three. Better needs a better model, not better rules.
- Hudl runs have no moments model, so they keep the reader's chances and on target (rule 80's gap); beside them
  the page shows Hudl's own.
