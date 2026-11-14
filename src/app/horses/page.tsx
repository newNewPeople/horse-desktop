"use client";

import { useState, useEffect, useCallback } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { PawPrint, Plus, Search, Pencil, Trash2, Eye, Zap, X, ChevronDown } from "lucide-react";
import Link from "next/link";
import type { Horse as HorseType } from "@/lib/types";
import { GENDER_OPTIONS } from "@/lib/types";

interface QuickEntryFormProps {
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
  initialData?: Record<string, unknown>;
}

const DISCIPLINE_OPTIONS = ["盛装舞步", "场地障碍", "三项赛", "马场马术", "西部骑术", "耐力赛", "速度赛马"];
const TRAINING_LEVEL_OPTIONS = ["初学", "初级", "中级", "高级", "专业", "竞技"];

function QuickEntryForm({ onSubmit, onCancel, initialData }: QuickEntryFormProps) {
  const [form, setForm] = useState({
    horse_number: (initialData?.horse_number as string) || "",
    name: (initialData?.name as string) || "",
    breed: (initialData?.breed as string) || "",
    age: (initialData?.age as string) || "",
    gender: (initialData?.gender as string) || "",
    discipline: (initialData?.discipline as string) || "",
    training_level: (initialData?.training_level as string) || "",
    coach: (initialData?.coach as string) || "",
    stable: (initialData?.stable as string) || "",
    medical_notes: (initialData?.medical_notes as string) || "",
  });
  const [customAttrs, setCustomAttrs] = useState<{ key: string; value: string }[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    if (!form.horse_number || !form.name) return;
    setSubmitting(true);

    const customObj: Record<string, string> = {};
    customAttrs.forEach(({ key, value }) => {
      if (key.trim()) customObj[key.trim()] = value;
    });

    await onSubmit({
      ...form,
      age: form.age ? parseInt(form.age) : null,
      custom_attributes: Object.keys(customObj).length > 0 ? customObj : null,
    });
    setSubmitting(false);
  };

  return (
    <div className="space-y-5">
      {/* 基本信息 */}
      <div>
        <h3 className="text-sm font-semibold text-[#1e3a5f] mb-3 flex items-center gap-2">
          <span className="w-1 h-4 bg-[#1e3a5f] rounded-full" />
          基本信息
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">马匹编号 <span className="text-red-500">*</span></Label>
            <Input value={form.horse_number} onChange={(e) => updateField("horse_number", e.target.value)} placeholder="如 H001" />
          </div>
          <div>
            <Label className="text-xs">马名 <span className="text-red-500">*</span></Label>
            <Input value={form.name} onChange={(e) => updateField("name", e.target.value)} placeholder="输入马名" />
          </div>
          <div>
            <Label className="text-xs">品种</Label>
            <Input value={form.breed} onChange={(e) => updateField("breed", e.target.value)} placeholder="如 汉诺威、纯血马" />
          </div>
          <div>
            <Label className="text-xs">年龄</Label>
            <Input type="number" value={form.age} onChange={(e) => updateField("age", e.target.value)} placeholder="岁" />
          </div>
          <div>
            <Label className="text-xs">性别</Label>
            <Select value={form.gender} onValueChange={(v) => updateField("gender", v)}>
              <SelectTrigger><SelectValue placeholder="选择性别" /></SelectTrigger>
              <SelectContent>
                {GENDER_OPTIONS.map((g) => (
                  <SelectItem key={g} value={g}>{g}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* 训练信息 */}
      <div>
        <h3 className="text-sm font-semibold text-[#1e3a5f] mb-3 flex items-center gap-2">
          <span className="w-1 h-4 bg-[#8b6914] rounded-full" />
          训练信息
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">项目类型</Label>
            <Select value={form.discipline} onValueChange={(v) => updateField("discipline", v)}>
              <SelectTrigger><SelectValue placeholder="选择项目" /></SelectTrigger>
              <SelectContent>
                {DISCIPLINE_OPTIONS.map((d) => (
                  <SelectItem key={d} value={d}>{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">训练等级</Label>
            <Select value={form.training_level} onValueChange={(v) => updateField("training_level", v)}>
              <SelectTrigger><SelectValue placeholder="选择等级" /></SelectTrigger>
              <SelectContent>
                {TRAINING_LEVEL_OPTIONS.map((l) => (
                  <SelectItem key={l} value={l}>{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">所属教练</Label>
            <Input value={form.coach} onChange={(e) => updateField("coach", e.target.value)} placeholder="教练姓名" />
          </div>
          <div>
            <Label className="text-xs">所属马房</Label>
            <Input value={form.stable} onChange={(e) => updateField("stable", e.target.value)} placeholder="马房名称" />
          </div>
        </div>
      </div>

      {/* 伤病备注 */}
      <div>
        <h3 className="text-sm font-semibold text-[#1e3a5f] mb-3 flex items-center gap-2">
          <span className="w-1 h-4 bg-[#dc2626] rounded-full" />
          伤病备注
        </h3>
        <Textarea
          value={form.medical_notes}
          onChange={(e) => updateField("medical_notes", e.target.value)}
          placeholder="既往伤病、特殊注意事项等"
          rows={3}
        />
      </div>

      {/* 自定义属性 */}
      <div>
        <h3 className="text-sm font-semibold text-[#1e3a5f] mb-3 flex items-center gap-2">
          <span className="w-1 h-4 bg-[#2563eb] rounded-full" />
          自定义属性
          <span className="text-xs text-gray-400 font-normal ml-1">可自由添加任意属性字段</span>
        </h3>
        <div className="space-y-2">
          {customAttrs.map((attr, idx) => (
            <div key={idx} className="flex gap-2 items-center">
              <Input
                value={attr.key}
                onChange={(e) => {
                  const updated = [...customAttrs];
                  updated[idx] = { ...updated[idx], key: e.target.value };
                  setCustomAttrs(updated);
                }}
                placeholder="属性名（如：毛色、芯片号）"
                className="flex-1"
              />
              <Input
                value={attr.value}
                onChange={(e) => {
                  const updated = [...customAttrs];
                  updated[idx] = { ...updated[idx], value: e.target.value };
                  setCustomAttrs(updated);
                }}
                placeholder="属性值"
                className="flex-1"
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-red-400 shrink-0"
                onClick={() => setCustomAttrs(customAttrs.filter((_, i) => i !== idx))}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            className="w-full border-dashed text-gray-500"
            onClick={() => setCustomAttrs([...customAttrs, { key: "", value: "" }])}
          >
            <Plus className="h-3 w-3 mr-1" /> 添加自定义属性
          </Button>
        </div>
      </div>

      <DialogFooter className="gap-2 pt-2">
        <Button variant="outline" onClick={onCancel}>取消</Button>
        <Button onClick={handleSubmit} disabled={!form.horse_number || !form.name || submitting} className="gap-2">
          <Zap className="h-4 w-4" />
          {submitting ? "提交中..." : "录入"}
        </Button>
      </DialogFooter>
    </div>
  );
}

export default function HorsesPage() {
  const [horses, setHorses] = useState<HorseType[]>([]);
  const [search, setSearch] = useState("");
  const [showDialog, setShowDialog] = useState(false);
  const [showQuickEntry, setShowQuickEntry] = useState(false);
  const [editingHorse, setEditingHorse] = useState<HorseType | null>(null);
  const [customAttrs, setCustomAttrs] = useState<{ key: string; value: string }[]>([]);
  const [form, setForm] = useState({
    horse_number: "",
    name: "",
    breed: "",
    age: "",
    gender: "",
    discipline: "",
    training_level: "",
    coach: "",
    stable: "",
    medical_notes: "",
  });

  const fetchHorses = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    const res = await fetch(`/api/horses?${params}`);
    const json = await res.json();
    if (json.data) setHorses(json.data);
  }, [search]);

  useEffect(() => {
    fetchHorses();
  }, [fetchHorses]);

  const openCreate = () => {
    setEditingHorse(null);
    setForm({
      horse_number: "",
      name: "",
      breed: "",
      age: "",
      gender: "",
      discipline: "",
      training_level: "",
      coach: "",
      stable: "",
      medical_notes: "",
    });
    setCustomAttrs([]);
    setShowDialog(true);
  };

  const openEdit = (horse: HorseType) => {
    setEditingHorse(horse);
    setForm({
      horse_number: horse.horse_number,
      name: horse.name,
      breed: horse.breed || "",
      age: horse.age?.toString() || "",
      gender: horse.gender || "",
      discipline: horse.discipline || "",
      training_level: horse.training_level || "",
      coach: horse.coach || "",
      stable: horse.stable || "",
      medical_notes: horse.medical_notes || "",
    });
    const ca = horse.custom_attributes as Record<string, string> | null;
    setCustomAttrs(
      ca && Object.keys(ca).length > 0
        ? Object.entries(ca).map(([key, value]) => ({ key, value: String(value) }))
        : []
    );
    setShowDialog(true);
  };

  const handleSubmit = async () => {
    if (!form.horse_number || !form.name) return;

    const customObj: Record<string, string> = {};
    customAttrs.forEach(({ key, value }) => {
      if (key.trim()) customObj[key.trim()] = value;
    });

    const payload = {
      ...form,
      age: form.age ? parseInt(form.age) : null,
      custom_attributes: Object.keys(customObj).length > 0 ? customObj : null,
    };

    if (editingHorse) {
      await fetch(`/api/horses/${editingHorse.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } else {
      await fetch("/api/horses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    }

    setShowDialog(false);
    fetchHorses();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这匹马的档案吗？相关采集记录也会被删除。")) return;
    await fetch(`/api/horses/${id}`, { method: "DELETE" });
    fetchHorses();
  };

  const toggleActive = async (horse: HorseType) => {
    await fetch(`/api/horses/${horse.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !horse.is_active }),
    });
    fetchHorses();
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <AppSidebar />
      <main className="md:ml-56 pt-14 md:pt-0">
        <div className="p-4 md:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-xl md:text-2xl font-semibold text-[#1e3a5f]">马匹档案管理</h1>
              <p className="text-sm text-gray-500 mt-1">
                为每匹马建立独立档案，记录基本信息、训练等级和备注
              </p>
            </div>
            <Button onClick={openCreate} className="gap-2 w-full sm:w-auto">
              <Plus className="h-4 w-4" /> 新建档案
            </Button>
            <Button variant="outline" onClick={() => setShowQuickEntry(true)} className="gap-2 w-full sm:w-auto border-[#8b6914] text-[#8b6914] hover:bg-[#8b6914]/10">
              <Zap className="h-4 w-4" /> 快速录入
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="p-4 border-b">
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="搜索马名或编号..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>编号</TableHead>
                    <TableHead>马名</TableHead>
                    <TableHead>品种</TableHead>
                    <TableHead>年龄</TableHead>
                    <TableHead>性别</TableHead>
                    <TableHead>项目</TableHead>
                    <TableHead>教练</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {horses.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-8 text-gray-400">
                        暂无马匹档案，点击右上角新建
                      </TableCell>
                    </TableRow>
                  ) : (
                    horses.map((horse) => (
                      <TableRow key={horse.id}>
                        <TableCell className="font-mono text-sm">{horse.horse_number}</TableCell>
                        <TableCell className="font-medium">{horse.name}</TableCell>
                        <TableCell>{horse.breed || "-"}</TableCell>
                        <TableCell>{horse.age || "-"}</TableCell>
                        <TableCell>{horse.gender || "-"}</TableCell>
                        <TableCell>{horse.discipline || "-"}</TableCell>
                        <TableCell>{horse.coach || "-"}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={horse.is_active}
                              onCheckedChange={() => toggleActive(horse)}
                            />
                            <span className="text-xs text-gray-500">
                              {horse.is_active ? "活跃" : "离场"}
                            </span>
                            {horse.custom_attributes && typeof horse.custom_attributes === 'object' && Object.keys(horse.custom_attributes as Record<string, unknown>).length > 0 && (
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                +{Object.keys(horse.custom_attributes as Record<string, unknown>).length}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Link href={`/horses/${horse.id}`}>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <Eye className="h-4 w-4" />
                              </Button>
                            </Link>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(horse)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500" onClick={() => handleDelete(horse.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              </div>
            </CardContent>
          </Card>

          {/* Create/Edit Dialog */}
          <Dialog open={showDialog} onOpenChange={setShowDialog}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <PawPrint className="h-5 w-5 text-[#1e3a5f]" />
                  {editingHorse ? "编辑马匹档案" : "新建马匹档案"}
                </DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-1 sm:grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>马匹编号 *</Label>
                    <Input
                      value={form.horse_number}
                      onChange={(e) => setForm({ ...form, horse_number: e.target.value })}
                      placeholder="如 H001"
                    />
                  </div>
                  <div>
                    <Label>马名 *</Label>
                    <Input
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="输入马名"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <Label>品种</Label>
                    <Input
                      value={form.breed}
                      onChange={(e) => setForm({ ...form, breed: e.target.value })}
                      placeholder="如 汉诺威"
                    />
                  </div>
                  <div>
                    <Label>年龄</Label>
                    <Input
                      type="number"
                      value={form.age}
                      onChange={(e) => setForm({ ...form, age: e.target.value })}
                      placeholder="岁"
                    />
                  </div>
                  <div>
                    <Label>性别</Label>
                    <Select value={form.gender} onValueChange={(v) => setForm({ ...form, gender: v })}>
                      <SelectTrigger><SelectValue placeholder="选择" /></SelectTrigger>
                      <SelectContent>
                        {GENDER_OPTIONS.map((g) => (
                          <SelectItem key={g} value={g}>{g}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>项目类型</Label>
                    <Input
                      value={form.discipline}
                      onChange={(e) => setForm({ ...form, discipline: e.target.value })}
                      placeholder="如 盛装舞步、障碍"
                    />
                  </div>
                  <div>
                    <Label>训练等级</Label>
                    <Input
                      value={form.training_level}
                      onChange={(e) => setForm({ ...form, training_level: e.target.value })}
                      placeholder="如 初级、中级"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>所属教练</Label>
                    <Input
                      value={form.coach}
                      onChange={(e) => setForm({ ...form, coach: e.target.value })}
                      placeholder="教练姓名"
                    />
                  </div>
                  <div>
                    <Label>所属马房</Label>
                    <Input
                      value={form.stable}
                      onChange={(e) => setForm({ ...form, stable: e.target.value })}
                      placeholder="马房名称"
                    />
                  </div>
                </div>
                <div>
                  <Label>既往伤病/备注</Label>
                  <Textarea
                    value={form.medical_notes}
                    onChange={(e) => setForm({ ...form, medical_notes: e.target.value })}
                    placeholder="既往伤病、特殊注意事项等"
                    rows={3}
                  />
                </div>
                {/* Custom Attributes */}
                {customAttrs.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-[#8b6914]">自定义属性</Label>
                    {customAttrs.map((attr, idx) => (
                      <div key={idx} className="flex gap-2 items-center">
                        <Input
                          value={attr.key}
                          onChange={(e) => {
                            const updated = [...customAttrs];
                            updated[idx] = { ...updated[idx], key: e.target.value };
                            setCustomAttrs(updated);
                          }}
                          placeholder="属性名"
                          className="flex-1"
                        />
                        <Input
                          value={attr.value}
                          onChange={(e) => {
                            const updated = [...customAttrs];
                            updated[idx] = { ...updated[idx], value: e.target.value };
                            setCustomAttrs(updated);
                          }}
                          placeholder="属性值"
                          className="flex-1"
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-400 shrink-0"
                          onClick={() => setCustomAttrs(customAttrs.filter((_, i) => i !== idx))}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full border-dashed text-gray-500"
                  onClick={() => setCustomAttrs([...customAttrs, { key: "", value: "" }])}
                >
                  <Plus className="h-3 w-3 mr-1" /> 添加自定义属性
                </Button>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowDialog(false)}>取消</Button>
                <Button onClick={handleSubmit} disabled={!form.horse_number || !form.name}>
                  {editingHorse ? "保存" : "创建"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Quick Entry Dialog */}
          <Dialog open={showQuickEntry} onOpenChange={setShowQuickEntry}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-[#8b6914]" />
                  快速录入马匹属性
                </DialogTitle>
              </DialogHeader>
              <p className="text-sm text-gray-500 -mt-2">
                一次性填写马匹的全部属性，带 <span className="text-red-500">*</span> 为必填项，其余按需填写
              </p>
              <QuickEntryForm
                onSubmit={async (data) => {
                  await fetch("/api/horses", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(data),
                  });
                  setShowQuickEntry(false);
                  fetchHorses();
                }}
                onCancel={() => setShowQuickEntry(false)}
              />
            </DialogContent>
          </Dialog>
        </div>
      </main>
    </div>
  );
}
