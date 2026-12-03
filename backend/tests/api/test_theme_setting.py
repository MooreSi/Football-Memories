"""Colour theme saved to the account (owner request 2026-12-03): the choice follows the
library to every device that opens it, instead of staying in one browser."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.config import Settings
from app.main import create_app


def test_no_theme_is_saved_until_one_is_chosen(client: TestClient) -> None:
    assert client.get("/api/settings/theme").json() == {"theme": None}


def test_a_chosen_theme_is_kept_for_another_device(
    client: TestClient, settings: Settings, session_factory: sessionmaker[Session]
) -> None:
    assert client.put("/api/settings/theme", json={"theme": "light"}).json() == {"theme": "light"}
    # A fresh app on the same library stands in for a second device.
    with TestClient(create_app(settings, session_factory=session_factory)) as other_device:
        assert other_device.get("/api/settings/theme").json() == {"theme": "light"}


def test_changing_the_theme_replaces_the_old_one(client: TestClient) -> None:
    client.put("/api/settings/theme", json={"theme": "pitch"})
    client.put("/api/settings/theme", json={"theme": "system"})
    assert client.get("/api/settings/theme").json() == {"theme": "system"}


@pytest.mark.parametrize("body", [{"theme": "neon"}, {"theme": ""}, {"theme": None}, {}])
def test_an_unknown_theme_is_rejected_and_nothing_changes(client: TestClient, body: dict) -> None:
    client.put("/api/settings/theme", json={"theme": "graphite"})
    assert client.put("/api/settings/theme", json=body).status_code == 422
    assert client.get("/api/settings/theme").json() == {"theme": "graphite"}


def test_clip_timing_is_untouched_by_the_theme(client: TestClient) -> None:
    client.put("/api/settings/theme", json={"theme": "midnight"})
    assert client.get("/api/settings").json() == {"clip_pre_s": 8.0, "clip_post_s": 5.0}
