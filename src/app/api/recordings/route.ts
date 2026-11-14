import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/storage/database/db";
import { recordingTags, recordings } from "@/storage/database/shared/schema";
import { listRecordings } from "@/storage/database/repo/recordings";
import { serializeRow } from "@/storage/database/serialize";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const data = await listRecordings({
      horseId: searchParams.get("horse_id"),
      collectionType: searchParams.get("collection_type"),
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
    const { tag_ids, ...recordingData } = body;

    const [recording] = await db
      .insert(recordings)
      .values({
        horse_id: recordingData.horse_id,
        video_key: recordingData.video_key || null,
        thumbnail_key: recordingData.thumbnail_key || null,
        collection_type: recordingData.collection_type,
        is_ridden: recordingData.is_ridden ?? null,
        is_pre_training: recordingData.is_pre_training ?? null,
        ground_type: recordingData.ground_type || null,
        ground_condition: recordingData.ground_condition || null,
        rider: recordingData.rider || null,
        training_content: recordingData.training_content || null,
        has_anomaly: recordingData.has_anomaly ?? null,
        has_intervention: recordingData.has_intervention ?? null,
        intervention_detail: recordingData.intervention_detail || null,
        collector: recordingData.collector || null,
        notes: recordingData.notes || null,
        recorded_at: recordingData.recorded_at
          ? new Date(recordingData.recorded_at)
          : new Date(),
      })
      .returning();

    if (tag_ids && tag_ids.length > 0 && recording) {
      await db.insert(recordingTags).values(
        tag_ids.map((tagId: string) => ({
          recording_id: recording.id,
          tag_id: tagId,
        }))
      );
    }

    return NextResponse.json({
      data: serializeRow(recording as unknown as Record<string, unknown>),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "服务器错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
