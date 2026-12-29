"""Highlight reels from a Veo match (owner request 2026-11-13).

The chosen highlights reuse a match already saved on this computer. Otherwise a
private range relay reads the video index and footage needed for the selected
windows, without first downloading the full match. The reel joins title cards via
`assemble_reel`, which publishes it without replacing any file.
"""

from __future__ import annotations

import os
import re
import secrets
import tempfile
import threading
import zipfile
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor, as_completed
from contextlib import contextmanager
from pathlib import Path
from typing import TYPE_CHECKING, Any

from app.connectors.hudl_batch import _ffmpeg, assemble_reel
from app.connectors.hudl_capture import CaptureError
from app.connectors.reel_transitions import transition_from
from app.services.encode_pool import memory_free, parallel_encodes
from app.services.media import MediaError, probe
from app.services.publish import publish_new

from ._encoding import encode
from ._parse import team_moments
from ._ranges import RelayState, range_relay

if TYPE_CHECKING:
    from ._connection import VeoConnection

DEFAULT_LENGTH = 20.0  # seconds, when Veo gives a highlight no duration
MAX_HIGHLIGHTS = 150
CARDS = ("opening_card", "match_card", "stats_card", "closing_card")
# Owner request 2026-11-28 ("enable Veo reels to make more simultaneous requests"): a reel
# reads Veo's video host at most this many reads at once (it was one at a time). Each read
# is still one `media_range` (at most 8 MB, nothing retried); a refusal stops every cut.
VEO_PARALLEL_READS = 3


def _cut(
    source: str,
    start: float,
    length: float,
    target: Path,
    progress: Callable[[float], None] | None = None,
) -> None:
    # A relay address (owner request 2026-11-15) gets a read timeout so a stalled
    # read ends the job instead of hanging it.
    remote = ["-rw_timeout", "60000000"] if source.startswith("http://127.0.0.1:") else []
    arguments = [
        *remote,
        "-ss", f"{max(0.0, start):.3f}",
        "-i", source,
        "-t", f"{length:.3f}",
        "-map", "0:v:0", "-map", "0:a:0?",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        str(target),
    ]  # fmt: skip
    ok = _ffmpeg(arguments) if progress is None else encode(arguments, length, progress)
    if not ok or not target.is_file():
        raise CaptureError("A highlight could not be cut from the saved match; nothing was saved.")


def _prepare(
    connection: VeoConnection,
    identity: str,
    wanted: list[str],
    clips: list[dict[str, Any]] | None = None,
) -> tuple[dict[str, Any], list[dict[str, Any]], Path]:
    """The match, its chosen highlights in match order and the download folder. `clips`
    (spec 1850): moments the app's own analysis found, which say themselves where they are."""
    item = connection._match(identity) or {}
    # Owner request 2026-11-15: Veo's team events can be chosen like its highlights.
    every = [*(item.get("moments") or []), *team_moments(item.get("team_data"))]
    chosen = sorted(
        [*(m for m in every if isinstance(m, dict) and m.get("id") in wanted), *(clips or [])],
        key=lambda m: float(m.get("time_s") or 0),
    )
    if not chosen:
        raise CaptureError("None of those highlights is in the Veo cache. Refresh matches first.")
    if len(chosen) > MAX_HIGHLIGHTS:
        raise CaptureError(f"Choose at most {MAX_HIGHLIGHTS} highlights at a time.")
    return item, chosen, connection._folder()


@contextmanager
def _match_source(
    connection: VeoConnection, identity: str, folder: Path
) -> Iterator[tuple[str, RelayState | None]]:
    """The saved full match when there is one; otherwise (owner request 2026-11-15) a
    private relay that reads only the parts ffmpeg asks for from Veo's video host."""
    saved = connection._saved_match(identity, folder)
    if saved is not None:
        yield str(saved), None
        return
    url = connection._video_url(identity)

    reads = threading.BoundedSemaphore(VEO_PARALLEL_READS)

    def fetch(start: int, end: int | None) -> tuple[int, int, bytes]:
        with reads:
            return connection._media.media_range(url, start, end)  # type: ignore[no-any-return]

    with range_relay(fetch) as relay:
        yield relay


def _cut_all(
    connection: VeoConnection,
    chosen: list[dict[str, Any]],
    source: tuple[str, RelayState | None],
    scratch: Path,
) -> list[Path]:
    """Every highlight cut at the same time (owner request 2026-11-28), in match order."""
    address, relay = source
    targets = [scratch / f"clip-{n:04}.mp4" for n in range(1, len(chosen) + 1)]

    def report(done: int) -> None:
        read = f" ({relay.bytes // 1_000_000} MB read from Veo)" if relay else ""
        connection._report(
            state="working",
            message=f"Cutting highlights… {done} of {len(chosen)} done{read}",
            progress={"done": done, "total": len(chosen), "fraction": done / len(chosen)},
        )

    # Veo footage is assumed 1080p for the memory estimate; it is not probed first.
    workers = min(
        VEO_PARALLEL_READS,
        parallel_encodes(len(chosen), 1920, 1080, os.cpu_count(), memory_free()),
    )
    report(0)
    with ThreadPoolExecutor(max_workers=workers, thread_name_prefix="veo-cut") as pool:
        futures = [
            pool.submit(
                _cut,
                address,
                float(moment.get("time_s") or 0),
                float(moment.get("duration_s") or 0) or DEFAULT_LENGTH,
                target,
            )
            for moment, target in zip(chosen, targets, strict=True)
        ]
        try:
            for done, future in enumerate(as_completed(futures), start=1):
                future.result()
                report(done)
        except CaptureError:
            for other in futures:
                other.cancel()
            if relay is not None and relay.failure is not None:
                failure = relay.failure
                raise (
                    failure
                    if isinstance(failure, CaptureError)
                    else CaptureError("Veo's video could not be read. Nothing was retried.")
                ) from None
            raise
    # A read that failed mid-cut can still leave ffmpeg exiting 0 with a short clip
    # (mirrors _whole_pitch): the relay's failure fails the job.
    if relay is not None and relay.failure is not None:
        failure = relay.failure
        raise (
            failure
            if isinstance(failure, CaptureError)
            else CaptureError("Veo's video could not be read. Nothing was retried.")
        ) from None
    return targets


# A cut clip may come out a little shorter than asked (it ends on a frame boundary).
_LENGTH_TOLERANCE_S = 0.5


def _verify_clips(
    clips: list[Path], chosen: list[dict[str, Any]], source: tuple[str, RelayState | None]
) -> None:
    """Each clip is H.264 video about as long as its highlight, before anything is
    published. A highlight running past the end of a saved match is held to what the
    match has left; over the relay the length is not checked (no extra Veo reads)."""
    address, relay = source
    match_length: float | None = None
    if relay is None:
        try:
            match_length = probe(Path(address)).duration_s
        except MediaError:
            match_length = None
    for clip, moment in zip(clips, chosen, strict=True):
        start = float(moment.get("time_s") or 0)
        wanted = float(moment.get("duration_s") or 0) or DEFAULT_LENGTH
        if match_length is not None:
            wanted = min(wanted, match_length - max(0.0, start))
        try:
            info = probe(clip)
        except MediaError:
            raise CaptureError("A highlight did not verify as video; nothing was saved.") from None
        # Over the relay the match length is unknown, so a highlight past full-time may
        # rightly be short; a broken read there is caught by the relay's failure instead.
        short = match_length is not None and info.duration_s < wanted - _LENGTH_TOLERANCE_S
        if info.video_codec != "h264" or info.duration_s <= 0 or short:
            raise CaptureError("A highlight came out incomplete; nothing was saved.")


def _plan_matches(
    connection: VeoConnection, entries: list[dict[str, Any]]
) -> list[tuple[str, dict[str, Any], list[dict[str, Any]]]]:
    """Spec 1370: every match of a several-match reel checked before anything is read."""
    plans = []
    for entry in entries:
        identity = str(entry.get("match_id") or "")
        item = connection._match(identity)
        title = str((item or {}).get("title") or "One of the matches")
        if item is None or not item.get("available") or not item.get("slug"):
            raise CaptureError(f"{title}: Veo has no video for this match; nothing was saved.")
        try:
            _, chosen, _ = _prepare(
                connection,
                identity,
                [str(i) for i in entry.get("moment_ids") or []],
                entry.get("clips"),
            )
        except CaptureError as error:
            raise CaptureError(f"{title}: {error}") from None
        plans.append((identity, entry, chosen))
    return plans


def _make_several(connection: VeoConnection, name: str | None, reel: dict[str, Any]) -> None:
    """Spec 1370 (owner request 2026-12-17): one reel from several Veo matches. Each match is
    cut in turn, with the same reads as a one-match reel; the parts join like a Hudl combined
    reel: opening, then per match its card, highlights and stats card, then closing."""
    from ._connection import file_label

    cards = connection.cards
    entries = [e for e in reel.get("matches") or [] if isinstance(e, dict)]
    chosen_transition = reel.get("transition")
    stinger_id = (
        chosen_transition.get("stinger_card") if isinstance(chosen_transition, dict) else None
    )
    stinger_id = stinger_id if isinstance(stinger_id, str) and stinger_id else None
    used = [reel.get("opening_card"), reel.get("closing_card"), stinger_id, reel.get("bug_card")]
    used += [e.get(key) for e in entries for key in ("match_card", "stats_card")]

    def card(card_id: object) -> Path | None:
        return cards.path(str(card_id)) if card_id and cards is not None else None

    try:
        plans = _plan_matches(connection, entries)
        folder = connection._folder()
        label = file_label(name, "Veo highlights")
        reels = folder / "reels"
        reels.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix=".veo-reel-", dir=reels) as scratch_name:
            scratch = Path(scratch_name)
            parts: list[Path] = []
            if (opening := card(reel.get("opening_card"))) is not None:
                parts.append(opening)
            for n, (identity, entry, chosen) in enumerate(plans, start=1):
                connection._report(
                    state="working", message=f"Match {n} of {len(plans)}: preparing…", progress=None
                )
                if (match_card := card(entry.get("match_card"))) is not None:
                    parts.append(match_card)
                match_scratch = scratch / f"match-{n:02}"
                match_scratch.mkdir()
                with _match_source(connection, identity, folder) as source:
                    parts += _cut_all(connection, chosen, source, match_scratch)
                if (stats := card(entry.get("stats_card"))) is not None:
                    parts.append(stats)
            if (closing := card(reel.get("closing_card"))) is not None:
                parts.append(closing)
            output = reels / f"{label} ({secrets.token_hex(4)}).mp4"
            connection._report(message="Assembling the highlight reel…", progress=None)
            card_files = [
                p
                for p in (card(c) for c in used if c != stinger_id and c != reel.get("bug_card"))
                if p is not None
            ]
            assemble_reel(
                parts,
                output,
                cards=card_files,
                metadata=["-metadata", f"title={label}"],
                transition=transition_from(
                    chosen_transition, cards.stinger(stinger_id) if stinger_id and cards else None
                ),
                bug=cards.image(str(reel["bug_card"])) if reel.get("bug_card") and cards else None,
            )
        every = [m for _, _, chosen in plans for m in chosen]
        if connection.index is not None:
            connection.index.record(
                "reel", plans[0][0], label, output, folder, every, combined=True,
                matches=[identity for identity, _, _ in plans],
            )  # fmt: skip
        connection._report(
            state="done",
            progress=None,
            match_id=plans[0][0],
            filename=f"reels/{output.name}",
            message=f"Highlight reel ready: {len(every)} highlights from {len(plans)} matches.",
        )
    finally:
        if cards is not None:
            cards.discard(used)


def make_reel(
    connection: VeoConnection, identity: str, name: str | None, reel: dict[str, Any]
) -> None:
    from ._connection import file_label

    if reel.get("matches"):
        _make_several(connection, name, reel)
        return
    cards = connection.cards
    chosen_transition = reel.get("transition")
    stinger_id = (
        chosen_transition.get("stinger_card") if isinstance(chosen_transition, dict) else None
    )
    stinger_id = stinger_id if isinstance(stinger_id, str) and stinger_id else None
    try:
        wanted = [str(i) for i in reel.get("moment_ids") or []]
        item, chosen, folder = _prepare(connection, identity, wanted, reel.get("clips"))
        label = file_label(name, item.get("title"))
        reels = folder / "reels"
        reels.mkdir(parents=True, exist_ok=True)
        with (
            _match_source(connection, identity, folder) as source,
            tempfile.TemporaryDirectory(prefix=".veo-reel-", dir=reels) as scratch_name,
        ):
            scratch = Path(scratch_name)
            card = {key: cards.path(str(reel[key])) if reel.get(key) else None for key in CARDS}
            parts = [p for p in (card["opening_card"], card["match_card"]) if p is not None]
            parts += _cut_all(connection, chosen, source, scratch)
            # Owner request 2026-11-15: the team stats card after the highlights.
            if card["stats_card"] is not None:
                parts.append(card["stats_card"])
            if card["closing_card"] is not None:
                parts.append(card["closing_card"])
            output = reels / f"{label} ({secrets.token_hex(4)}).mp4"
            connection._report(message="Assembling the highlight reel…", progress=None)
            # Spec 1310: the transition between the parts, and its stinger.
            transition = transition_from(
                chosen_transition, cards.stinger(stinger_id) if stinger_id and cards else None
            )
            assemble_reel(
                parts,
                output,
                cards=[p for p in card.values() if p is not None],
                metadata=["-metadata", f"title={label}"],
                transition=transition,
                # Spec 1350: the club crest over every highlight.
                bug=cards.image(str(reel["bug_card"])) if reel.get("bug_card") and cards else None,
            )
        if connection.index is not None:
            connection.index.record("reel", identity, label, output, folder, chosen, combined=True)
        connection._report(
            state="done",
            progress=None,
            match_id=identity,
            filename=f"reels/{output.name}",
            message=f"Highlight reel ready: {len(chosen)} highlights.",
        )
    finally:
        if cards is not None:
            cards.discard([*(reel.get(key) for key in CARDS), stinger_id, reel.get("bug_card")])


def _clip_name(number: int, moment: dict[str, Any]) -> str:
    seconds = int(float(moment.get("time_s") or 0))
    kind = (
        re.sub(r"[^\w &'-]", " ", str(moment.get("category") or "Highlight")).strip() or "Highlight"
    )
    return f"{number:02} {seconds // 60}-{seconds % 60:02} {' '.join(kind.split())[:60]}.mp4"


def save_moments(
    connection: VeoConnection, identity: str, name: str | None, request: dict[str, Any]
) -> None:
    """The ticked highlights as one video (match order) or a ZIP of one file each, in
    moments/, never replacing a file; listed in the download index like Hudl's."""
    from ._connection import file_label

    wanted = [str(i) for i in request.get("moment_ids") or []]
    combined = bool(request.get("combined"))
    item, chosen, folder = _prepare(connection, identity, wanted)
    label = f"{file_label(name, item.get('title'))} moments"
    moments = folder / "moments"
    moments.mkdir(parents=True, exist_ok=True)
    suffix = ".mp4" if combined else ".zip"
    output = moments / f"{label} ({secrets.token_hex(4)}){suffix}"
    with (
        _match_source(connection, identity, folder) as source,
        tempfile.TemporaryDirectory(prefix=".veo-reel-", dir=moments) as scratch_name,
    ):
        scratch = Path(scratch_name)
        clips = _cut_all(connection, chosen, source, scratch)
        connection._report(message="Saving the highlights…", progress=None)
        if combined:
            assemble_reel(clips, output, metadata=["-metadata", f"title={label}"])
        else:
            _verify_clips(clips, chosen, source)
            packed = scratch / "moments.zip"
            with zipfile.ZipFile(packed, "x", zipfile.ZIP_STORED) as archive:
                for number, (clip, moment) in enumerate(zip(clips, chosen, strict=True), start=1):
                    archive.write(clip, _clip_name(number, moment))
            publish_new(packed, output)
    if connection.index is not None:
        connection.index.record(
            "moments", identity, item.get("title"), output, folder, chosen, combined=combined
        )
    connection._report(
        state="done",
        progress=None,
        match_id=identity,
        filename=f"moments/{output.name}",
        message=f"{len(chosen)} highlights saved in the moments folder.",
    )
