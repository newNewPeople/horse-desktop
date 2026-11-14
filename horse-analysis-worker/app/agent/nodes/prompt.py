from __future__ import annotations

import time
from typing import Any

from app.agent.state import AnalysisState
from app.services.prompt_builder import build_system_prompt, build_user_prompt


def append_rag_cases(base_prompt: str, rag_cases: list[str]) -> str:
    if not rag_cases:
        return base_prompt

    prompt = base_prompt + "\n\n【相似历史案例，仅供参考，勿照搬结论】\n"
    for index, case in enumerate(rag_cases, start=1):
        prompt += f"案例{index}：{case}\n"
    return prompt


def build_prompt(state: AnalysisState) -> dict[str, Any]:
    started = time.perf_counter()
    analysis_type = state["analysis_type"]
    recording = state.get("recording")
    horse = state.get("horse")
    rag_cases = state.get("rag_cases") or []

    system_prompt = build_system_prompt(analysis_type)
    user_prompt = append_rag_cases(
        build_user_prompt(recording, horse, analysis_type),
        rag_cases,
    )

    timings = dict(state.get("node_timings_ms") or {})
    timings["build_prompt"] = round((time.perf_counter() - started) * 1000, 2)

    return {
        "system_prompt": system_prompt,
        "user_prompt": user_prompt,
        "node_timings_ms": timings,
    }
