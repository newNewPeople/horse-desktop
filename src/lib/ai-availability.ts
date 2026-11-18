/** User-facing copy when AI analysis cannot run (offline / no model / worker down). */
export const AI_UNAVAILABLE_MESSAGE =
  "当前无法使用 AI 分析（分析服务未就绪或未配置可用模型）。档案、录像与评分等功能可照常使用。";

const UNAVAILABLE_HINTS = [
  "无法连接分析服务",
  "PYTHON_SERVICE_URL",
  "分析服务未配置",
  "分析服务拒绝",
  "无法连接本地 Ollama",
  "本地模型调用失败",
];

export function isAiUnavailableError(message: string | null | undefined): boolean {
  if (!message) return false;
  return UNAVAILABLE_HINTS.some((hint) => message.includes(hint));
}

export function formatAiError(message: string | null | undefined): string {
  if (!message) return AI_UNAVAILABLE_MESSAGE;
  if (isAiUnavailableError(message)) return AI_UNAVAILABLE_MESSAGE;
  return message;
}
