from __future__ import annotations

from app.agent.llm_providers import get_chat_model


CHAT_SYSTEM_PROMPT = """你是一位专业的马匹运动分析助手。
请基于用户提供的上下文信息，用中文给出专业、克制、可执行的建议。
涉及疑似伤病时必须提醒「建议兽医进一步检查」，不得做确诊。"""


async def run_chat(
    message: str,
    context: str | None = None,
) -> tuple[str, dict[str, int], str]:
    llm = get_chat_model()
    user_prompt = message if not context else f"{context.strip()}\n\n用户问题：{message}"
    response, token_usage = await llm.ainvoke_text(CHAT_SYSTEM_PROMPT, user_prompt)
    return response, token_usage, llm.model_name
