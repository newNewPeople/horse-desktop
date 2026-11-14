from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class RecordingContext(BaseModel):
    collection_type: str | None = None
    is_ridden: bool | None = None
    is_pre_training: bool | None = None
    ground_type: str | None = None
    ground_condition: str | None = None
    training_content: str | None = None
    notes: str | None = None


class HorseContext(BaseModel):
    name: str | None = None
    horse_number: str | None = None
    breed: str | None = None
    discipline: str | None = None


class AnalyzeTaskRequest(BaseModel):
    analysis_id: str
    recording_id: str
    analysis_type: str = "comprehensive"
    video_key: str
    recording: RecordingContext | None = None
    horse: HorseContext | None = None


class AnalyzeTaskResponse(BaseModel):
    accepted: bool
    analysis_id: str
    status: str


class ChatTaskRequest(BaseModel):
    message: str
    context: str | None = None


class ChatTaskResponse(BaseModel):
    reply: str
    model_used: str
    token_usage: dict[str, Any] = Field(default_factory=dict)
