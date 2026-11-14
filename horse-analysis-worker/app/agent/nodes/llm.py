from __future__ import annotations

import time
from typing import Any

from app.agent.llm_providers import get_chat_model
from app.agent.state import AnalysisState


async def multimodal_llm(state: AnalysisState) -> dict[str, Any]:
    started = time.perf_counter()
    system_prompt = state.get("system_prompt")
    user_prompt = state.get("user_prompt")
    frame_base64_list = state.get("frame_base64_list") or []

    if not system_prompt or not user_prompt:
        raise RuntimeError("缺少 prompt，无法调用 LLM")

    llm = get_chat_model()
    raw_llm_response, token_usage = await llm.ainvoke_multimodal(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        frame_base64_list=frame_base64_list,
    )

    timings = dict(state.get("node_timings_ms") or {})
    timings["multimodal_llm"] = round((time.perf_counter() - started) * 1000, 2)

    return {
        "raw_llm_response": raw_llm_response,
        "model_used": llm.model_name,
        "token_usage": token_usage,
        "node_timings_ms": timings,
    }
