"""Spec 1790: which of Hudl and Veo are hidden belongs to the account, not to the browser."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.config import Settings
from app.main import create_app

URL = "/api/settings/hidden-connections"


def test_nothing_is_saved_until_a_choice_is_made(client: TestClient) -> None:
    assert client.get(URL).json() == {"hidden": None}


def test_a_choice_is_kept_for_another_device(
    client: TestClient, settings: Settings, session_factory: sessionmaker[Session]
) -> None:
    assert client.put(URL, json={"hidden": ["veo"]}).json() == {"hidden": ["veo"]}
    with TestClient(create_app(settings, session_factory=session_factory)) as other_device:
        assert other_device.get(URL).json() == {"hidden": ["veo"]}


def test_showing_both_again_is_a_choice_of_its_own(client: TestClient) -> None:
    client.put(URL, json={"hidden": ["veo", "hudl", "veo"]})
    assert client.get(URL).json() == {"hidden": ["hudl", "veo"]}
    client.put(URL, json={"hidden": []})
    assert client.get(URL).json() == {"hidden": []}


@pytest.mark.parametrize("body", [{"hidden": ["youtube"]}, {"hidden": "veo"}, {"hidden": None}, {}])
def test_anything_else_is_refused_and_nothing_changes(client: TestClient, body: dict) -> None:
    client.put(URL, json={"hidden": ["hudl"]})
    assert client.put(URL, json=body).status_code == 422
    assert client.get(URL).json() == {"hidden": ["hudl"]}
