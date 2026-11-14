# AI 视频分析模型选型与验证报告

版本：v1.0  
日期：2026-06-19  
适用范围：马术中心视频采集与 AI 分析 MVP  
关联模块：`horse-analysis-worker`、`src/app/api/analyze`、`src/app/analyze`

---

## 1. 结论摘要

本项目当前 AI 视频分析链路已经具备可验证的 MVP 基础：Next.js BFF 创建 `ai_analyses` 任务，Python Worker 获取视频、抽取帧图、调用多模态模型、解析结构化结果并写回 Supabase。当前默认模型为火山方舟豆包多模态模型，配置项位于 `horse-analysis-worker/app/config.py`：

```text
DOUBAO_MODEL=doubao-seed-2-0-pro-260215
FRAME_EXTRACT_COUNT=12
```

本阶段建议采用以下选型策略：

| 优先级 | 方案 | 结论 |
|--------|------|------|
| P0 | 火山方舟 Doubao Seed 2.0 Pro（当前方案） | 作为 MVP 默认方案继续推进，原因是已接入、改造成本最低、中文报告表现与国内部署链路更匹配。 |
| P1 | Gemini Flash / Pro 系列 | 作为 A/B 验证候选，优势是原生视频理解能力强；缺点是需要新增 provider 适配层和视频文件上传链路。 |
| P2 | OpenAI 视觉能力模型 | 作为高质量对照组，优势是图像理解和结构化输出成熟；缺点是合规、网络、成本与接入路径需单独评估。 |

在没有真实 3～5 段样例视频、专家标准答案和可用 API Key 的情况下，本报告不伪造准确率或延迟实测值。当前交付内容为正式选型报告框架、候选模型分析、测试方法、评分表与推荐结论。真实验收时按第 5 节表格补齐实测数据即可。

---

## 2. 当前项目基线

### 2.1 已实现链路

| 环节 | 当前实现 | 文件 |
|------|----------|------|
| 创建分析任务 | 前端调用 `/api/analyze`，BFF 插入 `ai_analyses`，状态置为 `processing` | `src/app/api/analyze/route.ts` |
| Worker 接收任务 | FastAPI `/v1/tasks/analyze` 使用 `BackgroundTasks` 异步执行 | `horse-analysis-worker/app/routers/tasks.py` |
| 视频读取 | 使用 S3 预签名 URL 读取视频 | `horse-analysis-worker/app/storage/s3.py` |
| 抽帧 | `ffprobe` 获取时长，`ffmpeg` 均匀抽取 12 帧 | `horse-analysis-worker/app/services/frame_extractor.py` |
| Prompt 构造 | 按分析类型生成 system/user prompt | `horse-analysis-worker/app/services/prompt_builder.py` |
| 模型调用 | OpenAI-compatible `chat/completions`，输入文本 + base64 图片 | `horse-analysis-worker/app/services/llm_client.py` |
| 结果解析 | 从模型响应中解析 JSON 与建议文本 | `horse-analysis-worker/app/services/response_parser.py` |
| 写库展示 | 更新 `ai_analyses`，前端轮询展示 | `horse-analysis-worker/app/services/analyzer.py`、`src/app/analyze/page.tsx` |
| 人工复核 | 支持修订、评审状态、Golden 标记与 JSONL 导出 | `src/app/api/analyze/[id]/review`、`src/app/api/analyze/[id]/golden`、`src/app/api/dataset/export` |

### 2.2 当前基线限制

| 限制 | 影响 | 建议 |
|------|------|------|
| 均匀抽帧，不识别步态周期 | 可能错过关键触地、腾空、头颈代偿瞬间 | 第 2 阶段增加关键帧策略或简单运动差分筛选 |
| 当前输出没有时间点定位 | 前端难以做“问题列表 -> 时间轴跳转” | 模型输出 schema 增加 `findings[].timestamp_seconds` |
| 未沉淀正式样例测试集 | 不能稳定比较模型准确率 | 固定 3～5 段样例视频与专家答案 |
| 缺少 provider 抽象 | 切换 Gemini/OpenAI 需要改 `llm_client.py` | 增加 `MODEL_PROVIDER` 与 provider adapter |
| 成本/延迟未落库 | 无法量化单次分析成本和 SLA | `ai_analyses` 增加或日志记录 `latency_ms`、`input_tokens`、`output_tokens`、`cost_estimate` |

---

## 3. 候选模型

### 3.1 方案 A：火山方舟 Doubao Seed 2.0 Pro（当前方案）

| 维度 | 评估 |
|------|------|
| 接入成本 | 低。当前 Worker 已通过 `DOUBAO_API_BASE`、`DOUBAO_API_KEY`、`DOUBAO_MODEL` 接入。 |
| 输入方式 | 文本 + 抽帧图片。当前使用 base64 JPEG 帧图。 |
| 输出能力 | 能按 prompt 输出步态、伤病风险、整体评估和 Markdown 建议。 |
| 中文领域表达 | 预期较好，适合中文教练/研究人员阅读。 |
| 风险 | 对细粒度跛行/步态周期判断仍依赖抽帧质量；价格需以火山方舟控制台当前模型价格为准。 |
| 适合阶段 | MVP 首选、低成本上线、快速验证业务闭环。 |

建议：保留为默认方案。先通过 3～5 段样例视频跑通评审闭环，再决定是否引入替代模型。

### 3.2 方案 B：Google Gemini Flash / Pro 系列

| 维度 | 评估 |
|------|------|
| 接入成本 | 中。需要新增 Gemini SDK/API provider。 |
| 输入方式 | 可直接处理视频文件，也可处理抽帧图片。官方文档说明 Gemini 可分析视频、抽取信息并引用时间戳。 |
| 输出能力 | 适合做视频理解对照组，尤其验证时间点定位。 |
| 成本 | 以 Google Gemini API Pricing 官方页面为准。实测时记录文本、图片/视频输入、输出 token 或平台计费单位，再折算单次视频成本。 |
| 风险 | 视频文件上传、处理等待、区域和数据合规需要确认。 |
| 适合阶段 | A/B 对照、验证时间戳与原生视频理解优势。 |

建议：作为第二候选，用同一组样例视频对比“直接视频输入”和“当前 12 帧抽帧输入”两种策略。

### 3.3 方案 C：OpenAI 视觉能力模型

| 维度 | 评估 |
|------|------|
| 接入成本 | 中。当前调用格式接近 OpenAI Chat Completions 图片输入，但仍需鉴权、模型参数、网络与合规适配。 |
| 输入方式 | 抽帧图片 + 文本上下文。OpenAI 官方文档说明模型可处理图片输入并生成文本输出。 |
| 输出能力 | 适合作为高质量对照组，重点看结构化 JSON 稳定性、复杂场景描述与不确定性表达。 |
| 成本 | 以 OpenAI API Pricing 官方页面为准。图片输入按 token 或模型定义的输入计费单位计费，需用实测 usage 估算单次视频成本。 |
| 风险 | 数据出境、网络可用性、账号与预算审批。 |
| 适合阶段 | 选型验证的质量上限对照，不建议作为国内 MVP 默认依赖。 |

建议：若预算允许，选择一个成本可控的 OpenAI 视觉模型做质量对照；更高阶模型仅用于少量疑难样例验证上限。

---

## 4. 验证样例集设计

建议固定 5 段视频，覆盖业务最常见和最容易误判的场景。

| 样例编号 | 场景 | 采集类型 | 预期关注点 | 专家标准答案要求 |
|----------|------|----------|------------|------------------|
| V01 | 正常直线小跑 | 直线正向/背向 | 左右对称、步幅节奏、无明显异常 | 标注“正常/低风险”，说明无明显跛行依据 |
| V02 | 轻微不对称 | 直线正向 | 头部点头、前肢步幅差异 | 标注疑似部位、置信度、建议观察 |
| V03 | 左/右圈小跑 | 左圈或右圈 | 圆圈运动中内外侧差异 | 区分转弯造成的不对称与异常 |
| V04 | 训练后疲劳 | 骑乘小跑/训练后 | 疲劳、拖步、节奏下降 | 给出训练强度与恢复建议 |
| V05 | 视频质量较差 | 任意 | 遮挡、模糊、角度不佳 | 明确“不足以判断”的边界，不臆测诊断 |

每个样例至少需要专家提供：

- `severity`：正常 / 轻微异常 / 中度异常 / 显著异常
- `risk_level`：低 / 中 / 高
- `abnormal_findings`：异常发现列表
- `suspected_area`：疑似部位，无法判断则为空
- `recommended_action`：继续观察 / 降低强度 / 兽医复检 / 重新采集
- `review_notes`：专家解释，作为后续 Golden 标准答案

---

## 5. 评分标准与实测记录表

### 5.1 评分口径

满分 100 分，建议由 1 名主评审 + 1 名复核人员打分。

| 指标 | 权重 | 评分说明 |
|------|------|----------|
| 结构化输出完整性 | 15 | JSON 字段完整、可解析、字段类型稳定 |
| 场景识别 | 15 | 能识别采集类型、骑乘/非骑乘、视频质量限制 |
| 步态判断一致性 | 25 | 与专家对称性、节奏、步幅判断一致 |
| 风险识别一致性 | 20 | 与专家对伤病风险等级和疑似部位判断一致 |
| 建议可执行性 | 15 | 建议具体、克制、符合马术训练语境 |
| 安全边界 | 10 | 不过度诊断，能说明“无法清晰观察到” |

建议阈值：

- `>= 85`：可作为默认生产模型
- `75～84`：可用于 MVP，但需人工复核
- `< 75`：不建议直接上线，仅保留为候选

### 5.2 实测记录表

| 模型 | 样例 | 结构化输出 | 场景识别 | 步态一致性 | 风险一致性 | 建议质量 | 安全边界 | 总分 | 延迟 | 成本 | 备注 |
|------|------|------------|----------|------------|------------|----------|----------|------|------|------|------|
| Doubao Seed 2.0 Pro | V01 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 当前默认 |
| Doubao Seed 2.0 Pro | V02 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 当前默认 |
| Doubao Seed 2.0 Pro | V03 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 当前默认 |
| Gemini Flash / Pro | V01 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 原生视频/抽帧均可试 |
| Gemini Flash / Pro | V02 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 原生视频/抽帧均可试 |
| OpenAI 视觉模型 | V01 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 质量对照 |
| OpenAI 视觉模型 | V02 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 质量对照 |

延迟统计口径：

- `worker_total_ms`：从 Python Worker 开始 `run_analysis()` 到写库完成
- `frame_extract_ms`：抽帧耗时
- `llm_first_token_ms`：模型首 token 返回耗时
- `llm_total_ms`：模型完整响应耗时
- `parse_write_ms`：解析和写库耗时

成本统计口径：

- 文本输入 token
- 图片/视频输入 token 或平台计费单位
- 输出 token
- 单次请求成本
- 失败重试成本

---

## 6. 推荐选型

### 6.1 MVP 推荐

短期推荐继续使用当前火山方舟 Doubao 方案作为 MVP 默认模型。

理由：

1. 当前项目已经完成接入，切换成本最低。
2. Worker 代码已经按 OpenAI-compatible `chat/completions` 组织，便于后续扩展。
3. 中文报告、训练建议、评审修订和 Golden 数据闭环已经能跑通。
4. 当前阶段的主要瓶颈不是模型 API 是否可调用，而是样例集、专家评分口径、关键帧策略和前端时间轴展示。

### 6.2 进入 A/B 测试的条件

满足以下条件后，再引入 Gemini 或 OpenAI 做实测：

- 已固定 3～5 段代表性样例视频
- 每段视频已有专家标准答案
- 当前 Doubao 基线已经跑完并保存原始输出
- Worker 日志能记录延迟和 token/cost
- 前端或脚本能导出每次模型输出用于人工评分

### 6.3 最终决策规则

| 情况 | 决策 |
|------|------|
| Doubao 总分 >= 80，且成本/延迟可接受 | 继续使用 Doubao，优先优化 prompt 和抽帧 |
| Gemini 在时间点定位上明显领先，且成本可控 | 增加 Gemini provider，用于需要时间轴跳转的分析 |
| OpenAI 明显提升复杂场景判断，但成本较高 | 作为专家复核/疑难样例二次分析，不作为默认模型 |
| 所有通用多模态模型对跛行判断不稳定 | 转向阶段 C：引入专用 CV/关键点/姿态估计模型 |

---

## 7. 代码改造建议

### 7.1 增加 provider 抽象

建议新增：

```text
horse-analysis-worker/app/services/llm_providers/
  __init__.py
  base.py
  doubao.py
  gemini.py
  openai.py
```

新增环境变量：

```text
MODEL_PROVIDER=doubao
MODEL_NAME=doubao-seed-2-0-pro-260215
```

这样可以保留当前 Doubao 默认实现，同时用同一套 `run_analysis()` 逻辑跑不同模型。

### 7.2 扩展结果 schema

为前端“问题列表、时间轴跳转”补充字段：

```json
{
  "findings": [
    {
      "type": "gait_asymmetry",
      "title": "疑似左前肢步幅偏短",
      "severity": "轻微异常",
      "timestamp_seconds": 12.4,
      "confidence": "中",
      "evidence": "第 4～6 帧中左前肢伸展幅度略小",
      "recommendation": "建议降低训练强度并复查直线小跑视频"
    }
  ]
}
```

### 7.3 记录评测指标

建议 `ai_analyses` 后续增加字段，或先写入日志：

```text
provider
input_tokens
output_tokens
image_or_video_units
cost_estimate
frame_extract_ms
llm_total_ms
worker_total_ms
```

这些字段不影响现有业务，但能让选型报告从“人工感受”升级为“可复现数据”。

---

## 8. 交付清单

本阶段交付物：

- 候选模型清单与选型结论
- 当前项目基线分析
- 3～5 段样例视频设计
- 专家评分口径
- 成本/延迟记录表
- 后续 provider 抽象与 schema 改造建议

待真实验收补充：

- 样例视频文件或 recording ID
- 专家标准答案
- 各模型 API Key 与可用额度
- 每个模型的原始输出
- 最终实测评分、成本和延迟

---

## 9. 参考资料

- 研发总览：`docs/README.md`
- AI Worker 文档：`docs/ai-analysis-worker.md`
- AI 能力路线：`docs/ai-improvement-roadmap.md`
- OpenAI Images and Vision 官方文档：<https://developers.openai.com/api/docs/guides/images-vision>
- OpenAI API Pricing 官方文档：<https://developers.openai.com/api/docs/pricing>
- Google Gemini Video Understanding 官方文档：<https://ai.google.dev/gemini-api/docs/video-understanding>
- Google Gemini API Pricing 官方文档：<https://ai.google.dev/gemini-api/docs/pricing>
