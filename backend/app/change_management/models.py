from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, utcnow


class ChangeRequest(Base):
    __tablename__ = "change_requests"

    id: Mapped[int] = mapped_column(primary_key=True)
    reference: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    change_type: Mapped[str] = mapped_column(String(30))
    affected_areas: Mapped[str] = mapped_column(Text)
    safety_impact: Mapped[str] = mapped_column(Text)
    requested_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"), index=True)
    status: Mapped[str] = mapped_column(String(30), default="draft", index=True)
    authorized_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    authorization_notes: Mapped[str | None] = mapped_column(Text)
    authorized_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    implementation_notes: Mapped[str | None] = mapped_column(Text)
    implemented_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    post_review_notes: Mapped[str | None] = mapped_column(Text)
    post_review_date: Mapped[date | None] = mapped_column(Date)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()", index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")

    department = relationship("Department", lazy="joined")
    requested_by = relationship("User", foreign_keys=[requested_by_id], lazy="joined")
    authorized_by = relationship("User", foreign_keys=[authorized_by_id], lazy="joined")

    @property
    def department_name(self) -> str:
        return self.department.name if self.department else ""

    @property
    def requested_by_name(self) -> str:
        return self.requested_by.full_name if self.requested_by else "Unknown"

    @property
    def authorized_by_name(self) -> str | None:
        return self.authorized_by.full_name if self.authorized_by else None


class ChangeHazardLink(Base):
    __tablename__ = "change_hazard_links"

    change_id: Mapped[int] = mapped_column(ForeignKey("change_requests.id", ondelete="CASCADE"), primary_key=True)
    hazard_id: Mapped[int] = mapped_column(ForeignKey("hazards.id", ondelete="CASCADE"), primary_key=True)
    linked_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    linked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()")
