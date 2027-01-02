# 2640: the pass the scorer was played, where the passes missed it

Owner, 1 January 2027: "fix the passes the app misses before goals".

## Where it stood (eight published matches, today's code)

- Our goals 51. A lead-up (a pass or restart before the shot) 29; an assist credited to a player 17.
- The 22 goals with no lead-up at all, looked at in the picture (who had the ball at their feet, from the ball chains and
  the tracked boxes, with the players run's reading of who is ours): most are the scorer's own run, a goalmouth scramble,
  a rebound, or a strike straight from a kick-off (match 2f6e: our 8 shoots from the centre spot; a team-mate standing
  beside the placed ball is not a pass). Where somebody else had the ball just before the scorer it was mostly an
  opponent: of 11 "passers" a picture-only finder named, 9 were not ours by the players run. No rule was kept for these.
- The 12 goals with a lead-up and nobody credited are the missing passes. In 11 of them the known pass went from A to a
  team-mate B, surely named, and a third player C shot: the pass from B to C (or back to A, a give-and-go) was missed.

Blind film cards of all 51 goals (24 moments round each, cropped round the ball) were tried first and dropped: of the
first 14, the reader could see a goal in 2; the rest were too far away, or the detector followed a spare ball.

## The rule: the receiver played it on

The worker now writes, at every shot and goal of `match_moments.json`, who had the ball at their feet in the picture in the
8 s before it and the second after (`holders`: `[track, from, to, sightings]`, `shot_holders.py`, worker 2630 commit).
The page, where the last known pass went to somebody other than whoever shot (`playedOn` in `lib/leadUp.ts`), takes the
pass from B to whoever shot when the picture has B with the ball after the pass, then whoever shot holding it for two
sightings or more (`HELD`), with nobody else holding it for three or more (`BETWEEN`) between. That pass keeps the known
pass's id, so the page's moment list (which works out lead-ups before it knows who anybody is) and the credits name it
alike. Team counts do not change: the lead-up was there already; only who made it does.

### On film

- Goals (the rule was chosen here): of 8 receivers the picture saw with the ball and then the scorer, a reader of close
  frames (A, B, C boxed, asked who struck it and who last played it to him, not what any software thought) saw B play it
  to C in 2, plainly not in 3, and could not tell 3. (The reader thought B struck it himself in two of the three. Whole frames
  through the finish, 2 Jan, show otherwise: B's shot was saved and C put the rebound in, so there was no pass and the scorer
  is named right. The close frames stopped before the rebound.)
  The three wrong ones all had C seen once; with `HELD` 2 the right two stay and the wrong three go.
- Shots that were not goals (not used to choose it): 13 uncredited, 7 the rule takes, 6 it does not, shuffled and read the
  same way. Of the 7 taken: B to C in 5 (2 of them sure), none plainly not, 2 too small to tell. Of the 6 left out, 1 was
  B to C and 5 could not be told.
- Together: 7 right, none wrong, 3 not readable, of 10 the rule takes.

### On the eight matches with the page's own code

Chances credited to a player 51 to 56 before spec 2630 (passes linked in the picture) refreshed the library versions, and 54
to 59 after it, the same five shots (match 2f6e at 676.7 to our 11; 83e9 at 755.0 and 2525.0 to 6 and 14; cdb9 at
866.0 and 1994.3 to 6 and 16; match times in seconds). Four of the five were read on film as the pass from B to C, one too small.
No credit was lost and no team count moved. **No goal gained an assist on these eight matches**: the page joins one player
across tracker numbers only through the players run, more strictly than the research did through `track_links.json`.
The give-and-go at a45d 1775 (B to C on film) has an opponent with the ball for three sightings just before
the shot, so the page leaves it; the goal at cdb9 3523 is seen once for the scorer. The rule applies to goals in the same way
as shots on any match analysed or refreshed from now.

## Left

- No goal here is misnamed. Checked 2 Jan on whole frames through the finish: both "B struck it" goals (b460 at 78 s, 420d at
  524 s) were B's shot saved and C's rebound, and the page names C. Judge a scorer on frames that run past the ball going in.
- The goals with no lead-up are mostly not passes; the ones that are need a reader of passes in the picture (spec 2620).

Tools (outside git, film of children): `~/Football-Memories-Workspace/research/goalpass-2630` (`holders.py` spells,
`fedby.py` the picture-only finder that was dropped, `relay.py` and `relay_shots.py` the rule, `close.py` and `rclose.py`
close frames, `shotsheets.py` shuffled sheets, `reads/` the readings, `hidden/` the keys); harness scripts in
`research/assists-2430/clean` (`gdump.ts`, `sdump2.ts`, `glead.ts`, `gsides.ts`, `gfed.ts`, `gp.ts`; `MM=mm2630` reads the
copies with `holders`), `mark2630.py`, `refresh2630.py`.
