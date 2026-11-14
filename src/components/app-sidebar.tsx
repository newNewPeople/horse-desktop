"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  PawPrint,
  Video,
  Star,
  BarChart3,
  GitCompare,
  Download,
  LayoutDashboard,
  Brain,
  Menu,
  X,
  Settings,
} from "lucide-react";
import { useState, useEffect } from "react";

const navItems = [
  { href: "/", label: "工作台", icon: LayoutDashboard },
  { href: "/horses", label: "马匹档案", icon: PawPrint },
  { href: "/recordings", label: "采集管理", icon: Video },
  { href: "/analyze", label: "AI 视频分析", icon: Brain },
  { href: "/scores", label: "评分评价", icon: Star },
  { href: "/compare", label: "视频对比", icon: GitCompare },
  { href: "/trends", label: "数据分析", icon: BarChart3 },
  { href: "/export", label: "数据导出", icon: Download },
  { href: "/settings", label: "系统设置", icon: Settings },
];

export function AppSidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile sidebar on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Prevent body scroll when mobile sidebar is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const sidebarContent = (
    <>
      <div className="flex h-14 items-center border-b px-4">
        <PawPrint className="h-6 w-6 text-[#1e3a5f] mr-2" />
        <span className="font-semibold text-[#1e3a5f] text-sm leading-tight">
          马术中心数据平台
        </span>
      </div>
      <nav className="flex-1 overflow-y-auto py-2">
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors mx-2 rounded-md",
                isActive
                  ? "bg-[#1e3a5f] text-white"
                  : "text-gray-600 hover:bg-gray-100"
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t p-3 text-xs text-gray-400 text-center">
        v1.0 马术中心数据采集与管理
      </div>
    </>
  );

  return (
    <>
      {/* Mobile header bar */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-50 h-14 bg-white border-b flex items-center px-4">
        <button
          onClick={() => setMobileOpen(true)}
          className="p-1.5 -ml-1 rounded-md hover:bg-gray-100"
          aria-label="打开菜单"
        >
          <Menu className="h-5 w-5 text-[#1e3a5f]" />
        </button>
        <PawPrint className="h-5 w-5 text-[#1e3a5f] mx-2" />
        <span className="font-semibold text-[#1e3a5f] text-sm">
          马术中心数据平台
        </span>
      </header>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar drawer */}
      <aside
        className={cn(
          "md:hidden fixed left-0 top-0 z-50 h-screen w-64 border-r bg-white flex flex-col transition-transform duration-200",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-14 items-center border-b px-4 justify-between">
          <div className="flex items-center">
            <PawPrint className="h-6 w-6 text-[#1e3a5f] mr-2" />
            <span className="font-semibold text-[#1e3a5f] text-sm leading-tight">
              马术中心数据平台
            </span>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-md hover:bg-gray-100"
            aria-label="关闭菜单"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          {navItems.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors mx-2 rounded-md",
                  isActive
                    ? "bg-[#1e3a5f] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t p-3 text-xs text-gray-400 text-center">
          v1.0 马术中心数据采集与管理
        </div>
      </aside>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed left-0 top-0 z-40 h-screen w-56 border-r bg-white flex-col">
        {sidebarContent}
      </aside>
    </>
  );
}
