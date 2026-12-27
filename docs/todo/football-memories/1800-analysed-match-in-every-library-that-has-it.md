# 1800: an analysed match shows in every library that has the same Veo match

Owner, 27 December 2026, asked whether every library that has the same Veo match should see the analysed match automatically, without
sharing it with each account: "Yes" (decision 043).

**Status:** Done, live 27 December 2026 (gateway 73df9c7)
**Sensitive:** yes. It widens who sees analysed footage and children's names, on the owner's yes. No credential is read or moved and
nothing is asked of Veo or Hudl. Threat model updated (gateway).

## How the gateway knows

Every five minutes the gateway asks each approved account's own library, over the private network it already uses, for the Veo list it
has saved (`/helper/veo/library`), and keeps which published matches are in it (`<runtime>/same-veo.json`: account ids and match ids,
nothing else of the list). The browser is never asked, so nobody can claim a match. Only accounts with the Veo permission are read.

- A match that leaves a library's Veo list, an account that is no longer approved, or a Veo permission taken away closes it again at
  the next round. A library that cannot be reached keeps what it had.
- An account the owner shared a match with by hand keeps it whether or not its Veo list has it.
- A match added to a library by a Veo link counts: the library has it.

Measured on 27 December: of ten accounts, the admin and Lambro have all seven matches; one more, a Racing Club Warwick family, has one
(24 October v Wolverhampton). The other seven have none.

## What such a library gets

What a match shared by hand gives: the analysed match page, numbered players, Player Stats, app analytics and the match's names, which
it can add to and correct (decision 041). Correcting numbers still needs the Player Tags switch.

## What must NOT change

- An account with neither the match in its Veo list nor a share finds nothing (404), whatever its browser sends.
- Nobody but the owner is told who else has the match. No name, title or account is logged.
- Hudl matches are never opened this way.

## Non-goals

- Matches the app has not analysed; Video Lab or Player Lab access; a page to see or change who has what.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| gateway `test_same_match.py` | a library with the match sees it, its players and names, and can name a player | one without it gets 404 on every one |
| same | gone from the list, not approved or no Veo permission: closed at the next round | an unreachable library keeps it; a hand share keeps it |
| same | the owner is told everybody who sees the names; the match page is told nothing new | a non-owner is not told |
| same | a Hudl match and a damaged file open nothing | |
| app `matchPlayerNames.test.tsx` (added) | the owner's wording covers libraries that have the match | |

## Verification

- Gateway: 14 of the new tests' cases red first; whole suite, ruff and mypy clean; seven guards taken out one at a time, each seen to fail.
- App: the wording test red first; 2784 of 2784, typecheck and build clean. A first full run failed two unrelated tests
  (`LabPermissions`, `PitchLinesEditorWorkspace`) with the Mac at load 58; both passed three times alone and in the second full run.
- Live, read from the gateway itself after its first round: the admin and Lambro see all seven matches as before, one Racing Club
  Warwick family now sees 24 October v Wolverhampton, the other seven accounts see none.
- Not checked: the page signed in as that family.
