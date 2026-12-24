"""The shared commentary service for hosted libraries (spec 1560, owner decision 038).

    python -m app.commentary_service      (listens on port 8300 of its container)

The only hosted container with the Claude key, and its only way out is api.anthropic.com. It
takes coded facts, never names. GET /status says whether it can write. POST /shared writes one for
every library with the same match (spec 1590). POST /commentary writes one for a single library,
for libraries still on a version from before sharing."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.logging_setup import configure_logging
from app.services.commentary_facts import BadAnswer, CodedFacts, Written
from app.services.commentary_share import Ask, Shelf
from app.services.commentary_writer import AGAIN, CommentaryError, Writer


def create_app(writer: Writer, shelf: Shelf | None = None) -> FastAPI:
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @app.exception_handler(RequestValidationError)
    def refused(_request: Request, _error: RequestValidationError) -> JSONResponse:
        # FastAPI's own answer repeats what was sent.
        return JSONResponse({"detail": "These match facts were not accepted."}, 422)

    @app.get("/status")
    def status() -> dict[str, Any]:
        return {"ready": writer.ready(), "left_today": writer.left_today()}

    @app.post("/commentary")
    def commentary(facts: CodedFacts) -> Written:
        try:
            return writer.write(facts)
        except CommentaryError as error:
            raise HTTPException(error.status, str(error)) from None

    if shelf is not None:

        @app.post("/shared")
        def shared(ask: Ask) -> Written:
            try:
                return shelf.write(ask)
            except CommentaryError as error:
                raise HTTPException(error.status, str(error)) from None
            except BadAnswer:
                raise HTTPException(502, AGAIN) from None

    return app


if __name__ == "__main__":
    import uvicorn

    configure_logging("INFO")
    folder = Path(os.environ["FM_COMMENTARY_DIR"])
    only = Writer(Path(os.environ["FM_ANTHROPIC_KEY_FILE"]), folder / "count.json")
    made = create_app(only, Shelf(only, folder / "shared"))
    # Inside its own container only: the gateway stack publishes no port for it.
    uvicorn.run(made, host="0.0.0.0", port=8300, access_log=False)  # noqa: S104
