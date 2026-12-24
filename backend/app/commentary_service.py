"""The shared commentary service for hosted libraries (spec 1560, owner decision 038).

    python -m app.commentary_service      (listens on port 8300 of its container)

The only hosted container with the Claude key, and its only way out is api.anthropic.com. It
takes coded facts, never names, and answers two routes: GET /status and POST /commentary."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.logging_setup import configure_logging
from app.services.commentary_facts import CodedFacts, Written
from app.services.commentary_writer import CommentaryError, Writer


def create_app(writer: Writer) -> FastAPI:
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

    return app


if __name__ == "__main__":
    import uvicorn

    configure_logging("INFO")
    made = create_app(
        Writer(
            key_file=Path(os.environ["FM_ANTHROPIC_KEY_FILE"]),
            count_file=Path(os.environ["FM_COMMENTARY_DIR"]) / "count.json",
        )
    )
    # Inside its own container only: the gateway stack publishes no port for it.
    uvicorn.run(made, host="0.0.0.0", port=8300, access_log=False)  # noqa: S104
