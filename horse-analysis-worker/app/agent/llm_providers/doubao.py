from __future__ import annotations

from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

from app.agent.llm_providers.base import ChatModelProvider
from app.config import get_settings


def _extract_token_usage(response: Any) -> dict[str, int]:
    usage: dict[str, int] = {}
    metadata = getattr(response, "response_metadata", None) or {}
    token_usage = metadata.get("token_usage") or metadata.get("usage") or {}
    if isinstance(token_usage, dict):
        for key in ("prompt_tokens", "completion_tokens", "total_tokens"):
            value = token_usage.get(key)
            if isinstance(value, int):
                usage[key] = value
    return usage


class DoubaoChatProvider(ChatModelProvider):
    def __init__(self) -> None:
        settings = get_settings()
        api_key = settings["doubao_api_key"]
        if not api_key:
            raise RuntimeError("DOUBAO_API_KEY 未配置")

        self._model_name = settings["doubao_model"]
        self._client = ChatOpenAI(
            model=self._model_name,
            api_key=api_key,
            base_url=settings["doubao_api_base"],
            temperature=0.3,
        )

    @property
    def model_name(self) -> str:
        return self._model_name

    async def ainvoke_multimodal(
        self,
        system_prompt: str,
        user_prompt: str,
        frame_base64_list: list[str],
    ) -> tuple[str, dict[str, int]]:
        content: list[dict[str, Any]] = [{"type": "text", "text": user_prompt}]
        for frame_b64 in frame_base64_list:
            content.append(
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:image/jpeg;base64,{frame_b64}"},
                }
            )

        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=content),
        ]
        response = await self._client.ainvoke(messages)
        text = response.content if isinstance(response.content, str) else str(response.content)
        if not text:
            raise RuntimeError("LLM 返回空响应")
        return text, _extract_token_usage(response)

    async def ainvoke_text(
        self,
        system_prompt: str,
        user_prompt: str,
    ) -> tuple[str, dict[str, int]]:
        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=user_prompt),
        ]
        response = await self._client.ainvoke(messages)
        text = response.content if isinstance(response.content, str) else str(response.content)
        if not text:
            raise RuntimeError("LLM 返回空响应")
        return text, _extract_token_usage(response)
