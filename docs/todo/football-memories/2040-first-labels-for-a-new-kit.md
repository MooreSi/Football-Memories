# 2040: first pictures of a new kit labelled by a model on the Mac

**Status:** live. Worker a0b8da8 on both Macs, 30 December 2026. The seven other sides' kits are learnt, and the averaged reader (0.7 sure) is in use since 06:25 by the owner's decision.
**Sensitive:** no

Owner, 28 December 2026: "build 1-6". This is 5. The shirt reader starts a kit it has never seen from its own readings (spec 1880). The idea: a
general model reads the first shirts, once a person over several pictures, and the reader learns from those.

## What was tried

macOS's own text reader (Vision, accurate, no download) on 1,528 of the by-eye pictures, 7 kits, enlarged five times, then again cropped to the back:

| | Whole picture | Cropped to the back |
|---|---|---|
| Read right | 7 | 7 |
| Read wrong | 1 | 2 |
| Nothing read | 1,520 | 1,519 |
| People named (65 in the two exam parts, up to 16 pictures each) | 0 | 0 |

It reads a printed control number, small and blurred too, so the tool works; it does not take a number on a shirt for text. PARSeq as it comes had failed too
(spec 1750).

Owner, 29 December 2026: "yes, download it and run the test"; "if it passes, test it on a brand new kit"; "correlate shirt number with player characteristics ... also
need to correlate the players position on the pitch and where they have moved to"; "keep going and build the winner into video lab".

## What it does

When the worker has nothing else to do, and the MacBook has the number model:

1. **Finds the kit.** The passes the app saved say whose a player is; the middle colour of each side's players is its kit. Two kits too alike are left alone.
2. **Reads a few shirts slowly.** Up to 16 pictures of each player in that kit go to Qwen3.5-4B on the MacBook, about a second each. It never goes online.
3. **Decides who is who from three things together**: the numbers read, how the player looks, and where he is and can have got to (one label carries on as one
   player, nobody is in two places or outruns 7.5 m/s, who is lost comes back near). A last answer, "none of these", keeps strangers without a name.
4. **Teaches the small reader** with those names (spec 1880's round and exam). The last part of the match never teaches: it is the exam for that kit.
5. **A kit of ours nobody had taught it** may be read once the version in use has at least 100 right on that exam and at most 5 wrong in 100. The match is then
   put down to have its players built again, by itself. Before this such a match had no numbers until somebody read shirts by eye.

The other side's kit is learnt once for every published match, so the reader meets many kits. Opponents still get no numbers in the app.
The number model only teaches. It never numbers a match, so an analysis does not need it and is no slower.

## Where it is

| Part | Place |
|---|---|
| The number model, run in its own environment | worker `number_model.py`; MacBook `~/Football-Video-Node/number-model/` (`requirements.txt` pinned, weights by sha256) |
| Who is who | worker `kit_names.py` |
| Finding the kit, pictures, what teaches | worker `kit_lessons.py` |
| What is due | worker `kit_loop.py`, asked by `reader_loop.py` |
| Kept in | `<runtime>/shirt-reader/kits/<record>-<side>/` (pictures of children: never in git) |
| Page | Training tab, unchanged: "Taking examples from ...: the other side's kit" |

## Measured

All by eye, on kits the reader had never met: Leamington (blue, yellow numbers) and Easington (red, white numbers).

**One picture at a time** the model is wrong about once in five. **By player, number only:** 59 of 64 names right on the first 150 people (92%, the bar was 95): it
failed. Four of the five were a back half turned away read as 1 or 11.

**With all three things**, on 83 readable people never used to set anything, scored once, the rule frozen before:

| | Right | Wrong | Not named |
|---|---|---|---|
| Number only | 54 | 0 | 29 |
| Number, looks, movement | 75 | 1 | 7 |
| The same with the app's own reader instead of the model | 61 | 5 | 17 |
| Looks and movement, that person's own readings hidden | 63 | 4 | 16 |

32 more had no number I could read; 10 of them got a name nobody can check. A player's usual place in the team made no difference and is not used.

**The finished code from scratch** on four parts of the Leamington match, against 124 people read by eye: 87 right, 3 wrong (each had the right number and a second one),
32 not named; 6 more had no number I could read and got one. Some of these people had been used while the rule was made, so the sealed test above is the fair figure.

**The small reader after one round**, pictures it was never taught, right / wrong:

| Taught with | New kits (4,283) | Older kits (3,882) |
|---|---|---|
| Nothing (in use before) | 491 / 53 | 1,351 / 15 |
| Its own labels | 640 / 41 | 1,396 / 19 |
| The app's own reader, all three things | 811 / 39 | 1,407 / 22 |
| The model, number only | 863 / 25 | 1,386 / 25 |
| **The model, all three things** | **872 / 24** | 1,376 / 20 |
| Both readers together, all three | 857 / 31 | 1,403 / 21 |

- Told plainly: most of the gain is the model's; the looks and movement add 9 right and take 1 wrong off at this step, though they name many more people.
- **Older kits: not better, not worse.** It answers more readily. Made as cautious as before it has 1,340 right and 14 wrong. About 6 of its 20 wrong are pictures that
  plainly show what it said: the tracker had changed person. The exam was left as it is.
- The reader's rule adds up all unseen pictures, so a gain on new kits can carry a few more wrong on old ones. No single set may be clearly worse.

## The first live round (30 December 2026)

All seven other sides' kits learnt without a failure, 01:52. The round's version was refused: `worse-on-one`, 15 wrong on Studley part 3 where 13 were allowed.
Looked at blind: in two stretches there the tracker had changed person (24 pictures, a 6 and an 8 marked 7). Those answers are corrected in the live exam
(`by-eye/exam.npz.before-relabel` is the old one). Corrected, it still fails there by one. It also reads some 7s as 17.

Two fixes, each with its rule written down first and judged once by the unchanged `verdict` (`research/kitlabels-2040/round1/RULE.txt`):

| Unseen pictures | Right | Wrong | Verdict |
|---|---|---|---|
| In use | 4,794 | 241 | |
| The round's own version | 5,747 | 108 | refused: Studley part 3, 9 wrong, 8 allowed |
| Four runs averaged | 5,973 | 122 | refused: Studley film (a taught set), 6 wrong, 4 allowed |
| The same, 0.7 sure instead of 0.6 | 5,761 | 92 | refused: Studley film, 5 wrong, 4 allowed |

Single runs differ by luck: of four, one passed (5,690 and 96). It was not picked. The pictures it fails on are folded or half-turned shirts, where the answer is "cannot tell".
No more tries on this exam: they would find a lucky pass.

**The owner's decision, 30 December: use the averaged reader at 0.7** in spite of that one set. The very weights tried are in use (`taught-727582b99f54`, card `why: owner`).
- Every later round averages four teachings too, at 0.7. The rule that decides is unchanged, and compares with this reader now. A round takes about 41 minutes, was 10,
  and an analysis started meanwhile waits for it.
- By person, most readings deciding, on parts kept out: new kits 87 named right, 2 wrong (before 55 and 3); the Stratford match 158 of 184, as before. The kits' answers are
  the number model's own, not read by eye.
- Not measured: whole-match numbers with it. Published matches keep the numbers they have until their players are built again.
- Going back: `reader-use` with `taught-b059e1a0d775` (Training tab), or `active.json.before-average` and `in-use.json.before-average`.

## What it does not do

- Two kits closer than 15 in colour are not learnt. Keepers wear another shirt and are not read.
- Shirts above 25 have no answer in the small reader.
- Without the MacBook nothing is learnt. An analysis waits for one part at most.
