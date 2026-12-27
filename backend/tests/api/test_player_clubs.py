"""Spec 1840: a player can play for more than one team."""

from fastapi.testclient import TestClient


def _make(client: TestClient, **more: object) -> dict:
    response = client.post("/api/players", json={"display_name": "Sam Example", **more})
    assert response.status_code == 201, response.text
    return response.json()


def test_teams_are_kept_in_order_and_the_first_is_plays_for(client: TestClient) -> None:
    made = _make(client, clubs=[" Riverside  Juniors ", "Hill Town"])
    assert made["clubs"] == ["Riverside Juniors", "Hill Town"]
    assert made["club_name"] == "Riverside Juniors"
    assert client.get(f"/api/players/{made['id']}").json()["clubs"] == made["clubs"]


def test_teams_are_added_reordered_and_removed(client: TestClient) -> None:
    made = _make(client, club_name="Riverside Juniors")
    assert made["clubs"] == ["Riverside Juniors"]
    url = f"/api/players/{made['id']}"
    more = client.patch(url, json={"clubs": ["Hill Town", "Riverside Juniors"]}).json()
    assert (more["club_name"], more["clubs"]) == ("Hill Town", ["Hill Town", "Riverside Juniors"])
    one = client.patch(url, json={"clubs": ["Riverside Juniors"]}).json()
    assert (one["club_name"], one["clubs"]) == ("Riverside Juniors", ["Riverside Juniors"])
    none = client.patch(url, json={"clubs": []}).json()
    assert (none["club_name"], none["clubs"]) == (None, [])


def test_blank_and_repeated_teams_are_dropped(client: TestClient) -> None:
    made = _make(client, clubs=["", "Hill Town", "HILL  town", "Ash"])
    assert made["clubs"] == ["Hill Town", "Ash"]


def test_a_page_that_only_knows_plays_for_keeps_the_other_teams(client: TestClient) -> None:
    made = _make(client, clubs=["Riverside Juniors", "Hill Town"])
    url = f"/api/players/{made['id']}"
    assert client.patch(url, json={"club_name": "Ash"}).json()["clubs"] == ["Ash", "Hill Town"]
    # Clearing it moves the next team up: a player with teams always has a first one.
    cleared = client.patch(url, json={"club_name": ""}).json()
    assert (cleared["club_name"], cleared["clubs"]) == ("Hill Town", ["Hill Town"])
    # Another field alone touches no team.
    assert client.patch(url, json={"position": "GK"}).json()["clubs"] == ["Hill Town"]


def test_too_many_or_overlong_teams_are_refused(client: TestClient) -> None:
    made = _make(client, clubs=["A", "B", "C", "D"])
    url = f"/api/players/{made['id']}"
    assert client.patch(url, json={"clubs": ["A", "B", "C", "D", "E"]}).status_code == 422
    assert client.patch(url, json={"clubs": ["x" * 201]}).status_code == 422
    assert client.get(url).json()["clubs"] == ["A", "B", "C", "D"]


def test_every_team_survives_a_backup_and_restore(client: TestClient) -> None:
    made = _make(client, clubs=["Riverside Juniors", "Hill Town"])
    url = f"/api/players/{made['id']}"
    name = client.post("/api/backups").json()["name"]
    client.patch(url, json={"clubs": ["Ash"]})
    restored = client.post(f"/api/backups/{name}/restore", json={"confirm": "RESTORE"})
    assert restored.status_code == 200, restored.text
    assert client.get(url).json()["clubs"] == ["Riverside Juniors", "Hill Town"]
