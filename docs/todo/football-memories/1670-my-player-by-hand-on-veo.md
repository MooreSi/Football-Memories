# 1670: My Player by hand, for a library with only Veo

Owner, 25 December 2026: "on an account with just a veo login under My Player allow the user to enter the details manually, the player
tagging for veo is under developing, so need the ability to add my player details including picture etc. like hudl, do what you can with
the data available".

**Status:** Shipped
**Sensitive:** no. No login, session, Hudl request or library file is touched.

## What is wrong today

A player only exists once a Hudl tag or an imported tags file names them. A library with only Veo has neither, so My Player says
"No players yet" and offers a Hudl tag picker that is always empty. Nobody there can have a player card.

## What changes

- **Add your player** on My Player when the library has no Hudl connection: name (needed), shirt number, position, plays for, card style and
  a photo (positioned and cropped as on the Hudl hub). Saving makes that player "my player" and opens their hub.
  "Plays for" offers the clubs the Veo library films and starts on the Veo team.
- New route `POST /api/players`: makes the player and makes them the primary one. The same name in any letter case is refused (409), as
  when renaming.
- **The hub with only Veo** (Hudl hidden or not allowed, Veo shown) fills in from the club's Veo matches, and says so:
  - the card counts the team's games and Veo moments, captioned "Team totals from Veo";
  - the four tiles are team matches, won-drawn-lost, goals for and goals against (Veo's score or the corrected one);
  - First game, Latest game, the opponent map and the per-match bars use the Veo matches and open the Veo match page;
  - a list of the team's matches on Veo, newest first, with score and poster;
  - a note that Veo does not say whose moment it is, so nothing is counted for the player alone.
- The club is the player's "Plays for" when the Veo library films it, else the Veo team, else the club filmed most.

## What must NOT change

- A library with Hudl shown: My Player, the picker and the hub read and look exactly as before. `PlayerPages.test.tsx` passes unmodified.
- Nothing is counted as the player's own on Veo: no invented goals, saves or ratings.
- No request to Veo or Hudl is added. The hub reads the Veo list the page already has.
- Photos keep the same route, size limit and stripping of location details.

## Non-goals

- Deciding which Veo moments are the player's (that is the tagging being developed).
- Picking up the names typed in an analysed match's Player Stats. A good next step; not here.
- Deleting a player.
- Offering the form where Hudl is connected: the tag picker stays the way in there.

## Open questions (and the default in use)

- A library with neither Hudl nor Veo also gets the form (it has no other way to make a player). Default: yes.
- Expired Veo matches count in the team's record, as on the Stats page. Default: yes.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| `test_player_create.py` | create returns the trimmed details, the player is primary, and is listed | a blank name is refused and nothing is made |
| same | the same name in another case is refused with 409 | a different name is accepted |
| `PlayerManual.test.tsx` | with Hudl hidden the form shows, posts the details then the photo, and opens the hub | with Hudl shown there is no form and the picker stays |
| same | a failed save shows the server's message and stays on the form | |
| `veoPlayer.test.ts` | club choice, record, goals and series from Veo matches | another club's matches are left out; a match with no score is played but not a result |
| `PlayerHubVeo.test.tsx` | with only Veo, tiles, card caption, match list and note come from the Veo matches | with Hudl shown none of them appear |

## Real-account check

None needed.

## Verification

- [x] suite green: backend 1242 passed (SQLite) and 1242 (Postgres), ruff and mypy clean, alembic no drift; frontend 2613 passed, typecheck
  and build clean
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] real-account check: not needed
- Looked at in a browser on the real Veo list (read from the helper's saved copy) with a made-up player in a scratch database: form, photo
  crop, save, hub, Change player, at desktop width and 375 px. Not looked at on a hosted library.
- Built as specified, plus two things found on the way: the form sits after the players already there, and the player's "Plays for"
  teaches the title reader the club, so "RJ vs Town" is Riverside Juniors' match with no Veo team saved.
