"""Spec 870: one Veo match's analysis sources for the Video Lab trial, read-only.

Both renders, the calibration and the camera path are saved into a new folder the caller
names, never the library. A fake API and fake media stand in for Veo; the network is never
used. Signed addresses must not reach any saved file or error.
"""

import io
import json
import shutil
import subprocess
import urllib.error
from pathlib import Path
from types import SimpleNamespace

import pytest

from app.connectors.hudl_capture import CaptureError
from app.connectors.veo import _sources
from app.connectors.veo._client import media_text

SIG = "Expires=1&Signature=secret-sig&Key-Pair-Id=k"
PANO = f"https://c.veocdn.com/m/panorama/video.mp4?{SIG}"
STANDARD = f"https://c.veocdn.com/m/standard/video.mp4?{SIG}"
SETTINGS = f"https://c.veocdn.com/m/panorama/camera_alignment-1.veo?{SIG}"
PATH = f"https://c.veocdn.com/m/standard/machine/1/detections_constrained.det?{SIG}"
FRAMES = 12

needs_ffmpeg = pytest.mark.skipif(
    shutil.which("ffmpeg") is None or shutil.which("ffprobe") is None, reason="needs ffmpeg"
)


class Response(io.BytesIO):
    def __init__(self, status: int, headers: dict[str, str], body: bytes) -> None:
        super().__init__(body)
        self.status = status
        self.headers = headers


class Opener:
    def __init__(self, respond) -> None:  # noqa: ANN001
        self.respond = respond
        self.sent: list[str] = []

    def __call__(self, request, timeout):  # noqa: ANN001, ANN204
        self.sent.append(request.full_url)
        return self.respond(request.full_url)


# --- _client.media_text ------------------------------------------------------------------


def test_reads_a_small_signed_text_file_from_veos_video_host() -> None:
    opener = Opener(lambda url: Response(200, {}, b'{"alignment": {}}'))
    assert media_text(SETTINGS, opener=opener) == b'{"alignment": {}}'
    assert opener.sent == [SETTINGS]


def test_text_reads_are_locked_to_veos_host_and_the_two_file_types() -> None:
    opener = Opener(lambda url: Response(200, {}, b"x"))
    for url in (
        "https://evil.test/m/camera_alignment-1.veo",
        "https://c.veocdn.com.evil.test/m/a.veo",
        "http://c.veocdn.com/m/a.veo",
        "https://c.veocdn.com/m/page.html",
        "https://c.veocdn.com/m/video.mp4",
        "https://c.veocdn.com/m/a.veo#fragment",
    ):
        with pytest.raises(CaptureError):
            media_text(url, opener=opener)
    assert opener.sent == []
    media_text(PATH, opener=opener)  # negative control: the camera path is allowed
    assert opener.sent == [PATH]


def test_an_oversized_text_file_is_refused() -> None:
    big = Opener(lambda url: Response(200, {}, b"x" * 1_000_001))
    with pytest.raises(CaptureError, match="larger"):
        media_text(SETTINGS, opener=big)
    fits = Opener(lambda url: Response(200, {}, b"x" * 1_000_000))
    assert len(media_text(SETTINGS, opener=fits)) == 1_000_000


@pytest.mark.parametrize("status", [302, 403, 429, 500])
def test_a_refused_text_read_stops_without_retry_or_address(status: int) -> None:
    def refuse(url: str) -> Response:
        raise urllib.error.HTTPError(url, status, "no", {}, None)  # type: ignore[arg-type]

    opener = Opener(refuse)
    with pytest.raises(CaptureError) as error:
        media_text(SETTINGS, opener=opener)
    assert len(opener.sent) == 1
    assert "secret-sig" not in str(error.value)


# --- _sources.save_sources ----------------------------------------------------------------


def _video(path: Path, size: str, frames: int) -> None:
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-f",
            "lavfi",
            "-i",
            f"testsrc=size={size}:rate=30000/1001",
            "-frames:v",
            str(frames),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            str(path),
        ],
        check=True,
    )


CALIBRATION = json.dumps(
    {
        "calibration_version": "6.2",
        "alignment": {
            "intrinsic_left": "1,0,0,0,1,0,0,0,1",
            "intrinsic_right": "1,0,0,0,1,0,0,0,1",
            "field_length": 68.0,
            "field_width": 46.7,
        },
    }
).encode()


@pytest.fixture
def media(tmp_path: Path) -> SimpleNamespace:
    clips = tmp_path / "clips"
    clips.mkdir()
    _video(clips / "pano.mp4", "64x64", FRAMES)
    _video(clips / "standard.mp4", "64x36", FRAMES)
    texts = {SETTINGS: CALIBRATION, PATH: b"+0.5,-0.3,+0.8,+0.0\n" * FRAMES}
    sent: list[str] = []

    def download(url: str, part: Path, progress) -> int:  # noqa: ANN001
        sent.append(url)
        source = clips / ("pano.mp4" if url == PANO else "standard.mp4")
        shutil.copyfile(source, part)
        progress(part.stat().st_size, part.stat().st_size)
        return part.stat().st_size

    def text(url: str) -> bytes:
        sent.append(url)
        return texts[url]

    return SimpleNamespace(media_download=download, media_text=text, sent=sent, texts=texts)


class Api:
    def __init__(self, videos: list[dict]) -> None:
        self.videos = videos
        self.paths: list[str] = []

    def get(self, path: str):  # noqa: ANN201
        self.paths.append(path)
        if path.endswith("/videos/"):
            return {}, self.videos
        if path.endswith("/periods/"):
            return {}, [{"timeframe": [120.0, 1620.0]}, {"timeframe": [1800.0, 3300.0]}]
        raise AssertionError(path)


def _listing(**override) -> list[dict]:  # noqa: ANN003
    entries = [
        {
            "render_type": "standard",
            "availability": "available",
            "mime_type": "video/mp4",
            "url": STANDARD,
            "width": 64,
            "height": 36,
            "render_settings": SETTINGS,
            "camera_directions": PATH,
        },
        {
            "render_type": "panorama",
            "availability": "available",
            "mime_type": "video/mp4",
            "url": PANO,
            "width": 64,
            "height": 64,
            "render_settings": SETTINGS,
            "camera_directions": PATH,
        },
    ]
    for entry in entries:
        entry.update(override.get(entry["render_type"], {}))
    return [e for e in entries if e.get("render_type")]


@needs_ffmpeg
def test_saves_both_renders_calibration_and_path_with_a_manifest(
    tmp_path: Path, media: SimpleNamespace
) -> None:
    folder = tmp_path / "trial" / "sources"
    manifest = _sources.save_sources(
        Api(_listing()), "rcw-v-leam", "veo-1", "RCW vs Leamington", folder, media=media
    )
    assert sorted(p.name for p in folder.iterdir()) == [
        "calibration.json",
        "camera_path.det",
        "panorama.mp4",
        "sources.json",
        "standard.mp4",
    ]
    assert manifest == json.loads((folder / "sources.json").read_text())
    assert manifest["match_id"] == "veo-1"
    assert manifest["renders"]["panorama"]["frames"] == FRAMES
    assert manifest["renders"]["panorama"]["width"] == 64
    assert manifest["renders"]["standard"]["frames"] == FRAMES
    assert manifest["camera_path"]["rows"] == FRAMES
    assert manifest["periods"] == [[120.0, 1620.0], [1800.0, 3300.0]]
    assert len(manifest["renders"]["standard"]["sha256"]) == 64
    for path in folder.iterdir():
        assert b"veocdn" not in path.read_bytes()
        assert b"secret-sig" not in path.read_bytes()
    assert sorted(media.sent) == sorted([PANO, STANDARD, SETTINGS, PATH])


@needs_ffmpeg
def test_an_existing_folder_is_never_written_into(tmp_path: Path, media: SimpleNamespace) -> None:
    folder = tmp_path / "sources"
    folder.mkdir()
    (folder / "panorama.mp4").write_bytes(b"precious")
    with pytest.raises(FileExistsError):
        _sources.save_sources(Api(_listing()), "s", "veo-1", "T", folder, media=media)
    assert (folder / "panorama.mp4").read_bytes() == b"precious"
    assert [p.name for p in folder.iterdir()] == ["panorama.mp4"]
    assert media.sent == []


@needs_ffmpeg
def test_a_missing_panorama_stops_before_any_media_read(
    tmp_path: Path, media: SimpleNamespace
) -> None:
    listing = _listing(panorama={"availability": "archived"})
    with pytest.raises(CaptureError, match="panorama"):
        _sources.save_sources(Api(listing), "s", "veo-1", "T", tmp_path / "x", media=media)
    assert media.sent == []
    # negative control: the same listing with the panorama available reads media
    _sources.save_sources(Api(_listing()), "s", "veo-1", "T", tmp_path / "y", media=media)
    assert media.sent


@needs_ffmpeg
def test_a_path_that_does_not_match_the_frames_publishes_no_video(
    tmp_path: Path, media: SimpleNamespace
) -> None:
    media.texts[PATH] = b"+0.5,-0.3,+0.8,+0.0\n" * (FRAMES - 1)
    folder = tmp_path / "sources"
    with pytest.raises(CaptureError, match="camera path"):
        _sources.save_sources(Api(_listing()), "s", "veo-1", "T", folder, media=media)
    assert not (folder / "panorama.mp4").exists()
    assert not (folder / "standard.mp4").exists()
    assert not (folder / "sources.json").exists()


@pytest.mark.parametrize(
    "body",
    [b"not json", b"[]", b'{"alignment": {"field_length": 68}}'],
)
def test_a_calibration_that_is_not_veos_is_refused(tmp_path: Path, body: bytes) -> None:
    with pytest.raises(CaptureError, match="calibration"):
        _sources.check_calibration(body)
    _sources.check_calibration(CALIBRATION)  # negative control


@pytest.mark.parametrize(
    "body",
    [b"", b"0.1,0.2,0.3\n", b"0.1,0.2,nan,0\n", b"0.1,0.2,x,0\n", b"0.1,0.2,0.3,0,9\n"],
)
def test_a_camera_path_that_is_not_four_numbers_a_row_is_refused(body: bytes) -> None:
    with pytest.raises(CaptureError, match="camera path"):
        _sources.check_camera_path(body)
    assert _sources.check_camera_path(b"+0.5,-0.3,+0.8,+0.0\n" * 3) == 3  # negative control


@needs_ffmpeg
def test_a_video_that_will_not_probe_is_kept_as_part_only(
    tmp_path: Path, media: SimpleNamespace
) -> None:
    real = media.media_download

    def broken(url: str, part: Path, progress) -> int:  # noqa: ANN001
        if url == PANO:
            part.write_bytes(b"not a video")
            return 11
        return real(url, part, progress)

    media.media_download = broken
    folder = tmp_path / "sources"
    with pytest.raises(CaptureError):
        _sources.save_sources(Api(_listing()), "s", "veo-1", "T", folder, media=media)
    assert not (folder / "panorama.mp4").exists()
    assert (folder / "panorama.mp4.part").exists()
    assert not (folder / "sources.json").exists()
