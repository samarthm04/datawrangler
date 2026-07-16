from __future__ import annotations
from typing import Any, Optional
from pydantic import BaseModel, Field
from datetime import datetime
import uuid


class LogEntry(BaseModel):
    """
    Mirrors the JS log entry schema exactly so the export route can serve either.
    """
    timestamp: str
    transformName: str
    column: str
    parameters: dict[str, Any] = Field(default_factory=dict)
    rowCountBefore: int
    rowCountAfter: int
    durationMs: float
    source: str = Field(..., pattern="^(manual|llm)$")
    llmPrompt: Optional[str] = None
    llmRationale: Optional[str] = None
    llmModel: Optional[str] = None

    # Phase 3 nullable extension fields
    verdict: Optional[str] = None
    flaggedRules: Optional[list[str]] = None
    auditScore: Optional[float] = None


class SessionCreate(BaseModel):
    label: Optional[str] = None


class SessionRead(BaseModel):
    id: str
    createdAt: str
    updatedAt: str
    label: Optional[str] = None
    log: list[LogEntry] = Field(default_factory=list)
