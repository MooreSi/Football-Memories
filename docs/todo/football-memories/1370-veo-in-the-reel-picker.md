# 1370: Veo matches in the Reel Studio's picker

**Status:** Shipped
**Sensitive:** no new kind of Veo request. A several-match Veo reel makes the same reads as
several one-match reels, one match after another, at the existing limit of three reads at once.

Owner request (17 December 2026): "add Veo matches to the reel studio picker".

## What is wrong or missing today

Spec 1360's picker lists only Hudl matches, and the helper makes a Veo reel from one match.

## What changes

- **Picker:** a Hudl | Veo switch (shown when both have matches; a library with only Veo opens
  on Veo). On Veo: the matches Veo still has (expired ones left out), kinds of moment (Veo's
  highlights and its team events, as on the match page), review and summary as for Hudl. No
  players step: Veo matches name no players. A reel is Hudl or Veo, not both.
- **Helper:** `/veo/action` takes `matches: [{match_id, moment_ids, match_card?, stats_card?}]`
  (at most 40). The reel is the opening card, then per match its card, highlights and stats
  card, then the closing card, with the chosen transition and crest. Every match is checked
  before any read; an error names the match.
- **Studio:** a Veo selection may hold several matches. One match sends the old one-match
  request (older helpers keep working); several send `matches`. Each match card names the
  club that match is for. "Change footage" works for Veo too.
- More than 150 highlights from one Veo match (the helper's per-match limit) holds back
  "Style the reel" with a message naming the match.

## What must NOT change

- The one-match Veo request and every existing Veo reel test; Hudl reels; read limits.

## Non-goals

- Hudl and Veo in one reel; one Veo reel per match ("Save as" stays Hudl only).

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| `test_veo_multi_match_reel.py` (5) | parts order per match, index lists both matches, cards removed, real encode length, route forwards `matches`, unavailable or uncached match saves nothing and is named | each seen red first |
| `ReelStudioVeoPicker.test.tsx` (6) | Veo tab lists live Veo matches only and no players; several matches send `matches`, oldest first, team events included; kinds narrow; one match sends the old request; over 150 held back; per-match club on cards | Hudl match absent from the Veo tab; no `/account/batch` call |

## Real-account check

Not done: a several-match Veo reel on the real account reads Veo's video for each match not
saved on this computer. The owner makes one when wanted (read-only).

## Verification
- [x] backend 1,188 on SQLite and on Postgres, ruff check, mypy; reel smoke in the hosted image
- [x] frontend 2,230, typecheck, build
- [x] no credential, cookie or token written anywhere; nothing on Veo or Hudl modified
- [x] browser check on 5173 against the live helper library (no reel made): 57 Veo matches,
  Last 5 + GOAL gave 31 moments in 5 matches; without GOAL the 150-per-match limit showed.
  The check found the first match's club on every card; fixed with a test.

## Follow-up: blank Veo list (owner report, 17 December 2026)

The owner saw the Veo match list empty on the admin library (17 matches counted, no rows).
Cause found: the list kept the scroll position of the long Hudl list when the footage
switched, so the short Veo list's rows were above the view (Chromium clamps; the owner's
browser showed blank). The list is now keyed by footage and filters, so it starts at the top.
Test: "starts the match list at the top when the footage changes" (red first, 4000 vs 0).
Checked in Chromium on 5173: Hudl scrolled to 16,553 px, switch to Veo gives scrollTop 0.
The blank paint itself was not reproduced in Chromium.
