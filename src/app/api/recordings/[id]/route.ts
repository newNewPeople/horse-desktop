import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { recordingTags, recordings } from "@/storage/database/shared/schema";
import { getRecordingById } from "@/storage/database/repo/recordings";
import { serializeRow } from "@/storage/database/serialize";
import { deleteStoredFile, getFileUrl } from "@/lib/storage";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const data = await getRecordingById(id);
    if (!data) return NextResponse.json({ error: "记录不存在" }, { status: 404 });

    let video_url: string | null = null;
    const videoKey = data.video_key as string | null;
    if (videoKey) {
      try {
        video_url = await getFileUrl(videoKey);
      } catch {
        video_url = null;
      }
    }

    return NextResponse.json({ data: { ...data, video_url } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "服务器错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const body = await request.json();
    const { tag_ids, ...recordingData } = body;

    const [data] = await db
      .update(recordings)
      .set({
        ...recordingData,
        updated_at: new Date(),
      })
      .where(eq(recordings.id, id))
      .returning();

    if (!data) return NextResponse.json({ error: "记录不存在" }, { status: 404 });

    if (tag_ids !== undefined) {
      await db.delete(recordingTags).where(eq(recordingTags.recording_id, id));
      if (tag_ids.length > 0) {
        await db.insert(recordingTags).values(
          tag_ids.map((tagId: string) => ({
            recording_id: id,
            tag_id: tagId,
          }))
        );
      }
    }

    return NextResponse.json({
      data: serializeRow(data as unknown as Record<string, unknown>),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "服务器错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const rows = await db
      .select({ video_key: recordings.video_key, thumbnail_key: recordings.thumbnail_key })
      .from(recordings)
      .where(eq(recordings.id, id))
      .limit(1);

    const recording = rows[0];
    if (recording?.video_key) {
      try {
        await deleteStoredFile(recording.video_key);
      } catch {
        /* ignore */
      }
    }
    if (recording?.thumbnail_key) {
      try {
        await deleteStoredFile(recording.thumbnail_key);
      } catch {
        /* ignore */
      }
    }

    await db.delete(recordings).where(eq(recordings.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "服务器错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
