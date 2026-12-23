#!/usr/bin/env node
/**
 * After `next build` (standalone), stage files Electron will ship.
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const standaloneDir = path.join(root, ".next", "standalone");
const staticDir = path.join(root, ".next", "static");
const publicDir = path.join(root, "public");

function copyDir(src, dest) {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required path: ${src}`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
}

function findStandaloneRoot(dir) {
  const direct = path.join(dir, "server.js");
  if (fs.existsSync(direct)) return dir;

  const queue = [dir];
  while (queue.length > 0) {
    const current = queue.shift();
    let entries = [];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      const nextDir = path.join(current, entry.name);
      if (fs.existsSync(path.join(nextDir, "server.js"))) {
        return nextDir;
      }
      queue.push(nextDir);
    }
  }
  return null;
}

function main() {
  if (!fs.existsSync(standaloneDir)) {
    throw new Error(
      "未找到 .next/standalone。请确认 next.config 已设置 output: 'standalone' 并先执行 pnpm build。"
    );
  }

  const standalone = findStandaloneRoot(standaloneDir);
  if (!standalone) {
    throw new Error(
      `未在 ${standaloneDir} 中找到 server.js。Next standalone 输出目录异常。`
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
