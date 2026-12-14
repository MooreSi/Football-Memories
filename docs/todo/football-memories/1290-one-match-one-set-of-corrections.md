# Spec 1290: one match, one set of corrections

Owner, 14 December 2026: "the easington game, the team tags were round the wrong way, i've just
changed this on part 1 but it didn't carry over onto the other parts, tags, boundaries and other
items if they are changed on any part need to carry over to all parts and then update to the main
library without having to re-run the analysis". Then: "Yes, build it".

## What was wrong (real data, Easington Trial record 2f6e3c0b)

- A published whole match is six runs (parts), each with its own review, track ids and library
  version (`jobs/<id>/library_analytics.json`, spec 1280 revision 2).
- Which kit is ours in a part came from the record's `own_kit_index`, chosen per part from Veo's
  sides. For Easington it said red on all six parts.
- The owner labelled part 1 (15:54-15:56): our player in yellow `[201,129,191]`, theirs in red
  `[132,193,158]`. Part 1 changed over (our ball 248 s, theirs 119 s); part 2, re-saved at 15:57,
  stayed the wrong way round (90 s and 280 s), because a part's own seed kits (`windowKits`, from
  the record's side) beat kits taught elsewhere (`publishedSeed`).
- A part's library version is re-saved only while that part is open in the Lab, so even a right
  answer would not reach the library until each part was opened.

## What changes (done 14 Dec 2026, PROGRESS has the results)

1. **Sides follow your labels, anywhere in the match** (`components/analysed/matchSides.ts`).
   `taughtSide(kits_ab, taught)`: which of a part's two kits (the worker's `kits_ab`, chroma) is
   ours, from the team player kits you taught: our kit nearer one, their kit nearer the other,
   summed; too close to call gives no answer. `partSide` uses the part's own labels first, then
   the kits taught in the other parts (`matchKits`), then the record's `own_kit_index`. Used by:
   - the Lab's `Workspace` for a published part (its seed kits and the model moments' teams);
   - the library page's bare `Workspace` (same function, so the graphics agree);
   - `trialFrom` (Trial card score and the fallback for a part with no library version).
2. **Every part's library version is brought up to date from the Lab**, with nothing analysed
   again. While a part of a library match is open in the Lab:
   - `versionSide` reads which side a stored version used (its model moments' teams against the
     part's `match_moments.json`); a part whose stored side differs from `partSide` is stale;
   - when your labels in the open part change what it teaches, every other part is stale;
   - "Update every part" refreshes them all on request.
   Stale parts are refreshed one at a time by a hidden `Workspace` (`background`) that loads the
   part, works out its analytics exactly as the open Lab would, saves the version if it differs,
   and unmounts. A status line under the part switcher says what is happening.
3. **Match-wide settings carry to every part** (stage 2, below).

## Stage 2: settings that mean the same in every part

Copied into every other part's own review when changed in one part (the gateway's existing
`PUT /jobs/{id}/review`, read fresh, revisioned, one retry; nothing new on the server):
- pitch size (metres);
- squad names for our shirt numbers (`match_names`);
- the Veo whole-pitch outline (`pitch_panorama`), only into a part whose Veo whole-pitch view is
  the same picture (`veo_geometry.json` `view`), with that part's own panorama id.
Not carried, and why (to be shown in the Lab): track labels, shirt-number corrections, meeting
checks and group labels name a part's own tracks; boundaries and pitch marks are drawn on that
part's follow-cam frame at a moment (see "Not covered").

## What must NOT change

- A run that is not in a library match: the same views, kits and saves.
- Labels you make in a part still win in that part.
- Nothing is analysed again; no worker or gateway change.

## Tests

| Test | Asserts | Negative control |
|---|---|---|
| `components/analysed/matchSides.test.ts` | Easington's own kits: part 1's labels choose part 2's yellow; opponent-only teaching; too close or no team kits gives null; part labels beat other parts beat the record; `versionSide` from model moments; `staleParts` | side ignoring taught kits fails |
| `api/analysedMatches.test.ts` (`trialFrom`) | a part with no version takes the taught side for its moments; the record's side with nothing taught | seen red before the change |
| `components/analysed/PartsRefresh.test.tsx` | only the stale part is worked out, with the other parts' kits; "Update every part" does each in turn; a pitch size and outline changed in the open part are saved into the other parts (outline only where the view is the same), which are then refreshed | stale check off fails 2; carry off fails 1 |
| `components/analysed/matchSettings.test.ts` | what changed; carrying keeps a part's own labels; the outline takes the other part's id; not carried to a different view; a cleared outline carries | same-view check off fails |

## Not covered

- Boundaries and pitch marks: drawn on one part's follow-cam picture at one moment; moving them to
  another part needs that part's camera at a chosen moment. Left per part.
- The background refresh needs the Lab open (owner's sign-in); the library page itself stays
  read-only.
