from __future__ import annotations
import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from db.database import get_db
from db.models import SessionRecord, LogEntry as LogEntryORM
from routes.session import _orm_log_to_schema

router = APIRouter()


@router.get("/export/{session_id}")
async def export_session(
    session_id: str,
    db: AsyncSession = Depends(get_db),
) -> JSONResponse:
    result = await db.execute(
        select(SessionRecord)
        .options(selectinload(SessionRecord.log_entries))
        .where(SessionRecord.id == session_id)
    )
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=404, detail="Session not found")

    log_entries = [_orm_log_to_schema(e) for e in record.log_entries]

    # Replayable wrangling recipe: only the action objects in order
    wrangling_recipe = [
        {
            "transform": e.transformName,
            "column": e.column,
            "parameters": e.parameters,
            "rationale": e.llmRationale or "",
            "source": e.source,
            "timestamp": e.timestamp,
        }
        for e in log_entries
    ]

    audit_trail = [e.model_dump() for e in log_entries]

    return JSONResponse(content={
        "session_id": session_id,
        "wrangling_recipe": wrangling_recipe,
        "audit_trail": audit_trail,
    })
