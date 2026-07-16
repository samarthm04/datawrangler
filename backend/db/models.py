from __future__ import annotations
import uuid
from datetime import datetime, timezone
from sqlalchemy import String, Integer, Float, Text, ForeignKey, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from db.database import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class SessionRecord(Base):
    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updatedAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    label: Mapped[str | None] = mapped_column(Text, nullable=True)

    log_entries: Mapped[list[LogEntry]] = relationship(
        "LogEntry", back_populates="session", order_by="LogEntry.timestamp"
    )


class LogEntry(Base):
    __tablename__ = "log_entries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    sessionId: Mapped[str] = mapped_column(String(36), ForeignKey("sessions.id"), nullable=False)
    timestamp: Mapped[str] = mapped_column(String(32), nullable=False)
    transformName: Mapped[str] = mapped_column(String(64), nullable=False)
    column: Mapped[str] = mapped_column(Text, nullable=False)
    parametersJson: Mapped[str | None] = mapped_column(Text, nullable=True)
    rowCountBefore: Mapped[int] = mapped_column(Integer, nullable=False)
    rowCountAfter: Mapped[int] = mapped_column(Integer, nullable=False)
    durationMs: Mapped[float] = mapped_column(Float, nullable=False)
    source: Mapped[str] = mapped_column(String(8), nullable=False)  # 'manual' | 'llm'
    llmPrompt: Mapped[str | None] = mapped_column(Text, nullable=True)
    llmRationale: Mapped[str | None] = mapped_column(Text, nullable=True)
    llmModel: Mapped[str | None] = mapped_column(String(64), nullable=True)

    # Phase 3 nullable extension columns
    verdict: Mapped[str | None] = mapped_column(String(16), nullable=True)
    flaggedRules: Mapped[str | None] = mapped_column(Text, nullable=True)    # JSON array stored as text
    auditScore: Mapped[float | None] = mapped_column(Float, nullable=True)

    session: Mapped[SessionRecord] = relationship("SessionRecord", back_populates="log_entries")
