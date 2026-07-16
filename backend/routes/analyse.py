from __future__ import annotations
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from core.llm import call_claude, detect_mode

router = APIRouter()


class AnalyseRequest(BaseModel):
    message: str
    schema_summary: str
    session_id: str


class AnalyseResponse(BaseModel):
    mode: str
    content: Any
    model: str


@router.post("/analyse", response_model=AnalyseResponse)
async def analyse(request: AnalyseRequest) -> AnalyseResponse:
    try:
        result = await call_claude(request.message, request.schema_summary)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"LLM call failed: {exc}")

    return AnalyseResponse(
        mode=result["mode"],
        content=result["content"],
        model=result.get("model", ""),
    )
