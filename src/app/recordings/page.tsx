"use client";

import { useState, useEffect } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Trash2, Eye, Video } from "lucide-react";
import Link from "next/link";
import type { Horse, Recording } from "@/lib/types";
import { COLLECTION_TYPES } from "@/lib/types";

export default function RecordingsPage() {
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [horses, setHorses] = useState<Horse[]>([]);
  const [search, setSearch] = useState("");
  const [filterHorse, setFilterHorse] = useState("");

  const fetchRecordings = async () => {
    const params = new URLSearchParams();
    if (filterHorse) params.set("horse_id", filterHorse);
    const res = await fetch(`/api/recordings?${params}`);
    const json = await res.json();
    if (json.data) setRecordings(json.data);
  };

  const fetchHorses = async () => {
    const res = await fetch("/api/horses?is_active=true");
    const json = await res.json();
    if (json.data) setHorses(json.data);
  };

  useEffect(() => {
    fetchHorses();
  }, []);

  useEffect(() => {
    fetchRecordings();
  }, [filterHorse]);

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这条采集记录吗？")) return;
    await fetch(`/api/recordings/${id}`, { method: "DELETE" });
    fetchRecordings();
  };

  const filteredRecordings = search
    ? recordings.filter(
        (r) =>
          (r.horses as Record<string, unknown>) &&
          ((r.horses as Record<string, unknown>).name as string || "").includes(search) ||
          ((r.horses as Record<string, unknown>).horse_number as string || "").includes(search)
      )
    : recordings;

  const collectionTypeLabel = (v: string) =>
    COLLECTION_TYPES.find((c) => c.value === v)?.label || v;

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <AppSidebar />
      <main className="md:ml-56 pt-14 md:pt-0">
        <div className="p-4 md:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-xl md:text-2xl font-semibold text-[#1e3a5f]">采集管理</h1>
              <p className="text-sm text-gray-500 mt-1">管理所有视频采集记录</p>
            </div>
            <Link href="/recordings/new">
              <Button className="gap-2 w-full sm:w-auto">
                <Video className="h-4 w-4" /> 新建采集
              </Button>
            </Link>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="p-4 border-b flex flex-col sm:flex-row gap-3">
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="搜索马名或编号..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Select value={filterHorse} onValueChange={setFilterHorse}>
                  <SelectTrigger className="w-full sm:w-48">
                    <SelectValue placeholder="筛选马匹" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部马匹</SelectItem>
                    {horses.map((h) => (
                      <SelectItem key={h.id} value={h.id}>
                        {h.name} ({h.horse_number})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>马匹</TableHead>
                    <TableHead>采集时间</TableHead>
                    <TableHead>采集类型</TableHead>
                    <TableHead>骑乘</TableHead>
                    <TableHead>地面</TableHead>
                    <TableHead>异常</TableHead>
                    <TableHead>评分</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecordings.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-gray-400">
                        暂无采集记录
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRecordings.map((rec) => {
                      const horse = rec.horses as Record<string, unknown> | null;
                      return (
                        <TableRow key={rec.id}>
                          <TableCell>
                            {horse ? (
                              <Link href={`/horses/${rec.horse_id}`} className="text-[#1e3a5f] hover:underline font-medium">
                                {horse.name as string}
                              </Link>
                            ) : "-"}
                            {horse && (
                              <span className="text-xs text-gray-400 ml-1">
                                ({horse.horse_number as string})
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm">
                            {new Date(rec.recorded_at).toLocaleDateString("zh-CN")}
                          </TableCell>
                          <TableCell>{collectionTypeLabel(rec.collection_type)}</TableCell>
                          <TableCell>
                            {rec.is_ridden !== null ? (rec.is_ridden ? "骑乘" : "非骑乘") : "-"}
                          </TableCell>
                          <TableCell>{rec.ground_type || "-"}</TableCell>
                          <TableCell>
                            {rec.has_anomaly ? <Badge variant="destructive" className="text-xs">异常</Badge> : "-"}
                          </TableCell>
                          <TableCell>
                            {rec.scores && Array.isArray(rec.scores) && rec.scores.length > 0 && rec.scores[0].gait_score
                              ? rec.scores[0].gait_score
                              : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Link href={`/recordings/${rec.id}`}>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </Link>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-500"
                                onClick={() => handleDelete(rec.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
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
