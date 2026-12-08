"""The clip-progress reader, fed scripted ffmpeg output so it does not depend on how fast
this machine encodes. Real ffmpeg writes a progress block every 0.5 s; on a fast Mac a short
synthetic clip finished before the first one (ffmpeg 9.1, 8 December 2026), so the in-between
reports are checked here rather than through a real encode."""

from __future__ import annotations

import stat
from pathlib import Path

import pytest

from app.connectors.veo._encoding import encode


def _fake_ffmpeg(
    folder: Path, monkeypatch: pytest.MonkeyPatch, lines: list[str], code: int = 0
) -> None:
    script = folder / "ffmpeg"
    body = "".join(f"printf '%s\\n' '{line}'\n" for line in lines)
    script.write_text(f"#!/bin/sh\n{body}exit {code}\n")
    script.chmod(script.stat().st_mode | stat.S_IXUSR)
    monkeypatch.setenv("PATH", f"{folder}")


def test_reports_each_measured_time_in_order_within_the_total(tmp_path, monkeypatch):
    _fake_ffmpeg(tmp_path, monkeypatch, [
        "frame=10", "out_time_us=1000000", "progress=continue",
        "out_time_us=N/A", "out_time_us=2500000", "out_time_us=2000000", "progress=continue",
        "out_time_us=6000000", "progress=end",
    ])  # fmt: skip
    reports: list[float] = []
    assert encode(["-i", "in.mp4", "out.mp4"], 5.0, reports.append) is True
    # Starts at 0; a value that goes backwards does not move it back; past the end stops at 5.
    assert reports == [0.0, 1.0, 2.5, 2.5, 5.0]


def test_a_failed_encode_says_so(tmp_path, monkeypatch):
    _fake_ffmpeg(tmp_path, monkeypatch, ["out_time_us=1000000"], code=1)
    reports: list[float] = []
    assert encode(["-i", "in.mp4", "out.mp4"], 5.0, reports.append) is False
    assert reports == [0.0, 1.0]
