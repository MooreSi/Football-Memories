# 1830: a carried name goes by what the player looks like, not only the shirt

Owner, 27 December 2026: "you mentioned what identifies a player - shirt number. It should be their shirt number, boots, skin colour,
hair style/colour, physical attributes as each player will look unique to correlating as many items as possible will improve accuracy/
ensure this is implemented as it will track and identify players more accurately".

**Status:** Done (27 December 2026)
**Sensitive:** yes. It keeps a description of what children look like between matches (D-066), which specs 1490 and 1500 had ruled out.
Never a face, never a picture, never sent to a browser.

## What was missing

- Inside a match, players are already told apart by their whole appearance (specs 1490, 1500, 1710): the player-matching network
  sees hair, skin, sleeves, leggings, boots and build together. Adding the same things measured one by one changed nothing in any of the
  seven matches (right on 72 to 99.6% of single close-ups, by match, either way), so nothing is added there.
- Between matches (spec 1780) only the shirt number was used.

## Measured before building (`~/Football-Memories-Workspace/research/carry-1780`, pictures of children, never commit)

About 1,500 close-ups of surely read shirts from all seven matches. Every figure is for a pair of matches the rule was not taught on.

| Cue, against the team's own average that day | Tells the same child from a team-mate (0.5 = a coin, 1 = always) |
|---|---|
| hair colour | 0.87 |
| whole appearance (network) | 0.86 |
| how much hair | 0.66 |
| leggings and socks | 0.66 |
| skin | 0.60 |
| sleeves | 0.58 |
| boots | 0.57 |
| width | 0.48 |

- Hair colour, haircut and whole appearance together: right team-mate 95 times in 112 by looks alone. All eight cues together: 90.
  Boots change with the ground, sleeves and leggings with the weather, and skin with the light, so they are left to the network, which
  sees them all. Height was not measured.
- 95 in 112 is not enough to name somebody by looks alone, so looks never move a name to another shirt. They are a check on the shirt.
- The lowest pair thought to be one child scored -2.1. Norton Lindsey's 6, known by eye to be two children, scored -4.7.
- Racing Club Warwick's 14 has fuller hair in October and November and a crop in December (Easington, Stratford). It may be a haircut or another child; the film does
  not settle it. This corrects spec 1780, which said Racing Club Warwick's numbers looked to be on the same child each time.

## What changes

1. **Worker, `player_cards.py`:** each match players run also writes a card for each surely read shirt (hair colour, haircut, 32
   numbers of whole appearance) to `<runtime>/player-cards/<run>.json`. `player-cards` does it for finished runs.
2. **Gateway, `looks.py`:** compares two matches' cards, each against its own team, so light and kit go out. Below -2.5 the name is held
   back; from 1.0 it is said to look the same. Of two names for a shirt, the one whose player looks most alike is taken before the
   nearest date. No card, too few shirts in common or another rule: the shirt alone decides, as before.
3. **App:** a carried name says "Same shirt, and looks the same" when it does. A name held back is asked about, "It is ..." or
   "Somebody else", in Player Tags and Player Stats. "Somebody else" is remembered.

## What must NOT change

- A typed name always wins, whatever anybody looks like. Nothing is renamed or moved by looks.
- No face, voice or gait is measured. No picture is kept. A card is never served, logged or put in a record; it goes with its run.
- Goalkeepers and unread shirts still do not carry.

## Non-goals

Naming somebody by looks alone; following a child who changes shirt; Hudl matches.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| worker `test_player_cards.py` | dark and blond hair told apart; kept beside the run | badly read, keeper, crowded, two pictures or no film: no card |
| gateway `test_looks.py` | another light still carries; another child does not; the most alike of two names | seven kinds of missing or broken card: the shirt decides |
| gateway delete test (added) | a deleted run's card goes, another's stays | |
| app `DoubtedNames.test.tsx` | says how it was matched; asks, takes, turns down | nothing is filled in; a broken answer is passed over |

## Verification

- Gateway: 9 test cases red with the comparison and the deletion switched off, green with them; whole suite, ruff and mypy clean.
- App: 8 of 9 new cases red first; 2793 of 2793, typecheck and build clean.
- Worker: the tests were written after the module, so six guards were taken out one at a time instead, each seen to fail. The whole suite
  was run on the MacBook: a first run failed 19 files there because `ffmpeg` was not on the path; all 19 passed with it.
- Real matches, all seven, through the live rule: every shirt in common compared across the team's pairs. Held back: Norton Lindsey's 6,
  and Racing Club Warwick's 14 between Stratford (19 December) and both Wolverhampton (24 October) and Cropredy (30 November). Nothing else.
- Looked at on Norton Lindsey v Studley with made-up names, at desktop and 375 px, over the gateway's own code: 4, 5 and 16 carried, 6
  asked about, "Somebody else" remembered.
- Live on both Macs with worker cacf060. Studley's re-run (c2af2bb3, by then with the spec 1810 shirt reader) wrote its own card file: shirts
  4, 5, 6, 7, 16 and 17. Its 9 had only four looks in the hand-made file and is not in this one. Norton Lindsey's 6 is still the only one
  held back between their two matches (-3.5, from -4.3); 4, 16 and 17 now count as alike.
- All seven matches re-run by 00:05 on 28 December with the spec 1810 reader; each wrote its own card file. Compared again: Norton
  Lindsey's 6 is the only shirt held back (-3.1). Racing Club Warwick's 14 is no longer held against Stratford, but not because it now
  looks right: Stratford's new file has too few clear pictures of 14 (six before), so there the shirt number alone would carry a name.
  The same goes for Norton Lindsey's 9 against Studley. Neither shirt has a name saved in any match, so nothing is wrong on screen today.
- Two shirts have real names saved, through the live rule on the real files: Racing Club Warwick's 4 carries to their other four matches
  (-0.8 to 1.5) and Norton Lindsey's 5 to the Birmingham match (-0.1). Whether those are the right children was not checked.
- Not checked: signed in on the live site.
