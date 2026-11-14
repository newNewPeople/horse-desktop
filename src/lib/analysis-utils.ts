import type { AiAnalysis } from "@/lib/types";

const ANALYSIS_TYPE_LABELS: Record<string, string> = {
  gait: "步态分析",
  injury: "伤病识别",
  comprehensive: "综合分析",
};

export function getEffectiveAnalysis(analysis: AiAnalysis) {
  return {
    gait_analysis: analysis.revised_gait_analysis ?? analysis.gait_analysis,
    injury_analysis: analysis.revised_injury_analysis ?? analysis.injury_analysis,
    overall_assessment: analysis.revised_overall_assessment ?? analysis.overall_assessment,
    suggestions: analysis.revised_suggestions ?? analysis.suggestions,
  };
}

export function buildExportUserPrompt(
  analysisType: string,
  recording: Record<string, unknown>,
  horse: Record<string, unknown> | null
): string {
  const typeLabel = ANALYSIS_TYPE_LABELS[analysisType] || "综合分析";
  let prompt = `请对以下马匹视频帧进行${typeLabel}。

以下是按时间顺序均匀提取的视频帧截图，涵盖了视频的完整时长，请结合连续帧之间的运动变化来分析马匹的步态和运动状态。

`;

  if (horse) {
    prompt += `马匹信息：
- 马名：${horse.name || "未知"}
- 马匹编号：${horse.horse_number || "未知"}
- 品种：${horse.breed || "未知"}
- 项目：${horse.discipline || "未知"}
`;
  }

  const isRidden = recording.is_ridden;
  const isPreTraining = recording.is_pre_training;

  prompt += `
采集信息：
- 采集类型：${recording.collection_type || "未知"}
- 是否骑乘：${isRidden === true ? "骑乘" : isRidden === false ? "非骑乘" : "未知"}
- 训练阶段：${isPreTraining === true ? "训练前" : isPreTraining === false ? "训练后" : "未知"}
- 地面类型：${recording.ground_type || "未知"}
- 地面状况：${recording.ground_condition || "未知"}
- 训练内容：${recording.training_content || "未知"}
`;
  if (recording.notes) {
    prompt += `- 备注：${recording.notes}\n`;
  }

  prompt +=
    "\n请仔细分析以上视频帧截图，按照要求的JSON格式输出分析结果，然后在suggestions字段中用Markdown给出详细建议。";

  return prompt;
}

export function buildExportSystemPrompt(analysisType: string): string {
  const base = `你是一位专业的马匹运动分析专家，具备丰富的马术运动医学、步态分析和马匹训练评估经验。你需要对用户上传的马匹训练/步态视频帧进行分析。

用户提供了从视频中均匀提取的多帧截图，这些帧按时间顺序排列，覆盖了视频的完整时长。请通过这些帧来分析马匹的运动状态。

请严格基于图片内容进行分析，如果你无法从图片中清楚看到某些内容，请明确说明"图片中无法清晰观察到"而非猜测。

你的分析必须结构化输出，使用以下JSON格式（包裹在\`\`\`json和\`\`\`之间）。`;

  if (analysisType === "gait") {
    return `${base}\n\n本次分析重点：步态分析。请特别关注步态对称性、步幅节奏、头部和骨盆的运动模式。`;
  }
  if (analysisType === "injury") {
    return `${base}\n\n本次分析重点：伤病识别。请特别关注可能暗示伤病或疼痛的运动模式，如跛行、代偿运动、不对称等。`;
  }
  return `${base}\n\n本次分析为综合分析，请全面评估步态、潜在伤病风险，并给出训练和护理建议。`;
}

export function formatAssistantContent(analysis: AiAnalysis): string {
  const effective = getEffectiveAnalysis(analysis);
  const payload = {
    gait_analysis: effective.gait_analysis,
    injury_analysis: effective.injury_analysis,
    overall_assessment: effective.overall_assessment,
    suggestions: effective.suggestions,
  };
  return "```json\n" + JSON.stringify(payload, null, 2) + "\n```";
}

export const REVIEW_STATUS_LABELS: Record<string, string> = {
  pending: "待评审",
  approved: "已确认",
  revised: "已修订",
};
