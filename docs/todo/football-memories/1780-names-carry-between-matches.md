# 1780: a name follows the player to the team's other matches

Owner, 27 December 2026: "Also carry over the names based on player identification for NL, Norton Lindsey, RCW, Racing Club Warwick
and any other Veo game for all users to avoid having to type them in again but also enable the user to correct a wrong name".

**Status:** Done, live 27 December 2026
**Sensitive:** yes. A child's name typed in one match now shows on the team's other matches, to everybody who can see those, by the
owner's request above. No login, credential, session, Hudl or Veo request, or footage is touched. Threat model updated (gateway).

## What identifies a player from match to match

Measured on the film (27 December, `research/carry-1780`, six of the seven matches; Easington's
  players were being worked out again):

- **The shirt number, within a team.** Across Racing Club Warwick's matches the numbers are the same few (4, 6, 7, 8, 11, 14, 15, 16), and
  close up each looked to be on the same child in every match compared. Norton Lindsey's are 4, 5, 6, 7, 9, 16, 17.
- **Not always.** Norton Lindsey's 6 against Birmingham and 6 against Studley are plainly two children. So a carried name can be wrong,
  is shown as carried, and has to be easy to put right.
- **Not the goalkeeper.** Norton Lindsey had two in one match; the app knows only "goalkeeper".
- **Not the app's own number** for a shirt it could not read: that belongs to one run of one match.
- Looks are learnt inside one match (its light, its kit) and cannot be compared between matches; no face recognition is wanted.

## What changes

**The gateway fills in a match's missing names** from the same team's other matches (same owner, same age group and season, never Hudl):
for each shirt nobody named here, the name typed for that shirt in the match nearest in date. A club in full and by its initials is
one club (NL = Norton Lindsey, RCW = Racing Club Warwick; any other club the same way). The names answer says which are carried and
from which match (its title only if the account can see that match). Nothing is copied: a name is kept where it was typed.

**Correcting.** A name typed over a carried one belongs to this match and wins here. Emptying a carried name's box takes it off this
match for good. After changing or emptying a name the page offers to do the same in the team's other matches where that shirt had the
old name (`was`), so a misspelling is put right once; a shirt that changed hands is changed only here, and matches nearer to this one
follow it.

**Both name panels** (Player Tags, Player Stats) say under a carried name where it came from. My Player's own numbers pick up carried
names, and say so on the match.

## What must NOT change

- Somebody who cannot see a match reads no names of it and writes none; no write without a full session and the page token.
- A name typed in a match always beats a carried one; a name taken away there does not come back by itself.
- Changing other matches touches only matches the account can see, of the same team, and only where the name was the old one.
- The older app versions some families run: they still get `names` and nothing they send means something new.

## Non-goals

- Matches the app has not analysed (no numbered players), showing analysed matches to more people (decision 043), other teams' players.
- Carrying between seasons or age groups: numbers are handed out again.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| gateway `test_carried_names.py` | a shirt's name shows in the team's other match, initials or full club name, and says where from | another team, season, age group, owner or a Hudl match gets nothing |
| same | nearest match in date wins; a typed name wins; a name taken away stays away | with the typed name gone from the source, nothing is carried |
| same | goalkeeper and app-only numbers are not carried | they still show in their own match |
| same | `was` changes the old name everywhere it was typed for that shirt | a different name on that shirt, and a match the account cannot see, stay as they were |
| app `matchPlayerNames.test.tsx` (added) | carried names show; a library's own name for a carried shirt is still offered | a typed name is not offered over |
| app `CarriedNames.test.tsx` | both panels say where a name came from, and offer the change in other matches after a correction | no offer when a first name is typed |

## Verification

Done 27 December 2026.

- Gateway 118c832: `test_carried_names.py` red first, then green. Eight guards taken out one at a time in a scratch copy (a match the
  account cannot see, a name taken off, shirts only, one child on two shirts, nearest date, one owner, hiding a title, the exact old
  name): each failed at least one test. Whole suite, ruff and mypy clean.
- App: 10 new tests red first (`CarriedNames.test.tsx`, two in `matchPlayerNames.test.tsx`, one in `NamedInMatches.test.tsx`).
  Full frontend suite 2783 of 2783, typecheck and build green. An earlier run in two halves at once overloaded the Mac (load 93) and
  failed 21 tests across the suite; run alone, all passed.
- `ReelCrest.test.tsx`, which failed in every full run on 27 December: two of its tests ended while their reel was still being made,
  so its requests landed in the next test. They now wait for it. Nothing they or the others assert was changed. Six at once, three
  times: 18 of 18; the old file the same way still failed 1 of 6.
- Looked at in the browser on Norton Lindsey v Studley, with the gateway's own names code over a throwaway copy of the records and
  made-up names given to the Birmingham match: carried names on shirts 4, 5 and 6 with the match they came from; one corrected here;
  one emptied and taken off there too; no sideways scroll at 375 px. The question first sat under the whole list, and was moved under its player.
- Live, read on the server: Racing Club Warwick's five matches are linked to each other and Norton Lindsey's two to each other. No
  real name had been typed yet, so none is carried.
- **Not checked:** signed in on the live site, a real name there, and Racing Club Warwick's matches in the browser (their files are on
  the archive share, which the stand-in could not read without a macOS prompt that was left for the owner).
- **Known limits:** a library's own copy of names (shown only when the gateway is unreachable, and used for suggestions) keeps the old
  spelling for the other matches. Names carry by shirt number only, so a player who changes number is named again.
