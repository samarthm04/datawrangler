from __future__ import annotations
import json
from datetime import datetime, timezone

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from db.database import get_db
from db.models import LogEntry as LogEntryORM
from models.transform import TransformRequest, TransformResponse
from models.session import LogEntry
from core.transforms import apply_transform

router = APIRouter()


@router.post("/transform", response_model=TransformResponse)
async def run_transform(
    request: TransformRequest,
    db: AsyncSession = Depends(get_db),
) -> TransformResponse:
    try:
        df = pd.DataFrame(request.dataset)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Invalid dataset: {exc}")

    action = request.action
    try:
        df_out, meta = apply_transform(df, action.transform, action.column, action.parameters)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    timestamp = datetime.now(timezone.utc).isoformat()

    log_entry = LogEntry(
        timestamp=timestamp,
        transformName=action.transform,
        column=action.column,
        parameters=action.parameters,
        rowCountBefore=meta["rowCountBefore"],
        rowCountAfter=meta["rowCountAfter"],
        durationMs=meta["durationMs"],
        source="llm",
        llmRationale=action.rationale,
        llmModel=None,
    )

    orm_entry = LogEntryORM(
        sessionId=request.session_id,
        timestamp=timestamp,
        transformName=action.transform,
        column=action.column,
        parametersJson=json.dumps(action.parameters),
        rowCountBefore=meta["rowCountBefore"],
        rowCountAfter=meta["rowCountAfter"],
        durationMs=meta["durationMs"],
        source="llm",
        llmRationale=action.rationale,
    )
    db.add(orm_entry)
    await db.commit()

    return TransformResponse(
        dataset=df_out.where(pd.notna(df_out), None).to_dict(orient="records"),
        rowCountBefore=meta["rowCountBefore"],
        rowCountAfter=meta["rowCountAfter"],
        durationMs=meta["durationMs"],
        logEntry=log_entry,
    )
