"""Spec 1560: a library's commentary: written in the background, saved, kept on failure."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.services import commentary
from app.services import commentary_facts as cf
from app.services.commentary_share import Ask
from app.services.commentary_writer import CommentaryError
from tests.services.test_commentary import answer, facts


class FakeSource:
    def __init__(self) -> None:
        self.asked: list[cf.CodedFacts] = []
        self.asks: list[Ask] = []
        self.error: CommentaryError | None = None

    def status(self) -> dict[str, Any]:
        return {"ready": True, "left_today": 5}

    def write(self, ask: Ask) -> cf.Written:
        self.asks.append(ask)
        self.asked.append(ask.facts)
        if self.error:
            raise self.error
        return cf.Written.model_validate(answer())


@pytest.fixture
def source(monkeypatch: pytest.MonkeyPatch) -> FakeSource:
    fake = FakeSource()
    monkeypatch.setattr(commentary, "source_for", lambda settings: fake)
    monkeypatch.setattr(commentary, "spawn", lambda work: work())
    monkeypatch.setattr(commentary, "_JOBS", {})
    monkeypatch.setattr(commentary, "_NOT_AGAIN", set())
    return fake


def body(match: str = "hudl-1") -> dict[str, Any]:
    return {"match_id": match, "facts": facts().model_dump()}


def read(client: TestClient, match: str = "hudl-1") -> dict[str, Any]:
    return client.get("/api/commentary", params={"match_id": match}).json()  # type: ignore[no-any-return]


def test_a_commentary_is_written_saved_and_read_back(
    client: TestClient, source: FakeSource
) -> None:
    assert read(client) == {
        "available": True, "left_today": 5, "state": "none", "error": None, "commentary": None,
    }  # fmt: skip
    assert client.post("/api/commentary", json=body()).status_code == 202
    got = read(client)
    assert got["state"] == "ready"
    assert got["commentary"]["headline"] == "Rovers Juniors held by Northgate"
    assert got["commentary"]["written_at"]
    assert "Rovers" not in source.asked[0].model_dump_json()
    assert read(client, "other")["state"] == "none"


def test_a_failed_rewrite_says_why_and_keeps_the_saved_one(
    client: TestClient, source: FakeSource
) -> None:
    client.post("/api/commentary", json=body())
    source.error = CommentaryError("Claude is busy.", 503)
    client.post("/api/commentary", json=body())
    got = read(client)
    assert got["state"] == "failed" and got["error"] == "Claude is busy."
    assert got["commentary"]["headline"] == "Rovers Juniors held by Northgate"


def test_a_second_press_while_writing_asks_only_once(
    client: TestClient, source: FakeSource, monkeypatch: pytest.MonkeyPatch
) -> None:
    waiting: list[Any] = []
    monkeypatch.setattr(commentary, "spawn", waiting.append)
    client.post("/api/commentary", json=body())
    client.post("/api/commentary", json=body())
    assert len(waiting) == 1 and read(client)["state"] == "writing"
    waiting[0]()
    assert read(client)["state"] == "ready"


def test_an_unexpected_error_ends_the_writing(client: TestClient, source: FakeSource) -> None:
    source.error = RuntimeError("boom")  # type: ignore[assignment]
    client.post("/api/commentary", json=body())
    got = read(client)
    assert got["state"] == "failed" and "boom" not in got["error"]


def test_a_match_with_nothing_tagged_is_refused(client: TestClient, source: FakeSource) -> None:
    empty = facts(moments=[], stats=[], players=[], keepers=[], score=None).model_dump()
    r = client.post("/api/commentary", json={"match_id": "x", "facts": empty})
    assert r.status_code == 422 and source.asked == []


def test_without_a_key_the_page_is_told_it_is_off(client: TestClient) -> None:
    assert read(client)["available"] is False


# Spec 1590: written by itself for a match that has none.
def auto(client: TestClient, match: str = "hudl-1", **over: Any) -> bool:
    r = client.post("/api/commentary", json={**body(match), "auto": True, **over})
    assert r.status_code == 202
    return bool(r.json()["accepted"])


def test_one_written_by_itself_never_replaces_a_saved_one(
    client: TestClient, source: FakeSource
) -> None:
    assert auto(client) is True
    assert source.asks[0].auto is True and source.asks[0].again is False
    assert auto(client) is False and len(source.asks) == 1
    assert client.get("/api/commentaries").json() == {
        "available": True, "left_today": 5, "written": ["hudl-1"],
    }  # fmt: skip


def test_write_again_asks_for_a_new_one(client: TestClient, source: FakeSource) -> None:
    client.post("/api/commentary", json=body())
    client.post("/api/commentary", json={**body(), "again": True})
    assert [a.again for a in source.asks] == [False, True]


def test_a_failure_nobody_asked_for_is_not_shown_and_not_paid_for_twice(
    client: TestClient, source: FakeSource
) -> None:
    source.error = CommentaryError("Claude could not take this request.", 502)
    assert auto(client) is True
    assert read(client)["state"] == "none"
    assert auto(client) is False and len(source.asks) == 1
    source.error = None
    client.post("/api/commentary", json=body())  # a person may still ask
    assert read(client)["state"] == "ready"


def test_a_day_that_is_used_up_is_tried_again_later(client: TestClient, source: FakeSource) -> None:
    source.error = CommentaryError("The rest of today's are kept for people.", 429)
    assert auto(client) is True and read(client)["state"] == "none"
    source.error = None
    assert auto(client) is True and read(client)["state"] == "ready"
