import { NextRequest, NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { recordings, scores } from "@/storage/database/shared/schema";

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const horseId = searchParams.get("horse_id");

    if (!horseId) {
      return NextResponse.json({ error: "缺少 horse_id" }, { status: 400 });
    }

    const recRows = await db
      .select({
        id: recordings.id,
        recorded_at: recordings.recorded_at,
        collection_type: recordings.collection_type,
        has_anomaly: recordings.has_anomaly,
      })
      .from(recordings)
      .where(eq(recordings.horse_id, horseId))
      .orderBy(asc(recordings.recorded_at));

    const ids = recRows.map((r) => r.id);
    const scoreRows =
      ids.length > 0
        ? await db.select().from(scores).where(inArray(scores.recording_id, ids))
        : [];
    const scoreByRec = new Map<string, (typeof scores.$inferSelect)[]>();
    for (const s of scoreRows) {
      const list = scoreByRec.get(s.recording_id) || [];
      list.push(s);
      scoreByRec.set(s.recording_id, list);
    }

    const dates: string[] = [];
    const gaitScores: number[] = [];
    const fatigueScores: number[] = [];
    const trainingScores: number[] = [];
    const videoQualityScores: number[] = [];
    const anomalyDates: string[] = [];
    let totalGait = 0;
    let totalFatigue = 0;
    let gaitCount = 0;
    let fatigueCount = 0;

    for (const r of recRows) {
      const scoreList = scoreByRec.get(r.id) || [];
      const score = scoreList[0] || null;
      const recordedAt = r.recorded_at.toISOString();
      dates.push(recordedAt);

      const gs = score?.gait_score ?? null;
      const fs = score?.fatigue_score ?? null;
      const ts = score?.training_score ?? null;
      const vqs = score?.video_quality_score ?? null;

      gaitScores.push(gs ?? 0);
      fatigueScores.push(fs ?? 0);
      trainingScores.push(ts ?? 0);
      videoQualityScores.push(vqs ?? 0);

      if (gs !== null) {
        totalGait += gs;
        gaitCount++;
      }
      if (fs !== null) {
        totalFatigue += fs;
        fatigueCount++;
      }
      if (r.has_anomaly) anomalyDates.push(recordedAt);
    }

    return NextResponse.json({
      data: {
        dates,
        gait_scores: gaitScores,
        fatigue_scores: fatigueScores,
        training_scores: trainingScores,
        video_quality_scores: videoQualityScores,
        total_recordings: recRows.length,
        avg_gait_score: gaitCount > 0 ? parseFloat((totalGait / gaitCount).toFixed(1)) : null,
        avg_fatigue_score:
          fatigueCount > 0 ? parseFloat((totalFatigue / fatigueCount).toFixed(1)) : null,
        anomaly_count: anomalyDates.length,
        anomaly_dates: anomalyDates,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "服务器错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
