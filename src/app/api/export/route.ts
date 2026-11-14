import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import * as XLSX from "xlsx";
import { getDb } from "@/storage/database/db";
import { horses, recordings, scores } from "@/storage/database/shared/schema";
import { listRecordings } from "@/storage/database/repo/recordings";
import { serializeRows } from "@/storage/database/serialize";


type ScoreRow = Record<string, unknown> | null;
type HorseRow = Record<string, unknown> | null;

function getScore(r: Record<string, unknown>): ScoreRow {
  const scores = r.scores;
  if (Array.isArray(scores) && scores.length > 0) return scores[0];
  if (scores && typeof scores === "object") return scores as ScoreRow;
  return null;
}

function getHorse(r: Record<string, unknown>): HorseRow {
  const h = r.horses;
  if (h && typeof h === "object") return h as HorseRow;
  return null;
}

function buildRecordingRows(recordings: Record<string, unknown>[]) {
  return (recordings || []).map((r) => {
    const score = getScore(r);
    const horse = getHorse(r);
    return {
      horseName: horse?.name || "",
      horseNumber: horse?.horse_number || "",
      recordedAt: r.recorded_at ? new Date(r.recorded_at as string).toLocaleString("zh-CN") : "",
      collectionType: r.collection_type || "",
      isRidden: r.is_ridden === true ? "骑乘" : r.is_ridden === false ? "非骑乘" : "",
      isPreTraining: r.is_pre_training === true ? "训练前" : r.is_pre_training === false ? "训练后" : "",
      groundType: r.ground_type || "",
      groundCondition: r.ground_condition || "",
      rider: r.rider || "",
      trainingContent: r.training_content || "",
      hasAnomaly: r.has_anomaly === true ? "是" : "",
      hasIntervention: r.has_intervention === true ? "是" : "",
      collector: r.collector || "",
      notes: (r.notes as string || "").replace(/[\n\r]/g, " "),
      gaitScore: score?.gait_score ?? "",
      fatigueScore: score?.fatigue_score ?? "",
      trainingScore: score?.training_score ?? "",
      videoQualityScore: score?.video_quality_score ?? "",
      needsReview: score?.needs_review === true ? "是" : "",
      reviewer: score?.reviewer || "",
      reviewNotes: ((score?.review_notes as string) || "").replace(/[\n\r]/g, " "),
    };
  });
}

export async function GET(request: NextRequest) {
  try {
  const db = getDb();
  const { searchParams } = new URL(request.url);
  const horseId = searchParams.get("horse_id");
  const format = searchParams.get("format") || "csv";

  const horseConditions = [eq(horses.is_active, true)];
  if (horseId && horseId !== "all") {
    horseConditions.push(eq(horses.id, horseId));
  }
  const horseRows = await db
    .select()
    .from(horses)
    .where(and(...horseConditions));
  const horsesData = serializeRows(horseRows as unknown as Record<string, unknown>[]);

  const recordingsData = await listRecordings({
    horseId: horseId && horseId !== "all" ? horseId : null,
  });
  // listRecordings orders desc; export expects asc
  recordingsData.sort((a, b) =>
    String(a.recorded_at).localeCompare(String(b.recorded_at))
  );

  const scoreRows = await db.select().from(scores).orderBy(desc(scores.created_at));
  const recIds = scoreRows.map((s) => s.recording_id);
  const recForScores =
    recIds.length > 0
      ? await db.select().from(recordings).where(inArray(recordings.id, recIds))
      : [];
  const horseIds = [...new Set(recForScores.map((r) => r.horse_id))];
  const horsesForScores =
    horseIds.length > 0
      ? await db.select().from(horses).where(inArray(horses.id, horseIds))
      : [];
  const horseMap = new Map(horsesForScores.map((h) => [h.id, h]));
  const recMap = new Map(recForScores.map((r) => [r.id, r]));

  let scoresData = scoreRows.map((s) => {
    const rec = recMap.get(s.recording_id);
    const horse = rec ? horseMap.get(rec.horse_id) : undefined;
    return {
      ...s,
      recordings: rec
        ? {
            id: rec.id,
            recorded_at: rec.recorded_at,
            collection_type: rec.collection_type,
            horse_id: rec.horse_id,
            horses: horse
              ? { name: horse.name, horse_number: horse.horse_number }
              : null,
          }
        : null,
    };
  });
  if (horseId && horseId !== "all") {
    scoresData = scoresData.filter((s) => s.recordings?.horse_id === horseId);
  }

  const horses = horsesData;
  const recordings = recordingsData;

  // ── CSV ──
  if (format === "csv") {
    const headers = [
      "马匹名称", "马匹编号", "采集时间", "采集类型", "是否骑乘", "训练前/后",
      "地面类型", "地面状况", "骑手", "训练内容", "是否有异常", "是否有干预",
      "采集人", "备注", "步态评分", "疲劳评分", "训练评分", "视频质量评分",
      "是否需复查", "评审人", "评审备注"
    ];

    const rows = buildRecordingRows(recordings || []).map((r) =>
      Object.values(r).map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
    );

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const BOM = "\uFEFF";
    return new NextResponse(BOM + csvContent, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`马匹数据导出_${new Date().toISOString().slice(0, 10)}.csv`)}`,
      },
    });
  }

  // ── XLSX (real Excel file) ──
  if (format === "xlsx") {
    const wb = XLSX.utils.book_new();

    // Sheet 1: 马匹信息
    const horseHeaders = ["马匹编号", "马匹名称", "品种", "年龄", "性别", "项目类型", "训练等级", "教练", "马房", "伤病备注"];
    const horseRows = (horses || []).map((h: Record<string, unknown>) => [
      h.horse_number, h.name, h.breed || "", h.age || "", h.gender || "",
      h.discipline || "", h.training_level || "", h.coach || "",
      h.stable || "", h.medical_notes || "",
    ]);
    const ws1 = XLSX.utils.aoa_to_sheet([horseHeaders, ...horseRows]);
    // Set column widths
    ws1["!cols"] = horseHeaders.map(() => ({ wch: 14 }));
    XLSX.utils.book_append_sheet(wb, ws1, "马匹信息");

    // Sheet 2: 采集记录
    const recHeaders = [
      "马匹名称", "马匹编号", "采集时间", "采集类型", "是否骑乘", "训练前/后",
      "地面类型", "地面状况", "骑手", "训练内容", "是否有异常", "是否有干预",
      "采集人", "备注",
    ];
    const recRows = buildRecordingRows(recordings || []).map((r) => [
      r.horseName, r.horseNumber, r.recordedAt, r.collectionType, r.isRidden,
      r.isPreTraining, r.groundType, r.groundCondition, r.rider, r.trainingContent,
      r.hasAnomaly, r.hasIntervention, r.collector, r.notes,
    ]);
    const ws2 = XLSX.utils.aoa_to_sheet([recHeaders, ...recRows]);
    ws2["!cols"] = recHeaders.map(() => ({ wch: 16 }));
    XLSX.utils.book_append_sheet(wb, ws2, "采集记录");

    // Sheet 3: 评分数据
    const scoreHeaders = [
      "马匹名称", "马匹编号", "采集时间", "采集类型", "步态评分", "疲劳评分",
      "训练评分", "视频质量评分", "是否需复查", "评审人", "评审备注",
    ];
    const scoreRows = (scoresData || []).map((s: Record<string, unknown>) => {
      const rec = s.recordings as Record<string, unknown> | null;
      const horse = rec?.horses as Record<string, unknown> | null;
      return [
        horse?.name || "", horse?.horse_number || "",
        rec?.recorded_at ? new Date(rec.recorded_at as string).toLocaleString("zh-CN") : "",
        rec?.collection_type || "",
        s.gait_score ?? "", s.fatigue_score ?? "", s.training_score ?? "",
        s.video_quality_score ?? "", s.needs_review === true ? "是" : "",
        s.reviewer || "", (s.review_notes as string || "").replace(/[\n\r]/g, " "),
      ];
    });
    const ws3 = XLSX.utils.aoa_to_sheet([scoreHeaders, ...scoreRows]);
    ws3["!cols"] = scoreHeaders.map(() => ({ wch: 14 }));
    XLSX.utils.book_append_sheet(wb, ws3, "评分数据");

    // Generate buffer
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    return new NextResponse(buf, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`马匹数据导出_${new Date().toISOString().slice(0, 10)}.xlsx`)}`,
      },
    });
  }

  // ── PDF 简报 ──
  if (format === "pdf") {
    const targetHorse = (horses && horses.length > 0 ? horses[0] : null) as Record<string, unknown> | null;
    const horseName = targetHorse?.name as string || "全部马匹";
    const horseNumber = targetHorse?.horse_number as string || "-";
    const breed = targetHorse?.breed as string || "-";
    const age = targetHorse?.age ?? "-";
    const discipline = targetHorse?.discipline as string || "-";

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

    // Since jsPDF doesn't natively support Chinese fonts well,
    // we'll use a clean English layout with Chinese content where possible
    // For reliable Chinese PDF, we use the built-in Helvetica and accept 
    // that CJK characters will be missing - so we create an HTML-based approach instead

    // Actually, let's generate a proper HTML that can be printed to PDF via the browser
    // This is more reliable for CJK content
    const summaryHtml = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>马匹数据简报</title>
<style>
@page{margin:20mm}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;padding:0;margin:0;color:#1a1a1a;font-size:13px;line-height:1.6}
.header{background:#1e3a5f;color:#fff;padding:30px 40px;margin:-20mm -20mm 0 -20mm}
.header h1{margin:0;font-size:24px;font-weight:600}
.header p{margin:8px 0 0;opacity:0.8;font-size:13px}
.content{padding:20px 0}
.stats{display:flex;gap:16px;margin:24px 0}
.stat-card{background:#f8f9fa;border:1px solid #e5e7eb;border-radius:8px;padding:16px 20px;flex:1;text-align:center}
.stat-label{font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px}
.stat-value{font-size:28px;font-weight:700;color:#1e3a5f;margin-top:4px}
.section{margin:28px 0}
.section h2{font-size:16px;color:#1e3a5f;border-bottom:2px solid #e5e7eb;padding-bottom:8px;margin:0 0 16px}
table{width:100%;border-collapse:collapse;font-size:12px}
th{background:#f0f2f5;font-weight:600;text-align:left;padding:10px 12px;border:1px solid #e5e7eb;white-space:nowrap}
td{padding:10px 12px;border:1px solid #e5e7eb}
tr:nth-child(even){background:#fafbfc}
.horse-info{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0}
.horse-info-item{padding:8px 0}
.horse-info-label{font-size:11px;color:#6b7280}
.horse-info-value{font-size:14px;font-weight:500}
.footer{margin-top:40px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;text-align:center}
</style></head>
<body>
<div class="header">
  <h1>马匹数据简报</h1>
  <p>生成日期: ${new Date().toLocaleDateString("zh-CN")} ${new Date().toLocaleTimeString("zh-CN")}</p>
</div>
<div class="content">
  <div class="horse-info">
    <div class="horse-info-item"><div class="horse-info-label">马匹名称</div><div class="horse-info-value">${horseName}</div></div>
    <div class="horse-info-item"><div class="horse-info-label">马匹编号</div><div class="horse-info-value">${horseNumber}</div></div>
    <div class="horse-info-item"><div class="horse-info-label">品种</div><div class="horse-info-value">${breed}</div></div>
    <div class="horse-info-item"><div class="horse-info-label">年龄</div><div class="horse-info-value">${age}</div></div>
    <div class="horse-info-item"><div class="horse-info-label">项目类型</div><div class="horse-info-value">${discipline}</div></div>
    <div class="horse-info-item"><div class="horse-info-label">总采集次数</div><div class="horse-info-value">${recordings?.length || 0}</div></div>
  </div>

  <div class="stats">
    <div class="stat-card"><div class="stat-label">总采集</div><div class="stat-value">${recordings?.length || 0}</div></div>
    <div class="stat-card"><div class="stat-label">异常记录</div><div class="stat-value">${(recordings || []).filter((r: Record<string, unknown>) => r.has_anomaly === true).length}</div></div>
    <div class="stat-card"><div class="stat-label">干预记录</div><div class="stat-value">${(recordings || []).filter((r: Record<string, unknown>) => r.has_intervention === true).length}</div></div>
    <div class="stat-card"><div class="stat-label">已评分</div><div class="stat-value">${(scoresData || []).length}</div></div>
  </div>

  ${recordings && recordings.length > 0 ? `
  <div class="section">
    <h2>采集记录</h2>
    <table>
      <thead><tr><th>日期</th><th>采集类型</th><th>骑乘</th><th>地面</th><th>异常</th><th>步态</th><th>疲劳</th><th>训练</th></tr></thead>
      <tbody>${recordings.map((r: Record<string, unknown>) => {
        const score = getScore(r);
        return `<tr>
          <td>${r.recorded_at ? new Date(r.recorded_at as string).toLocaleDateString("zh-CN") : "-"}</td>
          <td>${r.collection_type || "-"}</td>
          <td>${r.is_ridden === true ? "骑乘" : r.is_ridden === false ? "非骑乘" : "-"}</td>
          <td>${r.ground_type || "-"}</td>
          <td>${r.has_anomaly === true ? "⚠ 异常" : "-"}</td>
          <td>${score?.gait_score ?? "-"}</td>
          <td>${score?.fatigue_score ?? "-"}</td>
          <td>${score?.training_score ?? "-"}</td>
        </tr>`;
      }).join("")}</tbody>
    </table>
  </div>` : '<div class="section"><h2>采集记录</h2><p style="color:#9ca3af">暂无采集记录</p></div>'}

  ${scoresData && scoresData.length > 0 ? `
  <div class="section">
    <h2>评分详情</h2>
    <table>
      <thead><tr><th>日期</th><th>步态</th><th>疲劳</th><th>训练</th><th>视频质量</th><th>需复查</th><th>评审人</th></tr></thead>
      <tbody>${scoresData.map((s: Record<string, unknown>) => {
        const rec = s.recordings as Record<string, unknown> | null;
        return `<tr>
          <td>${rec?.recorded_at ? new Date(rec.recorded_at as string).toLocaleDateString("zh-CN") : "-"}</td>
          <td>${s.gait_score ?? "-"}</td>
          <td>${s.fatigue_score ?? "-"}</td>
          <td>${s.training_score ?? "-"}</td>
          <td>${s.video_quality_score ?? "-"}</td>
          <td>${s.needs_review === true ? "是" : "-"}</td>
          <td>${s.reviewer || "-"}</td>
        </tr>`;
      }).join("")}</tbody>
    </table>
  </div>` : ''}
</div>
<div class="footer">马匹运动数据采集与管理平台 — 自动生成简报</div>
</body></html>`;

    return new NextResponse(summaryHtml, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(`${horseName}_简报.html`)}`,
      },
    });
  }

  return NextResponse.json({ horses, recordings });
  } catch (error) {
    const message = error instanceof Error ? error.message : "服务器错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
