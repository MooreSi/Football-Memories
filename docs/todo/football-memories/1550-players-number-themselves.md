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
