# 1340: Christmas reel themes and the club crest on title cards

**Status:** Done (16 December 2026).
**Sensitive:** none. Browser-drawn title cards only. No Hudl or Veo request, no helper change,
no library file touched.

Owner, 16 December 2026: "in highlight reels add christmas themes, broadcast quality, also add
the option to add in the football crest".

## What changes

1. **A Christmas group in every theme picker** (Reel studio opening, match and closing styles;
   the reel builder's card editor), four themes drawn to the same standard as the broadcast set
   (spec 190, 2026-11-26): animated background, the theme's own headline type and an overlay.
   All original artwork: no broadcaster, competition or brand marks.
   - **Christmas Night** (`snowfall`): night sky, falling snow in three depths, a swag of
     twinkling fairy lights, snow drifts, warm gold type with a glow.
   - **Festive Studio** (`festive`): a highlights-show package in red and gold: velvet
     background, a red slab headline tied with a gold ribbon, a "FESTIVE HIGHLIGHTS" bug with
     holly and a ticker.
   - **Winter Wonderland** (`frost`): icy blue, aurora ribbons, turning six-armed snowflakes and
     frosted silver type with a sparkle sweep.
   - **Boxing Day** (`boxingday`): gift wrap: green paper, ribbons that sweep in and cross, a
     bow that pops, gold type.
2. **The club crest on the opening and closing cards.** A "Show our crest" tick box on each,
   on by default when the reel's club is known. The crest (from `/api/team-logo`, so the canvas is
   never tainted; initials when there is none) sits above the title. With no club the box is
   off and disabled, with a link to Settings to set the home club. The match cards and the
   broadcast stinger already show crests.

## Not done here

- A crest bug over the footage itself. Every reel part is re-encoded by the helper, so an
  overlay is possible, but it changes the helper's request and encode path (and needs a helper
  release). Left as a follow-up if the owner wants it.

## Tests

- `reelCards.test.ts`: the Christmas group exists with four themes; every card kind draws on
  every theme through the whole animation (existing test, now covering the new themes); a card
  with `crest` draws the crest image; one without does not.
- `ReelStudioPage.test.tsx`: the crest box is on for opening and closing when a club is known,
  and the recorded opening card carries the club's crest; unticking sends none.
