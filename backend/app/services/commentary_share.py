"""Spec 1590: one commentary for every library that has the same match.

The shared service keeps each answer, still in codes, under a key made of the match, its score
and its highlights. A second library with the same match gets the kept answer and puts its own
names in. Codes can stand in a different order in each library, so each comes with a token: a
hash of the match and the name, made in the library and never sent to Claude. A code is only ever
translated through its token, so nobody can be given somebody else's words.
"""

from __future__ import annotations

import hashlib
import json
import logging
import threading
from pathlib import Path
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.services.commentary_facts import CodedFacts, PlayerCode, Written, check, recode
from app.services.commentary_writer import STYLE, CommentaryError, Writer

log = logging.getLogger(__name__)
# Commentaries written by themselves leave this many of the day's for people pressing the button.
KEPT_FOR_PEOPLE = 5

Digest = Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]


class Ask(BaseModel):
    model_config = ConfigDict(extra="forbid")

    match: Digest
    who: Annotated[dict[PlayerCode, Digest], Field(max_length=700)]
    facts: CodedFacts
    again: bool = False  # someone pressed Write again: a new one replaces the kept one
    auto: bool = False  # written by itself, nobody waiting


class _Kept(BaseModel):
    who: dict[str, str]
    written: Written


def _digest(*parts: str) -> str:
    return hashlib.sha256("\0".join(parts).encode()).hexdigest()


def ask_for(
    match_id: str, facts: CodedFacts, names: dict[str, str], *, again: bool, auto: bool
) -> Ask:
    who = {
        code: _digest("player", match_id, " ".join(name.split()).casefold())
        for code, name in names.items()
        if code.startswith("[P")
    }
    return Ask(match=_digest("match", match_id), who=who, facts=facts, again=again, auto=auto)


def key_of(ask: Ask) -> str:
    """What two libraries must agree on. How much each read about its players may differ."""
    facts = ask.facts
    told = [
        [
            m.kind,
            m.side,
            None if m.time_s is None else round(m.time_s),
            [m.score.ours, m.score.theirs] if m.score else None,
            # A scorer the family confirmed; the app's guesses may differ.
            [ask.who.get(p.name) for p in m.people if p.role == "scorer"],
        ]
        for m in facts.moments
    ]
    score = [facts.score.ours, facts.score.theirs] if facts.score else None
    return _digest("key", str(STYLE), ask.match, json.dumps([facts.source, score, told]))


def write_new(writer: Writer, ask: Ask) -> Written:
    if ask.auto and writer.left_today() <= KEPT_FOR_PEOPLE:
        raise CommentaryError("The rest of today's commentaries are kept for people.", 429)
    return check(writer.write(ask.facts), ask.facts)


class Shelf:
    def __init__(self, writer: Writer, folder: Path) -> None:
        self.writer = writer
        self.folder = folder
        self._lock = threading.Lock()
        self._writing: dict[str, threading.Lock] = {}

    def _path(self, key: str) -> Path:
        return self.folder / f"{key}.json"

    def _kept(self, key: str, ask: Ask) -> Written | None:
        try:
            kept = _Kept.model_validate_json(self._path(key).read_text())
        except (OSError, ValidationError):
            return None
        mine = {token: code for code, token in ask.who.items()}
        swap = {code: mine.get(token) for code, token in kept.who.items()}
        return recode(kept.written, swap)

    def _keep(self, key: str, ask: Ask, written: Written) -> None:
        self.folder.mkdir(parents=True, exist_ok=True)
        partial = self._path(key).with_suffix(".part")
        partial.write_text(_Kept(who=dict(ask.who), written=written).model_dump_json())
        partial.replace(self._path(key))

    def write(self, ask: Ask) -> Written:
        key = key_of(ask)
        with self._lock:
            one = self._writing.setdefault(key, threading.Lock())
        # Two libraries asking for one match at once: the second waits, then gets the first's.
        with one:
            if not ask.again and (kept := self._kept(key, ask)):
                log.info("commentary shared")
                return kept
            written = write_new(self.writer, ask)
            self._keep(key, ask, written)
            return written
