# Spec 1170: admin library downloads on the network share

Owner request, 8 December 2026: "i can set where downloaded files are stored outside of the
container [on 8765's Settings > Storage], i need the ability to do this for the admin account so
i can use my network share to store the games, and clips etc. once i have the ability to change
the stored location the admin account should list all of the downloaded files in downloaded like
it does with this version. Video lab remains the same and no change as i need fast local access."

## What exists

- The owner's app (8765) saves to `/Volumes/SMB_Share/Football` (TrueNAS SMB on the Mac), picked
  in Finder through the desktop helper. 63 downloads are indexed there.
- The admin's hosted library runs in containers. Its helper saves to the `inbox` Docker volume
  (`/data/inbox`, 7.7 GB: games, reels). Its Video Lab files are `.hudl-account/analysis` and
  `.veo-account/analysis` on the `capture` volume (11 GB). The hosted page had no folder setting:
  there is no Finder in a container, and a web request must never choose a host folder.

## Design

- **Gateway (provisioner):** one host folder (`FM_SHARE_HOST_PATH`) bind-mounted at
  `/data/share` into one library's capture container (`FM_SHARE_OWNER`, the admin's user id).
  Host settings only. A share that is not mounted: the container runs without it, the page warns.
- **Helper:** in a hosted library with `FM_SHARE_FOLDER`, `POST /downloads/folder` accepts
  `share` and `reset` only (no picker). `GET /downloads` adds `share` and `saved_unavailable`.
  The storage limit does not count the owner's share. Delete on the share moves the file to a
  `Football Memories Trash` folder on the share (a rename into the container's Trash would cross
  drives and fail).
- **Shared download list:** a chosen (non-default) folder keeps `.football-memories-downloads.json`.
  Every install saving there adds its downloads and reads the others', so the admin's
  Downloaded screen lists what the owner's app downloaded. Each helper copies its earlier
  downloads in when it starts or the folder changes. Entries pointing outside the folder or
  shaped wrongly are ignored; a failure to read or write it never fails a download.
- **Page:** hosted Settings > Storage shows "Downloaded files" with Library storage / Network
  share, only in a library that has a share. Video Lab is unchanged.

## Not changed

- Existing admin downloads in the `inbox` volume stay there (golden rule 4); after switching
  they are no longer listed on Downloaded. Copying them to the share is the owner's call.
- The hosted backend still imports only from its own `/inbox`, as the owner's app imports only
  from its default folder.
- Family libraries: no share, nothing visible changes.

## Reconnects by itself (28 December 2026)

Owner: "Add auto reconnect". A small job on the Mac connects the share again within about a minute and puts the admin's library back
on it once nothing is downloading, exporting or being watched. Code, tests and how to stop it: gateway repo, `updater/app/share_keeper.py`
and its `docs/HANDOFF.md`.
