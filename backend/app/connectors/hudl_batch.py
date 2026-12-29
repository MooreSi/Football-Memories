"""Batch moment exports and highlight-reel assembly (spec 190, owner request 2026-11-10).

Title cards are short animated videos drawn and recorded in the browser (the Mac's
ffmpeg has no text renderer) and uploaded here. A reel is every part normalised to
one size, frame rate and audio layout, then joined without a further re-encode.
Parts are written in a hidden scratch folder beside the output and the finished
reel is linked into place only after it probes as valid H.264/AAC.
"""

from __future__ import annotations

import logging
import os
import re
import secrets
import subprocess
import tempfile
from collections.abc import Callable, Iterable
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path

from app.connectors import reel_transitions
from app.connectors.hudl_capture import CaptureError
from app.services.encode_pool import memory_free, parallel_encodes
from app.services.media import MediaError, MediaInfo, probe
from app.services.publish import publish_new

_VIDEO = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p"]
# Spec 1310: with a transition every part is encoded twice (normalised, then cut into
# bodies and joins), so the first pass keeps nearly everything.
_VIDEO_INTERMEDIATE = [
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "10",
    "-pix_fmt",
    "yuv420p",
]
# Spec 2100: every part says what its colours are, so no player has to guess at a join.
_COLOUR = [
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
    "-color_range", "tv",
]  # fmt: skip
_AUDIO = ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"]
_CARD_ID = re.compile(r"[A-Za-z0-9_-]{16,64}")
_VIDEO_SUFFIXES = (".webm", ".mp4")
# Spec 1350: the club crest over the footage, top right, sized and inset by the frame's
# height like a broadcaster's logo, slightly see-through.
BUG_HEIGHT = 0.12
BUG_MARGIN = 0.045
BUG_OPACITY = 0.9


class CardStore:
    """Uploaded title-card videos (and, spec 1350, the crest image laid over the
    footage), kept only until their reel is made."""

    MAX_BYTES = 25_000_000

    def __init__(self, folder: Path) -> None:
        self.folder = folder

    def save(self, data: bytes) -> str:
        if len(data) > self.MAX_BYTES:
            raise CaptureError("That title card is too large.")
        if data.startswith(b"\x1a\x45\xdf\xa3"):
            suffix = ".webm"
        elif len(data) > 12 and data[4:8] == b"ftyp":
            suffix = ".mp4"
        elif data.startswith(b"\x89PNG\r\n\x1a\n"):
            suffix = ".png"
        else:
            raise CaptureError("Title cards must be a WebM or MP4 video.")
        self.folder.mkdir(parents=True, exist_ok=True, mode=0o700)
        card_id = secrets.token_urlsafe(18)
        with (self.folder / f"{card_id}{suffix}").open("xb") as stream:
            stream.write(data)
        return card_id

    def path(self, card_id: str) -> Path:
        """A title-card video; a crest image is never played as a card."""
        return self._find(card_id, _VIDEO_SUFFIXES)

    def image(self, card_id: str) -> Path:
        """Spec 1350: the crest image laid over the footage; never a video."""
        return self._find(card_id, (".png",))

    def stinger(self, card_id: str) -> Path:
        """Spec 2100: the transition's still artwork, or a recorded one from an older page."""
        return self._find(card_id, (".png", *_VIDEO_SUFFIXES))

    def _find(self, card_id: str, suffixes: tuple[str, ...]) -> Path:
        if not _CARD_ID.fullmatch(card_id):
            raise CaptureError("Unknown title card.")
        for suffix in suffixes:
            candidate = self.folder / f"{card_id}{suffix}"
            if candidate.is_file() and not candidate.is_symlink():
                return candidate
        return self.folder / f"{card_id}.missing"

    def discard(self, card_ids: Iterable[str | None]) -> None:
        for card_id in card_ids:
            if card_id:
                try:
                    self._find(card_id, (*_VIDEO_SUFFIXES, ".png")).unlink(missing_ok=True)
                except CaptureError:
                    pass


def _ffmpeg(arguments: list[str]) -> bool:
    try:
        done = subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-n", *arguments],
            capture_output=True,
            timeout=1800,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        logging.getLogger(__name__).warning("Reel ffmpeg did not run: %s", type(error).__name__)
        return False
    if done.returncode != 0:
        # Owner report 2026-12-16: a reel part failed and nothing said why. No address
        # goes in the log (rule 1): Veo cuts read through a local relay.
        tail = (done.stderr or b"").decode(errors="replace").strip()[-400:]
        tail = re.sub(r"[a-z][a-z0-9+.-]*://\S+", "<address>", tail, flags=re.IGNORECASE)
        logging.getLogger(__name__).warning(
            "Reel ffmpeg failed (exit %s): %s", done.returncode, tail
        )
    return done.returncode == 0


def _card_info(path: Path) -> MediaInfo:
    import json

    try:
        done = subprocess.run(
            ["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", str(path)],
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        raise MediaError("ffprobe failed") from error
    streams = json.loads(done.stdout or "{}").get("streams", []) if done.returncode == 0 else []
    video = next((s for s in streams if s.get("codec_type") == "video"), None)
    audio = next((s for s in streams if s.get("codec_type") == "audio"), None)
    if video is None:
        raise MediaError(f"no video stream found in {path.name}")
    return MediaInfo(
        duration_s=0.0,
        size_bytes=path.stat().st_size,
        width=video.get("width"),
        height=video.get("height"),
        fps=None,
        video_codec=video.get("codec_name"),
        audio_codec=audio.get("codec_name") if audio else None,
        bitrate=None,
        container=None,
    )


# The rates cameras and browsers record at.
_RATES = (24000 / 1001, 24.0, 25.0, 30000 / 1001, 30.0, 50.0, 60000 / 1001, 60.0)


@dataclass(frozen=True)
class _Picture:
    rate: float | None
    coloured: bool


def _picture(path: Path) -> _Picture:
    """How a part's picture is timed and coloured; `coloured`: it says which colours.

    Spec 2100: a cut clip's *average* rate is its frame count over a length that includes
    a part of a frame at each end (24.3 for 25), and a reel made at that rate judders all
    through. The stream's own base rate is the camera's; failing that, the nearest rate
    anything records at."""
    import json

    try:
        done = subprocess.run(
            [
                "ffprobe", "-v", "error", "-select_streams", "v:0",
                "-show_entries", "stream=r_frame_rate,avg_frame_rate,color_space",
                "-print_format", "json", str(path),
            ],
            capture_output=True, text=True, timeout=60, check=False,
        )  # fmt: skip
        stream = (json.loads(done.stdout or "{}").get("streams") or [{}])[0]
    except (OSError, subprocess.TimeoutExpired, ValueError):
        return _Picture(None, False)

    def rate(key: str) -> float | None:
        try:
            return float(Fraction(stream.get(key) or "0"))
        except (ValueError, ZeroDivisionError):
            return None

    base, average = rate("r_frame_rate"), rate("avg_frame_rate")
    return _Picture(
        _standard(base, 0.002) or _standard(average, 0.2),
        stream.get("color_space") not in (None, "unknown", "reserved", "gbr"),
    )


def _standard(rate: float | None, tolerance: float) -> float | None:
    """The recording rate nearest `rate`, or None when none is within `tolerance` of it."""
    if not rate:
        return None
    near = min(_RATES, key=lambda r: abs(r - rate))
    return near if abs(near - rate) <= tolerance * rate else None


def _reel_rate(rates: list[float | None]) -> float:
    """The rate most of the moments were filmed at (the first of them when they tie)."""
    known = [r for r in rates if r]
    if not known:
        return 25.0
    most: float = max(known, key=known.count)
    return round(most, 3)


def _video_seconds(path: Path) -> float:
    """The video stream's own length (the container's can include trailing audio)."""
    import json

    try:
        done = subprocess.run(
            [
                "ffprobe", "-v", "error", "-select_streams", "v:0",
                "-show_entries", "stream=duration:format=duration",
                "-print_format", "json", str(path),
            ],
            capture_output=True, text=True, timeout=60, check=False,
        )  # fmt: skip
        found = json.loads(done.stdout or "{}")
        streams = found.get("streams") or [{}]
        value = streams[0].get("duration") or found.get("format", {}).get("duration")
        return float(value)
    except (OSError, subprocess.TimeoutExpired, ValueError, TypeError) as error:
        raise CaptureError("A reel part could not be read; nothing was saved.") from error


def _transitioned(
    normalised: list[Path],
    cards: list[bool],
    transition: reel_transitions.Transition,
    scratch: Path,
    fps: float,
    size: tuple[int, int],
    workers: int,
    report: Callable[[int], None],
) -> list[Path]:
    """Spec 1310: the normalised parts as bodies and joins, encoded at the same time."""
    stinger = transition.art
    recorded = transition.stinger is not None and stinger is None
    if recorded:
        stinger = normalised.pop()
        cards = cards[:-1]
    durations = [_video_seconds(p) for p in normalised]
    stinger_s = _video_seconds(stinger) if recorded and stinger is not None else 0.0
    joins = reel_transitions.plan(durations, cards, transition, stinger_s, fps)
    if transition.art is not None and any(j.kind == "art" for j in joins):
        # Spec 2100: its movement is the same at every join, so it is made once.
        stinger = scratch / "stinger.mkv"
        length = next(j.stinger_s for j in joins if j.kind == "art")
        moving = reel_transitions.art_arguments(transition.art, length, fps, size)
        if not _ffmpeg([*moving, str(stinger)]) or not stinger.is_file():
            raise CaptureError("The transition could not be read; nothing was saved.")
    jobs = reel_transitions.pieces(
        normalised, durations, joins, stinger, scratch, [*_VIDEO, *_COLOUR, *_AUDIO], fps, size
    )
    _encode_all(
        jobs,
        workers,
        "reel-join",
        lambda done: report(min(done, len(normalised))),
        "A reel transition could not be encoded; nothing was saved.",
    )
    return [target for target, _ in jobs]


def _encode_all(
    jobs: list[tuple[Path, list[str]]],
    workers: int,
    name: str,
    report: Callable[[int], None],
    failure: str,
) -> None:
    """Encode every job, `workers` at a time; a job that fails is tried once more on its own.

    Owner report 2026-12-16: in the hosted capture container a part was killed for memory
    (exit -9) while others encoded beside it; alone it has the memory to finish. A job
    that fails twice ends the reel with `failure`."""
    failed: list[tuple[Path, list[str]]] = []
    done = 0
    with ThreadPoolExecutor(max_workers=workers, thread_name_prefix=name) as pool:
        futures = {pool.submit(_ffmpeg, job[1]): job for job in jobs}
        for future in as_completed(futures):
            target, arguments = futures[future]
            if future.result() and target.is_file():
                done += 1
                report(done)
            else:
                failed.append((target, arguments))
    for target, arguments in failed:
        target.unlink(missing_ok=True)  # ffmpeg runs with -n: a partial file would block it
        if not _ffmpeg(arguments) or not target.is_file():
            raise CaptureError(failure)
        done += 1
        report(done)


def _bug_filter(fit: str, bug_input: int, height: int) -> str:
    """Spec 1350: the part fitted to the reel's frame, the crest laid over its top right."""
    size = max(2, round(height * BUG_HEIGHT))
    margin = round(height * BUG_MARGIN)
    return (
        f"[0:v]{fit}[base];"
        f"[{bug_input}:v]scale=-1:{size},format=rgba,"
        f"colorchannelmixer=aa={BUG_OPACITY}[crest];"
        f"[base][crest]overlay=W-w-{margin}:{margin}:format=auto,format=yuv420p[v]"
    )


def assemble_reel(
    parts: list[Path],
    output: Path,
    *,
    cards: Iterable[Path] = (),
    progress: Callable[[int, int], None] | None = None,
    metadata: list[str] | None = None,
    transition: reel_transitions.Transition | None = None,
    bug: Path | None = None,
) -> None:
    """Join cards and clips into one H.264/AAC MP4 at the largest clip's size.

    Spec 1310: with a `transition`, the parts are joined through it (and its stinger).
    Spec 1350: a `bug` image (the club crest) sits top right over every clip, never over
    a card or the stinger."""
    if not parts:
        raise CaptureError("Nothing to put in the reel.")
    card_set = {Path(c) for c in cards}
    # A drawn stinger is laid over the joins; only a recorded one is a part of its own.
    drawn = transition is not None and transition.art is not None
    if drawn and transition is not None and not Path(transition.stinger or "").is_file():
        raise CaptureError("The transition could not be read; nothing was saved.")
    stinger = transition.stinger if transition is not None and not drawn else None
    if stinger is not None:
        card_set.add(Path(stinger))
    try:
        # Browser-recorded cards (MediaRecorder WebM) carry no duration header, so
        # they are read by their streams only; encoding them below writes one.
        infos = [_card_info(p) if p in card_set else probe(p) for p in parts]
    except MediaError as error:
        raise CaptureError("A reel part could not be read; nothing was saved.") from error
    pictures = {p: _picture(p) for p in {*parts}}
    clips = [i for p, i in zip(parts, infos, strict=True) if p not in card_set] or infos
    biggest = max(clips, key=lambda i: (i.width or 0) * (i.height or 0))
    width, height = (biggest.width or 1280) // 2 * 2, (biggest.height or 720) // 2 * 2
    filmed = [pictures[p].rate for p in parts if p not in card_set]
    fps = _reel_rate(filmed or [pictures[p].rate for p in parts])
    report = progress or (lambda done, total: None)
    total = len(parts) + 1 + (len(parts) if transition is not None else 0)
    video = _VIDEO_INTERMEDIATE if transition is not None else _VIDEO
    sources = list(parts)
    if stinger is not None:
        try:
            infos.append(_card_info(Path(stinger)))
        except MediaError as error:
            raise CaptureError("The transition could not be read; nothing was saved.") from error
        sources.append(Path(stinger))
    # A cleanup failure (an SMB file held open elsewhere) must not hide why the reel failed.
    with tempfile.TemporaryDirectory(
        prefix=".reel-", dir=output.parent, ignore_cleanup_errors=True
    ) as folder:
        scratch = Path(folder)
        jobs = []
        for number, (part, info) in enumerate(zip(sources, infos, strict=True), start=1):
            target = scratch / f"part-{number:04}.mp4"
            silent = info.audio_codec is None
            picture = pictures.get(part) or _picture(part)
            # HD footage that does not say how it is coloured is BT.709, not ffmpeg's guess of
            # BT.601. Cards recorded by a browser are full range; footage is not.
            fit = (
                f"scale={width}:{height}:force_original_aspect_ratio=decrease"
                f":flags=lanczos:in_color_matrix={'auto' if picture.coloured else 'bt709'}"
                f":out_color_matrix=bt709:out_range=tv,format=yuv420p,"
                f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps={fps}"
            )
            crest = bug is not None and part not in card_set
            arguments = [
                "-i",
                str(part),
                *(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"] if silent else []),
                *(["-i", str(bug)] if crest else []),
                "-map",
                "[v]" if crest else "0:v:0",
                "-map",
                "1:a:0" if silent else "0:a:0",
                *(
                    ["-filter_complex", _bug_filter(fit, 2 if silent else 1, height)]
                    if crest
                    else ["-vf", fit]
                ),
                *video,
                *_COLOUR,
                *_AUDIO,
                *(["-shortest"] if silent else []),
                str(target),
            ]
            jobs.append((target, arguments))
        # Spec 840: parts are encoded at the same time, sized to CPU and memory; the
        # join below uses the planned order, whichever part finishes first.
        workers = parallel_encodes(len(jobs), width, height, os.cpu_count(), memory_free())
        _encode_all(
            jobs,
            workers,
            "reel-part",
            lambda done: report(done, total),
            "A reel part could not be encoded; nothing was saved.",
        )
        normalised = [target for target, _ in jobs]
        if transition is not None:
            normalised = _transitioned(
                normalised, [p in card_set for p in sources], transition, scratch, fps,
                (width, height), workers,
                lambda done: report(len(sources) + done, total),
            )  # fmt: skip
        listing = scratch / "list.txt"
        listing.write_text("".join(f"file '{p.name}'\n" for p in normalised))
        joined = scratch / "reel.mp4"
        ok = _ffmpeg(
            [
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(listing),
                "-c",
                "copy",
                *(metadata or []),  # spec 220: title, date, description for media players
                "-movflags",
                "+faststart",
                str(joined),
            ]
        )
        try:
            result = probe(joined) if ok else None
        except MediaError:
            result = None
        if (
            result is None
            or result.video_codec != "h264"
            or (result.width, result.height)
            != (
                width,
                height,
            )
        ):
            raise CaptureError("The reel could not be verified; nothing was saved.")
        publish_new(joined, output)
        report(total, total)
