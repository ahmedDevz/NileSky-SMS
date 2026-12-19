from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import Date, DateTime, Float, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, utcnow


class SafetyPerformanceIndicator(Base):
    __tablename__ = "safety_performance_indicators"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    definition: Mapped[str] = mapped_column(Text)
    formula: Mapped[str] = mapped_column(Text)
    unit: Mapped[str] = mapped_column(String(50))
    data_source: Mapped[str] = mapped_column(String(200))
    frequency: Mapped[str] = mapped_column(String(20))
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    target_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    direction: Mapped[str] = mapped_column(String(30), default="lower_is_better")
    is_active: Mapped[bool] = mapped_column(default=True, server_default="true")
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()")

    owner = relationship("User", foreign_keys=[owner_id], lazy="joined")
    measurements = relationship(
        "SPIMeasurement", back_populates="spi", order_by="SPIMeasurement.id", lazy="selectin"
    )

    @property
    def owner_name(self) -> str:
        return self.owner.full_name if self.owner else "Unknown"


class SPIMeasurement(Base):
    __tablename__ = "spi_measurements"
    __table_args__ = (UniqueConstraint("spi_id", "period", name="uq_spi_measurement_period"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    spi_id: Mapped[int] = mapped_column(ForeignKey("safety_performance_indicators.id", ondelete="CASCADE"), index=True)
    period: Mapped[str] = mapped_column(String(20))
    value: Mapped[float] = mapped_column(Float)
    notes: Mapped[str | None] = mapped_column(Text)
    recorded_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()")
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")

    spi = relationship("SafetyPerformanceIndicator", back_populates="measurements")
    recorded_by = relationship("User", foreign_keys=[recorded_by_id], lazy="joined")

    @property
    def recorded_by_name(self) -> str:
        return self.recorded_by.full_name if self.recorded_by else "Unknown"


class Audit(Base):
    __tablename__ = "audits"

    id: Mapped[int] = mapped_column(primary_key=True)
    reference: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(200))
    scope: Mapped[str] = mapped_column(Text)
    scheduled_date: Mapped[date] = mapped_column(Date)
    completed_date: Mapped[date | None] = mapped_column(Date)
    auditor_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    status: Mapped[str] = mapped_column(String(30), default="planned", index=True)
    summary: Mapped[str | None] = mapped_column(Text)
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()")

    auditor = relationship("User", foreign_keys=[auditor_id], lazy="joined")
    findings = relationship("AuditFinding", back_populates="audit", order_by="AuditFinding.id", lazy="selectin")

    @property
    def auditor_name(self) -> str:
        return self.auditor.full_name if self.auditor else "Unknown"


class AuditFinding(Base):
    __tablename__ = "audit_findings"

    id: Mapped[int] = mapped_column(primary_key=True)
    audit_id: Mapped[int] = mapped_column(ForeignKey("audits.id", ondelete="CASCADE"), index=True)
    description: Mapped[str] = mapped_column(Text)
    severity: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), default="open", index=True)
    corrective_action_id: Mapped[int | None] = mapped_column(ForeignKey("safety_actions.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()")
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")

    audit = relationship("Audit", back_populates="findings")
    corrective_action = relationship("SafetyAction", foreign_keys=[corrective_action_id], lazy="joined")
