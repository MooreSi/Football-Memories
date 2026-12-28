# 1910: the Library's player card counts the matches the app analysed

Owner, 28 December 2026, with a picture of the card reading "0 moments in 0 matches": "this needs to update based on the app analytics and
update when either new matches are analysed or existing matches are reanalysed".

**Why it was 0:** the card added up imported matches and Hudl's tags only. A library with only Veo has neither.

## What it becomes

- **Matches:** the analysed matches where a numbered player carries the player's name (typed there or carried over), as on My Player.
- **Moments:** that player's goals, shots, assists, chances made, passes, crosses, final third entries, balls won and saves, each once
  (`momentsIn`). A pass received is the passer's moment and a shot on target is already a shot, as in the match page's list of players.
- **New:** moments added since My Player was last opened. Each match's count is compared with the one kept then, so a match analysed again
  adds only what it gained. Kept with the account (`preferences`, `analysed_seen:<player id>`, `/api/players/<id>/analysed-seen`): the
  hosted libraries share one browser address. Hudl's and imported moments keep their own rule (not watched).
- **Following:** a page left open looks every two minutes for new matches, new counts and new names. The counts are the server's
  (spec 1890), which counts a match again by itself when its files change. The matches' files are read again only when the list changed.
- "Counting moments…" stands in for a zero while the first numbers are on their way.

## Not done

- The card does not work a match out in the browser when the server has no numbers for it (My Player does): it would hold up the Library.
- The same game analysed from Veo and tagged in Hudl counts as two matches. Nothing says today that two such records are one game.

## State

Live on the admin library 28 December 2026 (aa885ffa); families update themselves. Seen on a read-only copy of one library's data: 246 moments in 7 matches, a match gone and back within two minutes each, new to 0 once My Player was opened. Not looked at signed in.
