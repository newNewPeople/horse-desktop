from __future__ import annotations

from langgraph.graph import END, START, StateGraph

from app.agent.nodes.context import load_context
from app.agent.nodes.frames import extract_frames
from app.agent.nodes.llm import multimodal_llm
from app.agent.nodes.parse import increment_retry, parse_validate, route_after_parse
from app.agent.nodes.persist import persist_result
from app.agent.nodes.prompt import build_prompt
from app.agent.nodes.rag import rag_retrieve
from app.agent.state import AnalysisState
from app.db.supabase_client import update_analysis


def build_analysis_graph():
    graph = StateGraph(AnalysisState)

    graph.add_node("load_context", load_context)
    graph.add_node("rag_retrieve", rag_retrieve)
    graph.add_node("extract_frames", extract_frames)
    graph.add_node("build_prompt", build_prompt)
    graph.add_node("multimodal_llm", multimodal_llm)
    graph.add_node("parse_validate", parse_validate)
    graph.add_node("increment_retry", increment_retry)
    graph.add_node("persist_result", persist_result)

    graph.add_edge(START, "load_context")
    graph.add_edge("load_context", "rag_retrieve")
    graph.add_edge("rag_retrieve", "extract_frames")
    graph.add_edge("extract_frames", "build_prompt")
    graph.add_edge("build_prompt", "multimodal_llm")
    graph.add_edge("multimodal_llm", "parse_validate")
    graph.add_conditional_edges(
        "parse_validate",
        route_after_parse,
        {
            "multimodal_llm": "increment_retry",
            "persist_result": "persist_result",
        },
    )
    graph.add_edge("increment_retry", "multimodal_llm")
    graph.add_edge("persist_result", END)

    return graph.compile()


_analysis_graph = None


def get_analysis_graph():
    global _analysis_graph
    if _analysis_graph is None:
        _analysis_graph = build_analysis_graph()
    return _analysis_graph


async def run_analysis_graph(
    analysis_id: str,
    analysis_type: str,
    video_key: str,
    recording: dict | None,
    horse: dict | None,
) -> None:
    initial_state: AnalysisState = {
        "analysis_id": analysis_id,
        "analysis_type": analysis_type,
        "video_key": video_key,
        "recording": recording,
        "horse": horse,
        "retry_count": 0,
        "node_timings_ms": {},
        "token_usage": {},
        "rag_cases": [],
    }

    try:
        graph = get_analysis_graph()
        await graph.ainvoke(initial_state)
    except Exception as exc:
        error_message = str(exc) if str(exc) else "分析过程出错"
        update_analysis(
            analysis_id,
            {
                "status": "failed",
                "error_message": error_message,
            },
        )
        raise
