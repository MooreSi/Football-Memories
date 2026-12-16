"""Spec 880: a whole-pitch analysis window, over fakes only (no Veo, no network).

The helper reads the match's video list once, Veo's lens calibration and camera path, checks
both renders' frame counts against the camera path, then cuts the SAME frames from the
follow-cam and the panorama. Synthetic clips carry each frame's number as nine black/white
blocks, so a test can read which source frames a cut holds.
"""

import hashlib
import json
import subprocess
import threading
from pathlib import Path
from urllib.parse import urlsplit

import pytest
from fastapi.testclient import TestClient

from app.connectors.hudl_companion import create_companion
from tests.connectors.test_veo_connection import ACTIVE
from tests.connectors.test_veo_playback import IDENTITY, FakeMedia
from tests.connectors.test_veo_reels import _ready

APP = {"Origin": "http://127.0.0.1:8765"}
FPS = "30000/1001"
FRAMES = 300  # about 10 s
SIG = "?Signature=secret-sig&Expires=1"
FOLLOW_URL = "https://c.veocdn.com/synthetic/match.mp4" + SIG
PANORAMA_URL = "https://c.veocdn.com/synthetic/panorama.mp4" + SIG
SETTINGS_URL = "https://c.veocdn.com/synthetic/camera_alignment-1.veo" + SIG
PATH_URL = "https://c.veocdn.com/synthetic/detections_constrained.det" + SIG
VIDEOS_PATH = f"/api/app/matches/{ACTIVE['slug']}/videos/"


def numbered_clip(path: Path, size: tuple[int, int], frames: int, shade: int) -> Path:
    """H.264 at 30000/1001 fps, keyframes every 50, frame n's number in nine 12 px blocks."""
    width, height = size
    proc = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray",
         "-s", f"{width}x{height}", "-r", FPS, "-i", "-", "-c:v", "libx264", "-g", "50",
         "-pix_fmt", "yuv420p", str(path)],
        stdin=subprocess.PIPE,
    )  # fmt: skip
    assert proc.stdin is not None
    for n in range(frames):
        image = bytearray([shade]) * (width * height)
        for bit in range(9):
            value = bytes([255 if n >> bit & 1 else 0]) * 12
            for row in range(12):
                image[row * width + bit * 12 : row * width + bit * 12 + 12] = value
        proc.stdin.write(bytes(image))
    proc.stdin.close()
    assert proc.wait() == 0
    return path


def frame_numbers(path: Path, size: tuple[int, int]) -> list[int]:
    """The source frame number painted into every frame of a cut."""
    width, height = size
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "rawvideo", "-pix_fmt", "gray", "-"],
        capture_output=True,
        check=True,
    ).stdout
    size_bytes, numbers = width * height, []
    for start in range(0, len(raw), size_bytes):
        frame = raw[start : start + size_bytes]

        def lit(bit: int, frame: bytes = frame) -> bool:
            cells = [
                frame[row * width + col]
                for row in range(2, 10)
                for col in range(bit * 12 + 2, bit * 12 + 10)
            ]
            return sum(cells) / len(cells) > 127

        numbers.append(sum(1 << bit for bit in range(9) if lit(bit)))
    return numbers


@pytest.fixture(scope="module")
def clips(tmp_path_factory: pytest.TempPathFactory) -> dict[str, bytes]:
    folder = tmp_path_factory.mktemp("whole-pitch")
    return {
        "follow": numbered_clip(folder / "follow.mp4", (160, 120), FRAMES, 90).read_bytes(),
        "panorama": numbered_clip(folder / "pano.mp4", (128, 128), FRAMES, 170).read_bytes(),
    }


def calibration(**extra: object) -> bytes:
    alignment = {
        "intrinsic_left": "1,0,0,0,1,0,0,0,1",
        "intrinsic_right": "1,0,0,0,1,0,0,0,1",
        "field_length": 68.0,
        "field_width": 46.0,
        **extra,
    }
    return json.dumps({"alignment": alignment, "calibration_version": "6.2"}).encode()


def camera_path(rows: int = FRAMES) -> bytes:
    # Row n carries n in its yaw, so a slice of the path names the frames it is for.
    return "".join(f"{n / 1000:.3f},-0.300000,0.900000,0.000000\n" for n in range(rows)).encode()


class WholePitchMedia(FakeMedia):
    """Veo's video host: each render answered in 64 KB reads, and the two small files.
    Remembers how many reads ran at once."""

    def __init__(self, clips: dict[str, bytes], texts: dict[str, bytes] | None = None) -> None:
        super().__init__()
        # By path: the refresh in `_ready` remembers the follow-cam unsigned.
        self.bodies = {path(FOLLOW_URL): clips["follow"], path(PANORAMA_URL): clips["panorama"]}
        self.texts = {SETTINGS_URL: calibration(), PATH_URL: camera_path(), **(texts or {})}
        self.text_reads: list[str] = []
        self.active = self.most = 0
        self.lock = threading.Lock()

    def media_range(self, url: str, start: int, end: int | None) -> tuple[int, int, bytes]:
        with self.lock:
            self.active += 1
            self.most = max(self.most, self.active)
        try:
            self.ranges.append((url, start, end))
            body = self.bodies[path(url)]
            stop = start + 65_535 if end is None else min(end, start + 65_535)
            stop = min(stop, len(body) - 1)
            return start, len(body), body[start : stop + 1]
        finally:
            with self.lock:
                self.active -= 1

    def media_text(self, url: str) -> bytes:
        self.text_reads.append(url)
        return self.texts[url]


def path(url: str) -> str:
    return urlsplit(url).path


def read_paths(media: WholePitchMedia) -> set[str]:
    return {path(url) for url, _, _ in media.ranges}


def video_list(panorama: bool = True) -> list[dict[str, object]]:
    listed: list[dict[str, object]] = [
        {
            "availability": "available",
            "render_type": "standard",
            "url": FOLLOW_URL,
            "camera_directions": PATH_URL,
        }
    ]
    if panorama:
        listed.append(
            {
                "availability": "available",
                "render_type": "panorama",
                "url": PANORAMA_URL,
                "render_settings": SETTINGS_URL,
            }
        )
    return listed


def ready(tmp_path: Path, media: WholePitchMedia, panorama: bool = True):  # type: ignore[no-untyped-def]
    veo, api, sessions, folder, index = _ready(tmp_path, media)
    api.pages[VIDEOS_PATH] = ({}, video_list(panorama))
    return veo, api, sessions, folder, index


def run(veo, start_s: float = 2.0, duration_s: float = 3.0):  # type: ignore[no-untyped-def]
    veo.start("analysis", IDENTITY, reel={"start_s": start_s, "duration_s": duration_s,
                                          "panorama": True})  # fmt: skip
    return veo.status()


def written(veo) -> str:  # type: ignore[no-untyped-def]
    return "".join(
        p.read_bytes().decode(errors="ignore") for p in (veo.directory / "analysis").rglob("*")
        if p.is_file() and p.suffix in {".json", ".part", ""}
    )  # fmt: skip


def test_both_renders_are_cut_at_the_same_frames(tmp_path, clips):
    media = WholePitchMedia(clips)
    veo, api, sessions, _, _ = ready(tmp_path, media)
    before, listed = len(sessions), len(api.paths)
    status = run(veo, start_s=2.0, duration_s=3.0)
    assert status["state"] == "done", status["message"]
    folder = veo.directory / "analysis" / status["analysis_ticket"]
    first, count = round(2.0 * 30000 / 1001), round(3.0 * 30000 / 1001)
    wanted = list(range(first, first + count))
    assert frame_numbers(folder / "sample.mp4", (160, 120)) == wanted
    assert frame_numbers(folder / "panorama.mp4", (128, 128)) == wanted
    camera = json.loads((folder / "veo_camera.json").read_text())
    assert set(camera) == {"version", "calibration", "first_frame", "frames", "fps", "path"}
    assert camera["version"] == 1 and camera["calibration"] == json.loads(calibration())
    assert (camera["first_frame"], camera["frames"]) == (first, count)
    assert camera["fps"] == pytest.approx(30000 / 1001)
    assert [row[0] for row in camera["path"]] == [n / 1000 for n in wanted]
    assert all(len(row) == 4 for row in camera["path"])
    info = json.loads((folder / "info.json").read_text())
    whole = info["veo_calibration"]
    assert set(whole) == {"first_frame", "frames", "fps", "panorama", "camera"}
    for name, file in (("panorama", "panorama.mp4"), ("camera", "veo_camera.json")):
        body = (folder / file).read_bytes()
        assert whole[name] == {"sha256": hashlib.sha256(body).hexdigest(), "size_bytes": len(body)}
    assert info["sha256"] == hashlib.sha256((folder / "sample.mp4").read_bytes()).hexdigest()
    assert info["source_offset_s"] == pytest.approx(first * 1001 / 30000)
    # One sign-in and one video-list read; both small files read once; no full download.
    assert len(sessions) == before + 1
    assert api.paths[listed:] == [VIDEOS_PATH]
    assert sorted(media.text_reads) == sorted([SETTINGS_URL, PATH_URL])
    assert media.downloads == []
    assert read_paths(media) == {path(FOLLOW_URL), path(PANORAMA_URL)}
    assert media.most <= 3  # never more reads at once than a normal window
    assert "secret-sig" not in written(veo) + json.dumps(veo.status())
    assert "veocdn" not in written(veo)


def test_the_routes_serve_the_panorama_and_camera_file_for_its_ticket_only(tmp_path, clips):
    media = WholePitchMedia(clips)
    veo, *_ = ready(tmp_path, media)
    app = create_companion(tmp_path / "companion")
    app.state.veo = veo
    app.state.veo_configured = True
    with TestClient(app, base_url="http://127.0.0.1:8766") as client:
        response = client.post(
            "/veo/action",
            headers=APP,
            json={"action": "analysis", "match_id": IDENTITY, "start_s": 1, "duration_s": 2,
                  "panorama": True},
        )  # fmt: skip
        assert response.status_code == 202
        ticket = veo.status()["analysis_ticket"]
        info = client.get(f"/veo/analysis/{ticket}/info", headers=APP).json()
        panorama = client.get(f"/veo/analysis/{ticket}/panorama", headers=APP)
        camera = client.get(f"/veo/analysis/{ticket}/camera", headers=APP)
        assert (
            hashlib.sha256(panorama.content).hexdigest()
            == info["veo_calibration"]["panorama"]["sha256"]
        )
        assert (
            hashlib.sha256(camera.content).hexdigest()
            == info["veo_calibration"]["camera"]["sha256"]
        )
        assert client.get("/veo/analysis/not-a-ticket/panorama", headers=APP).status_code == 404
        assert client.get("/veo/analysis/" + "0" * 32 + "/camera", headers=APP).status_code == 404
        # negative control: an ordinary window has no panorama or camera file to serve
        client.post(
            "/veo/action",
            headers=APP,
            json={"action": "analysis", "match_id": IDENTITY, "start_s": 1, "duration_s": 2},
        )
        plain = veo.status()["analysis_ticket"]
        assert plain != ticket
        plain_info = client.get(f"/veo/analysis/{plain}/info", headers=APP).json()
        assert "veo_calibration" not in plain_info
        assert client.get(f"/veo/analysis/{plain}/panorama", headers=APP).status_code == 404
        assert client.get(f"/veo/analysis/{plain}/camera", headers=APP).status_code == 404


def test_a_match_without_a_panorama_stops_before_reading_any_video(tmp_path, clips):
    media = WholePitchMedia(clips)
    veo, *_ = ready(tmp_path, media, panorama=False)
    status = run(veo)
    assert status["state"] == "error"
    assert "no whole-pitch video" in status["message"]
    assert media.ranges == [] and media.text_reads == []
    assert not list((veo.directory / "analysis").rglob("*.mp4"))


@pytest.mark.parametrize(
    "texts,words",
    [
        ({PATH_URL: camera_path(FRAMES - 1)}, "frames"),
        ({SETTINGS_URL: b'{"alignment": {"field_length": 68}}'}, "calibration"),
        ({SETTINGS_URL: calibration(note="https://elsewhere.example/x")}, "calibration"),
        ({PATH_URL: b"1,2,3\n" * FRAMES}, "camera path"),
    ],
    ids=["path-rows-differ", "calibration-incomplete", "calibration-with-address", "path-columns"],
)
def test_wrong_veo_files_stop_before_any_cut(tmp_path, clips, texts, words):
    media = WholePitchMedia(clips, texts)
    veo, *_ = ready(tmp_path, media)
    status = run(veo)
    assert status["state"] == "error"
    assert words in status["message"]
    assert not list((veo.directory / "analysis").rglob("*.mp4"))
    assert "secret-sig" not in status["message"] + written(veo)


def test_a_saved_follow_cam_is_used_and_left_unchanged(tmp_path, clips):
    from tests.connectors.test_veo_reels import _seed_download

    media = WholePitchMedia(clips)
    veo, _, _, folder, index = ready(tmp_path, media)
    source = tmp_path / "saved-source.mp4"
    source.write_bytes(clips["follow"])
    saved = _seed_download(veo, folder, index, source)
    status = run(veo)
    assert status["state"] == "done", status["message"]
    assert read_paths(media) == {path(PANORAMA_URL)}  # follow-cam read locally
    assert saved.read_bytes() == clips["follow"]


def test_a_saved_follow_cam_with_other_frames_stops_and_is_never_replaced(tmp_path, clips):
    from tests.connectors.test_veo_reels import _seed_download

    media = WholePitchMedia(clips)
    veo, _, _, folder, index = ready(tmp_path, media)
    other = numbered_clip(tmp_path / "other.mp4", (160, 120), FRAMES - 30, 90)
    before = other.read_bytes()
    saved = _seed_download(veo, folder, index, other)
    status = run(veo)
    assert status["state"] == "error"
    assert "saved match" in status["message"] and "frames" in status["message"]
    assert path(FOLLOW_URL) not in read_paths(media)  # never switched to reading Veo
    assert saved.read_bytes() == before
    assert not list((veo.directory / "analysis").rglob("*.mp4"))


def test_an_ordinary_window_reads_no_panorama(tmp_path, clips):
    media = WholePitchMedia(clips)
    veo, *_ = ready(tmp_path, media)
    veo.start("analysis", IDENTITY, reel={"start_s": 2.0, "duration_s": 3.0})
    status = veo.status()
    assert status["state"] == "done", status["message"]
    assert media.text_reads == []
    assert read_paths(media) == {path(FOLLOW_URL)}
    folder = veo.directory / "analysis" / status["analysis_ticket"]
    assert (folder / "sample.mp4").is_file()
    assert not (folder / "panorama.mp4").exists() and not (folder / "veo_camera.json").exists()
    assert "veo_calibration" not in json.loads((folder / "info.json").read_text())


# Reported 29 Nov 2026 by the analytics-engine session on real Leamington windows: a cut could
# start at 0.033 s (one frame late), so every frame's time named the next camera-path row
# (worker camera check 3.08 px median instead of 0.71). Seeking half a frame early leaves the
# first frame on a rounding edge; on this synthetic clip every third start frame fell over it.


def video_start(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=start_time", "-of", "json", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout  # fmt: skip
    return float(json.loads(out)["streams"][0]["start_time"])


@pytest.mark.parametrize("audio", [False, True], ids=["panorama", "follow-cam"])
def test_every_cut_starts_on_its_first_frame_at_time_zero(tmp_path, clips, audio):
    from fractions import Fraction

    from app.connectors.veo._whole_pitch import _cut

    source = tmp_path / "source.mp4"
    source.write_bytes(clips["follow"])
    late = []
    for first in range(1, 13):
        target = tmp_path / f"cut-{first}.mp4"
        _cut(str(source), first, 3, Fraction(30000, 1001), target,
             audio=audio, crf="18", progress=lambda done: None)  # fmt: skip
        if video_start(target) != 0.0 or frame_numbers(target, (160, 120)) != [
            first,
            first + 1,
            first + 2,
        ]:
            late.append(first)
    assert late == []


def h264_level(path: Path) -> int:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=level",
         "-of", "json", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout  # fmt: skip
    return int(json.loads(out)["streams"][0]["level"])


def test_the_follow_cam_cut_declares_a_level_iphones_play(tmp_path, clips):
    """12 Dec 2026: whole-pitch follow-cam windows came out tagged H.264 level 6.2 (libx264
    picks the level itself when frames keep their own times), and the owner's iPhone read the
    file's header and stopped. Level 4.2 is Apple's ceiling for broad playback and covers 1080p60.
    The panorama cut is only read by the worker, so it is left to libx264."""
    from fractions import Fraction

    from app.connectors.veo._whole_pitch import _cut

    source = tmp_path / "source.mp4"
    source.write_bytes(clips["follow"])
    follow, panorama = tmp_path / "follow.mp4", tmp_path / "panorama.mp4"
    _cut(str(source), 5, 30, Fraction(30000, 1001), follow,
         audio=True, crf="18", progress=lambda done: None)  # fmt: skip
    _cut(str(source), 5, 30, Fraction(30000, 1001), panorama,
         audio=False, crf="20", progress=lambda done: None)  # fmt: skip
    assert h264_level(follow) == 42
    assert h264_level(panorama) != 42  # negative control: the setting is the follow-cam's own


@pytest.mark.parametrize("audio", [False, True], ids=["panorama", "follow-cam"])
def test_a_cut_keeps_every_frame_without_an_edit_list(tmp_path, clips, audio):
    """12 Dec 2026, Cropredy window 31:57: the follow-cam held 17,982 frames but decoded 17,981.
    Its last frame had no duration and one frame of Veo's source came a tick early, so the mp4
    edit list ended on the last frame's own start time and players dropped it; the worker then
    refused the window. With no edit list every stored frame plays, whatever the last one's
    duration; negative composition offsets keep the first frame at 0."""
    from fractions import Fraction

    from app.connectors.veo._whole_pitch import _cut

    source = tmp_path / "source.mp4"
    source.write_bytes(clips["follow"])
    target = tmp_path / "cut.mp4"
    _cut(str(source), 7, 31, Fraction(30000, 1001), target,
         audio=audio, crf="18", progress=lambda done: None)  # fmt: skip
    assert b"elst" not in target.read_bytes()
    assert video_start(target) == 0.0
    assert frame_numbers(target, (160, 120)) == list(range(7, 38))


def test_a_follow_cam_cut_with_sound_lasts_as_long_as_its_frames(tmp_path, clips):
    """12 Dec 2026: with no edit list the AAC encoder's 1,024 priming samples stayed in the
    sound track, so the sound ran 13 ms past the last frame. The worker reads the clip's length
    from the container (the longer track), found a frame rate that was not the camera file's
    and refused five Cropredy windows. The clip lasts count or count - 1 frame times (the
    worker's own test), and the sound is kept."""
    from fractions import Fraction

    from app.connectors.veo._whole_pitch import _cut

    plain = tmp_path / "plain.mp4"
    plain.write_bytes(clips["follow"])
    source = tmp_path / "source.mp4"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(plain), "-f", "lavfi", "-i",
         "sine=frequency=440:sample_rate=44100", "-map", "0:v", "-map", "1:a", "-c:v", "copy",
         "-c:a", "aac", "-shortest", str(source)],
        check=True,
    )  # fmt: skip
    fps = Fraction(30000, 1001)
    target = tmp_path / "cut.mp4"
    _cut(str(source), 7, 31, fps, target, audio=True, crf="18", progress=lambda done: None)
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type",
         "-of", "json", str(target)],
        capture_output=True, text=True, check=True,
    ).stdout  # fmt: skip
    probe = json.loads(out)
    assert [s["codec_type"] for s in probe["streams"]] == ["video", "audio"]
    length = float(probe["format"]["duration"])
    assert any(abs(length - n / fps) <= 0.25 / fps for n in (31, 30)), length


def test_a_cut_that_starts_late_is_refused_not_published(tmp_path, clips, monkeypatch):
    from app.connectors.veo import _whole_pitch

    real = _whole_pitch._cut

    def late_cut(source, first, count, fps, target, **options):  # type: ignore[no-untyped-def]
        real(source, first, count, fps, target, **options)
        shifted = target.with_name("shifted.mp4")
        subprocess.run(
            ["ffmpeg", "-v", "error", "-i", str(target), "-c", "copy",
             "-output_ts_offset", "0.0333667", str(shifted)],
            check=True,
        )  # fmt: skip
        shifted.replace(target)

    monkeypatch.setattr(_whole_pitch, "_cut", late_cut)
    media = WholePitchMedia(clips)
    veo, *_ = ready(tmp_path, media)
    status = run(veo)
    assert status["state"] == "error"
    assert "first frame" in status["message"]
    folder = next((veo.directory / "analysis").iterdir())
    assert not (folder / "panorama.mp4").exists() and not (folder / "sample.mp4").exists()


def test_a_whole_pitch_window_leaves_no_second_part_links_behind(tmp_path, clips):
    media = WholePitchMedia(clips)
    veo, *_ = ready(tmp_path, media)
    status = run(veo, start_s=2.0, duration_s=3.0)
    assert status["state"] == "done", status["message"]
    folder = veo.directory / "analysis" / status["analysis_ticket"]
    assert sorted(p.name for p in folder.iterdir()) == [
        "info.json",
        "panorama.mp4",
        "sample.mp4",
        "veo_camera.json",
    ]
    assert (folder / "panorama.mp4").stat().st_nlink == 1
    assert (folder / "sample.mp4").stat().st_nlink == 1
