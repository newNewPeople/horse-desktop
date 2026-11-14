import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { screenshots } from "@/storage/database/shared/schema";
import { serializeRow, serializeRows } from "@/storage/database/serialize";
import { getFileUrl } from "@/lib/storage";

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const body = await request.json();
    const [data] = await db
      .insert(screenshots)
      .values({
        recording_id: body.recording_id,
        image_key: body.image_key,
        timestamp_seconds: body.timestamp_seconds ?? null,
        notes: body.notes || null,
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

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const recordingId = searchParams.get("recording_id");
    if (!recordingId) {
      return NextResponse.json({ error: "缺少 recording_id" }, { status: 400 });
    }

    const data = await db
      .select()
      .from(screenshots)
      .where(eq(screenshots.recording_id, recordingId))
      .orderBy(asc(screenshots.timestamp_seconds));

    const screenshotsWithUrls = await Promise.all(
      data.map(async (screenshot) => {
        const base = serializeRow(screenshot as unknown as Record<string, unknown>);
        try {
          const url = await getFileUrl(screenshot.image_key);
          return { ...base, image_url: url };
        } catch {
          return { ...base, image_url: null };
        }
      })
    );

    return NextResponse.json({ data: screenshotsWithUrls });
  } catch (error) {
    const message = error instanceof Error ? error.message : "服务器错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
