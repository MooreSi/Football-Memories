# 1550: players number themselves

Owner, 24 December 2026: "i dont know who the players are, can't you just number them from 2 upwards for outfield
automatically as this is what should happen now for all games along with shirt numbers corresponding to each player, we can
always name the players later".

## What it does

On an analysed Veo match, with no labels and no answers, the app groups each of our outfield players and numbers them from 2
(goalkeeper 1), and gives the shirt number too where it can be read. Video Lab's tags and Player Lab's Who did what both use
it. Nothing asks who anybody is. Clicking a player still lets the owner put a number right, and that now goes for the whole
player.

## How

- **Which kit is ours, unlabelled** (worker `squad_kits.sides`): from the sides of the part's saved passes.
- **Shirt reader** (worker `shirt_net.npz`): taught again on six matches. `knows` lists the kits it was taught and refuses others.
- **Who is who** (app `squadAuto.ts`): stretches whose pictures lie together are one player, never two seen at once. A player's
  shirt is the number most readings of that whole player agree on. One number read on two people at once goes to the set that
  can be one player. Two numbers in one group, one after the other in time, are a player and a substitute.
- **Coaches**: somebody by the edge of the pitch 60% of the time or more is left out.
- **Every new match** (gateway `match_players.py`): once a published match's parts are all finished with their passes saved, the
  match players run is queued by itself when the worker is free. Once per set of parts: a failed or deleted run is not repeated
  (`<runtime>/match-players/<record>.json`; delete that file to build a match again).
- Who is who is not stored: the browser works it out from `squad_tracks.json`, so a rule change needs no rebuild.

## Measured (judged by eye by the assistant, not by the owner)

| Match | How | Right |
|---|---|---|
| Birmingham | known stretches | 100 of 106 |
| Leamington | known stretches | 337 of 357 |
| Easington | sure moments, shirt read without seeing the answer | 24 of 24 |
| Cropredy | same | 31 of 32 |
| Wolverhampton | same | 38 of 41 |
| Stratford | same | 33 of 36 |

**These flatter it.** The reader was taught on pictures from all six matches, and rules were settled while looking at them;
Stratford's lead rule was relaxed after its blind check had shown shirt 8 missing (30 of 37 before). A match kept out of the
teaching read well for our orange kit (Easington, Wolverhampton, Cropredy) and badly for a new digit shape (Birmingham).

## The live results (24 December 2026)

The six runs the gateway queued, through the app's own code. The table above is from test copies; a new run picks slightly
different pictures, so groups can differ. Cropredy and Wolverhampton gave the same player at over 99% of shared sure moments.
Easington and Stratford did not (97% and 91%), so both were judged again on fresh random moments, answers hidden.

| Match | Run | Right | Sure of our time | Passer known |
|---|---|---|---|---|
| Cropredy | fa414413 | not judged again | 97% | 145 of 208 |
| Leamington | a469d14a | 338 of 357 | 90% | 162 of 193 |
| Birmingham | 2533133d | 101 of 106 | 84% | 105 of 135 |
| Wolverhampton | 79f15767 | not judged again | 83% | 139 of 170 |
| Easington | bfa808a3 | 34 of 36 | 75% | 181 of 266 |
| Stratford | d114026d | 25 of 29 | 57% | 48 of 114 |

- Stratford: two of the four misses are the wrong player; the other two are shirt 8 shown as an extra, unread player.
- Extra unread players: Easington one (6 minutes), Leamington one, Stratford two (10 and 16 minutes, one mostly shirt 8).
- Birmingham's shirt 6 can be read by eye on some frames though the app marks that player unread: that kit's reader can improve.
- `pitch_tracks.json` uses the same ids for people and balls: filter `kind == "person"` before looking a track up.

## Limits

- A new kit or digit shape gets automatic numbers without shirts until the reader is taught it.
- An automatic number is for one match: nothing says that 5 in one match is 5 in another.
- Three Birmingham players have no readable shirt.
- Stratford is the weakest: sure of about half of our players' time (Cropredy 97%).
- Hudl matches have no whole-pitch picture and get no numbers.

## Tests changed on purpose

- App `SquadInPlayer.test.tsx`: "asks who is who when no shirt number can be read" pinned the behaviour the owner asked to
  remove. Replaced by "numbers our players by itself... and asks nothing" and "takes a typed shirt number for a player you click".
  The wording for runs too old to number changed with it.
- Worker `test_shirt_net.py`: the brighter orange was refused; the new reader was taught it. `test_squad_looks.py`: the example of an
  unreadable kit is now red, as white was taught; its assertions are unchanged.
