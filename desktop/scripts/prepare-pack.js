#!/usr/bin/env node
/**
 * After `next build` (standalone), stage files Electron will ship.
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const standalone = path.join(root, ".next", "standalone");
const staticDir = path.join(root, ".next", "static");
const publicDir = path.join(root, "public");

function copyDir(src, dest) {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required path: ${src}`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
}

function main() {
  if (!fs.existsSync(standalone)) {
    throw new Error(
      "未找到 .next/standalone。请确认 next.config 已设置 output: 'standalone' 并先执行 pnpm build。"
    );
  }

  const staticDest = path.join(standalone, ".next", "static");
  const publicDest = path.join(standalone, "public");
  copyDir(staticDir, staticDest);
  if (fs.existsSync(publicDir)) {
    copyDir(publicDir, publicDest);
  }

  // Ensure drizzle migrations travel with the pack via electron-builder extraResources
  const drizzle = path.join(root, "drizzle");
  if (!fs.existsSync(drizzle)) {
    console.warn("警告: 未找到 drizzle/ 目录");
  }

  const runtime = path.join(root, "desktop", "runtime");
  const marker = path.join(runtime, "pgsql", "bin");
  if (!fs.existsSync(marker)) {
    console.warn(
      "警告: desktop/runtime/pgsql 未准备。Windows 纯 exe 需要先运行 prepare-windows-runtime 脚本。"
    );
  }

  console.log("prepare-pack complete:", {
    standalone,
    staticDest,
    publicDest,
  });
}

main();
