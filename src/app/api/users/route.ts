import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { users } from "@/storage/database/shared/schema";
import { serializeRow, serializeRows } from "@/storage/database/serialize";

export async function GET() {
  try {
    const db = getDb();
    const data = await db.select().from(users).orderBy(desc(users.created_at));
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
      .insert(users)
      .values({
        name: body.name,
        email: body.email,
        role: body.role || "collector",
        is_active: body.is_active ?? true,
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
