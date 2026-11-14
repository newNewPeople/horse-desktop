import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { aiAnalyses } from "@/storage/database/shared/schema";
import { serializeRow } from "@/storage/database/serialize";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const goldenBy = body.golden_by as string | undefined;

    if (!goldenBy?.trim()) {
      return NextResponse.json({ error: "缺少 golden_by（评审员姓名）" }, { status: 400 });
    }

    const db = getDb();
    const rows = await db
      .select({
        id: aiAnalyses.id,
        status: aiAnalyses.status,
        review_status: aiAnalyses.review_status,
      })
      .from(aiAnalyses)
      .where(eq(aiAnalyses.id, id))
      .limit(1);

    const existing = rows[0];
    if (!existing) {
      return NextResponse.json({ error: "未找到分析记录" }, { status: 404 });
    }

    if (existing.status !== "completed") {
      return NextResponse.json({ error: "仅已完成的分析可标为 Golden" }, { status: 400 });
    }

    const reviewStatus = existing.review_status as string | null;
    if (reviewStatus === "pending" && !body.confirm_original) {
      return NextResponse.json(
        {
          error: "请先修订/确认分析后再标 Golden，或传 confirm_original: true 确认原稿",
        },
        { status: 400 }
      );
    }

    const updateFields: Record<string, unknown> = {
      is_golden: true,
      golden_by: goldenBy.trim(),
      golden_at: new Date(),
    };

    if (body.confirm_original && reviewStatus === "pending") {
      updateFields.review_status = "approved";
    }

    const [data] = await db
      .update(aiAnalyses)
      .set(updateFields)
      .where(eq(aiAnalyses.id, id))
      .returning();

    return NextResponse.json({
      data: serializeRow(data as unknown as Record<string, unknown>),
    });
  } catch (error) {
    console.error("Golden mark error:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const [data] = await db
      .update(aiAnalyses)
      .set({
        is_golden: false,
        golden_by: null,
        golden_at: null,
      })
      .where(eq(aiAnalyses.id, id))
      .returning();

    if (!data) {
      return NextResponse.json({ error: "未找到分析记录" }, { status: 404 });
    }

    return NextResponse.json({
      data: serializeRow(data as unknown as Record<string, unknown>),
    });
  } catch (error) {
    console.error("Golden unmark error:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}
