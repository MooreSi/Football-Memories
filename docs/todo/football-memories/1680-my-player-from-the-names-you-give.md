# 1680: My Player picks up the player you name in an analysed match

Owner, 25 December 2026, asked whether to build the link from Player Stats names to My Player (left out of spec 1670): "Build it".

**Status:** Shipped
**Sensitive:** no. No login, session, Hudl or Veo request, or library file is touched. No backend change.

## What is missing today

A match the app analysed counts goals, shots, passes and more for each numbered player, and Player Stats lets you name them (spec 1630).
My Player knows none of it: on a library with only Veo it shows the team's numbers and nothing of the player's own.

## What changes

- **My Player hub**: a panel of the player's own numbers from every analysed match where a numbered player carries their name. Headline
  totals, then one row a match (minutes, goals, shots, on target, assists, chances made, passes, received, crosses, into the final third,
  ball won, saves) with a link to the match.
- A name matches whatever its letter case or spacing. Two numbers given the same name in one match (one boy the app followed as two) are
  added together.
- Names you typed and names the match's owner shows you (spec 1640) both count, as on the match page.
- With only Veo and analysed matches in the library but nobody named yet, the hub says how to do it.
- **Name the players** box: My Player's name is offered among the suggestions, and the box says naming somebody that puts their numbers on My Player.
- Matches are worked out one at a time; each takes a few seconds and is kept as the match page keeps it.
- Each match is a card of labelled numbers, not a table row: twelve columns do not fit a phone (found in the browser check).

## What must NOT change

- The counts are the match page's own (`matchPlayers`, `creditPlayers`): nothing is counted a second way.
- They stay "counted by the app, unconfirmed, lower than the true totals", and the panel says so. No ratings.
- A hub with no analysed match named asks for nothing more than the list of analysed matches and their names.
- A library that is not hosted has no analysed matches and shows nothing new.
- Nobody is named by the app; a name is only ever one somebody typed.

## Non-goals

- Putting these numbers on the player card or in the season story.
- Naming players from My Player itself.
- Hudl matches the app analysed (their players are not numbered).
- Opening the match straight on its Player Stats tab.

## Open questions (and the default in use)

- The panel shows on any hub, Hudl or Veo, once a name matches. The how-to hint shows only with Veo alone. Default: yes.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| `namedPlayer.test.ts` | name matching, one player's counts, two numbers added, totals | another name gives nothing; a name kept under an old numbering gives nobody |
| `NamedInMatches.test.tsx` | the panel shows the named player's counts from the match's own files, with a link | named somebody else: no panel, and the tracks are never asked for |
| same | with the hint asked for and nobody named, it says how | without the hint there is nothing |
| `NamePlayersMine.test.tsx` | My Player's name is among the suggestions and the box says what it does | with no My Player neither appears |
| `PlayerHubNamed.test.tsx` | the hub shows the panel above the team's matches, from a name the match's owner gave; the how-to with only Veo | a hub with Hudl and nobody named is as it was; all red with the panel unwired |

## Real-account check

None needed.

## Verification

- Tests first, all red before the code: 19 new tests in four files. Frontend 380 files, 2632 passed; typecheck and build clean.
- Browser, 25 December: hosted build as a library with only Veo, against a read-only stand-in for the gateway serving two real analysed
  matches (RCW v Stratford Town, Norton Lindsey v Studley) and a scratch backend. A made-up player, "Sam Example".
  - Before naming: the how-to, with links to both matches.
  - Naming box: offers "Sam Example" and says what naming does.
  - Number 2 named "sam  example" in Stratford: hub row 49 min, 1 goal, 1 shot, 1 on target, 15 passes, 12 received, 1 into the final
    third, the same as that number's Player Stats row.
  - Two numbers named in Studley (40 min 1 goal 2 shots 4 passes; 23 min 1 goal 1 shot 2 passes): hub row 63 min, 2 goals, 3 shots, 6
    passes. Totals 3 goals, 4 shots, 21 passes.
  - The two matches were worked out in turn, 7 s then 3 s; longest block of the page 223 ms.
  - 375, 1024 and 1440 px: no sideways scroll, no label cut.
- Not checked: signed in on a real hosted library; a match shared by its owner with names (covered by a test only).
