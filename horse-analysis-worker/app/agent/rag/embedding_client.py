from __future__ import annotations

import logging
from typing import Any

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)


async def embed_texts(texts: list[str]) -> list[list[float]]:
    settings = get_settings()
    api_key = settings["doubao_api_key"]
    if not api_key:
        raise RuntimeError("DOUBAO_API_KEY 未配置")

    api_base = settings["doubao_api_base"].rstrip("/")
    model = settings["embedding_model"]

    payload = {"model": model, "input": texts}
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(
            f"{api_base}/embeddings",
            json=payload,
            headers=headers,
        )
        if response.status_code != 200:
            raise RuntimeError(
                f"Embedding API 错误 ({response.status_code}): {response.text}"
            )
        data = response.json()

    items = data.get("data") or []
    embeddings: list[list[float]] = []
    for item in sorted(items, key=lambda row: row.get("index", 0)):
        vector = item.get("embedding")
        if isinstance(vector, list):
            embeddings.append(vector)
    if len(embeddings) != len(texts):
        raise RuntimeError("Embedding 返回数量与输入不一致")
    return embeddings


def embed_texts_sync(texts: list[str]) -> list[list[float]]:
    import asyncio

    return asyncio.run(embed_texts(texts))
