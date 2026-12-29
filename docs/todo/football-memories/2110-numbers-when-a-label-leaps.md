# 2110: a number stays with its player when the tracker's label leaps

**Status:** live 29 December 2026 (worker 2619eb2); state in [HANDOFF](../../HANDOFF.md)
**Sensitive:** no

Owner, 29 December 2026, asked whether to fix the numbers that jump to the wrong player in a swing: "yes fix the numbers and keep on
fixing anything else that comes up".

## What happens

People are looked for three times a second, and the tracker does not know that the camera turns. In a swing it puts a player's label on
whoever is now where he was. About 7 in 1,000 looks end in a leap of over 2.5 widths (1.4 million looks, seven matches), and about 100 a
match carried one of our numbers on to somebody else. Nearly a quarter of those lasted over three seconds.

## The rule (worker, `squad_leaps.py`)

With the camera's movement taken out (`veo_geometry.json`) a leap is plain: nobody runs that far in a third of a second.

1. The stretch is cut where its label leapt. The number stays on the side where his shirt was read.
2. It goes on with him to the label he has next, and back to the one he had before, unless that label's own shirt, or somebody else's,
   says otherwise.
3. Somebody in view for over two seconds whose looks say he is theirs is never given a number of ours.

It is the last step of every players run, so every new match has it. Finished runs take it with `cli film-people`. Hudl runs have no
shirt numbers of this kind and do not change.

## What did not work

- Distance alone: half the first leaps were a player stopping, or his legs hidden behind somebody. The head counts as well as the feet,
  and a label seen once has no known run and needs a longer leap.
- A long step with no other label at either end: always the same player in the ones looked at, five of five lost a right number.
- Giving a number to a stretch that had long looked like theirs: an opponent was our 17 for eleven seconds.

## Measured on the seven matches

- 105 leaps looked at on film while the rule was drawn. In the largest band (over 2.5 widths) 15 of 15 were another player.
- The page changes on about 1,400 looks of 320,000: 246 to another number, 692 new, 463 gone.
- 57 changes of three looks or more, drawn at random: about 48 right, 3 worse, the rest could not be told.
- Goals, assists and shots keep their players. One pass at Wolverhampton is newly credited.
- The by-eye labels of Studley went from 13,820 right and 56 wrong to 13,784 and 66. Those labels name a whole label once, and the
  leaps behind the difference that were looked at were all real (at 241 s "17" can be read on the boy who now has it).
