from __future__ import annotations

import os
from functools import lru_cache
from typing import Any

from dotenv import load_dotenv

load_dotenv()


def _env_bool(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        return int(raw)
    except ValueError:
        return default


@lru_cache(maxsize=1)
def get_settings() -> dict[str, Any]:
    return {
        "service_version": os.getenv("SERVICE_VERSION", "1.0.0"),
        "port": _env_int("PORT", 8000),
        "internal_service_token": os.getenv("INTERNAL_SERVICE_TOKEN", ""),
        "database_url": os.getenv(
            "DATABASE_URL",
            "postgresql://horse:horse@127.0.0.1:5432/horse_local",
        ),
        "storage_backend": os.getenv("STORAGE_BACKEND", "local").strip().lower(),
        "local_storage_dir": os.getenv("LOCAL_STORAGE_DIR", "../data/uploads"),
        "supabase_url": os.getenv("COZE_SUPABASE_URL", ""),
        "supabase_service_role_key": os.getenv("COZE_SUPABASE_SERVICE_ROLE_KEY", ""),
        "s3_endpoint_url": os.getenv("COZE_BUCKET_ENDPOINT_URL", ""),
        "s3_bucket_name": os.getenv("COZE_BUCKET_NAME", ""),
        "s3_region": os.getenv("COZE_BUCKET_REGION", "us-east-1"),
        "s3_access_key": os.getenv("COZE_BUCKET_ACCESS_KEY", ""),
        "s3_secret_key": os.getenv("COZE_BUCKET_SECRET_KEY", ""),
        "doubao_api_key": os.getenv("DOUBAO_API_KEY", ""),
        "doubao_model": os.getenv(
            "DOUBAO_MODEL", "doubao-seed-2-0-pro-260215"
        ),
        "doubao_api_base": os.getenv(
            "DOUBAO_API_BASE", "https://ark.cn-beijing.volces.com/api/v3"
        ),
        "embedding_model": os.getenv("EMBEDDING_MODEL", "doubao-embedding"),
        "model_provider": os.getenv("MODEL_PROVIDER", "doubao"),
        "local_llm_base": os.getenv(
            "LOCAL_LLM_BASE", "http://127.0.0.1:11434/v1"
        ),
        "local_llm_model": os.getenv("LOCAL_LLM_MODEL", "qwen2.5vl:7b"),
        "local_llm_api_key": os.getenv("LOCAL_LLM_API_KEY", "ollama"),
        "local_llm_timeout": _env_int("LOCAL_LLM_TIMEOUT", 600),
        "frame_extract_count": _env_int("FRAME_EXTRACT_COUNT", 12),
        "rag_enabled": _env_bool("RAG_ENABLED", False),
        "rag_min_recordings": _env_int("RAG_MIN_RECORDINGS", 50),
        "rag_top_k": _env_int("RAG_TOP_K", 3),
    }
