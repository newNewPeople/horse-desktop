import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { HeaderUtils } from "coze-coding-dev-sdk";
import type { Message } from "coze-coding-dev-sdk";
import { createLLMClient } from "@/lib/llm-settings";
import { getDb } from "@/storage/database/db";
import { aiAnalyses, aiConversations, aiMessages } from "@/storage/database/shared/schema";
import { getRecordingForChat } from "@/storage/database/repo/recordings";
import { serializeRows } from "@/storage/database/serialize";

export async function POST(request: NextRequest) {
  try {
    const { recording_id, horse_id, message, conversation_id } = await request.json();

    if (!message) {
      return NextResponse.json({ error: "缺少消息内容" }, { status: 400 });
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const db = getDb();

    let convId = conversation_id as string | undefined;
    if (!convId) {
      const [conv] = await db
        .insert(aiConversations)
        .values({
          horse_id: horse_id || null,
          recording_id: recording_id || null,
        })
        .returning();
      if (!conv) {
        return NextResponse.json({ error: "创建对话失败" }, { status: 500 });
      }
      convId = conv.id;
    }

    await db.insert(aiMessages).values({
      conversation_id: convId,
      role: "user",
      content: message,
    });

    let contextInfo = "";
    if (recording_id) {
      const recording = await getRecordingForChat(recording_id);
      if (recording) {
        const horse = recording.horses as Record<string, unknown> | null;
        contextInfo += `当前马匹：${horse?.name || "未知"}（编号：${horse?.horse_number || "未知"}，品种：${horse?.breed || "未知"}，项目：${horse?.discipline || "未知"}）\n`;
        contextInfo += `采集类型：${recording.collection_type}，是否骑乘：${recording.is_ridden ? "是" : "否"}，地面：${recording.ground_type} ${recording.ground_condition}\n`;

        const latestCompleted = (
          await db
            .select()
            .from(aiAnalyses)
            .where(eq(aiAnalyses.recording_id, recording_id))
            .orderBy(desc(aiAnalyses.created_at))
            .limit(10)
        ).find((a) => a.status === "completed");

        if (latestCompleted) {
          const analysis = latestCompleted;
          contextInfo += `\n已有的AI分析结果：\n`;
          if (analysis.gait_analysis) {
            contextInfo += `步态分析：${JSON.stringify(analysis.gait_analysis)}\n`;
          }
          if (analysis.injury_analysis) {
            contextInfo += `伤病分析：${JSON.stringify(analysis.injury_analysis)}\n`;
          }
          if (analysis.overall_assessment) {
            contextInfo += `整体评估：${JSON.stringify(analysis.overall_assessment)}\n`;
          }
          if (analysis.suggestions) {
            contextInfo += `之前建议摘要：${analysis.suggestions.substring(0, 500)}\n`;
          }
        }
      }
    }

    const history = await db
      .select({ role: aiMessages.role, content: aiMessages.content })
      .from(aiMessages)
      .where(eq(aiMessages.conversation_id, convId))
      .orderBy(asc(aiMessages.created_at))
      .limit(20);

    const systemPrompt = `你是一位专业的马匹运动分析顾问，具备马术运动医学、步态分析、训练科学和马匹护理的专业知识。你的职责是：
1. 基于已有的视频分析结果和用户的问题，提供专业的建议和解读
2. 帮助用户理解步态分析数据背后的含义
3. 给出训练调整、康复护理方面的具体建议
4. 在必要时建议用户咨询兽医进行进一步检查

重要原则：
- 基于客观数据和观察进行分析，不做超出证据的推断
- 明确区分"可以确定的发现"和"需要进一步检查的疑点"
- 对于疑似伤病，始终建议由专业兽医进行确诊
- 提供可操作的具体建议，而非笼统的指导

${contextInfo ? `\n当前上下文信息：\n${contextInfo}` : ""}`;

    const llmMessages: Message[] = [{ role: "system", content: systemPrompt }];

    for (const msg of history) {
      llmMessages.push({
        role: msg.role as "system" | "user" | "assistant",
        content: msg.content,
      });
    }

    const { client, settings: llmSettings } = await createLLMClient(customHeaders);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        let fullResponse = "";
        try {
          const llmStream = client.stream(llmMessages, {
            model: llmSettings.model,
            thinking: llmSettings.provider === "doubao" ? "enabled" : undefined,
            temperature: llmSettings.temperature,
          });

          for await (const chunk of llmStream) {
            if (chunk.content) {
              const text = chunk.content.toString();
              fullResponse += text;
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ content: text, conversation_id: convId })}\n\n`
                )
              );
            }
          }

          await getDb().insert(aiMessages).values({
            conversation_id: convId!,
            role: "assistant",
            content: fullResponse,
          });

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ done: true, conversation_id: convId })}\n\n`
            )
          );
          controller.close();
        } catch (error) {
          console.error("Chat stream error:", error);
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: "生成回复时出错" })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const conversation_id = searchParams.get("conversation_id");
    const recording_id = searchParams.get("recording_id");

    if (!conversation_id && !recording_id) {
      return NextResponse.json({ error: "缺少参数" }, { status: 400 });
    }

    const db = getDb();
    let convId = conversation_id;

    if (!convId && recording_id) {
      const convs = await db
        .select({ id: aiConversations.id })
        .from(aiConversations)
        .where(eq(aiConversations.recording_id, recording_id))
        .orderBy(desc(aiConversations.created_at))
        .limit(1);
      convId = convs[0]?.id ?? null;
    }

    if (!convId) {
      return NextResponse.json({ data: { messages: [], conversation_id: null } });
    }

    const messages = await db
      .select({
        id: aiMessages.id,
        role: aiMessages.role,
        content: aiMessages.content,
        created_at: aiMessages.created_at,
      })
      .from(aiMessages)
      .where(eq(aiMessages.conversation_id, convId))
      .orderBy(asc(aiMessages.created_at));

    return NextResponse.json({
      data: {
        messages: serializeRows(messages as unknown as Record<string, unknown>[]),
        conversation_id: convId,
      },
    });
  } catch (error) {
    console.error("Fetch chat error:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}
