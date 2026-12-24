"""Spec 1560: AI commentary. Names never leave the library, the answer is checked before it is
kept, the daily limit holds, and the key is never logged. Claude is a fake: no network."""

from __future__ import annotations

import json
import logging
import re
from datetime import date
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import anthropic
import httpx2
import pytest
from pydantic import ValidationError

from app.services import commentary_facts as cf
from app.services import commentary_writer as cw

REPO = Path(__file__).resolve().parents[3]


def facts(**over: Any) -> cf.Facts:
    base: dict[str, Any] = {
        "source": "hudl",
        "ours": "Rovers Juniors",
        "theirs": "Northgate",
        "age_group": "U11",
        "score": {"ours": 1, "theirs": 1},
        "moments": [
            {
                "id": "m1",
                "kind": "goal",
                "side": "ours",
                "time_s": 300,
                "clock": "1H 5:00",
                "score": {"ours": 1, "theirs": 0},
                "people": [{"name": "Sam Example", "role": "scorer"}],
            },
            {"id": "m2", "kind": "corner", "side": "theirs", "time_s": 400, "clock": "1H 6:40"},
            {"id": "m3", "kind": "goal", "side": "theirs", "time_s": 900, "clock": "2H 1:00"},
        ],
        "stats": [{"label": "Corners", "ours": 0, "theirs": 1}],
        "players": [
            {
                "name": "Sam Example",
                "moments": 12,
                "counts": [{"label": "Tackles", "count": 3, "direct": True}],
            },
            {"name": "Alex Demo", "moments": 4, "counts": []},
        ],
        "keepers": [{"name": "Jo Keeper", "saves": 2, "conceded": 1, "confirmed": True}],
    }
    return cf.Facts.model_validate({**base, **over})


def answer(**over: Any) -> dict[str, Any]:
    return {
        "headline": "[OURS] held by [THEIRS]",
        "summary": "[P1] put [OURS] ahead.",
        "passages": [
            {"moments": ["m3"], "text": "[THEIRS] level."},
            {"moments": ["m1"], "text": "[P1]'s goal."},
        ],
        "numbers": "One corner in the match.",
        "players": [{"player": "[P1]", "text": "[P1] was tagged 12 times."}],
        **over,
    }


def test_no_name_is_left_in_what_is_sent() -> None:
    coded, names = cf.encode(facts())
    sent = coded.model_dump_json()
    for word in (
        "Rovers",
        "Juniors",
        "Northgate",
        "Sam",
        "Example",
        "Alex",
        "Demo",
        "Jo ",
        "Keeper",
    ):
        assert word not in sent
    # Negative control: the same search finds them before coding.
    assert "Sam Example" in facts().model_dump_json()
    assert names["[P1]"] == "Sam Example" and names["[OURS]"] == "Rovers Juniors"


def test_one_player_has_one_code_however_the_name_is_cased() -> None:
    f = facts(players=[{"name": "SAM EXAMPLE", "moments": 1, "counts": []}])
    coded, _ = cf.encode(f)
    assert coded.moments[0].people[0].name == coded.players[0].name


def test_the_writer_refuses_facts_that_carry_a_name() -> None:
    raw = cf.encode(facts())[0].model_dump()
    cf.CodedFacts.model_validate(raw)  # control: coded facts are accepted
    raw["players"][0]["name"] = "Sam Example"
    with pytest.raises(ValidationError):
        cf.CodedFacts.model_validate(raw)


def test_a_label_that_is_not_the_apps_own_is_refused() -> None:
    with pytest.raises(ValidationError):
        facts(stats=[{"label": "Sam Example goals", "ours": 1, "theirs": 0}])


def test_the_label_lists_match_the_page() -> None:
    lib = REPO / "frontend" / "src" / "lib"
    metrics = re.findall(r'label: "([^"]+)", stems', (lib / "playerStats.ts").read_text())
    assert len(metrics) > 20 and set(metrics) == cf.PLAYER_LABELS
    team = (lib / "hudlTeamStats.ts").read_text().split("const ROWS")[1].split("];")[0]
    rows = re.findall(r'"([A-Z][a-z][^"]*)"\]', team)
    veo = (lib / "veoTeamSplit.ts").read_text().split("const STATS")[1].split("function count")[0]
    rows += re.findall(r'\["[a-z_]+", "([^"]+)"', veo)
    assert len(rows) > 15 and set(rows) <= cf.STAT_LABELS


def test_names_go_back_in_and_passages_are_in_match_order() -> None:
    coded, names = cf.encode(facts())
    done = cf.finish(cf.Written.model_validate(answer()), coded, names)
    assert done["headline"] == "Rovers Juniors held by Northgate"
    assert [p["text"] for p in done["passages"]] == ["Sam Example's goal.", "Northgate level."]
    assert done["passages"][0]["time_s"] == 300 and done["passages"][0]["clock"] == "1H 5:00"
    assert done["players"] == [{"name": "Sam Example", "text": "Sam Example was tagged 12 times."}]


def test_an_unknown_player_code_is_refused() -> None:
    coded, names = cf.encode(facts())
    with pytest.raises(cf.BadAnswer):
        cf.finish(cf.Written.model_validate(answer(summary="[P9] scored.")), coded, names)


def test_an_unknown_moment_is_dropped_and_a_missing_goal_is_added() -> None:
    coded, names = cf.encode(facts())
    only = [{"moments": ["m99"], "text": "Invented."}, {"moments": ["m1"], "text": "Goal."}]
    done = cf.finish(cf.Written.model_validate(answer(passages=only)), coded, names)
    assert [p["text"] for p in done["passages"]] == ["Goal.", "Goal for Northgate."]


# --- the request -------------------------------------------------------------------------


def client_answering(status: int, body: dict[str, Any], seen: list[dict[str, Any]]) -> Any:
    def handle(request: httpx2.Request) -> httpx2.Response:
        seen.append({"headers": dict(request.headers), "body": json.loads(request.content)})
        return httpx2.Response(status, json=body)

    def make(key: str) -> anthropic.Anthropic:
        return anthropic.Anthropic(
            api_key=key,
            max_retries=0,
            http_client=anthropic.DefaultHttpxClient(transport=httpx2.MockTransport(handle)),
        )

    return make


def message(text: str, stop: str = "end_turn") -> dict[str, Any]:
    return {
        "id": "msg_1",
        "type": "message",
        "role": "assistant",
        "model": cw.MODEL,
        "content": [{"type": "text", "text": text}],
        "stop_reason": stop,
        "stop_sequence": None,
        "usage": {"input_tokens": 10, "output_tokens": 10},
    }


@pytest.fixture
def writer(tmp_path: Path) -> cw.Writer:
    key = tmp_path / "key"
    key.write_text("sk-ant-test-planted\n")
    return cw.Writer(key_file=key, count_file=tmp_path / "count.json")


def test_the_request_has_the_coded_facts_and_the_answer_is_read(
    writer: cw.Writer, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[dict[str, Any]] = []
    body = message(json.dumps(answer()))
    monkeypatch.setattr(cw, "make_client", client_answering(200, body, seen))
    written = writer.write(cf.encode(facts())[0])
    assert written.headline == "[OURS] held by [THEIRS]"
    sent = seen[0]["body"]
    assert sent["model"] == "claude-opus-5-6"
    assert sent["output_config"]["format"]["type"] == "json_schema"
    assert "Sam" not in json.dumps(sent) and "[P1]" in json.dumps(sent["messages"])
    assert seen[0]["headers"]["authorization"] == "Bearer sk-ant-test-planted"
    assert writer.left_today() == cw.DAILY_LIMIT - 1


@pytest.mark.parametrize("stop", ["refusal", "max_tokens", "schema_enforcement_failed"])
def test_an_answer_that_did_not_finish_is_not_used(
    writer: cw.Writer, monkeypatch: pytest.MonkeyPatch, stop: str
) -> None:
    body = message(json.dumps(answer()), stop)
    monkeypatch.setattr(cw, "make_client", client_answering(200, body, []))
    with pytest.raises(cw.CommentaryError):
        writer.write(cf.encode(facts())[0])


def test_a_refused_key_is_said_plainly_never_logged_and_not_counted(
    writer: cw.Writer, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    error = {"type": "error", "error": {"type": "authentication_error", "message": "invalid"}}
    monkeypatch.setattr(cw, "make_client", client_answering(401, error, []))
    with caplog.at_level(logging.DEBUG), pytest.raises(cw.CommentaryError) as raised:
        writer.write(cf.encode(facts())[0])
    assert "key" in str(raised.value)
    assert "sk-ant" not in caplog.text and "sk-ant" not in str(raised.value)
    assert "AuthenticationError" in caplog.text  # control: the failure itself was logged
    assert writer.left_today() == cw.DAILY_LIMIT


def test_the_daily_limit_stops_the_request_and_resets_the_next_day(
    writer: cw.Writer, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[dict[str, Any]] = []
    body = message(json.dumps(answer()))
    monkeypatch.setattr(cw, "make_client", client_answering(200, body, seen))
    writer.count_file.write_text(
        json.dumps({"day": date.today().isoformat(), "used": cw.DAILY_LIMIT})
    )
    with pytest.raises(cw.CommentaryError) as raised:
        writer.write(cf.encode(facts())[0])
    assert raised.value.status == 429 and seen == []
    writer.count_file.write_text(json.dumps({"day": "2020-01-01", "used": cw.DAILY_LIMIT}))
    writer.write(cf.encode(facts())[0])
    assert len(seen) == 1


@pytest.mark.parametrize("content", [None, "", "  \n"])
def test_with_no_key_nothing_is_asked(tmp_path: Path, content: str | None) -> None:
    key = tmp_path / "key"
    if content is not None:
        key.write_text(content)
    w = cw.Writer(key_file=key, count_file=tmp_path / "count.json")
    assert not w.ready()
    with pytest.raises(cw.CommentaryError) as raised:
        w.write(cf.encode(facts())[0])
    assert raised.value.status == 503


# --- the shared service ------------------------------------------------------------------


def test_the_service_answers_only_its_two_routes_and_only_coded_facts(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from fastapi.testclient import TestClient

    from app import commentary_service

    fake = SimpleNamespace(
        ready=lambda: True,
        left_today=lambda: 7,
        write=lambda f: cf.Written.model_validate(answer()),
    )
    service = TestClient(commentary_service.create_app(fake))  # type: ignore[arg-type]
    assert service.get("/status").json() == {"ready": True, "left_today": 7}
    coded = cf.encode(facts())[0].model_dump()
    assert service.post("/commentary", json=coded).json()["summary"].startswith("[P1]")
    coded["ours"] = "Rovers Juniors"
    refused = service.post("/commentary", json=coded)
    assert refused.status_code == 422 and "Rovers" not in refused.text
    assert service.get("/docs").status_code == 404


def test_a_passage_with_a_goal_opens_at_the_goal() -> None:
    moments = [
        {"id": "m1", "kind": "attempt", "side": "theirs", "time_s": 60, "clock": "1H 1:00"},
        {"id": "m2", "kind": "goal", "side": "ours", "time_s": 200, "clock": "1H 3:20"},
        {"id": "m3", "kind": "corner", "side": "ours", "time_s": 300, "clock": "1H 5:00"},
    ]
    coded, names = cf.encode(facts(moments=moments))
    told = [{"moments": ["m1", "m2"], "text": "One."}, {"moments": ["m3"], "text": "Two."}]
    got = cf.finish(cf.Written.model_validate(answer(passages=told)), coded, names)["passages"]
    assert [(p["clock"], p["kind"], p["side"]) for p in got] == [
        ("1H 3:20", "goal", "ours"),
        ("1H 5:00", "corner", "ours"),
    ]


@pytest.mark.parametrize(
    ("told", "read"),
    [
        ("[OURS]' terms", "Rovers Juniors' terms"),
        ("[OURS]'s terms", "Rovers Juniors' terms"),
        ("[THEIRS]' goal", "Northgate's goal"),
        ("[THEIRS]\u2019s goal", "Northgate's goal"),
        ("[OURS] won 4\u20131", "Rovers Juniors won 4-1"),
    ],
)
def test_names_and_scores_read_properly_once_put_back(told: str, read: str) -> None:
    coded, names = cf.encode(facts(theirs="Northgate"))
    done = cf.finish(cf.Written.model_validate(answer(summary=told)), coded, names)
    assert done["summary"] == read
