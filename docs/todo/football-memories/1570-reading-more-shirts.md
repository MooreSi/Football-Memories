# 1570: reading Birmingham's and Stratford's shirts

Owner, 24 December 2026, asked whether to work on reading the Birmingham and Stratford shirts better: "Yes".

## Why they were missed

- **Birmingham**: that kit's digits have another shape. The reader had been shown three pictures of its 6, two of its 4 and one of its 17,
  so it read the 6 as 9 and left 4 and 17 unread. The number also sits high: many 4s and 17s are cut off at the top of the crop.
- **Stratford**: three things. Faint numbers in low sun and shade; a colour filter (`SHIRT_REACH`) that dropped a quarter of
  the pictures of our players, those in the hardest sun among them; and 11 and 16, both in dark sleeves, grouped as one
  player though their numbers were read.

## What changes

- Worker: the reader taught again with about 300 more numbers read by eye (the assistant's eye), and `SHIRT_REACH` 26 to 34.
- App (`squadAuto.ts`): the numbers read on two stretches now count, a little, when deciding whether they are one player.

## Not changed

Nothing is asked of the owner. The rules for what makes a number a player's are the same. No face, build or gait is used to say who a child is.

## Measured (read by eye by the assistant, not by the owner)

Reader alone, taught without half of the match it was asked about, numbers sure at 0.6:

| Kept-out half of | Numbers read by eye | 1550 reader | New reader |
|---|---|---|---|
| Birmingham | 134 | 32 right, 38 wrong | 115 right, 4 wrong |
| Stratford | 73 | 60 right, 0 wrong (it had been taught some of these) | 62 right, 1 wrong |

Whole builds with the final reader (taught on all six matches), the wider filter and the new grouping. Stratford and Easington: random
moments where a number could be read, neither version's answer shown while reading:

| Match | Live before | New |
|---|---|---|
| Stratford | 24 right, 8 wrong, 5 not sure (37) | 32 right, 1 wrong, 4 not sure |
| Easington | 20 right, 4 wrong (24) | 21 right, 3 wrong |
| Birmingham, known stretches | 101 of 106; shirts 5, 9, 16 | 102 of 106; shirts 4, 5, 6, 9, 16, 17 |
| Leamington, known stretches | 338 of 357, one extra player | 340 of 357, none extra |
| Wolverhampton | shirts 4, 6, 7, 8, 11, 14, 15, 16 | the same player at 99.5% of shared sure moments |
| Cropredy | shirts 4, 7, 8, 11, 14, 16 | the same player at 99.9% of shared sure moments |

- Stratford has a shirt 14, on for about the first part, which was an unread player before.
- The share of time the app is sure of hardly moves (Stratford 57% to 57%, Birmingham 84% to 85%, Wolverhampton 83% to 82%).
- The final numbers flatter it: the reader has now been shown pictures from every match here, and the grouping weight was picked
  on Stratford, Birmingham and Leamington. 0.2 gave much the same there, with one extra 4 minute player at Birmingham.

## Live results, 24 December

All six rebuilt with the released worker and scored on the same moments and stretches as above:

| Match | Live now | Share of time sure |
|---|---|---|
| Stratford | 33 right, 1 wrong, 3 not sure (37) | 57% |
| Easington | 21 right, 3 wrong (24); one extra player for 3 minutes | 73% |
| Birmingham | 103 of 106, the other three not numbered; shirts 4, 5, 6, 9, 16, 17 | 85% |
| Leamington | 340 of 357; none extra | 91% |
| Wolverhampton | the same player at 99.5% of shared sure moments | 81% |
| Cropredy | the same player at 99.9% of shared sure moments | 96% |

- Known fault, not new here: a player's track can land on somebody else for one sample (a third of a second) and come back.
  In 48 random sure moments at Stratford, 2 were on somebody who is not ours; one was followed and was such a jump.
- When drawing on film, use the frame at the sample's own time. The nearest whole second is up to 0.17 s off, a body width at a run.

## Tried

- Grouping weight 0.3 to 0.6: broke "a number misread now and then is no second player". 0.15 keeps it.
- Colour reach 45: hardly more readings than 34, and past 36 the other side's orange comes in.
