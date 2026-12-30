"""Spec 1890: a match's player numbers are worked out once, by the app's own code, and kept."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any

import pytest

from app import player_numbers_service as service

MATCH, JOB, RUN = "e" * 32, "a" * 32, "d" * 32


def want(folder: Path, key: str = "k1", match: str = MATCH, **more: Any) -> None:
    (folder / "wanted").mkdir(exist_ok=True)
    (folder / "wanted" / f"{match}.json").write_text(json.dumps({"key": key, **more}))


def saved(folder: Path, match: str = MATCH) -> dict[str, Any]:
    result: dict[str, Any] = json.loads((folder / f"{match}.json").read_text())
    return result


class Counter:
    """Stands in for Node: says what it was asked and answers in turn."""

    def __init__(self, *answers: Any) -> None:
        self.answers, self.asked = list(answers), []  # type: ignore[var-annotated]

    def __call__(self, request: Path) -> dict[str, Any]:
        self.asked.append(json.loads(request.read_text())["key"])
        answer = self.answers.pop(0) if self.answers else {"run": RUN, "share": 1, "players": {}}
        if isinstance(answer, Exception):
            raise answer
        return dict(answer)


def test_a_match_is_worked_out_once_and_again_only_when_its_key_changes(tmp_path: Path) -> None:
    count = Counter()
    keeper = service.Keeper(tmp_path, count, "logic-1")
    want(tmp_path, "k1")
    assert keeper.round() == 1
    assert saved(tmp_path) == {
        "key": "k1",
        "logic": "logic-1",
        "numbers": {"run": RUN, "share": 1, "players": {}},
    }
    assert keeper.round() == 0
    want(tmp_path, "k2")
    assert keeper.round() == 1
    assert count.asked == ["k1", "k2"]


def test_new_counting_code_works_every_match_out_again(tmp_path: Path) -> None:
    want(tmp_path)
    service.Keeper(tmp_path, Counter(), "logic-1").round()
    count = Counter()
    assert service.Keeper(tmp_path, count, "logic-2").round() == 1
    assert saved(tmp_path)["logic"] == "logic-2"


def test_a_failure_keeps_the_last_numbers_and_waits_before_another_try(tmp_path: Path) -> None:
    now = [0.0]
    count = Counter({"run": RUN, "share": 1, "players": {}}, RuntimeError("no"))
    keeper = service.Keeper(tmp_path, count, "logic-1", clock=lambda: now[0])
    want(tmp_path, "k1")
    keeper.round()
    want(tmp_path, "k2")
    assert keeper.round() == 0
    assert saved(tmp_path)["key"] == "k1"
    assert keeper.round() == 0 and count.asked == ["k1", "k2"]
    now[0] = service.AGAIN_S + 1
    assert keeper.round() == 1 and saved(tmp_path)["key"] == "k2"


def test_one_bad_match_does_not_stop_the_others(tmp_path: Path) -> None:
    want(tmp_path, match="1" * 32)
    want(tmp_path, match="2" * 32)
    (tmp_path / "wanted" / "notes.json").write_text("{}")
    (tmp_path / "wanted" / f"{'3' * 32}.json").write_text("not json")
    keeper = service.Keeper(tmp_path, Counter(RuntimeError("no")), "logic-1")
    assert keeper.round() == 1
    assert [p.name for p in tmp_path.glob("*.json")] == [f"{'2' * 32}.json"]


def test_nothing_is_done_before_anything_is_wanted(tmp_path: Path) -> None:
    assert service.Keeper(tmp_path, Counter(), "logic-1").round() == 0


# The real bundle on the real Node, on the same synthetic match as the frontend's tests.
def _match(folder: Path) -> dict[str, Any]:
    def pas(name: str, t: int, who: int, to: int, team: str = "own") -> dict[str, Any]:
        return {
            **{"id": name, "type": "pass", "team": team, "time_s": t, "end_s": t + 1},
            **{"track_id": who, "to_track_id": to, "evidence": ""},
        }

    def person(track: int, x: int, follow: int) -> dict[str, Any]:
        rows = [[i / 3, x, 20, 1, 1, 1, 0, 117, 148, 169, follow] for i in range(601)]
        return {"id": track, "kind": "person", "samples": rows}

    def piece(n: int, track: int, shirt: int, x: int) -> dict[str, Any]:
        reads = [[i * 10 + 5, shirt, 1] for i in range(20)]
        return {
            **{"id": n, "w": 0, "track": track, "from_s": 0, "to_s": 200, "a": [x, 20]},
            **{"b": [x, 20], "keeper": False, "votes": {str(shirt): 18}, "reads": reads},
        }

    window = {"job_id": JOB, "offset_s": 600, "duration_s": 200}
    names = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"]
    files = {
        "squad": {
            **{"version": 1, "pitch": {"length_m": 60, "width_m": 40}, "outfield": 2, "links": []},
            **{"windows": [{**window, "read": True}]},
            **{"pieces": [piece(0, 2, 8, 20), piece(1, 3, 4, 40)]},
        },
        "tracks": {
            **{"version": 1, "sample_fps": 3, "fields": names},
            **{"tracks": [person(2, 20, 12), person(3, 40, 13)]},
        },
        "analytics": {
            **{"source_sha256": "f" * 64, "review_revision": 1},
            "tags": [pas("p1", 20, 12, 13), pas("p2", 50, 12, 13), pas("p3", 80, 12, 19)],
        },
    }
    for name, data in files.items():
        (folder / f"{name}.data").write_text(json.dumps(data))
    match = {"halves": [[0, 1500]], "duration_s": 1500, "team": "RJ"}
    return {
        "record": {
            **{"id": MATCH, "title": "261108 RJ vs Northgate CB", "label": "Trial"},
            **{"veo_match_id": "veo-a", "created_at": "2026-12-13T22:00:00Z", "kit_runs": []},
            **{"windows": [{**window, "own_kit_index": 0}], "mine": False, "match": match},
        },
        **{"run": RUN, "squad": None, "squad_tracks": str(folder / "squad.data")},
        "parts": [
            {
                **{"job_id": JOB, "moments": None, "tracks": str(folder / "tracks.data")},
                "analytics": str(folder / "analytics.data"),
            }
        ],
    }


def test_the_shipped_code_counts_a_match(tmp_path: Path) -> None:
    want(tmp_path, **_match(tmp_path))
    assert service.Keeper(tmp_path, service.count_in_node, service.logic()).round() == 1
    players = saved(tmp_path)["numbers"]["players"]
    assert players["8"]["counts"]["passes"] == 3
    assert players["4"]["counts"]["received"] == 2


def test_the_shipped_code_fails_when_a_file_is_missing(tmp_path: Path) -> None:
    want(tmp_path, **_match(tmp_path))
    (tmp_path / "tracks.data").unlink()
    with pytest.raises(subprocess.CalledProcessError):
        service.count_in_node(tmp_path / "wanted" / f"{MATCH}.json")


def test_each_match_logs_its_goals_and_what_was_counted_once(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    """Spec 2280: the log says how many goals were counted, joined and differ from Veo's."""
    joined = [{"time_s": 1148.7, "team": "own", "by": "club", "agreed": False, "seen": [{}, {}]}]
    goals = {"score": {"ours": 3, "theirs": 2}, "veo": {"ours": 3, "theirs": 2}, "joined": joined}
    want(tmp_path)
    answer = {"run": RUN, "share": 1, "players": {}, "goals": {**goals, "doubled": []}}
    with caplog.at_level("INFO"):
        service.Keeper(tmp_path, Counter(answer), "logic-1").round()
    assert f"goals of {MATCH}: 3-2, Veo 3-2, 1 seen twice and counted once (1 on whose)" in (
        caplog.text
    )
    assert saved(tmp_path)["numbers"]["goals"]["joined"] == joined
    assert not [r for r in caplog.records if r.levelname == "WARNING"]


def test_a_goal_still_counted_twice_or_a_score_unlike_veos_is_a_warning(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    goals = {
        "score": {"ours": 4, "theirs": 2},
        "veo": {"ours": 3, "theirs": 2},
        "joined": [],
        "doubled": [1149],
    }
    want(tmp_path)
    answer = {"run": RUN, "share": 1, "players": {}, "goals": goals}
    with caplog.at_level("INFO"):
        service.Keeper(tmp_path, Counter(answer), "logic-1").round()
    warned = [r.getMessage() for r in caplog.records if r.levelname == "WARNING"]
    assert warned == [
        f"goals of {MATCH}: 4-2, Veo 3-2, 0 seen twice and counted once (0 on whose),"
        " COUNTED TWICE at 1149"
    ]
