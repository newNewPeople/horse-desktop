# 马匹 AI 分析平台 — 研发总览

> **受众**：研发、AI 工程、系统管理员  
> **版本**：v1.0 · 2026-07-12  
> **核心原则**：先不训练模型，用现有数据把系统「调教」到可用；积累 Golden 标准答案后再做 LLM 微调。

本文档整合 `docs/` 下全部技术文档，按 **演进路线（阶段 A → B → C）** 组织，并标注 **已实现 / 未实现 / 下一步 / 原因**。业务操作手册见 [simple-usage-guide.md](./simple-usage-guide.md)。

---

## 目录

1. [演进路线总览](#1-演进路线总览)
2. [系统架构（当前基线）](#2-系统架构当前基线)
3. [模型选型结论](#3-模型选型结论)
4. [实现状态总表](#4-实现状态总表)
5. [阶段 A：不调模型，先「调教」](#5-阶段-a不调模型先调教)
6. [Golden 数据集与微调准备](#6-golden-数据集与微调准备)
7. [阶段 B：火山方舟 LLM 微调](#7-阶段-b火山方舟-llm-微调)
8. [阶段 C（可选）：专用视觉模型](#8-阶段-c可选专用视觉模型)
9. [数据资产与表结构](#9-数据资产与表结构)
10. [代码与文档索引](#10-代码与文档索引)
11. [下一步行动清单](#11-下一步行动清单)
12. [外部学习对照表（AI Agent 系列）](#12-外部学习对照表ai-agent-系列)

---

## 1. 演进路线总览

```mermaid
flowchart LR
    subgraph phaseA [阶段 A：调教 1-4 周]
        P[Prompt 优化]
        F[Few-shot 样例]
        R[RAG 检索]
        L[人工反馈闭环]
    end

    subgraph phaseB [阶段 B：微调 4-8 周+]
        D[导出 Golden 数据集]
        T[火山方舟 SFT]
        E[新接入点 ep-xxx]
    end

    subgraph phaseC [阶段 C：可选]
        CV[专用视觉模型]
    end

    phaseA --> phaseB
    phaseB --> phaseC
```

| 阶段 | 是否改模型权重 | 周期 | 目标 | 当前进度 |
|------|----------------|------|------|----------|
| **A. 调教** | 否 | 1～4 周 | 快速验证，输出贴近团队标准 | **部分完成**（闭环 MVP 已落地，Prompt/RAG 待做） |
| **B. 微调** | 是（SFT） | 4～8 周+ | 稳定、可复现的领域风格与格式 | **准备中**（导出链路已有，缺数据量与多模态 JSONL） |
| **C. 视觉模型** | 是（CV） | 月级 | 可量化指标（对称性、跛行概率） | **未开始**（远期方向） |

**推荐顺序：**

```
Prompt → Few-shot → 评审闭环 → RAG →（Golden ≥300）微调 →（可选）CV
```

**手段对比：**

| 手段 | 改权重 | 数据需求 | 成本 | 见效 | 状态 |
|------|--------|----------|------|------|------|
| Prompt 优化 | 否 | 5～10 例共识 | 极低 | 天级 | 未做团队定制 |
| Few-shot | 否 | 2～3 例 Golden | 低 | 天级 | 未接入 |
| RAG | 否 | 50+ 历史记录 | 中 | 周级 | 未开始 |
| 反馈闭环 | 否 | 持续 | 低 | 持续 | **MVP 已完成** |
| LLM 微调 | 是 | 300+ Golden | 高 | 周～月级 | 等待数据 |
| CV 自研 | 是 | 大量标注 | 很高 | 月级 | 未规划 |

---

## 2. 系统架构（当前基线）

AI 视频分析的重计算（抽帧、多模态 LLM、结果写库）已从 Next.js 迁移到独立 Python 微服务。Next.js 负责 UI、BFF、任务创建与状态查询。

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BFF as Next.js_BFF
    participant PY as Python_Worker
    participant DB as Supabase
    participant S3 as S3
    participant LLM as Doubao_API

    FE->>BFF: POST /api/analyze
    BFF->>DB: INSERT ai_analyses status=processing
    BFF->>PY: POST /v1/tasks/analyze
    BFF-->>FE: 200 data + message
    PY->>S3: 预签名 URL 读视频
    PY->>PY: ffmpeg 抽 12 帧
    PY->>LLM: 多模态 chat/completions
    PY->>DB: UPDATE status=completed/failed
    FE->>BFF: GET 轮询 /api/analyze/{id}
    BFF->>DB: SELECT ai_analyses
    BFF-->>FE: status + 结果
```

### 2.1 职责边界

| 组件 | 负责 | 不负责 |
|------|------|--------|
| Next.js 前端 | UI、轮询、展示、评审/Golden UI | 视频分析计算 |
| Next.js BFF (`src/app/api/analyze/`) | 创建任务、转发 Python、查库、评审/Golden/导出 | 抽帧、LLM |
| Python Worker (`horse-analysis-worker/`) | 抽帧、LLM、写 `ai_analyses` | 页面、上传、CRUD |
| `/api/analyze/chat` | 仍由 Next.js + OpenAI 兼容 API 处理 | — |

### 2.2 已实现链路

| 环节 | 实现 | 关键文件 |
|------|------|----------|
| 创建分析任务 | BFF 插入 `ai_analyses`，转发 Worker | `src/app/api/analyze/route.ts` |
| Worker 异步执行 | FastAPI `BackgroundTasks` | `horse-analysis-worker/app/routers/tasks.py` |
| 视频读取 | S3 预签名 URL | `horse-analysis-worker/app/storage/s3.py` |
| 抽帧 | `ffprobe` + `ffmpeg` 均匀 12 帧 | `horse-analysis-worker/app/services/frame_extractor.py` |
| Prompt 构造 | system/user prompt | `horse-analysis-worker/app/services/prompt_builder.py` |
| 模型调用 | OpenAI-compatible `chat/completions` | `horse-analysis-worker/app/services/llm_client.py` |
| 结果解析 | JSON + Markdown 建议 | `horse-analysis-worker/app/services/response_parser.py` |
| 写库展示 | 更新 `ai_analyses`，前端轮询 | `analyzer.py`、`src/app/analyze/page.tsx` |
| 人工复核 | 修订、Golden 标记、JSONL 导出 | `review/`、`golden/`、`dataset/export/` |

### 2.3 环境变量速查

**Next.js（项目根 `.env`）**

| 变量 | 说明 |
|------|------|
| `PYTHON_SERVICE_URL` | Python 服务地址，如 `http://localhost:8000` |
| `INTERNAL_SERVICE_TOKEN` | 与 Worker 共享的内网密钥 |

**Python Worker（`horse-analysis-worker/.env`）**

| 变量 | 说明 | 默认 |
|------|------|------|
| `DOUBAO_API_KEY` | 火山方舟 API Key | — |
| `DOUBAO_MODEL` | 模型接入点 | `doubao-seed-2-0-pro-260215` |
| `FRAME_EXTRACT_COUNT` | 抽帧数量 | `12` |
| `S3_*` | 可选对象存储（`STORAGE_BACKEND=s3` 时） | — |
| `DATABASE_URL` | Postgres 连接串 | 本地默认见 `.env.example` |

### 2.4 本地启动

```bash
# 1. 配置 Worker
cp horse-analysis-worker/.env.example horse-analysis-worker/.env

# 2. 启动 Python Worker
docker compose up -d python-worker
curl http://localhost:8000/health   # 期望 status: ok

# 3. 启动 Next.js
pnpm install && pnpm dev
# 浏览器 http://localhost:5000
```

生产部署：Next.js 与 Python Worker 分别部署；Worker 建议内网访问，共享 `INTERNAL_SERVICE_TOKEN` 与 `DATABASE_URL`。

---

## 3. 模型选型结论

当前默认模型：**火山方舟 Doubao Seed 2.0 Pro**（`doubao-seed-2-0-pro-260215`），12 帧均匀抽帧 + base64 图片输入。

| 优先级 | 方案 | 结论 | 状态 |
|--------|------|------|------|
| **P0** | Doubao Seed 2.0 Pro | MVP 默认，已接入、改造成本最低、中文报告匹配 | **当前使用** |
| P1 | Gemini Flash / Pro | A/B 候选，原生视频理解、时间戳定位 | 未接入 |
| P2 | OpenAI 视觉模型 | 质量对照组 | 未接入 |

**为什么继续用 Doubao：**

1. 链路已跑通，切换成本最低
2. Worker 已按 OpenAI-compatible 组织，便于后续扩展 provider
3. 当前瓶颈是 **样例集、评审口径、抽帧策略**，不是 API 能否调用
4. 评审修订与 Golden 闭环已可用，可立即开始积累训练数据

**进入 A/B 测试的前置条件（均未满足）：**

- [ ] 固定 3～5 段代表性样例视频 + 专家标准答案
- [ ] Doubao 基线跑完并保存原始输出
- [ ] Worker 记录延迟与 token/cost
- [ ] Provider 抽象层（`llm_providers/`）

**当前基线限制与建议：**

| 限制 | 影响 | 建议阶段 |
|------|------|----------|
| 均匀抽帧，不识别步态周期 | 可能错过关键触地瞬间 | 阶段 A 后期 / 阶段 C |
| 输出无 `timestamp_seconds` | 前端难做「问题 → 时间轴跳转」 | 阶段 A（schema 扩展） |
| 无正式样例测试集 | 不能稳定比较模型 | 阶段 A 第 1 周 |
| 无 provider 抽象 | 切换 Gemini/OpenAI 需改 `llm_client.py` | A/B 前 |
| 成本/延迟未落库 | 无法量化 SLA 与单次成本 | A/B 前 |

---

## 4. 实现状态总表

> 以代码仓库 **2026-07-12** 为准。✅ 已实现 · 🟡 部分完成 · ❌ 未实现

### 4.1 平台基础能力

| 能力 | 状态 | 说明 |
|------|------|------|
| 马匹档案 CRUD | ✅ | `src/app/horses/` |
| 视频采集与上传 | ✅ | S3 预签名上传 |
| 视频回看与截图 | ✅ | 含时间戳截图 |
| 人工评分 | ✅ | `scores` 表，含 `review_notes` |
| 视频对比 | ✅ | `src/app/compare/` |
| 趋势分析 | ✅ | 依赖人工评分数据 |
| 业务数据导出（Excel/CSV/PDF） | ✅ | `src/app/api/export/` |
| 用户权限管理 | ✅ | 基础 `users` 表 |
| IMU/肌电传感器 | 🟡 | `sensor_data` 表已预留，无采集/UI |
| 标签系统 | ✅ | `tags` + `recording_tags` |

### 4.2 AI 分析链路

| 能力 | 状态 | 说明 |
|------|------|------|
| Python Worker 微服务 | ✅ | FastAPI + Docker |
| LangGraph 分析引擎 | 🟡 | `ANALYSIS_ENGINE=langgraph` 启用，默认 `legacy` |
| 12 帧均匀抽帧 | ✅ | `frame_extractor.py` |
| Doubao 多模态调用 | ✅ | `llm_client.py`（legacy）/ LangChain ChatOpenAI（langgraph） |
| 三种分析类型 | ✅ | comprehensive / gait / injury |
| 前端轮询与结果展示 | ✅ | `analyze/page.tsx` |
| AI 对话（chat） | 🟡 | Next.js OpenAI 兼容 API；Worker 新增 `POST /v1/tasks/chat` |
| 关键帧 / 运动差分抽帧 | ❌ | 均匀抽帧可能漏关键帧 |
| 输出时间戳定位 (`findings[].timestamp_seconds`) | ❌ | schema 未扩展 |
| Provider 抽象（Doubao/Gemini/OpenAI） | 🟡 | `app/agent/llm_providers/`，当前仅 doubao |
| 延迟/token/成本落库 | 🟡 | langgraph 写入 `analysis_metrics`（需 SQL 003） |
| Celery + Redis 任务队列 | ❌ | 当前 `BackgroundTasks`，量大时需升级 |

### 4.3 阶段 A：调教能力

| 能力 | 状态 | 下一步 | 为什么 |
|------|------|--------|--------|
| **Prompt 团队定制规则** | ❌ | 与评审员对齐 1 页标准，写入 `prompt_builder.py` system prompt | 最快见效、零训练成本；当前为通用「马术专家」模板 |
| **Few-shot 样例** | ❌ | 选 2～3 条 Golden 脱敏，追加到 user prompt | 让模型模仿输出深度与 JSON 结构；2～3 个足够 |
| **RAG 向量检索** | 🟡 | 代码已接入 LangGraph；需 SQL 002 + `scripts/index_rag.py` + `RAG_ENABLED=true` | 索引 ≥50 条后自动启用检索 |
| **人工反馈闭环** | ✅ | 持续积累 Golden | MVP 已落地（见 §6） |
| **双人评审一致率统计** | ❌ | 产品流程 + 统计脚本 | 微调前需 >80% 一致率，避免标注噪声 |
| **正式样例测试集（V01-V05）** | ❌ | 固定 5 段视频 + 专家答案 | 模型选型与 Prompt 迭代的基础 |

### 4.4 Golden 数据集与微调准备

| 能力 | 状态 | 下一步 | 为什么 |
|------|------|--------|--------|
| DB 字段（`is_golden`、`revised_*` 等） | 🟡 | **在 Supabase 执行** [`001_ai_analyses_golden.sql`](./sql/001_ai_analyses_golden.sql) | 代码/schema 已有，生产库需手动迁移 |
| Drizzle Schema 定义 | ✅ | — | `schema.ts` → `aiAnalyses` |
| 修订 API `PUT .../review` | ✅ | — | |
| Golden API `POST/DELETE .../golden` | ✅ | — | |
| 分析页评审 UI | ✅ | — | 修订 JSON/建议、Golden 徽章 |
| JSONL 导出 API | ✅ | — | `GET /api/dataset/export?format=jsonl` |
| 导出页 Golden 入口 | ✅ | — | `export/page.tsx` |
| 多模态 JSONL（含 12 帧 URL） | ❌ | Python 离线脚本从 `video_key` 重抽帧 | MVP 仅 text + metadata；SFT 必须补图 |
| train/val 自动划分 | ❌ | 按 `horse_id` 分组防泄漏 | 微调前必须 |
| `scores.reviewed_analysis_id` 强绑定 | ❌ | 可选字段，关联评分与具体分析 | 当前 scores 仅关联 recording |
| Golden 数据量 ≥300 | ❌ | 按 SOP 持续标注 | 微调最低门槛 |

### 4.5 阶段 B/C

| 能力 | 状态 | 说明 |
|------|------|------|
| 火山方舟 SFT 训练 | ❌ | 等 Golden ≥300 + 多模态 JSONL |
| 微调后接入点切换 | 🟡 | 仅改 `DOUBAO_MODEL=ep-xxx`，代码无需改 |
| 离线/线上 A/B 评估 | ❌ | 需 holdout 集 + 盲评流程 |
| 专用 CV/关键点模型 | ❌ | 阶段 C 远期 |

---

## 5. 阶段 A：不调模型，先「调教」

### 5.1 整体流程

```mermaid
flowchart TB
    subgraph collect [数据积累 持续]
        V[上传视频 recordings]
        S[人工评分 scores]
        A[AI 分析 ai_analyses]
        E[专家修订 / review_notes]
    end

    subgraph tune [调教手段]
        P[1. Prompt 规则]
        F[2. Few-shot 样例]
        R[3. RAG 相似案例]
    end

    subgraph run [一次新分析]
        N[新 recording 进入]
        N --> R
        R --> P
        P --> F
        F --> LLM[豆包多模态 API]
        LLM --> OUT[ai_analyses 结果]
    end

    subgraph loop [反馈闭环 ✅ 已实现]
        OUT --> REV{评审员审阅}
        REV -->|通过| OK[标记可参考]
        REV -->|修改| GOLD[Golden 标准答案]
        GOLD --> F
        GOLD --> R
        GOLD --> FT[阶段 B 微调数据集]
    end

    collect --> tune
    collect --> loop
```

### 5.2 步骤 1：Prompt 优化 — ❌ 未做

**目标：** 把通用「马术专家」变成**团队评审标准**。

**操作位置：** `horse-analysis-worker/app/services/prompt_builder.py` → `build_system_prompt()`

**当前状态：** 仅有通用 JSON schema 与安全边界（「无法清晰观察到则不猜测」），**无团队定制规则**。

**下一步：**

1. 收集 5～10 份专家认可的分析（或「人工评分 + review_notes」）
2. 提炼共识规则，例如：
   - `symmetry_score` 1～10 打分口径
   - 什么情况必须写「建议兽医复检」
   - 沙地/潮湿地面对判断的影响
   - 固定术语（直线正向、训练前/后等）
3. 写入 system prompt 固定段落
4. 用真实视频跑 5～10 次对比改前/改后

**示例规则片段：**

```text
【团队评审标准】
- symmetry_score：左右步幅差异明显 (>15%) 时不超过 6 分
- 地面潮湿时，降低对「滑步/失稳」的 severity 判定
- injury_analysis 中 confidence 为「高」时，必须列出至少 2 条 indicators
- 凡涉及疑似跛行，recommendations 中必须包含「建议兽医进一步检查」
```

**为什么先做：** 成本为零、天级见效，是所有后续手段（Few-shot、RAG、微调）的前置基础。

### 5.3 步骤 2：Few-shot 样例 — ❌ 未做

**目标：** 让模型模仿输出深度、JSON 结构、Markdown 建议写法。

**下一步：**

1. 从 `ai_analyses`（`status=completed`，最好 `is_golden=true`）选 2～3 条
2. 脱敏（马名 →「马匹 A」、编号打码）
3. 存为静态配置（JSON/YAML）或 `golden_examples` 表
4. 在 `build_user_prompt()` 末尾追加范例

**注意：** 2～3 个足够；过多占用 Token。每月用新 Golden 替换过时范例。

**为什么：** 在 Prompt 规则之上，用真实范例约束输出格式，比纯规则描述更有效。

### 5.4 步骤 3：RAG 检索增强 — ❌ 未做

**前置：** 历史记录 >50 条后启动。

**索引文档来源：** `recordings` + `horses` + `scores` + `ai_analyses.suggestions`（截断）+ `scores.review_notes`

**RAG 流程：**

```mermaid
sequenceDiagram
    participant PY as Python Worker
    participant DB as Supabase
    participant Vec as 向量库
    participant LLM as 豆包

    PY->>DB: 读当前 recording + horse + scores
    PY->>PY: 构造检索 query 文本
    PY->>Vec: Top-K 相似案例 K=3
    Vec-->>PY: 历史案例片段
    PY->>PY: prompt = 规则 + RAG案例 + Few-shot + 当前帧
    PY->>LLM: 多模态 chat/completions
    LLM-->>PY: 分析报告
    PY->>DB: UPDATE ai_analyses
```

**技术选型：** Embedding API + Supabase **pgvector** / Chroma / Milvus

**为什么：** 相似场景（同项目、同地面）自动引用历史判断，无需训练即可提升一致性。

### 5.5 步骤 4：人工反馈闭环 — ✅ MVP 已完成

见 [§6 Golden 数据集与微调准备](#6-golden-数据集与微调准备)。

### 5.6 阶段 A 时间表

| 周次 | 任务 | 状态 | 改动范围 |
|------|------|------|----------|
| 第 1 周 | 定评审标准，改 system prompt | ❌ | `prompt_builder.py` |
| 第 1 周 | 选 2 个 Golden 样例，接入 Few-shot | ❌ | `prompt_builder.py` 或配置 |
| 第 2 周 | 建立评审 SOP，规范 `review_notes` | 🟡 | 流程文档已有，需团队执行 |
| 第 2～3 周 | RAG 原型 | ❌ | Python worker 新模块 |
| 第 3～4 周 | Golden 标记 + 导出 | ✅ | DB + API + UI 已完成 |
| 持续 | 每月更新 Few-shot 池与 RAG 索引 | ❌ | 运维 |

---

## 6. Golden 数据集与微调准备

### 6.1 已实现能力（MVP）

```mermaid
flowchart LR
    AI[AI 分析 completed] --> REV[评审员修订]
    REV --> SAVE[PUT /api/analyze/id/review]
    SAVE --> GOLD[POST 标记 is_golden]
    GOLD --> EXP[GET /api/dataset/export?format=jsonl]
    EXP --> JSONL[golden_dataset.jsonl]
    JSONL --> FT[将来: 火山方舟 SFT]
```

#### 数据库

迁移脚本：[`docs/sql/001_ai_analyses_golden.sql`](./sql/001_ai_analyses_golden.sql)

| 字段 | 类型 | 说明 |
|------|------|------|
| `review_status` | varchar | pending / approved / revised |
| `is_golden` | boolean | 是否纳入训练集 |
| `golden_by` | varchar | 标 Golden 的评审员 |
| `golden_at` | timestamptz | 标 Golden 时间 |
| `revised_gait_analysis` | jsonb | 修订后步态 |
| `revised_injury_analysis` | jsonb | 修订后伤病 |
| `revised_overall_assessment` | jsonb | 修订后整体评估 |
| `revised_suggestions` | text | 修订后 Markdown 建议 |
| `review_notes` | text | 评审说明 |

> ⚠️ **待运维操作：** 若 Supabase 生产库尚未执行迁移，需在 SQL Editor 手动运行上述脚本。代码侧 Drizzle Schema 已同步定义。

#### API

| 接口 | 说明 | 文件 |
|------|------|------|
| `PUT /api/analyze/[id]/review` | 保存修订版分析 | `review/route.ts` |
| `POST /api/analyze/[id]/golden` | 标记 Golden（需 `golden_by`） | `golden/route.ts` |
| `DELETE /api/analyze/[id]/golden` | 取消 Golden | `golden/route.ts` |
| `GET /api/dataset/export?format=jsonl` | 导出 Golden JSONL | `dataset/export/route.ts` |

#### 前端

- **AI 分析页**：修订报告、纳入训练集、Golden/修订状态徽章
- **数据导出页**：「Golden 训练集 (.jsonl)」按钮

### 6.2 评审 SOP

1. AI 分析完成 → 评审员打开 **AI 视频分析** 页
2. 逐步态/伤病/建议是否与视频一致
3. 不一致：点击「修订报告」，修改 JSON 或建议文本，保存
4. 确认无误：点击「纳入训练集」，填写评审员姓名
5. 若 AI 原稿可直接使用：勾选「确认 AI 原稿无误」后标 Golden
6. 每周在 **数据导出** 页下载 JSONL，检查条数与抽样质量

**Golden 准入标准：**

- 视频与描述一致，分析无明显事实错误
- 结构化字段（步态/伤病/评估）完整
- 涉及伤病时必须含「建议兽医进一步检查」类表述
- 已由研究人员或教练确认

### 6.3 JSONL 格式（当前 MVP）

每条记录结构：

```json
{
  "messages": [
    { "role": "system", "content": "你是马匹步态分析专家…" },
    { "role": "user", "content": "请对以下马匹视频帧进行…（文本上下文）" },
    { "role": "assistant", "content": "```json\n{ \"gait_analysis\": … }\n```" }
  ],
  "metadata": {
    "analysis_id": "…",
    "recording_id": "…",
    "video_key": "videos/…",
    "analysis_type": "comprehensive",
    "is_golden": true,
    "golden_by": "张教练",
    "frame_note": "训练时需按 FRAME_EXTRACT_COUNT 从 video_key 重抽帧"
  }
}
```

- `assistant` 内容优先使用 `revised_*` 修订版
- **MVP 的 user 消息仅为文本，不含 12 帧图片 URL**

### 6.4 未实现：微调前必须补齐

| 缺口 | 怎么做 | 为什么 |
|------|--------|--------|
| **多模态 JSONL** | Python 离线脚本：读 `video_key` → ffmpeg 抽 12 帧 → 生成 presigned URL → merge 到 JSONL | 火山方舟 SFT 需要 image_url 输入 |
| **train/val 划分** | 导出 API 增加 `split=train\|val`，按 `horse_id` 分组 | 防止同一匹马泄漏到验证集 |
| **数据质量校验** | 导出前检查 JSON 完整性、必填字段、安全条款 | 避免脏数据进训练 |
| **Golden 数据量** | 按 SOP 持续标注至 ≥300 条 | 低于此量微调易过拟合 |

---

## 7. 阶段 B：火山方舟 LLM 微调

### 7.1 进入条件（建议同时满足）

| 条件 | 阈值 | 当前 |
|------|------|------|
| Golden 样本量 | ≥ 300（500+ 更稳） | ❌ 刚起步 |
| 阶段 A 稳定运行 | ≥ 4 周，Prompt + RAG 迭代 ≥2 版 | ❌ Prompt/RAG 未做 |
| 评审一致性 | 双人评审一致率 >80% | ❌ 无流程 |
| 仍有明确短板 | 术语、格式、领域判断 | 待验证 |
| 多模态 JSONL | 含帧 URL | ❌ 仅 text MVP |

**若数据不足，继续阶段 A，不要过早微调。**

### 7.2 微调流程

```mermaid
flowchart TB
    EXP[阶段 A 积累 Golden] --> JSONL[导出 JSONL 训练集]
    JSONL --> SCRIPT[离线补帧脚本]
    SCRIPT --> FULL[完整多模态 JSONL]
    FULL --> UP[上传火山方舟 SFT]
    UP --> TRAIN[基座 Seed-2.0-pro]
    TRAIN --> EP[新推理接入点 ep-xxx]
    EP --> ENV[DOUBAO_MODEL=ep-xxx]
    ENV --> EVAL[离线评估 + 线上 A/B]
```

**控制台步骤：**

1. 登录 [火山引擎方舟](https://console.volcengine.com/ark)
2. 模型定制 / 微调（SFT）→ 选择 **Doubao-Seed-2.0-pro**
3. 上传 train/val JSONL（多模态格式以平台最新文档为准）
4. 提交训练 → 获得新接入点 `ep-xxxxxxxx`
5. 更新 `horse-analysis-worker/.env`：`DOUBAO_MODEL=ep-xxx`
6. 重启 Worker，对比 holdout 视频

### 7.3 与现有架构的衔接

微调 **不改变代码结构**，仅替换模型接入点：

| 组件 | 是否改动 |
|------|----------|
| `llm_client.py` | 通常不改 |
| `prompt_builder.py` | 可 **简化**（模型已内化部分规则），保留安全禁忌 |
| RAG | 可选保留（微调 + RAG 可叠加） |
| Few-shot | 微调后可 **减少或移除** 以省 Token |
| Next.js / 前端 | 不改 |

### 7.4 评估方法

**离线：** 10% Golden holdout → JSON 可解析率、字段完整率、人工盲评

**线上：** 同一视频旧/新接入点双盲打分；监控 `failed` 比例、耗时、Token 成本

---

## 8. 阶段 C（可选）：专用视觉模型

若未来需要 **可量化、可重复** 的步态指标（而非仅自然语言报告）：

```
视频 → 抽帧 → 关键点/分割模型 → 时序指标 →（可选）再交给 LLM 写报告
```

- 与 LLM 微调 **互补**：CV 出数字，LLM 出解读
- 需独立标注与训练 pipeline
- `sensor_data` 表已预留，可未来融合 IMU/肌电多模态

**触发条件：** 所有通用多模态模型对跛行判断仍不稳定（见模型选型 §6.3 决策规则）

---

## 9. 数据资产与表结构

系统已在持续产生可用于「调教」和「微调」的数据：

| 表 | 字段/用途 | 在路线中的作用 | 状态 |
|----|-----------|----------------|------|
| `recordings` | 视频 key、采集类型、地面、训练内容 | RAG 检索条件；微调输入上下文 | ✅ 在用 |
| `scores` | 步态/疲劳/训练/视频质量分、`review_notes` | 人工标准；RAG 文档；微调标签 | ✅ 在用 |
| `ai_analyses` | 分析结果 + Golden/修订字段 | Few-shot 样例；微调输出目标 | ✅ 在用 |
| `horses` | 品种、项目、医疗备注 | 上下文 enrichment | ✅ 在用 |
| `sensor_data` | IMU/肌电（预留） | 未来多模态 / CV 融合 | 🟡 表有，无数据 |
| `screenshots` | 带时间戳截图 | 辅助复核，未来可入训练 | ✅ 在用 |

---

## 10. 代码与文档索引

### 10.1 核心代码

| 资源 | 路径 |
|------|------|
| Prompt 实现 | `horse-analysis-worker/app/services/prompt_builder.py` |
| LangGraph 编排 | `horse-analysis-worker/app/agent/graph.py` |
| LLM Provider | `horse-analysis-worker/app/agent/llm_providers/` |
| LLM 调用（legacy） | `horse-analysis-worker/app/services/llm_client.py` |
| 分析编排 | `horse-analysis-worker/app/services/analyzer.py` |
| 响应解析 | `horse-analysis-worker/app/services/response_parser.py` |
| 抽帧 | `horse-analysis-worker/app/services/frame_extractor.py` |
| 分析 BFF | `src/app/api/analyze/` |
| 评审 API | `src/app/api/analyze/[id]/review/` |
| Golden API | `src/app/api/analyze/[id]/golden/` |
| JSONL 导出 | `src/app/api/dataset/export/` |
| 导出 Prompt 镜像 | `src/lib/analysis-utils.ts` |
| DB Schema | `src/storage/database/shared/schema.ts` |
| 人工评分 | `src/app/api/scores/` |

### 10.2 原文档映射

| 原文档 | 本文档章节 | 备注 |
|--------|------------|------|
| `README.md`（本文） | 全部 | 研发总览，单一事实来源 |
| `ai-improvement-roadmap.md` | §1、§5、§7、§8 | 演进路线专题 |
| `ai-analysis-worker.md` | §2 | 架构与部署 |
| `model-selection-validation-report.md` | §3 | 模型选型 |
| `微调准备` | §6 | Golden MVP 实施方案（已落地） |
| `simple-usage-guide.md` | — | 业务操作手册，非研发受众 |
| `sql/001_ai_analyses_golden.sql` | §6.1 | DB 迁移脚本 |

---

## 11. 下一步行动清单

### 立即可做（阶段 A，本周）

- [ ] **在 Supabase 执行** [`001_ai_analyses_golden.sql`](./sql/001_ai_analyses_golden.sql)（若尚未执行）
- [ ] 与评审员对齐 1 页「步态/伤病评分标准」
- [ ] 更新 `prompt_builder.py` system prompt（写入团队规则）
- [ ] 选定 2 条 Golden 样例并脱敏，接入 Few-shot
- [ ] 规范 `review_notes` 填写方式，开始积累 Golden
- [x] ~~Golden 标注闭环 UI + API~~（MVP 已完成）
- [x] ~~JSONL 导出~~（MVP 已完成）

### 短期（2～4 周）

- [x] ~~设计 `is_golden` / 修订版存储字段~~（MVP 已完成）
- [ ] 固定 3～5 段样例视频 + 专家标准答案（V01-V05）
- [ ] RAG 原型（embedding + pgvector）
- [ ] 离线补帧 JSONL 脚本（多模态完整训练集）
- [ ] Worker 记录 latency/token/cost

### 进入微调前

- [ ] Golden ≥300 条，双人评审一致率 >80%
- [ ] 导出完整多模态 JSONL，划分 train/val（按 `horse_id`）
- [ ] 火山方舟 SFT 训练 → 新 `ep-xxx` → 更新 `DOUBAO_MODEL`
- [ ] 离线 + 线上评估通过后全量切换

### 可选增强

- [ ] Provider 抽象层（Gemini/OpenAI A/B）
- [ ] 输出 schema 增加 `findings[].timestamp_seconds`
- [ ] 关键帧 / 运动差分抽帧策略
- [ ] Celery + Redis 任务队列
- [ ] `scores.reviewed_analysis_id` 强绑定

---

## 12. 外部学习对照表（AI Agent 系列）

> 对照外部「AI Agent 开发」系列课程（约 40 篇）与本项目的重叠关系，便于按需选读、避免学偏。  
> **结论：** 该系列偏通用 Agent / 企业知识库；本项目是 **垂直领域多模态分析 + Golden 微调**，不是 Agent 编排系统。

### 12.1 高度重叠（建议优先看）

| 序号 | 课程主题 | 与本项目关系 | 项目现状 |
|------|----------|--------------|----------|
| 6 | RAG：文档向量化、语义搜索 | 阶段 A 步骤 3，用历史案例增强分析 | ❌ 未做，计划 pgvector/Chroma |
| 7～8 | Loader / Splitter | RAG 索引：从 DB 拼检索文档（非 PDF） | ❌ 未做 |
| 10 | Milvus + RAG 实战 | 思路一致；本项目倾向 **pgvector** 而非 Milvus | ❌ 未做 |
| 11 | Memory：截断、总结、检索 | 「检索」≈ RAG；Golden/Few-shot ≈ 长期样例 | 🟡 闭环有，RAG 无 |
| 12～13 | 结构化输出 / Output Parser | `response_parser.py` 解析 LLM JSON | ✅ 已实现 |
| 14 | Prompt Template | `prompt_builder.py` | ✅ 已实现，团队规则待写 |
| 25 | Docker Compose 部署 | `docker compose up python-worker` | ✅ 已用 |
| 32 | PostgreSQL | Supabase + Drizzle 核心表 | ✅ 核心存储 |
| 36 | OSS（MinIO / 阿里云 OSS） | S3 兼容存储 + 预签名 URL | ✅ 已实现 |
| 38 | 大模型训练/推理全流程 | 阶段 B 火山方舟 SFT | 🟡 Golden/JSONL 有，训练未做 |
| 39 | 企业级知识库 + 多模态 RAG | 最接近本项目全貌 | 🟡 多模态有，RAG 无 |
| 40 | 多模态 + OSS 前端直传 | 视频上传 → Worker 读 S3 → 抽帧 → LLM | ✅ 已实现 |

### 12.2 部分重叠（概念有用，栈不同）

| 序号 | 课程主题 | 重叠点 | 差异 |
|------|----------|--------|------|
| 1 | AI Agent 要学什么 | Prompt、RAG、结构化输出、评测 | 固定 pipeline，非自主 Agent |
| 2～3 | Tool 调用 / mini cursor | LLM 调外部能力 | 固定链：抽帧→LLM→写库 |
| 15～17 | LCEL / LangChain | Chain 组装思想 | 不用 LangChain，手写 `analyzer.py` |
| 18 | Nest + SSE 流式 | 流式接口模式 | Next.js + **轮询**；chat 用 OpenAI 兼容流式 API |
| 22 | Vercel AI SDK 流式 | 同属 Next 生态 | 分析页未用流式 SDK |
| 26～27 | ES / 混合检索 + Rerank | 多路召回、重排 | 计划向量 RAG，不用 ES |
| 29 | LangSmith 观测 | 评测、延迟、成本 | 文档计划落库，尚未实现 |
| 33 | Redis 短期记忆 | 任务队列 / 缓存 | 可选 Celery+Redis，当前 BackgroundTasks |
| 37 | Transformer 原理 | 理解多模态/SFT | 偏理论 |

### 12.3 基本不重叠（可跳过）

| 序号 | 课程主题 | 原因 |
|------|----------|------|
| 4～5 | MCP | 项目无 MCP |
| 19～20 | Nest 定时任务 | 后端为 Next.js + FastAPI |
| 21 | ASR + TTS | 无语音交互 |
| 23～24 | LangGraph / Agentic RAG | 无 Agent 自主决策 |
| 28 | Neo4j / Graph RAG | 路线图未涉及 |
| 30～31 | DeepAgents | 非 Agent 产品 |
| 34 | Mem0 | 用 Golden + DB 替代 |
| 35 | Nest 企业后端 | 技术栈不同 |

### 12.4 按路线图选读

```text
已实现（对照复习）
  14 Prompt → 12/13 Parser → 40 多模态+OSS → 25 Docker → 32 PostgreSQL

阶段 A 下一步（重叠最多）
  6 RAG → 7/8 文档处理 → 10 向量库（换 pgvector）→ 11 Memory 检索 → 27 混合检索（可选）

阶段 B 微调
  38 训练推理全流程 → 39 多模态 RAG 企业项目（架构参考）

阶段 C
  课程几乎不涉及 CV；需另找姿态估计/关键点资料
```

**推荐阅读顺序（时间有限时）：** 39 → 40 → 6+10 → 14+12/13 → 38 → 32（pgvector）→ 29（评测思路）

### 12.5 关键差异（避免学偏）

| 课程默认形态 | 本项目 |
|--------------|--------|
| LangChain / LangGraph Agent | **已实现可选**：`ANALYSIS_ENGINE=langgraph` 有界状态图；默认仍为 legacy |
| PDF → 切块 → Milvus | DB 行 → pgvector（`rag_case_embeddings`）+ `scripts/index_rag.py` |
| Nest 后端 | Next.js BFF + Python Worker |
| Agent 自主选工具 | 固定：抽帧 → LLM → 解析 → 写库 |
| ES + 向量混合检索 | 计划单向量 RAG（MVP 足够） |
| 对话式 Agent | 批处理式视频分析 + 人工评审 |

---

*本文档随项目演进更新。各专题细节仍保留在原文档中，以本文为实现状态与优先级的单一事实来源（Single Source of Truth）。*
