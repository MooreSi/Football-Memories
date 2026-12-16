"""Spec 1330: a Veo match where Veo missed half-time, found and put right.

Veo's own/opponent follows attacking direction. When it never marks a second period its sides flip
at the break (261213 NL vs Birmingham Rangers: Veo showed 2-3, the real result was 5-0 to NL). The
laws give the second half's kick-off to the team that did not take the first, and Veo's own data
agrees in every cached match where it can be checked; a match whose two opening kick-offs went to
the same side has one half turned round. Which half (owner decision 036): when Veo's `halves` lists
only the half after the break, that is the half it read (Birmingham Rangers, checked on video), so
the first half is turned round; otherwise the second.
"""

import copy
from typing import Any

# The break: the longest gap between team events (real breaks 159-563 s; in-play gaps under 60 s).
MIN_BREAK_S = 120.0
# A kick-off this soon after a goal is the conceding team's restart, not a half starting.
AFTER_GOAL_S = 180.0
# The second half's kick-off is among the first events after the break.
KICK_WITHIN = 3

STAT_KINDS = {
    "goals": "GOAL",
    "total_attempts": "SHOT",
    "corners": "CORNER KICK",
    "fouls": "FOUL",
    "free_kicks": "FREE KICK",
}
OTHER = {"own": "opponent", "opponent": "own"}
# A listed half "starts at the break" when it starts this close to the first event after it.
HALF_START_S = 60.0


def _break_start(events: list[dict[str, Any]]) -> int | None:
    """Index of the first event after a missed half-time; None when nothing says Veo missed it."""
    if any(isinstance(e.get("period"), int) and e["period"] >= 2 for e in events):
        return None
    gaps = [(events[i + 1]["time_s"] - events[i]["time_s"], i + 1) for i in range(len(events) - 1)]
    if not gaps:
        return None
    gap, after = max(gaps)
    if gap < MIN_BREAK_S:
        return None
    first = next((e for e in events[:after] if e["type"] == "KICK OFF"), None)
    second = next((e for e in events[after : after + KICK_WITHIN] if e["type"] == "KICK OFF"), None)
    if first is None or second is None or first.get("side") not in OTHER:
        return None
    if any(
        e["type"] == "GOAL" and 0 <= second["time_s"] - e["time_s"] <= AFTER_GOAL_S for e in events
    ):
        return None
    return after if first["side"] == second.get("side") else None


def _trusted_half(item: dict[str, Any], restart_s: float) -> str:
    """'second' when Veo's `halves` lists only the half after the break, else 'first'."""
    halves = item.get("halves")
    if isinstance(halves, list) and len(halves) == 1:
        span = halves[0]
        if (
            isinstance(span, list)
            and span
            and isinstance(span[0], (int, float))
            and abs(span[0] - restart_s) <= HALF_START_S
        ):
            return "second"
    return "first"


def _count(events: list[dict[str, Any]], kind: str) -> dict[str, int]:
    found = {"own": 0, "opponent": 0}
    for e in events:
        if e["type"] == kind and e.get("side") in found:
            found[e["side"]] += 1
    return found


def fix_missed_half_time(item: dict[str, Any]) -> dict[str, Any]:
    """The item with one half's sides turned round when Veo missed half-time; the same item
    otherwise. Score, key stats and totals are counted again from the corrected events (Veo's equal
    its own event counts); `veo_score` keeps what Veo showed. A fixed item is never fixed again."""
    data = item.get("team_data")
    if not isinstance(data, dict) or "veo_sides_fixed" in item:
        return item
    raw = data.get("events")
    if not isinstance(raw, list) or not all(
        isinstance(e, dict)
        and isinstance(e.get("type"), str)
        and isinstance(e.get("time_s"), (int, float))
        for e in raw
    ):
        return item
    events = sorted(raw, key=lambda e: e["time_s"])
    after = _break_start(events)
    if after is None:
        return item

    fixed = copy.deepcopy(item)
    corrected = [dict(e) for e in events]
    restart_s = corrected[after]["time_s"]
    turned = "first" if _trusted_half(item, restart_s) == "second" else "second"
    for e in corrected[:after] if turned == "first" else corrected[after:]:
        if e.get("side") in OTHER:
            e["side"] = OTHER[e["side"]]
    data = fixed["team_data"]
    data["events"] = corrected
    stats = data.get("stats")
    if isinstance(stats, dict):
        for name, kind in STAT_KINDS.items():
            if name in stats:
                stats[name] = _count(corrected, kind)
    totals = data.get("totals")
    if isinstance(totals, dict):
        for name in list(totals):
            if name == "missed_shots":
                shots, goals = _count(corrected, "SHOT"), _count(corrected, "GOAL")
                totals[name] = {s: shots[s] - goals[s] for s in OTHER}
            else:
                totals[name] = _count(corrected, name.upper().replace("_", " "))
    goals = _count(corrected, "GOAL")
    if isinstance(item.get("score"), dict):
        fixed["veo_score"] = dict(item["score"])
        fixed["score"] = {"ours": goals["own"], "theirs": goals["opponent"]}
    fixed["veo_sides_fixed"] = {
        "from_s": restart_s,
        "half": turned,
        "reason": "Veo missed half-time: both halves' kick-offs went to one team, so its sides "
        f"flipped at the break; the {turned} half is turned round",
    }
    return fixed
