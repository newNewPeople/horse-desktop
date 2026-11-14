from __future__ import annotations

from typing import Any


def _format_bool(value: Any) -> str:
    if value is True:
        return "是"
    if value is False:
        return "否"
    return "未知"


def build_case_document(
    recording: dict[str, Any],
    horse: dict[str, Any] | None,
    score: dict[str, Any] | None,
    analysis: dict[str, Any] | None,
) -> str:
    horse = horse or {}
    score = score or {}
    analysis = analysis or {}

    suggestions = analysis.get("suggestions") or analysis.get("revised_suggestions") or ""
    if isinstance(suggestions, str) and len(suggestions) > 300:
        suggestions = suggestions[:300] + "…"

    review_notes = analysis.get("review_notes") or score.get("review_notes") or ""

    lines = [
        f"马匹：{horse.get('breed') or '未知'}，{horse.get('discipline') or '未知'}。",
        (
            "采集："
            f"{recording.get('collection_type') or '未知'}，"
            f"{'骑乘' if recording.get('is_ridden') else '非骑乘' if recording.get('is_ridden') is False else '未知'}，"
            f"{'训练前' if recording.get('is_pre_training') else '训练后' if recording.get('is_pre_training') is False else '未知'}，"
            f"{recording.get('ground_type') or '未知'}{recording.get('ground_condition') or ''}。"
        ),
        (
            "人工评分："
            f"步态 {score.get('gait_score') or '-'}，"
            f"疲劳 {score.get('fatigue_score') or '-'}，"
            f"训练 {score.get('training_score') or '-'}。"
        ),
    ]

    if analysis.get("overall_assessment"):
        summary = analysis["overall_assessment"]
        if isinstance(summary, dict):
            lines.append(f"AI摘要：{summary.get('summary') or ''}")
    if suggestions:
        lines.append(f"建议摘要：{suggestions}")
    if review_notes:
        lines.append(f"专家备注：{review_notes}")

    return "\n".join(line for line in lines if line.strip())
