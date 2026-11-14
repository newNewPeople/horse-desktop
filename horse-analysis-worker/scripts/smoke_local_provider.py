#!/usr/bin/env python3
"""Smoke-test LocalChatProvider against Ollama or mock on :11434."""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

os.environ.setdefault("MODEL_PROVIDER", "local")
os.environ.setdefault("LOCAL_LLM_BASE", "http://127.0.0.1:11434/v1")
os.environ.setdefault("LOCAL_LLM_MODEL", "qwen2.5vl:7b")
os.environ.setdefault("LOCAL_LLM_API_KEY", "ollama")
os.environ.setdefault("LOCAL_LLM_TIMEOUT", "120")

# tiny 1x1 jpeg base64
TINY_JPEG_B64 = (
    "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRof"
    "Hh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwh"
    "MjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAAR"
    "CAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGcP//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//Z"
)


async def main() -> None:
    from app.config import get_settings

    get_settings.cache_clear()
    from app.agent.llm_providers import get_chat_model

    llm = get_chat_model()
    print(f"provider model_name={llm.model_name}")
    text, usage = await llm.ainvoke_multimodal(
        system_prompt="你是马匹步态分析专家。请输出简短 JSON。",
        user_prompt="请根据图片给出简要评估。",
        frame_base64_list=[TINY_JPEG_B64],
    )
    print("response_preview:", text[:300].replace("\n", " "))
    print("usage:", usage)
    if not text.strip():
        raise SystemExit("empty response")
    print("SMOKE_OK")


if __name__ == "__main__":
    asyncio.run(main())
