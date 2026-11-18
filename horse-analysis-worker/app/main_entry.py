"""PyInstaller / desktop entry: start uvicorn with PORT from env."""
from __future__ import annotations

import os
import sys

import uvicorn

from app.config import get_settings


def main() -> None:
    settings = get_settings()
    port = int(os.getenv("PORT") or settings.get("port") or 8000)
    # Frozen one-file builds cannot reliably reload via import string.
    if getattr(sys, "frozen", False):
        from app.main import app

        uvicorn.run(app, host="127.0.0.1", port=port, log_level="info")
        return

    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=port,
        log_level="info",
    )


if __name__ == "__main__":
    main()
