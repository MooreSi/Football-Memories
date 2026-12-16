"""Owner report 2026-12-16: "A reel part could not be encoded; nothing was saved" on the
admin library. The hosted capture container (2.5 GiB cap) had the reel's ffmpeg killed
for memory twice (exit -9, cgroup oom_kill 2): the encode pool was sized from the cap minus
300 MB, but the open Hudl browser session already used much of it. The pool is now sized
from the memory actually free, and a part killed mid-encode is tried again on its own."""

import threading
import time
from pathlib import Path

import pytest

from app.connectors import hudl_batch
from app.connectors.hudl_batch import assemble_reel
from app.connectors.hudl_capture import CaptureError
from app.services.encode_pool import memory_free, parallel_encodes
from app.services.media import probe

GIB = 1024**3
MIB = 1024**2


def _cgroup(tmp_path: Path, limit: str, current: str | None) -> tuple[Path, Path]:
    limit_file, current_file = tmp_path / "memory.max", tmp_path / "memory.current"
    limit_file.write_text(limit)
    if current is not None:
        current_file.write_text(current)
    return limit_file, current_file


def test_free_memory_is_the_limit_less_what_the_container_already_uses(tmp_path):
    limit, current = _cgroup(tmp_path, f"{int(2.5 * GIB)}\n", f"{int(1.2 * GIB)}\n")
    assert memory_free(limit, current) == int(2.5 * GIB) - int(1.2 * GIB)


def test_no_limit_means_no_known_free_memory(tmp_path):
    limit, current = _cgroup(tmp_path, "max\n", f"{GIB}\n")
    assert memory_free(limit, current) is None


def test_an_unreadable_usage_falls_back_to_the_limit(tmp_path):
    limit, current = _cgroup(tmp_path, f"{GIB}\n", None)
    assert memory_free(limit, current) == GIB
    current.write_text("garbage")
    assert memory_free(limit, current) == GIB


def test_usage_above_the_limit_leaves_no_free_memory(tmp_path):
    limit, current = _cgroup(tmp_path, f"{GIB}\n", f"{2 * GIB}\n")
    assert memory_free(limit, current) == 0


def test_the_admin_container_with_its_browser_open_encodes_one_1080p_part_at_a_time(tmp_path):
    # Measured 16 Dec: cap 2.5 GiB; a 1080p part encode peaks near 570-760 MB.
    limit, current = _cgroup(tmp_path, f"{int(2.5 * GIB)}\n", f"{1200 * MIB}\n")
    free = memory_free(limit, current)
    assert parallel_encodes(parts=20, width=1920, height=1080, cpus=10, memory_bytes=free) == 1
    # Negative control: sized from the cap alone, as before, it ran two.
    assert parallel_encodes(20, 1920, 1080, 10, int(2.5 * GIB)) == 2


def test_reel_assembly_sizes_its_pool_from_free_memory(tiny_video, tmp_path, monkeypatch):
    seen: list[int | None] = []
    monkeypatch.setattr(hudl_batch, "memory_free", lambda: 123 * MIB)
    real = hudl_batch.parallel_encodes

    def spy(parts, width, height, cpus, memory_bytes):
        seen.append(memory_bytes)
        return real(parts, width, height, cpus, memory_bytes)

    monkeypatch.setattr(hudl_batch, "parallel_encodes", spy)
    assemble_reel([tiny_video], tmp_path / "reel.mp4")
    assert seen == [123 * MIB]


def _killed_once(monkeypatch, victim: Path, times: int = 1):
    """The first `times` encodes of `victim` die part-way (a partial file, exit -9)."""
    real = hudl_batch._ffmpeg
    lock = threading.Lock()
    state = {"active": 0, "kills": 0, "alone_retry": None}

    def spy(arguments):
        if "concat" in arguments:
            return real(arguments)
        source, target = arguments[arguments.index("-i") + 1], Path(arguments[-1])
        with lock:
            state["active"] += 1
            active = state["active"]
        try:
            if source == str(victim):
                if state["kills"] < times:
                    state["kills"] += 1
                    target.write_bytes(b"half an mp4")
                    time.sleep(0.1)
                    return False
                state["alone_retry"] = active == 1
            time.sleep(0.1)
            return real(arguments)
        finally:
            with lock:
                state["active"] -= 1

    monkeypatch.setattr(hudl_batch, "_ffmpeg", spy)
    monkeypatch.setattr(hudl_batch, "memory_free", lambda: None)
    monkeypatch.setattr(hudl_batch.os, "cpu_count", lambda: 9)
    return state


def test_a_part_killed_mid_encode_is_tried_again_alone(
    tiny_video, other_tiny_video, tmp_path, monkeypatch
):
    state = _killed_once(monkeypatch, other_tiny_video)
    output = tmp_path / "reel.mp4"
    assemble_reel([tiny_video, other_tiny_video, tiny_video], output)
    assert state["kills"] == 1
    assert state["alone_retry"] is True
    assert output.is_file() and probe(output).video_codec == "h264"


def test_a_part_that_fails_again_alone_still_saves_nothing(
    tiny_video, other_tiny_video, tmp_path, monkeypatch
):
    state = _killed_once(monkeypatch, other_tiny_video, times=2)
    output = tmp_path / "reel.mp4"
    with pytest.raises(CaptureError, match="could not be encoded; nothing was saved"):
        assemble_reel([tiny_video, other_tiny_video], output)
    assert state["kills"] == 2
    assert not output.exists()
