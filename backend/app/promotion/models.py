from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, utcnow


class SafetyBulletin(Base):
    __tablename__ = "safety_bulletins"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    summary: Mapped[str] = mapped_column(Text)
    content: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(30))
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)
    published_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()")
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")

    published_by = relationship("User", foreign_keys=[published_by_id], lazy="joined")

    @property
    def published_by_name(self) -> str | None:
        return self.published_by.full_name if self.published_by else None


class SafetyCampaign(Base):
    __tablename__ = "safety_campaigns"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(20), default="planned")
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()")
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")

    owner = relationship("User", foreign_keys=[owner_id], lazy="joined")

    @property
    def owner_name(self) -> str:
        return self.owner.full_name if self.owner else "Unknown"


class TrainingRecord(Base):
    __tablename__ = "training_records"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    course_name: Mapped[str] = mapped_column(String(200))
    provider: Mapped[str | None] = mapped_column(String(150))
    completed_at: Mapped[date | None] = mapped_column(Date)
    expiry_date: Mapped[date | None] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(Text)
    created_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()")
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")

    user = relationship("User", foreign_keys=[user_id], lazy="joined")
    created_by = relationship("User", foreign_keys=[created_by_id], lazy="joined")

    @property
    def user_name(self) -> str:
        return self.user.full_name if self.user else "Unknown"

    @property
    def status(self) -> str:
        from datetime import date

        if self.completed_at is None:
            return "scheduled"
        if self.expiry_date and self.expiry_date < date.today():
            return "expired"
        return "completed"
