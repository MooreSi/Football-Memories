"""Moment exports, batch exports and highlight reels (spec 190), split from _account.py.

Runs on the connection's single account worker, so segment fetches use
`_resource` directly (calling `resource()` from the worker would deadlock).
"""

from __future__ import annotations

import logging
import re
import secrets
import tempfile
import time
from collections.abc import Callable
from pathlib import Path
from typing import TYPE_CHECKING, Any

from app.connectors import hudl_media
from app.connectors.hudl_capture import CaptureError

from . import _scratch

if TYPE_CHECKING:
    from ._account import BrowserConnection


def start_batch(
    connection: BrowserConnection,
    items: list[dict[str, Any]],
    *,
    combined: bool = False,
    reel: dict[str, Any] | None = None,
) -> None:
    """Spec 190: export moments from several matches in turn, or one reel from them."""
    with connection._lock:
        if connection._pending and not (connection._syncing and connection._pending == 1):
            raise CaptureError("A Hudl operation is already running.")
        if connection._syncing:
            connection._cancel_sync.set()
        connection._pending += 1
        connection._steps = max(1, len(items)) + (1 if _joined(reel) else 0)
        connection._progress = None
        connection._state.update(
            state="working",
            message="Preparing the batch…",
            filename=None,
            download_name=None,
            download_kind=None,
            match_id=None,
            failed_kind=None,
        )
    # Owner report 2026-12-16: a restart mid-reel must not leave the helper saying "idle".
    _scratch.mark_running(connection.cache, _kind(reel))
    connection._executor.submit(connection._run_batch, items, combined, reel)


def _kind(reel: dict[str, Any] | None) -> str:
    return "reel" if reel else "batch"


def _joined(reel: dict[str, Any] | None) -> bool:
    """A reel that joins every match into one file (spec 190), not one per match (spec 200)."""
    return bool(reel) and not (reel or {}).get("per_match")


def _stinger_id(reel: dict[str, Any] | None) -> str | None:
    """Spec 1310: the recorded stinger card a reel's broadcast transition plays."""
    value = (reel or {}).get("transition")
    card = value.get("stinger_card") if isinstance(value, dict) else None
    return card if isinstance(card, str) and card else None


def _clean(text: object) -> str:
    # No leading "." (a hidden file the page cannot serve) or "-" (read as an option),
    # as veo._connection.file_label.
    cleaned = re.sub(r"[^\w .,()&'-]", "", str(text or "")).strip()
    return cleaned.lstrip(" .-")[:80].strip()


def _cause(error: BaseException) -> str:
    """Owner report 2026-11-12: name an unexpected error's type and where it was raised,
    in the status and the helper log. Never its message: Playwright and HTTP errors can
    carry signed Hudl URLs (golden rule 1)."""
    frame = error.__traceback__
    while frame is not None and frame.tb_next is not None:
        frame = frame.tb_next
    where = f" in {Path(frame.tb_frame.f_code.co_filename).name}:{frame.tb_lineno}" if frame else ""
    cause = f"{type(error).__name__}{where}"
    logging.getLogger(__name__).warning("Batch or export stopped: %s", cause)
    return cause


def _pause(connection: BrowserConnection) -> None:
    """Golden rule 3: a normal person's pause between Hudl match pages."""
    if connection._page is not None:
        connection._page.wait_for_timeout(2500)
    else:
        time.sleep(2.5)


def _fetcher(connection: BrowserConnection, stream: str) -> Callable[[int], bytes]:
    return lambda index: connection._resource(stream, str(index))[0]


def _reporter(connection: BrowserConnection, label: str, step: int) -> Callable[[int, int], None]:
    return lambda done, total: connection._set_progress(label, step, done, total)


def _run_batch(
    connection: BrowserConnection,
    items: list[dict[str, Any]],
    combined: bool,
    reel: dict[str, Any] | None,
) -> None:
    from app.connectors import hudl_exports
    from app.connectors.hudl_batch import assemble_reel
    from app.connectors.hudl_metadata import canonical_code
    from app.connectors.reel_transitions import transition_from

    stinger_id = _stinger_id(reel)
    card_ids = [i.get(k) for i in items for k in ("card_id", "stats_card_id")] + (
        [reel.get("opening_card"), reel.get("closing_card"), stinger_id, reel.get("bug_card")]
        if reel
        else []
    )
    stats_cards: dict[str, str | None] = {}
    try:
        plans = []
        for item in items:
            available = connection.details.read(item["match_id"]).get("moments", [])
            ids = set(item.get("moment_ids") or [])
            codes = {canonical_code(c) for c in item.get("codes") or []}
            chosen = [
                m
                for m in available
                if (m["id"] in ids if ids else canonical_code(m["category"]) in codes)
            ]
            if chosen:
                plans.append((item["match_id"], chosen, item.get("card_id")))
                stats_cards[item["match_id"]] = item.get("stats_card_id")
        if not plans:
            raise CaptureError("None of the chosen matches has those tagged moments cached.")
        with connection._lock:
            connection._steps = len(plans) + (1 if _joined(reel) else 0)
        per_match = bool(reel) and not _joined(reel)
        name = _clean(reel.get("name")) if reel else ""
        closing = (
            connection.cards.path(reel["closing_card"])
            if per_match and reel and reel.get("closing_card")
            else None
        )
        # Spec 1310: with a transition each moment stays its own part of the reel.
        transition = (
            transition_from(
                reel.get("transition"),
                connection.cards.stinger(stinger_id) if stinger_id else None,
            )
            if reel
            else None
        )
        # Spec 1350: the club crest over every moment.
        bug = connection.cards.image(reel["bug_card"]) if reel and reel.get("bug_card") else None
        saved = 0
        folder = connection.output / ("reels" if reel else "moments")
        folder.mkdir(parents=True, exist_ok=True)
        # A cleanup failure (an SMB file held open elsewhere) must not replace the job's own
        # outcome; what it leaves is swept at a later helper start (_scratch.sweep_scratch).
        with tempfile.TemporaryDirectory(
            prefix=".batch-", dir=folder, ignore_cleanup_errors=True
        ) as scratch_name:
            scratch = Path(scratch_name)
            parts: list[Path] = []
            cards: list[Path] = []
            if _joined(reel) and reel and reel.get("opening_card"):
                cards.append(connection.cards.path(reel["opening_card"]))
                parts.append(cards[-1])
            for number, (identity, chosen, card_id) in enumerate(plans, start=1):
                if number > 1:
                    connection._pause()
                title = connection.catalogue.find(identity).get("title")
                label = f"Match {number} of {len(plans)}: fetching and encoding moments"
                connection.report("exporting", f"{label}…")
                if not connection._default_stream_open(identity):
                    connection._prepare_stream(identity)
                stream = connection._stream_id
                tags = (
                    None
                    if reel
                    else connection.media.export_details(
                        "moments", identity, title if isinstance(title, str) else None, chosen
                    )
                )
                pieces: list[Path]
                if transition is not None:
                    # Segment names repeat across matches: a folder per match.
                    own = scratch / f"match-{number:04}"
                    own.mkdir()
                    pieces = hudl_exports.cut_from_segments(
                        connection._stream_playlist,
                        connection._fetcher(stream),
                        chosen,
                        own,
                        progress=connection._reporter(label, number),
                    )
                else:
                    with hudl_media.tagging(tags):
                        target = hudl_exports.export_from_segments(
                            connection._stream_playlist,
                            connection._fetcher(stream),
                            chosen,
                            scratch if reel else folder,
                            combined=True if reel else combined,
                            match_title=title if isinstance(title, str) else None,
                            progress=connection._reporter(label, number),
                        )
                    pieces = [target]
                if per_match:
                    card = connection.cards.path(card_id) if card_id else None
                    stats = stats_cards.get(identity)
                    stats_card = connection.cards.path(stats) if stats else None
                    match_name = _clean(title) or identity
                    output = folder / (
                        f"{name or 'Highlight reel'} - {match_name} ({secrets.token_hex(4)}).mp4"
                    )
                    step = f"Match {number} of {len(plans)}: assembling its reel"
                    connection.report("exporting", f"{step}…")
                    assemble_reel(
                        [
                            *([card] if card is not None else []),
                            *pieces,
                            *[p for p in (stats_card, closing) if p is not None],
                        ],
                        output,
                        cards=[p for p in (card, stats_card, closing) if p is not None],
                        progress=connection._reporter(step, number),
                        transition=transition,
                        bug=bug,
                        metadata=connection.media.export_details(
                            "reel",
                            identity,
                            f"{name or 'Highlight reel'} - {match_name}",
                            chosen,
                            titles={identity: title} if isinstance(title, str) else None,
                        ).ffmpeg_args(),
                    )
                    connection.index.record(
                        "reel",
                        identity,
                        f"{name or 'Highlight reel'} - {match_name}",
                        output,
                        connection.output,
                        chosen,
                        combined=True,
                    )
                    saved += 1
                elif reel:
                    if card_id:
                        cards.append(connection.cards.path(card_id))
                        parts.append(cards[-1])
                    parts.extend(pieces)
                    if stats_cards.get(identity):
                        cards.append(connection.cards.path(str(stats_cards[identity])))
                        parts.append(cards[-1])
                else:
                    connection.index.record(
                        "moments",
                        identity,
                        title if isinstance(title, str) else None,
                        target,
                        connection.output,
                        chosen,
                        combined=combined,
                    )
            if per_match:
                connection.report(
                    "done",
                    f"{saved} highlight {'reel' if saved == 1 else 'reels'} saved"
                    " in the reels folder.",
                )
                return
            if not reel:
                connection.report(
                    "done",
                    f"Moments from {len(plans)} matches saved in the moments folder.",
                )
                return
            if reel.get("closing_card"):
                cards.append(connection.cards.path(reel["closing_card"]))
                parts.append(cards[-1])
            output = folder / f"{name or 'Highlight reel'} ({secrets.token_hex(4)}).mp4"
            connection.report("exporting", "Assembling the highlight reel…")
            titles = {i: connection.catalogue.find(i).get("title") for i, _, _ in plans}
            assemble_reel(
                parts,
                output,
                cards=cards,
                transition=transition,
                bug=bug,
                metadata=connection.media.export_details(
                    "reel",
                    None,
                    str(reel.get("name") or "Highlight reel"),
                    [m for _, chosen, _ in plans for m in chosen],
                    matches=[i for i, _, _ in plans],
                    titles={i: t for i, t in titles.items() if isinstance(t, str)},
                ).ffmpeg_args(),
                progress=lambda done, total: connection._set_progress(
                    "Assembling the highlight reel", len(plans) + 1, done, total
                ),
            )
        moments = [m for _, chosen, _ in plans for m in chosen]
        connection.index.record(
            "reel",
            None,
            str(reel.get("name") or "Highlight reel"),
            output,
            connection.output,
            moments,
            combined=True,
            matches=[identity for identity, _, _ in plans],
        )
        with connection._lock:
            connection._state["filename"] = f"reels/{output.name}"
            connection._state["download_name"] = output.name
            connection._state["download_kind"] = "reel"
        connection.report(
            "done", f"Highlight reel ready: {len(moments)} moments from {len(plans)} matches."
        )
    except CaptureError as error:
        logging.getLogger(__name__).warning("Batch or reel failed: %s", error)
        _failed(connection, reel, str(error))
    except Exception as error:
        _failed(
            connection, reel, f"The batch stopped ({_cause(error)}). Files already saved are kept."
        )
    else:
        _scratch.mark_finished(connection.cache)
    finally:
        connection.cards.discard(card_ids)
        with connection._lock:
            connection._pending -= 1
            connection._progress = None


def _failed(connection: BrowserConnection, reel: dict[str, Any] | None, message: str) -> None:
    with connection._lock:
        connection._state["failed_kind"] = _kind(reel)
    connection.report("error", message)
    _scratch.mark_failed(connection.cache, _kind(reel), message)


def _export_worker(
    connection: BrowserConnection,
    stream: str,
    playlist: str,
    selected: list[dict[str, Any]],
    combined: bool,
) -> None:
    """Fetch only the stream segments covering the moments, then encode them."""
    from app.connectors.hudl_exports import export_from_segments

    try:
        connection.report("exporting", "Fetching and encoding the selected moments…")
        identity = connection._stream_match
        title = connection.catalogue.find(identity).get("title")
        # Spec 190: moment exports are kept apart from full matches.
        folder = connection.output / "moments"
        folder.mkdir(parents=True, exist_ok=True)
        tags = connection.media.export_details(
            "moments", identity, title if isinstance(title, str) else None, selected
        )
        with hudl_media.tagging(tags):
            target = export_from_segments(
                playlist,
                lambda index: connection.resource(stream, str(index))[0],
                selected,
                folder,
                combined=combined,
                **({"match_title": title} if isinstance(title, str) else {}),
                progress=lambda done, total: connection._set_progress(
                    "Fetching and encoding the selected moments", 1, done, total
                ),
            )
        connection.index.record(
            "moments",
            identity,
            title if isinstance(title, str) else None,
            target,
            connection.output,
            selected,
            combined=combined,
        )
        with connection._lock:
            connection._state["filename"] = f"moments/{target.name}"
            connection._state["download_name"] = target.name
            connection._state["download_kind"] = "moments"
        connection.report(
            "done",
            "Combined moments video ready to download."
            if combined
            else "Moments ZIP (one video per moment) ready to download.",
        )
    except CaptureError as error:
        connection.report("error", str(error))
    except Exception as error:
        connection.report(
            "error",
            f"Moment export stopped ({_cause(error)}). The stream and your files are unchanged.",
        )
    finally:
        with connection._lock:
            connection._pending -= 1
            connection._progress = None
