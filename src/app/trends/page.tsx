"use client";

import { useState, useEffect } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import type { Horse, TrendData } from "@/lib/types";

export default function TrendsPage() {
  const [horses, setHorses] = useState<Horse[]>([]);
  const [selectedHorse, setSelectedHorse] = useState("");
  const [trendData, setTrendData] = useState<TrendData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/horses?is_active=true").then((r) => r.json()).then((j) => {
      if (j.data) setHorses(j.data);
    });
  }, []);

  useEffect(() => {
    if (selectedHorse) {
      setLoading(true);
      fetch(`/api/trends?horse_id=${selectedHorse}`)
        .then((r) => r.json())
        .then((j) => {
          if (j.data) setTrendData(j.data);
        })
        .finally(() => setLoading(false));
    }
  }, [selectedHorse]);

  const maxScore = 10;

  const renderSparkline = (values: number[] | undefined, color: string) => {
    if (!values || values.length === 0) return <span className="text-gray-400 text-xs">暂无数据</span>;
    const w = 200;
    const h = 40;
    const max = Math.max(...values, maxScore);
    const min = 0;
    const range = max - min || 1;
    const step = w / (values.length - 1 || 1);

    const points = values.map((v, i) => `${i * step},${h - ((v - min) / range) * h}`).join(" ");

    return (
      <svg width={w} height={h} className="inline-block">
        <polyline fill="none" stroke={color} strokeWidth="2" points={points} />
        {values.map((v, i) => (
          <circle key={i} cx={i * step} cy={h - ((v - min) / range) * h} r="3" fill={color} />
        ))}
      </svg>
    );
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <AppSidebar />
      <main className="md:ml-56 pt-14 md:pt-0">
        <div className="p-4 md:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-xl md:text-2xl font-semibold text-[#1e3a5f]">趋势分析</h1>
              <p className="text-sm text-gray-500 mt-1">追踪马匹评分和采集数据的变化趋势</p>
            </div>
            <Select value={selectedHorse} onValueChange={setSelectedHorse}>
              <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="选择马匹" /></SelectTrigger>
              <SelectContent>
                {horses.map((h) => (
                  <SelectItem key={h.id} value={h.id}>
                    {h.name} ({h.horse_number})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <Card><CardContent className="p-12 text-center text-gray-400">加载中...</CardContent></Card>
          ) : !trendData || !trendData.dates || trendData.dates.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center text-gray-400">
                {selectedHorse ? "暂无趋势数据，请先添加评分" : "请选择一匹马查看趋势"}
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-sm text-gray-500">总采集次数</p>
                    <p className="text-2xl font-semibold text-[#1e3a5f]">{trendData.total_recordings}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-sm text-gray-500">平均步态评分</p>
                    <p className="text-2xl font-semibold text-[#2563eb]">
                      {trendData.avg_gait_score ? trendData.avg_gait_score.toFixed(1) : "-"}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-sm text-gray-500">平均疲劳评分</p>
                    <p className="text-2xl font-semibold text-amber-600">
                      {trendData.avg_fatigue_score ? trendData.avg_fatigue_score.toFixed(1) : "-"}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-sm text-gray-500">异常次数</p>
                    <p className="text-2xl font-semibold text-red-600">{trendData.anomaly_count}</p>
                  </CardContent>
                </Card>
              </div>

              {/* Trend Charts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">步态评分趋势</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {renderSparkline(trendData.gait_scores, "#2563eb")}
                    <div className="mt-2 flex gap-1 flex-wrap">
                      {trendData.dates.map((d, i) => (
                        <span key={i} className="text-xs text-gray-400">{new Date(d).toLocaleDateString("zh-CN", { month: "short", day: "numeric" })}</span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">疲劳评分趋势</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {renderSparkline(trendData.fatigue_scores, "#d97706")}
                    <div className="mt-2 flex gap-1 flex-wrap">
                      {trendData.dates.map((d, i) => (
                        <span key={i} className="text-xs text-gray-400">{new Date(d).toLocaleDateString("zh-CN", { month: "short", day: "numeric" })}</span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">训练评分趋势</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {renderSparkline(trendData.training_scores, "#059669")}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">视频质量趋势</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {renderSparkline(trendData.video_quality_scores, "#7c3aed")}
                  </CardContent>
                </Card>
              </div>

              {/* Anomaly markers */}
              {trendData.anomaly_dates && trendData.anomaly_dates.length > 0 && (
                <Card className="mt-4">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">异常标记日期</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-2 flex-wrap">
                      {trendData.anomaly_dates.map((d, i) => (
                        <Badge key={i} variant="destructive" className="text-xs">
                          {new Date(d).toLocaleDateString("zh-CN")}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
