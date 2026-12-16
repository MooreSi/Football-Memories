# 1350: the club crest in the corner of reel footage

**Status:** Done (16 December 2026).
**Sensitive:** helper encode path. No Hudl or Veo request added, no library file read or
changed beyond the reel being made (published with `publish_new`, as before).

Owner, 16 December 2026, after spec 1340 offered it: "Yes, add it" (a crest over the footage
itself, like a TV channel's logo).

## What changes

1. **Reel Studio: "Crest on the footage"** (`FootageCrest` in `ReelStudioPage.tsx`), on by
   default once the club is known, disabled with a Settings link when not. On Make, the page
   draws the crest on a transparent 512 px square (`crestBugImage`, `drawCrestBug` in
   `lib/reelCards.ts`: the same white disc as the title cards, initials when there is no crest)
   and uploads it as a PNG to `/reel/cards`. Its id goes as `bug_card` on the Hudl batch reel
   and the Veo reel action.
2. **Helper.** `CardStore` accepts PNG; `path()` serves videos only and `image()` PNGs only.
   `ReelSpec.bug_card` and `VeoAction.bug_card` (both optional, max 64). `assemble_reel(bug=)`
   overlays the crest on every clip part while normalising it (top right, height 12% of the
   frame, inset 4.5%, 90% opacity); cards and the stinger are left clean. With a transition the
   crest is already in the normalised parts, so it moves with the moment through the join.
   The crest file is discarded with the cards once the reel is made.
3. **Older helpers.** A helper from before 1350 refuses the PNG upload; the page then sends no
   `bug_card`, makes the reel, and says to update the desktop helper.

## Not done

- The library's own server-side reel renderer (`services/reels.py`, spec 080) is not used by
  Reel Studio and gets no crest.

## Tests

- `test_reel_crest_bug.py` (9, seen red): a real encode puts the crest's opaque part top right
  and its transparent part shows the footage, the cards stay clean; no crest leaves the footage
  untouched; the card store keeps PNGs and videos apart; the routes take `bug_card`; Hudl
  (joined and per-match) and Veo reels pass the crest to the join and remove it afterwards.
- `reelCards.test.ts`: `drawCrestBug` centres the crest, keeps its shape, fills no background,
  and draws initials without an image.
- `ReelCrest.test.tsx` (4 more): on by default and sent; unticked sends nothing; an old helper
  still gets the reel, without the crest, with the update note; disabled without a club.
