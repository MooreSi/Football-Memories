"""Spec 230: clip notes, continue watching and the alerts snapshot."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.schemas import (
    AlertsSeenIn,
    MomentNoteIn,
    SavesChecked,
    VeoAlertsSeen,
    VeoSaving,
    VeoSavingTried,
    WatchingIn,
)
from app.services import players, viewer

router = APIRouter(prefix="/api")
Db = Annotated[Session, Depends(get_db)]


@router.get("/notes")
def get_notes(db: Db, match_id: str | None = None) -> list[dict[str, Any]]:
    return viewer.notes(db, match_id)


@router.put("/notes")
def put_note(body: MomentNoteIn, db: Db) -> list[dict[str, Any]]:
    viewer.save_note(db, body.model_dump(exclude_none=True))
    return viewer.notes(db, body.match_id)


@router.get("/watching")
def get_watching(db: Db) -> list[dict[str, Any]]:
    return [{k: v for k, v in w.items() if k != "updated_ns"} for w in viewer.watching(db)]


@router.put("/watching")
def put_watching(body: WatchingIn, db: Db) -> dict[str, bool]:
    viewer.save_watching(db, body.match_id, body.position_s, body.duration_s)
    return {"ok": True}


@router.get("/alerts/seen")
def get_alerts_seen(db: Db) -> dict[str, Any] | None:
    return viewer.alerts_seen(db)


@router.put("/alerts/seen")
def put_alerts_seen(body: AlertsSeenIn, db: Db) -> dict[str, Any] | None:
    viewer.save_alerts_seen(db, body.model_dump())
    return viewer.alerts_seen(db)


@router.get("/alerts/veo-seen")
def get_veo_alerts_seen(db: Db) -> dict[str, Any] | None:
    return viewer.veo_alerts_seen(db)


@router.put("/alerts/veo-seen")
def put_veo_alerts_seen(body: VeoAlertsSeen, db: Db) -> dict[str, Any] | None:
    viewer.save_veo_alerts_seen(db, body.model_dump())
    return viewer.veo_alerts_seen(db)


@router.get("/settings/veo-saving")
def get_veo_saving(db: Db) -> dict[str, Any]:
    return viewer.veo_saving(db)


@router.put("/settings/veo-saving")
def put_veo_saving(body: VeoSaving, db: Db) -> dict[str, Any]:
    return viewer.save_veo_saving(db, body.on, body.clubs)


@router.post("/settings/veo-saving/tried")
def post_veo_saving_tried(body: VeoSavingTried, db: Db) -> dict[str, Any]:
    return viewer.tried_veo_saving(db, body.match_id, body.at)


def _known(db: Session, player_id: int) -> None:
    try:
        players.get_player(db, player_id)
    except players.NotFound as exc:
        raise HTTPException(404, str(exc)) from exc


@router.get("/players/{player_id}/saves-checked")
def get_saves_checked(player_id: int, db: Db) -> SavesChecked:
    _known(db, player_id)
    return SavesChecked(answers=viewer.saves_checked(db, player_id))


@router.put("/players/{player_id}/saves-checked")
def put_saves_checked(player_id: int, body: SavesChecked, db: Db) -> SavesChecked:
    _known(db, player_id)
    return SavesChecked(answers=viewer.save_saves_checked(db, player_id, body.answers))
