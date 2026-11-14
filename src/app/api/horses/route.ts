import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { horses } from "@/storage/database/shared/schema";
import { serializeRow, serializeRows } from "@/storage/database/serialize";

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search");
    const isActive = searchParams.get("is_active");

    const conditions = [];
    if (search) {
      conditions.push(
        or(ilike(horses.name, `%${search}%`), ilike(horses.horse_number, `%${search}%`))
      );
    }
    if (isActive !== null && isActive !== "") {
      conditions.push(eq(horses.is_active, isActive === "true"));
    }

    const data = await db
      .select()
      .from(horses)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(horses.created_at));

    return NextResponse.json({ data: serializeRows(data as unknown as Record<string, unknown>[]) });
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
      .insert(horses)
      .values({
        horse_number: body.horse_number,
        name: body.name,
        breed: body.breed || null,
        age: body.age || null,
        gender: body.gender || null,
        discipline: body.discipline || null,
        training_level: body.training_level || null,
        coach: body.coach || null,
        stable: body.stable || null,
        medical_notes: body.medical_notes || null,
        custom_attributes: body.custom_attributes || null,
        is_active: true,
      })
      .returning();

    return NextResponse.json({ data: serializeRow(data as unknown as Record<string, unknown>) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "服务器错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
