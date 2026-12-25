"""Names for a match's numbered players, private to this library."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.services import match_player_names

router = APIRouter(prefix="/api")
Db = Annotated[Session, Depends(get_db)]


class NameIn(BaseModel):
    match_id: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
    player: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    name: Annotated[str, Field(max_length=60, pattern=r"^[^\x00-\x1f\x7f]*$")]


class NamesOut(BaseModel):
    names: dict[str, str]
    used: list[str]


@router.get("/match-player-names")
def get_names(db: Db, match_id: Annotated[str, Query(min_length=1, max_length=300)]) -> NamesOut:
    return NamesOut(names=match_player_names.names(db, match_id), used=match_player_names.used(db))


@router.put("/match-player-names")
def put_name(body: NameIn, db: Db) -> NamesOut:
    names = match_player_names.save(db, body.match_id, body.player, body.name)
    return NamesOut(names=names, used=match_player_names.used(db))
