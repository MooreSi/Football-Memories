# Connectors

`GET /api/connectors` reports real capabilities. `LocalImportConnector` imports
owner-obtained files; `HudlConnector` currently reports no capabilities. Follow
[the account safety rules](../../rules/20-account-and-library-safety.md) and
the repository's `/safe-change` procedure before enabling account access.

## Hudl login and data research (2026-11-09)

Use `https://www.hudl.com/login` to begin a fresh browser login. A transaction
URL at the identity provider, with its `state` parameter, must never become a
shared configuration. A browser login does not authenticate the app backend.

Owner attests permission for app automation and downloads; D-012 scopes the
desktop helper and supersedes the earlier blanket no-login assumption. Other
users need their own permission. The normal server still has no background
session; its capabilities remain false. Settings separately exposes the host
companion (`hudl_companion.py`, port 8766) and its actual capture progress.

All network/browser access is in `hudl_browser.py`; the parser/local assembler
is `hudl_capture.py`. Observe only match-served HLS and read-only tagging
responses, never copy cookies or guess match IDs. Auth stays in an incognito
context, not in disk storage. Serial transfers, 0.5s pause, no retries/redirects.
The companion restricts browser Origin/Host and startup output directory.

Observed tag contract: synced Sportscode session, moments with millisecond
start/end times and `HUDL_CODE` values. Code labels may be players or categories;
explicit player mappings are required. Do not infer attribution from overlap.
Playback prefetches can be cancelled; only successfully read manifests count.
Clip padding can extend beyond video boundaries; the source adapter clips it
to the playable interval before strict parsing. ffmpeg 8 checks both permitted
extensions and segment-type extension matches: local opaque asset filenames
need the local-only HLS options used by the assembler, with protocol `file` only.

Evidence, sources and missing account/export checks:
[HUDL_INTEGRATION.md](../../../../HUDL_INTEGRATION.md). Pending owner answers:
[002-hudl-access.md](../../../owner-decisions/002-hudl-access.md).

## Saved account helper (D-014, 2026-11-10)
Settings uses the host companion separately from server capability flags.
The Hudl card asks for the account in this one form only: a separate "Sign in on Hudl"
link above it was removed on 2026-12-23 because it connected nothing (owner request).
`hudl_account.py` sanitizes metadata; `hudl_keychain.py` compiles a small native
Security bridge with swiftc into the user's cache. JSON credentials go through
stdin, never argv; no third-party backend dependency or persistent cookies.
`BrowserConnection` serializes login/discovery/media on one Playwright worker.
Account and manual capture share a gate; disconnect before manual capture.
The chooser's cache is private mode 0600 and contains only IDs/titles/canonical
watch links, cleared on account replacement. Streams expose only registered
local nonce/asset paths; manifests contain no signed source URLs. Transfers use
the existing strict HLS parser/host checks and serial fetch policy.

A segment that Hudl answers with anything but 200 (other than 401/403/429, which
block the account worker) stops the job with "Hudl could not supply a video
segment (HTTP n)" and one warning line in `data/helper.log` carrying the status
only, never the signed address. Until 2026-12-07 the status was dropped, so an
owner report of this message could not be told apart: a 3xx means Hudl's CDN
redirected (refused by `max_redirects=0`), a 404/410 a stale or missing segment,
a 5xx a CDN fault. Whether any of those should be retried is the owner's call.

Safari and iOS play the stream natively (the app uses hls.js elsewhere) and fetch segments in
byte ranges, asking again when a reply ignores the range or is slow. Before 30 Nov 2026 the
helper answered each range with the whole segment and fetched it from Hudl anew every time: one
segment was asked for 46 times in a minute, each ask queued on the one Playwright worker, and
the match would not load remotely. The stream route now answers a single `bytes=` range with 206
(`Accept-Ranges: bytes`, 416 past the end), and the worker keeps the open stream's last
`SEGMENT_MEMORY` (12) segments in memory, so a repeat or a range costs no Hudl request (one
request per recent segment, never more; cleared with each new stream and on close).
The local segment addresses carry no extension and went out as `application/octet-stream`;
hls.js sniffs the bytes, Apple's players do not, and an iPhone fetched one fMP4 segment twice a
second without playing it. Segments now say what they are from their first bytes
(`segment_type`: MP4 boxes `video/mp4`, MPEG-TS sync bytes `video/mp2t`).
That label alone did not fix the iPhone: at 21:44 it still fetched the same 1.9 MB segment 44
times, in full, through the gateway (Caddy logged no aborts, and this Mac's upload measured
459 Mbit/s), and never asked for the next one. Offline, the same saved init and segments played
in AVFoundation on the Mac and buffered in a WebKit page with the app's `<video>` attributes and
the edge's security headers, so the bytes, the extension-less addresses and the headers are not
it. What the local stream lacked was Hudl's master playlist. The match was HEVC (`hvc1.1.6.L150`,
1080p, 6 Mbit/s, 28 three-minute parts each with its own `EXT-X-MAP` behind a discontinuity), served
as a bare media playlist, and Apple's players decide what they can decode from a master's
`CODECS`. The parser now keeps the chosen rendition's `CODECS` and `RESOLUTION` (plain values only),
and `playlist.m3u8` is a one-rendition master (`master_playlist`) in front of `media.m3u8`. With no
codecs named it is the media playlist as before. Confirmed on the owner's iPhone (iOS 18.7
Safari, remote, 1 December 2026 07:23): it read the master, then `media.m3u8`, then fetched
segments in order every two seconds, and its seeks loaded each part's own init segment and carried
on. So Apple's native player needs the master's `CODECS` for this HEVC stream; hls.js on iOS was
not needed.

The modern library renders cards from GraphQL VideoItem nodes, so DOM anchors
alone can miss matches. Observe successful normal UI responses and extract
`data.library.edges[].node` with `__typename == VideoItem`, `id`, `title`;
exclude deleted nodes/PlaylistItem and all playback credentials. The served
encoded VideoItem ID maps to the canonical watch URL. `app.hudl.com` DOM links
normalize to the same canonical www host. Discovery is bounded, so a very large
or differently structured library may need the owner to open it and Refresh.
Live saved-account verification completed 2026-11-10: owner Save/Test cached
100 accessible VideoItems; after helper restart it logged in via Keychain,
prepared a stream and played 720p in the app. Download reused the existing
capture with unchanged SHA-256 for both MP4 and tags. This proves the observed
catalogue, not exhaustive historical enumeration.

A successful 200 speculative manifest response can have an empty body. Ignore
non-EXTM3U bodies before they become playback evidence; otherwise master
selection fails before seeing the valid rendition. Regression test watched
red for this case, then green after the guard.

## Connected Library and highest quality (D-015)
`GET /library` on the companion joins strict served catalogue identities with
private detail/image cache. Legacy age labels derive from video titles; D-017 supersedes that for refreshed
catalogues with actual team-library memberships. Successful normal library
responses supply thumbnailUri values; fetch them serially with the ephemeral
browser, saving only image bytes under hashed filenames. Real run cached all
100 thumbnails, including 90 U10 videos. Never persist the thumbnail URL.

Opening a connected match reads its Sportscode payload and streams maximum
served resolution, breaking ties by bitrate. Archived capture filenames map
back to cached served IDs through their existing stable hash; opening that local
match uses the connected maximum-quality source when available. New captures
include selected height/bitrate in the name, leaving older capped copies intact.
`hudl_exports.py` copies local encoded streams to clips and publishes a ZIP
exclusively. Boundaries can include the previous keyframe. A full high-quality
source is captured before exporting ranges; this may take minutes. Scoped local
file links allow attachment downloads with no Origin header, while foreign
Origins or incorrect scopes remain blocked.

`/api/players/tagged-codes` exposes actual imported codes. Explicit owner choice
through `/api/players/from-tag` links only matching category events; overlapping
events remain unattributed. Remote code selection uses cached ranges and a
non-secret local preference; no roster is guessed. Currently only opened videos'
tag metadata is cached, not an automatic scan of every historical video.

## Refresh provenance (spec 130)
Refreshing while the helper remained on playback once replaced the 100-video
catalogue with the player's Tags navigation link. The saved U10 filter then
hid that unclassified entry. Keep previously served team-library URLs only in
ephemeral memory, return there on refresh, and accept DOM video links only while
actually on a verified library page. Fresh normal-library VideoItem responses
remain authoritative. If a redirect leaves only playback navigation, fail before
catalogue replacement and preserve the previous cache. Clear remembered URLs
with the browser context so they cannot leak across accounts.

`/library` derives season labels from valid YYMMDD title prefixes, with July as
the season boundary (matching Import). Invalid/undated titles are Unclassified.
Local metadata polling does not trigger Hudl discovery; external refresh remains
an explicit action with the existing serial scroll bounds and stop conditions.

## Team selector (spec 140, D-017)
The normal team dropdown serves `/ui/webnav/context/team/<id>` links, which
redirect to its accessible library. Read IDs from those links only. The selected
team link can append hash-only fragments; strip those to its served library
route. The image alt text adds Team Avatar to the accessible name, so use visible
numbered team text when locating the selector. Closed-menu context anchors can
already exist with empty text: their presence alone does not mean the menu was
read. Open it to read real team labels. Login can land at Home first; follow a
served Video library before opening the selector.

Discovery visits libraries serially within the unchanged 20-library/60-scroll
bounds and checks the actual resulting team ID before classifying videos. Cache
only validated `age_groups` alongside canonical video metadata; union shared
memberships. API and frontend filters prefer memberships over title ages. A U11
library can legitimately contain videos whose older titles say U10. Legacy
caches retain title fallback until refreshed. Live counts and checks are in
spec 140; no real team IDs or roster fixtures are committed.

## Optional unsynced tags for account video (spec 150)
`parse_moments` still rejects an unverified `isSyncedToVideo` flag, now via a
specific `UnsyncedTags` subclass of CaptureError. Account stream/download catches
only that condition through `optional_moments`, caches `tag_status=unsynced`
and zero ranges, and continues video work. GraphQL/access errors are not caught;
legacy URL capture remains strict. Cache accepts only the known tag-status enum,
never raw response/error bodies. The UI separates this warning from video status
and leaves moment/player export disabled. A full copy with no ranges has an
empty CSV header and still passes duration/checksum/exclusive publication gates.
Real reported U11 full capture completed at 1920×1080 HEVC/AAC, 6195.52s.
The app attachment downloaded with the same SHA-256 as the verified inbox source;
actual 1080p playback also verified. Empty tag CSV has zero rows; all eight prior
inbox files retain their SHA-256. The host helper is idle; playback paused.

## Native playback tags independent of download (spec 160, D-019)
The earlier false-sync interpretation was incomplete: modern Sportscode sessions
have presentationViews with id/attributes/subViews/title, and their native UI
uses startTimeMs/endTimeMs directly despite isSyncedToVideo=false. Verified a
native goal selection against its served start, then the same app seek at 1080p.
The account adapter opts into this observed native-view contract; strict legacy
parse_moments calls still reject false flags. No flag rewriting or guessed offset.
Validation and matching-video filtering remain shared with the strict parser.
Unsupported false-flag sessions retain the explicit unavailable warning.

Observation now waits for three seconds of tag-response quiet (90s bound),
instead of stopping at the first payload. No-tag streams wait ten seconds;
declared incomplete counts still fail rather than pretending a partial list is
complete. Only metadata for opened matches is collected; the library thumbnail
refresh does not scan every historical video's tags. Two opened U11 matches
cached 2,191/66 and 1,927/65 ranges/codes with no new MP4/CSV. Both caches survived
helper restart with no browser session active. All ten inbox files unchanged.
Native HLS preload=none needs load/play when the first user action is a tag seek;
never call load on an hls.js MediaSource, which would detach it.

## Tag index, moment exports and download folder (D-020)

- After Test/Refresh, `_queue_sync` records tag metadata for each match with no
  `tag_status` in its details cache, one page at a time (owner decision 003).
  `status.syncing` marks the sweep; `start()` lets exactly one user action
  pre-empt it (sets `_cancel_sync`). Playwright is single-threaded, so stream
  segment fetches queue behind the sweep: never resume a sweep under a stream.
- Matches whose page fails during a sweep are remembered in memory only and
  skipped until restart; two consecutive failures stop the sweep.
- `export_ranges(..., combined=)` re-encodes each range (libx264 CRF 18,
  yuv420p, AAC 48 kHz stereo) so every part shares one encoder configuration;
  combining then uses the concat demuxer with stream copy. Output keeps the
  source width/height and is verified as H.264 before exclusive publication.
- `DownloadFolder` persists the chosen folder beside the catalogue cache, not
  inside the chosen folder. The details/catalogue cache stays at the original
  `--output` parent. Import still reads only the configured inbox.
- Trash is `~/.Trash` via same-volume `os.rename`; a different volume fails
  safely with nothing removed.

## Hidden sign-in (D-021)

- macOS ignores negative `--window-position` (probe on 2026-11-10 put the
  window at 0,30). Minimizing through CDP keeps forms, clicks and
  `document.visibilityState == "visible"` working.
- Headless `channel="chrome"` reports `HeadlessChrome/<version>` in
  `navigator.userAgent`; headed Chrome reports `Chrome/<version>`.
- D-022 (owner choice): sign-in is headless. A hidden failure closes the
  browser and sets `_visible_next`; the next login is visible. A visible
  verification keeps the window open (`_visible_session`), and the next Test
  reuses it if the page is already on a signed-in Hudl route.
- Unverified: whether Hudl serves playback/tag responses normally to headless
  Chrome. A playback failure in `_observe` has no automatic visible fallback.

## Hosted sign-in says why it stopped (2026-12-12)

- A hosted user tried four times in seven minutes, re-saving the password between
  tries, and each time read "Hudl or Veo asked for a check": the hosted path showed that for
  ANY `authenticate` failure, wrong password included. Three of the four ended 48 s after
  Test: about 3 s to the password step, then `wait_for_url`'s 45 s timeout. That timing means
  the password was submitted and Hudl never opened the account (wrong password, or a check
  the page selectors do not know). The capture log keeps no browser errors, by design.
- `_capture.sign_in_stop(page)` now reads the stopped page before the browser closes (host,
  visible elements, visible text; never a value, never a click) and names it: `rejected`,
  `code`, `captcha`, `third_party` (Google/Apple/Microsoft host or only a "Continue with ..."
  button), else `unknown`. `browser_launch.HOSTED_STOPS` holds the message for each;
  `unknown` keeps `HOSTED_CHECK`. Hosted only; the owner's install still falls back to a
  visible window. Still one attempt and no retry.
- The text patterns are guesses at Hudl's wording, not recorded from Hudl: if Hudl's own
  error text differs, a wrong password still reads as the general check. Record the real
  wording here when a user reports it.
- To read a hosted user's helper state without a browser: `docker exec <fm-u-...-web> wget
  -qO- --header="Host: 127.0.0.1:8766" --header="Origin: http://127.0.0.1:8765"
  http://capture:8766/account` (the capture container itself answers 403 without those).
  Hide user and secret fields when printing it.

## Segment-only moment exports (D-023)

- `export_from_segments` takes the helper's local media playlist (asset-N.bin
  lines) and a fetch-by-index callback. It writes a mini playlist per moment
  (header tags, active EXT-X-MAP, covering segments) and encodes with
  `-ss (moment start - first segment start)`, placed after `-i` (output side).
- 27 November 2026 (owner: every highlight reel stopped with "MediaError in
  media.py:60"): an input-side `-ss` on a mini playlist that starts mid-match is
  read as an absolute time by ffmpeg 7.1.5 (the Debian capture image) but as
  relative by ffmpeg 8.0.1 (Homebrew on the Mac). On 7.1 with 6 s segments every
  clip had no frames; with 1 s segments clips came out short. The Mac suite can't
  show it: `test_the_cut_seeks_on_the_output_side_of_a_mini_playlist` pins the
  argument order. Test ffmpeg behaviour on the deployed image, not only the Mac.
- The fetch callback is `BrowserConnection.resource`, which queues on the
  single Playwright worker, so the encode runs on its own thread; the clips
  action decrements `_pending` from that thread (`handed_off`).

## Tag sweep resume (D-024)

- Details cache `tag_status` may be `unavailable` with `tag_error` (<=300
  chars, CaptureError text only) and `checked_at`; retried after 7 days.
- `_login` raises `HudlBlocked` (a CaptureError) so a sign-in failure is never
  recorded against a video. On 2026-11-10 failing examples were
  "Doku Combo 2", "260813 U10 v TA Elite New York", "260906 U10s v Coventry (H)"
  and "261108 U10s v Stoke City (H) - Pitch One"; cause unconfirmed.

## Selected-age index and readable downloads (spec 180, D-025)
Browser code is now the hudl_browser package: public facade, _capture transport /
legacy CLI, _account worker and _timing manifest duration. Public imports remain;
existing test mock targets were relocated only in the separate split checkpoint.

AccountAction.age_group scopes Test/Refresh/sync_tags metadata work. Omitted or
empty HTTP scope means no automatic account-wide tag sweep; app sends its saved
Library age. **Superseded 2026-11-20 (owner decision 012):** an empty scope now indexes
every match, with the same pacing and stop rules. Direct internal legacy calls retain their prior default. Match
membership lists take precedence over historical title age. Status exposes the
active scope. Switching scope cancels the old sweep at a page boundary without
raising request concurrency/rate or changing account stop conditions.

Most historical unavailable rows were premature video.duration reads (17 seen).
If the player is not ready, parse a complete observed media manifest, or follow
at most three served playlist levels using existing serial fetch policy. Fetch
only manifests, never video segments. Retry this specific old readiness error
within the selected age; leave other unavailable rows on weekly retry.

Downloads use pure sanitized hudl_names.download_name. Keep hashed source capture
identity for reuse and send a readable attachment name. Export ZIP/MP4 containers
and their MP4 members use actual title-derived date and player/type; unknown dates
and venue are explicit. Short random markers prevent export overwrites. Friendly
file downloads require current completed filename plus the existing local scope;
encode filename path components so # and spaces cannot corrupt attachment URLs.
Explicit download_kind keeps moment exports separate from full-match Import.
Live 26-second goal ZIP verified at 1080p H.264; downloaded attachment SHA-256
matched helper output. Prior archive files unchanged; no new full match capture.

## Spec 190 helper additions (2026-11-10)
- Hudl library thumbnails are 320x240 4:3 JPEGs. A full-resolution poster
  (`<details>/<key>.poster`) is grabbed from one stream segment about a fifth
  of the way in when a stream is prepared, or during the tag sweep; `/library`
  then serves it as both `poster_url` and `thumbnail_url`.
- Moment exports go to `<download folder>/moments/`, reels to `reels/`.
  `downloads-index.json` in the helper cache lists completed downloads; only
  files still in the folder are reported. Old `hudl-<key>-highest-*.mp4`
  captures are recognised by name. `/files/<scope>/moments|reels/<name>` only
  serves indexed (or just finished) files.
- Failed reels (owner report 2026-12-16, "i created a highlight reel but cant find it"):
  a combined reel failed at 06:58 when one part's ffmpeg wrote 0 bytes, then a release
  restarted the helper at 07:02 and the status went back to "idle"; nothing was logged.
  Now a batch/reel writes `.hudl-account/last-batch.json` (running, then error or removed
  on success); the next helper start shows it once as `state: error`, `failed_kind:
  reel|batch` (Reel Studio shows it). `hudl_batch._ffmpeg` logs the last 400 chars of a
  failing ffmpeg's stderr with any `scheme://...` replaced by `<address>`. The CaptureError
  message is logged too (our own text; unexpected errors still log only type and place).
- Hosted reel memory (owner report 2026-12-16, admin library): "A reel part could not be
  encoded" was the capture container's OOM killer (ffmpeg exit -9, cgroup `oom_kill 2`, cap
  2.5 GiB). One 1080p reel-part encode peaks near 570 MB (measured in the capture image,
  crf 10 intermediate), but the open Hudl browser session uses much of the cap, so sizing the
  pool from the cap minus 300 MB ran two. `encode_pool.memory_free()` (memory.max minus
  memory.current) now sizes every reel pool, and `hudl_batch._encode_all` retries a failed
  part once on its own (the partial file removed first: ffmpeg runs with `-n`).
- ffmpeg differs between the Mac and the hosted images (owner report 2026-12-16): the
  Mac has 9.1, the capture image Debian 7.1. 7.1 refuses an `xfade` input without a
  constant frame rate, and `settb=AVTB` leaves it unknown ("current rate of 1/0 is
  invalid"), so every reel transition failed on hosted libraries while the suite (Mac
  only; GitHub runs no tests) passed. Join inputs now end in `fps=<reel fps>`.
  `scripts/hosted/reel-smoke-in-image.sh` builds reels with every style, a stinger card
  and the crest inside the newest capture image with the checkout's code; it failed on
  6b14ce1's own code and passes with the fix.
- SMB share gotcha: a file deleted while another process holds it open (here the Docker
  VM, `com.apple.Virtualization.VirtualMachine`, which serves the share to the admin
  container) becomes `.smbdeleteXXXX` and its folder cannot be removed. The `.batch-` and
  `.reel-` scratch folders use `ignore_cleanup_errors=True` so that never replaces the
  job's own error, and the helper sweeps its own hidden scratch folders (prefixes in
  `hudl_browser/_scratch.py`, never `.part` files) older than 24 h at startup, in
  `<folder>`, `reels/` and `moments/` only.
- Spec 200: `reel.per_match` makes one reel per match instead of one for the batch:
  each is `[match card] + moments + [closing card]` (no opening card), assembled and
  verified right after that match is fetched, named `<reel> - <match title> (<hex>).mp4`
  and indexed as a `reel` with that match's id. Cards are reused across files and
  discarded once at the end; a later failure keeps the reels already saved.
- `/account/batch` runs inside the single account worker, so it fetches
  segments with `_resource` directly. Calling `resource()` from the worker
  would deadlock (it submits to the same one-thread executor and waits).
- Title cards are recorded in the browser (MediaRecorder WebM/MP4) because the
  Mac's ffmpeg has no text renderer; `assemble_reel` normalises every part to
  the largest clip's size, fps and AAC stereo, then joins with `-c copy`.
- Spec 1350: the corner crest is a browser-drawn PNG uploaded through the same
  `/reel/cards` store. `CardStore.path()` returns only videos and `CardStore.image()`
  only PNGs, so a crest can never be played as a card or a card laid as the crest.
  `assemble_reel(bug=)` overlays it (top right, 12% of the height, 4.5% inset, 90%
  opacity) on every part not in `cards`, so title cards and the stinger stay clean.
  A helper from before 1350 refuses the PNG; the reel page then makes the reel
  without it and asks for a helper update.
- Settings > Update uses `git fetch` on the owner's checkout: the GitHub repo
  is private, so the public API returns 404. Apply is `git pull --ff-only`,
  then `docker compose up -d --build`, then the helper re-execs itself.

## Windows helper (D-027, 2026-11-11)
- `secret_store()` picks the macOS Keychain or Windows Credential Manager; the
  helper reports `secret_store` and `platform` on `/account` so the UI names
  the right store, folder picker and Trash/Recycle Bin.
- Chrome's MediaRecorder WebM has no duration header, so `probe()` (which
  needs one) rejects it; reel cards are read with `_card_info` (streams only).
- Wikipedia crest files are often plain SVG names (`Liverpool_FC.svg`), so the
  old "crest/logo/badge" keyword filter missed them; `.svg` counts as a crest.

## Wikipedia crests and rate limits (2026-11-13)
- Wikipedia answers 429 with `Retry-After` (about 20s) after roughly ten quick
  anonymous requests. That used to be cached as "no crest" for 24 hours, so
  Chelsea and Manchester City showed initials. `team_logos` now spaces requests
  1s apart, pauses every lookup for Retry-After on 429/5xx/network errors (not a
  miss), and keeps only a real "not found" for a day.
- Names keep their capitals ("AFC Bournemouth"); title-casing gave "Afc
  Bournemouth", which is not a page. The last lookup, the name as written, may be
  a city or country, so its image must name a club (FC, crest, logo, badge):
  "Tokyo" as written is the city with a flag SVG.
- TheSportsDB (2026-11-15): `searchteams.php?t=` on the free key `123` returns
  `{"teams": null}` or teams with `strTeam`, `strTeamAlternate`, `strSport`
  ("Soccer"), `strBadge` (r2.thesportsdb.com PNG; `/small` gives about 40 KB).
  Free tier: 30 requests a minute, 429 then wait a minute; asked every 2.5 s. It
  has many non-league clubs (Racing Club Warwick, Tamworth) but not every
  grassroots one (Bolehall Swifts is not there).

## Crests must never wait for another club's lookup (2026-12-07)
- Owner report: crests on the matches page sat blank for a long time. `cached_crest` took the
  lookup lock before checking its cache, so a crest already on disk waited behind any new
  club's lookup (measured on 8765: Sheffield Wednesday, cached, 5.9 s behind one unknown club).
  A page of new opponents queued lookups one after another and held the browser's six
  connections per site meanwhile.
- Now: a cached file or a remembered miss answers without the lock; a new club that finds the
  lock taken is queued for one background thread (same lock, same pacing) and the request
  answers 503 at once (`settled()` is False). Cache files are written to a `.part` file and
  renamed, because readers no longer hold the lock.
- The badge's `<img>` cannot tell 503 from 404, so a crest still being looked up shows initials
  until the 8 s retry (owner decision 2026-12-07; it was 30 s).

## Veo teams left blank or given another club's crest (2026-12-09)
- Owner report: many grassroots Veo opponents still showed initials. Of 166 team identities in
  the 292 Veo titles only 20 had a cached crest; a dry run of the lookup found crests for 50 of
  the 146 blanks with no code change (37 from Junior Grassroots Hub). They had never been asked
  for: the owner app logged about 9 distinct crest names in 72 hours. Wikipedia refused (429,
  about 45 s) on 44 of 146 lookups from this Mac in one run.
- `club_name` / `_written` now share `_team_words`: "U9s"/"U10s" are age groups (the s used to
  keep them in the name); side codes are 1-4 capitals (MJPL, a league) or 2 lower-case letters
  ("Solihull moors ab"); "Navys"/"Navy's" is a colour; a trailing date ("25/11/23") and an
  occasion ("Cup final", "semi final", "final", "friendly", "pens") are dropped.
- A nickname at the end (`_NICKNAMES`: Pumas, Lions, Colts, Sun...) is looked up as written first
  (TFA Lions is a club), then without it ("Leafield Athletic Lions" -> Leafield Athletic). The
  crest is cached under the team's own identity.
- Wrong crests found and stopped: "SAFC" (Wikipedia redirect to Sunderland A.F.C.; a redirect
  must now land on a title carrying every club word); "Rushall" -> Rusthall in Kent and
  "Playr pro" -> Player Pro FC (no one-letter guess when the site has a club with every word as
  typed); "Strikes" -> Strike JFC (a plural is not a misspelling); "Hampton" -> FC Hampton,
  Cambridgeshire (two matching pages whose JSON-LD `address.addressRegion` differ are two clubs).
- Still ambiguous, left for the owner (owner decision 032): "Solihull" matches the JGH page
  `solihull` (Brandon); "Sutton United" matches `sutton-united` (Shipston on Stour), while Sutton
  United FC (Sutton Coldfield) has no crest on the site. Abbreviations nothing can resolve:
  SAFC, CTK, KWF, PA, FDC. "RCW" now resolves to Racing Club Warwick in `clubs.ts` aliases.
- Full blank list with sources: `reports/veo-crest-blanks-2026-12-09.md`.
- A crest image over the store's 2 MB used to be dropped and the club remembered as having no
  crest for a day (Bustleholme's JGH crest is a 2.9 MB PNG). Crest images (`_IMAGE_HOSTS`) may
  now be read up to 8 MB and are shrunk to fit 512 x 512 with ffmpeg (`services/crest_image.py`).
- A crest cached before a matching fix stays in the cache: fixing the rule does not remove an
  already-saved wrong crest (seen: "Strikes" kept Strike JFC's in the shared service).

## Junior Grassroots Hub crests (2026-11-23)
- Consent: the site's terms forbid systematic extraction without written consent; the owner
  obtained it (decision 008). robots.txt allows pages for `*` and blocks `/api/`.
- `https://www.juniorgrassrootshub.com/sitemaps/sitemap/clubs.xml` (index at
  `/sitemap.xml`) lists `/clubs/<slug>` pages: 8,902 `<loc>`s, 7,756 distinct clubs, about
  1.6 MB on 2026-11-23 (the fetch limit for this one URL is 10 MB). Duplicates exist
  (`bolton-lads-and-girls-club-2`, `colton-juniors` and `colton-juniors-fc`).
- A club page carries JSON-LD `{"@type": "SportsClub", "name", "logo"}`; `logo` is on
  `cfkzqicresplbojnqrej.supabase.co/storage/v1/object/public/partner-images/clubs/<id>.(jpg|png)`.
  A club with no crest has no `logo` (Solihull Moors Foundation CB). Sponsors' logos on the
  same page are under `partner-images/logos/` or other folders and are never taken.
- Crests are often JPEG on an off-white background, sometimes with a screenshot artefact
  (Norton Lindsey's has a Google Lens icon in a corner); `crestBox` ignores it.

## hudl_browser package layout (2026-11-11)
`_account.py` passed the 800-line ceiling and was split (rule 70): batch and
single-match moment exports and reels live in `_batch.py`, the paced tag and
snapshot sweep in `_tags.py`. They are module functions taking the connection;
`BrowserConnection` keeps one-line delegating methods, so callers, the worker
and tests that patch instance methods are unchanged. Anything that calls
`fetch_media` stays in `_account.py`, because tests patch it there.

## Updating a copy downloaded as a ZIP (2026-11-12)

`git_adopt.py` links a folder with no `.git` to GitHub `main` so Settings >
Update and the installers can fast-forward it. It fetches `main` into a new
`.git`, then walks commits newest first: `read-tree --reset <commit>` (index
only, never `-u`) plus `update-index --refresh` and `diff-files` with
`core.fileMode=false`; the first commit with no modified or missing file wins,
and `git reset` (mixed) puts `main` there. Untracked extras (`.env`, `data/`,
the owner's files) are ignored by design. `--reset` is needed: plain
`read-tree -m` refuses once the index is not up to date with the folder.
No match or no connection removes the `.git` it was building. A `.git` holding
`football-memories-linking` is an unfinished attempt and is redone.
Standard library only and Python 3.9 compatible: the Mac installer runs it with
Apple's `/usr/bin/python3` (3.9.6) before the app environment exists; Windows
uses `uv run --no-project`. Checked on this Mac with GitHub's real Download ZIP
(matched 659d7b1, clean) and an older archive (matched b7a46d3, then
`pull --ff-only` reached main).

Installers restart themselves after a pull that moved HEAD
(`FM_INSTALLER_RESTARTED` stops a loop). On Windows this is required, not
polish: cmd reads a running `.bat` from disk line by line, so the pull and
restart sit in one parenthesised block that cmd reads before running it.
`backend/tests/test_installer_scripts.py` checks the `.bat` label structure as
text, since nothing here runs Windows; it caught a `.bat` broken since 46034aa
(labels spliced into the Docker block, `:check_wsl` missing).

## One database per computer, whichever folder (2026-11-12)

`docker-compose.yml` fixes `name: football-memories`, so every copy of the app
on a computer shares the `football-memories_db-data` volume. Postgres only reads
`POSTGRES_PASSWORD` when it first initialises a volume, so a second folder (new
ZIP) with a new random `FM_DB_PASSWORD` made `alembic upgrade head` fail with
"password authentication failed" and the backend restart forever. Installers now
start `db` alone (`up -d --wait db`), run `scripts/{mac,windows}/sync-db-password`
(`ALTER ROLE` over psql's local socket inside the db container, which the
official image trusts; statement on stdin, not argv), then start the rest and
restart a backend that is not running. Reproduced and verified with the real
images under a scratch `COMPOSE_PROJECT_NAME` (`COMPOSE_PROJECT_NAME` overrides
`name:`): old flow restarted forever, new flow answered `/api/health` in under
5 s. Loopback TCP inside the db container is also trusted, so a password check
must connect from another container to mean anything.

## Update now restarts everything and reloads the page (2026-11-12)

`apply_now`: pull, `docker compose up -d --build` (recreates the app
containers), `uv sync`, then `restart_helper`. Mac `os.execv`s in place (same
PID and log; Python sockets are close-on-exec so 8766 frees). Windows has no
in-place exec (os.execv spawns and exits, closing the helper's console), so it
starts a new helper in its own console with `FM_HELPER_WAIT_FOR_PORT=1` (main
waits for 8766 to free) and `os._exit(0)`. The new window lacks the installer's
"keep this window open" title. The restarted helper has no memory of the
update (status reads idle), so the page decides completion itself: it polls
`/update/status` (error stops), `/update/version` (local `git rev-parse HEAD`)
and `/api/health`, and reloads once the commit changed and the app answers;
failed polls while the helper restarts mean keep waiting; gives up after 30 min
with a message. A copy runs the new behaviour from the update after the one
that installs it (the old page and helper perform that update).

## Media player details (spec 220, 2026-11-12)

New downloads get MP4 tags (title, date, description, synopsis, genre, artist,
album, keywords) from the ffmpeg step that creates them: `capture_hls` and
`assemble_reel` take `metadata=`, `export_ranges` takes `details=`, and
`export_from_segments` reads `hudl_media.tagging(...)` (a context variable, so
its signature and the test doubles that copy it stay unchanged). Each clip in a
moments ZIP is titled by its own moment. ffmpeg 8 writes all ten keys into MP4
with `-c copy` (checked with ffprobe); Plex reads embedded tags from MP4/M4V/MOV
only, not MKV.

`Media library/` (opt-in, `POST /downloads/media`) is one folder per download:
a hard link to the video under a readable name, `poster.jpg` (the `.poster`
full-quality snapshot, JPEG only) and a Kodi `<movie>` `.nfo` per video.
Forum reports say Plex and Jellyfin need a folder per video for per-file
posters. Hard links fail on exFAT/FAT and across drives; that download is then
reported in `failed` and nothing is copied. The manifest
`Media library/.football-memories.json` names the files the app wrote; only
those `.nfo` files are rewritten (when the page's club, player or score
changes), folder names never change, and Delete (Downloaded or Settings)
moves the download's folder to the Trash with it. The club, player, label and
score come from the page (`MediaContext`), because the helper cannot see the
app database or the score corrections.

## The admin library on the network share (spec 1170, 2026-12-08)

- The gateway mounts the owner's share into the admin library's capture container only, at
  `/data/share` (`FM_SHARE_FOLDER`, display path `FM_SHARE_LABEL`). Docker Desktop shares
  `/Volumes`; the container's user (1000) can write the SMB share (probed 2026-12-08).
- A chosen download folder carries `.football-memories-downloads.json`, the list every install
  saving there shares. The helper's own `downloads-index.json` stays the source of its own
  downloads; the folder's list is read only when that folder is the chosen one.
- On the share, Delete moves files to `Football Memories Trash` on the share. On the owner's
  Mac, Delete from the SMB folder still fails safely ("may be on another drive"), as before.

## Download folders on a network share (2026-11-12, owner report)

macOS SMB mounts (the owner's TrueNAS share) refuse hard links with `ENOTSUP`;
`O_EXCL` create and rename work. Every publish (`save_capture`, moment exports,
reels, media library sidecars) goes through `app.services.publish.publish_new`:
hard link when possible, otherwise claim the name with an empty `O_EXCL`
placeholder and `os.replace` the finished file onto it. An existing file is never
replaced either way. The media library's video cannot use that fallback (it would
move the download), so on a drive with no hard links it copies the video
(`shutil.copyfile` into a `.part`, then `publish_new`) and reports `copied` and
`copied_bytes`; the panel says so. Probed on the share 2026-11-12: `ln -s` makes a
1067-byte Minshall-French "XSym" stub file that only the Mac's SMB client follows
(Plex on the NAS would see a text file), and `cp -c` (clonefile) silently does a
full copy over the network (330 MB in, 318 MB out for 300 MB), so neither avoids
the extra space. Owner's library: 17 reels, 6.2 GB copied.

Plex (seen 2026-11-12 in the owner's "Other videos" library, Plex Personal Media
agent) ignores `.nfo` and reads only the tags inside the file. It splits tag
values at "/": album "U11 2026/27" became two collections, "U11 2026" and "27",
each holding every video. `ffmpeg_args` therefore writes seasons as `2026-27`
(the `.nfo` keeps `2026/27`). A media library copy is the app's own file, so it is
remuxed (`-c copy`, no re-encode) with the app's current details and rewritten
when they change (`tagged` and `copy` in the manifest; copies made before that
was recorded are recognised as the folder-named video with one link and an inode
other than the original's). A hard link is never rewritten: it is the original.

Plex release dates (2026-11-12): from the `date` tag Plex dated 15 reels correctly
but gave the two `2026-07-12` reels the refresh day. Inferred, not confirmed
(Plex's API needs the owner's token): every date that also reads as a future day
when month and day are swapped (07-12 -> 7 December) was rejected; 09-06, 11-01
and 11-08 swap to past days and were accepted. Files now also carry
`creation_time=<day>T12:00:00Z` (binary mvhd time), and media library copies get
the match day as their file date (`os.utime`, copies only). After a refresh the
owner confirmed Plex dated and ordered all 17 correctly. Plex's database can be
read safely from a copy: `pct exec 102`, copy `com.plexapp.plugins.library.db`
to /tmp, open with `Plex SQLite -readonly`.
Before this, a moment export or reel on the share failed after encoding with a
bare `OSError` at the link. Verified on the real share with a throwaway folder.

## One spelling per tag code (spec 230, 2026-11-13)

Coaches' exports mix spellings of the same code: `REGROUPING &amp; COMPACTNESS`
next to `REGROUPING & COMPACTNESS`, `Chris Demo` next to `CHRIS DEMO` (seen in
the owner's cache, 2026-11-13). `/library` serves every moment through
`hudl_metadata.canonical_code` (HTML entities decoded, spaces collapsed, upper
case); the batch exporter compares codes the same way. `MatchCache.read` and the
files on disk stay verbatim (an existing test pins it), so the merge can be
changed without touching the cache. Moment ids are unchanged.

## Hudl angles: no panorama on the owner's account (check 2026-11-29)

Owner question: does Hudl offer a whole-pitch view like Veo's panorama? Hudl's public pages
say only Hudl Focus (the fixed, self-steering camera) records more than one angle. For soccer
these are "Tactical" (follows play) and "Panoramic" (a 180-degree view of the whole surface).
Focus Outdoor adds "extra wide tactical" plus static angles of each half. Hudl publishes no
resolution and no lens calibration for them, so a Hudl panorama would still need fitting,
unlike Veo's `camera_alignment` file.

Read-only check, owner approved: one headless Keychain sign-in, one U10 home match (8 Nov
2026, Pitch One) opened twice (watch page, then Sportscode view). Nothing was clicked except
Pause and nothing was downloaded.
- One HLS master only: 1280x720 at ~6.0 Mbit/s and 960x540. Other matches serve 1080p, so the
  top rendition varies by match. The decoded video is 1280x720, from a high corner camera
  over an indoor pitch.
- The player (THEOplayer 6.8.0 in Hudl's Sportscode view) has no angle control. Its controls
  are play/pause, mute, subtitles, language, settings (quality, speed), fullscreen, share and
  related content. Four of its five `<video>` elements are empty (no source, 0x0).
- None of the page's JSON (GraphQL `GetOwnTeamInfo`, `GetGroupStorageUsage` and the tagging
  payloads) has an angle, camera or panoramic field.
- Only 1 of the 296 cached library titles names an angle: a first-team match titled
  "(Tactical)". The academy matches name pitches ("Pitch One/Two"), not angles.

"Open in New Experience", same match, owner request, same day. Three more sign-ins, with a
Playwright route on the context that aborted every non-GET request to a Hudl host except
GraphQL `query` operations:
- The control is a `<button>` (`data-qa-id="performance-core-video-experience-button"`) with
  `disabled` set. It stayed disabled for a minute. Its tooltip (react-tooltip `data-tip`)
  reads: "This item contains XML data. It's not available in the new experience yet." The XML
  is the Sportscode tagging, so the New Experience is closed to any tagged match. 240 of the 296
  cached matches have Sportscode moments. Nothing was clicked.
- Even with every write blocked, the player loaded and played. All the page's reads are named
  GraphQL queries (`Web_PerformanceCore_*`, `Web_VSPA_*`, `Web_VideoPlayer_*`,
  `Web_Analyze_*`), and none has an angle field.
- Merely watching a match posts telemetry: `POST /Logging/LogData` (about 50 in a minute), a
  Snowplow tracker on a `*.hudl.com` host, CSP reports and `POST /api/v2/events/<id>/usage`.
  The first two unguarded runs and the companion's ordinary viewing send these too. They record
  viewing, not account changes, but a check that must leave no trace can block them as above.

Two more matches, owner request, same day. One sign-in and the same guard covered both: the
latest away match (U10, 22 Nov 2026, Pitch Two, tagged) and an untagged U12 home match (21 Apr
2026).
- Away, tagged: one master (1280x720 at ~3.0 Mbit/s, 960x540; the player chose 540p on Auto).
  No angle control. New Experience disabled with the same "XML data" tooltip.
- Home, untagged: one master with 1920x1080 HEVC (`hvc1`, ~7.7 Mbit/s), 1920x1080 AVC, 1280x720
  and 960x540. New Experience was enabled. Clicking it, with writes still blocked, opened a new
  tab at `app.hudl.com/watch/team/<team>/analyze` playing the same 1080p video. That player has no
  angle control either.
- **Where the angle list lives:** New Experience's `Web_PerformanceCore_GetV3VideosAndTaggingData_r1`
  returns `videos.items[].streams[]`, one entry per angle. This match has a single stream named
  "Angle 1", which is the generic name. Hudl's own string table labels Focus angles "Tactical",
  "Panoramic", "Left/Right Half", "Left/Right" and "Centre", under "Focus Indoor/Outdoor Recording
  Angles" and "Additional Recording Angles". The classic player's data for tagged matches
  carries no `streams` field. The library listing below covers every match, tagged or not.
- The guard also blocked nine `POST /api/v2/<id>/<id>` and two `POST /api/v2/log/` requests
  besides the telemetry above. Their purpose is unknown; none reached Hudl.

**Every library video, owner request ("check the untagged matches"), same day.** The team
library page (`/watch/team/<id>/analyze`) loads `Web_PerformanceCore_GetLibraryItems_r1`.
Each `VideoItem` node there carries `mediaStreams[]` (`id`, `name`, `deletedAt`,
`thumbnailPath`), one per angle. That is the page the catalogue refresh already walks, so a
refresh could record angle counts with no extra Hudl request; the app does not do this today.
Two runs, guard on, nothing written to the catalogue:
- The first opened the Library from inside the New Experience. Clicking the Library button
  fired `mutation Web_PerformanceCore_UpdateUIConfiguration_r1` (a layout save), which the guard
  blocked. Its scrolling stopped early, at the first 100 items (page size 100).
- The second repeated the refresh's own route: Hudl-served team links (U10, U11, U12), each
  library scrolled at the refresh's 850 px steps, with a 2.5 s pause between teams. U10's
  first 100 loaded on the landing page before the team loop started. Result: 296 library
  videos, all 296 cached matches including all 56 untagged.
- **295 have one angle and one has two:** "260426 U10 v Fulham (A)" (tagged), with
  `Tactical` and `ExtraWideTactical`, which are Focus Outdoor angles, presumably the host club's
  camera. Across the library the only angle names are "Angle 1", "Tactical" and
  "ExtraWideTactical". There is no Panoramic. The capture path takes whichever angle the player
  loads by default, so the Fulham match's second angle has never been captured.

**The Fulham match's two angles (owner request, same day).** One sign-in, guard on, frame grabs
of the video element only. The match is tagged, so it opened in the classic player.
- The player shows a "Switch Angle" control (a `div` with that `aria-label`, icon `IconAngle1`)
  only on multi-angle videos. It opens a box of angle names (`p` with class `angleBoxLabel…`).
  Choosing one loads a second HLS master. Switching sent no mutation; only the usual telemetry
  was blocked.
- Both masters top out at 1920x1080: HEVC (`hvc1.1.2.L120`, 3.5 Mbit/s for Tactical and
  3.1 Mbit/s for ExtraWideTactical), then AVC at 1080p, 720p and 540p.
- **Tactical** (the default) is the usual Focus follow-cam: it pans and zooms from a wide
  view of the halfway area to a tight shot of a few players within 8 s.
- **ExtraWideTactical** is a much wider view from a high camera at the halfway line. It
  shows from beyond halfway to one goal, so roughly half the pitch or more. It still follows
  play: across three grabs 4 s apart it panned to the right-hand goal and back (the halfway
  line moved about 45 px of 951). It did not zoom. A grey wedge masks the ground under the
  camera. Both goals never showed at once, so it is not a panorama. A near-constant zoom and
  small pans would make it far easier to stitch and calibrate than Tactical.
- Playback, moment and batch exports and full downloads keep the first master the player loads
  (Tactical here).
- **Spec 920 (built 2026-11-29): Video Lab windows switch to ExtraWideTactical when the player
  offers it.** The code is `hudl_browser/_angles.py`.
  - Every stream preparation reads whether the "Switch Angle" control is shown (`count() == 1`;
    no click).
  - A window opens the control, clicks the visible "ExtraWideTactical" label, and listens for a
    master playlist on a path not seen before the click. It waits 60 half-second steps, so
    about 30 s. Paths are compared, not full addresses: Hudl signs its media addresses, so a
    playlist reloaded with a new query string is not new.
  - Real check (owner request, 2026-11-29), two windows of the Fulham match (60 s at 10:00 and
    30 s at 15:00): both came back as 1920x1080 H.264 with `angle` ExtraWideTactical and no
    `stream_url`. The second run logged the path hashes it used: `749435df` (default, read
    first as always), then `6bbf67cb`. Those match the Tactical and ExtraWideTactical masters
    seen in the read-only check. Frames across the minute stayed wide and never zoomed tight.
  - If no new master arrives, the default is used and the done message says so. If the
    extra-wide label is missing (Escape closes the box), the window also uses the default.
  - info.json carries `angle` ("ExtraWideTactical" or null); the gateway's ClipInfo ignores it.
- **Gotchas:**
  - A wide stream is never published as `stream_url` and never reused by exports
    (`_default_stream_open`). Playback and exports prepare the default angle again.
  - A window on a match whose default stream is open re-prepares only when that stream's player
    showed the control (`_wide_untried`). A single-angle match's open stream is reused with no
    page load, as before.
  - `offers_switch` treats a missing page as "no control": one test prepares a stream without a
    page.
- **Spec 920 part 2 (owner decision 024, "Yes, add them"): the catalogue records each match's
  angle names.**
  - `library_angles` reads the names of each `VideoItem`'s non-deleted `mediaStreams` from the
    listing the refresh already loads; `_library_response` stores them; `_discover` attaches
    them as `angles`.
  - `clean_catalogue` keeps up to 8 names matching `[A-Za-z0-9 ]{1,40}`: never ids, addresses
    or thumbnail paths.
  - `/library` passes them through. Video Lab lists matches with ExtraWideTactical outside U11
    2026/27 in a "Hudl · extra-wide angle" group.
  - **Two listing shapes.** The team library page the refresh walks returns
    `data.library.edges`; this is what feeds `library_matches` and the thumbnails (all 296
    cached). The New Experience library panel returned `data.viewer.librarySearch.library.edges`.
    `library_angles` reads both; `library_matches` still reads only the first.
  - A catalogue saved before part 2 has no `angles` until the next refresh.

So no panoramic reaches this account. Whole-pitch work on Hudl footage still goes through the
stitched panorama (spec 680).

## Long Hudl jobs reconnect themselves (decision 037, 2026-12-20)

The admin helper's transfers drop about every 4.5 hours with "Video transfer failed; reconnect
before trying a new capture." (a generic exception in `fetch_media`, not a Hudl check). The spec
1380 whole-match queue now presses Connect itself (action `test`) after such a drop, within the
bounds in decision 037, and asks the failed window once more. A Hudl check still stops it.

## Veo (spec 250, D-035)

Learned from a read-only look at the owner's account (owner signed in, 2026-11-13):

- No public API. The web app reads JSON under `https://app.veo.co/api/app/`.
  **Corrected 2026-11-13 (owner-approved sign-in checks):** not with a cookie.
  After sign-in the page keeps the token in localStorage (`auth_token`,
  `oidc.user:https://auth.veo.co:...`) and sends it on each read; app.veo.co sets
  no session cookie (only `csrftoken`; the `_session*` cookies are on auth.veo.co).
  Cookie-only reads get 401. The client copies the `authorization` header from
  the page's own 200 read of `/api/app/user/`, in memory, for one operation. The
  earlier "cookie alone" note was probably the owner's older browser session.
- Sign-in: app.veo.co/ -> auth.veo.co/login.html (an OIDC interaction form:
  `#email`, `#password`, `button[type=submit]`) -> app.veo.co/signin-redirect/
  -> app.veo.co/ -> the first club's `/clubs/<slug>/recordings/`. The page's
  first `/api/app/user/` is 401 (before sign-in), the next 200. On the way the
  page also sends Veo's own analytics (`/-/t/api/v1/*`, Sentry) and a
  subscriptions lookup POST; no match page, no view.
- **Sign-in timing (owner report 2026-11-13, first real Test):** Save and Test
  answered "Veo signed this session out" (401 on the first `/api/app/user/`).
  The client had trusted the first app.veo.co address as signed in, and skipped
  the form whenever the root had not yet left app.veo.co. Now it always waits
  for `#email`, waits for network idle after the hand-back, and treats a 401 on
  the first read as "Veo did not keep the sign-in". The owner's re-test showed
  that message: the real cause was the token header (above), not timing.
- `clubs/?filter=own` -> `clubs/<slug>/recordings/?filter=own&page=N`, 20 a page,
  `Link: rel="next"`, counts in `x-veo-total-count`, `x-veo-matches-expired`,
  `x-veo-matches-soon-expiring`.
- Per match, by slug: `matches/<slug>/`, `/videos/` (full match MP4 1920x1080 on
  `c.veocdn.com`, no query string), `/highlights/?include_ai=true` (start and
  duration in seconds from the video start, type, tags `{name, slug, origin,
  custom}`, `is_ai_generated`; `team_association` and `involved_players` were
  empty on every match looked at), `/periods/` (`timeframe` [start, end] s).
- **Video files (owner-approved check 2026-11-13):** `/videos/` listed 2 entries for
  the match checked (keys include `render_type`, `url`, `height`, `mime_type`,
  `bit_rate`). The URL is `https://c.veocdn.com/...mp4`, no query string, served
  by CloudFront with **no cookie or header**; Range answers 206 with
  `Content-Range`; one 1080p match was ~903 MB. `_parse.best_video` prefers
  `standard`, else the first available.
  The URL is a working link to the footage, so it is kept in memory only
  (`VeoConnection._videos`), never in `library.json`, a message or a log.
- **Render types (Veo's public web-app code, read signed out 2026-11-28):** the video
  schema is `{render_type, url, mime_type, width, height, render_settings, thumbnail}`.
  `standard` is the follow-cam; `panorama` is the whole-pitch "Interactive mode" view,
  also an `video/mp4` entry (Veo's player picks it with
  `render_type === "panorama"`). `listVideos` accepts a `render_type` filter. A
  match carries `has_panorama_video`, `panorama_video_availability` (one value is
  `restoring`) and `is_requesting_panorama_video_restore`, so the panorama can be
  archived and need a restore on Veo (a write: not ours to ask for).
- **Seen on the owner's account (owner-approved read, 2026-11-28, RCW vs Leamington,
  3631 s):** two entries, both `available`, `video/mp4`, signed `c.veocdn.com` URLs,
  `bit_rate` null. `standard` 1920x1080; `panorama` **2048x2048** (square, so a packed
  frame, not a flat wide view). Each entry also has `ball_detections`,
  `ball_corrections`, `camera_directions`, `identifier`, `created`. `render_settings`
  is **a signed URL** (same file on both entries) to
  `<match>/panorama/camera_alignment-<uuid>.veo`: the lens alignment Veo's player uses
  to turn the packed frame into a view. Treat it like a video URL: memory only, never
  printed (the check script printed it once to the session transcript; nothing in the
  repo or logs). The match detail had none of the `has_panorama_video` /
  `panorama_video_availability` fields (None), so read availability from `/videos/`.
- **Ball and camera fields (owner-approved peek, 2026-11-28, same match):**
  `ball_detections` and `ball_corrections` are null on both entries; the panorama has
  no `thumbnail` (null), so its packed layout is still unseen. `camera_directions` on
  both entries is the same signed URL to
  `<match>/standard/machine/<id>/detections_constrained.det`, served `text/csv`, no
  auth header needed: 108,834 rows (29.974 a second over 3631 s, so one per follow-cam
  frame), 4 columns, no header. Col1 runs -1.086..+1.065 and changes almost every
  frame (pan, if radians about +/-61 deg); col2 -0.41..-0.27 and col3 0.62..0.86 move
  in lockstep (correlation -0.999; tilt and zoom tied together); col4 always 0. Steps
  are smooth (largest 0.02 a frame, no cuts). Reading: the path of the virtual camera
  that cuts the follow-cam out of the panorama. Unconfirmed until checked against the
  footage; the column meanings are an inference.
- **Partial read of both MP4s (owner-approved, 2026-11-28, same match):** first 8 MiB of
  each through `_client.media_range`. Both are faststart (`ftyp`, `moov` at offset 20,
  then `mdat`), so the start alone decodes. `standard` 2,123,276,740 bytes (2.12 GB;
  the 903 MB match on 2026-11-13 was shorter or lower rate), H.264 High, 1920x1080,
  ~4.5 Mbit/s. `panorama` 3,773,483,015 bytes (3.77 GB), H.264 High, 2048x2048,
  ~8.2 Mbit/s. Both 30000/1001 fps, **108,834 frames each, the same count as the
  `.det` rows**, so the camera path is frame-locked to both renders. Panorama layout
  (frame at 1 s): two wide-angle lens images stacked, each 2048x1024, top = the left
  half of the pitch, bottom = the right half, uncorrected barrel distortion, the two
  overlapping around halfway; the `.veo` alignment file presumably says how to join
  them. Follow-cam at 1 s is a crop of the bottom image. Weak check of the path:
  from 1 s to 6 s col1 falls 0.504 -> 0.466 and the follow-cam pans slightly left
  (scene shifts ~50 px at 1920), so higher col1 = further right and the size fits
  radians; one 5 s stretch only. (A guess that far players are half as tall in the
  panorama was wrong: see spec 870's run.)
- **What the two files are (spec 870, confirmed 2026-11-28 on the same match):**
  `render_settings` is JSON (`calibration_version` 6.2): per-lens `intrinsic_*` (3x3),
  `distortion_*` (14 terms, OpenCV rational model), `lens_*2camera` (4x4, lenses yawed
  about +/-45 deg), `camera2world` (camera ~4.9 m up, 26.6 m behind the pitch centre;
  world x along the pitch, y down, z away, origin at the centre), `camera2logic`,
  `field_length`/`field_width` (68 x 46.74 m here) and `selected_corners` (four pitch
  corners Veo chose at 30:22, in the packed frame). Each panorama half holds its lens's
  whole 3840x2160 image, left lens on top, folded: across at 2048/3840; sensor rows 0-912
  at 2/3 into the half's first 608 rows, rows 912-2160 at 1/3 into the last 416 (measured
  29 Nov 2026, spec 880, against Veo's own follow-cam: fold fitted at row 910, lower slope
  0.336, 0.6 px median). Veo's corners reproduce within 1.48 px. Gotcha: spec 870 read the
  halves as "the top 3840x1536 scaled", which is right only above the fold (far field and
  corners), so the near field came out up to 2.6 m wrong (the near touchline looked like it
  ran inside the pitch); a corner or far-field check cannot catch a fold. `camera_directions` columns are the follow-cam's yaw, pitch (negative =
  down) and vertical field of view in the logic frame, roll 0, radians: row k used alone
  puts SIFT matches between follow-cam frame k and the panorama within a median 0.55 px;
  rows k+/-1 are 2-9 px off. Code: worker `veo_camera.py`.
- **Saving them (spec 870):** `veo/_sources.py` (`python -m app.connectors.veo._sources
  --title ... --out <new folder>`) signs in once, lists own recordings, then reads
  `/videos/`, `/periods/`, the two small files (`_client.media_text`: `.veo` <= 1 MB,
  `.det` <= 32 MB, Veo's video host only) and both MP4s (`media_download`). Nothing is
  published unless the path has one row per frame of both renders. Leamington took ~3 min
  for 5.9 GB on 2026-11-28 (into `~/Football Video Analytics/runtime/panorama-trial-870/`).
- **Whole-pitch follow-cam level (12 Dec 2026):** with `-fps_mode:v passthrough` libx264 picked
  H.264 level 6.2 for every whole-pitch follow-cam window (Hudl windows came out 4.0). The
  owner's iPhone fetched the header of such a `sample.mp4` and stopped within a second, on Wi-Fi
  and 5G alike, while desktop Safari played it. The follow-cam cut now passes `-level:v 4.2`
  (`PLAYABLE_LEVEL`); the panorama cut, read only by the worker, is left alone. Windows cut
  before this keep the 6.2 tag. Not reproduced with synthetic clips (they come out at a low
  level either way), so the exact trigger in Veo's source is unknown; not yet confirmed on an
  iPhone with a new window.
- **Every frame of a window plays (12 Dec 2026):** the Cropredy window at 31:57 stored 17,982
  frames but decoded 17,981, and the worker refused it ("The follow-cam has 17981 frames, not
  17982"). Its last frame had no duration and one Veo source frame was a tick early (a 1000-tick
  step at 1/30000), so the mp4 edit list ended on the last frame's own start. Not reproducible
  with synthetic clips (their re-cut timestamps come out regular). Cuts now write no edit list
  (`-use_editlist 0`, `WHOLE_FRAMES`) with `+negative_cts_offsets`, so B-frames stay and the first
  frame is still at 0; no B-frames instead cost about 40% more size (over the 1 GB import cap).
  The worker's OpenCV read gives the same frames and times for both forms.
- **No edit list means the sound needs trimming (12 Dec 2026, evening):** without an edit list
  the AAC encoder's 1,024 priming samples stay in the sound, so it ran about 13 ms past the
  last frame. The worker takes the clip's length from the container (the longer track), read a
  frame rate that was not the camera file's and refused five Cropredy windows. The cut now drops
  the first 21 ms of sound (keeping it in step) and ends it one priming block before the frames;
  `-shortest` is gone because it cut frames off. Test: a cut with sound lasts count or count - 1
  frame times, the worker's own check.
- **Whole-pitch analysis windows (spec 880, 29 Nov 2026):** the `analysis` action with
  `panorama: true` runs `veo/_whole_pitch.prepare`: one video-list read (`_video_list`, the
  same read `_read_video` now uses), the two small files, then both renders' frame counts
  (ffprobe on the index, through the relays) must equal the camera path's rows before anything
  is cut. The follow-cam comes from the saved match when there is one (a frame-count mismatch
  stops the window; it never switches to reading Veo), the panorama always through a relay.
  Both relays share one semaphore, so Veo sees at most `VEO_PARALLEL_READS` (3) reads at once,
  as a normal window; the two cuts run one after the other. Frame-exact: input seek to half a
  frame before the first frame, then `-frames:v N` (checked with frame-numbered clips; a seek
  half a frame late starts one frame late), with `-fps_mode:v passthrough` and
  `setpts`/`asetpts=PTS-STARTPTS`. Gotcha (found 29 Nov by the analytics-engine session on
  real Leamington windows): without them the default constant-rate output started every third
  start frame at 0.033 s, one frame late, so each frame's time named the next camera-path row
  (worker check 3.08 px instead of 0.71). The helper now refuses a prepared clip whose video
  does not start at 0. Writes `sample.mp4`, `panorama.mp4` (CRF 20, no
  audio) and `veo_camera.json` ({version 1, calibration, first_frame, frames, fps, path rows});
  `info.json` gains `veo_calibration` {first_frame, frames, fps, panorama/camera {sha256,
  size_bytes}}, served with `/veo/analysis/<ticket>/panorama` and `/camera`. A calibration
  containing "://" is refused (an address must never reach a file). No real-account run yet.
- Watch/download (spec 260): `_client.media_range` (Range, at most 8 MiB, no
  redirects) and `media_download` (one GET into a `.part`), stdlib urllib, host
  locked to c.veocdn.com. The helper serves `/veo/stream/<token>` as 206; the
  page's `<video crossOrigin="anonymous">` sends the Origin the helper requires.
  Downloads: `veo-<capture_key>-<height>p.mp4` in the download folder, `.part`
  until the length matches and ffprobe reads it, hard-linked into place so an
  existing file is never replaced; recorded in the download index.
  `media_range` refuses a 206 whose Content-Range ends past the range asked for
  (full check 2026-11-16): the range relay has already promised ffmpeg that length.
- Parsing (full check 2026-11-16): `_parse` reads any nested part that is not the
  object it expects (a list or number where Veo normally sends `{...}`) as missing.
  Before, one match's odd report or details raised AttributeError and stopped the
  whole Refresh with "stopped unexpectedly".
- Owner follow-ups 2026-11-13: Refresh saves one poster per recording from its
  `thumbnail` (c.veocdn.com image, at most 2 MB) into `.veo-account/posters/`,
  missing ones only, 1 s apart; the thumbnail address is not stored; a refusal stops
  posters for that refresh, never the refresh. Downloads are named
  `<match> <YYYY-MM-DD>.mp4` (the page sends its label, built with the Veo team name
  from Settings; the helper makes it file-safe); "already downloaded" comes from the
  download index by match id, and a same-named file of another match gets " (2)".
  Disconnect forgets the in-memory video addresses and stream, no Veo request.
- **Signed stills (2026-12-06):** Veo now lists recording thumbnails (from late Nov at the
  latest) as signed addresses on c.veocdn.com; some list a still on app.veo.co. Signed stills
  are read on c.veocdn.com only (decision 029); other hosts are refused before any request.
  An unusable still or a 404/410 skips that match only; any other failure still stops posters
  for the run. A match without a usable listed still takes its standard video's `thumbnail`
  when its video list is read (refresh, Watch).
  The reason is in the status as `poster_problem`.
- Expired recordings (182 of 238) keep their details but list no video and no
  highlights. `expiration_status`: `does-not-expire`, `does-not-expire-soon`,
  `expires-soon`, `expired`.
- Score: `info.stats.score_aggregated {own, opponent}`. `info.age_group` was null.
- `/api/mes/v2/<id>/match-events` and `step-events` need a bearer token the cookie
  does not carry (401). Not used.
- **Opening a match page POSTs `matches/<slug>/views/`.** The helper reads JSON
  only and never opens match pages, so it records no views on Veo.
- The Keychain item is `FootballMemories.Veo` (Hudl's stays `FootballMemories.Hudl`);
  Windows target `FootballMemories/Veo`. Changing `hudl_keychain.swift` rebuilds
  the small Keychain helper, so macOS may ask once to allow it access to the Hudl item.

## Clip progress comes from ffmpeg every 0.5 s (2026-12-08)

`veo/_encoding.py` reads `out_time_us` from `ffmpeg -progress pipe:1`, which ffmpeg writes about
every 0.5 s and once at the end. A cut shorter than that (a tiny synthetic test clip encodes in
about 0.06 s on this Mac with ffmpeg 9.1) reports only "0 of N" and "N of N". Real footage takes
far longer, so the bar does move. Lowering `-stats_period` does not fix it for test clips. The
in-between reports are tested with a scripted fake ffmpeg (`tests/connectors/test_veo_encoding.py`),
not through a real encode, so the suite does not depend on machine speed.

## Veo automatic check every three hours (owner report 2026-11-28)

- A recording filmed 22 Nov ("Untitled recording ...") was named "RCW vs Leamington" on
  Veo on 28 Nov and only then joined `clubs/<slug>/recordings/?filter=own`. One hosted
  library found it at 13:55 on its own; the admin library had been read within six hours
  when opened at 15:26, so it waited for a manual Refresh at 20:09. Nothing failed.
- `veoAutoCheck` now uses `VEO_RECHECK_MS` (3 h) for both the list age and the per-browser
  last try. Hudl keeps `RECHECK_MS` (6 h, owner decision 003).

## Veo playback over the network (owner report 2026-11-13)

- The owner opens the app in Safari at `http://192.168.0.53:8765` (seen in the
  frontend's nginx log), not 127.0.0.1. There the page reaches the helper via
  `/helper` (nginx sets Host/Origin), and every 127.0.0.1:8766 link the helper
  writes must be rewritten with `localiseHelperUrls`. Hudl's were; Veo's stream
  and poster links were not, so `<video>` asked 127.0.0.1:8766 with a LAN Origin,
  the helper answered 403 and Safari showed "cannot play". `veoRequest` now
  localises. Any new helper link must go through the same rewrite.
- Checked on a synthetic stand-in, not assumed: Safari sends an Origin header on a
  cross-origin `<video crossorigin>` request, and plays a 206 answer capped
  shorter than the Range it asked for (the helper caps at 8 MB). Neither was the cause.

## Veo highlight reels (owner request 2026-11-13)

- `veo/_reels.py`: a reel is cut from the full match saved on this computer (the
  download index names it). If it is not saved, the reel first runs the normal
  Download (one video read, `.part`, verify, never overwrite), so nothing but
  `_client` reads Veo's video and the archive keeps the whole match. Cuts are
  `-ss time_s -t duration_s` (20 s when Veo gives none) re-encoded, then
  `assemble_reel` with the cards. Output `reels/<name> (<hex>).mp4`, index kind
  `reel`; `/veo/account` adds `download_url` for a finished `reels/` file.
- Open: whether Veo's `time_s` is the start of the action or its middle. Cuts
  start at `time_s`; if reels open late, pad before it.
- Spec 1370 (2026-12-17): `VeoAction.matches` (at most 40, each 1-150 highlights with its own
  `match_card`/`stats_card`) makes one reel from several Veo matches (`_make_several`). Every
  match is checked (available, highlights cached) before anything is read; then each is cut
  in turn through `_match_source` with the same per-read limit, so Veo sees the reads of
  several one-match reels one after another, never more at once. One match still uses the
  old one-match request, so an older helper keeps working. A reel never mixes Hudl and Veo:
  they are separate helper jobs with separate busy locks.

## Crest lookups beyond Wikipedia titles (owner request 2026-11-13)

- Order: official club images, Wikipedia exact titles (F.C., A.F.C., as written),
  Wikipedia search ("<club> football club", up to two results read), Commons file
  search. All paced 1 s through `_paced_fetch`; a miss is remembered a day.
- `_same_club`: a result is used only if its words, ignoring F.C., crest words,
  years and a place in brackets, are exactly the club's ("Northgate United F.C."
  is never "Northgate Rovers").
- The owner's example "Norton Lindsay" is spelt "Norton Lindsey" on the web and is
  on neither Wikipedia nor Commons, so it still needs the paste in Club crests.

## Veo moment downloads, and what else Veo's app reads (2026-11-13)

- `veo/_reels.save_moments`: ticked highlights as one video (`assemble_reel`, no
  cards) or a ZIP of one clip each (`NN M-SS TYPE.mp4`), in `moments/`, published
  with `publish_new`, index kind `moments`. Same source rule as reels.
- Veo's public web-app code lists many more read paths (stats, events, lineup,
  roster, heatmaps, AI insights, and the `/api/mes/` analytics service with
  momentum, tracking and physical data). The app sends the same Bearer token to
  both. None is called yet: the list, what is known and the proposed one-off check
  are in owner decision [009](../../../owner-decisions/009-veo-analytics-reads.md).

## Veo analytics reads: what the owner's account returns (check 2026-11-14)

- Results table in decision [009](../../../owner-decisions/009-veo-analytics-reads.md).
  Short version: `analysis/matches/<slug>/match-report/` and
  `/api/mes/v2/<identifier>/match-events` answer 200 with the same Bearer token and
  give events **with a team side** (own/opponent) and own-v-opponent key stats;
  `/api/mes/` uses the match `identifier` (the uuid in our `veo-<uuid>` id), not
  the slug. Paid analytics (`stats/`, AI insights) answer 403; momentum and
  quality 404; `x`/`z` positions are null on this account.
- The check ran from a one-off script outside the repo using `_client.session`;
  the client itself still allows `/api/app/` GETs only.

### Veo team-split data in use (2026-11-14)

- `_client._PATH` allows `/api/app/...` and exactly `/api/mes/v2/<uuid>/match-events`.
- Refresh calls `_team_data` for each available match not already cached (key
  `team_data` present in the previous library.json, even when None). 400/403/404/405
  give None (not asked again); other refusals stop the refresh, no retry.
- `_parse.team_data` keeps key stats (`goals`, `total_attempts`, `corners`, `fouls`,
  `free_kicks`, full time) and events as `{type, side, time_s, period}`. Event type
  `FootballCornerKick` becomes `CORNER KICK`. Side: `own`/`opponent` as given, or
  `home`/`away` against the report's `teams.own_side`; anything else is None.
  **Fact (first real refresh, 2026-11-15):** the events service writes `team` as
  `"Own"` / `"Opponent"` (capitalised, as in Veo's web app code). The first parser
  only took lower case, so every side came out None; `_side` now lower-cases.
- A match refreshed while Veo is still processing keeps whatever it got then;
  there is no re-read yet.

### Veo per-side totals, club crest, maps and POSTs (2026-11-15)

Owner request 2026-11-15 ("run a Veo refresh", "activate post requests", "read the
local team crest from veo", "add the maps feature"). One-off checks from a script
outside the repo, one match, 1 s apart, no retries; status, field names, counts only.

- **Answered:** `GET /api/mes/v2/<uuid>/teams/{Own,Opponent}/stats` gives a list of
  17 `{eventType, total, byPeriod}`: the event types plus `MissedShots`,
  `GoalAssists`, `Goals/ShotsInside/OutsideBox`, `UnsuccessfulPasses`,
  `FootballPenaltyKick`. The positional ones are 0 on this account. Now allowed in
  `_PATH` and read once with the report; kept as `team_data.totals` (snake_case,
  zero-for-both dropped). `team_data.v = 2`; Refresh re-reads any cached dict
  without `v == 2` once (None is still never asked again).
- **Gotcha (seen 2026-11-26, 261116 RCW vs Kidderminster RMC):** Veo's events log a
  goal as a `SHOT` then a `GOAL` about 0.3-1.3 s later, same side, and `total_attempts`
  / `totals.shot` count it once (18 shots + 5 goals in the events, total_attempts 18).
  Counting `SHOT` and `GOAL` events separately double-counts goals as attempts.
  `frontend/src/lib/matchStats.ts veoStatEvents` folds a GOAL into a same-side SHOT
  within 5 s. `veoTeamSplit.teamSplit`'s event-count fallback (used only when Veo gave
  no stats) still counts both; not changed.
- **Club crest:** the report's `teams.<own_side>.crest_url` is a public PNG on
  `assets.app.veo.co` (no query, ~2000 px, 2.4 MB, above the app's 2 MB crest
  limit). `_client.media_crest` reads only that host; `shrink_crest` (ffmpeg) scales
  it to fit 512 px. Saved once as `.veo-account/crest.png` with the club's names in
  `club.json`; the address is not stored. Helper `GET /veo/club`, `GET /veo/crest`.
  Until 2026-11-16 the frontend (`useVeoClubCrest`, in AppShell) gave it to the Veo
  home team set in Settings. **Owner answer 2026-11-16:** the account crest is Racing
  Club Warwick's, not the Veo home team's (Norton Lindsay); one Veo account films more
  than one club, so the app no longer gives it to any club on its own (hook removed;
  `AppShell.crest.test.tsx`). Nothing in the frontend reads `/veo/club` or
  `/veo/crest` now; the helper still saves the file at Refresh.
  **Gotcha (real account, 2026-11-15):** the report's names are not the owner's
  team: `club.name` was another club ("... Academy blue") and `teams.home.name` the
  placeholder "Own team", while `crest_url` was the owner's club crest. The first
  version used those names and saved the crest under them; the two files were
  removed the same day. `club.json` is kept but no longer used by the app.
  At the owner's request Veo's crest also replaced the Wikipedia crest for the
  owner's club (Racing Club Warwick) and was given to the Veo home team.
- **Refused or absent (maps and POSTs):** `POST matches/<slug>/analysis/heatmap/`
  403 (own outfield players; the ball category 400); `POST /api/mes/v2/<id>/heatmap`
  404; `POST /api/mes/v2/-/team-stats` 403; `POST .../passing-network` 422;
  `GET /api/app/analysis/passes-and-possession/?match_id=` 404; `match-momentum`
  404 (with `team`). Event `x`/`z` are null. So Veo gives this account no pitch
  positions: no heatmap, pass map or possession map can be built from it. The app
  stays GET-only; no POST is enabled, because none answered.
- Veo's web app (public code, read as text) sends heatmap requests as
  `{categories: [n], start_time, end_time}` with categories 0/1 left keeper/outfield,
  2/3 right, 6 ball, and `start_time`/`end_time` from the report's `periods`.

### Veo team events as moments, and momentum (2026-11-15)

- `_parse.team_moments(team_data)` turns the cached team events into moments:
  `id = t-<side>-<type-slug>-<ms>` (stable across refreshes), category
  `OUR <TYPE>` / `OPPONENT <TYPE>`, from 10 s before the event, 15 s long. Types:
  goal, shot, corner, foul, free kick, penalty, throw-in, goal kick (out of play
  and kick-offs left out). Worked out on read, not stored: `/veo/library` adds
  `team_moments`, and `_reels._prepare` accepts their ids for downloads and reels.
- The match page lists them under "Team events" in the rail; "All highlights" stays
  Veo's own highlights (so it stays under the 150-moment request limit).
- Momentum (`veoMomentum`, `MomentumBars` shared with Hudl): corner and free kick 1,
  shot and penalty 3, goal 5; half-time lines at each half's end. No possession bar:
  Veo gives none for this account.

### Veo clips without the full match (2026-11-15)

- Reels and moment downloads no longer download the whole match when it is not
  saved. `_ranges.range_relay` serves a random 127.0.0.1 address for the job only;
  each Range ffmpeg asks for is one `media_range` read through `_client` (Veo host
  only, no redirects, at most 8 MB). ffmpeg reads the MP4 index, then only the parts
  its clips need. **Gotcha (real match, 2026-11-15):** answering each request with
  one capped 8 MB read made ffmpeg stop early (13.6 s of a 15 s clip). The relay now
  answers the whole range asked, filled read by read while ffmpeg reads, with a
  128 KB send buffer so it reads ahead by about one read. Real check: a 15 s clip
  from the 2.4 GB match read 25 MB in 2.4 s. `-rw_timeout 60 s` so a stalled
  read ends the job. A refusal is kept and reported; nothing is retried. A match
  already saved is still cut from the local file.
- **Parallel cuts (owner request 2026-11-28, spec 840):** a reel's highlights are cut at the
  same time; the relay allows `VEO_PARALLEL_READS = 3` reads of Veo's host at once (was one,
  under the connection's `_media_lock`). Reel reads no longer share that lock, so they can
  overlap one playback read; downloads cannot overlap (one Veo job at a time, `_busy`). Each
  parallel ffmpeg reads the MP4 index itself, so a reel reads a little more than before.
- **Gotcha (owner report 2026-11-15):** after a full download the index writes the
  match details into the file with `ffmpeg -c copy`, which reads and rewrites the
  whole file; on the SMB share a 2.4 GB match took minutes at "100%". The helper now
  says "Writing the match details into the saved file…" during that step.

## Veo physical and tracking reads (2026-11-15)
- One-off check (decision 009): `physical-metrics?matchIds` 403; per-match
  `physical-metrics-detail` and `teams/Own/physical-stats` 200 with `[]`;
  `player-tracking?start=0` 404; the match record's `ras_status` is null (tracking
  never processed). `speed-zone-distribution` is a POST (compute), not sent.
  Veo's web app shows physical stats only with `analysis.read_match_playerphysicalstats`.

## Hosted libraries: shared crests and an idle capture browser (2026-11-19)

- **Crests in a hosted library** (owner decision 2026-11-19): a hosted backend has no
  internet, so every crest failed (initials only, for Hudl and Veo matches alike). Now
  `FM_CREST_SERVICE` points it at one shared crest service (`app.crest_service`, run from
  the hosted backend image in the gateway stack). The service does the usual paced lookup
  once per club, through its own filter (gateway `egress/crests.filter`, which must list
  exactly `team_logos._HOSTS`; a gateway test checks this when both repos sit side by side),
  and serves every family. The library keeps each answer locally; a family's own upload
  always wins and is never shared. A 404 is remembered for an hour; an unreachable service
  is asked again next time. Without `FM_CREST_SERVICE` (the owner's install) nothing changed.
- **"Home" instead of a club name** on a new hosted library is not a crest failure: the home
  side is the name saved in Settings > Connections (or the player's "Plays for"). Until one is
  saved there is no club to ask a crest for.
- **The capture browser between jobs:** the hidden page used to stay on the last match page
  (Hudl's player running), which held about 1.1 GB and 150% CPU in a hosted capture container
  until the renderer was killed for memory. Refresh then failed with the generic "operation
  stopped". The page is now parked on about:blank after every job (cookies stay in the
  context), never a visible window the owner may be using for Hudl's own check. A crashed
  page counts as no session: the next Refresh signs in once, exactly as with no session (no
  new retry). The generic error now says to press Refresh rather than a Test button the
  library page does not have.
- **A dead browser, not just a crashed tab (2026-11-19, second round):** at the capture
  container's 1.5 GB cap the kernel killed Chromium itself (cgroup `memory.events`: oom_kill 3,
  peak at the cap), and its processes stayed as zombies under the helper, which is PID 1 and
  never reaps. No page "crash" event fires for that, so every Refresh reused the dead browser
  and failed with "Hudl stopped part-way". `_session_lost()` now also treats
  `browser.is_connected() == False` as no session (one sign-in on the next Refresh, as before).
  The generic error logs the exception's type and line only (never its message: it can carry
  signed URLs). Gateway: capture cap raised to 2.5 GB and `Init: true` to reap Chromium.
  To diagnose next time: `docker exec <capture> cat /sys/fs/cgroup/memory.events` and the
  container log.

## Veo: Connect reads straight away, and shared match links (owner request 2026-11-20)

- **Connect = count, then read.** `test` now runs `_test` then `_refresh` in the same
  sign-in, so the matches are cached without pressing Refresh. Same reads as Refresh.
- **Shared links** (`.veo-account/shared.json`, slugs only). Settings > Connections > Veo >
  Shared match links; helper `GET/POST /veo/shared`, `POST /veo/shared/delete` (a POST
  because the helper's CORS allows GET and POST only). `shared_slug` accepts only
  `https://app.veo.co/matches/<slug>/` (query and fragment dropped; any other host, port,
  user, path or scheme refused). Adding a link reads it at once.
- **Fact (one-off check 2026-11-20, a public match the owner gave):** plain HTTP clients get
  CloudFront 403 for every `/api/app/` read; an empty headless browser that has opened
  app.veo.co/ (it lands on auth.veo.co's form; nothing typed) reads `matches/<slug>/`,
  `/videos/`, `/highlights/?include_ai=true`, `/periods/` with 200 and **no sign-in header**.
  `analysis/matches/<slug>/match-report/` answers 403; an unknown slug 404. The match JSON
  carries `privacy: "public"`, `team: null`.
- `_client.public_session` is that browser; `_PublicReader` limits it to
  `/api/app/matches/<slug>/...`. No team-split reads for shared matches (the key is left
  out so a signed-in refresh is not told "none"). A 403/404 on a link skips it (keeps its
  last details) and says so; 401/429/5xx stop the run as usual, no retry.
- With no account saved, `refresh` from the page reads the shared links instead; Connect
  still needs the account. Watch/Download of a shared match reads its video list signed out.
- Saving a new account (`reset`) keeps the shared matches. Deleting a link removes its match
  from the cached list only: no Veo request, its poster cache and any download stay.

## Library: Veo matches beside Hudl (owner report 2026-11-20)

With Show Hudl on, the Library's hero, Overview, Match Profile and count used the Hudl list
only; a Veo-only account showed "No matches yet". Shown Veo matches now join (after Hudl's),
and the count reads "N offline · N Hudl · N Veo". Continue watching stays Hudl-only.

## Veo clubs, crests and reels (owner report 2026-11-20)

- **Clubs:** `lib/veoClubs.ts` learns the clubs from the titles (a club named first at least
  twice), beside the Veo team setting and Veo's team names, and matches each side through
  initials (NL, RCW, SAFC), squad codes and age groups (AB, MA, MJPL, U9s), plurals, near
  spellings and swapped letters, short forms and one distinctive word ("Moors"). Two possible
  clubs, or none, leave the name as written. The owner's 286 titles: 264 resolve to 9 clubs;
  the rest have no fixture in the title. Spelling shown is the one titles use most ("Norton
  Lindsey", although the setting says "Lindsay"). Not learnt: "Solihull Whites" and
  "Solihull Navys" stay their own names; whether they are Solihull Academy squads is unknown.
- **Crests:** Wikipedia answers 429 after a handful of lookups (each club costs up to ~10
  requests). Until 2026-11-20 that paused every source, so TheSportsDB was never asked. Now
  each site waits on its own (`_SITE_PAUSED`), and a club not asked everywhere is not a miss.
  TheSportsDB has Racing Club Warwick and Redditch United; none of Norton Lindsey, Olton
  Ravens, Kenilworth Sporting, Solihull Academy Blue (checked 2026-11-20); Wikipedia was still
  refusing then, so it is unknown there. A missing one is pasted in Settings > Club crests.
- **Reels:** a Veo reel may include team events (`team_moments`, ids `t-...`); the reel page
  must look at both lists, or the picked team events vanish (0 moments).

## Disconnect forgets the account (owner request 2026-11-20)

- Settings > Connections > Disconnect (Hudl or Veo) asks first, then calls `/account/forget`
  or `/veo/forget`: the saved login is deleted from the secret store (new `delete()` on
  Keychain, Credential Manager and the sealed store; the Swift bridge gained "delete"), and the
  account's cache goes: Hudl `matches.json` + `details/`; Veo account matches, their posters,
  `crest.png`, `club.json`. Kept: downloads, `downloads-index.json`, `downloads.json`,
  `media-library.json`, `reel-cards/`, Veo shared links and their matches.
- The internal `disconnect` action (close the Hudl session, e.g. before a manual capture) is
  unchanged; only the Settings buttons forget.
- Changing the Swift file rebuilds the Keychain helper (its file name carries the source hash),
  so macOS may ask once to allow it access to the saved items.
- The Downloaded page no longer lists unsaved Veo matches ("Before Veo deletes them" removed);
  match cards and pages still say when a Veo video expires soon.

## A library with only shared Veo links (owner report 2026-11-20)

- Slugs can contain underscores (untitled recordings: `...-2026-11-01_13-42-10-va2f73bb`).
- **Fact (public reads 2026-11-20):** a shared match's details give `team` as an object (`name`,
  `short_name`, `age_group`, `club{title, crest}`...), not a name; the page crashed on `.trim()`.
  `_parse._team_name` keeps the name; the page ignores non-text teams. The match's `club` is
  the camera's club (an NL match is under "Racing Club Warwick SFC"), so its crest is not used
  for the title's side. Signed out, `/api/mes/` (team events, per-side stats) answers 401 and
  the match report 403: a shared match has highlights, score, halves, teams, poster and video,
  no team events.
- With no Veo team saved, Library cards and the featured match name the club the match names
  (`useVeoCardClubOf`); match pages keep "Us" (the 2026-11-15 rule).
- Crests: the shared crest service answers 503 when a source was waiting (Wikipedia 429), so
  libraries ask again instead of keeping a 404 for an hour. On 2026-11-20 Wikimedia's image
  host refused this connection outright for a while after heavy lookups; nothing to fix but wait.
- The gateway's crest service runs `fm-app-backend:hosted`; since 2026-11-20 the updater moves
  it to each new build (retag `:hosted`, recreate `crests` with both compose files).

## A stopped Veo read carries on where it left off (owner report 2026-11-20)

- A new hosted account (3 clubs, 286 matches, 56 with video, about 8 reads each at 1 s
  apart: roughly 10 minutes) showed "The Veo connection stopped unexpectedly" and, on the
  next Connect, started again from match 1. `_refresh` built the list in memory and wrote
  `library.json` only at the end, so anything that stopped the run (an unexpected error, the
  capture container being recreated by an update) threw away every match read.
- Now each match read is saved to `.veo-account/progress.json` as it finishes; the next
  Connect or Refresh reuses those matches with no request, reads the rest, writes
  `library.json` and deletes the progress file. `library.json` is still replaced only by a
  finished run (spec 250, `test_a_refusal_stops_the_refresh_and_keeps_the_last_library`).
  Explicit Refresh still reads every match again. Spec 460 supersedes this for
  Connect and automatic checks: they also reuse the completed library by stable ID.
- Saving new credentials (`reset`) and Disconnect (`forget`) delete the progress file, so
  one account never carries on from another's matches.
- An unexpected error now names its type and line, in the status and the helper log
  (`Veo operation stopped: ...`), never its text (golden rule 1), and every stopped run says
  how many matches were kept. The earlier cause on the lambro account is not known: its
  capture container was recreated at 17:30 and its log went with it.
- Hudl already worked this way: the tag sweep saves each match's tags and skips them next
  time (`test_progress_counts_matches_already_indexed`); its catalogue listing is short and
  keeps the last list if it stops.

## Player Individual action labels (spec 370, 2026-11-21)

- The original parser retained only HUDL_CODE, so a player tag's non-code labels
  (Individual action → Passing, Crossing, Regain, etc.) never reached the cache.
  Searching cached code names for PASS therefore did not establish that passing
  was unavailable. Read-only Cardiff 9v9 UI check: 181 Passing-tagged clips; one
  selected player has 19. No roster, raw payload or account data is committed.
- `hudl_actions.py` extracts only allowlisted action values from non-code tags,
  including hierarchical Individual action labels. `Moment.actions` remains on
  the original moment; parsing, all three normal cache-write paths and MatchCache
  preserve it. Shared multi-code moments do not assign the same action to two
  player codes. Unknown labels are discarded, not persisted.
- Existing caches gain these fields on the next normal match open/read. This
  does not trigger a new sweep or change request pacing. Generic Defensive action,
  ATT/DEF 1v1 and Dribbling & RWTB do not prove specific defensive actions or a
  successful dribble; do not substitute them for those stats.

- Live helper verification after deployment: normal Cardiff read retained 181 Passing
  source moments, 14 Crossing and 10 Regain; served comparison matches the direct
  labels for all 13 outfield players. The selected 19-Passing source example is an
  inferred keeper, so it is intentionally absent from the outfield comparison.

## Season duel/foul actions (spec 440, 2026-11-21)

The existing player-action allowlist now includes `defensive1v1`, `attacking1v1`
and generic `fouls`. Def/Defensive/Defending 1v1 and Att/Attacking/Attack 1v1 are
encounters only: they do not establish a win, tackle, successful dribble or foul
direction. The offline parser/cache regression proves all three survive while
ambiguous 1v1, Defending and Dribbling labels establish none of those outcomes.
Existing caches gain discarded labels only on their next normal match read; no
automatic source reread or request policy change is introduced.

## Explicit penalty outcomes (spec 450, 2026-11-21)

The action allowlist preserves `penaltiesSaved` (Penalty saved/stopped) and
`penaltiesScored` (Penalty scored). Generic Penalty and Penalty missed establish
neither. Parser/cache regression covers both positive actions and those negative
controls. No source requests or storage format changes; existing cached matches
receive previously discarded labels on their next normal read.

## Tag label census (spec 820, 2026-11-27)

- Tag indexing stores `label_counts` per match (counts only, no raw tags) so we can learn whether
  the coach's tags carry outcomes. As of 27 Nov 2026 the cached actions show none (passes 1,328,
  def 1v1 917, att 1v1 216, crosses 114, regains 82), but the allowlist would have dropped them.
- Free-text tag values do occur (tests plant a URL token in a "Private note"). `safe_label` keeps
  only short plain labels; anything else leaves its group name. Values equal to a match code
  (player names) are dropped.
- Census result (27 Nov 2026, 3 matches with action tags): Individual action values are DEF 1V1,
  DRIBBLING & RWTB, DEFENSIVE ACTION, PASSING, ATT 1V1, RECEIVING, BALL PROTECTION AND TURNING,
  FINISHING, CROSSING, REGAIN. No outcome labels exist: pass success/lost cannot come from Hudl
  tags. HUDL ID values are bare sequence numbers (noise).
- Labels repeat on one clip (Sportscode allows it): Ipswich 12 Jul has 274 Passing labels on 59
  clips. Since spec 830 each occurrence is one action; matches indexed before keep one per clip
  until re-read (owner decision 017).
- Only matches without `tag_status` are re-indexed; to re-read one, drop that key from its cache
  file and Refresh Hudl. The helper runs from the shared checkout's working tree.

## Incremental Veo checks (spec 460, 2026-11-22)

The prior resume fix did not make ordinary checks incremental: it deleted progress.json
on success, so subsequent six-hour automatic refreshes reread all active details.
Automatic `/veo/action` refresh now sends `only_missing: true`; Connect also reuses
completed available account entries by stable ID/slug, after listing current recordings.
Expiry still follows the fresh listing; missing or previously unavailable matches
are read normally. Playback fetches its video address on demand after restart.
Explicit Refresh remains the full metadata update (including changed highlights);
existing full-refresh tests remain intact. Saved shared matches are reused during
automatic account checks; shared-link expiry/details require explicit Refresh because
there is no account listing for those links. Account reset/forget clears both caches
as before. No full video download occurs during either type of metadata refresh.


## A Veo-only library's saved list (spec 1930, 28 December 2026)

- The gateway forwards only `/helper/veo/...` to a library without Hudl permission. Anything its pages need must live there: the saved
  list on `/downloads/index` answered 403 and the page span for ever. `_from_veo` decides what such a library may name, play or remove.
- Saving by itself presses the ordinary Download action, one match at a time, three a day at most, with the page open. It adds no new kind
  of request to Veo. Keep it so.

## Bounded Veo analysis windows (spec620)

The existing serialized Veo action path accepts analysis with a cached match ID,
start_s and duration_s<=600.1. It reuses the saved match or existing private range
relay, writes a new H.264 derivative under the helper cache's analysis directory,
checks duration/codec/SHA-256 and publishes metadata after video verification.
The full match and download index are unchanged. No remote media URL or account
state is exposed. The gateway imports only the signed-in admin's own helper clip,
with permission/CSRF checks and streamed byte/hash validation, then queues the
native worker. Source credentials/login/pacing remain unchanged.

### Video Lab analysis windows (2026-11-26)

- Account action `analysis` (match_id, start_s, duration_s <= 600.1) is checked
  before any Hudl request, reuses the open stream for that match or prepares one
  like Stream/clips, then hands off to `_analysis.export_window` on its own thread
  (segment fetches queue on the single account worker; it decrements `_pending`).
- Only covering segments are fetched. Output goes to the helper cache
  `.hudl-account/analysis/<32-hex ticket>/` (sample.mp4 + info.json), never the
  download folder or index. `/analysis/<ticket>/info|video` serve only that.
- Start of every account action resets `analysis_ticket`, so a stale ticket is
  never imported for a new window.

## Reel transitions (spec 1310, owner request 2026-12-15)

- `reel_transitions.py` plans and renders; `assemble_reel(transition=...)` uses it after the usual
  normalisation (the first pass at CRF 10 when a transition is on, since every part is encoded
  twice). Each part becomes a body, each join one piece: `xfade` (fadeblack, fadewhite,
  smoothleft, or a custom diagonal wipe `X + (H - Y) / 2`, B sweeping in left to right) and an
  `amix` crossfade; the stinger plays between two moments with a 0.3 s diagonal wipe in and out
  and a pink-noise whoosh. Next to a card the stinger is a crossfade (cards fade to black).
- Since spec 1850 the chosen style also joins cards (only the stinger keeps the cross-fade there), and dip and flash are a full fade out and
  in with a black or white hold, not `fadeblack`/`fadewhite`: at a quarter of a second those could not be seen. Judge a transition by looking
  at frames of a real reel; "it rendered" is how three invisible ones shipped.
- Veo's `/action` takes 4 MB. The helper's default body limit is 8 KB, which a reel of many moments passes.
- Joins are whole frames (`plan(..., fps)`) and every piece's audio is `apad,atrim` to its video,
  so a long reel does not drift: measured 21 ms audio-over-video on a whole reel, the AAC tail.
- Gotcha: `xfade`'s `P` runs from 1 to 0 across the transition (checked on ffmpeg 9.1).
- Hudl reels with a transition cut each moment with `hudl_exports.cut_from_segments` into a
  folder per match (segment names repeat across matches) instead of the combined export, so
  transitions fall between moments. A straight cut keeps the old path, and the page sends no
  `transition` then, so a helper from before spec 1310 still takes the reel.
- Spec 2100 (29 December 2026), what made reels look home-made:
  - **Frame rate.** A cut clip's `avg_frame_rate` is its frames over a length with part of a frame at each end: 24.3 for 25. Reels took it, so
    a frame was dropped or repeated all through. `_picture` reads `r_frame_rate` and `_standard` allows only rates a camera records at.
  - **Colour.** Chrome records cards in full range, footage is limited. Every part is brought to BT.709 limited and tagged. To check, read
    planar YUV: `format=gray` and `extractplanes` change the range on the way out and give false numbers.
  - **`overlay` darkens film in planar RGB.** With `format=gbrp` and premultiplied alpha it takes about 16 levels off under a layer, clear parts
    too, which shows as upright seams. Use packed `format=rgb`.
  - The stinger's movement is rendered once a reel (`art_arguments`, ffv1 with alpha) and laid over every join; both moments play on beneath it.
    A `.webm` or `.mp4` stinger from a page opened before this still takes the old path.
  - Slide is a cubic ease with blur by speed; dip and flash are eased; sound crosses at equal power.
  - Number the frames by brightness to prove a join repeats or skips none (`test_reel_broadcast.py`).
- The helper's request models forbid unknown fields: a new reel option must be added to
  `ReelSpec` (Hudl) and `VeoAction` (Veo) or the helper answers 400.
