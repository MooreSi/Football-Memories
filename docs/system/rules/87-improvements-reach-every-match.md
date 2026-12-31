# An improvement reaches every match, not only new ones

Owner, 31 December 2026: "when you update the analysis to improve player identification and other
metrics through improvements do you also update the game stats, match profile etc.? if not you
should do and build this into the rules".

Until now it was done sometimes (specs 1420, 1520, 1530/1540, 1860, and 1300 only when the owner
said "Refresh them") and left out other times. From now on it is part of going live.

## The rule

1. **A change that alters what a published match shows is not live until every published match
   has it.** Score, goals and scorers, shots, assists, passes, possession, crosses, balls won,
   player numbers and names, rings, Player Stats, My Player counts, the match profile and
   highlights. Refresh them in the same piece of work; do not ask first (owner's standing
   instruction, see "Long tasks: no questions").
2. **Know which layer the change lives in, and refresh that layer** (table below). A change in one
   layer often has to be carried through the ones after it.
3. **Keep the before.** Each saved file that is replaced gets a copy beside it
   (`library_analytics.before-<spec>.json` and the like), so one match can be put back.
4. **Measure as it goes live.** The spec gets a before/after table per match for what changed
   (e.g. spec 1860's), and the totals that must not move (goals, score) are checked to be the same
   unless the change was meant to move them.
5. **Better overall is not better everywhere.** Where the refresh makes one item wrong that was
   right (read on film, not counted), keep that item as it was, say so in the spec with its id and
   time, and leave an open line for the fix (spec 1300 kept two Studley shot credits this way).
   Never hand-edit a record to make it look right (score and goals come from the analysis only).
6. **Not refreshing is allowed only with evidence.** If the new code measured no better on finished
   matches (spec 2200's shirt reader: 7 better, 8 worse at Stratford), do not rebuild them, and
   write why in the spec. "Takes a while" is not a reason.
7. **Done means written down.** The spec and HANDOFF say "Refreshed: N of N published matches"
   (Veo and Hudl, admin and every family library that has the match), or which were not and why.

## Where each thing lives and how it is refreshed

| Layer | What reads it | Refresh |
|---|---|---|
| Worker run files (`identities.json`, `match_moments.json`, players run outputs) | everything below | naming-only changes: `cli film-people` on each finished run (under a minute a match); a match moments change: spot each part again with the live worker and take only what the change moves (`research/refresh-2440` `spot.py`, `mwrite.py`; spec 2450); other analysis changes: rebuild the run. Check the whole-match queue first (`runtime/whole-match/*.json` phase `done`) |
| Saved library versions (`jobs/<id>/library_analytics.json`, one per part) | library match page, score, match profile, highlights, shared libraries | made only by the page's code: `~/Football-Memories-Workspace/research/refresh-2440` (`go.sh`, `diff.py`, `write.py`; spec 2450) for every published part at once, `Workspace background` in the owner's Lab, or the scripts in `~/Football-Memories-Workspace/research/publish-sutton` and `research/fm-eval/t1300/gaps-stats/refresh.py` there when the Lab is not signed in as the owner. Keep a control part (see "Publish without a sign-in") |
| Gateway counts (`player-numbers` container) | My Player | `npm run build:numbers` and commit `numbers.mjs` after changing anything `matchPlayers` uses; the gateway recounts after `film-people` by itself. Check one family page against the saved figures |
| Counted in the browser on open (Reel Studio, Player Stats, sidebar, `ballWhole.ts`) | those pages | deploy is enough; open one real match and check |
| AI Commentary | Commentary tab | keyed by score and highlights (`commentary_share.key_of`): when a refresh changes those a new one is written by itself within the 30-a-day cap. Never exceed the cap to catch up |

Parity (rule 80): a Hudl match is refreshed the same as a Veo one, or the spec says why it cannot be.
