#!/usr/bin/env python3
"""离线索引 RAG 案例向量。用法: python scripts/index_rag.py [--limit 100]"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.agent.rag.document_builder import build_case_document
from app.agent.rag.embedding_client import embed_texts_sync
from app.db.supabase_client import get_supabase_client

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def fetch_source_rows(limit: int | None = None) -> list[dict]:
    client = get_supabase_client()
    query = (
        client.table("ai_analyses")
        .select(
            """
            id,
            recording_id,
            suggestions,
            revised_suggestions,
            review_notes,
            overall_assessment,
            is_golden,
            status,
            recordings (
              id,
              collection_type,
              is_ridden,
              is_pre_training,
              ground_type,
              ground_condition,
              training_content,
              notes,
              horses (
                breed,
                discipline,
                name,
                horse_number
              )
            )
            """
        )
        .eq("status", "completed")
        .order("created_at", desc=True)
    )
    if limit and limit > 0:
        query = query.limit(limit)

    response = query.execute()
    return response.data or []


def fetch_latest_score(recording_id: str) -> dict | None:
    client = get_supabase_client()
    response = (
        client.table("scores")
        .select("*")
        .eq("recording_id", recording_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    rows = response.data or []
    return rows[0] if rows else None


def upsert_embedding(
    recording_id: str,
    analysis_id: str,
    content: str,
    embedding: list[float],
    metadata: dict,
) -> None:
    client = get_supabase_client()
    client.table("rag_case_embeddings").upsert(
        {
            "recording_id": recording_id,
            "analysis_id": analysis_id,
            "content": content,
            "embedding": embedding,
            "metadata": metadata,
        },
        on_conflict="analysis_id",
    ).execute()


def main() -> None:
    parser = argparse.ArgumentParser(description="Index RAG case embeddings")
    parser.add_argument("--limit", type=int, default=0, help="最多索引条数，0 表示不限")
    parser.add_argument(
        "--golden-only",
        action="store_true",
        help="仅索引 is_golden=true 的分析",
    )
    args = parser.parse_args()

    limit = args.limit if args.limit > 0 else None
    rows = fetch_source_rows(limit)

    indexed = 0
    for row in rows:
        if args.golden_only and not row.get("is_golden"):
            continue

        recording = row.get("recordings") or {}
        if not recording:
            continue

        recording_id = recording.get("id") or row.get("recording_id")
        analysis_id = row.get("id")
        if not recording_id or not analysis_id:
            continue

        horse = recording.get("horses")
        score = fetch_latest_score(recording_id)
        content = build_case_document(recording, horse, score, row)
        if not content.strip():
            continue

        embedding = embed_texts_sync([content])[0]
        metadata = {
            "recording_id": recording_id,
            "analysis_id": analysis_id,
            "is_golden": bool(row.get("is_golden")),
        }
        upsert_embedding(recording_id, analysis_id, content, embedding, metadata)
        indexed += 1
        logger.info("Indexed analysis %s (recording %s)", analysis_id, recording_id)

    logger.info("Done. Indexed %s rows.", indexed)


if __name__ == "__main__":
    main()
