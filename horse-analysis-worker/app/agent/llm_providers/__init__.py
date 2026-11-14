from app.agent.llm_providers.base import ChatModelProvider
from app.agent.llm_providers.doubao import DoubaoChatProvider
from app.agent.llm_providers.local import LocalChatProvider
from app.config import get_settings


def get_chat_model() -> ChatModelProvider:
    provider = get_settings().get("model_provider", "doubao")
    if provider == "doubao":
        return DoubaoChatProvider()
    if provider == "local":
        return LocalChatProvider()
    raise RuntimeError(f"不支持的 MODEL_PROVIDER: {provider}")
