# Desktop runtime（Windows 纯 exe 依赖）

安装包通过 `electron-builder` 的 `extraResources` 打进：

```text
runtime/
  pgsql/          # 便携 PostgreSQL（必需）
  worker/         # worker.exe（CI / 本地脚本生成）
  node/           # 可选；打包后一般用 Electron 的 ELECTRON_RUN_AS_NODE
```

## 推荐：GitHub Actions 自动准备

发版请走仓库 Actions → **Desktop Windows**（见 [docs/desktop-windows.md](../../docs/desktop-windows.md)）。  
CI 会调用本目录旁的脚本自动下载 Postgres 并打包 `worker.exe`，无需把二进制提交进 git。

## 本机准备 PostgreSQL（Windows）

```powershell
powershell -ExecutionPolicy Bypass -File desktop/scripts/prepare-windows-runtime.ps1
```

## 本机准备 Worker（Windows）

```powershell
powershell -ExecutionPolicy Bypass -File desktop/scripts/build-worker-windows.ps1
```

产物：`desktop/runtime/worker/worker.exe`。

## 开发机（macOS）联调

不必准备 `runtime/pgsql`。先起外部库：

```bash
docker compose up -d postgres
pnpm db:migrate
pnpm desktop:dev
```

壳子会检测不到内嵌 Postgres，自动连 `127.0.0.1:5432`。
