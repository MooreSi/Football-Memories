# 2590: assists, and a corner or throw-in only after the ball went out

Owner, 1 January 2027: "go ahead and do assists" (the second weakest figure in the accuracy table of 31 December).

## Where assists stood (eight published matches, today's code)

- Our goals 51. An assist in the match (a pass or restart before the shot) 31; credited to a player 17. Spec 2430 had 21
  credited: the pass weights of spec 2520 now drop some passes the old rule kept, which is where the four went.
- The 16 goals credited by pass were looked at on film: about 12 plainly right, none plainly wrong, the rest too small to tell.
  What is credited can be trusted; what is missing is the problem.
- The 12 goals with a pass seen but nobody credited, on film:
  - 5 where the pass went to one player and somebody else shot: on film the ball mostly reached somebody else first (a pass the
    app did not see, or a run with it). One (Easington 49:33) looks like one player with two tracker numbers.
  - 1 where the receiver's tracker number ends as the pass arrives and the shooter's starts a third of a second later in the same
    place (Studley 26:29): plainly one player, not joined by the players run. One more handover is too far apart to be one.
  - 1 where the passer is nobody the app can name.
  - 4 with no pass, only a corner or throw-in counted for the team.

## What was wrong: restarts that were open play

Spec 2430 made a corner or throw-in within 5 s of a shot the chance made (and before a goal the assist), for the team. On film,
of 30 such restarts across the eight matches: about 10 are real corners, about 11 are open play with no restart at all (players
spread, the ball in midfield), the rest cannot be told from stills. The moments model scores the false ones as high as the real
(0.95 to 1.00).

What separates them is the app's own reading of the ball going out. Every real one had the model's `ball_out_of_play` within
30 s before it with no other restart between (10 of 10); every judged one without it was open play (5 of 5). Veo's tags agree
with the film too (10 of 10 real have a Veo restart within 4 s) but, by the owner's rule of spec 2540, Veo does not decide.
The ball's position on the pitch did not separate them: around restarts the ball tracks are too noisy.

## What changed (`lib/leadUp.ts`)

- A corner or throw-in is what led to a shot only when the last stop or restart of its part before it is the ball going out,
  at most 35 s before (`OUT_BEFORE_S`). A second restart after the same time out has none of its own.
- A part with no out-of-play readings at all (a club's Hudl tags, a part no model read) keeps every restart as before.
- Players are not affected: the app never knew who took a restart, so these were credited to the team only.

## Measured, eight published matches, before and after

| | Before | After |
|---|---|---|
| Our assists in the match | 31 | 30 |
| Our assists credited to a player | 17 | 17 |
| Our chances made in the match | 98 | 93 |
| Our chances made credited to a player | 51 | 51 |
| Their assists | 2 | 2 |
| Their chances made | 26 | 24 |

The seven dropped: five judged open play on film (Easington 46:16 and 55:53, Birmingham Rangers 24:54, Sutton 29:06 and 48:20), two
too distant to tell (Studley 71:08, Birmingham Rangers 28:27). No real restart was dropped. The assist removed is before our goal against Birmingham Rangers at 25:00: the "corner" is a run from midfield on film.

Assists and chances are worked out when a match is opened (`withLeadUp`), so every published match has the change as soon as
the page does; no file is rewritten (rule 87). The player-numbers bundle was rebuilt because it contains this code; its counts
are unchanged.

## Left

- More credited assists need people joined across tracker breaks (the same-place handover) and passes the app misses; not
  the assist rule. A handover join needs the tracker's positions in the library, which it does not load today.
- Seven restart chances left are open play on film but have a real ball-out before them (the model timed or named the restart
  wrongly). The restart reading itself is the next fault; spec 2020/2030 found corners and throw-ins hard on film.

Tools: `~/Football-Memories-Workspace/research/assists-2430` (`diag.ts`, `relaxed.ts`, `restarts.ts`, `rs3.ts` gap to the
ball going out, `restartsheet.py` whole frames at each restart, `film2.py`; sheets in `sheets/0101` and `sheets/rs`).
