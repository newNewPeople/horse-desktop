-- LangGraph 分析指标字段
-- 在 Supabase SQL Editor 中执行

ALTER TABLE ai_analyses ADD COLUMN IF NOT EXISTS analysis_metrics jsonb;

CREATE INDEX IF NOT EXISTS ai_analyses_analysis_metrics_idx
  ON ai_analyses USING gin (analysis_metrics);
