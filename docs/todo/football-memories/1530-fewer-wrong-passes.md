# 1530: fewer wrong passes

Owner, 24 December 2026: "do 2 and 3, ignore 1, remove it" (2 is better passes and entries, 3 is spec 1540, 1 was
vertical export and music for reels: declined, do not propose it again).

## Finding

All film judgements here are the assistant's, from pictures. No independent list of passes exists.
Development film (Easington, Cropredy, Leamington, 60 passes): about 38 of 50 that could be judged were right.
Entries: 24 of 26 right, so entries are left alone.

## Rule (`analyticsTags.ts`, `notAPass`)

1. **Same player, broken track** (`same_player_ms: 7`): the receiver was not tracked when the ball left, he would be
   under 7 m/s from the passer, and the passer is not seen 5 m or more away on arrival. It is one player on the ball.
2. **Tackle** (`tackle_m: 2`): passer and receiver are under 2 m apart on arrival.

## Checked blind on Birmingham, Wolverhampton and Stratford

| Reason a pass was dropped | Wrong pass | Right pass | Can't tell |
|---|---|---|---|
| Same player | 10 | 2 | 1 |
| Tackle | 3 | 0 | 1 |
| Ball marker jumps (not kept) | 8 | 8 | 20 |

The third part was taken out after seeing these results, so the kept parts are not scored on wholly fresh film.
Passes the rule kept: 18 right, 3 wrong, 3 can't tell.

## Effect

Saved library versions of the 36 published parts: 65 passes and crosses fewer of 1,762, no tag added, every other tag
unchanged. A small gain; most remaining mistakes are the ball path's (boots, spare balls that get moved).

## Live and undo

Live 24 December 2026: app e774a5c on the admin library, families take it in their own round. All 36 parts refreshed.
Not looked at signed in on the live site.

Each part keeps `library_analytics.before-1530.json` beside it; copy it back over `library_analytics.json` to undo, and
set both parameters to 0. Tools and pictures: `~/Football-Memories-Workspace/research/passes-1530` (pictures of
children, never commit).
