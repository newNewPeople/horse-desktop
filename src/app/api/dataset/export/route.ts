import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { aiAnalyses, horses, recordings } from "@/storage/database/shared/schema";
import {
  buildExportSystemPrompt,
  buildExportUserPrompt,
  formatAssistantContent,
} from "@/lib/analysis-utils";
import type { AiAnalysis } from "@/lib/types";
import { serializeRow } from "@/storage/database/serialize";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") || "jsonl";
    const goldenOnly = searchParams.get("golden_only") !== "false";
    const limitParam = searchParams.get("limit");
    const limit = limitParam ? parseInt(limitParam, 10) : undefined;

    if (format !== "jsonl") {
      return NextResponse.json({ error: "目前仅支持 format=jsonl" }, { status: 400 });
    }

    const db = getDb();
    const conditions = [eq(aiAnalyses.status, "completed")];
    if (goldenOnly) {
      conditions.push(eq(aiAnalyses.is_golden, true));
    }

    let query = db
      .select({
        analysis: aiAnalyses,
        recording: recordings,
        horse: horses,
      })
      .from(aiAnalyses)
      .innerJoin(recordings, eq(aiAnalyses.recording_id, recordings.id))
      .leftJoin(horses, eq(recordings.horse_id, horses.id))
      .where(and(...conditions))
      .orderBy(sql`${aiAnalyses.golden_at} DESC NULLS LAST`);

    const joined = limit && limit > 0 ? await query.limit(limit) : await query;

    const lines: string[] = [];

    for (const row of joined) {
      const analysis = serializeRow(
        row.analysis as unknown as Record<string, unknown>
      ) as unknown as AiAnalysis;
      const recording = serializeRow({
        ...(row.recording as unknown as Record<string, unknown>),
        horses: row.horse
          ? {
              name: row.horse.name,
              horse_number: row.horse.horse_number,
              breed: row.horse.breed,
              discipline: row.horse.discipline,
            }
          : null,
      });

      const horse = recording.horses as Record<string, unknown> | null;
      const systemPrompt = buildExportSystemPrompt(analysis.analysis_type);
      const userPrompt = buildExportUserPrompt(
        analysis.analysis_type,
        recording,
        horse
      );
      const assistantContent = formatAssistantContent(analysis);

      const entry = {
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
          { role: "assistant", content: assistantContent },
        ],
        metadata: {
          analysis_id: analysis.id,
          recording_id: analysis.recording_id,
          video_key: row.recording.video_key,
          analysis_type: analysis.analysis_type,
          is_golden: analysis.is_golden,
          golden_by: analysis.golden_by,
          golden_at: analysis.golden_at,
          model_used: analysis.model_used,
          review_status: analysis.review_status,
          frame_note: "训练时需按 FRAME_EXTRACT_COUNT 从 video_key 重抽帧",
        },
      };

      lines.push(JSON.stringify(entry));
    }

    const content = lines.join("\n") + (lines.length > 0 ? "\n" : "");
    const filename = `golden_dataset_${new Date().toISOString().slice(0, 10)}.jsonl`;

    return new NextResponse(content, {
      headers: {
        "Content-Type": "application/jsonl; charset=utf-8",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "X-Export-Count": String(lines.length),
      },
    });
  } catch (error) {
    console.error("Dataset export error:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}
