from __future__ import annotations

from typing import Any

import httpx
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


def _ollama_root(base_url: str) -> str:
    # http://127.0.0.1:11434/v1 -> http://127.0.0.1:11434
    root = base_url.rstrip("/")
    if root.endswith("/v1"):
        root = root[:-3]
    return root


class LocalChatProvider(ChatModelProvider):
    """OpenAI-compatible local VLM via Ollama (or similar)."""

    def __init__(self) -> None:
        settings = get_settings()
        self._model_name = settings["local_llm_model"]
        api_key = settings["local_llm_api_key"] or "ollama"
        base_url = settings["local_llm_base"].rstrip("/")
        timeout = float(settings["local_llm_timeout"])
        self._ollama_root = _ollama_root(base_url)

        # Trust env=False so Cursor/corporate HTTP_PROXY cannot break localhost
        http_client = httpx.Client(trust_env=False, timeout=timeout)
        async_http_client = httpx.AsyncClient(trust_env=False, timeout=timeout)

        self._client = ChatOpenAI(
            model=self._model_name,
            api_key=api_key,
            base_url=base_url,
            temperature=0.3,
            timeout=timeout,
            max_retries=1,
            http_client=http_client,
            http_async_client=async_http_client,
            # Ollama OpenAI-compat: raise context for multi-image prompts
            extra_body={"options": {"num_ctx": 8192}},
        )

    async def _ensure_ollama(self) -> None:
        try:
            async with httpx.AsyncClient(trust_env=False, timeout=3.0) as client:
                res = await client.get(f"{self._ollama_root}/")
                if res.status_code >= 500:
                    raise RuntimeError(f"Ollama 异常状态码 {res.status_code}")
        except Exception as exc:  # noqa: BLE001
            raise RuntimeError(
                f"无法连接本地 Ollama ({self._ollama_root})。"
                "请先运行: bash horse-analysis-worker/scripts/ensure_ollama.sh"
            ) from exc

    @property
    def model_name(self) -> str:
        return self._model_name

    async def ainvoke_multimodal(
        self,
        system_prompt: str,
        user_prompt: str,
        frame_base64_list: list[str],
    ) -> tuple[str, dict[str, int]]:
        await self._ensure_ollama()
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
        try:
            response = await self._client.ainvoke(messages)
        except Exception as exc:  # noqa: BLE001
            raise RuntimeError(
                f"本地模型调用失败 ({self._model_name} @ {self._ollama_root}): {exc}"
            ) from exc
        text = response.content if isinstance(response.content, str) else str(response.content)
        if not text:
            raise RuntimeError("本地 LLM 返回空响应")
        return text, _extract_token_usage(response)

    async def ainvoke_text(
        self,
        system_prompt: str,
        user_prompt: str,
    ) -> tuple[str, dict[str, int]]:
        await self._ensure_ollama()
        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=user_prompt),
        ]
        response = await self._client.ainvoke(messages)
        text = response.content if isinstance(response.content, str) else str(response.content)
        if not text:
            raise RuntimeError("本地 LLM 返回空响应")
        return text, _extract_token_usage(response)
