# Hosted runtime security

The public entry point is maintained in `~/Football Memories Gateway`. Its dated security
report records the HTTP/TLS, authentication, network and image review. This app supplies the
per-family backend, web and capture images; the owner's local stack is separate.

Package audits and image audits answer different questions. An npm/pip audit can be clean
while Nginx, system libraries or embedded build tools have advisories. Scan actual running
image IDs, then rescan rebuilt images; rebuilding a tag does not update existing containers.
No image scan proves exploitability or absence of flaws. Keep unfixed findings visible.

Runtime Python/Nginx bases are pinned by digest. Apt installs available security updates at
build time, including packages already present in the base. Pip is removed only after all
dependencies (and, for capture, Chromium) are installed. Running containers do not need it.
Never rebuild/redeploy the owner's local stack as a side effect of hosted maintenance.
Never remove user data volumes, read credentials, or contact Hudl/Veo to smoke-test an image.

## Shared-login diagnostics (2026-11-23)

- Hosted `secret_store()` selects `SealedFileStore`, not the desktop OS Keychain.
  `hudl_companion.create_companion()` stores Hudl/Veo sealed files under `/data/.secrets`
  and their metadata caches alongside them on the persistent capture volume. Browser
  cookies for source sites remain ephemeral; saved passwords and cached matches persist.
- Gateway `forward.web_name(user.id)` selects the same web/capture instance for every
  fully signed-in session belonging to that user. Gateway `UserPermission` confirmations
  also belong to user ID, not to a particular device. Sharing one Football Memories login
  therefore already shares its saved source connections and library.
- To diagnose an empty second-device library, check the URL and displayed account first,
  then `/_portal/api/connections`, `/helper/veo/account` and `/helper/veo/library` in that
  browser. Read cached status only; do not trigger source login/refresh just to diagnose.
  Never print credentials, session headers, signed links or complete library responses.
- Audit sessions/sign-ins against screenshot time before attributing a failure to a browser.
  A separate account's valid session with no service permissions produces the same panel.
  Session/audit IPs are keyed hashes of login-time addresses, not recoverable public IPs or
  browser identities. Since 2026-12-05 (gateway 27fd0c1) the admin page's Manage panel also
  lists each account's real IPs, device and location for 90 days (`user_addresses`); earlier
  addresses were never kept. Existing gateway access logs show proxy peers; edge has no HTTP
  access logger configured. Per-library Nginx logs contain user agents but are lost on
  container replacement. Do not infer an absent source request is a failed source login.
- `fm.connections.hidden` and age/season filters live in browser localStorage. Source
  visibility can differ between devices without the saved account differing.
- Current UI has misleading states: `LibraryPage` shows `HostedConnectionsNote` for
  both pending/failed permission reads and genuinely missing confirmations. `ConnectionsPage`
  similarly renders the permission form when permission data is absent. Hudl/Veo Settings
  always render empty credential inputs; `configured: true` means those are replacement
  fields, not evidence of missing credentials. Both account components describe every
  non-Windows store as Mac Keychain, including the hosted sealed store. These are observed
  code issues; they do not establish the cause of an unobserved device's empty library.

## IP addresses on the admin page (owner request 2026-12-05, gateway 27fd0c1)

- Owner wanted to see which addresses, and where, each account is used from (several people
  sharing an account is fine). Owner chose an outside lookup (ipwho.is, free, no key) over a
  local database, and 90 days' retention.
- Lives entirely in the gateway (`app/addresses.py`, `app/geo.py`, `user_addresses`); the app
  image is unchanged. The gateway reaches ipwho.is only through `geo-filter` (allows that host).
- Noted at sign-in and with the 30-second session note, fully signed-in sessions only. Private
  ranges (a LAN visit) show as "Home or private network" and are never sent.
- iPadOS Safari reports itself as a Mac, so iPads read "Safari on Mac".

## Library updates (spec 340, owner decision 013, 2026-11-20)

- A hosted library never reaches GitHub. The Gateway repo's host updater (launchd, hourly)
  reads `MooreSi/Football-Memories` main, builds each new commit once in its own clone as
  `fm-app-*:hosted-<full commit>`, then moves `:hosted` and the shared crest service to it
  (owner request 2026-11-20), and writes a status file the
  provisioner reads read-only. It takes no commands.
- The page asks the gateway on its own origin: `GET /_portal/api/update`, `POST .../apply`,
  `POST .../auto {enabled}` (CSRF token from `/_portal/api/me`). `HostedUpdateSettings` and
  `HostedUpdateBadge`; the title-bar button shows only when an update is ready and the tick
  box is off.
- A library's version is a provisioner file beside its database password; moving recreates
  only its backend, web and capture containers. The database and volumes stay.
- **Gotcha:** a library still on a build from before this feature has no Update tab, so it
  can only be moved by the admin (done once for all three on 2026-11-20).
- **Check for updates** (owner request 2026-11-20): one button in Update; it becomes "Update
  now" once a newer version is ready. In a hosted library it asks the gateway, whose
  provisioner leaves a note (time only) in the Gateway repo's `updates/requests/check`; the
  updater's launchd job watches that file (WatchPaths) and runs its fixed check. At most one
  note per five minutes. The page waits until the status file's `checked_at` is at or after
  the request time. Checked live 2026-11-20: note to updater run to new `checked_at` in seconds.

## Releasing an app change (owner rule, 28 November 2026)

Do not ask the owner whether to release. Land the change on main, wait for the updater to build
it as `latest`, then move only the admin library (gateway `app.updates._move`). Family libraries
show "update available", or update in the next automatic round if they have auto-update on; do
not move them by hand. Check the admin library is idle (no download or render) before moving it.

## Historical admin-only Library preview (spec 520, superseded by spec 530)
Spec520 used `FM_GROUPED_TOURNAMENTS=1` as an opt-in frontend Docker build argument.
Spec530 releases this presentation by default (1); explicit 0 retains rollback behavior.
Preview deployment uses only full-commit version tags on a feature branch, registers the
version in updater `built` under its normal lock, and moves the admin library explicitly.
Never move updater `latest` or shared :hosted tags for a preview. Pause admin automatic
updates during review (record the previous setting), otherwise the normal update round
would replace this version with latest. Other libraries retain their preferences/images.

## General tournament release (spec 530)
Owner authorizes release to every hosted library, the local app and default GitHub builds.
Use normal main/updater/default-image pipeline, then move all provisioned libraries after
idle source/render checks. Preserve databases/footage and other users' update settings.
Restore admin auto-update to its pre-preview true once public latest equals the release.

## Lab access and preview-safe updates (spec 720)

Lab access belongs to the gateway account, independently of a hosted app image.
`lab_access` rows store separate Player Lab / Video Lab switches. Missing rows retain
admin-on / ordinary-user-off defaults. Only a fully verified admin may change them
in Settings > Advanced; grants never change a user's role or library ownership.
`/me` supplies effective switches only after full sign-in. Video Lab APIs enforce the
switch on every request and continue to bind jobs/labels/artifacts to the caller.
Legacy operator samples remain admin-only; new imported samples carry owner IDs.

The public edge deliberately blocks `/_admin` outside the home network. Granted
users therefore call the matching `/_portal/api/video-analytics` routes, with the
same entitlement/owner/CSRF checks. Since 10 Dec 2026 (owner) the admin's Video Lab
uses the portal route too, so it works away from home: with the admin route, every lab
call got the edge's 403 and the page read it as "worker unavailable". Admin Settings
(where analysis runs, models, the MacBook status at `/_admin/api/video-nodes`) stay
home-network only; away, the Video Lab's MacBook light says "home network only" in a
neutral colour. Never open the admin console at the edge as a workaround for lab access.

The updater records full Git ancestry for its latest release, resolving shallow
history first; the provisioner passes the validated hashes to the gateway. Manual,
automatic and admin batch updates protect divergent/ahead previews. Existing
unversioned libraries retain the earlier update behavior. Legacy status files
without ancestry retain compatibility: **seed ancestry under the updater lock
before deploying this gateway/provisioner change**; do not assume inequality proves
an upgrade. App Update explains a protected build instead of offering a rollback.
Admin batch updates touch only approved/running libraries and preserve update
preferences. It uses the existing container-restart mechanism: select an idle time
(no downloads/renders); there is no new live busy-job admission guard.

## New-match emails from each family's own Refresh (owner requests 2026-11-27, 2026-12-01)

Until 2026-12-01 the gateway (`app/match_watch.py`, Gateway repo docs/EMAIL.md) asked every
hosted library, admin included, to Refresh from Hudl every three hours
(`POST /helper/account/action {"action":"refresh"}`). The owner stopped it because it was causing
Hudl account restrictions (D-064, gateway c685424). Now, every ten minutes, the gateway reads
`GET /helper/account`. When `catalogue_checked_at` (the family's own last Refresh) is newer than
its last read, or a refused email is still owed, it reads `GET /helper/library`; neither call
reaches Hudl. The helper contract it relies on: `/account` keys `configured`, `busy`,
`syncing`, `catalogue_checked_at`; `/library` items `id`, `title`, `age_group`/`age_groups`,
`season_label`. Changing those breaks new-match emails silently. `users.hudl_checked_at` is
unused; on 2026-12-01 it was set to 2100-01-01 on the live rows to pause the old image before the
release.

## The Claude key and the commentary service (spec 1560, 24 December 2026)

Hosted backends have no internet, so one shared `commentary` container (this backend's image, `python -m app.commentary_service`, port
8300) writes for every library. It reads the key from the gateway's `secrets/anthropic_api_key` (empty means off, read on each
request, so no restart is needed). The admin saves that key in Settings > Advanced: the gateway writes the same file in place
(spec 1580, decision 039); a new file put in its place would reach neither container. The service calls Claude, and its only way out is `commentary-filter` (api.anthropic.com). The provisioner joins it to each
library's crest network as `commentary`. It counts 30 a day (UTC) in its own volume. The 8765 app calls Claude itself with
`data/secrets/anthropic_api_key` and its own count. Neither ever logs the facts, the answer or the key.
Since spec 1590 it keeps each answer, in codes, under `/commentary/shared` and gives it to every library with the same match
(`commentary_share.py`); that costs nothing and is not counted. Raise `STYLE` in `commentary_writer.py` when the instructions change, or
libraries keep being given ones in the old style. `POST /commentary` (no sharing) stays until every library is past that version.

## The player numbers service (spec 1890, 28 December 2026)

`player-numbers` (gateway repo `compose.player-numbers.yaml`; this backend's image, `python -m app.player_numbers_service`) works out each
published match's player numbers once, so My Player does not. It has no network. It meets the gateway in `<runtime>/player-numbers/`:
`wanted/<match>.json` is what to count, with a key of everything the counts depend on, `<match>.json` the answer. The gateway mounts the
analysis folders at `/analytics` and `/analytics-archive`, and so must this container: the requests name files by path. The updater moves it
to each new build after the crest service. To count a match again, delete its answer. It runs Playwright's own Node on
`app/player_numbers/numbers.mjs`; a new bundle makes it count every match again by itself. A failed match waits ten minutes.

## Asking for an analysis (spec 1940, 28 December 2026)

- `/_portal/api/analysis-requests`: the match is looked up in the family's own library by the gateway; the id in the browser's request is
  only a question. One list for everybody in `<runtime>/analysis-requests.json`, under a file lock.
- The admin's part is under `/_portal/.../all`, not `/_admin`: the public edge refuses `/_admin` away from home, and the Video Lab works there.

## The home-screen app (spec 1950, 28 December 2026)

- The manifest link has `crossorigin="use-credentials"`: without the cookie the sign-in page answers for it and the app cannot install.
- No service worker, on purpose: a kept copy could serve an old version after an update.
