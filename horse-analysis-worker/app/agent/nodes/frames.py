from __future__ import annotations

import time
from typing import Any

from app.agent.state import AnalysisState
from app.services.frame_extractor import extract_frames_as_base64


def extract_frames(state: AnalysisState) -> dict[str, Any]:
    started = time.perf_counter()
    video_url = state.get("video_url")
    if not video_url:
        raise RuntimeError("缺少 video_url，无法抽帧")

    frame_base64_list = extract_frames_as_base64(video_url)

    timings = dict(state.get("node_timings_ms") or {})
    timings["extract_frames"] = round((time.perf_counter() - started) * 1000, 2)

    return {
        "frame_base64_list": frame_base64_list,
        "node_timings_ms": timings,
    }
