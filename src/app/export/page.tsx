"use client";

import { useState, useEffect } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download, FileSpreadsheet, FileText, Film, Star } from "lucide-react";
import type { Horse } from "@/lib/types";

export default function ExportPage() {
  const [horses, setHorses] = useState<Horse[]>([]);
  const [selectedHorse, setSelectedHorse] = useState("");
  const [exporting, setExporting] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/horses").then((r) => r.json()).then((j) => {
      if (j.data) setHorses(j.data);
    });
  }, []);

  const handleExport = async (format: string) => {
    setExporting(format);
    try {
      const params = new URLSearchParams({ format });
      if (selectedHorse) params.set("horse_id", selectedHorse);
      const res = await fetch(`/api/export?${params}`);
      if (!res.ok) throw new Error("导出失败");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      const ext = format === "csv" ? "csv" : format === "pdf" ? "pdf" : "xlsx";
      a.href = url;
      a.download = `马匹数据_${new Date().toISOString().slice(0, 10)}.${ext}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      alert("导出失败，请重试");
    } finally {
      setExporting(null);
    }
  };

  const handleDatasetExport = async () => {
    setExporting("jsonl");
    try {
      const res = await fetch("/api/dataset/export?format=jsonl&golden_only=true");
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "导出失败");
      }
      const count = res.headers.get("X-Export-Count") || "?";
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `golden_dataset_${new Date().toISOString().slice(0, 10)}.jsonl`;
      a.click();
      window.URL.revokeObjectURL(url);
      if (count === "0") {
        alert("当前没有 Golden 记录，请先在 AI 分析页标记训练样本");
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "导出失败，请重试");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <AppSidebar />
      <main className="md:ml-56 pt-14 md:pt-0">
        <div className="p-4 md:p-6 max-w-3xl">
          <div className="mb-6">
            <h1 className="text-xl md:text-2xl font-semibold text-[#1e3a5f]">数据导出</h1>
            <p className="text-sm text-gray-500 mt-1">导出马匹数据用于统计分析、论文和汇报</p>
          </div>

          <Card className="mb-6">
            <CardContent className="p-4">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <label className="text-sm text-gray-500 mb-1 block">筛选马匹（可选）</label>
                  <Select value={selectedHorse} onValueChange={setSelectedHorse}>
                    <SelectTrigger><SelectValue placeholder="全部马匹" /></SelectTrigger>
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
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleExport("xlsx")}>
              <CardContent className="p-6 text-center">
                <FileSpreadsheet className="h-10 w-10 text-green-600 mx-auto mb-3" />
                <h3 className="font-semibold mb-1">Excel 导出</h3>
                <p className="text-xs text-gray-500 mb-3">
                  导出完整数据表格，含马匹信息、采集记录、评分数据
                </p>
                <Button
                  size="sm"
                  className="gap-2"
                  disabled={exporting === "xlsx"}
                >
                  <Download className="h-3.5 w-3.5" />
                  {exporting === "xlsx" ? "导出中..." : "导出 .xlsx"}
                </Button>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleExport("csv")}>
              <CardContent className="p-6 text-center">
                <FileText className="h-10 w-10 text-blue-600 mx-auto mb-3" />
                <h3 className="font-semibold mb-1">CSV 导出</h3>
                <p className="text-xs text-gray-500 mb-3">
                  导出纯文本格式，方便导入统计软件（SPSS、R等）
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-2"
                  disabled={exporting === "csv"}
                >
                  <Download className="h-3.5 w-3.5" />
                  {exporting === "csv" ? "导出中..." : "导出 .csv"}
                </Button>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleExport("pdf")}>
              <CardContent className="p-6 text-center">
                <Film className="h-10 w-10 text-red-600 mx-auto mb-3" />
                <h3 className="font-semibold mb-1">PDF 简报</h3>
                <p className="text-xs text-gray-500 mb-3">
                  导出单匹马或单次采集的PDF摘要简报
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-2"
                  disabled={exporting === "pdf"}
                >
                  <Download className="h-3.5 w-3.5" />
                  {exporting === "pdf" ? "导出中..." : "导出 .pdf"}
                </Button>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={handleDatasetExport}>
              <CardContent className="p-6 text-center">
                <Star className="h-10 w-10 text-amber-600 mx-auto mb-3" />
                <h3 className="font-semibold mb-1">Golden 训练集</h3>
                <p className="text-xs text-gray-500 mb-3">
                  导出已标记 Golden 的 AI 分析为 JSONL，用于后续模型微调
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-2"
                  disabled={exporting === "jsonl"}
                >
                  <Download className="h-3.5 w-3.5" />
                  {exporting === "jsonl" ? "导出中..." : "导出 .jsonl"}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
