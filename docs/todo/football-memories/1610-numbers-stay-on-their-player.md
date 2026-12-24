# 1610: a number stays on its own player

## Why

A player's number can land on somebody else for one position (a third of a second) and come back. Found while drawing Stratford's live
results (spec 1570). Each pitch sample names the follow-cam person it was linked to; for one or two samples that can be somebody else, or nobody.

Counted over our players in all six published matches (about 390,000 positions): about 1,700 go to another person and back, about
4,600 lose the person and find them again, so the number blinks.

## What

`frontend/src/components/videoLab/steady.ts`, read only where numbers are shown or credited (Video Lab's two views, the library's match
video, Who did what and Player Stats). A slip is one or two samples, at most 1.5 s, whose neighbours agree on a person P:

- linked to nobody, and nobody else holds P: keep P;
- linked to somebody else after a jump of over 2 m off the line between the neighbours:
  - P is held by another track only in passing: P comes back, and that track lets go for the moment;
  - P is held by another track that goes on holding them: no number for the moment;
- linked to somebody else, P free and still in the follow-cam's picture: P;
- anything else: left as it was. When P is not in the picture the link was right 21 times to 2 on film.

A position over 2 m off that line is drawn on the line: mostly a half-hidden player whose feet were guessed at the wrong place.
Not touched: the saved tracks, teams, ball, tags, possession and distances. Nothing needs rebuilding.

## Results

Judged on film by the agent, with old and new hidden, over all six matches.

- The first rules failed: with no jump, the old person was right 21 times to 8. The rules above were set from that round.
- Fresh round, final rules: after a jump, new right 24 and old right 7; without one, new right 8 and old right 4. The rest were too close to call.
  The second group is small and not proven on its own.
- Positions where a number is on somebody went up in every match (Leamington 38,060 to 38,730; Cropredy 39,488 to 41,416).
- Who did what, passes with a known passer: Leamington 168 to 175 of 192, Cropredy 148 to 157 (of 208, then 209), Easington 180 to 183 of 266,
  Wolverhampton 139 to 142 of 170; Birmingham 105 of 135 and Stratford 48 of 114, both unchanged.

## Not fixed

A number still goes wrong when the track itself follows somebody else for longer than two samples.
