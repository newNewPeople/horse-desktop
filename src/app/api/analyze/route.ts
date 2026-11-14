import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/storage/database/db";
import { aiAnalyses } from "@/storage/database/shared/schema";
import { getRecordingForAnalyze } from "@/storage/database/repo/recordings";
import { serializeRow, serializeRows } from "@/storage/database/serialize";

interface RecordingContext {
  collection_type?: string | null;
  is_ridden?: boolean | null;
  is_pre_training?: boolean | null;
  ground_type?: string | null;
  ground_condition?: string | null;
  training_content?: string | null;
  notes?: string | null;
}

interface HorseContext {
  name?: string | null;
  horse_number?: string | null;
  breed?: string | null;
  discipline?: string | null;
}

async function markAnalysisFailed(analysisId: string, error_message: string) {
  const db = getDb();
  await db
    .update(aiAnalyses)
    .set({ status: "failed", error_message })
    .where(eq(aiAnalyses.id, analysisId));
}

async function dispatchToPythonWorker(
  analysisId: string,
  recordingId: string,
  analysisType: string,
  videoKey: string,
  recording: Record<string, unknown>,
  horse: Record<string, unknown> | null
): Promise<void> {
  const pythonUrl = process.env.PYTHON_SERVICE_URL;
  const token = process.env.INTERNAL_SERVICE_TOKEN;

  if (!pythonUrl) {
    await markAnalysisFailed(analysisId, "PYTHON_SERVICE_URL 未配置");
    return;
  }

  const recordingContext: RecordingContext = {
    collection_type: recording.collection_type as string | null,
    is_ridden: recording.is_ridden as boolean | null,
    is_pre_training: recording.is_pre_training as boolean | null,
    ground_type: recording.ground_type as string | null,
    ground_condition: recording.ground_condition as string | null,
    training_content: recording.training_content as string | null,
    notes: recording.notes as string | null,
  };

  const horseContext: HorseContext | null = horse
    ? {
        name: horse.name as string | null,
        horse_number: horse.horse_number as string | null,
        breed: horse.breed as string | null,
        discipline: horse.discipline as string | null,
      }
    : null;

  try {
    const res = await fetch(`${pythonUrl.replace(/\/$/, "")}/v1/tasks/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        analysis_id: analysisId,
        recording_id: recordingId,
        analysis_type: analysisType,
        video_key: videoKey,
        recording: recordingContext,
        horse: horseContext,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      await markAnalysisFailed(
        analysisId,
        `分析服务拒绝任务 (${res.status}): ${errText.slice(0, 200)}`
      );
    }
  } catch (err) {
    console.error("[Analyze] Python worker dispatch error:", err);
    await markAnalysisFailed(analysisId, "无法连接分析服务");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { recording_id, analysis_type = "comprehensive" } = await request.json();

    if (!recording_id) {
      return NextResponse.json({ error: "缺少 recording_id" }, { status: 400 });
    }

    const recording = await getRecordingForAnalyze(recording_id);
    if (!recording) {
      return NextResponse.json({ error: "未找到录制记录" }, { status: 404 });
    }

    if (!recording.video_key) {
      return NextResponse.json({ error: "该记录没有关联视频，请先上传视频" }, { status: 400 });
    }

    if (!process.env.PYTHON_SERVICE_URL) {
      return NextResponse.json(
        { error: "分析服务未配置 (PYTHON_SERVICE_URL)" },
        { status: 503 }
      );
    }

    const db = getDb();
    const existing = await db
      .select({ id: aiAnalyses.id, status: aiAnalyses.status })
      .from(aiAnalyses)
      .where(
        and(
          eq(aiAnalyses.recording_id, recording_id),
          eq(aiAnalyses.analysis_type, analysis_type),
          inArray(aiAnalyses.status, ["pending", "processing"])
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        {
          error: "该视频已有正在进行的分析任务",
          analysis_id: existing[0].id,
        },
        { status: 409 }
      );
    }

    const [analysis] = await db
      .insert(aiAnalyses)
      .values({
        recording_id,
        analysis_type,
        status: "processing",
      })
      .returning();

    const horse = recording.horses as Record<string, unknown> | null;
    dispatchToPythonWorker(
      analysis.id,
      recording_id,
      analysis_type,
      recording.video_key as string,
      recording,
      horse
    ).catch(console.error);

    return NextResponse.json({
      data: serializeRow(analysis as unknown as Record<string, unknown>),
      message: "分析任务已创建，请稍后查看结果",
    });
  } catch (error) {
    console.error("Analysis creation error:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const recording_id = searchParams.get("recording_id");

    if (!recording_id) {
      // Soft probe: null (not []) so clients won't treat it as a create/list success entity
      return NextResponse.json({ data: null });
    }

    const db = getDb();
    const data = await db
      .select()
      .from(aiAnalyses)
      .where(eq(aiAnalyses.recording_id, recording_id))
      .orderBy(desc(aiAnalyses.created_at));

    return NextResponse.json({
      data: serializeRows(data as unknown as Record<string, unknown>[]),
    });
  } catch (error) {
    console.error("Fetch analyses error:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}
