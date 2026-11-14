from __future__ import annotations

import time
from typing import Any

from app.agent.rag.retriever import search_similar_cases
from app.agent.state import AnalysisState
from app.config import get_settings


def build_rag_query(recording: dict[str, Any] | None, horse: dict[str, Any] | None) -> str:
    recording = recording or {}
    horse = horse or {}
    parts = [
        f"品种：{horse.get('breed') or '未知'}",
        f"项目：{horse.get('discipline') or '未知'}",
        f"采集：{recording.get('collection_type') or '未知'}",
        f"骑乘：{'是' if recording.get('is_ridden') else '否' if recording.get('is_ridden') is False else '未知'}",
        f"训练阶段：{'训练前' if recording.get('is_pre_training') else '训练后' if recording.get('is_pre_training') is False else '未知'}",
        f"地面：{recording.get('ground_type') or '未知'} {recording.get('ground_condition') or ''}".strip(),
    ]
    return "；".join(parts)


def rag_retrieve(state: AnalysisState) -> dict[str, Any]:
    started = time.perf_counter()
    settings = get_settings()

    rag_cases: list[str] = []
    if settings.get("rag_enabled"):
        query = build_rag_query(state.get("recording"), state.get("horse"))
        rag_cases = search_similar_cases(query, top_k=settings.get("rag_top_k", 3))

    timings = dict(state.get("node_timings_ms") or {})
    timings["rag_retrieve"] = round((time.perf_counter() - started) * 1000, 2)

    return {
        "rag_cases": rag_cases,
        "node_timings_ms": timings,
    }
