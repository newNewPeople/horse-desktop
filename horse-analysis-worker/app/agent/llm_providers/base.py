from __future__ import annotations

from abc import ABC, abstractmethod


class ChatModelProvider(ABC):
    @property
    @abstractmethod
    def model_name(self) -> str:
        raise NotImplementedError

    @abstractmethod
    async def ainvoke_multimodal(
        self,
        system_prompt: str,
        user_prompt: str,
        frame_base64_list: list[str],
    ) -> tuple[str, dict[str, int]]:
        raise NotImplementedError

    @abstractmethod
    async def ainvoke_text(
        self,
        system_prompt: str,
        user_prompt: str,
    ) -> tuple[str, dict[str, int]]:
        raise NotImplementedError
