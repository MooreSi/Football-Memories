"""Local desktop helper: normal interactive login, observe, download, verify.

Run on the user's desktop, not inside Docker. Auth stays in an incognito browser
context. No storage-state, cookies, headers, response dumps or traces are saved.
"""

from __future__ import annotations

import contextlib
import re
import secrets
import shutil
import tempfile
import threading
import time
from collections.abc import Callable
from dataclasses import replace
from pathlib import Path
from typing import Any, cast
from urllib.parse import urlsplit

from playwright.sync_api import Response, sync_playwright

from app.connectors.browser_launch import HOSTED_CHECK, HOSTED_STOPS, hosted, launch
from app.connectors.hudl_batch import CardStore
from app.connectors.hudl_capture import (
    CaptureError,
    capture_hls,
    label_census,
    master_playlist,
    media_url,
    parse_manifest,
    save_capture,
)
from app.connectors.hudl_index import DownloadIndex
from app.connectors.hudl_media import MediaLibrary, sync_downloads
from app.connectors.hudl_metadata import MatchCache, capture_key, optional_moments

from . import _analysis, _angles, _batch, _scratch, _tags
from ._capture import (
    LOGIN_URL,
    UNAVAILABLE_RETRY_S,
    HudlBlocked,
    Observation,
    authenticate,
    fetch_media,
    sign_in_stop,
)
from ._timing import recorded_duration

# Segments of the open stream kept in memory, newest last. Apple's players ask for the same
# segment many times (byte ranges, cancels on a slow reply: one segment 46 times in a minute on
# 30 Nov 2026); each ask was a new Hudl fetch queued on the one worker. Kept: one Hudl request per
# recent segment, never more. About 3-8 MB a segment at the highest quality.
SEGMENT_MEMORY = 12
MP4_BOXES = {b"ftyp", b"styp", b"moof", b"moov", b"sidx", b"emsg", b"prft"}


def segment_type(body: bytes) -> str:
    """What a stream segment is, from its first bytes. The local segment addresses carry no
    extension, so Apple's players need it said: hls.js sniffs the bytes, Safari and iOS do not."""
    if body[4:8] in MP4_BOXES:
        return "video/mp4"
    if body[:1] == b"\x47" and (len(body) <= 188 or body[188:189] == b"\x47"):
        return "video/mp2t"
    return "application/octet-stream"


class BrowserConnection:
    """One worker owns one ephemeral session. Remote URLs never leave this worker."""

    def __init__(self, loader: Callable[[], Any], catalogue: Any, output: Path) -> None:
        import threading
        from concurrent.futures import ThreadPoolExecutor

        self.loader = loader
        self.catalogue = catalogue
        self.output = output
        # Fixed at startup: the companion serves /analysis/{ticket} from here, whatever
        # download folder the owner chooses later (self.output follows that choice).
        self.cache = output.parent / ".hudl-account"
        self.details = MatchCache(output.parent / ".hudl-account" / "details")
        self.index = DownloadIndex(output.parent / ".hudl-account" / "downloads-index.json")
        self.cards = CardStore(output.parent / ".hudl-account" / "reel-cards")
        self.media = MediaLibrary(output.parent / ".hudl-account")
        self.index.on_record = lambda: (
            self.media.enabled
            and sync_downloads(
                self.media, self.index, self.output, self.catalogue.items(), self.details
            )
        )
        self._thumbnails: dict[str, str] = {}
        self._libraries: set[str] = set()
        self._teams: dict[str, dict[str, str]] = {}
        self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="hudl-account")
        self._lock = threading.Lock()
        self._pending = 0
        self._syncing = False
        self._tag_age: str | None = None
        self._cancel_sync = threading.Event()
        self._visible_next = False
        self._visible_session = False
        self._progress: dict[str, Any] | None = None
        self._stream_match = ""
        self._stream_playlist = ""
        # Spec 920: the open stream's angle when it is not the player's default, whether its
        # player offered Switch Angle before the wide angle was tried, and a note for Video Lab.
        self._stream_angle: str | None = None
        self._wide_untried = False
        self._angle_note: str | None = None
        self._progress_start = 0.0
        self._steps = 1
        self._browser: Any = None
        self._playwright: Any = None
        self._context: Any = None
        self._page: Any = None
        self._page_crashed = False
        self._assets: dict[str, str] = {}
        self._observed_matches: dict[str, dict[str, str]] = {}
        self._angles: dict[str, list[str]] = {}  # spec 920 part 2: from the library listing
        self._library_failure: str | None = None
        self._playlist = b""
        self._master = b""
        self._stream_id = ""
        self._segments: dict[tuple[str, str], bytes] = {}
        self._segments_lock = threading.Lock()
        self._state: dict[str, Any] = {
            "state": "idle",
            "message": "Save your Hudl account, then Test to find matches.",
            "stream_url": None,
            "filename": None,
        }
        # Owner report 2026-12-16: a reel that failed or was cut short by a restart says so.
        self._state.update(_scratch.restored(self.cache) or {})

    def status(self) -> dict[str, Any]:
        with self._lock:
            return {
                **self._state,
                "busy": self._pending > 0,
                "syncing": self._syncing,
                "tag_age_group": self._tag_age,
                "progress": dict(self._progress) if self._progress else None,
                "matches": self.catalogue.items(),
                "session_active": self._context is not None and not self._session_lost(),
            }

    def _set_progress(self, label: str, step: int, done: float, total: float) -> None:
        """Step fraction plus a time-left estimate from this step's own pace."""
        now = time.monotonic()
        with self._lock:
            if not self._progress or self._progress["label"] != label:
                self._progress_start = now
            elapsed = now - self._progress_start
            self._progress = {
                "label": label,
                "step": step,
                "steps": self._steps,
                "done": done,
                "total": total,
                "fraction": done / total if total else 0.0,
                "eta_s": round(elapsed / done * (total - done), 1) if done else None,
            }

    def report(self, state: str, message: str) -> None:
        with self._lock:
            self._state.update(state=state, message=message)

    def start(
        self,
        action: str,
        identity: str | None = None,
        moment_ids: list[str] | None = None,
        *,
        combined: bool = False,
        age_group: str | None = None,
        window: dict[str, Any] | None = None,
    ) -> None:
        with self._lock:
            # A background tag sync yields to one user action; nothing else queues.
            if self._pending and not (
                self._syncing
                and self._pending == 1
                and (action != "sync_tags" or age_group is not None)
            ):
                raise CaptureError("A Hudl operation is already running.")
            if self._syncing:
                self._cancel_sync.set()
            if age_group is not None:
                self._tag_age = age_group
            self._pending += 1
            if action == "sync_tags":
                self._syncing = True
                self._cancel_sync.clear()
                self._state.update(state="syncing", message="Indexing tags for your matches…")
                self._executor.submit(self._perform, action, identity, moment_ids, combined)
                return
            completed = (
                self._state.get("filename")
                if action == "stream" and self._state.get("match_id") == identity
                else None
            )
            # A moment export of the match being watched keeps its stream playing.
            keep = action in {"clips", "analysis"} and self._state.get("match_id") == identity
            self._state.update(
                state="working",
                message={"clips": "Preparing moments…", "analysis": "Preparing analysis clip…"}.get(
                    action, "Opening Hudl…"
                ),
                analysis_ticket=None,
                stream_url=self._state.get("stream_url") if keep else None,
                filename=completed,
                download_name=self._state.get("download_name") if completed else None,
                download_kind=self._state.get("download_kind") if completed else None,
                match_id=identity,
            )
        self._executor.submit(self._perform, action, identity, moment_ids, combined, window)

    # Batch exports and reels live in _batch.py, the paced sweep in _tags.py (split at
    # the 800-line ceiling, rule 70). These stay as methods so callers, the worker and
    # tests keep using the connection as before.
    def start_batch(
        self,
        items: list[dict[str, Any]],
        *,
        combined: bool = False,
        reel: dict[str, Any] | None = None,
    ) -> None:
        _batch.start_batch(self, items, combined=combined, reel=reel)

    def _pause(self) -> None:
        _batch._pause(self)

    def _fetcher(self, stream: str) -> Callable[[int], bytes]:
        return _batch._fetcher(self, stream)

    def _reporter(self, label: str, step: int) -> Callable[[int, int], None]:
        return _batch._reporter(self, label, step)

    def _run_batch(
        self, items: list[dict[str, Any]], combined: bool, reel: dict[str, Any] | None
    ) -> None:
        _batch._run_batch(self, items, combined, reel)

    def _queue_sync(self) -> None:
        _tags._queue_sync(self)

    def _sync_tags(self) -> None:
        _tags._sync_tags(self)

    def close(self) -> None:
        def finish() -> None:
            self._close()
            if self._playwright is not None:
                self._playwright.stop()
                self._playwright = None

        self._executor.submit(finish)
        self._executor.shutdown(wait=False)

    def reset(self) -> None:
        # Call only while idle. Clearing account metadata prevents account switching
        # from exposing another account's catalogue or active proxy resources.
        self.catalogue.replace([])
        with self._lock:
            self._state.update(
                state="idle",
                stream_url=None,
                filename=None,
                message="Credentials saved. Select Test to connect.",
            )
        self._executor.submit(self._close)

    def forget(self) -> None:
        """Owner request 2026-11-20: Disconnect forgets the account. The session closes and
        the cached match list and per-match tags and posters are removed. Downloads, the
        download index, the folder setting and reel cards stay. A background tag sweep is
        stopped first; any other Hudl work must finish."""
        deadline = time.monotonic() + 60
        while True:
            with self._lock:
                if not self._pending:
                    self._pending = 1
                    break
                sweeping = self._syncing and self._pending == 1
                if sweeping:
                    self._cancel_sync.set()
            if not sweeping or time.monotonic() > deadline:
                raise CaptureError("Wait for the Hudl operation to finish, then disconnect.")
            time.sleep(0.2)
        try:
            self._executor.submit(self._close).result(timeout=60)
            self.catalogue.path.unlink(missing_ok=True)
            shutil.rmtree(self.details.directory, ignore_errors=True)
            with self._lock:
                self._tag_age = None
                self._state.update(
                    state="idle",
                    stream_url=None,
                    filename=None,
                    match_id=None,
                    message="Disconnected. The saved Hudl account and its cached matches "
                    "were removed; your downloads are kept.",
                )
        finally:
            with self._lock:
                self._pending -= 1

    def _close(self) -> None:
        if self._browser:
            # It may already have been closed by the owner; never log browser errors.
            with contextlib.suppress(Exception):
                self._browser.close()
        self._browser = self._context = self._page = None
        self._page_crashed = False
        self._assets.clear()
        self._forget_segments()
        self._stream_id = ""
        self._stream_match = ""
        self._stream_playlist = ""
        self._stream_angle = self._angle_note = None
        self._wide_untried = False
        self._observed_matches.clear()
        self._angles.clear()
        self._thumbnails.clear()
        self._libraries.clear()
        self._teams.clear()
        self._library_failure = None
        self._playlist = b""
        self._master = b""

    def _login(self) -> None:
        if self._playwright is None:
            self._playwright = sync_playwright().start()
        if self._visible_session and self._signed_in():
            # The owner completed Hudl's own verification in the visible window.
            self._visible_session = False
            return
        self._close()
        # Owner choice (D-022): headless, no window. Chrome reports itself as
        # HeadlessChrome; never disguise it. Any hidden failure falls back to a
        # visible window on the next attempt, never a hidden retry.
        visible = self._visible_next
        self._visible_next = False
        self._browser = launch(self._playwright, visible=visible)
        self._context = self._browser.new_context()
        self._page = self._context.new_page()
        self._page.on("response", self._library_response)
        self._page.on("crash", self._on_page_crash)
        self.report("login", "Signing into Hudl using this Mac's Keychain.")
        self._page.goto(LOGIN_URL, wait_until="domcontentloaded")
        if visible:
            self._page.bring_to_front()
        credentials = self.loader()
        try:
            authenticate(self._page, credentials)
        except Exception as error:
            if visible:
                # Verification, CAPTCHA or terms are the owner's to complete, never automated.
                self._visible_session = True
                self._visible_next = True
                raise HudlBlocked(
                    "Hudl asked for verification or terms. The Hudl window is open: complete "
                    "it there, then select Test again."
                ) from error
            # Read what Hudl showed while the page is still open (structure only, never a
            # value), so the message says what to fix. Still one attempt: no retry.
            stop = "unknown"
            if hosted():
                with contextlib.suppress(Exception):
                    stop = sign_in_stop(self._page)
            self._close()
            if hosted():
                # A hosted library has no window to fall back to (phase 2, task 020).
                raise HudlBlocked(HOSTED_STOPS.get(stop, HOSTED_CHECK)) from error
            self._visible_next = True
            raise HudlBlocked(
                "Hudl sign-in did not finish in the hidden browser. Select Test again to sign "
                "in with a visible Hudl window."
            ) from error
        finally:
            del credentials

    def _on_page_crash(self, _page: Any) -> None:
        # A killed renderer (e.g. out of memory) is no session: the next Refresh signs in
        # once, exactly as it does with no session. Never a retry of its own.
        self._page_crashed = True

    def _session_lost(self) -> bool:
        """A crashed tab or a dead browser (the kernel killed Chromium for memory, owner report
        2026-11-19) is no session. The next Refresh signs in once, as with no session."""
        if self._page_crashed:
            return True
        if self._browser is None:
            return False
        try:
            return not self._browser.is_connected()
        except Exception:
            return True

    def _park(self) -> None:
        """Leave the hidden page blank between operations so an open match page does not
        hold memory and CPU (owner report 2026-11-19). Cookies stay in the context. A
        visible window is the owner's, possibly mid-verification: never navigate it."""
        if self._page is None or self._visible_session or self._session_lost():
            return
        with contextlib.suppress(Exception):
            self._page.goto("about:blank")

    def _signed_in(self) -> bool:
        try:
            address = urlsplit(self._page.url)
        except Exception:
            return False
        return address.hostname in {"www.hudl.com", "app.hudl.com"} and address.path not in {
            "/login",
            "/app/users/oidc/callback",
        }

    def _library_response(self, response: Response) -> None:
        from app.connectors.hudl_account import library_angles, library_matches

        parsed = urlsplit(response.url)
        if not (parsed.hostname or "").endswith(".hudl.com") or "graphql" not in parsed.path:
            return
        if response.status in {401, 403, 429}:
            self._library_failure = "Hudl requires sign-in, verification or a rate-limit pause."
            return
        if response.status != 200:
            return
        try:
            payload = response.json()
            if isinstance(payload, dict):
                for match in library_matches(payload):
                    self._observed_matches[match["id"]] = match
                self._angles.update(library_angles(payload))
                for edge in (payload.get("data") or {}).get("library", {}).get("edges", []):
                    node = edge.get("node") or {}
                    if node.get("id") in self._observed_matches and isinstance(
                        node.get("thumbnailUri"), str
                    ):
                        self._thumbnails[node["id"]] = media_url(node["thumbnailUri"])
        except Exception:
            return  # Ignore cancelled speculative response bodies.

    def _links(self) -> list[dict[str, str]]:
        return cast(
            list[dict[str, str]],
            self._page.locator("a[href]").evaluate_all(
                "elements => elements.map(a => ({href:a.href, "
                "text:(a.innerText || a.getAttribute('aria-label') || a.title || '').trim()}))"
            ),
        )

    def _team_links(self) -> list[dict[str, str]]:
        links = self._links()
        if not any(
            "/ui/webnav/context/team/" in link["href"] and link["text"].strip() for link in links
        ):
            selector = self._page.locator("a[href]").filter(
                has_text=re.compile(r"^\s*\d+\.\s+.*\bU\d+\b", re.I)
            )
            if selector.count() and selector.first.is_visible():
                selector.first.click()
                self._page.wait_for_timeout(300)
                links = self._links()
        return links

    def _discover(self, refresh: bool = False) -> None:
        from app.connectors.hudl_account import extract_matches, team_libraries

        if self._session_lost():
            self._close()
        if not refresh or self._context is None or not self._libraries:
            self._login()
        self.report("discovering", "Reading accessible matches from your Hudl team libraries.")
        self._page.wait_for_timeout(1500)
        links = self._team_links()
        library_pattern = r"https://(?:app|www)\.hudl\.com/watch/team/([0-9]+)/analyze/?"
        if re.fullmatch(library_pattern, self._page.url):
            self._libraries.add(self._page.url)
        for team in team_libraries(links):
            self._teams[team["team_id"]] = team
        libraries = sorted(
            self._libraries
            | {item["href"] for item in links if re.fullmatch(library_pattern, item["href"])}
        )
        prepared: str | None = None
        if libraries and not self._teams and not re.fullmatch(library_pattern, self._page.url):
            self._observed_matches.clear()
            prepared = libraries[0]
            self._page.goto(prepared, wait_until="domcontentloaded")
            self._page.wait_for_timeout(1500)
            for team in team_libraries(self._team_links()):
                self._teams[team["team_id"]] = team
        libraries = [
            url
            for url in libraries
            if cast(re.Match[str], re.fullmatch(library_pattern, url)).group(1) not in self._teams
        ]
        libraries += [team["url"] for team in self._teams.values()]
        libraries = libraries[:20]
        if not libraries:
            library = self._page.get_by_role("link", name=re.compile(r"^(Video|Library)$", re.I))
            if library.count():
                library.first.click()
                self._page.wait_for_timeout(1500)
                for team in team_libraries(self._team_links()):
                    self._teams[team["team_id"]] = team
                libraries = [team["url"] for team in self._teams.values()][:20]
        matches: list[dict[str, Any]] = []
        self._thumbnails.clear()
        addresses: list[str | None] = list(libraries) if libraries else [None]
        for address in addresses:
            if prepared is None or address != prepared:
                self._observed_matches.clear()
                if address:
                    fragment_only = (
                        "#" in self._page.url and self._page.url.split("#", 1)[0] == address
                    )
                    self._page.goto(address, wait_until="domcontentloaded")
                    if fragment_only:
                        self._page.reload(wait_until="domcontentloaded")
            current_team = next((t for t in self._teams.values() if t["url"] == address), None)
            links = []
            unchanged = 0
            previous = 0
            for step in range(60):
                self._page.wait_for_timeout(800)
                if self._library_failure:
                    raise CaptureError(self._library_failure)
                if re.fullmatch(library_pattern, self._page.url):
                    links.extend(self._links())
                count = len(extract_matches(links)) + len(self._observed_matches)
                unchanged = unchanged + 1 if count == previous else 0
                previous = count
                if unchanged >= 4 and (count > 0 or step >= 14):
                    break
                viewport = self._page.viewport_size or {"width": 1280, "height": 720}
                self._page.mouse.move(viewport["width"] * 0.7, viewport["height"] * 0.7)
                self._page.mouse.wheel(0, 850)
            on_library = re.fullmatch(library_pattern, self._page.url)
            if current_team and (not on_library or on_library.group(1) != current_team["team_id"]):
                raise CaptureError(
                    "Hudl did not open the selected team library. Cached matches preserved."
                )
            if on_library:
                self._libraries.add(self._page.url)
            metadata = [
                {"href": item["url"], "text": item["title"]}
                for item in self._observed_matches.values()
            ]
            found = extract_matches(metadata + (links if on_library else []))
            if not found:
                raise CaptureError(
                    "Login completed, but no match links were found. Open your Video library "
                    "in the Hudl window, then Refresh matches."
                )
            matches.extend(
                {
                    **item,
                    **({"age_groups": [current_team["age_group"]]} if current_team else {}),
                    **({"angles": self._angles[item["id"]]} if item["id"] in self._angles else {}),
                }
                for item in found
            )
        self.catalogue.replace(matches)
        for item in self.catalogue.items():
            address = self._thumbnails.get(item["id"])
            if address and not self.details.path(item["id"], ".image").exists():
                self.report("discovering", "Caching match thumbnails…")
                self.details.image(item["id"], fetch_media(self._context, address))
        self.report("ready", f"Connected. Cached {len(self.catalogue.items())} available matches.")

    def _observe(self, identity: str, need_tags: bool) -> Observation:
        match = self.catalogue.find(identity)
        if self._session_lost():
            self._close()
        if self._context is None:
            self._login()
        observation = Observation(identity)
        self._page.on("response", observation.response)
        try:
            self._page.goto(match["url"] + "/explore/sportscode", wait_until="domcontentloaded")
            deadline = time.monotonic() + 90
            settled, count = time.monotonic(), 0
            while time.monotonic() < deadline:
                self._page.wait_for_timeout(500)
                if observation.failure:
                    raise (HudlBlocked if observation.blocked else CaptureError)(
                        observation.failure
                    )
                if len(observation.payloads) != count:
                    count, settled = len(observation.payloads), time.monotonic()
                if (
                    observation.manifests
                    and time.monotonic() - settled >= 3
                    and (
                        observation.payloads or (not need_tags and time.monotonic() > deadline - 80)
                    )
                ):
                    break
            if not observation.manifests or (need_tags and not observation.payloads):
                raise CaptureError(
                    "This match's playback or tags did not load. Test the connection again."
                )
            pause = self._page.get_by_title("Pause", exact=True)
            if pause.count() == 1:
                pause.click()
            return observation
        finally:
            self._page.remove_listener("response", observation.response)

    def _prepare_stream(self, identity: str, angle: str | None = None) -> None:
        """`angle` is only `_angles.WIDE`, asked for by Video Lab windows (spec 920)."""
        observation = self._observe(identity, False)
        manifest = self._media_manifest(observation)
        if isinstance(observation.payloads, list) and observation.payloads:
            duration = recorded_duration(
                observation.manifests,
                self._page.locator("video").first.evaluate("element => element.duration"),
                lambda address: fetch_media(self._context, address),
            )
            moments, tag_status = optional_moments(observation.payloads, identity, duration)
            self.details.write(
                identity,
                {
                    "duration_s": duration,
                    "tag_status": tag_status,
                    "moments": [
                        {
                            "id": m.source_event_id,
                            "time_s": m.time_s,
                            "duration_s": m.duration_s,
                            "category": m.category,
                            **({"actions": list(m.actions)} if m.actions else {}),
                        }
                        for m in moments
                    ],
                },
            )
        default, switch = manifest, _angles.offers_switch(self._page)
        self._stream_angle = self._angle_note = None
        if angle and switch:
            wide = _angles.wide_observation(self._page, identity, observation.manifests)
            if wide is not None and wide.manifests:
                manifest, self._stream_angle = self._media_manifest(wide), angle
            elif wide is not None:
                self._angle_note = "Hudl's extra-wide angle did not load, so its default was used."
        self._wide_untried = switch and not angle
        self._forget_segments()
        self._stream_id = secrets.token_urlsafe(24)
        self._stream_match = identity
        self._stream_playlist = manifest.local_playlist
        self._assets = {str(index): url for index, url in enumerate(manifest.resources)}
        playlist = manifest.local_playlist
        for index in range(len(manifest.resources)):
            playlist = playlist.replace(f"asset-{index}.bin", f"/stream/{self._stream_id}/{index}")
        self._playlist = playlist.encode()
        self._master = master_playlist(manifest, "media.m3u8")
        self._poster(identity, default)
        with self._lock:
            # A wide-angle stream serves only its Video Lab window, never the in-app player.
            self._state["stream_url"] = (
                None
                if self._stream_angle
                else f"http://127.0.0.1:8766/stream/{self._stream_id}/playlist.m3u8"
            )
        self.report("ready", "Stream ready. Playback uses your active Hudl connection.")

    def _default_stream_open(self, identity: str) -> bool:
        """Playback and exports reuse only the player's default angle."""
        return self._stream_match == identity and bool(self._stream_id) and not self._stream_angle

    def _media_manifest(self, observation: Observation) -> Any:
        address, chosen = observation.master(65536), None
        for _ in range(3):
            manifest = parse_manifest(
                fetch_media(self._context, address).decode(), address, max_height=65536
            )
            if manifest.variant_url is None:
                if chosen is None:
                    return manifest
                # The master's description of this rendition goes with it (master_playlist).
                return replace(
                    manifest,
                    height=chosen.height,
                    bandwidth=chosen.bandwidth,
                    codecs=chosen.codecs,
                    resolution=chosen.resolution,
                )
            address, chosen = manifest.variant_url, manifest
        raise CaptureError("Unsupported nested stream manifest.")

    def _poster(self, identity: str, manifest: Any) -> None:
        """Spec 190: one full-resolution frame replaces Hudl's 320x240 thumbnail."""
        from app.connectors.hudl_posters import poster_from_playlist

        target = self.details.path(identity, ".poster")
        if target.is_file():
            return
        resources = list(manifest.resources)
        with contextlib.suppress(Exception):
            poster_from_playlist(
                manifest.local_playlist,
                lambda index: fetch_media(self._context, resources[index]),
                target,
            )

    def _try_poster(self, identity: str, observation: Observation) -> None:
        """Make a poster if missing; a failure is remembered so it is retried weekly."""
        if self.details.path(identity, ".poster").is_file():
            return
        with contextlib.suppress(Exception):
            self._poster(identity, self._media_manifest(observation))
        if not self.details.path(identity, ".poster").is_file():
            self.details.write(
                identity, {**self.details.read(identity), "poster_checked_at": time.time()}
            )

    def _needs_poster(self, identity: str, now: float) -> bool:
        saved = self.details.read(identity)
        if self.details.path(identity, ".poster").is_file() or "tag_status" not in saved:
            return False
        if saved.get("tag_status") == "unavailable":
            return False
        return now - float(saved.get("poster_checked_at", 0)) > UNAVAILABLE_RETRY_S

    def resource(self, stream: str, asset: str) -> tuple[bytes, str]:
        remembered = self._remembered(stream, asset)
        if remembered is not None:  # no queue behind other work, no Hudl request
            return remembered, segment_type(remembered)
        return self._executor.submit(self._resource, stream, asset).result(timeout=90)

    def _remembered(self, stream: str, asset: str) -> bytes | None:
        with self._segments_lock:
            if not stream or stream != self._stream_id:
                return None
            return self._segments.get((stream, asset))

    def _forget_segments(self) -> None:
        with self._segments_lock:
            self._segments.clear()

    def _resource(self, stream: str, asset: str) -> tuple[bytes, str]:
        if stream != self._stream_id or not stream:
            raise CaptureError("This stream has expired. Select Stream again.")
        if asset == "playlist.m3u8":
            return self._master or self._playlist, "application/vnd.apple.mpegurl"
        if asset == "media.m3u8" and self._master:
            return self._playlist, "application/vnd.apple.mpegurl"
        if asset not in self._assets:
            raise CaptureError("Unknown stream resource.")
        remembered = self._remembered(stream, asset)  # a duplicate queued behind the first fetch
        if remembered is not None:
            return remembered, segment_type(remembered)
        body = fetch_media(self._context, self._assets[asset])
        with self._segments_lock:
            self._segments = {k: v for k, v in self._segments.items() if k[0] == stream}
            self._segments[(stream, asset)] = body
            while len(self._segments) > SEGMENT_MEMORY:
                del self._segments[next(iter(self._segments))]
        return body, segment_type(body)

    def _download(self, identity: str) -> Path:
        observation = self._observe(identity, False)
        master = observation.master(65536)
        rendition = parse_manifest(observation.manifests[master], master, max_height=65536)
        from app.connectors.hudl_names import download_name

        title = self.catalogue.find(identity).get("title")
        with self._lock:
            self._state["download_kind"] = "match"
            self._state["download_name"] = (
                download_name(title) + ".mp4" if isinstance(title, str) else None
            )
        name = f"hudl-{capture_key(identity)}-highest-{rendition.height}p-{rendition.bandwidth}"
        destination = self.output / f"{name}.mp4"
        if destination.exists() and destination.with_suffix(".tags.csv").exists():
            with self._lock:
                self._state["filename"] = destination.name
            self._index_match(identity, title, destination)
            self.report(
                "done", "This match is already captured. Use Import to add it to the Library."
            )
            return destination
        video = self._page.locator("video").first
        duration = recorded_duration(
            observation.manifests,
            video.evaluate("element => element.duration"),
            lambda address: fetch_media(self._context, address),
        )
        moments, tag_status = optional_moments(observation.payloads, identity, duration)
        self.details.write(
            identity,
            {
                "duration_s": duration,
                "quality_height": rendition.height,
                "tag_status": tag_status,
                "moments": [
                    {
                        "id": m.source_event_id,
                        "time_s": m.time_s,
                        "duration_s": m.duration_s,
                        "category": m.category,
                        **({"actions": list(m.actions)} if m.actions else {}),
                    }
                    for m in moments
                ],
            },
        )
        self.output.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix=".hudl-download-", dir=self.output) as temp:

            def progress(done: int, total: int) -> None:
                self._set_progress("Caching the full-quality match video", 1, done, total)
                if done == total or done % 25 == 0:
                    self.report("downloading", f"Downloaded {done}/{total} media parts")

            source, length = capture_hls(
                lambda url: fetch_media(self._context, url),
                master,
                Path(temp),
                max_height=65536,
                progress=progress,
                metadata=self.media.export_details(
                    "match",
                    identity,
                    title if isinstance(title, str) else None,
                    [{"category": m.category} for m in moments],
                ).ffmpeg_args(),
            )
            self.report("verifying", "Verifying captured video and moments.")
            target = save_capture(source, self.output, name, moments, length)
        with self._lock:
            self._state["filename"] = target.name
        self._index_match(identity, title, target)
        self.report(
            "done", f"Verified video and {len(moments)} moments saved. Use Import to add the match."
        )

        return target

    def _index_match(self, identity: str, title: Any, target: Path) -> None:
        self.index.record(
            "match",
            identity,
            title if isinstance(title, str) else None,
            target,
            self.output,
            self.details.read(identity).get("moments", []),
        )

    def _cache_tags(self, identity: str) -> int:
        """Record one match's tag metadata from its normal playback page; never the video."""
        observation = self._observe(identity, False)
        duration = recorded_duration(
            observation.manifests,
            self._page.locator("video").first.evaluate("element => element.duration"),
            lambda address: fetch_media(self._context, address),
        )
        self._try_poster(identity, observation)
        moments, tag_status = (
            optional_moments(observation.payloads, identity, duration)
            if observation.payloads
            else ([], "none")
        )
        self.details.write(
            identity,
            {
                **self.details.read(identity),
                "duration_s": duration,
                "tag_status": tag_status,
                # Spec 820: label counts only (no raw tags), to learn whether outcomes exist.
                "label_counts": label_census(observation.payloads, identity),
                "moments": [
                    {
                        "id": m.source_event_id,
                        "time_s": m.time_s,
                        "duration_s": m.duration_s,
                        "category": m.category,
                        **({"actions": list(m.actions)} if m.actions else {}),
                    }
                    for m in moments
                ],
            },
        )
        return len(moments)

    def _perform(
        self,
        action: str,
        identity: str | None,
        moment_ids: list[str] | None = None,
        combined: bool = False,
        window: dict[str, Any] | None = None,
    ) -> None:
        if action in {"clips", "download"}:
            with self._lock:
                self._steps = 1
                self._progress = None
        handed_off = False
        try:
            if action == "sync_tags":
                self._sync_tags()
            elif action in {"test", "refresh"}:
                self._discover(refresh=action == "refresh")
                self._queue_sync()
            elif action == "disconnect":
                self._close()
                with self._lock:
                    self._state.update(stream_url=None, filename=None)
                self.report(
                    "idle", "Disconnected. Credentials and cached matches remain on this Mac."
                )
            elif action == "stream" and identity:
                self._prepare_stream(identity)
            elif action == "clips" and identity:
                available = self.details.read(identity).get("moments", [])
                selected = [m for m in available if m["id"] in (moment_ids or [])]
                if not selected or len(selected) != len(set(moment_ids or [])):
                    raise CaptureError("Select moments loaded from this match first.")
                if not self._default_stream_open(identity):
                    self._prepare_stream(identity)
                # Encode on another thread: the segment fetches go through this worker
                # one at a time, interleaved with the player's own stream requests.
                worker = threading.Thread(
                    target=self._export_worker,
                    args=(self._stream_id, self._stream_playlist, selected, combined),
                    daemon=True,
                )
                worker.start()
                handed_off = True
            elif action == "analysis" and identity:
                start, duration = _analysis.check_window(window)
                # Spec 920: reuse the open stream unless its player offered an untried angle.
                if self._stream_match != identity or not self._stream_id or self._wide_untried:
                    self._prepare_stream(identity, _angles.WIDE)
                threading.Thread(  # see clips: fetches queue on this one worker
                    target=_analysis.export_window,
                    args=(self, self._stream_id, self._stream_playlist, start, duration),
                    daemon=True,
                ).start()
                handed_off = True
            elif action == "download" and identity:
                self._download(identity)
            else:
                raise CaptureError("Unknown Hudl operation.")
        except CaptureError as error:
            self.report("error", str(error))
        except Exception as error:
            _batch._cause(error)  # type and line only, in the helper log; never the message
            self.report(
                "error",
                "Hudl stopped part-way. Press Refresh to try again. If it stops again, check "
                "your Hudl password in Settings, Connections.",
            )
        finally:
            if not handed_off:
                self._park()
                with self._lock:
                    self._pending -= 1
                    if action in {"clips", "download"}:
                        self._progress = None
                    if action == "sync_tags":
                        self._syncing = False

    def _export_worker(
        self, stream: str, playlist: str, selected: list[dict[str, Any]], combined: bool
    ) -> None:
        _batch._export_worker(self, stream, playlist, selected, combined)
