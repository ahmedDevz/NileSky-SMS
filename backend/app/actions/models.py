from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, utcnow


class SafetyAction(Base):
    __tablename__ = "safety_actions"
    __table_args__ = (
        CheckConstraint("progress BETWEEN 0 AND 100", name="ck_action_progress_range"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    reference: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    hazard_id: Mapped[int | None] = mapped_column(ForeignKey("hazards.id"), index=True)
    audit_finding_id: Mapped[int | None] = mapped_column(ForeignKey("audit_findings.id"))
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    action_type: Mapped[str] = mapped_column(String(30), default="mitigation")
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    due_date: Mapped[date] = mapped_column(Date, index=True)
    status: Mapped[str] = mapped_column(String(30), default="open", index=True)
    progress: Mapped[int] = mapped_column(Integer, default=0)
    evidence_summary: Mapped[str | None] = mapped_column(Text)
    evidence_reference: Mapped[str | None] = mapped_column(String(500))
    created_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    verified_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    verification_notes: Mapped[str | None] = mapped_column(Text)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()", index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")

    hazard = relationship("Hazard", back_populates="actions", lazy="joined")
    owner = relationship("User", foreign_keys=[owner_id], lazy="joined")
    created_by = relationship("User", foreign_keys=[created_by_id], lazy="joined")
    verified_by = relationship("User", foreign_keys=[verified_by_id], lazy="joined")

    @property
    def owner_name(self) -> str:
        return self.owner.full_name if self.owner else "Unknown"

    @property
    def verified_by_name(self) -> str | None:
        return self.verified_by.full_name if self.verified_by else None

    @property
    def hazard_reference(self) -> str | None:
        return self.hazard.reference if self.hazard else None

    @property
    def is_overdue(self) -> bool:
        return (
            self.status not in ("verified", "cancelled")
            and self.due_date is not None
            and self.due_date < date.today()
        )
