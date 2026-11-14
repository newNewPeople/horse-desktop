from __future__ import annotations

from typing import Any, TypedDict


class AnalysisState(TypedDict, total=False):
    analysis_id: str
    analysis_type: str
    video_key: str
    recording: dict[str, Any] | None
    horse: dict[str, Any] | None
    video_url: str
    rag_cases: list[str]
    frame_base64_list: list[str]
    system_prompt: str
    user_prompt: str
    raw_llm_response: str
    parsed_result: dict[str, Any]
    model_used: str
    retry_count: int
    error_message: str
    node_timings_ms: dict[str, float]
    token_usage: dict[str, int]
