from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, utcnow


class RiskAssessment(Base):
    __tablename__ = "risk_assessments"
    __table_args__ = (
        CheckConstraint("likelihood BETWEEN 1 AND 5", name="ck_risk_likelihood_range"),
        CheckConstraint("severity BETWEEN 1 AND 5", name="ck_risk_severity_range"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    hazard_id: Mapped[int] = mapped_column(ForeignKey("hazards.id", ondelete="CASCADE"), index=True)
    assessment_type: Mapped[str] = mapped_column(String(20), index=True)
    likelihood: Mapped[int] = mapped_column(Integer)
    severity: Mapped[int] = mapped_column(Integer)
    risk_score: Mapped[int] = mapped_column(Integer, index=True)
    risk_category: Mapped[str] = mapped_column(String(20), index=True)
    assessor_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    assessment_date: Mapped[date] = mapped_column(Date)
    rationale: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()")
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")

    hazard = relationship("Hazard", back_populates="assessments")
    assessor = relationship("User", foreign_keys=[assessor_id], lazy="joined")

    @property
    def assessor_name(self) -> str:
        return self.assessor.full_name if self.assessor else "Unknown"


class RiskAcceptance(Base):
    __tablename__ = "risk_acceptances"

    id: Mapped[int] = mapped_column(primary_key=True)
    hazard_id: Mapped[int] = mapped_column(ForeignKey("hazards.id", ondelete="CASCADE"), index=True)
    assessment_id: Mapped[int] = mapped_column(ForeignKey("risk_assessments.id"))
    accepted_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    justification: Mapped[str] = mapped_column(Text)
    accepted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, server_default="now()")
    is_demo: Mapped[bool] = mapped_column(default=False, server_default="false")

    hazard = relationship("Hazard", back_populates="acceptances")
    assessment = relationship("RiskAssessment", lazy="joined")
    accepted_by = relationship("User", foreign_keys=[accepted_by_id], lazy="joined")

    @property
    def accepted_by_name(self) -> str:
        return self.accepted_by.full_name if self.accepted_by else "Unknown"
