import json
import re
from typing import Any


def _loads_json_candidate(text: str) -> dict[str, Any] | None:
    raw = text.strip()
    if not raw:
        return None
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        # Repair common placeholder typos like `"symmetry_score": 1-10`
        repaired = re.sub(
            r"(:\s*)(\d+)\s*-\s*(\d+)(\s*[,}\]])",
            r'\1"\2-\3"\4',
            raw,
        )
        try:
            parsed = json.loads(repaired)
            return parsed if isinstance(parsed, dict) else None
        except json.JSONDecodeError:
            return None


def parse_analysis_response(response: str) -> dict[str, Any]:
    result: dict[str, Any] = {
        "gait_analysis": None,
        "injury_analysis": None,
        "overall_assessment": None,
        "suggestions": response,
    }

    candidates: list[str] = []
    fenced = re.search(r"```json\s*([\s\S]*?)```", response, re.IGNORECASE)
    if fenced:
        candidates.append(fenced.group(1))
    # Fallback: first top-level object in the reply
    brace = re.search(r"\{[\s\S]*\}", response)
    if brace:
        candidates.append(brace.group(0))

    for candidate in candidates:
        parsed = _loads_json_candidate(candidate)
        if not parsed:
            continue
        if not (
            parsed.get("gait_analysis")
            or parsed.get("injury_analysis")
            or parsed.get("overall_assessment")
        ):
            continue
        result["gait_analysis"] = parsed.get("gait_analysis")
        result["injury_analysis"] = parsed.get("injury_analysis")
        result["overall_assessment"] = parsed.get("overall_assessment")
        if parsed.get("suggestions"):
            result["suggestions"] = parsed["suggestions"]
        break

    return result
