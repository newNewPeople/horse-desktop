import { NextRequest, NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { tags } from "@/storage/database/shared/schema";
import { serializeRow, serializeRows } from "@/storage/database/serialize";

export async function GET() {
  try {
    const db = getDb();
    const data = await db.select().from(tags).orderBy(asc(tags.category), asc(tags.name));
    return NextResponse.json({
      data: serializeRows(data as unknown as Record<string, unknown>[]),
    });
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
      .insert(tags)
      .values({
        name: body.name,
        category: body.category,
        color: body.color || null,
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
