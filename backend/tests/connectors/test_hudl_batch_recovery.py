"""Owner report 2026-12-16: "i created a highlight reel but cant find it". The reel failed at
06:58 (one part did not encode), the helper restarted at 07:02 for a release and the error
went with it: the helper showed "idle", its log held nothing and ~1.3 GB of scratch stayed
on the network share. A failed or interrupted reel now says so, after a restart too, and
names its cause in the helper log; stale scratch folders are swept at startup."""

import errno
import logging
import os
import shutil
import threading
import time
from pathlib import Path
from subprocess import CompletedProcess
from unittest.mock import MagicMock, patch

from app.connectors import hudl_batch
from app.connectors.hudl_browser import BrowserConnection
from app.connectors.hudl_browser._scratch import sweep_scratch
from app.connectors.hudl_capture import CaptureError

MOMENTS = [{"id": "a", "category": "Goal", "time_s": 1, "duration_s": 1}]
PART_FAILED = "A reel part could not be encoded; nothing was saved."


def _connection(tmp_path: Path) -> BrowserConnection:
    catalogue = MagicMock()
    catalogue.find.side_effect = lambda i: {"id": i, "title": "260712 U11 v Cambridge (A)"}
    connection = BrowserConnection(MagicMock(), catalogue, tmp_path / "inbox")
    connection.details.write("m1", {"moments": MOMENTS, "tag_status": "synced"})
    return connection


def _wait(connection: BrowserConnection) -> None:
    for _ in range(400):
        if not connection.status()["busy"]:
            break
        time.sleep(0.02)


def _failed_reel(tmp_path: Path, error: BaseException) -> BrowserConnection:
    connection = _connection(tmp_path)

    def prepare(identity):
        raise error

    with patch.object(connection, "_prepare_stream", side_effect=prepare):
        connection.start_batch([{"match_id": "m1", "codes": ["Goal"]}], reel={"name": "R"})
        _wait(connection)
    connection._executor.shutdown()
    return connection


def test_a_failed_reel_names_its_reason_in_the_helper_log(tmp_path, caplog):
    with caplog.at_level(logging.WARNING):
        connection = _failed_reel(tmp_path, CaptureError(PART_FAILED))
    assert connection.status()["message"] == PART_FAILED
    assert PART_FAILED in caplog.text


def test_a_failed_reel_is_marked_as_a_reel_failure(tmp_path):
    status = _failed_reel(tmp_path, CaptureError(PART_FAILED)).status()
    assert status["state"] == "error"
    assert status["failed_kind"] == "reel"


def test_a_reel_failure_survives_a_helper_restart(tmp_path):
    _failed_reel(tmp_path, CaptureError(PART_FAILED))
    restarted = _connection(tmp_path).status()
    assert restarted["state"] == "error"
    assert restarted["failed_kind"] == "reel"
    assert PART_FAILED in restarted["message"]


def test_a_restored_failure_is_shown_once(tmp_path):
    _failed_reel(tmp_path, CaptureError(PART_FAILED))
    _connection(tmp_path)
    assert _connection(tmp_path).status()["state"] == "idle"


def test_a_reel_cut_short_by_a_restart_says_so_after_it(tmp_path):
    connection = _connection(tmp_path)
    release = threading.Event()

    def prepare(identity):
        release.wait(5)
        raise CaptureError("stopped by the test")

    with patch.object(connection, "_prepare_stream", side_effect=prepare):
        connection.start_batch([{"match_id": "m1", "codes": ["Goal"]}], reel={"name": "R"})
        restarted = _connection(tmp_path).status()
        release.set()
        _wait(connection)
    connection._executor.shutdown()
    assert restarted["state"] == "error"
    assert restarted["failed_kind"] == "reel"
    assert "restarted" in restarted["message"]


def test_a_finished_or_new_helper_starts_idle(tmp_path):
    # Negative control for the three above: nothing recorded, nothing restored.
    assert _connection(tmp_path).status()["state"] == "idle"
    assert _connection(tmp_path).status().get("failed_kind") is None


def test_a_new_reel_clears_the_last_failure(tmp_path):
    connection = _failed_reel(tmp_path, CaptureError(PART_FAILED))
    connection = _connection(tmp_path)
    assert connection.status()["failed_kind"] == "reel"
    slow = patch.object(connection, "_prepare_stream", side_effect=lambda i: time.sleep(0.3))
    with slow:
        connection.start_batch([{"match_id": "m1", "codes": ["Goal"]}], reel={"name": "R"})
        assert connection.status().get("failed_kind") is None
        _wait(connection)
    connection._executor.shutdown()


def test_a_failed_ffmpeg_logs_the_end_of_its_error_output(caplog):
    failed = CompletedProcess([], 1, b"", b"x" * 2000 + b"card.webm: Invalid data found")
    run = patch.object(hudl_batch.subprocess, "run", return_value=failed)
    with caplog.at_level(logging.WARNING), run:
        assert hudl_batch._ffmpeg(["-i", "card.webm", "out.mp4"]) is False
    assert "Invalid data found" in caplog.text
    assert "x" * 1000 not in caplog.text  # only the end, not the whole output


def test_a_failed_ffmpeg_log_holds_no_address(caplog):
    # Veo cuts read through a local relay address; no address goes in the log (rule 1).
    stderr = b"http://127.0.0.1:5123/relay/SECRET_TOKEN: Connection refused"
    failed = CompletedProcess([], 1, b"", stderr)
    run = patch.object(hudl_batch.subprocess, "run", return_value=failed)
    with caplog.at_level(logging.WARNING), run:
        hudl_batch._ffmpeg(["-i", "x", "y.mp4"])
    assert "Connection refused" in caplog.text  # negative control: the line was logged
    assert "SECRET_TOKEN" not in caplog.text
    assert "127.0.0.1" not in caplog.text


def test_a_working_ffmpeg_logs_nothing(caplog):
    ok = CompletedProcess([], 0, b"", b"")
    run = patch.object(hudl_batch.subprocess, "run", return_value=ok)
    with caplog.at_level(logging.WARNING), run:
        assert hudl_batch._ffmpeg(["-i", "a.mp4", "b.mp4"]) is True
    assert caplog.text == ""


def test_a_reel_part_failure_is_not_hidden_by_a_failed_scratch_cleanup(tmp_path):
    # On the SMB share a deleted file another process holds open stays as .smbdeleteXXXX
    # and its folder cannot be removed; that must not replace the reel's own error.
    real = shutil.rmtree

    def stuck(path, *args, onexc=None, **kwargs):
        real(path, *args, onexc=onexc, **kwargs)
        if ".reel-" in str(path) and onexc is not None:
            try:  # as shutil.rmtree: the handler runs while the OSError is being handled
                raise OSError(errno.ENOTEMPTY, "Directory not empty", str(path))
            except OSError as error:
                onexc(os.rmdir, str(path), error)

    (tmp_path / "reels").mkdir()
    part = tmp_path / "moment.mp4"
    part.write_bytes(b"not a video")
    info = MagicMock(width=1920, height=1080, fps=25.0, audio_codec="aac")
    with (
        patch.object(hudl_batch, "probe", return_value=info),
        patch.object(hudl_batch, "_ffmpeg", return_value=False),
        patch("shutil.rmtree", side_effect=stuck),
    ):
        try:
            hudl_batch.assemble_reel([part], tmp_path / "reels" / "R.mp4")
        except CaptureError as error:
            assert "could not be encoded" in str(error)
        else:
            raise AssertionError("the reel should have failed")


def _aged(path: Path, hours: float) -> Path:
    path.mkdir(parents=True)
    then = time.time() - hours * 3600
    os.utime(path, (then, then))
    return path


def test_startup_sweeps_old_scratch_folders(tmp_path):
    old = [
        _aged(tmp_path / "reels" / ".batch-x19hf1a6", 30),
        _aged(tmp_path / "reels" / ".reel-0ikvqm2h", 30),
        _aged(tmp_path / "moments" / ".hudl-clips-abc", 30),
        _aged(tmp_path / ".hudl-download-abc", 30),
        _aged(tmp_path / "reels" / ".veo-reel-abc", 30),
    ]
    (old[0] / "match-0001").mkdir()
    (old[0] / "match-0001" / "moment-0001.mp4").write_bytes(b"x")
    then = time.time() - 30 * 3600
    os.utime(old[0], (then, then))  # adding its contents touched it
    removed = sweep_scratch(tmp_path)
    assert sorted(removed) == sorted(old)
    assert not any(p.exists() for p in old)


def test_startup_keeps_recent_scratch_and_everything_else(tmp_path):
    recent = _aged(tmp_path / "reels" / ".batch-recent", 1)
    reel = tmp_path / "reels" / "R.mp4"
    reel.write_bytes(b"a finished reel")
    then = time.time() - 30 * 3600
    os.utime(reel, (then, then))
    part = tmp_path / ".x.part"  # a kept failed download (golden rule 4) is not scratch
    part.write_bytes(b"x")
    os.utime(part, (then, then))
    library = _aged(tmp_path / "Media library", 30)
    lookalike = _aged(tmp_path / "reels" / "batch-not-hidden", 30)
    deep = _aged(tmp_path / "Media library" / "x" / ".batch-deep", 30)
    assert sweep_scratch(tmp_path) == []
    assert all(p.exists() for p in (recent, reel, part, library, lookalike, deep))


def test_sweep_of_a_missing_folder_does_nothing(tmp_path):
    assert sweep_scratch(tmp_path / "share-not-mounted") == []


def test_the_helper_sweeps_its_download_folder_when_it_starts(tmp_path):
    from fastapi.testclient import TestClient

    from app.connectors.hudl_companion import create_companion

    stale = _aged(tmp_path / "inbox" / "reels" / ".reel-0ikvqm2h", 30)
    recent = _aged(tmp_path / "inbox" / "reels" / ".reel-running", 0)
    app = create_companion(tmp_path / "inbox")
    assert stale.exists()  # nothing is swept before the helper starts
    with TestClient(app):
        for _ in range(200):
            if not stale.exists():
                break
            time.sleep(0.01)
    assert not stale.exists()
    assert recent.exists()
