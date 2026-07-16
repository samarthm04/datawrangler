from __future__ import annotations
from typing import Any
from pydantic import BaseModel, Field
from .action import ActionObject
from .session import LogEntry


class TransformRequest(BaseModel):
    session_id: str
    dataset: list[dict[str, Any]]
    action: ActionObject


class TransformResponse(BaseModel):
    dataset: list[dict[str, Any]]
    rowCountBefore: int
    rowCountAfter: int
    durationMs: float
    logEntry: LogEntry
