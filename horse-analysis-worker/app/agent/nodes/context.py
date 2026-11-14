from __future__ import annotations

import time
from typing import Any

from app.agent.state import AnalysisState
from app.storage.s3 import get_presigned_url


def load_context(state: AnalysisState) -> dict[str, Any]:
    started = time.perf_counter()
    video_key = state["video_key"]
    video_url = get_presigned_url(video_key, 3600)

    timings = dict(state.get("node_timings_ms") or {})
    timings["load_context"] = round((time.perf_counter() - started) * 1000, 2)

    from app.db.supabase_client import update_analysis

    update_analysis(state["analysis_id"], {"video_url": video_url})

    return {
        "video_url": video_url,
        "rag_cases": state.get("rag_cases") or [],
        "retry_count": state.get("retry_count", 0),
        "node_timings_ms": timings,
    }
