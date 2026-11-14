"use client";

import { useState, useEffect, useRef, use } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft,
  Play,
  Pause,
  Camera,
  SkipBack,
  SkipForward,
  Download,
  Star,
  Loader2,
  Brain,
  Activity,
  Shield,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  Send,
  FileText,
} from "lucide-react";
import Link from "next/link";
import type { Recording, Tag, Screenshot } from "@/lib/types";
import { COLLECTION_TYPES, USER_ROLES } from "@/lib/types";
import { getEntityId, isEntity } from "@/lib/api-result";

export default function RecordingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [screenshots, setScreenshots] = useState<Screenshot[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [screenshotting, setScreenshotting] = useState(false);
  const [scoreSubmitted, setScoreSubmitted] = useState(false);

  // AI Analysis state
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<{
    overall_assessment?: { severity?: string; summary?: string; recommendations?: string[] } | null;
    gait_analysis?: { symmetry_score?: number; abnormal_findings?: string[] } | null;
    injury_analysis?: { risk_level?: string; potential_issues?: Array<{ area?: string; description?: string }> } | null;
    suggestions?: string | null;
  } | null>(null);
  const [chatMessages, setChatMessages] = useState<Array<{ role: string; content: string }>>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatStreaming, setChatStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Score form
  const [scoreForm, setScoreForm] = useState({
    gait_score: "",
    fatigue_score: "",
    training_score: "",
    video_quality_score: "",
    needs_review: false,
    reviewer: "",
    reviewer_role: "",
    review_notes: "",
  });

  useEffect(() => {
    fetch(`/api/recordings/${id}`).then((r) => r.json()).then((json) => {
      if (json.data) {
        setRecording(json.data);
        setVideoUrl(json.data.video_url || null);
      }
    });
    fetch(`/api/screenshots?recording_id=${id}`).then((r) => r.json()).then((json) => {
      if (json.data) setScreenshots(json.data);
    });
    fetch("/api/tags").then((r) => r.json()).then((json) => {
      if (json.data) setTags(json.data);
    });
    // Fetch AI analysis
    fetch(`/api/analyze?recording_id=${id}`).then((r) => r.json()).then((json) => {
      if (Array.isArray(json.data)) {
        const latestCompleted = json.data.find((a: Record<string, unknown>) => a.status === "completed");
        if (latestCompleted) setAiAnalysis(latestCompleted);
      }
    });
  }, [id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const handleScreenshot = async () => {
    const video = videoRef.current;
    if (!video) return;

    setScreenshotting(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(video, 0, 0);
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.9));

      const formData = new FormData();
      formData.append("file", blob, `screenshot_${Date.now()}.jpg`);
      formData.append("type", "screenshots");
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
      const uploadJson = await uploadRes.json();

      if (uploadJson.key) {
        await fetch("/api/screenshots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recording_id: id,
            image_key: uploadJson.key,
            timestamp_seconds: currentTime.toFixed(2),
          }),
        });
        // Refresh screenshots
        const res = await fetch(`/api/screenshots?recording_id=${id}`);
        const json = await res.json();
        if (json.data) setScreenshots(json.data);
      }
    } finally {
      setScreenshotting(false);
    }
  };

  const handleSubmitScore = async () => {
    const res = await fetch("/api/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recording_id: id,
        ...scoreForm,
        gait_score: scoreForm.gait_score ? parseInt(scoreForm.gait_score) : null,
        fatigue_score: scoreForm.fatigue_score ? parseInt(scoreForm.fatigue_score) : null,
        training_score: scoreForm.training_score ? parseInt(scoreForm.training_score) : null,
        video_quality_score: scoreForm.video_quality_score ? parseInt(scoreForm.video_quality_score) : null,
      }),
    });
    const json = await res.json();
    if (json.data) {
      setScoreSubmitted(true);
      // Refresh recording
      const recRes = await fetch(`/api/recordings/${id}`);
      const recJson = await recRes.json();
      if (recJson.data) setRecording(recJson.data);
    }
  };

  const collectionTypeLabel = (v: string) =>
    COLLECTION_TYPES.find((c) => c.value === v)?.label || v;

  const startAiAnalysis = async (type: string = "comprehensive") => {
    setAiAnalyzing(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recording_id: id, analysis_type: type }),
      });
      const json = await res.json();
      const pollId = getEntityId(json.data);
      if (!pollId) {
        alert(json.error || "创建分析失败");
        setAiAnalyzing(false);
        return;
      }

      const poll = async (attempts: number) => {
        if (attempts > 120) {
          setAiAnalyzing(false);
          return;
        }
        const r = await fetch(`/api/analyze/${encodeURIComponent(pollId)}`);
        if (r.status === 404) {
          setAiAnalyzing(false);
          alert("分析记录不存在，已停止轮询");
          return;
        }
        let j: { data?: Record<string, unknown>; error?: string };
        try {
          j = await r.json();
        } catch {
          setAiAnalyzing(false);
          return;
        }
        if (isEntity(j.data) && j.data.status === "completed") {
          setAiAnalysis(j.data as NonNullable<typeof aiAnalysis>);
          setAiAnalyzing(false);
        } else if (isEntity(j.data) && j.data.status === "failed") {
          setAiAnalyzing(false);
          alert("分析失败：" + (String(j.data.error_message || "未知错误")));
        } else {
          setTimeout(() => poll(attempts + 1), 5000);
        }
      };
      poll(0);
    } catch {
      setAiAnalyzing(false);
    }
  };

  const sendChatMessage = async () => {
    if (!chatInput.trim() || chatStreaming) return;
    const message = chatInput.trim();
    setChatInput("");
    setChatStreaming(true);
    setChatMessages((prev) => [...prev, { role: "user", content: message }]);

    try {
      const res = await fetch("/api/analyze/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recording_id: id, message, conversation_id: conversationId }),
      });
      const reader = res.body?.getReader();
      if (!reader) throw new Error("无响应流");
      const decoder = new TextDecoder();
      let assistantContent = "";
      setChatMessages((prev) => [...prev, { role: "assistant", content: "" }]);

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
                  updated[updated.length - 1] = { role: "assistant", content: assistantContent };
                  return updated;
                });
              }
              if (data.conversation_id) setConversationId(data.conversation_id);
            } catch { /* ignore */ }
          }
        }
      }
    } catch {
      setChatMessages((prev) => [...prev, { role: "assistant", content: "生成回复时出错，请重试。" }]);
    } finally {
      setChatStreaming(false);
    }
  };

  if (!recording) {
    return (
      <div className="min-h-screen bg-[#f8f9fa]">
        <AppSidebar />
        <main className="md:ml-56 pt-14 md:pt-0"><div className="p-4 md:p-6">加载中...</div></main>
      </div>
    );
  }

  const existingScore = recording.scores && Array.isArray(recording.scores) && recording.scores.length > 0
    ? recording.scores[0]
    : null;
  const horse = recording.horses as Record<string, unknown> | null;

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <AppSidebar />
      <main className="md:ml-56 pt-14 md:pt-0">
        <div className="p-4 md:p-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-3">
              <Link href="/recordings">
                <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
              </Link>
              <div>
                <h1 className="text-xl font-semibold text-[#1e3a5f]">
                  采集详情 - {horse ? horse.name as string : "未知马匹"}
                </h1>
                <p className="text-sm text-gray-500">
                  {new Date(recording.recorded_at).toLocaleString("zh-CN")} | {collectionTypeLabel(recording.collection_type)}
                </p>
              </div>
            </div>
            <Button variant="outline" onClick={() => {
              if (videoUrl) {
                const a = document.createElement("a");
                fetch(videoUrl).then(r => r.blob()).then(b => {
                  const url = window.URL.createObjectURL(b);
                  a.href = url;
                  a.download = `recording_${id}.mp4`;
                  a.click();
                  window.URL.revokeObjectURL(url);
                });
              }
            }} className="gap-2">
              <Download className="h-4 w-4" /> 下载视频
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Video Player */}
            <div className="lg:col-span-2">
              <Card>
                <CardContent className="p-0">
                  {videoUrl ? (
                    <div>
                      <div className="relative bg-black">
                        <video
                          ref={videoRef}
                          src={videoUrl}
                          className="w-full max-h-[480px]"
                          onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime || 0)}
                          onLoadedMetadata={() => setDuration(videoRef.current?.duration || 0)}
                          onPlay={() => setIsPlaying(true)}
                          onPause={() => setIsPlaying(false)}
                        />
                      </div>
                      {/* Controls */}
                      <div className="p-3 border-t space-y-2">
                        <Slider
                          value={[currentTime]}
                          max={duration || 100}
                          step={0.1}
                          onValueChange={(v) => {
                            if (videoRef.current) {
                              videoRef.current.currentTime = v[0];
                            }
                          }}
                        />
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                if (videoRef.current) {
                                  videoRef.current.currentTime = Math.max(0, currentTime - 5);
                                }
                              }}
                            >
                              <SkipBack className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                if (videoRef.current) {
                                  if (isPlaying) {
                                    videoRef.current.pause();
                                  } else {
                                    void videoRef.current.play()?.catch(() => {
                                      /* invalid / unsupported source */
                                    });
                                  }
                                }
                              }}
                            >
                              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                if (videoRef.current) {
                                  videoRef.current.currentTime = Math.min(duration, currentTime + 5);
                                }
                              }}
                            >
                              <SkipForward className="h-4 w-4" />
                            </Button>
                            <span className="text-xs text-gray-500 ml-2">
                              {Math.floor(currentTime)}s / {Math.floor(duration)}s
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500">速度:</span>
                            {[0.25, 0.5, 1, 1.5, 2].map((rate) => (
                              <Button
                                key={rate}
                                variant={playbackRate === rate ? "default" : "outline"}
                                size="sm"
                                className="h-6 px-2 text-xs"
                                onClick={() => {
                                  setPlaybackRate(rate);
                                  if (videoRef.current) videoRef.current.playbackRate = rate;
                                }}
                              >
                                {rate}x
                              </Button>
                            ))}
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-6 px-2 text-xs gap-1"
                              onClick={handleScreenshot}
                              disabled={screenshotting}
                            >
                              {screenshotting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Camera className="h-3 w-3" />}
                              截图
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-16 text-gray-400">
                      暂无视频
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Screenshots */}
              {screenshots.length > 0 && (
                <Card className="mt-4">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">截图 ({screenshots.length})</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {screenshots.map((ss) => (
                        <div key={ss.id} className="relative group">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={ss.image_url || ""}
                            alt={`截图 ${ss.timestamp_seconds}s`}
                            className="w-full rounded border cursor-pointer"
                            onClick={() => {
                              if (videoRef.current && ss.timestamp_seconds) {
                                videoRef.current.currentTime = parseFloat(ss.timestamp_seconds);
                              }
                            }}
                          />
                          <div className="absolute bottom-1 left-1 bg-black/60 text-white text-xs px-1.5 py-0.5 rounded">
                            {ss.timestamp_seconds ? `${parseFloat(ss.timestamp_seconds).toFixed(1)}s` : ""}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* AI Analysis Section */}
              <Card className="mt-4">
                <Tabs defaultValue={aiAnalysis ? "results" : "analyze"}>
                  <div className="border-b px-4 pt-3">
                    <TabsList className="bg-transparent h-9">
                      <TabsTrigger value="analyze" className="text-xs gap-1.5 data-[state=active]:bg-[#1e3a5f] data-[state=active]:text-white">
                        <Brain className="h-3.5 w-3.5" /> AI 分析
                      </TabsTrigger>
                      <TabsTrigger value="results" className="text-xs gap-1.5 data-[state=active]:bg-[#1e3a5f] data-[state=active]:text-white">
                        <Activity className="h-3.5 w-3.5" /> 分析结果
                      </TabsTrigger>
                      <TabsTrigger value="chat" className="text-xs gap-1.5 data-[state=active]:bg-[#1e3a5f] data-[state=active]:text-white">
                        <MessageSquare className="h-3.5 w-3.5" /> AI 顾问
                      </TabsTrigger>
                    </TabsList>
                  </div>

                  <TabsContent value="analyze" className="p-4">
                    {aiAnalyzing ? (
                      <div className="text-center py-8">
                        <Loader2 className="h-8 w-8 animate-spin text-[#1e3a5f] mx-auto mb-3" />
                        <p className="font-medium text-[#1e3a5f]">AI 正在分析视频...</p>
                        <p className="text-xs text-gray-500 mt-1">预计需要1-3分钟</p>
                      </div>
                    ) : (
                      <div className="text-center py-4">
                        <Brain className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                        <p className="text-sm text-gray-500 mb-4">AI 将分析步态对称性、识别伤病风险并给出建议</p>
                        <div className="flex items-center justify-center gap-2">
                          <Button size="sm" className="gap-1.5" onClick={() => startAiAnalysis("comprehensive")}>
                            <Brain className="h-3.5 w-3.5" /> 综合分析
                          </Button>
                          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => startAiAnalysis("gait")}>
                            <Activity className="h-3.5 w-3.5" /> 步态分析
                          </Button>
                          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => startAiAnalysis("injury")}>
                            <Shield className="h-3.5 w-3.5" /> 伤病识别
                          </Button>
                        </div>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="results" className="p-4">
                    {!aiAnalysis ? (
                      <div className="text-center py-8 text-gray-400 text-sm">
                        暂无分析结果，请先进行 AI 分析
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {/* Overall Assessment */}
                        {aiAnalysis.overall_assessment && (() => {
                          const assessment = aiAnalysis.overall_assessment;
                          if (!assessment) return null;
                          const severity = assessment.severity || "";
                          return (
                            <div className="p-3 bg-blue-50 rounded-lg">
                              <div className="flex items-center gap-2 mb-2">
                                <FileText className="h-4 w-4 text-[#1e3a5f]" />
                                <span className="font-medium text-sm text-[#1e3a5f]">整体评估</span>
                                <Badge className={severity.includes("正常") ? "bg-green-100 text-green-800" : severity.includes("轻微") ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-800"}>
                                  {severity}
                                </Badge>
                              </div>
                              <p className="text-sm">{assessment.summary}</p>
                              {Array.isArray(assessment.recommendations) && (
                                <div className="mt-2 space-y-1">
                                  {assessment.recommendations.map((rec, i) => (
                                    <div key={i} className="flex items-start gap-1.5 text-sm">
                                      <CheckCircle2 className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" />
                                      <span>{rec}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Gait & Injury in 2 columns */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {aiAnalysis.gait_analysis && (() => {
                            const gait = aiAnalysis.gait_analysis;
                            if (!gait) return null;
                            return (
                              <div className="p-3 border rounded-lg">
                                <div className="flex items-center gap-2 mb-2">
                                  <Activity className="h-4 w-4 text-[#1e3a5f]" />
                                  <span className="font-medium text-sm">步态分析</span>
                                </div>
                                <div className="text-center mb-2">
                                  <span className="text-2xl font-bold text-[#1e3a5f]">{gait.symmetry_score || "-"}</span>
                                  <span className="text-xs text-gray-500 block">对称性评分</span>
                                </div>
                                <div className="space-y-1 text-xs">
                                  {Array.isArray(gait.abnormal_findings) && gait.abnormal_findings.map((f, i) => (
                                    <div key={i} className="flex items-start gap-1 text-orange-700">
                                      <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
                                      <span>{f}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })()}

                          {aiAnalysis.injury_analysis && (() => {
                            const injury = aiAnalysis.injury_analysis;
                            if (!injury) return null;
                            return (
                              <div className="p-3 border rounded-lg">
                                <div className="flex items-center gap-2 mb-2">
                                  <Shield className="h-4 w-4 text-[#1e3a5f]" />
                                  <span className="font-medium text-sm">伤病风险</span>
                                  <Badge className={injury.risk_level === "高" ? "bg-red-100 text-red-800" : injury.risk_level === "中" ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"}>
                                    {injury.risk_level}
                                  </Badge>
                                </div>
                                {Array.isArray(injury.potential_issues) && injury.potential_issues.map((issue, i) => (
                                  <div key={i} className="mb-1.5 text-xs">
                                    <span className="font-medium">{issue.area}: </span>
                                    <span className="text-gray-600">{issue.description}</span>
                                  </div>
                                ))}
                              </div>
                            );
                          })()}
                        </div>

                        {/* Suggestions */}
                        {aiAnalysis.suggestions && (
                          <div className="p-3 bg-gray-50 rounded-lg text-sm">
                            <span className="font-medium text-[#1e3a5f]">详细建议</span>
                            <div className="mt-2 space-y-1">
                              {(aiAnalysis.suggestions ?? "").split("\n").map((line: string, i: number) => {
                                if (line.startsWith("## ")) return <h4 key={i} className="font-semibold mt-2">{line.replace("## ", "")}</h4>;
                                if (line.startsWith("- ")) return <div key={i} className="flex items-start gap-1.5 ml-2"><span className="text-[#1e3a5f]">•</span><span>{line.replace("- ", "")}</span></div>;
                                if (line.trim() === "") return null;
                                return <p key={i}>{line}</p>;
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="chat" className="p-4">
                    <div className="border rounded-md h-56 overflow-y-auto p-3 space-y-2 mb-3 bg-gray-50">
                      {chatMessages.length === 0 ? (
                        <div className="text-center text-gray-400 text-xs py-6">
                          <MessageSquare className="h-6 w-6 mx-auto mb-1 opacity-50" />
                          向 AI 顾问提问关于这匹马的分析结果
                        </div>
                      ) : (
                        chatMessages.map((msg, i) => (
                          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                            <div className={`max-w-[80%] rounded-lg px-3 py-1.5 text-xs ${msg.role === "user" ? "bg-[#1e3a5f] text-white" : "bg-white border"}`}>
                              <p className="whitespace-pre-wrap">{msg.content}</p>
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={chatEndRef} />
                    </div>
                    <div className="flex gap-2">
                      <Input
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="输入问题..."
                        className="text-sm"
                        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChatMessage(); } }}
                      />
                      <Button onClick={sendChatMessage} disabled={!chatInput.trim() || chatStreaming} size="icon" className="shrink-0">
                        {chatStreaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      </Button>
                    </div>
                  </TabsContent>
                </Tabs>
              </Card>
            </div>

            {/* Side Panel */}
            <div className="space-y-4">
              {/* Recording Info */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">采集信息</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">马匹</span>
                    <Link href={`/horses/${recording.horse_id}`} className="text-[#1e3a5f] hover:underline">
                      {horse ? horse.name as string : "-"}
                    </Link>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">采集类型</span>
                    <span>{collectionTypeLabel(recording.collection_type)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">骑乘状态</span>
                    <span>{recording.is_ridden !== null ? (recording.is_ridden ? "骑乘" : "非骑乘") : "-"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">训练阶段</span>
                    <span>{recording.is_pre_training !== null ? (recording.is_pre_training ? "训练前" : "训练后") : "-"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">地面</span>
                    <span>{recording.ground_type || "-"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">骑手</span>
                    <span>{recording.rider || "-"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">采集人</span>
                    <span>{recording.collector || "-"}</span>
                  </div>
                  {recording.has_anomaly && (
                    <Badge variant="destructive" className="text-xs">异常标记</Badge>
                  )}
                  {recording.has_intervention && (
                    <Badge variant="outline" className="text-xs">有干预: {recording.intervention_detail || "-"}</Badge>
                  )}
                  {recording.notes && (
                    <div className="pt-2 border-t">
                      <span className="text-gray-500 text-xs">备注</span>
                      <p className="text-sm mt-1">{recording.notes}</p>
                    </div>
                  )}
                  {/* Tags */}
                  {recording.recording_tags && Array.isArray(recording.recording_tags) && recording.recording_tags.length > 0 && (
                    <div className="pt-2 border-t">
                      <span className="text-gray-500 text-xs">标签</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {recording.recording_tags.map((rt: Record<string, unknown>, i: number) => {
                          const tag = rt.tags as Record<string, unknown> | undefined;
                          if (!tag) return null;
                          return (
                            <Badge key={i} variant="outline" className="text-xs">
                              {tag.name as string}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Scoring */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Star className="h-4 w-4 text-amber-500" />
                    人工评分
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {existingScore && !scoreSubmitted ? (
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-500">步态评分</span>
                        <span className="font-medium">{existingScore.gait_score ?? "-"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">疲劳评分</span>
                        <span className="font-medium">{existingScore.fatigue_score ?? "-"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">训练评分</span>
                        <span className="font-medium">{existingScore.training_score ?? "-"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">视频质量</span>
                        <span className="font-medium">{existingScore.video_quality_score ?? "-"}</span>
                      </div>
                      {existingScore.needs_review && (
                        <Badge variant="destructive" className="text-xs">需复查</Badge>
                      )}
                      <div className="pt-2 border-t text-xs text-gray-500">
                        评审人: {existingScore.reviewer || "-"} | {existingScore.reviewer_role || "-"}
                      </div>
                      {existingScore.review_notes && (
                        <p className="text-xs text-gray-600">{existingScore.review_notes}</p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs">步态评分 (1-10)</Label>
                          <Input
                            type="number"
                            min={1}
                            max={10}
                            value={scoreForm.gait_score}
                            onChange={(e) => setScoreForm({ ...scoreForm, gait_score: e.target.value })}
                          />
                        </div>
                        <div>
                          <Label className="text-xs">疲劳评分 (1-10)</Label>
                          <Input
                            type="number"
                            min={1}
                            max={10}
                            value={scoreForm.fatigue_score}
                            onChange={(e) => setScoreForm({ ...scoreForm, fatigue_score: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs">训练评分 (1-10)</Label>
                          <Input
                            type="number"
                            min={1}
                            max={10}
                            value={scoreForm.training_score}
                            onChange={(e) => setScoreForm({ ...scoreForm, training_score: e.target.value })}
                          />
                        </div>
                        <div>
                          <Label className="text-xs">视频质量 (1-10)</Label>
                          <Input
                            type="number"
                            min={1}
                            max={10}
                            value={scoreForm.video_quality_score}
                            onChange={(e) => setScoreForm({ ...scoreForm, video_quality_score: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={scoreForm.needs_review}
                          onCheckedChange={(v) => setScoreForm({ ...scoreForm, needs_review: v })}
                        />
                        <Label className="text-xs">建议复查</Label>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs">评审人</Label>
                          <Input
                            value={scoreForm.reviewer}
                            onChange={(e) => setScoreForm({ ...scoreForm, reviewer: e.target.value })}
                          />
                        </div>
                        <div>
                          <Label className="text-xs">角色</Label>
                          <Select value={scoreForm.reviewer_role} onValueChange={(v) => setScoreForm({ ...scoreForm, reviewer_role: v })}>
                            <SelectTrigger><SelectValue placeholder="选择" /></SelectTrigger>
                            <SelectContent>
                              {USER_ROLES.map((r) => (
                                <SelectItem key={r.value} value={r.label}>{r.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div>
                        <Label className="text-xs">评审备注</Label>
                        <Textarea
                          value={scoreForm.review_notes}
                          onChange={(e) => setScoreForm({ ...scoreForm, review_notes: e.target.value })}
                          rows={2}
                        />
                      </div>
                      <Button
                        onClick={handleSubmitScore}
                        className="w-full gap-2"
                        size="sm"
                      >
                        <Star className="h-3.5 w-3.5" />
                        {scoreSubmitted ? "已提交" : "提交评分"}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
