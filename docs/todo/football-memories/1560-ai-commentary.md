# 1560: AI Commentary on every match, and tab names

Owner, 24 December 2026: "change Player stats to Player Stats and Match stats to Match Stats for both veo and hudl, also add
in a new tab called AI Commentary ... a match commentary of the match highlights of what happened using both match stats
and also player stats where available, this should work for hudl, veo and veo app analytics". Asked the same day: use the
official `anthropic` package with the owner's key from a secrets file; every family may use it, 30 a day in all.
Decision [038](../../owner-decisions/038-claude-commentary.md).

## What it does

- The match tabs read Match Stats and Player Stats (panel titles too).
- A last tab, **AI Commentary**, on Hudl matches, Veo matches, Veo matches with app analytics and the analysed match page.
  "Write commentary" makes one; it is saved with the library (so it is in backups) and opens at once next time.
- It has a headline, a summary, a passage for each highlight (click to watch it), the match in numbers, and a line on
  players where the match names them. "Write again" replaces it, and a failed rewrite leaves the old one.

## How

1. The page builds the facts from the same functions as the other tabs (`lib/commentaryFacts.ts`): goals with the owner's
   scorers, attempts, penalties, corners, saves, team rows, each period, player counts, keepers. Nothing before kick-off.
2. The library's backend swaps every player and team name for a code (`[P1]`, `[OURS]`, `[THEIRS]`) and starts the writing
   in the background, so closing the page loses nothing. The page asks for the state every few seconds.
3. Claude gets the coded facts. The request model only accepts codes and known labels, so a name cannot be sent by mistake.
4. The answer is checked: only known codes and moments; a goal the writer left out is added as a plain line. Names go back in
   on this computer.

Local app: the backend calls Claude with the key in `FM_ANTHROPIC_KEY_FILE`. Hosted libraries have no internet: they ask one
shared service (`python -m app.commentary_service`) which alone holds the key and can reach only `api.anthropic.com`.

## Limits

- It knows only what was tagged. It is told not to describe how a goal was scored, and says less when little was tagged.
- Veo names no players, so a Veo match has no player lines unless the owner saved scorers or keepers.
- App analytics are a model's suggestions, and the tab says so.
- 30 requests a day over all hosted libraries. The local app counts its own 30.

## Live checks (24 December 2026)

- Facts from all 243 tagged matches in the admin's cache pass the strict request model, with no player or team name left in them.
- `commentary-filter` opens api.anthropic.com and refuses www.hudl.com and example.com; the service has no other way out; a library's
  web container cannot reach the service; facts carrying a name are refused.
- A made-up key gives "Claude refused the API key" from 8765 and from the hosted service, is not logged and not counted.
- A key written into the file is seen within a few seconds, with no restart.
- **Not checked:** a real commentary, which needs the owner's key.
