"""Spec 260 tasks 2-3: Veo's video files, read through _client only. A fake opener stands
in for c.veocdn.com (owner-approved check 2026-11-13: public MP4, Range answered 206)."""

import http.client
import io
import shutil
import struct
import subprocess
import urllib.error
from pathlib import Path

import pytest

from app.connectors.hudl_capture import CaptureError
from app.connectors.veo._client import (
    CHUNK,
    image_problem,
    media_crest,
    media_download,
    media_image,
    media_range,
)
from app.connectors.veo._connection import shrink_crest

URL = "https://c.veocdn.com/synthetic/match.mp4"
TOTAL = 50_000_000


class Response(io.BytesIO):
    def __init__(self, status: int, headers: dict[str, str], body: bytes) -> None:
        super().__init__(body)
        self.status = status
        self.headers = headers


class Opener:
    def __init__(self, respond) -> None:  # noqa: ANN001
        self.respond = respond
        self.sent: list[tuple[str, str, dict[str, str]]] = []

    def __call__(self, request, timeout):  # noqa: ANN001, ANN204
        headers = {k.lower(): v for k, v in request.header_items()}
        self.sent.append((request.get_method(), request.full_url, headers))
        return self.respond(headers)


def ranged(headers: dict[str, str]) -> Response:
    start, _, end = headers["range"].removeprefix("bytes=").partition("-")
    first, last = int(start), int(end)
    return Response(
        206, {"Content-Range": f"bytes {first}-{last}/{TOTAL}"}, b"x" * (last - first + 1)
    )


def test_reads_one_capped_range_and_reports_the_total() -> None:
    opener = Opener(ranged)
    start, total, body = media_range(URL, 100, None, opener=opener)
    assert (start, total, len(body)) == (100, TOTAL, CHUNK)
    assert opener.sent == [("GET", URL, {"range": f"bytes=100-{100 + CHUNK - 1}"})]
    _, _, small = media_range(URL, 0, 1023, opener=opener)
    assert len(small) == 1024


def test_refuses_anything_but_veos_video_host_before_any_request() -> None:
    opener = Opener(ranged)
    for url in (
        "http://c.veocdn.com/synthetic/match.mp4",
        "https://evil.test/match.mp4",
        "https://c.veocdn.com.evil.test/match.mp4",
        "https://c.veocdn.com/synthetic/page.html",
        # Owner 2026-11-26: signed links are read on Veo's own host only.
        "https://evil.test/match.mp4?Signature=x",
        "https://c.veocdn.com.evil.test/match.mp4?Signature=x",
        "https://c.veocdn.com/synthetic/match.mp4#fragment",
        "https://c.veocdn.com/synthetic/page.html?Signature=x",
    ):
        with pytest.raises(CaptureError):
            media_range(url, 0, 10, opener=opener)
    assert opener.sent == []


@pytest.mark.parametrize("status", [302, 403, 429, 500])
def test_stops_on_a_refusal_or_redirect_without_retrying(status: int) -> None:
    def refuse(headers: dict[str, str]) -> Response:
        raise urllib.error.HTTPError(URL, status, "no", {}, None)  # type: ignore[arg-type]

    opener = Opener(refuse)
    with pytest.raises(CaptureError) as error:
        media_range(URL, 0, 10, opener=opener)
    assert len(opener.sent) == 1
    assert URL not in str(error.value)


def test_a_range_answer_that_does_not_match_is_refused() -> None:
    opener = Opener(lambda h: Response(200, {}, b"whole file"))
    with pytest.raises(CaptureError):
        media_range(URL, 0, 10, opener=opener)


def test_downloads_the_whole_file_into_the_given_part_file(tmp_path: Path) -> None:
    body = b"m" * 3_000_000
    opener = Opener(lambda h: Response(200, {"Content-Length": str(len(body))}, body))
    seen: list[tuple[int, int]] = []
    part = tmp_path / "veo-x-1080p.mp4.part"
    assert media_download(
        URL, part, lambda done, total: seen.append((done, total)), opener=opener
    ) == len(body)
    assert part.read_bytes() == body
    assert seen[-1] == (len(body), len(body))
    assert opener.sent == [("GET", URL, {})]


def test_a_short_download_is_an_error(tmp_path: Path) -> None:
    opener = Opener(lambda h: Response(200, {"Content-Length": "5000"}, b"m" * 100))
    with pytest.raises(CaptureError, match="incomplete"):
        media_download(URL, tmp_path / "x.part", lambda d, t: None, opener=opener)


def test_reads_a_thumbnail_image_from_veos_host_only(tmp_path: Path) -> None:
    image = "https://c.veocdn.com/synthetic/thumbnail.jpg"
    opener = Opener(lambda h: Response(200, {"Content-Type": "image/jpeg"}, b"\xff\xd8jpeg"))
    assert media_image(image, opener=opener) == b"\xff\xd8jpeg"
    for url in (
        "https://evil.test/thumbnail.jpg",
        "https://c.veocdn.com/x/match.mp4",
        "https://evil.test/thumbnail.jpg?Signature=x",
        image + "#x",
    ):
        with pytest.raises(CaptureError):
            media_image(url, opener=opener)
    assert len(opener.sent) == 1
    huge = Opener(lambda h: Response(200, {"Content-Type": "image/jpeg"}, b"x" * 3_000_001))
    with pytest.raises(CaptureError):
        media_image(image, opener=huge)


# Owner request 2026-11-15: the club's crest, from the address in Veo's match report.
# Owner-approved check: a public PNG on assets.app.veo.co, about 2.4 MB, no query.
def test_reads_the_clubs_crest_from_veos_asset_host_only() -> None:
    crest = "https://assets.app.veo.co/synthetic/crest.png"
    png = b"\x89PNG\r\n\x1a\nsynthetic"
    opener = Opener(lambda h: Response(200, {"Content-Type": "image/png"}, png))
    assert media_crest(crest, opener=opener) == png
    for url in (
        "http://assets.app.veo.co/synthetic/crest.png",
        "https://evil.test/crest.png",
        "https://assets.app.veo.co.evil.test/crest.png",
        crest + "?x=1",
        "https://assets.app.veo.co/synthetic/crest.svg",
        "https://c.veocdn.com/synthetic/crest.png",
    ):
        with pytest.raises(CaptureError):
            media_crest(url, opener=opener)
    assert len(opener.sent) == 1
    for status, kind, body in ((200, "image/png", b"x" * 8_000_001), (200, "text/html", png)):
        odd = Opener(lambda h, s=status, k=kind, b=body: Response(s, {"Content-Type": k}, b))
        with pytest.raises(CaptureError):
            media_crest(crest, opener=odd)


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="needs ffmpeg")
def test_shrinks_a_large_crest_to_a_small_png(tmp_path: Path) -> None:
    big = tmp_path / "big.png"
    subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "color=c=red:s=1200x1400",
            "-frames:v",
            "1",
            str(big),
        ],
        check=True,
    )
    small = shrink_crest(big.read_bytes())
    assert small is not None and small.startswith(b"\x89PNG\r\n\x1a\n")
    width, height = struct.unpack(">II", small[16:24])
    assert max(width, height) == 512 and abs(width / height - 1200 / 1400) < 0.01
    assert shrink_crest(b"not an image") is None


# Owner report and request 2026-11-26: 260926 Racing Club Warwick vs. NL is listed only as
# a signed link on c.veocdn.com (query string). It is read like any Veo MP4: the link,
# signature included, goes only to Veo's host and never into an error.
SIGNED = "https://c.veocdn.com/synthetic/match.mp4?Expires=1&Signature=secret-sig&Key-Pair-Id=k"


def test_reads_a_signed_link_on_veos_video_host() -> None:
    opener = Opener(ranged)
    start, total, body = media_range(SIGNED, 0, 1023, opener=opener)
    assert (start, total, len(body)) == (0, TOTAL, 1024)
    assert opener.sent == [("GET", SIGNED, {"range": "bytes=0-1023"})]


def test_a_refused_signed_link_never_appears_in_the_error() -> None:
    def refuse(headers: dict[str, str]) -> Response:
        raise urllib.error.HTTPError(SIGNED, 403, "no", {}, None)  # type: ignore[arg-type]

    with pytest.raises(CaptureError) as error:
        media_range(SIGNED, 0, 10, opener=Opener(refuse))
    assert "secret-sig" not in str(error.value)


# Owner decision 029 (2026-12-06): Veo now lists stills as signed links on its video host;
# they are read like signed videos, on that host only, and the link never shows in an error.
def test_reads_a_signed_still_on_veos_video_host_only() -> None:
    signed = "https://c.veocdn.com/synthetic/thumbnail.jpg?Signature=s3cr3t&Expires=1"
    opener = Opener(lambda h: Response(200, {"Content-Type": "image/jpeg"}, b"\xff\xd8jpeg"))
    assert media_image(signed, opener=opener) == b"\xff\xd8jpeg"
    assert image_problem(signed) is None
    refused = Opener(lambda h: Response(403, {}, b""))
    with pytest.raises(CaptureError) as error:
        media_image(signed, opener=refused)
    assert "s3cr3t" not in str(error.value)


class _Breaks(io.BytesIO):
    """A 200 answer whose body fails part-way, as a dropped connection does."""

    def __init__(self, error: BaseException) -> None:
        super().__init__(b"m" * (3 << 20))
        self.status = 200
        self.headers = {"Content-Length": str(10 << 20)}
        self.error = error
        self.reads = 0

    def read(self, size: int | None = -1) -> bytes:
        self.reads += 1
        if self.reads > 2:
            raise self.error
        return super().read(size)


@pytest.mark.parametrize(
    "error",
    [TimeoutError("timed out"), ConnectionResetError(54, "reset"), http.client.IncompleteRead(b"")],
)
def test_a_transfer_that_breaks_mid_read_is_a_capture_error_and_keeps_no_part(
    tmp_path: Path, error: BaseException
) -> None:
    opener = Opener(lambda h: _Breaks(error))
    part = tmp_path / "Riverside v Northgate.mp4.part"
    with pytest.raises(CaptureError, match="nothing partial was kept"):
        media_download(URL, part, lambda d, t: None, opener=opener)
    assert not part.exists()
    assert len(opener.sent) == 1  # nothing retried


def test_a_short_download_keeps_no_part_and_says_so(tmp_path: Path) -> None:
    opener = Opener(lambda h: Response(200, {"Content-Length": "5000"}, b"m" * 100))
    part = tmp_path / "x.part"
    with pytest.raises(CaptureError, match="nothing partial was kept"):
        media_download(URL, part, lambda d, t: None, opener=opener)
    assert not part.exists()


def test_a_refused_download_leaves_another_file_untouched(tmp_path: Path) -> None:
    """Negative control for the clean-up: a failure before the part file is opened
    removes nothing, and a published file beside it is never touched."""

    def refuse(headers: dict[str, str]) -> Response:
        raise urllib.error.HTTPError(URL, 403, "no", {}, None)  # type: ignore[arg-type]

    published = tmp_path / "Riverside v Northgate.mp4"
    published.write_bytes(b"the saved match")
    with pytest.raises(CaptureError):
        media_download(
            URL,
            tmp_path / "Riverside v Northgate (2).mp4.part",
            lambda d, t: None,
            opener=Opener(refuse),
        )
    assert published.read_bytes() == b"the saved match"
