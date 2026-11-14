"use client";

import { useState, useEffect } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Star } from "lucide-react";
import Link from "next/link";
import type { Recording } from "@/lib/types";
import { COLLECTION_TYPES, USER_ROLES } from "@/lib/types";

export default function ScoresPage() {
  const [recordings, setRecordings] = useState<Recording[]>([]);

  useEffect(() => {
    fetch("/api/recordings").then((r) => r.json()).then((json) => {
      if (json.data) setRecordings(json.data);
    });
  }, []);

  const scoredRecordings = recordings.filter(
    (r) => r.scores && Array.isArray(r.scores) && r.scores.length > 0
  );
  const unscoredRecordings = recordings.filter(
    (r) => !r.scores || !Array.isArray(r.scores) || r.scores.length === 0
  );

  const roleLabel = (role: string) =>
    USER_ROLES.find((r) => r.value === role)?.label || role;

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <AppSidebar />
      <main className="md:ml-56 pt-14 md:pt-0">
        <div className="p-4 md:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-xl md:text-2xl font-semibold text-[#1e3a5f]">评分评价</h1>
              <p className="text-sm text-gray-500 mt-1">
                人工评分与专家评价管理，为机器学习模型提供标签数据
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-sm text-gray-500">已评分记录</p>
                <p className="text-2xl font-semibold text-green-600">{scoredRecordings.length}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-sm text-gray-500">待评分记录</p>
                <p className="text-2xl font-semibold text-amber-600">{unscoredRecordings.length}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-sm text-gray-500">需复查</p>
                <p className="text-2xl font-semibold text-red-600">
                  {scoredRecordings.filter((r) => r.scores?.[0]?.needs_review).length}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Scored Recordings */}
          <Card className="mb-6">
            <CardContent className="p-0">
              <div className="p-4 border-b">
                <h2 className="font-medium flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-500" /> 已评分记录
                </h2>
              </div>
              <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>马匹</TableHead>
                    <TableHead>采集时间</TableHead>
                    <TableHead>步态评分</TableHead>
                    <TableHead>疲劳评分</TableHead>
                    <TableHead>训练评分</TableHead>
                    <TableHead>视频质量</TableHead>
                    <TableHead>需复查</TableHead>
                    <TableHead>评审人</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {scoredRecordings.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-8 text-gray-400">
                        暂无评分记录
                      </TableCell>
                    </TableRow>
                  ) : (
                    scoredRecordings.map((rec) => {
                      const horse = rec.horses as Record<string, unknown> | null;
                      const score = rec.scores?.[0];
                      return (
                        <TableRow key={rec.id}>
                          <TableCell className="font-medium">
                            {horse ? horse.name as string : "-"}
                          </TableCell>
                          <TableCell className="text-sm">
                            {new Date(rec.recorded_at).toLocaleDateString("zh-CN")}
                          </TableCell>
                          <TableCell>
                            {score?.gait_score ? (
                              <Badge variant={score.gait_score >= 7 ? "default" : score.gait_score >= 4 ? "secondary" : "destructive"}>
                                {score.gait_score}
                              </Badge>
                            ) : "-"}
                          </TableCell>
                          <TableCell>
                            {score?.fatigue_score ? (
                              <Badge variant={score.fatigue_score <= 3 ? "default" : score.fatigue_score <= 6 ? "secondary" : "destructive"}>
                                {score.fatigue_score}
                              </Badge>
                            ) : "-"}
                          </TableCell>
                          <TableCell>{score?.training_score ?? "-"}</TableCell>
                          <TableCell>{score?.video_quality_score ?? "-"}</TableCell>
                          <TableCell>
                            {score?.needs_review ? <Badge variant="destructive" className="text-xs">是</Badge> : "-"}
                          </TableCell>
                          <TableCell className="text-sm">
                            {score?.reviewer || "-"}
                            {score?.reviewer_role && (
                              <span className="text-xs text-gray-400 ml-1">
                                ({roleLabel(score.reviewer_role)})
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Link href={`/recordings/${rec.id}`}>
                              <Button variant="ghost" size="sm">查看</Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
              </div>
            </CardContent>
          </Card>

          {/* Unscored Recordings */}
          <Card>
            <CardContent className="p-0">
              <div className="p-4 border-b">
                <h2 className="font-medium text-amber-600">待评分记录</h2>
              </div>
              <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>马匹</TableHead>
                    <TableHead>采集时间</TableHead>
                    <TableHead>采集类型</TableHead>
                    <TableHead>异常</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {unscoredRecordings.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-gray-400">
                        所有记录已评分
                      </TableCell>
                    </TableRow>
                  ) : (
                    unscoredRecordings.map((rec) => {
                      const horse = rec.horses as Record<string, unknown> | null;
                      return (
                        <TableRow key={rec.id}>
                          <TableCell className="font-medium">
                            {horse ? horse.name as string : "-"}
                          </TableCell>
                          <TableCell className="text-sm">
                            {new Date(rec.recorded_at).toLocaleDateString("zh-CN")}
                          </TableCell>
                          <TableCell>
                            {COLLECTION_TYPES.find((c) => c.value === rec.collection_type)?.label || rec.collection_type}
                          </TableCell>
                          <TableCell>
                            {rec.has_anomaly ? <Badge variant="destructive" className="text-xs">异常</Badge> : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            <Link href={`/recordings/${rec.id}`}>
                              <Button size="sm" className="gap-1">
                                <Star className="h-3 w-3" /> 去评分
                              </Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
