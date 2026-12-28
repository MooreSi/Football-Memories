"""Scoped localhost desktop bridge; saved credentials live in macOS Keychain only."""

from __future__ import annotations

import argparse
import json
import os
import re
import threading
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Literal
from urllib.parse import quote

import uvicorn
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator

from app.connectors import hudl_downloads, hudl_media
from app.connectors.browser_launch import hosted
from app.connectors.hudl_account import Catalogue, Credentials
from app.connectors.hudl_browser import BrowserConnection, match_id, run
from app.connectors.hudl_browser._scratch import sweep_scratch
from app.connectors.hudl_capture import CaptureError
from app.connectors.hudl_downloads import DownloadFolder
from app.connectors.hudl_keychain import secret_store
from app.connectors.hudl_metadata import (
    MatchCache,
    age_group,
    canonical_moments,
    capture_key,
    season_label,
)
from app.connectors.lan_address import lan_address
from app.connectors.reel_transitions import TransitionSpec

ORIGINS = {
    "http://127.0.0.1:8765",
    "http://localhost:8765",
    "http://127.0.0.1:5173",
    "http://localhost:5173",
}


class CaptureRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    url: str = Field(max_length=500)
    max_height: Literal[360, 480, 540, 720, 1080, 2160, 65536] = 65536
    player_codes: list[str] = Field(default_factory=list, max_length=100)

    @field_validator("url")
    @classmethod
    def valid_match(cls, value: str) -> str:
        match_id(value)
        return value


class AccountCredentials(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    username: str = Field(min_length=3, max_length=320, repr=False)
    password: SecretStr = Field(min_length=1, max_length=1000, repr=False)


class AccountAction(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    action: Literal[
        "test", "refresh", "stream", "download", "disconnect", "clips", "sync_tags", "analysis"
    ]
    match_id: str | None = Field(default=None, max_length=300)
    # Video Lab analysis window, the same bounds as Veo's (worker cap 600.1 s).
    start_s: float = Field(default=0, ge=0, le=86400, allow_inf_nan=False)
    duration_s: float = Field(default=600, gt=0, le=600.1, allow_inf_nan=False)
    moment_ids: list[str] = Field(default_factory=list, max_length=2000)
    combined: bool = False
    age_group: str | None = Field(default=None, pattern=r"^(?:U[0-9]{1,2})?$", max_length=3)


class CardUpload(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    data: str = Field(min_length=8, max_length=34_000_000)


class GraphicsLayerBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    x: int = Field(ge=0, le=1920)
    y: int = Field(ge=0, le=1080)
    spans: list[tuple[float, float, int]] = Field(min_length=1, max_length=40_000)


class GraphicsExportBody(BaseModel):
    """Spec 1050: the match graphics as PNG images (base64) and where each shows."""

    model_config = ConfigDict(extra="forbid")
    match_id: str = Field(min_length=1, max_length=200)
    title: str | None = Field(default=None, max_length=300)
    images: list[str] = Field(min_length=1, max_length=20_000)
    layers: list[GraphicsLayerBody] = Field(min_length=1, max_length=6)


class BatchItem(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    match_id: str = Field(max_length=300)
    moment_ids: list[str] = Field(default_factory=list, max_length=2000)
    codes: list[str] = Field(default_factory=list, max_length=50)
    card_id: str | None = Field(default=None, max_length=64)
    # Owner request 2026-11-15: a team stats card after this match's moments.
    stats_card_id: str | None = Field(default=None, max_length=64)


class ReelSpec(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    name: str = Field(default="Highlight reel", max_length=120)
    opening_card: str | None = Field(default=None, max_length=64)
    closing_card: str | None = Field(default=None, max_length=64)
    # Spec 200: one reel file per match instead of one for the whole batch.
    per_match: bool = False
    transition: TransitionSpec | None = None
    bug_card: str | None = Field(default=None, max_length=64)  # spec 1350: crest over footage


class BatchRequest(BaseModel):
    """Spec 190: moments from several matches, as files or one highlight reel."""

    model_config = ConfigDict(extra="forbid", strict=True)
    items: list[BatchItem] = Field(min_length=1, max_length=200)
    combined: bool = False
    reel: ReelSpec | None = None


class FolderAction(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    action: Literal["choose", "reset", "share"]


class DeleteDownload(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    name: str = Field(min_length=1, max_length=255)


class RemoveDownload(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    file: str = Field(min_length=1, max_length=600)


class MatchContext(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    label: str | None = Field(default=None, max_length=200)
    ours: int | None = Field(default=None, ge=0, le=99)
    theirs: int | None = Field(default=None, ge=0, le=99)


class MediaContext(BaseModel):
    """Spec 220: what only the app knows (club, player, label, score) for media players."""

    model_config = ConfigDict(extra="forbid", strict=True)
    club: str | None = Field(default=None, max_length=120)
    player: str | None = Field(default=None, max_length=120)
    matches: dict[str, MatchContext] = Field(default_factory=dict, max_length=2000)


class MediaAction(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    enabled: bool | None = None
    context: MediaContext | None = None


class CaptureBusy(Exception):
    pass


class CaptureManager:
    def __init__(self, output: Path) -> None:
        self.output = output
        self._lock = threading.Lock()
        self._active = False
        self._status: dict[str, str | None] = {
            "state": "idle",
            "message": "Ready to capture a match.",
            "filename": None,
        }

    def status(self) -> dict[str, str | None]:
        with self._lock:
            return dict(self._status)

    def _report(self, state: str, message: str) -> None:
        with self._lock:
            self._status.update(state=state, message=message)

    def start(self, request: CaptureRequest) -> None:
        with self._lock:
            if self._active:
                raise CaptureBusy
            self._active = True
            self._status = {"state": "login", "message": "Opening Hudl sign-in…", "filename": None}
        threading.Thread(target=self._worker, args=(request,), daemon=True).start()

    def _worker(self, request: CaptureRequest) -> None:
        args = argparse.Namespace(
            url=request.url,
            output=str(self.output),
            name=None,
            max_height=request.max_height,
            player_code=request.player_codes,
            inspect_only=False,
        )
        try:
            result = run(args, self._report)
            with self._lock:
                self._status["filename"] = result.name if result else None
        except CaptureError as error:
            self._report("error", str(error))
        except Exception:
            self._report("error", "Capture stopped. Check the browser, disk space and ffmpeg.")
        finally:
            with self._lock:
                self._active = False


# Hosted library (phase 2, task 020): desktop-only routes do not exist there, and no
# download starts once the library is at its storage limit.
HOSTED_ABSENT = ("/update/", "/network", "/downloads/folder", "/capture")
DOWNLOADS = {"/account/action", "/account/batch", "/veo/action", "/graphics/export"}


def _folder_bytes(folder: Path) -> int:
    total = 0
    for root, _dirs, files in os.walk(folder):
        for name in files:
            try:
                total += (Path(root) / name).lstat().st_size
            except OSError:
                continue
    return total


def _share_folder() -> Path | None:
    """Spec 1170: the host folder the gateway mounted into this hosted library, if any."""
    configured = os.environ.get("FM_SHARE_FOLDER", "")
    return Path(configured) if hosted() and configured.startswith("/") else None


def _hosted_refusal(request: Request, folders: DownloadFolder) -> Response | None:
    path = request.url.path
    # Spec 1170: with a mounted share the folder route exists, for the share and reset only.
    share_route = path == "/downloads/folder" and folders.share is not None
    if path.startswith(HOSTED_ABSENT) and not share_route:
        return JSONResponse({"detail": "Not found"}, status_code=404)
    limit = os.environ.get("FM_QUOTA_BYTES")
    in_share = folders.share is not None and folders.folder == folders.share.resolve()
    if request.method == "POST" and path in DOWNLOADS and limit and limit.isdigit():
        # The owner's own share is not this server's disk, so the limit does not count it.
        if not in_share and _folder_bytes(folders.folder) >= int(limit):
            return JSONResponse(
                {
                    "detail": "Your library has reached its storage limit, "
                    "so nothing new was downloaded."
                },
                status_code=409,
            )
    return None


def _publish_index(app: FastAPI) -> None:
    """Spec 1170: copy earlier downloads into a chosen folder's own list, in the background
    (a network share can be slow; the list is best effort and never blocks the helper)."""
    folders: DownloadFolder = app.state.downloads
    if folders.folder.resolve() == folders.default.resolve():
        return
    threading.Thread(
        target=app.state.account.index.publish, args=(folders.folder,), daemon=True
    ).start()


def create_companion(output: Path) -> FastAPI:
    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        # Owner report 2026-12-16: a failed reel's scratch stayed on the network share.
        # Off the event loop: a share that is slow to answer must not hold up startup.
        threading.Thread(
            target=sweep_scratch,
            args=(application.state.downloads.folder,),
            name="scratch-sweep",
            daemon=True,
        ).start()
        yield
        application.state.account.close()
        application.state.veo.close()

    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
    output = output.expanduser().resolve()
    app.state.capture = CaptureManager(output)
    cache = output.parent / ".hudl-account"
    # Hosted library (phase 2): the sealed per-user store beside the capture caches.
    secrets_dir = (
        output.parent / ".secrets" if hosted() else Path.home() / "Library/Caches/FootballMemories"
    )
    app.state.keychain = secret_store(secrets_dir)
    app.state.catalogue = Catalogue(cache)
    app.state.details = MatchCache(cache / "details")
    app.state.account = BrowserConnection(
        lambda: app.state.keychain.load(), app.state.catalogue, output
    )
    app.state.downloads = DownloadFolder(
        output,
        cache / "downloads.json",
        share=_share_folder(),
        share_label=os.environ.get("FM_SHARE_LABEL", ""),
    )
    # Spec 250 (D-035): the Veo account, with its own secret-store entry and cache.
    from app.connectors.veo._connection import VeoConnection
    from app.connectors.veo._routes import router as veo_router

    app.state.veo_store = secret_store(secrets_dir, service="Veo")
    app.state.veo = VeoConnection(
        lambda: app.state.veo_store.load(),
        output.parent / ".veo-account",
        index=app.state.account.index,
        folder=lambda: app.state.downloads.folder,
    )
    app.state.veo.cards = app.state.account.cards  # title cards for Veo reels
    app.state.veo_configured = None
    app.state.account.output = app.state.capture.output = app.state.downloads.folder
    # Spec 1170: a chosen folder keeps its own download list, shared by every install
    # saving there; this install's earlier downloads in it are added once it starts.
    app.state.account.index.shared_for = lambda root: (
        root.resolve() != app.state.downloads.default.resolve()
    )
    _publish_index(app)
    app.state.account_configured = None
    app.state.hudl_gate = threading.Lock()
    import secrets

    app.state.file_scope = secrets.token_urlsafe(24)
    from app.connectors.app_updater import Updater

    app.state.updater = Updater(Path(__file__).resolve().parents[3])
    app.add_middleware(
        CORSMiddleware,
        allow_origins=sorted(ORIGINS),
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

    @app.middleware("http")
    async def restrict_browser_access(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        if hosted():
            refused = _hosted_refusal(request, app.state.downloads)
            if refused is not None:
                return refused
        origin = request.headers.get("origin")
        if request.headers.get("host") not in {"127.0.0.1:8766", "localhost:8766"} or (
            origin not in ORIGINS
            and not (
                origin is None
                and request.method == "GET"
                and request.url.path.startswith(f"/files/{app.state.file_scope}/")
            )
        ):
            return JSONResponse(
                {"detail": "Only the local Football Memories app can use this helper."},
                status_code=403,
            )
        if request.method == "POST" and (
            request.headers.get("content-type") != "application/json"
            or int(request.headers.get("content-length", "0"))
            > {
                "/account/action": 262144,
                "/account/batch": 1_048_576,
                "/reel/cards": 34_000_000,
                "/veo/reel/cards": 34_000_000,
                "/veo/action": 4_194_304,  # spec 1850: a reel's own moments, for up to 40 matches
                "/graphics/export": 40_000_000,
            }.get(request.url.path, 8192)
        ):
            return JSONResponse({"detail": "Invalid capture request."}, status_code=400)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["Access-Control-Allow-Private-Network"] = "true"
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid_request(request: Request, error: RequestValidationError) -> JSONResponse:
        # Pydantic's default response includes the supplied input, which could
        # be a login URL or an accidentally submitted password.
        return JSONResponse(
            {"detail": "Invalid capture request. Use a Hudl match page address."}, status_code=400
        )

    @app.exception_handler(CaptureError)
    async def account_error(request: Request, error: CaptureError) -> JSONResponse:
        return JSONResponse({"detail": str(error)}, status_code=400)

    app.include_router(veo_router)
    app.state.lan_address = lan_address

    @app.get("/account")
    def account_status(request: Request) -> dict[str, object]:
        if request.app.state.account_configured is None:
            request.app.state.account_configured = request.app.state.keychain.configured()
        try:
            checked: float | None = request.app.state.catalogue.path.stat().st_mtime
        except OSError:
            checked = None
        current = request.app.state.account.status()
        filename = quote(str(current.get("filename") or ""), safe="/")
        return {
            **current,
            "catalogue_checked_at": checked,
            "configured": request.app.state.account_configured,
            "secret_store": getattr(request.app.state.keychain, "label", "secret store"),
            "platform": "windows" if os.name == "nt" else "mac",
            "download_url": (
                f"http://127.0.0.1:8766/files/{app.state.file_scope}/{filename}"
                if filename
                else None
            ),
        }

    @app.get("/library")
    def remote_library(request: Request) -> list[dict[str, object]]:
        return [
            {
                **item,
                "age_group": (item.get("age_groups") or [age_group(item["title"])])[0],
                "season_label": season_label(item["title"]),
                "capture_key": capture_key(item["id"]),
                **_images(request, item["id"]),
                **canonical_moments(request.app.state.details.read(item["id"])),
            }
            for item in request.app.state.catalogue.items()
        ]

    def _images(request: Request, identity: str) -> dict[str, str | None]:
        """Spec 190: a full-resolution stream frame, when grabbed, replaces the small thumbnail."""
        base = f"http://127.0.0.1:8766/account/match/{identity}"
        details = request.app.state.details
        poster = f"{base}/poster" if details.path(identity, ".poster").is_file() else None
        thumbnail = f"{base}/thumbnail" if details.path(identity, ".image").is_file() else None
        return {"poster_url": poster, "thumbnail_url": poster or thumbnail}

    @app.get("/account/match/{identity}/poster")
    def match_poster(identity: str, request: Request) -> FileResponse:
        request.app.state.catalogue.find(identity)
        path = request.app.state.details.path(identity, ".poster")
        if not path.is_file():
            raise CaptureError("No full-resolution snapshot yet. Open the match to create one.")
        return FileResponse(path, media_type="image/jpeg")

    @app.get("/account/match/{identity}/thumbnail")
    def match_image(identity: str, request: Request) -> FileResponse:
        request.app.state.catalogue.find(identity)
        path = request.app.state.details.path(identity, ".image")
        if not path.is_file():
            raise CaptureError("Thumbnail is not cached yet. Refresh matches.")
        return FileResponse(path)

    def idle_for_files(request: Request) -> None:
        account = request.app.state.account.status()
        if (account["busy"] and not account.get("syncing")) or request.app.state.capture.status()[
            "state"
        ] not in {"idle", "done", "error"}:
            raise CaptureError("Wait for the active download or export to finish first.")

    @app.get("/downloads")
    def downloads(request: Request) -> dict[str, object]:
        return dict(request.app.state.downloads.describe())

    @app.post("/downloads/folder")
    def download_folder(body: FolderAction, request: Request) -> dict[str, object]:
        with request.app.state.hudl_gate:
            idle_for_files(request)
            folders: DownloadFolder = request.app.state.downloads
            if body.action == "reset":
                folders.set(None)
            elif body.action == "share":
                folders.use_share()
            elif hosted():
                # No folder picker in a hosted library: there is no screen and no Finder.
                raise HTTPException(status_code=404, detail="Not found")
            else:
                chosen = hudl_downloads.choose_folder(folders.folder)
                if chosen is None:
                    raise CaptureError("No folder chosen. Downloads still go to the same place.")
                folders.set(chosen)
            request.app.state.account.output = folders.folder
            request.app.state.capture.output = folders.folder
            _publish_index(request.app)
            return dict(folders.describe())

    @app.post("/downloads/delete")
    def delete_download(body: DeleteDownload, request: Request) -> dict[str, object]:
        with request.app.state.hudl_gate:
            idle_for_files(request)
            moved = request.app.state.downloads.trash_file(body.name)
            _trash_media_folder(request, body.name)
            return {**request.app.state.downloads.describe(), "trashed_as": moved}

    @app.post("/downloads/remove")
    def remove_download(body: RemoveDownload, request: Request) -> dict[str, object]:
        """Owner request 2026-11-12: Downloaded > Delete, after a confirmation."""
        with request.app.state.hudl_gate:
            idle_for_files(request)
            folders: DownloadFolder = request.app.state.downloads
            listed = request.app.state.account.index.entries(
                folders.folder, catalogue=request.app.state.catalogue.items()
            )
            moved = folders.trash_download(body.file, [str(e["file"]) for e in listed])
            return {"trashed_as": moved, "media_folder": _trash_media_folder(request, body.file)}

    def _trash_media_folder(request: Request, relative: str) -> str | None:
        """Spec 220: a download's media library folder holds only a link to the same video
        and files this app wrote, so it goes to the Trash with it (the dialog says so)."""
        folders: DownloadFolder = request.app.state.downloads
        media = request.app.state.account.media
        linked = media.folder_for(folders.folder, relative)
        if linked is None:
            return None
        try:
            folders.trash_media_folder(linked)
        except CaptureError:
            raise CaptureError(
                "The video is in the Trash, but its Media library folder could not be moved "
                f"there. Remove “{linked.name}” yourself."
            ) from None
        media.forget(folders.folder, relative)
        return str(linked.name)

    def _media_status(request: Request) -> dict[str, object]:
        root = request.app.state.downloads.folder
        return {
            "enabled": request.app.state.account.media.enabled,
            "folder": str(root / hudl_media.FOLDER),
        }

    @app.get("/downloads/media")
    def media_library(request: Request) -> dict[str, object]:
        return _media_status(request)

    @app.post("/downloads/media")
    def update_media_library(body: MediaAction, request: Request) -> dict[str, object]:
        """Spec 220: turn the media library on or off, refresh the app's details, and
        build what is missing. Local files only; nothing is sent to Hudl."""
        account = request.app.state.account
        account.media.configure(
            enabled=body.enabled,
            context=body.context.model_dump() if body.context is not None else None,
        )
        summary: dict[str, object] = {"created": 0, "updated": 0, "failed": []}
        if account.media.enabled:
            try:
                summary = hudl_media.sync_downloads(
                    account.media,
                    account.index,
                    request.app.state.downloads.folder,
                    request.app.state.catalogue.items(),
                    account.details,
                )
            except OSError as error:
                raise CaptureError(
                    "The media library folder could not be written. Your downloads are unchanged."
                ) from error
        return {**_media_status(request), **summary}

    @app.get("/downloads/index")
    def download_index(request: Request) -> list[dict[str, object]]:
        """Spec 190: completed downloads that still exist, with scoped links."""
        root = request.app.state.downloads.folder
        entries = request.app.state.account.index.entries(
            root, catalogue=request.app.state.catalogue.items()
        )
        return [
            {
                **entry,
                "url": f"http://127.0.0.1:8766/files/{app.state.file_scope}/"
                + quote(str(entry["file"]), safe="/"),
            }
            for entry in entries
        ]

    def _zip_member(bundle: Path, member: str) -> Path:
        """Owner request 2026-11-11: play a moments ZIP clip by clip. The member is
        copied once into the helper's preview cache; the ZIP itself is only read."""
        import hashlib
        import tempfile
        import time
        import zipfile

        try:
            with zipfile.ZipFile(bundle) as archive:
                names = {i.filename: i for i in archive.infolist()}
                info = names.get(member)
                if info is None or not member.lower().endswith(".mp4") or "/" in member:
                    raise CaptureError("Choose a video from this download.")
                folder = cache / "previews"
                folder.mkdir(parents=True, exist_ok=True, mode=0o700)
                stamp = f"{bundle}|{bundle.stat().st_mtime_ns}|{member}".encode()
                target = folder / f"{hashlib.sha256(stamp).hexdigest()[:32]}.mp4"
                if not target.is_file():
                    for old in folder.glob("*.mp4"):  # previews older than a day
                        if time.time() - old.stat().st_mtime > 86400:
                            old.unlink(missing_ok=True)
                    fd, temporary = tempfile.mkstemp(dir=folder, suffix=".part")
                    try:
                        with os.fdopen(fd, "wb") as out, archive.open(info) as source:
                            while chunk := source.read(1 << 20):
                                out.write(chunk)
                        os.replace(temporary, target)
                    finally:
                        Path(temporary).unlink(missing_ok=True)
                return target
        except zipfile.BadZipFile as error:
            raise CaptureError("This download could not be opened.") from error

    @app.get("/downloads/members")
    def download_members(file: str, request: Request) -> list[dict[str, str]]:
        import zipfile

        root = request.app.state.downloads.folder
        if not file.lower().endswith(".zip") or not request.app.state.account.index.contains(
            root, file
        ):
            raise CaptureError("Select a completed moments download.")
        with zipfile.ZipFile(root / file) as archive:
            names = [n for n in archive.namelist() if n.lower().endswith(".mp4") and "/" not in n]
        base = f"http://127.0.0.1:8766/files/{app.state.file_scope}/{quote(file, safe='/')}"
        return [{"name": n, "url": f"{base}?member={quote(n, safe='')}"} for n in names]

    @app.get("/files/{scope}/{filename:path}")
    def captured_file(
        scope: str, filename: str, request: Request, member: str | None = None
    ) -> FileResponse:
        import re

        if scope != app.state.file_scope:
            raise CaptureError("This download link has expired.")
        status = request.app.state.account.status()
        root = request.app.state.downloads.folder
        parts = filename.split("/")
        if len(parts) == 2 and parts[0] in {"moments", "reels"}:
            # Moment exports are served only when the index or the finished export names them.
            if (
                Path(parts[1]).name != parts[1]
                or parts[1].startswith(".")
                or not (
                    filename == status.get("filename")
                    or request.app.state.account.index.contains(root, filename)
                )
            ):
                raise CaptureError("Select a completed download.")
        elif len(parts) != 1 or (
            not re.fullmatch(r"hudl-[a-zA-Z0-9-]+\.(mp4|zip|csv)", filename)
            and not (
                filename == status.get("filename")
                and Path(filename).name == filename
                and Path(filename).suffix in {".mp4", ".zip", ".csv"}
            )
        ):
            raise CaptureError("Select a completed capture.")
        path = root.joinpath(*parts)
        if not path.is_file() or path.is_symlink() or path.parent.is_symlink():
            raise CaptureError("Capture is not available.")
        if member is not None:
            if path.suffix.lower() != ".zip":
                raise CaptureError("Choose a video from this download.")
            return FileResponse(_zip_member(path, member), media_type="video/mp4")
        attachment = status.get("download_name") if status.get("filename") == filename else None
        return FileResponse(path, filename=attachment or parts[-1])

    def _from_veo(request: Request) -> list[dict[str, object]]:
        """Finished downloads made only of Veo matches. A reel with a Hudl match in it is not."""
        found = request.app.state.account.index.entries(request.app.state.downloads.folder)
        return [
            e
            for e in found
            if e["matches"] and all(str(m).startswith("veo-") for m in e["matches"])
        ]

    @app.get("/veo/downloads/index")
    def veo_download_index(request: Request) -> list[dict[str, object]]:
        """Spec 1930: a hosted library with only Veo permission is refused `/downloads/index`."""
        base = f"http://127.0.0.1:8766/veo/files/{app.state.file_scope}/"
        return [{**e, "url": base + quote(str(e["file"]), safe="/")} for e in _from_veo(request)]

    @app.get("/veo/downloads/members")
    def veo_download_members(file: str, request: Request) -> list[dict[str, str]]:
        """Spec 1930: `/downloads/members` for what the list above names."""
        if file not in {e["file"] for e in _from_veo(request)}:
            raise CaptureError("Select a completed moments download.")
        return [
            {**m, "url": m["url"].replace("/files/", "/veo/files/", 1)}
            for m in download_members(file, request)
        ]

    @app.post("/veo/downloads/remove")
    def remove_veo_download(body: RemoveDownload, request: Request) -> dict[str, object]:
        """Spec 1930: Downloaded > Delete for the same: to the Trash, after a confirmation."""
        listed = [str(e["file"]) for e in _from_veo(request)]
        if body.file not in listed:
            raise CaptureError("Select a completed download.")
        if request.app.state.veo.status().get("busy"):
            raise CaptureError("Wait for the active download or export to finish first.")
        with request.app.state.hudl_gate:
            idle_for_files(request)
            moved = request.app.state.downloads.trash_download(body.file, listed)
            return {"trashed_as": moved, "media_folder": _trash_media_folder(request, body.file)}

    @app.get("/veo/files/{scope}/{filename:path}")
    def made_from_veo(
        scope: str, filename: str, request: Request, member: str | None = None
    ) -> FileResponse:
        """Spec 1850: the reel or moments Veo's last action made. Spec 1930: and what was saved
        from Veo before, as `/veo/downloads/index` lists it. No other file."""
        if scope != app.state.file_scope:
            raise CaptureError("This download link has expired.")
        status = request.app.state.veo.status()
        parts = filename.split("/")
        just_made = (
            status.get("state") == "done"
            and filename == status.get("filename")
            and len(parts) == 2
            and parts[0] in {"moments", "reels"}
            and Path(parts[1]).name == parts[1]
        )
        if not just_made and filename not in {e["file"] for e in _from_veo(request)}:
            raise CaptureError("Select a completed download.")
        path = request.app.state.downloads.folder.joinpath(*parts)
        if not path.is_file() or path.is_symlink() or path.parent.is_symlink():
            raise CaptureError("Capture is not available.")
        if member is not None:
            if path.suffix.lower() != ".zip":
                raise CaptureError("Choose a video from this download.")
            return FileResponse(_zip_member(path, member), media_type="video/mp4")
        return FileResponse(path, filename=parts[-1])

    @app.post("/account/credentials")
    def save_credentials(body: AccountCredentials, request: Request) -> dict[str, bool]:
        if request.app.state.account.status()["busy"]:
            raise CaptureError("Wait for the active Hudl operation before changing accounts.")
        request.app.state.keychain.save(
            Credentials(body.username, body.password.get_secret_value())
        )
        request.app.state.account_configured = True
        request.app.state.account.reset()
        return {"saved": True}

    @app.post("/account/forget")
    def account_forget(request: Request) -> dict[str, bool]:
        """Owner request 2026-11-20: forget the Hudl account (login, match list, tags,
        posters). Downloads and the download index stay."""
        with request.app.state.hudl_gate:
            if request.app.state.capture.status()["state"] not in {"idle", "done", "error"}:
                raise CaptureError("A URL capture is running. Wait for it to finish.")
            request.app.state.account.forget()
            request.app.state.keychain.delete()
            request.app.state.account_configured = False
        return {"forgotten": True}

    @app.post("/account/action", status_code=202)
    def account_action(body: AccountAction, request: Request) -> dict[str, bool]:
        with request.app.state.hudl_gate:
            if request.app.state.capture.status()["state"] not in {"idle", "done", "error"}:
                raise CaptureError("A URL capture is already running. Wait for it to finish.")
            if body.action in {"stream", "download", "clips", "analysis"}:
                if not body.match_id:
                    raise CaptureError("Select a cached match first.")
                request.app.state.catalogue.find(body.match_id)
            if body.action == "clips":
                request.app.state.account.start(
                    body.action, body.match_id, body.moment_ids, combined=body.combined
                )
            elif body.action == "analysis":
                request.app.state.account.start(
                    body.action,
                    body.match_id,
                    window={"start_s": body.start_s, "duration_s": body.duration_s},
                )
            else:
                request.app.state.account.start(
                    body.action,
                    body.match_id,
                    **(
                        {"age_group": body.age_group or ""}
                        if body.action in {"test", "refresh", "sync_tags"}
                        else {}
                    ),
                )
        return {"accepted": True}

    def _analysis_file(request: Request, ticket: str, name: str) -> Path:
        """A verified Video Lab clip by its random ticket; never a path or URL."""
        import re

        base = cache / "analysis"
        folder = base / ticket
        path = folder / name
        if (
            not re.fullmatch(r"[a-f0-9]{32}", ticket)
            or base.is_symlink()
            or folder.is_symlink()
            or not (folder / "info.json").is_file()
            or path.is_symlink()
            or not path.is_file()
        ):
            raise HTTPException(404, "Analysis clip unavailable.")
        return path

    @app.get("/analysis/{ticket}/info")
    def analysis_info(ticket: str, request: Request) -> Any:
        return json.loads(_analysis_file(request, ticket, "info.json").read_text())

    @app.get("/analysis/{ticket}/video")
    def analysis_video(ticket: str, request: Request) -> FileResponse:
        return FileResponse(_analysis_file(request, ticket, "sample.mp4"), media_type="video/mp4")

    # Spec 1850: the gateway lets a library with only Veo confirmed reach /veo routes alone.
    @app.post("/veo/reel/cards")
    @app.post("/reel/cards")
    def upload_card(body: CardUpload, request: Request) -> dict[str, str]:
        import base64
        import binascii

        try:
            data = base64.b64decode(body.data, validate=True)
        except (binascii.Error, ValueError) as error:
            raise CaptureError("The title card upload was damaged. Try again.") from error
        return {"card_id": request.app.state.account.cards.save(data)}

    from app.connectors.graphics_export import GraphicsExports, Layer

    app.state.graphics = GraphicsExports(
        app.state.account.index,
        lambda: app.state.downloads.folder,
        lambda: app.state.account.index.entries(
            app.state.downloads.folder, catalogue=app.state.catalogue.items()
        ),
    )

    @app.post("/graphics/export", status_code=202)
    def graphics_export(body: GraphicsExportBody, request: Request) -> dict[str, object]:
        """Spec 1050: the downloaded match again, with the player's graphics burned in."""
        import base64
        import binascii

        try:
            images = [base64.b64decode(image, validate=True) for image in body.images]
        except (binascii.Error, ValueError) as error:
            raise CaptureError("The match graphics upload was damaged. Try again.") from error
        layers = [Layer(x=layer.x, y=layer.y, spans=list(layer.spans)) for layer in body.layers]
        request.app.state.graphics.start(body.match_id, body.title, images, layers)
        return dict(request.app.state.graphics.status())

    @app.get("/graphics/export")
    def graphics_export_status(request: Request) -> dict[str, object]:
        return dict(request.app.state.graphics.status())

    @app.post("/graphics/export/cancel")
    def graphics_export_cancel(request: Request) -> dict[str, bool]:
        return {"cancelled": request.app.state.graphics.cancel()}

    @app.post("/account/batch", status_code=202)
    def account_batch(body: BatchRequest, request: Request) -> dict[str, bool]:
        with request.app.state.hudl_gate:
            if request.app.state.capture.status()["state"] not in {"idle", "done", "error"}:
                raise CaptureError("A URL capture is already running. Wait for it to finish.")
            for item in body.items:
                request.app.state.catalogue.find(item.match_id)
                if not item.moment_ids and not item.codes:
                    raise CaptureError("Choose moments or a player/code for every match.")
            request.app.state.account.start_batch(
                [item.model_dump() for item in body.items],
                combined=body.combined,
                reel=body.reel.model_dump() if body.reel else None,
            )
        return {"accepted": True}

    @app.get("/update/check")
    def update_check(request: Request, force: bool = False) -> dict[str, object]:
        """Spec 190: is GitHub main ahead of this checkout?"""
        return dict(request.app.state.updater.check(force=force))

    @app.get("/update/version")
    def update_version(request: Request) -> dict[str, str]:
        return dict(request.app.state.updater.version())

    @app.get("/update/status")
    def update_status(request: Request) -> dict[str, object]:
        return dict(request.app.state.updater.status())

    @app.post("/update/apply", status_code=202)
    def update_apply(request: Request) -> dict[str, bool]:
        account = request.app.state.account.status()
        if account["busy"] and not account.get("syncing"):
            raise CaptureError("Wait for the active download or export to finish first.")
        if request.app.state.veo.status().get("busy"):
            raise CaptureError("Wait for the Veo operation to finish first.")
        request.app.state.updater.apply()
        return {"accepted": True}

    @app.get("/stream/{stream}/{asset}")
    def stream_resource(stream: str, asset: str, request: Request) -> Response:
        content, media_type = request.app.state.account.resource(stream, asset)
        return byte_range_response(content, media_type, request.headers.get("range"))

    @app.get("/network")
    def network(request: Request) -> dict[str, str | None]:
        """Owner request 2026-11-14: this computer's home-network address, for phones."""
        return dict(request.app.state.lan_address())

    @app.get("/status")
    def status(request: Request) -> dict[str, str | None]:
        manager: CaptureManager = request.app.state.capture
        return manager.status()

    @app.post("/capture", status_code=202)
    def capture(body: CaptureRequest, request: Request) -> JSONResponse:
        manager: CaptureManager = request.app.state.capture
        with request.app.state.hudl_gate:
            account = request.app.state.account.status()
            if account["busy"] or account.get("session_active"):
                return JSONResponse(
                    {"detail": "Finish the account operation or disconnect its stream first."},
                    status_code=409,
                )
            try:
                manager.start(body)
            except CaptureBusy:
                return JSONResponse({"detail": "A capture is already running."}, status_code=409)
        return JSONResponse({"accepted": True}, status_code=202)

    return app


def byte_range_response(content: bytes, media_type: str, header: str | None) -> Response:
    """The whole body, or the one byte range asked for (206). Apple's players fetch media in
    ranges and ask again when a server ignores them; several ranges are answered whole."""
    plain = {"Cache-Control": "no-store", "Accept-Ranges": "bytes"}
    size = len(content)
    match = re.fullmatch(r"bytes=(\d*)-(\d*)", (header or "").strip())
    if match is None or match.groups() == ("", ""):
        return Response(content=content, media_type=media_type, headers=plain)
    first, last = match.groups()
    if first:
        start, end = int(first), min(int(last), size - 1) if last else size - 1
    else:
        start, end = max(0, size - int(last)), size - 1
    if start >= size or start > end:
        return Response(status_code=416, headers={**plain, "Content-Range": f"bytes */{size}"})
    return Response(
        content=content[start : end + 1],
        status_code=206,
        media_type=media_type,
        headers={**plain, "Content-Range": f"bytes {start}-{end}/{size}"},
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Connect Football Memories to a local Hudl browser."
    )
    parser.add_argument(
        "--output", required=True, type=Path, help="Host folder mounted as the app inbox"
    )
    args = parser.parse_args()
    if os.environ.pop("FM_HELPER_WAIT_FOR_PORT", None):
        # Restarted after an update on Windows: the old helper is still exiting.
        from app.connectors.app_updater import wait_for_free_port

        wait_for_free_port(8766)
    # A hosted capture container listens on its own private network only (phase 2); the
    # owner's helper stays on this computer's loopback address.
    host = "0.0.0.0" if hosted() else "127.0.0.1"  # noqa: S104
    uvicorn.run(create_companion(args.output), host=host, port=8766, access_log=False)


if __name__ == "__main__":
    main()
