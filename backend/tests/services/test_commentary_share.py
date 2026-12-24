"""Spec 1590: one commentary for every library with the same match. Claude is a fake: no network."""

from __future__ import annotations

import json
import threading
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.commentary_service import create_app
from app.services import commentary_facts as cf
from app.services.commentary_share import KEPT_FOR_PEOPLE, Ask, Shelf, ask_for
from app.services.commentary_writer import CommentaryError
from tests.services.test_commentary import facts

SAM, ALEX = "Sam Example", "Alex Demo"


class FakeWriter:
    def __init__(self) -> None:
        self.asked: list[cf.CodedFacts] = []
        self.left = 30
        self.names = "[P1] scored. [OURS] and [THEIRS] drew."

    def ready(self) -> bool:
        return True

    def left_today(self) -> int:
        return self.left

    def write(self, coded: cf.CodedFacts) -> cf.Written:
        self.asked.append(coded)
        text = f"Telling {len(self.asked)}: {self.names}"
        return cf.Written.model_validate(
            {
                "headline": "A draw",
                "summary": text,
                "passages": [{"moments": ["m1"], "text": "[P1] put [OURS] ahead."}],
                "numbers": "",
                "players": [{"player": "[P1]", "text": "[P1] was busy."}],
            }
        )


@pytest.fixture
def writer() -> FakeWriter:
    return FakeWriter()


@pytest.fixture
def shelf(writer: FakeWriter, tmp_path: Path) -> Shelf:
    return Shelf(writer, tmp_path / "kept")  # type: ignore[arg-type]


def ask(match: str = "hudl-1", *, again: bool = False, auto: bool = False, **over: Any) -> Ask:
    coded, names = cf.encode(facts(**over))
    return ask_for(match, coded, names, again=again, auto=auto)


def turned_round() -> dict[str, Any]:
    """The same match in a library that read more about Alex, so Sam is no longer [P1]."""
    return {
        "players": [
            {"name": ALEX, "moments": 20, "counts": []},
            {"name": SAM.upper(), "moments": 12, "counts": []},
        ],
        "stats": [{"label": "Corners", "ours": 2, "theirs": 1}],
    }


def told_to(match: str, shelf: Shelf, **over: Any) -> str:
    coded, names = cf.encode(facts(**over))
    written = shelf.write(ask_for(match, coded, names, again=False, auto=False))
    return json.dumps(cf.finish(written, coded, names))


def test_a_second_library_gets_the_first_ones_with_its_own_names(
    shelf: Shelf, writer: FakeWriter
) -> None:
    assert "Sam Example put Rovers Juniors ahead." in told_to("hudl-1", shelf)
    second = told_to("hudl-1", shelf, ours="Rovers", **turned_round())
    assert len(writer.asked) == 1
    assert "SAM EXAMPLE put Rovers ahead." in second and ALEX not in second


def test_another_match_is_written_for_itself(shelf: Shelf, writer: FakeWriter) -> None:
    told_to("hudl-1", shelf)
    told_to("hudl-2", shelf)
    assert len(writer.asked) == 2


def test_a_corrected_score_or_a_confirmed_scorer_is_not_told_the_old_way(
    shelf: Shelf, writer: FakeWriter
) -> None:
    told_to("hudl-1", shelf)
    told_to("hudl-1", shelf, score={"ours": 2, "theirs": 1})
    assert len(writer.asked) == 2
    moments = facts().model_dump()["moments"]
    moments[0]["people"][0]["name"] = ALEX
    told_to("hudl-1", shelf, moments=moments)
    assert len(writer.asked) == 3


def test_one_naming_somebody_a_library_does_not_have_is_written_again(
    shelf: Shelf, writer: FakeWriter
) -> None:
    moments = facts().model_dump()["moments"]
    for m in moments:
        m["people"] = []
    told_to("hudl-1", shelf, moments=moments)
    told_to("hudl-1", shelf, moments=moments, players=[{"name": ALEX, "moments": 1}], keepers=[])
    assert len(writer.asked) == 2


def test_write_again_replaces_the_kept_one(shelf: Shelf, writer: FakeWriter) -> None:
    shelf.write(ask())
    assert shelf.write(ask(again=True)).summary.startswith("Telling 2")
    assert shelf.write(ask()).summary.startswith("Telling 2")


def test_two_libraries_asking_at_once_write_one(shelf: Shelf, writer: FakeWriter) -> None:
    started, go = threading.Event(), threading.Event()
    real = writer.write

    def slow(coded: cf.CodedFacts) -> cf.Written:
        started.set()
        go.wait(5)
        return real(coded)

    writer.write = slow  # type: ignore[method-assign]
    got: list[str] = []
    both = [threading.Thread(target=lambda: got.append(shelf.write(ask()).summary)) for _ in "ab"]
    both[0].start()
    assert started.wait(5)
    both[1].start()
    go.set()
    for t in both:
        t.join(5)
    assert len(writer.asked) == 1 and len(got) == 2 and got[0] == got[1]


def test_ones_written_by_themselves_leave_some_for_people(
    shelf: Shelf, writer: FakeWriter
) -> None:
    writer.left = KEPT_FOR_PEOPLE
    with pytest.raises(CommentaryError) as refused:
        shelf.write(ask(auto=True))
    assert refused.value.status == 429 and writer.asked == []
    shelf.write(ask())
    # A kept one costs nothing, so it is given whatever is left.
    assert shelf.write(ask(auto=True)).summary.startswith("Telling 1")


def test_an_answer_with_a_made_up_name_is_never_kept(shelf: Shelf, writer: FakeWriter) -> None:
    writer.names = "[P9] scored."
    with pytest.raises(cf.BadAnswer):
        shelf.write(ask())
    assert not list(shelf.folder.glob("*"))


def test_nothing_kept_or_asked_holds_a_name(shelf: Shelf, writer: FakeWriter) -> None:
    sent = ask()
    shelf.write(sent)
    kept = "".join(p.read_text() for p in shelf.folder.iterdir())
    for text in (kept, sent.model_dump_json()):
        assert "[P1]" in text
        for name in ("Sam", "Example", "Alex", "Rovers", "Northgate", "hudl-1"):
            assert name.casefold() not in text.casefold()
    # The tokens stay with the service: what goes to Claude is the coded facts alone.
    assert "who" not in type(writer.asked[0]).model_fields


def test_the_service_shares_and_still_answers_a_library_not_yet_updated(
    shelf: Shelf, writer: FakeWriter
) -> None:
    client = TestClient(create_app(writer, shelf))  # type: ignore[arg-type]
    body = ask().model_dump()
    assert client.post("/shared", json=body).status_code == 200
    assert client.post("/shared", json=body).json()["summary"].startswith("Telling 1")
    old = client.post("/commentary", json=body["facts"])
    assert old.status_code == 200 and old.json()["summary"].startswith("Telling 2")
    named = client.post("/shared", json={**body, "who": {SAM: "0" * 64}})
    assert named.status_code == 422 and "Sam" not in named.text
    writer.names = "[P9] scored."
    assert client.post("/shared", json=ask("other").model_dump()).status_code == 502
