import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { appSettings } from "@/storage/database/shared/schema";
import { serializeRow } from "@/storage/database/serialize";

function maskSettings(data: Record<string, unknown>) {
  const masked = { ...data };
  if (masked.llm_api_key) {
    const key = masked.llm_api_key as string;
    masked.llm_api_key = key.length > 4 ? "****" + key.slice(-4) : "****";
  }
  return masked;
}

export async function GET() {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.id, "default"))
      .limit(1);

    if (rows.length === 0) {
      return NextResponse.json({ error: "设置不存在" }, { status: 404 });
    }

    return NextResponse.json({
      data: maskSettings(serializeRow(rows[0] as unknown as Record<string, unknown>)),
    });
  } catch (error) {
    console.error("Fetch settings error:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const db = getDb();
    const body = await request.json();
    const { llm_provider, llm_model, llm_api_key, llm_base_url, llm_temperature } = body;

    const updates: Record<string, unknown> = { updated_at: new Date() };

    if (llm_provider !== undefined) updates.llm_provider = llm_provider;
    if (llm_model !== undefined) updates.llm_model = llm_model;
    if (llm_base_url !== undefined) updates.llm_base_url = llm_base_url || null;
    if (llm_temperature !== undefined) updates.llm_temperature = String(llm_temperature);

    if (llm_api_key !== undefined) {
      if (llm_api_key === null || llm_api_key === "") {
        updates.llm_api_key = null;
      } else if (typeof llm_api_key === "string" && !llm_api_key.startsWith("****")) {
        updates.llm_api_key = llm_api_key;
      }
    }

    const [data] = await db
      .update(appSettings)
      .set(updates)
      .where(eq(appSettings.id, "default"))
      .returning();

    if (!data) {
      return NextResponse.json({ error: "设置不存在" }, { status: 404 });
    }

    return NextResponse.json({
      data: maskSettings(serializeRow(data as unknown as Record<string, unknown>)),
    });
  } catch (error) {
    console.error("Update settings error:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}
