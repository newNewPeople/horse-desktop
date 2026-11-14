#!/usr/bin/env python3
"""对比 legacy 与 langgraph 引擎的结构化字段（需配置 DOUBAO_API_KEY 与有效 video_key）。

用法:
  ANALYSIS_ENGINE=legacy python scripts/compare_engines.py --video-key videos/sample.mp4
  ANALYSIS_ENGINE=langgraph python scripts/compare_engines.py --video-key videos/sample.mp4
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.config import get_settings
from app.services.analyzer import run_analysis


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--video-key", required=True)
    parser.add_argument("--analysis-type", default="comprehensive")
    args = parser.parse_args()

    analysis_id = str(uuid.uuid4())
    engine = get_settings()["analysis_engine"]

    print(f"Engine: {engine}")
    print(f"Analysis ID: {analysis_id}")

    await run_analysis(
        analysis_id=analysis_id,
        analysis_type=args.analysis_type,
        video_key=args.video_key,
        recording={
            "collection_type": "straight_toward",
            "is_ridden": True,
            "is_pre_training": False,
            "ground_type": "沙地",
            "ground_condition": "干燥",
        },
        horse={
            "name": "测试马",
            "horse_number": "T001",
            "breed": "温血马",
            "discipline": "盛装舞步",
        },
    )

    from app.db.supabase_client import get_supabase_client

    client = get_supabase_client()
    response = (
        client.table("ai_analyses")
        .select("status, gait_analysis, injury_analysis, overall_assessment, analysis_metrics")
        .eq("id", analysis_id)
        .limit(1)
        .execute()
    )
    rows = response.data or []
    print(json.dumps(rows[0] if rows else {"error": "not found"}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
