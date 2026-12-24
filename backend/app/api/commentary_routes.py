"""Spec 1560: a match's AI commentary."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_settings
from app.config import Settings
from app.services import commentary
from app.services.commentary_facts import Facts

router = APIRouter(prefix="/api")


class CommentaryIn(BaseModel):
    match_id: Annotated[str, Field(min_length=1, max_length=300)]
    facts: Facts
    again: bool = False
    auto: bool = False


@router.get("/commentary")
def get_commentary(
    match_id: Annotated[str, Query(min_length=1, max_length=300)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> dict[str, Any]:
    return commentary.read(db, settings, match_id)


@router.get("/commentaries")
def get_written(
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> dict[str, Any]:
    return commentary.written(db, settings)


@router.post("/commentary", status_code=202)
def write_commentary(
    body: CommentaryIn,
    request: Request,
    settings: Annotated[Settings, Depends(get_settings)],
) -> dict[str, bool]:
    if body.facts.empty():
        raise HTTPException(422, "This match has nothing tagged to write about.")
    accepted = commentary.start(
        request.app.state.session_factory,
        settings,
        body.match_id,
        body.facts,
        again=body.again,
        auto=body.auto,
    )
    # A second press while it is being written is still a yes: the page waits for that one.
    return {"accepted": accepted or not body.auto}
