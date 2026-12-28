"""Specs 1920 and 1930: what a Veo family has read, checked and chosen stays with the account."""

import pytest
from fastapi.testclient import TestClient

SEEN = "/api/alerts/veo-seen"
SAVING = "/api/settings/veo-saving"
OFF = {"on": False, "clubs": [], "tried": {}}


@pytest.fixture
def player(client: TestClient) -> int:
    return int(client.post("/api/players", json={"display_name": "Sam Example"}).json()["id"])


def test_nothing_is_read_until_it_is_saved_and_then_it_is_replaced(client: TestClient) -> None:
    assert client.get(SEEN).json() is None
    first = {"matches": ["veo-1"], "analysed": ["analysed-a"], "leaving": ["veo-1:60"]}
    assert client.put(SEEN, json=first).json() == first
    later = {**first, "matches": ["veo-1", "veo-2"]}
    client.put(SEEN, json=later)
    assert client.get(SEEN).json() == later
    assert client.get("/api/alerts/seen").json() is None  # Hudl's own is another


@pytest.mark.parametrize("body", [{}, {"matches": "veo-1", "analysed": [], "leaving": []}])
def test_a_bad_list_is_refused(client: TestClient, body: object) -> None:
    assert client.put(SEEN, json=body).status_code == 422
    assert client.get(SEEN).json() is None


def test_saving_by_itself_is_off_until_chosen(client: TestClient) -> None:
    assert client.get(SAVING).json() == OFF
    chosen = {"on": True, "clubs": ["Riverside"], "tried": {}}
    assert client.put(SAVING, json=chosen).json() == chosen
    assert client.get(SAVING).json() == chosen


def test_a_match_tried_is_added_to_the_ones_before_and_the_choice_stays(client: TestClient) -> None:
    client.put(SAVING, json={"on": True, "clubs": ["Riverside"], "tried": {}})
    client.post(f"{SAVING}/tried", json={"match_id": "veo-1", "at": 1000})
    answer = client.post(f"{SAVING}/tried", json={"match_id": "veo-2", "at": 2000}).json()
    assert answer == {"on": True, "clubs": ["Riverside"], "tried": {"veo-1": 1000, "veo-2": 2000}}


def test_changing_the_teams_does_not_forget_what_was_tried(client: TestClient) -> None:
    client.post(f"{SAVING}/tried", json={"match_id": "veo-1", "at": 1000})
    client.put(SAVING, json={"on": True, "clubs": [], "tried": {}})
    assert client.get(SAVING).json()["tried"] == {"veo-1": 1000}


def test_checked_saves_are_kept_for_each_player_and_can_be_changed(
    client: TestClient, player: int
) -> None:
    url = f"/api/players/{player}/saves-checked"
    assert client.get(url).json() == {"answers": {}}
    client.put(url, json={"answers": {"m1/a": True, "m1/b": False}})
    client.put(url, json={"answers": {"m1/b": True}})
    assert client.get(url).json() == {"answers": {"m1/a": True, "m1/b": True}}
    other = client.post("/api/players", json={"display_name": "Alex Sample"}).json()["id"]
    assert client.get(f"/api/players/{other}/saves-checked").json() == {"answers": {}}


def test_a_bad_answer_or_an_unknown_player_changes_nothing(client: TestClient, player: int) -> None:
    url = f"/api/players/{player}/saves-checked"
    assert client.put(url, json={"answers": {"m1/a": "perhaps"}}).status_code == 422
    assert client.get(url).json() == {"answers": {}}
    assert client.get("/api/players/999/saves-checked").status_code == 404
    unknown = client.put("/api/players/999/saves-checked", json={"answers": {}})
    assert unknown.status_code == 404
