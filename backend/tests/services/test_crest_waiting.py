"""Owner report 2026-12-07: crests on the matches page sat blank for a long time.

Every crest request took the lookup lock before checking its cache, so a crest already on
disk waited behind another club's web lookup (paced, up to 8 s a request, several sources).
A page of new opponents queued those lookups one after another and held the browser's few
connections to the app meanwhile. A cached crest or a known miss now answers at once, and a
new club that finds another lookup running is looked up in the background instead of
waiting; until then it is "not settled" (503, ask again). Offline: fakes only."""

import threading
import time
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.services import team_logos

PNG = b"\x89PNG\r\n\x1a\nsynthetic-crest"


@pytest.fixture(autouse=True)
def clean(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("FM_CREST_SERVICE", raising=False)
    monkeypatch.setattr(team_logos, "_MISSES", {})
    monkeypatch.setattr(team_logos, "_PAUSED_UNTIL", [0.0])
    monkeypatch.setattr(team_logos, "_UNSETTLED", set())
    monkeypatch.setattr(team_logos, "_SITE_PAUSED", {"wikimedia": 0.0, "sportsdb": 0.0})
    monkeypatch.setattr(team_logos, "_GAP_S", 0.0)


@pytest.fixture
def busy() -> Iterator[None]:
    """Another club's lookup is running: it holds the lookup lock."""
    team_logos._LOCK.acquire()
    try:
        yield
    finally:
        if team_logos._LOCK.locked():
            team_logos._LOCK.release()


def _answer_within(seconds: float, call):  # noqa: ANN001, ANN202
    """The call's result, or a test failure if it is still waiting after `seconds`."""
    out: list[object] = []
    worker = threading.Thread(target=lambda: out.append(call()), daemon=True)
    worker.start()
    worker.join(seconds)
    if worker.is_alive():
        pytest.fail("the crest request waited for another club's lookup")
    return out[0]


def _key(name: str) -> str:
    import hashlib

    return hashlib.sha256(team_logos.club_name(name).encode()).hexdigest()


def test_a_cached_crest_answers_while_another_club_is_looked_up(tmp_path: Path, busy: None) -> None:
    (tmp_path / f"{_key('Sheffield Wednesday')}.png").write_bytes(PNG)
    path = _answer_within(1.0, lambda: team_logos.cached_crest("Sheffield Wednesday", tmp_path))
    assert isinstance(path, Path) and path.read_bytes() == PNG


def test_a_known_miss_answers_while_another_club_is_looked_up(
    tmp_path: Path, busy: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(team_logos, "_fetch", lambda url: pytest.fail("asked the web"))
    team_logos._MISSES[_key("Cropredy")] = time.monotonic() + 3600
    assert _answer_within(1.0, lambda: team_logos.cached_crest("Cropredy", tmp_path)) is None
    assert team_logos.settled("Cropredy")


def test_a_new_club_is_looked_up_in_the_background_not_waited_for(
    tmp_path: Path, busy: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[str] = []

    def fetch(url: str) -> bytes:
        asked.append(url)
        return PNG

    monkeypatch.setattr(team_logos, "_fetch", fetch)
    # Aston Villa has an official crest address, so one fetch finds it.
    assert _answer_within(1.0, lambda: team_logos.cached_crest("Aston Villa", tmp_path)) is None
    assert not team_logos.settled("Aston Villa")
    assert asked == []
    team_logos._LOCK.release()  # the other lookup finishes
    deadline = time.monotonic() + 5
    while not team_logos.settled("Aston Villa") and time.monotonic() < deadline:
        time.sleep(0.01)
    assert team_logos.settled("Aston Villa")
    assert len(asked) == 1
    path = team_logos.cached_crest("Aston Villa", tmp_path)
    assert path is not None and path.read_bytes() == PNG


def test_a_club_waiting_in_the_background_is_queued_once(
    tmp_path: Path, busy: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[str] = []
    monkeypatch.setattr(team_logos, "_fetch", lambda url: asked.append(url) or PNG)
    for _ in range(3):
        team_logos.cached_crest("Aston Villa", tmp_path)
    team_logos._LOCK.release()
    deadline = time.monotonic() + 5
    while not team_logos.settled("Aston Villa") and time.monotonic() < deadline:
        time.sleep(0.01)
    time.sleep(0.05)
    assert len(asked) == 1


def test_the_app_says_ask_again_for_a_crest_still_being_looked_up(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    import app.api.logo_routes as routes

    def pending(name: str, directory: Path) -> None:
        team_logos._UNSETTLED.add(_key(name))

    monkeypatch.setattr(routes, "cached_crest", pending)
    got = client.get("/api/team-logo", params={"name": "Cropredy"})
    assert got.status_code == 503
    monkeypatch.setattr(routes, "cached_crest", lambda name, directory: None)
    team_logos._UNSETTLED.clear()
    assert client.get("/api/team-logo", params={"name": "Cropredy"}).status_code == 404
