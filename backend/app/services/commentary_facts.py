"""Spec 1560: what a commentary is written from, and the coding that keeps names here.

`Facts` is what the page sends its own library. `encode` swaps every team and player name for a
code and returns `CodedFacts`, the only shape the writer accepts: its name fields take nothing
but codes and its labels nothing but the app's own. `finish` checks the answer and puts the
names back.
"""

from __future__ import annotations

import re
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

# Must match the page's labels (tests/services/test_commentary.py reads them from its source).
STAT_LABELS = {
    "Possession %", "Goals", "Attempts", "Chances", "On target", "On target (estimate)",
    "Saves (estimate)", "Penalty area entries", "Attacking third entries", "Crosses", "Corners",
    "Assists", "Chances made", "Balls won",
    "Free kicks", "Fouls", "Throw-ins", "Goal kicks", "Missed shots", "Penalties", "Out of play",
}  # fmt: skip
PLAYER_LABELS = {
    "Goals", "Penalties scored", "Assists", "Key passes", "Passes", "Shots on target", "Chances",
    "Crosses", "Tackles", "Interceptions", "Blocks", "Clearances", "Defensive 1v1s",
    "Attacking 1v1s", "Fouls", "Fouls won", "Fouls conceded", "Successful dribbles",
    "Possession lost", "Offsides", "Regains", "Dribbling & RWTB", "Defensive actions",
    "Receiving", "Ball protection & turning", "Finishing",
}  # fmt: skip

OURS, THEIRS = "[OURS]", "[THEIRS]"
_CODE = re.compile(r"\[([^\[\]]*)\]")
_OWNED = re.compile(r"(\[[^\[\]]*\])['\u2019](?:s\b|(?=\s))")
_SCORE_DASH = re.compile(r"(?<=\d)[\u2013\u2014](?=\d)")


def _one_of(allowed: set[str]) -> AfterValidator:
    def check(value: str) -> str:
        if value not in allowed:
            raise ValueError("not one of the app's labels")
        return value

    return AfterValidator(check)


Side = Literal["ours", "theirs"]
Count = Annotated[int, Field(ge=0, le=100_000)]
Name = Annotated[str, Field(min_length=1, max_length=200)]
PlayerCode = Annotated[str, Field(pattern=r"^\[P[0-9]{1,3}\]$")]
Clock = Annotated[str, Field(pattern=r"^[0-9A-Za-z:+\- ]{1,16}$")]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Pair(_Strict):
    ours: Count
    theirs: Count


class Stat(_Strict):
    label: Annotated[str, _one_of(STAT_LABELS)]
    ours: Count
    theirs: Count


class Period(_Strict):
    label: Annotated[str, Field(pattern=r"^[0-9A-Za-z ]{1,20}$")]
    goals: Pair
    attempts: Pair
    corners: Pair


class PlayerCount(_Strict):
    label: Annotated[str, _one_of(PLAYER_LABELS)]
    count: Count
    # False: the team's event overlapped the player's clip, so it is involvement, not his action.
    direct: bool


class _Moment(_Strict):
    id: Annotated[str, Field(pattern=r"^m[0-9]{1,4}$")]
    kind: Literal["goal", "attempt", "penalty", "corner", "save"]
    side: Side
    time_s: float | None = None
    clock: Clock | None = None
    score: Pair | None = None


class _Facts(_Strict):
    source: Literal["hudl", "veo", "app"]
    age_group: Annotated[str, Field(pattern=r"^U[0-9]{1,2}$")] | None = None
    score: Pair | None = None
    stats: Annotated[list[Stat], Field(max_length=30)] = []
    periods: Annotated[list[Period], Field(max_length=8)] = []


Role = Literal["scorer", "likely scorer", "assist", "key pass", "shot on target", "chance"]


class Person(_Strict):
    name: Name
    role: Role


class Moment(_Moment):
    people: Annotated[list[Person], Field(max_length=8)] = []


class Player(_Strict):
    name: Name
    moments: Count
    minutes: Count | None = None
    counts: Annotated[list[PlayerCount], Field(max_length=30)] = []


class Keeper(_Strict):
    name: Name | None
    saves: Count | None
    conceded: Count
    confirmed: bool


class Facts(_Facts):
    ours: Name
    theirs: Name
    moments: Annotated[list[Moment], Field(max_length=200)] = []
    players: Annotated[list[Player], Field(max_length=60)] = []
    keepers: Annotated[list[Keeper], Field(max_length=10)] = []

    def empty(self) -> bool:
        return not (self.moments or self.stats or self.score)


class CodedPerson(Person):
    name: PlayerCode


class CodedMoment(_Moment):
    people: Annotated[list[CodedPerson], Field(max_length=8)] = []


class CodedPlayer(Player):
    name: PlayerCode


class CodedKeeper(Keeper):
    name: PlayerCode | None


class CodedFacts(_Facts):
    ours: Literal["[OURS]"]
    theirs: Literal["[THEIRS]"]
    moments: Annotated[list[CodedMoment], Field(max_length=200)] = []
    players: Annotated[list[CodedPlayer], Field(max_length=60)] = []
    keepers: Annotated[list[CodedKeeper], Field(max_length=10)] = []


class Passage(_Strict):
    moments: list[str]
    text: str


class PlayerLine(_Strict):
    player: str
    text: str


class Written(_Strict):
    """The writer's answer, still in codes."""

    headline: str
    summary: str
    passages: list[Passage]
    numbers: str
    players: list[PlayerLine]


class BadAnswer(ValueError):
    """The answer names something that is not in the match."""


def encode(facts: Facts) -> tuple[CodedFacts, dict[str, str]]:
    """The facts with codes for names, and what each code stands for."""
    names = {OURS: facts.ours, THEIRS: facts.theirs}
    codes: dict[str, str] = {}

    def code(name: str) -> str:
        key = " ".join(name.split()).casefold()
        if key not in codes:
            codes[key] = f"[P{len(codes) + 1}]"
            names[codes[key]] = name
        return codes[key]

    # The player list first: its spelling is the one the page shows.
    data = facts.model_dump()
    data.update(ours=OURS, theirs=THEIRS)
    for item in (
        *data["players"],
        *data["keepers"],
        *(p for m in data["moments"] for p in m["people"]),
    ):
        if item["name"] is not None:
            item["name"] = code(item["name"])
    return CodedFacts.model_validate(data), names


def _texts(written: Written) -> list[str]:
    return [
        written.headline, written.summary, written.numbers,
        *(p.text for p in written.passages),
        *(t for p in written.players for t in (p.player, p.text)),
    ]  # fmt: skip


def check(written: Written, coded: CodedFacts) -> Written:
    """The answer, if every name in it is one the facts gave it."""
    known = {OURS, THEIRS, *(p.name for p in coded.players), *(k.name for k in coded.keepers)}
    known |= {p.name for m in coded.moments for p in m.people}
    for text in _texts(written):
        if any(found.group(0) not in known for found in _CODE.finditer(text)):
            raise BadAnswer("unknown code in the answer")
    return written


def recode(written: Written, swap: dict[str, str | None]) -> Written | None:
    """The answer in another library's codes, or None when it names someone who is not there."""

    def change(value: Any) -> Any:
        if isinstance(value, str):
            return _CODE.sub(lambda m: codes.get(m.group(0)) or missing(), value)
        if isinstance(value, list):
            return [change(v) for v in value]
        return {k: change(v) for k, v in value.items()} if isinstance(value, dict) else value

    def missing() -> str:
        raise BadAnswer("somebody this library does not have")

    codes: dict[str, str | None] = {OURS: OURS, THEIRS: THEIRS, **swap}
    try:
        return Written.model_validate(change(written.model_dump()))
    except BadAnswer:
        return None


def finish(written: Written, coded: CodedFacts, names: dict[str, str]) -> dict[str, Any]:
    """The commentary to keep: names back in, only moments of this match, no goal left out."""

    def plain(text: str) -> str:
        def swap(found: re.Match[str]) -> str:
            if found.group(0) not in names:
                raise BadAnswer("unknown code in the answer")
            return names[found.group(0)]

        def owned(found: re.Match[str]) -> str:
            # "[OURS]' goal" is right for Rovers and wrong for Vale: only the name decides.
            code = found.group(1)
            return code + ("'" if names.get(code, "").lower().endswith("s") else "'s")

        text = _OWNED.sub(owned, text)
        return _SCORE_DASH.sub("-", _CODE.sub(swap, text)).strip()

    known = {m.id: m for m in coded.moments}
    order = {m.id: i for i, m in enumerate(coded.moments)}
    told: set[str] = set()
    rows: list[tuple[int, dict[str, Any]]] = []

    def add(ids: list[str], text: str) -> None:
        ids = sorted(ids, key=order.__getitem__)
        # A passage telling a goal opens at the goal, not at the attempt before it.
        first = known[next((i for i in ids if known[i].kind == "goal"), ids[0])]
        rows.append(
            (
                order[first.id],
                {
                    "time_s": first.time_s,
                    "clock": first.clock,
                    "kind": first.kind,
                    "side": first.side,
                    "text": text,
                },
            )
        )

    for passage in written.passages:
        ids = [i for i in passage.moments if i in known]
        if ids:
            told.update(ids)
            add(ids, plain(passage.text))
    for m in coded.moments:
        if m.kind == "goal" and m.id not in told:
            add([m.id], f"Goal for {names[OURS if m.side == 'ours' else THEIRS]}.")
    return {
        "source": coded.source,
        "headline": plain(written.headline),
        "summary": plain(written.summary),
        "passages": [row for _, row in sorted(rows, key=lambda r: r[0])],
        "numbers": plain(written.numbers),
        "players": [
            {"name": plain(p.player), "text": plain(p.text)}
            for p in written.players
            if p.player in names and p.player not in (OURS, THEIRS)
        ],
    }
