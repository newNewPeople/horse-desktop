import { AppSidebar } from "@/components/app-sidebar";
import Link from "next/link";
import { PawPrint, Video, Star, BarChart3, ArrowRight, Brain } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function HomePage() {
  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <AppSidebar />
      <main className="md:ml-56 pt-14 md:pt-0">
        <div className="p-4 md:p-6">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold text-[#1e3a5f]">工作台</h1>
            <p className="text-sm text-gray-500 mt-1">
              马术中心马匹运动数据采集与管理平台
            </p>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8">
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">马匹总数</p>
                    <p className="text-2xl font-semibold text-[#1e3a5f] mt-1">--</p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center">
                    <PawPrint className="h-5 w-5 text-[#1e3a5f]" />
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">采集记录</p>
                    <p className="text-2xl font-semibold text-[#1e3a5f] mt-1">--</p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-green-50 flex items-center justify-center">
                    <Video className="h-5 w-5 text-green-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">评分记录</p>
                    <p className="text-2xl font-semibold text-[#1e3a5f] mt-1">--</p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-amber-50 flex items-center justify-center">
                    <Star className="h-5 w-5 text-amber-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">趋势分析</p>
                    <p className="text-2xl font-semibold text-[#1e3a5f] mt-1">--</p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-purple-50 flex items-center justify-center">
                    <BarChart3 className="h-5 w-5 text-purple-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-6 md:mb-8">
            <Card className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <PawPrint className="h-4 w-4 text-[#1e3a5f]" />
                  马匹档案管理
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-500 mb-3">
                  为每匹马建立独立档案，记录马匹编号、品种、年龄、项目类型等信息
                </p>
                <Link href="/horses">
                  <Button variant="outline" size="sm" className="gap-1">
                    管理马匹 <ArrowRight className="h-3 w-3" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
            <Card className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Video className="h-4 w-4 text-green-600" />
                  视频采集上传
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-500 mb-3">
                  标准化视频采集流程，支持上传、标注、归档和回看
                </p>
                <Link href="/recordings/new">
                  <Button variant="outline" size="sm" className="gap-1">
                    新建采集 <ArrowRight className="h-3 w-3" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
            <Card className="hover:shadow-md transition-shadow border-[#1e3a5f]/20 bg-gradient-to-br from-white to-blue-50/30">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Brain className="h-4 w-4 text-[#1e3a5f]" />
                  AI 视频分析
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-500 mb-3">
                  AI 自动识别步态不对称、伤病风险，提供专业训练建议
                </p>
                <Link href="/analyze">
                  <Button size="sm" className="gap-1">
                    开始分析 <ArrowRight className="h-3 w-3" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
            <Card className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-600" />
                  人工评分评价
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-500 mb-3">
                  步态评分、疲劳评分、训练表现评分、视频质量评分
                </p>
                <Link href="/scores">
                  <Button variant="outline" size="sm" className="gap-1">
                    评分管理 <ArrowRight className="h-3 w-3" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Workflow Guide */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">数据采集工作流程</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3 flex-wrap">
                {[
                  { step: 1, label: "建立马匹档案", color: "bg-[#1e3a5f]" },
                  { step: 2, label: "标准化视频采集", color: "bg-[#2563eb]" },
                  { step: 3, label: "填写采集信息", color: "bg-green-600" },
                  { step: 4, label: "AI 视频分析", color: "bg-indigo-600" },
                  { step: 5, label: "添加标签与备注", color: "bg-amber-600" },
                  { step: 6, label: "视频回看与截图", color: "bg-purple-600" },
                  { step: 7, label: "人工评分评价", color: "bg-pink-600" },
                  { step: 8, label: "数据导出", color: "bg-gray-700" },
                ].map((item, i) => (
                  <div key={item.step} className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <div className={`h-7 w-7 rounded-full ${item.color} text-white text-xs flex items-center justify-center font-medium`}>
                        {item.step}
                      </div>
                      <span className="text-sm text-gray-700 whitespace-nowrap">{item.label}</span>
                    </div>
                    {i < 7 && <ArrowRight className="h-4 w-4 text-gray-300" />}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
