# 1410: The goalkeepers and the referee by position, and momentum with Hudl's moments

**Status:** Built (22 December 2026). Owner: "you should be able to tag the goalkeepers correctly now
that you're assigning the teams correctly, same with the referee"; "add/update the momentum bar on Veo
matches so it has the same moments as the Hudl matches"; and, on Stratford Town at 1:35, "why has it
got the player tagged as the referee and the ref not tagged? also i'm unable to change the tag".
**Sensitive:** no. The Lab's and the library's reading of runs already imported.

## What was wrong

1. **A label did not show.** Labels were saved, but the shirt-colour rule then overruled them: a white
   shirt in shade read as the referee's kit, the referee's dark kit as the keeper in black. The label
   changed nothing on screen, so the tag looked impossible to change.
2. **Keepers and the referee were guessed from shirt colour on the video.** Spec 1260's rule reached only
   the whole-pitch view and the 2D pitch; the referee had no rule. With the owner's keeper and referee
   labels hidden, none of the labelled ones was tagged on seven windows.
3. **A wrong keeper turned the match round.** `attackDirection` follows the keepers, so in 8 of 36
   published parts every chance and entry was on the wrong side (Stratford's first half and last part,
   two Cropredy parts, one Easington, one Wolverhampton).
4. **Momentum used the app's guesses for goals and chances.** Stratford's bar drew four opponent goals and
   none of Warwick's five.

## What it does now

- `videoLab/officials.ts`: pitch tracks are cut where the shirt colour changes (a track passes between
  people who cross), then each stretch is judged. **Keepers:** spec 1260, plus the last person back in
  the goal area whatever they wear, not counting people by the corner flags or behind the goal. **Referee:**
  the one moving person inside the lines in a colour worn by one person at a time; people strolling in the
  same colour do not count against it. No referee is named until both teams' kits are known.
- One answer for the video, the whole-pitch view and the 2D pitch (`TeamTimeline.officials`). Order: your
  label, then position, then shirt colour and look-alikes. While an official is known nobody else is
  suggested for that place.
- A label always holds around the moment it was made, and the colour read there never overrules it.
- Which goal a team defends is voted on by people inside the lines first (coats match kits).
- Library versions saved before 22 December 10:00 UTC are worked out again when any part of the match is
  open in the Lab (`beforeRules`).
- The momentum bar of an analysed Veo match (`withVeoAttempts`): attacking third and penalty area entries
  from the app, chances and goals from Veo's own events, weighed as Hudl's (a goal is a chance too: so
  tagged for 2,235 of 2,278 goals in 252 Hudl matches).

## Measured (36 published parts of six matches; 7 with the owner's labels)

- Owner's labels hidden, tagged right: Stratford keepers 570/572 and 378/451, referee 1154/1173;
  Easington 222/224, 361/362, 142/159 (referee), 758/768; Cropredy 289/298, 306/312, 281/282, referee
  264/273 and 287/323; Leamington 340/349, 98/108. Before: none. Weakest: NL v Birmingham Rangers, own
  keeper 319/691 (the follow-cam track goes on to an outfield player) and the opposition keeper 0/17.
- Random crops looked at: the referee right in 71 of 72 (eight Wolverhampton-to-Stratford sets), then about
  45 of 48 (the misses were coaches).
- Each side attacks one way for a whole half and the other way after it in all 36 parts.
- App chances and entries near a Veo shot or corner, on the right / wrong side, before and after:
  Cropredy 28/22 to 56/0, Easington 62/11 to 89/4, Wolverhampton 85/14 to 102/7, NL 90/2 to 91/2,
  Leamington 81/0 both. The bar's goals now equal Veo's score in all six.
- **Stratford 22/33 to 5/60:** consistently opposite to Veo. The owner's labels in part 1 call orange ours;
  the record and Veo call white shirts and yellow shorts Warwick, and that side scores Veo's goals at
  1082, 1377 and 1775 s (frames looked at). Labels win, so the entries followed orange. **Settled in spec 1420:** the labels were
  reversed; Warwick wore white and yellow.

## Open

- Warwick's kit v Stratford: answered, white and yellow (spec 1420).
- The library's score and Match stats count the app's own goals; those now agree with Veo in all six
  matches (spec 1420).
- A Veo match the app has not analysed keeps its bar from Veo's events (shots, goals, corners, free kicks,
  penalties): Veo records no entries.
- Hudl runs: no whole-pitch tracks, and the follow-cam rarely shows both goals, so "last person back" and
  "one at a time" cannot be judged. Keepers and the referee there still come from your labels and shirt
  colour; the label fix applies. This is the parity gap rule 80 asks to be written down.
- The worker's `match_keepers.py` (whole-pitch keepers for player matching) still has spec 1260's rule only.
- The referee is not found all the time on Easington (25 to 60% in most parts): in low sun their grey top
  changes colour. A few coaches in the referee's colour are still picked.
