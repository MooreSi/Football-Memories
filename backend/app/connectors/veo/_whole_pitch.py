"""Spec 880: a whole-pitch analysis window for Video Lab, read-only.

The same frames of Veo's follow-cam and of its fixed two-lens panorama, with Veo's lens
calibration and the follow-cam's camera path for those frames (`veo_camera.json`). Reads: one
read of the match's video list (the connection's own), Veo's two small analysis files, and
range reads of both renders through private relays, one render at a time and never more than
`VEO_PARALLEL_READS` reads at once, as a normal analysis window. Nothing is downloaded in full.
A follow-cam already saved on this computer is read locally and never replaced; if its frames
do not match Veo's camera path the window stops rather than reading Veo instead. Addresses
stay in memory: never in a file, a status line or an error. Nothing on Veo changes.
"""

from __future__ import annotations

import hashlib
import json
import subprocess
import threading
from collections.abc import Callable, Iterator
from contextlib import ExitStack, contextmanager
from fractions import Fraction
from pathlib import Path
from typing import TYPE_CHECKING, Any

from app.connectors.hudl_capture import CaptureError
from app.services.publish import publish_new

from ._encoding import encode
from ._ranges import RelayState, range_relay
from ._reels import VEO_PARALLEL_READS
from ._sources import _entry, check_calibration, check_camera_path

if TYPE_CHECKING:
    from ._connection import VeoConnection

RELAY_TIMEOUT = ["-rw_timeout", "60000000"]  # a stalled relay read ends the job


def _sources(
    connection: VeoConnection, identity: str
) -> tuple[str, dict[str, Any], list[list[float]]]:
    """The panorama's address, Veo's calibration and camera path, from one video-list read.
    The follow-cam address is remembered by the connection for the follow-cam relay."""
    videos = connection._video_list(identity)
    panorama, standard = _entry(videos, "panorama"), _entry(videos, "standard")
    if panorama is None:
        raise CaptureError(
            "This match has no whole-pitch video on Veo. Analyse it without Whole pitch."
        )
    if standard is None:
        raise CaptureError("Veo has no follow-cam video for this match. Nothing was fetched.")
    settings, path = panorama.get("render_settings"), standard.get("camera_directions")
    if not isinstance(settings, str) or not isinstance(path, str):
        raise CaptureError(
            "Veo lists no lens calibration or camera path for this match. Nothing was fetched."
        )
    connection._remember(identity, videos)
    body = connection._media.media_text(settings)
    calibration = check_calibration(body)
    if b"://" in body:  # a calibration is numbers; an address must never reach a file
        raise CaptureError("Veo's lens calibration is not in the expected form; nothing was kept.")
    text = connection._media.media_text(path)
    check_camera_path(text)
    rows = [[float(v) for v in line.split(",")] for line in text.decode().splitlines() if line]
    return str(panorama["url"]), calibration, rows


@contextmanager
def _relay(
    connection: VeoConnection, url: str, reads: threading.BoundedSemaphore
) -> Iterator[tuple[str, RelayState]]:
    def fetch(start: int, end: int | None) -> tuple[int, int, bytes]:
        with reads:
            return connection._media.media_range(url, start, end)  # type: ignore[no-any-return]

    with range_relay(fetch) as relay:
        yield relay


def _frames(source: str, name: str) -> tuple[int, Fraction]:
    """Frame count and rate from the video's index (CaptureError if it cannot be read)."""
    remote = RELAY_TIMEOUT if source.startswith("http://127.0.0.1:") else []
    proc = subprocess.run(  # noqa: S603 (fixed ffprobe arguments; a local file or our relay)
        [
            "ffprobe",
            "-v",
            "error",
            *remote,
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=nb_frames,avg_frame_rate",
            "-of",
            "json",
            source,
        ],
        capture_output=True,
        text=True,
        timeout=180,
        check=False,
    )
    try:
        stream = json.loads(proc.stdout or "{}")["streams"][0]
        frames, rate = int(stream["nb_frames"]), Fraction(stream["avg_frame_rate"])
    except (KeyError, IndexError, ValueError, ZeroDivisionError, TypeError):
        raise CaptureError(f"The {name} video could not be read; nothing was cut.") from None
    if frames <= 0 or rate <= 0:
        raise CaptureError(f"The {name} video could not be read; nothing was cut.")
    return frames, rate


def _start(path: Path) -> float | None:
    """When a prepared clip's video starts (None if it cannot be read)."""
    proc = subprocess.run(  # noqa: S603 (fixed ffprobe arguments, our own file)
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=start_time", "-of", "json", str(path)],
        capture_output=True, text=True, timeout=60, check=False,
    )  # fmt: skip
    try:
        return float(json.loads(proc.stdout or "{}")["streams"][0]["start_time"])
    except (KeyError, IndexError, ValueError, TypeError):
        return None


# The follow-cam is what people watch: left to itself libx264 tagged these windows level 6.2
# (frames keep their own times), which the owner's iPhone refused (12 Dec 2026). 4.2 covers
# 1080p60, Veo's follow-cam is 1080p.
PLAYABLE_LEVEL = ["-level:v", "4.2"]
# Every stored frame plays (12 Dec 2026, Cropredy 31:57 decoded one frame short): the last frame of
# a cut can have no duration, and a source frame a tick early then put the edit list's end on the
# last frame's own start. No edit list is written; negative composition offsets keep the first
# frame at 0 with B-frames (no B-frames made the files about 40% larger).
WHOLE_FRAMES = ["-use_editlist", "0"]
AAC_PRIMING = 1024  # samples the AAC encoder puts before the sound


def _cut(
    source: str,
    first: int,
    count: int,
    fps: Fraction,
    target: Path,
    *,
    audio: bool,
    crf: str,
    progress: Callable[[float], None],
) -> None:
    """Frames first .. first + count - 1, decoded exactly (input seek half a frame early).
    Each frame keeps its own time (no frame-rate conversion) and the clip is shifted so its
    first frame is at 0: seeking half a frame early leaves that frame on a rounding edge, and
    the default constant-rate output put every third start one frame late (0.033 s; found on
    real Leamington windows by the analytics-engine session, 29 Nov 2026)."""
    remote = RELAY_TIMEOUT if source.startswith("http://127.0.0.1:") else []
    # No edit list (WHOLE_FRAMES) keeps the AAC encoder's 1,024 priming samples in the sound,
    # 21 ms at 48 kHz. The first 21 ms of sound is dropped so it stays in step with the
    # pictures, and it ends one priming block before the frames do (a block's worth of padding
    # at most), so the clip is never longer than its frames: the worker checks its length
    # against the camera file's rate (five Cropredy windows refused, 12 Dec 2026).
    prime = AAC_PRIMING / 48000
    end = float((count - 1) / fps) - prime
    sound = ["-map", "0:a:0?",
             "-af", f"aresample=48000,asetpts=PTS-STARTPTS,atrim=start={prime:.6f}:end={end:.6f},"
                    "asetpts=PTS-STARTPTS",
             "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"]  # fmt: skip
    arguments = [
        *remote,
        "-ss", f"{max(0.0, float((first - Fraction(1, 2)) / fps)):.6f}",
        "-i", source,
        "-frames:v", str(count),
        "-map", "0:v:0", "-fps_mode:v", "passthrough", "-vf", "setpts=PTS-STARTPTS",
        *(sound if audio else ["-an"]),  # the sound is trimmed to the frames above
        "-c:v", "libx264", "-preset", "veryfast", "-crf", crf, "-pix_fmt", "yuv420p",
        *(PLAYABLE_LEVEL if audio else []),
        *WHOLE_FRAMES,
        "-movflags", "+faststart+negative_cts_offsets",
        str(target),
    ]  # fmt: skip
    if not encode(arguments, float(count / fps), progress) or not target.is_file():
        raise CaptureError("The whole-pitch window could not be prepared; nothing was published.")


def _part(path: Path) -> dict[str, Any]:
    with path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    return {"sha256": digest, "size_bytes": path.stat().st_size}


def prepare(
    connection: VeoConnection, identity: str, start: float, duration: float, output: Path
) -> tuple[float, float, dict[str, Any]]:
    """Cut the window into `output` (a new folder): `sample.part.mp4` (follow-cam, for the
    caller to verify and publish), `panorama.mp4` and `veo_camera.json`. Returns the first
    frame's time, the window's length and the `veo_calibration` block for `info.json`."""
    connection._report(message="Reading Veo's whole-pitch details…", progress=None)
    panorama_url, calibration, rows = _sources(connection, identity)
    reads = threading.BoundedSemaphore(VEO_PARALLEL_READS)  # shared by both relays
    saved = connection._saved_match(identity, connection._folder())
    relays: list[RelayState] = []

    def failed(error: CaptureError) -> CaptureError:
        # A refusal from Veo: say what Veo said, not that a file could not be read.
        failure = next((r.failure for r in relays if r.failure is not None), None)
        if failure is None:
            return error
        if isinstance(failure, CaptureError):
            return failure
        return CaptureError("Veo's video could not be read. Nothing was retried.")

    with ExitStack() as stack:
        if saved is not None:
            follow = str(saved)
        else:
            follow, relay = stack.enter_context(
                _relay(connection, connection._video_url(identity), reads)
            )
            relays.append(relay)
        panorama, relay = stack.enter_context(_relay(connection, panorama_url, reads))
        relays.append(relay)
        try:
            follow_frames, fps = _frames(follow, "follow-cam")
            panorama_frames, _ = _frames(panorama, "whole-pitch")
        except CaptureError as error:
            raise failed(error) from None
        if follow_frames != len(rows):
            if saved is not None:
                raise CaptureError(
                    f"The saved match has {follow_frames} frames but Veo's camera path has"
                    f" {len(rows)}; nothing was cut. Analyse it without Whole pitch."
                )
            raise CaptureError(
                f"Veo's camera path has {len(rows)} rows but the follow-cam has"
                f" {follow_frames} frames; nothing was cut."
            )
        if panorama_frames != len(rows):
            raise CaptureError(
                f"Veo's camera path has {len(rows)} rows but the whole-pitch video has"
                f" {panorama_frames} frames; nothing was cut."
            )
        first = round(start * fps)
        count = min(round(duration * fps), len(rows) - first)
        if first < 0 or count <= 0:
            raise CaptureError("The analysis window extends past this match.")
        seconds = float(count / fps)

        def report(label: str) -> Callable[[float], None]:
            def progress(done: float) -> None:
                fetched = sum(r.bytes for r in relays) / 1_000_000
                connection._report(
                    message=(
                        f"Preparing {label} · {done:.0f} of {seconds:.0f} seconds"
                        f" · {fetched:.1f} MB fetched from Veo"
                    ),
                    progress={"done": done, "total": seconds, "fraction": done / seconds},
                )

            return progress

        try:
            _cut(follow, first, count, fps, output / "sample.part.mp4",
                 audio=True, crf="18", progress=report("follow-cam"))  # fmt: skip
            _cut(panorama, first, count, fps, output / "panorama.part.mp4",
                 audio=False, crf="20", progress=report("whole pitch"))  # fmt: skip
        except CaptureError as error:
            raise failed(error) from None
        if any(r.failure is not None for r in relays):
            raise failed(CaptureError("Veo's video could not be read. Nothing was retried."))
    connection._report(message="Verifying the whole-pitch window…", progress=None)
    for part in (output / "sample.part.mp4", output / "panorama.part.mp4"):
        if _frames(str(part), "prepared")[0] != count:
            raise CaptureError(
                "The whole-pitch window was incomplete; its partial files were kept."
            )
        if _start(part) != 0.0:
            # One frame late would pair every frame with the next camera-path row.
            raise CaptureError(
                "The whole-pitch window did not start on its first frame; its partial files"
                " were kept."
            )
    publish_new(output / "panorama.part.mp4", output / "panorama.mp4")
    camera = {
        "version": 1,
        "calibration": calibration,
        "first_frame": first,
        "frames": count,
        "fps": float(fps),
        "path": rows[first : first + count],
    }
    with (output / "veo_camera.json").open("x") as out:
        json.dump(camera, out, allow_nan=False)
    block = {
        "first_frame": first,
        "frames": count,
        "fps": float(fps),
        "panorama": _part(output / "panorama.mp4"),
        "camera": _part(output / "veo_camera.json"),
    }
    return float(first / fps), seconds, block
