import json
import logging
from typing import Any

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)


async def chat_completion(
    system_prompt: str,
    user_prompt: str,
    frame_base64_list: list[str],
) -> str:
    settings = get_settings()
    api_key = settings["doubao_api_key"]
    if not api_key:
        raise RuntimeError("DOUBAO_API_KEY 未配置")

    model = settings["doubao_model"]
    api_base = settings["doubao_api_base"].rstrip("/")

    user_content: list[dict[str, Any]] = [{"type": "text", "text": user_prompt}]
    for frame_b64 in frame_base64_list:
        user_content.append(
            {
                "type": "image_url",
                "image_url": {"url": f"data:image/jpeg;base64,{frame_b64}"},
            }
        )

    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ],
        "temperature": 0.3,
        "stream": True,
    }

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    full_response = ""
    async with httpx.AsyncClient(timeout=600.0) as client:
        async with client.stream(
            "POST",
            f"{api_base}/chat/completions",
            json=payload,
            headers=headers,
        ) as response:
            if response.status_code != 200:
                body = await response.aread()
                raise RuntimeError(
                    f"LLM API 错误 ({response.status_code}): {body.decode()}"
                )

            async for line in response.aiter_lines():
                if not line or not line.startswith("data: "):
                    continue
                data_str = line[6:].strip()
                if data_str == "[DONE]":
                    break
                try:
                    chunk = json.loads(data_str)
                    choices = chunk.get("choices") or []
                    if choices:
                        delta = choices[0].get("delta") or {}
                        content = delta.get("content")
                        if content:
                            full_response += content
                except json.JSONDecodeError:
                    continue

    if not full_response:
        raise RuntimeError("LLM 返回空响应")

    logger.info("LLM response length: %d chars", len(full_response))
    return full_response
