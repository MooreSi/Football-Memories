# 029: May the helper read Veo's signed match stills for posters?

**Status:** answered 2026-12-06
**Raised by:** owner report 2026-12-06 (the 30 Nov Veo match had no poster)

## The question
Veo now lists each recording's thumbnail as a signed address on its video host
(c.veocdn.com, with a signature in the query). The helper reads only unsigned stills, so
new Veo matches (29 Nov, 30 Nov and one newer) get no poster, and every later match will be
the same. May the helper read signed stills, under the same rules it already uses for signed
match videos (your request of 26 November)?

## Why it matters
- Without it, Library cards and the hero show a blank tile for every new Veo match.
- What it would read, read only, nothing on Veo changed: one image (at most 2 MB) per match
  that has no poster yet, 1 s apart, during Refresh or when a match is watched. Only from
  c.veocdn.com over https, no redirects followed. The signed address is held in memory for
  that one request and never written to a file, log or the library.
- No extra requests to Veo's API: the address comes from the match list Refresh already reads.

## Provisional default in use
Signed stills are refused before any request. The status says so (`poster_problem`), and an
unusable still skips that match only.

## What changes if the answer differs
Yes: `image_problem`/`media_image` accept a signed address on c.veocdn.com only (as
`media_range` does), and the next Refresh saves the missing posters.

ANSWER (owner, 2026-12-06): "Yes, allow signed". Built the same day: `image_problem` and
`media_image` read signed stills on c.veocdn.com only. The first Refresh (missing only) saved
245 stills, older expired matches included; 291 of 292 Veo matches have a poster. The one left
lists its still on app.veo.co, which stays refused.
