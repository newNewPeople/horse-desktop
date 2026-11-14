-- Golden 数据集 MVP：ai_analyses 评审与 Golden 字段
-- 在 Supabase SQL Editor 中执行

ALTER TABLE ai_analyses ADD COLUMN IF NOT EXISTS review_status varchar(32) DEFAULT 'pending';
ALTER TABLE ai_analyses ADD COLUMN IF NOT EXISTS is_golden boolean DEFAULT false NOT NULL;
ALTER TABLE ai_analyses ADD COLUMN IF NOT EXISTS golden_by varchar(128);
ALTER TABLE ai_analyses ADD COLUMN IF NOT EXISTS golden_at timestamptz;
ALTER TABLE ai_analyses ADD COLUMN IF NOT EXISTS revised_gait_analysis jsonb;
ALTER TABLE ai_analyses ADD COLUMN IF NOT EXISTS revised_injury_analysis jsonb;
ALTER TABLE ai_analyses ADD COLUMN IF NOT EXISTS revised_overall_assessment jsonb;
ALTER TABLE ai_analyses ADD COLUMN IF NOT EXISTS revised_suggestions text;
ALTER TABLE ai_analyses ADD COLUMN IF NOT EXISTS review_notes text;

CREATE INDEX IF NOT EXISTS ai_analyses_is_golden_idx ON ai_analyses (is_golden);
CREATE INDEX IF NOT EXISTS ai_analyses_review_status_idx ON ai_analyses (review_status);
