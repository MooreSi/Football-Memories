"""Spec 1670: a player made by hand, for a library with no Hudl tags to pick one from."""

from fastapi.testclient import TestClient

DETAILS = {
    "display_name": "  Sam   Example ",
    "shirt_number": " 7 ",
    "position": " Midfielder ",
    "club_name": " Riverside Juniors ",
    "card_style": "gold",
}


def test_a_player_made_by_hand_is_saved_trimmed_and_becomes_my_player(client: TestClient) -> None:
    response = client.post("/api/players", json=DETAILS)
    assert response.status_code == 201, response.text
    made = response.json()
    assert made["display_name"] == "Sam Example"
    assert made["shirt_number"] == "7"
    assert made["position"] == "Midfielder"
    assert made["club_name"] == "Riverside Juniors"
    assert made["card_style"] == "gold"
    assert made["is_primary"] is True
    assert made["photo_url"] is None
    assert made["totals"] == {"matches": 0, "moments": 0, "unwatched": 0, "favourites": 0}
    assert client.get("/api/preferences").json()["primary_player_id"] == made["id"]
    assert [p["display_name"] for p in client.get("/api/players").json()] == ["Sam Example"]
    assert client.get(f"/api/players/{made['id']}").json() == made


def test_only_a_name_is_needed(client: TestClient) -> None:
    made = client.post("/api/players", json={"display_name": "Sam Example"})
    assert made.status_code == 201, made.text
    body = made.json()
    assert (body["shirt_number"], body["position"], body["club_name"]) == (None, None, None)
    assert body["card_style"] == "classic"


def test_a_blank_or_overlong_name_is_refused_and_nothing_is_made(client: TestClient) -> None:
    for name in ["", "   ", "x" * 201]:
        response = client.post("/api/players", json={"display_name": name})
        assert response.status_code in {400, 422}, (name, response.text)
    assert client.post("/api/players", json={"shirt_number": "7"}).status_code == 422
    assert client.get("/api/players").json() == []
    assert client.get("/api/preferences").json()["primary_player_id"] is None


def test_the_same_name_in_another_case_is_refused(client: TestClient) -> None:
    first = client.post("/api/players", json={"display_name": "Sam Example"})
    assert first.status_code == 201
    again = client.post("/api/players", json={"display_name": "SAM  example"})
    assert again.status_code == 409
    assert "Sam Example" in again.json()["detail"]
    assert len(client.get("/api/players").json()) == 1
    # Negative control: the check tells names apart, it does not refuse every second player.
    other = client.post("/api/players", json={"display_name": "Sam Exampl"})
    assert other.status_code == 201
    assert len(client.get("/api/players").json()) == 2
    assert client.get("/api/preferences").json()["primary_player_id"] == other.json()["id"]


def test_an_unknown_card_style_is_refused(client: TestClient) -> None:
    response = client.post(
        "/api/players", json={"display_name": "Sam Example", "card_style": "rainbow"}
    )
    assert response.status_code == 422
    assert client.get("/api/players").json() == []
