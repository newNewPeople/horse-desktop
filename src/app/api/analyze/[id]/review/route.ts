import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { aiAnalyses } from "@/storage/database/shared/schema";
import { serializeRow } from "@/storage/database/serialize";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const db = getDb();

    const rows = await db
      .select({ id: aiAnalyses.id, status: aiAnalyses.status })
      .from(aiAnalyses)
      .where(eq(aiAnalyses.id, id))
      .limit(1);

    const existing = rows[0];
    if (!existing) {
      return NextResponse.json({ error: "未找到分析记录" }, { status: 404 });
    }

    if (existing.status !== "completed") {
      return NextResponse.json({ error: "仅已完成的分析可修订" }, { status: 400 });
    }

    const updateFields: Record<string, unknown> = {};

    if (body.revised_gait_analysis !== undefined) {
      updateFields.revised_gait_analysis = body.revised_gait_analysis;
    }
    if (body.revised_injury_analysis !== undefined) {
      updateFields.revised_injury_analysis = body.revised_injury_analysis;
    }
    if (body.revised_overall_assessment !== undefined) {
      updateFields.revised_overall_assessment = body.revised_overall_assessment;
    }
    if (body.revised_suggestions !== undefined) {
      updateFields.revised_suggestions = body.revised_suggestions;
    }
    if (body.review_notes !== undefined) {
      updateFields.review_notes = body.review_notes;
    }

    const hasRevision =
      body.revised_gait_analysis !== undefined ||
      body.revised_injury_analysis !== undefined ||
      body.revised_overall_assessment !== undefined ||
      body.revised_suggestions !== undefined;

    if (body.review_status === "approved" && !hasRevision) {
      updateFields.review_status = "approved";
    } else if (hasRevision) {
      updateFields.review_status = "revised";
    } else if (body.review_status) {
      updateFields.review_status = body.review_status;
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
    console.error("Review update error:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}
