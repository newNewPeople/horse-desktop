from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any

from app.agent.state import AnalysisState
from app.db.supabase_client import update_analysis


def persist_result(state: AnalysisState) -> dict[str, Any]:
    started = time.perf_counter()
    analysis_id = state["analysis_id"]
    parsed = state.get("parsed_result") or {}
    video_url = state.get("video_url")
    model_used = state.get("model_used") or ""
    node_timings = dict(state.get("node_timings_ms") or {})
    node_timings["persist_result"] = round((time.perf_counter() - started) * 1000, 2)

    token_usage = state.get("token_usage") or {}
    worker_total_ms = round(sum(node_timings.values()), 2)

    has_structured = bool(parsed.get("gait_analysis") or parsed.get("injury_analysis"))
    suggestions = parsed.get("suggestions")
    # Model sometimes refuses (wrong video content) and returns no structured JSON.
    if not has_structured:
        hint = (suggestions or "").strip().replace("\n", " ")[:240]
        update_fields: dict[str, Any] = {
            "status": "failed",
            "error_message": (
                "模型未能输出结构化步态分析（常见原因：视频不是马匹步态画面）。"
                + (f" 模型说明：{hint}" if hint else "")
            ),
            "suggestions": suggestions,
            "model_used": model_used,
            "completed_at": datetime.now(timezone.utc).isoformat(),
        }
    else:
        update_fields = {
            "status": "completed",
            "gait_analysis": parsed.get("gait_analysis"),
            "injury_analysis": parsed.get("injury_analysis"),
            "overall_assessment": parsed.get("overall_assessment"),
            "suggestions": suggestions,
            "model_used": model_used,
            "completed_at": datetime.now(timezone.utc).isoformat(),
        }
    if video_url:
        update_fields["video_url"] = video_url

    metrics = {
        "engine": "langgraph",
        "node_timings_ms": node_timings,
        "token_usage": token_usage,
        "worker_total_ms": worker_total_ms,
        "rag_case_count": len(state.get("rag_cases") or []),
        "retry_count": state.get("retry_count", 0),
    }

    try:
        update_analysis(analysis_id, {**update_fields, "analysis_metrics": metrics})
    except Exception:
        update_analysis(analysis_id, update_fields)

    return {"node_timings_ms": node_timings}
