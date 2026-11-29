# 920: Hudl analysis windows use the extra-wide angle when a match has one

**Status:** Part 1 shipped 2026-11-29 (de25248, released). Part 2 built 2026-11-29; release recorded in HANDOFF
**Sensitive:** YES: Hudl requests (which served playlist the helper takes, plus one click in
Hudl's own player). `/safe-change` governs.

## What is wrong or missing today
The helper takes the first HLS master Hudl's player loads, which is the default angle. On a
Focus-recorded match that is "Tactical", which pans and zooms hard. Such matches also offer
"ExtraWideTactical": 1920x1080, a much wider view from the same high camera that pans a little
and does not zoom. That is better input for camera tracking and the stitched pitch. On the
owner's account, 1 of 296 matches has it today (U10 v Fulham (A), 26 Apr 2026); see the
connectors README, "Hudl angles". Owner request 2026-11-29: "capture the ExtraWideTactical
angle for matches where this is available for improved game tracking".

## What changes
- **Video Lab analysis windows.** When the player shows its "Switch Angle" control and
  offers ExtraWideTactical, the helper opens the control and picks that angle. It then cuts
  the window from the master that loads after the switch.
  - info.json gains `"angle"` (`"ExtraWideTactical"` or null). The gateway's ClipInfo ignores
    unknown keys.
  - The done message names the angle.
- **If no new master loads within 30 s of the click,** the window uses the default angle and
  the message says so.
- **Every stream preparation records whether the player showed the control.** This is a DOM
  read with no click.
- **Reuse rule for analysis.** An analysis reuses the open stream for its match unless that
  stream's player offered the control and the wide angle was not yet tried. In that case it
  prepares the match once with the wide angle.
- **A wide-angle stream is never handed to the in-app player** (`stream_url` is cleared), and
  never reused by moment or batch exports: they prepare the default angle again. If someone is
  watching that same match in the app when its wide window starts, their playback stream ends,
  as it already does today when a window of a different match starts.

## What must NOT change
- In-app playback, moment and batch exports, full-match downloads (name, quality, "already
  downloaded") and the tag sweep keep the default angle and get no extra clicks (golden rule 5).
- An analysis of a single-angle match makes exactly today's requests. In particular,
  `test_analysis_window_fetches_only_its_segments_and_publishes_a_verified_ticket` passes
  unmodified.
- Pacing: one click in the normal player and Hudl's own playlist load, with no retries. If
  Hudl refuses (401/403/429), everything stops at once, as today.
- Video Lab's Hudl list (U11 2026/27, owner request 2026-11-26), the gateway and the worker.

## Non-goals
- No full-match download of the wide angle, no angle picker, and no "wide angle" badge in lists.
- Part 1 did not add the U10 Fulham match to Video Lab's list; part 2 does (owner decision 024).
- Not "Panoramic": no match on the account has one.

## Open questions (and the provisional default in use)
- [Owner decision 024](../../owner-decisions/024-wide-angle-matches-in-video-lab.md): should
  Video Lab list Hudl matches that have the wide angle outside U11 2026/27? Provisional: no;
  the list is unchanged.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| Wide window on a multi-angle match | Segments come only from the post-switch master; info `angle` is ExtraWideTactical; `stream_url` is not the wide stream | Without the switch, the fetched URLs are the default master's (seen red) |
| Single-angle match | No click; default master; `angle` null | The existing reuse test still makes no page load |
| Open default stream whose player offered the control | The analysis prepares again, once, with the wide angle | |
| Moment export after a wide window | Prepares the default angle again; never cuts from the wide stream | |
| Offered but no new master in time | Default master is used; the message says the wide angle did not load | |
| Refusal during the switch | `HudlBlocked`, nothing saved | |

## Part 2: list wide-angle matches in Video Lab (owner decision 024, answered "Yes, add them")
- **During a catalogue refresh**, a separate reader (`library_angles`) takes each `VideoItem`'s
  non-deleted `mediaStreams` names from the library listing. That listing is already loaded on
  the team library pages, so no new request is needed. `library_matches` is unchanged, as its
  test pins it to id, title and url.
- **The catalogue keeps `angles`** only as a list of up to 8 short names (letters, digits and
  spaces). `/library` passes it through as part of the item.
- **The Video Lab picker** adds a "Hudl · extra-wide angle" group for matches whose angles
  include ExtraWideTactical and that are not already in the U11 2026/27 group.
- **What must not change:** the U11 2026/27 group, the request pacing, and catalogues saved before
  this change (no `angles` key means no wide group entry). The catalogue gets angles at the next
  refresh: Refresh in Connections, or automatically when the list is over 6 hours old.

| Test | Asserts | Negative control |
|---|---|---|
| Refresh with a library listing | Catalogue items carry each match's non-deleted angle names; no URL or path | Without the reader, no `angles` (seen red) |
| Catalogue cleaning | Malformed angle lists are dropped; valid names kept | |
| Picker | Wide-angle match outside U11 2026/27 listed in its own group; single-angle U12 not; U11 wide match only in the U11 group | |

## Real-account check
One 1-minute window of the Fulham match through the new code, in a throwaway output folder:
one sign-in, the Switch Angle click, and that window's segments only. Then check the frames
are the wide view. Asked for by the owner in this session.

## Verification (filled in when shipped)
- [x] suite green: backend 937 passed (SQLite) and 937 passed (Postgres 17, throwaway
  container); ruff, format and mypy clean; alembic no drift; frontend 1327 passed, typecheck and
  build (frontend unchanged). There are 9 new tests in `tests/connectors/test_hudl_wide_angle.py`.
  - Eight were seen failing for the missing behaviour.
  - The moment-export test passed before the change by construction. Its negative control
    (the old reuse check put back) went red with `{'wide'} != {'default'}`.
  - The re-signed-playlist test was added after the first real run raised the question, and was
    seen failing before the path comparison.
  - `test_prepared_stream_playlist_contains_only_local_opaque_resources` (a stream prepared with
    no page) failed on the first version. The code was fixed (`offers_switch` with no page is
    False); the test was not changed.
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten (both real
  windows went to a throwaway folder; the real catalogue was read through a read-only wrapper)
- [x] real-account check: done by the agent on the owner's request, 2026-11-29. Two windows of
  the Fulham match: 60 s at 10:00 and 30 s at 15:00. Both came back as ExtraWideTactical, from
  master path `6bbf67cb` (connectors README, "Hudl angles"). The scratch footage was deleted.
- [x] part 2: backend 941 passed (SQLite) and 941 passed (Postgres); ruff, format and mypy clean;
  alembic no drift; frontend 1328 passed, typecheck and build.
  - 4 backend tests: 3 seen failing for the missing angles, plus the no-address guard, whose
    negative control (raw stream entries kept) went red. 1 picker test, seen failing.
  - Not checked in a browser: the Video Lab harness needs a stand-in for the gateway's admin
    sign-in, and the change is one more option group in the existing select, covered by a
    component test of the real picker.
  - Not checked against the real account: part 2 reads the listing the refresh already loads.
