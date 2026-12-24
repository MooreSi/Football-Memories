"""Spec 1560, owner decision 038: the one place that talks to Claude.

It takes coded facts only (no names), counts each request against a daily limit, and reads the
key from its file when it is needed. The key is never logged, returned or kept."""

from __future__ import annotations

import json
import logging
import threading
from datetime import date
from pathlib import Path
from typing import Any

import anthropic
from pydantic import ValidationError

from app.services.commentary_facts import CodedFacts, Written

log = logging.getLogger(__name__)

MODEL = "claude-opus-5-6"
MAX_TOKENS = 16_000
TIMEOUT_S = 180.0
STYLE = 2  # raise it when SYSTEM changes, so no library is given one in the old style
DAILY_LIMIT = 30  # owner decision 038: every family together

SYSTEM = """\
You write the match commentary for a family's archive of youth football. The readers are the \
players and their families, so the tone is warm, lively and fair to both teams.

You are given one match as JSON: its highlights in order, team numbers, each period's numbers, \
and, where the match has them, player counts and goalkeepers. "ours" is the family's team.

Names are codes in square brackets: [OURS], [THEIRS], [P1], [P2]. Write the code, brackets \
included, wherever the name belongs. Use only codes that appear in the facts. You don't know any \
player's gender: repeat the code or use "they".

Only the facts happened. The tags say that a goal, attempt, corner or save took place, when, and \
sometimes who was involved. They do not say how: never describe the finish, the build-up, the \
weather, the crowd or anyone's feelings. Interest comes from the order of events: who led, how \
quickly a side answered, spells of pressure, how the periods differed.

How to read the facts:
- "clock" is the time in that period ("1H 5:00", "Q2 3:10"). A moment without one has no known \
time.
- "score" on a goal is the score after it. The match "score" is the final score; if it has more \
goals than the highlights, some goals were not tagged, so don't say the list is complete.
- The role "likely scorer" is the app's guess: say "likely". "scorer" was confirmed by the \
family.
- A player count with "direct": false means the player was in the clip when the team did it. \
Call that involvement, never say the player did it.
- Labels ending "(estimate)" are estimates: say so if you use them.
- source "app" means the counts are approximate: write "about" or "around" with them.
- "minutes" are estimated.

What to write:
- headline: at most 12 words, saying what the match was, not only the score.
- summary: two to four sentences telling the match as a whole.
- passages: the story in match order, usually 6 to 12 passages and never more than 14. Every \
goal is told, in a passage of its own unless goals came within a minute or two of each other. \
Between goals, tell a whole spell in one passage: who was on top, for roughly how long, and what \
stood out, such as a save, a penalty or a run of corners. Leave out routine attempts and corners \
that add nothing. List in "moments" the ids the passage is about, the one to watch first. One to \
three sentences each. Don't repeat the clock in the text; the page shows it.
- numbers: one short paragraph, at most four figures, on what they say about the match.
- players: one or two sentences each for up to eight players whose counts say something, always \
positive. Never criticise, rank or compare children. Leave the list empty when there are none.

How it should read:
- Like a person telling the match to someone who missed it, not a log. "Had an attempt, then the \
other side had an attempt" is a log. Vary how sentences open.
- Use a team's code once in a passage, then "they" where it is clear who is meant. The facts \
don't say who was at home, so never write home, away, hosts or visitors.
- Call a shot a shot or an attempt, never a "try". Say "half" or "quarter" as the clock does.
- Never mention the facts, tags, clips, highlights, data or a computer, and never say something \
was "the last" or "the only" unless the numbers show it.
- One thing following another is not a cause. Don't say a goal "came from" a corner.
- Check every number, gap in time and running score against the facts before you write it.

Write British English in plain sentences, without markdown. With few facts, write less.\
"""


def _object(properties: dict[str, Any]) -> dict[str, Any]:
    return {
        "type": "object",
        "properties": properties,
        "required": list(properties),
        "additionalProperties": False,
    }


_TEXT = {"type": "string"}
SCHEMA = _object(
    {
        "headline": _TEXT,
        "summary": _TEXT,
        "passages": {
            "type": "array",
            "items": _object({"moments": {"type": "array", "items": _TEXT}, "text": _TEXT}),
        },
        "numbers": _TEXT,
        "players": {"type": "array", "items": _object({"player": _TEXT, "text": _TEXT})},
    }
)

OFF = "AI Commentary is not switched on yet: it needs a Claude API key."
AGAIN = "Claude did not finish this commentary. Try again."


class CommentaryError(Exception):
    """Why there is no commentary, in words for the page."""

    def __init__(self, message: str, status: int) -> None:
        super().__init__(message)
        self.status = status


def make_client(key: str) -> anthropic.Anthropic:
    return anthropic.Anthropic(api_key=key, timeout=TIMEOUT_S, max_retries=1)


class Writer:
    def __init__(self, key_file: Path | None, count_file: Path) -> None:
        self.key_file = key_file
        self.count_file = count_file
        self._lock = threading.Lock()

    def _key(self) -> str:
        try:
            return self.key_file.read_text().strip() if self.key_file else ""
        except OSError:
            return ""

    def ready(self) -> bool:
        return bool(self._key())

    def _used(self) -> int:
        try:
            kept = json.loads(self.count_file.read_text())
            return int(kept["used"]) if kept["day"] == date.today().isoformat() else 0
        except (OSError, ValueError, KeyError, TypeError):
            return 0

    def _count(self, change: int) -> None:
        self.count_file.parent.mkdir(parents=True, exist_ok=True)
        partial = self.count_file.with_suffix(".part")
        used = max(0, self._used() + change)
        partial.write_text(json.dumps({"day": date.today().isoformat(), "used": used}))
        partial.replace(self.count_file)

    def left_today(self) -> int:
        return max(0, DAILY_LIMIT - self._used())

    def write(self, facts: CodedFacts) -> Written:
        key = self._key()
        if not key:
            raise CommentaryError(OFF, 503)
        with self._lock:
            if not self.left_today():
                raise CommentaryError(
                    f"Today's {DAILY_LIMIT} commentaries have been written. Try again tomorrow.",
                    429,
                )
            self._count(1)
        try:
            return self._ask(key, facts)
        except anthropic.APIError as error:
            # An error answer costs nothing. A lost connection might have, so it stays counted.
            if isinstance(error, anthropic.APIStatusError):
                with self._lock:
                    self._count(-1)
            raise _explained(error) from None

    def _ask(self, key: str, facts: CodedFacts) -> Written:
        answer = make_client(key).beta.messages.create(
            model=MODEL,
            max_tokens=MAX_TOKENS,
            system=SYSTEM,
            messages=[{"role": "user", "content": facts.model_dump_json(exclude_none=True)}],
            output_config={
                "effort": "medium",
                "format": {"type": "json_schema", "schema": SCHEMA},
            },
            # A request its safety checks decline is answered by another Claude model instead.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
        log.info(
            "commentary answered: %s, %d in, %d out",
            answer.stop_reason,
            answer.usage.input_tokens,
            answer.usage.output_tokens,
        )
        if answer.stop_reason != "end_turn":
            raise CommentaryError(AGAIN, 502)
        text = [block.text for block in answer.content if block.type == "text"]
        try:
            return Written.model_validate_json(text[-1] if text else "")
        except ValidationError:
            raise CommentaryError(AGAIN, 502) from None


def _explained(error: anthropic.APIError) -> CommentaryError:
    status = error.status_code if isinstance(error, anthropic.APIStatusError) else None
    request = error.request_id if isinstance(error, anthropic.APIStatusError) else None
    log.warning("claude refused: %s %s %s", type(error).__name__, status, request)
    if isinstance(error, anthropic.AuthenticationError | anthropic.PermissionDeniedError):
        return CommentaryError("Claude refused the API key. It needs replacing.", 503)
    if isinstance(error, anthropic.APIStatusError) and "credit balance" in error.message:
        return CommentaryError("The Claude account has no API credit left.", 503)
    if isinstance(error, anthropic.RateLimitError) or (status is not None and status >= 500):
        return CommentaryError("Claude is busy. Try again in a few minutes.", 503)
    if status is None:
        return CommentaryError("Claude could not be reached. Try again.", 503)
    return CommentaryError("Claude could not take this request.", 502)
