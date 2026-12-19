from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, utcnow


class Hazard(Base):
    __tablename__ = "hazards"

    id: Mapped[int] = mapped_column(primary_key=True)
    reference: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(40), index=True)
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"), index=True)
    location_id: Mapped[int | None] = mapped_column(ForeignKey("locations.id"))
    status: Mapped[str] = mapped_column(String(40), default="open", index=True)
    created_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    closed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    closure_notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()", index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")

    department = relationship("Department", lazy="joined")
    location = relationship("Location", lazy="joined")
    created_by = relationship("User", foreign_keys=[created_by_id], lazy="joined")
    assessments = relationship(
        "RiskAssessment", back_populates="hazard", order_by="RiskAssessment.id", lazy="selectin"
    )
    actions = relationship(
        "SafetyAction", back_populates="hazard", order_by="SafetyAction.id", lazy="selectin"
    )
    acceptances = relationship(
        "RiskAcceptance", back_populates="hazard", order_by="RiskAcceptance.id", lazy="selectin"
    )

    @property
    def department_name(self) -> str:
        return self.department.name if self.department else ""

    @property
    def location_name(self) -> str | None:
        return self.location.name if self.location else None

    @property
    def created_by_name(self) -> str:
        return self.created_by.full_name if self.created_by else "Unknown"
