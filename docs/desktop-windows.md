# 马队 Windows 桌面壳（纯 exe）

场馆电脑**不需要**安装 Docker / Node / Python。安装后双击即可使用核心功能。

## 场馆使用

1. 从开发者处拿到安装包（`.exe`）或便携版。
2. 双击安装 / 运行 `马队分析系统`。
3. 首次启动会初始化本地数据库（可能稍慢），随后打开主界面。
4. **断网可用**：马匹档案、录像上传与回看、评分、对比、趋势、导出。
5. **AI 分析**：当前版本不打包本机大模型。未配置云模型或模型不可用时，会提示「当前无法使用 AI 分析…」，其它功能不受影响。

若 Windows SmartScreen 提示「已保护你的电脑」，选「更多信息」→「仍要运行」（未做代码签名时常见）。

数据保存在用户目录下的应用数据中（关闭软件不会丢）。日志在同目录 `logs/`。

## 发版（推荐）：GitHub Actions

在 Mac 上开发即可，**不必**本机装 Windows 再打包。

1. 打开仓库 GitHub → **Actions** → **Desktop Windows**
2. **Run workflow**（选好分支）→ 等待完成（约数十分钟）
3. 成功后可在仓库 **Releases** 下载 `desktop-v0.1.0` 的 exe；也可打开该次 run → **Artifacts** → 下载 `horse-desktop-<branch>-windows-x64`
4. 内含 NSIS 安装包与 portable 便携包，发给场馆

Workflow 会自动：

- 下载便携 PostgreSQL 到 `desktop/runtime/pgsql`
- PyInstaller 打包 `worker.exe`
- `pnpm desktop:dist:win` 产出 Electron Windows 包

对应文件：[`.github/workflows/desktop-windows.yml`](../.github/workflows/desktop-windows.yml)

## 开发者：日常联调（macOS / 本机）

```bash
docker compose up -d postgres
pnpm db:migrate
pnpm install
pnpm desktop:dev
```

壳子会连外部 Postgres；Next 用 `src/server.ts`（无构建产物时走开发启动）。

## 可选：本机 Windows 手动打包

一般用 Actions 即可。若要在 Windows 实机/虚拟机本地打：

```powershell
powershell -ExecutionPolicy Bypass -File desktop/scripts/prepare-windows-runtime.ps1
powershell -ExecutionPolicy Bypass -File desktop/scripts/build-worker-windows.ps1
pnpm install
pnpm desktop:dist:win
```

产物在 `desktop/dist/`。

## 验收清单

- [ ] Actions 手动 Run 成功，Artifact 可下载
- [ ] 干净 Windows（无 Docker/Node）安装后可打开
- [ ] 断网：新建马匹、上传本地视频、评分、导出
- [ ] 断网 / 无模型：点 AI 分析出现降级提示，不卡死
- [ ] 退出再打开，数据仍在
