from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

import boto3
from botocore.client import BaseClient

from app.config import get_settings


@lru_cache(maxsize=1)
def _s3_client() -> BaseClient:
    settings = get_settings()
    kwargs: dict = {
        "service_name": "s3",
        "region_name": settings["s3_region"],
        "endpoint_url": settings["s3_endpoint_url"] or None,
    }
    if settings["s3_access_key"] and settings["s3_secret_key"]:
        kwargs["aws_access_key_id"] = settings["s3_access_key"]
        kwargs["aws_secret_access_key"] = settings["s3_secret_key"]
    return boto3.client(**kwargs)


def _resolve_local_path(key: str) -> Path:
    settings = get_settings()
    root = Path(settings["local_storage_dir"]).expanduser()
    if not root.is_absolute():
        # Resolve relative to worker package parent (repo root when run from horse-analysis-worker)
        root = (Path.cwd() / root).resolve()
    else:
        root = root.resolve()
    normalized = key.lstrip("/").replace("..", "")
    full = (root / normalized).resolve()
    if not str(full).startswith(str(root)):
        raise RuntimeError("Invalid video key path")
    return full


def get_presigned_url(key: str, expires_in: int = 3600) -> str:
    settings = get_settings()
    if settings["storage_backend"] == "local":
        path = _resolve_local_path(key)
        if not path.exists():
            raise FileNotFoundError(f"本地视频不存在: {path}")
        # ffmpeg accepts absolute filesystem paths
        return str(path)

    if not settings["s3_endpoint_url"] or not settings["s3_bucket_name"]:
        raise RuntimeError("COZE_BUCKET_ENDPOINT_URL / COZE_BUCKET_NAME 未配置")

    client = _s3_client()
    return client.generate_presigned_url(
        "get_object",
        Params={"Bucket": settings["s3_bucket_name"], "Key": key},
        ExpiresIn=expires_in,
    )
