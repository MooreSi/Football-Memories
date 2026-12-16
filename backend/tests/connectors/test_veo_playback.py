"""Spec 260 tasks 2-3: watch and download a Veo match over fakes. The video address
stays in memory: never in status, the cache, a message or a log."""

import json
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import pytest

from app.connectors.hudl_capture import CaptureError
from app.connectors.hudl_index import DownloadIndex
from app.connectors.veo._connection import VeoConnection
from tests.connectors.test_veo_connection import ACTIVE, EXPIRED, LIST, FakeApi
from tests.connectors.veo_fixtures.synthetic import videos

URL = videos()[0]["url"]
TOTAL = 40_000


class FakeMedia:
    def __init__(self, body: bytes = b"v" * TOTAL, short: bool = False) -> None:
        self.body = body
        self.short = short
        self.ranges: list[tuple[str, int, int | None]] = []
        self.downloads: list[str] = []
        self.images: list[str] = []
        self.refuse_images = False

    def media_image(self, url: str) -> bytes:
        self.images.append(url)
        if self.refuse_images:
            from app.connectors.veo._client import VeoRefused

            raise VeoRefused(429)
        return b"\xff\xd8synthetic-jpeg"

    def media_range(self, url: str, start: int, end: int | None) -> tuple[int, int, bytes]:
        self.ranges.append((url, start, end))
        stop = len(self.body) - 1 if end is None else min(end, len(self.body) - 1)
        return start, len(self.body), self.body[start : stop + 1]

    def media_download(self, url: str, target: Path, progress: Any) -> int:
        self.downloads.append(url)
        if self.short:
            target.write_bytes(self.body[:10])
            raise CaptureError("The Veo download was incomplete. Nothing was retried.")
        target.write_bytes(self.body)
        progress(len(self.body), len(self.body))
        return len(self.body)


def setup(tmp_path: Path, media: FakeMedia, probe: Any = lambda path: 3600.0):  # noqa: ANN201
    api = FakeApi()
    sessions: list[int] = []

    @contextmanager
    def session(loader):  # noqa: ANN001, ANN202
        sessions.append(1)
        yield api

    folder = tmp_path / "downloads"
    index = DownloadIndex(tmp_path / "index.json")
    veo = VeoConnection(
        lambda: None,
        tmp_path / "veo",
        session=session,
        run=lambda work: work(),
        media=media,
        probe=probe,
        index=index,
        folder=lambda: folder,
        sleep=lambda s: None,
    )
    return veo, api, sessions, folder, index


IDENTITY = f"veo-{ACTIVE['identifier']}"


def everything(veo: VeoConnection, tmp_path: Path) -> str:
    return (
        json.dumps(veo.status())
        + repr(veo)
        + "".join(p.read_text(errors="ignore") for p in tmp_path.rglob("*.json"))
    )


def test_watch_after_refresh_needs_no_new_sign_in_and_hides_the_address(tmp_path: Path) -> None:
    veo, api, sessions, _, _ = setup(tmp_path, FakeMedia())
    veo.start("refresh")
    calls = len(api.paths)
    veo.start("watch", IDENTITY)
    status = veo.status()
    assert status["state"] == "ready" and status["match_id"] == IDENTITY
    assert status["stream_url"].startswith("http://127.0.0.1:8766/veo/stream/")
    assert len(api.paths) == calls and len(sessions) == 1
    assert URL not in everything(veo, tmp_path)


def test_watch_without_a_refresh_signs_in_once_and_reads_only_that_match(tmp_path: Path) -> None:
    veo, api, sessions, _, _ = setup(tmp_path, FakeMedia())
    veo.start("refresh")
    fresh, api2, sessions2, _, _ = setup(tmp_path, FakeMedia())  # a restarted helper
    fresh.start("watch", IDENTITY)
    assert fresh.status()["state"] == "ready"
    assert api2.paths == [f"/api/app/matches/{ACTIVE['slug']}/videos/"]
    assert len(sessions2) == 1


def test_stream_serves_ranges_for_its_own_token_only(tmp_path: Path) -> None:
    media = FakeMedia()
    veo, _, _, _, _ = setup(tmp_path, media)
    veo.start("refresh")
    veo.start("watch", IDENTITY)
    token = veo.status()["stream_url"].rsplit("/", 1)[1]
    assert veo.stream(token, "bytes=100-199") == (100, 199, TOTAL, b"v" * 100)
    start, end, total, body = veo.stream(token, None)
    assert (start, total) == (0, TOTAL) and end == len(body) - 1
    assert media.ranges[0] == (URL, 100, 199)
    with pytest.raises(CaptureError, match="expired"):
        veo.stream("not-the-token", "bytes=0-1")
    with pytest.raises(CaptureError):
        veo.stream(token, "bytes=oops")


def test_watch_refuses_a_match_without_video(tmp_path: Path) -> None:
    veo, _, _, _, _ = setup(tmp_path, FakeMedia())
    veo.start("refresh")
    with pytest.raises(CaptureError, match="no video"):
        veo.start("watch", "veo-not-a-match")


def test_download_writes_a_part_file_then_renames_and_indexes(tmp_path: Path) -> None:
    veo, _, _, folder, index = setup(tmp_path, FakeMedia())
    veo.start("refresh")
    veo.start("download", IDENTITY)
    status = veo.status()
    assert status["state"] == "done", status["message"]
    files = sorted(p.name for p in folder.iterdir())
    # Owner request 2026-11-13: "<match> <date>.mp4" (was veo-<key>-<height>p.mp4).
    assert files == ["Riverside U11 vs Northgate 2026-11-08.mp4"]
    assert (folder / files[0]).stat().st_size == TOTAL
    entry = index.entries(folder)[0]
    assert entry["kind"] == "match" and entry["match_id"] == IDENTITY
    assert URL not in everything(veo, tmp_path)


def test_an_existing_download_is_never_overwritten_or_fetched(tmp_path: Path) -> None:
    media = FakeMedia()
    veo, _, _, folder, _ = setup(tmp_path, media)
    veo.start("refresh")
    veo.start("download", IDENTITY)
    target = next(folder.iterdir())
    target.write_bytes(b"owner's copy")
    media.downloads.clear()
    veo.start("download", IDENTITY)
    assert target.read_bytes() == b"owner's copy"
    assert media.downloads == []
    assert "already" in veo.status()["message"]


@pytest.mark.parametrize("problem", ["short", "unreadable"])
def test_a_bad_download_stays_a_part_file(tmp_path: Path, problem: str) -> None:
    probe = (lambda path: None) if problem == "unreadable" else (lambda path: 3600.0)
    veo, _, _, folder, index = setup(tmp_path, FakeMedia(short=problem == "short"), probe=probe)
    veo.start("refresh")
    veo.start("download", IDENTITY)
    assert veo.status()["state"] == "error"
    assert [p.suffix for p in folder.iterdir()] == [".part"]
    assert index.entries(folder) == []


def test_streaming_waits_while_a_download_runs(tmp_path: Path) -> None:
    held: list[Any] = []
    veo, _, _, _, _ = setup(tmp_path, FakeMedia())
    veo._run = held.append  # the download is queued, not finished
    veo.start("refresh")
    held.pop()()
    veo.start("watch", IDENTITY)
    held.pop()()
    token = veo.status()["stream_url"].rsplit("/", 1)[1]
    veo.start("download", IDENTITY)
    with pytest.raises(CaptureError, match="download"):
        veo.stream(token, "bytes=0-1")


def test_disconnect_forgets_the_video_addresses_and_stream_without_contacting_veo(
    tmp_path: Path,
) -> None:
    veo, api, sessions, _, _ = setup(tmp_path, FakeMedia())
    veo.start("refresh")
    veo.start("watch", IDENTITY)
    token = veo.status()["stream_url"].rsplit("/", 1)[1]
    calls, signed = len(api.paths), len(sessions)
    veo.start("disconnect")
    status = veo.status()
    assert status["state"] == "idle" and status["stream_url"] is None
    assert "Disconnected" in status["message"]
    assert (len(api.paths), len(sessions)) == (calls, signed)
    with pytest.raises(CaptureError, match="expired"):
        veo.stream(token, "bytes=0-1")
    assert veo.library()  # the cached match list stays


def test_download_uses_the_name_the_page_gives_made_safe(tmp_path: Path) -> None:
    veo, _, _, folder, _ = setup(tmp_path, FakeMedia())
    veo.start("refresh")
    veo.start("download", IDENTITY, name='Riverside vs. Northgate/../U11: "final"')
    assert [p.name for p in folder.iterdir()] == [
        "Riverside vs. Northgate U11 final 2026-11-08.mp4"
    ]


def test_a_same_named_file_of_another_match_is_kept_and_the_new_one_numbered(
    tmp_path: Path,
) -> None:
    veo, _, _, folder, index = setup(tmp_path, FakeMedia())
    veo.start("refresh")
    folder.mkdir(parents=True)
    other = folder / "Riverside U11 vs Northgate 2026-11-08.mp4"
    other.write_bytes(b"someone else's file")
    veo.start("download", IDENTITY)
    assert other.read_bytes() == b"someone else's file"
    assert (folder / "Riverside U11 vs Northgate 2026-11-08 (2).mp4").stat().st_size == TOTAL
    assert [e["file"] for e in index.entries(folder)] == [
        "Riverside U11 vs Northgate 2026-11-08 (2).mp4"
    ]


def test_already_downloaded_is_decided_by_the_index_not_the_name(tmp_path: Path) -> None:
    media = FakeMedia()
    veo, _, _, folder, _ = setup(tmp_path, media)
    veo.start("refresh")
    veo.start("download", IDENTITY)
    media.downloads.clear()
    veo.start("download", IDENTITY, name="A different label")
    assert media.downloads == []
    assert "already" in veo.status()["message"]
    assert len(list(folder.iterdir())) == 1


def test_refresh_keeps_one_poster_per_match_and_never_its_address(tmp_path: Path) -> None:
    media = FakeMedia()
    veo, _, _, _, _ = setup(tmp_path, media)
    veo.start("refresh")
    assert len(media.images) == 2  # the active and the expired match
    assert veo.poster(IDENTITY) is not None
    assert veo.poster(IDENTITY).read_bytes().startswith(b"\xff\xd8")  # type: ignore[union-attr]
    assert veo.poster("veo-unknown") is None
    assert "thumbnail" not in (tmp_path / "veo" / "library.json").read_text()
    media.images.clear()
    veo.start("refresh")
    assert media.images == []  # cached posters are not fetched again


def test_a_refused_poster_stops_poster_reads_but_not_the_refresh(tmp_path: Path) -> None:
    media = FakeMedia()
    media.refuse_images = True
    veo, _, _, _, _ = setup(tmp_path, media)
    veo.start("refresh")
    assert veo.status()["state"] == "ready"
    assert len(media.images) == 1
    assert veo.poster(IDENTITY) is None


# Owner report 2026-12-06: the newest Veo match (30 Nov) had no poster after several
# refreshes. One unusable thumbnail stopped every later poster, and nothing said why.
ELSEWHERE = "https://evil.test/synthetic/thumbnail.jpg?Signature=s3cr3t"
SIGNED_IMAGE = "https://c.veocdn.com/synthetic/thumbnail.jpg?Signature=s3cr3t"
EXPIRED_IDENTITY = f"veo-{EXPIRED['identifier']}"


def test_one_unusable_thumbnail_skips_that_match_only_and_says_why(tmp_path: Path) -> None:
    media = FakeMedia()
    veo, api, _, _, _ = setup(tmp_path, media)
    api.pages[LIST] = (api.pages[LIST][0], [{**ACTIVE, "thumbnail": ELSEWHERE}])
    veo.start("refresh")
    assert ELSEWHERE not in media.images  # refused before any request
    assert veo.poster(EXPIRED_IDENTITY) is not None  # the next match still gets its poster
    assert veo.status()["state"] == "ready"
    problem = veo.status()["poster_problem"]
    assert "evil.test" in problem
    assert "s3cr3t" not in everything(veo, tmp_path)


def test_a_signed_still_on_veos_host_becomes_the_poster_and_is_not_kept(tmp_path: Path) -> None:
    media = FakeMedia()
    veo, api, _, _, _ = setup(tmp_path, media)
    api.pages[LIST] = (api.pages[LIST][0], [{**ACTIVE, "thumbnail": SIGNED_IMAGE}])
    veo.start("refresh")
    assert SIGNED_IMAGE in media.images
    assert veo.poster(IDENTITY) is not None
    assert veo.status().get("poster_problem") is None
    assert "s3cr3t" not in everything(veo, tmp_path)


def test_a_match_with_no_listed_thumbnail_takes_its_videos_still(tmp_path: Path) -> None:
    media = FakeMedia()
    veo, api, _, _, _ = setup(tmp_path, media)
    api.pages[LIST] = (api.pages[LIST][0], [{**ACTIVE, "thumbnail": None}])
    still = "https://c.veocdn.com/synthetic/standard-still.jpg"
    api.pages[f"/api/app/matches/{ACTIVE['slug']}/videos/"] = (
        {},
        [{**videos()[0], "thumbnail": still}],
    )
    veo.start("refresh")
    assert still in media.images
    assert veo.poster(IDENTITY) is not None


def test_watching_a_match_without_a_poster_saves_one_from_its_video(tmp_path: Path) -> None:
    media = FakeMedia()
    veo, api, _, _, _ = setup(tmp_path, media)
    api.pages[LIST] = (api.pages[LIST][0], [{**ACTIVE, "thumbnail": None}])
    veo.start("refresh")
    assert veo.poster(IDENTITY) is None
    still = "https://c.veocdn.com/synthetic/standard-still.jpg"
    api.pages[f"/api/app/matches/{ACTIVE['slug']}/videos/"] = (
        {},
        [{**videos()[0], "thumbnail": still}],
    )
    fresh, api2, _, _, _ = setup(tmp_path, media)  # a restarted helper reads the list again
    api2.pages.update(api.pages)
    fresh.start("watch", IDENTITY)
    assert fresh.poster(IDENTITY) is not None
    media.images.clear()
    fresh.start("watch", IDENTITY)
    assert media.images == []  # a saved poster is not fetched again


# Owner report 2026-11-15: after a 2.4 GB download the page sat at 100% while the
# match details were written into the file on a network drive. It says so now.
def test_download_says_when_it_is_writing_the_match_details(tmp_path: Path) -> None:
    veo, _, _, folder, index = setup(tmp_path, FakeMedia())
    veo.start("refresh")
    seen: list[str] = []
    record = index.record

    def watching(*args, **kwargs):  # noqa: ANN002, ANN003, ANN202
        seen.append(veo.status()["message"])
        return record(*args, **kwargs)

    index.record = watching  # type: ignore[method-assign]
    veo.start("download", IDENTITY)
    assert veo.status()["state"] == "done"
    assert seen and seen[0].startswith("Writing the match details into the saved file")


def test_a_file_that_appears_on_a_drive_without_hard_links_is_never_overwritten(
    tmp_path: Path,
) -> None:
    """On a drive without hard links (SMB) the download is moved into place. A file that
    takes the name after the existence check must stay as it is: the name is claimed
    exclusively, never by a rename that replaces what is there."""
    import errno
    from unittest.mock import patch

    veo, _, _, folder, index = setup(tmp_path, FakeMedia())
    veo.start("refresh")
    folder.mkdir(parents=True)
    target = folder / "Riverside U11 vs Northgate 2026-11-08.mp4"
    target.write_bytes(b"owner's copy, written by another program")
    real_exists = Path.exists

    def raced(self: Path, *args: Any, **kwargs: Any) -> bool:
        # The other program's file "is not there yet" whenever the app looks.
        return False if self == target else real_exists(self, *args, **kwargs)

    def no_links(src: Any, dst: Any, *args: Any, **kwargs: Any) -> None:
        raise OSError(errno.ENOTSUP, "Operation not supported")

    with (
        patch.object(Path, "exists", raced),
        patch("os.link", side_effect=no_links),
    ):
        veo.start("download", IDENTITY)
    assert target.read_bytes() == b"owner's copy, written by another program"
    assert veo.status()["state"] == "error"
    assert index.entries(folder) == []
