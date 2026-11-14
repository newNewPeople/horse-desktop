import { NextRequest, NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { horses, recordings, scores } from "@/storage/database/shared/schema";
import { serializeRow, serializeRows } from "@/storage/database/serialize";

export async function GET() {
  try {
    const db = getDb();
    const scoreRows = await db.select().from(scores).orderBy(desc(scores.created_at));
    if (scoreRows.length === 0) return NextResponse.json({ data: [] });

    const recordingIds = [...new Set(scoreRows.map((s) => s.recording_id))];
    const recRows = await db.select().from(recordings).where(inArray(recordings.id, recordingIds));
    const horseIds = [...new Set(recRows.map((r) => r.horse_id))];
    const horseRows = await db.select().from(horses).where(inArray(horses.id, horseIds));
    const horseMap = new Map(horseRows.map((h) => [h.id, h]));
    const recMap = new Map(recRows.map((r) => [r.id, r]));

    const data = scoreRows.map((s) => {
      const rec = recMap.get(s.recording_id);
      const horse = rec ? horseMap.get(rec.horse_id) : undefined;
      return serializeRow({
        ...s,
        recordings: rec
          ? {
              id: rec.id,
              horse_id: rec.horse_id,
              recorded_at: rec.recorded_at,
              horses: horse
                ? { name: horse.name, horse_number: horse.horse_number }
                : null,
            }
          : null,
      } as unknown as Record<string, unknown>);
    });

    return NextResponse.json({ data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "服务器错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const body = await request.json();
    const [data] = await db
      .insert(scores)
      .values({
        recording_id: body.recording_id,
        gait_score: body.gait_score ?? null,
        fatigue_score: body.fatigue_score ?? null,
        training_score: body.training_score ?? null,
        video_quality_score: body.video_quality_score ?? null,
        needs_review: body.needs_review ?? false,
        reviewer: body.reviewer || null,
        reviewer_role: body.reviewer_role || null,
        review_notes: body.review_notes || null,
      })
      .returning();
    return NextResponse.json({
      data: serializeRow(data as unknown as Record<string, unknown>),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "服务器错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
