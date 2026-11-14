import { eq } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { appSettings } from "@/storage/database/shared/schema";

export interface LLMSettings {
  provider: string;
  model: string;
  apiKey: string | null;
  baseUrl: string | null;
  temperature: number;
}

export const PROVIDER_BASE_URLS: Record<string, string> = {
  deepseek: "https://api.deepseek.com",
  openai: "https://api.moonshot.cn/v1",
  zhipu: "https://open.bigmodel.cn/api/paas/v4",
  moonshot: "https://api.moonshot.cn/v1",
};

export function modelSupportsVision(provider: string, model: string): boolean {
  const lowerModel = model.toLowerCase();

  if (provider === "deepseek") {
    return lowerModel.includes("vl") || lowerModel.includes("vision");
  }
  if (provider === "moonshot") {
    return false;
  }
  if (provider === "openai") {
    return (
      lowerModel.includes("gpt-4o") ||
      lowerModel.includes("gpt-4-turbo") ||
      lowerModel.includes("vision")
    );
  }
  if (provider === "zhipu") {
    return lowerModel.includes("4v") || lowerModel.includes("vision");
  }
  if (provider === "doubao") {
    return true;
  }
  return (
    lowerModel.includes("vision") || lowerModel.includes("vl") || lowerModel.includes("4o")
  );
}

export async function getLLMSettings(): Promise<LLMSettings> {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.id, "default"))
      .limit(1);
    const data = rows[0];

    if (data) {
      return {
        provider: data.llm_provider || "doubao",
        model: data.llm_model || "doubao-seed-2-0-pro-260215",
        apiKey: data.llm_api_key || null,
        baseUrl: data.llm_base_url || null,
        temperature: data.llm_temperature != null ? Number(data.llm_temperature) : 0.3,
      };
    }
  } catch (error) {
    console.error("Failed to fetch LLM settings, using defaults:", error);
  }

  return {
    provider: "doubao",
    model: "doubao-seed-2-0-pro-260215",
    apiKey: null,
    baseUrl: null,
    temperature: 0.3,
  };
}

export async function createLLMClient(customHeaders: Record<string, string>) {
  const { LLMClient, Config } = await import("coze-coding-dev-sdk");
  const settings = await getLLMSettings();

  if (settings.apiKey) {
    const modelBaseUrl = settings.baseUrl || PROVIDER_BASE_URLS[settings.provider] || "";
    const config = new Config({
      apiKey: settings.apiKey,
      modelBaseUrl,
    });
    return { client: new LLMClient(config, customHeaders), settings };
  }

  const config = new Config();
  return { client: new LLMClient(config, customHeaders), settings };
}
