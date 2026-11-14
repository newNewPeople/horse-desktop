def build_system_prompt(analysis_type: str) -> str:
    base_prompt = """你是一位专业的马匹运动分析专家，具备丰富的马术运动医学、步态分析和马匹训练评估经验。你需要对用户上传的马匹训练/步态视频帧进行分析。

用户提供了从视频中均匀提取的多帧截图，这些帧按时间顺序排列，覆盖了视频的完整时长。请通过这些帧来分析马匹的运动状态。

请严格基于图片内容进行分析，如果你无法从图片中清楚看到某些内容，请明确说明"图片中无法清晰观察到"而非猜测。

重要：无论画面是否清晰、是否看到完整马匹，都必须只输出一份可解析的 JSON（不要输出示例模板、不要用 1-10 这类占位符、不要先写解释再给 JSON）。若画面与马匹步态无关，仍输出 JSON，并在 gait_analysis.abnormal_findings 与 overall_assessment.summary 中如实写明「画面非马匹步态」。

你的分析必须结构化输出，使用以下JSON格式（包裹在```json和```之间）：

```json
{
  "gait_analysis": {
    "symmetry_score": 1-10,
    "stride_rhythm": "描述步态节奏是否均匀",
    "left_right_symmetry": "左右对称性观察描述",
    "head_bob": "头部点头模式描述（是否出现代偿性点头）",
    "pelvic_movement": "骨盆运动描述（是否出现不对称下沉或抬高）",
    "stride_length_consistency": "步幅长度一致性描述",
    "abnormal_findings": ["异常发现列表"]
  },
  "injury_analysis": {
    "risk_level": "低/中/高",
    "potential_issues": [
      {
        "area": "问题部位",
        "description": "问题描述",
        "confidence": "低/中/高",
        "indicators": ["观察到的指征"]
      }
    ],
    "lameness_indicators": ["跛行指征列表，如有"],
    "compensation_patterns": ["代偿运动模式，如有"]
  },
  "overall_assessment": {
    "summary": "整体评估摘要",
    "severity": "正常/轻微异常/中度异常/显著异常",
    "confidence_level": "低/中/高",
    "recommendations": ["核心建议列表"]
  },
  "suggestions": "用Markdown格式撰写的详细建议，包括：\\n## 观察总结\\n## 步态分析详情\\n## 潜在风险\\n## 训练建议\\n## 建议下一步行动"
}```"""

    if analysis_type == "gait":
        return (
            base_prompt
            + "\n\n本次分析重点：步态分析。请特别关注步态对称性、步幅节奏、头部和骨盆的运动模式。"
        )
    if analysis_type == "injury":
        return (
            base_prompt
            + "\n\n本次分析重点：伤病识别。请特别关注可能暗示伤病或疼痛的运动模式，如跛行、代偿运动、不对称等。"
        )
    return (
        base_prompt
        + "\n\n本次分析为综合分析，请全面评估步态、潜在伤病风险，并给出训练和护理建议。"
    )


def build_user_prompt(
    recording: dict | None,
    horse: dict | None,
    analysis_type: str,
) -> str:
    type_map = {
        "gait": "步态分析",
        "injury": "伤病识别",
        "comprehensive": "综合分析",
    }
    recording = recording or {}
    prompt = f"""请对以下马匹视频帧进行{type_map.get(analysis_type, "综合分析")}。

以下是按时间顺序均匀提取的视频帧截图，涵盖了视频的完整时长，请结合连续帧之间的运动变化来分析马匹的步态和运动状态。

"""

    if horse:
        prompt += f"""马匹信息：
- 马名：{horse.get("name") or "未知"}
- 马匹编号：{horse.get("horse_number") or "未知"}
- 品种：{horse.get("breed") or "未知"}
- 项目：{horse.get("discipline") or "未知"}
"""

    is_ridden = recording.get("is_ridden")
    is_pre_training = recording.get("is_pre_training")
    notes = recording.get("notes")

    prompt += f"""
采集信息：
- 采集类型：{recording.get("collection_type") or "未知"}
- 是否骑乘：{"骑乘" if is_ridden else "非骑乘" if is_ridden is False else "未知"}
- 训练阶段：{"训练前" if is_pre_training else "训练后" if is_pre_training is False else "未知"}
- 地面类型：{recording.get("ground_type") or "未知"}
- 地面状况：{recording.get("ground_condition") or "未知"}
- 训练内容：{recording.get("training_content") or "未知"}
"""
    if notes:
        prompt += f"- 备注：{notes}\n"

    prompt += "\n请仔细分析以上视频帧截图，按照要求的JSON格式输出分析结果，然后在suggestions字段中用Markdown给出详细建议。"

    return prompt
