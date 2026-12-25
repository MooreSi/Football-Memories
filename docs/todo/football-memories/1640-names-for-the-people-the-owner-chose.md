# 1640: the names you type, for the people you choose

Owner, 25 December 2026, asked whether Lambro should see the names typed in Player Stats (spec 1630): "Show him the names".

## What

- Names the owner types on a published match also show to Lambro, on every match shared with him, now and later.
- Nobody else: sharing a match does not share its names. A new person needs the owner's word first.
- Somebody who types a name of their own sees theirs instead of the owner's. It stays in their library and never reaches the owner.
- The Name players box says who else sees the names.

## How

- Gateway: `GET/PUT /_portal/api/analysed-matches/{id}/player-names`. Only the record's owner writes. Kept in
  `runtime/published/<id>/player_names.json`. Who may read is `runtime/player_name_viewers.json` (owner id to account ids), written by hand
  with `player_names.set_viewers`: no page or route changes it. Unsharing the match closes its names.
- App: `lib/matchPlayerNames.ts` saves in the owner's library first, then hands the whole set over. A hand-over that failed is made good the
  next time the match opens. An empty library never wipes the names; only a save does.
- The gateway goes live before the app: an old gateway answers 404 and names stay as they were.

## Undo

Take the account id out of `runtime/player_name_viewers.json`. It works at once.
