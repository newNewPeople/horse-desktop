"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Settings, Cpu, Key, Thermometer, Save, RotateCcw, CheckCircle2, Info } from "lucide-react";

interface SettingsData {
  llm_provider: string;
  llm_model: string;
  llm_api_key: string | null;
  llm_base_url: string | null;
  llm_temperature: number;
}

const PROVIDER_PRESETS: Record<string, { name: string; models: string[]; defaultBaseUrl: string; needsApiKey: boolean; visionNote?: string }> = {
  doubao: {
    name: "豆包 (Doubao)",
    models: [
      "doubao-seed-2-0-pro-260215",
      "doubao-pro-32k",
      "doubao-pro-128k",
      "doubao-lite-32k",
    ],
    defaultBaseUrl: "",
    needsApiKey: false,
    visionNote: "所有模型均支持图片/视频输入",
  },
  deepseek: {
    name: "DeepSeek",
    models: [
      "deepseek-chat",
      "deepseek-reasoner",
    ],
    defaultBaseUrl: "https://api.deepseek.com",
    needsApiKey: true,
    visionNote: "当前模型不支持图片输入，AI分析将仅基于文字",
  },
  openai: {
    name: "OpenAI",
    models: [
      "gpt-4o",
      "gpt-4o-mini",
      "gpt-4-turbo",
      "o1-mini",
    ],
    defaultBaseUrl: "https://api.openai.com/v1",
    needsApiKey: true,
    visionNote: "仅 GPT-4o / GPT-4-Turbo 支持图片输入",
  },
  zhipu: {
    name: "智谱 (GLM)",
    models: [
      "glm-4-plus",
      "glm-4-flash",
      "glm-4v-plus",
    ],
    defaultBaseUrl: "https://open.bigmodel.cn/api/paas/v4",
    needsApiKey: true,
    visionNote: "仅 GLM-4V-Plus 支持图片输入",
  },
  moonshot: {
    name: "Moonshot (Kimi)",
    models: [
      "moonshot-v1-8k",
      "moonshot-v1-32k",
      "moonshot-v1-128k",
    ],
    defaultBaseUrl: "https://api.moonshot.cn/v1",
    needsApiKey: true,
    visionNote: "当前模型不支持图片输入，AI分析将仅基于文字",
  },
  custom: {
    name: "自定义 (Custom)",
    models: [],
    defaultBaseUrl: "",
    needsApiKey: true,
  },
};

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsData>({
    llm_provider: "doubao",
    llm_model: "doubao-seed-2-0-pro-260215",
    llm_api_key: null,
    llm_base_url: null,
    llm_temperature: 0.3,
  });
  const [originalSettings, setOriginalSettings] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [customModel, setCustomModel] = useState("");

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      const json = await res.json();
      if (json.data) {
        const data = json.data as SettingsData;
        setSettings(data);
        setOriginalSettings(data);
        // If the model is not in the preset list, it's custom
        const preset = PROVIDER_PRESETS[data.llm_provider];
        if (preset && !preset.models.includes(data.llm_model)) {
          setCustomModel(data.llm_model);
        }
      }
    } catch (error) {
      console.error("Fetch settings error:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleProviderChange = (provider: string) => {
    const preset = PROVIDER_PRESETS[provider];
    const newSettings = { ...settings, llm_provider: provider };

    if (preset) {
      // Set default model
      if (preset.models.length > 0) {
        newSettings.llm_model = preset.models[0];
      }
      // Set default base URL (clear for doubao, set for others)
      newSettings.llm_base_url = preset.defaultBaseUrl || null;
      // Clear API key and base URL if provider doesn't need one
      if (!preset.needsApiKey) {
        newSettings.llm_api_key = null;
        newSettings.llm_base_url = null;
      }
    }

    setSettings(newSettings);
    setCustomModel("");
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    try {
      const payload = { ...settings };
      if (settings.llm_provider === "custom" && customModel) {
        payload.llm_model = customModel;
      }

      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (json.data) {
        setSettings(json.data as SettingsData);
        setOriginalSettings(json.data as SettingsData);
        setMessage({ type: "success", text: "设置已保存" });
      } else {
        setMessage({ type: "error", text: json.error || "保存失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "网络错误，保存失败" });
      console.error("Save settings error:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleResetToDefault = async () => {
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          llm_provider: "doubao",
          llm_model: "doubao-seed-2-0-pro-260215",
          llm_api_key: null,
          llm_base_url: null,
          llm_temperature: 0.3,
        }),
      });

      const json = await res.json();
      if (json.data) {
        setSettings(json.data as SettingsData);
        setOriginalSettings(json.data as SettingsData);
        setCustomModel("");
        setMessage({ type: "success", text: "已恢复默认设置" });
      } else {
        setMessage({ type: "error", text: json.error || "恢复失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "网络错误" });
      console.error("Reset settings error:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (originalSettings) {
      setSettings({ ...originalSettings });
      const preset = PROVIDER_PRESETS[originalSettings.llm_provider];
      if (preset && !preset.models.includes(originalSettings.llm_model)) {
        setCustomModel(originalSettings.llm_model);
      } else {
        setCustomModel("");
      }
    }
    setMessage(null);
  };

  const currentPreset = PROVIDER_PRESETS[settings.llm_provider];
  const hasChanges = originalSettings
    ? settings.llm_provider !== originalSettings.llm_provider ||
      settings.llm_model !== originalSettings.llm_model ||
      settings.llm_api_key !== originalSettings.llm_api_key ||
      settings.llm_base_url !== originalSettings.llm_base_url ||
      settings.llm_temperature !== originalSettings.llm_temperature
    : false;

  if (loading) {
    return (
      <div className="p-4 md:p-6 md:ml-56 pt-14 md:pt-0">
        <div className="max-w-2xl mx-auto">
          <p className="text-muted-foreground">加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 md:ml-56 pt-14 md:pt-0">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Settings className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-semibold">系统设置</h1>
            <p className="text-sm text-muted-foreground">配置AI模型和参数</p>
          </div>
        </div>

        {/* Model Provider */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Cpu className="h-4 w-4" />
              模型提供商
            </CardTitle>
            <CardDescription>选择AI大模型提供商和模型</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>提供商</Label>
              <Select
                value={settings.llm_provider}
                onValueChange={handleProviderChange}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PROVIDER_PRESETS).map(([key, preset]) => (
                    <SelectItem key={key} value={key}>
                      {preset.name}
                      {!preset.needsApiKey && key === "doubao" && " (默认，无需API Key)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>模型</Label>
              {currentPreset?.models.length ? (
                <Select
                  value={settings.llm_model}
                  onValueChange={(v) => setSettings({ ...settings, llm_model: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {currentPreset.models.map((model) => (
                      <SelectItem key={model} value={model}>
                        {model}
                      </SelectItem>
                    ))}
                    <SelectItem value="__custom__">自定义模型...</SelectItem>
                  </SelectContent>
                  </Select>
              ) : (
                <></>
              )}
              {(settings.llm_model === "__custom__" || !currentPreset?.models.length) && (
                <Input
                  placeholder="输入自定义模型名称，如 gpt-4-1106-preview"
                  value={customModel}
                  onChange={(e) => {
                    setCustomModel(e.target.value);
                    setSettings({ ...settings, llm_model: e.target.value });
                  }}
                />
              )}
            </div>

            {settings.llm_provider === "doubao" && (
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  豆包模型使用平台内置凭证，无需额外配置API Key即可使用。
                </AlertDescription>
              </Alert>
            )}

            {currentPreset?.visionNote && settings.llm_provider !== "doubao" && (
              <Alert variant={currentPreset.visionNote.includes("不支持") ? "destructive" : "default"}>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  {currentPreset.visionNote}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* API Key */}
        {currentPreset?.needsApiKey && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Key className="h-4 w-4" />
                API 密钥
              </CardTitle>
              <CardDescription>配置模型提供商的API密钥</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>API Key</Label>
                <Input
                  type="password"
                  placeholder={settings.llm_api_key || "输入API Key"}
                  onChange={(e) => setSettings({ ...settings, llm_api_key: e.target.value || null })}
                />
                {settings.llm_api_key && settings.llm_api_key.startsWith("****") && (
                  <p className="text-xs text-muted-foreground">
                    当前已设置密钥（{settings.llm_api_key}），留空则保持不变
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>API Base URL</Label>
                <Input
                  placeholder={currentPreset.defaultBaseUrl || "输入API地址"}
                  value={settings.llm_base_url || ""}
                  onChange={(e) => setSettings({ ...settings, llm_base_url: e.target.value || null })}
                />
                <p className="text-xs text-muted-foreground">
                  留空则使用默认地址：{currentPreset.defaultBaseUrl || "无"}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Parameters */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Thermometer className="h-4 w-4" />
              模型参数
            </CardTitle>
            <CardDescription>调整模型生成参数</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Temperature（创造性）</Label>
                <Badge variant="outline">{settings.llm_temperature.toFixed(1)}</Badge>
              </div>
              <Slider
                value={[settings.llm_temperature]}
                onValueChange={([v]) => setSettings({ ...settings, llm_temperature: v })}
                min={0}
                max={1}
                step={0.1}
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>精确（0）</span>
                <span>平衡（0.3）</span>
                <span>创造（1）</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex items-center gap-3 pt-2">
          <Button onClick={handleSave} disabled={saving || !hasChanges}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? "保存中..." : "保存设置"}
          </Button>
          <Button variant="outline" onClick={handleReset} disabled={!hasChanges}>
            <RotateCcw className="h-4 w-4 mr-2" />
            撤销修改
          </Button>
          <Button variant="ghost" onClick={handleResetToDefault} disabled={saving}>
            <RotateCcw className="h-4 w-4 mr-2" />
            恢复默认
          </Button>
          {message && (
            <div className="flex items-center gap-1 text-sm">
              {message.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              ) : null}
              <span className={message.type === "success" ? "text-green-600" : "text-red-500"}>
                {message.text}
              </span>
            </div>
          )}
        </div>

        {/* Current config summary */}
        <Card className="bg-muted/30">
          <CardContent className="pt-4">
            <h3 className="text-sm font-medium mb-2">当前配置</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">提供商：</span>
                <span className="font-medium">{currentPreset?.name || settings.llm_provider}</span>
              </div>
              <div>
                <span className="text-muted-foreground">模型：</span>
                <span className="font-mono text-xs">{settings.llm_model}</span>
              </div>
              <div>
                <span className="text-muted-foreground">密钥：</span>
                <span>{settings.llm_api_key ? settings.llm_api_key : "使用平台内置凭证"}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Temperature：</span>
                <span>{settings.llm_temperature}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
