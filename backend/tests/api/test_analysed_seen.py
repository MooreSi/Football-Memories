"""Spec 1910: how many of a player's moments in each analysed match were there when their page was
last opened, kept with the account so "new" on the Library's player card is right on any device."""

import pytest
from fastapi.testclient import TestClient

A, B = "analysed-" + "a" * 32, "analysed-" + "b" * 32


@pytest.fixture
def player(client: TestClient) -> int:
    made = client.post("/api/players", json={"display_name": "Sam Example"})
    assert made.status_code in (200, 201)
    return int(made.json()["id"])


def test_nothing_is_seen_until_the_page_is_opened(client: TestClient, player: int) -> None:
    assert client.get(f"/api/players/{player}/analysed-seen").json() == {"counts": {}}


def test_a_later_visit_replaces_a_match_and_keeps_the_others(
    client: TestClient, player: int
) -> None:
    url = f"/api/players/{player}/analysed-seen"
    client.put(url, json={"counts": {A: 40, B: 7}})
    assert client.put(url, json={"counts": {A: 43}}).json() == {"counts": {A: 43, B: 7}}
    assert client.get(url).json() == {"counts": {A: 43, B: 7}}


def test_each_player_has_their_own(client: TestClient, player: int) -> None:
    other = client.post("/api/players", json={"display_name": "Alex Sample"}).json()["id"]
    client.put(f"/api/players/{player}/analysed-seen", json={"counts": {A: 40}})
    assert client.get(f"/api/players/{other}/analysed-seen").json() == {"counts": {}}


@pytest.mark.parametrize("counts", [{A: -1}, {"not-a-match": 3}, {A: "many"}, None])
def test_a_bad_count_is_refused_and_nothing_changes(
    client: TestClient, player: int, counts: object
) -> None:
    url = f"/api/players/{player}/analysed-seen"
    client.put(url, json={"counts": {A: 40}})
    assert client.put(url, json={"counts": counts}).status_code == 422
    assert client.get(url).json() == {"counts": {A: 40}}


def test_an_unknown_player_is_not_found(client: TestClient) -> None:
    assert client.get("/api/players/999/analysed-seen").status_code == 404
    assert client.put("/api/players/999/analysed-seen", json={"counts": {}}).status_code == 404
