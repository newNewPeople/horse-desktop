"use client";

import { useState, useEffect, use } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowLeft, Plus, Download, Video, Clock, Tag as TagIcon } from "lucide-react";
import Link from "next/link";
import type { Horse, Recording, Tag } from "@/lib/types";
import { COLLECTION_TYPES } from "@/lib/types";

export default function HorseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [horse, setHorse] = useState<Horse | null>(null);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);

  useEffect(() => {
    fetch(`/api/horses/${id}`).then((r) => r.json()).then((json) => {
      if (json.data) setHorse(json.data);
    });
    fetch(`/api/recordings?horse_id=${id}`).then((r) => r.json()).then((json) => {
      if (json.data) setRecordings(json.data);
    });
    fetch("/api/tags").then((r) => r.json()).then((json) => {
      if (json.data) setTags(json.data);
    });
  }, [id]);

  const handleExport = () => {
    window.open(`/api/export?horse_id=${id}&format=csv`, "_blank");
  };

  if (!horse) {
    return (
      <div className="min-h-screen bg-[#f8f9fa]">
        <AppSidebar />
        <main className="md:ml-56 pt-14 md:pt-0"><div className="p-4 md:p-6">加载中...</div></main>
      </div>
    );
  }

  const collectionTypeLabel = (v: string) =>
    COLLECTION_TYPES.find((c) => c.value === v)?.label || v;

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <AppSidebar />
      <main className="md:ml-56 pt-14 md:pt-0">
        <div className="p-4 md:p-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-3">
              <Link href="/horses">
                <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
              </Link>
              <div>
                <h1 className="text-xl md:text-2xl font-semibold text-[#1e3a5f]">{horse.name}</h1>
                <p className="text-sm text-gray-500">编号: {horse.horse_number}</p>
              </div>
              <Badge variant={horse.is_active ? "default" : "secondary"}>
                {horse.is_active ? "活跃" : "离场"}
              </Badge>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleExport} className="gap-2">
                <Download className="h-4 w-4" /> 导出数据
              </Button>
              <Link href={`/recordings/new?horse_id=${id}`}>
                <Button className="gap-2">
                  <Plus className="h-4 w-4" /> 新建采集
                </Button>
              </Link>
            </div>
          </div>

          {/* Horse Info */}
          <Card className="mb-6">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">基本信息</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div><span className="text-gray-500">品种：</span>{horse.breed || "-"}</div>
                <div><span className="text-gray-500">年龄：</span>{horse.age ? `${horse.age}岁` : "-"}</div>
                <div><span className="text-gray-500">性别：</span>{horse.gender || "-"}</div>
                <div><span className="text-gray-500">项目类型：</span>{horse.discipline || "-"}</div>
                <div><span className="text-gray-500">训练等级：</span>{horse.training_level || "-"}</div>
                <div><span className="text-gray-500">教练：</span>{horse.coach || "-"}</div>
                <div><span className="text-gray-500">马房：</span>{horse.stable || "-"}</div>
                <div><span className="text-gray-500">创建时间：</span>{new Date(horse.created_at).toLocaleDateString()}</div>
              </div>
              {horse.medical_notes && (
                <>
                  <Separator className="my-3" />
                  <div className="text-sm">
                    <span className="text-gray-500">既往伤病/备注：</span>
                    {horse.medical_notes}
                  </div>
                </>
              )}
              {horse.custom_attributes && typeof horse.custom_attributes === 'object' && Object.keys(horse.custom_attributes as Record<string, unknown>).length > 0 && (
                <>
                  <Separator className="my-3" />
                  <div className="text-sm space-y-1.5">
                    <span className="text-gray-500">自定义属性：</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-1">
                      {Object.entries(horse.custom_attributes as Record<string, string>).map(([key, value]) => (
                        <div key={key} className="flex items-center gap-2 bg-gray-50 rounded px-2.5 py-1.5">
                          <span className="text-xs font-medium text-[#8b6914]">{key}</span>
                          <span className="text-xs text-gray-600">{value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Timeline */}
          <Tabs defaultValue="timeline">
            <TabsList>
              <TabsTrigger value="timeline" className="gap-1">
                <Clock className="h-3.5 w-3.5" /> 时间轴
              </TabsTrigger>
              <TabsTrigger value="list" className="gap-1">
                <Video className="h-3.5 w-3.5" /> 采集列表
              </TabsTrigger>
            </TabsList>
            <TabsContent value="timeline" className="mt-4">
              <Card>
                <CardContent className="p-6">
                  {recordings.length === 0 ? (
                    <div className="text-center py-8 text-gray-400">
                      暂无采集记录，点击右上角新建采集
                    </div>
                  ) : (
                    <div className="relative">
                      <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200" />
                      {recordings.map((rec, idx) => (
                        <div key={rec.id} className="relative pl-10 pb-8 last:pb-0">
                          <div className="absolute left-2.5 top-1 h-3 w-3 rounded-full bg-[#1e3a5f] border-2 border-white" />
                          <div className="text-xs text-gray-400 mb-1">
                            {new Date(rec.recorded_at).toLocaleString("zh-CN")}
                          </div>
                          <Link href={`/recordings/${rec.id}`}>
                            <Card className="hover:shadow-md transition-shadow cursor-pointer">
                              <CardContent className="p-3">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline">{collectionTypeLabel(rec.collection_type)}</Badge>
                                    {rec.is_ridden !== null && (
                                      <Badge variant="secondary">{rec.is_ridden ? "骑乘" : "非骑乘"}</Badge>
                                    )}
                                    {rec.is_pre_training !== null && (
                                      <Badge variant="secondary">{rec.is_pre_training ? "训练前" : "训练后"}</Badge>
                                    )}
                                    {rec.has_anomaly && (
                                      <Badge className="bg-red-100 text-red-700">异常</Badge>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1">
                                    {rec.scores && Array.isArray(rec.scores) && rec.scores.length > 0 && rec.scores[0].gait_score && (
                                      <Badge variant="outline" className="text-xs">
                                        步态 {rec.scores[0].gait_score}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                                {rec.notes && (
                                  <p className="text-xs text-gray-500 mt-1 line-clamp-1">{rec.notes}</p>
                                )}
                                {rec.recording_tags && Array.isArray(rec.recording_tags) && (
                                  <div className="flex gap-1 mt-1.5 flex-wrap">
                                    {rec.recording_tags.map((rt: Record<string, unknown>, ti: number) => {
                                      const tag = rt.tags as Record<string, unknown> | undefined;
                                      if (!tag) return null;
                                      return (
                                        <span
                                          key={ti}
                                          className="inline-flex items-center text-xs px-1.5 py-0.5 rounded"
                                          style={{
                                            backgroundColor: (tag.color as string || "#e5e7eb") + "20",
                                            color: tag.color as string || "#6b7280",
                                          }}
                                        >
                                          {tag.name as string}
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                              </CardContent>
                            </Card>
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="list" className="mt-4">
              <Card>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
              <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>采集时间</TableHead>
                        <TableHead>采集类型</TableHead>
                        <TableHead>骑乘状态</TableHead>
                        <TableHead>地面</TableHead>
                        <TableHead>骑手</TableHead>
                        <TableHead>异常</TableHead>
                        <TableHead>评分</TableHead>
                        <TableHead className="text-right">操作</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recordings.map((rec) => (
                        <TableRow key={rec.id}>
                          <TableCell className="text-sm">
                            {new Date(rec.recorded_at).toLocaleDateString("zh-CN")}
                          </TableCell>
                          <TableCell>{collectionTypeLabel(rec.collection_type)}</TableCell>
                          <TableCell>
                            {rec.is_ridden !== null ? (rec.is_ridden ? "骑乘" : "非骑乘") : "-"}
                          </TableCell>
                          <TableCell>{rec.ground_type || "-"}</TableCell>
                          <TableCell>{rec.rider || "-"}</TableCell>
                          <TableCell>
                            {rec.has_anomaly ? <Badge variant="destructive" className="text-xs">异常</Badge> : "-"}
                          </TableCell>
                          <TableCell>
                            {rec.scores && Array.isArray(rec.scores) && rec.scores.length > 0 && rec.scores[0].gait_score
                              ? rec.scores[0].gait_score
                              : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            <Link href={`/recordings/${rec.id}`}>
                              <Button variant="ghost" size="sm">查看</Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
