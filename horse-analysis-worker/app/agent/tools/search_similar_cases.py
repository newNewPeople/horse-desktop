from __future__ import annotations

from langchain_core.tools import tool

from app.agent.rag.retriever import search_similar_cases as _search_similar_cases


@tool
def search_similar_cases_tool(query: str, top_k: int = 3) -> list[str]:
    """检索与当前采集场景相似的历史马匹分析案例。"""
    return _search_similar_cases(query, top_k=top_k)
