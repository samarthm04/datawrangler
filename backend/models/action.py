from __future__ import annotations
from typing import Any, Optional
from pydantic import BaseModel, Field


class ActionObject(BaseModel):
    """
    Canonical action object produced by the LLM and executed by the transform engine.
    Phase 3 extends this via inheritance — do NOT rename or remove any field.
    """
    transform: str = Field(..., description="One of the 8 canonical transform names")
    column: str = Field(..., description="Target column name (empty string for table-wide ops)")
    parameters: dict[str, Any] = Field(default_factory=dict, description="Transform-specific parameters")
    rationale: str = Field(..., description="LLM-generated plain-English reason for this action")

    # Phase 3 extension fields — nullable, ignored by Phase 2 engine
    verdict: Optional[str] = Field(None, description="Phase 3: PASS | FLAG | REMEDIATE")
    flaggedRules: Optional[list[str]] = Field(None, description="Phase 3: list of violated rule IDs")
    auditScore: Optional[float] = Field(None, description="Phase 3: 0.0–1.0 quality score")
