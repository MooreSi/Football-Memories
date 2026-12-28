# 1990: the wrong player numbers at Stratford

**Status:** Built 28 December 2026; live state in [HANDOFF](../../HANDOFF.md)
**Sensitive:** no

Owner, 28 December 2026: "fix the wrong player numbers at Stratford".

## What was wrong

Racing Club Warwick v Stratford draws 41,405 numbers. About 1,300 people in five of its six parts were looked at. Nearly all were right. The wrong ones:

- A man in a pale coat on the touchline was our 4, again and again, by his looks or by two shirts misread.
- Two of our players joined into one person: our 4 was 6 for half a minute, 14 for 27 s, and lost a goal to 6. Our 14, side on, was read as 4.
- Of two people a number was read on, the first in the list had it. Often the other one's shirt said it in plain view.
- Flashes: somebody in view for under a second, named by looks.

The four mistakes reported earlier that day were on a players run since replaced; these are on the run that is live (`7bfe3288`).

## The rules (app only, so every finished match has them at once)

`videoLab/filmSettle.ts`, before anything is drawn or credited:

1. Off the pitch (over 0.5 m, most of the time) somebody is not ours by looks or by two reads, unless the whole-pitch view has the same number.
2. Named by looks and in view for under a second: no number, unless the whole-pitch view agrees.
3. No shirt (or one) read on this very stretch, and the whole-pitch view has one other player for 60% of it: that player. Two numbers ten apart (6 and 16)
   need 85%, whatever was read.
4. Never a number that somebody else in view has by their own shirt, or that the whole-pitch view has had on them for longer.

`videoLab/filmPeople.ts`: of two people a number was read on, it goes to the one the whole-pitch view has as that player over 1.5 s either side.

**Not done:** trusting the whole-pitch view whenever it disagrees. At Studley the shirt's number was right 1,019 times of 1,019 there.

## Measured on the seven matches

- By eye, whole time in view: Studley 12,478 right and 32 wrong before, 12,475 and 32 after. Stratford part 3: 1,386, then 1,385.
- Every change of two seconds or more was looked at on film. The stretches the rules were drawn from are among them, so this is not an unseen test.
- Goals: three credits change, all right on film. Stratford 29:35 from 6 to 4 and 22:57 to 14 (nobody before); Studley 38:57 to 6 (nobody before).
- No number is on two people. Numbers jump or drop out as often as before.

## Left

- Stratford, 37:44 (part 3, 303 s): our 4's number is on our 8 for six seconds. Before, it was right there.
- Where the tracker goes from one of ours to another in the middle of a stretch, the number is wrong until it ends.
- Part 5 was only looked at where something changed.
