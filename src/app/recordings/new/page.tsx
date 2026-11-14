'use client';

import { useState, useEffect } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Upload, Video, CheckCircle, Loader2, AlertCircle, Info } from "lucide-react";

interface Horse {
  id: string;
  name: string;
  horse_number: string;
}

interface Tag {
  id: string;
  name: string;
  category: string;
  color: string;
}

const COLLECTION_TYPES = [
  { value: "直线正向", label: "直线正向（朝向摄像头）" },
  { value: "直线背向", label: "直线背向（背离摄像头）" },
  { value: "左圈", label: "左圈/左调圈" },
  { value: "右圈", label: "右圈/右调圈" },
  { value: "骑乘小跑", label: "骑乘小跑" },
  { value: "自由小跑", label: "自由小跑（非骑乘）" },
];

const CHUNK_SIZE = 5 * 1024 * 1024; // S3 multipart upload requires minimum 5MB per part (except last part)

export default function NewRecordingPage() {
  const [horses, setHorses] = useState<Horse[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoKey, setVideoKey] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [form, setForm] = useState({
    horse_id: "",
    collection_type: "",
    is_ridden: false,
    is_pre_training: true,
    ground_type: "",
    ground_condition: "",
    rider: "",
    training_content: "",
    has_anomaly: false,
    has_intervention: false,
    intervention_detail: "",
    collector: "",
    notes: "",
  });

  useEffect(() => {
    fetch("/api/horses").then((r) => r.json()).then((json) => {
      if (json.data) setHorses(json.data);
    });
    fetch("/api/tags").then((r) => r.json()).then((json) => {
      if (json.data) setTags(json.data);
    });
  }, []);

  const isLocalStorage =
    (process.env.NEXT_PUBLIC_STORAGE_BACKEND || "local").toLowerCase() === "local";

  const uploadViaFormData = async (file: File, sizeMB: string) => {
    setUploadProgress(`上传中... (${sizeMB}MB)`);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", "videos");
    const res = await fetch("/api/upload", { method: "POST", body: formData });
    const json = await res.json();
    if (!json.key) {
      throw new Error(json.error || "上传失败");
    }
    setVideoKey(json.key);
    setUploadProgress(`上传完成 (${sizeMB}MB)`);
  };

  const uploadViaChunks = async (file: File, sizeMB: string) => {
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    setUploadProgress(`分片上传中... 0/${totalChunks} 片`);

    const initRes = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "init-chunk",
        fileName: file.name || `video_${Date.now()}.mp4`,
        fileType: file.type || "video/mp4",
        totalChunks,
        totalSize: file.size,
        type: "videos",
      }),
    });

    const initData = await initRes.json();
    if (
      initData.skip ||
      typeof initData.uploadId !== "string" ||
      !initData.uploadId ||
      typeof initData.key !== "string" ||
      !initData.key
    ) {
      throw new Error(initData.error || "初始化分片上传失败");
    }

    const { uploadId, key } = initData;
    const uploadedParts: { partNumber: number; etag: string }[] = [];

    for (let i = 0; i < totalChunks; i++) {
      const start = i * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, file.size);
      const chunk = file.slice(start, end);

      const chunkFormData = new FormData();
      chunkFormData.append("action", "upload-chunk");
      chunkFormData.append("uploadId", uploadId);
      chunkFormData.append("key", key);
      chunkFormData.append("partNumber", String(i + 1));
      chunkFormData.append("chunk", chunk);

      const chunkRes = await fetch("/api/upload", {
        method: "POST",
        body: chunkFormData,
      });

      const chunkData = await chunkRes.json();
      if (!chunkData.etag) {
        throw new Error(`第 ${i + 1} 片上传失败: ${chunkData.error || "未知错误"}`);
      }

      uploadedParts.push({ partNumber: i + 1, etag: chunkData.etag });
      setUploadProgress(`分片上传中... ${i + 1}/${totalChunks} 片`);
    }

    const completeRes = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete-chunk",
        uploadId,
        key,
        parts: uploadedParts,
      }),
    });

    const completeData = await completeRes.json();
    if (!completeData.key) {
      throw new Error(completeData.error || "合并分片失败");
    }

    setVideoKey(completeData.key);
    setUploadProgress(`上传完成 (${sizeMB}MB, ${totalChunks} 片)`);
  };

  const handleVideoUpload = async () => {
    if (!videoFile) return;

    const maxSize = 500 * 1024 * 1024;
    if (videoFile.size > maxSize) {
      setUploadProgress("文件过大，请选择500MB以内的视频");
      return;
    }

    const sizeMB = (videoFile.size / 1024 / 1024).toFixed(1);
    setUploading(true);

    try {
      setUploadProgress(`准备上传... (${sizeMB}MB)`);

      // Local storage: always FormData (avoids cache-bust breaking init-chunk)
      if (isLocalStorage) {
        try {
          await uploadViaFormData(videoFile, sizeMB);
        } catch (formErr) {
          // Fallback to chunks only if response shape is valid
          console.warn("[Upload] FormData failed, trying chunks:", formErr);
          await uploadViaChunks(videoFile, sizeMB);
        }
        return;
      }

      // Cloud: try presigned URL direct upload first
      const presignRes = await fetch(
        `/api/upload?fileName=${encodeURIComponent(videoFile.name || `video_${Date.now()}.mp4`)}&fileType=${encodeURIComponent(videoFile.type || "video/mp4")}&type=videos`
      );
      const presignJson = await presignRes.json().catch(() => ({}));

      if (presignJson.uploadUrl && presignJson.key) {
        setUploadProgress(`直传上传中... (${sizeMB}MB) 0%`);

        try {
          await new Promise<void>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open("PUT", presignJson.uploadUrl, true);
            xhr.setRequestHeader("Content-Type", videoFile.type || "video/mp4");

            xhr.upload.onprogress = (e) => {
              if (e.lengthComputable) {
                const pct = Math.round((e.loaded / e.total) * 100);
                setUploadProgress(`直传上传中... (${sizeMB}MB) ${pct}%`);
              }
            };

            xhr.onload = () => {
              if (xhr.status >= 200 && xhr.status < 300) {
                resolve();
              } else {
                reject(new Error(`HTTP ${xhr.status}`));
              }
            };
            xhr.onerror = () => reject(new Error("DIRECT_BLOCKED"));
            xhr.ontimeout = () => reject(new Error("上传超时"));
            xhr.timeout = 10 * 60 * 1000;
            xhr.send(videoFile);
          });

          setVideoKey(presignJson.key);
          setUploadProgress(`上传完成 (${sizeMB}MB)`);
          return;
        } catch (directErr) {
          const msg = directErr instanceof Error ? directErr.message : "";
          console.warn("[Upload] Direct upload failed:", msg);
        }
      }

      await uploadViaChunks(videoFile, sizeMB);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "网络错误";
      setUploadProgress("上传失败: " + msg);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!form.horse_id || !form.collection_type) {
      alert("请选择马匹和采集类型");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/recordings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          video_key: videoKey,
          tag_ids: selectedTags,
        }),
      });
      const json = await res.json();
      if (json.data) {
        setSubmitted(true);
      } else {
        alert("提交失败: " + (json.error || "未知错误"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#f8f9fa]">
        <AppSidebar />
        <main className="md:ml-56 pt-14 md:pt-0">
          <div className="flex items-center justify-center min-h-[60vh]">
            <Card className="max-w-md w-full">
              <CardContent className="pt-8 text-center">
                <CheckCircle className="w-16 h-16 text-[#16a34a] mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-[#1e3a5f] mb-2">采集记录已创建</h2>
                <p className="text-muted-foreground mb-6">视频和数据已保存，可前往查看详情或发起AI分析</p>
                <div className="flex gap-3 justify-center">
                  <Button variant="outline" onClick={() => { setSubmitted(false); setVideoKey(""); setVideoFile(null); setUploadProgress(""); }}>
                    继续添加
                  </Button>
                  <Button className="bg-[#2563eb] hover:bg-[#1d4ed8]" onClick={() => window.location.href = "/recordings"}>
                    查看列表
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  const tagsByCategory = tags.reduce<Record<string, Tag[]>>((acc, tag) => {
    if (!acc[tag.category]) acc[tag.category] = [];
    acc[tag.category].push(tag);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <AppSidebar />
      <main className="md:ml-56 pt-14 md:pt-0">
        <div className="p-4 md:p-6 max-w-4xl mx-auto">
          <h1 className="text-xl md:text-2xl font-semibold text-[#1e3a5f] mb-6">新建视频采集</h1>

          {/* Horse & Collection Info */}
          <Card className="mb-6">
            <CardHeader><CardTitle className="text-[#1e3a5f]">基本信息</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>马匹 *</Label>
                  <Select value={form.horse_id} onValueChange={(v) => setForm((f) => ({ ...f, horse_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="选择马匹" /></SelectTrigger>
                    <SelectContent>
                      {horses.map((h) => (
                        <SelectItem key={h.id} value={h.id}>{h.name} ({h.horse_number})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>采集类型 *</Label>
                  <Select value={form.collection_type} onValueChange={(v) => setForm((f) => ({ ...f, collection_type: v }))}>
                    <SelectTrigger><SelectValue placeholder="选择采集类型" /></SelectTrigger>
                    <SelectContent>
                      {COLLECTION_TYPES.map((ct) => (
                        <SelectItem key={ct.value} value={ct.value}>{ct.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>是否骑乘</Label>
                  <Select value={form.is_ridden ? "ridden" : "not-ridden"} onValueChange={(v) => setForm((f) => ({ ...f, is_ridden: v === "ridden" }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ridden">骑乘</SelectItem>
                      <SelectItem value="not-ridden">非骑乘</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>训练阶段</Label>
                  <Select value={form.is_pre_training ? "pre" : "post"} onValueChange={(v) => setForm((f) => ({ ...f, is_pre_training: v === "pre" }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pre">训练前</SelectItem>
                      <SelectItem value="post">训练后</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>场地类型</Label>
                  <Select value={form.ground_type} onValueChange={(v) => setForm((f) => ({ ...f, ground_type: v }))}>
                    <SelectTrigger><SelectValue placeholder="选择场地类型" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="纤维沙">纤维沙</SelectItem>
                      <SelectItem value="沙地">沙地</SelectItem>
                      <SelectItem value="草地">草地</SelectItem>
                      <SelectItem value="硬地">硬地</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>地面状况</Label>
                  <Select value={form.ground_condition} onValueChange={(v) => setForm((f) => ({ ...f, ground_condition: v }))}>
                    <SelectTrigger><SelectValue placeholder="选择地面状况" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="良好">良好</SelectItem>
                      <SelectItem value="偏软">偏软</SelectItem>
                      <SelectItem value="偏硬">偏硬</SelectItem>
                      <SelectItem value="湿滑">湿滑</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>骑手</Label>
                  <Input value={form.rider} onChange={(e) => setForm((f) => ({ ...f, rider: e.target.value }))} placeholder="骑手姓名" />
                </div>
                <div>
                  <Label>采集人</Label>
                  <Input value={form.collector} onChange={(e) => setForm((f) => ({ ...f, collector: e.target.value }))} placeholder="视频采集人" />
                </div>
              </div>
              <div>
                <Label>训练内容</Label>
                <Input value={form.training_content} onChange={(e) => setForm((f) => ({ ...f, training_content: e.target.value }))} placeholder="本次训练的主要内容" />
              </div>
            </CardContent>
          </Card>

          {/* Video Upload */}
          <Card className="mb-6">
            <CardHeader><CardTitle className="text-[#1e3a5f]">视频上传</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                <Video className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground mb-3">
                  支持 MP4/MOV/AVI 格式，建议视频时长 10秒-2分钟
                </p>
                <Input
                  type="file"
                  accept="video/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setVideoFile(f);
                      setUploadProgress(`已选择: ${f.name} (${(f.size / 1024 / 1024).toFixed(1)}MB)`);
                    }
                  }}
                  className="max-w-sm mx-auto"
                />
              </div>

              {videoFile && !videoKey && (
                <Button onClick={handleVideoUpload} disabled={uploading} className="w-full bg-[#2563eb] hover:bg-[#1d4ed8]">
                  {uploading ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" />上传中...</>
                  ) : (
                    <><Upload className="w-4 h-4 mr-2" />上传视频</>
                  )}
                </Button>
              )}

              {uploadProgress && (
                <div className={`text-sm p-3 rounded-lg flex items-center gap-2 ${
                  uploadProgress.startsWith("上传完成") ? "bg-green-50 text-[#16a34a]" :
                  uploadProgress.startsWith("上传失败") ? "bg-red-50 text-[#dc2626]" :
                  "bg-blue-50 text-[#2563eb]"
                }`}>
                  {uploadProgress.startsWith("上传完成") ? <CheckCircle className="w-4 h-4" /> :
                   uploadProgress.startsWith("上传失败") ? <AlertCircle className="w-4 h-4" /> :
                   <Loader2 className="w-4 h-4 animate-spin" />}
                  {uploadProgress}
                </div>
              )}

              {videoKey && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-2 text-sm text-[#16a34a]">
                  <CheckCircle className="w-4 h-4" />
                  视频已上传，提交后将保存
                </div>
              )}

              <div className="flex items-start gap-2 text-xs text-muted-foreground bg-amber-50 p-3 rounded-lg">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong>拍摄建议：</strong>马匹沿直线朝向/背离摄像头小跑，侧面视角最佳。保持摄像头稳定，避免跟随马匹移动。每次采集建议使用相同的拍摄角度和距离，以便后续对比分析。
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Tags */}
          <Card className="mb-6">
            <CardHeader><CardTitle className="text-[#1e3a5f]">标签</CardTitle></CardHeader>
            <CardContent>
              {Object.entries(tagsByCategory).map(([category, categoryTags]) => (
                <div key={category} className="mb-3">
                  <p className="text-sm text-muted-foreground mb-2">{category}</p>
                  <div className="flex flex-wrap gap-2">
                    {categoryTags.map((tag) => (
                      <Badge
                        key={tag.id}
                        variant={selectedTags.includes(tag.id) ? "default" : "outline"}
                        className="cursor-pointer"
                        style={selectedTags.includes(tag.id) ? { backgroundColor: tag.color } : { borderColor: tag.color, color: tag.color }}
                        onClick={() => {
                          setSelectedTags((prev) =>
                            prev.includes(tag.id) ? prev.filter((t) => t !== tag.id) : [...prev, tag.id]
                          );
                        }}
                      >
                        {tag.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Notes & Submit */}
          <Card className="mb-6">
            <CardHeader><CardTitle className="text-[#1e3a5f]">备注与提交</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>是否有异常</Label>
                  <Select value={form.has_anomaly ? "yes" : "no"} onValueChange={(v) => setForm((f) => ({ ...f, has_anomaly: v === "yes" }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="no">无异常</SelectItem>
                      <SelectItem value="yes">有异常</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>是否有干预</Label>
                  <Select value={form.has_intervention ? "yes" : "no"} onValueChange={(v) => setForm((f) => ({ ...f, has_intervention: v === "yes" }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="no">无干预</SelectItem>
                      <SelectItem value="yes">有干预</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {form.has_intervention && (
                <div>
                  <Label>干预详情</Label>
                  <Input value={form.intervention_detail} onChange={(e) => setForm((f) => ({ ...f, intervention_detail: e.target.value }))} placeholder="如钉蹄、药物治疗等" />
                </div>
              )}
              <div>
                <Label>备注</Label>
                <Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="本次采集的其他说明" rows={3} />
              </div>

              <Button
                onClick={handleSubmit}
                disabled={submitting || !form.horse_id || !form.collection_type}
                className="w-full bg-[#2563eb] hover:bg-[#1d4ed8]"
              >
                {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />提交中...</> : "提交采集记录"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
