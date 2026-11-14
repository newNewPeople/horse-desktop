import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { horses } from "@/storage/database/shared/schema";
import { serializeRow } from "@/storage/database/serialize";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const rows = await db.select().from(horses).where(eq(horses.id, id)).limit(1);
    if (rows.length === 0) {
      return NextResponse.json({ error: "马匹不存在" }, { status: 404 });
    }
    return NextResponse.json({
      data: serializeRow(rows[0] as unknown as Record<string, unknown>),
    });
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
    const [data] = await db
      .update(horses)
      .set({
        ...body,
        updated_at: new Date(),
      })
      .where(eq(horses.id, id))
      .returning();
    if (!data) return NextResponse.json({ error: "马匹不存在" }, { status: 404 });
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
    await db.delete(horses).where(eq(horses.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "服务器错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
