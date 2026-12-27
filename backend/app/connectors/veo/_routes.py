"""The helper's /veo routes (spec 250). The app's origin checks in create_companion
apply to these too; the password only passes through to the secret store."""

from __future__ import annotations

from typing import Any, Literal
from urllib.parse import quote

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, SecretStr, model_validator

from app.connectors.hudl_account import Credentials
from app.connectors.hudl_capture import CaptureError
from app.connectors.reel_transitions import TransitionSpec

from ._analysis import router as analysis_router
from ._parse import team_moments

router = APIRouter(prefix="/veo")
router.include_router(analysis_router)


class VeoCredentials(BaseModel):
    username: str = Field(min_length=3, max_length=320)
    password: SecretStr = Field(min_length=1, max_length=1024)


class VeoClip(BaseModel):
    """Spec 1850: a moment this app's own analysis found in a Veo match. Veo's cache does not
    know it, so the request says where it is."""

    id: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=120)
    time_s: float = Field(ge=0, le=86400, allow_inf_nan=False)
    duration_s: float = Field(gt=0, le=600, allow_inf_nan=False)


class VeoReelMatch(BaseModel):
    """Spec 1370: one match of a reel made from several Veo matches."""

    match_id: str = Field(min_length=1, max_length=200)
    moment_ids: list[str] = Field(default_factory=list, max_length=150)
    clips: list[VeoClip] = Field(default_factory=list, max_length=150)
    match_card: str | None = Field(default=None, max_length=64)
    stats_card: str | None = Field(default=None, max_length=64)

    @model_validator(mode="after")
    def _chosen(self) -> VeoReelMatch:
        if not self.moment_ids and not self.clips:
            raise ValueError("choose at least one moment of every match")
        return self

    def entry(self) -> dict[str, Any]:
        return self.model_dump(exclude=None if self.clips else {"clips"})


class VeoAction(BaseModel):
    action: Literal[
        "test",
        "refresh",
        "shared",
        "watch",
        "download",
        "reel",
        "moments",
        "disconnect",
        "analysis",
    ]
    start_s: float = Field(default=0, ge=0, le=86400, allow_inf_nan=False)
    duration_s: float = Field(default=120, gt=0, le=600.1, allow_inf_nan=False)
    panorama: bool = False  # spec 880: an analysis window with Veo's panorama and camera file
    only_missing: bool = False  # automatic checks reuse completed match metadata
    match_id: str | None = Field(default=None, max_length=200)
    name: str | None = Field(default=None, max_length=200)
    # Owner request 2026-11-13: a highlight reel from one Veo match.
    moment_ids: list[str] = Field(default_factory=list, max_length=150)
    clips: list[VeoClip] = Field(default_factory=list, max_length=150)  # spec 1850
    opening_card: str | None = Field(default=None, max_length=64)
    match_card: str | None = Field(default=None, max_length=64)
    closing_card: str | None = Field(default=None, max_length=64)
    stats_card: str | None = Field(default=None, max_length=64)  # owner request 2026-11-15
    match_label: str | None = Field(default=None, max_length=200)
    combined: bool = True  # moments: one video, else a ZIP of one file each
    transition: TransitionSpec | None = None  # spec 1310
    bug_card: str | None = Field(default=None, max_length=64)  # spec 1350: crest over footage
    # Spec 1370 (owner request 2026-12-17): a reel from several Veo matches, in this order.
    matches: list[VeoReelMatch] = Field(default_factory=list, max_length=40)


@router.get("/account")
def account(request: Request) -> dict[str, object]:
    state = request.app.state
    if getattr(state, "veo_configured", None) is None:
        state.veo_configured = state.veo_store.configured()
    status = state.veo.status()
    filename = status.get("filename")
    # A finished reel is listed in the download index, so /files serves it.
    link = (
        f"http://127.0.0.1:8766/files/{state.file_scope}/{quote(filename, safe='/')}"
        if isinstance(filename, str)
        and filename.startswith(("reels/", "moments/"))
        and status.get("state") == "done"
        else None
    )
    return {
        **status,
        "download_url": link,
        "configured": state.veo_configured,
        "shared": len(state.veo.shared_links()),
        "secret_store": getattr(state.veo_store, "label", "secret store"),
    }


@router.post("/credentials")
def save(body: VeoCredentials, request: Request) -> dict[str, bool]:
    state = request.app.state
    if state.veo.status().get("busy"):
        raise CaptureError("Wait for the Veo operation to finish before changing the account.")
    state.veo_store.save(Credentials(body.username, body.password.get_secret_value()))
    state.veo_configured = True
    state.veo.reset()
    return {"saved": True}


@router.post("/forget")
def forget(request: Request) -> dict[str, bool]:
    """Owner request 2026-11-20: forget the Veo account and its cached data; downloads and
    shared match links stay."""
    state = request.app.state
    state.veo.forget()
    state.veo_store.delete()
    state.veo_configured = False
    return {"forgotten": True}


@router.post("/action", status_code=202)
def action(body: VeoAction, request: Request) -> dict[str, bool]:
    state = request.app.state
    if not (state.veo_configured or state.veo_store.configured()):
        # Owner request 2026-11-20: shared match links need no account.
        if body.action == "refresh" and state.veo.shared_links():
            state.veo.start("shared")
            return {"accepted": True}
        named: list[str | None] = [m.match_id for m in body.matches] or [body.match_id]
        if not (body.action == "shared" or all(state.veo.is_shared(m) for m in named)):
            raise CaptureError("Save the Veo email and password first.")
    if body.action == "analysis":
        if not body.match_id:
            raise CaptureError("Select a Veo match first.")
        window = {"start_s": body.start_s, "duration_s": body.duration_s}
        if body.panorama:
            window["panorama"] = True
        state.veo.start("analysis", body.match_id, reel=window)
    elif body.action == "reel" and body.matches:
        state.veo.start(
            "reel",
            body.matches[0].match_id,
            name=body.name,
            reel={
                "opening_card": body.opening_card,
                "closing_card": body.closing_card,
                "matches": [m.entry() for m in body.matches],
                **({"transition": body.transition.model_dump()} if body.transition else {}),
                **({"bug_card": body.bug_card} if body.bug_card else {}),
            },
        )
    elif body.action in {"reel", "moments"}:
        if not body.match_id or not (body.moment_ids or (body.action == "reel" and body.clips)):
            raise CaptureError("Choose the Veo highlights for the reel first.")
        reel = {
            "moment_ids": body.moment_ids,
            "opening_card": body.opening_card,
            "match_card": body.match_card,
            "closing_card": body.closing_card,
            "match_label": body.match_label,
            **({"clips": [c.model_dump() for c in body.clips]} if body.clips else {}),
            **({"stats_card": body.stats_card} if body.stats_card else {}),
            **({"combined": body.combined} if body.action == "moments" else {}),
            **({"transition": body.transition.model_dump()} if body.transition else {}),
            **({"bug_card": body.bug_card} if body.bug_card else {}),
        }
        state.veo.start(body.action, body.match_id, name=body.name, reel=reel)
    elif body.action in {"watch", "download"}:
        if not body.match_id:
            raise CaptureError("Select a Veo match first.")
        if body.action == "download" and body.name:
            state.veo.start(body.action, body.match_id, name=body.name)
        else:
            state.veo.start(body.action, body.match_id)
    elif body.action == "refresh" and body.only_missing:
        state.veo.start(body.action, only_missing=True)
    else:
        state.veo.start(body.action)
    return {"accepted": True}


class SharedLink(BaseModel):
    url: str = Field(min_length=10, max_length=500)


@router.get("/shared")
def shared_links(request: Request) -> list[dict[str, object]]:
    """Owner request 2026-11-20: the saved shared match links, named once read."""
    veo = request.app.state.veo
    titles = {i.get("slug"): i.get("title") for i in veo.library() if i.get("shared")}
    return [{**link, "title": titles.get(link["slug"])} for link in veo.shared_links()]


@router.post("/shared")
def add_shared(body: SharedLink, request: Request) -> dict[str, object]:
    """Save a shared match link and read it straight away, signed out."""
    veo = request.app.state.veo
    slug = veo.add_shared(body.url)
    veo.start("shared")
    return {"saved": True, "slug": slug, "reading": True}


class SharedSlug(BaseModel):
    slug: str = Field(min_length=3, max_length=151)


@router.post("/shared/delete")
def delete_shared(body: SharedSlug, request: Request) -> dict[str, bool]:
    """Forget a link and its match in the list. No request to Veo; downloads stay.
    A POST: the helper allows the page GET and POST only."""
    request.app.state.veo.remove_shared(body.slug)
    return {"deleted": True}


@router.get("/stream/{token}")
def stream(token: str, request: Request) -> Response:
    """Spec 260: one Range read of the match video for the browser's video element."""
    start, end, total, body = request.app.state.veo.stream(token, request.headers.get("range"))
    return Response(
        content=body,
        status_code=206,
        media_type="video/mp4",
        headers={
            "Content-Range": f"bytes {start}-{end}/{total}",
            "Accept-Ranges": "bytes",
            "Cache-Control": "no-store",
        },
    )


@router.get("/library")
def library(request: Request) -> list[dict[str, object]]:
    veo = request.app.state.veo
    poster = getattr(veo, "poster", lambda identity: None)
    return [
        {
            **item,
            "poster_url": f"http://127.0.0.1:8766/veo/match/{item['id']}/poster"
            if poster(str(item.get("id"))) is not None
            else None,
            # Owner request 2026-11-15: team events as moments, worked out from team_data.
            "team_moments": team_moments(item.get("team_data")),
        }
        for item in veo.library()
    ]


@router.get("/match/{identity}/poster")
def match_poster(identity: str, request: Request) -> FileResponse:
    path = request.app.state.veo.poster(identity)
    if path is None:
        raise HTTPException(404, "No poster saved for this match")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "max-age=3600"})


@router.get("/club")
def club(request: Request) -> dict[str, object]:
    """Owner request 2026-11-15: the club's names from Veo, and whether its crest is saved."""
    result: dict[str, object] = request.app.state.veo.club()
    return result


@router.get("/crest")
def crest(request: Request) -> FileResponse:
    path = request.app.state.veo.crest()
    if path is None:
        raise HTTPException(404, "No club crest saved from Veo")
    return FileResponse(path, media_type="image/png", headers={"Cache-Control": "no-cache"})
