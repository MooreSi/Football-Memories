"""Oversized uploads are refused before the body is spooled to disk (audit, December 2026)."""

import pytest
from fastapi.testclient import TestClient

from app.api import body_limits


@pytest.mark.parametrize(
    ("method", "path", "limit"),
    [
        ("POST", "/api/team-logo", "crest"),
        ("PUT", "/api/players/1/photo", "photo"),
        ("PUT", "/api/reels/1/cards/opening", "card"),
        ("POST", "/api/backups/upload", "backup"),
    ],
)
def test_a_body_larger_than_the_route_allows_is_a_413_before_the_handler_runs(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, method: str, path: str, limit: str
) -> None:
    monkeypatch.setitem(body_limits.LIMITS, limit, 1000)
    r = client.request(
        method, path, files={"file": ("x.bin", b"x" * 5000, "application/octet-stream")},
        data={"name": "Rovers"},
    )
    assert r.status_code == 413


def test_a_body_within_the_limit_reaches_the_handler(client: TestClient) -> None:
    r = client.post(
        "/api/team-logo",
        files={"file": ("x.bin", b"not an image", "application/octet-stream")},
        data={"name": "Rovers"},
    )
    assert r.status_code == 400  # refused by the handler itself, not by the size limit


def test_other_routes_are_not_limited(client: TestClient) -> None:
    assert client.get("/api/backups").status_code == 200
