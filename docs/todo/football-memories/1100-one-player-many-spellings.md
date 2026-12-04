# Spec 1100: one player under several spellings is one player

Owner, 4 December 2026: the Player Lab player dropdown lists many players twice because coaches
misspell names in Hudl tags. Merge each into the spelling with the most moments/matches, merge the
stats with it, and use it across the app as one player without losing any numbers tagged under
another spelling. Also: My Player "Choose a tagged player" should list the merged names and only
players, nothing else.

## Rule (`frontend/src/lib/playerNames.ts`)

- Only codes `looksLikePlayer` accepts (two or three plain words, no football vocabulary).
- Same player when, word by word (split on spaces and hyphens, apostrophes dropped): the letters
  are the same ("Hart-Sample" / "Hart Sample"); or each word is within 1 edit (words of 4 letters or
  fewer) or 2 edits (longer), a swap of two neighbours counting as one; the first name may also be
  the start of the other (Ben / Benjamin) or a listed familiar form (Ollie / Oliver). At most 3
  edits in all.
- Never merged: two spellings tagged in the same match (two players), however close.
- Closest pairs join first. The name kept is the spelling in the most matches, then the most
  moments (owner said "moments/matches"; matches is the steadier sign of the usual spelling, and
  decides two real cases where the two disagree).

- First name alone (owner decision, 4 December 2026): a one-word code, maybe with a short
  bracket ("NAME", "NAME (T)"), joins the one merged player whose spellings have that first
  name. Left alone when two players share the first name, or when it is tagged in a match beside
  that player.

## Where it applies

- `displayLibrary` (every page's Hudl library) renames merged moments and keeps the tagged
  spelling as `moment.spelling`; it gives `codes.ts` the spellings, so `sameCode` / `codeKey` treat
  stored names (Player Lab notebook records, goal scorers and keepers, saved minutes, the chosen
  player) as the merged player. Nothing stored is rewritten.
- Player Lab (both layouts) and the My Player picker list players with `playerChoices`: one entry
  per player under the library's name. The picker no longer lists situation codes.
- Batch download asks the helper for each match's own spelling (`spelling ?? category`), since the
  helper matches the code as tagged.

## Measured on the admin library's 312 cached tag sets

30 players merged from 42 other spellings; no pair blocked by the same-match rule. Two first
names too different to merge were left apart (likely different children). Then 28 first-name-only
codes joined their player (70 spellings in all); two first names shared by several players stay
as tagged. Codes are read once each (the library has ~300,000 moments, ~400 codes):
`displayLibrary` went from 324 ms to 40 ms on the real library, below its cost before this spec.

## Tests

Seen red first: 7 rule tests (`playerNames.test.ts`, with two deliberate breaks of the code each
caught), `displayLibrary`, both Player Lab pages, the picker, batch download. The minutes test
needs the new `setCodeAliases`, so it cannot pass on the old code.
