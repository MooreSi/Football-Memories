# 1760: one set of player names a match, for everybody who can see it

Owner, 27 December 2026, asked whether a name Lambro types for a player in one of the owner's matches should also show for the owner
(decision 041): "Yes, and also anyone else who has the same Veo match. Same with others, any user who shares the same match should
share the same metadata to avoid duplication".

**Status:** Done, live 27 December 2026
**Sensitive:** yes. Children's names typed by one account are now shown to, and can be changed by, every account that can see the
analysed match. This replaces the rule of spec 1640 (only the people the owner chose saw them, only the owner wrote them) on the owner's
answer above. No login, credential, session, Hudl or Veo request, or library file is touched. Threat model updated (gateway).

## What is missing today

Numbers are one set a match (spec 1470, 1720). Names are not: each library keeps its own, the owner's go only to chosen people, and a
name somebody else types is seen by nobody else. The same player ends up named twice, or named in one library and a number in another.

## What changes

**The gateway keeps one set of names for an analysed match**, beside its record (where the owner's already are). Everybody who can see
the match reads it; any of them can add, change or take away a name. `PUT /_portal/api/analysed-matches/<match>/player-names` now adds
to the set instead of replacing it:

- `names`: names to set, over whatever is there.
- `remove`: numbers whose name is taken away.
- `offer: true`: the `names` are only added where the match has no name and none was taken away (see below).

A full session and the page token are needed, as before. Who set each name is kept beside it (an account id), so a wrong one can be
traced. Names are never logged. The owner is still told who else sees them: now everybody the match is shared with.
The list of chosen viewers (`player_name_viewers.json`) is no longer read; its code is removed.

**The app shows the match's set** wherever names show (Player Stats, the match video, Player Tags, My Player). A name saved is written
to this library first, then to the match. When the gateway cannot be reached the library's own copy shows, as today.

**Names typed before this** (in a library that is not the owner's, or a save that was never passed on) are offered to the match the
next time that library opens it: added where the match has no name for that number, never over somebody else's, and never bringing
back a name somebody took away (the gateway remembers which were taken away).

**Wording** under the name boxes: who else sees and can change the names, in place of "stay in your own library".

## What must NOT change

- Somebody who cannot see the match reads and writes nothing (404), and unsharing the match closes its names.
- No write without a full session and the page token.
- Bad names (control characters, over 60 characters, a key that is not a player) write nothing.
- The library's own name store and its routes; the names My Player and Player Stats were already showing the owner.
- Numbers (spec 1720) and everything else on the match.

## Non-goals

- Showing an analysed match to a library it has not been shared with because it has the same Veo match (decision 043). Names belong
  to a numbered player of an analysed match, so they reach whoever that match is shared with, now or later; a library that only has
  the Veo match has no numbered players to name.
- One set across two different analyses of the same Veo match. There is only one analysis a match today, and the gateway cannot check
  an account's claim to have a Veo match.
- A history screen. Who set each name is on the server.

## Open questions (and the default in use)

- Decision 043: should an analysed match show by itself for every library that has the same Veo match? Default: no, sharing stays the
  owner's step.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| gateway `test_player_names.py` (four tests rewritten for the new rule, said so in the commit) | everybody the match is shared with reads the names; any of them sets one; the owner is told who sees them | a stranger 404; no page token 403; unshared 404 |
| same (new) | a save adds to the set and keeps the others; `remove` takes one away; who set it is kept; at most 200 names | without the page token nothing is written |
| same (new) | an offer adds only where there is no name, and never brings back one taken away; saving it outright does | the same names without `offer` overwrite |
| `matchPlayerNames` through `LibraryPlayerStats.test.tsx` (one test rewritten, others added) | somebody the match is shared with sees the match's names and their save is passed on; only the changed name is sent; an emptied box is sent as a removal | with the gateway down the library's own names show and the save says it was not passed on |
| same | names only this library has are offered, marked as an offer | a library with none sends nothing |
| `PlayerTagsPage.test.tsx` (added) | a name typed in Player Tags by somebody who is not the owner goes to the match too | a box left as it was sends nothing |

## Real-account check

None against Hudl or Veo. After release, on the server: the names file of one match still holds the owner's names, and the route
answers Lambro's account with them.

## Verification

Done 27 December 2026.

- **Tests changed on the owner's answer, not to make code pass.** These held the older rule (names only for chosen people, only the
  owner writes, a non-owner's names stay put) and were rewritten for the new one: gateway `test_player_names.py`
  (`..._only_a_person_the_owner_chose_sees_the_names`, `..._the_owner_is_told_who_sees_them`, `..._unsharing_...`,
  `..._nobody_else_can_write_them...`); app `LibraryPlayerStats.test.tsx` ("shows somebody the owner's names, with their own instead
  ... and passes nothing on", and its stand-in now adds to the set as the gateway does); `PlayerTagsPage.test.tsx` (the line that said
  nothing of a non-owner's name goes to the gateway).
- Gateway 476ffa7: new tests red first, then 14 pass. Taken out and seen to fail: taken-away names forgotten (1 test), no limit (1),
  a save replacing the set (4). Whole suite 877 passed, 3 skipped; ruff and mypy clean.
- App: `lib/matchPlayerNames.test.tsx` (7; 5 red first, the other two are the "sends nothing" and "owner is told" controls).
  Taken out and seen to fail: own copy shown over the match's (4 tests), an offer sent as a plain save (2), only the owner passing
  names on (3). Typecheck and build green. The bodies the app sends were checked against the gateway's own model.
- **Full frontend suite: not clean.** Two runs: 2745 of 2748 and 2746 of 2748. The failures were `ReelCrest.test.tsx` (2 tests, both
  runs) and one `LiveAnalyticsPage.test.tsx` test (first run only). None touches names. `ReelCrest` run six at once on this tree failed
  in 4 of 6 runs, then in 0 of 6, and 0 of 6 on a clean copy of main, with the Mac at load 16 to 22 from other analysis jobs: its crest
  mock call races the batch post. Left as it is; both suites had passed in full twice earlier the same day (2718 tests).
- Looked at in the browser on Studley through the read-only stand-in, as somebody the match is shared with: a name the "owner" had set
  shows over this library's older copy; a name only this library had is offered and added; a new name, and emptying a box, reach the
  match; the wording says everybody who can see the match sees and can change them. Stratford Town could not be used: another
  session was working its players out again.
- Live: app 25da145 on the admin library, gateway `sharednames-476ffa7`. Read on the server: no match has any name yet (nothing to carry over); the route answers the
  admin and Lambro and is closed to the other 8 accounts.
- **Not checked:** signed in on the live site as either account, and a real name typed there.
