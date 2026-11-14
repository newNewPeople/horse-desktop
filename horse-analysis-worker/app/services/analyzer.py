from __future__ import annotations

import logging

from app.agent.graph import run_analysis_graph
from app.db.supabase_client import update_analysis

logger = logging.getLogger(__name__)


async def run_analysis(
    analysis_id: str,
    analysis_type: str,
    video_key: str,
    recording: dict | None,
    horse: dict | None,
) -> None:
    """Background entry: mark processing, then run LangGraph pipeline."""
    try:
        update_analysis(analysis_id, {"status": "processing", "error_message": None})
    except Exception as exc:
        logger.warning("Failed to mark analysis %s as processing: %s", analysis_id, exc)

    await run_analysis_graph(
        analysis_id=analysis_id,
        analysis_type=analysis_type,
        video_key=video_key,
        recording=recording,
        horse=horse,
    )
