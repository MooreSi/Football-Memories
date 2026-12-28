# 1900: our goalkeeper has our ring and his tag, and nobody else does

Owner, 28 December 2026: "fix our goalkeeper sometimes getting the other side's ring colour".

**What was found (every keeper-like moment of all seven published matches, looked at on film):** two faults.

1. **The ring:** our keeper's shirt is no team's kit, or looks like theirs (turquoise in the shade at Studley is as blue as Studley).
   When the link from the picture to his pitch track was lost, his ring fell back to his shirt.
2. **The GK tag was the worse half.** It sat on their keeper (Birmingham parts 1 and 2, Stratford part 4), a spectator behind the goal
   (Easington part 5) and a man in a blue coat (Birmingham part 1), and our keeper had none in whole parts of five matches. The players run
   told which goal is ours ten minutes at a time: a team camped in the other half looks as if it defends that goal.

## What it becomes

- **Worker (`squad_keepers.py`):** our goal is told for a whole half at once, and an unclear half by the other one. Only people inside the
  lines count. Whoever is always the last person back is a keeper whatever they wear; somebody behind the goal line is not.
- **Finished matches:** `cli film-people` also puts the keepers right (`put_right`), from the saved results. No film is read. The
  originals stay beside (`*.before-people`).
- **App (`filmPeople.ts`, `keepersOnFilm`):** our keeper is a person in the picture. He keeps our ring and the GK tag through breaks in the
  tracker. Never two at once; where two could be him, the one with the keeper's ring is. What the owner said of somebody stands.
- Drawing only: the saved analytics, possession and credits do not use it.

## Measured on the seven matches (looks at him, about three a second)

| Match | GK tag on our keeper, before | after | GK tag on somebody else, before | his ring put right |
|---|---|---|---|---|
| NL v Studley | 986 | 3574 | | 700 |
| NL v Birmingham | 1650 | 3450 | 652 their keeper, 74 a man in blue | 114 |
| RCW v Stratford | 478 | 2323 | 578 their keeper | 11 |
| RCW v Easington | 1607 | 2973 | 617 a player and spectators | 396 |
| RCW v Wolverhampton | 3503 | 5516 | | 953 |
| RCW v Leamington | 1982 | 1959 | | 18 |
| RCW v Cropredy | 2763 | 2843 | | 81 |

Shirt numbers on our outfield players (65 to 93%), numbers on opponents (none) and every goal's scorer are the same as before.

**Left over:** a new tracker number that lasts one look has no tag (1 to 4% of looks, a third of a second each). Where the tracker takes him
and an opponent for one person, that opponent has his tag for a second or two: seen a few times at Studley (deep shade) and Birmingham.
Easington's 12 has our ring for 15 seconds in part 1 (the pitch rule of spec 1410, not touched here). Wolverhampton part 2 has him on the
video but not on the 2D map: his pitch track there wanders to a spectator.

## State

Live 28 December 2026: worker 9da0cbf on both Macs (MacBook backup `src.30042d8`), the seven players runs refreshed (`film-people`, hashes and keepers as measured), admin library and 8765 on db8d0797; families update themselves.
Seen on the real page (read-only copy of the live build): Studley 1:03:55 and Birmingham 14:08, tag and ring on our keeper.
