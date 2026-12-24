"""Spec 1560: a library's commentaries. Written in the background, kept in `preferences` (so in
every backup), and replaced only by a finished new one."""

from __future__ import annotations

import json
import logging
import os
import threading
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any, Protocol
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener

from sqlalchemy.orm import Session, sessionmaker

from app.config import Settings
from app.models import Preference
from app.services.commentary_facts import BadAnswer, CodedFacts, Facts, Written, encode, finish
from app.services.commentary_writer import AGAIN, OFF, CommentaryError, Writer
from app.services.viewer import _key

log = logging.getLogger(__name__)
PREFIX = "commentary:"
# Longer than the writer's own two tries.
SERVICE_TIMEOUT_S = 420.0

# match id -> None while writing, or why the last try failed.
_JOBS: dict[str, str | None] = {}
_LOCK = threading.Lock()


class Source(Protocol):
    def status(self) -> dict[str, Any]: ...
    def write(self, coded: CodedFacts) -> Written: ...


class Here:
    """The owner's own install: this backend holds the key."""

    def __init__(self, writer: Writer) -> None:
        self.writer = writer

    def status(self) -> dict[str, Any]:
        return {"ready": self.writer.ready(), "left_today": self.writer.left_today()}

    def write(self, coded: CodedFacts) -> Written:
        return self.writer.write(coded)


class Shared:
    """A hosted library: the shared service holds the key. Never through a proxy."""

    def __init__(self, base: str) -> None:
        self.base = base.rstrip("/")

    def _ask(self, path: str, body: bytes | None, timeout: float) -> Any:
        request = Request(  # noqa: S310 (a fixed http address on our own network)
            self.base + path, data=body, headers={"Content-Type": "application/json"}
        )
        with build_opener(ProxyHandler({})).open(request, timeout=timeout) as response:
            return json.loads(response.read(1_000_000))

    def status(self) -> dict[str, Any]:
        try:
            found = self._ask("/status", None, 5)
            return {"ready": bool(found["ready"]), "left_today": int(found["left_today"])}
        except (OSError, ValueError, KeyError, TypeError):
            return {"ready": False, "left_today": 0}

    def write(self, coded: CodedFacts) -> Written:
        try:
            body = coded.model_dump_json().encode()
            return Written.model_validate(self._ask("/commentary", body, SERVICE_TIMEOUT_S))
        except HTTPError as error:
            try:
                detail = json.loads(error.read(10_000))["detail"]
            except (ValueError, KeyError, TypeError):
                detail = None
            raise CommentaryError(
                detail if isinstance(detail, str) else AGAIN, error.code
            ) from None
        except (OSError, ValueError):
            raise CommentaryError("The commentary service could not be reached.", 503) from None


def source_for(settings: Settings) -> Source:
    shared = os.environ.get("FM_COMMENTARY_SERVICE")
    if shared:
        return Shared(shared)
    count = settings.library_root / "commentary-count.json"
    return Here(Writer(settings.anthropic_key_file, count))


def spawn(work: Callable[[], None]) -> None:
    threading.Thread(target=work, name="commentary", daemon=True).start()


def _saved(db: Session, match_id: str) -> dict[str, Any] | None:
    row = db.get(Preference, _key(PREFIX, match_id))
    try:
        value = json.loads(row.value or "") if row else None
    except ValueError:
        return None
    return value["commentary"] if isinstance(value, dict) and "commentary" in value else None


def read(db: Session, settings: Settings, match_id: str) -> dict[str, Any]:
    status = source_for(settings).status()
    saved = _saved(db, match_id)
    with _LOCK:
        busy = match_id in _JOBS and _JOBS[match_id] is None
        error = _JOBS.get(match_id)
    state = "writing" if busy else "failed" if error else "ready" if saved else "none"
    return {
        "available": status["ready"],
        "left_today": status["left_today"],
        "state": state,
        "error": error,
        "commentary": saved,
    }


def start(factory: sessionmaker[Session], settings: Settings, match_id: str, facts: Facts) -> None:
    """Begin writing, unless this match is being written already."""
    with _LOCK:
        if match_id in _JOBS and _JOBS[match_id] is None:
            return
        _JOBS[match_id] = None

    def work() -> None:
        error: str | None = AGAIN
        try:
            _write(factory, settings, match_id, facts)
            error = None
        except CommentaryError as why:
            error = str(why) or OFF
        except BadAnswer:
            log.warning("commentary answer named something not in the match")
        except Exception as why:
            # Its text could hold the facts, names included: the kind of error is enough.
            log.error("commentary failed: %s", type(why).__name__)
        finally:
            with _LOCK:
                if error is None:
                    _JOBS.pop(match_id, None)
                else:
                    _JOBS[match_id] = error

    spawn(work)


def _write(factory: sessionmaker[Session], settings: Settings, match_id: str, facts: Facts) -> None:
    coded, names = encode(facts)
    done = finish(source_for(settings).write(coded), coded, names)
    done["written_at"] = datetime.now(UTC).isoformat()
    value = json.dumps({"match_id": match_id, "commentary": done})
    with factory() as db:
        key = _key(PREFIX, match_id)
        row = db.get(Preference, key)
        if row is None:
            db.add(Preference(key=key, value=value))
        else:
            row.value = value
        db.commit()
