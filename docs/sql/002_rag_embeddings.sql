-- RAG 向量索引：历史采集案例 embedding
-- 在 Supabase SQL Editor 中执行

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS rag_case_embeddings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recording_id varchar(36) NOT NULL,
  analysis_id varchar(36),
  content text NOT NULL,
  embedding vector(1024) NOT NULL,
  metadata jsonb,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rag_case_embeddings_recording_id_idx
  ON rag_case_embeddings (recording_id);

CREATE UNIQUE INDEX IF NOT EXISTS rag_case_embeddings_analysis_id_uidx
  ON rag_case_embeddings (analysis_id)
  WHERE analysis_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS rag_case_embeddings_embedding_idx
  ON rag_case_embeddings
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

CREATE OR REPLACE FUNCTION match_rag_cases(
  query_embedding vector(1024),
  match_count int DEFAULT 3
)
RETURNS TABLE (
  id uuid,
  recording_id varchar,
  analysis_id varchar,
  content text,
  similarity float
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    r.id,
    r.recording_id,
    r.analysis_id,
    r.content,
    1 - (r.embedding <=> query_embedding) AS similarity
  FROM rag_case_embeddings r
  ORDER BY r.embedding <=> query_embedding
  LIMIT match_count;
$$;
