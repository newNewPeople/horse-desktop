from __future__ import annotations

import logging

from fastapi import FastAPI

from app.config import get_settings
from app.routers import chat, health, tasks

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)

app = FastAPI(
    title="horse-analysis-worker",
    version=get_settings()["service_version"],
)

app.include_router(health.router)
app.include_router(tasks.router)
app.include_router(chat.router)


@app.get("/")
def root() -> dict:
    return {
        "service": "horse-analysis-worker",
        "docs": "/docs",
        "health": "/health",
    }


if __name__ == "__main__":
    import uvicorn

    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=int(settings["port"]),
        reload=False,
    )
