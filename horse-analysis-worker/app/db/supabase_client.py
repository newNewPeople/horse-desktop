"""Compatibility facade: analysis status updates go through Postgres."""

from __future__ import annotations

from typing import Any

from app.db.postgres import get_analysis_status, update_analysis

__all__ = ["update_analysis", "get_analysis_status", "get_supabase_client"]


def get_supabase_client() -> Any:
    raise RuntimeError(
        "Supabase SDK 已停用。请使用 DATABASE_URL + app.db.postgres。"
    )
