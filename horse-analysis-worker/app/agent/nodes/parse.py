from __future__ import annotations

import time
from typing import Any

from app.agent.state import AnalysisState
from app.services.response_parser import parse_analysis_response


def parse_validate(state: AnalysisState) -> dict[str, Any]:
    started = time.perf_counter()
    raw_llm_response = state.get("raw_llm_response") or ""
    if not raw_llm_response:
        raise RuntimeError("LLM 返回空响应")

    parsed_result = parse_analysis_response(raw_llm_response)

    timings = dict(state.get("node_timings_ms") or {})
    timings["parse_validate"] = round((time.perf_counter() - started) * 1000, 2)

    return {
        "parsed_result": parsed_result,
        "node_timings_ms": timings,
    }


def route_after_parse(state: AnalysisState) -> str:
    parsed = state.get("parsed_result") or {}
    has_structured = bool(parsed.get("gait_analysis") or parsed.get("injury_analysis"))
    retry_count = state.get("retry_count", 0)

    if has_structured or retry_count >= 1:
        return "persist_result"
    return "multimodal_llm"


def increment_retry(state: AnalysisState) -> dict[str, Any]:
    return {"retry_count": state.get("retry_count", 0) + 1}
