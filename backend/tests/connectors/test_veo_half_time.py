"""Spec 1330: a Veo match where Veo missed half-time has its second half's sides put right.

Modelled on 261213 NL vs Birmingham Rangers: every event period 1, the first kick-off and the
second half's kick-off both given to "own", Veo's 2-3 really 0-5."""

import copy
import json
from pathlib import Path
from typing import Any

from app.connectors.veo._connection import VeoConnection
from app.connectors.veo._half_time import fix_missed_half_time

OTHER = {"own": "opponent", "opponent": "own"}


def ev(kind: str, side: str, at: float, period: int = 1) -> dict[str, Any]:
    return {"type": kind, "side": side, "time_s": at, "period": period}


def item(events: list[dict[str, Any]], score: dict[str, int] | None = None) -> dict[str, Any]:
    counts: dict[str, dict[str, int]] = {}
    for e in events:
        counts.setdefault(e["type"], {"own": 0, "opponent": 0})[e["side"]] += 1
    zero = {"own": 0, "opponent": 0}

    def of(kind: str) -> dict[str, int]:
        return dict(counts.get(kind, zero))

    shots, goals = of("SHOT"), of("GOAL")
    return {
        "id": "veo-x",
        "title": "261213 NL vs Birmingham Rangers",
        "score": score or {"ours": goals["own"], "theirs": goals["opponent"]},
        "team_data": {
            "stats": {
                "goals": goals,
                "total_attempts": shots,
                "corners": of("CORNER KICK"),
                "fouls": of("FOUL"),
                "free_kicks": of("FREE KICK"),
            },
            "events": events,
            "totals": {
                "goal": goals,
                "shot": shots,
                "kick_off": of("KICK OFF"),
                "corner_kick": of("CORNER KICK"),
                "missed_shots": {s: shots[s] - goals[s] for s in ("own", "opponent")},
            },
            "v": 2,
        },
    }


# First half: opponent score three (own kicks off after each). Break 1995-2210 s. Second half:
# Veo gives the kick-off to own again (should be opponent), then the opponent's two goals to own.
FLIPPED = [
    ev("KICK OFF", "own", 388.6),
    ev("SHOT", "own", 413.9),
    ev("CORNER KICK", "opponent", 600.0),
    ev("OUT OF PLAY", "own", 700.0),
    ev("OUT OF PLAY", "opponent", 800.0),
    ev("OUT OF PLAY", "own", 900.0),
    ev("OUT OF PLAY", "opponent", 1000.0),
    ev("OUT OF PLAY", "own", 1100.0),
    ev("OUT OF PLAY", "own", 1200.0),
    ev("SHOT", "opponent", 1264.0),
    ev("GOAL", "opponent", 1264.6),
    ev("KICK OFF", "own", 1307.0),
    ev("SHOT", "opponent", 1357.5),
    ev("GOAL", "opponent", 1357.8),
    ev("KICK OFF", "own", 1375.0),
    ev("SHOT", "opponent", 1500.5),
    ev("GOAL", "opponent", 1500.7),
    ev("KICK OFF", "own", 1519.0),
    ev("OUT OF PLAY", "own", 1600.0),
    ev("OUT OF PLAY", "opponent", 1700.0),
    ev("OUT OF PLAY", "own", 1800.0),
    ev("OUT OF PLAY", "own", 1900.0),
    ev("FOUL", "own", 1957.4),
    ev("KICK OFF", "own", 2210.2),
    ev("OUT OF PLAY", "own", 2250.0),
    ev("SHOT", "opponent", 2300.0),
    ev("OUT OF PLAY", "opponent", 2400.0),
    ev("SHOT", "own", 2531.0),
    ev("GOAL", "own", 2531.9),
    ev("KICK OFF", "opponent", 2571.0),
    ev("OUT OF PLAY", "own", 2650.0),
    ev("OUT OF PLAY", "own", 2750.0),
    ev("SHOT", "own", 2878.3),
    ev("GOAL", "own", 2878.6),
    ev("KICK OFF", "opponent", 2898.0),
    ev("OUT OF PLAY", "opponent", 3000.0),
    ev("OUT OF PLAY", "own", 3100.0),
    ev("OUT OF PLAY", "own", 3200.0),
    ev("OUT OF PLAY", "opponent", 3300.0),
    ev("OUT OF PLAY", "own", 3400.0),
    ev("FREE KICK", "opponent", 3500.0),
]
FIRST_HALF = 23


def test_a_match_veo_split_at_half_time_has_its_second_half_turned_round() -> None:
    fixed = fix_missed_half_time(item(FLIPPED))
    sides = [(e["time_s"], e["side"]) for e in fixed["team_data"]["events"]]
    assert sides[:FIRST_HALF] == [(e["time_s"], e["side"]) for e in FLIPPED[:FIRST_HALF]]
    assert sides[FIRST_HALF:] == [(e["time_s"], OTHER[e["side"]]) for e in FLIPPED[FIRST_HALF:]]
    goal_sides = [
        (e["time_s"], e["side"])
        for e in fixed["team_data"]["events"]
        if e["type"] in ("GOAL", "KICK OFF")
    ]
    assert goal_sides[-5:] == [
        (2210.2, "opponent"),
        (2531.9, "opponent"),
        (2571.0, "own"),
        (2878.6, "opponent"),
        (2898.0, "own"),
    ]
    assert fixed["score"] == {"ours": 0, "theirs": 5}
    assert fixed["veo_score"] == {"ours": 2, "theirs": 3}
    assert fixed["veo_sides_fixed"]["from_s"] == 2210.2
    stats, totals = fixed["team_data"]["stats"], fixed["team_data"]["totals"]
    assert stats["goals"] == {"own": 0, "opponent": 5}
    assert stats["total_attempts"] == {"own": 2, "opponent": 5}
    assert stats["fouls"] == {"own": 1, "opponent": 0}
    assert stats["free_kicks"] == {"own": 1, "opponent": 0}
    assert totals["goal"] == {"own": 0, "opponent": 5}
    assert totals["kick_off"] == {"own": 6, "opponent": 1}
    assert totals["missed_shots"] == {"own": 2, "opponent": 0}
    assert totals["corner_kick"] == {"own": 0, "opponent": 1}


def test_the_item_it_was_given_is_left_as_it_was() -> None:
    raw = item(FLIPPED)
    before = copy.deepcopy(raw)
    fix_missed_half_time(raw)
    assert raw == before


def test_a_fixed_match_is_never_turned_round_again() -> None:
    once = fix_missed_half_time(item(FLIPPED))
    assert fix_missed_half_time(once) == once


def test_a_normal_match_whose_second_half_kick_off_goes_to_the_other_team_is_unchanged() -> None:
    normal = [
        *FLIPPED[:FIRST_HALF],
        ev("KICK OFF", "opponent", 2210.2),
        ev("SHOT", "opponent", 2300.0),
    ]
    raw = item(normal)
    assert fix_missed_half_time(raw) == raw


def test_a_match_where_veo_marked_the_second_period_is_trusted() -> None:
    marked = [*FLIPPED[:FIRST_HALF], *(dict(e, period=2) for e in FLIPPED[FIRST_HALF:])]
    raw = item(marked)
    assert fix_missed_half_time(raw) == raw


def test_a_kick_off_after_a_late_goal_and_a_long_stoppage_is_not_a_half_time() -> None:
    # Own scores, a 4-minute stoppage (an injury), own kicks off: wrong by the laws, but a kick-off
    # after a goal belongs to the team that conceded, so nothing here says Veo missed a break.
    late = [
        ev("KICK OFF", "own", 10.0),
        ev("SHOT", "own", 900.0),
        ev("GOAL", "opponent", 1000.0),
        ev("KICK OFF", "own", 1170.0),
        ev("SHOT", "opponent", 1300.0),
    ]
    raw = item(late)
    assert fix_missed_half_time(raw) == raw


def test_a_match_with_no_long_gap_is_unchanged() -> None:
    short = [ev("KICK OFF", "own", 10.0), ev("SHOT", "own", 60.0), ev("KICK OFF", "own", 150.0)]
    raw = item(short)
    assert fix_missed_half_time(raw) == raw


def test_a_match_with_no_kick_off_after_the_break_is_unchanged() -> None:
    no_kick = [*FLIPPED[:FIRST_HALF], ev("SHOT", "opponent", 2210.2), ev("SHOT", "own", 2300.0)]
    raw = item(no_kick)
    assert fix_missed_half_time(raw) == raw


def test_a_match_without_team_events_is_unchanged() -> None:
    bare = {"id": "veo-y", "score": {"ours": 1, "theirs": 0}, "team_data": None}
    assert fix_missed_half_time(bare) == bare
    assert fix_missed_half_time({"id": "veo-z"}) == {"id": "veo-z"}


def test_the_cached_library_serves_the_match_put_right_and_keeps_veos_own_on_disk(
    tmp_path: Path,
) -> None:
    raw = item(FLIPPED)
    normal = dict(item([*FLIPPED[:FIRST_HALF], ev("KICK OFF", "opponent", 2210.2)]), id="veo-n")
    (tmp_path / "library.json").write_text(json.dumps({"saved_at": 0, "matches": [raw, normal]}))
    on_disk = (tmp_path / "library.json").read_text()
    veo = VeoConnection(lambda: None, tmp_path, run=lambda work: work())

    served = veo.library()

    assert served[0]["score"] == {"ours": 0, "theirs": 5}
    assert served[0]["veo_score"] == {"ours": 2, "theirs": 3}
    assert served[1] == normal
    assert (tmp_path / "library.json").read_text() == on_disk


# 261213 NL vs Birmingham Rangers, on video (owner, 16 Dec 2026): Veo lists only the second half
# in `halves`, and that is the half it had right; its first half was the one turned round (NL won
# 5-0). A match whose `halves` covers only the half after the break has its first half put right.
def test_when_veo_lists_only_the_second_half_the_first_half_is_turned_round() -> None:
    raw = dict(item(FLIPPED), halves=[[2210.0, 3761.0]])
    fixed = fix_missed_half_time(raw)
    sides = [(e["time_s"], e["side"]) for e in fixed["team_data"]["events"]]
    assert sides[:FIRST_HALF] == [(e["time_s"], OTHER[e["side"]]) for e in FLIPPED[:FIRST_HALF]]
    assert sides[FIRST_HALF:] == [(e["time_s"], e["side"]) for e in FLIPPED[FIRST_HALF:]]
    assert fixed["score"] == {"ours": 5, "theirs": 0}
    assert fixed["veo_score"] == {"ours": 2, "theirs": 3}
    assert fixed["veo_sides_fixed"]["half"] == "first"
    assert fixed["team_data"]["totals"]["kick_off"] == {"own": 1, "opponent": 6}
    assert fixed["team_data"]["stats"]["goals"] == {"own": 5, "opponent": 0}


def test_with_both_halves_or_none_listed_the_second_half_is_turned_round() -> None:
    for halves in (None, [], [[388.0, 1995.0], [2210.0, 3761.0]], [[388.0, 1995.0]]):
        fixed = fix_missed_half_time(dict(item(FLIPPED), halves=halves))
        assert fixed["score"] == {"ours": 0, "theirs": 5}, halves
        assert fixed["veo_sides_fixed"]["half"] == "second", halves
