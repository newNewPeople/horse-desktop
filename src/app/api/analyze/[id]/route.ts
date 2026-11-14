import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { aiAnalyses } from "@/storage/database/shared/schema";
import { serializeRow } from "@/storage/database/serialize";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const rows = await db.select().from(aiAnalyses).where(eq(aiAnalyses.id, id)).limit(1);
    if (rows.length === 0) {
      return NextResponse.json({ error: "未找到分析记录" }, { status: 404 });
    }
    return NextResponse.json({
      data: serializeRow(rows[0] as unknown as Record<string, unknown>),
    });
  } catch (error) {
    console.error("Fetch analysis error:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}
