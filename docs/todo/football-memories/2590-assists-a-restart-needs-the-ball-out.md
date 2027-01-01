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
    place (Studley 26:29). Correction, same day: this goal is credited (to shirt 6). The harness that listed it read only the
    shot's tracker number and missed the credit the players run gives; see "Second round" below. One more handover is too far
    apart to be one.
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

## Second round, same day: a restart whose ball never stopped (owner: "fix this")

### The handover (Studley 26:29): nothing to fix

The goal at 26:32 is already credited: a pass from shirt 6 to the receiver, and the shooter's tracker number is the same person
by the players run (`person`), so the assist goes to shirt 6. A join of a receiver's tracker number ending into a shooter's
starting nearby (built and tested) changed nothing on any of the eight matches, so it was not kept. The claim above came from
a harness column that ignored the players run's credit.

### Restarts the model named in open play

Seven restart chances were open play on film even with a real ball-out before them. What told them apart on film is how the
ball behaves just before: at a real corner or throw-in it is placed or held still; in open play it never stops. Measured from
the app's own ball chains (no Veo): the longest time one ball stays within 0.004 of the picture, from 4 s before the restart to
1 s after.

- On the 30 judged restarts: every real one but one was still for 1.1 s or more; the open-play ones mostly under 1 s.
- Checked blind on 24 restarts not used to choose it (random, seed 2590, 12 each side of 1 s, judged before unblinding):
  - still under 1 s: 2 plainly real, 10 open play or unclear;
  - still 1 s or more: 9 plainly real, 3 unclear.

What changed:
- Worker (`restart_ball.py`, called from `match_moments.spot`): every corner and throw-in in `match_moments.json` carries
  `ball_still_s`. New matches get it by themselves; the published parts had it added (file and manifest hash only, the moments
  themselves unchanged).
- Page (`lib/leadUp.ts`): a corner or throw-in with `ball_still_s` under 1 s (`STILL_S`) leads to no chance or assist. A part
  without the reading (Hudl, an older run) keeps its restarts. The library version keeps no word of it, so the page takes it from
  the part's file by the moment's place and time (`filmReading` in `lib/appMatch.ts`), as it does a shot's save.

Measured, eight published matches, after the first round and after this one:

| | First round | Now |
|---|---|---|
| Our assists in the match | 30 | 29 |
| Our assists credited to a player | 17 | 17 |
| Our chances made in the match | 93 | 87 |
| Our chances made credited to a player | 51 | 51 |
| Their assists | 2 | 1 |
| Their chances made | 24 | 20 |

The ten restart chances dropped, on film: nine open play (Easington 50:55, Stratford 43:36, Birmingham Rangers 11:11 and 23:52,
Leamington 53:37 and 54:53, Sutton 34:09, 40:41 and 54:02) and one real corner lost (Wolverhampton 60:26, ball still 0.4 s by the
chains though placed on film). The assists removed: ours before the Leamington goal at 53:42 (a throw that was open play) and
theirs before Sutton's goal at 40:43 (no corner taken). Six of the seven open-play restarts of the first round are gone; Birmingham
Rangers 52:46 (ball still 1.2 s) stays.

## Left

- More credited assists need passes the app misses (the ball mostly reached somebody else first on film), not the assist rule.
- One open-play restart chance is left (Birmingham Rangers 52:46), and one real corner is lost (Wolverhampton 60:26). The
  restart reading itself is still weak; spec 2020/2030 found corners and throw-ins hard on film.

Tools: `~/Football-Memories-Workspace/research/assists-2430` (`diag.ts`, `relaxed.ts`, `restarts.ts`, `rs3.ts` gap to the
ball going out, `restartsheet.py` whole frames at each restart, `restartclose.py` close frames, `mark2590.py` timed copies for the harness (`MM=1`), `rsl.ts` restart chances, `film2.py`; sheets in `sheets/0101` and `sheets/rs`).
