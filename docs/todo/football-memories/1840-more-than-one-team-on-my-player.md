# 1840: more than one team on My Player, and own numbers drawn like a match graphic

Owner, 27 December 2026, with a picture of the four team tiles (50 matches, 6-1-8, 42, 62): "on my player enable it so the user can add
more than one team under teams, it should also then add the crests to the players card. the attached image should be split between the teams
if there are more than one team and the boxes should remain consistently although you can resize them so they don't take up any more space.
under own numbers for each game make it more graphical like a professional football would do and easy to read, also split this out by team
and show the score against each team analysed by the app. anything else on here that would be useful, add this. why is redditch united
listed on the page as these are old matches?"

**Status:** Shipped
**Sensitive:** no. No login, session, Hudl or Veo request, or library file is touched. One additive database column.

## Why Redditch United was there

The player had no team saved. The hub then took the club filmed most often on the whole Veo account, over every season. That account films
many clubs, and Redditch United has 50 matches (2024/25 and 2025/26, 35 of them expired). The four numbers in the picture are Redditch's.

## What changes

- **Teams.** A player has up to four teams, in order. `players.more_clubs` holds the ones after "Plays for"; the API reads and takes `clubs`.
  Edit on My Player and the Add your player form have "Add another team".
- **Card.** Every team's crest, down the left of the photo. A team with no crest shows its initials when there is more than one.
- **Whose team, on a Veo hub:** the saved teams; else the teams of the analysed matches the player is named in (shown as found, with a
  button to keep them); else the Veo team; else the club filmed most **in the newest season**, and the page says it is a guess.
  A saved team that Veo has no match of shows none, never another club's.
- **Season.** The hub's team numbers are the newest season's, with the other seasons and All seasons one press away.
- **Tiles.** With more than one team each of the four boxes is divided between them, crest above number. The boxes keep their size.
- **Own numbers.** A block for each team; each match has the crests, the final score, won/drawn/lost, and the counts as bars grouped
  Attack, Passing, Defending. The score is the corrected one, else Veo's, else the app's count; where the app counted another it says so.
- **Also added:** averages a match and minutes in the headline; each team's form (last five), goals a game, clean sheets, biggest win.

## What must NOT change

- One team: the tiles and card look as they did. A hub with Hudl keeps its tiles (they count the player's own tags, not a team's).
- The counts are Player Stats' own. No ratings. A page sent before this change (`club_name` alone) keeps the other teams.

## Tests (written first, seen red)

`tests/api/test_player_clubs.py`, `lib/veoTeams.test.ts`, `lib/ownByTeam.test.ts`, `pages/PlayerHubTeams.test.tsx`,
`components/player/PlayerTeams.test.tsx`, `components/player/OwnNumbersByTeam.test.tsx`.

## Verification

27 December 2026. Backend suite green on SQLite and Postgres, ruff and mypy clean, alembic no drift. Frontend 2820 tests: one failed in the
full run (`LabelFramesPage`, a page this does not touch) and passed on its own, here and on the code before this change; typecheck and build clean.
Looked at in a browser on a read-only stand-in with the real Veo list and two real analysed matches (Studley, Stratford Town) and a made-up
player: teams found without being saved, two and four teams, the edit form, 1440, 1000 and 375 px. Live on the admin library the same day (2b257bf);
not looked at signed in on a hosted library.
