from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class RiskSnapshot(BaseModel):
    id: int
    assessment_type: str
    likelihood: int
    severity: int
    risk_score: int
    risk_category: str
    assessment_date: date
    assessor_name: str
    rationale: str


class AcceptanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    hazard_id: int
    assessment_id: int
    accepted_by_id: int
    accepted_by_name: str
    justification: str
    accepted_at: datetime


class AssessmentCreate(BaseModel):
    likelihood: int = Field(ge=1, le=5)
    severity: int = Field(ge=1, le=5)
    rationale: str = Field(min_length=10)
    assessment_date: date | None = None


class AssessmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    hazard_id: int
    assessment_type: str
    likelihood: int
    severity: int
    risk_score: int
    risk_category: str
    assessor_id: int
    assessor_name: str
    assessment_date: date
    rationale: str
    created_at: datetime


class RiskAcceptanceCreate(BaseModel):
    justification: str = Field(min_length=10)


class MatrixCell(BaseModel):
    likelihood: int
    severity: int
    risk_score: int
    risk_category: str


class RiskCriteriaOut(BaseModel):
    likelihood_scale: list[dict]
    severity_scale: list[dict]
    thresholds: list[dict]
    matrix: list[MatrixCell]
    note: str
