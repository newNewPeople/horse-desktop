from __future__ import annotations

import logging
from typing import Any

from app.agent.rag.embedding_client import embed_texts_sync
from app.config import get_settings
from app.db.supabase_client import get_supabase_client

logger = logging.getLogger(__name__)


def count_indexed_cases() -> int:
    try:
        client = get_supabase_client()
        response = (
            client.table("rag_case_embeddings")
            .select("id", count="exact")
            .limit(1)
            .execute()
        )
        return int(response.count or 0)
    except Exception as exc:
        logger.warning("无法统计 RAG 索引数量: %s", exc)
        return 0


def is_rag_active() -> bool:
    settings = get_settings()
    if not settings.get("rag_enabled"):
        return False
    min_count = settings.get("rag_min_recordings", 50)
    return count_indexed_cases() >= min_count


def search_similar_cases(query: str, top_k: int = 3) -> list[str]:
    if not is_rag_active():
        return []

    try:
        query_embedding = embed_texts_sync([query])[0]
        client = get_supabase_client()
        response = client.rpc(
            "match_rag_cases",
            {
                "query_embedding": query_embedding,
                "match_count": top_k,
            },
        ).execute()
        rows = response.data or []
        results: list[str] = []
        for row in rows:
            if isinstance(row, dict):
                content = row.get("content")
                if isinstance(content, str) and content.strip():
                    results.append(content.strip())
        return results
    except Exception as exc:
        logger.warning("RAG 检索失败，跳过: %s", exc)
        return []
