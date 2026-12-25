"""Spec 1630: names the viewer gives a match's numbered players stay in their own library."""

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

URL = "/api/match-player-names"


def put(client, match_id, player, name):
    return client.put(URL, json={"match_id": match_id, "player": player, "name": name})


def test_names_survive_a_restart_and_belong_to_one_match(client, settings, session_factory):
    assert put(client, "a", "6", "  Sam   Example ").json()["names"] == {"6": "Sam Example"}
    put(client, "a", "gk", "Ali Demo")
    put(client, "b", "6", "Jo Test")
    with TestClient(create_app(settings, session_factory=session_factory)) as again:
        body = again.get(URL, params={"match_id": "a"}).json()
        assert body["names"] == {"6": "Sam Example", "gk": "Ali Demo"}
        assert body["used"] == ["Ali Demo", "Jo Test", "Sam Example"]
        assert again.get(URL, params={"match_id": "b"}).json()["names"] == {"6": "Jo Test"}


def test_an_empty_name_takes_only_that_players_name_away(client):
    put(client, "a", "6", "Sam Example")
    put(client, "a", "8", "Ali Demo")
    assert put(client, "a", "6", "  ").json() == {"names": {"8": "Ali Demo"}, "used": ["Ali Demo"]}


@pytest.mark.parametrize("name", ["x" * 61, "bad\x00name", 7])
def test_an_invalid_name_writes_nothing(client, name):
    assert put(client, "a", "6", name).status_code == 422
    assert client.get(URL, params={"match_id": "a"}).json() == {"names": {}, "used": []}
