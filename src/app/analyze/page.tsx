"use client";

import { useState, useEffect, useRef } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Brain,
  Play,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Send,
  ArrowLeft,
  Activity,
  Shield,
  FileText,
  Pencil,
  Star,
  Save,
} from "lucide-react";
import Link from "next/link";
import type { AiAnalysis } from "@/lib/types";
import { getEffectiveAnalysis, REVIEW_STATUS_LABELS } from "@/lib/analysis-utils";
import { getEntityId, isEntity } from "@/lib/api-result";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Horse {
  id: string;
  name: string;
  horse_number: string;
  breed: string;
}

interface Recording {
  id: string;
  horse_id: string;
  collection_type: string;
  is_ridden: boolean | null;
  is_pre_training: boolean | null;
  video_key: string | null;
  video_url: string | null;
  recorded_at: string;
  horses: Horse;
}

interface ChatMessage {
  id?: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at?: string;
}

interface ReviewForm {
  revised_suggestions: string;
  revised_gait_json: string;
  revised_injury_json: string;
  revised_assessment_json: string;
  review_notes: string;
}

const ANALYSIS_TYPES = [
  { value: "comprehensive", label: "综合分析", desc: "步态+伤病+训练建议" },
  { value: "gait", label: "步态分析", desc: "对称性、步幅、节奏" },
  { value: "injury", label: "伤病识别", desc: "跛行、代偿、疼痛迹象" },
];

export default function AnalyzePage() {
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [selectedRecordingId, setSelectedRecordingId] = useState<string>("");
  const [analysisType, setAnalysisType] = useState("comprehensive");
  const [analyses, setAnalyses] = useState<AiAnalysis[]>([]);
  const [selectedAnalysis, setSelectedAnalysis] = useState<AiAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [loading, setLoading] = useState(true);

  const [editMode, setEditMode] = useState(false);
  const [reviewSaving, setReviewSaving] = useState(false);
  const [goldenSaving, setGoldenSaving] = useState(false);
  const [goldenDialogOpen, setGoldenDialogOpen] = useState(false);
  const [goldenBy, setGoldenBy] = useState("");
  const [confirmOriginal, setConfirmOriginal] = useState(false);
  const [reviewForm, setReviewForm] = useState<ReviewForm>({
    revised_suggestions: "",
    revised_gait_json: "",
    revised_injury_json: "",
    revised_assessment_json: "",
    review_notes: "",
  });

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatStreaming, setChatStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchRecordings();
  }, []);

  useEffect(() => {
    if (selectedRecordingId) {
      fetchAnalyses();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRecordingId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const fetchRecordings = async () => {
    try {
      const res = await fetch("/api/recordings");
      const json = await res.json();
      if (json.data) {
        // Filter recordings that have videos
        const withVideo = json.data.filter((r: Recording) => r.video_key);
        setRecordings(withVideo);
        if (withVideo.length > 0 && !selectedRecordingId) {
          setSelectedRecordingId(withVideo[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchAnalyses = async (recordingId?: string) => {
    const id = recordingId || selectedRecordingId;
    if (!id) return;
    const res = await fetch(`/api/analyze?recording_id=${encodeURIComponent(id)}`);
    const json = await res.json();
    if (Array.isArray(json.data)) {
      setAnalyses(json.data);
      // Auto-select the latest completed analysis
      const latestCompleted = json.data.find((a: AiAnalysis) => a.status === "completed");
      if (latestCompleted) {
        setSelectedAnalysis(latestCompleted);
      } else {
        setSelectedAnalysis(null);
      }
    }
  };

  const startAnalysis = async () => {
    const recordingId = selectedRecordingId.trim();
    if (!recordingId || recordingId === "_none") {
      alert("请先选择一条带视频的录制记录");
      return;
    }
    setAnalyzing(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recording_id: recordingId,
          analysis_type: analysisType,
        }),
      });
      const json = await res.json();
      const analysisId = getEntityId(json.data);
      if (analysisId) {
        pollAnalysis(analysisId, recordingId);
      } else {
        alert(json.error || "创建分析失败");
        setAnalyzing(false);
      }
    } catch {
      alert("无法连接分析服务");
      setAnalyzing(false);
    }
  };

  const pollAnalysis = async (analysisId: string, recordingId: string) => {
    if (!analysisId) {
      setAnalyzing(false);
      return;
    }
    const maxAttempts = 120; // 10 minutes max
    let attempts = 0;
    const poll = async () => {
      attempts++;
      try {
        const res = await fetch(`/api/analyze/${encodeURIComponent(analysisId)}`);
        if (res.status === 404) {
          setAnalyzing(false);
          alert("分析记录不存在，已停止轮询");
          return;
        }
        const json = await res.json();
        if (isEntity(json.data)) {
          if (json.data.status === "completed") {
            setAnalyzing(false);
            fetchAnalyses(recordingId);
            return;
          } else if (json.data.status === "failed") {
            setAnalyzing(false);
            fetchAnalyses(recordingId);
            alert("分析失败：" + (String(json.data.error_message || "未知错误")));
            return;
          }
        }
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        } else {
          setAnalyzing(false);
          alert("分析超时，请稍后查看结果");
        }
      } catch {
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        } else {
          setAnalyzing(false);
        }
      }
    };
    poll();
  };

  const openEditMode = () => {
    if (!selectedAnalysis) return;
    const effective = getEffectiveAnalysis(selectedAnalysis);
    setReviewForm({
      revised_suggestions: effective.suggestions || "",
      revised_gait_json: effective.gait_analysis
        ? JSON.stringify(effective.gait_analysis, null, 2)
        : "",
      revised_injury_json: effective.injury_analysis
        ? JSON.stringify(effective.injury_analysis, null, 2)
        : "",
      revised_assessment_json: effective.overall_assessment
        ? JSON.stringify(effective.overall_assessment, null, 2)
        : "",
      review_notes: selectedAnalysis.review_notes || "",
    });
    setEditMode(true);
  };

  const saveReview = async () => {
    if (!selectedAnalysis) return;
    setReviewSaving(true);
    try {
      const payload: Record<string, unknown> = {
        review_notes: reviewForm.review_notes || null,
      };

      if (reviewForm.revised_suggestions.trim()) {
        payload.revised_suggestions = reviewForm.revised_suggestions;
      }
      if (reviewForm.revised_gait_json.trim()) {
        payload.revised_gait_analysis = JSON.parse(reviewForm.revised_gait_json);
      }
      if (reviewForm.revised_injury_json.trim()) {
        payload.revised_injury_analysis = JSON.parse(reviewForm.revised_injury_json);
      }
      if (reviewForm.revised_assessment_json.trim()) {
        payload.revised_overall_assessment = JSON.parse(reviewForm.revised_assessment_json);
      }

      const res = await fetch(`/api/analyze/${selectedAnalysis.id}/review`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "保存失败");
        return;
      }
      setEditMode(false);
      await fetchAnalyses();
      if (json.data) setSelectedAnalysis(json.data);
    } catch {
      alert("JSON 格式错误或保存失败");
    } finally {
      setReviewSaving(false);
    }
  };

  const markGolden = async () => {
    if (!selectedAnalysis || !goldenBy.trim()) return;
    setGoldenSaving(true);
    try {
      const res = await fetch(`/api/analyze/${selectedAnalysis.id}/golden`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          golden_by: goldenBy.trim(),
          confirm_original: confirmOriginal,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "标记失败");
        return;
      }
      setGoldenDialogOpen(false);
      setConfirmOriginal(false);
      await fetchAnalyses();
      if (json.data) setSelectedAnalysis(json.data);
    } finally {
      setGoldenSaving(false);
    }
  };

  const unmarkGolden = async () => {
    if (!selectedAnalysis) return;
    setGoldenSaving(true);
    try {
      const res = await fetch(`/api/analyze/${selectedAnalysis.id}/golden`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "取消失败");
        return;
      }
      await fetchAnalyses();
      if (json.data) setSelectedAnalysis(json.data);
    } finally {
      setGoldenSaving(false);
    }
  };

  const sendChatMessage = async () => {
    if (!chatInput.trim() || chatStreaming) return;
    const message = chatInput.trim();
    setChatInput("");
    setChatStreaming(true);

    const userMsg: ChatMessage = { role: "user", content: message };
    setChatMessages((prev) => [...prev, userMsg]);

    try {
      const res = await fetch("/api/analyze/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recording_id: selectedRecordingId,
          horse_id: selectedAnalysis ? undefined : undefined,
          message,
          conversation_id: conversationId,
        }),
      });

      if (!res.ok) {
        throw new Error("请求失败");
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("无响应流");

      const decoder = new TextDecoder();
      let assistantContent = "";
      const assistantMsg: ChatMessage = { role: "assistant", content: "" };
      setChatMessages((prev) => [...prev, assistantMsg]);

      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                assistantContent += data.content;
                setChatMessages((prev) => {
                  const updated = [...prev];
                  updated[updated.length - 1] = {
                    role: "assistant",
                    content: assistantContent,
                  };
                  return updated;
                });
              }
              if (data.conversation_id) {
                setConversationId(data.conversation_id);
              }
              if (data.error) {
                assistantContent += `\n\n错误：${data.error}`;
                setChatMessages((prev) => {
                  const updated = [...prev];
                  updated[updated.length - 1] = {
                    role: "assistant",
                    content: assistantContent,
                  };
                  return updated;
                });
              }
            } catch {
              // Ignore parse errors
            }
          }
        }
      }
    } catch {
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", content: "抱歉，生成回复时出现错误，请重试。" },
      ]);
    } finally {
      setChatStreaming(false);
    }
  };

  const getSeverityColor = (severity: string) => {
    if (severity?.includes("正常")) return "bg-green-100 text-green-800";
    if (severity?.includes("轻微")) return "bg-yellow-100 text-yellow-800";
    if (severity?.includes("中度")) return "bg-orange-100 text-orange-800";
    if (severity?.includes("显著")) return "bg-red-100 text-red-800";
    return "bg-gray-100 text-gray-800";
  };

  const getRiskColor = (risk: string) => {
    if (risk === "低") return "bg-green-100 text-green-800";
    if (risk === "中") return "bg-yellow-100 text-yellow-800";
    if (risk === "高") return "bg-red-100 text-red-800";
    return "bg-gray-100 text-gray-800";
  };

  const selectedRecording = recordings.find((r) => r.id === selectedRecordingId);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f9fa]">
        <AppSidebar />
        <main className="md:ml-56 pt-14 md:pt-0">
          <div className="p-4 md:p-6">加载中...</div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <AppSidebar />
      <main className="md:ml-56 pt-14 md:pt-0">
        <div className="p-4 md:p-6">
          {/* Header */}
          <div className="flex items-center gap-3 mb-6">
            <Brain className="h-6 w-6 text-[#1e3a5f]" />
            <div>
              <h1 className="text-xl font-semibold text-[#1e3a5f]">AI 视频分析</h1>
              <p className="text-sm text-gray-500">
                上传训练视频，AI 自动识别步态问题、伤病风险，并给出专业建议
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Selection & Analysis List */}
            <div className="space-y-4">
              {/* Recording Selection */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">选择录制视频</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Select value={selectedRecordingId} onValueChange={setSelectedRecordingId}>
                    <SelectTrigger>
                      <SelectValue placeholder="选择已上传视频的录制记录" />
                    </SelectTrigger>
                    <SelectContent>
                      {recordings.length === 0 ? (
                        <SelectItem value="_none" disabled>
                          暂无可分析的视频，请先上传
                        </SelectItem>
                      ) : (
                        recordings.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.horses?.name || "未知"} - {r.collection_type} (
                            {new Date(r.recorded_at).toLocaleDateString("zh-CN")})
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>

                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">分析类型</label>
                    <Select value={analysisType} onValueChange={setAnalysisType}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ANALYSIS_TYPES.map((t) => (
                          <SelectItem key={t.value} value={t.value}>
                            {t.label} - {t.desc}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <Button
                    onClick={startAnalysis}
                    disabled={!selectedRecordingId || analyzing}
                    className="w-full gap-2"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        分析中...
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        开始分析
                      </>
                    )}
                  </Button>

                  {selectedRecording && (
                    <div className="text-xs text-gray-500 space-y-1 pt-2 border-t">
                      <p>马匹: {selectedRecording.horses?.name}</p>
                      <p>采集: {selectedRecording.collection_type}</p>
                      <p>
                        骑乘: {selectedRecording.is_ridden ? "是" : "否"} |{" "}
                        {selectedRecording.is_pre_training ? "训练前" : "训练后"}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Analysis History */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">分析记录</CardTitle>
                </CardHeader>
                <CardContent>
                  {analyses.length === 0 ? (
                    <p className="text-sm text-gray-400 text-center py-4">
                      暂无分析记录
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {analyses.map((a) => (
                        <div
                          key={a.id}
                          className={`p-2.5 rounded-md border cursor-pointer text-sm transition-colors ${
                            selectedAnalysis?.id === a.id
                              ? "border-[#1e3a5f] bg-blue-50"
                              : "hover:bg-gray-50"
                          }`}
                          onClick={() => {
                            setSelectedAnalysis(a);
                            setEditMode(false);
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium">
                              {ANALYSIS_TYPES.find((t) => t.value === a.analysis_type)?.label || a.analysis_type}
                            </span>
                            <div className="flex items-center gap-1">
                              {a.is_golden && (
                                <Badge className="bg-amber-100 text-amber-800 text-xs">Golden</Badge>
                              )}
                              {a.review_status && a.review_status !== "pending" && (
                                <Badge variant="outline" className="text-xs">
                                  {REVIEW_STATUS_LABELS[a.review_status] || a.review_status}
                                </Badge>
                              )}
                              <Badge
                              variant="outline"
                              className={
                                a.status === "completed"
                                  ? "bg-green-50 text-green-700"
                                  : a.status === "processing"
                                  ? "bg-yellow-50 text-yellow-700"
                                  : a.status === "failed"
                                  ? "bg-red-50 text-red-700"
                                  : "bg-gray-50"
                              }
                            >
                              {a.status === "completed"
                                ? "已完成"
                                : a.status === "processing"
                                ? "分析中"
                                : a.status === "failed"
                                ? "失败"
                                : "等待中"}
                            </Badge>
                            </div>
                          </div>
                          <p className="text-xs text-gray-400 mt-1">
                            {new Date(a.created_at).toLocaleString("zh-CN")}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Center: Analysis Results */}
            <div className="lg:col-span-2 space-y-4">
              {analyzing && !selectedAnalysis && (
                <Card>
                  <CardContent className="py-16 text-center">
                    <Loader2 className="h-10 w-10 animate-spin text-[#1e3a5f] mx-auto mb-4" />
                    <p className="text-lg font-medium text-[#1e3a5f]">AI 正在分析视频</p>
                    <p className="text-sm text-gray-500 mt-1">
                      正在提取视频帧并进行步态分析、伤病识别，预计需要1-3分钟...
                    </p>
                  </CardContent>
                </Card>
              )}

              {selectedAnalysis?.status === "failed" && (
                <Card>
                  <CardContent className="py-8 text-center">
                    <XCircle className="h-10 w-10 text-red-500 mx-auto mb-4" />
                    <p className="text-lg font-medium text-red-600">分析失败</p>
                    <p className="text-sm text-gray-500 mt-1">
                      {selectedAnalysis.error_message || "未知错误，请重试"}
                    </p>
                    <Button onClick={startAnalysis} className="mt-4 gap-2" variant="outline">
                      重新分析
                    </Button>
                  </CardContent>
                </Card>
              )}

              {selectedAnalysis?.status === "completed" && (
                <>
                  {/* Review toolbar */}
                  <Card>
                    <CardContent className="p-4">
                      <div className="flex flex-wrap items-center gap-2 justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          {selectedAnalysis.is_golden ? (
                            <Badge className="bg-amber-100 text-amber-800 gap-1">
                              <Star className="h-3 w-3" /> Golden
                              {selectedAnalysis.golden_by && (
                                <span className="font-normal">· {selectedAnalysis.golden_by}</span>
                              )}
                            </Badge>
                          ) : null}
                          <Badge variant="outline">
                            {REVIEW_STATUS_LABELS[selectedAnalysis.review_status ?? "pending"] || "待评审"}
                          </Badge>
                          {(selectedAnalysis.revised_suggestions ||
                            selectedAnalysis.revised_gait_analysis) && (
                            <Badge variant="secondary">含修订内容</Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {!editMode ? (
                            <>
                              <Button size="sm" variant="outline" className="gap-1" onClick={openEditMode}>
                                <Pencil className="h-3.5 w-3.5" /> 修订报告
                              </Button>
                              {selectedAnalysis.is_golden ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={goldenSaving}
                                  onClick={unmarkGolden}
                                >
                                  取消 Golden
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  className="gap-1"
                                  onClick={() => setGoldenDialogOpen(true)}
                                >
                                  <Star className="h-3.5 w-3.5" /> 纳入训练集
                                </Button>
                              )}
                            </>
                          ) : (
                            <>
                              <Button size="sm" variant="outline" onClick={() => setEditMode(false)}>
                                取消
                              </Button>
                              <Button size="sm" className="gap-1" disabled={reviewSaving} onClick={saveReview}>
                                {reviewSaving ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Save className="h-3.5 w-3.5" />
                                )}
                                保存修订
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                      {editMode && (
                        <div className="mt-4 space-y-3 border-t pt-4">
                          <div>
                            <label className="text-xs text-gray-500 mb-1 block">详细建议 (Markdown)</label>
                            <Textarea
                              rows={6}
                              value={reviewForm.revised_suggestions}
                              onChange={(e) =>
                                setReviewForm({ ...reviewForm, revised_suggestions: e.target.value })
                              }
                            />
                          </div>
                          <div>
                            <label className="text-xs text-gray-500 mb-1 block">步态分析 JSON</label>
                            <Textarea
                              rows={4}
                              className="font-mono text-xs"
                              value={reviewForm.revised_gait_json}
                              onChange={(e) =>
                                setReviewForm({ ...reviewForm, revised_gait_json: e.target.value })
                              }
                            />
                          </div>
                          <div>
                            <label className="text-xs text-gray-500 mb-1 block">伤病分析 JSON</label>
                            <Textarea
                              rows={4}
                              className="font-mono text-xs"
                              value={reviewForm.revised_injury_json}
                              onChange={(e) =>
                                setReviewForm({ ...reviewForm, revised_injury_json: e.target.value })
                              }
                            />
                          </div>
                          <div>
                            <label className="text-xs text-gray-500 mb-1 block">整体评估 JSON</label>
                            <Textarea
                              rows={4}
                              className="font-mono text-xs"
                              value={reviewForm.revised_assessment_json}
                              onChange={(e) =>
                                setReviewForm({ ...reviewForm, revised_assessment_json: e.target.value })
                              }
                            />
                          </div>
                          <div>
                            <label className="text-xs text-gray-500 mb-1 block">评审备注</label>
                            <Textarea
                              rows={2}
                              value={reviewForm.review_notes}
                              onChange={(e) =>
                                setReviewForm({ ...reviewForm, review_notes: e.target.value })
                              }
                            />
                          </div>
                        </div>
                      )}
                      {selectedAnalysis.review_notes && !editMode && (
                        <p className="text-xs text-gray-500 mt-3 border-t pt-3">
                          评审备注：{selectedAnalysis.review_notes}
                        </p>
                      )}
                    </CardContent>
                  </Card>

                  {(() => {
                    const effective = getEffectiveAnalysis(selectedAnalysis);
                    return (
                      <>
                  {/* Overall Assessment */}
                  {effective.overall_assessment && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <FileText className="h-4 w-4 text-[#1e3a5f]" />
                          整体评估
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {(() => {
                          const assessment = effective.overall_assessment as Record<string, unknown>;
                          return (
                            <div className="space-y-3">
                              <div className="flex items-center gap-3">
                                <Badge className={getSeverityColor(assessment.severity as string || "")}>
                                  {assessment.severity as string || "未知"}
                                </Badge>
                                <span className="text-sm text-gray-500">
                                  置信度: {assessment.confidence_level as string || "未知"}
                                </span>
                              </div>
                              <p className="text-sm">{assessment.summary as string || ""}</p>
                              {Array.isArray(assessment.recommendations) && (
                                <div className="space-y-1">
                                  <span className="text-xs font-medium text-gray-500">核心建议:</span>
                                  {(assessment.recommendations as string[]).map((rec, i) => (
                                    <div key={i} className="flex items-start gap-2 text-sm">
                                      <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                                      <span>{rec}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </CardContent>
                    </Card>
                  )}

                  {/* Gait Analysis */}
                  {effective.gait_analysis && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Activity className="h-4 w-4 text-[#1e3a5f]" />
                          步态分析
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {(() => {
                          const gait = effective.gait_analysis as Record<string, unknown>;
                          return (
                            <div className="space-y-3">
                              <div className="flex items-center gap-4">
                                <div className="text-center">
                                  <div className="text-3xl font-bold text-[#1e3a5f]">
                                    {gait.symmetry_score as number || "-"}
                                  </div>
                                  <div className="text-xs text-gray-500">对称性评分</div>
                                </div>
                                <div className="flex-1 grid grid-cols-2 gap-2 text-sm">
                                  <div className="p-2 bg-gray-50 rounded">
                                    <span className="text-gray-500 text-xs">步态节奏</span>
                                    <p className="font-medium mt-0.5">{gait.stride_rhythm as string || "-"}</p>
                                  </div>
                                  <div className="p-2 bg-gray-50 rounded">
                                    <span className="text-gray-500 text-xs">左右对称性</span>
                                    <p className="font-medium mt-0.5">{gait.left_right_symmetry as string || "-"}</p>
                                  </div>
                                  <div className="p-2 bg-gray-50 rounded">
                                    <span className="text-gray-500 text-xs">头部运动</span>
                                    <p className="font-medium mt-0.5">{gait.head_bob as string || "-"}</p>
                                  </div>
                                  <div className="p-2 bg-gray-50 rounded">
                                    <span className="text-gray-500 text-xs">骨盆运动</span>
                                    <p className="font-medium mt-0.5">{gait.pelvic_movement as string || "-"}</p>
                                  </div>
                                </div>
                              </div>
                              <div className="p-2 bg-gray-50 rounded">
                                <span className="text-gray-500 text-xs">步幅一致性</span>
                                <p className="text-sm mt-0.5">{gait.stride_length_consistency as string || "-"}</p>
                              </div>
                              {Array.isArray(gait.abnormal_findings) && (gait.abnormal_findings as string[]).length > 0 && (
                                <div className="space-y-1">
                                  <span className="text-xs font-medium text-orange-600">异常发现:</span>
                                  {(gait.abnormal_findings as string[]).map((f, i) => (
                                    <div key={i} className="flex items-start gap-2 text-sm">
                                      <AlertTriangle className="h-4 w-4 text-orange-500 mt-0.5 shrink-0" />
                                      <span>{f}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </CardContent>
                    </Card>
                  )}

                  {/* Injury Analysis */}
                  {effective.injury_analysis && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Shield className="h-4 w-4 text-[#1e3a5f]" />
                          伤病风险分析
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {(() => {
                          const injury = effective.injury_analysis as Record<string, unknown>;
                          return (
                            <div className="space-y-3">
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-500">风险等级:</span>
                                <Badge className={getRiskColor(injury.risk_level as string || "")}>
                                  {injury.risk_level as string || "未知"}
                                </Badge>
                              </div>

                              {Array.isArray(injury.potential_issues) && (injury.potential_issues as Record<string, unknown>[]).length > 0 && (
                                <div className="space-y-2">
                                  <span className="text-xs font-medium text-gray-500">潜在问题:</span>
                                  {(injury.potential_issues as Record<string, unknown>[]).map((issue, i) => (
                                    <div key={i} className="p-3 border rounded-md space-y-1">
                                      <div className="flex items-center justify-between">
                                        <span className="font-medium text-sm">{issue.area as string}</span>
                                        <Badge variant="outline" className="text-xs">
                                          置信度: {issue.confidence as string}
                                        </Badge>
                                      </div>
                                      <p className="text-sm text-gray-600">{issue.description as string}</p>
                                      {Array.isArray(issue.indicators) && (
                                        <div className="flex flex-wrap gap-1">
                                          {(issue.indicators as string[]).map((ind, j) => (
                                            <Badge key={j} variant="secondary" className="text-xs">
                                              {ind}
                                            </Badge>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}

                              {Array.isArray(injury.lameness_indicators) && (injury.lameness_indicators as string[]).length > 0 && (
                                <div className="space-y-1">
                                  <span className="text-xs font-medium text-red-600">跛行指征:</span>
                                  {(injury.lameness_indicators as string[]).map((l, i) => (
                                    <div key={i} className="flex items-start gap-2 text-sm">
                                      <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                                      <span>{l}</span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {Array.isArray(injury.compensation_patterns) && (injury.compensation_patterns as string[]).length > 0 && (
                                <div className="space-y-1">
                                  <span className="text-xs font-medium text-amber-600">代偿运动模式:</span>
                                  {(injury.compensation_patterns as string[]).map((c, i) => (
                                    <div key={i} className="flex items-start gap-2 text-sm">
                                      <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                                      <span>{c}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </CardContent>
                    </Card>
                  )}

                  {/* Detailed Suggestions (Markdown) */}
                  {effective.suggestions && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <FileText className="h-4 w-4 text-[#1e3a5f]" />
                          详细分析与建议
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="prose prose-sm max-w-none text-sm">
                          {effective.suggestions.split("\n").map((line, i) => {
                            if (line.startsWith("## ")) {
                              return (
                                <h3 key={i} className="text-base font-semibold text-[#1e3a5f] mt-4 mb-2">
                                  {line.replace("## ", "")}
                                </h3>
                              );
                            }
                            if (line.startsWith("### ")) {
                              return (
                                <h4 key={i} className="text-sm font-semibold mt-3 mb-1">
                                  {line.replace("### ", "")}
                                </h4>
                              );
                            }
                            if (line.startsWith("- ")) {
                              return (
                                <div key={i} className="flex items-start gap-2 ml-2 my-0.5">
                                  <span className="text-[#1e3a5f] mt-0.5">•</span>
                                  <span>{line.replace("- ", "")}</span>
                                </div>
                              );
                            }
                            if (line.trim() === "") return <div key={i} className="h-2" />;
                            return <p key={i} className="my-1">{line}</p>;
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                    </>
                    );
                  })()}

                  {/* AI Chat */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-[#1e3a5f]" />
                        AI 顾问对话
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="border rounded-md h-64 overflow-y-auto p-3 space-y-3 mb-3 bg-gray-50">
                        {chatMessages.length === 0 ? (
                          <div className="text-center text-gray-400 text-sm py-8">
                            <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                            <p>可以向 AI 顾问提问关于这匹马的分析结果</p>
                            <p className="text-xs mt-1">例如：步态不对称可能是什么原因？应该如何调整训练？</p>
                          </div>
                        ) : (
                          chatMessages.map((msg, i) => (
                            <div
                              key={i}
                              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                            >
                              <div
                                className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                                  msg.role === "user"
                                    ? "bg-[#1e3a5f] text-white"
                                    : "bg-white border shadow-sm"
                                }`}
                              >
                                <p className="whitespace-pre-wrap">{msg.content}</p>
                              </div>
                            </div>
                          ))
                        )}
                        <div ref={chatEndRef} />
                      </div>
                      <div className="flex gap-2">
                        <Textarea
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="输入你的问题..."
                          className="resize-none"
                          rows={2}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              sendChatMessage();
                            }
                          }}
                        />
                        <Button
                          onClick={sendChatMessage}
                          disabled={!chatInput.trim() || chatStreaming}
                          className="shrink-0"
                          size="icon"
                        >
                          {chatStreaming ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Send className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}

              {!selectedAnalysis && !analyzing && (
                <Card>
                  <CardContent className="py-16 text-center">
                    <Brain className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                    <p className="text-lg font-medium text-gray-400">选择视频并开始分析</p>
                    <p className="text-sm text-gray-400 mt-1">
                      AI 将自动识别步态不对称、伤病风险，并给出专业建议
                    </p>
                    <div className="flex items-center justify-center gap-6 mt-6 text-sm text-gray-500">
                      <div className="flex items-center gap-2">
                        <Activity className="h-5 w-5 text-[#1e3a5f]" />
                        步态对称性分析
                      </div>
                      <div className="flex items-center gap-2">
                        <Shield className="h-5 w-5 text-[#1e3a5f]" />
                        伤病风险识别
                      </div>
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-5 w-5 text-[#1e3a5f]" />
                        AI 专业建议
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>

          <Dialog open={goldenDialogOpen} onOpenChange={setGoldenDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>纳入 Golden 训练集</DialogTitle>
                <DialogDescription>
                  标记后该分析可被导出为 JSONL，用于后续模型微调。请确认内容已经过评审。
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2">
                <div>
                  <label className="text-sm text-gray-500 mb-1 block">评审员姓名</label>
                  <Input
                    value={goldenBy}
                    onChange={(e) => setGoldenBy(e.target.value)}
                    placeholder="请输入您的姓名"
                  />
                </div>
                {selectedAnalysis?.review_status === "pending" && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={confirmOriginal}
                      onChange={(e) => setConfirmOriginal(e.target.checked)}
                    />
                    确认 AI 原稿无误，无需修订
                  </label>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setGoldenDialogOpen(false)}>
                  取消
                </Button>
                <Button disabled={goldenSaving || !goldenBy.trim()} onClick={markGolden}>
                  {goldenSaving ? "保存中..." : "确认纳入"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </main>
    </div>
  );
}
