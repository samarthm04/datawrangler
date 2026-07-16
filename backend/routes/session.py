from __future__ import annotations
import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from db.database import get_db
from db.models import SessionRecord, LogEntry as LogEntryORM
from models.session import SessionCreate, SessionRead, LogEntry

router = APIRouter()


def _orm_log_to_schema(e: LogEntryORM) -> LogEntry:
    params = {}
    if e.parametersJson:
        try:
            params = json.loads(e.parametersJson)
        except Exception:
            pass
    flagged = None
    if e.flaggedRules:
        try:
            flagged = json.loads(e.flaggedRules)
        except Exception:
            pass
    return LogEntry(
        timestamp=e.timestamp,
        transformName=e.transformName,
        column=e.column,
        parameters=params,
        rowCountBefore=e.rowCountBefore,
        rowCountAfter=e.rowCountAfter,
        durationMs=e.durationMs,
        source=e.source,
        llmPrompt=e.llmPrompt,
        llmRationale=e.llmRationale,
        llmModel=e.llmModel,
        verdict=e.verdict,
        flaggedRules=flagged,
        auditScore=e.auditScore,
    )


@router.post("/session", response_model=SessionRead, status_code=201)
async def create_session(
    body: SessionCreate,
    db: AsyncSession = Depends(get_db),
) -> SessionRead:
    now = datetime.now(timezone.utc).isoformat()
    record = SessionRecord(
        id=str(uuid.uuid4()),
        label=body.label,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)
    return SessionRead(
        id=record.id,
        createdAt=record.createdAt.isoformat(),
        updatedAt=record.updatedAt.isoformat(),
        label=record.label,
        log=[],
    )


@router.get("/session/{session_id}", response_model=SessionRead)
async def get_session(
    session_id: str,
    db: AsyncSession = Depends(get_db),
) -> SessionRead:
    result = await db.execute(
        select(SessionRecord)
        .options(selectinload(SessionRecord.log_entries))
        .where(SessionRecord.id == session_id)
    )
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=404, detail="Session not found")

    return SessionRead(
        id=record.id,
        createdAt=record.createdAt.isoformat(),
        updatedAt=record.updatedAt.isoformat(),
        label=record.label,
        log=[_orm_log_to_schema(e) for e in record.log_entries],
    )
