"""Spec 1050 (owner request 4 December 2026): a downloaded match made again with the player's
graphics burned in. Synthetic video and images only; nothing here talks to Hudl or Veo."""

from __future__ import annotations

import base64
import subprocess
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.connectors.graphics_export import Layer, check, render
from app.connectors.hudl_capture import CaptureError
from app.connectors.hudl_companion import create_companion

ORIGIN = {"Origin": "http://127.0.0.1:8765"}


def _png(tmp_path: Path, colour: str, size: str) -> bytes:
    out = tmp_path / f"{colour}-{size}.png"
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i",
         f"color=c={colour}:s={size}", "-frames:v", "1", str(out)],
        check=True,
    )  # fmt: skip
    return out.read_bytes()


def _pixel(video: Path, at: float, x: int, y: int) -> tuple[int, int, int]:
    raw = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-ss", str(at), "-i", str(video),
         "-frames:v", "1", "-vf", f"crop=2:2:{x}:{y},format=rgb24", "-f", "rawvideo", "-"],
        check=True, capture_output=True,
    ).stdout  # fmt: skip
    return raw[0], raw[1], raw[2]


def _near(rgb: tuple[int, int, int], want: tuple[int, int, int]) -> bool:
    return all(abs(a - b) < 40 for a, b in zip(rgb, want, strict=True))


def test_check_refuses_what_ffmpeg_would_misdraw(tmp_path):
    red, small = _png(tmp_path, "red", "960x540"), _png(tmp_path, "blue", "100x50")
    ok = Layer(x=0, y=0, spans=[(0, 2, 0), (2, 4, 0)])
    check([red], [ok])  # contiguous from 0, one size, inside the frame
    with pytest.raises(CaptureError):
        check([b"not a png"], [ok])
    with pytest.raises(CaptureError):  # two sizes in one layer
        check([red, small], [Layer(x=0, y=0, spans=[(0, 2, 0), (2, 4, 1)])])
    with pytest.raises(CaptureError):  # a gap
        check([red], [Layer(x=0, y=0, spans=[(0, 2, 0), (2.5, 4, 0)])])
    with pytest.raises(CaptureError):  # not from the start
        check([red], [Layer(x=0, y=0, spans=[(1, 2, 0)])])
    with pytest.raises(CaptureError):  # no such image
        check([red], [Layer(x=0, y=0, spans=[(0, 2, 3)])])
    with pytest.raises(CaptureError):  # off the frame
        check([red], [Layer(x=1000, y=0, spans=[(0, 2, 0)])])


def test_render_draws_each_image_for_its_span_scaled_to_the_video(tmp_path, tiny_video):
    # tiny_video is 320x240, 4 s: a 960x540 image at (0, 0) of the 1920x1080 frame covers
    # the top-left 160x120.
    red, blue = _png(tmp_path, "red", "960x540"), _png(tmp_path, "blue", "960x540")
    before = tiny_video.read_bytes()
    out = tmp_path / "out.mp4"
    seen: list[float] = []
    render(tiny_video, [red, blue], [Layer(x=0, y=0, spans=[(0, 2, 0), (2, 4, 1)])], out,
           progress=seen.append)  # fmt: skip
    assert _near(_pixel(out, 1.0, 20, 20), (255, 0, 0))
    assert _near(_pixel(out, 3.0, 20, 20), (0, 0, 255))
    # Outside the box the match is untouched (testsrc is not red or blue at the far corner).
    assert not _near(_pixel(out, 1.0, 300, 220), (255, 0, 0))
    assert tiny_video.read_bytes() == before
    assert seen and seen[-1] == pytest.approx(1.0)


def _companion(tmp_path, tiny_video):
    app = create_companion(tmp_path / "inbox")
    root = app.state.downloads.folder
    root.mkdir(parents=True, exist_ok=True)
    match = root / "hudl-abc-highest-1080p.mp4"
    match.write_bytes(tiny_video.read_bytes())
    app.state.account.index.record("match", "m1", "261108 NL v Stoke City (H)", match, root, [])
    return app, match


def test_route_makes_an_indexed_reel_from_the_downloaded_match(tmp_path, tiny_video):
    app, match = _companion(tmp_path, tiny_video)
    before = match.read_bytes()
    image = base64.b64encode(_png(tmp_path, "red", "400x60")).decode()
    body = {"match_id": "m1", "title": "261108 NL v Stoke City (H)", "images": [image],
            "layers": [{"x": 1460, "y": 40, "spans": [[0, 4, 0]]}]}  # fmt: skip
    with TestClient(app, base_url="http://127.0.0.1:8766") as client:
        started = client.post("/graphics/export", json=body, headers=ORIGIN)
        assert started.status_code == 202, started.text
        for _ in range(300):
            status = client.get("/graphics/export", headers=ORIGIN).json()
            if status["state"] in {"done", "error"}:
                break
            time.sleep(0.1)
        assert status["state"] == "done", status
        listed = client.get("/downloads/index", headers=ORIGIN).json()
    reel = next(e for e in listed if e["kind"] == "reel")
    assert reel["match_id"] == "m1"
    assert reel["file"] == "reels/NL v Stoke City - Match graphics - 2026-11-08.mp4"
    assert status["file"] == reel["file"]
    assert (app.state.downloads.folder / reel["file"]).is_file()
    assert match.read_bytes() == before


def test_route_refuses_a_match_that_is_not_downloaded(tmp_path, tiny_video):
    app, _ = _companion(tmp_path, tiny_video)
    image = base64.b64encode(_png(tmp_path, "red", "400x60")).decode()
    body = {"match_id": "other", "title": "x", "images": [image],
            "layers": [{"x": 0, "y": 0, "spans": [[0, 4, 0]]}]}  # fmt: skip
    with TestClient(app, base_url="http://127.0.0.1:8766") as client:
        refused = client.post("/graphics/export", json=body, headers=ORIGIN)
    assert refused.status_code == 400
    assert "Download the full match first" in refused.json()["detail"]


def _layers(tmp_path):
    red = _png(tmp_path, "red", "960x540")
    return [red], [Layer(x=0, y=0, spans=[(0, 4, 0)])]


def test_render_never_pipes_ffmpeg_stderr_it_does_not_read(tmp_path, tiny_video, monkeypatch):
    """An unread stderr pipe fills and stalls ffmpeg for good on a long match."""
    from app.connectors import graphics_export

    real = subprocess.Popen
    seen: list[object] = []

    def spy(command, **kwargs):
        if "-progress" in command:  # the render itself, not ffprobe
            seen.append(kwargs.get("stderr"))
        return real(command, **kwargs)

    monkeypatch.setattr(graphics_export.subprocess, "Popen", spy)
    images, layers = _layers(tmp_path)
    render(tiny_video, images, layers, tmp_path / "out.mp4")
    assert seen == [subprocess.DEVNULL]


def test_a_failure_while_reading_progress_stops_ffmpeg(tmp_path, tiny_video):
    processes: list[subprocess.Popen] = []

    def broken(_: float) -> None:
        raise RuntimeError("the page went away")

    images, layers = _layers(tmp_path)
    out = tmp_path / "out.mp4"
    with pytest.raises(RuntimeError):
        render(tiny_video, images, layers, out, progress=broken, started=processes.append)
    assert len(processes) == 1
    assert processes[0].poll() is not None  # not left running
    assert not out.exists()


def test_an_output_that_is_not_video_is_not_published(tmp_path, tiny_video, monkeypatch):
    """ffmpeg's exit code alone is not verification: a file that does not probe as video
    with a duration is never published."""
    from app.connectors import graphics_export

    real = subprocess.Popen

    def junk(command, **kwargs):
        if "-progress" not in command:  # ffprobe runs as it is
            return real(command, **kwargs)
        return real(["/bin/sh", "-c", 'printf junk > "$0"', command[-1]], **kwargs)

    monkeypatch.setattr(graphics_export.subprocess, "Popen", junk)
    images, layers = _layers(tmp_path)
    out = tmp_path / "out.mp4"
    with pytest.raises(CaptureError):
        render(tiny_video, images, layers, out)
    assert not out.exists()
