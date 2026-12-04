# Spec 1050: download a match with its graphics burned in

Owner, 4 December 2026, on a Hudl match page under the player: "add the ability to download an
analysed match with all the graphics on top". In the same message: a consistent gap between the
video and its buttons, and the score bug said "US" where the home team is NL (Norton Lindsey).

## What it does

A **Download with graphics** button in the row under the match video (beside Match graphics).
It makes a new MP4 of the whole match with what the player draws over the video:

- the score bug, top right: crests, the score at that point, the clock;
- the strap low on the left for each tagged moment (Hudl codes or Veo events and highlights);
- saved drawings and notes, for the seconds the player shows them.

It needs the full match downloaded (the button says so when it is not); the stream is never
re-fetched for this. The new file goes in the download folder's `reels/` folder, named
`<fixture> - Match graphics - <date>.mp4`, and is listed on Downloaded like a reel. The
downloaded match itself is only read.

## How

- The browser draws the graphics (the same code as the screen and Screenshot) as PNG images
  over a 1920x1080 frame, cropped to three fixed boxes: the score bug without its clock, the
  clock, the strap; plus full-frame drawings. Each box is a layer: a run of `[from, to, image]`
  spans covering the match from 0 s. The clock changes every second, so it is its own small
  image (about 1 KB); the bug body and straps are a few dozen images.
- `POST /graphics/export` on the desktop helper (and the hosted capture service) takes the
  images and layers, checks them (PNG, same size in a layer, spans contiguous from 0, inside the
  frame), finds the downloaded full match for `match_id` in the download index, and starts one
  ffmpeg job: each layer is an ffconcat image list, scaled to the video's width and overlaid in
  order; video re-encoded H.264 (libx264 veryfast CRF 18, as the moment exports), audio copied.
  `GET /graphics/export` reports progress; `POST /graphics/export/cancel` stops it.
- Written to a private temp name, published with `publish_new` (never overwrites), then indexed.

Nothing here talks to Hudl or Veo.

## Home team on the graphics

`fixtureHome(title, club)`: the club setting when the title names it; otherwise the title's first
side when it is a club ("NL" resolves to Norton Lindsey through the existing alias); otherwise the
setting. Used for the score bug and the match sections' names on Hudl and Veo pages.

## Not done / limits

- Graphics positions assume the 16:9 frame the player shows; a non-16:9 file is scaled by width
  and height separately.
- Encoding a 60-minute 1080p match takes several minutes on the helper's Mac.
