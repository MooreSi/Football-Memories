# 2310: a kit the shirt reader was taught is the same kit in another light

**Status:** Shipped, 30 December 2026 (worker 1b9b629)
**Sensitive:** no

## What is wrong or missing today
Owner, 30 December, with eight pictures of Norton Lindsey v Sutton United Tigers: shirt 5 drawn as 2, 9 as 6, 16 as 3, 6 as 7, "this carried on into the whole game".

No shirt was read in that match. `shirt_net.knows` lets the reader near a kit of ours only when its colour is within 10 of a colour it was taught, and our yellow there
measured 15 from the nearest (brighter and a little greener than at Birmingham and Studley). So the match was taken for a new kit, nobody had a shirt number, and the
page fell back to the app's own stand-in numbers from 2, which the owner read as wrong shirt numbers.

Asked all the same, the reader in use read the kit well: on 7,036 pictures of the first part, against the number model's naming of the players, 1,391 right and 21 wrong.

Spec 2290 (another session) added that one colour to the list and built the match again. This spec is about the next bright or dull day, which will be another colour again.

## What changes
Worker only.

1. **Same hue, another light.** Brighter light makes a strong colour stronger and lighter and leaves its hue. A kit whose colour is strong (40 or more from grey in Lab) is
   known when a taught kit, also strong, has its hue within 8 degrees. Pale and dark kits have no hue to go by (a white shirt in shade is bluish) and stay on the old
   reach of 10 alone.
2. **The reader in use sits the exam too.** When the worker has learnt a "new" kit of ours with the number model (spec 2040), the round's exam already marks the reader in
   use on that kit. If it passes as it is (100 right, at most 5% wrong, the rule a new reader has to meet) and no new reader wins, the kit is opened for the reader in use and
   the match's players are built again. Before, only a new reader that won the whole exam could open a kit, and the last rounds were all refused.
3. The code's own reader can be let near such a kit as well (`worker._shirt_reader` passed the opened kits only for a taught version).

## What must NOT change
- Every kit known today stays known; no finished match is read differently (their kits were all within reach already).
- A kit of another colour is still unknown until learnt: red, green, a colour between orange and yellow.
- A new reader that wins and cannot read the kit does not open it.
- A kit opened once does not have its match built again at every later round.

## Non-goals
- What the page draws when no shirt of a match has been read (the app's own numbers from 2): see Open questions.
- The app's rules for where on the film a number changes (specs 2250, 2110, 2120).

## Open questions (and the provisional default in use)
- Owner decision 045: with no shirt read in a match, the page shows the app's own numbers from 2 in the same badge as a shirt number. Default in use: unchanged.
- Another club's yellow kit with digits of another shape would now be read without having been taught. The reader in use has been taught 14 kits; how it does on one it has
  never met is measured for its predecessor only: of what it read, 52% to 92% right on the five kits it read a few hundred shirts of. Default: read it; the worker still learns the kit and the exam marks it.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| `test_a_taught_kit_in_brighter_light_is_the_same_kit` | a yellow 15 beyond Sutton United's is known | strong green, a colour between orange and yellow, vivid blue against white-in-shade, a dark kit: unknown |
| `test_a_kit_taught_by_the_app_is_known_in_another_light_too` | hue also works for kits the app taught | the same colour without that kit: unknown |
| `test_a_kit_the_reader_in_use_reads_already_is_opened_whoever_wins` | kit opened, match queued again, reader unchanged | the other match is not queued |
| `test_a_kit_the_reader_in_use_reads_badly_stays_shut` | 99 right, or 40 wrong of 540: stays shut | is the control for the one above |
| `test_a_kit_opened_once_does_not_have_its_match_built_at_every_round` | second round leaves the marker alone | |
| `test_a_new_reader_that_wins_but_cannot_read_the_kit_does_not_open_it` | the one going into use decides | |

One assertion of spec 2290's test was removed: it pinned "a yellow brighter than Sutton United's stays unknown", written as a guess (its author's word), and is the case this
spec exists to read.

## Real-account check
None needed.

## Measured
- The reader in use on Sutton United's first part, before any change, against the number model's naming: 1,391 right, 21 wrong (13 of the 21 a 17 or 16 read as 7 or 6).
- Self-agreement was tried as the test of whether a kit can be read and dropped: a reader 52% right on a kit it had never met agreed with itself 92% of the time.
- Players built again live (run `f92baab8`): six parts of six read, 8,671 shirts read on the match video, numbers 4, 5, 6, 7, 8, 9, 16 and 17 (an 11 and a 12 for about ten seconds each).
  The document equals the trial of spec 2290 on 334,064 of 334,095 looks; of that trial 83 of 84 players looked at on film had their number (the other session's check).
- On the trial document, as the page draws it: 91.2% of our outfield looks carry a number (87.6% carried a stand-in before), 97% in the first 30 seconds of the match, no number on two of
  ours at once, 55 changes of number on one tracker label within a second (158 with stand-ins). Film strips of all 55: most are the tracker's label going to another player, drawn rightly;
  wrong are one or two dashed looks where a label leaps to a seated substitute or an opponent, and one change put about two seconds early (part 5, 234 s).

## Verification
- [x] worker suite green on the MacBook, two full runs, five parts each all passed; ruff clean
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] real-account check: not needed
- [ ] the live page looked at signed in: not done (no sign-in from a session)
