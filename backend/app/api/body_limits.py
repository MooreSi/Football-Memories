"""Size limits for upload routes, enforced before the body is read.

Starlette spools multipart file parts to temporary storage with no size limit, so a
handler's own size check runs only after the whole body is on disk (and outside the
hosted quota). This middleware refuses an oversized body from its Content-Length, and
stops reading a body without one once it passes the limit.
"""

from __future__ import annotations

import json
import re

from starlette.types import ASGIApp, Message, Receive, Scope, Send

MB = 1024 * 1024
# Each route's own file limit plus room for the multipart framing and form fields.
LIMITS: dict[str, int] = {
    "crest": 2_000_000 + MB,
    "photo": 10 * MB + MB,
    "card": 15 * MB + MB,
    "backup": 200 * MB + MB,
}
ROUTES: list[tuple[str, re.Pattern[str], str]] = [
    ("POST", re.compile(r"^/api/team-logo$"), "crest"),
    ("PUT", re.compile(r"^/api/players/\d+/photo$"), "photo"),
    ("PUT", re.compile(r"^/api/reels/\d+/cards/[^/]+$"), "card"),
    ("POST", re.compile(r"^/api/backups/upload$"), "backup"),
]


class _TooLarge(Exception):
    pass


def _limit_for(scope: Scope) -> int | None:
    for method, pattern, key in ROUTES:
        if scope.get("method") == method and pattern.match(scope.get("path", "")):
            return LIMITS[key]
    return None


async def _refuse(send: Send, limit: int) -> None:
    body = json.dumps({"detail": f"this upload is larger than {limit // MB} MB"}).encode()
    await send(
        {
            "type": "http.response.start",
            "status": 413,
            "headers": [
                (b"content-type", b"application/json"),
                (b"content-length", str(len(body)).encode()),
            ],
        }
    )
    await send({"type": "http.response.body", "body": body})


class BodyLimitMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        limit = _limit_for(scope) if scope["type"] == "http" else None
        if limit is None:
            await self.app(scope, receive, send)
            return
        headers: dict[bytes, bytes] = dict(scope.get("headers", []))
        declared = headers.get(b"content-length")
        if declared is not None:
            try:
                too_big = int(declared) > limit
            except ValueError:
                too_big = True
            if too_big:
                await _refuse(send, limit)
                return

        received = 0
        started = False

        async def counted() -> Message:
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    raise _TooLarge
            return message

        async def tracked(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, counted, tracked)
        except _TooLarge:
            if not started:
                await _refuse(send, limit)

