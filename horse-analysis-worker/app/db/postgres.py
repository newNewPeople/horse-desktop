from __future__ import annotations

from typing import Any

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.config import get_settings

_conn: psycopg.Connection | None = None


def get_connection() -> psycopg.Connection:
    global _conn
    if _conn is None or _conn.closed:
        settings = get_settings()
        url = settings["database_url"]
        if not url:
            raise RuntimeError("DATABASE_URL 未配置")
        _conn = psycopg.connect(url, row_factory=dict_row, autocommit=True)
    return _conn


def _prepare_fields(fields: dict[str, Any]) -> dict[str, Any]:
    prepared: dict[str, Any] = {}
    for key, value in fields.items():
        if isinstance(value, (dict, list)):
            prepared[key] = Jsonb(value)
        else:
            prepared[key] = value
    return prepared


def update_analysis(analysis_id: str, fields: dict[str, Any]) -> None:
    if not fields:
        return
    prepared = _prepare_fields(fields)
    columns = list(prepared.keys())
    assignments = ", ".join(f"{col} = %s" for col in columns)
    values = [prepared[col] for col in columns]
    values.append(analysis_id)
    sql = f"UPDATE ai_analyses SET {assignments} WHERE id = %s"
    conn = get_connection()
    with conn.cursor() as cur:
        cur.execute(sql, values)


def get_analysis_status(analysis_id: str) -> str | None:
    conn = get_connection()
    with conn.cursor() as cur:
        cur.execute("SELECT status FROM ai_analyses WHERE id = %s LIMIT 1", (analysis_id,))
        row = cur.fetchone()
        if row and isinstance(row, dict):
            return row.get("status")
    return None
